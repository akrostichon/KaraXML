import { opening } from './opening.mjs';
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
let timingXml;
try {
  writeFileSync(input, '[00:01]Blue <00:01.5>kite\n[00:02]\n[00:04]<b>🌙</b>' + '長'.repeat(200));
  cli('convert', input);
  cli('validate', output);
  xml = readFileSync(output, 'utf8');
  // Original synthetic import for #64.
  writeFileSync(input, '[00:05]Go <00:20>Go now');
  cli('convert', input, '--force');
  timingXml = readFileSync(output, 'utf8');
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
    const { pathname, origin } = new URL(route.request().url());
    if (origin !== 'https://karaxml.test' || route.request().method() !== 'GET') {
      errors.push('Unexpected request');
      return route.abort();
    }
    if (pathname === '/player/example.html')
      return route.fulfill({ contentType: 'text/html', body: readFileSync('example.html') });
    if (pathname === '/apps/demo/clicks.mp3')
      return route.fulfill({ contentType: 'audio/mpeg', body: readFileSync('../../apps/demo/clicks.mp3') });
    if (pathname === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><main style="width:320px;height:180px"></main>',
      });
    if (/^\/(core|renderer|player)\/dist\/[a-z0-9]+\.js$/.test(pathname))
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync('..' + pathname) });
    errors.push(pathname);
    return route.abort();
  });
  await page.goto('https://karaxml.test/player/example.html');
  await page.click('#sample');
  await page.waitForSelector('audio[controls]');
  const screen = page.locator('[data-title-screen]');
  await page
    .locator('#diagnosis')
    .filter({ hasText: /Ready.*River Lights/ })
    .waitFor({ timeout: 5000 });
  assert.equal(await screen.isVisible(), false);
  await page.locator('audio').evaluate(async (audio) => {
    await audio.play();
    audio.pause();
  });
  await screen.waitFor({ state: 'visible', timeout: 5000 });
  await page
    .locator('#diagnosis')
    .filter({ hasText: /Title visible/ })
    .waitFor({ timeout: 5000 });
  assert.equal(await screen.innerText().then((text) => text.replace(/\s+/g, ' ')), 'River Lights Blue Sky');
  await page.locator('audio').evaluate((audio) => {
    audio.currentTime = 3.1;
  });
  await screen.waitFor({ state: 'hidden', timeout: 5000 });
  await page.locator('audio').evaluate((audio) => {
    audio.currentTime = 1;
  });
  await screen.waitFor({ state: 'visible', timeout: 5000 });
  await page.uncheck('#titles');
  await page.click('#sample');
  await page.waitForSelector('audio[controls]');
  await page.locator('audio').evaluate((audio) => audio.play());
  assert.equal(await screen.count(), 0);
  await page.click('button[type=button]');
  await page.goto('https://karaxml.test/');
  await page.evaluate(opening);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(opening);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(async (source) => {
    const { parse } = await import('/core/dist/browser.js');
    const { createRenderer } = await import('/renderer/dist/index.js');
    const box = document.querySelector('main');
    const renderer = createRenderer(box, parse(source).value, 30000, () => 0);
    for (const ms of [7499, 7500, 7501, 19999, 20000, 20001, 25000, 7500, 7499]) {
      renderer.renderAt(ms);
      const expected = ms < 7500 ? 'Go ' : ms >= 20000 ? 'Go now' : undefined;
      if (box.querySelector('[aria-current]')?.textContent !== expected) throw Error('Imported cue at ' + ms);
    }
    renderer.dispose();
  }, timingXml);
  const baseline = await listeners('document');
  const fonts = await listeners('document.fonts');
  await page.evaluate(
    async (source) => {
      const { parse } = await import('/core/dist/browser.js');
      const { createRenderer } = await import('/renderer/dist/index.js');
      const box = document.createElement('div');
      document.body.append(box);
      for (const width of [1280, 1920, 3840]) {
        box.style.cssText = 'width:' + width + 'px;height:' + (width * 9) / 16 + 'px';
        // Original synthetic solo with a wrapped line, uneven rests and an instrumental tail.
        const solo =
          source.slice(0, source.indexOf('<tracks>')).replace('paged', 'scrolling') +
          '<tracks><track id="test" voices="a">' +
          [
            [1000, 1500, 'A'],
            [1500, 2000, 'B'],
            [3500, 5500, 'A long line with a second row and several more words'],
            [9500, 11000, 'C'],
          ]
            .map(
              ([start, end, text]) =>
                '<line><syllable start="' + start + '" end="' + end + '">' + text + '</syllable></line>',
            )
            .join('') +
          '</track></tracks></song>';
        const scroll = createRenderer(box, parse(solo).value, 16000, () => 0);
        const lines = [...box.querySelectorAll('[role=group]')];
        const gap = (i) => lines[i].offsetTop - lines[i - 1].offsetTop - lines[i - 1].offsetHeight;
        if (!(gap(1) < gap(2) && gap(2) < gap(3))) throw Error('Spacing order at ' + width);
        const viewport = box.getBoundingClientRect();
        for (const ms of [3500, 4100, 5499, 9500, 10999, 14000, 16000, 5499]) {
          scroll.renderAt(ms);
          const active = box.querySelector('[aria-current]');
          if (ms < 11000) {
            const rect = active.parentElement.getBoundingClientRect();
            if (rect.top < viewport.top - 1 || rect.bottom > viewport.bottom + 1)
              throw Error('Clipped line at ' + width + ' and ' + ms);
          } else if (lines.at(-1).getBoundingClientRect().bottom > viewport.top + 1)
            throw Error('Stale outro lyrics');
          const seconds = box.querySelector('[data-seconds]');
          if (
            Boolean(seconds.getClientRects().length) !== (ms === 14000) ||
            (ms === 14000 && seconds.textContent !== '2')
          )
            throw Error('Outro seek ' + ms);
        }
        scroll.dispose();
        for (const xml of [
          source,
          source.replace('voices="a b"', 'voices="a"').replace('paged', 'scrolling'),
        ]) {
          const player = createRenderer(box, parse(xml).value, 30000, () => 0);
          const rows = () =>
            [...box.querySelectorAll('[role=group]')]
              .filter((row) => getComputedStyle(row).visibility === 'visible')
              .map((row) => row.textContent);
          for (const ms of [9999, 10000, 11000, 18999, 19000, 19999, 20000, 24000, 9999, 10000, 0]) {
            player.renderAt(ms);
            const expected = ms < 10000 ? 'Blue gate' : ms < 19000 ? '' : ms < 24000 ? 'Open' : 'Home';
            if ([...new Set(rows())].join('|') !== expected)
              throw Error('Clear visibility ' + ms + ' ' + rows());
            if (ms === 19000) {
              const bar = box.querySelector('[data-count-in]');
              if (
                xml.includes('scrolling')
                  ? !bar.hidden || box.querySelector('[data-seconds]').textContent !== '1'
                  : bar.hidden || Math.abs(parseFloat(bar.style.transform.slice(7)) - 1 / 3) > 0.001
              )
                throw Error('Late signal');
            }
          }
          player.dispose();
        }
      }
      box.remove();
    },
    readFileSync('../../spec/0.2/examples/round-trip.kara.xml', 'utf8'),
  );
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
      for (const ms of [999, 1000, 1250, 1500, 2000, 4000, 6499, 6500, 6501, 9999, 10000, 1000]) {
        view.renderAt(ms);
        const cue = host.querySelector('[aria-current]');
        if (ms >= 4000 && Boolean(cue) !== ms < 6500) throw Error('Final cue at ' + ms);
        const first = host.querySelector('[role=group] span');
        const fill = (node) => node.style.getPropertyValue('--progress');
        if (fill(first) !== (ms < 1000 ? '' : ms === 1000 ? '0%' : ms === 1250 ? '50%' : '100%'))
          throw Error('Wrong fill after seek ' + ms);
        if (cue) {
          if (getComputedStyle(cue).backgroundClip !== 'text') throw Error('Missing text fill');
          const rects = Array.from(cue.getClientRects());
          const target = ms === 6499 ? rects.at(-1) : rects[0];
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
    for (const ms of [1000, 1250, 999, 1000]) {
      custom.renderAt(ms);
      const span = row.firstChild;
      if ((span.getAttribute('aria-current') === 'true') !== ms >= 1000)
        throw Error('marker=none lost semantic cue at ' + ms);
      if (span.style.textDecoration || span.style.backgroundImage || span.style.backgroundColor)
        throw Error('marker=none added a visual cue at ' + ms);
    }
    custom.dispose();
    const solo = structuredClone(song);
    solo.effectiveLyricFlow = 'paged';
    // An unused voice has an all-song gap and must not mask the singer's actual rest.
    solo.voices.unshift({ id: 'unused', label: 'Unused' });
    const rest = createRenderer(host, solo, 10000, () => 3000, { countIn: { minimumMs: 2000 } });
    const bar = host.querySelector('[data-count-in]');
    if (bar.hidden || bar.style.transform !== 'scaleX(0.5)') throw Error('Half rest');
    const entry = host.querySelector('[data-entry]');
    for (const ms of [2000, 2499, 2500, 3500, 3999, 3000]) {
      rest.renderAt(ms);
      if (
        bar.hidden ||
        !entry.hidden ||
        Math.abs(parseFloat(bar.style.transform.slice(7)) - (4000 - ms) / 2000) > 0.00001
      )
        throw Error('Long gap must count down to onset ' + ms);
    }
    if (bar.parentElement.offsetWidth > parseFloat(getComputedStyle(bar).fontSize) * 7.6)
      throw Error('Rail too wide');
    const targetLine = host.querySelectorAll('[role=group]')[1];
    const slot = bar.parentElement.parentElement;
    const rect = slot.getBoundingClientRect();
    const lineHeight = parseFloat(getComputedStyle(targetLine).lineHeight);
    const lineTop = targetLine.getBoundingClientRect().top;
    if (
      slot.nextElementSibling !== targetLine ||
      Math.abs(rect.height - lineHeight) > 1 ||
      Math.abs(rect.bottom - lineTop) > 1 ||
      rect.top < host.getBoundingClientRect().top - 1
    )
      throw Error('Countdown must occupy one line above the upcoming lyrics');
    rest.renderAt(3999);
    if (Math.abs(targetLine.getBoundingClientRect().top - lineTop) > 1) throw Error('Countdown moved lyrics');
    rest.renderAt(100);
    const before = entry.getBoundingClientRect().left;
    rest.renderAt(900);
    if (entry.hidden || !bar.hidden || entry.getBoundingClientRect().left <= before)
      throw Error('No short approach');
    rest.renderAt(1500);
    if (!entry.hidden) throw Error('Continuous cue');
    rest.renderAt(500);
    if (entry.hidden || !bar.hidden) throw Error('Short intro');
    rest.renderAt(4000);
    if (!bar.hidden || !entry.hidden) throw Error('Late indicator');
    rest.dispose();
    // Synthetic five-second intro, sampled out of order to exercise restart.
    const opening = structuredClone(song);
    opening.tracks[0].lines.splice(0, 1);
    opening.tracks[0].lines[0].spans[0].start = 5000;
    opening.tracks[0].lines[0].spans[0].text = 'Opening';
    opening.tracks[0].lines[0].spans[0].end = 6500;
    opening.tracks[0].lines[0].spans[0].explicitEnd = true;
    for (const enabled of [true, false]) {
      const view = createRenderer(host, opening, 10000, () => 0, enabled ? {} : { countIn: false });
      const dial = host.querySelector('[data-intro]');
      if (!!dial !== enabled) throw Error('Intro preference');
      const bounds = host.getBoundingClientRect();
      const topAt = (ms) => {
        view.renderAt(ms);
        if (dial && ms < 5000) {
          const rect = dial.getBoundingClientRect();
          if (
            Math.abs(rect.top + rect.height / 2 - bounds.top - bounds.height / 2) > 1 ||
            dial.querySelector('[data-seconds]').textContent !== String(Math.ceil((5000 - ms) / 1000))
          )
            throw Error('Intro position or time at ' + ms);
        }
        return host.querySelector('[role=group] span').getBoundingClientRect().top;
      };
      const start = topAt(0);
      const halfway = topAt(3500);
      if (dial && !(Number(dial.style.opacity) > 0 && Number(dial.style.opacity) < 1))
        throw Error('Intro fade');
      const onset = topAt(5000);
      if (
        start < bounds.bottom ||
        halfway >= bounds.bottom ||
        halfway <= onset ||
        onset < bounds.top ||
        topAt(3500) !== halfway ||
        topAt(0) !== start
      )
        throw Error('Intro motion');
      topAt(5000);
      if (dial?.getClientRects().length || !host.querySelector('[aria-current]'))
        throw Error('Intro handoff');
      view.dispose();
    }
    for (const length of [2999, 3000, 3001]) {
      const fixture = structuredClone(song);
      fixture.effectiveLyricFlow = 'paged';
      fixture.tracks[0].lines.splice(0, 1);
      const intro = fixture.tracks[0].lines[0].spans[0];
      intro.start = length;
      const check = createRenderer(host, fixture, 10000, () => length - 1, { countIn: { leadMs: 500 } });
      for (const ms of [length - 1, length - 1000, length - 500, length]) {
        check.renderAt(ms);
        const showEntry = length < 3000 && ms < length;
        const showBar = length >= 3000 && ms >= length - 500 && ms < length;
        if (
          host.querySelector('[data-entry]').hidden === showEntry ||
          host.querySelector('[data-count-in]').hidden === showBar
        )
          throw Error('Gap class ' + length + ' at ' + ms);
      }
      check.dispose();
    }
    const duet = structuredClone(song);
    duet.voices = [
      { id: 'a', label: 'Upper' },
      { id: 'b', label: 'Lower' },
    ];
    const track = (id, voices, intervals) => ({
      id,
      voices,
      lines: intervals.map(([start, end, text]) => ({
        spans: [{ text, start, end, explicitEnd: true, path: id + start }],
      })),
    });
    duet.tracks = [
      track(
        'a',
        ['a'],
        [
          [0, 2000, 'A'],
          [4000, 5000, 'AA'],
          [6000, 8000, 'Return'],
        ],
      ),
      track('b', ['b'], [[3000, 5000, 'B']]),
      track('both', ['a', 'b'], [[5000, 6000, 'Together']]),
    ];
    const pair = createRenderer(host, duet, 10000, () => 0);
    if (host.querySelectorAll('[data-lane]').length !== 2) throw Error('Missing duet lanes');
    if (host.textContent.split('Together').length !== 3) throw Error('Missing shared copy');
    const upperHeight = host.querySelector('[data-lane=a]').clientHeight;
    for (const [ms, expected] of [
      [5000, 'TogetherTogether'],
      [6000, 'Return'],
      [4000, 'AAB'],
      [3000, 'B'],
      [1000, 'A'],
      [5999, 'TogetherTogether'],
      [0, 'A'],
    ]) {
      pair.renderAt(ms);
      if (host.querySelector('[data-lane=a]').clientHeight !== upperHeight) throw Error('Lane jump');
      const visible = [...host.querySelectorAll('[aria-current]')].filter(
        (n) => getComputedStyle(n).visibility === 'visible',
      );
      if (visible.map((n) => n.textContent).join('') !== expected) throw Error('Duet seek ' + ms);
      if (ms === 1000 && !host.querySelector('[data-lane=b] [data-count-in]:not([hidden])'))
        throw Error('Suppressed B');
      if (ms === 4000 && visible[0].getBoundingClientRect().bottom > visible[1].getBoundingClientRect().top)
        throw Error('Overlapping voices');
    }
    pair.dispose();
    duet.tracks[0].lines[0].spans[0].start = 1000;
    const staggered = createRenderer(host, duet, 10000, () => 500);
    for (const ms of [500, 999, 1000, 1499, 1500, 2999, 3000, 500]) {
      staggered.renderAt(ms);
      const upper = host.querySelector('[data-lane=a]');
      const lower = host.querySelector('[data-lane=b]');
      const slotB = lower.querySelector('[data-count-in]').parentElement.parentElement;
      if (
        slotB.nextElementSibling !== lower.querySelector('[role=group]') ||
        slotB.getBoundingClientRect().top < lower.getBoundingClientRect().top - 1 ||
        upper.querySelector('[data-count-in]').parentElement.parentElement === slotB
      )
        throw Error('Wrong duet countdown row');
      if (
        upper.querySelector('[data-entry]').hidden !== (ms >= 1000 && ms < 2500) ||
        !upper.querySelector('[data-count-in]').hidden ||
        lower.querySelector('[data-count-in]').hidden !== ms >= 3000 ||
        !lower.querySelector('[data-entry]').hidden
      )
        throw Error('Independent gap choice ' + ms);
    }
    staggered.dispose();
    duet.voices.push({ id: 'c', label: 'C' });
    duet.tracks.push(track('c', ['c'], [[1000, 2000, 'C']]));
    try {
      createRenderer(host, duet, 10000, () => 0);
      throw Error('Missing voice limit');
    } catch (error) {
      if (!error.message.includes('at most two')) throw error;
    }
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
  // Synthetic host DOM, original converted text and demo clicks. No network media.
  await page.evaluate(
    async ({ xml, mp3 }) => {
      const { readPair, attachLyrics } = await import('/player/dist/host.js');
      const lyrics = new File([xml], 'Test.song.kara.xml');
      const bytes = Uint8Array.from(atob(mp3), (c) => c.charCodeAt(0));
      const music = new File([bytes], 'Test.song.mp3', { type: 'audio/mpeg' });
      for (const files of [
        [],
        [music],
        [lyrics],
        [lyrics, new File([], 'Other.mp3')],
        [lyrics, music, music],
      ]) {
        try {
          await readPair(files);
          throw Error('Accepted invalid pair');
        } catch (error) {
          if (!error.message.includes('companion')) throw error;
        }
      }
      for (const invalid of ['<broken>', new Uint8Array([255]), new Uint8Array(1048577)]) {
        const rejected = await readPair([music, new File([invalid], lyrics.name)]).then(
          () => false,
          () => true,
        );
        if (!rejected) throw Error('Accepted invalid XML');
      }
      const first = await readPair([music, lyrics]);
      const next = await readPair([
        new File([xml.replace('Blue', 'Gold')], 'Next.kara.xml'),
        new File([music], 'Next.mp3', { type: music.type }),
      ]);
      const audio = document.createElement('audio');
      audio.id = 'audioPlayer';
      document.body.append(audio);
      const once = (event) =>
        new Promise((resolve) => audio.addEventListener(event, resolve, { once: true }));
      for (const pair of [first, next]) {
        const start = pair === first ? 1.6 : 1.1;
        audio.src = URL.createObjectURL(pair.mp3);
        await once('loadedmetadata');
        const binding = attachLyrics(host, pair.song, audio);
        await audio.play();
        audio.pause();
        audio.currentTime = start;
        await once('seeked');
        if (host.querySelector('[aria-current]')?.textContent !== (start === 1.6 ? 'kite' : 'Gold '))
          throw Error('Seek');
        audio.currentTime = 0;
        await once('seeked');
        if (host.querySelector('[aria-current]')) throw Error('Restart');
        await audio.play();
        if (pair === first) {
          audio.currentTime = audio.duration - 0.1;
          await once('ended');
          if (pending.size || host.querySelector('[aria-current]')) throw Error('End');
          await audio.play();
        }
        binding.dispose();
        if (audio.paused || !urls.has(audio.src) || host.childElementCount || pending.size)
          throw Error('Ownership');
        audio.pause();
        URL.revokeObjectURL(audio.src);
        audio.removeAttribute('src');
        audio.load();
      }
    },
    { xml, mp3 },
  );
  assert.deepEqual(await listeners('document.getElementById("audioPlayer")'), []);
  if (process.env.KARAMEL_ROOT) {
    const root = process.env.KARAMEL_ROOT;
    const revision = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const video = execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'color=blue:s=64x64:d=2',
      '-c:v',
      'libvpx',
      '-f',
      'webm',
      'pipe:1',
    ]);
    for (const file of [
      'js/player.js',
      'js/logger.js',
      'js/byteStore.js',
      'lib/cdgraphics/cdgraphics.esm.js',
    ]) {
      await page.route('https://karaxml.test/' + file, (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: readFileSync(join(root, 'Karamel.Web/wwwroot', file)),
        }),
      );
    }
    await page.evaluate(
      async ({ mp3, video }) => {
        const player = await import('/js/player.js');
        const store = await import('/js/byteStore.js');
        const canvas = document.createElement('canvas');
        canvas.id = 'cdgCanvas';
        const movie = document.createElement('video');
        movie.id = 'videoPlayer';
        document.body.append(canvas, movie);
        const audio = document.getElementById('audioPlayer');
        const decode = (data) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        store.setBytes('mp3', decode(mp3));
        // Empty CDG packets for a transport smoke test.
        store.setBytes('cdg', new Uint8Array(24 * 300 * 3));
        const events = [];
        const callback = {
          async invokeMethodAsync(name) {
            events.push(name);
          },
        };
        player.initializePlayerWithCallback(callback);
        await audio.play();
        player.pausePlayback();
        audio.currentTime = 1;
        if (!audio.paused || player.getPlaybackPosition() !== 1) throw Error('CDG seek');
        player.restartPlayback();
        await audio.play();
        if (audio.currentTime >= 1) throw Error('CDG restart');
        audio.dispatchEvent(new Event('ended'));
        player.dispose();
        store.clearByteStore();
        const url = URL.createObjectURL(new Blob([decode(video)], { type: 'video/webm' }));
        player.initializeVideoPlayer(url, callback);
        await movie.play();
        player.pausePlayback();
        if (!movie.paused || !movie.videoWidth || !movie.classList.contains('is-visible'))
          throw Error('Video');
        movie.dispatchEvent(new Event('ended'));
        player.dispose();
        URL.revokeObjectURL(url);
        if (
          events.join() !== 'OnSongEnded,OnSongEnded' ||
          movie.classList.contains('is-visible') ||
          urls.size ||
          pending.size
        )
          throw Error('Host cleanup');
      },
      { mp3, video: video.toString('base64') },
    );
    console.log('Karamel-Web transport passed', revision);
    // Recent host checkouts expose the KaraXML lifecycle added in Karamel-Web #142.
    // Replace the file picker with synthetic pairs and serve this candidate build in memory.
    if (
      await page.evaluate(
        async () => typeof (await import('/js/player.js')).initializeKaraXmlPlayer === 'function',
      )
    ) {
      await page.route('https://karaxml.test/js/fileAccess.js', (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: 'export function getKaraXmlFiles(){return window.testPair}',
        }),
      );
      await page.route(
        /^https:\/\/karaxml\.test\/lib\/karaxml\/(player|renderer|core)\/dist\/[a-z0-9]+\.js$/,
        (route) =>
          route.fulfill({
            contentType: 'text/javascript',
            body: readFileSync('../' + new URL(route.request().url()).pathname.slice('/lib/karaxml/'.length)),
          }),
      );
      const fixture = join(root, 'tools/karaxml/Test - First');
      await page.evaluate(
        async ({ source, bytes }) => {
          const player = await import('/js/player.js');
          const panel = document.createElement('div');
          panel.id = 'karaLyrics';
          panel.style.cssText = 'width:1280px;height:720px';
          document.body.append(panel);
          const audio = document.getElementById('audioPlayer');
          const seeked = () =>
            new Promise((resolve) => audio.addEventListener('seeked', resolve, { once: true }));
          for (const flow of ['scrolling', 'paged']) {
            const song = source
              .replace('version="0.1"', 'version="0.2" maxLines="1" lyricFlow="' + flow + '"')
              .replace('</song>', '<events><clearScreen at="3000" revealAt="6000"/></events></song>');
            window.testPair = [
              new File([Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))], 'Pilot.mp3', {
                type: 'audio/mpeg',
              }),
              new File([song], 'Pilot.kara.xml'),
            ];
            if (!(await player.initializeKaraXmlPlayer('', 'Pilot.mp3', { async invokeMethodAsync() {} })))
              throw Error('Host initialization');
            player.pausePlayback();
            if (urls.size !== 1 || panel.childElementCount !== 1) throw Error('Host replacement');
            for (const [seconds, expected] of [
              [7.1, 'Back '],
              [1.1, 'One '],
              [4, null],
              [6.5, null],
            ]) {
              const ready = seeked();
              audio.currentTime = seconds;
              await ready;
              const active = panel.querySelector('[aria-current]');
              if ((active?.textContent ?? null) !== expected) throw Error('Host seek ' + seconds);
              if (
                seconds === 4 &&
                [...panel.querySelectorAll('[role=group]')].some(
                  (row) => getComputedStyle(row).visibility !== 'hidden',
                )
              )
                throw Error('Host clear');
              if (
                seconds === 6.5 &&
                panel.querySelector('[data-count-in]').hidden &&
                !panel.querySelector('[data-seconds]')?.getClientRects().length
              )
                throw Error('Host reveal');
            }
            const ready = seeked();
            player.restartPlayback();
            await ready;
            player.pausePlayback();
            if (player.getPlaybackPosition() >= 1 || panel.querySelector('[aria-current]'))
              throw Error('Host restart');
          }
          player.dispose();
          delete window.testPair;
          if (!panel.hidden || panel.childElementCount || urls.size || pending.size)
            throw Error('Host release');
          panel.remove();
        },
        {
          source: readFileSync(fixture + '.kara.xml', 'utf8'),
          bytes: readFileSync(fixture + '.mp3', 'base64'),
        },
      );
      console.log('Karamel-Web lyric flows passed', revision);
    }
  }
  assert.deepEqual(errors, []);
  console.log('CLI to DOM, layout invalidation and three local MP3 lifecycles passed.');
} finally {
  await browser.close();
}
