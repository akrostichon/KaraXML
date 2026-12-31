# LRC to KaraXML 0.1

Run `npm ci` and `npm run check` at the repository root with Node 24.
The private ESM workspace takes decoded text and returns XML. It performs
no I/O. Validate with the appropriate core adapter before playback.

```js
import { convertLrc } from '@karaxml/converter';
import { parse } from '@karaxml/core/node';

const xml = convertLrc('[00:01]Blue <00:01.5>sky!\n[00:02]\n[00:04]Again');
const result = parse(xml, 5000);
if (!result.ok) throw new Error(result.error.code);
console.log(result.value.tracks[0].lines.flatMap(line =>
  line.spans.map(({ start, end, text }) => [start, end, text])));
```

The spans are "Blue " (1000–1500), "sky!" (1500–2000) and "Again"
(4000–5000). Only 2000 is serialized as an explicit end.

## Accepted input

- Optional initial BOM and LF, CRLF or CR line endings. Blank lines and
  standalone alphabetic metadata tags are ignored. One signed integer
  `[offset:ms]` anywhere shifts all marks once. Positive values delay lyrics.
- Start a line with one or more adjacent `[m:ss]` tags. Seconds range from
  00 to 59. Optional decimal fractions have one to three digits.
  Inline marks use the same syntax in angle brackets. A less-than sign
  followed by digits and a colon starts a mark. Other markup stays text.
- Inline times are absolute for the first occurrence. Repeats retain the
  same relative spacing. A leading inline mark matching the line onset
  labels the same span. Other starts must be unique, including empty marks.
  Occurrences are sorted by time. Inline times must increase within a line.
- Each nonempty span preserves its exact text. Empty marks close the
  preceding span. Core infers remaining ends, including the final duration.
  No words or linguistic boundaries are inferred.

## Diagnostics

Catch `LrcError` and inspect `code` and one-based source `line` (1 for
document-wide errors). Conversion stops without returning partial XML.

| Code                | Cause                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------- |
| INVALID_TIMESTAMP   | Missing or malformed timestamp, negative result or unsafe integer                            |
| DUPLICATE_TIMESTAMP | Multiple marks at the same millisecond                                                       |
| OUT_OF_ORDER        | Inline mark earlier than the preceding mark                                                  |
| INVALID_OFFSET      | Repeated, malformed or unsafe offset                                                         |
| INVALID_TEXT        | Illegal XML character or whitespace-only span                                                |
| NO_LYRICS           | No visible timed text                                                                        |
| LIMIT               | Over 1 MiB UTF-8 input, expanded line payload or XML, over 20,000 expanded marks or XML tags |
