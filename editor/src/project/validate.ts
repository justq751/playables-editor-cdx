import { normalizeAppStoreUrl, normalizeGooglePlayUrl } from '../scenario/storeLinks';
import { missingTranslations, resolveAsset, type Project } from './model';
export { missingTranslations, referencedAssetIds, resolveAsset } from './model';

export type Issue = { level: 'error' | 'warning'; code: 'noVideo' | 'noCta' | 'badIosUrl' | 'badAndroidUrl' | 'stopOutOfRange' | 'durationMismatch' | 'notH264' | 'missingTranslation' | 'overSize'; lang?: string; ref?: string };
export function validateProject(p: Project): Issue[] {
  const issues: Issue[] = [];
  if (!p.scenario.video) issues.push({ level: 'error', code: 'noVideo' });
  if (!p.scenario.final.cta) issues.push({ level: 'error', code: 'noCta' });
  if (!normalizeAppStoreUrl(p.scenario.store.ios)) issues.push({ level: 'error', code: 'badIosUrl' });
  if (!normalizeGooglePlayUrl(p.scenario.store.android)) issues.push({ level: 'error', code: 'badAndroidUrl' });
  const videoId = p.scenario.video;
  const defaultDuration = videoId ? p.assets[resolveAsset(p, videoId, p.defaultLang)]?.duration : undefined;
  for (const lang of p.languages) {
    if (!videoId) continue;
    const video = p.assets[resolveAsset(p, videoId, lang)];
    if (!video || video.kind !== 'video') { issues.push({ level: 'error', code: 'noVideo', lang }); continue; }
    if (video.codec !== 'h264') issues.push({ level: 'warning', code: 'notH264', lang, ref: video.id });
    if (video.duration !== undefined && defaultDuration !== undefined && Math.abs(video.duration - defaultDuration) > 0.1) {
      issues.push({ level: 'warning', code: 'durationMismatch', lang, ref: video.id });
    }
    for (const stop of [...p.scenario.stops, { id: 'final', time: p.scenario.final.time }]) {
      if (stop.time !== 'end' && (!Number.isFinite(stop.time) || stop.time < 0 || (video.duration !== undefined && stop.time > video.duration))) {
        issues.push({ level: 'error', code: 'stopOutOfRange', lang, ref: stop.id });
      }
    }
  }
  for (const { asset, lang } of missingTranslations(p)) issues.push({ level: 'warning', code: 'missingTranslation', lang, ref: asset });
  return issues;
}
