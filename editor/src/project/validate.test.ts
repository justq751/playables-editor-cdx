import { expect, it } from 'vitest';
import { emptyProject, missingTranslations, referencedAssetIds, resolveAsset } from './model';
import { validateProject } from './validate';
it('reports empty required fields', () => {
  expect(validateProject(emptyProject()).map(i => i.code)).toEqual(expect.arrayContaining(['noVideo', 'noCta', 'badIosUrl', 'badAndroidUrl']));
});
it('resolves requested language then default language then base', () => {
  const p = emptyProject(); p.variants.img = { en: 'img_en', ru: 'img_ru' };
  expect(resolveAsset(p, 'img', 'en')).toBe('img_en'); expect(resolveAsset(p, 'img', 'de')).toBe('img_ru');
  delete p.variants.img.ru; expect(resolveAsset(p, 'img', 'de')).toBe('img');
});
it('marks only translated scenario assets missing and includes reachable variants', () => {
  const p = emptyProject(); p.languages = ['ru', 'en', 'de']; p.scenario.poster = 'img';
  p.variants = { img: { en: 'img_en' }, img_en: { de: 'nested' }, orphan: { en: 'unused' } };
  expect(missingTranslations(p)).toEqual([{ asset: 'img', lang: 'de' }]);
  expect(referencedAssetIds(p)).toEqual(new Set(['img', 'img_en', 'nested']));
  p.variants.nested = { ru: 'img' }; expect(referencedAssetIds(p).size).toBe(3);
});
it('checks stop and final ranges against every resolved video duration', () => {
  const p = emptyProject(); p.languages = ['ru', 'en']; p.scenario.video = 'v';
  p.assets.v = { id: 'v', name: 'v', mime: 'video/mp4', kind: 'video', size: 1, duration: 10, codec: 'h264' };
  p.assets.en = { ...p.assets.v, id: 'en', duration: 8, codec: 'other' }; p.variants.v = { en: 'en' };
  p.scenario.stops = [{ id: 'stop', time: 9, overlays: [], resumeOn: 'anywhere' }]; p.scenario.final.time = 9.5;
  const issues = validateProject(p);
  expect(issues).toContainEqual({ level: 'warning', code: 'durationMismatch', lang: 'en', ref: 'en' });
  expect(issues).toContainEqual({ level: 'warning', code: 'notH264', lang: 'en', ref: 'en' });
  expect(issues.filter(i => i.code === 'stopOutOfRange')).toEqual([
    { level: 'error', code: 'stopOutOfRange', lang: 'en', ref: 'stop' },
    { level: 'error', code: 'stopOutOfRange', lang: 'en', ref: 'final' },
  ]);
  p.scenario.stops[0].time = -1; expect(validateProject(p).filter(i => i.ref === 'stop')).toHaveLength(2);
});
