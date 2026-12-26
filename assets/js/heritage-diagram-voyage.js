/* LCNDA — 🧭 « Carte de voyage », dans Graphiques → Diagrammes → Nouveau diagramme → Cartes
 * (maquette validée : docs/design/carte-voyage.html ; l'idée : les cartes historiques d'expédition).
 *  Plusieurs trajets (colonne « Trajet ») d'une couleur chacun (pastille de couleur de l'app), des petites flèches de sens sur
 *  chaque tronçon ; un symbole par sorte d'étape : ⚓ départ, ★ escale, ▲ passage, ✝ décès, ⌂ installation, et le « point de
 *  passage sans arrêt » (ni symbole ni nom : il fait seulement contourner les côtes) ; la date en italique à côté du lieu ; le nom
 *  de l'époque et le nom d'aujourd'hui entre parenthèses (colonne « Nom actuel », ou pris dans l'app : ancien nom noté sur
 *  l'événement, anciens noms du lieu, historique des communes de l'INSEE — lib/carte_voyage.php) ; un encart zoomé sur un endroit
 *  chargé (tout seul, un cadre tapé, ou o.zooms comme les vignettes de la carte colorée) ; le nom des mers et océans (petite liste
 *  livrée ici) quand le fond est le monde ou un continent ; un cartouche (titre, et les dates à droite) dans une police à
 *  empattement (liste commune des polices : LCNDA_FONTS) ; une légende (les trajets, les symboles).
 *  Le fond : n'importe quel fond de l'app (« Fond de carte » dans les réglages simples = le même que ⚙️ Personnaliser → 🗺 Fond de
 *  carte : ext.diagramFondCarte.menu), sa source écrite en bas avec ↗.
 *  Réutilise : le cadrage et les fonds (ext.diagramLoinDe.kit.frame, ext.diagramCartes), la lecture ▶ étape par étape de la
 *  « Carte qui raconte » (ext.diagramCartes2.STORY, ext.storyMap : ◀ ▶, curseur, vitesse), la lecture des fichiers GPS du Parcours
 *  GPS (ext.diagramCartesPlus9.G9.parse), l'ordre le plus court de la Tournée de visites (ext.diagramLot17c.tour), l'atelier de
 *  mise en page (ext.diagramPlus7.toLayout).
 *  « Depuis l'app » : les voyages d'une personne (naissance → résidences, armée, émigration → décès, sortes devinées d'après les
 *  événements), deux personnes côte à côte, une tournée de visites, une trace GPS, ou à la main (onglet Données).
 *  Rien ne part sur Internet (sauf les tuiles d'un fond en ligne si on le choisit). Jamais un vivant ni une fiche confidentielle
 *  (filtré côté serveur : api.php?action=carte_voyage). Mode consultation et invités du wifi : on regarde seulement.
 *  Essai : tests/test-carte-voyage.js. API : LCNDA_EXT.diagramVoyage = {TYPES, typeOf, stopsOf, fromRoute, sample, SEAS, KIND}
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, LD = ext.diagramLoinDe; if (!P2 || !LD?.kit) return;
    const {T, esc, num, clamp, r1, r2, fold, str, C, pl, yearOf, bindGo, val, startId, personField, pickedId, REC, i18n, A, DR, GC, color} = P2.H;
    const KIT = LD.kit;
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const textW = (s, fs) => (DR.textW ? DR.textW(String(s ?? ''), fs) : String(s ?? '').length * fs * .56);
    const rowsOf = spec => (Array.isArray(spec.rows) ? spec.rows : []).filter(r => r && typeof r === 'object').slice(0, 2000);
    let seq = 0;

    /* ═════════ Les sortes d'étapes ═════════ */
    const TYPES = {depart: ['⚓\uFE0E', 'Départ'], escale: ['★', 'Escale'], passage: ['▲', 'Passage'], deces: ['✝', 'Décès'], install: ['⌂', SENS('Installation', 'settlement')], way: ['', 'Point de passage sans arrêt']};
    const TYPE_KEYS = Object.keys(TYPES);
    /** la sorte d'une ligne : la clé, le symbole, ou un mot (« départ », « embarquement », « mort », « sans arrêt »…) ; vide = escale */
    function typeOf(v) {
        const raw = String(v ?? '').trim(); if (!raw) return 'escale';
        if (TYPES[raw]) return raw;
        if (raw.includes('⚓')) return 'depart'; if (raw.includes('★') || raw.includes('☆')) return 'escale'; if (raw.includes('▲')) return 'passage';
        if (raw.includes('✝') || raw.includes('†')) return 'deces'; if (raw.includes('⌂')) return 'install';
        const s = fold(raw);
        if (/sans arret|waypoint|virage|contour|point de passage/.test(s)) return 'way';
        if (/depart|embarq|partir|partance/.test(s)) return 'depart';
        if (/deces|mort|decede|inhum|sepult|enterr/.test(s)) return 'deces';
        if (/install|resid|domicil|etabl|arrivee definitive|immigr/.test(s)) return 'install';
        if (/passage|passe|transit/.test(s)) return 'passage';
        return 'escale';
    }
    const PAL = ['#b3122e', '#1f5fa8', '#2e7d32', '#c76a00', '#6a3d9a', '#00838f', '#8d6e63', '#d81b60'];
    const NROUTE = 8;
    const routeColor = (o, i) => color(o['rc' + (i + 1)], PAL[i % PAL.length]);

    /* ═════════ Les mers et océans (étiquettes posées à la main, en degrés) ═════════
     * [nom, longitude, latitude, sorte] : o = océan (cartes du monde, d'un continent), s = mer ou golfe (pas trop serré), r = estuaire (zoomé) */
    const SEAS = [
        ['Océan Atlantique Nord', -40, 33, 'o'], ['Océan Atlantique Sud', -18, -28, 'o'], ['Océan Pacifique Nord', -150, 28, 'o'], ['Océan Pacifique Sud', -125, -28, 'o'],
        ['Océan Pacifique', 165, 12, 'o'], ['Océan Indien', 78, -22, 'o'], ['Océan Arctique', -20, 80, 'o'], ['Océan Austral', 60, -60, 'o'],
        ['Mer Méditerranée', 17.5, 34.5, 's'], ['Mer du Nord', 3, 56, 's'], [SENS('Manche', 'english-channel'), -2.6, 50.0, 's'], ['Golfe de Gascogne', -5, 45.6, 's'], ['Mer Baltique', 19.5, 56.6, 's'],
        ['Mer Noire', 34, 43.3, 's'], ['Mer des Caraïbes', -75, 15, 's'], ['Golfe du Mexique', -90, 25, 's'], ['Mer Rouge', 38, 20.5, 's'], ['Mer d’Arabie', 64, 15, 's'],
        ['Golfe de Guinée', 3, 1.5, 's'], ['Mer de Chine méridionale', 114, 13, 's'], ['Mer du Japon', 135, 40, 's'], ['Mer de Tasman', 160, -38, 's'], ['Mer de Norvège', 3, 68, 's'],
        ['Mer Tyrrhénienne', 12, 39.7, 's'], ['Mer Adriatique', 15.8, 42.8, 's'], ['Mer Égée', 25, 38.6, 's'], ['Mer Celtique', -7.5, 50.6, 's'], ['Mer d’Irlande', -5, 53.8, 's'],
        ['Baie d’Hudson', -86, 60, 's'], ['Mer de Béring', -178, 58, 's'], ['Golfe du Bengale', 88, 14, 's'], ['Mer de Corail', 155, -17, 's'],
        ['Río de la Plata', -56.9, -35.15, 'r'], ['Golfe du Saint-Laurent', -62, 48, 'r'], ['Estuaire de la Gironde', -1, 45.45, 'r'], ['Golfe du Lion', 4, 42.9, 'r']];

    /* ═════════ Les lignes du tableau → des trajets ═════════ */
    /** {routes: [{name, i, stops: [{row, type, lon, lat, name, now, date, y, note}]}], unknown} ; un lieu cherché une seule fois */
    function stopsOf(spec, bases) {
        const routes = new Map(), unknown = new Set(), memo = new Map(), at = s => { if (!s) return null; if (!memo.has(s)) memo.set(s, GC.placeOf(spec, s, bases)); return memo.get(s); };
        rowsOf(spec).forEach((r, i) => {
            const place = str(r.place, 140), now = str(r.now, 100), type = typeOf(r.type); if (!place && !now) return;
            const rn = str(r.trajet, 80) || i18n('Trajet'); if (!routes.has(rn)) routes.set(rn, {name: rn, i: routes.size, stops: []});
            const p = at(place) || at(now); if (!p) { if (type !== 'way' && unknown.size < 30) unknown.add((place || now).slice(0, 40)); return; }
            const name = type === 'way' ? '' : str(p[2] || place || now, 100);
            routes.get(rn).stops.push({row: i, type, lon: p[0], lat: p[1], name, now: now && fold(now) !== fold(name) ? now : '', date: str(r.date, 60), y: yearOf(r.date), note: str(r.note, 200)});
        });
        return {routes: [...routes.values()].slice(0, 24), unknown: [...unknown]};
    }
    /** la boîte des trajets, avec une marge, élargie pour ne pas faire une carte trop haute */
    function boxOf(routes) {
        let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
        routes.forEach(R => R.stops.forEach(p => { w = Math.min(w, p.lon); e = Math.max(e, p.lon); s = Math.min(s, p.lat); n = Math.max(n, p.lat); }));
        if (!Number.isFinite(w)) return null;
        let dx = Math.max(.6, (e - w) * .14), dy = Math.max(.4, (n - s) * .14);
        const k = Math.cos(clamp((s + n) / 2, -70, 70) * Math.PI / 180), lonSpan = (e - w + 2 * dx) * k, latSpan = n - s + 2 * dy;
        if (lonSpan < latSpan * 1.25) dx += (latSpan * 1.25 - lonSpan) / k / 2;
        return [clamp(w - dx, -180, 180), clamp(s - dy, -84, 84), clamp(e + dx, -180, 180), clamp(n + dy, -84, 84)];
    }
    const mapOfBox = (o, box) => o.map || (box && KIT.inFrance(box) && box[2] - box[0] < 12 ? 'fr' : 'monde');
    const boxOk = s => { const q = String(s ?? '').split(/[;,\s]+/).filter(Boolean).map(Number); return q.length === 4 && q.every(Number.isFinite) && q[2] > q[0] && q[3] > q[1] && q[2] - q[0] <= 90 && q[3] - q[1] <= 60 ? q : null; };

    /* ═════════ Le dessin ═════════ */
    const fontOf = k => { const F = window.LCNDA_FONTS; let st = ''; try { st = k && F?.stack ? F.stack(k) : ''; } catch (_) { st = ''; } return st || 'Garamond,"EB Garamond","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif'; };
    const SERIF = 'Garamond,"EB Garamond","Palatino Linotype",Palatino,Georgia,serif';
    const chromeOf = o => { try { return ext.diagramFondCarte?.chrome?.(o) || null; } catch (_) { return null; } };
    /** la source du fond (et des tuiles choisies), avec ↗ */
    function attribution(o, base, ctx) {
        let t = GC.attrOf(base, ctx) || '';
        const b = ext.diagramFondCarte?.read?.(o) || {};
        if (b.tile) { let host = ''; try { const u = A()?.mapTileUrlOnline?.(b.tile, 3, 4, 2); if (u) host = new URL(u, typeof location !== 'undefined' ? location.href : 'http://x/').host; } catch (_) {}
            const nm = (() => { try { return ext.diagramFondCarte?.label?.(o) || b.tile; } catch (_) { return b.tile; } })();
            t = (t ? t + ' ; ' : '') + i18n('tuiles : {name}', {name: nm}) + (host ? ' — ' + host : ''); }
        return t ? t + ' ↗' : '';
    }
    /** un tronçon de courbe (Catmull-Rom) entre P[i] et P[i+1] : [c1, c2] ; deux points seulement : un arc léger */
    function ctrl(P, i, bend) {
        const p1 = P[i], p2 = P[i + 1];
        if (P.length === 2) { const dx = p2[0] - p1[0], dy = p2[1] - p1[1]; return [[p1[0] + dx / 3 - dy * bend, p1[1] + dy / 3 + dx * bend], [p2[0] - dx / 3 - dy * bend, p2[1] - dy / 3 + dx * bend]]; }
        const p0 = P[i - 1] || p1, p3 = P[i + 2] || p2;
        return [[p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]];
    }
    /** une petite flèche pleine, pointée dans le sens du trajet */
    const arrow = (x, y, ang, a, fill, halo) => { const c = Math.cos(ang), s = Math.sin(ang), pt = (u, v) => `${r1(x + u * c - v * s)},${r1(y + u * s + v * c)}`;
        return `<path class="cv-arrow" d="M${pt(a, 0)}L${pt(-a * .8, a * .62)}L${pt(-a * .35, 0)}L${pt(-a * .8, -a * .62)}Z" fill="${fill}" stroke="${halo}" stroke-width=".7" stroke-linejoin="round"/>`; };
    /** les trajets sur une projection : lignes (fait plein, à venir en pointillés), flèches ; renvoie aussi les points écran */
    function routesSvg(routes, pr, {o, lw, curRow, arrows, halo, scale = 1}) {
        let svg = '';
        routes.forEach(R => {
            const P = R.stops.map(s => pr.p(s.lon, s.lat)).filter(q => q && Number.isFinite(q[0]) && Number.isFinite(q[1])); if (P.length < 2) return;
            const c = routeColor(o, R.i), long = i => Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) >= 22 * scale; let done = '', todo = '', marks = '', lastA = null;
            let endI = P.length - 2; while (endI > 0 && !long(endI)) endI--; // « seulement à l'arrivée » : sur le dernier tronçon assez long pour la porter
            for (let i = 0; i < P.length - 1; i++) {
                const [c1, c2] = ctrl(P, i, .12), p1 = P[i], p2 = P[i + 1], seg = `M${r1(p1[0])},${r1(p1[1])}C${r1(c1[0])},${r1(c1[1])} ${r1(c2[0])},${r1(c2[1])} ${r1(p2[0])},${r1(p2[1])}`;
                const isDone = R.stops[i + 1].row <= curRow; if (isDone) done += seg; else todo += seg;
                if (arrows === 'none' || (arrows === 'end' ? i !== endI : !long(i))) continue;
                const mx = (p1[0] + 3 * c1[0] + 3 * c2[0] + p2[0]) / 8, my = (p1[1] + 3 * c1[1] + 3 * c2[1] + p2[1]) / 8, tx = p2[0] + c2[0] - c1[0] - p1[0], ty = p2[1] + c2[1] - c1[1] - p1[1];
                if (lastA && Math.hypot(mx - lastA[0], my - lastA[1]) < 46 * scale) continue; lastA = [mx, my];
                marks += arrow(mx, my, Math.atan2(ty, tx), clamp(lw * 2.4, 5, 14) * (num(o.arrowSize) || 1), isDone ? c : '#8a929c', halo);
            }
            svg += `<g class="cv-route" data-cv-route="${R.i}" data-cv-color="${c}">${done ? `<path d="${done}" fill="none" stroke="${c}" stroke-width="${r2(lw)}" stroke-linecap="round" stroke-linejoin="round"/>` : ''}${todo ? `<path d="${todo}" fill="none" stroke="#8a929c" stroke-width="${r2(lw * .6)}" stroke-dasharray="5 5" stroke-opacity=".8"/>` : ''}${marks}</g>`;
        });
        return svg;
    }
    const sym = (x, y, type, size, ink, halo, extra = '') => `<text class="cv-sym" data-cv-type="${type}" x="${r1(x)}" y="${r1(y)}" font-size="${r2(size)}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="${ink}" stroke="${halo}" stroke-width="${r2(size / 5)}" stroke-linejoin="round" paint-order="stroke" style="font-variant-emoji:text"${extra}>${TYPES[type][0]}</text>`;
    const hit = (b, list) => list.some(q => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]));

    function voyagemap(spec, W, fs) {
        const o = spec.o || {}, B0 = P2.H.bases(spec, W); if (B0.wait) return B0.wait;
        const {routes, unknown} = stopsOf(spec, B0.list), box0 = boxOf(routes);
        const o2 = {...o, map: mapOfBox(o, box0)}, s2 = {...spec, o: o2};
        const F = KIT.frame(s2, W, box0 || GC.MAPS[GC.mapOf(o2)].view); if (F.wait) return F.wait;
        const {pr, w, h} = F, th = chromeOf(o2) || {panel: '#ffffff', text: '#1d1d1f', stroke: '#111111', halo: '#ffffff', muted: '#555555'};
        const ink = th.dark ? '#f4f6fa' : th.text === '#333333' ? '#111111' : th.text, halo = th.dark ? '#0d121b' : (o2.mapBg ? th.halo : color(o2.seaColor, GC.SEA));
        const seaInk = th.dark ? '#8fb8e6' : th.text === '#4a3410' ? '#5a4a2a' : '#3c6fa8';
        const ls = clamp(num(o.labelSize) || 1, .5, 2.5), lw = clamp(fs * .24 * (num(o.lineWidth) || 1), 1, 10);
        const all = routes.flatMap(R => R.stops), steps = all.filter(s => s.type !== 'way').sort((a, b) => a.row - b.row), n = steps.length;
        const cur = o.anim ? clamp(Math.round(num(o.step ?? -1)), -1, n - 1) : -1, curRow = cur < 0 ? Infinity : steps[cur].row;
        const vw = pr.view ? pr.view[2] - pr.view[0] : 360, mini = w < 520, uid = 'cv' + (++seq).toString(36);
        const placed = [], xy = s => pr.p(s.lon, s.lat), inMap = ([x, y]) => Number.isFinite(x) && Number.isFinite(y) && x >= -2 && x <= w + 2 && y >= -2 && y <= h + 2;
        const ff = esc(fontOf(o.titleFont)), sf = esc(SERIF);
        const rs = clamp(fs * 1.35 * clamp(num(o.symSize) || 1, .5, 2.5), 8, 40);
        /** les lieux des étapes : SYM (les sortes à dessiner à chaque lieu), PLACES (une étiquette par lieu : ses dates, son nom actuel) */
        const SYM = new Map(), PLACES = [], pk = s => r2(s.lon) + '|' + r2(s.lat);
        steps.forEach(s => { const k = pk(s); let g = SYM.get(k); if (!g) SYM.set(k, g = {lon: s.lon, lat: s.lat, types: [], by: {}, list: []}); g.list.push(s); if (!g.by[s.type]) { g.by[s.type] = s; g.types.push(s.type); } });
        const seenP = new Map(); steps.forEach(s => { if (s.row > curRow && o.future === false) return; const k = pk(s), e = seenP.get(k);
            if (e) { if (s.date && !e.dates.includes(s.date)) e.dates.push(s.date); if (!e.now && s.now) e.now = s.now; return; }
            const ne = {s, now: s.now, dates: s.date ? [s.date] : [], nt: SYM.get(k).types.length, rank: {depart: 0, deces: 0, install: 1, escale: 2, passage: 3}[s.type] ?? 4}; seenP.set(k, ne); PLACES.push(ne); });
        const dateOf = e => (o.dates === false ? '' : e.dates.slice(0, 2).join(' · ') + (e.dates.length > 2 ? ' …' : ''));
        const dateText = (x, y, t, size, an) => `<text class="cv-date" x="${r1(x)}" y="${r1(y)}" font-size="${r2(size)}" font-style="italic" text-anchor="${an}" dominant-baseline="middle" fill="${ink}" stroke="${halo}" stroke-width="${r2(size / 4)}" stroke-linejoin="round" paint-order="stroke" font-family="${sf}">${esc(t)}</text>`;

        // ── le cartouche (titre, dates à droite) : en haut de la carte
        const ys = all.map(s => s.y).filter(y => y !== null), dates = str(o.mapDates, 40) || (ys.length ? (Math.min(...ys) === Math.max(...ys) ? String(ys[0]) : `${Math.min(...ys)} – ${Math.max(...ys)}`) : '');
        const titleTxt = str(o.mapTitle, 160) || (routes.length === 1 ? i18n('Le voyage : {name}', {name: routes[0].name}) : routes.length ? routes.slice(0, 3).map(R => R.name).join(' · ') : '');
        let cart = '';
        if (o.cartouche !== false && (titleTxt || dates)) {
            const tsz = clamp(fs * 1.7 * clamp(num(o.titleSize) || 1, .5, 2.5) * (mini ? .8 : 1), 10, 60), dw = dates ? textW(dates, tsz * .9) * 1.05 + tsz : 0, room = w - 28 - dw;
            const words = titleTxt.split(/\s+/); let lines = [titleTxt];
            if (textW(titleTxt, tsz) * 1.02 > room && words.length > 2) { let best = 1, bd = Infinity; for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '), d = Math.max(textW(a, tsz), textW(b, tsz)); if (d < bd) { bd = d; best = k; } } lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')]; }
            const fit = Math.min(1, room / Math.max(1, ...lines.map(l => textW(l, tsz) * 1.02))), sz = tsz * fit, ch = lines.length * sz * 1.2 + sz * .55;
            const bw = Math.min(w - 16, Math.max(...lines.map(l => textW(l, sz) * 1.02)) + dw + 28);
            cart = `<g class="cv-cartouche" font-family="${ff}"><rect x="8" y="8" width="${r1(bw)}" height="${r1(ch)}" fill="${th.panel}" fill-opacity=".86" stroke="${ink}" stroke-width="1.6"/><rect x="11" y="11" width="${r1(bw - 6)}" height="${r1(ch - 6)}" fill="none" stroke="${ink}" stroke-width=".6"/>`
                + lines.map((l, i) => `<text class="cv-title" x="20" y="${r1(8 + sz * .95 + i * sz * 1.2)}" font-size="${r2(sz)}" font-style="italic" font-weight="600" fill="${ink}">${esc(l)}</text>`).join('')
                + (dates ? `<text class="cv-dates" x="${r1(8 + bw - 12)}" y="${r1(8 + sz * .95)}" font-size="${r2(sz * .9)}" font-style="italic" text-anchor="end" fill="${ink}">${esc(dates)}</text>` : '') + '</g>';
            placed.push([8, 8, 8 + bw, 8 + ch]);
        }

        // ── la légende : les trajets, puis les symboles employés
        const usedT = TYPE_KEYS.filter(k => k !== 'way' && all.some(s => s.type === k)), legItems = [...routes.slice(0, 10).map(R => ({route: R})), ...(usedT.length ? usedT : ['depart', 'escale', 'passage', 'deces']).map(k => ({type: k}))];
        const lfs = clamp(fs * .95 * ls, 7, 22), lh = lfs * 1.45, legPos = o.legendPos || (mini ? 'below' : 'bl');
        const legW = Math.min(w - 16, Math.max(...legItems.map(it => textW(it.route ? it.route.name : i18n(TYPES[it.type][1]), lfs))) + lfs * 4.2), legH = legItems.length * lh + lfs * .8;
        let legX = 0, legY = 0, legBelow = false;
        if (legPos !== 'none' && legItems.length) {
            if (legPos === 'below') legBelow = true;
            else { legX = legPos[1] === 'r' ? w - legW - 8 : 8; legY = legPos[0] === 't' ? (placed.length && legX < placed[0][2] ? placed[0][3] + 6 : 8) : h - legH - 22; placed.push([legX, legY, legX + legW, legY + legH]); }
        }
        const legendSvg = (x0, y0) => `<g class="cv-legend" transform="translate(${r1(x0)} ${r1(y0)})"><rect width="${r1(legW)}" height="${r1(legH)}" fill="${th.panel}" fill-opacity=".92" stroke="${ink}" stroke-width="1.6"/>`
            + legItems.map((it, i) => { const y = lfs * .4 + i * lh + lh / 2; if (it.route) { const c = routeColor(o, it.route.i);
                return `<g data-cv-leg="route"><line x1="${r1(lfs * .6)}" x2="${r1(lfs * 2.9)}" y1="${r1(y)}" y2="${r1(y)}" stroke="${c}" stroke-width="${r2(lw)}" stroke-linecap="round"/>${arrow(lfs * 2.1, y, 0, clamp(lw * 2.2, 4, 10), c, th.panel)}${T(lfs * 3.5, y, it.route.name, {size: lfs, fill: ink})}</g>`; }
                return `<g data-cv-leg="${it.type}">${sym(lfs * 1.75, y, it.type, lfs * 1.15, ink, th.panel)}${T(lfs * 3.5, y, i18n(TYPES[it.type][1]), {size: lfs, fill: ink})}</g>`; }).join('') + '</g>';

        // ── l'encart : un cadre tapé, un zoom (o.zooms), ou tout seul sur l'endroit le plus chargé
        let ibox = null, ititle = str(o.insetTitle, 60);
        if (o.inset !== 'none' && n) {
            const typed = boxOk(o.insetBox), Z = Array.isArray(o.zooms) && GC.zoomsOf ? GC.zoomsOf(o).filter(z => !z.hide) : [];
            if (typed) ibox = typed; else if (Z.length) { ibox = Z[0].b; ititle = ititle || Z[0].t; }
            else if (!o.inset || o.inset === 'auto') {
                const P = steps.map(s => ({s, q: xy(s)})).filter(x => inMap(x.q)), R0 = fs * 5;
                let best = null; P.forEach(a => { const near = P.filter(b => fold(b.s.name) !== fold(a.s.name) && Math.hypot(b.q[0] - a.q[0], b.q[1] - a.q[1]) < R0); if (near.length && (!best || near.length > best.near.length)) best = {a, near}; });
                if (best) { const g = [best.a, ...best.near].map(x => x.s), lo = g.map(s => s.lon), la = g.map(s => s.lat), cx = (Math.min(...lo) + Math.max(...lo)) / 2, cy = (Math.min(...la) + Math.max(...la)) / 2;
                    const half = Math.max(.25, (Math.max(...lo) - Math.min(...lo)) * .9, (Math.max(...la) - Math.min(...la)) * 1.2); ibox = [cx - half * 1.2, cy - half, cx + half * 1.2, cy + half];
                    if (!ititle) ititle = [...new Set(g.map(s => s.name))].slice(0, 3).join(' · '); }
            }
            if (ibox && vw && (ibox[2] - ibox[0]) > vw * .45) ibox = null; // pas la peine : l'endroit est déjà grand sur la carte
        }
        let inset = '', insetBelow = 0, insetRect = null, insetMark = '';
        if (ibox) {
            const S = mini ? w * .9 : clamp(w * .32, 140, 340), ipr = GC.fitProj('laea', ibox, S, S * .8, true), ih = ipr.h, cap = clamp(fs * 1.05, 9, 15);
            const pts = steps.map(xy).filter(inMap), corners = [['br', w - S - 8, h - ih - cap - 26], ['tr', w - S - 8, 8], ['bl', 8, h - ih - cap - 26], ['tl', 8, 8]];
            let x0, y0;
            if (mini || o.insetPos === 'below') { x0 = (w - S) / 2; y0 = h + 8; insetBelow = ih + cap + 16; }
            else { const pick = corners.filter(c => !o.insetPos || c[0] === o.insetPos).map(([k, x, y]) => ({k, x, y, cost: pts.filter(([px, py]) => px > x - 6 && px < x + S + 6 && py > y - 6 && py < y + ih + cap + 6).length * 10 + (hit([x, y, x + S, y + ih + cap], placed) ? 5 : 0)})).sort((a, b) => a.cost - b.cost)[0]; x0 = pick.x; y0 = pick.y; insetRect = [x0, y0, x0 + S, y0 + ih + cap]; placed.push(insetRect); }
            const land = color(o2.zoneColor, GC.LAND), Bi = GC.drawBase({...s2, o: {...o2, borderColor: o2.borderColor || '#cfcabe'}}, F.base, F.ctx, ipr, S, ih, () => ({fill: land, title: ''}), uid + 'i');
            let isyms = '', ilabs = ''; const iplaced = [], ifs = clamp(fs * .82 * ls, 7, 15), isz = ifs * 1.35;
            const inIn = ([x, y]) => x > 2 && x < S - 2 && y > 2 && y < ih - 2;
            SYM.forEach(g => { const [x, y] = ipr.p(g.lon, g.lat); if (!inIn([x, y])) return; g.types.forEach((t, j) => { isyms += sym(x + (j - (g.types.length - 1) / 2) * isz * .95, y, t, isz, ink, halo); }); iplaced.push([x - isz * .5 * g.types.length, y - isz * .5, x + isz * .5 * g.types.length, y + isz * .5]); });
            PLACES.forEach(e => { const [x, y] = ipr.p(e.s.lon, e.s.lat); if (!inIn([x, y])) return; e.inInset = true;
                const nm = e.s.name + (e.now ? ` (${e.now})` : ''), date = dateOf(e), tw = Math.max(textW(nm, ifs), date ? textW(date, ifs * .9) : 0) * 1.05, th2 = date ? ifs * 2.2 : ifs * 1.2, off = isz * .5 * e.nt + 2;
                const cand = [[x + off, y - th2 / 2, 'start'], [x - off, y - th2 / 2, 'end'], [x, y + isz * .6 + 1, 'middle'], [x, y - isz * .6 - th2, 'middle']];
                for (const [tx, ty, an] of cand) { const bx = an === 'start' ? tx : an === 'end' ? tx - tw : tx - tw / 2, b = [bx, ty, bx + tw, ty + th2]; if (b[0] < 1 || b[2] > S - 1 || b[1] < 1 || b[3] > ih - 1 || hit(b, iplaced)) continue; iplaced.push(b);
                    ilabs += `<g class="cv-label">${T(tx, ty + ifs * .6, nm, {size: ifs, weight: 700, anchor: an, fill: ink, halo})}${date ? dateText(tx, ty + ifs * 1.62, date, ifs * .9, an) : ''}</g>`; break; } });
            const tt = ititle || i18n('Encart'), tf = Math.min(cap, (S - 10) / Math.max(1, textW(tt, 1)));
            inset = `<g class="cv-inset" transform="translate(${r1(x0)} ${r1(y0)})"><rect width="${r1(S)}" height="${r1(ih + cap * 1.6)}" fill="${th.panel}"/><g transform="translate(0 ${r1(cap * 1.6)})">${Bi.svg}<g clip-path="url(#${uid}ir)">${routesSvg(routes, ipr, {o, lw: lw * .9, curRow, arrows: o.arrows || '', halo, scale: .6})}${isyms}${ilabs}</g></g>`
                + `<rect width="${r1(S)}" height="${r1(ih + cap * 1.6)}" fill="none" stroke="${ink}" stroke-width="2"/><text x="${r1(S / 2)}" y="${r1(cap * 1.05)}" font-size="${r2(tf)}" font-style="italic" text-anchor="middle" fill="${seaInk}" font-family="${sf}">${esc(tt)}</text></g>`;
            if (insetRect) insetRect[3] = y0 + ih + cap * 1.6;
            const a = pr.p(ibox[0], ibox[3]), b = pr.p(ibox[2], ibox[1]);
            if ([...a, ...b].every(Number.isFinite)) { const zx0 = Math.min(a[0], b[0]), zx1 = Math.max(a[0], b[0]), zy0 = Math.min(a[1], b[1]), zy1 = Math.max(a[1], b[1]);
                insetMark = `<g class="cv-zoombox" pointer-events="none"><rect x="${r1(zx0)}" y="${r1(zy0)}" width="${r1(Math.max(3, zx1 - zx0))}" height="${r1(Math.max(3, zy1 - zy0))}" fill="none" stroke="${ink}" stroke-width="1.3"/>`
                    + (insetBelow ? '' : `<line x1="${r1(x0 + S / 2 < (zx0 + zx1) / 2 ? zx0 : zx1)}" y1="${r1(zy0)}" x2="${r1(x0 + S / 2 < (zx0 + zx1) / 2 ? x0 + S : x0)}" y2="${r1(y0)}" stroke="${ink}" stroke-width=".9"/><line x1="${r1(x0 + S / 2 < (zx0 + zx1) / 2 ? zx0 : zx1)}" y1="${r1(zy1)}" x2="${r1(x0 + S / 2 < (zx0 + zx1) / 2 ? x0 + S : x0)}" y2="${r1(y0 + ih + cap * 1.6)}" stroke="${ink}" stroke-width=".9"/>`) + '</g>';
                placed.push([zx0, zy0, zx1, zy1]); }
            inset = `<defs><clipPath id="${uid}ir"><rect width="${r1(S)}" height="${r1(ih)}"/></clipPath></defs>` + inset;
        }

        // ── les symboles : une fois par lieu et par sorte (deux sortes au même lieu : côte à côte) ; leurs places réservées
        let syms = '';
        SYM.forEach(g => { const q = xy(g); if (!inMap(q)) return;
            g.types.forEach((t, j) => { const s = g.by[t], k = steps.indexOf(s), x = q[0] + (j - (g.types.length - 1) / 2) * rs * .95, future = s.row > curRow, isCur = cur >= 0 && g.list.some(z => z.row === curRow);
                if (isCur && !j) syms += `<circle cx="${r1(q[0])}" cy="${r1(q[1])}" r="${r1(rs * .95 * Math.max(1, g.types.length * .8))}" fill="none" stroke="${routeColor(o, routes.find(R => R.stops.includes(s))?.i || 0)}" stroke-width="2.4"/>`;
                syms += `<g class="cv-stop" data-c2-step="${k}"${future ? ' opacity=".35"' : ''}><title>${esc([s.name + (s.now ? ` (${s.now})` : ''), s.date, i18n(TYPES[s.type][1]), s.note].filter(Boolean).join(' — '))}</title>${sym(x, q[1], t, rs, ink, halo)}</g>`; });
            placed.push([q[0] - rs * .48 * g.types.length, q[1] - rs * .5, q[0] + rs * .48 * g.types.length, q[1] + rs * .5]); });

        // ── les noms (ancien nom, et le nom actuel entre parenthèses) et la date en italique ; un lieu commun à deux trajets : une seule étiquette
        let labs = '';
        if (o.placeLabels !== 'none') {
            const nfs = clamp(fs * 1.02 * ls * (mini ? .9 : 1), 7, 26), dfs = nfs * .92;
            [...PLACES].sort((a, b) => a.rank - b.rank).forEach(e => {
                const q = xy(e.s); if (!inMap(q) || (e.inInset && !insetBelow && o.insetLabels !== 'both')) return; // dans l'encart : le nom y est déjà
                const name = e.s.name + (e.now ? ` (${e.now})` : ''), date = dateOf(e);
                const tw = Math.max(textW(name, nfs) * 1.04, date ? textW(date, dfs) * 1.02 : 0), th2 = (date ? nfs * 2.2 : nfs * 1.2), off = rs * .48 * e.nt + 3;
                const cand = [['start', q[0] + off, q[1] - th2 / 2], ['end', q[0] - off, q[1] - th2 / 2], ['middle', q[0], q[1] - rs * .6 - th2], ['middle', q[0], q[1] + rs * .6 + 2]];
                let pick = null; for (const c of cand) { const bx = c[0] === 'start' ? c[1] : c[0] === 'end' ? c[1] - tw : c[1] - tw / 2, b = [bx, c[2], bx + tw, c[2] + th2]; if (b[0] < 2 || b[2] > w - 2 || b[1] < 2 || b[3] > h - 2 || hit(b, placed)) continue; pick = {c, b}; break; }
                if (!pick) { const c = q[0] > w * .6 ? cand[1] : cand[0], bx = c[0] === 'start' ? c[1] : c[1] - tw; pick = {c, b: [bx, c[2], bx + tw, c[2] + th2]}; if (o.placeLabels === 'free') return; }
                placed.push(pick.b); const [an, tx, ty] = pick.c;
                labs += `<g class="cv-label">${T(tx, ty + nfs * .6, name, {size: nfs, weight: 700, anchor: an, fill: ink, halo})}${date ? dateText(tx, ty + nfs * 1.62, date, dfs, an) : ''}</g>`;
            });
        }

        // ── les mers et océans (sous les trajets), là où il y a la place
        let seas = '';
        const world = ['monde', 'eu'].includes(o2.map) || vw > 20;
        if (o.seas !== false && world) {
            const big = vw >= 25;
            SEAS.forEach(([nm, lo, la, k]) => {
                if ((k === 'o' && !big) || (k === 's' && (vw < 4 || vw > 120)) || (k === 'r' && vw > 25)) return;
                const q = pr.p(lo, la); if (!q || !Number.isFinite(q[0]) || q[0] < 10 || q[0] > w - 10 || q[1] < 10 || q[1] > h - 10) return;
                const t = k === 'o' ? i18n(nm).toLocaleUpperCase() : i18n(nm), sz = clamp((k === 'o' ? fs * 1.5 : fs * 1.02) * (mini ? .8 : 1), 7, 30);
                const parts = k === 'o' && t.split(' ').length >= 2 ? [t.split(' ')[0], t.split(' ').slice(1).join(' ')] : [t], bw = Math.max(...parts.map(p => textW(p, sz))) * 1.1, bh = parts.length * sz * 1.15;
                const b = [q[0] - bw / 2, q[1] - bh / 2, q[0] + bw / 2, q[1] + bh / 2]; if (b[0] < 2 || b[2] > w - 2 || hit(b, placed)) return; placed.push(b);
                seas += `<text class="cv-sea" data-cv-sea="${k}" x="${r1(q[0])}" y="${r1(q[1] - bh / 2 + sz * .85)}" font-size="${r2(sz)}" font-style="italic" text-anchor="middle" fill="${seaInk}" fill-opacity=".9" letter-spacing="${k === 'o' ? r2(sz * .12) : 0}" font-family="${sf}">${parts.map((p, i) => `<tspan x="${r1(q[0])}"${i ? ` dy="${r2(sz * 1.15)}"` : ''}>${esc(p)}</tspan>`).join('')}</text>`;
            });
        }

        const att = attribution(o2, F.base, F.ctx), afs = r2(clamp(fs * .62, 7, 12));
        let svg = `<g data-cv-map="${uid}" data-cv-routes="${routes.length}" data-cv-n="${n}">` + F.open + seas + routesSvg(routes, pr, {o, lw, curRow, arrows: o.arrows || '', halo}) + insetMark + syms + labs + (insetBelow ? '' : inset) + cart
            + (legPos !== 'none' && !legBelow && legItems.length ? legendSvg(legX, legY) : '') + F.close + (insetBelow ? inset : '')
            + (att ? `<text class="cv-attr" x="${r1(w - 4)}" y="${r1(h - 4)}" font-size="${afs}" text-anchor="end" fill="${ink}" fill-opacity=".8" stroke="${halo}" stroke-width="2" stroke-opacity=".6" paint-order="stroke">${esc(att)}</text>` : '');
        let H = h + insetBelow;
        if (legBelow && legItems.length) { svg += legendSvg(0, H + 8); H += legH + 16; }
        if (unknown.length && o.showMissing !== false) { svg += P2.H.missing(unknown, H, fs, spec); H += fs * 1.6; }
        if (!n) svg += T(w / 2, h / 2, i18n('Ajoute des étapes : un trajet, une date, un lieu, et sa sorte (départ, escale…).'), {anchor: 'middle', size: fs, fill: ink, halo});
        svg += '</g>';
        // ▶ la lecture étape par étape (celle de la Carte qui raconte : ◀ ▶, curseur, vitesse)
        if (o.anim && n && ext.diagramCartes2?.STORY) { const tok = 'cv' + (++seq); const ST = ext.diagramCartes2.STORY; ST.set(tok, {spec: JSON.parse(JSON.stringify(spec)), W}); if (ST.size > 80) ST.delete(ST.keys().next().value);
            svg = `<g data-c2-story="${tok}" data-c2-n="${n}" data-c2-cur="${cur}">${svg}</g>`; }
        const desc = n ? i18n('Carte de voyage : {r}, {n}.', {r: pl(routes.length, 'trajet'), n: pl(n, 'étape')}) : i18n('Carte de voyage : aucune étape.');
        return {h: H, svg, legend: [], geo: F.geo, desc};
    }

    /* ═════════ Avant de dessiner : les fonds ═════════ */
    async function resolve(spec) {
        const s = await GC.resolve(JSON.parse(JSON.stringify(spec || {}))), o = s.o || {};
        await Promise.all(['monde-110m', 'monde-50m', 'fr-departements'].map(id => GC.load(id).catch(() => {})));
        const pre = GC.viewOf(o), b0 = GC.baseIdOf(o, pre); await Promise.all([b0, GC.ctxIdOf(o, b0, pre)].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        const list = [GC.loaded(b0), GC.loaded('monde-110m')].filter(Boolean), {routes} = stopsOf(s, list), box = boxOf(routes);
        const o2 = {...o, map: mapOfBox(o, box)}, view = GC.viewOf(o2, !o2.frame && box ? box : GC.MAPS[GC.mapOf(o2)].view), b = GC.baseIdOf(o2, view);
        await Promise.all([b, GC.ctxIdOf(o2, b, view)].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        return s;
    }
    /** 📐 Améliorer dans l'atelier de mise en page (comme les autres cartes et dessins : ext.diagramPlus7.toLayout) */
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-p7-layout], [data-l18a-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.l18aLayout = '1'; b.dataset.cvLayout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : DR.svg(api.spec()), go = ext.diagramPlus7?.toLayout;
            if (!go) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; } go(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }
    function afterDraw(prev, api) { P2.H.afterDraw(prev, api); try { if (api?.spec?.()?.kind === 'voyagemap') layoutButton(prev, api); } catch (_) {} }

    /* ═════════ « Depuis l'app » ═════════ */
    const MIL = /milit|regiment|armee|conscri|service mil|campagne|guerre|soldat|marin|matelot|mobilis/;
    /** la sorte d'un événement de la vie (naissance → départ, résidence → installation, armée → passage, émigration → départ, décès) */
    function guessType(st, first) {
        const tag = String(st.tag || '').toUpperCase(), k = fold(st.kind) + ' ' + fold(st.slug);
        if (['DEAT', 'BURI', 'CREM'].includes(tag) || /deces|sepult|inhum/.test(k)) return 'deces';
        if (tag === 'EMIG' || /emigr|embarq|depart/.test(k)) return 'depart';
        if (['_MILT', '_MILI', 'MILI', 'MISE', 'MIIN', 'MIDE', 'MIAW'].includes(tag) || MIL.test(k)) return 'passage';
        if (['IMMI', 'NATU', 'RESI', 'CENS'].includes(tag) || /immigr|natural|resid|domicil|recens/.test(k)) return 'install';
        if (['BIRT', 'CHR', 'BAPM'].includes(tag)) return first ? 'depart' : 'escale';
        return first ? 'depart' : 'escale';
    }
    /** les étapes d'une personne (api carte_voyage) → des lignes du tableau ; places : les positions (spec.places) */
    function fromRoute(route, places) {
        const out = []; let last = null;
        (route.steps || []).forEach(st => {
            const lat = Number(st.lat), lon = Number(st.lon); if (!st.place || !Number.isFinite(lat) || !Number.isFinite(lon) || st.lat === null) return;
            const key = `${fold(st.place)}|${r2(lat)}|${r2(lon)}`, type = guessType(st, !out.length);
            if (last && last.key === key) { if (type === 'deces' || (type === 'install' && last.row.type === 'escale')) last.row.type = type; if (st.kind && !last.row.note.includes(st.kind)) last.row.note = (last.row.note + ', ' + st.kind).slice(0, 200); return; }
            let label = st.place; const k0 = fold(label), had = places[k0];
            if (had && (Math.abs(had.lat - lat) > .01 || Math.abs(had.lon - lon) > .01)) label = `${st.place} ${r2(lat)}, ${r2(lon)}`; else places[k0] = {lat, lon, n: st.place};
            const row = {trajet: route.name, date: st.date || (st.year ? String(st.year) : ''), place: label, now: st.now || '', type, note: st.kind || ''};
            out.push(row); last = {key, row};
        });
        if (out.length === 1 && out[0].type === 'depart') out[0].type = 'escale';
        return out;
    }
    const api = q => A().api('carte_voyage', q).then(r => { if (r?.error) throw new Error(r.error); return r; });
    const titleFor = names => names.length > 1 ? i18n('Les voyages de {a} et de {b}', {a: names[0], b: names[1]}) : i18n('Les voyages de {name}', {name: names[0] || ''});
    /** une trace GPS (lue comme dans le Parcours GPS) → un trajet par trace : départ, points de passage, repères nommés en escales, arrivée */
    function fromGps(res, fileName) {
        const rows = [], when = t => { const d = Number.isFinite(Number(t)) && Number(t) > 0 ? new Date(Number(t)) : null; return d && !isNaN(d) ? d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}) : ''; };
        const ll = (lat, lon) => `${Math.round(lat * 1e4) / 1e4}, ${Math.round(lon * 1e4) / 1e4}`;
        (res.tracks || []).slice(0, 6).forEach((t, ti) => {
            const P = (t.segs || []).flat().filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])); if (P.length < 2) return;
            const name = str(t.name, 80) || str(fileName, 60) || i18n('Trace {n}', {n: String(ti + 1)}), step = Math.max(1, Math.floor(P.length / 40)), idx = [];
            for (let i = 0; i < P.length; i += step) idx.push(i); if (idx[idx.length - 1] !== P.length - 1) idx.push(P.length - 1);
            const stops = new Map(); (res.wpts || []).forEach(wp => { let bi = 0, bd = Infinity; idx.forEach(i => { const d = Math.hypot(P[i][0] - wp.lon, P[i][1] - wp.lat); if (d < bd) { bd = d; bi = i; } }); if (bd < .05 && wp.name) stops.set(bi, wp); });
            idx.forEach((i, k) => { const p = P[i], wp = stops.get(i);
                if (k === 0) rows.push({trajet: name, date: when(p[3]), place: `${wp?.name || i18n('Départ')} ${ll(p[1], p[0])}`, now: '', type: 'depart', note: ''});
                else if (k === idx.length - 1) rows.push({trajet: name, date: when(p[3]), place: `${wp?.name || i18n('Arrivée')} ${ll(p[1], p[0])}`, now: '', type: 'escale', note: ''});
                else if (wp) rows.push({trajet: name, date: when(wp.t || p[3]), place: `${str(wp.name, 80)} ${ll(wp.lat, wp.lon)}`, now: '', type: 'escale', note: str(wp.desc, 120)});
                else rows.push({trajet: name, date: '', place: ll(p[1], p[0]), now: '', type: 'way', note: ''}); });
        });
        return rows;
    }
    const SRC = [['one', '👤', 'Les voyages d’une personne (naissance, résidences, armée, émigration, décès)'], ['two', '👫', 'Deux personnes côte à côte'], ['tour', '🚗', 'Une tournée de visites'], ['gps', '🥾', 'Une trace GPS (GPX, KML, FIT…)'], ['hand', '✍️', 'À la main (le tableau de l’onglet Données)']];
    const PROS = {one: ['les sortes d’étapes sont devinées d’après les événements', 'seulement les événements qui ont un lieu placé'], two: ['deux couleurs, deux trajets, une seule carte', 'deux vies très éloignées donnent une carte très large'],
        tour: ['l’ordre le plus court, calculé sur l’ordinateur', 'à vol d’oiseau : pas les routes'], gps: ['le vrai tracé, lu sur l’ordinateur', 'une trace très longue est allégée (40 points par trace)'], hand: ['tout se règle à la main, même les points de passage', 'il faut taper les lieux et les dates']};
    const pro = (yes, no) => `<small class="ui-hint cv-pro">✓ ${esc(i18n(yes))} · ✗ ${esc(i18n(no))}</small>`;
    const fromApp = {
        html: () => `<div class="h-dg-app cq-app ld-app cv-app"><h4>🧭 ${esc(i18n('Les trajets'))}</h4><p class="muted">${esc(i18n('Le tableau est remplacé. Jamais une personne vivante ni une fiche confidentielle ; rien ne part sur Internet.'))}</p>
            <div class="ld-kinds" role="radiogroup" aria-label="${esc(i18n('Les trajets'))}">${SRC.map(([k, ic, l], i) => `<label class="ld-kind"><input type="radio" name="cv-src" value="${k}" data-cv-src${i ? '' : ' checked'}> ${ic} ${esc(i18n(l))}</label>`).join('')}</div>
            <div class="c2-form">
             <div data-cv-part="one">${personField('cvp1', 'La personne')}</div>
             <div data-cv-part="two" hidden>${personField('cvp2a', 'Première personne')}${personField('cvp2b', 'Deuxième personne')}</div>
             <div data-cv-part="tour" hidden>${personField('cvpt', 'Les lieux de qui ?')}<label>${esc(i18n('Et de ses ancêtres sur'))}<select data-cq="gens">${[0, 1, 2, 3, 4, 5, 6].map(g => `<option value="${g}"${g === 3 ? ' selected' : ''}>${g ? esc(pl(g, 'génération')) : esc(i18n('Seulement la personne'))}</option>`).join('')}</select></label><label class="checkbox-line"><input type="checkbox" data-cv-round> ${esc(i18n('Revenir au départ'))}</label></div>
             <div data-cv-part="gps" hidden><label>${esc(i18n('Le fichier'))}<input type="file" data-cv-file accept=".gpx,.kml,.kmz,.geojson,.json,.csv,.tsv,.txt,.tcx,.fit,.igc,.nmea,.plt,.wpt,.wkt"></label></div>
             <div data-cv-part="hand" hidden><p class="muted">${esc(i18n('Une ligne par étape dans l’onglet Données : le trajet, la date, le lieu (ou « Nom 48.11, -1.68 »), le nom actuel, la sorte. Un « point de passage sans arrêt » fait seulement contourner une côte.'))}</p></div>
             <p data-cv-pro>${pro(...PROS.one)}</p>
             <button type="button" class="button small" data-cq-go>${esc(i18n('Prendre ces trajets'))}</button><p class="muted cq-hint">${esc(i18n('Rien n’est pris tant que tu ne cliques pas.'))}</p><p class="c2-msg" data-cq-msg role="status"></p></div></div>`,
        bind: (box, io) => {
            let src = 'one';
            const show = () => { box.querySelectorAll('[data-cv-part]').forEach(p => { p.hidden = p.dataset.cvPart !== src; }); const pp = box.querySelector('[data-cv-pro]'); if (pp) pp.innerHTML = pro(...PROS[src]); };
            box.querySelectorAll('[data-cv-src]').forEach(r => r.addEventListener('change', () => { if (r.checked) { src = r.value; show(); } }));
            bindGo(box, async () => {
                const s = io.spec(); s.o = {...(s.o || {})}; const places = {};
                let rows = [], names = [], msg = '';
                if (src === 'one' || src === 'two') {
                    const ids = src === 'one' ? [pickedId(box, 'cvp1') || startId()] : [pickedId(box, 'cvp2a'), pickedId(box, 'cvp2b')].filter(Boolean);
                    if (!ids[0] || (src === 'two' && ids.length < 2)) throw new Error(i18n(src === 'two' ? 'Choisis les deux personnes.' : 'Choisis d’abord une personne.'));
                    const r = await api({what: 'person', ids: ids.join(',')});
                    (r.routes || []).forEach(R => { const rr = fromRoute(R, places); if (rr.length) { rows.push(...rr); names.push(R.name); } });
                    if (r.skipped) msg = ' ' + i18n('Une fiche n’est pas montrée ici (personne vivante ou fiche confidentielle).');
                    if (!rows.length) throw new Error(i18n('Aucun événement avec un lieu placé pour ce choix.') + msg);
                    s.o.mapTitle = titleFor(names); s.o.mapDates = ''; // vide : les années calculées d'après les étapes
                } else if (src === 'tour') {
                    const id = pickedId(box, 'cvpt') || startId(); if (!id) throw new Error(i18n('Choisis d’abord une personne.'));
                    const r = await api({what: 'places', person: id, gens: Number(val(box, 'gens')) || 0}), L = (r.places || []).filter(p => Number.isFinite(Number(p.lat)));
                    if (L.length < 2) throw new Error(i18n('Il faut au moins deux lieux placés pour une tournée.'));
                    const round = !!box.querySelector('[data-cv-round]')?.checked, TR = ext.diagramLot17c?.tour, order = TR ? TR(L.map(p => [Number(p.lat), Number(p.lon)]), {start: 0, round}).order : L.map((_, i) => i);
                    const nm = i18n('Tournée');
                    order.forEach((i, k) => { const p = L[i]; places[fold(p.name)] = places[fold(p.name)] || {lat: Number(p.lat), lon: Number(p.lon), n: p.name}; const same = places[fold(p.name)].lat === Number(p.lat) && places[fold(p.name)].lon === Number(p.lon);
                        rows.push({trajet: nm, date: '', place: same ? p.name : `${p.name} ${r2(Number(p.lat))}, ${r2(Number(p.lon))}`, now: p.now || '', type: k ? 'escale' : 'depart', note: pl(Number(p.n) || 1, 'événement')}); });
                    if (round && rows.length > 2) rows.push({...rows[0], type: 'escale'});
                    s.o.mapTitle = i18n('Tournée sur les traces de {name}', {name: r.root || ''}); s.o.mapDates = '';
                } else if (src === 'gps') {
                    const f = box.querySelector('[data-cv-file]')?.files?.[0], G9 = ext.diagramCartesPlus9?.G9; if (!f) throw new Error(i18n('Choisis d’abord un fichier.'));
                    if (!G9?.parse) throw new Error(i18n('La lecture des fichiers GPS n’est pas disponible ici.'));
                    const res = await G9.parse(new Uint8Array(await f.arrayBuffer()), f.name); rows = fromGps(res, f.name.replace(/\.[^.]+$/, ''));
                    if (!rows.length) throw new Error(i18n('Aucune trace dans ce fichier.'));
                    s.o.mapTitle = str(f.name.replace(/\.[^.]+$/, ''), 80); s.o.mapDates = '';
                } else {
                    rows = [{trajet: i18n('Trajet 1'), date: '', place: '', now: '', type: 'depart', note: ''}, {trajet: i18n('Trajet 1'), date: '', place: '', now: '', type: 'escale', note: ''}];
                    s.o.mapTitle = ''; s.o.mapDates = '';
                }
                s.rows = rows; s.places = {...places}; delete s.o.insetBox; s.o.insetTitle = ''; s.o.step = -1;
                io.apply(s);
                return src === 'hand' ? i18n('Remplis le tableau dans l’onglet Données.') : i18n('{n} prises.', {n: pl(rows.filter(x => x.type !== 'way').length, 'étape')}) + msg;
            });
        },
    };

    /* ═════════ L'exemple (inventé : Jean MAZAUD, Marie LACOMBE) ═════════ */
    function sample() {
        const P = {'Bordeaux': [44.84, -0.58], 'Funchal': [32.65, -16.9], 'Rio de Janeiro': [-22.9, -43.2], 'Montevideo': [-34.9, -56.2], 'Buenos-Ayres': [-34.6, -58.4], 'Las Palmas': [28.1, -15.4], 'Le Havre-de-Grâce': [49.49, 0.1]};
        const places = {}; Object.entries(P).forEach(([n, [lat, lon]]) => { places[fold(n)] = {lat, lon, n}; });
        const J = 'Jean MAZAUD', M = 'Marie LACOMBE', R = (trajet, date, place, type, now = '', note = '') => ({trajet, date, place, now, type, note});
        return {o: {mapTitle: i18n('Le voyage de Jean MAZAUD et le retour de Marie LACOMBE'), mapDates: '1852 – 1856', map: 'monde', seaColor: '#cfe8f7', zoneColor: '#f7efd9', landColor: '#f7efd9', borderColor: '#b9a77f', insetTitle: 'Río de la Plata'},
            places, rows: [
                R(J, '3 mars 1852', 'Bordeaux', 'depart', '', i18n('Embarque sur la Belle-Gasconne')), R(J, '', '38, -12', 'way'), R(J, '15 mars 1852', 'Funchal', 'passage'), R(J, '', '10, -25', 'way'), R(J, '', '-5, -32', 'way'),
                R(J, '2 mai 1852', 'Rio de Janeiro', 'escale'), R(J, '', '-31, -48', 'way'), R(J, '20 mai 1852', 'Montevideo', 'escale'), R(J, '24 mai 1852', 'Buenos-Ayres', 'install', 'Buenos Aires', i18n('S’installe comme tonnelier')),
                R(M, '9 janvier 1856', 'Buenos-Ayres', 'depart', 'Buenos Aires'), R(M, '', '-28, -45', 'way'), R(M, '', '-8, -30', 'way'), R(M, '', '12, -24', 'way'), R(M, '27 février 1856', 'Las Palmas', 'passage', 'Las Palmas de Gran Canaria'),
                R(M, '', '38, -11', 'way'), R(M, '14 mars 1856', 'Le Havre-de-Grâce', 'deces', 'Le Havre')]};
    }

    /* ═════════ Les réglages : d'abord l'essentiel, puis « ⚙️ Réglages avancés ▸ » ═════════ */
    const adv = s => s.o?.adv === true;
    const PRO = {
        bg: ['tous les fonds de l’app, avec leur source ↗', 'les fonds en tuiles demandent Internet à l’ouverture (sinon le fond hors ligne)'],
        inset: ['un endroit chargé se lit dans un encart', 'l’encart cache un coin de la carte'], seas: ['on se repère sur une carte du monde', 'quelques noms de plus sur la carte'],
        arrows: ['on voit le sens du voyage', 'beaucoup de flèches chargent un trajet court'], legend: ['les trajets et les symboles expliqués', 'la boîte cache un coin de la carte'],
        font: ['l’allure d’une carte ancienne', 'une police absente de l’ordinateur est remplacée'], anim: ['les étapes une à une, comme la Carte qui raconte', 'à l’écran seulement (l’image exportée montre tout)'],
        labels: ['le nom de l’époque et celui d’aujourd’hui', 'beaucoup d’étapes proches se chevauchent']};
    const proOpt = (k, when = null) => C(k + 'Pro', '', 'html', {html: s => (!when || when(s) ? pro(...PRO[k]) : '')});
    const bgGroups = s => { try { const g = ext.diagramFondCarte?.menu?.(s?.o || {}); if (g?.length) return g; } catch (_) {} return [[i18n('Simple'), [['', i18n('Mer et terres (comme avant)')]]]]; };
    const routeColors = s => { const B = P2.H.bases(s, 600), names = B.wait ? [] : stopsOf(s, B.list).routes.slice(0, NROUTE);
        return names.length ? `<div class="cv-colors"><span class="cv-colors-h">${esc(i18n('Couleur de chaque trajet'))}</span>${names.map(R => `<label class="h-dg-colopt">${esc(R.name)}<input type="color" data-opt="rc${R.i + 1}" value="${routeColor(s.o || {}, R.i)}"></label>`).join('')}</div>` : ''; };
    const FONTS = [['', 'Garamond (carte ancienne)'], ['palatino', 'Palatino'], ['georgia', 'Georgia'], ['didot', 'Didot'], ['times', 'Times New Roman'], ['script', 'Manuscrite'], ['courier', 'Machine à écrire']];
    const OPTIONS = [REC,
        C('mapTitle', 'Titre du cartouche'), C('mapDates', 'Dates à droite du titre (vide = calculées)'),
        C('mapBg', 'Fond de carte', 'select', {groups: bgGroups, choices: [['', 'Mer et terres (comme avant)']]}), proOpt('bg'),
        C('colorsUi', '', 'html', {html: routeColors}), ...Array.from({length: NROUTE}, (_, i) => C('rc' + (i + 1), i18n('Couleur du trajet {n}', {n: String(i + 1)}), 'color', {def: PAL[i], when: () => false})),
        C('inset', 'Encart zoomé', 'select', {choices: [['', 'Tout seul, sur l’endroit le plus chargé'], ['none', 'Aucun']]}), proOpt('inset'),
        C('insetBox', 'Cadre de l’encart (ouest, sud, est, nord ; vide = tout seul)', 'text', {when: s => s.o?.inset !== 'none'}), C('insetTitle', 'Titre de l’encart', 'text', {when: s => s.o?.inset !== 'none'}),
        C('seas', 'Noms des mers et océans', 'check', {def: true}), proOpt('seas'),
        C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false}),
        C('arrows', 'Flèches de sens', 'select', {when: adv, choices: [['', 'Sur chaque tronçon'], ['end', 'Seulement à l’arrivée'], ['none', 'Aucune']]}), proOpt('arrows', adv),
        C('arrowSize', 'Taille des flèches', 'range', {min: .5, max: 2.5, step: .1, def: 1, when: adv}), C('lineWidth', 'Épaisseur des trajets', 'range', {min: .4, max: 3, step: .1, def: 1, when: adv}),
        C('labelSize', 'Taille des noms', 'range', {min: .5, max: 2.5, step: .1, def: 1, when: adv}), C('symSize', 'Taille des symboles', 'range', {min: .5, max: 2.5, step: .1, def: 1, when: adv}),
        C('placeLabels', 'Noms des lieux', 'select', {when: adv, choices: [['', 'Tous (même serrés)'], ['free', 'Seulement là où il y a la place'], ['none', 'Aucun']]}), proOpt('labels', adv),
        C('dates', 'La date à côté du lieu', 'check', {def: true, when: adv}),
        C('legendPos', 'Place de la légende', 'select', {when: adv, choices: [['', 'En bas à gauche'], ['br', 'En bas à droite'], ['tl', 'En haut à gauche'], ['tr', 'En haut à droite'], ['below', 'Sous la carte'], ['none', 'Aucune']]}), proOpt('legend', adv),
        C('insetPos', 'Place de l’encart', 'select', {when: s => adv(s) && s.o?.inset !== 'none', choices: [['', 'Le coin le plus libre'], ['br', 'En bas à droite'], ['tr', 'En haut à droite'], ['bl', 'En bas à gauche'], ['tl', 'En haut à gauche'], ['below', 'Sous la carte']]}),
        C('cartouche', 'Le cartouche (titre et dates)', 'check', {def: true, when: adv}), C('titleFont', 'Police du titre', 'select', {when: adv, choices: FONTS}), proOpt('font', adv), C('titleSize', 'Taille du titre', 'range', {min: .5, max: 2.5, step: .1, def: 1, when: adv}),
        C('anim', '▶ Lecture étape par étape', 'check', {def: false, when: adv}), proOpt('anim', adv),
        ...P2.H.mapOpts.filter(x => x.k !== 'fit').map(x => ({...x, when: s => adv(s) && (!x.when || x.when(s))})),
        C('seaColor', 'Couleur de la mer', 'color', {def: '#cfe8f7', when: adv}), C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND, when: adv}), C('borderColor', 'Couleur des limites', 'color', {def: '#cfcabe', when: adv}),
        C('showMissing', 'Signaler les lieux sans position', 'check', {def: true, when: adv})];

    P2.add('voyagemap', {icon: '🧭', label: 'Carte de voyage (trajets, escales, façon carte ancienne)', render: GC.remember(voyagemap), noLegend: true, resolve, afterDraw, multi: false, multiWhy: 'Des trajets et leurs étapes, pas une valeur comptée : chaque trajet a déjà sa couleur ; un second voyage s’ajoute comme un trajet de plus dans le tableau.',
        help: 'Un ou plusieurs trajets sur le fond de carte de ton choix, façon carte d’expédition : une couleur et des flèches par trajet, un symbole par sorte d’étape (⚓ départ, ★ escale, ▲ passage, ✝ décès, ⌂ installation), la date en italique, l’ancien nom et le nom actuel, un encart, les mers, un cartouche et la légende.',
        grids: [{key: 'rows', label: 'Les étapes, dans l’ordre (une ligne par étape)', cols: [C('trajet', 'Trajet (un nom par trajet)'), C('date', 'Date', 'text', {ph: '3 mars 1852'}), C('place', 'Lieu (nom de l’époque, ou « Nom 48.11, -1.68 »)'), C('now', 'Nom actuel (facultatif)'),
            C('type', 'Sorte d’étape', 'select', {choices: TYPE_KEYS.map(k => [k, `${TYPES[k][0] ? TYPES[k][0].replace('\uFE0E', '') + ' ' : ''}${TYPES[k][1]}`])}), C('note', 'Détail (dans la bulle)')]}],
        options: OPTIONS, sample, fromApp, describe: spec => i18n('Carte de voyage : {n}.', {n: pl(rowsOf(spec).filter(r => typeOf(r.type) !== 'way').length, 'étape')})});

    if (typeof document !== 'undefined') {
        const css = `.cv-pro{display:block;overflow-wrap:anywhere;margin:2px 0 6px}.cv-app .cv-pro{font-size:.85em}.cv-app input[type=file]{max-width:100%}
.cv-colors{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:4px 0 8px}.cv-colors-h{flex-basis:100%;font-weight:600}.cv-colors .h-dg-colopt{max-width:100%;overflow-wrap:anywhere}`;
        const put = () => { if (document.getElementById('cv-css') || !document.head) return; const st = document.createElement('style'); st.id = 'cv-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    // « Graphique » : des points de départ tout prêts dans « Depuis l'app » (heritage-diagram-graphique.js)
    const PANEL = [['Les voyages d’une personne', {'[data-cv-src]': ['one']}], ['Deux personnes côte à côte', {'[data-cv-src]': ['two']}], ['Une tournée de visites', {'[data-cv-src]': ['tour']}], ['Une trace GPS', {'[data-cv-src]': ['gps']}]];
    const presets = () => { const G = ext.diagramGraphique; if (G?.PANELS && !G.PANELS.voyagemap) G.PANELS.voyagemap = PANEL.map(([l, set]) => [i18n(l), set]); };
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);
    ext.diagramVoyage = {TYPES, typeOf, guessType, stopsOf, boxOf, fromRoute, fromGps, sample, SEAS, PAL, KIND: 'voyagemap'};
})();
