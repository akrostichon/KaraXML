import { readFileSync } from 'node:fs';

const base = new URL('../../../fixtures/0.1/', import.meta.url);
const expected = JSON.parse(readFileSync(new URL('expected.json', base), 'utf8'));
// 0.2 was deliberately unknown to the frozen 0.1 schema. It is now readable.
export const cases = [];
for (const stage of ['valid', 'structural', 'semantic']) {
  for (const [name, value] of Object.entries(expected[stage])) {
    const root = name.startsWith('examples/') ? new URL('../../../spec/0.1/', import.meta.url) : base;
    const xml = readFileSync(new URL(name + '.kara.xml', root), 'utf8');
    cases.push({
      name,
      xml,
      duration: expected.durationMs,
      expected:
        name === 'invalid/unknown-version'
          ? expected.valid['examples/line']
          : stage === 'valid'
            ? value
            : [stage, ...value],
    });
  }
}

const line = cases.find((c) => c.name === 'examples/line').xml;
const url = 'https://invalid.example/resource';
function reject(name, xml, code, path = '/', stage = 'xml', duration) {
  cases.push({ name, xml, duration, expected: [stage, code, path] });
}
reject('external subset', `<!DOCTYPE song SYSTEM "${url}">` + line, 'UNSAFE_XML');
reject('entity', `<!DOCTYPE song [<!ENTITY x SYSTEM "${url}">]>` + line.replace('Café', '&x;'), 'UNSAFE_XML');
reject('stylesheet', `<?xml-stylesheet href="${url}"?>` + line, 'UNSAFE_XML');
reject('malformed', line.replace('</line>', ''), 'MALFORMED_XML');
reject('large', ' '.repeat(1048577), 'XML_LIMIT');
reject('version', line.replace('0.1', '2.0'), 'UNSUPPORTED_VERSION', '/song/@version', 'structural');
reject(
  'remote markup',
  line.replace('Café', `<img src="${url}"/>`),
  'UNKNOWN_ELEMENT',
  '/song/tracks/track[1]/line[1]/syllable[1]/img[1]',
  'structural',
);
reject(
  'voice conflict',
  cases.find((c) => c.name === 'examples/shared').xml.replace(' end="2000"', ''),
  'OVERLAP',
  '/song/tracks/track[2]/line[1]/syllable[1]',
  'semantic',
  8000,
);
cases.push({
  name: 'literal spaces',
  xml: line.replace('Café &amp; moonlight!', '  hi  '),
  expected: [['verse', 'lead', '  hi  ', 1000, 3200]],
});
cases.push({
  name: 'pending metadata',
  xml: line.replace(' end="3200"', ''),
  expected: [['verse', 'lead', 'Café & moonlight!', 1000, null]],
});

reject('duplicate attribute', line.replace('version=', 'version="0.1" version='), 'MALFORMED_XML');
reject('second root', line + line, 'MALFORMED_XML');
reject('unknown reference', line.replace('Café', '&unknown;'), 'MALFORMED_XML');
reject('illegal character reference', line.replace('Café', '&#0;'), 'MALFORMED_XML');
reject('multibyte limit', '月'.repeat(350000), 'XML_LIMIT');
reject(
  'repeated assignment',
  line.replace('voices="lead"', 'voices="lead lead"'),
  'DUPLICATE_VOICE',
  '/song/tracks/track[1]/@voices',
  'semantic',
);
reject('wrong namespace', line.replace('KaraXML', 'other'), 'UNKNOWN_NAMESPACE', '/song', 'structural');
reject(
  'unknown style',
  line.replace('id="verse"', 'id="verse" style="lead"'),
  'UNKNOWN_STYLE',
  '/song/tracks/track[1]/@style',
  'semantic',
);
cases.push({
  name: 'declaration, comments and CDATA',
  xml:
    '<?xml version="1.0" encoding="UTF-8"?>' +
    line.replace('Café &amp; moonlight!', '<!-- ok --><![CDATA[ <&> ]]>'),
  expected: [['verse', 'lead', ' <&> ', 1000, 3200]],
});
reject('depth limit', '<a>'.repeat(33) + '</a>'.repeat(33), 'XML_LIMIT');
reject('markup limit', '<a/>'.repeat(20001), 'XML_LIMIT');
reject('malformed ampersand', line.replace('Café', 'A & B'), 'MALFORMED_XML');
reject('unclosed CDATA', line.replace('Café', '<![CDATA['), 'MALFORMED_XML');
reject('bad encoding', '<?xml version="1.0" encoding="ISO-8859-1"?>' + line, 'UNSUPPORTED_XML');
reject(
  'unknown attribute',
  line.replace('id="verse"', 'id="verse" onclick="play()"'),
  'UNKNOWN_ATTRIBUTE',
  '/song/tracks/track[1]/@onclick',
  'structural',
);
reject(
  'duplicate start',
  line.replace('</line>', '<syllable start="1000">Again</syllable></line>'),
  'INVALID_ORDER',
  '/song/tracks/track[1]/line[1]/syllable[2]/@start',
  'semantic',
);
cases.push({
  name: 'namespace prefix',
  xml: line.replace('xmlns=', 'xmlns:k=').replace(/<(\/?)([a-z]+)/g, '<$1k:$2'),
  expected: [['verse', 'lead', 'Café & moonlight!', 1000, 3200]],
});
reject(
  'ordinary unknown element',
  line.replace('Café', '<parsererror/>'),
  'UNKNOWN_ELEMENT',
  '/song/tracks/track[1]/line[1]/syllable[1]/parsererror[1]',
  'structural',
);

