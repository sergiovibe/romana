"""Збирає data/vocab/*.json з data/src/*.txt і перевіряє дані.

python tools/build_vocab.py            збирання + перевірка
python tools/build_vocab.py --check    лише перевірка (код виходу 1, якщо є помилки)
"""
import glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
import ro

sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
SRC, VOC, RAW = (os.path.join(ROOT, d) for d in ('src', 'vocab', 'raw'))
UNITS = {
    'c1': [(1, 11), (2, 19), (3, 27), (4, 33), (5, 41), (6, 51), (7, 59), (8, 69), (9, 79), (10, 93), (11, 105),
           (12, 119), (13, 127), (14, 139), (15, 151), (16, 161), (17, 171), (18, 183), (19, 197)],
    'c2': [(1, 15), (2, 19), (3, 25), (4, 29), (5, 37), (6, 43), (7, 47), (8, 55), (9, 65), (10, 73), (11, 83),
           (12, 91), (13, 101), (14, 111), (15, 121), (16, 135), (17, 151), (18, 167), (19, 179), (20, 185),
           (21, 199), (22, 211), (23, 227)]}
errors, warns = [], []


def err(*a): errors.append(' '.join(map(str, a)))
def warn(*a): warns.append(' '.join(map(str, a)))


def unit(book, page):
    u = 0
    for n, p in UNITS[book]:
        if page >= p:
            u = n
    return u


def plain(s):
    """прибрати позначки: повертає текст, індекс наголосу"""
    cap = s.startswith('^')
    s = s.lstrip('^')
    w, si, k = ro.split_stress(s)
    return (w[0].upper() + w[1:] if cap else w), si, k


# ---------- читання ----------
def read_rows():
    rows = []
    for f in sorted(glob.glob(os.path.join(SRC, 'c[12]_u*.txt')) + glob.glob(os.path.join(SRC, 'c2_words*.txt')) +
                    glob.glob(os.path.join(SRC, 'extra*.txt'))):
        book = None
        for n, line in enumerate(open(f, encoding='utf-8'), 1):
            line = line.rstrip('\n').strip()
            if not line or line[0] == '#':
                continue
            if line[0] == '@':
                book = line[1:].strip()
                continue
            p = [x.strip() for x in line.split('|')]
            rows.append((book, os.path.basename(f), n, p))
    return rows


def read_pages():
    """лема -> {сторінки} з конспекту другої книги"""
    out, pages = {}, []
    d = json.load(open(os.path.join(RAW, 'carte2_01.json'), encoding='utf-8'))
    pages += d['pages']
    for f in sorted(glob.glob(os.path.join(SRC, 'c2_pages_*.txt'))):
        batch, cur = [], None
        for line in open(f, encoding='utf-8'):
            line = line.rstrip('\n')
            if line.startswith('P '):
                _, pg, ph, ch, kind = line.split()
                cur = {'page': int(pg), 'photo': int(ph), 'chapter': ch,
                       'kind': 'теорія' if kind == 't' else 'вправи', 'topics': [], 'lemmas': []}
                batch.append(cur)
            elif line.startswith('T'):
                cur['topics'] = [x.strip() for x in line[1:].split(';') if x.strip()]
            elif line.startswith('L'):
                cur['lemmas'] = [x.strip() for x in line[1:].split(',') if x.strip()]
        nn = re.search(r'(\d+)\.txt$', f).group(1)
        with open(os.path.join(RAW, f'carte2_{nn}.json'), 'w', encoding='utf-8') as o:
            json.dump({'book': 'c2', 'photos': f"{batch[0]['photo']}-{batch[-1]['photo']}", 'pages': batch}, o,
                      ensure_ascii=False, indent=1)
        pages += batch
    for pg in pages:
        for l in pg.get('lemmas', []):
            k = re.sub(r'\s*\(.*?\)', '', l).strip().lower().rstrip('!?')
            out.setdefault(k, set()).add(pg['page'])
    return out, pages


# ---------- збирання ----------
KEY = {}          # (файл, ключ) -> запис
FILES = {k: [] for k in ('substantive', 'verbe', 'adjective', 'pronume', 'numerale', 'prepozitii', 'adverbe',
                         'conjunctii', 'intrebari', 'expresii', 'tari')}
TFILE = {'n': 'substantive', 'v': 'verbe', 'a': 'adjective', 'p': 'pronume', 'm': 'numerale', 'r': 'prepozitii',
         'd': 'adverbe', 'c': 'conjunctii', 'q': 'intrebari', 'f': 'expresii', 't': 'tari'}


