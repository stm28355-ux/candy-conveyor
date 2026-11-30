// 画面のまとめ役。決まり（src/core）を呼び、結果を描く。
import * as R from '../core/run.js';
import { runOrder } from '../core/sim.js';
import { pathCells, indexOf, ROWS } from '../core/line.js';
import { MACHINES, machineText } from '../data/machines.js';
import { ITEMS, itemName, MIX_RECIPES, TAG_NAMES } from '../data/items.js';
import { RULES } from '../data/rules.js';
import { FACTORIES } from '../data/factories.js';
import { FACTORY_RULES } from '../data/factoryRules.js';
import { BALANCE } from '../data/balance.js';
import { itemSvg, machineSvg } from '../art/sprites.js';
import { fmt, el } from './format.js';
import { VERSION } from '../version.js';
import { loadSave, writeSave, defaultMeta } from './save.js';
import { Player } from './player.js';
import * as Sound from './sound.js';

const $ = (id) => document.getElementById(id);
const GROUP_NAMES = { process: '加工', add: '足す', mul: '掛ける', count: '数', near: '隣', grow: '育つ', coin: 'お金', path: '道' };
const RARITY_NAMES = { 1: 'ふつう', 2: 'めずらしい', 3: 'すごい' };

const saved = loadSave();
const app = {
  meta: saved.meta,
  // 終わった周回は捨てる。ただし結果をまだ見せていない（流している途中で閉じた）ときは残して結果を出す
  run: saved.run && saved.run.v === R.RUN_VERSION && (!saved.run.result || saved.run.pending) ? saved.run : null,
  sel: null, // { where: 'floor', r, c } | { where: 'shop', i }
  playing: false,
  preview: null,
  sales: 0,
};

let player = null;
Sound.setLevel(app.meta.sound ?? 0.5);

function save() {
  writeSave(app.meta, app.run);
}

// ───── 寸法 ─────
function geom() {
  const cs = getComputedStyle(document.documentElement);
  const S = parseFloat(cs.getPropertyValue('--cell')) || 84;
  const G = parseFloat(cs.getPropertyValue('--gap')) || 10;
  return { S, G };
}

function cellCenter(r, c) {
  const { S, G } = geom();
  return { x: c * (S + G) + S / 2, y: r * (S + G) + S / 2 };
}

function linePoints(cols) {
  const { S, G } = geom();
  const cells = pathCells(cols);
  const pts = cells.map(({ r, c }) => cellCenter(r, c));
  const first = pts[0];
  const last = pts[pts.length - 1];
  const lastRowLeftToRight = (ROWS - 1) % 2 === 0;
  return {
    hopper: { x: first.x - S - G, y: first.y },
    exit: { x: last.x + (lastRowLeftToRight ? 1 : -1) * (S + G), y: last.y },
    pts,
  };
}

function pointAt(f) {
  const { hopper, exit, pts } = app.line;
  const all = [hopper, ...pts, exit]; // 位置 −1 が入口、L が出荷口
  const g = Math.max(-1, Math.min(pts.length, f)) + 1;
  const i = Math.floor(g);
  const a = all[i];
  const b = all[Math.min(all.length - 1, i + 1)];
  const t = g - i;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

// 画面の幅に合わせてマスの大きさを決める。床の幅は 列×マス ＋ 両側のラインの端（0.6マス＋すき間）
function fitCell() {
  const cols = app.run?.cols ?? 2;
  const mobile = window.innerWidth <= 860;
  const G = mobile ? 6 : 10;
  const stage = $('stage');
  const pad = mobile ? 16 : 24;
  const sides = mobile ? 0 : 2 * 150; // PC は入口と出荷口の欄の分
  const avail = stage.clientWidth - pad - sides;
  const S = Math.max(34, Math.min(84, Math.floor((avail - 7 * G) / 7.2)));
  document.documentElement.style.setProperty('--cell', `${S}px`);
  document.documentElement.style.setProperty('--gap', `${G}px`);
  return cols;
}

// 見せる注文（流している間は、流す前の注文）
function viewOrder() {
  if (!app.run) return null;
  return app.playing ? app.playingInfo.order : R.currentOrder(app.run);
}

// ───── 描く ─────
function render() {
  fitCell();
  renderTop();
  renderOrder();
  renderFloor();
  renderSides();
  renderControls();
  renderShop();
  renderDetail();
}

function renderTop() {
  $('logo-icon').innerHTML = itemSvg('cookie', 28);
  const run = app.run;
  const info = $('run-info');
  info.replaceChildren();
  if (!run) {
    $('coins').textContent = '';
    return;
  }
  const o = app.playing ? app.playingInfo.order : R.currentOrder(run);
  info.append(
    el('span', { class: 'chip', text: `${FACTORIES[run.factory].name} ★${run.stars}` }),
    el('span', { class: 'chip', text: `${o ? o.day : BALANCE.days}日目 / ${BALANCE.days}` }),
    el('span', { class: 'chip', text: `注文 ${o ? o.slot + 1 : 3} / 3` }),
    el('span', { class: 'chip', title: '同じ番号で始めると、注文と店の並びが同じになる', text: `番号 ${run.seed}` }),
  );
  $('coins').textContent = `コイン ${app.playing ? app.playingInfo.coins : run.coins}`;
}

function renderOrder() {
  const bar = $('order-bar');
  bar.replaceChildren();
  const run = app.run;
  if (!run) return;
  const o = app.playing ? app.playingInfo.order : R.currentOrder(run);
  if (!o) return;
  const items = shownItems(o);
  const big = !!o.rule;
  const main = el('div', { class: 'order-main' },
    el('div', { class: 'order-title' },
      el('span', { text: `${o.day}日目・${o.slot + 1}つ目の注文` }),
      big ? el('span', { class: 'big-badge', text: '大口' }) : null,
      el('span', { class: 'quiet', text: `材料 ${items.length}個（左から順に入る）` }),
    ),
    el('div', { class: 'order-items', id: 'order-items' }, items.map((k, i) => {
      const s = el('span', { class: 'mini', title: `${i + 1}. ${itemName(k)}`, 'data-i': i });
      s.innerHTML = itemSvg(k, 26);
      return s;
    })),
  );
  const fr = FACTORY_RULES[FACTORIES[run.factory].rule];
  if (fr) main.append(el('div', { class: 'factory-rule', title: fr.text }, el('b', { text: `工場の決まり：${fr.name}` }), ` ${fr.text}`));
  const target = el('div', { class: 'order-target' }, el('div', { class: 'label', text: '目標の売上' }), el('div', { class: 'num', text: fmt(o.target) }));
  let ruleBox;
  if (big) {
    ruleBox = el('div', { class: 'order-rule' }, el('b', { text: `決まり：${RULES[o.rule].name}` }), el('div', { text: ruleText(o.rule, run.factory) }));
  } else {
    const bigToday = run.orders.find((x) => x.day === o.day && x.rule);
    ruleBox = el('div', { class: 'order-rule' },
      el('div', { text: `今日の大口（3つ目）：目標 ${fmt(bigToday.target)}` }),
      el('b', { text: RULES[bigToday.rule].name }),
      el('div', { text: ruleText(bigToday.rule, run.factory) }),
    );
  }
  bar.append(main, target, ruleBox);
}

// 大口の決まりの文。止まる機械があれば、この工場の店に出る機械から名前を足す
function ruleText(id, fid) {
  const r = RULES[id];
  if (!r.disabled) return r.text;
  const names = FACTORIES[fid].machines.filter((k) => r.disabled(0, 0, MACHINES[k])).map((k) => MACHINES[k].name);
  return names.length ? `${r.text}（${names.join("・")}）` : r.text;
}

// 見せる材料の並び（小麦だけ・品薄・焦げた2個 などの決まりも入れる）
function shownItems(o) {
  let items = RULES[o.rule]?.items ? RULES[o.rule].items(o.items) : o.items.slice();
  if (o.rule === 'burnt') items = items.map((k, i) => (i < 2 ? 'burnt' : k));
  return items;
}

function offCells(run, o) {
  const off = new Set();
  const rule = o?.rule ? RULES[o.rule] : null;
  if (!rule?.disabled) return off;
  run.grid.forEach((row, r) => row.forEach((m, c) => { if (m && rule.disabled(r, c, MACHINES[m.id])) off.add(`${r},${c}`); }));
  return off;
}

function renderFloor() {
  const run = app.run;
  const floor = $('floor');
  floor.replaceChildren();
  const belt = $('belt');
  if (!run) {
    belt.innerHTML = '';
    return;
  }
  const { S, G } = geom();
  const cols = run.cols;
  floor.style.gridTemplateColumns = `repeat(${cols}, ${S}px)`;
  const W = cols * S + (cols - 1) * G;
  const H = ROWS * S + (ROWS - 1) * G;
  const wrap = $('floor-wrap');
  wrap.style.width = `${W}px`;
  wrap.style.height = `${H}px`;
  wrap.style.margin = `0 ${S * 0.6 + G}px`; // ラインの入口と出荷口の分
  app.line = linePoints(cols);
  const { hopper, exit, pts } = app.line;
  const all = [hopper, ...pts, exit].map((p) => `${p.x},${p.y}`).join(' ');
  belt.setAttribute('width', W);
  belt.setAttribute('height', H);
  belt.innerHTML = `<polyline class="belt-base" points="${all}" stroke-width="${S * 0.34}"/><polyline class="belt-lines" points="${all}" stroke-width="${S * 0.22}"/>`;
  const o = viewOrder();
  const off = offCells(run, o);
  const stats = app.preview?.stats ?? {};
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < cols; c++) {
      const m = run.grid[r][c];
      const cell = el('div', { class: 'cell', 'data-r': r, 'data-c': c, title: m ? `${MACHINES[m.id].name} Lv${m.lv}：${machineText(m)}` : '空きマス' });
      if (m) {
        cell.classList.add('has');
        cell.innerHTML = machineSvg(m.id, 56);
        if (m.lv > 1) cell.append(el('span', { class: 'lv', text: `Lv${m.lv}` }));
        const st = stats[m.uid];
        if (st && !app.playing) {
          const g = st.gain;
          cell.append(el('span', { class: `gain${g > 0 ? '' : ' zero'}`, text: g > 0 ? `+${fmt(g)}` : m.id === 'returnBelt' ? '戻す' : m.id === 'piggy' ? 'コイン' : MACHINES[m.id].group === 'near' ? '隣' : '0' }));
        }
        if (off.has(`${r},${c}`)) cell.classList.add('off');
      }
      cell.append(el('span', { class: 'order-no', text: String(indexOf(r, c, cols) + 1) }));
      if (app.sel?.where === 'floor' && app.sel.r === r && app.sel.c === c) cell.classList.add('sel');
      else if (app.sel?.where === 'floor' && !app.playing) cell.classList.add('target');
      floor.append(cell);
    }
  }
}

