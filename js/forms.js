// Покажчик форм: за будь-якою формою слова знаходить основну форму, переклад і граматичні ознаки.
const PERS = ['eu', 'tu', 'el', 'noi', 'voi', 'ei'];
export const PERS_UA = ['я', 'ти', 'він / вона', 'ми', 'ви', 'вони'];
const NOUN = { ro: 'однина', pl: 'множина', sgd: 'однина з артиклем', pld: 'множина з артиклем' };
const ADJ = ['чол. однина', 'жін. однина', 'чол. множина', 'жін. / сер. множина'];
const POS = { pronume: 'займенник', numerale: 'числівник', prepozitii: 'прийменник', adverbe: 'прислівник', conjunctii: 'сполучник', intrebari: 'питальне слово' };

export function buildForms(vocab) {
  const map = new Map();
  const add = (form, e) => {
    if (!form) return;
    const k = form.toLowerCase();
    const l = map.get(k);
    if (!l) map.set(k, [e]);
    else l.push(e);
  };
  // службові слова першими: «la», «care», «nu» важливіші за омоніми
  for (const f of ['intrebari', 'prepozitii', 'conjunctii', 'pronume', 'adverbe', 'numerale'])
    for (const r of vocab[f] || []) add(r.ro, { r, pos: f, feat: '', name: POS[f], pr: r.pr });
  for (const r of vocab.verbe || []) {
    r.prez.forEach((x, i) => add(x, { r, pos: 'verbe', feat: 'p' + i, name: `${PERS_UA[i]} — теперішній час`, pr: r.prprez[i] }));
    if (r.inf === 'fi') add('e', { r, pos: 'verbe', feat: 'p2', name: 'він / вона — теперішній час', pr: 'є' });
    if (r.conj !== r.prez[2]) add(r.conj, { r, pos: 'verbe', feat: 'c', name: 'він / вона / вони після să', pr: r.prconj });
    add(r.inf, { r, pos: 'verbe', feat: 'inf', name: 'неозначена форма', pr: r.pr.replace(/^а(-шь)? (се )?/, '') });
    add(r.part, { r, pos: 'verbe', feat: 'part', name: 'дієприкметник', pr: r.prpart });
  }
  for (const r of vocab.substantive || [])
    for (const k of ['ro', 'sgd', 'pl', 'pld']) add(r[k], { r, pos: 'substantive', feat: k, name: NOUN[k], pr: { ro: r.pr, sgd: r.prd, pl: r.prpl, pld: r.prpd }[k] });
  for (const r of vocab.adjective || [])
    r.forme.forEach((x, i) => { if (r.forme.indexOf(x) === i) add(x, { r, pos: 'adjective', feat: 'a' + i, name: ADJ[i], pr: r.prf[i] }); });
  for (const r of vocab.tari || []) add(r.ro, { r, pos: 'tari', feat: '', name: 'країна', pr: r.pr });
  return map;
}

export const persons = (map, w) => {
  const s = new Set();
  for (const e of map?.get(w) || []) if (e.pos === 'verbe' && e.feat[0] === 'p' && e.feat !== 'part') s.add(PERS[+e.feat[1]]);
  return s;
};
