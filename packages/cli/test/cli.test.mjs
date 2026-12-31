import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/karaxml.js', import.meta.url));
const input = 'A song.lrc';
const output = 'A song.kara.xml';
// Original synthetic text for KaraXML #10.
function setup(t, text = '[00:01]Grüße & 光\n[00:02]End') {
  const cwd = mkdtempSync(join(tmpdir(), 'kara test '));
  t.after(() => rmSync(cwd, { recursive: true }));
  writeFileSync(join(cwd, input), text);
  function run(status, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
    assert.equal(result.status, status, result.stderr);
    assert.equal(status ? result.stdout : result.stderr, '');
    return status ? result.stderr : result.stdout;
  }
  return { run, path: join(cwd, output) };
}

test('UTF-8 conversion and validation with spaces and optional duration', (t) => {
  const { run, path } = setup(t);
  run(0, 'convert', input);
  const xml = readFileSync(path, 'utf8');
  assert.match(xml, /Grüße &amp; 光/);
  assert.match(xml, /start="2000">End/);
  assert.match(run(0, 'validate', output), /unresolved/);
  assert.match(run(0, 'validate', output, '--duration-ms', '3500'), /3500/);
  assert.match(run(1, 'validate', output, '--duration-ms', '2000'), /INVALID_INTERVAL.*syllable/);
  assert.equal(readFileSync(path, 'utf8'), xml);
});

test('explicit destination is protected even on failed forced conversion', (t) => {
  const { run, path } = setup(t);
  writeFileSync(path, 'keep');
  assert.match(run(3, 'convert', input, '-o', output), /--force/);
  run(1, 'convert', input, '--force', '--duration-ms', '1000');
  assert.equal(readFileSync(path, 'utf8'), 'keep');
  run(0, 'convert', input, '--force', '--output', output, '--duration-ms', '3500');
  run(0, 'validate', output);
});

for (const [source, error] of [
  ['[00:99]bad', /INVALID_TIMESTAMP.*line 1/],
  [Buffer.from([255]), /UTF-8/],
  ['x'.repeat(1048577), /1 MiB/],
]) {
  test(String(error), (t) => {
    const { run, path } = setup(t, source);
    assert.match(run(1, 'convert', input), error);
    assert.equal(existsSync(path), false);
  });
}

test('help, usage, malformed XML and missing paths', (t) => {
  const { run, path } = setup(t);
  assert.match(run(0, '--help'), /convert[\s\S]*validate/);
  run(2, 'convert', input, '-o', 'bad.xml');
  run(2, 'validate', output, '--duration-ms', '1.2');
  run(2, 'validate', output, '--force');
  run(3, 'validate', output);
  writeFileSync(path, '<song>');
  assert.match(run(1, 'validate', output), /MALFORMED_XML/);
});
