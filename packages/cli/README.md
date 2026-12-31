# Convert and validate local files

Use Node.js 24 with npm from the repository root. The CLI builds its
[converter](../converter/README.md) and [core](../core/README.md)
dependencies. No global installation or MP3 is required.

```sh
npm ci
npm run build --workspace packages/cli
npm exec --offline -- karaxml --help
```

This Bash example uses original synthetic text written for KaraXML #10.
It creates a temporary directory so the commands can be repeated safely.

```sh
dir=$(mktemp -d)
printf '%s\n' '[00:01]Blue <00:01.5>kite' '[00:02]' '[00:04]Fly!' > "$dir/My song.lrc"
npm exec --offline -- karaxml convert "$dir/My song.lrc"
npm exec --offline -- karaxml validate "$dir/My song.kara.xml" --duration-ms 5000
```

Conversion writes UTF-8 XML next to the input. The empty mark closes
“kite” at 2000 ms. Validation resolves “Fly!” to 4000–5000 ms.
Both commands accept a positive integer duration in milliseconds.
Without it, omitted final ends remain unresolved. Validation never
edits the document, and conversion preserves omitted ends.

Use `-o PATH` or `--output PATH` to choose another `.kara.xml` file.
Conversion validates before writing and refuses existing files unless
you pass `--force`. Inputs must be regular UTF-8 files up to 1 MiB.
Diagnostics on stderr include the file and, where available, the LRC
line or XML element path.

| Exit | Meaning                                       |
| ---- | --------------------------------------------- |
| 0    | Success or help                               |
| 1    | Invalid data, encoding or input size          |
| 2    | Invalid command or options                    |
| 3    | File error, including an existing destination |
