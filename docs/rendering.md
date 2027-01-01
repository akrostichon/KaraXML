# Rendering behavior

Preserve the active text, upcoming line and singer identity across seeks. Text and timing are portable. A minimal third-party player may choose simpler visuals. The behavior below targets the reference renderer.

## Layout and styles

Apply defaults, document preferences, host settings and finally user overrides, in that order. Accept bounded colors, font choices, layout and marker preferences. Insert text as text nodes. Preserve Unicode clusters, punctuation, intentional spacing and writing direction. Never synthesize spaces between every pair of spans.

Start with DOM text and CSS or SVG markers. Measure visible lines after fonts load. Invalidate on resize, font changes and layout changes. Avoid layout reads during ordinary animation frames. Exercise long lines, bidirectional text and 720p through 4K. Keep active and upcoming lyrics legible without relying solely on color.

## Solo and rests

Highlight the current span. For a basic LRC line this means the entire line. Fill text progressively in reading direction and retain the fill on completed spans. A line-only interval gives an approximate sweep without inferred word times. Compute movement and scrolling from absolute time. After a seek snap to the correct position. With reduced motion keep a static active indicator without a sweep.

Before a line following a gap, approach the first word in reading direction over the last 1500 ms. The marker replaces the rail at the handoff, including the exact boundary. Short gaps use a shorter distance at the same speed. The long-rest countdown occupies one full line immediately above the lyrics it introduces. Reserve that line during layout so the text stays in place at handoff. Reduced motion keeps both indicators static.

For each voice, merge touching or overlapping occupied intervals across its tracks. Find the gap from the previous end or media start to the next start. With no upcoming cue there is no count-in. Start with a configurable minimum gap of 3000 ms and a lead-in of 3000 ms. For an eligible gap the rail drains over at most the lead-in duration, ending at the start of the approach (or at onset when no marker applies). Start no earlier than the gap. Limit width to 7.5 em or 64% of the lane, whichever is smaller. Allow disabling it. These are prototype defaults, not XML requirements.

For the [timing example](timing.md), the 4400 ms rest qualifies. The bar is full at 1600 ms, half at 3050 ms and empty at 4500 ms. The marker then approaches until 6000 ms. The 1000 ms intro is too short. Test gaps of 2999, 3000 and 3001 ms and a seek halfway through a rest.

## Duet

Use separate lanes, role labels, colors and independent markers. Singing in one lane must not cancel the other voice’s upcoming cue. Each entry marker replaces only its own countdown. A different voice can continue counting down. A shared track references both voices. Show the same timed text once in each participating lane. Keep both lanes fixed for the entire duet. Test alternating, simultaneous, shared and returning solo passages. Report unsupported voice counts and ambiguous conflicts clearly. Do not silently drop lyrics. The [0.1 conflict rule](../spec/0.1/README.md#time-and-silence) rejects overlapping assignments to the same voice.
