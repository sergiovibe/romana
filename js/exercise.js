// Вправи: вибір, вставити слово, скласти з плиток, перекласти, таблиця. Кожна помилка пояснюється правилом.
import { h, md, ro, icon, btn, bar, fillEl, sayBtn, pronEl, shuffle, link } from './ui.js';
import { D, vocab } from './data.js';
import { check, normalize, others } from './check.js';
import { speak } from './speech.js';
import { S, log } from './store.js';

const NAMES = new Set(['Ana', 'Ion', 'Maria', 'Mihai', 'Suceava', 'București', 'Iași', 'România', 'Ucraina', 'Polonia']);

// поле вводу з панеллю румунських літер
export function roInput({ label, value = '', onenter, area } = {}) {
  const inp = h(area ? 'textarea.inp' : 'input.inp', { type: area ? null : 'text', rows: area ? 3 : null, 'aria-label': label || 'Відповідь румунською', placeholder: label || 'Пиши румунською', lang: 'ro', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', value,
    onkeydown: e => { if (e.key === 'Enter' && onenter && !e.isComposing) { e.preventDefault(); onenter(); } } });
  return { inp, el: h('div.inpbox', null, inp, keys(() => inp)) };
}
export const keys = get => h('div.keys', { 'aria-label': 'Румунські літери' }, ['ă', 'â', 'î', 'ș', 'ț'].map(c => h('button', { type: 'button', lang: 'ro', tabindex: -1, onpointerdown: e => e.preventDefault(), onclick: () => {
  const i = get(); if (!i || i.disabled) return;
  i.setRangeText(c, i.selectionStart, i.selectionEnd, 'end'); i.focus();
} }, c)));

export function ruleCard(id, text) {
  const r = D.rules[id];
  if (!r) return text ? h('p', null, md(text)) : null;
  const t = r.n && D.topics.get(r.n);
  return h('div.rule', null, text && h('p.rule-x', null, md(text)), h('p', null, h('b', null, r.t + '. '), md(r.x)),
    r.to ? h('a', { href: r.to }, 'Відкрити пояснення') : t?.file ? h('a', { href: '#/grammar/' + r.n }, `Тема ${r.n}: ${t.title.split(':')[0]}`) : t ? h('small', null, `Тема ${r.n} ще готується. У підручнику: ${[t.c1 && 'К1, с. ' + t.c1, t.c2 && 'К2, с. ' + t.c2].filter(Boolean).join('; ')}`) : null);
}

const MARK = { dia: 'інша літера', form: 'інша форма', typo: 'описка', extra: 'зайве', wrong: 'інше слово', miss: 'бракує', move: 'не там' };
const marks = list => h('p.marks', { lang: 'ro' }, list.map(m => h('span', { class: 'mk-' + m.s }, m.w, m.s !== 'ok' && h('small', { lang: 'uk' }, MARK[m.s]))));

// підсумок під вправою
export function feedback({ ok, dia, marks: mk, msgs = [], best, why, rule, skipBest, more = [] }) {
  return h('div.fb', { class: ok ? (dia ? 'fb-dia' : 'fb-ok') : 'fb-no', role: 'status' },
    h('div.fb-h', null, icon(ok ? 'ok' : 'no'), ok ? (dia ? 'Зараховано, але перевір літери' : 'Правильно') : 'Ще ні'),
    mk?.length && (!ok || dia) ? marks(mk) : null,
    best && (!ok || dia) && !skipBest ? h('div.best', null, sayBtn(best), h('div', null, h('small', null, 'Правильно:'), ro(best), pronEl(best))) : null,
    msgs.map(m => ruleCard(m.rule, m.x)),
    why && h('p.why', null, md(why)),
    ok && more.length > 0 && h('div.more', null, h('small', null, 'Можна сказати й так:'), more.map(t => h('div.best', null, sayBtn(t), h('div', null, ro(t), pronEl(t))))),
    !ok && !msgs.length && rule ? ruleCard(rule) : null);
}

