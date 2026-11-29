// 保存（ブラウザの localStorage）。周回の途中と、周回の外の記録（開いた工場・最高の記録・図鑑）
const KEY = 'candy-conveyor/v1';

export function defaultMeta() {
  return {
    unlocked: { bake: 1 }, // 遊べる一番上の★
    cleared: {}, // 届いた一番上の★
    best: {}, // 工場ごとの最高（day・total）
    seen: { m: {}, i: {} }, // 図鑑：見た機械・見たお菓子
    speed: 1,
    runs: 0,
    wins: 0,
    helpShown: false,
    tipsDone: false, // はじめの案内を出し終えた
    sound: 0.5, // 音の大きさ（0 で切る）
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { meta: defaultMeta(), run: null };
    const data = JSON.parse(raw);
    return { meta: { ...defaultMeta(), ...(data.meta || {}) }, run: data.run || null };
  } catch {
    return { meta: defaultMeta(), run: null };
  }
}

export function writeSave(meta, run) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ meta, run }));
  } catch {
    // 保存できなくても遊べるようにする
  }
}
