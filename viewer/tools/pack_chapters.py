"""Build Option B downloadable packs for Android / standalone offline updater.

Outputs under viewer/packs/:
  base.zip       Core UI, fonts, Live2D runtime/tables, home bgm/emilia01, non-scenario data JSONs
  chXXX.zip      Per-chapter media + translated scenario JSONs (voices, BGM, SE, Live2D, BG, movie untouched)
  patch_en.zip   Lightweight text + UI + dist update bundle (no heavy media)
  manifest.json  Pack sizes, SHA-256 hashes, and version metadata

Usage:
  python3 viewer/tools/pack_chapters.py [--chapters 0,1] [--out viewer/packs]
"""
import argparse, glob, hashlib, json, os, re, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
PUBLIC = os.path.join(ROOT, 'viewer', 'public')
DIST = os.path.join(ROOT, 'viewer', 'dist')
DEFAULT_OUT = os.path.join(ROOT, 'viewer', 'packs')

SKIP_DATA = re.compile(r'^(reference/|mcache_|mtraj_|xcheck\.json$|motion_calib\.json$|motion_sheet_low\.json$)')
BASE_DIRS = ('ui', 'fonts', 'lib', 'clut', 'bgfx', 'cutin', 'bg_thumb')
BASE_FILES = (
    'live2d/index.json', 'live2d/placement.json', 'live2d/motion_graph.json',
    'bgm/loops.json', 'bgm/bgm_sim_home.ogg', 'se/se_adv_paper01.ogg', 'se/key_open01.ogg', 'se/scene_title.ogg',
    'bg/home_bg001a_memory.png', 'bg/home_bg002a_memory_door.png', 'bg/home_bg003a_memory_outerrim.png',
)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def add_dir(zf, abs_dir, arc_prefix):
    for root, _, files in os.walk(abs_dir):
        for fn in sorted(files):
            fp = os.path.join(root, fn)
            rel = os.path.relpath(fp, abs_dir)
            zf.write(fp, os.path.join(arc_prefix, rel).replace('\\', '/'))


def add_file(zf, abs_path, arc_name, added):
    if arc_name in added or not os.path.isfile(abs_path):
        return
    added.add(arc_name)
    zf.write(abs_path, arc_name)


def collect_chapter_assets(ch_id, index, movies_list):
    ch = next((c for c in index if c['id'] == ch_id), None)
    if not ch:
        return set()
    files = set()
    bgs, bgms, ses, chars, voices, movies = set(), set(), set(), set(), set(), set()
    for s in ch['sections']:
        fn = s['file']
        sc_p = os.path.join(PUBLIC, 'data', 'scenario', fn)
        if not os.path.exists(sc_p):
            continue
        files.add(f'data/scenario/{fn}')
        vfn = fn.replace('.json', '.videos.json')
        if os.path.exists(os.path.join(PUBLIC, 'data', 'scenario', vfn)):
            files.add(f'data/scenario/{vfn}')
            for cue in json.load(open(os.path.join(PUBLIC, 'data', 'scenario', vfn), encoding='utf-8')):
                for cmd in cue.get('command_list') or []:
                    s_cmd = str(cmd)
                    for m in re.findall(r'\bse,([\w]+)', s_cmd):
                        ses.add(m)
                    for m in re.findall(r'\bbgm,([\w]+)', s_cmd):
                        bgms.add(m)
        for x in json.load(open(sc_p, encoding='utf-8')):
            if x.get('bg_picture'):
                bgs.add(x['bg_picture'])
            if x.get('bg_music'):
                bgms.add(x['bg_music'])
            for se in (x.get('se') or '').split('\n'):
                if se.strip():
                    ses.add(se.strip().split(',')[0])
            for c in (x.get('character') or '').split('\n') + [x.get('card'), (x.get('_src') or {}).get('card')]:
                cid = (c or '').split(':')[0].strip().lower()
                if cid:
                    chars.add(cid)
            for v in (x.get('voice') or '').split('\n'):
                if v.strip():
                    voices.add(v.strip().split(',')[-1].strip())
            if x.get('video'):
                movies.add(x['video'])
            for cmd in x.get('command') or []:
                if not cmd:
                    continue
                for m in re.findall(r'(adv_(?:bg|pic|still)[\w]+)', cmd):
                    bgs.add(m)
                for m in re.findall(r'\bse,([\w]+)', cmd):
                    ses.add(m)
                for m in re.findall(r'\bbgm,([\w]+)', cmd):
                    bgms.add(m)

    for bg in bgs:
        folder = 'pic' if bg.startswith('adv_pic_') else 'bg'
        for ext in ('.png', '.jpg', '.webp'):
            if os.path.isfile(os.path.join(PUBLIC, folder, bg + ext)):
                files.add(f'{folder}/{bg}{ext}')
                break
    for bgm in bgms:
        if os.path.isfile(os.path.join(PUBLIC, 'bgm', bgm + '.ogg')):
            files.add(f'bgm/{bgm}.ogg')
    for se in ses:
        if os.path.isfile(os.path.join(PUBLIC, 'se', se + '.ogg')):
            files.add(f'se/{se}.ogg')
    for v in voices:
        if os.path.isfile(os.path.join(PUBLIC, 'voice', v + '.ogg')):
            files.add(f'voice/{v}.ogg')
    for mv in movies:
        for ext in ('.webm', '.mp4'):
            if os.path.isfile(os.path.join(PUBLIC, 'movie', mv + ext)):
                files.add(f'movie/{mv}{ext}')
                break
    for cid in chars:
        cdir = os.path.join(PUBLIC, 'live2d', cid)
        if os.path.isdir(cdir):
            for root, _, fns in os.walk(cdir):
                for fn in fns:
                    rel = os.path.relpath(os.path.join(root, fn), PUBLIC).replace('\\', '/')
                    files.add(rel)
    return files


