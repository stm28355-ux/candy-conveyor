// ドット絵（16×16）。お菓子工場：あたたかい色・こげ茶の縁・物に顔は描かない。
// 品（材料とお菓子）と機械。SVG の文字列で返し、同じ絵は覚えておく。
import { grid, toSvg } from './pixel.js';
import { addArt } from './sprites2.js';

export const C = {
  ink: '#2b1d22',
  wheat: '#e8b84a', wheatL: '#f6d77e', wheatD: '#b8862c', stem: '#8a9a3c',
  sugar: '#fbf3f0', sugarD: '#d9c6cc', sugarL: '#ffffff',
  milk: '#f4f7fb', milkD: '#b9c7d8', milkB: '#5b8fd1', milkBD: '#3e6aa8',
  berry: '#e0414f', berryL: '#ff7a7f', berryD: '#a5283a', leaf: '#5aa04a', leafD: '#3c7a35', seed: '#ffe08a',
  flour: '#f2e6cf', flourD: '#cdb894', sack: '#c9a46a', sackD: '#8f6f3e',
  bread: '#c9823f', breadL: '#e3a25c', breadD: '#8f5528',
  dough: '#f0d3a8', doughD: '#c9a47a',
  cookie: '#d49a55', cookieL: '#e8b877', cookieD: '#9a6a34', choco: '#5a3424', chocoL: '#7a4a34',
  cream: '#fffaf2', creamD: '#e6d6c2', pink: '#f6a6bf', pinkD: '#d77a99', pinkL: '#ffd0de',
  jam: '#c8283c', jamL: '#f05a6a', glass: '#cfe6f0', glassD: '#93b9c9', lid: '#d9a441',
  gold: '#f0c03a', goldL: '#ffe07a', goldD: '#b5862a',
  box: '#7fc4b8', boxD: '#4f988c', boxL: '#b4e6dc', ribbon: '#e85d75', ribbonD: '#b43a52',
  gray: '#8d8a92', grayL: '#bdbac2', grayD: '#5e5b63',
  iron: '#6b7280', ironL: '#a2a9b5', ironD: '#454b55',
  wood: '#a86b3c', woodL: '#c98b55', woodD: '#74462a',
  brick: '#b5533c', brickL: '#d4735a', brickD: '#7e3426', fire: '#ff8a2a', fireY: '#ffd24a',
  paper: '#fff4dc', paperD: '#e2cfa8',
  fan: '#7aa7c7', fanL: '#b5d5ea', fanD: '#4c7895',
  belt: '#4b4650', beltL: '#6e6875',
  burnt: '#3a2a26', burntL: '#5a443c',
  mix: '#b8a48c', mixD: '#8a7660',
  copper: '#c27a45', copperL: '#e39a62', copperD: '#8a5228',
};

const cache = new Map();
function make(key, draw, size) {
  const k = `${key}@${size}`;
  if (!cache.has(k)) {
    const g = grid(16);
    draw(g);
    g.outline(C.ink);
    cache.set(k, toSvg(g, size, `px px-${key}`));
  }
  return cache.get(k);
}

