import { h, fillEl, head, tabs, md, ro, block, sayBtn, pronEl, btn, link, bar, shuffle } from '../ui.js';
import { load, vocab, fill, D } from '../data.js';
import { S, save, log, iso } from '../store.js';
import { runner, exercise } from '../exercise.js';
import { speak } from '../speech.js';
import { meet } from '../review.js';

const TABS = [['practice', 'Вправи', '#/sentences/practice'], ['templates', 'Шаблони', '#/sentences/templates'], ['order', 'Порядок слів', '#/sentences/order']];
const LV = [
  [1, 'Скласти зі слів', 'Торкайся слів у правильному порядку', () => true],
  [2, 'Вставити слово', 'Вибери потрібну форму', s => s.gap],
  [3, 'Перекласти', 'Набери речення румунською', () => true],
  [4, 'Змінити речення', 'Так → ні → питання', s => s.neg || s.q],
  [5, 'Продовжити речення', 'Де? Коли? Чому?', s => s.ext]];

const top = (cur, lead) => [head('Конструктор речень', lead), tabs(TABS, cur)];
export function sentences(box, [tab, a, b]) {
  if (tab === 'order') return order(box);
  if (tab === 'templates') return templates(box);
  return practice(box, a, +b);
}

async function order(box) {
  const x = await load('content/order.json');
  fillEl(box, top('order', x.lead), x.sections.map(s => h('section', null, h('h2', null, s.h), s.b.map(block))), link('До вправ', '#/sentences/practice', 'pri wide', 'next'));
}

// ---------- шаблони ----------
async function templates(box) {
  const T = await load('content/templates.json');
  const gender = h('div'), list = h('div.tpls');
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const pattern = t => ro(t.t.replace(/\{[xy]\}\.?/g, '…'), { tap: false });
  const card = t => {
    const pick = { x: Math.floor(Math.random() * t.x.length), y: t.y ? Math.floor(Math.random() * t.y.length) : 0 };
    const el = h('article.tpl');
    const join = (p, i) => cap(fill(p.replace(/\{([xy])\}/g, (_, k) => t[k][pick[k]][i]), i === 1));
    const render = say => {
      const text = join(t.t, 0);
      fillEl(el, h('h3', null, pattern(t)), h('p', null, md(t.how)),
        h('div.tpl-s', null, sayBtn(text), h('div', null, ro(text), pronEl(text), h('span.ua', null, join(t.ua, 1)))),
        ['x', 'y'].filter(k => t[k]).map(k => h('div.chips', null, t[k].map((o, i) => h('button', { type: 'button', lang: 'ro', 'aria-pressed': String(pick[k] === i), onclick: () => { pick[k] = i; render(true); } }, fill(o[0]))))),
        h('div.row', null, btn('Перевірити себе', quiz, '', 'dice')));
      if (say) speak(text, { quiet: true });
    };
    const quiz = async () => {
      await vocab();
      for (const k of ['x', 'y']) if (t[k]) pick[k] = Math.floor(Math.random() * t[k].length);
      const foot = h('div.row');
      fillEl(foot, btn('До шаблону', () => render()));
      fillEl(el, h('h3', null, pattern(t)), exercise({ t: 'tr', ua: join(t.ua, 1), ro: [join(t.t, 0)], title: 'Скажи вголос, потім набери' }, () => {
        log('sent');
        fillEl(foot, btn('Ще', quiz, 'pri', 'dice'), btn('До шаблону', () => render()));
      }), foot);
    };
    render();
    return el;
  };
  const draw = () => {
    fillEl(gender, h('div.seg', { role: 'radiogroup', 'aria-label': 'Я кажу про себе' }, [['m', 'я — чоловік'], ['f', 'я — жінка']].map(([g, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.set.g === g), onclick: () => { S.set.g = g; save(); draw(); } }, t))));
    fillEl(list, [...new Set(T.map(t => t.g))].map(g => [h('h2', null, g), T.filter(t => t.g === g).map(card)]));
  };
  fillEl(box, top('templates', 'Вивчи готовий початок, а далі підставляй слова. Торкнися слова внизу, і речення зміниться.'), gender, list);
  draw();
}

// ---------- вправи ----------
// теми, які за планом уже пройдено (або людина вже робила їхні вправи)
export async function passed() {
  const plan = await load('content/plan.json'), now = iso();
  const days = plan.days.filter((d, i) => d.d <= now || !i);
  return new Set([...days.flatMap(d => d.topics), ...Object.keys(S.topics).map(Number)]);
}

