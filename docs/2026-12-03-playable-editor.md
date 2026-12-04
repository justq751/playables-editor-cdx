# Playable Ad Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Клиентский web-редактор (`editor.html`, один файл), в котором не-программисты собирают playable-рекламу «Старт → Стопы → Финал» и экспортируют её в самодостаточный HTML (base64) под MRAID + PlayTurbo, с поддержкой нескольких языков.

**Architecture:** Один Vite-проект в `editor/`. Общий модуль сценария (`src/scenario`) используют и редактор, и рантайм. Рантайм рекламы (`src/runtime`) — чистый TS без зависимостей; его ядро — чистый редьюсер состояний, DOM-обвязка тонкая. Рантайм собирается отдельно в IIFE-строку, которую экспорт вшивает в HTML, а предпросмотр редактора импортирует как модуль. Редактор — React + zustand (+zundo для undo), блобы ассетов хранятся вне истории.

**Tech Stack:** Node 24, TypeScript 5, Vite 6, React 18, zustand + zundo, fflate (zip), idb-keyval, vite-plugin-singlefile, Vitest + jsdom + fake-indexeddb, @playwright/test (channel `msedge`).

**Spec:** `docs/superpowers/specs/2026-12-03-playable-editor-design.md`

## Global Constraints

- Git-репозиторий в корне `C:\WORK\video-bs`; приложение в `editor/`. Старые креативы в корне (`/*.html`, `/*.zip`) в git не попадают.
- Итог сборки редактора: ровно один файл `editor/dist/editor.html`, без внешних `src=`/`href=` на JS/CSS. Работает с `file://`.
- Рантайм рекламы: без зависимостей, IIFE, минифицирован.
- Время в сценарии — секунды (`number`). Координаты оверлея — доли кадра видео 0..1 (центр `x`,`y`, ширина `w`).
- Анимации: ровно `none` | `bounce` | `vibrate` | `pulse`.
- Устройства предпросмотра: iPhone 390×844, Android 360×800, iPad 820×1180.
- Порог предупреждения веса экспорта: `5_000_000` байт на язык.
- Нормализованные ссылки: `https://apps.apple.com/app/id<digits>`, `https://play.google.com/store/apps/details?id=<package>`.
- Имя экспорта: название проекта, `\ / : * ? " < > |` → `_`; мультиязык → `<Name>.zip` c `<Name>_<LANG>.html`.
- Все строки интерфейса — через `t()`; словари `ru` и `en`.
- E2E (Playwright) — только через `channel: 'msedge'`: в сборке Chromium от Playwright нет H.264.
- Коммиты — Conventional Commits, с trailer-ом `Co-Authored-By`, указанным в инструкциях сессии.

## Review Focus

- Стоп за пределами длительности видео или видео-вариант языка с другой длительностью → экспорт блокирован (`stopOutOfRange`) / предупреждение `durationMismatch`, а не «реклама молча не останавливается». Тест: Task 7.
- Быстрые повторные тапы во время перехода стоп→воспроизведение → следующий стоп не пропускается, один тап по CTA = ровно один `openStore`. Тест: Task 3.
- Страница скрыта, пока видео на стопе → после возврата видео остаётся на стопе, возобновляется только музыка. Тест: Task 3.
- Перетащили битый или чужой файл вместо `.playable` → понятная ошибка, текущий проект не тронут. Тест: Task 8.
- IndexedDB недоступна или переполнена (`file://`, большое видео) → редактор работает, показывает предупреждение автосохранения. Тест: Task 8.

---

### Task 1: Каркас репозитория и сборка в один файл

**Files:**
- Create: `.gitignore`, `editor/package.json`, `editor/tsconfig.json`, `editor/vite.config.ts`, `editor/vitest.config.ts`, `editor/index.html`, `editor/src/main.tsx`, `editor/src/ui/App.tsx`, `editor/scripts/check-single-file.mjs`
- Test: `editor/src/smoke.test.ts`

**Interfaces:**
- Produces: `npm run build` → `editor/dist/editor.html`; глобальная константа `__APP_VERSION__: string` (из `package.json` через `define`); npm-скрипты `dev`, `build`, `test`, `e2e`.

- [ ] **Step 1:** `git init` в `C:\WORK\video-bs`. `.gitignore`: `/*.html`, `/*.zip`, `node_modules/`, `dist/`, `runtime-dist/`, `test-results/`.
- [ ] **Step 2:** В `editor/` поставить зависимости: `react react-dom zustand zundo fflate idb-keyval`; dev: `typescript vite @vitejs/plugin-react vite-plugin-singlefile vitest jsdom fake-indexeddb @playwright/test @types/react @types/react-dom`.
- [ ] **Step 3:** `vite.config.ts`: плагины `react()`, `viteSingleFile()`; `build.rollupOptions.input = index.html`, переименование выхода в `editor.html` (`index.html` → `editor.html` в `closeBundle` или `build.rollupOptions.output`); `define: { __APP_VERSION__: JSON.stringify(pkg.version) }`.
- [ ] **Step 4:** Написать `src/smoke.test.ts`: `expect(typeof __APP_VERSION__).toBe('string')` (в `vitest.config.ts` тот же `define`). `npm test` → PASS.
- [ ] **Step 5:** `scripts/check-single-file.mjs <path>`: падает (exit 1), если в HTML есть `<script src=` или `<link rel="stylesheet" href=` или файлов в `dist/` больше одного. `build` = `vite build && node scripts/check-single-file.mjs dist/editor.html`. `App.tsx` пока выводит `__APP_VERSION__` в `data-testid="app-version"`.
- [ ] **Step 6:** `npm run build` → exit 0, существует только `dist/editor.html`.
- [ ] **Step 7:** Commit `chore: scaffold editor with single-file build`.

---

### Task 2: Модель сценария, ссылки на сторы, геометрия

**Files:**
- Create: `editor/src/scenario/types.ts`, `editor/src/scenario/storeLinks.ts`, `editor/src/scenario/geometry.ts`
- Test: `editor/src/scenario/storeLinks.test.ts`, `editor/src/scenario/geometry.test.ts`

