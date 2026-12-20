"""Збирає data/pron.json (вимова кожного румунського слова з content/) і звіряє слова зі словником.

python tools/build_content.py
Потребує data/raw, тому запускається лише на комп'ютері автора, після build_vocab.py.
"""
import glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_vocab as bv, ro

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CYR = re.compile('[а-яіїєґ]', re.I)
TOK = re.compile('[A-Za-zăâîșțĂÂÎȘȚ]+')
SKIP = {'id', 'rule', 'file', 'to', 'd', 'c1', 'c2', 'kind'}
TYPES = {'choice', 'input', 'order', 'tr', 'table'}
LOOSE = {'bad', 'opts', 'extra'}          # тут бувають навмисні помилки


def expand(s):
    """{a|b} -> a b; {nume} -> нічого"""
    s = re.sub(r'\{([^{}|]*)\|([^{}]*)\}', r'\1 \2', s)
    return re.sub(r'\{\w+\}', ' ', s)


def romanian(s):
    s = re.sub(r'\{[mfn]\|([^{}]*)\}', r'\1', s)
    s = expand(s)
    parts = re.findall(r'\*(?!\*)([^*]+)\*(?!\*)', s.replace('**', '')) if CYR.search(s) or '*' in s else [s]
    for p in parts:
        yield re.sub(r'\b[mfn]:', '', p).replace('_', '')


def walk(o, key, loose, out, where):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in SKIP or (k == 't' and v in TYPES):
                continue
            walk(v, k, loose or k in LOOSE, out, where)
    elif isinstance(o, list):
        for v in o:
            walk(v, key, loose, out, where)
    elif isinstance(o, str):
        for p in romanian(o):
            for t in TOK.findall(re.sub(r'(^|[\s,/(])-[a-zăâîșț]+|(^|[\s,/(])[a-zăâîșț]+-(?=$|[\s,])', ' ', p)):
                w = t.lower()
                if len(w) == 1 and w not in 'aeom':
                    continue
                e = out.setdefault(w, {'strict': False, 'where': where})
                if not loose:
                    e['strict'] = True


def forms():
    f = set()
    for file in glob.glob(os.path.join(ROOT, 'data', 'vocab', '*.json')):
        for r in json.load(open(file, encoding='utf-8')):
            for v in r.values():
                for s in (v if isinstance(v, list) else [v]):
                    if isinstance(s, str) and not CYR.search(s):
                        f.update(t.lower() for t in TOK.findall(s))
    return f


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    bv.build()
    bv.NOSTRESS.clear()
    words = {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'content', '**', '*.json'), recursive=True)):
        name = os.path.relpath(f, ROOT)
        walk(json.load(open(f, encoding='utf-8')), '', False, words, name)
    known = forms() | set(bv.EXTRA) | set(ro.OVERRIDE)
    out, missing = {}, []
    for w in sorted(words):
        if w not in known:
            if words[w]['strict']:
                missing.append(f"{w} ({words[w]['where']})")
            continue
        out[w] = bv.phrase_pron(w, words[w]['where'])
    with open(os.path.join(ROOT, 'data', 'pron.json'), 'w', encoding='utf-8') as o:
        json.dump(out, o, ensure_ascii=False, indent=0, separators=(',', ':'))
    print('Слів у pron.json:', len(out))
    print('Нема у словнику й у pron.txt:', len(missing)); print('\n'.join(missing))
    ns = [w for w in bv.NOSTRESS if w in out]
    print('Без відомого наголосу:', len(ns), ' '.join(ns))
    sys.exit(1 if missing or ns else 0)
