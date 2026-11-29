// 品の種類（材料とお菓子）。value は材料として入るときの値、tags は印。
// 印：grain 穀物・powder 粉・baked 焼き・sweet 甘い・fruit 果実・milk 乳・box 詰め合わせ
export const TAG_NAMES = {
  grain: '穀物',
  powder: '粉',
  baked: '焼き',
  sweet: '甘い',
  fruit: '果実',
  milk: '乳',
  box: '詰め合わせ',
  mix: 'まぜもの',
  cold: '冷たい',
  keep: '保冷',
  bean: 'カカオ',
  roast: '焙煎',
  choco: 'チョコ',
  nut: 'ナッツ',
};

export const ITEMS = {
  // 材料（焼き菓子の工場）
  wheat: { name: '小麦', raw: true, value: 1, tags: ['grain'] },
  sugar: { name: '砂糖', raw: true, value: 1, tags: ['sweet'] },
  milk: { name: '牛乳', raw: true, value: 1, tags: ['milk'] },
  berry: { name: 'いちご', raw: true, value: 1, tags: ['fruit'] },
  // 材料（氷菓子の工場・チョコレートの工場）
  ice: { name: '氷', raw: true, value: 1, tags: ['cold'] },
  cacao: { name: 'カカオ', raw: true, value: 2, tags: ['bean'] },
  nut: { name: 'ナッツ', raw: true, value: 1, tags: ['nut'] },
  // 加工してできるお菓子
  flour: { name: '小麦粉', tags: ['powder'] },
  bread: { name: 'パン', tags: ['baked'] },
  dough: { name: '生地', tags: ['powder', 'sweet'] },
  cookie: { name: 'クッキー', tags: ['baked', 'sweet'] },
  cream: { name: 'クリーム', tags: ['milk', 'sweet'] },
  roastBerry: { name: '焼きいちご', tags: ['baked', 'fruit'] },
  jam: { name: 'ジャム', tags: ['fruit', 'sweet'] },
  berryCream: { name: 'いちごクリーム', tags: ['fruit', 'milk', 'sweet'] },
  cake: { name: 'ケーキ', tags: ['baked', 'milk', 'sweet'] },
  tart: { name: 'タルト', tags: ['baked', 'fruit', 'sweet'] },
  shortcake: { name: 'ショートケーキ', tags: ['baked', 'milk', 'fruit', 'sweet'] },
  milkBread: { name: 'ミルクパン', tags: ['baked', 'milk'] },
  // 氷菓子
  shaved: { name: 'かき氷', tags: ['cold'] },
  icecream: { name: 'アイス', tags: ['cold', 'milk', 'sweet'] },
  sherbet: { name: 'シャーベット', tags: ['cold', 'fruit', 'sweet'] },
  berryIce: { name: 'いちごかき氷', tags: ['cold', 'fruit', 'sweet'] },
  milkIce: { name: 'ミルクかき氷', tags: ['cold', 'milk', 'sweet'] },
  parfait: { name: 'パフェ', tags: ['cold', 'milk', 'fruit', 'sweet'] },
  // チョコレート
  roasted: { name: '焙煎カカオ', tags: ['bean', 'roast'] },
  choco: { name: 'チョコ', tags: ['choco', 'sweet'] },
  crushed: { name: '砕きナッツ', tags: ['nut', 'roast'] },
  milkChoco: { name: 'ミルクチョコ', tags: ['choco', 'milk', 'sweet'] },
  nutChoco: { name: 'ナッツチョコ', tags: ['choco', 'nut', 'sweet'] },
  praline: { name: 'プラリネ', tags: ['nut', 'sweet'] },
  truffle: { name: 'トリュフ', tags: ['choco', 'milk', 'sweet'] },
  // まとめた品
  box: { name: '詰め合わせ', tags: ['box'] },
  mix: { name: 'まぜもの', tags: ['mix'] },
  burnt: { name: '焦げ', tags: [] },
};

// 混ぜ鍋のレシピ（順番は問わない）。bonus は混ぜ鍋の Lv の足しに加える分。
export const MIX_RECIPES = [
  { a: 'flour', b: 'sugar', out: 'dough', bonus: 2 },
  { a: 'flour', b: 'milk', out: 'dough', bonus: 2 },
  { a: 'sugar', b: 'berry', out: 'jam', bonus: 3 },
  { a: 'cream', b: 'berry', out: 'berryCream', bonus: 4 },
  { a: 'bread', b: 'cream', out: 'cake', bonus: 6 },
  { a: 'bread', b: 'milk', out: 'milkBread', bonus: 3 },
  { a: 'cookie', b: 'berry', out: 'tart', bonus: 5 },
  { a: 'cookie', b: 'jam', out: 'tart', bonus: 6 },
  { a: 'cake', b: 'berry', out: 'shortcake', bonus: 8 },
  { a: 'bread', b: 'berryCream', out: 'shortcake', bonus: 8 },
  { a: 'cake', b: 'jam', out: 'shortcake', bonus: 9 },
  { a: 'roastBerry', b: 'sugar', out: 'jam', bonus: 4 },
  // 氷菓子
  { a: 'shaved', b: 'berry', out: 'berryIce', bonus: 4 },
  { a: 'shaved', b: 'jam', out: 'berryIce', bonus: 6 },
  { a: 'shaved', b: 'milk', out: 'milkIce', bonus: 4 },
  { a: 'shaved', b: 'cream', out: 'milkIce', bonus: 6 },
  { a: 'ice', b: 'berry', out: 'sherbet', bonus: 3 },
  { a: 'ice', b: 'jam', out: 'sherbet', bonus: 5 },
  { a: 'icecream', b: 'berry', out: 'parfait', bonus: 8 },
  { a: 'icecream', b: 'jam', out: 'parfait', bonus: 9 },
  { a: 'icecream', b: 'berryIce', out: 'parfait', bonus: 10 },
  // チョコレート
  { a: 'choco', b: 'milk', out: 'milkChoco', bonus: 4 },
  { a: 'choco', b: 'nut', out: 'nutChoco', bonus: 4 },
  { a: 'choco', b: 'crushed', out: 'nutChoco', bonus: 6 },
  { a: 'nut', b: 'sugar', out: 'praline', bonus: 3 },
  { a: 'crushed', b: 'sugar', out: 'praline', bonus: 5 },
  { a: 'choco', b: 'cream', out: 'truffle', bonus: 8 },
  { a: 'milkChoco', b: 'praline', out: 'nutChoco', bonus: 8 },
];

export function findRecipe(k1, k2) {
  return MIX_RECIPES.find((r) => (r.a === k1 && r.b === k2) || (r.a === k2 && r.b === k1)) || null;
}

export function itemName(kind) {
  return ITEMS[kind]?.name ?? kind;
}
