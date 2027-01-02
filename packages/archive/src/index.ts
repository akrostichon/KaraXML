import { companionMp3Name } from '../../core/dist/index.js';
import { parse } from '../../core/dist/browser.js';
import { unpack } from './zip.ts';

/** Open local data only. Callers own the returned blobs. */
export async function loadArchive(file: Blob) {
  const files = await unpack(file);
  const names = [...files.keys()];
  const xmlNames = names.filter((name) => companionMp3Name(name) !== undefined);
  const xmlName = xmlNames[0];
  const mp3Name = xmlName && companionMp3Name(xmlName);
  if (
    xmlNames.length !== 1 ||
    !mp3Name ||
    !files.has(mp3Name) ||
    names.filter((name) => name.endsWith('.mp3')).length !== 1
  ) {
    throw new Error('Expected one .kara.xml and its matching MP3.');
  }
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(await files.get(xmlName)!.arrayBuffer());
  const result = parse(xml);
  if (!result.ok) throw new Error(result.error.code);
  const mp3 = files.get(mp3Name)!;
  files.delete(xmlName);
  files.delete(mp3Name);
  return { song: result.value, mp3, backgrounds: files };
}
