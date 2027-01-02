# Review lyric flow

Watch the local MP4 with wired audio at 1×. Use its upper-right media clock
for the checks below. The recording compares the renderer at exact media
positions. It cannot establish physical audio latency or host integration.

## Reproduce the recording

Use Node 24, desktop Chrome and FFmpeg with libx264 and AAC on PATH. The
review script uses the existing Playwright dependency, a temporary folder
for frames and FFmpeg for local encoding. FFmpeg is optional for normal
builds. From the repository root in PowerShell, run

```powershell
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm ci
npm run check
$clip = Join-Path $env:TEMP ("lyric-flow-" + [guid]::NewGuid() + ".mp4")
node scripts/review-flow.mjs $clip
if ($LASTEXITCODE -eq 0) { Start-Process $clip }
```

The script verifies both modes with the standalone player and the
[synthetic MP3](../../apps/demo/README.md), seeking to 7.2, 2.2, 0 and
1.2 seconds and disposing each player. It checks paged visibility, backward
seeks, clears and signals before encoding. A failed assertion stops capture.
Browser modules load from memory and unexpected requests fail the run.
The video uses those synthetic clicks only in the solo section. The duet
is silent. Frames are sampled at 25 fps, with a cut from just before 11 s
to 18.4 s in the duet.

## Human review

1. **Solo, 1–8 s.** Each click should match the same newly underlined
   phrase on both sides. The left should move smoothly, keeping the next
   entry readable. On the right four lines should stay still and turn
   together at 5 s without a blank frame.
2. **Duet, 4–8 s.** Expect four lines above and two below. At 6 s North
   should turn to White. South's Sustain should remain anchored with
   uninterrupted fill.
3. **Duet, 10–19 s.** Both lanes should clear at 10 s during Blue gate.
   No lyric, marker or countdown should reappear across the cut until
   19 s. At 19 s expect Together in both lanes with roughly one third
   of each countdown left. Both entries should start at 20 s.
4. **Duet, 21–26 s.** At 21 s the new lines should appear immediately
   after the clear. Expect Horizon above five short entries. All five
   should be legible without clipping, overlap or moving the held line.

Pass only if every step holds and both solo treatments are comfortable
to follow. Report the first failing scene, media time and symptom. Record
human acceptance separately from the automated result. The host pilot and
[real-time sync checks](check-sync.md) are separate qualification work.

For an editor, preserve the authored preferences, omitted fields and onset
groups described in the [0.2 round trip](../../spec/0.2/README.md). Never
serialize measured page breaks. Shift both explicit event times exactly once.

## Scrolling intro only

With the same prerequisites and build, export the focused MP4 in PowerShell.

```powershell
$intro = Join-Path $env:TEMP ("scrolling-intro-" + [guid]::NewGuid() + ".mp4")
node scripts/review-flow.mjs $intro --intro
if ($LASTEXITCODE -eq 0) { Start-Process $intro }
```

1. At 0–2 s, expect a centered countdown and no visible lyrics.
2. As the first words rise into view, the countdown should fade in place.
3. At 5 s, expect the first click and the start of the fill on “One lantern”.
   The text should continue upward without a jump or a pause.

Pass only if the countdown stays centered, the words remain readable
and the first highlight matches the click. Report any mismatch by media time.

## Variable spacing and outro

With the same prerequisites and build, export the 25-second solo from PowerShell.

```powershell
$spacing = Join-Path $env:TEMP ("KaraXML-Scrolling-" + [guid]::NewGuid() + ".mp4")
node scripts/review-flow.mjs $spacing --spacing
if ($LASTEXITCODE -eq 0) { Start-Process $spacing }
```

The script generates a short click at each line onset from the same
millisecond values used for the German text. All eight onsets coincide with
video frames. Before encoding, Chromium checks all 625 frames for the
constant upward displacement, absence of a scrolling bar, expected active text and vertical clipping of phrases that fit the viewport.
It also checks for two wrapped phrases and a visible outro at 23 s.

1. **3.00–5.84 s.** Expect the first line at 3.00 s. “Eins.”, “Zwei.” and
   “Los!” should follow closely at 4.40, 4.88 and 5.36 s, each with a click.
2. **5.84–12.40 s.** Read both rows of each long phrase. The first should
   stay readable until 8.40 s. After a 1.60 s pause the next should start
   at 10.00 s and remain fully in view through the fill. Watch the entry marker rise with the text.
3. **12.40–19.00 s.** The four-second rest should have more space than
   the previous pause. The words must keep moving at the same speed. Follow the centered number to “Ein letzter Blick.” at
   16.40 s. The last click should align with “Dann sind wir da.” at 17.60 s.
4. **19.00–25.00 s.** After the last phrase ends, expect the lyrics to
   leave smoothly and a centered “Outro” countdown to show the remaining
   time. At 23 s expect two seconds left with no lyrics visible.

Pass only if the clicks match each entrance, spacing makes the rests easy
to anticipate, and no active words are clipped or jump. Report the first
mismatch by media time. The automated checks cannot judge comfort.

## Qualification record (#50)

The product owner visually accepted the 25-second Hafenfahrt v3 scrolling
preview at revision `131e5b2`. This covers the intro, varied spacing, the
two moving approaches, wrapped phrases and the outro. Preserve the numeric
scrolling countdown and the paged bar.
The product owner also accepted the Phase B comparison covering solo
page turns, independent duet turns, the shared clear and late reveal.

For host coverage see the [pilot](../karamel-pilot.md). Its browser
harness exercises the host JavaScript with local candidate modules.
Physical output latency and the full host UI are outside this recording.
