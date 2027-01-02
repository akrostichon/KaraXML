/* global document, getComputedStyle, matchMedia, MutationObserver */
// Original synthetic title and solo for the opening screen (KaraXML contributors, CC0).
export async function opening() {
  const { parse } = await import('/core/dist/browser.js');
  const { attachLyrics } = await import('/player/dist/host.js');
  const box = document.createElement('div');
  box.style.cssText = 'width:640px;height:360px';
  document.body.append(box);
  for (const flow of ['paged', 'scrolling']) {
    for (const [start, end] of [
      [0, 0],
      [6999, 0],
      [7000, 2000],
      [8000, 3000],
      [15000, 5000],
    ]) {
      const song =
        parse(`<song xmlns="https://github.com/akrostichon/KaraXML" version="0.2" lyricFlow="${flow}">
      <voices><voice id="a" label="Solo"/></voices>
      <tracks><track id="t" voices="a"><line><syllable start="${start}" end="16000">Blue</syllable></line></track></tracks></song>`).value;
      const audio = Object.assign(new EventTarget(), { duration: 20, currentTime: 0, paused: true });
      const metadata = { title: '<b>River</b>', artist: 'Blue Sky' };
      const binding = attachLyrics(box, song, audio, { metadata });
      function check(expected) {
        const card = box.querySelector('[data-title-screen]');
        const opacity = card?.getClientRects().length ? Number(getComputedStyle(card).opacity) : 0;
        if (opacity !== expected)
          throw Error(
            `${flow} ${start} at ${audio.currentTime}: expected opening opacity ${expected}, got ${opacity}`,
          );
        if (
          expected &&
          (!card.textContent.includes(metadata.title) ||
            card.querySelector('b') ||
            !card.textContent.includes(metadata.artist))
        )
          throw Error('Unsafe or missing metadata');
      }
      check(0);
      audio.paused = false;
      audio.dispatchEvent(new Event('playing'));
      check(end ? 1 : 0);
      audio.paused = true;
      audio.dispatchEvent(new Event('pause'));
      if (end) {
        for (const [ms, opacity] of [
          [end - 200, matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.5],
          [end, 0],
          [start, 0],
          [0, 1],
        ]) {
          audio.currentTime = ms / 1000;
          audio.dispatchEvent(new Event('seeked'));
          check(opacity);
          if (ms === start && !box.querySelector('[aria-current]')) throw Error('Missed onset');
        }
      }
      binding.dispose();
      if (box.childElementCount) throw Error('Leaked opening');
      if (start === 15000) {
        audio.currentTime = 1;
        const canvas = document.createElement('canvas');
        const logo = await new Promise((resolve) => canvas.toBlob(resolve));
        const long = attachLyrics(box, song, audio, { metadata: { title: 'River '.repeat(100) }, logo });
        const title = box.querySelector('[data-title]');
        const style = getComputedStyle(title);
        if (
          !title.clientHeight ||
          title.clientHeight > 2 * parseFloat(style.lineHeight) + 1 ||
          box.querySelector('[data-artist]')
        )
          throw Error('Long title layout');
        long.dispose();
        const single = attachLyrics(box, song, audio, { metadata: { artist: 'Blue Sky' }, logo });
        const image = await new Promise((resolve) => {
          const observer = new MutationObserver(() => {
            const img = box.querySelector('[data-title-screen] img');
            if (img) {
              observer.disconnect();
              resolve(img);
            }
          });
          observer.observe(box, { childList: true, subtree: true });
          AbortSignal.timeout(3000).onabort = () => {
            observer.disconnect();
            resolve(null);
          };
        });
        if (!image || box.querySelector('[data-title]') || !box.querySelector('[data-artist]'))
          throw Error('Artist with logo');
        single.dispose();
      }
      for (const options of [{ metadata, titleScreen: false }, { metadata: {} }]) {
        audio.currentTime = 1;
        const disabled = attachLyrics(box, song, audio, options);
        check(0);
        disabled.dispose();
      }
    }
  }
  box.remove();
}
