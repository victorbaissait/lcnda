/* LCNDA — 🗃 « Les archives qui parlent » : les petits dessins, à plat (sans navigateur ; essai : tests/test-archives-parlent.js).
 * Une lecture rend un modèle neutre ; ce fichier en fait un SVG de morceaux nommés (<g data-pc="…" data-pn="…">) : le même dans la fenêtre
 * (couleurs de l'app, claires ou sombres) et dans le vrai diagramme (heritage-diagram-archives.js : « 🎨 Refaire le dessin », « 📐 Améliorer dans
 * l'atelier de mise en page »). Traits noirs nets, coins carrés, noir, blanc et bleu : ni dégradé, ni ombre floue.
 *   frise   {de, a, etat: {1806: 'mort', …} ou y => 'prob', legende: {'': 'vivant', prob: 'possible', mort: 'déjà mort'}, reperes: [{y, t}]}
 *   arbre   {haut: {t, p, s}, branches: [{t, p, s, enfants: [{t, p, s}]}]}
 *   echelle {commun: {t, p}, gauche: [{t, p, s}…], droite: […]} (du couple commun, en haut, jusqu'aux mariés, en bas)
 *   cotes   {centre: {t, p, s}, gauche: {t, l: [{t, p, s}]}, droite: {t, l: […]}}
 *   plan    {centre, nord, ouest, est, sud : {t, p, s}}
 *   barres  {l: [{t, v, vt, s}]} · chemin {l: [{t, p, y, s}]} · courbe {l: [{y, v, vt, s}]}
 *   libre   {w, h, svg: ({pc, boite, texte, C}) => '<…>'}
 * s, l'état d'une case : '' · 'sur' plein bleu · 'prob' bleu clair · 'voir' pointillé (à trouver) · 'mort' noir · 'exclu' rayé · 'moi' bord bleu épais. */
