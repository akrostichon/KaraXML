import assert from 'node:assert/strict';
import test from 'node:test';
import { linePositions, scrollTopAt } from '../src/layout.ts';

test('wrapped cues scroll at the measured width boundary in either seek direction', () => {
  const parts = linePositions(
    [
      { width: 30, top: 20, height: 12 },
      { width: 70, top: 60, height: 12 },
    ],
    { top: 10, inset: 20, lineHeight: 40 },
    false,
  );
  for (const [progress, top] of [
    [0, 0],
    [0.299, 0],
    [0.3, 30],
    [1, 30],
    [0, 0],
  ]) {
    assert.equal(scrollTopAt(parts, progress), top);
  }
});

test('a reserved countdown row stays visible even in a short viewport', () => {
  const parts = linePositions(
    [{ width: 0, top: 80, height: 12 }],
    { top: 10, inset: 20, lineHeight: 40 },
    true,
  );
  assert.deepEqual(parts, [{ end: 1, top: 16 }]);
});
