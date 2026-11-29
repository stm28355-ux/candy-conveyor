// 1つの注文を流す（純粋な関数）。画面もボットもこれを使う。
// 入力：grid（rows×cols、機械か null）、items（材料の並び）、rule（大口の決まり）
// 出力：売上・コイン・機械ごとの働き・刻みごとの絵（record のとき）・注文の後の床（育った状態）
import { pathCells, neighbors } from './line.js';
import { MACHINES } from '../data/machines.js';
import { ITEMS } from '../data/items.js';
import { RULES } from '../data/rules.js';
import { FACTORIES } from '../data/factories.js';
import { FACTORY_RULES } from '../data/factoryRules.js';

const MAX_TICKS = 3000;

function tagsOf(kind, extra) {
  const base = ITEMS[kind]?.tags ?? [];
  return extra.length ? [...new Set([...base, ...extra])] : base.slice();
}

export function cloneGrid(grid) {
  return grid.map((row) => row.map((m) => (m ? { ...m, state: { ...(m.state || {}) } } : null)));
}

export function runOrder({ grid, items, rule = null, factory = 'bake' }, opts = {}) {
  const record = opts.record === true;
  const rows = grid.length;
  const cols = grid[0].length;
  const path = pathCells(cols, rows);
  const L = path.length;
  const g = grid.map((row) => row.map((m) => (m ? { ...m, state: { ...(m.state || {}) }, run: {} } : null)));
  const ruleDef = rule ? RULES[rule] : null;
  const fr = FACTORY_RULES[FACTORIES[factory]?.rule] ?? null; // 工場の決まり（溶ける・層）
  const ctx = { heat: ruleDef?.heat === true };

  const isOff = (r, c) => {
    const m = g[r][c];
    if (!m) return true;
    return ruleDef?.disabled ? ruleDef.disabled(r, c, MACHINES[m.id]) : false;
  };

  // 送風機の分（マスごとに多く動く回数）と、看板の隣の数
  const extra = Array.from({ length: rows }, () => Array(cols).fill(0));
  const nearCount = {};
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const m = g[r][c];
      if (!m) continue;
      const nb = neighbors(r, c, cols, rows);
      nearCount[m.uid] = nb.filter((p) => g[p.r][p.c]).length;
      const def = MACHINES[m.id];
      if (def.fanExtra && !isOff(r, c)) {
        for (const p of nb) extra[p.r][p.c] += def.fanExtra(m);
      }
    }
  }

  let queue = items.slice();
  if (ruleDef?.items) queue = ruleDef.items(queue);
  const tokens = [];
  let nextId = 1;
  let spawned = 0;
  let total = 0;
  let coins = 0;
  const frames = [];
  const events = [];
  const stats = {};
  for (const row of g) for (const m of row) if (m) stats[m.uid] = { id: m.id, triggers: 0, gain: 0 };

  let cur = null; // 今動いている機械
  let tick = 0;
  const gain = (n) => { if (cur) stats[cur.uid].gain += n; };
  const api = {
    add(t, n) {
      if (n <= 0) return;
      t.value += n;
      gain(n);
    },
    mul(t, f) {
      const v = Math.ceil(t.value * f);
      gain(v - t.value);
      t.value = v;
    },
    become(t, kind, n) {
      t.kind = kind;
      t.tags = tagsOf(kind, t.extra);
      t.value += n;
      gain(n);
    },
    addTag(t, tag) {
      if (t.tags.includes(tag)) return;
      t.extra.push(tag);
      t.tags = [...t.tags, tag]; // 今の印に足す（まとめた品の印を消さない）
    },
    split(t, n, keep) {
      const made = [];
      if (t.cut) return made; // 1つの品は1回だけ分けられる（品が増えすぎないように）
      t.cut = true;
      const v = Math.ceil(t.value * keep);
      gain(v * n - t.value);
      t.value = v;
      const at = tokens.indexOf(t);
      for (let i = 1; i < n; i++) {
        const copy = { ...t, id: nextId++, tags: t.tags.slice(), extra: t.extra.slice(), back: t.back.slice(), from: t.id };
        tokens.splice(at + i, 0, copy);
        if (record) events.push({ tick, type: 'split', uid: cur?.uid, token: copy.id, of: t.id });
        made.push(copy);
      }
      return made;
    },
    hold(t) {
      t.held = true;
      t.holder = cur?.uid;
    },
    merge(parts, t, kind, value, tags) {
      const before = parts.reduce((s, p) => s + p.value, 0) + t.value;
      for (const p of parts) {
        p.gone = true;
        p.held = false;
        if (record) events.push({ tick, type: 'merged', uid: cur?.uid, token: p.id, into: t.id });
      }
      const carried = ['keep', 'cold'].filter((x) => [t, ...parts].some((p) => p.tags.includes(x)) && !tags.includes(x));
      t.kind = kind;
      t.tags = [...tags, ...carried]; // 保冷・冷たいは混ぜても残す
      t.extra = tags.filter((x) => !(ITEMS[kind]?.tags ?? []).includes(x)); // 種類の印でない物は残す
      t.value = value;
      t.layers = Math.max(t.layers ?? 0, ...parts.map((p) => p.layers ?? 0));
      gain(value - before);
    },
    back(t, m, n) {
      if (t.back.includes(m.uid)) return;
      t.back.push(m.uid);
      const to = Math.max(-1, t.pos - n - 1);
      if (record) events.push({ tick, type: 'back', uid: m.uid, token: t.id, from: t.pos, to: to + 1 });
      t.pos = to;
      t.moved = true;
    },
    addLayer(t, n = 1) { t.layers = (t.layers ?? 0) + n; },
    neighborCount(m) { return nearCount[m.uid] ?? 0; },
    coin(n) { if (n > 0) coins += n; },
  };

  const spawn = (kind) => {
    const t = {
      id: nextId++, kind, value: ITEMS[kind]?.value ?? 1, tags: tagsOf(kind, []), extra: [],
      pos: 0, held: false, gone: false, shipped: false, back: [], noHold: false, index: spawned, layers: 0,
    };
    if (ruleDef?.onSpawn) ruleDef.onSpawn(t, spawned, api);
    spawned++;
    tokens.push(t);
    return t;
  };

  const trigger = (t) => {
    const cell = path[t.pos];
    const m = g[cell.r][cell.c];
    if (!m || isOff(cell.r, cell.c)) return;
    const def = MACHINES[m.id];
    if (!def.enter) return;
    if (def.hold && t.noHold) return;
    const times = 1 + extra[cell.r][cell.c];
    const before = t.value;
    const kindBefore = t.kind;
    const mark0 = `${t.tags.join()}|${t.layers}|${tokens.length}|${coins}|${stats[m.uid].gain}`;
    cur = m;
    t.moved = false;
    if (def.hold) {
      def.enter.call(def, t, m, api, times);
    } else {
      for (let k = 0; k < times; k++) {
        if (t.gone || t.held || t.shipped || t.moved) break;
        def.enter.call(def, t, m, api);
      }
    }
    stats[m.uid].triggers++;
    // 何か変わったか（値・種類・印・層・数・コイン・ためた・戻した）。変わらなければ画面は弾ませない
    const changed = t.value !== before || t.kind !== kindBefore || t.held || t.moved || t.gone || `${t.tags.join()}|${t.layers}|${tokens.length}|${coins}|${stats[m.uid].gain}` !== mark0;
    if (record) events.push({ tick, type: 'work', uid: m.uid, token: t.id, before, after: t.value, kindBefore, kind: t.kind, held: t.held, changed });
    cur = null;
  };

  let factoryGain = 0;
  const ship = (t) => {
    if (ruleDef?.onShip) ruleDef.onShip(t);
    if (fr?.onShip) {
      const v0 = t.value;
      fr.onShip(t);
      factoryGain += t.value - v0; // 工場の決まり（層）で増えた分。どの機械の働きにも入らないので別に数える
    }
    t.shipped = true;
    total += t.value;
    if (record) events.push({ tick, type: 'ship', token: t.id, value: t.value, kind: t.kind });
  };

  const snap = () => tokens.filter((t) => !t.gone && !t.shipped).map((t) => ({ id: t.id, kind: t.kind, value: t.value, pos: t.pos, held: t.held, layers: t.layers, keep: t.tags.includes('keep'), cold: t.tags.includes('cold') }));

  if (record) frames.push({ tick: 0, tokens: [] });
  while (tick < MAX_TICKS) {
    const alive = tokens.filter((t) => !t.gone && !t.shipped);
    if (!queue.length && alive.every((t) => t.held)) {
      if (!alive.length) break;
      // 最後までためていた品は、そのまま流す（まとめの得はなし）
      for (const t of alive) {
        t.held = false;
        t.noHold = true;
      }
      for (const row of g) for (const m of row) if (m) { m.run.wait = null; m.run.buf = []; }
      if (record) events.push({ tick, type: 'release', tokens: alive.map((t) => t.id) });
    }
    tick++;
    const moving = tokens.filter((t) => !t.gone && !t.shipped && !t.held).sort((a, b) => b.pos - a.pos || a.id - b.id);
    const entered = [];
    for (const t of moving) {
      t.pos += 1;
      if (fr?.onMove) fr.onMove(t, ctx);
      if (t.pos >= L) ship(t);
      else entered.push(t);
    }
    if (queue.length) entered.push(spawn(queue.shift()));
    for (const t of entered) if (!t.gone && !t.held && !t.shipped) trigger(t);
    if (record) frames.push({ tick, tokens: snap() });
  }

  // 注文の終わり（育つ・コイン）
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const m = g[r][c];
      if (!m) continue;
      const def = MACHINES[m.id];
      if (def.endOrder) {
        cur = m;
        def.endOrder.call(def, m, api);
        cur = null;
      }
    }
  }

  const gridAfter = g.map((row) => row.map((m) => (m ? { uid: m.uid, id: m.id, lv: m.lv, state: m.state } : null)));
  return { total, coins, factoryGain, ticks: tick, stats, frames, events, gridAfter, shippedCount: tokens.filter((t) => t.shipped).length };
}
