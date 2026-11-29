// 工場の決まり（工場ごとに1つ。注文の間ずっと効く）
export const FACTORY_RULES = {
  melt: {
    name: '溶ける',
    text: '冷たい品は、ラインを1マス進むごとに値が5%減る（四捨五入。保冷の印があれば減らない）',
    onMove(t, ctx) {
      if (t.tags.includes('cold') && !t.tags.includes('keep')) {
        t.value = Math.round(t.value * (ctx.heat ? 0.9 : 0.95));
      }
    },
  },
  layers: {
    name: '層',
    text: '売るとき、値が ×（1＋層の数×0.5）になる。層はコーティング機で増える',
    onShip(t) {
      if (t.layers) t.value = Math.ceil(t.value * (1 + 0.5 * t.layers));
    },
  },
};
