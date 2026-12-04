import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [htmlPath, outDir] = process.argv.slice(2);
if (!htmlPath || !outDir) throw new Error('Usage: node scripts/extract-media.mjs <html> <outDir>');
const extensions = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'video/mp4': 'mp4', 'audio/mpeg': 'mp3' };
mkdirSync(outDir, { recursive: true });
let index = 0;
for (const [, mime, data] of readFileSync(htmlPath, 'utf8').matchAll(/data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)/g)) {
  const extension = extensions[mime] ?? 'bin';
  writeFileSync(join(outDir, `${String(index++).padStart(2, '0')}.${extension}`), Buffer.from(data, 'base64'));
}
