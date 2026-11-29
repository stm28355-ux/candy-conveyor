// 工場（ステージ）。材料・その工場で店に出る機械・大口の決まり
import { MACHINE_IDS } from './machines.js';

export const FACTORIES = {
  bake: {
    name: '焼き菓子の工場',
    short: '焼き菓子',
    items: [['wheat', 4], ['sugar', 3], ['milk', 2], ['berry', 2]],
    machines: MACHINE_IDS.slice(),
    rules: ['burnt', 'halfFruit', 'midStop', 'allWheat', 'noNear', 'noMul', 'noCount', 'fewer'],
    firstRules: ['burnt', 'halfFruit'],
  },
};

export const FACTORY_IDS = Object.keys(FACTORIES);
