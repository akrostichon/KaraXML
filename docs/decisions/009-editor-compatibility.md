# ADR 009 — Editor presentation and event compatibility

## Status and date

Proposed 2027-01-02 for [#79](https://github.com/akrostichon/KaraXML/issues/79)
in [#18](https://github.com/akrostichon/KaraXML/issues/18). The current
contracts and agreed editor requirements below stand. Future playback rules
are recommendations for review. No new XML spelling or version is reserved.

## Context and constraints

An editor project can retain unfinished work and local preferences. A singer
opening an exported song only has the document and player settings.
[ADR 008](008-lyric-flow.md) protects active lyrics during automatic turns
and allows an author to cut them explicitly. A converter cannot substitute
one operation for the other.

## Options considered

- Encoding breaks as clears can interrupt a held note in the other lane.
- Ignoring unknown events can expose lyrics the author intended to hide.
- Keeping everything local makes a successful preview misleading after export.
  Keep editing aids local and version features that need portable playback.

## Decision and rationale

### Capability and export matrix

The first two columns describe documents accepted by today's dual reader.
See [0.1](../../spec/0.1/README.md) and [0.2](../../spec/0.2/README.md).
The project column describes planned editor storage. No project format ships yet.
Only the last column proposes additions to interchange.

| Feature         | 0.1                                           | 0.2                                       | Project only                                                 | Proposed future version                    |
| --------------- | --------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------ | ------------------------------------------ |
| Flow and budget | Automatic solo scrolling or multi-voice pages | Optional lyricFlow and maxLines           | New-project four-row suggestion, viewport presets            | Reuse 0.2 rules                            |
| Manual turn     | No                                            | No                                        | Break attached to line, linked chip and marker               | Boundary after a logical line              |
| Static design   | Track style reference                         | Same as 0.1                               | Preset library, template names, local fonts, richer settings | Portable resolved design values            |
| Global clear    | No events                                     | clearScreen with at and optional revealAt | Picker and editing history                                   | Retain clear semantics                     |
| Timed visuals   | No                                            | No                                        | Ordered changes and resets                                   | Persistent design and color changes, reset |
| Timed notice    | No                                            | No                                        | Text and duration                                            | Bounded plain text interval                |
| Count-in        | Derived by player                             | Same, subject to visibility               | Preview settings and optional entry caption                  | Entry caption only, still automatic        |

### Existing reader examples

Apply each edit independently to the linked file. Invalid examples are
negative probes, never extension syntax.

- Accept the [0.1 duet](../../spec/0.1/examples/duet.kara.xml) with its
  warm serif style. Changing serif to Arial gives INVALID_STYLE. Adding
  maxLines="4" to the root gives UNKNOWN_ATTRIBUTE. Appending
  `<events><clearScreen at="0"/></events>` inside the root gives UNKNOWN_ELEMENT.
- Accept the [0.2 duet](../../spec/0.2/examples/round-trip.kara.xml).
  Requesting scrolling instead gives SCROLLING_CONFLICT and effective pages.
  Preserve the request. Adding breakAfter="true" to a line gives UNKNOWN_ATTRIBUTE.
  Moving the second clear to 10000 gives DUPLICATE_CLEAR. Changing the first
  reveal to 20001 gives INVALID_REVEAL.
- Replacing the second clear with `<notice at="24000"/>` gives UNKNOWN_ELEMENT
  at `/song/events/notice[1]`. Reject unknown events even in future versions.
  Reject unsupported versions before playback. A 0.1-only reader rejects 0.2.

### Editing and playback

**Pages (#80).** Offer four total rows for new paged projects. Preserve an
imported absent cap as automatic. Validate any cap even in scrolling mode.
Count wrapped rows and both shared copies against one budget, with at least
one row per participant. The current renderer supports up to two singers.

A break follows the line on retiming and survives scrolling without effect.
Both editing surfaces change the same attachment. In pages, end the group
after that line even if more rows fit. Allow earlier automatic turns for
space. Never force a blank interval, cut active text or move the other
singer mid-line. Under the proposed lane rule, apply to each participating copy,
including both copies of a shared line. For example, a break after A2 keeps
A3 off that page while B1 continues. Reject dangling targets on export.
Keep stable identities through undo and reload, independent of wrapping.

**Clears (#82).** Require strictly increasing, unique, nonnegative safe integer
media milliseconds before the known media end for each clear.
In both flows suppress previews across the boundary, discard both lanes'
earlier lines and signals, then admit onsets at the boundary. Audio and
background continue. In the 0.2 duet the 10000 ms clear suppresses even the
11000 ms syllable. At 19000 only one third of the original 17000–20000 bar
remains. At 24000 Home enters immediately. Without reveal, clamp the first
eligible signal to the clear, even with indicators disabled, or use onset
without a signal. Stay blank without a next line. Explicit reveal requires
a next onset and lies from clear through that onset, before any next clear.

**Design (#81).** Both formats allow only track-referenced hints with
six-digit RGB text color prefixed by #, serif/sans-serif/monospace,
start/center/end alignment and underline/highlight/none marker.
[Current resolution](../../packages/renderer/src/styles.ts) starts with
inherited color, sans-serif, center and underline. Apply document, host,
then user per property. A new song needs no design. Preserve authored values
even when overridden. For example, user marker none wins over a host
highlight and authored underline. It hides the short marker and fill while
a long count-in has its own switch.

Propose bounded relative size, bold, italic, pre/post colors, outline,
background color and paged-only line spacing. Defer shadows and timed font
changes. Store reusable templates locally and snapshot values for playback.
Use generic fallback for missing fonts. Recompute wrapping after font,
geometry or metric changes. Respect reduced motion and accessibility
overrides throughout. Never accept arbitrary CSS, remote fonts or markup.

### Proposed event model (#83, #85)

Use absolute safe integer media milliseconds and nondecreasing start times.
Retain document order for ties through editing, export and reload. Keep the
unique-clear restriction. Resolve a frame at time t as follows.

1. Start with the song's static design. Fold visual events through t in
   document order. A whole design replaces the previous dynamic layer.
   Text and background changes patch individual properties until replaced.
   Reset removes the dynamic layer and restores authored defaults. Apply
   host and user overrides last, including after reset.
2. Resolve clear visibility and line admission as above. A clear never
   resets design. Compute pages with effective metrics and derive indicators
   from full voice gaps. Display eligible captions only with visible countdowns.
3. Compose notices independently of lyric visibility. Propose one notice
   slot, disallow overlapping notices and reserve space without displacing
   active lyrics. Accept nonblank plain text for a positive duration on
   [start, end), validating the sum for overflow and known media bounds.
   Reject zero duration. Adjacent notices can touch. Keep the existing
   opening screen in control while visible.

For example, at 10000 apply reset then blue then a clear. Blue survives
the clear unless overridden. Reverse the first two actions and the authored
color returns. A notice from 10000 for 2000 ms is visible over blank lyrics
at 11999 and absent at 12000. A seek back to 9999 restores prior state.
Use indexed replay or equivalent snapshots from the same ordered input.
Never rely on callbacks firing during a seek.

Bind “Solo” to a stable upcoming entry, never to an independent clock.
Use the [automatic gap rules](../rendering.md#solo-and-rests). Reserve space
above the countdown. Retiming follows the entry. A short gap, disabled
countdown or hidden signal hides the caption without deleting it. At entry
it disappears. Reject manual countdown events. Keep countdown configuration
in player settings and project preview, independent of lyric timing.

## Compatibility, maintenance and reversal cost

- **Editor and export (#66–68, #76).** Save the full project separately.
  Preserve supported source version, omissions, whitespace, voices, track
  references and event order. Shift explicit times including reveals once,
  leave durations and attachments intact, recompute derived windows and
  reject invalid shifts atomically. Preserve unreadable originals without
  destructive save. Validate the selected output again before delivery.
- **Loss reporting.** Export only representable matrix cells. List each
  unsupported field with target version, line or time, consequence and
  fallback before writing. For example, losing a break restores automatic
  turns. Dropping 0.2 flow and cap can restore solo scrolling or change
  page size. Losing post-color leaves static text color. Losing a caption
  leaves the automatic indicator. Notices disappear and timed designs revert to
  static hints. Warn on font substitution or insufficient caption space.
  Require explicit consent for lossy copies and allow cancellation. Block
  faithful downgrade of clears to 0.1 because hidden lyrics could reappear.
  Offer 0.2 instead. Never silently strip an unknown event.
- **Converter (#84).** Current LRC import produces one 0.1 track. Basic
  export loses intra-line timing. Enhanced stamps can retain span starts
  where representable. Report precision, end, voice, style, paging and
  event losses before either export. Reimport to compare text and times.
  Never infer breaks or clears from gaps.
- **Reader and renderer.** Before implementing, add failing fixtures for
  version dispatch, schema and Node/browser parity, bounded values, targets,
  ordering and unknown events. Test direct seeks, reverse seeks, skipped
  frames and continuous playback at each boundary and ±1 ms. Include
  override/reset ties, reflow, independent turns and caption clipping.
- **Freeze gate (timing superseded by [ADR 010](010-span-timing.md)).** Coordinate with [#64](https://github.com/akrostichon/KaraXML/issues/64)
  at [#17 qualification](../release.md#migration-boundary). Do not infer
  granularity from a single span. The planned 2500 ms cap for eligible
  omitted ends (5000 to 7500 with next start 20000, earlier start or media
  end wins) excludes whole imported lines and explicit holds. Keep ends
  omitted, including for the final cue. Resolve legacy ambiguity and provenance across direct LRC,
  conversion and reload before changing gaps or countdown eligibility.
  No title, ZIP or package version change follows from this ADR.

**Product review.** Confirm whether notices should remain visible during
lyric clears and whether overlaps should be rejected. Recommend both so
instrumental directions remain readable without competing messages.
Confirm the proposed lane scope for shared breaks and keeping countdown
settings local. These choices affect portable playback and need agreement
before freezing a new contract.
