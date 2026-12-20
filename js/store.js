// Прогрес у localStorage. Один об'єкт, щоб легко зберегти у файл і перенести на інший пристрій.
import { today } from './srs.js';
const KEY = 'romana.v1';
const empty = () => ({ v: 1, srs: {}, topics: {}, sent: {}, oral: {}, days: {}, log: {}, exams: [], my: {}, set: { theme: 'auto', rate: 0.85, fresh: 10, auto: true, g: 'm' } });

function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) { const e = empty(); return { ...e, ...s, set: { ...e.set, ...s.set } }; }
  } catch { /* пошкоджені дані: починаємо з порожнього */ }
  return empty();
}
export const S = read();
export let saveFailed = false;

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch { saveFailed = true; }
}
// інша вкладка змінила прогрес: підхоплюємо, щоб не затерти
addEventListener('storage', e => { if (e.key === KEY) Object.assign(S, read()); });

export const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function log(what, n = 1) {
  const l = (S.log[iso()] ||= {});
  l[what] = (l[what] || 0) + n;
  save();
}
export function streak() {
  let n = 0;
  const d = new Date();
  if (!S.log[iso(d)]) d.setDate(d.getDate() - 1);
  while (S.log[iso(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const dueCount = () => { const t = today(); return Object.values(S.srs).filter(c => c[1] <= t).length; };

export function exportFile() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
  a.download = `romana-progres-${iso()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function importFile(file) {
  const s = JSON.parse(await file.text());
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  if (!obj(s) || s.v !== 1 || !obj(s.srs) || !obj(s.topics) || !obj(s.log)) throw new Error('Це не файл прогресу з цього сайту.');
  for (const k in S) delete S[k];
  const e = empty();
  Object.assign(S, e, s, { set: { ...e.set, ...s.set } });
  save();
}
export function reset() { for (const k in S) delete S[k]; Object.assign(S, empty()); save(); }