**Interfaces:**
- Produces (`types.ts`):
```ts
export type AssetId = string; export type LangCode = string;
export type Anim = 'none' | 'bounce' | 'vibrate' | 'pulse';
export interface Overlay { id: string; asset: AssetId; x: number; y: number; w: number; anim: Anim }
export interface Stop { id: string; time: number; overlays: Overlay[]; resumeOn: 'anywhere' | 'overlay' }
export interface Scenario {
  version: 1;
  video: AssetId | null; poster: AssetId | null;
  audio: { mode: 'video' | 'track'; track: AssetId | null; music: AssetId | null; click: AssetId | null };
  start: { overlays: Overlay[] };
  stops: Stop[];                       // всегда отсортированы по time
  final: { time: number | 'end'; cta: Overlay | null; fullscreenCta: boolean };
  store: { ios: string; android: string };   // сырой ввод пользователя
}
export interface RuntimeConfig { scenario: Scenario; assets: Record<AssetId, string>; adapter: 'mraid-playturbo' }
```
- Produces: `normalizeAppStoreUrl(input: string): string | null`, `normalizeGooglePlayUrl(input: string): string | null`, `coverRect(container: Size, video: Size): Rect`, `overlayToPx(o: Pick<Overlay,'x'|'y'|'w'>, r: Rect): { left: number; top: number; width: number }` (left/top — центр), `pxToOverlay(px: { left: number; top: number; width: number }, r: Rect): { x: number; y: number; w: number }`; `Size = {w,h}`, `Rect = {x,y,w,h}`.

- [ ] **Step 1: Тесты ссылок**
```ts
const IOS = 'https://apps.apple.com/app/id6618155197';
it.each(['itunes.apple.com/ru/app/id6618155197/id6618155197','https://apps.apple.com/ru/app/id6618155197','id6618155197','6618155197','https://apps.apple.com/ru/app/domovyata/id6618155197?l=en'])
  ('ios %s', s => expect(normalizeAppStoreUrl(s)).toBe(IOS));
it('ios bad', () => { expect(normalizeAppStoreUrl('https://example.com')).toBeNull(); expect(normalizeAppStoreUrl('')).toBeNull(); });
const GP = 'https://play.google.com/store/apps/details?id=asrtum.ent.domovyata';
it.each(['asrtum.ent.domovyata', GP, GP + '&hl=ru', 'play.google.com/store/apps/details?hl=ru&id=asrtum.ent.domovyata'])
  ('android %s', s => expect(normalizeGooglePlayUrl(s)).toBe(GP));
it('android bad', () => { expect(normalizeGooglePlayUrl('domovyata')).toBeNull(); expect(normalizeGooglePlayUrl('')).toBeNull(); });
```
- [ ] **Step 2: Тесты геометрии**
```ts
const V = { w: 1080, h: 1920 };
it('iphone crops sides', () => { const r = coverRect({w:390,h:844}, V);
  expect(r.w).toBeCloseTo(474.75); expect(r.h).toBeCloseTo(844); expect(r.x).toBeCloseTo(-42.375); expect(r.y).toBeCloseTo(0); });
it('ipad crops top/bottom', () => { const r = coverRect({w:820,h:1180}, V);
  expect(r.w).toBeCloseTo(820); expect(r.h).toBeCloseTo(1457.78, 1); expect(r.y).toBeCloseTo(-138.89, 1); });
it('roundtrip', () => { const r = coverRect({w:360,h:800}, V); const o = {x:0.45,y:0.7,w:0.2};
  const back = pxToOverlay(overlayToPx(o, r), r); expect(back.x).toBeCloseTo(0.45); expect(back.y).toBeCloseTo(0.7); expect(back.w).toBeCloseTo(0.2); });
```
- [ ] **Step 3:** `npx vitest run src/scenario` → FAIL (нет модулей).
- [ ] **Step 4:** Реализовать. App Store: строка целиком из цифр (`/^\d{6,}$/`) либо первое совпадение `/\bid(\d{6,})\b/`; иначе `null`. Google Play: пакет = параметр `id` либо вся строка; валидация `/^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/`. `coverRect`: `s = max(cw/vw, ch/vh)`, центрирование.
- [ ] **Step 5:** `npx vitest run src/scenario` → PASS.
- [ ] **Step 6:** Commit `feat(scenario): types, store link normalization, cover geometry`.

---

### Task 3: Ядро рантайма — детектор стопов и редьюсер

**Files:**
- Create: `editor/src/runtime/stops.ts`, `editor/src/runtime/machine.ts`
- Test: `editor/src/runtime/stops.test.ts`, `editor/src/runtime/machine.test.ts`

**Interfaces:**
- Consumes: `Scenario`, `Stop` (Task 2).
- Produces:
```ts
export function findCrossedStop(prev: number, curr: number, stops: Pick<Stop,'id'|'time'>[], done: ReadonlySet<string>): string | null;
export type Phase = { name: 'start' } | { name: 'playing' } | { name: 'stopped'; stopId: string } | { name: 'final' };
export interface PState { phase: Phase; done: ReadonlySet<string>; hidden: boolean; muted: boolean; started: boolean }
export type PEvent = { type: 'tap'; target: 'background' | 'overlay' | 'cta' } | { type: 'mute' }
  | { type: 'crossed'; stopId: string } | { type: 'final' } | { type: 'hidden' } | { type: 'visible' };
export type Effect = { type: 'playVideo' } | { type: 'pauseVideo' } | { type: 'seek'; time: number }
  | { type: 'showOverlays'; group: 'start' | 'final' | string } | { type: 'hideOverlays' }
  | { type: 'syncTrack' } | { type: 'pauseAudio' } | { type: 'resumeMusic' } | { type: 'startAudio' }
  | { type: 'playClick' } | { type: 'openStore' } | { type: 'applyMute' };
export function initialState(): PState;   // phase start, started=false, muted=false
export function reduce(s: PState, e: PEvent, sc: Scenario): { state: PState; effects: Effect[] };
```