async function practice(box, lv, topic) {
  const every = await load('content/sentences.json'), seen = await passed();
  const mine = every.filter(s => seen.has(s.n));
  const list = topic ? every.filter(s => s.n === topic) : S.set.sentAll ? every : mine;
  const home = topic ? '#/sentences/practice/0/' + topic : '#/sentences/practice', tail = topic ? '/' + topic : '';
  const L = LV.find(x => x[0] === +lv);
  const score = (l, s) => S.sent[`${l}:${s.id}`];
  if (!L) {
    const pickSet = all => { S.set.sentAll = all; save(); practice(box); };
    fillEl(box, topic ? head('Речення до теми', D.topics.get(topic)?.title, ['#/grammar/' + topic, 'До теми']) : top('practice', 'П\'ять рівнів. Почни з першого і піднімайся, коли речення стає легким.'),
      !topic && h('div.seg', { role: 'radiogroup', 'aria-label': 'Які речення' }, [[false, `Пройдене за планом · ${mine.length}`], [true, `Усі теми · ${every.length}`]].map(([v, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(!!S.set.sentAll === v), onclick: () => pickSet(v) }, t))),
      h('ol.levels', null, LV.filter(x => list.some(x[3])).map(([n, t, d, f]) => {
        const a = list.filter(f), ok = a.filter(s => score(n, s)?.[0] > 0).length;
        return h('li', null, h('a', { href: '#/sentences/practice/' + n + tail }, h('span.num', null, String(n)),
          h('span', null, h('b', null, t), h('small', null, d), bar(ok / a.length, 'Складено речень')), h('small', null, `${ok} з ${a.length}`)));
      })),
      !topic && !S.set.sentAll && h('p.mut', null, 'Нові речення додаються разом із темами плану. Хочеш наперед, вибери «Усі теми».'));
    return;
  }
  const [n, title, , fits] = L;
  const start = async () => {
    await vocab();
    // спершу ті, де були помилки, далі нові, далі вже складені
    const rank = s => { const r = score(n, s); return !r ? 1 : r[1] > r[0] ? 0 : 2 + r[0]; };
    const set = shuffle(list.filter(fits)).sort((a, b) => rank(a) - rank(b)).slice(0, n === 5 ? 4 : n === 4 ? 5 : 10);
    const run = h('div.runbox');
    fillEl(box, head(title, '', [home, 'Усі рівні']), run);
    runner(run, set.flatMap(s => make(n, s)), {
      again: start, back: [home, 'Усі рівні'],
      onItem: (x, ok) => { const r = (S.sent[`${n}:${x.sid}`] ||= [0, 0]); r[ok ? 0 : 1]++; meet(S.rep, 's:' + x.sid, ok); save(); log('sent'); }
    });
  };
  return start();
}

const L = 'A-Za-zăâîșțĂÂÎȘȚ';
export function make(n, s) {
  const base = { sid: s.id, rule: s.gap?.rule };
  if (n === 1) return [{ ...base, t: 'order', ua: s.ua, ro: s.ro, tiles: s.tiles, extra: s.extra }];
  if (n === 2) {
    const re = new RegExp(`(^|[^${L}])${s.gap.w}(?=$|[^${L}])`);
    const full = s.ro.find(r => re.test(r));
    return [{ ...base, t: 'choice', q: `*${full.replace(re, '$1___')}*`, ua: s.ua, opts: [s.gap.w, ...s.gap.opts], a: 0, why: s.gap.why }];
  }
  if (n === 3) return [{ ...base, t: 'tr', ua: s.ua, ro: s.ro }];
  const shown = t => h('div.line', null, sayBtn(t), h('div', null, ro(t)));
  if (n === 4) return [
    s.neg && { ...base, t: 'tr', title: 'Зроби заперечення', base: shown(s.ro[0]), ua: s.neg.ua, ro: s.neg.ro, rule: 'nu' },
    s.q && { ...base, t: 'tr', title: 'Зроби питання', base: shown(s.ro[0]), ua: s.q.ua, ro: s.q.ro, rule: 'intrebare' }].filter(Boolean);
  let prev = s.ro[0];
  return s.ext.map(e => {
    const x = { ...base, t: 'tr', title: 'Продовж речення. ' + e.ask, base: shown(prev), ua: e.ua, ro: e.ro, prefill: prev.replace(/\.$/, ''), rule: 'order' };
    prev = e.ro[0];
    return x;
  });
}
