import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmt } from '../src/ui/format.js';

test('大きな数は万・億で見せる', () => {
  assert.equal(fmt(12), '12');
  assert.equal(fmt(9999), '9999');
  assert.equal(fmt(12345), '1.23万');
  assert.equal(fmt(123456), '12.3万');
  assert.equal(fmt(3400000), '340万');
  assert.equal(fmt(340000000), '3.4億');
});
