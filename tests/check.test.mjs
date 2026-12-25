import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildForms } from '../js/forms.js';
import { check, normalize, others } from '../js/check.js';
import { grade, pick, isDue, freshNow, STEPS } from '../js/srs.js';

const dir = new URL('../data/vocab/', import.meta.url);
const vocab = Object.fromEntries(readdirSync(dir).map(f => [f.replace('.json', ''), JSON.parse(readFileSync(new URL(f, dir), 'utf8'))]));
const F = buildForms(vocab);
const rules = JSON.parse(readFileSync(new URL('../content/rules.json', import.meta.url), 'utf8'));
const first = (u, a) => { const r = check(u, a, F); for (const m of r.msgs) assert.ok(rules[m.rule], 'нема правила ' + m.rule); return r; };
const rule = (u, a) => first(u, a).msgs[0]?.rule;

test('правильна відповідь', () => {
  assert.equal(first('Eu sunt student.', 'Eu sunt student.').ok, true);
  assert.equal(first('  eu SUNT student ', 'Eu sunt student.').ok, true);
});
test('займенник можна пропустити або додати', () => {
  assert.equal(first('Sunt student', 'Eu sunt student.').ok, true);
  assert.equal(first('Eu sunt student', 'Sunt student.').ok, true);
  assert.equal(first('Noi nu suntem acasă', 'Nu suntem acasă.').ok, true);
  assert.equal(first('Tu sunt student', 'Sunt student.').ok, false);
  assert.equal(first('Ea este acasă', 'El este acasă.').ok, false);
});
test('скорочення', () => {
  assert.equal(first('Casa e mare', 'Casa este mare.').ok, true);
  assert.equal(first('Nu-l văd', 'Nu îl văd.').ok, true);
  assert.equal(first('Nu-mi place cafeaua', 'Nu îmi place cafeaua.').ok, true);
  assert.equal(first('Am 20 de ani', 'Am douăzeci de ani.').ok, true);
});
test('лише діакритика: зараховано, але з поясненням', () => {
  const r = first('Invat limba romana', 'Învăț limba română.');
  assert.equal(r.ok, true); assert.equal(r.dia, true); assert.equal(r.msgs[0].rule, 'diacritic');
});
test('седиль і кириличні двійники не є помилкою', () => {
  assert.equal(normalize('eşti şi ţară'), 'ești și țară');
  assert.equal(normalize('сasa'), 'casa');
  assert.equal(first('Tu eşti acasă', 'Tu ești acasă.').ok, true);
});
test('форма a fi', () => assert.equal(rule('Eu este student', 'Eu sunt student.'), 'fi-form'));
test('пропущене дієслово', () => assert.equal(rule('Eu student', 'Eu sunt student.'), 'verb-missing'));
test('зайвий артикль перед професією', () => assert.equal(rule('Sunt un student', 'Sunt student.'), 'no-art-prof'));
test('nu не на місці', () => assert.equal(rule('Eu sunt nu acasă', 'Eu nu sunt acasă.'), 'nu'));
test('переплутано все', () => {
  const r = first('România din suntem nu noi', ['Noi nu suntem din România.', 'Nu suntem din România.']);
  assert.deepEqual(r.msgs.map(m => m.rule), ['order']);
  assert.ok(first('eu acasa vreau bun masă student', 'Nu avem cursuri azi.').msgs.length <= 3);
});
test('коли — на початку, в кінці або після дієслова', () => {
  const yes = [['Mâine pleacă', 'El pleacă mâine.'], ['Mâine el pleacă', 'El pleacă mâine.'], ['Mâine eu merg la bibliotecă', 'Merg la bibliotecă mâine.'],
    ['Merg mâine la bibliotecă', 'Mâine merg la bibliotecă.'], ['În fiecare seară învață', 'Ea învață în fiecare seară.'], ['Am fost ieri la universitate', 'Ieri am fost la universitate.'],
    ['Seara beau ceai', 'Beau ceai seara.'], ['La ora opt începe cursul', 'Începe cursul la ora opt.'], ['Beau ceai dimineața', 'Dimineața beau ceai.'],
    ['Azi nu am timp', 'Nu am timp azi.'], ['Magazinul este închis duminica', 'Duminica magazinul este închis.'], ['O să merg mâine la bibliotecă', 'Mâine o să merg la bibliotecă.'],
    ['Vreau să vin mâine la curs', 'Mâine vreau să vin la curs.'], ['Voi merge mâine la bibliotecă', 'Mâine voi merge la bibliotecă.'], ['Peste două zile vom pleca', 'Vom pleca peste două zile.']];
  for (const [u, a] of yes) { const r = first(u, a); assert.equal(r.ok, true, u); assert.equal(r.dia, undefined, u); assert.equal(r.best, a); }
  const no = [['Am ieri fost la universitate', 'Ieri am fost la universitate.'], ['Luni sunt în România de trei', 'Sunt în România de trei luni.'], ['Diseară ce faci', 'Ce faci diseară?'],
    ['Seara bună', 'Bună seara!'], ['Azi cursul de este greu', 'Cursul de azi este greu.'], ['Mâine ea pleacă', 'El pleacă mâine.'], ['Mâine tu pleacă', 'El pleacă mâine.'],
    ['Mâine nu vin, pentru că lucrez', 'Nu vin, pentru că lucrez mâine.'], ['Eu mâine nu merg', 'Nu merg acasă mâine.'], ['Vreau mâine să vin', 'Vreau să vin mâine.'], ['Pot mâine veni', 'Pot veni mâine.']];
  for (const [u, a] of no) assert.equal(first(u, a).ok, false, u);
  const r = first('Maine merg la biblioteca', 'Merg la bibliotecă mâine.'); assert.equal(r.ok, true); assert.equal(r.dia, true);
  assert.equal(rule('Mâine mergi la bibliotecă', 'Eu merg la bibliotecă mâine.'), 'verb-form');
});
test('la ora opt = la opt', () => {
  assert.equal(first('Cursul începe la opt', 'Cursul începe la ora opt.').ok, true);
  assert.equal(first('Mă culc la ora unsprezece', 'Mă culc la unsprezece.').ok, true);
  assert.equal(first('Lucrez de la nouă', 'Lucrez de la ora nouă.').ok, true);
});
test('voi merge не втрачає voi', () => assert.equal(first('Vorbi mâine', 'Voi vorbi mâine.').ok, false));
test('інші правильні варіанти без повторів', () => {
  const l = ['Plouă, deci stau acasă.', 'Plouă, așadar stau acasă.'];
  assert.deepEqual(others('Plouă, deci stau acasă', l, F), [l[1]]);
  assert.deepEqual(others('Merg acasă', ['Mergem acasă.', 'Noi mergem acasă.', 'Merg acasă.', 'Eu merg acasă.'], F), ['Mergem acasă.']);
  assert.deepEqual(others('Azi merg acasă', ['Merg acasă azi.', 'Eu merg acasă azi.'], F), []);
});
test('nu пропущено', () => assert.equal(rule('Sunt acasă', 'Nu sunt acasă.'), 'nu'));
test('прикметник перед іменником', () => assert.equal(rule('Am o nouă carte', 'Am o carte nouă.'), 'adj-after'));
test('бракує артикля', () => {
  assert.equal(rule('Student este acasă', 'Studentul este acasă.'), 'art-m');
  assert.equal(rule('Unde este carte', 'Unde este cartea?'), 'art-f');
  assert.equal(rule('Studenți sunt acasă', 'Studenții sunt acasă.'), 'art-pl');
});
test('зайвий артикль після прийменника', () => assert.equal(rule('Telefonul este pe masa', 'Telefonul este pe masă.'), 'art-prep'));
test('casă замість casa — це помилка у формі, а не описка', () => {
  const r = first('mașină', 'mașina'); assert.equal(r.ok, false); assert.equal(r.msgs[0].rule, 'art-f');
  assert.equal(first('Invat acasa in fiecare zi', 'Învăț acasă în fiecare zi.').dia, true);
});
test('вік', () => assert.equal(rule('Sunt douăzeci de ani', 'Am douăzeci de ani.'), 'avea-age'));
test('să', () => {
  assert.equal(rule('Vreau merg acasă', 'Vreau să merg acasă.'), 'sa');
  assert.equal(rule('Vreau că merg acasă', 'Vreau să merg acasă.'), 'sa');
});
test('узгодження прикметника', () => assert.equal(rule('Florile sunt frumoasă', 'Florile sunt frumoase.'), 'adj-form'));
test('plac / place', () => assert.equal(rule('Îmi place florile', 'Îmi plac florile.'), 'place'));
test('прийменник', () => assert.equal(rule('Sunt în Ucraina', 'Sunt din Ucraina.'), 'prep'));
test('рід професії', () => assert.equal(rule('Ana este student', 'Ana este studentă.'), 'gender'));
test('описка', () => assert.equal(rule('Suntem la univarsitate', 'Suntem la universitate.'), 'spelling'));
test('порожньо', () => assert.equal(check('  ', 'Da', F).empty, true));

