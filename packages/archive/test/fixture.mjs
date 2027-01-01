// Original synthetic records. Use Node's independent compressor and checksum.
import { crc32, deflateRawSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
export const xml = readFileSync(
  new URL('../../../fixtures/0.1/valid/unicode.kara.xml', import.meta.url),
  'utf8',
);
export const pair = [
  ['song.kara.xml', xml],
  ['song.mp3', 'ID3mock'],
];
export function zip(entries = pair, streaming = false) {
  const files = [],
    index = [];
  let offset = 0;
  for (const [path, data, method = 8, size = Buffer.byteLength(data)] of entries) {
    const body = method === 8 ? deflateRawSync(data) : Buffer.from(data);
    const name = Buffer.from(path);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    if (streaming) header.writeUInt16LE(8, 6);
    header.writeUInt16LE(method, 8);
    header.writeUInt32LE(crc32(data), 14);
    header.writeUInt32LE(body.length, 18);
    header.writeUInt32LE(size, 22);
    header.writeUInt16LE(name.length, 26);
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50);
    header.copy(record, 6, 4);
    record.writeUInt32LE(offset, 42);
    files.push(header, name, body);
    if (streaming) {
      const descriptor = Buffer.alloc(16);
      descriptor.writeUInt32LE(0x08074b50);
      header.copy(descriptor, 4, 14, 26);
      header.fill(0, 14, 26);
      files.push(descriptor);
      offset += descriptor.length;
    }
    index.push(record, name);
    offset += header.length + name.length + body.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(Buffer.concat(index).length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...files, ...index, end]);
}
