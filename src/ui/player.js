// 流れの動き：runOrder の記録（刻みごとの品の位置とできごと）を、ラインの上で動かして見せる。
// 品は1つの絵を動かす（切り替えない）。位置はラインの上の「何番目か」を小数で動かすので、戻りベルトでは戻って見える。
import { itemSvg } from '../art/sprites.js';
import { fmt } from './format.js';

// 画面が見えていないと requestAnimationFrame が止まることがある。50ms 来なければ setTimeout で進める
const nextFrame = (cb) => {
  let done = false;
  const run = (t) => { if (!done) { done = true; cancelAnimationFrame(h.a); clearTimeout(h.b); cb(t ?? performance.now()); } };
  const h = { a: requestAnimationFrame(run), b: setTimeout(() => run(performance.now()), 50) };
  return h;
};
const stopFrame = (h) => { if (h) { cancelAnimationFrame(h.a); clearTimeout(h.b); } };

export class Player {
  constructor({ layer, fx, pointAt, onArrive, onShip, onDone }) {
    this.layer = layer;
    this.fx = fx;
    this.pointAt = pointAt; // (ラインの上の位置の小数) → {x, y}
    this.onArrive = onArrive; // (できごとの配列) → 機械を光らせる
    this.onShip = onShip; // (値) → 売上を足す
    this.onDone = onDone;
    this.els = new Map();
    this.raf = null;
  }

  start(res, speed = 1) {
    this.res = res;
    this.speed = speed;
    this.byTick = new Map();
    for (const e of res.events) {
      if (!this.byTick.has(e.tick)) this.byTick.set(e.tick, []);
      this.byTick.get(e.tick).push(e);
    }
    this.k = 0; // 今着いた刻み
    this.acc = 0;
    this.last = performance.now();
    this.clear();
    this.loop = this.loop.bind(this);
    this.raf = nextFrame(this.loop);
  }

  setSpeed(s) { this.speed = s; }

  tickMs() { return 260 / this.speed; }

  loop(now) {
    const dt = Math.min(250, now - this.last);
    this.last = now;
    this.acc += dt;
    const frames = this.res.frames;
    while (this.acc >= this.tickMs() && this.k < frames.length - 1) {
      this.acc -= this.tickMs();
      this.k++;
      this.arrive(this.k);
    }
    if (this.k >= frames.length - 1) {
      this.draw(this.k, 1);
      this.finish();
      return;
    }
    this.draw(this.k + 1, this.acc / this.tickMs());
    this.raf = nextFrame(this.loop);
  }

  // 刻み k に着いたときのできごと（光る・数字が飛ぶ・売れる）
  arrive(k) {
    const evs = this.byTick.get(k) || [];
    this.onArrive(evs, k);
    for (const e of evs) {
      if (e.type === 'ship') this.onShip(e.value, e);
    }
  }

