/* LCNDA — 🗺️ Cartes en plus (vague 3), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes :
 *  ↔️ beforeafter — Avant / après : deux périodes côte à côte, au même cadrage et à la même échelle ;
 *  ▦ smallmaps    — Petites cartes en série : une petite carte par siècle ou par génération, même cadrage, mêmes couleurs ;
 *  📍 spikemap    — Carte en pics : un pic par lieu, sa hauteur suit le nombre ; dessinés du fond vers l'avant ;
 *  ‰ ratemap      — Rapportée à la population : pour 1 000 habitants, par département, avec la population des recensements
 *                   de la Statistique générale de la France (assets/data/tn2-sgf-recensements.json.gz, tableau REC_T234,
 *                   « Population légale par département aux divers recensements », 1801-1921, Insee, Licence Ouverte 2.0).
 *                   Un département sans chiffre de population à cette date est hachuré : aucun chiffre n'est inventé ;
 *  ▩ bivarmap     — Carte à deux chiffres (bivariée) : 3 × 3 couleurs, deux nombres choisis (naissances × départs…) ;
 *  ▦ tilegrid     — Carte en grille : un carré de même taille par département (96, France métropolitaine) ou par pays
 *                   (Europe), placé à peu près à sa place, coloré selon le nombre. La grille est abstraite : pas de fond de carte.
 * Fonds, projections, cadrages : ceux des cartes de Graphiques (ext.diagramCartes, drawBase : le 🗺 fond choisi dans
 * ⚙️ Personnaliser vaut aussi ici). Données de l'app : api.php?action=cartes_plus2&what=areas (lib/cartes_plus2.php),
 * jamais un vivant ni une fiche confidentielle (filtrés côté serveur, cp_hidden). Lecture seule, rien en ligne.
 * Test : tests/test-diagramme-cartes-plus3.js.
 */
