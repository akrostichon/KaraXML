# Maintenance policy

| Question                    | Authoritative source                                                         |
| --------------------------- | ---------------------------------------------------------------------------- |
| What work remains?          | GitHub issues and their dependencies                                         |
| Why was an approach chosen? | Decision records                                                             |
| How does a version behave?  | Versioned specification once available, with executable conformance fixtures |
| How do I verify a change?   | CONTRIBUTING.md and npm run check                                            |
| How do I ship it?           | [Release playbook](release.md)                                               |

Keep the README as an index. Avoid parallel status tables, copied issue bodies, remote fixture downloads and scheduled external link checks. Update affected examples in the same change.

## Dependency review

Prefer standard APIs and zero runtime dependencies in core and rendering. Before adding a package, document the missing platform capability, alternatives, bundle impact, license, security exposure, update burden and how to remove it. Isolate justified Node XML or ZIP dependencies behind adapters. Avoid implementing a general XML parser. Keep optional archive code out of the default browser import.

Use the committed lockfile and Node 24 LTS for reproducible builds. Keep PR checks deterministic with read-only permissions. Test semantic behavior with local fixtures and fake time. Reserve hardware timing and subjective visual checks for documented smoke runs. Fix flaky checks at their source. Do not mask failures with retries.

## Compatibility

Keep 0.x changes explicit with fixture updates and migration notes. Review real Karamel playback before 1.0. Version the XML contract independently of package releases. Preserve accepted 1.x fixture behavior in compatible releases. New optional features need a defined fallback. Breaking changes require a new major and migration guidance. Retain historical fixtures. Never rewrite expected results just to turn CI green.

## XML dependencies

Node 24 lacks DOMParser. Only the Node entry point imports saxes (ISC) and
its xmlchars dependency (MIT). Its namespace-aware events avoid a second
DOM implementation. The browser uses native DOMParser. The shared validator
and browser module import neither dependency. Review parser security fixes
and rerun malformed input and whitespace cases when updating. The Node-only
tsconfig skips declaration checks because saxes 6 has incompatible generic
constraints with TypeScript 5.9. Application sources remain strict. Remove
that exception when the declarations are fixed. A future native Node parser
can replace the adapter if the same corpus passes.

Playwright Core (Apache-2.0) is development-only. It drives installed Chromium
without downloading a browser. Review browser protocol compatibility on
updates. It can be removed with the browser test driver if replaced by
equivalent request monitoring and parity checks. Both dependencies are
pinned in the manifests and lockfile.

## Node coverage baseline

Node 24.22.3, after the #32 formatting pass. Percentages sum covered counts over
total counts for loaded application files in Node's native test coverage event.

| Component    |  Lines | Branches | Functions |
| ------------ | -----: | -------: | --------: |
| Core         |  99.50 |    95.42 |    100.00 |
| Converter    | 100.00 |    85.33 |    100.00 |
| CLI          |  93.10 |    60.00 |    100.00 |
| Demo helpers |  55.74 |    96.15 |     85.71 |
| Overall      |  91.96 |    91.85 |     96.55 |

The proposed line targets (95% core and timing, 90% converter and validation,
85% CLI and overall) are met, including timeline at 97.50% and validation at 100%.
No threshold is agreed or enforced. Review CLI error branches and demo tracing
before adopting gates. Recheck the experimental reporter API on Node upgrades.

The run includes workspace and schema tests. Count source TypeScript once,
except for the CLI where subprocesses exercise the JS launcher and compiled JS.
Exclude test code, dependencies, other generated copies and unloaded files.
Browser XML, player, renderer and demo UI are outside this denominator.
Track parser parity and player/renderer behavior separately via
`npm run test:browser`. Browser percentages and hardware timing remain unmeasured.

## Dependency triage

Dependabot checks the root npm workspace lock and Actions weekly. Review grouped
minor and patch changes, major upgrades individually, and security alerts promptly.
The read-only weekly audit also supports manual dispatch. For a failure, distinguish
registry outages from advisories. Inspect affected versions with `npm explain <package>`,
assess production versus tooling exposure, follow SECURITY.md for sensitive findings,
and review a minimal upgrade with clean checks and browser tests. Document mitigations
and a follow-up date if no fix exists. Require maintainer review before merging.
