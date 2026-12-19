"""Build Option B downloadable packs for Android / standalone offline updater.

Outputs under viewer/packs/:
  base.zip       Core UI, fonts, Live2D runtime/tables, home bgm/emilia01, non-scenario data JSONs
  shared.zip     Assets shared across 3+ chapters (common Live2D models, BGM, BGs, SE)
  chXXX.zip      Per-chapter media + translated scenario JSONs (excluding base/shared)
  patch_en.zip   Lightweight text + UI + dist update bundle (no heavy media)
  extras_home.zip  Additional non-shared Live2D models, home BGs, home voices and gallery thumbnails
  gallery.zip      Full-size gallery card and memory images
  manifest.json  Pack sizes, SHA-256 hashes, and version metadata

Usage:
  python3 viewer/tools/pack_chapters.py [--chapters 0,1] [--out viewer/packs]
"""
import argparse, hashlib, json, os, re, zipfile
from pathlib import Path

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


def write_zip_deterministic(zf, abs_path, arc_name):
    info = zipfile.ZipInfo(arc_name, date_time=(2025, 1, 1, 0, 0, 0))
    info.compress_type = zipfile.ZIP_DEFLATED
    info.create_system = 3  # Unix metadata, including on Windows builders
    info.external_attr = 0o644 << 16
    digest = hashlib.sha256()
    with open(abs_path, 'rb') as src, zf.open(info, 'w') as dst:
        for chunk in iter(lambda: src.read(1 << 20), b''):
            dst.write(chunk)
            digest.update(chunk)
    return digest.hexdigest()


def tree_files(root, folder):
    return {p.relative_to(root).as_posix(): p for p in (root / folder).rglob('*') if p.is_file()}


def build_pack(out_dir, filename, entries):
    path = Path(out_dir) / filename
    content = hashlib.sha256()
    with zipfile.ZipFile(path, 'w') as zf:
        for name in sorted(entries):
            digest = write_zip_deterministic(zf, entries[name], name)
            # Content identity is independent of ZIP metadata and compression.
            content.update(name.encode('utf-8') + b'\0' + digest.encode('ascii') + b'\n')
    size = path.stat().st_size
    print(f'  {filename}: {size / (1024 * 1024):.1f} MB ({len(entries)} files)', flush=True)
    return {
        'file': filename, 'bytes': size, 'files': len(entries),
        'sha256': sha256_file(path), 'contentSha256': content.hexdigest(),
    }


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


def base_entries(public):
    entries = {name: public / name for name in BASE_FILES if (public / name).is_file()}
    for folder in (*BASE_DIRS, 'live2d/emilia01'):
        entries.update(tree_files(public, folder))
    for name, path in tree_files(public, 'data').items():
        rel = name[len('data/'):]
        if not rel.startswith('scenario/') and not SKIP_DATA.match(rel):
            entries[name] = path
    return entries


def patch_entries(public):
    dist = Path(DIST)
    entries = {f'dist/{name}': p for name, p in tree_files(dist, '.').items()}
    for name in ('ui/text.json', 'ui/prefabs/adv_appearance_branch.json', 'ui/prefabs/adv_in_game_ui.json'):
        if (public / name).is_file():
            entries[f'public/{name}'] = public / name
    for pattern in ('data/*.json', 'data/scenario/*.json'):
        for p in public.glob(pattern):
            if not SKIP_DATA.match(p.relative_to(public / 'data').as_posix()):
                entries[f'public/{p.relative_to(public).as_posix()}'] = p
    return entries


def collect_shared_assets(index, movies_list, excluded, min_chapters=3):
    counts = {}
    for ch in index:
        cid = ch['id']
        if cid in (0, 99):
            continue
        for rel in collect_chapter_assets(cid, index, movies_list):
            if rel in excluded or rel.startswith('data/scenario/'):
                continue
            counts[rel] = counts.get(rel, 0) + 1
    return {rel for rel, n in counts.items() if n >= min_chapters}


def home_entries(public, excluded):
    entries = {name: p for name, p in tree_files(public, 'live2d').items()
               if name.count('/') >= 2 and name not in excluded}
    with (public / 'data/home_bgs.json').open(encoding='utf-8') as f:
        for item in json.load(f):
            name = f"bg/{item['bg']}.png"
            if name not in excluded:
                entries[name] = public / name
    for folder in ('voice/home', 'gallery/thumb'):
        entries.update(tree_files(public, folder))
    return entries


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
    ap.add_argument('--version', default='v1.0.17')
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

    public = Path(PUBLIC)
    base = base_entries(public)
    prologue = collect_chapter_assets(0, index, movies)
    bundled = set(base) | prologue
    shared = collect_shared_assets(index, movies, bundled)
    dedup = bundled | shared
    manifest = {
        'version': args.version,
        'base': build_pack(args.out, 'base.zip', base),
        'patch': {'version': args.version, **build_pack(args.out, 'patch_en.zip', patch_entries(public))},
        'chapters': [],
        'extras': [],
    }
    for ch in index:
        cid = ch['id']
        if cid == 99 or (ch_filter is not None and cid not in ch_filter):
            continue
        files = prologue if cid == 0 else (collect_chapter_assets(cid, index, movies) - dedup)
        if files:
            entries = {name: public / name for name in files}
            pack = build_pack(args.out, f'ch{cid:03d}.zip', entries)
            manifest['chapters'].append({'id': cid, 'name': ch['name'], **pack})

    shared_entries = {name: public / name for name in shared if (public / name).is_file()}
    extras = home_entries(public, dedup)
    gallery = tree_files(public, 'gallery/card')
    gallery.update(tree_files(public, 'gallery/memory'))
    for pack_id, name, entries in (
        ('shared', 'Shared Story & Character Assets', shared_entries),
        ('extras_home', 'Extra Skins & Home Assets', extras),
        ('gallery', 'Gallery Cards & Memories', gallery),
    ):
        pack = build_pack(args.out, f'{pack_id}.zip', entries)
        manifest['extras'].append({'id': pack_id, 'name': name, **pack})

    mpath = os.path.join(args.out, 'manifest.json')
    json.dump(manifest, open(mpath, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(f'Wrote {mpath} ({len(manifest["chapters"])} chapters)')


if __name__ == '__main__':
    main()
