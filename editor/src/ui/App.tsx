import { useEffect, useState } from 'react';
import { useProject } from '../project/store';
import { blobs } from '../project/blobs';
import { loadAutosave, startAutosave } from '../project/autosave';
import { loadProjectFile, saveProjectFile, ProjectFileError } from '../project/projectFile';
import { exportBaseName } from '../export/files';
import { t, useUiLang } from '../i18n';
import { TopBar } from './TopBar';
import { AssetPanel } from './AssetPanel';
import { Stage, DEVICES } from './Stage';
import { Timeline } from './Timeline';
import { Inspector } from './Inspector';
import { ProjectSettings } from './ProjectSettings';
import { PreviewModal } from './PreviewModal';
import { ExportDialog } from './ExportDialog';
import './styles.css';

export function App() {
  useUiLang();
  const project = useProject(s => s.project);
  const [ready, setReady] = useState(false), [warning, setWarning] = useState(false);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [group, setGroup] = useState('start'), [overlay, setOverlay] = useState<string>();
  const [time, setTime] = useState(0), [device, setDevice] = useState(0);
  const [modal, setModal] = useState<'preview' | 'export'>();
  useEffect(() => {
    let active = true;
    let stop = () => {};
    loadAutosave().then(saved => {
      if (!active) return;
      if (saved) {
        saved.blobs.forEach((blob, id) => blobs.set(id, blob));
        useProject.getState().replaceProject(saved.project);
      }
      stop = startAutosave({ onError: () => { if (active) setWarning(true); } });
      setReady(true);
    });
    return () => { active = false; stop(); };
  }, []);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable="true"]'))) return;
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        const history = useProject.temporal.getState();
        if (key === 'y' || event.shiftKey) history.redo(); else history.undo();
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);
  useEffect(() => {
    if (group !== 'start' && group !== 'final' && !project.scenario.stops.some(stop => stop.id === group)) {
      setGroup('start'); setOverlay(undefined);
    }
  }, [group, project.scenario.stops]);
  const selectGroup = (id: string, at?: number) => {
    setGroup(id); setOverlay(undefined); if (at !== undefined) setTime(at);
  };
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await action(); } catch (e) {
      setError(e instanceof ProjectFileError ? t('file.' + e.code) : e instanceof Error ? t(e.message) : t('common.error'));
    } finally { setBusy(false); }
  };
  const open = (file: File) => run(async () => {
    if ((useProject.temporal.getState().pastStates.length || Object.keys(useProject.getState().project.assets).length || useProject.getState().project.name !== 'Untitled') && !confirm(t('ui.confirm'))) return;
    const saved = await loadProjectFile(file);
    saved.blobs.forEach((blob, id) => blobs.set(id, blob));
    useProject.getState().replaceProject(saved.project);
    selectGroup('start', 0);
  });
  const save = () => run(async () => {
    const blob = await saveProjectFile(useProject.getState().project, blobs);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = exportBaseName(useProject.getState().project.name) + '.playable';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  if (!ready) return <main className="loading" role="status">{t('common.loading')}</main>;
  return <main className="app" onDragOver={e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
    onDrop={e => { e.preventDefault(); const file = [...e.dataTransfer.files].find(f => f.name.toLowerCase().endsWith('.playable')); if (file) void open(file); }}>
    <TopBar busy={busy} onOpen={file => void open(file)} onSave={() => void save()} onPreview={() => setModal('preview')} onExport={() => setModal('export')} />
    {warning && <div className="banner warning" data-testid="autosave-warning" role="status">{t('ui.autosave')}</div>}
    {error && <div className="banner error" role="alert">{t('ui.error', { message: error })}<button onClick={() => setError('')} aria-label={t('ui.close')}>×</button></div>}
    <div className="workspace">
      <AssetPanel group={group} onSelect={(id, selectedGroup) => { if (selectedGroup) setGroup(selectedGroup); setOverlay(id); }} run={run} />
      <section className="canvas-column">
        <div className="canvas-toolbar"><div><span className="eyebrow">{t('ui.project')}</span><strong>{project.name}</strong></div>
          <label>{t('ui.device')}<select data-testid="device-select" value={device} onChange={e => setDevice(Number(e.target.value))}>
            {DEVICES.map((d, i) => <option key={d.name} value={i}>{d.name} · {d.w} × {d.h}</option>)}
          </select></label></div>
        <Stage device={DEVICES[device]} group={group} selected={overlay} onSelect={setOverlay} time={time} onTime={setTime} />
        <Timeline group={group} onGroup={selectGroup} time={time} onTime={setTime} />
      </section>
      <aside className="inspector-column"><Inspector group={group} selected={overlay} onSelect={setOverlay} /><ProjectSettings /></aside>
    </div>
    <footer><span className="status-dot" />{busy ? t('ui.working') : t('ui.project') + ': ' + project.name}<span>{project.languages.map(l => l.toUpperCase()).join(' / ')}</span></footer>
    {modal === 'preview' && <PreviewModal device={DEVICES[device]} onClose={() => setModal(undefined)} />}
    {modal === 'export' && <ExportDialog device={DEVICES[device]} onClose={() => setModal(undefined)} />}
  </main>;
}
