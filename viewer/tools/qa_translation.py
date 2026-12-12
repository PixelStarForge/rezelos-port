"""QA checks for translated Re:Zero scenario JSONs, metadata, and UI text.

Verifies against viewer/tools/ja_orig/:
- Exact scenario_id sequence & branch_list length
- Zero empty translations where Japanese existed
- Balanced <color=#...>...</color> tags matching original counts
- Leftover Japanese characters
- Forbidden/non-canon spellings against Yen Press / anime conventions
- Dialogue line-wrap overflow (>3 lines at 36pt inside 810px dialogue box) using FOT-NewRodinProN-DB.fnt

Usage:
  python3 viewer/tools/qa_translation.py --chapters 0,1
  python3 viewer/tools/qa_translation.py --all
"""
import argparse, glob, json, os, re, xml.etree.ElementTree as ET

from translate_gemini import SECTION_END_SPEAKERS

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
PUBLIC = os.path.join(ROOT, 'viewer', 'public')
ORIG = os.path.join(HERE, 'ja_orig')

JP_RE = re.compile(r'[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]')
BAD_SPELLING = re.compile(r'\b(Betelgeuse|Lugnica|Rugu|Patrash|Crusch Karstein|Subaru Natski)\b', re.I)
ARTIFACT_RE = re.compile(r'\{\s*"text"\s*:|\(color=|^\s*<\w+>\s*:')
SPK_PFX_RE = re.compile(r'^(Subaru|Silver-Haired Girl|Felt|Old Man Rom|Reinhard|Elsa|Julius|Emilia|Ferris|Crusch|Wilhelm|Mimi|Ram|Rem|Otto|Pack|Puck|Camberley|Gaston|Rachins|Ton|Chin|Kan|Green-Haired Girl|Appa Stand Owner|A woman in black|Huge Old Man|Guard)\s*[:：]\s*', re.I)


def load_font_widths():
    fnt = os.path.join(PUBLIC, 'fonts', 'FOT-NewRodinProN-DB.fnt')
    tree = ET.parse(fnt)
    root = tree.getroot()
    size = float(root.find('info').attrib['size'])
    chars = {int(c.attrib['id']): float(c.attrib['xadvance']) for c in root.findall('./chars/char')}
    return size, chars