- [ ] **Step 1: Тесты `findCrossedStop`**
```ts
const S = [{ id: 'a', time: 4.8 }, { id: 'b', time: 11.7 }];
expect(findCrossedStop(4.7, 4.9, S, new Set())).toBe('a');
expect(findCrossedStop(4.0, 12, S, new Set())).toBe('a');        // перескок двух стопов → самый ранний
expect(findCrossedStop(4.8, 12, S, new Set(['a']))).toBe('b');
expect(findCrossedStop(4.8, 4.8, S, new Set())).toBeNull();      // нет движения вперёд
expect(findCrossedStop(9, 3, S, new Set())).toBeNull();          // перемотка назад
expect(findCrossedStop(4.7, 4.8, S, new Set())).toBe('a');       // prev < time <= curr
```
- [ ] **Step 2: Тесты редьюсера** (сценарий-фикстура: стоп `a` @4.8 `resumeOn:'anywhere'`, стоп `b` @6 `resumeOn:'overlay'`, финал 7.1 с CTA, `fullscreenCta:false`)
```ts
it('first tap starts', () => { const r = reduce(initialState(), tap('background'), sc);
  expect(r.state.phase.name).toBe('playing'); expect(types(r)).toEqual(['playVideo','startAudio','hideOverlays']); });
it('crossed stop pauses at exact time', () => { const r = reduce(playing, { type:'crossed', stopId:'a' }, sc);
  expect(r.state.phase).toEqual({ name:'stopped', stopId:'a' });
  expect(r.effects).toEqual([{type:'pauseVideo'},{type:'pauseAudio'},{type:'resumeMusic'},{type:'seek',time:4.8},{type:'showOverlays',group:'a'}]); });
it('anywhere resumes', () => { const r = reduce(stoppedA, tap('background'), sc);
  expect(r.state.phase.name).toBe('playing'); expect(r.state.done.has('a')).toBe(true);
  expect(types(r)).toEqual(['hideOverlays','syncTrack','playVideo']); });
it('overlay-only ignores background', () => { expect(reduce(stoppedB, tap('background'), sc).effects).toEqual([]); });
it('overlay tap plays click and resumes', () => { expect(types(reduce(stoppedB, tap('overlay'), sc))).toContain('playClick'); });
it('double tap does not skip next stop', () => { let s = reduce(stoppedA, tap('background'), sc).state;
  const r = reduce(s, tap('background'), sc); expect(r.effects).toEqual([]); expect(r.state.done.has('b')).toBe(false); });
it('crossed ignored unless playing', () => { expect(reduce(stoppedA, { type:'crossed', stopId:'b' }, sc).effects).toEqual([]); });
it('cta opens store exactly once per tap', () => { const r = reduce(finalS, tap('cta'), sc);
  expect(r.effects.filter(e => e.type==='openStore')).toHaveLength(1); });
it('background on final: only if fullscreenCta', () => { expect(reduce(finalS, tap('background'), sc).effects).toEqual([]);
  expect(types(reduce(finalS, tap('background'), {...sc, final:{...sc.final, fullscreenCta:true}}))).toContain('openStore'); });
it('hidden on stop does not resume video', () => { const h = reduce(stoppedA, {type:'hidden'}, sc);
  expect(types(h)).toEqual(['pauseVideo','pauseAudio']); const v = reduce(h.state, {type:'visible'}, sc);
  expect(v.state.phase.name).toBe('stopped'); expect(types(v)).toEqual(['resumeMusic']); });
it('hidden while playing resumes video', () => { const h = reduce(playing, {type:'hidden'}, sc);
  expect(types(reduce(h.state, {type:'visible'}, sc))).toEqual(['syncTrack','playVideo','resumeMusic']); });
it('mute toggles', () => { const r = reduce(playing, {type:'mute'}, sc); expect(r.state.muted).toBe(true); expect(types(r)).toEqual(['applyMute']); });
it('final event', () => { expect(types(reduce(playing, {type:'final'}, sc))).toEqual(['pauseVideo','pauseAudio','resumeMusic','showOverlays']); });
```
(`tap(t)`, `types(r)` — локальные хелперы теста; `playing`/`stoppedA`/`stoppedB`/`finalS` — состояния, собранные вызовами `reduce`.)
- [ ] **Step 3:** `npx vitest run src/runtime` → FAIL.
- [ ] **Step 4:** Реализовать `stops.ts` и `machine.ts` (чистые функции, без DOM). `tap('cta')` вне `final` и любые события при `hidden` кроме `visible`/`mute` — без эффектов. `tap('cta')` на финале: `['playClick','openStore']`.
- [ ] **Step 5:** `npx vitest run src/runtime` → PASS.
- [ ] **Step 6:** Commit `feat(runtime): stop detection and player state machine`.

---

### Task 4: DOM-плеер, адаптер сети, сборка рантайма

**Files:**
- Create: `editor/src/runtime/player.ts`, `editor/src/runtime/styles.ts`, `editor/src/runtime/adapter.ts`, `editor/src/runtime/entry.ts`, `editor/vite.runtime.config.ts`
- Modify: `editor/package.json` (скрипты)
- Test: `editor/src/runtime/adapter.test.ts`

**Interfaces:**
- Consumes: `reduce`, `initialState`, `findCrossedStop` (Task 3); `coverRect`, `overlayToPx`, `RuntimeConfig` (Task 2).
- Produces:
```ts
export interface NetworkAdapter { whenReady(cb: () => void): void; openStore(url: string): void }
export function mraidPlayturboAdapter(w: Window): NetworkAdapter;
export function pickStoreUrl(ua: string, store: { ios: string; android: string }): string; // нормализованная
export function createPlayer(root: HTMLElement, cfg: RuntimeConfig, adapter: NetworkAdapter): { destroy(): void };
```
- `entry.ts`: читает `window.__PA__` (`RuntimeConfig`), монтирует в `#pa-root` после `adapter.whenReady`.
- Сборка: `npm run build:runtime` → `editor/runtime-dist/runtime.js` (IIFE, minify). `dev`, `build`, `test`, `e2e` вызывают `build:runtime` первым.

