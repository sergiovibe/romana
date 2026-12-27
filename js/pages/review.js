// «Повторення дня»: старі теми, речення й помилки впереміш. І повторення тем за планом (#/review/range/1/16).
import { h, fillEl, head, btn, link, plural, shuffle } from '../ui.js';
import { load, D } from '../data.js';
import { S, save, log } from '../store.js';
import { runner } from '../exercise.js';
import { waiting, choose, pickEx, spread, exKey, noteEx, noteTopic, meet } from '../review.js';
import { make } from './sentences.js';

const topicEx = async n => (await load(`content/grammar/${D.topics.get(+n).file}.json`)).ex;
const left = k => +k.split(':')[1];
const min = n => Math.max(3, Math.round(n * 0.9));
const tasksN = n => `${n} ${plural(n, 'завдання', 'завдання', 'завдань')}`;

export function review(box, [kind, a, b]) {
  return kind === 'range' ? range(box, +a, +b) : day(box);
}

// вправи за ключами помилок; якщо вправу з теми прибрали, прибираємо і ключ
async function byKeys(keys) {
  const out = [];
  for (const k of keys) {
    const n = left(k), x = D.topics.get(n)?.file && (await topicEx(n)).find(x => exKey(n, x) === k);
    if (x) out.push({ ...x, rep: 'e', n }); else delete S.rep[k];
  }
  return out;
}

async function day(box) {
  const w = waiting(S), c = choose(w), all = await load('content/sentences.json');
  const wrong = Object.keys(S.rep).filter(k => k.startsWith('e:'));
  const items = async () => {
    const errs = await byKeys(c.errs), keys = new Set(c.errs);
    // нове речення складаємо з плиток, знайоме набираємо, а добре знайоме змінюємо: «ні» або питання
    const sents = c.sents.map(id => all.find(s => s.id === id)).filter(Boolean).map(s => {
      const lv = S.rep['s:' + s.id]?.[0] || 1;
      return { ...shuffle(make(lv < 2 ? 1 : lv > 2 && (s.neg || s.q) ? 4 : 3, s))[0], rep: 's' };
    });
    const tops = [];
    for (const n of c.tops) { const ex = await topicEx(n); tops.push(...pickEx(ex, 2, new Set(ex.filter(x => keys.has(exKey(n, x))))).map(x => ({ ...x, rep: 'g', n }))); }
    return spread([...errs, ...sents, ...tops], x => (x.rep === 's' ? 's' : x.n));
  };
  const n = c.errs.length + c.sents.length + c.tops.length * 2;
  const row = (k, t) => k > 0 && h('li', null, h('b', null, String(k)), ' ' + t);
  fillEl(box, head('Повторення дня', 'Старі теми, речення й твої помилки впереміш. Кожне завдання повертається тоді, коли його пора згадати.', ['#/', 'Сьогодні']),
    n ? h('section.tpl', null, h('h2', null, `${tasksN(n)}, близько ${min(n)} хв`),
      h('ul.plain', null, row(c.errs.length, plural(c.errs.length, 'твоя помилка', 'твої помилки', 'твоїх помилок')), row(c.sents.length, plural(c.sents.length, 'речення', 'речення', 'речень')),
        row(c.tops.length * 2, `${plural(c.tops.length * 2, 'вправа', 'вправи', 'вправ')} з тем: ${c.tops.join(', ')}`)),
      btn('Почати', async () => run(box, 'Повторення дня', await items(), 'mix'), 'pri wide', 'next'))
      : h('section.tpl', null, h('h2', null, 'Зараз повторювати нічого'), h('p', null, 'Завдання з\'являться наступного дня після вправ із теми або складених речень.'), link('На головну', '#/', 'pri')),
    wrong.length > 0 && h('section', null, h('h2', null, 'Мої помилки'), h('p', null, `Вправ, у яких була помилка: ${wrong.length}. Вправа зникне зі списку, коли відповіси правильно двічі в різні дні.`),
      btn('Пройти лише помилки', async () => run(box, 'Мої помилки', spread(await byKeys(shuffle(wrong).slice(0, 20)), x => x.n), 'err'), 'wide')));
}

async function range(box, a, b) {
  const inR = [...D.topics.values()].filter(t => t.file && t.n >= a && t.n <= b);
  const mine = inR.filter(t => S.topics[t.n]?.best != null), rest = inR.filter(t => !mine.includes(t));
  const items = async () => {
    const ex = new Map();
    for (const t of mine) ex.set(t.n, await topicEx(t.n));
    const out = shuffle(mine.flatMap(t => ex.get(t.n).filter(x => S.rep[exKey(t.n, x)]).map(x => ({ ...x, rep: 'e', n: t.n })))).slice(0, 8);
    const used = new Set(out.map(x => exKey(x.n, x)));
    const weak = shuffle(mine).sort((x, y) => S.topics[x.n].best - S.topics[y.n].best);
    // по одній вправі з кожної теми, починаючи зі слабших, доки не набереться двадцять
    for (let more = true; more && out.length < 20;) {
      more = false;
      for (const t of weak) {
        const [x] = pickEx(ex.get(t.n), 1, new Set(ex.get(t.n).filter(q => used.has(exKey(t.n, q)))));
        if (!x || out.length >= 20) continue;
        used.add(exKey(t.n, x)); out.push({ ...x, rep: 'g', n: t.n }); more = true;
      }
    }
    return spread(out, x => x.n);
  };
  fillEl(box, head(`Повторити теми ${a}–${b}`, 'Двадцять завдань з усіх цих тем упереміш. Слабші теми і твої помилки трапляються першими.', ['#/', 'Сьогодні']),
    mine.length ? h('section.tpl', null, h('p', null, `Пройдених тем: ${mine.length} з ${inR.length}.`), btn('Почати', async () => run(box, `Теми ${a}–${b}`, await items(), 'range'), 'pri wide', 'next'))
      : h('p.note', null, 'З цих тем ще не пройдено жодної. Почни з першої: прочитай пояснення і зроби вправи.'),
    rest.length > 0 && h('section', null, h('h2', null, 'Ще не пройдено'), h('p.mut', null, 'Вправ із цих тем у повторенні нема, доки не пройдеш їх уперше.'),
      h('ul.topics', null, rest.map(t => h('li', null, h('a', { href: '#/grammar/' + t.n }, h('span.num', null, String(t.n)), h('span', null, h('b', null, t.title))))))));
}

function run(box, title, items, what) {
  const el = h('div.runbox'), tally = {};
  for (const x of items) if (x.rep === 'g') (tally[x.n] ||= { need: 0, got: 0, ok: 0 }).need++;
  fillEl(box, head(title, '', ['#/', 'Сьогодні']), el);
  runner(el, items, {
    back: ['#/', 'На головну'], again: () => day(box), againText: 'Що лишилося',
    endText: s => (s === 1 ? 'Усе правильно з першого разу.' : 'Помилки повернуться завтра.'),
    onItem: (x, ok) => {
      if (x.rep === 's') meet(S.rep, 's:' + x.sid, ok);
      else noteEx(S.rep, x.n, x, ok);
      const t = x.rep === 'g' && tally[x.n];
      if (t) { t.got++; if (ok) t.ok++; if (t.got === t.need) noteTopic(S.rep, x.n, t.ok, t.need); }
      save();
    },
    onEnd: () => log(what)
  });
}
