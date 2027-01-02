import type { Diagnostic, Result, Song, Span, XmlElement } from './model.ts';

const namespace = 'https://github.com/akrostichon/KaraXML';
const id = /^[A-Za-z_][A-Za-z0-9._-]*$/;
const whitespace = /[ \t\r\n]+/;
const visible = /[^ \t\r\n]/;
const tokens = (s: string) => s.split(whitespace).filter(Boolean);

interface Rule {
  required: string[];
  optional?: string[];
  children: string[];
}

const rules: Record<string, Rule> = {
  song: { required: ['version'], children: ['styles', 'voices', 'tracks'] },
  events: { required: [], children: ['clearScreen'] },
  clearScreen: { required: ['at'], optional: ['revealAt'], children: [] },
  styles: { required: [], children: ['style'] },
  style: { required: ['id'], optional: ['color', 'font', 'align', 'marker'], children: [] },
  voices: { required: [], children: ['voice'] },
  voice: { required: ['id', 'label'], children: [] },
  tracks: { required: [], children: ['track'] },
  track: { required: ['id', 'voices'], optional: ['style'], children: ['line'] },
  line: { required: [], children: ['word', 'syllable'] },
  word: { required: [], children: ['syllable'] },
  syllable: { required: ['start'], optional: ['end'], children: [] },
};

const patterns: Record<string, RegExp> = {
  id,
  style: id,
  label: visible,
  at: /^[0-9]+$/,
  revealAt: /^[0-9]+$/,
  start: /^[0-9]+$/,
  end: /^[0-9]+$/,
  color: /^#[0-9a-fA-F]{6}$/,
  font: /^(serif|sans-serif|monospace)$/,
  align: /^(start|center|end)$/,
  marker: /^(underline|highlight|none)$/,
};

class Failure extends Error {
  readonly detail: Diagnostic;
  constructor(detail: Diagnostic) {
    super(detail.code);
    this.detail = detail;
  }
}

function fail(stage: Diagnostic['stage'], code: string, path: string): never {
  throw new Failure({ stage, code, path });
}

type Paths = Map<XmlElement, string>;

function structure(node: XmlElement, path: string, paths: Paths) {
  paths.set(node, path);
  const { name, attributes, children } = node;
  const rule: Rule =
    name === 'song' && attributes.version === '0.2'
      ? {
          required: ['version'],
          optional: ['lyricFlow', 'maxLines'],
          children: ['styles', 'voices', 'tracks', 'events'],
        }
      : rules[name]!;
  if (node.namespace !== namespace) fail('structural', 'UNKNOWN_NAMESPACE', path);
  for (const key of rule.required) {
    if (!Object.hasOwn(attributes, key))
      fail('structural', 'MISSING_' + key.toUpperCase(), path + '/@' + key);
  }
  if (name === 'song' && attributes.version !== '0.1' && attributes.version !== '0.2')
    fail('structural', 'UNSUPPORTED_VERSION', '/song/@version');
  for (const [key, value] of Object.entries(attributes)) {
    const at = path + '/@' + key;
    if (!rule.required.includes(key) && !rule.optional?.includes(key))
      fail('structural', 'UNKNOWN_ATTRIBUTE', at);
    if (key === 'lyricFlow' && value !== 'scrolling' && value !== 'paged')
      fail('structural', 'INVALID_LYRIC_FLOW', at);
    if (key === 'maxLines' && !/^[0-9]+$/.test(value)) fail('structural', 'INVALID_MAX_LINES', at);
    if (key === 'voices') {
      const ids = tokens(value);
      if (!ids.length || ids.some((v) => !id.test(v))) fail('structural', 'INVALID_VOICES', at);
    } else if (patterns[key] && !patterns[key].test(value)) {
      const code = ['start', 'end', 'at', 'revealAt'].includes(key)
        ? 'INVALID_TIME'
        : name === 'style' && key !== 'id'
          ? 'INVALID_STYLE'
          : 'INVALID_' + key.toUpperCase();
      fail('structural', code, at);
    }
  }
  const counts = new Map<string, number>();
  for (const child of children) {
    const index = (counts.get(child.name) ?? 0) + 1;
    counts.set(child.name, index);
    const suffix = name === 'song' ? '' : '[' + index + ']';
    const at = path + '/' + child.name + suffix;
    if (!rule.children.includes(child.name)) fail('structural', 'UNKNOWN_ELEMENT', at);
    structure(child, at, paths);
  }
  if (name === 'song') {
    const order = children.map((c) => c.name).join(' ');
    if (!/^(styles )?voices tracks( events)?$/.test(order)) fail('structural', 'INVALID_ORDER', path);
  }
  if (rule.children.length && !children.length) fail('structural', 'MISSING_CHILD', path);
  if (name === 'syllable') {
    if (!visible.test(node.text)) fail('structural', 'EMPTY_TEXT', path);
  } else if (visible.test(node.text)) fail('structural', 'UNEXPECTED_TEXT', path);
}

