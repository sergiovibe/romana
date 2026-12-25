import { h, fillEl, icon, bar, btn, link, plural } from '../ui.js';
import { load, D } from '../data.js';
import { S, save, iso, streak, dueCount } from '../store.js';
import { isLearned } from '../srs.js';

const DAY = 864e5;
const at = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const MON = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
export const dateUa = s => { const d = at(s); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const WD = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', "п'ятниця", 'субота'];
const left = s => Math.round((at(s) - at(iso())) / DAY);

// завдання дня; done рахується саме, якщо робота зроблена на сайті
export function tasks(day) {
  const l = S.log[day.d] || {}, t = [];
  // «усі повторення» зараховано, коли жодна картка вже не чекає
  const now = day.d === iso(), due = now ? dueCount() : 0, wait = due ? `Чекають на повторення: ${due}` : 'Повторень не лишилося';
  for (const n of day.topics) {
    const x = D.topics.get(n), st = S.topics[n];
    t.push({ k: 'g' + n, t: x.title, s: x.file ? `Граматика, тема ${n}` : `Тема ${n} готується. ${[x.c1 && 'К1, с. ' + x.c1, x.c2 && 'К2, с. ' + x.c2].filter(Boolean).join('; ')}`, href: x.file ? '#/grammar/' + n : null, auto: st?.best >= 0.7, ic: 'book' });
  }
  if (day.review) t.push({ k: 'rev', t: `Повторити теми ${day.review[0]}–${day.review[1]}`, s: 'Граматика: перечитай «Запам\'ятай» і пройди вправи', href: '#/grammar', ic: 'book' });
  if (day.new) t.push({ k: 'w', t: `${day.new} нових слів і всі повторення`, s: `Нових: ${l.new || 0} з ${day.new}` + (due ? `. ${wait}` : ''), href: '#/train', auto: (l.new || 0) >= day.new && !due, ic: 'cards' });
  else t.push({ k: 'w', t: 'Повторити картки', s: (now ? wait + '. ' : '') + 'Нових слів у цей день нема', href: '#/train', auto: now ? !due : (l.rev || 0) > 0, ic: 'cards' });
  t.push({ k: 's', t: 'Скласти 10 речень', s: `Зроблено: ${Math.min(10, l.sent || 0)} з 10`, href: '#/sentences/practice', auto: (l.sent || 0) >= 10, ic: 'puzzle' });
  t.push({ k: 'd', t: 'Відповісти вголос на 5 запитань', s: 'Діалог: ' + day.dialog, href: '#/oral/dialog/' + (day.dq || 'go'), auto: (l.oral || 0) >= 5, ic: 'mic' });
  t.push({ k: 'm', t: 'Розповісти монолог', s: day.monolog, href: '#/oral/monolog' + (day.mq ? '/' + day.mq : ''), auto: (l.mono || 0) >= 1, ic: 'mic' });
  if (day.exam) t.push({ k: 'e', t: 'Пробний іспит з граматики', s: 'На час, з розбором помилок', href: '#/exam', auto: !!l.exam, ic: 'test' });
  if (day.oralexam) t.push({ k: 'oe', t: 'Симуляція усного іспиту', s: 'Випадкові запитання і тема', href: '#/exam/oral', auto: !!l.oralexam, ic: 'test' });
  for (const n of day.opt || []) { const x = D.topics.get(n); t.push({ k: 'g' + n, t: x.title, s: `За бажанням, тема ${n}`, href: x.file ? '#/grammar/' + n : null, auto: S.topics[n]?.best >= 0.7, opt: true, ic: 'book' }); }
  const m = S.days[day.d] || {};
  for (const x of t) x.done = m[x.k] ?? !!x.auto;
  return t;
}

export async function home(box, [sel]) {
  const plan = await load('content/plan.json');
  const now = iso();
  const days = plan.days;
  const cur = days.find(d => d.d === sel) || days.find(d => d.d === now) || (now < days[0].d ? days[0] : null);
  const ex = plan.exams.map(e => ({ ...e, left: left(e.d) }));
  const next = ex.find(e => e.left >= 0);
  const hero = h('section.hero', null,
    next ? [h('p.hero-n', null, String(next.left)), h('div', null, h('h1', null, next.left === 0 ? 'Сьогодні іспит' : `${plural(next.left, 'день', 'дні', 'днів')} до ${next === ex[0] ? 'іспиту з граматики' : next === ex[1] ? 'діалогу' : 'монологу'}`),
      h('ul.ex-dates', null, ex.map(e => h('li', { class: e.left < 0 ? 'past' : '' }, h('b', null, dateUa(e.d)), ` ${e.t}, ${e.k}`))))]
      : h('div', null, h('h1', null, 'Іспити позаду'), h('p', null, 'Картки й речення лишаються з тобою.')));

  const body = h('section.today');
  const draw = () => {
    if (!cur) return fillEl(body, h('h2', null, 'Іспитові дні'), h('p', null, 'План закінчено. Переглянь рятівні фрази і свій монолог.'), h('div.row', null, link('Рятівні фрази', '#/oral/rescue', 'pri'), link('Монолог', '#/oral/monolog')));
    const ts = tasks(cur), must = ts.filter(t => !t.opt), done = must.filter(t => t.done).length;
    const first = must.find(t => !t.done && t.href);
    fillEl(body,
      h('div.today-h', null, h('h2', null, cur.d === now ? 'Сьогодні' : dateUa(cur.d)), h('small', null, `${WD[at(cur.d).getDay()]}, близько ${cur.min >= 120 ? (cur.min / 60).toString().replace('.', ',') + ' год' : cur.min + ' хв'}`)),
      cur.note && h('p.note', null, cur.note),
      bar(done / must.length, 'Виконано за день'),
      h('ol.tasks', null, ts.map(t => h('li', { class: (t.done ? 'is-done ' : '') + (t.opt ? 'opt' : '') },
        h('button.chk', { type: 'button', role: 'checkbox', 'aria-checked': String(t.done), 'aria-label': 'Виконано: ' + t.t, onclick: () => { (S.days[cur.d] ||= {})[t.k] = !t.done; save(); draw(); cal(); } }, icon('ok')),
        h(t.href ? 'a.task' : 'div.task', { href: t.href }, h('b', null, t.t), h('small', null, t.s))))),
      first ? link(done ? 'Продовжити' : 'Почати', first.href, 'pri wide', 'next') : done === must.length && h('p.note', null, 'Усе на цей день зроблено.'));
  };

  const calBox = h('div.cal', { role: 'list', 'aria-label': 'План по днях' });
  const cal = () => {
    const pad = (at(days[0].d).getDay() + 6) % 7;
    fillEl(calBox, ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(x => h('span.wd', { 'aria-hidden': 'true' }, x)), Array.from({ length: pad }, () => h('span')),
      days.map(d => {
        const t = tasks(d).filter(x => !x.opt), n = t.filter(x => x.done).length / t.length;
        return h('a.day', { role: 'listitem', href: d.d === now ? '#/' : '#/day/' + d.d, class: (d.d === now ? 'now ' : '') + (d === cur ? 'sel ' : '') + (n === 1 ? 'full ' : n > 0 ? 'part ' : d.d < now ? 'miss ' : '') + (d.topics.length ? '' : 'rest'), 'aria-label': `${dateUa(d.d)}: виконано ${Math.round(n * 100)}%` }, String(at(d.d).getDate()));
      }), ex.map(e => h('span.day.exam', { role: 'listitem', title: e.t, 'aria-label': `${dateUa(e.d)}: ${e.t}` }, String(at(e.d).getDate()))));
  };
  const ids = Object.entries(S.srs).filter(([k]) => k.startsWith('ru:'));
  const ready = [...D.topics.values()].filter(t => t.file);
  const stat = (n, t, href) => h('a.stat', { href }, h('b', null, String(n)), h('span', null, t));
  const due = dueCount(), st = streak();
  draw(); cal();
  fillEl(box, hero, body,
    h('section', null, h('h2', null, 'План до іспиту'), calBox, h('p.legend', null, h('span.l-full', null, 'виконано'), h('span.l-part', null, 'почато'), h('span.l-rest', null, 'лише повторення'), h('span.l-exam', null, 'іспит'))),
    h('section', null, h('h2', null, 'Прогрес'), h('div.stats', null,
      stat(due, plural(due, 'картка чекає', 'картки чекають', 'карток чекають'), '#/train'), stat(ids.filter(([, c]) => isLearned(c)).length, 'слів вивчено', '#/progress'),
      stat(ready.filter(t => S.topics[t.n]?.best >= 0.7).length, `з ${ready.length} готових тем`, '#/grammar'), stat(st, plural(st, 'день поспіль', 'дні поспіль', 'днів поспіль'), '#/progress'))));
}
