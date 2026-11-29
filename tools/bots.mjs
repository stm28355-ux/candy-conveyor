// ボットで周回を回して、届き方の表を出す。
// node tools/bots.mjs [--n 40] [--bots smart,simple] [--styles split,box] [--stars 1] [--factory bake] [--save name]
import { writeFileSync, mkdirSync } from 'node:fs';
import { playRun, STYLES } from '../src/core/bot.js';
import { MACHINES } from '../src/data/machines.js';

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};
const N = Number(arg('n', 30));
const stars = Number(arg('stars', 1));
const factory = arg('factory', 'bake');
const bots = arg('bots', 'smart,simple').split(',').filter(Boolean);
const styles = arg('styles', '').split(',').filter(Boolean);
const save = arg('save', null);
const seed0 = Number(arg('seed', 1000));

const lines = [];
const out = (s = '') => { lines.push(s); console.log(s); };

function measure(label, botName, style) {
  const t0 = Date.now();
  let wins = 0;
  const failAt = {};
  const ratios = Array.from({ length: 15 }, () => []);
  const totals = Array.from({ length: 15 }, () => []);
  const pick = {};
  const pickWin = {};
  let winRuns = 0;
  for (let k = 0; k < N; k++) {
    const { run, log } = playRun(seed0 + k, botName, { style, stars, factory });
    log.forEach((e, i) => { ratios[i].push(e.total / e.target); totals[i].push(e.total); });
    if (run.result === 'won') wins++;
    else {
      const last = log[log.length - 1];
      const key = `${last.day}-${last.slot + 1}`;
      failAt[key] = (failAt[key] ?? 0) + 1;
    }
    const final = log[log.length - 1].machines;
    const ids = new Set(final.map((s) => s.replace(/\d$/, '')));
    for (const id of ids) {
      pick[id] = (pick[id] ?? 0) + 1;
      if (run.result === 'won') pickWin[id] = (pickWin[id] ?? 0) + 1;
    }
    if (run.result === 'won') winRuns++;
  }
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  out(`### ${label}（${N}回・${sec}秒）`);
  out('');
  out(`- 最後まで届いた：${wins}/${N}（${Math.round((wins / N) * 100)}%）`);
  const fails = Object.entries(failAt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}日目:${v}`).join('、');
  out(`- 届かなかった注文（日-番目）：${fails || 'なし'}`);
  const med = (a) => {
    if (!a.length) return '-';
    const s = a.slice().sort((x, y) => x - y);
    return s[Math.floor(s.length / 2)].toFixed(2);
  };
  out(`- 売上÷目標の中央値（注文ごと）：${ratios.map((a) => med(a)).join(' ')}`);
  const pr = Object.keys(MACHINES)
    .map((id) => [id, pick[id] ?? 0, pickWin[id] ?? 0])
    .sort((a, b) => b[1] - a[1])
    .map(([id, p, w]) => `${MACHINES[id].name} ${Math.round((p / N) * 100)}%${winRuns ? `（勝ち ${Math.round((w / winRuns) * 100)}%）` : ''}`)
    .join('、');
  const q = (a, p) => { if (!a.length) return '-'; const s2 = a.slice().sort((x, y) => x - y); return String(s2[Math.floor((s2.length - 1) * p)]); };
  out(`- 売上（注文ごと 25%/50%/75%）：${totals.map((a) => `${q(a, 0.25)}/${q(a, 0.5)}/${q(a, 0.75)}`).join(' ')}`);
  out(`- 最後の床に入っていた機械：${pr}`);
  out('');
  return { wins, N };
}

out(`## ボットの届き方（工場 ${factory}・★${stars}・種 ${seed0}〜）`);
out('');
for (const b of bots) measure(`${b} ボット`, b, null);
for (const s of styles) measure(`型：${s}（smart＋好み）`, 'smart', s === 'all' ? null : s);
if (styles.includes('all')) for (const s of Object.keys(STYLES)) measure(`型：${s}`, 'smart', s);

if (save) {
  mkdirSync(new URL('../docs/measure/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../docs/measure/${save}.md`, import.meta.url), lines.join('\n') + '\n');
}
