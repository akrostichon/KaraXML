/* global host, song, view, api, reads:writable, pending, urls */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

// Original synthetic text for #11, paired with the demo's click fixture.
const dir = mkdtempSync(join(tmpdir(), 'kara '));
const cli = (...args) => execFileSync(process.execPath, ['../cli/bin/karaxml.js', ...args]);
const input = join(dir, 'Test song.lrc');
const output = join(dir, 'Test song.kara.xml');
let xml;
try {
  writeFileSync(input, '[00:01]Blue <00:01.5>kite\n[00:02]\n[00:04]<b>🌙</b>' + '長'.repeat(200));
  cli('convert', input);
  cli('validate', output);
  xml = readFileSync(output, 'utf8');
} finally {
  rmSync(dir, { recursive: true });
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome' });
try {
  const page = await browser.newPage();
  const errors = [];
  const session = await page.context().newCDPSession(page);
  async function listeners(expression) {
    const { result } = await session.send('Runtime.evaluate', { expression });
    const { listeners } = await session.send('DOMDebugger.getEventListeners', {
      objectId: result.objectId,
      depth: 0,
    });
    return listeners.map((listener) => listener.type).sort();
  }
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><main style="width:320px;height:180px"></main>',
      });
    if (/^\/(core|renderer|player)\/dist\/[a-z]+\.js$/.test(pathname))
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync('..' + pathname) });
    errors.push(pathname);
    return route.abort();
  });
  await page.goto('https://karaxml.test/');
  const baseline = await listeners('document');
  const fonts = await listeners('document.fonts');
  await page.evaluate(async (xml) => {
    const { parse } = await import('/core/dist/browser.js');
    window.song = parse(xml).value;
    window.host = document.querySelector('main');
    window.api = await import('/player/dist/index.js');
    const { createRenderer } = await import('/renderer/dist/index.js');
    window.view = createRenderer(host, song, 10000, () => 1500);
  }, xml);
  for (const width of [1280, 1920, 3840]) {
    await page.evaluate((width) => {
      host.style.width = width + 'px';
      host.style.height = (width * 9) / 16 + 'px';
      document.fonts.dispatchEvent(new Event('loadingdone'));
      for (const ms of [999, 1000, 1250, 1500, 2000, 4000, 9999, 10000, 1000]) {
        view.renderAt(ms);
        const cue = host.querySelector('[aria-current]');
        const first = host.querySelector('[role=group] span');
        const fill = (node) => node.style.getPropertyValue('--progress');
        if (fill(first) !== (ms < 1000 ? '' : ms === 1000 ? '0%' : ms === 1250 ? '50%' : '100%'))
          throw Error('Wrong fill after seek ' + ms);
        if (cue) {
          if (getComputedStyle(cue).backgroundClip !== 'text') throw Error('Missing text fill');
          const rects = Array.from(cue.getClientRects());
          const target = ms === 9999 ? rects.at(-1) : rects[0];
          const bounds = host.getBoundingClientRect();
          if (target.top < bounds.top || target.bottom > bounds.bottom) throw Error('Scroll ' + ms);
        }
      }
    }, width);
  }
  // Wait for the renderer to refresh its 4K geometry before checking overflow.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const observer = new ResizeObserver(() => {
          observer.disconnect();
          requestAnimationFrame(() => resolve());
        });
        observer.observe(host);
        host.style.width = '320px';
        host.style.height = '180px';
      }),
  );
  for (const reduced of [false, true]) {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    assert.equal(
      await page.evaluate(() => {
        const position = (ms) => {
          view.renderAt(ms);
          return host.querySelector('[aria-current]').style.getPropertyValue('--progress');
        };
        return position(1000) === position(1250);
      }),
      reduced,
    );
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const frames = await page.evaluate(() =>
    [999, 1000, 1001, 1499, 1500, 2000, 4000, 1000].map((ms) => {
      view.renderAt(ms);
      return host.querySelector('[aria-current]')?.textContent ?? null;
    }),
  );
  assert.deepEqual(frames, [
    null,
    'Blue ',
    'Blue ',
    'Blue ',
    'kite',
    null,
    '<b>🌙</b>' + '長'.repeat(200),
    'Blue ',
  ]);
  assert.equal(await page.locator('b').count(), 0);
  assert.equal(await page.evaluate(() => host.firstChild.scrollWidth <= host.clientWidth), true);
  await page.evaluate(() => {
    window.reads = 0;
    const get = Object.getOwnPropertyDescriptor(Element.prototype, 'getClientRects').value;
    Object.defineProperty(Element.prototype, 'getClientRects', {
      value() {
        reads++;
        return get.call(this);
      },
    });
    view.renderAt();
  });
  assert.equal(await page.locator('[aria-current]').textContent(), 'kite');
  await page.evaluate(() => {
    reads = 0;
    for (let i = 0; i < 100; i++) view.renderAt(i * 50);
    if (reads) throw Error('Frame measured layout');
    host.style.width = '160px';
  });
  await page.waitForFunction(() => reads > 0);
  await page.evaluate(async () => {
    reads = 0;
    document.fonts.dispatchEvent(new Event('loadingdone'));
    if (!reads) throw Error('Font change ignored');
    view.dispose();
    reads = 0;
    document.fonts.dispatchEvent(new Event('loadingdone'));
    if (reads) throw Error('Disposed renderer measured layout');

    const styled = structuredClone(song);
    styled.styles = [{ id: 'a', color: '#abcdef', font: 'serif', align: 'end' }];
    styled.tracks[0].style = 'a';
    const { createRenderer } = await import('/renderer/dist/index.js');
    const custom = createRenderer(host, styled, 10000, () => 1000, {
      host: { font: 'monospace', align: 'center', color: 'url(https://invalid.test)' },
      user: { align: 'start', marker: 'none', font: 'inherit' },
    });
    const row = host.querySelector('[role=group]');
    if (
      row.style.color !== 'rgb(171, 205, 239)' ||
      row.style.fontFamily !== 'monospace' ||
      row.style.textAlign !== 'start' ||
      row.firstChild.style.backgroundImage
    )
      throw Error('Style precedence');
    custom.dispose();
    window.urls = new Set();
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      const url = create(blob);
      urls.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      urls.delete(url);
      revoke(url);
    };
    window.pending = new Set();
    const request = requestAnimationFrame;
    const cancel = cancelAnimationFrame;
    window.requestAnimationFrame = (fn) => {
      const id = request((time) => {
        pending.delete(id);
        fn(time);
      });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
  });
  const mp3 = readFileSync('../../apps/demo/clicks.mp3', 'base64');
  const results = await page.evaluate(async (data) => {
    const blob = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'audio/mpeg' });
    const once = (target, name) =>
      new Promise((resolve) => target.addEventListener(name, resolve, { once: true }));
    const current = () => host.querySelector('[aria-current]')?.textContent;
    const results = [];
    for (const rate of [0.75, 1, 1.25]) {
      const player = api.createPlayer(host, song, blob, { user: { marker: 'highlight' } });
      const { audio } = player;
      await once(audio, 'loadedmetadata');
      audio.currentTime = 1.6;
      await once(audio, 'seeked');
      if (!host.querySelector('[aria-current]').style.backgroundColor) throw Error('Player override');
      results.push(current());
      if (rate !== audio.playbackRate) {
        audio.playbackRate = rate;
        await once(audio, 'ratechange');
      }
      results.push(current());
      audio.currentTime = 1.1;
      await once(audio, 'seeked');
      results.push(current());
      await audio.play();
      results.push(pending.size);
      audio.pause();
      await once(audio, 'pause');
      results.push(pending.size);
      await audio.play();
      window.releasedAudio = audio;
      player.dispose();
      player.dispose();
      audio.dispatchEvent(new Event('playing'));
      document.dispatchEvent(new Event('visibilitychange'));
      results.push(pending.size, urls.size, host.childElementCount, audio.hasAttribute('src'));
    }
    return results;
  }, mp3);
  assert.deepEqual(results, Array(3).fill(['kite', 'kite', 'Blue ', 1, 0, 0, 0, 0, false]).flat());
  assert.deepEqual(await listeners('document'), baseline);
  assert.deepEqual(await listeners('document.fonts'), fonts);
  assert.deepEqual(await listeners('releasedAudio'), []);
  assert.deepEqual(errors, []);
  console.log('CLI to DOM, layout invalidation and three local MP3 lifecycles passed.');
} finally {
  await browser.close();
}
