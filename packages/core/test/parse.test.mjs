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
