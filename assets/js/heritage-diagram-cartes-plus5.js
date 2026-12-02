/* LCNDA — 🗺️ Cartes en plus (vague 5), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes :
 *  👶 firstnamemap    — Les prénoms sur la carte : le prénom le plus donné par zone et par siècle (les 3 premiers dans la bulle) ;
 *  ⏳ longevitymap    — Longévité : l'âge au décès (médiane ou moyenne) par zone ; moins de 3 personnes : hachuré « trop peu » ;
 *  🪦 burialmap       — Mort et sépulture : un trait du lieu du décès au lieu de l'inhumation quand ils diffèrent ;
 *  🎖 soldiermap      — Les soldats sur la carte : le parcours militaire de chacun, une couleur par guerre ou période ;
 *  🧵 familylivesmap  — Toutes les vies d'une famille : naissance → résidences → décès, une couleur par personne ;
 *  🧩 quartersmap     — Les quartiers d'ascendance : 4, 8 ou 16 ancêtres, chacun sa couleur, et les lieux de leurs ascendants ;
 *  ✍️ signmap         — Savait signer : la part de ceux qui ont signé l'acte, par zone et par période ; hachuré si on ne sait pas ;
 *  🔤 typomap         — Carte typographique : les noms des lieux écrits d'autant plus gros qu'il s'y passe de choses ;
 *  🏚 lostcommunesmap — Les communes disparues : les lieux de la famille qui ont fusionné ou changé de nom (historique INSEE) ;
 *  🌸 seasonsmap      — Saisons : une petite rose des 12 mois par zone (naissances, mariages ou décès) ;
 *  〰️ ridgemap        — Lignes de crête : des lignes horizontales dont les bosses suivent la densité des événements.
 * Fonds, projections, cadrages : ceux des cartes de Graphiques (ext.diagramCartes, drawBase : le 🗺 fond de ⚙️ Personnaliser
 * s'applique). Outils communs : ceux de la vague 2 (ext.diagramCartesPlus2.H). Données de l'app : api.php?action=cartes_plus5
 * (lib/cartes_plus5.php) — jamais un vivant ni une fiche confidentielle (filtrés côté serveur). Aucun appel en ligne.
 * Export PNG / SVG / PDF et impression : ceux de tous les diagrammes. Test : tests/test-diagramme-cartes-plus5.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2; if (!P2) return;
    const {T, esc, num, clamp, r1, r2, fmt, fold, rows, str, C, pl, yearOf, tip, pidsAttr, opt, optN, siecle, KM, median, bases, locate, missing, emptyMsg, title, atOf, timeOf, periodWord, curve, slice, keepDetail,
        placesOf, keepUnplaced, pane, bindGo, sel, val, startId, personField, pickedId, pickerPut, afterDraw, mapOpts, COMMON, REC, i18n, A, DR, GC, color} = P2.H;
    let seq = 0;
    const get5 = q => A().api('cartes_plus5', q);
    /* ═════════ Outils ═════════ */
    const PAL = ['#1f6fd1', '#e8890c', '#2f9e44', '#c92a2a', '#7b4fb0', '#0e7f99', '#c2255c', '#8a6a2f', '#5c940d', '#495057', '#d9480f', '#3b5bdb'];
    const PAL16 = ['#1f6fd1', '#74a9ee', '#e8890c', '#f4bd6c', '#2f9e44', '#8ccf7e', '#c92a2a', '#f08c8c', '#7b4fb0', '#b9a0dc', '#0e7f99', '#78c6d6', '#8a6a2f', '#c9ad7a', '#495057', '#a7adb4'];
    const HATCH = '#9b9488';
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'’!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-ZÀ-Þ]/.test(ch) ? .68 : /\s/.test(ch) ? .3 : .56), 0) * fs;
    const hex = c => { const m = String(c).match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [136, 136, 136]; };
    const tint = (c, t) => '#' + hex(c).map(v => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('');
    /** « 1850-03-12 », « 1850-03 », « 12 mars 1850 », « 1850 » → un nombre pour trier (AAAAMMJJ), null sans année */
    const MOIS = ['janv', 'fev', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];
    const dparts = v => { const s = String(v ?? '').trim(); let m = s.match(/^(-?\d{3,4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/); if (m) return [Number(m[1]), Number(m[2] || 0), Number(m[3] || 0)];
        const f = fold(s); m = f.match(/(?:(\d{1,2})\s+)?(janv|fev|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec)[a-z]*\.?\s+(\d{3,4})/); if (m) return [Number(m[3]), MOIS.indexOf(m[2]) + 1, Number(m[1] || 0)];
        const y = yearOf(s); return y === null ? null : [y, 0, 0]; };
    const dkey = v => { const d = dparts(v); return d ? d[0] * 10000 + clamp(d[1], 0, 12) * 100 + clamp(d[2], 0, 31) : null; };
    const monthOf = v => { const d = dparts(v); return d && d[1] >= 1 && d[1] <= 12 ? d[1] : 0; };
    const loc = () => window.LCNDA_I18N?.locale?.() || 'fr-FR';
    const dateLong = iso => { const d = dparts(iso); if (!d) return String(iso ?? ''); if (!d[1]) return String(d[0]); try { return new Intl.DateTimeFormat(loc(), {day: d[2] ? 'numeric' : undefined, month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(Date.UTC(d[0], d[1] - 1, d[2] || 1))); } catch (_) { return String(iso); } };
    const hatchDef = id => `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#f3f0ea"/><line x1="0" y1="0" x2="0" y2="6" stroke="${HATCH}" stroke-width="2.2"/></pattern></defs>`;
    const tight = pts => { let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity; pts.forEach(p => { w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); });
        if (!Number.isFinite(w)) return null; const dx = Math.max(.12, (e - w) * .2), dy = Math.max(.08, (n - s) * .2);
        return [clamp(w - dx, -180, 180), clamp(s - dy, -85, 85), clamp(e + dx, -180, 180), clamp(n + dy, -85, 85)]; };
    /** le fond cadré sur ces points ; bare : sans fond de carte (seulement si aucun 🗺 fond n'est choisi dans ⚙️ Personnaliser) */
    function frame(spec, W, fs, pts, fillOf = null, bare = false) {
        const o = spec.o || {}, M = GC.MAPS[GC.mapOf(o)];
        const auto = (!o.frame || o.frame === '') && o.fit !== false && pts.length ? tight(pts) : null;
        const view = GC.viewOf(o, auto || M.view), baseId = GC.baseIdOf(o, view), ctxId = GC.ctxIdOf(o, baseId, view);
        const wait = GC.needBases(spec, W, [baseId, ctxId]); if (wait) return {wait};
        const base = GC.loaded(baseId), ctx = ctxId ? GC.loaded(ctxId) : null, uid = 'cq5' + (++seq);
        const pr = GC.fitProj(GC.projOf(o, view), view, W, clamp(num(o.height) || 2400, 120, 3000), !num(o.height)); pr.allOutre = true;
        const plain = bare && !ext.diagramFondCarte?.active?.(o);
        const land = color(o.zoneColor, GC.LAND);
        const B = plain ? {svg: `<defs><clipPath id="${uid}c"><rect width="${r1(W)}" height="${r1(pr.h)}"/></clipPath></defs>`} : GC.drawBase({...spec, o: {...o, borderColor: o.borderColor || '#cfcabe'}}, base, ctx, pr, W, pr.h, fillOf || (() => ({fill: land, title: ''})), uid);
        const close = `${plain ? '' : `<text x="${r1(W - 4)}" y="${r1(pr.h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#555" fill-opacity=".85">${esc(GC.attrOf(base, ctx))}</text>`}<rect data-geo-hit="1" width="${r1(W)}" height="${r1(pr.h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`;
        return {pr, w: W, h: pr.h, uid, base, plain, open: `<g data-geo-map="${uid}">${B.svg}<g clip-path="url(#${uid}c)">`, close: '</g>' + close, geo: {uid, pr, w: W, h: pr.h}};
    }
    const frameDep = (spec, W, fs, pts, fillOf) => frame({...spec, o: {...(spec.o || {}), map: 'fr', level: 'dep'}}, W, fs, pts, fillOf);
    /** les zones : la commune (le lieu) ou le département (n° donné par l'app, sinon retrouvé d'après la position) */
    function zonesOf(B0, pts, by, zoneKey = p => p.r.zone) {
        const Z = new Map(), deps = B0.deps, byId = deps ? new Map(deps.zones.map(z => [z.id, z])) : new Map();
        pts.forEach(p => {
            let k, name, lon, lat;
            if (by === 'dep') {
                let z = byId.get(str(zoneKey(p), 3)); if (!z && deps) z = GC.zoneOfPlace?.(deps, {name: p.place, lat: p.lat, lon: p.lon}) || null;
                if (!z) return; k = z.id; name = `${z.name} (${z.id})`; lon = z.label[0]; lat = z.label[1];
            } else { k = `${r2(p.lon)}|${r2(p.lat)}`; name = p.place; lon = p.lon; lat = p.lat; }
            let x = Z.get(k); if (!x) Z.set(k, x = {key: k, name, lon, lat, list: []}); x.list.push(p);
        });
        return Z;
    }
    const ZONE_OPT = C('zoneBy', 'Zones', 'select', {choices: [['', 'La commune (le lieu)'], ['dep', 'Le département (France)']]});
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    /** le cadrage automatique demande parfois un autre fond : chargé avant de dessiner (keys : les colonnes qui portent un lieu) */
    const resolveWith = (keys, gridKey = 'rows') => async spec => {
        const s = await GC.resolve(spec), o = s.o || {}, pre = GC.viewOf(o), b0 = GC.baseIdOf(o, pre);
        await Promise.all([b0, GC.ctxIdOf(o, b0, pre), 'monde-110m', 'fr-departements'].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        const list = [GC.loaded(b0), GC.loaded('monde-110m')].filter(Boolean), pts = [];
        rows(s, gridKey).forEach(r => keys.forEach(k => { const p = GC.placeOf(s, str(r[k], 120), list); if (p) pts.push([p[0], p[1]]); }));
        if (pts.length && !o.frame && o.fit !== false) { const v = tight(pts); for (const oo of [o, {...o, map: 'fr', level: 'dep'}]) { const b = GC.baseIdOf(oo, v); await Promise.all([b, GC.ctxIdOf(oo, b, v)].filter(Boolean).map(id => GC.load(id).catch(() => {}))); } }
        return s;
    };
    /** une ligne → sa position (memo) */
    const placer = (spec, list) => { const memo = new Map(); return label => { const l = str(label, 120); if (!l) return null; if (!memo.has(l)) memo.set(l, GC.placeOf(spec, l, list)); return memo.get(l); }; };
    const ringLegend = (lo, hi, colorAt, unit, n = 4) => Array.from({length: n}, (_, i) => { const t = n === 1 ? 1 : i / (n - 1), v = n === 1 ? hi : lo + (hi - lo) * t; return {label: `${fmt(Math.round(v))}${unit}`, color: colorAt(t)}; });
    const tooFew = min => ({label: `▨ ${i18n('trop peu (moins de {n})', {n: String(min)})}`, color: '#d9d4ca'});
    const sumLine = (w, y, fs, s) => T(w / 2, y + fs * .9, s, {anchor: 'middle', size: fs * .9, weight: 600});
    const labelOf = (x, y, s, fs, extra = {}) => T(x, y, s, {size: clamp(fs * .72, 7, 15), weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)', ...extra});
    const who = p => p.pid || str(p.r.name, 80) || p.place;
    const P5 = {}; // les calculs, pour les essais (tests/test-diagramme-cartes-plus5.js)

    /* ═════════ « Depuis l'app » : une réponse → spec.rows ═════════ */
    function fill(s, r, map, extra = {}) {
        const names = placesOf(s, r.places || {});
        s.rows = (r.rows || []).map(e => map(e, id => (id ? names.get(id) || '' : ''), id => (id ? (r.places?.[id] || [])[1] || '' : ''))).filter(Boolean).slice(0, 60000);
        keepUnplaced(s, r.unplaced);
        s.o = {...(s.o || {}), map: s.o?.map || 'fr', ...extra};
        return s;
    }
    const popField = () => sel('pop', 'Qui', POP);
    const popQ = box => ({pop: val(box, 'pop'), root: startId()});

    const SP = {Tulle: [45.2694, 1.768], Naves: [45.3118, 1.7521], Seilhac: [45.3667, 1.7167], Meymac: [45.5361, 2.1464], Ussel: [45.548, 2.31], Brive: [45.159, 1.533], Chameyrat: [45.2471, 1.7043], Laguenne: [45.242, 1.781], Gimel: [45.297, 1.844],
        Egletons: [45.4064, 2.0458], Uzerche: [45.4247, 1.5636], Limoges: [45.8336, 1.2611], Aurillac: [44.9264, 2.4397], Périgueux: [45.1846, .7214], Argentat: [45.0928, 1.9381], Treignac: [45.5372, 1.7958]};
    const DEP = {Limoges: '87', Aurillac: '15', Périgueux: '24'};
    const sp = n => `${n} ${SP[n][0]}, ${SP[n][1]}`;
    const zoneOfSample = n => DEP[n] || '19';
    const TOWNS = Object.keys(SP);

    /* ═════════ 👶 Les prénoms sur la carte ═════════ */
    const capName = s => String(s).toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    /** les prénoms d'une fiche : le premier (ou tous), sans initiales ni parenthèses */
    const firstOf = (first, every) => { const parts = String(first ?? '').replace(/\(.*?\)|".*?"/g, ' ').split(/[\s,;/]+/).map(x => x.trim()).filter(x => x.length > 1 && !/^\p{Lu}\.$/u.test(x) && /\p{L}/u.test(x)); return (every ? parts : parts.slice(0, 1)).map(capName); };
    /** les prénoms les plus donnés : [{name, n}] du plus fréquent au moins fréquent (à égalité : par ordre alphabétique) */
    P5.topNames = (list, every = false) => { const m = new Map(); list.forEach(p => firstOf(p.r ? p.r.first : p.first, every).forEach(n => { const k = fold(n), e = m.get(k) || {name: n, n: 0}; e.n++; m.set(k, e); })); return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'fr')); };
    const fnStep = spec => (spec.o?.tmode === 'all' ? 0 : 100);
    function firstnamemap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list), st = fnStep(spec), at = st ? atOf(o, st) : null, sex = opt(o, 'sex', ''), every = o.which === 'all', by = o.zoneBy === 'dep' ? 'dep' : '';
        const pts = all.pts.filter(p => (!sex || p.r.sex === sex) && (at === null || (p.y !== null && p.y >= at && p.y < at + st)));
        const Z = zonesOf(B0, pts, by), glob = P5.topNames(pts, every), cols = new Map(glob.slice(0, 10).map((x, i) => [fold(x.name), PAL[i % PAL.length]]));
        const colOf = n => cols.get(fold(n)) || '#8c8c8c', show = clamp(Math.round(optN(o, 'show', 1, 1, 3)), 1, 3);
        const zs = [...Z.values()].map(z => ({...z, top: P5.topNames(z.list, every)})).filter(z => z.top.length).sort((a, b) => b.list.length - a.list.length);
        const zTip = z => `${z.name} : ${z.top.slice(0, 3).map(t => `${t.name} ${t.n}`).join(', ')} · ${pl(z.list.length, 'personne')}`;
        const byId = new Map(zs.map(z => [z.key, z]));
        const F = by === 'dep' ? frameDep(spec, W, fs, all.pts.map(p => [p.lon, p.lat]), z => { const x = byId.get(z.id); return x ? {fill: tint(colOf(x.top[0].name), .55), title: zTip(x)} : {fill: color(o.zoneColor, GC.LAND), title: ''}; }) : frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat]));
        if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...zs.map(z => z.list.length)), rMax = clamp(w / 40, 4, 16) * clamp(num(o.dotSize) || 1, .3, 3);
        let svg = `<g data-c2-total="${pts.length}"></g>` + F.open;
        zs.forEach((z, i) => {
            const [cx, cy] = pr.p(z.lon, z.lat); if (!Number.isFinite(cx)) return;
            const label = z.top.slice(0, show).map(t => t.name).join(' · '), c = colOf(z.top[0].name), rr = Math.max(3, rMax * Math.sqrt(z.list.length / maxN));
            svg += `<g class="p5-fn" data-p5-zone="${esc(z.name)}" data-p5-top="${esc(z.top[0].name)}" data-c2-pids="${pidsAttr(z.list.map(p => p.pid))}">${tip(zTip(z))}`;
            if (by !== 'dep') svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${c}" fill-opacity=".85" stroke="#fff" stroke-width="1"/>`;
            if (o.placeLabels !== 'none' && (by === 'dep' || o.placeLabels === 'all' || i < 14)) svg += labelOf(by === 'dep' ? cx : cx + rr + 3, cy, label, fs, {fill: by === 'dep' ? '#1d1d1f' : c, anchor: by === 'dep' ? 'middle' : 'start', weight: 700});
            svg += '</g>';
        });
        const word = st && at !== null ? periodWord(at, st) : '';
        if (word && !Number.isFinite(o.__year)) svg += title(word, fs);
        svg += F.close;
        let H = h;
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!all.pts.length) svg += emptyMsg(w, h, fs, 'Prends les prénoms de ta généalogie (« Depuis l’app »).');
        else if (!pts.length) svg += emptyMsg(w, h, fs, word ? i18n('Aucun prénom au {when}.', {when: word}) : 'Aucun prénom pour ce choix.');
        const legend = glob.slice(0, 10).map(x => ({label: `${x.name} · ${x.n}`, color: colOf(x.name)})).concat(glob.length > 10 ? [{label: i18n('Autres prénoms'), color: '#8c8c8c'}] : []);
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Les prénoms : {a} dans {b}.', {a: pl(pts.length, 'personne'), b: pl(zs.length, 'zone')}) + (glob[0] ? ' ' + i18n('Le plus donné : {name} ({n}).', {name: glob[0].name, n: String(glob[0].n)}) : '')};
    }
    const fnApp = {
        html: () => pane('👶 Les prénoms de ta généalogie', 'Le prénom de chacun, placé à son lieu de naissance (ou de baptême). Jamais un vivant ni une fiche confidentielle.', popField()),
        bind: (box, io) => bindGo(box, async () => { const r = await get5({what: 'names', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, ([pid, plc, d, first, sex], nm, zn) => nm(plc) && {label: nm(plc), date: d, first, sex, name: r.people?.[pid] || '', pid, zone: zn(plc)}, {title: i18n('Les prénoms de la famille'), source: i18n('Source : ta généalogie (naissances et baptêmes).'), time: {...(io.spec().o?.time || {}), show: true, step: 100}});
            if (!s.rows.length) throw new Error(i18n('Aucun prénom avec un lieu de naissance.')); io.apply(s); return pl(s.rows.length, 'prénom'); }),
    };
    const FN_SAMPLE = () => { const out = []; let k = 0; const add = (p, y, list, sex) => list.forEach(f => out.push({label: sp(p), date: String(y + (k % 9)), first: f, sex, name: `${['MAZAUD', 'LACOMBE', 'DURAND'][k % 3]} ${k++}`, zone: zoneOfSample(p)}));
        add('Naves', 1760, ['Jean', 'Jean', 'Pierre', 'Jean Baptiste'], 'm'); add('Naves', 1765, ['Marie', 'Marie', 'Anne'], 'f'); add('Tulle', 1770, ['Pierre', 'Pierre', 'Jean', 'Antoine'], 'm'); add('Tulle', 1772, ['Marguerite', 'Marie'], 'f');
        add('Seilhac', 1780, ['Guillaume', 'Guillaume', 'Jean'], 'm'); add('Meymac', 1750, ['Antoine', 'Antoine', 'Pierre'], 'm'); add('Ussel', 1790, ['Jeanne', 'Jeanne', 'Marie'], 'f'); add('Limoges', 1785, ['Martial', 'Martial', 'Jean'], 'm');
        add('Naves', 1860, ['Louis', 'Louis', 'Jean'], 'm'); add('Tulle', 1870, ['Marie', 'Marie', 'Louise'], 'f'); add('Brive', 1880, ['Henri', 'Henri', 'Paul'], 'm'); add('Ussel', 1850, ['Jean', 'Antoine'], 'm'); return out; };
    P2.add('firstnamemap', {icon: '👶', label: 'Les prénoms sur la carte (par zone, siècle par siècle)', render: GC.remember(firstnamemap), legend: 'bottom', resolve: resolveWith(['label']), time: timeOf(100, {stepOf: fnStep}),
        grids: [{key: 'rows', label: 'Les naissances (une par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1850'}), C('first', 'Prénoms'), C('sex', 'Sexe', 'select', {choices: [['', '—'], ['m', 'Homme'], ['f', 'Femme']]}), C('name', 'Personne')]}],
        options: [REC, C('tmode', 'Temps', 'select', {choices: [['', '▶ Siècle par siècle'], ['all', 'Toutes les époques ensemble']]}), C('at', 'Siècle montré (une année ; vide = tous)', 'text', {ph: '1800', when: s => s.o?.tmode !== 'all'}),
            ZONE_OPT, C('which', 'Prénoms comptés', 'select', {choices: [['', 'Le premier prénom'], ['all', 'Tous les prénoms']]}), C('sex', 'Hommes et femmes', 'select', {choices: [['', 'Tous'], ['m', 'Les hommes'], ['f', 'Les femmes']]}),
            C('show', 'Prénoms écrits par zone', 'select', {choices: [['1', '1'], ['2', '2'], ['3', '3']]}), C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['all', 'Tous'], ['none', 'Aucun']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les prénoms de la famille'), map: 'fr', tmode: 'all', time: {show: true, step: 100}}, rows: FN_SAMPLE()}),
        fromApp: fnApp, describe: spec => i18n('Les prénoms : {n}.', {n: pl(rows(spec).length, 'personne')})});

    /* ═════════ ⏳ Longévité ═════════ */
    /** l'âge au décès d'une zone : {n, med, mean, few} (few : moins de min personnes) */
    P5.zoneAges = (list, min = 3) => { const a = list.map(p => num(p.r ? p.r.age : p.age)).filter(v => Number.isFinite(v)); const n = a.length; return {n, med: n ? median(a) : NaN, mean: n ? a.reduce((x, y) => x + y, 0) / n : NaN, few: n < min}; };
    function longevitymap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const birth = o.where === 'birth', all = locate(spec, B0.list, birth ? 'birth' : 'label'), by = o.zoneBy === 'dep' ? 'dep' : '', min = Math.round(optN(o, 'minN', 3, 1, 50)), mean = o.stat === 'mean', sex = opt(o, 'sex', '');
        const pts = all.pts.filter(p => String(p.r.age ?? '').trim() !== '' && Number.isFinite(num(p.r.age)) && (o.kids !== 'adult' || num(p.r.age) >= 5) && (!sex || p.r.sex === sex));
        const Z = zonesOf(B0, pts, by, p => (birth ? p.r.bzone : p.r.zone)), zs = [...Z.values()].map(z => ({...z, s: P5.zoneAges(z.list, min)})).sort((a, b) => b.list.length - a.list.length);
        const v = z => (mean ? z.s.mean : z.s.med), ok = zs.filter(z => !z.s.few), lo = ok.length ? Math.min(...ok.map(v)) : 0, hi = ok.length ? Math.max(...ok.map(v)) : 1, stops = GC.RAMPS.bleus;
        const colOf = z => GC.rampAt(stops, hi > lo ? .15 + .85 * (v(z) - lo) / (hi - lo) : .7), hid = 'p5h' + (++seq);
        const zTip = z => `${z.name} : ${z.s.few ? i18n('trop peu ({n})', {n: String(z.s.n)}) + ' · ' : ''}${i18n('médiane {a} ans, moyenne {b} ans', {a: fmt(z.s.med), b: fmt(r1(z.s.mean))})} · ${pl(z.s.n, 'personne')}`;
        const byId = new Map(zs.map(z => [z.key, z]));
        const F = by === 'dep' ? frameDep(spec, W, fs, all.pts.map(p => [p.lon, p.lat]), z => { const x = byId.get(z.id); return x ? {fill: x.s.few ? `url(#${hid})` : colOf(x), title: zTip(x)} : {fill: color(o.zoneColor, GC.LAND), title: ''}; }) : frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat]));
        if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...zs.map(z => z.s.n)), rMax = clamp(w / 30, 6, 26) * clamp(num(o.dotSize) || 1, .3, 3);
        let svg = `<g data-c2-total="${pts.length}"></g>` + hatchDef(hid) + F.open;
        zs.forEach((z, i) => {
            const [cx, cy] = pr.p(z.lon, z.lat); if (!Number.isFinite(cx)) return;
            const rr = Math.max(4, rMax * Math.sqrt(z.s.n / maxN)), txt = z.s.few ? '' : fmt(Math.round(v(z)));
            svg += `<g class="p5-age" data-p5-zone="${esc(z.name)}" data-p5-n="${z.s.n}" data-p5-age="${r1(v(z))}"${z.s.few ? ' data-p5-few="1"' : ''} data-c2-pids="${pidsAttr(z.list.map(p => p.pid))}">${tip(zTip(z))}`;
            if (by !== 'dep') svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${z.s.few ? `url(#${hid})` : colOf(z)}" stroke="${z.s.few ? HATCH : '#fff'}" stroke-width="1"/>`;
            if (txt) svg += T(cx, cy, txt, {anchor: 'middle', size: clamp(by === 'dep' ? fs * .85 : rr * .8, 7, 16), weight: 700, fill: by === 'dep' || hi === lo || (v(z) - lo) / (hi - lo || 1) < .5 ? '#1d1d1f' : '#ffffff', halo: by === 'dep' ? 'rgba(255,255,255,.85)' : ''});
            if (by !== 'dep' && o.placeLabels !== 'none' && (o.placeLabels === 'all' || i < 10)) svg += labelOf(cx + rr + 3, cy, z.name, fs);
            svg += '</g>';
        });
        svg += F.close;
        let H = h;
        const few = zs.filter(z => z.s.few).length, n = zs.reduce((a, z) => a + z.s.n, 0);
        if (zs.length) { svg += sumLine(w, H, fs, i18n('{a} avec les deux dates · {b} · {c} avec trop peu de personnes', {a: pl(n, 'personne'), b: pl(zs.length, 'zone'), c: String(few)})); H += fs * 1.8; }
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!pts.length) svg += emptyMsg(w, h, fs, 'Prends les naissances et décès de ta généalogie (« Depuis l’app »).');
        const legend = ok.length ? ringLegend(lo, hi, t => GC.rampAt(stops, .15 + .85 * t), ' ' + i18n('ans', {ctx: 'unite'}), Math.min(4, new Set(ok.map(z => Math.round(v(z)))).size || 1)) : [];
        if (few) legend.push(tooFew(min));
        const all2 = pts.map(p => num(p.r.age));
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Âge au décès : médiane {a} ans sur {b}.', {a: fmt(all2.length ? median(all2) : 0), b: pl(all2.length, 'personne')})};
    }
    const ageApp = {
        html: () => pane('⏳ Naissances et décès de ta généalogie', 'Seulement ceux dont on connaît la naissance ET le décès. Jamais un vivant ni une fiche confidentielle.', popField()),
        bind: (box, io) => bindGo(box, async () => { const r = await get5({what: 'ages', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, ([pid, dpl, bpl, by, dy, age, sex], nm, zn) => (nm(dpl) || nm(bpl)) && {label: nm(dpl), birth: nm(bpl), by: String(by), date: String(dy), age, sex, name: r.people?.[pid] || '', pid, zone: zn(dpl), bzone: zn(bpl)}, {title: i18n('Longévité dans la famille'), source: i18n('Source : ta généalogie (naissances et décès datés).')});
            if (!s.rows.length) throw new Error(i18n('Personne avec une naissance et un décès datés.')); io.apply(s); return i18n('{a} · {b} sans les deux dates', {a: pl(s.rows.length, 'personne'), b: String(r.no_dates || 0)}); }),
    };
    const AGE_SAMPLE = () => { const out = []; let k = 0; const add = (p, ages) => ages.forEach(a => out.push({label: sp(p), birth: sp(p), by: String(1800 + k), date: String(1800 + k + a), age: a, sex: k % 2 ? 'f' : 'm', name: `${['MAZAUD', 'LACOMBE', 'DURAND'][k % 3]} ${k++}`, zone: zoneOfSample(p), bzone: zoneOfSample(p)}));
        add('Naves', [72, 64, 81, 55, 69]); add('Tulle', [48, 61, 58, 70, 66, 39]); add('Seilhac', [77, 83, 74]); add('Meymac', [52, 60, 45, 58]); add('Ussel', [66]); add('Brive', [70, 88]); add('Limoges', [62, 58, 71]); return out; };
    P2.add('longevitymap', {icon: '⏳', label: 'Longévité (l’âge au décès, par zone)', render: GC.remember(longevitymap), legend: 'bottom', resolve: resolveWith(['label', 'birth']),
        grids: [{key: 'rows', label: 'Les personnes (une par ligne)', cols: [C('label', 'Lieu du décès'), C('birth', 'Lieu de naissance'), C('by', 'Année de naissance', 'text', {ph: '1800'}), C('date', 'Année du décès', 'text', {ph: '1870'}), C('age', 'Âge au décès', 'number'), C('name', 'Personne')]}],
        options: [REC, C('stat', 'Le chiffre', 'select', {choices: [['', 'L’âge médian (la moitié vit plus vieux)'], ['mean', 'L’âge moyen']]}), C('where', 'Placer à', 'select', {choices: [['', 'Son lieu de décès'], ['birth', 'Son lieu de naissance']]}), ZONE_OPT,
            C('kids', 'Enfants', 'select', {choices: [['', 'Comptés'], ['adult', 'Sans les enfants morts avant 5 ans']]}), C('minN', 'Trop peu : moins de', 'number', {min: 1, max: 50, def: 3, unit: i18n('personnes')}),
            C('sex', 'Hommes et femmes', 'select', {choices: [['', 'Tous'], ['m', 'Les hommes'], ['f', 'Les femmes']]}), C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['all', 'Tous'], ['none', 'Aucun']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Longévité dans la famille'), map: 'fr'}, rows: AGE_SAMPLE()}),
        fromApp: ageApp, describe: spec => i18n('Longévité : {n}.', {n: pl(rows(spec).length, 'personne')})});

    /* ═════════ 🪦 Mort et sépulture ═════════ */
    /** les couples décès → sépulture : {pairs (lieux différents, regroupés), same, total, km (médiane des distances)} */
    P5.burialPairs = (spec, at) => { const g = new Map(); let same = 0, total = 0; const kms = [];
        rows(spec).forEach(r => { const a = at(r.label), b = at(r.to); if (!a || !b) return; total++; const km = KM([a[0], a[1]], [b[0], b[1]]);
            if (fold(a[2]) === fold(b[2]) || km < .05) { same++; return; } kms.push(km); const k = fold(a[2]) + '>' + fold(b[2]); let x = g.get(k); if (!x) g.set(k, x = {a, b, n: 0, km, names: [], pids: []}); x.n++; if (x.names.length < 12) x.names.push(str(r.name, 60)); x.pids.push(Number(r.pid) || 0); });
        return {pairs: [...g.values()].sort((x, y) => y.n - x.n), same, total, km: kms.length ? median(kms) : 0}; };
    function burialmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const at = placer(spec, B0.list), R = P5.burialPairs(spec, at), unknown = new Set(), ends = [];
        rows(spec).forEach(r => [r.label, r.to].forEach(l => { const p = at(l); if (p) ends.push(p); else if (str(l) && unknown.size < 30) unknown.add(str(l, 40)); }));
        const F = frame(spec, W, fs, ends.map(p => [p[0], p[1]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...R.pairs.map(x => x.n)), mid = 'p5m' + (++seq), lc = color(o.lineColor, '#6b4f3a');
        let svg = `<g data-c2-total="${R.total}"></g>` + F.open + `<defs><marker id="${mid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${lc}"/></marker></defs>`;
        const dots = new Map(), dot = (p, kind) => { const k = kind + fold(p[2]); if (!dots.has(k)) dots.set(k, {p, kind, n: 0}); dots.get(k).n++; };
        R.pairs.forEach(x => {
            const [x1, y1] = pr.p(x.a[0], x.a[1]), [x2, y2] = pr.p(x.b[0], x.b[1]); if (!Number.isFinite(x1) || !Number.isFinite(x2)) return;
            const t = `${x.a[2]} → ${x.b[2]} : ${pl(x.n, 'personne')} · ${fmt(r1(x.km))} km\n${x.names.filter(Boolean).join('\n')}`;
            svg += `<path class="p5-bur" data-p5-from="${esc(x.a[2])}" data-p5-to="${esc(x.b[2])}" data-p5-n="${x.n}" data-c2-pids="${pidsAttr(x.pids)}" d="${curve(x1, y1, x2, y2, .16)}" fill="none" stroke="${lc}" stroke-opacity=".8" stroke-width="${r2(1.2 + 3 * Math.sqrt(x.n / maxN))}" stroke-linecap="round" marker-end="url(#${mid})">${tip(t)}</path>`;
            dot(x.a, 'd'); dot(x.b, 'b');
        });
        if (o.only === 'all') rows(spec).forEach(r => { const a = at(r.label), b = at(r.to); if (a && b && (fold(a[2]) === fold(b[2]) || KM([a[0], a[1]], [b[0], b[1]]) < .05)) dot(a, 's'); });
        [...dots.values()].forEach(d => { const [cx, cy] = pr.p(d.p[0], d.p[1]); if (!Number.isFinite(cx)) return;
            svg += d.kind === 'b' ? `<rect class="p5-bur-b" x="${r1(cx - 3.5)}" y="${r1(cy - 3.5)}" width="7" height="7" fill="${lc}" stroke="#fff" stroke-width=".8">${tip(`${d.p[2]} : ${i18n('lieu de sépulture')}`)}</rect>`
                : d.kind === 's' ? `<circle class="p5-bur-s" cx="${r1(cx)}" cy="${r1(cy)}" r="3" fill="#9aa1a9">${tip(`${d.p[2]} : ${i18n('décès et sépulture au même endroit')} (${d.n})`)}</circle>`
                    : `<circle class="p5-bur-d" cx="${r1(cx)}" cy="${r1(cy)}" r="4" fill="#fff" stroke="#3b3f45" stroke-width="1.4">${tip(`${d.p[2]} : ${i18n('lieu du décès')}`)}</circle>`; });
        if (o.placeLabels !== 'none') [...dots.values()].filter(d => d.kind !== 's').sort((a, b) => b.n - a.n).slice(0, o.placeLabels === 'all' ? 80 : 10).forEach(d => { const [cx, cy] = pr.p(d.p[0], d.p[1]); if (Number.isFinite(cx)) svg += labelOf(cx + 6, cy - 6, d.p[2], fs); });
        svg += F.close;
        let H = h; const elsewhere = R.total - R.same;
        if (R.total) { svg += sumLine(w, H, fs, i18n('{a} sur {b} inhumés ailleurs que là où ils sont morts ({p} %) · distance médiane : {km} km', {a: String(elsewhere), b: String(R.total), p: fmt(Math.round(100 * elsewhere / R.total)), km: fmt(r1(R.km))})); H += fs * 1.8; }
        if (unknown.size && o.showMissing !== false) { svg += missing([...unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Prends les décès et inhumations de ta généalogie (« Depuis l’app »).');
        else if (!R.pairs.length) svg += emptyMsg(w, h, fs, 'Tous sont inhumés là où ils sont morts.');
        return {h: H, svg, legend: [{label: i18n('Du lieu du décès à la sépulture'), color: lc, type: 'line', width: 2.5}, {label: i18n('Lieu de sépulture'), color: lc}], geo: F.geo,
            desc: i18n('Mort et sépulture : {a} sur {b} inhumés ailleurs.', {a: String(elsewhere), b: String(R.total)})};
    }
    const burApp = {
        html: () => pane('🪦 Décès et inhumations de ta généalogie', 'Ceux dont on connaît le lieu du décès ET celui de l’inhumation. Jamais un vivant ni une fiche confidentielle.', popField()),
        bind: (box, io) => bindGo(box, async () => { const r = await get5({what: 'burials', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, ([pid, dpl, bpl, d], nm) => nm(dpl) && nm(bpl) && {label: nm(dpl), to: nm(bpl), date: d, name: r.people?.[pid] || '', pid}, {title: i18n('Mort et sépulture'), source: i18n('Source : ta généalogie (décès et inhumations).')});
            if (!s.rows.length) throw new Error(i18n('Personne avec un lieu de décès et un lieu d’inhumation.')); io.apply(s); return pl(s.rows.length, 'personne'); }),
    };
    const BUR_SAMPLE = () => { const out = []; let k = 0; const add = (a, b, n) => { for (let i = 0; i < n; i++) out.push({label: sp(a), to: sp(b), date: String(1850 + k * 3), name: `${['MAZAUD', 'LACOMBE', 'DURAND'][k % 3]} ${k++}`}); };
        add('Tulle', 'Naves', 4); add('Limoges', 'Seilhac', 2); add('Brive', 'Tulle', 1); add('Naves', 'Naves', 6); add('Ussel', 'Meymac', 2); add('Tulle', 'Tulle', 3); return out; };
    P2.add('burialmap', {icon: '🪦', label: 'Mort et sépulture (du lieu du décès au lieu d’inhumation)', render: GC.remember(burialmap), legend: 'bottom', resolve: resolveWith(['label', 'to']),
        grids: [{key: 'rows', label: 'Les personnes (une par ligne)', cols: [C('label', 'Lieu du décès'), C('to', 'Lieu de sépulture'), C('date', 'Date ou année', 'text', {ph: '1850'}), C('name', 'Personne')]}],
        options: [REC, C('only', 'Montrer', 'select', {choices: [['', 'Seulement ceux inhumés ailleurs'], ['all', 'Aussi ceux inhumés sur place (points gris)']]}), C('lineColor', 'Couleur des traits', 'color', {def: '#6b4f3a'}),
            C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['all', 'Tous'], ['none', 'Aucun']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Mort et sépulture'), map: 'fr'}, rows: BUR_SAMPLE()}),
        fromApp: burApp, describe: spec => i18n('Mort et sépulture : {n}.', {n: pl(rows(spec).length, 'personne')})});

    /* ═════════ 🎖 Les soldats sur la carte ═════════ */
    const WARS = [[-9999, 1788, 'Ancien Régime', '#8a6a2f'], [1789, 1815, 'Révolution et Empire', '#2563c9'], [1816, 1869, 'De 1816 à 1869', '#5b6573'], [1870, 1871, 'Guerre de 1870', '#c2611a'], [1872, 1913, 'De 1872 à 1913', '#3a8a8a'],
        [1914, 1919, 'Grande Guerre (1914-1918)', '#b42318'], [1920, 1938, 'Entre-deux-guerres', '#9b5fc0'], [1939, 1945, 'Seconde Guerre mondiale (1939-1945)', '#1f4e79'], [1946, 9999, 'Après 1945', '#4d8a2f']];
    const warOf = y => (y === null ? null : WARS.find(x => y >= x[0] && y <= x[1]) || null);
    /** les parcours : un par soldat, ses étapes dans l'ordre des dates (sans date : à la fin), sa guerre (celle de sa première date) */
    P5.itineraries = pts => { const g = new Map(); pts.forEach(p => { const k = who(p); if (!g.has(k)) g.set(k, {who: k, name: str(p.r.name, 80), steps: []}); g.get(k).steps.push(p); });
        return [...g.values()].map(s => { s.steps.sort((a, b) => (dkey(a.r.date) ?? 9e9) - (dkey(b.r.date) ?? 9e9)); const y = s.steps.map(p => p.y).find(v => v !== null) ?? null; return {...s, year: y, war: warOf(y)}; }).sort((a, b) => (a.year ?? 9e9) - (b.year ?? 9e9)); };
    const SOLD_KINDS = {service: 'service', garnison: 'garnison', bataille: 'bataille', blessure: 'blessure', recrutement: 'recrutement', prisonnier: 'prisonnier', liberation: 'libération du service', 'décoration': 'décoration', 'métier': 'métier de soldat', mort: 'mort à la guerre'};
    function soldiermap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list), war = opt(o, 'war', '');
        let its = P5.itineraries(all.pts); if (war) its = its.filter(s => s.war?.[2] === war || (war === 'none' && !s.war));
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, byPerson = o.color === 'person', colOf = (s, i) => (byPerson ? PAL[i % PAL.length] : s.war?.[3] || '#868e96');
        let svg = `<g data-c2-total="${its.length}"></g>` + F.open;
        its.forEach((s, i) => {
            const c = colOf(s, i), P = []; s.steps.forEach(p => { const q = pr.p(p.lon, p.lat); if (!Number.isFinite(q[0])) return; const last = P[P.length - 1]; if (!last || Math.hypot(last[0] - q[0], last[1] - q[1]) > .5) P.push(q); });
            const jit = ((i % 5) - 2) * 1.4, txt = `${s.name || i18n('Soldat')}${s.war ? ' · ' + i18n(s.war[2]) : ''}\n${s.steps.map(p => `${p.r.date || '?'} · ${p.place} · ${i18n(SOLD_KINDS[p.r.kind] || p.r.kind || 'service')}${p.r.note ? ' (' + str(p.r.note, 60) + ')' : ''}`).join('\n')}`;
            svg += `<g class="p5-sol" data-p5-who="${esc(s.name)}" data-p5-war="${esc(s.war?.[2] || '')}" data-p5-steps="${esc(s.steps.map(p => p.place).join('|'))}"${s.steps[0]?.pid ? ` data-c2-pids="${s.steps[0].pid}"` : ''}>${tip(txt)}`;
            if (P.length > 1) svg += `<path d="M${P.map(([x, y]) => `${r1(x + jit)},${r1(y + jit)}`).join('L')}" fill="none" stroke="${c}" stroke-width="2.2" stroke-opacity=".85" stroke-linejoin="round" stroke-linecap="round"/>`;
            s.steps.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x)) return; const X = x + jit, Y = y + jit;
                svg += p.r.kind === 'mort' ? `<path d="M${r1(X)},${r1(Y - 5)}V${r1(Y + 5)}M${r1(X - 3.5)},${r1(Y - 2)}H${r1(X + 3.5)}" stroke="${c}" stroke-width="2.2" fill="none"/>`
                    : p.r.kind === 'bataille' || p.r.kind === 'blessure' ? `<path d="M${r1(X)},${r1(Y - 4.5)}L${r1(X + 4.5)},${r1(Y)}L${r1(X)},${r1(Y + 4.5)}L${r1(X - 4.5)},${r1(Y)}Z" fill="${c}" stroke="#fff" stroke-width=".8"/>`
                        : `<circle cx="${r1(X)}" cy="${r1(Y)}" r="3.2" fill="${c}" stroke="#fff" stroke-width=".8"/>`; });
            if (o.names !== false && P.length && i < 16) { const [x, y] = P[P.length - 1]; svg += labelOf(x + jit + 6, y + jit, s.name, fs, {fill: c}); }
            svg += '</g>';
        });
        svg += F.close;
        let H = h;
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!all.pts.length) svg += emptyMsg(w, h, fs, 'Prends les soldats de ta généalogie (« Depuis l’app »).');
        const legend = byPerson ? its.slice(0, 12).map((s, i) => ({label: s.name || i18n('Soldat'), color: PAL[i % PAL.length]}))
            : WARS.map(x => ({x, n: its.filter(s => s.war === x).length})).filter(x => x.n).map(({x, n}) => ({label: `${i18n(x[2])} · ${pl(n, 'soldat')}`, color: x[3]})).concat(its.some(s => !s.war) ? [{label: i18n('Sans date'), color: '#868e96'}] : []);
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Les soldats : {a}, {b}.', {a: pl(its.length, 'soldat'), b: pl(all.pts.length, 'étape')})};
    }
    const solApp = {
        html: () => pane('🎖 Les soldats de ta généalogie', 'Ce qui est pris : les événements militaires des fiches (service, régiment, garnison, bataille, matricule), les métiers « soldat » notés par un acte, le bloc Poilu 14-18 (lieux retrouvés dans ta base) et le lieu du décès des « Morts pour la France ». Jamais un vivant ni une fiche confidentielle.', popField()),
        bind: (box, io) => bindGo(box, async () => { const r = await get5({what: 'soldiers', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const S = r.sources || {}, used = i18n('Pris dans : {a} événements militaires, {b} métiers « soldat », {c} lignes du bloc Poilu 14-18, {d} « Morts pour la France ».', {a: String(S.events || 0), b: String(S.occupations || 0), c: String(S.poilu || 0), d: String(S.mpf || 0)});
            const s = fill(io.spec(), r, ([pid, plc, d, kind, note], nm) => nm(plc) && {label: nm(plc), date: d, kind, note: note + (r.units?.[pid]?.length ? (note ? ' · ' : '') + r.units[pid].join(', ') : ''), name: r.people?.[pid] || '', pid}, {title: i18n('Les soldats de la famille'), source: used});
            if (!s.rows.length) throw new Error(i18n('Aucun événement militaire avec un lieu.')); io.apply(s); return used; }),
    };
    const SOL_SAMPLE = () => { const out = []; const add = (name, steps) => steps.forEach(([p, d, kind, note = '']) => out.push({label: sp(p), date: d, kind, note, name}));
        add('Jean MAZAUD', [['Tulle', '1912-10-08', 'recrutement', 'Classe 1912'], ['Limoges', '1913-10-01', 'garnison', '78e RI'], ['Aurillac', '1914-08-05', 'service'], ['Aurillac', '1915-03-02', 'blessure']]);
        add('Pierre LACOMBE', [['Naves', '1868-03-01', 'recrutement'], ['Limoges', '1870-08-10', 'garnison'], ['Egletons', '1871-01-15', 'service']]);
        add('Antoine DURAND', [['Ussel', '1792-09-01', 'recrutement', 'Volontaire'], ['Brive', '1793-04-01', 'service'], ['Argentat', '1796-06-01', 'bataille']]);
        add('Louis MAZAUD', [['Seilhac', '1939-09-02', 'service'], ['Uzerche', '1940-06-14', 'mort', 'Mort pour la France']]); return out; };
    P2.add('soldiermap', {icon: '🎖', label: 'Les soldats sur la carte (le parcours de chacun)', render: GC.remember(soldiermap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les étapes militaires (une par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1914-08-02'}), C('kind', 'Sorte', 'select', {choices: Object.entries(SOLD_KINDS)}), C('note', 'Régiment, note'), C('name', 'Soldat')]}],
        options: [REC, C('color', 'Couleur', 'select', {choices: [['', 'Par guerre ou période'], ['person', 'Une par soldat']]}), C('war', 'Guerre', 'select', {choices: [['', 'Toutes'], ...WARS.map(x => [x[2], x[2]])]}),
            C('names', 'Écrire le nom au bout du parcours', 'check', {def: true}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les soldats de la famille'), map: 'fr', source: i18n('Exemple inventé.')}, rows: SOL_SAMPLE()}),
        fromApp: solApp, describe: spec => i18n('Les soldats : {n}.', {n: pl(rows(spec).length, 'étape')})});

    /* ═════════ 🧵 Toutes les vies d'une famille ═════════ */
    const TAG_RANK = t => (['BIRT', 'CHR', 'BAPM'].includes(t) ? 0 : t === 'DEAT' ? 8 : ['BURI', 'CREM'].includes(t) ? 9 : 4);
    const TAG_WORD = {BIRT: 'naissance', CHR: 'baptême', BAPM: 'baptême', RESI: 'résidence', CENS: 'recensement', OCCU: 'métier', MARR: 'mariage', EMIG: 'départ', IMMI: 'arrivée', NATU: 'naturalisation', EDUC: 'études', GRAD: 'diplôme', RETI: 'retraite', _MILT: 'armée', DEAT: 'décès', BURI: 'sépulture', CREM: 'crémation'};
    /** les chemins de vie : par personne, ses lieux dans l'ordre (naissance d'abord, décès et sépulture à la fin, le reste par date) */
    P5.lifePaths = pts => { const g = new Map(); pts.forEach(p => { const k = who(p); if (!g.has(k)) g.set(k, {who: k, name: str(p.r.name, 80), life: str(p.r.life, 20), steps: []}); g.get(k).steps.push(p); });
        const key = p => { const d = dkey(p.r.date), r = TAG_RANK(p.r.tag); return r === 0 && d === null ? -1 : r >= 8 && d === null ? 9e9 + r : d === null ? 9e9 : d * 10 + (r >= 8 ? r : r === 0 ? 0 : 4); };
        return [...g.values()].map(s => ({...s, steps: s.steps.sort((a, b) => key(a) - key(b)), first: s.steps.map(p => p.y).filter(y => y !== null).sort((a, b) => a - b)[0] ?? null})).sort((a, b) => (a.first ?? 9e9) - (b.first ?? 9e9) || a.name.localeCompare(b.name)); };
    function familylivesmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list), lives = P5.lifePaths(all.pts).slice(0, 40);
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, lab = opt(o, 'labels', '');
        let svg = `<g data-c2-total="${lives.length}"></g>` + F.open;
        lives.forEach((s, i) => {
            const c = PAL[i % PAL.length], jx = ((i % 5) - 2) * 1.6, jy = ((Math.floor(i / 5) % 3) - 1) * 1.6, P = [];
            s.steps.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x)) return; const l = P[P.length - 1]; if (!l || Math.hypot(l[0] - x - jx, l[1] - y - jy) > .5) P.push([x + jx, y + jy, p]); });
            const txt = `${s.name}${s.life ? ' (' + s.life + ')' : ''}\n${s.steps.map(p => `${p.r.date || '?'} · ${i18n(TAG_WORD[p.r.tag] || p.r.tag || '')} · ${p.place}`).join('\n')}`;
            svg += `<g class="p5-life" data-p5-who="${esc(s.name)}" data-p5-steps="${esc(s.steps.map(p => p.place).join('|'))}"${s.steps[0]?.pid ? ` data-c2-pids="${s.steps[0].pid}"` : ''}>${tip(txt)}`;
            if (P.length > 1) svg += `<path d="M${P.map(([x, y]) => `${r1(x)},${r1(y)}`).join('L')}" fill="none" stroke="${c}" stroke-width="2" stroke-opacity=".85" stroke-linejoin="round" stroke-linecap="round"/>`;
            P.forEach(([x, y, p], j) => { svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${j === 0 ? 3.6 : 2.6}" fill="${j === 0 ? '#fff' : c}" stroke="${c}" stroke-width="${j === 0 ? 1.6 : .6}"/>`; if (lab === 'all' && p.y !== null) svg += labelOf(x + 4, y - 5, String(p.y), fs * .8, {fill: c}); });
            if (lab !== 'none' && P.length) { const [x, y] = P[P.length - 1]; svg += labelOf(x + 5, y + 7, str(s.name, 40).split(' ')[0], fs * .85, {fill: c}); }
            svg += '</g>';
        });
        svg += F.close;
        let H = h;
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!all.pts.length) svg += emptyMsg(w, h, fs, 'Prends les vies d’une famille (« Depuis l’app »).');
        return {h: H, svg, legend: lives.map((s, i) => ({label: `${s.name || '?'}${s.life ? ' (' + s.life + ')' : ''}`, color: PAL[i % PAL.length]})), geo: F.geo, desc: i18n('Toutes les vies : {a}, {b}.', {a: pl(lives.length, 'personne'), b: pl(all.pts.length, 'étape')})};
    }
    const SETS = [['siblings', 'Les frères et sœurs de la personne'], ['couple', 'La personne, ses conjoints et ses enfants'], ['desc', 'Ses descendants'], ['list', 'Une de Mes listes']];
    const livesApp = {
        html: () => pane('🧵 Les vies d’une famille', 'Naissance, résidences, mariage, métier, décès : chaque vie dans l’ordre des dates. Jamais un vivant ni une fiche confidentielle.',
            sel('set', 'Qui', SETS) + `<div data-cq-for="siblings couple desc">${personField('cq_root', 'Personne de départ')}</div>`
            + `<div data-cq-for="desc">${sel('gens', 'Générations', [['2', '2'], ['1', '1'], ['3', '3'], ['4', '4']])}</div>`
            + `<div data-cq-for="list"><label>${esc(i18n('La liste'))}<select data-cq="list"></select></label></div>`),
        bind: (box, io) => {
            const sync = () => { const v = val(box, 'set'); box.querySelectorAll('[data-cq-for]').forEach(d => { d.hidden = !d.dataset.cqFor.split(' ').includes(v); }); };
            sync(); box.addEventListener('change', sync); pickerPut(box, 'cq_root', startId());
            A().api('my_lists').then(r => { const s = box.querySelector('[data-cq="list"]'); if (s) s.innerHTML = (r.lists || []).filter(l => ['persons', 'events', 'records'].includes(l.source)).map(l => `<option value="${Number(l.id)}">${esc(l.name)}</option>`).join('') || `<option value="">${esc(i18n('Aucune liste'))}</option>`; }).catch(() => {});
            bindGo(box, async () => { const r = await get5({what: 'lives', set: val(box, 'set'), root: pickedId(box, 'cq_root') || startId(), gens: val(box, 'gens'), list: val(box, 'list')}); if (r.error) throw new Error(r.error);
                const life = pid => { const y = r.years?.[pid] || []; return y[0] || y[1] ? `${y[0] ?? '?'}–${y[1] ?? ''}` : ''; };
                const s = fill(io.spec(), r, ([pid, plc, d, tag], nm) => nm(plc) && {label: nm(plc), date: d, tag, name: r.people?.[pid] || '', pid, life: life(pid)}, {title: r.root?.name ? i18n('Les vies autour de {name}', {name: r.root.name}) : i18n('Les vies d’une famille'), source: i18n('Source : ta généalogie (naissances, résidences, mariages, métiers, décès).')});
                if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(new Set(s.rows.map(x => x.pid)).size, 'personne'); });
        },
    };
    const LIVES_SAMPLE = () => { const out = []; const add = (name, life, steps) => steps.forEach(([p, d, tag]) => out.push({label: sp(p), date: d, tag, name, life}));
        add('Jean MAZAUD', '1820–1890', [['Naves', '1820-03-02', 'BIRT'], ['Tulle', '1845-06-10', 'MARR'], ['Tulle', '1851', 'CENS'], ['Brive', '1872', 'RESI'], ['Brive', '1890-11-04', 'DEAT']]);
        add('Marie MAZAUD', '1823–1901', [['Naves', '1823-07-15', 'BIRT'], ['Seilhac', '1848-02-01', 'MARR'], ['Uzerche', '1866', 'CENS'], ['Limoges', '1901-01-20', 'DEAT']]);
        add('Pierre MAZAUD', '1826–1870', [['Naves', '1826-12-01', 'BIRT'], ['Meymac', '1856', 'RESI'], ['Ussel', '1870-05-05', 'DEAT']]);
        add('Anne MAZAUD', '1830–1912', [['Naves', '1830-04-22', 'BIRT'], ['Gimel', '1855-09-12', 'MARR'], ['Argentat', '1912-02-02', 'DEAT']]); return out; };
    P2.add('familylivesmap', {icon: '🧵', label: 'Toutes les vies d’une famille (un chemin par personne)', render: GC.remember(familylivesmap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les étapes des vies (une par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1850'}), C('tag', 'Étape', 'select', {choices: [['BIRT', 'naissance'], ['RESI', 'résidence'], ['MARR', 'mariage'], ['OCCU', 'métier'], ['DEAT', 'décès'], ['BURI', 'sépulture']]}), C('name', 'Personne'), C('life', 'Dates de vie', 'text', {ph: '1820–1890'})]}],
        options: [REC, C('labels', 'Écrire', 'select', {choices: [['', 'Le prénom au bout du chemin'], ['all', 'Aussi l’année de chaque étape'], ['none', 'Rien']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les vies d’une famille'), map: 'fr'}, rows: LIVES_SAMPLE()}),
        fromApp: livesApp, describe: spec => i18n('Toutes les vies : {n}.', {n: pl(rows(spec).length, 'étape')})});

    /* ═════════ 🧩 Les quartiers d'ascendance ═════════ */
    /** le quartier d'un numéro Sosa : 0 à n − 1 (n = 4, 8 ou 16), -1 s'il est plus près que ces ancêtres */
    P5.quarterOf = (s, n) => { s = Math.floor(Number(s)); n = [4, 8, 16].includes(Number(n)) ? Number(n) : 4; if (!(s >= n)) return -1; const g = Math.floor(Math.log2(s)), k = Math.log2(n); return (s >> (g - k)) - n; };
    const QNAMES4 = ['Grand-père paternel', 'Grand-mère paternelle', 'Grand-père maternel', 'Grand-mère maternelle'];
    const quarterCount = spec => (Number(spec.o?.n) === 16 || Number(spec.o?.n) === 8 ? Number(spec.o.n) : 4);
    const qLabel = (spec, q) => { const n = quarterCount(spec), g = (Array.isArray(spec.groups) ? spec.groups : [])[q] || {}; const base = n === 4 ? i18n(QNAMES4[q]) : i18n('Sosa {n}', {n: String(n + q)}); return g.who ? `${base} (${str(g.who, 60)})` : base; };
    /** par lieu : les quartiers présents et combien de personnes de chacun */
    P5.quarterPlaces = (pts, n) => { const g = new Map(); pts.forEach(p => { const q = Math.floor(num(p.r.q)); if (!(q >= 0 && q < n)) return; const k = `${r2(p.lon)}|${r2(p.lat)}`; let x = g.get(k); if (!x) g.set(k, x = {p, by: new Map()}); if (!x.by.has(q)) x.by.set(q, new Set()); x.by.get(q).add(who(p)); }); return [...g.values()]; };
    function quartersmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const n = quarterCount(spec), all = locate(spec, B0.list), cols = n === 4 ? [PAL16[0], PAL16[2], PAL16[4], PAL16[6]] : n === 8 ? [0, 2, 4, 6, 8, 10, 12, 14].map(i => PAL16[i]) : PAL16;
        const list = P5.quarterPlaces(all.pts, n), tot = x => [...x.by.values()].reduce((a, s) => a + s.size, 0), maxN = Math.max(1, ...list.map(tot));
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, rMax = clamp(w / 34, 5, 24) * clamp(num(o.dotSize) || 1, .3, 3);
        let svg = `<g data-c2-total="${all.pts.length}"></g>` + F.open;
        list.sort((a, b) => tot(b) - tot(a)).forEach((x, i) => {
            const [cx, cy] = pr.p(x.p.lon, x.p.lat); if (!Number.isFinite(cx)) return;
            const t = tot(x), rr = o.size === 'same' ? rMax * .5 : Math.max(3.5, rMax * Math.sqrt(t / maxN)), parts = [...x.by].sort((a, b) => a[0] - b[0]);
            const label = `${x.p.place} : ${parts.map(([q, s]) => `${qLabel(spec, q)} ${s.size}`).join(', ')}`;
            svg += `<g class="p5-q" data-p5-place="${esc(x.p.place)}" data-p5-q="${parts.map(([q]) => q).join(',')}">${tip(label)}`;
            if (parts.length === 1) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${cols[parts[0][0]]}" fill-opacity=".9" stroke="#fff" stroke-width="1"/>`;
            else { let a0 = -Math.PI / 2; parts.forEach(([q, s]) => { const a1 = a0 + Math.PI * 2 * s.size / t; svg += `<path d="${slice(cx, cy, rr, a0, a1)}" fill="${cols[q]}" stroke="#fff" stroke-width=".8"/>`; a0 = a1; }); svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="none" stroke="#1d1d1f" stroke-width="1"/>`; }
            if (o.placeLabels !== 'none' && (o.placeLabels === 'all' || i < 10)) svg += labelOf(cx + rr + 3, cy, x.p.place, fs);
            svg += '</g>';
        });
        svg += F.close;
        let H = h;
        const mixed = list.filter(x => x.by.size > 1).length;
        if (list.length) { svg += sumLine(w, H, fs, i18n('{a} · {b} où plusieurs quartiers se rencontrent', {a: pl(list.length, 'lieu', 'lieux'), b: String(mixed)})); H += fs * 1.8; }
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!all.pts.length) svg += emptyMsg(w, h, fs, 'Choisis une personne de départ (« Depuis l’app »).');
        const legend = Array.from({length: n}, (_, q) => ({label: `${qLabel(spec, q)} · ${pl(list.filter(x => x.by.has(q)).length, 'lieu', 'lieux')}`, color: cols[q]}));
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Les {n} quartiers d’ascendance : {a}.', {n: String(n), a: pl(list.length, 'lieu', 'lieux')})};
    }
    const qApp = {
        html: () => pane('🧩 Les quartiers d’ascendance', 'Chaque ancêtre choisi a sa couleur ; les lieux de ses propres ancêtres prennent cette couleur. Jamais un vivant ni une fiche confidentielle.',
            personField('cq_root', 'Personne de départ') + sel('n', 'Combien de quartiers', [['4', '4 (les grands-parents)'], ['8', '8 (les arrière-grands-parents)'], ['16', '16']]) + sel('gens', 'Générations', [['10', '10'], ['6', '6'], ['8', '8'], ['14', '14']])),
        bind: (box, io) => { pickerPut(box, 'cq_root', startId());
            bindGo(box, async () => { const r = await get5({what: 'quarters', root: pickedId(box, 'cq_root') || startId(), n: val(box, 'n'), gens: val(box, 'gens')}); if (r.error) throw new Error(r.error);
                const s = fill(io.spec(), r, ([pid, plc, d, tag, q], nm) => nm(plc) && {label: nm(plc), date: d, q, tag, name: r.people?.[pid] || '', pid}, {n: String(r.n || 4), title: r.root?.name ? i18n('Les quartiers de {name}', {name: r.root.name}) : i18n('Les quartiers d’ascendance'), source: i18n('Source : ta généalogie (naissances, mariages, décès, résidences des ancêtres).')});
                s.groups = (r.groups || []).map(g => ({sosa: g.sosa, who: g.who || ''}));
                if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'événement'); }); },
    };
    const Q_SAMPLE = () => { const out = []; const add = (q, places, fam) => places.forEach((p, i) => out.push({label: sp(p), date: String(1700 + i * 17 + q * 5), q, name: `${fam} ${q}-${i}`}));
        add(0, ['Naves', 'Naves', 'Tulle', 'Chameyrat', 'Seilhac'], 'MAZAUD'); add(1, ['Laguenne', 'Tulle', 'Gimel', 'Gimel'], 'LACOMBE'); add(2, ['Meymac', 'Ussel', 'Egletons', 'Treignac'], 'DURAND'); add(3, ['Brive', 'Uzerche', 'Tulle', 'Argentat'], 'VIALLE'); return out; };
    P2.add('quartersmap', {icon: '🧩', label: 'Les quartiers d’ascendance (4, 8 ou 16 couleurs)', render: GC.remember(quartersmap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les événements des ancêtres (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1750'}), C('q', 'Quartier (0, 1, 2…)', 'number'), C('name', 'Personne')]},
            {key: 'groups', label: 'Les ancêtres des quartiers (dans l’ordre)', cols: [C('who', 'Ancêtre')]}],
        options: [REC, C('n', 'Combien de quartiers', 'select', {choices: [['4', '4 (les grands-parents)'], ['8', '8 (les arrière-grands-parents)'], ['16', '16']]}), C('size', 'Taille', 'select', {choices: [['', 'Nombre de personnes'], ['same', 'Tous pareils']]}),
            C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['all', 'Tous'], ['none', 'Aucun']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les quartiers d’ascendance'), map: 'fr', n: '4'}, groups: [{who: 'Antoine MAZAUD'}, {who: 'Jeanne LACOMBE'}, {who: 'Louis DURAND'}, {who: 'Anne VIALLE'}], rows: Q_SAMPLE()}),
        fromApp: qApp, describe: spec => i18n('Les quartiers d’ascendance : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ ✍️ Savait signer ═════════ */
    /** {yes, no, unk, share} : share = part de ceux qui ont signé parmi ceux dont on sait (NaN si on ne sait rien) */
    P5.signShare = list => { let yes = 0, no = 0, unk = 0; list.forEach(p => { const v = String(p.r ? p.r.signed : p.signed ?? '').trim(); if (v === '1') yes++; else if (v === '0') no++; else unk++; }); return {yes, no, unk, share: yes + no ? yes / (yes + no) : NaN}; };
    const signStep = spec => (spec.o?.tmode === 'all' ? 0 : spec.o?.tmode === 'century' ? 100 : 50);
    const SIGN_YES = '#2f7d4f', SIGN_NO = '#c2611a';
    function signmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list), st = signStep(spec), at = st ? atOf(o, st) : null, role = opt(o, 'who', ''), by = o.zoneBy === 'dep' ? 'dep' : '';
        const pts = all.pts.filter(p => (!role || p.r.role === role) && (at === null || (p.y !== null && p.y >= at && p.y < at + st)));
        const zs = [...zonesOf(B0, pts, by).values()].map(z => ({...z, s: P5.signShare(z.list)})).sort((a, b) => b.list.length - a.list.length);
        const stops = [SIGN_NO, '#f2e6c9', SIGN_YES], hid = 'p5h' + (++seq), byId = new Map(zs.map(z => [z.key, z]));
        const zTip = z => `${z.name} : ${Number.isFinite(z.s.share) ? i18n('{p} % ont signé', {p: fmt(Math.round(z.s.share * 100))}) + ' · ' : ''}${i18n('{a} ont signé, {b} non, {c} on ne sait pas', {a: String(z.s.yes), b: String(z.s.no), c: String(z.s.unk)})}`;
        const F = by === 'dep' ? frameDep(spec, W, fs, all.pts.map(p => [p.lon, p.lat]), z => { const x = byId.get(z.id); return x ? {fill: Number.isFinite(x.s.share) ? GC.rampAt(stops, x.s.share) : `url(#${hid})`, title: zTip(x)} : {fill: color(o.zoneColor, GC.LAND), title: ''}; }) : frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat]));
        if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...zs.map(z => z.list.length)), rMax = clamp(w / 30, 6, 26) * clamp(num(o.dotSize) || 1, .3, 3);
        let svg = `<g data-c2-total="${pts.length}"></g>` + hatchDef(hid) + F.open;
        zs.forEach((z, i) => {
            const [cx, cy] = pr.p(z.lon, z.lat); if (!Number.isFinite(cx)) return;
            const known = z.s.yes + z.s.no, rr = Math.max(4, rMax * Math.sqrt(z.list.length / maxN));
            svg += `<g class="p5-sign" data-p5-zone="${esc(z.name)}" data-p5-share="${Number.isFinite(z.s.share) ? r2(z.s.share) : ''}" data-p5-yes="${z.s.yes}" data-p5-no="${z.s.no}" data-p5-unk="${z.s.unk}">${tip(zTip(z))}`;
            if (by !== 'dep') {
                if (!known) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="url(#${hid})" stroke="${HATCH}" stroke-width="1"/>`;
                else { const a1 = -Math.PI / 2 + Math.PI * 2 * z.s.share; svg += z.s.share >= 1 || z.s.share <= 0 ? `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${z.s.share >= 1 ? SIGN_YES : SIGN_NO}" stroke="#fff" stroke-width="1"/>` : `<path d="${slice(cx, cy, rr, -Math.PI / 2, a1)}" fill="${SIGN_YES}" stroke="#fff" stroke-width=".8"/><path d="${slice(cx, cy, rr, a1, Math.PI * 1.5)}" fill="${SIGN_NO}" stroke="#fff" stroke-width=".8"/>`;
                    if (z.s.unk) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr + 2.2)}" fill="none" stroke="${HATCH}" stroke-width="1.6" stroke-dasharray="2 2"/>`; }
            }
            if (known) svg += T(by === 'dep' ? cx : cx + rr + 3, by === 'dep' ? cy : cy - fs * .55, `${fmt(Math.round(z.s.share * 100))} %`, {anchor: by === 'dep' ? 'middle' : 'start', size: clamp(fs * .8, 7, 14), weight: 700, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'});
            if (by !== 'dep' && o.placeLabels !== 'none' && (o.placeLabels === 'all' || i < 10)) svg += labelOf(cx + rr + 3, cy + (known ? fs * .55 : 0), z.name, fs * .9);
            svg += '</g>';
        });
        const word = st && at !== null ? periodWord(at, st) : '';
        if (word && !Number.isFinite(o.__year)) svg += title(word, fs);
        svg += F.close;
        let H = h; const S = P5.signShare(pts);
        if (pts.length) { svg += sumLine(w, H, fs, Number.isFinite(S.share) ? i18n('{p} % ont signé ({a} sur {b}) · {c} sans réponse', {p: fmt(Math.round(S.share * 100)), a: String(S.yes), b: String(S.yes + S.no), c: String(S.unk)}) : i18n('On ne sait pas qui a signé ({n}).', {n: String(S.unk)})); H += fs * 1.8; }
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!all.pts.length) svg += emptyMsg(w, h, fs, 'Prends les signatures de ta généalogie (« Depuis l’app »).');
        else if (!pts.length) svg += emptyMsg(w, h, fs, word ? i18n('Aucun acte au {when}.', {when: word}) : 'Aucun acte pour ce choix.');
        return {h: H, svg, legend: [{label: i18n('A signé'), color: SIGN_YES}, {label: i18n('N’a pas signé'), color: SIGN_NO}, {label: `▨ ${i18n('On ne sait pas')}`, color: '#d9d4ca'}], geo: F.geo,
            desc: Number.isFinite(S.share) ? i18n('Savait signer : {p} % sur {n}.', {p: fmt(Math.round(S.share * 100)), n: pl(S.yes + S.no, 'personne')}) : i18n('Savait signer : on ne sait pas.')};
    }
    const signApp = {
        html: () => pane('✍️ Les signatures de ta généalogie', 'Celles notées dans les actes (« a signé », « ne sait pas signer ») : époux, épouses, témoins, comme dans « Savoir signer ». Un mariage sans réponse compte comme « on ne sait pas ». Jamais un vivant ni une fiche confidentielle.', popField()),
        bind: (box, io) => bindGo(box, async () => { const r = await get5({what: 'signers', ...popQ(box)}); if (r.error) throw new Error(r.error);
            if (r.none) throw new Error(i18n('Ta base ne note pas encore les signatures.'));
            const s = fill(io.spec(), r, ([pid, plc, d, sg, role], nm, zn) => nm(plc) && {label: nm(plc), date: d, signed: sg === null ? '' : String(sg), role, name: r.people?.[pid] || '', pid, zone: zn(plc)}, {title: i18n('Qui savait signer'), source: i18n('Source : ta généalogie (signatures notées dans les actes).'), time: {...(io.spec().o?.time || {}), show: true, step: 50}});
            if (!s.rows.length) throw new Error(i18n('Aucun acte avec un lieu.')); io.apply(s); const S = P5.signShare(s.rows.map(x => ({signed: x.signed}))); return i18n('{a} ont signé, {b} non, {c} on ne sait pas', {a: String(S.yes), b: String(S.no), c: String(S.unk)}); }),
    };
    const SIGN_SAMPLE = () => { const out = []; let k = 0; const add = (p, y, yes, no, unk) => { [[yes, '1'], [no, '0'], [unk, '']].forEach(([n, v]) => { for (let i = 0; i < n; i++) out.push({label: sp(p), date: String(y + (k % 40)), signed: v, role: ['h', 'f', 'w'][k % 3], name: `${['MAZAUD', 'LACOMBE', 'DURAND'][k % 3]} ${k++}`, zone: zoneOfSample(p)}); }); };
        add('Tulle', 1800, 6, 2, 1); add('Naves', 1800, 2, 6, 0); add('Seilhac', 1800, 1, 4, 0); add('Meymac', 1810, 0, 0, 3); add('Limoges', 1800, 7, 1, 0); add('Brive', 1820, 4, 3, 2); return out; };
    P2.add('signmap', {icon: '✍️', label: 'Savait signer (par zone et par période)', render: GC.remember(signmap), legend: 'bottom', resolve: resolveWith(['label']), time: timeOf(50, {stepOf: signStep}),
        grids: [{key: 'rows', label: 'Les personnes des actes (une par ligne)', cols: [C('label', 'Lieu de l’acte'), C('date', 'Date ou année', 'text', {ph: '1820'}), C('signed', 'A signé', 'select', {choices: [['1', 'oui'], ['0', 'non'], ['', 'on ne sait pas']]}), C('role', 'Qui', 'select', {choices: [['h', 'Époux'], ['f', 'Épouse'], ['w', 'Témoin']]}), C('name', 'Personne')]}],
        options: [REC, C('tmode', 'Temps', 'select', {choices: [['', '▶ Par demi-siècle'], ['century', '▶ Par siècle'], ['all', 'Toutes les époques ensemble']]}), C('at', 'Période montrée (une année ; vide = toutes)', 'text', {ph: '1800', when: s => s.o?.tmode !== 'all'}),
            ZONE_OPT, C('who', 'Qui', 'select', {choices: [['', 'Tout le monde'], ['h', 'Les époux'], ['f', 'Les épouses'], ['w', 'Les témoins']]}), C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}),
            C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['all', 'Tous'], ['none', 'Aucun']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Qui savait signer'), map: 'fr', tmode: 'all', time: {show: true, step: 50}}, rows: SIGN_SAMPLE()}),
        fromApp: signApp, describe: spec => i18n('Savait signer : {n}.', {n: pl(rows(spec).length, 'personne')})});

    /* ═════════ 🔤 Carte typographique ═════════ */
    const EVG = {BIRT: 'b', CHR: 'b', BAPM: 'b', b: 'b', MARR: 'm', m: 'm', DEAT: 'd', BURI: 'd', CREM: 'd', d: 'd', RESI: 'r', CENS: 'r', r: 'r'};
    const EVC = {b: ['Naissances', '#2f7d4f'], m: ['Mariages', '#c2611a'], d: ['Décès', '#5b6573'], r: ['Résidences et recensements', '#2563c9']};
    /** pose les noms du plus gros au plus petit, sans chevauchement : items [{x, y, w, h}] → les mêmes avec {X, Y, shown} (centre du texte) */
    P5.layoutLabels = (items, W, H, pad = 1.5) => { const placed = [];
        const hit = (x, y, w, h) => x - w / 2 < 0 || x + w / 2 > W || y - h / 2 < 0 || y + h / 2 > H || placed.some(b => Math.abs(b.X - x) * 2 < b.w + w + pad * 2 && Math.abs(b.Y - y) * 2 < b.h + h + pad * 2);
        return items.map(it => { const {x, y, w, h} = it, d = [[0, 0], [0, -h], [0, h], [w / 2 + 4, 0], [-w / 2 - 4, 0], [w / 2 + 4, -h * .8], [-w / 2 - 4, -h * .8], [w / 2 + 4, h * .8], [-w / 2 - 4, h * .8], [0, -h * 1.8], [0, h * 1.8], [w * .3, -h * 1.4], [-w * .3, -h * 1.4], [w * .3, h * 1.4], [-w * .3, h * 1.4], [w + 6, 0], [-w - 6, 0], [0, -h * 2.6], [0, h * 2.6]];
            for (const [dx, dy] of d) if (!hit(x + dx, y + dy, w, h)) { const b = {...it, X: x + dx, Y: y + dy, shown: true}; placed.push(b); return b; }
            return {...it, shown: false}; }); };
    function typomap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list), g = new Map();
        all.pts.forEach(p => { const k = `${r2(p.lon)}|${r2(p.lat)}`; let x = g.get(k); if (!x) g.set(k, x = {p, n: 0, by: {b: 0, m: 0, d: 0, r: 0}}); const c = Math.max(1, Math.round(num(p.r.n) || 1)); x.n += c; const e = EVG[str(p.r.tag, 6)] || 'r'; x.by[e] += c; });
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat]), null, o.base !== 'map'); if (F.wait) return F.wait;
        const {pr, w, h} = F, list = [...g.values()].sort((a, b) => b.n - a.n || a.p.place.localeCompare(b.p.place)).slice(0, 400), maxN = Math.max(1, ...list.map(x => x.n));
        const smin = clamp(fs * .62, 6, 12) * clamp(num(o.textSize) || 1, .4, 3), smax = clamp(w / 13, 14, 72) * clamp(num(o.textSize) || 1, .4, 3), lin = o.scale === 'lin';
        const sizeOf = n => smin + (smax - smin) * (lin ? (n - 1) / Math.max(1, maxN - 1) : Math.sqrt((n - 1) / Math.max(1, maxN - 1)));
        const items = list.map(x => { const [px, py] = pr.p(x.p.lon, x.p.lat), s = sizeOf(x.n), dom = Object.entries(x.by).sort((a, b) => b[1] - a[1])[0][0]; return {x: px, y: py, w: textW(x.p.place, s) * 1.04, h: s * 1.05, size: s, text: x.p.place, n: x.n, dom, by: x.by}; }).filter(it => Number.isFinite(it.x));
        const laid = P5.layoutLabels(items, w, h), one = o.colorBy === 'one', fc = color(o.textColor, '#1d1d1f');
        let svg = `<g data-c2-total="${all.pts.length}"></g>` + F.open;
        laid.forEach(it => { if (!it.shown) return; const c = one ? fc : EVC[it.dom][1], t = `${it.text} : ${pl(it.n, 'événement')} (${Object.entries(it.by).filter(e => e[1]).map(([k, v]) => `${i18n(EVC[k][0])} ${v}`).join(', ')})`;
            if (o.dots !== false && (Math.abs(it.X - it.x) > .5 || Math.abs(it.Y - it.y) > .5)) svg += `<circle cx="${r1(it.x)}" cy="${r1(it.y)}" r="1.6" fill="${c}" fill-opacity=".7"/>`;
            svg += `<text class="p5-typo" data-p5-n="${it.n}" data-p5-w="${r1(it.w)}" data-p5-h="${r1(it.h)}" x="${r1(it.X)}" y="${r1(it.Y)}" font-size="${r2(it.size)}" text-anchor="middle" dominant-baseline="middle" font-weight="${it.size > smin * 2 ? 800 : 600}" fill="${c}" stroke="rgba(255,255,255,.8)" stroke-width="${r2(it.size / 7)}" stroke-linejoin="round" paint-order="stroke">${tip(t)}${esc(it.text)}</text>`; });
        svg += F.close;
        let H = h; const hidden = laid.filter(x => !x.shown).length;
        if (list.length) { svg += sumLine(w, H, fs, i18n('{a} écrits · {b} cachés faute de place', {a: pl(laid.length - hidden, 'lieu', 'lieux'), b: String(hidden)})); H += fs * 1.8; }
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!all.pts.length) svg += emptyMsg(w, h, fs, 'Prends les événements de ton arbre (« Depuis l’app »).');
        const legend = one ? [] : Object.entries(EVC).filter(([k]) => list.some(x => x.by[k])).map(([k, [l, c]]) => ({label: i18n(l), color: c}));
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Carte typographique : {a}, {b}.', {a: pl(list.length, 'lieu', 'lieux'), b: pl(all.pts.length, 'événement')})};
    }
    const EVS = [['births', 'Naissances'], ['marriages', 'Mariages'], ['deaths', 'Décès'], ['residences', 'Résidences et recensements']];
    const evApp = (head, help, extra, t) => ({
        html: () => pane(head, help, popField() + `<fieldset><legend>${esc(i18n('Événements'))}</legend><div class="cq-checks">${EVS.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" data-cq="ev" value="${k}" checked> ${esc(i18n(l))}</label>`).join('')}</div></fieldset>`),
        bind: (box, io) => bindGo(box, async () => { const ev = [...box.querySelectorAll('[data-cq="ev"]:checked')].map(x => x.value).join(',') || 'births';
            const r = await get5({what: 'events', ev, ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, ([, plc, d, tag], nm, zn) => nm(plc) && {label: nm(plc), date: d, tag, zone: zn(plc)}, {title: i18n(t), source: i18n('Source : ta généalogie (événements situés).'), ...extra(io.spec(), ev)});
            if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'événement'); }),
    });
    const EV_SAMPLE = () => { const out = []; const W8 = {Tulle: 40, Naves: 26, Brive: 22, Seilhac: 12, Meymac: 9, Ussel: 8, Chameyrat: 6, Laguenne: 5, Gimel: 4, Egletons: 4, Uzerche: 3, Limoges: 7, Aurillac: 2, Périgueux: 2, Argentat: 3, Treignac: 2};
        let k = 0; Object.entries(W8).forEach(([p, n]) => { for (let i = 0; i < n; i++, k++) { const tag = ['BIRT', 'BIRT', 'MARR', 'DEAT', 'RESI', 'MARR', 'DEAT'][(k + p.length * (i % 3)) % 7], m = tag === 'MARR' ? [1, 2, 5, 6, 7, 9, 10, 11, 1, 2, 6, 11][k % 12] : tag === 'BIRT' ? [1, 2, 3, 3, 4, 5, 9, 10, 11, 12][k % 10] : (k % 12) + 1;
            out.push({label: sp(p), date: `${1750 + (k * 7) % 150}-${String(m).padStart(2, '0')}-${String(1 + k % 27).padStart(2, '0')}`, tag, zone: zoneOfSample(p)}); } }); return out; };
    P2.add('typomap', {icon: '🔤', label: 'Carte typographique (les noms des lieux, à leur taille)', render: GC.remember(typomap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('tag', 'Sorte', 'select', {choices: [['b', 'Naissance'], ['m', 'Mariage'], ['d', 'Décès'], ['r', 'Résidence']]}), C('n', 'Combien (vide = 1)', 'number'), C('date', 'Date ou année', 'text', {ph: '1850'})]}],
        options: [REC, C('base', 'Fond', 'select', {choices: [['', 'Sans fond de carte (les noms seuls)'], ['map', 'Avec le fond de carte']]}), C('scale', 'Taille des noms', 'select', {choices: [['', 'Racine du nombre (les petits restent lisibles)'], ['lin', 'Proportionnelle au nombre']]}),
            C('colorBy', 'Couleur', 'select', {choices: [['', 'Selon la sorte d’événement la plus fréquente'], ['one', 'Une seule couleur']]}), C('textColor', 'Couleur du texte', 'color', {def: '#1d1d1f', when: s => s.o?.colorBy === 'one'}),
            C('textSize', 'Taille du texte', 'range', {min: .4, max: 3, step: .1, def: 1}), C('dots', 'Un point au vrai lieu quand le nom est décalé', 'check', {def: true}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les lieux de la famille'), map: 'fr'}, rows: EV_SAMPLE()}),
        fromApp: evApp('🔤 Les lieux de ta généalogie', 'Chaque lieu est écrit d’autant plus gros qu’il s’y passe d’événements. Jamais un vivant ni une fiche confidentielle.', () => ({}), 'Les lieux de la famille'),
        describe: spec => i18n('Carte typographique : {n}.', {n: pl(rows(spec).length, 'événement')}),
        // 🎞 Studio d'animation (contrat en tête de heritage-anim-render.js) : les noms grandissent ou rapetissent
        animParams: [{key: 'textSize', label: 'Taille du texte', min: .4, max: 3, step: .05, default: 1, get: s => clamp(num(s.o?.textSize) || 1, .4, 3), apply: (s, v) => ({...s, o: {...(s.o || {}), textSize: v}})}]});

    /* ═════════ 🏚 Les communes disparues ═════════ */
    const INSEE_URL = 'https://www.insee.fr/fr/information/2560452';
    const GONE_SOURCE = () => i18n('Source : historique des communes depuis 1943, INSEE (Code officiel géographique, Licence Ouverte 2.0) ↗ {url}', {url: 'insee.fr/fr/information/2560452'});
    function lostcommunesmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const at = placer(spec, B0.list), items = rows(spec).map(r => ({r, a: at(r.label), b: at(r.to)})).filter(x => x.a), unknown = rows(spec).filter(r => !at(r.label) && str(r.label)).map(r => str(r.label, 40)).slice(0, 30);
        const F = frame(spec, W, fs, items.flatMap(x => [x.a, x.b].filter(Boolean).map(p => [p[0], p[1]]))); if (F.wait) return F.wait;
        const {pr, w, h} = F, GONE = '#a5552a', NOW = '#2563c9', mid = 'p5m' + (++seq);
        let svg = `<g data-c2-total="${items.length}"></g>` + F.open + `<defs><marker id="${mid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L10,5L0,10z" fill="${NOW}"/></marker></defs>`;
        const nows = new Map();
        items.forEach((x, i) => {
            const [x1, y1] = pr.p(x.a[0], x.a[1]); if (!Number.isFinite(x1)) return;
            const ren = x.r.kind === 'rename', when = x.r.date ? dateLong(x.r.date) : '', to = x.b ? x.b[2] : str(x.r.to, 80);
            const t = ren ? i18n('{a} s’appelle aujourd’hui {b} (depuis le {when})', {a: x.a[2], b: to, when}) : i18n('{a} : rattachée à {b} le {when} ({how})', {a: x.a[2], b: to, when, how: i18n(str(x.r.mod, 60) || 'fusion')}) + (x.r.as ? ' · ' + i18n('commune {as}', {as: i18n(x.r.as)}) : '');
            if (x.b && !ren) { const [x2, y2] = pr.p(x.b[0], x.b[1]); if (Number.isFinite(x2) && Math.hypot(x2 - x1, y2 - y1) > 6) svg += `<path class="p5-gone-l" d="${curve(x1, y1, x2, y2, .12)}" fill="none" stroke="${NOW}" stroke-width="1.3" stroke-dasharray="4 3" stroke-opacity=".8" marker-end="url(#${mid})"/>`; if (Number.isFinite(x2)) nows.set(fold(x.b[2]), [x2, y2, x.b[2]]); }
            svg += `<g class="p5-gone" data-p5-old="${esc(x.a[2])}" data-p5-now="${esc(to)}" data-p5-date="${esc(x.r.date || '')}" data-p5-kind="${esc(x.r.kind || 'gone')}">${tip(t + (num(x.r.n) ? ' · ' + pl(num(x.r.n), 'événement') : ''))}`
                + (ren ? `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="5" fill="#fff" stroke="${GONE}" stroke-width="2"/>` : `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="5.5" fill="#fff" stroke="${GONE}" stroke-width="1.6" stroke-dasharray="2 1.5"/><path d="M${r1(x1 - 3)},${r1(y1 - 3)}L${r1(x1 + 3)},${r1(y1 + 3)}M${r1(x1 + 3)},${r1(y1 - 3)}L${r1(x1 - 3)},${r1(y1 + 3)}" stroke="${GONE}" stroke-width="1.6"/>`);
            if (o.placeLabels !== 'none' && (o.placeLabels === 'all' || i < 16)) svg += labelOf(x1 + 8, y1 - 5, x.a[2], fs, {fill: GONE}) + (when ? T(x1 + 8, y1 + fs * .55, ren ? `→ ${to}` : when.replace(/^\D*(\d{4}).*$/, '$1'), {size: clamp(fs * .6, 6, 11), fill: '#555', halo: 'rgba(255,255,255,.85)'}) : '');
            svg += '</g>';
        });
        nows.forEach(([x, y, n]) => { svg += `<rect class="p5-gone-now" x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8" fill="${NOW}" stroke="#fff" stroke-width=".8">${tip(`${n} : ${i18n('commune d’aujourd’hui')}`)}</rect>` + (o.placeLabels !== 'none' ? labelOf(x + 7, y + 7, n, fs * .9, {fill: NOW}) : ''); });
        svg += F.close;
        let H = h;
        if (o.table !== false && items.length) {
            const max = Math.round(optN(o, 'tableMax', 8, 1, 40)), fs2 = fs * .82;
            items.slice(0, max).forEach((x, i) => { const ren = x.r.kind === 'rename', to = x.b ? x.b[2] : str(x.r.to, 80);
                svg += T(0, H + fs2 * (1.2 + i * 1.45), `${ren ? '✎' : '✕'} ${x.a[2]} → ${to}${x.r.date ? ' · ' + dateLong(x.r.date) : ''}${!ren && x.r.mod ? ' · ' + i18n(str(x.r.mod, 60)) : ''}`, {size: fs2, fill: ren ? '#1d1d1f' : GONE}); });
            H += fs2 * (1.45 * Math.min(max, items.length) + .6);
            if (items.length > max) { svg += T(0, H + fs2 * .5, i18n('… et {n} de plus', {n: String(items.length - max)}), {size: fs2, fill: '#555'}); H += fs2 * 1.4; }
        }
        if (unknown.length && o.showMissing !== false) { svg += missing(unknown, H, fs, spec); H += fs * 1.5; }
        if (spec.installed === false) svg += emptyMsg(w, h, fs, 'L’historique des communes de l’INSEE n’est pas là : rien n’est montré.');
        else if (!rows(spec).length) svg += emptyMsg(w, h, fs, Number(spec.checked) > 0 ? 'Aucun de tes lieux n’a disparu ni changé de nom depuis 1943 (d’après l’INSEE).' : 'Cherche les communes disparues parmi tes lieux (« Depuis l’app »).');
        const gone = items.filter(x => x.r.kind !== 'rename').length;
        return {h: H, svg, legend: [{label: i18n('Commune disparue (fusionnée)'), color: GONE}, {label: i18n('Ancien nom (renommée)'), color: '#f3d9c9'}, {label: i18n('Commune d’aujourd’hui'), color: NOW}], geo: F.geo,
            desc: i18n('Communes disparues : {a} disparues, {b} renommées.', {a: String(gone), b: String(items.length - gone)})};
    }
    const goneApp = {
        html: () => pane('🏚 Les communes disparues de ta généalogie', 'Tes lieux comparés à l’historique officiel des communes de l’INSEE (depuis 1943, livré avec l’app, rien n’est téléchargé). Ce que l’INSEE ne connaît pas n’est pas montré : rien n’est deviné.',
            popField() + `<p class="muted"><a href="${INSEE_URL}" target="_blank" rel="noopener">↗ ${esc(i18n('La source : l’historique des communes (INSEE)'))}</a></p>`),
        bind: (box, io) => bindGo(box, async () => { const r = await get5({what: 'gone', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = io.spec(); s.places = {}; s.installed = r.installed !== false; s.checked = Number(r.checked) || 0;
            const lbl = (n, la, lo) => (la !== null && la !== undefined && lo !== null && lo !== undefined ? `${n} ${la}, ${lo}` : n);
            s.rows = (r.items || []).map(x => ({label: lbl(x.name, x.lat, x.lon), to: lbl(x.now_name, x.now_lat, x.now_lon), date: x.date || '', kind: x.kind, mod: x.mod || '', as: x.as || '', n: x.n || 0, code: x.code, now: x.now_code}));
            s.o = {...(s.o || {}), map: s.o?.map || 'fr', title: i18n('Les communes disparues de la famille'), source: GONE_SOURCE()};
            io.apply(s);
            if (!s.installed) return i18n('L’historique des communes de l’INSEE n’est pas là.');
            return i18n('{a} vérifiés · {b} disparus ou renommés', {a: pl(s.checked, 'lieu', 'lieux'), b: String(s.rows.length)}); }),
    };
    const ll = (n, la, lo) => `${n} ${la}, ${lo}`;
    const GONE_SAMPLE = () => { const cn = 'création de commune nouvelle', lsa = ll('Laguenne-sur-Avalouze', 45.242, 1.781), asd = ll('Argentat-sur-Dordogne', 45.0928, 1.9381);
        return [{label: ll('Saint-Bonnet-Avalouze', 45.2549, 1.8344), to: lsa, date: '2019-01-01', kind: 'gone', mod: cn, as: 'déléguée', n: 6}, {label: ll('Laguenne', 45.242, 1.781), to: lsa, date: '2019-01-01', kind: 'rename', mod: cn, n: 9},
            {label: ll('Monceaux-sur-Dordogne', 45.0886, 1.9256), to: asd, date: '2019-01-01', kind: 'gone', mod: cn, as: 'déléguée', n: 4}, {label: ll('Argentat', 45.0928, 1.9381), to: asd, date: '2019-01-01', kind: 'rename', mod: cn, n: 3}]; };
    P2.add('lostcommunesmap', {icon: '🏚', label: 'Les communes disparues (fusionnées ou renommées)', render: GC.remember(lostcommunesmap), legend: 'bottom', resolve: resolveWith(['label', 'to']),
        grids: [{key: 'rows', label: 'Les communes (une par ligne)', cols: [C('label', 'Ancienne commune'), C('to', 'Commune d’aujourd’hui'), C('date', 'Date du changement', 'text', {ph: '1973-01-01'}), C('kind', 'Changement', 'select', {choices: [['gone', 'Disparue (fusion)'], ['rename', 'Nouveau nom']]}), C('mod', 'Comment')]}],
        options: [REC, C('table', 'Le tableau sous la carte', 'check', {def: true}), C('tableMax', 'Combien de lignes', 'number', {min: 1, max: 40, def: 8, when: s => s.o?.table !== false}),
            C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['all', 'Tous'], ['none', 'Aucun']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les communes disparues de la famille'), map: 'fr', source: i18n('Exemple inventé.')}, rows: GONE_SAMPLE()}),
        fromApp: goneApp, describe: spec => i18n('Communes disparues : {n}.', {n: String(rows(spec).length)})});

    /* ═════════ 🌸 Saisons ═════════ */
    const SEASON = m => (m === 12 || m <= 2 ? ['Hiver', '#4a7fb5'] : m <= 5 ? ['Printemps', '#5fa55a'] : m <= 8 ? ['Été', '#e0a526'] : ['Automne', '#c2611a']);
    const SEV = {'': ['b', 'Naissances'], marriages: ['m', 'Mariages'], deaths: ['d', 'Décès']};
    /** 12 nombres (janvier → décembre) : les événements dont le mois est connu */
    P5.monthsOf = list => { const m = Array(12).fill(0); list.forEach(p => { const k = monthOf(p.r ? p.r.date : p.date); if (k) m[k - 1]++; }); return m; };
    const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
    function rose(cx, cy, R, m, opts = {}) {
        const max = Math.max(1, ...m); let s = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(R)}" fill="#ffffffb3" stroke="#8a8f98" stroke-width=".6"/>`;
        m.forEach((c, i) => { if (!c) return; const a0 = -Math.PI / 2 + i * Math.PI / 6 + .03, a1 = a0 + Math.PI / 6 - .06, r = Math.max(1.5, R * Math.sqrt(c / max)); s += `<path class="p5-wedge" data-p5-m="${i + 1}" data-p5-c="${c}" d="${slice(cx, cy, r, a0, a1)}" fill="${SEASON(i + 1)[1]}"/>`; });
        if (opts.church) [2, 11].forEach(i => { const a0 = -Math.PI / 2 + i * Math.PI / 6, a1 = a0 + Math.PI / 6, R2 = R + 2.2; s += `<path data-p5-church="${i + 1}" d="M${r1(cx + R2 * Math.cos(a0))},${r1(cy + R2 * Math.sin(a0))}A${r1(R2)},${r1(R2)} 0 0,1 ${r1(cx + R2 * Math.cos(a1))},${r1(cy + R2 * Math.sin(a1))}" fill="none" stroke="#5b3a1e" stroke-width="2.4"/>`; });
        if (opts.letters) LETTERS.forEach((l, i) => { const a = -Math.PI / 2 + (i + .5) * Math.PI / 6; s += T(cx + (R + 7) * Math.cos(a), cy + (R + 7) * Math.sin(a), l, {anchor: 'middle', size: 7.5, fill: '#444'}); });
        return s;
    }
    function seasonsmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        // « Ce qui est compté » une mesure du catalogue commun (heritage-diagram-options.js, MAPS) : toutes ses lignes, sa date avec le mois
        const ms = o.__mesure?.ev, [g0, word] = ms ? ['*', ms.label || ''] : SEV[o.ev] || SEV[''], all = locate(spec, B0.list), by = o.zoneBy === 'dep' ? 'dep' : '', min = Math.round(optN(o, 'minN', 12, 1, 500));
        const ofKind = p => g0 === '*' || (EVG[str(p.r.tag, 6)] || '') === g0;
        const pts = all.pts.filter(p => ofKind(p) && monthOf(p.r.date));
        const zs = [...zonesOf(B0, pts, by).values()].map(z => ({...z, m: P5.monthsOf(z.list)})).filter(z => z.list.length >= min).sort((a, b) => b.list.length - a.list.length).slice(0, Math.round(optN(o, 'maxZones', 25, 1, 80)));
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, maxT = Math.max(1, ...zs.map(z => z.list.length)), Rmax = clamp(w / 16, 12, 48) * clamp(num(o.dotSize) || 1, .3, 3), church = g0 === 'm';
        let svg = `<g data-c2-total="${pts.length}"></g>` + F.open;
        const XY = zs.map(z => pr.p(z.lon, z.lat));
        [...zs].reverse().forEach(z => { const [cx, cy] = pr.p(z.lon, z.lat); if (!Number.isFinite(cx)) return; const nn = Math.min(Infinity, ...XY.filter(q => Number.isFinite(q[0]) && (q[0] !== cx || q[1] !== cy)).map(q => Math.hypot(q[0] - cx, q[1] - cy))); // deux roses voisines ne se cachent pas
            const R = Math.min(Rmax * (o.size === 'same' ? .7 : .45 + .55 * Math.sqrt(z.list.length / maxT)), Math.max(9, nn * .5));
            svg += `<g class="p5-rose" data-p5-zone="${esc(z.name)}" data-p5-total="${z.list.length}" data-p5-months="${z.m.join(',')}">${tip(`${z.name} : ${pl(z.list.length, 'événement')}\n${z.m.map((c, i) => `${LETTERS[i]} ${c}`).join(' · ')}`)}${rose(cx, cy, R, z.m, {church})}</g>`;
            if (o.placeLabels !== 'none') svg += labelOf(cx, cy + R + fs * .7, z.name, fs * .85, {anchor: 'middle'}); });
        if (zs.length && o.key !== false) { const R = clamp(w / 22, 14, 30), kx = R + 14, ky = h - R - 14; svg += `<g class="p5-key"><rect x="${r1(kx - R - 12)}" y="${r1(ky - R - 12)}" width="${r1(2 * R + 24)}" height="${r1(2 * R + 24)}" rx="6" fill="#ffffffd9" stroke="#c8cdd3" stroke-width=".6"/>${rose(kx, ky, R, P5.monthsOf(pts), {church, letters: true})}</g>`; }
        svg += F.close;
        let H = h; const skipped = all.pts.filter(p => ofKind(p) && !monthOf(p.r.date)).length;
        if (all.pts.length) { svg += sumLine(w, H, fs, i18n('{a} · {b} roses (au moins {min} événements) · {c} sans mois connu', {a: `${ms ? word : i18n(word)} : ${pts.length}`, b: String(zs.length), min: String(min), c: String(skipped)})); H += fs * 1.8; }
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!all.pts.length) svg += emptyMsg(w, h, fs, 'Prends les événements de ton arbre (« Depuis l’app »).');
        else if (!zs.length) svg += emptyMsg(w, h, fs, i18n('Pas assez d’événements par zone (au moins {n}).', {n: String(min)}));
        const legend = [['Hiver', '#4a7fb5'], ['Printemps', '#5fa55a'], ['Été', '#e0a526'], ['Automne', '#c2611a']].map(([l, c]) => ({label: i18n(l), color: c}));
        if (church) legend.push({label: i18n('Trait foncé : Carême (≈ mars) et Avent (décembre)'), color: '#5b3a1e', type: 'line', width: 2.4});
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Saisons des {what} : {n}, {z}.', {what: (ms ? word : i18n(word)).toLowerCase(), n: pl(pts.length, 'événement'), z: pl(zs.length, 'zone')})};
    }
    P2.add('seasonsmap', {icon: '🌸', label: 'Saisons (une rose des 12 mois par zone)', render: GC.remember(seasonsmap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date (avec le mois)', 'text', {ph: '1850-03-12'}), C('tag', 'Sorte', 'select', {choices: [['b', 'Naissance'], ['m', 'Mariage'], ['d', 'Décès']]})]}],
        options: [REC, C('ev', 'Quels événements', 'select', {choices: [['', 'Les naissances'], ['marriages', 'Les mariages (Carême, Avent, moissons)'], ['deaths', 'Les décès']]}), ZONE_OPT,
            C('minN', 'Une rose à partir de', 'number', {min: 1, max: 500, def: 12, unit: i18n('événements')}), C('maxZones', 'Au plus', 'number', {min: 1, max: 80, def: 25, unit: i18n('roses')}),
            C('size', 'Taille des roses', 'select', {choices: [['', 'Selon le nombre d’événements'], ['same', 'Toutes pareilles']]}), C('key', 'La rose modèle (les mois) dans un coin', 'check', {def: true}), C('dotSize', 'Taille des roses', 'range', {min: .3, max: 3, step: .1, def: 1}),
            C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['none', 'Aucun']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les saisons de la famille'), map: 'fr', ev: 'marriages', minN: 3}, rows: EV_SAMPLE()}),
        fromApp: evApp('🌸 Les saisons de ta généalogie', 'Le mois de chaque naissance, mariage ou décès, zone par zone. Seulement les dates avec le mois. Jamais un vivant ni une fiche confidentielle.', (sp, ev) => ({ev: ev === 'marriages' ? 'marriages' : ev === 'deaths' ? 'deaths' : ev === 'births' ? '' : sp.o?.ev || ''}), 'Les saisons de la famille'),
        describe: spec => i18n('Saisons : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ 〰️ Lignes de crête ═════════ */
    /** les lignes : n lignes horizontales, la hauteur de chaque bosse suit la densité des points proches (0 à 1) */
    P5.ridgeLines = (P, w, h, n = 36, cols = 140, smooth = 1) => {
        const gap = h / (n + 1), sx = Math.max(2, w / 70 * smooth), sy = gap * .9, out = []; let max = 0;
        for (let i = 0; i < n; i++) { const y0 = gap * (i + 1), d = new Float64Array(cols + 1);
            for (let j = 0; j <= cols; j++) { const x = w * j / cols; let s = 0; for (const [px, py] of P) { const dy = py - y0; if (Math.abs(dy) > sy * 3.5) continue; const dx = px - x; if (Math.abs(dx) > sx * 3.5) continue; s += Math.exp(-dx * dx / (2 * sx * sx) - dy * dy / (2 * sy * sy)); } d[j] = s; if (s > max) max = s; }
            out.push({y0, d}); }
        out.forEach(l => { for (let j = 0; j < l.d.length; j++) l.d[j] = max ? Math.sqrt(l.d[j] / max) : 0; }); // racine : les petits villages se voient aussi
        return {lines: out, gap};
    };
    function ridgemap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list), F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat]), null, o.base !== 'map'); if (F.wait) return F.wait;
        const {pr, w, h} = F, n = Math.round(optN(o, 'lines', 36, 8, 120)), dark = o.style === 'dark', bg = dark ? '#111111' : '#ffffff', fg = dark ? '#f2f2f2' : '#1d1d1f';
        const P = all.pts.map(p => pr.p(p.lon, p.lat)).filter(q => Number.isFinite(q[0])), R = P5.ridgeLines(P, w, h, n, 140, clamp(num(o.smooth) || 1, .3, 4)), amp = R.gap * clamp(num(o.amp) || 2.5, .5, 10);
        const see = !F.plain && !dark; // un fond de carte choisi : les lignes ne le cachent pas
        let svg = `<g data-c2-total="${all.pts.length}"></g>` + F.open + (dark ? `<rect width="${r1(w)}" height="${r1(h)}" fill="${bg}"/>` : '');
        R.lines.forEach(l => { const pts = Array.from(l.d, (v, j) => [w * j / (l.d.length - 1), l.y0 - amp * v]); const line = 'M' + pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join('L');
            svg += `<path class="p5-ridge" d="${line}L${r1(w)},${r1(l.y0 + 1.5)}L0,${r1(l.y0 + 1.5)}Z" fill="${see ? 'none' : bg}" stroke="none"/><path d="${line}" fill="none" stroke="${fg}" stroke-width="${r2(clamp(num(o.lineWidth) || 1.1, .3, 4))}" stroke-linejoin="round"/>`; });
        svg += F.close;
        let H = h;
        if (all.unknown.length && o.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        if (!all.pts.length) svg += emptyMsg(w, h, fs, 'Prends les événements de ton arbre (« Depuis l’app »).');
        return {h: H, svg, legend: [], geo: F.geo, desc: i18n('Lignes de crête : {n} lignes, {b}.', {n: String(n), b: pl(all.pts.length, 'événement')})};
    }
    P2.add('ridgemap', {icon: '〰️', label: 'Lignes de crête (la densité en lignes, façon « Joy Division »)', render: GC.remember(ridgemap), noLegend: true, resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1850'})]}],
        options: [REC, C('lines', 'Nombre de lignes', 'range', {min: 8, max: 120, step: 1, def: 36}), C('amp', 'Hauteur des bosses', 'range', {min: .5, max: 10, step: .5, def: 2.5}), C('smooth', 'Lissage', 'range', {min: .3, max: 4, step: .1, def: 1}),
            C('style', 'Style', 'select', {choices: [['', 'Clair (traits noirs sur blanc)'], ['dark', 'Sombre (traits blancs sur noir)']]}), C('base', 'Fond', 'select', {choices: [['', 'Sans fond de carte (les lignes seules)'], ['map', 'Avec le fond de carte']]}),
            C('lineWidth', 'Épaisseur des traits', 'range', {min: .3, max: 4, step: .1, def: 1.1}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les lieux de la famille en lignes de crête'), map: 'fr', lines: 28}, rows: EV_SAMPLE()}),
        fromApp: evApp('〰️ Les événements de ta généalogie', 'Chaque ligne se soulève là où il y a beaucoup d’événements. Jamais un vivant ni une fiche confidentielle.', () => ({}), 'Les lieux de la famille en lignes de crête'),
        describe: spec => i18n('Lignes de crête : {n}.', {n: pl(rows(spec).length, 'événement')}),
        // 🎞 Studio d'animation : les bosses se soulèvent (hauteur 0,5 → 10)
        animParams: [{key: 'amp', label: 'Hauteur des bosses', min: .5, max: 10, step: .1, default: 2.5, get: s => clamp(num(s.o?.amp) || 2.5, .5, 10), apply: (s, v) => ({...s, o: {...(s.o || {}), amp: v}})}]});

    /* ═════════ « Graphique » : des points de départ tout prêts pour « Depuis l'app » (heritage-diagram-graphique.js, chargé après) ═════════ */
    const POPS = [['Toute ma base', {'[data-cq="pop"]': 'all'}], ['Mes ancêtres', {'[data-cq="pop"]': 'anc'}], ['Ma branche paternelle (côté père)', {'[data-cq="pop"]': 'pat'}], ['Ma branche maternelle (côté mère)', {'[data-cq="pop"]': 'mat'}]];
    const ALL_EV = ['births', 'marriages', 'deaths', 'residences'];
    const EVSETS = [['Tous les événements', {'[data-cq="ev"]': ALL_EV, '[data-cq="pop"]': 'all'}], ['Les naissances', {'[data-cq="ev"]': ['births'], '[data-cq="pop"]': 'all'}], ['Mes ancêtres', {'[data-cq="ev"]': ALL_EV, '[data-cq="pop"]': 'anc'}]];
    const PRESETS = {firstnamemap: POPS, longevitymap: POPS, burialmap: POPS, soldiermap: POPS, signmap: POPS, lostcommunesmap: POPS, typomap: EVSETS, ridgemap: EVSETS,
        seasonsmap: [['Les naissances', {'[data-cq="ev"]': ['births']}], ['Les mariages (Carême, Avent, moissons)', {'[data-cq="ev"]': ['marriages']}], ['Les décès', {'[data-cq="ev"]': ['deaths']}],
            // « Ce qui est compté » : une mesure du catalogue commun (heritage-diagram-options.js, MAPS : la date avec le mois)
            ['Les enfants morts avant 5 ans (mois du décès)', {'@what': 'p_infant'}], ['Les naissances de mes ancêtres', {'@what': 'p_anc'}], ['Les naissances des filles', {'@what': 'p_women'}],
            ['Les contrats de mariage', {'@what': 'ev_marc'}], ['Les recensements', {'@what': 'ev_cens'}], ['Les départs (naissance ici, décès ailleurs)', {'@what': 'mv_dep'}]],
        familylivesmap: [['Les frères et sœurs de la personne', {'[data-cq="set"]': 'siblings'}], ['La personne, ses conjoints et ses enfants', {'[data-cq="set"]': 'couple'}], ['Ses descendants sur 2 générations', {'[data-cq="set"]': 'desc', '[data-cq="gens"]': '2'}], ['Ses descendants sur 3 générations', {'[data-cq="set"]': 'desc', '[data-cq="gens"]': '3'}]],
        quartersmap: [['4 (les grands-parents)', {'[data-cq="n"]': '4'}], ['8 (les arrière-grands-parents)', {'[data-cq="n"]': '8'}], ['16 quartiers', {'[data-cq="n"]': '16'}]]};
    function presets() { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v; }); }
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets); // déjà chargé, ou à la fin du chargement de la page

    ext.diagramCartesPlus5 = {PRESETS, presets, P5, dkey, monthOf, firstOf, textW, KINDS: ['firstnamemap', 'longevitymap', 'burialmap', 'soldiermap', 'familylivesmap', 'quartersmap', 'signmap', 'typomap', 'lostcommunesmap', 'seasonsmap', 'ridgemap']};
})();
