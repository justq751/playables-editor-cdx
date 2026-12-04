import { get, set } from 'idb-keyval';
import { blobs } from './blobs';
import { useProject } from './store';
import { projectSnapshot } from './projectFile';
import { isProject } from './schema';

export function startAutosave(opts: { delayMs?: number; onError?: (e: unknown) => void } = {}): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let pending = Promise.resolve();
  const unsubscribe = useProject.subscribe((state, previous) => {
    if (state.project === previous.project) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const snapshot = projectSnapshot(state.project, blobs);
        // Serialize writes so a slow older save cannot overwrite a newer project.
        pending = pending.then(async () => {
          if (!stopped) await set('current', { project: snapshot.project, blobs: [...snapshot.blobs] });
        }).catch(error => { opts.onError?.(error); });
      } catch (error) { opts.onError?.(error); }
    }, opts.delayMs ?? 1000);
  });
  return () => { stopped = true; clearTimeout(timer); unsubscribe(); };
}
export async function loadAutosave() {
  try {
    const data: unknown = await get('current');
    if (typeof data !== 'object' || data === null || !('project' in data) || !isProject(data.project) ||
      !('blobs' in data) || !Array.isArray(data.blobs) || !data.blobs.every(entry =>
        Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string' && entry[1] instanceof Blob)) return null;
    return projectSnapshot(data.project, new Map(data.blobs));
  } catch { return null; }
}
