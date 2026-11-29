// ボット（釣り合いを測る道具。ゲームの中では「おすすめの並べ方」にも使える）
// 並べ方の最適化：入れ替えを試して、次の注文の売上が上がれば残す
// 店の選び方：買った後の「次の注文（と、その次）の売上 ÷ 目標」で比べる
import { runOrder } from './sim.js';
import * as R from './run.js';
import { MACHINES } from '../data/machines.js';

const allCells = (grid) => {
  const out = [];
  grid.forEach((row, r) => row.forEach((_, c) => out.push({ r, c })));
  return out;
};

export function totalOn(grid, order) {
  return runOrder({ grid, items: order.items, rule: order.rule, factory: order.factory }).total;
}

// コインの見込み（貯金箱など）も少し数える：1コイン ≒ 売上の2%
function coinsOn(grid, order) {
  return runOrder({ grid, items: order.items, rule: order.rule, factory: order.factory }).coins;
}

const swap = (g, a, b) => {
  const t = g[a.r][a.c];
  g[a.r][a.c] = g[b.r][b.c];
  g[b.r][b.c] = t;
};

// 全部の入れ替えを試す（よくなる間くり返す）
export function arrange(grid, order, { passes = 3 } = {}) {
  const g = grid.map((row) => row.slice());
  const cells = allCells(g);
  let best = totalOn(g, order);
  for (let p = 0; p < passes; p++) {
    let improved = false;
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i];
        const b = cells[j];
        if (!g[a.r][a.c] && !g[b.r][b.c]) continue;
        swap(g, a, b);
        const s = totalOn(g, order);
        if (s > best) {
          best = s;
          improved = true;
        } else swap(g, a, b);
      }
    }
    if (!improved) break;
  }
  return { grid: g, total: best };
}

// 1つの機械だけを動かして、一番よい場所を探す（買う前に試す用。速い）
export function placeOne(grid, at, order) {
  const g = grid.map((row) => row.slice());
  const cells = allCells(g);
  let best = totalOn(g, order);
  let pos = at;
  for (const b of cells) {
    if (b.r === pos.r && b.c === pos.c) continue;
    swap(g, pos, b);
    const s = totalOn(g, order);
    if (s > best) {
      best = s;
      pos = b;
    } else swap(g, pos, b);
  }
  return { grid: g, total: best };
}

const util = (total, target) => Math.log(Math.max(0.05, Math.min(total / target, 4)));

// 床の強さ：次の注文（重み1）と、その次（重み look）と、次の大口の注文（重み lookBig、決まりつき）
function score(run, grid, look, lookBig = 0) {
  const o1 = run.orders[run.index];
  const o2 = run.orders[run.index + 1];
  const r1 = runOrder({ grid, items: o1.items, rule: o1.rule, factory: o1.factory });
  let s = util(r1.total, o1.target) + 0.02 * r1.coins;
  if (look > 0 && o2) s += look * util(totalOn(grid, o2), o2.target);
  if (lookBig > 0 && !o1.rule) {
    const big = run.orders.slice(run.index + 2).find((o) => o.rule);
    if (big) s += lookBig * util(totalOn(grid, big), big.target);
  }
  return s;
}

function findUid(grid, uid) {
  for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid[r].length; c++) if (grid[r][c]?.uid === uid) return { r, c };
  return null;
}

// 店で1つ買う候補を全部作って比べる
function candidates(run, cfg) {
  const out = [];
  const shop = run.shop;
  shop.offers.forEach((o, i) => {
    if (o.sold || run.coins < o.price) return;
    const modes = [];
    if (R.mergeTarget(run, o.id)) modes.push('merge');
    if (R.emptyCellsInLine(run).length) modes.push('new');
    for (const mode of modes) out.push({ kind: 'buy', i, mode, id: o.id, price: o.price });
    // 床がいっぱいなら、いちばん弱い機械を売って置く
    if (!modes.includes('new') && cfg.sellToMake) out.push({ kind: 'swapBuy', i, id: o.id, price: o.price });
  });
  if (shop.widen && run.coins >= shop.widen.price && (cfg.widen === 'always' || R.emptyCellsInLine(run).length <= 1)) {
    out.push({ kind: 'widen', price: shop.widen.price });
  }
  return out;
}

function weakest(run) {
  const o = run.orders[run.index];
  const base = totalOn(run.grid, o);
  let worst = null;
  for (const { m, r, c } of R.machines(run)) {
    const g = run.grid.map((row) => row.slice());
    g[r][c] = null;
    const loss = base - totalOn(g, o);
    if (!worst || loss < worst.loss) worst = { r, c, loss, m };
  }
  return worst;
}

