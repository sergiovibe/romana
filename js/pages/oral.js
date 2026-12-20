import { h, fillEl, head, tabs, ro, sayBtn, pronEl, line, btn, bar, icon, shuffle, link } from '../ui.js';
import { load, fill, profile } from '../data.js';
import { S, save, log } from '../store.js';
import { speak, listen, canListen, stop } from '../speech.js';
import { strip, normalize } from '../check.js';
import { keys } from '../exercise.js';

const TABS = [['dialog', 'Діалог, 19 січня', '#/oral/dialog'], ['monolog', 'Монолог, 20 січня', '#/oral/monolog'], ['rescue', 'Рятівні фрази', '#/oral/rescue']];
export function oral(box, [tab, a]) {
  if (tab === 'rescue') return rescue(box);
  if (tab === 'monolog') return a ? mono(box, a) : monos(box);
  return a ? drill(box) : dialog(box);
}
const top = (cur, lead) => [head('Усні іспити', lead), tabs(TABS, cur)];

let profileOpen = false;
// дані про себе: підставляються у зразки, лишаються на цьому пристрої
function profileForm(redraw) {
  const p = profile();
  const set = (k, v) => { (S.my.profile ||= {})[k] = v.trim(); save(); redraw(); };
  const text = (k, label) => h('label.sel', null, h('small', null, label), h('input.inp', { type: 'text', value: p[k], autocomplete: 'off', onchange: e => set(k, e.target.value) }));
  return h('details.filters', { open: profileOpen, ontoggle: e => { profileOpen = e.target.open; } }, h('summary', null, icon('filter'), h('span', null, 'Підставити свої дані', h('small', null, `${p.nume}, ${p.age}, ${p.oras}`))),
    h('div.seg', { role: 'radiogroup', 'aria-label': 'Я кажу про себе' }, [['m', 'я — чоловік'], ['f', 'я — жінка']].map(([g, t]) =>
      h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.set.g === g), onclick: () => { S.set.g = g; save(); redraw(); } }, t))),
    h('div.fgrid', null, text('nume', 'Ім\'я латиницею'), text('nume_ua', 'Ім\'я українською'),
      h('label.sel', null, h('small', null, 'Скільки років'), h('input.inp', { type: 'number', inputmode: 'numeric', min: 1, max: 99, value: p.age, onchange: e => { const n = Math.round(+e.target.value); set('age', String(n >= 1 && n <= 99 ? n : p.age)); } })),
      text('oras', 'Місто латиницею'), text('oras_ua', 'Місто українською')),
    h('p.mut', null, 'Ці дані зберігаються лише на твоєму пристрої.'));
}

const answer = a => line(fill(a.ro), fill(a.ua, true));

async function dialog(box) {
  const x = await load('content/oral/dialog.json');
  const draw = () => fillEl(box, top('dialog', 'Викладач питає, ти відповідаєш. Спершу прочитай зразки, потім тренуйся вголос.'),
    profileForm(draw), link('Тренуватися вголос', '#/oral/dialog/go', 'pri wide', 'mic'),
    x.blocks.map(b => h('section', null, h('h2', null, b.title), b.qs.map((q, i) =>
      h('details.qa', null, h('summary', null, h('span.num', null, String(i + 1)), h('span', null, h('span.ro', { lang: 'ro' }, q.ro), h('small', null, q.ua))),
        h('div.lines', null, line(q.ro, q.ua), h('p.mut', null, 'Зразки: від простого до довшого'), q.a.map(answer),
          h('p.tplq', null, h('small', null, 'Заготовка: '), ro(q.t.replace(/_+/g, '…'), { tap: false })), mine(q)))))),
    h('p.mut', null, `Готуються: ${x.soon.join(', ')}.`));
  draw();
}

function mine(q) {
  const t = h('textarea.inp', { rows: 2, lang: 'ro', 'aria-label': 'Моя відповідь', placeholder: 'Моя відповідь', spellcheck: 'false', value: S.my[q.id] || '', oninput: () => { S.my[q.id] = t.value; save(); } });
  return h('div.inpbox', null, t, keys(() => t));
}

