# Implement one issue

1. Read the current GitHub issue, comments and linked prerequisites in akrostichon/KaraXML. Compare them with the current branch. A draft PR may contain a dependency missing from main. Do not recreate it or merge it without authorization.
2. Read the [scope](../vision.md), the relevant rows below and any applicable repository instructions. Consult [decisions](../decisions/README.md) for intent. Treat prototype defaults as adjustable with test evidence.
3. Identify the smallest observable result, excluded work and acceptance checks. If blocked by a missing prerequisite, report its issue and continue only independent work. Branch from the intended base and preserve unrelated edits.
4. Use [the contribution workflow](../../CONTRIBUTING.md). Capture the failing behavior first, change one component boundary at a time and verify the result. For documentation check relative links, examples and consistency with the checkout.
5. Run npm ci on a clean checkout and npm run check. Report unavailable checks separately. Review the [PR checklist](../../.github/pull_request_template.md). Summarize changed files, issue coverage, exact verification, open assumptions and remaining risks. Link the issue in any PR. Leave release and merge decisions to the maintainer.

## Task map

| Issues | Read first                                                                                | Verification focus                                              |
| ------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| #1–2   | [Maintenance](../maintenance.md), [release](../release.md), [security](../../SECURITY.md) | Clean install, failing assertion, permissions, contributor path |
| #3–4   | [Architecture](../architecture.md), [timing](../timing.md)                                | MP3 clock, stalls, seeks and timing trace                       |
| #5–7   | [Architecture](../architecture.md), [timing](../timing.md), [security](../../SECURITY.md) | Valid and invalid fixtures, XML safety and diagnostic parity    |
| #8     | [Timing](../timing.md), [rendering](../rendering.md)                                      | Pure lookup and per-voice gaps independent of seek history      |
| #9–10  | [Timing](../timing.md), [architecture](../architecture.md)                                | Golden conversion, validation and CLI errors                    |
| #11–12 | [Rendering](../rendering.md), [architecture](../architecture.md)                          | Fixed frames, accessibility, resize and disposal                |
| #13    | [Architecture](../architecture.md), [timing](../timing.md)                                | Real host lifecycle and existing playback modes                 |
| #14–15 | [Rendering](../rendering.md), [timing](../timing.md)                                      | Rest boundaries, shared and independent cues                    |
| #16    | [Security](../../SECURITY.md), [architecture](../architecture.md)                         | Malformed archives, offline parity and bundle isolation         |
| #17    | [Maintenance](../maintenance.md), [release](../release.md)                                | Compatibility, pilot evidence and packaging                     |
| #18    | [Scope](../vision.md), [timing](../timing.md)                                             | Editor discovery, undo and lossless shifts                      |

## Example handoff for #8

Confirm #7 supplies normalized input or a documented model. Use the timing example as a fixture. Query 1600, 1250 and 1600 ms again. Expect rest, second span and the same rest. Add a second voice that sings through the rest and verify the first voice still has its own gap. Keep DOM and animation code outside this change.
