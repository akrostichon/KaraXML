/* global document, window */
// Codex, original synthetic text for #48–50, CC0. Click source in apps/demo/README.md.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const destination = resolve(process.argv[2] ?? 'lyric-flow.mp4');
const introOnly = process.argv.includes('--intro');
const spacingOnly = process.argv.includes('--spacing');
if (introOnly && spacingOnly) throw Error('Select one focused preview.');
const duration = 25000;
// Whole 40 ms frames keep every onset aligned with its synthetic click.
const spacing = [
  [3000, 4400, 'Noch ist der Hafen still.'],
  [4400, 4880, 'Eins.'],
  [4880, 5360, 'Zwei.'],
  [5360, 5840, 'Los!'],
  [5840, 8400, 'Die Fähre zieht einen weißen Strich quer durch das dunkle Wasser.'],
  [10000, 12400, 'Im Fenster gegenüber geht das erste Licht an und der Morgen beginnt.'],
  [16400, 17600, 'Ein letzter Blick.'],
  [17600, 19000, 'Dann sind wir da.'],
];

function clickTrack(directory) {
  // A 20 ms decaying pulse per entry, as in the demo. No music or recordings.
  const pcm = Buffer.alloc(duration * 48 * 2);
  for (const [ms] of spacing) {
    for (let i = 0; i < 960; i++) {
      const t = i / 48000;
      pcm.writeInt16LE(
        Math.round(11000 * Math.sin(2 * Math.PI * 880 * t) * Math.exp(-200 * t)),
        2 * (ms * 48 + i),
      );
    }
  }
  const file = join(directory, 'clicks.pcm');
  writeFileSync(file, pcm);
  return ['-f', 's16le', '-ar', '48000', '-ac', '1', '-i', file];
}
const clicks = 'apps/demo/clicks.mp3';
const line = (start, end, text) => `<line><syllable start="${start}" end="${end}">${text}</syllable></line>`;
const phrases = [
  'One lantern',
  'Two kites',
  'Three boats',
  'Four bridges',
  'Five clouds',
  'Six bells',
  'Seven birds',
  'Eight stars',
];
const voice = '<voice id="a" label="North"/>';
const spaced = `<song xmlns="https://github.com/akrostichon/KaraXML" version="0.2">
  <voices>${voice}</voices><tracks><track id="harbor" voices="a">
  ${spacing.map(([start, end, text]) => line(start, end, text)).join('')}
  </track></tracks></song>`;
const solo = (
  mode,
  delay = 0,
) => `<song xmlns="https://github.com/akrostichon/KaraXML" version="0.2" lyricFlow="${mode}" maxLines="4">
  <voices>${voice}</voices><tracks><track id="sky" voices="a">
  ${phrases.map((text, i) => line(delay + 1000 + i * 1000, delay + 2000 + i * 1000, text)).join('')}
  </track></tracks></song>`;
const duet = `<song xmlns="https://github.com/akrostichon/KaraXML" version="0.2" maxLines="6">
  <voices>${voice}<voice id="b" label="South"/></voices>
  <tracks>
    <track id="upper" voices="a">
      ${['Red', 'Gold', 'Blue', 'Green', 'White', 'Black', 'Grey', 'Rose'].map((text, i) => line(4000 + i * 500, 4500 + i * 500, text)).join('')}
      <line><syllable start="8000">Blue </syllable><syllable start="11000" end="12000">gate</syllable></line>
      ${line(21000, 26000, 'Horizon')}
    </track>
    <track id="lower" voices="b">
      ${line(4000, 5650, 'Echo')}${line(5650, 12000, 'Sustain')}
      ${['West', 'East', 'South', 'North', 'Home'].map((text, i) => line(21000 + i * 1000, 22000 + i * 1000, text)).join('')}
    </track>
    <track id="shared" voices="a b">${line(20000, 21000, 'Together')}</track>
  </tracks>
  <events><clearScreen at="10000" revealAt="19000"/><clearScreen at="21000"/></events>
</song>`;

