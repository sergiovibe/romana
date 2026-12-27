// Пропущені теми плану: повертаються потроху, від найдавнішої, бо наступні спираються на попередні. Без DOM.
export const topicDone = (S, n, d) => S.days[d]?.['g' + n] ?? S.topics[n]?.best >= 0.7;

export const missed = (days, now, S) => days.filter(x => x.d < now).flatMap(x => x.topics.map(n => ({ n, d: x.d }))).filter(x => !topicDone(S, x.n, x.d));

// скільки пропущених вміщає день: без нових тем — чотири, з двома новими — дві, у святковий день на одну менше
const room = day => Math.max(1, 4 - day.topics.length - (day.min < 100 ? 1 : 0));

/** Пропущене на цей день. Список, уже збережений у S.days, протягом дня не змінюється. left — скільки лишиться на потім */
export function carry(days, day, S) {
  const all = missed(days, day.d, S), now = S.days[day.d]?.carry || all.slice(0, room(day));
  return { now, left: all.filter(x => !now.some(y => y.n === x.n)).length };
}
