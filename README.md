# KaraXML · Karaoke Markup Language

KaraXML pairs one local MP3 with a human-readable `.kara.xml` file. [Karamel-Web](https://github.com/akrostichon/Karamel-Web) is the first planned host. The [0.2 draft](spec/0.2/README.md) and 0.1 share a [browser and Node parser](packages/core/README.md). Start with the [product scope](docs/vision.md) and [architecture](docs/architecture.md). The [click demo](apps/demo/README.md) follows a local MP3 using a disposable XML fixture. See [CONTRIBUTING.md](CONTRIBUTING.md) to run it.

## Writing a song

Use the [command line](packages/cli/README.md) to convert local LRC files and validate KaraXML.
Play a validated song with the [local player or standalone renderer](packages/player/README.md).
In JavaScript, use the [LRC converter](packages/converter/README.md)
to turn LRC text into KaraXML 0.1. The `convertLrc` function preserves line
and inline timestamps, including empty marks that signal pauses.

Read the [0.1 XML specification and examples](spec/0.1/README.md) and
[glossary](docs/Glossary.md). A syllable may cover a whole line. Words
and lines inherit their bounds from their children. A missing end uses
the next start on the same track or, for the last cue, the MP3 duration
once known. [Playback](docs/timing.md) limits that interval to 2500 ms
unless the trimmed span contains whitespace. Set an explicit end for a
long hold or an exact rest. The start is
inclusive and the end exclusive.

## Working from an issue

Read [AGENTS.md](AGENTS.md) and the [implementation playbook](docs/playbooks/implement-issue.md). The playbook maps every issue to its relevant documents. No chat history or local agent plugins are required.

## Delivery plan

GitHub issues own task status and dependencies. Phase numbers group outcomes. Independent tasks may overlap.

| Phase | Exit criterion                                                       | Work                                                                                                                                                                                                                    |
| ----- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0    | A clean checkout builds and contributors have a review checklist     | [#1](https://github.com/akrostichon/KaraXML/issues/1) [#2](https://github.com/akrostichon/KaraXML/issues/2)                                                                                                             |
| M1    | A singer can follow a local MP3 through pause, seek and rate changes | [#3](https://github.com/akrostichon/KaraXML/issues/3) [#4](https://github.com/akrostichon/KaraXML/issues/4)                                                                                                             |
| M2    | Independent implementations can reproduce the fixture timelines      | [#5](https://github.com/akrostichon/KaraXML/issues/5) [#6](https://github.com/akrostichon/KaraXML/issues/6) [#7](https://github.com/akrostichon/KaraXML/issues/7) [#8](https://github.com/akrostichon/KaraXML/issues/8) |
| M3    | LRC converts to validated XML without inventing timestamps           | [#9](https://github.com/akrostichon/KaraXML/issues/9) [#10](https://github.com/akrostichon/KaraXML/issues/10)                                                                                                           |
| M4    | Karamel plays a converted solo song with scrolling and a marker      | [#11](https://github.com/akrostichon/KaraXML/issues/11) [#12](https://github.com/akrostichon/KaraXML/issues/12) [#13](https://github.com/akrostichon/KaraXML/issues/13)                                                 |
| M5    | Both singers get accurate cues, including rests and unison           | [#14](https://github.com/akrostichon/KaraXML/issues/14) [#15](https://github.com/akrostichon/KaraXML/issues/15)                                                                                                         |
| M6    | Offline ZIP works and 1.0 readiness is documented                    | [#16](https://github.com/akrostichon/KaraXML/issues/16) [#17](https://github.com/akrostichon/KaraXML/issues/17)                                                                                                         |
| M7    | Editor discovery after player feedback                               | [#18](https://github.com/akrostichon/KaraXML/issues/18)                                                                                                                                                                 |

## Design references

- [Timing rules, XML example and synchronization tests](docs/timing.md)
- [Lyrics, markers, pauses and duets](docs/rendering.md)
- [Decision records](docs/decisions/README.md)
- [Maintenance and compatibility](docs/maintenance.md)
