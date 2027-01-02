// Reject oversized images before decoding. The host chooses the artwork.
async function appendLogo(container: HTMLElement, logo: Blob, signal: AbortSignal) {
  if (!(logo instanceof Blob) || logo.type !== 'image/png' || logo.size > 2 * 1024 * 1024 || logo.size < 24)
    return;
  const header = new DataView(await logo.slice(0, 24).arrayBuffer());
  const width = header.getUint32(16);
  const height = header.getUint32(20);
  if (
    header.getBigUint64(0) !== 0x89504e470d0a1a0an ||
    header.getUint32(12) !== 0x49484452 ||
    !width ||
    !height ||
    width > 2048 ||
    height > 2048 ||
    signal.aborted
  )
    return;

  const image = new Image();
  image.alt = '';
  image.style.cssText = 'width:38cqw;height:17cqh;object-fit:contain';
  const url = URL.createObjectURL(logo);
  const release = () => URL.revokeObjectURL(url);
  signal.addEventListener('abort', release, { once: true });
  try {
    image.src = url;
    await image.decode();
    if (!signal.aborted && image.naturalWidth === width && image.naturalHeight === height)
      container.prepend(image);
  } finally {
    signal.removeEventListener('abort', release);
    if (!signal.aborted) release();
  }
}

export function createCard(parent: HTMLElement, metadata: { title?: string; artist?: string }, logo?: Blob) {
  const panel = document.createElement('div');
  panel.dataset.titleScreen = '';
  panel.hidden = true;
  panel.style.cssText =
    'position:absolute;inset:0;z-index:1;container-type:size;overflow:hidden;pointer-events:none;color:white;background:linear-gradient(145deg,var(--karaxml-title-from,#202e49),var(--karaxml-title-to,#090e1b))';
  const stack = document.createElement('div');
  stack.style.cssText =
    'height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4cqh;text-align:center;font-family:system-ui,sans-serif';
  panel.append(stack);
  parent.append(panel);

  const resize = new ResizeObserver(fit);
  const controller = new AbortController();
  if (logo)
    void appendLogo(stack, logo, controller.signal).catch(() => {
      // Invalid local artwork must not interrupt playback.
    });
  const fields: HTMLElement[] = [];
  for (const key of ['title', 'artist'] as const) {
    const text = metadata[key]?.trim();
    if (!text) continue;
    const field = document.createElement('div');
    field.dataset[key] = '';
    field.dir = 'auto';
    field.textContent = text;
    field.style.cssText =
      'width:88%;line-height:1.15;overflow-wrap:anywhere;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2';
    field.style.fontWeight = key === 'title' ? '750' : '500';
    stack.append(field);
    fields.push(field);
  }

  // Fit on mount and resize only. Keep the two-line clamp at the smallest size.
  function fit() {
    const unit = Math.min(panel.clientWidth / 16, panel.clientHeight / 9);
    if (!unit) return;
    for (const field of fields) {
      const title = field.dataset.title !== undefined;
      const minimum = Math.max(title ? 18 : 14, unit * (title ? 0.72 : 0.45));
      let size = Math.max(minimum, unit * (title ? 1 : 0.65));
      field.style.fontSize = size + 'px';
      while (size > minimum && field.scrollHeight > 2 * size * 1.15 + 2) {
        size = Math.max(minimum, size * 0.9);
        field.style.fontSize = size + 'px';
      }
    }
  }

  resize.observe(panel);
  return {
    update(opacity: number) {
      const hidden = opacity <= 0 || !fields.length;
      if (panel.hidden !== hidden) {
        panel.hidden = hidden;
        if (!hidden) fit();
      }
      if (panel.style.opacity !== String(opacity)) panel.style.opacity = String(opacity);
    },
    dispose() {
      controller.abort();
      resize.disconnect();
      panel.remove();
    },
  };
}
