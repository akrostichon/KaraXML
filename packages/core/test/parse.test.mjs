import { channel } from 'node:diagnostics_channel';
import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../src/index.ts';
import { decode, parse } from '../src/node.ts';
import { cases, summarize } from './corpus.mjs';

for (const sample of cases) {
  test(sample.name, () => {
    assert.deepEqual(summarize(parse(sample.xml, sample.duration)), sample.expected);
  });
}

test('decoded data can be revalidated without baking in inferred ends', () => {
  const { xml } = cases.find((sample) => sample.name === 'examples/words');
  const decoded = decode(xml);
  assert.ok(decoded.ok);
  const original = JSON.stringify(decoded.value);
  const spans = (duration) => validate(decoded.value, duration).value.tracks[0].lines[1].spans;
  assert.deepEqual(
    spans(8000).map((s) => s.word),
    [1, 1, 2],
  );
  assert.equal(spans(8000)[2].explicitEnd, false);
  assert.equal(spans(9000)[2].end, 9000);
  assert.equal(spans()[2].end, null);
  assert.equal(validate(decoded.value, 6500).error.code, 'INVALID_INTERVAL');
  assert.equal(validate(decoded.value, Infinity).error.code, 'INVALID_DURATION');
  assert.equal(JSON.stringify(decoded.value), original);
});

test('Node decoding opens no client sockets', () => {
  const sockets = channel('net.client.socket');
  let count = 0;
  const observe = () => {
    count++;
  };
  sockets.subscribe(observe);
  try {
    for (const sample of cases) parse(sample.xml, sample.duration);
    assert.equal(count, 0);
  } finally {
    sockets.unsubscribe(observe);
  }
});

test('song defaults use participating voices and retain authored preferences', () => {
  const xml = (name) => cases.find((sample) => sample.name === name).xml;
  const solo = xml('examples/line').replace('</voices>', '<voice id="unused" label="Extra"/></voices>');
  assert.equal(parse(solo).value.effectiveLyricFlow, 'scrolling');
  for (const mode of ['scrolling', 'paged']) {
    const song = parse(solo.replace('0.1"', '0.2" lyricFlow="' + mode + '"')).value;
    assert.equal(song.lyricFlow, mode);
    assert.equal(song.effectiveLyricFlow, mode);
    assert.deepEqual(song.warnings, []);
  }
  assert.equal(parse(xml('examples/shared')).value.effectiveLyricFlow, 'paged');
  const duet = parse(xml('duet warning')).value;
  assert.equal(duet.lyricFlow, 'scrolling');
  assert.equal(duet.effectiveLyricFlow, 'paged');
  assert.deepEqual(duet.warnings, [
    { stage: 'semantic', code: 'SCROLLING_CONFLICT', path: '/song/@lyricFlow' },
  ]);
  const example = parse(xml('editor example')).value;
  assert.equal(example.maxLines, 6);
  assert.deepEqual(example.events, [{ at: 10000, revealAt: 19000 }, { at: 24000 }]);
  assert.equal(example.tracks[1].lines[1].spans[0].explicitEnd, false);
});