def add(file, e, book, page, where):
    key = (file, e['ro'].lower(), e.get('g') if file == 'substantive' else None)
    src = {'b': book, 'u': unit(book, page), 'p': page} if book in UNITS else None
    if key in KEY:
        o = KEY[key]
        if src and src not in o['src']:
            o['src'].append(src)
        if e['ua'] != o['ua']:
            have = [x.strip() for x in re.split('[;,]', o['ua'])]
            new = [x.strip() for x in re.split('[;,]', e['ua'])]
            add_ = [x for x in new if x not in have]
            if file == 'pronume' and not set(have) & set(new):
                e['src'] = [src] if src else []
                e['_w'] = where
                e['_n'] = 2
                FILES[file].append(e)
                return e
            if add_ and len(new) > len(have) and all(h in new for h in have):
                o['ua'] = e['ua']
            elif add_:
                DUP.append((where, e['ro'], o['ua'], e['ua']))
        for k in ('pl', 'sgd', 'pld', 'prez', 'conj', 'part', 'forme'):
            if k in e and e[k] != o.get(k):
                if o.get(k) is None:
                    o[k] = e[k]
                elif e[k] is not None:
                    err(where, 'розбіжність', e['ro'], k, o[k], '≠', e[k])
        return o
    e['src'] = [src] if src else []
    if not src:
        e['extra'] = True
    e['_w'] = where
    KEY[key] = e
    FILES[file].append(e)
    return e


DUP = []
STRESS = {}


def learn(w, si):
    if w and si is not None:
        STRESS.setdefault(w.lower(), si)


def need_stress(w, si, k, where):
    nn = ro.nuclei(w, si)
    if k > 1 and '-' not in w and ' ' not in w:
        err(where, 'кілька наголосів:', w)
    if k == 0 and len(nn) > 1:
        err(where, 'нема наголосу:', w)
    if si is None and nn:
        return nn[0]
    return si


def noun(p, book, where):
    ro_, g, pl, ua, page = p[1], p[2], p[3], p[4], int(p[5])
    if g not in 'mfn' or len(g) != 1:
        err(where, 'рід?', p)
    w, si, k = plain(ro_)
    words = re.split(r'[ ]', w)
    proper = ro_.startswith('^')
    si = need_stress(w, si, k, where)
    e = {'ro': w, 'g': g, 'pl': None if pl == '-' else pl.lower() if not proper else pl, 'ua': ua}
    plw, psi = None, None
    if pl != '-':
        plw, psi, pk = plain(pl)
        if not pk:
            psi = ro.stress_like(w.lower(), si, plw)
        e['pl'] = plw
    d, dp = ro.definite(w, si, g, plw)
    if len(p) > 6 and p[6]:
        d = None if p[6] == '-' else p[6].lower() if not proper else p[6]
    if len(p) > 7 and p[7]:
        dp = None if p[7] == '-' else p[7]
    if proper and w.endswith('a'):
        d = w
    e['sgd'], e['pld'] = d, dp
    e['pr'] = ro.pron([(w, si)])
    if plw:
        e['prpl'] = ro.pron([(plw, psi)])
    if d:
        e['prd'] = ro.pron([(d, si)])
    if dp:
        e['prpd'] = ro.pron([(dp, psi)])
    if proper:
        e['proper'] = True
    for a, b in ((w, si), (plw, psi), (d, si), (dp, psi)):
        learn(a, b)
    return add('substantive', e, book, page, where)


def verb(p, book, where):
    inf, grp = p[1], p[2]
    m = re.match(r'a (se |-și )?(.+)$', inf) or re.match(r'a(-și )(.+)$', inf)
    if not m:
        err(where, 'дієслово без a:', inf)
        return
    refl = (m.group(1) or '').strip()
    w, si, k = plain(m.group(2))
    si = need_stress(w, si, k, where)
    if len(p) == 6:
        part, ua, page = p[3], p[4], p[5]
        forms, conj = ro.conj_regular(w, grp)
        g = grp.split('-')[0]
        fs = [ro.split_stress(f)[:2] for f in forms]
        cj = ro.split_stress(conj)[:2]
    elif len(p) == 8:
        forms, conj, part, ua, page = p[3].split(','), p[4], p[5], p[6], p[7]
        g = grp
        if len(forms) != 6:
            err(where, 'не 6 форм', p)
            return
        fs, cj = ro.stress_paradigm(g, forms, conj)
    else:
        err(where, 'к-сть полів', p)
        return
    pw = part
    psi = ro.last_nucleus(pw)
    head = ('a se ' if refl == 'se' else 'a-și ' if refl == '-și' else 'a ') + w
    e = {'ro': head, 'inf': w, 'gr': {'neregulat': 'neregulat', 'неправильне': 'neregulat'}.get(g, g), 'tip': grp if '-' in grp else '', 'ua': ua,
         'prez': [f[0] if f else None for f in fs], 'conj': cj[0], 'part': pw,
         'pr': ('а ' if refl != '-și' else 'а-шь ') + ('се ' if refl == 'se' else '') + ro.pron([(w, si)]),
         'prprez': [ro.pron([f]) if f else None for f in fs], 'prconj': ro.pron([cj]), 'prpart': ro.pron([(pw, psi)])}
    if refl:
        e['refl'] = 'ac' if refl == 'se' else 'dat'
    learn(w, si); learn(pw, psi); learn(*cj)
    for f in fs:
        if f:
            learn(*f)
    return add('verbe', e, book, int(page), where)


