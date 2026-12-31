import assert from 'node:assert/strict';
import test from 'node:test';
import { follow } from './src/sync.ts';
import { isActiveAt } from '../../packages/core/src/index.ts';

test('sample absolute seconds across gaps, rate changes and transport events', () => {
  const media = Object.assign(new EventTarget(), { currentTime: 0, paused: true, seeking: false });
  const frames = new Map();
  let id = 0;
  let shown;
  const stop = follow(
    media,
    (ms) => {
      shown = [ms, isActiveAt(1000, 2000, ms), isActiveAt(1500, 3000, ms)];
    },
    {
      requestAnimationFrame(fn) {
        frames.set(++id, fn);
        return id;
      },
      cancelAnimationFrame(key) {
        frames.delete(key);
      },
    },
  );
  function fire(name) {
    media.dispatchEvent(new Event(name));
  }
  function frame(ms) {
    assert.equal(frames.size, 1);
    media.currentTime = ms / 1000;
    const fn = frames.get(id);
    frames.delete(id);
    fn();
  }
  assert.deepEqual(shown, [0, false, false]);
  media.paused = false;
  fire('playing');
  for (const rate of [0.75, 1, 1.25]) {
    media.playbackRate = rate;
    fire('ratechange');
    for (const ms of [999, 1000, 1001, 1999, 2000, 2001, 3600000]) {
      frame(ms);
      assert.deepEqual(shown, [ms, ms >= 1000 && ms < 2000, ms >= 1500 && ms < 3000]);
    }
  }
  fire('waiting');
  fire('seeked');
  assert.equal(frames.size, 0);
  fire('playing');
  frame(3600017);
  assert.equal(shown[0], 3600017);
  media.paused = true;
  fire('pause');
  for (const ms of [1700, 2700, 0]) {
    media.currentTime = ms / 1000;
    fire('seeking');
    fire('seeked');
    assert.equal(shown[0], ms);
    assert.equal(frames.size, 0);
  }
  media.paused = false;
  fire('playing');
  stop();
  fire('playing');
  assert.equal(frames.size, 0);
});
