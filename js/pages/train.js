import { h, fillEl, head, btn, bar, ro, sayBtn, icon, md, link, shuffle, plural } from '../ui.js';
import { load, vocab, POS, D } from '../data.js';
import { S, save, log, iso } from '../store.js';
import { grade, pick, isLearned, freshNow, dueKeys, dayQueue, dueRead, isRead, ACT } from '../srs.js';
import { analyse, pickRead, readable, heardAs, READ } from '../read.js';
import { check, normalize } from '../check.js';
import { roInput, feedback, showResult } from '../exercise.js';
import { speak, stop, listen, canListen } from '../speech.js';
import { PERS_UA } from '../forms.js';
import { examples } from './words.js';

export const MODES = [
  ['ru', 'Румунська → українська', 'Бачиш слово, згадуєш переклад'],
  ['ur', 'Українська → румунська', 'Бачиш переклад, набираєш слово'],
  ['cit', 'Читання вголос', 'Бачиш слово без вимови, читаєш, потім слухаєш і звіряєш'],
  ['gen', 'Рід іменника', 'un чи o, чоловічий, жіночий чи середній'],
  ['pl', 'Множина', 'casă → case'],
  ['art', 'Означений артикль', 'casă → casa, case → casele'],
  ['conj', 'Дієслова за особами', 'eu merg, tu mergi…'],
  ['adj', 'Узгодження прикметника', 'o casă (frumos) → frumoasă']];

// змішаний режим за замовчуванням: слово спершу впізнаєш, а коли впевнено знаєш, набираєш його сам
const DAY = ['day', 'Слова дня', 'Усе, що чекає, і нові слова. Знайомі треба набрати румунською'];

// слова, з якими складаємо прикметники: частовживані, усіх родів
const NOUNS = ['n-casă', 'n-carte', 'n-mașină', 'n-fată', 'n-oraș', 'n-telefon', 'n-scaun', 'n-caiet', 'n-student', 'n-băiat', 'n-copil', 'n-prieten'];

const both = r => r.src.some(s => s.b === 'c1') && r.src.some(s => s.b === 'c2');
const first = r => r.src.find(s => s.b === 'c1') || { u: 30, p: 999 };
const order = l => [...l].sort((a, b) => both(b) - both(a) || first(a).u - first(b).u || first(a).p - first(b).p);

function pool(mode, V, unit) {
  const inU = r => !unit || r.src.some(s => s.b === 'c1' && s.u === +unit);
  let l;
  if (mode === 'ru' || mode === 'ur' || mode === 'cit') l = POS.flatMap(([f]) => V[f]).filter(r => r.src.some(s => s.b !== 'c1' || (s.u > 0 && s.u < 19)));
  else if (mode === 'gen') l = V.substantive;
  else if (mode === 'pl') l = V.substantive.filter(r => r.pl && r.pl !== r.ro);
  else if (mode === 'art') l = V.substantive.filter(r => r.sgd);
  else if (mode === 'conj') l = V.verbe.filter(r => r.prez.every(Boolean) && !r.refl);
  else l = V.adjective.filter(r => new Set(r.forme).size > 1);
  return order(l.filter(inU));
}

const artikel = g => ({ m: 'un', f: 'o', n: 'un' }[g]);
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

