import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { zip, pair, xml } from './fixture.mjs';

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome' });
try {
  const page = await browser.newPage();
  const origin = 'https://karaxml.test/';
  const requests = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url === origin) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
    const path = url.slice(origin.length);
    if (url.startsWith(origin) && /^(archive|core)\/dist\/[a-z]+\.js$/.test(path)) {
      return route.fulfill({
        contentType: 'text/javascript',
        body: readFileSync(new URL('../../' + path, import.meta.url)),
      });
    }
    requests.push(url);
    return route.abort();
  });
  await page.goto(origin);
  const archives = [
    zip(),
    zip([pair[0], ['other.mp3', 'ID3mock']]),
    zip([...pair, ['other.mp3', 'ID3mock']]),
    zip([['song.kara.xml', '<!DOCTYPE x SYSTEM "https://bad.test/"><x/>'], pair[1]]),
  ].map((data) => Array.from(data));
  const result = await page.evaluate(
    async ({ xml, archives }) => {
      const { loadArchive } = await import('./archive/dist/index.js');
      const { parse } = await import('./core/dist/browser.js');
      URL.createObjectURL = () => {
        throw new Error('Unexpected object URL');
      };
      const load = (data) => loadArchive(new Blob([new Uint8Array(data)]));
      const invalid = await Promise.allSettled(archives.slice(1).map(load));
      const { song, mp3, backgrounds } = await load(archives[0]);
      return {
        song,
        loose: parse(xml).value,
        mp3: await mp3.text(),
        size: backgrounds.size,
        invalid: invalid.map((item) => item.status),
      };
    },
    { xml, archives },
  );
  assert.ok(result.song);
  assert.deepEqual(result.song, result.loose);
  assert.equal(result.mp3, 'ID3mock');
  assert.equal(result.size, 0);
  assert.deepEqual(result.invalid, ['rejected', 'rejected', 'rejected']);
  assert.deepEqual(requests, []);
  console.log('Offline archive matches loose song after failed loads.');
} finally {
  await browser.close();
}
