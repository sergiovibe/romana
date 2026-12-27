"""Фонетика й словозміна румунської: наголос, вимова кирилицею, артикль, дієвідміни.

Наголос у вхідних даних позначено ВЕЛИКОЮ голосною (cAsă). Далі всюди форма
зберігається як пара (текст малими, індекс наголошеної літери або None).
"""
import re

V = set('aeiouăâî')
UP = {'A': 'a', 'E': 'e', 'I': 'i', 'O': 'o', 'U': 'u', 'Ă': 'ă', 'Â': 'â', 'Î': 'î'}
ACUTE = '\u0301'


def split_stress(s):
    """'cAsă' -> ('casă', 1)"""
    idx = [i for i, c in enumerate(s) if c in UP]
    return s.translate({ord(k): v for k, v in UP.items()}), (idx[0] if idx else None), len(idx)


def nuclei(w, stress=None):
    """Індекси складотворчих голосних."""
    out, i, n = [], 0, len(w)
    while i < n:
        c = w[i]
        if c not in V:
            i += 1
            continue
        nxt = w[i + 1] if i + 1 < n else ''
        prev = w[i - 1] if i else ''
        if c in 'eo' and nxt == 'a' and stress != i:
            out.append(i + 1)
            i += 2
            continue
        if c == 'i' and stress != i:
            if prev in V and prev != 'i' and i:                 # mai, doi
                i += 1
                continue
            if prev == 'i' and i == n - 1 and len(out) > 0:     # copii, vii
                i += 1
                continue
            if i == 0 and nxt in V:                             # iarnă
                i += 1
                continue
            if i == n - 1 and prev and prev not in V and out:   # flori
                if not (len(w) > 2 and prev in 'rl' and w[i - 2] not in V and w[i - 2] not in 'rl'):
                    i += 1
                    continue
            if prev in 'cg' and nxt in ('u', 'o') and nxt:      # ciudat
                i += 1
                continue
            if prev == 'h' and i > 1 and w[i - 2] in 'cg' and nxt and nxt in 'aou' and not split_chi(w, i):   # chiar
                i += 1
                continue
            if prev and prev in 'pbfvm' and nxt and nxt in 'ae' and stress == i + 1 and not w.startswith('pian') and not (w.endswith(HIATUS) and len(w) > 4):  # piept
                i += 1
                continue
        if c == 'u' and stress != i and prev in V and prev not in 'u' and (nxt in V or i == n - 1):
            i += 1
            continue
        out.append(i)
        i += 1
    return out


def split_chi(w, i):
    """chi, ghi перед голосною: schi-or і rochi-a читаються двома складами, chiar одним."""
    return w.startswith('schi') or (w[i + 1:] == 'a' and len(w) > 4)


def stress_like(src, si, dst):
    """Перенести наголос зі src на dst: той самий за рахунком склад."""
    if si is None:
        return None
    if src[:si + 1] == dst[:si + 1]:      # основа не змінилася: наголос на тій самій літері
        if dst[si] in 'eo' and dst[si + 1:si + 2] == 'a' and src[si + 1:si + 2] != 'a':   # frumos -> frumoasă
            return si + 1
        return si
    a = nuclei(src, si)
    k = a.index(si) if si in a else 0
    b = nuclei(dst)
    if not b:
        return None
    # підібрати варіант, де відповідна голосна справді складотворча
    for c in range(1, len(dst)):           # viață -> vieți: та сама літера перед наголосом
        if dst[c] in V and si and dst[c - 1] == src[si - 1] == 'i':
            nn = nuclei(dst, c)
            if c in nn and nn.index(c) == k:
                return c
    return b[min(k, len(b) - 1)]


def last_nucleus(w):
    if re.search('[aăeou]i[tmț]i?$', w):            # locuit, trăit, construim, locuiți: і складотворче
        return len(re.sub('[tmț]i?$', '', w)) - 1
    b = nuclei(w)
    return b[-1] if b else None


OVERRIDE = {}
STEM = {}       # початок слова -> вимова (запозичення з усіма закінченнями)


HIATUS = ('iez', 'iezi', 'iază', 'iem', 'iați', 'ieze', 'iat', 'ia')


