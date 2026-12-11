# Project Index: rezelos-port

- **Goal:** English-only localization + Option B Android APK (thin shell + downloadable/updatable translated chapter packs), preserving original UI/style 100%.
- **Stack:** PixiJS 6 (`pixi.js` ^6.5.10) + `pixi-live2d-display` ^0.4.0 + Live2D Cubism 4 (`live2dcubismcore.min.js`) + Vite ^5.4.21; Python 3 pipeline scripts; Node.js static server (`viewer/serve.mjs`).

## Key Paths
- `viewer/index.html` — Entry HTML, loads `/lib/live2dcubismcore.min.js` + `/src/main.js`
- `viewer/serve.mjs` — Zero-dep HTTP Range server (`127.0.0.1:5180`, serves `dist/` + `public/`)
- `viewer/vite.config.js` — Vite config + dev/compare middlewares
- `viewer/src/main.js` — Bootstraps PIXI app, `Stage`, `Player`, `Backlog`, `Shell`, fetches `/data/*`
- `viewer/src/unityui.js` — Unity RectTransform parser, `TMPText` (BMFont), `animate()` UI clips
- `viewer/src/player.js` — ADV dialogue/choice/VFX/audio playback
- `viewer/src/backlog.js` — Talk log overlay
- `viewer/src/shell/shell.js` — Home, story select, flowchart, gallery, settings, saves
- `viewer/src/shell/characters.js` — Home Live2D characters, outfits, greet/tap lines
- `viewer/src/shell/progress.js` — Section/route/key unlock evaluation (`data/progression.json`)
- `viewer/src/shell/ui.js` — Shell UI helpers + `localStorage` settings
- `viewer/public/fonts/` — `FOT-NewRodinProN-B`, `FOT-NewRodinProN-DB`, `SEGA_MatisseN_v2-B` (`.fnt` + `.png`; all include ASCII + `—–…’‘“”é`)
- `viewer/public/data/` — Compiled `index.json`, `progression.json`, `speakers.json`, `movies.json`, `scenario/*.json` (775 files, 71,635 lines, 1.77M JP chars), `scenario/*.videos.json` (42 files)
- `analysis/scripts/` — Python reconstruction & verification scripts

## Commands (run from repo root unless noted)
- Play standalone: `node viewer/serve.mjs` -> `http://127.0.0.1:5180/`
- Dev server: `cd viewer && npm run dev`
- Prod build: `cd viewer && npm run build` (outputs `viewer/dist/`)
- Translate (local Ollama): `python3 -u viewer/tools/translate_gemini.py sections --backend ollama --model qwen2.5:7b --chunk-size 25 --all`
- QA check: `python3 viewer/tools/qa_translation.py --all`
- Pack chapters (Option B): `python3 viewer/tools/pack_chapters.py --chapters 0,1`
- Apply cached EN onto fresh upstream `viewer/public/`: `python3 viewer/tools/apply_en_ci.py --chapters 0,1`
- Build signed Android Release APK: `python3 viewer/tools/prepare_android_assets.py --chapters 0 && cd android && JAVA_HOME=$HOME/Android/jdk17 ANDROID_HOME=$HOME/Android/Sdk ~/Android/gradle-8.7/bin/gradle assembleRelease --no-daemon`
- CI / Release workflows: `.github/workflows/ci.yml`, `.github/workflows/release.yml`

## Docs Map
- `documentation/state.md` — Active plan, task progress, assumptions, blockers
- `documentation/architecture.md` — Runtime data flow, localization & APK pack architecture
