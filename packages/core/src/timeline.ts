import type { Song, Span } from './model.ts';

export type Cue = Readonly<
  Span & {
    end: number;
    trackId: string;
    voiceIds: readonly string[];
    lineIndex: number;
    lineStart: number;
    segment: number;
  }
>;

export type CountInOptions = false | { minimumMs?: number; leadMs?: number };

export interface Gap {
  voiceId: string;
  start: number;
  end: number;
}

// First onset strictly after the sample, even on a backward seek.
function nextIndex(cues: { start: number }[], ms: number): number {
  let low = 0;
  let high = cues.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (cues[mid]!.start <= ms) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** Index a validated song once media metadata is available. */
export function createTimeline(song: Song, durationMs: number, indicators: CountInOptions = {}) {
  if (!Number.isSafeInteger(durationMs) || durationMs < 0) {
    throw new RangeError('Invalid media duration');
  }
  const boundaries = song.events.map(({ at, revealAt }) => {
    if (at >= durationMs) throw new RangeError('Clear outside media duration');
    return { start: at, revealAt, automatic: Infinity };
  });
  const segmentAt = (ms: number) => nextIndex(boundaries, ms);
  const documentEnds = new Map<Cue, number>();
  const byPath = new Map<string, Cue>();
  const voices = new Map<string, Cue[]>(song.voices.map(({ id }) => [id, []]));
  for (const track of song.tracks) {
    const voiceIds = Object.freeze([...track.voices]);
    const spans = track.lines.flatMap((line, lineIndex) =>
      line.spans.map((span) => ({ ...span, lineIndex, lineStart: line.spans[0]!.start })),
    );
    for (const [i, span] of spans.entries()) {
      // Recompute inferred bounds if metadata changed since validation.
      const end = span.explicitEnd ? span.end : (spans[i + 1]?.start ?? durationMs);
      if (end === null || end <= span.start || end > durationMs) {
        throw new RangeError('Invalid interval at ' + span.path);
      }
      // Keep document bounds for overlap validation. Only playback gets a shorter cue.
      const playbackEnd =
        span.explicitEnd || /\s/u.test(span.text.trim()) ? end : Math.min(end, span.start + 2500);
      const cue = Object.freeze({
        ...span,
        end: playbackEnd,
        trackId: track.id,
        voiceIds,
        segment: segmentAt(span.lineStart),
      });
      documentEnds.set(cue, end);
      byPath.set(cue.path, cue);
      for (const id of voiceIds) voices.get(id)!.push(cue);
    }
  }
  // Index eligible previews separately. Hidden syllables still occupy their
  // original audio intervals and must not extend or restart a countdown.
  const countdowns = new Map<string, Set<string>>();
  const previews = new Map<string, Map<number, Cue[]>>();
  for (const [voiceId, cues] of voices) {
    cues.sort((a, b) => a.start - b.start);
    for (let i = 1; i < cues.length; i++) {
      if (documentEnds.get(cues[i - 1]!)! > cues[i]!.start) {
        throw new RangeError('Voice overlap at ' + cues[i]!.path);
      }
    }
    const targets = new Set<string>();
    countdowns.set(voiceId, targets);
    const groups = new Map<number, Cue[]>();
    previews.set(voiceId, groups);
    for (const [i, cue] of cues.entries()) {
      const gap = { voiceId, start: cues[i - 1]?.end ?? 0, end: cue.start };
      if (gap.start < gap.end && usesCountdown(gap, indicators)) targets.add(cue.path);
      const list = groups.get(cue.segment) ?? [];
      if (!list.length) {
        groups.set(cue.segment, list);
        const boundary = boundaries[cue.segment - 1];
        if (boundary) {
          const options = indicators || {};
          const lead = usesCountdown(gap, options) ? (options.leadMs ?? 3000) : approachMs;
          const signal = Math.max(gap.start, gap.end - lead, boundary.start);
          boundary.automatic = Math.min(boundary.automatic, signal);
        }
      }
      list.push(cue);
    }
  }

  function stateAt(mediaMs: number, deviceOffsetMs = 0) {
    const ms = mediaMs - deviceOffsetMs;
    if (!Number.isFinite(ms)) throw new RangeError('Invalid timeline sample');
    const index = segmentAt(ms);
    const clear = boundaries[index - 1];
    const segment = clear && ms < (clear.revealAt ?? clear.automatic) ? -1 : index;
    const active = new Set<Cue>();
    const upcoming = new Set<Cue>();
    const gaps: Gap[] = [];
    for (const [voiceId, cues] of voices) {
      const i = nextIndex(cues, ms);
      const previous = cues[i - 1];
      const next = cues[i];
      const eligible = previews.get(voiceId)!.get(segment);
      const preview = eligible?.[nextIndex(eligible, ms)];
      if (preview) upcoming.add(preview);
      if (previous && ms < previous.end) {
        if (previous.segment === segment) active.add(previous);
      } else if (ms >= 0 && ms < durationMs) {
        gaps.push({ voiceId, start: previous?.end ?? 0, end: next?.start ?? durationMs });
      }
    }
    return { segment, active: [...active], upcoming: [...upcoming], gaps };
  }

  function countInsAt(ms: number, options: CountInOptions = indicators) {
    const frame = stateAt(ms);
    return frame.gaps.flatMap((gap) => {
      if (
        gap.end === durationMs ||
        !frame.upcoming.some((c) => c.start === gap.end && c.voiceIds.includes(gap.voiceId))
      )
        return [];
      const remaining = countInRemaining(gap, ms, options);
      return remaining ? [{ voiceId: gap.voiceId, remaining }] : [];
    });
  }

  return {
    stateAt,
    countInsAt,
    reservesCountdown: (voice: string, path: string) => countdowns.get(voice)?.has(path) ?? false,
    cueAtPath: (path: string) => byPath.get(path),
  };
}

export const approachMs = 1500;

/** Select the indicator from the entire gap, even after a seek. */
export function usesCountdown(gap: Gap, options: CountInOptions = {}) {
  if (options === false) return false;
  const { minimumMs = 3000, leadMs = 3000 } = options;
  if (!Number.isFinite(minimumMs) || minimumMs < 0 || !Number.isFinite(leadMs) || leadMs <= 0)
    throw new RangeError('Invalid count-in window');
  return gap.end - gap.start >= minimumMs;
}

export function countInRemaining(gap: Gap, ms: number, options: CountInOptions = {}) {
  if (options === false || !usesCountdown(gap, options)) return 0;
  const from = Math.max(gap.start, gap.end - (options.leadMs ?? 3000));
  return ms >= from && ms < gap.end ? (gap.end - ms) / (gap.end - from) : 0;
}
