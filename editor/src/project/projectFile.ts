import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { AssetId } from '../scenario/types';
import { referencedAssetIds, type Project } from './model';
import { isProject } from './schema';

export class ProjectFileError extends Error {
  constructor(public code: 'notZip' | 'noProjectJson' | 'badVersion' | 'missingAsset', message: string = code) {
    super(message); this.name = 'ProjectFileError';
  }
}
function bytes(blob: Blob): Promise<ArrayBuffer> {
  if (blob.arrayBuffer) return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(new Error('File reading aborted'));
    reader.readAsArrayBuffer(blob);
  });
}
export function projectSnapshot(project: Project, source: ReadonlyMap<AssetId, Blob>) {
  if (!isProject(project)) throw new ProjectFileError('badVersion', 'Invalid project structure');
  const ids = referencedAssetIds(project);
  const selected = new Map<AssetId, Blob>();
  for (const id of ids) {
    const blob = source.get(id);
    if (!Object.hasOwn(project.assets, id) || !blob || blob.size !== project.assets[id].size) throw new ProjectFileError('missingAsset', id);
    selected.set(id, blob);
  }
  return {
    project: {
      ...project,
      assets: Object.fromEntries([...ids].map(id => [id, project.assets[id]])),
      variants: Object.fromEntries(Object.entries(project.variants).filter(([id]) => ids.has(id))),
    },
    blobs: selected,
  };
}
export async function saveProjectFile(p: Project, b: ReadonlyMap<AssetId, Blob>): Promise<Blob> {
  const snapshot = projectSnapshot(p, b);
  const entries: Record<string, Uint8Array> = { 'project.json': strToU8(JSON.stringify({ format: 'playable', version: 1, project: snapshot.project })) };
  await Promise.all([...snapshot.blobs].map(async ([id, blob]) => { entries['assets/' + id] = new Uint8Array(await bytes(blob)); }));
  return new Blob([zipSync(entries, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}
export async function loadProjectFile(f: Blob): Promise<{ project: Project; blobs: Map<AssetId, Blob> }> {
  let entries: Record<string, Uint8Array>;
  try { entries = unzipSync(new Uint8Array(await bytes(f))); }
  catch { throw new ProjectFileError('notZip'); }
  if (!entries['project.json']) throw new ProjectFileError('noProjectJson');
  let data: unknown;
  try { data = JSON.parse(strFromU8(entries['project.json'])); }
  catch { throw new ProjectFileError('badVersion', 'Invalid project JSON'); }
  if (typeof data !== 'object' || data === null || !('format' in data) || data.format !== 'playable' ||
    !('version' in data) || data.version !== 1 || !('project' in data) || !isProject(data.project)) throw new ProjectFileError('badVersion');
  const project = data.project;
  const blobs = new Map<AssetId, Blob>();
  for (const id of referencedAssetIds(project)) {
    const raw = entries['assets/' + id];
    if (!Object.hasOwn(project.assets, id) || !raw || raw.length !== project.assets[id].size) throw new ProjectFileError('missingAsset', id);
    blobs.set(id, new Blob([raw as Uint8Array<ArrayBuffer>], { type: project.assets[id].mime }));
  }
  return projectSnapshot(project, blobs);
}
