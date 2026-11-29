// 工場（ステージ）。材料・その工場で店に出る機械・大口の決まり・工場の決まり・次に開く工場
// 目標の表は工場ごと（ない工場は balance.js の targets）
const SHARED = ['tag', 'sprinkler', 'ribbon', 'sign', 'barrel', 'bell', 'wrapper', 'decorator', 'gold', 'cutter', 'boxer', 'fan', 'piggy', 'returnBelt', 'mixer'];

export const FACTORIES = {
  bake: {
    name: '焼き菓子の工場',
    short: '焼き菓子',
    items: [['wheat', 4], ['sugar', 3], ['milk', 2], ['berry', 2]],
    machines: [...SHARED, 'fruitShelf', 'mill', 'oven', 'brand', 'whisk'],
    rule: null,
    starMul: { 1: 1, 2: 1.6, 3: 2.4 },
    rules: ['burnt', 'halfFruit', 'midStop', 'allWheat', 'noNear', 'noMul', 'noCount', 'fewer'],
    firstRules: ['burnt', 'halfFruit'],
    next: 'ice',
  },
  ice: {
    name: '氷菓子の工場',
    short: '氷菓子',
    items: [['ice', 4], ['milk', 3], ['sugar', 2], ['berry', 2]],
    machines: [...SHARED, 'fruitShelf', 'whisk', 'freezer', 'shaver', 'churner', 'cooler', 'chillShelf', 'iceRoom', 'frostSign', 'parfaitGlass'],
    rule: 'melt',
    targets: [[14,25,46],[66,96,170],[240,330,630],[1000,1450,2300],[4400,6500,9500]],
    rules: ['burnt', 'halfFruit', 'midStop', 'allIce', 'noNear', 'noMul', 'noCount', 'fewer', 'heat'],
    firstRules: ['burnt', 'fewer'],
    next: 'choco',
  },
  choco: {
    name: 'チョコレートの工場',
    short: 'チョコ',
    items: [['cacao', 4], ['sugar', 3], ['milk', 2], ['nut', 2]],
    machines: [...SHARED, 'whisk', 'roaster', 'chocoPot', 'coater', 'temper', 'goldLeaf', 'nutCracker', 'mold', 'cooling'],
    rule: 'layers',
    starMul: { 1: 1, 2: 1.5, 3: 2.1 },
    targets: [[14,26,48],[72,100,180],[270,360,700],[1200,1700,3500],[5400,8100,14000]],
    rules: ['burnt', 'midStop', 'allCacao', 'noNear', 'noMul', 'noCount', 'fewer'],
    firstRules: ['burnt', 'fewer'],
    next: null,
  },
};

export const FACTORY_IDS = Object.keys(FACTORIES);
