/* LCNDA — 🗺️ Cartes complexes (vague 10), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes ; toutes avec l'habillage
 * (heritage-diagram-habillage.js : loupe, « les 5 plus… », phrase-chiffre, affiche) et les outils de « Loin de… » (fond, zone
 * coupée à son contour, toile, relief, couleurs : ext.diagramLoinDe.kit) :
 *  🔎 seekmap    — Où chercher cet ancêtre ? Une ESTIMATION du lieu de naissance d'une personne qui n'en a pas : ses lieux connus
 *                  (mariage, naissances des enfants, résidences, naissance du conjoint), et les distances observées dans ta base
 *                  (conjoint ↔ conjoint, naissance → mariage ; base trop petite, moins de 30 distances : un noyau par défaut, loi
 *                  exponentielle de moyenne 12 km, l'ordre de grandeur de l'endogamie géographique rurale avant 1900). Chaque commune
 *                  de l'app (points des contours livrés) reçoit un %, rangées ; « 📜 Ouvrir les registres » (liens connus de l'app) ;
 *  🎯 gravitymap — Centre de gravité de la famille : le barycentre des événements par période (décennie, quart, demi-siècle, siècle),
 *                  un chemin fléché et daté, l'ellipse de dispersion (un écart-type) en option ;
 *  🫧 basinmap   — Bassin de vie d'une lignée : par génération, la plus petite zone qui tient 80 % (réglable) des événements
 *                  (contour de densité à noyau, ou enveloppe des points les plus serrés), générations superposées en dégradé ;
 *  ⏱ timecarto  — Carte déformée par le temps de trajet : autour d'un lieu choisi, chaque lieu rapproché ou éloigné selon le temps
 *                  qu'il fallait à l'année choisie (à pied, à cheval, en diligence ; le train si les gares datées sont installées,
 *                  🧰 « Gares et ouverture du train » — sinon dit, et les routes seules) ; avant / après côte à côte ;
 *  ⚖️ sidesdiff  — Côté père contre côté mère : la différence des densités (chacune ramenée à 100 %), échelle divergente ;
 *  ⚑ outliermap — Zones qui sortent de l'ordinaire : Getis-Ord Gi* (ou un simple z local) d'une mesure — mortalité avant 1 an,
 *                  âge au mariage, enfants par couple, savait signer ; un minimum d'événements par zone, sinon « pas assez de
 *                  données » ; des mots neutres (« plus haut / plus bas que dans le reste de la famille ») ;
 *  🔭 viewshed   — Ce que l'on voyait depuis la maison : le bassin visuel sur la carte du relief installée (Météo d'autrefois :
 *                  cartes_outils&op=relief), la courbure de la Terre comprise ; les repères des données de l'app (clochers,
 *                  châteaux, moulins…) et les sommets du relief, vus ou cachés. Sans relief : grisé, avec pourquoi ;
 *  🧬 dnaorigin  — Cousins ADN : où vivait l'ancêtre commun — les lieux des ancêtres communs de chaque correspondance, pondérés par
 *                  les cM partagés, en une surface de probabilité (complète la « Carte des cousins ADN ») ;
 *  🌱 spreadanim — La famille qui se répand : décennie par décennie, densité ou points, ⏯ et curseur ; « 🎞 GIF » et « 🎬 Vidéo »
 *                  fabriqués sur l'ordinateur (ext.animExport.gif, ext.diagramPerso.recordSvgs).
 * Données de l'app : cartes_plus7 / cartes_plus9 / cartes_plus5 / cartes_plus (ADN) et cartes_plus10 (lib/cartes_plus10.php) —
 * jamais un vivant ni une fiche confidentielle (filtrés côté serveur). Rien ne part sur Internet. Mode consultation et invités
 * du wifi : on regarde seulement. Réglages : spec.o ; les derniers choix d'allure aussi dans « genealogie-cartes-plus10 »
 * (💾 Réglages enregistrés). Essai : tests/test-cartes-complexes.js. API : LCNDA_EXT.diagramCartesComplexes = {core, KINDS}
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, HB = ext.mapHabillage, LD = ext.diagramLoinDe; if (!P2 || !HB || !LD?.kit) return;
    const {T, esc, num, clamp, r1, r2, fmt, str, C, pl, yearOf, emptyMsg, bindGo, sel, val, startId, personField, pickedId, mapOpts, REC, i18n, A, DR, GC, color, pane} = P2.H;
    const KIT = LD.kit, CO = LD.core, hav = CO.hav, RAD = Math.PI / 180, KMD = 111.195, LS_KEY = 'genealogie-cartes-plus10', kiosk = HB.kiosk;
    const DEFS = {hbLoupe: true, hbTop: true, hbPhrase: true, hbPoster: false, hbDark: true};
    let seq = 0;

    /* ═════════════════════════ Les calculs (aussi pour les essais : core) ═════════════════════════ */
    const kmXY = (lon, lat, lat0) => [lon * Math.cos(lat0 * RAD) * KMD, lat * KMD];
    /** 🎯 le barycentre (pondéré) et l'ellipse de dispersion à un écart-type : {lon, lat, n, a, b, ang (rad), sx, sy} (a, b en km) */
    function bary(pts) {
        let W = 0, sl = 0, sp = 0; pts.forEach(p => { const w = p.w ?? 1; W += w; sl += p.lon * w; sp += p.lat * w; }); if (!W) return null;
        const lon = sl / W, lat = sp / W; let xx = 0, yy = 0, xy = 0;
        pts.forEach(p => { const w = p.w ?? 1, dx = (p.lon - lon) * Math.cos(lat * RAD) * KMD, dy = (p.lat - lat) * KMD; xx += w * dx * dx; yy += w * dy * dy; xy += w * dx * dy; });
        xx /= W; yy /= W; xy /= W; const tr = (xx + yy) / 2, dt = Math.sqrt(Math.max(0, ((xx - yy) / 2) ** 2 + xy * xy));
        return {lon, lat, n: W, a: Math.sqrt(Math.max(0, tr + dt)), b: Math.sqrt(Math.max(0, tr - dt)), ang: .5 * Math.atan2(2 * xy, xx - yy), sx: Math.sqrt(xx), sy: Math.sqrt(yy)};
    }
    /** la largeur du noyau (Silverman, en km), bornée */
    function silverman(pts, lo = 1.5, hi = 60) { const b = bary(pts); if (!b || pts.length < 2) return 8; const s = Math.sqrt((b.sx ** 2 + b.sy ** 2) / 2); return clamp(1.06 * s * pts.length ** -.2, lo, hi); }
    /** la densité à noyau gaussien au point (lon, lat) : Σ w·exp(−d²/2h²) */
    const densAt = (pts, lon, lat, h) => { let s = 0; for (const p of pts) { const dx = (p.lon - lon) * Math.cos(lat * RAD) * KMD, dy = (p.lat - lat) * KMD, d2 = dx * dx + dy * dy; if (d2 < 9 * h * h) s += (p.w ?? 1) * Math.exp(-d2 / (2 * h * h)); } return s; };
    /** 🫧 la région la plus dense qui tient pct des points : le seuil t de densité (quantile pondéré des densités aux points) */
    function hdr(pts, pct, h) {
        const d = pts.map(p => ({f: densAt(pts, p.lon, p.lat, h), w: p.w ?? 1})).sort((a, b) => b.f - a.f), W = d.reduce((s, x) => s + x.w, 0); let c = 0;
        for (const x of d) { c += x.w; if (c >= W * pct - 1e-9) return {t: x.f, dens: d}; } return {t: d.length ? d[d.length - 1].f : 0, dens: d};
    }
    /** la grille des cases de la carte (centre de chaque case : lon, lat), coupée à la zone (mask) */
    function cells(pr, w, h, cols, mask = null) {
        cols = Math.round(clamp(cols, 8, 600)); const g = w / cols, rows = Math.max(1, Math.ceil(h / g)), N = cols * rows, LON = new Float32Array(N).fill(NaN), LAT = new Float32Array(N).fill(NaN), M = new Uint8Array(N);
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * cols + i, [lon, lat] = pr.inv((i + .5) * g, (j + .5) * g); if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue; LON[k] = lon; LAT[k] = lat; M[k] = mask ? mask[k] : 1; }
        return {cols, rows, g, LON, LAT, M, pr};
    }
    /** la densité sur la grille (chaque point ne touche que les cases à moins de 3 h) */
    function kde(Gd, pts, h) {
        const {cols, rows, g, pr} = Gd, D = new Float32Array(cols * rows);
        for (const p of pts) {
            const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x)) continue; const [x1, y1] = pr.p(p.lon, p.lat + 1 / KMD), kpx = Math.hypot(x1 - x, y1 - y) || 1, R = Math.ceil(3 * h * kpx / g) + 1;
            const ci = Math.floor(x / g), cj = Math.floor(y / g), w = p.w ?? 1, k2 = 1 / (2 * h * h * kpx * kpx);
            for (let j = Math.max(0, cj - R); j <= Math.min(rows - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(cols - 1, ci + R); i++) { const dx = (i + .5) * g - x, dy = (j + .5) * g - y; D[j * cols + i] += w * Math.exp(-(dx * dx + dy * dy) * k2); }
        }
        return D;
    }
    /** 🔎 une loi des distances (km) : celle de la base (≥ 30 distances, noyau sur les distances, reflété en 0) ou celle par défaut */
    const DEF_MEAN = 12;
    function distLaw(list) {
        const L = (Array.isArray(list) ? list : []).map(Number).filter(d => Number.isFinite(d) && d >= 0 && d < 3000), n = L.length, step = .5, MAX = 400, tab = new Float64Array(MAX / step + 1);
        if (n >= 30) {
            const m = L.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(L.reduce((s, x) => s + (x - m) ** 2, 0) / n), q = [...L].sort((a, b) => a - b), iqr = q[Math.floor(n * .75)] - q[Math.floor(n * .25)];
            const hb = Math.max(.5, .9 * Math.min(sd, iqr / 1.34 || sd) * n ** -.2);
            for (let k = 0; k < tab.length; k++) { const d = k * step; let s = 0; for (const x of L) s += Math.exp(-((d - x) ** 2) / (2 * hb * hb)) + Math.exp(-((d + x) ** 2) / (2 * hb * hb)); tab[k] = s / (n * hb * Math.sqrt(2 * Math.PI)); }
            return {empirical: true, n, median: q[Math.floor(n / 2)], f: d => tab[Math.min(tab.length - 1, Math.round(d / step))] + 1e-6};
        }
        return {empirical: false, n, median: DEF_MEAN * Math.LN2, f: d => Math.exp(-d / DEF_MEAN) / DEF_MEAN + 1e-6};
    }
    /** 🔎 le score (log) d'un lieu de naissance possible : chaque lieu connu, sa loi des distances, son poids */
    function seekScorer(known, laws) {
        const cnt = {}; known.forEach(k => { cnt[k.kind] = (cnt[k.kind] || 0) + 1; });
        const W = {marr: 1, spouse: 1, child: 1, resi: .6, deat: .4}, list = known.map(k => ({...k, w: (W[k.kind] ?? .5) / (k.kind === 'marr' || k.kind === 'spouse' ? 1 : cnt[k.kind]), law: k.kind === 'spouse' ? laws.spouse : laws.b2m}));
        return (lon, lat) => { let s = 0; for (const k of list) { const d = hav(lon, lat, k.lon, k.lat); s += k.w * Math.log(k.law.f(d) / (2 * Math.PI * Math.max(d, 2.5))); } return s; };
    }
    /** les % d'une liste de scores (log) */
    const softmax = S => { const m = Math.max(...S); const e = S.map(s => Math.exp(s - m)), t = e.reduce((a, b) => a + b, 0) || 1; return e.map(x => x / t); };
    /** ⚑ Getis-Ord Gi* : zones [{lon, lat, n, mean}] → z (NaN : pas assez de données) ; voisins à moins de radius km (soi compris) */
    function getisOrd(zones, radius, minN) {
        const ok = zones.map(z => z.n >= minN), X = zones.filter((z, i) => ok[i]).map(z => z.mean), n = X.length; const out = zones.map(() => NaN); if (n < 3) return out;
        const xb = X.reduce((s, x) => s + x, 0) / n, S = Math.sqrt(Math.max(1e-12, X.reduce((s, x) => s + x * x, 0) / n - xb * xb));
        zones.forEach((zi, i) => { if (!ok[i]) return; let sw = 0, sw2 = 0, swx = 0; zones.forEach((zj, j) => { if (!ok[j] || hav(zi.lon, zi.lat, zj.lon, zj.lat) > radius) return; sw++; sw2++; swx += zj.mean; });
            const den = S * Math.sqrt(Math.max(1e-12, (n * sw2 - sw * sw) / (n - 1))); out[i] = (swx - xb * sw) / den; });
        return out;
    }
    /** ⚑ un z local simple : (moyenne de la zone − moyenne de tous) / (écart-type / √n) */
    function localZ(zones, minN) {
        let N = 0, s = 0, s2 = 0; zones.forEach(z => { N += z.n; s += z.sum; s2 += z.sum2; }); const m = N ? s / N : 0, sd = Math.sqrt(Math.max(1e-12, N ? s2 / N - m * m : 0));
        return zones.map(z => (z.n >= minN ? (z.mean - m) / (sd / Math.sqrt(z.n)) : NaN));
    }
    /** 🔭 le bassin visuel sur la grille du relief R = {rows, cols, z, s, w, n, e} depuis (lon, lat), yeux à eye m : Uint8Array (1 vu) */
    function viewshed(R, lon, lat, eye = 1.7) {
        const {rows, cols, z} = R, N = rows * cols, vis = new Uint8Array(N), dLat = (R.n - R.s) / Math.max(1, rows - 1), dLon = (R.e - R.w) / Math.max(1, cols - 1);
        const r0 = clamp(Math.round((R.n - lat) / dLat), 0, rows - 1), c0 = clamp(Math.round((lon - R.w) / dLon), 0, cols - 1), Z = i => (z[i] === null || z[i] === undefined ? NaN : Number(z[i]));
        const h0 = Z(r0 * cols + c0) + eye, ky = dLat * KMD * 1000, kx = dLon * KMD * 1000 * Math.cos(lat * RAD); if (!Number.isFinite(h0)) return {vis, r0, c0};
        vis[r0 * cols + c0] = 1;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            if (r === r0 && c === c0) continue; const zt = Z(r * cols + c); if (!Number.isFinite(zt)) continue;
            const steps = Math.ceil(Math.max(Math.abs(r - r0), Math.abs(c - c0)) * 2), D = Math.hypot((r - r0) * ky, (c - c0) * kx), tgt = (zt - D * D / 12742000 * .87 - h0) / D; let block = false;
            for (let s = 1; s < steps; s++) { const f = s / steps, rr = Math.round(r0 + (r - r0) * f), cc = Math.round(c0 + (c - c0) * f); if ((rr === r && cc === c) || (rr === r0 && cc === c0)) continue; const zs = Z(rr * cols + cc); if (!Number.isFinite(zs)) continue; const d = D * f; if ((zs - d * d / 12742000 * .87 - h0) / d > tgt + 1e-9) { block = true; break; } }
            if (!block) vis[r * cols + c] = 1;
        }
        return {vis, r0, c0};
    }
    /** 🔭 voit-on un repère haut de th m en (lon, lat) ? */
    function sees(R, lon, lat, tlon, tlat, th = 0, eye = 1.7) {
        const {rows, cols, z} = R, dLat = (R.n - R.s) / Math.max(1, rows - 1), dLon = (R.e - R.w) / Math.max(1, cols - 1), Z = i => (z[i] === null || z[i] === undefined ? NaN : Number(z[i]));
        const rc = (lo, la) => [clamp(Math.round((R.n - la) / dLat), 0, rows - 1), clamp(Math.round((lo - R.w) / dLon), 0, cols - 1)], [r0, c0] = rc(lon, lat), [r1_, c1] = rc(tlon, tlat);
        if (tlat > R.n || tlat < R.s || tlon < R.w || tlon > R.e) return false;
        const h0 = Z(r0 * cols + c0) + eye, D = hav(lon, lat, tlon, tlat) * 1000; if (D < 1) return true; const tgt = (Z(r1_ * cols + c1) + th - D * D / 12742000 * .87 - h0) / D, steps = Math.ceil(Math.max(Math.abs(r1_ - r0), Math.abs(c1 - c0)) * 2);
        for (let s = 1; s < steps; s++) { const f = s / steps, rr = Math.round(r0 + (r1_ - r0) * f), cc = Math.round(c0 + (c1 - c0) * f); if ((rr === r1_ && cc === c1) || (rr === r0 && cc === c0)) continue; const zs = Z(rr * cols + cc); if (Number.isFinite(zs) && (zs - (D * f) ** 2 / 12742000 * .87 - h0) / (D * f) > tgt + 1e-9) return false; }
        return true;
    }
    /** ⏱ les vitesses (km/h, moyennes d'un voyage, arrêts compris : des ordres de grandeur) selon l'époque */
    const speedOf = (mode, Y) => mode === 'horse' ? 9 : mode === 'coach' ? (Y < 1750 ? 3.5 : Y < 1775 ? 5.5 : Y < 1830 ? 7 : Y < 1850 ? 9.5 : 10) : mode === 'train' ? (Y < 1850 ? 30 : Y < 1880 ? 40 : Y < 1914 ? 55 : 65) : 4.5;
    const ROAD = 1.3, RAIL = 1.2, VREF = 4.5;
    /** ⏱ le temps (h) de c à q l'année Y : la route, ou le train s'il passe (gares ouvertes cette année-là, à rejoindre par la route) */
    function travel(c, q, Y, mode, stations) {
        const v = speedOf(mode, Y), road = hav(c.lon, c.lat, q.lon, q.lat) * ROAD / v; let best = road, how = 'road';
        const open = (stations || []).filter(s => CO.existsIn(s, Y)); if (open.length) {
            const nearS = p => { let b = null; open.forEach(s => { const d = hav(p.lon, p.lat, s.lon, s.lat); if (!b || d < b.d) b = {s, d}; }); return b; }, a = nearS(c), b = nearS(q);
            if (a && b && a.s !== b.s) { const t = (a.d + b.d) * ROAD / v + hav(a.s.lon, a.s.lat, b.s.lon, b.s.lat) * RAIL / speedOf('train', Y) + .5; if (t < best) { best = t; how = 'train'; } }
        }
        return {h: best, how};
    }
    /** les contours (carrés qui marchent) : la courbe V = t sur la grille, en segments */
    function iso(Gd, V, t) {
        const {cols, rows, g} = Gd; let d = '';
        for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
            const a = V[j * cols + i], b = V[j * cols + i + 1], c = V[(j + 1) * cols + i + 1], e = V[(j + 1) * cols + i]; if (!(Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(e))) continue;
            const k = (a >= t ? 8 : 0) | (b >= t ? 4 : 0) | (c >= t ? 2 : 0) | (e >= t ? 1 : 0); if (!k || k === 15) continue;
            const x0 = (i + .5) * g, y0 = (j + .5) * g, f = (u, v) => clamp((t - u) / ((v - u) || 1e-9), 0, 1);
            const top = [x0 + g * f(a, b), y0], right = [x0 + g, y0 + g * f(b, c)], bottom = [x0 + g * f(e, c), y0 + g], left = [x0, y0 + g * f(a, e)];
            const S = {1: [[left, bottom]], 2: [[bottom, right]], 3: [[left, right]], 4: [[top, right]], 5: [[top, right], [left, bottom]], 6: [[top, bottom]], 7: [[left, top]], 8: [[left, top]], 9: [[top, bottom]], 10: [[left, top], [bottom, right]], 11: [[top, right]], 12: [[left, right]], 13: [[bottom, right]], 14: [[left, bottom]]}[k];
            S.forEach(([p, q]) => { d += `M${r1(p[0])} ${r1(p[1])}L${r1(q[0])} ${r1(q[1])}`; });
        }
        return d;
    }
    const core = {bary, silverman, densAt, hdr, cells, kde, distLaw, seekScorer, softmax, getisOrd, localZ, viewshed, sees, speedOf, travel, iso, DEF_MEAN};

    /* ═════════ Les points des données ═════════ */
    const okLL = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
    const ptsOf = (spec, key = 'rows', max = 40000) => (Array.isArray(spec[key]) ? spec[key] : []).slice(0, max).map(r => { if (!r || typeof r !== 'object' || String(r.lat ?? '').trim() === '' || String(r.lon ?? '').trim() === '') return null; const lat = num(r.lat), lon = num(r.lon); return okLL(lat, lon) ? {...r, lat, lon, y: yearOf(r.year ?? r.date), name: str(r.name ?? r.place, 120)} : null; }).filter(Boolean);
    /** les mêmes lieux réunis (poids = nombre) */
    const group = P => { const m = new Map(); P.forEach(p => { const k = `${r2(p.lon * 50)}|${r2(p.lat * 50)}`, e = m.get(k); if (e) e.w += p.w ?? 1; else m.set(k, {lon: p.lon, lat: p.lat, w: p.w ?? 1, name: p.name}); }); return [...m.values()]; };
    const bboxOf = list => KIT.bboxOf(list.map(p => [p.lon, p.lat]));
    /** la boîte : zone de l'app choisie, sinon autour des points */
    function boxFor(spec, P, pad = .15, minKm = 0) {
        const z = KIT.zoneObj(KIT.zoneRef(spec.o || {})); if (z) return {box: KIT.padBox(KIT.zoneBox(z), .04), z};
        let b = P.length ? bboxOf(P) : null;
        if (b && minKm) { const cy = (b[1] + b[3]) / 2, cx = (b[0] + b[2]) / 2, dy = minKm / KMD, dx = minKm / (KMD * Math.cos(cy * RAD)); b = [Math.min(b[0], cx - dx), Math.min(b[1], cy - dy), Math.max(b[2], cx + dx), Math.max(b[3], cy + dy)]; }
        return {box: b ? KIT.padBox(b, pad) : [-5.2, 41.3, 9.6, 51.15], z: null};
    }
    const frameFor = (spec, W, box) => { const o = spec.o || {}; return KIT.frame({...spec, o: {...o, map: o.map || (KIT.inFrance(box) ? 'fr' : 'monde')}}, W, box); };
    const clipOf = (F, z) => (z ? KIT.ringsPath(z, F.pr) : F.landD);
    const gridFor = (spec, F, clipD, k = 3.2) => { const o = spec.o || {}, cols = Math.round(clamp(F.w / (o.res === 'fin' ? k * .6 : k), 50, 420)), g = F.w / cols, rows = Math.max(1, Math.ceil(F.h / g)); return cells(F.pr, F.w, F.h, cols, clipD ? KIT.maskOf(clipD, cols, rows, g) : null); };
    const credit = F => `<text x="${r1(F.w - 4)}" y="${r1(F.h - 4)}" font-size="${r2(clamp(F.w / 90, 7, 12))}" text-anchor="end" fill="#ffffff" fill-opacity=".85" stroke="rgba(0,0,0,.6)" stroke-width="2" paint-order="stroke">${esc(GC.attrOf(F.base, F.ctx))}</text>`;
    /** une image de la grille : colOf(v, k) → [r, g, b, a] ou null (transparent) ; sans toile (Node) : des cases */
    function raster(Gd, V, colOf) {
        let href = '';
        if (typeof document !== 'undefined') try { const cv = document.createElement('canvas'); cv.width = Gd.cols; cv.height = Gd.rows; const cx = cv.getContext('2d'); const im = cx.createImageData(Gd.cols, Gd.rows), px = im.data;
            for (let k = 0; k < V.length; k++) { if (!Gd.M[k]) continue; const c = colOf(V[k], k); if (!c) continue; px[k * 4] = c[0]; px[k * 4 + 1] = c[1]; px[k * 4 + 2] = c[2]; px[k * 4 + 3] = Math.round((c[3] ?? 1) * 255); }
            cx.putImageData(im, 0, 0); const u = cv.toDataURL('image/png'); href = /^data:image\/png;base64,/.test(u) ? u : ''; } catch (_) { href = ''; }
        if (href) return `<image href="${href}" x="0" y="0" width="${r1(Gd.cols * Gd.g)}" height="${r1(Gd.rows * Gd.g)}" preserveAspectRatio="none"/>`;
        let s = ''; for (let j = 0; j < Gd.rows; j++) for (let i = 0; i < Gd.cols; i++) { const k = j * Gd.cols + i; if (!Gd.M[k]) continue; const c = colOf(V[k], k); if (!c) continue; s += `<rect x="${r1(i * Gd.g)}" y="${r1(j * Gd.g)}" width="${r1(Gd.g + .3)}" height="${r1(Gd.g + .3)}" fill="rgb(${c[0]},${c[1]},${c[2]})"${(c[3] ?? 1) < 1 ? ` fill-opacity="${r2(c[3])}"` : ''}/>`; }
        return `<g shape-rendering="crispEdges">${s}</g>`;
    }
    const stops = o => KIT.stopsOf(o);
    const DIV = {'': ['#1864ab', '#f7f7f7', '#d9480f'], vertviolet: ['#1b7837', '#f7f7f7', '#762a83'], gris: ['#252525', '#f7f7f7', '#969696']};
    const divStops = o => (o.scale === 'perso' ? [color(o.c0, '#1864ab'), color(o.c1, '#f7f7f7'), color(o.c2, '#d9480f')] : DIV[o.scale] || DIV['']).map(KIT.hexRgb);
    const rgb = c => `rgb(${c.join(',')})`;
    /** l'échelle de couleurs (sous la carte, par l'habillage) */
    const scaleOf = (uid, st, labels, fs) => ({h: clamp(fs * 2.6, 26, 40), svg: (x, y, sw, dark) => { const gid = uid + 'S', bw = Math.min(sw, 520), hg = clamp(fs * .9, 8, 12), tc = dark ? '#aab0c0' : '#444444';
        let s = `<g class="cx-scale"><defs><linearGradient id="${gid}">${Array.from({length: 11}, (_, i) => `<stop offset="${i * 10}%" stop-color="${rgb(CO.ramp(st, i / 10))}"/>`).join('')}</linearGradient></defs><rect x="${r1(x)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(hg)}" fill="url(#${gid})" stroke="#333333" stroke-width=".8"/>`;
        labels.forEach(([t, l]) => { s += T(x + bw * t, y + hg + fs * .75, l, {size: clamp(fs * .72, 8, 11), anchor: t === 0 ? 'start' : t === 1 ? 'end' : 'middle', fill: tc}); }); return s + '</g>'; }});
    const dots = (F, P, fill, size = 0) => { const s = size || (P.length > 3000 ? 1 : clamp(F.w / 420, 1.2, 2.6)); let d = ''; P.forEach(p => { const [x, y] = F.pr.p(p.lon, p.lat); if (Number.isFinite(x) && x >= -2 && y >= -2 && x <= F.w + 2 && y <= F.h + 2) d += `M${r1(x - s / 2)} ${r1(y - s / 2)}h${r2(s)}v${r2(s)}h${r2(-s)}z`; }); return d ? `<path class="cx-pts" d="${d}" fill="${fill}" stroke="#1b1b4b" stroke-width=".25"/>` : ''; };
    const nameAt = (spec, lon, lat, P) => KIT.nameAt(spec, lon, lat, P);
    const fmtPct = v => `${fmt(v >= 10 ? Math.round(v) : Math.round(v * 10) / 10)} %`;
    const COMPASS = ['le nord', 'le nord-est', 'l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest'];
    const towards = (a, b) => { const dx = (b.lon - a.lon) * Math.cos(a.lat * RAD), dy = b.lat - a.lat, ang = (Math.atan2(dx, dy) / RAD + 360) % 360; return i18n(COMPASS[Math.round(ang / 45) % 8]); };
    /** les sommets d'une grille V (maxima locaux) */
    function peaks(Gd, V, n, sep) {
        const out = [], cand = []; for (let j = 1; j < Gd.rows - 1; j++) for (let i = 1; i < Gd.cols - 1; i++) { const k = j * Gd.cols + i, v = V[k]; if (!Gd.M[k] || !Number.isFinite(v) || v <= 0) continue; let ok = true; for (let dj = -1; dj <= 1 && ok; dj++) for (let di = -1; di <= 1; di++) { if ((di || dj) && V[k + dj * Gd.cols + di] > v) { ok = false; break; } } if (ok) cand.push(k); }
        cand.sort((a, b) => V[b] - V[a]); for (const k of cand) { const i = k % Gd.cols, j = (k - i) / Gd.cols; if (out.every(o => Math.hypot(o.i - i, o.j - j) >= sep)) out.push({k, i, j, x: (i + .5) * Gd.g, y: (j + .5) * Gd.g, v: V[k], lon: Gd.LON[k], lat: Gd.LAT[k]}); if (out.length >= n) break; }
        return out;
    }
    const kpxAt = (pr, lon, lat) => { const [x0, y0] = pr.p(lon, lat), [x1, y1] = pr.p(lon, lat + 1 / KMD); return Math.hypot(x1 - x0, y1 - y0); };
    const ellipsePath = (pr, b, k = 1) => { let d = ''; for (let i = 0; i <= 48; i++) { const t = i / 48 * Math.PI * 2, ex = b.a * k * Math.cos(t), ey = b.b * k * Math.sin(t), dx = ex * Math.cos(b.ang) - ey * Math.sin(b.ang), dy = ex * Math.sin(b.ang) + ey * Math.cos(b.ang), [x, y] = pr.p(b.lon + dx / (KMD * Math.cos(b.lat * RAD)), b.lat + dy / KMD); if (Number.isFinite(x)) d += (d ? 'L' : 'M') + r1(x) + ' ' + r1(y); } return d + 'Z'; };
    const NN = o => Math.round(clamp(num(o.hbTopN) || 5, 3, 10));
    const SRC = () => ({label: i18n('ta généalogie (LCNDA)'), url: ''});

    /** le tour commun : fond, habillage, résultat ; a = {F, svg (dans la carte), items, fmtV, rankTitle, phrase, scale, title, sub, extra (sous la carte), extraH, desc, info, near, radius} */
    function finish(kind, spec, fs, a) {
        const {F} = a, pr = F.pr, res = {h: F.h + (a.extraH || 0), svg: a.svg + (a.extra || ''), geo: F.geo};
        const P = a.near0 || [];
        HB.register(F.uid, {pr, w: F.w, h: F.h, info: a.info || ((lon, lat) => ({title: nameAt(spec, lon, lat, P), lines: a.infoLine ? [a.infoLine(lon, lat)] : []}))});
        const out = HB.decorate({spec, fs, res, items: a.items || [], fmtV: a.fmtV, rankTitle: a.rankTitle, phrase: a.phrase || '', scale: a.scale, defs: DEFS,
            sources: [...(Array.isArray(spec.srcs) ? spec.srcs.slice(0, 6).map(x => ({label: str(x?.label, 160), url: /^https?:\/\//.test(String(x?.url || '')) ? String(x.url).slice(0, 300) : ''})).filter(x => x.label) : [SRC()]), {label: GC.attrOf(F.base, F.ctx), url: ''}, ...(a.moreSrc || [])],
            title: a.title, sub: a.sub, near: a.near || (tg => P.map(p => ({p, d: hav(tg.lon, tg.lat, p.lon, p.lat)})).sort((x, y) => x.d - y.d).slice(0, 6).map(x => { const [px, py] = pr.p(x.p.lon, x.p.lat); return {x: px, y: py, name: x.p.name || '—'}; })),
            radius: a.radius, valueAt: a.valueAt || ((lon, lat) => ({v: undefined, name: nameAt(spec, lon, lat, P)}))});
        return {h: out.h, svg: `<g class="cx-map" data-cx-kind="${kind}"${a.attrs || ''}>${out.svg}</g>`, geo: {...F.geo, mapY: out.mapY}, legend: [], desc: a.desc || ''};
    }
    /** une carte vide (pas de données) : le fond, et ce qu'il faut ajouter */
    function empty(kind, spec, W, fs, msg, box = null) {
        const b = box || boxFor(spec, []).box, F = frameFor(spec, W, b); if (F.wait) return F.wait;
        return {h: F.h, svg: `<g class="cx-map cx-empty" data-cx-kind="${kind}" data-cx-empty="1">${F.open}${F.close}${credit(F)}${emptyMsg(F.w, F.h, fs, msg)}</g>`, geo: F.geo, legend: [], desc: i18n(msg)};
    }

    /* ═════════════════════════ 🔎 Où chercher cet ancêtre ? ═════════════════════════ */
    /** les communes (points des contours de l'app) dans la boîte, sinon les lieux de la famille */
    function candidates(spec, box) {
        const com = GC.loaded('fr-communes'), out = [];
        if (com && KIT.inFrance(box)) com.zones.forEach(z => { if (z.outre || z.old) return; const [lon, lat] = z.label || []; if (lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3]) out.push({lon, lat, name: z.name, insee: z.id, dep: z.parent}); });
        if (!out.length) (Array.isArray(spec.famPl) ? spec.famPl : []).forEach(p => { const lat = num(p[0]), lon = num(p[1]); if (okLL(lat, lon) && lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3]) out.push({lon, lat, name: str(p[2], 80), insee: ''}); });
        return out;
    }
    const seekBox = (spec, K0, laws = {b2m: distLaw(spec.dist?.b2m)}) => boxFor(spec, K0, .1, Math.max(25, Math.min(120, (laws.b2m.median || 10) * 4)));
    const KNOWN = {marr: 'mariage', child: 'naissance d’un enfant', resi: 'résidence', deat: 'décès', spouse: 'naissance du conjoint'};
    function seekmap(spec, W, fs) {
        const o = spec.o || {}, K0 = ptsOf(spec, 'known').filter(k => KNOWN[k.kind]);
        if (!K0.length) return empty('seekmap', spec, W, fs, 'Choisis une personne (« Depuis l’app ») : il faut au moins un lieu connu de sa vie (mariage, enfants, résidence).');
        const laws = {b2m: distLaw(spec.dist?.b2m), spouse: distLaw(spec.dist?.spouse)}, {box, z} = seekBox(spec, K0, laws), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        const score = seekScorer(K0, laws), clipD = clipOf(F, z), Gd = gridFor(spec, F, clipD), N = Gd.LON.length, S = new Float32Array(N).fill(NaN);
        let mx = -Infinity; for (let k = 0; k < N; k++) if (Gd.M[k]) { S[k] = score(Gd.LON[k], Gd.LAT[k]); if (S[k] > mx) mx = S[k]; }
        const V = S.map(s => Math.exp(s - mx)), st = stops(o);
        const cand = candidates(spec, box).filter(c => !z || GC.inZone(z, c.lon, c.lat)), pr = softmax(cand.map(c => score(c.lon, c.lat))), ranked = cand.map((c, i) => ({...c, p: pr[i] * 100})).sort((a, b) => b.p - a.p);
        let svg = `<g data-c2-total="${K0.length}" data-cx-cand="${cand.length}" data-cx-law="${laws.b2m.empirical ? 'base' : 'defaut'}"></g>${clipD ? `<defs><clipPath id="${F.uid}Z"><path d="${clipD}" clip-rule="evenodd"/></clipPath></defs>` : ''}${F.open}`;
        svg += `<g class="cx-raster"${clipD ? ` clip-path="url(#${F.uid}Z)"` : ''}>${raster(Gd, V, v => (Number.isFinite(v) && v > .004 ? [...CO.ramp(st, Math.sqrt(v)), .82] : null))}</g>`;
        if (o.showCom !== false) { let d = ''; ranked.slice(0, 300).forEach(c => { const [x, y] = F.pr.p(c.lon, c.lat); if (Number.isFinite(x)) d += `M${r1(x - 1)} ${r1(y)}h2`; }); if (d) svg += `<path d="${d}" stroke="#1b1b4b" stroke-width="1.2" stroke-opacity=".5"/>`; }
        K0.forEach(k => { const [x, y] = F.pr.p(k.lon, k.lat); if (Number.isFinite(x)) svg += `<g class="cx-known">${T(x, y, k.kind === 'marr' ? '💍' : k.kind === 'child' ? '👶' : k.kind === 'spouse' ? '♥' : k.kind === 'deat' ? '✝' : '🏠', {anchor: 'middle', size: clamp(fs * 1.05, 10, 16), fill: '#ffffff', halo: 'rgba(0,0,0,.75)'})}<title>${esc(`${i18n(KNOWN[k.kind])}${k.y !== null ? ' ' + k.y : ''} : ${k.name}`)}</title></g>`; });
        if (spec.person?.birth && okLL(num(spec.person.birth.lat), num(spec.person.birth.lon))) { const [x, y] = F.pr.p(num(spec.person.birth.lon), num(spec.person.birth.lat)); if (Number.isFinite(x)) svg += T(x, y, '✓', {anchor: 'middle', size: fs * 1.2, weight: 800, fill: '#2b8a3e', halo: '#ffffff'}); }
        svg += F.close + credit(F);
        const items = ranked.slice(0, NN(o)).map(c => { const [x, y] = F.pr.p(c.lon, c.lat); return {x, y, v: c.p, lon: c.lon, lat: c.lat, name: c.name, insee: c.insee}; });
        const who = str(spec.person?.name, 80) || i18n('cette personne'), top3 = ranked.slice(0, 3).reduce((s, c) => s + c.p, 0);
        const phrase = ranked.length ? i18n('Estimation : {p} de chances (d’après le modèle) pour {name} ; {p3} pour les 3 premières communes. Ce n’est qu’une piste à vérifier dans les registres.', {p: fmtPct(ranked[0].p), name: ranked[0].name, p3: fmtPct(top3)}) : '';
        const lawTxt = laws.b2m.empirical ? i18n('distances de ta base ({n})', {n: fmt(laws.b2m.n + laws.spouse.n)}) : i18n('noyau par défaut (base trop petite : moins de 30 distances)');
        const P = K0.map(k => ({lon: k.lon, lat: k.lat, name: k.name}));
        const out = finish('seekmap', spec, fs, {F, svg, items, fmtV: fmtPct, rankTitle: i18n('Les {n} communes les plus probables', {n: String(NN(o))}), phrase, near0: P,
            scale: scaleOf(F.uid, st, [[0, i18n('peu probable')], [1, i18n('le plus probable')]], fs),
            title: i18n('Où chercher la naissance de {name} ?', {name: who}), sub: i18n('Une estimation, pas une preuve : {n} lieux connus de sa vie, {law}.', {n: fmt(K0.length), law: lawTxt}),
            info: (lon, lat) => { const c = cand.length ? cand.map((x, i) => ({x, p: pr[i], d: hav(lon, lat, x.lon, x.lat)})).sort((a, b) => a.d - b.d)[0] : null; return {title: c ? c.x.name : nameAt(spec, lon, lat, P), lines: c ? [i18n('Estimation : {p}', {p: fmtPct(c.p * 100)})] : []}; },
            valueAt: (lon, lat) => { const c = cand.length ? cand.map((x, i) => ({x, p: pr[i], d: hav(lon, lat, x.lon, x.lat)})).sort((a, b) => a.d - b.d)[0] : null; return c ? {v: c.p * 100, name: c.x.name} : {v: undefined, name: ''}; },
            attrs: ` data-cx-first="${esc(ranked[0]?.insee || ranked[0]?.name || '')}"`, desc: i18n('Où chercher : {name}, estimation sur {n} communes.', {name: who, n: fmt(cand.length)})});
        out.cxList = ranked.slice(0, 10).map(c => ({name: c.name, p: c.p, insee: c.insee}));
        return out;
    }

    /* ═════════════════════════ 🎯 Centre de gravité ═════════════════════════ */
    const periodOf = o => [10, 25, 50, 100].includes(num(o.period)) ? num(o.period) : 100;
    const pword = (a, step) => step >= 100 ? P2.H.siecle(a) : `${a}–${a + step - 1}`;
    function gravitymap(spec, W, fs) {
        const o = spec.o || {}, P = ptsOf(spec).filter(p => p.y !== null), step = periodOf(o), minN = Math.round(clamp(num(o.minN) || 3, 1, 100));
        if (!P.length) return empty('gravitymap', spec, W, fs, 'Prends les événements datés de ta famille (« Depuis l’app ») : il faut des lieux et des années.');
        const by = new Map(); P.forEach(p => { const a = Math.floor(p.y / step) * step; if (!by.has(a)) by.set(a, []); by.get(a).push(p); });
        const per = [...by.entries()].filter(([, L]) => L.length >= minN).sort((x, y) => x[0] - y[0]).map(([a, L]) => ({a, L, b: bary(L)}));
        const {box, z} = boxFor(spec, P), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        const st = stops(o), col = i => rgb(CO.ramp(st, per.length > 1 ? .15 + .85 * i / (per.length - 1) : .7));
        let svg = `<g data-c2-total="${P.length}" data-cx-periods="${per.length}"></g>${F.open}`;
        if (o.showPts !== false) svg += dots(F, P, color(o.ptColor, '#9aa3b5'));
        const XY = per.map(x => F.pr.p(x.b.lon, x.b.lat));
        if (o.ellipse !== false) per.forEach((x, i) => { if (x.L.length >= 3) svg += `<path class="cx-ell" d="${ellipsePath(F.pr, x.b)}" fill="${col(i)}" fill-opacity=".10" stroke="${col(i)}" stroke-width="1.2" stroke-dasharray="5 3"/>`; });
        svg += `<defs><marker id="${F.uid}A" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#111111"/></marker></defs>`;
        for (let i = 1; i < XY.length; i++) svg += `<line class="cx-step" x1="${r1(XY[i - 1][0])}" y1="${r1(XY[i - 1][1])}" x2="${r1(XY[i][0])}" y2="${r1(XY[i][1])}" stroke="#ffffff" stroke-width="4"/><line x1="${r1(XY[i - 1][0])}" y1="${r1(XY[i - 1][1])}" x2="${r1(XY[i][0])}" y2="${r1(XY[i][1])}" stroke="#111111" stroke-width="2" marker-end="url(#${F.uid}A)"/>`;
        per.forEach((x, i) => { const [cx, cy] = XY[i]; svg += `<g class="cx-bary" data-cx-bary="${r2(x.b.lon * 1e3) / 1e3},${r2(x.b.lat * 1e3) / 1e3}"><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(clamp(fs * .45, 4, 8))}" fill="${col(i)}" stroke="#000000" stroke-width="1.4"/>${T(cx + 8, cy - 8, pword(x.a, step), {size: clamp(fs * .8, 9, 13), weight: 700, fill: '#111111', halo: 'rgba(255,255,255,.9)'})}<title>${esc(`${pword(x.a, step)} : ${pl(x.L.length, 'événement')}`)}</title></g>`; });
        svg += F.close + credit(F);
        if (!per.length) svg += emptyMsg(F.w, F.h, fs, 'Pas assez d’événements par période : choisis une période plus longue.');
        const items = per.map((x, i) => ({x: XY[i][0], y: XY[i][1], v: x.L.length, lon: x.b.lon, lat: x.b.lat, name: `${pword(x.a, step)} · ${nameAt(spec, x.b.lon, x.b.lat, P)}`})).sort((a, b) => b.v - a.v).slice(0, NN(o));
        const f = per[0], l = per[per.length - 1], km = f && l && f !== l ? hav(f.b.lon, f.b.lat, l.b.lon, l.b.lat) : 0;
        const phrase = per.length > 1 ? i18n('Le centre de la famille s’est déplacé de {km} entre {a} et {b}, vers {dir}.', {km: KIT.fmtKm(km), a: pword(f.a, step), b: pword(l.a, step), dir: towards(f.b, l.b)}) : '';
        return finish('gravitymap', spec, fs, {F, svg, items, fmtV: v => pl(v, 'événement'), rankTitle: i18n('Les {n} périodes les plus fournies', {n: String(NN(o))}), phrase, near0: P,
            title: i18n('Le centre de gravité de la famille'), sub: i18n('Le barycentre des événements, période par période ({n} événements datés).', {n: fmt(P.length)}), attrs: ` data-cx-km="${r1(km)}"`, desc: i18n('Centre de gravité : {n} périodes.', {n: String(per.length)})});
    }

    /* ═════════════════════════ 🫧 Bassin de vie d'une lignée ═════════════════════════ */
    function basinmap(spec, W, fs) {
        const o = spec.o || {}, P = ptsOf(spec).filter(p => Number.isFinite(num(p.gen)) && num(p.gen) >= 1), pct = clamp(num(o.pct) || 80, 50, 95) / 100, gmax = Math.round(clamp(num(o.gmax) || 8, 2, 20));
        if (!P.length) return empty('basinmap', spec, W, fs, 'Prends les événements d’une lignée (« Depuis l’app » : mes ancêtres, côté père ou côté mère).');
        const gens = [...new Set(P.map(p => Math.round(num(p.gen))))].filter(g => g <= gmax).sort((a, b) => a - b);
        const {box, z} = boxFor(spec, P), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        const h = num(o.bw) > 0 ? clamp(num(o.bw), .5, 100) : silverman(group(P)), clipD = clipOf(F, z), Gd = gridFor(spec, F, clipD, 4), st = stops(o), hull = o.method === 'hull';
        const cellKm2 = k => { const g = Gd.g / kpxAt(F.pr, Gd.LON[k], Gd.LAT[k]); return g * g; };
        let fills = '', lines = ''; const res = [];
        gens.forEach((g, gi) => {
            const L = group(P.filter(p => Math.round(num(p.gen)) === g)); if (L.reduce((s, p) => s + p.w, 0) < 3) return;
            const c = CO.ramp(st, gens.length > 1 ? .1 + .85 * gi / (gens.length - 1) : .6), H = hdr(L, pct, h);
            if (hull) { const keep = H.dens.filter(d => d.f >= H.t - 1e-12).length, best = L.map(p => ({p, f: densAt(L, p.lon, p.lat, h)})).sort((a, b) => b.f - a.f).slice(0, keep).map(x => F.pr.p(x.p.lon, x.p.lat)), hu = P2.H.hull(best);
                lines += `<path class="cx-basin" data-cx-gen="${g}" d="${P2.H.poly(hu)}" fill="${rgb(c)}" fill-opacity=".22" stroke="${rgb(c)}" stroke-width="2"/>`;
                let a = 0; for (let i = 0; i < hu.length; i++) { const p = hu[i], q = hu[(i + 1) % hu.length]; a += p[0] * q[1] - q[0] * p[1]; } const k0 = kpxAt(F.pr, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2); res.push({g, c, area: Math.abs(a) / 2 / (k0 * k0), b: bary(L), n: L.reduce((s, p) => s + p.w, 0)}); return; }
            const D = kde(Gd, L, h); let area = 0; const V = new Float32Array(D.length).fill(NaN); for (let k = 0; k < D.length; k++) if (Gd.M[k] && D[k] >= H.t) { V[k] = 1; area += cellKm2(k); }
            fills += `<g class="cx-basin" data-cx-gen="${g}">${raster(Gd, V, v => (v === 1 ? [...c, .26] : null))}</g>`;
            lines += `<path d="${iso(Gd, D, H.t)}" fill="none" stroke="${rgb(c)}" stroke-width="2"/>`;
            res.push({g, c, area, b: bary(L), n: L.reduce((s, p) => s + p.w, 0)});
        });
        let svg = `<g data-c2-total="${P.length}" data-cx-gens="${res.length}" data-cx-h="${r2(h)}"></g>${clipD ? `<defs><clipPath id="${F.uid}Z"><path d="${clipD}" clip-rule="evenodd"/></clipPath></defs>` : ''}${F.open}<g${clipD ? ` clip-path="url(#${F.uid}Z)"` : ''}>${fills}</g>${lines}`;
        if (o.showPts !== false) svg += dots(F, P, color(o.ptColor, '#1b1b4b'));
        svg += F.close + credit(F);
        // la légende des générations (sous la carte)
        const lh = clamp(fs * 1.25, 14, 20), per = Math.max(1, Math.floor(F.w / 150)), rowsL = Math.ceil(res.length / per); let leg = '';
        res.forEach((r, i) => { const x = (i % per) * (F.w / per), y = F.h + 6 + Math.floor(i / per) * lh; leg += `<g class="cx-leg"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(lh * .8)}" height="${r1(lh * .8)}" fill="${rgb(r.c)}" fill-opacity=".6" stroke="#000000" stroke-width="1"/>${T(x + lh, y + lh * .4, i18n('Génération {g}', {g: String(r.g)}), {size: clamp(fs * .78, 9, 12)})}</g>`; });
        const items = res.map(r => { const [x, y] = F.pr.p(r.b.lon, r.b.lat); return {x, y, v: r.area, lon: r.b.lon, lat: r.b.lat, name: i18n('Génération {g}', {g: String(r.g)})}; }).sort((a, b) => b.v - a.v).slice(0, NN(o));
        const fK = v => `${fmt(Math.round(v))} km²`, f = res[0], l = res[res.length - 1];
        const phrase = !f ? '' : l && l !== f ? i18n('{pct} % des événements de la génération {g} tiennent dans {a} ; à la génération {g2} : {a2}.', {pct: fmt(Math.round(pct * 100)), g: String(f.g), a: fK(f.area), g2: String(l.g), a2: fK(l.area)}) : i18n('{pct} % des événements de la génération {g} tiennent dans {a}.', {pct: fmt(Math.round(pct * 100)), g: String(f.g), a: fK(f.area)});
        return finish('basinmap', spec, fs, {F, svg, extra: leg, extraH: rowsL * lh + 10, items, fmtV: fK, rankTitle: i18n('Les {n} bassins les plus grands', {n: String(NN(o))}), phrase, near0: P,
            title: i18n('Le bassin de vie de la lignée'), sub: i18n('Par génération, la plus petite zone qui tient {pct} % des événements ({how}).', {pct: fmt(Math.round(pct * 100)), how: hull ? i18n('enveloppe des points les plus serrés') : i18n('contour de densité, noyau de {h}', {h: KIT.fmtKm(h)})}),
            attrs: ` data-cx-pct="${Math.round(pct * 100)}"`, desc: i18n('Bassin de vie : {n} générations.', {n: String(res.length)})});
    }

    /* ═════════════════════════ ⏱ Carte déformée par le temps de trajet ═════════════════════════ */
    const TRAIN = {state: null, rows: []};
    async function trainState() {
        if (TRAIN.state) return TRAIN;
        try { const d = LD.geoLists().find(x => x.id === 'hist_gares'); const E = KIT.E(); if (!d || !E) { TRAIN.state = 'none'; return TRAIN; }
            const st = await (E.installState ? E.installState(d) : {ok: true}); if (!st.ok) { TRAIN.state = 'none'; return TRAIN; }
            const r = await LD.loadSource({kind: 'list', id: 'hist_gares'}); TRAIN.rows = r.rows.map(x => ({lon: x.lon, lat: x.lat, name: x.name, from: x.from === '' ? null : num(x.from), to: x.to === '' ? null : num(x.to)})).filter(x => x.from !== null);
            TRAIN.state = TRAIN.rows.length ? 'ok' : 'none'; } catch (_) { TRAIN.state = 'none'; }
        return TRAIN;
    }
    const stationsOf = spec => { const own = ptsOf(spec, 'stations').map(s => ({lon: s.lon, lat: s.lat, name: s.name, from: yearOf(s.from), to: yearOf(s.to)})).filter(s => s.from !== null); return own.length ? own : TRAIN.state === 'ok' ? TRAIN.rows : []; };
    const fmtH = h => (!Number.isFinite(h) ? '—' : h < 1 ? `${Math.round(h * 60)} min` : h < 24 ? `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}` : i18n('{d} j {h} h', {d: String(Math.floor(h / 10)), h: String(Math.round(h % 10))}));
    const MODES = [['', 'À pied'], ['horse', 'À cheval'], ['coach', 'En diligence']];
    function carto(spec, F, fs, Y, centre, P, stations, mode) {
        const T0 = P.map(p => ({...p, ...travel(centre, p, Y, mode, stations)})), [cx, cy] = F.pr.p(centre.lon, centre.lat), kpx = kpxAt(F.pr, centre.lon, centre.lat);
        let svg = '', moved = 0;
        // les cercles des heures (même temps = même distance au centre)
        [1, 2, 4, 8, 16, 32].forEach(hh => { const r = hh * VREF / ROAD * kpx; if (r > Math.max(F.w, F.h) * 1.2) return; svg += `<circle class="cx-ring" cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="none" stroke="#1b1b4b" stroke-width=".8" stroke-dasharray="4 4" stroke-opacity=".7"/>${T(cx + r * .707 + 2, cy - r * .707 - 2, fmtH(hh), {size: clamp(fs * .7, 8, 11), fill: '#1b1b4b', halo: 'rgba(255,255,255,.85)'})}`; });
        T0.forEach(p => { const [x, y] = F.pr.p(p.lon, p.lat); if (!Number.isFinite(x)) return; const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1, r = p.h * VREF / ROAD * kpx, nx = cx + dx / d * r, ny = cy + dy / d * r; p.x = nx; p.y = ny; if (Math.abs(r - d) > 2) moved++;
            svg += `<line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(nx)}" y2="${r1(ny)}" stroke="#555555" stroke-width=".8" stroke-opacity=".6"/><circle cx="${r1(x)}" cy="${r1(y)}" r="1.6" fill="#888888"/><circle class="cx-tt" data-cx-how="${p.how}" cx="${r1(nx)}" cy="${r1(ny)}" r="${r2(clamp(fs * .38, 3, 6))}" fill="${p.how === 'train' ? '#d9480f' : '#1864ab'}" stroke="#ffffff" stroke-width="1"><title>${esc(`${p.name} : ${fmtH(p.h)}${p.how === 'train' ? ' (' + i18n('train') + ')' : ''}`)}</title></circle>`; });
        svg += `${T(cx, cy, '★', {anchor: 'middle', size: clamp(fs * 1.3, 12, 20), fill: '#ffd43b', halo: 'rgba(0,0,0,.85)'})}${T(8, 14, String(Y), {size: clamp(fs * 1.3, 12, 22), weight: 800, fill: '#111111', halo: 'rgba(255,255,255,.9)'})}`;
        return {svg, T0, moved};
    }
    function timecarto(spec, W, fs) {
        const o = spec.o || {}, P = ptsOf(spec).slice(0, 400);
        if (!P.length) return empty('timecarto', spec, W, fs, 'Prends les lieux de la famille (« Depuis l’app ») : il faut des lieux avec une position.');
        const centre = P.find(p => p.name && p.name === str(o.centre, 120)) || [...P].sort((a, b) => num(b.n) - num(a.n))[0], mode = ['horse', 'coach'].includes(o.mode) ? o.mode : '', stations = o.train === false ? [] : stationsOf(spec);
        const yA = Math.round(clamp(num(o.yearA) || 1830, 1500, 2000)), yB = Math.round(clamp(num(o.yearB) || 1900, 1500, 2000)), cmp = o.compare !== false;
        const {box} = boxFor(spec, P, .12), side = cmp && W >= 560, pw = side ? (W - fs) / 2 : W;
        const FB = frameFor(spec, pw, box); if (FB.wait) return FB.wait;
        const B = carto(spec, FB, fs, yB, centre, P, stations, mode);
        let svg = `<g data-c2-total="${P.length}" data-cx-train="${stations.length ? 'ok' : 'none'}" data-cx-moved="${B.moved}"></g>`, F = FB, extraH = 0, extra = '';
        if (cmp) {
            const FA = frameFor(spec, pw, box); if (FA.wait) return FA.wait; const A0 = carto(spec, FA, fs, yA, centre, P, stations, mode);
            const panelA = `<g class="cx-panel" data-cx-year="${yA}">${FA.open}${A0.svg}${FA.close}${credit(FA)}</g>`;
            if (side) { // avant à gauche (petit dessin à part), après à droite (la carte habillée) : décalée
                const ox = pw + fs, G0 = FB.pr, pr = {...G0, p: (lon, lat) => { const [x, y] = G0.p(lon, lat); return [x + ox, y]; }, inv: (x, y) => G0.inv(x - ox, y)};
                F = {...FB, w: W, pr, geo: {...FB.geo, w: W, pr}};
                B.T0.forEach(p => { p.x += ox; });
                svg += panelA + `<g class="cx-panel" data-cx-year="${yB}" transform="translate(${r1(ox)} 0)">${FB.open}${B.svg}${FB.close}${credit(FB)}</g>`;
            } else { svg += `<g class="cx-panel" data-cx-year="${yB}">${FB.open}${B.svg}${FB.close}${credit(FB)}</g>`; extra = `<g transform="translate(0 ${r1(FB.h + fs)})">${panelA}</g>`; extraH = FA.h + fs; }
        } else svg += `<g class="cx-panel" data-cx-year="${yB}">${FB.open}${B.svg}${FB.close}${credit(FB)}</g>`;
        const items = B.T0.filter(p => p !== centre && Number.isFinite(p.x)).sort((a, b) => b.h - a.h).slice(0, NN(o)).map(p => ({x: p.x, y: p.y, v: p.h, lon: p.lon, lat: p.lat, name: p.name}));
        const far = B.T0.filter(p => p !== centre).sort((a, b) => b.h - a.h)[0], farA = far && cmp ? travel(centre, far, yA, mode, stations).h : NaN;
        const noTrain = !stations.length ? i18n('Les gares datées ne sont pas installées (🧰 Données → « Gares et ouverture du train ») : les routes seulement.') : '';
        const phrase = far ? (cmp ? i18n('En {a}, il fallait {ta} pour aller de {c} à {p} ; en {b}, {tb}.', {a: String(yA), b: String(yB), ta: fmtH(farA), tb: fmtH(far.h), c: centre.name, p: far.name}) : i18n('En {b}, il fallait {tb} pour aller de {c} à {p}.', {b: String(yB), tb: fmtH(far.h), c: centre.name, p: far.name})) + (noTrain ? ' ' + noTrain : '') : '';
        // les clics : la carte de droite (sans décalage)
        const out = finish('timecarto', spec, fs, {F, svg, extra, extraH, items, fmtV: fmtH, rankTitle: i18n('Les {n} lieux les plus longs à rejoindre', {n: String(NN(o))}), phrase, near0: P,
            title: i18n('La carte du temps de trajet depuis {c}', {c: centre.name}), sub: i18n('Chaque lieu est placé selon le temps qu’il fallait ({mode}{train}) ; les cercles : les heures.', {mode: i18n((MODES.find(m => m[0] === mode) || MODES[0])[1]).toLowerCase(), train: stations.length ? ', ' + i18n('puis le train quand il passe') : ''}),
            moreSrc: stations.length && !ptsOf(spec, 'stations').length ? [{label: i18n('Gares : Wikidata (CC0) ; R. Jeansoulin, Un siècle de gares (ODbL)'), url: ''}] : [], attrs: ` data-cx-ya="${yA}" data-cx-yb="${yB}"`,
            infoLine: (lon, lat) => { const t = travel(centre, {lon, lat}, yB, mode, stations); return i18n('{t} depuis {c} en {y}', {t: fmtH(t.h), c: centre.name, y: String(yB)}); }, desc: i18n('Temps de trajet depuis {c}.', {c: centre.name})});
        HB.register(FB.uid, {pr: FB.pr, w: FB.w, h: FB.h, info: (lon, lat) => ({title: nameAt(spec, lon, lat, P), lines: [i18n('{t} depuis {c} en {y}', {t: fmtH(travel(centre, {lon, lat}, yB, mode, stations).h), c: centre.name, y: String(yB)})]})});
        return out;
    }

    /* ═════════════════════════ ⚖️ Côté père contre côté mère ═════════════════════════ */
    function sidesdiff(spec, W, fs) {
        const o = spec.o || {}, P = ptsOf(spec).filter(p => ['p', 'm', 'b'].includes(p.side)), Pp = group(P.filter(p => p.side !== 'm')), Pm = group(P.filter(p => p.side !== 'p'));
        if (!Pp.length || !Pm.length) return empty('sidesdiff', spec, W, fs, 'Prends les événements de tes ancêtres (« Depuis l’app ») : il faut des lieux du côté père et du côté mère.');
        const {box, z} = boxFor(spec, P), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        const h = num(o.bw) > 0 ? clamp(num(o.bw), .5, 100) : silverman([...Pp, ...Pm]), clipD = clipOf(F, z), Gd = gridFor(spec, F, clipD), Dp = kde(Gd, Pp, h), Dm = kde(Gd, Pm, h);
        let sp = 0, sm = 0; for (let k = 0; k < Dp.length; k++) { sp += Dp[k]; sm += Dm[k]; } sp = sp || 1; sm = sm || 1;
        let mx = 0; for (let k = 0; k < Dp.length; k++) mx = Math.max(mx, Dp[k] / sp + Dm[k] / sm);
        const V = new Float32Array(Dp.length).fill(NaN), st = divStops(o); for (let k = 0; k < V.length; k++) { const a = Dp[k] / sp, b = Dm[k] / sm; if (a + b >= mx * .03) V[k] = (a - b) / (a + b); }
        let svg = `<g data-c2-total="${P.length}" data-cx-np="${Pp.length}" data-cx-nm="${Pm.length}"></g>${clipD ? `<defs><clipPath id="${F.uid}Z"><path d="${clipD}" clip-rule="evenodd"/></clipPath></defs>` : ''}${F.open}`;
        svg += `<g class="cx-raster"${clipD ? ` clip-path="url(#${F.uid}Z)"` : ''}>${raster(Gd, V, v => (Number.isFinite(v) ? [...CO.ramp(st, (1 - v) / 2), .85] : null))}</g>`;
        if (o.showPts !== false) svg += dots(F, P, color(o.ptColor, '#ffffff'));
        svg += F.close + credit(F);
        const at = (lon, lat) => { const a = densAt(Pp, lon, lat, h) / sp, b = densAt(Pm, lon, lat, h) / sm; return a + b > 0 ? (a - b) / (a + b) : 0; };
        const U = group(P), items = U.map(p => { const v = at(p.lon, p.lat); const [x, y] = F.pr.p(p.lon, p.lat); return {x, y, v: Math.round(v * 100), s: Math.abs(v) * Math.sqrt(p.w), lon: p.lon, lat: p.lat, name: p.name || nameAt(spec, p.lon, p.lat, P)}; }).sort((a, b) => b.s - a.s).slice(0, NN(o));
        const fV = v => (v >= 0 ? i18n('{p} % plus côté père', {p: fmt(Math.abs(v))}) : i18n('{p} % plus côté mère', {p: fmt(Math.abs(v))}));
        const bp = [...items].sort((a, b) => b.v - a.v)[0], bm = [...items].sort((a, b) => a.v - b.v)[0];
        const phrase = i18n('Côté père : {np} lieux ; côté mère : {nm} lieux.', {np: fmt(Pp.length), nm: fmt(Pm.length)}) + (bp && bp.v > 0 ? ' ' + (bm && bm.v < 0 ? i18n('Le côté père est surtout plus présent autour de {a}, le côté mère autour de {b}.', {a: bp.name, b: bm.name}) : i18n('Le côté père est surtout plus présent autour de {a}.', {a: bp.name})) : '');
        return finish('sidesdiff', spec, fs, {F, svg, items, fmtV: fV, rankTitle: i18n('Les {n} lieux les plus d’un côté', {n: String(NN(o))}), phrase, near0: P,
            scale: scaleOf(F.uid, st, [[0, i18n('côté père')], [.5, i18n('autant')], [1, i18n('côté mère')]], fs), valueAt: (lon, lat) => ({v: Math.round(at(lon, lat) * 100), name: nameAt(spec, lon, lat, P)}),
            title: i18n('Côté père, côté mère : où chacun est plus présent'), sub: i18n('La différence des deux densités (chacune ramenée à 100 %), noyau de {h}.', {h: KIT.fmtKm(h)}), desc: i18n('Côté père contre côté mère : {n} lieux.', {n: fmt(U.length)})});
    }

    /* ═════════════════════════ ⚑ Zones qui sortent de l'ordinaire ═════════════════════════ */
    const MEASURES = [['infant', 'Décès avant 1 an (part des âges au décès connus)', '%'], ['marriage', 'Âge au mariage', 'ans'], ['family', 'Enfants par couple', ''], ['sign', 'Savait signer (part)', '%']];
    function outliermap(spec, W, fs) {
        const o = spec.o || {}, P = ptsOf(spec).filter(p => Number.isFinite(num(p.v)) && String(p.v ?? '').trim() !== ''), m = MEASURES.find(x => x[0] === (spec.measure || o.measure)) || MEASURES[1], minN = Math.round(clamp(num(o.minN) || 10, 2, 200)), radius = clamp(num(o.radius) || 25, 1, 300);
        if (!P.length) return empty('outliermap', spec, W, fs, 'Prends une mesure (« Depuis l’app ») : âges au mariage, enfants par couple, âges au décès ou signatures.');
        const by = new Map(); P.forEach(p => { const k = p.name || `${r2(p.lat)},${r2(p.lon)}`, v = num(p.v), e = by.get(k) || {name: p.name, lon: 0, lat: 0, n: 0, sum: 0, sum2: 0}; e.lon += p.lon; e.lat += p.lat; e.n++; e.sum += v; e.sum2 += v * v; by.set(k, e); });
        const Z = [...by.values()].map(e => ({...e, lon: e.lon / e.n, lat: e.lat / e.n, mean: e.sum / e.n})), zs = o.method === 'z' ? localZ(Z, minN) : getisOrd(Z, radius, minN);
        const {box, z} = boxFor(spec, Z), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        const thr = 1.96, CL = {hi: color(o.cHi, '#d9480f'), lo: color(o.cLo, '#1864ab'), mid: '#bfbfbf'}, pct = m[2] === '%', fv = v => (pct ? fmtPct(v * 100) : `${fmt(Math.round(v * 10) / 10)}${m[2] ? ' ' + i18n(m[2]) : ''}`);
        let svg = `<g data-c2-total="${P.length}" data-cx-zones="${Z.length}"></g>${F.open}`, nHi = 0, nLo = 0, nFew = 0;
        Z.forEach((e, i) => { const [x, y] = F.pr.p(e.lon, e.lat); if (!Number.isFinite(x)) return; const r = clamp(Math.sqrt(e.n) * clamp(F.w / 260, 1.2, 3), 3, 26), zz = zs[i], few = !Number.isFinite(zz), cls = few ? 'few' : zz >= thr ? 'hi' : zz <= -thr ? 'lo' : 'mid';
            if (few) nFew++; else if (cls === 'hi') nHi++; else if (cls === 'lo') nLo++;
            svg += `<g class="cx-zone" data-cx-z="${few ? '' : r2(zz)}" data-cx-cls="${cls}"><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${few ? 'none' : CL[cls]}" fill-opacity="${few ? 0 : .78}" stroke="${few ? '#777777' : '#000000'}" stroke-width="${few ? 1 : 1.3}"${few ? ' stroke-dasharray="3 2"' : ''}/><title>${esc(`${e.name} : ${few ? i18n('pas assez de données ({n} / {min})', {n: String(e.n), min: String(minN)}) : `${fv(e.mean)} (${pl(e.n, 'événement')}) · z = ${fmt(Math.round(zz * 100) / 100)}`}`)}</title></g>`; });
        svg += F.close + credit(F);
        const ok = Z.length - nFew; if (!ok) svg += emptyMsg(F.w, F.h, fs, i18n('Pas assez de données : il faut au moins {n} événements par zone.', {n: String(minN)}));
        const lh = clamp(fs * 1.25, 14, 20); let leg = ''; [['hi', 'Plus haut que dans le reste de la famille'], ['lo', 'Plus bas que dans le reste de la famille'], ['mid', 'Dans la moyenne'], ['few', 'Pas assez de données']].forEach(([k, l], i) => { const y = F.h + 6 + i * lh; leg += `<g class="cx-leg">${k === 'few' ? `<circle cx="${r1(lh * .4)}" cy="${r1(y + lh * .4)}" r="${r1(lh * .35)}" fill="none" stroke="#777777" stroke-dasharray="3 2"/>` : `<circle cx="${r1(lh * .4)}" cy="${r1(y + lh * .4)}" r="${r1(lh * .35)}" fill="${CL[k]}" stroke="#000000"/>`}${T(lh, y + lh * .4, i18n(l), {size: clamp(fs * .78, 9, 12)})}</g>`; });
        const items = Z.map((e, i) => ({e, z: zs[i]})).filter(x => Number.isFinite(x.z) && Math.abs(x.z) >= thr).sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, NN(o)).map(({e, z: zz}) => { const [x, y] = F.pr.p(e.lon, e.lat); return {x, y, v: zz, lon: e.lon, lat: e.lat, name: `${e.name} (${fv(e.mean)})`}; });
        const phrase = ok ? i18n('{k} zones à part (plus haut : {hi} ; plus bas : {lo}, au seuil de 95 %) sur {n} zones avec assez de données ; {f} sans assez de données.', {k: String(nHi + nLo), hi: String(nHi), lo: String(nLo), n: String(ok), f: String(nFew)}) : '';
        return finish('outliermap', spec, fs, {F, svg, extra: leg, extraH: 4 * lh + 10, items, fmtV: v => `z = ${fmt(Math.round(v * 100) / 100)}`, rankTitle: i18n('Les {n} zones les plus à part', {n: String(NN(o))}), phrase, near0: Z,
            title: i18n('Les zones qui sortent de l’ordinaire : {m}', {m: i18n(m[1]).toLowerCase()}), sub: o.method === 'z' ? i18n('Un z local par zone (au moins {n} événements).', {n: String(minN)}) : i18n('Getis-Ord Gi*, voisins à moins de {r} ; au moins {n} événements par zone.', {r: KIT.fmtKm(radius), n: String(minN)}),
            attrs: ` data-cx-hi="${nHi}" data-cx-lo="${nLo}" data-cx-few="${nFew}"`, desc: i18n('Zones à part : {k} sur {n}.', {k: String(nHi + nLo), n: String(ok)})});
    }

    /* ═════════════════════════ 🔭 Ce que l'on voyait depuis la maison ═════════════════════════ */
    const LMK = [[/clocher|eglise|église|chapelle|abbaye|cathedrale|cathédrale/i, '⛪', 30], [/chateau|château|tour|donjon|fort/i, '🏰', 20], [/moulin/i, '⚙', 8], [/phare/i, '🗼', 30]];
    const lmkOf = name => LMK.find(([re]) => re.test(name)) || [null, '◆', 5];
    const viewBox = o => { const lat = num(o.lat), lon = num(o.lon), r = clamp(num(o.radius) || 12, 2, 40), dy = r / KMD, dx = r / (KMD * Math.cos(lat * RAD)); return [lon - dx, lat - dy, lon + dx, lat + dy]; };
    const demOf = spec => { const d = spec.dem; if (d && Array.isArray(d.z) && d.rows * d.cols === d.z.length && d.rows <= 400 && d.cols <= 400) return d; const o = spec.o || {}; return okLL(num(o.lat), num(o.lon)) ? KIT.RELIEF.grids.get(KIT.reliefKey(viewBox(o))) || null : null; };
    function viewshedmap(spec, W, fs) {
        const o = spec.o || {}, lat = num(o.lat), lon = num(o.lon), R = demOf(spec), eye = clamp(num(o.eye) || 1.7, 0, 200);
        if (!okLL(lat, lon)) return empty('viewshed', spec, W, fs, 'Choisis la maison (« Depuis l’app ») : un lieu de la famille avec une position.');
        const box = viewBox(o);
        if (!R) return empty('viewshed', spec, W, fs, 'Le relief n’est pas installé : il vient avec la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois). Rien n’est cherché sur Internet.', KIT.padBox(box, .02));
        const F = frameFor(spec, W, KIT.padBox(box, .02)); if (F.wait) return F.wait;
        const VS = viewshed(R, lon, lat, eye), Gd = gridFor(spec, F, null, 3), dLat = (R.n - R.s) / Math.max(1, R.rows - 1), dLon = (R.e - R.w) / Math.max(1, R.cols - 1);
        const V = new Float32Array(Gd.LON.length).fill(NaN); let nIn = 0, nVis = 0;
        for (let k = 0; k < V.length; k++) { const la = Gd.LAT[k], lo = Gd.LON[k]; if (!(la >= R.s && la <= R.n && lo >= R.w && lo <= R.e) || hav(lon, lat, lo, la) > (box[3] - box[1]) / 2 * KMD) continue; const r = Math.round((R.n - la) / dLat), c = Math.round((lo - R.w) / dLon); V[k] = VS.vis[r * R.cols + c]; nIn++; if (V[k]) nVis++; }
        const cV = KIT.hexRgb(color(o.cVis, '#ffd43b'));
        let svg = `<g data-c2-total="${nIn}" data-cx-vis="${nIn ? r2(nVis / nIn * 100) : 0}"></g>${F.open}<g class="cx-raster">${raster(Gd, V, v => (v === 1 ? [...cV, .55] : v === 0 ? [20, 24, 40, .45] : null))}</g>`;
        // les sommets du relief (maxima locaux) et les repères des données
        const Zg = {cols: R.cols, rows: R.rows, g: 1, M: new Uint8Array(R.rows * R.cols).fill(1), LON: Float32Array.from({length: R.rows * R.cols}, (_, k) => R.w + (k % R.cols) * dLon), LAT: Float32Array.from({length: R.rows * R.cols}, (_, k) => R.n - Math.floor(k / R.cols) * dLat)};
        const hills = o.hills === false ? [] : peaks(Zg, Float32Array.from(R.z, v => (v === null ? NaN : Number(v))), 6, Math.max(4, R.cols / 8)).map(p => ({lon: p.lon, lat: p.lat, name: i18n('Sommet ({m} m)', {m: fmt(Math.round(p.v))}), ic: '▲', th: 0}));
        const marks = [...ptsOf(spec, 'marks').filter(p => p.lon >= box[0] && p.lon <= box[2] && p.lat >= box[1] && p.lat <= box[3]).map(p => { const L = lmkOf(p.name + ' ' + (p.kind || '')); return {lon: p.lon, lat: p.lat, name: p.name, ic: L[1], th: L[2]}; }), ...hills];
        const seen = marks.map(m => ({...m, vis: sees(R, lon, lat, m.lon, m.lat, m.th, eye), d: hav(lon, lat, m.lon, m.lat)}));
        seen.forEach(m => { const [x, y] = F.pr.p(m.lon, m.lat); if (!Number.isFinite(x)) return; m.x = x; m.y = y; svg += `<g class="cx-mark" data-cx-seen="${m.vis ? 1 : 0}"${m.vis ? '' : ' opacity=".55"'}>${T(x, y, m.ic, {anchor: 'middle', size: clamp(fs * 1.05, 10, 16), fill: m.vis ? '#ffffff' : '#bbbbbb', halo: 'rgba(0,0,0,.8)'})}<title>${esc(`${m.name} · ${KIT.fmtKm(m.d)} · ${m.vis ? i18n('visible') : i18n('caché')}`)}</title></g>`; });
        const [hx, hy] = F.pr.p(lon, lat); svg += `${T(hx, hy, '🏠', {anchor: 'middle', size: clamp(fs * 1.3, 12, 20), halo: 'rgba(255,255,255,.9)'})}` + F.close + credit(F);
        const vis = seen.filter(m => m.vis && Number.isFinite(m.x)).sort((a, b) => b.d - a.d), place = str(o.place, 80) || i18n('la maison');
        const items = vis.slice(0, NN(o)).map(m => ({x: m.x, y: m.y, v: m.d, lon: m.lon, lat: m.lat, name: m.name}));
        const vv = {p: place, pct: fmtPct(nIn ? nVis / nIn * 100 : 0), r: KIT.fmtKm(clamp(num(o.radius) || 12, 2, 40)), k: String(vis.length), n: String(seen.length), name: vis[0]?.name || '', km: vis[0] ? KIT.fmtKm(vis[0].d) : ''};
        const phrase = vis[0] ? i18n('Depuis {p}, on voyait {pct} des alentours (à {r} à la ronde) ; {k} repères visibles sur {n}, le plus loin : {name} à {km}.', vv) : i18n('Depuis {p}, on voyait {pct} des alentours (à {r} à la ronde) ; {k} repères visibles sur {n}.', vv);
        return finish('viewshed', spec, fs, {F, svg, items, fmtV: KIT.fmtKm, rankTitle: i18n('Les {n} repères visibles les plus loin', {n: String(NN(o))}), phrase, near0: seen,
            title: i18n('Ce que l’on voyait depuis {p}', {p: place}), sub: i18n('Le bassin visuel (yeux à {e} m, courbure de la Terre comprise) ; en clair ce qui se voyait.', {e: fmt(eye)}),
            moreSrc: spec.dem ? [{label: i18n('Relief inventé (exemple)'), url: ''}] : [{label: i18n('Altitudes : Copernicus DEM GLO-90 (grille de 30″), © DLR / Airbus, Copernicus.'), url: ''}],
            attrs: ` data-cx-seen="${vis.length}"`, desc: i18n('Ce que l’on voyait : {k} repères sur {n}.', {k: String(vis.length), n: String(seen.length)})});
    }

    /* ═════════════════════════ 🧬 Cousins ADN : où vivait l'ancêtre commun ═════════════════════════ */
    function dnaorigin(spec, W, fs) {
        const o = spec.o || {}, P = ptsOf(spec).filter(p => num(p.cm) > 0);
        if (!P.length) return empty('dnaorigin', spec, W, fs, 'Relie des correspondances ADN à leur fiche (onglet ADN), puis « Depuis l’app » : il faut les lieux des ancêtres communs et les cM.');
        const per = new Map(); P.forEach(p => { const k = str(p.match, 80) || '?'; per.set(k, (per.get(k) || 0) + 1); });
        const pts = P.map(p => ({lon: p.lon, lat: p.lat, w: num(p.cm) / per.get(str(p.match, 80) || '?'), name: p.name}));
        const {box, z} = boxFor(spec, pts), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        const h = num(o.bw) > 0 ? clamp(num(o.bw), .5, 200) : 15, clipD = clipOf(F, z), Gd = gridFor(spec, F, clipD), D = kde(Gd, pts, h); let mx = 0; for (const v of D) mx = Math.max(mx, v);
        const st = stops(o), V = D.map(v => (mx ? v / mx : NaN));
        let svg = `<g data-c2-total="${P.length}" data-cx-matches="${per.size}"></g>${clipD ? `<defs><clipPath id="${F.uid}Z"><path d="${clipD}" clip-rule="evenodd"/></clipPath></defs>` : ''}${F.open}`;
        svg += `<g class="cx-raster"${clipD ? ` clip-path="url(#${F.uid}Z)"` : ''}>${raster(Gd, V, v => (v > .02 ? [...CO.ramp(st, v), .85] : null))}</g>`;
        if (o.showPts !== false) svg += dots(F, P, color(o.ptColor, '#ffffff'), clamp(F.w / 200, 2, 5));
        svg += F.close + credit(F);
        const U = group(pts.map(p => ({...p, w: 1}))), sc = U.map(p => densAt(pts, p.lon, p.lat, h)), tot = sc.reduce((a, b) => a + b, 0) || 1;
        const items = U.map((p, i) => { const [x, y] = F.pr.p(p.lon, p.lat); return {x, y, v: sc[i] / tot * 100, lon: p.lon, lat: p.lat, name: p.name || nameAt(spec, p.lon, p.lat, pts)}; }).sort((a, b) => b.v - a.v).slice(0, NN(o));
        const cm = P.reduce((s, p) => s + num(p.cm) / per.get(str(p.match, 80) || '?'), 0);
        const phrase = items[0] ? i18n('D’après {n} correspondances ({cm} cM partagés en tout), l’ancêtre commun vivait le plus probablement autour de {p} ({pct}).', {n: String(per.size), cm: fmt(Math.round(cm)), p: items[0].name, pct: fmtPct(items[0].v)}) : '';
        return finish('dnaorigin', spec, fs, {F, svg, items, fmtV: fmtPct, rankTitle: i18n('Les {n} lieux les plus probables', {n: String(NN(o))}), phrase, near0: pts,
            scale: scaleOf(F.uid, st, [[0, i18n('peu probable')], [1, i18n('le plus probable')]], fs), title: i18n('Cousins ADN : où vivait l’ancêtre commun'), sub: i18n('Les lieux des ancêtres communs, pondérés par les cM partagés (noyau de {h}) : une estimation.', {h: KIT.fmtKm(h)}),
            desc: i18n('Cousins ADN : {n} correspondances.', {n: String(per.size)})});
    }

    /* ═════════════════════════ 🌱 La famille qui se répand (animation) ═════════════════════════ */
    const decades = P => { const ys = P.map(p => p.y).filter(y => y !== null); if (!ys.length) return []; const a = Math.floor(Math.min(...ys) / 10) * 10, b = Math.floor(Math.max(...ys) / 10) * 10, out = []; for (let d = a; d <= b && out.length < 120; d += 10) out.push(d); return out; };
    const atOf = (spec, D) => { const o = spec.o || {}, y = Number.isFinite(o.__year) ? o.__year : num(o.at); const d = Math.floor(y / 10) * 10; return D.includes(d) ? d : D[D.length - 1]; };
    function spreadanim(spec, W, fs) {
        const o = spec.o || {}, all = ptsOf(spec).filter(p => p.y !== null), D = decades(all);
        if (!all.length) return empty('spreadanim', spec, W, fs, 'Prends les événements datés de ta famille (« Depuis l’app ») : il faut des lieux et des années.');
        const at = atOf(spec, D), cum = o.cumul !== false, P = all.filter(p => (cum ? p.y < at + 10 : p.y >= at && p.y < at + 10));
        const {box, z} = boxFor(spec, all), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        const st = stops(o), h = num(o.bw) > 0 ? clamp(num(o.bw), .5, 100) : silverman(group(all)), clipD = clipOf(F, z);
        let svg = `<g data-c2-total="${P.length}" data-cx-at="${at}" data-cx-frames="${D.length}"></g>${clipD ? `<defs><clipPath id="${F.uid}Z"><path d="${clipD}" clip-rule="evenodd"/></clipPath></defs>` : ''}${F.open}`;
        if (o.style !== 'points') { const Gd = gridFor(spec, F, clipD, 4), Dn = kde(Gd, group(P), h), Dall = cum ? kde(Gd, group(all), h) : Dn; let mx = 0; for (const v of Dall) mx = Math.max(mx, v); svg += `<g class="cx-raster"${clipD ? ` clip-path="url(#${F.uid}Z)"` : ''}>${raster(Gd, Dn, v => (mx && v / mx > .01 ? [...CO.ramp(st, Math.sqrt(v / mx)), .85] : null))}</g>`; }
        if (o.style === 'points' || o.showPts !== false) { const old = cum ? P.filter(p => p.y < at) : []; svg += dots(F, old, '#9aa3b5') + dots(F, P.filter(p => p.y >= at), color(o.ptColor, '#ffd43b'), clamp(F.w / 200, 2, 5)); }
        svg += T(10, 18, `${at}–${at + 9}`, {size: clamp(fs * 1.6, 14, 28), weight: 800, fill: '#111111', halo: 'rgba(255,255,255,.9)'}) + F.close + credit(F);
        const U = group(P).sort((a, b) => b.w - a.w), items = U.slice(0, NN(o)).map(p => { const [x, y] = F.pr.p(p.lon, p.lat); return {x, y, v: p.w, lon: p.lon, lat: p.lat, name: p.name || nameAt(spec, p.lon, p.lat, all)}; });
        const first = [...all].sort((a, b) => a.y - b.y)[0], far = P.length ? P.map(p => ({p, d: hav(first.lon, first.lat, p.lon, p.lat)})).sort((a, b) => b.d - a.d)[0] : null;
        const vv = {d: `${at}–${at + 9}`, n: pl(P.length, 'événement'), k: String(U.length), a: first.name || '—', b: far?.p.name || '—', km: far ? KIT.fmtKm(far.d) : ''};
        const phrase = far && far.d > 1 ? i18n('En {d}, {n} dans {k} lieux ; le plus loin du premier lieu ({a}) : {b}, à {km}.', vv) : i18n('En {d}, {n} dans {k} lieux.', vv);
        return finish('spreadanim', spec, fs, {F, svg, items, fmtV: v => pl(v, 'événement'), rankTitle: i18n('Les {n} lieux les plus remplis', {n: String(NN(o))}), phrase, near0: all,
            title: i18n('La famille qui se répand'), sub: cum ? i18n('Décennie par décennie, tout ce qui s’est passé jusque-là.') : i18n('Décennie par décennie, ce qui s’est passé pendant la décennie.'), attrs: ` data-cx-decades="${D.join(',')}"`, desc: i18n('La famille qui se répand : {d}.', {d: String(at)})});
    }
    const animFrames = (spec, width = 560) => { const D = decades(ptsOf(spec).filter(p => p.y !== null)); return D.map(d => DR.svg({...JSON.parse(JSON.stringify(spec)), kind: 'spreadanim', o: {...(spec.o || {}), at: d, hbLoupe: false}}, width)); };

    /* ═════════ « Depuis l'app » ═════════ */
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    const placesRows = (r, rows) => rows.map(([, plc, d, , , side]) => { const p = r.places?.[plc]; return p ? {name: String(p[0] || ''), lat: p[2], lon: p[3], year: String(yearOf(d) ?? ''), side: side || ''} : null; }).filter(Boolean);
    const withCtx = async (io, s, extra) => { const fc = await KIT.famContext(); s.famPl = fc.famPl; s.famBox = fc.famBox; s.srcs = [SRC()]; s.o = {...(s.o || {}), hbLoupeAt: '', hbPins: [], ...extra}; io.apply(s); };
    const evPane = (head, help, extraForm = '') => ({html: () => pane(head, help, sel('pop', 'Qui', POP) + extraForm)});
    const EVS = [['births,marriages,deaths,residences', 'Tous les événements'], ['births', 'Les naissances'], ['marriages', 'Les mariages'], ['deaths', 'Les décès'], ['residences', 'Les résidences']];
    const FROM = {
        seekmap: {html: () => pane('🔎 Où chercher cet ancêtre ?', 'Une personne dont le lieu de naissance est inconnu : ses lieux connus et les distances de ta base. Jamais un vivant ni une fiche confidentielle.', personField('cxp', 'La personne')),
            bind: (box, io) => bindGo(box, async () => {
                const pid = pickedId(box, 'cxp') || startId(); if (!pid) throw new Error(i18n('Choisis d’abord une personne.'));
                const r = await A().api('cartes_plus10', {what: 'seek', root: pid}); if (r.error) throw new Error(r.error);
                const s = io.spec(); s.known = (r.known || []).map(([kind, y, plc]) => { const p = r.places?.[plc]; return p ? {kind, name: String(p[0] || ''), lat: p[2], lon: p[3], year: y === null ? '' : String(y)} : null; }).filter(Boolean);
                if (!s.known.length) throw new Error(i18n('Aucun lieu connu de sa vie avec une position : ajoute son mariage, ses enfants ou ses résidences.'));
                s.dist = {b2m: r.dist?.b2m || [], spouse: r.dist?.spouse || []}; s.person = {name: r.name || '', birth: r.birth || null};
                await withCtx(io, s, {}); return (r.birth ? i18n('Son lieu de naissance est déjà connu : {p}.', {p: r.birth.name}) + ' ' : '') + pl(s.known.length, 'lieu', 'lieux');
            })},
        gravitymap: {...evPane('🎯 Les événements de ta famille', 'Les naissances, mariages, décès et résidences datés et situés. Jamais un vivant ni une fiche confidentielle.'),
            bind: (box, io) => bindGo(box, async () => { const r = await A().api('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences', pop: val(box, 'pop') || 'all', root: startId()}); if (r.error) throw new Error(r.error);
                const s = io.spec(); s.rows = placesRows(r, r.rows || []).filter(x => x.year); if (!s.rows.length) throw new Error(i18n('Aucun événement daté avec un lieu placé.')); await withCtx(io, s, {}); return pl(s.rows.length, 'événement'); })},
        basinmap: {html: () => pane('🫧 Une lignée', 'Les événements de tes ancêtres, avec leur génération. Jamais un vivant ni une fiche confidentielle.', sel('pop', 'Qui', POP.slice(1))),
            bind: (box, io) => bindGo(box, async () => { const r = await A().api('cartes_plus10', {what: 'lineage', pop: val(box, 'pop') || 'anc', root: startId()}); if (r.error) throw new Error(r.error);
                const s = io.spec(); s.rows = (r.rows || []).map(([, plc, d, , g]) => { const p = r.places?.[plc]; return p && g ? {name: String(p[0] || ''), lat: p[2], lon: p[3], year: String(yearOf(d) ?? ''), gen: String(g)} : null; }).filter(Boolean);
                if (!s.rows.length) throw new Error(i18n('Aucun événement situé dans cette lignée.')); await withCtx(io, s, {}); return pl(s.rows.length, 'événement'); })},
        timecarto: {...evPane('⏱ Les lieux de la famille', 'Les lieux de la famille qui ont une position ; le lieu de départ se choisit dans les réglages.'),
            bind: (box, io) => bindGo(box, async () => { const r = await A().api('cartes_plus9', {what: 'places', pop: val(box, 'pop') || 'all', root: startId()}); if (r.error) throw new Error(r.error);
                const s = io.spec(); s.rows = (r.rows || []).map(([plc, n]) => { const p = r.places?.[plc]; return p && p[1] !== null ? {name: String(p[0] || ''), lat: p[1], lon: p[2], n: String(n)} : null; }).filter(Boolean).slice(0, 400);
                if (!s.rows.length) throw new Error(i18n('Aucun lieu avec une position pour ce choix.')); await withCtx(io, s, {centre: ''}); return pl(s.rows.length, 'lieu', 'lieux'); })},
        sidesdiff: {html: () => pane('⚖️ Côté père, côté mère', 'Les événements de tes ancêtres, côté père et côté mère (d’après la personne de départ). Jamais un vivant ni une fiche confidentielle.', sel('ev', 'Les événements', EVS)),
            bind: (box, io) => bindGo(box, async () => { const r = await A().api('cartes_plus7', {what: 'events', ev: EVS.some(([k]) => k === val(box, 'ev')) ? val(box, 'ev') : EVS[0][0], pop: 'anc', root: startId()}); if (r.error) throw new Error(r.error);
                const s = io.spec(); s.rows = placesRows(r, r.rows || []).filter(x => x.side); if (!s.rows.length) throw new Error(i18n('Aucun ancêtre placé du côté père ni du côté mère.')); await withCtx(io, s, {}); return pl(s.rows.length, 'événement'); })},
        outliermap: {html: () => pane('⚑ Une mesure', 'Une valeur par personne ou par couple, à son lieu. Jamais un vivant ni une fiche confidentielle.', sel('measure', 'Mesure', MEASURES.map(m => [m[0], m[1]]), 'marriage') + sel('pop', 'Qui', POP)),
            bind: (box, io) => bindGo(box, async () => {
                const m = val(box, 'measure') || 'marriage', q = {pop: val(box, 'pop') || 'all', root: startId()}; let rows = [], r;
                if (m === 'infant') { r = await A().api('cartes_plus5', {what: 'ages', ...q}); rows = (r.rows || []).map(([, , bpl, , , age]) => ({plc: bpl, v: num(age) < 1 ? 1 : 0})); }
                else if (m === 'sign') { r = await A().api('cartes_plus5', {what: 'signers', ...q}); rows = (r.rows || []).filter(x => x[3] !== null).map(([, plc, , sg]) => ({plc, v: Number(sg) ? 1 : 0})); }
                else { r = await A().api('cartes_plus7', {what: 'attr', attr: m === 'family' ? 'children' : 'marriage', ...q}); rows = (r.rows || []).map(([, plc, , v]) => ({plc, v: num(v)})); }
                if (r.error) throw new Error(r.error);
                const s = io.spec(); s.measure = m; s.rows = rows.map(x => { const p = r.places?.[x.plc]; return p ? {name: String(p[0] || ''), lat: p[2], lon: p[3], v: String(x.v)} : null; }).filter(Boolean);
                if (!s.rows.length) throw new Error(i18n('Aucune valeur avec un lieu placé pour cette mesure.')); await withCtx(io, s, {measure: m}); return pl(s.rows.length, 'valeur');
            })},
        viewshed: {html: () => pane('🔭 La maison', 'Un lieu de la famille ; les repères (clochers, châteaux, moulins…) viennent des données installées. Rien n’est cherché sur Internet.', '<label>' + esc(i18n('Le lieu')) + '<select data-cx-place><option value="">' + esc(i18n('Lecture…')) + '</option></select></label>'),
            bind: (box, io) => {
                const s0 = box.querySelector('[data-cx-place]'); let L = [];
                A().api('cartes_plus9', {what: 'places'}).then(r => { L = (r.rows || []).map(([plc, n]) => { const p = r.places?.[plc]; return p && p[1] !== null ? {name: String(p[0] || ''), lat: p[1], lon: p[2], n} : null; }).filter(Boolean); s0.innerHTML = L.length ? L.map((p, i) => `<option value="${i}">${esc(p.name)} (${pl(p.n, 'événement')})</option>`).join('') : `<option value="">${esc(i18n('Aucun lieu avec une position'))}</option>`; }).catch(e => { s0.innerHTML = `<option value="">${esc('⚠ ' + (e.message || e))}</option>`; });
                bindGo(box, async () => {
                    const p = L[Number(s0.value)]; if (!p) throw new Error(i18n('Choisis d’abord un lieu.'));
                    const st = await KIT.reliefState(), s = io.spec(), o = {...(s.o || {}), lat: p.lat, lon: p.lon, place: p.name}, b = viewBox(o); s.marks = []; delete s.dem;
                    for (const d of LD.geoLists().filter(x => /chateau|moulin|eglise|clocher|abbaye|phare|patrimoine|monument/i.test(`${x.id} ${x.label}`)).slice(0, 8)) {
                        try { const st2 = await (KIT.E()?.installState ? KIT.E().installState(d) : {ok: false}); if (!st2.ok) continue; const rows = await KIT.listRows(d); rows.forEach(x => { if (x.lon >= b[0] && x.lon <= b[2] && x.lat >= b[1] && x.lat <= b[3] && s.marks.length < 400) s.marks.push({name: x.name, lat: x.lat, lon: x.lon, kind: i18n(d.label)}); }); } catch (_) {}
                    }
                    await withCtx(io, s, o); return st.installed ? pl(s.marks.length, 'repère') : i18n('Le relief n’est pas installé : il vient avec la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois). Rien n’est cherché sur Internet.');
                });
            }},
        dnaorigin: {html: () => pane('🧬 Tes correspondances ADN', 'Les correspondances reliées à une fiche (onglet ADN) : les lieux de l’ancêtre commun et les cM partagés. Les noms des correspondances ne sont jamais écrits.', '<label>' + esc(i18n('Test ADN')) + '<select data-cx-kit><option value="">' + esc(i18n('Lecture…')) + '</option></select></label>'),
            bind: (box, io) => {
                const k = box.querySelector('[data-cx-kit]');
                A().api('cartes_plus', {what: 'dna'}).then(r => { k.innerHTML = (r.kits || []).map(x => `<option value="${Number(x.id)}">${esc(x.name)}</option>`).join('') || `<option value="">${esc(i18n('Aucun test ADN'))}</option>`; }).catch(() => { k.innerHTML = '<option value="">—</option>'; });
                bindGo(box, async () => { const r = await A().api('cartes_plus', {what: 'dna', kit: k.value || ''}); if (r.error) throw new Error(r.error);
                    const s = io.spec(); s.rows = []; (r.matches || []).forEach((m, mi) => m.anc.forEach(a => (r.anc_places?.[a.id] || []).forEach(([plc]) => { const p = r.places?.[plc]; if (p) s.rows.push({name: String(p[0] || ''), lat: p[2], lon: p[3], cm: String(m.cm), match: i18n('Correspondance n° {n}', {n: String(mi + 1)}), ancestor: a.name}); })));
                    const seen = new Set(); s.rows = s.rows.filter(x => { const kk = `${x.name}|${x.match}`; if (seen.has(kk)) return false; seen.add(kk); return true; });
                    if (!s.rows.length) throw new Error(i18n('Aucun ancêtre commun avec un lieu : relie des correspondances à leur fiche dans l’onglet ADN.')); await withCtx(io, s, {}); return pl((r.matches || []).length, 'correspondance'); });
            }},
    };
    FROM.spreadanim = FROM.gravitymap;

    /* ═════════ Les exemples (familles inventées : MAZAUD, LACOMBE, DURAND, VALOMBRE ; communes réelles) ═════════ */
    const SP = [['Tulle', 45.2694, 1.768], ['Naves', 45.3118, 1.7521], ['Meymac', 45.5361, 2.1464], ['Argentat', 45.0928, 1.9381], ['Uzerche', 45.4247, 1.5636], ['Égletons', 45.4064, 2.0486], ['Seilhac', 45.3672, 1.7128], ['Corrèze', 45.3711, 1.8747], ['Treignac', 45.5378, 1.7956], ['Lapleau', 45.2958, 2.1489], ['Ussel', 45.5481, 2.3097], ['Brive-la-Gaillarde', 45.1589, 1.5331]];
    const rnd0 = s => { let a = s; return () => (a = (a * 9301 + 49297) % 233280) / 233280; };
    const famPl = () => SP.map(([n, lat, lon]) => [lat, lon, n]);
    const saved = kind => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v[kind] === 'object' && !Array.isArray(v[kind]) ? v[kind] : {}; } catch (_) { return {}; } };
    const S0 = (kind, extra) => ({famPl: famPl(), srcs: [{label: i18n('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE'), url: ''}], ...extra, o: {...(extra.o || {}), ...saved(kind)}});
    const evSample = (seed = 3) => { const rnd = rnd0(seed), out = []; for (let i = 0; i < 120; i++) { const y = 1700 + Math.floor(i * 2.1), spread = (y - 1700) / 250, p = SP[Math.min(SP.length - 1, Math.floor(rnd() * (2 + spread * 10)))]; out.push({name: p[0], lat: p[1], lon: p[2], year: String(y), side: ['p', 'm', 'p', 'm', 'b'][i % 5]}); } return out; };
    const SAMPLES = {
        seekmap: () => { const rnd = rnd0(11), d = () => Array.from({length: 60}, () => Math.round(-Math.log(1 - rnd() * .97) * 9 * 10) / 10);
            return S0('seekmap', {person: {name: 'Marie LACOMBE', birth: null}, known: [['marr', 'Naves', 1878], ['child', 'Naves', 1879], ['child', 'Naves', 1882], ['child', 'Tulle', 1885], ['resi', 'Seilhac', 1886]].map(([kind, n, y]) => { const p = SP.find(x => x[0] === n); return {kind, name: n, lat: p[1], lon: p[2], year: String(y)}; }), dist: {b2m: d(), spouse: d()}}); },
        gravitymap: () => S0('gravitymap', {rows: evSample(3)}),
        basinmap: () => S0('basinmap', {rows: evSample(5).map((r, i) => ({...r, gen: String(1 + Math.floor((1950 - num(r.year)) / 30))})).filter(r => num(r.gen) <= 8)}),
        timecarto: () => S0('timecarto', {rows: SP.map(([n, lat, lon], i) => ({name: n, lat, lon, n: String(12 - i)})), stations: [['Tulle', 45.262, 1.769, 1880], ['Brive-la-Gaillarde', 45.152, 1.523, 1860], ['Ussel', 45.546, 2.311, 1883], ['Meymac', 45.533, 2.142, 1883], ['Uzerche', 45.42, 1.566, 1893]].map(([n, lat, lon, f]) => ({name: i18n('Gare de {n}', {n}), lat, lon, from: String(f), to: ''})), o: {centre: 'Tulle', yearA: 1830, yearB: 1900}}),
        sidesdiff: () => S0('sidesdiff', {rows: evSample(7).map((r, i) => { const p = r.side === 'm' ? SP[[2, 5, 10, 9][i % 4]] : SP[[0, 4, 11, 6][i % 4]]; return {...r, name: p[0], lat: p[1], lon: p[2]}; })}),
        outliermap: () => { const rnd = rnd0(9), rows = []; SP.forEach(([n, lat, lon], i) => { const hi = ['Meymac', 'Ussel', 'Égletons'].includes(n); for (let k = 0; k < 14; k++) rows.push({name: n, lat, lon, v: String(Math.round(((hi ? 31 : 25) + (rnd() - .5) * 3) * 10) / 10)}); }); return S0('outliermap', {measure: 'marriage', rows, o: {measure: 'marriage'}}); },
        viewshed: () => { const rows = 61, cols = 61, lat = 45.2694, lon = 1.768, dy = .11, dx = .155, z = [];
            for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const u = (c - 30) / 30, v = (r - 30) / 30; z.push(Math.round(250 + 220 * Math.exp(-((u - .55) ** 2 + (v + .3) ** 2) * 9) + 180 * Math.exp(-((u + .6) ** 2 + (v - .5) ** 2) * 7) + 60 * Math.abs(u) - 40 * Math.exp(-(u * u) * 40))); }
            return S0('viewshed', {dem: {rows, cols, z, s: lat - dy, n: lat + dy, w: lon - dx, e: lon + dx}, marks: [['Château de Valombre', 45.30, 1.85], ['Moulin MAZAUD', 45.25, 1.73], ['Église de Naves', 45.3118, 1.7521], ['Clocher de Lacombe', 45.21, 1.66]].map(([n, la, lo]) => ({name: n, lat: la, lon: lo})), o: {lat, lon, place: 'Tulle', radius: 10}}); },
        dnaorigin: () => S0('dnaorigin', {rows: [['Meymac', 212, 1], ['Ussel', 96, 2], ['Meymac', 140, 3], ['Égletons', 54, 4], ['Tulle', 31, 5], ['Lapleau', 75, 2]].map(([n, cm, m]) => { const p = SP.find(x => x[0] === n); return {name: n, lat: p[1], lon: p[2], cm: String(cm), match: i18n('Correspondance n° {n}', {n: String(m)}), ancestor: m % 2 ? 'Jean MAZAUD' : 'Louise VALOMBRE'}; })}),
        spreadanim: () => S0('spreadanim', {rows: evSample(13), o: {at: 1890}}),
    };

    /* ═════════ Les réglages ═════════ */
    const SC = [['', 'Nuit → soleil'], ['bleurouge', 'Bleu → rouge'], ['gris', 'Gris (pour imprimer)'], ['perso', 'Mes couleurs…']];
    const SCD = [['', 'Bleu ↔ orange'], ['vertviolet', 'Vert ↔ violet'], ['gris', 'Gris (pour imprimer)'], ['perso', 'Mes couleurs…']];
    const colors = (choices, d) => [C('scale', 'Couleurs', 'select', {choices}), C('c0', 'Première couleur', 'color', {def: d[0], when: s => s.o?.scale === 'perso'}), C('c1', 'Couleur du milieu', 'color', {def: d[1], when: s => s.o?.scale === 'perso'}), C('c2', 'Dernière couleur', 'color', {def: d[2], when: s => s.o?.scale === 'perso'})];
    const ZONE = C('zone', 'Zone', 'select', {groups: s => KIT.groupsZone().map(([g, ch]) => [g, ch.filter(x => x[0] !== 'pts')]), search: 'Chercher un département, une région, un pays…', choices: [['', 'Autour des lieux de la famille']]});
    const BW = C('bw', 'Largeur du noyau en km (vide = automatique)', 'number', {min: 0, max: 200});
    const PTS = [C('showPts', 'Montrer les lieux', 'check', {def: true}), C('ptColor', 'Couleur des lieux', 'color', {def: '#cfd3ff', when: s => s.o?.showPts !== false})];
    const RES = C('res', 'Finesse de la grille', 'select', {choices: [['', 'Normale (rapide)'], ['fin', 'Fine (plus lent)']]});
    const tail = top => [...HB.options({defs: DEFS, topLabel: top}), ...mapOpts.filter(x => x.k !== 'fit'), C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND}), C('borderColor', 'Couleur des limites', 'color', {def: '#cfcabe'})];
    const yearUi = (k, label) => C(k + 'Ui', '', 'html', {html: s => { const v = Math.round(clamp(num(s.o?.[k]) || (k === 'yearA' ? 1830 : 1900), 1500, 2000)); return `<label class="cx-year">${esc(i18n(label))} <output>${v}</output><input type="range" data-opt="${k}" min="1600" max="2000" step="1" value="${v}"></label>`; }});
    const trainHtml = () => `<small class="ui-hint" data-cx-train>${esc(TRAIN.state === 'ok' ? i18n('Le train compte à partir de l’ouverture de chaque gare (🧰 « Gares et ouverture du train », installée).') : TRAIN.state === null ? i18n('Je regarde si les gares datées sont installées…') : i18n('Les gares datées ne sont pas installées (🧰 Données → « Gares et ouverture du train ») : les routes seulement.'))}</small>`;
    const reliefHtml = s => { const st = KIT.RELIEF.state, ok = !!st?.installed || !!s.dem; return `<p class="cx-relief${ok ? '' : ' is-off'}" data-cx-relief="${ok ? 1 : 0}" aria-disabled="${ok ? 'false' : 'true'}">🏔 ${esc(ok ? (s.dem ? i18n('Relief inventé (exemple)') : i18n('Le relief est installé (Copernicus DEM).')) : st === null ? i18n('Je regarde si la carte du relief est installée…') : i18n('Le relief n’est pas installé : il vient avec la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois). Rien n’est cherché sur Internet.'))}</p>`; };
    const OPTS = {
        seekmap: [REC, ZONE, ...colors(SC, ['#10243e', '#c2185b', '#fff3d6']), C('showCom', 'Montrer les communes', 'check', {def: true}), RES, ...tail('Classement « les 5 communes les plus probables »')],
        gravitymap: [REC, C('period', 'Par période', 'select', {choices: [['100', 'Siècle'], ['50', 'Demi-siècle'], ['25', 'Quart de siècle'], ['10', 'Décennie']]}), C('minN', 'Au moins (événements par période)', 'range', {min: 1, max: 30, step: 1, def: 3}),
            C('ellipse', 'Ellipse de dispersion (un écart-type)', 'check', {def: true}), ...colors(SC, ['#10243e', '#c2185b', '#fff3d6']), ...PTS, ...tail('Classement « les 5 périodes les plus fournies »')],
        basinmap: [REC, C('pct', 'Part des événements dans le bassin', 'range', {unit: '%', min: 50, max: 95, step: 5, def: 80}), C('method', 'Forme du bassin', 'select', {choices: [['', 'Contour de densité (noyau)'], ['hull', 'Enveloppe des points les plus serrés']]}), C('gmax', 'Jusqu’à la génération', 'range', {min: 2, max: 20, step: 1, def: 8}), BW, ZONE,
            ...colors(SC, ['#10243e', '#c2185b', '#fff3d6']), ...PTS, RES, ...tail('Classement « les 5 bassins les plus grands »')],
        timecarto: [REC, C('centre', 'Lieu de départ', 'select', {groups: s => [[i18n('Lieux'), [['', i18n('Le lieu le plus fréquent')], ...ptsOf(s).slice(0, 400).map(p => [p.name, p.name])]]], search: 'Chercher un lieu…', choices: [['', 'Le lieu le plus fréquent']]}),
            C('mode', 'Comment on voyage', 'select', {choices: MODES}), C('train', 'Le train quand il passe', 'check', {def: true}), C('trainUi', '', 'html', {html: trainHtml}), C('compare', 'Avant / après côte à côte', 'check', {def: true}),
            yearUi('yearA', 'Avant (année)'), yearUi('yearB', 'Après (année)'), C('yearA', 'Avant (année)', 'range', {min: 1600, max: 2000, when: () => false}), C('yearB', 'Après (année)', 'range', {min: 1600, max: 2000, when: () => false}), ...tail('Classement « les 5 lieux les plus longs à rejoindre »')],
        sidesdiff: [REC, ...colors(SCD, ['#1864ab', '#f7f7f7', '#d9480f']), BW, ZONE, ...PTS, RES, ...tail('Classement « les 5 lieux les plus d’un côté »')],
        outliermap: [REC, C('method', 'Méthode', 'select', {choices: [['', 'Getis-Ord Gi* (avec les voisins)'], ['z', 'Un z local simple']]}), C('radius', 'Voisins à moins de', 'range', {unit: 'km', min: 5, max: 150, step: 5, def: 25, when: s => s.o?.method !== 'z'}),
            C('minN', 'Au moins (événements par zone)', 'range', {min: 3, max: 50, step: 1, def: 10}), C('cHi', 'Couleur de « plus haut »', 'color', {def: '#d9480f'}), C('cLo', 'Couleur de « plus bas »', 'color', {def: '#1864ab'}), ...tail('Classement « les 5 zones les plus à part »')],
        viewshed: [REC, C('reliefUi', '', 'html', {html: reliefHtml}), C('radius', 'Rayon', 'range', {unit: 'km', min: 2, max: 40, step: 1, def: 12}), C('eye', 'Hauteur des yeux', 'range', {unit: 'm', min: 0, max: 60, step: .5, def: 1.7}), C('hills', 'Montrer les sommets du relief', 'check', {def: true}),
            C('cVis', 'Couleur de ce qui se voit', 'color', {def: '#ffd43b'}), ...tail('Classement « les 5 repères visibles les plus loin »')],
        dnaorigin: [REC, BW, ZONE, ...colors(SC, ['#10243e', '#c2185b', '#fff3d6']), ...PTS, RES, ...tail('Classement « les 5 lieux les plus probables »')],
        spreadanim: [REC, C('style', 'Dessin', 'select', {choices: [['', 'Densité'], ['points', 'Points']]}), C('cumul', 'Garder les décennies d’avant', 'check', {def: true}), BW, ZONE, ...colors(SC, ['#10243e', '#c2185b', '#fff3d6']), ...PTS, ...tail('Classement « les 5 lieux les plus remplis »')],
    };
    const STYLE_KEYS = ['scale', 'c0', 'c1', 'c2', 'res', 'showPts', 'ptColor', 'hbLoupe', 'hbTop', 'hbPhrase', 'hbPoster', 'hbDark', 'hbZoom', 'hbTopN', 'period', 'ellipse', 'pct', 'method', 'mode', 'train', 'compare', 'radius', 'eye', 'minN', 'cHi', 'cLo', 'cVis', 'style', 'cumul', 'bw'];

    /* ═════════ Avant de dessiner, après ═════════ */
    async function resolve(spec) {
        const s = JSON.parse(JSON.stringify(spec || {})), o = s.o || {}, kind = s.kind;
        await Promise.all(['monde-110m', 'fr-departements', 'fr-regions', 'monde-50m'].map(id => GC.load(id).catch(() => {})));
        const ref = KIT.zoneRef(o); if (ref) await GC.load(ref.baseId).catch(() => {});
        if (kind === 'viewshed') { await KIT.reliefState(); if (!s.dem && KIT.RELIEF.state?.installed && okLL(num(o.lat), num(o.lon))) await KIT.reliefFor(viewBox(o)); }
        if (kind === 'timecarto') await trainState();
        const P = kind === 'seekmap' ? ptsOf(s, 'known') : kind === 'viewshed' && okLL(num(o.lat), num(o.lon)) ? [{lon: num(o.lon), lat: num(o.lat)}] : ptsOf(s);
        const box = kind === 'viewshed' && P.length ? KIT.padBox(viewBox(o), .02) : kind === 'seekmap' ? seekBox(s, P).box : boxFor(s, P, kind === 'timecarto' ? .12 : .15).box, o2 = {...o, map: o.map || (KIT.inFrance(box) ? 'fr' : 'monde')}, view = GC.viewOf(o2, !o2.frame ? box : GC.MAPS[GC.mapOf(o2)].view), b = GC.baseIdOf(o2, view);
        await Promise.all([b, GC.ctxIdOf(o2, b, view)].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        if (box[0] < 10 && box[2] > -5.6 && box[1] < 51.3 && box[3] > 41.2 && (kind === 'seekmap' || o.hbTop !== false || o.hbLoupe !== false)) await GC.load('fr-communes').catch(() => {});
        return s;
    }
    function bar(prev, cls) { const host = prev.parentElement; if (!host) return null; let b = host.querySelector(`:scope > .${cls}`); if (!b) { b = document.createElement('div'); b.className = 'cx-bar ' + cls; prev.after(b); new MutationObserver(() => { b.hidden = !prev.querySelector(`[data-cx-kind="${b.dataset.kind}"]`); }).observe(prev, {childList: true, subtree: false}); } return b; }
    const saveBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    /** 🔎 la liste rangée sous l'aperçu, avec « 📜 Ouvrir les registres » (liens connus de l'app : api online_registers, rien d'inventé) */
    async function seekList(prev, api) {
        const b = bar(prev, 'cx-seek-x'); if (!b) return; b.dataset.kind = 'seekmap'; const spec = api.spec(); let out = null; try { out = seekmap(spec, 600, 12); } catch (_) {} const L = out?.cxList || [];
        b.hidden = false; b.innerHTML = L.length ? `<p class="cx-bar-h">🔎 ${esc(i18n('Où chercher, dans l’ordre (une estimation)'))}</p><ol class="cx-rank">${L.map((c, i) => `<li data-cx-rank="${i + 1}"><b>${esc(c.name)}</b> <span>${esc(fmtPct(c.p))}</span> <span class="cx-links" data-cx-insee="${esc(c.insee || '')}"></span></li>`).join('')}</ol>` : '';
        for (const li of b.querySelectorAll('[data-cx-insee]')) { const code = li.dataset.cxInsee, name = li.closest('li').querySelector('b').textContent; if (!code || !A()?.api) continue;
            try { const r = await A().api('online_registers', {code, name}); const l = (r.links || r || []).filter?.(x => /^https?:\/\//.test(String(x.url || ''))).slice(0, 2) || []; li.innerHTML = l.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" class="cx-reg">📜 ${esc(i18n('Ouvrir les registres'))} ↗</a>`).join(' '); } catch (_) {} }
    }
    /** 🌱 ⏯, curseur des décennies, 🎞 GIF, 🎬 Vidéo */
    function animBar(prev, api) {
        const b = bar(prev, 'cx-anim-x'); if (!b) return; b.dataset.kind = 'spreadanim'; b.hidden = false; b._api = api;
        const D = decades(ptsOf(api.spec()).filter(p => p.y !== null)); if (!D.length) { b.innerHTML = ''; return; }
        const at = atOf(api.spec(), D), canVideo = typeof MediaRecorder !== 'undefined' && !!document.createElement('canvas').captureStream;
        if (!b.querySelector('[data-cx-play]')) {
            b.innerHTML = `<button type="button" class="button small secondary" data-cx-play aria-pressed="false">▶ ${esc(i18n('Lecture'))}</button><label class="cx-year cx-dec">${esc(i18n('Décennie'))} <input type="range" data-cx-dec min="0" max="0" step="1" value="0" aria-label="${esc(i18n('Décennie'))}"><output data-cx-decout></output></label><span class="muted">${esc(i18n('Exporter l’animation :'))}</span><button type="button" class="button small secondary" data-cx-gif>🎞 GIF</button>${canVideo ? `<button type="button" class="button small secondary" data-cx-webm>🎬 ${esc(i18n('Vidéo'))}</button>` : ''}<span class="muted" data-cx-st role="status"></span>`;
            const go = i => { const D2 = decades(ptsOf(b._api.spec()).filter(p => p.y !== null)); if (!D2.length) return; b._api.set({at: D2[(i + D2.length) % D2.length]}); };
            b.addEventListener('input', e => { if (e.target.matches('[data-cx-dec]')) { clearInterval(b._t); b._t = 0; go(Number(e.target.value)); } });
            b.addEventListener('click', async e => {
                const pb = e.target.closest('[data-cx-play]'); if (pb) { if (b._t) { clearInterval(b._t); b._t = 0; } else b._t = setInterval(() => { if (!b.isConnected) { clearInterval(b._t); return; } go(Number(b.querySelector('[data-cx-dec]').value) + 1); }, 900); pb.setAttribute('aria-pressed', String(!!b._t)); pb.textContent = b._t ? `⏸ ${i18n('Pause')}` : `▶ ${i18n('Lecture')}`; return; }
                const x = e.target.closest('[data-cx-gif], [data-cx-webm]'); if (!x || x.disabled) return; const st = b.querySelector('[data-cx-st]'), spec = JSON.parse(JSON.stringify(b._api.spec())), name = (A()?.safeExportFilename ? A().safeExportFilename(spec.o?.title || 'famille-qui-se-repand', 'famille-qui-se-repand') : 'famille-qui-se-repand');
                b.querySelectorAll('[data-cx-gif], [data-cx-webm]').forEach(y => { y.disabled = true; });
                try { const r = await exportAnim(spec, x.hasAttribute('data-cx-gif') ? 'gif' : 'webm', {onProgress: k => { st.textContent = `${Math.round(k * 100)} %`; }}); saveBlob(r.blob, `${name}.${r.ext}`); st.textContent = ''; A()?.toast?.(r.ext === 'gif' ? i18n('✓ GIF animé exporté.') : i18n('✓ Vidéo exportée.')); }
                catch (err) { st.textContent = ''; A()?.toast?.(i18n('Export impossible : {err}', {err: err.message || String(err)}), 'error'); } finally { b.querySelectorAll('[data-cx-gif], [data-cx-webm]').forEach(y => { y.disabled = false; }); }
            });
        }
        const r = b.querySelector('[data-cx-dec]'); r.max = String(D.length - 1); r.value = String(Math.max(0, D.indexOf(at))); b.querySelector('[data-cx-decout]').textContent = `${at}–${at + 9}`;
    }
    /** 🎞 / 🎬 : les décennies une à une → GIF (encodeur de l'app) ou vidéo (enregistreur de ⚙️ Personnaliser) */
    async function exportAnim(spec, fmt0, {width = 560, onProgress = null} = {}) {
        const svgs = animFrames(spec, width); if (!svgs.length) throw new Error(i18n('Rien à animer : il faut des événements datés.'));
        if (fmt0 === 'gif') { const E = ext.animExport; if (!E?.gif) throw new Error(i18n('Le fabricant de GIF de l’app n’est pas chargé.'));
            const m = svgs[0].match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w0 = Number(m?.[1]) || width, h0 = Number(m?.[2]) || width, k = Math.min(1, width / w0), cv = document.createElement('canvas'); cv.width = Math.max(2, Math.round(w0 * k / 2) * 2); cv.height = Math.max(2, Math.round(h0 * k / 2) * 2);
            const g = cv.getContext('2d', {willReadFrequently: true}), frames = [];
            for (let i = 0; i < svgs.length; i++) { await new Promise(res => { const im = new Image(); im.onload = () => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); res(); }; im.onerror = res; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgs[i]); }); frames.push(g.getImageData(0, 0, cv.width, cv.height).data.slice()); onProgress?.(i / svgs.length); }
            return {blob: new Blob([E.gif({w: cv.width, h: cv.height, frames, delay: 70, loop: true})], {type: 'image/gif'}), ext: 'gif'}; }
        const R0 = ext.diagramPerso?.recordSvgs; if (!R0) throw new Error(i18n('Ce navigateur ne sait pas enregistrer de vidéo.')); const r = await R0(svgs, {per: 700, hold: 900, maxW: width * 1.6, onProgress}); return {blob: r.blob, ext: r.ext};
    }
    const afterDraw = kind => (prev, api) => {
        P2.H.afterDraw(prev, api); HB.bind(prev, api);
        if (kind === 'seekmap') seekList(prev, api); if (kind === 'spreadanim') animBar(prev, api);
        if (kind === 'timecarto' && TRAIN.state === null) trainState().then(() => { const h = document.querySelector('[data-cx-train]'); if (h) h.outerHTML = trainHtml(); });
        if (kiosk()) return; // 💾 les derniers choix d'allure de chaque carte (Réglages enregistrés)
        try { const o = api.spec().o || {}, keep = {}; STYLE_KEYS.forEach(k => { if (o[k] !== undefined && o[k] !== '') keep[k] = o[k]; }); const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; all[kind] = keep; localStorage.setItem(LS_KEY, JSON.stringify(all)); } catch (_) {}
    };

    /* ═════════ Rangées dans « Cartes » ═════════ */
    const KINDS = {
        seekmap: ['🔎', 'Où chercher cet ancêtre ? (estimation du lieu de naissance)', seekmap, [{key: 'known', label: 'Les lieux connus de sa vie (un par ligne)', cols: [C('kind', 'Sorte', 'select', {choices: Object.entries(KNOWN).map(([k, l]) => [k, l[0].toUpperCase() + l.slice(1)])}), C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('year', 'Année')]}]],
        gravitymap: ['🎯', 'Centre de gravité de la famille', gravitymap, null],
        basinmap: ['🫧', 'Bassin de vie d’une lignée (génération par génération)', basinmap, [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('year', 'Année'), C('gen', 'Génération', 'number')]}]],
        timecarto: ['⏱', 'Carte déformée par le temps de trajet (avant / après)', timecarto, [{key: 'rows', label: 'Les lieux (un par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('n', 'Événements', 'number')]}, {key: 'stations', label: 'Les gares (facultatif)', cols: [C('name', 'Gare'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('from', 'Ouverte en'), C('to', 'Fermée en')]}]],
        sidesdiff: ['⚖️', 'Côté père contre côté mère (où chacun est plus présent)', sidesdiff, [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('side', 'Côté', 'select', {choices: [['p', 'Côté père'], ['m', 'Côté mère'], ['b', 'Les deux']]})]}]],
        outliermap: ['⚑', 'Zones qui sortent de l’ordinaire (points chauds)', outliermap, [{key: 'rows', label: 'Les valeurs (une par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('v', 'Valeur', 'number')]}]],
        viewshed: ['🔭', 'Ce que l’on voyait depuis la maison', viewshedmap, [{key: 'marks', label: 'Les repères (un par ligne)', cols: [C('name', 'Repère'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]}]],
        dnaorigin: ['🧬', 'Cousins ADN : où vivait l’ancêtre commun', dnaorigin, [{key: 'rows', label: 'Les lieux des ancêtres communs (un par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('cm', 'cM partagés', 'number'), C('match', SENS('Correspondance', 'match'))]}]],
        spreadanim: ['🌱', 'La famille qui se répand (animation)', spreadanim, null],
    };
    const EVGRID = [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('year', 'Année')]}];
    Object.entries(KINDS).forEach(([k, [icon, label, fn, grids]]) => P2.add(k, {icon, label, render: GC.remember(fn), noLegend: true, resolve, afterDraw: afterDraw(k), multi: false, multiWhy: 'Une seule donnée à la fois.',
        grids: grids || EVGRID, options: OPTS[k], sample: SAMPLES[k], fromApp: FROM[k], describe: spec => i18n('{t} : {n}.', {t: i18n(label), n: pl((k === 'seekmap' ? ptsOf(spec, 'known') : ptsOf(spec)).length, 'ligne')})}));

    if (typeof document !== 'undefined') {
        const css = `.cx-bar{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:6px 0;max-width:100%;box-sizing:border-box}.cx-bar[hidden]{display:none}
.cx-seek-x{display:block;border:2px solid var(--ink,#111);border-radius:0;box-shadow:4px 4px 0 var(--blue,#2b59c3);padding:8px 10px;background:var(--white,#fff)}
.cx-bar-h{margin:0 0 4px;font-weight:800}.cx-rank{margin:0;padding-left:1.4em}.cx-rank li{margin:2px 0;overflow-wrap:anywhere}.cx-reg{white-space:nowrap}
.cx-relief{border:2px solid var(--ink,#111);border-radius:0;padding:6px 8px;margin:4px 0;overflow-wrap:anywhere}.cx-relief.is-off{opacity:.6;background:repeating-linear-gradient(135deg,transparent 0 6px,rgba(0,0,0,.05) 6px 12px)}
.cx-dec{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%}.cx-dec input{min-width:0;flex:1 1 120px}.cx-anim-x .button{border-radius:0}
[data-theme="dark"] .cx-seek-x{background:var(--card-bg,#1c1f24)}`;
        const put = () => { if (document.getElementById('cx-css') || !document.head) return; const st = document.createElement('style'); st.id = 'cx-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    /* « Graphique » : des points de départ tout prêts dans « Depuis l'app » (heritage-diagram-graphique.js), comme les autres cartes */
    const POPSET = POP.map(([k, l]) => [l, {'[data-cq="pop"]': k}]);
    // la personne de départ, son père, sa mère (Sosa 1, 2, 3) : pour « Où chercher cet ancêtre ? »
    const sosaIds = k => async () => { const id = startId(); if (!id) return []; if (k === 1) return [id];
        const r = await A().api('diagram_genea', {what: 'fan', root: id, gens: 3, ...(window.LCNDA_EXT?.diagramLiving?.() || {})}); const x = (r.rows || []).find(y => Number(y.sosa) === k); return x ? [x.id] : []; };
    const kitAt = i => async () => { const r = await A().api('cartes_plus', {what: 'dna'}); return String((r.kits || [])[i]?.id ?? ''); };
    const PRESETS = {
        seekmap: [['La personne de départ', {'pk:cxp': sosaIds(1)}], ['Son père', {'pk:cxp': sosaIds(2)}], ['Sa mère', {'pk:cxp': sosaIds(3)}]],
        gravitymap: POPSET, spreadanim: POPSET, timecarto: POPSET, basinmap: POPSET.slice(1),
        sidesdiff: EVS.map(([k, l]) => [l, {'[data-cq="ev"]': k}]),
        outliermap: MEASURES.map(([k, l]) => [l, {'[data-cq="measure"]': k, '[data-cq="pop"]': 'all'}]),
        viewshed: [['Le lieu le plus présent dans la famille', {'[data-cx-place]': '0'}], ['Le deuxième lieu le plus présent', {'[data-cx-place]': '1'}]],
        dnaorigin: [['Le premier test ADN', {'[data-cx-kit]': kitAt(0)}], ['Le deuxième test ADN', {'[data-cx-kit]': kitAt(1)}]]};
    const presets = () => { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v.map(([l, set]) => [i18n(l), set]); }); };
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets); // déjà chargé, ou à la fin du chargement de la page
    // kit : les outils communs, repris par d'autres cartes (heritage-diagram-cartes-plus11.js : lignes de partage, chiffre et confiance, glissements)
    ext.diagramCartesComplexes = {core, KINDS: Object.keys(KINDS), ptsOf, exportAnim, animFrames, trainState, TRAIN, kit: {finish, empty, boxFor, frameFor, credit, scaleOf, stops, group, dots, nameAt, okLL, NN, resolve, bar, saveBlob, fmtPct, withCtx, placesRows, SC, colors, ZONE, tail, rnd0, SP, DEFS}};
})();