// питання для картки: { q, sub, a:[відповіді], say, why, rule }
function question(mode, r, seen) {
  const V = D.byId;
  if (mode === 'ur') {
    const base = r.pos === 'verbe' ? r.inf : r.ro;
    const a = r.pos === 'verbe' ? [r.ro, (r.refl === 'ac' ? 'se ' : r.refl === 'dat' ? 'și ' : '') + base, base] : r.pos === 'substantive' ? [r.ro, `${artikel(r.g)} ${r.ro}`] : [r.ro, r.ro.replace(/[!?.…]+$/, '')];
    if (/ \/ /.test(r.ro)) a.push(...r.ro.split(' / '));
    return { q: r.ua, sub: { substantive: 'іменник, ' + { m: 'чоловічий рід', f: 'жіночий рід', n: 'середній рід' }[r.g], verbe: 'дієслово', adjective: 'прикметник', expresii: 'фраза' }[r.pos] || 'слово', a, say: r.ro, syn: true };
  }
  if (mode === 'pl') return { q: h('span', null, h('span.ro', { lang: 'ro', class: 'g-' + r.g }, `${artikel(r.g)} ${r.ro}`), ' → ', { m: 'doi', f: 'două', n: 'două' }[r.g], ' ___'), sub: r.ua, a: [r.pl], say: r.pl, rule: 'noun-form', why: { m: 'Чоловічий рід у множині закінчується на *-i*.', f: 'Жіночий рід у множині: *-e*, *-i* або *-le*.', n: 'Середній рід у множині: *-uri* або *-e*.' }[r.g] };
  if (mode === 'art') {
    const many = r.pld && r.pl && seen % 2 === 1;
    return { q: h('span.ro', { lang: 'ro', class: 'g-' + r.g }, many ? r.pl : `${artikel(r.g)} ${r.ro}`), sub: `${r.ua}. Додай означений артикль${many ? ' у множині' : ''}`, a: [many ? r.pld : r.sgd], say: many ? r.pld : r.sgd, why: D.rules[many ? 'art-pl' : r.g === 'f' ? 'art-f' : 'art-m'].x };
  }
  if (mode === 'conj') {
    const i = (hash(r.id) + seen) % 6, P = ['eu', 'tu', 'el / ea', 'noi', 'voi', 'ei / ele'];
    return { q: h('span.ro', { lang: 'ro' }, `${P[i]} ___`), sub: `${r.ro} — ${r.ua}. Форма «${PERS_UA[i]}»`, a: [r.prez[i]], say: `${P[i].split(' ')[0]} ${r.prez[i]}`, table: r };
  }
  if (mode === 'adj') {
    const l = NOUNS.map(i => V.get(i)).filter(Boolean);
    let n = l[(hash(r.id) + seen * 5) % l.length];
    const many = (hash(r.id) + seen) % 2 === 1;
    const i = many ? (n.g === 'm' ? 2 : 3) : n.g === 'f' ? 1 : 0;
    const np = many ? { m: 'doi', f: 'două', n: 'două' }[n.g] + ' ' + n.pl : artikel(n.g) + ' ' + n.ro;
    return { q: h('span', null, h('span.ro', { lang: 'ro', class: 'g-' + n.g }, np), ` ___`), sub: h('span', null, 'Постав ', h('b.ro', { lang: 'ro' }, r.ro), ` (${r.ua}) у потрібну форму`), a: [r.forme[i]], say: `${np} ${r.forme[i]}`, why: `${{ m: 'Чоловічий', f: 'Жіночий', n: 'Середній' }[n.g]} рід, ${many ? 'множина' : 'однина'}${n.g === 'n' ? (many ? ': як жіночий' : ': як чоловічий') : ''} → *${r.forme[i]}*. Усі форми: *${[...new Set(r.forme)].join(', ')}*.` };
  }
  return null;
}

