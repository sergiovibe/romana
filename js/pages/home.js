import { h, fillEl, icon, bar, btn, link, plural } from '../ui.js';
import { load, D } from '../data.js';
import { S, save, iso, streak, dueCount } from '../store.js';
import { waiting, choose } from '../review.js';
import { carry, missed } from '../plan.js';
import { isLearned } from '../srs.js';
import { READ } from '../read.js';

const DAY = 864e5;
const READ_FROM = '2026-12-27';              // відколи в плані є читання вголос: давніші дні лишаються виконаними
const at = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const MON = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
export const dateUa = s => { const d = at(s); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const WD = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', "п'ятниця", 'субота'];
const left = s => Math.round((at(s) - at(iso())) / DAY);

// завдання дня; done рахується саме, якщо робота зроблена на сайті
// today: пропущені теми, перенесені на сьогодні
export function tasks(day, moved = []) {
  const l = S.log[day.d] || {}, t = [];
  // «усі повторення» зараховано, коли жодна картка вже не чекає
  const now = day.d === iso(), due = now ? dueCount() : 0, wait = due ? `Чекають на повторення: ${due}` : 'Повторень не лишилося';
  const w = now && choose(waiting(S)), n = now ? w.errs.length + w.sents.length + w.tops.length * 2 : 0;
  if (n || l.mix || day.d > iso()) t.push({ k: 'mix', t: 'Повторення дня', s: !now ? 'Старі теми, речення й помилки впереміш' : !n ? 'На сьогодні все повторено' : l.mix ? `Підхід зроблено. Можна пройти ще ${n}` : `${n} ${plural(n, 'завдання', 'завдання', 'завдань')}: старі теми, речення й помилки`, href: '#/review', auto: !!l.mix, ic: 'dice' });
  for (const { n, d } of moved) { const x = D.topics.get(n); t.push({ k: 'g' + n, d, t: x.title, s: `Пропущено ${dateUa(d)}. Граматика, тема ${n}`, href: '#/grammar/' + n, auto: S.topics[n]?.best >= 0.7, ic: 'book' }); }
  for (const n of day.topics) {
    const x = D.topics.get(n), st = S.topics[n];
    t.push({ k: 'g' + n, t: x.title, s: x.file ? `Граматика, тема ${n}` : `Тема ${n} готується. ${[x.c1 && 'К1, с. ' + x.c1, x.c2 && 'К2, с. ' + x.c2].filter(Boolean).join('; ')}`, href: x.file ? '#/grammar/' + n : null, auto: st?.best >= 0.7, ic: 'book' });
  }
  if (day.review) t.push({ k: 'rev', t: `Повторити теми ${day.review[0]}–${day.review[1]}`, s: '20 завдань з усіх цих тем упереміш', href: `#/review/range/${day.review[0]}/${day.review[1]}`, auto: !!l.range, ic: 'book' });
  if (day.new) t.push({ k: 'w', t: `${day.new} нових слів і всі повторення`, s: `Нових: ${l.new || 0} з ${day.new}` + (due ? `. ${wait}` : ''), href: '#/train/day', auto: (l.new || 0) >= day.new && !due, ic: 'cards' });
  else t.push({ k: 'w', t: 'Повторити картки', s: (now ? wait + '. ' : '') + 'Нових слів у цей день нема', href: '#/train/day', auto: now ? !due : (l.rev || 0) > 0, ic: 'cards' });
  if (day.d >= READ_FROM) t.push({ k: 'r', t: `Прочитати вголос ${READ} слів`, s: `Прочитано: ${Math.min(READ, l.read || 0)} з ${READ}`, href: '#/train/cit', auto: (l.read || 0) >= READ, ic: 'mic' });
  t.push({ k: 's', t: 'Скласти 10 речень', s: `Зроблено: ${Math.min(10, l.sent || 0)} з 10`, href: '#/sentences/practice', auto: (l.sent || 0) >= 10, ic: 'puzzle' });
  t.push({ k: 'd', t: 'Відповісти вголос на 5 запитань', s: 'Діалог: ' + day.dialog, href: '#/oral/dialog/' + (day.dq || 'go'), auto: (l.oral || 0) >= 5, ic: 'mic' });
  t.push({ k: 'm', t: 'Розповісти монолог', s: day.monolog, href: '#/oral/monolog' + (day.mq ? '/' + day.mq : ''), auto: (l.mono || 0) >= 1, ic: 'mic' });
  if (day.exam) t.push({ k: 'e', t: 'Пробний іспит з граматики', s: 'На час, з розбором помилок', href: '#/exam', auto: !!l.exam, ic: 'test' });
  if (day.oralexam) t.push({ k: 'oe', t: 'Симуляція усного іспиту', s: 'Випадкові запитання і тема', href: '#/exam/oral', auto: !!l.oralexam, ic: 'test' });
  for (const n of day.opt || []) { const x = D.topics.get(n); t.push({ k: 'g' + n, t: x.title, s: `За бажанням, тема ${n}`, href: x.file ? '#/grammar/' + n : null, auto: S.topics[n]?.best >= 0.7, opt: true, ic: 'book' }); }
  for (const x of t) x.done = S.days[x.d || day.d]?.[x.k] ?? !!x.auto;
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
    // список перенесених тем складаємо раз на день, щоб він не ріс, поки його виконуєш
    const mv = cur.d === now ? carry(days, cur, S) : { now: [], left: 0 };
    if (mv.now.length && !S.days[now]?.carry) { (S.days[now] ||= {}).carry = mv.now; save(); }
    const more = () => { S.days[now].carry = [...mv.now, ...missed(days, now, S).filter(x => !mv.now.some(y => y.n === x.n)).slice(0, 2)]; save(); draw(); cal(); };
    const ts = tasks(cur, mv.now), must = ts.filter(t => !t.opt), done = must.filter(t => t.done).length;
    const first = must.find(t => !t.done && t.href);
    fillEl(body,
      h('div.today-h', null, h('h2', null, cur.d === now ? 'Сьогодні' : dateUa(cur.d)), h('small', null, `${WD[at(cur.d).getDay()]}, близько ${cur.min >= 120 ? (cur.min / 60).toString().replace('.', ',') + ' год' : cur.min + ' хв'}`)),
      cur.note && h('p.note', null, cur.note),
      bar(done / must.length, 'Виконано за день'),
      h('ol.tasks', null, ts.map(t => h('li', { class: (t.done ? 'is-done ' : '') + (t.opt ? 'opt' : '') },
        h('button.chk', { type: 'button', role: 'checkbox', 'aria-checked': String(t.done), 'aria-label': 'Виконано: ' + t.t, onclick: () => { (S.days[t.d || cur.d] ||= {})[t.k] = !t.done; save(); draw(); cal(); } }, icon('ok')),
        h(t.href ? 'a.task' : 'div.task', { href: t.href }, h('b', null, t.t), h('small', null, t.s))))),
      mv.left > 0 && h('p.mut', null, `Пропущених тем ще ${mv.left}. Вони самі з'являтимуться в наступні дні. `, h('button.mini', { type: 'button', onclick: more }, 'Взяти ще сьогодні')),
      first ? link(done ? 'Продовжити' : 'Почати', first.href, 'pri wide', 'next') : done === must.length && h('p.note', null, 'Усе на цей день зроблено.'));
  };

  const calBox = h('div.cal', { role: 'list', 'aria-label': 'План по днях' });
  const cal = () => {
    const pad = (at(days[0].d).getDay() + 6) % 7;
    fillEl(calBox, ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(x => h('span.wd', { 'aria-hidden': 'true' }, x)), Array.from({ length: pad }, () => h('span')),
      days.map(d => {
        const t = tasks(d, d.d === now ? S.days[now]?.carry : []).filter(x => !x.opt), n = t.filter(x => x.done).length / t.length;
        return h('a.day', { role: 'listitem', href: d.d === now ? '#/' : '#/day/' + d.d, class: (d.d === now ? 'now ' : '') + (d === cur ? 'sel ' : '') + (n === 1 ? 'full ' : n > 0 ? 'part ' : d.d < now ? 'miss ' : '') + (d.topics.length ? '' : 'rest'), 'aria-label': `${dateUa(d.d)}: виконано ${Math.round(n * 100)}%` }, String(at(d.d).getDate()));
      }), ex.map(e => h('span.day.exam', { role: 'listitem', title: e.t, 'aria-label': `${dateUa(e.d)}: ${e.t}` }, String(at(e.d).getDate()))));
  };
  const can = m => Object.entries(S.srs).filter(([k, c]) => k.startsWith(m) && isLearned(c)).length;
  const ready = [...D.topics.values()].filter(t => t.file);
  const stat = (n, t, href) => h('a.stat', { href }, h('b', null, String(n)), h('span', null, t));
  const words = (n, t) => stat(n, `${plural(n, 'слово', 'слова', 'слів')} ${t}`, '#/progress');
  const due = dueCount(), st = streak();
  draw(); cal();
  fillEl(box, hero, body,
    h('section', null, h('h2', null, 'План до іспиту'), calBox, h('p.legend', null, h('span.l-full', null, 'виконано'), h('span.l-part', null, 'почато'), h('span.l-rest', null, 'лише повторення'), h('span.l-exam', null, 'іспит'))),
    h('section', null, h('h2', null, 'Прогрес'), h('div.stats', null,
      stat(due, plural(due, 'картка чекає', 'картки чекають', 'карток чекають'), '#/train/day'), words(can('ru:'), 'упізнаєш'), words(can('ur:'), 'пишеш без підказки'),
      stat(ready.filter(t => S.topics[t.n]?.best >= 0.7).length, `з ${ready.length} готових тем`, '#/grammar'), stat(st, plural(st, 'день поспіль', 'дні поспіль', 'днів поспіль'), '#/progress'))));
}
