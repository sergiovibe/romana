// «Повторення дня», перехід слів до набору і перенесення пропущених тем: логіка без DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { exKey, meet, noteEx, noteTopic, waiting, choose, pickEx, spread } from '../js/review.js';
import { dueKeys, dayQueue } from '../js/srs.js';
import { missed, carry } from '../js/plan.js';

const json = u => JSON.parse(readFileSync(new URL(u, import.meta.url), 'utf8'));

test('ключ вправи не повторюється в межах теми', () => {
  for (const f of readdirSync(new URL('../content/grammar/', import.meta.url))) {
    const t = json('../content/grammar/' + f), ks = t.ex.map(x => exKey(t.n, x));
    assert.equal(new Set(ks).size, ks.length, f);
  }
});
test('перша зустріч повертається завтра, далі рідше; помилка — знову завтра', () => {
  const rep = {};
  meet(rep, 's:s01', true, 100); assert.deepEqual(rep['s:s01'], [1, 101, 0, 1]);
  meet(rep, 's:s01', true, 100); assert.equal(rep['s:s01'][1], 101, 'того самого дня графік не зсувається');
  meet(rep, 's:s01', true, 101); assert.deepEqual(rep['s:s01'], [2, 103, 0, 2]);
  meet(rep, 's:s01', true, 103); assert.equal(rep['s:s01'][1], 107);
  meet(rep, 's:s01', false, 104); assert.deepEqual(rep['s:s01'], [1, 105, 1, 4]);
});
test('помилка у вправі зникає після двох правильних відповідей у різні дні', () => {
  const rep = {}, x = { t: 'tr', ua: 'Я вдома.' }, k = exKey(3, x);
  noteEx(rep, 3, x, true, 100); assert.equal(rep[k], undefined, 'правильна відповідь помилкою не стає');
  noteEx(rep, 3, x, false, 100); assert.deepEqual(rep[k], [1, 101, 1, 1]);
  noteEx(rep, 3, x, true, 100); assert.ok(rep[k], 'повтор того самого дня не рахується');
  noteEx(rep, 3, x, true, 101); assert.equal(rep[k][0], 2);
  noteEx(rep, 3, x, true, 103); assert.equal(rep[k], undefined);
});
test('тема: усе правильно — далі, половина — завтра, нічого — спочатку', () => {
  const rep = { 'g:5': [3, 100, 0, 3] };
  noteTopic(rep, 5, 2, 2, 100); assert.deepEqual(rep['g:5'].slice(0, 2), [4, 107]);
  rep['g:5'] = [3, 100, 0, 3]; noteTopic(rep, 5, 1, 2, 100); assert.deepEqual(rep['g:5'].slice(0, 2), [3, 101]);
  rep['g:5'] = [3, 100, 0, 3]; noteTopic(rep, 5, 0, 2, 100); assert.deepEqual(rep['g:5'].slice(0, 2), [1, 101]);
});
test('старий прогрес без графіка теж потрапляє в повторення', () => {
  const S = { topics: { 1: { best: 1, ts: 99 * 864e5 }, 2: { best: .5, ts: 100 * 864e5 } }, sent: { '1:s01': [1, 0], '3:s01': [0, 1], '1:s02': [1, 0] }, rep: { 's:s02': [2, 105, 0, 1], 'e:1:abc': [1, 100, 1, 1], 'e:1:x': [1, 101, 1, 1] } };
  const w = waiting(S, 100, ts => Math.floor(ts / 864e5));
  assert.deepEqual(w, { errs: ['e:1:abc'], sents: ['s01'], tops: [1] });
  assert.deepEqual(waiting({ topics: {}, sent: {}, rep: {} }, 100), { errs: [], sents: [], tops: [] });
});
test('підхід: усього потроху, не більше за межу', () => {
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const w = { errs: many(20, i => 'e:' + i), sents: many(20, i => 's' + i), tops: many(20, i => i) };
  const c = choose(w, 16); assert.deepEqual([c.errs.length, c.sents.length, c.tops.length], [6, 4, 3]);
  const only = choose({ errs: [], sents: w.sents, tops: [] }, 16); assert.equal(only.sents.length, 16);
  const t = choose({ errs: [], sents: [], tops: w.tops }, 16); assert.equal(t.tops.length, 8);
  const few = choose({ errs: ['a'], sents: ['b'], tops: [1] }, 16); assert.deepEqual([few.errs.length, few.sents.length, few.tops.length], [1, 1, 1]);
});
test('з теми беремо різні вправи, і хоч одна потребує самому скласти відповідь', () => {
  const ex = json('../content/grammar/27-conj2.json').ex;
  for (let i = 0; i < 30; i++) { const p = pickEx(ex, 2); assert.equal(new Set(p).size, 2); assert.ok(p.some(x => ['tr', 'order', 'input'].includes(x.t))); }
  assert.equal(pickEx(ex, 2, new Set(ex.slice(1))).length, 1);
});
test('сусідні завдання з різних тем, якщо це можливо', () => {
  for (let i = 0; i < 30; i++) { const l = spread([1, 1, 2, 2, 3, 3, 4, 5].map(n => ({ n })), x => x.n); assert.equal(l.length, 8); assert.ok(l.every((x, j) => !j || x.n !== l[j - 1].n)); }
  assert.equal(spread([{ n: 1 }, { n: 1 }], x => x.n).length, 2);
});

