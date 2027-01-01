/** Membership in a normalized half-open cue interval, in milliseconds. */
export function isActiveAt(start: number, end: number, now: number): boolean {
  return start <= now && now < end;
}

export const KARAOKE_SUFFIX = '.kara.xml';

/** Resolve a canonical karaoke basename to its local MP3 companion. */
export function companionMp3Name(filename: string): string | undefined {
  if (!filename.endsWith(KARAOKE_SUFFIX) || filename.length === KARAOKE_SUFFIX.length) {
    return undefined;
  }
  return filename.slice(0, -KARAOKE_SUFFIX.length) + '.mp3';
}

export { validate } from './validate.ts';
export type { ClearScreen, LyricFlow, Diagnostic, Result, Song, Span, XmlElement } from './model.ts';
export {
  usesCountdown,
  approachMs,
  countInRemaining,
  createTimeline,
  type CountInOptions,
  type Cue,
  type Gap,
} from './timeline.ts';
