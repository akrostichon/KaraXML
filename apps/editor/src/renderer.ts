const picker = document.querySelector('input')!;
const audio = document.querySelector('audio')!;
const status = document.querySelector('output')!;

picker.onchange = () => {
  const file = picker.files?.[0];
  if (!file) return;
  audio.pause();
  if (audio.src) URL.revokeObjectURL(audio.src);
  audio.removeAttribute('src');
  audio.load();
  if (!/\.mp3$/i.test(file.name)) {
    status.value = 'Select an MP3 file.';
    return;
  }
  status.value = 'Loading…';
  audio.src = URL.createObjectURL(file);
};
audio.onerror = () => {
  status.value = 'Cannot play this recording. Choose another MP3.';
};
audio.ontimeupdate = audio.onloadedmetadata = () => {
  if (audio.src && !audio.error) status.value = Math.floor(audio.currentTime * 1000) + ' ms';
};
export {};