const clean = s => s.replace(/[.,!?…„”]/g, '').replace(/\s+/g, ' ').trim();
// складання речення з плиток
export function tiles(answer, extra = [], onchange) {
  // велика літера підказала б, що слово перше, тому лишаємо її тільки в іменах
  const words = answer.split(/[.?!…]\s+/).flatMap(p => {
    const w = clean(p).split(' ');
    if (!NAMES.has(w[0])) w[0] = w[0].toLowerCase();
    return w;
  });
  const all = shuffle([...words, ...extra]).map((w, i) => ({ w, i }));
  let sel = [], locked = false;
  const out = h('div.slots', { 'aria-label': 'Твоє речення' }), bank = h('div.bank', { 'aria-label': 'Слова' });
  const draw = () => {
    fillEl(out, sel.length ? sel.map(t => h('button.tile', { type: 'button', lang: 'ro', disabled: locked, onclick: () => { sel = sel.filter(x => x !== t); draw(); } }, t.w)) : h('span.hint', null, 'Торкайся слів у правильному порядку'));
    fillEl(bank, all.map(t => h('button.tile', { type: 'button', lang: 'ro', disabled: locked || sel.includes(t), class: sel.includes(t) ? 'used' : '', onclick: () => { sel.push(t); draw(); } }, t.w)));
    onchange?.(sel.length);
  };
  draw();
  return { el: h('div', null, out, bank), get: () => sel.map(t => t.w).join(' '), lock: () => { locked = true; draw(); } };
}

/**
 * Малює вправу. done(ok) викликається після перевірки; кнопка «Далі» — справа того, хто викликав.
 * silent: пробний іспит, без пояснень і озвучення.
 */
