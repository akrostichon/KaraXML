# Local MP3 playback

With Node 24, run `npm ci` and `npm run build --workspace packages/player`
from the repository root. Serve the repository over HTTP. Keep the three
sibling packages and their dist directories together for relative ESM imports.

```js
import { parse } from '/packages/core/dist/browser.js';
import { createPlayer } from '/packages/player/dist/index.js';

const result = parse(xmlText);
if (!result.ok) throw new Error(result.error.code);
const player = createPlayer(host, result.value, mp3File);
// Native controls appear after metadata and layout. From a user gesture
// after loading, the host can also call player.audio.play().
// On teardown or before replacing the song
player.dispose();
```

Give the host a height. Pass one local MP3 File or Blob. The player owns
its audio element and object URL. Decode or interval errors appear in the
panel. Use dispose even after an error. See the [example](example.html)
for file selection with the existing synthetic demo clicks.

## Host-owned playback

```js
import { createRenderer } from '/packages/renderer/dist/index.js';

const view = createRenderer(host, song, durationMs, () => audio.currentTime * 1000);
view.renderAt();      // sample on host frames and transport changes
view.renderAt(1500);  // deterministic preview in milliseconds
view.dispose();       // leaves host audio alone
```

Use a validated Song and known duration. The renderer lays out chronological
lines once, exposes voice labels on groups and marks active spans with
aria-current and a double underline. Scrolling snaps without animation.
Geometry is refreshed on resize and font loading. Separate duet lanes,
moving markers and rest bars are later features.

Run `npm run check` then `CHROME_BIN=/usr/bin/chromium npm run test:browser`
on Debian. The integration test converts original synthetic LRC via the
compiled CLI and uses the existing demo MP3 in Chromium.