// この工場で作れる混ぜ鍋のレシピ（材料と、加工の機械が作る物から辿る）
const MAKES = { mill: ['flour'], oven: ['bread', 'cookie', 'roastBerry'], whisk: ['cream'], churner: ['icecream'], shaver: ['shaved'], roaster: ['roasted', 'crushed'], chocoPot: ['choco'] };
function recipesFor(factory) {
  const f = FACTORIES[factory];
  const have = new Set(f.items.map(([k]) => k));
  for (const id of f.machines) for (const k of MAKES[id] ?? []) have.add(k);
  let grew = true;
  const list = [];
  while (grew) {
    grew = false;
    for (const r of MIX_RECIPES) {
      if (have.has(r.a) && have.has(r.b) && !list.includes(r)) {
        list.push(r);
        if (!have.has(r.out)) { have.add(r.out); grew = true; }
      }
    }
  }
  return list.map((r) => `${itemName(r.a)}＋${itemName(r.b)}→${itemName(r.out)}`).join('、');
}

function computePreview() {
  const run = app.run;
  const o = run && R.currentOrder(run);
  app.preview = o ? runOrder({ grid: run.grid, items: o.items, rule: o.rule, factory: o.factory }) : null;
}

function renderSides() {
  const run = app.run;
  const o = run && (app.playing ? app.playingInfo.order : R.currentOrder(run));
  const box = $('hopper-box');
  if (!app.playing) {
    box.innerHTML = o ? itemSvg(shownItems(o)[0], 40) : '';
    $('hopper-left').textContent = o ? `材料 ${shownItems(o).length}個` : '';
    const last = run?.history[run.history.length - 1];
    $('sales').textContent = last ? fmt(last.total) : '0';
    $('sales-target').textContent = last ? '前の注文の売上' : '';
  }
}

function renderControls() {
  const f = $('forecast');
  f.replaceChildren();
  const o = viewOrder();
  const playBtn = $('btn-play');
  playBtn.disabled = !o || app.playing;
  $('btn-skip').disabled = !app.playing;
  for (const b of document.querySelectorAll('[data-speed]')) b.classList.toggle('on', Number(b.dataset.speed) === app.meta.speed);
  if (!o) return;
  if (app.playing) {
    f.append(el('span', { text: '流しています…' }), el('span', { class: 'hint', text: '「飛ばす」で結果まで進む' }));
    return;
  }
  const p = app.preview;
  const ok = p && p.total >= o.target;
  f.append(
    el('span', { text: '見込みの売上' }),
    el('span', { class: `num ${ok ? 'ok' : 'ng'}`, text: fmt(p?.total ?? 0) }),
    el('span', { text: `/ 目標 ${fmt(o.target)}` }),
    el('span', { class: ok ? 'ok' : 'ng', text: ok ? '届く' : 'まだ足りない' }),
    p?.coins ? el('span', { class: 'hint', text: `貯金箱 +${p.coins}コイン` }) : '',
  );
}

// はじめの案内（最初の周回の始めの3つの店だけ。消せる）
function tipFor(run) {
  const meta = app.meta;
  if (meta.tipsDone || meta.runs > 0 || run.index >= 3) return null;
  const bought = run.shop?.offers.some((o) => o.sold);
  const text = run.index === 0 && !bought
    ? '① 店の機械を押して選び、もう一度押すか「買う」で空きマスに入る'
    : run.index === 0
      ? '② 見込みが目標に届いたら「流す」。機械→マスの順に押すと並べ替え（無料）'
      : '③ 届けるとコインが入り、店が変わる。機械のくわしい説明は メニュー → 図鑑';
  return el('span', { class: 'grow tip' }, el('span', { text, title: text }), el('button', { type: 'button', class: 'tip-off', 'data-act': 'tips-off', title: '案内を消す' }, '案内を消す'));
}

