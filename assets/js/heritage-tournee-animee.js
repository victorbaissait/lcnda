/* LCNDA — 🚗 « ▶ Rejouer la tournée » (maquette approuvée : docs/design/tournee-animee.html).
 * Le trajet d'une tournée se dessine sur la carte, étape par étape, avec un tableau de bord : compteur de km (ou de miles), étape n / N
 * et le prochain lieu, jours et heures sur la route (vitesse, heures de route par jour, arrêt à chaque lieu), pour chaque lieu le nombre
 * d'ancêtres nés là (ou les années de présence), l'essence en euros. Commandes ▶ / ⏸, ⏮, curseur, vitesse ×0,5 / ×1 / ×3 / ×8 ;
 * « Réduire les animations » : rien ne bouge tout seul (lecture en pause au départ).
 * Deux entrées, un seul moteur :
 *  - 🗺 Carte → « 🧭 Outils ▾ » → « 🚗 Rejouer la tournée… » (crochet ext.mapToolsMenu de heritage-cartes-outils.js) : la fenêtre de la
 *    maquette, avec « Quels lieux visiter ? » (mode simple, chaque choix avec sa ligne « ✓ · ✗ ») et « ⚙️ Réglages avancés » ;
 *  - 📊 Diagrammes → « 🚗 Tournée animée » (groupe Lieux) : tableau, Réglages, ⚙️ Personnaliser, exports comme les autres diagrammes ;
 *    le curseur ▶ se pose sous le dessin (aperçu de l'éditeur et diagrammes posés). La « 🚗 Tournée de visites » (tour) reçoit un
 *    bouton « ▶ Rejouer la tournée » qui reprend ses lieux.
 * Ce qui existait déjà et qui est repris, sans le refaire : le calcul de la tournée (plus proche voisin puis 2-opt, à vol d'oiseau, sur
 * l'ordinateur : ext.diagramLot17c.tour / tourSteps, heritage-diagram-lot17c.js) — ici pas à pas, pour des milliers d'étapes sans figer
 * l'écran, avec une barre d'avancement ; la base des diagrammes (ext.diagramLot17.H.base : sans fiche confidentielle, un vivant ni nommé
 * ni placé) ; les fonds de carte livrés avec l'app (ext.diagramCartes : IGN Admin Express, Natural Earth) ; l'encodeur GIF et la vidéo
 * WebM de l'app (ext.animExport : gif, encodeFrames) ; la liste à imprimer de la « Tournée de visites » ; l'atelier de mise en page
 * (ext.carres.toLayout) ; « Ma liste à moi » sur la carte = les étapes de « 🚗 Préparer un voyage généalogique » (ext.carteAjouts).
 * Les lieux tout prêts (mairies et archives « à visiter », cimetières, monuments aux morts) : api.php?action=diagram_lot17&what=tourvisit
 * (lib/diagram_lot17ter.php, lecture seule). Aucune église ni paroisse en tournée. Rien n'est demandé à Internet : le trajet est
 * « à vol d'oiseau », le fond est un fichier de l'app (son lien ↗ ne s'ouvre que si on clique).
 * Réglages : localStorage « genealogie-tournee-animee » (pas en consultation ni sur un appareil invité : lire oui, enregistrer non).
 * API : ext.tourneeAnimee = {openTour, ensureOrder, sceneOf, frameOps, setRows, enhance, exportGif, exportWebm, printList, KEY}.
 * Essai : tests/test-tournee-animee.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17, LC = ext.diagramLot17c; if (!R?.KINDS || !L17?.H || !LC?.tourSteps) return;
    const K = R.KINDS, A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, DC = () => ext.diagramCartes, EX = () => ext.animExport;
    const {i18n, esc, num, n0, color, clamp, fmt, str, C, empty, fold, rowsOf, km, base, rootOf, appOf, cut, textW, legendOf, wrap} = L17.H;
    const hasDom = typeof document !== 'undefined' && typeof document.createElement === 'function' && typeof document.querySelectorAll === 'function';
    const KEY = 'genealogie-tournee-animee';
    const MAXR = 5000;
    const RED = '#e2364b', BLUE = '#3d7bff', INK = '#1a1a1a', GREY = '#5f6670';
    const ro = () => hasDom && !!document.body?.classList?.contains('is-kiosk'); // 🔒 consultation, appareil invité : lire oui, enregistrer non
    const calm = () => hasDom && (document.documentElement.classList.contains('a11y-calm') || document.documentElement.classList.contains('a11y-reduce-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const toast = (m, k) => A().toast?.(m, k);
    const plural = (n, w) => (A().plural ? A().plural(n, w) : `${n} ${w}${n > 1 ? 's' : ''}`);
    const DEF = {set: 'tree', branch: 'fa', start: 'first', home: '', round: true, speed: 60, hpd: 8, stopMin: 20, conso: 6.5, price: 1.85, unit: 'km', show: 'anc', lineMode: 'one', lineColor: RED, rate: 1};
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return {...DEF, ...(v && typeof v === 'object' && !Array.isArray(v) ? v : {})}; } catch (_) { return {...DEF}; } };
    const savePrefs = patch => { if (ro()) return false; try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...patch})); return true; } catch (_) { return false; } };
    const BRANCH = {fa: ['Côté du père', '#4e79a7'], mo: ['Côté de la mère', '#e15759'], 4: ['Grand-père paternel', '#4e79a7'], 5: ['Grand-mère paternelle', '#76b7b2'], 6: ['Grand-père maternel', '#f28e2b'], 7: ['Grand-mère maternelle', '#e15759']};
    const GEN = ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e', '#e6ab02', '#a6761d', '#1f78b4', '#b2df8a', '#fb9a99', '#cab2d6', '#666666'];
    const genColor = g => GEN[((Math.round(g) || 1) - 1) % GEN.length];
    /** les tournées toutes prêtes : [clé, icône, nom, ✓ avantage, ✗ inconvénient] (aucune église ni paroisse) */
    const SETS = [['tree', '🏡', 'Tous les villages des ancêtres', 'toute la famille d’un coup', 'beaucoup d’étapes'],
        ['branch', '🌿', 'Les lieux d’une branche', 'tournée courte et parlante', 'choisir la branche'],
        ['todo', '🏛', 'Mairies et archives à visiter', 'prête pour de vraies recherches', 'seulement les lieux notés « à visiter »'],
        ['graves', '🪦', 'Cimetières de la famille', 'pour une Toussaint en famille', 'il faut les tombes renseignées'],
        ['monuments', '🎖', 'Monuments aux morts où figure un ancêtre', 'belle sortie du 11 Novembre', 'seulement ceux relevés'],
        ['mine', '✍️', 'Ma liste à moi', 'n’importe quels lieux', 'à remplir à la main']];
    const BRANCHES = [['fa', 'Côté du père'], ['mo', 'Côté de la mère'], ['4', 'Grand-père paternel'], ['5', 'Grand-mère paternelle'], ['6', 'Grand-père maternel'], ['7', 'Grand-mère maternelle']];
    const EXPORTS = [['gif', '🎞', 'Exporter en GIF', 'GIF : se lit partout', 'lourd, couleurs limitées'], ['webm', '🎬', 'Exporter en vidéo (WebM)', 'WebM : léger et net, format libre', 'quelques vieux téléphones ne le lisent pas'],
        ['print', '🖨', 'Imprimer la liste', 'la feuille de route dans l’ordre', 'sans l’animation'], ['layout', '📐', 'Améliorer dans l’atelier de mise en page', 'titre, textes, photos autour', 'image fixe']];

    /* ═════════ Les lieux et l'ordre de visite ═════════ */
    const isLL = (la, lo) => Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0);
    /** les lieux du tableau : [{i, name, place, kind, ll, n, years, gen, branch, color}] */
    function stopsOf(spec) {
        return rowsOf(spec, 'rows', MAXR).map((r, i) => ({i, name: str(r.name, 80), place: str(r.place, 80), kind: str(r.kind, 20), ll: [num(r.lat), num(r.lon)], n: Math.max(0, Math.round(n0(r.n, 0))), years: str(r.years, 30),
            gen: Math.round(n0(r.gen, 0)), branch: str(r.branch, 60), color: color(r.color, '')})).filter(x => (x.name || x.place) && isLL(x.ll[0], x.ll[1])).map(x => ({...x, name: x.name || x.place}));
    }
    /** le départ : chez moi (un lieu choisi, ajouté en tête), le premier lieu (ou celui nommé), le berceau (le lieu où sont nés le plus d'ancêtres) */
    function plan(spec) {
        const o = spec?.o || {}, list = stopsOf(spec), round = o.round !== false && o.round !== 'false', mode = ['home', 'cradle'].includes(o.startMode) ? o.startMode : 'first';
        let home = null, s0 = 0;
        if (mode === 'home' && isLL(num(o.homeLat), num(o.homeLon))) home = {name: str(o.homeName, 60) || i18n('Chez moi'), place: '', ll: [num(o.homeLat), num(o.homeLon)], home: true, n: 0, years: ''};
        else if (mode === 'cradle' && list.length) { let b = 0; list.forEach((x, i) => { if (x.n > list[b].n) b = i; }); s0 = b; }
        else { const sn = fold(o.start); if (sn) { const k = list.findIndex(x => fold(x.name) === sn || fold(x.place) === sn); if (k >= 0) s0 = k; } }
        const stops = home ? [home, ...list] : list;
        return {o, list, stops, home, s0: home ? 0 : s0, round, pts: stops.map(x => x.ll), key: `${round ? 1 : 0}|${o.optimise === false ? 0 : 1}|${home ? 'h' : s0}|` + stops.map(x => x.ll[0].toFixed(4) + ',' + x.ll[1].toFixed(4)).join(';')};
    }
    const ORD = new Map(); // clé → ordre (les derniers calculs)
    const keep = (k, v) => { ORD.set(k, v); if (ORD.size > 12) ORD.delete(ORD.keys().next().value); return v; };
    const naive = P => [P.s0, ...P.pts.map((_, i) => i).filter(i => i !== P.s0)];
    function orderSync(P) {
        if (P.o.optimise === false) return naive(P);
        if (ORD.has(P.key)) return ORD.get(P.key);
        if (P.pts.length > 300) return null; // trop d'étapes : calculé à part (ensureOrder), sans figer l'écran
        return keep(P.key, LC.tour(P.pts, {start: P.s0, round: P.round}).order);
    }
    /** une distance plate (beaucoup plus rapide) pour les grandes tournées : l'ordre reste très bon, les km affichés restent exacts */
    const flatDist = lat0 => { const kx = Math.cos(lat0 * Math.PI / 180) * 111.32; return (a, b) => { const dx = (b[1] - a[1]) * kx, dy = (b[0] - a[0]) * 110.57; return Math.sqrt(dx * dx + dy * dy); }; };
    /** l'ordre de visite calculé par morceaux (la page reste libre entre deux) ; onProgress(0…1) */
    async function ensureOrder(spec, onProgress = null) {
        const P = plan(spec); if (P.o.optimise === false || !P.pts.length || ORD.has(P.key)) { onProgress?.(1); return P; }
        const n = P.pts.length, big = n > 400, lat0 = P.pts.reduce((s, p) => s + p[0], 0) / n;
        const g = LC.tourSteps(P.pts, {start: P.s0, round: P.round, ...(big ? {dist: flatDist(lat0), budget: clamp(n * 2, 1500, 6000)} : {})});
        let r = g.next(), t0 = Date.now();
        while (!r.done) {
            if (Date.now() - t0 > 12) { onProgress?.(Number(r.value) || 0); await new Promise(ok => setTimeout(ok, 0)); t0 = Date.now(); }
            r = g.next();
        }
        keep(P.key, r.value.order); onProgress?.(1); return P;
    }

    /* ═════════ La scène : lieux projetés, distances cumulées, fond de carte ═════════ */
    const SCN = new Map(); let seq = 0;
    const FR = [-5.6, 41.2, 9.8, 51.3];
    const baseIdOf = pts => (pts.filter(p => p[1] >= FR[0] && p[1] <= FR[2] && p[0] >= FR[1] && p[0] <= FR[3]).length >= pts.length * .75 ? 'fr-departements' : 'monde-50m');
    const BASE_URL = {'fr-departements': 'https://geoservices.ign.fr/adminexpress', 'monde-50m': 'https://www.naturalearthdata.com/'};
    const baseMem = new Map();
    /** le contour des zones du fond (départements ou pays) dans le cadre, en un seul chemin SVG (repris par le canevas : Path2D) */
    function basePath(id, view, proj, W) {
        const d0 = DC()?.loaded?.(id); if (!d0?.zones) return null;
        const mk = `${id}|${view.map(v => v.toFixed(3)).join(',')}|${Math.round(W)}`; if (baseMem.has(mk)) return baseMem.get(mk);
        let d = '';
        d0.zones.forEach(z => { const b = z.bbox; if (!b || b[2] < view[0] || b[0] > view[2] || b[3] < view[1] || b[1] > view[3]) return;
            z.polys.forEach(pp => pp.forEach(ring => { let lx = NaN, ly = NaN, k = 0; for (let i = 0; i < ring.length; i += 2) { const [x, y] = proj(ring[i + 1], ring[i]); if (k && Math.abs(x - lx) + Math.abs(y - ly) < .8 && i + 2 < ring.length) continue; d += (k ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); lx = x; ly = y; k++; } if (k) d += 'Z'; })); });
        const out = {d, attr: String(d0.attr || d0.name || ''), url: BASE_URL[id] || ''}; baseMem.set(mk, out); if (baseMem.size > 20) baseMem.delete(baseMem.keys().next().value); return out;
    }
    /** tout ce qu'il faut pour dessiner la tournée à n'importe quel moment (t de 0 à 1) */
    function sceneOf(spec, W, fs) {
        const P = plan(spec), o = P.o; if (!P.list.length) return null;
        let order = orderSync(P); const pending = !order; if (!order) order = naive(P);
        const route = order.slice(); if (P.round && order.length > 2) route.push(order[0]);
        const n = route.length, cum = new Float64Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + km(P.pts[route[i - 1]], P.pts[route[i]]);
        const visit = route.map((s, i) => !P.stops[s].home && !(P.round && i === n - 1 && n > 2)), stepAt = new Int32Array(n); let c = 0; visit.forEach((v, i) => { if (v) c++; stepAt[i] = c; });
        // la carte : projection simple (équirectangulaire corrigée par la latitude moyenne), comme la Tournée de visites ; le tableau de bord en haut
        const m = clamp(fs * .8, 6, 14), dfs = clamp(W / 42, fs, fs * 1.6), dashW = Math.min(W - 2 * m - 6, dfs * 31), dashH = dfs * 7.6, top = dashH + m * 2.2;
        const lats = P.pts.map(p => p[0]), lons = P.pts.map(p => p[1]);
        let s = Math.min(...lats), nn = Math.max(...lats), w = Math.min(...lons), e = Math.max(...lons);
        const padY = Math.max((nn - s) * .08, .05), padX = Math.max((e - w) * .08, .05); s -= padY; nn += padY; w -= padX; e += padX;
        const lat0 = (s + nn) / 2, kx = Math.cos(lat0 * Math.PI / 180), spanX = Math.max((e - w) * kx, .02), spanY = Math.max(nn - s, .02);
        const areaH = clamp(W * spanY / spanX, W * .5, W * 1.05), mapH = top + areaH + m, sc = Math.min((W - 2 * m) / spanX, areaH / spanY);
        const ox = m + ((W - 2 * m) - spanX * sc) / 2, oy = top + (areaH - spanY * sc) / 2;
        const proj = (lat, lon) => [ox + (lon - w) * kx * sc, oy + (nn - lat) * sc];
        const xy = P.pts.map(p => proj(p[0], p[1]));
        const lc = color(o.lineColor, RED), mode = ['branch', 'gen'].includes(o.lineMode) ? o.lineMode : 'one';
        const colOf = st => (mode === 'branch' ? st.color || lc : mode === 'gen' && st.gen > 0 ? genColor(st.gen) : lc);
        const segCol = route.map((si, i) => colOf(P.stops[i === n - 1 && P.round && n > 2 ? route[0] : si]));
        const bid = baseIdOf(P.pts), view = [w - padX * 3, s - padY * 3, e + padX * 3, nn + padY * 3];
        const S = {key: 'ta' + (++seq).toString(36), spec, P, W, fs, dfs, m, dashW, dashH, mapH, route, cum, total: cum[n - 1] || 0, visit, stepAt, xy, segCol, mode, lc, pending,
            N: P.list.length, base: basePath(bid, view, proj, W), baseId: bid, homeXY: P.home ? xy[0] : null,
            speed: clamp(n0(o.speed, 60), 5, 200), hpd: clamp(n0(o.hpd, 8), 1, 24), stopMin: clamp(n0(o.stopMin, 20), 0, 600), conso: clamp(n0(o.conso, 6.5), 0, 40), price: clamp(n0(o.price, 1.85), 0, 20),
            miles: o.unit === 'mi', show: ['years', 'none'].includes(o.show) ? o.show : 'anc', nWord: str(o.nWord, 40), labels: o.labels !== false};
        SCN.set(S.key, S); if (SCN.size > 40) SCN.delete(SCN.keys().next().value);
        return S;
    }

    /* ═════════ Un moment de la tournée : une liste de formes (dessinées en SVG ou sur un canevas) ═════════ */
    /** l'état du tableau de bord à t (0 → 1) */
    function stateAt(S, t) {
        t = clamp(Number(t) || 0, 0, 1); const n = S.route.length, L = t * S.total;
        let lo = 1, hi = n - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (S.cum[mid] < L) lo = mid + 1; else hi = mid; }
        const i = Math.max(1, Math.min(n - 1, lo)), seg = S.cum[i] - S.cum[i - 1], f = n < 2 ? 1 : seg > 0 ? clamp((L - S.cum[i - 1]) / seg, 0, 1) : 1;
        const a = S.xy[S.route[i - 1]] || S.xy[S.route[0]], b = S.xy[S.route[Math.min(i, n - 1)]] || a, head = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        const done = t >= 1 || n < 2, steps = done ? S.N : S.stepAt[i - 1] + (f >= 1 && S.visit[i] ? 1 : 0);
        const nextStop = done ? null : S.P.stops[S.route[i]], back = !done && S.P.round && i === n - 1 && n > 2;
        const hrs = L / S.speed + steps * S.stopMin / 60, days = Math.floor(hrs / S.hpd), h = Math.round(hrs - days * S.hpd);
        return {t, L, i, f, head, steps, nextStop, back, done, days, h, kmShown: S.miles ? L * .621371 : L, fuel: L * S.conso / 100 * S.price};
    }
    const unitW = S => (S.miles ? 'mi' : 'km');
    const placeOf = st => (st ? st.name + (st.place && fold(st.place) !== fold(st.name) ? ` (${st.place})` : '') : '');
    const daysTxt = st => i18n('{d} · {h} h', {d: plural(st.days, 'jour'), h: st.h});
    const perPlace = (S, st) => { const x = st.nextStop; if (!x || x.home) return '—'; if (S.show === 'years') return x.years || '—'; return x.n ? plural(x.n, 'ancêtre') : '—'; };
    const perWord = S => (S.show === 'years' ? i18n('Années de présence') : S.nWord || i18n('Ancêtres nés ici'));
    const liveTxt = (S, st) => i18n('Étape {n} / {N} · {k} {u} · {d} · essence {e} €', {n: fmt(st.steps, 0), N: fmt(S.N, 0), k: fmt(st.kmShown, 0), u: unitW(S), d: daysTxt(st), e: fmt(st.fuel, 0)});
    /** le fond : la mer, les zones, les lieux (points gris), quelques noms */
    function staticOps(S) {
        const ops = [['rect', 0, 0, S.W, S.mapH, S.base ? '#d9e4ec' : '#f4f1e8', INK, 1.2]];
        if (S.base?.d) ops.push(['path', S.base.d, '#bdb5a3', .6, '#f6f3ea']);
        const r = clamp(S.fs * (S.N > 300 ? .16 : S.N > 60 ? .22 : .32), 1.2, 4);
        S.P.stops.forEach((st, i) => { if (!st.home) ops.push(['circle', S.xy[i][0], S.xy[i][1], r, '#8b93a6', S.N > 300 ? '' : '#3a3f4a', .5]); });
        if (S.homeXY) ops.push(['rect', S.homeXY[0] - r * 2, S.homeXY[1] - r * 2, r * 4, r * 4, '#ffffff', INK, 1.5]);
        if (S.labels) { const every = Math.max(1, Math.ceil(S.N / 14)), boxes = [], f = clamp(S.fs * .68, 7, 12), dash = [S.m, S.m, S.m + S.dashW + 6, S.m + S.dashH + 6];
            S.route.forEach((si, k) => { if (k % every || (S.P.round && k === S.route.length - 1 && k)) return; const st = S.P.stops[si], [x, y] = S.xy[si], label = cut(st.name, S.W * .3, f); if (!label) return;
                const w = textW(label, f), right = x + w + 8 < S.W - S.m, bx = right ? x + 5 : x - 5 - w, b = [bx, y - f * 1.3, bx + w, y - f * .1];
                if (b[1] < dash[3] && b[2] > dash[0] && b[0] < dash[2]) return; if (boxes.some(q => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]))) return; boxes.push(b);
                ops.push(['text', right ? x + 5 : x - 5, y - f * .7, label, f, '#2b2f38', 600, right ? 'start' : 'end', 1]); }); }
        return ops;
    }
    /** ce qui bouge : le trait jusqu'à la voiture, la voiture, le tableau de bord */
    function dynOps(S, t) {
        const st = stateAt(S, t), ops = [], lw = clamp(S.fs * .22, 1.6, 3.4);
        let d = '', cur = null; const flush = () => { if (d) ops.push(['path', d, cur, lw, '']); d = ''; };
        for (let k = 1; k <= st.i && k < S.route.length; k++) {
            const c = S.segCol[k]; if (c !== cur) { flush(); cur = c; const p = S.xy[S.route[k - 1]]; d = 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
            const p = k < st.i || st.f >= 1 ? S.xy[S.route[k]] : st.head; d += 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
        }
        flush();
        ops.push(['circle', st.head[0], st.head[1], clamp(S.fs * .5, 4, 8), '#ffffff', RED, clamp(S.fs * .25, 2, 3.5)]);
        return ops.concat(dashOps(S, st));
    }
    /** le tableau de bord (comme la maquette) : un compteur, l'étape, le prochain lieu, les jours, le lieu, l'essence */
    function dashOps(S, st) {
        const fs = S.dfs, x0 = S.m, y0 = S.m, w = S.dashW, h = S.dashH, ops = [];
        ops.push(['rect', x0 + 4, y0 + 4, w, h, BLUE, '', 0], ['rect', x0, y0, w, h, '#ffffff', '#000000', 2], ['rect', x0 + w * .42, y0 - 1, w * .58 + 1, 4, RED, '', 0]);
        const gs = Math.min(h - fs * .9, w * .26), cx = x0 + fs * .45 + gs / 2, cy = y0 + h / 2 - fs * .15, r = gs / 2;
        for (let k = 0; k <= 30; k++) { const a = Math.PI * (.75 + 1.5 * k / 30), r2 = k % 5 ? r * .86 : r * .74; ops.push(['line', cx + r * Math.cos(a), cy + r * Math.sin(a), cx + r2 * Math.cos(a), cy + r2 * Math.sin(a), RED, k % 5 ? 1 : 1.8]); }
        const fr = st.done || st.t <= 0 ? 0 : .35 + .5 * Math.abs(Math.sin(st.L / 7)), a = Math.PI * (.75 + 1.5 * fr);
        ops.push(['line', cx, cy, cx + r * .72 * Math.cos(a), cy + r * .72 * Math.sin(a), '#111111', 2.2], ['circle', cx, cy, Math.max(2, r * .09), '#ffffff', '#111111', 1.6],
            ['text', cx, cy + r * .5, fmt(st.kmShown, 0), clamp(fs * .95, 8, 16), INK, 700, 'middle'], ['text', cx, cy + r * .82, unitW(S), clamp(fs * .55, 6, 10), GREY, 400, 'middle']);
        const x1 = x0 + gs + fs * 1.1, rw = x0 + w - fs * .5 - x1, k = clamp(fs * .62, 6, 10), row = (y, a1, b1, col) => {
            ops.push(['line', x1, y - fs * .45, x1 + rw, y - fs * .45, '#dddddd', 1], ['text', x1, y, cut(a1, rw * .55, fs * .7), fs * .7, INK, 400, 'start'], ['text', x1 + rw, y, cut(b1, rw * .5, fs * .7), fs * .7, col || INK, 700, 'end']); };
        ops.push(['text', x1, y0 + fs * .85, i18n('ÉTAPE'), k, '#666666', 400, 'start']);
        const big = fmt(st.steps, 0), bf = clamp(fs * 1.6, 12, 28); ops.push(['text', x1, y0 + fs * 2.05, big, bf, RED, 700, 'start'], ['text', x1 + textW(big, bf) + fs * .3, y0 + fs * 2.15, '/ ' + fmt(S.N, 0), fs * .8, '#555555', 500, 'start']);
        ops.push(['text', x1, y0 + fs * 3.35, i18n('EN ROUTE VERS'), k, '#666666', 400, 'start']);
        const nxt = st.done ? i18n('Arrivé !') : st.back ? i18n('Retour au départ : {p}', {p: st.nextStop?.name || ''}) : placeOf(st.nextStop);
        ops.push(['text', x1, y0 + fs * 4.1, cut(nxt, rw, fs * .85), fs * .85, INK, 700, 'start']);
        let y = y0 + fs * 5.15; row(y, i18n('Sur la route'), daysTxt(st)); y += fs * .95;
        if (S.show !== 'none') { row(y, perWord(S), perPlace(S, st)); y += fs * .95; }
        row(y, i18n('Essence · {p} €/L', {p: fmt(S.price, 2)}), fmt(st.fuel, 0) + ' €', '#1f8a5b');
        return ops;
    }
    const frameOps = (S, t) => staticOps(S).concat(dynOps(S, t));
    /* ─── deux façons de dessiner la même liste ─── */
    const n1 = v => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0);
    function toSvg(ops) {
        return ops.map(o => {
            switch (o[0]) {
                case 'rect': return `<rect x="${n1(o[1])}" y="${n1(o[2])}" width="${n1(o[3])}" height="${n1(o[4])}" fill="${esc(o[5] || 'none')}"${o[6] ? ` stroke="${esc(o[6])}" stroke-width="${o[7]}"` : ''}/>`;
                case 'line': return `<line x1="${n1(o[1])}" y1="${n1(o[2])}" x2="${n1(o[3])}" y2="${n1(o[4])}" stroke="${esc(o[5])}" stroke-width="${o[6]}" stroke-linecap="round"/>`;
                case 'circle': return `<circle cx="${n1(o[1])}" cy="${n1(o[2])}" r="${n1(o[3])}" fill="${esc(o[4] || 'none')}"${o[5] ? ` stroke="${esc(o[5])}" stroke-width="${o[6]}"` : ''}/>`;
                case 'path': return `<path d="${o[1]}" fill="${esc(o[4] || 'none')}" stroke="${esc(o[2])}" stroke-width="${o[3]}" stroke-linejoin="round" stroke-linecap="round"/>`;
                case 'text': return `<text x="${n1(o[1])}" y="${n1(o[2])}" font-size="${n1(o[4])}" fill="${esc(o[5])}" font-weight="${o[6]}" text-anchor="${o[7]}" dominant-baseline="middle"${o[8] ? ' stroke="#ffffff" stroke-width="3" paint-order="stroke" stroke-linejoin="round"' : ''}>${esc(o[3])}</text>`;
                default: return '';
            }
        }).join('');
    }
    const P2D = new Map();
    const path2d = d => { if (typeof Path2D === 'undefined') return null; let p = P2D.get(d); if (!p) { p = new Path2D(d); if (d.length > 2000) { P2D.set(d, p); if (P2D.size > 8) P2D.delete(P2D.keys().next().value); } } return p; };
    function toCanvas(g, ops) {
        for (const o of ops) {
            if (o[0] === 'rect') { if (o[5] && o[5] !== 'none') { g.fillStyle = o[5]; g.fillRect(o[1], o[2], o[3], o[4]); } if (o[6]) { g.strokeStyle = o[6]; g.lineWidth = o[7]; g.strokeRect(o[1], o[2], o[3], o[4]); } }
            else if (o[0] === 'line') { g.beginPath(); g.moveTo(o[1], o[2]); g.lineTo(o[3], o[4]); g.strokeStyle = o[5]; g.lineWidth = o[6]; g.lineCap = 'round'; g.stroke(); }
            else if (o[0] === 'circle') { g.beginPath(); g.arc(o[1], o[2], o[3], 0, Math.PI * 2); if (o[4]) { g.fillStyle = o[4]; g.fill(); } if (o[5]) { g.strokeStyle = o[5]; g.lineWidth = o[6]; g.stroke(); } }
            else if (o[0] === 'path') { const p = path2d(o[1]); if (!p) continue; g.lineJoin = 'round'; g.lineCap = 'round'; if (o[4]) { g.fillStyle = o[4]; g.fill(p, 'evenodd'); } g.strokeStyle = o[2]; g.lineWidth = o[3]; g.stroke(p); }
            else if (o[0] === 'text') { g.font = `${o[6]} ${o[4]}px system-ui, -apple-system, "Segoe UI", sans-serif`; g.textBaseline = 'middle'; g.textAlign = o[7] === 'middle' ? 'center' : o[7] === 'end' ? 'right' : 'left';
                if (o[8]) { g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.lineJoin = 'round'; g.strokeText(o[3], o[1], o[2]); } g.fillStyle = o[5]; g.fillText(o[3], o[1], o[2]); }
        }
    }
    /** un canevas avec le fond déjà peint (k : pixels par unité du dessin) */
    function staticLayer(S, k) {
        const cv = document.createElement('canvas'); cv.width = Math.max(2, Math.round(S.W * k)); cv.height = Math.max(2, Math.round(S.mapH * k));
        const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); toCanvas(g, staticOps(S)); return cv;
    }
    /** un moment de la tournée sur un canevas de cw × ch pixels */
    function paint(g, S, t, cw, ch, layer) {
        const kx = cw / S.W, ky = ch / S.mapH; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
        if (layer) g.drawImage(layer, 0, 0, cw, ch); g.setTransform(kx, 0, 0, ky, 0, 0); if (!layer) toCanvas(g, staticOps(S)); toCanvas(g, dynOps(S, t));
    }

    /* ═════════ Le diagramme « 🚗 Tournée animée » ═════════ */
    function render(spec, W, fs) {
        const S = sceneOf(spec, W, fs);
        if (!S) return empty(W, fs, 'Ajoute les lieux à visiter : un nom, la latitude et la longitude (ou « Partir des données »).');
        const o = spec.o || {}, t = clamp(n0(o.progress, 100) / 100, 0, 1), st = stateAt(S, t);
        let svg = `<g data-ta-key="${S.key}"><rect data-ta-frame="1" x="0" y="0" width="${n1(S.W)}" height="${n1(S.mapH)}" fill="none"/>${toSvg(frameOps(S, t))}</g>`;
        const end = stateAt(S, 1), y0 = S.mapH + fs * 1.3;
        const sum = i18n('{n} · {k} {u} à vol d’oiseau · {d} sur la route · essence ≈ {e} €', {n: plural(S.N, 'étape'), k: fmt(end.kmShown, 0), u: unitW(S), d: daysTxt(end), e: fmt(end.fuel, 0)});
        const note = i18n('Trajet à vol d’oiseau, calculé sur l’ordinateur (aucun service en ligne). Les km réels par la route sont souvent 20 à 40 % plus longs.')
            + (S.pending ? ' ' + i18n('Ordre de visite en cours de calcul : le trajet se dessine dès qu’il est prêt.') : '') + (S.base?.attr ? ' ' + i18n('Fond : {a}.', {a: S.base.attr}) : '');
        const L1 = wrap(sum, W * .98, fs * .8, 2), L2 = wrap(note, W * .98, fs * .66, 4);
        L1.forEach((l, i) => { svg += `<text x="0" y="${n1(y0 + i * fs)}" font-size="${n1(fs * .8)}" font-weight="700" fill="${INK}" dominant-baseline="middle">${esc(l)}</text>`; });
        const y2 = y0 + L1.length * fs + fs * .3; L2.forEach((l, i) => { svg += `<text x="0" y="${n1(y2 + i * fs * .85)}" font-size="${n1(fs * .66)}" font-style="italic" fill="${GREY}" dominant-baseline="middle">${esc(l)}</text>`; });
        const legend = S.mode === 'branch' ? legendOf([...new Map(S.P.list.filter(x => x.branch && x.color).map(x => [x.branch, x.color])).entries()].slice(0, 12))
            : S.mode === 'gen' ? legendOf([...new Set(S.P.list.map(x => x.gen).filter(g => g > 0))].sort((a, b) => a - b).slice(0, 12).map(g => [i18n('Génération {g}', {g}), genColor(g)])) : [];
        return {h: y2 + L2.length * fs * .85 + fs * .4, svg, legend, desc: i18n('Tournée animée : {n}, {k} {u} à vol d’oiseau ; à {p} % du trajet.', {n: plural(S.N, 'étape'), k: fmt(end.kmShown, 0), u: unitW(S), p: Math.round(st.t * 100)})};
    }
    const SAMPLE = [['Treignac', 'Corrèze', 45.537, 1.795, 3, '1702–1801', 5, '4'], ['Chamberet', 'Corrèze', 45.583, 1.719, 2, '1731–1790', 6, '4'], ['Bugeat', 'Corrèze', 45.598, 1.928, 1, '1755–1830', 6, '5'],
        ['Meymac', 'Corrèze', 45.536, 2.146, 4, '1680–1850', 5, '5'], ['Sornac', 'Corrèze', 45.665, 2.198, 1, '1790–1822', 7, '5'], ['Ussel', 'Corrèze', 45.548, 2.310, 2, '1812–1901', 4, '6'],
        ['Neuvic', 'Corrèze', 45.382, 2.272, 1, '1770–1840', 6, '6'], ['Égletons', 'Corrèze', 45.406, 2.047, 3, '1745–1880', 5, '6'], ['Argentat', 'Corrèze', 45.093, 1.939, 1, '1800–1860', 7, '7'],
        ['Tulle', 'Corrèze', 45.267, 1.770, 2, '1840–1932', 3, '7'], ['Brive-la-Gaillarde', 'Corrèze', 45.159, 1.533, 1, '1870–1950', 3, '7'], ['Uzerche', 'Corrèze', 45.424, 1.563, 2, '1760–1880', 5, '4'],
        ['Lubersac', 'Corrèze', 45.444, 1.404, 1, '1790–1850', 6, '4'], ['Seilhac', 'Corrèze', 45.367, 1.713, 1, '1801–1870', 6, '7']];
    const sample = () => ({o: {title: i18n('Tous les villages des ancêtres de Jeanne MAZAUD (exemple)'), startMode: 'first', round: true, speed: 60, hpd: 8, stopMin: 20, conso: 6.5, price: 1.85, unit: 'km', show: 'anc', lineMode: 'one', lineColor: RED, progress: 100},
        rows: SAMPLE.map(([name, place, lat, lon, n, years, gen, b]) => ({name, place, kind: '', lat: String(lat), lon: String(lon), n: String(n), years, gen: String(gen), branch: i18n(BRANCH[b][0]), color: BRANCH[b][1]}))});

    /* ═════════ Les lieux d'une tournée toute prête (depuis la base) ═════════ */
    const isBirth = s => /^(birth|birt|naissance|bapt|bapm|chr|bapteme|baptême)/.test(String(s));
    const isBurial = s => /^(burial|buri|inhumation|sepulture|sépulture)/.test(String(s));
    /** les ancêtres (non vivants) : id → {gen, side ('fa'|'mo'), q (4 à 7 : le grand-parent)} ; la personne de départ aussi si elle n'est pas vivante */
    function ancestorsOf(D, root, maxGen = 40) {
        const out = new Map(), todo = [[root.id, 1, '', 0]];
        while (todo.length) { const [id, g, side, q] = todo.shift(); const p = D.byId.get(id); if (!p || out.has(id) || g > maxGen) continue; out.set(id, {gen: g, side, q, p});
            [[p.fa, 'fa'], [p.mo, 'mo']].forEach(([par, sd], j) => { if (!par) return; const s2 = g === 1 ? sd : side, q2 = g === 1 ? 0 : g === 2 ? (side === 'fa' ? 4 : 6) + j : q; todo.push([par, g + 1, s2, q2]); }); }
        return out;
    }
    const split = name => { const parts = String(name || '').split(',').map(x => x.trim()).filter(Boolean); return [parts[0] || '', parts.slice(1, 2).join('')]; };
    /** les lignes du tableau pour une tournée toute prête ; key : tree, fa, mo, 4 à 7 (une branche), todo, graves, monuments */
    async function setRows(key, {mine = null} = {}) {
        if (key === 'mine') return (mine || []).filter(s => isLL(num(s.la ?? s.lat), num(s.lo ?? s.lon))).map(s => ({name: str(s.name, 80), place: str(s.county ?? s.place, 60), kind: '', lat: String(num(s.la ?? s.lat)), lon: String(num(s.lo ?? s.lon)), n: '', years: '', gen: '', branch: '', color: ''}));
        const rows = [];
        if (['todo', 'graves', 'monuments'].includes(key)) {
            const r = await LC.apiGet('tourvisit');
            (r?.rows || []).filter(x => x.set === key).forEach(x => { const pl = str(x.place, 60), nm = key === 'monuments' ? i18n('Monument aux morts de {p}', {p: pl || '?'}) : x.kind === 'mairie' ? i18n('Mairie de {p}', {p: pl || '?'}) : x.kind === 'cimetiere' ? (str(x.name, 70) || i18n('Cimetière de {p}', {p: pl || '?'})) : (str(x.name, 70) || i18n('Archives'));
                rows.push({name: nm, place: pl, kind: x.kind === 'monument' ? 'autre' : x.kind, lat: String(x.lat), lon: String(x.lon), n: x.n ? String(x.n) : '', years: '', gen: '', branch: '', color: ''}); });
            if (key !== 'graves') return dedupe(rows);
        }
        const D = await base(), root = rootOf(D), anc = ancestorsOf(D, root), m = new Map();
        const want = ({side, q}) => key === 'tree' || key === 'graves' ? true : key === 'fa' || key === 'mo' ? side === key : q === Number(key);
        D.events.forEach(([pid, y, slug, pl]) => {
            const a = anc.get(pid); if (!a || D.isLiving(a.p) || !want(a)) return; const ll = D.ll(pl); if (!ll || !isLL(ll[0], ll[1])) return; // 🔒 un vivant : ni ses lieux ni ses dates
            if (key === 'graves' && !isBurial(slug)) return;
            let e = m.get(pl); if (!e) { const [nm, sub] = split(D.placeName(pl)); e = {pl, nm, sub, ll, n: 0, ids: new Set(), y0: Infinity, y1: -Infinity, gen: a.gen, side: a.side, q: a.q}; m.set(pl, e); }
            if (isBirth(slug) && !e.ids.has(pid)) { e.ids.add(pid); e.n++; } else if (key === 'graves') e.n++;
            if (Number.isFinite(y)) { e.y0 = Math.min(e.y0, y); e.y1 = Math.max(e.y1, y); } if (a.gen < e.gen) { e.gen = a.gen; e.side = a.side; e.q = a.q; } });
        [...m.values()].sort((a, b) => b.n - a.n).slice(0, MAXR).forEach(e => { const br = BRANCH[e.q] || BRANCH[e.side];
            rows.push({name: key === 'graves' ? i18n('Cimetière de {p}', {p: e.nm}) : e.nm, place: e.sub, kind: key === 'graves' ? 'cimetiere' : '', lat: String(e.ll[0]), lon: String(e.ll[1]), n: e.n ? String(e.n) : '',
                years: Number.isFinite(e.y0) ? (e.y0 === e.y1 ? String(e.y0) : `${e.y0}–${e.y1}`) : '', gen: String(e.gen), branch: br ? i18n(br[0]) : '', color: br ? br[1] : ''}); });
        return dedupe(rows);
    }
    const dedupe = rows => { const seen = new Set(); return rows.filter(r => { const k = `${Number(r.lat).toFixed(4)},${Number(r.lon).toFixed(4)}|${fold(r.name)}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, MAXR); };
    const SET_TITLE = {tree: 'Tous les villages des ancêtres', fa: 'Les lieux du côté du père', mo: 'Les lieux du côté de la mère', 4: 'Les lieux du grand-père paternel', 5: 'Les lieux de la grand-mère paternelle', 6: 'Les lieux du grand-père maternel', 7: 'Les lieux de la grand-mère maternelle',
        todo: 'Mairies et archives à visiter', graves: 'Cimetières de la famille', monuments: 'Monuments aux morts où figure un ancêtre', mine: 'Ma liste à moi'};
    const NWORD = {graves: 'Personnes dans ces tombes', monuments: 'Noms sur le monument'};
    const EMPTY = {todo: 'Aucune mairie ni archive notée « à visiter » avec sa position : prépare une 🚗 Sortie sur le terrain.', graves: 'Aucun cimetière avec sa position : renseigne les 🪦 Tombes (position GPS) ou les lieux d’inhumation.',
        monuments: 'Aucun « mort pour la France » avec un lieu de naissance placé.', mine: 'Ta liste est vide : ajoute des étapes dans Carte → 🧭 Outils → « 🚗 Préparer un voyage généalogique… ».'};
    async function fromApp(spec, key) {
        const rows = await setRows(key); if (!rows.length) throw new Error(i18n(EMPTY[key] || 'Aucun lieu avec ses coordonnées pour ces ancêtres (ajoute la latitude et la longitude des lieux).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(SET_TITLE[key]), nWord: NWORD[key] ? i18n(NWORD[key]) : '', lineMode: spec.o?.lineMode || 'one'}};
    }
    async function resolve(spec) { try { const S = plan(spec); if (S.pts.length && DC()?.load) await DC().load(baseIdOf(S.pts)).catch(() => {}); await ensureOrder(spec); } catch (_) { /* dessiné quand même */ } return spec; }

    K.tourplay = K.tourplay || {icon: '🚗', label: 'Tournée animée (▶ rejouer le trajet sur la carte)', group: 'Lieux', render, legend: 'bottom', vector: true, noCrit: true, ownPlayer: true, sample, resolve,
        help: 'Le trajet passe par tous les lieux (villages des ancêtres, mairies, cimetières…) dans l’ordre le plus court et se dessine sur la carte, étape par étape, avec un tableau de bord : kilomètres, étape, jours de route, essence. ▶ Rejouer sous le dessin ; export en GIF ou en vidéo WebM. Calculé sur l’ordinateur, à vol d’oiseau : aucun service en ligne.',
        grids: [{key: 'rows', label: 'Les lieux à visiter', cols: [C('name', 'Nom'), C('place', 'Commune ou département'), C('kind', 'Sorte', 'select', {choices: [['', 'Village'], ...Object.entries(LC.VISIT || {}).filter(([k]) => k !== 'eglise').map(([k, v]) => [k, `${v[0]} ${v[2]}`])]}),
            C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('n', 'Ancêtres nés ici', 'number'), C('years', 'Années de présence'), C('gen', 'Génération', 'number'), C('branch', 'Branche'), C('color', 'Couleur de la branche', 'color')]}],
        options: [C('progress', 'Moment montré sur l’image fixe', 'range', {unit: '%', min: 0, max: 100, def: 100}),
            C('startMode', SENS('Départ', 'start'), 'select', {choices: [['first', 'Le premier lieu (ou celui nommé)'], ['home', 'Chez moi'], ['cradle', 'Le berceau de la famille']]}), C('start', 'Départ (nom ; vide = la première ligne)', 'text', {when: s => (s.o?.startMode || 'first') === 'first'}),
            C('homeName', 'Chez moi : le nom', 'text', {when: s => s.o?.startMode === 'home'}), C('homeLat', 'Chez moi : latitude', 'number', {when: s => s.o?.startMode === 'home'}), C('homeLon', 'Chez moi : longitude', 'number', {when: s => s.o?.startMode === 'home'}),
            C('round', 'Revenir au départ', 'check', {def: true}), C('optimise', 'Chercher l’ordre le plus court', 'check', {def: true}),
            C('speed', 'Vitesse moyenne (km/h)', 'range', {min: 5, max: 130, def: 60}), C('hpd', 'Heures de route par jour', 'range', {min: 1, max: 16, def: 8}), C('stopMin', 'Arrêt à chaque lieu', 'range', {unit: 'min', min: 0, max: 240, def: 20}),
            C('conso', 'Consommation (L/100 km)', 'number', {def: 6.5}), C('price', 'Prix du litre', 'number', {unit: '€', def: 1.85}), C('unit', 'Compteur en', 'select', {choices: [['km', 'km'], ['mi', 'miles']]}),
            C('show', 'Montrer pour chaque lieu', 'select', {choices: [['anc', 'Ancêtres nés ici'], ['years', 'Années de présence'], ['none', 'Rien']]}), C('nWord', 'Ce que compte le nombre (ex. : ancêtres nés ici)', 'text', {when: s => (s.o?.show || 'anc') === 'anc'}),
            C('lineMode', 'Couleur du trait', 'select', {choices: [['one', 'Une seule couleur'], ['branch', 'Couleur de la branche'], ['gen', 'Par génération']]}), C('lineColor', 'Couleur du trait', 'color', {def: RED, when: s => (s.o?.lineMode || 'one') === 'one'}),
            C('labels', 'Écrire quelques noms sur la carte', 'check', {def: true})],
        describe: spec => i18n('Tournée animée : {n}.', {n: plural(stopsOf(spec).length, 'lieu')})};
    K.tourplay.app = appOf('tourplay', [['tree', '🏡 Tous les villages des ancêtres', fromApp], ['fa', '🌿 Les lieux du côté du père', fromApp], ['mo', '🌿 Les lieux du côté de la mère', fromApp],
        ['todo', '🏛 Mairies et archives à visiter', fromApp], ['graves', '🪦 Cimetières de la famille', fromApp], ['monuments', '🎖 Monuments aux morts où figure un ancêtre', fromApp]]);
    (ext.diagramAssistantWords = ext.diagramAssistantWords || []).unshift({rx: /rejouer (la|ma) tournee|tournee animee|road ?trip|trajet anime|voiture sur la carte/, kind: 'tourplay', first: true, reason: 'Une tournée animée : le trajet se dessine sur la carte, avec un tableau de bord.'});

    /* ═════════ ▶ Le lecteur : sous le dessin, un canevas posé sur la carte ═════════ */
    const DUR = S => clamp(10000 + S.N * 150, 12000, 60000); // ms pour tout le trajet à ×1
    const RATES = [['0.5', '×0,5'], ['1', '×1'], ['3', '×3'], ['8', '×8']];
    const NS = 'http://www.w3.org/2000/svg';
    function css() {
        if (!hasDom || document.getElementById('tna-css')) return; const st = document.createElement('style'); st.id = 'tna-css';
        st.textContent = `.tna-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 0;max-width:100%;min-width:0}.tna-bar>*{min-width:0}
.tna-bar input[type=range]{flex:1 1 140px;min-width:100px;accent-color:${RED}}.tna-bar select{min-height:36px}.tna-bar .tna-play{background:var(--blue,${BLUE});color:#fff}
.tna-live{flex:1 1 100%;font-size:13px;color:var(--ink,#111);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.tna-note{flex:1 1 100%;font-size:12.5px;color:var(--muted,#5f6670);margin:0;overflow-wrap:anywhere}
.tna-wait{flex:1 1 100%;display:flex;gap:8px;align-items:center;font-size:13px}.tna-wait progress{flex:1;min-width:0}
.tna-exp{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 100%}.tna-pc{font-size:12px;color:var(--muted,#5f6670);margin:2px 0;display:block;overflow-wrap:anywhere}.tna-pc .y{color:#1f8a5b}.tna-pc .n{color:#b42318}
[data-theme=dark] .tna-pc .y{color:#3fb37f}[data-theme=dark] .tna-pc .n{color:#ff8a8a}
.tna-grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px;align-items:start;min-width:0}@media(max-width:900px){.tna-grid{grid-template-columns:minmax(0,1fr)}}
.tna-box{border:2px solid var(--ink,#000);box-shadow:5px 5px 0 var(--blue,${BLUE});background:var(--white,#fff);padding:10px;min-width:0;border-radius:0}
.tna-head{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.tna-tag{display:inline-block;border:2px solid var(--ink,#000);padding:1px 6px;font-size:12px}
.tna-host{min-width:0}.tna-host svg{display:block;width:100%;height:auto;max-width:100%}
.tna-side{display:grid;gap:10px;min-width:0}.tna-side h3{font-size:16px;margin:0}.tna-opt{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;align-items:start;cursor:pointer;padding:6px;border:2px solid transparent}
.tna-opt:has(input:checked){border-color:var(--ink,#000)}.tna-opt input{margin-top:4px}.tna-side details{border-top:2px solid var(--ink,#000);padding-top:8px}.tna-side summary{cursor:pointer;font-weight:600;min-height:32px}
.tna-f{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,130px);gap:8px;align-items:center;margin:6px 0;font-size:14px}.tna-f input,.tna-f select{width:100%;min-width:0}
.tna-fo,.tna-fo canvas{pointer-events:none}.tna-fo canvas{display:block;width:100%;height:100%}.tna-bar{position:static;width:auto}`;
        document.head.appendChild(st);
    }
    const pcLine = (y, n) => `<span class="tna-pc"><span class="y">✓ ${esc(i18n(y))}</span> · <span class="n">✗ ${esc(i18n(n))}</span></span>`;
    const exportsHtml = () => `<div class="tna-exp">${EXPORTS.filter(e => !(e[0] === 'layout' && ro())).map(([k, ic, l]) => `<button type="button" class="button small secondary" data-ta-x="${k}">${ic} ${esc(i18n(l))}</button>`).join('')}</div>
        <div>${EXPORTS.filter(e => !(e[0] === 'layout' && ro())).map(e => pcLine(e[3], e[4])).join('')}</div>`;
    const noteHtml = S => `<p class="tna-note">↗ ${esc(i18n('Trajet à vol d’oiseau, calculé sur l’ordinateur (aucun service en ligne). Les km réels par la route sont souvent 20 à 40 % plus longs.'))}${S?.base?.attr ? ` ${esc(i18n('Fond :'))} ${UI().extLink && S.base.url ? UI().extLink(S.base.url, S.base.attr) : esc('↗ ' + S.base.attr)}` : ''}</p>`;
    /** pose le lecteur sur un dessin (son groupe [data-ta-key]) ; l'état (t, lecture, vitesse) reste sur la boîte du dessin */
    function enhance(g) {
        if (!hasDom || !g || g.__ta) return; const S = SCN.get(g.getAttribute('data-ta-key')); let svg = g.ownerSVGElement; while (svg?.parentElement?.closest('svg')) svg = svg.parentElement.closest('svg'); // (un dessin dans un autre : le format 16:9, A4…)
        const host = svg?.parentElement; if (!S || !host) return;
        g.__ta = 1; css();
        const P = host._ta || (host._ta = {t: clamp(n0(S.spec.o?.progress, 100) / 100, 0, 1), playing: false, rate: Number(prefs().rate) || 1, raf: 0, key: ''});
        if (P.key && SCN.get(P.key)?.P.key !== S.P.key) P.t = 0; // une autre tournée : on repart du début
        P.key = S.key; P.S = S;
        // le canevas, dans le dessin lui-même (il suit sa taille) ; le dessin fixe reste dessous (exports, impression)
        const fo = document.createElementNS(NS, 'foreignObject'); fo.setAttribute('x', '0'); fo.setAttribute('y', '0'); fo.setAttribute('width', String(S.W)); fo.setAttribute('height', String(S.mapH)); fo.setAttribute('class', 'tna-fo');
        const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', i18n('Carte de la tournée qui se dessine')); fo.appendChild(cv); g.appendChild(fo);
        P.cv = cv; P.layer = null; P.layerK = 0;
        let bar = host.querySelector(':scope > .tna-bar');
        if (!bar) {
            bar = document.createElement('div'); bar.className = 'tna-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', i18n('Rejouer la tournée'));
            bar.innerHTML = `<button type="button" class="button small tna-play" data-ta="play" aria-label="${esc(i18n('Lecture'))}">▶</button><button type="button" class="button small secondary" data-ta="restart" aria-label="${esc(i18n('Recommencer'))}" title="${esc(i18n('Recommencer'))}">⏮</button>
                <input type="range" min="0" max="1000" step="1" value="0" data-ta="prog" aria-label="${esc(i18n('Avancement'))}" data-ui-done="1"><select data-ta="rate" aria-label="${esc(i18n('Vitesse'))}">${RATES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
                <output class="tna-live" data-ta-live aria-live="off"></output><div class="tna-wait" data-ta-wait hidden><span>${esc(i18n('Calcul de l’ordre de visite…'))}</span><progress max="100" value="0"></progress></div><div data-ta-note style="flex:1 1 100%;min-width:0"></div>${host.dataset.taNoExp ? '' : exportsHtml()}`;
            svg.after(bar);
            bar.addEventListener('click', e => { const b = e.target.closest('[data-ta],[data-ta-x]'); if (!b) return; const Q = host._ta;
                if (b.dataset.ta === 'play') { if (Q.playing) stop(host); else play(host); }
                else if (b.dataset.ta === 'restart') { stop(host); Q.t = 0; show(host); }
                else if (b.dataset.taX) runExport(b.dataset.taX, Q.S, b); });
            bar.querySelector('[data-ta="prog"]').addEventListener('input', e => { const Q = host._ta, v = Number(e.target.value) / 1000; stop(host); Q.t = v; show(host); });
            bar.querySelector('[data-ta="rate"]').addEventListener('change', e => { host._ta.rate = Number(e.target.value) || 1; savePrefs({rate: host._ta.rate}); });
        }
        bar.querySelector('[data-ta="rate"]').value = String(RATES.some(r => Number(r[0]) === P.rate) ? P.rate : 1);
        bar.querySelector('[data-ta-note]').innerHTML = noteHtml(S);
        P.bar = bar; if (S.N > 300) { P.lazy = true; setTimeout(() => { P.lazy = false; size(host); show(host); }, 0); } else { size(host); show(host); } // beaucoup d'étapes : le premier dessin dans une tâche à part (la page ne se fige pas)
        if (S.pending && !P.computing) { // trop d'étapes pour un calcul tout de suite : par morceaux, avec la barre d'avancement
            P.computing = true; const w = bar.querySelector('[data-ta-wait]'); w.hidden = false;
            ensureOrder(S.spec, k => { w.querySelector('progress').value = Math.round(k * 100); }).then(() => { P.computing = false; w.hidden = true; redraw(host, svg); }).catch(() => { P.computing = false; w.hidden = true; });
        }
        if (!host._taRO && typeof ResizeObserver !== 'undefined') { host._taRO = new ResizeObserver(() => { if (host._ta?.cv?.isConnected) { size(host); show(host); } }); host._taRO.observe(host); }
    }
    /** redessine le diagramme (l'ordre est arrivé) : l'éditeur s'en charge s'il est là */
    function redraw(host, svg) {
        const api = host._taApi; if (api?.redraw) { api.redraw(); return; }
        const vb = svg?.getAttribute('viewBox')?.split(/\s+/).map(Number); const S = host._ta?.S; if (!S || !svg?.isConnected) return;
        svg.outerHTML = R.svg(S.spec, vb?.[2] || S.W + 32); scan();
    }
    function size(host) {
        const P = host._ta, cv = P?.cv; if (!cv) return; const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(2, Math.round((r.width || P.S.W) * dpr)), h = Math.max(2, Math.round((r.height || P.S.mapH) * dpr));
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; P.layer = null; }
    }
    function show(host) {
        const P = host._ta; if (!P?.cv?.isConnected || !P.S || P.lazy) return; const S = P.S, cv = P.cv;
        if (!P.layer) { try { P.layer = staticLayer(S, cv.width / S.W); } catch (_) { P.layer = null; } }
        const g = cv.getContext('2d'); if (g) paint(g, S, P.t, cv.width, cv.height, P.layer);
        const st = stateAt(S, P.t), bar = P.bar; if (!bar) return;
        bar.querySelector('[data-ta="prog"]').value = String(Math.round(P.t * 1000));
        bar.querySelector('[data-ta-live]').textContent = liveTxt(S, st) + ' — ' + (st.done ? i18n('Arrivé !') : i18n('vers {p}', {p: placeOf(st.nextStop)}));
        const pb = bar.querySelector('[data-ta="play"]'); pb.textContent = P.playing ? '⏸' : '▶'; pb.setAttribute('aria-label', i18n(P.playing ? 'Pause' : 'Lecture'));
    }
    function play(host) {
        const P = host._ta; if (!P?.S || P.playing) return; if (P.t >= 1) P.t = 0; P.playing = true; P.last = 0;
        const step = ts => { if (!P.playing) return; if (!P.cv?.isConnected) { P.playing = false; return; } const dt = P.last ? Math.min(100, ts - P.last) : 0; P.last = ts;
            P.t = Math.min(1, P.t + dt / DUR(P.S) * (P.rate || 1)); show(host); if (P.t >= 1) { P.playing = false; show(host); return; } P.raf = requestAnimationFrame(step); };
        show(host); P.raf = requestAnimationFrame(step);
    }
    function stop(host) { const P = host._ta; if (!P) return; P.playing = false; if (P.raf) cancelAnimationFrame(P.raf); P.raf = 0; show(host); }
    let scanT = 0;
    const scan = () => { if (hasDom) document.querySelectorAll('[data-ta-key]').forEach(g => { if (!g.__ta && !g.closest('.h-dg-mini, .h-dg-tile')) enhance(g); }); };
    if (hasDom && typeof MutationObserver !== 'undefined' && document.documentElement) new MutationObserver(() => { clearTimeout(scanT); scanT = setTimeout(scan, 40); }).observe(document.documentElement, {childList: true, subtree: true});
    K.tourplay.afterDraw = (prev, api) => { prev._taApi = api; prev.querySelectorAll('[data-ta-key]').forEach(enhance); };

    /* ═════════ Les exports ═════════ */
    const fileName = (S, x) => (A().safeExportFilename ? A().safeExportFilename(S.spec.o?.title || i18n('tournee'), 'tournee') : 'tournee') + '.' + x;
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const busy = async (btn, fn) => { const old = btn?.textContent; if (btn) btn.disabled = true; try { return await fn(k => { if (btn) btn.textContent = `⏳ ${Math.round(k * 100)} %`; }); } catch (e) { toast(e?.message || String(e), 'error'); return null; } finally { if (btn) { btn.disabled = false; btn.textContent = old; } } };
    async function exportGif(S, btn) {
        if (!EX()?.encodeFrames) { toast(i18n('L’encodeur GIF de l’app n’est pas chargé.'), 'error'); return null; }
        return busy(btn, async prog => { const W = 480, H = Math.round(W * S.mapH / S.W / 2) * 2, secs = 8, layer = staticLayer(S, W / S.W);
            const r = await EX().encodeFrames({W, H, fps: 8, total: secs, format: 'gif', draw: async (g, tt) => paint(g, S, Math.min(1, tt / (secs - 1)), g.canvas.width, g.canvas.height, layer), onProgress: prog});
            download(r.blob, fileName(S, 'gif')); toast(i18n('✓ GIF exporté.')); return r.blob; });
    }
    /** 🎬 WebM : le canevas filmé par le navigateur (MediaRecorder) ; sinon l'encodeur vidéo de l'app ; sinon un message clair */
    async function exportWebm(S, btn) {
        const mime = typeof MediaRecorder !== 'undefined' ? ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported?.(m)) : '';
        const W = 960, H = Math.round(W * S.mapH / S.W / 2) * 2, secs = clamp(6 + S.N * .05, 8, 20);
        if (mime && document.createElement('canvas').captureStream) return busy(btn, async prog => {
            const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), layer = staticLayer(S, W / S.W);
            paint(g, S, 0, W, H, layer); const rec = new MediaRecorder(cv.captureStream(30), {mimeType: mime, videoBitsPerSecond: 4e6}), chunks = [];
            rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); }; const done = new Promise(ok => { rec.onstop = ok; }); rec.start(250);
            const t0 = performance.now(); await new Promise(ok => { const tick = () => { const k = (performance.now() - t0) / 1000 / secs; paint(g, S, Math.min(1, k * 1.08), W, H, layer); prog(Math.min(1, k)); if (k >= 1) ok(); else setTimeout(tick, 33); }; tick(); });
            rec.stop(); await done; const blob = new Blob(chunks, {type: 'video/webm'}); download(blob, fileName(S, 'webm')); toast(i18n('✓ Vidéo exportée ({format}).', {format: 'WebM'})); return blob; });
        if (EX()?.encodeFrames) return busy(btn, async prog => { const layer = staticLayer(S, W / S.W);
            const r = await EX().encodeFrames({W, H, fps: 25, total: secs, format: 'webm', draw: async (g, tt) => paint(g, S, Math.min(1, tt / (secs - 1)), g.canvas.width, g.canvas.height, layer), onProgress: prog});
            download(r.blob, fileName(S, 'webm')); toast(i18n('✓ Vidéo exportée ({format}).', {format: 'WebM'})); return r.blob; });
        toast(i18n('Ce navigateur ne sait pas fabriquer de vidéo WebM : choisis le GIF.'), 'error'); return null;
    }
    /** 🖨 la liste dans l'ordre : celle de la « Tournée de visites » (jusqu'à 60 lieux), sinon un tableau */
    function printList(S) {
        const ord = S.route.filter((_, i) => S.visit[i] || S.P.stops[S.route[i]].home).filter((s, i, a) => a.indexOf(s) === i).map(i => S.P.stops[i]);
        const title = S.spec.o?.title || i18n('Ma tournée'); let body = '';
        if (ord.length <= 60 && K.tour) body = R.svg({kind: 'tour', o: {title, round: S.P.round, optimise: false, speed: S.speed, labels: true}, rows: ord.map(x => ({name: x.name, kind: x.kind || 'autre', place: x.place, lat: String(x.ll[0]), lon: String(x.ll[1]), note: ''}))}, 760);
        else { let cumKm = 0; body = `<h1>${esc(title)}</h1><table><thead><tr><th>#</th><th>${esc(i18n('Lieu'))}</th><th>${esc(i18n('km (à vol d’oiseau)'))}</th></tr></thead><tbody>${ord.map((x, i) => { const d = i ? km(ord[i - 1].ll, x.ll) : 0; cumKm += d; return `<tr><td>${i + 1}</td><td>${esc(placeOf(x))}</td><td>${i ? `+${fmt(d, d < 10 ? 1 : 0)} (${fmt(cumKm, 0)})` : esc(i18n('départ'))}</td></tr>`; }).join('')}</tbody></table>`; }
        const doc = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4;margin:12mm}body{font:12px system-ui,sans-serif;color:#111}svg{width:100%;height:auto}table{width:100%;border-collapse:collapse}td,th{border:1px solid #111;padding:4px 6px;text-align:left}h1{font-size:18px}</style></head><body>${body}<p>${esc(i18n('Trajet à vol d’oiseau, calculé sur l’ordinateur (aucun service en ligne). Les km réels par la route sont souvent 20 à 40 % plus longs.'))}</p></body></html>`;
        if (UI().printDocument) UI().printDocument(doc, {title}); else toast(i18n('L’impression n’est pas disponible ici.'), 'error');
        return doc;
    }
    function toLayout(S) {
        if (ro()) { toast(i18n('Mode consultation : lecture seulement.')); return; }
        if (!ext.carres?.toLayout) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
        const end = stateAt(S, 1); ext.carres.toLayout(S.spec.o?.title || i18n('Ma tournée'), R.svg(S.spec, 900), [liveTxt(S, end), i18n('Trajet à vol d’oiseau, calculé sur l’ordinateur (aucun service en ligne). Les km réels par la route sont souvent 20 à 40 % plus longs.')]);
    }
    const runExport = (k, S, btn) => { if (!S) return; if (k === 'gif') exportGif(S, btn); else if (k === 'webm') exportWebm(S, btn); else if (k === 'print') printList(S); else if (k === 'layout') toLayout(S); };

    /* ═════════ 🗺 Carte → 🧭 Outils → « 🚗 Rejouer la tournée… » ═════════ */
    const f2 = (label, input) => `<label class="tna-f"><span>${esc(i18n(label))}</span>${input}</label>`;
    const sel = (k, list, v) => `<select data-ta-o="${k}">${list.map(([x, l]) => `<option value="${esc(x)}"${String(v) === String(x) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>`;
    const numIn = (k, v, min, max, step = 1) => `<input type="number" data-ta-o="${k}" value="${esc(v)}" min="${min}" max="${max}" step="${step}" inputmode="decimal">`;
    /** opts : {rows, title} pour une tournée déjà prête (diagramme « Tournée de visites ») ; sinon la tournée choisie dans « Quels lieux visiter ? » */
    function openTour(opts = {}) {
        if (!ext.openDialog) { toast(i18n('La carte n’est pas encore prête : réessaie dans un instant.'), 'error'); return null; }
        css(); const p = prefs(), own = Array.isArray(opts.rows);
        const body = `<div class="tna-grid"><section class="tna-box" data-ta-main><div class="tna-head"><b data-ta-title></b><span class="tna-tag" data-ta-count></span></div>
            <div class="tna-wait" data-ta-load hidden><span data-ta-load-t></span><progress max="100" value="0"></progress></div><p class="muted" data-ta-msg hidden></p><div class="tna-host" data-ta-host data-ta-no-exp="1"></div></section>
            <aside class="tna-box tna-side"><h3>${esc(i18n('Quels lieux visiter ?'))}</h3><div role="radiogroup" aria-label="${esc(i18n('Quels lieux visiter ?'))}">${own ? `<label class="tna-opt"><input type="radio" name="ta-set" value="own" checked><span>🚗 ${esc(opts.title || i18n('Ma tournée'))}</span></label>` : ''}
            ${SETS.map(([k, ic, l, y, n]) => `<label class="tna-opt"><input type="radio" name="ta-set" value="${k}"${!own && p.set === k ? ' checked' : ''}><span>${ic} ${esc(i18n(l))}${pcLine(y, n)}</span></label>`).join('')}</div>
            <label class="tna-f" data-ta-branch-row${p.set === 'branch' && !own ? '' : ' hidden'}><span>${esc(i18n('La branche'))}</span>${sel('branch', BRANCHES, p.branch)}</label>
            <details data-ta-adv><summary>⚙️ ${esc(i18n('Réglages avancés'))} ▸</summary>
            ${f2(SENS('Départ', 'start'), sel('start', [['first', 'Le premier lieu'], ['home', 'Chez moi'], ['cradle', 'Le berceau de la famille']], p.start))}
            <label class="tna-f" data-ta-home-row${p.start === 'home' ? '' : ' hidden'}><span>${esc(i18n('Chez moi (un lieu de ta base)'))}</span><input type="text" data-ta-o="home" value="${esc(p.home)}" list="ta-places" autocomplete="off"></label><datalist id="ta-places"></datalist>
            ${f2('Revenir au départ', sel('round', [['1', 'Oui'], ['0', 'Non']], p.round === false ? '0' : '1'))}${f2('Vitesse moyenne (km/h)', numIn('speed', p.speed, 5, 130))}${f2('Heures de route par jour', numIn('hpd', p.hpd, 1, 16))}
            ${f2('Arrêt à chaque lieu (min)', numIn('stopMin', p.stopMin, 0, 240))}${f2('Consommation (L/100 km)', numIn('conso', p.conso, 0, 40, .1))}${f2('Prix du litre (€)', numIn('price', p.price, 0, 20, .01))}
            ${f2('Compteur en', sel('unit', [['km', 'km'], ['mi', 'miles']], p.unit))}${f2('Montrer pour chaque lieu', sel('show', [['anc', 'Ancêtres nés ici'], ['years', 'Années de présence'], ['none', 'Rien']], p.show))}
            ${f2('Couleur du trait', sel('lineMode', [['one', 'Une seule couleur'], ['branch', 'Couleur de la branche'], ['gen', 'Par génération']], p.lineMode))}<div class="tna-f" data-ta-color-row><span>${esc(i18n('Couleur'))}</span><span data-ta-color></span></div>
            <p class="tna-pc">${esc(i18n('Jusqu’à plusieurs milliers d’étapes : le calcul se fait par morceaux, avec une barre d’avancement.'))}${ro() ? ' ' + esc(i18n('Mode consultation : les réglages ne sont pas enregistrés.')) : ''}</p>
            ${ro() ? '' : `<button type="button" class="button small secondary" data-ta-reset>↺ ${esc(i18n('Réglages d’origine'))}</button>`}</details>
            ${exportsHtml()}</aside></div>`;
        const dlg = ext.openDialog({eyebrow: i18n('CARTE'), title: '🚗 ' + i18n('Rejouer la tournée'), wide: true, submitLabel: 'Fermer', body, onSubmit: () => true});
        dlg.classList.add('tna-dlg');
        const $ = s => dlg.querySelector(s), host = $('[data-ta-host]');
        let cur = {rows: own ? opts.rows : [], o: {}}, ver = 0, places = null;
        const o = () => { const q = prefs(); return {...q, ...(dlg._o || {})}; };
        dlg._o = {}; // les réglages de cette fenêtre (gardés aussi en consultation, sans être enregistrés)
        const set = patch => { Object.assign(dlg._o, patch); savePrefs(patch); };
        // 🎨 la couleur du trait : le sélecteur de couleurs de l'app (UI.colorField)
        const cf = UI().colorField ? UI().colorField({name: 'ta-line', value: o().lineColor || RED, compact: true}) : null;
        if (cf) { $('[data-ta-color]').appendChild(cf); cf.input.addEventListener('change', () => { set({lineColor: cf.value}); draw(); }); }
        $('[data-ta-color-row]').hidden = (o().lineMode || 'one') !== 'one';
        const specNow = () => { const q = o(); const home = q.start === 'home' ? homeLL(q.home) : null;
            return {kind: 'tourplay', rows: cur.rows, o: {startMode: home ? 'home' : q.start === 'cradle' ? 'cradle' : 'first', homeName: home?.name || '', homeLat: home ? String(home.ll[0]) : '', homeLon: home ? String(home.ll[1]) : '', round: q.round !== false,
                speed: q.speed, hpd: q.hpd, stopMin: q.stopMin, conso: q.conso, price: q.price, unit: q.unit, show: q.show, nWord: cur.o.nWord || '', lineMode: q.lineMode, lineColor: q.lineColor, labels: true, progress: 0, title: ''}}; };
        const homeLL = name => { const f0 = fold(name); if (!f0 || !places) return null; const hit = places.find(x => fold(x.name) === f0) || places.find(x => fold(x.name).startsWith(f0)); return hit || null; };
        const msg = t => { const m = $('[data-ta-msg]'); m.hidden = !t; m.textContent = t || ''; };
        const loadBar = (on, label = '', k = 0) => { const w = $('[data-ta-load]'); w.hidden = !on; $('[data-ta-load-t]').textContent = label; w.querySelector('progress').value = Math.round(k * 100); };
        async function draw(first = false) {
            const v = ++ver, spec = specNow(); if (!spec.rows.length) { host.innerHTML = ''; return; }
            $('[data-ta-count]').textContent = plural(spec.rows.length, 'lieu');
            loadBar(true, i18n('Calcul de l’ordre de visite…'), 0);
            try { await ensureOrder(spec, k => { if (v === ver) loadBar(true, i18n('Calcul de l’ordre de visite…'), k); }); const S0 = plan(spec); if (DC()?.load && S0.pts.length) await Promise.race([DC().load(baseIdOf(S0.pts)).catch(() => {}), new Promise(ok => setTimeout(ok, 4000))]); }
            finally { if (v === ver) loadBar(false); }
            if (v !== ver || !dlg.isConnected) return;
            const old = host._ta; if (old) { stop(host); } const keepT = old && !first ? old.t : 0;
            host.innerHTML = R.svg(spec, clamp(host.clientWidth || 700, 300, 1400)); host.querySelectorAll('[data-ta-key]').forEach(enhance);
            if (host._ta) { host._ta.t = keepT; show(host); }
            if (first && !calm()) play(host); // « Réduire les animations » : rien ne part tout seul
        }
        async function loadSet(k) {
            msg(''); const v = ++ver; host.innerHTML = ''; $('[data-ta-count]').textContent = '';
            if (k === 'own') { cur = {rows: opts.rows, o: {}}; $('[data-ta-title]').textContent = opts.title || i18n('Ma tournée'); return draw(true); }
            const key = k === 'branch' ? String(o().branch || 'fa') : k;
            $('[data-ta-title]').textContent = i18n(SET_TITLE[key] || SET_TITLE[k] || '');
            loadBar(true, i18n('Lecture des lieux…'), .1);
            try {
                const mine = k === 'mine' ? (ext.carteAjouts?.prefs?.().voyage?.stops || []) : null;
                const rows = await setRows(key, {mine}); if (v !== ver) return;
                if (!rows.length) { loadBar(false); msg(i18n(EMPTY[key] || 'Aucun lieu avec ses coordonnées pour ces ancêtres (ajoute la latitude et la longitude des lieux).')); return; }
                cur = {rows, o: {nWord: NWORD[key] ? i18n(NWORD[key]) : ''}}; ver++; await draw(true);
            } catch (e) { if (v === ver) { loadBar(false); msg('⚠️ ' + (e?.message || e)); } }
        }
        dlg.addEventListener('change', e => {
            const r = e.target.closest('input[name="ta-set"]'); if (r) { $('[data-ta-branch-row]').hidden = r.value !== 'branch'; if (r.value !== 'own') set({set: r.value}); loadSet(r.value); return; }
            const el = e.target.closest('[data-ta-o]'); if (!el) return; const k = el.dataset.taO;
            let v = el.value; if (['speed', 'hpd', 'stopMin', 'conso', 'price'].includes(k)) { v = Number(String(v).replace(',', '.')); if (!Number.isFinite(v)) return; } if (k === 'round') v = v === '1';
            set({[k]: v});
            if (k === 'branch') { loadSet('branch'); return; }
            if (k === 'start') $('[data-ta-home-row]').hidden = v !== 'home';
            if (k === 'lineMode') $('[data-ta-color-row]').hidden = v !== 'one';
            if (k === 'home' && v && !homeLL(v)) toast(i18n('Lieu introuvable : choisis un lieu de ta base (avec sa position).'), 'error');
            draw();
        });
        $('[data-ta-reset]')?.addEventListener('click', () => { const before = prefs(), had = {...dlg._o};
            try { localStorage.removeItem(KEY); } catch (_) { /* sans stockage */ } dlg._o = {}; draw();
            A().undoToast?.(i18n('Réglages d’origine remis'), {undo: () => { savePrefs(before); dlg._o = had; draw(); }}); });
        dlg.addEventListener('click', e => { const b = e.target.closest('.tna-side [data-ta-x]'); if (b) runExport(b.dataset.taX, host._ta?.S, b); });
        // les lieux de la base (pour « Chez moi ») : seulement des noms de lieux avec leur position
        base().then(D => { places = Object.entries(D.places || {}).filter(([, v]) => isLL(v?.[1], v?.[2])).map(([, v]) => ({name: String(v[0]).split(',')[0].trim(), ll: [v[1], v[2]]}));
            const dl = dlg.querySelector('#ta-places'); if (dl) dl.innerHTML = [...new Set(places.map(x => x.name))].sort().slice(0, 3000).map(n => `<option value="${esc(n)}"></option>`).join(''); if (o().start === 'home') draw(); }).catch(() => {});
        loadSet(own ? 'own' : (dlg.querySelector('input[name="ta-set"]:checked')?.value || 'tree'));
        return dlg;
    }
    (ext.mapToolsMenu = ext.mapToolsMenu || []).push(part => (part === 'measure' ? [{icon: '🚗', label: i18n('Rejouer la tournée…'), run: () => openTour()}] : []));
    // 🚗 la « Tournée de visites » : ▶ ses lieux rejoués (sans rien changer à son dessin)
    if (K.tour && !K.tour.afterDraw) K.tour.afterDraw = (prev, api) => {
        if (!hasDom || prev.querySelector(':scope > .tna-tourbtn')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary tna-tourbtn'; b.textContent = '▶ ' + i18n('Rejouer la tournée');
        b.addEventListener('click', () => { const s = api.spec(); openTour({title: s.o?.title || i18n('Ma tournée'), rows: rowsOf(s, 'rows', MAXR).map(r => ({name: r.name, place: r.place, kind: r.kind === 'eglise' ? 'autre' : r.kind, lat: r.lat, lon: r.lon, n: '', years: '', gen: '', branch: '', color: ''}))}); });
        prev.appendChild(b);
    };

    ext.tourneeAnimee = {openTour, ensureOrder, sceneOf, frameOps, stateAt, setRows, enhance, exportGif, exportWebm, printList, plan, KEY, SETS, play: host => play(host), stop: host => stop(host)};
})();
