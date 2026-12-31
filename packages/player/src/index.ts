import { createRenderer, type RendererOptions, type Song } from '../../renderer/dist/index.js';

/** Mount native controls and lyrics for one local MP3. */
export function createPlayer(host: HTMLElement, song: Song, mp3: Blob, preferences?: RendererOptions) {
  const audio = document.createElement('audio');
  const panel = document.createElement('div');
  panel.style.cssText = 'display:flex;flex-direction:column;height:100%';
  const lyrics = document.createElement('div');
  lyrics.style.cssText = 'flex:1;min-height:0';
  audio.style.width = '100%';
  audio.preload = 'auto';
  panel.append(lyrics, audio);
  host.append(panel);

  const url = URL.createObjectURL(mp3);
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const clock = () => audio.currentTime * 1000;
  let view: ReturnType<typeof createRenderer> | undefined;
  let frame: number | undefined;
  let playing = false;

  function sample() {
    view?.renderAt();
  }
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
  function release() {
    listeners.abort();
    stop();
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(url);
    view?.dispose();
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
        view = createRenderer(lyrics, song, Math.round(audio.duration * 1000), clock, preferences);
        audio.controls = true;
      } catch (error) {
        fail(String(error));
      }
    },
    { ...options, once: true },
  );
  audio.addEventListener('error', () => fail('Cannot play this local MP3.'), options);
  audio.addEventListener(
    'playing',
    () => {
      playing = true;
      tick();
    },
    options,
  );
  for (const event of ['pause', 'waiting', 'ended']) audio.addEventListener(event, freeze, options);
  for (const event of ['seeking', 'seeked', 'ratechange']) audio.addEventListener(event, tick, options);
  document.addEventListener('visibilitychange', tick, options);
  audio.src = url;

  return {
    audio,
    dispose() {
      if (!listeners.signal.aborted) release();
      panel.remove();
    },
  };
}
