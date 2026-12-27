import { h, fillEl, head, icon, ro, line, sayBtn, btn, plural, link } from '../ui.js';
import { load, vocab, fill, POS } from '../data.js';
import { strip } from '../check.js';
import { PERS_UA } from '../forms.js';
import { S, save } from '../store.js';
import { today, isLearned } from '../srs.js';

const G = { m: 'чоловічий', f: 'жіночий', n: 'середній' };
const GR = { I: 'I дієвідміна', II: 'II дієвідміна', III: 'III дієвідміна', IV: 'IV дієвідміна', neregulat: 'неправильне' };
const flat = s => strip(s.normalize('NFC').toLowerCase().replace(/ş/g, 'ș').replace(/ţ/g, 'ț'));

// показує, чим форма відрізняється від основи: спільний початок звичайний, решта кольорова
function diff(base, form) {
  let i = 0;
  while (i < base.length && base[i] === form[i]) i++;
  if (i === form.length) return form;
  return `${form.slice(0, i)}_${form.slice(i)}_`;
}
const cell = (label, form, pr, base) => h('div.cellf', null, h('small', null, label), form ? [ro(base ? diff(base, form) : form, { tap: false }), pr && h('span.pron', null, `[${pr}]`)] : h('span.mut', null, 'нема'));

// приклади речень: файл завантажується, коли відкрито перше слово
export function examples(r) {
  const el = h('div.lines.w-ex', { hidden: true });
  load('content/examples.json').then(x => {
    if (!x[r.id]) return;
    fillEl(el, x[r.id].map(([a, b]) => line(fill(a), fill(b, true))));
    el.hidden = false;
  }).catch(() => {});
  return el;
}

function card(r) {
  const k = 'ru:' + r.id;
  const p = r.pos;
  const src = r.src.map(s => `${s.b === 'c1' ? 'К1' : 'К2'}, с. ${s.p}`).join('; ');
  const body = [];
  if (p === 'substantive') body.push(h('div.forms', null, cell('однина', r.ro, r.pr), cell('множина', r.pl, r.prpl, r.ro), cell('однина з артиклем', r.sgd, r.prd, r.ro), cell('множина з артиклем', r.pld, r.prpd, r.pl || r.ro)));
  if (p === 'verbe') {
    const L = r.prez.map((f, i) => f && cell(PERS_UA[i], f, r.prprez[i]));
    body.push(h('p.mut', null, [GR[r.gr], r.tip && `тип ${r.tip.split('-')[1]}`].filter(Boolean).join(', ')), h('div.forms', null, L),
      h('div.forms', null, cell('він / вони після să', 'să ' + r.conj, r.prconj), cell('дієприкметник', r.part, r.prpart), cell('минулий час, я', (r.refl === 'ac' ? 'm-am ' : r.refl === 'dat' ? 'mi-am ' : 'am ') + r.part)));
  }
  if (p === 'adjective') {
    body.push(h('div.forms', null, ['чол. однина', 'жін. однина', 'чол. множина', 'жін. множина'].map((l, i) => cell(l, r.forme[i], r.prf[i], i ? r.ro : null))),
      h('p.mut', null, 'Середній рід: в однині ', ro(r.forme[0], { tap: false }), ', у множині ', ro(r.forme[3], { tap: false }), '.'));
  }
  if (p === 'tari') body.push(h('div.forms', null, cell('він', r.m), cell('вона', r.f), cell('мова', r.limba)));
  const c = S.srs[k];
  return h('div.w-body', null, examples(r), body, h('p.src', null, r.extra ? 'Додатково, у книгах нема' : src),
    c ? h('p.mut', null, isLearned(S.srs['ur:' + r.id]) ? 'Слово вивчено: ти вже набираєш його сам.' : isLearned(c) ? 'Слово впізнаєш. Далі тренажер попросить набрати його румунською.' : 'Слово у твоїх картках.') : h('button.mini', { type: 'button', onclick: e => { S.srs[k] = [0, today(), 0, 0]; save(); e.target.replaceWith(h('p.mut', null, 'Додано в картки.')); } }, 'Додати в картки'));
}

export function wordRow(r) {
  const g = r.pos === 'substantive' ? r.g : '';
  const d = h('details', null, h('summary', null, h('span.w-ro', null, h('span.ro', { lang: 'ro', class: g && 'g-' + g }, r.ro), h('span.pron', null, `[${r.pr}]`)), h('span.ua', null, r.ua), g && h('abbr.gen', { class: 'g-' + g, title: G[g] + ' рід' }, { m: 'ч', f: 'ж', n: 'с' }[g])));
  d.addEventListener('toggle', () => { if (d.open && !d.querySelector('.w-body')) d.append(card(r)); });
  return h('div.word', { class: g && 'b-' + g }, d, sayBtn(r.ro));
}

