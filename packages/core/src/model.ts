export type Diagnostic = {
  stage: 'xml' | 'structural' | 'semantic';
  code: string;
  path: string;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: Diagnostic };

export interface XmlElement {
  name: string;
  namespace: string | null;
  attributes: Record<string, string>;
  children: XmlElement[];
  text: string;
}

export interface Span {
  text: string;
  start: number;
  end: number | null;
  explicitEnd: boolean;
  word: number | null;
  path: string;
}

export interface Song {
  version: '0.1';
  styles: Record<string, string>[];
  voices: { id: string; label: string }[];
  tracks: {
    id: string;
    voices: string[];
    style: string | null;
    lines: { spans: Span[] }[];
  }[];
}
