import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runOrder } from '../src/core/sim.js';
import { pathCells, neighbors, indexOf } from '../src/core/line.js';
import { MACHINES, MACHINE_IDS } from '../src/data/machines.js';
import { ITEMS, MIX_RECIPES } from '../src/data/items.js';

let uid = 1;
const M = (id, lv = 1, state = {}) => ({ uid: uid++, id, lv, state });
// rows 行の床を、ラインの順に機械を並べて作る（null は空き）
function lineGrid(cols, list) {
  const grid = Array.from({ length: 3 }, () => Array(cols).fill(null));
  const cells = pathCells(cols);
  list.forEach((m, i) => { if (m) grid[cells[i].r][cells[i].c] = m; });
  return grid;
}

test('ラインはへびの形で床を全部通る', () => {
  const cells = pathCells(3);
  assert.deepEqual(cells.map((p) => `${p.r}${p.c}`), ['00', '01', '02', '12', '11', '10', '20', '21', '22']);
  for (const [i, p] of cells.entries()) assert.equal(indexOf(p.r, p.c, 3), i);
  assert.equal(neighbors(1, 1, 3).length, 4);
  assert.equal(neighbors(0, 0, 3).length, 2);
});

test('機械がなければ材料の値のまま売れる', () => {
  const r = runOrder({ grid: lineGrid(2, []), items: ['wheat', 'sugar', 'milk'] });
  assert.equal(r.total, 3);
  assert.equal(r.shippedCount, 3);
  assert.equal(r.ticks, 3 + 6); // 3個目は3刻み目に入り、6刻み後に出荷口へ
});

test('名札は通った品に足す', () => {
  const r = runOrder({ grid: lineGrid(2, [M('tag'), M('tag', 2)]), items: ['wheat', 'wheat'] });
  assert.equal(r.total, 2 * (1 + 1 + 2));
});

test('石臼→かまどで小麦がパンになる', () => {
  const r = runOrder({ grid: lineGrid(2, [M('mill'), M('oven')]), items: ['wheat'] });
  assert.equal(r.total, 1 + 2 + 6);
});

test('混ぜ鍋は2個を1個にし、レシピがあればお菓子になる', () => {
  // 小麦粉＋砂糖＝生地（1+2 と 1、＋3＋2）→ かまどでクッキー ＋8
  const r = runOrder({ grid: lineGrid(2, [M('mill'), M('mixer'), M('oven')]), items: ['wheat', 'sugar'], }, { record: true });
  assert.equal(r.shippedCount, 1);
  assert.equal(r.total, 3 + 1 + 3 + 2 + 8);
  const ship = r.events.find((e) => e.type === 'ship');
  assert.equal(ship.kind, 'cookie');
});

test('混ぜ鍋にレシピがない2個はまぜものになる', () => {
  const r = runOrder({ grid: lineGrid(2, [M('mixer')]), items: ['wheat', 'wheat'] }, { record: true });
  assert.equal(r.total, 2);
  assert.equal(r.events.find((e) => e.type === 'ship').kind, 'mix');
});

test('最後までためた品は、そのまま流して売る', () => {
  const r = runOrder({ grid: lineGrid(2, [M('boxer'), M('tag')]), items: ['wheat', 'wheat'] });
  // 2個しかないので箱にならない。名札は通る
  assert.equal(r.total, 2 * 2);
  assert.equal(r.shippedCount, 2);
});

test('箱詰めは3個を1個にして掛ける', () => {
  const r = runOrder({ grid: lineGrid(2, [M('tag'), M('boxer')]), items: ['wheat', 'wheat', 'wheat'] });
  assert.equal(r.shippedCount, 1);
  assert.equal(r.total, Math.ceil(6 * 1.5));
});

test('型抜きは品を2つに分け、後ろの名札が2回働く', () => {
  const r = runOrder({ grid: lineGrid(2, [M('tag', 3), M('cutter'), M('tag')]), items: ['wheat'] });
  // 1+3=4 → 60% 切り上げ 3 ×2 個 → それぞれ +1
  assert.equal(r.shippedCount, 2);
  assert.equal(r.total, 2 * (3 + 1));
});