- [ ] **Step 1: Тесты адаптера** (моки `window`)
```ts
it('waits for mraid ready when loading', () => { const w = fakeWin({ mraid: { getState:()=>'loading', addEventListener: vi.fn() } });
  const cb = vi.fn(); mraidPlayturboAdapter(w).whenReady(cb); expect(cb).not.toHaveBeenCalled();
  w.mraid.addEventListener.mock.calls[0][1](); expect(cb).toHaveBeenCalledOnce(); });
it('ready immediately without mraid; calls gameReady', () => { const w = fakeWin({ gameReady: vi.fn() });
  const cb = vi.fn(); mraidPlayturboAdapter(w).whenReady(cb); expect(cb).toHaveBeenCalledOnce(); expect(w.gameReady).toHaveBeenCalledOnce(); });
it('openStore: gameEnd, install, mraid.open', () => { const w = fakeWin({ gameEnd: vi.fn(), install: vi.fn(), mraid: { getState:()=>'default', open: vi.fn() } });
  mraidPlayturboAdapter(w).openStore('https://x'); expect(w.mraid.open).toHaveBeenCalledWith('https://x'); expect(w.gameEnd).toHaveBeenCalled(); expect(w.install).toHaveBeenCalled(); });
it('openStore without mraid sets location', () => { const w = fakeWin({}); mraidPlayturboAdapter(w).openStore('https://x'); expect(w.location.href).toBe('https://x'); });
it('pickStoreUrl', () => { const st = { ios: 'id6618155197', android: 'asrtum.ent.domovyata' };
  expect(pickStoreUrl('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', st)).toBe('https://apps.apple.com/app/id6618155197');
  expect(pickStoreUrl('Mozilla/5.0 (Linux; Android 14)', st)).toBe('https://play.google.com/store/apps/details?id=asrtum.ent.domovyata');
  expect(pickStoreUrl('Mozilla/5.0 (Windows NT 10.0)', st)).toContain('play.google.com'); });
```
- [ ] **Step 2:** `npx vitest run src/runtime/adapter.test.ts` → FAIL.
- [ ] **Step 3:** Реализовать `adapter.ts`.
- [ ] **Step 4:** Реализовать `styles.ts` (CSS-строка: корень, `video{object-fit:cover}`, `.pa-ov` абсолютный с `translate(-50%,-50%)`, keyframes `bounce` (translateY −12px, 1s), `vibrate` (scale 1.1, 1s), `pulse` (scale 1.05 + opacity, 1.2s), кнопка mute 40×40 вверху справа, SVG иконки из текущих файлов) и `player.ts`:
  - инжект `<style>` один раз (`id="pa-style"`);
  - `<video muted playsinline webkit-playsinline poster>`; при `audio.mode==='video'` после первого тапа `video.muted = state.muted`;
  - кадр-цикл: `video.requestVideoFrameCallback` (fallback `requestAnimationFrame`), передаёт `prev/curr` в `findCrossedStop`; финал с числовым временем — тоже через пересечение, `'end'` — событие `ended`;
  - один слушатель `pointerup` на корне; цель определяется по `closest('[data-pa]')` (`overlay` | `cta` | `mute`);
  - позиции оверлеев пересчитываются через `coverRect` по `ResizeObserver` корня (не `window`) — нужно для предпросмотра в рамке устройства;
  - `document` `visibilitychange`/`pagehide` и MRAID `viewableChange` → события `hidden`/`visible`;
  - эффекты исполняются в одном `run(effect)`; `destroy()` снимает все слушатели и DOM.
- [ ] **Step 5:** `vite.runtime.config.ts`: `build.lib = { entry: 'src/runtime/entry.ts', formats: ['iife'], name: 'PA', fileName: () => 'runtime.js' }`, `outDir: 'runtime-dist'`, `minify: true`. `npm run build:runtime` → файл есть, `< 30 KB`.
- [ ] **Step 6:** `npx vitest run` → PASS.
- [ ] **Step 7:** Commit `feat(runtime): DOM player, MRAID/PlayTurbo adapter, IIFE build`.

---

### Task 5: Медиа-фикстуры и встроенная библиотека

**Files:**
- Create: `editor/scripts/extract-media.mjs`, `editor/src/library/builtins.ts`, `editor/src/library/assets/{hand.png,click.mp3,cta.png}`, `editor/tests/fixtures/{sample.mp4,sample-track.mp3}`
- Test: `editor/scripts/extract-media.test.ts`

**Interfaces:**
- Produces: `node scripts/extract-media.mjs <html> <outDir>` пишет каждый `data:<mime>;base64,...` в порядке появления как `NN.<ext>` (`00.jpg`, `01.mp4`, …). `BUILTINS: { id: 'hand' | 'click' | 'cta'; kind: 'image' | 'audio'; nameKey: string; url: string }[]` (`url` — data URL через импорт `?inline`).

- [ ] **Step 1:** Тест на синтетическом HTML: два `data:image/png;base64,iVBORw0KGgo=` и один `data:audio/mpeg;base64,SUQz` → файлы `00.png`, `01.png`, `02.mp3`, байты совпадают с декодированными.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Реализовать (поток по строке, регэксп `data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)`; mime→ext: `image/png→png`, `image/jpeg→jpg`, `video/mp4→mp4`, `audio/mpeg→mp3`). **Step 4:** Run → PASS.
- [ ] **Step 5:** Запустить на `../PbVl_DRM_Drowning.html` во временную папку. Ожидаемо 9 файлов: `01.mp4` (~1.8 MB) → `tests/fixtures/sample.mp4`; `02.png` (~29 KB, рука) → `src/library/assets/hand.png`; `04.mp3` (~11 KB) → `click.mp3`; `05.png` (~33 KB) → `cta.png`; `06.mp3` (~35 KB) → `tests/fixtures/sample-track.mp3`. Визуально проверить, что `hand.png` — рука, `cta.png` — кнопка.
- [ ] **Step 6:** `builtins.ts` — три записи, `nameKey` = `library.hand` / `library.click` / `library.cta`.
- [ ] **Step 7:** Commit `feat(library): extract built-in assets and fixtures from legacy ads`.

---

### Task 6: Экспорт в HTML и zip

**Files:**
- Create: `editor/src/export/buildHtml.ts`, `editor/src/export/files.ts`
- Test: `editor/src/export/buildHtml.test.ts`, `editor/src/export/files.test.ts`

