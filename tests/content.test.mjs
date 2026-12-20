// Кожна вправа кожної теми: усі записані правильні відповіді мають бути прийняті, а плитки — складатися у зразок.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildForms } from '../js/forms.js';
import { check } from '../js/check.js';

const json = u => JSON.parse(readFileSync(new URL(u, import.meta.url), 'utf8'));
const list = d => readdirSync(new URL(d, import.meta.url));
const F = buildForms(Object.fromEntries(list('../data/vocab/').map(f => [f.replace('.json', ''), json('../data/vocab/' + f)])));
const plain = s => s.replace(/[.,!?…„”]/g, '').replace(/\s+/g, ' ').trim();
const ok = (u, a, w) => { const r = check(u, a, F); assert.ok(r.ok && !r.dia, `${w}: «${u}» не прийнято`); };

for (const f of list('../content/grammar/')) test('вправи: ' + f, () => {
  const t = json('../content/grammar/' + f);
  t.ex.forEach((x, i) => {
    const w = `${f} вправа ${i + 1}`;
    if (x.t === 'input') x.a.forEach(a => ok(a, x.a, w));
    if (x.t === 'tr') x.ro.forEach(a => ok(a, x.ro, w));
    if (x.t === 'table') x.rows.forEach(([, a]) => ok(a, a, w));
    if (x.t === 'order') {
      ok(plain(x.ro[0]), x.ro, w);
      x.ro.slice(1).forEach(a => {                       // інший порядок має складатися з тих самих плиток
        const have = [...plain(x.ro[0]).toLowerCase().split(' '), ...(x.extra || [])];
        for (const q of plain(a).toLowerCase().split(' ')) assert.ok(have.includes(q), `${w}: для «${a}» нема плитки ${q}`);
      });
    }
    if (x.t === 'choice') assert.equal(new Set(x.opts).size, x.opts.length, w);
  });
});

test('конструктор речень: усі записані зразки прийнято, плитки складаються', () => {
  for (const s of json('../content/sentences.json')) {
    for (const part of [s, s.neg, s.q, ...(s.ext || [])].filter(Boolean)) part.ro.forEach(a => ok(a, part.ro, s.id));
    ok(s.tiles || plain(s.ro[0]), s.ro, s.id + ' плитки');
    const all = plain(s.ro[0]).toLowerCase().split(' ');
    (s.extra || []).forEach(x => assert.ok(!all.includes(x.toLowerCase()), `${s.id}: зайва плитка ${x} є в реченні`));
  }
});
