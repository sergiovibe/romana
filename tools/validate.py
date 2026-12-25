"""Перевірка всіх даних сайту перед публікацією. Код виходу 1, якщо є хоч одна помилка.

python tools/validate.py
"""
import datetime as dt, glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_content import walk, CYR

sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
errors = []


def err(*a): errors.append(' '.join(map(str, a)))


def need(cond, *a):
    if not cond:
        err(*a)


def load(path):
    try:
        return json.load(open(os.path.join(ROOT, path), encoding='utf-8'))
    except Exception as e:
        err(path, 'не читається:', e)
        return None


# ---------- словник ----------
FORMS = {'substantive': ('g', 'sgd', 'prd'), 'verbe': ('inf', 'gr', 'prez', 'prprez', 'conj', 'prconj', 'part', 'prpart'), 'adjective': ('forme', 'prf')}
NOPL = ('pl', 'sgd', 'pld', 'prpl', 'prd', 'prpd')
ids, total = set(), 0
for f in sorted(glob.glob(os.path.join(ROOT, 'data', 'vocab', '*.json'))):
    name = os.path.basename(f)[:-5]
    seen = set()
    for r in load(f'data/vocab/{name}.json') or []:
        total += 1
        w = f"{name}: {r.get('ro')}"
        for k in ('id', 'ro', 'ua', 'pr'):
            need(r.get(k), w, 'порожнє поле', k)
        need(r.get('src') or r.get('extra'), w, 'нема джерела і позначки «додатково»')
        need(r['id'] not in ids, w, 'повтор id', r['id'])
        ids.add(r['id'])
        key = (r['ro'].lower(), r.get('g'), r['ua'])
        need(key not in seen, w, 'дублікат')
        seen.add(key)
        need(not re.search('[ыэъёЫЭЪЁ]', r['ua'] + r['pr']), w, 'російські літери')
        need(CYR.search(r['ua']), w, 'переклад без української')
        for k in FORMS.get(name, ()):
            need(r.get(k) or k in NOPL, w, 'нема', k)
        if name == 'substantive':
            need(r['g'] in ('m', 'f', 'n'), w, 'рід:', r['g'])
            need(not r.get('pl') or r['pl'] == r['ro'] or (r.get('prpl') and r.get('pld')), w, 'множина неповна')
        if name == 'verbe':
            need(len(r['prez']) == 6 and len(r['prprez']) == 6, w, 'не 6 форм')
        if name == 'adjective':
            need(len(r['forme']) == 4 and all(r['forme']) and len(r['prf']) == 4, w, 'не 4 форми')

# ---------- зміст ----------
rules, topics, sents = load('content/rules.json') or {}, load('content/topics.json'), load('content/sentences.json') or []
tp = {t['n']: t for g in topics['groups'] for t in g['topics']}
need(sorted(tp) == list(range(1, 57)), 'topics.json: має бути 56 тем')
for k, r in rules.items():
    need(r.get('t') and r.get('x'), 'rules:', k, 'порожнє')
    need(r.get('n') is None or r['n'] in tp, 'rules:', k, 'нема теми', r.get('n'))

KEYS = ('title', 'lead', 'what', 'compare', 'formula', 'steps', 'examples', 'mistakes', 'remember', 'ex')
for n, t in tp.items():
    if 'file' not in t:
        continue
    path = f"content/grammar/{t['file']}.json"
    x = load(path)
    if not x:
        continue
    need(x['n'] == n, path, 'номер теми не збігається')
    for k in KEYS:
        need(x.get(k), path, 'порожній розділ', k)
    need(8 <= len(x['examples']) <= 10, path, 'прикладів', len(x['examples']), '(треба 8–10)')
    need(10 <= len(x['ex']) <= 20, path, 'вправ', len(x['ex']), '(треба 10–20)')
    for e in x['examples']:
        need(e.get('ro') and e.get('ua'), path, 'приклад без перекладу', e)
    for m in x['mistakes']:
        need(m.get('bad') and m.get('good') and m.get('why') and m['bad'] != m['good'], path, 'помилка неповна', m)
    for i, e in enumerate(x['ex'], 1):
        w = f'{path} вправа {i}:'
        need(e.get('why'), w, 'нема пояснення')
        need(e.get('rule') in rules, w, 'нема правила', e.get('rule'))
        need('q' not in e or isinstance(e['q'], str), w, 'q не рядок')
        t_ = e.get('t')
        if t_ == 'choice':
            need(len(e['opts']) >= 3 and len(set(e['opts'])) == len(e['opts']) and 0 <= e['a'] < len(e['opts']), w, 'варіанти')
        elif t_ == 'input':
            need(e.get('a') and '___' in e['q'], w, 'відповідь або пропуск')
        elif t_ in ('order', 'tr'):
            need(e.get('ro') and e.get('ua'), w, 'нема зразка')
        elif t_ == 'table':
            need(e.get('rows') and all(len(r) == 2 and all(r) for r in e['rows']), w, 'рядки таблиці')
        else:
            err(w, 'невідомий тип', t_)