// ───── 品 ─────
const ITEM_ART = {
  wheat(g) {
    g.line(8, 15, 8, 4, C.stem).line(7, 15, 7, 9, C.stem);
    for (const [x, y] of [[8, 2], [6, 4], [10, 4], [6, 7], [10, 7], [6, 10], [10, 10]]) g.ellipse(x, y, 1.2, 1.6, C.wheat);
    g.px1(8, 2, C.wheatL).px1(6, 4, C.wheatL).px1(10, 7, C.wheatD).px1(6, 10, C.wheatD);
  },
  sugar(g) {
    g.poly([[3, 6], [8, 3], [13, 6], [13, 12], [8, 15], [3, 12]], C.sugar);
    g.poly([[3, 6], [8, 3], [13, 6], [8, 9]], C.sugarL).poly([[8, 9], [13, 6], [13, 12], [8, 15]], C.sugarD);
  },
  milk(g) {
    g.rect(5, 6, 11, 15, C.milk).poly([[5, 6], [8, 2], [11, 6]], C.milk).rect(7, 1, 9, 2, C.milk);
    g.rect(5, 9, 11, 12, C.milkB).rect(5, 12, 11, 12, C.milkBD).tint(10, 6, 11, 15, C.milkD, C.milk);
  },
  berry(g) {
    g.ellipse(8, 10, 5, 4.6, C.berry).poly([[4, 10], [12, 10], [8, 15]], C.berry);
    g.ellipse(6, 8, 1.6, 1.2, C.berryL).tint(9, 11, 13, 15, C.berryD, C.berry);
    for (const [x, y] of [[6, 11], [9, 9], [10, 12], [7, 13]]) g.px1(x, y, C.seed);
    g.poly([[5, 5], [8, 3], [11, 5], [8, 6]], C.leaf).px1(8, 2, C.leafD);
  },
  flour(g) {
    g.poly([[3, 15], [3, 6], [5, 3], [11, 3], [13, 6], [13, 15]], C.sack).rect(5, 2, 11, 3, C.sackD);
    g.ellipse(8, 10, 3, 3, C.flour).tint(7, 9, 9, 11, C.flourD, C.flour).tint(11, 6, 13, 15, C.sackD, C.sack);
  },
  bread(g) {
    g.ellipse(8, 9, 6.5, 4.5, C.bread).ellipse(7, 8, 4, 2.5, C.breadL);
    g.line(5, 7, 6, 10, C.breadD).line(8, 6, 9, 10, C.breadD).line(11, 7, 12, 10, C.breadD).tint(2, 12, 14, 14, C.breadD, C.bread);
  },
  dough(g) {
    g.ellipse(8, 10, 6, 4, C.dough).ellipse(7, 8, 3.5, 2.2, C.flour).tint(2, 12, 14, 14, C.doughD, C.dough);
    g.px1(10, 9, C.doughD).px1(5, 11, C.doughD);
  },
  cookie(g) {
    g.ellipse(8, 8, 6, 6, C.cookie).ellipse(6, 6, 3, 2.5, C.cookieL).tint(9, 10, 14, 14, C.cookieD, C.cookie);
    for (const [x, y] of [[5, 8], [9, 5], [10, 9], [7, 11], [11, 7]]) g.rect(x, y, x + 1, y, C.choco);
  },
  cream(g) {
    g.ellipse(8, 12, 6, 2.5, C.creamD).ellipse(8, 10, 5, 2.5, C.cream).ellipse(8, 7, 3.6, 2.2, C.cream).ellipse(8, 4.5, 2, 1.6, C.cream).px1(8, 2, C.cream);
    g.tint(10, 6, 13, 13, C.creamD, C.cream);
  },
  roastBerry(g) {
    ITEM_ART.berry(g);
    g.tint(0, 0, 15, 15, C.berryD, C.berry).tint(0, 0, 15, 15, C.berry, C.berryL);
    g.line(4, 13, 12, 13, C.breadD);
  },
  jam(g) {
    g.rect(4, 5, 12, 15, C.glass).rect(5, 7, 11, 14, C.jam).rect(5, 7, 7, 9, C.jamL).rect(4, 2, 12, 4, C.lid).tint(4, 4, 12, 4, C.goldD, C.lid);
    g.tint(11, 5, 12, 15, C.glassD, C.glass);
  },
  berryCream(g) {
    g.ellipse(8, 12, 6, 2.5, C.pinkD).ellipse(8, 10, 5, 2.5, C.pink).ellipse(8, 7, 3.6, 2.2, C.pinkL).ellipse(8, 4.5, 2, 1.6, C.pink);
    g.ellipse(11, 4, 1.8, 1.8, C.berry).px1(11, 3, C.berryL);
  },
  cake(g) {
    g.poly([[2, 8], [14, 5], [14, 13], [2, 15]], C.bread).poly([[2, 8], [14, 5], [14, 7], [2, 10]], C.cream);
    g.poly([[2, 11], [14, 9], [14, 10], [2, 12]], C.cream).tint(10, 5, 14, 15, C.breadD, C.bread);
  },
  tart(g) {
    g.ellipse(8, 10, 7, 4, C.cookie).ellipse(8, 9, 5.5, 2.8, C.jam).tint(2, 12, 14, 14, C.cookieD, C.cookie);
    for (const [x, y] of [[5, 8], [8, 7], [11, 8], [7, 10], [10, 10]]) g.ellipse(x, y, 1.2, 1, C.berry);
    g.px1(8, 7, C.berryL).px1(5, 8, C.berryL);
  },
  shortcake(g) {
    ITEM_ART.cake(g);
    g.ellipse(9, 3, 2.3, 2.1, C.berry).px1(8, 2, C.berryL).px1(9, 0, C.leaf);
  },
  milkBread(g) {
    g.ellipse(8, 9, 6.5, 4.5, C.breadL).ellipse(7, 8, 4, 2.5, C.flour).tint(2, 12, 14, 14, C.bread, C.breadL);
    g.ellipse(8, 8, 1.6, 1.3, C.milk);
  },
  box(g) {
    g.rect(2, 6, 14, 15, C.box).rect(1, 4, 15, 6, C.boxL).tint(11, 6, 14, 15, C.boxD, C.box);
    g.rect(7, 4, 9, 15, C.ribbon).tint(7, 4, 9, 6, C.ribbonD, C.ribbon);
    g.poly([[8, 4], [4, 1], [4, 4]], C.ribbon).poly([[8, 4], [12, 1], [12, 4]], C.ribbon);
  },
  mix(g) {
    g.ellipse(8, 10, 6, 4.5, C.mix).ellipse(6, 8, 2.5, 1.6, C.flour).tint(2, 12, 14, 15, C.mixD, C.mix);
    g.px1(10, 8, C.berry).px1(6, 11, C.wheat).px1(9, 11, C.milk);
  },
  burnt(g) {
    g.ellipse(8, 10, 5.5, 4, C.burnt).ellipse(7, 9, 2.5, 1.5, C.burntL);
    g.px1(5, 4, C.gray).px1(7, 3, C.grayL).px1(10, 4, C.gray).px1(9, 2, C.grayL);
  },
};