function renderShop() {
  const shopEl = $('shop');
  shopEl.replaceChildren();
  const run = app.run;
  if (!run?.shop || app.playing) {
    shopEl.append(el('div', { class: 'empty-shop', text: app.playing ? '流している間、店は閉まっています' : '店は注文の合間に開きます' }));
    return;
  }
  const shop = run.shop;
  const head = el('div', { class: 'shop-head' },
    el('b', { text: '店' }),
    tipFor(run) ?? el('span', { class: 'grow quiet', text: '機械を選ぶと右に説明と「買う」が出ます。買った機械は床の空きマスに入ります' }),
    el('button', { type: 'button', 'data-act': 'reroll', disabled: app.playing || run.coins < R.rerollCost(run), title: '店の機械を全部変える' }, `入れ替え（${R.rerollCost(run)}）`),
    shop.widen
      ? el('button', { type: 'button', 'data-act': 'widen', disabled: app.playing || run.coins < shop.widen.price, title: '床に1列（3マス）足す' }, `床を広げる（${shop.widen.price}）`)
      : el('span', { class: 'quiet', text: run.cols >= 6 ? '床はいちばん広い' : '床は広げた' }),
  );
  const cards = el('div', { class: 'shop-cards' });
  shop.offers.forEach((o, i) => {
    const d = MACHINES[o.id];
    const target = R.mergeTarget(run, o.id);
    const full = R.emptyCellsInLine(run).length === 0;
    const can = !o.sold && run.coins >= o.price && (target || !full);
    const card = el('button', { type: 'button', class: `card${o.sold ? ' sold' : ''}${!can && !o.sold ? ' cant' : ''}${app.sel?.where === 'shop' && app.sel.i === i ? ' sel' : ''}`, 'data-offer': i, disabled: app.playing || o.sold },
      el('div', { class: 'art', html: machineSvg(o.id, 40) }, el('span', { class: 'rar', text: '●'.repeat(d.rarity) })),
      el('div', { class: 'name', text: d.name }),
      el('div', { class: 'txt', text: d.text(target ? target.m.lv + 1 : 1, target?.m) }),
      el('div', { class: 'foot' }, el('span', { class: 'price', text: o.sold ? '売り切れ' : `${o.price} コイン` }), target && !o.sold ? el('span', { class: 'merge', text: `合体で Lv${target.m.lv + 1}` }) : null),
    );
    cards.append(card);
  });
  shopEl.append(head, cards);
}

function renderDetail() {
  const box = $('detail');
  box.replaceChildren();
  const run = app.run;
  if (!run) return;
  const sel = app.sel;
  if (sel?.where === 'floor') {
    const m = run.grid[sel.r][sel.c];
    if (!m) {
      app.sel = null;
      return renderDetail();
    }
    const d = MACHINES[m.id];
    const st = app.preview?.stats?.[m.uid];
    appendKids(box,
      el('h3', {}, el('span', { text: `${d.name} Lv${m.lv}` }), el('span', { class: 'grp', text: GROUP_NAMES[d.group] })),
      el('p', { text: machineText(m) }),
      el('p', { class: 'why', text: `使いどころ：${d.why}` }),
      m.id === 'mixer' ? el('p', { class: 'quiet', text: `レシピ：${recipesFor(run.factory)}` }) : null,
      st ? el('p', { class: 'quiet', text: `この注文での見込み：${st.triggers}回動いて ${st.gain > 0 ? '+' + fmt(st.gain) : '値は変えない'}` }) : null,
      el('p', { class: 'quiet', text: `ライン ${indexOf(sel.r, sel.c, run.cols) + 1}番目。ほかのマスを押すと並べ替え（ドラッグでも動かせる）` }),
      el('div', { class: 'row' },
        el('button', { type: 'button', 'data-act': 'sell', disabled: app.playing }, `売る（+${Math.floor(m.paid / 2)} コイン）`),
        el('button', { type: 'button', 'data-act': 'unsel' }, '選ぶのをやめる'),
      ),
    );
    return;
  }
  if (sel?.where === 'shop' && run.shop) {
    const o = run.shop.offers[sel.i];
    const d = MACHINES[o.id];
    const target = R.mergeTarget(run, o.id);
    const empty = R.emptyCellsInLine(run).length;
    const enough = run.coins >= o.price;
    appendKids(box,
      el('h3', {}, el('span', { text: d.name }), el('span', { class: 'grp', text: `${GROUP_NAMES[d.group]}・${RARITY_NAMES[d.rarity]}` })),
      el('p', { text: d.text(1) }),
      target ? el('p', { text: `合体すると Lv${target.m.lv + 1}：${d.text(target.m.lv + 1, target.m)}` }) : null,
      el('p', { class: 'why', text: `使いどころ：${d.why}` }),
      el('div', { class: 'row' },
        target ? el('button', { type: 'button', 'data-act': 'buy-merge', disabled: !enough || o.sold || app.playing }, `合体して Lv${target.m.lv + 1}（${o.price}）`) : null,
        el('button', { type: 'button', 'data-act': 'buy-new', disabled: !enough || o.sold || !empty || app.playing }, `${target ? '別に置く' : '買う'}（${o.price}）`),
      ),
      !empty && !target ? el('p', { class: 'quiet', text: '床がいっぱい。機械を売るか、床を広げる' }) : null,
      !enough ? el('p', { class: 'quiet', text: 'コインが足りない' }) : null,
    );
    return;
  }
  box.append(
    el('h3', { text: '手順' }),
    el('p', { text: '1. 店の機械を押して選び、もう一度押すか、ここに出る「買う」を押す（床の空きマスに入る）' }),
    el('p', { text: '2. 機械を押して、ほかのマスを押すと並べ替え。見込みの売上がすぐ変わる' }),
    el('p', { text: '3. 「流す」で注文の材料が入口から流れる。目標に届けば次の注文へ' }),
    el('p', { class: 'quiet', text: 'マスの右下の数は、その機械がこの注文で足す見込み。右上の数はラインの順番（狭い画面では出ない）' }),
  );
}

// null・false を除いて足す（「null」と出ないように）
function appendKids(box, ...kids) {
  box.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
}

// ───── 店と床の操作 ─────
function afterChange() {
  computePreview();
  save();
  render();
}

function clickCell(r, c) {
  if (app.playing || !app.run) return;
  const run = app.run;
  const m = run.grid[r][c];
  if (app.sel?.where === 'floor') {
    const a = app.sel;
    if (a.r === r && a.c === c) {
      app.sel = null;
      return render();
    }
    R.move(run, a, { r, c });
    app.sel = run.grid[r][c] ? { where: 'floor', r, c } : null;
    return afterChange();
  }
  app.sel = m ? { where: 'floor', r, c } : null;
  render();
}

function buySelected(mode) {
  const run = app.run;
  if (app.sel?.where !== 'shop') return;
  const before = new Set(R.machines(run).map(({ m }) => m.uid));
  const id = run.shop.offers[app.sel.i].id;
  if (!R.buy(run, app.sel.i, mode)) return;
  Sound.play(mode === 'merge' || R.machines(run).length === before.size ? 'merge' : 'buy');
  app.meta.seen.m[id] = true;
  const added = R.machines(run).find(({ m }) => !before.has(m.uid));
  const merged = R.machines(run).find(({ m }) => m.id === id);
  const at = added ? { r: added.r, c: added.c } : merged ? { r: merged.r, c: merged.c } : null;
  app.sel = null; // 買った後は選ばない（続けて押したマスと入れ替わらないように）
  afterChange();
  // 置いたマスを弾ませる。合体なら金色に光らせる（クラスはつけ外ししない）
  const ce = at ? cellEl(at.r, at.c) : null;
  if (ce) {
    const isMerge = !added;
    ce.animate([{ transform: 'scale(0.85)', boxShadow: isMerge ? '0 0 0 6px #f0c03a' : '0 3px 0 #2b1d22' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)', boxShadow: '0 3px 0 #2b1d22' }], { duration: isMerge ? 420 : 240, easing: 'ease-out' });
  }
}

// ドラッグで動かす
let drag = null;
function setupDrag() {
  const floor = $('floor');
  floor.addEventListener('pointerdown', (ev) => {
    const cell = ev.target.closest('.cell');
    if (!cell || app.playing) return;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    drag = { r, c, x: ev.clientX, y: ev.clientY, moved: false, ghost: null, has: !!app.run.grid[r][c] };
  });
  window.addEventListener('pointermove', (ev) => {
    if (!drag || !drag.has) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 8) {
      drag.moved = true;
      const m = app.run.grid[drag.r][drag.c];
      drag.ghost = el('div', { class: 'drag-ghost', html: machineSvg(m.id, 56) });
      document.body.append(drag.ghost);
    }
    if (drag.ghost) {
      drag.ghost.style.left = `${ev.clientX - 28}px`;
      drag.ghost.style.top = `${ev.clientY - 28}px`;
    }
  });
  window.addEventListener('pointercancel', () => {
    if (drag?.ghost) drag.ghost.remove();
    drag = null;
  });
  window.addEventListener('pointerup', (ev) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.ghost) d.ghost.remove();
    if (!d.moved) return clickCell(d.r, d.c);
    const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.cell');
    if (!under) return;
    const r = Number(under.dataset.r);
    const c = Number(under.dataset.c);
    if (r === d.r && c === d.c) return;
    R.move(app.run, { r: d.r, c: d.c }, { r, c });
    app.sel = { where: 'floor', r, c };
    afterChange();
  });
}

