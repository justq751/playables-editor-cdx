import { test, expect, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const editor = pathToFileURL(resolve('dist/editor.html')).href;
async function upload(page: Page) {
  await page.getByTestId('asset-upload').setInputFiles('tests/fixtures/sample.mp4');
  await expect(page.getByTestId('asset-item')).toHaveCount(2);
}
async function handAtStop(page: Page) {
  await upload(page);
  await page.getByTestId('scrub-time').fill('4.8');
  await page.getByTestId('add-stop').click();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByTestId('library-item-hand').click();
  await expect(page.getByTestId('overlay-handle')).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  await page.goto(editor);
  await page.getByTestId('ui-lang').selectOption('en');
});

test('version and usable editor shell are visible', async ({ page }) => {
  await expect(page.getByTestId('app-version')).toHaveText(/v\d/);
  await expect(page.getByRole('heading', { name: 'Playable Editor' })).toBeVisible();
  await expect(page.getByTestId('stage')).toBeVisible();
  await expect(page.getByTestId('timeline')).toBeVisible();
});

test('upload probes H.264 video, creates JPEG poster and shows asset sizes', async ({ page }) => {
  await upload(page);
  await expect(page.getByTestId('asset-size')).toHaveCount(2);
  await expect(page.getByTestId('issue-list')).not.toContainText('H.264');
  await expect(page.getByTestId('asset-item').nth(1).locator('img')).toBeVisible();
  const dimensions = await page.getByTestId('stage').locator('video').evaluate(video => ({ w: video.videoWidth, h: video.videoHeight, duration: video.duration }));
  expect(dimensions.w).toBeGreaterThan(0); expect(dimensions.h).toBeGreaterThan(0); expect(dimensions.duration).toBeGreaterThan(7.1);
});

test('stop, draggable overlay and autosave survive reload', async ({ page }) => {
  await handAtStop(page);
  const handle = page.getByTestId('overlay-handle'), before = await handle.getAttribute('data-ov');
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 35, box.y + box.height / 2 + 20, { steps: 5 }); await page.mouse.up();
  const after = await handle.getAttribute('data-ov');
  expect(after).not.toBe(before);
  await expect(page.getByTestId('inspector-anim')).toHaveValue('bounce');
  await page.waitForTimeout(1400);
  await page.reload();
  await expect(page.getByTestId('stop-marker')).toHaveCount(1);
  await page.getByTestId('stop-marker').click();
  await expect(page.getByTestId('overlay-handle')).toHaveAttribute('data-ov', after!);
});

test('undo and redo stop creation via keyboard', async ({ page }) => {
  await upload(page);
  await page.getByTestId('add-stop').click();
  await expect(page.getByTestId('stop-marker')).toHaveCount(1);
  await page.getByTestId('stage').click();
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('stop-marker')).toHaveCount(0);
  await page.keyboard.press('Control+Shift+z');
  await expect(page.getByTestId('stop-marker')).toHaveCount(1);
});

test('store links normalize and invalid input reports an error', async ({ page }) => {
  await page.getByTestId('store-ios').fill('itunes.apple.com/ru/app/id6618155197/id6618155197');
  await expect(page.getByTestId('store-ios-normalized')).toHaveText('https://apps.apple.com/app/id6618155197');
  await page.getByTestId('store-android').fill('domovyata');
  await expect(page.getByTestId('store-error')).toBeVisible();
  await page.getByTestId('store-android').fill('com.example.app');
  await expect(page.getByTestId('store-android-normalized')).toHaveText('https://play.google.com/store/apps/details?id=com.example.app');
});

test('UI language toggle updates labels and persists', async ({ page }) => {
  await page.getByTestId('ui-lang').selectOption('ru');
  await expect(page.getByTestId('export-btn')).toContainText('\u042d\u043a\u0441\u043f\u043e\u0440\u0442');
  await page.reload();
  await expect(page.getByTestId('ui-lang')).toHaveValue('ru');
  await page.getByTestId('ui-lang').selectOption('en');
  await expect(page.getByTestId('export-btn')).toContainText('Export');
});

