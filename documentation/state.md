# Project State

## Active Goal
Native English localization (official Yen Press/anime naming, Gemini Free Tier API) + Option B Android APK (thin shell + per-chapter downloadable/updatable packs), zero UI/style changes.

## Chosen Approach
1. **Engine English Readiness:** Keep original BMFonts & exact UI/layout; update `TMPText.wrap()` for word-boundary wrapping, decouple `speakers.json`/progression IDs from display text, externalize `shell/`/`player.js`/`backlog.js` UI strings.
2. **Glossary & Gemini Free Pipeline:** Official Re:Zero EN glossary + resumable Python translator (`tools/translate_gemini.py`) using scene context, `<color>` tag preservation, and automated QA checks. Validate on Prologue + Ch 1 first.
3. **Option B Android APK:** Capacitor Android shell + `WebViewAssetLoader` + per-chapter pack builder (`tools/pack_chapters.py`) + in-app Chapter Pack Manager (download/import/update via `manifest.json`).

## Tasks
- [x] Extract release runtime (`viewer/dist/`, `viewer/public/`) and verify `viewer/serve.mjs` at `127.0.0.1:5180`
- [x] Task 1: Install `viewer/` deps & verify Vite build (`npm install && npm run build`)
- [x] Task 2: Update `unityui.js` word-wrap + `player.js`/`shell/`/`backlog.js` English UI strings & speaker/progression ID safety (zero UI/style change)
- [x] Task 3: Create official Re:Zero EN glossary + `translate_gemini.py` + `qa_translation.py`
- [x] Task 4: Translate & QA UI + Prologue (`ch000`) + Chapter 1 (`ch001`) + `.videos.json` subtitles + `adv_appearance_branch`/`adv_in_game_ui` prefabs, repair 525 shifted/corrupted lines via Gemini, add `<i>`/`<b>` rendering + right-choice auto-size (76 files, 6,952 lines, 0 QA issues)
- [ ] Task 5: Translate & QA remaining chapters (`ch002`–`ch920`) — paused per user request after Ch 1 (`ch002` 192 lines cached)
- [x] Task 6: Build chapter pack bundler (`pack_chapters.py`) + in-app Pack Manager (`packs.js` + `shell.js`)
- [x] Task 7: Scaffold Android APK wrapper (`android/`), stage base assets, Wiki Emilia adaptive/legacy icons, persistent release keystore (`~/.android/rezelos-release.jks`), signed `app-release.apk` (119 MB), & chapter-by-chapter GitHub Actions CI/Release (`.github/workflows/{ci,release}.yml` + `apply_en_ci.py`)

## Blockers / Needed From User
- `GEMINI_API_KEY` (free from Google AI Studio) to run Gemini translation batches
- Android SDK command-line tools + Gradle needed later for Task 7 (`java` + `adb` already installed)

## Active Assumptions
- Official Yen Press / anime spellings for all canon names/terms
- English-only UI/script (no bilingual mode)
- Chapter packs will be hosted on free static storage (e.g., GitHub Releases) or imported locally on device
