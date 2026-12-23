/* LCNDA — 🧶 Diagrammes étonnants, lot d « Du papier et du fil » : les dessins (chargé à la demande, groupe « etonnants-d » de LCNDA_LAZY).
 * Les noms, réglages et exemples : heritage-diagram-etonnants-d-def.js. Tout est dessiné en SVG, en morceaux nommés (ext.diagramTard.pc) :
 * « 🎨 Refaire le dessin » peut déplacer, recolorer, cacher ou remplacer chacun. Même diagramme → même dessin, à l'octet près (hasard = H.rnd(graine)).
 * Sommaire : outils · les fonds · 🪢 les cordes à nœuds · 🧣 l'écharpe · 🪡 la frise brodée · 🧾 le portrait en noms · « Partir des données ».
 * Essai : tests/test-diagrammes-etonnants-d.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = ext.diagramRender, TD = ext.diagramTard, H = ext.diagramLot17?.H; if (!R?.KINDS || !TD || !H || !ext.diagramEtonnantsD || ext.diagramEtonnantsD.drawn) return;
    const {i18n, esc, num, color, clamp, r1, r2, fmt, textW, cut, T, tip, rowsOf, str, mix, rnd, contrast} = H, {pc, keyOf, idOf} = TD, LOT = 'etonnants-d';
    const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, ease = t => (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
    const NS = [], n = v => { const k = Math.round(v * 10); return k >= 0 && k < 24000 ? (NS[k] ??= String(k / 10)) : Number.isFinite(k) ? String(k / 10) : '0'; }; // une position : un chiffre après la virgule suffit (les écritures sont gardées : c'est là que passe le temps)
    const empty = (W, fs, what, fill) => { const msg = i18n('Pas encore assez de données pour {what} : {fill}', {what: i18n(what), fill: i18n(fill)}), l = H.wrap(msg, W - 20, fs, 5); return {h: 40 + l.length * fs * 1.2, svg: H.lines(W / 2, 20 + l.length * fs * .6, l, fs, {fill: '#888888'}), legend: [], desc: msg}; };
    const opt = (o, k, d) => (o[k] === undefined || o[k] === '' ? d : o[k]), on = (o, k, d = true) => (o[k] === undefined ? d : !!o[k]);
    const col = (o, k, d) => color(o[k], d);
    const avanceOf = o => (Number.isFinite(num(o.avance)) ? clamp(num(o.avance), 0, 1) : 1);
    /** des clés uniques : deux personnes du même nom → l'année en plus, puis une lettre */
    const uniq = () => { const seen = new Map(); return (k, more) => { let key = keyOf(k); if (seen.has(key) && more) key = keyOf(`${k}-${more}`); const c = seen.get(key) || 0; seen.set(key, c + 1); return c ? `${key}-${'bcdefghijklmnopqrstuvwxyz'[c - 1] || c}` : key; }; };
    const Pth = (d, stroke, w, more = '') => (d ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${r1(w)}"${more}/>` : '');
    const RND = ' stroke-linecap="round" stroke-linejoin="round"';
    /** une ligne souple qui passe par des points (courbes par les milieux) */
    function souple(P, ox = 0, oy = 0) {
        if (P.length < 2) return ''; let d = `M${n(P[0][0] + ox)} ${n(P[0][1] + oy)}`; if (P.length === 2) return d + `L${n(P[1][0] + ox)} ${n(P[1][1] + oy)}`;
        for (let i = 1; i < P.length - 1; i++) { const last = i === P.length - 2, x = last ? P[i + 1][0] : (P[i][0] + P[i + 1][0]) / 2, y = last ? P[i + 1][1] : (P[i][1] + P[i + 1][1]) / 2; d += `Q${n(P[i][0] + ox)} ${n(P[i][1] + oy)} ${n(x + ox)} ${n(y + oy)}`; }
        return d;
    }
    /** un point sur k d'une ligne serrée */
    const clair = (P, k) => P.filter((p, i) => i % k === 0 || i === P.length - 1);

    /* ═════════ Les fonds : une toile, du bois, de la pierre, un mur, de la neige (rect, dégradés et quelques traits) ═════════ */
    const lumiere = (id, W, H, a = .5, b = .4, c1 = '#fffcf0', c2 = '#462d0f') => [`<radialGradient id="${id}" cx="0.3" cy="0.24" r="0.95"><stop offset="0" stop-color="${c1}" stop-opacity="${a}"/><stop offset="0.55" stop-color="${c1}" stop-opacity="0"/><stop offset="0.6" stop-color="${c2}" stop-opacity="0"/><stop offset="1" stop-color="${c2}" stop-opacity="${b}"/></radialGradient>`, `<rect width="${n(W)}" height="${n(H)}" fill="url(#${id})"/>`];
    function toile(W, H, c, pas = 5) { // des fils qui passent dessus, dessous
        const h = (y0, dy) => { let d = ''; for (let y = y0; y < H; y += dy) d += `M0 ${n(y)}h${n(W)}`; return d; }, v = (x0, dx) => { let d = ''; for (let x = x0; x < W; x += dx) d += `M${n(x)} 0v${n(H)}`; return d; }, D = `stroke-dasharray="${n(pas)} ${n(pas)}"`;
        return `<rect width="${n(W)}" height="${n(H)}" fill="${c}"/>` + Pth(h(pas / 2, pas * 2), mix(c, '#ffffff', .34), pas * .7, ' ' + D) + Pth(h(pas * 1.5, pas * 2), mix(c, '#ffffff', .22), pas * .7, ` ${D} stroke-dashoffset="${n(pas)}"`)
            + Pth(v(pas / 2, pas * 2), mix(c, '#000000', .10), pas * .6, ` ${D} stroke-dashoffset="${n(pas)}"`) + Pth(v(pas * 1.5, pas * 2), mix(c, '#000000', .14), pas * .6, ' ' + D);
    }
    function planches(W, H, c, nb = 5, debout = true, seed = 21) {
        const r = rnd('bois' + seed), Q = debout ? H : W, p = (debout ? W : H) / nb; let s = '';
        const pt = (a, b) => (debout ? `${n(b)} ${n(a)}` : `${n(a)} ${n(b)}`), box = (a, b, w, h) => (debout ? `x="${n(b)}" y="${n(a)}" width="${n(h)}" height="${n(w)}"` : `x="${n(a)}" y="${n(b)}" width="${n(w)}" height="${n(h)}"`);
        let dark = '', soft = '', light = '';
        for (let i = 0; i < nb; i++) { s += `<rect ${box(0, i * p, Q, p + .6)} fill="${mix(c, r() < .5 ? '#000000' : '#ffffff', r() * .1)}"/>`;
            for (let k = 0; k < 13; k++) { const y = i * p + p * (.06 + .88 * (k + r() * .8) / 13), a = p * (.012 + r() * .04), f = 90 + r() * 210, h = r() * 6, nn = Math.max(3, Math.round(Q / 90)); const P = []; for (let j = 0; j <= nn; j++) { const x = Q * j / nn; P.push([x, clamp(y + Math.sin(x / f + h) * a, i * p + 1, i * p + p - 1)]); }
                const d = P.map((q, j) => (j ? (j % 2 ? 'Q' : ' ') : 'M') + pt(q[0], q[1])).join('') + (nn % 2 ? ' ' + pt(P[nn][0], P[nn][1]) : ''); if (r() < .4) dark += d; else if (r() < .6) soft += d; else light += d; } }
        s += Pth(dark, '#281200', 1.3, ' stroke-opacity=".17"') + Pth(soft, '#281200', 2.4, ' stroke-opacity=".08"') + Pth(light, '#fff0d7', 1.5, ' stroke-opacity=".16"');
        for (let i = 1; i < nb; i++) s += `<rect ${box(0, i * p - 1.5, Q, 3)} fill="#140800" fill-opacity=".42"/><rect ${box(0, i * p + 1.5, Q, 1.5)} fill="#fff0dc" fill-opacity=".18"/>`;
        return s;
    }
    function pierres(W, H, c, seed = 4) {
        const r = rnd('pierre' + seed), rh = clamp(H / 9, 46, 86); let s = `<rect width="${n(W)}" height="${n(H)}" fill="${mix(c, '#000000', .34)}"/>`;
        for (let y = -8, l = 0; y < H; y += rh, l++) for (let x = -40 * (l % 2) - 10; x < W;) { const w = rh * (1.1 + r() * 1.5), k = () => (r() - .5) * 7, a = [x + 3 + k(), y + 3 + k()], b = [x + w - 3 + k(), y + 3 + k()], d = [x + w - 3 + k(), y + rh - 3 + k()], e = [x + 3 + k(), y + rh - 3 + k()], P = [a, b, d, e], cc = mix(c, r() < .5 ? '#ffffff' : '#5b4a35', r() * .24);
            const q = 9, path = P.map((p, i) => { const z = P[(i + 3) % 4], t = P[(i + 1) % 4], u = (s2, e2) => { const L = Math.hypot(e2[0] - s2[0], e2[1] - s2[1]) || 1; return [s2[0] + (e2[0] - s2[0]) / L * q, s2[1] + (e2[1] - s2[1]) / L * q]; }, A = u(p, z), B = u(p, t); return `${i ? 'L' : 'M'}${n(A[0])} ${n(A[1])}Q${n(p[0])} ${n(p[1])} ${n(B[0])} ${n(B[1])}`; }).join('') + 'Z';
            s += `<path d="${path}" fill="${cc}"/><path d="M${n(e[0] + q)} ${n(e[1] - 3)}L${n(d[0] - q)} ${n(d[1] - 3)}" stroke="#000000" stroke-opacity=".16" stroke-width="4" stroke-linecap="round"/><path d="M${n(a[0] + q)} ${n(a[1] + 3)}L${n(b[0] - q)} ${n(b[1] + 3)}" stroke="#ffffff" stroke-opacity=".3" stroke-width="3" stroke-linecap="round"/>`; x += w; }
        return s;
    }
    function enduit(W, H, c, seed = 8) { const r = rnd('mur' + seed); let s = `<rect width="${n(W)}" height="${n(H)}" fill="${c}"/>`; for (let i = 0; i < 26; i++) s += `<ellipse cx="${n(r() * W)}" cy="${n(r() * H)}" rx="${n(W * (.05 + r() * .16))}" ry="${n(H * (.02 + r() * .06))}" fill="${r() < .5 ? '#ffffff' : '#8c7f6a'}" fill-opacity="${r2(.02 + r() * .025)}"/>`; return s; }
    function neige(W, H, seed = 3) { const r = rnd('neige' + seed); let s = `<rect width="${n(W)}" height="${n(H)}" fill="#eaf1f8"/>`, a = '', b = ''; for (let i = 0; i < 9; i++) { const y = H * (i + .4) / 9, k = r() * 40; s += `<path d="M0 ${n(y)}Q${n(W * .25)} ${n(y - 18 - k)} ${n(W * .5)} ${n(y + 6)}T${n(W)} ${n(y - 4)}V${n(y + H / 7)}H0Z" fill="${i % 2 ? '#ffffff' : '#d3e2f1'}" fill-opacity=".34"/>`; } for (let i = 0; i < 150; i++) { const d = `M${n(r() * W)} ${n(r() * H)}h.1`; if (i % 2) a += d; else b += d; } return s + Pth(a, '#ffffff', 3.4, RND) + Pth(b, '#ffffff', 2, RND); }
    /** le fond demandé, en un morceau : {defs, svg} */
    function fondDe(kind, W, H, id) {
        const L = kind === 'mur' ? lumiere(id + 'l', W, H, .7, .22, '#ffffff', '#3a3226') : kind === 'neige' ? lumiere(id + 'l', W, H, .5, .28, '#ffffff', '#2a4a72') : kind === 'bois' ? lumiere(id + 'l', W, H, .3, .5, '#fff4dc', '#0f0500') : lumiere(id + 'l', W, H, .5, .4);
        const S = kind === 'pierre' ? pierres(W, H, '#c4b8a2') : kind === 'bois' ? planches(W, H, '#cda678', clamp(Math.round(W / 175), 3, 7)) : kind === 'mur' ? enduit(W, H, '#f3efe7') : kind === 'neige' ? neige(W, H) : toile(W, H, '#e9dcc3', clamp(W / 190, 3.2, 5));
        return {defs: L[0] + `<clipPath id="${id}f"><rect width="${n(W)}" height="${n(H)}"/></clipPath>`, svg: pc('fond', i18n('Le fond'), `<g clip-path="url(#${id}f)">${S}</g>` + L[1])};
    }
    /** un nombre et son mot : une année, 12 années */
    const pl = (v, one, many) => (v === 1 ? i18n(one) : i18n(many, {n: fmt(v, 0)}));
    const wrapDefs = d => (d ? `<defs>${d}</defs>` : '');

    /* ═════════ 🪢 Les cordes à nœuds ═════════ */
    const normAt = (P, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    /** une corde torsadée le long d'une ligne serrée : l'ombre, l'âme sombre, les tours de brin clairs et foncés, l'éclat, le bord sombre et la lumière */
    function torsade(P, w, c, c2 = '', sh = true, fin = true) {
        if (P.length < 2) return ''; const Q = clair(P, 4), D = souple(Q); let a = '', b = '', e = '', acc = 0, k = 0; const pas = w * .56, h = w * .36;
        for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-6; acc += d;
            while (acc >= pas) { acc -= pas; const t = 1 - acc / d, x = lerp(p[0], q[0], t), y = lerp(p[1], q[1], t), [tx, ty] = normAt(P, i); const s = `M${n(x + ty * h - tx * h * .75)} ${n(y - tx * h - ty * h * .75)}l${n(-2 * ty * h + 1.5 * tx * h)} ${n(2 * tx * h + 1.5 * ty * h)}`; if (k++ % 2) a += s; else b += s; if (fin) e += `M${n(x + ty * h * .5 - tx * h * .55)} ${n(y - tx * h * .5 - ty * h * .55)}l${n(-ty * h * .4 + tx * h * .65)} ${n(tx * h * .4 + ty * h * .65)}`; } }
        const u = w / 16;
        return (sh ? Pth(souple(Q, 11 * u, 13 * u), '#321e0a', w * 1.5, ` stroke-opacity=".1"${RND}`) + Pth(souple(Q, 8 * u, 9.5 * u), '#321e0a', w * 1.2, ` stroke-opacity=".17"${RND}`) : '')
            + Pth(D, mix(c, '#000000', .55), w, RND) + Pth(a, mix(c2 || c, '#ffffff', .16), w * .4, RND) + Pth(b, mix(c, '#000000', .1), w * .4, RND) + Pth(e, '#ffffff', w * .09, ` stroke-opacity=".24"${RND}`)
            + Pth(souple(Q, w * .34, w * .12), '#000000', w * .26, ` stroke-opacity=".2"${RND}`) + Pth(souple(Q, -w * .26, -w * .08), '#ffffff', w * .18, ` stroke-opacity=".2"${RND}`);
    }
    /** le bout d'une courbe (quadratique) qui reste dans l'ovale du nœud */
    const dansOvale = (a, c, b, rx, ry) => { const at = t => [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]], ok = p => (p[0] / rx) ** 2 + (p[1] / ry) ** 2 <= 1; let t0 = -1, t1 = -1; for (let i = 0; i <= 40; i++) if (ok(at(i / 40))) { if (t0 < 0) t0 = i / 40; t1 = i / 40; } if (t0 < 0 || t1 - t0 < .05) return null; const A = at(t0), B = at(t1), m = at((t0 + t1) / 2); return [A, [2 * m[0] - (A[0] + B[0]) / 2, 2 * m[1] - (A[1] + B[1]) / 2], B]; };
    /** le dessin d'un nœud de rayon r, centré en 0 ; tours : 3 (simple), 5 (long) */
    function corpsNoeud(r, c, tours = 3, detail = true) {
        const ry = tours > 3 ? 1.12 * (tours / 3) * .92 : 1.12, half = (tours - 1) / 2, sets = [[.62, mix(c, '#000000', .42), 0], [.46, mix(c, '#ffffff', .1), 0], [.13, mix(c, '#ffffff', .55), -.1]]; let s = `<ellipse rx="${n(r * 1.18)}" ry="${n(r * ry)}" fill="${mix(c, '#000000', .6)}"/>`;
        sets.forEach(([w, cc, dy], q) => { if (q === 2 && !detail) return; let d = ''; for (let j = -half; j <= half; j++) { const y = j * .66 + dy, g = dansOvale([-1.2, y + .42], [0, y + .12], [1.2, y - .42], 1.12 - w * .42, ry - w * .42); if (g) d += `M${r2(g[0][0] * r)} ${r2(g[0][1] * r)}Q${r2(g[1][0] * r)} ${r2(g[1][1] * r)} ${r2(g[2][0] * r)} ${r2(g[2][1] * r)}`; } s += Pth(d, cc, r * w, RND); });
        const k = ry / 1.12, D = `M${r2(-r * .55)} ${r2(-r * .78 * k)}Q${r2(r * .25)} ${r2(-r * .2)} ${r2(r * .5)} ${r2(r * .78 * k)}`;
        return s + Pth(D, mix(c, '#000000', .55), r * .6, RND) + Pth(D, mix(c, '#ffffff', .05), r * .42, RND) + (detail ? Pth(D, mix(c, '#ffffff', .5), r * .11, RND) : '');
    }
    const FRANGE = (x, y, a, w, c, seed) => { const r = rnd('frange' + seed), u = w / 16; let A = '', B = ''; for (let i = 0; i < 9; i++) { const o = (i - 4) * w * .1, d = `M${n(o)} ${n(-2 * u)}Q${n(o * 1.5)} ${n(12 * u)} ${n(o * 2.6 + (r() - .5) * 7 * u)} ${n((20 + r() * 12) * u)}`; if (i % 2) A += d; else B += d; } return `<g transform="translate(${n(x)} ${n(y)})${Math.abs(a) > .01 ? ` rotate(${r1(a * 360 / TAU)})` : ''}">${Pth(A, mix(c, '#000000', .16), 2.2 * u, RND)}${Pth(B, mix(c, '#ffffff', .2), 2.2 * u, RND)}</g>`; };
    /** « 5+4 » → [5, 4] */
    const partsOf = v => { const p = String(v ?? '').split(/[+/&]/).map(x => num(x)).filter(x => Number.isFinite(x) && x >= 0).map(x => Math.min(60, Math.round(x))); return p.length ? p.slice(0, 5) : [NaN]; };
    const QUOI = {'': ['Un nœud = un enfant', 'Un nœud = {n} enfants'], dix: ['Un nœud = dix ans de vie', 'Un nœud = {n} fois dix ans'], demenagement: ['Un nœud = un déménagement', 'Un nœud = {n} déménagements'], acte: ['Un nœud = un acte trouvé', 'Un nœud = {n} actes trouvés']};
    const PLUS = ['#7b5a8c', '#8a5a36', '#3f7f78', '#a8556f', '#6b7480', '#b98a5e'];
    function cordes(spec, W, fs) {
        const o = spec.o || {}, mode = QUOI[o.noeud] ? o.noeud || '' : '', id = idOf(spec, 'c'), k0 = fs / 12;
        const all = rowsOf(spec, 'rows', 400).map((r, i) => { const age = num(r.age), y = H.yearOf(r.year); return {i, name: str(r.name, 40), b: str(r.branch, 40), parts: partsOf(r.kids), age: Number.isFinite(age) && age >= 0 && age < 130 ? age : NaN, y, s: /^[hm]/i.test(str(r.sex, 9)) ? 'h' : /^f/i.test(str(r.sex, 9)) ? 'f' : '', moves: num(r.moves), acts: num(r.acts)}; }).filter(r => r.name);
        if (!all.length) return empty(W, fs, 'les cordes à nœuds', 'un prénom, une branche, un nombre d’enfants et un âge par ligne');
        const cnt = r => (mode === 'dix' ? (Number.isFinite(r.age) ? Math.floor(r.age / 10) : NaN) : mode === 'demenagement' ? r.moves : mode === 'acte' ? r.acts : r.parts[0]);
        const known = all.filter(r => Number.isFinite(cnt(r))); if (!known.length) return empty(W, fs, 'les cordes à nœuds', mode === 'dix' ? 'un âge au décès par personne' : mode === 'demenagement' ? 'un nombre de déménagements par personne' : mode === 'acte' ? 'un nombre d’actes par personne' : 'un nombre d’enfants par personne');
        // les couleurs : par branche, par siècle ou par sexe
        const grp = r => (o.couleurs === 'siecle' ? (r.y === null ? '—' : `${Math.floor(r.y / 100) * 100}–${Math.floor(r.y / 100) * 100 + 99}`) : o.couleurs === 'sexe' ? (r.s === 'h' ? i18n('Hommes') : r.s === 'f' ? i18n('Femmes') : i18n('Non précisé')) : (r.b || '—'));
        let G = [...new Set(all.map(grp))]; if (o.couleurs === 'siecle') G.sort(); const C4 = [col(o, 'c1', '#b5432f'), col(o, 'c2', '#2f6f8f'), col(o, 'c3', '#c8922e'), col(o, 'c4', '#5d7a3c'), ...PLUS], cOf = g => (g === '—' ? '#8d8577' : C4[G.indexOf(g) % C4.length]);
        const L = all.slice(); if (o.tri === 'branche') L.sort((a, b) => G.indexOf(grp(a)) - G.indexOf(grp(b)) || a.i - b.i); else if (o.tri === 'age') L.sort((a, b) => (b.age || 0) - (a.age || 0) || a.i - b.i); else if (o.tri === 'annee') L.sort((a, b) => (a.y ?? 9999) - (b.y ?? 9999) || a.i - b.i);
        const more = L.length - 40; if (more > 0) L.length = 40;
        const secondOn = mode === '' && on(o, 'second'), maxN = Math.max(1, ...L.map(r => cnt(r) || 0), ...(mode === '' ? L.flatMap(r => r.parts.filter(Number.isFinite)) : [])), par = maxN > 24 ? Math.ceil(maxN / 24) : 1;
        const av = avanceOf(o), bal = o.mouv === 'balance' ? av : 1, grow = o.mouv === 'balance' ? 1 : av, lg = on(o, 'longueur'), sh = on(o, 'ombre'), rond = o.forme === 'cercle', where = ['etiquette', 'bout', 'non'].includes(o.noms) ? o.noms : rond ? 'bout' : '';
        const V = clamp(W / 868, .6, 1.25), f = clamp(W * .0245, 10, 22) * k0, w0 = clamp(num(opt(o, 'grosseur', 16)) || 16, 9, 24) * clamp(W / 868, .52, 1.25), N = L.length;
        const minE = Math.max(w0 * 1.45, f * 1.25, 14), pad = clamp(W * .045, 14, 44), perRow = rond ? N : Math.max(1, Math.min(N, Math.floor((W - 2 * pad) / minE))), nRows = Math.ceil(N / perRow), per = Math.ceil(N / nRows), nameX = r => Math.min(textW(r.name, f), 150 * V * k0) * .755 + f * .5;
        let E = (W - 2 * pad) / per, w = Math.min(w0, E * .5), U = V; // U : l'échelle le long d'une corde (plus petite en cercle)
        if (where === '' && !rond) for (let q = 0; q < 4; q++) { const over = Math.max(0, ...L.map((r, i) => pad + E * (i % per + .38) + nameX(r) - (W - 4))); if (over > 0) E -= over / per; } // le dernier prénom, en biais, tient dans le dessin
        const len0 = r => (lg ? 120 + (Number.isFinite(r.age) ? r.age : 60) * 4.35 : 440) * V, nameW = Math.max(...L.map(r => textW(r.name, f)));
        const kn = uniq(), keys = L.map(r => `corde:${kn(r.name, r.y ?? r.b)}`), quoi = par > 1 ? i18n(QUOI[mode][1], {n: par}) : i18n(QUOI[mode][0]);
        let defs = '', body = '', top = 14 * V, foot = [];
        if (on(o, 'titreNoeud')) { const ft = clamp(W * .03, 13, 27) * k0; body += pc('titre', i18n('Le titre'), T(pad, top + ft * .7, cut(quoi, W - 2 * pad, ft), {size: ft, anchor: 'start', weight: 700, fill: '#3b2a17'})); top += ft * 1.5; }
        const below = r => (where === 'etiquette' ? textW(r.name, f * .8) + f * 2.4 : where === 'bout' ? textW(r.name, f) + f * 1.1 : 0) + 34 * w / 16;
        /** une corde le long d'une ligne : P(s) ; dir : l'angle de la corde (0 = vers le bas) */
        function uneCorde(r, i, chemin, x, y, ang) {
            const c = cOf(grp(r)), c2 = on(o, 'deux', false) ? col(o, 'cDeux', '#f1e4c6') : '', len = rond ? r.len : len0(r), p = clamp((grow * (N + 2) - i) / 3, 0, 1); if (p <= 0) return '';
            const cut1 = ease(p) * len, P = chemin(len, i % 2 ? 1 : -1, 0, i * .45).filter((q, j) => j * 5 <= cut1), at = (Q, s) => { const z = clamp(s / 5, 0, Q.length - 1), j = Math.min(Q.length - 1, Math.floor(z)), k = Math.min(Q.length - 1, j + 1), [tx, ty] = normAt(Q, j); return [lerp(Q[j][0], Q[k][0], z - j), lerp(Q[j][1], Q[k][1], z - j), Math.atan2(ty, tx) - Math.PI / 2]; };
            const cN = cnt(r), nb = Number.isFinite(cN) ? Math.ceil(cN / par) : 0, x0 = 78 * U, xEnd = 18 * U, esp = Math.min(46 * U, (len - x0 - xEnd) / Math.max(1, nb)), type = o.sorteNoeud === 'long' ? 5 : 3, R0 = clamp(w * .92, 3, Math.max(3, esp * (type === 5 ? .3 : .44) * (o.sorteNoeud === 'double' ? .66 : 1))), detail = N * maxN / par * (o.sorteNoeud === 'double' ? 2.6 : 1) < 200;
            const body1 = corpsNoeud(R0, c, type, detail); let ombres = '', noeuds = '', petites = '';
            const poser = (Q, s, rr, bodyK, cc) => { if (s > (Q.length - 1) * 5 + 3) return; const [px, py, a] = at(Q, s), rot = Math.abs(a) > .01 ? ` rotate(${r1(a * 360 / TAU)})` : '', dbl = o.sorteNoeud === 'double' ? [-.62, .62] : [0], small = dbl.length > 1 ? .78 : 1;
                dbl.forEach(q => { const qx = px - Math.sin(a) * q * rr, qy = py + Math.cos(a) * q * rr; if (sh) ombres += `<ellipse cx="${n(qx + rr * .55)}" cy="${n(qy + rr * .68)}" rx="${n(rr * 1.2 * small)}" ry="${n(rr * (type === 5 ? 1.7 : 1.12) * small)}"/>`; noeuds += `<g transform="translate(${n(qx)} ${n(qy)})${rot}${small < 1 ? ` scale(${small})` : ''}">${bodyK}</g>`; }); };
            // chaque remariage : une petite corde nouée à la première
            if (secondOn) r.parts.slice(1).forEach((m, q) => { if (!Number.isFinite(m)) return; const cc = mix(c, '#ffffff', .25), s0 = (46 - q * 11) * U, a0 = at(P, s0); if (cut1 < s0 + 20) return; const l2 = Math.min(len - 60 * U, (90 + m / par * 40) * U), Q = chemin(l2, i % 2 ? 1 : -1, (q % 2 ? -1 : 1) * Math.min(46 * U, E * .66) * (1 + (q >> 1) * .5), i * .45 + .4, a0).filter((z, j) => j * 5 <= cut1 - s0), e2 = Math.min(40 * U, (l2 - 72 * U) / Math.max(1, Math.ceil(m / par))), rr = clamp(R0 * .82, 3, e2 * .46), bk = corpsNoeud(rr, cc, type, detail);
                const end = Q[Q.length - 1]; petites += torsade(Q, w * .72, cc, c2, sh, detail) + FRANGE(end[0], end[1], at(Q, 1e9)[2], w * .72, cc, r.name + q); for (let j = 0; j < Math.ceil(m / par); j++) poser(Q, 62 * U + j * e2, rr, bk, cc); poser(P, s0, R0 * .7, corpsNoeud(R0 * .7, cc, 3, detail), cc); });
            const petitesN = noeuds, petitesO = ombres; noeuds = ombres = '';
            for (let j = 0; j < nb; j++) poser(P, x0 + j * esp, R0, body1, c);
            const end = P[P.length - 1], aEnd = at(P, 1e9)[2], known1 = !lg || Number.isFinite(r.age), g = a => (a ? `<g fill="#321e0a" fill-opacity=".22">${a}</g>` : '');
            // la boucle qui la tient à la corde du haut
            let b1 = '', b2 = '', b3 = ''; for (const q of [-w * .42, w * .42]) { b1 += `M${n(q)} ${n(-w * .92)}Q${n(q * 1.5)} 0 ${n(q * .4)} ${n(w)}`; b3 += `M${n(q - w * .16)} ${n(-w * .8)}Q${n(q * 1.5 - w * .16)} 0 ${n(q * .4 - w * .14)} ${n(w * .7)}`; } b2 = b1;
            const boucle = `<g transform="translate(${n(x)} ${n(y)})${ang ? ` rotate(${r1(ang * 360 / TAU)})` : ''}">${Pth(b1, mix(c, '#000000', .5), w * .98, RND)}${Pth(b2, mix(c, '#ffffff', .12), w * .66, RND)}${Pth(b3, '#ffffff', w * .13, ` stroke-opacity=".28"${RND}`)}</g>`;
            // le prénom
            let nom = ''; const show = p >= .35 || where === '';
            if (where === '' && !rond) { const s = cut(r.name, 150 * V * k0, f); nom = T(x - 2, y - w * 1.55 - f * .2, s, {size: f, anchor: 'start', weight: 700, fill: '#3b2a17', rotate: -41}); }
            else if (where !== 'non' && show) { const ff = where === 'etiquette' ? f * .8 : f, s = cut(r.name, 170 * V * k0, ff), tw = textW(s, ff), gap = 34 * w / 16, dx = -Math.sin(aEnd + ang * 0), dy = Math.cos(aEnd), ex = end[0] + dx * gap, ey = end[1] + dy * gap, deg = aEnd * 360 / TAU + 90, flip = rond && dx < -.01, dd = flip ? deg + 180 : deg;
                if (where === 'etiquette') { const L1 = tw + ff * 1.5, H1 = ff * 1.7, cx = ex + dx * (L1 / 2 + ff * .2), cy = ey + dy * (L1 / 2 + ff * .2); nom = `<g transform="translate(${n(cx)} ${n(cy)}) rotate(${r1(dd)})"><path d="M${n(-L1 / 2 + 2)} ${n(-H1 / 2 + 2)}h${n(L1)}v${n(H1)}h${n(-L1)}z" fill="#321e0a" fill-opacity=".2"/><path d="M${n(-L1 / 2 + H1 * .3)} ${n(-H1 / 2)}H${n(L1 / 2 - H1 * .3)}L${n(L1 / 2)} ${n(-H1 / 2 + H1 * .3)}V${n(H1 / 2 - H1 * .3)}L${n(L1 / 2 - H1 * .3)} ${n(H1 / 2)}H${n(-L1 / 2 + H1 * .3)}L${n(-L1 / 2)} ${n(H1 / 2 - H1 * .3)}V${n(-H1 / 2 + H1 * .3)}Z" fill="#fbf3df" stroke="#b79f70" stroke-width="1"/><circle cx="${n((flip ? 1 : -1) * (L1 / 2 - ff * .42))}" cy="0" r="${n(ff * .17)}" fill="#6b5636"/>${T((flip ? -1 : 1) * ff * .22, 0, s, {size: ff, weight: 700, fill: '#3b2a17'})}</g>`; }
                else nom = T(ex, ey, s, {size: f, anchor: flip ? 'end' : 'start', weight: 700, fill: '#3b2a17', rotate: dd}); }
            const facts = [mode === '' && r.parts.some(Number.isFinite) ? (r.parts.length > 1 ? i18n('{n} enfants', {n: r.parts.filter(Number.isFinite).join(' + ')}) : r.parts[0] === 0 ? i18n('aucun enfant') : pl(r.parts[0], '1 enfant', '{n} enfants')) : '', Number.isFinite(r.age) ? i18n('{n} ans', {n: fmt(r.age, 0)}) : '', mode === 'demenagement' && Number.isFinite(r.moves) ? pl(r.moves, '1 déménagement', '{n} déménagements') : '', mode === 'acte' && Number.isFinite(r.acts) ? pl(r.acts, '1 acte', '{n} actes') : ''].filter(Boolean).join(', ');
            const key = keys[i];
            return pc(key, r.name, tip([r.name, r.b, facts].filter(Boolean).join(' — '))
                + (petites ? pc(`${key}:second`, i18n('La petite corde de {name}', {name: r.name}), g(petitesO) + petites + petitesN) : '')
                + pc(`${key}:fil`, i18n('Le fil de {name}', {name: r.name}), torsade(P, w, c, c2, sh, detail) + (known1 ? FRANGE(end[0], end[1], aEnd, w, c, r.name) : ''))
                + (noeuds ? pc(`${key}:noeuds`, i18n('Les nœuds de {name}', {name: r.name}), g(ombres) + noeuds) : '')
                + pc(`${key}:boucle`, i18n('La boucle de {name}', {name: r.name}), boucle)
                + (nom ? pc(`${key}:nom`, i18n('Le prénom {name}', {name: r.name}), nom) : ''));
        }
        const swK = Math.min(.19, (pad + E * .1) / Math.max(1, ...L.map(len0)) * 1.25), swing = (u, len, ph) => (bal < 1 ? Math.sin(bal * 21 + ph) * Math.exp(-bal * 3.1) * (1 - bal) * swK * len * u ** 1.5 : 0); // les cordes balancent sans sortir du dessin
        let Hh;
        if (rond) {
            const outer = W / 2 - 8, room = where === 'non' ? 0 : Math.min(nameW, 170 * V * k0) + f * (where === 'etiquette' ? 2 : .6), Rr = clamp(Math.max(W * .085, N * w * 1.35 / TAU), W * .07, W * .22), maxL = Math.max(40, outer - Rr - room - 24 * w / 16), big = Math.max(...L.map(len0)), cx = W / 2, cy = top + outer; L.forEach(r => { r.len = len0(r) / big * maxL; }); U = V * maxL / big; w = Math.min(w, Math.max(w0 * .5, 26 * U), Rr * TAU / N * .72);
            const M = []; for (let j = 0; j <= 90; j++) M.push([cx + Rr * Math.cos(TAU * j / 90), cy + Rr * Math.sin(TAU * j / 90)]);
            body += pc('barre', i18n('La corde du haut'), torsade(M, w * 1.6, col(o, 'cHaut', '#a98458'), '', sh));
            L.forEach((r, i) => { const a = TAU * (i + .5) / N - Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a), X = cx + Rr * dx, Y = cy + Rr * dy;
                body += uneCorde(r, i, (len, k, dir, ph, from) => { const P = [], sx = from ? from[0] : X, sy = from ? from[1] : Y; for (let s = 0; s <= len; s += 5) { const u = s / len, side = k * Math.sin(u * Math.PI) * 5 * V + dir * .6 * (1 - Math.exp(-s / (54 * V))) + swing(u, len, ph); P.push([sx + dx * s - dy * side, sy + dy * s + dx * side]); } return P; }, X, Y, a - Math.PI / 2); });
            Hh = cy + outer + 8;
        } else {
            const nameH = where === '' ? Math.min(nameW, 150 * V * k0) * Math.sin(41 * TAU / 360) + f * 1.1 + w * 1.6 : w * 2.4, sag = x => (20 * Math.sin(Math.PI * x / W) + 4 * Math.sin(x / 90)) * V;
            let y = top, bars = '', cordsSvg = '';
            for (let q = 0; q < nRows; q++) { const list = L.slice(q * per, (q + 1) * per); y += nameH; const y0 = y, M = []; for (let x = -10; x <= W + 10; x += 6) M.push([x, y0 + sag(x)]); bars += torsade(M, w * 1.75, col(o, 'cHaut', '#a98458'), '', sh);
                list.forEach((r, j) => { const x = pad + E * (j + (where === '' ? .38 : .5)), yy = y0 + sag(x);
                    cordsSvg += uneCorde(r, q * per + j, (len, k, dir, ph, from) => { const P = [], sx = from ? from[0] : x, sy = from ? from[1] : yy + w * .5; for (let s = 0; s <= len; s += 5) { const u = s / len; P.push([sx + k * Math.sin(u * Math.PI) * 8 * V + dir * (1 - Math.exp(-s / (54 * V))) + swing(u, len, ph), sy + s]); } return P; }, x, yy, 0); });
                y = y0 + Math.max(...list.map(r => len0(r) + below(r))) + 16 * V + sag(W / 2); }
            defs += `<clipPath id="${id}b"><rect width="${n(W)}" height="${n(y)}"/></clipPath>`; body += pc('barre', i18n('La corde du haut'), `<g clip-path="url(#${id}b)">${bars}</g>`) + cordsSvg; Hh = y;
        }
        // les couleurs, en bas : un bout de corde et son nom
        if (on(o, 'cle') && G.length && !(G.length === 1 && G[0] === '—')) { const fl = clamp(W * .022, 10, 19) * k0, rw = Math.max(26, 50 * V), ku = uniq(); let x = pad, y = Hh + fl * .9; G.forEach(g => { const label = g === '—' ? i18n('Non précisé') : g, s = cut(label, W - 2 * pad - rw - 10, fl), gx = rw + fl * .85, tw = gx + textW(s, fl) * 1.06; if (x > pad && x + tw > W - pad) { x = pad; y += fl * 1.9; } const P = []; for (let q = 0; q <= rw; q += 5) P.push([x + q, y + Math.sin(q / 14) * 2]);
            body += pc(`cle:${ku(label)}`, label, torsade(P, Math.min(w0, fl * .85), cOf(g), on(o, 'deux', false) ? col(o, 'cDeux', '#f1e4c6') : '', false) + T(x + gx, y + 1, s, {size: fl, anchor: 'start', weight: 700, fill: '#3b2a17'})); x += tw + fl * 1.6; }); Hh = y + fl * 1.5; }
        const unk = lg ? L.filter(r => !Number.isFinite(r.age)).length : 0, unkN = L.filter(r => !Number.isFinite(cnt(r))).length;
        if (more > 0) foot.push({k: 'note', text: i18n('Les 40 premières personnes sur {n} : au-delà, les cordes se touchent.', {n: fmt(all.length, 0)})});
        if (unk) foot.push({k: 'note', text: i18n('Âge inconnu pour {n} personne(s) : corde de longueur moyenne, sans franges.', {n: unk})});
        if (unkN) foot.push({k: 'note', text: i18n('Nombre inconnu pour {n} personne(s) : corde sans nœud.', {n: unkN})});
        const F = fondDe({pierre: 'pierre', bois: 'bois', mur: 'mur'}[o.fond] || 'lin', W, Hh, id); defs += F.defs;
        const totalK = L.reduce((s, r) => s + (mode === '' ? r.parts.filter(Number.isFinite).reduce((a, b) => a + b, 0) : cnt(r) || 0), 0);
        return {h: Math.ceil(Hh), svg: wrapDefs(defs) + F.svg + body, legend: [], foot, desc: i18n('{n} cordes à nœuds, {k} nœuds en tout. {what}.', {n: L.length, k: fmt(totalK, 0), what: quoi})};
    }

    /* ═════════ 🧣 L'écharpe de la famille ═════════ */
    const ABC = 'ABCDEFGH';
    /** une pelote de laine de rayon r, centrée en (x, y), avec son bout de fil */
    function pelote(x, y, r, c, id) {
        let s = `<ellipse cx="${n(x + r * .2)}" cy="${n(y + r * .36)}" rx="${n(r * 1.04)}" ry="${n(r * .92)}" fill="#281200" fill-opacity=".3"/>` + Pth(`M${n(x - r * .3)} ${n(y + r * .9)}C${n(x - r * .9)} ${n(y + r * 1.4)} ${n(x - r * 1.45)} ${n(y + r * .8)} ${n(x - r * 1.4)} ${n(y + r * .3)}`, mix(c, '#000000', .25), Math.max(1.6, r * .075), RND)
            + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${id})"/>`;
        // des tours de laine : quatre paquets de brins, chacun passe par-dessus les autres
        for (const [an, a, b, k] of [[28, -.96, .96, 9], [-42, -.2, .82, 6], [88, -.72, .12, 6], [-8, .3, .93, 4]]) {
            const t = an * TAU / 360, x1 = x - r * Math.cos(t), y1 = y - r * Math.sin(t), x2 = x + r * Math.cos(t), y2 = y + r * Math.sin(t), arc = (q, back) => `A${n(r)} ${n(Math.abs(q) * r)} ${an} 0 ${(q > 0) === !back ? 0 : 1} ${back ? `${n(x1)} ${n(y1)}` : `${n(x2)} ${n(y2)}`}`;
            if (k < 9) s += `<path d="M${n(x1)} ${n(y1)}${arc(a)}${arc(b, true)}Z" fill="url(#${id})"/>` + Pth(`M${n(x1)} ${n(y1)}${arc(a)}M${n(x1)} ${n(y1)}${arc(b)}`, '#000000', r * .05, ' stroke-opacity=".3"');
            let D = '', Lh = ''; for (let j = 1; j < k; j++) { const q = lerp(a, b, j / k), d = `M${n(x1)} ${n(y1)}${arc(q)}`; if (j % 2) D += d; else Lh += d; }
            s += Pth(D, '#000000', r * .035, ' stroke-opacity=".24"') + Pth(Lh, '#ffffff', r * .035, ' stroke-opacity=".28"'); }
        return s;
    }
    const degPelote = (id, c) => `<radialGradient id="${id}" cx="0.36" cy="0.3" r="0.72"><stop offset="0" stop-color="${mix(c, '#ffffff', .42)}"/><stop offset="0.5" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', .55)}"/></radialGradient>`;
    /** les mailles posées sur un morceau de tricot (largeur w, hauteur h) : cw × P par maille. Jersey : des V (deux demi-mailles penchées, par des tirets et skewY) ; mousse : des bosses */
    function mailles(w, h, nb, P, mousse, fin = true) {
        const cw = w / nb; if (h <= 0) return '';
        if (mousse) { let a = '', b = ''; const st = P * 2; for (let y = st * .5, j = 0; y < h; y += st, j++) { const s = `M${n(cw * (j % 2 ? .5 : 0))} ${n(y)}H${n(w)}`; if (j % 2) a += s; else b += s; } const D = ` stroke-dasharray="0.1 ${n(cw)}" stroke-linecap="round"`, dn = d => d.replace(/ ([\d.]+)H/g, (m, y) => ` ${n(+y + st * .3)}H`);
            return Pth(dn(a) + dn(b), '#000000', st * 1.02, ` stroke-opacity=".3"${D}`) + Pth(a + b, '#ffffff', st * .62, ` stroke-opacity=".28"${D}`); }
        const tan = 2 * P / cw, deg = r2(Math.atan(tan) * 360 / TAU); let sep = '', g = '', d = '', gf = '';
        for (let i = 0; i < nb; i++) { const xl = (i + .25) * cw, xr = (i + .75) * cw; if (i) sep += `M${n(i * cw)} 0V${n(h)}`; g += `M${n(xl)} ${n(-xl * tan)}v${n(h)}`; d += `M${n(xr)} ${n(xr * tan)}v${n(h)}`; if (fin) gf += `M${n(xl)} ${n(-xl * tan + P * .42)}v${n(h - P * .5)}`; }
        return Pth(d, '#000000', cw / 2, ` stroke-opacity=".09" transform="skewY(${-deg})"`) + Pth(g, '#000000', cw / 2, ` stroke-opacity=".28" stroke-dasharray="${r2(P * .22)} ${r2(P * .78)}" transform="skewY(${deg})"`) + Pth(d, '#000000', cw / 2, ` stroke-opacity=".28" stroke-dasharray="${r2(P * .22)} ${r2(P * .78)}" transform="skewY(${-deg})"`)
            + (fin ? Pth(gf, '#ffffff', cw * .3, ` stroke-opacity=".24" stroke-dasharray="${r2(P * .3)} ${r2(P * .7)}" transform="skewY(${deg})"`) : '') + Pth(sep, '#000000', Math.max(.5, cw * .11), ' stroke-opacity=".2"');
    }
    /** une touffe de frange, du bord (x, y) vers s (1 : en bas, -1 : en haut) */
    function touffe(x, y, s, c, u, r) { let sh = '', a = '', b = ''; for (let j = 0; j < 5; j++) { const o = (j - 2) * 3.2 * u, e = (r() - .5) * 14 * u, l = (56 + r() * 16) * u, X = x + o; sh += `M${n(X + 5 * u)} ${n(y + 6 * u)}Q${n(X + 7 * u)} ${n(y + s * l * .5 + 6 * u)} ${n(x + o * 1.6 + e + 6 * u)} ${n(y + s * l + 7 * u)}`; const d = `M${n(X)} ${n(y)}Q${n(x + o * 1.2)} ${n(y + s * l * .5)} ${n(x + o * 1.6 + e)} ${n(y + s * l)}`; if (j % 2) a += d; else b += d; }
        return Pth(sh, '#281200', 4 * u, ` stroke-opacity=".2"${RND}`) + Pth(b, mix(c, '#ffffff', .14), 3.4 * u, RND) + Pth(a, mix(c, '#000000', .16), 3.4 * u, RND) + `<ellipse cx="${n(x)}" cy="${n(y + s * 9 * u)}" rx="${n(8.6 * u)}" ry="${n(6.6 * u)}" fill="${mix(c, '#000000', .22)}"/><ellipse cx="${n(x - 1.5 * u)}" cy="${n(y + s * 9 * u - 1.6 * u)}" rx="${n(5.4 * u)}" ry="${n(3.6 * u)}" fill="${mix(c, '#ffffff', .18)}"/>`; }
    function echarpe(spec, W, fs) {
        const o = spec.o || {}, E = ext.diagramEtonnantsD, D = E.tricot(spec); if (!D) return empty(W, fs, 'l’écharpe', 'une année et un nombre par ligne, au moins cinq années');
        const id = idOf(spec, 't'), av = avanceOf(o), V = clamp(W / 868, .56, 1.25), k0 = fs / 12, f = clamp(W * .023, 9.5, 21) * k0, C = D.cols, K = C.length, couv = o.forme === 'couverture', ink = o.fond === 'neige' || o.fond === 'mur' ? '#22303f' : '#2b1a0c';
        const bord = on(o, 'annees', true), X = (bord ? textW('1888', f) + 16 * V : 0) + (couv ? 14 : 28) * V, SW = W * (couv ? .47 : W < 560 ? .34 : .375), cw = SW / D.ms, LGm = clamp(W * .98, 620, 980), rh = Math.max(1.6, Math.min(cw * .9, LGm / D.R)), LG = rh * D.R, fr = on(o, 'frange'), top = (fr ? 78 : 22) * V, vis = Math.max(1, Math.round(D.R * av)), LV = vis * rh, yh = D.rp * rh, nY = D.cl.length;
        const dx = y => (couv ? 0 : (13 * Math.sin(y / 190 / V + .6) + 5 * Math.sin(y / 71 / V)) * V), kk = Math.max(1, Math.ceil(2.3 / rh)), P = rh * kk;
        let defs = `<linearGradient id="${id}e" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#140500" stop-opacity="0.42"/><stop offset="0.07" stop-color="#140500" stop-opacity="0"/><stop offset="0.3" stop-color="#ffffff" stop-opacity="0.1"/><stop offset="0.92" stop-color="#140500" stop-opacity="0"/><stop offset="1" stop-color="#140500" stop-opacity="0.46"/></linearGradient>`, body = '';
        // l'ombre, puis le tricot par paquets d'années (chaque paquet penche un peu : le tricot ondule)
        const side = (off, ox, oy) => { let a = '', b = ''; const nb = Math.max(2, Math.ceil(LV / 24)); for (let j = 0; j <= nb; j++) { const y = LV * j / nb; a += `${j ? 'L' : 'M'}${n(X + dx(y) + ox - off)} ${n(top + y + oy)}`; b = `L${n(X + SW + dx(y) + ox + off)} ${n(top + y + oy)}` + b; } return a + b + 'Z'; };
        let tric = `<path d="${side(4 * V, 20 * V, 15 * V)}" fill="#281200" fill-opacity=".16"/><path d="${side(0, 13 * V, 10 * V)}" fill="#281200" fill-opacity=".24"/>`;
        const nq = Math.max(1, Math.ceil(nY / Math.max(1, Math.round(LG / 74)))), hw = cw / 2; let Z = 'l', zx = 0; const zt = r1(rh); for (let i = 1; i <= D.ms * 2; i++) { const x = Math.round(i * hw * 10); Z += `${i > 1 && i % 2 ? ' ' : i > 1 ? ' ' : ''}${(x - zx) / 10}${i % 2 ? ' ' + zt : -zt}`; zx = x; }
        for (let q = 0; q * nq * yh < LV - .01; q++) { const i0 = q * nq, y0 = i0 * yh, h = Math.min(nq * yh, LV - y0), kx = (dx(y0 + nq * yh) - dx(y0)) / (nq * yh); let g = '';
            for (let i = i0; i < Math.min(nY, i0 + nq) && i * yh < LV - .01; i++) { const y = (i - i0) * yh, hh = Math.min(yh, LV - i * yh), c = C[D.cl[i]], same = i > 0 && D.cl[i - 1] === D.cl[i], an = D.a + i;
                g += pc(`rang:${an}`, i18n('Les rangs de {year}', {year: an}), `<path d="M0 ${n(y)}${same || D.mousse ? `h${n(SW)}` : Z}V${n(y + hh + (i * yh + hh < LV - .01 ? rh : 0))}H0Z" fill="${c}">${tip(`${an} : ${D.lab[D.cl[i]]}`)}</path>`); }
            tric += `<g transform="matrix(1 0 ${r2(kx * 100) / 100} 1 ${n(X + dx(y0))} ${n(top + y0)})">${g}${mailles(SW, h, D.ms, P, D.mousse, cw > 5)}<rect width="${n(SW)}" height="${n(h + .4)}" fill="url(#${id}e)"/></g>`; }
        if (!couv) { let st = ''; for (let j = 0; j <= 20; j++) { const y = LG * j / 20 / V, v = Math.cos(y / 190 + .6) * .6 + Math.cos(y / 71) * .5; st += `<stop offset="${r2(j / 20)}" stop-color="${v > 0 ? '#ffffff' : '#1e0a00'}" stop-opacity="${r2(v > 0 ? v * .13 : -v * .2)}"/>`; } defs += `<linearGradient id="${id}o" gradientUnits="userSpaceOnUse" x1="0" y1="${n(top)}" x2="0" y2="${n(top + LG)}">${st}</linearGradient>`; tric += `<path d="${side(0, 0, 0)}" fill="url(#${id}o)"/>`; }
        else tric += `<rect x="${n(X + 3 * V)}" y="${n(top + 3 * V)}" width="${n(SW - 6 * V)}" height="${n(Math.max(1, LV - 6 * V))}" fill="none" stroke="${C[K - 1]}" stroke-width="${n(6 * V)}" stroke-dasharray="${n(5 * V)} ${n(2.4 * V)}"/>`;
        // les franges : les laines du tricot, à tour de rôle
        const used = [...new Set(D.cl)].sort((a, b) => a - b), frange = (y, s, seed) => { const r = rnd('fr' + seed), b = dx(s > 0 ? LV : 0), nt = couv ? 25 : 19; let t = ''; for (let i = 0; i < nt; i++) t += touffe(X + 8 * V + i * (SW - 16 * V) / (nt - 1) + b, y, s, C[used[(i * 3) % used.length]], V * (W < 560 ? .78 : 1), r); return t; };
        if (fr) body += pc('frange:haut', i18n('La frange du haut'), frange(top + 3 * V, -1, 4)) + (av >= 1 ? pc('frange:bas', i18n('La frange du bas'), frange(top + LG - 3 * V, 1, 9)) : '');
        body += pc('tricot', i18n(couv ? 'La couverture' : 'L’écharpe'), tric);
        if (av < 1) { const y = top + LV + 3 * V, x = X + dx(LV); defs += `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d9a8"/><stop offset="1" stop-color="#93683a"/></linearGradient>`;
            const an = String(D.a + Math.min(nY - 1, Math.floor((vis - 1) / D.rp))); body += pc('aiguille', i18n('L’aiguille'), `<rect x="${n(x - 40 * V)}" y="${n(y - 2 * V)}" width="${n(SW + 96 * V)}" height="${n(11 * V)}" rx="${n(5.5 * V)}" fill="#281200" fill-opacity=".25"/><rect x="${n(x - 40 * V)}" y="${n(y - 6 * V)}" width="${n(SW + 96 * V)}" height="${n(11 * V)}" rx="${n(5.5 * V)}" fill="url(#${id}a)"/><circle cx="${n(x + SW + 57 * V)}" cy="${n(y)}" r="${n(12 * V)}" fill="url(#${id}a)"/>${T(x + SW / 2, y + 34 * V, an, {size: f * 1.7, weight: 800, fill: ink})}`); }
        // les années, au bord
        if (bord) { const st = [5, 10, 20, 50, 100].find(q => LG / nY * q > f * 2.6) || 100; for (let a = Math.ceil(D.a / st) * st; a <= D.b; a += st) { const y = (a - D.a + .5) * yh; if (y > LV) break; const xe = X + dx(y) - 2 * V; body += pc(`annee:${a}`, String(a), T(xe - 14 * V, top + y, a, {size: f, anchor: 'end', weight: 700, fill: ink}) + `<path d="M${n(xe - 11 * V)} ${n(top + y)}H${n(xe)}" stroke="${ink}" stroke-opacity=".7" stroke-width="${n(Math.max(1, 2 * V))}"/>`); } }
        // les pelotes
        const px = X + SW + 34 * V, room = W - px - 8 * V, r0 = clamp(Math.min(room * .19, LG / K * .36), 13, 58), step = clamp(LG / K, r0 * 2.35 + f * .4, r0 * 3.4), y1 = top + Math.max(r0, (LG - step * (K - 1)) / 2), tx = px + r0 * 2.1 + 10 * V, tw = W - tx - 6 * V;
        C.forEach((c, i) => { const x = px + r0 * 1.05, y = y1 + i * step, l1 = cut(D.lab[i], tw, f * 1.05); defs += degPelote(`${id}p${i}`, c);
            const f2 = f * .92, ans = pl(D.N[i], '1 année', '{n} années'), l0 = `${ans} · ${i18n('{n} rangs', {n: fmt(D.N[i] * D.rp, 0)})}`, l2 = textW(l0, f2) > tw ? ans : l0, l3 = D.N[i] ? i18n(D.pel[i] >= 2 ? '≈ {n} pelotes' : '≈ {n} pelote', {n: fmt(Math.max(.1, D.pel[i]), 1)}) : i18n('pas de pelote');
            body += pc(`pelote:${ABC[i]}`, i18n('La laine {l}', {l: ABC[i]}), pelote(x, y, r0, c, `${id}p${i}`) + `<circle cx="${n(x - r0 * .86)}" cy="${n(y - r0 * .8)}" r="${n(f * .92)}" fill="#2b1a0c"/>` + T(x - r0 * .86, y - r0 * .8 + .5, ABC[i], {size: f * 1.12, weight: 800, fill: '#ffffff'}) + T(tx, y - f * 1.35, l1, {size: f * 1.05, anchor: 'start', weight: 700, fill: ink}) + T(tx, y, cut(l2, tw, f2), {size: f2, anchor: 'start', fill: ink}) + T(tx, y + f * 1.3, cut(l3, tw, f2), {size: f2, anchor: 'start', fill: ink})); });
        let Hh = Math.max(top + LG + (fr ? 86 : 22) * V, y1 + step * (K - 1) + r0 * 1.6 + 10 * V);
        // le patron, sous le tricot
        if (o.montrerPatron) { const L = E.patron(spec).split('\n'), fp = clamp(W * .0145, 9.5, 14) * k0, intro = L.slice(0, L.indexOf('')).flatMap(l => H.wrap(l, W - 48 * V, fp, 6)), rest = L.slice(L.indexOf('') + 1), wmax = Math.max(...rest.map(l => textW(l, fp))) + 16, nc = Math.max(1, Math.floor((W - 48 * V) / wmax)), nr = Math.ceil(rest.length / nc), y0 = Hh + 6 * V, hp = (intro.length + nr + 3) * fp * 1.42 + 20 * V;
            body += pc('patron', i18n('Le patron'), `<rect x="${n(14 * V)}" y="${n(y0 + 5)}" width="${n(W - 24 * V)}" height="${n(hp)}" fill="#281200" fill-opacity=".2"/><rect x="${n(10 * V)}" y="${n(y0)}" width="${n(W - 20 * V)}" height="${n(hp)}" fill="#fffdf6"/>` + T(24 * V, y0 + fp * 1.6, i18n('Le patron à tricoter'), {size: fp * 1.35, anchor: 'start', weight: 800, fill: '#2b1a0c'}) + intro.map((l, i) => T(24 * V, y0 + fp * (3.3 + i * 1.42), l, {size: fp, anchor: 'start', fill: '#2b1a0c'})).join('') + rest.map((l, i) => T(24 * V + Math.floor(i / nr) * wmax, y0 + fp * (4 + (intro.length + i % nr) * 1.42), l, {size: fp, anchor: 'start', fill: '#2b1a0c'})).join('')); Hh = y0 + hp + 14 * V; }
        const F = fondDe({neige: 'neige', lin: 'lin', mur: 'mur'}[o.fond] || 'bois', W, Hh, id), sum = E.resume(spec, D);
        return {h: Math.ceil(Hh), svg: wrapDefs(defs + F.defs) + F.svg + body, legend: [], desc: sum, foot: [{k: 'note', text: sum}, ...(D.trous ? [{k: 'note', text: i18n('{n} année(s) sans chiffre : la laine de l’année d’avant.', {n: D.trous})}] : [])]};
    }

    /* ═════════ « Partir des données » ═════════ */
    const first = p => String(p.f || '').trim().split(/[\s,]+/)[0] || i18n('Sans nom'), SUR = p => String(p.l || '').trim() || i18n('Sans nom');
    /** les enfants d'une personne, par mariage : [5, 4] (le premier d'abord) */
    function kidsByUnion(D, p) { const m = new Map(); (D.kids.get(p.id) || []).forEach(id => { const k = D.byId.get(id); if (!k) return; const other = k.fa === p.id ? k.mo : k.fa, g = other || 0; if (!m.has(g)) m.set(g, []); m.get(g).push(Number.isFinite(k.by) ? k.by : 9999); }); return [...m.values()].sort((a, b) => Math.min(...a) - Math.min(...b)).map(a => a.length); }
    const ageOf = p => (Number.isFinite(p.by) && Number.isFinite(p.dy) && p.dy >= p.by && p.dy - p.by < 125 ? p.dy - p.by : NaN);
    function cordeRow(D, p, branch) { const ev = D.events.filter(e => e[0] === p.id && Number.isFinite(e[1])).sort((a, b) => a[1] - b[1]); let mv = 0; for (let i = 1; i < ev.length; i++) if (ev[i][3] !== ev[i - 1][3]) mv++; const a = ageOf(p), k = kidsByUnion(D, p);
        return {name: first(p), branch, kids: k.length ? k.join('+') : '0', age: Number.isFinite(a) ? a : '', year: Number.isFinite(p.by) ? p.by : '', sex: p.g === 'm' ? 'h' : p.g === 'f' ? 'f' : '', moves: ev.length ? mv : '', acts: ev.length}; }
    async function cordesFrom(spec, key) {
        const D = await H.base(), ok = p => p && !D.isLiving(p) && (p.f || p.l); let rows = [], title;
        if (key === 'tree') { const me = H.rootOf(D), S = H.sosaOf(D, me, 6), br = s => { let q = s; while (q >= 8) q >>= 1; if (q === 2) q = 4; if (q === 3) q = 6; const g = S.get(q); return g && !D.isLiving(g) ? SUR(g) : S.get(s) ? SUR(S.get(s)) : ''; }; for (const [s, p] of [...S.entries()].sort((a, b) => a[0] - b[0])) if (s > 1 && ok(p) && rows.length < 40) rows.push(cordeRow(D, p, br(s))); title = i18n('Les cordes de mes ancêtres'); }
        else if (key === 'desc') { const me = H.rootOf(D), S = H.sosaOf(D, me, 12); let anc = null, best = -1; const count = p => { const seen = new Set(), st = [p.id]; while (st.length && seen.size < 4000) (D.kids.get(st.pop()) || []).forEach(k => { if (!seen.has(k)) { seen.add(k); st.push(k); } }); return seen.size; }; for (const p of S.values()) if (ok(p)) { const c = count(p); if (c > best && c <= 3000) { best = c; anc = p; } } if (!anc) anc = me;
            const q = [[anc, 0, '']], seen = new Set([anc.id]); while (q.length && rows.length < 40) { const [p, g, b] = q.shift(); if (ok(p)) rows.push(cordeRow(D, p, b || SUR(p))); (D.kids.get(p.id) || []).map(i => D.byId.get(i)).filter(Boolean).sort((a, b2) => (a.by || 9999) - (b2.by || 9999)).forEach(k => { if (!seen.has(k.id)) { seen.add(k.id); q.push([k, g + 1, g === 0 ? (D.isLiving(k) ? i18n('Personne vivante') : first(k)) : b]); } }); }
            title = i18n('Les descendants de {name}', {name: D.nameOf(anc)}); }
        else { const all = D.people.filter(p => ok(p) && !D.isLiving(p)); const nb = p => (D.kids.get(p.id) || []).length, L = (key === 'old' ? all.filter(p => Number.isFinite(ageOf(p))).sort((a, b) => ageOf(b) - ageOf(a) || a.id - b.id) : all.filter(p => nb(p) > 0).sort((a, b) => nb(b) - nb(a) || a.id - b.id)).slice(0, 24); rows = L.map(p => cordeRow(D, p, SUR(p))); title = i18n(key === 'old' ? 'Ceux qui ont vécu le plus longtemps' : 'Ceux qui ont eu le plus d’enfants'); }
        if (!rows.length) throw new Error(i18n('Rien à montrer : aucune fiche ne convient (un vivant ou une fiche confidentielle n’est jamais pris).'));
        return {...spec, title, rows, o: {...(spec.o || {}), ...(key === 'old' ? {noeud: 'dix'} : {})}};
    }

    /** par année : naissances, décès, mariages, personnes en vie — les morts seulement (un vivant ne se devine pas dans un rang) */
    async function echarpeFrom(spec, key) {
        const D = await H.base(), dead = p => p && !D.isLiving(p); let set = null, title;
        if (key === 'tree') { const S = H.sosaOf(D, H.rootOf(D), 14); set = new Set([...S.values()].filter(dead).map(p => p.id)); title = i18n('L’écharpe de mes ancêtres'); }
        else if (key === 'couple') { const S = H.sosaOf(D, H.rootOf(D), 10); let best = null, bk = -1; S.forEach(p => { if (!dead(p) || !Number.isFinite(p.by)) return; const c = (D.kids.get(p.id) || []).filter(k => dead(D.byId.get(k)) && Number.isFinite(D.byId.get(k).by)).length; if (c > bk) { bk = c; best = p; } }); if (!best || bk < 1) throw new Error(i18n('Aucun couple de tes ancêtres n’a d’enfant daté.')); set = new Set([best.id]); const st = [best.id]; while (st.length && set.size < 20000) (D.kids.get(st.pop()) || []).forEach(k => { if (!set.has(k)) { set.add(k); st.push(k); } }); title = i18n('Les descendants de {name}', {name: D.nameOf(best)}); }
        else title = i18n('L’écharpe de toute la famille');
        const P = D.people.filter(p => dead(p) && (!set || set.has(p.id))), ys = P.flatMap(p => [p.by, p.dy]).filter(Number.isFinite); if (ys.length < 5) throw new Error(i18n('Pas assez de dates : il faut au moins cinq naissances ou décès datés.'));
        const hi = Math.min(H.NOWY, Math.max(...ys)), lo = Math.max(Math.min(...ys), hi - 399), m = new Map(); for (let y = lo; y <= hi; y++) m.set(y, {year: y, births: 0, deaths: 0, marriages: 0, alive: 0, temp: ''});
        P.forEach(p => { if (Number.isFinite(p.by) && m.has(p.by)) m.get(p.by).births++; if (Number.isFinite(p.dy) && m.has(p.dy)) m.get(p.dy).deaths++; if (Number.isFinite(p.by) && Number.isFinite(p.dy)) for (let y = Math.max(lo, p.by); y <= Math.min(hi, p.dy); y++) m.get(y).alive++; });
        D.couples.forEach(([a, b, y]) => { const pa = D.byId.get(a), pb = D.byId.get(b); if (m.has(y) && dead(pa) && dead(pb) && (!set || set.has(a) || set.has(b))) m.get(y).marriages++; });
        try { const J = await H.getJson('assets/data/tq-climat.json'), S = J?.series?.CET; if (S) m.forEach((r, y) => { const v = S.v?.[y - S.y0]; if (Number.isFinite(v)) r.temp = v; }); } catch (_) { /* sans le climat : la colonne reste vide */ }
        const o = {...(spec.o || {})}; delete o.de; delete o.a; if (hi - lo > 199) o.de = hi - 159; return {...spec, title, rows: [...m.values()], o};
    }

    TD.fill(LOT, {
        etcordes: {render: cordes, from: cordesFrom},
        etecharpe: {render: echarpe, from: echarpeFrom},
    });
    ext.diagramEtonnantsD.drawn = true;
    ext.diagramEtonnantsD.test = {partsOf, kidsByUnion, cordeRow, ageOf};
})();
