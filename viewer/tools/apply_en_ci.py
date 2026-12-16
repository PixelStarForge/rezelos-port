"""Apply cached English localization overlays cleanly onto extracted viewer/public/ assets.

Used by GitHub Actions CI/Release (no Gemini API key needed and no 3.7 GB media in git).
Usage:
  python3 viewer/tools/apply_en_ci.py [--chapters 0,1]
"""
import argparse, glob, json, os, re

from translate_gemini import CACHE, GLOSSARY_PATH, PUBLIC, ROOT, SECTION_END_SPEAKERS, ensure_orig, write_json, JP_RE


def patch_prefabs():
    for pf in ('adv_appearance_branch.json', 'adv_in_game_ui.json'):
        p = os.path.join(PUBLIC, 'ui', 'prefabs', pf)
        if not os.path.isfile(p):
            continue
        data = json.load(open(p, encoding='utf-8'))

        def walk(o, trail=()):
            if isinstance(o, dict):
                name = o.get('name', '')
                nt = trail + ((name,) if name else ())
                path = '/'.join(nt)
                if o.get('m_text') == '分岐発生':
                    o['m_text'] = 'Branch Point'
                elif o.get('m_text') == '既読':
                    o['m_text'] = 'Read'
                if 'root_subaru_r' in path and 'root_tell_small' in path and name == 'txt_tell':
                    c = o['components'][0]
                    c['m_enableAutoSizing'] = 1
                    c['m_fontSizeMin'] = 16.0
                    c['m_fontSizeMax'] = 40.0
                for v in o.values():
                    walk(v, nt)
            elif isinstance(o, list):
                for v in o:
                    walk(v, trail)

        walk(data)
        write_json(p, data, indent=2)


