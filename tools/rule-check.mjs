// 大口の注文の決まりごとに、ボットの売上÷目標を見る。node tools/rule-check.mjs [--n 40] [--bot simple]
import { playRun } from '../src/core/bot.js';

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};
const N = Number(arg('n', 40));
const bot = arg('bot', 'simple');
const byRule = {};
for (let k = 0; k < N; k++) {
  const { run, log } = playRun(2000 + k, bot);
  log.forEach((e, i) => {
    const o = run.orders[i];
    if (!o.rule) return;
    const prev = log[i - 1];
    (byRule[o.rule] ??= []).push({ day: o.day, ratio: e.total / e.target, prev: prev ? prev.total / prev.target : null, ok: e.total >= e.target });
  });
}
const med = (xs) => {
  const s = xs.slice().sort((p, q) => p - q);
  return s[Math.floor(s.length / 2)]?.toFixed(2);
};
for (const [rule, a] of Object.entries(byRule)) {
  const fails = a.filter((x) => !x.ok).length;
  console.log(`${rule.padEnd(10)} 回数 ${String(a.length).padStart(3)} 届かず ${String(fails).padStart(2)}  売上÷目標の中央 ${med(a.map((x) => x.ratio))}  前の注文の中央 ${med(a.filter((x) => x.prev).map((x) => x.prev))}`);
}