// Original synthetic expansion case. A small input can assign many voices to every span.
const ids = Array.from({ length: 101 }, (_, i) => 'v' + i);
const crowded = line
  .replace('<voice id="lead" label="Lead"/>', ids.map((id) => `<voice id="${id}" label="A"/>`).join(''))
  .replace('voices="lead"', `voices="${ids.join(' ')}"`)
  .replace(
    /<line>.*<\/line>/,
    '<line>' +
      Array.from({ length: 1000 }, (_, i) => `<syllable start="${i}">A</syllable>`).join('') +
      '</line>',
  );
reject('expanded assignment limit', crowded, 'MODEL_LIMIT', '/song/tracks/track[1]', 'semantic');

export function summarize(result) {
  if (!result.ok) {
    const { stage, code, path } = result.error;
    return [stage, code, path];
  }
  return result.value.tracks.flatMap((track) =>
    track.lines.flatMap((line) =>
      line.spans.map((s) => [track.id, track.voices.join(' '), s.text, s.start, s.end]),
    ),
  );
}

// Original mutations of the repository's synthetic solo and duet.
const modern = line.replace('0.1', '0.2');
const first = '/song/events/clearScreen[1]';
const second = '/song/events/clearScreen[2]';
const events = (body) => modern.replace('</song>', '<events>' + body + '</events></song>');
const clear = (attrs) => '<clearScreen ' + attrs + '/>';
const solo = cases.find((c) => c.name === 'examples/line');
const duet = cases.find((c) => c.name === 'examples/shared');
const conflict = duet.xml.replace('0.1"', '0.2" lyricFlow="scrolling" maxLines="2"');
cases.push({ ...duet, name: 'duet warning', xml: conflict });
cases.push({ ...solo, name: 'onset tie', xml: events(clear('at="1000" revealAt="1000"')) });
reject('minor version', line.replace('0.1', '0.3'), 'UNSUPPORTED_VERSION', '/song/@version', 'structural');
reject(
  'old events',
  events(clear('at="0"')).replace('0.2', '0.1'),
  'UNKNOWN_ELEMENT',
  '/song/events',
  'structural',
);
reject(
  'mode',
  modern.replace('0.2"', '0.2" lyricFlow="slide"'),
  'INVALID_LYRIC_FLOW',
  '/song/@lyricFlow',
  'structural',
);
reject(
  'row budget',
  conflict.replace('maxLines="2"', 'maxLines="1"'),
  'INVALID_MAX_LINES',
  '/song/@maxLines',
  'semantic',
);
reject('unknown event', events('<flash/>'), 'UNKNOWN_ELEMENT', '/song/events/flash[1]', 'structural');
reject('negative', events(clear('at="-1"')), 'INVALID_TIME', first + '/@at', 'structural');
reject('unsafe', events(clear('at="9007199254740992"')), 'UNSAFE_TIME', first + '/@at', 'semantic');
reject('outside', events(clear('at="4000"')), 'INVALID_INTERVAL', first, 'semantic', 4000);
reject('duplicate', events(clear('at="1"') + clear('at="01"')), 'DUPLICATE_CLEAR', second, 'semantic');
reject('order', events(clear('at="2"') + clear('at="1"')), 'INVALID_ORDER', second, 'semantic');
reject(
  'collision',
  events(clear('at="1" revealAt="3"') + clear('at="3"')),
  'INVALID_REVEAL',
  first + '/@revealAt',
  'semantic',
);
for (const attrs of ['at="2" revealAt="1"', 'at="2" revealAt="1001"', 'at="1001" revealAt="1001"']) {
  reject(attrs, events(clear(attrs)), 'INVALID_REVEAL', first + '/@revealAt', 'semantic');
}
cases.push({
  name: 'editor example',
  xml: readFileSync(new URL('../../../spec/0.2/examples/round-trip.kara.xml', import.meta.url), 'utf8'),
  expected: [
    ['solo', 'a', 'Blue ', 8000, 11000],
    ['solo', 'a', 'gate', 11000, 12000],
    ['both', 'a b', 'Open', 20000, 23000],
    ['both', 'a b', 'Home', 24000, null],
  ],
});
reject(
  'legacy flow',
  line.replace('0.1"', '0.1" lyricFlow="paged"'),
  'UNKNOWN_ATTRIBUTE',
  '/song/@lyricFlow',
  'structural',
);
reject('empty events', events(''), 'MISSING_CHILD', '/song/events', 'structural');
reject(
  'fractional budget',
  modern.replace('0.2"', '0.2" maxLines="1.5"'),
  'INVALID_MAX_LINES',
  '/song/@maxLines',
  'structural',
);
reject(
  'unsafe reveal',
  events(clear('at="1" revealAt="9007199254740992"')),
  'UNSAFE_TIME',
  first + '/@revealAt',
  'semantic',
);
reject(
  'fractional reveal',
  events(clear('at="1" revealAt="1.5"')),
  'INVALID_TIME',
  first + '/@revealAt',
  'structural',
);
reject(
  '0.2 voice conflict',
  conflict.replace(' end="2000"', ''),
  'OVERLAP',
  '/song/tracks/track[2]/line[1]/syllable[1]',
  'semantic',
  8000,
);
cases.push({ ...solo, name: 'clear in outro', xml: events(clear('at="3500"')), duration: 4000 });
