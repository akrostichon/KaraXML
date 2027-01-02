# Optional offline ZIP input (#16)

After the workspace build, import the archive module only when opening a local ZIP.
For example, from a browser app served at the repository root, with a selected
`File`, a player host and the [player](../player/) already imported,

```js
const { loadArchive } = await import('./packages/archive/dist/index.js');
const { song, mp3 } = await loadArchive(file);
const player = createPlayer(host, song, mp3);
// When leaving the song
player.dispose();
```

The loader rejects on any failure. It uses the same browser XML reader as loose
files. No uploads, disk extraction, object URLs or persistent handles are needed.
Release references to the returned data when finished. Optional backgrounds
are a Map of local filenames to typed blobs. Media signatures are checked.
Actual decoding belongs to the consuming audio or image API. No background
display or XML image reference is defined here.

## Draft archive profile

- One root `song.kara.xml` and matching `song.mp3` (same arbitrary stem).
  Additional root files may be PNG or JPEG with lowercase extensions.
  UTF-8 names up to 255 bytes start with a letter or digit and permit letters,
  marks, digits, spaces, dots, underscores and hyphens. Reject duplicates after
  NFC normalization and lowercasing. No directories, traversal, URLs or SVG.
- At most 16 entries, 64 MiB input, 64 MiB total expanded and 100:1 expansion
  per entry. Expanded limits are 1 MiB XML, 48 MiB MP3 and 8 MiB per image.
- Classic single-disk ZIP, stored or raw DEFLATE, contiguous files in directory
  order, optional signed data descriptors, no encryption or archive comment.
  The native DecompressionStream API with deflate-raw is required for compressed
  entries. This keeps the default player and dependency tree unchanged. Maintain
  the narrow record checks and CRC tests when extending this profile.

Run `npm test -w packages/archive` for synthetic records. After `npm run build`,
run `npm run test:browser -w packages/archive` with Chrome configured as in
[Contributing](../../CONTRIBUTING.md) to compare loose and packaged input.