**Interfaces:**
- Consumes: `RuntimeConfig` (Task 2); `runtime-dist/runtime.js?raw` (Task 4).
- Produces:
```ts
export function base64Len(bytes: number): number;                 // 4*ceil(n/3)
export function scriptSafeJson(v: unknown): string;               // JSON с '<' → '\u003c'
export function buildAdHtml(cfg: RuntimeConfig, runtimeJs: string): string;
export function exportBaseName(projectName: string): string;
export function exportFiles(name: string, perLang: { lang: LangCode; html: string }[]): { fileName: string; blob: Blob }; // 1 язык → .html, иначе .zip
export function blobToDataUrl(b: Blob): Promise<string>;          // FileReader.readAsDataURL
export const SIZE_LIMIT = 5_000_000;
```

- [ ] **Step 1: Тесты**
```ts
expect([0,1,3,4].map(base64Len)).toEqual([0,4,4,8]);
expect(scriptSafeJson({ a: '</script><b>' })).not.toContain('</script');
expect(JSON.parse(scriptSafeJson({ a: '</script>' }))).toEqual({ a: '</script>' });
const html = buildAdHtml(cfg, 'console.log(1)');
expect(html).toMatch(/^<!DOCTYPE html>/); expect(html).toContain('<div id="pa-root"></div>');
expect(html).toContain('window.__PA__='); expect(html).toContain('content="width=device-width,user-scalable=no,initial-scale=1.0,minimum-scale=1.0,maximum-scale=1.0"');
expect(html.indexOf('window.__PA__=')).toBeLessThan(html.indexOf('console.log(1)'));
expect(exportBaseName('DRM: Drowning?')).toBe('DRM_ Drowning_');
expect(exportFiles('Ad', [{ lang:'ru', html:'x' }]).fileName).toBe('Ad.html');
const z = exportFiles('Ad', [{ lang:'ru', html:'x' }, { lang:'en', html:'y' }]); expect(z.fileName).toBe('Ad.zip');
expect(Object.keys(unzipSync(new Uint8Array(await z.blob.arrayBuffer()))).sort()).toEqual(['Ad_EN.html','Ad_RU.html']);
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Реализовать (zip — `fflate.zipSync` с `level: 6`). **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(export): ad HTML builder and file packaging`.

---

### Task 7: Проект — модель, стор, undo, языки, валидация

**Files:**
- Create: `editor/src/project/model.ts`, `editor/src/project/blobs.ts`, `editor/src/project/store.ts`, `editor/src/project/validate.ts`, `editor/src/project/toRuntime.ts`
- Test: `editor/src/project/store.test.ts`, `editor/src/project/validate.test.ts`, `editor/src/project/toRuntime.test.ts`

**Interfaces:**
- Consumes: `Scenario`, `Overlay`, `Stop`, `RuntimeConfig`, normalizers (Task 2); `blobToDataUrl` (Task 6).
- Produces:
```ts
export interface AssetMeta { id: AssetId; name: string; mime: string; size: number; kind: 'video'|'image'|'audio';
  duration?: number; width?: number; height?: number; codec?: 'h264'|'other'|'unknown'; autoPoster?: boolean }
export interface Project { id: string; name: string; languages: LangCode[]; defaultLang: LangCode;
  scenario: Scenario; assets: Record<AssetId, AssetMeta>; variants: Record<AssetId, Record<LangCode, AssetId>> }
export function emptyProject(): Project;  // name 'Untitled', languages ['ru'], defaultLang 'ru', audio.mode 'video', final.time 'end'
// blobs.ts — вне истории undo
export const blobs: Map<AssetId, Blob>;
// store.ts — zustand + zundo temporal
useProject: { project: Project; editLang: LangCode;
  addAsset(meta: Omit<AssetMeta,'id'>, blob: Blob): AssetId; setVariant(base: AssetId, lang: LangCode, v: AssetId | null): void;
  setVideo(id: AssetId): void; setPoster(id: AssetId): void;
  addStop(time: number): string; moveStop(id: string, time: number): void; removeStop(id: string): void; setResumeOn(id: string, m: Stop['resumeOn']): void;
  addOverlay(group: 'start' | 'final' | string, asset: AssetId): string; updateOverlay(id: string, patch: Partial<Omit<Overlay,'id'>>): void; removeOverlay(id: string): void;
  setFinal(p: Partial<Omit<Scenario['final'],'cta'>>): void; setAudio(p: Partial<Scenario['audio']>): void; setStore(p: Partial<Scenario['store']>): void;
  setLanguages(langs: LangCode[], def: LangCode): void; setEditLang(l: LangCode): void; rename(n: string): void; replaceProject(p: Project): void }
useProject.temporal  // undo/redo/clear из zundo; editLang и replaceProject историю не пишут (replaceProject делает clear)
export function resolveAsset(p: Project, id: AssetId, lang: LangCode): AssetId;
export function referencedAssetIds(p: Project): Set<AssetId>;    // включая варианты
export function missingTranslations(p: Project): { asset: AssetId; lang: LangCode }[];
export type Issue = { level: 'error'|'warning'; code: 'noVideo'|'noCta'|'badIosUrl'|'badAndroidUrl'|'stopOutOfRange'|'durationMismatch'|'notH264'|'missingTranslation'|'overSize'; lang?: LangCode; ref?: string };
export function validateProject(p: Project): Issue[];
export function toRuntimeConfig(p: Project, lang: LangCode, read: (id: AssetId) => Promise<string>): Promise<RuntimeConfig>;
```
- `addOverlay(group:'final')` задаёт `final.cta`. Новые оверлеи: `x 0.5, y 0.5, w 0.25, anim 'none'`; CTA: `y 0.85, w 0.4, anim 'vibrate'`; рука из библиотеки: `anim 'bounce'`.
- В `toRuntimeConfig` сценарий не меняется: `assets[baseId] = dataUrl(resolveAsset(...))`, только для ассетов сценария; `store` — нормализованные ссылки.

