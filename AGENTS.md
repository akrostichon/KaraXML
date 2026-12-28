# Working on KML

Read README.md for timing semantics and CONTRIBUTING.md for verification. Keep one issue per change where practical. Write code and docs in English. Use strict TypeScript and browser ESM. Keep core independent of DOM, audio transport and wall clocks. Pass media time into pure functions.

Start a behavior change with a failing local fixture or test. Preserve existing compatibility fixtures. Never send local songs to a service. Explain any dependency and its maintenance cost. Run npm run check and report anything unverified. Do not publish packages or edit Karamel-Web as part of a KML change.
