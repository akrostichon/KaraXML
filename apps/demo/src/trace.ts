export const onsets = Array.from({ length: 100 }, (_, i) => 500 + i * 90);

type Frame = { frameMs: number; mediaMs: number; onset: number | null };

export function summarize(frames: Frame[], hz: number) {
  const first = new Map<number, Frame>();
  let droppedFrames = 0;
  const samples = frames.map((frame, i) => {
    const gapMs = frame.frameMs - (frames[i - 1]?.frameMs ?? frame.frameMs);
    droppedFrames += Math.max(0, Math.round((gapMs * hz) / 1000) - 1);
    if (frame.onset !== null && !first.has(frame.onset)) first.set(frame.onset, frame);
    return { ...frame, gapMs };
  });
  const errors = Array.from(first, ([start, frame]) => Math.abs(frame.mediaMs - start));
  errors.sort((a, b) => a - b);
  const rank = (p: number) => errors[Math.ceil(p * errors.length) - 1] ?? null;
  return {
    p95Ms: rank(0.95),
    p99Ms: rank(0.99),
    droppedFrames,
    missing: onsets.filter((start) => !first.has(start)),
    samples,
  };
}

export function diagnostic(audio: HTMLAudioElement) {
  const hardware = document.querySelector<HTMLInputElement>('#hardware')!;
  const refresh = document.querySelector<HTMLInputElement>('#refresh')!;
  const report = document.querySelector<HTMLPreElement>('pre')!;
  document.querySelector<HTMLElement>('#trace')!.hidden = false;
  const frames: Frame[] = [];
  let foreground = !document.hidden;
  let rate = audio.playbackRate;
  let changedRate = false;

  audio.addEventListener('seeking', () => {
    frames.length = 0;
    foreground = !document.hidden;
    changedRate = false;
    report.textContent = '';
  });
  audio.addEventListener('ended', () => {
    const hz = refresh.valueAsNumber;
    if (!refresh.checkValidity()) {
      report.textContent = 'Enter a valid refresh rate and restart.';
      return;
    }
    const result = summarize(frames, hz);
    const valid = foreground && !changedRate && hz === 60 && !result.missing.length;
    report.textContent = JSON.stringify(
      {
        hardware: hardware.value.trim() || 'unspecified',
        browser: navigator.userAgent,
        hz,
        rate,
        changedRate,
        foreground,
        meetsTargets:
          valid && result.p95Ms !== null && result.p95Ms <= 30 && result.p99Ms !== null && result.p99Ms <= 50,
        ...result,
      },
      null,
      2,
    );
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !audio.paused) foreground = false;
  });
  return {
    cues: onsets.map((start, i) => ({ start, end: start + 90, text: String(i + 1) })),
    record(frameMs: number, mediaMs: number, onset: number | null) {
      if (!frames.length) rate = audio.playbackRate;
      if (audio.playbackRate !== rate) changedRate = true;
      if (document.hidden) foreground = false;
      frames.push({ frameMs, mediaMs, onset });
    },
  };
}
