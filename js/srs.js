// Повторення з інтервалами: система Лейтнера, 6 коробок.
export const STEPS = [0, 1, 2, 4, 7, 12];     // через скільки днів повернеться картка з коробки
export const DAY = 864e5;

export const today = (t = Date.now()) => { const d = new Date(t); return Math.floor((d - d.getTimezoneOffset() * 6e4) / DAY); };

// запис картки: [коробка, день повторення, помилок, показів]
export function grade(card, g, day = today()) {
  const [box, , bad, seen] = card || [0, day, 0, 0];
  if (g === 0) return [0, day, bad + 1, seen + 1];             // не знав: ще сьогодні
  // знайоме слово з першого показу одразу йде у другу коробку
  const nb = g === 1 ? Math.max(1, box) : Math.min(STEPS.length - 1, card ? box + 1 : 2);
  return [nb, day + (g === 1 ? 1 : STEPS[nb]), bad, seen + 1];
}

export const isDue = (c, day = today()) => !!c && c[1] <= day;
export const isLearned = c => !!c && c[0] >= 3;
// картки, що чекають. Якщо слово вже набираєш румунською (ur), впізнавання (ru) більше не питаємо.
// Читання вголос (cit) має свою чергу, див. dueRead
export const dueKeys = (srs, day = today()) => Object.keys(srs).filter(k => !k.startsWith('cit:') && isDue(srs[k], day) && !(k.startsWith('ru:') && srs['ur:' + k.slice(3)]));

// читання вголос: прочитане правильно з першого разу більше не питаємо, а помилку — доки не вийде двічі в різні дні
export const isRead = c => !!c && c[0] >= 2;
export const dueRead = (srs, day = today()) => Object.keys(srs).filter(k => k.startsWith('cit:') && !isRead(srs[k]) && isDue(srs[k], day));

// скільки нових слів додати до підходу: доки є повторення, не більше, ніж лишилося за планом дня
export const freshNow = ({ set, plan, done, due }) => (due && plan != null ? Math.min(set, Math.max(0, plan - done)) : set);

// прострочені (слабкі першими), далі нові в заданому порядку
export function pick(ids, cards, { limit = 20, fresh = 10, day = today() } = {}) {
  const due = ids.filter(i => isDue(cards[i], day)).sort((a, b) => cards[a][0] - cards[b][0] || cards[a][1] - cards[b][1]);
  const neu = ids.filter(i => !cards[i]).slice(0, fresh);
  const keep = Math.min(neu.length, Math.max(limit - due.length, Math.min(5, neu.length)));
  return [...due.slice(0, limit - keep), ...neu.slice(0, keep)];
}

// «Слова дня»: усе, що чекає, нові слова і слова, які вже впізнаєш: їх пора набирати самому
export const ACT = 15;                        // стільки слів на день переходить до набору
export function dayQueue(srs, news, { limit = 20, fresh = 10, act = 5, day = today() } = {}) {
  const grown = Object.keys(srs).filter(k => k.startsWith('ru:') && isLearned(srs[k]) && !srs['ur:' + k.slice(3)]).slice(0, act).map(k => 'ur:' + k.slice(3));
  const due = dueKeys(srs, day).filter(k => !grown.includes('ur:' + k.slice(3)) || !k.startsWith('ru:'));
  return [...grown, ...pick([...new Set([...due, ...news])], srs, { limit: limit - grown.length, fresh, day })];
}
