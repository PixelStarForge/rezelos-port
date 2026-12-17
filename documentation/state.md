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
- [x] Task 5: Translate & QA remaining chapters (`ch006`–`ch009`, `ch910`–`ch920`, 556 files / 38,918 lines via swarm; full `qa_translation.py --all`: 765 files, 71,384 lines, 0 issues, 0 >3-line wraps)
- [x] Task 6: Build chapter pack bundler (`pack_chapters.py`) + in-app Pack Manager (`packs.js` + `shell.js`)
- [x] Task 7: Scaffold Android APK wrapper (`android/`), stage base assets, Wiki Emilia adaptive/legacy icons, persistent release keystore (`~/.android/rezelos-release.jks`), signed `app-release.apk`, & chapter-by-chapter GitHub Actions CI/Release (`.github/workflows/{ci,release}.yml` + `apply_en_ci.py`)
- [x] Task 8: Full auto-update & Option B Android runtime fixes (`APK` self-update via `FileProvider`, `patch_en.zip` auto-update with `versionCode`/SHA guard, separated `packsDir/data/scenario` from `patch_en` overlay, `200 OK` WebView `.ogg`/`.webm` streaming, `_src.card` & `command` SE packing, 1s native splash logo, single download popup + progress maximize, evict rejected `fetchSection` cache so chapters open immediately without APK restart)
- [x] Task 9: Translate all 180 home-screen models / 5,283 lines (2,656 unique `(family, line)` items) in `home_voices.json` -> `viewer/tools/en_cache/home_voices.json` + integrate into `apply_en_ci.py` & `qa_translation.py` + fix `julius_kimono01` initial `'J'` in `characters.js`
- [x] Task 10: Fix locked branch-point infinite microtask freeze (`adv_locked_locked` 0s loop), harden `animate()`/`holdChoice()`/`cardPress()`/`cardUnpress()`/`showMovie()` hang & touch edge cases, and add concurrent (3-worker) "Download All" support for chapters & extra packs (`MainActivity.java`, `packs.js`, `shell.js`)
- [x] Task 11: Audit & repair 7 ID-shifted/corrupted scenario sections (`ch006_s6064`, `ch008_s8022`, `ch008_s8023`, `ch008_s8056`, `ch911_s911194`, `ch913_s913002`, `ch914_s914028`) + 183 legacy `ch000`–`ch005` punctuation/glossary fixes, upgrade `qa_translation.py` alignment/style checks, integrate upstream `5810098` (20 unreleased gallery cards + UI localization + `meta_gallery.json`) and restored `ch008_s8012@2010` Reinhard IF route (71 lines + 6 branches), fix `release.yml` `<5` file filter (`ch919`/`ch920`), and update `README.md` + `base-assets` release
- [x] Task 12: Create minimal Rust native desktop binary (`desktop/` — HTTP Range asset server, Option B Pack Manager + bootstrapper, atomic `save_state.json`, browser `--app` launcher for Linux/macOS/Windows)
- [x] Task 13: Add `/__desktop_bridge.js` + minor desktop compatibility guards in `packs.js` / `shell.js` (hide Android APK updater on desktop, preserve `storage.test.mjs`)
- [x] Task 14: Create live-release GitHub Pages site (`pages/index.html`) + `.github/workflows/pages.yml`
- [x] Task 15: Add cross-platform desktop build jobs to `.github/workflows/ci.yml` & `.github/workflows/release.yml`, update docs/README, and verify Linux binary + Vite build + tests

## Blockers / Needed From User
- None for Prologue & Chapter 1 (`ch000`, `ch001`) Android/PC release (`v1.0.3-ch1`)

## Active Assumptions
- Official Yen Press / anime spellings for all canon names/terms
- English-only UI/script (no bilingual mode)
- Chapter packs will be hosted on free static storage (e.g., GitHub Releases) or imported locally on device
