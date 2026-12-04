import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import * as idb from 'idb-keyval';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startAutosave, loadAutosave } from './autosave';
import { useProject } from './store';
import { emptyProject } from './model';
import { blobs } from './blobs';
vi.mock('idb-keyval', async importOriginal => {
  const actual = await importOriginal<typeof import('idb-keyval')>();
  return { ...actual, get: vi.fn(actual.get), set: vi.fn(actual.set) };
});
vi.stubGlobal('Blob', NodeBlob);
let stop: (() => void) | undefined;
beforeEach(async () => { await idb.clear(); blobs.clear(); useProject.getState().replaceProject(emptyProject()); vi.clearAllMocks(); vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); });
afterEach(() => { stop?.(); stop = undefined; vi.useRealTimers(); vi.restoreAllMocks(); });
it('debounces project edits, skips editLang, and stops cleanly', async () => {
  const write = vi.mocked(idb.set); stop = startAutosave();
  useProject.getState().setEditLang('en'); await vi.advanceTimersByTimeAsync(1000); expect(write).not.toHaveBeenCalled();
  useProject.getState().rename('X'); await vi.advanceTimersByTimeAsync(500);
  useProject.getState().rename('Y'); await vi.advanceTimersByTimeAsync(999); expect(write).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1); expect(write).toHaveBeenCalledOnce();
  expect((await loadAutosave())!.project.name).toBe('Y');
  useProject.getState().rename('Z'); stop(); await vi.advanceTimersByTimeAsync(1000);
  expect((await loadAutosave())!.project.name).toBe('Y');
});
it('roundtrips referenced blobs through IndexedDB', async () => {
  stop = startAutosave(); const blob = new Blob(['video'], { type: 'video/mp4' });
  const id = useProject.getState().addAsset({ name: 'v', mime: blob.type, size: blob.size, kind: 'video' }, blob);
  useProject.getState().setVideo(id); await vi.advanceTimersByTimeAsync(1000);
  const saved = await loadAutosave(); expect(await saved!.blobs.get(id)!.text()).toBe('video');
});
it('reports quota failure without throwing or changing live state and recovers', async () => {
  vi.mocked(idb.set).mockRejectedValueOnce(new DOMException('Quota exceeded', 'QuotaExceededError'));
  const onError = vi.fn(); stop = startAutosave({ onError });
  useProject.getState().rename('Y'); await vi.advanceTimersByTimeAsync(1000);
  expect(onError).toHaveBeenCalledOnce(); expect(useProject.getState().project.name).toBe('Y');
  useProject.getState().rename('Recovered'); await vi.advanceTimersByTimeAsync(1000);
  expect((await loadAutosave())!.project.name).toBe('Recovered');
});
it('returns null when IndexedDB is unavailable or saved data is malformed', async () => {
  vi.mocked(idb.get).mockRejectedValueOnce(new Error('Denied'));
  expect(await loadAutosave()).toBeNull();
  await idb.set('current', { project: {}, blobs: [] }); expect(await loadAutosave()).toBeNull();
  const p = emptyProject(); p.scenario.video = 'missing';
  await idb.set('current', { project: p, blobs: [] }); expect(await loadAutosave()).toBeNull();
});
it('serializes overlapping saves so the latest edit wins', async () => {
  let finish: (() => void) | undefined;
  const write = vi.mocked(idb.set).mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
  stop = startAutosave(); useProject.getState().rename('Old'); await vi.advanceTimersByTimeAsync(1000);
  useProject.getState().rename('Latest'); await vi.advanceTimersByTimeAsync(1000); expect(write).toHaveBeenCalledOnce();
  finish!(); await vi.advanceTimersByTimeAsync(0);
  expect(write).toHaveBeenCalledTimes(2); expect((await loadAutosave())!.project.name).toBe('Latest');
});

