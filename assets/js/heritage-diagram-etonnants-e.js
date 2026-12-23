/* LCNDA — 📊 Diagrammes étonnants, lot e : la science et le spectacle (le gros fichier, chargé à la demande ; le petit : heritage-diagram-etonnants-e-def.js).
 *  🎆 etfeu       — Le feu d'artifice des naissances : une fusée par naissance, à son année ; couleur et forme = branche, taille = années vécues ;
 *  🪐 etsolaire   — Le système solaire de la famille : une personne au centre, ses proches en orbite ; distance = degré, taille = événements ;
 *  🧬 ethelice    — L'hélice des ancêtres : un brin pour les pères, un brin pour les mères, un barreau par couple ;
 *  💓 etcoeur     — Le cœur de la famille : une naissance fait monter le tracé, un décès le fait descendre ;
 *  ✋ etmain      — Les lignes de la main : une vie écrite dans une paume (vie, cœur, tête, voyages) ;
 *  🫆 etempreinte — L'empreinte de la famille : des crêtes calculées d'après l'arbre, un ancêtre inconnu laisse un blanc ;
 *  🩻 etradio     — La radiographie de l'arbre : un os par ancêtre, une fracture où deux sources se contredisent.
 * Chaque dessin est en SVG, fait de morceaux nommés (ext.diagramTard.pc) : « 🎨 Refaire le dessin » sait les recolorer, les réécrire, les déplacer, les cacher.
 * Même spec → même dessin, à l'octet près. Rien ne part sur Internet. Une fiche confidentielle n'est jamais prise, un vivant n'est ni nommé ni daté.
 * Essai : tests/test-diagrammes-etonnants-e.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const L17 = ext.diagramLot17, D = ext.diagramTard; if (!L17 || !D) return;
    const {i18n, esc, num, color, clamp, r1, r2, fmt, textW, cut, T, tip, rowsOf, str, mix, contrast, rnd, yearOf, wrap, lines, shownYear, base, rootOf, sosaOf, km} = L17.H;
    const {pc, idOf} = D;
    const ok = Number.isFinite, TAU = Math.PI * 2, PI = Math.PI, cos = Math.cos, sin = Math.sin;
    const yOf = v => { const y = yearOf(v); return y === null ? NaN : Math.round(y); };
    const mi = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1), 0, 1); return t * t * (3 - 2 * t); };
    const optN = (o, k, def, lo, hi) => { const v = num(o[k]); return ok(v) ? clamp(v, lo, hi) : def; };
    const on = (o, k, def = true) => (o[k] === undefined || o[k] === '' ? def : !!o[k] && o[k] !== '0');
    const col = (c, d) => { const x = color(c, d); return /^#[0-9a-f]{6}$/i.test(x) ? x : /^#[0-9a-f]{3}$/i.test(x) ? '#' + x.slice(1).replace(/./g, ch => ch + ch) : d; };
    /** pas assez de données : une phrase, avec le nombre */
    const empty = (W, fs, what, fill) => { const msg = i18n('Pas encore assez de données pour {what} : {fill}', {what: i18n(what), fill: i18n(fill)}), l = wrap(msg, W * .92, Math.max(9, fs * .9), 5);
        return {h: 40 + l.length * fs * 1.1, svg: pc('message', i18n('Le message'), lines(W / 2, 20 + l.length * fs * .55, l, Math.max(9, fs * .9), {fill: '#777777'})), legend: [], desc: msg}; };
    /* ── les formes simples ── */
    const at = m => Object.entries(m || {}).map(([k, v]) => (v === '' || v === undefined || v === null || v === false ? '' : ` ${k}="${typeof v === 'number' ? r2(v) : esc(v)}"`)).join('');
    const rect = (x, y, w, h, fill, m) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" fill="${fill}"${at(m)}/>`;
    const circ = (x, y, r, fill, m) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(Math.max(0, r))}" fill="${fill}"${at(m)}/>`;
    const elli = (x, y, rx, ry, fill, m) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(Math.max(0, rx))}" ry="${r1(Math.max(0, ry))}" fill="${fill}"${at(m)}/>`;
    const path = (d, fill, m) => (d ? `<path d="${d}" fill="${fill}"${at(m)}/>` : '');
    const trait = (d, c, w, m) => (d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${r2(w)}" stroke-linecap="${m?.cap || 'round'}" stroke-linejoin="round"${at({...m, cap: ''})}/>` : '');
    const seg = (a, b, c, d) => `M${r1(a)} ${r1(b)}L${r1(c)} ${r1(d)}`;
    const pts = L => L.map((p, i) => `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`).join('');
    const poly = (L, fill, m) => path(L.length ? pts(L) + 'Z' : '', fill, m);
    const G = (x, y, s, inner, rot = 0) => `<g transform="translate(${r1(x)} ${r1(y)})${rot ? ` rotate(${r1(rot)})` : ''}${s === 1 ? '' : ` scale(${Math.round(s * 1000) / 1000})`}">${inner}</g>`;
    const stops = S => S.map(([t, c, a]) => `<stop offset="${r2(t)}" stop-color="${c}"${a === undefined || a === 1 ? '' : ` stop-opacity="${r2(a)}"`}/>`).join('');
    const LG = (id, x1, y1, x2, y2, S, m) => `<linearGradient id="${id}" x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}"${at(m)}>${stops(S)}</linearGradient>`;
    const RG = (id, cx, cy, r, S, m) => `<radialGradient id="${id}" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}"${at(m)}>${stops(S)}</radialGradient>`;
    const USER = {gradientUnits: 'userSpaceOnUse'};
    const dot = (x, y) => `M${r1(x)} ${r1(y)}h.1`;
    /** un fond clair ? (l'encre et le contour des textes en dépendent) */
    const clair = c => parseInt(c.slice(1, 3), 16) * .3 + parseInt(c.slice(3, 5), 16) * .59 + parseInt(c.slice(5, 7), 16) * .11 > 140;
    /** un contour derrière un texte posé sur un dessin chargé : il reste lisible */
    const halo = (c, size, a = .85) => ` stroke="${mix(c, clair(c) ? '#ffffff' : '#000000', .25)}" stroke-width="${r1(Math.max(2, size * .26))}" stroke-opacity="${a}" stroke-linejoin="round" paint-order="stroke"`;
    /** un texte jamais plus petit que 9 px */
    const TT = (x, y, s, m = {}) => T(x, y, s, {...m, size: Math.max(9, m.size || 12)});
    /** une étiquette ne se pose que là où la place est libre : R = les rectangles pris ; L = [[x, y, ancre]…] ; rend le texte ou '' */
    const libre = (R, x, y, w, h, g = 2) => R.every(q => x >= q[0] + q[2] + g || q[0] >= x + w + g || y >= q[1] + q[3] + g || q[1] >= y + h + g);
    function etiq(R, s, L, m, W, H) {
        const size = Math.max(9, m.size || 12), w = textW(s, size) * 1.04, h = size * 1.15;
        for (const [x, y, a] of L) { const X = a === 'start' ? x : a === 'end' ? x - w : x - w / 2; if (X < 2 || X + w > W - 2 || y - h / 2 < 2 || y + h / 2 > H - 2 || !libre(R, X, y - h / 2, w, h)) continue; R.push([X, y - h / 2, w, h]); return T(x, y, s, {...m, size, anchor: a || 'middle'}); }
        return '';
    }
    /** une silhouette debout (le tracé seulement) : pieds en (x, y), hauteur h ; f robe, e enfant, c chapeau, k canne */
    function silD(x, y, h, m = {}) {
        const k = h * (m.e ? .21 : .15), w = h * (m.e ? .32 : .29), p = (a, b) => `${r1(x + a)} ${r1(y + b)}`, el = (cx, cy, rx, ry) => `M${p(cx - rx, cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(rx * 2)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-rx * 2)} 0Z`;
        let d = el(0, -h + k * .56, k * .43, k * .56) + `M${p(-k * .17, -h + k * .9)}h${r1(k * .34)}v${r1(k * .5)}h${r1(-k * .34)}Z`;
        if (m.f) d += el(-k * .42, -h + k * .32, k * .26, k * .26) + `M${p(-w * .36, -h + k * 1.38)}Q${p(0, -h + k * 1.02)} ${p(w * .36, -h + k * 1.38)}L${p(w * .5, -h * .5)}L${p(w * .36, -h * .5)}L${p(w * .25, -h * .6)}Q${p(w * .5, -h * .28)} ${p(w * .6, 0)}L${p(-w * .6, 0)}Q${p(-w * .5, -h * .28)} ${p(-w * .25, -h * .6)}L${p(-w * .36, -h * .5)}L${p(-w * .5, -h * .5)}Z`;
        else d += `M${p(-w * .46, -h + k * 1.42)}Q${p(0, -h + k * 1.02)} ${p(w * .46, -h + k * 1.42)}L${p(w * .54, -h * .45)}L${p(w * .4, -h * .45)}L${p(w * .33, -h * .62)}L${p(w * .33, 0)}L${p(w * .05, 0)}L${p(0, -h * .38)}L${p(-w * .05, 0)}L${p(-w * .33, 0)}L${p(-w * .33, -h * .62)}L${p(-w * .4, -h * .45)}L${p(-w * .54, -h * .45)}Z`;
        if (m.c) d += el(0, -h + k * .3, k * .72, k * .12) + `M${p(-k * .38, -h - k * .12)}h${r1(k * .76)}v${r1(k * .42)}h${r1(-k * .76)}Z`;
        return d;
    }
    /** les phrases du dessous : un vivant n'est jamais montré */
    const nameOk = (B, p) => p && !B.isLiving(p);
    const manque = msg => new Error(i18n(msg));
    /** ce que la base sait de chacun (événements, sources, photo, contradictions) : lib/diagram_etonnants-e.php ; sans réponse, rien n'est inventé */
    const faits = async () => { const r = await apiGet('etefaits').catch(() => null); const m = new Map((r?.facts || []).map(x => [x[0], {ev: x[1], src: x[2], ph: x[3]}])); return {m, breaks: r?.breaks || [], ok: !!r}; };
    const apiGet = async (what, extra = {}) => { const A = root.LCNDA_APP; if (!A?.api) throw new Error(i18n('La base n’est pas chargée.')); return A.api('diagram_lot17', {what, share: '1', ...extra}); };
    /** la personne écrite dans « Qui ? » (sans accents ni majuscules), sinon la personne de départ */
    const quiEst = (B, who) => { const f = L17.H.fold(str(who, 80)); if (!f) return rootOf(B); const L = B.people.filter(p => !B.isLiving(p) && (L17.H.fold(`${p.f} ${p.l}`).includes(f) || L17.H.fold(`${p.l} ${p.f}`).includes(f))); if (!L.length) throw new Error(i18n('Aucune personne décédée ne s’appelle « {name} » dans ta base.', {name: str(who, 80)})); return L.sort((a, b) => `${a.f} ${a.l}`.length - `${b.f} ${b.l}`.length || (a.by || 9999) - (b.by || 9999))[0]; };
    /** un nom par personne, deux homonymes jamais confondus : l'année les distingue ; un vivant n'a ni nom ni année */
    function nomsUniques(B, L) { const n = new Map(), out = new Map(); L.forEach(p => { const s = B.nameOf(p); n.set(s, (n.get(s) || 0) + 1); }); const pris = new Set(); L.forEach(p => { let s = B.nameOf(p); if (n.get(s) > 1 && !B.isLiving(p) && ok(p.by)) s = `${s} (${p.by})`; let k = s, i = 2; while (pris.has(k)) k = `${s} ${i++}`; pris.add(k); out.set(p.id, k); }); return out; }
    const VIVANT = () => i18n('Personne vivante'), estVivant = s => { const v = VIVANT(); return s === v || (s.startsWith(v + ' ') && /^\d+$/.test(s.slice(v.length + 1))); };

    /* ═════════ 🎆 Le feu d'artifice des naissances ═════════ */
    const FEU_COL = ['#ffb03a', '#4cc3ff', '#6df59b', '#ff6fa0', '#c79bff', '#ffe66b', '#ff8a5c', '#7df0e6'], FEU_FORM = ['boule', 'saule', 'anneau', 'palmier'];
    /** les branches d'un feu : nom, couleur, forme (celles du tableau d'abord, puis les autres de la plus grande à la plus petite) */
    function feuBranches(spec, L) {
        const out = new Map(), n = new Map(); L.forEach(x => n.set(x.b, (n.get(x.b) || 0) + 1));
        rowsOf(spec, 'branches', 24).forEach(r => { const b = str(r.name, 40); if (b && !out.has(b)) out.set(b, {b, c: col(r.color, ''), f: FEU_FORM.includes(r.shape) ? r.shape : ''}); });
        [...n.keys()].filter(b => !out.has(b)).sort((a, b) => n.get(b) - n.get(a) || a.localeCompare(b)).forEach(b => out.set(b, {b, c: '', f: ''}));
        let i = 0; out.forEach(v => { v.c = v.c || FEU_COL[i % 8]; v.f = v.f || FEU_FORM[i % 4]; v.i = i++; v.n = n.get(v.b) || 0; }); return out;
    }
    /** une gerbe : son éclat, ses traînées, ses points, son cœur */
    function gerbe(forme, x, y, R0, ids, i, q, n, p, lim) {
        const R = R0 * (1 - (1 - p) ** 2.4); if (R < 1) return circ(x, y, 1.6, '#ffffff');
        let d = '', t = '', g = 'r', w = Math.max(.9, R * .022), pw = Math.max(1.6, R * .055);
        if (forme === 'saule') { g = 'w'; for (let k = 0; k < n; k++) { const a = k / n * TAU + q() * .2, u = .55 + .45 * q(), ex = x + cos(a) * R * .92 * u, ey = y + sin(a) * R * .4 * u + R * (.72 + q() * .5) * p; d += `M${r1(x)} ${r1(y)}Q${r1(x + cos(a) * R * .95 * u)} ${r1(y + sin(a) * R * .95 * u - R * .22)} ${r1(ex)} ${r1(ey)}`; t += dot(ex, ey); } }
        else if (forme === 'anneau') { const inc = -.5 + q(), c = cos(inc), s = sin(inc), m = Math.max(14, n + 4); for (let k = 0; k < m; k++) { const a = k / m * TAU, u = cos(a) * R, v = sin(a) * R * .4; t += dot(x + u * c - v * s, y + u * s + v * c); d += seg(x + (u * c - v * s) * .84, y + (u * s + v * c) * .84, x + (u * c - v * s) * .98, y + (u * s + v * c) * .98); }
            for (let k = 0; k < n * .7; k++) { const a = k / (n * .7) * TAU + q() * .3, l = R * (.3 + .16 * q()); d += seg(x + cos(a) * R * .06, y + sin(a) * R * .06, x + cos(a) * l, y + sin(a) * l); } }
        else if (forme === 'palmier') { w *= 2; pw *= 1.3; const m = Math.max(7, Math.round(n * .42)); for (let k = 0; k < m; k++) { const a = -PI / 2 + (k / m - .5) * TAU * .98 + (q() - .5) * .2, l = R * (.8 + .2 * q()), ex = x + cos(a) * l, ey = y + sin(a) * l * .86 + R * .26; d += `M${r1(x)} ${r1(y)}Q${r1(x + cos(a) * l * .72)} ${r1(y + sin(a) * l * .86 - R * .12)} ${r1(ex)} ${r1(ey)}`; t += dot(ex, ey) + dot(x + cos(a) * l * .74, y + sin(a) * l * .7 + R * .02); } }
        else for (let k = 0; k < n; k++) { const a = k / n * TAU + q() * .16, l = R * (.66 + .34 * Math.sqrt(q())); d += seg(x + cos(a) * R * .1, y + sin(a) * R * .1, x + cos(a) * l, y + sin(a) * l + l * .05); t += dot(x + cos(a) * l, y + sin(a) * l + l * .05) + (k % 2 ? dot(x + cos(a) * l * .7, y + sin(a) * l * .7) : ''); }
        return circ(x, y, Math.min(R * 1.45, lim), `url(#${ids}l${i})`) + trait(d, `url(#${ids}${g}${i})`, w) + trait(t, `url(#${ids}t${i})`, pw) + circ(x, y, R * .16, `url(#${ids}c)`) + (p < .5 ? circ(x, y, R * .5, `url(#${ids}c)`, {'fill-opacity': .8 - p}) : '');
    }
    /** des maisons en silhouette, leurs fenêtres allumées, l'horloge du bourg */
    function bourg(x0, x1, y, k, q) {
        let h = '', f = '', x = x0; while (x < x1) { const w = (17 + q() * 17) * k, t = (13 + q() * 15) * k, p = (7 + q() * 7) * k; h += `M${r1(x - 2 * k)} ${r1(y - t)}L${r1(x + w / 2)} ${r1(y - t - p)}L${r1(x + w + 2 * k)} ${r1(y - t)}H${r1(x + w)}V${r1(y)}H${r1(x)}V${r1(y - t)}Z`; if (q() < .5) h += `M${r1(x + w * .7)} ${r1(y - t - p * 1.1)}h${r1(3 * k)}v${r1(p)}h${r1(-3 * k)}Z`;
            for (let a = 0; a < Math.floor(w / (8 * k)); a++) for (let b = 0; b < Math.floor(t / (9 * k)); b++) if (q() < .6) f += `M${r1(x + (3 + a * 8) * k)} ${r1(y - t + (4 + b * 9) * k)}h${r1(3.2 * k)}v${r1(4.2 * k)}h${r1(-3.2 * k)}Z`; x += w + (1 + q() * 5) * k; }
        const c = mi(x0, x1, .5); h += `M${r1(c - 10 * k)} ${r1(y)}v${r1(-62 * k)}h${r1(-4 * k)}l${r1(14 * k)} ${r1(-28 * k)}l${r1(14 * k)} ${r1(28 * k)}h${r1(-4 * k)}v${r1(62 * k)}Z`;
        return {h, f, c, cy: y - 50 * k};
    }
    function etfeu(spec, W, fs) {
        const o = spec.o || {}, id = idOf(spec, 'f'), pt = W < 560, all = rowsOf(spec, 'rows', 3000).map(r => ({n: str(r.name, 60), y: yOf(r.year), a: num(r.age), b: str(r.branch, 40)})).filter(x => ok(x.y));
        if (!all.length) return empty(W, fs, 'tirer le feu d’artifice', 'ajoute au moins une naissance (un nom et une année).');
        const max = 240, L = (all.length > max ? all.slice().sort((a, b) => (b.a || 0) - (a.a || 0) || a.y - b.y || a.n.localeCompare(b.n)).slice(0, max) : all.slice()).sort((a, b) => a.y - b.y || a.n.localeCompare(b.n));
        const B = feuBranches(spec, L), y0 = Math.min(...L.map(x => x.y)), y1 = Math.max(...L.map(x => x.y)), Y = shownYear(o, y0, y1), fin = Y >= y1;
        const a0 = Math.floor((y0 - 1) / 10) * 10, a1 = Math.max(a0 + 20, Math.ceil((y1 + 1) / 10) * 10), H = Math.round(clamp(W * (pt ? .92 : .62), 260, 620) * optN(o, 'hauteur', 100, 60, 160) / 100), hz = H * (pt ? .72 : .755), X = y => W * .05 + (y - a0) / (a1 - a0) * W * .9;
        const nuit = col(o.sky, '#0c1236'), n = Math.round(clamp(900 / L.length, 8, 30)), taille = optN(o, 'size', 100, 40, 180) / 100, Rm = W * (pt ? .125 : .088) * clamp(1.25 - L.length / 260, .55, 1.2) * taille, form = FEU_FORM.includes(o.form) ? o.form : '';
        /* où éclate chaque fusée : à son année, à la hauteur la plus libre */
        const pris = []; L.forEach(x => { const q = rnd(`feu ${x.n} ${x.y}`), R = Rm * (.34 + .66 * clamp((ok(x.a) ? x.a : 35) / 90, 0, 1.15)); let best = null; for (let k = 0; k < 16; k++) { const cx = clamp(X(x.y) + (q() - .5) * W * .05, R * 1.06, W - R * 1.06), cy = mi(Math.max(R * 1.04, H * .1), hz * .8 - R * .2, q()), d = pris.reduce((m, p) => Math.min(m, Math.hypot(p.cx - cx, p.cy - cy) / (p.R + R)), 9); if (!best || d > best.d) best = {cx, cy, d}; } Object.assign(x, {R, cx: best.cx, cy: best.cy}); pris.push(x); });
        let defs = LG(id + 'n', 0, 0, 0, 1, [[0, mix(nuit, '#000008', .6)], [.55, nuit], [.86, mix(nuit, '#5a4a9a', .5)], [1, mix(nuit, '#b06a86', .5)]]) + LG(id + 'e', 0, 0, 0, 1, [[0, mix(nuit, '#7a7fb8', .34)], [.12, mix(nuit, '#2a3070', .4)], [1, mix(nuit, '#000008', .72)]]) + RG(id + 'c', .5, .5, .5, [[0, '#ffffff'], [.35, '#fff6dd', .9], [1, '#fff0c8', 0]]);
        B.forEach(b => { const c = b.c, h = mix(c, '#ffffff', .55); defs += RG(id + 'l' + b.i, .5, .5, .5, [[0, c, .42], [.45, c, .14], [1, c, 0]]) + RG(id + 'r' + b.i, .5, .5, .5, [[0, '#ffffff'], [.4, h], [.78, c], [1, c, .25]]) + LG(id + 'w' + b.i, 0, 0, 0, 1, [[0, '#ffffff'], [.35, h], [.7, c, .9], [1, c, .12]]) + RG(id + 't' + b.i, .5, .5, .5, [[0, '#ffffff'], [.6, h], [1, mix(c, '#ffffff', .25)]]); });
        let svg = `<defs>${defs}</defs>`, q = rnd('ciel');
        svg += pc('fond', i18n('Le ciel'), rect(0, 0, W, hz + 1, `url(#${id}n)`));
        if (on(o, 'stars')) { let a = '', b = ''; for (let k = 0; k < (pt ? 70 : 150); k++) { const s = dot(q() * W, q() * hz * .82); if (k % 4) a += s; else b += s; } svg += pc('etoile', i18n('Les étoiles'), trait(a, '#cfd8ff', .9, {'stroke-opacity': .65}) + trait(b, '#ffffff', 1.7, {'stroke-opacity': .85})); }
        const colline = (y, a, f, c) => { let d = `M0 ${r1(hz)}`; for (let k = 0; k <= 40; k++) d += `L${r1(W * k / 40)} ${r1(y + sin(k / 40 * f + a) * H * .028 + sin(k / 40 * f * 2.7 + a * 2) * H * .012)}`; return path(d + `L${r1(W)} ${r1(hz)}Z`, c); };
        /* les fusées, de la plus ancienne à la plus récente */
        const vues = L.filter(x => fin || x.y <= Y), noms = ['', 'tous', 'aucun'].includes(o.names) ? o.names || '' : '', longue = new Map(); L.forEach(x => { const m = longue.get(x.b); if (!m || (x.a || 0) > (m.a || 0)) longue.set(x.b, x); });
        const Z = [[W - fs * 6.4, 0, fs * 6.4, fs * 2.6]], etq = new Map(); if (noms !== 'aucun') (noms === 'tous' ? vues.slice().sort((a, b) => (b.a || 0) - (a.a || 0)) : [...longue.values()].filter(x => vues.includes(x))).forEach(x => { const s = ok(x.a) ? i18n('{name}, {n} ans', {name: x.n, n: fmt(x.a, 0)}) : x.n, size = fs * (pt ? .78 : .95), t = etiq(Z, cut(s, W * .6, size), [[x.cx, x.cy - x.R - size * .7, 'middle'], [x.cx, x.cy + x.R * .55, 'middle'], [x.cx + x.R * .4, x.cy, 'start'], [x.cx - x.R * .4, x.cy, 'end'], [clamp(x.cx, W * .25, W * .75), Math.max(size, x.cy - x.R - size * 2), 'middle']], {size, weight: 700, fill: mix(B.get(x.b).c, '#ffffff', .72), extra: halo(nuit, size)}, W, hz); if (t) etq.set(x, t); });
        const seen = new Set(), cle = x => { let k = `${x.n}-${x.y}`; while (seen.has(k)) k += '-bis'; seen.add(k); return k; };
        L.forEach(x => { const b = B.get(x.b), k = cle(x), v = vues.includes(x); if (!v) { if (x.y - Y <= 1.4) { const u = 1 - (x.y - Y) / 1.4, e = mi(hz, x.cy, u); svg += pc(`fusee:${k}`, x.n, trait(seg(x.cx, Math.min(hz, e + H * .1), x.cx, e), '#ffe2a8', 2, {'stroke-opacity': .7}) + circ(x.cx, e, 2.2, '#ffffff')); } return; }
            const p = fin ? 1 : clamp((Y - x.y + .6) / 2, .2, 1); svg += pc(`fusee:${k}`, x.n, tip(`${x.n}, ${x.y}${ok(x.a) ? ' · ' + i18n('{n} ans', {n: fmt(x.a, 0)}) : ' · ' + i18n('durée de vie inconnue')}${x.b ? ' · ' + x.b : ''}`) + gerbe(form || b.f, x.cx, x.cy, x.R, id, b.i, rnd(`g ${x.n} ${x.y}`), n, p, Math.min(x.cx, W - x.cx, x.cy))); });
        svg += pc('colline', i18n('Les collines'), colline(hz - H * .06, .6, 6.2, mix(nuit, '#3a3570', .42)) + colline(hz - H * .025, 2.6, 9, mix(nuit, '#0a0b1e', .5)));
        const bg = bourg(W * .3, W * .7, hz, W / 1000 * (pt ? 1.7 : 1.25), rnd('bourg')); svg += pc('village', i18n('Le village'), path(bg.h, '#080a1b') + path(bg.f, col(o.window, '#ffc861')) + circ(bg.c, bg.cy, W / 1000 * (pt ? 8 : 6.5), '#ffd98a'));
        svg += pc('eau', i18n('L’eau'), rect(0, hz, W, H - hz, `url(#${id}e)`));
        if (on(o, 'reflet')) { let w = ''; const r = rnd('eau'); for (let k = 0; k < (pt ? 26 : 60); k++) { const x = r() * W, y = hz + 4 + r() * r() * (H - hz - 8), l = W * (.012 + r() * .05); w += `M${r1(x)} ${r1(y)}h${r1(l)}`; } svg += pc('reflet', i18n('Les reflets'), vues.map(x => { const m = hz + (hz - x.cy) / hz * (H - hz) * .86; return elli(x.cx, m, Math.min(x.R * .62, x.cx, W - x.cx), Math.min(x.R * .85, m - hz + H * .02, H - m), `url(#${id}l${B.get(x.b).i})`, {'fill-opacity': .85}); }).join('') + trait(w, '#c9d4ff', 1, {'stroke-opacity': .22})); }
        /* les années, au bord de l'eau */
        const pas = [10, 20, 25, 50, 100, 200, 500].find(s => (a1 - a0) / s * textW('0000', Math.max(9, fs * .95)) * 2 < W) || 1000; for (let y = Math.ceil(a0 / pas) * pas; y <= a1; y += pas) svg += pc(`annee:${y}`, String(y), trait(seg(X(y), hz - fs * .3, X(y), hz + fs * .35), '#ffffff', 1.4, {'stroke-opacity': .8}) + TT(clamp(X(y), fs * 1.3, W - fs * 1.3), hz + fs * 1.15, String(y), {size: fs * .95, weight: 600, fill: '#eef1ff'}));
        /* les gens sur la rive */
        if (on(o, 'crowd')) { const h = H * (pt ? .15 : .17), F = [[.07, 1, 1], [.115, 1.06, 0], [.15, .6, 2], [.178, .52, 3], [.215, 1, 1], [.28, 1.1, 0], [.315, .98, 1], [.352, .56, 2]]; svg += pc('foule', i18n('Les gens sur la rive'), path(`M0 ${r1(H)}V${r1(H * .965)}Q${r1(W * .22)} ${r1(H * .93)} ${r1(W * .46)} ${r1(H)}Z` + F.map(([x, s, g]) => silD(W * x * (pt ? 1.25 : 1), H * .985 - sin(x * 6) * H * .02, h * s, {f: g === 1 || g === 3, e: g > 1, c: g === 0 && x < .2})).join(''), '#04050f')); }
        if (on(o, 'counter')) svg += pc('compteur', i18n('L’année et le compte'), pc('compteur:annee', i18n('L’année'), TT(W - fs * .9, fs * 1.5, String(Math.round(Y)), {size: fs * (pt ? 1.7 : 2.2), weight: 800, anchor: 'end', fill: '#ffffff'})) + pc('compteur:nombre', i18n('Le nombre de naissances'), TT(W - fs * .9, H - fs, i18n(vues.length > 1 ? '{n} naissances' : '{n} naissance', {n: fmt(vues.length, 0)}), {size: fs * .95, weight: 700, anchor: 'end', fill: '#ffeccb'})));
        etq.forEach((t, x) => { svg += pc(`nom:${x.n}-${x.y}`, x.n, t); });
        const legend = [...B.values()].filter(b => b.b && b.n).slice(0, 12).map(b => ({label: b.b, color: b.c}));
        return {h: H, svg, legend, desc: i18n('Feu d’artifice : {n} naissances de {a} à {b}, une fusée chacune ; sa taille suit les années vécues.', {n: L.length, a: String(y0), b: String(y1)}) + (all.length > L.length ? ' ' + i18n('{n} montrées sur {m} : les plus longues vies.', {n: L.length, m: all.length}) : '')};
    }
    async function feuFrom(spec, key) {
        const B = await base(); let P = [];
        const add = (p, b) => { if (p && !B.isLiving(p) && ok(p.by)) P.push({p, b}); };
        if (key === 'all') { const n = new Map(); B.people.forEach(p => { if (!B.isLiving(p) && ok(p.by) && p.l) n.set(p.l, (n.get(p.l) || 0) + 1); }); const top = new Set([...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4).map(x => x[0])); B.people.forEach(p => add(p, top.has(p.l) ? String(p.l).toUpperCase() : i18n('Les autres'))); }
        else if (key === 'cent') B.people.forEach(p => add(p, i18n('Années {a}–{b}', {a: String(Math.floor(p.by / 100) * 100), b: String(Math.floor(p.by / 100) * 100 + 99)})));
        else if (key === 'place') { const n = new Map(), lieu = p => (p.bp ? str(B.placeName(p.bp), 40).split(',')[0].trim() : ''); B.people.forEach(p => { const l = lieu(p); if (l && !B.isLiving(p) && ok(p.by)) n.set(l, (n.get(l) || 0) + 1); }); const top = new Set([...n].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 6).map(x => x[0])); B.people.forEach(p => { const l = lieu(p); add(p, top.has(l) ? l : i18n(l ? 'Autres lieux' : 'Lieu inconnu')); }); }
        else { const S = sosaOf(B, rootOf(B), 11), dep = key === 'fa' ? 2 : key === 'mo' ? 3 : 1; S.forEach((p, s) => { let k = s; const ch = []; while (k >= 1) { ch.unshift(k); k >>= 1; } if (!ch.includes(dep) || s === 1) return; const g = ch[ch.indexOf(dep) + (dep === 1 ? 2 : 2)] || 0, q = S.get(g) || S.get(ch[1]); add(p, q && !B.isLiving(q) ? String(q.l || '').toUpperCase() || i18n('Sans nom') : i18n(ch[1] === 2 ? 'Côté père' : 'Côté mère')); }); }
        if (!P.length) throw manque('Aucune naissance datée d’une personne décédée ici.');
        P.sort((a, b) => a.p.by - b.p.by); return {...spec, rows: P.slice(0, 1500).map(({p, b}) => ({name: B.nameOf(p), year: String(p.by), age: ok(p.dy) && p.dy >= p.by ? String(p.dy - p.by) : '', branch: b})), branches: [], o: {...(spec.o || {}), title: i18n(['tree', 'fa', 'mo'].includes(key) ? 'Les naissances de mes ancêtres' : 'Les naissances de la famille')}};
    }

    /* ═════════ 🪐 Le système solaire de la famille ═════════ */
    const TOURS = [0, 4, 2, 1, 1, 1, 1];
    /** les proches d'une personne : la distance (degré), le côté ; T = nom → {fa, mo} */
    function proches(T, ce, max) {
        const asc = (n, m = new Map(), k = 0) => { if (!n || !T.has(n) || (m.has(n) && m.get(n) <= k) || k > 12) return m; m.set(n, k); const p = T.get(n); asc(p.fa, m, k + 1); asc(p.mo, m, k + 1); return m; };
        const A0 = asc(ce), pp = asc(T.get(ce)?.fa), out = [];
        T.forEach((p, n) => { if (n === ce) return; const A = asc(n); let b = null; A.forEach((v, a) => { if (A0.has(a)) { const u = A0.get(a); if (!b || u + v < b.u + b.v || (u + v === b.u + b.v && u < b.u)) b = {u, v, a}; } }); if (!b) return; const d = b.u + b.v; if (d > max) return; out.push({n, p, u: b.u, v: b.v, d, co: b.u === 0 ? 3 : b.u === 1 && b.v > 0 ? 2 : pp.has(b.a) ? 0 : 1}); });
        return out;
    }
    /** la peau d'une planète : des bandes ou des cratères, tracés dans son disque */
    function peau(r, c, q, sorte) {
        const cl2 = mix(c, '#ffffff', .5), fo = mix(c, '#0a0a30', .5); let s = '';
        const bande = (a, b) => { const xa = Math.sqrt(Math.max(0, r * r - a * a)), xb = Math.sqrt(Math.max(0, r * r - b * b)), k = r * .09; return `M${r1(-xa)} ${r1(a)}Q0 ${r1(a + k)} ${r1(xa)} ${r1(a)}A${r1(r)} ${r1(r)} 0 0 1 ${r1(xb)} ${r1(b)}Q0 ${r1(b + k)} ${r1(-xb)} ${r1(b)}A${r1(r)} ${r1(r)} 0 0 1 ${r1(-xa)} ${r1(a)}Z`; };
        if (sorte === 'lisse') return '';
        if (sorte === 'bandes') { let A = '', B = ''; for (let y = -r * .86, i = 0; y < r * .78; i++) { const h = r * (.1 + q() * .2); if (i % 2) A += bande(y, Math.min(r * .9, y + h)); else B += bande(y, Math.min(r * .9, y + h * .8)); y += h; } s = path(A, cl2, {'fill-opacity': .5}) + path(B, fo, {'fill-opacity': .38}) + (q() < .4 ? elli(r * .25, r * .32, r * .26, r * .14, mix(c, '#ff5a2a', .5), {'fill-opacity': .75}) : ''); }
        else { let A = '', B = ''; const el = (x, y, a, b) => `M${r1(x - a)} ${r1(y)}a${r1(a)} ${r1(b)} 0 1 0 ${r1(a * 2)} 0a${r1(a)} ${r1(b)} 0 1 0 ${r1(-a * 2)} 0Z`; for (let i = 0; i < 9; i++) { const a = q() * TAU, l = Math.sqrt(q()) * r * .72, m = r * (.07 + q() * .16); A += el(cos(a) * l, sin(a) * l, m, m * .86); B += el(cos(a) * l + m * .18, sin(a) * l + m * .2, m * .72, m * .6); } s = path(A, fo, {'fill-opacity': .4}) + path(B, cl2, {'fill-opacity': .28}); }
        return `<g transform="rotate(${r1((q() - .5) * 50)})">${s}</g>`;
    }
    function etsolaire(spec, W, fs) {
        const o = spec.o || {}, id = idOf(spec, 's'), pt = W < 560, rows = rowsOf(spec, 'rows', 1200).map(r => ({n: str(r.name, 60), f: String(r.sex || '') === 'f' ? 1 : 0, y: yOf(r.year), fa: str(r.fa, 60), mo: str(r.mo, 60), cj: str(r.spouse, 200).split(/\s*;\s*/).filter(Boolean), ev: num(r.n), k: num(r.kids), ph: !!r.photo && String(r.photo) !== '0'})).filter(r => r.n);
        const M = new Map(); rows.forEach(r => { if (!M.has(r.n)) M.set(r.n, r); }); if (M.size < 2) return empty(W, fs, 'le système solaire', 'écris au moins deux personnes, avec le nom de leurs parents.');
        const voulu = str(o.center, 60), ce = M.has(voulu) ? voulu : [...M.keys()].find(n => voulu && L17.H.fold(n).includes(L17.H.fold(voulu))) || rows[0].n, D0 = Math.round(optN(o, 'deg', 4, 1, 6)), kid = new Map(); M.forEach(r => [r.fa, r.mo].forEach(p => { if (p) kid.set(p, (kid.get(p) || 0) + 1); }));
        const V = proches(M, ce, D0); if (!V.length) return empty(W, fs, 'le système solaire', 'aucun proche de la personne au centre : écris le nom de son père, de sa mère ou de ses enfants.');
        const dm = Math.max(...V.map(v => v.d)), H = Math.round(clamp(W * (pt ? 1.02 : .7), 280, 760) * optN(o, 'hauteur', 100, 60, 160) / 100), cx = W / 2, cy = H * .5, k = sin(Math.min(72, optN(o, 'tilt', 33, 6, 70) + (pt ? 20 : 0)) * PI / 180), kz = Math.sqrt(1 - k * k);
        const nb = Math.max(...Array.from({length: dm}, (_, i) => V.filter(v => v.d === i + 1).length)), u = Math.min(W / 1000, H / 700) * (pt ? 1.1 : 1), rs = 50 * Math.min(W / 1000, H / 700) * (pt ? 1.45 : 1) * optN(o, 'sunsize', 100, 50, 180) / 100, Rx = Math.min(W * .47, (H * .46) / Math.max(k, .3)), A = Array.from({length: dm + 1}, (_, d) => (d ? mi(Math.max(rs * 2.35, Rx * .3), Rx, dm > 1 ? (d - 1) / (dm - 1) : .55) : 0));
        const vmax = Math.max(1, ...V.map(v => (ok(v.p.ev) ? v.p.ev : 0))), g = clamp(26 / nb, .62, 1.1) * optN(o, 'size', 100, 50, 180) / 100, pal = [col(o.c0, '#4f9dff'), col(o.c1, '#ff7fa8'), col(o.c2, '#ffc94d'), col(o.c3, '#5fd99a')], T0 = ok(num(o.avance)) ? clamp(num(o.avance), 0, 1) : 1, tours = Math.round(optN(o, 'tours', 1, 1, 6)) * (o.sens === 'inv' ? -1 : 1);
        for (let d = 1; d <= dm; d++) { const L = V.filter(v => v.d === d).sort((a, b) => a.co - b.co || (a.p.y || 0) - (b.p.y || 0) || a.n.localeCompare(b.n)); L.forEach((v, i) => { const a0 = [0, .5, .1, .32, .75, .2, .9][d] + i / L.length * TAU, a = a0 + T0 * TAU * TOURS[d] * tours; v.a0 = a0; v.a = a; v.z = sin(a); v.x = cx + cos(a) * A[d]; v.y = cy + v.z * A[d] * k; v.r = (7 + Math.sqrt((ok(v.p.ev) ? Math.max(0, v.p.ev) : 0) / vmax) * 21) * u * g * (1 + v.z * kz * .16); v.r = Math.max(pt ? 4 : 5, v.r); }); }
        const ciel = col(o.sky, '#0a0e24'), soleil = col(o.sun, '#ffb52e'), S = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
        let defs = LG(id + 'n', 0, 0, 1, 1, [[0, mix(ciel, '#000008', .5)], [.5, ciel], [1, mix(ciel, '#10000c', .6)]]) + S.map(i => { const a = i / 16 * TAU, x = cos(a), y = sin(a); return RG(id + 'o' + i, .5 + x * .3, .5 + y * .3, .82, [[0, '#fff8e1', .62], [.3, '#fff6dc', 0], [.52, '#030416', .3], [1, '#02030f', .93]]); }).join('') + pal.map((c, i) => RG(id + 'h' + i, .5, .5, .5, [[.5, c, .36], [1, c, 0]])).join('')
            + RG(id + 'S', .5, .5, .5, [[0, '#fffdf0'], [.45, mix(soleil, '#fff6b0', .6)], [.8, soleil], [1, mix(soleil, '#e05000', .55)]]) + RG(id + 'G', .5, .5, .5, [[0, mix(soleil, '#ffffff', .3), .72], [.22, soleil, .4], [.5, mix(soleil, '#ff6010', .5), .12], [1, mix(soleil, '#ff5000', .6), 0]]) + RG(id + 'C', .5, .5, .5, [[0, '#fff3d8'], [.55, mix(soleil, '#ff9a60', .5)], [1, '#ff8a3c']]) + RG(id + 'l', .4, .38, .62, [[0, '#fffdf2'], [.6, '#c9cbdc'], [1, '#4a4d68']]);
        const NE = [[.17, .2, .33, '#3a1f7a'], [.36, .1, .26, '#1b3f8f'], [.84, .83, .36, '#5a1f5f'], [.69, .94, .28, '#143c70'], [.93, .2, .22, '#123a5c']]; if (on(o, 'nebula')) NE.forEach((n, i) => { defs += RG(id + 'N' + i, .5, .5, .5, [[0, n[3], .5], [.5, n[3], .18], [1, n[3], 0]]); });
        let svg = `<defs>${defs}</defs>` + pc('fond', i18n('L’espace'), rect(0, 0, W, H, `url(#${id}n)`));
        if (on(o, 'nebula')) svg += pc('nebuleuse', i18n('Les nébuleuses'), NE.map((n, i) => { const R = Math.min(n[2] * W, 9999), x = n[0] * W, y = n[1] * H; return elli(x, y, Math.min(R, x, W - x) || 1, Math.min(R, y, H - y) || 1, `url(#${id}N${i})`); }).join(''));
        if (on(o, 'stars')) { const q = rnd('etoiles'); let a = '', b = '', c = ''; for (let i = 0; i < (pt ? 160 : 330); i++) { const s = dot(1 + q() * (W - 2), 1 + q() * (H - 2)); if (i % 5) a += s; else if (i % 3) b += s; else c += s; } svg += pc('etoile', i18n('Les étoiles'), trait(a, '#dfe6ff', .9, {'stroke-opacity': .5}) + trait(b, '#ffffff', 1.5, {'stroke-opacity': .8}) + trait(c, '#ffe0b8', 2, {'stroke-opacity': .85})); }
        const NOMD = ['', 'Parents et enfants', 'Frères, sœurs, grands-parents, petits-enfants', 'Oncles, tantes, neveux, nièces', 'Cousins germains et grands-oncles'], oc = col(o.orbit, '#96b4ff');
        for (let d = 1; d <= dm; d++) { const a = A[d], e = (s, op) => trait(`M${r1(cx - a)} ${r1(cy)}A${r1(a)} ${r1(a * k)} 0 0 ${s} ${r1(cx + a)} ${r1(cy)}`, oc, pt ? 1 : 1.5, {'stroke-opacity': op}); svg += pc(`orbite:${d}`, i18n('Degré {n}', {n: d}) + (NOMD[d] ? ' : ' + i18n(NOMD[d]) : ''), tip(i18n('Degré {n}', {n: d})) + e(1, .22) + e(0, .5)); }
        const lune = on(o, 'moons'), ann = on(o, 'rings'), sk = ['lisse', 'bandes', 'crateres'].includes(o.skin) ? o.skin : '', mes = {age: '{n} ans', src: '{n} sources'}[o.mes] || '{n} événements';
        const mot = v => (!v.u && v.v === 1 ? i18n(v.p.f ? 'fille' : 'fils') : L17.kinTerm(v.u, v.v)[v.p.f]), qui = v => (estVivant(v.n) ? mot(v) : v.n);
        const planete = v => {
            const {x, y, r} = v, c = pal[v.co], X = cx - x, Y = cy - y, i = ((Math.round(Math.atan2(Y, X) / TAU * 16) % 16) + 16) % 16, q = rnd('peau ' + v.n), s0 = sk || (q() < .62 ? 'bandes' : 'crateres'), nk = lune ? Math.min(12, ok(v.p.k) ? Math.max(0, Math.round(v.p.k)) : kid.get(v.n) || 0) : 0;
            const an = f => { const e = (a, b) => `M${r1(-a)} 0A${r1(a)} ${r1(b)} 0 0 ${f ? 0 : 1} ${r1(a)} 0`; return `<g transform="rotate(-18)">${trait(e(r * 1.95, r * .55), mix(c, '#ffffff', .6), Math.max(1.4, r * .2), {'stroke-opacity': .9, 'stroke-linecap': ''})}${trait(e(r * 1.52, r * .42), mix(c, '#ffffff', .3), Math.max(1, r * .11), {'stroke-opacity': .55})}</g>`; };
            const lu = f => { let s = ''; for (let j = 0; j < nk; j++) { const a = j / nk * TAU + v.a * 3, z = sin(a); if ((z > 0) !== f) continue; s += circ(cos(a) * (r + 6 + 7 * u), z * (r + 6 + 7 * u) * Math.max(.3, k), Math.max(1.8, 3.9 * u), `url(#${id}l)`); } return s; };
            return pc(`planete:${v.n}`, qui(v), tip(`${estVivant(v.n) ? VIVANT() : v.n}, ${mot(v)}${ok(v.p.ev) ? ' · ' + i18n(mes, {n: fmt(v.p.ev, 0)}) : ''}${nk ? ' · ' + i18n('{n} enfants', {n: nk}) : ''}${v.p.ph ? ' · ' + i18n('une photo') : ''}`)
                + G(x, y, 1, circ(0, 0, r * 1.8, `url(#${id}h${v.co})`) + (ann && v.p.ph ? an(false) : '') + lu(false) + circ(0, 0, r, c) + (r > 5 ? peau(r, c, q, s0) : '') + circ(0, 0, r + .3, `url(#${id}o${i})`) + (v.z > .2 ? circ(0, 0, r + .3, '#02030f', {'fill-opacity': r2(v.z * kz * .28)}) : '') + lu(true) + (ann && v.p.ph ? an(true) : '')));
        };
        const ordre = V.slice().sort((a, b) => a.z * A[a.d] - b.z * A[b.d] || a.n.localeCompare(b.n)); svg += ordre.filter(v => v.z <= 0).map(planete).join('');
        /* le soleil, et le conjoint : une étoile double */
        const R1 = V.filter(v => v.d === 1).map(v => ((v.a0 % TAU) + TAU) % TAU).sort((a, b) => a - b), trou = R1.length ? R1.map((a, i) => [(i + 1 < R1.length ? R1[i + 1] : R1[0] + TAU) - a, a]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([e, a]) => a + e / 2)[0] : .55; // dans le plus grand vide entre les plus proches
        const moi = M.get(ce), cj = [...new Set([...moi.cj, ...rows.filter(r => r.cj.includes(ce)).map(r => r.n)])].slice(0, 5).map((n, i) => { const a = trou + i * TAU / 5 * 2 + T0 * TAU * 6 * tours, z = sin(a), D2 = Math.min(rs * 1.85, A[1] * .74); return {n, z, x: cx + cos(a) * D2, y: cy + z * D2 * Math.max(k, .5)}; });
        const comp = c => pc(`conjoint:${c.n}`, estVivant(c.n) ? i18n('Le conjoint') : c.n, tip(`${c.n}, ${i18n('conjoint ou conjointe')}`) + circ(c.x, c.y, rs * .8, `url(#${id}G)`) + circ(c.x, c.y, rs * .3, `url(#${id}C)`));
        svg += cj.filter(c => c.z <= 0).map(comp).join('');
        let ray = ''; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + sin(i * 7) * .12, l = rs * (1.55 + .45 * sin(i * 2.3 + T0 * TAU)) * 1.3; ray += `M${r1(cx + cos(a - .1) * rs * .9)} ${r1(cy + sin(a - .1) * rs * .9)}L${r1(cx + cos(a) * l)} ${r1(cy + sin(a) * l)}L${r1(cx + cos(a + .1) * rs * .9)} ${r1(cy + sin(a + .1) * rs * .9)}Z`; }
        const qs = rnd('taches'); let t1 = '', t2 = ''; for (let i = 0; i < 22; i++) { const a = qs() * TAU, l = Math.sqrt(qs()) * rs * .78, m = rs * (.06 + qs() * .15), e = `M${r1(cx + cos(a) * l - m)} ${r1(cy + sin(a) * l)}a${r1(m)} ${r1(m * .5)} 0 1 0 ${r1(m * 2)} 0a${r1(m)} ${r1(m * .5)} 0 1 0 ${r1(-m * 2)} 0Z`; if (i % 2) t1 += e; else t2 += e; }
        const encre = mix(soleil, '#3a1400', .78), nomC = estVivant(ce) ? i18n(str(o.centerText, 30) || 'La personne de départ') : str(o.centerText, 30) || ce, l0 = wrap(nomC, rs * 1.75, Math.max(9, rs * .36), 3), s0 = clamp(Math.min(rs * .36, ...l0.map(l => rs * 1.8 / (textW(l, 1) || 1))), 9, 40), dehors = l0.some(l => textW(l, s0) > rs * 2);
        svg += pc('soleil', nomC, tip(nomC) + circ(cx, cy, Math.min(rs * 5, cy, cx), `url(#${id}G)`) + path(ray, mix(soleil, '#fff2c0', .4), {'fill-opacity': .12}) + circ(cx, cy, rs, `url(#${id}S)`) + path(t1, '#ff7814', {'fill-opacity': .12}) + path(t2, '#ffffdc', {'fill-opacity': .16}) + pc('soleil:nom', i18n('Le nom au centre'), dehors ? TT(cx, cy + rs + s0, cut(nomC, W * .5, s0), {size: s0, weight: 800, fill: '#fff3d0', extra: halo(ciel, s0)}) : lines(cx, cy, l0, s0, {weight: 800, fill: encre})));
        svg += cj.filter(c => c.z > 0).map(comp).join('') + ordre.filter(v => v.z > 0).map(planete).join('');
        /* les noms, seulement là où il y a la place : les plus proches d'abord */
        const noms = ['tous', 'lien', 'aucun'].includes(o.names) ? o.names : ''; if (noms !== 'aucun') {
            const f = Math.max(9, fs * (pt ? .76 : .95)), Z = V.map(v => [v.x - v.r * .8, v.y - v.r * .8, v.r * 1.6, v.r * 1.6]); Z.push([cx - rs, cy - rs, rs * 2, rs * 2]); cj.forEach(c => Z.push([c.x - rs * .3, c.y - rs * .3, rs * .6, rs * .6])); let t = '';
            const pose = (n, nm, s, x, y, r, c, sur) => { const m = {size: f, weight: 700, fill: c, extra: halo(ciel, f)}; let e = etiq(Z, s, [[x, y + r + f, 'middle'], [x, y - r - f * .8, 'middle'], [x + r + 5, y, 'start'], [x - r - 5, y, 'end'], [x + r * .8, y + r + f * .4, 'start'], [x - r * .8, y + r + f * .4, 'end'], [x + r * .8, y - r - f * .3, 'start'], [x - r * .8, y - r - f * .3, 'end'], [x, y + r + f * 2.1, 'middle']], m, W, H); if (!e && sur) { const w = textW(s, f) * 1.04, X2 = clamp(x, w / 2 + 3, W - w / 2 - 3); Z.push([X2 - w / 2, y - f * .6, w, f * 1.2]); e = TT(X2, y, s, m); } if (e) t += pc(`nom:${n}`, nm, e); };
            const conj = () => cj.forEach(c => { if (!estVivant(c.n)) pose(c.n, c.n, noms === 'lien' ? i18n('conjoint ou conjointe') : noms ? c.n : c.n.split(' ')[0], c.x, c.y, rs * .3, '#ffd2a6'); });
            let dit = false; V.slice().sort((a, b) => a.d - b.d || b.r - a.r || a.n.localeCompare(b.n)).forEach(v => { if (v.d > 1 && !dit) { dit = true; conj(); } const L = estVivant(v.n), s = L || noms === 'lien' ? mot(v) : noms === 'tous' ? v.n : v.n.split(' ')[0] + (v.d < 2 ? ', ' + mot(v) : ''); pose(v.n, qui(v), s, v.x, v.y, v.r, mix(pal[v.co], '#ffffff', .72), v.d === 1); }); if (!dit) conj(); svg += t; }
        svg += pc('compte', i18n('Le compte'), TT(fs * .8, H - fs, i18n(V.length > 1 ? '{n} proches en orbite' : '{n} proche en orbite', {n: V.length}), {size: fs, weight: 700, anchor: 'start', fill: '#cfd8ff', extra: halo(ciel, fs)}));
        return {h: H, svg, legend: ['Côté père', 'Côté mère', 'Frères et sœurs, et leurs descendants', 'Descendants'].map((l, i) => ({label: i18n(l), color: pal[i], i})).filter(l => V.some(v => v.co === l.i)).map(({label, color: c}) => ({label, color: c})), desc: i18n('Système solaire : {name} au centre, {n} proches en orbite, jusqu’au degré {d} ; la taille d’une planète suit ses {what}.', {name: estVivant(ce) ? VIVANT() : ce, n: V.length, d: dm, what: i18n({age: 'années vécues', src: 'sources'}[o.mes] || 'événements')})};
    }
    async function solaireFrom(spec, key) {
        const B = await base(), o = spec.o || {}, c = key === 'who' ? quiEst(B, o.who) : rootOf(B), F = await faits(), S = new Set([c.id]);
        const asc = (id, k) => { const p = B.byId.get(id); if (!p || k > 6) return; S.add(id); asc(p.fa, k + 1); asc(p.mo, k + 1); }; asc(c.id, 0);
        for (const [id, up] of [...S].map(id => { let u = 0; const f = (x, k) => { const p = B.byId.get(x); if (!p || k > 6) return 99; if (x === id) return k; return Math.min(f(p.fa, k + 1), f(p.mo, k + 1)); }; u = f(c.id, 0); return [id, u]; })) { const down = (x, k) => { if (k + up > 6) return; (B.kids.get(x) || []).forEach(y => { S.add(y); down(y, k + 1); }); }; down(id, 0); if (S.size > 900) break; }
        const L = [c, ...[...S].filter(i => i !== c.id).map(i => B.byId.get(i))].filter(Boolean).slice(0, 900), cj = new Map(); B.couples.forEach(([a, b]) => { if (!S.has(a) && !S.has(b)) return; [[a, b], [b, a]].forEach(([x, y]) => { if (!cj.has(x)) cj.set(x, []); if (!cj.get(x).includes(y)) cj.get(x).push(y); }); });
        const cjC = (cj.get(c.id) || []).map(i => B.byId.get(i)).filter(p => p && !S.has(p.id)), N = nomsUniques(B, [...L, ...cjC]); const nev = new Map(); B.events.forEach(e => nev.set(e[0], (nev.get(e[0]) || 0) + 1));
        const mes = p => { if (B.isLiving(p)) return ''; const f = F.m.get(p.id); return String(o.mes === 'age' ? (ok(p.by) && ok(p.dy) && p.dy >= p.by ? p.dy - p.by : '') : o.mes === 'src' ? f?.src ?? '' : f?.ev ?? nev.get(p.id) ?? 0); };
        if (L.length < 2) throw new Error(i18n('Aucun parent ni enfant de cette personne dans ta base.'));
        return {...spec, rows: L.map(p => ({name: N.get(p.id), sex: p.g === 'f' ? 'f' : 'm', year: B.isLiving(p) || !ok(p.by) ? '' : String(p.by), fa: N.get(p.fa) || '', mo: N.get(p.mo) || '', spouse: p.id === c.id ? (cj.get(c.id) || []).map(i => N.get(i)).filter(Boolean).join(' ; ') : '', n: mes(p), kids: String((B.kids.get(p.id) || []).length || ''), photo: !B.isLiving(p) && F.m.get(p.id)?.ph ? '1' : ''})), o: {...o, center: N.get(c.id), title: B.isLiving(c) ? i18n('Le système solaire de la famille') : i18n('Le système solaire de {name}', {name: B.nameOf(c)})}};
    }

    /* ═════════ 🧬 L'hélice des ancêtres ═════════ */
    const GENS = ['', 'Les parents', 'Les grands-parents', 'Les arrière-grands-parents', 'La 4e génération', 'La 5e génération', 'La 6e génération'];
    function ethelice(spec, W, fs) {
        const o = spec.o || {}, id = idOf(spec, 'h'), pt = W < 560, S = new Map();
        rowsOf(spec, 'rows', 600).forEach(r => { const s = num(r.sosa), n = str(r.name, 60); if (Number.isInteger(s) && s >= 2 && s < 256 && n && !S.has(s)) S.set(s, {n, d: str(r.dates, 30)}); });
        if (!S.size) return empty(W, fs, 'l’hélice des ancêtres', 'écris au moins un parent (numéro 2 pour le père, 3 pour la mère).');
        const Gn = Math.round(optN(o, 'gens', 5, 2, 6)), N = 2 ** Gn - 1, av = optN(o, 'avance', 1, 0, 1), debout = o.sens === 'debout', plat = debout || o.sens === 'couchee', cA = col(o.c0, '#2f86ff'), cB = col(o.c1, '#ff4f86'), cF = col(o.bg, '#0a1030'), jour = clair(cF), encre = mix(cF, jour ? '#0a0a14' : '#ffffff', .82);
        const H = Math.round((debout ? W * (pt ? 2.1 : 1.3) : plat ? W * (pt ? .85 : .44) : W * (pt ? 1.2 : .72)) * optN(o, 'hauteur', 100, 60, 160) / 100), k = W / 1000 * (pt ? 1.35 : 1), R = plat ? Math.min((debout ? W : H) * .29, 190 * k) : Math.min(158 * k, H * .26);
        const P0 = debout ? [W / 2, H * .96] : plat ? [W * .04, H / 2] : [W * (pt ? .21 : .182), H * (pt ? .78 : .703)], P1 = debout ? [W / 2, H * .04] : plat ? [W * .96, H / 2] : [W * (pt ? .86 : .915), H * (pt ? .13 : .164)], L0 = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), ux = (P1[0] - P0[0]) / L0, uy = (P1[1] - P0[1]) / L0, vx = -uy, vy = ux;
        const dt = optN(o, 'tors', 33, 8, 60) * PI / 180, r0 = (optN(o, 'rot', 34, 0, 360) + av * 360) * PI / 180, fin = mi(.5, .17, (Gn - 2) / 4), kk = (1 / fin - 1) / (N - 1), brume = optN(o, 'mist', 62, 0, 95) / 100, gb = optN(o, 'size', 100, 50, 160) / 100, ep = optN(o, 'thick', 100, 40, 180) / 100;
        const sc = q => (plat ? clamp(L0 / N / (60 * k), .16, 1) : 1 / (1 + q * kk)), long = (q, s) => (plat ? (q + .5) / N * L0 : (1 - s) / (1 - fin) * L0);
        /** un point d'un brin : q = le couple (0 = les parents), ph = 0 pour les pères, π pour les mères */
        const pos = (q, ph) => { const s = sc(Math.max(-.6, q)), f = long(q, s), a = r0 + ph + q * dt, c = cos(a), n = sin(a), e = plat ? .16 : .42, rr = plat ? R : R * s; return {x: P0[0] + ux * f + (vx * c + ux * e * n) * rr, y: P0[1] + uy * f + (vy * c + uy * e * n) * rr, s, z: (plat ? 0 : q * .5) - n * 1.05, n}; };
        const loin = s => (plat ? 0 : clamp((1 - s) * brume, 0, 1)), teinte = (c, p, d = .34) => mix(mix(c, cF, loin(p.s)), '#02030f', p.n < 0 ? -p.n * d : 0), E = [], add = (z, s) => { if (s) E.push([z, E.length, s]); }, bille = c => [[0, '#ffffff'], [.18, mix(c, '#ffffff', .55)], [.5, c], [.86, mix(c, '#03051a', .62)], [1, mix(c, '#03051a', .4)]], qui = s => { const p = S.get(s); return !p ? i18n('Un ancêtre à trouver') : estVivant(p.n) ? L17.kinTerm(Math.floor(Math.log2(s)), 0)[s % 2] : p.n; };
        [[0, cA, 'brinpere', 'Le brin des pères'], [PI, cB, 'brinmere', 'Le brin des mères']].forEach(([ph, c, role, nom], m) => { for (let i = 0; i < N; i++) { const a = i ? i - .52 : -.8, b = i < N - 1 ? i + .52 : i + .5, L = []; for (let j = 0; j <= 7; j++) L.push(pos(mi(a, b, j / 7), ph)); const p = pos(i, ph), e = p.s * k * ep, cc = teinte(c, p), t = (w, c2, d) => trait(pts(L.map(v => [v.x - d * e, v.y - d * e])), c2, w * e, {cap: 'butt'});
            add(p.z + .05, pc(`${role}:${2 * (i + 1) + m}`, `${i18n(nom)} (${qui(2 * (i + 1) + m)})`, t(20, mix(cc, '#02030f', .45), 0) + t(14.5, cc, 1.2) + t(8, mix(cc, '#ffffff', .22), 2.6) + t(3.4, mix(cc, '#ffffff', .72), 4))); } });
        let complets = 0; const or = col(o.ring, '#ffc93c');
        for (let i = 0; i < N; i++) {
            const a = pos(i, 0), b = pos(i, PI), fa = 2 * (i + 1), A = S.has(fa), M = S.has(fa + 1), s = a.s, e = s * k * ep, r = 30 * k * gb * s, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = plat ? 0 : i * .5, t = Math.min(.9, r * 1.6 / (Math.hypot(b.x - a.x, b.y - a.y) || 1)); if (A && M) complets++;
            const moitie = (p, c, su) => { const X = mi(p.x, x, t), Y = mi(p.y, y, t), cc = teinte(c, p, .17), l = (w, c2, d) => trait(seg(X - d * e, Y - d * e, x - d * e, y - d * e), c2, w * e, {cap: 'butt'}); return su ? l(13, mix(cc, '#02030f', .45), 0) + l(9, mix(cc, '#ffffff', .18), 1) + l(3, mix(cc, '#ffffff', .7), 2.6) : trait(seg(X, Y, x, y), mix(cc, jour ? '#000000' : '#ffffff', .3), Math.max(.9, 3 * e), {'stroke-opacity': .6, 'stroke-dasharray': `${r1(Math.max(1.5, 8 * e))} ${r1(Math.max(2.5, 11 * e))}`}); };
            add(z, pc(`barreau:${i + 1}`, A && M ? `${qui(fa)} ＋ ${qui(fa + 1)}` : i18n('Un barreau cassé : il manque quelqu’un'), tip(A && M ? `${qui(fa)} ＋ ${qui(fa + 1)}` : i18n('Un barreau cassé : il manque quelqu’un')) + moitie(a, cA, A) + moitie(b, cB, M)));
            if (A && M && on(o, 'rings')) { const c = mix(or, cF, loin(s)); add(z - .03, pc(`alliance:${i + 1}`, i18n('L’alliance de {a} et {b}', {a: qui(fa), b: qui(fa + 1)}), G(x, y, 1, elli(0, 0, 7 * s * k, 15 * s * k, 'none', {stroke: mix(c, '#3a1c00', .6), 'stroke-width': 8 * s * k}) + elli(0, 0, 7 * s * k, 15 * s * k, 'none', {stroke: c, 'stroke-width': 5 * s * k}) + trait(`M${r1(-6 * s * k)} ${r1(7 * s * k)}A${r1(7 * s * k)} ${r1(15 * s * k)} 0 0 1 ${r1(-1 * s * k)} ${r1(-14.8 * s * k)}`, '#fffadc', 1.8 * s * k, {'stroke-opacity': .85}), Math.atan2(b.y - a.y, b.x - a.x) * 180 / PI))); }
            [[a, A, fa, cA, 'a', 'pere'], [b, M, fa + 1, cB, 'b', 'mere']].forEach(([p, su, n, c, g, role]) => add(p.z - .06, su ? pc(`${role}:${n}`, qui(n), tip(estVivant(S.get(n).n) ? VIVANT() : [S.get(n).n, S.get(n).d].filter(Boolean).join(', ')) + circ(p.x, p.y, r, `url(#${id}${g})`) + (loin(s) > .02 ? circ(p.x, p.y, r + .4, cF, {'fill-opacity': r2(loin(s))}) : '') + (p.n < -.05 ? circ(p.x, p.y, r + .4, '#02030f', {'fill-opacity': r2(-p.n * .34)}) : '') + (r > 5 ? elli(p.x - r * .3, p.y - r * .43, r * .19, r * .12, '#ffffff', {'fill-opacity': r2(.85 * (1 - loin(s)))}) : ''))
                : pc(`manque:${n}`, i18n(n % 2 ? 'Une mère à trouver' : 'Un père à trouver'), tip(i18n(n % 2 ? 'Une mère à trouver' : 'Un père à trouver')) + circ(p.x, p.y, r * .85, cF, {'fill-opacity': .35, stroke: mix(teinte(c, p), jour ? '#000000' : '#ffffff', .35), 'stroke-width': Math.max(.8, 2.6 * s * k), 'stroke-opacity': .8, 'stroke-dasharray': `${r1(Math.max(1.5, 6 * s * k))} ${r1(Math.max(1.5, 6 * s * k))}`}))));
        }
        E.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
        const big = Math.max(W, H), lu = jour ? .3 : .55;
        let svg = `<defs>${RG(id + 'a', .37, .32, .7, bille(cA))}${RG(id + 'b', .37, .32, .7, bille(cB))}${RG(id + '1', P1[0], P1[1], big * .62, [[0, mix(cF, jour ? '#ffffff' : '#7fa8ff', .5), lu], [1, cF, 0]], USER)}${RG(id + '2', P0[0] * .6, H * .9, big * .52, [[0, mix(cF, '#ff8fc0', .3), .4], [1, cF, 0]], USER)}${[cA, cB].map((c, i) => RG(id + 'u' + i, .5, .5, .5, [[0, c, .05], [.82, c, .1], [1, c, 0]])).join('')}</defs>`;
        svg += pc('fond', i18n('Le fond'), rect(0, 0, W, H, cF) + rect(0, 0, W, H, `url(#${id}1)`) + rect(0, 0, W, H, `url(#${id}2)`));
        if (on(o, 'glow')) { const q = rnd('lueurs'); let s = ''; for (let i = 0; i < 30; i++) { const r = Math.min(W, H) * (.012 + q() * .06); s += circ(r + q() * (W - 2 * r), r + q() * (H - 2 * r), r, `url(#${id}u${i % 2})`); } svg += pc('lueur', i18n('Les lueurs'), s); }
        svg += E.map(e => e[2]).join('');
        /* les noms : à côté de leur bille, sans se marcher dessus */
        const noms = ['tous', 'aucun'].includes(o.names) ? o.names : '', f = Math.max(9, fs * (pt ? .8 : 1)), Z = []; let t = '';
        for (let i = 0; i < Math.min(N, noms === 'tous' ? N : 15); i++) [0, PI].forEach(ph => { const p = pos(i, ph), r = 26 * k * gb * p.s; Z.push([p.x - r, p.y - r, r * 2, r * 2]); });
        const cpt = i18n('{c} couples complets sur {n}', {c: complets, n: N}), note = i18n('C’est ton arbre, pas une analyse ADN'); Z.push([W - Math.max(textW(cpt, f), textW(note, f * .85)) - fs, H - f * 3.1, Math.max(textW(cpt, f), textW(note, f * .85)) + fs, f * 3.1]);
        if (on(o, 'genlab')) for (let g = 2; g <= Gn; g++) { const q = (2 ** (g - 1) + 2 ** g - 3) / 2, s = sc(q), l = long(q, s), rr = (plat ? R : R * s) + 34 * k, x = P0[0] + ux * l - vx * rr, y = P0[1] + uy * l - vy * rr, a = plat && !debout ? 'middle' : 'end', e = etiq(Z, i18n(GENS[g]), [[x, y, a], [x, y - f * 1.2, a], [x - 20 * k, y - f * 2.4, a], [x, y + f * 1.2, a]], {size: f * .95, italic: true, fill: encre, extra: halo(cF, f * .95)}, W, H); if (e) t += pc(`generation:${g}`, i18n(GENS[g]), e); }
        if (noms !== 'aucun') for (let i = 0; i < Math.min(N, noms === 'tous' ? N : 7); i++) [[0, 2 * (i + 1), cA], [PI, 2 * (i + 1) + 1, cB]].forEach(([ph, n, c]) => { const p = S.get(n); if (!p) return; const v = pos(i, ph), r = 30 * k * gb * v.s, bas = cos(r0 + ph + i * dt) > 0, viv = estVivant(p.n), s0 = viv ? qui(n) : i < (pt ? 1 : 3) || noms === 'tous' ? p.n : p.n.split(' ')[0], s = s0 + (on(o, 'dates', false) && p.d && !viv ? ` (${p.d})` : ''), dB = v.y + r + f * .8, dH = v.y - r - f * .7;
            const e = etiq(Z, s, [...(bas ? [[v.x + r * .5, dB, 'start'], [v.x + r + 6, v.y, 'start'], [v.x, dB, 'middle']] : [[v.x - r * .3, dH, 'end'], [v.x - r - 6, v.y, 'end'], [v.x, dH, 'middle'], [v.x - r * .5, dH, 'start']]), [v.x, dB, 'middle'], [v.x, dH, 'middle'], [v.x + r + 6, v.y, 'start'], [v.x - r - 6, v.y, 'end']], {size: f, weight: 700, fill: mix(c, jour ? '#000000' : '#ffffff', jour ? .45 : .76), extra: halo(cF, f)}, W, H); if (e) t += pc(`nom:${n}`, qui(n), e); });
        svg += t + pc('compte', i18n('Le compte'), pc('compte:nombre', i18n('Le nombre de couples'), TT(W - fs * .8, H - f * 2.2, cpt, {size: f, weight: 700, anchor: 'end', fill: encre, extra: halo(cF, f)})) + pc('compte:note', i18n('La note'), TT(W - fs * .8, H - f * .9, note, {size: f * .85, italic: true, anchor: 'end', fill: encre, extra: halo(cF, f)})));
        return {h: H, svg, legend: [{label: i18n('Les pères'), color: cA}, {label: i18n('Les mères'), color: cB}], desc: i18n('Hélice : {n} couples d’ancêtres possibles sur {g} générations, {c} complets, {m} barreaux cassés. Ce n’est pas une analyse ADN.', {n: N, g: Gn, c: complets, m: N - complets})};
    }
    async function heliceFrom(spec, key) {
        const B = await base(), o = spec.o || {}, r = key === 'who' ? quiEst(B, o.who) : rootOf(B), c = key === 'fa' ? B.byId.get(r.fa) : key === 'mo' ? B.byId.get(r.mo) : r; if (!c) throw manque('Ce parent n’est pas dans ta base.');
        const rows = []; sosaOf(B, c, 7).forEach((p, s) => { if (s > 1) rows.push({sosa: String(s), name: B.nameOf(p), dates: B.isLiving(p) ? '' : `${ok(p.by) ? p.by : ''}–${ok(p.dy) ? p.dy : ''}`.replace(/^–$/, '')}); });
        if (!rows.length) throw manque('Aucun ancêtre trouvé.');
        return {...spec, rows: rows.sort((a, b) => a.sosa - b.sosa), o: {...o, title: B.isLiving(c) ? i18n('L’hélice de mes ancêtres') : i18n('L’hélice des ancêtres de {name}', {name: B.nameOf(c)})}};
    }

    D.fill('etonnants-e', {
        etfeu: {render: etfeu, from: feuFrom},
        etsolaire: {render: etsolaire, from: solaireFrom},
        ethelice: {render: ethelice, from: heliceFrom}
    });
})();