def pron_word(w, si):
    key = w.lower()
    if key in OVERRIDE:
        return OVERRIDE[key]
    for st, p in STEM.items():
        if key.startswith(st):
            rest = key[len(st):]             # закінчення читаємо як частину слова: -ele, а не «єле»
            return p + (pron_word('ar' + rest, None)[2:] if rest and rest[0] in V else pron_word(rest, None))
    w = key
    n = len(w)
    nuc = nuclei(w, si)
    mark = si if (si is not None and len(nuc) > 1) else None
    only_i = sum(c in V for c in w) == 1
    out = []

    def vow(ch, pos):
        out.append(ch + (ACUTE if pos == mark else ''))

    SOFT = {'a': 'я', 'e': 'є', 'u': 'ю', 'o': 'йо', 'ă': 'йə', 'i': 'ї', 'â': 'йи', 'î': 'йи'}
    HARD = {'a': 'а', 'e': 'е', 'u': 'у', 'o': 'о', 'ă': 'ə', 'i': 'і', 'â': 'и', 'î': 'и'}
    CONS = {'b': 'б', 'd': 'д', 'f': 'ф', 'h': 'х', 'j': 'ж', 'k': 'к', 'l': 'л', 'm': 'м', 'n': 'н',
            'p': 'п', 'r': 'р', 's': 'с', 'ș': 'ш', 't': 'т', 'ț': 'ц', 'v': 'в', 'w': 'в', 'z': 'з',
            'y': 'й', 'q': 'к'}
    if w in ('el', 'ea', 'ei', 'ele', 'eu', 'este', 'ești', 'e', 'era', 'eram', 'erai', 'erau', 'erați', 'ele'):
        first_j = True
    else:
        first_j = False
    i = 0

    def glide_i(pos, after):
        """i у позиції pos: повертає True, якщо це й/ь, а не повний голосний."""
        return pos != si

    while i < n:
        c = w[i]
        nx = w[i + 1] if i + 1 < n else ''
        nx2 = w[i + 2] if i + 2 < n else ''
        prev = w[i - 1] if i else ''
        # --- c, g з м'якими голосними
        if c in 'cg':
            hard, soft = ('к', 'ч') if c == 'c' else ('ґ', 'дж')
            if nx == 'h' and nx2 in 'ei' and nx2:
                j = i + 2
                a = w[j + 1] if j + 1 < n else ''
                if nx2 == 'e' and a == 'a' and si != j:
                    out.append(hard); vow('я', j + 1); i = j + 2; continue
                if nx2 == 'i' and a in V and a and si != j and a not in 'ei' and not split_chi(w, j):
                    out.append(hard); vow({'a': 'я', 'o': 'ьо', 'u': 'ю', 'ă': 'ьə'}.get(a, 'і'), j + 1); i = j + 2; continue
                if nx2 == 'i' and j == n - 1 and si != j and not only_i:
                    out.append(hard + 'ь'); i = j + 1; continue
                out.append(hard); w2 = 'е' if nx2 == 'e' else 'і'
                vow(w2, j); i = j + 1
                if nx2 == 'i' and a in ('e', 'a') and (a == 'e' or split_chi(w, j)):    # rochie, schiază
                    vow(SOFT[a], i); i += 1
                continue
            if nx == 'e':
                j = i + 1
                if nx2 == 'a' and si != j:
                    out.append(soft); vow('а', j + 1); i = j + 2; continue
                out.append(soft); vow('е', j); i = j + 1; continue
            if nx == 'i':
                j = i + 1
                if nx2 in ('u', 'o') and nx2 and si != j and not re.search('[cg]io(s|și|asă|ase|asa)$', w):
                    out.append(soft); vow(HARD[nx2], j + 1); i = j + 2; continue
                if j == n - 1 and si != j and not only_i:
                    out.append(soft + 'ь'); i = j + 1; continue
                out.append(soft); vow('і', j); i = j + 1
                if nx2 == 'e':
                    vow('є', i); i += 1
                elif nx2 == 'a' and i == n - 1:
                    vow('я', i); i += 1
                elif nx2 == 'i' and i == n - 1:
                    out.append('й'); i += 1
                continue
            out.append(hard); i += 1; continue
        if c == 'x':
            out.append('ґз' if i == 1 and w[0] == 'e' and nx in V and nx else 'кс'); i += 1; continue
        if c in CONS:
            if nx == c and c not in 'n':
                i += 1; continue
            if nx == 'i':
                j = i + 1
                if j == n - 1 and si != j and not only_i:
                    cl = c in 'rl' and prev and prev not in V and prev not in 'rl'
                    if not cl:
                        out.append(CONS[c] + 'ь'); i = j + 1; continue
                    out.append(CONS[c]); vow('і', j); i = j + 1; continue
                if nx2 in ('a', 'e') and nx2 and si != j and c in 'pbfvm' and si == j + 1 and (i == 0 or prev not in V or True) and not w.startswith('pian') and not (w.endswith(HIATUS) and len(w) > 4):
                    out.append(CONS[c] + 'ʼ'); vow(SOFT[nx2], j + 1); i = j + 2; continue
            out.append(CONS[c]); i += 1; continue
        if c in V:
            if c == 'e' and nx == 'a' and si != i:
                if i == 0 and first_j:
                    vow('я', 1)
                elif prev == 'e':
                    vow('я', i + 1)
                elif i == 0:
                    vow('я', i + 1)
                else:
                    out.append('е'); vow('а', i + 1)
                i += 2; continue
            if c == 'e' and i == 0 and first_j:
                vow('є', 0); i += 1; continue
            if c == 'i':
                if i == 0 and nx in V and nx and si != 0:
                    vow(SOFT[nx], 1); i += 2; continue
                if prev in V and prev and si != i:
                    if prev == 'i' and i >= 1:
                        out.append('й' if i == n - 1 else 'і'); i += 1; continue
                    if nx in V and nx:
                        if nx == 'i':
                            out.append('ї' if i + 1 == n - 1 else 'ї'); i += 2; continue
                        if nx == 'e' and w[i + 2:i + 3] == 'a' and si != i + 1:
                            out.append('є'); vow('а', i + 2); i += 3; continue
                        vow(SOFT[nx], i + 1); i += 2; continue
                    out.append('й'); i += 1; continue
                if prev in V and prev and si == i:
                    vow('і', i); i += 1
                else:
                    vow('і', i); i += 1
                if i < n:
                    if w[i] == 'e' and not (w[i + 1:i + 2] == 'a' and si != i):
                        vow('є', i); i += 1
                    elif w[i] == 'a' and (i == n - 1 or re.match('a(ză|t|tă|te|ți|re|se)$', w[i:])):
                        vow('я', i); i += 1
                    elif w[i] == 'i' and si != i:
                        out.append('й' if i == n - 1 else 'і'); i += 1
                continue
            vow(HARD[c], i); i += 1; continue
        out.append(c); i += 1
    return ''.join(out)


