// 機械の表。数字は Lv1・Lv2・Lv3 の順。
// group：process 加工・add 足す・mul 掛ける・count 数・near 隣・grow 育つ・coin お金・path 道
// rarity：1 ふつう・2 めずらしい・3 すごい（値段と店に出る重み）
// why：いちばん素直な機械（名札）ではできないこと／なぜ何度も使うか（テストで必ずあるか見る）
// enter(t, m, api)：品 t が機械 m のマスに入ったとき（送風機の分だけ何回も呼ばれる）
// hold：ためる機械（enter は1回だけ呼ばれ、times を受け取る）
// endOrder(m, api)：注文の終わり（育つ・コイン）
import { ITEMS, findRecipe } from './items.js';
import { MACHINES2 } from './machines2.js';

const L = (arr, lv) => arr[Math.min(lv, arr.length) - 1];
const has = (t, tag) => t.tags.includes(tag);

export const MACHINES = {
  tag: {
    name: '名札',
    group: 'add',
    rarity: 1,
    nums: { add: [1, 2, 3] },
    text: (lv) => `通った品に ＋${L([1, 2, 3], lv)}`,
    why: 'いちばん素直な機械。どの型にも入るが伸びは小さく、品の数が多いほど効く',
    enter(t, m, api) { api.add(t, L(this.nums.add, m.lv)); },
  },
  mill: {
    name: '石臼',
    group: 'process',
    rarity: 1,
    nums: { add: [2, 4, 6] },
    text: (lv) => `小麦を小麦粉にして ＋${L([2, 4, 6], lv)}（小麦粉なら ＋${L([2, 4, 6], lv)}）`,
    why: '小麦は値1のままでは伸びない。粉にすると、かまど・混ぜ鍋のレシピが開く',
    enter(t, m, api) {
      const n = L(this.nums.add, m.lv);
      if (t.kind === 'wheat') api.become(t, 'flour', n);
      else if (t.kind === 'flour') api.add(t, n);
    },
  },
  whisk: {
    name: '泡立て器',
    group: 'process',
    rarity: 1,
    nums: { add: [4, 7, 11] },
    text: (lv) => `牛乳をクリームにして ＋${L([4, 7, 11], lv)}（クリームなら ＋${L([4, 7, 11], lv)}）`,
    why: '牛乳を甘い品に変える。クリームはケーキやいちごクリームのレシピに要る',
    enter(t, m, api) {
      const n = L(this.nums.add, m.lv);
      if (t.kind === 'milk') api.become(t, 'cream', n);
      else if (t.kind === 'cream') api.add(t, n);
    },
  },
  oven: {
    name: 'かまど',
    group: 'process',
    rarity: 1,
    nums: { bread: [6, 10, 15], cookie: [8, 13, 20], berry: [4, 7, 11], again: [3, 5, 8] },
    text: (lv) => `小麦粉→パン ＋${L([6, 10, 15], lv)}・生地→クッキー ＋${L([8, 13, 20], lv)}・いちご→焼きいちご ＋${L([4, 7, 11], lv)}（焼きの品なら ＋${L([3, 5, 8], lv)}）`,
    why: '粉と生地を「焼き」に変える。焼きの品は焼き印・ケーキ・タルトにつながる',
    enter(t, m, api) {
      const nu = this.nums;
      if (t.kind === 'flour') api.become(t, 'bread', L(nu.bread, m.lv));
      else if (t.kind === 'dough') api.become(t, 'cookie', L(nu.cookie, m.lv));
      else if (t.kind === 'berry') api.become(t, 'roastBerry', L(nu.berry, m.lv));
      else if (has(t, 'baked')) api.add(t, L(nu.again, m.lv));
    },
  },
  mixer: {
    name: '混ぜ鍋',
    group: 'process',
    rarity: 2,
    hold: true,
    nums: { add: [3, 6, 9] },
    text: (lv) => `2個を1個に混ぜる。レシピがあればお菓子に（値は2つの合計 ＋${L([3, 6, 9], lv)}＋レシピの分）、なければまぜもの（合計）`,
    why: '品の数は減るが、値の大きいお菓子ができる。どの2個が続けて来るかを読む',
    enter(t, m, api, times) {
      if (!m.run.wait) {
        api.hold(t);
        m.run.wait = t;
        return;
      }
      const a = m.run.wait;
      m.run.wait = null;
      const r = findRecipe(a.kind, t.kind);
      const base = a.value + t.value;
      if (r) {
        const bonus = (L(this.nums.add, m.lv) + r.bonus) * times;
        api.merge([a], t, r.out, base + bonus, ITEMS[r.out].tags);
      } else {
        api.merge([a], t, 'mix', base, [...new Set([...a.tags, ...t.tags, 'mix'])]);
      }
    },
  },
  sprinkler: {
    name: '砂糖ふりかけ',
    group: 'add',
    rarity: 1,
    nums: { add: [3, 5, 8] },
    text: (lv) => `甘い品に ＋${L([3, 5, 8], lv)}。甘くない品は甘くする`,
    why: '甘い品にだけ大きく足す。甘くない品を甘くして、ほかの機械の条件を満たす',
    enter(t, m, api) {
      if (has(t, 'sweet')) api.add(t, L(this.nums.add, m.lv));
      else api.addTag(t, 'sweet');
    },
  },
  fruitShelf: {
    name: '果実棚',
    group: 'add',
    rarity: 1,
    nums: { add: [6, 10, 15] },
    text: (lv) => `果実の品に ＋${L([6, 10, 15], lv)}（果実でない品には ＋1）`,
    why: '果実の品にだけ大きく足す。いちごの多い注文や、いちごのお菓子で働く',
    enter(t, m, api) { api.add(t, has(t, 'fruit') ? L(this.nums.add, m.lv) : 1); },
  },
  brand: {
    name: '焼き印',
    group: 'add',
    rarity: 1,
    nums: { add: [6, 10, 15] },
    text: (lv) => `焼きの品に ＋${L([6, 10, 15], lv)}`,
    why: '焼きの品にだけ大きく足す。かまどより後ろに置かないと働かない',
    enter(t, m, api) { if (has(t, 'baked')) api.add(t, L(this.nums.add, m.lv)); },
  },
  ribbon: {
    name: 'リボン',
    group: 'add',
    rarity: 2,
    nums: { per: [2, 4, 6] },
    text: (lv) => `品の印の数 × ${L([2, 4, 6], lv)} を足す`,
    why: '印の多いお菓子（ショートケーキ・詰め合わせ）ほど大きく足す。加工の深さが値になる',
    enter(t, m, api) { api.add(t, t.tags.length * L(this.nums.per, m.lv)); },
  },
  sign: {
    name: '看板',
    group: 'near',
    rarity: 1,
    nums: { per: [1, 2, 3] },
    text: (lv) => `上下左右の機械1つにつき ＋${L([1, 2, 3], lv)}`,
    why: '囲まれるほど強い。床の真ん中に置くか、端に置くかで値が変わる',
    enter(t, m, api) { api.add(t, api.neighborCount(m) * L(this.nums.per, m.lv)); },
  },
  barrel: {
    name: '熟成だる',
    group: 'grow',
    rarity: 2,
    nums: { grow: [2, 3, 4] },
    text: (lv, m) => `通った品に ＋熟成（今 ${m?.state?.age ?? 2}）。注文が終わるたび熟成 ＋${L([2, 3, 4], lv)}`,
    why: '早く買うほど育つ。初めは弱いが、5日目には大きな足し算になる',
    enter(t, m, api) { api.add(t, m.state.age ?? 2); },
    endOrder(m) { m.state.age = (m.state.age ?? 2) + L(this.nums.grow, m.lv); },
  },
  bell: {
    name: '鐘',
    group: 'grow',
    rarity: 2,
    nums: { per: [0.5, 1, 1.5] },
    text: (lv) => `この注文で鐘を通った数を足す（n個目は ＋n×${L([0.5, 1, 1.5], lv)}、切り上げ）`,
    why: '品の数が多いほど後ろの品が大きくなる。型抜きで数を増やすと伸びる',
    enter(t, m, api) {
      m.run.count = (m.run.count ?? 0) + 1;
      api.add(t, Math.ceil(m.run.count * L(this.nums.per, m.lv)));
    },
  },
  wrapper: {
    name: '包み紙',
    group: 'mul',
    rarity: 2,
    nums: { uses: [3, 5, 8] },
    text: (lv) => `注文ごとに、最初の ${L([3, 5, 8], lv)} 回だけ値を ×2`,
    why: '回数が限られた掛け算。値の大きい品だけが通るように、ためる機械の後ろに置く',
    enter(t, m, api) {
      m.run.used = m.run.used ?? 0;
      if (m.run.used < L(this.nums.uses, m.lv)) {
        m.run.used++;
        api.mul(t, 2);
      }
    },
  },
  decorator: {
    name: '飾り台',
    group: 'mul',
    rarity: 2,
    nums: { mul: [1.5, 2, 2.5] },
    text: (lv) => `お菓子（材料でない品）の値を ×${L([1.5, 2, 2.5], lv)}`,
    why: '材料のままの品には効かない。加工した後ろに置くと掛け算になる',
    enter(t, m, api) { if (!ITEMS[t.kind]?.raw) api.mul(t, L(this.nums.mul, m.lv)); },
  },
  gold: {
    name: '金の皿',
    group: 'mul',
    rarity: 3,
    nums: { mul: [2, 3, 4], min: 30 },
    text: (lv) => `値が30以上の品を ×${L([2, 3, 4], lv)}`,
    why: '小さな品には効かない。まとめたり足したりして30を越えた品を、大きく掛ける',
    enter(t, m, api) { if (t.value >= this.nums.min) api.mul(t, L(this.nums.mul, m.lv)); },
  },
  cutter: {
    name: '型抜き',
    group: 'count',
    rarity: 2,
    nums: { keep: [0.6, 0.75, 0.9] },
    text: (lv) => `まだ分けていない品を2つに分ける。値はどちらも ${Math.round(L([0.6, 0.75, 0.9], lv) * 100)}%（切り上げ）`,
    why: '数を増やす。後ろの「1個ずつ足す」機械が2回働く。前の値は少し減る',
    enter(t, m, api) { api.split(t, 2, L(this.nums.keep, m.lv)); },
  },
  boxer: {
    name: '箱詰め',
    group: 'count',
    rarity: 3,
    hold: true,
    nums: { size: 3, mul: [1.5, 2, 2.5] },
    text: (lv) => `3個たまると1個の詰め合わせに。値は合計 ×${L([1.5, 2, 2.5], lv)}、印は全部まとめる`,
    why: '数を減らして大きな1個にする。金の皿・包み紙と組むと大きく伸びる',
    enter(t, m, api, times) {
      m.run.buf = m.run.buf ?? [];
      if (m.run.buf.length < this.nums.size - 1) {
        api.hold(t);
        m.run.buf.push(t);
        return;
      }
      const parts = m.run.buf;
      m.run.buf = [];
      const sum = parts.reduce((s, p) => s + p.value, 0) + t.value;
      const mul = Math.pow(L(this.nums.mul, m.lv), times);
      const tags = [...new Set([...parts.flatMap((p) => p.tags), ...t.tags, 'box'])];
      api.merge(parts, t, 'box', Math.ceil(sum * mul), tags);
    },
  },
  fan: {
    name: '送風機',
    group: 'near',
    rarity: 3,
    nums: { extra: [1, 2, 3] },
    text: (lv) => `上下左右の機械が ${L([1, 2, 3], lv)} 回多く動く`,
    why: '自分は品に何もしない。強い機械に囲まれた場所に置くと、その機械が2倍働く',
    fanExtra(m) { return L(this.nums.extra, m.lv); },
  },
  piggy: {
    name: '貯金箱',
    group: 'coin',
    rarity: 1,
    nums: { per: [5, 4, 3] },
    text: (lv) => `通った品 ${L([5, 4, 3], lv)} 個ごとに、注文の終わりに1コイン`,
    why: '品の値は上げないが、店で使うコインが増える。早く置くほど得',
    enter(t, m) { m.run.passed = (m.run.passed ?? 0) + 1; },
    endOrder(m, api) { api.coin(Math.floor((m.run.passed ?? 0) / L(this.nums.per, m.lv))); },
  },
  returnBelt: {
    name: '戻りベルト',
    group: 'path',
    rarity: 3,
    nums: { back: [2, 3, 4] },
    text: (lv) => `品を ${L([2, 3, 4], lv)} マス戻す（同じ品は1回だけ）`,
    why: '前の機械をもう一度通す。強い機械のすぐ後ろに置くと、その機械が2回働く',
    enter(t, m, api) { api.back(t, m, L(this.nums.back, m.lv)); },
  },
};

Object.assign(MACHINES, MACHINES2);

export const MACHINE_IDS = Object.keys(MACHINES);

export const RARITY_PRICE = { 1: 3, 2: 5, 3: 7 };

export function machineText(m) {
  const d = MACHINES[m.id];
  return d.text(m.lv, m);
}
