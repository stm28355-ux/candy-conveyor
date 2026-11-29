// 効果音（WebAudio で短い音をその場で作る。音のファイルは使わない）
let ctx = null;
let master = null;
let level = 0.5; // 0〜1（設定の「音の大きさ」）
let lastAt = {};

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.18 * level;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function setLevel(v) {
  level = Math.max(0, Math.min(1, v));
  if (master) master.gain.value = 0.18 * level;
}

function tone(freq, dur, { type = 'square', at = 0, slide = 0, vol = 1 } = {}) {
  const c = ctx;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const SOUNDS = {
  tap: () => tone(660, 0.05, { vol: 0.4 }),
  buy: () => { tone(523, 0.07); tone(784, 0.1, { at: 0.06 }); },
  merge: () => { tone(523, 0.06); tone(659, 0.06, { at: 0.05 }); tone(1047, 0.12, { at: 0.1 }); },
  sell: () => tone(440, 0.12, { slide: -180, vol: 0.6 }),
  work: () => tone(880, 0.035, { type: 'triangle', vol: 0.35 }),
  mul: () => tone(990, 0.06, { type: 'triangle', slide: 300, vol: 0.5 }),
  ship: () => tone(1320, 0.05, { type: 'sine', vol: 0.6 }),
  ok: () => { tone(523, 0.1); tone(659, 0.1, { at: 0.09 }); tone(784, 0.1, { at: 0.18 }); tone(1047, 0.22, { at: 0.27 }); },
  ng: () => { tone(330, 0.18, { slide: -60 }); tone(247, 0.3, { at: 0.16, slide: -60 }); },
};

// 同じ音は短い間に重ねない（流している間に鳴りすぎないように）
const BUSY = new Set(['work', 'mul', 'ship']);
let busyAt = -1e9;
const GAP = { work: 70, mul: 90, ship: 60, tap: 40 };

export function play(name) {
  if (level <= 0) return;
  if (!ensure()) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const now = performance.now();
  if (GAP[name] && now - (lastAt[name] ?? -1e9) < GAP[name]) return;
  // 流している間の音（働く・掛ける・出荷）は、合わせて 90ms に1つまで
  if (BUSY.has(name)) {
    if (now - busyAt < 90) return;
    busyAt = now;
  }
  lastAt[name] = now;
  try {
    SOUNDS[name]?.();
  } catch {
    // 音が出せなくても遊べるようにする
  }
}
