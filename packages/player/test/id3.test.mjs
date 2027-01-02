import assert from 'node:assert/strict';
import test from 'node:test';
import { readId3 } from '../src/id3.ts';

// Original synthetic metadata and frame bytes by Codex for KaraXML (CC0 1.0).
function size(n, bits = 7) {
  return [3, 2, 1, 0].map((i) => (n >>> (i * bits)) & ((1 << bits) - 1));
}

function frame(id, data, version = 4, flags = 0) {
  return Buffer.concat([
    Buffer.from(id),
    Buffer.from([...size(data.length, version === 3 ? 8 : 7), 0, flags, ...data]),
  ]);
}

function tag(version, ...frames) {
  const body = Buffer.concat(frames);
  return new Blob(['ID3', Buffer.from([version, 0, 0, ...size(body.length)]), body, 'audio']);
}

test('v2.3 skips artwork and reads Latin-1 and UTF-16 with BOM', async () => {
  const mp3 = tag(
    3,
    frame('APIC', Buffer.alloc(260), 3),
    frame('TIT2', [0, 0xc9, 0]),
    frame('TPE1', [1, 0xff, 0xfe, 0x34, 0x6c]),
  );
  assert.deepEqual(await readId3(mp3), { title: 'É', artist: '水' });
});

test('v2.4 uses synchsafe sizes and preserves text literally', async () => {
  const title = '<test> 🌐'.repeat(20);
  assert.deepEqual(
    await readId3(tag(4, frame('TIT2', [3, ...Buffer.from(title)]), frame('TPE1', [2, 0, 65, 0, 0]))),
    { title, artist: 'A' },
  );
});

test('bad fields do not suppress a valid sibling', async () => {
  for (const bad of [
    frame('TIT2', [3, 255]),
    frame('TIT2', [0, 32, 0]),
    frame('TIT2', [0, 65], 4, 4),
    frame('TIT2', [8, 66]),
  ]) {
    assert.deepEqual(await readId3(tag(4, bad, frame('TPE1', [3, 65]))), { artist: 'A' });
  }
});

test('unsupported, missing, oversized or truncated tags fail safely', async () => {
  for (const mp3 of [
    new Blob(['audio']),
    tag(2, frame('TIT2', [3, 65])),
    new Blob(['ID3', Buffer.from([4, 0, 0, 127, 127, 127, 127])]),
    tag(4, frame('TIT2', [3, 65]).subarray(0, 11)),
  ]) {
    assert.deepEqual(await readId3(mp3), {});
  }
});

test('extended header lengths differ by version', async () => {
  for (const version of [3, 4]) {
    const ext = version === 3 ? [...size(6), 0, 0, 0, 0, 0, 0] : [...size(6), 1, 0];
    const body = Buffer.concat([Buffer.from(ext), frame('TIT2', [3, 65], version)]);
    const mp3 = new Blob(['ID3', Buffer.from([version, 0, 0x40, ...size(body.length)]), body]);
    assert.deepEqual(await readId3(mp3), { title: 'A' });
  }
});

test('rejects large tags before reading their body and tolerates local read errors', async () => {
  const header = new Blob(['ID3', Buffer.from([4, 0, 0, ...size(4194305)])]);
  const reads = [];
  const file = {
    size: 5000000,
    slice(start, end) {
      reads.push([start, end]);
      return header;
    },
  };
  assert.deepEqual(await readId3(file), {});
  assert.deepEqual(reads, [[0, 10]]);
  assert.deepEqual(
    await readId3({
      slice() {
        throw new Error('unavailable');
      },
    }),
    {},
  );
});
