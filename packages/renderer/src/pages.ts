import type { RenderedSpan } from './lyrics.ts';

export interface PageLane {
  viewport: HTMLElement;
  content: HTMLElement;
  nodes: Map<string, RenderedSpan>;
}

interface Line {
  row: HTMLElement;
  resumed: boolean;
  slot: HTMLElement | undefined;
  start: number;
  end: number;
  rows: number;
  top: number;
  fragments: { at: number; index: number }[];
}
interface Page {
  lines: Line[];
  rows: number;
  slots: number;
}
interface Turn {
  at: number;
  pages: Page[];
  split: number;
}

function measure(lane: PageLane, height: number) {
  const segments = new Map<number, Line[]>();
  const origin = lane.content.getBoundingClientRect().top;
  // Another track can fill an explicit rest between two syllables of one
  // line. Revisit that row in playback order even when only one row fits.
  for (const span of [...lane.nodes.values()].sort((a, b) => a.start - b.start)) {
    const row = span.node.parentElement!;
    let lines = segments.get(span.segment);
    if (!lines) segments.set(span.segment, (lines = []));
    if (lines.at(-1)?.row !== row) {
      lines.push({
        row,
        slot: span.slot,
        start: span.start,
        resumed: !span.first,
        end: span.end,
        rows: Math.max(1, Math.round(row.offsetHeight / height)),
        top: span.slot?.offsetTop ?? row.offsetTop,
        fragments: [],
      });
    }
    const line = lines.at(-1)!;
    line.end = span.end;
    if (line.rows <= 1) continue;
    const rects = Array.from(span.node.getClientRects());
    const total = rects.reduce((sum, r) => sum + r.width, 0);
    let offset = 0;
    for (const rect of rects) {
      const index = Math.floor((rect.top + rect.height / 2 - origin - row.offsetTop) / height);
      line.fragments.push({ at: span.start + ((span.end - span.start) * offset) / (total || 1), index });
      offset += rect.width;
    }
  }
  return segments;
}

function empty(): Page {
  return { lines: [], rows: 0, slots: 0 };
}
const occupied = (page: Page) => page.rows + page.slots;

// Plan from the start of each clear segment once. Between joint turns the
// non-turning singer keeps the same page, panel boundary and measured anchors.
function paginate(lines: Line[][], budget: number, capacity: number) {
  const turns: Turn[] = [];
  const cursor = lines.map(() => 0);
  // A lane may have to introduce a countdown during a later independent
  // turn. Keep room for it while the neighbouring page is still singing.
  const finalSlot = lines.map((group) => group.map((line) => !!line.slot).lastIndexOf(true));
  let pages = lines.map(empty);
  let split = Math.floor(capacity / 2);
  let at = -Infinity;
  while (Number.isFinite(at) || !turns.length) {
    const fresh = pages.map((p) => !p.lines.length || p.lines.at(-1)!.end <= at);
    const joint = fresh.every(Boolean);
    pages = pages.map((p, i) => (fresh[i] ? empty() : p));
    let free = budget - pages.reduce((sum, p) => sum + p.rows, 0);
    const minimum = lines.map((group, i) =>
      cursor[i]! < group.length ? 1 + Number(finalSlot[i]! >= cursor[i]!) : 0,
    );
    const reserved = (i: number) => Math.max(occupied(pages[i]!), minimum[i]!);
    function available(i: number) {
      const other = pages.length === 2 ? reserved(1 - i) : 0;
      const limit = joint ? capacity - other : i === 0 ? split : capacity - split;
      return limit - occupied(pages[i]!);
    }
    function append(i: number, line: Line, rows: number) {
      const page = pages[i]!;
      page.lines.push(line);
      page.rows += rows;
      page.slots += Number(!!line.slot);
      cursor[i] = cursor[i]! + 1;
      free -= rows;
    }
    // Reserve one lyric row per entrance before distributing spare rows.
    for (const [i, page] of pages.entries()) {
      const line = lines[i]![cursor[i]!];
      if (!page.lines.length && line) append(i, line, 1);
    }
    for (const [i, page] of pages.entries()) {
      if (!fresh[i] || !page.lines.length) continue;
      const extra = Math.max(0, Math.min(page.lines[0]!.rows - page.rows, free, available(i)));
      page.rows += extra;
      free -= extra;
    }
    while (free > 0) {
      let next = -1;
      for (const [i, group] of lines.entries()) {
        const line = group[cursor[i]!];
        // A resumed row is no longer adjacent to its neighbours in the DOM.
        if (line?.resumed || pages[i]!.lines[0]?.resumed) continue;
        if (!fresh[i] || !line || line.rows > free || line.rows + Number(!!line.slot) > available(i))
          continue;
        if (next < 0 || line.start < lines[next]![cursor[next]!]!.start) next = i;
      }
      if (next < 0) break;
      const line = lines[next]![cursor[next]!]!;
      append(next, line, line.rows);
    }
    if (joint && pages.length === 2) {
      split = Math.max(reserved(0), Math.min(Math.floor(capacity / 2), capacity - reserved(1)));
    }
    turns.push({ at, pages, split });
    at = Math.min(...pages.map((p, i) => (cursor[i]! < lines[i]!.length ? p.lines.at(-1)!.end : Infinity)));
  }
  return turns;
}

