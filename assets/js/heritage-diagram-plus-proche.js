/* LCNDA — 🗺 « Le plus proche de… », dans Graphiques → Diagrammes → Nouveau diagramme → Cartes
 * (maquette validée : docs/design/carte-plus-proche.html ; l'idée : les cartes « plus près d'une capitale étrangère que de Paris »).
 *  La carte coupée en zones : chaque zone est la partie plus proche d'un des points choisis que de tous les autres (Voronoï),
 *  coupée au bord des terres (ou au contour de la zone choisie), une couleur par zone. La légende dit, zone par zone, la part
 *  de ce qu'on compte : « Limoges 41 % » ; la phrase du haut s'écrit toute seule (« Seulement 18 % de la famille vivait plus
 *  près de Paris que de Limoges (41 %). »).
 *   « Le plus proche de quoi ? » (« Depuis l'app ») : n'importe quelle liste de 🧰 Données qui a des coordonnées (gares, églises,
 *     cimetières, archives, moulins… : LCNDA_EXT.dataLists, trouvées comme dans « Loin de… »), les lieux de la famille (ou d'une
 *     personne, d'un côté), un panier 🧺, mes propres points (un par ligne), et en exemples : les capitales, les grandes villes.
 *     Le nom de chaque zone : celui de son point. Jusqu'à 2 000 points (au-delà : on garde ceux du cadre, sinon on dit
 *     franchement de choisir une zone ou une année) ;
 *   « Les pourcentages comptent » : la famille (naissances, mariages, décès, résidences situés), seulement mes ancêtres, ou les
 *     habitants (recensements 1801-1921 de la Statistique générale de la France, par département, mis au centre du département :
 *     assets/data/tn2-sgf-recensements.json.gz, lu par ext.diagramCartesPlus7.loadPop ; absent : grisé, avec pourquoi) ;
 *   « Mesurer » : à vol d'oiseau, ou à pied avec la pente (loi de Tobler sur la carte du relief, les outils de « Loin de… » ;
 *     sans relief installé : grisé, avec pourquoi) ;
 *   « À l'année » : les points qui existaient cette année-là ; les événements à 25 ans près ; le recensement le plus proche.
 *  Plus de 12 points : chaque zone prend une couleur différente de ses voisines (coloriage glouton des zones qui se touchent).
 *  Un clic sur une zone : son nom et sa part (l'habillage des cartes, heritage-diagram-habillage.js).
 *  Réutilise : ext.diagramLoinDe (kit : fond, zone, toile, relief ; core : index, plus proche, Tobler ; loadSource, geoLists),
 *  ext.mapHabillage, ext.diagramCartesPlus7 (population), ext.diagramCartesPlus4 (frontières de l'époque).
 *  Rien ne part sur Internet. Les lieux de la famille : jamais un vivant ni une fiche confidentielle (cartes_plus7, filtré côté
 *  serveur). Mode consultation et invités du wifi : on regarde seulement. Réglages : spec.o ; les derniers choix d'allure aussi
 *  dans « genealogie-carte-plus-proche ». Essai : tests/test-carte-plus-proche.js. API : LCNDA_EXT.diagramPlusProche = {core, PRESETS, sample}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, HB = ext.mapHabillage, LD = ext.diagramLoinDe; if (!P2 || !HB || !LD?.kit || !LD?.core) return;
    const {T, esc, num, clamp, r1, r2, fmt, str, C, pl, yearOf, emptyMsg, bindGo, sel, val, startId, personField, pickedId, mapOpts, REC, i18n, A, DR, GC, color} = P2.H;
    const KIT = LD.kit, CO = LD.core, RAD = Math.PI / 180, KMD = 111.195, MAXP = 2000, NCOL = 12, LS_KEY = 'genealogie-carte-plus-proche', kiosk = HB.kiosk;
    const P7m = () => ext.diagramCartesPlus7 || null, P4m = () => ext.diagramCartesPlus4 || null;
    let seq = 0;
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

    /* ═════════════════════════ Les calculs (aussi pour les essais : ext.diagramPlusProche.core) ═════════════════════════ */
    /** en km, autour du méridien lon0 (le même plan que l'index de « Loin de… » : les zones et le plus proche s'accordent) */
    const toKm = (lon, lat, lon0) => [(lon - lon0) * Math.cos(lat * RAD) * KMD, lat * KMD];
    const fromKm = (x, y, lon0) => { const lat = y / KMD; return [lon0 + x / (Math.max(1e-6, Math.cos(lat * RAD)) * KMD), lat]; };
    /** une coupe de Sutherland-Hodgman qui garde le côté de a ; chaque sommet porte le repère du bord qui en part (-1 : le cadre) */
    function cut(poly, a, b, j) {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, f = p => (p[0] - mx) * dx + (p[1] - my) * dy, out = [];
        for (let k = 0; k < poly.length; k++) {
            const P = poly[k], Q = poly[(k + 1) % poly.length], fp = f(P), fq = f(Q);
            if (fp <= 0) {
                if (fq <= 0) out.push(P);
                else if (fp === 0) out.push([P[0], P[1], j]);
                else { const t = fp / (fp - fq); out.push(P, [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1]), j]); }
            } else if (fq < 0) { const t = fp / (fp - fq); out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1]), P[2]]); }
        }
        return out;
    }
    /** les zones de Voronoï dans le plan en km : sites [{x, y}], cadre [x0, y0, x1, y1] → [{poly: [[x, y]], nb: [voisins]}] ;
     *  les voisins proches d'abord (cases d'une grille), on s'arrête quand plus aucun site ne peut couper la zone */
    function cells(sites, box) {
        const n = sites.length; if (!n) return [];
        let [bx0, by0, bx1, by1] = box; sites.forEach(s => { bx0 = Math.min(bx0, s.x); by0 = Math.min(by0, s.y); bx1 = Math.max(bx1, s.x); by1 = Math.max(by1, s.y); });
        const span = Math.max(bx1 - bx0, by1 - by0, 1e-6), bs = Math.max(Math.sqrt(Math.max(1e-9, (box[2] - box[0]) * (box[3] - box[1])) / n) * 1.5, span / 220);
        const gc = Math.max(1, Math.ceil((bx1 - bx0) / bs) + 1), gr = Math.max(1, Math.ceil((by1 - by0) / bs) + 1), B = new Map();
        const cOf = s => [Math.floor((s.x - bx0) / bs), Math.floor((s.y - by0) / bs)];
        sites.forEach((s, i) => { const [c, r] = cOf(s), k = r * gc + c; const l = B.get(k); if (l) l.push(i); else B.set(k, [i]); });
        return sites.map((a, i) => {
            let poly = [[box[0], box[1], -1], [box[2], box[1], -1], [box[2], box[3], -1], [box[0], box[3], -1]];
            const [ci, ri] = cOf(a), maxR = () => poly.reduce((m, p) => Math.max(m, Math.hypot(p[0] - a.x, p[1] - a.y)), 0);
            for (let ring = 0; ring <= Math.max(gc, gr); ring++) {
                if (ring >= 2 && (ring - 1) * bs > 2 * maxR()) break;
                for (let r = ri - ring; r <= ri + ring; r++) { if (r < 0 || r >= gr) continue;
                    for (let c = ci - ring; c <= ci + ring; c++) { if (c < 0 || c >= gc || (Math.abs(r - ri) !== ring && Math.abs(c - ci) !== ring)) continue;
                        const l = B.get(r * gc + c); if (!l) continue;
                        for (const j of l) { if (j === i) continue; const b = sites[j]; if ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 < 1e-12) continue; poly = cut(poly, a, b, j); if (poly.length < 3) break; }
                        if (poly.length < 3) break; }
                    if (poly.length < 3) break; }
                if (poly.length < 3) break;
            }
            const nb = new Set(); if (poly.length >= 3) poly.forEach((p, k) => { const q = poly[(k + 1) % poly.length]; if (p[2] >= 0 && Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-9) nb.add(p[2]); });
            return {poly: poly.length >= 3 ? poly.map(p => [p[0], p[1]]) : [], nb: [...nb]};
        });
    }
    /** le coloriage glouton : dans l'ordre donné, la première couleur qu'aucun voisin déjà colorié n'a */
    function colorize(n, nb, order, k = NCOL) {
        const c = new Int32Array(n).fill(-1);
        order.forEach(i => { const used = new Set(); (nb[i] || []).forEach(j => { if (c[j] >= 0) used.add(c[j]); }); let x = 0; while (x < k && used.has(x)) x++; c[i] = x < k ? x : i % k; });
        return c;
    }
    /** les voisins sur une grille d'étiquettes (à pied) : deux cases côte à côte d'étiquettes différentes */
    function gridNeighbours(L, rows, cols, n) {
        const nb = Array.from({length: n}, () => new Set());
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = L[r * cols + c]; if (a < 0) continue;
            if (c + 1 < cols) { const b = L[r * cols + c + 1]; if (b >= 0 && b !== a) { nb[a].add(b); nb[b].add(a); } }
            if (r + 1 < rows) { const b = L[(r + 1) * cols + c]; if (b >= 0 && b !== a) { nb[a].add(b); nb[b].add(a); } } }
        return nb.map(s => [...s]);
    }
    /** à pied avec la pente : Dijkstra sur la grille du relief, chaque case garde le point d'où l'on arrive le plus vite (Tobler) */
    function walkLabels(R, seeds) {
        const {rows, cols, z} = R, N = rows * cols, Tm = new Float64Array(N).fill(Infinity), L = new Int32Array(N).fill(-1), dLat = (R.n - R.s) / Math.max(1, rows - 1), dLon = (R.e - R.w) / Math.max(1, cols - 1);
        const hk = new Float64Array(N * 2 + 16), hi = new Int32Array(N * 2 + 16); let hn = 0;
        const push = (t, i) => { let p = hn++; while (p > 0) { const q = (p - 1) >> 1; if (hk[q] <= t) break; hk[p] = hk[q]; hi[p] = hi[q]; p = q; } hk[p] = t; hi[p] = i; };
        const pop = () => { const t0 = hk[0], i0 = hi[0], t = hk[--hn], ii = hi[hn]; let p = 0; for (;;) { let c = 2 * p + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= t) break; hk[p] = hk[c]; hi[p] = hi[c]; p = c; } hk[p] = t; hi[p] = ii; return [t0, i0]; };
        const ok = i => z[i] !== null && z[i] !== undefined && Number.isFinite(Number(z[i]));
        seeds.forEach(([lon, lat, id]) => { const r = Math.round((R.n - lat) / dLat), c = Math.round((lon - R.w) / dLon); if (r < 0 || c < 0 || r >= rows || c >= cols) return; const i = r * cols + c; if (!ok(i) || Tm[i] === 0) return; Tm[i] = 0; L[i] = id; push(0, i); });
        while (hn > 0) {
            const [t, i] = pop(); if (t > Tm[i]) continue; const r = (i / cols) | 0, c = i - r * cols, lat = R.n - r * dLat, kx = dLon * KMD * Math.cos(lat * RAD), ky = dLat * KMD;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue; const j = rr * cols + cc; if (!ok(j)) continue;
                const dist = Math.hypot(dc * kx, dr * ky), sl = (Number(z[j]) - Number(z[i])) / 1000 / Math.max(1e-6, dist), t2 = t + dist / CO.tobler(sl) * 60; if (t2 < Tm[j]) { Tm[j] = t2; L[j] = L[i]; push(t2, j); } }
        }
        return {Tm, L, at: (lon, lat) => { const r = Math.round((R.n - lat) / dLat), c = Math.round((lon - R.w) / dLon); return r < 0 || c < 0 || r >= rows || c >= cols ? -1 : L[r * cols + c]; }};
    }
    /** les parts : counts (poids par zone) → [{i, n, pct}] rangées de la plus grande à la plus petite */
    function ranking(counts) { const tot = counts.reduce((s, v) => s + v, 0); return {tot, list: counts.map((n, i) => ({i, n, pct: tot ? n / tot * 100 : 0})).sort((a, b) => b.n - a.n || a.i - b.i)}; }
    /** « 18 », « < 1 », « 100 » */
    const pc = v => (v > 0 && v < .5 ? '< 1' : fmt(Math.round(v)));
    const core = {toKm, fromKm, cut, cells, colorize, gridNeighbours, walkLabels, ranking, pc};

    /* ═════════ Les points : spec.rows = [{name, lat, lon, from, to, color}] ; les exemples (presets) ═════════ */
    const PRESETS = {
        cap: {label: 'Les capitales (Paris et ses voisines)', rows: [['Paris', 48.8566, 2.3522], ['Bruxelles', 50.8467, 4.3525], ['Luxembourg', 49.6117, 6.1319], ['Berne', 46.948, 7.4474], ['Monaco', 43.7384, 7.4246],
            ['Andorre-la-Vieille', 42.5063, 1.5218], ['Madrid', 40.4168, -3.7038], ['Londres', 51.5072, -.1276], ['Rome', 41.9028, 12.4964]]},
        vil: {label: 'Les grandes villes (France)', rows: [['Paris', 48.8566, 2.3522], ['Marseille', 43.2965, 5.3698], ['Lyon', 45.764, 4.8357], ['Toulouse', 43.6047, 1.4442], ['Nice', 43.7102, 7.262], ['Nantes', 47.2184, -1.5536],
            ['Strasbourg', 48.5734, 7.7521], ['Montpellier', 43.6108, 3.8767], ['Bordeaux', 44.8378, -.5792], ['Lille', 50.6292, 3.0573], ['Rennes', 48.1173, -1.6778], ['Reims', 49.2583, 4.0317], ['Limoges', 45.8336, 1.2611],
            ['Clermont-Ferrand', 45.7772, 3.087], ['Dijon', 47.322, 5.0415], ['Rouen', 49.4432, 1.0999], ['Brest', 48.3904, -4.4861], ['Grenoble', 45.1885, 5.7245], ['Orléans', 47.9029, 1.9093], ['Tours', 47.3941, .6848]]}};
    const presetRows = k => (PRESETS[k]?.rows || []).map(([name, lat, lon]) => ({name, lat, lon, from: '', to: '', color: ''}));
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    /** les points utilisables (sans les doublons exacts : un seul point par position) */
    function ptsOf(spec) {
        const src = PRESETS[spec.o?.preset] ? presetRows(spec.o.preset) : Array.isArray(spec.rows) ? spec.rows : [], out = [], seen = new Set();
        src.slice(0, 40000).forEach(r => { if (!r || typeof r !== 'object') return; const lat = num(r.lat), lon = num(r.lon);
            if (String(r.lat ?? '').trim() === '' || String(r.lon ?? '').trim() === '' || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return;
            const k = `${lat.toFixed(4)},${lon.toFixed(4)}`; if (seen.has(k)) return; seen.add(k);
            const y = v => { const x = yearOf(v); return x === null ? null : x; };
            out.push({lat, lon, name: str(r.name, 120) || `${fmt(Math.round(lat * 100) / 100)}, ${fmt(Math.round(lon * 100) / 100)}`, from: y(r.from), to: y(r.to), color: hexOk(r.color) ? r.color : '', prec: Number(r.prec) > 0 ? Math.min(50, Number(r.prec)) : 0}); }); // prec : 📍 rayon d'incertitude (km, lieux-precision.js)
        return out;
    }
    /** ce qu'on compte : spec.fam = {pl: [[lat, lon, nom]], all: [[lieu, année, n]], anc: [[lieu, année, n]]} */
    const famOf = spec => { const f = spec.fam && typeof spec.fam === 'object' ? spec.fam : {}, P = Array.isArray(f.pl) ? f.pl : [];
        const L = k => (Array.isArray(f[k]) ? f[k] : []).filter(e => Array.isArray(e) && P[e[0]] && Number.isFinite(Number(P[e[0]][0])) && Number.isFinite(Number(P[e[0]][1]))).slice(0, 200000);
        return {pl: P, all: L('all'), anc: L('anc')}; };
    const famBox = spec => { const f = famOf(spec), used = new Set(f.all.map(e => e[0])); const b = KIT.bboxOf([...used].map(i => [Number(f.pl[i][1]), Number(f.pl[i][0])])); return b; };
    const yearRange = spec => { const ys = []; ptsOf(spec).forEach(p => { if (p.from !== null) ys.push(p.from); if (p.to !== null) ys.push(p.to); }); famOf(spec).all.forEach(e => { if (Number.isFinite(e[1]) && e[1] !== null) ys.push(Number(e[1])); });
        const ok = ys.filter(y => y > 0 && y < 2200); if (!ok.length) return null; let lo = Infinity, hi = -Infinity; ok.forEach(y => { lo = Math.min(lo, y); hi = Math.max(hi, y); }); return lo < hi ? [lo, hi] : null; };
    const yearOfSpec = spec => { const o = spec.o || {}, r = yearRange(spec); if (!r || o.yearOn === false) return null; const y = String(o.year ?? '').trim() === '' ? NaN : Math.round(num(o.year)); return Number.isFinite(y) ? clamp(y, r[0], r[1]) : null; };

    /* ═════════ La zone : celles de « Loin de… » (département, région, pays) et la France métropolitaine ═════════ */
    const zoneRefOf = o => (o.zone === 'fr' ? {lvl: 'pays', id: 'fr', baseId: 'monde-50m', fr: true} : KIT.zoneRef(o));
    const zoneObjOf = ref => { if (!ref) return null; if (ref.fr) { const b = GC.loaded('monde-50m'); return b ? b.zones.find(z => fold(z.name) === 'france') || null : null; } return KIT.zoneObj(ref); };
    /** le cadre : la zone, sinon autour des lieux de la famille, sinon des points */
    function boxFor(spec, pts, z) {
        if (z) return KIT.padBox(KIT.zoneBox(z), .04);
        const o = spec.o || {}, fb = famBox(spec), pb = pts.length && pts.length <= MAXP * 4 ? KIT.bboxOf(pts.map(p => [p.lon, p.lat])) : null;
        const b = o.zone === 'pts' ? pb || fb : fb || pb;
        return b ? KIT.padBox(b) : [-5.2, 41.3, 9.6, 51.15];
    }

    /* ═════════ Les données lues à part : population (recensements), frontières de l'époque ═════════ */
    let POPD = null, POPS = null, popP = null; // POPS : {ok} ou {err}
    function popReady() {
        if (POPS) return Promise.resolve(POPS);
        if (!popP) popP = (async () => { const m = P7m(); if (!m?.loadPop) return {err: i18n('Les chiffres du recensement ne sont pas dans l’app.')};
            try { POPD = await m.loadPop(); return {ok: true}; } catch (e) { return {err: (e?.message || String(e)) + ' ' + i18n('(les recensements de 1801 à 1921 viennent avec l’app : assets/data/tn2-sgf-recensements.json.gz)')}; } })()
            .then(s => { POPS = s; popP = null; popWhy(); return s; });
        return popP;
    }
    let BORD = null, BORDS = null;
    async function bordReady() { if (BORDS) return BORDS; const m = P4m(); if (!m?.loadBorders) return (BORDS = {err: i18n('Les frontières de l’époque ne sont pas disponibles dans l’app.')});
        try { BORD = await m.loadBorders(); BORDS = BORD ? {ok: true} : {err: i18n('Les frontières de l’époque ne sont pas disponibles dans l’app.')}; } catch (e) { BORDS = {err: e?.message || String(e)}; } return BORDS; }
    const censusYears = () => POPD?.years || [];
    const nearestYear = (ys, y) => ys.reduce((b, x) => (Math.abs(x - y) < Math.abs(b - y) ? x : b), ys[0]);
    /** les habitants d'un recensement : [{lon, lat, n, name}] (au centre de l'unité de l'époque : un ou plusieurs départements d'aujourd'hui) */
    function inhabitants(year) {
        const m = P7m(), deps = GC.loaded('fr-departements'); if (!POPD || !m?.popFor || !deps) return [];
        const PY = m.popFor(POPD, year), out = [];
        PY.units.forEach(u => { const zs = u.deps.map(d => deps.zones.find(z => z.id === d)).filter(Boolean); if (!zs.length || !u.pop) return;
            out.push({lon: zs.reduce((a, z) => a + z.label[0], 0) / zs.length, lat: zs.reduce((a, z) => a + z.label[1], 0) / zs.length, n: u.pop, name: u.n}); });
        return out;
    }

    /* ═════════ Les couleurs ═════════ */
    const PALS = {'': ['#1f4fd6', '#c0392b', '#16a085', '#d4880f', '#8e44ad', '#1b7f3b', '#555c66', '#6d4c41', '#c2255c', '#0e7f99', '#7a8a12', '#e8590c'],
        douce: ['#7ea6e0', '#e49a8f', '#83c5b0', '#f2c27a', '#b79ad0', '#9ccc8c', '#b0b6bf', '#c4a189', '#e597b5', '#86c3d1', '#c8d27a', '#f5b07f'],
        gris: ['#222222', '#e0e0e0', '#7a7a7a', '#b0b0b0', '#4a4a4a', '#f2f2f2', '#999999', '#363636', '#cccccc', '#5f5f5f', '#8a8a8a', '#d4d4d4']};
    const palOf = o => (o.pal === 'perso' ? PALS[''].map((d, i) => color(o['c' + (i + 1)], d)) : PALS[o.pal] || PALS['']);
    const OTHER = '#9aa0a6';

    /* ═════════ Le dessin ═════════ */
    const MEMO = new Map();
    const memo = (key, fn) => { if (MEMO.has(key)) return MEMO.get(key); const v = fn(); MEMO.set(key, v); if (MEMO.size > 8) MEMO.delete(MEMO.keys().next().value); return v; };
    const COUNT = {fam: 'fam', anc: 'anc', pop: 'pop'};
    const countOf = o => COUNT[o.count] || 'fam';
    const PHR = {
        fam: ['Seulement {p} % de la famille vivait plus près de {a} que de {b} ({t} %).', '{p} % de la famille vivait plus près de {a} que de tout autre point choisi.', '{p} % de la famille'],
        anc: ['Seulement {p} % des ancêtres vivaient plus près de {a} que de {b} ({t} %).', '{p} % des ancêtres vivaient plus près de {a} que de tout autre point choisi.', '{p} % des ancêtres'],
        pop: ['Seulement {p} % des habitants ({y}) vivaient plus près de {a} que de {b} ({t} %).', '{p} % des habitants ({y}) vivaient plus près de {a} que de tout autre point choisi.', '{p} % des habitants ({y})']};
    /** la phrase du haut : Paris s'il est parmi les points (comparé à la plus grande zone), sinon la plus grande zone */
    function sentence(cnt, P, R, y) {
        if (!R.tot || !R.list.length) return '';
        const top = R.list[0], par = P.findIndex(p => /^paris\b/.test(fold(p.name))), F = PHR[cnt], v = {y: String(y ?? '')};
        if (par >= 0 && par !== top.i) { const pp = R.list.find(x => x.i === par); return i18n(F[0], {...v, p: pc(pp.pct), a: P[par].name, b: P[top.i].name, t: pc(top.pct)}); }
        return i18n(F[1], {...v, p: pc(top.pct), a: P[top.i].name});
    }

    function nearestmap(spec, W, fs) {
        const o = spec.o || {}, all = ptsOf(spec), Y = yearOfSpec(spec), cnt = countOf(o);
        const zr = zoneRefOf(o); if (zr) { const w0 = GC.needBases(spec, W, [zr.baseId]); if (w0) return w0; }
        if (cnt === 'pop') { const w1 = GC.needBases(spec, W, ['fr-departements']); if (w1) return w1; }
        const z = zoneObjOf(zr); let P = Y === null ? all : all.filter(p => CO.existsIn(p, Y));
        const box = boxFor(spec, P, z), nAll = P.length;
        // trop de points : on garde ceux du cadre (un peu élargi) ; s'il en reste trop, on le dit
        if (P.length > MAXP) { const bb = KIT.padBox(box, .1); P = P.filter(p => p.lon >= bb[0] && p.lon <= bb[2] && p.lat >= bb[1] && p.lat <= bb[3]); }
        const tooMany = P.length > MAXP;
        const o2 = {...o, map: o.map || (KIT.inFrance(box) ? 'fr' : 'monde')}, F = KIT.frame({...spec, o: o2}, W, box); if (F.wait) return F.wait;
        const {pr, w, h} = F, lon0 = (box[0] + box[2]) / 2, clipD = z ? KIT.ringsPath(z, pr) : F.landD;
        const Rg = o.measure === 'walk' ? KIT.RELIEF.grids.get(KIT.reliefKey(box)) : null, mode = Rg && !tooMany && P.length ? 'walk' : '', walkLost = o.measure === 'walk' && !mode;
        const n = tooMany ? 0 : P.length;
        // ── les zones et « le plus proche de » ──
        const key = JSON.stringify([n, n ? [P[0].lon, P[0].lat, P[n - 1].lon, P[n - 1].lat, P[n >> 1].lat] : 0, Y, mode, box.map(r2)]);
        const Z = memo(key, () => {
            if (!n) return {assign: () => -1, cells: [], nb: []};
            if (mode) { const L = walkLabels(Rg, P.map((p, i) => [p.lon, p.lat, i])); return {assign: L.at, walk: L, nb: gridNeighbours(L.L, Rg.rows, Rg.cols, n)}; }
            const I = CO.index(P, lon0), sites = P.map(p => { const [x, y] = toKm(p.lon, p.lat, lon0); return {x, y}; });
            let kb = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const [x, y] = toKm(box[0] + (box[2] - box[0]) * i / 6, box[1] + (box[3] - box[1]) * j / 6, lon0); kb = [Math.min(kb[0], x), Math.min(kb[1], y), Math.max(kb[2], x), Math.max(kb[3], y)]; }
            const mx = (kb[2] - kb[0]) * .08 + 5, my = (kb[3] - kb[1]) * .08 + 5; kb = [kb[0] - mx, kb[1] - my, kb[2] + mx, kb[3] + my];
            const cs = cells(sites, kb);
            return {assign: (lon, lat) => { const [x, y] = toKm(lon, lat, lon0), [, b] = CO.nearest(I, x, y); return b >= 0 ? I.id[b] : -1; }, cells: cs, nb: cs.map(c => c.nb)};
        });
        // ── ce qu'on compte ──
        const counts = new Array(n).fill(0); let out = 0, items = [], cy = null, nEv = 0;
        const inZ = z ? (lon, lat) => GC.inZone(z, lon, lat) : () => true;
        if (cnt === 'pop') {
            if (POPD) { const ys = censusYears(), want = String(o.census ?? '').trim() ? num(o.census) : Y ?? 1901; cy = nearestYear(ys, want); items = inhabitants(cy); }
        } else { const f = famOf(spec); (cnt === 'anc' ? f.anc : f.all).forEach(([i, y, k]) => { if (Y !== null && (y === null || !Number.isFinite(Number(y)) || Math.abs(Number(y) - Y) > 25)) return; const p = f.pl[i]; items.push({lat: Number(p[0]), lon: Number(p[1]), n: Math.max(1, Number(k) || 1), name: str(p[2], 80)}); }); }
        const dots = new Map();
        items.forEach(it => { if (!inZ(it.lon, it.lat)) { out += it.n; return; } const i = Z.assign(it.lon, it.lat); if (i < 0) { out += it.n; return; } counts[i] += it.n; nEv += it.n;
            const k = `${it.lon.toFixed(3)},${it.lat.toFixed(3)}`, d = dots.get(k); if (d) d.n += it.n; else dots.set(k, {lon: it.lon, lat: it.lat, n: it.n}); });
        const RK = ranking(counts), pctOf = new Array(n).fill(0); RK.list.forEach(x => { pctOf[x.i] = x.pct; });
        // ── les couleurs ──
        const pal = palOf(o), rankPos = new Array(n); RK.list.forEach((x, k) => { rankPos[x.i] = k; });
        const cidx = n <= NCOL ? Int32Array.from({length: n}, (_, i) => i) : colorize(n, Z.nb, RK.list.map(x => x.i));
        const colOf = i => (P[i]?.color ? P[i].color : pal[cidx[i] % pal.length]);
        // ── le dessin ──
        const op = r2(clamp(num(o.opacity) || .85, .15, 1));
        let svg = `<g data-c2-total="${nEv}" data-pp-n="${n}" data-pp-all="${nAll}" data-pp-mode="${mode || 'km'}" data-pp-count="${cnt}" data-pp-year="${Y ?? ''}"></g>`;
        if (clipD) svg += `<defs><clipPath id="${F.uid}P"><path d="${clipD}" clip-rule="evenodd"/></clipPath></defs>`;
        svg += F.open + `<g class="pp-zones"${clipD ? ` clip-path="url(#${F.uid}P)"` : ''}>`;
        const labelAt = new Array(n);
        if (n && !mode) {
            const cw = r2(clamp(w / 700, .6, 1.4));
            Z.cells.forEach((c, i) => { if (c.poly.length < 3) return;
                const span = Math.hypot(box[2] - box[0], box[3] - box[1]) * KMD / 80; let d = '', m = 0, sx = 0, sy = 0, sn = 0;
                c.poly.forEach((a, k) => { const b = c.poly[(k + 1) % c.poly.length], steps = clamp(Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, span)), 1, 24);
                    for (let s = 0; s < steps; s++) { const [lon, lat] = fromKm(a[0] + (b[0] - a[0]) * s / steps, a[1] + (b[1] - a[1]) * s / steps, lon0), [x, y] = pr.p(lon, lat); if (!Number.isFinite(x)) continue; d += (m++ ? 'L' : 'M') + r1(x) + ',' + r1(y);
                        if (x >= 0 && x <= w && y >= 0 && y <= h) { sx += x; sy += y; sn++; } } });
                if (m < 3) return; labelAt[i] = sn ? [sx / sn, sy / sn] : null;
                svg += `<path class="pp-cell" data-pp-i="${i}" data-pp-pct="${r1(pctOf[i])}" d="${d}Z" fill="${colOf(i)}" fill-opacity="${op}" stroke="#ffffff" stroke-width="${cw}" stroke-linejoin="round" data-pp-name="${esc(P[i].name)}"/>`; }); // pas de <title> : le clic ouvre « 📌 Ce lieu » (nom et part), pas la bulle
        } else if (n && mode) {
            const cols = Math.round(clamp(w / 3, 60, 420)), g = w / cols, rows = Math.max(1, Math.ceil(h / g)), D = new Float32Array(cols * rows).fill(NaN);
            for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const [lon, lat] = pr.inv((i + .5) * g, (j + .5) * g); if (!Number.isFinite(lon)) continue; const lb = Z.assign(lon, lat); if (lb >= 0) D[j * cols + i] = lb; }
            const rgb = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), Gd = {cols, rows, g, D}, cOf = v => rgb(colOf(v));
            const href = KIT.rasterHref(Gd, cOf);
            svg += `<g opacity="${op}">` + (href ? `<image href="${href}" x="0" y="0" width="${r1(cols * g)}" height="${r1(rows * g)}" preserveAspectRatio="none"/>` : `<g shape-rendering="crispEdges">${KIT.rasterRects(Gd, cOf)}</g>`) + '</g>';
        }
        svg += '</g>';
        if (clipD) svg += `<path d="${clipD}" fill="none" stroke="#000000" stroke-width="1.2" fill-rule="evenodd"/>`;
        // 🏛 les frontières de l'époque
        let eraNote = '';
        if (o.era) { const yb = Y ?? cy ?? 1850, Bd = BORD && P4m()?.bordersAt ? P4m().bordersAt(BORD, yb) : null;
            if (Bd) { const v = pr.view, mx = (v[2] - v[0]) * .3 + .5, my = (v[3] - v[1]) * .3 + .5; let d = '';
                Bd.list.forEach(e => { const b = e.box; if (b[2] < v[0] - mx || b[0] > v[2] + mx || b[3] < v[1] - my || b[1] > v[3] + my) return;
                    for (const pp of e.polys()) for (const rg of pp) { let seg = ''; for (let i = 0; i + 1 < rg.length; i += 2) { const [x, y] = pr.p(rg[i], rg[i + 1]); if (!Number.isFinite(x)) continue; seg += `${seg ? 'L' : 'M'}${r1(x)},${r1(y)}`; } if (seg) d += seg + 'Z'; } });
                if (d) svg += `<path class="pp-era" d="${d}" fill="none" stroke="#111111" stroke-width="1.3" stroke-dasharray="5 3" stroke-linejoin="round"/>`;
                eraNote = Bd.src === 'maps' ? i18n('Frontières de la carte ancienne de {m} (la plus proche avant {y}), tracé simplifié (≈ 3 km) : historical-basemaps, A. Ourednik et contributeurs (GPL-3.0).', {m: String(Bd.year), y: String(yb)})
                    : i18n('Frontières de {y} : CShapes 2.0 et CShapes-Europe (ETH Zürich, CC BY-NC-SA 4.0), tracé simplifié.', {y: String(yb)});
            } else eraNote = BORDS?.err || i18n('Pas de frontières connues pour {y} : l’app en a de l’an 1 à 2019 (cartes anciennes avant 1816, CShapes ensuite). Rien n’est inventé.', {y: String(yb)}); }
        // ● les lieux de la famille (petits points)
        if (o.dots !== false && cnt !== 'pop' && dots.size) { let d = ''; dots.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x) || x < 0 || y < 0 || x > w || y > h) return; const r = clamp(Math.sqrt(p.n) * .9, 1.1, 4.5); d += `M${r1(x - r)},${r1(y)}a${r2(r)},${r2(r)} 0 1,0 ${r2(2 * r)},0a${r2(r)},${r2(r)} 0 1,0 ${r2(-2 * r)},0`; });
            if (d) svg += `<path class="pp-dots" d="${d}" fill="#000000" fill-opacity=".45" pointer-events="none"/>`; }
        // ◉ les points et leurs noms
        const vis = i => { const [x, y] = pr.p(P[i].lon, P[i].lat); return Number.isFinite(x) && x >= 0 && y >= 0 && x <= w && y <= h ? [x, y] : null; };
        if (n && o.sites !== false) { const r = n > 300 ? 1.6 : clamp(w / 160, 3, 5); let s = ''; for (let i = 0; i < n; i++) { const q = vis(i); if (q) s += `<circle cx="${r1(q[0])}" cy="${r1(q[1])}" r="${r2(r)}" fill="#ffffff" stroke="#000000" stroke-width="${n > 300 ? .6 : 1.6}"/>`; } svg += `<g class="pp-sites" pointer-events="none">${s}</g>`; }
        if (n && KIT.precZones) svg += KIT.precZones(P.slice(0, n), pr, w, h); // 📍 lieux imprécis : leur zone en pointillés
        const labs = o.labels === 'none' ? [] : o.labels === 'all' ? RK.list.slice(0, 200) : RK.list.slice(0, n <= 20 ? n : NCOL);
        if (n && labs.length) { const fz = clamp(fs * .82, 8, 15); let s = '';
            labs.forEach(({i}) => { const q = vis(i) || labelAt[i]; if (!q) return; const own = !!vis(i), x = clamp(q[0] + (own ? 7 : 0), 2, w - 2), anchor = x > w * .75 ? 'end' : own ? 'start' : 'middle';
                s += `<g class="pp-label">${T(anchor === 'end' && own ? q[0] - 7 : x, q[1] - (own ? 7 : 0), P[i].name, {size: fz, weight: 800, fill: '#ffffff', halo: '#000000', anchor})}</g>`; });
            svg += `<g pointer-events="none">${s}</g>`; }
        svg += F.close + `<text x="${r1(w - 4)}" y="${r1(h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#ffffff" fill-opacity=".85" stroke="rgba(0,0,0,.6)" stroke-width="2" paint-order="stroke">${esc(GC.attrOf(F.base, F.ctx))}</text>`;
        // les messages francs sur la carte
        const msg = tooMany ? i18n('{n} points : trop pour des zones lisibles (au plus {max}). Choisis une zone (un département, une région) ou une année dans les réglages.', {n: fmt(P.length), max: fmt(MAXP)})
            : !all.length ? i18n('Choisis « Le plus proche de quoi ? » dans « Depuis l’app ».') : !n ? i18n('Aucun point n’existait cette année-là.')
            : cnt === 'pop' && !POPD ? (POPS?.err || i18n('Chargement des chiffres de population…'))
            : !items.length ? (cnt === 'pop' ? i18n('Pas d’habitants comptés pour ce choix.') : i18n('Rien à compter : prends les lieux de la famille dans « Depuis l’app ».')) : '';
        if (msg) { const fz = clamp(fs, 11, 18), L = HB.wrapText(msg, w * .86, fz), y0 = h / 2 - (L.length - 1) * fz * .65;
            svg += `<g class="pp-msg"><rect x="${r1(w * .05)}" y="${r1(y0 - fz * 1.1)}" width="${r1(w * .9)}" height="${r1(L.length * fz * 1.3 + fz * .9)}" fill="#ffffff" fill-opacity=".92" stroke="#000000" stroke-width="1.5"/>${L.map((l, k) => T(w / 2, y0 + k * fz * 1.3, l, {anchor: 'middle', size: fz, weight: 600, fill: '#1d1d1f'})).join('')}</g>`; }
        // ── autour : le clic, le classement, l'affiche ──
        const whoOf = p => i18n(PHR[cnt][2], {p: pc(p), y: String(cy ?? '')});
        HB.register(F.uid, {pr, w, h, info: (lon, lat) => { const i = Z.assign(lon, lat); if (i < 0 || !inZ(lon, lat)) return {title: '', lines: [i18n('Hors de la zone calculée.')]};
            return {title: P[i].name, lines: [i18n('Zone de {name} : {who}', {name: P[i].name, who: whoOf(pctOf[i])}), ...(P[i].prec > 0 && ext.lieuxPrecision ? [i18n('Limite de la zone {near} (lieu imprécis).', {near: ext.lieuxPrecision.nearText(P[i].prec)})] : [])]}; }});
        const phrase = msg ? '' : sentence(cnt, P, RK, cy);
        const ranked = RK.list.filter(x => x.n > 0).map(x => { const q = vis(x.i) || labelAt[x.i]; return q ? {x: q[0], y: q[1], v: x.pct, name: P[x.i].name, lon: P[x.i].lon, lat: P[x.i].lat} : null; }).filter(Boolean);
        const whatW = cnt === 'pop' ? i18n('les habitants au recensement de {y}', {y: String(cy ?? '—')}) : cnt === 'anc' ? i18n('les événements de mes ancêtres') : i18n('les événements de la famille');
        const how = mode ? i18n('Le plus vite atteint à pied, avec la pente (loi de Tobler)') : i18n('Le plus proche à vol d’oiseau');
        const srcs = [...(Array.isArray(spec.srcs) ? spec.srcs : []).slice(0, 8).map(x => ({label: str(x?.label, 160), url: /^https?:\/\//.test(String(x?.url || '')) ? String(x.url).slice(0, 300) : ''})).filter(x => x.label), {label: GC.attrOf(F.base, F.ctx), url: ''},
            ...(cnt === 'pop' && POPD ? [{label: i18n('Population : Insee, Statistique générale de la France, recensements 1801-1921, Licence Ouverte 2.0'), url: POPD.meta?.url || ''}] : []), ...(mode ? [{label: i18n('Altitudes : Copernicus DEM GLO-90 (grille de 30″), © DLR / Airbus, Copernicus.'), url: ''}] : [])];
        const dsl = PRESETS[o.preset] ? i18n(PRESETS[o.preset].label) : str(o.dsLabel, 80) || i18n('les points choisis');
        const res = {h, svg, geo: F.geo};
        const D0 = HB.decorate({spec, fs, res, items: ranked, fmtV: v => `${pc(v)} %`, rankTitle: i18n('Les {n} plus grandes parts', {n: String(Math.round(clamp(num(o.hbTopN) || 5, 3, 10)))}), phrase: '', defs: DEFS, sources: srcs,
            title: phrase || i18n('Le plus proche de… : {what}', {what: dsl}), sub: i18n('{how} : {what}, comptés zone par zone.', {how, what: whatW}),
            near: tg => ranked.filter(r => r.name !== tg.name).map(r => ({...r, d: Math.hypot(r.x - tg.x, r.y - tg.y)})).sort((a, b) => a.d - b.d).slice(0, 5), valueAt: (lon, lat) => { const i = Z.assign(lon, lat); return i >= 0 ? {v: pctOf[i], name: P[i].name} : null; }});
        // la phrase en grand, au-dessus de la carte (sauf dans l'affiche, qui l'a déjà pour titre)
        let head = '', hh = 0; const POST = o.hbPoster === true;
        if (phrase && o.bigTitle !== false && !POST) { const ts = clamp(fs * 1.35, 13, 26), L = HB.wrapText(phrase, w - 4, ts); hh = 4; L.forEach(l => { head += T(0, hh + ts * .62, l, {size: ts, weight: 800}); hh += ts * 1.22; }); hh += ts * .4; head = `<g class="pp-phrase">${head}</g>`; }
        // les notes : comment on a compté, ce qui est laissé de côté, les sources
        const notes = [];
        if (n && !msg) notes.push(i18n('{how} : {n} zones, {what}. Comptés : {k} — {w}{yr}.', {how, n: fmt(n), what: dsl, k: fmt(nEv), w: whatW, yr: Y !== null ? (cnt === 'pop' ? '' : ' ' + i18n('à 25 ans près de {y}', {y: String(Y)})) : ''}));
        if (out && !msg) notes.push(i18n('{n} hors de la zone ou hors d’atteinte : pas comptés.', {n: fmt(out)}));
        if (cnt === 'pop' && POPD && !msg) notes.push(i18n('Les habitants de chaque département de l’époque sont comptés au centre du département.'));
        if (walkLost) notes.push(i18n('À pied avec la pente : la carte du relief n’est pas installée pour cette zone, la distance est à vol d’oiseau.'));
        if (nAll > MAXP && !tooMany) notes.push(i18n('{a} points dans la donnée : seuls les {n} du cadre sont gardés.', {a: fmt(nAll), n: fmt(n)}));
        if (eraNote) notes.push(eraNote);
        if (!POST) notes.push(i18n('Sources :') + ' ' + srcs.map(x => x.label).join(' · '));
        const ns = clamp(fs * .72, 8, 12); let nb = '', y = D0.h + ns * .4;
        notes.forEach(t => { HB.wrapText(t, w - 4, ns).forEach(l => { nb += T(0, y + ns * .7, l, {size: ns, fill: POST && o.hbDark !== false ? '#aab0c0' : 'currentColor'}); y += ns * 1.3; }); y += ns * .25; });
        const legend = [];
        const top = RK.list.slice(0, NCOL), rest = RK.list.slice(NCOL), restP = rest.reduce((s, x) => s + x.pct, 0);
        if (n && !tooMany) { top.forEach(x => legend.push({label: RK.tot ? `${P[x.i].name} ${pc(x.pct)} %` : P[x.i].name, color: colOf(x.i)})); if (rest.length) legend.push({label: RK.tot ? i18n('Autres : {p} %', {p: pc(restP)}) : i18n('Autres : {n} points', {n: fmt(rest.length)}), color: OTHER}); }
        const desc = phrase || i18n('Le plus proche de… : {n}.', {n: pl(n, 'point')});
        return {h: hh + y + 2, svg: `<g class="pp-map" data-pp-sum="${r1(RK.list.reduce((s, x) => s + x.pct, 0))}">${head}<g transform="translate(0 ${r1(hh)})">${D0.svg}<g class="pp-notes">${nb}</g></g></g>`,
            geo: {...F.geo, mapY: hh + D0.mapY}, legend, desc};
    }

    /* ═════════ Avant de dessiner : les fonds, le relief, la population, les frontières ═════════ */
    async function resolve(spec) {
        const s = JSON.parse(JSON.stringify(spec || {})), o = s.o || {};
        await Promise.all(['monde-110m', 'fr-departements', 'fr-regions', 'monde-50m'].map(id => GC.load(id).catch(() => {})));
        const zr = zoneRefOf(o); if (zr) await GC.load(zr.baseId).catch(() => {});
        const box = boxFor(s, ptsOf(s), zoneObjOf(zr)), o2 = {...o, map: o.map || (KIT.inFrance(box) ? 'fr' : 'monde')}, view = GC.viewOf(o2, !o2.frame ? box : GC.MAPS[GC.mapOf(o2)].view), b = GC.baseIdOf(o2, view);
        await Promise.all([b, GC.ctxIdOf(o2, b, view)].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        await KIT.reliefState(); if (o.measure === 'walk' && KIT.RELIEF.state?.installed) await KIT.reliefFor(box);
        if (countOf(o) === 'pop') await popReady();
        if (o.era) await bordReady();
        return s;
    }
    /** 📐 Améliorer dans l'atelier de mise en page (comme les autres diagrammes) */
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-p7-layout], [data-l18a-layout], [data-l18b-layout], [data-l18c-layout], [data-pp-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.ppLayout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : DR.svg(api.spec()), go = ext.diagramPlus7?.toLayout;
            if (!go) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; } go(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }
    function afterDraw(prev, api) {
        P2.H.afterDraw(prev, api); HB.bind(prev, api); try { layoutButton(prev, api); } catch (_) {}
        if (POPS === null) popReady();
        if (kiosk()) return; // 💾 les derniers choix d'allure
        try { const o = api.spec().o || {}, keep = {}; ['measure', 'pal', 'opacity', 'labels', 'dots', 'sites', 'era', 'bigTitle', ...Array.from({length: NCOL}, (_, i) => 'c' + (i + 1))].forEach(k => { if (o[k] !== undefined && o[k] !== '') keep[k] = o[k]; }); localStorage.setItem(LS_KEY, JSON.stringify(keep)); } catch (_) {}
    }
    const saved = () => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };

    /* ═════════ « Le plus proche de quoi ? » (« Depuis l'app ») ═════════ */
    const E = () => ext.dataListsEngine || null;
    /** les lieux de la famille pour compter : un lieu par position, et (lieu, année, nombre) — toute la base et les ancêtres */
    async function famEvents() {
        const q = pop => A().api('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences', pop, root: startId()});
        const [a, b] = await Promise.all([q('all'), startId() ? q('anc').catch(() => ({rows: []})) : Promise.resolve({rows: []})]); if (a.error) throw new Error(a.error);
        const pls = [], idx = new Map();
        const agg = r => { const m = new Map(); (r.rows || []).forEach(([, plc, d]) => { const p = r.places?.[plc]; if (!p || p[2] === null || p[3] === null) return; const lat = Number(p[2]), lon = Number(p[3]); if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return;
            const k0 = `${lat.toFixed(4)},${lon.toFixed(4)}`; let i = idx.get(k0); if (i === undefined) { i = pls.length; idx.set(k0, i); pls.push([Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4, str(p[0], 80)]); }
            const y = yearOf(d), k = `${i}|${y ?? ''}`; m.set(k, (m.get(k) || 0) + 1); });
            return [...m].map(([k, c]) => { const [i, y] = k.split('|'); return [Number(i), y === '' ? null : Number(y), c]; }); };
        const all = agg(a), anc = agg(b);
        return {pl: pls, all, anc};
    }
    /** ✍️ mes propres points : « nom ; latitude ; longitude » par ligne, ou seulement un nom (un lieu de la famille) */
    function parseMine(txt, fam) {
        const out = [], bad = [];
        String(txt || '').split(/\n+/).map(l => l.trim()).filter(Boolean).slice(0, MAXP).forEach(l => {
            const m = l.match(/^(.*?)[\s;,:|]+(-?\d{1,2}(?:[.,]\d+)?)\s*[;,/ ]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*$/);
            if (m) { const lat = Number(m[2].replace(',', '.')), lon = Number(m[3].replace(',', '.')); if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) { out.push({name: str(m[1].replace(/[;,:|]\s*$/, ''), 120) || l, lat, lon, from: '', to: '', color: ''}); return; } }
            const f = fold(l), hit = (fam?.pl || []).find(p => fold(p[2]) === f) || Object.values(PRESETS).flatMap(x => x.rows).map(r => [r[1], r[2], r[0]]).find(p => fold(p[2]) === f);
            if (hit) out.push({name: str(hit[2], 120), lat: hit[0], lon: hit[1], from: '', to: '', color: ''}); else bad.push(l);
        });
        return {rows: out, bad};
    }
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    const KINDS = [['list', '🧰', 'Une donnée (gares, églises, cimetières, archives, moulins…)'], ['fam', '👪', 'Les lieux de la famille'], ['pers', '👤', 'Les lieux d’une personne'], ['basket', '🧺', 'Un panier'], ['mine', '✍️', 'Mes propres points'], ['preset', '🏛', 'Des exemples (capitales, grandes villes)']];
    const fromApp = {
        html: () => `<div class="h-dg-app cq-app ld-app pp-app"><h4>🗺 ${esc(i18n('Le plus proche de quoi ?'))}</h4><p class="muted">${esc(i18n('N’importe quelle donnée de l’app qui a une position : chaque point aura sa zone, à son nom. Rien ne part sur Internet ; jamais un vivant ni une fiche confidentielle.'))}</p>
            <div class="ld-kinds" role="radiogroup" aria-label="${esc(i18n('Le plus proche de quoi ?'))}">${KINDS.map(([k, ic, l], i) => `<label class="ld-kind"><input type="radio" name="pp-kind" value="${k}" data-pp-kind${i ? '' : ' checked'}> ${ic} ${esc(i18n(l))}</label>`).join('')}</div>
            <div class="c2-form">
             <div data-pp-part="list"><div data-pp-picker></div><p class="ld-inst" data-pp-inst role="status"></p></div>
             <div data-pp-part="fam" hidden>${sel('pop', 'Qui', POP)}</div>
             <div data-pp-part="pers" hidden>${personField('ppp', 'La personne')}</div>
             <div data-pp-part="basket" hidden><label>${esc(i18n('Le panier'))}<select data-pp-basket><option value="">${esc(i18n('Lecture…'))}</option></select></label></div>
             <div data-pp-part="mine" hidden><label>${esc(i18n('Mes points, un par ligne : nom ; latitude ; longitude (ou seulement le nom d’un lieu de ta base)'))}<textarea data-pp-mine rows="5" placeholder="Limoges ; 45.8336 ; 1.2611&#10;Clermont-Ferrand ; 45.7772 ; 3.087"></textarea></label></div>
             <div data-pp-part="preset" hidden>${sel('preset', 'L’exemple', Object.entries(PRESETS).map(([k, v]) => [k, v.label]))}</div>
             <p class="pp-pro">${esc(i18n('✓ toute liste de 🧰 Données avec coordonnées · ✗ au-delà de 2 000 points, il faut choisir une zone ou une année'))}</p>
             <button type="button" class="button small" data-cq-go>${esc(i18n('Prendre ces données'))}</button><p class="muted cq-hint">${esc(i18n('Rien n’est pris tant que tu ne cliques pas.'))}</p><p class="c2-msg" data-cq-msg role="status"></p></div></div>`,
        bind: (box, io) => {
            let kind = 'list', pick = '';
            const show = () => box.querySelectorAll('[data-pp-part]').forEach(p => { p.hidden = p.dataset.ppPart !== kind; });
            box.querySelectorAll('[data-pp-kind]').forEach(r => r.addEventListener('change', () => { if (r.checked) { kind = r.value; show(); if (kind === 'basket') baskets(); } }));
            const inst = box.querySelector('[data-pp-inst]'), hostP = box.querySelector('[data-pp-picker]');
            const onPick = async d => { pick = d.id; inst.textContent = ''; const st = await (E()?.installState ? E().installState(d) : {ok: true}); if (pick !== d.id || !inst.isConnected) return;
                if (st.err) inst.textContent = '⚠ ' + st.err;
                else if (!st.ok) inst.innerHTML = `<span class="ld-tag">📦 ${esc(i18n('à installer'))}</span> ${esc(i18n('« {name} » n’est pas encore sur cet ordinateur.', {name: i18n(d.label)}))} <button type="button" class="button small secondary" data-pp-install="${esc(d.id)}"${kiosk() ? ` disabled title="${esc(i18n('Mode consultation : on regarde seulement.'))}"` : ''}>📦 ${esc(i18n('L’installer'))}</button>`;
                else inst.textContent = '✓ ' + i18n('« {name} » est installée.', {name: i18n(d.label)}); };
            if (ext.dataListPicker && hostP) ext.dataListPicker(hostP, {compact: true, filter: d => LD.geoLists().includes(d), onPick});
            box.addEventListener('click', e => { const b = e.target.closest('[data-pp-install]'); if (!b || kiosk()) return; e.preventDefault(); E()?.open?.(b.dataset.ppInstall); });
            let bLoaded = false;
            const baskets = async () => { if (bLoaded) return; bLoaded = true; const s = box.querySelector('[data-pp-basket]');
                try { const r = await A().api('cx_basket', {}); const L = (r.baskets || []).filter(b => !Number(b.archived)); s.innerHTML = L.length ? L.map(b => `<option value="${Number(b.id)}">${esc(b.name || i18n('Panier'))} (${Number(b.n) || 0})</option>`).join('') : `<option value="">${esc(i18n('Aucun panier'))}</option>`; }
                catch (e) { s.innerHTML = `<option value="">${esc('⚠ ' + (e.message || e))}</option>`; } };
            bindGo(box, async () => {
                const fam = await famEvents().catch(() => ({pl: [], all: [], anc: []}));
                let rows = [], label = '', srcs = [], preset = '';
                if (kind === 'preset') { preset = val(box, 'preset') || 'cap'; rows = presetRows(preset); label = i18n(PRESETS[preset].label); }
                else if (kind === 'mine') { const r = parseMine(box.querySelector('[data-pp-mine]')?.value, fam); if (!r.rows.length) throw new Error(i18n('Écris au moins un point : nom ; latitude ; longitude.')); rows = r.rows; label = i18n('mes points');
                    if (r.bad.length) A()?.toast?.(i18n('Pas compris : {list}', {list: r.bad.slice(0, 5).join(' · ')}), 'warning'); srcs = [{label: i18n('mes points'), url: ''}]; }
                else {
                    let src;
                    if (kind === 'fam') src = {kind, pop: val(box, 'pop') || 'all', ev: 'births,marriages,deaths,residences'};
                    else if (kind === 'pers') { const pid = pickedId(box, 'ppp') || startId(); if (!pid) throw new Error(i18n('Choisis d’abord une personne.')); src = {kind, pid}; }
                    else if (kind === 'list') { if (!pick) throw new Error(i18n('Choisis d’abord une donnée.')); src = {kind, id: pick}; }
                    else { const id = Number(box.querySelector('[data-pp-basket]')?.value) || 0; if (!id) throw new Error(i18n('Choisis d’abord un panier.')); src = {kind, id}; }
                    const r = await LD.loadSource(src); rows = r.rows.map(x => ({...x, color: ''})); label = r.label; srcs = r.srcs;
                }
                if (!rows.length) throw new Error(i18n('Aucun lieu avec une position pour ce choix.'));
                const s = io.spec(); s.rows = rows; s.srcs = srcs; s.fam = fam;
                s.o = {...(s.o || {}), preset, dsLabel: label, year: '', hbLoupeAt: '', hbPins: []};
                io.apply(s);
                return pl(rows.length, 'point') + (rows.length > MAXP ? ' — ' + i18n('plus de {max} : choisis une zone ou une année dans les réglages.', {max: fmt(MAXP)}) : '');
            });
        },
    };

    /* ═════════ L'exemple (familles inventées : MAZAUD, LACOMBE, DURAND, VALOMBRE) ═════════ */
    function sample() {
        let a = 7; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647, g = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return u / 6 - .5; };
        const NM = ['Combes', 'Le Puy-Haut', 'Valombre', 'La Sagne', 'Mazaud-Bas', 'Lacombe', 'Durandie', 'Les Fraux', 'Saint-Ours', 'Pradel', 'Rochebrune', 'Le Gué'];
        const pls = [], all = [], anc = [];
        [[1.4, 45.8, 180, 2.2], [3.0, 45.7, 90, 2], [2.35, 48.86, 60, .8], [-.6, 44.8, 25, 1.5], [5.4, 43.4, 15, 1.5]].forEach(([lo, la, n, sp]) => { for (let i = 0; i < n; i++) {
            const lat = Math.round((la + g() * sp * 1.4) * 100) / 100, lon = Math.round((lo + g() * sp * 2) * 100) / 100, k = pls.length; pls.push([lat, lon, `${NM[k % NM.length]}${k >= NM.length ? ' ' + (1 + Math.floor(k / NM.length)) : ''}`]);
            const y = 1700 + Math.floor(rnd() * 220); all.push([k, y, 1]); if (k % 3 === 0) anc.push([k, y, 1]); } });
        return {o: {preset: '', zone: 'fr', dsLabel: i18n('des villes choisies (exemple)'), ...saved()}, rows: [['Limoges', 45.8336, 1.2611], ['Clermont-Ferrand', 45.7772, 3.087], ['Paris', 48.8566, 2.3522], ['Bordeaux', 44.8378, -.5792], ['Lyon', 45.764, 4.8357]].map(([name, lat, lon]) => ({name, lat, lon, from: '', to: '', color: ''})),
            fam: {pl: pls, all, anc}, srcs: [{label: i18n('Exemple inventé (familles MAZAUD, LACOMBE, DURAND, VALOMBRE).'), url: ''}]};
    }

    /* ═════════ Les réglages : d'abord l'essentiel, puis « ⚙️ Réglages avancés ▸ » ═════════ */
    const DEFS = {hbLoupe: false, hbTop: false, hbPhrase: false, hbPoster: false, hbDark: true};
    const adv = s => s.o?.adv === true;
    const pro = (yes, no) => `<small class="ui-hint pp-pro">✓ ${esc(i18n(yes))} · ✗ ${esc(i18n(no))}</small>`;
    const PRO = {
        preset: ['toute liste de 🧰 Données avec coordonnées (dans « Depuis l’app »)', 'au-delà de 2 000 points, il faut choisir une zone ou une année'],
        fam: ['tous les lieux où la famille a vécu', 'une branche très nombreuse quelque part pèse lourd'], anc: ['seulement ta lignée directe', 'moins d’événements : des parts plus fragiles'],
        pop: ['chiffres de la Statistique générale de la France, déjà dans l’app', 'par département seulement, de 1801 à 1921'],
        km: ['simple et rapide', 'ne voit ni les montagnes ni les rivières'], walk: ['la pente compte (loi de Tobler)', 'demande la carte du relief ; plus lent'],
        year: ['seulement ce qui existait cette année-là', 'un point sans date est toujours gardé'], zone: ['une zone coupe la carte à son contour et réduit le nombre de points', 'ce qui est hors de la zone ne compte plus'],
        pal: ['des zones voisines n’ont jamais la même couleur', 'au-delà de 12 points, une couleur sert à plusieurs zones éloignées'], era: ['les frontières de l’année choisie', 'tracé simplifié ; avant 1816, des cartes anciennes'],
        labels: ['les noms des plus grandes parts sur la carte', 'trop de noms se chevauchent'], dots: ['on voit où la famille vivait', 'beaucoup de points cachent les couleurs']};
    const popWhy = () => { if (typeof document === 'undefined') return; document.querySelectorAll('[data-pp-countui]').forEach(el => { const s = el.closest('.h-dg-opthtml'); if (!s) return; const v = el.querySelector('select')?.value || 'fam'; const tmp = document.createElement('div'); tmp.innerHTML = countHtml({o: {count: v}}); const nw = tmp.firstElementChild; if (nw) el.replaceWith(nw); }); };
    const countHtml = spec => {
        const v = countOf(spec.o || {}), ok = !!POPS?.ok, why = POPS === null ? i18n('Je regarde si les chiffres du recensement sont là…') : ok ? '' : POPS.err;
        return `<div data-pp-countui><label>${esc(i18n('Les pourcentages comptent'))}<select data-opt="count">${[['fam', 'La famille (naissances, mariages, décès, résidences)'], ['anc', 'Seulement mes ancêtres'], ['pop', 'Les habitants (recensements 1801-1921)']].map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}${k === 'pop' && !ok ? ' disabled' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>${pro(...PRO[v])}${why ? `<small class="ui-hint" data-pp-why>${esc(why)}</small>` : ''}</div>`;
    };
    const measureHtml = spec => {
        const st = KIT.RELIEF.state, ok = !!st?.installed, v = spec.o?.measure === 'walk' ? 'walk' : '';
        const why = st === null ? i18n('Je regarde si la carte du relief est installée…') : ok ? '' : i18n('À pied avec la pente demande la carte du relief : elle vient avec la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois). Rien n’est cherché sur Internet.');
        return `<label>${esc(i18n('Mesurer'))}<select data-opt="measure">${[['', 'À vol d’oiseau'], ['walk', 'À pied, avec la pente (si le relief est installé)']].map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}${k && !ok ? ' disabled' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>${pro(...PRO[v || 'km'])}${why ? `<small class="ui-hint" data-pp-mwhy>${esc(why)}</small>` : ''}`;
    };
    const yearHtml = spec => { const r = yearRange(spec); if (!r || spec.o?.yearOn === false) return ''; const y = yearOfSpec(spec);
        return `<label class="ld-year">${esc(i18n('À l’année'))} <output>${y ?? esc(i18n('toutes'))}</output><input type="range" data-opt="year" min="${r[0]}" max="${r[1]}" step="1" value="${y ?? r[1]}"></label>${pro(...PRO.year)}`; };
    const groups = () => { const g = KIT.groupsZone(); if (g[0]) g[0][1].unshift(['fr', i18n('La France (métropole)')]); return g; };
    const OPTIONS = [REC,
        C('preset', 'Le plus proche de quoi ?', 'select', {choices: [['', 'La donnée prise dans « Depuis l’app »'], ['cap', 'Les capitales (Paris et ses voisines)'], ['vil', 'Les grandes villes (France)']]}),
        C('presetPro', '', 'html', {html: () => pro(...PRO.preset)}),
        C('countUi', '', 'html', {html: countHtml}), C('count', 'Les pourcentages comptent', 'select', {choices: [['fam', 'La famille'], ['anc', 'Seulement mes ancêtres'], ['pop', 'Les habitants']], when: () => false}),
        C('measureUi', '', 'html', {html: measureHtml}), C('measure', 'Mesurer', 'select', {choices: [['', 'À vol d’oiseau'], ['walk', 'À pied, avec la pente']], when: () => false}),
        C('yearOn', 'Seulement ce qui existait à l’année choisie', 'check', {def: true, when: s => !!yearRange(s)}),
        C('yearUi', '', 'html', {html: yearHtml}), C('year', 'À l’année', 'range', {min: 1000, max: 2100, step: 1, when: () => false}),
        C('zone', 'Zone', 'select', {groups, search: 'Chercher un département, une région, un pays…', choices: [['', 'Autour des lieux de la famille'], ['pts', 'Autour des points de la donnée'], ['fr', 'La France (métropole)']]}),
        C('zonePro', '', 'html', {html: () => pro(...PRO.zone)}),
        C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false}),
        C('pal', 'Couleurs des zones', 'select', {when: adv, choices: [['', 'Vives'], ['douce', 'Douces'], ['gris', 'Gris (pour imprimer)'], ['perso', 'Mes couleurs…']]}),
        C('palPro', '', 'html', {html: s => (adv(s) ? pro(...PRO.pal) : '')}),
        ...Array.from({length: NCOL}, (_, i) => C('c' + (i + 1), i18n('Couleur {n}', {n: String(i + 1)}), 'color', {def: PALS[''][i], when: s => adv(s) && s.o?.pal === 'perso'})),
        C('opacity', 'Force des couleurs', 'range', {min: .15, max: 1, step: .05, def: .85, when: adv}),
        C('bigTitle', 'La phrase en grand au-dessus de la carte', 'check', {def: true, when: adv}),
        C('labels', 'Noms sur la carte', 'select', {when: adv, choices: [['', 'Les plus grandes parts'], ['all', 'Tous'], ['none', 'Aucun']]}), C('labelsPro', '', 'html', {html: s => (adv(s) ? pro(...PRO.labels) : '')}),
        C('dots', 'Les petits points de la famille', 'check', {def: true, when: adv}), C('dotsPro', '', 'html', {html: s => (adv(s) ? pro(...PRO.dots) : '')}),
        C('sites', 'Montrer les points choisis', 'check', {def: true, when: adv}),
        C('era', 'Les frontières de l’époque', 'check', {def: false, when: adv}), C('eraPro', '', 'html', {html: s => (adv(s) ? pro(...PRO.era) : '')}),
        C('census', 'Recensement (vide = le plus proche de l’année choisie)', 'select', {when: s => adv(s) && countOf(s.o || {}) === 'pop', choices: [['', 'Le plus proche'], ...[1801, 1821, 1831, 1841, 1851, 1856, 1861, 1866, 1872, 1876, 1881, 1886, 1891, 1896, 1901, 1906, 1911, 1921].map(y => [String(y), String(y)])]}),
        ...HB.options({defs: DEFS, topLabel: 'Classement « les 5 plus grandes parts »', loupeLabel: 'Loupe sur la plus grande part (ou un point choisi d’un clic)'}).map(x => ({...x, when: s => adv(s) && (!x.when || x.when(s))})),
        ...mapOpts.filter(x => x.k !== 'fit').map(x => ({...x, when: s => adv(s) && (!x.when || x.when(s))})),
        C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND, when: adv}), C('borderColor', 'Couleur des limites', 'color', {def: '#cfcabe', when: adv})];

    P2.add('nearestmap', {icon: '🗺', label: 'Le plus proche de… (la zone de chaque point)', render: GC.remember(nearestmap), legend: 'bottom', resolve, afterDraw, multi: false, multiWhy: 'Une seule donnée à la fois : chaque point a sa zone.',
        help: 'La carte coupée en zones : chaque zone est la partie plus proche d’un point choisi (une gare, une église, une capitale…) que de tous les autres. La légende donne la part de la famille, des ancêtres ou des habitants dans chaque zone.',
        grids: [{key: 'rows', label: 'Les points (un par ligne)', cols: [C('name', 'Nom'), C('lat', 'Latitude', 'number', {ph: '45.8336'}), C('lon', 'Longitude', 'number', {ph: '1.2611'}), C('from', 'Depuis (année)', 'text', {ph: '1850'}), C('to', 'Jusqu’à (année)', 'text', {ph: '1938'}), C('color', 'Couleur', 'color')]}],
        options: OPTIONS, sample, fromApp, describe: spec => i18n('Le plus proche de… : {n}.', {n: pl(ptsOf(spec).length, 'point')})});

    if (typeof document !== 'undefined') {
        const css = `.pp-app textarea{width:100%;max-width:100%;box-sizing:border-box;font:inherit;border:2px solid var(--ink,#111);border-radius:0;padding:6px}.pp-app [data-pp-picker]{max-height:340px;overflow:auto;border:2px solid var(--ink,#111);padding:6px;margin-bottom:6px}
.pp-pro{display:block;overflow-wrap:anywhere;margin:2px 0 6px}.pp-app .pp-pro{font-size:.85em}`;
        const put = () => { if (document.getElementById('pp-css') || !document.head) return; const st = document.createElement('style'); st.id = 'pp-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    // « Graphique » : des points de départ tout prêts dans « Depuis l'app » (heritage-diagram-graphique.js)
    const PANEL = [['Le plus proche d’une donnée (gares, églises…)', {'[data-pp-kind]': ['list']}], ['Le plus proche des lieux de mes ancêtres', {'[data-pp-kind]': ['fam'], '[data-cq="pop"]': 'anc'}],
        ['Le plus proche des capitales', {'[data-pp-kind]': ['preset'], '[data-cq="preset"]': 'cap'}], ['Le plus proche des grandes villes', {'[data-pp-kind]': ['preset'], '[data-cq="preset"]': 'vil'}]];
    const presets = () => { const G = ext.diagramGraphique; if (G?.PANELS && !G.PANELS.nearestmap) G.PANELS.nearestmap = PANEL.map(([l, set]) => [i18n(l), set]); };
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);
    ext.diagramPlusProche = {core, PRESETS, sample, ptsOf, parseMine, famEvents, popReady, bordReady, KIND: 'nearestmap', MAXP};
})();
