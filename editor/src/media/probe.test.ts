import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { classifyFile, sniffVideoCodec, probeVideo, probeImage, grabPoster } from './probe';

const ascii = (text: string) => new TextEncoder().encode(text);
let video: HTMLVideoElement;
let img: HTMLImageElement;
const revoke = vi.fn();
beforeEach(() => {
  revoke.mockClear();
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: revoke });
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const create = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    const element = create(tag);
    if (tag === 'video') {
      video = element as HTMLVideoElement;
      Object.defineProperties(video, { duration: { value: 8 }, videoWidth: { value: 1920 }, videoHeight: { value: 1080 } });
    }
    return element;
  });
  img = create('img');
  Object.defineProperties(img, { naturalWidth: { value: 640 }, naturalHeight: { value: 480 } });
  vi.stubGlobal('Image', vi.fn(function () { return img; }));
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it.each([
  ['a.mp4', 'video/mp4', 'video'], ['A.MP4', '', 'video'],
  ['a.webm', 'video/webm', null], ['a.webp', 'image/webp', 'image'],
  ['a.png', 'image/png', 'image'], ['a.jpeg', '', 'image'],
  ['a.mp3', 'audio/mpeg', 'audio'], ['a.MP3', 'application/octet-stream', 'audio'],
  ['a.gif', 'image/gif', null], ['a.exe', '', null],
])('classifies %s (%s)', (name, type, kind) => expect(classifyFile({ name, type })).toBe(kind));

it('detects supported and unsupported codec markers and the real MP4 fixture', () => {
  expect(sniffVideoCodec(ascii('....ftypisom....avc1....'))).toBe('h264');
  for (const codec of ['hvc1', 'hev1', 'av01', 'vp09']) expect(sniffVideoCodec(ascii('ftyp ' + codec))).toBe('other');
  expect(sniffVideoCodec(ascii('ftyp nothing'))).toBe('unknown');
  expect(sniffVideoCodec(new Uint8Array(readFileSync('tests/fixtures/sample.mp4')))).toBe('h264');
});

it('reads metadata and releases the video URL', async () => {
  const result = probeVideo(new Blob());
  video.dispatchEvent(new Event('loadedmetadata'));
  await expect(result).resolves.toEqual({ duration: 8, width: 1920, height: 1080 });
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
  expect(video.hasAttribute('src')).toBe(false);
});

it('releases failed video and image URLs', async () => {
  const failedVideo = probeVideo(new Blob());
  video.dispatchEvent(new Event('error'));
  await expect(failedVideo).rejects.toThrow('media.videoError');
  const failedImage = probeImage(new Blob());
  img.dispatchEvent(new Event('error'));
  await expect(failedImage).rejects.toThrow('media.imageError');
  expect(revoke).toHaveBeenCalledTimes(2);
});

it('reads image dimensions and releases its URL', async () => {
  const result = probeImage(new Blob());
  img.dispatchEvent(new Event('load'));
  await expect(result).resolves.toEqual({ width: 640, height: 480 });
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
});

it('bounds loading time and releases its URL', async () => {
  vi.useFakeTimers();
  const rejection = expect(probeVideo(new Blob())).rejects.toThrow('media.loadTimeout');
  await vi.advanceTimersByTimeAsync(15000);
  await rejection;
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
});

it('captures the first decoded frame as a scaled JPEG', async () => {
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });
  const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(jpeg));
  const result = grabPoster(new Blob());
  expect(video.currentTime).toBe(0);
  video.dispatchEvent(new Event('loadeddata'));
  await expect(result).resolves.toBe(jpeg);
  expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 1080, 608);
  expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.8);
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
});

it('rejects failed canvas encoding and releases the URL', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(null));
  const result = grabPoster(new Blob());
  video.dispatchEvent(new Event('loadeddata'));
  await expect(result).rejects.toThrow('media.posterError');
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
});
