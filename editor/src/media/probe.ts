export function classifyFile(f: { name: string; type: string }): 'video' | 'image' | 'audio' | null {
  const types = { 'video/mp4': 'video', 'image/png': 'image', 'image/jpeg': 'image', 'image/webp': 'image', 'audio/mpeg': 'audio' } as const;
  const mime = f.type.toLowerCase();
  if (mime in types) return types[mime as keyof typeof types];
  if (mime && mime !== 'application/octet-stream') return null;
  const ext = f.name.toLowerCase().split('.').pop();
  if (ext === 'mp4') return 'video';
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp') return 'image';
  return ext === 'mp3' ? 'audio' : null;
}

export function sniffVideoCodec(bytes: Uint8Array): 'h264' | 'other' | 'unknown' {
  const text = new TextDecoder('latin1').decode(bytes);
  if (/hvc1|hev1|av01|vp09/.test(text)) return 'other';
  return text.includes('avc1') ? 'h264' : 'unknown';
}

async function withVideo<T>(blob: Blob, event: 'loadedmetadata' | 'loadeddata', read: (video: HTMLVideoElement) => T | Promise<T>): Promise<T> {
  const video = document.createElement('video');
  const url = URL.createObjectURL(blob);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    video.preload = event === 'loadeddata' ? 'auto' : 'metadata';
    video.muted = true;
    video.playsInline = true;
    await new Promise<void>((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('media.loadTimeout')), 15000);
      video.addEventListener(event, () => resolve(), { once: true });
      video.addEventListener('error', () => reject(new Error('media.videoError')), { once: true });
      video.src = url;
    });
    if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth || !video.videoHeight) throw new Error('media.videoError');
    return await read(video);
  } finally {
    clearTimeout(timer);
    video.removeAttribute('src');
    try { video.load(); } finally { URL.revokeObjectURL(url); }
  }
}

export function probeVideo(b: Blob): Promise<{ duration: number; width: number; height: number }> {
  return withVideo(b, 'loadedmetadata', v => ({ duration: v.duration, width: v.videoWidth, height: v.videoHeight }));
}

export async function probeImage(b: Blob): Promise<{ width: number; height: number }> {
  const image = new Image();
  const url = URL.createObjectURL(b);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('media.loadTimeout')), 15000);
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('media.imageError'));
      image.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('media.imageError');
    return { width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    clearTimeout(timer);
    image.onload = image.onerror = null;
    image.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

export function grabPoster(video: Blob, maxSide = 1080, quality = 0.8): Promise<Blob> {
  if (!Number.isFinite(maxSide) || maxSide < 1 || !Number.isFinite(quality) || quality < 0 || quality > 1) return Promise.reject(new Error('media.posterError'));
  return withVideo(video, 'loadeddata', v => {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, maxSide / Math.max(v.videoWidth, v.videoHeight));
    canvas.width = Math.max(1, Math.round(v.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(v.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('media.posterError');
    context.drawImage(v, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob>((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error('media.posterError')), 'image/jpeg', quality,
    ));
  });
}
