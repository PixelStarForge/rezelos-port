# Re:Zero Lost in Memories — English Edition (Android & PC Viewer)

An English-localized fork of [Kumiko7/rezelos-port](https://github.com/Kumiko7/rezelos-port) — the offline preservation archive and PixiJS + Live2D Cubism 4 re-implementation of **Re:Zero − Starting Life in Another World: Lost in Memories (リゼロス)** across all 20 released story/event chapters (plus Chapter 9 synopses).

Download APK builds, native Windows/macOS/Linux binaries, PC English patches, and downloadable chapter packs from the [Download Page](https://pixelstarforge.github.io/rezelos-port/) or [Releases](https://github.com/PixelStarForge/rezelos-port/releases).

<p align="center">
  <img src="docs/screenshot.jpg" alt="Re:Zero Lost in Memories offline ADV viewer" width="420">
</p>

---

## What This Fork Adds

- **Full English Localization (`viewer/tools/en_cache/`)** — Translated scenario scripts across all chapters (765 scenario files, 71,455 lines including restored `ch008_s8012` IF Reinhard route *Sword Saint's Anthem*), 49 characters' Home Screen Live2D voice lines (`home_voices.json`, 5,283 lines), chapter/section titles (`meta_index.json`), progression/mission text, 212 gallery cards (including 20 unreleased official cards), UI strings, and speaker names backed by [`viewer/tools/glossary_rezero.json`](viewer/tools/glossary_rezero.json) and bitmap-font line wrapping/alignment QA (`qa_translation.py`).
- **Android APK (`android/`) with Option B Pack Manager** — Native Android wrapper (`com.rezelos.en`, Android 7.0+ / `minSdk 24`) hosting the viewer via a local HTTP Range asset server so voice/BGM/video streaming works offline. Includes an in-app **Pack Manager** for downloading `base.zip`, `shared.zip`, per-chapter `chXXX.zip` packs, `extras_home.zip`, and `gallery.zip` on demand, **Download All** concurrent queue (up to 3 packs in parallel), offline `.zip` import, SHA-256 verification, and lightweight `patch_en.zip` / APK release updates.
- **Native Desktop Binaries (`desktop/`)** — Single standalone executable/package for **Windows (`.exe`)**, **macOS (`.dmg`)**, and **Linux (`.AppImage`)** (`rezelos-en` / `ReZero-LiM-EN-*`) bundling `viewer/dist/`, a multi-threaded local HTTP Range server, atomic `save_state.json` persistence, automatic `viewer/public/` detection, and the Option B Pack Manager + first-run setup bootstrapper.
- **PC English Patch, Pages & CI Pipeline (`.github/workflows/`)** — GitHub Actions validates `en_cache/`, builds `viewer/dist/`, compiles desktop binaries, produces `ReZero-LiM-EN-PC-Patch-<tag>.zip` + Option B packs + signed release APKs, publishes [`pages/index.html`](pages/index.html) to GitHub Pages, and enforces keeping large `viewer/public/` media and keystores out of Git.

---

## How to Play

### Android (APK + Modular Packs)
1. Install the latest `.apk` from [Releases](https://github.com/PixelStarForge/rezelos-port/releases) (Android 7.0+ / API 24+).
2. Open the app and open **Pack Manager** to download **Core Base (`base.zip`)**, **Shared Assets (`shared.zip`)**, and any chapters (`chXXX.zip`) — or tap **Download All** to fetch remaining packs concurrently.
3. Prefer offline setup? Download the release `.zip` packs manually and load them from storage using **Import .zip** in the Pack Manager.

### Desktop App (Windows / macOS / Linux Native Binaries)
1. Download the binary for your OS from the [Download Page](https://pixelstarforge.github.io/rezelos-port/) or [Releases](https://github.com/PixelStarForge/rezelos-port/releases):
   - Windows: `ReZero-LiM-EN-windows-x64.exe`
   - macOS: `ReZero-LiM-EN-macos-universal.dmg` (drag `.app` to Applications; if Gatekeeper blocks: `xattr -dr com.apple.quarantine "/Applications/ReZero LiM EN.app"`)
   - Linux: `ReZero-LiM-EN-linux-x64.AppImage` (`chmod +x ./ReZero-LiM-EN-linux-x64.AppImage`)
2. Run the executable:
   - **Zero-config Option B mode:** On first launch, click **Download Base + Prologue** (or **Import Local .zip Pack(s)**), then download additional chapters from **Settings → Story**.
   - **Offline full-dump mode:** Place an extracted `public/` directory next to the executable (or launch inside the repo beside `viewer/public/`) and it runs completely offline while backing up saves to `save_state.json`.
   - CLI flags: `--port <N>`, `--headless`, `--data-dir <path>`.

### Windows 10 / 11 (Portable PC Viewer — Legacy Script Mode)
Because large media assets (~3.6 GB total) are stored outside Git, start from a base `viewer/` media archive (from upstream or release `base-assets`), extract the latest `ReZero-LiM-EN-PC-Patch-<tag>.zip` over the repo root (or `viewer/`), and launch:
1. Double-click **`viewer\play.bat`** (or **`run.bat`** from the repository root).
2. A local server starts automatically on `http://127.0.0.1:5180/` (via built-in PowerShell/.NET with HTTP Range streaming) and opens **Google Chrome** (recommended) or your default browser.
3. Keep the launcher console window open while playing; close it when done.

### macOS / Linux
```bash
node viewer/serve.mjs
```
Then open `http://127.0.0.1:5180/` in Chrome or Chromium (`serve.mjs` uses only Node's built-in `http`/`fs` modules — no `npm install` needed once `viewer/dist/` and `viewer/public/` are populated).

### Controls & Features
- In the story flowchart, click an unlocked scene once to play it. On a touchscreen, tap a different scene to select it, then tap it again or use **Next** to play.
- Choose **Settings → General → Display Mode**. **Auto** fills tall screens and extends the background with blurred scenery on wider screens. **Original** keeps the centered 3:4 picture with black margins. **Immersive** fills the window and moves controls toward its edges. Backgrounds may be cropped. The mode is saved independently of **Fullscreen**.
- **Click / Space / Enter**: advance line (or finish typing) · **Backspace**: step back one line
- **A**: Auto mode · **S**: ×5 speed · **T**: text speed · **L / scroll up**: backlog · **Esc**: in-game menu · **F**: fullscreen
- **← / →**, **1 / 2**, or drag the choice card: select a branch choice
- Full **Home Screen**, **Chapter / Section Flowchart**, **Save / Load slots**, **Memory Points**, **Gallery** (212 character cards, including 20 unreleased official cards with `Unreleased` badges), and **per-route Story Locks** (toggleable in Settings)

---

## Chapters & Archive Coverage

| ID | English Title (Original Japanese) | Sections (Playable) | Lines | Full Voice | Voice Cues | SFX | VFX | Anime Clips | Source | Status |
|---:|---|---:|---:|---:|---:|---:|---:|---:|:---:|---|
| 0 | `???` — Prologue (プロローグ) | 1 / 42 | 88 | 0 | 10 | 7 | 1 | 0 | `kr` | Rebuilt (`s1`; 41 stub IDs) · EN |
| 1 | Chapter 1 (第1章 王都の一日編) | 34 / 34 | 6,711 | 1,163 | 2,434 | 514 | 282 | 28 | `sb` + `kr` | Complete · Locked · EN |
| 2 | Chapter 2 (第2章 屋敷の一週間編) | 46 / 46 | 7,845 | 1,439 | 2,205 | 586 | 81 | 20 | `sb` | Complete · Locked · EN |
| 3 | New Chapter 1 (新章1 囚人番号459 ナツキ・スバル) | 24 / 24 | 4,981 | 1,046 | 1,502 | 229 | 67 | 0 | `sb` | Complete · Locked · EN |
| 4 | Chapter 3 - Part 1 (第3章前編 失墜と迷走の王都) | 38 / 38 | 7,451 | 1,574 | 1,143 | 410 | 309 | 50 | `sb` | Complete · Locked · EN |
| 5 | Chapter 3 Part 2 (第3章後編 激闘と再会の曠野) | 25 / 25 | 5,237 | 1,392 | 424 | 271 | 80 | 55 | `st` | Complete · Locked · EN |
| 6 | New Chapter 2 (新章2 ゼロカラアガナウイセカイセイカツ) | 24 / 24 | 5,137 | 1,110 | 323 | 537 | 283 | 0 | `st` | Complete · Locked · EN |
| 7 | OVA Vol. 1 (OVA第1弾 Memory Snow) | 12 / 12 | 1,994 | 540 | 331 | 122 | 24 | 4 | `st` | Complete · Locked · EN |
| 8 | New Chapter 3 (新章3 犬鬼挽歌) | 36 / 36 | 6,890 | 1,511 | 409 | 539 | 1,007 | 0 | `st` | Complete · Locked (`s8012@2010` IF restored) · EN |
| 9 | New Chapter 4 (新章4 名探偵スバル) | 28 / 28 | 179 | 0 | 0 | 0 | 0 | 0 | `server` | Unreleased before EoS (synopses only) · EN |
| 910 | Summer Party! (リゼロスサマーパーティ！) | 24 / 24 | 1,713 | 0 | 280 | 215 | 47 | 0 | `st` | Complete · Locked · EN |
| 911 | Short Stories (ショートストーリー) | 224 / 224 | 4,749 | 0 | 1,145 | 157 | 22 | 0 | `st` | Complete · Locked · EN |
| 912 | Remembrance Village Quest (追憶郷クエスト) | 47 / 47 | 3,973 | 0 | 776 | 315 | 89 | 1 | `st` | Complete · Locked · EN |
| 913 | Thumping Amusement Park Date!! (ドキドキ遊園地デート!!) | 35 / 35 | 3,292 | 0 | 349 | 118 | 12 | 0 | `st` | Complete · Locked · EN |
| 914 | Thump-Thump ☆ Hollow Panic! (ドキドキ☆ホロゥパニック！) | 33 / 33 | 2,349 | 0 | 312 | 145 | 48 | 0 | `st` | Complete · Locked · EN |
| 915 | Chocolate Paradise! (リゼロス・ショコラパラダイス！) | 26 / 26 | 2,701 | 0 | 346 | 84 | 8 | 0 | `st` | Complete · Locked · EN |
| 916 | Hero Emilia: Land of Sky, Dreams, and Hope (勇者エミリア 空と夢と希望の大地) | 28 / 28 | 2,260 | 516 | 257 | 125 | 63 | 0 | `st` | Complete · Locked · EN |
| 917 | Hero Emilia: Gathering Companions (勇者エミリア 集いし仲間たち) | 16 / 16 | 1,268 | 449 | 124 | 72 | 36 | 0 | `st` | Complete · Locked · EN |
| 918 | Showdown with the Sword Saint!? Re:ZERO Grand Ballgame! (剣聖と決戦！？リゼロス大球宴！) | 20 / 20 | 2,183 | 0 | 295 | 91 | 17 | 0 | `st` | Complete · Locked · EN |
| 919 | Tutorial (チュートリアル) | 1 / 1 | 152 | 1 | 43 | 10 | 0 | 0 | `st` | Complete · Locked · EN |
| 920 | Transcendent Re-enactment (超越再現) | 2 / 2 | 149 | 0 | 26 | 6 | 0 | 0 | `st` | Complete · Locked · EN |
| **Total** | **21 chapters (20 story/event + Ch 9)** | **724 / 765** | **71,302** | **10,741** | **12,734** | **4,553** | **2,476** | **158** | **807 videos** | **718 rebuilt & locked sections · EN** |

*Sources: `kr` = くりあ recordings, `sb` = straightbet8095 recordings, `st` = story channel recordings, `server` = preserved server master data.*
*Audio columns: **Full Voice** = dedicated story dialogue clips (`advs_*`); **Voice Cues** = generic character reactions/grunts/barks (`advg_*` / `advk_*`). Note: `qa_translation.py` checks all 765 files (`71,455` scenario entries including stub/tutorial sections).*

---

## Repository Layout

- **`viewer/`** — PixiJS + Live2D Cubism 4 web player (`src/`), localization/packing scripts (`tools/`), and zero-dependency standalone launchers (`play.bat`, `serve.ps1`, `serve.mjs`).
  - `viewer/tools/en_cache/` — Version-controlled English translation cache (`scenario/`, `home_voices.json`, `meta_index.json`, `meta_progression.json`, `meta_gallery.json`, `meta_card_voices.json`, `characters_js.json`, `speakers_en.json`, `ui_text.json`).
  - `viewer/tools/ja_orig/` — Original Japanese reference data used to apply and verify translations cleanly.
  - `viewer/public/` *(excluded from Git)* — Runtime game media & compiled JSON (~3.6 GB when populated: `data/`, `voice/`, `bgm/`, `se/`, `live2d/`, `bg/`, `bgfx/`, `pic/`, `cutin/`, `movie/`, `ui/`, `fonts/`, `gallery/`, `lib/`).
- **`desktop/`** — Minimal Rust native launcher (`rezelos-en`) embedding `viewer/dist/`, HTTP Range media server, Option B Pack Manager & first-run bootstrapper, atomic `save_state.json`, and `--app=` browser window launcher.
- **`pages/`** — Static GitHub Pages release portal ([`pages/index.html`](pages/index.html)) querying the latest GitHub Release assets for all platforms.
- **`android/`** — Native Android wrapper (`MainActivity.java`, Gradle 8.7 project, `version_code.txt`) providing local HTTP Range streaming and the Option B Pack Manager.
- **`archive/` & `analysis/`** — Upstream scenario reconstruction archive (`archive/scenario/`, `archive/rebuild/annotated/`, `archive/detect/`) and deterministic build scripts (`analysis/scripts/`, `analysis/overrides/`).
- **`docs/`** — Reverse-engineered client specification ([`docs/client-spec.md`](docs/client-spec.md)), technical findings ([`docs/findings.md`](docs/findings.md)), and investigation notes (`docs/notes/`).
- **`documentation/`** — Engineering state and architecture notes for this fork.

---

## Development, Localization & Building

Requirements (for development, translation QA, or packaging — not needed to play):
- **Node.js 20+**
- **Rust toolchain (`cargo` / `rustc`)** *(for native `desktop/` builds)*
- **Python 3.10+**
- **Java 17 & Gradle 8.7 + Android SDK 34** *(for Android APK builds)*

### Viewer Build & Localization Pipeline
```bash
# Install dependencies & build/run viewer
cd viewer && npm install
npm run dev      # Dev server (use ?dev=1 or ?dev=1#s=6051&l=116 for comparison tools)
npm run build    # Production bundle -> viewer/dist/
```

```bash
# Apply English cache onto viewer/public/ and validate all 765 scenario files
python3 viewer/tools/apply_en_ci.py
python3 viewer/tools/qa_translation.py --all

# Build Option B downloadable packs -> viewer/packs/ (manifest.json + *.zip)
python3 viewer/tools/pack_chapters.py
```

### Desktop Binary & Android Build
```bash
# Build embedded Rust desktop binary -> desktop/target/release/rezelos-en
cd viewer && npm run build && cd ..
cargo build --release --manifest-path desktop/Cargo.toml

# Stage viewer/dist/ + minimal shell assets into android/app/src/main/assets/public/
python3 viewer/tools/prepare_android_assets.py
cd android && gradle assembleDebug
```

*Release workflows (`.github/workflows/release.yml`) automatically package `ReZero-LiM-EN-windows-x64.exe`, `ReZero-LiM-EN-macos-universal.dmg`, `ReZero-LiM-EN-linux-x64.AppImage`, `ReZero-LiM-EN-PC-Patch-<tag>.zip`, `patch_en.zip`, Option B chapter packs, and the Android APK when `android/version_code.txt` changes.*

---

## Credits

- **Upstream Preservation Archive & Viewer:** [Kumiko7/rezelos-port](https://github.com/Kumiko7/rezelos-port) — reconstruction from final game client assets and 807 gameplay recordings.
- **English Localization, Android Wrapper & Pack Manager:** PixelStarForge (`rezelos-port` fork).
