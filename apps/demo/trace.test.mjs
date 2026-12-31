import assert from 'node:assert/strict';
import test from 'node:test';
import { follow } from './src/sync.ts';
import { onsets, summarize } from './src/trace.ts';

test('nearest rank uses first frames and counts gaps separately from missing cues', () => {
  assert.equal(onsets.length, 100);
  const frames = onsets.map((start, i) => ({
    frameMs: i * 100,
    mediaMs: start + Math.floor(i / 2),
    onset: start,
  }));
  frames.splice(1, 0, { frameMs: 16, mediaMs: 515, onset: 500 });
  const result = summarize(frames, 60);
  assert.equal(result.p95Ms, 47);
  assert.equal(result.p99Ms, 49);
  assert.equal(result.droppedFrames, 494);
  assert.deepEqual(result.missing, []);
  assert.deepEqual(summarize(frames.slice(2), 60).missing, [500]);
  assert.equal(summarize([], 60).p95Ms, null);
});

test('one hour at 60 Hz stays within 1 ms per sample and 5 ms elapsed', () => {
  const clock = Object.assign(new EventTarget(), { currentTime: 0, paused: false, seeking: false });
  let next, shown, timestamp;
  const stop = follow(
    clock,
    (ms, frameMs) => {
      shown = ms;
      timestamp = frameMs;
    },
    {
      requestAnimationFrame(fn) {
        next = fn;
        return 1;
      },
      cancelAnimationFrame() {},
    },
  );
  const first = shown;
  let max = 0;
  for (let i = 1; i <= 216000; i++) {
    clock.currentTime = i / 60;
    next((i * 1000) / 60);
    max = Math.max(max, Math.abs(shown - (i * 1000) / 60));
  }
  stop();
  assert.equal(timestamp, 3600000);
  assert.ok(max <= 1);
  assert.ok(Math.abs(shown - first - 3600000) <= 5);
});
