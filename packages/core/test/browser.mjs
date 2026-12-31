import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { cases, summarize } from './corpus.mjs';
import { parse } from '../dist/node.js';

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome' });
try {
  const page = await browser.newPage();
  const origin = 'https://karaxml.test/';
  const requests = [];
  let loading = true;
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (loading && url === origin)
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
    if (loading && url.startsWith(origin) && /^[a-z]+\.js$/.test(url.slice(origin.length))) {
      const file = new URL('../dist/' + url.slice(origin.length), import.meta.url);
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(file) });
    }
    requests.push(url);
    return route.abort();
  });
  await page.goto(origin);
  await page.evaluate(async () => {
    window.adapter = await import('./browser.js');
  });
  loading = false;
  for (const sample of cases) {
    const result = await page.evaluate(({ xml, duration }) => window.adapter.parse(xml, duration), sample);
    assert.deepEqual(summarize(result), sample.expected, sample.name);
    assert.deepEqual(result, parse(sample.xml, sample.duration), sample.name);
  }
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  assert.deepEqual(requests, []);
  console.log(cases.length, 'Node/Chromium results match. No resource requests.');
} finally {
  await browser.close();
}
