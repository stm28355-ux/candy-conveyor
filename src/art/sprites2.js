// 氷菓子とチョコレートの絵（16×16）。sprites.js の表に足す。色は sprites.js の C を受け取る
export function addArt(ITEM_ART, MACHINE_ART, C) {
  const X = {
    ice: '#bfe6f5', iceL: '#eefaff', iceD: '#7fb9d6',
    cacao: '#8a4b2a', cacaoL: '#b06a3c', cacaoD: '#5a2e18',
    choco: '#5a3424', chocoL: '#7a4a34', chocoD: '#3a1f15',
    nut: '#c9955a', nutL: '#e3b77e', nutD: '#8f6532',
    cone: '#e0a85a', coneD: '#a8742e',
    snow: '#ffffff',
  };

  // ───── 品 ─────
  Object.assign(ITEM_ART, {
    ice(g) {
      g.rect(3, 4, 12, 13, X.ice).rect(3, 4, 12, 5, X.iceL).rect(11, 4, 12, 13, X.iceD).px1(5, 7, X.snow).px1(6, 6, X.snow);
    },
    cacao(g) {
      g.ellipse(8, 8, 4.5, 6.5, X.cacao).ellipse(7, 6, 2, 3, X.cacaoL).tint(9, 8, 13, 15, X.cacaoD, X.cacao);
      g.line(8, 2, 8, 14, X.cacaoD).px1(8, 0, C.leaf);
    },
    nut(g) {
      g.ellipse(8, 9, 5, 5.5, X.nut).ellipse(7, 7, 2.5, 2.5, X.nutL).tint(9, 10, 13, 15, X.nutD, X.nut);
      g.poly([[5, 4], [8, 1], [11, 4]], X.nutD);
    },
    shaved(g) {
      g.poly([[3, 9], [13, 9], [11, 15], [5, 15]], C.glass).tint(10, 9, 13, 15, C.glassD, C.glass);
      g.ellipse(8, 7, 5.5, 4, X.iceL).ellipse(8, 5, 3.5, 2.5, X.snow).px1(6, 8, X.ice).px1(10, 7, X.ice);
    },
    icecream(g) {
      g.poly([[5, 9], [11, 9], [8, 15]], X.cone).line(6, 10, 9, 13, X.coneD).line(10, 10, 8, 12, X.coneD);
      g.ellipse(8, 6, 4.5, 4, C.cream).ellipse(7, 5, 2, 1.6, X.snow).tint(10, 4, 13, 9, C.creamD, C.cream);
    },
    sherbet(g) {
      g.poly([[3, 9], [13, 9], [11, 15], [5, 15]], C.glass).tint(10, 9, 13, 15, C.glassD, C.glass);
      g.ellipse(8, 6, 5, 4, C.pink).ellipse(7, 5, 2, 1.5, C.pinkL).tint(10, 5, 13, 9, C.pinkD, C.pink);
    },
    berryIce(g) {
      ITEM_ART.shaved(g);
      g.ellipse(8, 6, 4, 2.6, C.berry).ellipse(7, 5, 1.5, 1, C.berryL);
    },
    milkIce(g) {
      ITEM_ART.shaved(g);
      g.ellipse(8, 6, 4, 2.6, C.cream).ellipse(9, 7, 1.5, 1, C.creamD);
    },
    parfait(g) {
      g.poly([[4, 4], [12, 4], [10, 11], [6, 11]], C.glass).rect(7, 11, 9, 13, C.glassD).rect(5, 14, 11, 15, C.glassD);
      g.rect(5, 5, 11, 6, C.pink).rect(5, 7, 11, 8, C.cream).rect(6, 9, 10, 10, C.berry);
      g.ellipse(8, 3, 3, 1.8, C.cream).ellipse(9, 1, 1.4, 1.2, C.berry);
    },
    roasted(g) {
      for (const [x, y] of [[5, 6], [10, 6], [7, 10], [11, 11], [4, 11]]) g.ellipse(x, y, 2.2, 1.6, X.cacaoD);
      g.px1(5, 5, X.cacao).px1(10, 5, X.cacao).px1(7, 9, X.cacao);
    },
    choco(g) {
      g.rect(2, 3, 13, 13, X.choco).tint(11, 3, 13, 13, X.chocoD, X.choco);
      for (const x of [2, 6, 10]) for (const y of [3, 7]) g.rect(x, y, x + 2, y + 2, X.chocoL).px1(x + 2, y + 2, X.chocoD);
      g.rect(2, 11, 13, 13, X.chocoD);
    },
    crushed(g) {
      for (const [x, y] of [[5, 6], [10, 5], [8, 10], [4, 11], [11, 11]]) g.ellipse(x, y, 1.8, 1.5, X.nut);
      g.px1(5, 5, X.nutL).px1(10, 4, X.nutL).px1(8, 9, X.nutL);
    },
    milkChoco(g) {
      ITEM_ART.choco(g);
      g.tint(0, 0, 15, 15, C.cookieD, X.choco).tint(0, 0, 15, 15, C.cookie, X.chocoL);
    },
    nutChoco(g) {
      ITEM_ART.choco(g);
      for (const [x, y] of [[4, 5], [9, 4], [11, 9], [5, 9]]) g.px1(x, y, X.nutL);
    },
    praline(g) {
      g.ellipse(8, 9, 6, 4.5, C.cookieL).ellipse(7, 8, 3, 2, C.paper);
      for (const [x, y] of [[5, 9], [9, 7], [10, 11], [7, 11]]) g.px1(x, y, X.nutD);
    },
    truffle(g) {
      g.ellipse(8, 9, 5.5, 5, X.choco).ellipse(6, 7, 2, 1.6, X.chocoL).tint(9, 10, 13, 15, X.chocoD, X.choco);
      for (const [x, y] of [[6, 10], [9, 6], [10, 10]]) g.px1(x, y, C.cream);
    },
  });

  // ───── 機械 ─────
  Object.assign(MACHINE_ART, {
    freezer(g) { // 冷凍庫
      g.rect(2, 1, 13, 15, C.milk).rect(2, 1, 13, 1, C.milkD).rect(3, 3, 12, 7, X.ice).rect(3, 9, 12, 14, X.ice);
      g.rect(11, 4, 11, 6, C.ironD).rect(11, 10, 11, 12, C.ironD).px1(5, 4, X.snow).px1(5, 10, X.snow).tint(13, 1, 13, 15, C.milkD, C.milk);
    },
    shaver(g) { // かき氷機
      g.rect(3, 1, 12, 3, C.berry).rect(7, 4, 8, 6, C.ironD).rect(4, 6, 11, 9, X.ice).rect(2, 10, 13, 11, C.berryD).rect(4, 12, 11, 15, C.glass);
      g.ellipse(8, 13, 2.5, 1.5, X.snow).rect(12, 2, 15, 3, C.ironL);
    },
    churner(g) { // アイス機
      g.rect(3, 4, 12, 15, C.pinkL).rect(4, 6, 11, 11, C.milk).rect(6, 0, 9, 4, C.ironL).tint(11, 4, 12, 15, C.pinkD, C.pinkL);
      g.ellipse(8, 9, 2.5, 2, C.cream).rect(6, 12, 9, 14, C.ironD);
    },
    cooler(g) { // 保冷箱
      g.rect(1, 5, 14, 15, C.milkB).rect(1, 3, 14, 5, C.milk).rect(6, 1, 9, 3, C.milkD).tint(12, 5, 14, 15, C.milkBD, C.milkB);
      g.rect(3, 8, 11, 9, C.milk).px1(4, 12, X.snow).px1(9, 12, X.snow);
    },
    chillShelf(g) { // 冷やし棚
      g.rect(1, 2, 14, 15, X.iceD).rect(2, 3, 13, 7, X.iceL).rect(2, 9, 13, 13, X.iceL);
      for (const x of [4, 8, 12]) { g.ellipse(x, 6, 1.4, 1.4, C.cream); g.ellipse(x, 12, 1.4, 1.4, C.pink); }
    },
    iceRoom(g) { // 氷室
      g.poly([[1, 15], [1, 7], [8, 2], [15, 7], [15, 15]], X.ice).tint(11, 6, 15, 15, X.iceD, X.ice);
      g.rect(5, 9, 10, 15, C.ink).rect(6, 10, 9, 15, C.milkBD).px1(4, 6, X.snow).px1(11, 6, X.snow);
    },
    frostSign(g) { // 霜の看板
      g.rect(7, 9, 9, 15, C.wood).rect(1, 1, 15, 10, X.iceD).rect(2, 2, 14, 9, X.iceL);
      g.line(8, 3, 8, 8, X.ice).line(5, 4, 11, 7, X.ice).line(11, 4, 5, 7, X.ice);
    },
    parfaitGlass(g) { // パフェグラス
      g.poly([[3, 2], [13, 2], [10, 10], [6, 10]], C.glass).rect(7, 10, 9, 13, C.glassD).rect(4, 14, 12, 15, C.glassD);
      g.poly([[4, 3], [12, 3], [11, 6], [5, 6]], C.goldL).tint(10, 2, 13, 10, C.glassD, C.glass);
    },
    roaster(g) { // 焙煎機
      g.ellipse(8, 8, 6.5, 5.5, C.copper).rect(1, 8, 15, 12, C.copper).tint(10, 6, 15, 13, C.copperD, C.copper);
      g.ellipse(8, 8, 3, 2.2, X.cacaoD).rect(2, 13, 14, 15, C.ironD).rect(6, 0, 9, 3, C.grayL);
    },
    chocoPot(g) { // チョコ鍋
      g.ellipse(8, 10, 7, 5, C.ironL).rect(1, 7, 15, 10, C.ironL).ellipse(8, 7, 6.5, 2, X.choco).tint(10, 8, 15, 15, C.iron, C.ironL);
      g.line(10, 7, 14, 1, C.woodL).px1(6, 7, X.chocoL);
    },
    coater(g) { // コーティング機
      g.rect(1, 1, 14, 5, C.iron).rect(3, 5, 12, 9, X.choco).rect(4, 6, 4, 11, X.chocoL).rect(8, 6, 8, 12, X.chocoL).rect(11, 6, 11, 10, X.chocoL);
      g.rect(1, 12, 14, 15, C.belt).rect(1, 13, 14, 13, C.beltL);
    },
    temper(g) { // テンパリング台
      g.rect(1, 9, 14, 15, C.paper).rect(1, 9, 14, 10, C.paperD).ellipse(7, 8, 4.5, 2, X.choco).ellipse(6, 7, 2, 1, X.chocoL);
      g.poly([[11, 2], [14, 2], [12, 8], [10, 8]], C.ironL);
    },
    goldLeaf(g) { // 金箔
      g.poly([[2, 3], [13, 1], [14, 12], [3, 14]], C.gold).poly([[2, 3], [13, 1], [8, 7]], C.goldL).tint(9, 6, 14, 14, C.goldD, C.gold);
      g.px1(5, 5, C.sugarL).px1(11, 10, C.sugarL);
    },
    nutCracker(g) { // ナッツ割り
      g.rect(2, 2, 4, 13, C.ironL).rect(11, 2, 13, 13, C.ironL).rect(2, 12, 13, 14, C.iron).ellipse(8, 8, 3, 3, X.nut);
      g.px1(7, 7, X.nutL).px1(8, 9, X.nutD);
    },
    mold(g) { // チョコの型
      g.rect(1, 3, 14, 13, C.pinkD).rect(2, 4, 13, 12, C.pink);
      for (const x of [3, 9]) for (const y of [5, 9]) g.rect(x, y, x + 3, y + 2, X.choco);
    },
    cooling(g) { // 冷やし固め
      g.rect(1, 2, 14, 14, C.ironL).rect(2, 3, 13, 13, X.iceL).rect(3, 6, 12, 10, X.choco).rect(3, 6, 12, 6, X.chocoL);
      g.px1(4, 4, X.snow).px1(11, 12, X.snow);
    },
  });
}