// A track shares one inference chain across word and line boundaries.
function normalizeLines(item: XmlElement, paths: Paths, duration?: number) {
  let previous: Span | undefined;
  const lines = item.children.map((line) => {
    const spans: Span[] = [];
    let wordIndex = 0;
    for (const group of line.children) {
      const word = group.name === 'word' ? ++wordIndex : null;
      for (const node of word ? group.children : [group]) {
        const at = paths.get(node)!;
        const start = Number(node.attributes.start);
        const end = node.attributes.end === undefined ? null : Number(node.attributes.end);
        if (!Number.isSafeInteger(start)) fail('semantic', 'UNSAFE_TIME', at + '/@start');
        if (end !== null && !Number.isSafeInteger(end)) fail('semantic', 'UNSAFE_TIME', at + '/@end');
        if (
          (end !== null && end <= start) ||
          (duration !== undefined && (start >= duration || (end ?? duration) > duration))
        ) {
          fail('semantic', 'INVALID_INTERVAL', at);
        }
        if (previous) {
          if (previous.start >= start) fail('semantic', 'INVALID_ORDER', at + '/@start');
          if (previous.end === null) previous.end = start;
          else if (previous.end > start) fail('semantic', 'OVERLAP', at);
        }
        previous = { start, end, explicitEnd: end !== null, text: node.text, path: at, word };
        spans.push(previous);
      }
    }
    return { spans };
  });
  const last = lines.at(-1)!.spans.at(-1)!;
  last.end ??= duration ?? null;
  return lines;
}

