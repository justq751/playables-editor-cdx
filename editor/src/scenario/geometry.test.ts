import { expect, it } from 'vitest';
import { coverRect, overlayToPx, pxToOverlay } from './geometry';
const video = { w: 1080, h: 1920 };
it('covers and centers a tall container', () => {
  const r = coverRect({ w: 390, h: 844 }, video);
  expect(r.w).toBeCloseTo(474.75); expect(r.h).toBe(844); expect(r.x).toBeCloseTo(-42.375); expect(r.y).toBe(0);
});
it('covers and centers a wide container', () => {
  const r = coverRect({ w: 820, h: 1180 }, video);
  expect(r.w).toBe(820); expect(r.h).toBeCloseTo(1457.78, 1); expect(r.y).toBeCloseTo(-138.89, 1);
});
it('roundtrips overlay coordinates', () => {
  const r = coverRect({ w: 360, h: 800 }, video), o = { x: .45, y: .7, w: .2 };
  const back = pxToOverlay(overlayToPx(o, r), r);
  expect(back.x).toBeCloseTo(o.x); expect(back.y).toBeCloseTo(o.y); expect(back.w).toBeCloseTo(o.w);
});

