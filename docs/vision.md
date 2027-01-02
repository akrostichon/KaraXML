# Product scope

A singer should see the next entry early enough to sing it and follow the current syllable without visible drift. A song author should be able to fix timing in a text editor. A player developer should be able to render a local song with a small browser module or implement the format independently.

## First usable outcome

At M4, convert one local LRC file, pair the result with a same-stem MP3, and play it in Karamel-Web with scrolling and a moving marker. Keep media on the user's device. A standalone demo must work without the host. M5 adds automatic rests and two singers. M6 adds optional ZIP and a compatibility review before 1.0.

## Boundaries

One MP3 per song. No video synchronization, multi-stem playback, guide vocals, microphone, scoring, translations, phonetic tracks or per-voice visibility controls. Existing Karamel playback modes must continue working independently. Passage loops are deferred. Pitch processing belongs to a host. Seeking and playback speed changes are in scope.

The format allows many voices. The initial renderer supports two. International text is part of the design from the start. Verify desktop Chromium, Firefox and Safari first. Mobile and Electron are secondary. Embedded browsers and TVs are best effort.

## Later editor

Keep #18 as discovery until the pilot provides feedback. Prioritize a reversible global shift, local MP3 preview, tap timing, editing and validation. Preserve omitted ends, text and structure across load/save. Use the [offset rules](timing.md). Avoid committing to an editor framework or splitting the epic prematurely.

### Editor validation proposal (#18)

Reuse the reader for structural and timing errors. Surface warnings such as
`SCROLLING_CONFLICT` at the authored attribute, show the effective paged
duet and offer an explicit correction. Preserve author intent on save.

For layout checks, measure the selected fonts and viewport presets after
font loading. Report the voice, line, time, measured rows and available
height. Flag a line taller than the viewport and consecutive lines that
cannot share a transition. Suggest splitting at a word boundary while
preserving timing. A character count alone cannot predict wrapping across
scripts or fonts. Keep these warnings separate from XML validity.

Recheck the [scrolling fixtures](playbooks/review-flow.md) at 720p,
1080p and 4K. Inspect both sides of each onset, wrap, clear and page
boundary. Fail a layout if an active fitting line is clipped or an oversized
line loses the currently sung fragment. Leave readability to singer review.
