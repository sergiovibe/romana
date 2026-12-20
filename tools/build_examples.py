"""content/examples.json: до двох прикладів речень на слово зі словника.

Джерела: приклади з content/ і data/src/examples.txt (Рум. | укр).
Третій стовпчик (необов'язковий) прямо називає слова, до яких належить речення: Рум. | укр | în, la
Рядок «! слово | уривок» забороняє речення з цим уривком для слова (інше значення). Замість слова можна дати id.
Слово з кількома значеннями отримує речення, лише якщо переклад речення містить корінь перекладу слова.
python tools/build_examples.py [--miss]   показати слова без прикладу
"""
import collections, glob, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
TOK = re.compile('[A-Za-zăâîșțĂÂÎȘȚ]+')
CYR = re.compile("[а-яіїєґ’']+", re.I)
pairs, tags, block, tagged, NAT = {}, collections.defaultdict(list), collections.defaultdict(list), set(), {}


def J(p):
    return json.load(open(os.path.join(ROOT, p), encoding='utf-8'))


def plain(s):
    s = re.sub(r'\{[mfn]\|([^{}]*)\}', r'\1', s)
    return re.sub(r'\b[mfn]:(?=[a-zăâîșț])', '', s.replace('*', '').replace('_', '')).strip()


def add(ro, ua, pri):
    ro, ua = plain(ro), plain(ua)
    n = len(TOK.findall(ro))
    if not (2 <= n <= 14) or '{nume}' in ro or '{varsta' in ro or '{oras}' in ro or '…' in ro or '/' in ro or '→' in ro:
        return
    if not re.search(r'[.!?]["”]?$', ro) or ' = ' in ro or CYR.search(ro):
        return
    pairs.setdefault(ro, (ua, pri, n))


def walk(o):
    if isinstance(o, dict):
        if isinstance(o.get('ro'), str) and isinstance(o.get('ua'), str) and 'id' not in o:
            add(o['ro'], o['ua'], 1)
        for k, v in o.items():
            if k != 'bad':
                walk(v)
    elif isinstance(o, list):
        for v in o:
            walk(v)


path = os.path.join(ROOT, 'data', 'src', 'examples.txt')
if os.path.exists(path):
    for no, line in enumerate(open(path, encoding='utf-8'), 1):
        line = line.strip()
        if line[:2] == '! ':
            w, part = line[2:].split(' | ')
            block[w.lower()].append(part)
        elif line and line[0] != '#':
            p = line.split(' | ')
            if len(p) not in (2, 3):
                sys.exit(f'examples.txt:{no}: треба «Рум. | укр | слова»\n  {line}')
            add(p[0], p[1], 0)
            for w in p[2].split(',') if len(p) == 3 else []:
                tags[w.strip().lower()].append(plain(p[0]))
for s in J('content/sentences.json'):
    if isinstance(s.get('ro'), str) and s.get('ua'):
        add(s['ro'], s['ua'], 1)
    elif isinstance(s.get('ro'), list) and s.get('ua'):
        add(s['ro'][0], s['ua'], 1)
for f in sorted(glob.glob(os.path.join(ROOT, 'content', 'grammar', '*.json'))) + [os.path.join(ROOT, 'content', 'oral', x) for x in ('dialog.json', 'monolog.json', 'rescue.json')]:
    walk(J(os.path.relpath(f, ROOT)))

# національності: «Він марокканець» / «Вона марокканка»
for r in J('data/vocab/tari.json'):
    for k, ro, ua in (('m', 'El este %s.', 'Він '), ('f', 'Ea este %s.', 'Вона ')):
        if r.get(k):
            NAT[r[k].lower()] = (ro % r[k], ua)

V = {os.path.basename(f)[:-5]: json.load(open(f, encoding='utf-8')) for f in sorted(glob.glob(os.path.join(ROOT, 'data', 'vocab', '*.json')))}
norm = lambda s: ' '.join(t.lower() for t in TOK.findall(s))
both = lambda s: re.sub(r'\{([^{}|]*)\|([^{}]*)\}', r'\1 \2', s)


