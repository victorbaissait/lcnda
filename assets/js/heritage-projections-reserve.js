/* LCNDA — 🗃 « Projections, la réserve » (maquette validée : docs/design/projections-reserve.html) : 29 entrées de plus dans les choix de
 * projection (Diagrammes → Cartes, Carte libre → 🌍 Choix de la projection), calculées ici à partir de leurs formules publiées.
 * Chargé À LA DEMANDE, juste après heritage-projections-surprenantes.js (heritage-diagram-cartes.js, loadD3Proj), qui les fabrique
 * comme les autres (register) : f(λ, φ), inverse, contour coupé proprement.
 * Sources des formules (citées à chaque projection) :
 *  · PROJ (proj.org, licence MIT) : la description de chaque projection et ses constantes (src/projections/*.cpp) ;
 *  · J. P. Snyder, « Map Projections: A Working Manual » (USGS Professional Paper 1395, 1987, domaine public) ;
 *  · J. P. Snyder, « An Equal-Area Map Projection for Polyhedral Globes », Cartographica 29(1), 1992 (icosaèdre à surfaces égales) ;
 *  · M. R. Calabretta et E. W. Greisen, « Representations of celestial coordinates in FITS », A&A 395, 2002, § 5.6.3 (cube sphérique
 *    quadrillé de Chan et O'Neill, à surfaces justes) ;
 *  · LINZ, « New Zealand Map Grid » (coefficients publiés de la grille NZMG).
 * Les cartes officielles de pays sont calculées sur la sphère avec leurs paramètres officiels (centre, parallèle, azimut) : la forme
 * est celle de la carte officielle ; l'écart avec le calcul sur l'ellipsoïde (quelques centaines de mètres) ne se voit pas à cette
 * échelle, mais ces cartes ne donnent pas de coordonnées en mètres. La NZMG, elle, est la formule officielle elle-même.
 * La conique bipolaire oblique suit PROJ bipc.cpp (Miller et Briesemeister 1941 ; Snyder, Working Manual, p. 116) ; les essais de PROJ
 * (test/gie/builtins.gie) y sont repris. Putniņš P1 : pas de formule dans PROJ ni chez Snyder (P1′ est la Wagner VI, déjà là).
 * API : window.LCNDA_EXT.projReserve = {ready, KEYS, raws, rhealpixNet, qscProjection, iseaProjection, imwSheet}
 * Essai : tests/test-projections-reserve.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const d3 = root.d3, PS = ext.projSurprenantes;
    if (!d3 || !PS?.register || !PS.tools) return;
    const {clipBox, seg, clampN, ell5, bigSide} = PS.tools;
    const RAD = Math.PI / 180, HP = Math.PI / 2, NAN2 = () => [NaN, NaN];
    const asinC = v => Math.asin(v > 1 ? 1 : v < -1 ? -1 : v), acosC = v => Math.acos(v > 1 ? 1 : v < -1 ? -1 : v);

    /* ═════ outils ═════ */
    /** l'inverse par Newton à deux dimensions (pas bornés), depuis un point de départ ; NaN si la formule n'y revient pas */
    function newton(raw, x, y, g, lim = HP, limL = Math.PI) { // limL : la longitude ne sort pas du domaine de la formule (l'hémisphère d'Adams : ±90°)
        let l = Math.max(-limL, Math.min(limL, g[0])), p = Math.max(-lim, Math.min(lim, g[1]));
        for (let i = 0; i < 60; i++) {
            const f = raw(l, p); if (!f || !Number.isFinite(f[0]) || !Number.isFinite(f[1])) break;
            const ex = f[0] - x, ey = f[1] - y; if (Math.abs(ex) + Math.abs(ey) < 1e-12) break;
            const h = 1e-7, sl = l > 0 ? -h : h, sp = p > 0 ? -h : h, fl = raw(l + sl, p), fp = raw(l, p + sp);
            const a = (fl[0] - f[0]) / sl, c = (fl[1] - f[1]) / sl, b = (fp[0] - f[0]) / sp, d = (fp[1] - f[1]) / sp, det = a * d - b * c;
            if (!Number.isFinite(det) || Math.abs(det) < 1e-15) break;
            let dl = (d * ex - b * ey) / det, dp = (a * ey - c * ex) / det; const m = Math.max(Math.abs(dl), Math.abs(dp)); if (m > .4) { dl *= .4 / m; dp *= .4 / m; }
            l = Math.max(-limL, Math.min(limL, l - dl)); p = Math.max(-lim, Math.min(lim, p - dp));
        }
        const f = raw(l, p); return f && Math.abs(f[0] - x) + Math.abs(f[1] - y) < 1e-8 ? [l, p] : NAN2();
    }
    /** une formule sans inverse publiée : Newton depuis plusieurs départs */
    const withNewton = (raw, guess, limL = Math.PI) => { raw.invert = (x, y) => { for (const g of [guess(x, y), [0, 0], [x, y]]) { const r = newton(raw, x, y, g, HP, limL); if (Number.isFinite(r[0])) return r; } return NAN2(); }; return raw; };
    /** les points à plus de r degrés de c (degrés) ne sont pas dessinés : le découpage dans le repère tourné de la projection */
    function capClip(pj, c, r) { const q = d3.geoRotation(pj.rotate())(c); return pj.preclip(d3.geoClipPolygon(d3.geoCircle().center(q).radius(r).precision(1)())); }
    /** l'angle γ qui couche la ligne centrale d'azimut az (degrés) sur l'équateur de la projection (Mercator oblique) */
    function gammaFor(c, az) {
        const d = 1 * RAD, p1 = c[1] * RAD, s = Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(az * RAD);
        const q = [c[0] + Math.atan2(Math.sin(az * RAD) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * s) / RAD, Math.asin(s) / RAD];
        let best = 0, bv = Infinity; for (let g = -180; g < 180; g += .05) { const v = Math.abs(d3.geoRotation([-c[0], -c[1], g])(q)[1]); if (v < bv) { bv = v; best = g; } }
        for (const g0 of [best - .05, best + .05]) { let lo = Math.min(best, g0), hi = Math.max(best, g0); for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, fm = d3.geoRotation([-c[0], -c[1], m])(q)[1], fl = d3.geoRotation([-c[0], -c[1], lo])(q)[1]; if (Math.sign(fm) === Math.sign(fl)) lo = m; else hi = m; } const g = (lo + hi) / 2; if (Math.abs(d3.geoRotation([-c[0], -c[1], g])(q)[1]) < bv) { bv = Math.abs(d3.geoRotation([-c[0], -c[1], g])(q)[1]); best = g; } }
        // le sens : le point le long de la ligne doit aller vers l'est de la projection (x > 0)
        if (d3.geoRotation([-c[0], -c[1], best])(q)[0] < 0) best = best > 0 ? best - 180 : best + 180;
        return best;
    }

    /* ═════ le monde : les familles qui manquent ═════ */
    /** Wagner I et Urmaev à pôles plats (PROJ urmfps.cpp) : ψ = asin(n sin φ), x = Cx λ cos ψ, y = Cy ψ ; surfaces justes (Cx·Cy·n = 1) */
    function urmfps(n, Cy) { const Cx = .8773826753; const raw = (l, p) => { const t = asinC(n * Math.sin(p)); return [Cx * l * Math.cos(t), Cy * t]; };
        raw.invert = (x, y) => { const t = y / Cy; if (Math.abs(t) > HP + 1e-9) return NAN2(); const c = Math.cos(t); return [c < 1e-12 ? 0 : x / (Cx * c), asinC(Math.sin(t) / n)]; }; return raw; }
    /** Wagner II (PROJ wag2.cpp) */
    function wag2() { const Cx = .92483, Cy = 1.38725, P1 = .88022, P2 = .8855; const raw = (l, p) => { const t = asinC(P1 * Math.sin(P2 * p)); return [Cx * l * Math.cos(t), Cy * t]; };
        raw.invert = (x, y) => { const t = y / Cy; if (Math.abs(t) > HP) return NAN2(); return [x / (Cx * Math.cos(t)), asinC(Math.sin(t) / P1) / P2]; }; return raw; }
    /** Wagner III (PROJ wag3.cpp, parallèle vrai 0°) : x = λ cos(2φ/3), y = φ */
    function wag3() { const raw = (l, p) => [l * Math.cos(2 * p / 3), p]; raw.invert = (x, y) => (Math.abs(y) > HP + 1e-9 ? NAN2() : [x / Math.cos(2 * y / 3), y]); return raw; }
    /** la famille de Mollweide (PROJ moll.cpp) : θ + sin θ = Cp sin φ (θ = 2ψ), x = Cx λ cos ψ, y = Cy sin ψ — Wagner V : Cp 3,00896, Cx 0,90977, Cy 1,65014 */
    function mollFamily(Cp, Cx, Cy) {
        const raw = (l, p) => { const k = Cp * Math.sin(p); let t = p; for (let i = 0; i < 30; i++) { const v = (t + Math.sin(t) - k) / (1 + Math.cos(t)); t -= v; if (Math.abs(v) < 1e-12) break; }
            if (!Number.isFinite(t)) t = p < 0 ? -Math.PI : Math.PI; const s = t / 2; return [Cx * l * Math.cos(s), Cy * Math.sin(s)]; };
        raw.invert = (x, y) => { const s = asinC(y / Cy), t = 2 * s, c = Math.cos(s); if (Math.abs(y / Cy) > 1 + 1e-9) return NAN2(); return [c < 1e-12 ? 0 : x / (Cx * c), asinC((t + Math.sin(t)) / Cp)]; };
        return raw;
    }
    /** Winkel I (PROJ eck… wink1.cpp) : x = λ (cos φ1 + cos φ)/2, y = φ ; φ1 = 50°28′ (cos φ1 = 2/π, le choix de Winkel) */
    const COS_W = 2 / Math.PI;
    function wink1() { const raw = (l, p) => [l * (COS_W + Math.cos(p)) / 2, p]; raw.invert = (x, y) => (Math.abs(y) > HP + 1e-9 ? NAN2() : [2 * x / (COS_W + Math.cos(y)), y]); return raw; }
    /** Winkel II (PROJ wink2.cpp) : θ + sin θ = π sin φ, ψ = θ/2 ; x = λ (cos ψ + cos φ1)/2, y = π/4 (sin ψ + 2φ/π) — inverse par Newton */
    function wink2() { const raw = (l, p) => { const k = Math.PI * Math.sin(p); let t = 1.8 * p; for (let i = 0; i < 30; i++) { const v = (t + Math.sin(t) - k) / (1 + Math.cos(t)); t -= v; if (Math.abs(v) < 1e-12) break; }
        if (!Number.isFinite(t)) t = p < 0 ? -Math.PI : Math.PI; const s = t / 2; return [.5 * l * (Math.cos(s) + COS_W), Math.PI / 4 * (Math.sin(s) + 2 * p / Math.PI)]; };
        return withNewton(raw, (x, y) => [x / .8, y * .9]); }
    /** Putniņš (PROJ putp2.cpp, putp3.cpp, putp4p.cpp, putp5.cpp, putp6.cpp) */
    function putp2() { const Cx = 1.8949, Cy = 1.71848, Cp = .6141848493043784;
        const raw = (l, p) => { const k = Cp * Math.sin(p); let t = p * .6; for (let i = 0; i < 30; i++) { const c = Math.cos(t), s = Math.sin(t), v = (t + s * (c - 1) - k) / (1 + c * (c - 1) - s * s); t -= v; if (Math.abs(v) < 1e-12) break; }
            if (!Number.isFinite(t)) t = p < 0 ? -Math.PI / 3 : Math.PI / 3; return [Cx * l * (Math.cos(t) - .5), Cy * Math.sin(t)]; };
        raw.invert = (x, y) => { if (Math.abs(y / Cy) > 1) return NAN2(); const t = asinC(y / Cy), c = Math.cos(t); return [x / (Cx * (c - .5)), asinC((t + Math.sin(t) * (c - 1)) / Cp)]; }; return raw; }
    function putp3(A) { const C = .79788456; const raw = (l, p) => [C * l * (1 - A * p * p), C * p]; raw.invert = (x, y) => { const p = y / C; return Math.abs(p) > HP + 1e-9 ? NAN2() : [x / (C * (1 - A * p * p)), p]; }; return raw; }
    function putp4p() { const Cx = .874038744, Cy = 3.883251825;
        const raw = (l, p) => { const t = asinC(.883883476 * Math.sin(p)), u = t / 3; return [Cx * l * Math.cos(t) / Math.cos(u), Cy * Math.sin(u)]; };
        raw.invert = (x, y) => { if (Math.abs(y / Cy) > 1) return NAN2(); const u = asinC(y / Cy), t = 3 * u; return [x * Math.cos(u) / (Cx * Math.cos(t)), asinC(Math.sin(t) / .883883476)]; }; return raw; }
    function putp5(A, B) { const C = 1.01346, D = 1.2158542; const raw = (l, p) => [C * l * (A - B * Math.sqrt(1 + D * p * p)), C * p];
        raw.invert = (x, y) => { const p = y / C; return Math.abs(p) > HP + 1e-9 ? NAN2() : [x / (C * (A - B * Math.sqrt(1 + D * p * p))), p]; }; return raw; }
    function putp6(Cx, Cy, A, B, D) {
        const raw = (l, p) => { const k = B * Math.sin(p); let t = p * 1.10265779; for (let i = 0; i < 30; i++) { const r = Math.sqrt(1 + t * t), v = ((A - r) * t - Math.log(t + r) - k) / (A - 2 * r); t -= v; if (Math.abs(v) < 1e-12) break; }
            if (!Number.isFinite(t)) t = k < 0 ? -Math.sqrt(D) : Math.sqrt(D); return [Cx * l * (D - Math.sqrt(1 + t * t)), Cy * t]; };
        raw.invert = (x, y) => { const t = y / Cy, r = Math.sqrt(1 + t * t), s = ((A - r) * t - Math.log(t + r)) / B; if (Math.abs(s) > 1 + 1e-9) return NAN2(); return [x / (Cx * (D - r)), asinC(s)]; }; return raw; }
    /** sinusoïdales « sts » (PROJ sts.cpp) : x = (q/p) λ cos φ / cos(φ/q), y = p sin(φ/q) ; Kavraïski V : p 1,50488, q 1,35439 ; quartique authalique : p = q = 2 */
    function sts(P, Q) { const raw = (l, p) => [Q / P * l * Math.cos(p) / Math.cos(p / Q), P * Math.sin(p / Q)];
        raw.invert = (x, y) => { if (Math.abs(y / P) > 1) return NAN2(); const p = Q * asinC(y / P), c = Math.cos(p); if (Math.abs(p) > HP + 1e-9) return NAN2(); return [c < 1e-12 ? 0 : x * Math.cos(p / Q) / (Q / P * c), p]; }; return raw; }
    /** Urmaev V (PROJ urm5.cpp ; n 0,9, q 4, α 2°, l'exemple de PROJ) : ψ = asin(n sin φ), x = m λ cos ψ, y = ψ (1 + q ψ²/3) / (m n) — inverse : Newton sur ψ */
    function urm5(n = .9, q = 4, alpha = 2) { const t0 = n * Math.sin(alpha * RAD), m = Math.cos(alpha * RAD) / Math.sqrt(1 - t0 * t0), rmn = 1 / (m * n), q3 = q / 3;
        const raw = (l, p) => { const s = asinC(n * Math.sin(p)); return [m * l * Math.cos(s), s * (1 + q3 * s * s) * rmn]; };
        raw.invert = (x, y) => { let s = y / rmn; for (let i = 0; i < 40; i++) { const f = s * (1 + q3 * s * s) * rmn - y, v = f / ((1 + 3 * q3 * s * s) * rmn); s -= v; if (Math.abs(v) < 1e-13) break; }
            if (Math.abs(n * Math.sin(HP)) < Math.abs(Math.sin(s)) - 1e-9 || !Number.isFinite(s)) return NAN2(); return [x / (m * Math.cos(s)), asinC(Math.sin(s) / n)]; }; return raw; }
    /** Nell (PROJ nell.cpp) : θ + sin θ = 2 sin φ, x = λ (1 + cos θ)/2, y = θ — surfaces justes */
    function nell() { const raw = (l, p) => { const k = 2 * Math.sin(p); let t = p; for (let i = 0; i < 30; i++) { const v = (t + Math.sin(t) - k) / (1 + Math.cos(t)); t -= v; if (Math.abs(v) < 1e-12) break; } return [.5 * l * (1 + Math.cos(t)), t]; };
        raw.invert = (x, y) => (Math.abs(y) > HP + 1e-9 ? NAN2() : [2 * x / (1 + Math.cos(y)), asinC(.5 * (y + Math.sin(y)))]); return raw; }
    /** Denoyer semi-elliptique (PROJ denoy.cpp) : y = φ, x = λ cos((0,95 − λ/12 + λ³/600)·(0,9 φ + 0,03 φ⁵)) — pas d'inverse publiée : Newton */
    function denoyer() { const raw = (l, p) => { const a = Math.abs(l); return [l * Math.cos((.95 + a * (-1 / 12 + a * a / 600)) * (p * (.9 + .03 * p * p * p * p))), p]; };
        return withNewton(raw, (x, y) => [x, y]); }
    /** Hatano asymétrique à surfaces justes (PROJ hatano.cpp) : nord et sud n'ont pas les mêmes constantes */
    function hatano() { const CN = 2.67595, CS = 2.43763, FYCN = 1.75859, FYCS = 1.93052, FXC = .85;
        const raw = (l, p) => { const c = Math.sin(p) * (p < 0 ? CS : CN); let t = p; for (let i = 0; i < 30; i++) { const v = (t + Math.sin(t) - c) / (1 + Math.cos(t)); t -= v; if (Math.abs(v) < 1e-12) break; } t *= .5;
            return [FXC * l * Math.cos(t), Math.sin(t) * (t < 0 ? FYCS : FYCN)]; };
        raw.invert = (x, y) => { const s = y / (y < 0 ? FYCS : FYCN); if (Math.abs(s) > 1 + 1e-9) return NAN2(); const t = asinC(s), l = x / (FXC * Math.cos(t)), th = 2 * t; return [l, asinC((th + Math.sin(th)) / (y < 0 ? CS : CN))]; }; return raw; }
    /** Miller compacte (Jenny, Šavrič, Patterson 2015 ; PROJ comill.cpp) : x = λ, y = φ (0,9902 + 0,1604 φ² − 0,03054 φ⁴) */
    function comill() { const K1 = .9902, K2 = .1604, K3 = -.03054; const raw = (l, p) => { const s = p * p; return [l, p * (K1 + s * (K2 + K3 * s))]; };
        raw.invert = (x, y) => { let p = y; for (let i = 0; i < 40; i++) { const s = p * p, f = p * (K1 + s * (K2 + K3 * s)) - y, v = f / (K1 + s * (3 * K2 + 5 * K3 * s)); p -= v; if (Math.abs(v) < 1e-13) break; } return Math.abs(p) > HP + 1e-9 ? NAN2() : [x, p]; }; return raw; }
    /** Tobler-Mercator (PROJ tobmerc.cpp) : x = λ cos² φ, y = asinh(tan φ) — surfaces justes, coupée à 85° comme Mercator */
    const TM_MAX = 85 * RAD;
    function tobmerc() { const raw = (l, p) => { const q = Math.max(-TM_MAX, Math.min(TM_MAX, p)), c = Math.cos(q); return [l * c * c, Math.asinh(Math.tan(q))]; };
        raw.invert = (x, y) => { const p = Math.atan(Math.sinh(y)); if (Math.abs(p) > TM_MAX + 1e-9) return NAN2(); const c = Math.cos(p); return [x / (c * c), p]; }; return raw; }
    /** cylindrique centrale (PROJ cc.cpp) : x = λ, y = tan φ — coupée à 75° (les pôles sont à l'infini) */
    function central() { const L = 75 * RAD; const raw = (l, p) => [l, Math.tan(Math.max(-L, Math.min(L, p)))]; raw.invert = (x, y) => { const p = Math.atan(y); return Math.abs(p) > L + 1e-9 ? NAN2() : [x, p]; }; return raw; }
    /** sinusoïdale généralisée (PROJ gn_sinu.cpp, m 2, n 3 : l'exemple de PROJ) : m θ + sin θ = n sin φ, x = Cx λ (m + cos θ), y = Cy θ — surfaces justes */
    function gnsinu(m = 2, n = 3) { const Cy = Math.sqrt((m + 1) / n), Cx = Cy / (m + 1);
        const raw = (l, p) => { const k = n * Math.sin(p); let t = p; for (let i = 0; i < 40; i++) { const v = (m * t + Math.sin(t) - k) / (m + Math.cos(t)); t -= v; if (Math.abs(v) < 1e-12) break; } return [Cx * l * (m + Math.cos(t)), Cy * t]; };
        raw.invert = (x, y) => { const t = y / Cy, s = (m * t + Math.sin(t)) / n; if (Math.abs(s) > 1 + 1e-9) return NAN2(); return [x / (Cx * (m + Math.cos(t))), asinC(s)]; }; return raw; }
    /** Bacon globulaire (PROJ bacon.cpp) : y = π/2 sin φ, méridiens en arcs de cercle par les pôles et (|λ|, 0) */
    function bacon() { const H2 = HP * HP;
        const raw = (l, p) => { const y = HP * Math.sin(p), a = Math.abs(l); let x = 0; if (a >= 1e-10) { const f = .5 * (H2 / a + a); x = a - f + Math.sqrt(Math.max(0, f * f - y * y)); } return [l < 0 ? -x : x, y]; };
        raw.invert = (x, y) => { if (Math.abs(y) > HP + 1e-9) return NAN2(); const p = asinC(y / HP), X = Math.abs(x); if (X < 1e-12) return [0, p]; const c = (X * X + y * y - H2) / (2 * X), a = c + Math.sqrt(c * c + H2); return a > Math.PI + 1e-9 ? NAN2() : [x < 0 ? -a : a, p]; };
        return raw; }
    /** Adams (PROJ adams.cpp, intégrale elliptique de 1re espèce k² = ½ : ell5 du pont) : hémisphère dans un carré, monde dans un carré I */
    function adamsCore(a, b, sm, sn) { let m = asinC(Math.sqrt(Math.abs(1 + Math.min(0, Math.cos(a + b))))), n = asinC(Math.sqrt(Math.abs(1 - Math.max(0, Math.cos(a - b))))); if (sm) m = -m; if (sn) n = -n; return [ell5(m), ell5(n)]; }
    function adamsHemi() { const raw = (l, p) => { if (Math.abs(l) > HP + 1e-9) return NAN2(); const sp = Math.sin(p), a0 = Math.cos(p) * Math.sin(l), q = adamsCore(acosC(a0), HP - p, sp + a0 < 0, sp - a0 < 0); return [Math.SQRT1_2 * (q[0] - q[1]), Math.SQRT1_2 * (q[0] + q[1])]; };
        return withNewton(raw, (x, y) => [x, y], HP); }
    function adamsWs1() { const raw = (l, p) => { const sp = Math.tan(.5 * p), b0 = Math.cos(asinC(sp)) * Math.sin(.5 * l); return adamsCore(acosC((b0 - sp) * Math.SQRT1_2), acosC((b0 + sp) * Math.SQRT1_2), l < 0, p < 0); };
        return withNewton(raw, (x, y) => [x * 1.2, y * .9]); }
    /** les coniques d'école (PROJ sconics.cpp) : Euler, Murdoch I, II, III, Tissot, Vitkovski I ; parallèles φ1, φ2 ; ρ dépend de φ, θ = n λ */
    function sconic(type, p1, p2) {
        const del = .5 * (p2 - p1), sig = .5 * (p2 + p1); let n, rc, cs, d = del;
        if (type === 'euler') { n = Math.sin(sig) * Math.sin(d) / d; d *= .5; rc = d / (Math.tan(d) * Math.tan(sig)) + sig; }
        else if (type === 'murd1') { rc = Math.sin(d) / (d * Math.tan(sig)) + sig; n = Math.sin(sig); }
        else if (type === 'murd2') { cs = Math.sqrt(Math.cos(d)); rc = cs / Math.tan(sig); n = Math.sin(sig) * cs; }
        else if (type === 'murd3') { rc = d / (Math.tan(sig) * Math.tan(d)) + sig; n = Math.sin(sig) * Math.sin(d) * Math.tan(d) / (d * d); }
        else if (type === 'tissot') { n = Math.sin(sig); cs = Math.cos(d); rc = n / cs + cs / n; }
        else { cs = Math.tan(d); n = cs * Math.sin(sig) / d; rc = d / (cs * Math.tan(sig)) + sig; } // vitk1
        const rho = p => (type === 'murd2' ? rc + Math.tan(sig - p) : type === 'tissot' ? Math.sqrt(Math.max(0, (rc - 2 * Math.sin(p)) / n)) : rc - p);
        const r0 = rho(sig); // l'origine : le parallèle du milieu
        const raw = (l, p) => { const r = rho(p), t = n * l; return [r * Math.sin(t), r0 - r * Math.cos(t)]; };
        return withNewton(raw, (x, y) => [x / Math.max(.2, n * r0) , sig + y]);
    }

    /* ═════ cartes officielles de pays ═════ */
    /** 🌎 conique bipolaire oblique (PROJ bipc.cpp, constantes de Snyder) : deux coniques conformes obliques, pôles 20° S 110° O et 45° N 19°59′36″ O,
     *  raccordées le long de la ligne qui les joint ; sortie « penchée » comme celle de PROJ (le nord est remis en haut par make) */
    const BP = {lamB: -.34894976726250681539, n: .63055844881274687180, F: 1.89724742567461030582, Azab: .81650043674686363166, Azba: 1.82261843856185925133, T: 1.27246578267089012270,
        rhoc: 1.20709121521568721927, C45: .70710678118654752469, S45: .70710678118654752410, C20: .93969262078590838411, S20: -.34202014332566873287, R110: 1.91986217719376253360, R104: 1.81514242207410275904};
    function bipc() {
        const raw = (lam, phi) => { const cp = Math.cos(phi), sp = Math.sin(phi); let sd = BP.lamB - lam, cd = Math.cos(sd); sd = Math.sin(sd); let tp, Az;
            if (Math.abs(Math.abs(phi) - HP) < 1e-10) { Az = phi < 0 ? Math.PI : 0; tp = Infinity; } else { tp = sp / cp; Az = Math.atan2(sd, BP.C45 * (tp - cd)); }
            const tag = Az > BP.Azba; let z, Av, y;
            if (tag) { sd = lam + BP.R110; cd = Math.cos(sd); sd = Math.sin(sd); z = acosC(BP.S20 * sp + BP.C20 * cp * cd); if (tp !== Infinity) Az = Math.atan2(sd, BP.C20 * tp - BP.S20 * cd); Av = BP.Azab; y = BP.rhoc; }
            else { z = acosC(BP.S45 * (sp + cp * cd)); Av = BP.Azba; y = -BP.rhoc; }
            const t = Math.pow(Math.tan(.5 * z), BP.n); let r = BP.F * t, al = .5 * (BP.R104 - z); if (al < 0) return NAN2();
            al = (t + Math.pow(Math.tan(al), BP.n)) / BP.T; al = Math.abs(al) > 1 ? 0 : Math.acos(al);
            const th = BP.n * (Av - Az); if (Math.abs(th) < al) r /= Math.cos(al + (tag ? th : -th));
            return [r * Math.sin(th), y + (tag ? -r : r) * Math.cos(th)]; };
        return withNewton(raw, () => [-80 * RAD, 10 * RAD]);
    }
    /** les Amériques (de l'Alaska et du Groenland à la Terre de Feu), loin des deux sommets des cônes : là, la carte est continue */
    const AMERICAS = (() => { const pts = [[-168, 72], [-125, 78], [-60, 84], [-50, 60], [-32, -3], [-32, -12], [-50, -40], [-62, -58], [-82, -58], [-86, -5], [-120, 8], [-172, 48], [-168, 72]], ring = [];
        for (let i = 0; i + 1 < pts.length; i++) ring.push(...seg(pts[i], pts[i + 1], 20)); ring.push(ring[0].slice()); const g = {type: 'Polygon', coordinates: [ring]}; if (d3.geoArea(g) > 2 * Math.PI) ring.reverse(); return g; })(); // le petit côté : la zone gardée
    /** NZMG (LINZ ; PROJ nzmg.cpp) : Δψ = Σ Aₙ Δφⁿ (Δφ en 10⁵ secondes d'arc), ζ = Δψ + i Δλ, z = Σ Bₙ ζⁿ ; nord = Re z, est = Im z ; origine 41° S, 173° E */
    const NZ_A = [.6399175073, -.1358797613, .063294409, -.02526853, .0117879, -.0055161, .0026906, -.001333, .00067, -.00034];
    const NZ_B = [[.7557853228, 0], [.249204646, .003371507], [-.001541739, .04105856], [-.10162907, .01727609], [-.26623489, -.36249218], [-.6870983, -1.1651967]];
    function nzmg() { const P0 = -41 * RAD, L0 = 173 * RAD;
        const raw = (l, p) => { const dp = (p - P0) / RAD * 3600 / 1e5; let ps = 0, pw = 1; for (const a of NZ_A) { pw *= dp; ps += a * pw; }
            let dl = l - L0; while (dl > Math.PI) dl -= 2 * Math.PI; while (dl < -Math.PI) dl += 2 * Math.PI;
            let zr = 0, zi = 0, wr = 1, wi = 0; for (const [br, bi] of NZ_B) { const nr = wr * ps - wi * dl, ni = wr * dl + wi * ps; wr = nr; wi = ni; zr += br * wr - bi * wi; zi += br * wi + bi * wr; }
            return [zi, zr]; };
        return withNewton(raw, (x, y) => [L0 + x / .756, P0 + y / .756 * Math.cos(P0)]);
    }
    const RAW_NZ = nzmg();
    /** 🗺 Carte internationale du monde au millionième (1909-1913) : une feuille de 4° de latitude sur 6° de longitude, polyconique modifiée
     *  (Lallemand ; Snyder, Working Manual, p. 131) : les parallèles du haut et du bas en arcs de polyconique, justes ; les méridiens droits ;
     *  les méridiens à 2° de part et d'autre du centre de la feuille gardent leur vraie longueur ; les parallèles du milieu : au prorata. */
    function imwSheet(code, l0, p0) {
        const m = /^([NS])([A-V])-?(\d{1,2})$/i.exec(String(code || '').trim()); let band, zone, south;
        if (m && Number(m[3]) >= 1 && Number(m[3]) <= 60) { south = m[1].toUpperCase() === 'S'; band = m[2].toUpperCase().charCodeAt(0) - 65; zone = Number(m[3]); }
        else { south = p0 < 0; band = Math.min(21, Math.floor(Math.abs(p0) / 4)); zone = Math.min(60, Math.max(1, Math.floor((((l0 + 540) % 360) - 180 + 180) / 6) + 1)); }
        const ps = south ? -(band + 1) * 4 : band * 4, pn = ps + 4, lw = -180 + (zone - 1) * 6;
        return {code: `${south ? 'S' : 'N'}${String.fromCharCode(65 + band)}-${zone}`, s: ps, n: pn, w: lw, e: lw + 6, c: lw + 3};
    }
    function imwRaw(S) {
        const ps = S.s * RAD, pn = S.n * RAD, dP = pn - ps;
        const arc = (p, dl) => { if (Math.abs(p) < 1e-9) return [dl, 0]; const r = 1 / Math.tan(p), E = dl * Math.sin(p); return [r * Math.sin(E), r * (1 - Math.cos(E))]; };
        const a2 = arc(ps, 2 * RAD), b2 = arc(pn, 2 * RAD), D = a2[1] - b2[1] + Math.sqrt(Math.max(0, dP * dP - (b2[0] - a2[0]) ** 2)); // le haut placé pour que ±2° soient justes
        const raw = (l, p) => { const A = arc(ps, l), B = arc(pn, l), t = (p - ps) / dP; return [A[0] + t * (B[0] - A[0]), A[1] + t * (D + B[1] - A[1])]; };
        return withNewton(raw, (x, y) => [x, ps + y]);
    }

    /* ═════ globes et solides ═════ */
    /** 🔺 Snyder 1992, icosaèdre : g = 37,37736814°, G = 36°, θ = 30°, R′ = 0,9103832815 (R = 1) ; azV : l'azimut d'un sommet vu du centre de la face */
    const IS = {g: 37.37736814 * RAD, G: 36 * RAD, th: 30 * RAD, Rp: .9103832815};
    function iseaFace(azV) { const tg = Math.tan(IS.g), cth = 1 / Math.tan(IS.th), sec = 2 * Math.PI / 3;
        const raw = (l, p) => { const cz = Math.cos(p) * Math.cos(l), z = acosC(cz); if (z < 1e-12) return [0, 0];
            const Az = Math.atan2(Math.cos(p) * Math.sin(l), Math.sin(p)); let rel = Az - azV; rel = ((rel % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
            const k = Math.floor(rel / sec); let a = rel - k * sec; const mir = a > sec / 2; if (mir) a = sec - a;
            const H = acosC(Math.sin(a) * Math.sin(IS.G) * Math.cos(IS.g) - Math.cos(a) * Math.cos(IS.G)), AG = a + IS.G + H - Math.PI;
            let Azp = Math.atan2(2 * AG, IS.Rp * IS.Rp * tg * tg - 2 * AG * cth);
            const dp = IS.Rp * tg / (Math.cos(Azp) + Math.sin(Azp) * cth), q = Math.atan(tg / (Math.cos(a) + Math.sin(a) * cth)), f = dp / (2 * Math.sin(q / 2)), rho = 2 * f * Math.sin(z / 2);
            if (mir) Azp = sec - Azp; const ang = azV + k * sec + Azp; return [rho * Math.sin(ang), rho * Math.cos(ang)]; };
        return withNewton(raw, (x, y) => [Math.atan(x), Math.atan(y)]); }
    /** 🧊 cube sphérique quadrillé (Chan et O'Neill ; Calabretta et Greisen 2002) : sur une face, ζ vers son centre ; |ξ| ≥ |η| :
     *  u = ±√((1 − ζ)/(1 − 1/√(2 + ω²))), v = u/(π/12) · (atan ω − asin(ω/√(2(1 + ω²)))), ω = η/ξ ; surfaces justes.
     *  rot : le carré tourné pour que ses coins tombent là où d3 les attend (les mêmes que ceux du dé gnomonique) */
    function qscFace(rot) { const cr = Math.cos(rot), sr = Math.sin(rot);
        const uv = (xi, eta, ze) => { if (Math.abs(xi) < 1e-15 && Math.abs(eta) < 1e-15) return [0, 0]; const swap = Math.abs(eta) > Math.abs(xi), a = swap ? eta : xi, b = swap ? xi : eta, w = b / a;
            const u = Math.sign(a) * Math.sqrt(Math.max(0, (1 - ze) / (1 - 1 / Math.sqrt(2 + w * w)))), v = u / (Math.PI / 12) * (Math.atan(w) - asinC(w / Math.sqrt(2 * (1 + w * w)))); return swap ? [v, u] : [u, v]; };
        const raw = (l, p) => { const ze = Math.cos(p) * Math.cos(l), x0 = Math.cos(p) * Math.sin(l), y0 = Math.sin(p); const q = uv(x0 * cr + y0 * sr, -x0 * sr + y0 * cr, ze); return [q[0] * cr - q[1] * sr, q[0] * sr + q[1] * cr]; };
        return withNewton(raw, (x, y) => [Math.atan(x), Math.atan(y) * .9]); }
    /** l'azimut (depuis le nord, radians) du sommet v vu du centre s, dans le repère où s est au centre */
    const azOf = (s, v) => { const q = d3.geoRotation([-s[0], -s[1]])(v), l = q[0] * RAD, p = q[1] * RAD; return Math.atan2(Math.cos(p) * Math.sin(l), Math.sin(p)); };
    function qscProjection() { return d3.geoCubic().faceProjection(face => { const s = face.site, az = azOf(s, face[0]); return d3.geoProjection(qscFace(Math.PI / 4 - az)).scale(1).translate([0, 0]).rotate([-s[0], -s[1]]); }); }
    function iseaProjection() { return d3.geoIcosahedral().faceProjection(face => { const s = face.site; return d3.geoProjection(iseaFace(azOf(s, face[0]))).scale(1).translate([0, 0]).rotate([-s[0], -s[1]]); }); }
    /** 🏰 rHEALPix (PROJ rhealpix.cpp, carrés nord et sud au-dessus et au-dessous du premier carré) : HEALPix (d3), puis chaque triangle de
     *  calotte tourné d'un quart de tour par rang autour du pôle pour former un carré ; surfaces justes, et les 6 carrés forment un patron de dé */
    function rhealpixRaw() { const h = d3.geoHealpixRaw(4), rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
        const raw = (l, p) => { const q = h(l, p); if (Math.abs(q[1]) <= .5) return q; const N = q[1] > 0, k = Math.max(0, Math.min(3, Math.floor(q[0] + 2))), ay = N ? 1 : -1, a = (N ? 1 : -1) * k * HP;
            const r = rot(q[0] - (-1.5 + k), q[1] - ay, a); return [-1.5 + r[0], ay + r[1]]; };
        raw.invert = (x, y) => { if (Math.abs(y) <= .5 + 1e-12) return x < -2 - 1e-9 || x > 2 + 1e-9 ? NAN2() : h.invert(x, Math.max(-.5, Math.min(.5, y)));
            const N = y > 0, ay = N ? 1 : -1, dx = x + 1.5, dy = y - ay; if (Math.abs(dx) > .5 + 1e-9 || Math.abs(dy) > .5 + 1e-9) return NAN2();
            // sur une diagonale (deux triangles s'y touchent, même méridien) : le premier des deux, jamais le triangle d'en face
            let k; if (N) k = Math.abs(dx) <= -dy ? 0 : dx > 0 && Math.abs(dy) <= dx ? 1 : dy > 0 && Math.abs(dx) <= dy ? 2 : 3; else k = Math.abs(dx) <= dy ? 0 : dx > 0 && Math.abs(dy) <= dx ? 1 : dy < 0 && Math.abs(dx) <= -dy ? 2 : 3;
            const r = rot(dx, dy, -(N ? 1 : -1) * k * HP); return h.invert(-1.5 + k + r[0], ay + r[1]); };
        return raw; }
    /** la sphère moins les coupures de rHEALPix : le méridien ±180° dans la bande, et le parallèle ±41,8° sous les trois triangles déplacés */
    function rhealpixPolygon() { const ps = Math.asin(2 / 3) / RAD, E = .05, W = 180 - E, X = -180 + E, ring = [], line = pts => { for (let i = 0; i + 1 < pts.length; i++) ring.push(...seg(pts[i], pts[i + 1], 40)); };
        // le tour des trois coupures (le parallèle nord de −90° à 180°, le méridien 180° dans la bande, le parallèle sud), d'un côté puis de l'autre ;
        // le méridien est franchi d'un saut (deux points voisins, sans points entre eux : sinon le tour du monde entier)
        line([[-90 - E, ps], [-90, ps - E], [W, ps - E], [W, -ps + E], [-90, -ps + E], [-90 - E, -ps], [-90, -ps - E], [W, -ps - E]]);
        line([[X, -ps - E], [X, ps + E]]);
        line([[W, ps + E], [-90, ps + E], [-90 - E, ps]]);
        ring.push(ring[0].slice()); return bigSide({type: 'Polygon', coordinates: [ring]}); }
    /** 🖨 le patron de rHEALPix (6 carrés : la bande de 4, un carré au nord, un au sud) : faces, plis, coupes et languettes (comme cubeNet) */
    function rhealpixNet(lam0 = 0) { // lam0 en radians, comme cubeNet
        const raw = rhealpixRaw(), faces = [];
        for (let k = 0; k < 4; k++) faces.push([[-2 + k, -.5], [-1 + k, -.5], [-1 + k, .5], [-2 + k, .5]]);
        faces.push([[-2, .5], [-1, .5], [-1, 1.5], [-2, 1.5]], [[-2, -1.5], [-1, -1.5], [-1, -.5], [-2, -.5]]);
        const keyOf = (F, i) => { const c = [F.reduce((t, q) => t + q[0], 0) / 4, F.reduce((t, q) => t + q[1], 0) / 4], q = F[i], g = raw.invert(q[0] + (c[0] - q[0]) * 1e-4, q[1] + (c[1] - q[1]) * 1e-4);
            let lo = Math.round(((g[0] / RAD + lam0 / RAD + 540) % 360 - 180) / 5) * 5; if (lo === 180) lo = -180; return `${lo},${Math.round(g[1] / RAD / 5) * 5}`; };
        const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6, edges = [];
        faces.forEach((F, fi) => F.forEach((p, i) => { const q = F[(i + 1) % 4], a = keyOf(F, i), b = keyOf(F, (i + 1) % 4); edges.push({fi, k: a < b ? `${a}|${b}` : `${b}|${a}`, a: p, b: q}); }));
        edges.forEach(e => { e.fold = edges.some(o => o !== e && o.k === e.k && ((near(o.a, e.b) && near(o.b, e.a)) || (near(o.a, e.a) && near(o.b, e.b)))); });
        const seen = new Set(); edges.filter(e => !e.fold).forEach(e => { e.tab = !seen.has(e.k); seen.add(e.k); });
        return {faces, edges};
    }

    /* ═════ les entrées ═════ */
    const R48 = [-96, 39];
    const DEFS = {
        // 🇨🇿 Krovák (EPSG 5513 / 2065 ; PROJ krovak.cpp) : conique conforme oblique ; axe du cône à 30°17′17,3031″ du pôle (pseudo-pôle 59°42′42,6969″ N) sur le méridien 24°50′ E de Greenwich (42°30′ E de Ferro), pseudo-parallèle 78°30′, k 0,9999
        krovak: {mk: () => capClip(d3.geoConicConformal().parallels([78.5, 78.5]).rotate([-24.83333333, 30.28813975]), [16.5, 49.6], 6.5), fixed: true, zone: [[16.5, 49.6], 6.5], upright: true, uprightAt: [16.5, 49.6]},
        // 🇨🇭 Mercator oblique suisse (EPSG 21781 / 2056) : centre Berne 46°57′08,66″ N, 7°26′22,50″ E, ligne centrale est-ouest, k 1
        swiss: {mk: () => capClip(d3.geoMercator().rotate([-7.43958333, -46.95240556]), [8.2, 46.8], 3.5), fixed: true, zone: [[8.2, 46.8], 3.5]},
        // 🇲🇬 Laborde (EPSG 29701) : Mercator oblique, centre 21 gr S (18°54′ S), 49 gr E de Paris (46°26′13,95″ E de Greenwich), azimut 21 gr (18°54′), k 0,9995
        laborde: {mk: () => capClip(d3.geoMercator().rotate([-46.43722917, 18.9, gammaFor([46.43722917, -18.9], 18.9)]), [46.8, -19], 9), fixed: true, zone: [[46.8, -19], 9], upright: true, uprightAt: [46.8, -19]},
        // 🏝 Gauss-Schreiber de La Réunion (EPSG 3727, Piton des Neiges) : Mercator transverse, origine 21°07′ S, 55°32′ E, k 1
        reunion: {mk: () => capClip(d3.geoTransverseMercator().rotate([-55.53333333, 21.11666667]), [55.53, -21.12], 2.5), fixed: true, zone: [[55.53, -21.12], 2.5]}, // l'île et Maurice voisine
        // 🇳🇿 NZMG (EPSG 27200) : la formule officielle, origine 41° S, 173° E
        nzmg: {mk: () => capClip(d3.geoProjection(RAW_NZ).center([173, -41]), [172.5, -41], 9), fixed: true, zone: [[172.5, -41], 9], selfcheck: true},
        // 📐 Roussilhe : stéréographique oblique (sur la sphère, la forme de Roussilhe est la stéréographique oblique), centrée sur le lieu choisi
        roussilhe: {mk: (l0, p0) => d3.geoStereographic().rotate([-l0, -p0]).clipAngle(60), own: true, clip: 60},
        // 🌎 conique bipolaire oblique : les deux Amériques
        bipolar: {mk: () => d3.geoProjection(bipc()).preclip(d3.geoClipPolygon(AMERICAS)), fixed: true, zone: [[-80, 12], 80], inside: (lo, la) => d3.geoContains(AMERICAS, [lo, la]), upright: true, uprightAt: [-80, 12]},
        // 🇺🇸 GS-48 (Snyder, d3-geo-projection) : les 48 États
        gs48: {mk: () => clipBox(d3.geoModifiedStereographicGs48(), 34, 18), fixed: true, zone: [R48, 30], selfcheck: true},
        // 🧊 UPS (PROJ ups.cpp ; Snyder p. 157) : stéréographique polaire (k 0,994, sans effet sur la forme) ; le pôle choisi (x.v), sinon celui du côté du centre
        ups: {mk: (l0, p0, x) => { const S = upsSouth(p0, x); return capClip(d3.geoStereographic().rotate([0, S ? 90 : -90]), [0, S ? -90 : 90], 45); }, fixed: true, zone: (l0, p0, x) => [[0, upsSouth(p0, x) ? -90 : 90], 45]}, // jusqu'à 45° du pôle (la grille UPS officielle s'arrête à 84° N et 80° S, l'UTM prend la suite)
        // 🎚 familles du monde (une entrée, une variante : x.v)
        wagnerx: {mk: (l0, p0, x) => d3.geoProjection(({2: wag2, 3: wag3, 5: () => mollFamily(3.00896, .90977, 1.65014)}[String(x.v)] || (() => urmfps(.8660254037844386, 1.139753528477 / .8660254037844386)))())},
        winkel12: {mk: (l0, p0, x) => d3.geoProjection(String(x.v) === '2' ? wink2() : wink1())},
        putnins: {mk: (l0, p0, x) => d3.geoProjection(({p3: () => putp3(4 / (Math.PI * Math.PI)), p3p: () => putp3(2 / (Math.PI * Math.PI)), p4p: putp4p, p5: () => putp5(2, 1), p5p: () => putp5(1.5, .5),
            p6: () => putp6(1.01346, .9191, 4, 2.1471437182129378784, 2), p6p: () => putp6(.44329, .80404, 6, 5.61125, 3)}[String(x.v)] || putp2)())},
        kavrayskiy5: {mk: () => d3.geoProjection(sts(1.50488, 1.35439))},
        urmaev: {mk: (l0, p0, x) => d3.geoProjection(String(x.v) === 'fps' ? urmfps(.8, 1.139753528477 / .8) : urm5())},
        nell: {mk: () => d3.geoProjection(nell())},
        denoyer: {mk: () => d3.geoProjection(denoyer())},
        hatano: {mk: () => d3.geoProjection(hatano())},
        quarticauth: {mk: () => d3.geoProjection(sts(2, 2))},
        millercompact: {mk: () => d3.geoProjection(comill())},
        tobmerc: {mk: () => d3.geoProjection(tobmerc()), inside: (lo, la) => Math.abs(la) <= 85}, // au-delà de 85° : pas dessiné, comme Mercator
        bacon: {mk: () => d3.geoProjection(bacon())},
        adams: {mk: (l0, p0, x) => (String(x.v) === 'ws1' ? d3.geoProjection(adamsWs1()) : d3.geoProjection(adamsHemi()).clipAngle(90)), hemi: x => String(x.v) !== 'ws1'}, // l'hémisphère : rien au-delà de 90° (la formule s'arrête là)
        // 📐 coniques d'école : parallèles à ±8° du centre (jamais trop près de l'équateur : la conique s'y défait)
        schoolconic: {mk: (l0, p0, x) => { const c = Math.max(15, Math.min(70, Math.abs(p0))) * (p0 < 0 ? -1 : 1); const pj = d3.geoProjection(sconic(['euler', 'murd1', 'murd2', 'murd3', 'tissot', 'vitk1'].includes(String(x.v)) ? String(x.v) : 'euler', (c - 8) * RAD, (c + 8) * RAD)).rotate([-l0, 0]);
            // la région : 100° de part et d'autre, de 50° au-dessous à 35° au-dessus du centre (côté équateur, la conique se défait)
            return c > 0 ? pj.preclip(d3.geoClipPolygon(boxPolygon(-100, Math.max(-20, c - 50), 100, Math.min(88, c + 35)))) : pj.preclip(d3.geoClipPolygon(boxPolygon(-100, Math.max(-88, c - 35), 100, Math.min(20, c + 50)))); }, own: true, region: true},
        centralcyl: {mk: () => d3.geoProjection(central()), inside: (lo, la) => Math.abs(la) <= 75}, // au-delà de 75° : pas dessiné (la formule part à l'infini)
        gnsinu: {mk: () => d3.geoProjection(gnsinu())},
        // 🧊 🏰 🔺 solides
        qsc: {mk: () => qscProjection(), spin: true},
        rhealpix: {mk: () => PS.tools.clipBy(d3.geoProjection(rhealpixRaw()), rhealpixPolygon()), jumps: true}, // jumps : un point posé pile sur la coupure du méridien 180° ne relie pas les deux bords
        isea: {mk: () => iseaProjection(), spin: true},
        // 🛰 satellite géostationnaire : 35 786 km au-dessus de l'équateur, à la longitude choisie (le centre de la carte)
        geostat: {mk: (l0) => { const dist = (35786 + 6371) / 6371; return d3.geoSatellite().distance(dist).rotate([-l0, 0]).clipAngle(Math.acos(1 / dist) / RAD - .05); }, own: true, hemi: 'sat'},
        // 🗺 carte au millionième : une feuille (x.v : « NL-31 » ; sinon celle du centre), et 1° autour
        imw: {mk: (l0, p0, x) => { const S = imwSheet(x.sheet, l0, p0); return d3.geoProjection(imwRaw(S)).rotate([-S.c, 0]).center([0, (S.s + S.n) / 2]).preclip(d3.geoClipPolygon(boxPolygon(-4, S.s - 1, 4, S.n + 1))); }, own: true, region: true,
            inside: (lo, la, l0, p0, x) => { const S = imwSheet(x.sheet, l0, p0), d = Math.abs(((lo - S.c + 540) % 360) - 180); return d <= 4 && la >= S.s - 1 && la <= S.n + 1; }},
    };
    function upsSouth(p0, x) { return x.v === 'south' || (x.v !== 'north' && p0 < 0); }
    /** une boîte [ouest, sud, est, nord] (degrés, repère tourné) en polygone d3 (le petit côté gardé) */
    function boxPolygon(w, s, e, n) { const ring = [], line = pts => { for (let i = 0; i + 1 < pts.length; i++) ring.push(...seg(pts[i], pts[i + 1], 20)); };
        line([[w, s], [w, n], [e, n], [e, s], [w, s]]); ring.push(ring[0].slice()); const g = {type: 'Polygon', coordinates: [ring]}; if (d3.geoArea(g) > 2 * Math.PI) ring.reverse(); return g; }
    PS.register(DEFS);
    const raws = {urmfps, wag2, wag3, mollFamily, wink1, wink2, putp2, putp3, putp4p, putp5, putp6, sts, urm5, nell, denoyer, hatano, comill, tobmerc, central, gnsinu, bacon, adamsHemi, adamsWs1, sconic, nzmg: () => RAW_NZ, bipc, imwRaw, iseaFace, qscFace, rhealpixRaw};
    ext.projReserve = {ready: true, KEYS: Object.keys(DEFS), raws, rhealpixNet, qscProjection, iseaProjection, imwSheet, gammaFor};
})();
