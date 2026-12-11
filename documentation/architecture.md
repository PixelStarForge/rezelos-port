# Architecture: English Localization & Option B Android APK

## 1. Localization Data Flow
- `viewer/tools/ja_orig/` (gitignored) snapshots untouched JP originals (`ui/text.json`, `data/*.json`, `data/scenario/*.json`, `characters.js`).
- `viewer/tools/translate_gemini.py` reads `ja_orig/`, enforces free-tier Flash allowlist + RPM throttling, batches scene-context chunks to Gemini API, caches results in `viewer/tools/en_cache/`, and writes English output into `viewer/public/` + `viewer/src/shell/characters.js`.
- `viewer/tools/qa_translation.py` checks ID parity, `<color>` tag balance, leftover JP, glossary spellings, and pixel wrap width against `FOT-NewRodinProN-DB.fnt`.

## 2. Engine Invariants (Zero UI/Style Change)
- Original fonts (`FOT-NewRodinProN-B`, `FOT-NewRodinProN-DB`, `SEGA_MatisseN_v2-B`) already contain full ASCII + `—–…’‘“”é`.
- `TMPText` (`viewer/src/unityui.js`) parses `<i>`/`<em>`, `<b>`/`<strong>`, and `<color=#...>` spans (switching `FOT-NewRodinProN-DB` -> `FOT-NewRodinProN-B` for bold and applying `skew.x = -0.19` for italics), wrapping Latin words on whitespace while maintaining exact `lay.maps` indices and CJK kinsoku fallback.
- `viewer/src/lang.js` maps canonical JP route keys (`本編`, `IFルート：...`) to English display labels (`routeLabel()`) while keeping `index.json` / `progression.json` route matching and `progress.js` (`k.name_ja`) intact.
- `data/speakers.json` retains JP keys alongside added EN speaker keys so Live2D speaker detection and lip-sync stay invariant.

## 3. Option B Android APK & Chapter Packs
- Thin Capacitor Android shell (`viewer/dist/` + core UI/fonts/SE) + `WebViewAssetLoader` / local pack resolver.
- `viewer/tools/pack_chapters.py` builds per-chapter zip packs (`chXXX.zip`, referencing only assets used by that chapter) + `manifest.json` (version, sha256, byte size, text-patch hash) for incremental updates without re-downloading media.