def build_base_zip(out_dir):
    path = os.path.join(out_dir, 'base.zip')
    added = set()
    with zipfile.ZipFile(path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for d in BASE_DIRS:
            p = os.path.join(PUBLIC, d)
            if os.path.isdir(p):
                add_dir(zf, p, d)
        for rel in BASE_FILES:
            add_file(zf, os.path.join(PUBLIC, rel), rel, added)
        em = os.path.join(PUBLIC, 'live2d', 'emilia01')
        if os.path.isdir(em):
            add_dir(zf, em, 'live2d/emilia01')
        data_dir = os.path.join(PUBLIC, 'data')
        for root, _, files in os.walk(data_dir):
            for fn in sorted(files):
                fp = os.path.join(root, fn)
                rel = os.path.relpath(fp, data_dir).replace('\\', '/')
                if rel.startswith('scenario/') or SKIP_DATA.match(rel):
                    continue
                add_file(zf, fp, f'data/{rel}', added)
    return path


def build_patch_zip(out_dir):
    path = os.path.join(out_dir, 'patch_en.zip')
    added = set()
    with zipfile.ZipFile(path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        if os.path.isdir(DIST):
            add_dir(zf, DIST, 'dist')
        add_file(zf, os.path.join(PUBLIC, 'ui', 'text.json'), 'public/ui/text.json', added)
        for pf in ('adv_appearance_branch.json', 'adv_in_game_ui.json'):
            add_file(zf, os.path.join(PUBLIC, 'ui', 'prefabs', pf), f'public/ui/prefabs/{pf}', added)
        for p in sorted(glob.glob(os.path.join(PUBLIC, 'data', '*.json'))):
            fn = os.path.basename(p)
            if not SKIP_DATA.match(fn):
                add_file(zf, p, f'public/data/{fn}', added)
        for p in sorted(glob.glob(os.path.join(PUBLIC, 'data', 'scenario', '*.json'))):
            add_file(zf, p, f'public/data/scenario/{os.path.basename(p)}', added)
    return path


def add_apk_to_manifest(manifest_path, apk_path, version_code, version_name):
    manifest = json.load(open(manifest_path, encoding='utf-8'))
    manifest['apk'] = {
        'file': os.path.basename(apk_path),
        'versionCode': int(version_code),
        'versionName': str(version_name),
        'bytes': os.path.getsize(apk_path),
        'sha256': sha256_file(apk_path),
    }
    json.dump(manifest, open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(f'Added APK metadata to {manifest_path}: {manifest["apk"]["file"]} (code {version_code})')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--chapters', help='Comma-separated chapter IDs (default: all playable)')
    ap.add_argument('--out', default=DEFAULT_OUT)
    ap.add_argument('--version', default='1.0.0-en')
    ap.add_argument('--apk-manifest', help='Existing manifest.json to update with APK metadata only')
    ap.add_argument('--apk', help='Built APK path to record into --apk-manifest')
    ap.add_argument('--version-code', type=int, default=2)
    ap.add_argument('--version-name', default='')
    args = ap.parse_args()

    if args.apk_manifest and args.apk:
        add_apk_to_manifest(args.apk_manifest, args.apk, args.version_code, args.version_name or args.version)
        return

    os.makedirs(args.out, exist_ok=True)
    index = json.load(open(os.path.join(PUBLIC, 'data', 'index.json'), encoding='utf-8'))
    movies = json.load(open(os.path.join(PUBLIC, 'data', 'movies.json'), encoding='utf-8'))
    ch_filter = {int(c) for c in args.chapters.split(',')} if args.chapters else None

    print('Building base.zip...', flush=True)
    base_p = build_base_zip(args.out)
    print('Building patch_en.zip...', flush=True)
    patch_p = build_patch_zip(args.out)

    manifest = {
        'version': args.version,
        'base': {'file': 'base.zip', 'bytes': os.path.getsize(base_p), 'sha256': sha256_file(base_p)},
        'patch': {'file': 'patch_en.zip', 'version': args.version, 'bytes': os.path.getsize(patch_p), 'sha256': sha256_file(patch_p)},
        'chapters': [],
    }
    for ch in index:
        cid = ch['id']
        if cid == 99 or (ch_filter is not None and cid not in ch_filter):
            continue
        files = collect_chapter_assets(cid, index, movies)
        if not files:
            continue
        zname = f'ch{cid:03d}.zip'
        zpath = os.path.join(args.out, zname)
        with zipfile.ZipFile(zpath, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
            for rel in sorted(files):
                zf.write(os.path.join(PUBLIC, rel), rel)
        sz = os.path.getsize(zpath)
        manifest['chapters'].append({
            'id': cid,
            'name': ch['name'],
            'file': zname,
            'bytes': sz,
            'files': len(files),
            'sha256': sha256_file(zpath),
        })
        print(f'  {zname}: {sz / (1024 * 1024):.1f} MB ({len(files)} files)', flush=True)

    mpath = os.path.join(args.out, 'manifest.json')
    json.dump(manifest, open(mpath, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(f'Wrote {mpath} ({len(manifest["chapters"])} chapters)')


if __name__ == '__main__':
    main()