// ───── 流す ─────
function cellEl(r, c) {
  return $('floor').querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
}

function playOrder() {
  const run = app.run;
  const o = R.currentOrder(run);
  if (!o || app.playing) return;
  const before = { grid: run.grid, order: o, coins: run.coins, cols: run.cols };
  const res = R.play(run, { record: true });
  recordEnd(run);
  for (const k of Object.keys(ITEMS)) if (res.events.some((e) => e.kind === k)) app.meta.seen.i[k] = true;
  if (run.index >= 3) app.meta.tipsDone = true;
  run.pending = { day: o.day, slot: o.slot, total: res.total, target: o.target };
  save();
  // 周回の中の働き（一番働いた機械に使う）
  run.uiStats = run.uiStats ?? {};
  for (const st of Object.values(res.stats)) run.uiStats[st.id] = (run.uiStats[st.id] ?? 0) + st.gain;
  app.playing = true;
  app.playingInfo = before;
  app.sales = 0;
  app.sel = null;
  // 床は流す前の物で描く（Lv や位置は同じ。育つ数だけ変わる）
  const shownRun = app.run;
  render();
  $('sales').textContent = '0';
  $('sales-target').textContent = `目標 ${fmt(o.target)}`;
  document.body.classList.add('playing');
  const uidCell = {};
  before.grid.forEach((row, r) => row.forEach((m, c) => { if (m) uidCell[m.uid] = { r, c, id: m.id }; }));
  player = new Player({
    layer: $('tokens'),
    fx: $('fx'),
    pointAt,
    onArrive(evs, k) {
      // 入った材料を注文の帯で薄くし、入口に次の材料を見せる
      const minis = document.querySelectorAll('#order-items .mini');
      const n = Math.min(k, minis.length);
      for (let i = 0; i < n; i++) minis[i].classList.add('used');
      const nextMini = minis[n];
      $('hopper-box').innerHTML = nextMini ? nextMini.innerHTML.replace(/width="26" height="26"/, 'width="40" height="40"') : '';
      $('hopper-left').textContent = `のこり ${minis.length - n}個`;
      for (const e of evs) {
        if (e.type === 'work') {
          const at = uidCell[e.uid];
          if (!at || !e.changed) continue; // 何もしなかった機械は弾ませず、音も出さない
          const ce = cellEl(at.r, at.c);
          Sound.play(MACHINES[at.id].group === 'mul' ? 'mul' : 'work');
          ce?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 160 });
          const p = cellCenter(at.r, at.c);
          const grp = MACHINES[at.id].group;
          if (e.kind !== e.kindBefore && !e.held) player.pop(itemName(e.kind), p.x, p.y - 18, 'kind');
          if (e.after > e.before && !MACHINES[at.id].hold) {
            const mul = grp === 'mul' || (grp === 'count' && e.kind === 'box');
            player.pop(mul ? `×${(e.after / Math.max(1, e.before)).toFixed(1).replace(/\.0$/, '')}` : `+${fmt(e.after - e.before)}`, p.x, p.y, mul ? 'mul' : '');
          }
        }
      }
    },
    onShip(v, _e, skipping) {
      Sound.play('ship');
      const prev = app.sales;
      app.sales += v;
      $('sales').textContent = fmt(app.sales);
      // 桁が上がったときだけ出荷口の数字を大きく弾ませる（ふだんは小さく）
      const big = String(Math.floor(app.sales)).length > String(Math.floor(prev)).length && app.sales >= 1000;
      if (!REDUCED) $('sales').animate([{ transform: 'scale(1)' }, { transform: big ? 'scale(1.35)' : 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: big ? 360 : 140 });
      // 1万・100万・1億・1兆を越えた瞬間だけ、出荷口の上に知らせを浮かべる（飛ばしたときは出さない）
      const mark = MILESTONES.find((m) => prev < m && app.sales >= m);
      if (mark && !skipping && !REDUCED) milestonePop(`${fmt(mark)} 突破！`);
    },
    onDone() {
      document.body.classList.remove('playing');
      app.playing = false;
      $('sales').textContent = fmt(res.total);
      showResult(before, res);
    },
  });
  player.L = pathCells(before.cols).length;
  player.start(res, app.meta.speed);
  void shownRun;
}

const REDUCED = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const MILESTONES = [1e12, 1e8, 1e6, 1e4];
function milestonePop(text) {
  Sound.play('merge');
  const pop = el('div', { class: 'milestone', text, 'aria-hidden': 'true' });
  const sales = $('sales');
  pop.style.top = `${sales.offsetTop - 18}px`;
  sales.parentElement.append(pop);
  const a = pop.animate([
    { transform: 'translate(-50%, 0) scale(0.6)', opacity: 0 },
    { transform: 'translate(-50%, -14px) scale(1.15)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%, -26px) scale(1)', opacity: 1, offset: 0.7 },
    { transform: 'translate(-50%, -40px) scale(1)', opacity: 0 },
  ], { duration: 1300, easing: 'ease-out' });
  a.onfinish = () => pop.remove();
  $('sales').animate([{ color: '#ffd84a' }, { color: '#ffd84a', offset: 0.6 }, {}], { duration: 900 });
}

function showResult(before, res) {
  const run = app.run;
  delete run.pending;
  const o = before.order;
  const ok = res.total >= o.target;
  const h = run.history[run.history.length - 1];
  const best = Object.values(res.stats).sort((a, b) => b.gain - a.gain)[0];
  app.preview = null;
  Sound.play(ok ? 'ok' : 'ng');
  if (ok) {
    const base = BALANCE.coinBase;
    const over = h.coins - base - res.coins;
    openDialog(`${o.day}日目・${o.slot + 1}つ目の注文：届いた`, [
      el('div', { class: 'result-big ok', text: `${fmt(res.total)} / ${fmt(o.target)}` }),
      res.total >= o.target * 10 ? el('div', { class: 'result-times', text: `目標の ${fmt(Math.floor(res.total / o.target))} 倍！` }) : null,
      el('table', {},
        el('tr', {}, el('td', { text: '基本のコイン' }), el('td', { class: 'num', text: `+${base}` })),
        el('tr', {}, el('td', { text: '目標を越えた分（50%ごとに+1、最大+3）' }), el('td', { class: 'num', text: `+${over}` })),
        res.coins ? el('tr', {}, el('td', { text: '貯金箱' }), el('td', { class: 'num', text: `+${res.coins}` })) : null,
        el('tr', {}, el('th', { text: '合計' }), el('th', { class: 'num', text: `+${h.coins}（コイン ${before.coins} → ${run.coins}）` })),
      ),
      best && best.gain > 0 ? el('p', { text: `一番働いた機械：${MACHINES[best.id].name}（+${fmt(best.gain)}）` }) : null,
      res.factoryGain > 0 ? el('p', { text: `層で増えた売上：+${fmt(res.factoryGain)}（売るときに ×（1＋層×0.5））` }) : null,
      run.result === 'won' ? el('p', { text: '5日分の注文を全部届けた！' }) : el('p', { class: 'quiet', text: '次は店で機械を買って、並べ直す' }),
    ], [el('button', { type: 'button', class: 'big', 'data-act': run.result === 'won' ? 'end' : 'close' }, run.result === 'won' ? 'まとめを見る' : '店へ')], { noClose: true });
  } else {
    openDialog(`${o.day}日目・${o.slot + 1}つ目の注文：届かなかった`, [
      el('div', { class: 'result-big ng', text: `${fmt(res.total)} / ${fmt(o.target)}` }),
      el('p', { text: 'ここで周回は終わり。' }),
    ], [el('button', { type: 'button', class: 'big', 'data-act': 'end' }, 'まとめを見る')], { noClose: true });
  }
  save();
}

