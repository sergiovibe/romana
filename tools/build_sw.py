"""Створює sw.js: список усіх файлів сайту й номер версії з їхнього вмісту. Запускати перед кожним commit."""
import glob, hashlib, json, os, sys
sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PAT = ['index.html', 'manifest.webmanifest', 'css/*.css', 'js/*.js', 'js/pages/*.js', 'icons/*', 'content/**/*.json', 'data/pron.json', 'data/vocab/*.json']
files = sorted({os.path.relpath(f, ROOT).replace('\\', '/') for p in PAT for f in glob.glob(os.path.join(ROOT, p), recursive=True) if os.path.isfile(f)})
h = hashlib.sha256()
for f in files:
    h.update(f.encode() + open(os.path.join(ROOT, f), 'rb').read().replace(b'\r\n', b'\n'))
SW = '''// Створено tools/build_sw.py. Не редагувати вручну.
const VERSION = '%s';
const FILES = %s;
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(['./', ...FILES].map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('romana-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(VERSION).then(c => c.match(key, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
'''
with open(os.path.join(ROOT, 'sw.js'), 'w', encoding='utf-8', newline='\n') as o:
    o.write(SW % ('romana-' + h.hexdigest()[:12], json.dumps(files, ensure_ascii=False)))
print('sw.js:', len(files), 'файлів', h.hexdigest()[:12])
