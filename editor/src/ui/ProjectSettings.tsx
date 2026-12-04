import { useProject } from '../project/store';
import { validateProject } from '../project/validate';
import { normalizeAppStoreUrl, normalizeGooglePlayUrl } from '../scenario/storeLinks';
import { LANGUAGES, t } from '../i18n';
export function ProjectSettings() {
  const { project, setAudio, setStore, setLanguages, setEditLang } = useProject();
  const s = project.scenario, audio = Object.values(project.assets).filter(a => a.kind === 'audio');
  const issues = validateProject(project);
  const ios = normalizeAppStoreUrl(s.store.ios), android = normalizeGooglePlayUrl(s.store.android);
  return <section className="project-settings"><h2>{t('ui.settings')}</h2>
    <h3>{t('ui.audio')}</h3><label>{t('audio.mode')}<select data-testid="audio-mode" value={s.audio.mode} onChange={e => setAudio({ mode: e.target.value as 'video' | 'track' })}><option value="video">{t('ui.videoAudio')}</option><option value="track">{t('ui.track')}</option></select></label>
    {(['track', 'music', 'click'] as const).filter(key => key !== 'track' || s.audio.mode === 'track').map(key => <label key={key}>{t('ui.' + key)}<select data-testid={'audio-' + key} value={s.audio[key] ?? ''} onChange={e => setAudio({ [key]: e.target.value || null })}><option value="">{t('ui.none')}</option>{audio.map(a => <option key={a.id} value={a.id}>{a.name.startsWith('builtin:') ? t('library.click') : a.name}</option>)}</select></label>)}
    <h3>{t('ui.languages')}</h3><div className="language-chips">{project.languages.map(lang => <span key={lang}>{lang.toUpperCase()}<button disabled={project.languages.length === 1} aria-label={t('language.remove') + ' ' + lang} onClick={() => { const next = project.languages.filter(l => l !== lang); setLanguages(next, next.includes(project.defaultLang) ? project.defaultLang : next[0]); }}>×</button></span>)}</div>
    <label>{t('ui.defaultLang')}<select data-testid="project-default-lang" value={project.defaultLang} onChange={e => setLanguages(project.languages, e.target.value)}>{project.languages.map(l => <option key={l} value={l}>{l.toUpperCase()}</option>)}</select></label>
    <label>{t('ui.addLang')}<select data-testid="lang-add" value="" onChange={e => { if (e.target.value) { setLanguages([...project.languages, e.target.value], project.defaultLang); setEditLang(e.target.value); } }}><option value="">{t('ui.addLang')}</option>{LANGUAGES.filter(l => !project.languages.includes(l.code)).map(l => <option key={l.code} value={l.code}>{l.name}</option>)}</select></label>
    <h3>{t('project.settings')}</h3>
    <label>{t('ui.ios')}<input data-testid="store-ios" placeholder="id6618155197" value={s.store.ios} onChange={e => setStore({ ios: e.target.value })} /></label>
    <output data-testid="store-ios-normalized" className={ios ? 'normalized valid' : 'normalized'}>{ios ?? '—'}</output>
    <label>{t('ui.android')}<input data-testid="store-android" placeholder="com.example.app" value={s.store.android} onChange={e => setStore({ android: e.target.value })} /></label>
    <output data-testid="store-android-normalized" className={android ? 'normalized valid' : 'normalized'}>{android ?? '—'}</output>
    {((s.store.ios && !ios) || (s.store.android && !android)) && <p className="error-text" data-testid="store-error">{t('ui.badLink')}</p>}
    <div data-testid="issue-list" className="issue-list">{issues.map((issue, i) => <p className={issue.level} key={issue.code + i}><span>{issue.level === 'error' ? '●' : '▲'}</span>{t('issue.' + issue.code, { lang: issue.lang ?? '', asset: issue.ref ?? '', ref: issue.ref ?? '' })}</p>)}{!issues.length && <p className="valid">{t('ui.ready')}</p>}</div>
  </section>;
}