def apply_ui_and_meta():
    glossary = json.load(open(GLOSSARY_PATH, encoding='utf-8'))
    spk_map = glossary['speakers']

    # 1. ui/text.json
    txt = json.load(open(ensure_orig('ui/text.json'), encoding='utf-8'))
    uc_p = os.path.join(CACHE, 'ui_text.json')
    if os.path.exists(uc_p):
        txt.update(json.load(open(uc_p, encoding='utf-8')))
    write_json(os.path.join(PUBLIC, 'ui', 'text.json'), txt, indent=None)

    # 2. index.json
    idx = json.load(open(ensure_orig('data/index.json'), encoding='utf-8'))
    ic_p = os.path.join(CACHE, 'meta_index.json')
    if os.path.exists(ic_p):
        tr = json.load(open(ic_p, encoding='utf-8'))
        for ch in idx:
            if ch.get('id') == 99:
                continue
            for fld in ('name', 'title'):
                ch[fld] = tr.get(f"ch:{ch['id']}:{fld}", ch.get(fld, ''))
            for s in ch['sections']:
                for fld in ('name', 'summary'):
                    if f"s:{s['id']}:{fld}" in tr:
                        s[fld] = tr[f"s:{s['id']}:{fld}"]
                for sc in s.get('scenes', []):
                    if f"sc:{s['id']}:{sc['num']}" in tr:
                        sc['name'] = tr[f"sc:{s['id']}:{sc['num']}"]
    write_json(os.path.join(PUBLIC, 'data', 'index.json'), idx, indent=1)

    # 3. progression.json
    prog = json.load(open(ensure_orig('data/progression.json'), encoding='utf-8'))
    pc_p = os.path.join(CACHE, 'meta_progression.json')
    if os.path.exists(pc_p):
        tr = json.load(open(pc_p, encoding='utf-8'))
        for sid, sec in prog.get('sections', {}).items():
            for i, c in enumerate(sec.get('all', [])):
                c['text'] = tr.get(f'sec:{sid}:all:{i}', c.get('text', ''))
            for i, c in enumerate(sec.get('challenges', [])):
                c['text'] = tr.get(f'sec:{sid}:ch:{i}', c.get('text', ''))
        for kid, k in prog.get('keys', {}).items():
            if 'name' in k and 'name_ja' not in k:
                k['name_ja'] = k['name']
            for fld in ('name', 'how'):
                k[fld] = tr.get(f'key:{kid}:{fld}', k.get(fld, ''))
            if isinstance(k.get('challenge'), dict) and f'key:{kid}:ch' in tr:
                k['challenge']['text'] = tr[f'key:{kid}:ch']
        for cid, ch in prog.get('chapters', {}).items():
            for i, c in enumerate(ch.get('all', [])):
                c['text'] = tr.get(f'ch:{cid}:all:{i}', c.get('text', ''))
                if f'ch:{cid}:all:{i}:quest' in tr:
                    c['quest'] = tr[f'ch:{cid}:all:{i}:quest']
            if ch.get('shortcut'):
                ch['shortcut']['name'] = tr.get(f'ch:{cid}:sc', ch['shortcut'].get('name', ''))
                if f'ch:{cid}:sc:msg' in tr:
                    ch['shortcut']['msg'] = tr[f'ch:{cid}:sc:msg']
    write_json(os.path.join(PUBLIC, 'data', 'progression.json'), prog, indent=1)

    # 4. gallery.json + card_voices.json
    gal = json.load(open(ensure_orig('data/gallery.json'), encoding='utf-8'))
    unrel_p = os.path.join(ROOT, 'archive', 'external', 'card_gallery_unreleased', 'manifest.json')
    if os.path.isfile(unrel_p):
        by_id = {ch['id']: ch for ch in gal.get('characters', [])}
        seen_cards = {c['id'] for ch in by_id.values() for c in ch.get('cards', [])}
        added_unrel = False
        for m in json.load(open(unrel_p, encoding='utf-8')):
            cid = m['id']
            if cid in seen_cards:
                continue
            variants = [v for v in ('a', 'b') if os.path.isfile(os.path.join(PUBLIC, 'gallery', 'card', f'{cid}{v}.jpg'))]
            if not variants:
                continue
            ch = by_id.setdefault(m['char_id'], {'id': m['char_id'], 'name': m['char_name'], 'cards': []})
            ch['cards'].append({'id': cid, 'name': m['name'], 'rarity': None, 'variants': variants, 'unreleased': True})
            added_unrel = True
        if added_unrel:
            gal['characters'] = sorted((g for g in by_id.values() if g.get('cards')), key=lambda g: g['id'])
    gc_p = os.path.join(CACHE, 'meta_gallery.json')
    if os.path.exists(gc_p):
        tr = json.load(open(gc_p, encoding='utf-8'))
        for ch in gal.get('characters', []):
            ch['name'] = spk_map.get(ch['name']) or tr.get(f"ch:{ch['id']}", ch['name'])
            for card in ch.get('cards', []):
                card['name'] = tr.get(f"card:{card['id']}", card['name'])
    write_json(os.path.join(PUBLIC, 'data', 'gallery.json'), gal, indent=1)

    cv = json.load(open(ensure_orig('data/card_voices.json'), encoding='utf-8'))
    cvc_p = os.path.join(CACHE, 'meta_card_voices.json')
    if os.path.exists(cvc_p):
        tr = json.load(open(cvc_p, encoding='utf-8'))
        for v in cv.values():
            for x in v.get('list', []):
                x['n'] = tr.get(x['n'], x['n'])
    write_json(os.path.join(PUBLIC, 'data', 'card_voices.json'), cv, indent=1)

    # 5. speakers.json aliases
    spk = json.load(open(ensure_orig('data/speakers.json'), encoding='utf-8'))
    for jp_s, mod in list(spk.items()):
        en_s = spk_map.get(jp_s)
        if en_s and en_s not in spk:
            spk[en_s] = mod
    se_p = os.path.join(CACHE, 'speakers_en.json')
    if os.path.exists(se_p):
        spk.update(json.load(open(se_p, encoding='utf-8')))
    write_json(os.path.join(PUBLIC, 'data', 'speakers.json'), spk, indent=1)

    # 6. home_voices.json (home-screen character balloon dialogue)
    hv_p = os.path.join(CACHE, 'home_voices.json')
    if os.path.exists(hv_p) and os.path.isfile(os.path.join(PUBLIC, 'data', 'home_voices.json')):
        hv = json.load(open(ensure_orig('data/home_voices.json'), encoding='utf-8'))
        hv_tr = json.load(open(hv_p, encoding='utf-8'))
        hv_n = 0
        for mid, cues in hv.get('models', {}).items():
            fam = mid.split('_')[0].rstrip('0123456789')
            fmap = hv_tr.get(fam, {})
            for items in cues.values():
                for it in items:
                    for p in (it['parts'] if 'parts' in it else [it]):
                        if p.get('t') in fmap:
                            p['t'] = fmap[p['t']]
                            hv_n += 1
        hv['text_src'] = 'en'
        write_json(os.path.join(PUBLIC, 'data', 'home_voices.json'), hv, indent=1)
        print(f'Applied cached translations to home_voices.json ({hv_n} lines)')
    return idx, spk_map


