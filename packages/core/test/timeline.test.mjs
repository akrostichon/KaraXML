import assert from 'node:assert/strict';
import test from 'node:test';
import { parse } from '../src/node.ts';
import { countInRemaining, createTimeline } from '../src/index.ts';

// Adapted from docs/timing.md with original synthetic voice and shared cues.
const xml = `<song xmlns="https://github.com/akrostichon/KaraXML" version="0.1">
  <voices><voice id="lead" label="Lead"/><voice id="b" label="B"/></voices>
  <tracks>
    <track id="solo" voices="lead">
      <line><word><syllable start="1000">Hel</syllable><syllable start="1250" end="1600">lo</syllable></word></line>
      <line><syllable start="6000">Here we go!</syllable></line>
    </track>
    <track id="other" voices="b"><line><syllable start="1000" end="6000">B</syllable></line></track>
    <track id="both" voices="lead b"><line><syllable start="500" end="1000">AB</syllable></line></track>
  </tracks>
</song>`;

function song(source = xml, duration) {
  const result = parse(source, duration);
  assert.ok(result.ok, JSON.stringify(result.error));
  return result.value;
}

test('every edge, shared occupancy, simultaneous tracks and independent rests', () => {
  const input = song();
  const { stateAt } = createTimeline(input, 8000);
  assert.equal(input.tracks[0].lines[1].spans[0].end, null);
  const rest = stateAt(1600);
  assert.deepEqual(rest.gaps, [{ voiceId: 'lead', start: 1600, end: 6000 }]);
  assert.deepEqual(
    rest.upcoming.map((c) => c.text),
    ['Here we go!'],
  );
  assert.equal(stateAt(1250).active.find((c) => c.trackId === 'solo').text, 'lo');
  assert.deepEqual(stateAt(1600), rest);
  assert.deepEqual(stateAt(6000).gaps, [{ voiceId: 'b', start: 6000, end: 8000 }]);
  assert.equal(stateAt(0).upcoming.length, 1);
  assert.equal(stateAt(0).gaps.length, 2);
  for (const edge of [0, 500, 1000, 1250, 1600, 6000, 8000]) {
    for (const ms of [edge - 1, edge, edge + 1]) {
      const expected =
        ms < 500
          ? []
          : ms < 1000
            ? ['AB']
            : ms < 1250
              ? ['B', 'Hel']
              : ms < 1600
                ? ['B', 'lo']
                : ms < 6000
                  ? ['B']
                  : ms < 8000
                    ? ['Here we go!']
                    : [];
      assert.deepEqual(
        stateAt(ms)
          .active.map((c) => c.text)
          .sort(),
        expected,
      );
      if (ms < 0 || ms >= 8000) assert.deepEqual(stateAt(ms).gaps, []);
    }
  }
});

test('metadata checks deferred conflicts and invalid duration', () => {
  assert.throws(() => createTimeline(song(), 6000), RangeError);
  assert.throws(() => createTimeline(song(xml.replace(' end="1000"', '')), 8000), RangeError);
});

test('absolute hour and seeded seeks with device calibration', () => {
  const input = song(xml, 3600000);
  const before = structuredClone(input);
  const { stateAt } = createTimeline(input, 3600000);
  let seed = 42;
  for (let ms = 0; ms <= 3600000; ms += 100) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    for (const t of [ms, seed % 10000]) {
      const expected = stateAt(t);
      assert.equal(
        expected.active.some((c) => c.start === 6000),
        t >= 6000 && t < 3600000,
      );
      assert.deepEqual(stateAt(t + 100, 100), expected);
      if (t >= 100) assert.deepEqual(stateAt(t - 100, -100), expected);
    }
  }
  assert.deepEqual(input, before);
});

test('count-in windows follow actual per-voice gaps, including backward seeks', () => {
  const timeline = createTimeline(song(), 8000);
  const at = (ms, options) => timeline.countInsAt(ms, options);
  assert.deepEqual(at(0), []);
  assert.deepEqual(at(2999), []);
  assert.deepEqual(at(3000), [{ voiceId: 'lead', remaining: 1 }]);
  assert.deepEqual(at(4500), [{ voiceId: 'lead', remaining: 0.5 }]);
  assert.deepEqual(at(6000), []);
  assert.deepEqual(at(4500, { leadMs: 2000 }), [{ voiceId: 'lead', remaining: 0.75 }]);
  assert.deepEqual(at(7000, { minimumMs: 1 }), []);
  assert.deepEqual(at(4500, false), []);
  for (const start of [2999, 3000, 3001]) {
    const input = song();
    input.tracks = [input.tracks[0]];
    const [first, second] = input.tracks[0].lines[0].spans;
    first.start = start;
    second.start = start + 100;
    second.end = 6000;
    const t = createTimeline(input, 8000);
    assert.equal(t.countInsAt(1).length, Number(start >= 3000));
    assert.deepEqual(t.countInsAt(start + 50, { minimumMs: 1 }), []);
  }
});

test('a countdown runs to onset without changing type in its last seconds', () => {
  const gap = { voiceId: 'a', start: 3000, end: 7000 };
  const at = (ms, options) => countInRemaining(gap, ms, options);
  assert.deepEqual(
    [3999, 4000, 5500, 6999, 7000, 5500].map((ms) => at(ms)),
    [0, 1, 0.5, 1 / 3000, 0, 0.5],
  );
  assert.equal(at(6500, { leadMs: 1000 }), 0.5);
  assert.equal(at(5500, false), 0);
});

test('a shorter playback cue cannot hide a deferred document overlap', () => {
  const overlap = xml
    .replace(' end="1000"', '')
    .replace('start="1000">Hel', 'start="4000">Hel')
    .replace('start="1250" end="1600"', 'start="4250" end="4600"')
    .replace('start="1000" end="6000"', 'start="4000" end="6000"');
  assert.throws(() => createTimeline(song(overlap), 8000), /Voice overlap/);
});
