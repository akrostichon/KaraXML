# KaraXML 0.1 XML specification

See the [XSD 1.0 schema](kara.xsd) and [conformance data](../../fixtures/0.1/README.md) for executable structural checks.

This draft defines the portable lyrics document for one local MP3. See the
[glossary](../../docs/Glossary.md) for terminology and the
[decisions](../../docs/decisions/README.md) for rationale. Pair
`name.kara.xml` with `name.mp3` in the same directory. Replace the entire
suffix and preserve earlier dots. The document contains no media URL.

## Migrating earlier draft files

Before the repository rename, draft documents used the repository URL
ending in `/kml`. Replace that namespace binding with
`https://github.com/akrostichon/KaraXML` and update local schema paths to
`kara.xsd`. The old namespace is rejected. Keep the 0.1 version, filenames,
text and times unchanged. The new namespace is an opaque identifier and
will remain fixed even if the repository moves again.

## Document contract

Use well-formed UTF-8 XML 1.0. All elements belong to the namespace
`https://github.com/akrostichon/KaraXML`. Compare expanded names, allowing any
prefix. The namespace identifies the format and must never be fetched.
Attributes below are unqualified. Names and values are case-sensitive.
The root must declare `version="0.1"`. Reject missing or unsupported versions,
including unknown minor and major versions, before interpreting lyrics.
There is no implicit upgrade or extension point in 0.1. Reject unknown
elements and attributes even in foreign namespaces. Namespace declarations
are allowed. Ignore comments. Reject DTDs, custom entities and processing
instructions. Allow the XML declaration, character references and predefined
XML entities. Never load external resources or interpret lyrics as markup.
Bound input before parsing as described in [Security](../../SECURITY.md).

Each row lists the complete vocabulary. Children appear in the stated
order. A question mark means optional, a plus means one or more, and “or” separates
alternatives. Attribute order is immaterial.

| Element  | Required attributes | Optional attributes        | Content               |
| -------- | ------------------- | -------------------------- | --------------------- |
| song     | version             | —                          | styles? voices tracks |
| styles   | —                   | —                          | style+                |
| style    | id                  | color, font, align, marker | empty                 |
| voices   | —                   | —                          | voice+                |
| voice    | id, label           | —                          | empty                 |
| tracks   | —                   | —                          | track+                |
| track    | id, voices          | style                      | line+                 |
| line     | —                   | —                          | (word or syllable)+   |
| word     | —                   | —                          | syllable+             |
| syllable | start               | end                        | character data        |

IDs match `[A-Za-z_][A-Za-z0-9._-]*` in full and are unique across the
document, including tracks. Assign IDs deterministically and keep them stable when editing. A voice is a
singer role with a human-readable label containing at least one character
outside XML whitespace. Labels need not be unique. Split track `voices`
on runs of XML whitespace, ignoring leading and trailing whitespace.
Require at least one distinct voice ID and reject repeated entries.
The optional track `style` names exactly one style ID. Reject dangling
references and references to the wrong kind of object.

Styles are presentation hints for the referencing track. The only values
are `color` matching `#[0-9A-Fa-f]{6}` (sRGB text), `font` in
`serif`, `sans-serif`, `monospace`, `align` in `start`, `center`, `end`
and `marker` in `underline`, `highlight`, `none`. Reject other values.
Omitted properties use player defaults. Hosts and then users may override
preferences. Styles never change timing, text or singer assignment.

## Text and grouping

Outside syllables, ignore XML whitespace (space, tab, CR, LF) and reject
other character data. Inside a syllable preserve the exact character
sequence after XML decoding and XML line-ending normalization. Reject
empty or XML-whitespace-only syllables. Keep spaces with adjacent text.
Preserve punctuation, combining marks, emoji and writing direction.
Do not trim, collapse spaces, normalize Unicode or infer syllable breaks.

