// Читання вголос: правила мають збігатися з вимовою кожного слова словника, а добір слів — чергувати правила.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { analyse, balanced, pickRead, heardAs, readable } from '../js/read.js';
import { dueKeys, dueRead, isRead, grade } from '../js/srs.js';

const json = u => JSON.parse(readFileSync(new URL(u, import.meta.url), 'utf8'));
const data = json('../content/citire.json'), pron = json('../data/pron.json');
const words = readdirSync(new URL('../data/vocab/', import.meta.url)).flatMap(f => json('../data/vocab/' + f));
const by = ro => analyse(data, words.find(r => r.ro === ro));

test('правило діє в кожному слові, де є таке написання', () => {
  // ці правила залежать не лише від написання, тож розбіжність можлива
  const soft = new Set(['moale', 'fin', 'e', 'io', 'ea']), bad = [];
  for (const r of words) {
    const a = analyse(data, r);
    if (a.loan) continue;
    for (const x of data.rules) if (!soft.has(x.k) && r.ro.toLowerCase().split(/[^a-zăâîșț]+/).some(w => new RegExp(x.re).test(w)) && !a.keys.includes(x.k)) bad.push(`${r.ro} [${r.pr}] ${x.k}`);
  }
  assert.deepEqual(bad, []);
});

test('приклади в поясненнях мають ту саму вимову, що й у словнику', () => {
  let n = 0;
  for (const x of data.rules) for (const [, w, p] of x.x.matchAll(/\*([a-zăâîșț]+)\* \[([^\]]+)\]/g)) { n++; assert.equal(pron[w], p, `${x.k}: ${w}`); }
  assert.ok(n >= data.rules.length);
});

test('підсвічено саме потрібні місця', () => {
  assert.equal(by('ceai').marked, '_ce_ai');
  assert.deepEqual(by('ceai').keys, ['c', 'moale']);
  assert.equal(by('hartă').marked, '_h_art_ă_');
  assert.ok(!by('chiar').keys.includes('h') && by('chiar').keys.includes('ch'));
  assert.ok(!by('delicios').keys.includes('moale'), 'delicios: i читається');
  assert.ok(!by('gri').keys.includes('fin'), 'gri: i читається');
  assert.ok(!by('croat').keys.includes('ea'), 'cro-at: два склади');
  assert.ok(by('laptop').loan && !by('laptop').keys.length);
  for (const r of words) assert.equal(analyse(data, r).marked.replace(/_/g, ''), r.ro);
});

test('добір: правила чергуються, знайомі слова першими', () => {
  const list = words.filter(r => readable(r) && !analyse(data, r).loan), keys = r => analyse(data, r).keys;
  const got = balanced(list, keys, 16), seen = new Set(got.flatMap(keys));
  assert.ok(seen.size >= data.rules.length - 1, [...seen].join());
  assert.equal(new Set(got).size, 16);
  const known = new Set(list.filter(r => keys(r).length).slice(0, 40).map(r => r.id));
  const p = pickRead(list, r => known.has(r.id), keys, 15);
  assert.equal(p.length, 15); assert.equal(new Set(p).size, 15);
  assert.ok(p.slice(0, 10).every(r => known.has(r.id)));
  for (const x of data.rules) assert.ok(list.filter(r => keys(r).includes(x.k)).length >= 5, x.k);
});

test('почуте: точно, без значків, цифрами, інше', () => {
  assert.equal(heardAs(['Școală'], 'școală'), 2);
  assert.equal(heardAs(['fata'], 'fată'), 1);
  assert.equal(heardAs(['5'], 'cinci'), 3);
  assert.equal(heardAs(['la revedere'], 'La revedere!'), 2);
  assert.equal(heardAs(['mare', 'masă'], 'masă'), 2);
  assert.equal(heardAs(['mare'], 'masă'), 0);
  assert.equal(heardAs([], 'masă'), 0);
});

test('розклад: правильно з першого разу більше не питаємо, помилку — двічі в різні дні', () => {
  assert.ok(isRead(grade(null, 2, 100)));
  let c = grade(null, 0, 100);
  const s = { 'cit:a': c, 'ru:b': [1, 100, 0, 1] };
  assert.deepEqual(dueRead(s, 100), ['cit:a']);
  assert.deepEqual(dueKeys(s, 100), ['ru:b'], 'читання не йде до «Слів дня»');
  c = s['cit:a'] = grade(c, 2, 100);
  assert.deepEqual(dueRead(s, 100), []); assert.deepEqual(dueRead(s, 101), ['cit:a']);
  s['cit:a'] = grade(c, 2, 101);
  assert.ok(isRead(s['cit:a'])); assert.deepEqual(dueRead(s, 200), []);
});
