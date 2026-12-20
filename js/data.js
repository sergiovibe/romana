// Завантаження даних і вимова.
import { buildForms } from './forms.js';
import { S } from './store.js';
const cache = {};
export function load(path) {
  return (cache[path] ||= fetch(path).then(r => {
    if (!r.ok) throw new Error(`Не вдалося завантажити ${path}`);
    return r.json();
  }).catch(e => { delete cache[path]; throw e; }));
}

export const POS = [
  ['substantive', 'Іменники'], ['verbe', 'Дієслова'], ['adjective', 'Прикметники'], ['pronume', 'Займенники'], ['numerale', 'Числівники'],
  ['prepozitii', 'Прийменники'], ['adverbe', 'Прислівники'], ['conjunctii', 'Сполучники'], ['intrebari', 'Питальні слова'], ['expresii', 'Готові фрази'], ['tari', 'Країни']];

let vp;
export const D = { forms: null, vocab: null, byId: null, pron: {}, rules: {}, topics: new Map(), num: null };

export function vocab() {
  return (vp ||= Promise.all(POS.map(([f]) => load(`data/vocab/${f}.json`))).then(a => {
    D.vocab = Object.fromEntries(POS.map(([f], i) => [f, a[i]]));
    D.byId = new Map();
    for (const [f] of POS) for (const r of D.vocab[f]) { r.pos = f; D.byId.set(r.id, r); }
    D.forms = buildForms(D.vocab);
    return D.vocab;
  }).catch(e => { vp = null; throw e; }));
}

export async function core() {
  const [pron, rules, topics, num] = await Promise.all(['data/pron.json', 'content/rules.json', 'content/topics.json', 'content/numere.json'].map(load));
  Object.assign(D, { pron, rules, num, groups: topics.groups });
  for (const g of topics.groups) for (const t of g.topics) D.topics.set(t.n, t);
}

const WORD = /[A-Za-zăâîșțĂÂÎȘȚ]+/g;
export const pronWord = w => {
  const k = w.toLowerCase();
  return D.pron[k] ?? D.forms?.get(k)?.find(e => e.pr)?.pr ?? null;
};
// скорочені слова перед дефісом і після нього: l-am, n-am, să-i
const CLITIC = { i: 'й', l: 'л', s: 'с', n: 'н', v: 'в', c: 'к', d: 'д', ș: 'ш', ț: 'ц', m: 'м' };
export function pronText(s) {
  const own = profile();
  let miss = false;
  const r = s.replace(WORD, (w, at) => {
    if (w === own.nume) return own.nume_ua;
    if (w === own.oras) return own.oras_ua;
    const p = pronWord(w) ?? (s[at - 1] === '-' || s[at + w.length] === '-' ? CLITIC[w.toLowerCase()] : w.toLowerCase() === 'i' ? 'і' : null);
    // чуже ім'я всередині речення лишаємо латиницею
    if (p == null && !(at > 0 && w[0] !== w[0].toLowerCase())) miss = true;
    return p ?? w;
  });
  return miss ? '' : r.replace(/[„”]/g, '"').replace(/[.…]+$/, '').toLowerCase();
}

// ---------- дані про себе для усних відповідей ----------
export function profile() {
  const p = S.my.profile || {}, f = S.set.g === 'f';
  return { nume: p.nume || (f ? 'Olena' : 'Andrii'), nume_ua: p.nume_ua || (f ? 'Олена' : 'Андрій'), age: +p.age || 23, oras: p.oras || 'Cernăuți', oras_ua: p.oras_ua || 'Чернівці' };
}
function years(n) {
  const N = D.num, r = N.ro;
  if (n < 20) return r['1-19'][n - 1] + ' ani';
  const t = Math.floor(n / 10) - 2, u = n % 10;
  return r.tens[t] + (u ? ' și ' + r.unit[u - 1] : '') + ' de ani';
}
function yearsUa(n) {
  const N = D.num.ua, u = n % 10, teen = n % 100 > 10 && n % 100 < 20;
  const w = n < 20 ? N['1-19'][n - 1] : N.tens[Math.floor(n / 10) - 2] + (u ? ' ' + N['1-19'][u - 1] : '');
  return w + ' ' + (!teen && u === 1 ? 'рік' : !teen && u > 1 && u < 5 ? 'роки' : 'років');
}
// {nume}, {чоловіча|жіноча форма}
export function fill(s, ua = false) {
  const p = profile(), f = S.set.g === 'f';
  return s.replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, a, b) => (f ? b : a))
    .replace(/\{(\w+)\}/g, (m, k) => ({ nume: ua ? p.nume_ua : p.nume, oras: ua ? p.oras_ua : p.oras, varsta: years(p.age), varsta_ua: yearsUa(p.age) }[k] ?? m));
}