// 周回が終わったときの記録（流した直後に1回だけ書く。再読み込みしても★や記録が残るように）
function recordEnd(run) {
  if (!run.result || run.recorded) return;
  run.recorded = true;
  const meta = app.meta;
  meta.runs++;
  const reached = run.history.filter((h) => h.ok).length;
  const lastDay = run.history[run.history.length - 1]?.day ?? 1;
  const bestTotal = Math.max(...run.history.map((h) => h.total));
  const key = `${run.factory}-${run.stars}`;
  const prevBest = meta.best[key];
  if (!prevBest || reached > prevBest.reached || (reached === prevBest.reached && bestTotal > prevBest.total)) meta.best[key] = { reached, total: bestTotal, day: lastDay };
  if (run.result === 'won') {
    meta.wins++;
    meta.cleared[run.factory] = Math.max(meta.cleared[run.factory] ?? 0, run.stars);
    const was = meta.unlocked[run.factory] ?? 1;
    meta.unlocked[run.factory] = Math.min(3, Math.max(was, run.stars + 1));
    run.newStar = meta.unlocked[run.factory] > was;
    const next = FACTORIES[run.factory].next;
    if (next) {
      run.newFactory = !(meta.unlocked[next] >= 1);
      meta.unlocked[next] = Math.max(meta.unlocked[next] ?? 0, 1);
    }
  }
}