// спершу слова розділів 1–18, а вступ і граматичні терміни — в кінці
const place = r => { const s = r.src.find(x => x.b === 'c1' && x.u > 0 && x.u < 19); return s ? s.p : 1000 + (r.src[0]?.p || 0); };
const st = { pos: 'substantive', q: '', book: '', unit: '', g: '' };
export async function words(box) {
  const [V, units] = await Promise.all([vocab(), load('content/units.json')]);
  const total = POS.reduce((n, [f]) => n + V[f].length, 0);
  const listEl = h('div.wlist'), info = h('p.mut', { role: 'status' }), more = h('div');
  const tabEl = h('div.tabs.scroll', { role: 'tablist', 'aria-label': 'Частини мови' });
  let shown = 60, found = [];
  const render = () => {
    fillEl(listEl, found.slice(0, shown).map(wordRow));
    fillEl(more, found.length > shown && btn(`Показати ще ${Math.min(60, found.length - shown)}`, () => { shown += 60; render(); }, 'wide'));
  };
  const run = () => {
    shown = 60;
    const q = flat(st.q.trim()), src = r => (!st.book || (st.book === 'both' ? r.src.some(s => s.b === 'c1') && r.src.some(s => s.b === 'c2') : r.src.some(s => s.b === st.book))) && (st.unit === '' || r.src.some(s => s.b === 'c1' && s.u === +st.unit));
    const pool = q ? POS.flatMap(([f]) => V[f]) : V[st.pos];
    const score = r => {
      const a = flat(r.ro).replace(/^a (se |-si )?/, ''), u = r.ua.toLowerCase();
      if (a === q || u === q) return 0;
      if (a.startsWith(q) || u.startsWith(q)) return 1;
      if (Object.values(r).some(v => (Array.isArray(v) ? v : [v]).some(x => typeof x === 'string' && flat(x) === q))) return 1;
      return a.includes(q) || u.includes(q) ? 2 : 9;
    };
    found = pool.filter(r => src(r) && (!st.g || r.pos !== 'substantive' || r.g === st.g));
    if (!q) found.sort((a, b) => place(a) - place(b));
    else found = found.map(r => [score(r), r]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].ro.length - b[1].ro.length).map(x => x[1]);
    info.textContent = found.length ? `${found.length} ${plural(found.length, 'слово', 'слова', 'слів')}${q ? ' у всьому словнику' : ''}` : 'Нічого не знайдено. Спробуй коротше слово або зніми фільтри.';
    fillEl(tabEl, POS.map(([f, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(!q && f === st.pos), onclick: () => { st.pos = f; st.q = inp.value = ''; run(); } }, t)));
    tabEl.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    render();
  };
  let tm;
  const inp = h('input.inp', { type: 'search', placeholder: 'Шукати румунською або українською', 'aria-label': 'Пошук у словнику', value: st.q, oninput: () => { clearTimeout(tm); tm = setTimeout(() => { st.q = inp.value; run(); }, 120); } });
  const sel = (key, label, opts) => h('label.sel', null, h('small', null, label), h('select', { onchange: e => { st[key] = e.target.value; run(); } }, opts.map(([v, t]) => h('option', { value: v, selected: String(st[key]) === String(v) }, t))));
  fillEl(box, head('Словник', `${total} слів і фраз з обох підручників. Торкнися слова, щоб побачити всі форми.`),
    h('div.row', null, link('Вчити картками', '#/train/day', 'pri', 'cards'), link('Читати вголос', '#/train/cit', '', 'mic')),
    h('div.search', null, inp),
    h('details.filters', { open: !!(st.book || st.unit !== '' || st.g) }, h('summary', null, icon('filter'), 'Фільтри'), h('div.fgrid', null,
      sel('book', 'Підручник', [['', 'Обидва'], ['both', 'Є в обох, вчити першими'], ['c1', 'К1, Dafinoiu'], ['c2', 'К2, Sterpu']]),
      sel('unit', 'Розділ К1', [['', 'Усі'], ...units.map(u => [u.u, `${u.u}. ${u.title}`])]),
      sel('g', 'Рід іменника', [['', 'Усі'], ['m', 'чоловічий'], ['f', 'жіночий'], ['n', 'середній']]))),
    tabEl, info, listEl, more);
  run();
}
