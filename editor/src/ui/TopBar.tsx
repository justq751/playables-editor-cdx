import { useProject } from '../project/store';
import { t, useUiLang } from '../i18n';
export function TopBar({ busy, onOpen, onSave, onPreview, onExport }: {
  busy: boolean; onOpen: (file: File) => void; onSave: () => void; onPreview: () => void; onExport: () => void;
}) {
  const { project, editLang, rename, setEditLang } = useProject();
  const [lang, setLang] = useUiLang();
  return <header className="topbar">
    <div className="brand"><span className="brand-mark">▶</span><div><h1>{t('ui.title')}</h1><span data-testid="app-version">v{__APP_VERSION__}</span></div></div>
    <label className="name-field"><span>{t('ui.name')}</span><input data-testid="project-name" value={project.name} onChange={e => rename(e.target.value)} /></label>
    <div className="history"><button data-testid="undo" aria-label={t('ui.undo')} title={t('ui.undo') + ' (Ctrl+Z)'} onClick={() => useProject.temporal.getState().undo()}>↶</button><button data-testid="redo" aria-label={t('ui.redo')} title={t('ui.redo') + ' (Ctrl+Shift+Z)'} onClick={() => useProject.temporal.getState().redo()}>↷</button></div>
    <label className="file-button">{t('ui.open')}<input data-testid="open-project" className="file-input" type="file" accept=".playable" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) onOpen(f); e.target.value = ''; }} /></label>
    <button data-testid="save-project" onClick={onSave} disabled={busy}>{t('ui.save')}</button>
    <label className="compact-label"><span>{t('ui.editLang')}</span><select data-testid="project-lang" value={editLang} onChange={e => setEditLang(e.target.value)}>{project.languages.map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}</select></label>
    <label className="compact-label"><span>{t('language.ui')}</span><select data-testid="ui-lang" value={lang} onChange={e => setLang(e.target.value as 'ru' | 'en')}><option value="ru">RU</option><option value="en">EN</option></select></label>
    <button data-testid="preview-btn" onClick={onPreview} disabled={busy || !project.scenario.video}>{t('ui.preview')}</button>
    <button className="primary" data-testid="export-btn" onClick={onExport} disabled={busy}>{t('ui.export')} ↗</button>
  </header>;
}
