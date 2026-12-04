import { beforeEach, expect, it } from 'vitest';
import { useProject } from './store';
import { emptyProject } from './model';
import { blobs } from './blobs';
beforeEach(() => { useProject.getState().replaceProject(emptyProject()); blobs.clear(); });
const state = () => useProject.getState();
it('sorts stops on creation and movement and preserves undo/redo', () => {
  const later = state().addStop(6); state().addStop(4.8);
  expect(state().project.scenario.stops.map(s => s.time)).toEqual([4.8, 6]);
  state().moveStop(later, 1);
  expect(state().project.scenario.stops.map(s => s.time)).toEqual([1, 4.8]);
  useProject.temporal.getState().undo();
  expect(state().project.scenario.stops.map(s => s.time)).toEqual([4.8, 6]);
  useProject.temporal.getState().redo();
  expect(state().project.scenario.stops.map(s => s.time)).toEqual([1, 4.8]);
});
it('keeps bytes outside history', () => {
  const blob = new Blob(['video']);
  const id = state().addAsset({ name: 'v', mime: 'video/mp4', size: 5, kind: 'video' }, blob);
  state().setVideo(id); state().setVideo('other'); useProject.temporal.getState().undo();
  expect(state().project.scenario.video).toBe(id); expect(blobs.get(id)).toBe(blob);
});
it('excludes editLang from history and keeps it through undo', () => {
  state().setEditLang('en'); expect(useProject.temporal.getState().pastStates).toHaveLength(0);
  state().rename('New'); state().setEditLang('de'); useProject.temporal.getState().undo();
  expect(state().project.name).toBe('Untitled'); expect(state().editLang).toBe('de');
});
it('clears both histories when replacing a project', () => {
  state().rename('Old'); useProject.temporal.getState().undo();
  const p = emptyProject(); p.languages = ['en']; p.defaultLang = 'en'; state().replaceProject(p);
  expect(state().editLang).toBe('en');
  expect(useProject.temporal.getState().pastStates).toHaveLength(0);
  expect(useProject.temporal.getState().futureStates).toHaveLength(0);
});
it('edits overlays in all groups with the documented defaults', () => {
  const stop = state().addStop(2);
  const start = state().addOverlay('start', 'hand'), middle = state().addOverlay(stop, 'image'), final = state().addOverlay('final', 'cta');
  expect(state().project.scenario.start.overlays[0].anim).toBe('bounce');
  expect(state().project.scenario.final.cta).toMatchObject({ y: 0.85, w: 0.4, anim: 'vibrate' });
  for (const id of [start, middle, final]) state().updateOverlay(id, { x: 0.2 });
  expect(state().project.scenario.stops[0].overlays[0].x).toBe(0.2);
  for (const id of [start, middle, final]) state().removeOverlay(id);
  expect(state().project.scenario.start.overlays).toEqual([]);
  expect(state().project.scenario.stops[0].overlays).toEqual([]);
  expect(state().project.scenario.final.cta).toBeNull();
  state().setResumeOn(stop, 'overlay'); expect(state().project.scenario.stops[0].resumeOn).toBe('overlay');
  state().removeStop(stop); expect(state().project.scenario.stops).toEqual([]);
});
it('updates settings and variants without retaining caller arrays', () => {
  const langs = ['ru', 'en']; state().setLanguages(langs, 'ru'); langs.push('de');
  state().setVariant('img', 'en', 'img_en'); expect(state().project.variants.img.en).toBe('img_en');
  state().setVariant('img', 'en', null); expect(state().project.variants.img).toEqual({});
  state().setAudio({ mode: 'track', track: 'music' }); state().setPoster('poster');
  state().setStore({ ios: '6618155197' }); state().setFinal({ time: 4, fullscreenCta: true });
  expect(state().project.languages).toEqual(['ru', 'en']);
  expect(state().project.scenario).toMatchObject({ poster: 'poster', audio: { mode: 'track', track: 'music' }, final: { time: 4, fullscreenCta: true } });
  expect(() => state().setLanguages([], 'ru')).toThrow();
});
