import { useState } from 'react';
import { useProject } from '../project/store';
import { missingTranslations, type AssetMeta } from '../project/model';
import { BUILTINS } from '../library/builtins';
import { t } from '../i18n';
import { probeImage } from '../media/probe';
import { useAssetUrl } from './assetUrl';
import { importFiles } from './importFiles';

function AssetItem({ asset, onAdd, run }: { asset: AssetMeta; onAdd: () => void; run: (f: () => Promise<unknown>) => Promise<void> }) {
  const url = useAssetUrl(asset.id);
  const { project, editLang, setVariant } = useProject();
  const variant = project.variants[asset.id]?.[editLang];
  const name = asset.name.startsWith('builtin:') ? t('library.' + asset.name.split(':')[1]) : asset.name;
  return <article className="asset-card" data-testid="asset-item" data-asset-id={asset.id}>
    <button className="asset-main" onClick={onAdd}>
      <span className="asset-thumb">{asset.kind === 'image' ? <img src={url} alt="" /> : asset.kind === 'video' ? '▶' : '♫'}</span>
      <span className="asset-info"><strong title={name}>{name}</strong><small>{asset.kind === 'video' ? 'MP4' : asset.kind === 'audio' ? 'MP3' : asset.mime.split('/')[1]?.toUpperCase()} · <span data-testid="asset-size">{(asset.size / 1000).toFixed(1)} KB</span></small></span>
    </button>
    <div className="variant-badges">{Object.entries(project.variants[asset.id] ?? {}).map(([lang, id]) => <span key={lang} title={project.assets[id]?.name}>{lang.toUpperCase()}</span>)}</div>
    {asset.kind === 'image' && <button className="subtle" onClick={() => useProject.getState().setPoster(asset.id)}>{t('ui.poster')}</button>}
    {editLang !== project.defaultLang && <div className="variant-row"><label className="file-button subtle">{t('ui.replace')} · {editLang.toUpperCase()}<input type="file" className="file-input" data-testid={'asset-variant-' + asset.id} accept={asset.kind === 'video' ? '.mp4' : asset.kind === 'audio' ? '.mp3' : '.png,.jpg,.jpeg,.webp'} onChange={e => { const files = [...e.target.files ?? []]; e.target.value = ''; void run(() => importFiles(files, editLang, { replace: asset.id })); }} /></label>
      {variant && <button title={t('ui.fallback')} onClick={() => setVariant(asset.id, editLang, null)}>×</button>}</div>}
  </article>;
}
export function AssetPanel({ group, onSelect, run }: { group: string; onSelect: (id: string, group?: string) => void; run: (f: () => Promise<unknown>) => Promise<void> }) {
  const { project, editLang } = useProject();
  const [tab, setTab] = useState<'files' | 'library'>('files');
  const variantIds = new Set(Object.values(project.variants).flatMap(v => Object.values(v)));
  const assets = Object.values(project.assets).filter(a => !variantIds.has(a.id));
  const addImage = (id: string, selectedGroup = group) => { onSelect(useProject.getState().addOverlay(selectedGroup, id), selectedGroup); };
  return <aside className="asset-panel">
    <div className="panel-tabs"><button className={tab === 'files' ? 'active' : ''} onClick={() => setTab('files')}>{t('ui.assets')}<span>{assets.length}</span></button><button className={tab === 'library' ? 'active' : ''} onClick={() => setTab('library')}>{t('ui.library')}</button></div>
    <label className="upload-zone"><span className="upload-icon">＋</span><strong>{t('ui.upload')}</strong><small>MP4 · PNG · JPEG · WebP · MP3</small>
      <input className="file-input" data-testid="asset-upload" type="file" multiple accept=".mp4,.png,.jpg,.jpeg,.webp,.mp3" onChange={e => { const files = [...e.target.files ?? []]; e.target.value = ''; setTab('files'); void run(() => importFiles(files, editLang)); }} /></label>
    <div className="asset-list" hidden={tab !== 'files'}>{assets.map(asset => <AssetItem key={asset.id} asset={asset} run={run} onAdd={() => {
      if (asset.kind === 'image') addImage(asset.id);
      if (asset.kind === 'video') useProject.getState().setVideo(asset.id);
      if (asset.kind === 'audio') useProject.getState().setAudio({ track: asset.id, mode: 'track' });
    }} />)}</div>
    <div className="library-list" hidden={tab !== 'library'}>{BUILTINS.map(b => <button className="library-card" data-testid={'library-item-' + b.id} key={b.id} onClick={() => void run(async () => {
      let id = Object.values(useProject.getState().project.assets).find(a => a.name === 'builtin:' + b.id)?.id;
      if (!id) {
        const response = await fetch(b.url); const blob = await response.blob();
        id = useProject.getState().addAsset({ name: 'builtin:' + b.id, kind: b.kind, mime: blob.type, size: blob.size, ...(b.kind === 'image' ? await probeImage(blob) : {}) }, blob);
      }
      if (b.kind === 'audio') useProject.getState().setAudio({ click: id }); else addImage(id, b.id === 'cta' ? 'final' : group);
    })}>{b.kind === 'image' ? <img src={b.url} alt="" /> : <span className="sound-icon">♫</span>}<strong>{t(b.nameKey)}</strong><small>{b.kind === 'audio' ? 'MP3' : 'PNG'}</small></button>)}</div>
    <p className="panel-hint">{t('ui.hint')}</p>
    {missingTranslations(project).map(({ asset, lang }) => <p className="translation-warning" data-testid="missing-translation" key={asset + lang}>{project.assets[asset]?.name}: {t('ui.missing', { lang })}</p>)}
  </aside>;
}
