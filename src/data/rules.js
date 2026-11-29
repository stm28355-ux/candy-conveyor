// 大口の注文の決まり（周回の始めから、5日分が全部見える）
// mul：目標に掛ける数（決まりの重さ。tools/tune-targets.mjs で測る）
export const RULES = {
  burnt: {
    name: '焦げた2個',
    text: '入口から入る最初の2個は焦げて、値0・印なしになる',
    mul: 0.92,
    onSpawn(t, index) {
      if (index < 2) {
        t.kind = 'burnt';
        t.value = 0;
        t.tags = [];
      }
    },
  },
  halfFruit: {
    name: '果実は半値',
    text: '果実の印がある品は、売るときに値が半分になる',
    mul: 0.92,
    onShip(t) {
      if (t.tags.includes('fruit')) t.value = Math.ceil(t.value / 2);
    },
  },
  midStop: {
    name: 'まん中の行が止まる',
    text: '2行目の機械は動かない',
    mul: 1,
    disabled(r) { return r === 1; },
  },
  allWheat: {
    name: '小麦だけ',
    text: '材料がぜんぶ小麦になる',
    mul: 1,
    items(list) { return list.map(() => 'wheat'); },
  },
  noNear: {
    name: '風が止まる',
    text: '隣に効く機械（送風機・看板）が動かない',
    mul: 0.8,
    disabled(r, c, def) { return def.group === 'near'; },
  },
  noMul: {
    name: '掛け算なし',
    text: '掛ける機械（包み紙・飾り台・金の皿）が動かない',
    mul: 0.9,
    disabled(r, c, def) { return def.group === 'mul'; },
  },
  noCount: {
    name: '型と箱の休み',
    text: '数を変える機械（型抜き・箱詰め）が動かない',
    mul: 0.6,
    disabled(r, c, def) { return def.group === 'count'; },
  },
  fewer: {
    name: '品薄',
    text: '材料が2個少ない',
    mul: 0.8,
    items(list) { return list.slice(0, Math.max(2, list.length - 2)); },
  },
};

Object.assign(RULES, {
  heat: {
    name: '真夏',
    text: '冷たい品の溶け方が2倍（1マスごとに10%）',
    mul: 0.9,
    heat: true,
  },
  allIce: {
    name: '氷だけ',
    text: '材料がぜんぶ氷になる',
    mul: 1,
    items(list) { return list.map(() => 'ice'); },
  },
  allCacao: {
    name: 'カカオだけ',
    text: '材料がぜんぶカカオになる',
    mul: 1,
    items(list) { return list.map(() => 'cacao'); },
  },
});

export const RULE_IDS = Object.keys(RULES);