// мікрофон: показує, що почув браузер, і скільки слів зразка прозвучало
export function micBox(model) {
  if (!canListen) return h('p.mut', null, 'Цей браузер не розпізнає мовлення. Говори вголос і порівнюй зі зразком. Розпізнавання є у Chrome та Edge.');
  let s = null;
  const out = h('div', { role: 'status' });
  const b = btn('Увімкнути мікрофон', async () => {
    if (s) return s.stop();
    stop();
    b.lastChild.textContent = 'Зупинити';
    b.classList.add('rec');
    fillEl(out, h('p.mut', null, 'Слухаю. Говори румунською.'));
    try {
      s = listen(t => fillEl(out, h('p.heard', { lang: 'ro' }, t)));
      const t = await s.done;
      if (!t) fillEl(out, h('p.mut', null, 'Нічого не почуто. Спробуй ще раз.'));
      else {
        const said = new Set(normalize(t).split(' ').map(strip));
        const want = normalize(model()).split(' ').filter(w => w.length > 2);
        const hit = want.filter(w => said.has(strip(w))).length;
        fillEl(out, h('p', null, h('small', null, 'Почуто: '), h('span.heard', { lang: 'ro' }, t)), h('p.mut', null, `Слів зі зразка: ${hit} з ${want.length}. Твоя відповідь може бути й іншою.`));
      }
    } catch (e) { fillEl(out, h('p.warn', null, e.message || 'Мікрофон не запустився.')); }
    s = null;
    b.lastChild.textContent = 'Увімкнути мікрофон';
    b.classList.remove('rec');
  }, '', 'mic');
  return h('div.mic', null, b, out);
}

// одне запитання: послухати, відповісти вголос, звірити зі зразком. next(0 — добре, 1 — повторити)
export function askCard(q, n, total, next) {
  const qt = fill(q.ro), model = h('div'), foot = h('div.ex-next');
  const text = h('div.ask-q', { hidden: true }, ro(qt), h('span.ua', null, q.ua));
  speak(qt);
  const rate = g => { const r = (S.oral[q.id] ||= [0, 0]); r[g]++; save(); log('oral'); next(g); };
  const eye = btn('Показати текст', () => { text.hidden = false; eye.remove(); }, '', 'eye');
  const reveal = btn('Показати зразок', () => {
    reveal.remove(); eye.remove(); text.hidden = false;
    const own = S.my[q.id]?.trim();
    fillEl(model, h('h3', null, 'Зразок відповіді'), h('div.lines', null, q.a.map(answer), own && h('div.line', null, sayBtn(own), h('div', null, h('small', null, 'Моя відповідь'), ro(own)))));
    fillEl(foot, h('p', null, 'Як вийшло?'), h('div.rate', null, btn('Ще повторити', () => rate(1), 'r0'), btn('Добре', () => rate(0), 'r2')));
    foot.scrollIntoView({ block: 'nearest' });
  }, 'wide', 'eye');
  return h('div.ask', null, h('div.run-h', null, bar(n / total, 'Пройдено запитань'), h('small', null, `${n + 1} з ${total}`)),
    h('p.ex-t', null, 'Послухай запитання і відповідай уголос'),
    h('div.row', null, btn('Слухати', () => speak(qt), 'pri', 'say'), btn('Повільно', () => speak(qt, { rate: 0.6 })), eye),
    text, micBox(() => fill(q.a[q.a.length - 1].ro)), reveal, model, foot);
}

async function drill(box) {
  const x = await load('content/oral/dialog.json');
  const w = q => { const r = S.oral[q.id]; return r ? r[0] - r[1] * 2 : -1; };
  const qs = shuffle(x.blocks.flatMap(b => b.qs)).sort((a, b) => w(a) - w(b)).slice(0, 5);
  const run = h('div.runbox');
  let i = 0;
  const step = () => (i < qs.length
    ? fillEl(run, askCard(qs[i], i, qs.length, () => { i++; step(); }))
    : fillEl(run, h('div.done', null, h('p.done-n', null, 'Готово'), h('p', null, 'П\'ять запитань пройдено. Складні повернуться першими.'), h('div.row', null, btn('Ще п\'ять', () => drill(box), 'pri'), link('До запитань', '#/oral/dialog')))));
  fillEl(box, head('Тренування діалогу', '', ['#/oral/dialog', 'Усі запитання']), run);
  step();
}

// ---------- монолог ----------
async function monos(box) {
  const x = await load('content/oral/monolog.json');
  fillEl(box, top('monolog', 'Текст на 12–15 речень: вступ, основна частина, висновок. Вивчай крок за кроком.'),
    h('ul.topics', null, x.topics.map((t, i) => h('li', null, h('a', { href: '#/oral/monolog/' + t.id }, h('span.num', null, String(i + 1)), h('span', null, h('b', { lang: 'ro' }, t.title), h('small', null, t.ua)), icon('next')))),
      x.soon.map(t => h('li.soon', null, h('div', null, h('span.num'), h('span', null, h('b', { lang: 'ro' }, t)), h('small.tag', null, 'готується'))))));
}

