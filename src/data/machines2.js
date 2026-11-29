// 氷菓子の工場とチョコレートの工場の機械。数字は Lv1・Lv2・Lv3 の順（書き方は machines.js と同じ）
const L = (arr, lv) => arr[Math.min(lv, arr.length) - 1];
const has = (t, tag) => t.tags.includes(tag);

export const MACHINES2 = {
  // ───── 氷菓子の工場 ─────
  freezer: {
    name: '冷凍庫',
    group: 'mul',
    rarity: 2,
    nums: { mul: [1.5, 1.75, 2], add: [3, 5, 8] },
    text: (lv) => `品を冷たくして値を ×${L([1.5, 1.75, 2], lv)}（もう冷たい品は ＋${L([3, 5, 8], lv)}）`,
    why: '冷たくすると掛け算になるが、冷たい品はその後のマスで溶ける。ラインの後ろの方に置くほど得',
    enter(t, m, api) {
      if (has(t, 'cold')) api.add(t, L(this.nums.add, m.lv));
      else {
        api.addTag(t, 'cold');
        api.mul(t, L(this.nums.mul, m.lv));
      }
    },
  },
  shaver: {
    name: 'かき氷機',
    group: 'count',
    rarity: 1,
    nums: { add: [2, 4, 6] },
    text: (lv) => `氷を2つのかき氷に分けて、それぞれ ＋${L([2, 4, 6], lv)}（かき氷なら ＋${L([2, 4, 6], lv)}。分けるのは、まだ分けていない氷だけ）`,
    why: '氷だけを2つに増やす。型抜きと違い値が減らない。かき氷は混ぜ鍋でいちごかき氷・ミルクかき氷になる',
    enter(t, m, api) {
      const n = L(this.nums.add, m.lv);
      if (t.kind === 'ice') {
        api.become(t, 'shaved', 0);
        const made = api.split(t, 2, 1); // もう分けた品なら分けない
        api.add(t, n);
        for (const c of made) api.add(c, n);
      } else if (t.kind === 'shaved') api.add(t, n);
    },
  },
  churner: {
    name: 'アイス機',
    group: 'process',
    rarity: 1,
    nums: { make: [6, 10, 15], again: [3, 5, 8] },
    text: (lv) => `牛乳・クリームをアイスにして ＋${L([6, 10, 15], lv)}（アイスなら ＋${L([3, 5, 8], lv)}）`,
    why: '牛乳を冷たくて甘いアイスに変える。アイスは混ぜ鍋でパフェになる',
    enter(t, m, api) {
      if (t.kind === 'milk' || t.kind === 'cream') api.become(t, 'icecream', L(this.nums.make, m.lv));
      else if (t.kind === 'icecream') api.add(t, L(this.nums.again, m.lv));
    },
  },
  cooler: {
    name: '保冷箱',
    group: 'add',
    rarity: 1,
    nums: { add: [1, 2, 3] },
    text: (lv) => `通った品に保冷の印をつけて ＋${L([1, 2, 3], lv)}（保冷の品は溶けない。混ぜ鍋で混ぜても残る）`,
    why: '冷たい品が溶けるのを止める。冷凍庫のすぐ後ろに置くと、そのあと長く流しても値が減らない',
    enter(t, m, api) {
      api.addTag(t, 'keep');
      api.add(t, L(this.nums.add, m.lv));
    },
  },
  chillShelf: {
    name: '冷やし棚',
    group: 'add',
    rarity: 1,
    nums: { add: [5, 9, 14] },
    text: (lv) => `冷たい品に ＋${L([5, 9, 14], lv)}`,
    why: '冷たい品にだけ大きく足す。冷凍庫・かき氷機・アイス機より後ろに置く',
    enter(t, m, api) { if (has(t, 'cold')) api.add(t, L(this.nums.add, m.lv)); },
  },
  iceRoom: {
    name: '氷室',
    group: 'grow',
    rarity: 2,
    nums: { grow: [2, 3, 4] },
    text: (lv, m) => `冷たい品に ＋氷室の数（今 ${m?.state?.cold ?? 3}）。注文が終わるたび ＋${L([2, 3, 4], lv)}`,
    why: '早く買うほど育つ。冷たい品にだけ効く熟成だる',
    enter(t, m, api) { if (has(t, 'cold')) api.add(t, m.state.cold ?? 3); },
    endOrder(m) { m.state.cold = (m.state.cold ?? 3) + L(this.nums.grow, m.lv); },
  },
  frostSign: {
    name: '霜の看板',
    group: 'near',
    rarity: 2,
    nums: { per: [2, 3, 4] },
    text: (lv) => `通った品を冷たくして、上下左右の機械1つにつき ＋${L([2, 3, 4], lv)}`,
    why: '囲まれるほど強い看板。ただし品が冷たくなるので、その後のマスで溶ける',
    enter(t, m, api) {
      api.addTag(t, 'cold');
      api.add(t, api.neighborCount(m) * L(this.nums.per, m.lv));
    },
  },
  parfaitGlass: {
    name: 'パフェグラス',
    group: 'mul',
    rarity: 3,
    nums: { mul: [3, 4, 5], min: 4 },
    text: (lv) => `印が4つ以上の品を ×${L([3, 4, 5], lv)}`,
    why: '印の少ない品には効かない。パフェや詰め合わせ、保冷・甘いなどの印を重ねた品を大きく掛ける',
    enter(t, m, api) { if (t.tags.length >= this.nums.min) api.mul(t, L(this.nums.mul, m.lv)); },
  },
  // ───── チョコレートの工場 ─────
  roaster: {
    name: '焙煎機',
    group: 'process',
    rarity: 1,
    nums: { bean: [4, 7, 11], nut: [2, 4, 6], again: [2, 3, 5] },
    text: (lv) => `カカオ→焙煎カカオ ＋${L([4, 7, 11], lv)}・ナッツ→砕きナッツ ＋${L([2, 4, 6], lv)}（焙煎の品なら ＋${L([2, 3, 5], lv)}）`,
    why: 'カカオはそのままではチョコにならない。焙煎してからチョコ鍋へ',
    enter(t, m, api) {
      const nu = this.nums;
      if (t.kind === 'cacao') api.become(t, 'roasted', L(nu.bean, m.lv));
      else if (t.kind === 'nut') api.become(t, 'crushed', L(nu.nut, m.lv));
      else if (has(t, 'roast')) api.add(t, L(nu.again, m.lv));
    },
  },
  chocoPot: {
    name: 'チョコ鍋',
    group: 'process',
    rarity: 1,
    nums: { make: [6, 10, 15], again: [3, 5, 8] },
    text: (lv) => `焙煎カカオをチョコにして ＋${L([6, 10, 15], lv)}（チョコの品なら ＋${L([3, 5, 8], lv)}）`,
    why: '焙煎カカオをチョコに変える。チョコは混ぜ鍋でミルクチョコ・ナッツチョコ・トリュフになる',
    enter(t, m, api) {
      if (t.kind === 'roasted') api.become(t, 'choco', L(this.nums.make, m.lv));
      else if (has(t, 'choco')) api.add(t, L(this.nums.again, m.lv));
    },
  },
  coater: {
    name: 'コーティング機',
    group: 'process',
    rarity: 2,
    nums: { add: [2, 4, 6] },
    text: (lv) => `品にチョコの層を1つかけて ＋${L([2, 4, 6], lv)}（層は売るとき ×(1＋層×0.5)）`,
    why: 'どの品にもかけられ、層の数で売るときの値が掛かる。2台・3台と重ねるほど伸びる',
    enter(t, m, api) {
      api.addLayer(t, 1);
      api.addTag(t, 'choco');
      api.add(t, L(this.nums.add, m.lv));
    },
  },
  temper: {
    name: 'テンパリング台',
    group: 'mul',
    rarity: 2,
    nums: { mul: [1.5, 2, 2.5] },
    text: (lv) => `層のある品の値を ×${L([1.5, 2, 2.5], lv)}`,
    why: '層のない品には効かない。コーティング機より後ろに置く',
    enter(t, m, api) { if ((t.layers ?? 0) > 0) api.mul(t, L(this.nums.mul, m.lv)); },
  },
  goldLeaf: {
    name: '金箔',
    group: 'mul',
    rarity: 3,
    nums: { mul: [3, 4, 5], min: 3 },
    text: (lv) => `層が3つ以上の品を ×${L([3, 4, 5], lv)}`,
    why: 'コーティングを3回かけた品だけを大きく掛ける。戻りベルトでコーティング機をもう一度通すと届きやすい',
    enter(t, m, api) { if ((t.layers ?? 0) >= this.nums.min) api.mul(t, L(this.nums.mul, m.lv)); },
  },
  nutCracker: {
    name: 'ナッツ割り',
    group: 'add',
    rarity: 1,
    nums: { add: [5, 9, 14] },
    text: (lv) => `ナッツの品に ＋${L([5, 9, 14], lv)}。ナッツでない品にはナッツを添えて ＋1`,
    why: 'ナッツの品に大きく足す。ほかの品にナッツの印を足して、リボンやパフェグラスの条件を満たす',
    enter(t, m, api) {
      if (has(t, 'nut')) api.add(t, L(this.nums.add, m.lv));
      else {
        api.addTag(t, 'nut');
        api.add(t, 1);
      }
    },
  },
  mold: {
    name: 'チョコの型',
    group: 'count',
    rarity: 2,
    nums: { keep: [0.7, 0.85, 1] },
    text: (lv) => `チョコの品を2つに分ける。値はどちらも ${Math.round(L([0.7, 0.85, 1], lv) * 100)}%（まだ分けていない品だけ）`,
    why: 'チョコの品だけを増やす型抜き。型抜きより値が減りにくい',
    enter(t, m, api) { if (has(t, 'choco')) api.split(t, 2, L(this.nums.keep, m.lv)); },
  },
  cooling: {
    name: '冷やし固め',
    group: 'grow',
    rarity: 2,
    nums: { grow: [2, 3, 4] },
    text: (lv, m) => `層のある品に ＋固めの数（今 ${m?.state?.set ?? 3}）。注文が終わるたび ＋${L([2, 3, 4], lv)}`,
    why: '早く買うほど育つ。層のある品にだけ効く熟成だる',
    enter(t, m, api) { if ((t.layers ?? 0) > 0) api.add(t, m.state.set ?? 3); },
    endOrder(m) { m.state.set = (m.state.set ?? 3) + L(this.nums.grow, m.lv); },
  },
};
