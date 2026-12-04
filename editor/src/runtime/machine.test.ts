import { expect, it } from 'vitest';
import type { Scenario } from '../scenario/types';
import { initialState, reduce, type PEvent, type PState } from './machine';
export const scenario: Scenario = { version: 1, video: 'v', poster: null,
  audio: { mode: 'track', track: 't', music: 'm', click: 'c' }, start: { overlays: [] },
  stops: [{ id: 'a', time: 4.8, overlays: [], resumeOn: 'anywhere' }, { id: 'b', time: 6, overlays: [], resumeOn: 'overlay' }],
  final: { time: 7.1, cta: null, fullscreenCta: false }, store: { ios: '6618155197', android: 'com.example.app' } };
const tap = (target: 'background' | 'overlay' | 'cta'): PEvent => ({ type: 'tap', target });
const playing = reduce(initialState(), tap('background'), scenario).state;
const a = reduce(playing, { type: 'crossed', stopId: 'a' }, scenario).state;
const b = reduce(playing, { type: 'crossed', stopId: 'b' }, scenario).state;
const final = reduce(playing, { type: 'final' }, scenario).state;
const types = (s: PState, e: PEvent, sc = scenario) => reduce(s, e, sc).effects.map(e => e.type);
it('starts on first tap and ignores rapid repeat taps', () => {
  expect(types(initialState(), tap('background'))).toEqual(['playVideo', 'startAudio', 'hideOverlays']);
  const resumed = reduce(a, tap('background'), scenario);
  expect(resumed.state.done.has('a')).toBe(true);
  expect(types(resumed.state, tap('background'))).toEqual([]);
  expect(resumed.state.done.has('b')).toBe(false);
});
it('seeks to the exact stop and preserves the input done set', () => {
  expect(reduce(playing, { type:'crossed', stopId:'a' }, scenario).effects).toEqual([
    {type:'pauseVideo'}, {type:'pauseAudio'}, {type:'resumeMusic'}, {type:'seek',time:4.8}, {type:'showOverlays',group:'a'}]);
  expect(a.done.size).toBe(0);
  expect(types(a, {type:'crossed',stopId:'b'})).toEqual([]);
});
it('honors resume target and clicks overlays once', () => {
  expect(types(b, tap('background'))).toEqual([]);
  expect(types(b, tap('overlay'))).toEqual(['playClick','hideOverlays','syncTrack','playVideo']);
  expect(types(a, tap('background'))).toEqual(['hideOverlays','syncTrack','playVideo']);
});
it('only opens store in final and once per tap', () => {
  expect(types(playing, tap('cta'))).toEqual([]);
  expect(types(final, tap('cta'))).toEqual(['playClick','openStore']);
  expect(types(final, tap('background'))).toEqual([]);
  expect(types(final, tap('background'), {...scenario, final:{...scenario.final,fullscreenCta:true}})).toEqual(['playClick','openStore']);
});
it('visibility preserves phase and blocks hidden input', () => {
  for (const state of [playing, a, final]) {
    const hidden = reduce(state, {type:'hidden'}, scenario);
    expect(hidden.effects.map(e=>e.type)).toEqual(['pauseVideo','pauseAudio']);
    expect(types(hidden.state, tap('background'))).toEqual([]);
    const visible = reduce(hidden.state, {type:'visible'}, scenario);
    expect(visible.state.phase).toEqual(state.phase);
    expect(visible.effects.map(e=>e.type)).toEqual(state===playing ? ['syncTrack','playVideo','resumeMusic'] : ['resumeMusic']);
  }
  expect(types(initialState(), {type:'visible'})).toEqual([]);
});
it('toggles mute and pauses for final', () => {
  expect(reduce(playing, {type:'mute'}, scenario).state.muted).toBe(true);
  expect(types(playing, {type:'mute'})).toEqual(['applyMute']);
  expect(types(playing, {type:'final'})).toEqual(['pauseVideo','pauseAudio','resumeMusic','showOverlays']);
});

