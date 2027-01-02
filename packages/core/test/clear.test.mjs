import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from '../src/node.ts';
import { createTimeline } from '../src/index.ts';

const xml = readFileSync(new URL('../../../spec/0.2/examples/round-trip.kara.xml', import.meta.url), 'utf8');
const timeline = (source = xml, options) => createTimeline(parse(source).value, 30000, options);

test('global clear, late shared signal and onset tie survive arbitrary seeks', () => {
  const t = timeline();
  for (const ms of [
    0, 9999, 10000, 10001, 11000, 18999, 19000, 19001, 19999, 20000, 23999, 24000, 24001, 30000, 11000, 9999,
    0,
  ]) {
    const frame = t.stateAt(ms);
    assert.equal(frame.segment, ms < 10000 ? 0 : ms < 19000 ? -1 : ms < 24000 ? 1 : 2);
    if (ms >= 10000 && ms < 19000) {
      assert.deepEqual(frame.active, []);
      assert.deepEqual(frame.upcoming, []);
      assert.deepEqual(t.countInsAt(ms), []);
    }
    assert.deepEqual(frame, timeline().stateAt(ms + 100, 100));
  }
  assert.deepEqual(
    t.stateAt(9999).upcoming.map((c) => c.text),
    ['gate'],
  );
  assert.deepEqual(
    t.stateAt(24000).active.map((c) => c.text),
    ['Home'],
  );
  assert.deepEqual(t.stateAt(20000).upcoming, []);
  assert.deepEqual(
    t.countInsAt(19000).map((c) => c.remaining),
    [1 / 3, 1 / 3],
  );
  assert.equal(t.stateAt(19000).gaps[0].start, 12000);
});

test('automatic reveal, disabled indicators, earlier clear, outro and retiming', () => {
  const source = xml
    .replace(' revealAt="19000"', '')
    .replace('</events>', '<clearScreen at="28000"/></events>');
  for (const options of [false, {}, { leadMs: 1000 }]) {
    const t = timeline(source, options);
    const reveal = options.leadMs ? 19000 : 17000;
    for (const ms of [reveal - 1, reveal, reveal + 1])
      assert.equal(t.stateAt(ms).segment, ms < reveal ? -1 : 1);
    assert.equal(t.stateAt(28000).segment, -1);
    assert.equal(t.stateAt(29999).segment, -1);
  }
  const shifted = timeline(
    xml.replace(
      /(start|end|at|revealAt)="(\d+)"/g,
      (_, key, time) => key + '="' + (Number(time) + 100) + '"',
    ),
  );
  for (const ms of [9999, 10000, 18999, 19000, 23999, 24000])
    assert.equal(shifted.stateAt(ms + 100).segment, timeline().stateAt(ms).segment);
  assert.throws(() => createTimeline(parse(source).value, 27000), RangeError);
});
