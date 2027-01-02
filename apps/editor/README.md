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

## Prepare the disposable Tauri comparison online

For the comparison only, install [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/)
including Visual Studio Build Tools with Desktop development with C++, Windows SDK,
Rust stable MSVC (1.92 or newer) and WebView2 Evergreen. Use a fresh PowerShell
session after installing tools, before the commands above. Outside the checkout,
build exactly the same HTML and compiled browser module with the stock CLI.
Disable the generated build hook because the web files are already built.

```powershell
$probe = Join-Path $env:TEMP "tauri-$([guid]::NewGuid())"
New-Item -ItemType Directory -Path "$probe\web" -Force
Copy-Item apps\editor\index.html,apps\editor\dist\renderer.js "$probe\web"
Push-Location $probe
npm exec --yes --package=@tauri-apps/cli@2.13.1 -- tauri init --ci -A kara-probe -W KaraXML -D ../web
node -e "let c=require('./src-tauri/tauri.conf.json');c.identifier='org.karaxml.probe';delete c.build.beforeBuildCommand;require('fs').writeFileSync('src-tauri/tauri.conf.json',JSON.stringify(c))"
npm exec --yes --package=@tauri-apps/cli@2.13.1 -- tauri build --no-bundle
Pop-Location
$tauri = "$probe\src-tauri\target\release\app.exe"
Get-Item $tauri
```

Expect all commands to succeed. Use only the synthetic file in this temporary
default Tauri shell. It evaluates playback, not production isolation.

## Offline acceptance (pending on Windows)

1. Disconnect networking. Run `npm start -w apps/editor`. Expect one KaraXML Editor
   window with an empty picker and no download prompt.
2. Select the printed MP3 path and press Play. Expect a steady tone and increasing
   milliseconds. Pause, seek near the middle and resume. Expect the counter near
   2000 ms and sound continuing from there. Pausing must stop the counter.
3. Close the window, wait for exit and repeat steps 1–2. Expect an empty picker
   and successful playback after selecting the same file.
4. Repeat steps 1–3 using `& $tauri` instead of npm. Record the Windows build,
   WebView2 version and any difference in startup, playback or seeking.
5. Still offline, run `Push-Location apps\editor`, `node probe.mjs $mp3`, then
   `Pop-Location`. Expect two progress readings above 500 ms and exit code zero.
   This automated Electron check also tests blocked fetches and a paused seek.

Pass only if both hosts meet every playback expectation and the Electron assertions
pass. Record any failure by host and step. This does not qualify audio latency or
a clean offline installer.
