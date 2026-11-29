import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/data/items.js';
import { MACHINE_IDS } from '../src/data/machines.js';
import { ITEM_ART_KEYS, MACHINE_ART_KEYS, itemSvg, machineSvg } from '../src/art/sprites.js';

test('どの品にも絵がある', () => {
  for (const k of Object.keys(ITEMS)) {
    assert.ok(ITEM_ART_KEYS.includes(k), k);
    assert.match(itemSvg(k), /<svg/);
  }
});

test('どの機械にも絵がある', () => {
  for (const id of MACHINE_IDS) {
    assert.ok(MACHINE_ART_KEYS.includes(id), id);
    assert.match(machineSvg(id), /<rect/);
  }
});
