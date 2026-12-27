import { h, fillEl, md, block, line, head, icon, btn, link, ro, sayBtn } from '../ui.js';
import { load, D } from '../data.js';
import { S, save } from '../store.js';
import { runner } from '../exercise.js';
import { meet, noteEx } from '../review.js';

export function list(box) {
  fillEl(box, head('Граматика', 'Усі теми з двох підручників. **К1** — Dafinoiu і Pascale, **К2** — Sterpu.'),
    D.groups.map(g => h('section', null, h('h2', null, g.title), h('ul.topics', null, g.topics.map(t => {
      const b = S.topics[t.n]?.best;
      const pages = [t.c1 && 'К1, с. ' + t.c1, t.c2 && 'К2, с. ' + t.c2].filter(Boolean).join(' · ');
      return h('li', { class: t.file ? '' : 'soon' }, h(t.file ? 'a' : 'div', { href: t.file && '#/grammar/' + t.n }, h('span.num', null, String(t.n)), h('span', null, h('b', null, t.title), h('small', null, pages, t.pr === 3 && h('em', null, 'основа'))),
        t.file ? (b != null ? h('span.pct', { class: b >= 0.7 ? 'ok' : '' }, Math.round(b * 100) + '%') : icon('next')) : h('small.tag', null, 'готується')));
    })))));
}

export async function topic(box, [n]) {
  const t = D.topics.get(+n);
  if (!t?.file) return fillEl(box, head(t ? t.title : 'Теми нема', t ? 'Ця тема ще готується.' : '', ['#/grammar', 'Усі теми']));
  const x = await load(`content/grammar/${t.file}.json`);
  const ex = h('div.runbox'), sents = (await load('content/sentences.json')).filter(s => s.n === t.n).length;
  const st = () => (S.topics[t.n] ||= {});
  const start = () => runner(ex, x.ex, { again: start, back: ['#/grammar', 'Усі теми'], onItem: (e, ok) => { noteEx(S.rep, t.n, e, ok); save(); }, onEnd: r => { const s = st(); s.last = r; s.best = Math.max(s.best || 0, r); s.ts = Date.now(); meet(S.rep, 'g:' + t.n, r >= 0.7); save(); } });
  fillEl(ex, h('p', null, `${x.ex.length} вправ. Після кожної відповіді видно, чому так.`, S.topics[t.n]?.best != null && ` Твій найкращий результат: ${Math.round(S.topics[t.n].best * 100)}%.`), btn('Почати вправи', start, 'pri wide', 'next'));
  const toc = [['what', 'Що це'], ['compare', 'Порівняння'], ['formula', 'Таблиця'], ['steps', 'Кроки'], ['examples', 'Приклади'], ['mistakes', 'Помилки'], ['ex', 'Вправи']];
  const sec = (id, title, ...kids) => h('section', { id: 's-' + id }, h('h2', { tabindex: -1 }, title), kids);
  fillEl(box, head(x.title, x.lead, ['#/grammar', 'Усі теми']),
    h('p.pages', null, [t.c1 && `К1, с. ${t.c1}`, t.c2 && `К2, с. ${t.c2}`].filter(Boolean).join(' · ')),
    h('nav.toc', { 'aria-label': 'Зміст теми' }, toc.map(([id, l]) => h('button', { type: 'button', onclick: () => { const e = document.getElementById('s-' + id); e.scrollIntoView(); e.querySelector('h2').focus({ preventScroll: true }); } }, l))),
    sec('what', 'Що це і навіщо', x.what.map(block)),
    sec('compare', 'Порівняння з українською', x.compare.map(block)),
    sec('formula', 'Формула і таблиця', x.formula.map(block)),
    sec('steps', 'Покроковий алгоритм', h('ol.steps', null, x.steps.map(s => h('li', null, md(s))))),
    sec('examples', 'Приклади', h('p.ua', null, 'Торкнися слова, щоб побачити переклад.'), h('div.lines', null, x.examples.map(e => line(e.ro, e.ua)))),
    sec('mistakes', 'Типові помилки українців', h('ul.mist', null, x.mistakes.map(m => h('li', null, h('p.bad', null, icon('no'), h('span.ro', { lang: 'ro' }, m.bad)), h('p.good', null, icon('ok'), ro(m.good), sayBtn(m.good)), h('p', null, md(m.why)))))),
    h('section.remember', null, h('h2', null, 'Запам\'ятай'), h('ul', null, x.remember.map(r => h('li', null, md(r))))),
    sec('ex', 'Вправи', ex),
    sents > 0 && h('section', null, h('h2', null, 'Склади речення'), h('p', null, `Речень із цією темою: ${sents}. Від складання зі слів до перекладу.`), link('До речень', '#/sentences/practice/0/' + t.n, 'wide', 'next')));
}
