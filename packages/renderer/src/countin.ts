import {
  approachMs,
  countInRemaining,
  usesCountdown,
  type CountInOptions,
  type Gap,
} from '../../core/dist/index.js';
import type { Anchor } from './layout.ts';

export function createCountIn(content: HTMLElement, accent: string, options: CountInOptions | undefined) {
  const rail = document.createElement('div');
  rail.style.cssText =
    'width:min(7.5em,64cqw);margin:auto;height:clamp(5px,.25em,14px);background:#8886;border-radius:1em;overflow:hidden';
  const bar = document.createElement('div');
  bar.style.cssText = 'height:100%;transform-origin:left;border-radius:inherit';
  const entry = document.createElement('div');
  entry.dataset.entry = '';
  entry.style.cssText =
    'position:absolute;pointer-events:none;width:.65em;height:.82em;top:0;left:0;background:linear-gradient(to right,transparent,currentColor);border-radius:.08em';
  entry.setAttribute('aria-hidden', 'true');
  bar.style.backgroundColor = entry.style.color = accent;
  bar.dataset.countIn = '';
  rail.setAttribute('aria-hidden', 'true');
  rail.append(bar);
  // Keep the rail out of normal flow even before the initial measurement.
  rail.hidden = true;

  content.append(entry, rail);

  return {
    resize(em: number) {
      rail.style.fontSize = em + 'px';
    },
    update(
      ms: number,
      gap: Gap | undefined,
      slot: HTMLElement | undefined,
      anchor: Anchor | undefined,
      reduced: boolean,
    ) {
      const remaining = gap && slot ? countInRemaining(gap, ms, options) : 0;
      rail.hidden = bar.hidden = remaining === 0;
      bar.style.transform = 'scaleX(' + (reduced && remaining ? 1 : remaining) + ')';
      if (remaining && slot && rail.parentElement !== slot) slot.append(rail);
      entry.hidden = true;
      if (anchor && gap && options !== false && !usesCountdown(gap, options) && gap.end - ms <= approachMs) {
        const seconds = reduced ? 0 : (gap.end - ms) / 1000;
        const travel = Math.min(seconds * 0.8, Math.max(0, anchor.room - 0.8));
        const distance = anchor.rtl ? 0.1 + travel : -0.75 - travel;
        const x = `calc(${anchor.x}px + ${distance}em)`;
        const y = `calc(${anchor.y}px - ${anchor.room < 0.8 ? 1.2 : 0.41}em)`;
        entry.style.transform = `translate(${x},${y}) scaleX(${anchor.rtl ? -1 : 1})`;
        entry.hidden = false;
      }
    },
  };
}

// Absolute, zero-height wrapper keeps the clock out of the measured lyric flow.
export function createSongClock(viewport: HTMLElement, accent: string, leadMs?: number) {
  const center = document.createElement('div');
  center.style.cssText = 'position:absolute;width:100%;top:50%;height:0;pointer-events:none;z-index:1';
  center.setAttribute('aria-hidden', 'true');
  const dial = document.createElement('div');
  dial.dataset.intro = '';
  dial.style.cssText =
    'position:absolute;left:50%;transform:translate(-50%,-50%);width:min(22cqh,32cqw);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;font:600 min(11cqh,16cqw)/1 system-ui;font-variant-numeric:tabular-nums';
  const number = document.createElement('span');
  number.dataset.seconds = '';
  const ring = document.createElement('div');
  ring.style.cssText =
    'position:absolute;inset:0;border-radius:50%;mask:radial-gradient(closest-side,transparent 92%,black 94%)';
  const caption = document.createElement('span');
  caption.textContent = 'Outro';
  caption.style.cssText = 'position:absolute;top:110%;font-size:.46em;line-height:1';
  dial.append(ring, number, caption);
  center.append(dial);
  viewport.prepend(center);
  return (ms: number, onset: number | undefined, outro: boolean, reduced: boolean) => {
    center.hidden = onset === undefined;
    if (onset === undefined) return;
    caption.hidden = !outro;
    ring.hidden = reduced;
    const remaining = onset - ms;
    const seconds = Math.ceil(remaining / 1000);
    const label =
      seconds < 60 ? String(seconds) : Math.floor(seconds / 60) + '∶' + String(seconds % 60).padStart(2, '0');
    if (number.textContent !== label) {
      number.textContent = label;
      number.style.fontSize = label.length > 2 ? '0.56em' : '1em';
    }
    const turn = 1 - (seconds - remaining / 1000);
    ring.style.background = 'conic-gradient(' + accent + ' ' + turn + 'turn, #8884 0)';
    dial.style.opacity =
      outro || reduced ? '1' : String(Math.min(1, remaining / Math.max(1, leadMs ?? 3000)) ** 2);
  };
}
