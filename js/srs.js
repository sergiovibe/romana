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

// скільки нових слів додати до підходу: доки є повторення, не більше, ніж лишилося за планом дня
export const freshNow = ({ set, plan, done, due }) => (due && plan != null ? Math.min(set, Math.max(0, plan - done)) : set);

// прострочені (слабкі першими), далі нові в заданому порядку
export function pick(ids, cards, { limit = 20, fresh = 10, day = today() } = {}) {
  const due = ids.filter(i => isDue(cards[i], day)).sort((a, b) => cards[a][0] - cards[b][0] || cards[a][1] - cards[b][1]);
  const neu = ids.filter(i => !cards[i]).slice(0, fresh);
  const keep = Math.min(neu.length, Math.max(limit - due.length, Math.min(5, neu.length)));
  return [...due.slice(0, limit - keep), ...neu.slice(0, keep)];
}