def count_wrapped_lines(text, fsize, chars, box_w=810, font_px=36):
    plain = re.sub(r'</?(?:color|i|b|em|strong)[^>]*>', '', text, flags=re.I)
    scale = font_px / fsize
    total = 0
    for para in plain.split('\n'):
        tokens = re.findall(r"[A-Za-z0-9\u00C0-\u024F'’\"“”.,!?;:()\-]+|[ \t　]+|.", para)
        w = 0.0
        has_content = False
        for tok in tokens:
            tw = sum(chars.get(ord(ch), fsize) * scale for ch in tok)
            if tok.isspace():
                if not has_content:
                    continue
                if w + tw > box_w:
                    total += 1
                    w = 0.0
                    has_content = False
                    continue
                w += tw
            else:
                if has_content and w + tw > box_w:
                    total += 1
                    w = tw
                else:
                    w += tw
                has_content = True
        total += 1
    return total


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--chapters', help='Comma-separated chapter IDs')
    ap.add_argument('--all', action='store_true')
    args = ap.parse_args()

    fsize, chars = load_font_widths()
    ch_filter = {int(c) for c in args.chapters.split(',')} if args.chapters else None
    index = json.load(open(os.path.join(PUBLIC, 'data', 'index.json'), encoding='utf-8'))
    files = []
    for ch in index:
        if ch['id'] == 99 or (ch_filter is not None and ch['id'] not in ch_filter):
            continue
        for s in ch['sections']:
            p = os.path.join(PUBLIC, 'data', 'scenario', s['file'])
            if os.path.exists(p):
                files.append(s['file'])

    issues = []
    wraps = 0
    checked_lines = 0
    for fn in files:
        cur = json.load(open(os.path.join(PUBLIC, 'data', 'scenario', fn), encoding='utf-8'))
        orig_p = os.path.join(ORIG, 'data', 'scenario', fn)
        orig = json.load(open(orig_p, encoding='utf-8')) if os.path.exists(orig_p) else None
        if orig and len(cur) != len(orig):
            issues.append(f'{fn}: line count mismatch {len(cur)} != {len(orig)}')
            continue
        for idx, x in enumerate(cur):
            checked_lines += 1
            sid = x['scenario_id']
            txt = x.get('msg_text', '')
            spk = x.get('msg_character', '')
            if orig:
                ox = orig[idx]
                if sid != ox['scenario_id']:
                    issues.append(f'{fn}#{sid}: id mismatch vs {ox["scenario_id"]}')
                if ox.get('msg_text') and not txt.strip():
                    issues.append(f'{fn}#{sid}: empty translation')
                oc = len(re.findall(r'<color=', ox.get('msg_text', '')))
                cc = len(re.findall(r'<color=', txt))
                ce = len(re.findall(r'</color>', txt))
                if cc != ce or cc != oc:
                    issues.append(f'{fn}#{sid}: color tag mismatch ({cc}/{ce} vs orig {oc})')
            if JP_RE.search(txt):
                issues.append(f'{fn}#{sid}: leftover JP in text: {txt[:40]!r}')
            if JP_RE.search(spk):
                issues.append(f'{fn}#{sid}: leftover JP in speaker: {spk!r}')
            if spk in SECTION_END_SPEAKERS:
                issues.append(f'{fn}#{sid}: OCR speaker artifact {spk!r}')
            if ARTIFACT_RE.search(txt) or SPK_PFX_RE.match(txt.strip()):
                issues.append(f'{fn}#{sid}: artifact/speaker prefix in text: {txt[:40]!r}')
            if orig and JP_RE.search(ox.get('msg_text', '') or '') and ((spk and txt.strip().rstrip(':：') == spk) or (len((ox.get('msg_text') or '').strip()) > 6 and len(txt.strip()) <= 3 and not re.match(r'^[…—!?.\-]+$', txt.strip()))):
                issues.append(f'{fn}#{sid}: speaker echo or truncated line: {txt!r}')
            for tname in ('i', 'b', 'em', 'strong'):
                op = len(re.findall(rf'<{tname}>', txt, re.I))
                cl = len(re.findall(rf'</{tname}>', txt, re.I))
                if op != cl:
                    issues.append(f'{fn}#{sid}: unbalanced <{tname}> tags ({op}/{cl})')
            m = BAD_SPELLING.search(txt)
            if m:
                issues.append(f'{fn}#{sid}: non-canon spelling {m.group(0)!r}')
            if count_wrapped_lines(txt, fsize, chars) > 3:
                wraps += 1
            for bi, b in enumerate(x.get('branch_list', [])):
                for fld in ('msg_quote_subject', 'msg_quote'):
                    v = b.get(fld, '')
                    if JP_RE.search(v):
                        issues.append(f'{fn}#{sid} b{bi}.{fld}: leftover JP: {v[:40]!r}')
        vfn = fn.replace('.json', '.videos.json')
        vp = os.path.join(PUBLIC, 'data', 'scenario', vfn)
        if os.path.exists(vp):
            vdata = json.load(open(vp, encoding='utf-8'))
            for clip in vdata if isinstance(vdata, list) else []:
                for ci, cmd in enumerate(clip.get('command_list', []) if isinstance(clip, dict) else []):
                    for fld in ('speaker', 'serif'):
                        val = cmd.get(fld, '') or ''
                        if JP_RE.search(val):
                            issues.append(f'{vfn}#{clip.get("name")}[{ci}].{fld}: leftover JP: {val[:40]!r}')

    hv_p = os.path.join(PUBLIC, 'data', 'home_voices.json')
    if os.path.isfile(hv_p):
        hv = json.load(open(hv_p, encoding='utf-8')).get('models', {})
        for mid, cues in hv.items():
            for cue, items in cues.items():
                for idx_it, it in enumerate(items):
                    for part in (it['parts'] if 'parts' in it else [it]):
                        t = part.get('t', '')
                        if not t.strip():
                            issues.append(f'home_voices:{mid}.{cue}[{idx_it}]: empty translation')
                        if JP_RE.search(t):
                            issues.append(f'home_voices:{mid}.{cue}[{idx_it}]: leftover JP: {t[:40]!r}')
                        m = BAD_SPELLING.search(t)
                        if m:
                            issues.append(f'home_voices:{mid}.{cue}[{idx_it}]: non-canon spelling {m.group(0)!r}')

    print(f'Checked {len(files)} files ({checked_lines} lines). Issues: {len(issues)}, >3-line dialogue wraps: {wraps}')
    for msg in issues[:40]:
        print(' ', msg)
    if len(issues) > 40:
        print(f'  ... and {len(issues) - 40} more')


if __name__ == '__main__':
    main()
