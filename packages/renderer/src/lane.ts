import { usesCountdown } from '../../core/dist/index.js';
import type { Song, createTimeline } from '../../core/dist/index.js';
import { createCountIn, createSongClock } from './countin.ts';
import { createHighlighting } from './highlighting.ts';
import { planScroll } from './scroll.ts';
import { measureLayout } from './layout.ts';
import { appendLyrics } from './lyrics.ts';
import type { RendererOptions } from './styles.ts';

type Timeline = ReturnType<typeof createTimeline>;
type Frame = ReturnType<Timeline['stateAt']>;
interface Context {
  durationMs: number;
  song: Song;
  options: RendererOptions;
  timeline: Timeline;
  initial: number;
  first: Frame;
  paged: boolean;
}

export function createLane(
  host: HTMLElement,
  { durationMs, song, options, timeline, initial, first, paged }: Context,
  voice: string | undefined,
  duetAccent?: string,
) {
  const accent = duetAccent ?? '#36d6ff';
  const viewport = document.createElement('div');
  viewport.style.cssText =
    'height:100%;overflow:hidden;position:relative;overflow-wrap:anywhere;white-space:pre-wrap;line-height:2;container-type:size;scroll-behavior:auto;overflow-anchor:none';
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', 'Lyrics');
  const content = document.createElement('div');
  content.style.cssText =
    'position:relative;font-size:clamp(16px,min(5cqw,7cqh),120px);padding:.5em min(2em,12cqw)';
  if (duetAccent === undefined) content.style.fontSize = 'clamp(16px,min(5cqw,8cqh),120px)';
  else {
    viewport.style.lineHeight = '1.5';
    viewport.style.containerType = 'inline-size';
  }
  if (!paged) {
    viewport.style.lineHeight = '1.5';
    viewport.style.overflow = 'clip';
    content.style.paddingBlock = '0';
  }
  content.style.setProperty('--accent', accent);
  const countIn = createCountIn(content, accent, options.countIn);
  viewport.append(content);
  const leadMs = options.countIn ? options.countIn.leadMs : undefined;
  const songClock =
    !paged && options.countIn !== false ? createSongClock(viewport, accent, leadMs) : undefined;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = matchMedia('(forced-colors: active)');
  const nodes = appendLyrics(content, song, voice, options, timeline, paged);
  const highlighting = createHighlighting(nodes.values(), contrast);
  let disposed = false;
  let sample = initial;
  let frame = first;
  let layout: ReturnType<typeof measureLayout>;
  let scroll: ReturnType<typeof planScroll>;
  const rows = [...nodes.values()].filter((span) => span.first);
  let segment: number | undefined;

  function update(ms: number, current: Frame) {
    if (disposed) return;
    sample = ms;
    frame = current;
    const cue = frame.active.find((c) => nodes.has(c.path));
    const upcoming = frame.upcoming.find((c) => nodes.has(c.path));
    const target = cue ?? upcoming;
    const span = target && nodes.get(target.path);
    const progress = cue ? (ms - cue.start) / (cue.end - cue.start) : 0;
    highlighting.update(ms, cue && span, motion.matches ? 1 : progress);
    const gap =
      !cue && span ? frame.gaps.find((g) => g.voiceId === voice && g.end === span.start) : undefined;
    const countdown = songClock && gap && usesCountdown(gap, options.countIn);

    countIn.update(ms, gap, span?.slot, span && layout.anchors.get(span), motion.matches);
    if (!paged) {
      if (segment !== frame.segment) {
        segment = frame.segment;
        for (const row of rows) {
          const visibility = row.segment === segment ? '' : 'hidden';
          row.node.parentElement!.style.visibility = visibility;
          if (row.slot) row.slot.style.visibility = visibility;
        }
      }
      const outro = scroll(ms, frame.segment, motion.matches);
      songClock?.(ms, countdown ? gap.end : outro ? durationMs : undefined, outro, motion.matches);
    }
  }

  function measure() {
    if (disposed) return;
    if (!paged) for (const row of rows) row.node.parentElement!.style.top = '';
    layout = measureLayout(viewport, content, nodes.values());
    countIn.resize(layout.em);
    if (!paged) scroll = planScroll(content, viewport.clientHeight, nodes, layout, durationMs);
  }

  const refresh = () => update(sample, frame);
  function refreshContrast() {
    highlighting.refreshContrast();
    refresh();
  }
  contrast.addEventListener('change', refreshContrast);
  motion.addEventListener('change', refresh);
  host.append(viewport);
  return {
    viewport,
    content,
    nodes,
    measure,
    update,
    dispose() {
      disposed = true;

      contrast.removeEventListener('change', refreshContrast);
      motion.removeEventListener('change', refresh);

      viewport.remove();
    },
  };
}