def apply_scenarios(idx, spk_map, ch_filter):
    count = 0
    for ch in idx:
        if ch.get('id') == 99 or (ch_filter is not None and ch['id'] not in ch_filter):
            continue
        for s in ch['sections']:
            fn = s['file']
            rel = f'data/scenario/{fn}'
            pub_p = os.path.join(PUBLIC, rel)
            if not os.path.isfile(pub_p):
                continue
            lines = json.load(open(ensure_orig(rel), encoding='utf-8'))
            c_p = os.path.join(CACHE, 'scenario', fn)
            cached = json.load(open(c_p, encoding='utf-8')) if os.path.exists(c_p) else {}
            b_p = os.path.join(CACHE, 'scenario', fn.replace('.json', '.branches.json'))
            b_cache = json.load(open(b_p, encoding='utf-8')) if os.path.exists(b_p) else {}

            for x in lines:
                sid = str(x['scenario_id'])
                res = cached.get(sid, {})
                ospk = x.get('msg_character', '')
                if ospk in SECTION_END_SPEAKERS:
                    x['msg_character'] = ''
                elif ospk:
                    x['msg_character'] = res.get('speaker_en') or spk_map.get(ospk) or ospk
                if isinstance(res.get('text'), str) and (x.get('msg_text') or '').strip():
                    x['msg_text'] = res['text']
                by_i = {b['i']: b for b in (res.get('branches') or []) if isinstance(b, dict) and 'i' in b}
                for bi, br in enumerate(x.get('branch_list', [])):
                    rb = by_i.get(bi, {})
                    qs = b_cache.get(f'{sid}:b{bi}:subject') or rb.get('subject')
                    qt = b_cache.get(f'{sid}:b{bi}:quote') or rb.get('quote')
                    orig_sub = br.get('msg_quote_subject', '')
                    orig_qt = br.get('msg_quote', '')
                    if isinstance(qs, str) and orig_sub and (JP_RE.search(orig_sub) or re.search(r'[―。、！？\u3000]', orig_sub)):
                        br['msg_quote_subject'] = qs
                    if isinstance(qt, str) and orig_qt and (JP_RE.search(orig_qt) or re.search(r'[―。、！？\u3000]', orig_qt)):
                        br['msg_quote'] = qt
            write_json(pub_p, lines, indent=2)
            count += 1

            vfn = fn.replace('.json', '.videos.json')
            vrel = f'data/scenario/{vfn}'
            vc_p = os.path.join(CACHE, 'scenario', vfn)
            if os.path.isfile(os.path.join(PUBLIC, vrel)) and os.path.exists(vc_p):
                vdata = json.load(open(ensure_orig(vrel), encoding='utf-8'))
                v_cache = json.load(open(vc_p, encoding='utf-8'))
                for ci, clip in enumerate(vdata if isinstance(vdata, list) else []):
                    for si, cmd in enumerate(clip.get('command_list', []) if isinstance(clip, dict) else []):
                        for fld in ('speaker', 'serif'):
                            k = f'{ci}:{si}:{fld}'
                            if k in v_cache:
                                cmd[fld] = v_cache[k]
                write_json(os.path.join(PUBLIC, vrel), vdata, indent=2)
    print(f'Applied cached translations to {count} scenario files')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--chapters', help='Comma-separated chapter IDs (default: all in index)')
    args = ap.parse_args()
    ch_filter = {int(c) for c in args.chapters.split(',')} if args.chapters else None
    patch_prefabs()
    idx, spk_map = apply_ui_and_meta()
    apply_scenarios(idx, spk_map, ch_filter)


if __name__ == '__main__':
    main()
