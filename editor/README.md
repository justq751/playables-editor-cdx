# Playable Ad Editor

Offline editor for playable video ads: start screen, interactive stops, final CTA.
Open the built `dist/editor.html` in desktop Chrome or Edge. No server is needed.

## Development

Requires Node.js 24 and npm. On Windows PowerShell use `npm.cmd` if script execution is disabled.

```sh
cd editor
npm ci
npm run dev
npm test
npm run e2e
npm run build
```

End-to-end tests use installed Microsoft Edge (`channel: 'msedge'`) for H.264 playback.
The production build contains exactly one file, `dist/editor.html`; its JavaScript,
CSS, built-in images, and click sound are embedded. `index.html` is development source.

## Code

- `src/scenario`: shared types, store URL normalization, cover geometry.
- `src/runtime`: dependency-free player, state machine, MRAID/PlayTurbo adapter.
- `src/project`: metadata store, undo/redo, asset bytes, language variants, validation, persistence.
- `src/media`: metadata probing, codec hints, automatic JPEG poster capture.
- `src/ui`: React editor and live runtime preview.
- `src/export`: standalone ad HTML, language packaging, size estimates.
- `src/i18n`: RU/EN interface dictionaries and supported project languages.
- `tests/fixtures`: H.264/MP3 extracted from the supplied reference ad.

The runtime builds separately to `runtime-dist/runtime.js` as a small IIFE,
then gets embedded into exported ads. Preview runs that same runtime implementation.
Runtime times use seconds; overlay centers and widths use normalized video coordinates.

## Extending

Add a network implementation behind `NetworkAdapter` in `src/runtime/adapter.ts`.
Version 1 exposes only `mraid-playturbo`; opening the store calls available
`gameEnd`, `install`, then `mraid.open` or browser navigation.

Add interface strings to both RU/EN dictionaries (UI-specific keys live in
`src/ui/messages.ts`). Project language choices live in `src/i18n/languages.ts`.
Language variants replace bytes while sharing scenario timing and geometry.

## Projects and delivery

A `.playable` file is a ZIP containing a versioned `project.json` manifest and
`assets/<id>` entries. Loading validates the whole archive before replacing the
current project. Saving keeps referenced assets and variants; in-memory asset
bytes remain available for undo. IndexedDB autosave is debounced by one second;
a warning leaves manual saving available when storage is denied or full.

Export produces one HTML for one language, or a ZIP of `Name_LANG.html` files.
It embeds all referenced assets as data URLs and includes normalized store URLs.
Sizes above 5,000,000 bytes produce a warning. Video is not transcoded; supply H.264 MP4.

See [the Russian user guide](../docs/USER_GUIDE.md). Real iOS/Android ad placements
still need acceptance testing with the target ad network SDK.
