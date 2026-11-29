import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VERSION } from '../src/version.js';

test('版が書いてある', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
});
