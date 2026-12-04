import type { RuntimeConfig } from '../scenario/types';
export const SIZE_LIMIT = 5_000_000;
export function base64Len(bytes: number): number { return 4 * Math.ceil(bytes / 3); }
export function scriptSafeJson(v: unknown): string { return JSON.stringify(v).replace(/</g, '\\u003c'); }
export function buildAdHtml(cfg: RuntimeConfig, runtimeJs: string): string {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,user-scalable=no,initial-scale=1.0,minimum-scale=1.0,maximum-scale=1.0">
<style>html,body,#pa-root{width:100%;height:100%;margin:0;overflow:hidden;background:#000}</style></head>
<body><div id="pa-root"></div><script>window.__PA__=${scriptSafeJson(cfg)};</script><script>${runtimeJs}</script></body></html>`;
}

