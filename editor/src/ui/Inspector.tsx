import { useProject } from '../project/store';
import { t } from '../i18n';
import type { Anim } from '../scenario/types';
export function Inspector({ group, selected, onSelect }: { group: string; selected?: string; onSelect: (id?: string) => void }) {
  const { project, updateOverlay, removeOverlay, moveStop, removeStop, setResumeOn, setFinal } = useProject(), s = project.scenario;
  const stop = s.stops.find(stop => stop.id === group);
  const overlay = [...s.start.overlays, ...s.stops.flatMap(s => s.overlays), ...(s.final.cta ? [s.final.cta] : [])].find(o => o.id === selected);
  return <section className="inspector"><h2>{t('ui.properties')}</h2>
    <div className="phase-label">{group === 'start' ? t('ui.start') : group === 'final' ? t('ui.final') : t('ui.stop')}</div>
    {stop && <><label>{t('ui.time')}<input data-testid="stop-time" type="number" min="0" step="0.1" value={stop.time} onChange={e => moveStop(stop.id, Number(e.target.value))} /></label>
      <label>{t('ui.resume')}<select data-testid="inspector-resume" value={stop.resumeOn} onChange={e => setResumeOn(stop.id, e.target.value as 'anywhere' | 'overlay')}><option value="anywhere">{t('ui.anywhere')}</option><option value="overlay">{t('ui.overlay')}</option></select></label>
      <button className="danger subtle" onClick={() => removeStop(stop.id)}>{t('timeline.removeStop')}</button></>}
    {group === 'final' && <><label className="check"><input type="checkbox" checked={s.final.time === 'end'} onChange={e => setFinal({ time: e.target.checked ? 'end' : 0 })} />{t('ui.end')}</label>
      {s.final.time !== 'end' && <label>{t('ui.time')}<input data-testid="final-time" type="number" min="0" step="0.1" value={s.final.time} onChange={e => setFinal({ time: Number(e.target.value) })} /></label>}
      <label className="check"><input type="checkbox" data-testid="inspector-fullscreen-cta" checked={s.final.fullscreenCta} onChange={e => setFinal({ fullscreenCta: e.target.checked })} />{t('ui.fullscreen')}</label></>}
    {overlay ? <div className="overlay-properties"><h3>{project.assets[overlay.asset]?.name.startsWith('builtin:') ? t('library.' + project.assets[overlay.asset].name.split(':')[1]) : project.assets[overlay.asset]?.name}</h3>
      <label>{t('ui.animation')}<select data-testid="inspector-anim" value={overlay.anim} onChange={e => updateOverlay(overlay.id, { anim: e.target.value as Anim })}>{(['none', 'bounce', 'vibrate', 'pulse'] as const).map(a => <option value={a} key={a}>{t('ui.' + a)}</option>)}</select></label>
      <div className="coordinate-fields">{(['x', 'y', 'w'] as const).map(key => <label key={key}>{t('ui.' + (key === 'w' ? 'width' : key))}<input type="number" min={key === 'w' ? 2 : 0} max="100" step="1" value={Number((overlay[key] * 100).toFixed(1))} onChange={e => updateOverlay(overlay.id, { [key]: Math.min(1, Math.max(key === 'w' ? .02 : 0, Number(e.target.value) / 100)) })} /></label>)}</div>
      <button className="danger subtle" onClick={() => { removeOverlay(overlay.id); onSelect(undefined); }}>{t('ui.delete')}</button>
    </div> : <p className="panel-hint">{t('ui.hint')}</p>}
  </section>;
}
