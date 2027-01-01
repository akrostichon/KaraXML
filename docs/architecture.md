# Architecture and ownership

This is a target dependency map. Create a workspace only when an issue needs it. Private workspace names and interface sketches remain provisional until the pilot.

| Area                | Owns                                                                                          | Dependency boundary                                          |
| ------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| spec/ and fixtures/ | Versioned XML semantics, XSD and portable examples with expected results                      | No TypeScript or browser requirement                         |
| packages/core       | XML adapter boundary, model, diagnostics, semantic validation, normalized timeline and lookup | Pure calculation modules accept data and integer media times |
| packages/renderer   | Layout, accessible text, animation and lifecycle                                              | Core and injected time source                                |
| packages/player     | Local MP3 loading, controls and standalone convenience API                                    | Renderer and native browser audio                            |
| packages/converter  | LRC decoding and deterministic XML serialization                                              | Core model, no filesystem                                    |
| packages/cli        | Paths, UTF-8 I/O, overwrite protection, exit codes                                            | Converter and core                                           |
| packages/archive    | Optional ZIP input and resource resolution                                                    | Separate entry point outside default playback bundle         |
| apps/               | Demo and eventually editor                                                                    | Consume public interfaces                                    |

## From file to frame

1. Pair `song.kara.xml` with `song.mp3`. Use `companionMp3Name` on the basename to replace the entire suffix, preserving earlier dots. For ZIP use one root `song.kara.xml` and matching MP3. Resolve permitted relative assets locally. See [security guidance](../SECURITY.md).
2. Decode with a platform adapter. Reject unsafe input before expansion. Validate structure and semantics separately. Return stable diagnostic codes and element paths. Preserve text exactly. Never rely on DOM nodes in the timeline.
3. Resolve the last open interval once duration is known. Index intervals per track for direct seeks. Group tracks by voice when deriving gaps.
4. The host samples its audio clock and calls renderAt(mediaMs). A standalone player supplies the same input. A pure stateAt(mediaMs) returns active and upcoming spans and rest state independent of call order. See [timing](timing.md).
5. Reuse measured geometry and update only visual state. On disposal cancel callbacks, detach listeners and release resources owned by the instance. Never stop or revoke host-owned media on renderer disposal.

## Karamel pilot

In the separate akrostichon/Karamel-Web checkout, confirm the current lifecycle in Karamel.Web/wwwroot/js/player.js before proposing edits. Adapt audioElement.currentTime from seconds to milliseconds exactly once. Reuse seek, pause, restart and song-change events. Keep the existing CDG and video paths independent. Missing companions should produce a useful local error without uploading files.

Record the tested host revision, import path, cleanup behavior and regression results in #13. Keep host patches in their own PR. A KaraXML-only checkout can test the adapter contract with a fake clock.
See the [Karamel-Web pilot](karamel-pilot.md) for the adapter and reproducible host checks.

## XML safety and portability

Follow the [0.1 XML contract](../spec/0.1/README.md) for syntax, namespace and version. Assign unique, deterministic IDs to referenced objects. Reject unknown major versions and dangling references. Keep style values on an allowlist. Reject DTDs, external entities, executable markup and remote loads by default. Bound input sizes before parsing. For archives enforce entry, expansion and total size limits, reject duplicate normalized paths, absolute paths and traversal, and test cleanup after errors.

## Workspace commands

- `npm run check` runs each private workspace’s `typecheck`, `test` and `build` scripts under `packages/*` and `apps/*`, plus schema tests in `spec/`. npm skips missing scripts, so register new tests. Run `npm run test:browser` separately after building.
- Workspaces extend `tsconfig.base.json` (strict ESM) and set their own inputs and outputs. Core compiles its Node adapter separately to isolate Node typings.
- CLI tests run the built executable. Other workspace unit tests use source. npm doesn’t guarantee dependency order. Declare build dependencies and compile prerequisites locally (e.g. project references with `tsc -b`). Verify each workspace builds independently without existing `dist` files.
