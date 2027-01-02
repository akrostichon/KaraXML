# ADR 008 — Lyric flow, independent pages and global clears

## Status and date

Accepted for #45 after product review of the examples proposed 2027-01-01. The current 0.1 format is unchanged.

## Context and constraints

Singers need to see an upcoming entrance while following their own words.
In a duet one singer may have several short lines while the other holds a note.
The upper and lower voice identities stay fixed throughout the song.

## Options considered

A karaoke “screen” can mean a page of lyrics or the entire display.
Use `paged` for replacing a group of lines, `scrolling` for continuous upward
motion and `clearScreen` for an authored removal of lyrics. Progressive
highlighting follows the same media clock in either mode.
Explicit page groups would tie authoring to one layout. A fixed half-screen
split wastes space when parts differ in density. Synchronous automatic turns
can disrupt a singer mid-line.

## Decision and rationale

### Song presentation

Choose `lyricFlow` from all participating voices, ignoring unused declarations.
Solos default to `scrolling` and may request `paged`. Duets always use
`paged`, even in solo passages. Diagnose an explicit scrolling duet when
authoring and play it paged with a warning. Keep the existing limit of two
visible voices.

In paged mode an optional song-wide `maxLines` caps visible lyric rows across
both lanes together. Six is an example. Without a cap, fit the viewport.
Count wrapped rows and both displayed copies of shared text. Reserve space
for the countdown immediately above its target separately. Keep lyrics
stationary when the indicator changes. Do not encode individual page groups.

Plan pages from the ordered cues, measured rows and available space. Protect
singing lines first, then upcoming entrances in onset order, breaking ties by
voice order. Use remaining rows where the next lines are needed earliest.
A lane may turn independently. Keep the other singer's active text anchored
and its progress intact. Rebalance at safe boundaries, allowing unused rows
rather than forcing movement. If even the active text cannot fit, adapt
wrapping and scale within readability limits, then follow the active fragment
within the budget. Reject budgets below one row per participating voice.

### Timed events

A song-level `events` collection initially supports only `clearScreen` at
absolute media time `at` with optional `revealAt`, both in milliseconds.
It clears both lanes in either mode, including indicators and previews.
Audio, cue timing and any background continue. A clear partitions the song
by line onset. Never preview across a future clear. At the boundary discard
all lines that began earlier, including their later syllables. Then admit
lines beginning exactly at the boundary. An automatic turn never cuts a
sung line.

Without an explicit reveal, restore the next lyrics in time for the earliest
eligible entrance signal, or the line onset if there is no signal. Compute this window
even when indicators are disabled. Clamp to the clear time. With no further
line, remain blank. An explicit reveal may precede the signal or shorten its
visible duration. Require it between the clear and the next eligible onset
inclusive. Reject duplicate clear times and conflicting reveal windows.
A reveal never restarts a countdown or substitutes a short marker.

### Playback examples

| Case                 | Media time and expected display                                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Solo scrolling       | At 2 s A is sung with B below. B moves up continuously to the singing position by 5 s. Reduced motion steps there.                             |
| Solo paged           | A and B stay in place from 2 to 5 s. Once B ends, replace the page for C without a blank frame.                                                |
| Duet, six rows       | At 4 s show A1–A4 above B1–B2. At 6 s A turns to A5–A8 while B1 continues unchanged. Later a dense B passage can use five rows with one above. |
| Blank interval       | Clear at 10 s, reveal at 15 s, countdown from 17 to 20 s. Without a reveal, lyrics return at 17 s.                                             |
| Late reveal          | Reveal at 19 s for the same 20 s entrance. Display only the final third of the original bar, reaching zero at 20 s.                            |
| Clear at onset       | At 10 s clear old lyrics first. A line starting at 10 s appears immediately with its normal initial fill.                                      |
| Clear during singing | Clear at 10 s during an 8–12 s line. Its 11 s syllable stays hidden. Only a new line can return.                                               |

### Seeking and ownership

Core indexes clear boundaries and eligible lines. The renderer computes
page plans from measured geometry on layout changes. Resolve from media
time and the plan on every seek. Compare direct seeks, dropped frames and
continuous playback at each boundary and ±1 ms. A seek back before a clear
restores the earlier state. Apply [editor shifts](../timing.md) once to
both explicit event timestamps and lyrics, rejecting negative results
atomically. Derive automatic times again. Device offsets affect sampling only.

## Compatibility, maintenance and reversal cost

| Document                      | 0.1 reader                 | New reader                                                         |
| ----------------------------- | -------------------------- | ------------------------------------------------------------------ |
| 0.1                           | Existing behavior          | Solo scrolling or paged duet, automatic layout, no authored clears |
| New version with known events | Reject unsupported version | Apply the rules above                                              |
| Unknown event                 | Reject unsupported input   | Reject with a diagnostic identifying the event                     |

Version the new contract in #46. Preserve the 0.1 fixtures. Changing defaults
later could change where singers look even with identical timing.
Future image changes could reference local assets from #16 on a separate
background layer. Future line effects would need stable authored line IDs
that survive reflow. Defer both, animation details and editor UI.
