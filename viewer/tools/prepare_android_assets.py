"""Populate android/app/src/main/assets/public/ with English viewer dist + base assets (+ optional chapters).

Usage:
  python3 viewer/tools/prepare_android_assets.py [--chapters 0]
"""
import argparse, json, os, re, shutil
import pack_chapters as PC

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
PUBLIC = os.path.join(ROOT, 'viewer', 'public')
DIST = os.path.join(ROOT, 'viewer', 'dist')
ANDROID_PUBLIC = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'public')
SKIP_DATA = re.compile(r'^(reference/|mcache_|mtraj_|xcheck\.json$|motion_calib\.json$|motion_sheet_low\.json$)')


def copy_file(src, dst):
    if not os.path.isfile(src):
        return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)


def copy_dir(src, dst):
    if not os.path.isdir(src):
        return
    for root, _, files in os.walk(src):
        for fn in files:
            s = os.path.join(root, fn)
            rel = os.path.relpath(s, src)
            copy_file(s, os.path.join(dst, rel))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--chapters', default='0', help='Comma-separated chapter IDs to bundle inside APK (default: 0)')
    ap.add_argument('--manifest', default='', help='Optional manifest.json path to embed bundled version & patchSha')
    ap.add_argument('--version', default='', help='Override bundled version label when --manifest is omitted')
    args = ap.parse_args()

    if os.path.exists(ANDROID_PUBLIC):
        shutil.rmtree(ANDROID_PUBLIC)
    os.makedirs(ANDROID_PUBLIC, exist_ok=True)

    # 1. Bundled viewer/dist/
    copy_dir(DIST, ANDROID_PUBLIC)

    # 2. Core base assets (UI, fonts, Live2D runtime, home BGM/BG/emilia01, non-scenario data)
    for d in PC.BASE_DIRS:
        copy_dir(os.path.join(PUBLIC, d), os.path.join(ANDROID_PUBLIC, d))
    for rel in PC.BASE_FILES:
        copy_file(os.path.join(PUBLIC, rel), os.path.join(ANDROID_PUBLIC, rel))
    copy_dir(os.path.join(PUBLIC, 'live2d', 'emilia01'), os.path.join(ANDROID_PUBLIC, 'live2d', 'emilia01'))

    data_dir = os.path.join(PUBLIC, 'data')
    for root, _, files in os.walk(data_dir):
        for fn in files:
            s = os.path.join(root, fn)
            rel = os.path.relpath(s, data_dir).replace('\\', '/')
            if rel.startswith('scenario/') or SKIP_DATA.match(rel):
                continue
            copy_file(s, os.path.join(ANDROID_PUBLIC, 'data', rel))

    # 3. Optional bundled chapters (default: Prologue ch000)
    index = json.load(open(os.path.join(PUBLIC, 'data', 'index.json'), encoding='utf-8'))
    movies = json.load(open(os.path.join(PUBLIC, 'data', 'movies.json'), encoding='utf-8'))
    if args.chapters.strip():
        for cid in (int(x) for x in args.chapters.split(',') if x.strip()):
            for rel in PC.collect_chapter_assets(cid, index, movies):
                copy_file(os.path.join(PUBLIC, rel), os.path.join(ANDROID_PUBLIC, rel))

    meta = {'version': args.version or 'local'}
    mpath = args.manifest or os.path.join(ROOT, 'viewer', 'packs', 'manifest.json')
    if mpath and os.path.isfile(mpath):
        try:
            mf = json.load(open(mpath, encoding='utf-8'))
            meta['version'] = args.version or mf.get('version') or 'local'
            if mf.get('patch', {}).get('sha256'):
                meta['patchSha'] = mf['patch']['sha256']
        except Exception:
            pass
    with open(os.path.join(ANDROID_PUBLIC, 'pack_meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False)

    total_bytes = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(ANDROID_PUBLIC) for f in fs)
    print(f'Prepared {ANDROID_PUBLIC} ({total_bytes / (1024 * 1024):.1f} MB, meta={meta})')


if __name__ == '__main__':
    main()