function current<T extends { at: number }>(items: T[], ms: number) {
  let low = 0,
    high = items.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (items[mid]!.at <= ms) low = mid + 1;
    else high = mid;
  }
  return items[low - 1];
}

function visible(line: Line, show: boolean) {
  line.row.style.visibility = show ? '' : 'hidden';
  if (show) line.row.style.clipPath = '';
  if (line.slot) line.slot.style.visibility = line.row.style.visibility;
}

/** All geometry reads happen here, never in the returned frame callback. */
export function planPages(lanes: PageLane[], maxLines: number | undefined) {
  const height = parseFloat(getComputedStyle(lanes[0]!.content).lineHeight);
  const panels = lanes.length === 2 ? lanes.map((l) => l.viewport.parentElement!.parentElement!) : [];
  const stage = panels[0]?.parentElement?.clientHeight ?? lanes[0]!.viewport.clientHeight;
  const titles = panels.map((panel) => (panel.firstElementChild as HTMLElement).offsetHeight);
  const room = stage - titles.reduce((a, b) => a + b, 0);
  const capacity = Math.max(lanes.length, Math.floor(room / height));
  const measured = lanes.map((l) => measure(l, height));
  const plans = new Map<number, Turn[]>();
  for (const segment of new Set(measured.flatMap((groups) => [...groups.keys()]))) {
    plans.set(
      segment,
      paginate(
        measured.map((groups) => groups.get(segment) ?? []),
        maxLines ?? capacity,
        capacity,
      ),
    );
  }
  for (const lane of lanes) lane.content.style.paddingBottom = '100cqh';
  for (const groups of measured)
    for (const lines of groups.values())
      for (const line of lines) {
        visible(line, false);
        line.row.style.clipPath = '';
      }
  let previous: Turn | undefined;
  return (ms: number, segment: number) => {
    const turn = current(plans.get(segment) ?? [], ms);
    if (turn && panels.length && turn.split !== previous?.split) {
      const boundary = titles[0]! + turn.split * height + (room - capacity * height) / 2;
      panels[0]!.style.height = panels[1]!.style.top = boundary + 'px';
      panels[1]!.style.height = stage - boundary + 'px';
    }
    for (const [i, lane] of lanes.entries()) {
      const page = turn?.pages[i];
      const last = previous?.pages[i];
      if (page !== last) {
        for (const line of last?.lines ?? []) visible(line, false);
        for (const line of page?.lines ?? []) visible(line, true);
      }
      const line = page?.lines[0];
      if (!page || !line) continue;
      if (line.rows > page.rows) {
        const index = current(line.fragments, ms)?.index ?? 0;
        const skip = Math.min(line.rows - page.rows, Math.max(0, Math.floor(index / page.rows) * page.rows));
        line.row.style.clipPath =
          'inset(' + skip * height + 'px 0 ' + (line.rows - skip - page.rows) * height + 'px 0)';
        lane.viewport.scrollTop = line.top + skip * height;
      } else if (page !== last) lane.viewport.scrollTop = line.top;
    }
    previous = turn;
  };
}
