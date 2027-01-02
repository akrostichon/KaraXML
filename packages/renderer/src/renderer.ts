import { createTimeline, type Song } from '../../core/dist/index.js';
import { planPages } from './pages.ts';
import { createLane } from './lane.ts';
import type { RendererOptions } from './styles.ts';

/** The host owns transport and calls renderAt() on its own frame schedule. */
export function createRenderer(
  host: HTMLElement,
  song: Song,
  durationMs: number,
  clock: () => number,
  options: RendererOptions = {},
) {
  const used = song.voices.filter((v) => song.tracks.some((t) => t.voices.includes(v.id)));
  if (used.length > 2) throw new RangeError('Renderer supports at most two visible voices');
  const timeline = createTimeline(song, durationMs, options.countIn);
  const initial = clock();
  const paged = used.length === 2 || song.effectiveLyricFlow === 'paged';
  const context = { durationMs, song, options, timeline, initial, first: timeline.stateAt(initial), paged };
  const stage = used.length === 2 ? document.createElement('div') : undefined;
  if (stage) {
    stage.style.cssText = 'height:100%;position:relative;container-type:size';
    host.append(stage);
  }
  const lanes = stage
    ? used.map((voice, index) => {
        const panel = document.createElement('div');
        panel.dataset.lane = voice.id;
        panel.style.cssText =
          'position:absolute;inset-inline:0;display:grid;grid-template-rows:auto minmax(0,1fr)';
        panel.style.height = '50%';
        panel.style.top = index === 0 ? '0' : '50%';
        const title = document.createElement('div');
        title.textContent = voice.label;
        title.style.cssText = 'font:bold 1em sans-serif;text-align:center;overflow-wrap:anywhere';
        title.style.color = index === 0 ? '#36d6ff' : '#ff86d8';
        const body = document.createElement('div');
        panel.append(title, body);
        stage.append(panel);
        return createLane(body, context, voice.id, title.style.color);
      })
    : [createLane(host, context, used[0]?.id)];

  let sample = initial;
  let pages: ReturnType<typeof planPages> | undefined;
  let disposed = false;
  function renderAt(ms = clock()) {
    if (disposed) return;
    const frame = timeline.stateAt(ms);
    sample = ms;
    pages?.(ms, frame.segment);
    for (const lane of lanes) lane.update(ms, frame);
  }
  function measure() {
    if (disposed) return;
    for (const lane of lanes) lane.measure();
    if (paged) pages = planPages(lanes, song.maxLines);
    renderAt(sample);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(stage ?? host);
  for (const lane of lanes) observer.observe(lane.content);
  document.fonts.addEventListener('loadingdone', measure);
  measure();
  return {
    renderAt,
    dispose() {
      disposed = true;
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
      for (const lane of lanes) lane.dispose();
      stage?.remove();
    },
  };
}