(function (root, make) {
    const K = root.LCNDA_ARCHIVES_PARLENT || (typeof module === 'object' && typeof require === 'function' ? require('./app-archives-parlent-core.js') : null);
    if (!K) return; if (!K.dessinSvg) Object.assign(K, make(K));
    if (typeof module === 'object' && module.exports) module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis, K => {
    'use strict';
    const {esc, arr, obj, T, plat} = K;
    const FORMES = ['frise', 'arbre', 'echelle', 'cotes', 'plan', 'barres', 'chemin', 'courbe', 'libre'];
    const ETATS = {'': 'Normal', sur: 'Plein', prob: 'Clair', voir: 'Pointillé (à trouver)', mort: 'Noir', exclu: 'Rayé', moi: 'Mis en valeur'};
    /** dans l'app : ses couleurs, claires ou sombres ; hors de l'app : noir, blanc, bleu */
    const APP = {encre: 'var(--ink)', fond: 'var(--white)', bleu: 'var(--blue)', clair: 'var(--blue-soft)', surBleu: 'var(--on-blue,#fff)', surEncre: 'var(--white)', gris: 'var(--muted)', noir: 'var(--ink)'};
    const PAPIER = {encre: '#111111', fond: '#ffffff', bleu: '#055dff', clair: '#dce8ff', surBleu: '#ffffff', surEncre: '#ffffff', gris: '#5b6470', noir: '#111111'};
    const q = n => Math.round(n * 10) / 10;
    // la largeur d'un texte, sans navigateur : assez juste pour couper les lignes (une capitale est plus large, une minuscule fine plus étroite)
    const large = (s, z, gras) => [...String(s)].reduce((a, c) => a + (/[ilj.,;:'’!|()\s]/.test(c) ? .31 : /[A-ZÀ-Þmw—…]/.test(c) ? .74 : /\p{Extended_Pictographic}/u.test(c) ? 1.2 : .55), 0) * z * (gras ? 1.06 : 1);
    function coupe(s, w, z, max = 3, gras = false) {
        const mots = String(s ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean), l = []; let cur = '';
        for (let m of mots) {
            while (large(m, z, gras) > w && m.length > 3) { let k = m.length - 1; while (k > 2 && large(m.slice(0, k), z, gras) > w) k--; if (cur) { l.push(cur); cur = ''; } l.push(m.slice(0, k)); m = m.slice(k); }
            const t = cur ? `${cur} ${m}` : m; if (large(t, z, gras) <= w || !cur) cur = t; else { l.push(cur); cur = m; }
        }
        if (cur) l.push(cur); if (l.length > max) { l.length = max; let x = l[max - 1]; while (x && large(`${x}…`, z, gras) > w) x = x.slice(0, -1); l[max - 1] = `${x.trim()}…`; }
        return l;
    }
    /** un modèle → {svg, w, h, desc} ; o : {w largeur, fs taille du texte, papier: true hors de l'app, pc(clé, nom, dessin)} */
    function dessinSvg(m0, o = {}) {
        const m = obj(m0), W = Math.max(220, Math.round(Number(o.w) || 520)), z = Math.max(10, Number(o.fs) || 14), P = {...(o.papier ? PAPIER : APP), ...obj(o.couleurs)}; if (!FORMES.includes(m.forme)) return null;
        const seen = new Map();
        const pc = o.pc || ((k, n, s) => (s ? `<g data-pc="${esc(k)}" data-pn="${esc(n)}">${s}</g>` : ''));
        const kle = (r, t) => { const b = `${r}:${plat(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x'}`, i = (seen.get(b) || 0) + 1; seen.set(b, i); return i > 1 ? `${b}-${i}` : b; };
        const texte = (x, y, lignes, {t = z, gras = false, c = P.encre, a = 'middle'} = {}) => arr(lignes).map((l, i) => `<text x="${q(x)}" y="${q(y + i * t * 1.22)}" font-size="${q(t)}"${gras ? ' font-weight="700"' : ''} text-anchor="${a}" fill="${c}">${esc(K.nb(l))}</text>`).join('');
        const trait = (x1, y1, x2, y2, {l = 2, c = P.encre, d = ''} = {}) => `<line x1="${q(x1)}" y1="${q(y1)}" x2="${q(x2)}" y2="${q(y2)}" stroke="${c}" stroke-width="${l}"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
        const fond = s => ({sur: [P.bleu, P.surBleu], prob: [P.clair, P.encre], mort: [P.noir, P.surEncre]}[s] || [P.fond, P.encre]);
        const cadre = (x, y, w, h, s = '') => { const [f] = fond(s), ray = s === 'exclu' ? Array.from({length: Math.max(1, Math.floor((w + h) / 7))}, (_, i) => { const k = (i + 1) * 7, x1 = Math.max(0, k - h), y1 = Math.min(h, k), x2 = Math.min(w, k), y2 = Math.max(0, k - w); return `M${q(x + x1)} ${q(y + y1)}L${q(x + x2)} ${q(y + y2)}`; }).join('') : '';
            return `<rect x="${q(x)}" y="${q(y)}" width="${q(w)}" height="${q(h)}" fill="${f}" stroke="${s === 'moi' ? P.bleu : P.encre}" stroke-width="${s === 'moi' ? 4 : 2}"${s === 'voir' ? ' stroke-dasharray="5 4"' : ''}/>${ray ? `<path d="${ray}" stroke="${P.gris}" stroke-width="1.2" fill="none"/>` : ''}`; };
        const haut = (b, w) => { const c = obj(b), a = coupe(c.t, w - 12, z, 3, true), p = coupe(c.p, w - 12, z * .86, 3); return {a, p, h: 14 + a.length * z * 1.22 + p.length * z * .86 * 1.22}; };
        /** une case : son titre en gras, son petit texte dessous ; h : la hauteur voulue */
        const boite = (x, y, w, h, b, r) => { const c = obj(b), M = haut(c, w), [, enc] = fond(c.s), y0 = y + (h - M.h) / 2 + 7 + z * .92;
            return pc(kle(r, c.t), String(c.t || r).slice(0, 80), cadre(x, y, w, h, c.s) + texte(x + w / 2, y0, M.a, {gras: true, c: enc}) + texte(x + w / 2, y0 + M.a.length * z * 1.22 - z * .06, M.p, {t: z * .86, c: enc})); };
        const titre = m.titre && !o.sansTitre ? coupe(m.titre, W - 4, z * 1.05, 2, true) : [], y0 = titre.length ? titre.length * z * 1.05 * 1.25 + 8 : 2;
        let s = titre.length ? pc('titre', T('Le titre'), texte(2, z * 1.02, titre, {t: z * 1.05, gras: true, a: 'start'})) : '', h = 0;
        const legende = (l, y) => { let x = 2, yy = y; const out = l.map(([e, t]) => { const w = 20 + large(t, z * .88) + 16; if (x + w > W && x > 2) { x = 2; yy += z * 1.5; } const r = pc(kle('legende', t), t, cadre(x, yy, 14, 14, e) + texte(x + 20, yy + 12, [t], {t: z * .88, a: 'start', c: P.gris})); x += w; return r; }).join(''); return [out, yy + 18]; };

        if (m.forme === 'frise') {
            const de = Math.round(Number(m.de)), a = Math.round(Number(m.a)); if (!(a >= de) || a - de > 400) return null;
            const n = a - de + 1, w = (W - 2) / n, H = Number(m.haut) || 28, etat = typeof m.etat === 'function' ? m.etat : y => obj(m.etat)[y] ?? '', used = new Set(); let c = '';
            for (let i = 0; i < n;) { const e = String(etat(de + i) || ''); used.add(e); let k = i + 1; while (k < n && w < 9 && String(etat(de + k) || '') === e) k++; // serré : une seule barre par suite d'années pareilles
                c += pc(kle('annee', String(de + i)), k - i > 1 ? `${de + i}–${de + k - 1}` : String(de + i), cadre(1 + i * w, y0, w * (k - i), H, e)); i = k; }
            let y = y0 + H + 6; const rep = arr(m.reperes).filter(r => Number(r.y) >= de && Number(r.y) <= a).sort((p, r) => p.y - r.y), rows = [];
            const poser = (x, t, an) => { const tw = Math.min(W * .46, Math.max(large(t, z * .84), 24)), li = coupe(t, tw + 2, z * .84, 3), lw = Math.max(...li.map(l => large(l, z * .84))), xx = Math.min(W - 1 - lw / 2, Math.max(1 + lw / 2, x)); let r = 0; while (rows[r] != null && rows[r] > xx - lw / 2 - 8) r++; rows[r] = xx + lw / 2; return {x, xx, r, li, an, t}; };
            const L = rep.map(r => poser(1 + (r.y - de + .5) * w, r.t ? `${r.y} : ${r.t}` : String(r.y), r.y)), nl = Math.max(1, ...L.map(r => r.li.length)), pas = nl * z * .84 * 1.22 + 6;
            s += c + L.map(r => pc(kle('repere', r.t), r.t, trait(r.x, y0 + H, r.x, y + 4 + r.r * pas, {l: 1.5}) + texte(r.xx, y + 4 + r.r * pas + z * .8, r.li, {t: z * .84}))).join('');
            if (L.length) y += 4 + (Math.max(...L.map(r => r.r)) + 1) * pas + 2;
            if (!L.length) { s += pc('bouts', T('Les années des deux bouts'), texte(2, y + z * .8, [String(de)], {t: z * .84, a: 'start'}) + texte(W - 2, y + z * .8, [String(a)], {t: z * .84, a: 'end'})); y += z * 1.3; }
            const lg = Object.entries(obj(m.legende)).filter(([e]) => used.has(e)); if (lg.length) { const [t, yy] = legende(lg, y + 4); s += t; y = yy; }
            h = y;
        } else if (m.forme === 'arbre') {
            const B = arr(m.branches).slice(0, 14), n = Math.max(1, B.length), g = 8, w = (W - 2 - g * (n - 1)) / n; if (w < 58) return dessinSvg({forme: 'chemin', titre: m.titre, l: [m.haut, ...B.flatMap(b => [b, ...arr(b.enfants).map(e => ({...e, t: `↳ ${e.t}`}))])], sansFleche: true}, o);
            const top = haut(m.haut, Math.min(W - 2, 260)), wt = Math.min(W - 2, 260); s += boite((W - wt) / 2, y0, wt, top.h, m.haut, 'tete');
            const y1 = y0 + top.h, y2 = y1 + 28, hb = Math.max(...B.map(b => haut(b, w).h), 0), cx = i => 1 + i * (w + g) + w / 2;
            if (B.length) s += pc('liens', T('Les traits de parenté'), trait(W / 2, y1, W / 2, y1 + 14) + (n > 1 ? trait(cx(0), y1 + 14, cx(n - 1), y1 + 14) : '') + B.map((_, i) => trait(cx(i), y1 + 14, cx(i), y2)).join(''));
            const prof = []; B.forEach((b, i) => { s += boite(1 + i * (w + g), y2, w, hb, b, 'branche'); let y = y2 + hb; arr(b.enfants).slice(0, 12).forEach(e => { const he = haut(e, w - 10).h; s += pc(kle('lien', e.t), T('Un trait de parenté'), trait(cx(i), y, cx(i), y + 10)) + boite(1 + i * (w + g) + 5, y + 10, w - 10, he, e, 'enfant'); y += 10 + he; }); prof.push(y); });
            h = Math.max(y1, ...prof) + 4;
        } else if (m.forme === 'echelle') {
            const G = arr(m.gauche).slice(0, 10), D = arr(m.droite).slice(0, 10), n = Math.max(G.length, D.length), wt = Math.min(W - 2, 280), top = haut(m.commun, wt), w = (W - 22) / 2, xs = [1, W - 1 - w];
            s += boite((W - wt) / 2, y0, wt, top.h, m.commun, 'commun'); const y1 = y0 + top.h + 26, hs = Array.from({length: n}, (_, i) => Math.max(...[G[i + G.length - n], D[i + D.length - n]].map(b => (b ? haut(b, w).h : 0)))); // les deux mariés sont en bas, à la même hauteur
            s += pc('liens', T('Les traits de parenté'), trait(W / 2, y0 + top.h, W / 2, y0 + top.h + 12) + trait(xs[0] + w / 2, y0 + top.h + 12, xs[1] + w / 2, y0 + top.h + 12));
            [G, D].forEach((L, c) => { let y = y1, from = y0 + top.h + 12; for (let i = 0; i < n; i++) { const b = L[i + L.length - n]; if (b) { s += pc(kle('lien', b.t), T('Un trait de parenté'), trait(xs[c] + w / 2, from, xs[c] + w / 2, y)) + boite(xs[c], y, w, hs[i], b, c ? 'droite' : 'gauche'); from = y + hs[i]; } y += hs[i] + 14; } });
            h = y1 + hs.reduce((a, b) => a + b + 14, 0) - 10;
        } else if (m.forme === 'cotes') {
            const wt = Math.min(W - 2, 280), c = m.centre ? haut(m.centre, wt) : {h: 0}, w = (W - 14) / 2, cols = [obj(m.gauche), obj(m.droite)], y1 = y0 + (c.h ? c.h + 14 : 0), fin = [];
            if (c.h) s += boite((W - wt) / 2, y0, wt, c.h, m.centre, 'centre');
            cols.forEach((k, i) => { const x = i ? W - 1 - w : 1, t = coupe(k.t, w - 6, z, 2, true); let y = y1; if (t.length) { s += pc(kle('cote', k.t), String(k.t), texte(x + w / 2, y + z, t, {gras: true})); y += t.length * z * 1.22 + 6; } arr(k.l).slice(0, 14).forEach(b => { const hb = haut(b, w).h; s += boite(x, y, w, hb, b, i ? 'droite' : 'gauche'); y += hb + 6; }); fin.push(y); });
            h = Math.max(...fin) + 2;
        } else if (m.forme === 'plan') {
            const w = (W - 2) / 3, cote = [['nord', 1, 0], ['ouest', 0, 1], ['centre', 1, 1], ['est', 2, 1], ['sud', 1, 2]], ligne = r => Math.max(56, ...cote.filter(x => x[2] === r).map(x => haut(m[x[0]], w).h)), hs = [ligne(0), ligne(1), ligne(2)];
            s += cote.map(([k, c, r]) => boite(1 + c * w, y0 + hs.slice(0, r).reduce((a, b) => a + b, 0), w, hs[r], {...obj(m[k]), s: obj(m[k]).s ?? (k === 'centre' ? 'sur' : '')}, k)).join('');
            s += pc('nord-fleche', T('Le nord'), texte(W - 14, y0 + z * 1.1, ['N'], {gras: true}) + `<path d="M${q(W - 14)} ${q(y0 + z * 1.3)}v22m-5 -16l5 -6l5 6" stroke="${P.encre}" stroke-width="2" fill="none"/>`); h = y0 + hs[0] + hs[1] + hs[2] + 2;
        } else if (m.forme === 'barres') {
            const L = arr(m.l).slice(0, 60), max = Math.max(1, ...L.map(x => Number(x.v) || 0)), lw = Math.min(W * .42, Math.max(40, ...L.map(x => large(x.t, z)))) + 6, vt = x => String(x.vt ?? (x.v ? K.nf(x.v) : '')), vw = Math.max(20, ...L.map(x => large(vt(x), z * .9))) + 6, bw = Math.max(20, W - lw - vw - 4); let y = y0;
            L.forEach(x => { const t = coupe(x.t, lw - 6, z, 2, x.s === 'moi'), hh = Math.max(24, t.length * z * 1.22 + 4), v = Number(x.v) || 0; s += pc(kle('barre', x.t), String(x.t), texte(1, y + hh / 2 + z * .35 - (t.length - 1) * z * .61, t, {a: 'start', gras: x.s === 'moi'}) + cadre(lw, y + hh / 2 - 9, v ? Math.max(3, bw * v / max) : bw, 18, v ? (x.s && x.s !== 'moi' ? x.s : 'sur') : 'voir') + texte(lw + (v ? Math.max(3, bw * v / max) : bw) + 6, y + hh / 2 + z * .32, [vt(x)], {t: z * .9, a: 'start'})); y += hh + 6; }); h = y;
        } else if (m.forme === 'chemin') {
            const L = arr(m.l).filter(Boolean).slice(0, 40), w = Math.min(W - 2, 460), x = 1; let y = y0;
            L.forEach((b, i) => { const t = {...obj(b), t: [b.y, b.t].filter(v => v != null && v !== '').join(' · ')}, hb = haut(t, w).h; if (i) { s += m.sansFleche ? '' : pc(kle('fleche', String(i)), T('Une flèche'), `<path d="M${q(x + 26)} ${q(y)}v16m-5 -6l5 6l5 -6" stroke="${P.encre}" stroke-width="2" fill="none"/>`); y += m.sansFleche ? 6 : 18; } s += boite(x, y, w, hb, t, 'etape'); y += hb; }); h = y + 2;
        } else if (m.forme === 'courbe') {
            const L = arr(m.l).filter(x => Number.isFinite(Number(x.y))).sort((a, b) => a.y - b.y).slice(0, 200); if (!L.length) return null; const max = Math.max(1, ...L.map(x => Number(x.v) || 0)), H = Number(m.haut) || 120, y1 = y0 + z * 1.4, d = L[0].y, f = L[L.length - 1].y, X = y => 18 + (f > d ? (y - d) / (f - d) : .5) * (W - 36), Y = v => y1 + H - H * v / max;
            const ok = L.filter(x => x.v !== '' && x.v != null); s += pc('axe', T('La ligne du bas'), trait(1, y1 + H, W - 1, y1 + H)) + pc('ligne', T('La courbe'), `<polyline points="${ok.map(x => `${q(X(x.y))},${q(Y(Number(x.v)))}`).join(' ')}" fill="none" stroke="${P.bleu}" stroke-width="3"/>`); let fin = -99, finB = -99;
            L.forEach(x => { const cx = X(x.y), v = Number(x.v) || 0, vt = String(x.vt ?? (x.v === '' || x.v == null ? '' : K.nf(x.v))), wv = large(vt, z * .84), wy = large(String(x.y), z * .84); const a = cx - wv / 2 > fin + 4, b = cx - wy / 2 > finB + 5; if (a) fin = cx + wv / 2; if (b) finB = cx + wy / 2;
                s += pc(kle('point', String(x.y)), String(x.y), (x.v === '' || x.v == null ? '' : `<rect x="${q(cx - 5)}" y="${q(Y(v) - 5)}" width="10" height="10" fill="${x.s === 'mort' ? P.noir : x.s ? P.bleu : P.fond}" stroke="${P.encre}" stroke-width="2"/>${a ? texte(cx, Y(v) - 10, [vt], {t: z * .84}) : ''}`) + (b ? texte(cx, y1 + H + z * 1.05, [String(x.y)], {t: z * .84}) : '')); }); h = y1 + H + z * 1.5;
        } else {
            const w = Number(m.w) || W, hh = Number(m.h) || 200, k = W / w; let i = ''; try { i = m.svg({pc, boite, texte, trait, cadre, C: P, w, h: hh}) || ''; } catch (_) { i = ''; }
            s += `<g transform="translate(0 ${q(y0)})${k < 1 ? ` scale(${q(k * 100) / 100})` : ''}">${i}</g>`; h = y0 + hh * Math.min(1, k);
        }
        const desc = String(m.desc || m.titre || T('Petit dessin')); h = Math.ceil(h);
        return {w: W, h, desc, inner: s, svg: `<svg class="apa-svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="${esc(desc)}" font-family="inherit">${s}</svg>`};
    }
    return {FORMES, ETATS, dessinSvg, largeurTexte: large, couperTexte: coupe, PAPIER};
});
