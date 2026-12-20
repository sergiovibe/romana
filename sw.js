// Створено tools/build_sw.py. Не редагувати вручну.
const VERSION = 'romana-cc0a10828972';
const FILES = ["content/grammar/01-citire.json", "content/grammar/02-pronume.json", "content/grammar/03-a-fi.json", "content/grammar/04-intrebari.json", "content/grammar/05-nationalitati.json", "content/grammar/06-negatie.json", "content/grammar/07-numere.json", "content/grammar/08-a-avea.json", "content/grammar/09-gen.json", "content/grammar/10-plural.json", "content/grammar/11-un-o-niste.json", "content/grammar/12-articol-hotarat.json", "content/grammar/13-articol-prepozitie.json", "content/grammar/14-prepozitii.json", "content/grammar/15-timp.json", "content/grammar/16-ora.json", "content/numere.json", "content/oral/dialog.json", "content/oral/monolog.json", "content/oral/rescue.json", "content/order.json", "content/plan.json", "content/rules.json", "content/sentences.json", "content/templates.json", "content/topics.json", "content/units.json", "css/app.css", "data/pron.json", "data/vocab/adjective.json", "data/vocab/adverbe.json", "data/vocab/conjunctii.json", "data/vocab/expresii.json", "data/vocab/intrebari.json", "data/vocab/numerale.json", "data/vocab/prepozitii.json", "data/vocab/pronume.json", "data/vocab/substantive.json", "data/vocab/tari.json", "data/vocab/verbe.json", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/icon.svg", "index.html", "js/check.js", "js/data.js", "js/exercise.js", "js/forms.js", "js/main.js", "js/pages/exam.js", "js/pages/grammar.js", "js/pages/home.js", "js/pages/oral.js", "js/pages/progress.js", "js/pages/sentences.js", "js/pages/train.js", "js/pages/words.js", "js/speech.js", "js/srs.js", "js/store.js", "js/theme.js", "js/ui.js", "manifest.webmanifest"];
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