function showEnd() {
  const run = app.run;
  if (!run) return showTitle();
  recordEnd(run);
  const won = run.result === 'won';
  const reached = run.history.filter((h) => h.ok).length;
  const top = Object.entries(run.uiStats ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const rows = run.history.map((h) => el('tr', {}, el('td', { text: `${h.day}日目・${h.slot + 1}` }), el('td', { class: 'num', text: fmt(h.total) }), el('td', { class: 'num', text: fmt(h.target) }), el('td', { text: h.ok ? '○' : '×' })));
  const finished = run;
  app.run = null;
  save();
  openDialog(won ? '周回のまとめ：全部届けた！' : '周回のまとめ', [
    el('p', { text: `${FACTORIES[finished.factory].name} ★${finished.stars}・番号 ${finished.seed}：届けた注文 ${reached} / 15` }),
    finished.newStar ? el('p', { text: `★${finished.stars + 1} が開いた（目標が上がる）` }) : null,
    finished.newFactory ? el('p', { text: `${FACTORIES[FACTORIES[finished.factory].next].name}が開いた` }) : null,
    top.length ? el('p', { text: `よく働いた機械：${top.map(([id, g]) => `${MACHINES[id].name}（+${fmt(g)}）`).join('、')}` }) : null,
    el('table', {}, el('tr', {}, el('th', { text: '注文' }), el('th', { class: 'num', text: '売上' }), el('th', { class: 'num', text: '目標' }), el('th', { text: '' })), rows),
  ], [
    el('button', { type: 'button', 'data-act': 'start', 'data-factory': finished.factory, 'data-stars': finished.stars, 'data-seed': finished.seed }, `同じ番号（${finished.seed}）でもう一度`),
    el('button', { type: 'button', class: 'big', 'data-act': 'title' }, 'タイトルへ'),
  ], { noClose: true });
}

// ───── ダイアログ ─────
function openDialog(title, body, foot = [], opts = {}) {
  $('dialog-title').textContent = title;
  $('dialog-body').replaceChildren(...body.filter(Boolean));
  $('dialog-foot').replaceChildren(...foot.filter(Boolean));
  $('dialog-back').hidden = false;
  $('dialog').dataset.kind = opts.kind ?? '';
  $('dialog').querySelector('.close').hidden = opts.noClose === true;
}

function closeDialog() {
  $('dialog-back').hidden = true;
  app.from = null;
  $('dialog').dataset.kind = '';
  app.confirm = null;
  if (app.playing) return;
  if (app.run?.result) return showEnd(); // 終わった周回はまとめへ
  if (!app.run) return showTitle(); // 周回がなければタイトルへ
  computePreview();
  render();
}

// 確かめのダイアログ（はい で onOk）
function confirmDialog(title, text, okLabel, onOk, cancelAct = 'close') {
  openDialog(title, [el('p', { text })], [
    el('button', { type: 'button', 'data-act': cancelAct }, 'やめておく'),
    el('button', { type: 'button', class: 'big', 'data-act': 'confirm-ok' }, okLabel),
  ]);
  app.confirm = onOk;
}

function showTitle() {
  const meta = app.meta;
  const body = [
    el('div', { class: 'title-art', 'aria-hidden': 'true' },
      el('div', { class: 'title-items', html: ['wheat', 'flour', 'bread', 'cookie', 'cake', 'shortcake', 'box'].map((k) => itemSvg(k, 48)).join('') }),
      el('div', { class: 'title-belt' })),
    el('p', { text: 'お菓子工場の床に機械を並べ、ベルトに流れてくる材料をお菓子に変えて売るゲーム。流れ方は毎回同じなので、考えたとおりに数字が伸びる。5日 × 3つの注文を届けよう。' }),
  ];
  const foot = [];
  if (app.run) {
    body.push(el('p', { text: `続き：${FACTORIES[app.run.factory].name} ★${app.run.stars}・${R.currentOrder(app.run)?.day ?? 5}日目` }));
    foot.push(el('button', { type: 'button', 'data-act': 'continue' }, '続きから'));
  }
  for (const [fid, f] of Object.entries(FACTORIES)) {
    const maxStar = meta.unlocked[fid] ?? 0;
    const card = el('div', { class: `factory-card${maxStar ? '' : ' locked'}` },
      el('b', { text: f.name }),
      el('div', { class: 'quiet', text: maxStar ? `届いた★：${meta.cleared[fid] ?? 0}${f.rule ? `・工場の決まり「${FACTORY_RULES[f.rule].name}」` : ''}${maxStar < 3 ? `・★${maxStar + 1} は ★${maxStar} を届けると開く` : ''}` : '前の工場を最後まで届けると開く' }),
      el('div', { class: 'choice-row' }, [1, 2, 3].map((s) => el('button', { type: 'button', 'data-act': 'start', 'data-factory': fid, 'data-stars': s, disabled: s > maxStar }, `★${s} ではじめる`))),
    );
    body.push(card);
  }
  body.push(el('div', { class: 'factory-card' },
    el('b', { text: '周回の番号を決めて始める' }),
    el('div', { class: 'quiet', text: '同じ番号・同じ工場と★なら、注文・大口の決まり・店に出る機械（入れ替えも含む）が毎回同じになる。空のままなら毎回ちがう番号' }),
    el('div', { class: 'choice-row' }, el('input', { id: 'seed-input', type: 'text', inputmode: 'numeric', placeholder: '例 12345', value: app.seedText ?? '', style: { font: 'inherit', padding: '4px 8px', width: '160px' } })),
  ));
  body.push(el('p', { class: 'quiet', text: `版 ${VERSION}・周回 ${meta.runs}回・全部届けた ${meta.wins}回` }));
  for (const [act, label] of [['help', '遊び方'], ['settings', '設定'], ['records', '記録'], ['book', '図鑑']]) foot.unshift(el('button', { type: 'button', 'data-act': act, 'data-from': 'title' }, label));
  app.from = null;
  openDialog('Candy Conveyor', body, foot, { noClose: !app.run });
}

// 遊び方の図：3×3 の床。mode 'line' はラインの順番、'near' は真ん中の機械の上下左右
function helpFigure(mode) {
  const S = 44, G = 6, X0 = 46, Y0 = 8;
  const pos = (r, c) => [X0 + c * (S + G), Y0 + r * (S + G)];
  const cells = pathCells(3, 3);
  let top = '';
  let svg = `<svg class="help-fig" viewBox="0 0 250 166" width="250" height="166" role="img" aria-label="${mode === 'line' ? 'ラインの順番の図' : '隣の図'}">`;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const [x, y] = pos(r, c);
    const n = indexOf(r, c, 3) + 1;
    const center = r === 1 && c === 1;
    const near = Math.abs(r - 1) + Math.abs(c - 1) === 1;
    const fill = mode === 'near' && center ? 'var(--accent2)' : mode === 'near' && near ? 'var(--accent)' : 'var(--floor2)';
    top += `<rect x="${x}" y="${y}" width="${S}" height="${S}" rx="6" fill="${fill}"/>`;
    const ink = mode === 'near' && (center || near) ? 'var(--ink)' : 'var(--text)';
    top += `<text x="${x + S / 2}" y="${y + S / 2 + 6}" text-anchor="middle" font-size="17" font-weight="bold" fill="${ink}">${n}</text>`;
  }
  if (mode === 'line') {
    const pts = cells.map(({ r, c }) => pos(r, c).map((v) => v + S / 2));
    const first = pts[0], last = pts[pts.length - 1];
    const all = [[first[0] - S / 2 - 14, first[1]], ...pts, [last[0] + S / 2 + 14, last[1]]];
    svg += `<polyline points="${all.map((p) => p.join(',')).join(' ')}" fill="none" stroke="var(--accent2)" stroke-width="3" stroke-linejoin="round" stroke-dasharray="6 4"/>`;
    svg += `<text x="4" y="${first[1] - 10}" font-size="11" fill="var(--sub)">入口</text>`;
    svg += `<text x="246" y="${last[1] - 10}" text-anchor="end" font-size="11" fill="var(--sub)">出荷口</text>`;
  } else {
    const [cx, cy] = pos(1, 1).map((v) => v + S / 2);
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const x2 = cx + dc * (S / 2 + G + 9), y2 = cy + dr * (S / 2 + G + 9);
      const x1 = cx + dc * (S / 2 - 5), y1 = cy + dr * (S / 2 - 5);
      top += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>`;
    }
  }
  return el('div', { class: 'help-fig-wrap', html: svg + top + '</svg>' });
}

function showHelp() {
  openDialog('遊び方', [
    el('h3', { text: '目当て' }),
    el('p', { text: '5日 × 3つの注文を、目標の売上に届けると勝ち。1日の3つ目は「大口の注文」で、目標が高く、決まりが1つある。5日分の大口の決まりは「5日の予定」でいつでも見られる。' }),
    el('h3', { text: '流れ方' }),
    el('p', { text: '材料は入口から1つずつ入り、へびの形のラインを進む（広い画面では、マスの右上の数がラインの順番）。品が機械のマスに入ると、その機械が働く。出荷口に着いた品の値が売上になる。流れ方は毎回同じ。' }),
    el('div', { class: 'help-figs' }, helpFigure('line'), el('p', { class: 'quiet', text: '床が3×3 のとき。品は 1→2→…→9 の順に通る。床を広げると列が増え、ラインも長くなる。' })),
    el('h3', { text: '機械' }),
    el('p', { text: '加工（材料をお菓子に変える）・足す・掛ける・数（分ける・まとめる）・隣（上下左右の機械に効く）・育つ・お金・道（戻す）がある。隣はラインの順ではなく床の上下左右。' }),
    el('div', { class: 'help-figs' }, helpFigure('near'), el('p', { class: 'quiet', text: '真ん中（5）の隣は 2・4・6・8。ラインでは離れた 2 と 8 も隣になる。' })),
    el('p', { text: '同じ機械を買うと合体して Lv が上がる（最大 Lv3）。別に置くこともできる。' }),
    el('h3', { text: '店とコイン' }),
    el('p', { text: '注文を届けるとコインがもらえる（基本5、目標を越えた分も）。店では機械を買う・売る（半値）・入れ替え・床を広げる（列を足す）ができる。並べ替えはいつでも無料。' }),
    el('h3', { text: '工場' }),
    el('p', { text: '焼き菓子の工場を★1 で届けると氷菓子の工場、氷菓子を届けるとチョコレートの工場が開く。工場ごとに材料と店に出る機械が違い、決まりが1つ足される。' }),
    el('p', { text: '氷菓子「溶ける」：冷たい品は1マス進むごとに値が5%減る（値が小さいうちは減らない）。保冷の印（❄）があれば減らない。チョコ「層」：売るとき値が ×（1＋層×0.5）になる。流れている品の右上に「層N」が出る。' }),
    el('h3', { text: 'こつ' }),
    el('p', { text: '「見込みの売上」は、今の並びで流したときの売上。並べ替えるとすぐ変わる。マスの右下の数は、その機械が足す見込み。' }),
    el('p', { text: '足す（＋）・掛ける（×）・数を増やす、の3つを組み合わせると大きく伸びる。たとえば型抜きで数を増やしてから名札で足す、箱詰めでまとめてから金の皿で掛ける。' }),
  ], [backButton()]);
}

function showPlan() {
  const run = app.run;
  if (!run) return;
  const rows = run.orders.map((o, i) => {
    const h = run.history[i];
    return el('tr', { style: i === run.index ? { background: '#5a4650' } : null },
      el('td', { class: 'nowrap', text: `${o.day}-${o.slot + 1}` }),
      el('td', { class: 'num', text: String((RULES[o.rule]?.items ? RULES[o.rule].items(o.items) : o.items).length) }),
      el('td', { class: 'num', text: fmt(o.target) }),
      el('td', { class: 'plan-rule', text: o.rule ? `大口：${RULES[o.rule].name}（${ruleText(o.rule, run.factory)}）` : o.theme ? `${itemName(o.theme)}が多め` : '' }),
      el('td', { class: 'num nowrap', text: h ? `${fmt(h.total)} ${h.ok ? '○' : '×'}` : '' }),
    );
  });
  openDialog('5日の予定', [
    el('p', { class: 'quiet', text: `注文の「2-3」は2日目の3つ目。注文の材料の数・目標・大口の決まりは、周回の始めから決まっている（周回の番号 ${run.seed}）。` }),
    el('table', {}, el('tr', {}, el('th', { text: '注文' }), el('th', { class: 'num', text: '材料' }), el('th', { class: 'num', text: '目標' }), el('th', { text: '決まり・材料' }), el('th', { class: 'num', text: '結果' })), rows),
  ], [el('button', { type: 'button', 'data-act': 'close' }, '閉じる')]);
}

function showMenu() {
  openDialog('メニュー', [
    el('div', { class: 'choice-row' },
      el('button', { type: 'button', 'data-act': 'close' }, '続ける'),
      el('button', { type: 'button', 'data-act': 'title' }, 'タイトルへ（続きは残る）'),
      el('button', { type: 'button', 'data-act': 'giveup' }, 'この周回をやめる'),
    ),
    el('div', { class: 'choice-row' },
      el('button', { type: 'button', 'data-act': 'book', 'data-from': 'menu' }, '図鑑'),
      el('button', { type: 'button', 'data-act': 'records', 'data-from': 'menu' }, '記録'),
      el('button', { type: 'button', 'data-act': 'settings', 'data-from': 'menu' }, '設定'),
    ),
    el('p', { class: 'quiet', text: `版 ${VERSION}` }),
  ], []);
}

// ───── 図鑑・記録・設定（周回の外の画面） ─────
// 開いた元がタイトルなら、閉じるとタイトルへ戻る
function backButton() {
  return app.from === 'title'
    ? el('button', { type: 'button', 'data-act': 'title' }, 'タイトルへ')
    : el('button', { type: 'button', 'data-act': 'close' }, '閉じる');
}

// お菓子の作り方（加工の機械・混ぜ鍋のレシピ）
const MAKER_TEXT = { flour: ['mill', '小麦から'], bread: ['oven', '小麦粉から'], cookie: ['oven', '生地から'], roastBerry: ['oven', 'いちごから'], cream: ['whisk', '牛乳から'], icecream: ['churner', '牛乳・クリームから'], shaved: ['shaver', '氷から'], roasted: ['roaster', 'カカオから'], crushed: ['roaster', 'ナッツから'], choco: ['chocoPot', '焙煎カカオから'], box: ['boxer', '3個をまとめて'], mix: ['mixer', 'レシピのない2個から'] };
// 作り方（その工場で作れる道だけ。fid が無ければ全部）
function howMade(kind, fid) {
  const ways = [];
  const f = fid ? FACTORIES[fid] : null;
  const have = f ? new Set([...bookItems(fid).raw, ...bookItems(fid).made]) : null;
  const mk = MAKER_TEXT[kind];
  if (mk && MACHINES[mk[0]] && (!f || f.machines.includes(mk[0]))) ways.push(`${mk[1]}${MACHINES[mk[0]].name}で`);
  for (const r of MIX_RECIPES) if (r.out === kind && (!have || (have.has(r.a) && have.has(r.b)))) ways.push(`混ぜ鍋で ${itemName(r.a)}＋${itemName(r.b)}`);
  return ways;
}

function bookItems(fid) {
  const f = FACTORIES[fid];
  const raw = f.items.map(([k]) => k);
  const made = new Set();
  for (const id of f.machines) for (const k of MAKES[id] ?? []) made.add(k);
  const have = new Set([...raw, ...made]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const r of MIX_RECIPES) if (have.has(r.a) && have.has(r.b) && !have.has(r.out)) { have.add(r.out); made.add(r.out); grew = true; }
  }
  if (f.machines.includes('boxer')) made.add('box');
  if (f.machines.includes('mixer')) made.add('mix');
  return { raw, made: [...made] };
}

function showBook(fid, tab) {
  fid = fid ?? app.run?.factory ?? app.bookFactory ?? 'bake';
  if (!(app.meta.unlocked[fid] ?? 0)) fid = 'bake';
  tab = tab ?? app.bookTab ?? 'm';
  app.bookFactory = fid;
  app.bookTab = tab;
  const meta = app.meta;
  const f = FACTORIES[fid];
  const tabBtn = (id, tb, label, on, disabled) => el('button', { type: 'button', 'data-act': 'book', 'data-factory': id, 'data-tab': tb, class: on ? 'on' : null, disabled, 'aria-pressed': on ? 'true' : 'false' }, label);
  const body = [
    el('div', { class: 'choice-row book-tabs' },
      Object.entries(FACTORIES).map(([id, ff]) => tabBtn(id, tab, ff.short, id === fid, !(meta.unlocked[id] ?? 0))),
    ),
    el('div', { class: 'choice-row book-tabs' },
      tabBtn(fid, 'm', '機械', tab === 'm', false),
      tabBtn(fid, 'i', 'お菓子', tab === 'i', false),
    ),
  ];
  if (tab === 'm') {
    const ids = f.machines;
    const seenN = ids.filter((id) => meta.seen.m[id]).length;
    body.push(el('p', { class: 'quiet', text: `買った機械 ${seenN} / ${ids.length}。まだ買っていない機械は、店で買うと説明が開く。` }));
    for (const id of ids) {
      const d = MACHINES[id];
      if (!meta.seen.m[id]) {
        body.push(el('div', { class: 'book-row unseen' }, el('span', { class: 'book-icon', text: '？' }), el('div', {}, el('b', { text: d.name }), el('div', { class: 'quiet', text: `${GROUP_NAMES[d.group]}・${RARITY_NAMES[d.rarity]}` }))));
        continue;
      }
      body.push(el('div', { class: 'book-row' },
        el('span', { class: 'book-icon', html: machineSvg(id, 40) }),
        el('div', {},
          el('b', { text: d.name }), el('span', { class: 'quiet', text: `　${GROUP_NAMES[d.group]}・${RARITY_NAMES[d.rarity]}` }),
          el('ul', { class: 'lv-list' }, [1, 2, 3].map((lv) => el('li', { text: `Lv${lv}：${d.text(lv, null).replace('（今 ', '（はじめ ')}` }))),
          el('div', { class: 'quiet', text: `使いどころ：${d.why}` }),
        )));
    }
  } else {
    const { raw, made } = bookItems(fid);
    const seenN = made.filter((k) => meta.seen.i[k]).length;
    body.push(el('h3', { text: '材料' }));
    body.push(el('div', { class: 'book-chips' }, raw.map((k) => el('span', { class: 'chip' }, el('span', { html: itemSvg(k, 28) }), `${itemName(k)}（値${ITEMS[k].value}・${ITEMS[k].tags.map((t) => TAG_NAMES[t]).join('・')}）`))));
    body.push(el('h3', { text: `お菓子（作った ${seenN} / ${made.length}）` }));
    for (const k of made) {
      const d = ITEMS[k];
      const seen = meta.seen.i[k];
      body.push(el('div', { class: `book-row${seen ? '' : ' unseen'}` },
        seen ? el('span', { class: 'book-icon', html: itemSvg(k, 40) }) : el('span', { class: 'book-icon', text: '？' }),
        el('div', {},
          el('b', { text: seen ? d.name : '？？？' }),
          seen ? el('span', { class: 'quiet', text: `　印：${d.tags.length ? d.tags.map((t) => TAG_NAMES[t]).join('・') : 'なし'}` }) : null,
          el('div', { class: 'quiet', text: `作り方：${howMade(k, fid).join('／') || '-'}` }),
        )));
    }
  }
  openDialog('図鑑', body, [backButton()], { kind: 'book' });
}

function showRecords() {
  const meta = app.meta;
  const rows = [];
  for (const [fid, f] of Object.entries(FACTORIES)) {
    for (const s of [1, 2, 3]) {
      const b = meta.best[`${fid}-${s}`];
      rows.push(el('tr', {},
        el('td', { text: `${f.short} ★${s}` }),
        el('td', { class: 'num', text: b ? `${b.reached} / 15` : '-' }),
        el('td', { class: 'num', text: b ? fmt(b.total) : '-' }),
        el('td', { text: (meta.cleared[fid] ?? 0) >= s ? '全部届けた' : '' }),
      ));
    }
  }
  openDialog('記録', [
    el('p', { text: `周回 ${meta.runs}回・全部届けた ${meta.wins}回` }),
    el('table', {}, el('tr', {}, el('th', { text: '工場' }), el('th', { class: 'num', text: '届けた注文' }), el('th', { class: 'num', text: '一番の売上（1注文）' }), el('th', { text: '' })), rows),
    el('p', { class: 'quiet', text: '届けた注文の数が一番多かった周回を残す（同じ数なら売上の大きい方）。' }),
  ], [backButton()]);
}

function showSettings() {
  const meta = app.meta;
  openDialog('設定', [
    el('h3', { text: 'はじめの速さ' }),
    el('p', { class: 'quiet', text: '流すときの速さ。流している間も、×1・×2・×4 で変えられる。' }),
    el('div', { class: 'choice-row' }, [1, 2, 4].map((s) => el('button', { type: 'button', 'data-act': 'set-speed', 'data-v': s, class: meta.speed === s ? 'on' : null, 'aria-pressed': meta.speed === s ? 'true' : 'false' }, `×${s}`))),
    el('h3', { text: '音' }),
    el('p', { class: 'quiet', text: '機械が動いたとき・出荷したとき・買ったときの短い音。' }),
    el('div', { class: 'choice-row' }, [[0, '切る'], [0.25, '小さく'], [0.5, 'ふつう'], [1, '大きく']].map(([v, label]) => el('button', { type: 'button', 'data-act': 'set-sound', 'data-v': v, class: (meta.sound ?? 0.5) === v ? 'on' : null, 'aria-pressed': (meta.sound ?? 0.5) === v ? 'true' : 'false' }, label))),
    el('h3', { text: 'データ' }),
    el('p', { class: 'quiet', text: '開いた工場・★・記録・図鑑・続きの周回を全部消して、はじめからにする。' }),
    el('div', { class: 'choice-row' }, el('button', { type: 'button', 'data-act': 'wipe', class: 'danger' }, 'データを消す')),
  ], [backButton()]);
}

// タイトルの欄の番号（数字だけ。空なら null）
function seedFromInput() {
  const v = document.getElementById('seed-input')?.value.trim() ?? '';
  app.seedText = v;
  if (!/^\d{1,9}$/.test(v)) return null;
  return Number(v);
}

function startRun(factory, stars, seed = null) {
  app.run = R.newRun(seed === null ? { factory, stars } : { factory, stars, seed });
  for (const id of BALANCE.startMachines) app.meta.seen.m[id] = true;
  app.sel = null;
  closeDialog();
  afterChange();
  if (!app.meta.helpShown) {
    app.meta.helpShown = true;
    save();
    showHelp();
  } else if (FACTORIES[factory].rule && !app.meta.introDone?.[factory]) {
    (app.meta.introDone ??= {})[factory] = true;
    save();
    showFactoryIntro(factory);
  }
}

// 新しい工場を初めて始めたときに1回だけ：工場の決まりと材料
function showFactoryIntro(fid) {
  const f = FACTORIES[fid];
  const fr = FACTORY_RULES[f.rule];
  openDialog(`${f.name}へようこそ`, [
    el('div', { class: 'title-items', html: f.items.map(([k]) => itemSvg(k, 40)).join('') }),
    el('p', { text: `材料：${f.items.map(([k]) => itemName(k)).join('・')}` }),
    el('p', {}, el('b', { text: `工場の決まり：${fr.name}` })),
    el('p', { text: fr.text }),
    el('p', { class: 'quiet', text: 'この工場だけの機械が店に出る。図鑑の「機械」で、工場を切り替えて見られる。' }),
  ], [el('button', { type: 'button', class: 'big', 'data-act': 'close' }, 'はじめる')]);
}

// ───── 押したとき ─────
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-act], [data-offer], [data-speed]');
  if (!t) return;
  if (t.dataset.speed) {
    app.meta.speed = Number(t.dataset.speed);
    player?.setSpeed(app.meta.speed);
    save();
    return renderControls();
  }
  if (t.dataset.offer !== undefined) {
    const i = Number(t.dataset.offer);
    // 選んでいる札をもう一度押すと買う（合体できるなら合体）。説明欄まで行かなくてよい
    if (app.sel?.where === 'shop' && app.sel.i === i && !app.playing) {
      const o = app.run.shop.offers[i];
      if (!o.sold && app.run.coins >= o.price) {
        if (R.mergeTarget(app.run, o.id)) return buySelected('merge');
        if (R.emptyCellsInLine(app.run).length) return buySelected('new');
      }
    }
    app.sel = { where: 'shop', i };
    return render();
  }
  const act = t.dataset.act;
  const run = app.run;
  if (t.dataset.from) app.from = t.dataset.from;
  if (app.playing && !['skip', 'help', 'close'].includes(act)) return;
  switch (act) {
    case 'confirm-ok': {
      const fn = app.confirm;
      app.confirm = null;
      $('dialog-back').hidden = true;
      return fn?.();
    }
    case 'play': {
      const o = R.currentOrder(run);
      if (o && app.preview && app.preview.total < o.target) {
        return confirmDialog('目標に届きません', `見込みの売上 ${fmt(app.preview.total)} は目標 ${fmt(o.target)} に届きません。流れ方は毎回同じなので、流すとこの周回は終わります。`, '流して終える', playOrder);
      }
      return playOrder();
    }
    case 'skip': return player?.skip();
    case 'reroll': if (R.reroll(run)) { app.sel = null; afterChange(); } return;
    case 'widen': if (R.widen(run)) afterChange(); return;
    case 'buy-merge': return buySelected('merge');
    case 'buy-new': return buySelected('new');
    case 'sell':
      if (app.sel?.where === 'floor' && R.sell(run, app.sel.r, app.sel.c)) { Sound.play('sell'); app.sel = null; afterChange(); }
      return;
    case 'unsel': app.sel = null; return render();
    case 'close': return closeDialog();
    case 'end': return showEnd();
    case 'title': return showTitle();
    case 'continue': return closeDialog();
    case 'start': {
      const fac = t.dataset.factory;
      const st = Number(t.dataset.stars);
      const sd = t.dataset.seed !== undefined ? Number(t.dataset.seed) : seedFromInput();
      if (app.run && !app.run.result) return confirmDialog('新しくはじめる', '今の周回は消えます（記録は残りません）。新しくはじめますか？', 'はじめる', () => startRun(fac, st, sd), 'title');
      return startRun(fac, st, sd);
    }
    case 'help': return showHelp();
    case 'book': return showBook(t.dataset.factory, t.dataset.tab);
    case 'records': return showRecords();
    case 'settings': return showSettings();
    case 'tips-off': app.meta.tipsDone = true; save(); return render();
    case 'set-speed':
      app.meta.speed = Number(t.dataset.v);
      save();
      renderControls();
      return showSettings();
    case 'set-sound':
      app.meta.sound = Number(t.dataset.v);
      Sound.setLevel(app.meta.sound);
      Sound.play('buy');
      save();
      return showSettings();
    case 'wipe':
      return confirmDialog('データを消す', '開いた工場・★・記録・図鑑・続きの周回が全部消えます。元には戻せません。消しますか？', '消す', () => {
        app.meta = defaultMeta();
        Sound.setLevel(app.meta.sound);
        app.run = null;
        app.from = null;
        app.bookFactory = null;
        app.sel = null;
        save();
        computePreview();
        render();
        showTitle();
      }, 'settings');
    case 'plan': return showPlan();
    case 'menu': return showMenu();
    case 'giveup':
      return confirmDialog('この周回をやめる', '今の周回は消えます（記録は残りません）。やめますか？', 'やめる', () => {
        app.run = null;
        app.sel = null;
        save();
        computePreview();
        render();
        showTitle();
      });
    default:
  }
});

window.addEventListener('resize', () => { if (!app.playing) render(); });
$('floor').addEventListener('keydown', () => {});
setupDrag();
computePreview();
render();
if (app.run?.pending) showPending();
else showTitle();

// 流している途中で閉じた注文の結果を、読み込んだときに出す
function showPending() {
  const run = app.run;
  const p = run.pending;
  delete run.pending;
  save();
  const ok = p.total >= p.target;
  openDialog(`${p.day}日目・${p.slot + 1}つ目の注文：${ok ? '届いた' : '届かなかった'}`, [
    el('div', { class: `result-big ${ok ? 'ok' : 'ng'}`, text: `${fmt(p.total)} / ${fmt(p.target)}` }),
    el('p', { class: 'quiet', text: '流している途中で閉じた注文の結果。' }),
  ], [el('button', { type: 'button', class: 'big', 'data-act': run.result ? 'end' : 'close' }, run.result ? 'まとめを見る' : '店へ')], { noClose: true });
}

// 確かめ用（ブラウザの道具から状態を見る）
window.__cc = { app, R, get player() { return player; }, refresh: afterChange };
