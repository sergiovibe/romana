// Читання вголос: які правила діють у слові, що підсвітити і які слова взяти. Без DOM, щоб перевіряти тестами.
import { normalize, strip } from './check.js';

export const READ = 15;                       // слів за один підхід і на день
const bare = s => s.toLowerCase().replace(/\u0301/g, '').replace(/[^\p{L}\s-]/gu, '').trim().split(/[\s-]+/).filter(Boolean);
const LET = /(\p{L}+)/u;

const cache = new Map();
// правила слова: keys — які діють, loan — запозичення, marked — слово з _позначеними_ місцями
export function analyse(data, r) {
  const id = r.id + '|' + r.ro;
  if (cache.has(id)) return cache.get(id);
  const a = bare(r.ro), b = bare(r.pr), same = a.length === b.length, keys = new Set();
  const loan = data.loan.some(l => a.join('-') === l || a.includes(l));
  let i = -1;
  const marked = r.ro.split(LET).map(t => {
    if (!LET.test(t)) return t;
    const w = t.toLowerCase(), pr = same ? b[++i] : b.join(' '), on = Array(t.length).fill(false);
    if (data.loan.includes(w)) return t;
    for (const x of data.rules) {
      if (x.no.includes(w) || !new RegExp(x.pr).test(pr || '')) continue;
      for (const m of w.matchAll(new RegExp(x.re, 'g'))) {
        const s = m[1] ?? m[0], from = m.index + m[0].length - s.length;
        on.fill(true, from, from + s.length);
        keys.add(x.k);
      }
    }
    return [...t].map((c, j) => (on[j] && !on[j - 1] ? '_' : '') + c + (on[j] && !on[j + 1] ? '_' : '')).join('');
  }).join('');
  const res = { keys: data.rules.map(x => x.k).filter(k => keys.has(k)), loan, marked };
  cache.set(id, res);
  return res;
}

// чи годиться слово для читання: без скорочень, пропусків і двох варіантів через риску
export const readable = r => !/[…/]|\.$/.test(r.ro) && r.ro.split(' ').length < 4;

// n слів так, щоб усі правила траплялися приблизно порівну; cnt — скільки разів кожне вже було
export function balanced(list, keysOf, n, cnt = {}) {
  const left = list.filter(r => keysOf(r).length), out = [];
  while (out.length < n && left.length) {
    let bi = 0, bs = Infinity;
    left.forEach((r, i) => { const s = Math.min(...keysOf(r).map(k => cnt[k] || 0)); if (s < bs) { bs = s; bi = i; } });
    const [r] = left.splice(bi, 1);
    out.push(r);
    for (const k of keysOf(r)) cnt[k] = (cnt[k] || 0) + 1;
  }
  return out;
}

// спершу слова, які вже є у твоїх картках (до 10), далі нові
export function pickRead(list, seen, keysOf, n) {
  const cnt = {}, a = balanced(list.filter(seen), keysOf, Math.min(n, 10), cnt);
  return [...a, ...balanced(list.filter(r => !a.includes(r)), keysOf, n - a.length, cnt)];
}

// що почув браузер: 2 — саме це слово, 1 — різниця лише у значках, 3 — записав цифрами, 0 — інше
export function heardAs(alts, ro) {
  const f = s => normalize(s).replace(/[^\p{L}\d]/gu, ''), want = f(ro), l = alts.map(f);
  if (l.includes(want)) return 2;
  if (l.some(x => strip(x) === strip(want))) return 1;
  return l.length && l.every(x => /^\d+$/.test(x)) ? 3 : 0;
}