test('слово, яке вже набираєш, більше не питаємо в режимі впізнавання', () => {
  const srs = { 'ru:a': [3, 90, 0, 3], 'ur:a': [1, 90, 0, 1], 'ru:b': [2, 90, 0, 2], 'ru:c': [2, 200, 0, 2], 'gen:a': [1, 90, 0, 1] };
  assert.deepEqual(dueKeys(srs, 100).sort(), ['gen:a', 'ru:b', 'ur:a']);
});
test('слова дня: повторення, нові й ті, що дозріли до набору', () => {
  const srs = { 'ru:a': [3, 105, 0, 3], 'ru:b': [4, 90, 0, 4], 'ru:c': [2, 90, 0, 2], 'ru:d': [3, 105, 0, 3], 'ur:d': [2, 105, 0, 1] };
  const q = dayQueue(srs, ['ru:a', 'ru:n1', 'ru:n2'], { limit: 20, fresh: 1, act: 5, day: 100 });
  assert.deepEqual([...q].sort(), ['ru:c', 'ru:n1', 'ur:a', 'ur:b']);
  assert.deepEqual(dayQueue(srs, [], { limit: 20, fresh: 1, act: 0, day: 100 }).sort(), ['ru:b', 'ru:c']);
  assert.equal(dayQueue(Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['ru:' + i, [3, 90, 0, 3]])), [], { limit: 20, fresh: 0, act: 5, day: 100 }).length, 20);
});

const days = [{ d: '2026-12-20', topics: [1, 2, 3] }, { d: '2026-12-21', topics: [4, 5] }, { d: '2026-12-22', topics: [], min: 120 }, { d: '2026-12-23', topics: [6, 7], min: 120 }, { d: '2026-12-24', topics: [8, 9], min: 75 }];
test('пропущені теми: від найдавнішої, стільки, скільки вміщає день', () => {
  const S = { topics: { 1: { best: 1 }, 4: { best: .5 } }, days: { '2026-12-20': { g2: true } } };
  assert.deepEqual(missed(days, '2026-12-23', S).map(x => x.n), [3, 4, 5]);
  const c = carry(days, days[3], S); assert.deepEqual(c.now.map(x => x.n), [3, 4]); assert.equal(c.left, 1);
  assert.deepEqual(c.now[0], { n: 3, d: '2026-12-20' });
  assert.equal(carry(days, days[4], { topics: {}, days: {} }).now.length, 1);
  assert.equal(carry(days, days[2], { topics: {}, days: {} }).now.length, 4);
});
test('перенесене на сьогодні не змінюється протягом дня', () => {
  const S = { topics: {}, days: {} };
  const a = carry(days, days[3], S); S.days['2026-12-23'] = { carry: a.now };
  S.topics[1] = { best: 1 };
  const b = carry(days, days[3], S); assert.deepEqual(b.now, a.now); assert.equal(b.left, 3);
  assert.deepEqual(carry(days, days[0], { topics: {}, days: {} }), { now: [], left: 0 });
});
