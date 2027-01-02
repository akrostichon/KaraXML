import type { measureLayout } from './layout.ts';
import type { RenderedSpan } from './lyrics.ts';

interface Row {
  first: RenderedSpan;
  end: number;
  height: number;
  limit: number;
}

// Lay out the entire strip once. Only its origin moves during playback.
export function planScroll(
  content: HTMLElement,
  height: number,
  nodes: Map<string, RenderedSpan>,
  layout: ReturnType<typeof measureLayout>,
  duration: number,
) {
  const rows: Row[] = [];
  for (const span of nodes.values()) {
    if (span.first) {
      const bounds = layout.bounds.get(span)!;
      rows.push({ first: span, end: span.end, height: bounds.bottom - bounds.top, limit: Infinity });
    } else rows.at(-1)!.end = span.end;
  }

  // Leave enough travel for tall text, but keep fitting lines visible until release.
  let minimum = 0,
    maximum = Infinity;
  for (const row of rows) {
    const length = Math.max(1, row.end - row.first.start);
    if (row.height >= height) {
      minimum = Math.max(minimum, (row.height - height * 0.45) / length);
      maximum = Math.min(maximum, (row.height - height * 0.15) / length);
    } else maximum = Math.min(maximum, (height - row.height) / length);
  }
  let rate = Math.min(maximum, Math.max(minimum, height * 0.00018));

  // Increase speed only as much as a dense passage requires.
  // At each release the top must still be visible. At onset the bottom must fit.
  function fits(speed: number) {
    let edge = 0;
    let previous: number | undefined;
    for (const row of rows) {
      if (previous !== row.first.segment) edge = 0;
      previous = row.first.segment;
      const onset = speed * row.first.start;
      edge = Math.max(edge, row.height >= height ? onset : speed * row.end) + row.height;
      if (edge > onset + Math.max(height, row.height) + 1e-6) return false;
    }
    return true;
  }
  if (!fits(rate) && Number.isFinite(maximum) && fits(maximum)) {
    let low = rate,
      high = maximum;
    for (let i = 0; i < 32; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) high = mid;
      else low = mid;
    }
    rate = high;
  }

  // Reserve space backwards for dense runs, then pack forwards in reading order.
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]!,
      next = rows[i + 1];
    row.limit = rate * row.first.start + Math.max(0, height - row.height);
    if (next?.first.segment === row.first.segment) row.limit = Math.min(row.limit, next.limit - row.height);
  }
  let bottom = 0;
  let release = 0;
  let segment: number | undefined;
  const steps = new Map<number, number[]>();
  for (const row of rows) {
    const { first, end } = row;
    if (segment !== first.segment) {
      bottom = 0;
      release = first.start;
      segment = first.segment;
    }
    const onset = first.start * rate;
    const runway = row === rows[0] && first.segment === 0 && first.start > 0 ? height : 0;
    const preferred = row.height >= height ? onset : Math.max(runway, onset + height * 0.54, end * rate);
    const spaced = bottom + Math.max(0, first.start - release) * rate * 0.5;
    const top = Math.max(bottom, Math.min(row.limit, Math.max(spaced, preferred)));
    release = Math.max(release, end);
    bottom = top + row.height;
    const shift = top - layout.bounds.get(first)!.top;
    const style = first.node.parentElement!.style;
    style.position = 'relative';
    style.top = shift + 'px';
    const anchor = layout.anchors.get(first);
    if (anchor) anchor.y += shift;
    const times = steps.get(segment) ?? [];
    times.push(first.start);
    if (row.height >= height && height > 0) {
      for (let y = height * 0.65; y < rate * (end - first.start); y += height * 0.65)
        times.push(first.start + y / rate);
    }
    steps.set(segment, times);
  }

  const final = rows.at(-1);
  return (ms: number, current: number, reduced: boolean) => {
    const tail = final && current === final.first.segment && ms >= release;
    let offset = ms * rate;
    if (reduced) {
      const times = steps.get(current);
      let lo = 0,
        hi = times?.length ?? 0;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (times![mid]! <= ms) lo = mid + 1;
        else hi = mid;
      }
      const time = times?.[Math.max(0, lo - 1)] ?? 0;
      offset = tail ? bottom : time * rate;
    }
    content.style.transform = 'translateY(' + -offset + 'px)';
    return !!tail && offset >= bottom && ms < duration;
  };
}
