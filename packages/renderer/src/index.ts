import { createTimeline, type Song } from '../../core/dist/index.js';

export type { Song };

/** The host owns transport and calls renderAt() on its own frame schedule. */
export function createRenderer(host: HTMLElement, song: Song, durationMs: number, clock: () => number) {
  const timeline = createTimeline(song, durationMs);
  const viewport = document.createElement('div');
  viewport.style.cssText =
    'height:100%;overflow:auto;position:relative;overflow-wrap:anywhere;white-space:pre-wrap;line-height:1.55';
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', 'Lyrics');
  const content = document.createElement('div');
  viewport.append(content);
  const labels = new Map(song.voices.map((v) => [v.id, v.label]));
  const nodes = new Map<string, HTMLSpanElement>();
  const lines = song.tracks.flatMap((track) => track.lines.map((line) => ({ track, line })));
  lines.sort((a, b) => a.line.spans[0]!.start - b.line.spans[0]!.start);
  for (const { track, line } of lines) {
    const row = document.createElement('div');
    row.dir = 'auto';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', track.voices.map((id) => labels.get(id)).join(', '));
    for (const span of line.spans) {
      const node = document.createElement('span');
      node.textContent = span.text;
      nodes.set(span.path, node);
      row.append(node);
    }
    content.append(row);
  }

  let disposed = false;
  let sample = clock();
  let active: HTMLSpanElement[] = [];
  const positions = new Map<HTMLSpanElement, number>();
  function renderAt(ms = clock()) {
    if (disposed) return;
    const state = timeline.stateAt(ms);
    sample = ms;
    const next = state.active.map((cue) => nodes.get(cue.path)!);
    for (const node of active) {
      if (next.includes(node)) continue;
      node.removeAttribute('aria-current');
      node.style.textDecoration = '';
      node.style.backgroundColor = '';
    }
    for (const node of next) {
      if (active.includes(node)) continue;
      node.setAttribute('aria-current', 'true');
      node.style.textDecoration = 'underline double';
      node.style.backgroundColor = 'rgba(255,195,0,.35)';
    }
    active = next;
    const target = active[0] ?? nodes.get(state.upcoming[0]?.path ?? '');
    const top = target ? positions.get(target) : Number.MAX_SAFE_INTEGER;
    if (top !== undefined && top !== lastTop) {
      viewport.scrollTop = top;
      lastTop = top;
    }
  }

  let lastTop: number | undefined;
  function measure() {
    if (disposed) return;
    const inset = viewport.clientHeight / 3;
    for (const node of nodes.values()) positions.set(node, Math.max(0, node.offsetTop - inset));
    lastTop = undefined;
    renderAt(sample);
  }

  host.append(viewport);
  const observer = new ResizeObserver(measure);
  observer.observe(viewport);
  observer.observe(content);
  document.fonts.addEventListener('loadingdone', measure);
  measure();
  return {
    renderAt,
    dispose() {
      disposed = true;
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
      viewport.remove();
    },
  };
}
