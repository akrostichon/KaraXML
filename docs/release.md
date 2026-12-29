# Release playbook

1. Compare package and format changes independently against the previous tag. Document migrations and known issues. Keep 0.x experimental.
2. Run npm ci and npm run check in a clean checkout. Run applicable conformance and browser smoke tests. Record results with the commit SHA.
3. Inspect npm pack --dry-run from each intended package. Verify exports, licenses, fixture provenance and offline behavior. Keep private packages unpublished.
4. Obtain maintainer approval before tagging or publishing. Record versions and artifacts in GitHub Releases.
5. If a release breaks playback, pause distribution, point consumers to the previous working version, reproduce with a fixture and issue a patch. Never reuse a released version.
