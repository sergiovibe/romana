import { h, fillEl, icon, toast } from './ui.js';
import { core } from './data.js';
import { S, save } from './store.js';
import { setMissing, stop } from './speech.js';
import { theme } from './theme.js';
import { home } from './pages/home.js';
import { list, topic } from './pages/grammar.js';
import { words } from './pages/words.js';
import { train } from './pages/train.js';
import { sentences } from './pages/sentences.js';
import { oral } from './pages/oral.js';
import { exam } from './pages/exam.js';
import { progress } from './pages/progress.js';
import { review } from './pages/review.js';

const NAV = [['', 'Сьогодні', 'home'], ['grammar', 'Граматика', 'book'], ['words', 'Слова', 'cards'], ['sentences', 'Речення', 'puzzle'], ['oral', 'Усно', 'mic']];
// адреса -> [сторінка, пункт меню, заголовок вкладки]
const ROUTES = {
  '': [home, '', 'Сьогодні'], day: [home, '', 'План'], grammar: [(b, a) => (a[0] ? topic(b, a) : list(b)), 'grammar', 'Граматика'],
  words: [words, 'words', 'Словник'], train: [train, 'words', 'Тренажер слів'], sentences: [sentences, 'sentences', 'Речення'],
  oral: [oral, 'oral', 'Усні іспити'], exam: [exam, '', 'Пробні іспити'], review: [review, '', 'Повторення'], progress: [progress, '', 'Прогрес']
};

const nav = h('nav.nav', { 'aria-label': 'Головне меню' }, NAV.map(([k, t, i]) => h('a', { href: '#/' + k, 'data-k': k }, icon(i), h('span', null, t))));
const main = h('main', { id: 'main', tabindex: -1 });
let token = 0;

async function route() {
  const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const [page, tab, title] = ROUTES[name] || ROUTES[''];
  const my = ++token;
  stop();
  // кожна сторінка малює у свій контейнер: повільне завантаження не затре нову
  const box = h('div.page', { class: 'p-' + (name || 'home') });
  nav.querySelectorAll('a').forEach(a => (a.dataset.k === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.title = `${title} — Румунська до іспиту`;
  const slow = setTimeout(() => { if (my === token) main.replaceChildren(h('p.mut.center', null, 'Завантажую…')); }, 250);
  try { await page(box, args); } catch (e) {
    console.error(e);
    fillEl(box, h('h1', null, 'Сторінка не відкрилася'), h('p', null, navigator.onLine ? 'Спробуй оновити сторінку.' : 'Нема інтернету, а ця частина ще не збережена на пристрої.'), h('button.btn.pri', { type: 'button', onclick: route }, 'Спробувати ще раз'));
  }
  clearTimeout(slow);
  if (my !== token) return;
  main.replaceChildren(box);
  scrollTo(0, 0);
}

async function start() {
  const top = h('header.top', null, h('a.logo', { href: '#/' }, h('span.mark', { lang: 'ro', 'aria-hidden': 'true' }, 'ă'), 'Румунська'),
    h('div.top-r', null,
      h('a.ib', { href: '#/exam', 'aria-label': 'Пробні іспити', title: 'Пробні іспити' }, icon('test')),
      h('a.ib', { href: '#/progress', 'aria-label': 'Прогрес і налаштування', title: 'Прогрес і налаштування' }, icon('chart')),
      h('button.ib', { id: 'theme', type: 'button', onclick: () => { S.set.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; save(); theme(); } })));
  fillEl(document.getElementById('app'), h('a.skip', { href: '#main', onclick: e => { e.preventDefault(); main.focus(); } }, 'До змісту'), top, nav, main);
  theme();
  setMissing(() => toast('На цьому пристрої нема румунського голосу.', ['Як додати', () => { location.hash = '#/progress'; }]));
  try { await core(); } catch {
    fillEl(main, h('h1', null, 'Сайт не завантажився'), h('p', null, 'Перевір інтернет і онови сторінку.'), h('button.btn.pri', { type: 'button', onclick: () => location.reload() }, 'Оновити'));
    return;
  }
  addEventListener('hashchange', route);
  route();
}
start();

// офлайн: на localhost вмикається лише з ?sw, щоб не заважав розробці
if ('serviceWorker' in navigator && (!/^(localhost|127\.)/.test(location.hostname) || /[?&]sw/.test(location.search))) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Сайт оновлено.', ['Перезавантажити', () => location.reload()]); });
}
