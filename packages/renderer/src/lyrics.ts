import type { Song, createTimeline } from '../../core/dist/index.js';
import { resolveStyle, type RendererOptions, type Preferences } from './styles.ts';

export interface RenderedSpan {
  readonly node: HTMLSpanElement;
  readonly marker: Required<Preferences>['marker'];
  readonly lineStart: number;
  readonly end: number;
  readonly segment: number;
  readonly start: number;
  readonly first: boolean;
  readonly slot: HTMLElement | undefined;
}

export function appendLyrics(
  content: HTMLElement,
  song: Song,
  voice: string | undefined,
  options: RendererOptions,
  timeline: ReturnType<typeof createTimeline>,
  paged: boolean,
) {
  const styles = new Map(song.styles.map((style) => [style.id, style]));
  const labels = new Map(song.voices.map((v) => [v.id, v.label]));
  const nodes = new Map<string, RenderedSpan>();
  const lines = song.tracks.flatMap((track) => {
    if (!voice || !track.voices.includes(voice)) return [];
    const style = resolveStyle(styles.get(track.style ?? ''), options);
    return track.lines.map((line) => ({ track, line, style }));
  });
  // Validated lines always have at least one span.
  lines.sort((a, b) => a.line.spans[0]!.start - b.line.spans[0]!.start);
  for (const { track, line, style } of lines) {
    const row = document.createElement('div');
    row.style.color = style.color;
    row.style.fontFamily = style.font;
    row.style.textAlign = style.align;
    row.dataset.indicator = style.marker;
    row.dir = 'auto';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', track.voices.map((id) => labels.get(id)).join(', '));
    let slot: HTMLElement | undefined;
    // Reserve the line before measuring. The rail can disappear without shifting lyrics.
    if (
      paged &&
      options.countIn !== false &&
      line.spans.some((span) => voice && timeline.reservesCountdown(voice, span.path))
    ) {
      slot = document.createElement('div');
      slot.style.cssText = 'height:1lh;display:flex;align-items:center;pointer-events:none';
      slot.setAttribute('aria-hidden', 'true');
      content.append(slot);
    }
    for (const [index, span] of line.spans.entries()) {
      const node = document.createElement('span');
      node.textContent = span.text;
      const { lineStart, end, segment } = timeline.cueAtPath(span.path)!;
      nodes.set(span.path, {
        lineStart,
        end,
        segment,
        node,
        marker: style.marker,
        start: span.start,
        first: index === 0,
        slot,
      });
      row.append(node);
    }
    content.append(row);
  }
  return nodes;
}