const STEPS = [['Читаю', 'Увесь текст. Слухай і повторюй за голосом.'], ['Частина слів', 'Кожне четверте слово сховане. Кажи речення повністю.'], ['Половина', 'Сховано кожне друге слово.'], ['Перші літери', 'Лишилися перші літери.'], ['Ключі', 'Лише опорні слова кожного речення.'], ['Напам\'ять', 'Тільки переклад українською.']];
// ховає слова залежно від кроку; i зсуває рахунок, щоб у кожному реченні ховалися різні слова
export function hideWords(text, lv, i = 0) {
  let k = i;
  return text.replace(/[A-Za-zăâîșțĂÂÎȘȚ]+/g, w => {
    k++;
    const off = lv === 1 ? k % 4 === 0 : lv === 2 ? k % 2 === 0 : true;
    if (!off || w.length < 2) return w;
    return lv === 3 ? w[0] + '·'.repeat(Math.min(6, w.length - 1)) : '·'.repeat(Math.min(8, w.length));
  });
}

async function mono(box, id) {
  const x = await load('content/oral/monolog.json'), t = x.topics.find(q => q.id === id);
  if (!t) return monos(box);
  const key = 'm:' + id, all = t.parts.flatMap(p => p.s);
  let lv = S.oral[key]?.lv || 0, playing = false;
  const body = h('div');
  const sentence = (s, i) => {
    const text = fill(s.ro), ua = h('span.ua', null, fill(s.ua, true));
    if (lv === 0) return line(text, fill(s.ua, true));
    const part = lv === 4 ? s.k : lv === 5 ? '' : hideWords(text, lv, i);
    const inner = h('div');
    let open = false;
    const draw = () => fillEl(inner, open ? [ro(text), pronEl(text)] : part && h('span.ro', { lang: 'ro' }, part), ua);
    draw();
    return h('div.line', null, h('button.say', { type: 'button', 'aria-label': 'Показати або сховати речення', onclick: () => { open = !open; draw(); if (open) speak(text, { quiet: true }); } }, icon('eye')), inner);
  };
  const seg = h('div.seg.scroll', { role: 'radiogroup', 'aria-label': 'Крок запам\'ятовування' }, STEPS.map(([n], k) => h('button', { type: 'button', role: 'radio', onclick: () => go(k) }, n)));
  const draw = () => {
    let i = 0;
    const done = btn('Вийшло розповісти', () => { log('mono'); S.oral[key] = { lv, ok: Date.now() }; save(); location.hash = '#/oral/monolog'; }, lv === 5 ? 'pri' : '', 'ok');
    fillEl(body, h('p.mut', null, STEPS[lv][1]), t.parts.map(p => h('section', null, h('h2', null, p.h), h('div.lines', null, p.s.map(s => sentence(s, i++))))),
      lv > 0 && micBox(() => all.map(s => fill(s.ro)).join(' ')),
      h('div.row', null, lv < 5 && btn('Наступний крок', () => go(lv + 1), 'pri', 'next'), done));
    seg.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-checked', String(k === lv)));
  };
  const go = n => { lv = n; S.oral[key] = { ...S.oral[key], lv }; save(); draw(); seg.scrollIntoView({ block: 'start' }); };
  const play = btn('Слухати все', async () => {
    if (playing) { playing = false; stop(); play.lastChild.textContent = 'Слухати все'; return; }
    playing = true;
    play.lastChild.textContent = 'Зупинити';
    for (const s of all) {
      if (!playing || !play.isConnected) break;
      if (!await speak(fill(s.ro))) break;
      await new Promise(r => setTimeout(r, 500));
    }
    playing = false;
    play.lastChild.textContent = 'Слухати все';
  }, '', 'say');
  const start = () => { fillEl(box, head(t.title, t.ua, ['#/oral/monolog', 'Усі монологи']), profileForm(start), h('div.row', null, play), seg, body); draw(); };
  start();
}

async function rescue(box) {
  const x = await load('content/oral/rescue.json');
  fillEl(box, top('rescue', 'Вивчи їх першими. Пауза з такою фразою виглядає краще, ніж мовчання.'), x.map(g => h('section', null, h('h2', null, g.h), h('div.lines', null, g.s.map(s => line(s.ro, s.ua))))));
}
