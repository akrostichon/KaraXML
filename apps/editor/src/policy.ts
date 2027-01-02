export const home = 'kara://editor/';

export function asset(url: string) {
  if (url === home) return 'index.html';
  if (url === home + 'renderer.js') return 'renderer.js';
  return undefined;
}

export function allowed(url: string, type: string) {
  return asset(url) !== undefined || (type === 'media' && url.startsWith('blob:' + home));
}