function apply(run, cand) {
  if (cand.kind === 'buy') {
    const before = new Set(R.machines(run).map(({ m }) => m.uid));
    if (!R.buy(run, cand.i, cand.mode)) return null;
    const added = R.machines(run).find(({ m }) => !before.has(m.uid));
    return added ? { r: added.r, c: added.c } : 'merged';
  }
  if (cand.kind === 'swapBuy') {
    const w = weakest(run);
    if (!w) return null;
    R.sell(run, w.r, w.c);
    if (!R.buy(run, cand.i, 'new', { r: w.r, c: w.c })) return null;
    return { r: w.r, c: w.c };
  }
  if (cand.kind === 'widen') return R.widen(run) ? 'widened' : null;
  return null;
}

// 1つの店での買い物。cfg：look（次の次を見る重み）・prefer（好む機械と重み）・reroll（入れ替え回数）など
export function shopTurn(run, cfg = {}) {
  const c = { look: 0.5, lookBig: 0, prefer: {}, rerolls: 1, sellToMake: true, widen: 'full', minGain: 0.01, keep: 0, ...cfg };
  const order = run.orders[run.index];
  // 今の並びを整えてから
  run.grid = arrange(run.grid, order, { passes: 2 }).grid;
  let cur = score(run, run.grid, c.look, c.lookBig);
  let rerolled = 0;
  for (let step = 0; step < 8; step++) {
    let best = null;
    for (const cand of candidates(run, c)) {
      if (run.coins - cand.price < c.keep && cand.kind !== 'widen') continue;
      const trial = R.cloneRun(run);
      const spot = apply(trial, cand);
      if (!spot) continue;
      if (spot && typeof spot === 'object') trial.grid = placeOne(trial.grid, spot, order).grid;
      let s = score(trial, trial.grid, c.look, c.lookBig);
      if (cand.kind === 'widen') {
        // 広げた床は、すぐには売上を変えない。次の買い物の見込みで少し足す
        s += 0.04 * (R.emptyCellsInLine(trial).length);
      }
      const pref = c.prefer[cand.id] ?? 0;
      s += pref;
      if (!best || s > best.s) best = { cand, s };
    }
    if (best && best.s > cur + c.minGain) {
      apply(run, best.cand);
      run.grid = arrange(run.grid, order, { passes: 1 }).grid;
      cur = score(run, run.grid, c.look, c.lookBig);
      continue;
    }
    if (rerolled < c.rerolls && run.coins >= R.rerollCost(run) + 3) {
      R.reroll(run);
      rerolled++;
      continue;
    }
    break;
  }
  run.grid = arrange(run.grid, order, { passes: 3 }).grid;
}

export const BOTS = {
  // 工夫するボット：次の次まで見る・入れ替える・売って置き換える
  smart: { look: 0.5, lookBig: 0.5, rerolls: 2, sellToMake: true },
  // 素直なボット：次の注文だけ見る・入れ替えない・売らない（並べ方は最適化する）
  simple: { look: 0, rerolls: 0, sellToMake: false },
};

// 型を決めたボット（好む機械に足す重み）
export const STYLES = {
  split: { cutter: 0.25, tag: 0.08, bell: 0.15, sign: 0.05 },
  box: { boxer: 0.3, gold: 0.25, wrapper: 0.1 },
  fan: { fan: 0.3, sign: 0.1 },
  grow: { barrel: 0.3, bell: 0.15 },
  recipe: { mill: 0.1, oven: 0.15, mixer: 0.2, decorator: 0.15, ribbon: 0.1 },
  ice: { freezer: 0.25, cooler: 0.2, chillShelf: 0.2, iceRoom: 0.2 },
  choco: { coater: 0.3, temper: 0.2, goldLeaf: 0.2, cooling: 0.15 },
};

export function playRun(seed, botName = 'smart', opts = {}) {
  const cfg = { ...BOTS[botName] ?? BOTS.smart, ...(opts.cfg ?? {}) };
  if (opts.style) cfg.prefer = STYLES[opts.style];
  const run = R.newRun({ seed, factory: opts.factory ?? 'bake', stars: opts.stars ?? 1 });
  const log = [];
  while (!run.result) {
    shopTurn(run, cfg);
    const order = R.currentOrder(run);
    const res = R.play(run, { noFail: opts.noFail === true });
    log.push({ day: order.day, slot: order.slot, total: res.total, target: order.target, coins: run.coins, cols: run.cols, machines: R.machines(run).map(({ m }) => `${m.id}${m.lv}`) });
  }
  return { run, log };
}

export { findUid, MACHINES };