function normalize(root: XmlElement, paths: Paths, duration?: number): Song {
  if (duration !== undefined && (!Number.isSafeInteger(duration) || duration < 0)) {
    fail('semantic', 'INVALID_DURATION', '/song');
  }
  const ids = new Map<string, string>();
  for (const [node, path] of paths) {
    const key = node.attributes.id;
    if (!key) continue;
    if (ids.has(key)) fail('semantic', 'DUPLICATE_ID', path + '/@id');
    ids.set(key, node.name);
  }

  const song: Song = {
    version: root.attributes.version === '0.2' ? '0.2' : '0.1',
    effectiveLyricFlow: 'scrolling',
    events: [],
    warnings: [],
    styles: [],
    voices: [],
    tracks: [],
  };
  const schedules = new Map<string, Span[]>();
  let assignments = 0;
  for (const section of root.children) {
    if (section.name === 'events') continue;
    for (const item of section.children) {
      const a = item.attributes;
      if (item.name === 'style') {
        song.styles.push({ ...a });
        continue;
      }
      if (item.name === 'voice') {
        song.voices.push({ id: a.id!, label: a.label! });
        schedules.set(a.id!, []);
        continue;
      }
      const path = paths.get(item)!;
      const voices = tokens(a.voices!);
      if (new Set(voices).size !== voices.length) fail('semantic', 'DUPLICATE_VOICE', path + '/@voices');
      if (voices.some((v) => !schedules.has(v))) fail('semantic', 'UNKNOWN_VOICE', path + '/@voices');
      if (a.style && ids.get(a.style) !== 'style') fail('semantic', 'UNKNOWN_STYLE', path + '/@style');

      const lines = normalizeLines(item, paths, duration);
      for (const { spans } of lines) {
        assignments += voices.length * spans.length;
        if (assignments > 100000) fail('semantic', 'MODEL_LIMIT', path);
        for (const voice of voices) schedules.get(voice)!.push(...spans);
      }
      song.tracks.push({ id: a.id!, voices, style: a.style ?? null, lines });
    }
  }
  for (const schedule of schedules.values()) {
    schedule.sort((a, b) => a.start - b.start);
    for (let i = 1; i < schedule.length; i++) {
      const before = schedule[i - 1]!;
      const current = schedule[i]!;
      if (before.start === current.start || (before.end !== null && before.end > current.start)) {
        fail('semantic', 'OVERLAP', current.path);
      }
    }
  }
  const participants = [...schedules.values()].filter((s) => s.length).length;
  const { lyricFlow, maxLines } = root.attributes;
  if (lyricFlow === 'paged' || lyricFlow === 'scrolling') song.lyricFlow = lyricFlow;
  song.effectiveLyricFlow = participants > 1 ? 'paged' : (song.lyricFlow ?? 'scrolling');
  if (song.lyricFlow === 'scrolling' && participants > 1)
    song.warnings.push({ stage: 'semantic', code: 'SCROLLING_CONFLICT', path: '/song/@lyricFlow' });
  if (maxLines !== undefined) {
    song.maxLines = Number(maxLines);
    if (!Number.isSafeInteger(song.maxLines) || song.maxLines < participants)
      fail('semantic', 'INVALID_MAX_LINES', '/song/@maxLines');
  }
  const events = root.children.find((child) => child.name === 'events');
  if (events) normalizeEvents(song, events, paths, duration);
  return song;
}

function normalizeEvents(song: Song, events: XmlElement, paths: Paths, duration?: number) {
  // The next onset can belong to any track. Walk both sorted lists once.
  const starts = song.tracks
    .flatMap((track) => track.lines.map((line) => line.spans[0]!.start))
    .sort((a, b) => a - b);
  let cursor = 0;
  for (const node of events.children) {
    const path = paths.get(node)!;
    const at = Number(node.attributes.at);
    if (!Number.isSafeInteger(at)) fail('semantic', 'UNSAFE_TIME', path + '/@at');
    if (duration !== undefined && at >= duration) fail('semantic', 'INVALID_INTERVAL', path);
    const previous = song.events.at(-1);
    if (previous && previous.at >= at)
      fail('semantic', previous.at === at ? 'DUPLICATE_CLEAR' : 'INVALID_ORDER', path);
    if (previous?.revealAt !== undefined && previous.revealAt >= at)
      fail('semantic', 'INVALID_REVEAL', paths.get(events.children[song.events.length - 1]!)! + '/@revealAt');
    if (node.attributes.revealAt === undefined) {
      song.events.push({ at });
      continue;
    }
    const revealAt = Number(node.attributes.revealAt);
    if (!Number.isSafeInteger(revealAt)) fail('semantic', 'UNSAFE_TIME', path + '/@revealAt');
    while (cursor < starts.length && starts[cursor]! < at) cursor++;
    if (revealAt < at || cursor === starts.length || revealAt > starts[cursor]!)
      fail('semantic', 'INVALID_REVEAL', path + '/@revealAt');
    song.events.push({ at, revealAt });
  }
}

/** Validate plain data without retaining or modifying the decoded tree. */
export function validate(root: XmlElement, durationMs?: number): Result<Song> {
  try {
    if (root.name !== 'song') fail('structural', 'UNKNOWN_ELEMENT', '/' + root.name);
    const paths: Paths = new Map();
    structure(root, '/song', paths);
    return { ok: true, value: normalize(root, paths, durationMs) };
  } catch (error) {
    if (error instanceof Failure) return { ok: false, error: error.detail };
    throw error;
  }
}
