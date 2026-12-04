import { useEffect, useRef } from 'react';
import { useProject } from '../project/store';
import { resolveAsset } from '../project/model';
import { coverRect } from '../scenario/geometry';
import { t } from '../i18n';
import { useAssetUrl } from './assetUrl';
import { OverlayHandle } from './OverlayHandle';

export const DEVICES = [{ name: 'iPhone', w: 390, h: 844 }, { name: 'Android', w: 360, h: 800 }, { name: 'iPad', w: 820, h: 1180 }];
export function Stage({ device, group, selected, onSelect, time, onTime }: {
  device: { w: number; h: number }; group: string; selected?: string; onSelect: (id: string) => void; time: number; onTime: (time: number) => void;
}) {
  const { project, editLang } = useProject(), s = project.scenario;
  const id = s.video ? resolveAsset(project, s.video, editLang) : undefined;
  const videoMeta = id ? project.assets[id] : undefined;
  const url = useAssetUrl(id), video = useRef<HTMLVideoElement>(null);
  const scale = Math.min(1, 430 / device.w, 490 / device.h);
  const width = device.w * scale, height = device.h * scale;
  const rect = coverRect({ w: width, h: height }, { w: videoMeta?.width || device.w, h: videoMeta?.height || device.h });
  const overlays = group === 'start' ? s.start.overlays : group === 'final' ? s.final.cta ? [s.final.cta] : [] : s.stops.find(stop => stop.id === group)?.overlays ?? [];
  useEffect(() => {
    const v = video.current;
    if (v && Math.abs(v.currentTime - time) > 0.06) v.currentTime = Math.min(time, videoMeta?.duration ?? time);
  }, [time, videoMeta?.duration, url]);
  return <div className="stage-area">
    <div className="device-frame"><div data-testid="stage" data-video-rect={[rect.x, rect.y, rect.w, rect.h].join(',')} className="stage" style={{ width, height }}>
      {url ? <video key={url} ref={video} src={url} muted playsInline preload="auto" onLoadedMetadata={() => { if (video.current) video.current.currentTime = time; }} onTimeUpdate={() => { const v = video.current; if (v && !v.paused) onTime(v.currentTime); }} /> : <div className="stage-empty"><span>▶</span><p>{t('ui.empty')}</p></div>}
      {overlays.map(overlay => <OverlayHandle key={overlay.id} overlay={overlay} rect={rect} lang={editLang} selected={selected === overlay.id} onSelect={() => onSelect(overlay.id)} />)}
    </div></div>
    <div className="stage-caption"><button title={t('ui.play')} onClick={() => { const v = video.current; if (v) { if (v.paused) void v.play().catch(() => {}); else v.pause(); } }}>▶ / Ⅱ</button><span>{time.toFixed(2)} / {(videoMeta?.duration ?? 0).toFixed(2)} s</span><span>{group === 'start' ? t('ui.start') : group === 'final' ? t('ui.final') : t('ui.stop')}</span></div>
  </div>;
}
