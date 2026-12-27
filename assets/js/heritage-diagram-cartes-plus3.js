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
        placesOf, keepUnplaced, get, mapOpts, COMMON, REC, i18n, ext, GC, DR, color, fold, A, resolve: resolve2, afterDraw} = P2.H;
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
    // le catalogue commun « Ce qu'on compte » (heritage-diagram-options.js) : une mesure lue dans ta base remplace les lignes avant le dessin (ms = sa clé)
    const DGO = () => ext.diagramAppOpts, isM = w => !!DGO()?.isPicked?.(w), unitOf = w => (isM(w) ? DGO().unitOfOpt(w) : 'count');
    const fmtV = (n, u) => (u === 'share' ? `${nRate(n)} %` : u === 'count' || u === 'sum' ? nInt(n) : nRate(n));
    const whatWord = w => (isM(w) ? DGO().mLabel(w) : i18n((WHAT.find(x => x[0] === w) || WHAT[0])[1]));
    const shortWord = w => (w === 'departures' ? i18n('Départs') : whatWord(w));
    /** les lignes placées : une naissance et un décès par personne (la naissance avant le baptême), les doublons d'implexe une fois */
    function events(spec, list) {
        const L = locate(spec, list), seen = new Set(), out = [];
        const pts = L.pts.map((p, i) => ({...p, c: catOf(p.r), who: p.pid || str(p.r.name, 80), gen: Number(p.r.gen) > 0 ? Number(p.r.gen) : 0, zone: normZone(p.r.zone), i}));
        pts.sort((a, b) => (RANK[String(a.r.tag || '').toUpperCase()] ?? 0) - (RANK[String(b.r.tag || '').toUpperCase()] ?? 0) || a.i - b.i);
        pts.forEach(p => { const k = p.who && !p.r.ms ? (p.c === 'n' || p.c === 'd' ? `${p.who}|${p.c}|${p.gen}` : `${p.who}|${p.c}|${p.place}|${p.y}|${p.gen}`) : ''; if (k && seen.has(k)) return; if (k) seen.add(k); out.push(p); }); // une mesure de la base : déjà comptée une fois
        out.sort((a, b) => a.i - b.i);
        return {pts: out, unknown: L.unknown};
    }
    /** ce qui est compté : une sorte d'événement, tous, ou les départs (né ici, mort ailleurs : compté au lieu de naissance) */
    function pick(pts, what) {
        if (isM(what)) return pts.filter(p => p.r.ms === what);
        if (what === 'all') return pts.filter(p => !p.r.ms);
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
        const z = hit || best, out = z ? {id: z.id, name: z.name, outre: !!z.outre, strict: !!hit} : null; // strict : dans le tracé (pas seulement dans son cadre)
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
        // 🎞 o.__mix (0 → 1, Studio d'animation) : une seule carte, la période d'après apparaît en fondu par-dessus celle d'avant
        const mix = o.__mix !== undefined && o.__mix !== null && o.__mix !== '' && Number.isFinite(Number(o.__mix)) ? clamp(Number(o.__mix), 0, 1) : null;
        const side = W >= 520 && mix === null, gap = fs * 1.2, pw = side ? (W - gap) / 2 : W, ph = Math.round(clamp(pw * .92, 140, 1400));
        const framePts = (L[0].length + L[1].length ? [...L[0], ...L[1]] : E.pts).map(p => [p.lon, p.lat]);
        const maxN = Math.max(1, ...G.flat().map(x => x.n)), rMax = clamp(pw / 22, 5, 26) * clamp(num(o.dotSize) || 1, .3, 3);
        // départements : les mêmes classes pour les deux périodes
        const Z = L.map(l => countBy(l, depOf)), th = breaks([...Z[0].values(), ...Z[1].values()]), cols = rampOf(th.length + 1);
        const fillOf = j => z => { const n = Z[j].get(z.id) || 0; return {fill: n ? cols[classOf(n, th)] : color(o.zoneColor, ZERO), title: `${z.name} (${z.id}) : ${n}`}; };
        let svg = `<g data-c2-total="${all.length}"></g>`, y = 0, H = 0;
        const labs = [P1, P2b].map(([a, b], j) => a === null ? '' : `${j ? i18n('Après') : i18n('Avant')} · ${span(a, b)} · ${nInt(L[j].length)}`);
        for (let j = 0; j < 2; j++) {
            const x = side ? j * (pw + gap) : 0, yy = side || mix !== null ? 0 : j * (ph + fs * 2.2 + gap);
            const op = mix === null ? '' : ` opacity="${r2(j ? mix : 1 - mix)}"`, opP = mix === null || !j ? '' : ` opacity="${r2(mix)}"`;
            const R = panel(spec, pw, ph, fs, framePts, deps ? {fillOf: fillOf(j)} : {inside: F => dots(F, G[j], maxN, rMax, DOT[j], fs, o.placeLabels === 'none' ? 0 : o.placeLabels === 'all' ? 80 : 5)}); if (R.wait) return R.wait;
            svg += `<g${op}>` + T(x + pw / 2, yy + fs * .8, labs[j] || i18n('Aucune date'), {size: fs * 1.05, weight: 800, anchor: 'middle', fill: deps ? '#1d1d1f' : DOT[j]}) + '</g>';
            svg += `<g class="cq3-panel" data-cq3-panel="${j}" data-cq3-proj="${esc(R.proj)}" data-cq3-n="${L[j].length}"${opP} transform="translate(${r1(x)} ${r1(yy + fs * 1.8)})">${R.svg}</g>`;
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
        const by = opt(spec.o || {}, 'by', ''), g = new Map(), step = {half: 50, quarter: 25, decade: 10}[by] || 100; // un siècle, un demi-siècle, 25 ans, une décennie
        pts.forEach(p => { const k = by === 'gen' ? (p.gen > 0 ? p.gen : null) : p.y === null ? null : Math.floor(p.y / step) * step; if (k === null) return; if (!g.has(k)) g.set(k, []); g.get(k).push(p); });
        const keys = [...g.keys()].sort((a, b) => (by === 'gen' ? b - a : a - b)).slice(0, 16);
        return keys.map(k => ({k, pts: g.get(k), label: by === 'gen' ? i18n('Gén. {g}', {g: String(k)}) : step === 100 ? siecle(k) : `${k}–${k + step - 1}`}));
    }
    /** ＋ plusieurs données (« Partir des données » → ＋ Ajouter une donnée ; heritage-diagram-options.js, MAP_ALL) : spec.series et r.ser posés
     * par la lecture de la base (o.__multi) → une petite carte par donnée ; o.mScale : la même échelle (ou les mêmes classes) pour toutes, ou une par carte */
    const multiOf = spec => (Number(spec.o?.__multi) > 1 && Array.isArray(spec.series) && spec.series.length > 1 ? spec.series.slice(0, 12) : null);
    function smallmaps(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const deps = opt(o, 'draw', '') === 'deps'; if (deps) { const w0 = GC.needBases(spec, W, [DEP_BASE]); if (w0) return w0; }
        const SER = multiOf(spec), own = SER && o.mScale === 'each', SC = ['#b5461b', '#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#b07aa1', '#76b7b2', '#edc948', '#9c755f'];
        const E = events(spec, B0.list), what = opt(o, 'what', 'births'), all = SER ? E.pts.filter(p => Number(p.r.ser) >= 0 && p.r.ms) : pick(E.pts, what);
        const list = SER ? SER.map((x, j) => ({k: 'ser' + j, j, pts: all.filter(p => (Number(p.r.ser) || 0) === j), label: str(x?.name, 60) || String.fromCharCode(65 + j), col: color(x?.color, j ? SC[j % SC.length] : color(o.dotColor, '#b5461b'))})) : groupsOf(spec, all);
        const n = list.length, cols = clamp(Math.round(optN(o, 'cols', 0, 0, 6)) || (W < 520 ? 2 : W < 900 ? 3 : 4), 1, 6), gap = fs * .8, pw = (W - gap * (cols - 1)) / cols, ph = Math.round(pw * .92), fsm = clamp(fs * Math.sqrt(pw / 300), 7, fs);
        const framePts = (all.length ? all : E.pts).map(p => [p.lon, p.lat]);
        const G = list.map(x => byPlace(x.pts)), maxN = Math.max(1, ...G.flat().map(x => x.n)), rMax = clamp(pw / 16, 3, 22) * clamp(num(o.dotSize) || 1, .3, 3);
        const Z = list.map(x => countBy(x.pts, depOf)), th = breaks(Z.flatMap(m => [...m.values()])), colsR = rampOf(th.length + 1), dotCol = color(o.dotColor, '#b5461b');
        const thOf = j => (own ? breaks([...Z[j].values()]) : th), colsOf = j => (own ? rampOf(thOf(j).length + 1) : colsR), maxOf = j => (own ? Math.max(1, ...G[j].map(x => x.n)) : maxN); // ＋ une échelle par carte
        let svg = `<g data-c2-total="${all.length}"></g>`, H = 0;
        for (let j = 0; j < n; j++) {
            const c = j % cols, rIdx = Math.floor(j / cols), x = c * (pw + gap), y = rIdx * (ph + fsm * 1.8 + gap);
            const R = SER ? panel(spec, pw, ph, fsm, framePts, deps ? {fillOf: z => { const v = Z[j].get(z.id) || 0; return {fill: v ? colsOf(j)[classOf(v, thOf(j))] : color(o.zoneColor, ZERO), title: `${list[j].label} · ${z.name} (${z.id}) : ${v}`}; }} : {inside: F => dots(F, G[j], maxOf(j), rMax, list[j].col, fsm, 0)})
                : panel(spec, pw, ph, fsm, framePts, deps ? {fillOf: z => { const v = Z[j].get(z.id) || 0; return {fill: v ? colsR[classOf(v, th)] : color(o.zoneColor, ZERO), title: `${z.name} (${z.id}) : ${v}`}; }} : {inside: F => dots(F, G[j], maxN, rMax, dotCol, fsm, 0)});
            if (R.wait) return R.wait;
            svg += T(x + pw / 2, y + fsm * .7, `${list[j].label} · ${nInt(list[j].pts.length)}${own ? ` (${i18n('max. {n}', {n: nInt(deps ? Math.max(0, ...Z[j].values()) : maxOf(j))})})` : ''}`, {size: fsm * 1.05, weight: 800, anchor: 'middle', ...(SER && !deps ? {fill: list[j].col} : {})});
            svg += `<g class="cq3-panel" data-cq3-panel="${j}" data-cq3-key="${esc(list[j].k)}" data-cq3-proj="${esc(R.proj)}" data-cq3-n="${list[j].pts.length}" transform="translate(${r1(x)} ${r1(y + fsm * 1.6)})">${R.svg}</g>`;
            H = Math.max(H, y + fsm * 1.6 + R.F.h);
        }
        let y = H + fs * .6;
        if (!deps && all.length && !own) { const k = sizeKey(0, y, maxN, rMax, fs, SER ? '#888' : dotCol); svg += k.svg; y += k.h + fs * .4; }
        svg += srcLine(spec, y, fs, ownSrc(spec, all.length)); y += spec.o?.source ? 0 : fs * 1.5;
        if (E.unknown.length && o.showMissing !== false) { svg += missing(E.unknown, y, fs, spec); y += fs * 1.5; }
        if (SER) { const legend = deps ? (own ? [{label: i18n('Classes propres à chaque carte (de pâle à foncé)'), color: RAMP[3]}] : [{label: '0', color: color(o.zoneColor, ZERO)}, ...classLegend(th, colsR, true, Math.max(0, ...Z.flatMap(m => [...m.values()])))])
            : list.map(x => ({label: x.label, color: x.col}));
            if (!all.length) { svg += emptyMsg(W, 150, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).'); y = Math.max(y, 300); }
            return {h: y, svg, legend, desc: i18n('Petites cartes, une par donnée : {list}.', {list: list.map(x => `${x.label} ${nInt(x.pts.length)}`).join(' ; ')})}; }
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
        const u = unitOf(what), G = u === 'count' ? byPlace(all) : (() => { const g = new Map(); all.forEach(p => { const k = `${r2(p.lon)}|${r2(p.lat)}`; if (!g.has(k)) g.set(k, {p, list: []}); g.get(k).list.push(p); }); return [...g.values()].map(x => ({p: x.p, n: DGO().aggBy(x.list, () => 1, u).get(1) || 0})).filter(x => x.n > 0); })();
        const maxN = Math.max(u === 'count' ? 1 : 1e-9, ...G.map(x => x.n)), Hmax = clamp(W * .2, 40, 420) * clamp(num(o.spikeH) || 1, .3, 3), half = clamp(W / 150, 2.2, 8) * clamp(num(o.spikeW) || 1, .3, 3);
        const col = color(o.spikeColor, '#b42318');
        // du fond (en haut de la carte) vers l'avant (en bas) : un pic devant ne cache jamais le pied d'un pic derrière
        const S = G.map(x => { const [cx, cy] = F.pr.p(x.p.lon, x.p.lat); return {...x, cx, cy, h: Hmax * x.n / maxN}; }).filter(s => Number.isFinite(s.cx)).sort((p, q) => p.cy - q.cy || p.cx - q.cx);
        const top = Math.max(0, ...S.map(s => s.h - s.cy)) + (S.length ? fs * .6 : 0);
        let spikes = '';
        S.forEach((s, i) => { const lab = `${s.p.place} : ${fmtV(s.n, u)}`;
            spikes += `<path class="cq3-spike" data-n="${s.n}" data-h="${r2(s.h)}" data-y="${r1(s.cy)}" data-i="${i}" d="M${r1(s.cx - half)},${r1(s.cy)}L${r1(s.cx)},${r1(s.cy - s.h)}L${r1(s.cx + half)},${r1(s.cy)}Z" fill="${col}" fill-opacity=".5" stroke="${col}" stroke-width="1" stroke-linejoin="round">${tip(lab)}</path>`; });
        const names = o.placeLabels === 'none' ? [] : [...S].sort((p, q) => q.n - p.n).slice(0, o.placeLabels === 'all' ? 80 : 6);
        names.forEach(s => { spikes += T(s.cx, s.cy - s.h - fs * .55, `${s.p.place} ${fmtV(s.n, u)}`, {size: clamp(fs * .72, 7, 14), weight: 600, anchor: 'middle', fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'}); });
        let svg = `<g data-c2-total="${all.length}"></g><g transform="translate(0 ${r1(top)})">` + F.open + F.close + `<g class="cq3-spikes">${spikes}</g></g>`;
        let y = F.h + top + fs * .6;
        if (all.length) { // la clé : un pic pour le plus grand nombre, un pour la moitié
            // la même échelle que sur la carte : un nombre rond dont le pic tient sur quatre lignes de texte
            const v1 = u === 'count' ? Math.max(1, nice(maxN * Math.min(1, fs * 4 / Hmax))) : maxN, vals = u === 'count' ? [...new Set([v1, Math.max(1, Math.round(v1 / 2))])] : [maxN, maxN / 2]; let x = half;
            const kh = Hmax * v1 / maxN, base = y + kh;
            vals.forEach(v => { const h = Hmax * v / maxN; svg += `<path d="M${r1(x - half)},${r1(base)}L${r1(x)},${r1(base - h)}L${r1(x + half)},${r1(base)}Z" fill="${col}" fill-opacity=".5" stroke="${col}"/>` + T(x + half + 4, base - h / 2, fmtV(v, u), {size: fs * .75, fill: '#555'}); x += half * 2 + fs * 3.2; });
            svg += T(x, base - kh / 2, u === 'count' ? i18n('La hauteur suit le nombre ({what}).', {what: whatWord(what).toLowerCase()}) : i18n('La hauteur suit la valeur ({what}).', {what: whatWord(what).toLowerCase()}), {size: fs * .75, fill: '#555'}); y = base + fs * .5;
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
        const cnt = (w) => (unitOf(w) === 'count' ? countBy(pick(E.pts, w), keyOf) : DGO().aggBy(pick(E.pts, w), keyOf, unitOf(w)));
        const A0 = cnt(wa), B1 = cnt(wb), zones = [...new Set([...A0.keys(), ...B1.keys()])];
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
        const cut = t => (Number.isFinite(t) ? (unitOf(wa) === 'count' && unitOf(wb) === 'count' ? nInt(t) : nRate(t)) : '0'), classes = (w, t) => i18n('{w} : jusqu’à {a} · jusqu’à {b} · plus de {b}', {w, a: cut(t[0]), b: cut(t[1])});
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

    /* ═════════ 🔲 Carte en grille : grilles toutes faites, carrés ou alvéoles, « Ma propre grille » ═════════
     * Une grille = des cases [colonne, ligne] par code de zone. Les grilles « calculées » l'ont été une fois (scripts : rien en ligne),
     * d'après le centre de chaque zone sur son fond de carte : chaque zone prend la case libre la plus proche de sa place (affectation
     * au plus court, sans deux zones dans la même case). Alvéoles (hexagones pointe en haut) : une rangée sur deux décalée d'une
     * demi-alvéole ; les grilles sans alvéoles faites exprès reprennent les cases de la grille de carrés (une note le dit).
     * Une ville, une zone : rattachée par son lieu (polygone du fond de carte, ou numéro du département donné par la base). */
    // 96 départements de France métropolitaine (calculé, la Corse en bas à droite)
    const GRID_DEP = {'62': [5, 0], '80': [6, 0], '59': [7, 0], '14': [3, 1], '76': [4, 1], '60': [5, 1], '95': [6, 1], '02': [7, 1], '08': [8, 1], '50': [2, 2], '61': [3, 2], '27': [4, 2], '78': [5, 2], '75': [6, 2], '93': [7, 2], '51': [8, 2], '55': [9, 2], '57': [10, 2],
        '29': [0, 3], '22': [1, 3], '35': [2, 3], '53': [3, 3], '28': [4, 3], '92': [5, 3], '94': [6, 3], '77': [7, 3], '10': [8, 3], '54': [9, 3], '88': [10, 3], '67': [11, 3],
        '56': [1, 4], '44': [2, 4], '49': [3, 4], '72': [4, 4], '91': [5, 4], '45': [6, 4], '89': [7, 4], '52': [8, 4], '70': [9, 4], '90': [10, 4], '68': [11, 4],
        '85': [2, 5], '79': [3, 5], '37': [4, 5], '41': [5, 5], '18': [6, 5], '58': [7, 5], '21': [8, 5], '39': [9, 5], '25': [10, 5],
        '17': [3, 6], '86': [4, 6], '36': [5, 6], '23': [6, 6], '03': [7, 6], '71': [8, 6], '01': [9, 6], '74': [10, 6],
        '16': [3, 7], '87': [4, 7], '19': [5, 7], '63': [6, 7], '42': [7, 7], '69': [8, 7], '38': [9, 7], '73': [10, 7],
        '33': [3, 8], '24': [4, 8], '46': [5, 8], '15': [6, 8], '43': [7, 8], '07': [8, 8], '26': [9, 8], '05': [10, 8],
        '40': [3, 9], '47': [4, 9], '82': [5, 9], '12': [6, 9], '48': [7, 9], '30': [8, 9], '84': [9, 9], '04': [10, 9], '06': [11, 9],
        '64': [3, 10], '32': [4, 10], '31': [5, 10], '81': [6, 10], '34': [7, 10], '13': [8, 10], '83': [9, 10], '65': [4, 11], '09': [5, 11], '11': [6, 11], '66': [7, 11], '2B': [11, 11], '2A': [11, 12]};
    // pays d'Europe (codes ISO du fond monde-50m)
    const GRID_EU = {IS: [0, 0], NO: [3, 0], SE: [4, 0], FI: [5, 0], IE: [0, 1], GB: [1, 1], DK: [3, 1], EE: [5, 1], RU: [6, 1], NL: [2, 2], DE: [3, 2], PL: [4, 2], LV: [5, 2],
        BE: [2, 3], CZ: [3, 3], SK: [4, 3], LT: [5, 3], BY: [6, 3], FR: [1, 4], LU: [2, 4], AT: [3, 4], HU: [4, 4], RO: [5, 4], UA: [6, 4], PT: [0, 5], ES: [1, 5], CH: [2, 5], SI: [3, 5], HR: [4, 5], RS: [5, 5], MD: [6, 5],
        IT: [2, 6], BA: [3, 6], ME: [4, 6], XK: [5, 6], BG: [6, 6], TR: [7, 6], MT: [2, 7], AL: [4, 7], MK: [5, 7], GR: [6, 7], CY: [7, 7]};
    // les 50 États et Washington DC : la grille en carrés bien connue (Alaska en haut à gauche, Hawaï en bas à gauche)
    const US_SQ = {AK: [0, 0], ME: [11, 0], VT: [10, 1], NH: [11, 1], WA: [1, 2], ID: [2, 2], MT: [3, 2], ND: [4, 2], MN: [5, 2], IL: [6, 2], WI: [7, 2], MI: [8, 2], NY: [9, 2], RI: [10, 2], MA: [11, 2],
        OR: [1, 3], NV: [2, 3], WY: [3, 3], SD: [4, 3], IA: [5, 3], IN: [6, 3], OH: [7, 3], PA: [8, 3], NJ: [9, 3], CT: [10, 3], CA: [1, 4], UT: [2, 4], CO: [3, 4], NE: [4, 4], MO: [5, 4], KY: [6, 4], WV: [7, 4], VA: [8, 4], MD: [9, 4], DE: [10, 4],
        AZ: [2, 5], NM: [3, 5], KS: [4, 5], AR: [5, 5], TN: [6, 5], NC: [7, 5], SC: [8, 5], DC: [9, 5], OK: [4, 6], LA: [5, 6], MS: [6, 6], AL: [7, 6], GA: [8, 6], HI: [0, 7], TX: [4, 7], FL: [9, 7]};
    const CA_SQ = {YT: [0, 0], NT: [1, 0], NU: [2, 0], BC: [0, 1], AB: [1, 1], SK: [2, 1], MB: [3, 1], ON: [4, 1], QC: [5, 1], NL: [6, 1], NB: [5, 2], PE: [6, 2], NS: [7, 2]};
    const DE_SQ = {SH: [1, 0], HH: [2, 0], MV: [3, 0], HB: [0, 1], NI: [1, 1], ST: [2, 1], BE: [3, 1], BB: [4, 1], NW: [0, 2], HE: [1, 2], TH: [2, 2], SN: [3, 2], RP: [0, 3], BW: [1, 3], BY: [2, 3], SL: [0, 4]};
    const UK_SQ = {SCT: [1, 0], NIR: [0, 1], ENG: [1, 1], WLS: [0, 2]};
    // calculées une fois d'après le centre de chaque zone (régions : l'outre-mer sur une rangée à part ; Espagne : Canaries, Ceuta et Melilla en bas) ;
    // alvéoles du monde, des départements et de l'Europe : calculées de même sur un réseau d'alvéoles
    const REG_SQ = {IDF: [2, 1], CVL: [1, 2], BFC: [2, 2], NOR: [1, 0], HDF: [2, 0], GES: [3, 1], PDL: [1, 1], BRE: [0, 1], NAQ: [1, 3], OCC: [2, 3], ARA: [3, 2], PAC: [3, 3], COR: [4, 4], GUA: [0, 6], MTQ: [1, 6], GUF: [2, 6], REU: [3, 6], MAY: [4, 6]};
    const IT_SQ = {VDA: [0, 0], PIE: [0, 1], LOM: [2, 1], TAA: [3, 0], LIG: [0, 2], EMR: [2, 2], MAR: [4, 2], VEN: [3, 1], FVG: [4, 0], ABR: [4, 3], MOL: [5, 4], PUG: [6, 4], BAS: [6, 5], CAL: [6, 6], CAM: [5, 5], LAZ: [4, 4], TOS: [3, 2], SIC: [5, 7], SAR: [1, 5], UMB: [3, 3]};
    const ES_SQ = {NC: [4, 0], PV: [3, 0], AR: [4, 1], CT: [5, 1], EX: [1, 3], AN: [2, 4], GA: [0, 0], CL: [2, 1], VC: [4, 3], MC: [4, 4], AS: [1, 0], CB: [2, 0], IB: [6, 3], RI: [3, 1], CM: [3, 3], MD: [2, 2], CN: [0, 5], CE: [2, 5], ML: [3, 5]};
    const CH_SQ = {TI: [6, 4], GR: [8, 3], GL: [7, 3], SG: [7, 2], AI: [8, 1], AR: [7, 1], VS: [4, 5], UR: [6, 3], BE: [3, 3], OW: [4, 3], NW: [5, 3], LU: [4, 2], SZ: [6, 2], ZG: [5, 2], SO: [3, 2], AG: [5, 1], ZH: [6, 1], BL: [4, 1], BS: [3, 1], SH: [5, 0], TG: [6, 0], GE: [0, 5], VD: [1, 4], FR: [2, 3], NE: [2, 2], JU: [2, 1]};
    const BE_SQ = {LUX: [3, 3], NAM: [3, 2], LIE: [4, 2], BW: [2, 2], BRU: [2, 1], VBR: [3, 1], LIM: [3, 0], OVL: [1, 1], ANT: [2, 0], HAI: [1, 2], WVL: [0, 0]};
    const WORLD_SQ = {ZW: [13, 14], ZM: [11, 13], YE: [14, 9], VN: [19, 8], VE: [4, 10], VA: [9, 6], VU: [23, 13], UZ: [16, 4], UY: [5, 15], FM: [23, 10], MH: [24, 10], US: [5, 5], GB: [8, 2], AE: [15, 9], UA: [14, 3], UG: [13, 11], TM: [16, 5], TR: [14, 4], TN: [10, 7], TT: [5, 10], TO: [0, 14], TG: [9, 10], TL: [20, 12], TH: [18, 9], TZ: [13, 12], TJ: [17, 5], TW: [20, 7], SY: [14, 5], CH: [8, 4], SE: [11, 0], SZ: [13, 15], SR: [6, 10], SS: [13, 10], SD: [12, 9], LK: [17, 10], ES: [8, 6], KR: [20, 6], ZA: [11, 15], SO: [14, 11], SB: [23, 12], SK: [12, 2], SI: [10, 4], SG: [18, 10], SL: [7, 11], SC: [15, 11], RS: [12, 4], SN: [8, 8], SA: [14, 8], ST: [9, 12], SM: [10, 5], WS: [0, 12], VC: [5, 9], LC: [6, 8], KN: [4, 8], RW: [12, 11], RU: [15, 2], RO: [13, 4], QA: [15, 8], PT: [7, 5], PL: [11, 1], PH: [20, 8], PE: [4, 12], PY: [5, 14], PG: [22, 11], PA: [3, 10], PW: [21, 10], PK: [17, 6], OM: [16, 9], NO: [10, 0], KP: [20, 5], NG: [10, 10], NE: [10, 8], NI: [3, 9], NZ: [24, 16], NL: [9, 1], NP: [17, 7], NR: [23, 11], NA: [11, 14], MZ: [13, 13], MA: [7, 6], EH: [7, 7], ME: [11, 5], MN: [18, 4], MD: [13, 3], MC: [9, 5], MX: [1, 7], MU: [15, 14], MR: [8, 7], MT: [11, 7], ML: [9, 8], MV: [16, 10], MY: [19, 10], MW: [12, 13], MG: [14, 14], MK: [11, 6], LU: [8, 3], LT: [13, 2], LI: [9, 3], LY: [11, 8], LR: [8, 11], LS: [12, 15], LB: [14, 6], LV: [13, 1], LA: [18, 8], KG: [17, 4], KW: [14, 7], XK: [12, 5], KI: [24, 11], KE: [14, 12], KZ: [16, 3], JO: [13, 8], JP: [21, 6], JM: [3, 8], IT: [9, 4], IL: [12, 7], PS: [13, 7], IE: [7, 3], IQ: [15, 6], IR: [16, 7], ID: [19, 11], IN: [16, 8], IS: [8, 1], HU: [12, 3], HN: [2, 9], HT: [3, 7], GY: [5, 11], GW: [7, 10], GN: [8, 9], GT: [1, 8], GD: [4, 9], GR: [12, 6], GH: [9, 11], DE: [10, 2], GE: [15, 3], GM: [7, 9], GA: [10, 12], FR: [7, 4], FI: [12, 0], FJ: [0, 13], ET: [14, 10], EE: [12, 1], ER: [13, 9], GQ: [10, 11], SV: [1, 9], EG: [12, 8], EC: [3, 11], DO: [4, 7], DM: [5, 8], DJ: [15, 10], GL: [6, 0], DK: [10, 1], CZ: [11, 2], CY: [13, 6], CU: [2, 7], HR: [11, 3], CI: [8, 10], CR: [2, 10], CD: [11, 12], CG: [11, 11], KM: [14, 13], CO: [4, 11], CN: [19, 6], CL: [4, 14], TD: [11, 9], CF: [12, 10], CV: [7, 8], CA: [5, 3], CM: [11, 10], KH: [19, 9], MM: [18, 7], BI: [12, 12], BF: [9, 9], BG: [13, 5], BN: [20, 10], BR: [5, 12], BW: [12, 14], BA: [11, 4], BO: [4, 13], BT: [18, 6], BJ: [10, 9], BZ: [2, 8], BE: [9, 2], BY: [14, 2], BB: [6, 9], BD: [17, 8], BH: [15, 7], BS: [3, 6], AZ: [15, 5], AT: [10, 3], AU: [21, 14], AM: [15, 4], AR: [4, 15], AG: [5, 7], AO: [10, 13], AD: [8, 5], DZ: [9, 7], AL: [10, 6], AF: [16, 6]};
    const WORLD_HEX = {ZW: [17, 14], ZM: [16, 13], YE: [19, 9], VN: [23, 7], VE: [9, 10], VA: [14, 6], VU: [28, 13], UZ: [21, 4], UY: [10, 16], FM: [28, 10], MH: [28, 9], US: [6, 5], GB: [13, 2], AE: [21, 8], UA: [19, 2], UG: [17, 11], TM: [20, 5], TR: [18, 5], TN: [14, 7], TT: [10, 10], TO: [0, 14], TG: [14, 10], TL: [25, 12], TH: [22, 9], TZ: [19, 12], TJ: [21, 5], TW: [24, 7], SY: [19, 5], CH: [14, 4], SE: [16, 0], SZ: [17, 15], SR: [10, 11], SS: [18, 10], SD: [17, 9], LK: [21, 9], ES: [13, 6], KR: [25, 6], ZA: [16, 15], SO: [19, 11], SB: [28, 12], SK: [17, 2], SI: [15, 4], SG: [23, 10], SL: [13, 10], SC: [20, 12], RS: [17, 4], SN: [12, 8], SA: [19, 8], ST: [14, 12], SM: [15, 6], WS: [0, 12], VC: [9, 9], LC: [11, 8], KN: [9, 7], RW: [17, 12], RU: [20, 2], RO: [17, 3], QA: [20, 8], PT: [12, 4], PL: [16, 1], PH: [25, 8], PE: [8, 13], PY: [10, 14], PG: [26, 11], PA: [8, 10], PW: [26, 10], PK: [21, 7], OM: [20, 9], NO: [15, 0], KP: [25, 5], NG: [15, 9], NE: [15, 8], NI: [7, 9], NZ: [28, 17], NL: [13, 1], NP: [22, 6], NR: [28, 11], NA: [15, 14], MZ: [18, 14], MA: [12, 6], EH: [12, 7], ME: [15, 5], MN: [23, 4], MD: [18, 3], MC: [13, 5], MX: [5, 7], MU: [19, 13], MR: [13, 8], MT: [15, 7], ML: [14, 8], MV: [21, 10], MY: [23, 11], MW: [17, 13], MG: [19, 14], MK: [17, 5], LU: [13, 3], LT: [17, 1], LI: [14, 3], LY: [16, 8], LR: [12, 11], LS: [17, 16], LB: [18, 6], LV: [18, 1], LA: [24, 8], KG: [22, 4], KW: [19, 7], XK: [16, 5], KI: [29, 10], KE: [18, 11], KZ: [20, 3], JO: [18, 7], JP: [26, 6], JM: [8, 8], IT: [14, 5], IL: [18, 8], PS: [17, 7], IE: [12, 3], IQ: [19, 6], IR: [20, 6], ID: [24, 11], IN: [22, 8], IS: [12, 1], HU: [16, 3], HN: [7, 8], HT: [8, 7], GY: [9, 11], GW: [12, 10], GN: [13, 9], GT: [6, 8], GD: [8, 9], GR: [17, 6], GH: [14, 11], DE: [15, 1], GE: [19, 3], GM: [12, 9], GA: [15, 12], FR: [13, 4], FI: [17, 0], FJ: [0, 13], ET: [19, 10], EE: [18, 0], ER: [18, 9], GQ: [15, 11], SV: [6, 9], EG: [17, 8], EC: [7, 11], DO: [9, 8], DM: [10, 8], DJ: [20, 10], GL: [11, 0], DK: [14, 1], CZ: [15, 2], CY: [16, 7], CU: [7, 7], HR: [15, 3], CI: [13, 11], CR: [7, 10], CD: [16, 11], CG: [16, 12], KM: [18, 13], CO: [8, 11], CN: [24, 6], CL: [9, 14], TD: [16, 9], CF: [17, 10], CV: [11, 9], CA: [6, 3], CM: [16, 10], KH: [23, 9], MM: [23, 8], BI: [18, 12], BF: [14, 9], BG: [18, 4], BN: [24, 10], BR: [10, 13], BW: [16, 14], BA: [16, 4], BO: [9, 13], BT: [23, 6], BJ: [15, 10], BZ: [6, 7], BE: [14, 2], BY: [18, 2], BB: [10, 9], BD: [22, 7], BH: [20, 7], BS: [8, 6], AZ: [20, 4], AT: [16, 2], AU: [26, 14], AM: [19, 4], AR: [9, 15], AG: [10, 7], AO: [15, 13], AD: [12, 5], DZ: [13, 7], AL: [16, 6], AF: [21, 6]};
    // les 50 États en alvéoles : la grille en carrés bien connue, une rangée sur deux décalée (faite à la main, sans trou)
    const US_HEX = {AK: [0, 0], ME: [11, 0], VT: [9, 1], NH: [10, 1], WA: [1, 2], ID: [2, 2], MT: [3, 2], ND: [4, 2], MN: [5, 2], IL: [6, 2], WI: [7, 2], MI: [8, 2], NY: [9, 2], RI: [10, 2], MA: [11, 2],
        OR: [1, 3], NV: [2, 3], WY: [3, 3], SD: [4, 3], IA: [5, 3], IN: [6, 3], OH: [7, 3], PA: [8, 3], NJ: [9, 3], CT: [10, 3], CA: [1, 4], UT: [2, 4], CO: [3, 4], NE: [4, 4], MO: [5, 4], KY: [6, 4], WV: [7, 4], VA: [8, 4], MD: [9, 4], DE: [10, 4],
        AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], DC: [8, 5], OK: [4, 6], LA: [5, 6], MS: [6, 6], AL: [7, 6], GA: [8, 6], HI: [0, 7], TX: [3, 7], FL: [8, 7]};
    const DEP_HEX = {'10': [7, 3], '11': [5, 11], '12': [5, 9], '13': [8, 11], '14': [3, 2], '15': [6, 8], '16': [3, 7], '17': [2, 7], '18': [6, 6], '19': [5, 8], '21': [7, 5], '22': [0, 3], '23': [5, 7], '24': [4, 8], '25': [9, 5], '26': [8, 9], '27': [4, 2], '28': [5, 4], '29': [0, 4], '30': [7, 10], '31': [4, 11], '32': [4, 10], '33': [3, 8], '34': [6, 11], '35': [2, 4], '36': [5, 6], '37': [3, 5], '38': [9, 8], '39': [9, 6], '40': [3, 10], '41': [4, 5], '42': [7, 7], '43': [7, 8], '44': [1, 5], '45': [5, 5], '46': [4, 9], '47': [3, 9], '48': [6, 9], '49': [2, 5], '50': [2, 2], '51': [8, 2], '52': [8, 4], '53': [3, 4], '54': [9, 3], '55': [8, 3], '56': [1, 4], '57': [9, 2], '58': [6, 5], '59': [7, 0], '60': [5, 1], '61': [3, 3], '62': [5, 0], '63': [6, 7], '64': [2, 11], '65': [3, 11], '66': [6, 12], '67': [10, 3], '68': [11, 4], '69': [8, 8], '70': [9, 4], '71': [8, 6], '72': [4, 4], '73': [10, 8], '74': [9, 7], '75': [5, 2], '76': [4, 1], '77': [7, 2], '78': [4, 3], '79': [3, 6], '80': [6, 0], '81': [6, 10], '82': [5, 10], '83': [9, 11], '84': [8, 10], '85': [2, 6], '86': [4, 6], '87': [4, 7], '88': [10, 4], '89': [7, 4], '90': [10, 5], '91': [6, 4], '92': [5, 3], '93': [6, 2], '94': [6, 3], '95': [6, 1], '01': [8, 7], '02': [7, 1], '03': [7, 6], '04': [9, 10], '05': [9, 9], '06': [10, 10], '2A': [11, 13], '2B': [12, 12], '07': [7, 9], '08': [8, 1], '09': [5, 12]};
    const EU_HEX = {GB: [2, 2], UA: [6, 3], TR: [7, 6], CH: [2, 5], SE: [4, 0], ES: [2, 6], SK: [5, 3], SI: [3, 5], RS: [5, 5], RO: [6, 4], PT: [1, 6], PL: [5, 2], NO: [3, 0], NL: [3, 2], ME: [4, 6], MD: [7, 4], MT: [3, 7], MK: [6, 6], LU: [3, 4], LT: [4, 1], LV: [6, 1], XK: [5, 6], IT: [3, 6], IE: [1, 3], IS: [0, 0], HU: [5, 4], GR: [5, 7], DE: [4, 2], FR: [2, 4], FI: [5, 0], EE: [5, 1], DK: [3, 1], CZ: [3, 3], CY: [6, 7], HR: [4, 4], BG: [6, 5], BA: [4, 5], BE: [2, 3], BY: [6, 2], AT: [4, 3], AL: [4, 7], RU: [7, 2]};
    // les codes courts des zones dont le fond n'a pas de code à deux lettres
    const REG_IDS = {'11': 'IDF', '24': 'CVL', '27': 'BFC', '28': 'NOR', '32': 'HDF', '44': 'GES', '52': 'PDL', '53': 'BRE', '75': 'NAQ', '76': 'OCC', '84': 'ARA', '93': 'PAC', '94': 'COR', '01': 'GUA', '02': 'MTQ', '03': 'GUF', '04': 'REU', '06': 'MAY'};
    const IT_IDS = {'r-valle-d-aosta': 'VDA', 'r-piemonte': 'PIE', 'r-lombardia': 'LOM', 'r-trentino-alto-adige': 'TAA', 'r-liguria': 'LIG', 'r-emilia-romagna': 'EMR', 'r-marche': 'MAR', 'r-veneto': 'VEN', 'r-friuli-venezia-giulia': 'FVG', 'r-abruzzo': 'ABR',
        'r-molise': 'MOL', 'r-apulia': 'PUG', 'r-basilicata': 'BAS', 'r-calabria': 'CAL', 'r-campania': 'CAM', 'r-lazio': 'LAZ', 'r-toscana': 'TOS', 'r-sicily': 'SIC', 'r-sardegna': 'SAR', 'r-umbria': 'UMB'};
    const ES_IDS = {'r-ceuta': 'CE', 'r-melilla': 'ML', 'r-foral-de-navarra': 'NC', 'r-pais-vasco': 'PV', 'r-aragon': 'AR', 'r-cataluna': 'CT', 'r-extremadura': 'EX', 'r-andalucia': 'AN', 'r-galicia': 'GA', 'r-castilla-y-leon': 'CL',
        'r-valenciana': 'VC', 'r-murcia': 'MC', 'r-asturias': 'AS', 'r-cantabria': 'CB', 'r-canary-is': 'CN', 'r-islas-baleares': 'IB', 'r-la-rioja': 'RI', 'r-castilla-la-mancha': 'CM', 'r-madrid': 'MD'};
    const CH_IDS = {CH070: 'TI', CH056: 'GR', CH051: 'GL', CH055: 'SG', CH054: 'AI', CH053: 'AR', CH012: 'VS', CH062: 'UR', CH021: 'BE', CH064: 'OW', CH065: 'NW', CH061: 'LU', CH063: 'SZ', CH066: 'ZG', CH023: 'SO', CH033: 'AG', CH040: 'ZH',
        CH032: 'BL', CH031: 'BS', CH052: 'SH', CH057: 'TG', CH013: 'GE', CH011: 'VD', CH022: 'FR', CH024: 'NE', CH025: 'JU'};
    const BE_IDS = {BE34: 'LUX', BE35: 'NAM', BE33: 'LIE', BE31: 'BW', BE10: 'BRU', BE24: 'VBR', BE22: 'LIM', BE23: 'OVL', BE21: 'ANT', BE32: 'HAI', BE25: 'WVL'};
    // Royaume-Uni : les comtés (ISO 3166-2:GB) de l'Écosse, du pays de Galles et de l'Irlande du Nord ; les autres sont en Angleterre
    const UK_SCT = new Set('ABE ABD ANS AGB CLK DGY DND EAY EDU ELN ERW EDH ELS FAL FIF GLG HLD IVC MLN MRY NAY NLK ORK PKN RFW SCB ZET SAY SLK STG WDU WLN'.split(' '));
    const UK_WLS = new Set('BGW BGE CAY CRF CMN CGN CWY DEN FLN GWN AGY MTY MON NTL NWP PEM POW RCT SWA TOF VGL WRX'.split(' '));
    const UK_NIR = new Set('ANT ARD ARM BLA BLY BNB BFS CKF CSR CLR CKT CGV DRY DOW DGN FER LRN LMV LSB MFT MYL NYM NTA NDN OMH STB ABC AND ANN CCG DRS FMO LBC MEA MUL NMD'.split(' '));
    const strip = id => String(id).replace(/^[A-Z]{2}-/, '');
    const ukNation = id => { const c = strip(id); return UK_SCT.has(c) ? 'SCT' : UK_WLS.has(c) ? 'WLS' : UK_NIR.has(c) ? 'NIR' : 'ENG'; };
    const UK_NAMES = {ENG: 'Angleterre', SCT: 'Écosse', WLS: 'Pays de Galles', NIR: 'Irlande du Nord'};
    const L = (label, base, sq, more = {}) => ({label, base, sq, ...more});
    /** les grilles toutes faites : la valeur du réglage « Zones » → {nom, fond, carrés, alvéoles faites exprès, code d'une zone du fond} */
    const LAYOUTS = {
        '': L('Départements de France (96)', DEP_BASE, GRID_DEP, {hex: DEP_HEX, key: p => depOf(p), max: 56}),
        reg: L('Régions de France (13, et l’outre-mer à part)', 'fr-regions', REG_SQ, {ids: REG_IDS, max: 72}),
        pays: L('Pays d’Europe', PAYS_BASE, GRID_EU, {hex: EU_HEX, max: 72}),
        world: L('Pays du monde', PAYS_BASE, WORLD_SQ, {hex: WORLD_HEX, max: 40}),
        us: L('États des États-Unis (50 et Washington DC)', 'adm1-US', US_SQ, {hex: US_HEX, id: strip, max: 64}),
        ca: L('Provinces et territoires du Canada', 'adm1-CA', CA_SQ, {id: strip, max: 72}),
        de: L('Länder d’Allemagne', 'adm1-DE', DE_SQ, {id: strip, max: 72}),
        it: L('Régions d’Italie', 'reg-IT', IT_SQ, {ids: IT_IDS, max: 64}),
        es: L('Communautés autonomes d’Espagne', 'reg-ES', ES_SQ, {ids: ES_IDS, max: 64}),
        uk: L('Nations du Royaume-Uni', 'adm1-GB', UK_SQ, {id: ukNation, names: UK_NAMES, max: 90}),
        ch: L('Cantons suisses', 'ch-cantons', CH_SQ, {ids: CH_IDS, max: 60}),
        be: L('Provinces de Belgique', 'be-provinces', BE_SQ, {ids: BE_IDS, max: 72}),
    };
    const codeIn = (lay, id) => (lay.ids ? lay.ids[id] || null : lay.id ? lay.id(id) : id);

    /* ── 🌍 grilles calculées : n'importe quel pays (ses régions, États, provinces : pays/adm1-XX) et les continents ──
     * Les centres des zones sont projetés comme sur la carte (fitProj du pays), puis chaque zone reçoit une case : l'affectation qui
     * rend la somme des écarts² la plus petite (méthode hongroise : toujours le même résultat, jamais deux zones dans la même case).
     * Grille de ~1,8 case par zone, à l'allure du pays ; carrés et alvéoles (même méthode sur un réseau d'alvéoles). Gardé en mémoire. */
    function assign(cost) { // méthode hongroise, n lignes ≤ m colonnes → la colonne de chaque ligne
        const n = cost.length, m = cost[0].length, INF = 1e18, u = new Float64Array(n + 1), v = new Float64Array(m + 1), pp = new Int32Array(m + 1), way = new Int32Array(m + 1);
        for (let i = 1; i <= n; i++) {
            pp[0] = i; let j0 = 0; const minv = new Float64Array(m + 1).fill(INF), used = new Uint8Array(m + 1);
            do { used[j0] = 1; const i0 = pp[j0], row = cost[i0 - 1]; let d = INF, j1 = 0;
                for (let j = 1; j <= m; j++) if (!used[j]) { const cur = row[j - 1] - u[i0] - v[j]; if (cur < minv[j]) { minv[j] = cur; way[j] = j0; } if (minv[j] < d) { d = minv[j]; j1 = j; } }
                for (let j = 0; j <= m; j++) if (used[j]) { u[pp[j]] += d; v[j] -= d; } else minv[j] -= d; j0 = j1; } while (pp[j0] !== 0);
            do { const j1 = way[j0]; pp[j0] = pp[j1]; j0 = j1; } while (j0);
        }
        const out = new Int32Array(n); for (let j = 1; j <= m; j++) if (pp[j]) out[pp[j] - 1] = j - 1; return out;
    }
    /** des points [x, y] (écran) → une case [colonne, ligne] chacun ; hex : réseau d'alvéoles (rangées impaires décalées d'une demi-case) */
    function cellsFor(P, hex) {
        const n = P.length; if (!n) return [];
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; P.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
        const w = Math.max(1e-6, x1 - x0), h = Math.max(1e-6, y1 - y0), m = Math.max(n + 2, Math.ceil(n * 1.8)), ky = hex ? .866 : 1;
        let cols = clamp(Math.round(Math.sqrt(m * w / (h / ky))), 1, m), rows = Math.ceil(m / cols); if (n === 1) { cols = 1; rows = 1; }
        const sx = cols > 1 ? (cols - 1) / w : 0, sy = rows > 1 ? (rows - 1) * ky / h : 0, k = Math.min(sx || sy, sy || sx) || 1; // même échelle en x et en y
        const ox = ((cols - 1) - w * k) / 2, oy = ((rows - 1) * ky - h * k) / 2;
        const pts = P.map(([x, y]) => [ox + (x - x0) * k, oy + (y - y0) * k]), cells = [];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r, c + (hex && r % 2 ? .5 : 0), r * ky]);
        const a = assign(pts.map(([x, y]) => cells.map(([, , cx, cy]) => (cx - x) ** 2 + (cy - y) ** 2)));
        let out = Array.from(a, j => [cells[j][0], cells[j][1]]);
        // sans colonnes ni rangées vides au bord (alvéoles : un nombre pair de rangées, pour garder le décalage)
        const c0 = Math.min(...out.map(q => q[0])), r0 = Math.min(...out.map(q => q[1])), rr = hex ? r0 - (r0 % 2) : r0;
        if (hex) out = out.map(([c, r]) => [c - c0, r - rr]);
        else { const C = [...new Set(out.map(q => q[0]))].sort((x, y) => x - y), R2 = [...new Set(out.map(q => q[1]))].sort((x, y) => x - y); out = out.map(([c, r]) => [C.indexOf(c), R2.indexOf(r)]); }
        return out;
    }
    const AUTO = new Map();
    // les continents (fond monde-50m : sa propriété p), et le Moyen-Orient
    const MIDDLE_EAST = new Set(['TR', 'CY', 'SY', 'LB', 'IL', 'PS', 'JO', 'IQ', 'IR', 'KW', 'SA', 'BH', 'QA', 'AE', 'OM', 'YE', 'EG']);
    const CONTINENTS = {AF: ['Afrique', z => z.parent === 'AF'], AS: ['Asie', z => z.parent === 'AS'], AM: ['Amériques (Nord et Sud)', z => z.parent === 'NA' || z.parent === 'SA'], OC: ['Océanie', z => z.parent === 'OC'], ME: ['Moyen-Orient', z => MIDDLE_EAST.has(z.id)]};
    const WORLD_SKIP = new Set('MP VI GU AS PR GS IO SH PN AI FK KY BM VG TC MS JE GG IM NU CK AW CW PM WF MF BL PF NC TF AX FO MO HK HM NF AQ SX'.split(' '));
    /** le code court d'une zone d'un pays : son code ISO 3166-2 sans le pays (« BR-SP » → « SP ») ; un numéro seul → le code en lettres du fichier s'il y en a un */
    const admCode = z => { const c = strip(z.id); if (!/^\d+$/.test(c)) return c.slice(0, 6); const a = (z.alt || []).find(x => /^[A-Z]{2,3}$/.test(x)); return a || c; };
    /** une grille calculée : « cc:BR » (un pays) ou « ct:AF » (un continent) ; null si la valeur ne va pas ; {pending: fond} s'il n'est pas encore là */
    function autoLayout(v) {
        if (AUTO.has(v)) return AUTO.get(v);
        const m = String(v).match(/^(cc|ct):([A-Z]{2})$/); if (!m) return null;
        const cont = m[1] === 'ct' ? CONTINENTS[m[2]] : null; if (m[1] === 'ct' && !cont) return null;
        const base = cont ? PAYS_BASE : `adm1-${m[2]}`, b = GC.loaded(base); if (!b) return {pending: base};
        const seen = new Set(), zones = b.zones.filter(z => !z.old && (cont ? cont[1](z) && !/^x-/.test(z.id) && !WORLD_SKIP.has(z.id) : true) && !seen.has(z.id) && (seen.add(z.id), true));
        if (!zones.length) return null;
        const ids = {}, used = new Set(), names = {};
        zones.forEach(z => { let c = cont ? z.id : admCode(z); if (used.has(c)) { let i = 2; while (used.has(c + i)) i++; c = c + i; } used.add(c); ids[z.id] = c; names[c] = z.name; });
        // un pays à cheval sur les 180° (Russie, Fidji…) : les longitudes suivies d'un seul tenant, et une projection simple
        const lons = zones.map(z => z.label[0]), wrap = Math.max(...lons) - Math.min(...lons) > 180, L0 = zones.map(z => [wrap && z.label[0] < 0 ? z.label[0] + 360 : z.label[0], z.label[1]]);
        let view = [Infinity, Infinity, -Infinity, -Infinity]; L0.forEach(([lo, la]) => { view = [Math.min(view[0], lo), Math.min(view[1], la), Math.max(view[2], lo), Math.max(view[3], la)]; });
        const pad = Math.max(.5, (view[2] - view[0]) * .05, (view[3] - view[1]) * .05); view = [view[0] - pad, clamp(view[1] - pad, -85, 85), view[2] + pad, clamp(view[3] + pad, -85, 85)];
        const lat0 = (view[1] + view[3]) / 2, pr = !wrap && view[0] >= -180 && view[2] <= 180 ? GC.fitProj(GC.autoProj(view), view, 1000, 1000, true) : {p: (lo, la) => [lo * Math.cos(lat0 * Math.PI / 180), -la]};
        const P = L0.map(([lo, la]) => pr.p(lo, la)).map(([x, y]) => [Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : 0]);
        const toSq = cl => Object.fromEntries(zones.map((z, i) => [ids[z.id], cl[i]]));
        const label = cont ? cont[0] : (GC.paysList().find(x => x[0] === m[2])?.[1] || m[2]);
        let hexMemo = null;
        const lay = {label, base, sq: toSq(cellsFor(P, false)), ids, names, auto: true, at: toSq(P), // at : le centre projeté de chaque zone (essais) max: zones.length > 80 ? 40 : zones.length > 30 ? 52 : 64,
            get hex() { return hexMemo || (hexMemo = toSq(cellsFor(P, true))); }};
        AUTO.set(v, lay); if (AUTO.size > 40) AUTO.delete(AUTO.keys().next().value);
        return lay;
    }
    /** les pays qui ont un fond de régions (pays/index.json, 213), triés par leur nom en français */
    const countryChoices = () => { try { GC.paysIndex?.().catch(() => {}); } catch (_) {} return GC.paysList().map(([c, n]) => ['cc:' + c, n]).sort((a, b) => a[1].localeCompare(b[1], 'fr')); };
    const continentChoices = () => Object.entries(CONTINENTS).map(([k, [l]]) => ['ct:' + k, l]);

    /* ── « Ma propre grille » : gardée dans les réglages (genealogie-diagram-grilles, partagés avec les défauts du site) ── */
    const GKEY = 'genealogie-diagram-grilles';
    const PLM = 'fr-arrondissements-plm'; // 🗺 arrondissements municipaux (scripts/build-geo-arr-plm.js) : une case liée à « Paris 12e »
    const plmCity = p => /^(paris|lyon|marseille)$/.test(fold(String(p.place ?? '').split(',')[0]).trim()); // « Paris » tout court : dans aucun arrondissement
    const SOURCES = [[PAYS_BASE, 'Pays du monde'], [DEP_BASE, 'Départements de France'], ['fr-regions', 'Régions de France'], ['adm1-US', 'États des États-Unis (50 et Washington DC)'], ['adm1-CA', 'Provinces et territoires du Canada'],
        ['adm1-DE', 'Länder d’Allemagne'], ['reg-IT', 'Régions d’Italie'], ['reg-ES', 'Communautés autonomes d’Espagne'], ['ch-cantons', 'Cantons suisses'], ['be-provinces', 'Provinces de Belgique'], [PLM, 'Arrondissements de Paris, Lyon et Marseille'], ['place', 'Villes et lieux de ta base']];
    const BASE_SET = new Set(SOURCES.map(x => x[0]).filter(x => x !== 'place')), BASE_OK = {has: b => BASE_SET.has(b) || /^(adm1|reg)-[A-Z]{2}$/.test(String(b)) || /^w-[A-Z]{2}-communes$/.test(String(b))}; // 🏘 w-<pays>-communes : les communes d'un pays installées (heritage-communes-monde.js)
    /** les fonds proposés dans l'éditeur : ceux de toujours, plus les communes des pays installés (avant « Villes et lieux de ta base ») */
    const sourcesList = () => { const w = ext.communesMonde?.installedList?.() || []; return [...SOURCES.slice(0, -1), ...w.map(cc => [`w-${cc}-communes`, i18n('Communes : {p}', {p: ext.communesMonde.countryName(cc)})]), SOURCES[SOURCES.length - 1]]; };
    const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? clamp(n, lo, hi) : lo; };
    const newId = () => Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);
    /* La grille peut aussi garder : des groupes de cases ({id, nom, couleur} : « France », « Belgique »…), la façon de les séparer
     * dans le dessin (sep : rien, un trait, un fond ou un contour de couleur par groupe, un espace) et la taille de la planche
     * (cols, rows : les rangées et colonnes vides ajoutées dans l'éditeur). */
    const SEP_MODES = ['none', 'line', 'fill', 'outline', 'gap'];
    const GROUP_COLORS = ['#2563c9', '#d9480f', '#2b8a3e', '#862e9c', '#c2255c', '#0b7285', '#e67700', '#5c940d'];
    const hexColor = v => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : '');
    /** une grille lue (réglages, fichier importé) : tout est vérifié, borné ; ce qui ne va pas est laissé de côté */
    function cleanGrid(g) {
        if (!g || typeof g !== 'object') return null;
        const groups = [], gids = new Set();
        (Array.isArray(g.groups) ? g.groups : []).slice(0, 40).forEach(x => { if (!x || typeof x !== 'object') return; const id = String(x.id || ''); if (!/^[a-z0-9]{1,16}$/.test(id) || gids.has(id)) return;
            gids.add(id); groups.push({id, name: str(x.name, 40) || i18n('Groupe'), color: hexColor(x.color) || GROUP_COLORS[groups.length % GROUP_COLORS.length]}); });
        const seen = new Set(), cells = [];
        (Array.isArray(g.cells) ? g.cells : []).slice(0, 400).forEach(x => {
            if (!x || typeof x !== 'object') return; const c = int(x.c, 0, 80), r = int(x.r, 0, 80), k = c + ',' + r; if (seen.has(k)) return;
            const code = str(x.code, 12) || str(x.label, 12); if (!code) return;
            let ref = null; const f = x.ref || {};
            if (f.t === 'zone' && BASE_OK.has(f.base) && str(f.id, 40)) ref = {t: 'zone', base: f.base, id: str(f.id, 40)};
            else if (f.t === 'place') ref = {t: 'place', id: int(f.id, 0, 1e9), name: str(f.name, 100)};
            seen.add(k); const cell = {code, label: str(x.label, 60), c, r, ref}; if (gids.has(String(x.grp || ''))) cell.grp = String(x.grp); cells.push(cell);
        });
        const s0 = g.sep && typeof g.sep === 'object' ? g.sep : {}, out = {id: /^[a-z0-9]{1,16}$/.test(String(g.id || '')) ? String(g.id) : newId(), name: str(g.name, 80) || i18n('Ma grille'), shape: g.shape === 'hex' ? 'hex' : 'square', cells,
            groups, sep: {mode: SEP_MODES.includes(s0.mode) ? s0.mode : 'none', w: int(s0.w ?? 3, 1, 12), color: hexColor(s0.color) || '#1d1d1f'}};
        if (Number(g.cols) > 0) out.cols = int(g.cols, 1, 81); if (Number(g.rows) > 0) out.rows = int(g.rows, 1, 81);
        return out;
    }
    function readGrids() { try { const j = JSON.parse(localStorage.getItem(GKEY) || 'null'); return (Array.isArray(j?.grids) ? j.grids : []).map(cleanGrid).filter(Boolean).slice(0, 60); } catch (_) { return []; } }
    function writeGrids(list) { try { localStorage.setItem(GKEY, JSON.stringify({v: 1, grids: list.map(cleanGrid).filter(Boolean).slice(0, 60)})); return true; } catch (_) { return false; } }
    const gridOf = spec => { const v = String(spec.o?.grid || ''); if (!v.startsWith('my:')) return null; const id = v.slice(3); return readGrids().find(g => g.id === id) || (spec.grille?.id === id ? cleanGrid(spec.grille) : null); };
    /** une grille à moi → la même forme qu'une grille toute faite. Une case est reliée aux données par son lien (ref) :
     * un lieu de la base (son numéro, ou son nom), ou une zone d'un fond (département par le code de la base, outre-mer compris :
     * 971 à 976 ; sinon le tracé). Le plus précis d'abord : un point dans le tracé d'une zone passe avant un point seulement
     * dans son cadre, et les fonds du monde (un pays entier) après les autres. Les rangées et colonnes vides du bord sont ôtées. */
    function customLayout(g) {
        const byPlace = new Map(), byName = new Map(), byBase = new Map(), sq = {}, hx = {}, names = {}, grp = {};
        const C0 = g.cells.length ? Math.min(...g.cells.map(x => x.c)) : 0, R0 = g.cells.length ? Math.min(...g.cells.map(x => x.r)) : 0, R0h = R0 - (R0 % 2); // alvéoles : le décalage des rangées gardé
        let unlinked = 0;
        g.cells.forEach((x, i) => { const k = String(i); sq[k] = [x.c - C0, x.r - R0]; hx[k] = [x.c - C0, x.r - R0h]; names[k] = x.label || x.code; if (x.grp) grp[k] = x.grp;
            if (x.ref?.t === 'place') { if (x.ref.id) byPlace.set(x.ref.id, k); byName.set(fold(x.ref.name || x.label), k); }
            else if (x.ref?.t === 'zone') { if (!byBase.has(x.ref.base)) byBase.set(x.ref.base, new Map()); byBase.get(x.ref.base).set(x.ref.id, k); }
            else unlinked++; });
        const order = [...byBase.keys()].sort((a, b) => (a === PAYS_BASE) - (b === PAYS_BASE));
        const key = p => { const id = Number(p.r.plc) || 0; if (id && byPlace.has(id)) return byPlace.get(id);
            const f = fold(p.place), f2 = fold(String(p.place).replace(/\s*\([^)]*\)\s*$/, '')); if (byName.has(f)) return byName.get(f); if (byName.has(f2)) return byName.get(f2);
            const dm = byBase.get(DEP_BASE); if (dm && p.zone && dm.has(p.zone)) return dm.get(p.zone); // le département donné par la base (971 Guadeloupe…)
            const am = byBase.get(PLM), ab = am && GC.loaded(PLM), az = ab && GC.matchZone(ab, p.place); if (az && am.has(az.id)) return am.get(az.id); // « Paris 12e », 75012
            return keyAt(p, true) ?? keyAt(p, false); };
        const keyAt = (p, strict) => { for (const b of order) { if (b === PLM && plmCity(p)) continue; const m = byBase.get(b), z = zoneAt(b, p.lon, p.lat); if (z && (!strict || z.strict) && m.has(z.id)) return m.get(z.id); } return null; };
        const groups = (g.groups || []).filter(x => Object.values(grp).includes(x.id));
        return {label: g.name, custom: true, shape: g.shape, sq, hex: hx, codes: Object.fromEntries(g.cells.map((x, i) => [String(i), x.code])), names, bases: order, key, max: 64, grp, groups, sep: g.sep || {mode: 'none'}, unlinked};
    }
    /** la grille à dessiner : toute faite, ou à moi */
    function layoutOf(spec) { const v = String(spec.o?.grid || ''); if (v.startsWith('my:')) { const g = gridOf(spec); return g ? customLayout(g) : null; } if (/^(cc|ct):/.test(v)) return autoLayout(v); return LAYOUTS[v] || LAYOUTS['']; }
    const basesOf = lay => (lay.custom ? lay.bases : lay.pending ? [lay.pending] : [lay.base]);
    /** la clé (code de la grille) d'un événement placé */
    const keyFn = lay => lay.key || (p => { const z = zoneAt(lay.base, p.lon, p.lat); return z ? codeIn(lay, z.id) : null; });
    /** une alvéole (hexagone pointe en haut) de rayon R */
    const hexPath = (cx, cy, R) => 'M' + [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 180 * (60 * k - 90); return `${r2(cx + R * Math.cos(a))},${r2(cy + R * Math.sin(a))}`; }).join('L') + 'Z';
    /** les centres des cases : carrés côte à côte, ou alvéoles (une rangée sur deux décalée d'une demi-alvéole) */
    function geometry(sq, shape, W, max) {
        const P = Object.values(sq), nc = Math.max(0, ...P.map(x => x[0])) + 1, nr = Math.max(0, ...P.map(x => x[1])) + 1, hex = shape === 'hex';
        const s = Math.max(8, Math.floor(Math.min(W / (nc + (hex ? .5 : 0)), max))), R = s / Math.sqrt(3), ox = (W - s * (nc + (hex ? .5 : 0))) / 2;
        const at = ([c, r]) => (hex ? [ox + c * s + (r % 2 ? s / 2 : 0) + s / 2, R + r * R * 1.5] : [ox + c * s + s / 2, r * s + s / 2]);
        return {s, R, hex, at, h: hex ? R * 2 + (nr - 1) * R * 1.5 : nr * s};
    }
    function tilegrid(spec, W, fs) {
        const o = spec.o || {}, lay = layoutOf(spec);
        if (!lay) return {h: 120, svg: emptyMsg(W, 60, fs, 'Cette grille n’existe plus : choisis-en une autre dans « Zones ».'), legend: []};
        if (lay.pending) { const w1 = GC.needBases(spec, W, [lay.pending]); if (w1) return w1; return tilegrid(spec, W, fs); } // le fond du pays arrive : la grille se calcule
        const B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const need = [...new Set(basesOf(lay))].filter(Boolean); const w0 = need.length ? GC.needBases(spec, W, need) : null; if (w0) return w0;
        const E = events(spec, B0.list), what = opt(o, 'what', 'births'), a = yearOpt(o, 'from'), b = yearOpt(o, 'to');
        const pts = pick(E.pts, what).filter(p => (a === null || (p.y !== null && p.y >= a)) && (b === null || (p.y !== null && p.y <= b)));
        // les noms : ceux des fonds de carte (en français, comme les autres cartes), ou ceux de ma grille
        const NAMES = new Map(); if (lay.names) Object.entries(lay.names).forEach(([k, v]) => NAMES.set(k, lay.custom || lay.auto ? v : i18n(v)));
        if (!lay.custom) (GC.loaded(lay.base)?.zones || []).forEach(z => { const k = codeIn(lay, z.id); if (k && !NAMES.has(k)) NAMES.set(k, z.name); });
        const kf = keyFn(lay), u = unitOf(what); let counts = new Map(), outside = 0;
        // 💬 la bulle (heritage-diagram-bulle.js) : les lignes du tableau (événements, personnes) derrière chaque case
        const rowIdx = new Map((Array.isArray(spec.rows) ? spec.rows : []).map((r, i) => [r, i])), inTile = new Map();
        pts.forEach(p => { const k = kf(p); if (k && lay.sq[k]) { counts.set(k, (counts.get(k) || 0) + 1); const i = rowIdx.get(p.r); if (i !== undefined) { let l = inTile.get(k); if (!l) inTile.set(k, l = []); if (l.length < 500) l.push(i); } } else outside++; });
        if (u !== 'count') counts = DGO().aggBy(pts, p => { const k = kf(p); return k && lay.sq[k] ? k : null; }, u); // une moyenne, une part, un solde : la valeur de la zone
        const shape = o.shape === 'hex' || (o.shape !== 'square' && lay.custom && lay.shape === 'hex') ? 'hex' : 'square';
        const sq = shape === 'hex' && lay.hex ? lay.hex : lay.sq, Gm = geometry(sq, shape, W, lay.max || 56), {s, R} = Gm, g = Math.max(1, Math.round(s * .06));
        const vals = Object.keys(sq).map(k => counts.get(k) || 0), th = breaks(vals), cols = rampOf(th.length + 1), max = Math.max(0, ...vals), NEG = '#6f9fd8', hasNeg = vals.some(v => v < 0);
        // les groupes de ma grille (« France », « Belgique »…) et leur séparation : un trait, un fond, un contour, un espace
        const SEP = lay.custom && lay.groups?.length ? lay.sep || {} : {}, mode = SEP_MODES.includes(SEP.mode) ? SEP.mode : 'none', gOf = k => lay.grp?.[k] || '';
        const gCol = new Map((lay.groups || []).map(x => [x.id, x.color])), hex = shape === 'hex', at2 = new Map(Object.entries(sq).map(([k, [c, r]]) => [c + ',' + r, k]));
        const nbs = (c, r) => (hex ? (r % 2 ? [[c + 1, r - 1], [c + 1, r], [c + 1, r + 1], [c, r + 1], [c - 1, r], [c, r - 1]] : [[c, r - 1], [c + 1, r], [c, r + 1], [c - 1, r + 1], [c - 1, r], [c - 1, r - 1]])
            : [[c, r - 1], [c + 1, r], [c, r + 1], [c - 1, r]]).map(([a, b]) => at2.get(a + ',' + b) ?? null);
        /** les coins d'une case (pleine taille, sans le jour entre les cases) ; le bord d du coin d au coin d+1 touche le voisin d */
        const corners = (cx, cy, f = 1) => (hex ? [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 90); return [cx + R * f * Math.cos(a), cy + R * f * Math.sin(a)]; }) : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + a * s / 2 * f, cy + b * s / 2 * f]));
        const seg = (P, d, extra = '') => { const a = P[d], b = P[(d + 1) % P.length]; return `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}"${extra}/>`; };
        const sepW = clamp(Number(SEP.w) || 3, 1, 12), gapPx = mode === 'gap' ? clamp(sepW * 2, 2, s * .35) : 0, gg = mode === 'fill' ? Math.max(g, Math.round(s * .14)) : g;
        let bg = '', lines = '';
        let svg = `<g data-c2-total="${pts.length}"></g><g class="cq3-grid" data-cq3-grid="${esc(String(o.grid || 'dep'))}" data-cq3-shape="${shape}" data-cq3-s="${r2(s)}"${mode !== 'none' ? ` data-cq3-sep="${mode}"` : ''}>`;
        Object.entries(sq).forEach(([k, cr]) => {
            const n = counts.get(k) || 0, fill = n < 0 ? NEG : n ? cols[classOf(n, th)] : color(o.zoneColor, ZERO), [cx, cy] = Gm.at(cr), fg = n > 0 && classOf(n, th) >= Math.max(2, cols.length - 2) ? '#ffffff' : '#1d1d1f';
            const code = lay.codes ? lay.codes[k] : k, w = s - gg, tt = tip(`${NAMES.get(k) || code} (${code}) : ${fmtV(n, u)}`);
            const gk = gOf(k), nb = mode === 'none' ? [] : nbs(cr[0], cr[1]), other = d => nb[d] !== null && gOf(nb[d]) !== gk;
            if (mode === 'fill' && gk) { const P = corners(cx, cy); bg += hex ? `<path d="M${P.map(q => r1(q[0]) + ',' + r1(q[1])).join('L')}Z" fill="${gCol.get(gk)}" fill-opacity=".5"/>` : `<rect x="${r1(cx - s / 2)}" y="${r1(cy - s / 2)}" width="${r1(s)}" height="${r1(s)}" fill="${gCol.get(gk)}" fill-opacity=".5"/>`; }
            if (mode === 'line') nb.forEach((j, d) => { if (j !== null && Number(j) > Number(k) && gOf(j) !== gk) lines += seg(corners(cx, cy), d); });
            if (mode === 'outline' && gk) { const P = corners(cx, cy, 1 - (sepW / 2 + gg / 2) / (hex ? R : s / 2)); nb.forEach((j, d) => { if (j === null || gOf(j) !== gk) lines += seg(P, d, ` stroke="${gCol.get(gk)}"`); }); }
            let shapeSvg;
            if (hex) { const sh = mode === 'gap' && nb.some((_, d) => other(d)) ? gapPx / 2 : 0; shapeSvg = `<path class="cq3-hex" d="${hexPath(cx, cy, R - gg / 2 - sh)}" fill="${fill}" stroke="#c8c3b8" stroke-width=".6">${tt}</path>`; }
            else { const ins = d => (mode === 'gap' && other(d) ? gapPx / 2 : 0), x0 = cx - w / 2 + ins(3), x1 = cx + w / 2 - ins(1), y0 = cy - w / 2 + ins(0), y1 = cy + w / 2 - ins(2);
                shapeSvg = `<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(x1 - x0)}" height="${r1(y1 - y0)}" rx="${r1(w * .08)}" fill="${fill}" stroke="#c8c3b8" stroke-width=".6">${tt}</rect>`; }
            const big = s >= 30;
            const bl = ` data-bl="1" data-bl-t="${esc(`${NAMES.get(k) || code} (${code})`)}" data-bl-v="${r2(n)}" data-bl-vt="${esc(fmtV(n, u))}" data-bl-rows="${(inTile.get(k) || []).join(',')}"`;
            svg += `<g class="cq3-tile" data-cq3-tile="${esc(code)}" data-n="${n}" data-c="${cr[0]}" data-r="${cr[1]}" data-x="${r1(cx)}" data-y="${r1(cy)}"${gk ? ` data-cq3-grp="${esc(gk)}"` : ''}${bl}>${shapeSvg}`
                + T(cx, cy - (big && n ? w * .14 : 0), code, {size: clamp(w * (String(code).length > 3 ? .22 : .3), 6, 16), weight: 700, anchor: 'middle', fill: fg})
                + (big && n ? T(cx, cy + w * .22, fmtV(n, u), {size: clamp(w * .26, 6, 14), anchor: 'middle', fill: fg}) : '') + '</g>';
        });
        if (bg) svg = svg.replace(/(<g class="cq3-grid"[^>]*>)/, `$1<g class="cq3-grpbg">${bg}</g>`);
        if (lines) svg += `<g class="cq3-sep" fill="none" stroke="${mode === 'line' ? hexColor(SEP.color) || '#1d1d1f' : '#1d1d1f'}" stroke-width="${sepW}" stroke-linecap="${mode === 'line' ? 'square' : 'round'}">${lines}</g>`;
        svg += '</g>';
        let y = Gm.h + fs * .6;
        // ✎ sous le dessin : la légende des groupes, les avertissements, la note, la source — posés par le rendu commun
        // (heritage-diagrams-render.js, « foot ») : chacun se règle dans ⚙️ Personnaliser → 🔤 Textes autour du dessin (o.tx), et dans le Studio d'animation
        const foot = [];
        if (lay.custom && (mode === 'fill' || mode === 'outline')) foot.push({k: 'grp', cls: 'cq3-grpkey', items: lay.groups.map(gr => ({label: gr.name, color: gr.color, op: mode === 'fill' ? .5 : 1}))}); // les groupes : une petite légende (nom et couleur)
        if (lay.custom && lay.unlinked) foot.push({k: 'warn', text: i18n('{n} sans lien (aucune donnée).', {n: pl(lay.unlinked, 'case')})});
        const where = lay.custom ? i18n('{n} hors des zones de ma grille.', {n: pl(outside, 'événement')}) : String(o.grid || '') === '' ? i18n('{n} hors de France métropolitaine.', {n: pl(outside, 'événement')}) : i18n('{n} hors des zones de la grille.', {n: pl(outside, 'événement')});
        if (outside && o.showMissing !== false) foot.push({k: 'warn', text: where});
        foot.push({k: 'note', text: shape === 'hex' ? i18n('Une alvéole par zone, à peu près à sa place : la taille ne dit rien de la surface.') : i18n('Un carré par zone, à peu près à sa place : la taille ne dit rien de la surface.')});
        if (shape === 'hex' && !lay.hex && !lay.custom && !lay.auto) foot.push({k: 'note', text: i18n('Alvéoles calculées depuis la grille de carrés : une rangée sur deux décalée d’une demi-alvéole.')});
        foot.push({k: 'src', text: ownSrc(spec, pts.length)});
        if (E.unknown.length && o.showMissing !== false) { svg += missing(E.unknown, y, fs, spec); y += fs * 1.5; } else y = Gm.h;
        if (!E.pts.length) svg += emptyMsg(W, Gm.h / 2, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        return {h: y, svg, foot, legend: [...(hasNeg ? [{label: i18n('moins de 0'), color: NEG}] : []), {label: '0', color: color(o.zoneColor, ZERO)}, ...classLegend(th, cols, u === 'count' || u === 'sum', max, n => fmtV(n, u))], desc: i18n('Carte en grille : {what}, {n}.', {what: whatWord(what).toLowerCase(), n: pl(counts.size, 'zone')})};
    }

    /* ── ✏️ l'éditeur de « Ma propre grille » : chercher une zone, la poser (glisser, ou flèches du clavier), code et nom, carrés ou alvéoles ── */
    const kiosk = () => typeof document !== 'undefined' && !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const toast = (m, t = '', x = {}) => A()?.toast?.(m, t, x);
    function css() {
        if (document.getElementById('cq3g-css')) return;
        const st = document.createElement('style'); st.id = 'cq3g-css';
        st.textContent = `.cq3g-dlg{width:min(980px,calc(100vw - 16px));max-width:calc(100vw - 16px);box-sizing:border-box}.cq3g-dlg *{box-sizing:border-box}
.cq3g-row{display:flex;flex-wrap:wrap;gap:6px;align-items:end;margin:6px 0}.cq3g-row>label{flex:1 1 160px;min-width:0;display:grid;gap:2px}.cq3g-row input,.cq3g-row select{width:100%;min-width:0}
.cq3g-row>label.cq3g-narrow{flex:0 1 90px}.cq3g-row input[type=color]{height:32px;padding:2px}
.cq3g-res{display:flex;flex-wrap:wrap;gap:4px;max-height:120px;overflow:auto;margin:4px 0}.cq3g-res button{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cq3g-board{position:relative;overflow:auto;max-width:100%;border:1px solid rgba(127,127,127,.45);border-radius:8px;padding:6px;background:transparent;margin:6px 0;user-select:none;-webkit-user-select:none}
.cq3g-board.is-selmode{touch-action:none;outline:2px dashed var(--blue,#2563c9);outline-offset:-2px}
.cq3g-r{display:flex;gap:2px;margin-bottom:2px;width:max-content}.cq3g-r.is-odd{margin-left:21px}
.cq3g-slot,.cq3g-tile{flex:0 0 40px;width:40px;height:40px;border-radius:6px;font:600 11px/1 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:0}
.cq3g-slot{border:1px dashed rgba(127,127,127,.55)}.cq3g-slot.is-over,.cq3g-tile.is-over{outline:2px solid var(--blue,#2563c9)}.cq3g-slot.is-here{border:2px solid var(--blue,#2563c9);background:rgba(37,99,201,.12)}
.cq3g-tile{position:relative;border:1px solid #c8c3b8;background:#f9c07f;color:#1d1d1f;cursor:grab}.cq3g-tile.is-sel{outline:3px solid var(--blue,#2563c9);outline-offset:1px}
.cq3g-tile[data-g]{box-shadow:inset 0 -6px 0 var(--g)}.cq3g-tile.is-nolink{background:repeating-linear-gradient(45deg,#fff3e0 0 5px,#f1d2b0 5px 10px);border:2px dashed #a5552a}
.cq3g-tile.is-nolink::after{content:"!";position:absolute;top:1px;right:3px;font-size:10px;color:#a5552a}
.cq3g-hex .cq3g-tile,.cq3g-hex .cq3g-slot{clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);border-radius:0}
.cq3g-bar{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0;align-items:center}.cq3g-dlg .muted{color:var(--muted,#666)}
.cq3g-box{border:2px solid var(--ink,#000);border-radius:0;box-shadow:var(--shadow-small,4px 4px 0 rgba(5,93,255,.28));padding:8px 10px;margin:8px 4px 10px 0;background:var(--paper,#fff)}
.cq3g-box h3{margin:0 0 4px;font-size:14px}
.cq3g-link{border:2px solid var(--ink,#000);border-radius:0;padding:6px 8px;margin:6px 0;display:flex;flex-wrap:wrap;gap:6px;align-items:center}.cq3g-link.is-no{border-color:#a5552a;background:rgba(165,85,42,.1)}
.cq3g-link>span{flex:1 1 200px;min-width:0;overflow-wrap:anywhere}
.cq3g-groups{display:grid;gap:4px;margin:4px 0}.cq3g-grp{display:flex;flex-wrap:wrap;gap:6px;align-items:center;border:1px solid var(--ink,#000);border-radius:0;padding:4px}
.cq3g-grp input[type=text]{flex:1 1 120px;min-width:0}.cq3g-grp input[type=color]{width:40px;height:30px;padding:1px;flex:0 0 40px}
.cq3g-rect{position:fixed;border:2px solid var(--blue,#2563c9);background:rgba(37,99,201,.15);pointer-events:none;z-index:2147483000}
.cq3g-dlg [aria-pressed=true]{background:var(--blue,#2563c9);color:var(--on-blue,#fff)}`;
        document.head.appendChild(st);
    }
    /** une grille toute faite (ou calculée) → ses cases, chacune rattachée à sa zone (null si un code couvre plusieurs zones) */
    async function layoutCells(v, shape) {
        const m = String(v).match(/^(cc|ct):([A-Z]{2})$/); if (m) await GC.load(m[1] === 'cc' ? `adm1-${m[2]}` : PAYS_BASE);
        const lay = m ? autoLayout(v) : LAYOUTS[v]; if (!lay || lay.pending) throw new Error(i18n('Grille introuvable.'));
        await GC.load(lay.base); const b = GC.loaded(lay.base), byCode = new Map(), many = new Set();
        b.zones.forEach(z => { const k = lay.key ? z.id : codeIn(lay, z.id); if (!k) return; if (byCode.has(k)) many.add(k); else byCode.set(k, z); });
        const sq = shape === 'hex' && lay.hex ? lay.hex : lay.sq;
        const cells = Object.entries(sq).slice(0, 400).map(([k, [c, r]]) => { const z = byCode.get(k), code = lay.codes ? lay.codes[k] : k;
            return {code, label: lay.names?.[k] ? (lay.auto ? lay.names[k] : i18n(lay.names[k])) : z?.name || code, c, r, ref: z && !many.has(k) ? {t: 'zone', base: lay.base, id: z.id} : null}; });
        return {lay, cells};
    }
    /** le nom d'un fond, pour dire à quoi une case est liée */
    const baseName = b => { const s0 = SOURCES.find(x => x[0] === b); if (s0) return i18n(s0[1]); const w = String(b).match(/^w-([A-Z]{2})-communes$/); if (w) return i18n('Communes : {p}', {p: ext.communesMonde?.countryName?.(w[1]) || w[1]}); const m = String(b).match(/^(?:adm1|reg)-([A-Z]{2})$/); if (m) return i18n('Régions, provinces : {p}', {p: GC.paysList().find(x => x[0] === m[1])?.[1] || m[1]}); return b; };
    /** chercher une zone (un fond) ou un lieu de la base, par son nom ou son code ; « * » : départements (outre-mer compris), régions, pays et lieux */
    async function findZones(src, q) {
        const f = fold(q);
        if (src === '*') { const all = []; for (const b of [DEP_BASE, 'fr-regions', PAYS_BASE, 'place']) { try { all.push(...(await findZones(b, q)).slice(0, b === 'place' ? 8 : 10)); } catch (_) {} } return all.slice(0, 30); }
        if (src === 'place') { const r = await A().api('board_place_search', {q, limit: 15}); return (r.places || []).slice(0, 15).map(p => ({code: fold(p.name).replace(/ /g, '').slice(0, 3).toUpperCase() || '?', label: str(p.name, 60), detail: str(p.detail, 80) || i18n('lieu de ta base'), ref: {t: 'place', id: Number(p.id) || 0, name: str(p.name, 100)}})); }
        const b = await GC.load(src);
        return b.zones.filter(z => !z.old && (fold(z.name).includes(f) || fold(z.id) === f || fold(strip(z.id)) === f || (z.alt || []).some(a => fold(a) === f))).slice(0, 20)
            .map(z => { const lay = Object.values(LAYOUTS).find(l => l.base === src && !l.key); const code = (lay && codeIn(lay, z.id)) || (src === DEP_BASE ? z.id : strip(z.id)).slice(0, 12); return {code: src === 'adm1-GB' ? strip(z.id) : code, label: z.name, detail: baseName(src), ref: {t: 'zone', base: src, id: z.id}}; });
    }
    /** « Ajouter un pays avec ses subdivisions » : les grilles toutes faites d'un pays (sans le Royaume-Uni en nations : une nation couvre plusieurs zones) et les 213 pays qui ont leurs régions dans l'app */
    const blockChoices = () => [[i18n('Grilles toutes faites'), Object.entries(LAYOUTS).filter(([k]) => !['pays', 'world', 'uk'].includes(k)).map(([k, l]) => [k, i18n(l.label)])], [i18n('Un autre pays…'), countryChoices()]];
    function openGridEditor({api = null, id = ''} = {}) {
        if (typeof document === 'undefined') return null;
        css();
        const ro = kiosk(), dlg = document.createElement('dialog'); dlg.className = 'modal cq3g-dlg'; dlg.tabIndex = -1; dlg.setAttribute('aria-label', i18n('Ma propre grille'));
        const blank = () => cleanGrid({id: newId(), name: i18n('Ma grille'), shape: 'square', cells: []});
        let list = readGrids(), cur = (id && list.find(g => g.id === id)) || list[0] || blank(), sel = -1, results = [], linkRes = [], saved = !!list.find(g => g.id === cur.id);
        let multi = new Set(), slot = null, selMode = false, linkOpen = false, undo = [], pendingShove = null;
        cur = cleanGrid(JSON.parse(JSON.stringify(cur)));
        const dis = ro ? ' disabled' : '', hid = ro ? ' hidden' : '';
        const srcSel = sourcesList().map(([k, l]) => `<option value="${esc(k)}">${esc(/^w-/.test(k) ? l : i18n(l))}</option>`).join('');
        const B = (attr, label, title = '') => `<button type="button" class="button small secondary" ${attr}${dis}${title ? ` title="${esc(title)}"` : ''}>${esc(label)}</button>`;
        dlg.innerHTML = `<span class="eyebrow">🔲 ${esc(i18n('MA PROPRE GRILLE'))}</span><h2>${esc(i18n('Ma propre grille'))}</h2>
            <p class="muted">${esc(ro ? i18n('Mode consultation : tu peux voir et utiliser tes grilles, pas les changer.') : i18n('Ajoute des pays, des régions, des départements ou des villes, puis pose-les sur la grille : glisse-les, ou choisis-en un et bouge-le avec les flèches du clavier.'))}</p>
            <div class="cq3g-row"><label>${esc(i18n('Mes grilles'))}<select data-cq3g-pick></select></label>
              <span class="cq3g-bar"><button type="button" class="button small secondary" data-cq3g-new${dis}>＋ ${esc(i18n('Nouvelle'))}</button><button type="button" class="button small secondary" data-cq3g-dup${dis}>⧉ ${esc(i18n('Dupliquer'))}</button><button type="button" class="button small secondary" data-cq3g-del${dis}>🗑 ${esc(i18n('Supprimer'))}</button><button type="button" class="button small secondary" data-cq3g-export>⤓ ${esc(i18n('Exporter (JSON)'))}</button><button type="button" class="button small secondary" data-cq3g-import${dis}>⤒ ${esc(i18n('Importer (JSON)'))}</button><input type="file" accept=".json,application/json" data-cq3g-file hidden></span></div>
            <div class="cq3g-row"><label>${esc(i18n('Nom'))} <span class="muted">${esc(i18n('(tape ici pour renommer la grille)'))}</span><input data-cq3g-name maxlength="80" title="${esc(i18n('Tape le nouveau nom : il est enregistré dès que tu quittes le champ.'))}"${dis}></label><label>${esc(i18n('Forme'))}<select data-cq3g-shape${dis}><option value="square">${esc(i18n('Carrés'))}</option><option value="hex">${esc(i18n('Hexagones (alvéoles)'))}</option></select></label></div>
            <div class="cq3g-row"${hid}><label>${esc(i18n('Partir d’une grille toute faite'))}<select data-cq3g-from></select></label><button type="button" class="button small secondary" data-cq3g-copy>⧉ ${esc(i18n('Copier dans une nouvelle grille'))}</button></div>
            <div class="cq3g-row"${hid}><label>${esc(i18n('Ajouter un pays avec ses subdivisions'))}<select data-cq3g-blk></select></label><button type="button" class="button small secondary" data-cq3g-addblk>＋ ${esc(i18n('Poser à côté, en groupe'))}</button></div>
            <p class="muted" data-cq3g-blknote${hid}></p>
            <div class="cq3g-row"${hid}><label>${esc(i18n('Ajouter'))}<select data-cq3g-src>${srcSel}</select></label><label>${esc(i18n('Chercher'))}<input type="search" data-cq3g-q autocomplete="off" placeholder="${esc(i18n('Un nom ou un code…'))}"></label></div>
            <div class="cq3g-res" data-cq3g-res role="list"></div>
            <div class="cq3g-bar"${hid}><span class="muted">${esc(i18n('Place autour :'))}</span>${B('data-cq3g-grow="top"', '＋ ' + i18n('Rangée en haut'))}${B('data-cq3g-grow="bottom"', '＋ ' + i18n('Rangée en bas'))}${B('data-cq3g-grow="left"', '＋ ' + i18n('Colonne à gauche'))}${B('data-cq3g-grow="right"', '＋ ' + i18n('Colonne à droite'))}</div>
            <div class="cq3g-bar"${hid}><span class="muted">${esc(i18n('Retirer une rangée ou une colonne vide :'))}</span>${B('data-cq3g-shrink="top"', '－ ' + i18n('en haut'))}${B('data-cq3g-shrink="bottom"', '－ ' + i18n('en bas'))}${B('data-cq3g-shrink="left"', '－ ' + i18n('à gauche'))}${B('data-cq3g-shrink="right"', '－ ' + i18n('à droite'))}</div>
            <div class="cq3g-bar"${hid}><button type="button" class="button small secondary" data-cq3g-undo disabled title="${esc(i18n('Annuler (⌘Z ou Ctrl+Z)'))}">↶ ${esc(i18n('Annuler'))}</button><button type="button" class="button small secondary" data-cq3g-selmode aria-pressed="false" title="${esc(i18n('Chaque touche ajoute ou retire une case ; glisse sur la planche pour en entourer plusieurs.'))}">☐ ${esc(i18n('Mode sélection'))}</button><span class="muted" data-cq3g-count></span></div>
            <div class="cq3g-board" data-cq3g-board></div>
            <p class="muted"${hid}>${esc(i18n('Plusieurs cases : Maj ou ⌘ (Ctrl) + clic, ou entoure-les à la souris en partant d’une place vide. Puis glisse-en une, ou bouge-les avec les flèches.'))}</p>
            <div class="cq3g-bar" data-cq3g-multi hidden><button type="button" class="button small secondary" data-cq3g-unsel>${esc(i18n('Tout désélectionner'))}</button><label class="cq3g-bar"><span class="muted">${esc(i18n('Nom du groupe'))}</span><input data-cq3g-gnew maxlength="40" placeholder="${esc(i18n('France, Belgique…'))}"${dis}></label>${B('data-cq3g-group', '🏷 ' + i18n('Faire un groupe'))}${B('data-cq3g-ungroup', i18n('Retirer du groupe'))}${B('data-cq3g-rmall', '✕ ' + i18n('Enlever ces cases'))}</div>
            <div data-cq3g-slotbar hidden></div>
            <div data-cq3g-edit hidden><div class="cq3g-row"><label>${esc(i18n('Code sur la case'))}<input data-cq3g-code maxlength="12"${dis}></label><label>${esc(i18n('Nom'))}<input data-cq3g-label maxlength="60"${dis}></label><button type="button" class="button small secondary" data-cq3g-rm${dis}>✕ ${esc(i18n('Enlever de la grille'))}</button></div>
              <div data-cq3g-link></div>
              <div data-cq3g-linkbox hidden><div class="cq3g-row"><label>${esc(i18n('Lier à'))}<select data-cq3g-lsrc><option value="*">${esc(i18n('Partout (départements avec l’outre-mer, régions, pays, lieux de ta base)'))}</option>${srcSel}</select></label><label>${esc(i18n('Chercher'))}<input type="search" data-cq3g-lq autocomplete="off" placeholder="${esc(i18n('Guadeloupe, 971, Belgique…'))}"></label></div><div class="cq3g-res" data-cq3g-lres role="list"></div></div></div>
            <div class="cq3g-box"><h3>🏷 ${esc(i18n('Groupes et séparation'))}</h3><p class="muted">${esc(i18n('Un groupe = des cases qui vont ensemble (un pays…). Choisis comment les séparer dans le dessin.'))}</p>
              <div class="cq3g-groups" data-cq3g-groups></div>
              <div class="cq3g-row"><label>${esc(i18n('Séparer les groupes par'))}<select data-cq3g-sep${dis}><option value="none">${esc(i18n('Rien'))}</option><option value="line">${esc(i18n('Un trait entre les groupes'))}</option><option value="fill">${esc(i18n('Un fond de couleur par groupe'))}</option><option value="outline">${esc(i18n('Un contour de couleur par groupe'))}</option><option value="gap">${esc(i18n('Un espace entre les groupes'))}</option></select></label>
                <label class="cq3g-narrow">${esc(i18n('Épaisseur'))}<input type="number" min="1" max="12" step="1" data-cq3g-sepw${dis}></label><label class="cq3g-narrow">${esc(i18n('Couleur du trait'))}<input type="color" data-cq3g-sepc${dis}></label></div></div>
            <p class="muted" data-cq3g-msg role="status"></p>
            <div class="modal-actions"><button type="button" class="button secondary" data-cq3g-close>${esc(i18n('Fermer'))}</button><span class="spacer"></span>${api ? `<button type="button" class="button secondary" data-cq3g-use>${esc(i18n('Utiliser dans ce diagramme'))}</button>` : ''}<button type="button" class="button" data-cq3g-save${dis}>💾 ${esc(i18n('Enregistrer'))}</button></div>`;
        document.body.appendChild(dlg);
        const $ = q => dlg.querySelector(q), msg = (t, extra = '') => { const m = $('[data-cq3g-msg]'); m.textContent = t; if (extra) m.insertAdjacentHTML('beforeend', ' ' + extra); };
        const paintPick = () => { list = readGrids(); $('[data-cq3g-pick]').innerHTML = [...list, ...(saved ? [] : [cur])].map(g => `<option value="${esc(g.id)}"${g.id === cur.id ? ' selected' : ''}>${esc(g.name)}${list.some(x => x.id === g.id) ? '' : ' ' + esc(i18n('(pas encore enregistrée)'))}</option>`).join(''); };
        const occupant = (c, r) => cur.cells.findIndex(x => x.c === c && x.r === r);
        /** ↶ Annuler : l'état d'avant chaque changement (cases, liens, groupes, séparation, place autour) */
        const snap = () => { undo.push(JSON.stringify({cur, sel, saved, multi: [...multi]})); if (undo.length > 100) undo.shift(); const u = $('[data-cq3g-undo]'); if (u) u.disabled = false; };
        let typing = null; // une saisie (code, nom, couleur) : un seul pas d'annulation
        const snapOnce = el => { if (typing !== el) { snap(); typing = el; } };
        function doUndo() { if (ro || !undo.length) return; const st = JSON.parse(undo.pop()); cur = st.cur; sel = st.sel < cur.cells.length ? st.sel : -1; saved = st.saved; multi = new Set((st.multi || []).filter(i => i < cur.cells.length)); if (!multi.size && sel >= 0) multi.add(sel); slot = null; typing = null; pendingShove = null; paintAll();
            const f = sel >= 0 ? dlg.querySelector(`[data-cq3g-cell="${sel}"]`) : null; if (f) f.focus(); else if (!dlg.contains(document.activeElement)) dlg.focus(); msg(i18n('↶ Annulé.')); }
        const dims = () => { const mc = Math.max(-1, ...cur.cells.map(x => x.c)), mr = Math.max(-1, ...cur.cells.map(x => x.r)); return [Math.max(cur.cols || Math.max(10, mc + 2), mc + 1, 1), Math.max(cur.rows || Math.max(7, mr + 2), mr + 1, 1)]; };
        const grpOf = id => (cur.groups || []).find(g => g.id === id);
        function paintBoard(focus = false) {
            const [nc, nr] = dims();
            let h = '';
            for (let r = 0; r < nr; r++) {
                h += `<div class="cq3g-r${cur.shape === 'hex' && r % 2 ? ' is-odd' : ''}">`;
                for (let c = 0; c < nc; c++) { const i = occupant(c, r);
                    if (i < 0) { h += `<span class="cq3g-slot${slot && slot[0] === c && slot[1] === r ? ' is-here' : ''}" data-cq3g-slot="${c},${r}"></span>`; continue; }
                    const x = cur.cells[i], gr = x.grp ? grpOf(x.grp) : null;
                    h += `<button type="button" class="cq3g-tile${multi.has(i) ? ' is-sel' : ''}${x.ref ? '' : ' is-nolink'}" data-cq3g-cell="${i}"${gr ? ` data-g="${esc(gr.id)}" style="--g:${gr.color}"` : ''} draggable="${ro ? 'false' : 'true'}" aria-pressed="${multi.has(i)}" aria-label="${esc(`${x.label || x.code} (${x.code}) — ${i18n('colonne {c}, ligne {r}', {c: String(c + 1), r: String(r + 1)})}${gr ? ' — ' + gr.name : ''}${x.ref ? '' : ' — ' + i18n('pas liée')}`)}" title="${esc((x.label || x.code) + (gr ? ' · ' + gr.name : '') + (x.ref ? '' : ' · ' + i18n('pas liée : elle ne montrera aucune donnée')))}">${esc(x.code)}</button>`; }
                h += '</div>';
            }
            const b = $('[data-cq3g-board]'); b.className = 'cq3g-board' + (cur.shape === 'hex' ? ' cq3g-hex' : '') + (selMode ? ' is-selmode' : ''); b.innerHTML = h;
            const one = sel >= 0 && cur.cells[sel] && multi.size <= 1, ed = $('[data-cq3g-edit]'); ed.hidden = !one;
            if (one) { $('[data-cq3g-code]').value = cur.cells[sel].code; $('[data-cq3g-label]').value = cur.cells[sel].label; paintLink(); } else { linkOpen = false; }
            $('[data-cq3g-linkbox]').hidden = !(one && linkOpen);
            $('[data-cq3g-multi]').hidden = ro || multi.size < 2;
            const nl = cur.cells.filter(x => !x.ref).length;
            $('[data-cq3g-count]').textContent = [multi.size > 1 ? i18n('{n} choisies', {n: pl(multi.size, 'case')}) : '', nl ? '⚠️ ' + i18n('{n} sans lien (aucune donnée).', {n: pl(nl, 'case')}) : ''].filter(Boolean).join(' · ');
            const sb = $('[data-cq3g-slotbar]'); sb.hidden = ro || !slot || occupant(slot[0], slot[1]) >= 0;
            if (!sb.hidden) sb.innerHTML = `<div class="cq3g-link"><span>${esc(i18n('Place vide choisie : colonne {c}, ligne {r}. Ce que tu ajoutes (« Ajouter », « Chercher ») sera posé ici.', {c: String(slot[0] + 1), r: String(slot[1] + 1)}))}</span><button type="button" class="button small secondary" data-cq3g-blank>＋ ${esc(i18n('Case vierge ici (à lier ensuite)'))}</button></div>`;
            const u = $('[data-cq3g-undo]'); if (u) u.disabled = ro || !undo.length;
            if (focus && sel >= 0) b.querySelector(`[data-cq3g-cell="${sel}"]`)?.focus();
        }
        function paintLink() {
            const x = cur.cells[sel], box = $('[data-cq3g-link]'); if (!x) return;
            const what = !x.ref ? '' : x.ref.t === 'place' ? `${x.ref.name || x.label} · ${i18n('lieu de ta base')}` : `${x.ref.id} · ${baseName(x.ref.base)}`;
            box.innerHTML = x.ref ? `<div class="cq3g-link"><span>🔗 ${esc(i18n('Liée à : {w}. Ses événements et ses personnes sont comptés dans cette case.', {w: what}))}</span>${ro ? '' : `<button type="button" class="button small secondary" data-cq3g-linkopen>🔗 ${esc(i18n('Changer le lien…'))}</button><button type="button" class="button small secondary" data-cq3g-unlink>${esc(i18n('Délier'))}</button>`}</div>`
                : `<div class="cq3g-link is-no" role="alert"><span>⚠️ ${esc(i18n('Pas liée : elle ne montrera aucune donnée.'))}</span>${ro ? '' : `<button type="button" class="button small" data-cq3g-linkopen>🔗 ${esc(i18n('Lier à…'))}</button>`}</div>`;
        }
        function paintGroups() {
            const box = $('[data-cq3g-groups]'), G = cur.groups || [];
            box.innerHTML = G.length ? G.map(g => `<div class="cq3g-grp" data-cq3g-grprow="${esc(g.id)}"><input type="color" value="${esc(g.color)}" data-cq3g-gcol="${esc(g.id)}" aria-label="${esc(i18n('Couleur du groupe'))}"${dis}><input type="text" value="${esc(g.name)}" maxlength="40" data-cq3g-gname="${esc(g.id)}" aria-label="${esc(i18n('Nom du groupe'))}"${dis}><span class="muted">${esc(pl(cur.cells.filter(x => x.grp === g.id).length, 'case'))}</span><button type="button" class="button small secondary" data-cq3g-gsel="${esc(g.id)}">${esc(i18n('Choisir ses cases'))}</button>${B(`data-cq3g-gdel="${esc(g.id)}"`, '✕ ' + i18n('Défaire le groupe'))}${B(`data-cq3g-gtrash="${esc(g.id)}"`, '🗑 ' + i18n('Supprimer le groupe et ses cases'), i18n('Enlève le groupe et toutes ses cases de la grille (↶ Annuler pour revenir)'))}</div>`).join('')
                : `<span class="muted">${esc(i18n('Aucun groupe : choisis des cases, puis « Faire un groupe ». « Ajouter un pays avec ses subdivisions » en fait un tout seul.'))}</span>`;
            const sp = cur.sep || {mode: 'none', w: 3, color: '#1d1d1f'}; $('[data-cq3g-sep]').value = sp.mode; $('[data-cq3g-sepw]').value = String(sp.w); $('[data-cq3g-sepc]').value = sp.color;
            $('[data-cq3g-sepc]').closest('label').hidden = sp.mode !== 'line'; $('[data-cq3g-sepw]').closest('label').hidden = sp.mode === 'none' || sp.mode === 'fill';
        }
        const paintFrom = () => { const g = [[i18n('Grilles toutes faites'), zonesChoices().map(([k, l]) => [k, i18n(l)])], [i18n('Continents'), continentChoices().map(([k, l]) => [k, i18n(l)])], [i18n('Un autre pays…'), countryChoices()]];
            const opts = gs => gs.map(([lab, items]) => `<optgroup label="${esc(lab)}">${items.map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join('')}</optgroup>`).join('');
            const el = $('[data-cq3g-from]'), v = el.value; el.innerHTML = opts(g); if (v) el.value = v;
            const bl = $('[data-cq3g-blk]'), v2 = bl.value; bl.innerHTML = opts(blockChoices()); if (v2) bl.value = v2;
            $('[data-cq3g-blknote]').textContent = i18n('{n} pays ont leurs régions, provinces ou États dans l’app (et la France ses départements). Pour un autre pays : « Ajouter » → Pays du monde, une case pour le pays entier.', {n: String(countryChoices().length)}); };
        async function copyFrom(v) {
            const {lay, cells} = await layoutCells(v, cur.shape); snap();
            cur = cleanGrid({id: newId(), name: i18n('{n} (copie)', {n: i18n(lay.label)}).slice(0, 80), shape: cur.shape, cells}); saved = false; sel = -1; multi.clear(); slot = null; paintAll();
            msg(i18n('{n} copiées : change ce que tu veux, puis enregistre.', {n: pl(cells.length, 'case')}));
        }
        /** un pays et ses subdivisions : un bloc de cases posé à droite de ce qui est là (une colonne vide entre les deux), en groupe */
        async function addBlock(v) {
            const {lay, cells} = await layoutCells(v, cur.shape); if (!cells.length) throw new Error(i18n('Grille introuvable.'));
            if (cur.cells.length + cells.length > 400) { msg(i18n('400 cases au plus.')); return; }
            const used = new Set(cur.cells.filter(x => x.ref).map(x => `${x.ref.t}|${x.ref.base || ''}|${x.ref.id}`));
            const hex = cur.shape === 'hex', bc = Math.min(...cells.map(x => x.c)), br0 = Math.min(...cells.map(x => x.r)), br = hex ? br0 - (br0 % 2) : br0;
            const oc = cur.cells.length ? Math.max(...cur.cells.map(x => x.c)) + 2 : 0, or0 = cur.cells.length ? Math.min(...cur.cells.map(x => x.r)) : 0, or = hex ? or0 - (or0 % 2) : or0;
            const put = cells.map(x => ({...x, c: x.c - bc + oc, r: x.r - br + or})).filter(x => !x.ref || !used.has(`${x.ref.t}|${x.ref.base || ''}|${x.ref.id}`));
            if (put.some(x => x.c > 80 || x.r > 80)) { msg(i18n('Plus de place à droite : retire des colonnes vides ou fais une autre grille.')); return; }
            snap(); cur.groups = cur.groups || [];
            const name = (m => (m ? GC.paysList().find(x => x[0] === m[1])?.[1] || m[1] : i18n(lay.label)))(String(v).match(/^cc:([A-Z]{2})$/)).slice(0, 40);
            const fresh = () => { const used2 = new Set(cur.groups.map(g => g.color)); return GROUP_COLORS.find(c => !used2.has(c)) || GROUP_COLORS[cur.groups.length % GROUP_COLORS.length]; };
            if (!cur.groups.length && cur.cells.some(x => !x.grp)) { const g0 = {id: newId(), name: str(cur.name.replace(/\s*\([^)]*\)\s*$/g, ''), 40) || i18n('Groupe'), color: fresh()}; cur.groups.push(g0); cur.cells.forEach(x => { if (!x.grp) x.grp = g0.id; }); }
            const g = {id: newId(), name, color: fresh()}; cur.groups.push(g);
            const i0 = cur.cells.length; put.forEach(x => cur.cells.push({...x, grp: g.id}));
            if (!cur.sep || cur.sep.mode === 'none') cur.sep = {mode: 'line', w: (cur.sep?.w) || 3, color: cur.sep?.color || '#1d1d1f'};
            if (cur.cols) cur.cols = Math.max(cur.cols, Math.max(...cur.cells.map(x => x.c)) + 2);
            sel = -1; slot = null; multi = new Set(put.map((_, j) => i0 + j)); paintAll();
            const nl = put.filter(x => !x.ref).length;
            msg(i18n('« {g} » : {n} posées à droite, en groupe, déjà choisies : glisse-en une (tout le groupe suit) ou bouge-les avec les flèches.', {g: name, n: pl(put.length, 'case')}) + (nl ? ' ⚠️ ' + i18n('{n} sans lien (aucune donnée).', {n: pl(nl, 'case')}) : ''));
            $('[data-cq3g-board]').scrollLeft = 1e6;
        }
        const paintAll = () => { $('[data-cq3g-name]').value = cur.name; $('[data-cq3g-shape]').value = cur.shape; paintPick(); paintBoard(); paintGroups(); };
        const freeCell = () => { for (let r = 0; r < 80; r++) for (let c = 0; c < 10; c++) if (occupant(c, r) < 0) return [c, r]; return [0, 0]; };
        /** bouger une case (les deux s'échangent si la place est prise) */
        function moveTo(i, c, r) { if (ro || i < 0 || c < 0 || r < 0 || c > 80 || r > 80) return; const j = occupant(c, r); if (j === i) return; snap(); if (j >= 0) { cur.cells[j].c = cur.cells[i].c; cur.cells[j].r = cur.cells[i].r; } cur.cells[i].c = c; cur.cells[i].r = r; sel = i; multi = new Set([i]); slot = null; paintBoard(true); }
        /** bouger plusieurs cases ensemble ; une place prise par une autre case : refusé, avec « Décaler les cases gênantes » */
        function moveSet(ids, dc, dr, shove = false) {
            if (ro || !ids.length || (!dc && !dr)) return false;
            const S = new Set(ids), to = ids.map(i => [cur.cells[i].c + dc, cur.cells[i].r + dr]);
            if (to.some(([c, r]) => c < 0 || r < 0 || c > 80 || r > 80)) { msg(i18n('Pas plus loin : ajoute d’abord une rangée ou une colonne vide de ce côté.')); return false; }
            const block = [...new Set(to.map(([c, r]) => occupant(c, r)).filter(j => j >= 0 && !S.has(j)))];
            if (block.length && !shove) { pendingShove = {ids, dc, dr}; msg(i18n('Place prise par {w} : rien n’a bougé.', {w: block.slice(0, 4).map(j => `« ${cur.cells[j].label || cur.cells[j].code} »`).join(', ') + (block.length > 4 ? '…' : '')}), `<button type="button" class="button small secondary" data-cq3g-shove>↦ ${esc(i18n('Poser quand même en décalant les cases gênantes vers la droite'))}</button>`); return false; }
            snap(); pendingShove = null;
            ids.forEach((i, j) => { cur.cells[i].c = to[j][0]; cur.cells[i].r = to[j][1]; });
            const taken = new Set(cur.cells.filter((_, i) => !block.includes(i)).map(x => x.c + ',' + x.r));
            block.forEach(j => { const x = cur.cells[j]; let c = x.c; while (taken.has(c + ',' + x.r) && c < 80) c++; x.c = c; taken.add(c + ',' + x.r); });
            if (block.length) msg(i18n('{n} décalées vers la droite.', {n: pl(block.length, 'case')})); else msg('');
            slot = null; paintBoard(true); return true;
        }
        /** la place autour : une rangée ou une colonne vide ajoutée (en haut, à gauche : tout se décale) ou retirée si elle est vide */
        function grow(side, add) {
            if (ro) return; const [nc, nr] = dims(), hex = cur.shape === 'hex', step = hex && (side === 'top') ? 2 : 1;
            if (add) {
                snap(); if (side === 'top') cur.cells.forEach(x => { x.r += step; }); if (side === 'left') cur.cells.forEach(x => { x.c += 1; });
                if (side === 'top' || side === 'bottom') { cur.rows = Math.min(81, nr + step); cur.cols = nc; } else { cur.cols = Math.min(81, nc + 1); cur.rows = nr; }
                if (cur.cells.some(x => x.c > 80 || x.r > 80)) { doUndo(); msg(i18n('Plus de place : 80 rangées et 80 colonnes au plus.')); return; }
                msg(side === 'top' && hex ? i18n('Deux rangées ajoutées en haut (les alvéoles gardent leur décalage).') : i18n('Place ajoutée : pose-y des cases.'));
            } else {
                const empty = side === 'top' ? !cur.cells.some(x => x.r < step) : side === 'bottom' ? !cur.cells.some(x => x.r === nr - 1) : side === 'left' ? !cur.cells.some(x => x.c === 0) : !cur.cells.some(x => x.c === nc - 1);
                if (!empty) { msg(i18n('Cette rangée (ou colonne) n’est pas vide : rien n’a été retiré.')); return; }
                if ((side === 'top' || side === 'bottom') ? nr <= step : nc <= 1) return;
                snap(); if (side === 'top') cur.cells.forEach(x => { x.r -= step; }); if (side === 'left') cur.cells.forEach(x => { x.c -= 1; });
                if (side === 'top' || side === 'bottom') { cur.rows = nr - step; cur.cols = nc; } else { cur.cols = nc - 1; cur.rows = nr; }
                msg(i18n('Rangée ou colonne vide retirée.'));
            }
            if (slot) slot = null; paintBoard();
        }
        function addZone(it) {
            if (ro) return; const used = new Set(cur.cells.map(x => x.ref ? `${x.ref.t}|${x.ref.base || ''}|${x.ref.id}` : '')), k = `${it.ref.t}|${it.ref.base || ''}|${it.ref.id}`;
            if (it.ref.id && used.has(k)) { msg(i18n('« {n} » est déjà sur la grille.', {n: it.label})); return; }
            if (cur.cells.length >= 400) { msg(i18n('400 cases au plus.')); return; }
            const [c, r] = slot && occupant(slot[0], slot[1]) < 0 ? slot : freeCell(); snap(); cur.cells.push({code: it.code, label: it.label, c, r, ref: it.ref}); sel = cur.cells.length - 1; multi = new Set([sel]); slot = null; paintBoard(true); msg(i18n('« {n} » ajouté : glisse-le à sa place.', {n: it.label}));
        }
        /** lier la case choisie à une zone ou à un lieu : elle prend alors ses données */
        function linkTo(it) {
            const x = cur.cells[sel]; if (ro || !x) return; const k = `${it.ref.t}|${it.ref.base || ''}|${it.ref.id}`;
            const other = cur.cells.findIndex((y, j) => j !== sel && y.ref && `${y.ref.t}|${y.ref.base || ''}|${y.ref.id}` === k);
            if (it.ref.id && other >= 0) { msg(i18n('« {n} » est déjà sur la grille.', {n: it.label}) + ' (' + cur.cells[other].code + ')'); return; }
            snap(); x.ref = it.ref; if (!x.label || x.code === '?') x.label = it.label; if (x.code === '?') x.code = String(it.code).slice(0, 12) || '?';
            linkOpen = false; paintBoard(true); msg(i18n('🔗 Case liée à « {n} » : elle prend ses données.', {n: it.label}));
        }
        let qT = 0, lT = 0;
        async function search() {
            const q = $('[data-cq3g-q]').value.trim(), src = $('[data-cq3g-src]').value, box = $('[data-cq3g-res]');
            if (q.length < 2) { box.innerHTML = ''; results = []; return; }
            try { results = await findZones(src, q); } catch (e) { results = []; msg('⚠️ ' + (e.message || e)); }
            box.innerHTML = results.length ? results.map((x, i) => `<button type="button" class="button small secondary" role="listitem" data-cq3g-add="${i}">＋ ${esc(x.label)}${x.detail && src === 'place' ? ' · ' + esc(x.detail) : ''} (${esc(x.code)})</button>`).join('') : `<span class="muted">${esc(i18n('Rien trouvé.'))}</span>`;
        }
        async function searchLink() {
            const q = $('[data-cq3g-lq]').value.trim(), src = $('[data-cq3g-lsrc]').value, box = $('[data-cq3g-lres]');
            if (q.length < 2) { box.innerHTML = ''; linkRes = []; return; }
            try { linkRes = await findZones(src, q); } catch (e) { linkRes = []; msg('⚠️ ' + (e.message || e)); }
            box.innerHTML = linkRes.length ? linkRes.map((x, i) => `<button type="button" class="button small secondary" role="listitem" data-cq3g-lpick="${i}">🔗 ${esc(x.label)} (${esc(x.code)})${x.detail ? ' · ' + esc(x.detail) : ''}</button>`).join('') : `<span class="muted">${esc(i18n('Rien trouvé.'))}</span>`;
        }
        function save(quiet = false) {
            if (ro) return false; cur = cleanGrid({...cur, name: $('[data-cq3g-name]').value, shape: $('[data-cq3g-shape]').value});
            const all = readGrids(), i = all.findIndex(g => g.id === cur.id); if (i >= 0) all[i] = cur; else all.push(cur);
            if (!writeGrids(all)) { toast(i18n('Enregistrement impossible.'), 'error'); return false; }
            saved = true; paintPick(); if (!quiet) toast(i18n('✓ Grille « {n} » enregistrée.', {n: cur.name})); refresh(); return true;
        }
        const refresh = () => { DR.KINDS.tilegrid && api?.set?.({}); };
        const removeCells = ids => { const S = new Set(ids); if (!S.size) return; snap(); cur.cells = cur.cells.filter((_, i) => !S.has(i)); cur.groups = (cur.groups || []).filter(x => cur.cells.some(c => c.grp === x.id)); sel = -1; multi.clear(); paintBoard(); paintGroups(); };
        const pickOne = i => { sel = i; multi = new Set([i]); slot = null; linkOpen = false; typing = null; };
        const toggle = i => { if (multi.has(i)) multi.delete(i); else multi.add(i); sel = multi.size ? [...multi][multi.size - 1] : -1; slot = null; typing = null; };
        let rectDone = 0;
        dlg.addEventListener('click', e => {
            if (Date.now() - rectDone < 250 && e.target.closest?.('[data-cq3g-board]')) return; // la fin d'un rectangle de sélection
            const sl = e.target.closest?.('[data-cq3g-slot]');
            if (sl && !ro) { slot = sl.dataset.cq3gSlot.split(',').map(Number); sel = -1; multi.clear(); paintBoard(); return; }
            const t = e.target.closest('button'); if (!t) return;
            if (t.matches('[data-cq3g-close]')) { dlg.close(); dlg.remove(); return; }
            if (t.matches('[data-cq3g-cell]')) { const i = Number(t.dataset.cq3gCell); if (!ro && (e.shiftKey || e.metaKey || e.ctrlKey || selMode)) toggle(i); else pickOne(i); paintBoard(true); return; }
            if (t.matches('[data-cq3g-add]')) { const it = results[Number(t.dataset.cq3gAdd)]; if (it) addZone(it); return; }
            if (t.matches('[data-cq3g-gsel]')) { multi = new Set(cur.cells.map((x, i) => (x.grp === t.dataset.cq3gGsel ? i : -1)).filter(i => i >= 0)); sel = [...multi][0] ?? -1; slot = null; paintBoard(); msg(i18n('{n} choisies', {n: pl(multi.size, 'case')})); return; }
            if (t.matches('[data-cq3g-unsel]')) { multi.clear(); sel = -1; paintBoard(); return; }
            if (t.matches('[data-cq3g-export]')) { cur = cleanGrid({...cur, name: $('[data-cq3g-name]').value, shape: $('[data-cq3g-shape]').value}); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({lcnda: 'grille', v: 1, grid: cur}, null, 1)], {type: 'application/json'})); a.download = `grille-${fold(cur.name).replace(/ /g, '-').slice(0, 40) || 'lcnda'}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return; }
            if (t.matches('[data-cq3g-use]')) { if (!saved && !ro && !save(true)) return; if (!readGrids().some(g => g.id === cur.id)) { msg(i18n('Enregistre d’abord cette grille.')); return; } api?.set?.({grid: 'my:' + cur.id, shape: cur.shape === 'hex' ? 'hex' : ''}); dlg.close(); return; }
            if (ro) return;
            if (t.matches('[data-cq3g-undo]')) { doUndo(); return; }
            if (t.matches('[data-cq3g-selmode]')) { selMode = !selMode; t.setAttribute('aria-pressed', String(selMode)); t.textContent = (selMode ? '☑ ' : '☐ ') + i18n('Mode sélection'); paintBoard(); return; }
            if (t.matches('[data-cq3g-save]')) { save(); return; }
            if (t.matches('[data-cq3g-new]')) { snap(); cur = blank(); saved = false; sel = -1; multi.clear(); slot = null; paintAll(); return; }
            if (t.matches('[data-cq3g-dup]')) { const copy = cleanGrid({...cur, name: $('[data-cq3g-name]').value, shape: $('[data-cq3g-shape]').value}); copy.id = newId(); copy.name = i18n('{n} (copie)', {n: copy.name}).slice(0, 80); const all = readGrids(); all.push(copy); writeGrids(all); cur = copy; saved = true; sel = -1; multi.clear(); paintAll(); toast(i18n('✓ Grille copiée.')); return; }
            if (t.matches('[data-cq3g-del]')) { const all = readGrids(), i = all.findIndex(g => g.id === cur.id), gone = i >= 0 ? all[i] : null;
                if (gone) { all.splice(i, 1); writeGrids(all); toast(i18n('Grille « {n} » supprimée.', {n: gone.name}), '', {kind: 'undo', action: {label: '↶ ' + i18n('Annuler'), run: () => { const back = readGrids(); back.splice(Math.min(i, back.length), 0, gone); writeGrids(back); if (dlg.open) { cur = JSON.parse(JSON.stringify(gone)); saved = true; sel = -1; multi.clear(); paintAll(); } refresh(); }}}); }
                const rest = readGrids(); cur = rest[0] ? JSON.parse(JSON.stringify(rest[0])) : blank(); saved = !!rest[0]; sel = -1; multi.clear(); undo = []; paintAll(); refresh(); return; }
            if (t.matches('[data-cq3g-import]')) { $('[data-cq3g-file]').click(); return; }
            if (t.matches('[data-cq3g-copy]')) { copyFrom($('[data-cq3g-from]').value).catch(err => msg('⚠️ ' + (err.message || err))); return; }
            if (t.matches('[data-cq3g-addblk]')) { msg('…'); addBlock($('[data-cq3g-blk]').value).catch(err => msg('⚠️ ' + (err.message || err))); return; }
            if (t.matches('[data-cq3g-grow]')) { grow(t.dataset.cq3gGrow, true); return; }
            if (t.matches('[data-cq3g-shrink]')) { grow(t.dataset.cq3gShrink, false); return; }
            if (t.matches('[data-cq3g-shove]')) { if (pendingShove) moveSet(pendingShove.ids, pendingShove.dc, pendingShove.dr, true); return; }
            if (t.matches('[data-cq3g-blank]')) { if (!slot || cur.cells.length >= 400) return; snap(); cur.cells.push({code: '?', label: '', c: slot[0], r: slot[1], ref: null}); pickOne(cur.cells.length - 1); linkOpen = true; paintBoard(); $('[data-cq3g-lq]')?.focus(); msg(i18n('Case vierge posée. Lie-la à un lieu pour qu’elle montre des données.')); return; }
            if (t.matches('[data-cq3g-linkopen]')) { linkOpen = true; paintBoard(); $('[data-cq3g-lq]').value = cur.cells[sel]?.ref ? '' : (cur.cells[sel]?.label || ''); $('[data-cq3g-lq]').focus(); searchLink(); return; }
            if (t.matches('[data-cq3g-lpick]')) { const it = linkRes[Number(t.dataset.cq3gLpick)]; if (it) linkTo(it); return; }
            if (t.matches('[data-cq3g-unlink]')) { if (cur.cells[sel]) { snap(); cur.cells[sel].ref = null; paintBoard(true); msg(i18n('Case déliée : elle ne montrera aucune donnée.')); } return; }
            if (t.matches('[data-cq3g-group]')) { if (multi.size < 1) return; snap(); cur.groups = cur.groups || []; const used2 = new Set(cur.groups.map(g => g.color)), name = str($('[data-cq3g-gnew]').value, 40) || i18n('Groupe {n}', {n: String(cur.groups.length + 1)});
                const g = {id: newId(), name, color: GROUP_COLORS.find(c => !used2.has(c)) || GROUP_COLORS[cur.groups.length % GROUP_COLORS.length]}; cur.groups.push(g); multi.forEach(i => { cur.cells[i].grp = g.id; });
                cur.groups = cur.groups.filter(x => cur.cells.some(c => c.grp === x.id)); if (!cur.sep || cur.sep.mode === 'none') cur.sep = {mode: 'line', w: cur.sep?.w || 3, color: cur.sep?.color || '#1d1d1f'};
                $('[data-cq3g-gnew]').value = ''; paintBoard(); paintGroups(); msg(i18n('Groupe « {g} » : {n}.', {g: name, n: pl(multi.size, 'case')})); return; }
            if (t.matches('[data-cq3g-ungroup]')) { snap(); multi.forEach(i => { delete cur.cells[i].grp; }); cur.groups = (cur.groups || []).filter(x => cur.cells.some(c => c.grp === x.id)); paintBoard(); paintGroups(); return; }
            if (t.matches('[data-cq3g-gdel]')) { snap(); const id2 = t.dataset.cq3gGdel; cur.cells.forEach(x => { if (x.grp === id2) delete x.grp; }); cur.groups = (cur.groups || []).filter(x => x.id !== id2); paintBoard(); paintGroups(); return; }
            if (t.matches('[data-cq3g-rmall]')) { removeCells([...multi]); return; }
            if (t.matches('[data-cq3g-gtrash]')) { const id3 = t.dataset.cq3gGtrash; removeCells(cur.cells.map((c, i) => c.grp === id3 ? i : -1).filter(i => i >= 0)); cur.groups = (cur.groups || []).filter(x => x.id !== id3); paintGroups(); return; }
            if (t.matches('[data-cq3g-rm]')) { if (sel >= 0) removeCells([sel]); }
        });
        dlg.addEventListener('change', async e => {
            const t = e.target; typing = null;
            // ✎ Renommer : on tape le nouveau nom dans « Nom » ; une grille déjà enregistrée l'est aussitôt sous ce nom
            if (t.matches('[data-cq3g-name]')) { if (!t.value.trim()) { t.value = cur.name = readGrids().find(x => x.id === cur.id)?.name || cur.name || i18n('Ma grille'); return; } if (readGrids().some(x => x.id === cur.id) && save(true)) toast(i18n('✓ Grille renommée « {n} ».', {n: cur.name})); return; }
            if (t.matches('[data-cq3g-pick]')) { const g = readGrids().find(x => x.id === t.value); if (g) { cur = JSON.parse(JSON.stringify(g)); saved = true; sel = -1; multi.clear(); slot = null; undo = []; paintAll(); } return; }
            if (ro) return;
            if (t.matches('[data-cq3g-shape]')) { snap(); cur.shape = t.value === 'hex' ? 'hex' : 'square'; paintBoard(); }
            if (t.matches('[data-cq3g-src]')) search();
            if (t.matches('[data-cq3g-lsrc]')) searchLink();
            if (t.matches('[data-cq3g-sep]') || t.matches('[data-cq3g-sepw]')) { snap(); cur.sep = {...(cur.sep || {}), mode: $('[data-cq3g-sep]').value, w: int($('[data-cq3g-sepw]').value || 3, 1, 12), color: hexColor($('[data-cq3g-sepc]').value) || '#1d1d1f'};
                if (cur.sep.mode !== 'none' && !(cur.groups || []).length) msg(i18n('Fais d’abord des groupes : la séparation se voit entre eux.')); paintGroups(); }
            if (t.matches('[data-cq3g-file]')) { const f = t.files?.[0]; t.value = ''; if (!f) return;
                try { if (f.size > 2e6) throw new Error(i18n('Fichier trop gros.')); const j = await f.text().then(JSON.parse).catch(() => null); const raw = Array.isArray(j?.grids) ? j.grids : [j?.grid || j];
                    const all = readGrids(), got = raw.map(cleanGrid).filter(g => g && g.cells.length); if (!got.length) throw new Error(i18n('Aucune grille dans ce fichier.'));
                    got.forEach(g => { if (all.some(x => x.id === g.id)) g.id = newId(); all.push(g); }); writeGrids(all); cur = JSON.parse(JSON.stringify(got[0])); saved = true; sel = -1; multi.clear(); undo = []; paintAll(); refresh(); toast(i18n('✓ Grilles importées : {n}.', {n: String(got.length)})); }
                catch (err) { toast(i18n('Import impossible : {e}', {e: err.message || String(err)}), 'error'); } }
        });
        dlg.addEventListener('input', e => {
            const t = e.target; if (ro) return;
            if (t.matches('[data-cq3g-q]')) { clearTimeout(qT); qT = setTimeout(search, 250); }
            if (t.matches('[data-cq3g-lq]')) { clearTimeout(lT); lT = setTimeout(searchLink, 250); }
            if (t.matches('[data-cq3g-name]')) { cur.name = t.value; const o = dlg.querySelector('[data-cq3g-pick]')?.selectedOptions?.[0]; if (o && t.value.trim()) o.textContent = t.value.trim() + (readGrids().some(x => x.id === cur.id) ? '' : ' ' + i18n('(pas encore enregistrée)')); }
            if (sel >= 0 && cur.cells[sel] && t.matches('[data-cq3g-code]')) { snapOnce(t); cur.cells[sel].code = t.value.trim().slice(0, 12) || '?'; const b = dlg.querySelector(`[data-cq3g-cell="${sel}"]`); if (b) b.textContent = cur.cells[sel].code; }
            if (sel >= 0 && cur.cells[sel] && t.matches('[data-cq3g-label]')) { snapOnce(t); cur.cells[sel].label = t.value.slice(0, 60); }
            const gn = t.dataset?.cq3gGname || t.dataset?.cq3gGcol; if (gn) { const g = grpOf(gn); if (g) { snapOnce(t); if (t.dataset.cq3gGname) g.name = t.value.slice(0, 40) || g.name; else g.color = hexColor(t.value) || g.color; dlg.querySelectorAll(`.cq3g-tile[data-g="${CSS.escape(gn)}"]`).forEach(b => b.style.setProperty('--g', g.color)); } }
            if (t.matches('[data-cq3g-sepc]')) { snapOnce(t); cur.sep = {...(cur.sep || {mode: 'line', w: 3}), color: hexColor(t.value) || '#1d1d1f'}; }
        });
        dlg.addEventListener('focusout', () => { typing = null; });
        // la touche ↶ Annuler même quand la case touchée a été redessinée (le focus retombe hors de la fenêtre)
        const onDocKey = e => { if (!dlg.isConnected) { document.removeEventListener('keydown', onDocKey); return; } if (e.defaultPrevented || dlg.contains(e.target)) return;
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'z' && dlg.open) { e.preventDefault(); doUndo(); } };
        document.addEventListener('keydown', onDocKey);
        dlg.addEventListener('keydown', e => {
            const inText = e.target.matches?.('input:not([type=color]):not([type=file]),textarea');
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'z' && !inText) { e.preventDefault(); doUndo(); return; }
            const t = e.target.closest?.('[data-cq3g-cell]'); if (!t || ro) return; const i = Number(t.dataset.cq3gCell), x = cur.cells[i]; if (!x) return;
            const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
            if (d) { e.preventDefault(); if (multi.has(i) && multi.size > 1) { sel = i; moveSet([...multi], d[0], d[1]); } else moveTo(i, x.c + d[0], x.r + d[1]); }
            if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeCells(multi.has(i) && multi.size > 1 ? [...multi] : [i]); }
            if (e.key === 'Escape' && multi.size > 1) { e.preventDefault(); pickOne(i); paintBoard(true); }
        });
        // glisser-déposer : une case sur une place vide (ou sur une autre case : elles s'échangent) ; plusieurs cases choisies : elles suivent toutes
        dlg.addEventListener('dragstart', e => { const t = e.target.closest?.('[data-cq3g-cell]'); if (!t || ro) return; e.dataTransfer.setData('text/plain', t.dataset.cq3gCell); e.dataTransfer.effectAllowed = 'move'; });
        dlg.addEventListener('dragover', e => { const t = e.target.closest?.('[data-cq3g-slot],[data-cq3g-cell]'); if (!t || ro) return; e.preventDefault(); dlg.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); t.classList.add('is-over'); });
        dlg.addEventListener('drop', e => { const t = e.target.closest?.('[data-cq3g-slot],[data-cq3g-cell]'); if (!t || ro) return; e.preventDefault(); const i = Number(e.dataTransfer.getData('text/plain')); if (!Number.isInteger(i) || !cur.cells[i]) return;
            const [c, r] = t.dataset.cq3gSlot ? t.dataset.cq3gSlot.split(',').map(Number) : [cur.cells[Number(t.dataset.cq3gCell)].c, cur.cells[Number(t.dataset.cq3gCell)].r];
            if (multi.has(i) && multi.size > 1) { sel = i; moveSet([...multi], c - cur.cells[i].c, r - cur.cells[i].r); } else moveTo(i, c, r); });
        // le rectangle de sélection : à la souris depuis une place vide (ou le fond de la planche) ; au doigt, en « Mode sélection »
        let rect = null;
        dlg.addEventListener('pointerdown', e => {
            const b = e.target.closest?.('[data-cq3g-board]'); if (!b || ro || e.button !== 0 || e.target.closest('[data-cq3g-cell]')) return;
            if (e.pointerType !== 'mouse' && !selMode) return;
            rect = {x: e.clientX, y: e.clientY, add: e.shiftKey || e.metaKey || e.ctrlKey || selMode, el: null, id: e.pointerId};
        });
        dlg.addEventListener('pointermove', e => {
            if (!rect || e.pointerId !== rect.id) return; const w = Math.abs(e.clientX - rect.x), h = Math.abs(e.clientY - rect.y); if (!rect.el && w + h < 6) return;
            if (!rect.el) { rect.el = document.createElement('div'); rect.el.className = 'cq3g-rect'; dlg.appendChild(rect.el); }
            Object.assign(rect.el.style, {left: Math.min(e.clientX, rect.x) + 'px', top: Math.min(e.clientY, rect.y) + 'px', width: w + 'px', height: h + 'px'});
        });
        const endRect = e => {
            if (!rect || (e && e.pointerId !== rect.id)) return; const r0 = rect; rect = null; if (!r0.el) return;
            const R1 = r0.el.getBoundingClientRect(); r0.el.remove(); rectDone = Date.now();
            const hit = [...dlg.querySelectorAll('[data-cq3g-cell]')].filter(x => { const q = x.getBoundingClientRect(); return q.right > R1.left && q.left < R1.right && q.bottom > R1.top && q.top < R1.bottom; }).map(x => Number(x.dataset.cq3gCell));
            if (!r0.add) multi.clear(); hit.forEach(i => multi.add(i)); sel = multi.size ? [...multi][multi.size - 1] : -1; slot = null; paintBoard(); if (hit.length) msg(i18n('{n} choisies', {n: pl(multi.size, 'case')}));
        };
        dlg.addEventListener('pointerup', endRect); dlg.addEventListener('pointercancel', endRect);
        dlg.addEventListener('close', () => dlg.remove());
        paintAll(); paintFrom(); GC.paysIndex?.().then(() => { if (dlg.isConnected) paintFrom(); }).catch(() => {}); dlg.showModal();
        return dlg;
    }
    /** dans l'aperçu de la carte en grille : « ✏️ Ma propre grille… » */
    function tileAfterDraw(prev, api) {
        prev._cq3gApi = api;
        let bar = prev.parentElement?.querySelector(':scope > .cq3g-pbar');
        if (!bar && prev.parentElement) {
            bar = document.createElement('div'); bar.className = 'cq3g-pbar dgm-bar';
            bar.innerHTML = `<button type="button" class="button small secondary" data-cq3g-open>✏️ ${esc(i18n('Ma propre grille…'))}</button>`;
            prev.before(bar);
            bar.addEventListener('click', e => { if (e.target.closest('[data-cq3g-open]')) { const v = String(prev._cq3gApi?.spec?.()?.o?.grid || ''); openGridEditor({api: prev._cq3gApi, id: v.startsWith('my:') ? v.slice(3) : ''}); } });
            new MutationObserver(() => { bar.hidden = !prev.querySelector('.cq3-grid'); }).observe(prev, {childList: true});
        }
        if (bar) bar.hidden = !prev.querySelector('.cq3-grid');
    }

    /* ═════════ Depuis l'app (op areas de lib/cartes_plus2.php) ═════════ */
    const TITLES = {beforeafter: 'Avant / après', smallmaps: 'Petites cartes en série', spikemap: 'Carte en pics', ratemap: 'Pour 1 000 habitants', bivarmap: 'Carte à deux chiffres', tilegrid: 'Carte en grille'};
    function fill(s, r) {
        const names = placesOf(s, r.places || {});
        s.rows = (r.rows || []).filter(e => names.has(e[1])).map(([pid, plc, y, tag, gen]) => ({label: names.get(plc), date: y === null ? '' : String(y), what: TAG[tag] || 'r', tag, name: r.people?.[pid] || '', pid, gen: gen > 0 ? String(gen) : '', zone: (r.places[plc] || [])[1] || '', plc}));
        s.group = r.group; keepUnplaced(s, r.unplaced);
        const who = r.root?.shown ? r.root.name : r.root?.family ? i18n('la famille {name}', {name: r.root.family}) : '';
        const base = i18n(TITLES[s.kind] || 'Carte');
        s.o = {...(s.o || {}), title: r.group === 'gen' && who ? `${base} · ${i18n('les ancêtres de {name}', {name: who})}` : `${base} · ${i18n('toute la base')}`, ...(s.kind === 'smallmaps' && r.group === 'gen' ? {by: 'gen'} : {})};
        return s;
    }
    const appPane = {
        html: () => pane('🗺️ Les événements de ta généalogie', 'Naissances, mariages, décès et résidences qui ont un lieu. Jamais un vivant ni une fiche confidentielle.',
            sel('group', 'Qui', [['century', 'Toute ma base'], ['gen', 'Mes ancêtres (génération par génération)']]) + personField('cq_root', 'Personne de départ')
            + sel('gens', 'Générations', [['8', '8'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['10', '10'], ['12', '12'], ['14', '14'], ['20', '20']])),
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
        if (k === 'tilegrid') { GC.paysIndex?.().catch(() => {}); const lay = layoutOf(s); if (lay) need.push(...basesOf(lay)); const g = gridOf(s); if (g) s.grille = g; } // ma grille : gardée avec le dessin (export)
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
    const add = (k, kind) => P2.add(k, {resolve, afterDraw, logExport: true, grids: GRIDS, fromApp: appPane, describe: spec => i18n('{t} : {n}.', {t: i18n(TITLES[k]), n: pl(rows(spec).length, 'événement')}), ...kind});

    add('beforeafter', {icon: '↔️', label: 'Avant / après (deux périodes côte à côte)', render: GC.remember(beforeafter), legend: 'bottom',
        options: [REC, WHAT_OPT, C('from1', 'Avant : de l’année', 'text', {ph: '1700'}), C('to1', 'Avant : à l’année', 'text', {ph: '1799'}), C('from2', 'Après : de l’année', 'text', {ph: '1800'}), C('to2', 'Après : à l’année', 'text', {ph: '1899'}),
            DRAW_OPT, C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), NAMES_OPT, ...mapOpts, ...COMMON],
        sample: sampleOf('beforeafter', {to1: '1799', from2: '1800'}),
        // 🎞 Studio d'animation (contrat en tête de heritage-anim-render.js) : avec des points ◆, une seule carte, de la période
        // d'avant (0) à celle d'après (1) en fondu ; sans point, les deux cartes restent côte à côte
        animParams: [{key: 'mix', label: 'Fondu entre les deux périodes', min: 0, max: 1, step: .02, default: 0, get: () => NaN, apply: (s, v) => ({...s, o: {...(s.o || {}), __mix: v}})}]});
    add('smallmaps', {icon: '▦', label: 'Petites cartes en série (une par siècle ou par génération)', render: GC.remember(smallmaps), legend: 'bottom',
        options: [REC, WHAT_OPT, C('by', 'Une petite carte par', 'select', {choices: [['', 'Siècle'], ['half', 'Demi-siècle (50 ans)'], ['quarter', 'Quart de siècle (25 ans)'], ['decade', 'Décennie'], ['gen', 'Génération (ancêtres)']]}), DRAW_OPT,
            C('cols', 'Cartes par rangée (0 = selon la largeur)', 'number', {min: 0, max: 6, def: 0}),
            C('mScale', 'Plusieurs données : échelle des petites cartes', 'select', {choices: [['', 'La même pour toutes (comparer)'], ['each', 'Une par carte (voir chaque forme)']], when: s => (s.mq?.more || []).some(m => m && !m.op)}), C('dotColor', 'Couleur des ronds', 'color', {def: '#b5461b'}), C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), ...mapOpts, ...COMMON],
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
    const zonesChoices = () => Object.entries(LAYOUTS).map(([k, l]) => [k, l.label]);
    add('tilegrid', {icon: '🔲', label: 'Carte en grille (un carré ou une alvéole par zone)', render: tilegrid, legend: 'bottom',
        options: [REC, WHAT_OPT, C('grid', 'Zones', 'select', {search: 'Chercher un pays…', choices: zonesChoices(), groups: () => { const mine = readGrids(); return [[i18n('Grilles toutes faites'), zonesChoices().map(([k, l]) => [k, i18n(l)])], [i18n('Continents'), continentChoices().map(([k, l]) => [k, i18n(l)])], [i18n('Un autre pays…'), countryChoices()], ...(mine.length ? [[i18n('Mes grilles'), mine.map(g => ['my:' + g.id, g.name])]] : [])]; }}),
            C('shape', 'Forme', 'select', {choices: [['', 'Carrés (ou la forme de ma grille)'], ['hex', 'Hexagones (alvéoles)'], ['square', 'Carrés']]}),
            C('from', 'De l’année (vide = toutes)', 'text', {ph: '1700'}), C('to', 'À l’année', 'text', {ph: '1900'}),
            C('zoneColor', 'Couleur des cases sans événement', 'color', {def: ZERO}), C('showMissing', 'Signaler les lieux sans position', 'check', {def: true})],
        // ✎ le Studio d'animation (contrat « animElements », heritage-anim-render.js) : les cases et leurs numéros, réglables à part
        animElements: [{key: 'cells', label: 'Les cases', sel: '.cq3-tile > rect, .cq3-tile > path', props: ['hide', 'op', 'color', 'stroke'], colorKey: 'zoneColor', colorLabel: 'Couleur des cases sans événement'},
            {key: 'cellText', label: 'Les numéros des cases', sel: '.cq3-tile > text', props: ['hide', 'size', 'color', 'weight', 'font', 'op'], origin: 'center'}],
        sample: sampleOf('tilegrid'), afterDraw: tileAfterDraw}); // une grille, pas une carte : pas de cadrage à la souris, mais « ✏️ Ma propre grille… »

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

    ext.diagramCartesPlus3 = {PRESETS, presets, beforeafter, smallmaps, spikemap, ratemap, bivarmap, tilegrid, events, pick, breaks, classOf, terciles, BIV, GRID_DEP, GRID_EU, LAYOUTS, layoutOf, autoLayout, countryChoices, continentChoices, cellsFor, keyFn, codeIn, geometry, hexPath, cleanGrid, readGrids, writeGrids, customLayout, openGridEditor, GKEY, parsePop, popFor, rates, loadPop, sample,
        setPopulation: f => { POP = parsePop(f); popErr = ''; return POP; }, KINDS: ['beforeafter', 'smallmaps', 'spikemap', 'ratemap', 'bivarmap', 'tilegrid']};
})();
