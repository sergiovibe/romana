// «Повторення дня»: коли повертаються теми, речення й помилки. Графік той самий, що й у карток. Без DOM.
// S.rep: g:<тема>, s:<речення>, e:<тема>:<вправа> → [коробка, день, помилок, показів]
import { grade, isDue, today } from './srs.js';

export const LIMIT = 16;                      // завдань за один підхід, близько 15 хвилин
const ERRS = 6, SENTS = 4;

const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
export const exKey = (n, x) => `e:${n}:${hash([x.t, x.q, x.ua, x.title, x.opts, x.rows].join('|'))}`;

const wrong = (c, day) => [1, day + 1, (c?.[2] || 0) + 1, (c?.[3] || 0) + 1];
// завдання виконано поза повторенням або в ньому: перша зустріч повертається завтра
export function meet(rep, k, ok, day = today()) {
  const c = rep[k];
  if (!ok) rep[k] = wrong(c, day);
  else if (!c) rep[k] = [1, day + 1, 0, 1];
  else if (isDue(c, day)) rep[k] = grade(c, 2, day);
}
// вправа з теми: у список потрапляє лише помилка, а виходить після двох правильних відповідей у різні дні
export function noteEx(rep, n, x, ok, day = today()) {
  const k = exKey(n, x);
  if (ok && !rep[k]) return;
  meet(rep, k, ok, day);
  if (rep[k][0] >= 3) delete rep[k];
}
// тема після кількох вправ з неї
export function noteTopic(rep, n, good, total, day = today()) {
  const k = 'g:' + n, c = rep[k];
  if (good === total || !good || !c) meet(rep, k, good > 0, day);
  else rep[k] = grade(c, 1, day);
}

const early = (a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1];
// що чекає сьогодні. Прогрес, зроблений до появи графіка, теж рахується
export function waiting(S, day = today(), toDay = today) {
  const rep = S.rep || {}, due = l => l.filter(([, c]) => isDue(c, day)).sort(early).map(x => x[0]);
  const ids = new Set([...Object.keys(S.sent).map(k => k.slice(k.indexOf(':') + 1)), ...Object.keys(rep).filter(k => k.startsWith('s:')).map(k => k.slice(2))]);
  return {
    errs: due(Object.entries(rep).filter(([k]) => k.startsWith('e:'))),
    sents: due([...ids].map(i => [i, rep['s:' + i] || [1, 0, 0, 0]])),
    tops: due(Object.entries(S.topics).filter(([, t]) => t.best != null).map(([n, t]) => [+n, rep['g:' + n] || [1, toDay(t.ts || 0) + 1, 0, 1]]))
  };
}
export const count = w => w.errs.length + w.sents.length + w.tops.length * 2;

// один підхід: помилки, речення і по дві вправи з теми. Чого бракує, добираємо з іншого
export function choose(w, limit = LIMIT) {
  let e = Math.min(ERRS, w.errs.length), s = Math.min(SENTS, w.sents.length);
  const t = Math.min(w.tops.length, Math.floor((limit - e - s) / 2));
  s = Math.min(w.sents.length, limit - e - 2 * t);
  e = Math.min(w.errs.length, limit - s - 2 * t);
  return { errs: w.errs.slice(0, e), sents: w.sents.slice(0, s), tops: w.tops.slice(0, t) };
}

const mixUp = (a, rnd = Math.random) => a.map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const OWN = new Set(['tr', 'order', 'input']);     // відповідь треба скласти, а не вибрати
export function pickEx(ex, n, skip = new Set()) {
  const l = mixUp(ex.filter(x => !skip.has(x))), own = l.find(x => OWN.has(x.t));
  return (own ? [own, ...l.filter(x => x !== own)] : l).slice(0, n);
}
// розкладає так, щоб завдання однієї теми не йшли поспіль
export function spread(list, by) {
  const g = new Map();
  for (const x of mixUp(list)) g.set(by(x), [...(g.get(by(x)) || []), x]);
  const out = [];
  let last;
  while (out.length < list.length) {
    const l = [...g].filter(([, v]) => v.length).sort((a, b) => b[1].length - a[1].length);
    const [k, v] = l.find(([q]) => q !== last) || l[0];
    out.push(v.pop());
    last = k;
  }
  return out;
}