- [ ] **Step 1: Тесты стора**
```ts
it('stops stay sorted', () => { s.addStop(6); s.addStop(4.8); expect(get().scenario.stops.map(x => x.time)).toEqual([4.8, 6]); });
it('moveStop resorts', () => { ... moveStop(id6, 1); expect(times).toEqual([1, 4.8]); });
it('undo/redo', () => { s.addStop(3); useProject.temporal.getState().undo(); expect(stops).toHaveLength(0);
  useProject.temporal.getState().redo(); expect(stops).toHaveLength(1); });
it('undo of asset removal keeps blob', () => { const id = s.addAsset(meta, blob); s.setVideo(id); s.setVideo(other);
  useProject.temporal.getState().undo(); expect(blobs.get(id)).toBe(blob); });
it('editLang not in history', () => { s.setEditLang('en'); expect(useProject.temporal.getState().pastStates).toHaveLength(0); });
```
- [ ] **Step 2: Тесты языков и валидации**
```ts
expect(resolveAsset(p, 'img', 'en')).toBe('img_en'); expect(resolveAsset(p, 'img', 'de')).toBe('img');
expect(missingTranslations(pWithLangs_ru_en_de_and_variant_en_only)).toEqual([{ asset: 'img', lang: 'de' }]);
expect(codes(validateProject(emptyProject()))).toEqual(expect.arrayContaining(['noVideo','noCta','badIosUrl','badAndroidUrl']));
expect(validateProject(pStopAt12_videoDur10)).toContainEqual(expect.objectContaining({ level:'error', code:'stopOutOfRange' }));
expect(validateProject(pEnVideoDur10_3_ruDur10)).toContainEqual(expect.objectContaining({ level:'warning', code:'durationMismatch', lang:'en' }));
expect(validateProject(pFinalAt12_videoDur10)).toContainEqual(expect.objectContaining({ code:'stopOutOfRange', ref:'final' }));
```
(порог `durationMismatch`: `|d - dDefault| > 0.1`.)
- [ ] **Step 3: Тест `toRuntimeConfig`**: проект ru/en, вариант `img→img_en`, `read = async id => 'data:' + id` → для `en` `cfg.assets.img === 'data:img_en'`, в `cfg.assets` нет неиспользуемых ассетов, `cfg.scenario.store.ios === 'https://apps.apple.com/app/id6618155197'`.
- [ ] **Step 4:** Run → FAIL. **Step 5:** Реализовать. **Step 6:** Run → PASS.
- [ ] **Step 7:** Commit `feat(project): model, undoable store, languages, validation`.

---

### Task 8: Хранение — автосохранение и файл `.playable`

**Files:**
- Create: `editor/src/project/projectFile.ts`, `editor/src/project/autosave.ts`
- Test: `editor/src/project/projectFile.test.ts`, `editor/src/project/autosave.test.ts`

**Interfaces:**
- Consumes: `Project`, `blobs`, `referencedAssetIds`, `useProject` (Task 7).
- Produces:
```ts
export class ProjectFileError extends Error { code: 'notZip' | 'noProjectJson' | 'badVersion' | 'missingAsset' }
export function saveProjectFile(p: Project, b: ReadonlyMap<AssetId, Blob>): Promise<Blob>;        // только referenced
export function loadProjectFile(f: Blob): Promise<{ project: Project; blobs: Map<AssetId, Blob> }>;
export function startAutosave(opts?: { delayMs?: number; onError?: (e: unknown) => void }): () => void; // delay 1000
export function loadAutosave(): Promise<{ project: Project; blobs: Map<AssetId, Blob> } | null>;
```
- Формат zip: `project.json` = `{ format: 'playable', version: 1, project }`; `assets/<id>` — сырые байты, mime берётся из `project.assets[id].mime`.

