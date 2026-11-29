// 目標の数字の案を出す道具。ボットを「届かなくても続ける」で回し、注文ごとの売上の分布から目標を決める。
// node tools/tune-targets.mjs [--n 60] [--bot simple] [--qreg 0.05] [--qbig 0.12] [--stars 1]
// 大口の注文は、同じ床で決まりなしに流した売上と比べて、決まりの重さ（ruleMul）も出す。
import { playRun } from '../src/core/bot.js';
import { runOrder } from '../src/core/sim.js';
import { BALANCE } from '../src/data/balance.js';
import { FACTORIES } from '../src/data/factories.js';

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};
const N = Number(arg('n', 60));
const bot = arg('bot', 'simple');
const qreg = Number(arg('qreg', 0.05));
const qbig = Number(arg('qbig', 0.12));
const stars = Number(arg('stars', 1));
const factory = arg('factory', 'bake');

const totals = Array.from({ length: 15 }, () => []);
const plain = Array.from({ length: 15 }, () => []);
const ruleRatio = {};

// 1回ずつ、注文を流す前の床を覚えるために play を包む
import * as R from '../src/core/run.js';
import { shopTurn, BOTS } from '../src/core/bot.js';
for (let k = 0; k < N; k++) {
  const run = R.newRun({ seed: 5000 + k, stars, factory });
  while (!run.result) {
    shopTurn(run, BOTS[bot]);
    const o = R.currentOrder(run);
    const i = run.index;
    if (o.rule) {
      const without = runOrder({ grid: run.grid, items: o.items, rule: null, factory: o.factory }).total;
      plain[i].push(without);
    }
    const res = R.play(run, { noFail: true });
    totals[i].push(res.total);
    if (o.rule) {
      const without = plain[i][plain[i].length - 1];
      (ruleRatio[o.rule] ??= []).push(res.total / Math.max(1, without));
    }
  }
}
const q = (a, p) => {
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor((s.length - 1) * p)))];
};
const med = (a) => q(a, 0.5);
const ruleMul = Object.fromEntries(Object.entries(ruleRatio).map(([r, a]) => [r, Number(med(a).toFixed(2))]));
console.log('決まりの重さ（決まりあり÷なし の中央値）', ruleMul);
const nice = (x) => {
  if (x < 100) return Math.max(1, Math.round(x));
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
};
const table = [];
let prev = 0;
for (let d = 0; d < 5; d++) {
  const row = [];
  for (let s = 0; s < 3; s++) {
    const i = d * 3 + s;
    let t = s === 2 ? q(plain[i], qbig) : q(totals[i], qreg);
    t = Math.max(t, prev * 1.05);
    prev = t;
    row.push(nice(t));
  }
  table.push(row);
}
console.log('今の目標', JSON.stringify(FACTORIES[factory].targets ?? BALANCE.targets));
console.log('案（大口は決まりなしの値。決まりの重さを掛けて使う）', JSON.stringify(table));
console.log('売上の中央値', totals.map((a) => med(a)).join(' '));
