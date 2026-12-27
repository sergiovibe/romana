import { h, fillEl, head, btn, link, shuffle, md } from '../ui.js';
import { load, vocab, D, fill } from '../data.js';
import { S, save, log } from '../store.js';
import { exercise, ruleCard } from '../exercise.js';
import { askCard, micBox } from './oral.js';
import { passed } from './sentences.js';
import { noteEx } from '../review.js';

const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// таймер сам зупиняється, коли сторінку закрито
function timer(sec, onEnd) {
  const el = h('span.timer', { role: 'timer' }, clock(sec)), end = Date.now() + sec * 1000;
  const left = () => Math.max(0, Math.round((end - Date.now()) / 1000));
  let seen = false;
  const t = setInterval(() => {
    if (el.isConnected) seen = true;
    else if (seen) return clearInterval(t);
    const l = left();
    el.textContent = clock(l);
    el.classList.toggle('low', l <= 60);
    if (!l) { clearInterval(t); onEnd(); }
  }, 500);
  return { el, left, stop: () => clearInterval(t) };
}

const COUNT = 20, LIMIT = 25 * 60;
const readyTopics = () => [...D.topics.values()].filter(t => t.file);
// тест за замовчуванням лише з пройденого за планом: завдання з невивчених тем нічого не показують
async function examTopics() {
  const all = readyTopics(), seen = await passed(), mine = all.filter(t => seen.has(t.n));
  return { all, mine, use: S.set.examAll || !mine.length ? all : mine };
}

export async function exam(box, [kind]) {
  if (kind === 'grammar') return grammar(box);
  if (kind === 'oral') return oralSim(box);
  const { all, mine, use } = await examTopics(), last = S.exams.slice(-8).reverse();
  const choose = v => { S.set.examAll = v; save(); exam(box, []); };
  fillEl(box, head('Пробні іспити', 'Без підказок і на час, як на справжньому. Розбір помилок — у кінці.', ['#/', 'Сьогодні']),
    h('section.tpl', null, h('h2', null, 'Граматика'), h('p', null, `${COUNT} завдань, ${LIMIT / 60} хвилин.`),
      h('div.seg', { role: 'radiogroup', 'aria-label': 'З яких тем завдання' }, [[false, `Пройдені теми · ${mine.length}`], [true, `Усі теми · ${all.length}`]].map(([v, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String((use === all) === v), onclick: () => choose(v) }, t))),
      h('p.mut', null, use === all ? 'Завдання з усіх тем, як на справжньому іспиті.' : `Завдання з тем: ${use.map(t => t.n).join(', ')}.`), link('Почати тест', '#/exam/grammar', 'pri', 'next')),
    h('section.tpl', null, h('h2', null, 'Усний іспит'), h('p', null, '5 випадкових запитань викладача, потім тема для монологу: 2 хвилини подумати і 3 хвилини говорити.'), link('Почати усний', '#/exam/oral', 'pri', 'mic')),
    last.length > 0 && h('section', null, h('h2', null, 'Твої результати'), h('ul.plain', null, last.map(e => h('li', null, h('b', null, `${e.ok} з ${e.n}`), `, ${new Date(e.ts).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}, час ${clock(e.sec)}`)))));
}