def adj(p, book, where):
    if len(p) != 7:
        err(where, 'к-сть полів', p)
        return
    w, si, k = plain(p[1])
    si = need_stress(w, si, k, where)
    forms, sis = [w], [si]
    for x in p[2:5]:
        a, s, kk = plain(x)
        forms.append(a)
        sis.append(s if kk else ro.stress_like(w, si, a))
    for a, b in zip(forms, sis):
        learn(a, b)
    e = {'ro': w, 'forme': forms, 'tip': len(set(forms)), 'ua': p[5], 'pr': ro.pron([(w, si)]),
         'prf': [ro.pron([(a, b)]) for a, b in zip(forms, sis)]}
    return add('adjective', e, book, int(p[6]), where)


def country(p, book, where):
    """t|^Country|переклад|m,m.pl|f,f.pl|language|переклад осіб|page"""
    _, c, ua, m, f, lang, uap, page = p
    w, si, k = plain(c)
    si = need_stress(w, si, k, where)
    mm, mp = m.split(',')
    ff, fp = f.split(',')
    um, uf = [x.strip() for x in uap.split('/')]
    e = {'ro': w, 'ua': ua, 'pr': ro.pron([(w, si)]), 'limba': lang, 'm': plain(mm)[0], 'f': plain(ff)[0]}
    learn(w, si)
    add('tari', e, book, int(page), where)
    noun(['n', mm, 'm', mp, um, page], book, where)
    noun(['n', ff, 'f', fp, uf, page], book, where)


def simple(t, p, book, where):
    if len(p) != 4:
        err(where, 'к-сть полів', p)
        return
    raw, ua, page = p[1], p[2], int(p[3])
    if t == 'f':
        e = {'ro': raw, 'ua': ua}
    else:
        toks, text, keep = [], [], []
        for tok in re.findall(r"[^\s\-–…]+|[\-–…]", raw):
            if not re.match(r"[A-Za-zăâîșțĂÂÎȘȚ^]", tok):
                toks.append((tok, None, tok))
                continue
            w, si, k = plain(tok)
            if k > 1:
                err(where, 'кілька наголосів:', tok)
            toks.append((w, si, None))
        txt = ro.split_stress(raw.replace('^', ''))[0]
        e = {'ro': txt, 'ua': ua, '_t': toks}
        for w, si, o in toks:
            if o is None and si is not None:
                learn(w, si)
    return add(TFILE[t], e, book, page, where)


EXTRA = {}


def phrase_pron(text, where):
    out = []
    for tok in re.findall(r"[A-Za-zăâîșțĂÂÎȘȚ]+|[^A-Za-zăâîșțĂÂÎȘȚ]+", text):
        if not re.match(r"[A-Za-zăâîșțĂÂÎȘȚ]", tok):
            out.append(tok)
            continue
        w = tok.lower()
        if w in ro.OVERRIDE:
            out.append(ro.OVERRIDE[w])
            continue
        si = EXTRA.get(w, STRESS.get(w))
        if si is None and len(ro.nuclei(w)) > 1:
            NOSTRESS.setdefault(w, where)
            si = ro.last_nucleus(w)
        out.append(ro.pron_word(w, si))
    return ''.join(out).replace('а-ші ', 'а-шь ')


NOSTRESS = {}
# леми другої книги, що у словнику стоять під іншою основною формою
ALIAS = {'dintr-o': 'dintr-un / dintr-o', 'dintr-un': 'dintr-un / dintr-o', 'într-o': 'într-un / într-o',
         'într-un': 'într-un / într-o', 'fumat': 'a fuma', 'primit': 'a primi', 'pixuri': 'pix'}


