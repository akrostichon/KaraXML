# ADR 006 — One active cue per voice

## Status and date

Proposed with the 0.1 draft, 2026-12-29.

## Context and constraints

A singer can move from a solo track to a shared chorus. An omitted end
on the solo track can unintentionally extend into the chorus.

## Options considered

A player could prioritize the chorus, shorten the solo at the chorus
entry or reject the conflict. Priority would hide authored text. Automatic
shortening would make a track's inferred ends depend on other tracks.

## Decision and rationale

Reject overlapping active intervals for the same voice, including across
tracks. Compare syllables so gaps inside a line remain available. Let
independent voices overlap. Authors can end a solo exactly at the start
of a chorus and reference both voices on the shared track.

## Compatibility, maintenance and reversal cost

This defines the first versioned behavior. Validators must check each
voice after track-local inference. Allowing layering later would require
new rendering and rest rules and a version understood by those players.
