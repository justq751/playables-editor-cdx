import { expect, it, vi } from 'vitest';
import { emptyProject } from './model';
import { toRuntimeConfig } from './toRuntime';
it('reads only scenario assets using resolved IDs while retaining base keys', async () => {
  const p = emptyProject(); p.scenario.poster = 'img'; p.variants.img = { en: 'img_en' }; p.scenario.audio.track = 'inactive';
  p.scenario.store = { ios: '6618155197', android: 'asrtum.ent.domovyata' };
  const read = vi.fn(async id => 'data:' + id); const cfg = await toRuntimeConfig(p, 'en', read);
  expect(cfg.assets).toEqual({ img: 'data:img_en' }); expect(read).toHaveBeenCalledExactlyOnceWith('img_en');
  expect(cfg.scenario.poster).toBe('img');
  expect(cfg.scenario.store.ios).toBe('https://apps.apple.com/app/id6618155197');
  expect(cfg.scenario.store.android).toBe('https://play.google.com/store/apps/details?id=asrtum.ent.domovyata');
  expect(p.scenario.store.ios).toBe('6618155197');
});
