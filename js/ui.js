// Дрібні цеглинки інтерфейсу: елементи, розмітка тексту, підказка до слова, повідомлення.
import { D, pronText, pronWord, vocab } from './data.js';
import { speak } from './speech.js';
import { S, save } from './store.js';
import { today } from './srs.js';

export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  put(el, kids);
  return el;
}
const put = (el, kids) => { for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k); };
export const fillEl = (el, ...kids) => { el.replaceChildren(); put(el, kids); return el; };

const ICON = {
  home: '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>', book: '<path d="M12 6.5C10 5 7 4.6 4 5v13.5c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5zM12 6.5V20"/>',
  cards: '<rect x="7" y="4" width="13" height="13" rx="2"/><path d="M16.5 20H6a2 2 0 0 1-2-2V8"/>', puzzle: '<path d="M4 7h7v4H4zM14 7h6v4h-6zM4 14h4v4H4zM11 14h9v4h-9z"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', say: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  test: '<path d="M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h3"/>', chart: '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>', ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', no: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  next: '<path d="M5 12h14m-5.5-5.5L19 12l-5.5 5.5"/>', back: '<path d="M19 12H5m5.5-5.5L5 12l5.5 5.5"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>', dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01"/>'
};
export function icon(n) {
  const s = document.createElement('span');
  s.className = 'ico'; s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 24 24">${ICON[n]}</svg>`;
  return s;
}

const WORD = /([A-Za-zăâîșțĂÂÎȘȚ]+)/;
// румунський текст: кожне слово можна торкнутися
export function ro(text, { tap = true, cls = '' } = {}) {
  const el = h('span.ro', { lang: 'ro', translate: 'no', class: cls });
  let end = false;
  for (const seg of text.split('_')) {
    const box = end ? h('b.end') : el;
    for (const t of seg.split(WORD)) {
      if (!t) continue;
      if (tap && !end && WORD.test(t)) box.append(h('span.w', null, t)); else box.append(t);
    }
    if (end) el.append(box);
    end = !end;
  }
  return el;
}

// *румунська*, **жирний**, _закінчення_, {m|текст} або *m:слово* — колір роду
export function md(s) {
  const out = [];
  const re = /\*\*(.+?)\*\*|\*([^*]+)\*|\{([mfn])\|([^{}]*)\}/g;
  let i = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > i) out.push(s.slice(i, m.index));
    if (m[1]) out.push(h('b', null, md(m[1])));
    else if (m[2]) {
      const g = /^([mfn]):/.exec(m[2]);
      const t = g ? m[2].slice(2) : m[2];
      const el = ro(t.replace(/(^|[\s/])-(?=_?[a-zăâîșț])/g, '$1\u2011'), { tap: false, cls: 'tapro' + (g ? ' g-' + g[1] : '') });
      el.dataset.say = t.replace(/_/g, '');
      out.push(el);
    } else out.push(h('span', { class: 'g-' + m[3] }, m[4]));
    i = re.lastIndex;
  }
  if (i < s.length) out.push(s.slice(i));
  return out;
}

export const sayBtn = (text, cls = '') => h('button.say', { class: cls, type: 'button', 'aria-label': 'Прослухати', onclick: e => { e.stopPropagation(); speak(text); } }, icon('say'));
export const pronEl = text => { const p = pronText(text); return p ? h('span.pron', null, `[${p}]`) : null; };
// рядок: румунською + вимова + переклад
export const line = (roText, ua, { tag = 'div' } = {}) => h(tag + '.line', null, sayBtn(roText), h('div', null, ro(roText), pronEl(roText), ua && h('span.ua', null, ua)));

