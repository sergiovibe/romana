"""Швидкий пошук у словнику: python tools/w.py слово слово… — рід, множина, переклад, вимова."""
import glob, json, os, sys
sys.stdout.reconfigure(encoding='utf-8')
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'vocab', '*.json')
A = [r for f in glob.glob(R) for r in json.load(open(f, encoding='utf-8'))]
for w in sys.argv[1:]:
    hit = [r for r in A if w.lower() in [r['ro'].lower(), r.get('inf')]] or [r for r in A if w.lower() in json.dumps({k: v for k, v in r.items() if k not in ('ua', 'id')}, ensure_ascii=False).lower()][:3]
    print(w, '→', '; '.join(f"{r['ro']} {r.get('g', '')} {r.get('pl', '')} «{r['ua']}» [{r['pr']}] {r.get('prpl', '')}" for r in hit) or 'НЕМА')
