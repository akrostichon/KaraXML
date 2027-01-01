import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateXML } from 'xmllint-wasm';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const schema = read('kara.xsd');
const xml = read('examples/round-trip.kara.xml');

test('XSD 0.2 accepts explicit and automatic presentation', async () => {
  const automatic = xml
    .replace(' lyricFlow="paged" maxLines="6"', '')
    .replace(/<events>[\s\S]*<\/events>/, '');
  const result = await validateXML({
    xml: [xml, automatic, read('examples/scrolling.kara.xml')],
    schema: [schema],
  });
  assert.equal(result.valid, true, result.rawOutput);
});

for (const [source, replacement] of [
  ['version="0.2"', 'version="0.1"'],
  ['paged', 'auto'],
  ['maxLines="6"', 'maxLines="2.5"'],
  ['clearScreen', 'unknownEvent'],
  ['at="10000"', ''],
  ['at="10000"', 'at="-1"'],
  ['revealAt="19000"', 'revealAt="19s"'],
  [/<events>[\s\S]*<\/events>/, '<events/>'],
]) {
  test('XSD 0.2 rejects replacement of ' + source + ' with ' + replacement, async () => {
    const changed = xml.replace(source, replacement);
    assert.notEqual(changed, xml);
    const result = await validateXML({ xml: [changed], schema: [schema] });
    assert.equal(result.valid, false, result.rawOutput);
  });
}
