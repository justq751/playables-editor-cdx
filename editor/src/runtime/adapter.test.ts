import { expect, it, vi } from 'vitest';
import { mraidPlayturboAdapter, pickStoreUrl } from './adapter';
const fake = (extra: object) => ({ location: { href: '' }, ...extra }) as unknown as Window;
it('waits once for MRAID ready then calls gameReady', () => {
  const addEventListener = vi.fn(), gameReady = vi.fn();
  const adapter = mraidPlayturboAdapter(fake({ mraid: { getState: ()=>'loading', addEventListener }, gameReady }));
  const cb = vi.fn(); adapter.whenReady(cb); expect(cb).not.toHaveBeenCalled();
  addEventListener.mock.calls[0][1](); addEventListener.mock.calls[0][1]();
  expect(cb).toHaveBeenCalledOnce(); expect(gameReady).toHaveBeenCalledOnce();
});
it('signals readiness immediately without MRAID', () => {
  const gameReady=vi.fn(), cb=vi.fn(); mraidPlayturboAdapter(fake({gameReady})).whenReady(cb);
  expect(cb).toHaveBeenCalledOnce(); expect(gameReady).toHaveBeenCalledOnce();
});
it('calls gameEnd, install, and MRAID open once in order', () => {
  const calls:string[] = [];
  const w = fake({gameEnd:()=>calls.push('end'),install:()=>calls.push('install'),mraid:{open:(url:string)=>calls.push(url)}});
  mraidPlayturboAdapter(w).openStore('https://x'); expect(calls).toEqual(['end','install','https://x']);
});
it('uses location without MRAID', () => {
  const w=fake({}); mraidPlayturboAdapter(w).openStore('https://x'); expect(w.location.href).toBe('https://x');
});
it('selects and normalizes store by platform', () => {
  const store={ios:'id6618155197',android:'asrtum.ent.domovyata'};
  expect(pickStoreUrl('iPhone',store)).toBe('https://apps.apple.com/app/id6618155197');
  expect(pickStoreUrl('iPad',store)).toContain('apps.apple.com');
  expect(pickStoreUrl('Android',store)).toBe('https://play.google.com/store/apps/details?id=asrtum.ent.domovyata');
  expect(pickStoreUrl('Windows',store)).toContain('play.google.com');
});

