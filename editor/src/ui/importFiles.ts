import { useProject } from '../project/store';
import { resolveAsset } from '../project/model';
import type { AssetId, LangCode } from '../scenario/types';
import { classifyFile, sniffVideoCodec, probeVideo, probeImage, grabPoster } from '../media/probe';
import { t } from '../i18n';

export async function importFiles(files: File[], lang: LangCode, target?: { replace: AssetId }): Promise<AssetId[]> {
  const result: AssetId[] = [];
  for (const file of files) {
    const kind = classifyFile(file);
    if (!kind || (target && useProject.getState().project.assets[target.replace]?.kind !== kind)) throw new Error(t('ui.unsupported'));
    const info = kind === 'video' ? { ...await probeVideo(file), codec: sniffVideoCodec(new Uint8Array(await file.arrayBuffer())) } : kind === 'image' ? await probeImage(file) : {};
    const before = useProject.getState().project;
    const base = before.scenario.poster;
    const actual = base ? resolveAsset(before, base, lang) : null;
    const poster = kind === 'video' && (!base || (actual && before.assets[actual]?.autoPoster)) ? await grabPoster(file) : null;
    const posterInfo = poster ? await probeImage(poster) : null;
    const s = useProject.getState();
    const extension = file.name.toLowerCase().split('.').pop();
    const mime = file.type || (kind === 'video' ? 'video/mp4' : kind === 'audio' ? 'audio/mpeg' : extension === 'webp' ? 'image/webp' : extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : 'image/png');
    const id = s.addAsset({ name: file.name, mime, size: file.size, kind, ...info }, file);
    if (target) s.setVariant(target.replace, lang, id);
    else if (kind === 'video') s.setVideo(id);
    else if (kind === 'audio' && s.project.scenario.audio.mode === 'track' && !s.project.scenario.audio.track) s.setAudio({ track: id });
    if (poster && posterInfo) {
      const pid = s.addAsset({ name: file.name + ' poster', mime: 'image/jpeg', size: poster.size, kind: 'image', autoPoster: true, ...posterInfo }, poster);
      if (target && base) s.setVariant(base, lang, pid); else s.setPoster(pid);
    }
    result.push(id);
  }
  return result;
}
