"""Free-tier Gemini API translation pipeline for Re:Zero Lost in Memories.

Safety & Consistency:
- Enforces free-tier-only Flash models (never paid/pro models) and strict RPM throttling.
- Backs up untouched Japanese sources into viewer/tools/ja_orig/ on first run.
- Caches every translated batch/section under viewer/tools/en_cache/ for zero-loss resume.
- Uses official Yen Press/anime glossary (viewer/tools/glossary_rezero.json) + scene context.
- Preserves <color=#...>...</color> tags, [♪] markers, line IDs, and route/speaker keys.

Usage:
  python3 viewer/tools/translate_gemini.py ui
  python3 viewer/tools/translate_gemini.py meta
  python3 viewer/tools/translate_gemini.py sections --chapters 0,1
  python3 viewer/tools/translate_gemini.py sections --all --max-requests 400
"""
import argparse, glob, json, os, re, shutil, sys, time, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
PUBLIC = os.path.join(ROOT, 'viewer', 'public')
ORIG = os.path.join(HERE, 'ja_orig')
CACHE = os.path.join(HERE, 'en_cache')
GLOSSARY_PATH = os.path.join(HERE, 'glossary_rezero.json')
CHARA_JS = os.path.join(ROOT, 'viewer', 'src', 'shell', 'characters.js')

# Strict allowlist: only free-tier-eligible Flash models allowed (never billed Pro models).
ALLOWED_MODELS = {
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
    'gemini-3-flash-preview',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.7-flash',
    'gemini-3.8-flash',
}
DEFAULT_MODEL = 'gemini-3.5-flash-lite'
FALLBACK_MODELS = [
    'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview',
    'gemini-3.5-flash',
]
JP_RE = re.compile(r'[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]')
SECTION_END_SPEAKERS = {'Complete', 'Complte'}


def load_key():
    if os.environ.get('GEMINI_API_KEY'):
        return os.environ['GEMINI_API_KEY'].strip()
    env_file = os.path.join(ROOT, '.env')
    if os.path.exists(env_file):
        for line in open(env_file, encoding='utf-8'):
            line = line.strip()
            if line.startswith('GEMINI_API_KEY='):
                return line.split('=', 1)[1].strip().strip('"').strip("'")
    sys.exit('Missing GEMINI_API_KEY in environment or .env')


def parse_json_loose(text):
    t = text.strip()
    if t.startswith('```'):
        t = re.sub(r'^```(?:json)?\s*|\s*```$', '', t, flags=re.S)
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        m = re.search(r'\{.*\}', t, flags=re.S)
        if m:
            t = m.group(0)
        fixed = re.sub(r',\s*([}\]])', r'\1', t)
        return json.loads(fixed)


def ensure_orig(rel_path):
    """Snapshot original Japanese file into ja_orig/ once, then always read source from ja_orig/."""
    src = os.path.join(PUBLIC, rel_path)
    dst = os.path.join(ORIG, rel_path)
    if not os.path.exists(dst):
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
    return dst


def write_json(path, obj, indent=2):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=indent)
    os.replace(tmp, path)


CORE_TERMS = {
    'ナツキ・スバル', 'バルス', 'エミリア', 'レム', 'ラム', 'パック', 'ベアトリス', 'ベア子',
    'ロズワール', 'フェルト', 'ラインハルト', 'ロム爺', 'クルシュ', 'フェリス', 'ヴィルヘルム',
    'アナスタシア', 'ユリウス', 'オットー', 'ペトラ', 'エルザ', 'ペテルギウス', 'シオン', 'ライラ',
    '死に戻り', 'ルグニカ', '魔女教', 'リンガ', 'ミーティア', '地竜', 'パトラッシュ', '追憶郷', '超越再現',
}


def build_system_prompt(glossary):
    terms = ', '.join(f'{k}={v}' for k, v in glossary['terms'].items() if k in CORE_TERMS)
    notes = ' '.join(glossary['style_notes'])
    return (
        'You are a professional Japanese-to-English visual novel localizer for '
        '"Re:Zero - Starting Life in Another World: Lost in Memories".\n'
        f'Core glossary: {terms}\n'
        f'Style rules: {notes}\n'
        'Output ONLY valid JSON matching the requested format. '
        'CRITICAL: Output ONLY natural English (ASCII letters/punctuation) — NEVER output Chinese characters, Japanese kana, or kanji. '
        'Never drop or merge items; translate every item completely. '
        'Only include <color=#RRGGBB>...</color> tags when the input item itself contains them; never invent new tags. '
        'Do not mirror Japanese mid-sentence \\n line breaks; join clauses into smooth English (keep \\n only for real pauses/paragraphs). '
        'Never output Japanese punctuation (ー, 〜, 　, 。, 「, 」); use ASCII/English punctuation (—, ~, ..., quotes).'
    )


