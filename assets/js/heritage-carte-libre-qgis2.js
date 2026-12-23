/* LCNDA — 🖌 Carte à dessiner, vague « façon QGIS 2 » : les CALCULS (sans fenêtre ; les fenêtres : heritage-carte-libre-qgis2-ui.js).
 *  Maquette validée : docs/design/carte-dessiner-qgis2.html (+ 📈 profil du relief et 🔢 tableau des distances, demandés ensuite).
 *  · ⭕ tampon autour de traits, de zones (et de points) : champ des distances exact sur un plan local (km), cases ≤ 700 de côté,
 *    contour par carrés marchants interpolés (précision ≈ une fraction de case), réuni ou non ; compte des points dedans (distance exacte) ;
 *  · 🏷 jointure par lieu : la zone (d'un autre calque) où tombe chaque point → une colonne de plus (L.qjoin, appliquée au dessin) ;
 *  · 🧭 systèmes de coordonnées : Lambert-93, Lambert II étendu et zones I à IV (NTF, méridien de Paris, Clarke 1880 IGN), UTM nord
 *    (WGS84, toutes les zones), Web Mercator, degrés ; NTF → WGS84 par la translation à 3 paramètres de l'IGN (−168, −60, +320 m :
 *    précision de l'ordre du mètre à 2 m, dit l'IGN ; la grille gr3df97a, plus juste, n'est pas livrée) ; devinés d'après le .prj
 *    et l'ordre de grandeur des nombres ; formules de l'IGN (NTG_71) et de Snyder (UTM), écrites ici, sans bibliothèque ;
 *  · 🗺 calage souple : polynômes d'ordre 2 (6 repères) et 3 (10), plaque mince (colle à chaque repère), écart moyen en mètres et
 *    contrôle « repère retiré » ; maillage de triangles pour déformer l'image (le dessin sur toile : fichier -ui) ;
 *  · 🥾 chemin le plus facile à pied (A* sur la grille du relief, loi de Tobler — celle de heritage-diagram-loin-de.js) ;
 *  · 👁 ce qu'on voyait depuis un point (ligne de vue case par case, rotondité de la Terre et réfraction k = 0,13) ;
 *  · 🖍 tracer une couleur (écart de couleur ΔE dans l'espace Lab, petits morceaux retirés, contours vectorisés et simplifiés) ;
 *  · 🧪 suite d'outils rejouable : les étapes reconnues, vérifiées strictement (liste blanche des sortes et de la forme de chaque
 *    réglage ; jamais d'eval ; « __proto__ », « constructor », « prototype » refusés) ;
 *  · 🕸 écarter les points superposés : la même règle que la Carte (app-carte.js, spiderfy : 14 px, rayon max(30, 7 n), départ en haut) ;
 *  · 📈 profil du relief le long d'un trait (le dessin : heritage-profil-altitude.js, commun avec le parcours GPS) ;
 *  · 🔢 tableau des distances (vol d'oiseau ; chemin × 1,3 à 5 km/h comme « 🚶 Distances entre les lieux » des enquêtes ; Tobler).
 *  Relief : la grille R = {rows, cols, z, s, w, n, e} (comme heritage-diagram-loin-de.js : ligne 0 au nord, nœuds aux bords) — la carte
 *  du relief installée (api cartes_outils&op=relief, rien en ligne) ou une grille .asc / GeoTIFF choisie sur l'ordinateur.
 *  API : window.LCNDA_EXT.carteLibreQgis2 = {CRS, crsList, crsGuess, crsFix, reproject, …, buffer, joinPoints, joinFilter, fitAll, …}
 *  Textes : assets/i18n/src/carte-libre-qgis2.tsv. Essai : tests/test-carte-libre-qgis2.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const S = () => ext.carteLibreSig, C = () => ext.carteLibre;
    const RAD = Math.PI / 180, R_KM = 6371.0088;
    const FC = (features, extra = {}) => ({type: 'FeatureCollection', features: features || [], ...extra});
    const feat = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
    const r6 = v => Math.round(v * 1e6) / 1e6;
    const BAD = new Set(['__proto__', 'constructor', 'prototype']);
    const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

    /* ═════════════ 🧭 Systèmes de coordonnées ═════════════ */
    const ELL = {
        grs80: {a: 6378137, f: 1 / 298.257222101},
        wgs84: {a: 6378137, f: 1 / 298.257223563},
        clarkeIGN: {a: 6378249.2, b: 6356515.0}, // Clarke 1880 IGN (NTF)
    };
    const ellOf = k => { const E = ELL[k]; const b = E.b ?? E.a * (1 - E.f), e2 = (E.a * E.a - b * b) / (E.a * E.a); return {a: E.a, b, e2, e: Math.sqrt(e2)}; };
    const PARIS = (2 + 20 / 60 + 14.025 / 3600); // méridien de Paris (NTF), en degrés à l'est de Greenwich
    const tIso = (phi, e) => Math.tan(Math.PI / 4 - phi / 2) / Math.pow((1 - e * Math.sin(phi)) / (1 + e * Math.sin(phi)), e / 2);
    const mOf = (phi, e) => Math.cos(phi) / Math.sqrt(1 - e * e * Math.sin(phi) ** 2);
    /** une projection conique conforme de Lambert (1 ou 2 parallèles ; EPSG 9801 / 9802) → {n, c, xs, ys, fwd(lonRad, latRad), inv(x, y)} */
    function lambert({ell, lat0, lat1 = null, lat2 = null, k0 = 1, lon0, x0, y0}) {
        const {a, e} = ellOf(ell), p0 = lat0 * RAD; let n, F;
        if (lat1 !== null) { const p1 = lat1 * RAD, p2 = lat2 * RAD, m1 = mOf(p1, e), m2 = mOf(p2, e), t1 = tIso(p1, e), t2 = tIso(p2, e); n = (Math.log(m1) - Math.log(m2)) / (Math.log(t1) - Math.log(t2)); F = m1 / (n * Math.pow(t1, n)); }
        else { n = Math.sin(p0); F = mOf(p0, e) / (n * Math.pow(tIso(p0, e), n)); }
        const c = a * F * k0, rF = c * Math.pow(tIso(p0, e), n), l0 = lon0 * RAD, xs = x0, ys = y0 + rF;
        const fwd = (lam, phi) => { const r = c * Math.pow(tIso(phi, e), n), th = n * (lam - l0); return [xs + r * Math.sin(th), ys - r * Math.cos(th)]; };
        const inv = (x, y) => {
            const dx = x - xs, dy = ys - y, r = Math.sign(n) * Math.sqrt(dx * dx + dy * dy), th = Math.atan2(dx, dy), t = Math.pow(r / c, 1 / n);
            let phi = Math.PI / 2 - 2 * Math.atan(t);
            for (let i = 0; i < 15; i++) { const es = e * Math.sin(phi); const nx = Math.PI / 2 - 2 * Math.atan(t * Math.pow((1 - es) / (1 + es), e / 2)); if (Math.abs(nx - phi) < 1e-12) { phi = nx; break; } phi = nx; }
            return [th / n + l0, phi];
        };
        return {n, c, xs, ys, fwd, inv};
    }
    /** géographiques (rad) ↔ géocentriques (m) sur un ellipsoïde (IGN ALG0009 / ALG0012) */
    function geoToXYZ(lam, phi, h, ell) { const {a, e2} = ellOf(ell), N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2); return [(N + h) * Math.cos(phi) * Math.cos(lam), (N + h) * Math.cos(phi) * Math.sin(lam), (N * (1 - e2) + h) * Math.sin(phi)]; }
    function xyzToGeo(X, Y, Z, ell) {
        const {a, e2} = ellOf(ell), p = Math.hypot(X, Y), lam = Math.atan2(Y, X);
        let phi = Math.atan2(Z, p * (1 - e2)), h = 0;
        for (let i = 0; i < 20; i++) { const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2); h = p / Math.cos(phi) - N; const nx = Math.atan2(Z, p * (1 - e2 * N / (N + h))); if (Math.abs(nx - phi) < 1e-13) { phi = nx; break; } phi = nx; }
        return [lam, phi, h];
    }
    /** NTF ↔ WGS84 : translation à 3 paramètres de l'IGN (Tx −168 m, Ty −60 m, Tz +320 m) ; ≈ 1 à 2 m */
    const NTF_T = [-168, -60, 320];
    const ntfToWgs = (lam, phi) => { const [X, Y, Z] = geoToXYZ(lam, phi, 0, 'clarkeIGN'); const g = xyzToGeo(X + NTF_T[0], Y + NTF_T[1], Z + NTF_T[2], 'wgs84'); return [g[0], g[1]]; };
    const wgsToNtf = (lam, phi) => { const [X, Y, Z] = geoToXYZ(lam, phi, 0, 'wgs84'); const g = xyzToGeo(X - NTF_T[0], Y - NTF_T[1], Z - NTF_T[2], 'clarkeIGN'); return [g[0], g[1]]; };
    /** Mercator transverse (UTM, Snyder 1987, p. 61-64) sur WGS84, hémisphère nord */
    function utm(zone, ell = null) {
        const {a, e2} = ell || ellOf('wgs84'), k0 = 0.9996, ep2 = e2 / (1 - e2), l0 = (-183 + 6 * zone) * RAD, e4 = e2 * e2, e6 = e4 * e2;
        const M = phi => a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * phi) + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * phi) - (35 * e6 / 3072) * Math.sin(6 * phi));
        const fwd = (lam, phi) => { const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2), t = Math.tan(phi) ** 2, c = ep2 * Math.cos(phi) ** 2, A = Math.cos(phi) * (lam - l0);
            return [500000 + k0 * N * (A + (1 - t + c) * A ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep2) * A ** 5 / 120),
                k0 * (M(phi) + N * Math.tan(phi) * (A * A / 2 + (5 - t + 9 * c + 4 * c * c) * A ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * ep2) * A ** 6 / 720))]; };
        const inv = (x, y) => {
            const mu = y / k0 / (a * (1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
            const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
            const c1 = ep2 * Math.cos(p1) ** 2, t1 = Math.tan(p1) ** 2, n1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2), r1 = a * (1 - e2) / Math.pow(1 - e2 * Math.sin(p1) ** 2, 1.5), D = (x - 500000) / (n1 * k0);
            const phi = p1 - (n1 * Math.tan(p1) / r1) * (D * D / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * ep2 - 3 * c1 * c1) * D ** 6 / 720);
            const lam = l0 + (D - (1 + 2 * t1 + c1) * D ** 3 / 6 + (5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * ep2 + 24 * t1 * t1) * D ** 5 / 120) / Math.cos(p1);
            return [lam, phi];
        };
        return {fwd, inv, zone};
    }
    const deg = v => v / RAD;
    const L93 = lambert({ell: 'grs80', lat0: 46.5, lat1: 49, lat2: 44, lon0: 3, x0: 700000, y0: 6600000});
    /** les zones Lambert de la NTF (IGN) : latitude d'origine (grades → degrés), facteur d'échelle, fausse origine (zone / carto) */
    const NTF_Z = {1: [55, 0.99987734, 600000, 200000, 1200000], 2: [52, 0.99987742, 600000, 200000, 2200000], 3: [49, 0.99987750, 600000, 200000, 3200000], 4: [46.85, 0.99994471, 234.358, 185861.369, 4185861.369]};
    const ntfLambert = (z, carto) => { const [gr, k0, x0, yZ, yC] = NTF_Z[z]; return lambert({ell: 'clarkeIGN', lat0: gr * 0.9, k0, lon0: PARIS, x0, y0: carto ? yC : yZ}); };
    const ROMAN = {1: 'I', 2: 'II', 3: 'III', 4: 'IV'};
    const CRS = {};
    const addCrs = (key, label, epsg, toLL, fromLL, note = '') => { CRS[key] = {key, label, epsg, toLL, fromLL, note}; };
    addCrs('wgs84', 'GPS, degrés (WGS84)', 4326, (x, y) => [x, y], (lon, lat) => [lon, lat]);
    addCrs('l93', 'Lambert-93 (RGF93)', 2154, (x, y) => { const [l, p] = L93.inv(x, y); return [deg(l), deg(p)]; }, (lon, lat) => L93.fwd(lon * RAD, lat * RAD));
    { const P = ntfLambert(2, true); addCrs('l2e', 'Lambert II étendu (NTF, vieux fichiers IGN)', 27572, (x, y) => { const [l, p] = P.inv(x, y), g = ntfToWgs(l, p); return [deg(g[0]), deg(g[1])]; }, (lon, lat) => { const g = wgsToNtf(lon * RAD, lat * RAD); return P.fwd(g[0], g[1]); }, 'ntf'); }
    for (const z of [1, 2, 3, 4]) { const P = ntfLambert(z, false); addCrs(`lz${z}`, `Lambert ${ROMAN[z]} zone (NTF)`, 27560 + z, (x, y) => { const [l, p] = P.inv(x, y), g = ntfToWgs(l, p); return [deg(g[0]), deg(g[1])]; }, (lon, lat) => { const g = wgsToNtf(lon * RAD, lat * RAD); return P.fwd(g[0], g[1]); }, 'ntf'); }
    for (const z of [1, 3, 4]) { const P = ntfLambert(z, true); addCrs(`lc${z}`, `Lambert ${ROMAN[z]} carto (NTF)`, 27570 + z, (x, y) => { const [l, p] = P.inv(x, y), g = ntfToWgs(l, p); return [deg(g[0]), deg(g[1])]; }, (lon, lat) => { const g = wgsToNtf(lon * RAD, lat * RAD); return P.fwd(g[0], g[1]); }, 'ntf'); }
    const utmCrs = z => { const k = `utm${z}`; if (!CRS[k] && z >= 1 && z <= 60) { const U = utm(z); addCrs(k, `UTM ${z} Nord (WGS84)`, 32600 + z, (x, y) => { const [l, p] = U.inv(x, y); return [deg(l), deg(p)]; }, (lon, lat) => U.fwd(lon * RAD, lat * RAD)); } return CRS[k] || null; };
    for (let z = 28; z <= 33; z++) utmCrs(z);
    addCrs('webmerc', 'Mercator du web (EPSG:3857)', 3857, (x, y) => [x / 6378137 / RAD, (2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) / RAD], (lon, lat) => [lon * RAD * 6378137, Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, lat)) * RAD / 2)) * 6378137]);
    const crsOf = key => (own(CRS, key) ? CRS[key] : null) || (/^utm(\d{1,2})$/.test(String(key)) ? utmCrs(Number(String(key).slice(3))) : null);
    /** la liste du choix (l'ordre du menu) */
    const crsList = () => ['l2e', 'l93', 'lz1', 'lz2', 'lz3', 'lz4', 'lc1', 'lc3', 'lc4', 'utm28', 'utm29', 'utm30', 'utm31', 'utm32', 'utm33', 'wgs84', 'webmerc'].map(k => CRS[k]);
    /** les constantes de projection publiées par l'IGN (NTG_71 / Lambert-93) : n, c, Xs, Ys */
    const lambertConstants = () => ({l93: L93, lz1: ntfLambert(1, false), lz2: ntfLambert(2, false), l2e: ntfLambert(2, true), lz3: ntfLambert(3, false), lz4: ntfLambert(4, false)});
    /** deviner le système : d'abord le .prj (ou le nom du système d'un GeoJSON), puis l'ordre de grandeur des nombres → {key, why: 'prj'|'nombres', sure} */
    function crsGuess(prj = '', box = null) {
        const h = String(prj || '').toLowerCase().replace(/\s+/g, ' ');
        if (h) {
            let m = h.match(/epsg[^0-9]{0,6}(\d{4,5})/) || h.match(/\b(2154|27572|2756[1-4]|2757[1-4]|326\d\d|3857|900913|4326|4258|4171)\b/);
            const code = m ? Number(m[1]) : 0;
            if (code === 2154) return {key: 'l93', why: 'prj', sure: true};
            if (code === 27572) return {key: 'l2e', why: 'prj', sure: true};
            if (code >= 27561 && code <= 27564) return {key: `lz${code - 27560}`, why: 'prj', sure: true};
            if ([27571, 27573, 27574].includes(code)) return {key: `lc${code - 27570}`, why: 'prj', sure: true};
            if (code >= 32601 && code <= 32660) { utmCrs(code - 32600); return {key: `utm${code - 32600}`, why: 'prj', sure: true}; }
            if (code === 3857 || code === 900913) return {key: 'webmerc', why: 'prj', sure: true};
            m = h.match(/utm[ _]?zone[ _]?(\d{1,2}) ?n\b|utm[ _]?(\d{1,2})n\b|utm_zone_(\d{1,2})n/); if (m) { const z = Number(m[1] || m[2] || m[3]); if (z >= 1 && z <= 60) { utmCrs(z); return {key: `utm${z}`, why: 'prj', sure: true}; } }
            if (/pseudo[ _-]?mercator|mercator_auxiliary_sphere|popular_visualisation/.test(h)) return {key: 'webmerc', why: 'prj', sure: true};
            if (/lambert[ _-]?93|rgf[ _-]?93[^"]*lambert|rgf93_lambert/.test(h)) return {key: 'l93', why: 'prj', sure: true};
            if (/ntf|paris/.test(h) && /lambert/.test(h)) {
                if (/ii[ _]?(é|e)tendu|ii[ _]?extended|2e\b|lambert_ii_etendu/.test(h)) return {key: 'l2e', why: 'prj', sure: true};
                const num = name => { const r = new RegExp(`parameter\\["${name}",\\s*(-?[\\d.]+)`).exec(h); return r ? Number(r[1]) : NaN; };
                const lat = num('latitude_of_origin'), fn = num('false_northing'), z = [[1, 55, 49.5], [2, 52, 46.8], [3, 49, 44.1], [4, 46.85, 42.165]].find(([, g, d]) => Math.abs(lat - g) < .01 || Math.abs(lat - d) < .01)?.[0] || 0;
                if (z) { const big = fn > 900000; return {key: big ? (z === 2 ? 'l2e' : `lc${z}`) : `lz${z}`, why: 'prj', sure: true}; }
                const rz = h.match(/lambert[ _]?(iv|iii|ii|i)\b/); if (rz) { const z2 = {i: 1, ii: 2, iii: 3, iv: 4}[rz[1]]; return {key: /carto|etendu|étendu/.test(h) ? (z2 === 2 ? 'l2e' : `lc${z2}`) : `lz${z2}`, why: 'prj', sure: false}; }
            }
            if (/^geogcs|^\s*geogcs/.test(h) || (/geogcs/.test(h) && !/projcs/.test(h))) return {key: 'wgs84', why: 'prj', sure: true};
        }
        if (!box || !box.every(Number.isFinite)) return null;
        const [x0, y0, x1, y1] = box, inX = (a, b) => x0 >= a && x1 <= b, inY = (a, b) => y0 >= a && y1 <= b;
        if (inX(-180, 180) && inY(-90, 90)) return {key: 'wgs84', why: 'nombres', sure: true};
        if (inX(-400000, 1400000) && inY(5900000, 7300000)) return {key: 'l93', why: 'nombres', sure: true};
        if (inX(-100000, 1300000) && inY(1550000, 2800000)) return {key: 'l2e', why: 'nombres', sure: true};
        if (inX(0, 1300000) && inY(1000000, 1550000)) return {key: 'lc1', why: 'nombres', sure: false};
        if (inX(0, 1300000) && inY(2800000, 3500000)) return {key: 'lc3', why: 'nombres', sure: false};
        if (inX(-200000, 1300000) && inY(3800000, 4500000)) return {key: 'lc4', why: 'nombres', sure: false};
        if (inX(100000, 900000) && inY(3500000, 7500000)) return {key: 'utm31', why: 'nombres', sure: false};
        if (inX(-200000, 1300000) && inY(-50000, 500000)) return {key: 'lz2', why: 'nombres', sure: false};
        if (inX(-20037509, 20037509) && inY(-20048967, 20048967)) return {key: 'webmerc', why: 'nombres', sure: false};
        return null;
    }
    const mapCoords = (g, fn) => { if (!g) return g; if (g.type === 'GeometryCollection') return {...g, geometries: (g.geometries || []).map(x => mapCoords(x, fn))}; const w = c => (typeof c[0] === 'number' ? fn(c) : c.map(w)); return {...g, coordinates: w(g.coordinates)}; };
    const eachC = (g, fn) => { const w = c => { if (typeof c?.[0] === 'number') fn(c); else if (Array.isArray(c)) c.forEach(w); }; if (g?.coordinates) w(g.coordinates); };
    const boxOfFeats = (features, max = 5000) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; let n = 0; for (const f of features) { eachC(f.geometry, c => { n++; if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; }); if (n > max) break; } return b; };
    const convAll = (features, key) => { const P = crsOf(key); return features.map(f => ({...f, geometry: mapCoords(f.geometry, c => { const r = P.toLL(c[0], c[1]); return [r6(r[0]), r6(r[1])]; })})); };
    /** pour l'import (heritage-carte-libre-outils.js, fixCrs) : deviné → converti en degrés ; null = « je ne sais pas » (l'import d'avant décide) */
    function crsFix(features, hint = '') {
        const g = crsGuess(hint, boxOfFeats(features)); if (!g || !crsOf(g.key)) return null;
        if (g.key === 'wgs84') return {features, crs: 'WGS84', crsKey: 'wgs84', crsWhy: g.why};
        return {features: convAll(features, g.key), crs: {l93: 'Lambert-93', webmerc: 'Web Mercator'}[g.key] || crsOf(g.key).label, crsKey: g.key, crsWhy: g.why};
    }
    /** replacer des données déjà converties depuis « from » comme si elles étaient en « to » (on revient aux nombres du fichier) */
    function reproject(fc, from, to) {
        const A = crsOf(from), B = crsOf(to); if (!A || !B) throw new Error(T('Système de coordonnées inconnu.'));
        return {...fc, features: (fc.features || []).map(f => ({...f, geometry: mapCoords(f.geometry, c => { const raw = A.fromLL(c[0], c[1]), r = B.toLL(raw[0], raw[1]); return [r6(r[0]), r6(r[1])]; })}))};
    }

    /* ═════════════ Grilles : champ de valeurs → contours (carrés marchants), simplification ═════════════ */
    /** carrés marchants sur un champ v (w × h, ligne 0 en haut) : dedans si v ≥ thr ; coins = nœuds ; bords interpolés ; dedans « relié en diagonale »
     *  → anneaux en coordonnées de nœuds (x = colonne, y = ligne), les zones et leurs trous */
    function contourField(v, w, h, thr = .5) {
        const W = w + 2, H = h + 2, F = new Float64Array(W * H).fill(-Infinity);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = v[y * w + x]; F[(y + 1) * W + x + 1] = Number.isFinite(a) ? a : -Infinity; }
        const ins = (x, y) => F[y * W + x] >= thr, val = (x, y) => { const a = F[y * W + x]; return Number.isFinite(a) ? a : thr - 1; };
        const lerp = (x0, y0, x1, y1) => { const a = val(x0, y0), b = val(x1, y1); let t = b !== a ? (thr - a) / (b - a) : .5; t = Math.max(.001, Math.min(.999, t)); return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]; };
        const next = new Map(), key = p => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`, pts = new Map();
        const emit = (p, q, ref, refIn) => { // dedans à gauche (repère écran, y vers le bas)
            const dx = q[0] - p[0], dy = q[1] - p[1], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, side = dy * (ref[0] - mx) - dx * (ref[1] - my);
            if ((side > 0) !== refIn) [p, q] = [q, p];
            const kp = key(p), kq = key(q); pts.set(kp, p); pts.set(kq, q); next.set(kp, kq);
        };
        for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
            const tl = ins(x, y), tr = ins(x + 1, y), br = ins(x + 1, y + 1), bl = ins(x, y + 1), code = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
            if (code === 0 || code === 15) continue;
            const top = () => lerp(x, y, x + 1, y), right = () => lerp(x + 1, y, x + 1, y + 1), bottom = () => lerp(x, y + 1, x + 1, y + 1), left = () => lerp(x, y, x, y + 1);
            if (code === 5) { emit(top(), left(), [x, y], false); emit(bottom(), right(), [x + 1, y + 1], false); continue; } // tr et bl dedans, reliés : on coupe les coins dehors
            if (code === 10) { emit(top(), right(), [x + 1, y], false); emit(left(), bottom(), [x, y + 1], false); continue; }
            const E = []; if (tl !== tr) E.push(top()); if (tr !== br) E.push(right()); if (br !== bl) E.push(bottom()); if (bl !== tl) E.push(left());
            emit(E[0], E[1], [x, y], tl);
        }
        const rings = [], used = new Set();
        for (const k0 of next.keys()) {
            if (used.has(k0)) continue; const ring = []; let k = k0, guard = 0;
            while (k && !used.has(k) && guard++ < 4e6) { used.add(k); const p = pts.get(k); ring.push([p[0] - 1, p[1] - 1]); k = next.get(k); }
            if (ring.length >= 3) { ring.push(ring[0].slice()); rings.push(ring); }
        }
        return rings;
    }
    const ringArea = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a / 2; };
    const inRingXY = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    /** Douglas–Peucker (plan), anneau fermé gardé fermé */
    function simplifyLine(pts, tol) {
        if (pts.length < 3 || !(tol > 0)) return pts.slice();
        // un très long trait : par morceaux de 500 points (Douglas–Peucker coûte n² sur un trait en dents de scie : la page ne fige plus)
        if (pts.length > 5000) { const out = [pts[0]]; for (let a = 0; a < pts.length - 1; a += 500) out.push(...simplifyLine(pts.slice(a, Math.min(pts.length, a + 501)), tol).slice(1)); return out; }
        const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
        while (st.length) { const [a, b] = st.pop(); let md = -1, mi = -1; const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
            for (let i = a + 1; i < b; i++) { const [x, y] = pts[i]; let t = L2 ? ((x - x1) * dx + (y - y1) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t)); const ex = x1 + t * dx - x, ey = y1 + t * dy - y, d = ex * ex + ey * ey; if (d > md) { md = d; mi = i; } }
            if (md > tol * tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
        return pts.filter((_, i) => keep[i]);
    }
    function simplifyRing(r, tol) {
        if (r.length < 8) return r; const n = r.length - 1; let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = (r[i][0] - r[0][0]) ** 2 + (r[i][1] - r[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
        const a = simplifyLine(r.slice(0, far + 1), tol), b = simplifyLine(r.slice(far), tol), out = [...a, ...b.slice(1)];
        return out.length >= 4 ? out : r;
    }
    /** anneaux (dedans à gauche) → polygones [extérieur, trous…] ; les petits morceaux (< minArea, en unités²) laissés */
    function ringsToPolys(rings, {minArea = 0} = {}) {
        const outer = [], holes = [];
        rings.forEach(r => { const a = ringArea(r); if (Math.abs(a) < minArea) return; (a < 0 ? outer : holes).push({r, a: Math.abs(a)}); });
        outer.sort((x, y) => x.a - y.a); const polys = outer.map(o => [o.r]);
        holes.forEach(hh => { const i = outer.findIndex(o => o.a > hh.a && inRingXY(hh.r[0], o.r)); if (i >= 0) polys[i].push(hh.r); });
        return polys;
    }

    /* ═════════════ ⭕ Tampon autour de traits, de zones, de points ═════════════ */
    const KX = lat => 111.32 * Math.cos(lat * RAD), KY = 110.574, MAX_SEGS = 100000, MAX_VERTS = 500000;
    const partsOf = g => { const L = [], P = [], Pt = []; const w = gg => { if (!gg) return; switch (gg.type) { case 'Point': Pt.push(gg.coordinates); break; case 'MultiPoint': gg.coordinates.forEach(c => Pt.push(c)); break; case 'LineString': L.push(gg.coordinates); break; case 'MultiLineString': gg.coordinates.forEach(l => L.push(l)); break; case 'Polygon': P.push(gg.coordinates); break; case 'MultiPolygon': gg.coordinates.forEach(p => P.push(p)); break; case 'GeometryCollection': (gg.geometries || []).forEach(w); break; default: } }; w(g); return {L, P, Pt}; };
    /** les segments (plan local, km) d'un ensemble de géométries, simplifiés à tol km, et les zones (pour « dedans ») */
    function segmentsOf(geoms, pl, tol) {
        const segs = [], polys = [];
        geoms.forEach(g => { const {L, P, Pt} = partsOf(g);
            L.forEach(l => { const q = simplifyLine(l.map(pl), tol); for (let i = 1; i < q.length; i++) segs.push([q[i - 1][0], q[i - 1][1], q[i][0], q[i][1]]); if (q.length === 1) segs.push([q[0][0], q[0][1], q[0][0], q[0][1]]); });
            P.forEach(p => { const rs = p.map(r => simplifyRing(r.map(pl), tol)); polys.push(rs); rs.forEach(r => { for (let i = 1; i < r.length; i++) segs.push([r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]]); }); });
            Pt.forEach(c => { const q = pl(c); segs.push([q[0], q[1], q[0], q[1]]); }); });
        return {segs, polys};
    }
    const segD2 = (x, y, s) => { const dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy; let t = L2 ? ((x - s[0]) * dx + (y - s[1]) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = s[0] + t * dx - x, ey = s[1] + t * dy - y; return ex * ex + ey * ey; };
    /** une grille de seaux (taille « cell ») des segments, pour chercher le plus proche à une distance bornée */
    function bucketsOf(segs, cell) {
        const m = new Map(), k = (i, j) => i * 100003 + j;
        segs.forEach((s, n) => { const i0 = Math.floor(Math.min(s[0], s[2]) / cell), i1 = Math.floor(Math.max(s[0], s[2]) / cell), j0 = Math.floor(Math.min(s[1], s[3]) / cell), j1 = Math.floor(Math.max(s[1], s[3]) / cell);
            for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const kk = k(i, j); const a = m.get(kk); if (a) a.push(n); else m.set(kk, [n]); } });
        return {near(x, y, r) { const out = new Set(), i0 = Math.floor((x - r) / cell), i1 = Math.floor((x + r) / cell), j0 = Math.floor((y - r) / cell), j1 = Math.floor((y + r) / cell); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) (m.get(k(i, j)) || []).forEach(n => out.add(n)); return out; }};
    }
    const inPolyXY = (pt, rings) => inRingXY(pt, rings[0]) && !rings.slice(1).some(h => inRingXY(pt, h));
    /** la distance (km, plan local) d'un point à l'ensemble ; 0 dans une zone */
    function distanceTo(set, x, y, rmax) {
        if (set.polys.some(p => inPolyXY([x, y], p))) return 0;
        let best = Infinity; for (const n of set.bk.near(x, y, rmax)) { const d = segD2(x, y, set.segs[n]); if (d < best) best = d; }
        return Math.sqrt(best);
    }
    /** ⭕ le tampon : geoms (GeoJSON, degrés) à km → {polys: [GeoJSON Polygon], cell (km), inside(lon, lat) → bool, dist(lon, lat) → km}
     *  maxCells : cases au plus de côté (la précision : ≈ un dixième de case grâce à l'interpolation des distances) */
    function bufferGeoms(geoms, km, {maxCells = 700} = {}) {
        km = Math.max(.001, Math.min(500, Number(km) || 0)); let b = [Infinity, Infinity, -Infinity, -Infinity];
        let nv = 0; geoms.forEach(g => eachC(g, c => { nv++; if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; }));
        if (nv > MAX_VERTS) throw new Error(T('Trop de points dans ce calque pour un tampon ({n} au plus) : simplifie-le d’abord.', {n: MAX_VERTS.toLocaleString('fr-FR')}));
        if (!b.every(Number.isFinite)) return {polys: [], cell: 0, inside: () => false, dist: () => Infinity};
        const lat0 = (b[1] + b[3]) / 2, lon0 = (b[0] + b[2]) / 2, kx = KX(lat0), pl = c => [(c[0] - lon0) * kx, (c[1] - lat0) * KY], inv = (x, y) => [r6(x / kx + lon0), r6(y / KY + lat0)];
        const spanX = (b[2] - b[0]) * kx + 2 * km, spanY = (b[3] - b[1]) * KY + 2 * km, cell = Math.max(km / 12, Math.max(spanX, spanY) / maxCells, 1e-4);
        const {segs, polys} = segmentsOf(geoms, pl, Math.min(km / 20, cell / 2)); if (segs.length > MAX_SEGS) throw new Error(T('Trop de points dans ce calque pour un tampon ({n} au plus) : simplifie-le d’abord.', {n: MAX_SEGS.toLocaleString('fr-FR')}));
        const bc = Math.max(cell * 4, km), set = {segs, polys, bk: bucketsOf(segs, bc)};
        // les segments proches, cherchés une fois par seau (pas une fois par case) : un trait très dense ne fige plus la page
        const memo = new Map(), cand = (x, y) => { const bi = Math.floor(x / bc), bj = Math.floor(y / bc), kk = bi * 100003 + bj; let a = memo.get(kk); if (!a) { a = [...set.bk.near((bi + .5) * bc, (bj + .5) * bc, lim + bc * .7072)]; memo.set(kk, a); } return a; };
        const x0 = (b[0] - lon0) * kx - km - 2 * cell, y1 = (b[3] - lat0) * KY + km + 2 * cell, w = Math.ceil(spanX / cell) + 5, h = Math.ceil(spanY / cell) + 5, v = new Float32Array(w * h), lim = km + 2 * cell;
        // les zones : remplies ligne par ligne (dedans : distance 0)
        const inPoly = new Uint8Array(w * h);
        polys.forEach(rings => { for (let j = 0; j < h; j++) { const y = y1 - j * cell, xs = []; rings.forEach(r => { for (let i = 1; i < r.length; i++) { const a = r[i - 1], c = r[i]; if ((a[1] > y) !== (c[1] > y)) xs.push(a[0] + (y - a[1]) * (c[0] - a[0]) / (c[1] - a[1])); } }); xs.sort((p, q) => p - q);
            for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil((xs[k] - x0) / cell)), i1 = Math.min(w - 1, Math.floor((xs[k + 1] - x0) / cell)); for (let i = i0; i <= i1; i++) inPoly[j * w + i] = 1; } } });
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (inPoly[k]) { v[k] = km; continue; } const x = x0 + i * cell, y = y1 - j * cell; let best = Infinity; for (const n of cand(x, y)) { const d = segD2(x, y, segs[n]); if (d < best) best = d; } v[k] = km - Math.sqrt(best); }
        const pp = ringsToPolys(contourField(v, w, h, 0).map(r => simplifyRing(r, .25))).map(p => p.map(r => r.map(([i, j]) => inv(x0 + i * cell, y1 - j * cell))));
        return {polys: pp.map(p => ({type: 'Polygon', coordinates: p})), cell, km, dist: (lon, lat) => distanceTo(set, (lon - lon0) * kx, (lat - lat0) * KY, Math.max(km * 4, 50)), inside: (lon, lat) => distanceTo(set, (lon - lon0) * kx, (lat - lat0) * KY, km + 1e-9) <= km + 1e-9};
    }
    const pointOf = f => { const g = f?.geometry; if (!g) return null; if (g.type === 'Point') return g.coordinates; if (g.type === 'MultiPoint') return g.coordinates[0]; return S()?.centreOf ? S().centreOf(g) : null; };
    /** ⭕ un calque → le tampon (réuni : une zone ; sinon une par élément, TOUS les éléments) ; points comptés dedans → {fc, inside: [i…], km2}
     *  buffer : d'un trait ; bufferAsync : par petits morceaux, avec onProgress(0…1) et cancelled() → true pour arrêter (une page qui ne fige pas) */
    function bufferJob(fc, km, {dissolve = true, points = null, name = '', maxCells = 700} = {}) {
        const feats = (fc?.features || []).filter(f => f?.geometry); if (!feats.length) throw new Error(T('Ce calque est vide.'));
        const groups = dissolve ? [{geoms: feats.map(f => f.geometry), props: {name: name || T('Tampon')}}] : feats.map(f => ({geoms: [f.geometry], props: {name: f.properties?.name || name || T('Tampon')}}));
        const pts = (points?.features || []).map(pointOf), inside = new Set(), out = []; let km2 = 0, cell = 0;
        return {n: groups.length, step(k) {
            const gr = groups[k], B = bufferGeoms(gr.geoms, km, {maxCells}); if (!k) cell = B.cell; if (!B.polys.length) return;
            const g = B.polys.length === 1 ? B.polys[0] : {type: 'MultiPolygon', coordinates: B.polys.map(p => p.coordinates)}, a = S()?.geomAreaKm2 ? S().geomAreaKm2(g) : 0; km2 += a;
            const props = {...gr.props, largeur_km: km, surface_ha: Math.round(a * 1e4) / 100};
            if (points) { // d'abord le cadre (un peu élargi), puis la vraie distance : des milliers de zones × des milliers de points restent rapides
                let b = [Infinity, Infinity, -Infinity, -Infinity]; B.polys.forEach(p => p.coordinates[0].forEach(c => { b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])]; })); const mx = (b[2] - b[0]) * .05, my = (b[3] - b[1]) * .05; let n = 0;
                pts.forEach((c, i) => { if (c && c[0] >= b[0] - mx && c[0] <= b[2] + mx && c[1] >= b[1] - my && c[1] <= b[3] + my && B.inside(c[0], c[1])) { n++; inside.add(i); } }); props.points = n; }
            out.push(feat(g, props));
        }, end: () => ({fc: FC(out), inside: [...inside].sort((x, y) => x - y), km2, cell})};
    }
    function buffer(fc, km, o = {}) { const J = bufferJob(fc, km, o); for (let k = 0; k < J.n; k++) J.step(k); return J.end(); }
    async function bufferAsync(fc, km, {onProgress = null, cancelled = null, ...o} = {}) {
        const J = bufferJob(fc, km, o); let t0 = Date.now();
        for (let k = 0; k < J.n; k++) { if (Date.now() - t0 > 40) { onProgress?.(k / J.n); await new Promise(r => setTimeout(r, 0)); if (cancelled?.()) throw Object.assign(new Error(T('Calcul arrêté.')), {cancelled: true}); t0 = Date.now(); } J.step(k); }
        onProgress?.(1); return J.end();
    }

    /* ═════════════ 🏷 Jointure par lieu ═════════════ */
    const safeName = s => { const v = String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40); return v && !BAD.has(v.toLowerCase()) && !v.startsWith('_') ? v : ''; };
    /** chaque point → la valeur du champ de la zone où il tombe (dans une nouvelle colonne « as ») */
    function joinPoints(points, zones, field, as) {
        as = safeName(as); if (!as) throw new Error(T('Nom de colonne refusé.'));
        const Z = (zones?.features || []).filter(z => /Polygon/.test(z.geometry?.type || '')).map(z => ({z, b: S().boxOf(z.geometry)}));
        let hit = 0;
        const fs = (points?.features || []).map(f => { const c = pointOf(f); let v = null;
            if (c) for (const {z, b} of Z) { if (c[0] < b[0] || c[0] > b[2] || c[1] < b[1] || c[1] > b[3]) continue; if (S().inGeom(c, z.geometry)) { const p = z.properties || {}; v = field && own(p, field) ? p[field] : (p.name ?? null); break; } }
            if (v !== null && v !== undefined) hit++;
            return {...f, properties: {...(f.properties || {}), [as]: v === undefined ? null : v}}; });
        return {fc: {...points, features: fs}, hit, total: fs.length};
    }
    const joinMem = new WeakMap();
    /** le filtre du moteur (appelé par celui des colonnes calculées, heritage-carte-libre-sig-ui.js) : L.qjoin = [{zones, field, as}] */
    function joinFilter(fc, L, ctx) {
        const J = (Array.isArray(L?.qjoin) ? L.qjoin : []).filter(j => j && typeof j.zones === 'string' && safeName(j.as)).slice(0, 5); if (!J.length || !fc?.features) return fc;
        const dataOf = ctx?.dataOf || C()?.current?.()?.dataOf; if (!dataOf) return fc;
        let out = fc;
        for (const j of J) {
            const Z = dataOf(j.zones); if (!Z?.features) continue;
            let m = joinMem.get(out); if (!m) { m = new Map(); joinMem.set(out, m); }
            const key = `${j.zones}|${j.field}|${j.as}|${Z.features.length}`; const hitM = m.get(key); if (hitM && hitM.z === Z) { out = hitM.fc; continue; }
            const r = joinPoints(out, Z, String(j.field || ''), j.as); m.set(key, {z: Z, fc: r.fc}); out = r.fc;
        }
        return out;
    }

    /* ═════════════ 🗺 Calage souple (pixel de l'image → lon, lat) ═════════════ */
    function solve(A, b) { // Gauss avec pivot partiel (n × n)
        const n = b.length, M = A.map((r, i) => [...r, b[i]]);
        for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]];
            for (let r = c + 1; r < n; r++) { const k = M[r][c] / M[c][c]; if (!k) continue; for (let q = c; q <= n; q++) M[r][q] -= k * M[c][q]; } }
        const x = new Array(n).fill(0); for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let q = r + 1; q < n; q++) s -= M[r][q] * x[q]; x[r] = s / M[r][r]; }
        return x;
    }
    const TERMS = {1: (u, v) => [1, u, v], 2: (u, v) => [1, u, v, u * u, u * v, v * v], 3: (u, v) => [1, u, v, u * u, u * v, v * v, u * u * u, u * u * v, u * v * v, v * v * v]};
    const NEED = {affine: 3, poly2: 6, poly3: 10, tps: 3};
    const okPairs = pairs => (pairs || []).filter(q => q && [q.px, q.py, q.lon, q.lat].every(Number.isFinite));
    /** les repères → un repère normalisé (pixels centrés, réduits ; cible en km sur un plan local) */
    function frameOf(P) {
        const mx = P.reduce((t, q) => t + q.px, 0) / P.length, my = P.reduce((t, q) => t + q.py, 0) / P.length, sc = Math.max(1, ...P.map(q => Math.max(Math.abs(q.px - mx), Math.abs(q.py - my))));
        const lon0 = P.reduce((t, q) => t + q.lon, 0) / P.length, lat0 = P.reduce((t, q) => t + q.lat, 0) / P.length, kx = KX(lat0);
        return {uv: (px, py) => [(px - mx) / sc, (py - my) / sc], xy: q => [(q.lon - lon0) * kx, (q.lat - lat0) * KY], ll: (x, y) => [x / kx + lon0, y / KY + lat0], f: {mx, my, sc, lon0, lat0}};
    }
    function fitModel(method, P) {
        if (P.length < NEED[method]) return null;
        const F = frameOf(P), U = P.map(q => F.uv(q.px, q.py)), Y = P.map(q => F.xy(q));
        if (method === 'tps') {
            const n = P.length, K = (a, b) => { const r2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2; return r2 > 0 ? r2 * Math.log(Math.sqrt(r2)) : 0; };
            const A = []; for (let i = 0; i < n + 3; i++) A.push(new Array(n + 3).fill(0));
            for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = K(U[i], U[j]); A[i][n] = 1; A[i][n + 1] = U[i][0]; A[i][n + 2] = U[i][1]; A[n][i] = 1; A[n + 1][i] = U[i][0]; A[n + 2][i] = U[i][1]; }
            const wx = solve(A, [...Y.map(y => y[0]), 0, 0, 0]), wy = solve(A, [...Y.map(y => y[1]), 0, 0, 0]); if (!wx || !wy) return null;
            const ev = (px, py) => { const u = F.uv(px, py); let x = wx[n] + wx[n + 1] * u[0] + wx[n + 2] * u[1], y = wy[n] + wy[n + 1] * u[0] + wy[n + 2] * u[1]; for (let i = 0; i < n; i++) { const k = K(u, U[i]); x += wx[i] * k; y += wy[i] * k; } return F.ll(x, y); };
            return {method, ev, frame: F.f, ctrl: U, wx, wy};
        }
        const ord = method === 'affine' ? 1 : method === 'poly2' ? 2 : 3, tf = TERMS[ord], m = tf(0, 0).length, N = []; for (let i = 0; i < m; i++) N.push(new Array(m).fill(0));
        const bx = new Array(m).fill(0), by = new Array(m).fill(0);
        U.forEach((u, k) => { const r = tf(u[0], u[1]); for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) N[i][j] += r[i] * r[j]; bx[i] += r[i] * Y[k][0]; by[i] += r[i] * Y[k][1]; } });
        const cx = solve(N, bx), cy = solve(N, by); if (!cx || !cy) return null;
        const ev = (px, py) => { const u = F.uv(px, py), r = tf(u[0], u[1]); let x = 0, y = 0; for (let i = 0; i < m; i++) { x += cx[i] * r[i]; y += cy[i] * r[i]; } return F.ll(x, y); };
        return {method, ev, frame: F.f, cx, cy, order: ord};
    }
    const errM = (ev, q) => { const p = ev(q.px, q.py); return S().kmBetween(p, [q.lon, q.lat]) * 1000; };
    const rms = a => (a.length ? Math.sqrt(a.reduce((t, x) => t + x * x, 0) / a.length) : 0);
    /** toutes les façons de caler → {affine, poly2, poly3, tps} : {ok, need, rms (m, aux repères), loo (m, chaque repère retiré tour à tour), model} */
    function fitAll(pairs) {
        const P = okPairs(pairs), out = {};
        for (const k of ['affine', 'poly2', 'poly3', 'tps']) {
            if (P.length < NEED[k]) { out[k] = {ok: false, need: NEED[k], have: P.length}; continue; }
            const M = fitModel(k, P); if (!M) { out[k] = {ok: false, need: NEED[k], have: P.length, bad: true}; continue; }
            const res = P.map(q => errM(M.ev, q)); let loo = null;
            if (P.length > NEED[k]) { const e = []; P.forEach((q, i) => { const M2 = fitModel(k, P.filter((_, j) => j !== i)); if (M2) e.push(errM(M2.ev, q)); }); loo = e.length ? rms(e) : null; }
            out[k] = {ok: true, need: NEED[k], have: P.length, rms: rms(res), res, loo, model: M};
        }
        return out;
    }
    /** le maillage : nx × ny cases de l'image, chaque nœud → lon, lat ; et le cadre */
    function meshOf(model, w, h, n = 24) {
        const nx = n, ny = Math.max(2, Math.round(n * h / Math.max(1, w))), V = [];
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const px = w * i / nx, py = h * j / ny; V.push({px, py, ll: model.ev(px, py)}); }
        const lons = V.map(v => v.ll[0]), lats = V.map(v => v.ll[1]);
        return {nx, ny, V, box: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]};
    }
    /** la transformation (canvas setTransform a, b, c, d, e, f) qui envoie le triangle s sur le triangle d */
    function triAffine(s0, s1, s2, d0, d1, d2) {
        const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]); if (Math.abs(den) < 1e-12) return null;
        const a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den, c = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den;
        const b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den, d = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
        return [a, b, c, d, d0[0] - a * s0[0] - c * s0[1], d0[1] - b * s0[0] - d * s0[1]];
    }

    /* ═════════════ ⛰ La grille du relief R = {rows, cols, z, s, w, n, e} ═════════════ */
    const LD = () => ext.diagramLoinDe?.core;
    /** la loi de Tobler (km/h selon la pente) : celle de heritage-diagram-loin-de.js ; sans elle (essais), la même formule */
    const tobler = s => (LD()?.tobler ? LD().tobler(s) : 6 * Math.exp(-3.5 * Math.abs(s + .05)));
    const zOk = v => v !== null && v !== undefined && Number.isFinite(Number(v));
    /** l'altitude au point (bilinéaire) ; NaN dehors ou dans un trou */
    function zAt(R, lon, lat) {
        if (LD()?.sampleSurface) return LD().sampleSurface(R, R.z, lon, lat);
        const fr = (R.n - lat) / ((R.n - R.s) / Math.max(1, R.rows - 1)), fc = (lon - R.w) / ((R.e - R.w) / Math.max(1, R.cols - 1)); if (fr < 0 || fc < 0 || fr > R.rows - 1 || fc > R.cols - 1) return NaN;
        const r0 = Math.floor(fr), c0 = Math.floor(fc), r1 = Math.min(R.rows - 1, r0 + 1), c1 = Math.min(R.cols - 1, c0 + 1), a = fr - r0, b = fc - c0; let s = 0, ws = 0;
        [[r0, c0, (1 - a) * (1 - b)], [r0, c1, (1 - a) * b], [r1, c0, a * (1 - b)], [r1, c1, a * b]].forEach(([r, c, wt]) => { const v = R.z[r * R.cols + c]; if (zOk(v) && wt > 0) { s += Number(v) * wt; ws += wt; } });
        return ws > .2 ? s / ws : NaN;
    }
    /** une grille de l'utilisateur (heritage-carte-libre-sig.js : parseASC / parseGeoTIFF, en Lambert-93, degrés ou Web Mercator) → R sur le cadre bbox */
    function gridToR(g, bbox, size = 220) {
        const P = crsOf(g.crs === 'l93' ? 'l93' : g.crs === 'webmerc' ? 'webmerc' : 'wgs84');
        const corners = [[g.x0, g.y1], [g.x0 + g.w * g.cx, g.y1], [g.x0, g.y1 - g.h * g.cy], [g.x0 + g.w * g.cx, g.y1 - g.h * g.cy]].map(([x, y]) => P.toLL(x, y));
        const gb = [Math.min(...corners.map(c => c[0])), Math.min(...corners.map(c => c[1])), Math.max(...corners.map(c => c[0])), Math.max(...corners.map(c => c[1]))];
        const b = bbox ? [Math.max(gb[0], bbox[0]), Math.max(gb[1], bbox[1]), Math.min(gb[2], bbox[2]), Math.min(gb[3], bbox[3])] : gb; if (!(b[2] > b[0] && b[3] > b[1])) return null;
        const kx = Math.cos((b[1] + b[3]) / 2 * RAD), wide = (b[2] - b[0]) * kx >= b[3] - b[1];
        const cols = wide ? size : Math.max(8, Math.round(size * (b[2] - b[0]) * kx / (b[3] - b[1]))), rows = wide ? Math.max(8, Math.round(size * (b[3] - b[1]) / ((b[2] - b[0]) * kx))) : size, z = new Array(rows * cols).fill(null);
        const at = (x, y) => { const fx = (x - g.x0) / g.cx - .5, fy = (g.y1 - y) / g.cy - .5; if (fx < 0 || fy < 0 || fx > g.w - 1 || fy > g.h - 1) return NaN; const i = Math.floor(fx), j = Math.floor(fy), i1 = Math.min(g.w - 1, i + 1), j1 = Math.min(g.h - 1, j + 1), a = fx - i, c = fy - j;
            const v = [[j, i, (1 - a) * (1 - c)], [j, i1, a * (1 - c)], [j1, i, (1 - a) * c], [j1, i1, a * c]]; let s = 0, ws = 0; v.forEach(([y2, x2, wt]) => { const q = g.z[y2 * g.w + x2]; if (Number.isFinite(q) && wt > 0) { s += q * wt; ws += wt; } }); return ws > .2 ? s / ws : NaN; };
        let have = 0;
        for (let r = 0; r < rows; r++) { const lat = b[3] - (b[3] - b[1]) * r / (rows - 1); for (let c = 0; c < cols; c++) { const lon = b[0] + (b[2] - b[0]) * c / (cols - 1), xy = P.fromLL(lon, lat), v = at(xy[0], xy[1]); if (Number.isFinite(v)) { z[r * cols + c] = Math.round(v * 10) / 10; have++; } } }
        return {rows, cols, z, s: b[1], w: b[0], n: b[3], e: b[2], covered: have / (rows * cols)};
    }
    const covers = (R, lon, lat) => !!R && lon >= R.w && lon <= R.e && lat >= R.s && lat <= R.n;
    const nodeOf = (R, lon, lat) => { const r = Math.round((R.n - lat) / ((R.n - R.s) / Math.max(1, R.rows - 1))), c = Math.round((lon - R.w) / ((R.e - R.w) / Math.max(1, R.cols - 1))); return r < 0 || c < 0 || r >= R.rows || c >= R.cols ? -1 : r * R.cols + c; };
    const llOfNode = (R, i) => { const r = Math.floor(i / R.cols), c = i - r * R.cols; return [R.w + (R.e - R.w) * c / Math.max(1, R.cols - 1), R.n - (R.n - R.s) * r / Math.max(1, R.rows - 1)]; };
    /** un tas binaire (temps, nœud) */
    function heap(N) { const hk = new Float64Array(N * 2 + 16), hi = new Int32Array(N * 2 + 16); let n = 0;
        return {get size() { return n; }, push(t, i) { if (n >= hk.length) return; let p = n++; while (p > 0) { const q = (p - 1) >> 1; if (hk[q] <= t) break; hk[p] = hk[q]; hi[p] = hi[q]; p = q; } hk[p] = t; hi[p] = i; },
            pop() { const t0 = hk[0], i0 = hi[0], t = hk[--n], ii = hi[n]; let p = 0; for (;;) { let c = 2 * p + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= t) break; hk[p] = hk[c]; hi[p] = hi[c]; p = c; } hk[p] = t; hi[p] = ii; return [t0, i0]; }}; }
    /** le temps (minutes) d'un nœud au voisin, à pied (Tobler), × k (à cheval : 2) */
    const stepCost = (R, i, j, k = 1) => { const ri = Math.floor(i / R.cols), ci = i - ri * R.cols, rj = Math.floor(j / R.cols), cj = j - rj * R.cols, lat = R.n - (R.n - R.s) * ri / Math.max(1, R.rows - 1);
        const dx = (cj - ci) * (R.e - R.w) / Math.max(1, R.cols - 1) * KX(lat), dy = (rj - ri) * (R.n - R.s) / Math.max(1, R.rows - 1) * KY, dist = Math.hypot(dx, dy), sl = (Number(R.z[j]) - Number(R.z[i])) / 1000 / Math.max(1e-6, dist);
        return {dist, min: dist / (tobler(sl) * k) * 60}; };
    /** 🥾 le chemin le plus facile (A*, 8 voisins, Tobler) de a à b ([lon, lat]) → {pts: [[lon, lat, z]], minutes, km, up, down, straightKm} | null */
    function leastCostPath(R, a, b, {k = 1} = {}) {
        if (!covers(R, a[0], a[1]) || !covers(R, b[0], b[1])) return null;
        const s = nodeOf(R, a[0], a[1]), g = nodeOf(R, b[0], b[1]); if (s < 0 || g < 0 || !zOk(R.z[s]) || !zOk(R.z[g])) return null;
        const N = R.rows * R.cols, Tm = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N), H = heap(N * 4), gll = llOfNode(R, g);
        const hOf = i => { const p = llOfNode(R, i); return S().kmBetween(p, gll) / (6 * k) * 60; };
        Tm[s] = 0; H.push(hOf(s), s);
        while (H.size) { const [, i] = H.pop(); if (done[i]) continue; done[i] = 1; if (i === g) break; const r = Math.floor(i / R.cols), c = i - r * R.cols;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= R.rows || cc >= R.cols) continue; const j = rr * R.cols + cc; if (done[j] || !zOk(R.z[j])) continue;
                const t2 = Tm[i] + stepCost(R, i, j, k).min; if (t2 < Tm[j]) { Tm[j] = t2; prev[j] = i; H.push(t2 + hOf(j), j); } } }
        if (!Number.isFinite(Tm[g])) return null;
        const ids = []; for (let i = g; i >= 0; i = prev[i]) { ids.push(i); if (i === s) break; } ids.reverse();
        const pts = ids.map(i => { const p = llOfNode(R, i); return [r6(p[0]), r6(p[1]), Number(R.z[i])]; });
        pts[0] = [r6(a[0]), r6(a[1]), pts[0][2]]; pts[pts.length - 1] = [r6(b[0]), r6(b[1]), pts[pts.length - 1][2]];
        let km = 0, up = 0, down = 0; for (let i = 1; i < pts.length; i++) { km += S().kmBetween(pts[i - 1], pts[i]); const d = pts[i][2] - pts[i - 1][2]; if (d > 0) up += d; else down -= d; }
        return {pts, minutes: Tm[g], km, up: Math.round(up), down: Math.round(down), straightKm: S().kmBetween(a, b)};
    }
    /** le temps (minutes) depuis un point vers tous les nœuds (Dijkstra) : celui de heritage-diagram-loin-de.js s'il est là */
    function timeFrom(R, a, k = 1) {
        if (LD()?.costSurface) return LD().costSurface(R, [a], k);
        const N = R.rows * R.cols, Tm = new Float64Array(N).fill(Infinity), H = heap(N * 4), s = nodeOf(R, a[0], a[1]); if (s < 0 || !zOk(R.z[s])) return Tm;
        Tm[s] = 0; H.push(0, s);
        while (H.size) { const [t, i] = H.pop(); if (t > Tm[i]) continue; const r = Math.floor(i / R.cols), c = i - r * R.cols;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= R.rows || cc >= R.cols) continue; const j = rr * R.cols + cc; if (!zOk(R.z[j])) continue; const t2 = t + stepCost(R, i, j, k).min; if (t2 < Tm[j]) { Tm[j] = t2; H.push(t2, j); } } }
        return Tm;
    }
    const sampleT = (R, Tm, lon, lat) => (LD()?.sampleSurface ? LD().sampleSurface(R, Tm, lon, lat) : zAt({...R, z: Tm}, lon, lat));

    /* ═════════════ 👁 Ce qu'on voyait depuis un point ═════════════ */
    /** → {mask: Uint8Array (rows × cols : 1 vu, 0 caché, 255 hors de portée), visible, total, z0} ; h : hauteur de l'œil (m) ; range : km ; k : réfraction */
    function viewshed(R, obs, {h = 1.6, range = 20, k = .13, target = 0} = {}) {
        const z00 = zAt(R, obs[0], obs[1]); if (!Number.isFinite(z00)) return null;
        const z0 = z00 + h, N = R.rows * R.cols, mask = new Uint8Array(N).fill(255), Rm = 6371008.8, kx = KX(obs[1]) * 1000, ky = KY * 1000;
        const cell = Math.min((R.e - R.w) / Math.max(1, R.cols - 1) * kx, (R.n - R.s) / Math.max(1, R.rows - 1) * ky);
        let vis = 0, tot = 0;
        for (let i = 0; i < N; i++) {
            if (!zOk(R.z[i])) continue; const p = llOfNode(R, i), dx = (p[0] - obs[0]) * kx, dy = (p[1] - obs[1]) * ky, d = Math.hypot(dx, dy); if (d > range * 1000) continue;
            tot++; if (d < cell) { mask[i] = 1; vis++; continue; }
            const drop = x => x * x / (2 * Rm) * (1 - k), tgt = (Number(R.z[i]) + target - drop(d) - z0) / d, steps = Math.ceil(d / (cell * .5));
            let seen = true; for (let s = 1; s < steps; s++) { const f = s / steps, x = d * f, zz = zAt(R, obs[0] + (p[0] - obs[0]) * f, obs[1] + (p[1] - obs[1]) * f); if (Number.isFinite(zz) && (zz - drop(x) - z0) / x > tgt + 1e-9) { seen = false; break; } }
            mask[i] = seen ? 1 : 0; if (seen) vis++;
        }
        return {mask, visible: vis, total: tot, z0, z: z00};
    }
    /** un masque sur les nœuds de R → des zones GeoJSON (en degrés) */
    function maskToPolys(R, mask, val = 1, {minCells = 1} = {}) {
        const v = new Float32Array(R.rows * R.cols); for (let i = 0; i < v.length; i++) v[i] = mask[i] === val ? 1 : 0;
        const dLon = (R.e - R.w) / Math.max(1, R.cols - 1), dLat = (R.n - R.s) / Math.max(1, R.rows - 1);
        return ringsToPolys(contourField(v, R.cols, R.rows, .5).map(r => simplifyRing(r, .35)), {minArea: minCells * .5}).map(p => ({type: 'Polygon', coordinates: p.map(r => r.map(([x, y]) => [r6(R.w + x * dLon), r6(R.n - y * dLat)]))}));
    }

    /* ═════════════ 🖍 Tracer une couleur d'une vieille carte ═════════════ */
    const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
    function lab(r, g, b) {
        const R0 = lin(r), G0 = lin(g), B0 = lin(b), X = (R0 * .4124 + G0 * .3576 + B0 * .1805) / .95047, Y = R0 * .2126 + G0 * .7152 + B0 * .0722, Z = (R0 * .0193 + G0 * .1192 + B0 * .9505) / 1.08883;
        const f = t => (t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
    }
    const hexRgb = c => { const m = String(c).match(/^#?([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
    const rgbHex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    /** les pixels proches de la couleur (ΔE ≤ tol) ; les morceaux de moins de minCells pixels retirés → Uint8Array */
    function colorMask(data, w, h, rgb, tol, {minCells = 12} = {}) {
        const L0 = lab(...rgb), m = new Uint8Array(w * h), t2 = tol * tol;
        for (let i = 0; i < w * h; i++) { if (data[i * 4 + 3] < 128) continue; const L = lab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); if ((L[0] - L0[0]) ** 2 + (L[1] - L0[1]) ** 2 + (L[2] - L0[2]) ** 2 <= t2) m[i] = 1; }
        if (minCells > 1) { const seen = new Uint8Array(w * h), st = [];
            for (let i = 0; i < w * h; i++) { if (!m[i] || seen[i]) continue; const comp = []; st.push(i); seen[i] = 1;
                while (st.length) { const k = st.pop(); comp.push(k); const x = k % w, y = (k - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const kk = yy * w + xx; if (m[kk] && !seen[kk]) { seen[kk] = 1; st.push(kk); } } }
                if (comp.length < minCells) comp.forEach(k => { m[k] = 0; }); } }
        return m;
    }
    /** le masque (pixels de l'image) → zones en lon, lat par la transformation affine du calage m (pixel → lon, lat) ; f : pixels de l'image par pixel du masque */
    function maskToGeo(mask, w, h, m, {f = 1, tol = .6, minCells = 12} = {}) {
        const v = new Float32Array(w * h); for (let i = 0; i < v.length; i++) v[i] = mask[i];
        const rings = contourField(v, w, h, .5).map(r => simplifyRing(r, tol));
        return ringsToPolys(rings, {minArea: minCells * .5}).map(p => ({type: 'Polygon', coordinates: p.map(r => r.map(([x, y]) => { const px = (x + .5) * f, py = (y + .5) * f; return [r6(m[0] * px + m[1] * py + m[2]), r6(m[3] * px + m[4] * py + m[5])]; }))}));
    }
    /** la surface (km²) d'un pixel d'image calée (transformation affine m), au milieu de l'image */
    const pixelKm2 = (m, w, h) => { const lat = m[3] * w / 2 + m[4] * h / 2 + m[5]; return Math.abs(m[0] * m[4] - m[1] * m[3]) * KX(lat) * KY; };
    /** la part d'un autre calque (zones) dans le cadre de l'image, comptée sur les mêmes pixels → km² */
    function areaOnImage(fc, m, w, h) {
        const det = m[0] * m[4] - m[1] * m[3]; if (!det) return 0; const inv = (lon, lat) => { const x = lon - m[2], y = lat - m[5]; return [(m[4] * x - m[1] * y) / det, (-m[3] * x + m[0] * y) / det]; };
        const polys = (fc?.features || []).flatMap(f => partsOf(f.geometry).P).map(p => p.map(r => r.map(c => inv(c[0], c[1]))));
        let n = 0; for (let y = 0; y < h; y++) { const yy = y + .5; for (const rings of polys) { const xs = []; rings.forEach(r => { for (let i = 1; i < r.length; i++) { const a = r[i - 1], c = r[i]; if ((a[1] > yy) !== (c[1] > yy)) xs.push(a[0] + (yy - a[1]) * (c[0] - a[0]) / (c[1] - a[1])); } }); xs.sort((p, q) => p - q);
            for (let k = 0; k + 1 < xs.length; k += 2) { const x0 = Math.max(0, Math.ceil(xs[k] - .5)), x1 = Math.min(w - 1, Math.floor(xs[k + 1] - .5)); if (x1 >= x0) n += x1 - x0 + 1; } } }
        return n * pixelKm2(m, w, h);
    }

    /* ═════════════ 🧪 Suite d'outils rejouable : la forme stricte des étapes ═════════════ */
    const SUITE = {steps: 20, str: 200, name: 80, arr: 50, keys: 30, rules: 12};
    const plainObj = o => { if (!o || typeof o !== 'object' || Array.isArray(o) || Object.prototype.toString.call(o) !== '[object Object]') return false; const pr = Object.getPrototypeOf(o); return pr === null || Object.getPrototypeOf(pr) === null; }; // un objet simple (JSON), même venu d'un autre cadre ; pas d'instance de classe
    const sErr = m => { const e = new Error(T('Suite refusée : {m}', {m})); e.suite = true; return e; };
    const onlyKeys = (o, keys, where) => { if (!plainObj(o)) throw sErr(T('{w} n’est pas un objet', {w: where})); for (const k of Object.keys(o)) { if (BAD.has(k)) throw sErr(T('nom interdit « {k} »', {k})); if (!keys.includes(k)) throw sErr(T('réglage inconnu « {k} » dans {w}', {k, w: where})); } };
    const vStr = (v, max, where, {re = null, opt = false} = {}) => { if (v === undefined && opt) return undefined; if (typeof v !== 'string' || v.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) throw sErr(T('texte attendu pour {w}', {w: where})); if (re && !re.test(v)) throw sErr(T('valeur refusée pour {w}', {w: where})); return v; };
    const vNum = (v, a, b, where, opt = false) => { if (v === undefined && opt) return undefined; if (typeof v !== 'number' || !Number.isFinite(v) || v < a || v > b) throw sErr(T('nombre entre {a} et {b} attendu pour {w}', {a, b, w: where})); return v; };
    const vBool = (v, where, opt = true) => { if (v === undefined && opt) return undefined; if (typeof v !== 'boolean') throw sErr(T('oui / non attendu pour {w}', {w: where})); return v; };
    const vExpr = (v, where) => { vStr(v, 500, where); const m = S()?.checkExpr ? S().checkExpr(v) : ''; if (m) throw sErr(T('question fausse dans {w} : {m}', {w: where, m})); return v; };
    const HEX = /^#[0-9a-f]{6}$/i, KEY = /^[\p{L}\p{N}_ .’'-]{1,40}$/u;
    function vParams(p, where) {
        if (p === undefined) return {}; onlyKeys(p, Object.keys(plainObj(p) ? p : {}), where); const out = {}; const ks = Object.keys(p); if (ks.length > SUITE.keys) throw sErr(T('trop de réglages dans {w}', {w: where}));
        for (const k of ks) { if (!/^[A-Za-z][\w-]{0,29}$/.test(k)) throw sErr(T('nom interdit « {k} »', {k})); const v = p[k];
            if (typeof v === 'string') out[k] = vStr(v, SUITE.str, where); else if (typeof v === 'number') out[k] = vNum(v, -1e9, 1e9, where); else if (typeof v === 'boolean') out[k] = v;
            else if (Array.isArray(v)) { if (v.length > SUITE.arr) throw sErr(T('liste trop longue dans {w}', {w: where})); out[k] = v.map(x => (typeof x === 'string' ? vStr(x, SUITE.str, where) : vNum(x, -1e9, 1e9, where))); }
            else if (v === null) out[k] = null; else throw sErr(T('valeur refusée pour {w}', {w: where})); }
        return out;
    }
    const vRef = (r, where) => { onlyKeys(r, ['name'], where); return {name: vStr(r.name, SUITE.name, where)}; };
    /** les sortes d'étapes : la seule liste reconnue (ni code, ni nom de fonction : des données) */
    const STEP_KINDS = {
        source: s => { onlyKeys(s, ['k', 'source', 'type', 'name', 'params'], 'source'); const src = vStr(s.source, 40, 'source', {re: /^[a-z][\w-]{0,39}$/i}); if (src in Object.prototype) throw sErr(T('nom interdit « {k} »', {k: src})); return {k: 'source', source: src, type: vStr(s.type ?? 'points', 10, 'type', {re: /^(points|source|heat|hex)$/}), name: vStr(s.name ?? '', SUITE.name, 'name'), params: vParams(s.params, 'params')}; },
        filter: s => { onlyKeys(s, ['k', 'expr', 'keep'], 'filter'); return {k: 'filter', expr: vExpr(s.expr, 'filter'), keep: vBool(s.keep, 'keep') !== false}; },
        rules: s => { onlyKeys(s, ['k', 'rules'], 'rules'); if (!Array.isArray(s.rules) || !s.rules.length || s.rules.length > SUITE.rules) throw sErr(T('règles attendues')); return {k: 'rules', rules: s.rules.map(r => { onlyKeys(r, ['when', 'color', 'label', 'size'], 'rules'); return {when: vExpr(r.when, 'rules'), color: vStr(r.color, 7, 'color', {re: HEX}), ...(r.label !== undefined ? {label: vStr(r.label, 50, 'label')} : {}), ...(r.size !== undefined ? {size: vNum(r.size, 0, 60, 'size')} : {})}; })}; },
        count: s => { onlyKeys(s, ['k', 'zones', 'field', 'cat', 'color'], 'count'); return {k: 'count', zones: vRef(s.zones, 'zones'), field: vStr(s.field ?? '', 40, 'field', {re: /^$|^[^\u0000-\u001f]{1,40}$/}), cat: vStr(s.cat ?? '', 40, 'cat', {re: /^$|^[^\u0000-\u001f]{1,40}$/}), color: vBool(s.color, 'color') !== false}; },
        buffer: s => { onlyKeys(s, ['k', 'km', 'dissolve', 'count', 'color', 'of'], 'buffer'); return {k: 'buffer', km: vNum(s.km, .01, 200, 'km'), dissolve: vBool(s.dissolve, 'dissolve') !== false, count: vBool(s.count, 'count') !== false, ...(s.color !== undefined ? {color: vStr(s.color, 7, 'color', {re: HEX})} : {}), ...(s.of !== undefined ? {of: vRef(s.of, 'of')} : {})}; },
        join: s => { onlyKeys(s, ['k', 'zones', 'field', 'as'], 'join'); const as = vStr(s.as, 40, 'as', {re: KEY}); if (!safeName(as)) throw sErr(T('valeur refusée pour {w}', {w: 'as'})); return {k: 'join', zones: vRef(s.zones, 'zones'), field: vStr(s.field ?? '', 40, 'field', {re: /^$|^[^\u0000-\u001f]{1,40}$/}), as}; },
    };
    /** une suite (objet ou texte JSON) → la suite vérifiée, ou une erreur claire */
    function validateSuite(x) {
        let o = x; if (typeof x === 'string') { if (x.length > 100000) throw sErr(T('fichier trop gros')); try { o = JSON.parse(x); } catch (_) { throw sErr(T('ce n’est pas du JSON')); } }
        onlyKeys(o, ['v', 'kind', 'name', 'steps', 'at'], 'suite');
        if (o.v !== 1 || (o.kind !== undefined && o.kind !== 'lcnda-suite')) throw sErr(T('version inconnue'));
        if (!Array.isArray(o.steps) || !o.steps.length || o.steps.length > SUITE.steps) throw sErr(T('entre 1 et {n} étapes', {n: SUITE.steps}));
        const steps = o.steps.map((s, i) => { if (!plainObj(s) || typeof s.k !== 'string' || !own(STEP_KINDS, s.k)) throw sErr(T('étape {n} : sorte inconnue', {n: i + 1})); return STEP_KINDS[s.k](s); });
        return {v: 1, kind: 'lcnda-suite', name: vStr(o.name ?? T('Ma suite'), 60, 'name') || T('Ma suite'), steps, ...(o.at !== undefined ? {at: vStr(o.at, 30, 'at')} : {})};
    }
    const rulesOfL = L => (Array.isArray(L?.style?.rules) ? L.style.rules : []).filter(r => r && typeof r.when === 'string');
    const sameGeom = (a, b) => JSON.stringify(a?.geometry?.coordinates?.[0]?.[0] ?? a?.geometry?.coordinates?.[0] ?? null) === JSON.stringify(b?.geometry?.coordinates?.[0]?.[0] ?? b?.geometry?.coordinates?.[0] ?? null);
    /** ce qui a changé entre deux cartes → les étapes reconnues (une source ajoutée, une question « ne garder que », des couleurs par règles,
     *  un compte dans les zones, un tampon, une jointure) ; dataOf(lid) : les données d'un calque déjà là (pour retrouver les zones d'un compte) */
    function diffSteps(a, b, dataOf = () => null) {
        const steps = [], before = new Map((a?.layers || []).map(L => [L.id, L])), named = lid => { const L = (b.layers || []).find(x => x.id === lid) || before.get(lid); return L ? {name: String(L.name || '').slice(0, SUITE.name)} : null; };
        for (const L of b?.layers || []) {
            const P = before.get(L.id);
            if (!P) {
                const q = L.meta?.qgis2;
                if (q?.op === 'buffer') { steps.push({k: 'buffer', km: Number(q.km), dissolve: q.dissolve !== false, count: !!q.count, ...(q.of ? {of: {name: String(q.of).slice(0, SUITE.name)}} : {}), ...(HEX.test(String(L.style?.fill || '')) ? {color: L.style.fill} : {})}); continue; }
                if (L.source && !L.data && C()?.sources?.[L.source] && !C().sources[L.source].bbox) { steps.push({k: 'source', source: L.source, type: L.type, name: String(L.name || '').slice(0, SUITE.name), params: JSON.parse(JSON.stringify(L.params || {}))}); continue; }
                const fs = L.data?.features || [];
                if (fs.length && fs.every(f => /Polygon/.test(f.geometry?.type || '') && typeof f.properties?.n === 'number')) {
                    const zl = (a?.layers || []).find(Z => { const zf = dataOf(Z.id)?.features || Z.data?.features || []; return zf.length && zf.some(z => sameGeom(z, fs[0])); });
                    if (zl) steps.push({k: 'count', zones: {name: String(zl.name || '').slice(0, SUITE.name)}, field: '', cat: '', color: rulesOfL(L).length > 0});
                }
                continue;
            }
            const r0 = new Set(rulesOfL(P).map(r => JSON.stringify(r))), added = rulesOfL(L).filter(r => !r0.has(JSON.stringify(r)));
            added.filter(r => r.hide).forEach(r => { const m = /^\s*non\s*\((.*)\)\s*$/i.exec(r.when); steps.push(m ? {k: 'filter', expr: m[1], keep: true} : {k: 'filter', expr: r.when, keep: false}); });
            const col = added.filter(r => !r.hide && HEX.test(String(r.color || ''))); if (col.length) steps.push({k: 'rules', rules: col.slice(0, SUITE.rules).map(r => ({when: r.when, color: r.color, ...(r.label ? {label: String(r.label).slice(0, 50)} : {})}))});
            const j0 = new Set((P.qjoin || []).map(j => JSON.stringify(j))); (L.qjoin || []).filter(j => !j0.has(JSON.stringify(j))).forEach(j => { const z = named(j.zones); if (z) steps.push({k: 'join', zones: z, field: String(j.field || ''), as: j.as}); });
        }
        return steps.filter(s => { try { STEP_KINDS[s.k](s); return true; } catch (_) { return false; } });
    }
    /** les mots d'une étape (la liste de la suite) */
    function stepLabel(s) {
        switch (s.k) {
        case 'source': return `${s.source === 'clo-genea' ? '🌳' : '🗺'} ${s.name || C()?.sources?.[s.source]?.label || s.source}`;
        case 'filter': return s.keep ? T('❓ Ne garder que : {q}', {q: s.expr}) : T('❓ Cacher : {q}', {q: s.expr});
        case 'rules': return T('🎨 Couleurs par règles ({n})', {n: s.rules.length});
        case 'count': return T('🧮 Compter dans les zones : {z}', {z: s.zones.name}) + (s.color ? ' · ' + T('🎨 colorer selon le nombre') : '');
        case 'buffer': return T('⭕ Tampon de {km} km', {km: String(s.km).replace('.', ',')}) + (s.of ? ` · ${s.of.name}` : '');
        case 'join': return T('🏷 Jointure : {z} → colonne « {c} »', {z: s.zones.name, c: s.as});
        default: return '?';
        }
    }

    /* ═════════════ 🕸 Écarter les points superposés (la règle de la Carte, app-carte.js : spiderfy) ═════════════ */
    const SPIDER_NEAR = 14;
    /** n points posés sur (x0, y0) → leurs places en couronne (rayon max(30, 7 n), le premier en haut) */
    const spiderRing = (n, x0, y0) => { const r = Math.max(30, n * 7); return Array.from({length: n}, (_, i) => { const t = -Math.PI / 2 + 2 * Math.PI * i / n; return [x0 + r * Math.cos(t), y0 + r * Math.sin(t)]; }); };

    /* ═════════════ 📈 Profil et 🔢 distances ═════════════ */
    /** le profil d'un trait [[lon, lat]…] sur R : un point tous les « step » km (≈ une demi-case ; 1 500 au plus) → [{d, e, lon, lat}] */
    function profileAlong(coords, R, {max = 1500} = {}) {
        const pts = (coords || []).filter(c => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1])); if (pts.length < 2) return [];
        let total = 0; for (let i = 1; i < pts.length; i++) total += S().kmBetween(pts[i - 1], pts[i]);
        const cellKm = Math.min((R.e - R.w) / Math.max(1, R.cols - 1) * KX((R.n + R.s) / 2), (R.n - R.s) / Math.max(1, R.rows - 1) * KY), step = Math.max(cellKm / 2, total / max, 1e-4), out = [];
        let acc = 0; out.push({d: 0, e: zAt(R, pts[0][0], pts[0][1]), lon: pts[0][0], lat: pts[0][1]});
        for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = S().kmBetween(a, b), n = Math.max(1, Math.ceil(L / step));
            for (let k = 1; k <= n; k++) { const f = k / n, lon = a[0] + (b[0] - a[0]) * f, lat = a[1] + (b[1] - a[1]) * f; out.push({d: acc + L * f, e: zAt(R, lon, lat), lon, lat}); } acc += L; }
        return out.map(x => ({...x, e: Number.isFinite(x.e) ? Math.round(x.e * 10) / 10 : null}));
    }
    const DETOUR = 1.3, WALK_KMH = 5; // comme « 🚶 Distances entre les lieux » des enquêtes (lib/blocs_enquetes2.php : L10T_DETOUR, 5 km/h)
    /** 🔢 le tableau des distances : pts [{name, lon, lat}] (60 au plus) ; mode 'vol' (km), 'chemin' (km × 1,3, 5 km/h), 'tobler' (minutes, R) */
    function distMatrix(pts, {mode = 'vol', R = null, k = 1} = {}) {
        const P = pts.slice(0, 60), n = P.length, M = Array.from({length: n}, () => new Array(n).fill(0)), unit = mode === 'tobler' ? 'min' : 'km';
        if (mode === 'tobler') { if (!R) throw new Error(T('Il faut la carte du relief.')); P.forEach((a, i) => { const Tm = timeFrom(R, [a.lon, a.lat], k); P.forEach((b, j) => { M[i][j] = i === j ? 0 : sampleT(R, Tm, b.lon, b.lat); }); }); }
        else P.forEach((a, i) => P.forEach((b, j) => { M[i][j] = i === j ? 0 : S().kmBetween([a.lon, a.lat], [b.lon, b.lat]) * (mode === 'chemin' ? DETOUR : 1); }));
        const nearest = M.map((row, i) => { let best = -1, bv = Infinity; row.forEach((v, j) => { if (j !== i && Number.isFinite(v) && v < bv) { bv = v; best = j; } }); return best; });
        return {names: P.map(p => p.name), M, nearest, unit, minutes: mode === 'chemin' ? M.map(r => r.map(v => v / WALK_KMH * 60)) : null};
    }

    const api = {CRS, crsOf, crsList, crsGuess, crsFix, reproject, lambert, lambertConstants, geoToXYZ, xyzToGeo, ntfToWgs, wgsToNtf, utm, PARIS, NTF_T,
        contourField, ringsToPolys, ringArea, simplifyLine, simplifyRing, bufferGeoms, buffer, bufferAsync, pointOf, joinPoints, joinFilter, safeName,
        fitModel, fitAll, meshOf, triAffine, NEED, tobler, zAt, gridToR, covers, leastCostPath, timeFrom, sampleT, viewshed, maskToPolys,
        lab, hexRgb, rgbHex, colorMask, maskToGeo, pixelKm2, areaOnImage, validateSuite, diffSteps, stepLabel, STEP_KINDS, SUITE,
        SPIDER_NEAR, spiderRing, profileAlong, distMatrix, DETOUR, WALK_KMH};
    ext.carteLibreQgis2 = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
