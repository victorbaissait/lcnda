/* LCNDA — ✨ Les projections « Surprenantes » (maquette validée : docs/design/projections-fleuves.html).
 * Chargé À LA DEMANDE seulement (jamais au démarrage), après d3-geo, d3-geo-projection et d3-geo-polygon (assets/vendor/d3-geo,
 * licence ISC) : heritage-diagram-cartes.js (loadD3Proj) le fait quand une de ces projections est choisie, dans Diagrammes → Cartes
 * ou dans Carte libre → 🌍 Choix de la projection.
 *  · Océans d'abord (façon Spilhaus) : la vraie « Adams, le monde dans un carré II » (conforme ; formules de L. P. Lee 1976 reprises
 *    par PROJ « adams_ws2 », intégrale elliptique de 1re espèce k² = ½ par série de Tchebychev), tournée comme Spilhaus
 *    (rotation [-66,94970198 ; 49,56371678 ; -40,17823482]) ;
 *  · Icosaèdre façon Fuller (geoAirocean ; jamais le nom de marque), Papillon de Waterman, Goode interrompue, Étoile de Berghaus,
 *    Peirce quincunciale, Bertin 1953, Globe de Nicolosi, Tétraèdre de Lee : d3-geo-projection et d3-geo-polygon.
 * Ce fichier fait le pont avec le moteur des cartes de l'app (heritage-diagram-cartes.js, makeProj) : f(λ, φ) → [x, y] (y vers le
 * haut), inv(x, y), cut(anneau) → les morceaux de contour déjà coupés aux interruptions (le découpage de d3 : bords du solide,
 * lobes, demi-sphère cachée — jamais de trait qui traverse une coupure), cutLine(trait) → les morceaux de trait, outlineRings() → le
 * bord de la Terre (un ou plusieurs anneaux). Écartées exprès : AuthaGraph (brevetée), la rétroazimutale de Craig (usage religieux).
 *  · et sept de plus : Équidistante à deux points (Chamberlin à trois lieux), Mon village à la loupe (azimutale
 *    logarithmique), Vue de satellite penchée, Cœur de Werner, Deux hémisphères façon atlas ancien, Armadillo (Raisz), Loxodromique.
 *    Leurs réglages : make(kind, λ0, φ0, x) avec x = {pts: [[λ, φ]…] (lieux choisis), alt (km), tilt, rot (cap), k (grossissement)}.
 *  · et quatre de plus : Atlantis (Bartholomew, Mollweide transverse debout), Carte en ruban (Mercator oblique le long d'un trajet :
 *    x.pts jusqu'à 30 étapes, x.k la largeur en km), Goode « océans entiers » (les coupures dans les terres), Petite planète.
 * API : window.LCNDA_EXT.projSurprenantes = {ready, KEYS, make(kind, lam0, phi0, x), adamsSquare, logAzimuthal, SPILHAUS_ROT}
 * Essai : tests/test-projections-fleuves.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const d3 = root.d3;
    if (!d3 || typeof d3.geoProjection !== 'function' || typeof d3.geoAirocean !== 'function' || typeof d3.geoBertin1953 !== 'function') return;
    const RAD = Math.PI / 180;
    const NAN2 = () => [NaN, NaN];
    const asinC = v => Math.asin(v > 1 ? 1 : v < -1 ? -1 : v);
    const acosC = v => Math.acos(v > 1 ? 1 : v < -1 ? -1 : v);

    /* ── Adams, le monde dans un carré II (conforme) : F(φ | k² = ½) par série de Tchebychev paire (précision < 1e-7) ── */
    const E5_C0 = 2.19174570831038, E5_C = [-8.58691003636495e-07, 2.02692115653689e-07, 3.12960480765314e-05, 5.30394739921063e-05, -0.0012804644680613, -0.00575574836830288, 0.0914203033408211];
    function ell5(phi) {
        let y = phi * 2 / Math.PI; y = 2 * y * y - 1; const y2 = 2 * y; let d1 = 0, d2 = 0;
        for (const c of E5_C) { const t = d1; d1 = y2 * d1 - d2 + c; d2 = t; }
        return phi * (y * d1 - d2 + 0.5 * E5_C0);
    }
    /** (λ, φ) en radians → (x, y) : le monde entier dans un carré de côté ≈ 3,7, ses quatre coins sur la ligne opposée au centre
     *  (PROJ tourne ensuite de 45° pour la forme « en losange » d'Adams ; ici on garde le carré droit, comme Spilhaus) */
    function adamsSquare(lam, phi) {
        const spp = Math.tan(0.5 * phi);
        let a = Math.cos(asinC(spp)) * Math.sin(0.5 * lam);
        const sm = spp + a < 0, sn = spp - a < 0;
        const b = acosC(spp); a = acosC(a);
        let m = asinC(Math.sqrt(Math.abs(1 + Math.min(0, Math.cos(a + b))))), n = asinC(Math.sqrt(Math.abs(1 - Math.max(0, Math.cos(a - b)))));
        if (sm) m = -m; if (sn) n = -n;
        return [ell5(m), ell5(n)];
    }
    /** l'inverse, sans formule : Newton à deux dimensions (le carré est conforme, donc la méthode converge vite) */
    adamsSquare.invert = (x, y) => {
        let l = Math.max(-Math.PI, Math.min(Math.PI, x * 1.2)), p = Math.max(-1.5, Math.min(1.5, y * .8));
        for (let it = 0; it < 50; it++) {
            const f = adamsSquare(l, p), ex = f[0] - x, ey = f[1] - y; if (Math.abs(ex) + Math.abs(ey) < 1e-12) break;
            const h = 1e-7, fl = adamsSquare(l + h, p), fp = adamsSquare(l, p + h);
            const A = (fl[0] - f[0]) / h, C = (fl[1] - f[1]) / h, B = (fp[0] - f[0]) / h, D = (fp[1] - f[1]) / h, det = A * D - B * C; if (!det || !Number.isFinite(det)) break;
            let dl = (D * ex - B * ey) / det, dp = (A * ey - C * ex) / det; const mx = Math.max(Math.abs(dl), Math.abs(dp)); if (mx > .3) { dl *= .3 / mx; dp *= .3 / mx; }
            l = Math.max(-Math.PI, Math.min(Math.PI, l - dl)); p = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, p - dp));
        }
        const f = adamsSquare(l, p); return Math.abs(f[0] - x) + Math.abs(f[1] - y) < 1e-6 ? [l, p] : [NaN, NaN];
    };
    const SPILHAUS_ROT = [-66.94970198, 49.56371678, -40.17823482];

    /* ── les coupures sur la sphère (d3.geoClipPolygon de d3-geo-polygon) : sans elles, un pays à cheval sur une interruption serait
     *    relié d'un lobe à l'autre par un trait (et rempli à travers le vide). Les solides (Fuller, Waterman, Lee) les ont déjà. ── */
    const EPS = 1e-4;
    const seg = (a, b, m) => { const o = []; for (let j = 0; j < m; j++) o.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); return o; };
    /** Goode : la sphère moins les fentes entre les lobes (comme le contour de d3-geo-projection, interrupted/index.js) */
    function lobesPolygon(lobes) {
        const ring = [], line = pts => { for (let i = 0; i + 1 < pts.length; i++) ring.push(...seg(pts[i], pts[i + 1], 30)); };
        lobes[0].forEach(l => line([[l[0][0] + EPS, l[0][1] + EPS], [l[0][0] + EPS, l[1][1] - EPS], [l[2][0] - EPS, l[1][1] - EPS], [l[2][0] - EPS, l[2][1] + EPS]]));
        lobes[1].slice().reverse().forEach(l => line([[l[2][0] - EPS, l[2][1] - EPS], [l[2][0] - EPS, l[1][1] + EPS], [l[0][0] + EPS, l[1][1] + EPS], [l[0][0] + EPS, l[0][1] - EPS]]));
        ring.push(ring[0].slice());
        return {type: 'Polygon', coordinates: [ring]};
    }
    /** Berghaus : la sphère moins les cinq fentes de l'hémisphère arrière (les bords des branches de l'étoile ; berghaus.js) */
    function starPolygon(lobes = 5) {
        const e = 1e-2, cr = -Math.cos(e * RAD), sr = Math.sin(e * RAD), ring = [];
        for (let i = 0, phi = 90 - 180 / lobes, phi0 = Math.PI / 2; i < lobes; ++i, phi -= 360 / lobes, phi0 -= 2 * Math.PI / lobes) {
            ring.push([Math.atan2(sr * Math.cos(phi0), cr) / RAD, Math.asin(sr * Math.sin(phi0)) / RAD]);
            if (phi < -90) ring.push([-90, -180 - phi - e], [-90, -180 - phi + e]); else ring.push([90, phi + e], [90, phi - e]);
        }
        ring.push(ring[0].slice());
        return {type: 'Polygon', coordinates: [ring]};
    }
    /** Armadillo : la face cachée (sous la courbe φ = −atan(cos(λ/2) / tan φ0) de armadillo.js) n'est pas dessinée — sinon des traits pendent sous la carapace */
    function armadilloPolygon(par = 20) {
        const t = Math.tan(par * RAD), ring = [], e = .05;
        for (let l = -179.9; l <= 179.9; l += 2) ring.push([l, -Math.atan2(Math.cos(l * RAD / 2), t) / RAD + e]);
        ring.push([179.9, -Math.atan2(Math.cos(179.9 * RAD / 2), t) / RAD + e]);
        for (let l = 179.9; l >= -179.9; l -= 30) ring.push([l, 89.9]);
        ring.push([-179.9, 89.9], ring[0].slice());
        return {type: 'Polygon', coordinates: [ring]};
    }
    /** le sens compte pour d3 : la zone gardée est celle de surface la plus petite… ici presque toute la sphère */
    const bigSide = g => { if (d3.geoArea(g) < 2 * Math.PI) g.coordinates[0].reverse(); return g; };
    const clipBy = (pj, g) => (typeof d3.geoClipPolygon === 'function' ? pj.preclip(d3.geoClipPolygon(bigSide(g))) : pj);

    /* ── les neuf : la fabrique d3 et si le centre (longitude) se règle ── */
    const DEFS = {
        spilhaus: {mk: () => d3.geoProjection(adamsSquare).rotate(SPILHAUS_ROT), fixed: true},
        fuller: {mk: () => d3.geoAirocean(), fixed: true},
        waterman: {mk: () => d3.geoPolyhedralWaterman(), fixed: true},
        goode: {mk: () => { const p = d3.geoInterruptedHomolosine(); return clipBy(p, lobesPolygon(p.lobes())); }},
        berghaus: {mk: () => clipBy(d3.geoBerghaus(), starPolygon(5)), lat: -90}, // le pôle Nord au centre de l'étoile
        peirce: {mk: () => d3.geoPeirceQuincuncial()},
        bertin: {mk: () => d3.geoBertin1953()},
        nicolosi: {mk: () => d3.geoNicolosi().clipAngle(90), hemi: true}, // un hémisphère, comme une boule
        lee: {mk: () => d3.geoTetrahedralLee().rotate([30, 180]), fixed: true},
        // ── les sept de plus (décembre 2026) ──
        // 📏 équidistante à deux points (Chamberlin à trois lieux) : x.pts = [[λ, φ], [λ, φ], [λ, φ]?] en degrés ; sinon deux points autour du centre
        twopoint: {mk: (l0, p0, x) => { const P = ptsOr(x, l0, p0); return P.length >= 3 && d3.geoChamberlin ? d3.geoChamberlin(P[0], P[1], P[2]) : d3.geoTwoPointEquidistant(P[0], P[1]).clipAngle(130); }, fixed: true, own: true},
        // 🏡 mon village à la loupe : azimutale à échelle logarithmique (le centre énorme, le monde rapetisse vers le bord)
        village: {mk: (l0, p0, x) => d3.geoProjection(logAzimuthal(clampN(x.k, 2, 400, 30))).rotate([-l0, -p0]).clipAngle(178), own: true},
        // 🛰 vue de satellite penchée : x.alt (km), x.tilt (degrés), x.rot (cap, degrés)
        satellite: {mk: (l0, p0, x) => { const dist = 1 + clampN(x.alt, 200, 60000, 2500) / 6371;
            // penchée : le bord de la Terre ne doit pas passer derrière l'œil (des points à l'infini) — la pente est bornée par l'altitude
            const tilt = Math.min(clampN(x.tilt, 0, 60, 25), Math.max(0, 85 - Math.asin(1 / dist) / RAD));
            const pj = d3.geoSatellite().distance(dist).tilt(tilt).rotate([-l0, -p0, clampN(x.rot, -180, 180, 0)]).clipAngle(Math.acos(1 / dist) / RAD - 1e-3);
            return pj; }, own: true, hemi: 'sat'},
        werner: {mk: () => d3.geoBonne().parallel(90)}, // ♥ le cœur de Werner : Bonne, parallèle de référence au pôle
        hemispheres: {mk: () => { const p = d3.geoInterruptedMollweideHemispheres(); return clipBy(p, lobesPolygon(p.lobes())); }}, // 🌓 deux hémisphères, façon atlas ancien
        armadillo: {mk: () => clipBy(d3.geoArmadillo(), armadilloPolygon(20))}, // 🦔 Raisz : la Terre posée comme une carapace (la face cachée n'est pas dessinée)
        loximuthal: {mk: (l0, p0) => d3.geoLoximuthal().parallel(Math.max(-80, Math.min(80, p0)))}, // ⚓ loxodromique : les caps constants depuis le port
        // ── et quatre de plus ──
        atlantis: {mk: () => d3.geoMollweide().rotate(ATLANTIS_ROT).angle(-90), fixed: true}, // 🌊 Atlantis (Bartholomew) : Mollweide transverse oblique, l'Atlantique entier au milieu
        // 🎗 carte en ruban : Mercator oblique dont l'équateur suit le grand cercle du trajet (premier → dernier lieu), coupée en bande (x.k : largeur en km)
        ribbon: {mk: (l0, p0, x) => ribbon(ptsOr(x, l0, p0, 30), clampN(x.k, 40, 3000, 300)), own: true},
        goodeocean: {mk: () => { const p = d3.geoInterruptedHomolosine().lobes(OCEAN_LOBES).rotate(OCEAN_ROT); return clipBy(p, lobesPolygon(p.lobes())); }, fixed: true}, // 🐟 Goode « océans entiers » : les coupures dans les terres
        // 🪐 petite planète : stéréographique centrée 75° au sud du village (sur son méridien) : le village en haut d'une petite boule, ses alentours grossis
        planet: {mk: (l0, p0) => { return d3.geoStereographic().rotate([-l0, -(p0 - 75), 0]).clipAngle(120); }, own: true},
        // 🎞 d'une projection du monde à l'autre en douceur (Studio d'animation, « Passage d'une projection à l'autre ») : x = {from, to, t}
        morph: {mk: (l0, p0, x) => d3.geoProjection(morphRaw(x.from, x.to, x.t)), lat: 0},
    };
    /** les formules (d3) des projections du monde de l'app, pour le passage en douceur ; Mercator arrêtée à 85° (sinon l'infini) */
    const MORPH_RAW = {equalearth: () => d3.geoEqualEarthRaw, robinson: () => d3.geoRobinsonRaw, naturalearth: () => d3.geoNaturalEarth1Raw, winkel3: () => d3.geoWinkel3Raw,
        mollweide: () => d3.geoMollweideRaw, hammer: () => d3.geoHammerRaw(2), aitoff: () => d3.geoAitoffRaw, eckert4: () => d3.geoEckert4Raw, eckert6: () => d3.geoEckert6Raw,
        kavrayskiy7: () => d3.geoKavrayskiy7Raw, wagner6: () => d3.geoWagner6Raw, sinusoidal: () => d3.geoSinusoidalRaw, equirect: () => d3.geoEquirectangularRaw, miller: () => d3.geoMillerRaw,
        gallpeters: () => d3.geoCylindricalEqualAreaRaw(Math.PI / 4), vandergrinten: () => d3.geoVanDerGrintenRaw, patterson: () => d3.geoPattersonRaw,
        mercator: () => { const L = 85 * RAD, r = (l, p) => d3.geoMercatorRaw(l, Math.max(-L, Math.min(L, p))); r.invert = d3.geoMercatorRaw.invert; return r; }};
    const MORPH_KEYS = Object.keys(MORPH_RAW), HALF = Math.PI / 2;
    /** les deux formules mêlées (t de 0 à 1), chacune ramenée à la même largeur à l'équateur ; le retour : Newton, depuis la plus proche */
    function morphRaw(a, b, t) {
        const A = (MORPH_RAW[a] || MORPH_RAW.equalearth)(), B = (MORPH_RAW[b] || MORPH_RAW.equalearth)(), k = Math.max(0, Math.min(1, Number(t) || 0));
        const wa = A(Math.PI, 0)[0] / Math.PI, wb = B(Math.PI, 0)[0] / Math.PI;
        const raw = (l, p) => { const u = A(l, p), v = B(l, p); return [(1 - k) * u[0] / wa + k * v[0] / wb, (1 - k) * u[1] / wa + k * v[1] / wb]; };
        const newton = (x, y, q) => {
            let l = Math.max(-Math.PI, Math.min(Math.PI, q[0])), p = Math.max(-HALF, Math.min(HALF, q[1]));
            for (let i = 0; i < 50; i++) {
                const f = raw(l, p), ex = f[0] - x, ey = f[1] - y; if (Math.abs(ex) + Math.abs(ey) < 1e-12) return [l, p];
                const h = 1e-7, sp = p > 0 ? -h : h, fl = raw(l + (l > 0 ? -h : h), p), fp = raw(l, p + sp), sl = l > 0 ? -h : h;
                const a11 = (fl[0] - f[0]) / sl, a21 = (fl[1] - f[1]) / sl, a12 = (fp[0] - f[0]) / sp, a22 = (fp[1] - f[1]) / sp, det = a11 * a22 - a12 * a21;
                if (!Number.isFinite(det) || Math.abs(det) < 1e-14) break;
                let dl = (a22 * ex - a12 * ey) / det, dp = (a11 * ey - a21 * ex) / det; const m = Math.max(Math.abs(dl), Math.abs(dp)); if (m > .5) { dl *= .5 / m; dp *= .5 / m; } // des pas bornés
                l = Math.max(-Math.PI, Math.min(Math.PI, l - dl)); p = Math.max(-HALF, Math.min(HALF, p - dp));
            }
            const f = raw(l, p); return Math.abs(f[0] - x) + Math.abs(f[1] - y) < 1e-9 ? [l, p] : null;
        };
        raw.invert = (x, y) => {
            const starts = [k < .5 ? [A, wa] : [B, wb], k < .5 ? [B, wb] : [A, wa]].map(([F, w]) => (F.invert ? F.invert(x * w, y * w) : null)).filter(q => q && Number.isFinite(q[0]) && Number.isFinite(q[1]));
            for (const q of [...starts, [x, y * .7], [x, 0]]) { const r = newton(x, y, q); if (r) return r; }
            return [NaN, NaN];
        };
        return raw;
    }
    /** Atlantis : Mollweide transverse centrée sur 30° O, 45° N, couchée d'un quart de tour : l'ellipse debout, le pôle Nord en haut, l'Atlantique en long au milieu */
    const ATLANTIS_ROT = [30, -45, 90];
    /** Goode « océans entiers » (Pacifique, Atlantique, Indien d'un seul tenant) : les coupures traversent les continents */
    const OCEAN_LOBES = [[[[-180, 0], [-140, 90], [-100, 0]], [[-100, 0], [0, 90], [60, 0]], [[60, 0], [120, 90], [180, 0]]],
        [[[-180, 0], [-120, -90], [-65, 0]], [[-65, 0], [0, -90], [95, 0]], [[95, 0], [140, -90], [180, 0]]]];
    /** le milieu de la carte sur le Pacifique (160° O) : le bord passe par l'Europe et l'Afrique (20° E), les coupures par l'Asie, les Amériques et l'Australie */
    const OCEAN_ROT = [160, 0];
    /** la bande : Mercator tourné pour que le grand cercle du trajet devienne l'équateur, coupée à la longueur du trajet (toutes les étapes dedans) */
    function ribbon(P, km) {
        // l'axe : le grand cercle des deux étapes les plus éloignées (un trajet en boucle garde un axe) ; la bande couvre toutes les étapes
        let a = P[0], b = P[P.length - 1], far = -1;
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = d3.geoDistance(P[i], P[j]); if (d > far) { far = d; a = P[i]; b = P[j]; } }
        const m = d3.geoInterpolate(a, b)(.5), rot0 = d3.geoRotation([-m[0], -m[1]]), qa = rot0(a), qb = rot0(b);
        const ang = Math.atan2(qb[1] - qa[1], qb[0] - qa[0]) / RAD;
        const pj = d3.geoMercator().rotate([-m[0], -m[1], -ang]).scale(1).translate([0, 0]);
        const xy = P.map(q => pj(q)).filter(q => q && Number.isFinite(q[0]) && Number.isFinite(q[1]));
        const pad = 150 / 6371, half = Math.max(100 / 6371, ...xy.map(q => Math.abs(q[0]))) + pad;
        const w = Math.max(km / 6371 / 2, ...xy.map(q => Math.abs(q[1]) + 40 / 6371)); // jamais une étape hors de la bande
        return pj.clipExtent([[-half, -w], [half, w]]);
    }
    const clampN = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
    /** les lieux choisis (degrés), sinon deux points à 20° de part et d'autre du centre */
    const ptsOr = (x, l0, p0, max = 3) => { const P = (Array.isArray(x?.pts) ? x.pts : []).filter(q => Array.isArray(q) && Number.isFinite(+q[0]) && Number.isFinite(+q[1]) && Math.abs(+q[1]) <= 90).map(q => [+q[0], +q[1]]).slice(0, max);
        const uniq = P.filter((q, i) => P.findIndex(r => Math.abs(r[0] - q[0]) + Math.abs(r[1] - q[1]) < 1e-6) === i);
        return uniq.length >= 2 ? uniq : [[l0 - 20, p0], [l0 + 20, p0]]; };
    /** azimutale « logarithmique » : distance angulaire c → rayon π·ln(1 + k·c) / ln(1 + k·π) (k grand : le centre plus grossi) */
    function logAzimuthal(k) {
        const L = Math.log(1 + k * Math.PI);
        const raw = (l, p) => { const cc = Math.cos(p) * Math.cos(l), c = acosC(cc), s = Math.sin(c); if (c < 1e-12) return [0, 0];
            const r = Math.PI * Math.log(1 + k * c) / L; return [r * Math.cos(p) * Math.sin(l) / s, r * Math.sin(p) / s]; };
        raw.invert = (x, y) => { const r = Math.hypot(x, y); if (r < 1e-12) return [0, 0]; if (r > Math.PI) return [NaN, NaN];
            const c = (Math.exp(r / Math.PI * L) - 1) / k, sc = Math.sin(c), cc = Math.cos(c);
            return [Math.atan2(x * sc, r * cc), asinC(y * sc / r)]; };
        return raw;
    }
    const KEYS = Object.keys(DEFS);

    /** un flux d3 qui range les anneaux (ou les traits) projetés : [x, y, x, y…], y retourné vers le haut */
    function sink(out, closed) {
        let cur = null;
        return {
            point(x, y) { if (cur && Number.isFinite(x) && Number.isFinite(y)) cur.push(x, -y); },
            lineStart() { cur = []; }, lineEnd() { if (cur && cur.length >= (closed ? 6 : 4)) out.push(Float64Array.from(cur)); cur = null; },
            polygonStart() {}, polygonEnd() {}, sphere() {},
        };
    }
    /** un anneau [λ, φ, λ, φ…] en degrés → GeoJSON (fermé, sans doublons, dans le bon sens pour d3 : la petite surface) */
    function ringOf(r) {
        const c = []; let lx = NaN, ly = NaN;
        for (let i = 0; i + 1 < r.length; i += 2) { const x = r[i], y = Math.max(-90, Math.min(90, r[i + 1])); if (!Number.isFinite(x) || !Number.isFinite(y) || (x === lx && y === ly)) continue; c.push([x, y]); lx = x; ly = y; }
        if (c.length < 3) return null;
        if (c[0][0] !== c[c.length - 1][0] || c[0][1] !== c[c.length - 1][1]) c.push(c[0].slice());
        if (c.length < 4) return null;
        const g = {type: 'Polygon', coordinates: [c]};
        if (d3.geoArea(g) > 2 * Math.PI) c.reverse(); // d3 lit un anneau dans l'autre sens comme « tout sauf cette zone »
        return g;
    }

    /** la projection prête pour le moteur de l'app ; lam0, phi0 en radians (le centre du cadrage, ou le centre choisi) */
    function make(kind, lam0 = 0, phi0 = 0, x = {}) {
        const D = DEFS[kind]; if (!D) return null;
        const pj = D.mk(lam0 / RAD, phi0 / RAD, x || {});
        if (!D.fixed && !D.own) { const r = pj.rotate(); pj.rotate([-(lam0 / RAD), D.lat ?? r[1], r[2]]); }
        pj.scale(1).translate([0, 0]).precision(.004);
        const rot = typeof pj.rotate === 'function' ? d3.geoRotation(pj.rotate()) : null, clipA = !rot ? null : D.hemi === 'sat' ? pj.clipAngle() : D.hemi ? 90 : null;
        const f = (l, p) => {
            const lo = l / RAD, la = p / RAD;
            if (clipA !== null) { const q = rot([lo, la]); if (d3.geoDistance(q, [0, 0]) > clipA * RAD + 1e-9) return NAN2(); }
            const q = pj([lo, la]); return q && Number.isFinite(q[0]) && Number.isFinite(q[1]) ? [q[0], -q[1]] : NAN2();
        };
        const inv = (x, y) => { if (!pj.invert) return NAN2(); const q = pj.invert([x, -y]); if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) return NAN2();
            const back = pj(q); if (!back || Math.abs(back[0] - x) + Math.abs(back[1] + y) > 1e-3) return NAN2(); // hors de la Terre (un coin vide)
            return [q[0] * RAD, q[1] * RAD]; };
        let rings = null;
        const outlineRings = () => { if (!rings) { rings = []; d3.geoStream({type: 'Sphere'}, pj.stream(sink(rings, true))); } return rings; };
        return {f, inv, d3: true, kind, fixed: !!D.fixed, own: !!D.own,
            cut: r => { const g = ringOf(r); if (!g) return []; const out = []; d3.geoStream(g, pj.stream(sink(out, true))); return out; },
            cutLine: a => { const c = []; for (let i = 0; i + 1 < a.length; i += 2) if (Number.isFinite(a[i]) && Number.isFinite(a[i + 1])) c.push([a[i], Math.max(-90, Math.min(90, a[i + 1]))]); if (c.length < 2) return [];
                const out = []; d3.geoStream({type: 'LineString', coordinates: c}, pj.stream(sink(out, false))); return out; },
            outlineRings,
            outline: () => { const o = []; outlineRings().forEach(r => { for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); }); return o; },
        };
    }

    ext.projSurprenantes = {ready: true, KEYS, MORPH_KEYS, make, morphRaw, adamsSquare, logAzimuthal, SPILHAUS_ROT};
})();
