"""Збирає content/grammar/NN-*.json із data/src/grammar/NN-*.txt і оновлює поле file у content/topics.json.

Формат тексту:
  title / lead          рядки «ключ: значення» на початку
  == what | compare | formula | steps | examples | mistakes | remember | ex
  звичайний рядок       абзац (у steps і remember — пункт)
  - рядок               пункт списку
  ^ Підпис              заголовок таблиці, що йде далі
  | а | б | в           рядок таблиці, перший — шапка
  = а + б               формула з плиток
  приклад:              Румунською. | Українською.
  помилка:              неправильно | правильно | чому
Вправи (перший варіант правильний; «-» означає «нема»):
  c | правило | запитання | переклад | вар / вар / вар | чому
  i | правило | речення з ___ | переклад | відповідь / відповідь | чому
  t | правило | завдання | ліво = право ; ліво = право | чому
  o | правило | українською | Румунською. / Інакше. | зайве, зайве | чому
  r | правило | українською | Румунською. / Інакше. | чому
"""
import glob, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SEC = ('what', 'compare', 'formula', 'steps', 'examples', 'mistakes', 'remember', 'ex')
errors = []


def split(s): return [x.strip() for x in re.split(r'\s\|\s', s)]
def alts(s): return [x.strip() for x in re.split(r'\s/\s', s)]
def none(s): return None if s == '-' else s


def exercise(line, where):
    p = split(line)
    need = {'c': 6, 'i': 6, 't': 5, 'o': 6, 'r': 5}.get(p[0])
    if len(p) != need:
        errors.append(f'{where}: полів {len(p)}, треба {need}: {line[:70]}')
        return None
    k, rule, why = p[0], p[1], p[-1]
    if k == 'c':
        x = {'t': 'choice', 'q': p[2], 'ua': none(p[3]), 'opts': alts(p[4]), 'a': 0}
    elif k == 'i':
        x = {'t': 'input', 'q': p[2], 'ua': none(p[3]), 'a': alts(p[4])}
    elif k == 't':
        x = {'t': 'table', 'q': p[2], 'rows': [[y.strip() for y in r.split(' = ')] for r in p[3].split(' ; ')]}
    elif k == 'o':
        x = {'t': 'order', 'ua': p[2], 'ro': alts(p[3]), 'extra': [] if p[4] == '-' else [y.strip() for y in p[4].split(',')]}
    else:
        x = {'t': 'tr', 'ua': p[2], 'ro': alts(p[3])}
    return {a: b for a, b in {**x, 'why': why, 'rule': rule}.items() if b is not None}


def parse(path):
    d, sec, cap, where = {}, None, None, os.path.basename(path)
    d['n'] = int(where[:2])
    for no, line in enumerate(open(path, encoding='utf-8').read().splitlines(), 1):
        line = line.strip()
        if not line or line.startswith('//'):
            continue
        if line.startswith('== '):
            sec = line[3:].strip()
            if sec not in SEC:
                errors.append(f'{where}:{no}: невідомий розділ {sec}')
            d[sec] = []
            continue
        if sec is None:
            k, _, v = line.partition(':')
            d[k.strip()] = v.strip()
            continue
        out = d[sec]
        if sec == 'ex':
            e = exercise(line, f'{where}:{no}')
            if e:
                out.append(e)
        elif sec == 'examples':
            p = split(line)
            if len(p) != 2: errors.append(f'{where}:{no}: приклад без перекладу')
            else: out.append({'ro': p[0], 'ua': p[1]})
        elif sec == 'mistakes':
            p = split(line)
            if len(p) != 3: errors.append(f'{where}:{no}: помилка має три частини')
            else: out.append({'bad': p[0], 'good': p[1], 'why': p[2]})
        elif line.startswith('^ '):
            cap = line[2:]
        elif line.startswith('|'):
            row = [c.strip() for c in re.split(r'(?:^|\s)\|(?=\s|$)', line)][1:]
            last = out[-1] if out else None
            if cap is None and isinstance(last, dict) and 'table' in last:
                row += [''] * (len(last['table']['head']) - len(row))
                if len(row) != len(last['table']['head']):
                    errors.append(f'{where}:{no}: комірок {len(row)}, у шапці {len(last["table"]["head"])}')
                last['table']['rows'].append(row)
            else:
                t = {'cap': cap} if cap else {}
                out.append({'table': {**t, 'head': row, 'rows': []}})
                cap = None
        elif line.startswith('= '):
            out.append({'f': [x.strip() for x in line[2:].split(' + ')]})
        elif line.startswith('- ') and sec not in ('steps', 'remember'):
            if out and isinstance(out[-1], dict) and 'ul' in out[-1]:
                out[-1]['ul'].append(line[2:])
            else:
                out.append({'ul': [line[2:]]})
        else:
            out.append(re.sub(r'^- ', '', line))
    return d


def build():
    files = {}
    for path in sorted(glob.glob(os.path.join(ROOT, 'data', 'src', 'grammar', '*.txt'))):
        name = os.path.basename(path)[:-4]
        d = parse(path)
        files[d['n']] = name
        with open(os.path.join(ROOT, 'content', 'grammar', name + '.json'), 'w', encoding='utf-8', newline='\n') as o:
            json.dump(d, o, ensure_ascii=False, indent=1)
            o.write('\n')
    tp = os.path.join(ROOT, 'content', 'topics.json')
    t = json.load(open(tp, encoding='utf-8'))
    for g in t['groups']:
        for x in g['topics']:
            if x['n'] in files: x['file'] = files[x['n']]
    with open(tp, 'w', encoding='utf-8', newline='\n') as o:
        o.write('{"groups": [\n' + ',\n'.join(
            json.dumps({k: v for k, v in g.items() if k != 'topics'}, ensure_ascii=False)[:-1] + ', "topics": [\n  ' + ',\n  '.join(json.dumps(x, ensure_ascii=False) for x in g['topics']) + ']}'
            for g in t['groups']) + '\n]}\n')
    return files


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    f = build()
    print('Тем зібрано:', len(f))
    print('\n'.join('  ! ' + e for e in errors))
    sys.exit(1 if errors else 0)
