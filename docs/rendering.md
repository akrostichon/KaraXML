# Rendering behavior

Preserve the active text, upcoming line and singer identity across seeks. Text and timing are portable. A minimal third-party player may choose simpler visuals. The behavior below targets the reference renderer.

## Layout and styles

Apply defaults, document preferences, host settings and finally user overrides, in that order. Accept bounded colors, font choices, layout and marker preferences. Insert text as text nodes. Preserve Unicode clusters, punctuation, intentional spacing and writing direction. Never synthesize spaces between every pair of spans.

With `marker="none"`, omit the progressive fill, underline, highlight and short entry marker. Keep `aria-current` and scrolling. A long countdown is separate and can still be disabled with `countIn: false`.

Start with DOM text and CSS or SVG markers. Measure visible lines after fonts load. Invalidate on resize, font changes and layout changes. Avoid layout reads during ordinary animation frames. Exercise long lines, bidirectional text and 720p through 4K. Keep active and upcoming lyrics legible without relying solely on color.

## Presentation and page changes

Follow the [0.2 presentation rules](../spec/0.2/README.md) for both reader
versions. A scrolling solo moves as a single strip at constant speed.
The centered number fades as the next entrance approaches. The short
entry marker travels with its lyric. Disable both with `countIn: false`.
Reduced motion steps through the strip. Authored clears use their own
reveal times. Paged solos and duets hold the visible rows until
a page finishes. Both copies of shared text count against the same budget.
Reserve the indicator rows separately. Reallocate space only when both lanes
can turn safely. For a line taller than the budget, follow its measured
fragments in reading order. An authored clear hides both lanes, including
previews and indicators, until the timeline's reveal.

See [review lyric flow](playbooks/review-flow.md) for a reproducible comparison.

## Solo and rests

Highlight the current span. For a basic LRC line this means the entire line. Fill text progressively in reading direction and retain the fill on completed spans. A line-only interval gives an approximate sweep without inferred word times. Compute movement and scrolling from absolute time. After a seek snap to the correct position. With reduced motion keep a static active indicator without a sweep.

Choose one indicator per voice from the full gap length. A seek or the passage of time never changes the choice. Merge touching or overlapping occupied intervals across the voice's tracks. Measure from the previous end or media start to the next start. Touching lines have no entry indicator. The outro clock is separate.

- For gaps of at least 3000 ms, show a centered number in scrolling mode throughout the revealed gap. In paging mode, drain a bar over the final 3000 ms. Reserve a full row immediately above its target. Center the rail and limit its width to 7.5 em or 64% of the lane, whichever is smaller.
- For shorter gaps before a line, approach the first word in reading direction during the final 1500 ms. Use a shorter distance for shorter gaps.

Clamp both windows to the gap. Reduced motion keeps the selected indicator static. The threshold and countdown duration are configurable prototype defaults. Indicators can be disabled.

For the [timing example](timing.md), the 4400 ms rest qualifies. In paging mode the bar is full at 3000 ms, half at 4500 ms and gone at 6000 ms. The 1000 ms intro uses only the entry marker. Test gaps of 2999, 3000 and 3001 ms and a seek halfway through a rest.

## Spacing and the end of a scrolling solo

Choose one speed per layout, initially 18% of the viewport per second.
Set row positions from onset time times speed, with a preferred onset
at 54% of viewport height. Reserve measured wrapping space and pack close
entries without overlap. Constrain speed for held lines and dense runs.
The whole strip moves by media time times speed, including before the
first entrance, during rests and after the last release. Seeks reconstruct
the same position. An unusually short intro can start with words already
visible. Oversized lines and incompatible density and hold constraints
need editor warnings because one speed cannot guarantee visibility.

Once the last line has left the viewport, show the centered Outro clock
through the remaining audio. Respect
disabled indicators, reduced motion and authored blanks. An omitted last
end resolves to media duration, leaving no time for an animated exit.
Set an explicit final end when authoring an instrumental tail.

## Duet

Use separate lanes, role labels, colors and independent markers. Singing in one lane must not cancel the other voice’s upcoming cue. Select the indicator separately per voice. A short gap in one lane may show a marker during a long countdown in the other. A shared track references both voices. Show the same timed text once in each participating lane. Keep both lanes fixed for the entire duet. Test alternating, simultaneous, shared and returning solo passages. Report unsupported voice counts and ambiguous conflicts clearly. Do not silently drop lyrics. The [0.1 conflict rule](../spec/0.1/README.md#time-and-silence) rejects overlapping assignments to the same voice.

## Renderer internals

Import the public API from `renderer/dist/index.js`. Ship its full module graph, including sibling JavaScript files. The renderer samples one timeline per frame and gives each participating voice a lane. One observer invalidates the combined layout on resize. Font changes also rebuild the plans.

- `pages.ts` packs rows into independent pages with a shared budget. `scroll.ts` positions the strip from absolute media time.

- `styles.ts` resolves preferences and `lyrics.ts` builds text nodes with typed marker and countdown metadata.
- `layout.ts` reads geometry before writing direction styles. Its wrapped-line calculations are tested without a browser.
- `highlighting.ts` visits crossed onsets and tracks the one current span allowed per voice.
- `countin.ts` positions the entry marker or countdown using cached measurements and the core gap policy.