def forms(pos, r):
    if pos == 'substantive':
        fs = [r['ro'], r.get('pl'), r.get('sgd'), r.get('pld')]
    elif pos == 'verbe':
        fs = [r['inf'] if 'inf' in r else r['ro'], *r['prez'], r.get('conj'), r.get('part')]
    elif pos == 'adjective':
        fs = r['forme']
    elif pos == 'tari':
        fs = [r['ro'], r.get('m'), r.get('f'), r.get('limba')]
    else:
        fs = [r['ro']]
    return {norm(re.sub(r'^a (se |-?și )?', '', f) if pos == 'verbe' else f) for f in fs if f} - {''}


owner = collections.defaultdict(set)
entries = []
for pos, rows in V.items():
    for r in rows:
        fs = forms(pos, r)
        entries.append((pos, r, fs))
        for f in fs:
            owner[f].add(r['id'])


def stems(ua):
    out = set()
    for w in CYR.findall(re.sub(r'\(.*?\)', '', ua).lower()):
        if len(w) > 2:
            out.add(w[:max(3, min(5, len(w) - 2))])
    return out


index = collections.defaultdict(set)
sents = []
for ro, (ua, pri, n) in pairs.items():
    i = len(sents)
    t = f' {norm(both(ro))} '
    sents.append((ro, ua, pri, n, t, CYR.findall(ua.lower())))
    for w in set(t.split()):
        index[w].add(i)
number = {x[0]: i for i, x in enumerate(sents)}
used = collections.Counter()
out, miss = {}, []
for pos, r, fs in entries:
    st, good, keys = stems(r['ua']), [], (r['ro'].lower(), r['id'].lower())
    no = [x for k in keys for x in block.get(k, [])]
    for f in fs:
        w = f.split()
        cand = set.intersection(*(index.get(x, set()) for x in w))
        for i in cand:
            ro, ua, pri, n, t, uw = sents[i]
            if f' {f} ' not in t or any(x in ro for x in no):
                continue
            same = any(x.startswith(s) for x in uw for s in st)
            if same or (len(owner[f]) == 1 and len(f) > 2):
                good.append((not same, pri, used[i], abs(n - 5), i))
    for k in keys:
        for t in tags.get(k, []):
            tagged.add(k)
            good.append((False, -1, 0, 0, number[t]))
    good.sort()
    ids = list(dict.fromkeys(g[-1] for g in good))[:2]
    for i in ids:
        used[i] += 1
    if not ids and pos == 'substantive' and r['ro'].lower() in NAT and ' ' not in r['ua'].split(',')[0]:
        ro, ua = NAT[r['ro'].lower()]
        out[r['id']] = [[ro, ua + r['ua'].split(',')[0].strip() + '.']]
    elif ids:
        out[r['id']] = [[sents[i][0], sents[i][1]] for i in ids]
    else:
        miss.append((pos, r))
with open(os.path.join(ROOT, 'content', 'examples.json'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('{\n' + ',\n'.join(json.dumps(k, ensure_ascii=False) + ':' + json.dumps(v, ensure_ascii=False, separators=(',', ':')) for k, v in out.items()) + '\n}\n')
if set(tags) - tagged:
    sys.exit('examples.txt: нема у словнику слів із третього стовпчика: ' + ', '.join(sorted(set(tags) - tagged)))
print(f'Приклади: речень {len(sents)}, слів із прикладом {len(out)} з {len(entries)}')
if '--miss' in sys.argv:
    for pos, r in miss:
        s = r['src'][0] if r['src'] else {'b': 'x', 'u': 0, 'p': 0}
        print(pos[:4], s['b'], s['u'], r['ro'], '«' + r['ua'] + '»')
