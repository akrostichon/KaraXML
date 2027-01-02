import test from 'node:test';
import assert from 'node:assert/strict';
import { planPages } from '../src/pages.ts';

function lane(intervals, height = 180) {
  const panel = {
    style: {},
    firstElementChild: { offsetHeight: 20 },
    parentElement: { clientHeight: 2 * (height + 20) },
  };
  const viewport = { clientHeight: height, parentElement: { parentElement: panel }, scrollTop: 0 };
  const content = { style: {}, getBoundingClientRect: () => ({ top: 0 }) };
  const nodes = new Map();
  let top = 0;
  const rows = intervals.map(([start, end, segment = 0, wrap = 1, countdown = false], i) => {
    const slot = countdown ? { style: {}, offsetTop: top } : undefined;
    if (slot) top += 20;
    const row = { offsetTop: top, offsetHeight: 20 * wrap, style: {} };
    const node = {
      parentElement: row,
      getClientRects: () =>
        Array.from({ length: wrap }, (_, j) => ({ top: row.offsetTop + 20 * j + 2, width: 50, height: 16 })),
    };
    nodes.set(String(i), { node, start, lineStart: start, end, segment, first: true, slot });
    top += row.offsetHeight;
    return row;
  });
  return {
    viewport,
    content,
    nodes,
    rows,
    panel,
    visible: () => rows.flatMap((row, i) => (row.style.visibility === 'hidden' ? [] : [i])),
  };
}
test.before(() => {
  globalThis.getComputedStyle = () => ({ lineHeight: '20px' });
});
test.after(() => {
  delete globalThis.getComputedStyle;
});
test('paginated duet shares six rows, turns independently, and replans across a clear', () => {
  const a = lane([...Array.from({ length: 8 }, (_, i) => [i * 100, (i + 1) * 100]), [1000, 2000, 1]]);
  const b = lane([
    [0, 500],
    [500, 1000],
    ...Array.from({ length: 5 }, (_, i) => [1000 + i * 100, 1100 + i * 100, 1]),
  ]);
  const show = planPages([a, b], 6);
  show(399, 0);
  assert.deepEqual(a.visible(), [0, 1, 2, 3, 4]);
  assert.deepEqual(b.visible(), [0]);
  show(1000, 1);
  assert.deepEqual(a.visible(), [8]);
  assert.deepEqual(b.visible(), [2, 3, 4, 5, 6]);
  show(900, -1);
  assert.deepEqual(a.visible(), []);
  assert.deepEqual(b.visible(), []);
  show(399, 0);
  assert.deepEqual(a.visible(), [0, 1, 2, 3, 4]);
});
test('4 + 2 protects a sustained lower lane and both copies of a shared lyric count', () => {
  const a = lane(Array.from({ length: 8 }, (_, i) => [i * 100, (i + 1) * 100]));
  const b = lane([
    [0, 250],
    [250, 850],
  ]);
  const show = planPages([a, b], 6);
  show(399, 0);
  assert.deepEqual(a.visible(), [0, 1, 2, 3]);
  assert.deepEqual(b.visible(), [0, 1]);
  const anchor = [b.panel.style.top, b.viewport.scrollTop];
  show(400, 0);
  assert.deepEqual(a.visible(), [4, 5, 6, 7]);
  assert.deepEqual(b.visible(), [0, 1]);
  assert.deepEqual([b.panel.style.top, b.viewport.scrollTop], anchor);
  show(399, 0);
  assert.deepEqual(a.visible(), [0, 1, 2, 3]);
});
test('automatic fit counts wrapped rows and slots separately, remeasures and seeks within overflow', () => {
  const a = lane(
    [
      [0, 400, 0, 4, true],
      [400, 600],
    ],
    60,
  );
  const show = planPages([a], 2);
  show(0, 0);
  assert.deepEqual(a.visible(), [0]);
  assert.equal(a.viewport.scrollTop, 0);
  show(350, 0);
  assert.ok(a.viewport.scrollTop >= 40);
  show(400, 0);
  assert.deepEqual(a.visible(), [1]);
  assert.equal(a.nodes.get('0').slot.style.visibility, 'hidden');
  show(0, 0);
  assert.equal(a.viewport.scrollTop, 0);
  a.viewport.clientHeight = 120;
  planPages([a], undefined)(0, 0);
  assert.deepEqual(a.visible(), [0, 1]);
  assert.equal(a.rows[0].style.clipPath, '');
});
test('a finished lane releases its budget at a safe turn', () => {
  const a = lane([
    [0, 50],
    [50, 100],
  ]);
  const b = lane(Array.from({ length: 10 }, (_, i) => [i * 100, (i + 1) * 100]));
  const show = planPages([a, b], 6);
  show(399, 0);
  assert.deepEqual(a.visible(), [0, 1]);
  assert.deepEqual(b.visible(), [0, 1, 2, 3]);
  show(400, 0);
  assert.deepEqual(a.visible(), []);
  assert.deepEqual(b.visible(), [4, 5, 6, 7, 8, 9]);
});
test('a future countdown fits even while the other lane holds a long page', () => {
  const a = lane(
    [
      [0, 100],
      [500, 600, 0, 1, true],
    ],
    60,
  );
  const b = lane(
    Array.from({ length: 5 }, (_, i) => [i * 100, (i + 1) * 100]),
    60,
  );
  const show = planPages([a, b], undefined);
  show(100, 0);
  assert.deepEqual(a.visible(), [1]);
  assert.ok(parseFloat(a.panel.style.height) >= 60);
});
test('a same-voice track can sing inside an explicit rest between syllables of one line', () => {
  const a = lane([
    [0, 100],
    [100, 200],
    [300, 400],
  ]);
  const first = a.nodes.get('0');
  a.nodes = new Map([
    ['0', first],
    ['return', { ...first, start: 200, end: 300, first: false }],
    ...Array.from(a.nodes).slice(1),
  ]);
  const show = planPages([a], 1);
  for (const [ms, row] of [
    [99, 0],
    [100, 1],
    [200, 0],
    [300, 2],
    [199, 1],
  ]) {
    show(ms, 0);
    assert.deepEqual(a.visible(), [row]);
  }
});
