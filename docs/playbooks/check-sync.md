# Check MP3 synchronization

Use Node 24. From the repository root run `npm ci`, `npm run check` and
`python3 -m http.server 8000 --bind 127.0.0.1`. The deterministic check
samples the injected clock 216,000 times at 60 Hz. It bounds maximum absolute
error at 1 ms and the difference between rendered and media elapsed time
after one hour at 5 ms. Browser measurements stay outside CI.

## Capture a trace

1. Set the display to 60 Hz. Close busy tabs and open
   [the optional trace](http://127.0.0.1:8000/apps/demo/?trace).
   Enter the machine model or CPU, OS and actual refresh rate. Record the
   browser version separately if the user agent omits it.
2. Keep the tab visible. Use Restart at 1× and let playback finish without
   pausing. Copy the JSON below the controls before restarting. It stays
   local. The visual counter replaces the XML cues for this run only.
   Ignore the eight audio clicks during this measurement.
3. Restart, let two seconds play, then seek back to the beginning before
   the first onset. Each seek clears the previous samples. Capture the
   second report. Repeat at 0.75× and 1.25× in separate runs if needed.
4. Save both reports with hardware and browser details. Report missing
   onsets and estimated dropped frames separately. Rerun after interruptions,
   rate changes or backgrounding.

## Read the report

The 100 visual intervals last 90 ms each, starting at 500 ms and ending
at 9500 ms. For each animation callback, compare the rendered onset with
the integer MP3 position (`mediaMs`). The first frame showing each number
contributes one absolute error in media milliseconds. Sort ascending and
take nearest ranks 95 and 99 for a full run. Targets are P95 ≤30 ms and
P99 ≤50 ms. Any missing onset fails the run even if observed percentiles
pass. An empty trace has null percentiles.

`frameMs` is the animation timestamp relative to the browser time origin.
Use successive differences (`gapMs`) to estimate missed refreshes as
max(0, round(gapMs × Hz / 1000) − 1). This estimate includes stalls and
pauses. The frame and media clocks have different origins. Compare their
increments at the recorded speed. Neither clock measures physical output.

## Listen separately

Open the [original click demo](http://127.0.0.1:8000/apps/demo/) with
wired headphones at a comfortable volume. Follow the [smoke test](../../apps/demo/README.md).
Compare One and Eight with their clicks before and after a seek. Log
whether the text leads, coincides or lags and whether the gap grows.
For a direction check temporarily subtract 100 ms from the lookup time
in the demo, rebuild and reload. Text should appear later. Try adding
100 ms for earlier text, then restore the original lookup and rebuild.
Repeat at zero correction. Investigate AudioContext output timestamps
only for a reproducible residual mismatch. See the [timing contract](../timing.md).
