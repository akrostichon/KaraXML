# Karamel-Web playback pilot

The [original pilot player.js](https://github.com/akrostichon/Karamel-Web/blob/9734b0983e3d90a10bc42fd90320eb87ad13d968/Karamel.Web/wwwroot/js/player.js)
supports CDG and video. Its audio initializer requires CDG bytes. Host PR #142 subsequently added a separate KaraXML mode and lyrics panel. Keep CDG and video initialization unchanged.

## Adapter contract

Serve the browser builds of player, renderer and core as siblings under
`/packages/`. Use the host audio element and a dedicated panel with a height.
For a single local selection use the following calls in the host lifecycle.

```js
import { readPair, attachLyrics } from '/packages/player/dist/host.js';

// During selection, before replacing the current song
const { song, mp3, metadata } = await readPair(Array.from(input.files));
// Host loads mp3 via a local object URL into #audioPlayer.
// After loadedmetadata for this selection, before playback
const binding = attachLyrics(lyricsPanel, song, audioElement, { metadata });
// On replacement, error or disposal, before releasing host media
binding.dispose();
```

- Forward the local ID3 metadata for the [opening screen](../packages/player/README.md#opening-screen). The pinned host predates this option.
- Require one exact same-stem pair, including earlier dots. Report failures
  locally via textContent. No remote lookup, upload or playlist metadata
  containing lyrics. Reject XML above 1 MiB before decoding.
- Discard stale asynchronous results after a new selection. Abort old
  metadata and ended listeners. Let the host own the URL and revoke it
  after clearing the audio source. Clear byteStore before reusing its keys.
- Include the new mode in audio branches for pause, resume, stop, restart
  and position. Restart sets currentTime to zero. The binding samples
  seconds as milliseconds once per frame and on transport changes. Skip
  the CDG animation loop. Reuse the host's OnSongEnded callback once to
  advance the queue and dispose the old binding before mounting the next.

## Reproduce the automated pilot

Use Node 24, Git, Chrome and FFmpeg with libvpx on PATH. From the KaraXML
root in PowerShell with a free sibling directory, run

```powershell
git clone https://github.com/akrostichon/Karamel-Web.git ../Karamel-pilot
git -C ../Karamel-pilot switch --detach 6d7ec003c02b72cea871cab63503f8642b9de299
$env:KARAMEL_ROOT = (Resolve-Path ../Karamel-pilot).Path
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm ci
npm run check
npm run test:browser
```

Use a trusted checkout. The optional test executes its browser modules.
Expect zero exits and `Karamel-Web transport passed` with the revision.
Without KARAMEL_ROOT the local pairing and binding tests still run.

At the pinned revision above, also expect `Karamel-Web lyric flows passed`.
The Chromium test runs the host's actual player.js with the candidate
KaraXML modules served in memory and a simulated file picker. It uses
the synthetic First click pair from host PR #142, adding a clear at 3 s
and reveal at 6 s for both solo modes. Check seeks to 7.1, 1.1, 4 and
6.5 s, restart, replacement, URL disposal and unexpected requests.
This does not update the vendored modules or exercise the Blazor UI.

Chromium 156 on Linux passed the following checks at the original pilot revision.

1. CLI-converted synthetic LRC and demo clicks played on #audioPlayer in
   a test DOM. Seek, restart, media end, replacement with different lyrics,
   frame cancellation and host ownership passed. Missing, mismatched and
   ambiguous selections, invalid UTF-8, malformed and oversized XML failed
   locally as expected. Browser requests were intercepted in memory.
2. On the same element the unmodified host module played synthetic empty CDG
   packets with the clicks. Pause, seek, restart and disposal passed. A
   generated blue WebM played and paused in video mode. Both modes forwarded
   synthetic ended events to a callback spy and ran
   disposal in the host lifecycle.

This checks transport behavior. CDG image fidelity, Blazor file selection
and automatic queue advancement through a new host mode remain outside
this run.
