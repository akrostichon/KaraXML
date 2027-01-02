# Timing contract for the prototype

See the [0.1 specification](../spec/0.1/README.md) and [glossary](Glossary.md). This example illustrates the timing rules.

```xml
<song xmlns="https://github.com/akrostichon/KaraXML" version="0.1">
  <voices><voice id="lead" label="Lead"/></voices>
  <tracks>
    <track id="solo" voices="lead">
      <line>
        <word><syllable start="1000">Hel</syllable><syllable start="1250" end="1600">lo</syllable></word>
      </line>
      <line><syllable start="6000">Here we go!</syllable></line>
    </track>
  </tracks>
</song>
```

A syllable is the smallest **timed text span** supplied by the author. A basic LRC line becomes one syllable. Inline timestamps split it into smaller spans. Words group spans when linguistic boundaries are known. Lines and words derive their bounds from children.

- Use integer milliseconds from media start. Include the start and exclude the end.
- An omitted end uses the next syllable start in the same track. For the last span use the MP3 duration. Without a known duration keep the final end unresolved until metadata arrives. Reject nonpositive resolved intervals.
- Playback caps each omitted interval at 2500 ms unless the trimmed text contains whitespace. This applies equally to basic and Enhanced LRC imports. Preserve the original text and missing ends. Use playback bounds for rests and countdowns. The parser still validates the full document intervals. See [ADR 010](decisions/010-span-timing.md).
- In the example the first span ends at 1250 ms. The explicit end at 1600 ms creates a 4400 ms rest. Without it the second span would have a document end of 6000 ms and stop playing at 3750 ms. Preserve empty LRC timestamps as boundaries for the preceding span.
- Measure rests across all tracks assigned to each voice, including shared parts. Keep one shared cue in the timeline and show it in each participating lane.
- A positive offset delays lyrics. A device correction of +100 ms samples the timeline at media time minus 100 ms. An editor shift adds 100 ms to explicit timestamps once. Never bake device settings into exported lyrics.

## Import and edge cases

Convert each timestamped LRC text span to one syllable. A basic line stays intact. Inline marks delimit smaller spans. Expand repeated line timestamps, scale fractional seconds by their precision and apply source offset once. Preserve spaces and punctuation across inline boundaries. Escape XML text. Empty marks close the preceding span without creating a visible cue. Never infer linguistic divisions or distribute missing timestamps by character count.

Keep each track ordered. Different tracks may overlap across independent voices. Use nonnegative safe integers for timestamps. Reject invalid numbers and report ambiguous or conflicting same-track data instead of silently discarding it. Reject duplicate starts within a track and overlapping spans assigned to the same voice.

| Media time                      | Expected state for the example |
| ------------------------------- | ------------------------------ |
| 999                             | Before first cue               |
| 1000 to 1249                    | Hel                            |
| 1250 to 1599                    | lo                             |
| 1600 to 5999                    | Rest                           |
| 6000 until media end, exclusive | Here we go!                    |

A global editor shift must preview the result, reject negative timestamps atomically and allow undo. Test both signs and verify that an omitted end remains omitted. A final interval stays bounded by the media duration.

## Clock and buffering

Wait for metadata, playable data and a user playback gesture. Prepare the first layout before starting. During playback read the absolute media position on each animation frame. Never integrate elapsed frame deltas or multiply media time by playback rate again. Freeze on pause or stall, resample on seek, resume, rate change and tab return. A late frame must jump directly to current state. Test 0.75×, 1× and 1.25×.

## Verification levels

Follow the [sync playbook](playbooks/check-sync.md) to record a local trace.

1. **Required deterministic tests.** Use an injected clock, explicit fixture expectations and sample boundaries at −1, 0 and +1 ms. Include backward seeks, independent tracks, an hour of simulated time and dropped frames. Target ≤1 ms computational error and ≤5 ms accumulated error against absolute media time.
2. **Diagnostic browser run.** With 100 known onsets in a foreground 60 Hz tab, record the first frame showing each cue and its sampled media position. Sort absolute differences from intended onset. Use nearest-rank P95 ≤30 ms and P99 ≤50 ms as targets. Report missing cues separately as failures, plus frame gaps, browser, hardware, rate and refresh. Repeat after seeking.
3. **Perception check.** Pair original audible clicks with visible transitions on wired output. Check early and late cues. Frame timestamps alone cannot measure sound at the ear. Try a temporary ±100 ms calibration to confirm direction and reset it. Investigate AudioContext output timing only for reproducible residual problems. Keep hardware measurements outside required CI.
