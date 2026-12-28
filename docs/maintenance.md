# Maintenance policy

| Question | Authoritative source |
| --- | --- |
| What work remains? | GitHub issues and their dependencies |
| Why was an approach chosen? | Decision records |
| How does a version behave? | Versioned specification once available, with executable conformance fixtures |
| How do I verify a change? | CONTRIBUTING.md and npm run check |
| How do I ship it? | [Release playbook](release.md) |

Keep the README as an index. Avoid parallel status tables, copied issue bodies, remote fixture downloads and scheduled external link checks. Update affected examples in the same change.

## Dependency review

Prefer standard APIs and zero runtime dependencies in core and rendering. Before adding a package, document the missing platform capability, alternatives, bundle impact, license, security exposure, update burden and how to remove it. Isolate justified Node XML or ZIP dependencies behind adapters. Avoid implementing a general XML parser. Keep optional archive code out of the default browser import.

Use the committed lockfile and Node 24 LTS for reproducible builds. Keep PR checks deterministic with read-only permissions. Test semantic behavior with local fixtures and fake time. Reserve hardware timing and subjective visual checks for documented smoke runs. Fix flaky checks at their source. Do not mask failures with retries.

## Compatibility

Keep 0.x changes explicit with fixture updates and migration notes. Review real Karamel playback before 1.0. Version the XML contract independently of package releases. Preserve accepted 1.x fixture behavior in compatible releases. New optional features need a defined fallback. Breaking changes require a new major and migration guidance. Retain historical fixtures. Never rewrite expected results just to turn CI green.