const html = `<!doctype html><meta charset="utf-8"><style>
body {margin:0;padding:30px 42px;background:#09121f;color:#f4f7fc;font:22px sans-serif}
header, main, footer {display:flex;align-items:center;justify-content:space-between;gap:24px}
header {height:52px;font-weight:bold;letter-spacing:1px}
time {font:26px monospace;color:#87f3de}
article {flex:1;min-width:0;background:#142236;border:1px solid #29405c;border-radius:20px;overflow:hidden}
h1 {color:#b6c8dc;font-size:21px;text-align:center;letter-spacing:2px;margin:18px 0}
section {height:480px}
main {margin:16px 0 22px}
footer {color:#c6d6e8}
b {font-size:17px;letter-spacing:2px;color:#87f3de}
</style><header>KaraXML &nbsp; / &nbsp; LYRIC FLOW<time></time></header>
<main></main><footer><b></b><span></span></footer>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome' });
const directory = mkdtempSync(join(tmpdir(), 'kara-flow-'));
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    reducedMotion: 'no-preference',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin === 'https://karaxml.test') {
      if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
      if (/^\/(core|renderer|player)\/dist\/[a-z]+\.js$/.test(pathname))
        return route.fulfill({ contentType: 'text/javascript', body: readFileSync('packages' + pathname) });
    }
    errors.push(pathname);
    return route.abort();
  });
  await page.goto('https://karaxml.test/');
  await page.evaluate(
    async ({ sources, mp3, phrases }) => {
      const { parse } = await import('/core/dist/browser.js');
      const { createRenderer } = await import('/renderer/dist/index.js');
      const { createPlayer } = await import('/player/dist/index.js');
      const songs = sources.map(({ xml, title, duration }) => {
        const result = parse(xml);
        if (!result.ok) throw Error(JSON.stringify(result.error));
        return { song: result.value, title, duration };
      });
      const main = document.querySelector('main');
      const file = await (await fetch('data:audio/mpeg;base64,' + mp3)).blob();
      // Exercise the standalone player on real MP3 metadata before capturing deterministic frames.
      for (const { song } of songs.slice(0, 2)) {
        const player = createPlayer(main, song, file);
        const audio = player.audio;
        function once(event) {
          return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(Error(event + ' timeout')), 5000);
            audio.addEventListener(
              event,
              () => {
                clearTimeout(timeout);
                resolve();
              },
              { once: true },
            );
          });
        }
        await once('loadedmetadata');
        for (const seconds of [7.2, 2.2, 0, 1.2]) {
          const done = once('seeked');
          audio.currentTime = seconds;
          await done;
          const cue = main.querySelector('[aria-current]');
          if (cue?.textContent !== phrases[Math.floor(seconds) - 1])
            throw Error('Wrong cue after seek to ' + seconds);
        }
        player.dispose();
        if (main.childElementCount) throw Error('Player leaked after song change');
      }
      const views = [];
      const scenes = { solo: songs.slice(0, 2), duet: [songs[2]], intro: [songs[3]], spacing: [songs[4]] };
      let scene;
      window.sample = (ms, change) => {
        if (change) {
          for (const view of views) view.dispose();
          views.length = 0;
          main.replaceChildren();
          scene = change;
          for (const { song, title, duration } of scenes[scene]) {
            const panel = document.createElement('article');
            const heading = document.createElement('h1');
            heading.textContent = title;
            const host = document.createElement('section');
            panel.append(heading, host);
            main.append(panel);
            views.push(createRenderer(host, song, duration, () => ms));
          }
        }
        for (const view of views) view.renderAt(ms);
        document.querySelector('time').textContent = (ms / 1000).toFixed(2) + ' s';
        if (scene === 'spacing') {
          document.querySelector('b').textContent = 'SOLO   /   SCROLLING';
          document.querySelector('footer span').textContent = 'Ein Klick pro Einsatz';
          return;
        }
        if (scene === 'intro') {
          document.querySelector('b').textContent = 'SOLO   /   INTRO';
          document.querySelector('footer span').textContent = 'First click at 5.00 s';
          return;
        }
        const solo = views.length === 2;
        document.querySelector('b').textContent = solo ? '01   /   SOLO' : '02   /   DUET';
        document.querySelector('footer span').textContent = solo
          ? 'One click per line   ·   Identical timing'
          : ms < 8000
            ? 'Watch North turn while South holds'
            : ms < 18000
              ? 'Both lanes clear at 10 s   ·   Jump to 18.4 s'
              : ms < 21000
                ? 'Late reveal at 19 s   ·   Shared entry at 20 s'
                : 'One sustained line above   ·   Five entries below';
      };
    },
    {
      sources: [
        { xml: solo('scrolling'), title: 'SCROLLING', duration: 10000 },
        { xml: solo('paged'), title: 'PAGED', duration: 10000 },
        { xml: duet, title: 'DUET   /   SIX LYRIC ROWS', duration: 27000 },
        { xml: solo('scrolling', 4000), title: 'SCROLLING   /   SOLO', duration: 14000 },
        { xml: spaced, title: 'HAFENFAHRT', duration },
      ],
      mp3: readFileSync(clicks, 'base64'),
      phrases,
    },
  );
  console.log('Both standalone players passed seek, restart positioning and replacement.');
  // Check visible rows at the same timestamps used in the review guide.
  const snapshot = (ms, scene) =>
    page.evaluate(
      async ([ms, scene]) => {
        window.sample(ms, scene);
        if (scene)
          await new Promise((resolve) =>
            window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)),
          );
        return [...document.querySelectorAll('[role=region]')].map((region) => {
          const bounds = region.getBoundingClientRect();
          const visible = (node) => {
            const rect = node.getBoundingClientRect();
            return (
              node.checkVisibility({ visibilityProperty: true }) &&
              rect.bottom > bounds.top &&
              rect.top < bounds.bottom
            );
          };
          return {
            rows: [...region.querySelectorAll('[role=group]')]
              .filter(visible)
              .map((node) => node.textContent),
            current: [...region.querySelectorAll('[aria-current]')]
              .filter(visible)
              .map((node) => node.textContent),
            signals: [...region.querySelectorAll('[data-count-in],[data-entry]')].filter(visible).length,
          };
        });
      },
      [ms, scene],
    );
  const before = await snapshot(4200, 'solo');
  assert.deepEqual(before[1].rows, phrases.slice(0, 4));
  assert.deepEqual((await snapshot(5200))[1].rows, phrases.slice(4));
  assert.deepEqual(await snapshot(4200), before);
  const sizes = (lanes) => lanes.map((lane) => lane.rows.length);
  const held = await snapshot(5900, 'duet');
  assert.deepEqual(sizes(held), [4, 2]);
  const turn = await snapshot(6100);
  assert.deepEqual(turn[1], held[1]);
  assert.deepEqual(turn[0].current, ['White']);
  for (const ms of [10000, 11000, 18999]) {
    for (const lane of await snapshot(ms)) assert.deepEqual(lane, { rows: [], current: [], signals: 0 });
  }
  for (const lane of await snapshot(19000)) {
    assert.deepEqual(lane.rows, ['Together']);
    assert.equal(lane.signals, 1);
  }
  assert.deepEqual(sizes(await snapshot(21200)), [1, 5]);
  assert.deepEqual(await snapshot(5900), held);
  console.log('Page turns, blank interval, late reveal and asymmetric row checks passed.');
  const intro = await snapshot(0, 'intro');
  assert.deepEqual(intro[0].rows, []);
  assert.equal((await snapshot(3500))[0].rows[0], phrases[0]);
  assert.deepEqual((await snapshot(5000))[0].current, [phrases[0]]);
  if (spacingOnly) {
    await snapshot(0, 'spacing');
    await page.evaluate(
      ({ spacing, duration }) => {
        const viewport = document.querySelector('[role=region]').getBoundingClientRect();
        let wrapped = 0;
        let previous, step;
        for (let ms = 0; ms < duration; ms += 40) {
          window.sample(ms);
          const top = document.querySelector('[role=group]').getBoundingClientRect().top;
          if (ms) {
            step ??= previous - top;
            if (step <= 0 || Math.abs(previous - top - step) > 0.02) throw Error('Speed at ' + ms);
          }
          previous = top;
          if (document.querySelector('[data-count-in]:not([hidden])')) throw Error('Scrolling rail');
          if (ms === 14000 && !document.querySelector('[data-seconds]').getClientRects().length)
            throw Error('Missing clock');
          const expected = spacing.find(([start, end]) => ms >= start && ms < end);
          const cue = document.querySelector('[aria-current]');
          if (cue?.textContent !== expected?.[2]) throw Error('Incorrect selection at ' + ms);
          if (!cue) continue;
          const rect = cue.getBoundingClientRect();
          if (ms === expected[0] && cue.getClientRects().length > 1) wrapped++;
          if (
            rect.height <= viewport.height &&
            (!cue.checkVisibility({ visibilityProperty: true }) ||
              rect.top < viewport.top - 1 ||
              rect.bottom > viewport.bottom + 1)
          ) {
            throw Error('Clipped active phrase at ' + ms + ' ms: ' + cue.textContent);
          }
        }
        if (wrapped < 2) throw Error('Expected two wrapped phrases');
      },
      { spacing, duration },
    );
    assert.deepEqual((await snapshot(23000))[0].rows, []);
    const outro = page.locator('[data-intro]');
    assert.ok(await outro.isVisible());
    assert.match(await outro.textContent(), /2Outro/);
    console.log('Spacing and selection passed for 625 frames. Outro visible at 23 s.');
  }
  let frame = 0;
  for (const [scene, from, to] of spacingOnly
    ? [['spacing', 0, duration]]
    : introOnly
      ? [['intro', 0, 14000]]
      : [
          ['solo', 0, 10000],
          ['duet', 2000, 11000],
          [null, 18400, 26400],
        ]) {
    for (let ms = from; ms < to; ms += 40) {
      await page.evaluate(([ms, scene]) => window.sample(ms, scene), [ms, ms === from ? scene : null]);
      writeFileSync(join(directory, frame++ + '.jpg'), await page.screenshot({ type: 'jpeg', quality: 94 }));
    }
  }
  assert.deepEqual(errors, []);
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-n',
      '-framerate',
      '25',
      '-i',
      join(directory, '%d.jpg'),
      ...(spacingOnly ? clickTrack(directory) : ['-i', clicks]),
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-af',
      introOnly ? 'adelay=4000:all=1,apad' : 'apad',
      '-shortest',
      '-movflags',
      '+faststart',
      destination,
    ],
    { stdio: 'inherit' },
  );
  console.log('Saved', destination);
} finally {
  await browser.close();
  rmSync(directory, { recursive: true, force: true });
}
