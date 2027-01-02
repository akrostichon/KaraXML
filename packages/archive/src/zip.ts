const mib = 1024 * 1024;
const maximum = 64 * mib;

function requireZip(valid: boolean): asserts valid {
  if (!valid) throw new Error('Invalid or unsupported KaraXML archive.');
}

// ZIP CRC-32, reflected polynomial. Check stored entries as well as deflated ones.
const table = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});
function checksum(bytes: Uint8Array) {
  let crc = -1;
  for (const byte of bytes) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255]!;
  return ~crc >>> 0;
}

async function inflate(source: Uint8Array<ArrayBuffer>, size: number) {
  // Bound compressed chunks too. A forged size must not let one native
  // transform queue the entire expanded payload before the first read.
  let offset = 0;
  const compressed = new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      if (offset >= source.length) return controller.close();
      controller.enqueue(source.subarray(offset, offset + 4096));
      offset += 4096;
    },
  });
  const reader = compressed.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const output = new Uint8Array(size);
  let length = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      requireZip(length + chunk.value.length <= size);
      output.set(chunk.value, length);
      length += chunk.value.length;
    }
    requireZip(length === size);
    return output;
  } finally {
    try {
      await reader.cancel();
    } finally {
      reader.releaseLock();
    }
  }
}

function mediaType(name: string, bytes: Uint8Array) {
  const starts = (...prefix: number[]) => prefix.every((v, i) => bytes[i] === v);
  if (name.endsWith('.kara.xml')) return 'application/xml';
  if (name.endsWith('.mp3')) {
    requireZip(starts(73, 68, 51) || (bytes[0] === 255 && (bytes[1]! & 0xe6) === 0xe2));
    return 'audio/mpeg';
  }
  if (name.endsWith('.png')) {
    requireZip(starts(137, 80, 78, 71, 13, 10, 26, 10));
    return 'image/png';
  }
  requireZip(starts(255, 216, 255));
  return 'image/jpeg';
}

// Read a single-disk classic ZIP. Require a contiguous sequence of local
// records in directory order so hidden or overlapping payloads cannot occur.
export async function unpack(file: Blob) {
  requireZip(file.size >= 22 && file.size <= maximum);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const u16 = (at: number) => view.getUint16(at, true);
  const u32 = (at: number) => view.getUint32(at, true);
  const end = file.size - 22;
  const count = u16(end + 10);
  const directory = u32(end + 16);
  requireZip(u32(end) === 0x06054b50 && u32(end + 4) === 0 && u16(end + 20) === 0);
  requireZip(count >= 2 && count <= 16 && count === u16(end + 8) && directory + u32(end + 12) === end);
  const files = new Map<string, Blob>();
  const names = new Set<string>();
  let cursor = directory,
    local = 0,
    total = 0;
  for (let i = 0; i < count; i++) {
    requireZip(cursor + 46 <= end && u32(cursor) === 0x02014b50 && u16(cursor + 34) === 0);
    requireZip(local === u32(cursor + 42) && local + 30 <= directory && u32(local) === 0x04034b50);
    const flags = u16(cursor + 8),
      method = u16(cursor + 10);
    requireZip((flags & ~0x80e) === 0 && (method === 0 || method === 8));
    requireZip(u16(local + 6) === flags && u16(local + 8) === method);
    const crc = u32(cursor + 16),
      packed = u32(cursor + 20),
      size = u32(cursor + 24);
    const length = u16(cursor + 28);
    requireZip(length <= 255 && length === u16(local + 26));
    const raw = bytes.subarray(cursor + 46, cursor + 46 + length);
    requireZip(raw.every((v, j) => v === bytes[local + 30 + j]));
    const name = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw);
    requireZip(/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._-]*\.(kara\.xml|mp3|png|jpe?g)$/u.test(name));
    const key = name.normalize('NFC').toLowerCase();
    requireZip(!names.has(key));
    names.add(key);
    total += size;
    const limit = name.endsWith('.kara.xml') ? mib : name.endsWith('.mp3') ? 48 * mib : 8 * mib;
    requireZip(size > 0 && size <= limit && total <= maximum && size <= packed * 100);
    const start = local + 30 + length + u16(local + 28);
    const stop = start + packed;
    requireZip(stop <= directory && (method === 8 || packed === size));
    // Streaming writers place sizes and CRC in a signed descriptor.
    const streaming = (flags & 8) !== 0;
    if (streaming) requireZip(stop + 16 <= directory && u32(stop) === 0x08074b50);
    const stats = streaming ? stop + 4 : local + 14;
    requireZip(u32(stats) === crc && u32(stats + 4) === packed && u32(stats + 8) === size);
    local = streaming ? stop + 16 : stop;
    cursor += 46 + length + u16(cursor + 30) + u16(cursor + 32);
    requireZip(cursor <= end);
    const data =
      method === 8 ? await inflate(bytes.subarray(start, stop), size) : bytes.subarray(start, stop);
    requireZip(checksum(data) === crc);
    files.set(name, new Blob([data], { type: mediaType(name, data) }));
  }
  requireZip(local === directory && cursor === end);
  return files;
}
