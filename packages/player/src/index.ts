import { createRenderer, type RendererOptions, type Song } from '../../renderer/dist/index.js';

import { createCard } from './card.ts';
import { readId3, type SongInfo } from './id3.ts';

export interface PlayerOptions extends RendererOptions {
  titleScreen?: boolean;
  logo?: Blob;
}

function openingDuration(song: Song, preferences: PlayerOptions) {
  if (preferences.titleScreen === false) return 0;
  let first = Infinity;
  for (const track of song.tracks)
    for (const line of track.lines) first = Math.min(first, line.spans[0]!.start);
  const lead = preferences.countIn && preferences.countIn.leadMs;
  const available = first - Math.max(5000, lead || 0);
  return Number.isFinite(first) && available >= 2000 ? Math.min(5000, available) : 0;
}

/** Mount native controls and lyrics for one local MP3. */
export function createPlayer(host: HTMLElement, song: Song, mp3: Blob, preferences: PlayerOptions = {}) {
  const audio = document.createElement('audio');
  const panel = document.createElement('div');
  panel.style.cssText = 'display:flex;flex-direction:column;height:100%';
  const lyrics = document.createElement('div');
  lyrics.style.cssText = 'flex:1;min-height:0';
  audio.style.width = '100%';
  audio.preload = 'auto';
  panel.append(lyrics, audio);
  host.append(panel);

  const duration = openingDuration(song, preferences);
  const tags = duration ? readId3(mp3) : undefined;
  const url = URL.createObjectURL(mp3);
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let view: ReturnType<typeof attachLyrics> | undefined;
  function release() {
    listeners.abort();
    view?.dispose();
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(url);
  }
  function fail(message: string) {
    release();
    lyrics.setAttribute('role', 'alert');
    lyrics.textContent = message;
  }

  audio.addEventListener(
    'loadedmetadata',
    () => {
      try {
        view = bind(lyrics, song, audio, preferences, duration, tags);
        audio.controls = true;
      } catch (error) {
        fail(String(error));
      }
    },
    { ...options, once: true },
  );
  audio.addEventListener('error', () => fail('Cannot play this local MP3.'), options);
  audio.src = url;

  return {
    audio,
    metadata: tags,
    dispose() {
      if (!listeners.signal.aborted) release();
      panel.remove();
    },
  };
}

/** Bind after metadata. The host retains the audio element and its URL. */
export function attachLyrics(
  host: HTMLElement,
  song: Song,
  audio: HTMLAudioElement,
  preferences: PlayerOptions & { metadata?: SongInfo } = {},
) {
  return bind(host, song, audio, preferences, openingDuration(song, preferences), preferences.metadata);
}

function bind(
  host: HTMLElement,
  song: Song,
  audio: HTMLAudioElement,
  preferences: PlayerOptions,
  duration: number,
  tags: SongInfo | Promise<SongInfo> | undefined,
) {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const clock = () => audio.currentTime * 1000;
  const stage = duration && tags ? document.createElement('div') : undefined;
  if (stage) {
    stage.style.cssText = 'position:relative;height:100%';
    host.append(stage);
  }
  let view: ReturnType<typeof createRenderer>;
  try {
    view = createRenderer(stage ?? host, song, Math.round(audio.duration * 1000), clock, preferences);
  } catch (error) {
    stage?.remove();
    throw error;
  }
  let frame: number | undefined;
  let playing = !audio.paused && audio.readyState >= 3;

  let started = !audio.paused || audio.currentTime > 0;
  let card: ReturnType<typeof createCard> | undefined;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function sample() {
    const ms = clock();
    view.renderAt(ms);
    const remaining = duration - ms;
    card?.update(!started || remaining <= 0 ? 0 : motion.matches ? 1 : Math.min(1, remaining / 400));
  }
  function mount(metadata: SongInfo) {
    if (!stage || listeners.signal.aborted || !(metadata.title?.trim() || metadata.artist?.trim())) return;
    card = createCard(stage, metadata, preferences.logo);
    motion.addEventListener('change', sample, options);
    sample();
  }
  if (tags instanceof Promise) void tags.then(mount);
  else if (tags) mount(tags);
  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }
  function tick() {
    stop();
    sample();
    if (playing && !document.hidden && !audio.paused && !audio.seeking) frame = requestAnimationFrame(tick);
  }
  function freeze() {
    playing = false;
    tick();
  }
  audio.addEventListener(
    'playing',
    () => {
      started = true;
      playing = true;
      tick();
    },
    options,
  );
  for (const event of ['pause', 'waiting', 'ended']) audio.addEventListener(event, freeze, options);
  for (const event of ['seeking', 'seeked', 'ratechange']) audio.addEventListener(event, tick, options);
  document.addEventListener('visibilitychange', tick, options);
  tick();
  return {
    dispose() {
      listeners.abort();
      stop();
      card?.dispose();
      view.dispose();
      stage?.remove();
    },
  };
}