  // 刻み k−1 から k へ、割合 f だけ進んだ絵
  draw(k, f) {
    const frames = this.res.frames;
    const prev = frames[k - 1] ?? frames[0];
    const cur = frames[k] ?? prev;
    const prevMap = new Map(prev.tokens.map((t) => [t.id, t]));
    const curMap = new Map(cur.tokens.map((t) => [t.id, t]));
    const evs = this.byTick.get(k) || [];
    const seen = new Set();
    const shipIds = new Set(evs.filter((e) => e.type === 'ship').map((e) => e.token));
    const mergedInto = new Map(evs.filter((e) => e.type === 'merged').map((e) => [e.token, e.into]));
    const splitOf = new Map(evs.filter((e) => e.type === 'split').map((e) => [e.token, e.of]));
    const L = this.L;
    for (const t of cur.tokens) {
      seen.add(t.id);
      const p = prevMap.get(t.id);
      let from;
      if (p) from = p.pos;
      else if (splitOf.has(t.id)) from = prevMap.get(splitOf.get(t.id))?.pos ?? t.pos;
      else from = -1;
      const at = from + (t.pos - from) * ease(f);
      this.put(t.id, t.kind, f >= 1 || !p ? t.value : p.value, at, t.held, 1, t);
    }
    for (const t of prev.tokens) {
      if (seen.has(t.id)) continue;
      let to = t.pos;
      if (shipIds.has(t.id)) to = L;
      else if (mergedInto.has(t.id)) to = curMap.get(mergedInto.get(t.id))?.pos ?? t.pos;
      const at = t.pos + (to - t.pos) * ease(f);
      this.put(t.id, t.kind, t.value, at, false, 1 - f * 0.9, t);
    }
    // 同じ場所にいる品は横にずらす（型抜きで分けた品が1個に見えないように）
    const groups = new Map();
    for (const [id, e] of this.els) {
      if (!e.isConnected || e.style.opacity === '0') continue;
      const k = Math.round(Number(e.dataset.at) * 2);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push([id, e]);
    }
    for (const list of groups.values()) {
      if (list.length < 2) { list[0][1].style.marginLeft = ''; continue; }
      list.sort((a, b) => a[0] - b[0]);
      list.forEach(([, e], i) => { e.style.marginLeft = `${-20 + (i - (list.length - 1) / 2) * 14}px`; });
    }
    for (const [id, e] of this.els) {
      if (!seen.has(id) && !prevMap.has(id)) {
        e.remove();
        this.els.delete(id);
      }
    }
  }

  put(id, kind, value, at, held, alpha, t = {}) {
    let e = this.els.get(id);
    if (!e) {
      e = document.createElement('div');
      e.className = 'token';
      e.innerHTML = `<span class="art"></span><span class="val"></span><span class="badge"></span>`;
      this.layer.append(e);
      this.els.set(id, e);
    }
    if (e.dataset.kind !== kind) {
      e.dataset.kind = kind;
      e.querySelector('.art').innerHTML = itemSvg(kind, 32);
    }
    const v = fmt(value);
    if (e.dataset.v !== v) {
      e.dataset.v = v;
      e.querySelector('.val').textContent = v;
    }
    // 層の数・保冷の印（雪）・溶けていく冷たい品（数字が青い）。変わったときだけ書き換える
    const b = `${t.layers ? `層${t.layers}` : ''}${t.keep ? '❄' : ''}`;
    if (e.dataset.b !== b) {
      e.dataset.b = b;
      e.querySelector('.badge').textContent = b;
    }
    const melt = t.cold && !t.keep && value >= 10 ? '1' : ''; // 小さい値は四捨五入で減らないので色を付けない
    if (e.dataset.melt !== melt) e.dataset.melt = melt;
    e.dataset.at = String(at);
    const { x, y } = this.pointAt(at);
    e.style.transform = `translate(${x}px, ${y}px)`;
    e.style.opacity = String(alpha);
    e.classList.toggle('held', !!held);
  }

  pop(text, x, y, cls = '') {
    const p = document.createElement('div');
    p.className = `pop ${cls}`;
    p.textContent = text;
    this.fx.append(p);
    const anim = p.animate([
      { transform: `translate(${x}px, ${y - 10}px)`, opacity: 1 },
      { transform: `translate(${x}px, ${y - 40}px)`, opacity: 0 },
    ], { duration: Math.max(350, 700 / this.speed), easing: 'ease-out' });
    anim.onfinish = () => p.remove();
  }

  skip() {
    if (!this.res) return;
    stopFrame(this.raf);
    for (let k = this.k + 1; k < this.res.frames.length; k++) {
      for (const e of this.byTick.get(k) || []) if (e.type === 'ship') this.onShip(e.value, e, true);
    }
    this.k = this.res.frames.length - 1;
    this.clear();
    this.finish();
  }

  finish() {
    stopFrame(this.raf);
    const res = this.res;
    this.res = null;
    setTimeout(() => {
      this.clear();
      this.onDone(res);
    }, 250);
  }

  clear() {
    for (const e of this.els.values()) e.remove();
    this.els.clear();
  }

  get running() { return !!this.res; }
}

function ease(f) {
  return f < 0 ? 0 : f > 1 ? 1 : f * f * (3 - 2 * f);
}
