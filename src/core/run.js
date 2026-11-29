// 1回の周回（注文の並び・店・買う・売る・並べ替え・注文を流す）。状態はただの物（保存できる）。
// 関数は状態を書き換える。画面やボットで「試す」ときは cloneRun で写してから使う。
import { rng, mixSeed } from './rng.js';
import { runOrder } from './sim.js';
import { emptyGrid, widen as widenGrid, MAX_COLS, pathCells } from './line.js';
import { MACHINES, RARITY_PRICE } from '../data/machines.js';
import { BALANCE as B } from '../data/balance.js';
import { FACTORIES } from '../data/factories.js';
import { RULES } from '../data/rules.js';

export const RUN_VERSION = 1;

function niceRound(x) {
  if (x < 100) return Math.round(x);
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}

// ★の倍率：工場ごとに変えられる。1日目は手持ちが少ないので、日を追って倍率まで上げる（B.starRamp）
export function starMul(f, stars, day) {
  const m = (f.starMul ?? B.starMul)[stars] ?? 1;
  return 1 + (m - 1) * (B.starRamp[day - 1] ?? 1);
}

export function makeOrders(factoryId, stars, seed) {
  const f = FACTORIES[factoryId];
  const R = rng(mixSeed(seed, factoryId, 'orders'));
  const later = R.shuffle(f.rules.filter((x) => !f.firstRules.includes(x)));
  const dayRules = [R.pick(f.firstRules), ...later].slice(0, B.days);
  const orders = [];
  for (let d = 1; d <= B.days; d++) {
    for (let s = 0; s < B.ordersPerDay; s++) {
      const n = B.itemCount(d, s);
      // 注文ごとに、ある材料が多めの日がある（見えるので運ではない）
      const theme = R.next() < 0.45 ? R.pick(f.items)[0] : null;
      const weights = f.items.map(([k, w]) => [k, k === theme ? w * 3 : w]);
      const items = Array.from({ length: n }, () => R.weighted(weights));
      const rule = s === B.ordersPerDay - 1 ? dayRules[d - 1] : null;
      const table = f.targets ?? B.targets;
      const target = niceRound(table[d - 1][s] * starMul(f, stars, d) * (rule ? RULES[rule].mul : 1));
      orders.push({ day: d, slot: s, items, target, rule, theme, factory: factoryId });
    }
  }
  return orders;
}

export function newRun({ seed = (Math.random() * 2 ** 31) | 0, factory = 'bake', stars = 1 } = {}) {
  const run = {
    v: RUN_VERSION,
    seed, factory, stars,
    index: 0, // 何番目の注文か（0〜14）
    coins: B.startCoins,
    cols: B.startCols,
    grid: emptyGrid(B.startCols),
    nextUid: 1,
    orders: makeOrders(factory, stars, seed),
    shop: null,
    shopNo: 0,
    history: [],
    result: null,
  };
  const cells = pathCells(run.cols);
  B.startMachines.forEach((id, i) => {
    const { r, c } = cells[i];
    run.grid[r][c] = newMachine(run, id, 0);
  });
  rollShop(run);
  return run;
}

export function cloneRun(run) {
  return structuredClone(run);
}

export function newMachine(run, id, paid) {
  return { uid: run.nextUid++, id, lv: 1, state: {}, paid };
}

export function currentOrder(run) {
  return run.orders[run.index] ?? null;
}

export function dayOf(run) {
  return currentOrder(run)?.day ?? B.days;
}

export function machines(run) {
  const out = [];
  run.grid.forEach((row, r) => row.forEach((m, c) => { if (m) out.push({ m, r, c }); }));
  return out;
}

export function emptyCellsInLine(run) {
  return pathCells(run.cols).filter(({ r, c }) => !run.grid[r][c]);
}

export function priceOf(id) {
  return RARITY_PRICE[MACHINES[id].rarity];
}

