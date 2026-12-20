/* LCNDA — 📈 le PROFIL D'ALTITUDE (distance en bas, altitude à gauche), mis en commun :
 *  · 🥾 Parcours GPS des Diagrammes (heritage-diagram-cartes-plus9.js, sorte « gpstrack ») : son profil sous la carte ;
 *  · 📈 Profil du relief le long d'un trait, dans 🖌 Carte à dessiner (heritage-carte-libre-qgis2-ui.js).
 *  Pur calcul et texte SVG (pas de fenêtre) : utilisable dans Node pour les essais.
 *  API : window.LCNDA_EXT.profilAltitude = {niceStep, stats, svg}
 *   · stats(out) → {km, up, down, min, max} : out = [{d (km), e (m)}] ; D+ / D− additionnés pas à pas (les trous sont sautés) ;
 *   · svg(prof, o) → le groupe SVG du profil. prof = [{t: {i, color}, out: [{d, e, v?}]}] ;
 *     o = {x0, y0, pw, ph, fs, lw, text(x, y, s, {size, anchor, weight, fill}), title, fmt(v), colAt(t, v), cursor(t) → km | null,
 *          r1, r2, clamp, attr: 'data-p9-profile', lineAttr: 'data-p9-prof', cursorAttr: 'data-p9-pcursor'}.
 *  Essais : tests/test-diagramme-cartes-plus9.js (le parcours GPS), tests/test-carte-libre-qgis2.js (le profil du relief).
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R1 = v => Math.round((Number.isFinite(v) ? v : 0) * 10) / 10, R2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const CLAMP = (v, a, b) => Math.max(a, Math.min(b, v));
    /** une couleur sûre dans un attribut (#hex, nom, rgb()) : jamais de guillemet venu d'un réglage */
    const COL = c => (/^(#[0-9a-f]{3,8}|[a-z]{3,20}|rgba?\([\d.,\s%]+\))$/i.test(String(c ?? '')) ? String(c) : '#2f6bff');
    /** un pas « rond » (1, 2, 2,5, 5 × 10ⁿ) pour n graduations environ */
    const niceStep = (span, n) => { const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw || 1))); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw) || 10 * p; };
    /** les chiffres d'un profil : longueur, D+ et D−, altitudes la plus basse et la plus haute */
    function stats(out) {
        let up = 0, down = 0, min = Infinity, max = -Infinity, prev = null;
        (out || []).forEach(x => { if (!Number.isFinite(x?.e)) return; if (x.e < min) min = x.e; if (x.e > max) max = x.e; if (prev !== null) { const d = x.e - prev; if (d > 0) up += d; else down -= d; } prev = x.e; });
        const km = out?.length ? Number(out[out.length - 1].d) || 0 : 0;
        return {km, up, down, min: Number.isFinite(min) ? min : null, max: Number.isFinite(max) ? max : null};
    }
    /** le profil (le même dessin que celui du parcours GPS : fond gris, graduations, aire légère, trait coloré, curseur) */
    function svg(prof, o) {
        const r1 = o.r1 || R1, r2 = o.r2 || R2, clamp = o.clamp || CLAMP, T = o.text, fmt = o.fmt || (v => String(v));
        const {x0, y0, pw, ph, fs} = o, lw = o.lw || 2, colAt = o.colAt || (t => t.color);
        const attr = o.attr || 'data-p9-profile', lineAttr = o.lineAttr || 'data-p9-prof', cursorAttr = o.cursorAttr || 'data-p9-pcursor';
        const all = prof.flatMap(p => p.out.map(x => x.e)).filter(Number.isFinite); if (!all.length) return '';
        const eLo = Math.min(...all), eHi = Math.max(...all), dMax = Math.max(...prof.map(p => p.out[p.out.length - 1]?.d || 0)) || 1;
        const es = niceStep(Math.max(10, eHi - eLo), 4), yLo = Math.floor(eLo / es) * es, yHi = Math.max(yLo + es, Math.ceil(eHi / es) * es), X = d => x0 + d / dMax * pw, Y = e => y0 + ph - (e - yLo) / (yHi - yLo) * ph;
        let s = `<g ${attr}="${prof.length}">${T(0, y0 - fs * 1.1, o.title || '', {size: fs * .85, weight: 700})}<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(pw)}" height="${r1(ph)}" fill="#f6f7f9" stroke="#c8cdd3" stroke-width=".6"/>`;
        for (let e = yLo; e <= yHi + 1e-9; e += es) s += `<line x1="${r1(x0)}" x2="${r1(x0 + pw)}" y1="${r1(Y(e))}" y2="${r1(Y(e))}" stroke="#dde1e6" stroke-width=".6"/>${T(x0 - 4, Y(e), `${fmt(e)} m`, {size: fs * .62, anchor: 'end', fill: '#555'})}`;
        const ds = niceStep(dMax, 6); for (let d = 0; d <= dMax + 1e-9; d += ds) s += `<line x1="${r1(X(d))}" x2="${r1(X(d))}" y1="${r1(y0 + ph)}" y2="${r1(y0 + ph + 3)}" stroke="#888"/>${T(X(d), y0 + ph + fs * .8, `${fmt(d)} km`, {size: fs * .62, anchor: 'middle', fill: '#555'})}`;
        prof.forEach(({t, out}) => {
            const pts = out.filter(x => Number.isFinite(x.e)); if (pts.length < 2) return;
            s += `<path d="M${r1(X(pts[0].d))},${r1(y0 + ph)}${pts.map(x => `L${r1(X(x.d))},${r1(Y(x.e))}`).join('')}L${r1(X(pts[pts.length - 1].d))},${r1(y0 + ph)}Z" fill="${COL(t.color)}" fill-opacity=".14"/>`;
            let run = '', cur = null; const flush = () => { if (run) s += `<path ${lineAttr}="${t.i}" d="${run}" fill="none" stroke="${COL(cur)}" stroke-width="${r2(clamp(lw * .7, 1.2, 3))}" stroke-linejoin="round"/>`; };
            pts.forEach((x, i) => { const c = colAt(t, x.v), q = `${r1(X(x.d))},${r1(Y(x.e))}`; if (c !== cur) { if (run) { run += 'L' + q; flush(); } cur = c; run = 'M' + q; } else run += (i ? 'L' : 'M') + q; }); flush();
        });
        if (o.cursor) prof.forEach(({t}) => { const km = o.cursor(t); if (km === null || km === undefined || !Number.isFinite(km)) return; const x = X(Math.min(dMax, km)); s += `<line ${cursorAttr}="${t.i}" x1="${r1(x)}" x2="${r1(x)}" y1="${r1(y0)}" y2="${r1(y0 + ph)}" stroke="${COL(t.color)}" stroke-width="1.6" stroke-dasharray="3 2"/>`; });
        return s + '</g>';
    }
    const api = {niceStep, stats, svg};
    ext.profilAltitude = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
