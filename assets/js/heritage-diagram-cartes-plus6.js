/* LCNDA — 🗺️ Cartes en plus (vague 6) : les ANAMORPHOSES, dans Graphiques → Diagrammes → Nouveau diagramme → Cartes.
 *  🌀 anamorph   — Anamorphose (formes étirées) : carte contiguë (Dougenik, Chrisman, Niemeyer 1985, « rubber sheet ») ;
 *                  les zones restent collées et reconnaissables, leur surface devient proportionnelle au chiffre choisi
 *                  (naissances, décès, mariages, personnes… pris dans « 📊 Partir des données » comme la carte colorée).
 *                  Curseur « Déformation » 0 % → 100 % (de la vraie carte à l'anamorphose) : sous l'aperçu ET en réglage
 *                  (o.morph), l'export est donc le même dessin. Écart moyen des surfaces écrit sous la carte.
 *  🔻 olsonmap   — Anamorphose (formes réduites sur place) : Olson (1976), non contiguë ; chaque zone garde sa forme exacte,
 *                  réduite autour de son centre pour que sa surface suive le chiffre (la plus remplie garde sa taille),
 *                  la vraie carte pâle derrière.
 *  ⏱️ travelmap — Anamorphose par le temps de trajet : depuis un village, chaque lieu de la famille est poussé sur sa
 *                  direction pour que sa distance au centre suive le temps de trajet de l'époque (à pied, à cheval,
 *                  en diligence, en train après sa date) ; temps APPROXIMATIFS (à vol d'oiseau + un quart pour les détours) ;
 *                  cercles 1 h, ½ journée, 1 jour…
 * Niveaux : départements, régions, provinces, cantons, pays (pas les communes : trop de zones). Tout passe par drawBase
 * (heritage-diagram-cartes.js) : pour 🌀 et 🔻 les polygones déformés SONT les zones du fond ; le fond choisi dans
 * ⚙️ Personnaliser (heritage-diagram-fond-carte.js) reste, sauf les tuiles sous une carte étirée (elles ne tomberaient plus
 * juste : fond simple à la place, et c'est écrit). Calculs gardés en mémoire (mêmes zones, mêmes chiffres : pas refaits).
 * Les données de l'app : celles de la carte colorée (🌀, 🔻) et de la carte en points (⏱️) — jamais un vivant ni une fiche
 * confidentielle (filtrés côté serveur). Test : tests/test-diagramme-cartes-plus6.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const P2 = window.LCNDA_EXT?.diagramCartesPlus2; if (!P2) return;
    const {T, esc, num, clamp, r1, r2, rows, str, C, pl, tip, opt, optN, KM, bases, frame, locate, missing, emptyMsg, fold, REC, i18n, ext, GC, DR, color} = P2.H;
    const K = DR.KINDS;
    const NF = [0, 1].map(d => new Intl.NumberFormat('fr-FR', {maximumFractionDigits: d})), fmt = (n, d = 0) => NF[d ? 1 : 0].format(Number(n) || 0);
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const contrast = c => { const m = String(c).match(/^#([0-9a-f]{6})$/i); if (!m) return '#1d1d1f'; const [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#1d1d1f' : '#ffffff'; };
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : .55), 0) * fs;
    let seq = 0;

    /* ═════════ La géométrie (fonctions pures, essayées par le test) ═════════ */
    /** une clé de sommet → un nombre (même sommet, même nombre : deux zones voisines gardent ou enlèvent les mêmes points) */
    const hashKey = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    /** le maillage : les sommets une seule fois (une limite commune = les mêmes sommets pour les deux zones), projetés à l'écran.
     *  budget : au plus ~ ce nombre de sommets (on en garde un sur k, toujours les nœuds où trois zones se touchent). */
    function meshOf(zones, P, {budget = 0} = {}) {
        const ringsOf = r => { let n = r.length / 2; if (n > 1 && r[0] === r[2 * n - 2] && r[1] === r[2 * n - 1]) n--; return n; };
        let total = 0; zones.forEach(z => z.polys.forEach(pp => pp.forEach(r => { total += ringsOf(r); })));
        const k = budget > 0 ? Math.max(1, Math.ceil(total * .55 / budget)) : 1;
        const key = (r, i) => r[2 * i] + ',' + r[2 * i + 1];
        let nodes = null;
        if (k > 1) { // les nœuds : un sommet dont les voisins ne sont pas deux (là où une limite commence ou finit)
            const nb = new Map();
            zones.forEach(z => z.polys.forEach(pp => pp.forEach(r => { const n = ringsOf(r); for (let i = 0; i < n; i++) { const a = key(r, i); let s = nb.get(a); if (!s) nb.set(a, s = new Set()); s.add(key(r, (i + n - 1) % n)); s.add(key(r, (i + 1) % n)); } })));
            nodes = new Set(); nb.forEach((s, a) => { if (s.size !== 2) nodes.add(a); });
        }
        const idx = new Map(), xs = [], keys = [];
        const at = a => { let i = idx.get(a); if (i !== undefined) return i; const [lo, la] = a.split(',').map(Number), p = P(lo, la); if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) { idx.set(a, -1); return -1; } i = keys.length; keys.push(a); xs.push(p[0], p[1]); idx.set(a, i); return i; };
        const out = [];
        zones.forEach(z => {
            const polys = z.polys.map(pp => pp.map(r => {
                const n = ringsOf(r); let list = [];
                for (let i = 0; i < n; i++) { const a = key(r, i); if (k === 1 || nodes.has(a) || hashKey(a) % k === 0) list.push(a); }
                if (list.length < 4) { list = []; for (let i = 0; i < n; i++) list.push(key(r, i)); } // un petit anneau (île) : gardé entier
                const R = []; list.forEach(a => { const i = at(a); if (i >= 0 && R[R.length - 1] !== i) R.push(i); });
                if (R.length > 1 && R[0] === R[R.length - 1]) R.pop();
                return Int32Array.from(R);
            }).filter(R => R.length >= 3)).filter(pp => pp.length);
            if (polys.length) out.push({z, polys});
        });
        return {xy: Float64Array.from(xs), keys, zones: out, k};
    }
    function ringArea(xy, R) { let s = 0; for (let i = 0, n = R.length; i < n; i++) { const a = R[i] * 2, b = R[(i + 1) % n] * 2; s += xy[a] * xy[b + 1] - xy[b] * xy[a + 1]; } return s / 2; }
    /** surface (trous enlevés) et centre de gravité d'une zone du maillage */
    function zoneGeom(xy, m) {
        let A = 0, sx = 0, sy = 0, sa = 0, mx = 0, my = 0, mn = 0;
        for (const pp of m.polys) {
            let a = Math.abs(ringArea(xy, pp[0])); for (let h = 1; h < pp.length; h++) a -= Math.abs(ringArea(xy, pp[h])); A += Math.max(0, a);
            const R = pp[0], n = R.length; let cx = 0, cy = 0, s2 = 0;
            for (let i = 0; i < n; i++) { const p = R[i] * 2, q = R[(i + 1) % n] * 2, c = xy[p] * xy[q + 1] - xy[q] * xy[p + 1]; s2 += c; cx += (xy[p] + xy[q]) * c; cy += (xy[p + 1] + xy[q + 1]) * c; mx += xy[p]; my += xy[p + 1]; mn++; }
            if (Math.abs(s2) > 1e-12) { const w = Math.abs(s2); sx += cx / (3 * s2) * w; sy += cy / (3 * s2) * w; sa += w; }
        }
        return sa > 0 ? {A, cx: sx / sa, cy: sy / sa} : {A, cx: mx / Math.max(1, mn), cy: my / Math.max(1, mn)};
    }
    const areasOf = (xy, mesh) => mesh.zones.map(m => zoneGeom(xy, m));
    /** l'écart moyen (en %) entre la part de surface de chaque zone et la part voulue ; only : les zones comptées (celles qui ont un chiffre) */
    function errorOf(xy, mesh, target, only = null) {
        const G = areasOf(xy, mesh), TA = G.reduce((a, g) => a + g.A, 0) || 1, TT = target.reduce((a, v) => a + v, 0) || 1;
        let s = 0, n = 0; G.forEach((g, j) => { if (only && !only[j]) return; const want = target[j] / TT; if (want <= 0) return; s += Math.abs(g.A / TA - want) / want; n++; });
        return n ? s / n * 100 : 0;
    }
    /** Dougenik, Chrisman et Niemeyer (1985) : à chaque passe, chaque zone pousse (ou tire) tous les sommets depuis son centre,
     *  d'autant plus qu'elle est loin de la surface voulue ; target : la surface voulue (relative) de chaque zone */
    function dcn(mesh, target, passes = 10) {
        const xy = Float64Array.from(mesh.xy), nz = mesh.zones.length, nv = xy.length / 2;
        const cx = new Float64Array(nz), cy = new Float64Array(nz), rad = new Float64Array(nz), mass = new Float64Array(nz);
        const TT = target.reduce((a, v) => a + v, 0); if (!nz || !(TT > 0)) return xy;
        for (let it = 0; it < passes; it++) {
            const G = areasOf(xy, mesh), TA = G.reduce((a, g) => a + g.A, 0); if (!(TA > 0)) break;
            let err = 0;
            for (let j = 0; j < nz; j++) {
                const A = Math.max(G[j].A, 1e-9), D = Math.max(target[j] * TA / TT, 1e-9);
                cx[j] = G[j].cx; cy[j] = G[j].cy; rad[j] = Math.sqrt(A / Math.PI); mass[j] = Math.sqrt(D / Math.PI) - rad[j];
                err += Math.max(A, D) / Math.min(A, D);
            }
            const frf = 1 / (1 + err / nz);
            for (let i = 0; i < nv; i++) {
                const x = xy[2 * i], y = xy[2 * i + 1]; let dx = 0, dy = 0;
                for (let j = 0; j < nz; j++) {
                    const ex = x - cx[j], ey = y - cy[j], d = Math.sqrt(ex * ex + ey * ey); if (d < 1e-9) continue;
                    const r = rad[j], F = d > r ? mass[j] * r / d : mass[j] * (d * d) / (r * r) * (4 - 3 * d / r);
                    dx += F * ex / d; dy += F * ey / d;
                }
                if (Number.isFinite(dx) && Number.isFinite(dy)) { xy[2 * i] = x + dx * frf; xy[2 * i + 1] = y + dy * frf; }
            }
        }
        return xy;
    }
    /** tout tient dans le cadre (une seule mise à l'échelle : les rapports de surface ne changent pas) */
    function fitInto(xy, w, h, pad = 4) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < xy.length; i += 2) { if (xy[i] < x0) x0 = xy[i]; if (xy[i] > x1) x1 = xy[i]; if (xy[i + 1] < y0) y0 = xy[i + 1]; if (xy[i + 1] > y1) y1 = xy[i + 1]; }
        if (!Number.isFinite(x0) || (x0 >= pad && y0 >= pad && x1 <= w - pad && y1 <= h - pad)) return xy;
        const s = Math.min(1, (w - 2 * pad) / Math.max(1e-9, x1 - x0), (h - 2 * pad) / Math.max(1e-9, y1 - y0)), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        for (let i = 0; i < xy.length; i += 2) { xy[i] = w / 2 + (xy[i] - mx) * s; xy[i + 1] = h / 2 + (xy[i + 1] - my) * s; }
        return xy;
    }
    /** de la vraie carte (t = 0) à l'anamorphose (t = 1), sommet par sommet */
    function morph(a, b, t) { if (t <= 0) return Float64Array.from(a); if (t >= 1) return Float64Array.from(b); const out = new Float64Array(a.length); for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; }
    /** Olson : chaque zone mise à l'échelle autour de son centre, surface ∝ valeur. by = 'value' : la zone au plus grand chiffre
     *  garde sa taille (une petite zone très remplie peut alors déborder) ; by = 'dense' : la plus remplie pour sa surface garde
     *  sa taille (aucune ne grandit) */
    function olson(mesh, values, by = 'value') {
        const G = areasOf(mesh.xy, mesh), dens = G.map((g, j) => (values[j] > 0 && g.A > 0 ? values[j] / g.A : 0));
        let ref = -1; values.forEach((v, j) => { if (v > 0 && G[j].A > 0 && (ref < 0 || (by === 'dense' ? dens[j] > dens[ref] : v > values[ref]))) ref = j; });
        const dref = ref >= 0 ? dens[ref] : 0;
        return mesh.zones.map((m, j) => {
            const s = dref > 0 ? Math.sqrt(dens[j] / dref) : 0, {cx, cy} = G[j];
            const polys = m.polys.map(pp => pp.map(R => { const r = new Float64Array(R.length * 2); for (let i = 0; i < R.length; i++) { r[2 * i] = cx + (mesh.xy[2 * R[i]] - cx) * s; r[2 * i + 1] = cy + (mesh.xy[2 * R[i] + 1] - cy) * s; } return r; }));
            return {s, cx, cy, A0: G[j].A, polys, ref: j === ref};
        });
    }
    /** l'aire d'une zone donnée en anneaux écran [Float64Array x,y,…] (trous enlevés) */
    const flatArea = polys => polys.reduce((t, pp) => { const ar = r => { let s = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; s += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; } return Math.abs(s / 2); }; let a = ar(pp[0]); for (let h = 1; h < pp.length; h++) a -= ar(pp[h]); return t + Math.max(0, a); }, 0);
    /** l'écran → longitude, latitude ; deux pas de Newton corrigent les projections dont l'inverse est approché (Robinson) */
    function unproject(pr, x, y) {
        let [lo, la] = pr.inv(x, y);
        for (let k = 0; k < 3; k++) {
            const p = pr.p(lo, la), ex = p[0] - x, ey = p[1] - y; if (!Number.isFinite(ex) || Math.abs(ex) + Math.abs(ey) < 1e-4) break;
            const h = 1e-5, px = pr.p(lo + h, la), py = pr.p(lo, la + h), a = (px[0] - p[0]) / h, b = (py[0] - p[0]) / h, c = (px[1] - p[1]) / h, d = (py[1] - p[1]) / h, det = a * d - b * c;
            if (!det || !Number.isFinite(det)) break; lo -= (d * ex - b * ey) / det; la -= (a * ey - c * ex) / det;
        }
        return [lo, la];
    }
    /** un fond « à la manière » de heritage-diagram-cartes.js (zones en longitude, latitude) : drawBase le dessine comme les autres */
    function fakeBase(id, list) {
        const zones = list.map(({src, polys, extra}, i) => {
            let b = [Infinity, Infinity, -Infinity, -Infinity];
            polys.forEach(pp => pp.forEach(r => { for (let k = 0; k < r.length; k += 2) { if (!Number.isFinite(r[k])) continue; if (r[k] < b[0]) b[0] = r[k]; if (r[k] > b[2]) b[2] = r[k]; if (r[k + 1] < b[1]) b[1] = r[k + 1]; if (r[k + 1] > b[3]) b[3] = r[k + 1]; } }));
            return {i, id: src.id, name: src.name, alt: [], parent: src.parent, label: src.label, outre: false, old: false, polys, bbox: b, src, ...(extra || {})};
        });
        return {id, name: id, attr: '', zones, index: new Map(), dupNames: new Set(), communes: false, lines: [], byName: new Map(), byAlt: new Map(), country: [], view: null};
    }
    /** anneaux écran (indices du maillage) → anneaux en degrés, fermés */
    const ringsLL = (m, ll) => m.polys.map(pp => pp.map(R => { const r = new Float64Array(R.length * 2 + 2); for (let i = 0; i < R.length; i++) { r[2 * i] = ll[2 * R[i]]; r[2 * i + 1] = ll[2 * R[i] + 1]; } r[2 * R.length] = r[0]; r[2 * R.length + 1] = r[1]; return r; }));
    const llOf = (pr, xy) => { const ll = new Float64Array(xy.length); for (let i = 0; i < xy.length; i += 2) { const [lo, la] = unproject(pr, xy[i], xy[i + 1]); ll[i] = lo; ll[i + 1] = la; } return ll; };

    /* ── le temps de trajet (approximatif) ── */
    const DETOUR = 1.25, DAY = 10; // un quart de plus pour les détours de la route ; une journée = 10 h de route
    const MODES = {pied: {kmh: 4.5, wait: 0, color: '#8c6d31', label: 'À pied'}, cheval: {kmh: 8, wait: 0, color: '#c0612b', label: 'À cheval'}, diligence: {kmh: 10, wait: .5, color: '#7b4fb0', label: 'En diligence'}, train: {kmh: 35, wait: 1, color: '#1f6fd1', label: 'En train'}};
    const COACH_YEAR = 1775; // les « turgotines » : des diligences sur les grandes routes
    /** le moyen de l'époque : le choix du réglage, ou selon l'année (à pied, diligence, puis train après sa date) */
    function modeFor(o, year) {
        const m = opt(o, 'mode', ''); if (MODES[m]) return m;
        const y = Number.isFinite(year) ? year : optN(o, 'year', 1850, -3000, 3000), ty = optN(o, 'trainYear', 1860, 1820, 2000);
        return y >= ty ? 'train' : y >= COACH_YEAR ? 'diligence' : 'pied';
    }
    /** les heures pour faire km (à vol d'oiseau) : jamais plus long qu'à pied (pour aller au village d'à côté, on marche) */
    function travelHours(km, mode) {
        const road = Math.max(0, km) * DETOUR, walk = road / MODES.pied.kmh, M = MODES[mode] || MODES.pied;
        return road <= 0 ? 0 : Math.min(walk, M.wait + road / M.kmh);
    }
    /** chaque point poussé sur sa direction depuis le centre : distance = k × heures (la direction ne change pas) */
    function travelLayout(c, pts, k) {
        return pts.map(p => { const dx = p.x - c[0], dy = p.y - c[1], d = Math.hypot(dx, dy), ang = d > 1e-9 ? Math.atan2(dy, dx) : -Math.PI / 2, r = k * p.hours; return {...p, ang, r, nx: c[0] + r * Math.cos(ang), ny: c[1] + r * Math.sin(ang)}; });
    }
    const RINGS = [[1, '1 h'], [5, '½ journée'], [10, '1 jour'], [20, '2 jours'], [30, '3 jours'], [50, '5 jours'], [100, '10 jours'], [200, '20 jours']];
    const hoursText = t => t < 1 ? i18n('{n} min', {n: String(Math.max(5, Math.round(t * 12) * 5))}) : t < DAY ? i18n('{n} h', {n: fmt(Math.round(t * 2) / 2, 1)}) : i18n('{n} jours de route', {n: fmt(Math.round(t / DAY * 2) / 2, 1)});

    /* ═════════ Les zones, les chiffres, la mémoire des calculs ═════════ */
    const BAD_LEVEL = new Set(['com', 'par', 'cty']);
    const MAX_ZONES = 400;
    /** la carte, le fond, la projection (comme 🫧 la carte déformée : jamais les communes) */
    function setup(spec, W) {
        const o0 = spec.o || {}, o = BAD_LEVEL.has(GC.levelOf(o0)[0]) ? {...o0, level: ''} : o0, s2 = {...spec, o}, M = GC.MAPS[GC.mapOf(o)];
        if (o.frame === 'zone' && M.zoneBase) { const w0 = GC.needBases(s2, W, [M.zoneBase]); if (w0) return {wait: w0}; }
        const view = GC.viewOf(o), baseId = GC.baseIdOf(o, view), ctxId = GC.ctxIdOf(o, baseId, view);
        const wait = GC.needBases(s2, W, [baseId, ctxId]); if (wait) return {wait};
        const base = GC.loaded(baseId), ctx = ctxId ? GC.loaded(ctxId) : null;
        const pr = GC.fitProj(GC.projOf(o, view), view, W, clamp(num(o.height) || 2400, 120, 3000), !num(o.height)); pr.allOutre = true;
        const {byZone, missing: miss} = GC.joinRows(s2, base);
        const zones = base.zones.filter(z => (!z.outre || o.frame) && !(z.bbox[2] < view[0] || z.bbox[0] > view[2] || z.bbox[3] < view[1] || z.bbox[1] > view[3]));
        return {o, s2, base, ctx, pr, w: W, h: pr.h, byZone, miss, zones, view};
    }
    const MEM = new Map(); // clé → {mesh, orig, def, target, has, fb: Map(morph → fond)}
    const remember = (k, v) => { MEM.set(k, v); if (MEM.size > 14) MEM.delete(MEM.keys().next().value); return v; };
    /** les surfaces voulues : le chiffre ; sans chiffre : une petite taille (15 % de la moyenne) ou sa vraie taille */
    function targetsOf(mesh, byZone, keepSmall) {
        const vals = mesh.zones.map(m => { const e = byZone.get(m.z); return e && e.has && e.v > 0 ? e.v : 0; }), has = vals.map(v => v > 0);
        const pos = vals.filter(v => v > 0), mean = pos.length ? pos.reduce((a, v) => a + v, 0) / pos.length : 1;
        if (keepSmall) return {target: vals.map(v => (v > 0 ? v : mean * .15)), has, vals};
        const G = areasOf(mesh.xy, mesh), TA = G.reduce((a, g) => a + g.A, 0), A0 = G.reduce((a, g, j) => a + (has[j] ? 0 : g.A), 0), TV = pos.reduce((a, v) => a + v, 0) || 1;
        // les zones sans chiffre gardent leur vraie surface ; celles qui en ont se partagent le reste selon leur chiffre
        return {target: vals.map((v, j) => (has[j] ? v / TV * Math.max(TA - A0, TA * .05) : G[j].A)), has, vals};
    }
    function cartogramOf(S, passes, keepSmall) {
        const {pr, w, h, byZone, zones, base} = S;
        const sig = zones.map(z => { const e = byZone.get(z); return `${z.i}:${e && e.has ? r2(e.v) : ''}`; }).join(';');
        const key = `${base.id}|${pr.kind}|${pr.view.join(',')}|${Math.round(w)}x${Math.round(h)}|${passes}|${keepSmall ? 1 : 0}|${hashKey(sig)}`;
        let e = MEM.get(key); if (e) { MEM.delete(key); MEM.set(key, e); return e; }
        const t0 = Date.now();
        const mesh = meshOf(zones, (lo, la) => pr.p(lo, la), {budget: Math.max(1500, Math.floor(60e6 / Math.max(1, zones.length) / Math.max(1, passes)))});
        const {target, has, vals} = targetsOf(mesh, byZone, keepSmall);
        const def = fitInto(dcn(mesh, target, passes), w, h, 4);
        e = remember(key, {key, id: 'ana' + (++seq), mesh, orig: mesh.xy, def, target, has, vals, ms: Date.now() - t0, fb: new Map()});
        return e;
    }
    /** le fond déformé à t (0 → 1) : gardé (le curseur repasse souvent par les mêmes valeurs) */
    function deformedBase(e, pr, t) {
        const k = Math.round(t * 100); let fb = e.fb.get(k); if (fb) return fb;
        const xy = morph(e.orig, e.def, k / 100), ll = llOf(pr, xy);
        fb = {xy, base: fakeBase(`${e.id}m${k}`, e.mesh.zones.map((m, j) => ({src: m.z, polys: ringsLL(m, ll), extra: {j}})))};
        e.fb.set(k, fb); if (e.fb.size > 6) e.fb.delete(e.fb.keys().next().value);
        return fb;
    }

    /* ═════════ Ce qui est commun aux deux anamorphoses de zones ═════════ */
    const RAMP_CHOICES = [['', 'Oranges'], ['bleus', 'Bleus'], ['verts', 'Verts'], ['rouges', 'Rouges'], ['violets', 'Violets'], ['jaunerouge', 'Du jaune au rouge'], ['sepia', 'Sépia (ancien)'], ['gris', 'Gris']];
    const scaleFor = (o, vals) => (vals.length && o.colorBy !== 'one' ? GC.scaleOf(vals, {ramp: o.ramp || 'oranges', logScale: o.logScale !== false}) : null);
    const zoneTitle = (z, e, unit, series, extra = '') => {
        const code = z.id && !/^x-/.test(z.id) && fold(z.id) !== fold(z.name) ? ` (${z.id})` : '';
        return `${z.name}${code} : ${e && e.has ? fmt(e.v, 1) + (unit ? ' ' + unit : '') : i18n('sans chiffre')}${series ? ' — ' + series : ''}${extra}${e?.notes?.length ? '\n' + e.notes.join('\n') : ''}`;
    };
    /** les noms dans les zones (assez grandes pour les écrire) */
    function zoneLabels(o, fs, list) {
        if (o.labels === 'none') return '';
        const lf0 = fs * clamp(num(o.labelSize) || 1, .5, 2.5); let svg = '';
        list.filter(it => it.e && it.e.has).sort((a, b) => b.A - a.A).forEach(it => {
            const side = Math.sqrt(Math.max(0, it.A)), fz = Math.min(lf0 * .85, side * .28); if (fz < 6) return;
            const name = it.z.name, code = it.z.id && !/^x-/.test(it.z.id) ? it.z.id : '', lines = [];
            const nm = o.labels === 'value' ? '' : textW(name, fz) <= side * 1.1 ? name : code && textW(code, fz) <= side ? code : ''; if (nm) lines.push(nm);
            if (o.labels !== 'name' && side > fz * 2.4) lines.push(fmt(it.e.v, 1));
            const fc = contrast(it.fill); lines.forEach((s, i) => { svg += T(it.cx, it.cy + (i - (lines.length - 1) / 2) * fz * 1.12, s, {size: i ? fz * .9 : fz, anchor: 'middle', weight: i ? 400 : 700, fill: fc, halo: fc === '#ffffff' ? '' : 'rgba(255,255,255,.55)'}); });
        });
        return svg;
    }
    const closeMap = (base, ctx, w, h, fs) => `</g><text x="${r1(w - 4)}" y="${r1(h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#555" fill-opacity=".85">${esc(GC.attrOf(base, ctx))}</text><rect data-geo-hit="1" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`;
    const tooMany = (W, fs, n) => ({h: 80, svg: T(W / 2, 40, i18n('Trop de zones ({n}) : choisis un niveau moins détaillé (départements, régions, pays).', {n: String(n)}), {anchor: 'middle', size: fs, fill: '#a5552a'}), legend: [], desc: ''});
    /** une ligne de légende sous la carte (avec retour à la ligne simple) */
    const note = (x, y, s, fs, fill = '#555') => T(x, y, s, {size: fs * .8, fill});
    const tilesOn = o => { try { return !!ext.diagramFondCarte?.read(o).tile; } catch (_) { return false; } };

    /* ═════════ 🌀 Anamorphose (formes étirées) ═════════ */
    const morphOf = o => clamp(o.morph === '' || o.morph == null ? 100 : Number(o.morph), 0, 100);
    const pullOf = o => clamp(o.pull === '' || o.pull == null ? 100 : Number(o.pull), 0, 100) || 0;
    const shrinkOf = o => clamp(o.shrink === '' || o.shrink == null ? 100 : Number(o.shrink), 0, 100) || 0;
    function anamorph(spec, W, fs) {
        const S = setup(spec, W); if (S.wait) return S.wait;
        const {o, base, ctx, pr, w, h, byZone, miss, zones} = S;
        if (zones.length > MAX_ZONES) return tooMany(W, fs, zones.length);
        const passes = Math.round(optN(o, 'passes', 10, 4, 20)), keepSmall = o.keepSmall !== false, t = morphOf(o) / 100, uid = 'c6a' + (++seq);
        const unit = str(o.unit, 30), series = str(spec.series?.[0]?.name, 60);
        const e = cartogramOf(S, passes, keepSmall), D = deformedBase(e, pr, t);
        const err = errorOf(D.xy, e.mesh, e.target, e.has), G = areasOf(D.xy, e.mesh), TA = G.reduce((a, g) => a + g.A, 0) || 1, TT = e.target.reduce((a, v) => a + v, 0) || 1;
        const sc = scaleFor(o, e.vals.filter(v => v > 0)), one = color(o.shapeColor, '#e15759'), empty = color(o.emptyColor, '#dcd8cf');
        const fillOf = fz => { const j = fz.j, ez = byZone.get(fz.src), f = e.has[j] ? (sc ? sc.color(e.vals[j]) : one) : empty;
            return {fill: f, title: zoneTitle(fz.src, ez, unit, series, e.has[j] ? '\n' + i18n('Surface : {a} % de la carte (voulue : {b} %)', {a: fmt(G[j].A / TA * 100, 1), b: fmt(e.target[j] / TT * 100, 1)}) : '')}; };
        // les tuiles (relief, Cassini…) ne tombent plus juste sous une carte étirée : fond simple à la place
        const noTiles = t > 0 && tilesOn(o);
        const oB = {...o, borderColor: o.borderColor || '#ffffff', borderWidth: o.borderWidth || .7, ...(noTiles ? {mapBg: ''} : {})};
        const B = GC.drawBase({...S.s2, o: oB}, D.base, t > 0 ? null : ctx, pr, w, h, fillOf, uid);
        let svg = `<g data-geo-map="${uid}" data-ana="anamorph" data-ana-err="${r1(err)}" data-ana-morph="${Math.round(t * 100)}">${B.svg}<g clip-path="url(#${uid}c)">`;
        if (o.ghost === true && t > 0) { // le contour de la vraie carte, en pointillés
            let d = ''; e.mesh.zones.forEach(m => m.polys.forEach(pp => pp.forEach(R => { d += 'M' + Array.from(R, i => `${r1(e.orig[2 * i])} ${r1(e.orig[2 * i + 1])}`).join('L') + 'Z'; })));
            svg += `<path d="${d}" fill="none" stroke="#55606e" stroke-opacity=".55" stroke-width=".7" stroke-dasharray="3 3" pointer-events="none"/>`;
        }
        svg += zoneLabels(o, fs, e.mesh.zones.map((m, j) => ({z: m.z, e: byZone.get(m.z), A: G[j].A, cx: G[j].cx, cy: G[j].cy, fill: e.has[j] ? (sc ? sc.color(e.vals[j]) : one) : empty})));
        svg += closeMap(base, ctx, w, h, fs);
        let H = h; const nHas = e.has.filter(Boolean).length;
        if (o.legend !== 'none' && nHas) {
            H += fs * 1.2; svg += note(0, H, i18n('Surface proportionnelle : {what}. Écart moyen des surfaces : {err} % ({n} passes, déformation {m} %).', {what: series || unit || i18n('le chiffre'), err: fmt(err, 1), n: String(passes), m: String(Math.round(t * 100))}), fs);
            if (sc) { H += fs * 1.25; svg += note(0, H, i18n('{name} : de {lo} (clair) à {hi} (foncé)', {name: series || i18n('Couleur'), lo: fmt(sc.lo, 1), hi: fmt(sc.hi, 1)}), fs); }
            if (keepSmall && nHas < e.has.length) { H += fs * 1.25; svg += note(0, H, i18n('Les zones sans chiffre (en gris) gardent une petite taille.'), fs); }
        }
        if (noTiles) { H += fs * 1.25; svg += note(0, H, i18n('Fond en tuiles retiré : il ne tombe pas juste sous une carte étirée (fond simple à la place).'), fs, '#a5552a'); }
        if (miss.length && o.showMissing !== false) { H += fs * 1.3; svg += T(0, H, i18n('⚠ Pas trouvé sur ce fond : {list}', {list: miss.slice(0, 10).join(', ') + (miss.length > 10 ? '…' : '')}), {size: fs * .78, fill: '#a5552a'}); }
        if (!nHas) svg += emptyMsg(w, h, fs, 'Ajoute des zones et leurs chiffres (onglet Données ou « Partir des données »).');
        H += fs * .6;
        return {h: H, svg, legend: [], geo: {uid, pr, w, h}, desc: i18n('Anamorphose : {n} étirées selon leur chiffre (écart moyen {err} %).', {n: pl(nHas, 'zone'), err: fmt(err, 1)})};
    }

    /* ═════════ 🔻 Anamorphose (formes réduites sur place) ═════════ */
    function olsonmap(spec, W, fs) {
        const S = setup(spec, W); if (S.wait) return S.wait;
        const {o, base, ctx, pr, w, h, byZone, miss, zones} = S;
        if (zones.length > MAX_ZONES) return tooMany(W, fs, zones.length);
        const unit = str(o.unit, 30), series = str(spec.series?.[0]?.name, 60), uid = 'c6o' + (++seq);
        const sig = zones.map(z => { const e = byZone.get(z); return `${z.i}:${e && e.has ? r2(e.v) : ''}`; }).join(';');
        const by = o.sizeBy === 'dense' ? 'dense' : 'value', key = `O|${by}|${base.id}|${pr.kind}|${pr.view.join(',')}|${Math.round(w)}x${Math.round(h)}|${hashKey(sig)}`;
        let E = MEM.get(key);
        if (!E) {
            const mesh = meshOf(zones, (lo, la) => pr.p(lo, la)), vals = mesh.zones.map(m => { const e = byZone.get(m.z); return e && e.has && e.v > 0 ? e.v : 0; });
            const O = olson(mesh, vals, by), list = [];
            mesh.zones.forEach((m, j) => { if (!(vals[j] > 0) || !(O[j].s > 0)) return; list.push({src: m.z, polys: O[j].polys.map(pp => pp.map(r => { const ll = new Float64Array(r.length + 2); for (let i = 0; i < r.length; i += 2) { const [lo, la] = unproject(pr, r[i], r[i + 1]); ll[i] = lo; ll[i + 1] = la; } ll[r.length] = ll[0]; ll[r.length + 1] = ll[1]; return ll; })), extra: {j, scaled: true}}); });
            list.sort((a, b) => O[b.extra.j].A0 * O[b.extra.j].s ** 2 - O[a.extra.j].A0 * O[a.extra.j].s ** 2); // les grandes d'abord, les petites par-dessus
            E = remember(key, {mesh, vals, O, list, lists: new Map([[100, list]])});
        }
        // 🎞 « Réduction » (o.shrink, 0 → 100 %) : de la vraie taille (0 %) à la taille d'Olson (100 %) ; chaque valeur gardée (Studio d'animation)
        const kS = Math.round(shrinkOf(o)), sAt = j => 1 + (E.O[j].s - 1) * kS / 100;
        let list = E.lists.get(kS);
        if (!list) {
            list = E.list.map(it => { const j = it.extra.j, Oj = E.O[j], f = sAt(j) / Oj.s; return {...it, polys: Oj.polys.map(pp => pp.map(r => { const ll = new Float64Array(r.length + 2); for (let i = 0; i < r.length; i += 2) { const [lo, la] = unproject(pr, Oj.cx + (r[i] - Oj.cx) * f, Oj.cy + (r[i + 1] - Oj.cy) * f); ll[i] = lo; ll[i + 1] = la; } ll[r.length] = ll[0]; ll[r.length + 1] = ll[1]; return ll; }))}; });
            E.lists.set(kS, list); if (E.lists.size > 8) { const old = [...E.lists.keys()].find(x => x !== 100); E.lists.delete(old); }
        }
        const {mesh, vals, O} = E, ghost = o.ghost !== false, land = color(o.ghostColor, '#ecebe6');
        const fb = fakeBase('olson' + uid, [...(ghost ? mesh.zones.map((m, j) => ({src: m.z, polys: m.z.polys, extra: {j, ghost: true}})) : []), ...list]);
        const sc = scaleFor(o, vals.filter(v => v > 0)), one = color(o.shapeColor, '#e15759');
        const top = O.findIndex(x => x.ref);
        const fillOf = fz => fz.ghost ? {fill: land, title: ''} : {fill: sc ? sc.color(vals[fz.j]) : one, title: zoneTitle(fz.src, byZone.get(fz.src), unit, series, '\n' + i18n('{p} % de sa vraie surface', {p: fmt(sAt(fz.j) ** 2 * 100, 1)}))};
        const B = GC.drawBase({...S.s2, o: {...o, borderColor: o.borderColor || '#ffffff', borderWidth: o.borderWidth || .7}}, fb, ghost ? ctx : null, pr, w, h, fillOf, uid);
        let svg = `<g data-geo-map="${uid}" data-ana="olson" data-ana-shrink="${kS}">${B.svg}<g clip-path="url(#${uid}c)">`;
        svg += zoneLabels(o, fs, mesh.zones.map((m, j) => ({z: m.z, e: byZone.get(m.z), A: O[j].A0 * sAt(j) ** 2, cx: O[j].cx, cy: O[j].cy, fill: sc ? sc.color(vals[j] || 0) : one})).filter((_, j) => vals[j] > 0));
        svg += closeMap(base, ctx, w, h, fs);
        let H = h; const nHas = vals.filter(v => v > 0).length;
        if (o.legend !== 'none' && nHas) {
            H += fs * 1.2; svg += note(0, H, i18n('Chaque zone garde sa forme, réduite sur place : surface proportionnelle à {what}.', {what: series || unit || i18n('le chiffre')}), fs);
            if (top >= 0) { H += fs * 1.25; svg += note(0, H, i18n(by === 'dense' ? '{name} garde sa taille : c’est la plus remplie pour sa surface.' : '{name} garde sa taille : c’est le plus grand chiffre.', {name: mesh.zones[top].z.name}), fs); }
            if (sc) { H += fs * 1.25; svg += note(0, H, i18n('{name} : de {lo} (clair) à {hi} (foncé)', {name: series || i18n('Couleur'), lo: fmt(sc.lo, 1), hi: fmt(sc.hi, 1)}), fs); }
        }
        if (miss.length && o.showMissing !== false) { H += fs * 1.3; svg += T(0, H, i18n('⚠ Pas trouvé sur ce fond : {list}', {list: miss.slice(0, 10).join(', ') + (miss.length > 10 ? '…' : '')}), {size: fs * .78, fill: '#a5552a'}); }
        if (!nHas) svg += emptyMsg(w, h, fs, 'Ajoute des zones et leurs chiffres (onglet Données ou « Partir des données »).');
        H += fs * .6;
        return {h: H, svg, legend: [], geo: {uid, pr, w, h}, desc: i18n('Anamorphose : {n} réduites sur place selon leur chiffre.', {n: pl(nHas, 'zone')})};
    }

    /* ═════════ ⏱️ Anamorphose par le temps de trajet ═════════ */
    function travelmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list);
        // le centre : le village choisi, sinon le lieu le plus présent
        let c = null; const cName = str(o.center, 120);
        if (cName) { const p = GC.placeOf(spec, cName, B0.list); if (p) c = {lon: p[0], lat: p[1], name: p[2] || cName.replace(/\s+-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/, '')}; }
        if (!c && all.pts.length) { const n = new Map(); all.pts.forEach(p => n.set(p.place, (n.get(p.place) || 0) + 1)); const best = [...n].sort((a, b) => b[1] - a[1])[0][0], p = all.pts.find(x => x.place === best); c = {lon: p.lon, lat: p.lat, name: best}; }
        if (!c) return {h: 300, svg: emptyMsg(W, 300, fs, 'Ajoute des lieux (onglet Données ou « Partir des données ») et le village du centre.'), legend: [], desc: ''};
        // un point par lieu et par moyen de l'époque (le même village se rapproche quand le train arrive)
        const groups = new Map();
        all.pts.forEach(p => { const mode = modeFor(o, p.y), k = `${p.place}|${mode}`; let g = groups.get(k); if (!g) groups.set(k, g = {place: p.place, lon: p.lon, lat: p.lat, mode, n: 0, pids: [], names: new Set(), y0: null, y1: null}); g.n++; if (p.pid) g.pids.push(p.pid); const nm = str(p.r.name, 80); if (nm && g.names.size < 6) g.names.add(nm); if (p.y !== null) { g.y0 = g.y0 === null ? p.y : Math.min(g.y0, p.y); g.y1 = g.y1 === null ? p.y : Math.max(g.y1, p.y); } });
        const list = [...groups.values()].map(g => { const km = KM([c.lon, c.lat], [g.lon, g.lat]); return {...g, km, hours: travelHours(km, g.mode)}; });
        const maxKm = Math.max(5, ...list.map(g => g.km)), dLat = maxKm / 111.2, dLon = maxKm / (111.2 * Math.max(.05, Math.cos(c.lat * Math.PI / 180)));
        const ghost = o.ghost !== false, land = color(o.zoneColor, GC.LAND);
        const F = frame(spec, W, fs, [[c.lon - dLon, c.lat - dLat], [c.lon + dLon, c.lat + dLat]], ghost ? null : () => ({fill: '#ffffff00', title: ''})); if (F.wait) return F.wait;
        const {pr, w, h} = F, [cx, cy] = pr.p(c.lon, c.lat), room = Math.max(20, Math.min(cx, w - cx, cy, h - cy) - fs * .8);
        list.forEach(g => { const [x, y] = pr.p(g.lon, g.lat); g.x = x; g.y = y; });
        const ok = list.filter(g => Number.isFinite(g.x)), tmax = Math.max(1, ...ok.map(g => g.hours));
        const kk = room * .94 / tmax; // le lieu le plus long à atteindre touche presque le bord
        const L = travelLayout([cx, cy], ok, kk), pull = pullOf(o) / 100; // 🎞 o.pull : de la vraie place (0 %) à la place selon le temps (100 %)
        if (pull < 1) L.forEach(g => { g.nx = g.x + (g.nx - g.x) * pull; g.ny = g.y + (g.ny - g.y) * pull; });
        let svg = `<g data-ana="travel" data-ana-k="${r2(kk)}" data-c2-total="${all.pts.length}">` + F.open;
        if (!ghost) svg += `<rect width="${r1(w)}" height="${r1(h)}" fill="${land}" fill-opacity=".35"/>`;
        // les cercles du temps
        if (o.rings !== false) RINGS.forEach(([t0, lab]) => { const r = kk * t0; if (r > room * 1.02 || r < 6) return; svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="none" stroke="#2f3a4a" stroke-opacity=".55" stroke-width="1" stroke-dasharray="5 4" pointer-events="none"/>` + T(cx, cy - r - fs * .35, i18n(lab), {size: fs * .78, anchor: 'middle', weight: 700, fill: '#2f3a4a', halo: 'rgba(255,255,255,.9)'}); });
        if (o.links !== false) L.forEach(g => { if (Math.hypot(g.nx - g.x, g.ny - g.y) > 3) svg += `<line x1="${r1(g.x)}" y1="${r1(g.y)}" x2="${r1(g.nx)}" y2="${r1(g.ny)}" stroke="#6b7280" stroke-opacity=".45" stroke-width=".8" stroke-dasharray="2 2" pointer-events="none"/><circle cx="${r1(g.x)}" cy="${r1(g.y)}" r="1.6" fill="#6b7280" fill-opacity=".6" pointer-events="none"/>`; });
        const ds = clamp(num(o.dotSize) || 1, .4, 3);
        [...L].sort((a, b) => b.n - a.n).forEach(g => {
            const M = MODES[g.mode], r = ds * clamp(3 + 1.6 * Math.sqrt(g.n), 3, 16), years = g.y0 === null ? '' : g.y0 === g.y1 ? ` (${g.y0})` : ` (${g.y0}–${g.y1})`;
            const t = `${g.place} : ${i18n('{km} km à vol d’oiseau', {km: fmt(Math.round(g.km))})}, ≈ ${hoursText(g.hours)} ${i18n(M.label).toLowerCase()}\n${pl(g.n, 'événement')}${years}${g.names.size ? '\n' + [...g.names].join(', ') : ''}`;
            svg += `<g class="c6-pt" data-c2-pids="${[...new Set(g.pids)].slice(0, 500).join(',')}" data-c2-label="${esc(g.place)}" data-c2-n="${g.n}" data-ana-h="${r2(g.hours)}" data-ana-r="${r2(g.r)}" tabindex="0" role="button" aria-label="${esc(g.place)}">${tip(t)}<circle cx="${r1(g.nx)}" cy="${r1(g.ny)}" r="${r1(r)}" fill="${M.color}" fill-opacity=".85" stroke="#ffffff" stroke-width="1.2"/></g>`;
        });
        // les noms : les lieux les plus présents (sans se chevaucher)
        const how = o.placeLabels || ''; if (how !== 'none') { const used = []; [...L].filter(g => g.km > .5).sort((a, b) => b.n - a.n).slice(0, how === 'all' ? 80 : 10).forEach(g => { const fz = clamp(fs * .74, 7, 14), tw = textW(g.place, fz), x = g.nx + 7, y = g.ny - 7; if (used.some(u => x < u[2] && x + tw > u[0] && Math.abs(y - u[1]) < fz)) return; used.push([x, y, x + tw]); svg += T(x, y, g.place, {size: fz, weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.88)'}); }); }
        svg += `<g pointer-events="none"><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(fs * .5)}" fill="#1d1d1f" stroke="#ffffff" stroke-width="2"/>${T(cx, cy + fs * 1.1, c.name, {size: fs * .9, weight: 800, anchor: 'middle', fill: '#1d1d1f', halo: 'rgba(255,255,255,.92)'})}</g>`;
        svg += F.close + '</g>';
        let H = h;
        H += fs * 1.2; svg += note(0, H, i18n('⏱ Temps approximatifs : à vol d’oiseau, plus un quart pour les détours ; une journée = 10 h de route.'), fs, '#a5552a');
        const used = [...new Set(L.map(g => g.mode))];
        H += fs * 1.25; svg += note(0, H, used.map(m => i18n('{mode} {v} km/h', {mode: i18n(MODES[m].label), v: fmt(MODES[m].kmh, 1)}) + (m === 'train' ? ' ' + i18n('(+ 1 h pour la gare)') : m === 'diligence' ? ' ' + i18n('(+ ½ h au relais)') : '')).join(' · ') + (opt(o, 'mode', '') === '' && used.includes('train') ? ' · ' + i18n('train à partir de {y}', {y: String(optN(o, 'trainYear', 1860, 1820, 2000))}) : ''), fs);
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        H += fs * .6;
        return {h: H, svg, legend: used.map(m => ({label: i18n(MODES[m].label), color: MODES[m].color})), geo: F.geo, desc: i18n('Temps de trajet depuis {c} : {n}, jusqu’à {t} (approximatif).', {c: c.name, n: pl(L.length, 'lieu'), t: hoursText(tmax)})};
    }

    /* ═════════ Le curseur « Déformation » sous l'aperçu (🌀) ═════════ */
    function anaAfterDraw(prev, api) {
        GC.afterDraw(prev, api);
        if (typeof document === 'undefined' || !prev.querySelector(':scope > svg [data-ana="anamorph"]')) return;
        let bar = prev.querySelector(':scope > .c6-morph');
        if (!bar) {
            bar = document.createElement('div'); bar.className = 'c2-tools c6-morph'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', i18n('Déformation'));
            bar.innerHTML = `<span>${esc(i18n('Vraie carte'))}</span><input type="range" min="0" max="100" step="5" data-c6-morph aria-label="${esc(i18n('Déformation, de la vraie carte à l’anamorphose'))}"><span>${esc(i18n('Anamorphose'))}</span><output></output>`;
            prev.appendChild(bar);
        }
        const inp = bar.querySelector('input'), out = bar.querySelector('output'), v0 = morphOf(api.spec().o || {});
        inp.value = String(v0); out.textContent = `${v0} %`;
        inp.oninput = () => { const v = Number(inp.value), s = api.spec(), cur = prev.querySelector(':scope > svg'); out.textContent = `${v} %`;
            if (cur) { try { cur.outerHTML = DR.svg({...s, o: {...(s.o || {}), morph: v}}); } catch (e) { console.error(e); } } };
        inp.onchange = () => { if (kiosk()) return; api.set({morph: Number(inp.value)}); }; // mode consultation : on regarde, rien n'est enregistré
    }

    /* ═════════ Les exemples (noms inventés) ═════════ */
    const ZONE_SAMPLE = () => ({o: {title: i18n('Où sont nés les MAZAUD et les LACOMBE'), subtitle: i18n('chaque département étiré selon le nombre de naissances'), map: 'fr', level: 'dep', unit: i18n('naissances')}, series: [{name: i18n('Naissances')}],
        rows: [['Corrèze', 64], ['Haute-Vienne', 31], ['Creuse', 22], ['Cantal', 18], ['Lot', 15], ['Paris', 14], ['Dordogne', 12], ['Puy-de-Dôme', 9], ['Gironde', 6], ['Aveyron', 5], ['Rhône', 4], ['Charente', 4], ['Haute-Garonne', 4], ['Allier', 3], ['Indre', 3], ['Lot-et-Garonne', 3], ['Bouches-du-Rhône', 3], ['Seine-Saint-Denis', 3], ['Hauts-de-Seine', 2], ['Lozère', 2], ['Cher', 2], ['Nord', 2], ['Tarn-et-Garonne', 2], ['Loiret', 1]].map(([label, s0]) => ({label, s0}))});
    const SP = {Naves: [45.3118, 1.7521], Tulle: [45.2694, 1.768], Seilhac: [45.3667, 1.7167], Chameyrat: [45.2471, 1.7043], Gimel: [45.297, 1.844], Brive: [45.159, 1.533], Uzerche: [45.424, 1.563], Ussel: [45.548, 2.31], Limoges: [45.833, 1.261], 'Clermont-Ferrand': [45.778, 3.087], Lyon: [45.764, 4.836], Paris: [48.857, 2.352], Bordeaux: [44.838, -0.579]};
    const sp = n => `${n} ${SP[n][0]}, ${SP[n][1]}`;
    const TRAVEL_SAMPLE = () => {
        const plan = [['Naves', 1748, 'MAZAUD'], ['Naves', 1771, 'MAZAUD'], ['Tulle', 1752, 'LACOMBE'], ['Seilhac', 1760, 'LACOMBE'], ['Chameyrat', 1768, 'DURAND'], ['Gimel', 1772, 'MAZAUD'], ['Uzerche', 1790, 'DURAND'], ['Tulle', 1801, 'MAZAUD'], ['Brive', 1812, 'LACOMBE'], ['Limoges', 1826, 'DURAND'],
            ['Ussel', 1834, 'MAZAUD'], ['Clermont-Ferrand', 1842, 'LACOMBE'], ['Brive', 1866, 'MAZAUD'], ['Limoges', 1871, 'DURAND'], ['Paris', 1880, 'MAZAUD'], ['Lyon', 1888, 'LACOMBE'], ['Bordeaux', 1895, 'DURAND'], ['Paris', 1902, 'LACOMBE'], ['Tulle', 1910, 'MAZAUD'], ['Naves', 1921, 'DURAND']];
        return {o: {title: i18n('Le monde de la famille, en temps de trajet'), subtitle: i18n('depuis {c}, à l’époque de chaque événement', {c: 'Naves'}), map: 'fr', level: 'dep', center: sp('Naves')},
            rows: plan.map(([p, y, f], i) => ({label: sp(p), date: String(y), kind: i % 3 ? i18n('Naissance') : i18n('Mariage'), name: `${['Jean', 'Marie', 'Pierre', 'Anne'][i % 4]} ${f}`}))};
    };

    /* ═════════ Réglages et enregistrement ═════════ */
    const lvlOpts = () => (GC.mapOpts?.() || []).map(x => (x.k === 'level' ? {...x, choices: x.choices.filter(([l]) => !BAD_LEVEL.has(l))} : x));
    const ZONE_GRID = {key: 'rows', label: 'Les zones et leurs chiffres', series: 1, cols: [C('label', 'Zone (nom ou code : 35, Gers, FR, Vaud…)'), C('note', 'Note (dans la bulle)')]};
    const COLOR_OPTS = [C('colorBy', 'Couleur', 'select', {choices: [['', 'Selon le chiffre (dégradé)'], ['one', 'Une seule couleur']]}), C('shapeColor', 'Couleur des zones', 'color', {def: '#e15759', when: s => s.o?.colorBy === 'one'}),
        C('ramp', 'Gamme de couleurs', 'select', {choices: RAMP_CHOICES, when: s => s.o?.colorBy !== 'one'}), C('logScale', 'Échelle douce (très grands écarts)', 'check', {def: true, when: s => s.o?.colorBy !== 'one'})];
    const LABEL_OPTS = [C('labels', 'Étiquettes', 'select', {choices: [['', 'Nom et chiffre (là où il y a la place)'], ['name', 'Noms'], ['value', 'Chiffres'], ['none', 'Aucune']]}), C('labelSize', 'Taille des étiquettes', 'range', {min: .5, max: 2.5, step: .1, def: 1}),
        C('legend', SENS('Légende', 'legend'), 'select', {choices: [['', 'En dessous'], ['none', 'Aucune']]}), C('unit', 'Unité (ex. : naissances)'), C('showMissing', 'Signaler les zones pas trouvées', 'check', {def: true})];
    const describeZones = what => spec => i18n(what, {n: rows(spec).length});
    P2.add('anamorph', {icon: '🌀', label: 'Anamorphose (formes étirées)', render: GC.remember(anamorph), noLegend: true, grids: [ZONE_GRID], resolve: GC.resolve, afterDraw: anaAfterDraw, fromApp: GC.FROM_APP,
        help: i18n('Les zones restent collées et reconnaissables ; leur surface devient proportionnelle au chiffre.'),
        options: [REC,
            C('morph', 'Déformation (0 % = la vraie carte, 100 % = l’anamorphose)', 'range', {unit: '%', min: 0, max: 100, step: 5, def: 100}),
            C('passes', 'Nombre de passes (plus = surfaces plus justes, plus lent)', 'range', {min: 4, max: 20, def: 10}),
            C('keepSmall', 'Garder les zones sans chiffre à une petite taille', 'check', {def: true}), C('emptyColor', 'Couleur des zones sans chiffre', 'color', {def: '#dcd8cf'}),
            ...COLOR_OPTS, C('ghost', 'Le contour de la vraie carte (pointillés)', 'check', {def: false}), ...LABEL_OPTS,
            C('tilesHint', '', 'link', {href: () => '', hint: 'Fond de carte : sous une carte étirée, les tuiles (relief, Cassini, OpenStreetMap…) ne tomberaient plus juste ; elles sont remplacées par un fond simple dès que la déformation dépasse 0 %. Les autres fonds (aucun, couleur, vieux papier, nuit…) restent.'}),
            ...lvlOpts()],
        sample: ZONE_SAMPLE, describe: describeZones('Anamorphose (formes étirées) : {n} zones.'),
        // 🎞 Studio d'animation (contrat en tête de heritage-anim-render.js) : la carte se déforme peu à peu, une image par pas de 1 %
        animParams: [{key: 'morph', label: 'Déformation', unit: '%', min: 0, max: 100, step: 1, default: 0, get: s => morphOf(s.o || {}), apply: (s, v) => ({...s, o: {...(s.o || {}), morph: v}})}]});
    P2.add('olsonmap', {icon: '🔻', label: 'Anamorphose (formes réduites sur place)', render: GC.remember(olsonmap), noLegend: true, grids: [ZONE_GRID], resolve: GC.resolve, afterDraw: GC.afterDraw, fromApp: GC.FROM_APP,
        help: i18n('Chaque zone garde sa forme exacte, réduite autour de son centre selon son chiffre ; la vraie carte reste derrière.'),
        options: [REC, C('sizeBy', 'Qui garde sa taille', 'select', {choices: [['', 'La zone au plus grand chiffre (une petite zone très remplie peut déborder)'], ['dense', 'La plus remplie pour sa surface (aucune ne grandit)']]}),
            ...COLOR_OPTS, C('ghost', 'La vraie carte derrière (pâle)', 'check', {def: true}), C('ghostColor', 'Couleur de la carte derrière', 'color', {def: '#ecebe6', when: s => s.o?.ghost !== false}), ...LABEL_OPTS, ...lvlOpts()],
        sample: () => ({...ZONE_SAMPLE(), o: {...ZONE_SAMPLE().o, subtitle: i18n('chaque département réduit sur place selon le nombre de naissances')}}), describe: describeZones('Anamorphose (formes réduites sur place) : {n} zones.'),
        // 🎞 Studio d'animation : « Réduction » 0 % (vraie taille) → 100 % (taille selon le chiffre) ; pas de 2 % (chaque pas refait les contours)
        animParams: [{key: 'shrink', label: 'Réduction des zones', unit: '%', min: 0, max: 100, step: 2, default: 0, get: s => shrinkOf(s.o || {}), apply: (s, v) => ({...s, o: {...(s.o || {}), shrink: v}})}]});
    P2.add('travelmap', {icon: '⏱️', label: 'Anamorphose par le temps de trajet', render: GC.remember(travelmap), legend: 'bottom', fromApp: K.dotmap?.fromApp,
        help: i18n('Depuis un village, chaque lieu est placé à la distance du temps qu’il fallait pour y aller (approximatif).'),
        grids: [{key: 'rows', label: 'Les événements (un lieu par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1850'}), C('kind', 'Sorte (naissance, mariage…)'), C('name', 'Personne')]}],
        options: [REC,
            C('center', 'Le village au centre (vide = le lieu le plus présent)'),
            C('mode', 'Comment on voyage', 'select', {choices: [['', 'Selon l’époque de chaque événement'], ['pied', 'À pied'], ['cheval', 'À cheval'], ['diligence', 'En diligence'], ['train', 'En train (à pied pour les petites distances)']]}),
            C('trainYear', 'Le train compte à partir de l’année', 'number', {def: 1860, when: s => !s.o?.mode}), C('year', 'Année quand la date manque', 'number', {def: 1850, when: s => !s.o?.mode}),
            C('rings', 'Les cercles du temps (1 h, ½ journée, 1 jour…)', 'check', {def: true}), C('links', 'Un trait vers la vraie place', 'check', {def: true}), C('ghost', 'La vraie carte en fond', 'check', {def: true}),
            C('dotSize', 'Taille des points', 'range', {min: .4, max: 3, step: .1, def: 1}), C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus présents'], ['all', 'Tous (sans se chevaucher)'], ['none', 'Aucun']]}),
            C('travelHint', '', 'link', {href: () => '', hint: 'Les temps sont approximatifs : à vol d’oiseau, plus un quart pour les détours. À pied 4,5 km/h, à cheval 8 km/h, diligence 10 km/h (après 1775), train 35 km/h plus 1 h pour la gare. Le fond reste la vraie carte : seuls les points bougent, sur leur direction.'}),
            ...(GC.mapOpts?.() || []).filter(x => x.k !== 'level'), C('fit', 'Cadrer tout seul autour du village', 'check', {def: true, when: s => !s.o?.frame}), C('showMissing', 'Signaler les lieux sans position', 'check', {def: true})],
        sample: TRAVEL_SAMPLE, describe: spec => i18n('Temps de trajet : {n} événements.', {n: rows(spec).length}),
        // 🎞 Studio d'animation : les lieux glissent de leur vraie place (0 %) à leur place selon le temps de trajet (100 %)
        animParams: [{key: 'pull', label: 'Déplacement des lieux', unit: '%', min: 0, max: 100, step: 1, default: 0, get: s => pullOf(s.o || {}), apply: (s, v) => ({...s, o: {...(s.o || {}), pull: v}})}]});

    /* ═════════ « Graphique » : des points de départ tout prêts pour « Partir des données » (heritage-diagram-graphique.js, chargé après) ═════════
     * 🌀 et 🔻 prennent les chiffres comme la carte colorée (naissances, décès, mariages… par lieu ; pas l'âge moyen : une surface
     * doit être un nombre de choses) ; ⏱️ les événements comme la carte en points. */
    const ZONE_PRESETS = [['Naissances par lieu', {'[data-dgm-what]': 'births'}], ['Naissances de mes ancêtres', {'[data-dgm-what]': 'births', '@pop': 'anc'}], ['Décès par lieu', {'[data-dgm-what]': 'deaths'}], ['Mariages par lieu', {'[data-dgm-what]': 'marriages'}],
        ['Naissances, mariages et décès', {'[data-dgm-what]': 'all'}], ['Personnes différentes par lieu', {'[data-dgm-what]': 'people'}]];
    const EV_PRESETS = [['Naissances, mariages et décès', {'[data-c2="ev"]': 'all'}], ['Naissances', {'[data-c2="ev"]': 'births'}], ['Naissances de mes ancêtres', {'[data-c2="ev"]': 'births', '@pop': 'anc'}], ['Mariages', {'[data-c2="ev"]': 'marriages'}], ['Décès', {'[data-c2="ev"]': 'deaths'}], ['Résidences et recensements', {'[data-c2="ev"]': 'residences'}]];
    const PRESETS = {anamorph: ZONE_PRESETS, olsonmap: ZONE_PRESETS, travelmap: EV_PRESETS};
    function presets() {
        const G = ext.diagramGraphique; if (!G?.PANELS) return;
        const geo = (G.PANELS.cartogram || []).filter(([, set]) => !Object.values(set).includes('age_death')), ev = G.PANELS.dotmap || [];
        if (!G.PANELS.anamorph) G.PANELS.anamorph = geo.length >= 2 ? geo : ZONE_PRESETS;
        if (!G.PANELS.olsonmap) G.PANELS.olsonmap = geo.length >= 2 ? geo : ZONE_PRESETS;
        if (!G.PANELS.travelmap) G.PANELS.travelmap = ev.length >= 2 ? ev : EV_PRESETS;
    }
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets); // déjà chargé, ou à la fin du chargement de la page

    ext.diagramCartesPlus6 = {PRESETS, presets, meshOf, dcn, morph, olson, areasOf, errorOf, fitInto, zoneGeom, flatArea, unproject, fakeBase, travelHours, travelLayout, modeFor, MODES, RINGS, DETOUR, MEM, cartogramOf, setup, anamorph, olsonmap, travelmap};
})();