test('усі зразки з речень самі собі відповідають', () => {
  const S = JSON.parse(readFileSync(new URL('../content/sentences.json', import.meta.url), 'utf8'));
  for (const s of S) for (const g of [s, s.neg, s.q, ...(s.ext || [])].filter(Boolean)) for (const a of g.ro) {
    assert.equal(check(a, g.ro, F).ok, true, a);
    assert.equal(check(a, g.ro, F).dia, undefined, a);
  }
});

test('Лейтнер: правильні відповіді просувають, помилка скидає', () => {
  let c = grade(null, 2, 100);
  assert.deepEqual(c, [2, 102, 0, 1]);
  c = grade(c, 2, 102); assert.equal(c[1], 102 + STEPS[3]);
  assert.deepEqual(grade(null, 1, 100), [1, 101, 0, 1]);
  c = grade(c, 0, 103); assert.equal(c[0], 0); assert.ok(isDue(c, 103)); assert.equal(c[2], 1);
});
test('добірка: спершу прострочені, потім нові', () => {
  const cards = { a: [1, 5, 0, 1], b: [3, 99, 0, 1], c: [0, 4, 2, 3] };
  assert.deepEqual(pick(['a', 'b', 'c', 'd', 'e'], cards, { limit: 4, fresh: 5, day: 10 }), ['c', 'a', 'd', 'e'].slice(0, 4));
});
test('нові слова: не більше, ніж у плані, доки є повторення', () => {
  assert.equal(freshNow({ set: 10, plan: 30, done: 0, due: 50 }), 10);
  assert.equal(freshNow({ set: 10, plan: 30, done: 26, due: 50 }), 4);
  assert.equal(freshNow({ set: 10, plan: 30, done: 40, due: 5 }), 0);
  assert.equal(freshNow({ set: 10, plan: 0, done: 0, due: 5 }), 0);     // тиждень повторення
  assert.equal(freshNow({ set: 10, plan: 0, done: 0, due: 0 }), 10);    // повторень нема: людина хоче ще
  assert.equal(freshNow({ set: 10, plan: null, done: 0, due: 5 }), 10); // день поза планом
});
