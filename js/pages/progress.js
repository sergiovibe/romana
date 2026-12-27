import { h, fillEl, head, btn, toast, bar, plural } from '../ui.js';
import { D } from '../data.js';
import { S, save, exportFile, importFile, reset, streak } from '../store.js';
import { speak, roVoices, voiceState } from '../speech.js';
import { MODES } from './train.js';
import { isLearned, isDue, isRead, dueRead } from '../srs.js';
import { theme } from '../theme.js';

const voiceHelp = () => h('div', null, h('p', null, 'На цьому пристрої нема румунського голосу, тому озвучення мовчить. Його можна додати безкоштовно:'),
  h('ul', null,
    h('li', null, h('b', null, 'Android: '), 'у налаштуваннях телефона знайди «Синтез мовлення», вибери Google і завантаж голосові дані для румунської.'),
    h('li', null, h('b', null, 'iPhone: '), 'Параметри → Доступність → Вимовлений вміст → Голоси → Румунська.'),
    h('li', null, h('b', null, 'Комп\'ютер: '), 'відкрий сайт у Microsoft Edge, там румунські голоси зазвичай уже є.')),
  h('p.mut', null, 'Назви пунктів залежать від версії системи.'));

export function progress(box) {
  const draw = () => {
    const cards = Object.entries(S.srs), ready = [...D.topics.values()].filter(t => t.file);
    const vs = roVoices(), st = voiceState(), n = streak();
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async () => {
      if (!file.files[0] || (cards.length && !confirm('Прогрес із файлу замінить поточний. Продовжити?'))) return;
      try { await importFile(file.files[0]); theme(); draw(); toast('Прогрес завантажено.'); } catch (e) { toast(e instanceof SyntaxError ? 'Файл пошкоджений або це не файл прогресу.' : e.message); }
    } });
    const seg = (key, label, opts, after) => h('div', null, h('p.lbl', null, label), h('div.seg', { role: 'radiogroup', 'aria-label': label },
      opts.map(([v, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.set[key] === v), onclick: () => { S.set[key] = v; save(); after?.(); draw(); } }, t))));
    const read = cards.filter(([k]) => k.startsWith('cit:')).map(x => x[1]);
    const modes = MODES.filter(([k]) => k !== 'cit').map(([k, t]) => [t, cards.filter(([x]) => x.startsWith(k + ':')).map(x => x[1])]).filter(x => x[1].length);
    fillEl(box, head('Прогрес і налаштування', n ? `Ти займаєшся ${n} ${plural(n, 'день', 'дні', 'днів')} поспіль.` : '', ['#/', 'Сьогодні']),
      h('section', null, h('h2', null, 'Картки'), modes.length || read.length
        ? h('ul.plain', null, modes.map(([t, c]) => { const ok = c.filter(isLearned).length; return h('li', null, h('b', null, t), bar(ok / c.length, t), h('small', null, `вивчено ${ok} з ${c.length}, чекають на повторення: ${c.filter(x => isDue(x)).length}`)); }),
          read.length ? h('li', null, h('b', null, 'Читання вголос'), bar(read.filter(isRead).length / read.length, 'Читання вголос'), h('small', null, `прочитано без помилки ${read.filter(isRead).length} з ${read.length}, повернеться через помилку: ${dueRead(S.srs).length}`)) : null)
        : h('p.mut', null, 'Карток ще нема. Почни з тренажера слів.')),
      h('section', null, h('h2', null, 'Теми'), h('ul.plain', null, ready.map(t => { const b = S.topics[t.n]?.best || 0; return h('li', null, h('a', { href: '#/grammar/' + t.n }, t.title), bar(b, t.title), h('small', null, b ? `найкращий результат ${Math.round(b * 100)}%` : 'вправи ще не пройдено')); }))),
      h('section', null, h('h2', null, 'Перенести прогрес'), h('p', null, 'Прогрес зберігається в цьому браузері. Щоб продовжити на іншому пристрої або не втратити його, збережи файл.'),
        h('div.row', null, btn('Зберегти у файл', exportFile, 'pri'), btn('Завантажити з файлу', () => file.click())), file),
      h('section', null, h('h2', null, 'Голос'), st === 'none' ? voiceHelp() : h('p', null, st === 'ok' ? `Румунський голос є: ${vs[0].name}.` : 'Натисни «Перевірити». Якщо тихо, онови сторінку.'),
        vs.length > 1 && h('label.sel', null, h('small', null, 'Який голос'), h('select', { onchange: e => { S.set.voice = e.target.value; save(); speak('Bună ziua! Eu învăț limba română.'); } }, vs.map(v => h('option', { value: v.voiceURI, selected: v.voiceURI === S.set.voice }, v.name)))),
        seg('rate', 'Швидкість', [[0.6, 'повільно'], [0.85, 'звично'], [1, 'як у житті']]),
        seg('auto', 'Озвучувати правильні відповіді', [[true, 'так'], [false, 'ні']]),
        st !== 'none' && btn('Перевірити', () => speak('Bună ziua! Eu învăț limba română.'), '', 'say')),
      h('section', null, h('h2', null, 'Вигляд'), seg('theme', 'Тема', [['auto', 'як на пристрої'], ['light', 'світла'], ['dark', 'темна']], theme)),
      h('section', null, h('h2', null, 'Почати з нуля'), h('p.mut', null, 'Видаляє картки, результати й нотатки на цьому пристрої.'),
        btn('Стерти прогрес', () => { if (confirm('Стерти весь прогрес? Повернути його можна буде лише зі збереженого файлу.')) { reset(); theme(); draw(); toast('Прогрес стерто.'); } }, 'danger')));
  };
  draw();
}
