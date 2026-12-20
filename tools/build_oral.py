"""data/src/dialog.txt → content/oral/dialog.json і data/src/monolog.txt → content/oral/monolog.json

dialog.txt:
  # id | Назва теми (як у plan.json)
  ? id-запитання | Румунською? | українською
  - Відповідь румунською. | українською           (2–3, від простої до довшої)
  = Заготовка з ___

monolog.txt:
  # id | Назва румунською | українською
  ## Вступ
  Речення румунською. | українською | опорні слова
"""
import json, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def rows(name):
    for no, line in enumerate(open(os.path.join(ROOT, 'data', 'src', name), encoding='utf-8'), 1):
        line = line.strip()
        if line and not line.startswith('//'):
            yield f'{name}:{no}', line


def cells(where, line, n):
    p = [x.strip() for x in line.split(' | ')]
    if len(p) != n or not all(p):
        sys.exit(f'{where}: треба {n} частини\n  {line}')
    return p


def save(name, key, data):
    with open(os.path.join(ROOT, 'content', 'oral', name), 'w', encoding='utf-8', newline='\n') as f:
        f.write('{"%s":[\n' % key + ',\n'.join(json.dumps(d, ensure_ascii=False, separators=(',', ':')) for d in data) + '\n]}\n')


blocks = []
for w, s in rows('dialog.txt'):
    if s.startswith('# '):
        i, t = cells(w, s[2:], 2)
        blocks.append({'id': i, 'title': t, 'qs': []})
    elif s.startswith('? '):
        i, ro, ua = cells(w, s[2:], 3)
        blocks[-1]['qs'].append({'id': i, 'ro': ro, 'ua': ua, 'a': []})
    elif s.startswith('- '):
        ro, ua = cells(w, s[2:], 2)
        blocks[-1]['qs'][-1]['a'].append({'ro': ro, 'ua': ua})
    elif s.startswith('= '):
        blocks[-1]['qs'][-1]['t'] = s[2:].strip()
    else:
        sys.exit(f'{w}: невідомий рядок\n  {s}')
save('dialog.json', 'blocks', blocks)

topics = []
for w, s in rows('monolog.txt'):
    if s.startswith('## '):
        topics[-1]['parts'].append({'h': s[3:].strip(), 's': []})
    elif s.startswith('# '):
        i, t, ua = cells(w, s[2:], 3)
        topics.append({'id': i, 'title': t, 'ua': ua, 'parts': []})
    else:
        ro, ua, k = cells(w, s, 3)
        topics[-1]['parts'][-1]['s'].append({'ro': ro, 'ua': ua, 'k': k})
save('monolog.json', 'topics', topics)
# план дня веде одразу на свою тему: dq — діалог, mq — монолог
path = os.path.join(ROOT, 'content', 'plan.json')
dq, mq = {b['title']: b['id'] for b in blocks}, {t['title']: t['id'] for t in topics}
out = []
for line in open(path, encoding='utf-8').read().split('\n'):
    body = line.rstrip(',')
    if body.startswith('{"d":') and '"dialog"' in body:
        d = json.loads(body)
        for k, src, ids in (('dq', 'dialog', dq), ('mq', 'monolog', mq)):
            d.pop(k, None)
            if d[src] in ids:
                d[k] = ids[d[src]]
            elif not d[src].startswith('усі'):
                sys.exit(f"plan.json {d['d']}: нема теми «{d[src]}»")
        line = json.dumps(d, ensure_ascii=False) + (',' if line.endswith(',') else '')
    out.append(line)
with open(path, 'w', encoding='utf-8', newline='\n') as f:
    f.write('\n'.join(out))
print(f'Усне: тем діалогу {len(blocks)}, запитань {sum(len(b["qs"]) for b in blocks)}, монологів {len(topics)}')
