import { closeSync, fstatSync, openSync, readSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { convertLrc, LrcError } from '@karaxml/converter';
import { KARAOKE_SUFFIX } from '@karaxml/core';
import { parse } from '@karaxml/core/node';

const help = `Usage:
  karaxml convert INPUT.lrc [-o OUTPUT.kara.xml] [--force] [--duration-ms MS]
  karaxml validate INPUT.kara.xml [--duration-ms MS]

  -o, --output PATH  Default: replace .lrc with .kara.xml next to the input
  --force            Replace an existing output after successful validation
  --duration-ms MS   Resolve final ends for validation (positive integer)
  -h, --help         Show help
Exit: 0 success, 1 invalid data, 2 usage, 3 file error`;

class InvalidData extends Error {}

function readText(path: string): string {
  const limit = 1024 * 1024;
  const fd = openSync(path, 'r');
  try {
    if (!fstatSync(fd).isFile()) throw new Error('Expected a regular file');
    const bytes = Buffer.alloc(limit + 1);
    let used = 0;
    while (used <= limit) {
      const count = readSync(fd, bytes, used, bytes.length - used, null);
      if (!count) break;
      used += count;
    }
    if (used > limit) throw new InvalidData('Input exceeds 1 MiB');
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used));
    } catch {
      throw new InvalidData('Invalid UTF-8');
    }
  } finally {
    closeSync(fd);
  }
}

function save(path: string, xml: string, force: boolean): void {
  if (!force) {
    try {
      writeFileSync(path, xml, { flag: 'wx' });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new Error('Destination exists. Use --force to replace it.');
      }
      throw error;
    }
    return;
  }
  // Replace the directory entry without truncating the old file or following a symlink.
  const temp = join(dirname(path), `.karaxml-${randomUUID()}.tmp`);
  const fd = openSync(temp, 'wx');
  try {
    try {
      writeFileSync(fd, xml);
    } finally {
      closeSync(fd);
    }
    renameSync(temp, path);
  } catch (error) {
    unlinkSync(temp);
    throw error;
  }
}

function usage(message: string): number {
  console.error(message + '\n' + help);
  return 2;
}

function main(): number {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      output: { type: 'string', short: 'o' },
      force: { type: 'boolean' },
      'duration-ms': { type: 'string' }
    }
  });
  if (values.help) {
    console.log(help);
    return 0;
  }
  const [command, input] = positionals;
  if (!input || positionals.length !== 2 || (command !== 'convert' && command !== 'validate')) {
    return usage('Expected a command and one input file.');
  }
  const raw = values['duration-ms'];
  const duration = raw === undefined ? undefined : Number(raw);
  if (raw !== undefined && (!/^\d+$/.test(raw) || !Number.isSafeInteger(duration) || !duration)) {
    return usage('Invalid --duration-ms.');
  }
  const convert = command === 'convert';
  if (!convert && (values.output !== undefined || values.force)) {
    return usage('Only convert accepts --output and --force.');
  }
  const output = values.output ?? input.replace(/\.lrc$/i, KARAOKE_SUFFIX);
  if (convert && (!output.endsWith(KARAOKE_SUFFIX) || resolve(input) === resolve(output))) {
    return usage('Expected a separate .kara.xml destination. Use -o for inputs without .lrc.');
  }

  let path = input;
  try {
    const source = readText(input);
    const xml = convert ? convertLrc(source) : source;
    const result = parse(xml, duration);
    if (!result.ok) {
      const { stage, code, path } = result.error;
      throw new InvalidData(`${stage} ${code} at ${path}`);
    }
    if (convert) {
      path = output;
      save(output, xml, values.force ?? false);
    }
    const unresolved = result.value.tracks.some(track =>
      track.lines.at(-1)?.spans.at(-1)?.end === null);
    const detail = duration !== undefined ? ` (duration ${duration} ms)`
      : unresolved ? ' (final ends unresolved)' : '';
    console.log(`${convert ? 'Wrote' : 'Valid'} ${path}${detail}`);
    return 0;
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    console.error(`${path}: ${error.message}`);
    return error instanceof LrcError || error instanceof InvalidData ? 1 : 3;
  }
}

try {
  process.exitCode = main();
} catch (error) {
  if (!(error instanceof TypeError)) throw error;
  process.exitCode = usage(error.message);
}
