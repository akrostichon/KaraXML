import { follow } from './sync.js';

// Private fixture syntax only. No user-supplied paths or markup.
async function readCues(filename: string) {
  const response = await fetch(filename);
  if (!response.ok) throw new Error('Missing click XML.');
  const file = await response.blob();
  if (file.size > 4096) throw new Error('Click XML exceeds 4 KiB.');
  const source = await file.text();
  if (/<!|<\?/.test(source)) throw new Error('Unexpected XML declaration.');
  const root = new DOMParser().parseFromString(source, 'application/xml').documentElement;
  if (root.tagName !== 'song' || !root.children.length) throw new Error('Invalid click XML.');

  let previousEnd = 0;
  return Array.from(root.children, (node) => {
    const start = Number(node.getAttribute('start') || NaN);
    const end = Number(node.getAttribute('end') || NaN);
    if (
      node.tagName !== 'syllable' ||
      node.children.length ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < previousEnd ||
      end <= start
    ) {
      throw new Error('Invalid click syllable.');
    }
    previousEnd = end;
    return { start, end, text: node.textContent };
  });
}

export async function start(
  xml: string,
  mp3: string,
  active: (start: number, end: number, ms: number) => boolean,
) {
  const audio = document.querySelector('audio')!;
  const status = document.querySelector('#status')!;
  const controls = document.querySelector('fieldset')!;
  const speed = document.querySelector('select')!;
  const cue = document.querySelector('output')!;
  const time = document.querySelector('#time')!;
  let url: string | undefined;
  let stop: (() => void) | undefined;

  function dispose() {
    stop?.();
    if (url) URL.revokeObjectURL(url);
  }

  function fail(message: string) {
    dispose();
    controls.disabled = true;
    audio.controls = false;
    status.textContent = message;
  }

  try {
    // A blob stays seekable even on local servers without byte ranges.
    const [original, response] = await Promise.all([readCues(xml), fetch(mp3)]);
    if (!response.ok) throw new Error('Missing click MP3.');
    const clip = await response.blob();
    window.addEventListener('pagehide', (event) => {
      if (!event.persisted) dispose();
    });

    // canplay implies both loaded metadata and playable data.
    await new Promise<void>((resolve, reject) => {
      audio.oncanplay = () => resolve();
      audio.onerror = () => {
        const message = 'Cannot load the click MP3.';
        fail(message);
        reject(new Error(message));
      };
      url = URL.createObjectURL(clip);
      audio.src = url;
    });
    if (audio.error) return;
    const trace = new URLSearchParams(location.search).has('trace')
      ? (await import('./trace.js')).diagnostic(audio)
      : undefined;
    const cues = trace?.cues ?? original;
    stop = follow(audio, (ms, frameMs) => {
      const current = cues.find((c) => active(c.start, c.end, ms));
      const text = current?.text ?? '—';
      if (cue.value !== text) cue.value = text;
      time.textContent = ms + ' ms';
      if (frameMs !== undefined) trace?.record(frameMs, ms, current?.start ?? null);
    });
    speed.onchange = () => {
      audio.playbackRate = Number(speed.value);
    };
    document.querySelector('button')!.onclick = async () => {
      audio.currentTime = 0;
      try {
        await audio.play();
      } catch {
        status.textContent = 'Playback interrupted. Press Play to retry.';
      }
    };
    status.textContent = trace
      ? 'Ready · Visual trace only. Ignore the clicks.'
      : 'Ready · Eight clicks from 1 to 8 seconds';
    controls.disabled = false;
    audio.controls = true;
  } catch (error) {
    fail(String(error));
  }
}