const cfg = { mode: 'day', unit: '', rule: '' };
export async function train(box, [m]) {
  if ([DAY, ...MODES].some(x => x[0] === m)) cfg.mode = m;
  const [V, units, plan, rules] = await Promise.all([vocab(), load('content/units.json'), load('content/plan.json'), load('content/citire.json')]);
  const an = r => analyse(rules, r), fits = r => !cfg.rule || an(r).keys.includes(cfg.rule);
  let rec = null;                              // увімкнений мікрофон
  const fresh = due => freshNow({ set: S.set.fresh, plan: plan.days.find(d => d.d === iso())?.new, done: S.log[iso()]?.new || 0, due });
  const of = mode => k => mode === 'day' || k.startsWith(mode + ':');
  const stat = mode => { const ids = Object.keys(S.srs).filter(of(mode)); if (mode === 'cit') return { due: dueRead(S.srs).length, all: ids.length, ok: ids.filter(k => isRead(S.srs[k])).length }; return { due: dueKeys(S.srs).filter(of(mode)).length, all: ids.length, ok: ids.filter(k => isLearned(S.srs[k])).length }; };
  const menu = () => {
    rec?.stop();
    const s = stat(cfg.mode), cit = cfg.mode === 'cit';
    const l = S.log[iso()] || {};
    fillEl(box, head('Тренажер слів', 'Слово, яке вдалося згадати, повернеться пізніше. Помилка повернеться вже сьогодні.', ['#/words', 'Словник']),
      h('div.modes', { role: 'radiogroup', 'aria-label': 'Вид вправи' }, [DAY, ...MODES].map(([k, t, d]) => { const q = stat(k); return h('button.mode', { type: 'button', role: 'radio', 'aria-checked': String(k === cfg.mode), onclick: () => { cfg.mode = k; menu(); } }, h('b', null, t), h('small', null, d), q.due ? h('span.due', { title: 'чекають на повторення' }, String(q.due)) : null); })),
      h('label.sel', null, h('small', null, 'Звідки брати нові слова'), h('select', { onchange: e => { cfg.unit = e.target.value; } }, h('option', { value: '' }, 'За планом: спершу слова, що є в обох книгах'), units.filter(u => u.u > 0 && u.u < 19).map(u => h('option', { value: u.u, selected: String(cfg.unit) === String(u.u) }, `${u.u}. ${u.title}`)))),
      cit ? h('label.sel', null, h('small', null, 'Що тренувати'), h('select', { onchange: e => { cfg.rule = e.target.value; } }, h('option', { value: '' }, 'Усі правила потроху'), rules.rules.map(x => h('option', { value: x.k, selected: cfg.rule === x.k }, x.name))))
        : h('label.sel', null, h('small', null, 'Нових слів за один підхід'), h('select', { onchange: e => { S.set.fresh = +e.target.value; save(); } }, [0, 5, 10, 15, 20].map(n => h('option', { value: n, selected: S.set.fresh === n }, n ? String(n) : 'лише повторення')))),
      btn(s.due && !cit ? `Почати: ${s.due} на повторення` : 'Почати', go, 'pri wide', 'next'),
      !cit && s.due > 0 && S.set.fresh > 0 && fresh(s.due) === 0 && h('p.mut', null, 'Нових слів за планом сьогодні вже досить: у підході будуть лише повторення.'),
      cit ? h('p.mut', null, `Сьогодні прочитано ${l.read || 0} ${plural(l.read || 0, 'слово', 'слова', 'слів')}, усього без помилки: ${s.ok}.` + (s.due ? ` Повернеться через помилку: ${s.due}.` : ''))
        : h('p.mut', null, `Сьогодні: нових ${l.new || 0}, повторень ${l.rev || 0}${l.act ? `, перейшло до набору ${l.act}` : ''}.` + (cfg.mode === 'day' ? '' : ` У цьому режимі ${s.all} ${plural(s.all, 'картка', 'картки', 'карток')}, вивчено ${s.ok}.`)));
  };
  const go = () => {
    const day = cfg.mode === 'day', cit = cfg.mode === 'cit', P = pool(day ? 'ru' : cfg.mode, V, cfg.unit);
    // повторення беремо з усіх розділів, нові — лише з вибраного
    const known = k => D.byId.has(k.slice(k.indexOf(':') + 1)), due = dueKeys(S.srs).filter(k => of(cfg.mode)(k) && known(k));
    const news = P.map(r => `${day ? 'ru' : cfg.mode}:${r.id}`).filter(k => !S.srs[k]), f = fresh(due.length);
    // коли повторень назбиралося багато, нових слів для набору не додаємо
    const act = due.length > 80 ? 0 : Math.min(5, Math.max(0, ACT - (S.log[iso()]?.act || 0)));
    // читання: спершу колишні помилки, далі слова, у яких є що читати за правилами
    const back = cit ? dueRead(S.srs).filter(k => known(k) && fits(D.byId.get(k.slice(4)))).slice(0, READ) : [];
    const q = cit ? [...back, ...pickRead(P.filter(r => !S.srs['cit:' + r.id] && readable(r) && !an(r).loan && fits(r)), r => S.srs['ru:' + r.id], r => an(r).keys, READ - back.length).map(r => 'cit:' + r.id)]
      : day ? dayQueue(S.srs, news, { limit: 20, fresh: f, act }).filter(known) : pick([...due, ...news], S.srs, { limit: 20, fresh: f });
    if (!q.length) return fillEl(box, head('На сьогодні все', 'Карток на повторення нема. Додай нові слова або вибери інший вид вправи.'), h('div.row', null, btn('До вибору', menu, 'pri'), link('Речення', '#/sentences')));
    const queue = shuffle(q).map(k => ({ k, first: true }));
    let pos = 0, good = 0;
    const total = queue.length, wrong = [];
    const step = () => {
      rec?.stop();
      const it = queue[pos];
      if (!it) return end();
      const mode = it.k.slice(0, it.k.indexOf(':')), r = D.byId.get(it.k.slice(mode.length + 1)), c = S.srs[it.k];
      const rate = g => {
        if (it.first) {
          log(mode === 'cit' ? 'read' : c ? 'rev' : mode === 'ur' && S.srs['ru:' + r.id] ? 'act' : 'new');
          S.srs[it.k] = grade(c, g); save();
          if (g) good++; else wrong.push(r);
        }
        if (g === 0 && queue.length < total * 4) queue.push({ k: it.k, first: false });
      };
      const nextB = () => btn('Далі', () => { pos++; step(); }, 'pri wide', 'next');
      const stage = h('div.flash'), foot = h('div.flash-f');
      fillEl(box, h('div.run-h', null, bar(pos / queue.length, 'Пройдено карток'), h('small', null, it.first ? `${pos + 1} з ${total}` : 'Повтор помилки'), h('button.mini', { type: 'button', onclick: menu }, 'Закінчити')), stage, foot);
      const G = r.pos === 'substantive' ? 'g-' + r.g : '';
      if (mode === 'ru') {
        fillEl(stage, !c && it.first ? h('span.tag', null, 'нове слово') : '', h('p.big.ro', { lang: 'ro', class: G }, r.pos === 'substantive' && !r.proper ? `${artikel(r.g)} ${r.ro}` : r.ro), h('p.pron', null, `[${r.pr}]`), sayBtn(r.ro, 'big'));
        speak(r.ro, { quiet: true });
        const show = () => {
          stage.append(h('p.ans', null, r.ua), extra(r), examples(r));
          const a = (g, t, d, cls) => h('button.btn', { type: 'button', class: cls, onclick: () => { rate(g); pos++; step(); } }, h('b', null, t), h('small', null, d));
          const days = it.first ? grade(c, 2, 0)[1] : 0;
          fillEl(foot, h('div.rate', null, a(0, 'Не знаю', 'ще раз', 'r0'), a(1, 'Важко', it.first ? 'завтра' : 'далі', 'r1'), a(2, 'Знаю', !days ? 'далі' : days > 1 ? `через ${days} ${plural(days, 'день', 'дні', 'днів')}` : 'завтра', 'r2')));
        };
        fillEl(foot, btn('Показати переклад', show, 'pri wide', 'eye'));
      } else if (mode === 'cit') {
        reading(r, stage, foot, it.first ? c : null, it.first, g => { rate(g); pos++; step(); });
      } else if (mode === 'gen') {
        fillEl(stage, h('p.big.ro', { lang: 'ro' }, r.ro), h('p.ans', null, r.ua), sayBtn(r.ro, 'big'));
        const opts = [['m', 'Чоловічий', 'un, doi'], ['f', 'Жіночий', 'o, două'], ['n', 'Середній', 'un, două']];
        fillEl(foot, h('div.rate', null, opts.map(([g, t, d]) => h('button.btn', { type: 'button', class: 'gb-' + g, onclick: () => {
          const ok = g === r.g || D.vocab.substantive.some(x => x.ro === r.ro && x.g === g);
          rate(ok ? 2 : 0);
          const e = r.ro.slice(-1);
          const why = r.g === 'f' ? (e === 'ă' ? 'Слова на *-ă* майже завжди жіночі.' : e === 'e' ? 'Слова на *-e* бувають і жіночі, і чоловічі. Такі треба запам\'ятовувати з *o* або *un*.' : 'Запам\'ятай це слово разом з *o*.')
            : r.g === 'n' ? `Один — *un*, а два — *două*: ${r.pl ? `*un ${r.ro}, două ${r.pl}*` : 'множини нема'}.` : `Один — *un*, два — *doi*${r.pl ? `: *un ${r.ro}, doi ${r.pl}*` : ''}.`;
          stage.append(feedback({ ok, why }));
          fillEl(foot, h('p.center', null, h('b', { class: 'g-' + r.g }, { m: 'чоловічий рід', f: 'жіночий рід', n: 'середній рід' }[r.g])), nextB()); foot.querySelector('.btn').focus();
        } }, h('b', null, t), h('small', { lang: 'ro' }, d)))));
      } else {
        const x = question(mode, r, c?.[3] || 0);
        const act = () => {
          const v = f.inp.value;
          if (!v.trim()) return f.inp.focus();
          let res = check(v, x.a, D.forms), note = '';
          // синонім з тим самим перекладом теж зараховуємо
          if (!res.ok && x.syn) {
            const n = normalize(v).replace(/^(un|o|a|a se) /, '');
            const uas = new Set(r.ua.split(/[,;]/).map(s => s.trim()));
            const s = [...D.byId.values()].find(y => normalize(y.inf || y.ro) === n && y.ua.split(/[,;]/).some(t => uas.has(t.trim())));
            if (s) { res = { ok: true }; note = `Теж правильно. У книзі тут стоїть *${r.ro}*.`; }
          }
          f.inp.disabled = true;
          rate(res.ok ? (res.dia ? 1 : 2) : 0);
          stage.append(feedback({ ...res, best: x.a[0], msgs: mode === 'ur' && !res.dia ? [] : res.msgs, why: note || x.why || '' }), x.table ? h('div.forms', null, x.table.prez.map((p, i) => h('div.cellf', null, h('small', null, PERS_UA[i]), ro(p, { tap: false })))) : mode === 'ur' ? extra(r) : '');
          fillEl(foot, nextB()); foot.querySelector('.btn').focus({ preventScroll: true });
          showResult(box, foot);
          if (S.set.auto) speak(x.say, { quiet: true });
        };
        const f = roInput({ onenter: act });
        const grown = mode === 'ur' && !c && it.first && S.srs['ru:' + r.id];
        fillEl(stage, grown ? h('span.tag', null, 'уже впізнаєш, тепер набери') : '', h('p.big', null, x.q), h('p.ua', null, x.sub), f.el);
        fillEl(foot, h('div.row', null, btn('Перевірити', act, 'pri'), btn('Не знаю', () => {
          f.inp.disabled = true; rate(0);
          stage.append(h('div.fb.fb-no', null, h('div.best', null, sayBtn(x.say), h('div', null, h('small', null, 'Правильно:'), ro(x.a[0]))), x.why && h('p.why', null, md(x.why))), mode === 'ur' ? extra(r) : '');
          fillEl(foot, nextB()); foot.querySelector('.btn').focus();
        })));
        setTimeout(() => f.inp.focus({ preventScroll: true }), 50);
      }
    };
    const end = () => fillEl(box, h('div.done', null, h('p.done-n', null, `${good} з ${total}`), h('p', null, wrong.length ? 'Ці слова повернуться ще сьогодні:' : 'Жодної помилки.'),
      wrong.length ? h('ul.plain', null, wrong.map(r => h('li', null, h('span.ro', { lang: 'ro' }, r.ro), cit && h('span.pron', null, ` [${r.pr}]`), ' — ', r.ua))) : '',
      h('div.row', null, btn('Ще підхід', go, 'pri', 'next'), btn('Змінити вправу', menu), link('На головну', '#/'))));
    step();
  };
  // картка читання: слово без вимови → прочитати вголос → підказка за правилами → вимова, голос і оцінка
  const reading = (r, stage, foot, c, first, done) => {
    const a = an(r), tips = rules.rules.filter(x => a.keys.includes(x.k));
    const word = h('p.big', null, ro(r.ro, { tap: false })), tip = h('div.tips'), ans = h('div.read-a', { role: 'status' }), mic = h('div.mic', { role: 'status' });
    const why = () => h('ul', null, a.loan ? h('li', null, 'Запозичене слово: воно читається не за румунськими правилами, його треба запам\'ятати.') : tips.length ? tips.map(x => h('li', null, md(x.x))) : h('li', null, 'Тут усе читається так, як написано.'));
    const mark = () => fillEl(word, ro(a.marked, { tap: false }));
    const show = () => {
      if (!stage.isConnected) return;
      mark(); tip.replaceChildren(); micB?.remove();
      fillEl(ans, h('p.pron', null, `[${r.pr}]`), sayBtn(r.ro, 'big'), h('p.ans', null, r.ua), h('details.tips', null, h('summary', null, 'Чому так читається'), why()));
      speak(r.ro, { quiet: true });
      const b = (g, t, d, cls) => h('button.btn', { type: 'button', class: cls, onclick: () => done(g) }, h('b', null, t), h('small', null, d));
      fillEl(foot, h('p.center', null, 'Як вийшло прочитати?'), h('div.rate', null, b(0, 'Помилка', 'ще раз', 'r0'), b(1, 'Важко', first ? 'завтра' : 'далі', 'r1'), b(2, 'Добре', first && c && c[0] < 1 ? 'ще раз завтра' : 'далі', 'r2')));
      requestAnimationFrame(() => foot.scrollIntoView({ block: 'nearest' }));
    };
    const NOTE = ['Не збіглося зі словом. Браузер теж помиляється, тож послухай зразок і порівняй.', 'Майже те саме, різниця лише у значках. Звір їх зі зразком.', 'Браузер почув саме це слово.', 'Браузер записує числа цифрами. Звір зі зразком на слух.'];
    const micB = canListen && btn('Прочитати в мікрофон', async () => {
      if (rec) return rec.stop();
      stop();
      micB.classList.add('rec'); micB.lastChild.textContent = 'Слухаю…';
      const mine = rec = { stop() {} };
      try {
        const l = listen(() => {}, { word: true });
        mine.stop = l.stop;
        const t = await l.done, n = heardAs(l.alts(), r.ro);
        if (t) { fillEl(mic, h('p', null, h('small', null, 'Почуто: '), h('span.heard', { lang: 'ro' }, n === 2 ? r.ro : t)), h('p.mut', null, NOTE[n])); show(); }
        else fillEl(mic, h('p.mut', null, 'Нічого не почуто. Спробуй ще раз або натисни «Перевірити».'));
      } catch (e) { fillEl(mic, h('p.warn', null, e.message || 'Мікрофон не запустився.')); }
      if (rec === mine) rec = null;
      micB.classList.remove('rec'); micB.lastChild.textContent = 'Прочитати в мікрофон';
    }, '', 'mic');
    const hint = btn('Підказка', () => { hint.remove(); mark(); fillEl(tip, why()); }, '', 'eye');
    fillEl(stage, h('span.tag', null, 'прочитай уголос'), word, tip, mic, ans, micB);
    fillEl(foot, h('div.row', null, hint, btn('Перевірити', show, 'pri', 'say')));
  };
  menu();
}

function extra(r) {
  if (r.pos === 'substantive') return h('p.mut', null, r.pl ? ['множина ', h('span.ro', { lang: 'ro' }, r.pl)] : 'без множини', ', з артиклем ', h('span.ro', { lang: 'ro' }, r.sgd || '—'));
  if (r.pos === 'verbe') return h('p.mut.ro', { lang: 'ro' }, r.prez.filter(Boolean).slice(0, 3).join(', ') + '…');
  if (r.pos === 'adjective') return h('p.mut.ro', { lang: 'ro' }, [...new Set(r.forme)].join(', '));
  return '';
}
