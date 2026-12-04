import { strToU8, zipSync } from 'fflate';
import type { LangCode } from '../scenario/types';
export function exportBaseName(projectName: string): string {
  return projectName.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim() || 'Playable';
}
export function exportFiles(name: string, perLang: { lang: LangCode; html: string }[]): { fileName: string; blob: Blob } {
  const base = exportBaseName(name);
  if (!perLang.length) throw new Error('No languages to export');
  if (perLang.length === 1) return { fileName: base + '.html', blob: new Blob([perLang[0].html], { type: 'text/html;charset=utf-8' }) };
  const files: Record<string, Uint8Array> = {};
  for (const { lang, html } of perLang) files[`${base}_${lang.toUpperCase()}.html`] = strToU8(html);
  return { fileName: base + '.zip', blob: new Blob([new Uint8Array(zipSync(files, { level: 6 }))], { type: 'application/zip' }) };
}
export function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(new DOMException('Read aborted', 'AbortError'));
    reader.readAsDataURL(b);
  });
}

