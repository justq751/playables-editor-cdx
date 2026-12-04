import { normalizeAppStoreUrl, normalizeGooglePlayUrl } from '../scenario/storeLinks';
export interface NetworkAdapter { whenReady(cb: () => void): void; openStore(url: string): void }
export interface Mraid {
  getState(): string;
  addEventListener(event: string, cb: (...args: any[]) => void): void;
  removeEventListener?(event: string, cb: (...args: any[]) => void): void;
  open(url: string): void;
  isViewable?(): boolean;
}
export type AdWindow = Window & typeof globalThis & { mraid?: Mraid; gameReady?: () => void; gameEnd?: () => void; install?: () => void };
export function mraidPlayturboAdapter(w: Window): NetworkAdapter {
  const ad = w as AdWindow;
  return {
    whenReady(cb) {
      let called = false;
      const ready = () => {
        if (called) return;
        called = true;
        ad.mraid?.removeEventListener?.('ready', ready);
        ad.gameReady?.();
        cb();
      };
      if (ad.mraid?.getState() === 'loading') ad.mraid.addEventListener('ready', ready);
      else ready();
    },
    openStore(url) {
      ad.gameEnd?.();
      ad.install?.();
      if (ad.mraid) ad.mraid.open(url);
      else ad.location.href = url;
    },
  };
}
export function pickStoreUrl(ua: string, store: { ios: string; android: string }): string {
  return (/iPhone|iPad|iPod/i.test(ua) ? normalizeAppStoreUrl(store.ios) : normalizeGooglePlayUrl(store.android)) ?? '';
}


