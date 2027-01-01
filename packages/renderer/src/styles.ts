import type { CountInOptions } from '../../core/dist/index.js';

export interface Preferences {
  color?: string;
  font?: 'serif' | 'sans-serif' | 'monospace';
  align?: 'start' | 'center' | 'end';
  marker?: 'underline' | 'highlight' | 'none';
}
export interface RendererOptions {
  countIn?: CountInOptions;
  host?: Preferences;
  user?: Preferences;
}

export function resolveStyle(documentStyle: Record<string, string> | undefined, options: RendererOptions) {
  const style: Required<Preferences> = {
    color: 'inherit',
    font: 'sans-serif',
    align: 'center',
    marker: 'underline',
  };
  for (const layer of [documentStyle, options.host, options.user]) {
    if (!layer) continue;
    const { color, font, align, marker } = layer;
    if (typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color)) style.color = color;
    if (font === 'serif' || font === 'sans-serif' || font === 'monospace') style.font = font;
    if (align === 'start' || align === 'center' || align === 'end') style.align = align;
    if (marker === 'underline' || marker === 'highlight' || marker === 'none') style.marker = marker;
  }
  return style;
}