class OllamaClient:
    def __init__(self, model='qwen2.5:7b', host='http://127.0.0.1:11434', max_requests=0):
        self.model = model
        self.host = host.rstrip('/')
        self.requests = 0
        self.max_requests = max_requests
        self.glossary = json.load(open(GLOSSARY_PATH, encoding='utf-8'))
        self.sys_prompt = build_system_prompt(self.glossary)

    def call_json(self, user_prompt, retries=4):
        if self.max_requests and self.requests >= self.max_requests:
            raise RuntimeError(f'Reached --max-requests cap ({self.max_requests})')
        for attempt in range(retries):
            body = {
                'model': self.model,
                'stream': False,
                'keep_alive': '15m',
                'options': {'temperature': 0.2 if attempt == 0 else 0.4, 'num_ctx': 3072},
                'messages': [
                    {'role': 'system', 'content': self.sys_prompt},
                    {'role': 'user', 'content': user_prompt},
                ],
            }
            if attempt == 0:
                body['format'] = 'json'
            if 'qwen3' in self.model:
                body['think'] = False
            payload = json.dumps(body, ensure_ascii=False).encode('utf-8')
            self.requests += 1
            req = urllib.request.Request(
                f'{self.host}/api/chat', data=payload,
                headers={'Content-Type': 'application/json'}, method='POST',
            )
            try:
                with urllib.request.urlopen(req, timeout=180) as resp:
                    res = json.load(resp)
                return parse_json_loose(res['message']['content']), f'ollama/{self.model}'
            except Exception as e:
                print(f'  Ollama error ({e}), attempt {attempt + 1}/{retries}', flush=True)
                time.sleep(2.0 * (attempt + 1))
        raise RuntimeError('Ollama call failed after retries')


class GeminiClient:
    def __init__(self, key, model=DEFAULT_MODEL, rpm=8.0, max_requests=0):
        if model not in ALLOWED_MODELS:
            sys.exit(f'Refusing non-free-allowlisted model: {model}')
        self.key = key
        self.model = model
        self.min_interval = 60.0 / max(1.0, rpm)
        self.last_call = 0.0
        self.requests = 0
        self.max_requests = max_requests
        self.cooldown = {}
        self.glossary = json.load(open(GLOSSARY_PATH, encoding='utf-8'))
        self.sys_prompt = build_system_prompt(self.glossary)

    def call_json(self, user_prompt, retries=12):
        if self.max_requests and self.requests >= self.max_requests:
            raise RuntimeError(f'Reached --max-requests cap ({self.max_requests})')
        models = [self.model] + [m for m in FALLBACK_MODELS if m != self.model]
        body = {
            'systemInstruction': {'parts': [{'text': self.sys_prompt}]},
            'contents': [{'role': 'user', 'parts': [{'text': user_prompt}]}],
            'generationConfig': {
                'temperature': 0.2,
                'responseMimeType': 'application/json',
            },
        }
        payload = json.dumps(body, ensure_ascii=False).encode('utf-8')
        for attempt in range(retries):
            now = time.monotonic()
            avail = [m for m in models if self.cooldown.get(m, 0) <= now]
            cur_model = avail[0] if avail else min(models, key=lambda m: self.cooldown.get(m, 0))
            if self.cooldown.get(cur_model, 0) > now:
                time.sleep(self.cooldown[cur_model] - now)
            url = f'https://generativelanguage.googleapis.com/v1beta/models/{cur_model}:generateContent'
            wait = self.last_call + self.min_interval - time.monotonic()
            if wait > 0:
                time.sleep(wait)
            self.last_call = time.monotonic()
            self.requests += 1
            req = urllib.request.Request(
                url,
                data=payload,
                headers={'Content-Type': 'application/json', 'X-goog-api-key': self.key},
                method='POST',
            )
            try:
                with urllib.request.urlopen(req, timeout=45) as resp:
                    res = json.load(resp)
                text = res['candidates'][0]['content']['parts'][0]['text']
                return parse_json_loose(text), cur_model
            except urllib.error.HTTPError as e:
                code = e.code
                msg = e.read().decode('utf-8', 'replace')[:300]
                if code in (429, 500, 503):
                    ra = e.headers.get('Retry-After')
                    cool = float(ra) if ra and ra.isdigit() else (1800.0 if code == 429 else 45.0)
                    self.cooldown[cur_model] = time.monotonic() + cool
                    print(f'  HTTP {code} on {cur_model}, cooling {cool:.0f}s (attempt {attempt + 1}/{retries})', flush=True)
                    if code in (500, 503):
                        time.sleep(min(30.0, 8.0 * (attempt + 1)))
                    continue
                raise RuntimeError(f'HTTP {code}: {msg}')
            except (urllib.error.URLError, json.JSONDecodeError, KeyError, IndexError, TimeoutError) as e:
                self.cooldown[cur_model] = time.monotonic() + 20.0
                delay = 2.0 * (attempt + 1)
                print(f'  Retryable error on {cur_model} ({e}), waiting {delay:.0f}s...', flush=True)
                time.sleep(delay)
        raise RuntimeError('Exceeded retries (possible daily quota exhaustion — safe to re-run later to resume)')


