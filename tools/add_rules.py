"""Додає правила помилок у content/rules.json. Рядки зі стандартного вводу: id | тема | назва | пояснення"""
import json, os, sys
sys.stdin.reconfigure(encoding='utf-8')
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'content', 'rules.json')
R = json.load(open(P, encoding='utf-8'))
for line in sys.stdin:
    if line.strip():
        i, n, t, x = [p.strip() for p in line.split(' | ')]
        R[i] = {'t': t, 'x': x, 'n': int(n)}
with open(P, 'w', encoding='utf-8', newline='\n') as o:
    o.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in R.items()) + '\n}\n')
print(len(R))