def load_overrides():
    f = os.path.join(SRC, 'pron.txt')
    if not os.path.exists(f):
        return
    for line in open(f, encoding='utf-8'):
        line = line.strip()
        if not line or line[0] == '#':
            continue
        a, _, b = line.partition('=')
        a, b = a.strip(), b.strip()
        if a.endswith('~'):
            ro.STEM[a[:-1].lower()] = b
        elif b:
            ro.OVERRIDE[a.lower()] = b
        else:
            w, si, k = ro.split_stress(a)
            EXTRA[w] = si


def build():
    load_overrides()
    lem, pages = read_pages()
    for book, f, n, p in read_rows():
        where = f'{f}:{n}'
        if not p[-1].isdigit() and not (p[0] == 'n' and len(p) > 6 and p[5].isdigit()):
            err(where, 'сторінка?', p)
            continue
        try:
            t = p[0]
            if t == 'n': noun(p, book, where)
            elif t == 'v': verb(p, book, where)
            elif t == 'a': adj(p, book, where)
            elif t == 't': country(p, book, where)
            elif t in TFILE: simple(t, p, book, where)
            else: err(where, 'тип?', p)
        except Exception as ex:
            err(where, type(ex).__name__, ex, p)
    # вимова для простих слів і фраз (коли вже відомі всі наголоси)
    for file in ('pronume', 'numerale', 'prepozitii', 'adverbe', 'conjunctii', 'intrebari'):
        for e in FILES[file]:
            toks = e.pop('_t')
            for w, si, o in toks:
                if o is None and si is None and w.lower() not in STRESS and w.lower() not in EXTRA and w.lower() not in ro.OVERRIDE and len(ro.nuclei(w)) > 1:
                    err(e['_w'], 'нема наголосу:', w, 'у', e['ro'])
            own = {w.lower(): si for w, si, o in toks if o is None and si is not None}
            sv = dict(STRESS)
            STRESS.update(own)
            e['pr'] = phrase_pron(e['ro'], e['_w'])
            STRESS.clear(); STRESS.update(sv)
    for e in FILES['expresii']:
        e['pr'] = phrase_pron(e['ro'], e['_w'])
    # сторінки другої книги для слів, які вже є з першої
    idx = {}
    for file, es in FILES.items():
        for e in es:
            k = re.sub(r'\s*\(.*?\)', '', e['ro'].lower()).rstrip('!?.')
            idx.setdefault(k, []).append(e)
    lost = []
    for l, pgs in lem.items():
        hit = None
        for k in (ALIAS.get(l, l), l + ' de', l + ' la', re.sub('^a se |^a-și ', 'a ', l), re.sub('^a ', 'a se ', l), re.sub('^a ', 'a-și ', l), 'o ' + l, 'un ' + l):
            if k in idx:
                hit = idx[k]
                break
        if not hit:
            lost.append((min(pgs), l))
            continue
        for e in hit:
            for pg in sorted(pgs):
                s = {'b': 'c2', 'u': unit('c2', pg), 'p': pg}
                if s not in e['src']:
                    e['src'].append(s)
    for e in (x for es in FILES.values() for x in es):
        e['src'].sort(key=lambda s: (s['b'], s['p']))
    return lost, pages


