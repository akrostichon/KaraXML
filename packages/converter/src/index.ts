type Code =
  | 'INVALID_TIMESTAMP'
  | 'DUPLICATE_TIMESTAMP'
  | 'OUT_OF_ORDER'
  | 'INVALID_OFFSET'
  | 'INVALID_TEXT'
  | 'NO_LYRICS'
  | 'LIMIT';

export class LrcError extends Error {
  readonly code: Code;
  readonly line: number;

  constructor(code: Code, line: number) {
    super(`${code} at LRC line ${line}`);
    this.code = code;
    this.line = line;
  }
}

const limit = 1024 * 1024;
const encoder = new TextEncoder();

function timestamp(raw: string, line: number): number {
  const match = /^(\d+):([0-5]\d)(?:\.(\d{1,3}))?$/.exec(raw);
  if (!match) throw new LrcError('INVALID_TIMESTAMP', line);
  const ms = Number(match[1]) * 60000 + Number(match[2]) * 1000 + Number((match[3] ?? '').padEnd(3, '0'));
  if (!Number.isSafeInteger(ms)) throw new LrcError('INVALID_TIMESTAMP', line);
  return ms;
}

interface Mark {
  start: number;
  text: string;
}

function inline(text: string, start: number, line: number): Mark[] {
  const marks: Mark[] = [];
  let cursor = 0;
  for (const match of text.matchAll(/<(?=\d+:)[^<>]*/g)) {
    const stop = match.index + match[0].length;
    if (text[stop] !== '>') throw new LrcError('INVALID_TIMESTAMP', line);
    const next = timestamp(match[0].slice(1), line);
    if (next < start) throw new LrcError('OUT_OF_ORDER', line);
    // Enhanced LRC commonly repeats the line onset before the first word.
    if (next !== start) marks.push({ start, text: text.slice(cursor, match.index) });
    else if (match.index !== 0) throw new LrcError('DUPLICATE_TIMESTAMP', line);
    cursor = stop + 1;
    start = next;
  }
  marks.push({ start, text: text.slice(cursor) });
  return marks;
}

interface Event extends Mark {
  line: number;
  group: number;
}

function read(source: string): Event[] {
  if (source.length > limit || encoder.encode(source).length > limit) throw new LrcError('LIMIT', 1);
  const events: Event[] = [];
  let offset: number | undefined;
  let group = 0;
  let bytes = 0;
  const lines = source.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  for (const [index, raw] of lines.entries()) {
    const line = index + 1;
    if (!raw.trim()) continue;
    if (/^\[offset:/i.test(raw)) {
      const value = /^\[offset:\s*([+-]?\d+)\s*\]$/i.exec(raw)?.[1];
      if (offset !== undefined || !Number.isSafeInteger(Number(value))) {
        throw new LrcError('INVALID_OFFSET', line);
      }
      offset = Number(value);
      continue;
    }
    if (/^\[[a-z]+:[^\]]*\]$/i.test(raw)) continue;
    const starts: number[] = [];
    let cursor = 0;
    while (raw[cursor] === '[' && (cursor === 0 || /\d/.test(raw[cursor + 1] ?? ''))) {
      const close = raw.indexOf(']', cursor);
      if (close < 0) throw new LrcError('INVALID_TIMESTAMP', line);
      starts.push(timestamp(raw.slice(cursor + 1, close), line));
      cursor = close + 1;
    }
    const first = starts[0];
    if (first === undefined) throw new LrcError('INVALID_TIMESTAMP', line);
    const text = raw.slice(cursor);
    if (/[^\t\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(text)) {
      throw new LrcError('INVALID_TEXT', line);
    }
    const marks = inline(text, first, line);
    bytes += encoder.encode(text).length * starts.length;
    if (bytes > limit || events.length + starts.length * marks.length > 20000) {
      throw new LrcError('LIMIT', line);
    }
    for (const base of starts) {
      group++;
      for (const mark of marks) {
        const start = base + (mark.start - first);
        if (!Number.isSafeInteger(start)) throw new LrcError('INVALID_TIMESTAMP', line);
        events.push({ start, text: mark.text, group, line });
      }
    }
  }
  for (const event of events) {
    event.start += offset ?? 0;
    if (!Number.isSafeInteger(event.start) || event.start < 0) {
      throw new LrcError('INVALID_TIMESTAMP', event.line);
    }
  }
  return events.sort((a, b) => a.start - b.start);
}

/** Convert decoded LRC text to a single KaraXML 0.1 track. */
export function convertLrc(source: string): string {
  const events = read(source);
  const lines: string[] = [];
  let group = 0;
  let tags = 9; // song, voices, voice, tracks, track (including closing tags)
  for (const [i, event] of events.entries()) {
    if (events[i - 1]?.start === event.start) throw new LrcError('DUPLICATE_TIMESTAMP', event.line);
    if (!event.text) continue;
    if (!/[^ \t]/.test(event.text)) throw new LrcError('INVALID_TEXT', event.line);
    if (group !== event.group) {
      lines.push('');
      group = event.group;
      tags += 2;
    }
    tags += 2;
    if (tags > 20000) throw new LrcError('LIMIT', event.line);
    const next = events[i + 1];
    const end = next?.text === '' ? ` end="${next.start}"` : '';
    const escaped = event.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    lines[lines.length - 1] += `<syllable start="${event.start}"${end}>${escaped}</syllable>`;
  }
  if (!lines.length) throw new LrcError('NO_LYRICS', 1);
  const xml = `<song xmlns="https://github.com/akrostichon/KaraXML" version="0.1">
  <voices><voice id="lead" label="Lead"/></voices>
  <tracks>
    <track id="solo" voices="lead">
${lines.map((line) => '      <line>' + line + '</line>').join('\n')}
    </track>
  </tracks>
</song>
`;
  if (encoder.encode(xml).length > limit) throw new LrcError('LIMIT', 1);
  return xml;
}
