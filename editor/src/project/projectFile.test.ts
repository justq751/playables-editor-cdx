import { Blob as NodeBlob } from 'node:buffer';
import { strToU8, zipSync } from 'fflate';
import { beforeEach, expect, it, vi } from 'vitest';
import { emptyProject, type Project } from './model';
import { blobs as liveBlobs } from './blobs';
import { useProject } from './store';
import { loadProjectFile, saveProjectFile } from './projectFile';
vi.stubGlobal('Blob', NodeBlob);
const zipOf = (files: Record<string, string>) => new Blob([zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]))) as Uint8Array<ArrayBuffer>]);
function fixture() {
  const p = emptyProject(); p.scenario.video = 'v'; p.scenario.poster = 'poster'; p.languages.push('en');
  p.variants = { poster: { en: 'poster_en' }, poster_en: { ru: 'nested' } };
  const blobs = new Map<string, Blob>();
  for (const id of ['v', 'poster', 'poster_en', 'nested']) {
    const blob = new Blob([id], { type: id === 'v' ? 'video/mp4' : 'image/png' }); blobs.set(id, blob);
    p.assets[id] = { id, name: id, mime: blob.type, size: blob.size, kind: id === 'v' ? 'video' : 'image' };
  }
  return { p, blobs };
}
const manifest = (project: unknown) => JSON.stringify({ format: 'playable', version: 1, project });
beforeEach(() => { liveBlobs.clear(); useProject.getState().replaceProject(emptyProject()); });
it('roundtrips all referenced bytes, MIME types and reachable variants', async () => {
  const { p, blobs } = fixture(); const loaded = await loadProjectFile(await saveProjectFile(p, blobs));
  expect(loaded.project).toEqual(p);
  expect([...loaded.blobs.keys()]).toEqual([...blobs.keys()]);
  for (const [id, blob] of blobs) {
    expect(await loaded.blobs.get(id)!.arrayBuffer()).toEqual(await blob.arrayBuffer());
    expect(loaded.blobs.get(id)!.type).toBe(blob.type);
  }
});
it('drops unreferenced bytes and metadata without mutating the source', async () => {
  const { p, blobs } = fixture(); blobs.set('orphan', new Blob(['unused']));
  p.assets.orphan = { id: 'orphan', name: 'unused', mime: 'image/png', size: 6, kind: 'image' };
  p.variants.orphan = { en: 'unused_en' };
  const loaded = await loadProjectFile(await saveProjectFile(p, blobs));
  expect(loaded.blobs.has('orphan')).toBe(false); expect(loaded.project.assets.orphan).toBeUndefined();
  expect(loaded.project.variants.orphan).toBeUndefined(); expect(p.assets.orphan).toBeDefined();
});
it.each([
  [new Blob(['hello']), 'notZip'], [zipOf({ 'x.txt': 'a' }), 'noProjectJson'],
  [zipOf({ 'project.json': '{"format":"playable","version":99}' }), 'badVersion'],
  [zipOf({ 'project.json': '{broken' }), 'badVersion'],
  [zipOf({ 'project.json': manifest({}) }), 'badVersion'],
])('rejects invalid archives %# with a typed error', async (file, code) => {
  await expect(loadProjectFile(file)).rejects.toMatchObject({ code });
});
it.each([
  (p: Project) => { p.scenario.stops = [null as never]; },
  (p: Project) => { p.languages = []; },
  (p: Project) => { p.scenario.final.cta = { id: 'o', asset: 'poster', x: NaN, y: 0.5, w: 0.4, anim: 'none' }; },
  (p: Project) => { p.scenario.video = '../v'; },
  (p: Project) => { p.variants = JSON.parse('{"__proto__":{"en":"v"}}'); },
  (p: Project) => { p.assets.v.size = -1; },
])('rejects malformed structure %# before traversing it', async mutate => {
  const { p } = fixture(); mutate(p);
  await expect(loadProjectFile(zipOf({ 'project.json': manifest(p) }))).rejects.toMatchObject({ code: 'badVersion' });
});
it('rejects missing variant bytes and never changes the current project or blobs', async () => {
  const { p } = fixture(); const original = useProject.getState().project;
  const sentinel = new Blob(['existing']); liveBlobs.set('existing', sentinel);
  await expect(loadProjectFile(zipOf({ 'project.json': manifest(p), 'assets/v': 'v', 'assets/poster': 'poster' }))).rejects.toMatchObject({ code: 'missingAsset' });
  expect(useProject.getState().project).toBe(original); expect([...liveBlobs]).toEqual([['existing', sentinel]]);
});
it('refuses to create an archive with missing or truncated bytes', async () => {
  const { p, blobs } = fixture(); blobs.delete('nested');
  await expect(saveProjectFile(p, blobs)).rejects.toMatchObject({ code: 'missingAsset' });
  blobs.set('nested', new Blob(['wrong length']));
  await expect(saveProjectFile(p, blobs)).rejects.toMatchObject({ code: 'missingAsset' });
});
