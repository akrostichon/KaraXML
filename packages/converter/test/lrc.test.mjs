import assert from 'node:assert/strict';
import test from 'node:test';
import { parse } from '../../core/src/node.ts';
import { convertLrc } from '../src/index.ts';

// Original synthetic examples written for KaraXML #9.
function golden(input, lines) {
  const xml = `<song xmlns="https://github.com/akrostichon/KaraXML" version="0.1">
  <voices><voice id="lead" label="Lead"/></voices>
  <tracks>
    <track id="solo" voices="lead">
${lines.map((line) => '      <line>' + line + '</line>').join('\n')}
    </track>
  </tracks>
</song>
`;
  assert.equal(convertLrc(input), xml);
  assert.equal(convertLrc(input), xml);
  const result = parse(xml, 200000);
  assert.ok(result.ok, JSON.stringify(result.error));
  return result.value.tracks[0].lines;
}

test('BOM, CRLF, repeated lines, late offset, pause and final fallback', () => {
  const lines = golden('\uFEFF[ar:Test]\r\n[01:02.03][00:01.2]  Café & <x>  \r\n[00:03]\r\n[offset:+10]', [
    '<syllable start="1210" end="3010">  Café &amp; &lt;x&gt;  </syllable>',
    '<syllable start="62040">  Café &amp; &lt;x&gt;  </syllable>',
  ]);
  assert.equal(lines[1].spans[0].end, 200000);
  assert.equal(lines[0].spans[0].text, '  Café & <x>  ');
});

test('inline words, mixed spans, repeats and explicit final stop', () => {
  golden('[offset:-1]\n[00:01][00:04]<00:01>One <00:01.234>two!<00:02>\n[00:07]A<00:08> B?<00:09>', [
    '<syllable start="999">One </syllable><syllable start="1233" end="1999">two!</syllable>',
    '<syllable start="3999">One </syllable><syllable start="4233" end="4999">two!</syllable>',
    '<syllable start="6999">A</syllable><syllable start="7999" end="8999"> B?</syllable>',
  ]);
});

for (const [source, code, line] of [
  ['[00:60]x', 'INVALID_TIMESTAMP', 1],
  ['[00:01]a<00:02.1234>b', 'INVALID_TIMESTAMP', 1],
  ['[00:01]a\n[00:01.0]b', 'DUPLICATE_TIMESTAMP', 2],
  ['[00:01]a<00:01>b', 'DUPLICATE_TIMESTAMP', 1],
  ['[00:02]a<00:01>b', 'OUT_OF_ORDER', 1],
  ['[offset:-1]\n[00:00]x', 'INVALID_TIMESTAMP', 2],
  ['[offset:5]\n[offset:5]', 'INVALID_OFFSET', 2],
  ['[00:01]', 'NO_LYRICS', 1],
  ['[00:01]a\u0000', 'INVALID_TEXT', 1],
  ['[00:01]'.repeat(5000) + 'x'.repeat(500), 'LIMIT', 1],
]) {
  test(code + ' at line ' + line, () => {
    assert.throws(() => convertLrc(source), { code, line });
  });
}
