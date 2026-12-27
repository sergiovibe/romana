// Озвучення (Web Speech API, ro-RO) і розпізнавання мовлення.
import { S } from './store.js';
const synth = globalThis.speechSynthesis;
let voices = [];
const refresh = () => { voices = synth ? synth.getVoices() : []; };
refresh();
synth?.addEventListener?.('voiceschanged', refresh);

const isRo = v => /^ro([-_]|$)/i.test(v.lang);
export const roVoices = () => { if (!voices.length) refresh(); return voices.filter(isRo); };
// 'ok' — є румунський голос; 'none' — голоси є, румунського нема; 'unknown' — браузер ще не віддав список
export const voiceState = () => (!synth ? 'none' : roVoices().length ? 'ok' : voices.length ? 'none' : 'unknown');

let onMissing = () => {};
export const setMissing = f => { onMissing = f; };
export const stop = () => synth?.cancel();

export function speak(text, { rate = S.set.rate, quiet = false } = {}) {
  return new Promise(done => {
    if (voiceState() === 'none') { if (!quiet) onMissing(); return done(false); }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/_{2,}/g, ' ').replace(/[„”«»*→]/g, ' '));
    u.lang = 'ro-RO';
    const v = roVoices().find(x => x.voiceURI === S.set.voice) || roVoices().find(x => /natural|online|enhanced|premium/i.test(x.name)) || roVoices()[0];
    if (v) u.voice = v;
    u.rate = rate;
    const t = setTimeout(() => done(true), 1500 + text.length * 160 / rate);
    u.onend = () => { clearTimeout(t); done(true); };
    u.onerror = () => { clearTimeout(t); done(false); };
    synth.speak(u);
  });
}

const Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const canListen = !!Rec;
const WHY = { 'not-allowed': 'Браузер не має дозволу на мікрофон. Дозволь його в налаштуваннях сайту.', 'no-speech': 'Нічого не чути. Говори ближче до мікрофона.', network: 'Розпізнавання працює лише з інтернетом.', 'audio-capture': 'Мікрофон не знайдено.', 'language-not-supported': 'Цей браузер не розпізнає румунську.' };
// word: одне слово. Мікрофон вимкнеться сам, а alts() віддасть усі варіанти, які почув браузер
export function listen(onText, { word = false } = {}) {
  const r = new Rec(), alts = [];
  r.lang = 'ro-RO'; r.interimResults = true; r.continuous = !word;
  if (word) r.maxAlternatives = 5;
  const p = new Promise((ok, no) => {
    let fin = '', err = null;
    r.onresult = e => { let t = ''; for (const x of e.results) t += x[0].transcript + ' '; fin = t.trim(); if (word) for (const x of e.results) for (const a of x) alts.push(a.transcript); onText(fin); };
    r.onerror = e => { if (e.error !== 'aborted') err = WHY[e.error] || 'Розпізнати не вдалося. Спробуй ще раз.'; };
    r.onend = () => (err && !fin ? no(new Error(err)) : ok(fin));
  });
  r.start();
  return { stop: () => r.stop(), done: p, alts: () => alts };
}
