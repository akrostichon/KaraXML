# Decision records

These initial decisions are accepted. Implementation details marked provisional in design pages remain open. For a material change use the [ADR template](../adr-template.md), link the replacement and mark the old entry superseded.

## 001 — Local XML with optional packaging

Pair `.kara.xml` with one MP3. The short karaoke stem avoids the geographic KML acronym and the MIDI karaoke suffix `.kar`. The final `.xml` keeps XML editor support. Standard .zip makes assets portable without requiring an archive library for ordinary playback. Use the same XML in both forms to avoid two parsers and divergent fixtures.

## 002 — One timed primitive

A syllable represents a timed text span, even a complete imported line. This preserves the precision of the source and avoids language-specific guessing. Absolute milliseconds make edits and seeks predictable. Optional ends reduce repetition at the cost of requiring explicit boundaries for real rests. See [timing](../timing.md).

## 003 — Host clock and standalone wrapper

Karamel already owns playback. A shared clock interface avoids competing transports and enables deterministic tests. A small standalone wrapper keeps adoption easy. Output calibration belongs to the device. Source corrections belong to the editor.

## 004 — Semantic voices and overrideable presentation

Independent tracks accommodate simultaneous parts. Shared tracks avoid duplicated lyrics. A bounded style vocabulary keeps documents portable and permits accessibility overrides. DOM typography and cached geometry are the first implementation choice. Reconsider after profiling.

## 005 — One repository and small packages

A single npm workspace lets schema, fixtures and reference code change together. Keep parsing, validation and timeline calculation as distinct core modules until independent adoption warrants separate packages. Karamel stays an external consumer to expose integration problems early.

## Accepted decisions

- [008 — Lyric flow, independent pages and global clears](008-lyric-flow.md)
- [010 — Playback limit for omitted ends](010-span-timing.md)

## Proposed decisions

- [006 — One active cue per voice](006-voice-overlap.md)
- [007 — KaraXML draft namespace](007-namespace.md)
- [009 — Editor presentation and event compatibility](009-editor-compatibility.md)
