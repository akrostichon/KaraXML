import assert from 'node:assert/strict';
import test from 'node:test';
import { parse } from '../../core/src/node.ts';
import { createTimeline } from '../../core/src/timeline.ts';
import { convertLrc } from '../src/index.ts';

// Original synthetic examples for #64.
const source = '[00:05]<00:05>Go\n[00:20]Next';
function read(xml, duration) {
  const result = parse(xml, duration);
  assert.ok(result.ok, JSON.stringify(result.error));
  return result.value;
}
function around(sample, boundary) {
  return [-1, 0, 1].map((delta) => sample(boundary + delta));
}
test('enhanced singleton stops at 7500 even after a backward seek', () => {
  const timeline = createTimeline(read(convertLrc(source)), 30000);
  timeline.stateAt(20000);
  const active = (ms) => timeline.stateAt(ms).active.length;
  assert.deepEqual(around(active, 7500), [1, 0, 0]);
});

test('reload, rests and count-ins use the same half-open playback bounds', () => {
  const xml = convertLrc(source);
  assert.doesNotMatch(xml, / end=/);
  const input = read(xml, 30000);
  const before = structuredClone(input);
  const timeline = createTimeline(input, 30000);
  const reload = createTimeline(read(xml), 30000);
  const counts = (ms) => timeline.countInsAt(ms).length;
  assert.deepEqual(around(counts, 17000), [0, 1, 1]);
  assert.deepEqual(around(counts, 20000), [1, 0, 0]);
  assert.deepEqual(timeline.stateAt(7500).gaps, [{ voiceId: 'lead', start: 7500, end: 20000 }]);
  for (const ms of [20001, 19999, 7500, 7499, 7501, 17000, 5000]) {
    assert.deepEqual(timeline.stateAt(ms), reload.stateAt(ms));
    assert.deepEqual(timeline.countInsAt(ms), reload.countInsAt(ms));
  }
  assert.deepEqual(input, before);
});

test('nearer onset, explicit hold and multiword text', () => {
  for (const [lrc, end] of [
    ['[00:05]Go<00:06>Next', 6000],
    ['[00:05]<00:05>Go<00:15>\n[00:20]Next', 15000],
    ['[00:05]Go now\n[00:20]Next', 20000],
    ['[00:05]<00:05>Go now\n[00:20]Next', 20000],
  ]) {
    const timeline = createTimeline(read(convertLrc(lrc)), 30000);
    assert.deepEqual(
      around((ms) => timeline.stateAt(ms).active[0]?.start === 5000, end),
      [true, false, false],
    );
  }
});

test('final span uses current media duration and never counts into the outro', () => {
  const xml = convertLrc('[00:05]<00:05>Go');
  assert.doesNotMatch(xml, / end=/);
  const song = read(xml, 6000);
  for (const duration of [6000, 7500, 15000]) {
    const timeline = createTimeline(song, duration);
    assert.deepEqual(
      around((ms) => timeline.stateAt(ms).active.length, Math.min(7500, duration)),
      [1, 0, 0],
    );
    assert.deepEqual(timeline.countInsAt(duration - 1), []);
    assert.deepEqual(timeline.stateAt(duration).gaps, []);
  }
});

test('basic and enhanced one-word lines share timing in both supported versions', () => {
  for (const text of ['Go', 'Go ', ' Go ', 'Go\t']) {
    const xml = convertLrc('[00:05]' + text + '\n[00:20]Next');
    assert.equal(xml, convertLrc('[00:05]<00:05>' + text + '\n[00:20]Next'));
    for (const version of ['0.1', '0.2']) {
      const song = read(xml.replace('0.1', version));
      const timeline = createTimeline(song, 30000);
      assert.deepEqual(
        around((ms) => timeline.stateAt(ms).active[0]?.text, 7500),
        [text, undefined, undefined],
      );
    }
  }
});
