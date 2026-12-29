import assert from 'node:assert/strict';
import test from 'node:test';
import { companionMp3Name } from '../src/index.ts';

test('replace the complete karaoke suffix and preserve the song name', () => {
  assert.equal(companionMp3Name('song.kara.xml'), 'song.mp3');
  assert.equal(companionMp3Name('Übung 1.Live.kara.xml'), 'Übung 1.Live.mp3');
});

test('reject unrelated files and missing stems', () => {
  for (const name of ['song.xml', 'song.kar', 'song.kara.xml.bak', '.kara.xml']) {
    assert.equal(companionMp3Name(name), undefined);
  }
});
