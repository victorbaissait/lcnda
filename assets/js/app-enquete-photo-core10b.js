/* LCNDA — 🔎 Enquête photo : les calculs de la vague 10 b (assets/js/heritage-enquete-photo-plus10b.js), sans page et sans Internet.
 * window.LCNDA_EP_CORE10B (aussi require() dans Node : tests/test-enquete-photo-plus10b.js).
 *  🔢 parseNegNum, numberDate (numéro de cliché ou de commande → date estimée entre deux photos datées du même studio, avec prudence) ·
 *  🪞 homography, warpQuad (redresser une zone : vitre, miroir, vitrine ; retourner ; contraste — toujours une copie) ·
 *  📊 dateCurve (chaque indice daté pèse selon sa certitude → les années les plus probables et leurs bosses expliquées) ·
 *  📦 BOX_KINDS (ce qu'une boîte de photos peut avoir en commun) ·
 *  🗃 DAMAGES, STORAGE, conservationPriority (l'état de l'original, rangement, priorité de numérisation).
 * Aucun nom, aucune donnée de la famille ; jamais de visage analysé : seulement des nombres et des faits généraux, chacun avec sa page ↗.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_EP_CORE10B = api;
})(typeof window !== 'undefined' ? window : null, function () {
    'use strict';
    const W = p => `https://fr.wikipedia.org/wiki/${p}`;
    const LOC = 'https://www.loc.gov/preservation/care/photo.html';
    const EN = 'https://en.wikipedia.org/wiki/Conservation_and_restoration_of_photographs';
    const num = v => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
    const WEIGHT = {proven: 3, probable: 2, supposed: 1, refuted: 0};

    /* ═════════ 🔢 les numéros du photographe ═════════ */
    /** « N° 12.345 », « Cliché 4521-B », « 2 345 » → 12345, 4521, 2345 (le plus long nombre lu ; null sinon) */
    function parseNegNum(s) {
        const t = String(s ?? '').replace(/(\d)[\s.  ](?=\d{3}\b)/g, '$1');
        const all = t.match(/\d{1,9}/g); if (!all) return null;
        const best = all.sort((a, b) => b.length - a.length)[0]; const n = Number(best);
        return Number.isFinite(n) && n > 0 ? n : null;
    }
    /** l'année retenue pour une photo datée : le milieu de sa fenêtre (ou la borne connue) */
    const midYear = p => { const a = num(p.from), b = num(p.to); return a != null && b != null ? (a + b) / 2 : a ?? b; };
    /**
     * points : [{num, from, to, label}] — les autres photos du même studio, déjà datées dans l'app ; n : le numéro de cette photo.
     * → {mode: 'exact'|'between'|'after'|'before'|'none', est, from, to, lo, hi, rate, issues, points}
     *   'between' : interpolation entre les deux voisins (from = début du voisin plus petit, to = fin du voisin plus grand) ;
     *   'after' / 'before' : seulement une borne (« pas avant » / « pas après ») — on ne prolonge jamais la droite au-delà des points ;
     *   issues : les paires où le numéro monte mais la date descend (le studio a pu recommencer sa numérotation).
     */
    function numberDate(points, n) {
        const N = num(n), P = (points || []).map(p => ({...p, num: num(p.num), y: midYear(p)})).filter(p => p.num != null && p.y != null).sort((a, b) => a.num - b.num || a.y - b.y);
        const issues = [];
        for (let i = 1; i < P.length; i++) if (P[i].y < P[i - 1].y - 0.5 && P[i].num > P[i - 1].num) issues.push([P[i - 1], P[i]]);
        let rate = null;
        if (P.length >= 2) { const a = P[0], b = P[P.length - 1]; if (b.y > a.y) rate = Math.round((b.num - a.num) / (b.y - a.y)); }
        const base = {points: P, issues, rate};
        if (N == null || !P.length) return {...base, mode: 'none', est: null, from: null, to: null};
        const same = P.find(p => p.num === N); if (same) return {...base, mode: 'exact', est: Math.round(same.y), from: num(same.from) ?? Math.floor(same.y), to: num(same.to) ?? Math.ceil(same.y), lo: same, hi: same};
        const lo = [...P].reverse().find(p => p.num < N) || null, hi = P.find(p => p.num > N) || null;
        if (lo && hi) {
            const k = (N - lo.num) / (hi.num - lo.num), est = Math.round(lo.y + k * (hi.y - lo.y));
            const f = num(lo.from) ?? Math.floor(lo.y), t = num(hi.to) ?? Math.ceil(hi.y);
            return {...base, mode: 'between', est, from: Math.min(f, t), to: Math.max(f, t), lo, hi};
        }
        if (lo) return {...base, mode: 'after', est: null, from: num(lo.from) ?? Math.floor(lo.y), to: null, lo, hi: null};
        return {...base, mode: 'before', est: null, from: null, to: num(hi.to) ?? Math.ceil(hi.y), lo: null, hi};
    }

    /* ═════════ 🪞 redresser une zone (homographie) ═════════ */
    /** la matrice 3×3 (8 valeurs, h33 = 1) qui envoie les 4 points src sur les 4 points dst ([[x, y] × 4]) */
    function homography(src, dst) {
        const A = [], B = [];
        for (let i = 0; i < 4; i++) {
            const [x, y] = src[i], [u, v] = dst[i];
            A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
            A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
        }
        // Gauss avec pivot partiel
        for (let c = 0; c < 8; c++) {
            let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
            if (Math.abs(A[p][c]) < 1e-12) return null;
            [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
            for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; if (!f) continue; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
        }
        return [...B.map((b, i) => b / A[i][i]), 1];
    }
    const apply = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
    /**
     * px (RGBA) de taille w×h ; quad : 4 coins en pixels (haut-gauche, haut-droite, bas-droite, bas-gauche) → une NOUVELLE image
     * outW×outH redressée (bilinéaire), retournée si flip, contraste k (1 = inchangé). L'originale ne change pas.
     */
    function warpQuad(px, w, h, quad, outW, outH, {flip = false, contrast = 1} = {}) {
        const out = new Uint8ClampedArray(outW * outH * 4);
        const H = homography([[0, 0], [outW - 1, 0], [outW - 1, outH - 1], [0, outH - 1]], quad); if (!H) return out;
        const k = Number(contrast) || 1, ct = v => (k === 1 ? v : (v - 128) * k + 128);
        for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) {
            const [sx, sy] = apply(H, flip ? outW - 1 - x : x, y), o = (y * outW + x) * 4;
            const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
            if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) { out[o + 3] = 255; continue; }
            const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
            for (let c = 0; c < 4; c++) {
                const v = px[(y0 * w + x0) * 4 + c] * (1 - fx) * (1 - fy) + px[(y0 * w + x1) * 4 + c] * fx * (1 - fy) + px[(y1 * w + x0) * 4 + c] * (1 - fx) * fy + px[(y1 * w + x1) * 4 + c] * fx * fy;
                out[o + c] = c === 3 ? v : ct(v);
            }
        }
        return out;
    }
    /** la taille naturelle de la zone redressée (moyenne des côtés opposés) */
    function quadSize(q) {
        const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        return {w: Math.max(1, Math.round((d(q[0], q[1]) + d(q[3], q[2])) / 2)), h: Math.max(1, Math.round((d(q[0], q[3]) + d(q[1], q[2])) / 2))};
    }

    /* ═════════ 📊 la courbe des dates ═════════ */
    /**
     * clues : [{id, num, text, certainty, date_from, date_to}] ; chaque indice daté (non réfuté) « vote » pour les années qu'il permet,
     * avec son poids (Prouvé 3, Probable 2, Supposé 1). score(année) = votes pour / votes possibles (0 à 1).
     * Un indice « Prouvé » qui exclut une année la met à 0 (on ne discute pas une preuve).
     * → {years: [{y, s, ok, ko}], bumps: [{from, to, peak, s, ok, ko}], min, max, total}
     */
    function dateCurve(clues, {min = null, max = null, now = new Date().getFullYear(), margin = 10} = {}) {
        const L = (clues || []).filter(c => c && c.certainty !== 'refuted' && !(c.data && c.data.curve)).map(c => ({id: c.id, num: c.num, text: c.text, certainty: c.certainty || 'supposed', w: WEIGHT[c.certainty] ?? 1, from: num(c.date_from), to: num(c.date_to)})).filter(c => c.from != null || c.to != null);
        if (!L.length) return {years: [], bumps: [], min: null, max: null, total: 0};
        const ends = L.flatMap(c => [c.from, c.to]).filter(v => v != null);
        let a = min ?? Math.min(...ends) - margin, b = max ?? Math.max(...ends) + margin;
        a = Math.max(1800, Math.round(a)); b = Math.min(now, Math.round(b)); if (a > b) [a, b] = [b, a];
        const total = L.reduce((s, c) => s + c.w, 0), years = [];
        for (let y = a; y <= b; y++) {
            const ok = [], ko = []; let s = 0;
            L.forEach(c => { const inside = (c.from == null || y >= c.from) && (c.to == null || y <= c.to); if (inside) { ok.push(c); s += c.w; } else ko.push(c); });
            years.push({y, s: ko.some(c => c.certainty === 'proven') ? 0 : s / total, ok, ko});
        }
        // les bosses : les plateaux qui dépassent leurs deux voisins (et au moins 1/3 des votes)
        const bumps = []; let i = 0;
        while (i < years.length) {
            let j = i; while (j + 1 < years.length && Math.abs(years[j + 1].s - years[i].s) < 1e-9) j++;
            const left = i > 0 ? years[i - 1].s : -1, right = j + 1 < years.length ? years[j + 1].s : -1, s = years[i].s;
            if (s > left && s > right && s >= 1 / 3 - 1e-9) bumps.push({from: years[i].y, to: years[j].y, peak: Math.round((years[i].y + years[j].y) / 2), s, ok: years[i].ok, ko: years[i].ko});
            i = j + 1;
        }
        bumps.sort((x, y) => y.s - x.s || x.from - y.from);
        return {years, bumps, min: a, max: b, total};
    }

    /* ═════════ 📦 une boîte entière ═════════ */
    const BOX_KINDS = [
        {k: 'studio', n: 'Même studio (même photographe)', kind: 'support'},
        {k: 'lot', n: 'Même lot (achetées ou données ensemble)', kind: 'autre'},
        {k: 'dos', n: 'Même dos (même carton, même tampon)', kind: 'dos'},
        {k: 'lieu', n: 'Même lieu', kind: 'lieu'},
        {k: 'album', n: 'Même boîte ou même album', kind: 'autre'},
        {k: 'date', n: 'Même époque', kind: 'date'}];

    /* ═════════ 🗃 l'état de l'original ═════════ */
    // risk : 3 = s'aggrave vite ou contamine, 2 = s'aggrave lentement, 1 = stable si on n'y touche pas
    const DAMAGES = [
        {k: 'moisissure', n: 'Moisissures (taches, duvet, odeur de cave)', risk: 3, tip: 'Isoler dans une pochette à part, au sec ; ne pas frotter ; demander conseil à un restaurateur.', url: LOC},
        {k: 'vinaigre', n: 'Odeur de vinaigre (négatif ou film souple qui gondole)', risk: 3, tip: 'Mettre à part, au frais et aéré : le mal gagne les films voisins ; numériser vite.', url: W('Syndrome_du_vinaigre')},
        {k: 'decoloration', n: 'Décoloration, jaunissement, couleurs virées', risk: 2, tip: 'À l’abri de la lumière ; numériser tôt, la perte continue.', url: EN},
        {k: 'miroir', n: 'Miroir d’argent (reflet bleuté, métallique, dans les noirs)', risk: 2, tip: 'Ne pas nettoyer ; garder au sec ; numériser en lumière diffuse.', url: EN},
        {k: 'colle', n: 'Colle, carton acide, album autocollant', risk: 2, tip: 'Ne pas arracher ; glisser une feuille de papier permanent ; demander conseil pour décoller.', url: W('Papier_permanent')},
        {k: 'dechirure', n: 'Déchirures, morceaux manquants', risk: 2, tip: 'Pas de ruban adhésif ; à plat, dans une pochette rigide.', url: LOC},
        {k: 'pliure', n: 'Pliures, craquelures, coins cornés', risk: 1, tip: 'Ne pas aplatir de force ; ranger à plat.', url: LOC}];
    const STORAGE = [
        {n: 'À plat, dans une pochette ou une boîte en papier permanent (sans acide)', url: W('Papier_permanent')},
        {n: 'Au frais, au sec et dans le noir : ni grenier, ni cave, ni contre un mur extérieur', url: LOC},
        {n: 'Ni ruban adhésif, ni trombone, ni élastique, ni stylo à bille au dos', url: LOC},
        {n: 'Tenir par les bords, mains propres et sèches', url: LOC},
        {n: 'Numériser d’abord les plus abîmées et les exemplaires uniques', url: W('Numérisation')},
        {n: 'Prévenir plutôt que réparer : la conservation préventive', url: W('Conservation_préventive')}];
    /**
     * c : {damages: {k: 0|1|2}, unique, digitized} → {score, level: 'urgent'|'soon'|'later'|'none', reasons: [k]}
     * score = Σ risque × gravité (+3 si exemplaire unique) ; une photo déjà bien numérisée passe après.
     */
    function conservationPriority(c) {
        const d = (c && c.damages) || {}; let score = 0; const reasons = [];
        DAMAGES.forEach(x => { const g = Math.max(0, Math.min(2, Number(d[x.k]) || 0)); if (g) { score += x.risk * g; reasons.push(x.k); } });
        if (c && c.unique && score) score += 3;
        if (c && c.digitized) score = Math.floor(score / 3);
        const level = !score ? 'none' : score >= 6 ? 'urgent' : score >= 3 ? 'soon' : 'later';
        return {score, level, reasons};
    }

    return {parseNegNum, numberDate, homography, warpQuad, quadSize, dateCurve, WEIGHT, BOX_KINDS, DAMAGES, STORAGE, conservationPriority, LOC, EN};
});
