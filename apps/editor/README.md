# Windows desktop probe (#65)

This is a development build. Reopen means selecting the same MP3 again.
There is no project store, automatic path recovery, installer or updater.
See [ADR 009](../../docs/decisions/009-desktop.md).

## Prepare online

Use Windows 11 x64, Node 24 LTS with npm, Git, FFmpeg with libmp3lame on PATH,
and an audio output at low volume. In PowerShell from a clean checkout of this PR run

```powershell
npm ci
npm run build -w apps/editor
node .\node_modules\electron\install.js
$mp3 = Join-Path $env:TEMP "kara-$([guid]::NewGuid()).mp3"
ffmpeg -v error -f lavfi -i "sine=frequency=440:duration=4" -codec:a libmp3lame $mp3
$mp3
```

Electron downloads its runtime once during preparation. Keep the same shell and checkout.
Use the generated tone for both runs. No song is uploaded or committed.

## Offline Electron regression check

1. Disconnect networking. Run `npm start -w apps/editor`. Expect one KaraXML Editor
   window with an empty picker and no download prompt.
2. Select the printed MP3 path and press Play. Expect a steady tone and increasing
   milliseconds. Pause, seek near the middle and resume. Expect the counter near
   2000 ms and sound continuing from there. Pausing must stop the counter.
3. Close the window, wait for exit and repeat steps 1–2. Expect an empty picker
   and successful playback after selecting the same file.
4. Still offline, run `Push-Location apps\editor`, `node probe.mjs $mp3`, then
   `Pop-Location`. Expect two progress readings above 500 ms and exit code zero.
   This automated Electron check also tests blocked fetches and a paused seek.

Pass if all playback expectations and automated assertions hold. Record the
Windows build and failing step otherwise. This does not qualify audio latency
or a clean offline installer.
