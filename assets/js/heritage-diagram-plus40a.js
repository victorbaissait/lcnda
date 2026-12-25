/* LCNDA — ＋ Diagrammes « plus 40 » (première moitié : 20 sortes ; mêmes outils que le lot 17 : ext.diagramLot17.H) :
 *  Statistiques (groupe « Statistiques ») :
 *   🚦 controlchart — Graphique de contrôle : la moyenne, les limites ±3σ (ou ±2σ ; écart type, ou étendue mobile), les points hors limites ;
 *   📉 olsband      — Droite de tendance avec marge d'erreur : moindres carrés, bande de confiance à 95 % (Student), équation et R² ;
 *   🔵 corrmatrix   — Matrice de corrélation : des ronds colorés, Pearson ou Spearman (rangs) ;
 *   🧭 pcabiplot    — Carte des ressemblances (ACP) : calculée ici (Jacobi), les individus en points, les variables en flèches, % de variance ;
 *   🌲 forestplot   — Diagramme en forêt : estimations et intervalles alignés, une ligne de référence (échelle log possible) ;
 *   🌧 raincloud    — Nuage de pluie : demi-violon (noyau de Gauss), points éparpillés, boîte à moustaches ;
 *   🧩 decompose    — Décomposition d'une série : tendance (moyenne mobile centrée), saison, reste, en 4 panneaux ; période trouvée seule ;
 *   ⬢ hexbin       — Nuage en alvéoles : les points comptés par hexagone ;
 *   🔔 qqplot       — Comparer à la courbe en cloche : diagramme quantile-quantile face à la loi normale ;
 *   🎯 bullseye     — Cible : des anneaux, chaque élément placé selon sa note et coloré selon sa catégorie.
 *  Formes (groupe « Formes ») : 🌸 dataflowers, 🌳 pythagoras, ⭕ radialline, 🍩 radialheat, 🕛 clock24, 🔼 steppyramid,
 *   ⚛ periodicany (la mise en page du tableau périodique de heritage-diagram-nouveaux5.js : ext.diagramNouveaux5.cell), 🧊 isobars.
 *  Cartes : 〰 isolinemap (lignes d'égale valeur : l'interpolation et les courbes de heritage-diagram-cartes-plus7.js, P7.idw et P7.contours),
 *   🧲 flowfield (champ de flèches : la direction dominante des départs, case par case) ; fond : ext.diagramLoinDe.kit ; habillage : ext.mapHabillage.
 * « Partir des données » : la base (anim_people, sans fiche confidentielle ; un vivant n'est jamais pris). Rien ne part sur Internet.
 * Mode consultation et invités du wifi : on regarde seulement (rien d'enregistré). Les derniers choix d'allure de chaque sorte :
 * « genealogie-diagram-plus40a » (💾 Réglages enregistrés). Essai : tests/test-diagrammes-plus40a.js. API : LCNDA_EXT.diagramPlus40a.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS;
    const {i18n, num, color, clamp, r1, r2, fmt, fmtV, axFmt, textW, cut, T, tip, rowsOf, str, C, empty, fold, mix, contrast, pick, rnd, INK, MUTED, LINE, ticks, wrap, lines, base, rootOf, sosaOf, appOf, PALETTE_OPT} = L17.H;
    const LS_KEY = 'genealogie-diagram-plus40a', RAD = Math.PI / 180, ok = Number.isFinite;
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const pt = (x, y) => `${r1(x)} ${r1(y)}`;
    const polar = (cx, cy, r, aDeg) => [cx + r * Math.cos(aDeg * RAD), cy + r * Math.sin(aDeg * RAD)];
    const MSHORT = () => ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'].map(m => i18n(m));
    const div = (t, c0, c1) => (t < 0 ? mix('#ffffff', c0, Math.min(1, -t)) : mix('#ffffff', c1, Math.min(1, t)));
    const yw = v => fmt(Math.round(v), 0).replace(/\s/g, '');
    const ymd = v => ext.diagramPousses?.ymd?.(v) || null;
    const sq = (x, y, s, fill, extra = '') => `<rect x="${r1(x - s / 2)}" y="${r1(y - s / 2)}" width="${r1(s)}" height="${r1(s)}" fill="${fill}"${extra}/>`;

    /* ═════════ outils communs ═════════ */
    /** un cadre x/y avec ses graduations : {x(v), y(v), svg, L, top, pw, ph, lo, hi, bottom} */
    function plot(W, fs, xa, xb, ya, yb, {h = 220, xFmt = axFmt([xa, xb]), yFmt = fmtV, yn = 5, noX = false, top = fs * .6} = {}) {
        const ty = ticks(ya, yb, yn), lo = ty.lo, hi = ty.hi, tx = ticks(xa, xb, W < 500 ? 4 : 7);
        const L = Math.max(fs * 2, ...ty.ticks.map(v => textW(yFmt(v), fs * .72))) + fs * .6, ph = h, pw = Math.max(40, W - L - fs * .8);
        const x = v => L + (v - xa) / ((xb - xa) || 1) * pw, y = v => top + ph - (v - lo) / ((hi - lo) || 1) * ph;
        let s = `<rect x="${r1(L)}" y="${r1(top)}" width="${r1(pw)}" height="${r1(ph)}" fill="none" stroke="${LINE}"/>`;
        ty.ticks.forEach(v => { s += `<line x1="${r1(L)}" x2="${r1(L + pw)}" y1="${r1(y(v))}" y2="${r1(y(v))}" stroke="${LINE}" stroke-width=".6"/>` + T(L - fs * .3, y(v), yFmt(v), {anchor: 'end', size: fs * .72, fill: MUTED}); });
        if (!noX) tx.ticks.filter(v => v >= xa - 1e-9 && v <= xb + 1e-9).forEach(v => { s += `<line x1="${r1(x(v))}" x2="${r1(x(v))}" y1="${r1(top + ph)}" y2="${r1(top + ph + fs * .3)}" stroke="${INK}"/>` + T(x(v), top + ph + fs * .9, xFmt(v), {size: fs * .72, fill: MUTED}); });
        s += `<line x1="${r1(L)}" x2="${r1(L + pw)}" y1="${r1(top + ph)}" y2="${r1(top + ph)}" stroke="${INK}"/><line x1="${r1(L)}" x2="${r1(L)}" y1="${r1(top)}" y2="${r1(top + ph)}" stroke="${INK}"/>`;
        return {x, y, svg: s, L, top, pw, ph, lo, hi, bottom: top + ph + fs * 1.7};
    }
    const axisName = (G, fs, xl, yl) => (xl ? T(G.L + G.pw / 2, G.bottom + fs * .1, xl, {size: fs * .75, weight: 700}) : '') + (yl ? T(G.L, G.top - fs * .05, yl, {anchor: 'start', size: fs * .72, weight: 700, fill: MUTED}) : '');
    const sentence = (W, y, s, fs) => lines(W / 2, y, wrap(s, W * .95, fs * .78, 2), fs * .78, {fill: MUTED});

    /* ═════════ calculs ═════════ */
    const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
    const sdev = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); };
    const quant = (s, p) => { if (!s.length) return NaN; const h = (s.length - 1) * p, i = Math.floor(h); return s[i] + (s[Math.min(s.length - 1, i + 1)] - s[i]) * (h - i); };
    /** l'inverse de la loi normale (Acklam, erreur < 1,2e-9) */
    function qnorm(p) {
        if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
        const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
            c = [-.007784894002430293, -.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [.007784695709041462, .3224671290700398, 2.445134137142996, 3.754408661907416], pl = .02425;
        if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
        if (p > 1 - pl) return -qnorm(1 - p);
        const q = p - .5, r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    /** le quantile à 97,5 % de la loi de Student (table jusqu'à 10 degrés, puis Cornish-Fisher) */
    const TT = [NaN, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228];
    const tq = df => (df < 1 ? NaN : df <= 10 ? TT[Math.floor(df)] : (z => z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df * df) + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3))(1.959964));
    /** 🚦 les limites de contrôle */
    function control(vals, {method = '', k = 3} = {}) {
        const m = mean(vals), sd = method === 'mr' && vals.length > 1 ? mean(vals.slice(1).map((v, i) => Math.abs(v - vals[i]))) / 1.128 : sdev(vals);
        const ucl = m + k * sd, lcl = m - k * sd; return {mean: m, sd, ucl, lcl, out: vals.map((v, i) => (v > ucl + 1e-12 || v < lcl - 1e-12 ? i : -1)).filter(i => i >= 0)};
    }
    /** 📉 la droite des moindres carrés : y = a + b·x, R², et la demi-largeur de la bande à 95 % en x */
    function ols(xs, ys) {
        const n = xs.length, mx = mean(xs), my = mean(ys); let sxx = 0, sxy = 0, syy = 0;
        for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); syy += (ys[i] - my) ** 2; }
        const b = sxx ? sxy / sxx : 0, a = my - b * mx, sse = xs.reduce((s, x, i) => s + (ys[i] - a - b * x) ** 2, 0), r2_ = syy ? 1 - sse / syy : 1, s = n > 2 ? Math.sqrt(sse / (n - 2)) : 0, t = tq(n - 2);
        return {a, b, r2: r2_, n, s, mx, sxx, band: (x, pred = false) => (n > 2 && sxx ? t * s * Math.sqrt((pred ? 1 : 0) + 1 / n + (x - mx) ** 2 / sxx) : 0)};
    }
    const pearson = (x, y) => { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return b && c ? a / Math.sqrt(b * c) : NaN; };
    const ranks = v => { const ix = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = new Array(v.length); for (let i = 0; i < ix.length;) { let j = i; while (j + 1 < ix.length && ix[j + 1][0] === ix[i][0]) j++; for (let k = i; k <= j; k++) r[ix[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
    const spearman = (x, y) => pearson(ranks(x), ranks(y));
    /** les valeurs et vecteurs propres d'une matrice symétrique (Jacobi), du plus grand au plus petit */
    function eigSym(M) {
        const n = M.length, a = M.map(r => r.slice()), V = a.map((_, i) => a.map((__, j) => +(i === j)));
        for (let sw = 0; sw < 80; sw++) { let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] ** 2; if (off < 1e-22) break;
            for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) { if (Math.abs(a[p][q]) < 1e-300) continue;
                const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
                for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
                for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
                for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; } } }
        const idx = [...Array(n).keys()].sort((i, j) => a[j][j] - a[i][i]);
        return {values: idx.map(i => Math.max(0, a[i][i])), vectors: idx.map(i => { const v = V.map(r => r[i]), big = v.reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0); return big < 0 ? v.map(x => -x) : v; })};
    }
    /** 🧭 l'ACP : X = lignes × variables (complètes) ; scale = centrer-réduire (corrélations), sinon covariances */
    function pca(X, {scale = true} = {}) {
        const n = X.length, p = X[0]?.length || 0, mu = Array.from({length: p}, (_, j) => mean(X.map(r => r[j]))), sd = Array.from({length: p}, (_, j) => sdev(X.map(r => r[j])) || 1);
        const Z = X.map(r => r.map((v, j) => (v - mu[j]) / (scale ? sd[j] : 1))), Cm = Array.from({length: p}, (_, i) => Array.from({length: p}, (__, j) => Z.reduce((s, r) => s + r[i] * r[j], 0) / Math.max(1, n - 1)));
        const E = eigSym(Cm), tot = E.values.reduce((s, v) => s + v, 0) || 1;
        return {values: E.values, vectors: E.vectors, pct: E.values.map(v => v / tot * 100), scores: Z.map(r => E.vectors.map(v => r.reduce((s, x, j) => s + x * v[j], 0)))};
    }
    /** 🧩 la période d'une série : le plus haut pic de l'autocorrélation (après avoir retiré la droite) */
    function detectPeriod(v, maxP) {
        const n = v.length, xs = v.map((_, i) => i), f = ols(xs, v), d = v.map((y, i) => y - f.a - f.b * i), vr = d.reduce((s, x) => s + x * x, 0) || 1, M = Math.min(maxP || Math.floor(n / 2), Math.floor(n / 2));
        const ac = [1]; for (let k = 1; k <= M; k++) { let s = 0; for (let i = 0; i + k < n; i++) s += d[i] * d[i + k]; ac.push(s / vr); }
        let best = 0, bv = .15; for (let k = 2; k < M; k++) if (ac[k] > ac[k - 1] && ac[k] >= ac[k + 1] && ac[k] > bv) { best = k; bv = ac[k]; } return best;
    }
    /** 🧩 tendance (moyenne mobile centrée, 2×p si p est pair), saison (moyenne par phase, centrée), reste */
    function decompose(v, p) {
        const n = v.length, tr = new Array(n).fill(NaN), h = Math.floor(p / 2);
        for (let i = h; i < n - h; i++) { if (p % 2) { let s = 0; for (let k = -h; k <= h; k++) s += v[i + k]; tr[i] = s / p; } else { if (i - h < 0 || i + h >= n) continue; let s = (v[i - h] + v[i + h]) / 2; for (let k = -h + 1; k < h; k++) s += v[i + k]; tr[i] = s / p; } }
        const ph = Array.from({length: p}, () => []); v.forEach((y, i) => { if (ok(tr[i])) ph[i % p].push(y - tr[i]); });
        const sm = ph.map(a => (a.length ? mean(a) : 0)), c = mean(sm), se = sm.map(x => x - c);
        return {trend: tr, seasonal: v.map((_, i) => se[i % p]), season: se, rest: v.map((y, i) => (ok(tr[i]) ? y - tr[i] - se[i % p] : NaN))};
    }
    /** ⬢ l'hexagone (pointe en haut) qui contient (x, y) : [colonne, ligne, cx, cy] (comme d3-hexbin) */
    function hexOf(x, y, r) {
        const dx = r * Math.sqrt(3), dy = r * 1.5, py = y / dy; let pj = Math.round(py); const px = x / dx - (pj & 1) / 2; let pi = Math.round(px); const py1 = py - pj;
        if (Math.abs(py1) * 3 > 1) { const px1 = px - pi, pi2 = pi + (px < pi ? -1 : 1) / 2, pj2 = pj + (py < pj ? -1 : 1), px2 = px - pi2, py2 = py - pj2; if (px1 * px1 + py1 * py1 > px2 * px2 + py2 * py2) { pi = pi2 + (pj & 1 ? 1 : -1) / 2; pj = pj2; } }
        return [pi, pj, (pi + (pj & 1) / 2) * dx, pj * dy];
    }
    const kde = (vals, bw, at) => vals.reduce((s, v) => s + Math.exp(-(((at - v) / bw) ** 2) / 2), 0) / (vals.length * bw * Math.sqrt(2 * Math.PI));
    const silver = s => { const q = quant(s, .75) - quant(s, .25), sd = sdev(s), m = Math.min(sd, q / 1.34 || sd) || sd || 1; return 1.06 * m * Math.pow(s.length, -.2); };
    /** une heure écrite (7:30, 7 h 30, 7h, 7.5) → minutes */
    const minOf = v => { const s = String(v ?? '').trim().toLowerCase(); let m = s.match(/^(\d{1,2})\s*(?:[:h]\s*(\d{1,2})?)?$/); if (m) { const h = +m[1], mi = +(m[2] || 0); return h <= 24 && mi < 60 ? h * 60 + mi : NaN; } const n = num(s); return ok(n) && n >= 0 && n <= 24 ? n * 60 : NaN; };
    const hhmm = m => `${Math.floor(m / 60) % 24} h ${String(Math.round(m % 60)).padStart(2, '0')}`;

    /* ═════════ 💾 les derniers choix d'allure (Réglages enregistrés) ═════════ */
    const saved = k => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v[k] === 'object' && !Array.isArray(v[k]) ? v[k] : {}; } catch (_) { return {}; } };
    const withSaved = (k, s) => ({...s, o: {...(s.o || {}), ...saved(k)}});
    const STYLE_T = new Set(['color', 'select', 'check', 'range']);
    function keep(k, api) {
        if (kiosk()) return;
        try { const o = api.spec().o || {}, out = {}; (K[k]?.options || []).forEach(x => { if (STYLE_T.has(x.type) && !/^hb/.test(x.k) && o[x.k] !== undefined && o[x.k] !== '') out[x.k] = o[x.k]; });
            const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; all[k] = out; localStorage.setItem(LS_KEY, JSON.stringify(all)); } catch (_) {}
    }

    /* ═════════ la famille dans la base (jamais un vivant, jamais une fiche confidentielle) ═════════ */
    async function fam() { const D = await base(), P = D.people.filter(p => !D.isLiving(p)), ok1 = new Set(P.map(p => p.id)); return {D, P, ev: D.events.filter(e => ok1.has(e[0])), ok1}; }
    const nothing = () => new Error(i18n('Rien à compter dans ta base.'));
    const deathAges = P => P.filter(p => ok(p.by) && ok(p.dy) && p.dy >= p.by && p.dy - p.by < 120);
    function marrAges(D, P) { const ok1 = new Set(P.map(p => p.id)), out = []; D.couples.forEach(([a, b, y, pl]) => [a, b].forEach(id => { const p = D.byId.get(id); if (ok1.has(id) && p && ok(p.by) && ok(y) && y - p.by >= 12 && y - p.by < 90) out.push({p, y, age: y - p.by, pl}); })); return out; }
    const surnameOf = p => String(p.l || '').toUpperCase().trim();

    /* ═════════ 🚦 Graphique de contrôle ═════════ */
    function controlchart(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec).map(r => ({x: str(r.x, 30), v: num(r.value)})).filter(p => ok(p.v));
        if (P.length < 3) return empty(W, fs, 'Ajoute au moins trois mesures dans l’ordre : un repère (année, mois…) et la valeur.');
        const k = String(o.k) === '2' ? 2 : 3, Cc = control(P.map(p => p.v), {method: o.method, k}), cL = color(o.lineColor, '#2a6fdb'), cO = color(o.outColor, '#d62728'), cLim = color(o.limitColor, '#c0392b');
        const lo = Math.min(Cc.lcl, ...P.map(p => p.v)), hi = Math.max(Cc.ucl, ...P.map(p => p.v)), G = plot(W, fs, 0, P.length - 1, lo, hi === lo ? lo + 1 : hi, {h: clamp(W * .45, 160, 320), noX: true});
        const X = i => G.x(i);
        let svg = G.svg; const step = Math.max(1, Math.ceil(P.length / (W < 500 ? 5 : 10)));
        P.forEach((p, i) => { if (i % step === 0 || i === P.length - 1) svg += T(X(i), G.top + G.ph + fs * .9, cut(p.x || String(i + 1), G.pw / Math.ceil(P.length / step) * 1.6, fs * .7), {size: fs * .7, fill: MUTED}); });
        if (o.zones !== false) [1, 2].forEach(z => { if (z >= k) return; const a = G.y(Cc.mean + z * Cc.sd), b = G.y(Cc.mean - z * Cc.sd); svg += `<rect x="${r1(G.L)}" y="${r1(a)}" width="${r1(G.pw)}" height="${r1(Math.max(0, b - a))}" fill="${cL}" fill-opacity=".07"/>`; });
        const hl = (v, c, lab, dash, key) => `<line data-p4-limit="${key}" data-v="${r2(v)}" x1="${r1(G.L)}" x2="${r1(G.L + G.pw)}" y1="${r1(G.y(v))}" y2="${r1(G.y(v))}" stroke="${c}" stroke-width="1.6"${dash ? ' stroke-dasharray="6 4"' : ''}/>` + T(G.L + G.pw - 2, G.y(v) - fs * .5, lab, {anchor: 'end', size: fs * .7, weight: 700, fill: c});
        svg += hl(Cc.ucl, cLim, i18n('Limite haute {v}', {v: fmtV(Cc.ucl)}), true, 'ucl') + hl(Cc.lcl, cLim, i18n('Limite basse {v}', {v: fmtV(Cc.lcl)}), true, 'lcl') + hl(Cc.mean, INK, i18n('Moyenne {v}', {v: fmtV(Cc.mean)}), false, 'mean');
        svg += `<polyline points="${P.map((p, i) => pt(X(i), G.y(p.v))).join(' ')}" fill="none" stroke="${cL}" stroke-width="1.8"/>`;
        const out = new Set(Cc.out);
        P.forEach((p, i) => { const bad = out.has(i); svg += `<g data-p4-pt="${i}"${bad ? ' data-p4-out="1"' : ''}>${tip(`${p.x || i + 1} : ${fmtV(p.v)}${bad ? ' — ' + i18n('hors limites') : ''}`)}${bad ? `<circle cx="${r1(X(i))}" cy="${r1(G.y(p.v))}" r="6.5" fill="${cO}" stroke="${INK}" stroke-width="1"/>` : sq(X(i), G.y(p.v), 5, cL)}</g>`; });
        const sum = i18n('{n} points hors limites sur {t} · écart type {s}', {n: String(out.size), t: String(P.length), s: fmtV(Cc.sd)});
        svg += sentence(W, G.bottom + fs * .5, sum, fs);
        return {h: G.bottom + fs * 2.2, svg, legend: [{label: i18n('Les mesures'), color: cL}, {label: i18n('Limites à ±{k} écarts types', {k: String(k)}), color: cLim}, {label: i18n('Hors limites'), color: cO}], desc: sum};
    }
    const sampleControl = () => { const r = rnd('controle'), rows = []; for (let y = 1850; y <= 1899; y++) { let v = 31 + (r() - .5) * 8; if (y === 1871) v = 50; if (y === 1885) v = 14; rows.push({x: String(y), value: String(Math.round(v))}); }
        return {o: {title: i18n('Les naissances de la paroisse, année par année (exemple inventé)')}, rows}; };
    async function controlFrom(spec, key) {
        const {P} = await fam(), rows = [];
        if (key === 'births') { const m = new Map(); P.forEach(p => { if (ok(p.by)) m.set(p.by, (m.get(p.by) || 0) + 1); }); if (m.size < 3) throw nothing(); const ys = [...m.keys()].sort((a, b) => a - b), a = Math.max(ys[0], ys.at(-1) - 120);
            for (let y = a; y <= ys.at(-1); y++) rows.push({x: String(y), value: String(m.get(y) || 0)}); }
        else { const m = new Map(); deathAges(P).forEach(p => { const d = Math.floor(p.by / 10) * 10; if (!m.has(d)) m.set(d, []); m.get(d).push(p.dy - p.by); }); [...m.keys()].sort((a, b) => a - b).forEach(d => rows.push({x: `${d}`, value: String(r1(mean(m.get(d))))})); }
        if (rows.length < 3) throw nothing();
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'births' ? 'Les naissances de ma base, année par année' : 'L’âge moyen au décès, par décennie de naissance')}};
    }

    /* ═════════ 📉 Droite de tendance avec marge d'erreur ═════════ */
    function olsband(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec).map(r => ({x: num(r.x), y: num(r.y), n: str(r.label, 60)})).filter(p => ok(p.x) && ok(p.y));
        if (P.length < 3 || new Set(P.map(p => p.x)).size < 2) return empty(W, fs, 'Ajoute au moins trois points (X et Y), avec au moins deux X différents.');
        const f = ols(P.map(p => p.x), P.map(p => p.y)), pred = o.band === 'pred', xa = Math.min(...P.map(p => p.x)), xb = Math.max(...P.map(p => p.x));
        const N = 40, xs = Array.from({length: N + 1}, (_, i) => xa + (xb - xa) * i / N), up = xs.map(x => f.a + f.b * x + f.band(x, pred)), dn = xs.map(x => f.a + f.b * x - f.band(x, pred));
        const lo = Math.min(...dn, ...P.map(p => p.y)), hi = Math.max(...up, ...P.map(p => p.y)), cP = color(o.pointColor, '#4e79a7'), cL = color(o.lineColor, '#d62728'), cB = color(o.bandColor, '#d62728');
        const G = plot(W, fs, xa, xb, lo, hi === lo ? lo + 1 : hi, {h: clamp(W * .5, 170, 340), xFmt: o.years === false ? fmtV : yw});
        let svg = G.svg;
        if (o.showBand !== false && P.length > 2) svg += `<path data-p4-band="${pred ? 'pred' : 'conf'}" d="M${xs.map((x, i) => pt(G.x(x), G.y(up[i]))).join('L')}L${xs.map((x, i) => pt(G.x(x), G.y(dn[i]))).reverse().join('L')}Z" fill="${cB}" fill-opacity=".16" stroke="${cB}" stroke-opacity=".5" stroke-dasharray="3 3"/>`;
        P.forEach((p, i) => { svg += `<circle data-p4-pt="${i}" cx="${r1(G.x(p.x))}" cy="${r1(G.y(p.y))}" r="3.4" fill="${cP}" fill-opacity=".75" stroke="${INK}" stroke-width=".5">${tip(`${p.n ? p.n + ' : ' : ''}${(o.years === false ? fmtV : yw)(p.x)} ; ${fmtV(p.y)}`)}</circle>`; });
        svg += `<line data-p4-fit="1" data-slope="${f.b.toPrecision(6)}" data-r2="${f.r2.toFixed(4)}" x1="${r1(G.x(xa))}" y1="${r1(G.y(f.a + f.b * xa))}" x2="${r1(G.x(xb))}" y2="${r1(G.y(f.a + f.b * xb))}" stroke="${cL}" stroke-width="2.4"/>`;
        const sgn = f.b < 0 ? '−' : '+', eq = `y = ${fmtV(f.a)} ${sgn} ${fmt(Math.abs(f.b), Math.abs(f.b) < .1 ? 2 : 1)} × x`, r2s = `R² = ${fmt(f.r2, 2)}`;
        const bw = Math.max(textW(eq, fs * .8), textW(r2s, fs * .8)) + fs, bx = f.b >= 0 ? G.L + fs * .4 : G.L + G.pw - bw - fs * .4;
        svg += `<rect x="${r1(bx)}" y="${r1(G.top + fs * .4)}" width="${r1(bw)}" height="${r1(fs * 2.4)}" fill="#ffffff" fill-opacity=".9" stroke="${INK}"/>` + T(bx + fs * .5, G.top + fs * 1.05, eq, {anchor: 'start', size: fs * .8, weight: 700}) + T(bx + fs * .5, G.top + fs * 2.1, r2s, {anchor: 'start', size: fs * .8});
        svg += axisName(G, fs, str(o.xLabel, 40), str(o.yLabel, 40));
        const sum = i18n('{n} points · pente {b} par unité de X · R² = {r} ({p} % des écarts de Y suivent X)', {n: String(P.length), b: fmtV(f.b), r: fmt(f.r2, 2), p: fmt(f.r2 * 100, 0)});
        svg += sentence(W, G.bottom + fs * 1.6, sum, fs);
        return {h: G.bottom + fs * 3.2, svg, legend: [{label: i18n('Les points'), color: cP}, {label: i18n('La droite des moindres carrés'), color: cL}, ...(o.showBand !== false ? [{label: i18n(pred ? 'Où tomberait un nouveau point (95 %)' : 'Marge d’erreur de la droite (95 %)'), color: cB}] : [])], desc: sum};
    }
    const sampleOls = () => { const r = rnd('tendance'), rows = []; for (let i = 0; i < 40; i++) { const x = 1750 + Math.floor(r() * 150); rows.push({label: `${['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'][i % 4]}`, x: String(x), y: String(Math.round(24 + (x - 1750) * .025 + (r() - .5) * 8))}); }
        return {o: {title: i18n('L’âge au mariage recule-t-il ? (exemple inventé)'), xLabel: i18n('Année du mariage'), yLabel: i18n('Âge au mariage')}, rows}; };
    async function olsFrom(spec, key) {
        const {D, P} = await fam(); let rows;
        if (key === 'marr') rows = marrAges(D, P).map(m => ({label: D.nameOf(m.p), x: String(m.y), y: String(m.age)}));
        else rows = deathAges(P).map(p => ({label: D.nameOf(p), x: String(p.by), y: String(p.dy - p.by)}));
        if (rows.length < 3) throw nothing();
        return {...spec, rows: rows.slice(0, 3000), o: {...(spec.o || {}), title: i18n(key === 'marr' ? 'L’âge au mariage selon l’année' : 'L’âge au décès selon l’année de naissance'), xLabel: i18n(key === 'marr' ? 'Année du mariage' : 'Année de naissance'), yLabel: i18n(key === 'marr' ? 'Âge au mariage' : 'Âge au décès')}};
    }

    /* ═════════ tableaux « élément, mesure, valeur » (corrélations, ACP, fleurs) ═════════ */
    function longTable(spec, maxM = 12, maxI = 2000) {
        const items = [], meas = [], V = new Map(), grp = new Map();
        rowsOf(spec, 'rows', 20000).forEach(r => { const it = str(r.item, 60), me = str(r.measure, 40), v = num(r.value); if (!it || !me || !ok(v)) return; if (!items.includes(it)) { if (items.length >= maxI) return; items.push(it); } if (!meas.includes(me)) { if (meas.length >= maxM) return; meas.push(me); } V.set(it + '\u0001' + me, v); const g = str(r.group, 40); if (g && !grp.has(it)) grp.set(it, g); });
        return {items, meas, get: (i, m) => V.get(i + '\u0001' + m), grp};
    }
    async function personMeasures() {
        const {D, P} = await fam(), M = [i18n('Année de naissance'), i18n('Âge au décès'), i18n('Enfants'), i18n('Âge au premier enfant'), i18n('Âge au mariage')], rows = [], ma = new Map();
        marrAges(D, P).forEach(m => { if (!ma.has(m.p.id) || ma.get(m.p.id) > m.age) ma.set(m.p.id, m.age); });
        P.filter(p => ok(p.by)).slice(0, 1500).forEach(p => { const kids = (D.kids.get(p.id) || []).map(id => D.byId.get(id)).filter(Boolean), fk = kids.map(c => c.by).filter(ok), nm = D.nameOf(p), g = i18n('{s}e siècle', {s: String(Math.floor(p.by / 100) + 1)});
            const v = [p.by, ok(p.dy) && p.dy >= p.by ? p.dy - p.by : NaN, kids.length, fk.length ? Math.min(...fk) - p.by : NaN, ma.get(p.id) ?? NaN];
            if (v.filter(ok).length >= 3) v.forEach((x, k) => { if (ok(x)) rows.push({item: nm + ` (${p.by})`, measure: M[k], value: String(x), group: g}); }); });
        if (!rows.length) throw nothing(); return rows;
    }
    const sampleMeasures = seed => { const r = rnd(seed), rows = [], M = [i18n('Année de naissance'), i18n('Âge au décès'), i18n('Enfants'), i18n('Âge au premier enfant'), i18n('Âge au mariage')], S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
        for (let i = 0; i < 36; i++) { const by = 1720 + Math.floor(r() * 180), m = 21 + (by - 1720) * .02 + r() * 6, kids = Math.max(0, Math.round(9 - (by - 1720) * .03 + (r() - .5) * 4)), fc = m + 1 + r() * 3, d = Math.round(fc + 15 + r() * 50 + (by - 1720) * .08);
            [by, d, kids, Math.round(fc), Math.round(m)].forEach((v, k) => rows.push({item: `${['Jean', 'Marie', 'Pierre', 'Anne'][i % 4]} ${S[(i * 3) % 4]} (${by})`, measure: M[k], value: String(v), group: i18n('{s}e siècle', {s: String(Math.floor(by / 100) + 1)})})); }
        return rows; };

    /* ═════════ 🔵 Matrice de corrélation ═════════ */
    function corrmatrix(spec, W, fs) {
        const o = spec.o || {}, L = longTable(spec);
        if (L.meas.length < 2 || L.items.length < 3) return empty(W, fs, 'Ajoute des lignes : un élément, une mesure (au moins deux mesures) et une valeur, pour au moins trois éléments.');
        const sp = o.method === 'spearman', m = L.meas.length, Rm = [], Nm = [];
        for (let i = 0; i < m; i++) { Rm.push([]); Nm.push([]); for (let j = 0; j < m; j++) { const xs = [], ys = []; L.items.forEach(it => { const a = L.get(it, L.meas[i]), b = L.get(it, L.meas[j]); if (ok(a) && ok(b)) { xs.push(a); ys.push(b); } }); Nm[i].push(xs.length); Rm[i].push(i === j ? 1 : xs.length >= 3 ? (sp ? spearman : pearson)(xs, ys) : NaN); } }
        const c0 = color(o.negColor, '#2166ac'), c1 = color(o.posColor, '#b2182b'), lw = Math.min(W * .32, Math.max(...L.meas.map(x => textW(x, fs * .75))) + fs * .6), cell = Math.min(fs * 4.5, (W - lw - 4) / m), x0 = lw, y0 = fs * .4;
        let svg = '';
        L.meas.forEach((me, i) => { svg += T(x0 - fs * .3, y0 + (i + .5) * cell, cut(me, lw - fs * .5, fs * .75), {anchor: 'end', size: fs * .75}); });
        for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const r = Rm[i][j], cx = x0 + (j + .5) * cell, cy = y0 + (i + .5) * cell;
            svg += `<rect x="${r1(x0 + j * cell)}" y="${r1(y0 + i * cell)}" width="${r1(cell)}" height="${r1(cell)}" fill="#ffffff" stroke="${LINE}" stroke-width=".6"/>`;
            if (!ok(r)) { svg += T(cx, cy, '—', {size: fs * .7, fill: MUTED}); continue; }
            const circ = o.lower === false || j < i, numb = o.numbers !== false && (o.lower === false || j > i) && cell > fs * 1.8;
            svg += `<g data-p4-r="${i}-${j}" data-r="${r.toFixed(4)}">${tip(`${L.meas[i]} × ${L.meas[j]} : r = ${fmt(r, 2)} (${Nm[i][j]})`)}`;
            if (i === j) svg += T(cx, cy, '1', {size: fs * .7, fill: MUTED});
            else if (circ) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Math.max(1, Math.sqrt(Math.abs(r)) * cell * .44))}" fill="${div(r, c0, c1)}" stroke="${INK}" stroke-width=".6"/>`;
            if (i !== j && numb) svg += T(cx, cy, fmt(r, 2), {size: Math.min(fs * .75, cell * .3), weight: 700, extra: circ ? ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"' : ''});
            svg += '</g>'; }
        let h = y0 + m * cell;
        L.meas.forEach((me, j) => { svg += T(x0 + (j + .5) * cell, h + fs * .3, cut(me, fs * 9, fs * .68), {anchor: 'end', size: fs * .68, rotate: -40}); });
        h += Math.min(fs * 6, Math.max(...L.meas.map(x => Math.min(textW(x, fs * .68), fs * 9))) * .7) + fs;
        const kw = Math.min(W * .6, 280), kx = (W - kw) / 2;
        for (let i = 0; i < 11; i++) svg += `<rect x="${r1(kx + i * kw / 11)}" y="${r1(h)}" width="${r1(kw / 11 + .3)}" height="${r1(fs * .7)}" fill="${div(i / 5 - 1, c0, c1)}"/>`;
        svg += `<rect x="${r1(kx)}" y="${r1(h)}" width="${r1(kw)}" height="${r1(fs * .7)}" fill="none" stroke="${INK}"/>` + T(kx, h + fs * 1.4, '−1', {anchor: 'start', size: fs * .7, fill: MUTED}) + T(kx + kw / 2, h + fs * 1.4, '0', {size: fs * .7, fill: MUTED}) + T(kx + kw, h + fs * 1.4, '+1', {anchor: 'end', size: fs * .7, fill: MUTED});
        const sum = i18n(sp ? 'Corrélation de Spearman (sur les rangs) entre {m} mesures, {n} éléments' : 'Corrélation de Pearson entre {m} mesures, {n} éléments', {m: String(m), n: String(L.items.length)});
        svg += sentence(W, h + fs * 2.6, sum, fs);
        return {h: h + fs * 4, svg, legend: [], desc: sum};
    }
    const sampleCorr = () => ({o: {title: i18n('Ce qui va ensemble dans la famille (exemple inventé)')}, rows: sampleMeasures('correl')});
    const measFrom = (title, k) => async spec => ({...spec, rows: await personMeasures(), o: {...(spec.o || {}), title: i18n(title), ...(k === 'pca' ? {groups: true} : {})}});

    /* ═════════ 🧭 Carte des ressemblances (ACP) ═════════ */
    function pcabiplot(spec, W, fs) {
        const o = spec.o || {}, L = longTable(spec), X = [], names = [];
        L.items.forEach(it => { const v = L.meas.map(m => L.get(it, m)); if (v.every(ok)) { X.push(v); names.push(it); } });
        const live = L.meas.map((_, j) => sdev(X.map(r => r[j])) > 0);
        if (L.meas.length < 2 || X.length < 3 || live.filter(Boolean).length < 2) return empty(W, fs, 'Ajoute des lignes : un élément, une mesure (au moins deux mesures qui varient) et une valeur ; seuls les éléments qui ont toutes les mesures sont placés.');
        const meas = L.meas.filter((_, j) => live[j]), Xs = X.map(r => r.filter((_, j) => live[j])), Pc = pca(Xs, {scale: o.scale !== 'cov'}), S = Pc.scores.map(s => [s[0], s[1] ?? 0]);
        const sx = Math.max(...S.map(s => Math.abs(s[0])), 1e-9), sy = Math.max(...S.map(s => Math.abs(s[1])), 1e-9), ext_ = Math.max(sx, sy) * 1.12;
        const size = Math.min(W - fs * 4, 560), L0 = (W - size) / 2, top = fs * .8, X_ = v => L0 + size / 2 + v / ext_ * size / 2, Y_ = v => top + size / 2 - v / ext_ * size / 2;
        let svg = `<rect x="${r1(L0)}" y="${r1(top)}" width="${r1(size)}" height="${r1(size)}" fill="none" stroke="${INK}"/><line x1="${r1(L0)}" x2="${r1(L0 + size)}" y1="${r1(Y_(0))}" y2="${r1(Y_(0))}" stroke="${LINE}"/><line x1="${r1(X_(0))}" x2="${r1(X_(0))}" y1="${r1(top)}" y2="${r1(top + size)}" stroke="${LINE}"/>`;
        const groups = [...new Set(names.map(n => L.grp.get(n) || ''))], byG = o.groups !== false && groups.length > 1, cP = color(o.pointColor, '#4e79a7'), cA = color(o.arrowColor, '#d62728');
        const gc = g => (byG ? pick(spec, groups.indexOf(g), '') : cP);
        S.forEach((s, i) => { svg += `<circle data-p4-ind="${i}" cx="${r1(X_(s[0]))}" cy="${r1(Y_(s[1]))}" r="3.6" fill="${gc(L.grp.get(names[i]) || '')}" fill-opacity=".8" stroke="${INK}" stroke-width=".5">${tip(names[i])}</circle>`; });
        if (o.names) S.forEach((s, i) => { svg += T(X_(s[0]) + 5, Y_(s[1]) - 6, cut(names[i], fs * 8, fs * .62), {anchor: 'start', size: fs * .62, fill: MUTED}); });
        const lmax = Math.max(...meas.map((_, j) => Math.hypot(Pc.vectors[0][j] * Math.sqrt(Pc.values[0]), (Pc.vectors[1]?.[j] || 0) * Math.sqrt(Pc.values[1] || 0))), 1e-9), k = ext_ * .85 / lmax;
        svg += `<defs><marker id="p4ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${cA}"/></marker></defs>`;
        meas.forEach((m, j) => { const ax = Pc.vectors[0][j] * Math.sqrt(Pc.values[0]) * k, ay = (Pc.vectors[1]?.[j] || 0) * Math.sqrt(Pc.values[1] || 0) * k, ex = X_(ax), ey = Y_(ay);
            svg += `<line data-p4-var="${j}" x1="${r1(X_(0))}" y1="${r1(Y_(0))}" x2="${r1(ex)}" y2="${r1(ey)}" stroke="${cA}" stroke-width="2" marker-end="url(#p4ah)"/>` + T(ex + (ax >= 0 ? 4 : -4), ey + (ay >= 0 ? -fs * .5 : fs * .5), cut(m, fs * 9, fs * .72), {anchor: ax >= 0 ? 'start' : 'end', size: fs * .72, weight: 700, fill: cA, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3"'}); });
        svg += T(L0 + size / 2, top + size + fs * .9, i18n('Axe 1 : {p} % des différences', {p: fmt(Pc.pct[0], 1)}), {size: fs * .78, weight: 700}) + T(L0 - fs * .5, top + size / 2, i18n('Axe 2 : {p} %', {p: fmt(Pc.pct[1] || 0, 1)}), {size: fs * .78, weight: 700, rotate: -90});
        const sum = i18n('{n} éléments, {m} mesures ; les deux axes résument {p} % des différences. Les éléments proches se ressemblent ; une flèche montre où une mesure grandit.', {n: String(X.length), m: String(meas.length), p: fmt(Pc.pct[0] + (Pc.pct[1] || 0), 0)});
        svg += `<g data-p4-pct="${r2(Pc.pct[0])}"></g>` + sentence(W, top + size + fs * 2.4, sum, fs);
        return {h: top + size + fs * 3.8, svg, legend: byG ? groups.map((g, i) => ({label: g || '—', color: pick(spec, i, '')})) : [{label: i18n('Les éléments'), color: cP}, {label: i18n('Les mesures'), color: cA}], desc: sum};
    }
    const samplePca = () => ({o: {title: i18n('Qui ressemble à qui ? (exemple inventé)')}, rows: sampleMeasures('acp')});

    /* ═════════ 🌲 Diagramme en forêt ═════════ */
    function forestplot(spec, W, fs) {
        const o = spec.o || {}, logS = !!o.log, P = rowsOf(spec, 'rows', 200).map(r => ({n: str(r.label, 60), e: num(r.est), lo: num(r.lo), hi: num(r.hi), w: num(r.weight), g: str(r.group, 40)})).filter(p => p.n && ok(p.e) && (!logS || p.e > 0));
        if (!P.length) return empty(W, fs, 'Ajoute des lignes : un nom, l’estimation, le bas et le haut de l’intervalle (et un poids).');
        const tr = v => (logS ? Math.log(v) : v), ref = ok(num(o.ref)) && (!logS || num(o.ref) > 0) ? num(o.ref) : logS ? 1 : 0;
        const all = P.flatMap(p => [p.e, p.lo, p.hi]).filter(v => ok(v) && (!logS || v > 0)).concat(ref), a = tr(Math.min(...all)), b = tr(Math.max(...all)), pad = (b - a || 1) * .06;
        const nameW = Math.min(W * .3, Math.max(...P.map(p => textW(p.n, fs * .78))) + fs * .6), numW = W < 520 ? 0 : fs * 8.5, L = nameW, pw = W - nameW - numW - fs * .6, X = v => L + (tr(v) - a + pad) / (b - a + 2 * pad) * pw, rh = fs * 1.6, top = fs * 1.4;
        const cS = color(o.color, '#1f4e79'), cR = color(o.refColor, '#d62728'), wmax = Math.max(...P.map(p => (ok(p.w) && p.w > 0 ? p.w : 1)));
        let svg = T(0, fs * .6, i18n('Nom'), {anchor: 'start', size: fs * .72, weight: 700, fill: MUTED}) + (numW ? T(W - 2, fs * .6, i18n('Estimation [intervalle]'), {anchor: 'end', size: fs * .72, weight: 700, fill: MUTED}) : '');
        let lastG = null, y = top;
        P.forEach((p, i) => { if (p.g && p.g !== lastG) { svg += T(0, y + rh * .5, p.g, {anchor: 'start', size: fs * .8, weight: 800}); y += rh; lastG = p.g; }
            const cy = y + rh / 2, s = clamp(Math.sqrt((ok(p.w) && p.w > 0 ? p.w : 1) / wmax) * fs * 1.1, 4, fs * 1.1);
            if (i % 2 === 0) svg += `<rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(rh)}" fill="#f1f2f4"/>`;
            svg += `<g data-p4-row="${i}">${tip(`${p.n} : ${fmtV(p.e)}${ok(p.lo) && ok(p.hi) ? ` [${fmtV(p.lo)} ; ${fmtV(p.hi)}]` : ''}`)}` + T(fs * (p.g ? .8 : 0), cy, cut(p.n, nameW - fs * (p.g ? 1.2 : .4), fs * .78), {anchor: 'start', size: fs * .78});
            if (ok(p.lo) && ok(p.hi) && (!logS || (p.lo > 0 && p.hi > 0))) svg += `<line x1="${r1(X(p.lo))}" x2="${r1(X(p.hi))}" y1="${r1(cy)}" y2="${r1(cy)}" stroke="${INK}" stroke-width="1.4"/><line x1="${r1(X(p.lo))}" x2="${r1(X(p.lo))}" y1="${r1(cy - 4)}" y2="${r1(cy + 4)}" stroke="${INK}"/><line x1="${r1(X(p.hi))}" x2="${r1(X(p.hi))}" y1="${r1(cy - 4)}" y2="${r1(cy + 4)}" stroke="${INK}"/>`;
            svg += sq(X(p.e), cy, s, cS, ` stroke="${INK}"`) + (numW ? T(W - 2, cy, `${fmtV(p.e)}${ok(p.lo) && ok(p.hi) ? ` [${fmtV(p.lo)} ; ${fmtV(p.hi)}]` : ''}`, {anchor: 'end', size: fs * .72}) : '') + '</g>'; y += rh; });
        svg += `<line data-p4-ref="${ref}" x1="${r1(X(ref))}" x2="${r1(X(ref))}" y1="${r1(top - 2)}" y2="${r1(y + 2)}" stroke="${cR}" stroke-width="1.6" stroke-dasharray="5 3"/>`;
        svg += `<line x1="${r1(L)}" x2="${r1(L + pw)}" y1="${r1(y + 2)}" y2="${r1(y + 2)}" stroke="${INK}"/>`;
        const tk = logS ? [.1, .2, .5, 1, 2, 5, 10, 20, 50, 100].filter(v => tr(v) >= a - pad && tr(v) <= b + pad) : ticks(a, b, W < 500 ? 4 : 6).ticks.filter(v => v >= a - pad && v <= b + pad);
        tk.forEach(v => { svg += `<line x1="${r1(X(v))}" x2="${r1(X(v))}" y1="${r1(y + 2)}" y2="${r1(y + 2 + fs * .3)}" stroke="${INK}"/>` + T(X(v), y + fs * 1.1, fmtV(v), {size: fs * .7, fill: MUTED}); });
        const sum = i18n('{n} estimations ; la ligne de référence est à {r}', {n: String(P.length), r: fmtV(ref)}) + (str(o.note, 120) ? ' · ' + str(o.note, 120) : '');
        svg += sentence(W, y + fs * 2.5, sum, fs);
        return {h: y + fs * 3.6, svg, legend: [{label: i18n('Estimation (la taille suit le poids)'), color: cS}, {label: i18n('Référence'), color: cR}], desc: sum};
    }
    const sampleForest = () => ({o: {title: i18n('L’âge moyen au décès, famille par famille (exemple inventé)'), ref: 52, note: i18n('intervalles à 95 %')},
        rows: [['MAZAUD', 55.2, 49.1, 61.3, 42, 'Côté père'], ['LACOMBE', 49.8, 41.5, 58.1, 18, 'Côté père'], ['DURAND', 58.6, 50.2, 67, 15, 'Côté mère'], ['VALOMBRE', 44.1, 35.9, 52.3, 12, 'Côté mère'], ['Toutes', 52, 48.7, 55.3, 87, '']].map(([label, est, lo, hi, weight, group]) => ({label, est: String(est), lo: String(lo), hi: String(hi), weight: String(weight), group: group ? i18n(group) : ''}))});
    async function forestFrom(spec) {
        const {P} = await fam(), by = new Map(), A_ = deathAges(P); A_.forEach(p => { const l = surnameOf(p); if (!l) return; if (!by.has(l)) by.set(l, []); by.get(l).push(p.dy - p.by); });
        const top = [...by.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => b[1].length - a[1].length).slice(0, 15); if (!top.length) throw nothing();
        const ci = v => { const m = mean(v), h = tq(v.length - 1) * sdev(v) / Math.sqrt(v.length); return [m, m - h, m + h]; }, allA = A_.map(p => p.dy - p.by);
        const rows = top.map(([l, v]) => { const [m, lo, hi] = ci(v); return {label: l, est: String(r1(m)), lo: String(r1(lo)), hi: String(r1(hi)), weight: String(v.length), group: ''}; });
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('L’âge moyen au décès, nom par nom'), ref: r1(mean(allA)), note: i18n('intervalles à 95 % ; la référence est la moyenne de tous')}};
    }

    /* ═════════ 🌧 Nuage de pluie ═════════ */
    function raincloud(spec, W, fs) {
        const o = spec.o || {}, by = new Map(); rowsOf(spec, 'rows', 8000).forEach(r => { const g = str(r.group, 40) || '—', v = num(r.value); if (!ok(v)) return; if (!by.has(g) && by.size >= 12) return; if (!by.has(g)) by.set(g, []); by.get(g).push(v); });
        const G0 = [...by.entries()].filter(([, v]) => v.length >= 2);
        if (!G0.length) return empty(W, fs, 'Ajoute des valeurs : un groupe et une valeur (au moins deux valeurs par groupe).');
        const all = G0.flatMap(([, v]) => v), a = Math.min(...all), b = Math.max(...all), lw = Math.min(W * .25, Math.max(...G0.map(([g]) => textW(g, fs * .78))) + fs * .6), band = clamp(fs * 6, 60, 120), top = fs * .4;
        const tk = ticks(a, b === a ? a + 1 : b, W < 500 ? 4 : 7), pw = W - lw - fs, X = v => lw + (v - tk.lo) / ((tk.hi - tk.lo) || 1) * pw, r = rnd('pluie');
        let svg = '';
        tk.ticks.forEach(v => { svg += `<line x1="${r1(X(v))}" x2="${r1(X(v))}" y1="${r1(top)}" y2="${r1(top + G0.length * band)}" stroke="${LINE}" stroke-width=".6"/>`; });
        G0.forEach(([g, v], i) => { const s = [...v].sort((x, y) => x - y), y0 = top + i * band, mid = y0 + band * .52, c = o.oneColor ? color(o.color, '#4e79a7') : pick(spec, i, ''), bw = silver(s) || 1;
            const N = 60, xs = Array.from({length: N + 1}, (_, k) => s[0] - 2 * bw + (s.at(-1) - s[0] + 4 * bw) * k / N).filter(x => x >= tk.lo && x <= tk.hi), d = xs.map(x => kde(s, bw, x)), dm = Math.max(...d) || 1;
            svg += `<g data-p4-group="${i}" data-n="${s.length}">` + T(lw - fs * .4, mid, cut(g, lw - fs * .6, fs * .78), {anchor: 'end', size: fs * .78, weight: 700});
            if (xs.length > 1) svg += `<path d="M${pt(X(xs[0]), mid - 2)}${xs.map((x, k) => 'L' + pt(X(x), mid - 2 - d[k] / dm * band * .42)).join('')}L${pt(X(xs.at(-1)), mid - 2)}Z" fill="${c}" fill-opacity=".55" stroke="${INK}" stroke-width=".7"/>`;
            const q1 = quant(s, .25), q2 = quant(s, .5), q3 = quant(s, .75), iq = q3 - q1, wl = s.find(x => x >= q1 - 1.5 * iq), wh = [...s].reverse().find(x => x <= q3 + 1.5 * iq), bh = band * .1;
            svg += `<line x1="${r1(X(wl))}" x2="${r1(X(wh))}" y1="${r1(mid + bh)}" y2="${r1(mid + bh)}" stroke="${INK}"/><rect data-p4-box="${r2(q2)}" x="${r1(X(q1))}" y="${r1(mid + bh * .2)}" width="${r1(Math.max(1, X(q3) - X(q1)))}" height="${r1(bh * 1.6)}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/><line x1="${r1(X(q2))}" x2="${r1(X(q2))}" y1="${r1(mid + bh * .2)}" y2="${r1(mid + bh * 1.8)}" stroke="${INK}" stroke-width="2"/>`;
            s.slice(0, 1500).forEach(x => { svg += `<circle cx="${r1(X(x))}" cy="${r1(mid + bh * 2.6 + r() * band * .24)}" r="1.8" fill="${c}" fill-opacity=".7"/>`; });
            svg += tip(i18n('{g} : {n} valeurs, médiane {m}', {g, n: String(s.length), m: fmtV(q2)})) + '</g>'; });
        const y = top + G0.length * band; svg += `<line x1="${r1(lw)}" x2="${r1(lw + pw)}" y1="${r1(y)}" y2="${r1(y)}" stroke="${INK}"/>`;
        tk.ticks.forEach(v => { svg += T(X(v), y + fs * .8, fmtV(v), {size: fs * .7, fill: MUTED}); });
        const unit = str(o.unit, 30); if (unit) svg += T(lw + pw, y + fs * 1.8, unit, {anchor: 'end', size: fs * .72, weight: 700});
        return {h: y + fs * 2.4, svg, legend: [], desc: i18n('Nuage de pluie : {n} groupes, {v} valeurs.', {n: String(G0.length), v: String(all.length)})};
    }
    const sampleRain = () => { const r = rnd('nuagepluie'), rows = []; [['18e siècle', 46, 22], ['19e siècle', 54, 20], ['20e siècle', 68, 15]].forEach(([g, m, s]) => { for (let i = 0; i < 60; i++) { const v = Math.round(clamp(m + (r() + r() + r() - 1.5) * s * 1.2 + (r() < .15 ? -40 : 0), 0, 100)); rows.push({group: i18n(g), value: String(v)}); } });
        return {o: {title: i18n('L’âge au décès selon le siècle (exemple inventé)'), unit: i18n('ans')}, rows}; };
    async function rainFrom(spec, key) {
        const {D, P} = await fam(); let rows;
        if (key === 'marr') rows = marrAges(D, P).map(m => ({group: i18n(m.p.g === 'f' ? 'Femmes' : m.p.g === 'm' ? 'Hommes' : 'Inconnu'), value: String(m.age)}));
        else rows = deathAges(P).map(p => ({group: i18n('{s}e siècle', {s: String(Math.floor(p.by / 100) + 1)}), value: String(p.dy - p.by)}));
        if (rows.length < 2) throw nothing();
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'marr' ? 'L’âge au mariage, femmes et hommes' : 'L’âge au décès selon le siècle de naissance'), unit: i18n('ans')}};
    }

    /* ═════════ 🧩 Décomposition d'une série ═════════ */
    function decomposeK(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec, 'rows', 3000).map(r => ({t: str(r.t, 20), v: num(r.value)})).filter(p => ok(p.v));
        if (P.length < 8) return empty(W, fs, 'Ajoute au moins 8 valeurs dans l’ordre (mois par mois, par exemple), sans trou.');
        const v = P.map(p => p.v), pOpt = Math.round(num(o.period)), per = pOpt >= 2 && pOpt <= v.length / 2 ? pOpt : detectPeriod(v) || 0;
        if (per < 2 || v.length < 2 * per) return empty(W, fs, 'Ajoute plus de valeurs : il faut au moins deux saisons entières (ou choisis la période).');
        const Dc = decompose(v, per), c = color(o.color, '#1f4e79'), cS = color(o.seasonColor, '#d9480f'), n = v.length, ph = clamp(W * .16, 70, 130);
        const panels = [[i18n('La série'), v, c], [i18n('La tendance (moyenne mobile sur {p})', {p: String(per)}), Dc.trend, c], [i18n('La saison (période {p})', {p: String(per)}), Dc.seasonal, cS], [i18n('Le reste'), Dc.rest, MUTED]];
        let svg = `<g data-p4-period="${per}" data-p4-season="${Dc.season.map(x => r2(x)).join(' ')}"></g>`, y = 0, G;
        panels.forEach(([lab, s, col], k) => { const f = s.filter(ok), lo = Math.min(...f, k === 3 ? 0 : Infinity), hi = Math.max(...f, k === 3 ? 0 : -Infinity);
            G = plot(W, fs, 0, n - 1, lo, hi === lo ? lo + 1 : hi, {h: ph, noX: true, yn: 3, top: y + fs * 1.3}); svg += `<g data-p4-panel="${k}">` + G.svg + T(G.L + 2, y + fs * .6, lab, {anchor: 'start', size: fs * .78, weight: 700});
            if (k === 3) svg += `<line x1="${r1(G.L)}" x2="${r1(G.L + G.pw)}" y1="${r1(G.y(0))}" y2="${r1(G.y(0))}" stroke="${INK}" stroke-width=".8"/>` + s.map((x, i) => (ok(x) ? `<line x1="${r1(G.x(i))}" x2="${r1(G.x(i))}" y1="${r1(G.y(0))}" y2="${r1(G.y(x))}" stroke="${col}" stroke-width="1.4"/>` : '')).join('');
            else { let d = '', on = false; s.forEach((x, i) => { if (!ok(x)) { on = false; return; } d += (on ? 'L' : 'M') + pt(G.x(i), G.y(x)); on = true; }); svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${k === 1 ? 2.4 : 1.6}"/>`; }
            svg += '</g>'; y = G.top + G.ph + fs * .3; });
        const step = Math.max(1, Math.ceil(n / (W < 500 ? 4 : 8)));
        for (let i = 0; i < n; i += step) svg += `<line x1="${r1(G.x(i))}" x2="${r1(G.x(i))}" y1="${r1(y - fs * .3)}" y2="${r1(y)}" stroke="${INK}"/>` + T(G.x(i), y + fs * .6, P[i].t || String(i + 1), {size: fs * .68, fill: MUTED});
        const amp = Math.max(...Dc.season) - Math.min(...Dc.season), sum = i18n('Période de {p} valeurs{auto} · la saison fait varier la série de {a}', {p: String(per), auto: pOpt >= 2 ? '' : ` (${i18n('trouvée toute seule')})`, a: fmtV(amp)});
        svg += sentence(W, y + fs * 1.9, sum, fs);
        return {h: y + fs * 3.2, svg, legend: [], desc: sum};
    }
    const sampleDecomp = () => { const r = rnd('decompose'), rows = [], M = MSHORT(); for (let i = 0; i < 96; i++) { const y = 1860 + Math.floor(i / 12), m = i % 12; rows.push({t: `${M[m]} ${y}`, value: String(Math.round(20 + i * .08 + 6 * Math.cos((m - 2) / 12 * 2 * Math.PI) + (r() - .5) * 4))}); }
        return {o: {title: i18n('Les naissances mois par mois : la saison des naissances (exemple inventé)')}, rows}; };
    async function decompFrom(spec) {
        const {P} = await fam(), m = new Map(); P.forEach(p => { const d = ymd(p.bt); if (d) m.set(d[0] * 12 + d[1] - 1, (m.get(d[0] * 12 + d[1] - 1) || 0) + 1); });
        if (m.size < 3) throw new Error(i18n('Il faut des naissances datées au jour près (au moins quelques années).'));
        const ks = [...m.keys()].sort((a, b) => a - b), a = Math.max(ks[0], ks.at(-1) - 12 * 60), M = MSHORT(), rows = [];
        for (let k = a - (a % 12); k <= ks.at(-1); k++) rows.push({t: `${M[k % 12]} ${Math.floor(k / 12)}`, value: String(m.get(k) || 0)});
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les naissances de ma base, mois par mois'), period: '12'}};
    }

    /* ═════════ ⬢ Nuage en alvéoles ═════════ */
    function hexbin(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec, 'rows', 20000).map(r => ({x: num(r.x), y: num(r.y)})).filter(p => ok(p.x) && ok(p.y));
        if (P.length < 2) return empty(W, fs, 'Ajoute des points : X et Y (au moins deux).');
        const xa = Math.min(...P.map(p => p.x)), xb = Math.max(...P.map(p => p.x)), ya = Math.min(...P.map(p => p.y)), yb = Math.max(...P.map(p => p.y));
        const G = plot(W, fs, xa, xb === xa ? xa + 1 : xb, ya, yb === ya ? ya + 1 : yb, {h: clamp(W * .55, 180, 380), xFmt: o.years === false ? fmtV : yw}), rad = clamp(G.pw / (2 * clamp(num(o.bins) || 18, 5, 60)), 3, 60);
        const bins = new Map(); P.forEach(p => { const [i, j, cx, cy] = hexOf(G.x(p.x) - G.L, G.y(p.y) - G.top, rad), k = i + ',' + j, b = bins.get(k) || {cx, cy, n: 0}; b.n++; bins.set(k, b); });
        const mx = Math.max(...[...bins.values()].map(b => b.n)), c0 = color(o.lowColor, '#e8f1fa'), c1 = color(o.highColor, '#08306b'), id = 'p4hx' + (Math.abs(Math.round(G.pw * 7 + P.length)) % 100000).toString(36);
        const hex = (cx, cy) => Array.from({length: 6}, (_, k) => polar(cx, cy, rad, 30 + 60 * k)).map((q, k) => (k ? 'L' : 'M') + pt(q[0], q[1])).join('') + 'Z';
        let svg = G.svg + `<defs><clipPath id="${id}"><rect x="${r1(G.L)}" y="${r1(G.top)}" width="${r1(G.pw)}" height="${r1(G.ph)}"/></clipPath></defs><g clip-path="url(#${id})">`;
        [...bins.values()].forEach(b => { const t = o.scale === 'lin' ? b.n / mx : Math.log(1 + b.n) / Math.log(1 + mx); svg += `<path data-p4-hex="${b.n}" d="${hex(G.L + b.cx, G.top + b.cy)}" fill="${mix(c0, c1, .1 + .9 * t)}" stroke="#ffffff" stroke-width=".6">${tip(i18n('{n} points', {n: String(b.n)}))}</path>`; });
        svg += '</g>' + axisName(G, fs, str(o.xLabel, 40), str(o.yLabel, 40));
        const kw = Math.min(W * .5, 240), kx = (W - kw) / 2, ky = G.bottom + fs * 1.3;
        for (let i = 0; i < 8; i++) svg += `<rect x="${r1(kx + i * kw / 8)}" y="${r1(ky)}" width="${r1(kw / 8 + .3)}" height="${r1(fs * .7)}" fill="${mix(c0, c1, .1 + .9 * i / 7)}"/>`;
        svg += `<rect x="${r1(kx)}" y="${r1(ky)}" width="${r1(kw)}" height="${r1(fs * .7)}" fill="none" stroke="${INK}"/>` + T(kx, ky + fs * 1.4, '1', {anchor: 'start', size: fs * .7, fill: MUTED}) + T(kx + kw, ky + fs * 1.4, i18n('{n} points', {n: String(mx)}), {anchor: 'end', size: fs * .7, fill: MUTED});
        return {h: ky + fs * 2.2, svg, legend: [], desc: i18n('Nuage en alvéoles : {n} points dans {b} alvéoles.', {n: String(P.length), b: String(bins.size)})};
    }
    const sampleHex = () => { const r = rnd('alveoles'), rows = []; for (let i = 0; i < 900; i++) { const x = 1700 + Math.floor(r() * 220), inf = r() < .25; rows.push({x: String(x), y: String(Math.round(inf ? r() * 5 : clamp(40 + (x - 1700) * .12 + (r() + r() + r() - 1.5) * 25, 5, 100)))}); }
        return {o: {title: i18n('Année de naissance et âge au décès (exemple inventé)'), xLabel: i18n('Année de naissance'), yLabel: i18n('Âge au décès')}, rows}; };
    async function hexFrom(spec) { const {P} = await fam(), rows = deathAges(P).map(p => ({x: String(p.by), y: String(p.dy - p.by)})); if (rows.length < 2) throw nothing();
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('L’âge au décès selon l’année de naissance'), xLabel: i18n('Année de naissance'), yLabel: i18n('Âge au décès')}}; }

    /* ═════════ 🔔 Comparer à la courbe en cloche (QQ) ═════════ */
    const qqPoints = v => { const s = [...v].sort((a, b) => a - b), n = s.length; return s.map((y, i) => ({z: qnorm((i + .5) / n), y})); };
    function qqplot(spec, W, fs) {
        const o = spec.o || {}, v = rowsOf(spec, 'rows', 10000).map(r => num(r.value)).filter(ok);
        if (v.length < 3) return empty(W, fs, 'Ajoute au moins trois valeurs (une par ligne).');
        const Q = qqPoints(v), m = mean(v), sd = sdev(v), s = [...v].sort((a, b) => a - b), q1 = quant(s, .25), q3 = quant(s, .75);
        const [a0, b0] = o.line === 'quart' && q3 > q1 ? [q1 - (q3 - q1) / (2 * .6745) * qnorm(.25), (q3 - q1) / (2 * .6745)] : [m, sd];
        const za = Q[0].z, zb = Q.at(-1).z, lo = Math.min(s[0], a0 + b0 * za), hi = Math.max(s.at(-1), a0 + b0 * zb), cP = color(o.color, '#4e79a7'), cL = color(o.lineColor, '#d62728');
        const G = plot(W, fs, za, zb, lo, hi === lo ? lo + 1 : hi, {h: clamp(W * .55, 180, 360), xFmt: z => fmt(z, 1)});
        let svg = G.svg + `<line x1="${r1(G.x(za))}" y1="${r1(G.y(a0 + b0 * za))}" x2="${r1(G.x(zb))}" y2="${r1(G.y(a0 + b0 * zb))}" stroke="${cL}" stroke-width="2"/>`;
        Q.slice(0, 5000).forEach((q, i) => { svg += `<circle data-p4-qq="${i}" data-z="${q.z.toFixed(4)}" cx="${r1(G.x(q.z))}" cy="${r1(G.y(q.y))}" r="3" fill="${cP}" fill-opacity=".75" stroke="${INK}" stroke-width=".4"/>`; });
        svg += axisName(G, fs, i18n('Ce qu’on attendrait d’une courbe en cloche (écarts types)'), str(o.unit, 30));
        const sk = v.reduce((x, y) => x + ((y - m) / (sd || 1)) ** 3, 0) / v.length, sum = i18n('{n} valeurs · moyenne {m} · écart type {s}. Sur la droite : comme une courbe en cloche ; en dessous à gauche et au-dessus à droite : des extrêmes plus fréquents.', {n: String(v.length), m: fmtV(m), s: fmtV(sd)})
            + (Math.abs(sk) > .5 ? ' ' + i18n(sk < 0 ? 'Une queue longue vers les petites valeurs.' : 'Une queue longue vers les grandes valeurs.') : '');
        svg += lines(W / 2, G.bottom + fs * 1.9, wrap(sum, W * .95, fs * .75, 3), fs * .75, {fill: MUTED});
        return {h: G.bottom + fs * 4, svg, legend: [{label: i18n('Les valeurs, rangées'), color: cP}, {label: i18n('La courbe en cloche de même moyenne et même écart'), color: cL}], desc: sum};
    }
    const sampleQq = () => { const r = rnd('cloche'), rows = []; for (let i = 0; i < 120; i++) rows.push({value: String(Math.round(clamp(25 + (r() + r() + r() + r() - 2) * 6 + (r() < .1 ? 10 : 0), 14, 60)))}); return {o: {title: i18n('L’âge au mariage suit-il une courbe en cloche ? (exemple inventé)'), unit: i18n('ans')}, rows}; };
    async function qqFrom(spec, key) { const {D, P} = await fam(), v = key === 'marr' ? marrAges(D, P).map(m => m.age) : deathAges(P).map(p => p.dy - p.by); if (v.length < 3) throw nothing();
        return {...spec, rows: v.map(x => ({value: String(x)})), o: {...(spec.o || {}), title: i18n(key === 'marr' ? 'L’âge au mariage face à la courbe en cloche' : 'L’âge au décès face à la courbe en cloche'), unit: i18n('ans')}}; }

    /* ═════════ 🎯 Cible ═════════ */
    function bullseye(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec, 'rows', 400).map(r => ({n: str(r.name, 60), s: num(r.score), c: str(r.category, 40) || '—'})).filter(p => p.n && ok(p.s));
        if (!P.length) return empty(W, fs, 'Ajoute des éléments : un nom, une note et une catégorie.');
        const rings = clamp(Math.round(num(o.rings)) || 4, 2, 8), sa = ok(num(o.min)) ? num(o.min) : Math.min(...P.map(p => p.s)), sb = ok(num(o.max)) ? num(o.max) : Math.max(...P.map(p => p.s)), inv = o.center === 'low';
        const Rr = Math.min(W / 2 - fs * 1.5, 260), cx = W / 2, cy = Rr + fs, cats = [...new Set(P.map(p => p.c))], ringC = color(o.ringColor, '#d62728');
        const t = s => clamp((s - sa) / ((sb - sa) || 1), 0, 1), rad = s => Rr * (inv ? t(s) : 1 - t(s)) * .94 + Rr * .03;
        let svg = '';
        for (let k = rings; k >= 1; k--) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rr * k / rings)}" fill="${k % 2 ? mix('#ffffff', ringC, .14) : '#ffffff'}" stroke="${INK}" stroke-width="${k === rings ? 1.6 : .7}"/>`;
        for (let k = 0; k <= rings; k++) { const v = inv ? sa + (sb - sa) * k / rings : sb - (sb - sa) * k / rings; svg += T(cx + 3, cy - Rr * k / rings + fs * .45, fmtV(v), {anchor: 'start', size: fs * .62, fill: MUTED}); }
        cats.forEach((c, ci) => { const a0 = -90 + ci * 360 / cats.length, a1 = a0 + 360 / cats.length; if (cats.length > 1) { const [x, y] = polar(cx, cy, Rr, a0); svg += `<line x1="${r1(cx)}" y1="${r1(cy)}" x2="${r1(x)}" y2="${r1(y)}" stroke="${MUTED}" stroke-width=".7" stroke-dasharray="3 3"/>`; }
            const L = P.filter(p => p.c === c); L.forEach((p, i) => { const a = a0 + (i + .5) / L.length * (a1 - a0), [x, y] = polar(cx, cy, rad(p.s), a), col = pick(spec, ci, '');
                svg += `<g data-p4-item="${ci}-${i}" data-r="${r1(rad(p.s))}">${tip(`${p.n} : ${fmtV(p.s)} (${p.c})`)}<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(clamp(fs * .42, 4, 8))}" fill="${col}" stroke="${INK}" stroke-width="1"/>`
                    + (o.labels !== false && P.length <= 60 ? T(x + fs * .55, y, cut(p.n, fs * 7, fs * .66), {anchor: 'start', size: fs * .66, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3"'}) : '') + '</g>'; }); });
        return {h: 2 * Rr + fs * 2.2, svg, legend: cats.map((c, i) => ({label: c, color: pick(spec, i, '')})), desc: i18n('Cible : {n} éléments, {c} catégories ; {w} au centre.', {n: String(P.length), c: String(cats.length), w: i18n(inv ? 'les notes basses' : 'les notes hautes')})};
    }
    const sampleBull = () => ({o: {title: i18n('Ce que je sais de mes ancêtres (exemple inventé)'), rings: 6, min: 0, max: 6},
        rows: [['Jean MAZAUD', 6, 'Génération 2'], ['Marie LACOMBE', 5, 'Génération 2'], ['Pierre MAZAUD', 5, 'Génération 3'], ['Anne DURAND', 3, 'Génération 3'], ['Louis LACOMBE', 4, 'Génération 3'], ['Jeanne VALOMBRE', 2, 'Génération 3'],
            ['Antoine MAZAUD', 3, 'Génération 4'], ['Louise DURAND', 1, 'Génération 4'], ['Jean DURAND', 2, 'Génération 4'], ['Marie VALOMBRE', 0, 'Génération 4'], ['Pierre LACOMBE', 4, 'Génération 4'], ['Anne MAZAUD', 1, 'Génération 4']].map(([name, score, cat]) => ({name, score: String(score), category: i18n('Génération {n}', {n: cat.slice(-1)})}))});
    async function bullFrom(spec) {
        const {D} = await fam(), root = rootOf(D), S = sosaOf(D, root, 5), rows = [];
        S.forEach((p, s) => { if (s === 1 || D.isLiving(p)) return; const sc = [ok(p.by), ok(p.dy), !!p.bp, !!p.dp, !!p.occ, !!(p.fa || p.mo)].filter(Boolean).length; rows.push({name: D.nameOf(p), score: String(sc), category: i18n('Génération {n}', {n: String(Math.floor(Math.log2(s)) + 1)})}); });
        if (!rows.length) throw new Error(i18n('Aucun ancêtre connu de la personne de départ.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Ce que je sais de mes ancêtres (6 = tout)'), rings: 6, min: 0, max: 6}};
    }

    /* ═════════ 🌸 Fleurs de données ═════════ */
    function dataflowers(spec, W, fs) {
        const o = spec.o || {}, L = longTable(spec, 10, 60);
        if (!L.items.length || L.meas.length < 2) return empty(W, fs, 'Ajoute des lignes : un élément, une mesure (au moins deux mesures) et une valeur.');
        const mx = L.meas.map(m => Math.max(...L.items.map(i => L.get(i, m)).filter(ok), 0)), gm = Math.max(...mx) || 1, norm = (v, k) => (!ok(v) || v <= 0 ? 0 : clamp(v / ((o.scale === 'global' ? gm : mx[k]) || 1), 0, 1));
        const cols = clamp(Math.floor(W / (fs * 10)), 2, 6), cw = W / cols, Rr = cw / 2 - fs * .8, stem = o.stem !== false, ch = 2 * Rr + fs * 2 + (stem ? Rr * .5 : 0), cStem = color(o.stemColor, '#2e7d4f'), cHeart = color(o.heartColor, '#e0a526'), m = L.meas.length;
        const petal = (cx, cy, len, a, w) => { const [tx, ty] = polar(cx, cy, len, a), [l1x, l1y] = polar(cx, cy, len * .55, a - w), [l2x, l2y] = polar(cx, cy, len * .55, a + w); return `M${pt(cx, cy)}Q${pt(l1x, l1y)} ${pt(tx, ty)}Q${pt(l2x, l2y)} ${pt(cx, cy)}Z`; };
        let svg = '';
        L.items.forEach((it, i) => { const cx = (i % cols + .5) * cw, cy = Math.floor(i / cols) * ch + Rr + fs * .3, w = Math.min(28, 180 / m);
            svg += `<g data-p4-flower="${i}">`;
            if (stem) svg += `<path d="M${pt(cx, cy)}Q${pt(cx - Rr * .15, cy + Rr * .8)} ${pt(cx, cy + Rr * 1.45)}" fill="none" stroke="${cStem}" stroke-width="2.2"/>`;
            L.meas.forEach((me, k) => { const v = L.get(it, me), len = Rr * (.12 + .88 * norm(v, k)); svg += `<path data-p4-petal="${k}" d="${petal(cx, cy, len, -90 + k * 360 / m, w)}" fill="${pick(spec, k, '')}" fill-opacity=".85" stroke="${INK}" stroke-width=".7">${tip(`${it} · ${me} : ${ok(v) ? fmtV(v) : '—'}`)}</path>`; });
            svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Math.max(2.5, Rr * .1))}" fill="${cHeart}" stroke="${INK}"/>` + T(cx, cy + Rr + (stem ? Rr * .5 : 0) + fs * .8, cut(it, cw - fs * .4, fs * .75), {size: fs * .75, weight: 700}) + '</g>'; });
        return {h: Math.ceil(L.items.length / cols) * ch + fs * .5, svg, legend: L.meas.map((me, k) => ({label: `${me} (${i18n('max.')} ${fmtV(o.scale === 'global' ? gm : mx[k])})`, color: pick(spec, k, '')})), desc: i18n('Fleurs de données : {n} fleurs, {m} pétales chacune.', {n: String(L.items.length), m: String(m)})};
    }
    const FL_M = () => [i18n('Personnes'), i18n('Enfants par couple'), i18n('Âge au décès'), i18n('Lieux'), i18n('Métiers')];
    const sampleFlowers = () => { const M = FL_M(), V = {MAZAUD: [42, 5.1, 58, 9, 6], LACOMBE: [18, 6.3, 51, 4, 3], DURAND: [15, 3.8, 63, 7, 5], VALOMBRE: [12, 4.4, 47, 3, 2]}, rows = [];
        Object.entries(V).forEach(([it, v]) => v.forEach((x, k) => rows.push({item: it, measure: M[k], value: String(x)}))); return {o: {title: i18n('Quatre familles en fleurs (exemple inventé)')}, rows}; };
    async function flowersFrom(spec) {
        const {D, P, ev} = await fam(), by = new Map(), M = FL_M(); P.forEach(p => { const l = surnameOf(p); if (l) { if (!by.has(l)) by.set(l, []); by.get(l).push(p); } });
        const top = [...by.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 12); if (!top.length) throw nothing(); const rows = [];
        top.forEach(([l, L]) => { const ages = deathAges(L).map(p => p.dy - p.by), par = L.filter(p => D.kids.has(p.id)), kids = par.reduce((s, p) => s + D.kids.get(p.id).length, 0), ids = new Set(L.map(p => p.id)), pl = new Set(ev.filter(e => ids.has(e[0])).map(e => e[3])), occ = new Set(L.map(p => fold(p.occ)).filter(Boolean));
            [L.length, par.length ? kids / par.length : 0, ages.length ? mean(ages) : 0, pl.size, occ.size].forEach((v, k) => rows.push({item: l, measure: M[k], value: String(r1(v))})); });
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les familles de ma base en fleurs')}};
    }

    /* ═════════ 🌳 Arbre de Pythagore ═════════ */
    function pyTree(spec) {
        const N = new Map(), order = []; rowsOf(spec, 'rows', 1500).forEach(r => { const n = str(r.name, 60); if (!n || N.has(n)) return; N.set(n, {n, par: str(r.parent, 60), v: num(r.value), kids: []}); order.push(n); });
        const roots = []; order.forEach(n => { const x = N.get(n), p = x.par && x.par !== n ? N.get(x.par) : null; if (p) p.kids.push(x); else roots.push(x); });
        const seen = new Set(), tot = x => { if (seen.has(x)) return 0; seen.add(x); const s = x.kids.reduce((a, k) => a + tot(k), 0); x.t = x.kids.length ? Math.max(s, ok(x.v) && x.v > 0 ? x.v : 0) : ok(x.v) && x.v > 0 ? x.v : 1; return x.t; };
        roots.forEach(tot); return roots.length === 1 ? roots[0] : {n: str(spec.o?.rootName, 60) || i18n('Tout'), kids: roots, t: roots.reduce((s, r) => s + r.t, 0)};
    }
    function pythagoras(spec, W, fs) {
        const o = spec.o || {}, root = rowsOf(spec).length ? pyTree(spec) : null;
        if (!root || !root.kids?.length) return empty(W, fs, 'Ajoute une hiérarchie : un nom, son parent (vide pour le tronc) et une valeur.');
        const depthMax = clamp(Math.round(num(o.depth)) || 8, 2, 12), sq0 = [], cT = color(o.trunkColor, '#6b4f3a'), cL = color(o.leafColor, '#59a14f');
        const walk = (x, p0, p1, d) => { const ux = p1[0] - p0[0], uy = p1[1] - p0[1], s = Math.hypot(ux, uy); if (s < .002) return; const nx = uy, ny = -ux, q0 = [p0[0] + nx, p0[1] + ny], q1 = [p1[0] + nx, p1[1] + ny];
            sq0.push({x, d, P: [p0, p1, q1, q0]}); if (!x.kids?.length || d >= depthMax) return;
            const c = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2], r = s / 2, u = [ux / s, uy / s], n = [nx / s, ny / s], tot = x.kids.reduce((a, k) => a + k.t, 0) || 1;
            const at = al => [c[0] + r * (-Math.cos(al) * u[0] + Math.sin(al) * n[0]), c[1] + r * (-Math.cos(al) * u[1] + Math.sin(al) * n[1])];
            let al = 0; x.kids.forEach(k => { const a2 = al + Math.PI * k.t / tot; walk(k, at(al), at(a2), d + 1); al = a2; }); };
        walk(root, [0, 0], [1, 0], 0);
        const xs = sq0.flatMap(s => s.P.map(p => p[0])), ys = sq0.flatMap(s => s.P.map(p => p[1])), bx = [Math.min(...xs), Math.max(...xs)], by_ = [Math.min(...ys), Math.max(...ys)];
        const sc = Math.min((W - 4) / (bx[1] - bx[0]), (W * 1.1) / (by_[1] - by_[0])), H = (by_[1] - by_[0]) * sc, X = p => 2 + (p[0] - bx[0]) * sc + (W - 4 - (bx[1] - bx[0]) * sc) / 2, Y = p => (p[1] - by_[0]) * sc + 2;
        const dm = Math.max(...sq0.map(s => s.d)) || 1;
        let svg = '';
        sq0.forEach((s, i) => { const side = Math.hypot(s.P[1][0] - s.P[0][0], s.P[1][1] - s.P[0][1]) * sc, c = s.x.kids?.length && s.d < depthMax ? mix(cT, cL, s.d / dm * .7) : cL, ctr = s.P.reduce((a, p) => [a[0] + X(p) / 4, a[1] + Y(p) / 4], [0, 0]);
            svg += `<g data-p4-sq="${i}" data-depth="${s.d}">${tip(`${s.x.n} : ${fmtV(s.x.t)}`)}<path d="M${s.P.map(p => pt(X(p), Y(p))).join('L')}Z" fill="${c}" stroke="${INK}" stroke-width="${side > 20 ? 1 : .4}"/>`;
            if (o.labels !== false && side > fs * 2.4) { const ang = Math.atan2(Y(s.P[1]) - Y(s.P[0]), X(s.P[1]) - X(s.P[0])) / RAD; svg += T(ctr[0], ctr[1], cut(s.x.n, side * .9, clamp(side / 6, 6, fs * .85)), {size: clamp(side / 6, 6, fs * .85), weight: 700, fill: '#ffffff', rotate: Math.abs(ang) > 90 ? ang + 180 : ang}); }
            svg += '</g>'; });
        return {h: H + 6, svg, legend: [{label: i18n('Le tronc et les branches'), color: cT}, {label: i18n('Les feuilles'), color: cL}], desc: i18n('Arbre de Pythagore : {n} carrés ; chaque carré a la taille de sa valeur et porte ses enfants.', {n: String(sq0.length)})};
    }
    const samplePyth = () => ({o: {title: i18n('Les branches de la famille (exemple inventé)')},
        rows: [['Jean MAZAUD', '', ''], ['Côté MAZAUD', 'Jean MAZAUD', ''], ['Côté LACOMBE', 'Jean MAZAUD', ''], ['Pierre MAZAUD', 'Côté MAZAUD', ''], ['Anne DURAND', 'Côté MAZAUD', ''], ['Louis LACOMBE', 'Côté LACOMBE', ''], ['Marie VALOMBRE', 'Côté LACOMBE', ''],
            ['Antoine MAZAUD', 'Pierre MAZAUD', 12], ['Louise MAZAUD', 'Pierre MAZAUD', 7], ['Jean DURAND', 'Anne DURAND', 9], ['Jeanne DURAND', 'Anne DURAND', 3], ['Pierre LACOMBE', 'Louis LACOMBE', 6], ['Anne LACOMBE', 'Louis LACOMBE', 4], ['Louis VALOMBRE', 'Marie VALOMBRE', 5], ['Marie DURAND', 'Marie VALOMBRE', 2]]
            .map(([name, parent, value]) => ({name: name.startsWith('Côté') ? i18n('Côté {n}', {n: name.slice(5)}) : name, parent: parent.startsWith('Côté') ? i18n('Côté {n}', {n: parent.slice(5)}) : parent, value: String(value)}))});
    async function pythFrom(spec) {
        const {D} = await fam(), root = rootOf(D), S = sosaOf(D, root, 7), name = new Map(), used = new Map(), rows = [];
        const label = (p, s) => { if (name.has(s)) return name.get(s); let n = D.isLiving(p) ? i18n('Personne vivante') : D.nameOf(p); const k = used.get(n) || 0; used.set(n, k + 1); if (k) n += ` (${k + 1})`; name.set(s, n); return n; };
        [...S.keys()].sort((a, b) => a - b).forEach(s => { const p = S.get(s); rows.push({name: label(p, s), parent: s === 1 ? '' : label(S.get(s >> 1), s >> 1), value: ''}); });
        if (rows.length < 2) throw new Error(i18n('Aucun ancêtre connu de la personne de départ.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Mes ancêtres en arbre de Pythagore')}};
    }

    /* ═════════ ⭕ Courbe en cercle ═════════ */
    function radialline(spec, W, fs) {
        const o = spec.o || {}, by = new Map(); rowsOf(spec, 'rows', 6000).forEach(r => { const y = Math.round(num(r.year)), m = Math.round(num(r.month)), v = num(r.value); if (!ok(y) || !(m >= 1 && m <= 12) || !ok(v)) return; if (!by.has(y)) by.set(y, new Array(12).fill(NaN)); by.get(y)[m - 1] = v; });
        const ys = [...by.keys()].sort((a, b) => a - b).slice(-60);
        if (!ys.length) return empty(W, fs, 'Ajoute des valeurs : l’année, le mois (1 à 12) et la valeur.');
        const all = ys.flatMap(y => by.get(y).filter(ok)), tk = ticks(Math.min(...all), Math.max(...all) === Math.min(...all) ? Math.min(...all) + 1 : Math.max(...all), 4), Rr = Math.min(W / 2 - fs * 2, 240), r0 = Rr * .18, cx = W / 2, cy = Rr + fs * 1.4;
        const rad = v => r0 + (v - tk.lo) / ((tk.hi - tk.lo) || 1) * (Rr - r0), ang = m => -90 + m * 30, c0 = color(o.oldColor, '#9ecae1'), c1 = color(o.newColor, '#b2182b'), MS = MSHORT();
        let svg = '';
        tk.ticks.forEach(v => { svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rad(v))}" fill="none" stroke="${LINE}" stroke-width=".7"/>` + T(cx + 3, cy - rad(v) - fs * .35, fmtV(v), {anchor: 'start', size: fs * .62, fill: MUTED}); });
        MS.forEach((m, i) => { const [x, y] = polar(cx, cy, Rr, ang(i)), [lx, ly] = polar(cx, cy, Rr + fs * .9, ang(i)); svg += `<line x1="${r1(cx)}" y1="${r1(cy)}" x2="${r1(x)}" y2="${r1(y)}" stroke="${LINE}" stroke-width=".6"/>` + T(lx, ly, m, {size: fs * .7, fill: MUTED}); });
        ys.forEach((y, k) => { const v = by.get(y), c = mix(c0, c1, ys.length > 1 ? k / (ys.length - 1) : 1), P = v.map((x, i) => (ok(x) ? polar(cx, cy, rad(x), ang(i)) : null)), full = P.every(Boolean);
            let d = '', on = false; P.forEach(p => { if (!p) { on = false; return; } d += (on ? 'L' : 'M') + pt(p[0], p[1]); on = true; }); if (full) d += 'Z';
            svg += `<path data-p4-ring="${y}" d="${d}" fill="none" stroke="${c}" stroke-width="${k === ys.length - 1 ? 2.6 : 1.4}" stroke-opacity="${k === ys.length - 1 ? 1 : .8}">${tip(String(y))}</path>`; });
        const unit = str(o.unit, 30); svg += T(cx, cy - (unit ? fs * .4 : 0), `${ys[0]}–${ys.at(-1)}`, {size: fs * .72, weight: 700}) + (unit ? T(cx, cy + fs * .5, unit, {size: fs * .66, fill: MUTED}) : '');
        return {h: 2 * Rr + fs * 3, svg, legend: [{label: String(ys[0]), color: c0}, ...(ys.length > 1 ? [{label: String(ys.at(-1)), color: c1}] : [])], desc: i18n('Courbe en cercle : {n} tours, un par année.', {n: String(ys.length)})};
    }
    const sampleRadialLine = () => { const r = rnd('cercle'), rows = []; for (let y = 1850; y <= 1900; y += 10) for (let m = 1; m <= 12; m++) rows.push({year: String(y), month: String(m), value: String(Math.round(18 + (y - 1850) * .12 + 7 * Math.cos((m - 3) / 12 * 2 * Math.PI) + (r() - .5) * 3))});
        return {o: {title: i18n('Les naissances selon le mois, décennie par décennie (exemple inventé)')}, rows}; };
    async function radialLineFrom(spec) {
        const {P} = await fam(), m = new Map(); P.forEach(p => { const d = ymd(p.bt); if (!d) return; const y = Math.floor(d[0] / 25) * 25, k = y + '|' + d[1]; m.set(k, (m.get(k) || 0) + 1); });
        if (!m.size) throw new Error(i18n('Il faut des naissances datées au jour près (au moins quelques années).'));
        const ys = [...new Set([...m.keys()].map(k => +k.split('|')[0]))], rows = []; ys.forEach(y => { for (let mo = 1; mo <= 12; mo++) rows.push({year: String(y), month: String(mo), value: String(m.get(y + '|' + mo) || 0)}); });
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les naissances selon le mois, par quart de siècle')}};
    }

    /* ═════════ 🍩 Carte de chaleur en rond ═════════ */
    const DAYS = () => ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].map(d => i18n(d));
    const arc = (cx, cy, r0, r1_, a0, a1) => { const [ax, ay] = polar(cx, cy, r1_, a0), [bx, by] = polar(cx, cy, r1_, a1), [c_x, c_y] = polar(cx, cy, r0, a1), [dx, dy] = polar(cx, cy, r0, a0), lg = a1 - a0 > 180 ? 1 : 0;
        return `M${pt(ax, ay)}A${r1(r1_)} ${r1(r1_)} 0 ${lg} 1 ${pt(bx, by)}L${pt(c_x, c_y)}${r0 > .1 ? `A${r1(r0)} ${r1(r0)} 0 ${lg} 0 ${pt(dx, dy)}` : ''}Z`; };
    function radialheat(spec, W, fs) {
        const o = spec.o || {}, rings = [], V = new Map(); rowsOf(spec, 'rows', 5000).forEach(r => { const d = str(r.day, 30), h = Math.floor(num(r.hour)), v = num(r.value); if (!d || !(h >= 0 && h <= 23) || !ok(v)) return; if (!rings.includes(d)) { if (rings.length >= 14) return; rings.push(d); } V.set(d + '|' + h, (V.get(d + '|' + h) || 0) + v); });
        if (!rings.length) return empty(W, fs, 'Ajoute des valeurs : le jour (ou une autre catégorie), l’heure (0 à 23) et la valeur.');
        const vals = [...V.values()], lo = Math.min(0, ...vals), hi = Math.max(...vals) || 1, Rr = Math.min(W / 2 - fs * 1.6, 250), r0 = Rr * .3, rw = (Rr - r0) / rings.length, cx = W / 2, cy = Rr + fs * 1.4, c0 = color(o.lowColor, '#fff5eb'), c1 = color(o.highColor, '#7f2704');
        let svg = '';
        rings.forEach((d, i) => { for (let h = 0; h < 24; h++) { const v = V.get(d + '|' + h), a0 = -90 + h * 15, ra = r0 + i * rw;
            svg += `<path data-p4-cell="${i}-${h}" d="${arc(cx, cy, ra, ra + rw, a0, a0 + 15)}" fill="${ok(v) ? mix(c0, c1, (v - lo) / ((hi - lo) || 1)) : '#f1f2f4'}" stroke="#ffffff" stroke-width=".6">${tip(`${d} · ${h} h : ${ok(v) ? fmtV(v) : '—'}`)}</path>`; }
            if (o.names !== false && rw > fs * .55) svg += T(cx + 2, cy - r0 - (i + .5) * rw, cut(d, fs * 5, Math.min(fs * .6, rw * .8)), {anchor: 'start', size: Math.min(fs * .6, rw * .8), weight: 700, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"'}); });
        for (let h = 0; h < 24; h += (W < 500 ? 3 : 1)) { const [x, y] = polar(cx, cy, Rr + fs * .7, -90 + h * 15 + 7.5); svg += T(x, y, `${h}`, {size: fs * .66, fill: MUTED, weight: h % 6 ? 400 : 700}); }
        svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rr)}" fill="none" stroke="${INK}"/>` + T(cx, cy, i18n('heures'), {size: fs * .72, fill: MUTED});
        return {h: 2 * Rr + fs * 3, svg, legend: [{label: i18n('Peu ({v})', {v: fmtV(lo)}), color: c0}, {label: i18n('Beaucoup ({v})', {v: fmtV(hi)}), color: c1}], desc: i18n('Carte de chaleur en rond : {n} anneaux × 24 heures.', {n: String(rings.length)})};
    }
    const sampleRadialHeat = () => { const r = rnd('rond'), rows = []; DAYS().forEach((d, i) => { for (let h = 0; h < 24; h++) { const work = h >= 7 && h <= 18 && i < 6 ? 6 : 0, eve = h >= 19 && h <= 21 ? 4 : 0, sun = i === 6 && h >= 9 && h <= 11 ? 8 : 0; rows.push({day: d, hour: String(h), value: String(Math.round(work + eve + sun + r() * 2))}); } });
        return {o: {title: i18n('Les heures des actes notés au registre, jour par jour (exemple inventé)')}, rows}; };

    /** ☀️ le soleil chez nous (heritage-diagram-pousses.js : sunTimes), en heure solaire du lieu : aucun nom, seulement des lieux de la famille placés sur la carte */
    const sunOf = () => { const ST = ext.diagramPousses?.sunTimes; if (!ST) throw new Error(i18n('Le calcul du soleil n’est pas chargé. Réessaie dans un instant.')); return ST; };
    /** les lieux de la famille (n au plus) : la naissance de la personne de départ d'abord, puis les lieux les plus notés */
    async function sunPlaces(n) {
        const {D, ev} = await fam(), r = D.byId.get(D.startId), c = new Map(); ev.forEach(e => { if (D.ll(e[3])) c.set(e[3], (c.get(e[3]) || 0) + 1); });
        const first = r && !D.isLiving(r) && r.bp && D.ll(r.bp) ? [r.bp] : [], out = [...new Set([...first, ...[...c.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0])])].slice(0, n);
        if (!out.length) throw new Error(i18n('Aucun lieu de la famille n’est placé sur la carte (latitude, longitude).'));
        return out.map(pl => { const [lat, lon] = D.ll(pl); return {name: D.placeName(pl), lat, lon}; });
    }
    /** lever et coucher en minutes, heure solaire du lieu (null : le soleil ne se lève ou ne se couche pas) */
    const sunDay = (m, d, p) => { const t = sunOf()(1900, m, d, p.lat, p.lon); return ok(t.rise) && ok(t.set) ? {rise: t.rise + p.lon * 4, set: t.set + p.lon * 4} : null; };
    /** minutes de jour dans chaque heure (0 à 60) */
    const lightIn = (h, s) => { const a = h * 60, b = a + 60; return Math.round(Math.max(0, Math.min(b, s.set) - Math.max(a, s.rise))); };
    /** sunm : un anneau par mois (le 15) au lieu de la famille ; sunp : un anneau par lieu de la famille, au 21 juin et au 21 décembre */
    async function radialHeatFrom(spec, key) {
        const rows = []; let title;
        if (key === 'sunp') {
            const PL = await sunPlaces(6);
            [[6, 21, '21 juin'], [12, 21, '21 décembre']].forEach(([m, d, w]) => PL.forEach(p => { const s = sunDay(m, d, p); if (s) for (let h = 0; h < 24; h++) rows.push({day: `${p.name} · ${i18n(w)}`, hour: String(h), value: String(lightIn(h, s))}); }));
            title = i18n('Les minutes de jour à chaque heure, dans les lieux de ma famille (heure solaire)');
        } else {
            const [p] = await sunPlaces(1), M = MSHORT();
            for (let m = 1; m <= 12; m++) { const s = sunDay(m, 15, p); if (s) for (let h = 0; h < 24; h++) rows.push({day: M[m - 1], hour: String(h), value: String(lightIn(h, s))}); }
            title = i18n('Les minutes de jour à chaque heure, mois par mois, à {p} (heure solaire)', {p: p.name});
        }
        if (!rows.length) throw new Error(i18n('Le soleil ne se lève ou ne se couche pas ces jours-là à cet endroit.'));
        return {...spec, rows, o: {...(spec.o || {}), title}};
    }

    /* ═════════ 🕛 Horloge de 24 h ═════════ */
    function clock24(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec, 'rows', 400).map(r => ({a: str(r.activity, 40), w: str(r.who, 40), f: minOf(r.from), t: minOf(r.to)})).filter(p => p.a && ok(p.f) && ok(p.t) && p.f !== p.t);
        if (!P.length) return empty(W, fs, 'Ajoute des moments : l’activité, de (7:30), à (12:00), et qui (facultatif).');
        const lanes = [...new Set(P.map(p => p.w))].slice(0, 6), acts = [...new Set(P.map(p => p.a))], Rr = Math.min(W / 2 - fs * 1.8, 240), r0 = Rr * .35, lw = (Rr - r0) / lanes.length, cx = W / 2, cy = Rr + fs * 1.6, A = m => -90 + m / 4;
        // 🎬 l'heure lue (o.avance) : l'aiguille avance de minuit à minuit, le ciel change de couleur, le moment en cours ressort
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, now = av === null ? null : Math.min(1439, av * 1440), inside = p => { const t = p.t > p.f ? p.t : p.t + 1440; return (now >= p.f && now < t) || (now + 1440 >= p.f && now + 1440 < t); };
        const sky = () => { const d = clamp(Math.sin((now / 60 - 6) / 24 * 2 * Math.PI) * 1.4 + .5, 0, 1), a = [59, 73, 120], b = [207, 232, 250]; return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * d).toString(16).padStart(2, '0')).join(''); };
        let svg = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rr)}" fill="${now === null ? '#f7f7f4' : sky()}" stroke="${INK}" stroke-width="1.4"/>`;
        if (o.night !== false) svg += `<path d="${arc(cx, cy, r0, Rr, A(21 * 60), A(30 * 60))}" fill="${color(o.nightColor, '#2b3044')}" fill-opacity=".12"/>`;
        P.forEach((p, i) => { const li = lanes.indexOf(p.w); if (li < 0) return; const t = p.t > p.f ? p.t : p.t + 1440, ra = r0 + li * lw, c = pick(spec, acts.indexOf(p.a), '');
            svg += `<path data-p4-seg="${i}" data-min="${t - p.f}" d="${arc(cx, cy, ra + 1, ra + lw - 1, A(p.f), A(t))}" fill="${c}" stroke="${INK}" stroke-width="${now !== null && inside(p) ? 3 : '.8'}"${now !== null && !inside(p) ? ` opacity="${p.f <= now ? .75 : .3}"` : ''}>${tip(`${p.w ? p.w + ' · ' : ''}${p.a} : ${hhmm(p.f)} → ${hhmm(t)}`)}</path>`;
            const mid = A((p.f + t) / 2), [x, y] = polar(cx, cy, ra + lw / 2, mid), len = (t - p.f) / 1440 * 2 * Math.PI * (ra + lw / 2);
            if (o.labels !== false && len > textW(p.a, fs * .62) + 6 && lw > fs * .8) svg += T(x, y, p.a, {size: fs * .62, weight: 700, fill: INK, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"'}); });
        for (let h = 0; h < 24; h++) { const [x1, y1] = polar(cx, cy, Rr, A(h * 60)), [x2, y2] = polar(cx, cy, Rr - (h % 6 ? 4 : 9), A(h * 60)), [lx, ly] = polar(cx, cy, Rr + fs * .75, A(h * 60));
            svg += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${INK}" stroke-width="${h % 6 ? .8 : 1.6}"/>` + ((W >= 500 || h % 3 === 0) ? T(lx, ly, `${h}`, {size: fs * .66, weight: h % 6 ? 400 : 700, fill: h % 6 ? MUTED : INK}) : ''); }
        if (lanes.length > 1 || lanes[0]) lanes.forEach((w, i) => { svg += T(cx, cy - r0 - (i + .5) * lw, cut(w, fs * 6, Math.min(fs * .6, lw * .7)), {size: Math.min(fs * .6, lw * .7), fill: MUTED, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2"'}); });
        if (now !== null) { const [hx, hy] = polar(cx, cy, Rr, A(now)), [ix, iy] = polar(cx, cy, r0 * .8, A(now)), say = hhmm(Math.floor(now)), on = [...new Set(P.filter(p => lanes.includes(p.w) && inside(p)).map(p => p.a))].slice(0, 3); AX.say([say, ...on].join(' · '));
            svg += `<line class="dga-now" x1="${r1(ix)}" y1="${r1(iy)}" x2="${r1(hx)}" y2="${r1(hy)}" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>` + AX.cap(cx, cy - fs * (on.length ? .7 : 0), say, fs * 1.4, {anchor: 'middle', fill: INK}) + on.map((p, i) => AX.cap(cx, cy + fs * (.55 + i * .85), cut(p, r0 * 1.7, fs * .72), fs * .72, {anchor: 'middle', fill: INK})).join(''); }
        else svg += T(cx, cy, i18n('24 heures'), {size: fs * .8, weight: 700});
        return {h: 2 * Rr + fs * 3.2, svg, legend: acts.map((a, i) => ({label: a, color: pick(spec, i, '')})), desc: i18n('Horloge de 24 h : {n} moments, {a} activités.', {n: String(P.length), a: String(acts.length)})};
    }
    const sampleClock = () => ({o: {title: i18n('Une journée à la ferme des MAZAUD vers 1880 (exemple inventé)')},
        rows: [['Dormir', '21:00', '4:30', 'Pierre MAZAUD'], ['Traire et soigner les bêtes', '4:30', '6:30', 'Pierre MAZAUD'], ['Aux champs', '7:00', '12:00', 'Pierre MAZAUD'], ['Repas', '12:00', '13:00', 'Pierre MAZAUD'], ['Aux champs', '13:00', '18:30', 'Pierre MAZAUD'], ['Veillée', '19:30', '21:00', 'Pierre MAZAUD'],
            ['Dormir', '21:30', '5:00', 'Marie LACOMBE'], ['Traire et soigner les bêtes', '5:00', '7:00', 'Marie LACOMBE'], ['Maison et enfants', '7:00', '12:00', 'Marie LACOMBE'], ['Repas', '12:00', '13:00', 'Marie LACOMBE'], ['Au lavoir', '14:00', '17:00', 'Marie LACOMBE'], ['Veillée', '19:30', '21:30', 'Marie LACOMBE']]
            .map(([activity, from, to, who]) => ({activity: i18n(activity), from, to, who}))});
    const hm24 = m => { const t = Math.round(((m % 1440) + 1440) % 1440); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
    /** sun : le jour et la nuit au lieu de la famille (naissance de la personne de départ, sinon le lieu le plus noté), aux solstices et à l'équinoxe ;
     *  places : le jour et la nuit du 21 décembre dans les lieux de la famille (4 au plus), une couronne par lieu ; toujours en heure solaire du lieu */
    async function clockFrom(spec, key) {
        const rows = [], add = (s, who) => rows.push({activity: i18n('Jour'), from: hm24(s.rise), to: hm24(s.set), who}, {activity: i18n('Nuit'), from: hm24(s.set), to: hm24(s.rise), who});
        if (key === 'places') {
            (await sunPlaces(4)).forEach(p => { const s = sunDay(12, 21, p); if (s) add(s, p.name); });
            if (!rows.length) throw new Error(i18n('Le soleil ne se lève ou ne se couche pas ces jours-là à cet endroit.'));
            return {...spec, rows, o: {...(spec.o || {}), night: false, title: i18n('Le jour et la nuit du 21 décembre dans les lieux de ma famille (heure solaire)')}};
        }
        const [p] = await sunPlaces(1);
        [[12, 21, '21 décembre'], [3, 20, '20 mars'], [6, 21, '21 juin']].forEach(([m, d, w]) => { const s = sunDay(m, d, p); if (s) add(s, i18n(w)); });
        if (!rows.length) throw new Error(i18n('Le soleil ne se lève ou ne se couche pas ces jours-là à cet endroit.'));
        return {...spec, rows, o: {...(spec.o || {}), night: false, title: i18n('Le jour et la nuit à {p} (heure solaire)', {p: p.name})}};
    }

    /* ═════════ 🔼 Pyramide à étages ═════════ */
    function steppyramid(spec, W, fs) {
        const o = spec.o || {}, P0 = rowsOf(spec, 'rows', 30).map(r => ({n: str(r.label, 80), v: num(r.value), note: str(r.note, 120)})).filter(p => p.n);
        if (!P0.length) return empty(W, fs, 'Ajoute des étages : un nom (et une valeur, une note) ; le premier est en haut.');
        const P = o.order === 'bottom' ? [...P0].reverse() : P0, prop = o.widths === 'value' && P.every(p => ok(p.v) && p.v > 0), vm = Math.max(...P.map(p => (ok(p.v) ? p.v : 0))) || 1, n = P.length;
        const lh = clamp(fs * 2.6, 26, 56), maxW = W - fs, cA = color(o.topColor, '#f28e2b'), cB = color(o.baseColor, '#1f4e79');
        let svg = '';
        P.forEach((p, i) => { const w = prop ? Math.max(fs * 2, maxW * p.v / vm) : maxW * (.25 + .75 * (i + 1) / n), x = (W - w) / 2, y = i * lh, c = mix(cA, cB, n > 1 ? i / (n - 1) : 0), f = clamp(lh * .34, 8, fs);
            const txt = `${p.n}${ok(p.v) ? ' · ' + fmtV(p.v) : ''}`, fits = textW(txt, f) < w - 8;
            svg += `<g data-p4-step="${i}" data-w="${r1(w)}">${tip(`${txt}${p.note ? ' — ' + p.note : ''}`)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(lh - 3)}" fill="${c}" stroke="${INK}" stroke-width="1.4"/>`
                + T(W / 2, y + (lh - 3) / 2 - (p.note && fits && lh > fs * 2.2 ? f * .45 : 0), fits ? txt : cut(txt, w - 6, f), {size: f, weight: 800, fill: contrast(c)})
                + (p.note && fits && lh > fs * 2.2 ? T(W / 2, y + (lh - 3) / 2 + f * .65, cut(p.note, w - 8, f * .72), {size: f * .72, fill: contrast(c)}) : '') + '</g>'; });
        return {h: n * lh + fs * .4, svg, legend: [], desc: i18n('Pyramide à étages : {n} étages.', {n: String(n)})};
    }
    const samplePyr = () => ({o: {title: i18n('La société du village vers 1850 (exemple inventé)'), widths: 'value'},
        rows: [['Le notaire et le curé', 2, 'VALOMBRE'], ['Les propriétaires', 9, 'LACOMBE'], ['Les artisans et marchands', 24, 'DURAND'], ['Les cultivateurs', 61, 'MAZAUD'], ['Les journaliers et domestiques', 88, '']].map(([label, value, note]) => ({label: i18n(label), value: String(value), note: note ? i18n('dont les {n}', {n: note}) : ''}))});
    async function pyrFrom(spec) {
        const {D} = await fam(), root = rootOf(D), S = sosaOf(D, root, 10), g = new Map(); S.forEach((p, s) => { if (s > 1) { const k = Math.floor(Math.log2(s)); g.set(k, (g.get(k) || 0) + 1); } });
        if (!g.size) throw new Error(i18n('Aucun ancêtre connu de la personne de départ.'));
        const rows = [...g.keys()].sort((a, b) => a - b).map(k => ({label: i18n('Génération {n}', {n: String(k + 1)}), value: String(g.get(k)), note: i18n('{n} sur {m} possibles', {n: String(g.get(k)), m: String(2 ** k)})}));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Mes ancêtres connus, génération par génération'), widths: 'value', order: ''}};
    }

    /* ═════════ ⚛ Tableau périodique pour n'importe quelles données ═════════ */
    function periodicany(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec, 'rows', 300).map((r, i) => ({sym: str(r.symbol, 4), n: str(r.name, 60), no: str(r.number, 8) || String(i + 1), row: Math.round(num(r.row)), col: Math.round(num(r.col)), cat: str(r.category, 40), sub: str(r.sub, 30)})).filter(p => p.n || p.sym);
        if (!P.length) return empty(W, fs, 'Ajoute des cases : un symbole, un nom, et si tu veux la ligne, la colonne, une catégorie et une valeur.');
        const N5 = ext.diagramNouveaux5, place = P.every(p => p.row >= 1 && p.col >= 1), cmax = place ? Math.max(...P.map(p => p.col)) : clamp(Math.round(num(o.cols)) || (W >= 640 ? 12 : 6), 3, 20);
        const cats = [...new Set(P.map(p => p.cat).filter(Boolean))], c = (W - 2) / cmax;
        let svg = '', ymax = 0;
        P.forEach((p, i) => { const col = place ? p.col - 1 : i % cmax, row = place ? p.row - 1 : Math.floor(i / cmax), x = col * c, y = row * c, fill = p.cat ? mix(pick(spec, cats.indexOf(p.cat), ''), '#ffffff', .4) : color(o.emptyColor, '#f1f2f4'), sym = p.sym || (N5?.symbolOf ? N5.symbolOf(p.n) : p.n.slice(0, 2));
            const args = {attr: 'data-p4-el', key: String(i), title: `${p.no}. ${p.n}${p.sub ? ' — ' + p.sub : ''}${p.cat ? ' (' + p.cat + ')' : ''}`, fill, num: p.no, symbol: sym, name: p.n, sub: p.sub};
            svg += N5?.cell ? N5.cell(x, y, c, args) : `<g data-p4-el="${i}"><rect x="${r1(x + 1)}" y="${r1(y + 1)}" width="${r1(c - 2)}" height="${r1(c - 2)}" fill="${fill}" stroke="${INK}"/>${T(x + c / 2, y + c / 2, sym, {size: c * .34, weight: 800})}</g>`; ymax = Math.max(ymax, y + c); });
        return {h: ymax + fs * .5, svg, legend: cats.map((k, i) => ({label: k, color: mix(pick(spec, i, ''), '#ffffff', .4)})), desc: i18n('Tableau périodique : {n} cases.', {n: String(P.length)})};
    }
    const samplePerAny = () => ({o: {title: i18n('Le tableau périodique des métiers de la famille (exemple inventé)'), cols: 6},
        rows: [['Cu', 'cultivateur', 'La terre', 31], ['Jo', 'journalier', 'La terre', 14], ['Vi', 'vigneron', 'La terre', 6], ['Me', 'meunier', 'La terre', 3], ['Fo', 'forgeron', 'L’artisanat', 5], ['Ti', 'tisserand', 'L’artisanat', 7],
            ['Ma', 'maçon', 'L’artisanat', 4], ['Sa', 'sabotier', 'L’artisanat', 2], ['Mr', 'marchand', 'Le commerce', 4], ['Au', 'aubergiste', 'Le commerce', 2], ['Se', 'servante', 'Le service', 9], ['Do', 'domestique', 'Le service', 5],
            ['In', 'instituteur', 'L’État, l’Église, l’école', 2], ['Ge', 'gendarme', 'L’État, l’Église, l’école', 1], ['No', 'notaire', 'L’État, l’Église, l’école', 1]]
            .map(([symbol, name, category, n], i) => ({symbol, name: i18n(name), number: String(i + 1), row: '', col: '', category: i18n(category), sub: i18n('{n} personnes', {n: String(n)})}))});
    async function perAnyFrom(spec) {
        const {P} = await fam(), by = new Map(); P.forEach(p => { const l = surnameOf(p); if (!l) return; const e = by.get(l) || {n: 0, y: Infinity}; e.n++; if (ok(p.by)) e.y = Math.min(e.y, p.by); by.set(l, e); });
        const L = [...by.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 60); if (!L.length) throw nothing();
        const rows = L.map(([l, e], i) => ({symbol: l.slice(0, 1) + l.slice(1, 2).toLowerCase(), name: l, number: String(i + 1), row: '', col: '', category: ok(e.y) ? i18n('{s}e siècle', {s: String(Math.floor(e.y / 100) + 1)}) : '', sub: i18n('{n} personnes', {n: String(e.n)})}));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Le tableau périodique des noms de ma base')}};
    }

    /* ═════════ 🧊 Barres en 3D isométriques ═════════ */
    function isobars(spec, W, fs) {
        const o = spec.o || {}, rws = [], cls = [], V = new Map(); rowsOf(spec, 'rows', 2000).forEach(r => { const a = str(r.row, 40), b = str(r.col, 40), v = num(r.value); if (!a || !b || !ok(v) || v < 0) return; if (!rws.includes(a)) { if (rws.length >= 16) return; rws.push(a); } if (!cls.includes(b)) { if (cls.length >= 16) return; cls.push(b); } V.set(a + '\u0001' + b, v); });
        if (!V.size) return empty(W, fs, 'Ajoute des valeurs : une ligne, une colonne et une valeur (positive).');
        const nr = rws.length, nc = cls.length, cos = Math.cos(30 * RAD), sin = .5, lab = fs * 6, u = Math.min((W - 2 * lab) / ((nr + nc) * cos), fs * 4), vmax = Math.max(...V.values()) || 1, hmax = clamp(W * .35, 80, 260);
        const ox = lab + nr * u * cos, oy = hmax + fs, P = (i, j, z) => [ox + (j - i) * u * cos, oy + (i + j) * u * sin - z], c0 = color(o.color, '#4e79a7'), c1 = color(o.highColor, '#d62728'), byV = o.colorBy !== 'one';
        const cells = []; rws.forEach((a, i) => cls.forEach((b, j) => cells.push({i, j, v: V.get(a + '\u0001' + b), a, b})));
        let svg = `<path d="M${pt(...P(0, 0, 0))}L${pt(...P(0, nc, 0))}L${pt(...P(nr, nc, 0))}L${pt(...P(nr, 0, 0))}Z" fill="#f1f2f4" stroke="${LINE}"/>`;
        cells.sort((p, q) => p.i + p.j - (q.i + q.j) || p.i - q.i).forEach(cl => { if (!ok(cl.v)) return; const g = .14, i = cl.i + g, j = cl.j + g, d = 1 - 2 * g, z = cl.v / vmax * hmax, c = byV ? mix(c0, c1, cl.v / vmax) : c0;
            const top = [P(i, j, z), P(i, j + d, z), P(i + d, j + d, z), P(i + d, j, z)], left = [P(i + d, j, 0), P(i + d, j + d, 0), P(i + d, j + d, z), P(i + d, j, z)], right = [P(i, j + d, 0), P(i + d, j + d, 0), P(i + d, j + d, z), P(i, j + d, z)];
            const poly = (Q, f) => `<path d="M${Q.map(q => pt(q[0], q[1])).join('L')}Z" fill="${f}" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"/>`;
            svg += `<g data-p4-bar="${cl.i}-${cl.j}" data-v="${cl.v}">${tip(`${cl.a} · ${cl.b} : ${fmtV(cl.v)}`)}${poly(left, mix(c, '#000000', .25))}${poly(right, mix(c, '#000000', .45))}${poly(top, mix(c, '#ffffff', .15))}</g>`; });
        rws.forEach((a, i) => { const [x, y] = P(i + .5, 0, 0); svg += T(x - fs * .4, y, cut(a, lab - fs * .4, fs * .7), {anchor: 'end', size: fs * .7}); });
        cls.forEach((b, j) => { const [x, y] = P(nr, j + .5, 0); svg += T(x + fs * .3, y + fs * .55, cut(b, lab, fs * .7), {anchor: 'start', size: fs * .7}); });
        const [, yb] = P(nr, nc, 0);
        return {h: yb + fs * 1.6, svg, legend: byV ? [{label: i18n('Petite valeur'), color: c0}, {label: i18n('Grande valeur ({v})', {v: fmtV(vmax)}), color: c1}] : [], desc: i18n('Barres en 3D : {r} lignes × {c} colonnes, la plus haute vaut {v}.', {r: String(nr), c: String(nc), v: fmtV(vmax)})};
    }
    const sampleIso = () => { const S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], C0 = ['17e', '18e', '19e', '20e'], N = [[3, 12, 28, 9], [1, 6, 14, 5], [0, 4, 11, 7], [2, 3, 6, 2]], rows = [];
        S.forEach((s, i) => C0.forEach((c, j) => rows.push({row: s, col: i18n('{s} siècle', {s: c}), value: String(N[i][j])}))); return {o: {title: i18n('Les naissances par nom et par siècle (exemple inventé)')}, rows}; };
    async function isoFrom(spec) {
        const {P} = await fam(), by = new Map(); P.forEach(p => { const l = surnameOf(p); if (l && ok(p.by)) by.set(l, (by.get(l) || 0) + 1); }); const top = new Set([...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]));
        const m = new Map(); P.forEach(p => { const l = surnameOf(p); if (!top.has(l) || !ok(p.by)) return; const k = l + '\u0001' + (Math.floor(p.by / 100) + 1); m.set(k, (m.get(k) || 0) + 1); });
        if (!m.size) throw nothing(); const sc = [...new Set([...m.keys()].map(k => +k.split('\u0001')[1]))].sort((a, b) => a - b).slice(-8), rows = [];
        [...top].forEach(l => sc.forEach(s => rows.push({row: l, col: i18n('{s}e siècle', {s: String(s)}), value: String(m.get(l + '\u0001' + s) || 0)})));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les naissances de ma base, par nom et par siècle')}};
    }

    /* ═════════ les cartes : fond (ext.diagramLoinDe.kit), habillage (ext.mapHabillage) ═════════ */
    const HB = () => ext.mapHabillage, KIT = () => ext.diagramLoinDe?.kit, GC = () => ext.diagramCartes, P7 = () => ext.diagramCartesPlus7?.P7;
    const MDEFS = {hbLoupe: false, hbTop: false, hbPhrase: true, hbPoster: false, hbDark: true};
    const llOk = (lat, lon) => ok(lat) && ok(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
    function mapFrame(spec, W, pts) {
        const o = spec.o || {}, kit = KIT(), box0 = [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
        if (kit?.frame) { const box = kit.padBox(box0, .12); return kit.frame({...spec, o: {...o, map: o.map || (kit.inFrance(box) ? 'fr' : 'monde')}}, W, box); }
        const b = [box0[0] - .5, box0[1] - .4, box0[2] + .5, box0[3] + .4], cl = Math.cos((b[1] + b[3]) / 2 * RAD), sx = W / ((b[2] - b[0]) * cl), h = clamp((b[3] - b[1]) * sx, 160, W * 1.1), sy = h / (b[3] - b[1]);
        const pr = {p: (lon, lat) => [(lon - b[0]) * cl * sx, (b[3] - lat) * sy], inv: (x, y) => [b[0] + x / (cl * sx), b[3] - y / sy]}, id = 'p4m' + Math.round(W + h);
        return {pr, w: W, h, uid: id, open: `<g data-geo-map="${id}"><rect width="${r1(W)}" height="${r1(h)}" fill="#f1f0ec"/>`, close: `<rect data-geo-hit="1" width="${r1(W)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`, geo: {uid: id, pr, w: W, h}};
    }
    function dress(spec, fs, F, res, items, phrase, title, sub, legend, fmtX) {
        const hb = HB(); if (!hb?.decorate) return {...res, legend, desc: phrase};
        hb.register?.(F.uid, {pr: F.pr, w: F.w, h: F.h, info: (lon, lat) => { const n = items.map(p => ({p, d: (p.lon - lon) ** 2 + (p.lat - lat) ** 2})).sort((a, b) => a.d - b.d)[0]?.p; return {title: n?.name || '', lines: n ? [fmtX(n.v)] : []}; }});
        const out = hb.decorate({spec, fs, res, items, fmtV: fmtX, rankTitle: i18n('Les plus grandes valeurs'), phrase, defs: MDEFS, title, sub,
            sources: [{label: str(spec.o?.source, 160) || i18n('ta généalogie (LCNDA)'), url: ''}, ...(F.base && GC()?.attrOf ? [{label: GC().attrOf(F.base, F.ctx), url: ''}] : [])], near: tg => items.filter(it => it.name !== tg.name).slice(0, 6), valueAt: () => ({v: undefined, name: ''})});
        return {h: out.h, svg: out.svg, geo: {...F.geo, mapY: out.mapY}, legend, desc: phrase};
    }

    /* ═════════ 〰 Lignes d'égale valeur ═════════ */
    function isolinemap(spec, W, fs) {
        const o = spec.o || {}, by = new Map(); rowsOf(spec, 'rows', 5000).forEach(r => { const lat = num(r.lat), lon = num(r.lon), v = num(r.value), n = str(r.name, 60); if (!llOk(lat, lon) || !ok(v)) return; const k = `${r2(lat)}|${r2(lon)}`, e = by.get(k) || {name: n, lat, lon, s: 0, c: 0}; e.s += v; e.c++; by.set(k, e); });
        const S0 = [...by.values()].map(e => ({...e, v: e.s / e.c}));
        if (S0.length < 3) return empty(W, fs, 'Ajoute au moins trois lieux : le nom, la latitude, la longitude et la valeur (un âge, un nombre…).');
        const P = P7(); if (!P?.idw || !P?.contours) return empty(W, fs, 'Ajoute les cartes de l’app (Cartes, vague 7) : elles font le calcul des lignes.');
        const F = mapFrame(spec, W, S0.map(s => [s.lon, s.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, S = S0.map(s => { const [x, y] = pr.p(s.lon, s.lat); return {...s, x, y}; }).filter(s => ok(s.x)), g = clamp(w / 90, 3, 10), nx = Math.ceil(w / g) + 1, ny = Math.ceil(h / g) + 1, pw = {fort: 1.2, faible: 3.5}[o.smooth] ?? 2;
        const Gd = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) Gd[j * nx + i] = P.idw(S, i * g, j * g, pw);
        const lo = Math.min(...S.map(s => s.v)), hi = Math.max(...S.map(s => s.v)), stepO = num(o.step), tk = stepO > 0 ? {ticks: Array.from({length: Math.min(60, Math.floor((hi - lo) / stepO) + 1)}, (_, k) => Math.ceil(lo / stepO) * stepO + k * stepO)} : ticks(lo, hi, clamp(Math.round(num(o.levels)) || 7, 3, 14));
        const levels = tk.ticks.filter(v => v > lo && v < hi), c0 = color(o.lowColor, '#2166ac'), c1 = color(o.highColor, '#b2182b'), unit = str(o.unit, 12), colOf = v => mix(c0, c1, (v - lo) / ((hi - lo) || 1));
        let map = F.open, labels = '';
        levels.forEach((lv, k) => { const rings = P.contours(Gd, nx, ny, lv).map(r => r.pts.map(([i, j]) => [i * g, j * g])), d = rings.map(r => 'M' + r.map(q => pt(q[0], q[1])).join('L')).join(''); if (!d) return;
            map += `<path data-p4-iso="${r2(lv)}" d="${d}" fill="none" stroke="${colOf(lv)}" stroke-width="${k % 2 ? 1.4 : 2.2}" stroke-linejoin="round">${tip(`${fmtV(lv)}${unit ? ' ' + unit : ''}`)}</path>`;
            const big = rings.reduce((a, r) => (r.length > (a?.length || 0) ? r : a), null), q = big && big[Math.floor(big.length * (.3 + .15 * (k % 3)))]; if (o.lineLabels !== false && q && q[0] > 12 && q[0] < w - 12 && q[1] > 8 && q[1] < h - 8) labels += T(q[0], q[1], fmtV(lv), {size: clamp(fs * .7, 7, 12), weight: 800, fill: colOf(lv), extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3"'}); });
        if (o.points !== false) S.forEach(s => { map += `<circle data-p4-site="1" cx="${r1(s.x)}" cy="${r1(s.y)}" r="${r1(clamp(1.5 + Math.sqrt(s.c), 2.5, 6))}" fill="${colOf(s.v)}" stroke="${INK}" stroke-width=".8">${tip(`${s.name} : ${fmtV(s.v)}${unit ? ' ' + unit : ''} (${s.c})`)}</circle>`; });
        map += labels + F.close;
        const fx = v => `${fmtV(v)}${unit ? ' ' + unit : ''}`, items = S.map(s => ({x: s.x, y: s.y, v: s.v, lon: s.lon, lat: s.lat, name: s.name})).sort((a, b) => b.v - a.v);
        const phrase = i18n('De {a} à {b} : une ligne relie les endroits où la valeur devinée est la même (moyenne des lieux proches, pondérée par la distance). Une estimation.', {a: fx(lo), b: fx(hi)});
        return dress(spec, fs, F, {h: F.h, svg: map, geo: F.geo}, items, phrase, str(o.title, 120) || i18n('Lignes d’égale valeur'), i18n('{n} lieux', {n: String(S.length)}), [{label: fx(lo), color: c0}, {label: fx(hi), color: c1}], fx);
    }
    const sampleIsoline = () => ({o: {title: i18n('L’âge au mariage autour du Cantal (exemple inventé)'), unit: i18n('ans')},
        rows: [['Aurillac', 44.93, 2.44, 27.5], ['Murat', 45.11, 2.87, 29.1], ['Salers', 45.14, 2.5, 30.2], ['Saint-Flour', 45.03, 3.09, 28.4], ['Mauriac', 45.22, 2.33, 29.8], ['Maurs', 44.71, 2.2, 25.9], ['Riom-ès-Montagnes', 45.28, 2.66, 30.6], ['Chaudes-Aigues', 44.85, 3.0, 26.7], ['Allanche', 45.23, 2.93, 29.5], ['Laroquebrou', 44.97, 2.19, 26.4], ['Massiac', 45.25, 3.2, 27.9], ['Pierrefort', 44.92, 2.84, 27.2]]
            .map(([name, lat, lon, value]) => ({name, lat: String(lat), lon: String(lon), value: String(value)}))});
    async function isolineFrom(spec, key) {
        const {D, P} = await fam(), rows = [];
        if (key === 'marr') marrAges(D, P).forEach(m => { const ll = m.pl && D.ll(m.pl); if (ll) rows.push({name: D.placeName(m.pl), lat: String(ll[0]), lon: String(ll[1]), value: String(m.age)}); });
        else deathAges(P).forEach(p => { const ll = p.dp && D.ll(p.dp); if (ll) rows.push({name: D.placeName(p.dp), lat: String(ll[0]), lon: String(ll[1]), value: String(p.dy - p.by)}); });
        if (new Set(rows.map(r => r.name)).size < 3) throw new Error(i18n('Il faut au moins trois lieux placés sur la carte (latitude, longitude) avec une valeur.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'marr' ? 'L’âge au mariage, lieu par lieu' : 'L’âge au décès, lieu par lieu'), unit: i18n('ans')}};
    }

    /* ═════════ 🧲 Champ de flèches ═════════ */
    /** les cases : la somme des directions (vecteurs unitaires × nombre) des départs qui partent de chaque case */
    function flowCells(M, g) {
        const cells = new Map(); M.forEach(m => { const dx = m.x2 - m.x1, dy = m.y2 - m.y1, L = Math.hypot(dx, dy); if (!(L > .5)) return; const k = Math.floor(m.x1 / g) + ',' + Math.floor(m.y1 / g), c = cells.get(k) || {i: Math.floor(m.x1 / g), j: Math.floor(m.y1 / g), sx: 0, sy: 0, n: 0, from: new Set()}; c.sx += dx / L * m.n; c.sy += dy / L * m.n; c.n += m.n; c.from.add(m.a); cells.set(k, c); });
        return [...cells.values()].map(c => ({...c, ang: Math.atan2(c.sy, c.sx) / RAD, coh: Math.hypot(c.sx, c.sy) / c.n}));
    }
    function flowfield(spec, W, fs) {
        const o = spec.o || {}, M0 = rowsOf(spec, 'rows', 5000).map(r => ({a: str(r.from, 60), b: str(r.to, 60), la1: num(r.fromLat), lo1: num(r.fromLon), la2: num(r.toLat), lo2: num(r.toLon), n: str(r.count ?? '') === '' ? 1 : num(r.count)})).filter(m => llOk(m.la1, m.lo1) && llOk(m.la2, m.lo2) && ok(m.n) && m.n > 0);
        if (!M0.length) return empty(W, fs, 'Ajoute des départs : le lieu de départ et d’arrivée avec leurs latitudes et longitudes, et combien de personnes.');
        const F = mapFrame(spec, W, M0.flatMap(m => [[m.lo1, m.la1], [m.lo2, m.la2]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, M = M0.map(m => { const [x1, y1] = pr.p(m.lo1, m.la1), [x2, y2] = pr.p(m.lo2, m.la2); return {...m, x1, y1, x2, y2}; }).filter(m => [m.x1, m.y1, m.x2, m.y2].every(ok));
        const g = clamp(w / (clamp(Math.round(num(o.cells)) || 12, 4, 40)), 14, 200), cells = flowCells(M, g), nmax = Math.max(1, ...cells.map(c => c.n)), cA = color(o.color, '#c0392b');
        let map = F.open;
        if (o.grid !== false) { for (let x = g; x < w; x += g) map += `<line x1="${r1(x)}" x2="${r1(x)}" y1="0" y2="${r1(h)}" stroke="#ffffff" stroke-opacity=".6" stroke-width=".6"/>`; for (let y = g; y < h; y += g) map += `<line x1="0" x2="${r1(w)}" y1="${r1(y)}" y2="${r1(y)}" stroke="#ffffff" stroke-opacity=".6" stroke-width=".6"/>`; }
        if (o.lines) M.forEach(m => { map += `<line x1="${r1(m.x1)}" y1="${r1(m.y1)}" x2="${r1(m.x2)}" y2="${r1(m.y2)}" stroke="${MUTED}" stroke-opacity=".3" stroke-width=".7"/>`; });
        cells.forEach(c => { const cx = (c.i + .5) * g, cy = (c.j + .5) * g, len = g * (.3 + .55 * Math.sqrt(c.n / nmax)), [x0, y0] = polar(cx, cy, -len / 2, c.ang), [x1, y1] = polar(cx, cy, len / 2, c.ang), wd = clamp(1 + 3.5 * Math.sqrt(c.n / nmax), 1.2, 5), [h1x, h1y] = polar(x1, y1, -wd * 2.6, c.ang - 28), [h2x, h2y] = polar(x1, y1, -wd * 2.6, c.ang + 28);
            map += `<g data-p4-arrow="${c.i},${c.j}" data-n="${c.n}" data-ang="${r1(c.ang)}" opacity="${r2(.35 + .65 * c.coh)}">${tip(i18n('{n} départs depuis ici ({p}) ; direction commune : {c} %', {n: fmt(c.n, 0), p: [...c.from].slice(0, 3).join(', '), c: fmt(c.coh * 100, 0)}))}<line x1="${r1(x0)}" y1="${r1(y0)}" x2="${r1(x1)}" y2="${r1(y1)}" stroke="${cA}" stroke-width="${r1(wd)}" stroke-linecap="square"/><path d="M${pt(x1, y1)}L${pt(h1x, h1y)}L${pt(h2x, h2y)}Z" fill="${cA}"/></g>`; });
        map += F.close;
        const tot = M.reduce((s, m) => s + m.n, 0), items = cells.map(c => { const [lon, lat] = pr.inv((c.i + .5) * g, (c.j + .5) * g); return {x: (c.i + .5) * g, y: (c.j + .5) * g, v: c.n, lon, lat, name: [...c.from][0] || ''}; }).sort((a, b) => b.v - a.v);
        const phrase = i18n('{n} départs : dans chaque case, la flèche montre la direction moyenne des départs qui en partent ; plus elle est épaisse, plus ils sont nombreux ; pâle, ils partent dans tous les sens.', {n: fmt(tot, 0)});
        return dress(spec, fs, F, {h: F.h, svg: map, geo: F.geo}, items, phrase, str(o.title, 120) || i18n('Champ de flèches'), i18n('{n} cases', {n: String(cells.length)}), [{label: i18n('Direction dominante des départs'), color: cA}], v => fmt(v, 0));
    }
    const sampleField = () => { const r = rnd('fleches'), T0 = [['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Salers', 45.14, 2.5], ['Saint-Flour', 45.03, 3.09], ['Mauriac', 45.22, 2.33], ['Maurs', 44.71, 2.2], ['Riom-ès-Montagnes', 45.28, 2.66], ['Chaudes-Aigues', 44.85, 3.0]], D0 = [['Paris', 48.857, 2.352], ['Clermont-Ferrand', 45.78, 3.08], ['Lyon', 45.76, 4.84], ['Bordeaux', 44.84, -.58]], rows = [];
        T0.forEach((a, i) => D0.forEach((b, k) => { const n = Math.round([12, 5, 3, 2][k] * (.5 + r())); if (n > 0 && (k === 0 || (i + k) % 2)) rows.push({from: a[0], fromLat: String(a[1]), fromLon: String(a[2]), to: b[0], toLat: String(b[1]), toLon: String(b[2]), count: String(n)}); }));
        return {o: {title: i18n('Vers où partaient les familles du Cantal ? (exemple inventé)')}, rows}; };
    async function fieldFrom(spec, key) {
        const {D, P, ok1} = await fam(), m = new Map(), add = (a, b) => { const A1 = D.ll(a), B1 = D.ll(b); if (!A1 || !B1 || a === b) return; const k = a + '>' + b; m.set(k, {a, b, A1, B1, n: (m.get(k)?.n || 0) + 1}); };
        if (key === 'kids') P.forEach(p => [p.fa, p.mo].forEach(par => { const q = par && ok1.has(par) ? D.byId.get(par) : null; if (q?.bp && p.bp) add(q.bp, p.bp); }));
        else P.forEach(p => { if (p.bp && p.dp) add(p.bp, p.dp); });
        if (!m.size) throw new Error(i18n('Aucun départ d’un lieu placé vers un autre lieu placé dans ta base.'));
        const rows = [...m.values()].map(e => ({from: D.placeName(e.a), fromLat: String(e.A1[0]), fromLon: String(e.A1[1]), to: D.placeName(e.b), toLat: String(e.B1[0]), toLon: String(e.B1[1]), count: String(e.n)}));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'kids' ? 'Du lieu de naissance des parents à celui des enfants' : 'Du lieu de naissance au lieu de décès')}};
    }

    /* ═════════ Le catalogue ═════════ */
    const COLOR = (k, label, def) => C(k, label, 'color', {def});
    const LONG = {key: 'rows', label: 'Les valeurs', cols: [C('item', 'Élément'), C('measure', 'Mesure'), C('value', 'Valeur', 'number'), C('group', 'Groupe (facultatif)')]};
    const YEARS = C('years', 'X est une année (sans espace dans les nombres)', 'check', {def: true});
    const ST = 'Statistiques', FO = 'Formes', CA = 'Cartes';
    const NEW = {
        controlchart: {icon: '🚦', label: 'Graphique de contrôle (moyenne, limites ±3σ, points hors limites)', group: ST, render: controlchart, legend: 'bottom', sample: sampleControl,
            help: 'Une mesure dans l’ordre (année après année, mois après mois), sa moyenne et ses limites à trois écarts types : un point qui sort des limites est entouré en rouge, c’est un moment inhabituel (une épidémie, une guerre, un registre perdu) plutôt que le hasard.',
            grids: [{key: 'rows', label: 'Les mesures (dans l’ordre)', cols: [C('x', 'Repère (année, mois…)'), C('value', 'Valeur', 'number')]}],
            options: [C('k', 'Limites', 'select', {choices: [['', '±3 écarts types'], ['2', '±2 écarts types']]}), C('method', 'Écart type', 'select', {choices: [['', 'Des valeurs'], ['mr', 'De l’étendue mobile (d’un point au suivant)']]}), C('zones', 'Zones à 1 et 2 écarts types', 'check', {def: true}),
                COLOR('lineColor', 'Couleur de la courbe', '#2a6fdb'), COLOR('limitColor', 'Couleur des limites', '#c0392b'), COLOR('outColor', 'Couleur des points hors limites', '#d62728')]},
        olsband: {icon: '📉', label: 'Droite de tendance avec marge d’erreur (moindres carrés, R²)', group: ST, render: olsband, legend: 'bottom', sample: sampleOls,
            help: 'Un nuage de points et la droite qui le résume le mieux (moindres carrés), avec sa marge d’erreur à 95 % : la bande s’élargit là où il y a peu de points. L’équation et le R² disent de combien Y change quand X augmente, et quelle part des écarts la droite explique.',
            grids: [{key: 'rows', label: 'Les points', cols: [C('label', 'Nom (facultatif)'), C('x', 'X', 'number'), C('y', 'Y', 'number')]}],
            options: [C('band', 'Bande', 'select', {choices: [['', 'Marge d’erreur de la droite (95 %)'], ['pred', 'Où tomberait un nouveau point (95 %)']]}), C('showBand', 'Montrer la bande', 'check', {def: true}), YEARS, C('xLabel', 'Nom de X'), C('yLabel', 'Nom de Y'),
                COLOR('pointColor', 'Couleur des points', '#4e79a7'), COLOR('lineColor', 'Couleur de la droite', '#d62728'), COLOR('bandColor', 'Couleur de la bande', '#d62728')]},
        corrmatrix: {icon: '🔵', label: 'Matrice de corrélation (des ronds colorés, Pearson ou Spearman)', group: ST, render: corrmatrix, noLegend: true, sample: sampleCorr,
            help: 'Quelles mesures vont ensemble ? Pour chaque paire, un rond : rouge quand elles montent ensemble, bleu quand l’une baisse quand l’autre monte, d’autant plus gros que le lien est fort (de −1 à +1). Spearman compare les rangs et résiste mieux aux valeurs extrêmes.',
            grids: [LONG], options: [C('method', 'Calcul', 'select', {choices: [['', 'Pearson (les valeurs)'], ['spearman', 'Spearman (les rangs)']]}), C('lower', 'Ronds en bas, nombres en haut', 'check', {def: true}), C('numbers', 'Écrire les nombres', 'check', {def: true}),
                COLOR('negColor', 'Couleur des liens négatifs', '#2166ac'), COLOR('posColor', 'Couleur des liens positifs', '#b2182b')]},
        pcabiplot: {icon: '🧭', label: 'Carte des ressemblances (ACP : points et flèches)', group: ST, render: pcabiplot, legend: 'bottom', sample: samplePca,
            help: 'Plusieurs mesures résumées en une carte à deux axes (analyse en composantes principales, calculée sur l’ordinateur) : les éléments proches se ressemblent, les flèches montrent dans quel sens chaque mesure grandit. Les axes disent quelle part des différences ils gardent.',
            grids: [LONG], options: [C('scale', 'Mesures', 'select', {choices: [['', 'Ramenées à la même échelle (corrélations)'], ['cov', 'Telles quelles (covariances)']]}), C('groups', 'Une couleur par groupe', 'check', {def: true}), C('names', 'Écrire les noms', 'check'),
                COLOR('pointColor', 'Couleur des points', '#4e79a7'), COLOR('arrowColor', 'Couleur des flèches', '#d62728'), PALETTE_OPT]},
        forestplot: {icon: '🌲', label: 'Diagramme en forêt (estimations et intervalles alignés)', group: ST, render: forestplot, legend: 'bottom', sample: sampleForest,
            help: 'Une ligne par estimation (une moyenne, un rapport), avec son intervalle et un carré qui grandit avec le poids (le nombre de cas) ; une ligne de référence verticale permet de voir d’un coup lesquelles s’en écartent vraiment. Échelle logarithmique pour des rapports.',
            grids: [{key: 'rows', label: 'Les estimations', cols: [C('label', 'Nom'), C('est', 'Estimation', 'number'), C('lo', 'Bas de l’intervalle', 'number'), C('hi', 'Haut de l’intervalle', 'number'), C('weight', 'Poids (nombre)', 'number'), C('group', 'Groupe (facultatif)')]}],
            options: [C('ref', 'Ligne de référence', 'number'), C('log', 'Échelle logarithmique (rapports)', 'check'), C('note', 'Note'), COLOR('color', 'Couleur des carrés', '#1f4e79'), COLOR('refColor', 'Couleur de la référence', '#d62728')]},
        raincloud: {icon: '🌧', label: 'Nuage de pluie (demi-violon, points et boîte)', group: ST, render: raincloud, noLegend: true, sample: sampleRain,
            help: 'Pour comparer des groupes sans rien cacher : au-dessus, la forme de la répartition (un demi-violon) ; au milieu, la boîte (médiane et quartiles) ; dessous, chaque valeur en goutte de pluie. On voit à la fois le résumé et les cas.',
            grids: [{key: 'rows', label: 'Les valeurs', cols: [C('group', 'Groupe'), C('value', 'Valeur', 'number')]}],
            options: [C('unit', 'Unité'), C('oneColor', 'Une seule couleur', 'check'), COLOR('color', 'Couleur (une seule)', '#4e79a7'), PALETTE_OPT]},
        decompose: {icon: '🧩', label: 'Décomposition d’une série (tendance, saison, reste)', group: ST, render: decomposeK, noLegend: true, sample: sampleDecomp,
            help: 'Une série régulière (mois par mois) séparée en trois : la tendance (moyenne mobile), la saison qui revient chaque période (les naissances du printemps), et le reste, ce qui n’est ni l’un ni l’autre. La période est trouvée toute seule, ou choisie.',
            grids: [{key: 'rows', label: 'Les valeurs (dans l’ordre, sans trou)', cols: [C('t', 'Repère (mois, année…)'), C('value', 'Valeur', 'number')]}],
            options: [C('period', 'Période (vide = trouvée toute seule ; 12 pour des mois)', 'number', {min: 2, max: 400}), COLOR('color', 'Couleur de la série', '#1f4e79'), COLOR('seasonColor', 'Couleur de la saison', '#d9480f')]},
        hexbin: {icon: '⬢', label: 'Nuage en alvéoles (points comptés par hexagone)', group: ST, render: hexbin, noLegend: true, sample: sampleHex,
            help: 'Quand un nuage de points est si serré qu’on n’y voit plus rien : le plan est pavé d’hexagones et chacun prend une couleur d’autant plus foncée qu’il contient de points.',
            grids: [{key: 'rows', label: 'Les points', cols: [C('x', 'X', 'number'), C('y', 'Y', 'number')]}],
            options: [C('bins', 'Alvéoles en largeur', 'range', {min: 5, max: 60, def: 18}), C('scale', 'Couleur', 'select', {choices: [['', 'Échelle logarithmique'], ['lin', 'Échelle simple']]}), YEARS, C('xLabel', 'Nom de X'), C('yLabel', 'Nom de Y'),
                COLOR('lowColor', 'Couleur des alvéoles presque vides', '#e8f1fa'), COLOR('highColor', 'Couleur des alvéoles pleines', '#08306b')]},
        qqplot: {icon: '🔔', label: 'Comparer à la courbe en cloche (diagramme quantile-quantile)', group: ST, render: qqplot, legend: 'bottom', sample: sampleQq,
            help: 'Les valeurs rangées face à ce qu’elles seraient si elles suivaient une courbe en cloche (loi normale). Sur la droite : une répartition « normale » ; une courbe en S ou des bouts qui s’écartent : des extrêmes trop fréquents ou une répartition penchée.',
            grids: [{key: 'rows', label: 'Les valeurs', cols: [C('value', 'Valeur', 'number')]}],
            options: [C('line', SENS('Droite', 'straight'), 'select', {choices: [['', 'Moyenne et écart type'], ['quart', 'Par les quartiles (résiste aux extrêmes)']]}), C('unit', 'Unité'), COLOR('color', 'Couleur des points', '#4e79a7'), COLOR('lineColor', 'Couleur de la droite', '#d62728')]},
        bullseye: {icon: '🎯', label: 'Cible (anneaux : une note, une catégorie)', group: ST, render: bullseye, legend: 'bottom', sample: sampleBull,
            help: 'Chaque élément est placé sur une cible : plus sa note est haute, plus il est près du centre (ou l’inverse) ; une part de cible par catégorie, une couleur par catégorie. Pour voir d’un coup ce qui est presque fini et ce qui reste à faire.',
            grids: [{key: 'rows', label: 'Les éléments', cols: [C('name', 'Nom'), C('score', 'Note', 'number'), C('category', 'Catégorie')]}],
            options: [C('center', 'Au centre', 'select', {choices: [['', 'Les notes hautes'], ['low', 'Les notes basses']]}), C('rings', 'Anneaux', 'range', {min: 2, max: 8, def: 4}), C('min', 'Note la plus basse (vide = automatique)', 'number'), C('max', 'Note la plus haute (vide = automatique)', 'number'),
                C('labels', 'Écrire les noms', 'check', {def: true}), COLOR('ringColor', 'Couleur des anneaux', '#d62728'), PALETTE_OPT]},
        dataflowers: {icon: '🌸', label: 'Fleurs de données (une fleur par élément, un pétale par valeur)', group: FO, render: dataflowers, legend: 'bottom', sample: sampleFlowers,
            help: 'Chaque élément devient une fleur : un pétale par mesure, d’autant plus long que la valeur est grande, toujours à la même place et de la même couleur. Les fleurs se comparent d’un coup d’œil, comme dans un herbier.',
            grids: [LONG], options: [C('scale', 'Échelle', 'select', {choices: [['', 'Chaque mesure à son maximum'], ['global', 'La même pour toutes']]}), C('stem', 'Avec une tige', 'check', {def: true}), COLOR('stemColor', 'Couleur des tiges', '#2e7d4f'), COLOR('heartColor', 'Couleur du cœur', '#e0a526'), PALETTE_OPT]},
        pythagoras: {icon: '🌳', label: 'Arbre de Pythagore (une hiérarchie en carrés)', group: FO, render: pythagoras, legend: 'bottom', sample: samplePyth,
            help: 'Une hiérarchie dessinée comme l’arbre de Pythagore : chaque carré porte ses enfants sur son côté haut, en éventail, et leur taille suit leur valeur (ou le nombre de feuilles au-dessus). Les grosses branches sautent aux yeux.',
            grids: [{key: 'rows', label: 'Les éléments', cols: [C('name', 'Nom (unique)'), C('parent', 'Parent (vide pour le tronc)'), C('value', 'Valeur (vide = la somme des enfants)', 'number')]}],
            options: [C('depth', 'Profondeur', 'range', {min: 2, max: 12, def: 8}), C('labels', 'Écrire les noms', 'check', {def: true}), C('rootName', 'Nom du tronc (s’il y en a plusieurs)'), COLOR('trunkColor', 'Couleur du tronc', '#6b4f3a'), COLOR('leafColor', 'Couleur des feuilles', '#59a14f')]},
        radialline: {icon: '⭕', label: 'Courbe en cercle (les mois autour, un tour par année)', group: FO, render: radialline, legend: 'bottom', sample: sampleRadialLine,
            help: 'Les douze mois tout autour du cercle et une boucle par année : plus la valeur est grande, plus la boucle s’éloigne du centre. Les saisons qui reviennent et les années qui changent se voient ensemble ; la dernière année est en gras.',
            grids: [{key: 'rows', label: 'Les valeurs', cols: [C('year', 'Année', 'number'), C('month', 'Mois (1 à 12)', 'number'), C('value', 'Valeur', 'number')]}],
            options: [C('unit', 'Unité'), COLOR('oldColor', 'Couleur des premières années', '#9ecae1'), COLOR('newColor', 'Couleur des dernières années', '#b2182b')]},
        radialheat: {icon: '🍩', label: 'Carte de chaleur en rond (les heures autour, un anneau par jour)', group: FO, render: radialheat, legend: 'bottom', sample: sampleRadialHeat,
            help: 'Les 24 heures autour du cercle, un anneau par jour (ou par catégorie) : chaque case est d’autant plus foncée que la valeur est grande. Les heures chargées et les jours calmes se repèrent tout de suite.',
            grids: [{key: 'rows', label: 'Les cases', cols: [C('day', 'Jour (ou catégorie)'), C('hour', 'Heure (0 à 23)', 'number'), C('value', 'Valeur', 'number')]}],
            options: [C('names', 'Écrire les jours', 'check', {def: true}), COLOR('lowColor', 'Couleur des petites valeurs', '#fff5eb'), COLOR('highColor', 'Couleur des grandes valeurs', '#7f2704')]},
        clock24: {icon: '🕛', label: 'Horloge de 24 h (les moments d’une journée)', group: FO, render: clock24, legend: 'bottom', sample: sampleClock,
            help: 'Une journée sur un cadran de 24 heures : chaque activité est un arc de son heure de début à son heure de fin (même après minuit), un anneau par personne. Pour raconter une journée d’autrefois, un emploi du temps, des horaires.',
            grids: [{key: 'rows', label: 'Les moments', cols: [C('activity', 'Activité'), C('from', 'De (7:30)'), C('to', 'À (12:00)'), C('who', 'Qui (facultatif)')]}],
            options: [C('labels', 'Écrire les activités', 'check', {def: true}), C('night', 'Ombrer la nuit (21 h – 6 h)', 'check', {def: true}), COLOR('nightColor', 'Couleur de la nuit', '#2b3044'), PALETTE_OPT]},
        steppyramid: {icon: '🔼', label: 'Pyramide à étages (du plus large au plus étroit)', group: FO, render: steppyramid, noLegend: true, sample: samplePyr,
            help: 'Des étages empilés, du plus large en bas au plus étroit en haut, chacun avec son nom, sa valeur et une note : une hiérarchie sociale, des besoins, les générations d’ancêtres connus. La largeur suit la valeur, ou monte en marches régulières.',
            grids: [{key: 'rows', label: 'Les étages (le premier en haut)', cols: [C('label', 'Nom'), C('value', 'Valeur', 'number'), C('note', 'Note')]}],
            options: [C('widths', 'Largeur', 'select', {choices: [['', 'Marches régulières'], ['value', 'Selon la valeur']]}), C('order', 'Le premier étage', 'select', {choices: [['', 'En haut'], ['bottom', 'En bas']]}), COLOR('topColor', 'Couleur du haut', '#f28e2b'), COLOR('baseColor', 'Couleur de la base', '#1f4e79')]},
        periodicany: {icon: '⚛', label: 'Tableau périodique pour n’importe quelles données', group: FO, render: periodicany, legend: 'bottom', sample: samplePerAny,
            help: 'La mise en page du tableau périodique des éléments pour tes propres données : une case par élément (numéro, symbole, nom, une valeur), colorée par catégorie, rangée à la ligne et à la colonne choisies ou simplement à la suite.',
            grids: [{key: 'rows', label: 'Les cases', cols: [C('symbol', 'Symbole (2 lettres)'), C('name', 'Nom'), C('number', 'Numéro'), C('row', SENS('Ligne', 'row'), 'number'), C('col', 'Colonne', 'number'), C('category', 'Catégorie'), C('sub', 'Valeur (petit texte)')]}],
            options: [C('cols', 'Cases par ligne (sans ligne ni colonne)', 'number', {min: 3, max: 20}), COLOR('emptyColor', 'Couleur des cases sans catégorie', '#f1f2f4'), PALETTE_OPT]},
        isobars: {icon: '🧊', label: 'Barres en 3D isométriques (une grille de colonnes)', group: FO, render: isobars, legend: 'bottom', sample: sampleIso,
            help: 'Un tableau à deux entrées posé en perspective isométrique : une colonne par case, d’autant plus haute que la valeur est grande. Spectaculaire pour une affiche ; pour lire les nombres exacts, survole les colonnes.',
            grids: [{key: 'rows', label: 'Les cases', cols: [C('row', SENS('Ligne', 'row')), C('col', 'Colonne'), C('value', 'Valeur', 'number')]}],
            options: [C('colorBy', 'Couleur des colonnes', 'select', {choices: [['', 'Selon la hauteur'], ['one', 'Une seule']]}), COLOR('color', 'Couleur', '#4e79a7'), COLOR('highColor', 'Couleur des plus hautes', '#d62728')]},
        isolinemap: {icon: '〰', label: 'Lignes d’égale valeur (isolignes d’une mesure sur la carte)', group: CA, render: isolinemap, legend: 'bottom', sample: sampleIsoline,
            help: 'Comme les lignes de niveau d’une carte de randonnée, mais pour une mesure (l’âge au mariage, l’âge au décès) : la valeur est devinée entre les lieux (moyenne pondérée par la distance), puis une ligne relie les endroits de même valeur. Une estimation, dite comme telle.',
            grids: [{key: 'rows', label: 'Les lieux', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('value', 'Valeur', 'number')]}],
            options: [C('levels', 'Nombre de lignes (environ)', 'range', {min: 3, max: 14, def: 7}), C('step', 'Écart entre deux lignes (vide = automatique)', 'number', {min: 0}), C('smooth', 'Lissage', 'select', {choices: [['', 'Moyen'], ['fort', 'Fort'], ['faible', 'Faible']]}), C('unit', 'Unité'),
                C('lineLabels', 'Écrire les valeurs sur les lignes', 'check', {def: true}), C('points', 'Montrer les lieux', 'check', {def: true}), COLOR('lowColor', 'Couleur des petites valeurs', '#2166ac'), COLOR('highColor', 'Couleur des grandes valeurs', '#b2182b'), C('source', 'Source')]},
        flowfield: {icon: '🧲', label: 'Champ de flèches (la direction des départs, case par case)', group: CA, render: flowfield, legend: 'bottom', sample: sampleField,
            help: 'La carte est découpée en cases ; dans chaque case, une flèche montre vers où partent en moyenne les personnes qui en viennent, d’autant plus épaisse qu’elles sont nombreuses, pâle quand elles partent dans tous les sens. Les grands courants de migration apparaissent.',
            grids: [{key: 'rows', label: 'Les départs', cols: [C('from', 'De (lieu)'), C('fromLat', 'Latitude de départ', 'number'), C('fromLon', 'Longitude de départ', 'number'), C('to', 'Vers (lieu)'), C('toLat', 'Latitude d’arrivée', 'number'), C('toLon', 'Longitude d’arrivée', 'number'), C('count', 'Combien', 'number')]}],
            options: [C('cells', 'Cases en largeur', 'range', {min: 4, max: 40, def: 12}), C('grid', 'Montrer les cases', 'check', {def: true}), C('lines', 'Montrer aussi chaque départ', 'check'), COLOR('color', 'Couleur des flèches', '#c0392b'), C('source', 'Source')]},
    };
    const APPS = {
        controlchart: [['births', '🌳 Les naissances de ma base, année par année', controlFrom], ['death', '⏳ L’âge moyen au décès, par décennie de naissance', controlFrom]],
        olsband: [['death', '⏳ Année de naissance et âge au décès', olsFrom], ['marr', '💍 Année du mariage et âge au mariage', olsFrom]],
        corrmatrix: [['all', '🌳 Les personnes de ma base (naissance, décès, enfants, mariage)', measFrom('Ce qui va ensemble dans ma famille')]],
        pcabiplot: [['all', '🌳 Les personnes de ma base (naissance, décès, enfants, mariage)', measFrom('Qui ressemble à qui dans ma famille', 'pca')]],
        forestplot: [['all', '⏳ L’âge moyen au décès, nom par nom', forestFrom]],
        raincloud: [['death', '⏳ L’âge au décès selon le siècle de naissance', rainFrom], ['marr', '💍 L’âge au mariage, femmes et hommes', rainFrom]],
        decompose: [['all', '🌳 Les naissances de ma base, mois par mois', decompFrom]],
        hexbin: [['all', '⏳ Année de naissance et âge au décès', hexFrom]],
        qqplot: [['death', '⏳ L’âge au décès', qqFrom], ['marr', '💍 L’âge au mariage', qqFrom]],
        bullseye: [['tree', '🌳 Ce que je sais de mes ancêtres (5 générations)', bullFrom]],
        dataflowers: [['all', '🌳 Les familles de ma base', flowersFrom]],
        pythagoras: [['tree', '🌳 Mes ancêtres (7 générations)', pythFrom]],
        radialline: [['all', '🌳 Les naissances de ma base, selon le mois', radialLineFrom]],
        steppyramid: [['tree', '🌳 Mes ancêtres connus, génération par génération', pyrFrom]],
        periodicany: [['all', '🌳 Les noms de famille de ma base', perAnyFrom]],
        isobars: [['all', '🌳 Les naissances par nom et par siècle', isoFrom]],
        isolinemap: [['death', '⏳ L’âge au décès, au lieu du décès', isolineFrom], ['marr', '💍 L’âge au mariage, au lieu du mariage', isolineFrom]],
        flowfield: [['life', '🌳 Du lieu de naissance au lieu de décès', fieldFrom], ['kids', '👪 Du lieu de naissance des parents à celui des enfants', fieldFrom]],
        radialheat: [['sunm', '☀️ La lumière du jour chez nous, mois par mois (heure solaire)', radialHeatFrom], ['sunp', '☀️ La lumière du jour dans les lieux de ma famille (21 juin, 21 décembre)', radialHeatFrom]],
        clock24: [['sun', '☀️ Le jour et la nuit chez nous (solstices et équinoxe, heure solaire)', clockFrom], ['places', '☀️ Le jour et la nuit du 21 décembre dans les lieux de ma famille', clockFrom]],
    };
    const MAPS = new Set(['isolinemap', 'flowfield']);
    Object.entries(NEW).forEach(([k, kind]) => {
        const s0 = kind.sample; kind.sample = () => withSaved(k, s0());
        Object.assign(kind, {vector: true, noCrit: true, app: appOf(k, APPS[k] || [])});
        if (MAPS.has(k)) { const hb = HB(); if (hb?.options) kind.options = [...kind.options, ...hb.options({defs: MDEFS})]; if (GC()?.remember) kind.render = GC().remember(kind.render); }
        kind.afterDraw = (prev, api) => { if (MAPS.has(k)) HB()?.bind?.(prev, api); keep(k, api); };
        if (!K[k]) K[k] = kind;
    });
    ext.diagramPlus40a = {KINDS: Object.keys(NEW), control, ols, pearson, spearman, ranks, pca, eigSym, qnorm, tq, qqPoints, hexOf, detectPeriod, decompose, flowCells, minOf, kde};
})();
