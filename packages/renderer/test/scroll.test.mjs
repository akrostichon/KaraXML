import assert from 'node:assert/strict';
import test from 'node:test';
import { planScroll } from '../src/scroll.ts';

function sample(lines) {
  const content = { style: {} };
  const bounds = new Map(),
    anchors = new Map(),
    nodes = new Map();
  const rows = lines.map(([start, end, height = 120, segment = 0]) => {
    const style = {};
    const span = { start, end, first: true, segment, node: { parentElement: { style } } };
    bounds.set(span, { top: 0, bottom: height });
    anchors.set(span, { y: 10 });
    nodes.set(start, span);
    return style;
  });
  const paint = planScroll(content, 1000, nodes, { bounds, anchors }, 25000);
  bounds.clear();
  const at = (ms, reduced = false, segment = 0) => {
    const outro = paint(ms, segment, reduced);
    const shift = parseFloat(content.style.transform.slice(11));
    return { outro, top: rows.map((row) => parseFloat(row.top) + shift) };
  };
  return { at, anchors };
}

test('one speed through intro, packed lines, short approach, countdown, outro and seeks', () => {
  const { at, anchors } = sample([
    [3000, 3500],
    [3500, 4000],
    [5600, 8000, 240],
    [12000, 14000],
  ]);
  const initial = at(0).top;
  assert.ok(initial[0] >= 1000);
  assert.equal(initial[1] - initial[0], 120);
  assert.ok(initial[3] - initial[2] > initial[2] - initial[1]);
  assert.deepEqual(
    [...anchors.values()].map((a) => a.y),
    initial.map((y) => y + 10),
  );
  for (const ms of [2999, 3000, 3400, 4000, 5599, 5600, 7999, 9500, 11999, 12000, 14000, 21000, 0, 9500]) {
    at(ms).top.forEach((y, i) => assert.ok(Math.abs(initial[i] - y - ms * 0.18) < 0.001));
  }
  assert.equal(at(14000).outro, false);
  assert.equal(at(21000).outro, true);
  assert.equal(at(25000).outro, false);
  assert.deepEqual(at(3000, true), at(3499, true));
});

test('long holds constrain the entire song and clears isolate packing', () => {
  const { at } = sample([
    [1000, 9000, 240],
    [9000, 10000, 120, 1],
  ]);
  assert.ok(at(1000).top[0] + 240 <= 1000);
  assert.ok(at(8999).top[0] >= 0);
  assert.ok(at(9000, false, 1).top[1] < 700);
  assert.equal(at(24000).outro, false);
});

test('dense runs reserve space for all active lines at one song speed', () => {
  const { at } = sample(Array.from({ length: 24 }, (_, i) => [3000 + i * 400, 3400 + i * 400]));
  for (let i = 0; i < 24; i++) {
    assert.ok(at(3000 + i * 400).top[i] <= 880.001);
    assert.ok(at(3399 + i * 400).top[i] >= 0);
  }
});

test('oversized text exposes the beginning and the last fragment', () => {
  const { at } = sample([[4000, 10000, 2000]]);
  assert.equal(at(4000).top[0], 0);
  assert.ok(at(9999).top[0] + 2000 <= 1000);
});

test('a short intro starts below the viewport when the approach fits', () => {
  const { at } = sample([[1000, 2000]]);
  assert.ok(at(0).top[0] >= 1000);
  assert.ok(at(1000).top[0] <= 880);
});

test('outro waits for the last release across interleaved tracks', () => {
  const { at } = sample([
    [0, 11000],
    [2000, 3000],
  ]);
  assert.equal(at(10500, true).outro, false);
  assert.ok(at(10500, true).top[0] >= 0);
  assert.equal(at(11000, true).outro, true);
});