def translate_dict_batched(client, mapping, cache_name, context_desc, batch_size=35):
    cache_file = os.path.join(CACHE, cache_name)
    done = json.load(open(cache_file, encoding='utf-8')) if os.path.exists(cache_file) else {}
    todo = [(k, v) for k, v in mapping.items()
            if (k not in done or not valid_en(clean_en_text(str(done.get(k, '')), allow_color=True)))
            and isinstance(v, str) and JP_RE.search(v)]
    if not todo:
        return {k: done.get(k, v) for k, v in mapping.items()}
    total_batches = (len(todo) + batch_size - 1) // batch_size
    print(f'Translating {len(todo)} entries for {cache_name} ({total_batches} batches)...', flush=True)
    for bi, i in enumerate(range(0, len(todo), batch_size), 1):
        chunk = dict(todo[i:i + batch_size])
        for _ in range(2):
            pending = {k: v for k, v in chunk.items() if k not in done or not valid_en(clean_en_text(str(done.get(k, '')), allow_color=True))}
            if not pending:
                break
            prompt = (
                f'Context: {context_desc}\n'
                'Translate each JSON key->value from Japanese to English. '
                'Preserve placeholders like {0}, {1}, \\n, and any <color=...> tags.\n'
                'Return a JSON object with the exact same keys.\n'
                + json.dumps(pending, ensure_ascii=False)
            )
            raw_out, used_model = client.call_json(prompt)
            out = raw_out if isinstance(raw_out, dict) else {}
            saved = 0
            for k, v in pending.items():
                val = out.get(k)
                if isinstance(val, str):
                    cleaned = clean_en_text(val, allow_color='<color=' in v)
                    if valid_en(cleaned):
                        done[k] = cleaned
                        saved += 1
            write_json(cache_file, done)
            print(f'  [{bi}/{total_batches}] +{saved}/{len(pending)} saved ({len(done)} total) via {used_model}', flush=True)
    return {k: done.get(k, v) for k, v in mapping.items()}


def cmd_ui(client):
    # 1. Translate only the ui/text.json keys referenced in viewer/src/
    src_keys = set()
    for p in glob.glob(os.path.join(ROOT, 'viewer', 'src', '**', '*.js'), recursive=True):
        s = open(p, encoding='utf-8').read()
        src_keys.update(re.findall(r"\bt\(['\"]([a-zA-Z0-9_]+)['\"]", s))
    # also dynamic keys in shell.js
    src_keys.update(['adv_condition__ex_Battle', 'adv_condition__ex_Section',
                     'adv_condition__achieved', 'adv_condition__not_achieved'])
    orig_txt_path = ensure_orig('ui/text.json')
    txt = json.load(open(orig_txt_path, encoding='utf-8'))
    sub = {k: txt[k] for k in sorted(src_keys) if k in txt}
    # Also include battle voice labels used in openPicture
    for k, v in txt.items():
        if k.startswith('card_grow_battle_voice_label_'):
            sub[k] = v
    tr = translate_dict_batched(client, sub, 'ui_text.json', 'Game UI menu labels, settings, flowchart, gallery buttons')
    txt.update(tr)
    write_json(os.path.join(PUBLIC, 'ui', 'text.json'), txt, indent=None)
    print(f'Updated ui/text.json ({len(tr)} keys)')

    # 2. Translate viewer/src/shell/characters.js (snapshot original first)
    orig_ch = os.path.join(ORIG, 'characters.js')
    if not os.path.exists(orig_ch):
        os.makedirs(ORIG, exist_ok=True)
        shutil.copy2(CHARA_JS, orig_ch)
    js_text = open(orig_ch, encoding='utf-8').read()
    strings = {}
    idx = 0
    for m in re.finditer(r"(name|outfit|quote|greetLines|tapLines):\s*(\[[^\]]+\]|'[^']+')", js_text):
        field, val = m.group(1), m.group(2)
        if val.startswith('['):
            for s in re.findall(r"'([^']*)'", val):
                if JP_RE.search(s):
                    strings[f'{idx}:{s}'] = s
                    idx += 1
        else:
            s = val[1:-1]
            if JP_RE.search(s):
                strings[f'{idx}:{s}'] = s
                idx += 1
    unique_jp = {s: s for s in dict.fromkeys(strings.values())}
    tr_ch = translate_dict_batched(
        client, unique_jp, 'characters_js.json',
        'Home screen character names, outfit names, signature quotes, greetings, and tap reaction lines for Re:Zero characters'
    )
    speakers = client.glossary['speakers']

    def repl_str(m):
        raw = m.group(1)
        en = speakers.get(raw) or tr_ch.get(raw)
        if not en:
            return m.group(0)
        esc_en = en.replace('\\', '\\\\').replace("'", "\\'")
        return f"'{esc_en}'"

    # Replace single-quoted Japanese literals inside CHARACTERS array (preserve comments/ids/motions)
    out_js = re.sub(r"'([^'\n]*[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF][^'\n]*)'", repl_str, js_text)
    # Also update initial: '<JP>' to match first ASCII letter of translated name on each entry
    out_js = re.sub(
        r"(name:\s*'([^']+)'\s*,\s*outfit:[^,]+,\s*initial:\s*)'[^']+'",
        lambda m: f"{m.group(1)}'{m.group(2)[0].upper()}'",
        out_js,
    )
    with open(CHARA_JS, 'w', encoding='utf-8') as f:
        f.write(out_js)
    print(f'Updated characters.js ({len(tr_ch)} unique strings)')


