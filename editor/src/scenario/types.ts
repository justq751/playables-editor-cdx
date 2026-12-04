export type AssetId = string;
export type LangCode = string;
export type Anim = 'none' | 'bounce' | 'vibrate' | 'pulse';
export interface Overlay { id: string; asset: AssetId; x: number; y: number; w: number; anim: Anim }
export interface Stop { id: string; time: number; overlays: Overlay[]; resumeOn: 'anywhere' | 'overlay' }
export interface Scenario {
  version: 1;
  video: AssetId | null; poster: AssetId | null;
  audio: { mode: 'video' | 'track'; track: AssetId | null; music: AssetId | null; click: AssetId | null };
  start: { overlays: Overlay[] };
  stops: Stop[];
  final: { time: number | 'end'; cta: Overlay | null; fullscreenCta: boolean };
  store: { ios: string; android: string };
}
export interface RuntimeConfig { scenario: Scenario; assets: Record<AssetId, string>; adapter: 'mraid-playturbo' }

