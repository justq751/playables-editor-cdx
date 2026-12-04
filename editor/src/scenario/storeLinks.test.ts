import { describe, expect, it } from 'vitest';
import { normalizeAppStoreUrl as ios, normalizeGooglePlayUrl as android } from './storeLinks';
describe('store links', () => {
  it.each(['itunes.apple.com/ru/app/id6618155197/id6618155197', 'https://apps.apple.com/ru/app/id6618155197', 'id6618155197', '6618155197', 'https://apps.apple.com/ru/app/domovyata/id6618155197?l=en'])('normalizes iOS %s', s => expect(ios(s)).toBe('https://apps.apple.com/app/id6618155197'));
  it.each(['asrtum.ent.domovyata', 'https://play.google.com/store/apps/details?id=asrtum.ent.domovyata&hl=ru', 'play.google.com/store/apps/details?hl=ru&id=asrtum.ent.domovyata'])('normalizes Android %s', s => expect(android(s)).toBe('https://play.google.com/store/apps/details?id=asrtum.ent.domovyata'));
  it.each(['', 'https://example.com', 'domovyata'])('rejects invalid %s', s => { expect(ios(s)).toBeNull(); expect(android(s)).toBeNull(); });
});