def cmd_meta(client):
    # 1. index.json
    orig_idx = ensure_orig('data/index.json')
    index = json.load(open(orig_idx, encoding='utf-8'))
    to_tr = {}
    for ch in index:
        if ch.get('id') == 99:
            continue
        for fld in ('name', 'title'):
            if JP_RE.search(ch.get(fld, '')):
                to_tr[f"ch:{ch['id']}:{fld}"] = ch[fld]
        for s in ch['sections']:
            for fld in ('name', 'summary'):
                if JP_RE.search(s.get(fld, '')):
                    to_tr[f"s:{s['id']}:{fld}"] = s[fld]
            for sc in s.get('scenes', []):
                if JP_RE.search(sc.get('name', '')):
                    to_tr[f"sc:{s['id']}:{sc['num']}"] = sc['name']
    tr_idx = translate_dict_batched(client, to_tr, 'meta_index.json',
                                    'Re:Zero chapter titles, episode names (第N話 -> Episode N), section summaries, and scene titles. Keep [♪] suffix if present.')
    for ch in index:
        if ch.get('id') == 99:
            continue
        for fld in ('name', 'title'):
            ch[fld] = tr_idx.get(f"ch:{ch['id']}:{fld}", ch.get(fld, ''))
        for s in ch['sections']:
            for fld in ('name', 'summary'):
                s[fld] = tr_idx.get(f"s:{s['id']}:{fld}", s.get(fld, ''))
            for sc in s.get('scenes', []):
                sc['name'] = tr_idx.get(f"sc:{s['id']}:{sc['num']}", sc.get('name', ''))
    write_json(os.path.join(PUBLIC, 'data', 'index.json'), index, indent=1)
    print(f'Updated data/index.json ({len(tr_idx)} strings)')

    # 2. progression.json (preserve k.name_ja for c.key matching!)
    orig_prog = ensure_orig('data/progression.json')
    prog = json.load(open(orig_prog, encoding='utf-8'))
    p_tr = {}
    for sid, sec in prog.get('sections', {}).items():
        for i, c in enumerate(sec.get('all', [])):
            if JP_RE.search(c.get('text', '')):
                p_tr[f"sec:{sid}:all:{i}"] = c['text']
        for i, c in enumerate(sec.get('challenges', [])):
            if JP_RE.search(c.get('text', '')):
                p_tr[f"sec:{sid}:ch:{i}"] = c['text']
    for kid, k in prog.get('keys', {}).items():
        for fld in ('name', 'how'):
            if JP_RE.search(k.get(fld, '')):
                p_tr[f"key:{kid}:{fld}"] = k[fld]
    for cid, ch in prog.get('chapters', {}).items():
        for i, c in enumerate(ch.get('all', [])):
            if JP_RE.search(c.get('text', '')):
                p_tr[f"ch:{cid}:all:{i}"] = c['text']
        if ch.get('shortcut') and JP_RE.search(ch['shortcut'].get('name', '')):
            p_tr[f"ch:{cid}:sc"] = ch['shortcut']['name']
    tr_p = translate_dict_batched(client, p_tr, 'meta_progression.json',
                                  'Unlock condition descriptions, challenge names, and story key names/descriptions')
    for sid, sec in prog.get('sections', {}).items():
        for i, c in enumerate(sec.get('all', [])):
            c['text'] = tr_p.get(f"sec:{sid}:all:{i}", c.get('text', ''))
        for i, c in enumerate(sec.get('challenges', [])):
            c['text'] = tr_p.get(f"sec:{sid}:ch:{i}", c.get('text', ''))
    for kid, k in prog.get('keys', {}).items():
        if 'name' in k and 'name_ja' not in k:
            k['name_ja'] = k['name']
        for fld in ('name', 'how'):
            k[fld] = tr_p.get(f"key:{kid}:{fld}", k.get(fld, ''))
    for cid, ch in prog.get('chapters', {}).items():
        for i, c in enumerate(ch.get('all', [])):
            c['text'] = tr_p.get(f"ch:{cid}:all:{i}", c.get('text', ''))
        if ch.get('shortcut'):
            ch['shortcut']['name'] = tr_p.get(f"ch:{cid}:sc", ch['shortcut'].get('name', ''))
    write_json(os.path.join(PUBLIC, 'data', 'progression.json'), prog, indent=1)
    print(f'Updated data/progression.json ({len(tr_p)} strings)')

    # 3. gallery.json + card_voices.json
    orig_gal = ensure_orig('data/gallery.json')
    gal = json.load(open(orig_gal, encoding='utf-8'))
    g_tr = {}
    for ch in gal.get('characters', []):
        if JP_RE.search(ch.get('name', '')):
            g_tr[f"ch:{ch['id']}"] = ch['name']
        for card in ch.get('cards', []):
            if JP_RE.search(card.get('name', '')):
                g_tr[f"card:{card['id']}"] = card['name']
    tr_g = translate_dict_batched(client, g_tr, 'meta_gallery.json', 'Character names and 【Title】 Character card titles in gallery')
    for ch in gal.get('characters', []):
        ch['name'] = client.glossary['speakers'].get(ch['name']) or tr_g.get(f"ch:{ch['id']}", ch['name'])
        for card in ch.get('cards', []):
            card['name'] = tr_g.get(f"card:{card['id']}", card['name'])
    write_json(os.path.join(PUBLIC, 'data', 'gallery.json'), gal, indent=1)

    orig_cv = ensure_orig('data/card_voices.json')
    cv = json.load(open(orig_cv, encoding='utf-8'))
    cv_labels = {x['n']: x['n'] for v in cv.values() for x in v.get('list', []) if JP_RE.search(x.get('n', ''))}
    tr_cv = translate_dict_batched(client, cv_labels, 'meta_card_voices.json', 'Short UI labels for character card voice lines (e.g. Level Up, Evolution, Home, Battle, Idle)')
    for v in cv.values():
        for x in v.get('list', []):
            x['n'] = tr_cv.get(x['n'], x['n'])
    write_json(os.path.join(PUBLIC, 'data', 'card_voices.json'), cv, indent=1)
    print(f'Updated gallery.json & card_voices.json')


