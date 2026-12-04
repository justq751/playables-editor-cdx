import {it,expect} from 'vitest';
it('injects app version',()=>expect(typeof __APP_VERSION__).toBe('string'));