export const btn = (label, onclick, cls = '', ic) => h('button.btn', { class: cls, type: 'button', onclick }, ic && icon(ic), label);
export const link = (label, href, cls = '', ic) => h('a.btn', { href, class: cls }, ic && icon(ic), label);
export const bar = (v, label) => h('div.bar', { role: 'progressbar', 'aria-valuenow': Math.round(v * 100), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': label || 'Прогрес' }, h('i', { style: `width:${Math.round(v * 100)}%` }));
export const head = (title, lead, back) => h('header.head', null, back && h('a.back', { href: back[0] }, icon('back'), back[1]), h('h1', null, title), lead && h('p.lead', null, md(lead)));
export const tabs = (items, cur) => h('nav.tabs', { 'aria-label': 'Розділи' }, items.map(([k, t, href]) => h('a', { href, 'aria-current': k === cur ? 'page' : null }, t)));
export const plural = (n, a, b, c) => { const d = n % 10, t = n % 100; return d === 1 && t !== 11 ? a : d > 1 && d < 5 && (t < 12 || t > 14) ? b : c; };
export const shuffle = a => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

let toastT;
export function toast(text, action) {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastT);
  const t = h('div.toast', { role: 'status' }, h('span', null, text), action && h('button', { type: 'button', onclick: () => { t.remove(); action[1](); } }, action[0]));
  document.body.append(t);
  toastT = setTimeout(() => t.remove(), action ? 12000 : 4500);
}

// ---------- підказка до слова ----------
const closePop = () => document.querySelector('.pop')?.remove();
async function popWord(el, word, phrase) {
  closePop();
  const r = el.getBoundingClientRect();
  const pop = h('div.pop', { role: 'dialog', 'aria-label': 'Слово ' + word });
  document.body.append(pop);
  const place = () => {
    const w = pop.offsetWidth, below = r.bottom + pop.offsetHeight + 90 < innerHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    pop.style.top = (below ? r.bottom + 8 : Math.max(8, r.top - pop.offsetHeight - 8)) + 'px';
  };
  const single = !/[\s→,/]/.test(word.trim());
  fillEl(pop, h('div.pop-h', null, sayBtn(word), h('div', null, h('span.ro', { lang: 'ro' }, word), pronEl(word))));
  place();
  speak(phrase || word, { quiet: true });
  if (!single) return;
  await vocab();
  if (!pop.isConnected) return;
  const es = D.forms.get(word.toLowerCase()) || [];
  const seen = new Set();
  const top = es.filter(e => !seen.has(e.r.id) && seen.add(e.r.id)).slice(0, 3);
  if (!pronText(word) && pronWord(word)) pop.querySelector('.pop-h div').append(h('span.pron', null, `[${pronWord(word)}]`));
  for (const e of top) {
    const g = e.pos === 'substantive' ? e.r.g : '';
    pop.append(h('div.pop-e', null, h('b', null, e.r.ua), h('small', null, e.name, e.r.ro.toLowerCase() !== word.toLowerCase() ? [' · ', h('span.ro', { lang: 'ro', class: g && 'g-' + g }, e.r.ro)] : g ? [' · ', h('span', { class: 'g-' + g }, { m: 'чоловічий рід', f: 'жіночий рід', n: 'середній рід' }[g])] : '')));
  }
  const e = top[0];
  if (e) {
    const k = 'ru:' + e.r.id;
    pop.append(S.srs[k] ? h('small.pop-s', null, 'Слово вже у твоїх картках') : h('button.mini', { type: 'button', onclick: ev => { S.srs[k] = [0, today(), 0, 0]; save(); ev.target.replaceWith(h('small.pop-s', null, 'Додано в картки')); } }, 'Додати в картки'));
  }
  place();
}
document.addEventListener('click', e => {
  const t = e.target.closest?.('.w, .tapro');
  if (t) {
    const word = t.classList.contains('w') ? t.textContent : t.dataset.say;
    popWord(t, word);
  } else if (!e.target.closest?.('.pop')) closePop();
});
addEventListener('hashchange', closePop);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
addEventListener('scroll', closePop, { passive: true });

// ---------- блоки пояснень ----------
export function block(b) {
  if (typeof b === 'string') return h('p', null, md(b));
  if (b.ul) return h('ul', null, b.ul.map(x => h('li', null, md(x))));
  if (b.note) return h('p.note', null, md(b.note));
  if (b.f) return h('div.formula', null, b.f.map((x, i) => [i > 0 && h('i', null, '+'), h('span', null, /^(nu|a fi|îl)/.test(x) ? ro(x, { tap: false }) : x)]));
  if (b.ex) return h('div.lines', null, b.ex.map(x => line(x.ro, x.ua)));
  if (b.table) return h('div.tbl', { tabindex: 0 }, h('table', null, b.table.cap && h('caption', null, b.table.cap), h('thead', null, h('tr', null, b.table.head.map(x => h('th', { scope: 'col' }, x)))), h('tbody', null, b.table.rows.map(r => h('tr', null, r.map(x => h('td', null, md(x))))))));
  return null;
}
