# KaraXML glossary

These terms describe the [0.1 format](../spec/0.1/README.md).
The [examples](../spec/0.1/README.md#complete-examples-and-expected-results)
show how they fit together.

| Term                  | Meaning                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| Song                  | One lyrics document paired with a local MP3 of the same stem.                                                |
| Voice                 | A singer role that can participate in several tracks. Its ID identifies it and its label names it on screen. |
| Track                 | An ordered sequence of lines assigned to a fixed set of voices. All tracks use the same MP3 clock.           |
| Shared track          | One sequence sung by multiple voices together. Each cue is stored once and displayed per voice.              |
| Line                  | A display group of words or individual timed spans.                                                          |
| Word                  | An optional grouping of spans supplied by the author.                                                        |
| Syllable, span or cue | The smallest timed text unit supplied by the author. It can contain an entire line.                          |
| Style                 | A named set of optional visual preferences applied to a track.                                               |
| Media time            | Position within the MP3 in milliseconds, independent of playback speed.                                      |
| Onset                 | The first millisecond when a cue is active.                                                                  |
| Exclusive end         | The first millisecond after the cue stops being active. Adjacent cues can meet at this boundary.             |
| Inferred end          | An omitted end resolved from the next onset on the same track or the MP3 duration.                           |
| Normalized interval   | A start and resolved end expressed in media milliseconds, written as [start,end).                            |
| Rest                  | A period when a voice has no active cue on any of its tracks. The music and other voices may continue.       |

## [0.2 presentation and events](../spec/0.2/README.md)

| Term                | Meaning                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Participating voice | A voice referenced by any track in the song.                                                                                          |
| Lyric flow          | Song-wide choice of continuous upward scrolling or independently turning pages.                                                       |
| Lyric row           | One displayed row after wrapping. The `maxLines` budget covers all lanes together.                                                    |
| Page                | A group of lyrics shown together in one lane. The renderer computes its boundaries.                                                   |
| Line onset          | The start of the first syllable in a line.                                                                                            |
| Clear               | A `clearScreen` event removes earlier lines and their previews and signals across all lanes at `at`.                                  |
| Reveal              | The first instant after clearing when eligible lyrics may appear, optionally specified by `revealAt`. It can coincide with the clear. |
