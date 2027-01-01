# KaraXML 0.2 XML specification

The [0.1 contract](../0.1/README.md) applies with the changes below. The
namespace, secure XML handling, text, timing, voice occupancy and overlap
rules stay the same. Use `version="0.2"` for this vocabulary. Select the
[XSD](kara.xsd) by version and check semantic constraints after structural
validation. See [ADR 008](../../docs/decisions/008-lyric-flow.md) for rationale.

Readers supporting both versions apply the same presentation defaults to
0.1 songs, with no authored events. A 0.1 reader rejects 0.2 even when the
new fields are omitted. The original 0.1
[unknown-version example](../../fixtures/0.1/invalid/unknown-version.kara.xml)
thus becomes valid for a 0.2 reader. Reject every other version.

## Song presentation

The root accepts two additional optional, unqualified attributes.

- `lyricFlow` accepts `scrolling` or `paged`. Count distinct voices referenced
  by tracks over the full song, including shared tracks. A solo defaults to
  continuous upward scrolling and can request pages. Multiple participants
  always use pages, including during solo passages. Warn on explicit
  `scrolling` in this case and preserve the requested value for editing.
- `maxLines` matches `[0-9]+` and must be between the participant count and
  9007199254740991 inclusive. Validate it in both modes. It limits only paged
  lyrics. Without it, fit the viewport automatically. Count wrapped rows
  and each displayed copy of shared text across all lanes together. Reserve
  separate space for the countdown above its target.

Pages are computed at layout time. Keep lanes fixed and allow independent
turns. With six rows a duet can use four above and two below, then one above
and five below. Protect active lyrics first and prioritize upcoming entries
by onset, breaking ties in voice order. An automatic turn preserves the other
singer's position and progress. There are no authored page groups.

## Clear events

The root child order is `styles? voices tracks events?`. If present, `events`
has no attributes and contains one or more empty `clearScreen` elements.
Reject unknown events, identifying the element in the diagnostic path.

Each clear requires `at` and optionally accepts `revealAt`. Both use the same
nonnegative, safe integer media milliseconds as syllable starts. Require
strictly increasing, unique `at` values in document order, each before the
MP3 duration when known. A line's onset is its first syllable start.

1. Never preview across a future clear. At `at`, remove all previews, signals
   and lyrics in both lanes in either mode. Suppress every line with an earlier
   onset, including its future syllables. Audio, background and cue intervals
   continue unchanged.
2. Admit lines starting exactly at the clear. An explicit `revealAt` must lie
   between `at` and the earliest line onset at or after `at`, inclusive, and
   strictly before any following clear. Reject it if no such onset exists.
3. Otherwise reveal at the earliest eligible entrance signal, even with
   indicators disabled, or at line onset without a signal. Clamp the result
   to the clear time. Remain blank when there are no eligible lines.
   A late reveal shows only the remaining signal. A seek resolves these
   rules from media time independently of playback history.

## Examples and editor round trip

The [scrolling solo](examples/scrolling.kara.xml) has the same flow if
`lyricFlow` is omitted. In the [paged duet](examples/round-trip.kara.xml),
the clear at 10000 ms hides “gate” at 11000 ms. At 19000 ms a 17000–20000 ms
countdown has one third left. The second clear at 24000 ms admits “Home”
immediately in both lanes.

Loading and saving the duet preserves both root preferences, the space after
“Blue”, the shared track and all omissions. A +100 ms edit produces these
values. Shift each authored timestamp once, recompute inferred times and
reject the whole edit if any time becomes invalid.

| Item         | Start or at (ms) | End or revealAt (ms) |
| ------------ | ---------------: | -------------------: |
| Blue         |             8100 |              omitted |
| gate         |            11100 |                12100 |
| Open         |            20100 |                23100 |
| Home         |            24100 |              omitted |
| First clear  |            10100 |                19100 |
| Second clear |            24100 |              omitted |

Codex authored both original synthetic examples and expected values for
issue #46 under [CC0 1.0](../../LICENSES/CC0-1.0.txt).
