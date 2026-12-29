# KaraXML 0.1 conformance data

Run `node --test spec/0.1/schema.test.mjs` after `npm ci`. The same tests
run in CI through `npm run check`. The [XSD 1.0 schema](../../spec/0.1/kara.xsd)
checks the structure and lexical constraints of local, well-formed documents.
It cannot enforce all [format rules](../../spec/0.1/README.md). XML safety,
including rejection of DTDs and processing instructions, belongs to decoding.

## Reading expected.json

Keys in [expected.json](expected.json) omit the `.kara.xml` suffix.
`examples/` points to the [published examples](../../spec/0.1/examples/).
Other keys are relative to this directory. Use the same synthetic duration
of 8000 ms for every case. No MP3 is required.

| Group | XSD result | Expected model result |
| --- | --- | --- |
| valid | Accept | No diagnostics. Rows in document order give track ID, space-separated voice IDs, exact decoded text, start and exclusive end in milliseconds. |
| structural | Reject | Report the indicated structural error before timeline calculation. |
| semantic | Accept | Reject during model validation using the indicated semantic error. |

Each failure lists the expected primary diagnostic code and path. Paths use
local names, one-based indices among same-name siblings for repeatable
elements and `@` for attributes. A missing attribute points to its expected
location. A duplicate or overlap points to the later occurrence.

The schema test checks coverage, XSD outcomes and structural failure reasons.
The [runtime tests](../../packages/core/test/corpus.mjs) compare the normalized rows and portable diagnostics in Node and Chromium. The schema deliberately leaves ID uniqueness, reference
resolution, safe integer bounds and interval comparisons to that stage.
The Unicode case preserves a decomposed accent and a leading space.
The private click demo uses an earlier unversioned syntax outside this corpus.

## Origin

Codex created the new XML and expected data for KaraXML issue #6, including
single-error variants of the original [line example](../../spec/0.1/examples/line.kara.xml).
These fixtures are dedicated under [CC0 1.0](../../LICENSES/CC0-1.0.txt).

Codex authored the synthetic parser cases in the runtime test corpus for issue #7 using these same CC0 inputs. The additional fixture data is also CC0. Test code remains MIT.
