export interface SongInfo {
  title?: string;
  artist?: string;
}

function synchsafe(value: number) {
  if (value & 0x80808080) return -1;
  return (
    ((value >>> 24) << 21) | (((value >>> 16) & 127) << 14) | (((value >>> 8) & 127) << 7) | (value & 127)
  );
}

function decode(frame: Uint8Array) {
  const bytes = frame.subarray(1);
  try {
    let value: string;
    if (frame[0] === 0) {
      // TextDecoder aliases Latin-1 to Windows-1252.
      value = String.fromCharCode(...bytes);
    } else {
      let encoding: string;
      if (frame[0] === 3) encoding = 'utf-8';
      else if (frame[0] === 2 || (frame[0] === 1 && bytes[0] === 254 && bytes[1] === 255))
        encoding = 'utf-16be';
      else if (frame[0] === 1 && bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le';
      else return;
      value = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    }
    return value
      .split('\0')
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' / ');
  } catch {
    return;
  }
}

/** Best-effort leading ID3v2.3/2.4 text frames. Metadata failures never block playback. */
export async function readId3(mp3: Blob): Promise<SongInfo> {
  const info: SongInfo = {};
  try {
    const header = new DataView(await mp3.slice(0, 10).arrayBuffer());
    if (header.byteLength < 10 || header.getUint32(0) >>> 8 !== 0x494433) return info;
    const version = header.getUint8(3);
    const flags = header.getUint8(5);
    // Skip tag-level unsynchronisation and unknown header flags.
    if ((version !== 3 && version !== 4) || flags & (version === 3 ? 0x9f : 0x8f)) return info;
    const size = synchsafe(header.getUint32(6));
    if (size < 10 || size > 4 * 1024 * 1024 || size + 10 > mp3.size) return info;
    const data = new DataView(await mp3.slice(10, 10 + size).arrayBuffer());
    let offset = 0;
    if (flags & 0x40) {
      const extended = data.getUint32(0);
      offset = version === 3 ? extended + 4 : synchsafe(extended);
      if (offset < 6) return info;
    }
    for (let count = 0; count < 1024 && offset + 10 <= size; count++) {
      const id = String.fromCharCode(...new Uint8Array(data.buffer, offset, 4));
      const raw = data.getUint32(offset + 4);
      const length = version === 3 ? raw : synchsafe(raw);
      const format = data.getUint8(offset + 9);
      offset += 10;
      if (length <= 0 || offset + length > size) break;
      const key = id === 'TIT2' ? 'title' : id === 'TPE1' ? 'artist' : undefined;
      if (key && !info[key] && format === 0 && length <= 16384) {
        const value = decode(new Uint8Array(data.buffer, offset, length));
        if (value) info[key] = value;
        if (info.artist && info.title) break;
      }
      offset += length;
    }
  } catch {
    // The local file can become unavailable between reads.
  }
  return info;
}
