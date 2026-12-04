import { create } from 'zustand';
import { temporal } from 'zundo';
import type { AssetId, LangCode, Overlay, Scenario, Stop } from '../scenario/types';
import { emptyProject, type AssetMeta, type Project } from './model';
import { blobs } from './blobs';

interface ProjectState {
  project: Project; editLang: LangCode;
  addAsset(meta: Omit<AssetMeta, 'id'>, blob: Blob): AssetId;
  setVariant(base: AssetId, lang: LangCode, v: AssetId | null): void;
  setVideo(id: AssetId): void; setPoster(id: AssetId): void;
  addStop(time: number): string; moveStop(id: string, time: number): void; removeStop(id: string): void;
  setResumeOn(id: string, mode: Stop['resumeOn']): void;
  addOverlay(group: string, asset: AssetId): string;
  updateOverlay(id: string, patch: Partial<Omit<Overlay, 'id'>>): void; removeOverlay(id: string): void;
  setFinal(patch: Partial<Omit<Scenario['final'], 'cta'>>): void;
  setAudio(patch: Partial<Scenario['audio']>): void; setStore(patch: Partial<Scenario['store']>): void;
  setLanguages(langs: LangCode[], def: LangCode): void; setEditLang(lang: LangCode): void;
  rename(name: string): void; replaceProject(project: Project): void;
}
function overlays(p: Project): Overlay[][] {
  return [p.scenario.start.overlays, ...p.scenario.stops.map(s => s.overlays)];
}
function sorted(p: Project) { p.scenario.stops.sort((a, b) => a.time - b.time); }
export const useProject = create<ProjectState>()(temporal((set, get) => {
  const change = (edit: (project: Project) => void) => {
    const project = structuredClone(get().project);
    edit(project);
    set({ project });
  };
  return {
    project: emptyProject(), editLang: 'ru',
    addAsset(meta, blob) {
      const id = crypto.randomUUID();
      blobs.set(id, blob);
      change(p => { p.assets[id] = { ...meta, id }; });
      return id;
    },
    setVariant(base, lang, v) { change(p => {
      if (v === null) { delete p.variants[base]?.[lang]; }
      else { (p.variants[base] ??= {})[lang] = v; }
    }); },
    setVideo(id) { change(p => { p.scenario.video = id; }); },
    setPoster(id) { change(p => { p.scenario.poster = id; }); },
    addStop(time) {
      const id = crypto.randomUUID();
      change(p => { p.scenario.stops.push({ id, time, overlays: [], resumeOn: 'anywhere' }); sorted(p); });
      return id;
    },
    moveStop(id, time) { change(p => { const s = p.scenario.stops.find(s => s.id === id); if (s) s.time = time; sorted(p); }); },
    removeStop(id) { change(p => { p.scenario.stops = p.scenario.stops.filter(s => s.id !== id); }); },
    setResumeOn(id, mode) { change(p => { const s = p.scenario.stops.find(s => s.id === id); if (s) s.resumeOn = mode; }); },
    addOverlay(group, asset) {
      const id = crypto.randomUUID();
      change(p => {
        const cta = group === 'final';
        const hand = /hand/i.test(asset + ' ' + p.assets[asset]?.name);
        const overlay: Overlay = { id, asset, x: 0.5, y: cta ? 0.85 : 0.5, w: cta ? 0.4 : 0.25, anim: cta ? 'vibrate' : hand ? 'bounce' : 'none' };
        if (cta) p.scenario.final.cta = overlay;
        else if (group === 'start') p.scenario.start.overlays.push(overlay);
        else p.scenario.stops.find(s => s.id === group)?.overlays.push(overlay);
      });
      return id;
    },
    updateOverlay(id, patch) { change(p => {
      const o = [...overlays(p).flat(), p.scenario.final.cta].find(o => o?.id === id);
      if (o) Object.assign(o, patch);
    }); },
    removeOverlay(id) { change(p => {
      for (const group of overlays(p)) { const i = group.findIndex(o => o.id === id); if (i !== -1) group.splice(i, 1); }
      if (p.scenario.final.cta?.id === id) p.scenario.final.cta = null;
    }); },
    setFinal(patch) { change(p => { Object.assign(p.scenario.final, patch); }); },
    setAudio(patch) { change(p => { Object.assign(p.scenario.audio, patch); }); },
    setStore(patch) { change(p => { Object.assign(p.scenario.store, patch); }); },
    setLanguages(langs, def) {
      if (!langs.length || !langs.includes(def)) throw new Error('Default language must be in languages');
      change(p => { p.languages = [...new Set(langs)]; p.defaultLang = def; });
      if (!langs.includes(get().editLang)) set({ editLang: def });
    },
    setEditLang(editLang) { set({ editLang }); },
    rename(name) { change(p => { p.name = name; }); },
    replaceProject(project) {
      const history = useProject.temporal.getState();
      const wasTracking = history.isTracking;
      history.pause();
      set({ project, editLang: project.defaultLang });
      history.clear();
      if (wasTracking) history.resume();
    },
  };
}, { partialize: state => ({ project: state.project }), equality: (a, b) => a.project === b.project }));

