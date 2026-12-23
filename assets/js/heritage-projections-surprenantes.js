/* LCNDA — ✨ Les projections « Surprenantes » (maquette validée : docs/design/projections-fleuves.html).
 * Chargé À LA DEMANDE seulement (jamais au démarrage), après d3-geo, d3-geo-projection et d3-geo-polygon (assets/vendor/d3-geo,
 * licence ISC) : heritage-diagram-cartes.js (loadD3Proj) le fait quand une de ces projections est choisie, dans Diagrammes → Cartes
 * ou dans Carte libre → 🌍 Choix de la projection.
 *  · Océans d'abord (façon Spilhaus) : la vraie « Adams, le monde dans un carré II » (conforme ; formules de L. P. Lee 1976 reprises
 *    par PROJ « adams_ws2 », intégrale elliptique de 1re espèce k² = ½ par série de Tchebychev), tournée comme Spilhaus
 *    (rotation [-66,94970198 ; 49,56371678 ; -40,17823482]) ;
 *  · Icosaèdre façon Fuller (geoAirocean ; jamais le nom de marque), Papillon de Waterman, Goode interrompue, Étoile de Berghaus,
 *    Peirce quincunciale, Bertin 1953, Globe de Nicolosi, Tétraèdre de Lee : d3-geo-projection et d3-geo-polygon.
 *  · et 50 de plus (maquette docs/design/projections-villes.html, sections 1 et 1 bis) : le dé (cube, avec cubeNet() pour la
 *    « 🖨 Planche à découper »), le ballon à 12 faces, HEALPix, Collignon, Lagrange, August, Guyou, Gringorten, Wiechel, Bottomley
 *    (curseur), Gilbert, Hammer rétroazimutale (seule la moitié lisible autour du lieu), Natural Earth II, Wagner IV et VII, Times,
 *    Craster, Boggs interrompue, Baker, Hill, Van der Grinten II à IV, Nell-Hammer, Ginzburg IV à IX, Larrivée, Eckert I, II, III, V,
 *    Gall stéréographique, Littrow, Eisenlohr, Chamberlin, Cahill, Collignon papillon, Gingery, Imago, sinusoïdale interrompue,
 *    Cox (inverse par Newton), Wagner à curseurs, trimétrique sur 3 lieux, Goode non coupée, cylindriques équivalentes,
 *    Laskowski, McBryde-Thomas, Foucaut, Miller 1953, Lee Pacifique, États-Unis avec Alaska et Hawaï (trois cartes en une).
 * Ce fichier fait le pont avec le moteur des cartes de l'app (heritage-diagram-cartes.js, makeProj) : f(λ, φ) → [x, y] (y vers le
 * haut), inv(x, y), cut(anneau) → les morceaux de contour déjà coupés aux interruptions (le découpage de d3 : bords du solide,
 * lobes, demi-sphère cachée — jamais de trait qui traverse une coupure), cutLine(trait) → les morceaux de trait, outlineRings() → le
 * bord de la Terre (un ou plusieurs anneaux). Écartées exprès : AuthaGraph (brevetée), la rétroazimutale de Craig (usage religieux).
 *  · et sept de plus : Équidistante à deux points (Chamberlin à trois lieux), Mon village à la loupe (azimutale
 *    logarithmique), Vue de satellite penchée, Cœur de Werner, Deux hémisphères façon atlas ancien, Armadillo (Raisz), Loxodromique.
 *    Leurs réglages : make(kind, λ0, φ0, x) avec x = {pts: [[λ, φ]…] (lieux choisis), alt (km), tilt, rot (cap), k (grossissement)}.
 *  · et quatre de plus : Atlantis (Bartholomew, Mollweide transverse debout), Carte en ruban (Mercator oblique le long d'un trajet :
 *    x.pts jusqu'à 30 étapes, x.k la largeur en km), Goode « océans entiers » (les coupures dans les terres), Petite planète.
 *  · « Projections, encore » (maquette docs/design/projections-encore.html) : Airy, Bromley, Cahill-Keyes, Fahey, Hufnagel (curseur x.k),
 *    hyperelliptique de Tobler (curseur x.k), quartique, sinu-Mollweide et Mollweide interrompues, McBryde-Thomas quartique, polyconique
 *    rectangulaire, azimutale à deux points (x.pts), stéréographiques modifiées GS-50 et Alaska, logarithme complexe (d3 et d3-geo-polygon) ;
 *    Ptolémée 1re et 2e, ovale d'Ortelius, Apian, Briesemeister (leurs formules publiées, sources plus bas) ; les 12 fuseaux d'un globe (geoInterrupt
 *    + polyconique, la planche : heritage-diagram-projections.js, fuseaux()). Essai : tests/test-projections-encore.js.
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
    function lobesPolygon(lobes, n = 30) { // n : points par côté (les fuseaux : leurs côtés sont des méridiens et l'équateur, déjà des grands cercles, 3 suffisent)
        const ring = [], line = pts => { for (let i = 0; i + 1 < pts.length; i++) ring.push(...seg(pts[i], pts[i + 1], n)); };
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
        // ── 28 de plus (maquette docs/design/projections-villes.html) ; spin : le centre tourne avec « Faire tourner le monde » sans perdre le patron ──
        cube: {mk: () => d3.geoCubic(), spin: true}, // 🎲 le monde sur un dé (d3-geo-polygon ; les faces déjà coupées)
        dodeca: {mk: () => d3.geoDodecahedral(), spin: true}, // ⚽ ballon à 12 faces
        healpix: {mk: () => clipBy(d3.geoHealpix(), healpixPolygon())}, // 🏰 en créneaux : les dents coupées aux pôles
        collignon: {mk: () => d3.geoCollignon()},
        lagrange: {mk: () => d3.geoLagrange()},
        august: {mk: () => d3.geoAugust()},
        guyou: {mk: () => d3.geoGuyou()},
        // Gringorten : le calcul de d3 s’arrête à 1e-6 près (aller et retour faux de 0,001°) ; gringortenFine (plus bas) refait le même calcul plus finement
        gringorten: {mk: () => { const fine = gringortenFine; fine.invert = d3.geoGringortenRaw.invert; return d3.geoQuincuncial ? d3.geoQuincuncial(fine) : d3.geoGringortenQuincuncial(); }},
        wiechel: {mk: () => d3.geoWiechel(), lat: -90}, // 🌀 le pôle Nord au centre du moulinet
        bottomley: {mk: (l0, p0, x) => d3.geoBottomley().fraction(clampN(x.k, 5, 100, 50) / 100)}, // 💗 x.k : la forme (5 à 100 %)
        gilbert: {mk: () => d3.geoGilbert()},
        // 🧭 vers mon village (Hammer rétroazimutale) : le centre = le lieu choisi ; elle se replie au-delà de 90° du lieu : seule la moitié lisible est dessinée
        retro: {mk: (l0, p0) => { const p = Math.max(-80, Math.min(80, p0)), pj = d3.geoHammerRetroazimuthal().parallel(p).rotate([-l0, 0]);
            return typeof d3.geoClipPolygon === 'function' ? pj.preclip(d3.geoClipPolygon(d3.geoCircle().center([0, p]).radius(89).precision(2)())) : pj.clipAngle(89); }, own: true, ctr: 89, jumps: true},
        naturalearth2: {mk: () => d3.geoNaturalEarth2()},
        wagner7: {mk: () => d3.geoWagner7()},
        times: {mk: () => d3.geoTimes()},
        craster: {mk: () => d3.geoCraster()},
        boggs: {mk: () => { const p = d3.geoInterruptedBoggs(); return clipBy(p, lobesPolygon(p.lobes())); }},
        baker: {mk: () => d3.geoBaker()},
        hill: {mk: () => d3.geoHill()},
        vandergrinten4: {mk: () => d3.geoVanDerGrinten4()},
        nellhammer: {mk: () => d3.geoNellHammer()},
        ginzburg8: {mk: () => d3.geoGinzburg8()},
        larrivee: {mk: () => d3.geoLarrivee()},
        eckert1: {mk: () => d3.geoEckert1()},
        eckert2: {mk: () => d3.geoEckert2()},
        eckert3: {mk: () => d3.geoEckert3()},
        eckert5: {mk: () => d3.geoEckert5()},
        gallstereo: {mk: () => d3.geoCylindricalStereographic().parallel(45)}, // Gall 1855 : cylindre sécant à 45°
        littrow: {mk: () => clipBox(d3.geoLittrow(), 75, 70), box: [75, 70]}, // seulement la partie où elle reste finie (±75° du centre, ±70° de latitude)
        eisenlohr: {mk: () => d3.geoEisenlohr()},
        chamberlin: {mk: () => d3.geoChamberlinAfrica(), fixed: true}, // les cartes des continents (Afrique)
        // ── et 19 de plus (« 1 bis · Encore 19 ») ; x.v : la variante choisie (familles), x.w : les curseurs de Wagner, x.pts : 3 lieux ──
        butterfly: {mk: () => d3.geoPolyhedralButterfly(), spin: true}, // 🦋 Cahill 1909
        collignonfly: {mk: () => d3.geoPolyhedralCollignon(), spin: true},
        gingery: {mk: () => d3.geoGingery(), spin: true, jumps: true},
        imago: {mk: () => d3.geoImago(), spin: true, upright: true},
        isinu: {mk: () => { const p = d3.geoInterruptedSinusoidal(); return clipBy(p, lobesPolygon(p.lobes())); }}, // 🍊 pelure en pointes
        cox: {mk: () => d3.geoCox(), newton: true},
        // 🎛 fabrique ta projection : les quatre réglages de Wagner (ligne des pôles, parallèles, gonflement, rapport largeur/hauteur)
        wagner: {mk: (l0, p0, x) => { const w = x.w || {}; return d3.geoWagner().poleline(clampN(w.poleline, 0, 90, 65)).parallels(clampN(w.parallels, 1, 89, 60)).inflation(clampN(w.inflation, 0, 100, 20)).ratio(clampN(w.ratio, 50, 300, 200)); }},
        // 📐 trimétrique : 3 lieux choisis (sinon trois points autour du centre) ; cadrée sur la région, pas sur le monde
        trimetric: {mk: (l0, p0, x) => { let P = ptsOr(x, l0, p0, 3); if (P.length < 3) P = [[l0 - 4, p0 - 2], [l0 + 4, p0 - 2], [l0, p0 + 3]]; return d3.geoChamberlin(P[0], P[1], P[2]); }, own: true, region: true, upright: 'pts'},
        homolosine: {mk: () => d3.geoHomolosine()},
        cylequal: {mk: (l0, p0, x) => d3.geoCylindricalEqualArea().parallel([0, 30, 37.5, 50].includes(Number(x.v)) ? Number(x.v) : 30)}, // Lambert 0°, Behrmann 30°, Hobo-Dyer 37,5°, Balthasart 50°
        wagner4: {mk: () => d3.geoWagner4()},
        laskowski: {mk: () => d3.geoLaskowski()},
        vandergrinten23: {mk: (l0, p0, x) => (String(x.v) === '3' ? d3.geoVanDerGrinten3() : d3.geoVanDerGrinten2())},
        ginzburg: {mk: (l0, p0, x) => ({5: d3.geoGinzburg5, 6: d3.geoGinzburg6, 9: d3.geoGinzburg9}[String(x.v)] || d3.geoGinzburg4)()},
        mcbryde: {mk: (l0, p0, x) => (String(x.v) === 'sinusoidal' ? d3.geoMtFlatPolarSinusoidal() : d3.geoMtFlatPolarParabolic())},
        foucaut: {mk: (l0, p0, x) => (String(x.v) === 'sinusoidal' ? d3.geoFoucautSinusoidal() : d3.geoFoucaut())},
        millerstereo: {mk: () => d3.geoModifiedStereographicMiller(), fixed: true}, // Europe et Afrique (1953)
        leepacific: {mk: () => d3.geoModifiedStereographicLee(), fixed: true, zone: [[-165, -10], 130]}, // océan Pacifique : rien au-delà de 130° de son centre (le cercle de d3), la formule s’y replie
        // 🇺🇸 composite (trois cartes en une : pas de rotation ni de Sud en haut) ; son contour : les trois cadres
        usa: {mk: () => d3.geoAlbersUsa(), fixed: true, composite: true, selfcheck: true,
            outline: [[-125, 24.5, -66.5, 49.5], [-170, 51.5, -130, 71.5], [-160.5, 18.8, -154.7, 22.3]]},
        // ── « Projections, encore » (maquette docs/design/projections-encore.html) : 14 de d3, 4 historiques, Briesemeister, les fuseaux ──
        airy: {mk: (l0, p0) => d3.geoAiry().rotate([-l0, -p0]), own: true, clip: 120}, // ⚖️ erreur minimale (rayon 90°), centrée sur le lieu ; au-delà de 120° elle se replie
        bromley: {mk: () => d3.geoBromley()},
        cahillkeyes: {mk: () => d3.geoCahillKeyes(), spin: true, unit: Math.PI / 20000}, // ses unités : 40 000 pour le tour du monde, ramenées à 2π // 🦋 d3-geo-polygon (les faces déjà coupées)
        fahey: {mk: () => d3.geoFahey()},
        hufnagel: {mk: (l0, p0, x) => { const q = hufnagelParams(x.k); return d3.geoHufnagel().a(q[0]).b(q[1]).psiMax(q[2]).ratio(q[3]); }}, // 🎚 x.k : la forme (5 à 100 %)
        hyperelliptical: {mk: (l0, p0, x) => d3.geoHyperelliptical().alpha((clampN(x.k, 5, 100, 5) - 5) / 95 * .9)}, // 🔵 x.k : de l'ellipse (5) au presque rectangle (100)
        iquartic: {mk: () => { const p = d3.geoInterruptedQuarticAuthalic(); return clipBy(p, lobesPolygon(p.lobes())); }},
        isinumoll: {mk: () => { const p = d3.geoInterruptedSinuMollweide(); return clipBy(p, lobesPolygon(p.lobes())); }, lat: 0}, // d3 la penche (rotate [−20, −55]) : remise droite
        mtquartic: {mk: () => d3.geoMtFlatPolarQuartic()},
        rectpolyconic: {mk: () => d3.geoRectangularPolyconic()},
        // 📍 azimutale à deux points (d3 : gnomonique tournée, les directions justes depuis les deux lieux) : rien au-delà de 65° de leur milieu
        twopointaz: {mk: (l0, p0, x) => { const P = ptsOr(x, l0, p0, 2); return d3.geoTwoPointAzimuthal(P[0], P[1]).clipAngle(65); }, fixed: true, own: true,
            zone: (l0, p0, x) => { const P = ptsOr(x, l0, p0, 2); return [d3.geoInterpolate(P[0], P[1])(.5), 65]; }},
        gs50: {mk: () => clipBox(d3.geoModifiedStereographicGs50(), 38, 26), fixed: true, zone: [[-120, 45], 45], selfcheck: true}, // la série ne vaut que près des États : une boîte autour de leur centre // 🇺🇸 les 50 États (formule de Snyder, comme d3)
        alaska: {mk: () => clipBox(d3.geoModifiedStereographicAlaska(), 28, 16), fixed: true, zone: [[-152, 64], 30], selfcheck: true}, // selfcheck : loin du centre, la série de d3 ne revient plus juste (point non dessiné)
        complexlog: {mk: (l0, p0) => d3.geoComplexLog().cutoffLatitude(-.8) /* le tout proche du lieu coupé plus large que par défaut : il ne remplit plus la moitié de la carte */.rotate([-l0, -p0]), own: true, jumps: true, inside: (lo, la, l0, p0) => d3.geoDistance([lo, la], [l0, p0]) > .8 * RAD}, // inside : l'œil de la spirale (à moins de 0,8° du lieu, coupé par d3) n'est pas un point dessiné ; // 🌀 le monde en spirale autour du lieu (d3-geo-polygon) ; jumps : un saut d'un bord de la coupure à l'autre coupe le trait
        imollweide: {mk: () => { const p = d3.geoInterruptedMollweide(); return clipBy(p, lobesPolygon(p.lobes())); }},
        ptolemy1: {mk: () => d3.geoProjection(ptolemy1Raw)}, // 🏛 historiques : formules plus bas (sources citées)
        ptolemy2: {mk: () => d3.geoProjection(ptolemy2Raw)},
        ortelius: {mk: () => d3.geoProjection(globularRaw(true))},
        apian: {mk: () => d3.geoProjection(globularRaw(false))},
        briesemeister: {mk: () => d3.geoProjection(briesemeisterRaw).rotate(BRIESEMEISTER_ROT), fixed: true},
        gores: {mk: () => { const p = d3.geoInterrupt(d3.geoPolyconicRaw, GORE_LOBES); return clipBy(p, lobesPolygon(p.lobes(), 3)); }}, // 🌐 12 fuseaux (polyconique par fuseau de 30°)
    };
    /* ── 🏛 les projections historiques, d'après leurs formules publiées ──
     *  · Ptolémée, 1re projection (Géographie, I, 24) : J. P. Snyder, « Flattening the Earth » (1993), p. 10-12 — conique simple tangente au
     *    parallèle de Rhodes (36° N), le centre des parallèles à 79 « parts » de Rhodes (1 part = 1° de latitude : ρ = C − φ, C = cot 36° + 36°),
     *    méridiens droits au nord de l'équateur ; au sud ils se coudent : un parallèle sud a la longueur du parallèle nord de même latitude
     *    (Ptolémée : l'anti-Méroé, 16°25' S, aussi long que Méroé). Inverse exacte.
     *  · Ptolémée, 2e projection : Snyder, même ouvrage, p. 12-14 — parallèles en arcs concentriques, le parallèle de Syène (23°50' N) à
     *    181 5/6 parts du centre, méridiens courbes. Ptolémée tracait chaque méridien en arc de cercle par trois parallèles (Thulé, Syène,
     *    anti-Méroé) gardés à leur vraie longueur ; ici tous les parallèles gardent leur vraie longueur (la forme limite, reprise par Bonne,
     *    que Snyder présente comme sa descendante) : x = ρ sin E, y = C − ρ cos E, E = λ cos φ / ρ. Inverse exacte.
     *  · Ovale d'Ortelius (1570) et globulaire d'Apian (1524) : Snyder, p. 14 et 40, et Snyder & Voxland, « An Album of Map Projections »
     *    (USGS PP 1453, 1989) ; formules de PROJ (bacon.c : « apian », « ortel ») : y = φ ; méridiens en arcs de cercle passant par les
     *    pôles et par (|λ|, 0) ; Ortelius : au-delà de 90°, le méridien est le demi-cercle du milieu décalé de |λ| − 90°. Inverse : le cercle
     *    qui passe par les deux pôles et par le point (calcul direct ; PROJ n'en donne pas).
     *  · Briesemeister (1953) : Snyder, p. 239, et « An Album of Map Projections », p. 162 — Hammer oblique centrée sur 45° N, 10° E,
     *    étirée au rapport 1,75 : 1 en gardant les surfaces : x = √3,5 · D cos φ' sin(λ'/2), y = √2 · D sin φ' / √1,75,
     *    D = √(2 / (1 + cos φ' cos(λ'/2))). Inverse : celle de Hammer (d3). */
    const PTO1_N = Math.sin(36 * RAD), PTO1_C = 1 / Math.tan(36 * RAD) + 36 * RAD;
    function ptolemy1Raw(l, p) { const rho = PTO1_C - p, th = PTO1_N * l * (p < 0 ? (PTO1_C + p) / (PTO1_C - p) : 1); return [rho * Math.sin(th), PTO1_C - rho * Math.cos(th)]; }
    ptolemy1Raw.invert = (x, y) => { const dy = PTO1_C - y, rho = Math.hypot(x, dy), p = PTO1_C - rho; if (Math.abs(p) > Math.PI / 2 + 1e-9) return [NaN, NaN];
        const l = Math.atan2(x, dy) / PTO1_N / (p < 0 ? (PTO1_C + p) / (PTO1_C - p) : 1); return Math.abs(l) > Math.PI + 1e-9 ? [NaN, NaN] : [l, Math.max(-Math.PI / 2, Math.min(Math.PI / 2, p))]; };
    const PTO2_C = (181 + 5 / 6 + 23 + 5 / 6) * RAD;
    function ptolemy2Raw(l, p) { const rho = PTO2_C - p, E = l * Math.cos(p) / rho; return [rho * Math.sin(E), PTO2_C - rho * Math.cos(E)]; }
    ptolemy2Raw.invert = (x, y) => { const dy = PTO2_C - y, rho = Math.hypot(x, dy), p = PTO2_C - rho; if (Math.abs(p) > Math.PI / 2 + 1e-9) return [NaN, NaN];
        const c = Math.cos(p), l = c < 1e-12 ? 0 : rho * Math.atan2(x, dy) / c; return Math.abs(l) > Math.PI + 1e-9 ? [NaN, NaN] : [l, p]; };
    const H2 = Math.PI * Math.PI / 4;
    function globularRaw(ortelius) {
        const raw = (l, p) => { const ax = Math.abs(l); let x = 0;
            if (ax >= 1e-10) { if (ortelius && ax >= Math.PI / 2) x = Math.sqrt(Math.max(0, H2 - p * p)) + ax - Math.PI / 2;
                else { const f = .5 * (H2 / ax + ax); x = ax - f + Math.sqrt(Math.max(0, f * f - p * p)); } }
            return [l < 0 ? -x : x, p]; };
        raw.invert = (x, y) => { if (Math.abs(y) > Math.PI / 2 + 1e-9) return [NaN, NaN]; const p = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, y)), X = Math.abs(x); if (X < 1e-12) return [0, p];
            const c = (X * X + p * p - H2) / (2 * X); let ax = c + Math.sqrt(c * c + H2);
            if (ortelius && ax > Math.PI / 2) ax = X - Math.sqrt(Math.max(0, H2 - p * p)) + Math.PI / 2;
            return ax > Math.PI + 1e-9 ? [NaN, NaN] : [x < 0 ? -ax : ax, p]; };
        return raw;
    }
    const BRIES_K = Math.sqrt(1.75 / 2), BRIESEMEISTER_ROT = [-10, -45];
    function briesemeisterRaw(l, p) { const h = d3.geoHammerRaw(2)(l, p); return [h[0] * BRIES_K, h[1] / BRIES_K]; }
    briesemeisterRaw.invert = (x, y) => d3.geoHammerRaw(2).invert(x / BRIES_K, y * BRIES_K);
    /** 🎚 Hufnagel : le curseur (5 à 100 %) suit un chemin de réglages tous valides [a, b, ψmax, rapport] : en pointe (Mollweide) → lentille (réglage de d3) → presque rectangle */
    function hufnagelParams(k) { const s = (clampN(k, 5, 100, 50) - 5) / 95, P = [[0, 0, 90, 2], [1, 0, 45, 2], [1, 0, 20, 2.5]], u = s < .5 ? s * 2 : (s - .5) * 2, A = s < .5 ? P[0] : P[1], B = s < .5 ? P[1] : P[2];
        return A.map((v, i) => v + (B[i] - v) * u); }
    /** 🌐 les 12 fuseaux de 30° (du pôle Nord au pôle Sud) : chacun une polyconique centrée sur son méridien, comme les fuseaux des globes */
    const GORE_LOBES = (() => { const N = [], S = []; for (let i = 0; i < 12; i++) { const a = -180 + 30 * i; N.push([[a, 0], [a + 15, 90], [a + 30, 0]]); S.push([[a, 0], [a + 15, -90], [a + 30, 0]]); } return [N, S]; })();
    /** 🏰 HEALPix : la sphère moins les fentes entre les dents (méridiens −180, −90, 0, 90, au-delà de 41,8° de latitude) */
    /** Gringorten (carré équivalent) : le calcul de d3-geo-projection (gringortenRaw, © Mike Bostock, licence ISC), à l’identique,
     *  mais les boucles vont jusqu’à 1e-13 au lieu de 1e-6 : l’aller et retour (avec l’inverse exact de d3) tombe juste. */
    function gringortenFine(lambda, phi) {
        const H = Math.PI / 2, Q = Math.PI / 4, EPS = 1e-6, TOL = 1e-13, sL = Math.sign(lambda), sP = Math.sign(phi), cP = Math.cos(phi);
        const x = Math.cos(lambda) * cP, y = Math.sin(lambda) * cP, z = Math.sin(sP * phi);
        let L = Math.abs(Math.atan2(y, z)); const F = Math.asin(Math.max(-1, Math.min(1, x)));
        if (Math.abs(L - H) > EPS) L %= H;
        const hexa = (n, r) => {
            if (r === H) return [0, 0];
            const i = Math.sin(r), a = i * i, c = a * a, f = 1 + c, l = 1 + 3 * c, g = 1 - c, v = Math.asin(1 / Math.sqrt(f)), s = g + a * f * v, pp = (1 - i) / s, d = Math.sqrt(pp), yy = pp * f, R0 = Math.sqrt(yy), b = d * g;
            if (n === 0) return [0, -(b + a * R0)];
            const M = Math.cos(r), E = 1 / M, S = 2 * i * M, k = (-s * M - (-3 * a + v * l) * S * (1 - i)) / (s * s), xx = -E * S, C = -E * (a * f * k + pp * l * S), FF = -2 * E * (g * (.5 * k / d) - 2 * a * d * S), zz = 4 * n / Math.PI;
            let e, o, j;
            if (n > .222 * Math.PI || (r < Math.PI / 4 && n > .175 * Math.PI)) {
                e = (b + a * Math.sqrt(yy * (1 + c) - b * b)) / (1 + c); if (n > Math.PI / 4) return [e, e];
                let hi = e, lo = .5 * e; e = .5 * (lo + hi); o = 60;
                do { const h = e * (FF + xx * Math.sqrt(yy - e * e)) + C * Math.asin(e / R0) - zz; if (!h) break; if (h < 0) lo = e; else hi = e; e = .5 * (lo + hi); } while (Math.abs(hi - lo) > TOL && --o > 0);
            } else {
                e = EPS; o = 30;
                do { const q = e * e, B = Math.sqrt(yy - q), W = FF + xx * B, I = e * W + C * Math.asin(e / R0) - zz; j = B ? I / (W + (C - xx * q) / B) : 0; e -= j; } while (Math.abs(j) > TOL && --o > 0);
            }
            return [e, -b - a * Math.sqrt(yy - e * e)];
        };
        const g = hexa(L > Q ? H - L : L, F);
        if (L > Q) { const t = g[0]; g[0] = -g[1]; g[1] = -t; }
        g[0] *= sL; g[1] *= -sP; return g;
    }
    function healpixPolygon() {
        const ps = Math.asin(2 / 3) / RAD, E = 1e-3, ring = [], line = pts => { for (let i = 0; i + 1 < pts.length; i++) ring.push(...seg(pts[i], pts[i + 1], 24)); };
        for (let w = -180; w < 180; w += 90) line([[w + E, ps], [w + E, 90 - E], [w + 90 - E, 90 - E], [w + 90 - E, ps]]);
        line([[180 - E, ps], [180 - E, -ps]]);
        for (let w = 180; w > -180; w -= 90) line([[w - E, -ps], [w - E, -90 + E], [w - 90 + E, -90 + E], [w - 90 + E, -ps]]);
        line([[-180 + E, -ps], [-180 + E, ps]]);
        ring.push(ring[0].slice());
        return {type: 'Polygon', coordinates: [ring]};
    }
    /** une boîte en degrés autour du centre (±lon, ±lat), gardée dedans (le petit côté pour d3) */
    function clipBox(pj, lon, lat) {
        if (typeof d3.geoClipPolygon !== 'function') return pj.clipAngle(Math.min(89, lon));
        const ring = [], line = pts => { for (let i = 0; i + 1 < pts.length; i++) ring.push(...seg(pts[i], pts[i + 1], 30)); };
        line([[-lon, -lat], [-lon, lat], [lon, lat], [lon, -lat], [-lon, -lat]]); ring.push(ring[0].slice());
        const g = {type: 'Polygon', coordinates: [ring]}; if (d3.geoArea(g) > 2 * Math.PI) ring.reverse();
        return pj.preclip(d3.geoClipPolygon(g));
    }
    /** 🎲 le patron du dé (geoCubic) : les 6 faces dépliées en coordonnées de la projection (échelle 1, y vers le haut), et chaque bord du
     *  contour avec son jumeau (le bord qui le rejoint une fois plié) : une languette de collage sur un bord de chaque paire */
    function cubeNet(lam0 = 0, base = null) { // base : un autre dé posé comme celui de d3 (le cube sphérique quadrillé, heritage-projections-reserve.js)
        const pj = base || d3.geoCubic(); const r = pj.rotate(); pj.rotate([r[0] - lam0 / RAD, r[1], r[2]]).scale(1).translate([0, 0]);
        const inv = d3.geoRotation(pj.rotate()).invert;
        // les sommets du dé de d3-geo-polygon (cubic.js) : longitudes 0, 90, 180, −90, latitudes ±35,26°
        const V = [0, 1, 2, 3, 0, 1, 2, 3].map((i, j) => { const lo = i * Math.PI / 2, la = (j < 4 ? 1 : -1) * Math.atan(Math.SQRT1_2); return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; });
        const FACES = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
        const ll = v => { const n = Math.hypot(...v); return [Math.atan2(v[1], v[0]) / RAD, Math.asin(v[2] / n) / RAD]; };
        // la projection tourne la sphère d'abord : un sommet du dé est pris dans le repère tourné, ramené en degrés terrestres
        const faces = FACES.map(f => { const c = [0, 1, 2].map(j => f.reduce((s, i) => s + V[i][j], 0) / 4);
            const pts = f.map(i => { const p = V[i].map((v, j) => v * .995 + c[j] * .005); return pj(inv(ll(p))); }).map(q => (q ? [q[0], -q[1]] : null));
            return {v: f, pts}; }).filter(F => F.pts.every(q => q && Number.isFinite(q[0]) && Number.isFinite(q[1])));
        const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`), near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .12;
        const edges = [];
        faces.forEach((F, fi) => F.pts.forEach((p, i) => { const q = F.pts[(i + 1) % 4]; edges.push({fi, k: key(F.v[i], F.v[(i + 1) % 4]), a: p, b: q}); }));
        // un bord est intérieur (un pli) si une autre face a le même bord au même endroit ; sinon c'est une coupe
        edges.forEach(e => { e.fold = edges.some(o => o !== e && o.k === e.k && ((near(o.a, e.b) && near(o.b, e.a)) || (near(o.a, e.a) && near(o.b, e.b)))); });
        const seen = new Set(); edges.filter(e => !e.fold).forEach(e => { e.tab = !seen.has(e.k); seen.add(e.k); });
        return {faces: faces.map(F => F.pts), edges};
    }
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
    /** jump > 0 : un saut plus long que jump (d’une pointe à l’autre, Gingery ; le pli de la rétroazimutale) coupe le trait en deux */
    function sink(out, closed, jump = 0) {
        let cur = null;
        const flush = () => { if (cur && cur.length >= (closed ? 6 : 4)) out.push(Float64Array.from(cur)); };
        return {
            point(x, y) { if (!cur || !Number.isFinite(x) || !Number.isFinite(y)) return;
                if (jump && cur.length >= 2 && Math.hypot(x - cur[cur.length - 2], -y - cur[cur.length - 1]) > jump) { flush(); cur = []; }
                cur.push(x, -y); },
            lineStart() { cur = []; }, lineEnd() { flush(); cur = null; },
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
        if (D.spin) { const r = pj.rotate(); pj.rotate([r[0] - lam0 / RAD, r[1], r[2]]); }
        else if (!D.fixed && !D.own) { const r = pj.rotate(); pj.rotate([-(lam0 / RAD), D.lat ?? r[1], r[2]]); }
        pj.scale(D.unit || 1).translate([0, 0]).precision(.004);
        // ⬆ le nord en haut au centre de la carte (Imago, la trimétrique : d3 les pose penchées)
        if (D.upright && typeof pj.angle === 'function') { const P3 = D.upright === 'pts' ? ptsOr(x || {}, lam0 / RAD, phi0 / RAD, 3) : [];
            const c = D.uprightAt ? D.uprightAt : P3.length === 3 ? [(P3[0][0] + P3[1][0] + P3[2][0]) / 3, (P3[0][1] + P3[1][1] + P3[2][1]) / 3] : [lam0 / RAD, Math.max(-60, Math.min(60, phi0 / RAD))];
            for (let k = 0; k < 2; k++) { const p0 = pj(c), p1 = pj([c[0], c[1] + .5]); if (!p0 || !p1) break; const th = Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1])) / RAD; if (Math.abs(th) < 1e-6) break; pj.angle(pj.angle() + th); } }
        const rot = typeof pj.rotate === 'function' ? d3.geoRotation(pj.rotate()) : null, clipA = !rot ? null : D.hemi === 'sat' ? pj.clipAngle() : (typeof D.hemi === 'function' ? D.hemi(x || {}) : D.hemi) ? 90 : D.clip || null; // Airy : rien au-delà de D.clip degrés du centre
        const zone = typeof D.zone === 'function' ? D.zone(lam0 / RAD, phi0 / RAD, x || {}) : D.zone; // 📍 la zone dessinée (fixe, ou autour des lieux choisis)
        const ctr = D.ctr ? [lam0 / RAD, Math.max(-80, Math.min(80, phi0 / RAD))] : null; // 🧭 rétroazimutale : rien au-delà de la moitié lisible
        const f = (l, p) => {
            const lo = l / RAD, la = p / RAD;
            if (ctr && d3.geoDistance(ctr, [lo, la]) > D.ctr * RAD) return NAN2();
            if (D.box && (Math.abs(((lo - lam0 / RAD + 540) % 360) - 180) > D.box[0] || Math.abs(la) > D.box[1])) return NAN2(); // Littrow : hors de la partie dessinée
            if (clipA !== null) { const q = rot([lo, la]); if (d3.geoDistance(q, [0, 0]) > clipA * RAD + 1e-9) return NAN2(); }
            if (zone && d3.geoDistance(zone[0], [lo, la]) > zone[1] * RAD) return NAN2();
            if (D.inside && !D.inside(lo, la, lam0 / RAD, phi0 / RAD, x || {})) return NAN2(); // 🗺 la feuille de la carte au millionième (heritage-projections-reserve.js)
            const q = pj([lo, la]); if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) return NAN2();
            if (D.selfcheck) { const b = pj.invert(q); if (!b || !(Math.abs(((b[0] - lo + 540) % 360) - 180) + Math.abs(b[1] - la) < 1e-6)) return NAN2(); } // 🇺🇸 un point qui tombe dans l’encart d’un autre (le Mexique sur l’Alaska) n’est pas dessiné
            return [q[0], -q[1]];
        };
        const inv = (x, y) => { if (!pj.invert && !D.newton) return NAN2(); let q = pj.invert ? pj.invert([x, -y]) : null;
            if (D.newton && (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1]) || !pj(q) || Math.abs(pj(q)[0] - x) + Math.abs(pj(q)[1] + y) > 1e-3)) { q = null; // essaie plusieurs départs (le triangle coupe la Terre)
                for (const la of [0, 50, -50]) { for (let dl = 0; dl < 360 && !q; dl += 30) { const t = [lam0 / RAD + dl, la]; polish(t, x, -y, 30); const b = pj(t); if (b && Math.abs(b[0] - x) + Math.abs(b[1] + y) < 1e-7) q = t; } if (q) break; } } // Cox : d3 n’a pas d’inverse, Newton depuis le centre
            if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) return NAN2();
            polish(q, x, -y); let back = pj(q);
            const off = b => !b || !(Math.abs(b[0] - x) + Math.abs(b[1] + y) <= 1e-3);
            if (off(back) && ctr) { q = ctr.slice(); polish(q, x, -y, 8); back = pj(q); } // 🧭 rétroazimutale : près du lieu même, l’inverse de d3 se trompe ; Newton depuis le lieu
            if (off(back)) return NAN2(); // hors de la Terre (un coin vide)
            return [(((q[0] + 540) % 360) - 180) * RAD, q[1] * RAD]; };
        // l’inverse de d3 est parfois approché (papillon de Collignon) : trois pas de Newton le rendent exact
        const polish = (q, X, Y, n = 3) => { for (let it = 0; it < n; it++) { const p0 = pj(q); if (!p0) return; const ex = p0[0] - X, ey = p0[1] - Y; if (Math.abs(ex) + Math.abs(ey) < 1e-12) return;
            const h = 1e-6, pa = pj([q[0] + h, q[1]]), pb = pj([q[0], q[1] + h]); if (!pa || !pb) return;
            const a = (pa[0] - p0[0]) / h, b = (pb[0] - p0[0]) / h, c = (pa[1] - p0[1]) / h, d = (pb[1] - p0[1]) / h, det = a * d - b * c; if (!det || !Number.isFinite(det)) return;
            const dl = (d * ex - b * ey) / det, dp = (a * ey - c * ex) / det; if (!Number.isFinite(dl) || !Number.isFinite(dp) || Math.abs(dl) + Math.abs(dp) > (n > 3 ? 60 : 1)) return;
            const k = n > 3 ? Math.min(1, 20 / (Math.abs(dl) + Math.abs(dp))) : 1; q[0] -= dl * k; q[1] = Math.max(-90, Math.min(90, q[1] - dp * k)); } };
        let rings = null, jl = null;
        const jumpLen = () => { if (!D.jumps) return 0; if (jl === null) { let b = [Infinity, Infinity, -Infinity, -Infinity]; outlineRings().forEach(r => { for (let i = 0; i + 1 < r.length; i += 2) b = [Math.min(b[0], r[i]), Math.min(b[1], r[i + 1]), Math.max(b[2], r[i]), Math.max(b[3], r[i + 1])]; }); jl = Number.isFinite(b[0]) ? .2 * Math.max(b[2] - b[0], b[3] - b[1]) : 0; } return jl; };
        const boxRing = ([w, s, e, n]) => { const a = []; for (let i = 0; i <= 20; i++) a.push(w + (e - w) * i / 20, s); for (let i = 0; i <= 20; i++) a.push(e, s + (n - s) * i / 20); for (let i = 0; i <= 20; i++) a.push(e - (e - w) * i / 20, n); for (let i = 0; i <= 20; i++) a.push(w, n - (n - s) * i / 20); return a; };
        const outlineRings = () => { if (!rings) { rings = [];
            if (D.outline) D.outline.forEach(b => { const g = ringOf(boxRing(b)); if (g) d3.geoStream(g, pj.stream(sink(rings, true))); }); // 🇺🇸 composite : les cadres des trois cartes
            else d3.geoStream({type: 'Sphere'}, pj.stream(sink(rings, true))); } return rings; };
        return {f, inv, d3: true, kind, fixed: !!D.fixed, own: !!D.own, region: !!D.region, composite: !!D.composite,
            cut: r => { const g = ringOf(r); if (!g) return []; const out = []; d3.geoStream(g, pj.stream(sink(out, true, jumpLen()))); return out; },
            cutLine: a => { const c = []; for (let i = 0; i + 1 < a.length; i += 2) if (Number.isFinite(a[i]) && Number.isFinite(a[i + 1])) c.push([a[i], Math.max(-90, Math.min(90, a[i + 1]))]); if (c.length < 2) return [];
                const out = []; d3.geoStream({type: 'LineString', coordinates: c}, pj.stream(sink(out, false, jumpLen()))); return out; },
            outlineRings,
            outline: () => { const o = []; outlineRings().forEach(r => { for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); }); return o; },
        };
    }

    /** 🗃 « Projections, la réserve » (heritage-projections-reserve.js, chargé juste après) ajoute les siennes ici : même fabrique, mêmes réglages */
    function register(defs) { Object.entries(defs || {}).forEach(([k, D]) => { if (!D || typeof D.mk !== 'function' || DEFS[k]) return; DEFS[k] = D; KEYS.push(k); }); }
    const tools = {clipBy, clipBox, bigSide, seg, clampN, ptsOr, ell5, lobesPolygon, EPS};
    ext.projSurprenantes = {ready: true, KEYS, MORPH_KEYS, make, morphRaw, cubeNet, adamsSquare, logAzimuthal, SPILHAUS_ROT, register, tools};
})();
