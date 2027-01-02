# Reading KaraXML 0.1 and 0.2

After `npm run build`, use the private workspace entry points from Node 24.
The example reads a small repository fixture.

```js
import { readFile } from 'node:fs/promises';
import { parse } from '@karaxml/core/node';

const xml = await readFile('spec/0.1/examples/words.kara.xml', 'utf8');
const result = parse(xml, 8000);
if (result.ok) console.log(result.value.tracks[0].lines[1].spans);
else console.error(result.error.stage, result.error.code, result.error.path);
```

For browser ESM import `parse` from `@karaxml/core/browser` with a package
resolver or from `/packages/core/dist/browser.js` on the local demo server.
Both adapters accept an XML string and an optional safe integer duration in
milliseconds. Bound files before reading and decode UTF-8 strictly when
starting from bytes. Treat lyric and diagnostic strings as text.

## Waiting for metadata

Both adapters export `decode(xml)`. This checks limits and XML syntax and
returns a plain element tree. Pass a successful result's `value` to
`validate(tree, durationMs)` from `@karaxml/core`. Validation never mutates
the input. The convenience function `parse` combines these steps.

Without duration, an omitted final end is null. Validate the same tree
again after metadata arrives to resolve final ends and check duration
and deferred voice conflicts. Each normalized line contains spans in
document order. The one-based word index restarts per line and is null
for ungrouped spans. `explicitEnd` distinguishes authored and inferred ends.
A shared track retains a single copy of each span and all voice IDs.

## Errors and limits

Failure returns `{ ok: false, error: { stage, code, path } }` for the first
detected problem. XML errors use path `/`. The [corpus](../../fixtures/0.1/README.md)
defines structural and semantic paths. For example, a missing start reports
`structural`, `MISSING_START`, `/song/tracks/track[1]/line[1]/syllable[1]/@start`.
Use the codes for decisions. Parser-specific messages never enter the result.

The adapters cap UTF-8 input at 1 MiB, markup at 20,000 tokens (including
closing tags, comments and CDATA), and open element nesting at 32.
They reject DTDs and processing instructions before XML parsing. The validator
limits expanded voice assignments to 100,000 (sum of spans × voices per track).
These are implementation limits. No external schema, entity or audio is fetched.

## Sampling a song

Use the successful parse result from the first example. Build once per song
or duration change and pass the absolute media position on every frame.

```js
import { createTimeline } from '@karaxml/core';

if (result.ok) {
  const { stateAt } = createTimeline(result.value, 8000);
  console.log(stateAt(1700, 100).gaps); // lead rests from 1600 to 6000
  console.log(stateAt(1250).active[0].text); // lo
}
```

Playback limits omitted ends to 2500 ms unless the trimmed text contains
whitespace. Use `cueAtPath` for effective ends. Parsed spans retain their
document bounds for validation. See [ADR 010](../../docs/decisions/010-span-timing.md).

The required duration resolves omitted final ends on a copy. Invalid bounds
or deferred voice overlaps throw RangeError. Prefer validating with duration
first for structured diagnostics. The optional device offset defaults to zero
and is subtracted from media time without editing the song.

Each lookup uses binary search per voice. Both active and upcoming (the next
strictly later onset per voice) list shared cues once, in first matching voice
order. Cues include trackId, zero-based lineIndex and voiceIds. Gaps cover
silent voices at the sampled instant within [0, durationMs), including
intro and trailing silence. Before zero only upcoming cues can appear.

## Reading presentation preferences

For [0.2](../../spec/0.2/README.md), retain the optional authored `lyricFlow`
and `maxLines` for editing. Use `effectiveLyricFlow` for playback. A multi-voice
song requesting scrolling yields a successful parse with a `SCROLLING_CONFLICT`
entry in `song.warnings` at `/song/@lyricFlow`. Surface it during authoring.
Both versions expose `events` in chronological order. Each entry is a global
clear with `at` and an optional `revealAt`. An empty list means no authored clears.

Pass count-in preferences as the third argument to `createTimeline` to
configure automatic reveals. Disabled indicators retain default reveal timing.
`stateAt` returns the visible segment (zero before the first clear, then
the one-based clear index, or -1 during a blank). Active and upcoming cues
belong to that segment. Gaps continue to describe the actual vocal schedule.
`cueAtPath` supplies the resolved end, line onset and segment for measured
layout. `reservesCountdown` identifies long gaps even when an authored clear
would hide the entire indicator.
