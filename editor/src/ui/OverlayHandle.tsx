import { useRef, useState } from 'react';
import { useProject } from '../project/store';
import { resolveAsset } from '../project/model';
import { overlayToPx, pxToOverlay, type Rect } from '../scenario/geometry';
import type { Overlay } from '../scenario/types';
import { t } from '../i18n';
import { useAssetUrl } from './assetUrl';

export function OverlayHandle({ overlay, rect, lang, selected, onSelect }: { overlay: Overlay; rect: Rect; lang: string; selected: boolean; onSelect: () => void }) {
  const project = useProject(s => s.project);
  const url = useAssetUrl(resolveAsset(project, overlay.asset, lang));
  const [draft, setDraft] = useState<Pick<Overlay, 'x' | 'y' | 'w'>>();
  const drag = useRef<{ x: number; y: number; resize: boolean; initial: ReturnType<typeof overlayToPx>; next: Pick<Overlay, 'x' | 'y' | 'w'> }>();
  const shown = draft ?? overlay, px = overlayToPx(shown, rect);
  const start = (event: React.PointerEvent<HTMLElement>, resize: boolean) => {
    event.preventDefault(); event.stopPropagation(); onSelect();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, resize, initial: overlayToPx(overlay, rect), next: overlay };
  };
  return <div role="button" tabIndex={0} aria-label={project.assets[overlay.asset]?.name || t('ui.overlay')}
    data-testid="overlay-handle" data-ov={[shown.x, shown.y, shown.w].join(',')}
    className={'overlay-handle' + (selected ? ' selected' : '')} style={{ left: px.left, top: px.top, width: px.width }}
    onPointerDown={e => start(e, false)} onPointerMove={e => {
      const d = drag.current; if (!d) return;
      const next = pxToOverlay({ left: d.initial.left + (d.resize ? 0 : e.clientX - d.x), top: d.initial.top + (d.resize ? 0 : e.clientY - d.y), width: d.initial.width + (d.resize ? 2 * (e.clientX - d.x) : 0) }, rect);
      next.x = Math.min(1, Math.max(0, next.x)); next.y = Math.min(1, Math.max(0, next.y)); next.w = Math.min(1, Math.max(0.02, next.w));
      d.next = next; setDraft(next);
    }} onPointerUp={() => { if (drag.current) useProject.getState().updateOverlay(overlay.id, drag.current.next); drag.current = undefined; setDraft(undefined); }}
    onPointerCancel={() => { drag.current = undefined; setDraft(undefined); }}
    onKeyDown={e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); }
      const dx = e.key === 'ArrowRight' ? 0.01 : e.key === 'ArrowLeft' ? -0.01 : 0;
      const dy = e.key === 'ArrowDown' ? 0.01 : e.key === 'ArrowUp' ? -0.01 : 0;
      if (dx || dy) { e.preventDefault(); useProject.getState().updateOverlay(overlay.id, { x: Math.max(0, Math.min(1, overlay.x + dx)), y: Math.max(0, Math.min(1, overlay.y + dy)) }); }
    }}>
    <img src={url} alt="" draggable={false} />
    {selected && <span className="resize-grip" title={t('ui.width')} onPointerDown={e => start(e, true)} />}
  </div>;
}