- [ ] **Step 1: Тесты**
```ts
it('roundtrip', async () => { const f = await saveProjectFile(p, blobs); const r = await loadProjectFile(f);
  expect(r.project).toEqual(p); expect(await r.blobs.get('v')!.arrayBuffer()).toEqual(await blobs.get('v')!.arrayBuffer()); });
it('drops unreferenced blobs', async () => { const r = await loadProjectFile(await saveProjectFile(p, withOrphan)); expect(r.blobs.has('orphan')).toBe(false); });
it.each([[new Blob(['hello']), 'notZip'], [zipOf({ 'x.txt': 'a' }), 'noProjectJson'], [zipOf({ 'project.json': '{"format":"playable","version":99}' }), 'badVersion']])
  ('bad file %#', async (f, code) => { await expect(loadProjectFile(f)).rejects.toMatchObject({ code }); });
it('autosave writes after debounce', async () => { vi.useFakeTimers(); const stop = startAutosave(); useProject.getState().rename('X');
  await vi.advanceTimersByTimeAsync(1000); expect((await loadAutosave())!.project.name).toBe('X'); stop(); });
it('autosave failure reports, does not throw', async () => { vi.spyOn(idb, 'set').mockRejectedValue(new DOMException('QuotaExceededError'));
  const onError = vi.fn(); startAutosave({ onError }); useProject.getState().rename('Y'); await vi.advanceTimersByTimeAsync(1000);
  expect(onError).toHaveBeenCalledOnce(); expect(useProject.getState().project.name).toBe('Y'); });
```
(в тестах `import 'fake-indexeddb/auto'`.)
- [ ] **Step 2:** Run → FAIL. **Step 3:** Реализовать (`idb-keyval` ключ `current` → `{ project, blobs: [id, Blob][] }`). **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(project): autosave to IndexedDB and .playable file format`.

---

### Task 9: Медиа-утилиты и i18n

**Files:**
- Create: `editor/src/media/probe.ts`, `editor/src/i18n/ru.ts`, `editor/src/i18n/en.ts`, `editor/src/i18n/index.ts`, `editor/src/i18n/languages.ts`
- Test: `editor/src/media/probe.test.ts`, `editor/src/i18n/i18n.test.ts`

**Interfaces:**
- Produces:
```ts
export function classifyFile(f: { name: string; type: string }): 'video' | 'image' | 'audio' | null; // mp4 | png/jpeg/webp | mp3
export function sniffVideoCodec(bytes: Uint8Array): 'h264' | 'other' | 'unknown';   // fourcc avc1 → h264; hvc1|hev1|av01|vp09 → other
export function probeVideo(b: Blob): Promise<{ duration: number; width: number; height: number }>;
export function probeImage(b: Blob): Promise<{ width: number; height: number }>;
export function grabPoster(video: Blob, maxSide?: number, quality?: number): Promise<Blob>; // 1080, 0.8, image/jpeg, кадр t=0
export const ru: Record<string, string>; export const en: typeof ru;
export function t(key: keyof typeof ru, vars?: Record<string, string | number>): string;
export function useUiLang(): ['ru' | 'en', (l: 'ru' | 'en') => void];  // localStorage 'pa.uiLang' в try/catch, по умолчанию 'ru'
export const LANGUAGES: { code: LangCode; name: string }[];  // ISO 639-1: ru en de es fr it pt tr pl uk kk uz ar hi id ja ko zh vi th
```
- [ ] **Step 1: Тесты**
```ts
expect(classifyFile({ name:'a.mp4', type:'video/mp4' })).toBe('video'); expect(classifyFile({ name:'a.webm', type:'video/webm' })).toBeNull();
expect(classifyFile({ name:'a.webp', type:'image/webp' })).toBe('image'); expect(classifyFile({ name:'a.mp3', type:'audio/mpeg' })).toBe('audio');
expect(classifyFile({ name:'a.gif', type:'image/gif' })).toBeNull();
expect(sniffVideoCodec(ascii('....ftypisom....avc1....'))).toBe('h264'); expect(sniffVideoCodec(ascii('ftyp hvc1'))).toBe('other');
expect(sniffVideoCodec(ascii('ftyp nothing'))).toBe('unknown');
expect(sniffVideoCodec(new Uint8Array(readFileSync('tests/fixtures/sample.mp4')))).toBe('h264');
expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort()); expect(Object.values(en).every(Boolean)).toBe(true);
expect(t('export.sizeWarning', { size: '5.1' })).toContain('5.1');
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Реализовать (`probeVideo`/`probeImage`/`grabPoster` — через `<video>`/`<img>` + canvas; проверяются в E2E Task 12). **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: media helpers and RU/EN dictionaries`.

---

### Task 10: UI — оболочка, ассеты, сцена, таймлайн, инспектор

**Files:**
- Create: `editor/src/ui/{App,TopBar,AssetPanel,Stage,OverlayHandle,Timeline,Inspector,ProjectSettings}.tsx`, `editor/src/ui/styles.css`, `editor/src/ui/importFiles.ts`
- Modify: `editor/src/main.tsx`
- Test: `editor/e2e/editor.spec.ts`, `editor/playwright.config.ts`

**Interfaces:**
- Consumes: `useProject`, `blobs`, `missingTranslations`, `validateProject` (Task 7); `classifyFile`, `sniffVideoCodec`, `probeVideo`, `probeImage`, `grabPoster`, `t`, `LANGUAGES` (Task 9); `BUILTINS` (Task 5); `coverRect`, `overlayToPx`, `pxToOverlay`, normalizers (Task 2); `startAutosave`, `loadAutosave`, `saveProjectFile`, `loadProjectFile` (Task 8).
- Produces: `importFiles(files: File[], lang: LangCode, target?: { replace: AssetId }): Promise<AssetId[]>` — классифицирует, пробит, для видео: codec + автопостер (`autoPoster: true`; для варианта языка — постер-вариант, если основной постер `autoPoster`).
- `data-testid` (используют E2E): `app-version`, `ui-lang`, `project-name`, `project-lang`, `undo`, `redo`, `open-project`, `save-project`, `preview-btn`, `export-btn`, `asset-upload` (`<input type=file multiple>`), `asset-item`, `asset-size`, `library-item-<id>`, `device-select`, `stage`, `overlay-handle`, `timeline`, `add-stop`, `stop-marker`, `final-marker`, `inspector-anim`, `inspector-resume`, `inspector-fullscreen-cta`, `audio-mode`, `store-ios`, `store-ios-normalized`, `store-android`, `store-android-normalized`, `store-error`, `lang-add`, `missing-translation`, `issue-list`, `autosave-warning`.

Раскладка: верх — `TopBar`; слева — `AssetPanel` (вкладки «Файлы»/«Библиотека», вес каждого ассета, бейдж языковых вариантов); центр — `Stage` (рамка устройства из `device-select`, видео на текущем времени таймлайна, `OverlayHandle` для оверлеев выбранной группы, перетаскивание через `pxToOverlay`, ширина — ручкой в правом нижнем углу); низ — `Timeline` (скраббер, маркеры старта/стопов/финала, перетаскивание маркеров = `moveStop`/`setFinal`); справа — `Inspector` (выбранный оверлей/стоп/финал) и `ProjectSettings` (аудио-режим, ссылки со статусом нормализации, языки). Горячие клавиши: Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y (не внутри `<input>`). Drop файла `.playable` на окно = открыть проект; при наличии текущего — `confirm()`.

- [ ] **Step 1:** `playwright.config.ts`: `use: { channel: 'msedge', launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } }`, `testDir: 'e2e'`; `e2e` скрипт = `npm run build && playwright test`. Тесты открывают `file://` + абсолютный путь `dist/editor.html`.
- [ ] **Step 2: E2E (падают)**
```ts
test('version shown', ...)  // app-version непустой
test('upload video creates poster, shows size and codec ok', async ({ page }) => {
  await page.getByTestId('asset-upload').setInputFiles('tests/fixtures/sample.mp4');
  await expect(page.getByTestId('asset-item')).toHaveCount(2);           // видео + автопостер
  await expect(page.getByTestId('issue-list')).not.toContainText(/H\.264/); });
test('add stop at scrub time, attach hand, drag overlay, survives reload', async ({ page }) => {
  // загрузить видео; клик по timeline в точке 4.8 с; add-stop → stop-marker 1 шт.; library-item-hand → overlay-handle виден;
  // drag overlay-handle на +50px по x; запомнить data-ov="x,y,w" ручки; подождать 1.5 с; page.reload();
  // stop-marker 1 шт., data-ov ручки совпадает с запомненным (автосохранение)
});
test('undo removes stop', ...)   // add-stop → Ctrl+Z → stop-marker count 0 → Ctrl+Shift+Z → 1
test('store links normalize', async ({ page }) => {
  await page.getByTestId('store-ios').fill('itunes.apple.com/ru/app/id6618155197/id6618155197');
  await expect(page.getByTestId('store-ios-normalized')).toHaveText('https://apps.apple.com/app/id6618155197');
  await page.getByTestId('store-android').fill('domovyata'); await expect(page.getByTestId('store-error')).toBeVisible(); });
test('ui language switch persists', ...) // ui-lang → en, reload → английские подписи
test('languages and missing translation', ...) // lang-add en, загрузить вариант CTA для en, lang-add de → missing-translation содержит de
test('device switch keeps overlay on same video point', ...) // для iPhone и iPad: (handleCenterX - rect.x) / rect.w одинаково (±0.005)
```
(`Stage` выставляет `data-video-rect="x,y,w,h"`; `OverlayHandle` — `data-ov="x,y,w"` в долях кадра.)
- [ ] **Step 3:** `npm run e2e` → FAIL.
- [ ] **Step 4:** Реализовать компоненты. Все строки — `t()`. Предупреждение автосохранения (`autosave-warning`) — из `onError` `startAutosave`.
- [ ] **Step 5:** `npm run e2e` и `npm test` → PASS.
- [ ] **Step 6:** Commit `feat(ui): editor shell, assets, stage, timeline, inspector`.