Build a line by concatenating its descendant syllables in document order
without separators. A word groups consecutive spans when the author knows
the boundary. A line may mix grouped and ungrouped spans. A whole LRC
line can be one syllable. Inline timestamps split text at supplied marks.
An empty LRC timestamp closes the preceding span without creating a cue.

## Time and silence

1. Use nonnegative integer milliseconds from MP3 start. Timestamp strings
   match `[0-9]+` and values must not exceed 9007199254740991. Given a
   media duration in seconds, use its floor in milliseconds as duration D.
2. Flatten each track separately in document order across words and lines.
   Require strictly increasing starts. Reject duplicates even with identical
   text. Do not repair input by sorting or merging.
3. Preserve explicit ends. An omitted end takes the next start **in that
   track**. The final omitted end takes D. Until metadata arrives leave it
   unresolved, including dependent group ends. Never infer from another
   track. Once D is available require every interval to satisfy
   `0 <= start < end <= D`. Reject an explicit end beyond the next start.
4. A span is active exactly when `start <= mediaMs < end`. A word or line
   extends from its first start to its last resolved end. A gap inside
   that envelope stays silent. Groups introduce no extra active spans.
5. Different tracks may overlap only where simultaneous spans have disjoint
   voice sets. A shared track stores each cue once, displays it in each participating lane and occupies every
   listed voice. Reject simultaneous assignments of the same voice, even
   for identical lyrics. Touching endpoints are valid. Check unresolved
   conflicts once duration is known.
6. For each voice, take the complement of its active intervals in `[0,D)`
   across all tracks, including shared ones. These gaps are rests. To
   author silence, set an explicit end before the next start or before D.
   No rest element, placeholder text or device offset is needed.

## Complete examples and expected results

Each linked XML document stands alone. Assume D = 8000 ms for all four.
No audio file is needed to reproduce the interval calculations.

- [Line-sized cue](examples/line.kara.xml) preserves the decoded ampersand.
  The lead rests during [0,1000) and [3200,8000).
- [Words](examples/words.kara.xml) yields “Hello” [1000,1600) and
  “Sunny day!” [6000,8000). “Sunny” spans [6000,6500). The space before
  “day!” belongs to the last cue. Removing the explicit 1600 end would
  extend “lo” to 6000 and eliminate the 4400 ms rest.
- [Simultaneous singers](examples/duet.kara.xml) overlap during [2000,4000).
  The lower entry at 2000 leaves the upper track's inferred end at 3000.
- [Shared lyrics](examples/shared.kara.xml) gives both singers one chorus.
  Voice a rests from 4000 to 8000 and b from 0 to 2000. Omitting the end
  on “Ready?” would extend it to D and conflict with the chorus.

| Example | Track  | Voices | Decoded text        | Start (ms) | Exclusive end (ms) |
| ------- | ------ | ------ | ------------------- | ---------: | -----------------: |
| duet    | upper  | a      | `High`              |       1000 |               3000 |
| duet    | upper  | a      | `Above!`            |       3000 |               4000 |
| duet    | lower  | b      | `Below!`            |       2000 |               5000 |
| line    | verse  | lead   | `Café & moonlight!` |       1000 |               3200 |
| shared  | call   | a      | `Ready?`            |        500 |               2000 |
| shared  | chorus | a b    | `Together!`         |       2000 |               4000 |
| shared  | reply  | b      | `Again!`            |       4000 |               8000 |
| words   | solo   | lead   | `Hel`               |       1000 |               1250 |
| words   | solo   | lead   | `lo`                |       1250 |               1600 |
| words   | solo   | lead   | `Sun`               |       6000 |               6200 |
| words   | solo   | lead   | `ny`                |       6200 |               6500 |
| words   | solo   | lead   | ` day!`             |       6500 |               8000 |

Codex authored the four XML examples and expected data for KaraXML issue #5.
These original fixtures are dedicated under [CC0 1.0](../../LICENSES/CC0-1.0.txt).