def normalize_section_out(out, req_ids):
    if isinstance(out, dict) and not any(k in req_ids for k in out) and len(out) == 1:
        v = next(iter(out.values()))
        if isinstance(v, (dict, list)):
            out = v
    if isinstance(out, list):
        mapped = {}
        for x in out:
            if isinstance(x, dict) and 'id' in x:
                mapped[str(x['id'])] = x
        out = mapped
    if not isinstance(out, dict):
        return {}
    clean_out = {}
    for k, v in out.items():
        sk = str(k)
        if isinstance(v, str):
            clean_out[sk] = {'text': v}
        elif isinstance(v, dict):
            clean_out[sk] = v
    return clean_out


def clean_en_text(s, allow_color=True):
    s = s.replace('\u3000', ' ').replace('〜', '~').replace('……', '...').replace('――', '—').replace('・', ' ')
    s = re.sub(r'Na[ツッ]uki\s*', 'Natsuki ', s)
    s = re.sub(r'(?<=[A-Za-z0-9.,!?\'"—~-])ー+|ー+(?=[A-Za-z0-9.,!?\'"—~-])', '—', s)
    s = s.replace('ー', '—').replace('。', '.').replace('「', '"').replace('」', '"')
    s = s.replace('！', '!').replace('？', '?').replace('（', '(').replace('）', ')')
    s = re.sub(r'^<\w+>\s*:\s*', '', s.strip())
    s = re.sub(r'[っッ]+(?=[!?—.,\s]|$)|(?<=[—\-])[っッ]+', '', s)
    if not allow_color:
        s = re.sub(r'</?color[^>]*>', '', s)
    return re.sub(r' +', ' ', s).strip()