sid = set()
for s in sents:
    w = 'sentences: ' + s.get('id', '?')
    need(s['id'] not in sid, w, 'повтор id')
    sid.add(s['id'])
    need(s.get('n') in tp and s.get('ua') and s.get('ro'), w, 'неповне')
    g = s.get('gap')
    if g:
        need(any(re.search(rf"(^|\W){re.escape(g['w'])}($|\W)", r) for r in s['ro']), w, 'слова gap нема у зразку:', g['w'])
        need(g['w'] not in g['opts'] and len(g['opts']) >= 2 and g.get('why') and g.get('rule') in rules, w, 'gap неповний')
    if s.get('neg'):
        need(re.search(r'(^|\s)(nu|n-)', s['neg']['ro'][0], re.I), w, 'заперечення: перший зразок без nu')
    if s.get('q'):
        need(all(r.endswith('?') for r in s['q']['ro']), w, 'питання без «?»')
    for e in s.get('ext', []):
        need(e.get('ask') and e.get('ua') and e.get('ro'), w, 'продовження неповне')

for t in load('content/templates.json') or []:
    for k in ('x', 'y'):
        need(('{%s}' % k in t['t']) == ('{%s}' % k in t['ua']) == bool(t.get(k)), 'templates:', t['id'], 'місце', k)

qs = set()
for b in (load('content/oral/dialog.json') or {'blocks': []})['blocks']:
    for q in b['qs']:
        need(q['id'] not in qs, 'dialog: повтор', q['id'])
        qs.add(q['id'])
        need(len(q['a']) >= 1 and all(a.get('ro') and a.get('ua') for a in q['a']) and q.get('t'), 'dialog:', q['id'], 'неповне')
for t in (load('content/oral/monolog.json') or {'topics': []})['topics']:
    n = sum(len(p['s']) for p in t['parts'])
    need(12 <= n <= 15, 'monolog:', t['id'], 'речень', n, '(треба 12–15)')
    need(all(s.get('ro') and s.get('ua') and s.get('k') for p in t['parts'] for s in p['s']), 'monolog:', t['id'], 'неповне речення')

vid = {r['id']: r for f in os.listdir(os.path.join(ROOT, 'data', 'vocab')) for r in load('data/vocab/' + f)}


def forms(r):
    """Усі форми слова: у прикладі має бути хоч одна з них, а не лише синонім."""
    out = {x for k in ('ro', 'inf', 'conj', 'part', 'pl', 'sgd', 'pld', 'limba', 'm', 'f') for x in re.split(r' / | … ', r.get(k) or '')}
    return {x.lower().strip(' !?.…') for x in out | set(r.get('prez') or []) | set(r.get('forme') or []) if x} - {''}


for k, v in (load('content/examples.json') or {}).items():
    need(k in vid, 'examples: нема слова', k)
    for ro_ in (p[0].lower() for p in v if k in vid):
        need(any(re.search(rf'(?<!\w){re.escape(x)}(?!\w)', ro_) for x in forms(vid[k])), 'examples:', k, 'нема самого слова в реченні', ro_)
    need(1 <= len(v) <= 2 and all(len(p) == 2 and all(p) for p in v), 'examples: неповне', k)

plan = load('content/plan.json')
days = [dt.date.fromisoformat(d['d']) for d in plan['days']]
need(days == [dt.date(2026, 12, 20) + dt.timedelta(i) for i in range(29)], 'plan: дні не підряд 20.12–17.01')
need(sorted(sum([d['topics'] + d.get('opt', []) for d in plan['days']], [])) == list(range(1, 57)), 'plan: не всі 56 тем по одному разу')

# ---------- кожне румунське слово має вимову, тобто є у словнику ----------
pron, words = load('data/pron.json') or {}, {}
for f in glob.glob(os.path.join(ROOT, 'content', '**', '*.json'), recursive=True):
    name = os.path.relpath(f, ROOT).replace('\\', '/')
    raw = open(f, encoding='utf-8').read()
    need(not re.search('[şţŞŢ]', raw), name, 'седиль ş/ţ замість ș/ț')
    need(not re.search('[ыэъёЫЭЪЁ]', raw), name, 'російські літери')
    walk(json.loads(raw), '', False, words, name)
for w, e in sorted(words.items()):
    need(w in pron or not e['strict'], e['where'], 'слова нема у словнику або pron.json застарів:', w)
for f in glob.glob(os.path.join(ROOT, 'data', 'vocab', '*.json')):
    need(not re.search('[şţŞŢ]', open(f, encoding='utf-8').read()), f, 'седиль ş/ţ')

print(f'Слів у словнику: {total}. Готових тем: {sum("file" in t for t in tp.values())}. Речень: {len(sents)}. Запитань: {len(qs)}.')
print('ПОМИЛКИ:', len(errors))
for e in errors:
    print('  !', e)
sys.exit(1 if errors else 0)