---

### Task 11: Предпросмотр и экспорт в UI

**Files:**
- Create: `editor/src/ui/PreviewModal.tsx`, `editor/src/ui/ExportDialog.tsx`, `editor/src/export/exportProject.ts`
- Test: `editor/e2e/export.spec.ts`

**Interfaces:**
- Consumes: `createPlayer`, `NetworkAdapter` (Task 4); `toRuntimeConfig`, `validateProject` (Task 7); `buildAdHtml`, `exportFiles`, `exportBaseName`, `base64Len`, `blobToDataUrl`, `SIZE_LIMIT` (Task 6); runtime string `import runtimeJs from '../../runtime-dist/runtime.js?raw'`.
- Produces:
```ts
export function estimateSize(p: Project, lang: LangCode, runtimeBytes: number): number; // runtime + 2 KB шаблона + Σ base64Len(size) ассетов сценария для языка
export function exportProject(p: Project): Promise<{ fileName: string; blob: Blob }>;   // бросает, если validateProject даёт error
```
- Предпросмотр: `createPlayer` в рамке выбранного устройства, ассеты — `URL.createObjectURL` для `editLang`; адаптер-заглушка: `whenReady` сразу, `openStore` показывает тост с URL. Закрытие — `destroy()` и `revokeObjectURL`.
- Экспорт-диалог: вес по каждому языку (`export-size-<lang>`), `size-warning` если `> SIZE_LIMIT`, список ошибок (`issue-list`), кнопка скачивания `export-download` (disabled при ошибках). Скачивание — `<a download>` + object URL.

- [ ] **Step 1: E2E (падают)**
```ts
test('exported ad pauses at stop, resumes, opens store', async ({ page, context }) => {
  // в редакторе: sample.mp4, audio-mode track + sample-track.mp3, стоп 4.8 с рукой, финал 7.1 с CTA, ссылки, экспорт → download
  const file = await (await page.waitForEvent('download')).path();
  const ad = await context.newPage();
  await ad.addInitScript(() => { (window as any).mraid = { getState: () => 'default', addEventListener(){}, open: (u: string) => ((window as any).__opened ??= []).push(u) }; });
  await ad.goto('file://' + file); await ad.mouse.click(195, 400);
  await expect(ad.locator('[data-pa="overlay"]')).toBeVisible({ timeout: 10_000 });
  const t = await ad.evaluate(() => { const v = document.querySelector('video')!; return { paused: v.paused, t: v.currentTime }; });
  expect(t.paused).toBe(true); expect(Math.abs(t.t - 4.8)).toBeLessThan(1 / 30);
  await ad.mouse.click(195, 400); await expect(ad.locator('[data-pa="cta"]')).toBeVisible({ timeout: 10_000 });
  await ad.locator('[data-pa="cta"]').click();
  expect(await ad.evaluate(() => (window as any).__opened)).toEqual(['https://play.google.com/store/apps/details?id=asrtum.ent.domovyata']);
});
test('mraid loading delays start until ready', ...) // mraid.getState 'loading' → #pa-root пуст → вызвать сохранённый ready-callback → видео появилось
test('two languages export zip with _RU/_EN', ...)
test('export blocked with invalid link', ...)       // export-download disabled, issue-list содержит текст ошибки ссылки
test('preview runs runtime in device frame', ...)   // preview-btn → тап → видео играет → на стопе виден оверлей
```
- [ ] **Step 2:** `npm run e2e` → FAIL. **Step 3:** Реализовать. **Step 4:** `npm run e2e` и `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: in-editor preview and export dialog`.

---

### Task 12: Инструкция для пользователей и финальная проверка

**Files:**
- Create: `editor/README.md` (для программиста: команды, архитектура, как добавить ассет в библиотеку, как добавить профиль сети), `docs/USER_GUIDE.md` (RU, для креативщиков: открыть `editor.html` в Chrome/Edge, шаги Старт→Стопы→Финал, языки, экспорт, ограничения из спеки §9)

- [ ] **Step 1:** Написать оба документа. В `USER_GUIDE.md` — проверка на телефоне: отправить себе скачанный HTML или загрузить в тестовый инструмент сети.
- [ ] **Step 2:** `npm test` → PASS; `npm run e2e` → PASS; `npm run build` → только `dist/editor.html`.
- [ ] **Step 3:** Ручная проверка: двойной клик по `dist/editor.html` в Edge → собрать креатив из `tests/fixtures` → экспорт → открыть экспорт на реальном iPhone и Android (звук после тапа, стоп, mute, CTA).
- [ ] **Step 4:** Commit `docs: developer README and user guide`.