(() => {
    'use strict';
    const P2 = window.LCNDA_EXT?.diagramCartesPlus2; if (!P2) return;
    const {T, esc, num, clamp, r1, r2, rows, str, C, pl, tip, opt, optN, siecle, bases, frame, locate, missing, emptyMsg, pane, bindGo, sel, val, startId, personField, pickedId, pickerPut,
        placesOf, keepUnplaced, get, mapOpts, COMMON, REC, i18n, ext, GC, DR, color, resolve: resolve2, afterDraw} = P2.H;
    const K = DR.KINDS;
    const NF = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 0}), NF3 = new Intl.NumberFormat('fr-FR', {maximumSignificantDigits: 3});
    const nInt = n => NF.format(Math.round(Number(n) || 0)), nRate = n => NF3.format(Number(n) || 0);
    let seq = 0;
    const uid = p => p + (++seq).toString(36);

    /* ═════════ Les événements ═════════ */
    // n naissance (ou baptême), d décès (ou sépulture), m mariage, r autre (résidence, recensement…)
    const TAG = {BIRT: 'n', CHR: 'n', BAPM: 'n', DEAT: 'd', BURI: 'd', CREM: 'd', MARR: 'm', RESI: 'r', CENS: 'r'};
    const RANK = {BIRT: 0, DEAT: 0, CHR: 1, BURI: 1, BAPM: 2, CREM: 2};
    const catOf = r => { const w = String(r.what ?? '').trim().toLowerCase(); if (['n', 'd', 'm', 'r'].includes(w)) return w;
        if (/^(nai|bap|birt)/.test(w)) return 'n'; if (/^(d[ée]c|s[ée]p|deat|buri)/.test(w)) return 'd'; if (/^(mar|marr)/.test(w)) return 'm'; return TAG[String(r.tag ?? '').toUpperCase()] || 'r'; };
    const WHAT = [['births', 'Naissances'], ['deaths', 'Décès'], ['marriages', 'Mariages'], ['all', 'Tous les événements'], ['departures', 'Départs (né ici, mort ailleurs)']];
    const WHAT_C = {births: 'n', deaths: 'd', marriages: 'm'};
    const whatWord = w => i18n((WHAT.find(x => x[0] === w) || WHAT[0])[1]);
    const shortWord = w => (w === 'departures' ? i18n('Départs') : whatWord(w));
    /** les lignes placées : une naissance et un décès par personne (la naissance avant le baptême), les doublons d'implexe une fois */
    function events(spec, list) {
        const L = locate(spec, list), seen = new Set(), out = [];
        const pts = L.pts.map((p, i) => ({...p, c: catOf(p.r), who: p.pid || str(p.r.name, 80), gen: Number(p.r.gen) > 0 ? Number(p.r.gen) : 0, zone: normZone(p.r.zone), i}));
        pts.sort((a, b) => (RANK[String(a.r.tag || '').toUpperCase()] ?? 0) - (RANK[String(b.r.tag || '').toUpperCase()] ?? 0) || a.i - b.i);
        pts.forEach(p => { const k = p.who ? (p.c === 'n' || p.c === 'd' ? `${p.who}|${p.c}|${p.gen}` : `${p.who}|${p.c}|${p.place}|${p.y}|${p.gen}`) : ''; if (k && seen.has(k)) return; if (k) seen.add(k); out.push(p); });
        out.sort((a, b) => a.i - b.i);
        return {pts: out, unknown: L.unknown};
    }
    /** ce qui est compté : une sorte d'événement, tous, ou les départs (né ici, mort ailleurs : compté au lieu de naissance) */
    function pick(pts, what) {
        if (what === 'all') return pts;
        if (what === 'departures') {
            const by = new Map(); pts.forEach(p => { if (!p.who || (p.c !== 'n' && p.c !== 'd')) return; const x = by.get(p.who) || {}; if (!x[p.c]) x[p.c] = p; by.set(p.who, x); });
            return [...by.values()].filter(x => x.n && x.d && (Math.abs(x.n.lon - x.d.lon) > 1e-4 || Math.abs(x.n.lat - x.d.lat) > 1e-4)).map(x => x.n);
        }
        const c = WHAT_C[what] || 'n'; return pts.filter(p => p.c === c);
    }
    /** un nombre rond, pas plus grand que v (1, 2, 5, 10, 20, 50…) */
    const nice = v => { if (v < 1) return 0; const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p; };
    const byPlace = pts => { const g = new Map(); pts.forEach(p => { const k = `${r2(p.lon)}|${r2(p.lat)}`, x = g.get(k); if (x) x.n++; else g.set(k, {p, n: 1}); }); return [...g.values()]; };

    /* ── la zone d'un point : département (code de la base, sinon le tracé) ou pays ── */
    const normZone = z => { const s = String(z ?? '').trim().toUpperCase(); return /^\d$/.test(s) ? '0' + s : /^(\d\d|2A|2B|97\d)$/.test(s) ? s : ''; };
    const zMemo = new Map();
    function zoneAt(baseId, lon, lat) {
        const b = GC.loaded(baseId); if (!b) return null;
        const k = `${baseId}|${r2(lon * 10)}|${r2(lat * 10)}`; if (zMemo.has(k)) return zMemo.get(k);
        let hit = null, best = null, area = Infinity;
        for (const z of b.zones) { if (lon < z.bbox[0] || lon > z.bbox[2] || lat < z.bbox[1] || lat > z.bbox[3]) continue; if (GC.inZone(z, lon, lat)) { hit = z; break; } const a = (z.bbox[2] - z.bbox[0]) * (z.bbox[3] - z.bbox[1]); if (a < area) { area = a; best = z; } }
        const z = hit || best, out = z ? {id: z.id, name: z.name, outre: !!z.outre} : null;
        zMemo.set(k, out); if (zMemo.size > 20000) zMemo.delete(zMemo.keys().next().value);
        return out;
    }
    const DEP_BASE = 'fr-departements', PAYS_BASE = 'monde-50m';
    const depOf = p => { if (p.zone && !/^97/.test(p.zone)) return p.zone; if (p.zone) return null; const z = zoneAt(DEP_BASE, p.lon, p.lat); return z && !z.outre ? z.id : null; };
    const paysOf = p => zoneAt(PAYS_BASE, p.lon, p.lat)?.id || null;
    /** les nombres par zone (département ou pays) */
    const countBy = (pts, keyOf) => { const m = new Map(); pts.forEach(p => { const k = keyOf(p); if (k) m.set(k, (m.get(k) || 0) + 1); }); return m; };

    /* ── classes et couleurs ── */
    const RAMP = ['#fde9c9', '#f9c07f', '#ef8a3c', '#cf5a1a', '#8f3510'];
    const ZERO = '#f7f4ee';
    /** seuils de classes (quantiles des valeurs > 0, sans doublon) : la classe d'une valeur = le nombre de seuils qu'elle atteint */
    function breaks(vals, n = 5) {
        const v = vals.filter(x => x > 0).sort((a, b) => a - b), out = []; if (!v.length) return out;
        for (let i = 1; i < n; i++) { const q = v[Math.min(v.length - 1, Math.floor(i * v.length / n))]; if (q > v[0] && (!out.length || q > out[out.length - 1])) out.push(q); }
        return out;
    }
    const classOf = (v, th) => th.filter(t => v >= t).length;
    const rampOf = n => n <= 1 ? [RAMP[3]] : Array.from({length: n}, (_, i) => RAMP[Math.round(i / (n - 1) * (RAMP.length - 1))]);
    /** la légende des classes : « 1 à 2 », « 3 à 5 », « 6 et plus » (nombres entiers) ou « moins de 0,5 », « 0,5 à 1,2 »… */
    function classLegend(th, cols, isInt, max, fmtN = nInt) {
        const lo = isInt ? 1 : 0;
        return cols.map((c, k) => {
            const a = k === 0 ? lo : th[k - 1], b = k < th.length ? th[k] : null;
            const label = b === null ? (isInt && a >= max ? fmtN(a) : !isInt && k === 0 ? i18n('plus de {a}', {a: fmtN(0)}) : i18n('{a} et plus', {a: fmtN(a)})) : isInt ? (b - 1 <= a ? fmtN(a) : i18n('{a} à {b}', {a: fmtN(a), b: fmtN(b - 1)})) : k === 0 ? i18n('moins de {b}', {b: fmtN(b)}) : i18n('{a} à {b}', {a: fmtN(a), b: fmtN(b)});
            return {label, color: c};
        });
    }
    /** la ligne de source sous la carte (le réglage « Source / note en bas » la remplace) */
    const srcLine = (spec, y, fs, txt) => (spec.o?.source ? '' : T(0, y + fs * .7, txt, {size: fs * .78, fill: '#555'}));
    const ownSrc = (spec, n) => i18n('Source : ta généalogie (LCNDA), {n} placés.', {n: pl(n, 'événement')});
    /** la période en mots */
    const span = (a, b) => (a === b ? String(a) : `${a}–${b}`);
    const yearsOf = pts => pts.map(p => p.y).filter(y => y !== null);
    /** un réglage année (vide → null) */
    const yearOpt = (o, k) => { const v = String(o[k] ?? '').trim(); if (!v) return null; const n = Math.round(num(v)); return Number.isFinite(n) && Math.abs(n) <= 3000 ? n : null; };
    /** des réglages de carte sans « Carte » ni « Niveau » (pour les cartes qui choisissent leurs zones elles-mêmes) */
    const zoneMapOpts = () => mapOpts.filter(x => !['map', 'level', 'country'].includes(x.k));
    const NO_FIT = [C('fit', 'Cadrer tout seul sur les points', 'check', {def: false, when: s => !s.o?.frame}), ...COMMON.filter(x => x.k !== 'fit')];

    /* ═════════ Les ronds proportionnels (avant / après, petites cartes) ═════════ */
    const DOT = ['#2563c9', '#c2611a'];
    function dots(F, list, maxN, rMax, col, fs, names = 0) {
        let svg = '';
        [...list].sort((a, b) => b.n - a.n).forEach((x, i) => {
            const [cx, cy] = F.pr.p(x.p.lon, x.p.lat); if (!Number.isFinite(cx)) return;
            const rr = Math.max(1.6, rMax * Math.sqrt(x.n / maxN)), lab = `${x.p.place} : ${x.n}`;
            svg += `<circle class="cq3-dot" data-n="${x.n}" cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${col}" fill-opacity=".62" stroke="#fff" stroke-width=".8">${tip(lab)}</circle>`;
            if (i < names) svg += T(cx + rr + 3, cy, x.p.place, {size: clamp(fs * .72, 7, 14), weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'});
        });
        return svg;
    }
    /** la clé des tailles : trois ronds (le plus grand, la moitié, un) */
    function sizeKey(x, y, maxN, rMax, fs, col = '#888') {
        const vals = [...new Set([maxN, Math.round(maxN / 2), 1])].filter(v => v >= 1).sort((a, b) => b - a); let svg = '', cx = x;
        vals.forEach(v => { const rr = Math.max(1.6, rMax * Math.sqrt(v / maxN)); svg += `<circle cx="${r1(cx + rr)}" cy="${r1(y + 2 * rMax - rr)}" r="${r2(rr)}" fill="none" stroke="${col}" stroke-width="1"/>` + T(cx + rr * 2 + 3, y + 2 * rMax - rr, nInt(v), {size: fs * .75, fill: '#555'}); cx += rr * 2 + fs * 2.6; });
        return {svg, h: rMax * 2 + 4};
    }
    /** un panneau (petite carte) : cadrage commun, ronds ou départements */
    function panel(spec, w, h, fs, framePts, draw) {
        const o = spec.o || {}, deps = opt(o, 'draw', '') === 'deps';
        const F = frame(deps ? {...spec, o: {...o, map: 'fr', level: 'dep'}} : spec, w, fs, framePts, draw.fillOf || null, h); if (F.wait) return F;
        const proj = `${F.pr.kind}|${F.pr.view.map(v => r2(v)).join(',')}|${r2(F.pr.k)}`;
        return {F, proj, svg: F.open + (draw.inside ? draw.inside(F) : '') + F.close};
    }

    /* ═════════ ↔️ Avant / après ═════════ */
    function periodsOf(o, pts) {
        const ys = yearsOf(pts), lo = ys.length ? Math.min(...ys) : null, hi = ys.length ? Math.max(...ys) : null;
        let a1 = yearOpt(o, 'from1'), b1 = yearOpt(o, 'to1'), a2 = yearOpt(o, 'from2'), b2 = yearOpt(o, 'to2');
        if (lo !== null) { const s = [...ys].sort((x, y) => x - y), mid = s[Math.floor(s.length / 2)];
            if (a1 === null) a1 = lo; if (b2 === null) b2 = hi; if (b1 === null) b1 = a2 !== null ? a2 - 1 : Math.max(a1, mid - 1); if (a2 === null) a2 = b1 + 1; }
        return [[a1, b1], [a2, b2]];
    }
    function beforeafter(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const deps = opt(o, 'draw', '') === 'deps'; if (deps) { const w0 = GC.needBases(spec, W, [DEP_BASE]); if (w0) return w0; }
        const E = events(spec, B0.list), what = opt(o, 'what', 'births'), all = pick(E.pts, what), [P1, P2b] = periodsOf(o, all);
        const inP = ([a, b]) => p => p.y !== null && a !== null && p.y >= a && p.y <= b;
        const L = [all.filter(inP(P1)), all.filter(inP(P2b))], G = L.map(byPlace);
        const side = W >= 520, gap = fs * 1.2, pw = side ? (W - gap) / 2 : W, ph = Math.round(clamp(pw * .92, 140, 1400));
        const framePts = (L[0].length + L[1].length ? [...L[0], ...L[1]] : E.pts).map(p => [p.lon, p.lat]);
        const maxN = Math.max(1, ...G.flat().map(x => x.n)), rMax = clamp(pw / 22, 5, 26) * clamp(num(o.dotSize) || 1, .3, 3);
        // départements : les mêmes classes pour les deux périodes
        const Z = L.map(l => countBy(l, depOf)), th = breaks([...Z[0].values(), ...Z[1].values()]), cols = rampOf(th.length + 1);
        const fillOf = j => z => { const n = Z[j].get(z.id) || 0; return {fill: n ? cols[classOf(n, th)] : color(o.zoneColor, ZERO), title: `${z.name} (${z.id}) : ${n}`}; };
        let svg = `<g data-c2-total="${all.length}"></g>`, y = 0, H = 0;
        const labs = [P1, P2b].map(([a, b], j) => a === null ? '' : `${j ? i18n('Après') : i18n('Avant')} · ${span(a, b)} · ${nInt(L[j].length)}`);
        for (let j = 0; j < 2; j++) {
            const x = side ? j * (pw + gap) : 0, yy = side ? 0 : j * (ph + fs * 2.2 + gap);
            const R = panel(spec, pw, ph, fs, framePts, deps ? {fillOf: fillOf(j)} : {inside: F => dots(F, G[j], maxN, rMax, DOT[j], fs, o.placeLabels === 'none' ? 0 : o.placeLabels === 'all' ? 80 : 5)}); if (R.wait) return R.wait;
            svg += T(x + pw / 2, yy + fs * .8, labs[j] || i18n('Aucune date'), {size: fs * 1.05, weight: 800, anchor: 'middle', fill: deps ? '#1d1d1f' : DOT[j]});
            svg += `<g class="cq3-panel" data-cq3-panel="${j}" data-cq3-proj="${esc(R.proj)}" data-cq3-n="${L[j].length}" transform="translate(${r1(x)} ${r1(yy + fs * 1.8)})">${R.svg}</g>`;
            H = Math.max(H, yy + fs * 1.8 + R.F.h);
        }
        y = H + fs * .6;
        if (!deps && all.length) { const k = sizeKey(0, y, maxN, rMax, fs); svg += k.svg; y += k.h + fs * .4; }
        svg += srcLine(spec, y, fs, ownSrc(spec, L[0].length + L[1].length)); y += spec.o?.source ? 0 : fs * 1.5;
        if (E.unknown.length && o.showMissing !== false) { svg += missing(E.unknown, y, fs, spec); y += fs * 1.5; }
        if (!all.length) svg += emptyMsg(W, Math.min(H, 300) / 2 + fs, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const legend = deps ? [{label: '0', color: color(o.zoneColor, ZERO)}, ...classLegend(th, cols, true, Math.max(0, ...Z[0].values(), ...Z[1].values()))] : labs.map((l, j) => ({label: l, color: DOT[j]})).filter(x => x.label);
        return {h: y, svg, legend, desc: i18n('Avant / après : {what}, {a} puis {b}.', {what: whatWord(what).toLowerCase(), a: String(L[0].length), b: String(L[1].length)})};
    }

    /* ═════════ ▦ Petites cartes en série ═════════ */
    function groupsOf(spec, pts) {
        const by = opt(spec.o || {}, 'by', ''), g = new Map();
        pts.forEach(p => { const k = by === 'gen' ? (p.gen > 0 ? p.gen : null) : p.y === null ? null : Math.floor(p.y / 100) * 100; if (k === null) return; if (!g.has(k)) g.set(k, []); g.get(k).push(p); });
        const keys = [...g.keys()].sort((a, b) => (by === 'gen' ? b - a : a - b)).slice(0, 16);
        return keys.map(k => ({k, pts: g.get(k), label: by === 'gen' ? i18n('Gén. {g}', {g: String(k)}) : siecle(k)}));
    }
    function smallmaps(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const deps = opt(o, 'draw', '') === 'deps'; if (deps) { const w0 = GC.needBases(spec, W, [DEP_BASE]); if (w0) return w0; }
        const E = events(spec, B0.list), what = opt(o, 'what', 'births'), all = pick(E.pts, what), list = groupsOf(spec, all);
        const n = list.length, cols = clamp(Math.round(optN(o, 'cols', 0, 0, 6)) || (W < 520 ? 2 : W < 900 ? 3 : 4), 1, 6), gap = fs * .8, pw = (W - gap * (cols - 1)) / cols, ph = Math.round(pw * .92), fsm = clamp(fs * Math.sqrt(pw / 300), 7, fs);
        const framePts = (all.length ? all : E.pts).map(p => [p.lon, p.lat]);
        const G = list.map(x => byPlace(x.pts)), maxN = Math.max(1, ...G.flat().map(x => x.n)), rMax = clamp(pw / 16, 3, 22) * clamp(num(o.dotSize) || 1, .3, 3);
        const Z = list.map(x => countBy(x.pts, depOf)), th = breaks(Z.flatMap(m => [...m.values()])), colsR = rampOf(th.length + 1), dotCol = color(o.dotColor, '#b5461b');
        let svg = `<g data-c2-total="${all.length}"></g>`, H = 0;
        for (let j = 0; j < n; j++) {
            const c = j % cols, rIdx = Math.floor(j / cols), x = c * (pw + gap), y = rIdx * (ph + fsm * 1.8 + gap);
            const R = panel(spec, pw, ph, fsm, framePts, deps ? {fillOf: z => { const v = Z[j].get(z.id) || 0; return {fill: v ? colsR[classOf(v, th)] : color(o.zoneColor, ZERO), title: `${z.name} (${z.id}) : ${v}`}; }} : {inside: F => dots(F, G[j], maxN, rMax, dotCol, fsm, 0)});
            if (R.wait) return R.wait;
            svg += T(x + pw / 2, y + fsm * .7, `${list[j].label} · ${nInt(list[j].pts.length)}`, {size: fsm * 1.05, weight: 800, anchor: 'middle'});
            svg += `<g class="cq3-panel" data-cq3-panel="${j}" data-cq3-key="${esc(list[j].k)}" data-cq3-proj="${esc(R.proj)}" data-cq3-n="${list[j].pts.length}" transform="translate(${r1(x)} ${r1(y + fsm * 1.6)})">${R.svg}</g>`;
            H = Math.max(H, y + fsm * 1.6 + R.F.h);
        }
        let y = H + fs * .6;
        if (!deps && all.length) { const k = sizeKey(0, y, maxN, rMax, fs, dotCol); svg += k.svg; y += k.h + fs * .4; }
        svg += srcLine(spec, y, fs, ownSrc(spec, all.length)); y += spec.o?.source ? 0 : fs * 1.5;
        if (E.unknown.length && o.showMissing !== false) { svg += missing(E.unknown, y, fs, spec); y += fs * 1.5; }
        if (!n) { svg += emptyMsg(W, 150, fs, opt(o, 'by', '') === 'gen' && all.length ? 'Pas de génération : prends les ancêtres d’une personne (« Depuis l’app »).' : 'Prends les événements de ta généalogie (« Depuis l’app »).'); y = Math.max(y, 300); }
        const legend = deps ? [{label: '0', color: color(o.zoneColor, ZERO)}, ...classLegend(th, colsR, true, Math.max(0, ...Z.flatMap(m => [...m.values()])))] : [];
        return {h: y, svg, legend, desc: i18n('Petites cartes en série : {n}, {what}.', {n: pl(n, 'petite carte', 'petites cartes'), what: whatWord(what).toLowerCase()})};
    }

    /* ═════════ 📍 Carte en pics ═════════ */
    function spikemap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const E = events(spec, B0.list), what = opt(o, 'what', 'births'), a = yearOpt(o, 'from'), b = yearOpt(o, 'to');
        const all = pick(E.pts, what).filter(p => (a === null || (p.y !== null && p.y >= a)) && (b === null || (p.y !== null && p.y <= b)));
        const F = frame(spec, W, fs, (all.length ? all : E.pts).map(p => [p.lon, p.lat])); if (F.wait) return F.wait;
        const G = byPlace(all), maxN = Math.max(1, ...G.map(x => x.n)), Hmax = clamp(W * .2, 40, 420) * clamp(num(o.spikeH) || 1, .3, 3), half = clamp(W / 150, 2.2, 8) * clamp(num(o.spikeW) || 1, .3, 3);
        const col = color(o.spikeColor, '#b42318');
        // du fond (en haut de la carte) vers l'avant (en bas) : un pic devant ne cache jamais le pied d'un pic derrière
        const S = G.map(x => { const [cx, cy] = F.pr.p(x.p.lon, x.p.lat); return {...x, cx, cy, h: Hmax * x.n / maxN}; }).filter(s => Number.isFinite(s.cx)).sort((p, q) => p.cy - q.cy || p.cx - q.cx);
        const top = Math.max(0, ...S.map(s => s.h - s.cy)) + (S.length ? fs * .6 : 0);
        let spikes = '';
        S.forEach((s, i) => { const lab = `${s.p.place} : ${s.n}`;
            spikes += `<path class="cq3-spike" data-n="${s.n}" data-h="${r2(s.h)}" data-y="${r1(s.cy)}" data-i="${i}" d="M${r1(s.cx - half)},${r1(s.cy)}L${r1(s.cx)},${r1(s.cy - s.h)}L${r1(s.cx + half)},${r1(s.cy)}Z" fill="${col}" fill-opacity=".5" stroke="${col}" stroke-width="1" stroke-linejoin="round">${tip(lab)}</path>`; });
        const names = o.placeLabels === 'none' ? [] : [...S].sort((p, q) => q.n - p.n).slice(0, o.placeLabels === 'all' ? 80 : 6);
        names.forEach(s => { spikes += T(s.cx, s.cy - s.h - fs * .55, `${s.p.place} ${s.n}`, {size: clamp(fs * .72, 7, 14), weight: 600, anchor: 'middle', fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'}); });
        let svg = `<g data-c2-total="${all.length}"></g><g transform="translate(0 ${r1(top)})">` + F.open + F.close + `<g class="cq3-spikes">${spikes}</g></g>`;
        let y = F.h + top + fs * .6;
        if (all.length) { // la clé : un pic pour le plus grand nombre, un pour la moitié
            // la même échelle que sur la carte : un nombre rond dont le pic tient sur quatre lignes de texte
            const v1 = Math.max(1, nice(maxN * Math.min(1, fs * 4 / Hmax))), vals = [...new Set([v1, Math.max(1, Math.round(v1 / 2))])]; let x = half;
            const kh = Hmax * v1 / maxN, base = y + kh;
            vals.forEach(v => { const h = Hmax * v / maxN; svg += `<path d="M${r1(x - half)},${r1(base)}L${r1(x)},${r1(base - h)}L${r1(x + half)},${r1(base)}Z" fill="${col}" fill-opacity=".5" stroke="${col}"/>` + T(x + half + 4, base - h / 2, nInt(v), {size: fs * .75, fill: '#555'}); x += half * 2 + fs * 3.2; });
            svg += T(x, base - kh / 2, i18n('La hauteur suit le nombre ({what}).', {what: whatWord(what).toLowerCase()}), {size: fs * .75, fill: '#555'}); y = base + fs * .5;
        }
        svg += srcLine(spec, y, fs, ownSrc(spec, all.length)); y += spec.o?.source ? 0 : fs * 1.5;
        if (E.unknown.length && o.showMissing !== false) { svg += missing(E.unknown, y, fs, spec); y += fs * 1.5; }
        if (!all.length) svg += emptyMsg(W, F.h / 2 + top, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        return {h: y, svg, legend: [], geo: top ? null : F.geo, desc: i18n('Carte en pics : {what}, {n}.', {what: whatWord(what).toLowerCase(), n: pl(G.length, 'lieu')})};
    }

    /* ═════════ ‰ Rapportée à la population ═════════ */
    const POP_FILE = 'assets/data/tn2-sgf-recensements.json.gz', POP_TABLE = 'REC_T234';
    let POP = null, popP = null, popErr = '';
    const popWait = new Map();
    /** le tableau « Population légale par département aux divers recensements » (1801-1921), tel quel :
     *  {years, units: [{n, deps, v: {année: population}}], meta}. Une valeur absente, nulle ou impossible n'est pas gardée. */
    function parsePop(f) {
        const t = (f?.tables || []).find(x => x.id === POP_TABLE), data = f?.data?.[POP_TABLE]; if (!t || !Array.isArray(data)) throw new Error(i18n('Chiffres de population introuvables.'));
        const cols = []; (t.cols || []).forEach((c, j) => { const m = String(c).match(/^Population légale par département aux divers recensements, (1[89]\d\d|19[0-2]\d)\b/); if (m) cols.push([j, Number(m[1])]); });
        const units = [];
        data.forEach(r => { const u = f.units?.[r[0]]; if (!u || u[1] !== 'D' || !Array.isArray(u[2])) return; const v = {};
            cols.forEach(([j, y]) => { const x = r[j + 1]; if (typeof x === 'number' && Number.isFinite(x) && x > 1000 && x < 2e7) v[y] = x; });
            units.push({n: String(u[0]), deps: u[2].map(String), sgf: String(u[3] || ''), v}); });
        return {years: cols.map(c => c[1]), units, meta: {title: String(f.title || ''), url: String(f.url || 'https://www.insee.fr/fr/statistiques/2653233'), mention: String(f.mention || 'Source : Insee'), licence: String(f.licence || '')}};
    }
    /** pour une année de recensement : chaque département d'aujourd'hui → l'unité d'alors qui le couvre (et sa population) */
    function popFor(P, year) {
        const claim = new Map();
        P.units.forEach(u => {
            const pop = u.v[year]; if (!pop) return;
            // « Belfort » (code SGF 68) avant 1872 : la ligne de l'Insee donne alors tout le Haut-Rhin (68 et 90)
            const deps = u.sgf === '68' && !u.deps.includes('68') && year < 1872 ? ['68', ...u.deps] : u.deps;
            deps.forEach(d => { const c = claim.get(d); if (!c || deps.length < c.deps.length) claim.set(d, {u, deps, pop}); });
        });
        const units = new Map(); claim.forEach((c, d) => { let x = units.get(c.u); if (!x) units.set(c.u, x = {n: c.u.n, pop: c.pop, deps: []}); x.deps.push(d); });
        return {year, byDep: new Map([...claim].map(([d, c]) => [d, units.get(c.u)])), units: [...units.values()]};
    }
    const nearestCensus = (years, y) => years.reduce((b, x) => (Math.abs(x - y) < Math.abs(b - y) ? x : b), years[0]);
    /** les taux : nombre / population × 1 000, par unité d'alors (un département coupé en plusieurs aujourd'hui compte une fois) */
    function rates(counts, PY) {
        return PY.units.map(u => { const n = u.deps.reduce((s, d) => s + (counts.get(d) || 0), 0); return {...u, count: n, rate: n / u.pop * 1000}; });
    }
    async function readGz(r) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') throw new Error(i18n('Ce navigateur ne sait pas ouvrir ces fichiers.'));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    function loadPop() {
        if (POP) return Promise.resolve(POP);
        if (!popP) {
            const viaApp = ext.lotN2?.load ? ext.lotN2.load('recensements').then(D => D?.meta || null).catch(() => null) : Promise.resolve(null);
            popP = viaApp.then(f => f || fetch(`${POP_FILE}?v=1`, {credentials: 'same-origin'}).then(r => { if (!r.ok) throw new Error(i18n('Chiffres de population introuvables.')); return readGz(r); }))
                .then(f => { POP = parsePop(f); popErr = ''; redrawPop(); return POP; })
                .catch(e => { popP = null; popErr = e?.message || String(e); redrawPop(); throw e; });
        }
        return popP;
    }
    function redrawPop() {
        if (typeof document === 'undefined') return;
        setTimeout(() => document.querySelectorAll('[data-cq3-popwait]').forEach(el => { const w = popWait.get(el.getAttribute('data-cq3-popwait')), root = el.closest('svg'); if (!w || !root?.parentNode) return; popWait.delete(el.getAttribute('data-cq3-popwait')); try { root.outerHTML = DR.svg(w.spec, w.width); } catch (_) {} }), 30);
    }
    const hatch = (id, col = '#8a8a8a') => `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><rect width="6" height="6" fill="#f3f1ec"/><line x1="0" y1="0" x2="0" y2="6" stroke="${col}" stroke-width="1.6"/></pattern></defs>`;
    function ratemap(spec, W, fs) {
        const o = {...(spec.o || {}), map: 'fr', level: 'dep'}, sp = {...spec, o}, B0 = bases(sp, W); if (B0.wait) return B0.wait;
        const w0 = GC.needBases(sp, W, [DEP_BASE]); if (w0) return w0;
        if (!POP) {
            if (popErr) return {h: 80, svg: T(W / 2, 40, `‰ ${popErr}`, {anchor: 'middle', size: 13, fill: '#a33'})};
            loadPop().catch(() => {}); const tok = uid('p'); popWait.set(tok, {spec: {...spec}, width: W + 32}); if (popWait.size > 200) popWait.delete(popWait.keys().next().value);
            const h = Math.round(W * .62); return {h, svg: `<g data-cq3-popwait="${tok}"><rect width="${r1(W)}" height="${h}" rx="10" fill="#eef2f6"/>${T(W / 2, h / 2, i18n('‰ Chargement des chiffres de population…'), {anchor: 'middle', size: Math.max(11, W / 40), fill: '#667'})}</g>`};
        }
        const E = events(sp, B0.list), what = opt(o, 'what', 'births'), base = pick(E.pts, what), ys = yearsOf(base).sort((a, b) => a - b);
        const cy = String(o.census ?? '').trim() ? nearestCensus(POP.years, num(o.census)) : nearestCensus(POP.years, ys.length ? ys[Math.floor(ys.length / 2)] : 1851);
        const win = opt(o, 'period', ''), a = win === 'all' ? null : win === 'custom' ? yearOpt(o, 'from') : cy - 25, b = win === 'all' ? null : win === 'custom' ? yearOpt(o, 'to') : cy + 25;
        const pts = base.filter(p => (a === null || (p.y !== null && p.y >= a)) && (b === null || (p.y !== null && p.y <= b)));
        const PY = popFor(POP, cy), counts = countBy(pts, depOf), R = rates(counts, PY), byUnit = new Map(R.map(x => [x.n, x]));
        const th = breaks(R.map(x => x.rate)), cols = rampOf(th.length + 1), hid = uid('cq3h');
        const fillOf = z => {
            if (z.outre) return {fill: color(o.zoneColor, GC.LAND), title: ''};
            const u = PY.byDep.get(z.id), x = u ? byUnit.get(u.n) : null;
            if (!x) return {fill: `url(#${hid})`, title: `${z.name} (${z.id}) : ${i18n('pas de chiffre de population')} (${cy})`};
            const old = x.deps.length > 1 || fold2(x.n) !== fold2(z.name) ? ` — ${i18n('{name} d’alors ({deps})', {name: x.n, deps: [...x.deps].sort().join(', ')})}` : '';
            return {fill: x.count ? cols[classOf(x.rate, th)] : ZERO, title: `${z.name} (${z.id}) : ${nRate(x.rate)} ${i18n('pour 1 000 habitants')} · ${x.count} / ${nInt(x.pop)} (${cy})${old}`};
        };
        const F = frame(sp, W, fs, o.fit === true ? pts.map(p => [p.lon, p.lat]) : [], fillOf); if (F.wait) return F.wait;
        const noPop = (GC.loaded(DEP_BASE)?.zones || []).filter(z => !z.outre && !PY.byDep.get(z.id)).map(z => z.id);
        let svg = `<g data-c2-total="${pts.length}" data-cq3-census="${cy}" data-cq3-nopop="${esc(noPop.join(','))}"></g>${hatch(hid)}` + F.open + F.close;
        let y = F.h + fs * .6;
        // la légende : les classes, « 0 », et les hachures « pas de chiffre de population »
        const items = [{label: '0', color: ZERO}, ...classLegend(th, cols, false, 0, nRate)]; let x = 0, lh = fs * 1.6;
        svg += T(0, y + fs * .6, i18n('{what} pour 1 000 habitants (recensement de {y}) :', {what: whatWord(what), y: String(cy)}), {size: fs * .85, weight: 700}); y += fs * 1.5;
        [...items, {label: i18n('pas de chiffre de population'), color: `url(#${hid})`}].forEach(it => { const w = fs * 1.3 + 6 + DR.textW(it.label, fs * .8) + fs; if (x && x + w > W) { x = 0; y += lh; }
            svg += `<rect class="cq3-key" x="${r1(x)}" y="${r1(y + lh / 2 - fs / 2)}" width="${r1(fs * 1.3)}" height="${r1(fs)}" rx="2" fill="${it.color}" stroke="#bbb" stroke-width=".5"/>` + T(x + fs * 1.3 + 5, y + lh / 2, it.label, {size: fs * .8}); x += w; });
        y += lh + fs * .3;
        const range = a === null && b === null ? i18n('toutes les années') : span(a ?? '…', b ?? '…');
        svg += T(0, y + fs * .6, i18n('Le nombre de {what} de ta généalogie ({range}) divisé par la population du département au recensement de {y}, × 1 000.', {what: whatWord(what).toLowerCase(), range, y: String(cy)}), {size: fs * .75, fill: '#555'}); y += fs * 1.4;
        svg += `<a href="${esc(POP.meta.url)}" target="_blank" rel="noopener"><text class="cq3-popsrc" x="0" y="${r1(y + fs * .6)}" font-size="${r2(fs * .78)}" fill="#2563c9" dominant-baseline="middle">${esc(i18n('Population : {src} — {mention}, Licence Ouverte 2.0', {src: i18n('Insee, Statistique générale de la France, recensements 1801-1921'), mention: POP.meta.mention}))} ↗</text></a>`; y += fs * 1.4;
        svg += srcLine(spec, y, fs, ownSrc(spec, pts.length)); y += spec.o?.source ? 0 : fs * 1.5;
        if (E.unknown.length && o.showMissing !== false) { svg += missing(E.unknown, y, fs, spec); y += fs * 1.5; }
        if (!E.pts.length) svg += emptyMsg(W, F.h / 2, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        return {h: y, svg, legend: [], geo: F.geo, desc: i18n('Pour 1 000 habitants : {what}, recensement de {y}.', {what: whatWord(what).toLowerCase(), y: String(cy)})};
    }
    const fold2 = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '');

    /* ═════════ ▩ Carte à deux chiffres (bivariée) ═════════ */
    // Joshua Stevens, 3 × 3 : [classe du 1er chiffre][classe du 2e]
    const BIV = [['#e8e8e8', '#b0d5df', '#64acbe'], ['#e4acac', '#ad9ea5', '#627f8c'], ['#c85a5a', '#985356', '#574249']];
    /** les tiers d'une série (valeurs des zones qui ont au moins un des deux chiffres) : deux seuils */
    const terciles = v => { const s = [...v].sort((a, b) => a - b), n = s.length; if (!n) return [Infinity, Infinity]; return [s[Math.floor(n / 3)], s[Math.floor(2 * n / 3)]]; };
    const ter = (v, t) => (v > t[1] ? 2 : v > t[0] ? 1 : 0);
    function bivarmap(spec, W, fs) {
        const o0 = spec.o || {}, pays = opt(o0, 'zones', '') === 'pays', o = {...o0, map: pays ? 'eu' : 'fr', level: pays ? 'pays' : 'dep'}, sp = {...spec, o};
        const B0 = bases(sp, W); if (B0.wait) return B0.wait;
        const w0 = GC.needBases(sp, W, [pays ? PAYS_BASE : DEP_BASE]); if (w0) return w0;
        const E = events(sp, B0.list), wa = opt(o, 'a', 'births'), wb = opt(o, 'b', 'departures'), keyOf = pays ? paysOf : depOf;
        const A0 = countBy(pick(E.pts, wa), keyOf), B1 = countBy(pick(E.pts, wb), keyOf), zones = [...new Set([...A0.keys(), ...B1.keys()])];
        const ta = terciles(zones.map(z => A0.get(z) || 0)), tb = terciles(zones.map(z => B1.get(z) || 0));
        const wA = whatWord(wa), wB = whatWord(wb);
        const fillOf = z => { if (!zones.includes(z.id)) return {fill: color(o.zoneColor, GC.LAND), title: ''}; const a = A0.get(z.id) || 0, b = B1.get(z.id) || 0, i = ter(a, ta), j = ter(b, tb);
            return {fill: BIV[i][j], title: `${z.name} : ${wA} ${a} · ${wB} ${b}`}; };
        const ptsAll = [...pick(E.pts, wa), ...pick(E.pts, wb)];
        const F = frame(sp, W, fs, o.fit === true ? ptsAll.map(p => [p.lon, p.lat]) : [], fillOf); if (F.wait) return F.wait;
        let svg = `<g data-c2-total="${zones.length}"></g>` + F.open + F.close, y = F.h + fs;
        // la légende carrée : ↑ le 1er chiffre, → le 2e ; foncé = beaucoup des deux
        const c = clamp(fs * 1.7, 12, 34), lx = fs * .6, top = y + fs * 1.2, sA = shortWord(wa), sB = shortWord(wb);
        let key = T(0, y + fs * .3, `↑ ${sA}`, {size: fs * .8, weight: 700});
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) key += `<rect class="cq3-biv" data-cq3-biv="${i}-${j}" x="${r1(lx + j * c)}" y="${r1(top + (2 - i) * c)}" width="${r1(c)}" height="${r1(c)}" fill="${BIV[i][j]}" stroke="#fff" stroke-width="1"><title>${esc(`${wA} : ${['−', '±', '+'][i]} · ${wB} : ${['−', '±', '+'][j]}`)}</title></rect>`;
        key += `<path d="M${r1(lx - fs * .35)},${r1(top + 3 * c + fs * .35)}V${r1(top - fs * .1)}M${r1(lx - fs * .35)},${r1(top + 3 * c + fs * .35)}H${r1(lx + 3 * c + fs * .2)}" stroke="#555" stroke-width="1.2" fill="none"/>`;
        key += T(0, top + 3 * c + fs * 1.1, `→ ${sB}`, {size: fs * .8, weight: 700});
        const cut = t => (Number.isFinite(t) ? nInt(t) : '0'), classes = (w, t) => i18n('{w} : jusqu’à {a} · jusqu’à {b} · plus de {b}', {w, a: cut(t[0]), b: cut(t[1])});
        const lines = [i18n('Gris clair : peu des deux.'), i18n('Rouge : beaucoup de {a}, peu de {b}.', {a: sA.toLowerCase(), b: sB.toLowerCase()}), i18n('Bleu : beaucoup de {b}, peu de {a}.', {a: sA.toLowerCase(), b: sB.toLowerCase()}), i18n('Foncé : beaucoup des deux.')];
        const tx = Math.max(lx + 3 * c + fs * 1.2, DR.textW(`→ ${sB}`, fs * .8) + fs), wide = W - tx > fs * 16;
        let ty = top;
        if (wide) lines.forEach(l => { key += T(tx, ty + fs * .5, l, {size: fs * .75, fill: '#333'}); ty += fs * 1.25; });
        svg += `<g class="cq3-bivkey">${key}</g>`; y = Math.max(top + 3 * c + fs * 1.8, ty) + fs * .3;
        (wide ? [] : lines).concat([classes(wA, ta), classes(wB, tb)]).forEach(l => { svg += T(0, y + fs * .5, l, {size: fs * .75, fill: '#333'}); y += fs * 1.25; });
        svg += srcLine(spec, y, fs, ownSrc(spec, E.pts.length)); y += spec.o?.source ? 0 : fs * 1.5;
        if (E.unknown.length && o.showMissing !== false) { svg += missing(E.unknown, y, fs, spec); y += fs * 1.5; }
        if (!E.pts.length) svg += emptyMsg(W, F.h / 2, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        return {h: y, svg, legend: [], geo: F.geo, desc: i18n('Carte à deux chiffres : {a} et {b}, {n}.', {a: wA.toLowerCase(), b: wB.toLowerCase(), n: pl(zones.length, 'zone')})};
    }

    /* ═════════ ▦ Carte en grille ═════════ */
    // un carré par département de France métropolitaine (96) : [colonne, ligne], à peu près à sa place (calculé une fois d'après le
    // centre de chaque département, sans deux carrés au même endroit) ; la Corse en bas à droite
    const GRID_DEP = {'62': [5, 0], '80': [6, 0], '59': [7, 0], '14': [3, 1], '76': [4, 1], '60': [5, 1], '95': [6, 1], '02': [7, 1], '08': [8, 1], '50': [2, 2], '61': [3, 2], '27': [4, 2], '78': [5, 2], '75': [6, 2], '93': [7, 2], '51': [8, 2], '55': [9, 2], '57': [10, 2],
        '29': [0, 3], '22': [1, 3], '35': [2, 3], '53': [3, 3], '28': [4, 3], '92': [5, 3], '94': [6, 3], '77': [7, 3], '10': [8, 3], '54': [9, 3], '88': [10, 3], '67': [11, 3],
        '56': [1, 4], '44': [2, 4], '49': [3, 4], '72': [4, 4], '91': [5, 4], '45': [6, 4], '89': [7, 4], '52': [8, 4], '70': [9, 4], '90': [10, 4], '68': [11, 4],
        '85': [2, 5], '79': [3, 5], '37': [4, 5], '41': [5, 5], '18': [6, 5], '58': [7, 5], '21': [8, 5], '39': [9, 5], '25': [10, 5],
        '17': [3, 6], '86': [4, 6], '36': [5, 6], '23': [6, 6], '03': [7, 6], '71': [8, 6], '01': [9, 6], '74': [10, 6],
        '16': [3, 7], '87': [4, 7], '19': [5, 7], '63': [6, 7], '42': [7, 7], '69': [8, 7], '38': [9, 7], '73': [10, 7],
        '33': [3, 8], '24': [4, 8], '46': [5, 8], '15': [6, 8], '43': [7, 8], '07': [8, 8], '26': [9, 8], '05': [10, 8],
        '40': [3, 9], '47': [4, 9], '82': [5, 9], '12': [6, 9], '48': [7, 9], '30': [8, 9], '84': [9, 9], '04': [10, 9], '06': [11, 9],
        '64': [3, 10], '32': [4, 10], '31': [5, 10], '81': [6, 10], '34': [7, 10], '13': [8, 10], '83': [9, 10], '65': [4, 11], '09': [5, 11], '11': [6, 11], '66': [7, 11], '2B': [11, 11], '2A': [11, 12]};
    // un carré par pays d'Europe (codes ISO à deux lettres, ceux du fond monde-50m)
    const GRID_EU = {IS: [0, 0], NO: [3, 0], SE: [4, 0], FI: [5, 0], IE: [0, 1], GB: [1, 1], DK: [3, 1], EE: [5, 1], RU: [6, 1], NL: [2, 2], DE: [3, 2], PL: [4, 2], LV: [5, 2],
        BE: [2, 3], CZ: [3, 3], SK: [4, 3], LT: [5, 3], BY: [6, 3], FR: [1, 4], LU: [2, 4], AT: [3, 4], HU: [4, 4], RO: [5, 4], UA: [6, 4], PT: [0, 5], ES: [1, 5], CH: [2, 5], SI: [3, 5], HR: [4, 5], RS: [5, 5], MD: [6, 5],
        IT: [2, 6], BA: [3, 6], ME: [4, 6], XK: [5, 6], BG: [6, 6], TR: [7, 6], MT: [2, 7], AL: [4, 7], MK: [5, 7], GR: [6, 7], CY: [7, 7]};
    function tilegrid(spec, W, fs) {
        const o = spec.o || {}, pays = opt(o, 'grid', '') === 'pays', GRID = pays ? GRID_EU : GRID_DEP;
        const B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const w0 = GC.needBases(spec, W, [pays ? PAYS_BASE : DEP_BASE]); if (w0) return w0;
        const E = events(spec, B0.list), what = opt(o, 'what', 'births'), a = yearOpt(o, 'from'), b = yearOpt(o, 'to');
        const pts = pick(E.pts, what).filter(p => (a === null || (p.y !== null && p.y >= a)) && (b === null || (p.y !== null && p.y <= b)));
        const NAMES = new Map((GC.loaded(pays ? PAYS_BASE : DEP_BASE)?.zones || []).map(z => [z.id, z.name])); // les noms des fonds de carte (en français, comme les autres cartes)
        const counts = countBy(pts, pays ? paysOf : depOf), outside = pts.filter(p => !GRID[(pays ? paysOf : depOf)(p)]).length;
        const nc = Math.max(...Object.values(GRID).map(x => x[0])) + 1, nr = Math.max(...Object.values(GRID).map(x => x[1])) + 1;
        const s = Math.floor(Math.min(W / nc, pays ? 72 : 56)), g = Math.max(1, Math.round(s * .06)), ox = (W - nc * s) / 2;
        const vals = Object.keys(GRID).map(k => counts.get(k) || 0), th = breaks(vals), cols = rampOf(th.length + 1), max = Math.max(0, ...vals);
        let svg = `<g data-c2-total="${pts.length}"></g><g class="cq3-grid" data-cq3-grid="${pays ? 'pays' : 'dep'}">`;
        Object.entries(GRID).forEach(([k, [c, r]]) => {
            const n = counts.get(k) || 0, fill = n ? cols[classOf(n, th)] : color(o.zoneColor, ZERO), x = ox + c * s + g / 2, y = r * s + g / 2, w = s - g, fg = n && classOf(n, th) >= Math.max(2, cols.length - 2) ? '#ffffff' : '#1d1d1f';
            svg += `<g class="cq3-tile" data-cq3-tile="${esc(k)}" data-n="${n}"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(w)}" rx="${r1(w * .08)}" fill="${fill}" stroke="#c8c3b8" stroke-width=".6">${tip(`${NAMES.get(k) || k} (${k}) : ${n}`)}</rect>`
                + T(x + w / 2, y + w * (s >= 30 ? .36 : .5), k, {size: clamp(w * .3, 6, 16), weight: 700, anchor: 'middle', fill: fg})
                + (s >= 30 && n ? T(x + w / 2, y + w * .72, nInt(n), {size: clamp(w * .26, 6, 14), anchor: 'middle', fill: fg}) : '') + '</g>';
        });
        svg += '</g>';
        let y = nr * s + fs * .6;
        if (outside && o.showMissing !== false) { svg += T(0, y + fs * .6, pays ? i18n('{n} hors des pays de la grille.', {n: pl(outside, 'événement')}) : i18n('{n} hors de France métropolitaine.', {n: pl(outside, 'événement')}), {size: fs * .78, fill: '#a5552a'}); y += fs * 1.4; }
        svg += T(0, y + fs * .6, pays ? i18n('Un carré par pays, à peu près à sa place : la taille ne dit rien de la surface.') : i18n('Un carré par département, à peu près à sa place : la taille ne dit rien de la surface.'), {size: fs * .75, fill: '#555'}); y += fs * 1.4;
        svg += srcLine(spec, y, fs, ownSrc(spec, pts.length)); y += spec.o?.source ? 0 : fs * 1.5;
        if (E.unknown.length && o.showMissing !== false) { svg += missing(E.unknown, y, fs, spec); y += fs * 1.5; }
        if (!E.pts.length) svg += emptyMsg(W, nr * s / 2, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        return {h: y, svg, legend: [{label: '0', color: color(o.zoneColor, ZERO)}, ...classLegend(th, cols, true, max)], desc: i18n('Carte en grille : {what}, {n}.', {what: whatWord(what).toLowerCase(), n: pl(counts.size, 'zone')})};
    }

    /* ═════════ Depuis l'app (op areas de lib/cartes_plus2.php) ═════════ */
    const TITLES = {beforeafter: 'Avant / après', smallmaps: 'Petites cartes en série', spikemap: 'Carte en pics', ratemap: 'Pour 1 000 habitants', bivarmap: 'Carte à deux chiffres', tilegrid: 'Carte en grille'};
    function fill(s, r) {
        const names = placesOf(s, r.places || {});
        s.rows = (r.rows || []).filter(e => names.has(e[1])).map(([pid, plc, y, tag, gen]) => ({label: names.get(plc), date: y === null ? '' : String(y), what: TAG[tag] || 'r', tag, name: r.people?.[pid] || '', pid, gen: gen > 0 ? String(gen) : '', zone: (r.places[plc] || [])[1] || ''}));
        s.group = r.group; keepUnplaced(s, r.unplaced);
        const who = r.root?.shown ? r.root.name : r.root?.family ? i18n('la famille {name}', {name: r.root.family}) : '';
        const base = i18n(TITLES[s.kind] || 'Carte');
        s.o = {...(s.o || {}), title: r.group === 'gen' && who ? `${base} · ${i18n('les ancêtres de {name}', {name: who})}` : `${base} · ${i18n('toute la base')}`, ...(s.kind === 'smallmaps' && r.group === 'gen' ? {by: 'gen'} : {})};
        return s;
    }
    const appPane = {
        html: () => pane('🗺️ Les événements de ta généalogie', 'Naissances, mariages, décès et résidences qui ont un lieu. Jamais un vivant ni une fiche confidentielle.',
            sel('group', 'Qui', [['century', 'Toute ma base'], ['gen', 'Mes ancêtres (génération par génération)']]) + personField('cq_root', 'Personne de départ')
            + sel('gens', 'Générations', [['8', '8'], ['6', '6'], ['10', '10'], ['14', '14'], ['4', '4']])),
        bind: (box, io) => {
            pickerPut(box, 'cq_root', startId());
            bindGo(box, async () => {
                const r = await get({what: 'areas', group: val(box, 'group'), gens: val(box, 'gens'), ev: 'births,marriages,deaths,residences', root: pickedId(box, 'cq_root') || startId()}); if (r.error) throw new Error(r.error);
                const s = fill(io.spec(), r); if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.'));
                io.apply(s); return `${pl(s.rows.length, 'événement')}, ${pl(Object.keys(s.places || {}).length, 'lieu')}.`;
            });
        },
    };
    /** fond, fonds des zones et, pour ‰, les chiffres de population : chargés avant le dessin (aperçu, export PNG / SVG / PDF) */
    async function resolve(spec) {
        const s = await resolve2(spec), k = s.kind;
        const need = [];
        if (k === 'ratemap' || (['beforeafter', 'smallmaps'].includes(k) && s.o?.draw === 'deps')) need.push(DEP_BASE);
        if (k === 'bivarmap') need.push(...(s.o?.zones === 'pays' ? [PAYS_BASE, 'monde-110m'] : [DEP_BASE]));
        if (k === 'tilegrid') need.push(s.o?.grid === 'pays' ? PAYS_BASE : DEP_BASE);
        await Promise.all(need.map(id => GC.load(id).catch(() => {})));
        if (k === 'ratemap') await loadPop().catch(() => {});
        return s;
    }

    /* ═════════ Les exemples (familles inventées MAZAUD, LACOMBE, DURAND ; vraies communes) ═════════ */
    const SP = {Tulle: [45.2694, 1.768, '19'], Naves: [45.3118, 1.7521, '19'], Brive: [45.159, 1.533, '19'], Ussel: [45.548, 2.31, '19'], Meymac: [45.5361, 2.1464, '19'], Aurillac: [44.926, 2.441, '15'], Mauriac: [45.218, 2.333, '15'],
        'Clermont-Ferrand': [45.777, 3.087, '63'], Limoges: [45.833, 1.262, '87'], Bergerac: [44.853, 0.483, '24'], Cahors: [44.447, 1.441, '46'], Aubusson: [45.957, 2.168, '23'], Paris: [48.857, 2.352, '75'], Lyon: [45.764, 4.836, '69'], Bordeaux: [44.838, -0.579, '33'],
        Bruxelles: [50.847, 4.357, ''], Turin: [45.07, 7.687, ''], Barcelone: [41.388, 2.17, '']};
    const sp = n => `${n} ${SP[n][0]}, ${SP[n][1]}`;
    function sample() {
        // un petit tirage fixe (toujours le même dessin) : 72 personnes sur sept générations, de 1690 à 1915
        let x = 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
        const fam = ['MAZAUD', 'LACOMBE', 'DURAND'], first = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne', 'Louis', 'Catherine', 'Martin', 'Marguerite'];
        const early = ['Naves', 'Naves', 'Tulle', 'Tulle', 'Meymac', 'Ussel', 'Mauriac', 'Aurillac', 'Brive', 'Aubusson'], late = ['Tulle', 'Brive', 'Limoges', 'Paris', 'Clermont-Ferrand', 'Bergerac', 'Bordeaux', 'Lyon', 'Cahors', 'Ussel', 'Bruxelles', 'Turin', 'Barcelone'];
        const out = [];
        for (let i = 0; i < 72; i++) {
            const by = 1690 + Math.floor(i * 3.1) + Math.floor(rnd() * 6), gen = clamp(7 - Math.floor((by - 1690) / 33), 1, 7), name = `${first[i % first.length]} ${fam[i % 3]}`, pid = i + 1;
            const pool = by < 1800 || rnd() < .6 ? early : late, bp = pool[Math.floor(rnd() * pool.length)];
            const moved = rnd() < (by < 1800 ? .25 : .55), dp = moved ? late[Math.floor(rnd() * late.length)] : bp, dy = by + 30 + Math.floor(rnd() * 45);
            const row = (place, y, what) => out.push({label: sp(place), date: String(y), what, name, pid, gen: String(gen), zone: SP[place][2]});
            row(bp, by, 'n'); if (dy <= 1915) row(dp, dy, 'd'); if (rnd() < .6) row(rnd() < .7 ? bp : dp, by + 22 + Math.floor(rnd() * 8), 'm');
        }
        return out;
    }
    const GRID_COLS = [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1850'}), C('what', 'Événement', 'select', {choices: [['n', 'Naissance'], ['d', 'Décès'], ['m', 'Mariage'], ['r', 'Autre (résidence…)']]}), C('name', 'Personne'), C('gen', 'Génération', 'number')];
    const GRIDS = [{key: 'rows', label: 'Les événements (un par ligne)', cols: GRID_COLS}];
    const WHAT_OPT = C('what', 'Ce qui est compté', 'select', {choices: WHAT});
    const DRAW_OPT = C('draw', 'Dessin', 'select', {choices: [['', 'Un rond par lieu'], ['deps', 'Départements colorés']]});
    const NAMES_OPT = C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['all', 'Tous'], ['none', 'Aucun']]});
    const sampleOf = (k, extra = {}) => () => ({o: {title: i18n(TITLES[k]), map: 'fr', ...extra}, rows: sample()});
    const add = (k, kind) => P2.add(k, {resolve, afterDraw, logExport: false, grids: GRIDS, fromApp: appPane, describe: spec => i18n('{t} : {n}.', {t: i18n(TITLES[k]), n: pl(rows(spec).length, 'événement')}), ...kind});

    add('beforeafter', {icon: '↔️', label: 'Avant / après (deux périodes côte à côte)', render: GC.remember(beforeafter), legend: 'bottom',
        options: [REC, WHAT_OPT, C('from1', 'Avant : de l’année', 'text', {ph: '1700'}), C('to1', 'Avant : à l’année', 'text', {ph: '1799'}), C('from2', 'Après : de l’année', 'text', {ph: '1800'}), C('to2', 'Après : à l’année', 'text', {ph: '1899'}),
            DRAW_OPT, C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), NAMES_OPT, ...mapOpts, ...COMMON],
        sample: sampleOf('beforeafter', {to1: '1799', from2: '1800'})});
    add('smallmaps', {icon: '▦', label: 'Petites cartes en série (une par siècle ou par génération)', render: GC.remember(smallmaps), legend: 'bottom',
        options: [REC, WHAT_OPT, C('by', 'Une petite carte par', 'select', {choices: [['', 'Siècle'], ['gen', 'Génération (ancêtres)']]}), DRAW_OPT,
            C('cols', 'Cartes par rangée (0 = selon la largeur)', 'number', {min: 0, max: 6, def: 0}), C('dotColor', 'Couleur des ronds', 'color', {def: '#b5461b'}), C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), ...mapOpts, ...COMMON],
        sample: sampleOf('smallmaps')});
    add('spikemap', {icon: '📍', label: 'Carte en pics (un pic par lieu)', render: GC.remember(spikemap), noLegend: true,
        options: [REC, WHAT_OPT, C('from', 'De l’année (vide = toutes)', 'text', {ph: '1700'}), C('to', 'À l’année', 'text', {ph: '1900'}), C('spikeH', 'Hauteur des pics', 'range', {min: .3, max: 3, step: .1, def: 1}), C('spikeW', 'Largeur des pics', 'range', {min: .3, max: 3, step: .1, def: 1}),
            C('spikeColor', 'Couleur des pics', 'color', {def: '#b42318'}), NAMES_OPT, ...mapOpts, ...COMMON],
        sample: sampleOf('spikemap')});
    add('ratemap', {icon: '‰', label: 'Rapportée à la population (pour 1 000 habitants)', render: GC.remember(ratemap), noLegend: true,
        options: [REC, WHAT_OPT, C('period', 'Années comptées', 'select', {choices: [['', 'Autour du recensement (25 ans avant et après)'], ['all', 'Toutes les années'], ['custom', 'De… à…']]}),
            C('from', 'De l’année', 'text', {ph: '1800', when: s => s.o?.period === 'custom'}), C('to', 'À l’année', 'text', {ph: '1900', when: s => s.o?.period === 'custom'}),
            C('census', 'Recensement (vide = le plus proche du milieu de tes dates)', 'select', {choices: [['', 'Le plus proche'], ...[1801, 1821, 1831, 1841, 1851, 1856, 1861, 1866, 1872, 1876, 1881, 1886, 1891, 1896, 1901, 1906, 1911, 1921].map(y => [String(y), String(y)])]}),
            ...zoneMapOpts(), ...NO_FIT],
        sample: sampleOf('ratemap')});
    add('bivarmap', {icon: '▩', label: 'Carte à deux chiffres (bivariée, 3 × 3 couleurs)', render: GC.remember(bivarmap), noLegend: true,
        options: [REC, C('a', 'Premier chiffre (↑)', 'select', {choices: WHAT}), C('b', 'Deuxième chiffre (→)', 'select', {choices: [WHAT[4], ...WHAT.slice(0, 4)]}),
            C('zones', 'Zones', 'select', {choices: [['', 'Départements (France)'], ['pays', 'Pays (Europe)']]}), ...zoneMapOpts(), ...NO_FIT],
        sample: sampleOf('bivarmap')});
    add('tilegrid', {icon: '🔲', label: 'Carte en grille (un carré par département ou par pays)', render: tilegrid, legend: 'bottom',
        options: [REC, WHAT_OPT, C('grid', 'Les carrés', 'select', {choices: [['', 'Départements (France, 96)'], ['pays', 'Pays (Europe)']]}), C('from', 'De l’année (vide = toutes)', 'text', {ph: '1700'}), C('to', 'À l’année', 'text', {ph: '1900'}),
            C('zoneColor', 'Couleur des carrés sans événement', 'color', {def: ZERO}), C('showMissing', 'Signaler les lieux sans position', 'check', {def: true})],
        sample: sampleOf('tilegrid'), afterDraw: undefined}); // une grille, pas une carte : pas de cadrage à la souris

    /* ═════════ « Graphique » : des points de départ tout prêts pour « Depuis l'app » (heritage-diagram-graphique.js, chargé après) ═════════ */
    const ALL = ['Toute ma base', {'[data-cq="group"]': 'century'}], ANC = (label, g) => [label, {'[data-cq="group"]': 'gen', '[data-cq="gens"]': g}];
    const PRESETS = {
        beforeafter: [ALL, ANC('Mes ancêtres, 8 générations', '8'), ANC('Le plus loin possible (14 générations)', '14')],
        smallmaps: [ALL, ANC('Mes ancêtres, 8 générations', '8'), ANC('Le plus loin possible (14 générations)', '14')],
        spikemap: [ALL, ANC('Mes ancêtres, 8 générations', '8'), ANC('Mes ancêtres proches (4 générations)', '4')],
        ratemap: [ALL, ANC('Mes ancêtres, 8 générations', '8'), ANC('Le plus loin possible (14 générations)', '14')],
        bivarmap: [ALL, ANC('Mes ancêtres, 8 générations', '8'), ANC('Le plus loin possible (14 générations)', '14')],
        tilegrid: [ALL, ANC('Mes ancêtres, 8 générations', '8'), ANC('Mes ancêtres proches (4 générations)', '4')],
    };
    function presets() { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v; }); }
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets); // déjà chargé, ou à la fin du chargement de la page

    ext.diagramCartesPlus3 = {PRESETS, presets, beforeafter, smallmaps, spikemap, ratemap, bivarmap, tilegrid, events, pick, breaks, classOf, terciles, BIV, GRID_DEP, GRID_EU, parsePop, popFor, rates, loadPop, sample,
        setPopulation: f => { POP = parsePop(f); popErr = ''; return POP; }, KINDS: ['beforeafter', 'smallmaps', 'spikemap', 'ratemap', 'bivarmap', 'tilegrid']};
})();
