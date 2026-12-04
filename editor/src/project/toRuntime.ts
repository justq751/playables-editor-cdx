import type { AssetId, LangCode, RuntimeConfig } from '../scenario/types';
import { normalizeAppStoreUrl, normalizeGooglePlayUrl } from '../scenario/storeLinks';
import { resolveAsset, scenarioAssetIds, type Project } from './model';

export async function toRuntimeConfig(p: Project, lang: LangCode, read: (id: AssetId) => Promise<string>): Promise<RuntimeConfig> {
  const assets = Object.fromEntries(await Promise.all([...scenarioAssetIds(p)].map(async id => [id, await read(resolveAsset(p, id, lang))])));
  const ios = normalizeAppStoreUrl(p.scenario.store.ios);
  const android = normalizeGooglePlayUrl(p.scenario.store.android);
  if (!ios || !android) throw new Error('Invalid store URLs');
  return { scenario: { ...p.scenario, store: { ios, android } }, assets, adapter: 'mraid-playturbo' };
}
