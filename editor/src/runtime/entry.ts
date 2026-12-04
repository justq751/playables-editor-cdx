import type { RuntimeConfig } from '../scenario/types';
import { createPlayer } from './player';
import { mraidPlayturboAdapter } from './adapter';
const cfg = (window as Window & { __PA__?: RuntimeConfig }).__PA__;
const root = document.getElementById('pa-root');
if (cfg && root) {
  const adapter = mraidPlayturboAdapter(window);
  adapter.whenReady(() => createPlayer(root, cfg, adapter));
}