# ---------- перевірка ----------
def validate():
    need = {'substantive': ('ro', 'g', 'ua', 'pr', 'src'), 'verbe': ('ro', 'gr', 'prez', 'conj', 'part', 'ua', 'pr'),
            'adjective': ('ro', 'forme', 'ua', 'pr')}
    seen = {}
    for file, es in FILES.items():
        for e in es:
            txt = json.dumps({k: v for k, v in e.items() if k != 'pr'}, ensure_ascii=False)
            if re.search('[şţŞŢ]', txt):
                err(e['ro'], 'седиль ş/ţ замість ș/ț')
            for k in need.get(file, ('ro', 'ua', 'pr')):
                if not e.get(k):
                    err(file, e['ro'], 'порожнє поле', k)
            if re.search('[ыэъё]', e['ua']):
                err(file, e['ro'], 'російські літери у перекладі:', e['ua'])
            if re.search('[a-zăâîșț]', re.sub(r'[A-Za-zăâîșț\-… ’\']+(?=[\s—(),;:.…]|$)', '', e['ua'])) and False:
                warn(file, e['ro'], 'латиниця у перекладі', e['ua'])
            if file == 'substantive':
                if e['g'] not in ('m', 'f', 'n'):
                    err(e['ro'], 'рід', e['g'])
                w, pl = e['ro'], e['pl']
                if pl and not e.get('proper'):
                    if e['g'] == 'm' and not pl.endswith('i') and pl not in ():
                        warn('мн. m не на -i:', w, pl)
                    if e['g'] == 'n' and not re.search('(uri|e|i|ă)$', pl):
                        warn('мн. n:', w, pl)
                    if e['g'] == 'f' and not re.search('(e|i|le|uri)$', pl):
                        warn('мн. f:', w, pl)
                if e['g'] == 'f' and not re.search('(ă|e|a|i)$', w) and not e.get('proper'):
                    warn('f з незвичним закінченням:', w)
            if file == 'verbe':
                g, w, f = e['gr'], e['inf'], e['prez']
                ok = {'I': w.endswith('a'), 'II': w.endswith('ea'), 'III': w.endswith('e'), 'IV': w.endswith(('i', 'î'))}.get(g, True)
                if not ok:
                    err('дієвідміна', e['ro'], g)
                for i, x in enumerate(f):
                    if not x: continue
                    if i == 1 and not x.endswith('i'): err(e['ro'], 'ти:', x)
                    if i == 3 and not x.endswith('m'): err(e['ro'], 'ми:', x)
                    if i == 4 and not x.endswith('ți'): err(e['ro'], 'ви:', x)
                if f[2] and f[5] and g == 'I' and f[2] != f[5] and w not in ('da', 'sta', 'lua'):
                    err(e['ro'], 'I дієвідм.: 3 ос. одн. ≠ мн.', f[2], f[5])
                if f[0] and f[5] and g in ('II', 'III') and f[0] != f[5] and w not in ('avea', 'vrea'):
                    err(e['ro'], '1 ос. ≠ 3 ос. мн.', f[0], f[5])
                if not re.search('(t|s)$', e['part']):
                    err(e['ro'], 'дієприкметник', e['part'])
            if file == 'adjective':
                a = e['forme']
                if len(a) != 4: err(e['ro'], 'форм ≠ 4')
                if a[2] and not a[2].endswith(('i', 'e')) and len(set(a)) > 1:
                    warn('прикм. m.pl:', a)


def save():
    os.makedirs(VOC, exist_ok=True)
    stat = {}
    for file, es in FILES.items():
        out = []
        for e in es:
            o = {k: v for k, v in e.items() if not k.startswith('_')}
            o['id'] = TID[file] + '-' + re.sub(r'[^a-z0-9ăâîșț]+', '-', o['ro'].lower()).strip('-') + (('-' + o['g']) if file == 'substantive' and (o['ro'], o['g']) in AMB else '') + ('-2' if e.get('_n') else '')
            out.append(o)
        out.sort(key=lambda o: (o['src'][0]['b'], o['src'][0]['p']) if o['src'] else ('z', 0))
        ids = [o['id'] for o in out]
        for i in set(x for x in ids if ids.count(x) > 1):
            err('однакові id', i)
        with open(os.path.join(VOC, file + '.json'), 'w', encoding='utf-8') as f:
            f.write('[\n' + ',\n'.join(json.dumps(o, ensure_ascii=False, separators=(',', ':')) for o in out) + '\n]\n')
        stat[file] = len(out)
    return stat


TID = {'substantive': 'n', 'verbe': 'v', 'adjective': 'a', 'pronume': 'p', 'numerale': 'm', 'prepozitii': 'r',
       'adverbe': 'd', 'conjunctii': 'c', 'intrebari': 'q', 'expresii': 'f', 'tari': 't'}
AMB = set()

if __name__ == '__main__':
    lost, pages = build()
    validate()
    cnt = {}
    for e in FILES['substantive']:
        cnt.setdefault(e['ro'], []).append(e['g'])
    for k, v in cnt.items():
        if len(v) > 1:
            for g in v: AMB.add((k, g))
    st = save() if '--check' not in sys.argv else {k: len(v) for k, v in FILES.items()}
    print('Слів:', sum(st.values()), st)
    print('Не знайдено лем книги 2:', len(lost), '; '.join(f'{l}:{p}' for p, l in sorted(lost)))
    print('Слова у фразах без відомого наголосу:', len(NOSTRESS), ' '.join(sorted(NOSTRESS)))
    print('Різні переклади:', len(DUP))
    for d in DUP: print('  ~', *d, sep=' | ')
    print('Попередження:', len(warns))
    for w in warns: print('  ?', w)
    print('ПОМИЛКИ:', len(errors))
    for e in errors: print('  !', e)
    sys.exit(1 if errors else 0)
