// Перевірка набраної відповіді: що саме не так і яке правило порушено. Без DOM, тому тестується в node.
import { persons } from './forms.js';

const DIA = { ă: 'a', â: 'a', î: 'i', ș: 's', ț: 't' };
const LOOK = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', к: 'k', м: 'm', т: 't', н: 'h', в: 'b' };
const PRON = { eu: 'eu', tu: 'tu', el: 'el', ea: 'el', noi: 'noi', voi: 'voi', dumneavoastră: 'voi', ei: 'ei', ele: 'ei' };
const INDEF = new Set(['un', 'o', 'niște']);
const PREP = new Set(['la', 'în', 'din', 'de', 'pe', 'cu', 'pentru', 'lângă', 'despre', 'după', 'prin', 'spre', 'fără', 'sub', 'între', 'către', 'peste']);
const CONJ = new Set(['și', 'dar', 'iar', 'sau', 'că', 'care', 'când', 'dacă', 'deci', 'fiindcă', 'însă', 'ci']);
const CLIT = new Set(['mă', 'te', 'îl', 'o', 'ne', 'vă', 'îi', 'le', 'îmi', 'îți', 'își', 'se']);
const NUM = { 20: ['douăzeci'], 30: ['treizeci'] };

export const strip = s => s.replace(/[ăâîșț]/g, c => DIA[c]);