test('送風機は上下左右の機械を多く動かす（ラインの順ではなく床の隣）', () => {
  // 3列：ラインの 1 番（0,1）と 4 番（1,1）は上下で隣。送風機を 4 番に置き、名札を 1 番に。
  const grid = lineGrid(3, [null, M('tag'), null, null, M('fan')]);
  const r = runOrder({ grid, items: ['wheat'] });
  assert.equal(r.total, 1 + 2);
});

test('看板は隣の機械の数だけ足す', () => {
  const grid = lineGrid(3, [null, M('sign'), null, null, M('fan')]);
  // 看板（0,1）の隣：(0,0)空 (0,2)空 (1,1)送風機 → 1つ。送風機で2回動く → +1×2
  const r = runOrder({ grid, items: ['wheat'] });
  assert.equal(r.total, 1 + 2);
});

test('熟成だるは注文のたびに育つ', () => {
  const b = M('barrel');
  const r1 = runOrder({ grid: lineGrid(2, [b]), items: ['wheat'] });
  assert.equal(r1.total, 3);
  const r2 = runOrder({ grid: r1.gridAfter, items: ['wheat'] });
  assert.equal(r2.total, 5);
  assert.equal(b.state.age, undefined, '入力の床は変えない');
});

test('鐘は通った数を足す', () => {
  const r = runOrder({ grid: lineGrid(2, [M('bell')]), items: ['wheat', 'wheat', 'wheat'] });
  assert.equal(r.total, 3 + 1 + 1 + 2); // n×0.5 切り上げ
});

test('包み紙は最初の数回だけ掛ける', () => {
  const r = runOrder({ grid: lineGrid(2, [M('tag', 3), M('wrapper')]), items: Array(5).fill('wheat') });
  assert.equal(r.total, 3 * 8 + 2 * 4);
});

test('金の皿は30以上の品だけ掛ける', () => {
  const r = runOrder({ grid: lineGrid(2, [M('gold')]), items: ['wheat'] });
  assert.equal(r.total, 1);
});

test('戻りベルトは前のマスをもう一度通す（同じ品は1回）', () => {
  const r = runOrder({ grid: lineGrid(2, [M('tag'), M('tag'), M('returnBelt')]), items: ['wheat'] });
  // 名札2つ → 3。戻って名札2つをもう一度 → 5
  assert.equal(r.total, 5);
});

test('貯金箱はコインを生む', () => {
  const r = runOrder({ grid: lineGrid(2, [M('piggy')]), items: Array(10).fill('wheat') });
  assert.equal(r.coins, 2);
  assert.equal(r.total, 10);
});

test('大口の決まり：焦げた2個・まん中の行が止まる', () => {
  const r1 = runOrder({ grid: lineGrid(2, []), items: ['wheat', 'wheat', 'wheat'], rule: 'burnt' });
  assert.equal(r1.total, 1);
  // 2列の床でまん中の行は ラインの 2・3 番
  const r2 = runOrder({ grid: lineGrid(2, [M('tag'), M('tag'), M('tag')]), items: ['wheat'], rule: 'midStop' });
  assert.equal(r2.total, 3);
});

test('記録の絵は刻みごとに品の位置を持つ', () => {
  const r = runOrder({ grid: lineGrid(2, [M('tag')]), items: ['wheat', 'wheat'] }, { record: true });
  assert.equal(r.frames.length, r.ticks + 1);
  assert.equal(r.frames[1].tokens[0].pos, 0);
});

test('どの機械にも名前・説明・理由がある', () => {
  for (const id of MACHINE_IDS) {
    const d = MACHINES[id];
    assert.ok(d.name, id);
    assert.ok(d.why && d.why.length > 10, `${id} の why`);
    for (const lv of [1, 2, 3]) assert.ok(d.text(lv, { lv, state: {} }).length > 4, `${id} Lv${lv}`);
    assert.ok([1, 2, 3].includes(d.rarity), id);
  }
});

