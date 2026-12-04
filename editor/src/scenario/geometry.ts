import type { Overlay } from './types';
export interface Size { w: number; h: number }
export interface Rect extends Size { x: number; y: number }
export function coverRect(container: Size, video: Size): Rect {
  const s = Math.max(container.w / video.w, container.h / video.h);
  const w = video.w * s, h = video.h * s;
  return { x: (container.w - w) / 2, y: (container.h - h) / 2, w, h };
}
export function overlayToPx(o: Pick<Overlay, 'x' | 'y' | 'w'>, r: Rect) {
  return { left: r.x + o.x * r.w, top: r.y + o.y * r.h, width: o.w * r.w };
}
export function pxToOverlay(px: { left: number; top: number; width: number }, r: Rect) {
  return { x: (px.left - r.x) / r.w, y: (px.top - r.y) / r.h, w: px.width / r.w };
}