def valid_en(s):
    if not isinstance(s, str) or not s.strip() or JP_RE.search(s):
        return False
    if '{"text"' in s or '"branches"' in s or '(color=' in s:
        return False
    return True


def translate_section_file(client, fname, unknown_speakers, chunk_size=70):
    rel = f'data/scenario/{fname}'
    orig_path = ensure_orig(rel)
    lines = json.load(open(orig_path, encoding='utf-8'))
    cache_path = os.path.join(CACHE, 'scenario', fname)
    cached = json.load(open(cache_path, encoding='utf-8')) if os.path.exists(cache_path) else {}

    spk_map = client.glossary['speakers']
    orig_by_id = {str(x['scenario_id']): x for x in lines}
    items = []
    for x in lines:
        sid = str(x['scenario_id'])
        txt = x.get('msg_text', '')
        spk = x.get('msg_character', '')
        branches = []
        for bi, b in enumerate(x.get('branch_list', [])):
            q, qs = b.get('msg_quote', ''), b.get('msg_quote_subject', '')
            if (q and JP_RE.search(q)) or (qs and JP_RE.search(qs)):
                branches.append({'i': bi, 'subject': qs, 'quote': q})
        need_txt = bool(txt and JP_RE.search(txt))
        need_spk = bool(spk and spk not in spk_map and JP_RE.search(spk))
        if need_txt or need_spk or branches:
            items.append({'id': sid, 'spk': spk, 'spk_en': spk_map.get(spk, ''), 'text': txt, 'branches': branches,
                          'need_spk': need_spk})

    def needs_item(it):
        c = cached.get(it['id'])
        if not isinstance(c, dict):
            return True
        if it['text'] and JP_RE.search(it['text']) and not valid_en(clean_en_text(c.get('text', ''), allow_color=True)):
            return True
        if it['need_spk'] and not valid_en(c.get('speaker_en', '')):
            return True
        return False

    # Translate dialogue lines in sequential chunks with 5 lines of read-only context
    for i in range(0, len(items), chunk_size):
        chunk = items[i:i + chunk_size]
        pending = [it for it in chunk if needs_item(it)]
        if not pending:
            continue
        ctx = items[max(0, i - 5):i]
        ctx_block = [{'speaker': c['spk_en'] or c['spk'], 'ja': c['text'], 'en': cached.get(c['id'], {}).get('text', '')}
                     for c in ctx]
        for sub_round in range(3):
            pending = [it for it in chunk if needs_item(it)]
            if not pending:
                break
            req_items = []
            blob_parts = [c['text'] for c in ctx]
            has_spk = False
            for it in pending:
                entry = {'id': it['id'], 's': it['spk_en'] or it['spk'], 't': it['text']}
                blob_parts.append(it['text'])
                if it['need_spk']:
                    entry['translate_speaker'] = it['spk']
                    has_spk = True
                req_items.append(entry)
            blob = '\n'.join(blob_parts)
            extra_terms = {k: v for k, v in client.glossary['terms'].items() if k not in CORE_TERMS and k in blob}
            term_line = f'Extra glossary for this scene: {json.dumps(extra_terms, ensure_ascii=False)}\n' if extra_terms else ''
            fmt_hint = (
                'Return ONLY a JSON object keyed by each string `id`. '
                + ('For plain items return `"<id>": "<english text>"`; if `translate_speaker` is given return `{"text": "...", "speaker_en": "..."}`.\n'
                   if has_spk else 'Return `{"<id>": "<english text>"}`.\n')
            )
            prompt = (
                f'File: {fname}\n{term_line}'
                + (f'Context (already translated, do NOT output): {json.dumps(ctx_block, ensure_ascii=False)}\n' if ctx_block else '')
                + fmt_hint
                + json.dumps({'items': req_items}, ensure_ascii=False)
            )
            t0 = time.monotonic()
            raw_out, used_model = client.call_json(prompt)
            dt = time.monotonic() - t0
            out = normalize_section_out(raw_out, {it['id'] for it in req_items})
            saved = 0
            for it in req_items:
                res = out.get(it['id'])
                if isinstance(res, dict):
                    allow_c = '<color=' in orig_by_id.get(it['id'], {}).get('msg_text', '')
                    if isinstance(res.get('text'), str):
                        cleaned = clean_en_text(res['text'], allow_color=allow_c)
                        if valid_en(cleaned):
                            res['text'] = cleaned
                        else:
                            res.pop('text', None)
                    if isinstance(res.get('speaker_en'), str) and not valid_en(res['speaker_en']):
                        res.pop('speaker_en', None)
                    if res.get('text') or res.get('speaker_en'):
                        prev = cached.get(it['id'], {})
                        if prev.get('text') and not valid_en(clean_en_text(prev['text'], allow_color=True)):
                            prev.pop('text', None)
                        prev.update({k: v for k, v in res.items() if v})
                        cached[it['id']] = prev
                        saved += 1
            write_json(cache_path, cached)
            lpm = (saved / dt * 60.0) if dt > 0 else 0.0
            print(f'  {fname}: {min(i + chunk_size, len(items))}/{len(items)} (+{saved}/{len(req_items)}) in {dt:.1f}s ({lpm:.0f} lines/min) via {used_model}', flush=True)

    # Translate any choice options & replies via flat key->value dictionary (100% reliable)
    br_map = {}
    for it in items:
        c = cached.get(it['id'], {})
        by_i = {b['i']: b for b in (c.get('branches') or []) if isinstance(b, dict) and 'i' in b}
        for b in it['branches']:
            rb = by_i.get(b['i'], {})
            if b['subject'] and not valid_en(clean_en_text(rb.get('subject', ''), allow_color=False)):
                br_map[f"{it['id']}:b{b['i']}:subject"] = b['subject']
            if b['quote'] and not valid_en(clean_en_text(rb.get('quote', ''), allow_color=False)):
                br_map[f"{it['id']}:b{b['i']}:quote"] = b['quote']
    if br_map:
        tr_br = translate_dict_batched(
            client, br_map, os.path.join('scenario', fname.replace('.json', '.branches.json')),
            f'Re:Zero choice button labels (subject) and Subaru reply lines (quote) for {fname}', batch_size=25
        )
        for k, val in tr_br.items():
            sid, bi_s, fld = k.split(':')
            bi = int(bi_s[1:])
            c = cached.setdefault(sid, {})
            brs = c.setdefault('branches', [])
            entry = next((r for r in brs if isinstance(r, dict) and r.get('i') == bi), None)
            if not entry:
                entry = {'i': bi}
                brs.append(entry)
            cleaned = clean_en_text(val, allow_color=False)
            if valid_en(cleaned):
                entry[fld] = cleaned
        write_json(cache_path, cached)

    # Apply cached translations + glossary speakers (preserve existing PUBLIC aliases across calls)
    orig_speakers_p = ensure_orig('data/speakers.json')
    pub_speakers_p = os.path.join(PUBLIC, 'data', 'speakers.json')
    orig_speakers = json.load(open(pub_speakers_p if os.path.exists(pub_speakers_p) else orig_speakers_p, encoding='utf-8'))
    spk_updated = False
    for jp_s, mod in list(orig_speakers.items()):
        en_s = spk_map.get(jp_s)
        if en_s and en_s not in orig_speakers:
            orig_speakers[en_s] = mod
            spk_updated = True
    for x in lines:
        sid = str(x['scenario_id'])
        res = cached.get(sid, {})
        orig_spk = x.get('msg_character', '')
        if orig_spk in SECTION_END_SPEAKERS:
            x['msg_character'] = ''
        elif orig_spk:
            en_spk = spk_map.get(orig_spk) or res.get('speaker_en') or unknown_speakers.get(orig_spk) or orig_spk
            if orig_spk in orig_speakers and en_spk not in orig_speakers:
                orig_speakers[en_spk] = orig_speakers[orig_spk]
                spk_updated = True
            x['msg_character'] = en_spk
        if isinstance(res.get('text'), str) and res['text'].strip():
            allow_c = '<color=' in orig_by_id.get(sid, {}).get('msg_text', '')
            cleaned = clean_en_text(res['text'], allow_color=allow_c)
            if valid_en(cleaned):
                x['msg_text'] = cleaned
        if res.get('branches'):
            by_i = {b['i']: b for b in res['branches'] if isinstance(b, dict) and 'i' in b}
            for bi, b in enumerate(x.get('branch_list', [])):
                rb = by_i.get(bi)
                if not rb:
                    continue
                if b.get('msg_quote_subject') and JP_RE.search(b['msg_quote_subject']) and isinstance(rb.get('subject'), str):
                    cleaned = clean_en_text(rb['subject'], allow_color=False)
                    if valid_en(cleaned):
                        b['msg_quote_subject'] = cleaned
                if b.get('msg_quote') and JP_RE.search(b['msg_quote']) and isinstance(rb.get('quote'), str):
                    cleaned = clean_en_text(rb['quote'], allow_color=False)
                    if valid_en(cleaned):
                        b['msg_quote'] = cleaned

    if spk_updated:
        write_json(os.path.join(PUBLIC, 'data', 'speakers.json'), orig_speakers, indent=1)
    write_json(os.path.join(PUBLIC, rel), lines, indent=2)

    # Translate .videos.json sidecar if present
    vname = fname.replace('.json', '.videos.json')
    vrel = f'data/scenario/{vname}'
    if os.path.exists(os.path.join(PUBLIC, vrel)):
        orig_v = ensure_orig(vrel)
        vdata = json.load(open(orig_v, encoding='utf-8'))
        # Handle list of clips or dict
        v_tr_in = {}
        if isinstance(vdata, list):
            for ci, clip in enumerate(vdata):
                if not isinstance(clip, dict):
                    continue
                for si, cmd in enumerate(clip.get('command_list', [])):
                    for fld in ('speaker', 'serif'):
                        val = cmd.get(fld, '')
                        if isinstance(val, str) and JP_RE.search(val):
                            v_tr_in[f'{ci}:{si}:{fld}'] = val
                for si, sub in enumerate(clip.get('subs', [])):
                    if JP_RE.search(sub.get('text', '')):
                        v_tr_in[f'{ci}:{si}'] = sub['text']
                if JP_RE.search(clip.get('text', '')):
                    v_tr_in[f'line:{ci}'] = clip['text']
        if v_tr_in:
            tr_v = translate_dict_batched(client, v_tr_in, os.path.join('scenario', vname), f'Anime cutscene subtitles for {fname}')
            for ci, clip in enumerate(vdata):
                if not isinstance(clip, dict):
                    continue
                for si, cmd in enumerate(clip.get('command_list', [])):
                    for fld in ('speaker', 'serif'):
                        k = f'{ci}:{si}:{fld}'
                        if k in tr_v:
                            cmd[fld] = spk_map.get(cmd[fld], tr_v[k]) if fld == 'speaker' else tr_v[k]
                for si, sub in enumerate(clip.get('subs', [])):
                    sub['text'] = tr_v.get(f'{ci}:{si}', sub.get('text', ''))
                if f'line:{ci}' in tr_v:
                    clip['text'] = tr_v[f'line:{ci}']
        write_json(os.path.join(PUBLIC, vrel), vdata, indent=2)


