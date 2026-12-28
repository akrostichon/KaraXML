/** Membership in a normalized half-open cue interval, in milliseconds. */
export function isActiveAt(start: number, end: number, now: number): boolean {
  return start <= now && now < end;
}
