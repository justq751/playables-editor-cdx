// @vitest-environment node
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('extracts every occurrence in source order without deduplicating', () => {
  const root = mkdtempSync(join(tmpdir(), 'extract-media-'));
  try {
    const html = join(root, 'ad.html');
    const out = join(root, 'out');
    writeFileSync(html, '<img src="data:image/png;base64,iVBORw0KGgo="><img src="data:image/png;base64,iVBORw0KGgo="><audio src="data:audio/mpeg;base64,SUQz">');
    execFileSync(process.execPath, ['scripts/extract-media.mjs', html, out]);
    expect(readdirSync(out)).toEqual(['00.png', '01.png', '02.mp3']);
    expect(readFileSync(join(out, '00.png'))).toEqual(Buffer.from('iVBORw0KGgo=', 'base64'));
    expect(readFileSync(join(out, '01.png'))).toEqual(readFileSync(join(out, '00.png')));
    expect(readFileSync(join(out, '02.mp3')).toString()).toBe('ID3');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
