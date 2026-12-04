import type { AssetId, LangCode, Scenario } from '../scenario/types';

export interface AssetMeta {
  id: AssetId; name: string; mime: string; size: number; kind: 'video' | 'image' | 'audio';
  duration?: number; width?: number; height?: number;
  codec?: 'h264' | 'other' | 'unknown'; autoPoster?: boolean;
}
export interface Project {
  id: string; name: string; languages: LangCode[]; defaultLang: LangCode;
  scenario: Scenario; assets: Record<AssetId, AssetMeta>;
  variants: Record<AssetId, Record<LangCode, AssetId>>;
}
export function emptyProject(): Project {
  return {
    id: crypto.randomUUID(), name: 'Untitled', languages: ['ru'], defaultLang: 'ru', assets: {}, variants: {},
    scenario: {
      version: 1, video: null, poster: null,
      audio: { mode: 'video', track: null, music: null, click: null },
      start: { overlays: [] }, stops: [], final: { time: 'end', cta: null, fullscreenCta: false },
      store: { ios: '', android: '' },
    },
  };
}
export function resolveAsset(p: Project, id: AssetId, lang: LangCode): AssetId {
  return p.variants[id]?.[lang] ?? p.variants[id]?.[p.defaultLang] ?? id;
}
export function scenarioAssetIds(p: Project): Set<AssetId> {
  const s = p.scenario;
  return new Set([
    s.video, s.poster, s.audio.mode === 'track' ? s.audio.track : null, s.audio.music, s.audio.click,
    ...s.start.overlays.map(o => o.asset), ...s.stops.flatMap(stop => stop.overlays.map(o => o.asset)), s.final.cta?.asset,
  ].filter((id): id is AssetId => id != null));
}
export function referencedAssetIds(p: Project): Set<AssetId> {
  const ids = scenarioAssetIds(p);
  for (const id of ids) for (const variant of Object.values(p.variants[id] ?? {})) ids.add(variant);
  return ids;
}
export function missingTranslations(p: Project): { asset: AssetId; lang: LangCode }[] {
  return [...scenarioAssetIds(p)].flatMap(asset =>
    Object.keys(p.variants[asset] ?? {}).length === 0 ? [] :
      p.languages.filter(lang => lang !== p.defaultLang && !p.variants[asset]?.[lang]).map(lang => ({ asset, lang })),
  );
}
