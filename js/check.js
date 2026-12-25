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

// скорочення, які означають те саме: nu-l = nu îl, e = este, la ora opt = la opt
const HOUR = '(?:una|două|trei|patru|cinci|șase|șapte|opt|nouă|zece|unsprezece|douăsprezece|\\d+)';
const SHORT = [[new RegExp(`(^| )la ora (?=${HOUR}(?: |$))`, 'g'), '$1la '], [/(^| )(nu|să|că|o)-(l|i|mi|ți|și)(?= |$)/g, '$1$2 î$3'], [/(^| )(mi|ți|i)-e(?= |$)/g, '$1î$2 este'],
  [/(^| )n-(?=[ao])/g, '$1nu '], [/(^| )e(?= |$)/g, '$1este']];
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
  // voi vorbi — майбутній час: тут voi не займенник
  if (!p.size && t[0] === 'voi' && verb(forms, t[i], 'inf')) return t;
  return !p.size || p.has(PRON[t[0]]) ? t.slice(1) : t;
}
const verb = (forms, w, feat) => (forms?.get(w) || []).some(e => e.pos === 'verbe' && (!feat || e.feat === feat));

// ---------- «коли» може стояти на початку, в кінці або одразу після дієслова ----------
const DAYS = 'azi|astăzi|mâine|poimâine|ieri|alaltăieri|luni|marți|miercuri|joi|vineri|sâmbătă|duminică';
const PART = 'dimineața|seara|noaptea|vara|iarna|toamna|primăvara';
const WHEN = new RegExp(`^(?:(?:${DAYS})(?: (?:dimineață|dimineața|seară|seara|după-masă|după-amiază))?|${PART}|aseară|diseară|acum|zilnic|lunea|marțea|miercurea|joia|vinerea|sâmbăta|duminica`
  + `|în fiecare [a-zăâîșț]+|în weekend|toată (?:ziua|seara|noaptea)|peste (?:un|o|doi|două|trei|patru|cinci) [a-zăâîșț]+|după (?:curs|cursuri|examen|ore)|la ${HOUR}(?: (?:și|fără) (?:jumătate|jumate|un sfert|cinci|zece|douăzeci))?)(?= |$)`);
const whenLen = (t, i) => WHEN.exec(t.slice(i).join(' '))?.[0].split(' ').length || 0;
// після цих слів «коли» належить іменнику або числу: cursul de azi, trei luni, bună seara
const TIED = new Set([...PREP, 'până', 'bună', 'un', 'doi', 'două', 'trei', 'patru', 'cinci', 'șase', 'câteva', 'multe', 'această', 'toată', 'fiecare']);
const JOIN = new Set(['că', 'care', 'dar', 'iar', 'când', 'dacă', 'deci', 'fiindcă', 'însă', 'ci', 'deoarece', 'așadar', 'apoi']);
const ASK = new Set(['ce', 'cine', 'cui', 'unde', 'cum', 'cât', 'câtă', 'câți', 'câte']);

// де закінчується присудок: am fost | , vreau să vin | , pot veni |
function verbEnd(t, forms) {
  let i = t.findIndex(w => persons(forms, w).size || verb(forms, w, 'inf'));
  if (i < 0) return -1;
  for (i++; i < t.length;) {
    if (verb(forms, t[i], 'part') || verb(forms, t[i], 'inf')) { i++; continue; }
    let j = i + 1;
    while (t[j] === 'nu' || CLIT.has(t[j])) j++;
    if (t[i] !== 'să' || !verb(forms, t[j])) break;
    i = j + 1;
  }
  return i;
}
function shifts(m, forms) {
  const out = [];
  for (let i = 0; i < m.length; i++) {
    const n = whenLen(m, i);
    if (!n || (i && TIED.has(m[i - 1]))) continue;
    const ph = m.slice(i, i + n), rest = [...m.slice(0, i), ...m.slice(i + n)], v = verbEnd(rest, forms);
    if (v < 0 || rest.some(w => JOIN.has(w))) continue;          // два речення: «коли» належить лише одному з них
    if (!rest.slice(0, 3).some(w => ASK.has(w))) out.push([...ph, ...rest]);
    out.push([...rest, ...ph], [...rest.slice(0, v), ...ph, ...rest.slice(v)]);
  }
  return out;
}
// речення без займенника-підмета, навіть якщо перед ним стоїть «коли»: mâine el pleacă → mâine pleacă
function canon(t, forms) {
  const n = whenLen(t, 0), rest = t.slice(n), d = dropPronoun(rest, forms);
  return d === rest ? { p: null, t } : { p: rest[0], t: [...t.slice(0, n), ...d] };
}
const samePron = (a, b) => !a.p || !b.p || a.p === b.p;
const variants = (list, forms) => {
  const own = list.map(a => ({ a, m: tokens(a) }));
  return [...own, ...own.flatMap(({ a, m }) => shifts(m, forms).map(m => ({ a, m })))].map(x => ({ ...x, c: canon(x.m, forms) }));
};

// інші правильні відповіді, які справді відрізняються від сказаного (не лише займенником чи місцем «коли»)
export function others(input, list, forms) {
  const seen = new Set([canon(tokens(input), forms).t.join(' ')]), out = [];
  for (const a of list) {
    const ks = variants([a], forms).map(x => x.c.t.join(' '));
    if (!ks.some(k => seen.has(k))) out.push(a);
    ks.forEach(k => seen.add(k));
  }
  return out;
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
  const all = variants(list, forms), cu = canon(u0, forms);
  const hit = all.find(x => eq(u0, x.m)) || all.find(x => eq(cu.t, x.c.t) && samePron(cu, x.c));
  if (hit) return { ok: true, best: hit.a, marks: u0.map(w => ({ w, s: 'ok' })), msgs: [] };
  const sorted = t => t.map(strip).sort().join(' ');
  // ті самі слова, інший порядок (якщо бракує лише значків, порядок правильний)
  if (!all.some(x => strip(cu.t.join(' ')) === strip(x.c.t.join(' ')))) for (const a of list) for (const [u, m] of [[u0, tokens(a)], [dropPronoun(u0, forms), tokens(a)], [u0, dropPronoun(tokens(a), forms)]])
    if (sorted(u) === sorted(m) && u.map(strip).join() !== m.map(strip).join()) return moved(u, m, a, forms);
  const cost = wordCost(forms);
  let best = null;
  for (const { a, m: m0, c } of all) {
    // займенник є лише з одного боку: порівнюємо без нього
    const u = cu.p && !c.p ? cu.t : u0, m = c.p && !cu.p ? c.t : m0;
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