// ───── 機械 ─────
const MACHINE_ART = {
  tag(g) { // 名札：値札
    g.poly([[2, 8], [7, 3], [14, 3], [14, 13], [7, 13]], C.paper).tint(11, 3, 14, 13, C.paperD, C.paper);
    g.ellipse(6, 8, 1, 1, C.ink).line(8, 7, 12, 7, C.wheatD).line(8, 9, 11, 9, C.wheatD);
  },
  mill(g) { // 石臼
    g.ellipse(8, 11, 7, 3.5, C.gray).rect(1, 8, 15, 11, C.gray).ellipse(8, 8, 7, 3, C.grayL).ellipse(8, 8, 1.5, 1, C.grayD);
    g.tint(10, 9, 15, 14, C.grayD, C.gray).rect(12, 2, 13, 7, C.wood).rect(12, 2, 13, 2, C.woodL);
  },
  whisk(g) { // 泡立て器
    g.rect(7, 10, 9, 15, C.wood).rect(7, 10, 7, 15, C.woodL);
    g.line(8, 10, 4, 4, C.ironL).line(4, 4, 5, 1, C.ironL).line(5, 1, 8, 0, C.ironL).line(8, 0, 11, 1, C.ironL).line(11, 1, 12, 4, C.ironL).line(12, 4, 8, 10, C.ironL);
    g.line(8, 10, 6, 3, C.iron).line(6, 3, 8, 1, C.iron).line(8, 1, 10, 3, C.iron).line(10, 3, 8, 10, C.iron);
  },
  oven(g) { // かまど
    g.poly([[1, 15], [1, 7], [8, 2], [15, 7], [15, 15]], C.brick).tint(11, 6, 15, 15, C.brickD, C.brick);
    for (const [x, y] of [[3, 9], [9, 8], [5, 12], [11, 12], [7, 5]]) g.rect(x, y, x + 2, y, C.brickL);
    g.ellipse(8, 12, 3.5, 3, C.ink).rect(5, 12, 11, 15, C.ink).ellipse(8, 13, 2, 1.6, C.fire).px1(8, 12, C.fireY);
  },
  mixer(g) { // 混ぜ鍋
    g.ellipse(8, 10, 7, 5, C.copper).rect(1, 7, 15, 10, C.copper).ellipse(8, 7, 6.5, 2, C.dough).tint(10, 8, 15, 15, C.copperD, C.copper);
    g.line(9, 7, 13, 1, C.woodL).px1(13, 1, C.wood).rect(0, 8, 1, 9, C.copperD).rect(15, 8, 15, 9, C.copperD);
  },
  sprinkler(g) { // 砂糖ふりかけ
    g.rect(4, 6, 12, 15, C.glass).rect(5, 9, 11, 14, C.sugar).ellipse(8, 5, 4.5, 2, C.ironL).rect(4, 4, 12, 5, C.iron);
    g.px1(6, 1, C.sugarL).px1(9, 0, C.sugarL).px1(11, 2, C.sugarL).tint(11, 6, 12, 15, C.glassD, C.glass);
  },
  fruitShelf(g) { // 果実棚
    g.rect(1, 2, 15, 15, C.wood).rect(2, 3, 14, 7, C.woodD).rect(2, 9, 14, 13, C.woodD);
    for (const x of [4, 8, 12]) { g.ellipse(x, 6, 1.6, 1.5, C.berry); g.ellipse(x, 12, 1.6, 1.5, x === 8 ? C.wheat : C.berry); }
    g.px1(4, 5, C.berryL).px1(12, 5, C.berryL);
  },
  brand(g) { // 焼き印
    g.rect(7, 1, 9, 9, C.wood).rect(7, 1, 7, 9, C.woodL).rect(3, 9, 13, 11, C.iron).rect(4, 12, 12, 14, C.fire);
    g.rect(6, 12, 10, 13, C.fireY).tint(11, 9, 13, 11, C.ironD, C.iron);
  },
  ribbon(g) { // リボン
    g.poly([[8, 7], [1, 2], [1, 12]], C.ribbon).poly([[8, 7], [15, 2], [15, 12]], C.ribbon).ellipse(8, 7, 2, 2, C.ribbonD);
    g.poly([[7, 8], [4, 15], [6, 15], [8, 10]], C.ribbonD).poly([[9, 8], [12, 15], [10, 15], [8, 10]], C.ribbonD).px1(3, 4, C.pinkL);
  },
  sign(g) { // 看板
    g.rect(7, 9, 9, 15, C.wood).rect(1, 1, 15, 10, C.woodL).rect(2, 2, 14, 9, C.paper);
    g.line(4, 4, 12, 4, C.berry).line(4, 7, 10, 7, C.boxD).tint(13, 2, 14, 9, C.paperD, C.paper);
  },
  barrel(g) { // 熟成だる
    g.ellipse(8, 8, 6, 7, C.wood).rect(3, 2, 13, 14, C.wood).rect(2, 4, 14, 4, C.ironD).rect(2, 11, 14, 11, C.ironD);
    g.tint(10, 1, 14, 15, C.woodD, C.wood).line(6, 2, 6, 14, C.woodL);
  },
  bell(g) { // 鐘
    g.poly([[4, 12], [5, 5], [8, 2], [11, 5], [12, 12]], C.gold).rect(2, 12, 14, 13, C.goldD).ellipse(8, 14, 1.5, 1.3, C.goldD);
    g.line(6, 5, 6, 11, C.goldL).px1(8, 1, C.goldD).tint(10, 5, 12, 12, C.goldD, C.gold);
  },
  wrapper(g) { // 包み紙
    g.rect(2, 3, 14, 9, C.pink).ellipse(2, 6, 1.5, 3, C.pinkD).ellipse(14, 6, 1.5, 3, C.pinkL);
    g.poly([[3, 9], [13, 9], [14, 15], [2, 15]], C.pinkL).line(5, 4, 5, 8, C.pinkL).line(9, 4, 9, 8, C.pinkL).line(4, 12, 12, 12, C.pinkD);
  },
  decorator(g) { // 飾り台（ケーキスタンド）
    g.ellipse(8, 7, 7, 2, C.milk).rect(7, 8, 9, 13, C.milkD).ellipse(8, 14, 4, 1.4, C.milkD);
    g.ellipse(8, 4, 4, 2.5, C.pink).ellipse(8, 2, 1.4, 1.2, C.berry).tint(10, 2, 12, 6, C.pinkD, C.pink);
  },
  gold(g) { // 金の皿
    g.ellipse(8, 10, 7.5, 4, C.goldD).ellipse(8, 9, 7, 3.4, C.gold).ellipse(8, 9, 4.5, 2, C.goldL).ellipse(8, 9, 3, 1.2, C.gold);
    g.px1(3, 8, C.sugarL).px1(13, 5, C.sugarL).px1(12, 3, C.goldL).px1(13, 4, C.goldL).px1(11, 4, C.goldL);
  },
  cutter(g) { // 型抜き（星形）
    g.poly([[8, 1], [10, 6], [15, 6], [11, 9], [13, 15], [8, 11], [3, 15], [5, 9], [1, 6], [6, 6]], C.ironL);
    g.poly([[8, 4], [9, 7], [12, 7], [10, 9], [11, 12], [8, 10], [5, 12], [6, 9], [4, 7], [7, 7]], C.dough);
  },
  boxer(g) { // 箱詰め（箱の機械）
    g.rect(1, 5, 15, 15, C.iron).rect(2, 6, 14, 9, C.ironD).rect(3, 7, 13, 9, C.box).rect(7, 7, 9, 9, C.ribbon);
    g.rect(3, 11, 13, 13, C.ironL).px1(4, 12, C.fireY).px1(6, 12, C.leaf).rect(5, 1, 11, 4, C.boxL).rect(7, 1, 9, 4, C.ribbon);
  },
  fan(g) { // 送風機
    g.ellipse(8, 7, 6.5, 6.5, C.fanD).ellipse(8, 7, 5.5, 5.5, C.fanL);
    g.poly([[8, 7], [6, 2], [10, 2]], C.fan).poly([[8, 7], [13, 5], [13, 9]], C.fan).poly([[8, 7], [10, 12], [6, 12]], C.fan).poly([[8, 7], [3, 9], [3, 5]], C.fan);
    g.ellipse(8, 7, 1.2, 1.2, C.ironD).rect(6, 13, 10, 15, C.ironD);
  },
  piggy(g) { // 貯金箱（コインのつぼ）
    g.ellipse(8, 10, 6, 5, C.pink).rect(4, 3, 12, 6, C.pinkL).tint(10, 6, 14, 15, C.pinkD, C.pink).rect(6, 2, 10, 2, C.ink);
    g.ellipse(8, 10, 2.5, 2.5, C.gold).px1(8, 10, C.goldD).px1(7, 9, C.goldL);
  },
  returnBelt(g) { // 戻りベルト（Uの字の矢印）
    g.path([[13, 13], [13, 6], [11, 3], [5, 3], [3, 6], [3, 10]], 1.6, C.belt).path([[13, 13], [13, 6], [11, 3], [5, 3], [3, 6], [3, 10]], 0.6, C.beltL);
    g.poly([[0, 10], [6, 10], [3, 15]], C.fireY);
  },
};

addArt(ITEM_ART, MACHINE_ART, C);

export function itemSvg(kind, size = 32) {
  return make(`i-${kind}`, ITEM_ART[kind] ?? ITEM_ART.mix, size);
}

export function machineSvg(id, size = 48) {
  return make(`m-${id}`, MACHINE_ART[id] ?? MACHINE_ART.tag, size);
}

export const ITEM_ART_KEYS = Object.keys(ITEM_ART);
export const MACHINE_ART_KEYS = Object.keys(MACHINE_ART);
