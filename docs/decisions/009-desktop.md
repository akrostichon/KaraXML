# ADR 009 — Electron for the offline Windows editor bootstrap

## Status and date

Selected for #65 on 2027-01-02. The product owner approved a technical comparison with runtime testing limited to Electron.

## Context and constraints

#18 needs local playback on Windows without a server. #65 compares deployment and maintenance costs across two shells. The
[Electron probe](../../apps/editor/README.md) displays media time only. Lyric rendering, transport calibration, project
recovery (#68) and syntax or timing changes (#64, #79) are outside this decision.

## Options considered

| Concern             | Electron 45.8.3                                                                                                                                                                                  | Tauri 2                                                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Offline Windows     | Ships a known Chromium and Node pair. Stage the runtime before disconnecting.                                                                                                                    | Uses WebView2. Check for Evergreen or ship an offline installer or fixed runtime. A download bootstrapper fails on a disconnected machine missing WebView2.                                                        |
| Distribution cost   | Upstream [Windows x64 ZIP](https://github.com/electron/electron/releases/tag/v45.8.3) reported 158,593,296 bytes by HTTP HEAD.                                                                   | Small shell if the runtime exists. [Tauri estimates](https://v2.tauri.app/distribute/windows-installer/#webview2-installation-options) about 127 MB extra for the offline installer or 180 MB for a fixed runtime. |
| Tooling and updates | Existing npm/TypeScript toolchain. Track [supported majors](https://www.electronjs.org/docs/latest/tutorial/electron-timelines), patch Chromium and Node by updating the pin and redistributing. | Add Rust, Cargo lockfile, MSVC and SDK. Evergreen updates separately and can change timing between machines. Fixed builds need explicit runtime patches.                                                           |
| Rights              | MIT plus Chromium and bundled third-party notices.                                                                                                                                               | MIT or Apache-2.0 framework plus Microsoft WebView2 redistribution terms and crate notices.                                                                                                                        |
| Isolation           | Sandboxed web content, no Node bridge, fixed resources only.                                                                                                                                     | Use no filesystem or shell plugins, minimal command capabilities and a restrictive CSP.                                                                                                                            |

These are runtime inputs, not measured final installer sizes. Neither option
requires a network updater. Review notices, signing and security patch delivery
before distribution. Use signed offline replacements for disconnected machines.

## Decision and rationale

Use Electron for predictable engine versions and fewer build toolchains. Accept
the download and patch burden. Keep the host in one private workspace. Only
the main entry imports Electron and reads two fixed assets. A nonpersistent
session rejects other requests except local media blobs. Deny navigation,
popups, downloads and permission requests. The browser receives a user-selected
File, never a path API. Replacing it releases the old object URL. No preload,
IPC, remote UI or core changes are required.

Both candidates use HTML audio currentTime. The event-driven readout is a
coarse diagnostic, not a scheduling clock. On Linux, Electron passed two
offline page reloads in separate processes with the same four-second synthetic
MP3, advancing past 500 ms and seeking paused to 2000 ms within 1 ms.
The headless test used a disabled OS sandbox and no audio device. This
demonstrates media progression only. Tauri CLI 2.13.1 staged the same assets
outside the repository but stopped at missing Cargo. Linux WebKit would not
qualify Windows WebView2. Tauri playback was not tested.

The product owner reported successful offline Electron use on Windows and
probe readings of 538 ms and 507 ms across two launches. Both exceed the
500 ms playback progress threshold. They do not measure launch or audio
latency. With the selected host working offline, a second Windows toolchain
would add setup cost without resolving a remaining deployment requirement.

## Compatibility, maintenance and reversal cost

Repeat the Windows Electron probe after engine updates. Revisit if WebView2 is guaranteed on target machines,
distribution size dominates or playback differs. Switching replaces the shell
and its security tests while keeping the browser module. No format migration.