export function normalize(s) {
  return s.normalize('NFC').toLowerCase()
    .replace(/ş/g, 'ș').replace(/ţ/g, 'ț').replace(/[ãǎ]/g, 'ă')
    .replace(/[’‘`´]/g, "'")
    .replace(/[a-zăâîșț]*[а-яіїєґ]+[a-zăâîșț]*/g, w => (/[a-zăâîșț]/.test(w) ? w.replace(/[а-яіїєґ]/g, c => LOOK[c] || c) : w))
    .replace(/\b(nu|n|s|m|v|i|l|mi|ți|și)\s*[-–]\s*(?=[a-zăâîșț])/g, '$1-')
    .replace(/[^a-zăâîșț0-9а-яіїєґ'\-\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// скорочення, які означають те саме: nu-l = nu îl, e = este
const SHORT = [[/(^| )nu-l(?= |$)/g, '$1nu îl'], [/(^| )nu-mi(?= |$)/g, '$1nu îmi'], [/(^| )nu-ți(?= |$)/g, '$1nu îți'], [/(^| )nu-i(?= |$)/g, '$1nu îi'],
  [/(^| )n-(?=a)/g, '$1nu '], [/(^| )e(?= |$)/g, '$1este']];
export function tokens(s) {
  let t = normalize(s);
  for (const [a, b] of SHORT) t = t.replace(a, b);
  return t.split(' ').filter(Boolean).flatMap(w => NUM[w] || [w]);
}

function align(u, m, same) {
  const n = u.length, k = m.length;
  const d = Array.from({ length: n + 1 }, () => new Array(k + 1).fill(0));
  for (let i = 0; i <= n; i++) d[i][0] = i;
  for (let j = 0; j <= k; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= k; j++)
    d[i][j] = Math.min(d[i - 1][j - 1] + same(u[i - 1], m[j - 1]), d[i - 1][j] + 1, d[i][j - 1] + 1);
  const out = [];
  let i = n, j = k;
  while (i || j) {
    const c = i && j ? same(u[i - 1], m[j - 1]) : 9;
    if (i && j && Math.abs(d[i][j] - d[i - 1][j - 1] - c) < 1e-9) { out.unshift([u[--i], m[--j]]); }
    else if (i && Math.abs(d[i][j] - d[i - 1][j] - 1) < 1e-9) out.unshift([u[--i], null]);
    else out.unshift([null, m[--j]]);
  }
  return { cost: d[n][k], pairs: out };
}

const lev = (a, b) => align([...a], [...b], (x, y) => (x === y ? 0 : 1)).cost;
const lemmas = (forms, w) => new Set((forms?.get(w) || []).map(e => e.r.id));
// спільна основна форма двох слів (або null)
const sameLemma = (forms, a, b) => { const l = lemmas(forms, a); for (const x of lemmas(forms, b)) if (l.has(x)) return x; return null; };

function wordCost(forms) {
  return (a, b) => {
    if (a === b) return 0;
    if (strip(a) === strip(b)) return 0.1;
    if (sameLemma(forms, a, b)) return 0.4;
    if (a.length > 3 && lev(strip(a), strip(b)) <= 2) return 0.6;
    return 1.2;
  };
}

// «Sunt student» = «Eu sunt student»: займенник на початку можна додати або прибрати, якщо особа та сама
function dropPronoun(t, forms) {
  if (!(t[0] in PRON) || t.length < 2) return t;
  let i = 1;
  while (t[i] === 'nu' || CLIT.has(t[i])) i++;
  const p = persons(forms, t[i]);
  return !p.size || p.has(PRON[t[0]]) ? t.slice(1) : t;
}

const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Повертає { ok, dia, best, marks:[{w, s}], msgs:[{rule, x}] }
 * s: ok | dia | form | typo | extra | wrong | miss | move
 */
export function check(input, answers, forms) {
  const list = Array.isArray(answers) ? answers : [answers];
  const u0 = tokens(input);
  if (!u0.length) return { ok: false, empty: true, best: list[0], marks: [], msgs: [] };
  for (const a of list) {
    const m = tokens(a);
    if (eq(u0, m) || (eq(dropPronoun(u0, forms), dropPronoun(m, forms)) && !(u0[0] in PRON && m[0] in PRON && u0[0] !== m[0])))
      return { ok: true, best: a, marks: u0.map(w => ({ w, s: 'ok' })), msgs: [] };
  }
  const sorted = t => t.map(strip).sort().join(' ');
  // ті самі слова, інший порядок
  for (const a of list) for (const [u, m] of [[u0, tokens(a)], [dropPronoun(u0, forms), tokens(a)], [u0, dropPronoun(tokens(a), forms)]])
    if (sorted(u) === sorted(m) && u.map(strip).join() !== m.map(strip).join()) return moved(u, m, a, forms);
  const cost = wordCost(forms);
  let best = null;
  for (const a of list) {
    const m0 = tokens(a);
    let u = u0, m = m0;
    // займенник є лише з одного боку: порівнюємо без нього
    if (u0[0] in PRON && !(m0[0] in PRON)) u = dropPronoun(u0, forms);
    if (m0[0] in PRON && !(u0[0] in PRON)) m = m0.slice(1);
    const r = align(u, m, cost);
    if (!best || r.cost < best.cost) best = { ...r, a, u, m };
  }
  const res = { ok: false, best: best.a, marks: [], msgs: [] };
  const say = (rule, x) => { if (!res.msgs.some(q => q.rule === rule && q.x === x)) res.msgs.push({ rule, x }); };
  let onlyDia = true;
  // людина без румунської клавіатури пише все без значків: тоді «casa» замість «casă» — не помилка у формі
  const lazy = !/[ăâîșț]/.test(best.u.join('')) && best.m.filter(w => /[ăâîșț]/.test(w)).length > 1;
  for (const [a, b] of best.pairs) {
    if (a === b) { res.marks.push({ w: a, s: 'ok' }); continue; }
    if (a && b && strip(a) === strip(b) && (lazy || !sameLemma(forms, a, b))) {
      res.marks.push({ w: a, s: 'dia' });
      say('diacritic', diaText(a, b));
      continue;
    }
    onlyDia = false;
    if (a && b) pair(a, b, forms, res, say, best);
    else if (b) { res.marks.push({ w: b, s: 'miss' }); missing(b, forms, say, best); }
    else { res.marks.push({ w: a, s: 'extra' }); extra(a, forms, say, best); }
  }
  if (onlyDia) { res.ok = true; res.dia = true; }
  // забагато помилок одразу: показуємо три найважливіші, решту видно у зразку
  res.msgs.sort((a, b) => VAGUE.has(a.rule) - VAGUE.has(b.rule));
  res.msgs.length = Math.min(3, res.msgs.length);
  return res;
}
const VAGUE = new Set(['word', 'extra', 'missing', 'diacritic', 'spelling']);

function moved(u, m, best, forms) {
  const nu = u.indexOf('nu'), adj = adjBefore(u, m, forms);
  const msg = nu >= 0 && u[nu + 1] !== m[m.indexOf('nu') + 1] && u.filter(w => w !== 'nu').join() === m.filter(w => w !== 'nu').join() ? ['nu', 'Слова правильні, але *nu* стоїть не там.']
    : adj ? ['adj-after', `*${adj[0]}* має стояти після *${adj[1]}*.`] : ['order', 'Усі слова правильні, але порядок інший.'];
  return { ok: false, best, marks: u.map((w, i) => ({ w, s: w === m[i] ? 'ok' : 'move' })), msgs: [{ rule: msg[0], x: msg[1] }] };
}

function diaText(a, b) {
  const d = [];
  for (let i = 0; i < b.length; i++) if (a[i] !== b[i] && !d.includes(b[i])) d.push(b[i]);
  return `Пишемо *${b}*, а не «${a}». Зверни увагу на ${d.length > 1 ? 'літери' : 'літеру'} *${d.join(', ')}*.`;
}

function adjBefore(u, m, forms) {
  for (let i = 0; i < u.length - 1; i++) {
    const a = forms?.get(u[i]), n = forms?.get(u[i + 1]);
    if (a?.some(e => e.pos === 'adjective') && n?.some(e => e.pos === 'substantive') && m.indexOf(u[i]) > m.indexOf(u[i + 1])) return [u[i], u[i + 1]];
  }
  return null;
}

const has = (forms, w, pos) => (forms?.get(w) || []).some(e => e.pos === pos);

function pair(a, b, forms, res, say, best) {
  const id = sameLemma(forms, a, b);
  if (id) {
    res.marks.push({ w: a, s: 'form' });
    const ea = forms.get(a).find(e => e.r.id === id), eb = forms.get(b).find(e => e.r.id === id);
    if (eb.pos === 'verbe') {
      const rule = eb.r.inf === 'fi' ? 'fi-form' : eb.r.inf === 'avea' ? 'avea-form' : eb.r.inf === 'plăcea' ? 'place' : ea.feat === 'inf' && best.m.includes('să') ? 'sa' : 'verb-form';
      say(rule, `Дієслово правильне, форма інша: *${a}* — ${ea.name.split(' —')[0]}, а тут потрібне *${b}* — ${eb.name.split(' —')[0]}.`);
    } else if (eb.pos === 'substantive') {
      const art = eb.feat === 'sgd' || eb.feat === 'pld';
      const prep = !art && (ea.feat === 'sgd' || ea.feat === 'pld') && PREP.has(best.m[best.m.indexOf(b) - 1]);
      const rule = prep ? 'art-prep' : eb.feat === 'pld' ? 'art-pl' : eb.feat === 'sgd' ? (eb.r.g === 'f' ? 'art-f' : 'art-m') : 'noun-form';
      say(rule, `Слово правильне, форма інша: *${a}* — ${ea.name}, а тут потрібна *${b}* — ${eb.name}.`);
    } else if (eb.pos === 'adjective') say('adj-form', `Прикметник правильний, форма інша: потрібно *${b}* — ${eb.name}.`);
    else say('word', `Потрібно *${b}*.`);
    return;
  }
  const A = strip(a), B = strip(b);
  if (a.length > 3 && b.length > 3 && lev(A, B) <= 2 && !forms?.has(a)) { res.marks.push({ w: a, s: 'typo' }); say('spelling', `Пишемо *${b}*, а не «${a}».`); return; }
  res.marks.push({ w: a, s: 'wrong' });
  if (has(forms, a, 'substantive') && has(forms, b, 'substantive') && genderPair(forms, a, b)) say('gender', `Тут потрібна форма *${b}*.`);
  else if (b in PRON && a in PRON) say('pronoun', `Тут потрібне *${b}*, а не *${a}*.`);
  else if (INDEF.has(a) && INDEF.has(b)) say('art-indef', `Тут *${b}*, а не *${a}*.`);
  else if (PREP.has(b) && PREP.has(a)) say('prep', `Тут прийменник *${b}*, а не *${a}*.`);
  else if (b === 'am' && a === 'sunt' && best.m.includes('ani')) say('avea-age', 'Про вік кажемо *am*, а не *sunt*.');
  else if (b === 'să') say('sa', `Між двома дієсловами стоїть *să*, а не *${a}*.`);
  else if (CONJ.has(b)) say('conj-word', `Тут потрібне *${b}*, а не «${a}».`);
  else if (CLIT.has(b)) say('order', `Перед дієсловом тут стоїть *${b}*.`);
  else say('word', `Тут потрібне *${b}*, а не «${a}».`);
}

// student / studentă — у словнику це два окремі слова
const genderPair = (forms, a, b) => {
  const g = w => forms.get(w).find(e => e.pos === 'substantive').r.g;
  return g(a) !== g(b) && a.slice(0, 4) === b.slice(0, 4);
};

function missing(b, forms, say, best) {
  if (b === 'nu') say('nu', 'Бракує *nu* («не»). Воно стоїть одразу перед дієсловом.');
  else if (b === 'să') say('sa', 'Бракує *să* між двома дієсловами.');
  else if ((forms?.get(b) || []).some(e => e.pos === 'verbe' && e.r.inf === 'fi')) say('verb-missing', `Бракує дієслова *${b}*.`);
  else if (INDEF.has(b) && has(forms, best.m[best.m.indexOf(b) + 1], 'substantive')) say('art-indef', `Бракує *${b}* перед іменником.`);
  else if (PREP.has(b)) say('prep', `Бракує прийменника *${b}*.`);
  else if (CLIT.has(b)) say('order', `Бракує короткого *${b}* перед дієсловом.`);
  else if (CONJ.has(b)) say('conj-word', `Бракує слова *${b}*.`);
  else say('missing', `Бракує слова *${b}*.`);
}

function extra(a, forms, say, best) {
  const next = best.u[best.u.indexOf(a) + 1];
  const fi = best.u.some(w => (forms?.get(w) || []).some(e => e.r.inf === 'fi'));
  if ((a === 'un' || a === 'o') && fi && has(forms, next, 'substantive')) say('no-art-prof', `*${a}* тут зайве.`);
  else if (a === 'nu') say('nu', '*nu* тут зайве: речення стверджувальне.');
  else if (a === 'să') say('sa', '*să* тут зайве.');
  else if (PREP.has(a)) say('prep', `Прийменник *${a}* тут зайвий.`);
  else if (/^(чи|czy)$/.test(a)) say('intrebare', 'Слово «чи» румунською не перекладаємо.');
  else say('extra', `«${a}» тут зайве.`);
}
