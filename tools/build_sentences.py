"""data/src/sentences.txt → content/sentences.json

Формат (порожній рядок між реченнями):
  s31 | тема | українською | Румунською. / Інакше. | зайва плитка, зайва
  gap | слово / хибне / хибне | правило | чому
  neg | українською | Румунською. / Інакше.
  q   | українською | Румунською? / Інакше?
  +   | Де? | українською | Румунською. / Інакше.
  tiles | слова для плиток, якщо не збігаються з першим зразком
"""
import json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC, OUT = os.path.join(ROOT, 'data', 'src', 'sentences.txt'), os.path.join(ROOT, 'content', 'sentences.json')
alts = lambda s: [x.strip() for x in s.split(' / ')]

out = []
for no, line in enumerate(open(SRC, encoding='utf-8'), 1):
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    p = [x.strip() for x in line.split(' | ')]
    try:
        k = p[0]
        if re.fullmatch(r's\d+', k):
            s = {'id': k, 'n': int(p[1]), 'ua': p[2], 'ro': alts(p[3])}
            if len(p) > 4:
                s['extra'] = [x.strip() for x in p[4].split(',')]
            out.append(s)
        elif k == 'gap':
            w, *o = alts(p[1])
            s['gap'] = {'w': w, 'opts': o, 'why': p[3], 'rule': p[2]}
        elif k in ('neg', 'q'):
            s[k] = {'ua': p[1], 'ro': alts(p[2])}
        elif k == '+':
            s.setdefault('ext', []).append({'ask': p[1], 'ua': p[2], 'ro': alts(p[3])})
        elif k == 'tiles':
            s['tiles'] = p[1]
        else:
            raise ValueError('невідомий рядок')
    except Exception as e:
        sys.exit(f'sentences.txt:{no}: {e}\n  {line}')
with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write('[\n' + ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in out) + '\n]\n')
print('Речень зібрано:', len(out))
