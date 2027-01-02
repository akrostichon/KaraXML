# Release playbook

1. Compare package and format changes independently against the previous tag. Document migrations and known issues. Keep 0.x experimental.
2. Run npm ci and npm run check in a clean checkout. Run applicable conformance and browser smoke tests. Record results with the commit SHA.
3. Inspect npm pack --dry-run from each intended package. Verify exports, licenses, fixture provenance and offline behavior. Keep private packages unpublished.
4. Obtain maintainer approval before tagging or publishing. Record versions and artifacts in GitHub Releases.
5. If a release breaks playback, pause distribution, point consumers to the previous working version, reproduce with a fixture and issue a patch. Never reuse a released version.

## 1.0 qualification checklist ([#17](https://github.com/akrostichon/KaraXML/issues/17))

Attach evidence to the candidate PR. Record both repository SHAs, Node,
npm, OS, browser builds, device, refresh rate and any failed step. Leave
unverified gates open. Repeat affected checks after candidate changes.

- [ ] Compare the candidate with the last shipped contract and packages.
      If no tag exists, use the versioned corpora as the baseline and record
      the absence of a rollback artifact. Keep a working build before rollout.
- [ ] Run the commands below. Check all four [0.1 examples](../spec/0.1/examples/)
      and both [0.2 examples](../spec/0.2/examples/) against their own schemas.
      Compare Node and browser diagnostics with the [historical corpus](../fixtures/0.1/README.md).
      Explain every changed expectation before accepting it.
- [ ] Repeat the [pinned Karamel pilot](karamel-pilot.md#reproduce-the-automated-pilot).
      Require both host success messages. Review [flow evidence](playbooks/review-flow.md)
      against the candidate. Record transport, visual review and full host UI
      coverage separately. The test DOM cannot prove queue advancement.
- [ ] Complete every desktop row below. Attach traces and listening notes.
- [ ] Inspect each dry-run file list, entry point and dependency. Verify
      [MIT code and schemas, CC BY documentation and explicitly marked CC0 data](../LICENSE)
      against the shipped files. Include applicable license texts and attribution.
      Block package publication for private manifests or missing distribution terms.
- [ ] Document unresolved incompatibilities and obtain a separate maintainer
      decision on the 1.0 contract and any artifacts before tagging.

### Migration boundary

For #17 replay the [omitted-end cases](decisions/010-span-timing.md)
with old and new players. Check one-word imports, unspaced scripts,
count-ins and deliberate holds. Record the player version alongside XML.

Keep 0.1 files unchanged for older readers. To author presentation preferences
or clear events, switch to [0.2](../spec/0.2/README.md) and validate again.
The historical unknown-version fixture declares 0.2 and becomes readable by
dual-version readers. Removing clear events can expose suppressed lyrics.
Do not downgrade by rewriting the version alone. Preserve the original pair
for rollback. No 1.0 reader behavior is defined yet.

Record XML version, package versions and the optional [draft ZIP profile](../packages/archive/README.md#draft-archive-profile)
separately. A package update does not upgrade a song. For ZIP fallback use
the same loose XML and MP3 pair. Recheck equivalent playback and local
rejection of malformed archives whenever the profile changes.

### Desktop evidence

Use Node 24, Chrome, Python 3 and Git from a clean checkout in PowerShell.
Stop on any nonzero exit. The pilot has additional prerequisites linked above.

```powershell
git rev-parse HEAD
node --version
npm --version
npm ci
npm run check
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run test:browser
npm pack --dry-run --json --workspaces
py -3 -m http.server 8000 --bind 127.0.0.1
```

| Desktop target | Required evidence                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| Chromium       | Automated browser suite plus steps 1–3                                                               |
| Firefox        | Steps 1–3 on a native build                                                                          |
| Safari         | Steps 1–3 on macOS, serve locally with `python3 -m http.server 8000 --bind 127.0.0.1` after building |

1. Disconnect external networking with loopback available. Open
   [the demo](http://127.0.0.1:8000/apps/demo/) in a fresh tab. Expect Ready
   at zero and no external requests. This prototype checks transport only.
2. With wired audio, run the [click smoke test](../apps/demo/README.md).
   Expect One through Eight aligned with clicks, immediate Seven and Two
   on paused seeks and no growing offset after restart or speed changes.
3. At 60 Hz follow the [sync playbook](playbooks/check-sync.md). Save both
   uninterrupted and post-seek runs. Each must show all 100 onsets,
   P95 ≤30 ms and P99 ≤50 ms. Record dropped frames separately.

Fail the row on any mismatch. A headless run cannot establish audible sync.

### Preparation run at `fcda96a`

On Linux with Node 24.22.3, npm 11.19.1 and headless Chromium 156.0.8078.79,
clean install, root checks and browser suites passed. All 69 parser results
matched. ZIP recovery matched loose input. Host transport and both lyric
flows passed at Karamel-Web `6d7ec00`. A separate loopback-only demo run
observed One through Eight in order without external requests.

The dry run listed seven private 0.0.0 workspaces without bundled license
files. Keep these unpublished. No local release tag was available for
comparison. Native Firefox and Safari, physical listening and 60 Hz traces
remain unverified. This evidence predates the opening card.