test('レシピの品は全部ある', () => {
  for (const r of MIX_RECIPES) for (const k of [r.a, r.b, r.out]) assert.ok(ITEMS[k], k);
});

test('氷菓子の工場：冷たい品は進むごとに溶け、保冷の品は溶けない', () => {
  const g = () => lineGrid(2, [M('tag', 3), M('tag', 3), M('tag', 3), M('freezer')]);
  assert.equal(runOrder({ grid: g(), items: ['milk'], factory: 'bake' }).total, 15);
  // 15 → 14 → 13 → 12（3回動いて出荷）
  assert.equal(runOrder({ grid: g(), items: ['milk'], factory: 'ice' }).total, 12);
  const kept = lineGrid(2, [M('tag', 3), M('tag', 3), M('tag', 3), M('freezer'), M('cooler')]);
  // 15 → 14（保冷箱へ動く）→ 保冷 ＋1 ＝ 15 → もう溶けない
  assert.equal(runOrder({ grid: kept, items: ['milk'], factory: 'ice' }).total, 15);
});

test('チョコレートの工場：層は売るときに掛かる', () => {
  const r = runOrder({ grid: lineGrid(2, [M('coater'), M('coater')]), items: ['sugar'], factory: 'choco' });
  assert.equal(r.total, (1 + 2 + 2) * 2);
});

test('かき氷機は氷を2つに分け、どちらにも足す', () => {
  const r = runOrder({ grid: lineGrid(2, [M('shaver')]), items: ['ice'], factory: 'bake' });
  assert.equal(r.shippedCount, 2);
  assert.equal(r.total, 2 * (1 + 2));
});

test('印をつける機械は、まとめた品の印を消さない', () => {
  // 小麦3個→石臼→かまど→箱詰め（焼き の印つき）→砂糖ふりかけ（甘い を足す）→焼き印（焼き に＋6）
  const base = [M('mill'), M('oven'), M('boxer'), M('brand')];
  const withSugar = [M('mill'), M('oven'), M('boxer'), M('sprinkler'), M('brand')];
  const a = runOrder({ grid: lineGrid(3, base), items: ['wheat', 'wheat', 'wheat'] }).total;
  const b = runOrder({ grid: lineGrid(3, withSugar), items: ['wheat', 'wheat', 'wheat'] }).total;
  assert.ok(b >= a, `${b} >= ${a}`);
});

test('かき氷機は、型抜きで分けた氷を分け直さない', () => {
  const r = runOrder({ grid: lineGrid(2, [M('cutter'), M('shaver')]), items: ['ice'] });
  assert.equal(r.shippedCount, 2);
  // 1 → 60% 切り上げ 1 ×2 → それぞれかき氷 ＋2
  assert.equal(r.total, 2 * 3);
});

test('混ぜ鍋で混ぜても、保冷の印は残る', () => {
  const r = runOrder({ grid: lineGrid(2, [M('churner'), M('cooler'), M('mixer')]), items: ['milk', 'berry'], factory: 'ice' }, { record: true });
  const kinds = r.frames.flatMap((f) => f.tokens).filter((t) => t.kind === 'parfait');
  assert.ok(kinds.length > 0, 'パフェができる');
  assert.ok(kinds.every((t) => t.keep), 'パフェに保冷の印が残る');
});

test('大口の決まりは、氷菓子・チョコの機械も止める', async () => {
  const { RULES } = await import('../src/data/rules.js');
  for (const [rule, ids] of [['noMul', ['parfaitGlass', 'temper', 'goldLeaf']], ['noCount', ['shaver', 'mold']], ['noNear', ['frostSign']]]) {
    for (const id of ids) assert.ok(RULES[rule].disabled(0, 0, MACHINES[id]), `${rule} が ${id} を止める`);
  }
});
