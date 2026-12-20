"""Сторінки К1 з data/raw: python tools/page.py 42 44 60"""
import glob, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'raw', 'carte1_text', '*.txt')
t = ''.join(open(f, encoding='utf-8').read() + '\n' for f in sorted(glob.glob(R)))
P = dict(re.findall(r'=== p(\d+)\n(.*?)(?==== p\d+\n|\Z)', t, re.S))
for p in sys.argv[1:]:
    print('### p', p); print(re.sub(r'\n+', '\n', P.get(p, 'нема'))[:2600])