async function grammar(box) {
  await vocab();
  const files = await Promise.all((await examTopics()).use.map(t => load(`content/grammar/${t.file}.json`)));
  const set = shuffle(files.flatMap(x => x.ex.map(e => ({ ...e, n: x.n })))).slice(0, COUNT);
  const res = [], body = h('div'), num = h('small');
  let over = false;
  const tm = timer(LIMIT, () => end());
  const step = () => {
    if (over) return;
    const x = set[res.length];
    if (!x) return end();
    num.textContent = `${res.length + 1} з ${set.length}`;
    const put = (ok, skip) => { res.push({ x, ok, skip }); step(); };
    // результат видно лише в кінці, тому одразу переходимо до наступного
    fillEl(body, exercise(x, ok => put(ok), { silent: true }), h('div.ex-next', null, btn('Пропустити', () => put(false, true), 'quiet')));
    scrollTo(0, 0);
  };
  const end = () => {
    if (over) return;
    over = true;
    tm.stop();
    const sec = LIMIT - tm.left(), ok = res.filter(r => r.ok).length, share = ok / set.length;
    S.exams.push({ ts: Date.now(), ok, n: set.length, sec });
    for (const r of res) if (!r.skip) noteEx(S.rep, r.x.n, r.x, r.ok);     // помилки тесту повернуться в «Повторенні дня»
    log('exam');
    const bad = [...res.filter(r => !r.ok), ...set.slice(res.length).map(x => ({ x, skip: true }))], by = {};
    for (const b of bad) by[b.x.n] = (by[b.x.n] || 0) + 1;
    const right = x => (x.t === 'choice' ? x.opts[x.a] : x.t === 'table' ? x.rows.map(r => r.join(' → ')).join(', ') : (x.ro || x.a)[0]);
    fillEl(box, head('Результат', '', ['#/exam', 'Пробні іспити']),
      h('div.done', null, h('p.done-n', null, `${ok} з ${set.length}`), h('p', null, `Час: ${clock(sec)}. ${share >= 0.8 ? 'Дуже добре.' : share >= 0.5 ? 'Половина вже є. Розбери помилки нижче.' : 'Поки що замало. Повтори теми нижче і спробуй знову.'}`)),
      bad.length > 0 && [h('section', null, h('h2', null, 'Що повторити'), h('ul.plain', null, Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, c]) => h('li', null, h('a', { href: '#/grammar/' + n }, `Тема ${n}: ${D.topics.get(+n).title}`), `, помилок: ${c}`)))),
        h('section', null, h('h2', null, 'Розбір помилок'), bad.map(b => h('details.qa', null, h('summary', null, h('span', null, h('span', null, md(b.x.ua || b.x.q)), b.skip && h('small', null, 'пропущено'))),
          h('div', null, b.x.ua && b.x.q && h('p', null, md(b.x.q)), h('p', null, 'Правильно: ', h('b.ro', { lang: 'ro' }, right(b.x))), h('p', null, md(b.x.why)), ruleCard(b.x.rule)))))],
      h('div.row', null, btn('Ще один тест', () => grammar(box), 'pri')));
    scrollTo(0, 0);
  };
  fillEl(box, h('h1.sr', null, 'Тест з граматики'), h('div.run-h.sticky', null, tm.el, num, btn('Здати', () => { if (res.length === set.length || confirm('Здати тест зараз? Завдання без відповіді зарахуються як помилки.')) end(); }, 'quiet')), body);
  step();
}

async function oralSim(box) {
  const [d, m] = await Promise.all([load('content/oral/dialog.json'), load('content/oral/monolog.json')]);
  const qs = shuffle(d.blocks.flatMap(b => b.qs)).slice(0, 5), topic = shuffle(m.topics)[0];
  const run = h('div.runbox');
  let i = 0, good = 0;
  const finish = () => {
    log('oralexam');
    fillEl(run, h('div.done', null, h('p.done-n', null, `${good} з ${qs.length}`), h('p', null, 'Стільки запитань, за твоєю оцінкою, вийшло добре.'), h('div.row', null, link('Звірити монолог зі зразком', '#/oral/monolog/' + topic.id, 'pri'), btn('Ще одна симуляція', () => oralSim(box)))));
  };
  const talk = () => {
    const end = () => { tm.stop(); finish(); }, tm = timer(180, () => end());
    fillEl(run, h('p.ex-t', null, 'Говори вголос'), h('h2', { lang: 'ro' }, topic.title), tm.el, micBox(() => topic.parts.flatMap(p => p.s).map(s => fill(s.ro)).join(' ')), btn('Закінчити', end, 'pri wide'));
  };
  const prepare = () => {
    const tm = timer(120, () => talk());
    fillEl(run, h('p.ex-t', null, 'Частина 2: монолог'), h('h2', { lang: 'ro' }, topic.title), h('p', null, `${topic.ua}. Продумай вступ, основну частину і висновок.`), tm.el, btn('Почати говорити', () => { tm.stop(); talk(); }, 'pri wide', 'mic'));
  };
  const step = () => (i < qs.length ? fillEl(run, askCard(qs[i], i, qs.length, g => { if (g === 0) good++; i++; step(); })) : prepare());
  fillEl(box, head('Симуляція усного іспиту', 'Уяви, що перед тобою викладач. Відповідай повними реченнями.', ['#/exam', 'Пробні іспити']), run);
  step();
}
