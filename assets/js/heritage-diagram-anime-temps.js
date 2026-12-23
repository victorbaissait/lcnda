/* LCNDA — 📊 Diagrammes animés, propositions 1 à 10 : ceux qui changent avec les années (maquette docs/design/diagrammes-animes.html).
 *  Aucune sorte nouvelle : les sortes de ext.diagramRender.KINDS reçoivent time {range, at} (contrat de heritage-diagram-perso.js), donc la barre ▶,
 *  la vidéo, « 🎞 Animer » (Studio) et « 📤 Envoyer vers… » marchent comme pour les autres. Sans année demandée, le dessin d'avant, au caractère près.
 *    1. 🏁 bump        les lignes avancent, le nom suit au bout ;           2. 🕸 radar     la toile se déforme, échelle fixe ;
 *    3. ▭ treemap      les rectangles changent de taille, pas de rangée ;   4. ☁️ wordcloud chaque mot reste à sa place ;
 *    5. 🏛 parliament   siège après siège, élection après élection ;          6. 🎻 violin, histogram, boxplot : la bosse glisse, axes fixes ;
 *    7. 🎼 chord        les rubans s'épaississent, huit lieux au plus ;       8. 🕸️ network   les liens apparaissent à leur date, points fixes ;
 *    9. 🌸 monthrose    les douze parts bougent, même échelle ;              10. 📉 fasurvie  la courbe se soulève, trace des époques passées.
 *  D'où viennent les années :
 *    · une colonne « Année » sur chaque ligne (violon, histogramme, moustaches, survie, réseau) ;
 *    · le tableau « Les années (pour l'animation) » = spec.dated (radar, rectangles, mots, assemblée, accord, rose) ;
 *    · des colonnes ou des groupes nommés par époque : « 1850s », « 1850–1860 », « XIXe s. ».
 *  Trois façons de lire (spec.o.epo.mode) : win = fenêtre glissante (de vrais nombres), cum = depuis le début, mid = entre deux dates connues
 *  (valeurs calculées : c'est écrit dans l'image). Chaque image se calcule seule, sans la précédente ; les places viennent de TOUTE la période.
 *  Jamais un vivant ni une fiche confidentielle : la base est lue par api diagram_epoques (lib/diagram_anime_temps.php) qui les écarte.
 *  spec.o.epo = {mode, win, norm: 'share' | 'count', ghost, min, word}. API : ext.animeTemps. Essai : tests/test-diagrammes-animes-1.js */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R) return;
    const K = R.KINDS, A = () => root.LCNDA_APP;
    const i18n = (s, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 100) / 100;
    const blank = v => v === '' || v === null || v === undefined;
    const numOf = v => { if (blank(v) || typeof v === 'object') return NaN; const n = Number(String(v).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
    const fmt = (n, d = 0) => Number(n || 0).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const Y = y => String(Math.round(y));
    const str = (v, n = 80) => String(v ?? '').trim().slice(0, n), fold = s => str(s).toLowerCase();
    const list = v => (Array.isArray(v) ? v : []).filter(r => r && typeof r === 'object');
    const pal = spec => { const own = Array.isArray(spec.o?.colors) ? spec.o.colors.map(c => R.color(c, '')).filter(Boolean).slice(0, 24) : []; return own.length ? own : R.PALETTES[spec.o?.palette] || R.PALETTES.vive; };
    const contrast = c => { const m = String(c).match(/^#([0-9a-f]{6})\b/i); if (!m) return '#fff'; const [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#1d1d1f' : '#fff'; };
    const cut = (s, max, fs) => { s = String(s ?? ''); if (R.textW(s, fs) <= max) return s; const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && R.textW(s + '…', fs) > max) s = s.slice(0, -1); return s + '…'; };
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', rotate = 0, halo = ''} = {}) => `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="middle" font-weight="${weight}" fill="${fill}"${halo ? ` stroke="${halo}" stroke-width="${r2(size * .25)}" paint-order="stroke"` : ''}${rotate ? ` transform="rotate(${r2(rotate)} ${r2(x)} ${r2(y)})"` : ''}>${esc(s)}</text>`;
    /** une image calculée entre deux dates : ses chiffres ne valent rien dans une bulle, seul le nom reste (« 🎨 Refaire le dessin » retrouve chaque morceau par ce nom, image après image) */
    const nameTips = s => s.replace(/<title>([^<]*)<\/title>/g, (m, t) => { const n = t.split('\n')[0].split(/\s?:\s/)[0].replace(/\s[—·]\s[+−-]?\d[^—·]*$/, '').trim(); return n ? `<title>${n}</title>` : ''; });
    const orig = {};

    /* ═════════ Les époques ═════════ */
    const ROMAN = s => { const V = {I: 1, V: 5, X: 10, L: 50}; let t = 0, last = 0; for (const c of [...s.toUpperCase()].reverse()) { const v = V[c]; t += v < last ? -v : v; last = Math.max(last, v); } return t; };
    /** « 1850s », « 1850 », « 1850–1860 », « XIXe s. », « 19. Jh. »… → {a, b, t : l'année où ses chiffres sont vrais} ; null : pas une époque */
    function period(label) {
        const s = str(label, 60); let m;
        if ((m = s.match(/^\D{0,20}(\d{3,4})\s*(?:[-–—/]|à|au|to|bis|a|do|tot)\s*(\d{3,4})\D{0,6}$/i))) { const a = +m[1], b = +m[2]; return b > a ? {a, b, t: (a + b) / 2} : null; }
        if ((m = s.match(/^(\d{3,4})\s*s$/i))) return {a: +m[1], b: +m[1] + 9, t: +m[1]};
        if ((m = s.match(/^([IVXL]{1,6})\s*(?:e|è|ème|er|º|°|th|\.)?\s*(?:s\b|s\.|si|c\b|c\.|cent|sec|w\b|w\.|wiek|jh|jahr|eeuw|$)/i)) || (m = s.match(/^(\d{1,2})\s*(?:e|è|ème|er|º|°|th|st|nd|rd|\.)\s*(?:s\b|s\.|si|c\b|c\.|cent|sec|w\b|w\.|wiek|jh|jahr|eeuw)/i))) { const c = /^\d/.test(m[1]) ? +m[1] : ROMAN(m[1]); return c >= 1 && c <= 21 ? {a: (c - 1) * 100 + 1, b: c * 100, t: (c - 1) * 100 + 50} : null; }
        const ys = s.match(/\d{3,4}/g) || []; return ys.length === 1 && +ys[0] >= 100 ? {a: +ys[0], b: +ys[0], t: +ys[0]} : null;
    }
    /** des noms qui sont tous des époques différentes, dans l'ordre du temps ; null sinon */
    function periods(names) { if (names.length < 2) return null; const P = names.map((n, i) => { const p = period(n); return p && {...p, i, label: str(n, 60)}; }); if (P.some(p => !p)) return null; P.sort((x, y) => x.t - y.t); return P.every((p, i) => !i || p.t > P[i - 1].t) ? P : null; }
    const yearOf = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : null; const m = str(v, 40).match(/-?\d{3,4}/); return m ? +m[0] : null; };
    const epo = spec => (spec.o?.epo && typeof spec.o.epo === 'object' ? spec.o.epo : {});
    const winOf = e => clamp(Math.round(numOf(e.win)) || 50, 1, 300), minOf = (e, d = 8) => clamp(Math.round(numOf(e.min)) || d, 1, 1000);
    const stop = why => ({why});
    const FEW = 'Pas assez de dates pour animer ce diagramme (lignes avec une année : {n} ; il en faut au moins 2 différentes).';

    /** où l'on peut s'arrêter : de la première à la dernière année qui a assez de données (count(année) → nombre) */
    function span(lo, hi, count, min) {
        let a = null, b = null, best = 0; const st = Math.max(1, Math.ceil((hi - lo) / 1500));
        for (let y = Math.floor(lo); y <= hi; y += st) { const n = count(y); best = Math.max(best, n); if (n >= min) { if (a === null) a = y; b = y; } }
        return a !== null && b > a ? {from: a, to: b, best} : {best};
    }
    const scan = (from, to, n = 48) => Array.from({length: n + 1}, (_, i) => from + (to - from) * i / n);
    const inWin = (t, y, mode, w) => (mode === 'cum' ? t <= y + 1e-9 : t >= y - w / 2 && t < y + w / 2);
    const winText = (y, mode, w, first) => (mode === 'cum' ? [Y(first), Y(Math.floor(y + 1e-6))] : [String(Math.ceil(y - w / 2)), String(Math.ceil(y + w / 2) - 1)]);
    /** la phrase de l'image : l'intervalle et le nombre, toujours */
    const WORDS = {born: ['Personnes nées entre {a} et {b} : {n}', 'Personnes nées de {a} à {b} : {n}'], married: ['Mariages de {a} à {b} : {n} âges connus', 'Mariages de {a} à {b} : {n} âges connus'], '': ['Entre {a} et {b} : {n} données', 'De {a} à {b} : {n} données']};
    const say = (e, y, mode, w, first, n) => { const [a, b] = winText(y, mode, w, first); return i18n((WORDS[e.word] || WORDS[''])[mode === 'cum' ? 1 : 0], {a, b, n: fmt(n)}); };
    const NOTE = {
        win: w => i18n('Chaque image compte {w} ans de données : l’année affichée est au milieu.', {w}),
        cum: () => i18n('Chaque image compte tout ce qui précède l’année affichée.'),
        mid: () => i18n('Entre deux dates connues, les valeurs sont calculées, pas relevées.')};
    const between = (P, y) => { let i = 0; while (i < P.length - 2 && y > P[i + 1].t) i++; const A0 = P[i], B = P[i + 1], f = clamp((y - A0.t) / (B.t - A0.t || 1), 0, 1); return {i, A: A0, B, f}; };
    const midText = (g, na, nb) => (g.f < 1e-6 || g.f > 1 - 1e-6 ? (() => { const p = g.f < .5 ? g.A : g.B, n = g.f < .5 ? na : nb; return n === undefined ? p.label : i18n('{p} : {n} données', {p: p.label, n: fmt(n)}); })()
        : na === undefined ? i18n('Entre {a} et {b} : valeurs calculées', {a: g.A.label, b: g.B.label}) : i18n('Entre {a} ({n}) et {b} ({m}) : valeurs calculées', {a: g.A.label, n: fmt(na), b: g.B.label, m: fmt(nb)}));

    /** ce qui ne dépend pas de l'année (places des mots, du réseau, courbes passées) : calculé une fois par taille, gardé avec les données préparées */
    const once = (D, spec, W, fs, what, make) => { const k = [what, W, fs, JSON.stringify(spec.o?.tx || '')].join('|'), M = (D.kept ||= new Map()); if (!M.has(k)) { if (M.size > 60) M.clear(); M.set(k, make()); } return M.get(k); };
    /** l'image finie : la phrase au-dessus (hauteur fixe : rien ne saute), les notes en bas */
    function frame(spec, W, fs, body, text, notes, {dim = false, plain = false, slim = false} = {}) {
        // la grande année (dgp-year) est posée à droite, sur la même bande : elle ne recouvre pas le dessin
        const h = fs * (slim ? 2 : 3.1), size = fs * .95, left = !slim && W < fs * 42, own = str(spec.o?.tx?.note?.text, 2000), foot = (body.foot || []).filter(x => x.k !== 'note');
        const all = [...(own ? [own] : []), ...notes.filter(Boolean)].map(text2 => ({k: 'note', text: text2}));
        const svg = plain ? nameTips(body.svg) : body.svg;
        return {...body, axis: undefined, time: undefined, h: body.h + h, foot: [...all, ...foot], svg: `<g class="dga-cap">${T(left ? 0 : W / 2, slim ? fs * .8 : fs * 1.6, cut(text, slim ? W : left ? W - fs * 7 : W - fs * 14, size), {size, anchor: left ? 'start' : 'middle', weight: 700})}</g><g transform="translate(0 ${r2(h)})"${dim ? ' opacity=".28"' : ''}>${svg}</g>`};
    }

    /* ═════════ 1. 🏁 Le classement qui évolue ═════════ */
    const PREP = {};
    PREP.bump = spec => {
        const ser = list(spec.series), P = periods(ser.map(s => s.name)); if (ser.length < 2 || list(spec.rows).length < 2) return stop(i18n('Il faut au moins deux lignes et deux colonnes.'));
        if (!P || P.some((p, k) => p.i !== k)) return stop(i18n('Les colonnes doivent être des époques dans l’ordre (« 1850s », « 1860 »…) : {n} sur {m} en sont.', {n: ser.filter(s => period(s.name)).length, m: ser.length}));
        return {from: P[0].t, to: P[P.length - 1].t, P, mode: 'mid', n: list(spec.rows).length};
    };
    const DRAW = {};
    DRAW.bump = (D, spec, W, fs, y) => {
        const b = orig.bump(spec, W, fs), g = b.svg.match(/<line x1="([\d.]+)" y1="[\d.]+" x2="([\d.]+)"/); if (!g) return b;
        const x0 = +g[1], x1 = +g[2], N = D.P.length, seg = between(D.P, y), X = x0 + (x1 - x0) * (seg.i + seg.f) / (N - 1), eps = .06, nameFs = fs * .92;
        const bez = (p, k) => { const q = 1 - k; return q * q * q * p[0] + 3 * q * q * k * p[1] + 3 * q * k * k * p[2] + k * k * k * p[3]; };
        const mix = (a, c, k) => a + (c - a) * k, heads = [];
        // la ligne, coupée pile à l'année sur sa vraie courbe
        let svg = b.svg.replace(/<path data-bn="(\d+)" d="M([\d.]+) ([\d.]+)([^"]*)"([^>]*)\/>/g, (m, i, mx, my, rest, attrs) => {
            let px = +mx, py = +my; if (px > X + eps) return ''; let d = `M${mx} ${my}`, end = true;
            for (const c of rest.matchAll(/C([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+)/g)) {
                const q = c.slice(1).map(Number); if (q[4] <= X + eps) { d += c[0]; px = q[4]; py = q[5]; continue; }
                let lo = 0, hi = 1; for (let n = 0; n < 30; n++) { const k = (lo + hi) / 2; if (bez([px, q[0], q[2], q[4]], k) < X) lo = k; else hi = k; }
                const k = (lo + hi) / 2, cutXY = o => { const a = [px, py][o], c1 = q[o], c2 = q[2 + o], e = q[4 + o], ab = mix(a, c1, k), bc = mix(c1, c2, k), cd = mix(c2, e, k), abc = mix(ab, bc, k), bcd = mix(bc, cd, k); return [ab, abc, mix(abc, bcd, k)]; };
                const cx = cutXY(0), cy = cutXY(1); if (k > 1e-4) d += `C${r2(cx[0])} ${r2(cy[0])} ${r2(cx[1])} ${r2(cy[1])} ${r2(cx[2])} ${r2(cy[2])}`; px = cx[2]; py = cy[2]; end = false; break; }
            const col = attrs.match(/stroke="([^"]+)"/)?.[1] || 'currentColor', op = attrs.match(/stroke-opacity="([^"]+)"/)?.[1] || '1';
            if (!end || Math.abs(px - X) < eps) heads.push({i: +i, x: px, y: py, col, op});
            return `<path d="${d}"${attrs}/>`; });
        svg = svg.replace(/<g opacity="[^"]*"><circle cx="([\d.]+)"[^>]*>.*?<\/g>/g, (m, cx) => (+cx <= X + eps ? m : ''));
        // les noms : à gauche ils sont là dès le départ ; ailleurs, le nom suit le bout de sa ligne
        const last = y >= D.to - 1e-6, names = list(spec.rows).map(r => String(r.label ?? ''));
        svg = svg.replace(/<text x="([\d.]+)"([^>]*)>([^<]*)<\/text>/g, (m, x, at) => { if (/font-weight="700"/.test(at) || !/font-weight="[46]00"/.test(at)) return m; if (/y="([\d.]+)"/.test(at) && +at.match(/y="([\d.]+)"/)[1] < fs * 1.2) return m; // les colonnes
            return +x < x0 || (+x > x1 ? last : +x <= X + eps) ? m : ''; });
        const rad = +(b.svg.match(/<circle [^>]*r="([\d.]+)"/)?.[1] || fs * .6);
        if (!last) heads.forEach(h => { svg += `<g class="dga-head" opacity="${h.op}"><circle cx="${r2(h.x)}" cy="${r2(h.y)}" r="${r2(rad * .8)}" fill="${h.col}" stroke="#ffffff" stroke-width="1.5"/>${T(h.x + rad + 5, h.y, cut(names[h.i], Math.max(fs * 4, W - h.x - rad - 6), nameFs), {size: nameFs, weight: 700, halo: '#ffffff'})}</g>`; });
        return frame(spec, W, fs, {...b, svg}, midText(seg), [i18n('Entre deux colonnes, la ligne relie deux rangs comptés.')]);
    };

    /* ═════════ Les tableaux par année : radar, rectangles, mots, rose, accord ═════════ */
    const KEYS = {radar: 'label', treemap: 'label', wordcloud: 'word', monthrose: 'month', chord: 'pair'};
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const MOIS = v => { const n = numOf(v); if (n >= 1 && n <= 12) return Math.round(n) - 1; const s = fold(v).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return s.length < 3 ? -1 : MONTHS.findIndex(m => { const f = m.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return f === s || f.startsWith(s.replace(/\.$/, '')) && s.length >= 3; }); };
    /** D = {cells: [{t, k, s, v}], keys, series, from, to, at(y) → {V: [série][clé], n: [série], text, few}} */
    function cells(spec, kind) {
        const e = epo(spec), base = list(spec.rows), stSer = list(spec.series).map(s => str(s.name, 60)); let C = [], P = null, seriesNames = [];
        const keyOf = r => (kind === 'monthrose' ? (m => (m < 0 ? '' : String(m)))(MOIS(r.month ?? r.label)) : kind === 'chord' ? (() => { const a = str(r.from, 60), b = str(r.to, 60); return a && b ? (a.localeCompare(b) <= 0 ? a + '\u0001' + b : b + '\u0001' + a) : ''; })() : str(r[KEYS[kind]], 120));
        const dated = list(spec.dated).filter(r => r.priv !== '1' && r.priv !== true); let known = 0;
        dated.forEach(r => { const t = yearOf(r.year), k = keyOf(r); if (t === null || !k) return; known++; const v = blank(r.value) ? 1 : numOf(r.value); if (v >= 0) C.push({t, k, s: str(r.serie, 60), v}); });
        const src = C.length ? 'dated' : 'series';
        if (!C.length && (kind === 'radar' || kind === 'monthrose')) { P = periods(stSer); if (P) { P.forEach(p => base.forEach((r, i) => { const k = kind === 'monthrose' ? (m => (m < 0 ? (i < 12 ? String(i) : '') : String(m)))(MOIS(r.label)) : str(r.label, 120), v = numOf(r['s' + p.i]); if (k) C.push({t: p.t, k, s: '', v: v >= 0 ? v : 0}); })); } }
        const ts = [...new Set(C.map(c => c.t))].sort((a, b) => a - b);
        if (ts.length < 2) return stop(i18n(FEW, {n: known}));
        const mode = src === 'series' || !['win', 'cum'].includes(e.mode) ? 'mid' : e.mode, w = winOf(e), norm = e.norm || (mode === 'mid' || kind === 'treemap' || kind === 'chord' ? 'count' : 'share');
        // l'ordre : celui du tableau, puis les plus grands
        const tot = new Map(); C.forEach(c => tot.set(c.k, (tot.get(c.k) || 0) + c.v));
        let keys;
        if (kind === 'monthrose') keys = MONTHS.map((_, i) => String(i));
        else { const inRows = base.map(r => (kind === 'chord' ? keyOf(r) : str(r[KEYS[kind]], 120))).filter(k => tot.has(k)); keys = [...new Set([...inRows, ...[...tot].sort((a, b) => b[1] - a[1]).map(x => x[0])])]; }
        const cap = {radar: 12, treemap: 60, wordcloud: 200}[kind];
        let dropped = 0; if (cap && keys.length > cap) { const keep = new Set([...tot].sort((a, b) => b[1] - a[1]).slice(0, cap).map(x => x[0])); dropped = keys.length - cap; keys = keys.filter(k => keep.has(k)); }
        const inC = [...new Set(C.map(c => c.s))]; seriesNames = [...stSer.filter(s => inC.includes(s)), ...inC.filter(s => !stSer.includes(s))].slice(0, 8);
        const ki = new Map(keys.map((k, i) => [k, i])), si = new Map(seriesNames.map((s, i) => [s, i])); C = C.filter(c => ki.has(c.k) && si.has(c.s)).map(c => ({t: c.t, k: ki.get(c.k), s: si.get(c.s), v: c.v}));
        if (!P) P = ts.map(t => ({t, a: t, b: t, label: Y(t)}));
        const empty = () => seriesNames.map(() => new Array(keys.length).fill(0));
        const snap = mode === 'mid' ? P.map(p => { const V = empty(); C.forEach(c => { if (c.t === p.t) V[c.s][c.k] += c.v; }); return V; }) : null;
        const raw = y => { if (snap) { const g = between(P, y), a = snap[g.i], b = snap[g.i + 1]; return a.map((l, s) => l.map((v, k) => v + (b[s][k] - v) * g.f)); } const V = empty(); C.forEach(c => { if (inWin(c.t, y, mode, w)) V[c.s][c.k] += c.v; }); return V; };
        const sum = l => l.reduce((a, b) => a + b, 0), total = V => V.reduce((a, l) => a + sum(l), 0);
        let from = ts[0], to = ts[ts.length - 1]; const min = minOf(e);
        if (mode !== 'mid') { const S = span(from, to, y => total(raw(y)), min); if (S.from === undefined) return stop(i18n('Trop peu de données par époque : {n} au plus pour {w} ans, il en faut {m}. Élargis la fenêtre ou baisse le minimum.', {n: fmt(S.best), w, m: min})); from = S.from; to = S.to; }
        const share = norm === 'share', at = (y, only) => { const all = raw(y), r = only === undefined ? all : [all[only]], n = total(r), V = share ? r.map(l => { const s = sum(l) || 1; return l.map(v => v / s * 100); }) : r, g = mode === 'mid' ? between(P, y) : null;
            return {V, n, few: mode !== 'mid' && n < min, mid: !!g && g.f > 1e-6 && g.f < 1 - 1e-6, text: g ? midText(g) : say(e, y, mode, w, ts[0], n) + (n < min ? ' ' + i18n('(trop peu pour conclure)') : '')}; };
        const spots = mode === 'mid' ? [...P.map(p => p.t)] : scan(from, to), F = spots.map(y => at(y).V);
        const maxK = seriesNames.map((_, s) => keys.map((_2, k) => Math.max(...F.map(V => V[s][k]))));
        const colK = new Map(dated.map(r => [keyOf(r), R.color(r.color, '')]).filter(x => x[0] && x[1]));
        return {from, to, mode, w, share, src, keys, series: seriesNames, at, spots, F, maxK, colK, dropped, n: C.length, notes: [NOTE[mode](w), share ? i18n('En parts (%), pour comparer des époques plus ou moins peuplées.') : '', dropped ? i18n('Trop petits pour être dessinés : {n}.', {n: dropped}) : '']};
    }
    ['radar', 'treemap', 'wordcloud', 'monthrose', 'chord'].forEach(k => { PREP[k] = spec => cells(spec, k); });
    PREP.radar = spec => { const D = cells(spec, 'radar'); return D.why || D.keys.length >= 3 ? D : stop(i18n('Il faut au moins 3 lignes (les axes).')); };

    /** les séries dessinées : leurs couleurs et leurs noms du tableau fixe */
    const serOf = (spec, D) => { const st = list(spec.series), C = pal(spec); return D.series.map((s, j) => { const k0 = st.findIndex(x => str(x.name, 60) === s), k = k0 < 0 && !s && D.series.length === 1 && st.length === 1 ? 0 : k0; return {name: s || (k === 0 && !period(st[0].name) && str(st[0].name, 60)) || i18n('Époque lue'), color: R.color(k >= 0 ? st[k].color : '', C[(k >= 0 ? k : j) % C.length])}; }); };
    const asRows = (V, labels) => labels.map((label, k) => Object.assign({label}, ...V.map((l, s) => ({['s' + s]: +l[k].toFixed(6)}))));

    /* 2. 🕸 le radar */
    DRAW.radar = (D, spec, W, fs, y) => {
        // ▦ petits multiples (heritage-diagram-perso.js) : un petit radar par série ; ici, celui de sa seule série, à l'échelle de toutes
        const panel = spec.o.__year === undefined, j = panel ? D.series.indexOf(str(list(spec.series)[0]?.name, 60)) : -1; if (panel && j < 0) return orig.radar(spec, W, fs); const AT = t => (panel ? D.at(t, j) : D.at(t));
        const now = AT(y), o = spec.o, max = !panel && numOf(o.max) > 0 ? numOf(o.max) : R.ticks(0, Math.max(1e-9, ...D.maxK.flat()), 4).hi, S = panel ? [{name: D.series[j], color: list(spec.series)[0].color}] : serOf(spec, D), past = [], when = [];
        if (epo(spec).ghost !== false && S.length <= 2) (D.mode === 'mid' ? D.spots : scan(D.from, D.to, 4)).filter(t => t < y - 1e-6).slice(-4).forEach(t => AT(t).V.forEach(l => { past.push(l); when.push(Y(t)); }));
        const g = past.length, b = orig.radar({...spec, series: [...past.map(() => ({name: '', color: '#8a8a8a'})), ...S], rows: asRows([...past, ...now.V], D.keys), o: {...o, max}}, W, fs);
        let i = 0; const svg = b.svg.replace(/fill="[^"]*" fill-opacity="\.22" stroke="[^"]*" stroke-width="2">(<title>[^<]*<\/title>)?/g, m => (i++ < g ? `fill="none" stroke="#8a8a8a" stroke-opacity=".45" stroke-width="1" stroke-dasharray="4 3"><title>${when[i - 1]}</title>` : m));
        return frame(spec, W, fs, {...b, svg, legend: S.length > 1 ? S.map(s => ({label: s.name, color: s.color})) : []}, now.text, panel && j < D.series.length - 1 ? [] : [...D.notes, epo(spec).ghost !== false && S.length <= 2 ? i18n('En pointillé gris : les époques passées.') : ''], {dim: now.few, slim: panel});
    };

    /* 3. ▭ les rectangles : les rangées sont choisies une fois, sur toute la période ; ensuite seules les tailles changent */
    function strips(items, w, h) {
        const out = []; let left = items.slice(), W = w, H = h;
        while (left.length) {
            const tot = left.reduce((a, b) => a + b.v, 0); if (!(tot > 0) || W < 1e-6 || H < 1e-6) { out.push({col: true, ids: left.map(x => x.k)}); break; }
            const side = Math.min(W, H), sc = W * H / tot, worst = l => { const s = l.reduce((a, b) => a + b.v * sc, 0), v = l.map(x => x.v * sc); return Math.max(side * side * Math.max(...v) / (s * s), s * s / (side * side * Math.max(1e-9, Math.min(...v)))); };
            let n = 1; while (n < left.length && worst(left.slice(0, n + 1)) <= worst(left.slice(0, n))) n++;
            const row = left.slice(0, n), col = W >= H, th = row.reduce((a, b) => a + b.v * sc, 0) / side; out.push({col, ids: row.map(x => x.k)});
            if (col) W -= th; else H -= th; left = left.slice(n);
        }
        return out;
    }
    DRAW.treemap = (D, spec, W, fs, y) => {
        const now = D.at(y), H = clamp(numOf(spec.o.height) || W * .55, 100, 2000), C = pal(spec), base = list(spec.rows), V = now.V[0].map((_, k) => now.V.reduce((a, l) => a + l[k], 0)), tot = V.reduce((a, b) => a + b, 0);
        const big = D.keys.map((_, k) => ({k, v: D.F.reduce((a, f) => a + f.reduce((x, l) => x + l[k], 0), 0)})).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
        const col = D.keys.map((k, i) => { const j = base.findIndex(r => str(r.label, 120) === k); return R.color(j >= 0 && base[j].color ? base[j].color : D.colK.get(k), C[(j >= 0 ? j : i) % C.length]); });
        let x = 0, yy = 0, w = W, h = H, rest = tot, svg = '';
        if (tot > 0) strips(big, W, H).forEach(st => { const s = st.ids.reduce((a, k) => a + V[k], 0); if (!(s > 0) || !(rest > 0)) return;
            const th = (st.col ? w : h) * clamp(s / rest, 0, 1); let off = 0;
            st.ids.forEach(k => { const len = (st.col ? h : w) * V[k] / s, [rx, ry, rw, rh] = st.col ? [x, yy + off, th, len] : [x + off, yy, len, th]; off += len; if (!(V[k] > 0)) return;
                const part = V[k] / tot * 100, n = fmt(V[k], D.share || now.mid ? 1 : 2);
                svg += `<rect x="${r2(rx + 1)}" y="${r2(ry + 1)}" width="${r2(Math.max(0, rw - 2))}" height="${r2(Math.max(0, rh - 2))}" fill="${col[k]}"><title>${esc(D.keys[k])} : ${fmt(part, 1)} %</title></rect>`;
                // une petite case perd son nom en douceur, jamais d'un coup
                const op = clamp(Math.min((rw - fs * 2.4) / fs, (rh - fs * 1.8) / (fs * .8)), 0, 1);
                if (op > .02) svg += `<g opacity="${r2(op)}">${T(rx + 6, ry + fs, cut(D.keys[k], rw - 10, fs), {size: fs, weight: 600, fill: contrast(col[k])})}${rh > fs * 2.8 ? T(rx + 6, ry + fs * 2.2, cut(D.share ? `${fmt(part)} %` : `${n} · ${fmt(part)} %`, rw - 8, fs * .85), {size: fs * .85, fill: contrast(col[k])}) : ''}</g>`; });
            if (st.col) { x += th; w -= th; } else { yy += th; h -= th; } rest -= s; });
        return frame(spec, W, fs, {h: H, svg: svg || T(W / 2, H / 2, i18n('Aucune donnée à cette date.'), {size: fs, anchor: 'middle', fill: '#777777'}), legend: []}, now.text, D.notes, {dim: now.few && tot > 0});
    };

    /* 4. ☁️ les mots : posés une fois, à leur plus grande taille ; ensuite chacun grossit et s'efface autour de son centre */
    DRAW.wordcloud = (D, spec, W, fs, y) => {
        const now = D.at(y), base = list(spec.rows), C = pal(spec), sum = V => D.keys.map((_, k) => V.reduce((a, l) => a + l[k], 0)), V = sum(now.V), M = sum(D.maxK);
        const rows = D.keys.map((k, i) => { const j = base.findIndex(r => str(r.word, 120) === k); return {word: k, weight: Math.max(1e-6, M[i]), color: R.color(j >= 0 && base[j].color ? base[j].color : D.colK.get(k), C[(j >= 0 ? j : i) % C.length])}; }).filter((_, i) => M[i] > 0);
        const b = once(D, spec, W, fs, 'mots', () => orig.wordcloud({...spec, rows}, W, fs)), ix = new Map(D.keys.map((k, i) => [esc(k), i])); let seen = 0;
        const svg = b.svg.replace(/<g><title>([^<]*) : [^<]*<\/title><text x="([\d.-]+)" y="([\d.-]+)"([\s\S]*?)<\/text><\/g>/g, (m, w, x, yy, rest) => { const k = ix.get(w); if (k === undefined) return ''; seen++; const f = M[k] > 0 ? V[k] / M[k] : 0; if (f < .004) return '';
            const s = Math.max(.12, Math.sqrt(f)), op = clamp(f * 2.2 + .12, 0, 1); return `<g opacity="${r2(op)}" transform="translate(${x} ${yy}) scale(${Math.round(s * 1e4) / 1e4})"><title>${w} : ${fmt(V[k], 1)}${D.share ? ' %' : ''}</title><text x="0" y="0"${rest}</text></g>`; });
        const lost = rows.length - seen;
        return frame(spec, W, fs, {...b, svg}, now.text, [...D.notes, lost > 0 ? i18n('Mots sans place dans ce cadre : {n}.', {n: lost}) : ''], {dim: now.few});
    };

    /* 9. 🌸 la rose : la même échelle toute la période */
    DRAW.monthrose = (D, spec, W, fs, y) => {
        const now = D.at(y), S = serOf(spec, D), stack = spec.o.style === 'stack', vmax = stack ? Math.max(...D.F.map(V => Math.max(...D.keys.map((_, m) => V.reduce((a, l) => a + l[m], 0))))) : Math.max(...D.maxK.flat());
        const b = orig.monthrose({...spec, series: S, rows: asRows(now.V, MONTHS), o: {...spec.o, __vmax: vmax}}, W, fs), zero = now.V.every(l => l.every(v => !v));
        const body = zero ? {h: orig.monthrose({...spec, series: S, rows: asRows(D.maxK, MONTHS), o: {...spec.o, __vmax: vmax}}, W, fs).h, svg: '', legend: []} : b;
        return frame(spec, W, fs, {...body, legend: S.length > 1 ? S.map(s => ({label: s.name, color: s.color})) : []}, now.text, [...D.notes, S.length > 1 && D.share ? i18n('Chaque série fait 100 % à elle seule.') : ''], {dim: now.few, plain: now.mid});
    };

    /* 7. 🎼 l'accord : chaque lieu garde sa place sur le cercle, dessinée pour son époque la plus chargée ; huit lieux au plus */
    DRAW.chord = (D, spec, W, fs, y) => {
        const o = spec.o, now = D.at(y), base = list(spec.rows), OTH = 'Autres', unit = str(o.unit, 30) || i18n('mariages'), pairs = D.keys.map(k => k.split('\u0001')), tot = new Map();
        const flat = V => D.keys.map((_, k) => V.reduce((a, l) => a + l[k], 0)), all = D.F.map(flat), M0 = D.keys.map((_, k) => Math.max(...all.map(f => f[k]))), S0 = D.keys.map((_, k) => all.reduce((a, f) => a + f[k], 0));
        pairs.forEach(([a, b], k) => { if (a === b && o.self === false) return; [a, b].forEach(p => tot.set(p, (tot.get(p) || 0) + S0[k])); });
        const top = clamp(Math.round(numOf(o.top)) || 8, 2, 8), keep = new Set([...tot].filter(x => x[0] !== OTH).sort((a, b) => b[1] - a[1]).slice(0, top).map(x => x[0]));
        const names = [...keep]; if ([...tot.keys()].some(k => !keep.has(k))) names.push(OTH); if (o.sort === 'az') names.sort((a, b) => (a === OTH) - (b === OTH) || a.localeCompare(b, 'fr'));
        const n = names.length, ix = p => names.indexOf(keep.has(p) ? p : OTH), mat = v => { const m = names.map(() => new Array(n).fill(0)); pairs.forEach(([a, b], k) => { const i = ix(a), j = ix(b); if (i < 0 || j < 0 || !v[k]) return; if (i === j) { if (o.self !== false) m[i][i] += v[k]; } else { m[i][j] += v[k]; m[j][i] += v[k]; } }); return m; };
        const frames = all.map(mat), MX = names.map((_, i) => names.map((_2, j) => Math.max(...frames.map(m => m[i][j])))), S = MX.flat().reduce((a, b) => a + b, 0), m = mat(flat(now.V));
        const own = new Map(); base.forEach(r => { const c = R.color(r.color, ''); if (c && !own.has(str(r.from, 60))) own.set(str(r.from, 60), c); }); const C = pal(spec), cols = names.map((nm, i) => (nm === OTH ? '#9aa3ad' : own.get(nm) || C[i % C.length]));
        const labMax = Math.min(W * .2, Math.max(...names.map(k => R.textW(k, fs * .85)))) + 8, band = clamp(fs * 1.1, 6, 24), Rr = clamp(Math.min((W - 2 * (labMax + band + 10)) / 2, (numOf(o.height) || W) / 2 - labMax - band - 10), 50, 900), cx = W / 2, cy = Rr + band + labMax + 6;
        const TAU = Math.PI * 2, gap = Math.min(.05, TAU * .25 / n), u = (TAU - gap * n) / (S || 1), xy = (r, t) => `${r2(cx + r * Math.cos(t))} ${r2(cy + r * Math.sin(t))}`, lg = (a, b) => (b - a > Math.PI ? 1 : 0);
        const slot = names.map(() => []), arc = []; let a = -Math.PI / 2;
        for (let i = 0; i < n; i++) { const a0 = a; for (let q = 0; q < n; q++) { const j = (i + q) % n, w = MX[i][j] * u; slot[i][j] = a + w / 2; a += w; } arc.push([a0, a]); a += gap; }
        const part = (i, j) => { const h = m[i][j] * u / 2; return [slot[i][j] - h, slot[i][j] + h]; }, num = v => fmt(v, now.mid || D.share ? 1 : 0) + (D.share ? ' %' : '');
        let svg = '', ring = '';
        for (let i = 0; i < n; i++) for (let j = i; j < n; j++) { if (!(m[i][j] > 1e-9)) continue; const [s0, s1] = part(i, j), si = MX[i].reduce((x, z) => x + z, 0), sj = MX[j].reduce((x, z) => x + z, 0), c = cols[si >= sj ? i : j], q = `Q${r2(cx)} ${r2(cy)} `;
            const A1 = (x0, x1) => `A${r2(Rr)} ${r2(Rr)} 0 ${lg(x0, x1)} 1 ${xy(Rr, x1)}`, d = i === j ? `M${xy(Rr, s0)}${A1(s0, s1)}${q}${xy(Rr, s0)}Z` : (() => { const [t0, t1] = part(j, i); return `M${xy(Rr, s0)}${A1(s0, s1)}${q}${xy(Rr, t0)}${A1(t0, t1)}${q}${xy(Rr, s0)}Z`; })();
            svg += `<path d="${d}" fill="${c}" fill-opacity="${r2(clamp(numOf(o.opacity) || 65, 10, 100) / 100)}" stroke="${c}" stroke-opacity=".9" stroke-width=".6" data-dmo-ribbon=""><title>${esc(i === j ? i18n('{a} (entre eux) : {n} {u}', {a: names[i], n: num(m[i][j]), u: unit}) : i18n('{a} ↔ {b} : {n} {u}', {a: names[i], b: names[j], n: num(m[i][j]), u: unit}))}</title></path>`; }
        names.forEach((nm, i) => { const [a0, a1] = arc[i]; if (!(a1 > a0)) return; const g = lg(a0, a1), r1 = Rr + 2, r3 = r1 + band, now1 = m[i].reduce((x, z) => x + z, 0), on = now1 > 1e-9;
            ring += `<path d="M${xy(r1, a0)}A${r2(r1)} ${r2(r1)} 0 ${g} 1 ${xy(r1, a1)}L${xy(r3, a1)}A${r2(r3)} ${r2(r3)} 0 ${g} 0 ${xy(r3, a0)}Z" fill="${cols[i]}" fill-opacity="${on ? 1 : .25}" data-dmo-arc=""><title>${esc(nm)} : ${num(now1)}</title></path>`;
            const am = (a0 + a1) / 2, left = Math.cos(am) < 0, deg = am * 180 / Math.PI, r = r3 + 5; if ((a1 - a0) * Rr > fs * .55 || o.labels === 'all') ring += T(cx + r * Math.cos(am), cy + r * Math.sin(am), cut(nm === OTH ? i18n(OTH) : nm, labMax, fs * .85), {size: fs * .85, anchor: left ? 'end' : 'start', rotate: left ? deg + 180 : deg, weight: 600}); });
        return frame(spec, W, fs, {h: cy * 2, svg: svg + ring, legend: []}, now.text, [...D.notes, i18n('La place de chaque lieu est celle de son époque la plus chargée.'), tot.size > n ? i18n('Les {n} lieux les plus présents gardent leur nom, les autres vont dans « Autres ».', {n: keep.size}) : ''], {dim: now.few});
    };

    /* ═════════ 5. 🏛 L'assemblée, élection après élection ═════════ */
    PREP.parliament = spec => {
        const by = new Map(), order = list(spec.rows).map((r, i) => str(r.name, 80) || `Groupe ${i + 1}`), col = new Map(list(spec.rows).map((r, i) => [order[i], {color: R.color(r.color, ''), side: r.side || ''}])); let known = 0;
        list(spec.dated).forEach(r => { const t = yearOf(r.year), nm = str(r.name, 80), n = Math.round(numOf(r.seats)); if (t === null || !nm || !(n >= 0)) return; known++; if (!by.has(t)) by.set(t, new Map()); by.get(t).set(nm, clamp(n, 0, 5000)); if (!order.includes(nm)) order.push(nm); const c = R.color(r.color, ''); if (!col.has(nm) || (c && !col.get(nm).color)) col.set(nm, {color: c || col.get(nm)?.color || '', side: col.get(nm)?.side || ''}); });
        const E = [...by].sort((a, b) => a[0] - b[0]).map(([t, m]) => ({t, m, N: [...m.values()].reduce((a, b) => a + b, 0)})).filter(e => e.N > 0);
        if (E.length < 2) return stop(i18n('Pas assez d’élections pour animer cette assemblée (années trouvées : {n} ; il en faut au moins 2).', {n: E.length}));
        return {from: E[0].t, to: E[E.length - 1].t, E, order, col, mode: 'step', n: known};
    };
    DRAW.parliament = (D, spec, W, fs, y) => {
        const E = D.E, C = pal(spec); let i = 0; while (i < E.length - 1 && y >= E[i + 1].t - 1e-6) i++;
        const a = E[i], b = E[i + 1], d = b ? Math.min((b.t - a.t) * .25, 1.5) : 0, f = b ? clamp((y - (b.t - d)) / d, 0, 1) : 0;
        const mk = e => orig.parliament({...spec, rows: D.order.map((name, k) => ({name, seats: e.m.get(name) || 0, color: D.col.get(name)?.color || C[k % C.length], side: D.col.get(name)?.side || ''})), o: {...spec.o, sort: '', legendSeats: false, showEmpty: true}}, W, fs);
        const A0 = mk(a); let svg = A0.svg; const hMax = Math.max(...E.map(e => mk(e).h));
        if (f > 0 && f < 1 && a.N === b.N) { // les mêmes sièges : ils changent de couleur un par un, de la gauche vers la droite
            const RX = /<(?:circle|rect) [^>]*fill="([^"]*)"[^>]*><title>([^<]*)<\/title><\/(?:circle|rect)>/g, nx = [...mk(b).svg.matchAll(RX)], next = nx.map(x => x[1]), diff = []; let q = 0;
            svg.replace(RX, (m, c) => { if (next[q] !== undefined && next[q] !== c) diff.push(q); q++; return m; });
            const done = new Set(diff.slice(0, Math.floor(diff.length * f + 1e-6))); q = 0; svg = nameTips(svg.replace(RX, (m, c, nm) => { const k = q++; return done.has(k) ? m.replace(`fill="${c}"`, `fill="${next[k]}"`).replace(`<title>${nm}<`, () => `<title>${nx[k][2]}<`) : m; })); }
        // la légende, au même endroit toute la durée, avec les sièges de l'élection
        const cell = Math.max(...D.order.map(nm => R.textW(nm + ' (8888)', fs))) + fs * 2.2, per = Math.max(1, Math.min(D.order.length, Math.floor(W / cell))), lh = fs * 1.7, x0 = Math.max(0, (W - per * cell) / 2); let leg = '';
        if (spec.o.legend !== 'none') D.order.forEach((nm, k) => { const n = a.m.get(nm) || 0, x = x0 + (k % per) * cell, yy = hMax + fs * 1.4 + Math.floor(k / per) * lh; leg += `<g${n ? '' : ' opacity=".35"'}><rect x="${r2(x)}" y="${r2(yy - fs * .5)}" width="${r2(fs)}" height="${r2(fs)}" fill="${D.col.get(nm)?.color || C[k % C.length]}"/>${T(x + fs * 1.5, yy, cut(spec.o.legendSeats === false ? nm : `${nm} (${fmt(n)})`, W - x - fs * 1.5, fs), {size: fs})}</g>`; });
        const h = hMax + (leg ? fs * 1.4 + Math.ceil(D.order.length / per) * lh : 0), sizes = new Set(E.map(e => e.N)).size > 1;
        return frame(spec, W, fs, {...A0, h, svg: svg + leg, legend: []}, f > 0 && f < 1 ? i18n('Élection de {y} : les sièges changent', {y: Y(b.t)}) : i18n('Élection de {y} : {n} sièges', {y: Y(a.t), n: fmt(a.N)}),
            [i18n('Entre deux élections, rien ne change ; le passage de l’une à l’autre est dessiné pour l’œil.'), sizes ? i18n('Le nombre de sièges change d’une élection à l’autre : ils se replacent d’un coup.') : '']);
    };

    /* ═════════ 6. 🎻 Les répartitions, 10. 📉 la survie : une valeur par personne ═════════ */
    const VK = {violin: 'value', histogram: 'value', boxplot: 'value', fasurvie: 'age'};
    const quant = (s, p) => { const x = (s.length - 1) * p, i = Math.floor(x); return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (x - i); };
    function sample(spec, kind) {
        const e = epo(spec), vk = VK[kind]; let living = 0;
        const L = list(spec.rows).filter(r => { if (r.priv === '1' || r.priv === true) return false; if (kind === 'fasurvie' && /^(0|non|no|vivant|vivante|en vie|false)$/i.test(str(r.dead))) { living++; return false; } return Number.isFinite(numOf(r[vk])); })
            .map(r => ({v: numOf(r[vk]), g: str(r.group, 60), t: yearOf(r.year), w: kind === 'histogram' || kind === 'boxplot' ? (blank(r.count) ? 1 : Math.max(0, numOf(r.count) || 0)) : 1})).filter(r => r.w > 0);
        const D0 = L.filter(r => r.t !== null), ts = D0.map(r => r.t), names = [...new Set(L.map(r => r.g))], P0 = periods(names);
        const notes = [living ? i18n('Les personnes encore en vie ne sont pas comptées.') : ''], all = (D0.length > 1 && new Set(ts).size > 1 ? D0 : L).map(r => r.v);
        const axis = {lo: all.reduce((a, b) => Math.min(a, b), Infinity), hi: all.reduce((a, b) => Math.max(a, b), -Infinity)}, wsum = l => l.reduce((a, r) => a + r.w, 0);
        if (D0.length > 1 && new Set(ts).size > 1) {
            const mode = e.mode === 'cum' ? 'cum' : 'win', w = winOf(e), min = minOf(e), lo = Math.min(...ts), hi = Math.max(...ts); D0.sort((a, b) => a.t - b.t);
            const gs = [...new Set(D0.map(r => r.g))], single = kind === 'histogram' || gs.length < 2 || !!periods(gs) || gs.length > 6, G = single ? [''] : gs;
            const pick = y => D0.filter(r => inWin(r.t, y, mode, w)), S = span(lo, hi, y => wsum(pick(y)), min);
            if (S.from === undefined) return stop(i18n('Trop peu de données par époque : {n} au plus pour {w} ans, il en faut {m}. Élargis la fenêtre ou baisse le minimum.', {n: fmt(S.best), w, m: min}));
            const at = y => { const l = pick(y), n = wsum(l), few = n < min; return {few, mid: false, n, text: say(e, y, mode, w, lo, n) + (few ? ' ' + i18n('(trop peu pour conclure)') : ''), groups: G.map(g => ({name: g, l: single ? l : l.filter(r => r.g === g)}))}; };
            if (D0.length < L.length) notes.push(i18n('Lignes sans année, pas comptées : {n}.', {n: fmt(L.length - D0.length)}));
            return {from: S.from, to: S.to, mode, w, G, only: gs.length === 1 && !period(gs[0]) ? gs[0] : undefined, at, ...axis, n: D0.length, spots: scan(S.from, S.to, 32), notes: [NOTE[mode](w), ...notes]};
        }
        if (P0) {
            const lists = P0.map(p => L.filter(r => r.g === names[p.i]).flatMap(r => Array(Math.min(500, Math.max(1, Math.round(r.w)))).fill(r.v)).sort((a, b) => a - b));
            const at = y => { const g = between(P0, y), a = lists[g.i], b = lists[g.i + 1], na = a.length, nb = b.length, mid = g.f > 1e-6 && g.f < 1 - 1e-6; let v;
                if (!mid) v = g.f < .5 ? a : b; else { const n = clamp(Math.max(na, nb), 40, 240); v = Array.from({length: n}, (_, i) => { const p = i / (n - 1), x = quant(a, p); return x + (quant(b, p) - x) * g.f; }); }
                return {few: false, mid, n: mid ? null : v.length, text: midText(g, na, nb), groups: [{name: '', l: v.map(x => ({v: x, w: 1}))}]}; };
            const thin = P0.filter((_, i) => lists[i].length < minOf(e)); if (thin.length) notes.push(i18n('Peu de données pour {p} : à lire avec prudence.', {p: thin.map((p, i) => `${p.label} (${lists[P0.indexOf(p)].length})`).slice(0, 4).join(', ')}));
            return {from: P0[0].t, to: P0[P0.length - 1].t, mode: 'mid', P: P0, G: [''], at, ...axis, n: L.length, spots: P0.map(p => p.t), notes: [NOTE.mid(), ...notes]};
        }
        return stop(i18n(FEW, {n: D0.length}));
    }
    Object.keys(VK).forEach(k => { PREP[k] = spec => sample(spec, k); });
    /** un seul groupe : son nom à lui, comme dans le dessin fixe ('' : celui que la sorte donne) ; plusieurs époques ou trop de groupes réunis : « Époque lue » */
    const nameOf = D => D.only ?? i18n('Époque lue');
    /** les lignes de l'image ; un groupe vide garde sa place (valeurs de remplacement, cachées) */
    function sampleRows(D, now, key = 'value') {
        const hide = [], rows = []; now.groups.forEach((g, i) => { let l = g.l; if (!l.length) { hide.push(i); l = [{v: D.lo, w: 1}, {v: D.hi, w: 1}]; } l.forEach(r => rows.push({group: g.name || nameOf(D), [key]: String(r.v), ...(r.w !== 1 ? {count: String(r.w)} : {}), ...(key === 'age' ? {dead: '1'} : {})})); });
        return {rows, hide};
    }
    const hideParts = (svg, hide) => { const p = svg.split('<!--g-->'); return p.map((s, i) => (i && hide.includes(i - 1) ? `<g opacity="0">${s}</g>` : s)).join(''); };
    DRAW.violin = (D, spec, W, fs, y) => {
        const now = D.at(y), {rows, hide} = sampleRows(D, now), o = spec.o, b = orig.violin({...spec, rows, o: {...o, sort: '', min: blank(o.min) ? D.lo : o.min, max: blank(o.max) ? D.hi : o.max}}, W, fs);
        let svg = hideParts(b.svg, hide); if (now.mid) svg = svg.replace(/>n = [^<]*</g, `>${esc(i18n('calculé'))}<`);
        return frame(spec, W, fs, {...b, svg}, now.text, [...D.notes, i18n('Le violon a toujours la même largeur : sa forme compte, pas sa taille.')], {dim: now.few, plain: now.mid});
    };
    DRAW.boxplot = (D, spec, W, fs, y) => {
        const now = D.at(y), {rows, hide} = sampleRows(D, now), b = orig.boxplot({...spec, rows, o: {...spec.o, __vmin: D.lo, __vmax: D.hi}}, W, fs);
        let svg = hideParts(b.svg, hide); if (now.mid) svg = svg.replace(/>\d[^<]* val\.</g, `>${esc(i18n('calculé'))}<`);
        return frame(spec, W, fs, {...b, svg}, now.text, D.notes, {dim: now.few, plain: now.mid});
    };
    DRAW.histogram = (D, spec, W, fs, y) => {
        const o = spec.o, share = epo(spec).norm !== 'count' || D.mode === 'mid', bw0 = numOf(o.bin) > 0 ? numOf(o.bin) : R.ticks(D.lo, D.hi > D.lo ? D.hi : D.lo + 1, 12).step, bw = Math.max(bw0 || 1, (D.hi - D.lo) / 399);
        let start = Number.isFinite(numOf(o.start)) ? numOf(o.start) : Math.floor(D.lo / bw) * bw; if (start > D.lo) start -= Math.ceil((start - D.lo) / bw) * bw;
        const key = bw + '|' + start + '|' + share; D.cm = D.cm || {};
        const cmax = D.cm[key] ??= Math.max(...D.spots.map(t => { const c = {}, l = D.at(t).groups[0].l; let n = 0; l.forEach(r => { const k = Math.floor((r.v - start) / bw + 1e-9); c[k] = (c[k] || 0) + r.w; n += r.w; }); return Math.max(0, ...Object.values(c)) / (share ? (n || 1) / 100 : 1); }));
        const now = D.at(y), {rows, hide} = sampleRows(D, now), b = orig.histogram({...spec, rows, o: {...o, bin: bw, start, __vmin: D.lo, __vmax: D.hi, __share: share, __cmax: cmax, values: share ? false : o.values}}, W, fs);
        return frame(spec, W, fs, hide.length ? {...b, svg: `<g opacity="0">${b.svg}</g>`} : b, now.text, [...D.notes, share ? i18n('Hauteur des colonnes : en parts (%).') : ''], {dim: now.few, plain: share || now.mid});
    };
    DRAW.fasurvie = (D, spec, W, fs, y) => {
        const o = spec.o, maxAge = clamp(numOf(o.maxAge) || Math.min(110, Math.ceil(Math.max(D.hi, 10) / 10) * 10), 5, 125), now = D.at(y), C = pal(spec), one = D.G.length < 2;
        const draw = (s, oo, cats) => orig.fasurvie({...spec, rows: sampleRows(D, s, 'age').rows, cats, o: {...o, maxAge, sort: 'given', living: true, ...oo}}, W, fs);
        const cats = list(spec.cats), nowCats = one ? [{value: nameOf(D), color: cats.find(c => D.only && fold(c.value) === fold(D.only))?.color || C[0]}] : cats, b = draw(now, {}, nowCats), curve = s => (draw(s, {median: false, markAge: ''}, []).svg.match(/<path d="[^"]*"[^>]*data-dfa-curve="\d+"[^>]*>/g) || []).map(p => p.match(/ d="([^"]*)"/)[1]);
        let ghosts = ''; if (epo(spec).ghost !== false) (D.mode === 'mid' ? D.spots : scan(D.from, D.to, 5)).filter(t => t < y - 1e-6).slice(-6).forEach(t => { once(D, spec, W, fs, 'survie ' + t, () => { const s = D.at(t); return s.few ? [] : curve({...s, groups: s.groups.filter(g => g.l.length)}); }).forEach(d => { ghosts += `<path d="${d}" fill="none" stroke="#8a8a8a" stroke-opacity=".5" stroke-width="1.1"/>`; }); });
        return frame(spec, W, fs, {...b, svg: ghosts + (now.groups.some(g => g.l.length) ? b.svg : `<g opacity="0">${b.svg}</g>`), legend: one ? [] : D.G.map((g, i) => ({label: g, color: cats.find(c => fold(c.value) === fold(g))?.color || C[i % C.length], type: 'line', width: 3}))}, now.text, [...D.notes, epo(spec).ghost !== false ? i18n('En gris : les époques passées.') : ''], {dim: now.few, plain: true});
    };

    /* ═════════ 8. 🕸️ Le réseau : tous les points posés une fois, les liens naissent à leur date ═════════ */
    PREP.network = spec => {
        const nodes = new Set(list(spec.nodes).map(r => str(r.name, 120).toLowerCase()).filter(Boolean)), L = []; let over = 0;
        for (const r of list(spec.rows)) { if (r.priv === '1' || r.priv === true) continue; const a = str(r.a, 120), b = str(r.b, 120), ka = a.toLowerCase(), kb = b.toLowerCase(); if (!a || !b || ka === kb) continue; const add = [ka, kb].filter(k => !nodes.has(k)); if (nodes.size + add.length > 800 || L.length >= 3000) { over++; continue; } add.forEach(k => nodes.add(k)); L.push({r: {a, b, kind: r.kind, weight: r.weight}, t: yearOf(r.year)}); }
        const ts = L.filter(l => l.t !== null).map(l => l.t), n = ts.length; if (new Set(ts).size < 2) return stop(i18n(FEW, {n}));
        const lo = Math.min(...ts), hi = Math.max(...ts), g = Math.max(1, (hi - lo) / 40), e = epo(spec), win = e.mode === 'win' ? winOf(e) : 0;
        return {from: lo - g, to: hi, L, g, win, mode: win ? 'win' : 'cum', undated: L.length - n, n, notes: [i18n('Les places ne changent pas : elles viennent de tous les liens à la fois.'), L.length > n ? i18n('En pâle, les liens sans date : {n}.', {n: L.length - n}) : '', win ? i18n('Un lien s’efface au bout de {w} ans.', {w: win}) : '', over ? i18n('Liens en trop pour ce dessin (800 personnes et 3 000 liens au plus) : {n}', {n: fmt(over)}) : '']};
    };
    DRAW.network = (D, spec, W, fs, y) => {
        const b = once(D, spec, W, fs, 'réseau', () => orig.network({...spec, rows: D.L.map(l => l.r)}, W, fs)), up = l => (l.t === null ? 1 : clamp((y - (l.t - D.g)) / D.g, 0, 1)), op = l => (l.t === null ? .3 : D.win ? clamp(1 - (y - l.t - D.win) / D.g, 0, 1) : 1), seen = new Map(); let links = 0;
        const see = (i, v) => seen.set(i, Math.max(seen.get(i) || 0, v)), on = l => (up(l) > 1e-6 && op(l) > 1e-6);
        let svg = b.svg.replace(/ data-gn-net="[^"]*"/, '').replace(/<line data-e="(\d+)" data-a="(\d+)" data-b="(\d+)" x1="([^"]*)" y1="([^"]*)" x2="([^"]*)" y2="([^"]*)"([\s\S]*?)<\/line>/g, (m, e, a, c, x1, y1, x2, y2, rest) => {
            const l = D.L[+e]; if (!l || !on(l)) return ''; const k = up(l), q = op(l); if (l.t !== null && k > 1 - 1e-6) links++; see(+a, Math.min(q, k * 2)); see(+c, Math.min(q, Math.max(0, k * 2 - 1)));
            return `<g${q < 1 ? ` opacity="${r2(q)}"` : ''}><line data-e="${e}" x1="${x1}" y1="${y1}" x2="${k < 1 ? r2(+x1 + (x2 - x1) * k) : x2}" y2="${k < 1 ? r2(+y1 + (y2 - y1) * k) : y2}"${rest}</line></g>`; });
        svg = svg.replace(/<text data-el="(\d+)"[^>]*>[^<]*<\/text>/g, (m, e) => { const l = D.L[+e]; return l && on(l) && up(l) > .98 ? m : ''; });
        const parts = svg.split(/(?=<g data-n="\d+")/), used = new Set(D.L.flatMap(l => [l.r.a.toLowerCase(), l.r.b.toLowerCase()])), named = once(D, spec, 0, 0, 'noms', () => ext.diagramGenea.graphOf({...spec, rows: D.L.map(l => l.r)}).nodes); let pts = 0;
        svg = parts.map(p => { const m = p.match(/^<g data-n="(\d+)"/); if (!m) return p; const i = +m[1], v = seen.get(i) ?? (used.has(named[i]?.name.toLowerCase()) ? 0 : .3); if (v >= .99) pts++; return v <= 0 ? p.replace(/^<g data-n="\d+"[\s\S]*?<\/title>(?:<text[\s\S]*?<\/text>)?<\/g>/, '') : p.replace(/^<g data-n="(\d+)"/, `<g data-n="$1" opacity="${r2(v)}"`); }).join('');
        svg = svg.replace(/(<g data-n="[\s\S]*?<title>)([^<]*?) : \d+ liens?(<\/title>)/g, '$1$2$3');
        return frame(spec, W, fs, {...b, svg}, i18n('{y} — liens : {n}, personnes reliées : {p}', {y: Y(Math.floor(y + 1e-6)), n: fmt(links), p: fmt(pts)}), D.notes);
    };

    /* ═════════ Branchement : time {range, at}, sans toucher au dessin fixe ═════════ */
    const HERE = ['bump', 'radar', 'treemap', 'wordcloud', 'parliament', 'violin', 'histogram', 'boxplot', 'chord', 'network', 'monthrose', 'fasurvie'].filter(k => K[k]);
    const MEM = new Map(), LAST = new WeakMap(); let ids = 0;
    /** ce que disent les données de ce diagramme : {from, to, …} ou {why : la phrase, avec le nombre} */
    function prep(spec) {
        const k = spec?.kind; if (!PREP[k]) return stop('');
        const {time: _t, title: _a, subtitle: _b, notes: _n, tx: _x, ...o} = spec.o || {}, clean = {}; Object.keys(o).forEach(x => { if (!x.startsWith('__')) clean[x] = o[x]; });
        const sig = k + JSON.stringify([spec.rows, spec.dated, spec.series, spec.nodes, clean]); let D = MEM.get(sig); if (D) return D;
        try { D = PREP[k](spec); } catch (e) { console.error(e); D = stop(i18n('Ces données ne se laissent pas animer.')); }
        D.id = ++ids; MEM.set(sig, D); while (MEM.size > 12) MEM.delete(MEM.keys().next().value); return D;
    }
    const byId = id => { for (const D of MEM.values()) if (D.id === id) return D; return null; };
    // des séries qui sont des époques, en petits multiples : elles se voient déjà toutes ; le film montre un seul dessin qui change
    const setYear = (s, D, y) => { s.o = {...(s.o || {}), ...(D.src === 'series' && s.o?.facet ? {facet: ''} : {}), __year: Math.floor(y + 1e-6), __anime: clamp(y, D.from, D.to), __ep: D.id}; return s; };
    HERE.forEach(k => {
        const D0 = K[k]; orig[k] = D0.render;
        D0.render = (spec, W, fs) => { const y = spec?.o?.__anime; if (!Number.isFinite(y)) return orig[k](spec, W, fs); const D = byId(spec.o.__ep) || prep(spec); return D.why !== undefined ? orig[k](spec, W, fs) : DRAW[k](D, spec, W, fs, y); };
        D0.time = {range: spec => { const D = prep(spec); return D.why !== undefined ? null : [D.from, D.to]; }, at: (s, y) => { const D = prep(s); return D.why !== undefined ? s : setYear(s, D, y); }, ...(k === 'radar' || k === 'treemap' ? {orRows: true} : {})}; // orRows : sans dates ici, des lignes « 1700 », « 1710 »… apparaissent une à une, comme avant
    });

    /* les tableaux : l'année sur chaque ligne, ou « Les années » à part */
    const C = (k, label, type = 'text', more = {}) => ({k, label, type, ...more}), YEAR = () => C('year', 'Année (pour l’animation)');
    const DATED = {
        radar: ['Les années (pour l’animation)', [C('year', 'Année'), C('label', 'Catégorie'), C('value', 'Valeur', 'number'), C('serie', 'Série (facultatif)')]],
        treemap: ['Les années (pour l’animation)', [C('year', 'Année'), C('label', 'Catégorie'), C('value', 'Valeur', 'number')]],
        wordcloud: ['Les années (pour l’animation)', [C('year', 'Année'), C('word', 'Mot'), C('value', 'Poids', 'number')]],
        monthrose: ['Les années (pour l’animation)', [C('year', 'Année'), C('month', 'Mois'), C('value', 'Nombre', 'number'), C('serie', 'Série (facultatif)')]],
        chord: ['Les années (pour l’animation)', [C('year', 'Année'), C('from', 'Lieu A'), C('to', 'Lieu B'), C('value', 'Mariages', 'number')]],
        parliament: ['Les élections (pour l’animation)', [C('year', 'Année'), C('name', 'Groupe / parti'), C('seats', 'Sièges', 'number'), C('color', 'Couleur', 'color')]]};
    Object.entries(DATED).forEach(([k, [label, cols]]) => { if (K[k]) K[k].grids = [...(K[k].grids || []), {key: 'dated', label, cols, optional: true}]; });
    ['violin', 'histogram', 'boxplot', 'fasurvie', 'network'].forEach(k => { if (K[k]?.grids?.[0]) K[k].grids = K[k].grids.map((g, i) => (i === 0 ? {...g, cols: [...g.cols, YEAR()]} : g)); });

    /* ═════════ Le film : la barre ▶ commune avance en continu ═════════ */
    function film(spec) {
        if (!PREP[spec?.kind]) return null; const D = prep(spec); if (D.why !== undefined) return null; const TI = ext.diagramPerso?.timeInfo?.(spec); if (!TI || !(TI.to > TI.from)) return null;
        const a = TI.from, b = TI.to, dur = clamp(numOf(spec.o?.time?.dur) || 16, 2, 300), specAt = y => setYear({...spec}, D, y), n = Math.round(clamp(dur * 1000 / 80, 24, 360)); let memo = {y: NaN, svg: ''};
        return {from: a, to: b, full: TI.full || [a, b], dur, hold: 1.2, years: TI.years, yearAt: s => a + (b - a) * clamp(s / dur, 0, 1), secOf: y => clamp((y - a) / (b - a), 0, 1) * dur,
            svg: y => { if (memo.y !== y) memo = {y, svg: R.svg(specAt(y))}; return memo.svg; }, label: y => String(Math.floor(y + 1e-6)),
            rec: rate => ({years: Array.from({length: n + 1}, (_, i) => a + (b - a) * i / n), at: specAt, per: Math.max(60, dur * 1000 / n / (rate || 1))})};
    }

    /* ═════════ Un exemple animé (données inventées) ═════════ */
    function example(kind) {
        let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, ys = [1700, 1750, 1800, 1850, 1900], tab = (o, m) => Object.entries(m).flatMap(([label, l]) => l.map((value, i) => ({year: ys[i], [o]: label, value: String(value)}))), tot = (o, m, v) => Object.entries(m).map(([label, l]) => ({[o]: label, [v]: String(l.reduce((a, b) => a + b, 0))}));
        if (kind === 'radar' || kind === 'treemap') { const m = {Laboureur: [42, 38, 30, 18, 8], Tisserand: [18, 24, 28, 14, 4], Journalier: [22, 20, 18, 20, 12], Meunier: [8, 8, 7, 5, 2], Domestique: [6, 7, 12, 20, 16], Ouvrier: [0, 1, 4, 16, 34]}; return {series: [{name: 'Métiers'}], rows: tot('label', m, 's0'), dated: tab('label', m), title: 'Les métiers'}; }
        if (kind === 'wordcloud') { const m = {Jean: [40, 34, 22, 14, 10], Marie: [38, 40, 36, 24, 16], Pierre: [26, 22, 16, 10, 6], Jeanne: [22, 18, 12, 10, 12], Louis: [6, 14, 20, 18, 12], Rose: [2, 6, 14, 12, 8], Eugène: [0, 0, 4, 20, 12], Marguerite: [6, 6, 8, 12, 20], André: [2, 4, 6, 10, 22], Perrine: [16, 10, 4, 1, 0]}; return {rows: tot('word', m, 'weight'), dated: tab('word', m), title: 'Les prénoms'}; }
        if (kind === 'parliament') { const g = [['Conservateurs', '#1f4e9c', [14, 12, 9, 6, 7]], ['Modérés', '#e0a500', [6, 7, 7, 6, 5]], ['Radicaux', '#d2691e', [3, 4, 6, 9, 7]], ['Socialistes', '#c22f3d', [0, 0, 1, 2, 4]]], yy = [1884, 1888, 1892, 1896, 1900]; return {rows: g.map(([name, color, l]) => ({name, seats: String(l[4]), color})), dated: g.flatMap(([name, color, l]) => l.map((n, i) => ({year: yy[i], name, seats: String(n), color}))), title: 'Le conseil municipal'}; }
        if (kind === 'histogram' || kind === 'violin' || kind === 'boxplot') { const rows = Array.from({length: 320}, (_, i) => { const year = 1700 + Math.floor(rnd() * 200), k = (year - 1700) / 200, baby = rnd() < .34 - .18 * k; return {label: '', value: String(baby ? Math.floor(rnd() * 5) : Math.round(clamp(46 + 22 * k + (rnd() + rnd() + rnd() - 1.5) * 26, 6, 98))), year}; }); return {rows: rows.map(r => (kind === 'histogram' ? r : {...r, group: 'Hommes et femmes'})), epo: {mode: 'win', win: 50}, title: 'Âge au décès'}; }
        if (kind === 'fasurvie') return {rows: example('histogram').rows.map(r => ({group: 'Hommes et femmes', age: r.value, dead: '1', year: r.year})), epo: {mode: 'win', win: 50}, title: 'La survie'};
        if (kind === 'chord') { const m = [['Valombre', 'Valombre', [30, 28, 22, 14, 6]], ['Valombre', 'Le Bourg', [4, 7, 12, 14, 12]], ['Valombre', 'La Forge', [2, 3, 6, 8, 5]], ['Le Bourg', 'Le Bourg', [18, 18, 16, 12, 8]], ['La Forge', 'Les Aulnes', [0, 2, 5, 9, 10]], ['Le Bourg', 'La Ville', [0, 0, 3, 10, 20]], ['Valombre', 'La Ville', [0, 0, 2, 8, 16]], ['Les Aulnes', 'Les Aulnes', [10, 9, 8, 5, 3]]]; return {rows: m.map(([from, to, l]) => ({from, to, value: l.reduce((a, b) => a + b, 0)})), dated: m.flatMap(([from, to, l]) => l.map((value, i) => ({year: ys[i], from, to, value: String(value)}))), title: 'Mariages entre villages'}; }
        if (kind === 'monthrose') { const a = [12, 26, 2, 5, 9, 13, 8, 5, 8, 10, 22, 2], b = [8, 11, 7, 12, 11, 14, 11, 9, 12, 13, 11, 6], rows = MONTHS.map((label, i) => ({label, s0: String(a[i] + b[i])})); return {series: [{name: 'Mariages'}], rows, dated: ys.flatMap((year, j) => MONTHS.map((month, i) => ({year, month, value: String(Math.round(a[i] + (b[i] - a[i]) * j / 4)), serie: 'Mariages'}))), title: 'Les mois des mariages'}; }
        if (kind === 'network') { const p = ['Jean MAZAUD', 'Pierre LACOMBE', 'Anne DURAND', 'Marie LACOMBE', 'Louis MAZAUD', 'Rose VALOMBRE', 'Paul DURAND', 'Jeanne MAZAUD', 'Luc VALOMBRE', 'Émile LACOMBE'], k = ['témoin', 'parrain', 'marraine', 'voisin'], e = [[0, 1, 1782], [0, 2, 1785], [1, 3, 1788], [2, 3, 1791], [0, 4, 1796], [4, 5, 1803], [5, 6, 1808], [2, 6, 1811], [4, 7, 1815], [7, 8, 1822], [5, 8, 1826], [8, 9, 1834], [1, 9, 1838], [6, 9, 1841]]; return {rows: e.map(([a, b, year], i) => ({a: p[a], b: p[b], kind: k[i % 4], weight: '', year})), title: 'Témoins et parrains'}; }
        return {title: 'Les prénoms les plus donnés', series: ['1850s', '1860s', '1870s', '1880s', '1890s'].map(name => ({name})), rows: [['Jean', 40, 37, 30, 24, 18], ['Marie', 36, 38, 36, 30, 22], ['Louis', 12, 18, 26, 32, 34], ['Rose', 8, 12, 20, 22, 30], ['Pierre', 30, 24, 16, 12, 8]].map(([label, ...v]) => Object.assign({label}, ...v.map((x, i) => ({['s' + i]: String(x)}))))};
    }

    /* ═════════ « Depuis l'app » : la base, époque par époque ═════════ */
    const FROM = {
        radar: [['occupations', 'Métiers'], ['causes', 'Causes de décès'], ['firstnames', 'Prénoms'], ['surnames', 'Noms de famille'], ['birthplaces', 'Lieux de naissance'], ['months', 'Naissances, mariages et décès, mois par mois']],
        treemap: [['birthplaces', 'Lieux de naissance'], ['occupations', 'Métiers'], ['surnames', 'Noms de famille'], ['firstnames', 'Prénoms'], ['causes', 'Causes de décès']],
        wordcloud: [['firstnames', 'Prénoms'], ['surnames', 'Noms de famille'], ['occupations', 'Métiers'], ['birthplaces', 'Lieux de naissance'], ['causes', 'Causes de décès']],
        bump: [['firstnames', 'Prénoms'], ['surnames', 'Noms de famille'], ['occupations', 'Métiers'], ['birthplaces', 'Lieux de naissance'], ['causes', 'Causes de décès']],
        violin: [['ages_death', 'Âge au décès'], ['ages_marriage', 'Âge au mariage']], histogram: [['ages_death', 'Âge au décès'], ['ages_marriage', 'Âge au mariage']], boxplot: [['ages_death', 'Âge au décès'], ['ages_marriage', 'Âge au mariage']],
        chord: [['villages', 'Mariages entre les villages de naissance']], network: [['links', 'Témoins, parrains, voisins et amis'], ['links_acts', 'Témoins, parrains, marraines'], ['links_net', 'Voisins, amis et associés']], fasurvie: [['lives', 'Âge au décès, selon l’année de naissance']],
        monthrose: [['Naissances', 'Naissances'], ['Mariages', 'Mariages'], ['Décès', 'Décès'], ['', 'Les trois ensemble']]};
    const TOPN = {radar: 8, treemap: 15, wordcloud: 60, bump: 40};
    const ro = () => !!(root.LCNDA_GUEST || root.document?.body?.classList?.contains('is-kiosk') || root.document?.documentElement?.classList?.contains('base-readonly'));
    /** la réponse de la base → le diagramme rempli (rows pour le dessin fixe, dated ou year pour l'animation) */
    function fill(spec, what, r, label) {
        const k = spec.kind, s = JSON.parse(JSON.stringify(spec)), rows = list(r?.rows), born = ['ages_death', 'lives', 'firstnames', 'surnames', 'birthplaces'].includes(what) || what === 'Naissances', word = born ? 'born' : what === 'ages_marriage' ? 'married' : '';
        s.o = {...(s.o || {}), title: label}; delete s.live; delete s.o.subtitle; s.o.epo = {...epo(s), mode: 'win', word}; delete s.dated;
        // pid, pa, pb : jamais écrits ; une fiche devenue confidentielle depuis disparaît de la vidéo (hide, heritage-diagram-anime-construit.js)
        const who = x => Object.fromEntries(['pid', 'pa', 'pb'].filter(q => x[q] > 0).map(q => [q, x[q]]));
        const sumBy = (key, src = rows) => { const m = new Map(); src.forEach(x => m.set(x[key], (m.get(x[key]) || 0) + Number(x.value || 0))); return m; };
        if (k === 'violin' || k === 'boxplot' || k === 'histogram') { s.rows = rows.map(x => ({...(k === 'violin' ? {} : {label: ''}), group: i18n(x.group), value: String(x.value), year: String(x.year), ...who(x)})); s.o.unit = i18n('ans'); if (k === 'histogram') s.rows.forEach(x => delete x.group); }
        else if (k === 'fasurvie') { s.rows = rows.map(x => ({group: i18n('Toute la base'), age: String(x.age), dead: '1', year: String(x.year), ...who(x)})); delete s.cats; }
        else if (k === 'network') { const nm = v => String(v).replace(/^Personne sans nom(?= \(|$)/, () => i18n('Personne sans nom')); s.rows = rows.map(x => ({a: nm(x.a), b: nm(x.b), kind: i18n(x.kind), weight: '', year: String(x.year), ...who(x)})); delete s.nodes; delete s.kinds; delete s.o.epo; }
        else if (k === 'chord') { s.dated = rows.map(x => ({year: String(x.year), from: x.from, to: x.to, value: String(x.value)})); const m = new Map(); rows.forEach(x => { const q = x.from + '\u0001' + x.to; m.set(q, (m.get(q) || 0) + x.value); }); s.rows = [...m].sort((a, b) => b[1] - a[1]).slice(0, 900).map(([q, v]) => ({from: q.split('\u0001')[0], to: q.split('\u0001')[1], value: v})); s.o.top = 8; }
        else if (k === 'monthrose') { const pick = rows.filter(x => !what || x.serie === what), S = what ? [what] : ['Naissances', 'Mariages', 'Décès']; s.series = S.map(name => ({name: i18n(name)})); s.dated = pick.map(x => ({year: String(x.year), month: MONTHS[x.month - 1], value: String(x.value), serie: i18n(x.serie)}));
            s.rows = MONTHS.map((m, i) => Object.assign({label: m[0].toUpperCase() + m.slice(1)}, ...S.map((n, j) => ({['s' + j]: pick.filter(x => x.month === i + 1 && x.serie === n).reduce((a, x) => a + x.value, 0)})))); }
        else if (k === 'radar' && what === 'months') { const S = ['Naissances', 'Mariages', 'Décès'].filter(n => rows.some(x => x.serie === n)), L = m => i18n(MONTHS[m - 1]); s.series = S.map(n => ({name: i18n(n)})); s.dated = rows.map(x => ({year: String(x.year), label: L(x.month), value: String(x.value), serie: i18n(x.serie)}));
            s.rows = MONTHS.map((_, i) => Object.assign({label: L(i + 1)}, ...S.map((n, j) => ({['s' + j]: rows.filter(x => x.month === i + 1 && x.serie === n).reduce((a, x) => a + x.value, 0)})))); delete s.o.max; }
        else if (k === 'bump') { const ys = rows.map(x => x.year), span0 = Math.max(...ys) - Math.min(...ys), st = [10, 20, 25, 50, 100].find(x => span0 / x <= 11) || 100, per = new Map(); rows.forEach(x => { const p = Math.floor(x.year / st) * st; if (!per.has(p)) per.set(p, new Map()); const m = per.get(p); m.set(x.label, (m.get(x.label) || 0) + x.value); });
            const P = [...per].filter(([, m]) => [...m.values()].reduce((a, b) => a + b, 0) >= 3).sort((a, b) => a[0] - b[0]); if (P.length < 2) throw new Error(i18n('Trop peu de dates (époques avec au moins 3 données : {n} ; il en faut 2).', {n: P.length}));
            s.series = P.map(([p]) => ({name: st === 10 ? p + 's' : `${p}–${p + st - 1}`})); const keep = new Set(P.flatMap(([, m]) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => x[0]))); s.rows = [...keep].map(label => Object.assign({label}, ...P.map(([, m], j) => ({['s' + j]: m.get(label) || 0})))); s.o.top = 10; delete s.o.mode; delete s.o.epo; }
        else { const key = k === 'wordcloud' ? 'word' : 'label', src = rows, m = [...sumBy('label', src)].sort((a, b) => (a[0] === 'Autres') - (b[0] === 'Autres') || b[1] - a[1]); s.dated = src.map(x => ({year: String(x.year), [key]: x.label === 'Autres' ? i18n('Autres') : x.label, value: String(x.value)}));
            s.rows = m.map(([l, v]) => ({[key]: l === 'Autres' ? i18n('Autres') : l, [k === 'wordcloud' ? 'weight' : 's0']: String(v)})); if (k !== 'wordcloud') s.series = [{name: label}]; if (k === 'radar') delete s.o.max; }
        s.o.source = i18n('Ma généalogie, sans les personnes vivantes ni les fiches confidentielles') + (r.capped ? ' ; ' + i18n('naissances jusqu’en {y}', {y: Y(r.capped)}) : '') + (r.estimated ? ' ; ' + i18n('métiers sans date, comptés 30 ans après la naissance : {n}', {n: fmt(r.estimated)}) : '') + (r.of ? ' ; ' + i18n('{n} liens gardés sur {m} : à chaque époque, ceux des personnes les plus reliées', {n: fmt(r.limited), m: fmt(r.of)}) : r.limited ? ' ; ' + i18n('liste coupée à {n} lignes', {n: fmt(r.limited)}) : '');
        return s;
    }
    function mountApp(pane, kind, io) {
        if (!pane || !FROM[kind] || ro() || pane.querySelector('[data-epo-app]')) return; const host = pane.querySelector('.h-dg-app') || pane, d = root.document.createElement('details'); d.className = 'h-dgo-count'; d.dataset.epoApp = kind;
        const sex = !['network', 'chord', 'monthrose'].includes(kind);
        d.innerHTML = `<summary>📅 ${esc(i18n('Ou ma base époque par époque, pour l’animer'))}</summary><p class="muted">${esc(i18n('Chaque chiffre garde son année : le bouton ▶ sous l’aperçu fait défiler les époques. Les personnes vivantes et les fiches confidentielles ne sont jamais comptées.'))}</p>
            <label>${esc(i18n('Données'))}<select data-epo-what>${FROM[kind].map(([v, l]) => `<option value="${esc(v)}">${esc(i18n(l))}</option>`).join('')}</select></label>
            ${sex ? `<label>${esc(i18n('Qui'))}<select data-epo-sex><option value="">${esc(i18n('Hommes et femmes'))}</option><option value="male">${esc(i18n('Hommes'))}</option><option value="female">${esc(i18n('Femmes'))}</option></select></label>` : ''}
            ${kind === 'network' ? `<label>${esc(i18n('Personnes au plus'))}<select data-epo-top>${[60, 120, 250, 400].map(v => `<option${v === 120 ? ' selected' : ''}>${v}</option>`).join('')}</select></label><p class="muted">${esc(i18n('Les voisins, amis et associés viennent du bloc « 🤝 Son réseau » des fiches, sans les liens affectifs (conflit, rupture…).'))}</p>` : ''}
            <button type="button" class="button small" data-epo-go>${esc(i18n('Prendre ces données'))}</button><p class="muted" data-epo-msg aria-live="polite"></p>`;
        host.append(d); const msg = d.querySelector('[data-epo-msg]'), go = d.querySelector('[data-epo-go]');
        go.addEventListener('click', async () => { const sl = d.querySelector('[data-epo-what]'), what = sl.value, label = sl.selectedOptions[0].textContent; go.disabled = true; msg.textContent = i18n('Lecture de ta généalogie…');
            try { const r = await A().api('diagram_epoques', {what: kind === 'monthrose' ? 'months' : what, ...(TOPN[kind] ? {top: TOPN[kind], others: kind === 'treemap' ? 1 : 0} : {}), ...(kind === 'network' ? {top: d.querySelector('[data-epo-top]').value} : {}), ...(sex ? {gender: d.querySelector('[data-epo-sex]').value} : {}), ...(ext.diagramAppOpts?.extra?.() || {})});
                if (r?.error) throw new Error(r.error); const free = r?.free ? ' ' + i18n('Noms sans fiche, laissés de côté : {n}.', {n: fmt(r.free)}) : ''; if (!r?.rows?.length) throw new Error(i18n('Aucune donnée avec une année (sans date : {n}).', {n: r?.undated || 0}) + free);
                const s = fill(io.spec(), what, r, label), D = prep(s); io.apply(s); A()?.toast?.(D.why !== undefined ? '⚠️ ' + D.why : i18n('{n} données de {a} à {b} : ▶ sous l’aperçu.', {n: fmt(r.total), a: Y(D.from), b: Y(D.to)}) + (r.undated && kind !== 'network' ? ' ' + i18n('Sans date, laissées de côté : {n}.', {n: fmt(r.undated)}) : '') + free, D.why !== undefined ? 'error' : undefined); }
            catch (e) { msg.textContent = '⚠️ ' + (e.message || e); } finally { go.disabled = false; } });
    }

    /* ═════════ ⚙️ Personnaliser → 📅 Époque par époque ═════════ */
    const radio = (name, v, cur, t, plus, moins, dis) => `<label class="dgt-opt"><input type="radio" name="epo-${name}" value="${v}" data-epo="${name}"${v === cur ? ' checked' : ''}${dis}><span><b>${esc(i18n(t))}</b><small class="muted">✓ ${esc(i18n(plus))} · ✗ ${esc(i18n(moins))}</small></span></label>`;
    function html(spec) {
        const D = prep(spec), e = epo(spec), k = spec.kind, dis = ro() ? ' disabled' : '';
        const ex = `<button type="button" class="button small" data-epo-ex${dis}>${esc(i18n('Voir un exemple animé (données inventées)'))}</button>`;
        const how = DATED[k] ? i18n('Remplis le tableau « {t} » de l’onglet Données : une ligne par année et par nom.', {t: i18n(DATED[k][0])}) : k === 'bump' ? i18n('Donne à chaque colonne une époque : 1850s, 1860s…') : i18n('Remplis la colonne « Année (pour l’animation) » de l’onglet Données.');
        const from = FROM[k] ? ' ' + i18n('Ou, dans « 📊 Partir des données », ouvre « Ou ma base époque par époque, pour l’animer ».') : '';
        const few = !!(D.why && ((list(spec.dated).length > 1) || list(spec.rows).filter(r => yearOf(r.year) !== null).length > 1));
        const raw = D.mode === 'win' || D.mode === 'cum' || few, table = !!DATED[k] && k !== 'parliament' && (list(spec.dated).length > 1), net = k === 'network', mode = net ? (e.mode === 'win' ? 'win' : 'cum') : D.mode || (['win', 'cum'].includes(e.mode) ? e.mode : table ? 'mid' : 'win');
        const set = raw || table ? `<div class="dgt-opts" role="radiogroup" aria-label="${esc(i18n('Ce que compte chaque image'))}">${radio('mode', 'win', mode, net ? 'Les liens s’effacent avec le temps' : 'Les années autour de l’année lue', net ? 'on voit les liens du moment' : 'de vrais nombres, la bosse glisse', net ? 'l’ensemble ne se voit jamais' : 'il faut assez de données par époque', dis)}${radio('mode', 'cum', mode, net ? 'Les liens restent' : 'Depuis le début', net ? 'on voit le réseau se tisser' : 'marche avec peu de données', net ? 'chargé à la fin' : 'les époques récentes se voient moins', dis)}${table ? radio('mode', 'mid', mode, 'Passer d’une date à l’autre', 'pour des relevés : recensements, tableaux', 'entre deux dates, les valeurs sont calculées', dis) : ''}</div>
            ${mode === 'win' ? `<label class="h-dgp-row"><span>${esc(i18n(net ? 'Un lien dure' : 'Années comptées à la fois'))}</span><input type="number" min="1" max="300" step="1" value="${esc(e.win ?? '')}" placeholder="50" data-epo="win" data-unit="${esc(i18n('ans', {ctx: 'unite'}))}"${dis}></label>` : ''}` : '';
        const norm = (['radar', 'wordcloud', 'monthrose', 'chord'].includes(k) && table) || k === 'histogram', isShare = D.share ?? (e.norm !== 'count'), ghost = k === 'radar' || k === 'fasurvie';
        const adv = `<details class="dgt-more"><summary>⚙️ ${esc(i18n('Réglages avancés'))}</summary>${norm ? `<div class="dgt-opts">${radio('norm', 'share', isShare ? 'share' : 'count', 'En parts (%)', 'compare des époques plus ou moins peuplées', 'cache le nombre', dis)}${radio('norm', 'count', isShare ? 'share' : 'count', 'En nombres', 'dit combien', 'les époques bien documentées écrasent les autres', dis)}</div>` : ''}
            ${ghost ? `<label class="ui-toggle"><input type="checkbox" data-epo="ghost"${e.ghost !== false ? ' checked' : ''}${dis}><i></i>${esc(i18n('Garder la trace des époques passées'))}</label>` : ''}
            ${raw && !net ? `<label class="h-dgp-row"><span>${esc(i18n('Données au moins par époque'))}</span><input type="number" min="1" max="1000" step="1" value="${esc(e.min ?? '')}" placeholder="8" data-epo="min"${dis}></label>` : ''}
            <label class="h-dgp-row"><span>${esc(i18n('Durée'))}</span><input type="number" min="2" max="300" step="1" value="${esc(spec.o?.time?.dur ?? '')}" placeholder="16" data-epo="dur" data-unit="${esc(i18n('secondes'))}"${dis}></label>${D.why === undefined ? ex : ''}</details>`;
        const AC = ext.animeConstruit, out = !ro() && ext.animExport?.encodeFrames && ext.diagramsInternals?.exportDialog && AC?.openExport ? `<div class="h-dg-gridtools"><button type="button" class="button small secondary" data-dga-out>🎬 ${esc(i18n('Vidéo ou GIF'))}</button>${ext.sendTo ? `<button type="button" class="button small secondary" data-dga-send>📤 ${esc(i18n('Envoyer le film vers…'))}</button>` : ''}</div>` : ''; // écoutés par heritage-diagram-anime-construit.js
        return D.why !== undefined ? `<p class="ui-hint" data-epo-stop>${esc(D.why)}</p><p class="ui-hint">${esc(how + from)}</p>${set}${ex}` : `<p class="ui-hint" data-epo-ok>${esc(i18n('De {a} à {b}, {n} données : ▶ sous l’aperçu, 🎬 Vidéo et 🎞 Animer.', {a: Y(D.from), b: Y(D.to), n: fmt(D.n)}))}</p>${set}${out}${adv}`;
    }
    function bind(el, api, sig) {
        el.addEventListener('change', ev => { const t = ev.target, k = t.dataset?.epo; if (!k || ro()) return; const s = api.spec(); s.o = s.o || {};
            if (k === 'dur') { const tm = {...(s.o.time || {})}, v = numOf(t.value); if (v > 0) tm.dur = clamp(v, 2, 300); else delete tm.dur; s.o.time = tm; return api.changed(); }
            const e = {...epo(s)}; if (t.type === 'checkbox') { if (t.checked) delete e[k]; else e[k] = false; } else if (t.type === 'number') { const v = numOf(t.value); if (v > 0) e[k] = Math.round(v); else delete e[k]; } else e[k] = t.value;
            s.o.epo = e; api.changed(); api.repaintPerso?.(); }, sig);
        el.addEventListener('click', ev => { if (!ev.target.closest?.('[data-epo-ex]') || ro()) return; const s = api.spec(), before = JSON.parse(JSON.stringify(s)), x = example(s.kind), put = src => { Object.keys(s).forEach(k => { if (!(k in src)) delete s[k]; }); Object.assign(s, JSON.parse(JSON.stringify(src))); api.changed(); api.repaintPerso?.(); };
            const next = {...before, rows: x.rows, o: {...(before.o || {}), title: i18n(x.title), subtitle: i18n('Exemple inventé'), epo: x.epo || {}}}; ['dated', 'series'].forEach(k => { if (x[k]) next[k] = x[k]; else if (k === 'dated') delete next[k]; }); ['live', 'nodes', 'cats'].forEach(k => delete next[k]); delete next.o.source; put(next);
            A()?.undoToast?.(i18n('Exemple animé posé à la place de tes données'), {undo: () => put(before)}); }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({id: 'epoques', title: '📅 ' + i18n('Époque par époque (animation)'), hint: '', when: s => !!PREP[s?.kind], html, bind});

    ext.animeTemps = {KINDS: HERE, period, periods, prep, film, fill, mountApp, example, html, orig, DATED};
})();
