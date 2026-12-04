import type { Scenario } from '../scenario/types';
export type Phase = { name: 'start' } | { name: 'playing' } | { name: 'stopped'; stopId: string } | { name: 'final' };
export interface PState { phase: Phase; done: ReadonlySet<string>; hidden: boolean; muted: boolean; started: boolean }
export type PEvent = { type: 'tap'; target: 'background' | 'overlay' | 'cta' } | { type: 'mute' } | { type: 'crossed'; stopId: string } | { type: 'final' } | { type: 'hidden' } | { type: 'visible' };
export type Effect = { type: 'playVideo' } | { type: 'pauseVideo' } | { type: 'seek'; time: number }
  | { type: 'showOverlays'; group: 'start' | 'final' | string } | { type: 'hideOverlays' }
  | { type: 'syncTrack' } | { type: 'pauseAudio' } | { type: 'resumeMusic' } | { type: 'startAudio' }
  | { type: 'playClick' } | { type: 'openStore' } | { type: 'applyMute' };
export function initialState(): PState {
  return { phase: { name: 'start' }, done: new Set(), hidden: false, muted: false, started: false };
}
export function reduce(s: PState, e: PEvent, sc: Scenario): { state: PState; effects: Effect[] } {
  const result = (effects: Effect[] = [], changes: Partial<PState> = {}) => ({ state: { ...s, ...changes }, effects });
  if (e.type === 'mute') return result([{ type: 'applyMute' }], { muted: !s.muted });
  if (e.type === 'visible') {
    if (!s.hidden) return result();
    return result(s.started ? s.phase.name === 'playing'
      ? [{ type: 'syncTrack' }, { type: 'playVideo' }, { type: 'resumeMusic' }]
      : [{ type: 'resumeMusic' }] : [], { hidden: false });
  }
  if (s.hidden) return result();
  if (e.type === 'hidden') return result([{ type: 'pauseVideo' }, { type: 'pauseAudio' }], { hidden: true });
  if (e.type === 'tap') {
    if (s.phase.name === 'start' && e.target !== 'cta') return result(
      [...(e.target === 'overlay' ? [{ type: 'playClick' } as const] : []), { type: 'playVideo' }, { type: 'startAudio' }, { type: 'hideOverlays' }], { phase: { name: 'playing' }, started: true });
    if (s.phase.name === 'stopped' && e.target !== 'cta') {
      const stop = sc.stops.find(stop => stop.id === (s.phase as Extract<Phase, {name:'stopped'}>).stopId);
      if (!stop || (stop.resumeOn === 'overlay' && e.target !== 'overlay')) return result();
      return result([...(e.target === 'overlay' ? [{ type: 'playClick' } as const] : []),
        { type: 'hideOverlays' }, { type: 'syncTrack' }, { type: 'playVideo' }],
        { phase: { name: 'playing' }, done: new Set([...s.done, stop.id]) });
    }
    if (s.phase.name === 'final' && (e.target === 'cta' || sc.final.fullscreenCta)) return result([{ type: 'playClick' }, { type: 'openStore' }]);
    return result();
  }
  if (s.phase.name !== 'playing') return result();
  if (e.type === 'crossed') {
    const stop = sc.stops.find(stop => stop.id === e.stopId);
    if (!stop || s.done.has(stop.id)) return result();
    return result([{ type: 'pauseVideo' }, { type: 'pauseAudio' }, { type: 'resumeMusic' }, { type: 'seek', time: stop.time },
      { type: 'showOverlays', group: stop.id }], { phase: { name: 'stopped', stopId: stop.id } });
  }
  if (e.type === 'final') return result([{ type: 'pauseVideo' }, { type: 'pauseAudio' }, { type: 'resumeMusic' },
    { type: 'showOverlays', group: 'final' }], { phase: { name: 'final' } });
  return result();
}