def pron(forms):
    """forms: список (слово, si) -> рядок вимови"""
    return ' '.join(pron_word(w, s) for w, s in forms)


# ---------- артикль ----------
def definite(sg, si, g, pl):
    """(означена форма однини, множини)"""
    if g == 'f':
        if sg.endswith('ie'):
            d = sg[:-1] + 'a'
        elif sg.endswith('ă'):
            d = sg[:-1] + 'a'
        elif sg.endswith('ea') and (si is None or si >= len(sg) - 2):
            d = sg + 'ua'
        elif sg.endswith('e'):
            d = sg + 'a'
        elif sg.endswith('a'):
            d = sg + 'ua'
        else:
            d = None
    else:
        if sg.endswith('u') or sg.endswith('ă'):
            d = sg + 'l'
        elif sg.endswith('e'):
            d = sg + 'le'
        else:
            d = sg + 'ul'
    dp = None
    if pl and pl != '-':
        dp = pl + ('i' if g == 'm' else 'le')
    return d, dp


# ---------- дієслово ----------
def conj_regular(inf, typ):
    """Правильні типи; повертає (6 форм з наголосом, conj з наголосом)."""
    if typ == 'I-ez':
        st = inf[:-1]
        if st.endswith(('c', 'g')):
            h = st + 'h'
            f = [h + 'Ez', h + 'Ezi', h + 'eAză', st + 'Ăm', st + 'Ați', h + 'eAză']
            return f, h + 'Eze'
        if st.endswith('i'):
            f = [st + 'Ez', st + 'Ezi', st + 'Ază', st + 'Em', st + 'Ați', st + 'Ază']
            return f, st + 'Eze'
        f = [st + 'Ez', st + 'Ezi', st + 'eAză', st + 'Ăm', st + 'Ați', st + 'eAză']
        return f, st + 'Eze'
    if typ == 'IV-esc':
        st = inf[:-1]
        if inf.endswith(('ui', 'ăi', 'ii', 'oi', 'ai')):
            f = [st + 'iEsc', st + 'iEști', st + 'iEște', st + 'Im', st + 'Iți', st + 'iEsc']
            return f, st + 'iAscă'
        f = [st + 'Esc', st + 'Ești', st + 'Ește', st + 'Im', st + 'Iți', st + 'Esc']
        return f, st + 'eAscă'
    if typ == 'IV-ăsc':
        st = inf[:-1]
        f = [st + 'Ăsc', st + 'Ăști', st + 'Ăște', st + 'Âm', st + 'Âți', st + 'Ăsc']
        return f, st + 'eAscă' if False else st + 'Ască'
    raise ValueError(typ)


def stress_paradigm(group, forms, conj):
    """Розставити наголоси у формах, де вказано лише форму 1-ї особи."""
    base = None
    for f in forms:
        if f != '-':
            w, s, k = split_stress(f)
            if k:
                base = (w, s)
                break
    if base is None:
        for f in forms:
            if f != '-':
                w, _, _ = split_stress(f)
                nn = nuclei(w)
                base = (w, nn[0] if nn else None)
                break
    out = []
    for i, f in enumerate(forms):
        if f == '-':
            out.append(None)
            continue
        w, s, k = split_stress(f)
        if k:
            out.append((w, s))
            continue
        if i in (3, 4) and not group.startswith('III'):
            out.append((w, last_nucleus(w)))
        else:
            out.append((w, stress_like(base[0], base[1], w)))
    w, s, k = split_stress(conj)
    c = (w, s if k else stress_like(base[0], base[1], w))
    return out, c
