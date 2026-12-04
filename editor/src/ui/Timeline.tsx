import { useRef } from 'react';
import { useProject } from '../project/store';
import { resolveAsset } from '../project/model';
import { t } from '../i18n';
export function Timeline({ group, onGroup, time, onTime }: { group: string; onGroup: (group: string, time?: number) => void; time: number; onTime: (time: number) => void }) {
  const { project, editLang, addStop, moveStop, setFinal } = useProject(), s = project.scenario;
  const duration = s.video ? project.assets[resolveAsset(project, s.video, editLang)]?.duration ?? 0 : 0;
  const end = Math.max(duration, 1);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; time: number }>();
  const at = (clientX: number) => {
    const rect = track.current!.getBoundingClientRect();
    return Math.max(0, Math.min(end, (clientX - rect.left) / rect.width * end));
  };
  const marker = (id: string, value: number, label: string, testid: string) => <button key={id} data-testid={testid} data-time={value} className={'timeline-marker ' + (id === 'final' ? 'final ' : '') + (group === id ? 'selected' : '')}
    style={{ left: value / end * 100 + '%' }} title={label + ' · ' + value.toFixed(2) + ' s'} aria-label={label}
    onPointerDown={e => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id, time: value }; onGroup(id, value); }}
    onPointerMove={e => { if (drag.current?.id === id) { drag.current.time = at(e.clientX); onTime(drag.current.time); } }}
    onPointerUp={() => { if (!drag.current) return; if (id === 'final') setFinal({ time: drag.current.time }); else moveStop(id, drag.current.time); drag.current = undefined; }}
    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onGroup(id, value); }}><span />{label}</button>;
  return <section className="timeline-panel">
    <div className="section-heading"><h2>{t('timeline.title')}</h2><label>{t('ui.time')}<input data-testid="scrub-time" type="number" step="0.1" min="0" max={end} value={Number(time.toFixed(2))} onChange={e => onTime(Math.max(0, Math.min(end, Number(e.target.value))))} /></label>
      <button className="accent" data-testid="add-stop" disabled={!s.video} onClick={() => { const id = addStop(time); onGroup(id, time); }}>＋ {t('ui.addStop')}</button></div>
    <div className="timeline-ruler">{Array.from({ length: 6 }, (_, i) => <span key={i}>{(i * end / 5).toFixed(1)} s</span>)}</div>
    <div ref={track} data-testid="timeline" className="timeline-track" role="slider" tabIndex={0} aria-label={t('timeline.title')} aria-valuemin={0} aria-valuemax={end} aria-valuenow={time}
      onPointerDown={e => { if (e.target !== e.currentTarget) return; e.currentTarget.setPointerCapture(e.pointerId); onTime(at(e.clientX)); }}
      onPointerMove={e => { if (e.buttons === 1 && e.currentTarget.hasPointerCapture(e.pointerId)) onTime(at(e.clientX)); }}
      onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); onTime(Math.max(0, Math.min(end, time + (e.key === 'ArrowRight' ? .1 : -.1)))); } }}>
      <button className={'timeline-marker start ' + (group === 'start' ? 'selected' : '')} style={{ left: 0 }} onClick={() => onGroup('start', 0)}>{t('ui.start')}</button>
      {s.stops.map((stop, i) => marker(stop.id, stop.time, t('ui.stop') + ' ' + (i + 1), 'stop-marker'))}
      {marker('final', s.final.time === 'end' ? duration : s.final.time, t('ui.final'), 'final-marker')}
      <div className="playhead" style={{ left: time / end * 100 + '%' }} />
    </div>
  </section>;
}
