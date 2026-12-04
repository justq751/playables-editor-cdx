import { expect, it } from 'vitest';
import type { RuntimeConfig } from '../scenario/types';
import { base64Len, buildAdHtml, scriptSafeJson, SIZE_LIMIT } from './buildHtml';
it('estimates base64 padding', () => {
  expect([0,1,3,4].map(base64Len)).toEqual([0,4,4,8]); expect(SIZE_LIMIT).toBe(5_000_000);
});
it('escapes script tags while preserving JSON data', () => {
  const value={a:'</script><script>alert(1)</script>'};
  expect(scriptSafeJson(value)).not.toContain('<');
  expect(JSON.parse(scriptSafeJson(value))).toEqual(value);
});
it('builds a self-contained document with config before runtime', () => {
  const cfg:RuntimeConfig={adapter:'mraid-playturbo',assets:{},
    scenario:{version:1,video:null,poster:null,audio:{mode:'video',track:null,music:null,click:null},
      start:{overlays:[]},stops:[],final:{time:'end',cta:null,fullscreenCta:false},store:{ios:'</script>',android:''}}};
  const html=buildAdHtml(cfg,'console.log(1)');
  expect(html).toMatch(/^<!DOCTYPE html>/);
  expect(html).toContain('<div id="pa-root"></div>');
  expect(html).toContain('content="width=device-width,user-scalable=no,initial-scale=1.0,minimum-scale=1.0,maximum-scale=1.0"');
  expect(html.indexOf('window.__PA__=')).toBeLessThan(html.indexOf('console.log(1)'));
  const parsed=new DOMParser().parseFromString(html,'text/html');
  expect(parsed.scripts).toHaveLength(2);
  expect(parsed.querySelectorAll('script[src],link[href]')).toHaveLength(0);
});