test('per-language CTA variants report the missing translation', async ({ page }) => {
  await upload(page);
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByTestId('library-item-cta').click();
  await page.getByTestId('lang-add').selectOption('en');
  await page.getByRole('button', { name: /Assets/ }).click();
  const cta = page.getByTestId('asset-item').filter({ hasText: 'CTA button' });
  await cta.locator('input[type=file]').setInputFiles('src/library/assets/cta.png');
  await expect(cta.getByTitle('Use default asset')).toBeVisible();
  await page.getByTestId('lang-add').selectOption('de');
  await expect(page.getByTestId('missing-translation')).toContainText('de');
});

test('device switch preserves normalized overlay position within the video', async ({ page }) => {
  await handAtStop(page);
  const normalized = async () => {
    const rect = (await page.getByTestId('stage').getAttribute('data-video-rect'))!.split(',').map(Number);
    const stage = (await page.getByTestId('stage').boundingBox())!, handle = (await page.getByTestId('overlay-handle').boundingBox())!;
    return (handle.x + handle.width / 2 - stage.x - rect[0]) / rect[2];
  };
  const iphone = await normalized();
  await page.getByTestId('device-select').selectOption('2');
  expect(await normalized()).toBeCloseTo(iphone, 2);
});

test('timeline stop marker drag changes its time', async ({ page }) => {
  await upload(page);
  await page.getByTestId('scrub-time').fill('2');
  await page.getByTestId('add-stop').click();
  const marker = page.getByTestId('stop-marker'), box = (await marker.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 }); await page.mouse.up();
  expect(Number(await marker.getAttribute('data-time'))).toBeGreaterThan(2);
});

test('invalid project file leaves the current project intact', async ({ page }) => {
  await page.getByTestId('project-name').fill('Keep me');
  page.once('dialog', dialog => dialog.accept());
  await page.getByTestId('open-project').setInputFiles({ name: 'broken.playable', mimeType: 'application/zip', buffer: Buffer.from('not a zip') });
  await expect(page.getByRole('alert')).toContainText('not a .playable');
  await expect(page.getByTestId('project-name')).toHaveValue('Keep me');
});

test('unavailable IndexedDB reports an autosave warning while editing still works', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('Denied'); } }); });
  await page.reload();
  await page.getByTestId('project-name').fill('Still editable');
  await expect(page.getByTestId('autosave-warning')).toBeVisible();
  await expect(page.getByTestId('project-name')).toHaveValue('Still editable');
});

test('saves and opens a project with embedded media', async ({ page }) => {
  await handAtStop(page);
  await page.getByTestId('project-name').fill('Round trip');
  const downloading = page.waitForEvent('download');
  await page.getByTestId('save-project').click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('Round trip.playable');
  const path = (await download.path())!;
  await page.getByTestId('project-name').fill('Changed');
  page.once('dialog', dialog => dialog.accept());
  await page.getByTestId('open-project').setInputFiles(path);
  await expect(page.getByTestId('project-name')).toHaveValue('Round trip');
  await expect(page.getByTestId('stop-marker')).toHaveCount(1);
  await page.getByTestId('stop-marker').click();
  await expect(page.getByTestId('overlay-handle')).toBeVisible();
});

test('opening asks before discarding settings-only edits', async ({ page }) => {
  await page.getByTestId('store-ios').fill('6618155197');
  let confirmations = 0;
  page.once('dialog', async dialog => { confirmations++; await dialog.dismiss(); });
  await page.getByTestId('open-project').setInputFiles({ name: 'other.playable', mimeType: 'application/zip', buffer: Buffer.from('not a zip') });
  await expect.poll(() => confirmations).toBe(1);
  await expect(page.getByTestId('store-ios')).toHaveValue('6618155197');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const action of ['delete', 'undo'] as const) {
  test(action + ' of the selected stop returns library additions to Start', async ({ page }) => {
    await upload(page);
    await page.getByTestId('scrub-time').fill('2');
    await page.getByTestId('add-stop').click();
    if (action === 'delete') await page.getByRole('button', { name: 'Remove stop', exact: true }).click();
    else {
      await page.getByTestId('stage').click();
      await page.keyboard.press('Control+z');
    }
    await expect(page.getByTestId('stop-marker')).toHaveCount(0);
    await expect(page.locator('.phase-label')).toHaveText('Start');
    await page.getByRole('button', { name: 'Library', exact: true }).click();
    await page.getByTestId('library-item-hand').click();
    await expect(page.getByTestId('overlay-handle')).toBeVisible();
  });
}
