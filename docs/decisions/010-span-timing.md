# ADR 010 — Playback limit for omitted ends (#64)

## Status and date

Accepted 2027-01-02. Supersedes the whole-line exception in ADR 009's
freeze gate and the original one-word exception in #64.

## Context and constraints

Both `[00:05]Go` and `[00:05]<00:05>Go` produce identical KaraXML.
Neither legacy files nor new imports need a guess about their origin.
LRC is an import format. Playback consumes KaraXML.

## Options considered

A versioned origin attribute could protect one-word lines but would
require new readers and still leave old files ambiguous. Counting edge
spaces would exempt ordinary Enhanced LRC fragments such as `Go `.

## Decision and rationale

Use the decoded span text. Ignore surrounding whitespace for this test
only. Internal whitespace separates text parts and exempts the span.
For example, preserve the full interval of `Go now`. Limit `Go` and
`Go ` without explicit ends to 2500 ms, even on a line of their own.
This also affects unspaced scripts. Never split or rewrite text.

Keep format validation, voice overlap checks and inferred document bounds
unchanged. Apply the limit only to playback cues, before computing gaps,
previews and count-ins. Explicit ends always win. See [timing](../timing.md).

## Compatibility, maintenance and reversal cost

Readers still accept 0.1 and 0.2 and reject unknown versions. No syntax
negotiation or 0.3 is needed. Older players can sustain highlights longer
and omit the resulting rests. Recheck both readers and the host for #17.
For a deliberate long hold supply an explicit end. Keeping inferred ends
out of XML allows rollback to the earlier player without rewriting songs.