export function exercise(x, done, { silent = false } = {}) {
  const root = h('div.ex'), foot = h('div.ex-foot'), fb = h('div');
  let finished = false;
  const finish = (r, say) => {
    if (finished) return;
    finished = true;
    foot.replaceChildren();
    if (silent) return done(r.ok, r);
    fillEl(fb, feedback({ why: x.why, rule: x.rule, ...r }));
    if (say && S.set.auto) speak(say, { quiet: true });
    done(r.ok, r);
  };
  const go = btn(silent ? 'Далі' : 'Перевірити', () => act(), 'pri');
  let act = () => {};
  const title = { choice: 'Вибери відповідь', input: 'Встав слово', order: 'Склади речення', tr: 'Переклади румунською', table: 'Заповни таблицю' }[x.t];
  root.append(h('p.ex-t', null, x.title || title));
  if (x.t === 'choice') {
    root.append(h('p.ex-q', null, md(x.q)), x.ua && h('p.ua', null, x.ua) || '');
    const full = i => (x.q.includes('___') ? x.q.replace(/\*/g, '').replace('___', x.opts[i]) : /[а-яіїєґ]/i.test(x.opts[i]) ? '' : x.opts[i]);
    const bs = new Map();
    for (const i of shuffle(x.opts.map((o, k) => k))) bs.set(i, h('button.opt', { type: 'button', lang: 'ro', onclick: () => {
      if (finished) return;
      if (silent) {                      // на іспиті вибір можна змінити до натискання «Далі»
        bs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
        go.disabled = false;
        act = () => finish({ ok: i === x.a });
        return;
      }
      bs.forEach(b => { b.disabled = true; });
      bs.get(x.a).classList.add('good');
      if (i !== x.a) bs.get(i).classList.add('bad');
      const t = full(x.a);
      finish({ ok: i === x.a }, /[а-яіїєґ=]/i.test(t) ? '' : t);
    } }, x.opts[i]));
    if (silent) { go.disabled = true; foot.append(go); }
    root.append(h('div.opts', null, [...bs.values()]));
  } else if (x.t === 'input') {
    const f = roInput({ onenter: () => act() });
    root.append(h('p.ex-q', null, md(x.q)), x.ua && h('p.ua', null, x.ua) || '', f.el);
    act = () => {
      if (!f.inp.value.trim()) return f.inp.focus();
      const r = check(f.inp.value, x.a, D.forms);
      f.inp.disabled = true;
      const whole = /\*/.test(x.q) ? x.q.replace(/\s*\(.*?\)/g, '').replace(/\*/g, '').replace('___', x.a[0]) : x.q.replace(/\s*\(.*?\)/g, '').replace('___', x.a[0]);
      finish(r, r.ok ? whole : '');
    };
    foot.append(go);
    setTimeout(() => f.inp.focus({ preventScroll: true }), 50);
  } else if (x.t === 'order') {
    const end = /[?!]$/.exec(x.ro[0])?.[0];
    const t = tiles(x.tiles || x.ro[0], x.extra, n => { go.disabled = !n; });
    root.append(h('p.ex-q', null, x.ua), t.el);
    act = () => { const r = check(t.get(), x.ro, D.forms); t.lock(); finish(r, r.ok ? r.best : ''); };
    go.disabled = true;
    foot.append(go);
  } else if (x.t === 'tr') {
    const f = roInput({ onenter: () => act(), value: x.prefill || '' });
    root.append(x.base ? h('div.base', null, x.base) : '', h('p.ex-q', null, x.ua), x.hint ? h('p.ua', null, md(x.hint)) : '', f.el);
    act = () => {
      if (!f.inp.value.trim()) return f.inp.focus();
      const r = check(f.inp.value, x.ro, D.forms);
      f.inp.disabled = true;
      if (r.ok && !r.dia) r.more = others(f.inp.value, x.ro, D.forms).slice(0, 2);
      finish(r, r.ok ? r.best : '');
    };
    foot.append(go);
    setTimeout(() => { f.inp.focus({ preventScroll: true }); f.inp.setSelectionRange(f.inp.value.length, f.inp.value.length); }, 50);
  } else if (x.t === 'table') {
    let last;
    const rows = x.rows.map(([l, a]) => ({ a, inp: h('input.inp', { type: 'text', 'aria-label': l, lang: 'ro', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', onfocus: e => { last = e.target; } }), l, res: h('span.cell-r') }));
    rows.forEach((r, i) => r.inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); rows[i + 1] ? rows[i + 1].inp.focus() : act(); } }));
    root.append(h('p.ex-q', null, md(x.q)), h('div.fill', null, rows.map(r => h('label', null, h('span.ro', { lang: 'ro' }, r.l), r.inp, r.res))), keys(() => last || rows[0].inp));
    act = () => {
      if (rows.every(r => !r.inp.value.trim())) return rows[0].inp.focus();
      let bad = 0, dia = 0;
      for (const r of rows) {
        const c = check(r.inp.value, r.a, D.forms);
        const same = normalize(r.inp.value) === normalize(r.a);
        r.inp.disabled = true;
        r.inp.classList.add(same ? 'good' : c.ok ? 'dia' : 'bad');
        if (!c.ok) bad++; else if (!same) dia++;
        if (!same) r.res.append(h('b', { lang: 'ro' }, r.a));
      }
      finish({ ok: !bad, dia: !bad && dia > 0, msgs: [] });
    };
    foot.append(go);
  }
  root.append(foot, fb);
  return root;
}

// прокручує так, щоб було видно початок пояснення, а якщо вміщається, то й кнопку під ним
export function showResult(box, foot) {
  requestAnimationFrame(() => {
    const fb = box.querySelector('.fb');
    if (!fb) return;
    const free = innerHeight - 72 - 80, tall = foot.getBoundingClientRect().bottom - fb.getBoundingClientRect().top > free;
    (tall ? fb : foot).scrollIntoView({ block: tall ? 'start' : 'nearest' });
  });
}

/** Серія вправ: помилкові повертаються в кінець черги. onEnd(частка правильних з першого разу) */
export async function runner(box, list, { onEnd, onItem, back, again, againText = 'Ще раз', endText, repeat = true } = {}) {
  await vocab();
  const queue = list.map((x, i) => ({ x, i, first: true }));
  let right = 0, pos = 0;
  const total = list.length;
  const step = () => {
    const it = queue[pos];
    if (!it) return end();
    const next = btn('Далі', () => { pos++; step(); }, 'pri', 'next');
    const foot = h('div.ex-next');
    fillEl(box, h('div.run-h', null, bar(Math.min(1, pos / queue.length), 'Пройдено вправ'), h('small', null, it.first ? `${Math.min(it.i + 1, total)} з ${total}` : 'Повтор помилки')),
      exercise(it.x, (ok, r) => {
        if (it.first) { if (ok) right++; onItem?.(it.x, ok, r); log('ex'); }
        if (!ok && repeat && queue.length < total * 3) queue.push({ x: it.x, i: it.i, first: false });
        foot.append(next);
        next.focus({ preventScroll: true });
        showResult(box, foot);
      }), foot);
    box.scrollIntoView({ block: 'start' });
  };
  const end = () => {
    const share = total ? right / total : 0;
    onEnd?.(share, right);
    fillEl(box, h('div.done', null, h('p.done-n', null, `${right} з ${total}`), h('p', null, endText ? endText(share) : share === 1 ? 'Усе правильно з першого разу.' : share >= 0.7 ? 'Добре. Помилки вже виправлено в повторах.' : 'Варто перечитати пояснення і пройти ще раз.'),
      h('div.row', null, again && btn(againText, again, 'pri'), back && link(back[1], back[0]))));
  };
  step();
}