// 店の品を並べる（周回の種・店の番号・入れ替えの回数で決まる）
export function rollShop(run, rerolls = 0) {
  const f = FACTORIES[run.factory];
  const R = rng(mixSeed(run.seed, 'shop', run.shopNo, rerolls));
  const day = dayOf(run);
  const w = B.rarityWeights[Math.min(day, B.rarityWeights.length) - 1];
  const pool = f.machines.slice();
  const offers = [];
  for (let i = 0; i < B.offers && pool.length; i++) {
    const byRarity = [1, 2, 3].map((rar) => pool.filter((id) => MACHINES[id].rarity === rar));
    const rar = R.weighted([1, 2, 3].filter((x) => byRarity[x - 1].length).map((x) => [x, w[x - 1]]));
    const id = R.pick(byRarity[rar - 1]);
    pool.splice(pool.indexOf(id), 1);
    offers.push({ id, price: priceOf(id), sold: false });
  }
  run.shop = {
    offers,
    rerolls,
    widen: run.cols < MAX_COLS ? { price: B.widenPrice[run.cols - 2] } : null,
  };
  return run.shop;
}

export function rerollCost(run) {
  return B.rerollBase + (run.shop?.rerolls ?? 0);
}

export function reroll(run) {
  const cost = rerollCost(run);
  if (run.coins < cost) return false;
  run.coins -= cost;
  const keepWiden = run.shop.widen; // 床を広げるは1つの店で1回だけ
  rollShop(run, run.shop.rerolls + 1);
  run.shop.widen = keepWiden;
  return true;
}

// 同じ機械で Lv3 未満の物（合体できる物）
export function mergeTarget(run, id) {
  const found = machines(run).filter(({ m }) => m.id === id && m.lv < B.maxLv);
  found.sort((a, b) => b.m.lv - a.m.lv);
  return found[0] ?? null;
}

// 買う。mode：'merge'（合体）・'new'（別に置く）・'auto'（合体できれば合体）
export function buy(run, offerIndex, mode = 'auto', at = null) {
  const o = run.shop?.offers[offerIndex];
  if (!o || o.sold || run.coins < o.price) return false;
  const target = mergeTarget(run, o.id);
  if ((mode === 'merge' || mode === 'auto') && target) {
    target.m.lv++;
    target.m.paid += o.price;
  } else {
    if (mode === 'merge') return false;
    const spot = at && !run.grid[at.r]?.[at.c] ? at : emptyCellsInLine(run)[0];
    if (!spot) return false;
    run.grid[spot.r][spot.c] = newMachine(run, o.id, o.price);
  }
  run.coins -= o.price;
  o.sold = true;
  return true;
}

export function sell(run, r, c) {
  const m = run.grid[r]?.[c];
  if (!m) return false;
  run.coins += Math.floor(m.paid / 2);
  run.grid[r][c] = null;
  return true;
}

export function move(run, a, b) {
  const t = run.grid[a.r][a.c];
  run.grid[a.r][a.c] = run.grid[b.r][b.c];
  run.grid[b.r][b.c] = t;
}

export function widen(run) {
  const w = run.shop?.widen;
  if (!w || run.coins < w.price || run.cols >= MAX_COLS) return false;
  run.coins -= w.price;
  run.grid = widenGrid(run.grid);
  run.cols++;
  run.shop.widen = null;
  return true;
}

export function coinsFor(total, target) {
  const over = total / target - 1;
  const bonus = over > 0 ? Math.min(B.coinOverMax, Math.floor(over / B.coinOverStep)) : 0;
  return B.coinBase + bonus;
}

// 今の注文を流す。届かなければ周回は終わり
export function play(run, opts = {}) {
  const order = currentOrder(run);
  if (!order || run.result) return null;
  const res = runOrder({ grid: run.grid, items: order.items, rule: order.rule, factory: order.factory }, opts);
  // 床は育った状態に（paid などは元の物を残す）
  run.grid = run.grid.map((row, r) => row.map((m, c) => (m ? { ...m, state: res.gridAfter[r][c].state } : null)));
  const ok = res.total >= order.target || opts.noFail === true; // noFail は釣り合いを測る道具だけが使う
  const gained = ok ? coinsFor(res.total, order.target) + res.coins : 0;
  run.history.push({ day: order.day, slot: order.slot, total: res.total, target: order.target, coins: gained, ok });
  if (!ok) {
    run.result = 'lost';
    run.shop = null;
    return res;
  }
  run.coins += gained;
  run.index++;
  if (run.index >= run.orders.length) {
    run.result = 'won';
    run.shop = null;
  } else {
    run.shopNo++;
    rollShop(run);
  }
  return res;
}
