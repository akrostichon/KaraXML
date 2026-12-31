import { SaxesParser } from 'saxes';
import type { XmlElement } from './model.ts';
import { decodeXml, xmlns } from './xml.ts';
import { validate } from './validate.ts';

function read(source: string): XmlElement | null {
  const parser = new SaxesParser({ xmlns: true });
  const stack: XmlElement[] = [];
  let root: XmlElement | null = null;
  parser.on('opentag', (tag) => {
    const attributes = Object.create(null) as Record<string, string>;
    for (const attr of Object.values(tag.attributes)) {
      if (attr.uri !== xmlns) attributes[attr.name] = attr.value;
    }
    const element = { name: tag.local, namespace: tag.uri || null, attributes, children: [], text: '' };
    root ??= element;
    stack.at(-1)?.children.push(element);
    stack.push(element);
  });
  function append(text: string) {
    const current = stack.at(-1);
    if (current) current.text += text;
  }
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => stack.pop());
  parser.write(source).close();
  return root;
}

export function decode(xml: string) {
  return decodeXml(xml, read);
}

export function parse(xml: string, durationMs?: number) {
  const decoded = decode(xml);
  return decoded.ok ? validate(decoded.value, durationMs) : decoded;
}
