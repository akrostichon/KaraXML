import assert from 'node:assert/strict';
import test from 'node:test';
import { isActiveAt } from '../src/index.ts';

test('adjacent cues have a single owner at the boundary', () => {
  assert.equal(isActiveAt(0, 100, 100), false);
  assert.equal(isActiveAt(100, 200, 100), true);
  assert.equal(isActiveAt(100, 200, 99), false);
  assert.equal(isActiveAt(100, 200, 199), true);
});
