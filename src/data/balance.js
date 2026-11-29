// 数字の表（ボットで決める。決めた記録は docs/measure/）
export const BALANCE = {
  startCoins: 6,
  startCols: 2,
  startMachines: ['tag'],
  days: 5,
  ordersPerDay: 3,
  // 注文の材料の数：6 ＋ 2×(日−1) ＋ その日の何番目か
  itemCount: (day, slot) => 6 + 2 * (day - 1) + slot,
  // 目標（日ごと × その日の3つ）
  targets: [
    [12, 22, 40],
    [55, 80, 140],
    [190, 260, 500],
    [850, 1200, 2400],
    [3600, 5400, 9500],
  ],
  // ★ごとの目標の倍率
  starMul: { 1: 1, 2: 1.35, 3: 1.8 },
  // ★2・★3 の倍率を、1日目は3割・2日目は7割だけかける（1日目は機械が1つなので、倍率をそのままかけると運で落ちる）
  starRamp: [0.3, 0.7, 1, 1, 1],
  // コイン：基本 ＋ 目標を越えた分（50% ごとに＋1、最大＋3）。店は5品（4品だと運の差が大きかった：docs/measure/phase2-a.md）
  coinBase: 5,
  coinOverStep: 0.5,
  coinOverMax: 3,
  // 店
  offers: 5,
  rerollBase: 1,
  rarityWeights: [
    [70, 25, 5],
    [55, 35, 10],
    [45, 38, 17],
    [40, 38, 22],
    [40, 38, 22],
  ],
  widenPrice: [4, 6, 8, 10], // 2→3列、3→4列、4→5列、5→6列
  maxLv: 3,
};
