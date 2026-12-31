import type { XmlElement } from './model.ts';
import { decodeXml, xmlns } from './xml.ts';
import { validate } from './validate.ts';

export function decode(xml: string) {
  return decodeXml(xml, (source) => {
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    return Array.from(doc.getElementsByTagNameNS('*', 'parsererror')).some(
      (element) =>
        element.namespaceURI === 'http://www.mozilla.org/newlayout/xml/parsererror.xml' ||
        element.namespaceURI === 'http://www.w3.org/1999/xhtml',
    )
      ? null
      : copy(doc.documentElement);
  });
}

export function parse(xml: string, durationMs?: number) {
  const decoded = decode(xml);
  return decoded.ok ? validate(decoded.value, durationMs) : decoded;
}

function copy(element: Element): XmlElement {
  const attributes = Object.create(null) as Record<string, string>;
  for (const attr of element.attributes) {
    if (attr.namespaceURI !== xmlns) attributes[attr.name] = attr.value;
  }
  const children: XmlElement[] = [];
  let text = '';
  for (const child of element.childNodes) {
    if (child instanceof Element) children.push(copy(child));
    if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
      text += child.nodeValue;
    }
  }
  return { name: element.localName, namespace: element.namespaceURI, attributes, children, text };
}
