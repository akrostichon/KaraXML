import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { validateXML } from 'xmllint-wasm';

const spec = new URL('./', import.meta.url);
const fixtures = new URL('../../fixtures/0.1/', spec);
const expected = JSON.parse(readFileSync(new URL('expected.json', fixtures), 'utf8'));
const schema = readFileSync(new URL('kara.xsd', spec), 'utf8');
const cases = new Map();
// Match the pinned tool's reason, without exposing its wording as a KaraXML diagnostic.
const reasons = {
  MISSING_START: /attribute 'start' is required but missing/,
  INVALID_TIME: /attribute 'start'.*pattern/,
  UNSUPPORTED_VERSION: /attribute 'version'.*fixed value/,
  EMPTY_TEXT: /}syllable'.*pattern/,
  INVALID_STYLE: /attribute 'color'.*pattern/,
  UNKNOWN_ELEMENT: /}break'.*not expected/,
};

for (const dir of ['examples', 'valid', 'invalid']) {
  const root = dir === 'examples' ? spec : fixtures;
  for (const file of readdirSync(new URL(dir, root), { recursive: true })) {
    if (!file.endsWith('.kara.xml')) continue;
    const name = dir + '/' + file.replaceAll('\\', '/').slice(0, -'.kara.xml'.length);
    cases.set(name, new URL(name + '.kara.xml', root));
  }
}

test('every example and fixture has exactly one expectation', () => {
  const names = ['valid', 'structural', 'semantic'].flatMap((group) => Object.keys(expected[group]));
  assert.deepEqual(names.sort(), [...cases.keys()].sort());
});

for (const [name, path] of cases) {
  test('XSD 0.1 ' + name, async () => {
    const xml = readFileSync(path, 'utf8');
    const result = await validateXML({ xml: [xml], schema: [schema] });
    // Semantic failures must pass XSD so the model validator can diagnose them.
    const structural = Object.hasOwn(expected.structural, name);
    assert.equal(result.valid, !structural, result.rawOutput);
    if (structural) {
      const [code] = expected.structural[name];
      assert.match(result.rawOutput, reasons[code]);
    }
  });
}

test('the timing guide uses valid 0.1 XML', async () => {
  const guide = readFileSync(new URL('../../docs/timing.md', spec), 'utf8');
  const xml = Array.from(guide.matchAll(/```xml\r?\n([\s\S]*?)```/g), (match) => match[1]);
  assert.ok(xml.length > 0);
  const result = await validateXML({ xml, schema: [schema] });
  assert.equal(result.valid, true, result.rawOutput);
});
