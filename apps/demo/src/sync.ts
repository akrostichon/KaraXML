type Clock = EventTarget & Pick<HTMLMediaElement, 'currentTime' | 'paused' | 'seeking'>;

export function follow(
  media: Clock,
  renderAt: (ms: number, frameMs?: number) => void,
  frames: Pick<Window, 'requestAnimationFrame' | 'cancelAnimationFrame'> = window,
): () => void {
  const events = new AbortController();
  let pending: number | undefined;
  let waiting = false;

  function cancel() {
    if (pending !== undefined) frames.cancelAnimationFrame(pending);
    pending = undefined;
  }

  function sample(frameMs?: number) {
    cancel();
    // Recover integer boundaries lost in the seconds round trip (e.g. 1.001).
    const ms = media.currentTime * 1000;
    renderAt(Math.floor(ms + Number.EPSILON * ms), frameMs);
    if (!media.paused && !media.seeking && !waiting) {
      pending = frames.requestAnimationFrame(sample);
    }
  }

  function update(event: Event) {
    if (event.type === 'waiting') waiting = true;
    if (event.type === 'playing') waiting = false;
    sample();
  }

  for (const name of ['playing', 'waiting', 'pause', 'seeking', 'seeked', 'ratechange', 'ended']) {
    media.addEventListener(name, update, { signal: events.signal });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => sample(), { signal: events.signal });
  }
  sample();
  return () => {
    events.abort();
    cancel();
  };
}
