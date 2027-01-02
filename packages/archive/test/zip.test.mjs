import test from 'node:test';
import assert from 'node:assert/strict';
import { zip, pair, xml } from './fixture.mjs';
import { unpack } from '../src/zip.ts';
const png = Buffer.from('89504e470d0a1a0a', 'hex');
const read = (entries) => unpack(new Blob([zip(entries)]));
test('stored and deflated entries', async () => {
  const files = await read([...pair, ['bg.png', png, 0]]);
  assert.equal(await files.get('song.kara.xml').text(), xml);
  assert.equal(await files.get('song.mp3').text(), 'ID3mock');
  assert.equal(files.get('bg.png').type, 'image/png');
});
test('reject unsafe names, aliases, active content and unsupported methods', async () => {
  for (const path of [
    '../bg.png',
    '/bg.png',
    'C:\\bg.png',
    'https://bad/bg.png',
    'x.svg',
    'song.mp3',
    'SONG.MP3',
    '%2e%2e.png',
  ]) {
    await assert.rejects(read([...pair, [path, path.endsWith('.png') ? png : 'ID3mock']]), path);
  }
  await assert.rejects(read([...pair, ['bg.png', '<svg/>']]));
  await assert.rejects(read([...pair, ['Café.png', png], ['cafe\u0301.png', png]]));
  await assert.rejects(read([pair[0], ['song.mp3', 'ID3mock', 12]]));
});
test('corruption and limits', async () => {
  const bad = zip();
  bad[30] ^= 1;
  await assert.rejects(unpack(new Blob([bad])));
  await assert.rejects(unpack(new Blob([bad.subarray(0, -1)])));
  const crc = zip([['song.mp3', 'ID3mock', 0], pair[0]]);
  crc[38] ^= 1;
  await assert.rejects(unpack(new Blob([crc])));
  await assert.rejects(read(Array(40).fill(pair[0])));
  await assert.rejects(read([pair[0], ['song.mp3', 'ID3mock', 8, 100_000_000]]));
  await assert.rejects(read([pair[0], ['song.mp3', 'ID3mock', 8, 1]]));
  await assert.rejects(read([pair[0], ['song.mp3', 'ID3' + 'a'.repeat(100000)]]));
});

test('streamed ZIP verifies the descriptor before returning files', async () => {
  const data = zip(pair, true);
  const files = await unpack(new Blob([data]));
  assert.equal(await files.get('song.kara.xml').text(), xml);
  const directory = data.readUInt32LE(data.length - 6);
  data[directory - 1] ^= 1;
  await assert.rejects(unpack(new Blob([data])));
});