def cmd_sections(client, args):
    index = json.load(open(ensure_orig('data/index.json'), encoding='utf-8'))
    targets = []
    ch_filter = {int(c) for c in args.chapters.split(',')} if args.chapters else None
    sec_filter = set(args.sections.split(',')) if args.sections else None
    for ch in index:
        if ch['id'] == 99:
            continue
        if ch_filter is not None and ch['id'] not in ch_filter:
            continue
        for s in ch['sections']:
            fname = s['file']
            if sec_filter is not None and fname not in sec_filter and fname[:-5] not in sec_filter:
                continue
            if os.path.exists(os.path.join(PUBLIC, 'data', 'scenario', fname)):
                targets.append(fname)
    print(f'Queued {len(targets)} scenario files (model={client.model}, rpm={args.rpm})')
    unknown_speakers = {}
    for idx, fname in enumerate(targets, 1):
        print(f'[{idx}/{len(targets)}] {fname}', flush=True)
        translate_section_file(client, fname, unknown_speakers, chunk_size=args.chunk_size)
    print(f'Done. Total API requests this run: {client.requests}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('mode', choices=['ui', 'meta', 'sections'])
    ap.add_argument('--backend', choices=['gemini', 'ollama'], default='gemini')
    ap.add_argument('--model', default=None)
    ap.add_argument('--rpm', type=float, default=8.0)
    ap.add_argument('--chunk-size', type=int, default=0)
    ap.add_argument('--max-requests', type=int, default=0)
    ap.add_argument('--chapters', help='Comma-separated chapter IDs, e.g. 0,1')
    ap.add_argument('--sections', help='Comma-separated filenames or stems, e.g. ch000_s10,ch001_s1001')
    ap.add_argument('--all', action='store_true')
    args = ap.parse_args()
    if args.mode == 'sections' and not (args.chapters or args.sections or args.all):
        ap.error('Specify --chapters, --sections, or --all')
    if args.backend == 'ollama':
        model = args.model or 'qwen2.5:7b'
        if not args.chunk_size:
            args.chunk_size = 25
        client = OllamaClient(model=model, max_requests=args.max_requests)
    else:
        model = args.model or DEFAULT_MODEL
        if not args.chunk_size:
            args.chunk_size = 70
        client = GeminiClient(load_key(), model=model, rpm=args.rpm, max_requests=args.max_requests)
    if args.mode == 'ui':
        cmd_ui(client)
    elif args.mode == 'meta':
        cmd_meta(client)
    elif args.mode == 'sections':
        cmd_sections(client, args)


if __name__ == '__main__':
    main()
