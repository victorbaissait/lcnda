/* LCNDA — 🗺️ Cartes en plus (vague 7), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes :
 *  ⁘ dotdensity   — Semis de points : chaque zone reçoit round(nombre / N) points, posés au hasard (toujours le même hasard)
 *                   À L'INTÉRIEUR de la zone, une couleur par sorte d'événement ; légende « 1 point = N » ;
 *  ◎ contourmap   — Courbes de niveau : la densité des lieux d'événements (noyau de Gauss sur une grille), puis des courbes
 *                   fermées (marching squares) aux niveaux qui entourent 25 %, 50 %, 75 %, 90 % des événements ; bandes colorées ;
 *  🌡 surfacemap   — Surface lissée : une valeur par lieu (âge au décès, âge au mariage, part qui savait signer, enfants par couple)
 *                   devinée entre les points (pondération par l'inverse de la distance), sur les terres seulement, près des points :
 *                   une estimation, dite comme telle ;
 *  ▦ minichartmap — Petits graphiques sur la carte : par lieu ou par zone, une courbe (par décennie), des barres (par siècle)
 *                   ou un camembert (sortes d'événements), tous à la même taille et à la même échelle, sans se chevaucher ;
 *  △ ternarymap   — Carte à trois chiffres : chaque zone a la couleur du mélange de trois parts (naissances / mariages / décès, ou
 *                   côté père / côté mère / les deux), avec le triangle des couleurs en légende ;
 *  ⬡ voronoimap   — Zones d'influence (Voronoï / Thiessen) : autour de chaque lieu de la famille, la zone plus proche de lui que
 *                   de tout autre, coupée au bord des terres, colorée par nom de famille, par côté ou par sorte d'événement ;
 *  ⚑ hotspotmap   — Plus présent qu'attendu : par département, les événements de la famille comparés à ce qu'on attendrait
 *                   d'après la population du recensement le plus proche (Statistique générale de la France, 1801-1921 :
 *                   assets/data/tn2-sgf-recensements.json.gz, chargé par ext.diagramCartesPlus3 s'il est là), rapport et écart
 *                   (loi de Poisson, seul ou avec les départements voisins) ; hachuré « pas de chiffre de population ».
 * Fonds, projections (spec.o.proj, GC.fitProj), cadrages : ceux des cartes de Graphiques (ext.diagramCartes) ; le 🗺 fond choisi
 * dans ⚙️ Personnaliser passe par GC.drawBase. Données de l'app : api.php?action=cartes_plus7 (lib/cartes_plus7.php) et
 * cartes_plus5 (âges, signatures) — jamais un vivant ni une fiche confidentielle (filtrés côté serveur). Lecture seule, rien
 * en ligne. Test : tests/test-diagramme-cartes-plus7.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, DR = ext.diagramRender; if (!P2 || !DR?.KINDS) return;
    const {T, esc, num, clamp, r1, r2, fmt, rows, str, C, pl, tip, pidsAttr, opt, optN, KM, bases, locate, missing, emptyMsg, slice,
        placesOf, keepUnplaced, pane: pane0, bindGo, sel, val, startId, mapOpts, COMMON, REC, i18n, A, GC, color} = P2.H;
    const pane = (...a) => { presets(); return pane0(...a); }; // le menu « Graphique » connaît nos points de départ
    const get5 = q => A().api('cartes_plus5', q), get7 = q => A().api('cartes_plus7', q);
    const textW = (s, f) => (DR.textW ? DR.textW(s, f) : String(s ?? '').length * f * .55);
    let seq = 0;
    const uid = p => p + (++seq).toString(36);
    const P7 = {}; // les calculs, pour les essais

    /* ═════════ Outils ═════════ */
    const hex = c => { const m = String(c).match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [136, 136, 136]; };
    const toHex = a => '#' + a.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
    const HATCH = '#9b9488';
    const hatchDef = id => `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#f3f0ea"/><line x1="0" y1="0" x2="0" y2="6" stroke="${HATCH}" stroke-width="2.2"/></pattern></defs>`;
    /** un hasard qui redonne toujours la même suite pour la même graine (mulberry32) */
    P7.rng = seed => { let a = 0; for (const ch of String(seed)) a = (Math.imul(a ^ ch.codePointAt(0), 2654435761) + 0x9e3779b9) >>> 0; a = a || 1;
        return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const tight = pts => { let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity; pts.forEach(p => { w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); });
        if (!Number.isFinite(w)) return null; const dx = Math.max(.12, (e - w) * .2), dy = Math.max(.08, (n - s) * .2);
        return [clamp(w - dx, -180, 180), clamp(s - dy, -85, 85), clamp(e + dx, -180, 180), clamp(n + dy, -85, 85)]; };
    /** des lignes de texte coupées à la largeur (notes sous la carte : rien ne déborde à 390 px) */
    const wrap = (s, maxW, size) => { const out = []; let cur = ''; String(s ?? '').split(/\s+/).filter(Boolean).forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && textW(t, size) > maxW) { out.push(cur); cur = wd; } else cur = t; }); if (cur) out.push(cur); return out; };
    const para = (y, s, W, size, extra = {}) => { const L = wrap(s, W - 2, size); return {svg: L.map((l, i) => T(0, y + size * .75 + i * size * 1.3, l, {size, fill: 'currentColor', ...extra})).join(''), h: L.length * size * 1.3 + size * .5}; };

    /** les zones : départements, régions (France) ou pays (Europe) */
    const LVL = {dep: ['fr', 'dep', 'fr-departements'], reg: ['fr', 'reg', 'fr-regions'], pays: ['eu', 'pays', 'monde-50m']};
    const lvlOf = o => (LVL[o.zoneLevel] ? o.zoneLevel : 'dep');
    const ZLVL = C('zoneLevel', 'Zones', 'select', {choices: [['', 'Les départements (France)'], ['reg', 'Les régions (France)'], ['pays', 'Les pays (Europe)']]});
    const normDep = z => { const s = String(z ?? '').trim().toUpperCase(); return /^\d$/.test(s) ? '0' + s : /^(\d\d|2A|2B|97\d)$/.test(s) ? s : ''; };
    const zMemo = new Map();
    /** la zone sous un point (département donné par l'app d'abord ; sinon le tracé) */
    function zoneFinder(lvl) {
        const id = LVL[lvl][2], base = GC.loaded(id); if (!base) return () => null;
        const byId = new Map(base.zones.map(z => [String(z.id), z]));
        return p => {
            if (lvl === 'dep') { const c = normDep(p.r?.zone); if (c && byId.get(c)) return byId.get(c); }
            const k = `${id}|${r2(p.lon * 20)}|${r2(p.lat * 20)}`; if (zMemo.has(k)) return zMemo.get(k);
            let z = null; for (const zz of base.zones) { if (p.lon < zz.bbox[0] || p.lon > zz.bbox[2] || p.lat < zz.bbox[1] || p.lat > zz.bbox[3]) continue; if (GC.inZone(zz, p.lon, p.lat)) { z = zz; break; } }
            zMemo.set(k, z); if (zMemo.size > 20000) zMemo.delete(zMemo.keys().next().value); return z;
        };
    }
    /** le fond cadré sur ces points (le 🗺 fond de ⚙️ Personnaliser s'applique : GC.drawBase) ; lvl : les zones dessinées */
    function frame(spec, W, fs, pts, fillOf = null, lvl = '') {
        const o0 = spec.o || {}, o = lvl ? {...o0, map: LVL[lvl][0], level: LVL[lvl][1]} : o0, M = GC.MAPS[GC.mapOf(o)];
        const auto = (!o.frame || o.frame === '') && o.fit !== false && pts.length ? tight(pts) : null;
        const view = GC.viewOf(o, auto || M.view), baseId = GC.baseIdOf(o, view), ctxId = GC.ctxIdOf(o, baseId, view);
        const wait = GC.needBases(spec, W, [baseId, ctxId]); if (wait) return {wait};
        const base = GC.loaded(baseId), ctx = ctxId ? GC.loaded(ctxId) : null, id = uid('cq7');
        // 🧭 la projection : celle choisie dans ⚙️ Personnaliser (spec.o.proj, centre, rotation : GC.projOf), sinon l'automatique — GC.fitProj
        const pr = GC.fitProj(typeof GC.projOf === 'function' ? GC.projOf(o, view) : o.proj && o.proj !== 'auto' ? o.proj : GC.autoProj(view), view, W, clamp(num(o.height) || 2400, 120, 3000), !num(o.height)); pr.allOutre = true;
        const land = color(o.zoneColor, GC.LAND);
        const B = GC.drawBase({...spec, o: {...o, borderColor: o.borderColor || '#cfcabe'}}, base, ctx, pr, W, pr.h, fillOf || (() => ({fill: land, title: ''})), id);
        const landD = B.zones.filter(x => !x.z.outre || lvl === 'pays').map(x => x.d).join('');
        const close = `<text x="${r1(W - 4)}" y="${r1(pr.h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#555" fill-opacity=".85">${esc(GC.attrOf(base, ctx))}</text><rect data-geo-hit="1" width="${r1(W)}" height="${r1(pr.h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`;
        return {pr, w: W, h: pr.h, uid: id, base, B, landClip: `<defs><clipPath id="${id}L"><path d="${landD}"/></clipPath></defs>`, landRef: `url(#${id}L)`,
            open: `<g data-geo-map="${id}">${B.svg}<g clip-path="url(#${id}c)">`, close: '</g>' + close, geo: {uid: id, pr, w: W, h: pr.h}};
    }
    /** les fonds utiles chargés avant de dessiner (keys : les colonnes qui portent un lieu ; zones : celles du réglage « Zones ») */
    const resolveWith = (keys, zones = false) => async spec => {
        const s = await GC.resolve(spec), o0 = s.o || {}, lv = zones ? lvlOf(o0) : '', o = lv ? {...o0, map: LVL[lv][0], level: LVL[lv][1]} : o0, pre = GC.viewOf(o), b0 = GC.baseIdOf(o, pre);
        await Promise.all([b0, GC.ctxIdOf(o, b0, pre), 'monde-110m', 'fr-departements', lv ? LVL[lv][2] : ''].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        const list = [GC.loaded(b0), GC.loaded('monde-110m')].filter(Boolean), pts = [];
        rows(s).forEach(r => keys.forEach(k => { const p = GC.placeOf(s, str(r[k], 120), list); if (p) pts.push([p[0], p[1]]); }));
        if (pts.length && !o.frame && o.fit !== false) { const v = tight(pts), b = GC.baseIdOf(o, v); await Promise.all([b, GC.ctxIdOf(o, b, v)].filter(Boolean).map(id => GC.load(id).catch(() => {}))); }
        return s;
    };
    const needZones = (spec, W, lvl) => GC.needBases(spec, W, [LVL[lvl][2]]);
    const sumLine = (w, y, fs, s) => { const L = wrap(s, w - 4, fs * .85); return {svg: L.map((l, i) => T(w / 2, y + fs * .9 + i * fs * 1.15, l, {anchor: 'middle', size: fs * .85, weight: 600})).join(''), h: fs * .6 + L.length * fs * 1.15 + fs * .3}; };
    /** le bas commun : résumé, note, lieux sans position */
    function foot(F, spec, fs, all, parts) {
        let svg = '', H = F.h;
        parts.forEach(([kind, s]) => { if (!s) return; const r = kind === 'sum' ? sumLine(F.w, H, fs, s) : para(H + fs * .3, s, F.w, fs * .75); svg += r.svg; H += r.h + (kind === 'sum' ? 0 : fs * .3); });
        if (all.unknown.length && spec.o?.showMissing !== false) { svg += missing(all.unknown, H, fs, spec); H += fs * 1.5; }
        return {svg, h: H};
    }

    /* ── les sortes d'événements ── */
    const EVG = {BIRT: 'b', CHR: 'b', BAPM: 'b', b: 'b', n: 'b', MARR: 'm', m: 'm', DEAT: 'd', BURI: 'd', CREM: 'd', d: 'd', RESI: 'r', CENS: 'r', r: 'r'};
    const EVC = {b: ['Naissances', '#2f9e44'], m: ['Mariages', '#e8590c'], d: ['Décès', '#495057'], r: ['Résidences et recensements', '#1c7ed6'], o: ['Autres événements', '#ae3ec9']};
    const evOf = r => EVG[str(r.tag, 6)] || EVG[str(r.tag, 6).toUpperCase()] || 'o';
    const yearOfRow = r => { const m = String(r.date ?? r.year ?? '').match(/-?\d{3,4}/); return m ? Number(m[0]) : null; };

    /* ═════════ « Depuis l'app » ═════════ */
    function fill(s, r, map, extra = {}) {
        const names = placesOf(s, r.places || {});
        s.rows = (r.rows || []).map(e => map(e, id => (id ? names.get(id) || '' : ''), id => (id ? (r.places?.[id] || [])[1] || '' : ''))).filter(Boolean).slice(0, 60000);
        keepUnplaced(s, r.unplaced);
        s.o = {...(s.o || {}), map: s.o?.map || 'fr', ...extra};
        return s;
    }
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    const popField = () => sel('pop', 'Qui', POP);
    const popQ = box => ({pop: val(box, 'pop'), root: startId()});
    const EVS = [['births', 'Naissances'], ['marriages', 'Mariages'], ['deaths', 'Décès'], ['residences', 'Résidences et recensements']];
    const evChecks = (on = EVS.map(x => x[0])) => `<fieldset><legend>${esc(i18n('Événements'))}</legend><div class="cq-checks">${EVS.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" data-cq="ev" value="${k}"${on.includes(k) ? ' checked' : ''}> ${esc(i18n(l))}</label>`).join('')}</div></fieldset>`;
    const evRow = r => ([pid, plc, d, tag, surname, side], nm, zn) => nm(plc) && {label: nm(plc), date: d, tag, surname: surname || '', side: side || '', pid, zone: zn(plc)};
    /** un panneau « événements de ta généalogie » : qui, quels événements, et ce qu'on règle en plus */
    const evApp = (head, help, title, extra = () => ({}), more = '') => ({
        html: () => pane(head, help, popField() + more + evChecks()),
        bind: (box, io) => bindGo(box, async () => { const ev = [...box.querySelectorAll('[data-cq="ev"]:checked')].map(x => x.value).join(',') || 'births';
            const r = await get7({what: 'events', ev, ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, evRow(r), {title: i18n(title), source: i18n('Source : ta généalogie (événements situés).'), ...extra(box, io.spec())});
            if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'événement'); }),
    });

    /* ── les exemples : familles inventées MAZAUD, LACOMBE, DURAND, BESSE ── */
    const SP = {Tulle: [45.2694, 1.768, '19', 40], Naves: [45.3118, 1.7521, '19', 26], Seilhac: [45.3667, 1.7167, '19', 12], Meymac: [45.5361, 2.1464, '19', 9], Ussel: [45.548, 2.31, '19', 8], Brive: [45.159, 1.533, '19', 22],
        Egletons: [45.4064, 2.0458, '19', 5], Uzerche: [45.4247, 1.5636, '19', 4], Argentat: [45.0928, 1.9381, '19', 4], Limoges: [45.8336, 1.2611, '87', 14], Aurillac: [44.9264, 2.4397, '15', 6], Périgueux: [45.1846, .7214, '24', 5],
        Guéret: [46.1714, 1.8717, '23', 4], 'Clermont-Ferrand': [45.7772, 3.087, '63', 5], Cahors: [44.4475, 1.4419, '46', 3], Paris: [48.8566, 2.3522, '75', 8], Bordeaux: [44.8378, -.5792, '33', 3]};
    const sp = n => `${n} ${SP[n][0]}, ${SP[n][1]}`;
    const NAMES = ['MAZAUD', 'LACOMBE', 'DURAND', 'BESSE'];
    const FAR = ['Paris', 'Bordeaux', 'Clermont-Ferrand'];
    const EV_SAMPLE = (far = false) => { const out = []; let k = 0;
        Object.entries(SP).forEach(([p, v]) => { if (!far && FAR.includes(p)) return; for (let i = 0; i < v[3]; i++, k++) { const tag = ['BIRT', 'BIRT', 'MARR', 'DEAT', 'RESI', 'BIRT', 'DEAT'][(k + p.length * (i % 3)) % 7];
            const y = 1760 + ((k * 37 + p.length * 11) % 150), surname = NAMES[(p.length + (i % 3 === 0 ? 1 : 0)) % NAMES.length], side = ['p', 'p', 'm', 'b', 'm'][(p.length + i) % 5];
            out.push({label: sp(p), date: `${y}-${String(1 + k % 12).padStart(2, '0')}-${String(1 + k % 27).padStart(2, '0')}`, tag, surname, side, name: `${surname} ${k}`, zone: v[2]}); } });
        return out; };
    const EV_GRID = [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1850'}),
        C('tag', 'Sorte', 'select', {choices: [['BIRT', 'Naissance'], ['MARR', 'Mariage'], ['DEAT', 'Décès'], ['RESI', 'Résidence']]}), C('surname', 'Nom de famille'), C('side', 'Côté', 'select', {choices: [['', '—'], ['p', 'Côté père'], ['m', 'Côté mère'], ['b', 'Les deux']]}), C('name', 'Personne')]}];
    const zoneOpts = mapOpts.filter(x => !['map', 'country'].includes(x.k));

    /* ═════════ ⁘ Semis de points ═════════ */
    const NICE = [1, 2, 5];
    /** « 1 point = N » : N rond (1, 2, 5, 10…) pour que la carte garde au plus ~target points */
    P7.autoUnit = (total, target = 800) => { if (total <= target) return 1; const raw = total / target; let p = 10 ** Math.floor(Math.log10(raw)); for (;;) { for (const m of NICE) if (m * p >= raw) return m * p; p *= 10; } };
    /** les points d'une zone : total = round(nombre / N), partagés entre les sortes au plus fort reste */
    P7.allocate = (counts, unit) => { const tot = Object.values(counts).reduce((a, b) => a + b, 0), N = Math.round(tot / unit), out = {}; if (!tot) return {total: 0, by: out};
        const q = Object.entries(counts).map(([k, n]) => { const x = N * n / tot; return [k, Math.floor(x), x - Math.floor(x)]; }); let left = N - q.reduce((a, x) => a + x[1], 0);
        q.sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0])).forEach(x => { out[x[0]] = x[1] + (left-- > 0 ? 1 : 0); });
        return {total: N, by: out}; };
    /** n points au hasard (graine fixe) DANS le tracé de la zone : tirés dans sa boîte, gardés seulement s'ils tombent dedans */
    P7.dotsIn = (z, n, seed) => { const R = P7.rng(seed), b = z.bbox, out = []; let tries = 0;
        while (out.length < n && tries < n * 400 + 2000) { tries++; const lo = b[0] + (b[2] - b[0]) * R(), la = b[1] + (b[3] - b[1]) * R(); if (GC.inZone(z, lo, la)) out.push([lo, la]); }
        return out; };
    /** ＋ plusieurs données (« Partir des données » → ＋ Ajouter une donnée ; heritage-diagram-options.js, MAP_ALL) : spec.series et r.ser posés
     * par la lecture de la base (o.__multi) → ⁘ une couleur par donnée, ▦ une barre par donnée ; sinon null (rien ne change) */
    const SER_PAL = ['#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#b07aa1', '#76b7b2', '#edc948', '#9c755f'];
    const serList = spec => (Number(spec.o?.__multi) > 1 && Array.isArray(spec.series) && spec.series.length > 1 ? spec.series.slice(0, 10).map((x, j) => ({key: 's' + j, name: str(x?.name, 60) || String.fromCharCode(65 + j), color: color(x?.color, SER_PAL[j % SER_PAL.length])})) : null);
    function dotdensity(spec, W, fs) {
        const o = spec.o || {}, lvl = lvlOf(o), B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const w0 = needZones(spec, W, lvl); if (w0) return w0;
        const SER = serList(spec), SC = SER ? Object.fromEntries(SER.map(x => [x.key, [x.name, x.color]])) : EVC, catOf = SER ? (r => 's' + (Number(r.ser) || 0)) : evOf;
        const all = locate(spec, B0.list), zOf = zoneFinder(lvl), Z = new Map(); let out = 0;
        all.pts.forEach(p => { const z = zOf(p); if (!z) { out++; return; } let e = Z.get(z.id); if (!e) Z.set(z.id, e = {z, n: 0, by: {}, pids: []}); const c = catOf(p.r); e.n++; e.by[c] = (e.by[c] || 0) + 1; if (p.pid) e.pids.push(p.pid); });
        const zs = [...Z.values()].sort((a, b) => b.n - a.n), total = zs.reduce((a, z) => a + z.n, 0);
        const unit = String(o.unit ?? '').trim() && num(o.unit) >= 1 ? Math.round(clamp(num(o.unit), 1, 1e6)) : P7.autoUnit(total, Math.round(optN(o, 'target', 800, 50, 6000)));
        const land = color(o.zoneColor, GC.LAND), byId = new Map(zs.map(e => [e.z.id, e]));
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat]), z => { const e = byId.get(z.id); return e ? {fill: land, title: `${z.name} : ${pl(e.n, 'événement')}`} : {fill: land, title: ''}; }, lvl); if (F.wait) return F.wait;
        const {pr, w} = F, r = clamp(w / 340, 1.4, 4) * clamp(num(o.dotSize) || 1, .3, 3), used = new Set();
        let svg = `<g data-c2-total="${all.pts.length}" data-p7-unit="${unit}"></g>` + F.open, dots = 0;
        zs.forEach(e => {
            const A0 = P7.allocate(e.by, unit), P = P7.dotsIn(e.z, A0.total, `${e.z.id}|${o.seed ?? ''}`), cats = [];
            Object.entries(A0.by).forEach(([c, n]) => { for (let i = 0; i < n; i++) cats.push(c); });
            const R = P7.rng(`${e.z.id}|mix`); for (let i = cats.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cats[i], cats[j]] = [cats[j], cats[i]]; } // les couleurs mêlées
            svg += `<g class="p7-dots" data-p7-zone="${esc(e.z.id)}" data-p7-n="${e.n}" data-p7-dots="${P.length}" data-c2-pids="${pidsAttr(e.pids)}">${tip(`${e.z.name} : ${pl(e.n, 'événement')} → ${pl(A0.total, 'point')}`)}`;
            P.forEach(([lo, la], i) => { const [x, y] = pr.p(lo, la); if (!Number.isFinite(x)) return; used.add(cats[i]); svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(r)}" fill="${(SC[cats[i]] || EVC.o)[1]}" fill-opacity=".9"/>`; });
            svg += '</g>'; dots += P.length;
        });
        svg += F.close;
        const ft = foot(F, spec, fs, all, [['sum', all.pts.length ? i18n('{a} · {b} · 1 point = {u}', {a: pl(total, 'événement'), b: pl(dots, 'point'), u: fmt(unit)}) + (out ? ' · ' + i18n('{n} hors des zones', {n: String(out)}) : '') : ''],
            ['note', all.pts.length ? i18n('Les points sont posés au hasard dans leur zone : un point ne montre pas un lieu précis, seulement combien il y a d’événements dans la zone.') : '']]);
        svg += ft.svg; if (!all.pts.length) svg += emptyMsg(w, F.h, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const legend = [{label: i18n('1 point = {n}', {n: pl(unit, 'événement')}), color: '#8880'}, ...(SER ? SER.filter(x => used.has(x.key)).map(x => ({label: x.name, color: x.color})) : ['b', 'm', 'd', 'r', 'o'].filter(c => used.has(c)).map(c => ({label: i18n(EVC[c][0]), color: EVC[c][1]})))];
        return {h: ft.h, svg, legend, geo: F.geo, desc: i18n('Semis de points : {n}, 1 point = {u}.', {n: pl(total, 'événement'), u: fmt(unit)})};
    }
    P2.add('dotdensity', {icon: '⁘', label: 'Semis de points (1 point = N événements, dans sa zone)', render: GC.remember(dotdensity), legend: 'bottom', resolve: resolveWith(['label'], true),
        grids: EV_GRID, options: [REC, ZLVL, C('unit', '1 point = (vide = tout seul)', 'number', {min: 1, max: 1000000, ph: 'auto'}), C('target', 'Points sur la carte, à peu près (si tout seul)', 'number', {min: 50, max: 6000, def: 800}),
            C('dotSize', 'Taille des points', 'range', {min: .3, max: 3, step: .1, def: 1}), C('seed', 'Autre tirage (un mot ou un nombre)', 'text', {ph: '1'}), ...zoneOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les événements de la famille, en points'), map: 'fr', unit: 1}, rows: EV_SAMPLE()}),
        fromApp: evApp('⁘ Les événements de ta généalogie', 'Chaque événement situé compte dans sa zone. Jamais un vivant ni une fiche confidentielle.', 'Les événements de la famille, en points'),
        describe: spec => i18n('Semis de points : {n}.', {n: pl(rows(spec).length, 'événement')}),
        // 🎞 Studio d'animation (contrat en tête de heritage-anim-render.js) : « 1 point = N » (de 1 à 100 ; le tirage reste le même)
        animParams: [{key: 'unit', label: '1 point =', unit: 'événements', min: 1, max: 100, step: 1, default: 1, get: s => (String(s.o?.unit ?? '').trim() && num(s.o.unit) >= 1 ? Math.min(100, Math.round(num(s.o.unit))) : NaN), apply: (s, v) => ({...s, o: {...(s.o || {}), unit: Math.round(v)}})}]});

    /* ═════════ ◎ Courbes de niveau ═════════ */
    /** la densité sur une grille (pixels) : noyau de Gauss de largeur sigma ; le tour de la grille reste à 0 (courbes fermées) */
    P7.kde = (pts, nx, ny, g, x0, y0, sigma) => { const G = new Float64Array(nx * ny), s2 = 2 * sigma * sigma, rad = Math.ceil(3 * sigma / g);
        pts.forEach(p => { const ci = Math.round((p.x - x0) / g), cj = Math.round((p.y - y0) / g);
            for (let j = Math.max(1, cj - rad); j <= Math.min(ny - 2, cj + rad); j++) for (let i = Math.max(1, ci - rad); i <= Math.min(nx - 2, ci + rad); i++) { const dx = x0 + i * g - p.x, dy = y0 + j * g - p.y; G[j * nx + i] += (p.w || 1) * Math.exp(-(dx * dx + dy * dy) / s2); } });
        return G; };
    /** la valeur de la grille en un point (bilinéaire) */
    P7.at = (G, nx, ny, g, x0, y0, x, y) => { const fx = clamp((x - x0) / g, 0, nx - 1.0001), fy = clamp((y - y0) / g, 0, ny - 1.0001), i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
        return G[j * nx + i] * (1 - tx) * (1 - ty) + G[j * nx + i + 1] * tx * (1 - ty) + G[(j + 1) * nx + i] * (1 - tx) * ty + G[(j + 1) * nx + i + 1] * tx * ty; };
    /** les niveaux : celui qui entoure p % des événements (densité au lieu de chaque événement), du plus bas au plus haut ;
     *  un rien sous cette densité, pour que la courbe passe autour de l'événement et pas dessus */
    P7.levels = (vals, shares) => { const s = [...vals].sort((a, b) => b - a), out = [];
        [...shares].sort((a, b) => b - a).forEach(p => { if (!s.length) return; const v = s[Math.min(s.length - 1, Math.max(0, Math.ceil(p / 100 * s.length) - 1))] * .999; if (v > 0 && (!out.length || v > out[out.length - 1].v + 1e-12)) out.push({v, p}); });
        return out; };
    /** marching squares : les courbes au niveau lev, en coordonnées de grille [[i, j]…], chacune {pts, closed} */
    P7.contours = (G, nx, ny, lev) => {
        const v = (i, j) => G[j * nx + i], ept = new Map(), adj = new Map();
        const H = (i, j) => { const k = `h${i},${j}`; if (!ept.has(k)) { const a = v(i, j), b = v(i + 1, j); ept.set(k, [i + (lev - a) / (b - a), j]); } return k; };
        const V = (i, j) => { const k = `v${i},${j}`; if (!ept.has(k)) { const a = v(i, j), b = v(i, j + 1); ept.set(k, [i, j + (lev - a) / (b - a)]); } return k; };
        const seg = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
        for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
            const tl = v(i, j), tr = v(i + 1, j), br = v(i + 1, j + 1), bl = v(i, j + 1), c = (tl >= lev ? 8 : 0) | (tr >= lev ? 4 : 0) | (br >= lev ? 2 : 0) | (bl >= lev ? 1 : 0);
            if (c === 0 || c === 15) continue;
            const top = () => H(i, j), bot = () => H(i, j + 1), lef = () => V(i, j), rig = () => V(i + 1, j), mid = (tl + tr + br + bl) / 4 >= lev;
            switch (c) {
                case 1: case 14: seg(lef(), bot()); break;
                case 2: case 13: seg(bot(), rig()); break;
                case 3: case 12: seg(lef(), rig()); break;
                case 4: case 11: seg(top(), rig()); break;
                case 6: case 9: seg(top(), bot()); break;
                case 7: case 8: seg(lef(), top()); break;
                case 5: if (mid) { seg(lef(), top()); seg(bot(), rig()); } else { seg(lef(), bot()); seg(top(), rig()); } break;
                case 10: if (mid) { seg(top(), rig()); seg(lef(), bot()); } else { seg(lef(), top()); seg(bot(), rig()); } break;
            }
        }
        const seen = new Set(), out = [];
        // les lignes ouvertes (qui touchent le bord de la grille : 〰 isolinemap, heritage-diagram-plus40a.js) partent d'un bout, pour ne pas être coupées en morceaux
        const keys = [...adj.keys()], starts = [...keys.filter(k => adj.get(k).length === 1), ...keys.filter(k => adj.get(k).length !== 1)];
        for (const s of starts) {
            if (seen.has(s)) continue; const ring = []; let prev = null, cur = s, closed = false;
            for (let guard = 0; guard < 1e6; guard++) { seen.add(cur); const q = ept.get(cur), lq = ring[ring.length - 1]; if (!lq || Math.abs(lq[0] - q[0]) + Math.abs(lq[1] - q[1]) > 1e-9) ring.push(q); const nb = adj.get(cur); if (nb.length > 2 || (nb.length === 1 && prev !== null)) break;
                const nx2 = nb.length === 1 ? nb[0] : nb[0] === prev ? nb[1] : nb[0]; if (nx2 === s && ring.length > 2) { closed = true; break; } if (seen.has(nx2)) break; prev = cur; cur = nx2; }
            if (ring.length >= 3) out.push({pts: ring, closed});
        }
        return out;
    };
    /** l'échelle de la carte : pixels pour 1 km au milieu */
    const pxPerKm = (pr, w, h) => { const c = pr.inv(w / 2, h / 2), [lo, la] = Number.isFinite(c[0]) && Number.isFinite(c[1]) ? c : [(pr.view[0] + pr.view[2]) / 2, (pr.view[1] + pr.view[3]) / 2], a = pr.p(lo, la), b = pr.p(lo, la + .2); const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return Number.isFinite(d) && d > 0 ? d / 22.24 : 1; };
    const CT_SHARES = {'': [25, 50, 75, 90], few: [50, 90], many: [10, 25, 50, 75, 90], half: [50], quart: [25, 50, 75], dix: [10, 20, 30, 40, 50, 60, 70, 80, 90]};
    function contourmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list), ev = opt(o, 'ev', ''), pts0 = all.pts.filter(p => !ev || evOf(p.r) === ev);
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, kpx = pxPerKm(pr, w, h), bw = optN(o, 'bw', 0, 0, 300);
        const xy = new Map(); pts0.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x)) return; const k = `${r1(x)}|${r1(y)}`, e = xy.get(k); if (e) e.w++; else xy.set(k, {x, y, w: 1, place: p.place}); });
        const P = [...xy.values()];
        // la largeur du noyau : choisie (km), sinon d'après l'étalement des points (règle de Silverman), bornée à l'écran
        const sd = P.length > 1 ? Math.sqrt((() => { const n = P.reduce((a, p) => a + p.w, 0), mx = P.reduce((a, p) => a + p.x * p.w, 0) / n, my = P.reduce((a, p) => a + p.y * p.w, 0) / n; return P.reduce((a, p) => a + p.w * ((p.x - mx) ** 2 + (p.y - my) ** 2), 0) / (2 * n); })()) : w / 10;
        const sigma = bw > 0 ? clamp(bw * kpx, 2, w / 2) : clamp(1.06 * sd * Math.pow(Math.max(1, P.reduce((a, p) => a + p.w, 0)), -.2), w / 80, w / 6);
        const g = clamp(w / 110, 3, 10), x0 = -g * 2, y0 = -g * 2, nx = Math.ceil((w + g * 4) / g) + 1, ny = Math.ceil((h + g * 4) / g) + 1;
        const G = P7.kde(P, nx, ny, g, x0, y0, sigma), dens = []; P.forEach(p => { const v = P7.at(G, nx, ny, g, x0, y0, p.x, p.y); for (let i = 0; i < Math.min(p.w, 400); i++) dens.push(v); });
        const L = P7.levels(dens, CT_SHARES[opt(o, 'levels', '')] || CT_SHARES['']), stops = GC.RAMPS[o.ramp] || GC.RAMPS.oranges, bands = o.bands !== false;
        const colAt = k => GC.rampAt(stops, L.length < 2 ? .7 : .25 + .75 * k / (L.length - 1));
        let svg = `<g data-c2-total="${pts0.length}" data-p7-levels="${L.map(l => l.p).join(',')}"></g>${F.landClip}` + F.open + `<g${o.clipLand !== false ? ` clip-path="${F.landRef}"` : ''}>`, labels = '';
        L.forEach((l, k) => {
            const rings = P7.contours(G, nx, ny, l.v).map(r => ({...r, px: r.pts.map(([i, j]) => [x0 + i * g, y0 + j * g])}));
            const d = rings.map(r => 'M' + r.px.map(([x, y]) => `${r1(x)},${r1(y)}`).join('L') + (r.closed ? 'Z' : '')).join(''); if (!d) return;
            const c = colAt(k);
            svg += `<g class="p7-level" data-p7-p="${l.p}" data-p7-v="${l.v.toPrecision(4)}" data-p7-rings="${rings.length}" data-p7-closed="${rings.every(r => r.closed) ? 1 : 0}">${tip(i18n('Courbe des {p} % : elle entoure à peu près {p} % des événements', {p: String(l.p)}))}`
                + (bands ? `<path d="${d}" fill="${c}" fill-opacity="${r2(clamp(num(o.opacity) || .35, .05, 1))}" fill-rule="evenodd" stroke="none"/>` : '')
                + `<path d="${d}" fill="none" stroke="${GC.rampAt(stops, .55 + .45 * (L.length < 2 ? 1 : k / (L.length - 1)))}" stroke-width="${r2(clamp(w / 600, 1, 2.2))}" stroke-linejoin="round"/></g>`;
            if (o.lineLabels !== false) { const big = rings.reduce((a, r) => (r.px.length > (a?.px.length || 0) ? r : a), null), q = big && big.px[Math.floor(big.px.length * (.15 + .2 * (k % 3)))];
                if (q && q[0] > 12 && q[0] < w - 12 && q[1] > 8 && q[1] < h - 8) labels += T(q[0], q[1], `${l.p} %`, {anchor: 'middle', size: clamp(fs * .7, 7, 13), weight: 700, fill: '#5a2a08', halo: 'rgba(255,255,255,.9)'}); }
        });
        svg += '</g>' + labels;
        if (o.points !== false) P.forEach(p => { svg += `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r2(clamp(1 + Math.sqrt(p.w) * .5, 1.2, 4))}" fill="#1d1d1f" fill-opacity=".55"><title>${esc(`${p.place} : ${pl(p.w, 'événement')}`)}</title></circle>`; });
        svg += F.close;
        const ft = foot(F, spec, fs, all, [['sum', pts0.length ? i18n('{a} · {b} lieux · largeur du lissage : {km} km', {a: pl(pts0.length, 'événement'), b: String(P.length), km: fmt(Math.round(sigma / kpx))}) : ''],
            ['note', pts0.length ? i18n('Une courbe « 50 % » entoure les endroits les plus denses où se trouve à peu près la moitié des événements. Plus la couleur est foncée, plus les événements sont serrés.') : '']]);
        svg += ft.svg; if (!pts0.length) svg += emptyMsg(w, h, fs, all.pts.length ? 'Aucun événement de cette sorte.' : 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const legend = L.map((l, k) => ({label: i18n('{p} % des événements', {p: String(l.p)}), color: colAt(k)})).reverse();
        return {h: ft.h, svg, legend, geo: F.geo, desc: i18n('Courbes de niveau : {n}.', {n: pl(pts0.length, 'événement')})};
    }
    P2.add('contourmap', {icon: '◎', label: 'Courbes de niveau (où les événements se serrent)', render: GC.remember(contourmap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: EV_GRID, options: [REC, C('ev', 'Quels événements', 'select', {choices: [['', 'Tous'], ['b', 'Les naissances'], ['m', 'Les mariages'], ['d', 'Les décès'], ['r', 'Les résidences']]}),
            C('levels', SENS('Courbes', 'contours'), 'select', {choices: [['', '25 %, 50 %, 75 %, 90 %'], ['few', '50 % et 90 %'], ['many', '10 %, 25 %, 50 %, 75 %, 90 %'], ['half', '50 % seulement (le cœur)'], ['quart', '25 %, 50 %, 75 %'], ['dix', 'Tous les 10 % (10 % à 90 %)']]}), C('bw', 'Lissage en km (0 = tout seul)', 'number', {min: 0, max: 300, def: 0, unit: 'km'}),
            C('bands', 'Bandes colorées entre les courbes', 'check', {def: true}), C('opacity', 'Force des couleurs', 'range', {min: .05, max: 1, step: .05, def: .35}), C('lineLabels', 'Écrire « 50 % » sur les courbes', 'check', {def: true}),
            C('points', 'Montrer les lieux', 'check', {def: true}), C('clipLand', 'Couper au bord des terres', 'check', {def: true}),
            C('ramp', 'Couleurs', 'select', {choices: [['', 'Oranges'], ['rouges', 'Rouges'], ['bleus', 'Bleus'], ['verts', 'Verts'], ['violets', 'Violets'], ['jaunerouge', 'Jaune → rouge'], ['sepia', 'Sépia (comme une vieille carte)'], ['gris', 'Gris (pour imprimer)']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Où se serrent les événements de la famille'), map: 'fr'}, rows: EV_SAMPLE()}),
        fromApp: evApp('◎ Les événements de ta généalogie', 'Leurs lieux donnent la densité. Jamais un vivant ni une fiche confidentielle.', 'Où se serrent les événements de la famille'),
        describe: spec => i18n('Courbes de niveau : {n}.', {n: pl(rows(spec).length, 'événement')}),
        // 🎞 Studio d'animation : le lissage en km (5 → 300, pas de 5 km : chaque pas refait la densité)
        animParams: [{key: 'bw', label: 'Lissage', unit: 'km', min: 5, max: 300, step: 5, default: 30, get: s => (optN(s.o || {}, 'bw', 0, 0, 300) || NaN), apply: (s, v) => ({...s, o: {...(s.o || {}), bw: v}})}]});

    /* ═════════ 🌡 Surface lissée ═════════ */
    const ATTR = {death: ['Âge au décès', ' ans', 'bleus'], marriage: ['Âge au mariage', ' ans', 'violets'], signed: ['Part qui savait signer', ' %', 'verts'], children: ['Enfants par couple', '', 'oranges'], '': ['Valeur', '', 'bleus']};
    const attrOf = o => ATTR[o.attr] ? o.attr : '';
    /** l'inverse de la distance : au point d'un échantillon, sa valeur ; ailleurs, une moyenne pondérée (jamais hors de min…max) */
    P7.idw = (S, x, y, power = 2) => { let sw = 0, sv = 0; for (const s of S) { const d2 = (s.x - x) ** 2 + (s.y - y) ** 2; if (d2 < 1e-9) return s.v; const wt = 1 / Math.pow(d2, power / 2); sw += wt; sv += wt * s.v; } return sw ? sv / sw : NaN; };
    const SMOOTH = {'': 2, fort: 1, faible: 3.5};
    function surfacemap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const at = attrOf(o), [word, unit, ramp0] = ATTR[at], all = locate(spec, B0.list), pts = all.pts.filter(p => String(p.r.value ?? '').trim() !== '' && Number.isFinite(num(p.r.value)));
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, kpx = pxPerKm(pr, w, h), minN = Math.round(optN(o, 'minN', 1, 1, 50));
        const byPl = new Map(); pts.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x)) return; const k = `${r1(x)}|${r1(y)}`, e = byPl.get(k) || {x, y, sum: 0, n: 0, place: p.place}; e.sum += num(p.r.value); e.n++; byPl.set(k, e); });
        const S = [...byPl.values()].filter(e => e.n >= minN).map(e => ({...e, v: e.sum / e.n}));
        const lo = S.length ? Math.min(...S.map(s => s.v)) : 0, hi = S.length ? Math.max(...S.map(s => s.v)) : 1, k = Math.round(optN(o, 'classes', 6, 3, 9)), stops = GC.RAMPS[o.ramp] || GC.RAMPS[ramp0];
        const classOf = v => (hi > lo ? clamp(Math.floor((v - lo) / (hi - lo) * k), 0, k - 1) : Math.floor(k / 2)), colOf = c => GC.rampAt(stops, .1 + .9 * c / Math.max(1, k - 1));
        const power = SMOOTH[opt(o, 'smooth', '')] ?? 2, far = optN(o, 'far', 50, 0, 2000) * kpx, g = clamp(w / 140, 3, 8);
        let svg = `<g data-c2-total="${pts.length}" data-p7-lo="${r2(lo)}" data-p7-hi="${r2(hi)}"></g>${F.landClip}` + F.open + `<g class="p7-surface" clip-path="${F.landRef}" shape-rendering="crispEdges">`;
        if (S.length) for (let y = 0; y < h; y += g) { let run = null; const flush = () => { if (run) { svg += `<rect x="${r1(run.x)}" y="${r1(y)}" width="${r1(run.w + .4)}" height="${r1(g + .4)}" fill="${colOf(run.c)}"/>`; run = null; } };
            for (let x = 0; x < w; x += g) { const cx = x + g / 2, cy = y + g / 2;
                if (far > 0 && !S.some(s => (s.x - cx) ** 2 + (s.y - cy) ** 2 <= far * far)) { flush(); continue; }
                const c = classOf(P7.idw(S, cx, cy, power)); if (run && run.c === c) run.w += g; else { flush(); run = {x, w: g, c}; } }
            flush(); }
        svg += '</g>';
        if (o.points !== false) S.forEach(s => { svg += `<circle class="p7-sample" data-p7-v="${r2(s.v)}" cx="${r1(s.x)}" cy="${r1(s.y)}" r="${r2(clamp(1.5 + Math.sqrt(s.n), 2, 6))}" fill="${colOf(classOf(s.v))}" stroke="#1d1d1f" stroke-width=".8"><title>${esc(`${s.place} : ${fmt(r1(s.v))}${unit} (${pl(s.n, at === 'children' ? 'couple' : 'personne')})`)}</title></circle>`; });
        svg += F.close;
        const ft = foot(F, spec, fs, all, [['sum', S.length ? i18n('{what} : de {a} à {b} · {n} lieux', {what: i18n(word), a: fmt(r1(lo)) + unit, b: fmt(r1(hi)) + unit, n: String(S.length)}) : ''],
            ['note', S.length ? i18n('C’est une estimation : entre deux lieux, la couleur est devinée d’après les lieux les plus proches. Loin de tout lieu (plus de {km} km), rien n’est colorié.', {km: fmt(Math.round(far / kpx))}) : '']]);
        svg += ft.svg; if (!S.length) svg += emptyMsg(w, h, fs, all.pts.length ? 'Pas assez de lieux avec une valeur.' : 'Prends une valeur de ta généalogie (« Depuis l’app »).');
        const legend = S.length ? Array.from({length: k}, (_, c) => ({label: `${fmt(r1(lo + (hi - lo) * c / k))} – ${fmt(r1(lo + (hi - lo) * (c + 1) / k))}${unit}`, color: colOf(c)})) : [];
        return {h: ft.h, svg, legend, geo: F.geo, desc: i18n('Surface lissée : {what}, {n} lieux.', {what: i18n(word).toLowerCase(), n: String(S.length)})};
    }
    const ATTR_Q = [['death', 'L’âge au décès'], ['marriage', 'L’âge au mariage'], ['signed', 'La part qui savait signer'], ['children', 'Le nombre d’enfants par couple']];
    const surfApp = {
        html: () => pane('🌡 Une valeur de ta généalogie, lieu par lieu', 'Une valeur par personne (ou par couple), au lieu de l’acte. Jamais un vivant ni une fiche confidentielle ; un enfant vivant n’est pas compté.', popField() + sel('attr', 'Quelle valeur', ATTR_Q)),
        bind: (box, io) => bindGo(box, async () => {
            const at = val(box, 'attr') || 'death', q = popQ(box), [word] = ATTR[at];
            const r = at === 'death' ? await get5({what: 'ages', ...q}) : at === 'signed' ? await get5({what: 'signers', ...q}) : await get7({what: 'attr', attr: at, ...q}); if (r.error) throw new Error(r.error);
            const map = at === 'death' ? ([pid, dpl, , , dy, age], nm, zn) => nm(dpl) && {label: nm(dpl), date: String(dy), value: age, pid, zone: zn(dpl)}
                : at === 'signed' ? ([pid, plc, d, s], nm, zn) => nm(plc) && s !== null && s !== undefined && {label: nm(plc), date: d, value: Number(s) ? 100 : 0, pid, zone: zn(plc)}
                : ([pid, plc, y, v], nm, zn) => nm(plc) && {label: nm(plc), date: y ? String(y) : '', value: v, pid, zone: zn(plc)};
            const s = fill(io.spec(), r, map, {attr: at, title: i18n(word), source: i18n('Source : ta généalogie (LCNDA). Une estimation entre les lieux.')});
            if (!s.rows.length) throw new Error(i18n('Aucune valeur avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'valeur'); }),
    };
    const SURF_SAMPLE = () => { const ages = {Tulle: [62, 58, 70, 49], Naves: [72, 75, 66], Seilhac: [77, 81], Meymac: [55, 52, 60], Ussel: [58, 61], Brive: [64, 66, 59], Egletons: [57], Uzerche: [69, 71], Argentat: [74], Limoges: [52, 56, 50], Aurillac: [66], Périgueux: [61, 63]};
        const out = []; let k = 0; Object.entries(ages).forEach(([p, a]) => a.forEach(v => out.push({label: sp(p), date: String(1820 + (k * 7) % 80), value: v, name: `${NAMES[k++ % 3]} ${k}`, zone: SP[p][2]}))); return out; };
    P2.add('surfacemap', {icon: '🌡', label: 'Surface lissée (une valeur devinée entre les lieux)', render: GC.remember(surfacemap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les valeurs (une par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('value', 'Valeur', 'number'), C('date', 'Année', 'text', {ph: '1850'}), C('name', 'Personne')]}],
        options: [REC, C('attr', 'Ce que montre la valeur', 'select', {choices: [['death', 'Âge au décès'], ['marriage', 'Âge au mariage'], ['signed', 'Part qui savait signer (%)'], ['children', 'Enfants par couple'], ['', 'Autre valeur']]}),
            C('smooth', 'Lissage', 'select', {choices: [['', 'Moyen'], ['fort', 'Fort (une couleur plus égale)'], ['faible', 'Faible (chaque lieu se voit)']]}), C('far', 'Rien au-delà de (km d’un lieu ; 0 = partout)', 'number', {min: 0, max: 2000, def: 50, unit: 'km'}),
            C('minN', 'Un lieu compte à partir de', 'number', {min: 1, max: 50, def: 1, unit: i18n('valeurs')}), C('classes', 'Nombre de couleurs', 'number', {min: 3, max: 9, def: 6}), C('points', 'Montrer les lieux mesurés', 'check', {def: true}),
            C('ramp', 'Couleurs', 'select', {choices: [['', 'Selon la valeur'], ['bleus', 'Bleus'], ['verts', 'Verts'], ['oranges', 'Oranges'], ['violets', 'Violets'], ['jaunerouge', 'Jaune → rouge'], ['rouges', 'Rouges'], ['bleurouge', 'Bleu → rouge (en dessous, au-dessus)'], ['sepia', 'Sépia (comme une vieille carte)'], ['gris', 'Gris (pour imprimer)']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Âge au décès'), map: 'fr', attr: 'death'}, rows: SURF_SAMPLE()}), fromApp: surfApp,
        describe: spec => i18n('Surface lissée : {n}.', {n: pl(rows(spec).length, 'valeur')})});

    /* ═════════ ▦ Petits graphiques sur la carte ═════════
     * Deux sources : les événements de la généalogie (par décennie, par siècle ou par sorte), ou « Mes propres données »
     * (un tableau collé ou importé, format long « lieu, catégorie, valeur » ou large « lieu, une colonne par catégorie »).
     * Beaucoup de lieux : regroupement des lieux proches (grille), « au plus N graphiques », les autres en petits points de la
     * couleur qui domine ; boîtes posées avec une grille de cases (pas de comparaison de chaque boîte avec toutes les autres).
     * À la main : glisser un graphique dans l'aperçu (décalage gardé dans spec.o.mcOff, en part de la largeur de la carte). */
    /** les nombres d'un petit graphique : par décennie (courbe), par siècle (barres) ou par sorte (camembert) */
    P7.series = (list, chart, from, to) => {
        if (chart === 'pie') { const c = {}; list.forEach(p => { const k = evOf(p.r || p); c[k] = (c[k] || 0) + 1; }); return ['b', 'm', 'd', 'r', 'o'].filter(k => c[k]).map(k => [k, c[k]]); }
        const step = chart === 'bars' ? 100 : 10, a = Math.floor(from / step) * step, n = Math.max(1, Math.floor(to / step) - Math.floor(from / step) + 1), out = Array.from({length: n}, (_, i) => [a + i * step, 0]);
        list.forEach(p => { const y = p.y ?? yearOfRow(p.r || p); if (y === null || y === undefined) return; const i = Math.floor(y / step) - Math.floor(from / step); if (i >= 0 && i < n) out[i][1]++; });
        return out; };
    /** les boîtes posées sans se chevaucher : d'abord celles placées à la main (fixed), puis à leur place, sinon décalées autour,
     *  sinon laissées de côté. Les boîtes déjà posées sont rangées dans une grille de cases : on ne regarde que les cases voisines. */
    P7.placeBoxes = (items, w, h, pad = 2) => {
        const placed = [], skipped = [], cs = Math.max(8, ...items.slice(0, 2000).map(it => Math.max(it.bw, it.bh))) + pad, grid = new Map();
        const cells = (X, Y, bw, bh, f) => { for (let i = Math.floor((X - pad) / cs); i <= Math.floor((X + bw + pad) / cs); i++) for (let j = Math.floor((Y - pad) / cs); j <= Math.floor((Y + bh + pad) / cs); j++) if (f(i + ':' + j) === false) return false; return true; };
        const free = (X, Y, bw, bh) => cells(X, Y, bw, bh, k => !(grid.get(k) || []).some(b => X < b.X + b.bw + pad && X + bw + pad > b.X && Y < b.Y + b.bh + pad && Y + bh + pad > b.Y));
        const put = b => { placed.push(b); cells(b.X, b.Y, b.bw, b.bh, k => { const l = grid.get(k); if (l) l.push(b); else grid.set(k, [b]); }); };
        items.filter(it => it.fixed).forEach(it => put({...it, moved: true}));
        items.forEach(it => { if (it.fixed) return; const {x, y, bw, bh} = it; let ok = null;
            for (const [dx, dy] of [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -2], [2, 0], [0, 2], [-2, 0]]) {
                const X = x - bw / 2 + dx * (bw + pad), Y = y - bh / 2 + dy * (bh + pad);
                if (X < 0 || Y < 0 || X + bw > w || Y + bh > h || !free(X, Y, bw, bh)) continue;
                ok = {...it, X, Y, moved: dx !== 0 || dy !== 0}; break; }
            if (ok) put(ok); else skipped.push(it); });
        return {placed, skipped}; };

    /* ── « Mes propres données » : un tableau collé (tableur), un CSV ou un TSV ── */
    const ROLE = {label: /^(lieu|lieux|place|ville|city|commune|nom|name|localite|town|site)$/, cat: /^(categorie|category|cat|type|sorte|classe|class|serie)$/, value: /^(valeur|value|nombre|count|n|nb|total|montant|chiffre|effectif)$/,
        lat: /^(lat|latitude)$/, lon: /^(lon|lng|long|longitude)$/, group: /^(groupe|group|region|pays|country|etat|state|province)$/, size: /^(taille|size|population|pop|poids|weight|habitants)$/};
    /** le texte → des lignes de cases (guillemets, séparateur deviné : tabulation, point-virgule ou virgule) */
    P7.cells = text => { const t = String(text ?? '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, ''), first = t.split('\n')[0] || '';
        const sep = first.includes('\t') ? '\t' : first.split(';').length >= first.split(',').length ? ';' : ',', out = []; let row = [], cur = '', q = false;
        for (let i = 0; i < t.length && out.length < 50000; i++) { const ch = t[i];
            if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
            if (ch === '"' && cur === '') { q = true; continue; } if (ch === sep) { row.push(cur.trim()); cur = ''; continue; }
            if (ch === '\n') { row.push(cur.trim()); out.push(row); row = []; cur = ''; continue; } cur += ch; }
        row.push(cur.trim()); out.push(row); return out.filter(r => r.some(c => c !== '')); };
    const numOf = s => { const t = String(s ?? '').replace(/[\s %]/g, '').replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; };
    const fold7 = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    /** un tableau → {rows: [{label, cat, value, lat, lon, group, size}], cats, format: 'long' | 'wide', skipped} — la 1re ligne donne les titres */
    P7.parseMine = text => {
        const C0 = P7.cells(text); if (C0.length < 2) return {rows: [], cats: [], format: '', skipped: 0};
        const head = C0[0], role = {}; head.forEach((h, j) => { const f = fold7(h); for (const [k, rx] of Object.entries(ROLE)) if (role[k] === undefined && rx.test(f)) { role[k] = j; break; } });
        if (role.label === undefined) role.label = [...head.keys()].find(j => !Object.values(role).includes(j)) ?? 0;
        const long = role.cat !== undefined && role.value !== undefined, used = new Set(Object.values(role)), wideCols = long ? [] : head.map((h, j) => [h, j]).filter(([h, j]) => h && !used.has(j));
        const rows = [], cats = []; const seen = new Set(); let skipped = 0;
        const addCat = c => { const k = fold7(c); if (!seen.has(k)) { seen.add(k); cats.push(c); } };
        if (!long) wideCols.forEach(([h]) => addCat(str(h, 80)));
        for (const r of C0.slice(1)) {
            const label = str(r[role.label], 120); if (!label) { skipped++; continue; }
            const base = {label, lat: role.lat !== undefined ? numOf(r[role.lat]) : NaN, lon: role.lon !== undefined ? numOf(r[role.lon]) : NaN, group: role.group !== undefined ? str(r[role.group], 80) : '', size: role.size !== undefined ? numOf(r[role.size]) : NaN};
            const clean = x => ({...x, lat: Number.isFinite(x.lat) ? x.lat : '', lon: Number.isFinite(x.lon) ? x.lon : '', size: Number.isFinite(x.size) ? x.size : ''});
            if (long) { const v = numOf(r[role.value]), c = str(r[role.cat], 80); if (!c || !Number.isFinite(v)) { skipped++; continue; } addCat(c); rows.push(clean({...base, cat: c, value: v})); }
            else { let any = false; wideCols.forEach(([h, j]) => { const v = numOf(r[j]); if (Number.isFinite(v)) { any = true; rows.push(clean({...base, cat: str(h, 80), value: v})); } }); if (!any) skipped++; }
            if (rows.length >= 200000) break;
        }
        return {rows, cats, format: long ? 'long' : 'wide', skipped};
    };
    /* ── les catégories : leur ordre et leur couleur (tableau « Catégories », sinon l'ordre d'arrivée et une palette) ── */
    const CHRONO = ['#5c0a0a', '#a4161a', '#e5383b', '#f4845f', '#f7b267', '#8ab17d', '#2a9d8f', '#3a6ea5', '#5a189a'];
    const hexOk = c => (/^#[0-9a-f]{6}$/i.test(String(c ?? '')) ? String(c) : '');
    P7.palette = (kind, n) => Array.from({length: n}, (_, i) => (kind === 'chrono' ? GC.rampAt(CHRONO, n < 2 ? 0 : i / (n - 1)) : kind === 'seq' ? GC.rampAt(GC.RAMPS.bleus, .25 + .75 * (n < 2 ? 1 : i / (n - 1))) : PAL[i % PAL.length]));
    /** [{key, name, color}] : d'abord l'ordre du tableau « Catégories », puis les autres dans l'ordre d'arrivée */
    P7.catList = (spec, names, palKind) => {
        const out = [], seen = new Map();
        (Array.isArray(spec.cats) ? spec.cats : []).forEach(c => { const n = str(c?.cat, 80), k = fold7(n); if (n && !seen.has(k)) { seen.set(k, out.length); out.push({key: n, name: n, color: hexOk(c.color)}); } });
        names.forEach(n => { const k = fold7(n); if (n && !seen.has(k)) { seen.set(k, out.length); out.push({key: n, name: n, color: ''}); } });
        const kind = palKind || (out.length > 1 && out.every(c => /\d{3,4}/.test(c.name)) ? 'chrono' : 'qual'), pal = P7.palette(kind, out.length);
        out.forEach((c, i) => { if (!c.color) c.color = pal[i]; });
        return {cats: out, index: k => seen.get(fold7(k))};
    };
    /** les lieux avec leurs nombres par catégorie : {cats, groups: [{k, name, lon, lat, vals, n, size, pids}], unknown} */
    function miniGroups(spec, o, list, zOf) {
        const mine = o.data === 'mine', palKind = ['chrono', 'qual', 'seq'].includes(o.pal) ? o.pal : '', G = new Map(), unknown = new Set();
        let cats;
        if (mine) {
            const R0 = rows(spec, 'mine', 200000), C = P7.catList(spec, R0.map(r => str(r.cat, 80)), palKind); cats = C.cats;
            const memo = new Map();
            R0.forEach(r => { const label = str(r.label, 120), v = num(r.value); if (!label || !Number.isFinite(v) || v < 0) return;
                let lat = Number(r.lat), lon = Number(r.lon), place = label;
                if (!(String(r.lat ?? '').trim() !== '' && Number.isFinite(lat) && Math.abs(lat) <= 90 && String(r.lon ?? '').trim() !== '' && Number.isFinite(lon) && Math.abs(lon) <= 180)) {
                    let p = memo.get(label); if (p === undefined) { p = GC.placeOf(spec, label, list); memo.set(label, p); }
                    if (!p) { unknown.add(label.slice(0, 60)); return; } [lon, lat] = p; place = p[2] || label; }
                const i = C.index(str(r.cat, 80)); if (i === undefined) return;
                const k = `${fold7(place)}|${r2(lon)}|${r2(lat)}`; let e = G.get(k);
                if (!e) G.set(k, e = {k, name: place, lon, lat, vals: new Array(cats.length).fill(0), n: 0, size: 0, pids: [], r: {zone: ''}});
                e.vals[i] += v; e.n += v; const sz = num(r.size); if (Number.isFinite(sz) && sz > e.size) e.size = sz; });
        } else if (serList(spec)) { // ＋ plusieurs données : une catégorie (une barre) par donnée
            const all = locate(spec, list), S = serList(spec); all.unknown.forEach(u => unknown.add(u)); cats = S.map(x => ({key: x.key, name: x.name, color: x.color}));
            all.pts.forEach(p => { const k = `${r2(p.lon)}|${r2(p.lat)}`; let e = G.get(k); if (!e) G.set(k, e = {k, name: p.place, lon: p.lon, lat: p.lat, vals: new Array(cats.length).fill(0), n: 0, size: 0, pids: [], r: p.r});
                const j = clamp(Number(p.r.ser) || 0, 0, cats.length - 1); e.vals[j] += Number(p.r.w ?? 1); e.n += Number(p.r.w ?? 1); if (p.pid) e.pids.push(p.pid); });
        } else {
            const all = locate(spec, list), ys = all.pts.map(p => p.y).filter(y => y !== null), from = ys.length ? Math.min(...ys) : 1800, to = ys.length ? Math.max(...ys) : 1900;
            all.unknown.forEach(u => unknown.add(u));
            const by = ['decade', 'century', 'type'].includes(o.catBy) ? o.catBy : ['pie', 'donut'].includes(o.chart) ? 'type' : o.chart === 'bars' ? 'century' : 'decade';
            const P = new Map(); all.pts.forEach(p => { const k = `${r2(p.lon)}|${r2(p.lat)}`; let e = P.get(k); if (!e) P.set(k, e = {k, name: p.place, lon: p.lon, lat: p.lat, list: [], r: p.r}); e.list.push(p); });
            if (by === 'type') { const present = ['b', 'm', 'd', 'r', 'o'].filter(c => all.pts.some(p => evOf(p.r) === c)); cats = present.map(c => ({key: c, name: i18n(EVC[c][0]), color: EVC[c][1]}));
                P.forEach(e => { const s = new Map(P7.series(e.list, 'pie')); G.set(e.k, {...e, vals: present.map(c => s.get(c) || 0), n: e.list.length, size: 0, pids: e.list.map(p => p.pid)}); }); }
            else { const sr0 = P7.series([], by === 'century' ? 'bars' : 'spark', from, to), pal = P7.palette(palKind || 'chrono', sr0.length); cats = sr0.map(([y], i) => ({key: String(y), name: by === 'century' ? String(y) : `${y}s`, color: pal[i]}));
                P.forEach(e => G.set(e.k, {...e, vals: P7.series(e.list, by === 'century' ? 'bars' : 'spark', from, to).map(x => x[1]), n: e.list.length, size: 0, pids: e.list.map(p => p.pid)})); }
        }
        let groups = [...G.values()];
        if (zOf) { const Z = new Map(); groups.forEach(e => { const z = zOf({lon: e.lon, lat: e.lat, r: e.r || {}}); if (!z) return; let x = Z.get(z.id);
            if (!x) Z.set(z.id, x = {k: z.id, name: z.name, lon: z.label[0], lat: z.label[1], vals: new Array(cats.length).fill(0), n: 0, size: 0, pids: []}); e.vals.forEach((v, i) => { x.vals[i] += v; }); x.n += e.n; x.size += e.size; x.pids.push(...e.pids); }); groups = [...Z.values()]; }
        return {cats, groups, unknown: [...unknown]};
    }
    /** des repères ronds sous m (5, 10, 25, 50…) pour la petite échelle */
    P7.ladder = m => { if (!(m > 0)) return [];
        const out = []; for (let k = Math.floor(Math.log10(m)) - 2; k <= Math.floor(Math.log10(m)); k++) for (const f of [1, 2, 5]) { const v = f * 10 ** k; if (v <= m + 1e-9) out.push(Math.round(v * 1e6) / 1e6); } return out.slice(-4); };
    /** les lieux proches réunis : une case de la grille (pixels) = un graphique ; ceux placés à la main restent seuls */
    P7.cluster = (items, cell) => { const M = new Map(), out = [];
        items.forEach(it => { if (it.off) { out.push(it); return; } const k = Math.floor(it.x / cell) + ':' + Math.floor(it.y / cell); const c = M.get(k); if (!c) { M.set(k, {...it, members: [it]}); return; } c.members.push(it); });
        M.forEach(c => { if (c.members.length === 1) { out.push(c.members[0]); return; } const m = c.members, n = m.reduce((a, x) => a + (x.e.n || 1), 0), big = [...m].sort((a, b) => b.e.n - a.e.n)[0];
            out.push({x: m.reduce((a, x) => a + x.x * (x.e.n || 1), 0) / n, y: m.reduce((a, x) => a + x.y * (x.e.n || 1), 0) / n, members: m,
                e: {k: 'cl:' + big.e.k, name: `${big.e.name} (+${m.length - 1})`, lon: big.e.lon, lat: big.e.lat, vals: big.e.vals.map((_, i) => m.reduce((a, x) => a + x.e.vals[i], 0)), n: m.reduce((a, x) => a + x.e.n, 0), size: m.reduce((a, x) => a + (x.e.size || 0), 0), pids: m.flatMap(x => x.e.pids).slice(0, 500), names: m.map(x => x.e.name), cluster: m.length}}); });
        return out; };
    const CHARTS = ['spark', 'bars', 'stack', 'pct', 'pie', 'donut', 'hist'];
    const MARK = (x, y, kind) => (kind === 'none' ? '' : kind === 'dot' ? `<circle class="p7-mark" cx="${r1(x)}" cy="${r1(y)}" r="2" fill="#1d1d1f"/>` : `<path class="p7-mark" d="M${r1(x)} ${r1(y - 3)}l3 3-3 3-3-3z" fill="#1d1d1f"/>`);
    function minichartmap(spec, W, fs) {
        const o = spec.o || {}, mine = o.data === 'mine', chart0 = CHARTS.includes(o.chart) ? o.chart : o.chart === 'bars' ? 'bars' : 'spark', chart = !mine && serList(spec) && chart0 === 'spark' ? 'bars' : chart0, byZone = o.groupBy === 'zone', lvl = lvlOf(o), B0 = bases(spec, W); if (B0.wait) return B0.wait;
        if (byZone) { const w0 = needZones(spec, W, lvl); if (w0) return w0; }
        const {cats, groups: G0, unknown} = miniGroups(spec, o, B0.list, byZone ? zoneFinder(lvl) : null), minN = optN(o, 'minN', mine ? 0 : 2, 0, 1e12);
        const groups = G0.filter(e => e.n > 0 && e.n >= minN).sort((a, b) => b.n - a.n || String(a.name).localeCompare(String(b.name)));
        const F = frame(spec, W, fs, groups.slice(0, 5000).map(e => [e.lon, e.lat]), null, byZone ? lvl : ''); if (F.wait) return F.wait;
        const {pr, w, h} = F, share = o.values === 'share' || chart === 'pct', grow = Number.isFinite(o.__grow) ? clamp(o.__grow, 0, 1) : 1;
        const lpos = ['above', 'none'].includes(o.labelPos) ? o.labelPos : 'below';
        const shownOf = e => (share ? e.vals.map(v => (e.n ? v / e.n * 100 : 0)) : e.vals), metric = e => { const s = shownOf(e); return chart === 'stack' ? s.reduce((a, b) => a + b, 0) : chart === 'pct' ? 100 : Math.max(0, ...s); };
        const offs = o.mcOff && typeof o.mcOff === 'object' ? o.mcOff : {}, offOf = k => { const v = offs[k]; return Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? [clamp(v[0], -1, 1), clamp(v[1], -1, 1)] : null; };
        // les lieux à l'écran ; ceux qu'on a déplacés à la main gardent leur place ; les autres peuvent être regroupés
        let items = []; for (const e of groups) { const [x, y] = pr.p(e.lon, e.lat); if (Number.isFinite(x) && x >= 0 && x <= w && y >= 0 && y <= h) items.push({e, x, y, off: offOf(e.k)}); }
        // la taille : plus il y a de lieux, plus les graphiques rapetissent (jusqu'à 18 px), puis seulement on regroupe
        const round = chart === 'pie' || chart === 'donut', S0 = clamp(w / 13, 30, 78), ext0 = items.reduce((b, it) => [Math.min(b[0], it.x), Math.min(b[1], it.y), Math.max(b[2], it.x), Math.max(b[3], it.y)], [Infinity, Infinity, -Infinity, -Infinity]);
        const area = items.length ? Math.min(w * h, (ext0[2] - ext0[0] + S0 * 1.5) * (ext0[3] - ext0[1] + S0)) : w * h; // la place qu'occupent vraiment les lieux
        const S = Math.max(Math.min(S0, 26), Math.min(S0, Math.sqrt(area / (Math.max(1, items.length) * 2.2)))) * clamp(num(o.size) || 1, .3, 3);
        const bw = round ? S * .62 : S, bh = round ? S * .62 : S * .56, lfs0 = clamp(S * .17, 5.5, clamp(fs * .55, 6, 11)) * clamp(num(o.labelSize) || 1, .4, 3);
        const outside = groups.length - items.length, lh = lpos === 'none' ? 0 : lfs0 * 1.7, cap = Math.max(4, Math.floor(area / ((bw + 4) * (bh + lh + 4) * 1.6))), mode = ['never', 'always'].includes(o.cluster) ? o.cluster : '';
        let clustered = 0; if (mode === 'always' || (mode === '' && items.length > cap)) { const before = items.length; if (num(o.clusterPx) > 0) items = P7.cluster(items, clamp(num(o.clusterPx), 4, w / 2));
            else { let cell = Math.max(bw, bh + lh) * .8, out = P7.cluster(items, cell); for (let k = 0; k < 14 && out.length > cap; k++) { cell *= 1.25; out = P7.cluster(items, cell); } items = out; } // la plus petite case qui fait tenir les graphiques
            clustered = before - items.length; }
        items.sort((a, b) => b.e.n - a.e.n);
        const maxCharts = Math.round(optN(o, 'max', 400, 1, 5000)), chartsIn = items.slice(0, maxCharts), extra = items.slice(maxCharts);
        const gmax = Math.max(1e-9, ...chartsIn.map(it => metric(it.e))), same = o.scale !== 'own';
        const maxN2 = Math.max(1, ...chartsIn.map(it => it.e.n)), maxSz2 = Math.max(1, ...chartsIn.map(it => it.e.size || 0));
        const rank = new Map([...chartsIn].sort((a, b) => (o.labelBy === 'size' ? (b.e.size || 0) - (a.e.size || 0) : b.e.n - a.e.n)).map((it, i) => [it.e, i])), bold = Math.round(optN(o, 'boldTop', 10, 0, 1000));
        const nameOf = e => (e.name.length > 28 ? e.name.slice(0, 27) + '…' : e.name);
        const lfsOf = it => lfs0 * (o.labelBy === 'same' ? 1 : o.labelBy === 'size' ? .8 + .7 * Math.sqrt(clamp((it.e.size || 0) / maxSz2, 0, 1)) : .85 + .5 * Math.sqrt(clamp(it.e.n / maxN2, 0, 1)));
        const boxes = chartsIn.map(it => { const f = lfsOf(it), L = lpos === 'none' ? 0 : f * 1.5, BW = lpos === 'none' ? bw : Math.max(bw, textW(nameOf(it.e), f) * ((rank.get(it.e) ?? 1e9) < bold ? 1.08 : 1) + 2), bhT = bh + L, o2 = it.off;
            return {...it, bw: BW, bh: bhT, L, f, ...(o2 ? {fixed: true, X: it.x + o2[0] * w - BW / 2, Y: it.y + o2[1] * w - bhT / 2} : {})}; });
        const {placed, skipped} = P7.placeBoxes(boxes, w, h);
        const kiosk = typeof document !== 'undefined' && !!document.body?.classList?.contains?.('is-kiosk');
        let svg = `<g data-c2-total="${groups.length}" data-p7-skipped="${skipped.length}" data-p7-clustered="${clustered}" data-p7-extra="${extra.length}"></g>` + F.open, used = new Set();
        placed.forEach(({e, x, y, X: XB, Y, L, f, bw: BW, moved}) => {
            const X = XB + (BW - bw) / 2, vals = shownOf(e), max = same ? gmax : Math.max(1e-9, metric(e)), cx = X + bw / 2, cy = Y + (L + bh) / 2, by0 = lpos === 'above' ? Y + L : Y;
            svg += `<g class="p7-mini" data-p7-key="${esc(e.k)}" data-p7-place="${esc(e.name)}" data-p7-n="${r2(e.n)}" data-p7-sum="${r2(e.vals.reduce((a, b) => a + b, 0))}" data-p7-vals="${e.vals.map(r2).join(',')}"${share ? ` data-p7-shares="${vals.map(r2).join(',')}"` : ''}${e.cluster ? ` data-p7-cluster="${e.cluster}"` : ''} data-p7-mw="${r1(w)}" data-p7-ox="${r1(cx - x)}" data-p7-oy="${r1(cy - y)}" data-c2-pids="${pidsAttr(e.pids)}"${kiosk ? '' : ' style="cursor:move"'}>`;
            svg += tip(`${e.name} : ${fmt(r1(e.n))}` + (e.names ? `\n${e.names.slice(0, 12).join(', ')}${e.names.length > 12 ? '…' : ''}` : '') + '\n' + cats.map((c, i) => (e.vals[i] ? `${c.name} ${fmt(r1(share ? vals[i] : e.vals[i]))}${share ? ' %' : ''}` : '')).filter(Boolean).slice(0, 12).join(' · '));
            if (moved) svg += `<line class="p7-lead" x1="${r1(x)}" y1="${r1(y)}" x2="${r1(cx)}" y2="${r1(by0 + bh / 2)}" stroke="#555" stroke-width=".7" stroke-opacity=".75"/>`;
            svg += MARK(x, y, o.marker || (moved ? '' : 'dot'));
            if (round) { const R = (bw / 2 - 1) * (same ? Math.max(.35, Math.sqrt(clamp(e.n / maxN2, 0, 1))) : 1) * grow, ccx = cx, ccy = by0 + bh / 2, tot = e.vals.reduce((a, b) => a + b, 0) || 1; let a0 = -Math.PI / 2;
                svg += `<circle cx="${r1(ccx)}" cy="${r1(ccy)}" r="${r2(R + 1)}" fill="#ffffffd9"/>`;
                cats.forEach((c, i) => { const v = e.vals[i]; if (!v) return; used.add(i); const a1 = a0 + v / tot * Math.PI * 2; svg += `<path class="p7-part" data-p7-c="${esc(c.key)}" data-p7-v="${r2(v)}" d="${slice(ccx, ccy, R, a0, a1)}" fill="${c.color}" stroke="#fff" stroke-width=".5"/>`; a0 = a1; });
                if (chart === 'donut') svg += `<circle cx="${r1(ccx)}" cy="${r1(ccy)}" r="${r2(R * .55)}" fill="#ffffff"/>`; }
            else { svg += `<rect x="${r1(X)}" y="${r1(by0)}" width="${r1(bw)}" height="${r1(bh)}" rx="3" fill="#ffffffe6" stroke="#8a8f98" stroke-width=".6"/>`;
                const ix = X + 3, iw = bw - 6, iy = by0 + 3, ih = bh - 6, n = cats.length, hOf = v => ih * clamp(v / max, 0, 1) * grow;
                if (chart === 'bars' || chart === 'hist') { const bwi = iw / Math.max(1, n), gap = chart === 'hist' ? 0 : Math.min(1, bwi * .15);
                    vals.forEach((v, i) => { const hh = hOf(v); if (!(hh > 0)) return; used.add(i); svg += `<rect class="p7-bar" data-p7-v="${r2(e.vals[i])}" data-p7-h="${r2(hh)}" x="${r1(ix + i * bwi + gap / 2)}" y="${r1(iy + ih - hh)}" width="${r2(Math.max(.6, bwi - gap))}" height="${r2(hh)}" fill="${cats[i].color}"/>`; }); }
                else if (chart === 'stack' || chart === 'pct') { const cw = iw * .5, cx0 = ix + (iw - cw) / 2; let yy = iy + ih;
                    vals.forEach((v, i) => { const hh = hOf(v); if (!(hh > 0)) return; used.add(i); yy -= hh; svg += `<rect class="p7-seg" data-p7-v="${r2(e.vals[i])}" data-p7-h="${r2(hh)}" x="${r1(cx0)}" y="${r2(yy)}" width="${r1(cw)}" height="${r2(hh)}" fill="${cats[i].color}"/>`; }); }
                else { const P = vals.map((v, i) => [ix + (n === 1 ? iw / 2 : iw * i / (n - 1)), iy + ih - hOf(v)]); svg += `<path class="p7-spark" d="M${P.map(([a, b]) => `${r1(a)},${r1(b)}`).join('L')}" fill="none" stroke="#c2255c" stroke-width="1.3" stroke-linejoin="round"/>`; } }
            if (lpos !== 'none') { const b = (rank.get(e) ?? 1e9) < bold;
                svg += T(cx, lpos === 'above' ? Y + L * .55 : by0 + bh + L * .55, nameOf(e), {anchor: 'middle', size: f, weight: b ? 700 : 400, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'}); }
            svg += '</g>';
        });
        // les lieux sans graphique (trop serrés, ou au-delà des N plus grands) : un petit point de la couleur qui domine, un tracé par couleur
        const dots = [...skipped, ...extra], byCol = new Map();
        if (o.lod !== false) dots.forEach(it => { let bi = 0; it.e.vals.forEach((v, i) => { if (v > it.e.vals[bi]) bi = i; }); const c = cats[bi]?.color || '#888888'; byCol.set(c, (byCol.get(c) || '') + `M${r1(it.x)} ${r1(it.y)}h0`); });
        byCol.forEach((d, c) => { svg += `<path class="p7-glyphs" d="${d}" stroke="${c}" stroke-width="${r2(clamp(w / 300, 2.5, 5))}" stroke-linecap="round" fill="none"/>`; });
        svg += F.close;
        // dessous : résumé, petite échelle, catégories (noms penchés si demandé), lieux introuvables
        let H = F.h, tail = '';
        const wordC = {spark: i18n('une courbe'), bars: i18n('des barres côte à côte'), hist: i18n('un petit histogramme'), stack: i18n('une barre empilée'), pct: i18n('une barre à 100 %'), pie: i18n('un camembert'), donut: i18n('un anneau')}[chart];
        const sum = groups.length ? i18n('{n} petits graphiques : {what}', {n: String(placed.length), what: wordC}) + (skipped.length ? ' · ' + i18n('{n} sans place sur la carte (trop serrés)', {n: String(skipped.length)}) : '')
            + (clustered ? ' · ' + i18n('{n} lieux proches regroupés', {n: String(clustered + items.filter(i => i.e.cluster).length)}) : '') + (extra.length ? ' · ' + i18n('{n} autres lieux en petits points (au-delà des {m} plus grands)', {n: String(extra.length), m: String(maxCharts)}) : '') + (outside ? ' · ' + i18n('{n} hors du cadre', {n: String(outside)}) : '') : '';
        const r0 = sumLine(w, H, fs, sum); if (sum) { tail += r0.svg; H += r0.h; }
        if (groups.length && same && !round && o.ladder !== false) { // la petite échelle : quelques barres repères, à la hauteur des graphiques
            const ticks = P7.ladder(chart === 'pct' ? 100 : gmax), ih = bh - 6, unit = share ? ' %' : '', tw = Math.max(26, ...ticks.map(t => textW(fmt(t) + unit, fs * .6) + 6)), x0 = Math.max(0, (w - ticks.length * tw - textW(i18n('Échelle :'), fs * .7) - 8) / 2);
            tail += `<g class="p7-ladder" data-p7-ticks="${ticks.join(',')}">` + T(x0, H + ih / 2 + 3, i18n('Échelle :'), {size: fs * .7, weight: 600});
            ticks.forEach((t, i) => { const hh = ih * t / (chart === 'pct' ? 100 : gmax), x = x0 + textW(i18n('Échelle :'), fs * .7) + 8 + i * tw + tw / 2 - 3; tail += `<rect class="p7-tick" data-p7-t="${r2(t)}" data-p7-h="${r2(hh)}" x="${r1(x)}" y="${r1(H + 3 + ih - hh)}" width="6" height="${r2(hh)}" fill="#6c757d"/>` + T(x + 3, H + ih + fs * .75, fmt(t) + unit, {anchor: 'middle', size: fs * .6}); });
            tail += '</g>'; H += ih + fs * 1.4; }
        let legend = cats.filter((c, i) => used.has(i)).slice(0, 60).map(c => ({label: c.name, color: c.color}));
        if (o.legendStyle === 'rot' && legend.length) { const n = legend.length, cw = Math.min(46, (w - 10) / n), x0 = (w - n * cw) / 2, lf = clamp(fs * .7, 7, 12), lw = Math.max(...legend.map(l => textW(l.label, lf))), lhR = lw * .72 + lf;
            tail += `<g class="p7-rotleg">` + legend.map((l, i) => { const x = x0 + i * cw; return `<rect x="${r1(x + 1)}" y="${r1(H + 4)}" width="${r1(cw - 2)}" height="${r1(lf * .9)}" fill="${l.color}"/>` + `<text x="${r1(x + cw / 2)}" y="${r1(H + 6 + lf * 1.9)}" font-size="${r2(lf)}" text-anchor="end" transform="rotate(-40 ${r1(x + cw / 2)} ${r1(H + 6 + lf * 1.9)})" fill="currentColor">${esc(l.label)}</text>`; }).join('') + '</g>';
            H += lhR + lf * 2.2; legend = []; }
        if (unknown.length && o.showMissing !== false) { const p = para(H, i18n('Lieux introuvables ({n}) : {list} — donne-leur une latitude et une longitude, ou choisis-les dans l’onglet Données.', {n: String(unknown.length), list: unknown.slice(0, 40).join(', ') + (unknown.length > 40 ? '…' : '')}), w, fs * .72, {fill: '#a5552a'}); tail += `<g class="p7-unknown" data-p7-unknown="${esc(unknown.slice(0, 200).join('|'))}">${p.svg}</g>`; H += p.h; }
        svg += tail;
        if (!groups.length) svg += emptyMsg(w, h, fs, mine ? 'Colle ou importe tes données (« Depuis l’app » → Mes propres données).' : spec.rows?.length ? 'Pas assez d’événements par lieu.' : 'Prends les événements de ta généalogie (« Depuis l’app »).');
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Petits graphiques : {n}.', {n: String(placed.length)})};
    }
    /** l'aperçu : glisser un graphique le déplace (décalage gardé dans spec.o.mcOff) ; double-clic : le remettre en place */
    function miniAfterDraw(prev, api) {
        P2.H.afterDraw(prev, api); prev._p7Api = api;
        const kiosk = () => !!document.body?.classList.contains('is-kiosk'), offs = () => ({...(prev._p7Api.spec().o?.mcOff || {})});
        const bar = prev.parentElement?.querySelector(':scope > .dgm-bar');
        if (bar && !bar.querySelector('[data-p7-reset]')) { bar.insertAdjacentHTML('beforeend', `<button type="button" class="button small secondary" data-p7-reset>${esc(i18n('↺ Remettre les graphiques en place'))}</button>`);
            bar.querySelector('[data-p7-reset]').addEventListener('click', () => prev._p7Api?.set({mcOff: {}})); }
        const rb = bar?.querySelector('[data-p7-reset]'); if (rb) rb.hidden = kiosk() || !Object.keys(prev._p7Api.spec().o?.mcOff || {}).length || !prev.querySelector('.p7-mini');
        if (prev._p7Bound) return; prev._p7Bound = true;
        let d = null;
        const stop = e => { e.stopImmediatePropagation(); e.preventDefault(); };
        prev.addEventListener('pointerdown', e => { const g = e.target.closest?.('.p7-mini[data-p7-key]'); if (!g || e.button !== 0 || kiosk() || g.closest('.h-dg-mini')) return;
            const svg = g.ownerSVGElement, r = svg.getBoundingClientRect(), vb = svg.viewBox?.baseVal; d = {g, k: vb && r.width ? vb.width / r.width : 1, x0: e.clientX, y0: e.clientY, moved: false};
            try { prev.setPointerCapture(e.pointerId); } catch (_) {} stop(e); }, true);
        prev.addEventListener('pointermove', e => { if (!d) return; const dx = (e.clientX - d.x0) * d.k, dy = (e.clientY - d.y0) * d.k; if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true; d.g.setAttribute('transform', `translate(${r1(dx)} ${r1(dy)})`); stop(e); }, true);
        prev.addEventListener('pointerup', e => { if (!d) return; const x = d; d = null; stop(e); if (!x.moved) { x.g.removeAttribute('transform'); return; }
            const mw = Number(x.g.dataset.p7Mw) || 1, o2 = offs(); o2[x.g.dataset.p7Key] = [Math.round((Number(x.g.dataset.p7Ox) + (e.clientX - x.x0) * x.k) / mw * 1e4) / 1e4, Math.round((Number(x.g.dataset.p7Oy) + (e.clientY - x.y0) * x.k) / mw * 1e4) / 1e4];
            prev._p7Api.set({mcOff: o2}); }, true);
        prev.addEventListener('pointercancel', () => { if (d) d.g.removeAttribute('transform'); d = null; }, true);
        prev.addEventListener('dblclick', e => { const g = e.target.closest?.('.p7-mini[data-p7-key]'); if (!g || kiosk()) return; const o2 = offs(); if (!(g.dataset.p7Key in o2)) return; delete o2[g.dataset.p7Key]; stop(e); prev._p7Api.set({mcOff: o2}); }, true);
    }
    /* ── « Depuis l'app » : la généalogie, ou mes propres données (collées, ou un fichier CSV / TSV) ── */
    const miniEv = evApp('▦ Les événements de ta généalogie', 'Un petit graphique par lieu (ou par zone). Jamais un vivant ni une fiche confidentielle.', 'Les événements de la famille, lieu par lieu', () => ({data: ''}));
    /** les lieux sans latitude ni longitude : cherchés dans ta base, les communes de France et les villes du monde (livrées avec l'app, rien en ligne) */
    async function findPlaces(s, labels, onStep) {
        const ids = [GC.baseIdOf(s.o || {}, GC.viewOf(s.o || {})), 'monde-110m']; await Promise.all(ids.map(id => GC.load(id).catch(() => {}))); const bases0 = ids.map(GC.loaded).filter(Boolean);
        const miss = labels.filter(n => !GC.placeOf(s, n, bases0)), todo = miss.slice(0, 600); let found = 0;
        for (let i = 0; i < todo.length; i += 8) { await Promise.all(todo.slice(i, i + 8).map(async n => { try { const r = await A().api('picker_search', {kind: 'place', q: n.replace(/\(.*\)$/, '').trim(), limit: 5});
            const it = (r.groups || []).flatMap(g => g.items || []).find(x => x.lat !== null && x.lat !== undefined && Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lon)));
            if (it) { s.places = {...(s.places || {}), [fold7(n)]: {lat: Number(it.lat), lon: Number(it.lon), n}}; found++; } } catch (_) {} })); onStep?.(Math.min(todo.length, i + 8), todo.length); }
        return {found, left: miss.length - found};
    }
    const miniApp = {
        html: s => miniEv.html(s) + `<div class="h-dg-app cq-app p7-mine"><h4>${esc(i18n('📋 Mes propres données'))}</h4><p class="muted">${esc(i18n('Colle un tableau (tableur, CSV, TSV) ou choisis un fichier. Format long : lieu, catégorie, valeur. Format large : lieu, puis une colonne par catégorie (par exemple 1950s, 1960s…). Colonnes en plus si tu veux : latitude, longitude, groupe, taille. La première ligne donne les titres.'))}</p>
            <div class="c2-form"><textarea data-p7-paste rows="5" spellcheck="false" placeholder="lieu;1950s;1960s;1970s&#10;Tulle;12;5;8"></textarea><label>${esc(i18n('ou un fichier'))}<input type="file" data-p7-file accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"></label>
            <button type="button" class="button small" data-p7-import>${esc(i18n('Prendre mes données'))}</button><p class="c2-msg" data-p7-msg role="status"></p></div></div>`,
        bind: (box, io) => {
            miniEv.bind(box, io);
            const ta = box.querySelector('[data-p7-paste]'), file = box.querySelector('[data-p7-file]'), btn = box.querySelector('[data-p7-import]'), msg = box.querySelector('[data-p7-msg]');
            file?.addEventListener('change', async () => { const f = file.files?.[0]; if (!f) return; if (f.size > 30e6) { msg.textContent = '⚠️ ' + i18n('Fichier trop gros (30 Mo au plus).'); return; } ta.value = (window.LCNDA_SHEET?.decodeBytes ? window.LCNDA_SHEET.decodeBytes(await f.arrayBuffer()).text : await f.text()); }); // accents des vieux fichiers Excel
            btn?.addEventListener('click', async () => { btn.disabled = true; msg.textContent = i18n('Lecture…');
                try { await new Promise(r => setTimeout(r, 0)); const P = P7.parseMine(ta.value); if (!P.rows.length) throw new Error(i18n('Aucune ligne lue : la première ligne doit donner les titres, et il faut des nombres.'));
                    const s = io.spec(), old = new Map((Array.isArray(s.cats) ? s.cats : []).map(c => [fold7(c.cat), c.color]));
                    s.mine = P.rows; s.cats = P.cats.map(c => ({cat: c, color: old.get(fold7(c)) || ''}));
                    const noPos = [...new Set(P.rows.filter(r => r.lat === '' || r.lon === '').map(r => r.label))];
                    const far = P.rows.some(r => r.lat !== '' && r.lon !== '' && (r.lat < 41 || r.lat > 51.5 || r.lon < -5.5 || r.lon > 10));
                    s.o = {...(s.o || {}), data: 'mine', mcOff: {}, chart: CHARTS.includes(s.o?.chart) && s.o.chart !== 'spark' ? s.o.chart : 'bars', ...(far ? {map: 'monde'} : {})};
                    const R2 = noPos.length ? await findPlaces(s, noPos, (a, b) => { if (msg.isConnected) msg.textContent = i18n('Lieux cherchés : {a} / {b}', {a: String(a), b: String(b)}); }) : {found: 0, left: 0};
                    (io.set || io.apply)(s); // on reste ici : le message et les lieux introuvables restent lisibles
                    const done = '✓ ' + i18n('{rows} valeurs, {cats} catégories (format {f})', {rows: String(P.rows.length), cats: String(P.cats.length), f: P.format === 'long' ? i18n('long') : i18n('large')})
                        + (R2.found ? ' · ' + i18n('{n} lieux retrouvés', {n: String(R2.found)}) : '') + (R2.left ? ' · ⚠ ' + i18n('{n} lieux introuvables (listés sous la carte)', {n: String(R2.left)}) : '') + (P.skipped ? ' · ' + i18n('{n} lignes ignorées', {n: String(P.skipped)}) : '');
                    const m2 = msg.isConnected ? msg : document.querySelector('[data-p7-msg]'); if (m2) m2.textContent = done; A().toast?.(done); // l'onglet a pu être redessiné
                } catch (e) { (msg.isConnected ? msg : document.querySelector('[data-p7-msg]') || msg).textContent = '⚠️ ' + (e.message || e); } finally { btn.disabled = false; } });
        },
    };
    P2.add('minichartmap', {icon: '▦', label: 'Petits graphiques sur la carte (un par lieu ou par zone)', render: GC.remember(minichartmap), afterDraw: miniAfterDraw, legend: 'bottom', resolve: resolveWith(['label'], true),
        grids: [...EV_GRID, {key: 'mine', label: 'Mes propres données (une valeur par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('cat', 'Catégorie'), C('value', 'Valeur', 'number'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('group', 'Groupe'), C('size', 'Taille', 'number')]},
            {key: 'cats', label: 'Catégories : leur ordre et leur couleur', cols: [C('cat', 'Catégorie'), C('color', 'Couleur', 'color')]}],
        options: [REC, C('mcHint', '', 'link', {href: () => '', hint: 'Glisse un graphique dans l’aperçu pour le déplacer ; double-clic : le remettre en place.'}),
            C('data', 'Données', 'select', {choices: [['', 'Les événements de ma généalogie'], ['mine', 'Mes propres données (onglet Données)']]}),
            C('chart', 'Graphique', 'select', {choices: [['', 'Une courbe'], ['bars', 'Des barres côte à côte'], ['stack', 'Une barre empilée'], ['pct', 'Une barre à 100 %'], ['pie', 'Un camembert'], ['donut', 'Un anneau'], ['hist', 'Un petit histogramme']]}),
            C('catBy', 'Les catégories', 'select', {choices: [['', 'Selon le graphique'], ['decade', 'Par décennie'], ['century', 'Par siècle'], ['type', 'Par sorte d’événement']], when: s => s.o?.data !== 'mine'}),
            C('values', 'Les valeurs', 'select', {choices: [['', 'Les nombres'], ['share', 'La part du total du lieu (%)']]}),
            C('scale', 'Échelle', 'select', {choices: [['', 'La même pour tous (on compare)'], ['own', 'Chacun la sienne (on voit la forme)']]}), C('ladder', 'Petite échelle sous la carte', 'check', {def: true}),
            C('pal', 'Couleurs des catégories', 'select', {choices: [['', 'Automatique'], ['chrono', 'Dégradé chronologique (rouge foncé → violet)'], ['qual', 'Couleurs bien distinctes'], ['seq', 'Dégradé de bleus']]}),
            C('legendStyle', 'Style de la légende', 'select', {choices: [['', 'Légende simple'], ['rot', 'Noms penchés, en rangée']]}),
            C('groupBy', 'Un graphique par', 'select', {choices: [['', 'Lieu (commune)'], ['zone', 'Zone']]}), {...ZLVL, when: s => s.o?.groupBy === 'zone'},
            C('cluster', 'Regrouper les lieux proches', 'select', {choices: [['', 'Tout seul (quand ils ne tiennent pas)'], ['never', 'Jamais'], ['always', 'Toujours']]}),
            C('clusterPx', 'Taille des regroupements (0 = tout seul)', 'range', {min: 0, max: 200, step: 5, def: 0, when: s => s.o?.cluster !== 'never'}),
            C('minN', 'Un graphique à partir de', 'number', {min: 0, max: 1e12, def: 2}), C('max', 'Au plus (les autres : un petit point)', 'number', {min: 1, max: 5000, def: 400, unit: i18n('graphiques')}),
            C('lod', 'Les lieux sans place : un petit point de la couleur qui domine', 'check', {def: true}), C('size', 'Taille des graphiques', 'range', {min: .3, max: 3, step: .1, def: 1}),
            C('labelPos', 'Noms des lieux', 'select', {choices: [['', 'Sous le graphique'], ['above', 'Au-dessus'], ['none', 'Aucun']]}), C('labelBy', 'Taille des noms', 'select', {choices: [['', 'Selon le total'], ['size', 'Selon la colonne « taille »'], ['same', 'Tous pareils']]}),
            C('labelSize', 'Taille du texte des noms', 'range', {min: .4, max: 3, step: .1, def: 1}), C('boldTop', 'En gras : les plus grands', 'number', {min: 0, max: 1000, def: 10}),
            C('marker', 'Marque du vrai lieu', 'select', {choices: [['', '◆ Losange (● si le graphique est à sa place)'], ['dot', '● Rond'], ['none', 'Aucune']]}), ...mapOpts, ...COMMON],
        animParams: [{key: 'grow', label: 'Pousse des graphiques', min: 0, max: 1, step: .02, default: 1, get: s => (Number.isFinite(s.o?.__grow) ? s.o.__grow : 1), apply: (s, v) => ({...s, o: {...(s.o || {}), __grow: v}})}],
        sample: () => ({o: {title: i18n('Les événements de la famille, lieu par lieu'), map: 'fr', minN: 4}, rows: EV_SAMPLE()}), fromApp: miniApp,
        describe: spec => i18n('Petits graphiques : {n}.', {n: pl(rows(spec, spec.o?.data === 'mine' ? 'mine' : 'rows').length, spec.o?.data === 'mine' ? 'valeur' : 'événement')})});

    /* ═════════ △ Carte à trois chiffres ═════════ */
    const TRI = {ev: [['b', 'Naissances', '#d9480f'], ['m', 'Mariages', '#1864ab'], ['d', 'Décès', '#2b8a3e']], side: [['p', 'Côté père', '#1864ab'], ['m', 'Côté mère', '#d9480f'], ['b', 'Les deux', '#2b8a3e']]};
    /* « Trois données de ma base » : trois mesures du catalogue commun « Ce qu'on compte » (heritage-diagram-options.js), une par coin du triangle */
    const DGO = () => ext.diagramAppOpts;
    const TMS = [['ta', 'Premier chiffre', '#d9480f'], ['tb', 'Deuxième chiffre', '#1864ab'], ['tc', 'Troisième chiffre', '#2b8a3e']];
    const TMS_DEF = {ta: 'p_men', tb: 'p_women', tc: 'p_infant'};
    const tmsLabel = (o, k) => str(o['l' + k], 60) || (DGO()?.mLabel ? DGO().mLabel(o[k]) : String(o[k] || ''));
    // sans le catalogue chargé : quelques mesures sûres (mêmes clés, noms du catalogue)
    const TMS_FALLBACK = [['p_men', 'Hommes'], ['p_women', 'Femmes'], ['p_infant', 'Enfants morts avant 5 ans'], ['p_anc', 'Mes ancêtres seulement'], ['mv_dep', 'Départs (né ici, mort ailleurs)'], ['mv_arr', 'Arrivées (mort ici, né ailleurs)'], ['mv_stay', 'Restés (né et mort au même lieu)']];
    const tmsSelects = (o = {}) => TMS.map(([k, l]) => `<label class="p7-tms">${esc(i18n(l))}<select data-cq="${k}">${DGO()?.mGroups ? DGO().groupsHtml(DGO().mGroups({units: ['count'], saved: false}), o[k] || TMS_DEF[k])
        : TMS_FALLBACK.map(([v, t]) => `<option value="${v}"${v === (o[k] || TMS_DEF[k]) ? ' selected' : ''}>${esc(i18n(t))}</option>`).join('')}</select></label>`).join('');
    /** la couleur d'un mélange de trois parts : chaque couleur pèse sa part (une zone toute « A » a la couleur de A) */
    P7.mix = (shares, cols) => { const t = shares.reduce((a, b) => a + b, 0) || 1; return toHex([0, 1, 2].map(i => shares.reduce((a, s, k) => a + s / t * hex(cols[k])[i], 0))); };
    /** le triangle des couleurs : A en bas à gauche, B en bas à droite, C en haut ; points [a, b, c] → x, y */
    const triXY = (s, x0, y0, S) => { const t = s[0] + s[1] + s[2] || 1, a = s[0] / t, b = s[1] / t, c = s[2] / t, hh = S * Math.sqrt(3) / 2; return [x0 + b * S + c * S / 2, y0 + hh - c * hh]; };
    function ternaryLegend(y, W, fs, cols, names, zs) {
        const S = clamp(Math.min(W * .55, 230), 120, 230), hh = S * Math.sqrt(3) / 2, x0 = (W - S) / 2, y0 = y + fs * 1.4, n = 6; let svg = `<g class="p7-tri">`;
        for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { // de petits triangles, chacun la couleur de son milieu
            const P = (a, b) => triXY([n - a - b, a, b], x0, y0, S), A1 = P(j, i), B1 = P(j + 1, i), C1 = P(j, i + 1); const m = [n - j - i - 2 / 3, j + 1 / 3, i + 1 / 3];
            svg += `<path d="M${r1(A1[0])},${r1(A1[1])}L${r1(B1[0])},${r1(B1[1])}L${r1(C1[0])},${r1(C1[1])}Z" fill="${P7.mix(m, cols)}" stroke="${P7.mix(m, cols)}" stroke-width=".4"/>`;
            if (j + i < n - 1) { const D1 = P(j + 1, i + 1), m2 = [n - j - i - 4 / 3, j + 2 / 3, i + 2 / 3]; svg += `<path d="M${r1(B1[0])},${r1(B1[1])}L${r1(D1[0])},${r1(D1[1])}L${r1(C1[0])},${r1(C1[1])}Z" fill="${P7.mix(m2, cols)}" stroke="${P7.mix(m2, cols)}" stroke-width=".4"/>`; } }
        zs.forEach(z => { const [x, yy] = triXY(z.c, x0, y0, S); svg += `<circle cx="${r1(x)}" cy="${r1(yy)}" r="2.6" fill="none" stroke="#1d1d1f" stroke-width="1"><title>${esc(z.name)}</title></circle>`; });
        const lab = clamp(fs * .75, 8, 13);
        svg += T(x0 - 2, y0 + hh + lab, names[0], {anchor: 'start', size: lab, weight: 700}) + T(x0 + S + 2, y0 + hh + lab, names[1], {anchor: 'end', size: lab, weight: 700}) + T(x0 + S / 2, y0 - lab * .7, names[2], {anchor: 'middle', size: lab, weight: 700});
        return {svg: svg + '</g>', h: hh + fs * 1.4 + lab * 2.2};
    }
    function ternarymap(spec, W, fs) {
        const o = spec.o || {}, mode = o.mode === 'side' ? 'side' : o.mode === 'ms' && o.ta && o.tb && o.tc ? 'ms' : 'ev', lvl = lvlOf(o), byPlace = o.zoneLevel === 'place', B0 = bases(spec, W); if (B0.wait) return B0.wait;
        if (!byPlace) { const w0 = needZones(spec, W, lvl); if (w0) return w0; }
        const D = mode === 'ms' ? TMS.map(([k, , c]) => [k, tmsLabel(o, k), c]) : TRI[mode], cols = D.map(x => color(o['col' + x[0]], x[2])), names = D.map(x => (mode === 'ms' ? x[1] : i18n(x[1])));
        const keyOf = mode === 'side' ? r => str(r.side, 2) : mode === 'ms' ? r => (r.tk ? str(r.tk, 3) : r.ms === o.ta ? 'ta' : r.ms === o.tb ? 'tb' : r.ms === o.tc ? 'tc' : '') : r => evOf(r);
        const all = locate(spec, B0.list), zOf = byPlace ? null : zoneFinder(lvl), Z = new Map(), minN = Math.round(optN(o, 'minN', 3, 1, 500));
        all.pts.forEach(p => { const c = D.findIndex(x => x[0] === keyOf(p.r)); if (c < 0) return; let k, name, z = null, lon = p.lon, lat = p.lat;
            if (byPlace) { k = `${r2(p.lon)}|${r2(p.lat)}`; name = p.place; } else { z = zOf(p); if (!z) return; k = z.id; name = z.name; lon = z.label[0]; lat = z.label[1]; }
            let e = Z.get(k); if (!e) Z.set(k, e = {k, z, name, lon, lat, c: [0, 0, 0], pids: []}); e.c[c]++; if (p.pid) e.pids.push(p.pid); });
        const zs = [...Z.values()].map(e => ({...e, n: e.c[0] + e.c[1] + e.c[2]})).sort((a, b) => b.n - a.n), ok = zs.filter(e => e.n >= minN), few = zs.filter(e => e.n < minN), hid = uid('p7h');
        const zTip = e => `${e.name} : ${D.map((x, i) => `${names[i]} ${e.c[i]} (${Math.round(e.c[i] / (e.n || 1) * 100)} %)`).join(' · ')}`;
        const byId = new Map(zs.map(e => [e.k, e])), land = color(o.zoneColor, GC.LAND);
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat]), byPlace ? null : z => { const e = byId.get(z.id); return !e ? {fill: land, title: ''} : {fill: e.n < minN ? `url(#${hid})` : P7.mix(e.c, cols), title: zTip(e) + (e.n < minN ? ' · ' + i18n('trop peu') : '')}; }, byPlace ? '' : lvl);
        if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...zs.map(e => e.n));
        let svg = `<g data-c2-total="${all.pts.length}"></g>${hatchDef(hid)}` + F.open;
        zs.forEach(e => { const [x, y] = pr.p(e.lon, e.lat); if (!Number.isFinite(x)) return; const fillC = e.n < minN ? `url(#${hid})` : P7.mix(e.c, cols);
            svg += `<g class="p7-tern" data-p7-zone="${esc(e.name)}" data-p7-c="${e.c.join(',')}" data-p7-fill="${e.n < minN ? 'few' : fillC}" data-c2-pids="${pidsAttr(e.pids)}">${tip(zTip(e))}`;
            if (byPlace) svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(clamp(w / 45, 4, 18) * Math.sqrt(e.n / maxN) + 2)}" fill="${fillC}" stroke="#fff" stroke-width="1"/>`;
            svg += '</g>'; });
        svg += F.close;
        let H = F.h, tail = '';
        if (zs.length) { const L = ternaryLegend(H, w, fs, cols, names, ok.slice(0, 120)); tail += L.svg; H += L.h; }
        const ft = foot({...F, h: H}, spec, fs, all, [['sum', zs.length ? i18n('{n} zones · {f} avec trop peu (moins de {min}, hachurées)', {n: String(ok.length), f: String(few.length), min: String(minN)}) : ''],
            ['note', zs.length ? i18n('Chaque zone a la couleur du mélange : toute « {a} », elle est de la couleur de {a} ; au milieu du triangle, les trois sont à parts égales.', {a: names[0]}) : '']]);
        svg += tail + ft.svg; if (!zs.length) svg += emptyMsg(w, h, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        return {h: ft.h, svg, legend: [...D.map((x, i) => ({label: names[i], color: cols[i]})), ...(few.length ? [{label: `▨ ${i18n('trop peu (moins de {n})', {n: String(minN)})}`, color: '#d9d4ca'}] : [])], geo: F.geo,
            desc: i18n('Carte à trois chiffres : {a}, {b}, {c}.', {a: names[0], b: names[1], c: names[2]})};
    }
    const ternApp = {
        html: () => pane('△ Les événements de ta généalogie', 'Les trois parts sont comptées zone par zone. « Côté père / côté mère » : d’après la personne de départ. Jamais un vivant ni une fiche confidentielle.',
            popField() + sel('mode', 'Les trois chiffres', [['ev', 'Naissances, mariages, décès'], ['side', 'Côté père, côté mère, les deux'], ['ms', 'Trois données de ma base (« Ce qu’on compte »)']]) + tmsSelects()),
        bind: (box, io) => { const tms = () => { const on = val(box, 'mode') === 'ms'; box.querySelectorAll('.p7-tms').forEach(l => { l.hidden = !on; }); };
            box.querySelector('[data-cq="mode"]')?.addEventListener('change', tms); tms();
            bindGo(box, async () => { const mode = val(box, 'mode') || 'ev';
            if (mode === 'ms') { // trois mesures, chacune lue dans la base avec son lieu (jamais un vivant ni une fiche confidentielle : diagram_app_count)
                const O = DGO(); if (!O?.items) throw new Error(i18n('Les données de ma base ne sont pas chargées.'));
                const keys = TMS.map(([k]) => val(box, k) || TMS_DEF[k]); if (new Set(keys).size < 3) throw new Error(i18n('Choisis trois données différentes.'));
                const f = {pop: val(box, 'pop') === 'all' ? '' : val(box, 'pop'), root: startId()}, s = io.spec(); s.rows = []; s.places = {...(s.places || {})};
                const got = await Promise.all(keys.map(k => O.items(k, f)));
                got.forEach((r, i) => { const m = O.mapRows(r, keys[i]); m.rows.forEach(x => { x.tk = TMS[i][0]; }); s.rows.push(...m.rows); Object.assign(s.places, m.places); });
                s.rows = s.rows.slice(0, 60000); s.unplaced = [];
                s.o = {...(s.o || {}), map: s.o?.map || 'fr', mode: 'ms', ta: keys[0], tb: keys[1], tc: keys[2], title: keys.map(k => O.mLabel(k)).join(' · '), source: i18n('Source : ta généalogie (événements situés).')};
                if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'événement'); }
            const r = await get7({what: 'events', ev: 'births,marriages,deaths', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, evRow(r), {mode, title: i18n(mode === 'side' ? 'Côté père, côté mère' : 'Naissances, mariages, décès'), source: i18n('Source : ta généalogie (événements situés).')});
            if (mode === 'side') s.rows = s.rows.filter(x => x.side);
            if (!s.rows.length) throw new Error(i18n(mode === 'side' ? 'Aucun ancêtre avec un lieu : choisis une personne de départ qui a des ancêtres.' : 'Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'événement'); }); },
    };
    P2.add('ternarymap', {icon: '△', label: 'Carte à trois chiffres (le mélange de trois parts)', render: GC.remember(ternarymap), legend: 'bottom', resolve: resolveWith(['label'], true),
        grids: EV_GRID, options: [REC, C('mode', 'Les trois chiffres', 'select', {choices: [['ev', 'Naissances, mariages, décès'], ['side', 'Côté père, côté mère, les deux'], ['ms', 'Trois données de ma base (« Ce qu’on compte »)']]}),
            ...TMS.map(([k, l]) => C('l' + k, i18n('{x} : son nom', {x: i18n(l)}), 'text', {when: s => s.o?.mode === 'ms'})),
            C('zoneLevel', 'Zones', 'select', {choices: [['', 'Les départements (France)'], ['reg', 'Les régions (France)'], ['pays', 'Les pays (Europe)'], ['place', 'Les lieux (des ronds)']]}),
            C('minN', 'Trop peu : moins de', 'number', {min: 1, max: 500, def: 3, unit: i18n('événements')}), ...zoneOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Naissances, mariages, décès'), map: 'fr', mode: 'ev'}, rows: EV_SAMPLE()}), fromApp: ternApp,
        describe: spec => i18n('Carte à trois chiffres : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ ⬡ Zones d'influence (Voronoï) ═════════ */
    /** la cellule de chaque site (pixels) : le cadre coupé par les demi-plans « plus près de i que de j » — celle de GC si elle est là */
    P7.voronoi = (pts, w, h) => {
        if (typeof GC.voronoi === 'function') return GC.voronoi(pts, w, h);
        const clip = (poly, ax, ay, bx, by) => { const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, side = (x, y) => (x - mx) * dx + (y - my) * dy, out = [];
            for (let k = 0; k < poly.length; k++) { const [x1, y1] = poly[k], [x2, y2] = poly[(k + 1) % poly.length], s1 = side(x1, y1), s2 = side(x2, y2);
                if (s1 <= 0) out.push([x1, y1]); if ((s1 < 0 && s2 > 0) || (s1 > 0 && s2 < 0)) { const t = s1 / (s1 - s2); out.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]); } }
            return out; };
        return pts.map((a, i) => { let poly = [[-2, -2], [w + 2, -2], [w + 2, h + 2], [-2, h + 2]];
            const near = pts.map((b, j) => [j, (b.x - a.x) ** 2 + (b.y - a.y) ** 2]).filter(([j]) => j !== i).sort((p, q) => p[1] - q[1]);
            for (const [j, d2] of near) { const r = Math.max(...poly.map(([x, y]) => (x - a.x) ** 2 + (y - a.y) ** 2)); if (d2 > 4 * r) break; if (d2 < 1e-6) continue; poly = clip(poly, a.x, a.y, pts[j].x, pts[j].y); if (poly.length < 3) break; }
            return poly; });
    };
    const PAL = ['#1f6fd1', '#e8890c', '#2f9e44', '#c92a2a', '#7b4fb0', '#0e7f99', '#c2255c', '#8a6a2f', '#5c940d', '#3b5bdb'];
    const SIDE = {p: ['Côté père', '#1864ab'], m: ['Côté mère', '#d9480f'], b: ['Les deux', '#2b8a3e']};
    const surnameOf = r => { const s = str(r.surname, 60) || (String(r.name ?? '').match(/\b(\p{Lu}[\p{Lu}'’ -]{1,})$/u) || [])[1] || ''; return s.trim().toUpperCase(); };
    function voronoimap(spec, W, fs) {
        const o = spec.o || {}, by = ['side', 'ev'].includes(o.colorBy) ? o.colorBy : 'surname', B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const all = locate(spec, B0.list), catOf = by === 'side' ? r => str(r.side, 2) : by === 'ev' ? evOf : surnameOf;
        const pts = all.pts.filter(p => catOf(p.r));
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, Pm = new Map();
        pts.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x)) return; const k = `${Math.round(x * 2)}|${Math.round(y * 2)}`; let e = Pm.get(k); if (!e) Pm.set(k, e = {x, y, place: p.place, c: new Map(), n: 0, pids: []}); e.n++; const c = catOf(p.r); e.c.set(c, (e.c.get(c) || 0) + 1); if (p.pid) e.pids.push(p.pid); });
        const sites = [...Pm.values()].filter(s => s.x > -w && s.x < 2 * w && s.y > -h && s.y < 2 * h).slice(0, 2000);
        sites.forEach(s => { s.top = [...s.c].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))[0][0]; });
        const tot = new Map(); sites.forEach(s => tot.set(s.top, (tot.get(s.top) || 0) + 1));
        const order = [...tot].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).map(x => x[0]);
        const colOf = c => (by === 'side' ? SIDE[c]?.[1] : by === 'ev' ? EVC[c]?.[1] : order.indexOf(c) < PAL.length ? PAL[order.indexOf(c)] : '#9aa0a6') || '#9aa0a6';
        const wordOf = c => (by === 'side' ? i18n(SIDE[c]?.[0] || c) : by === 'ev' ? i18n(EVC[c]?.[0] || c) : c);
        const cells = P7.voronoi(sites, w, h);
        let svg = `<g data-c2-total="${pts.length}" data-p7-sites="${sites.length}"></g>${F.landClip}` + F.open + `<g clip-path="${F.landRef}" stroke="#ffffff" stroke-width="${r2(clamp(w / 900, .5, 1.2))}" stroke-linejoin="round">`;
        sites.forEach((s, i) => { const c = cells[i]; if (!c || c.length < 3) return;
            svg += `<path class="p7-cell" data-p7-place="${esc(s.place)}" data-p7-top="${esc(s.top)}" data-p7-site="${r1(s.x)},${r1(s.y)}" data-p7-poly="${c.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(';')}" data-c2-pids="${pidsAttr(s.pids)}" d="M${c.map(([x, y]) => `${r1(x)},${r1(y)}`).join('L')}Z" fill="${colOf(s.top)}" fill-opacity="${r2(clamp(num(o.opacity) || .6, .1, 1))}"><title>${esc(`${s.place} : ${[...s.c].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${wordOf(k)} ${n}`).join(' · ')}`)}</title></path>`; });
        svg += '</g>';
        if (o.sites !== false) sites.forEach(s => { if (s.x >= 0 && s.x <= w && s.y >= 0 && s.y <= h) svg += `<circle cx="${r1(s.x)}" cy="${r1(s.y)}" r="${r2(clamp(w / 400, 1.5, 3.5))}" fill="#1d1d1f" fill-opacity=".8" pointer-events="none"/>`; });
        if (o.placeLabels !== 'none') [...sites].sort((a, b) => b.n - a.n).slice(0, o.placeLabels === 'all' ? 80 : 10).forEach(s => { if (s.x > 0 && s.x < w && s.y > 0 && s.y < h) svg += T(s.x + 4, s.y - 5, s.place, {size: clamp(fs * .68, 7, 13), weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'}); });
        svg += F.close;
        const ft = foot(F, spec, fs, all, [['sum', sites.length ? i18n('{n} lieux, chacun avec sa zone', {n: String(sites.length)}) : ''],
            ['note', sites.length ? i18n('Chaque zone rassemble les endroits plus proches de ce lieu que de tout autre lieu de la famille (zones de Voronoï). Sa couleur : ce qui domine à ce lieu.') : '']]);
        svg += ft.svg; if (!sites.length) svg += emptyMsg(w, h, fs, all.pts.length ? 'Rien à colorer pour ce choix.' : 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const legend = order.slice(0, by === 'surname' ? PAL.length : 5).map(c => ({label: `${wordOf(c)} · ${pl(tot.get(c), 'lieu')}`, color: colOf(c)}));
        if (by === 'surname' && order.length > PAL.length) legend.push({label: i18n('Autres noms'), color: '#9aa0a6'});
        return {h: ft.h, svg, legend, geo: F.geo, desc: i18n('Zones d’influence : {n}.', {n: pl(sites.length, 'lieu')})};
    }
    const voroApp = (head, help, colorBy, title) => ({
        html: () => pane(head, help, popField() + sel('colorBy', 'Couleur selon', [['surname', 'Le nom de famille le plus présent'], ['side', 'Le côté (père, mère, les deux)'], ['ev', 'La sorte d’événement la plus présente']], colorBy) + evChecks()),
        bind: (box, io) => bindGo(box, async () => { const ev = [...box.querySelectorAll('[data-cq="ev"]:checked')].map(x => x.value).join(',') || 'births', cb = val(box, 'colorBy') || colorBy;
            const r = await get7({what: 'events', ev, ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, evRow(r), {colorBy: cb, title: i18n(title), source: i18n('Source : ta généalogie (événements situés).')});
            if (cb === 'side') s.rows = s.rows.filter(x => x.side);
            if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'événement'); }),
    });
    P2.add('voronoimap', {icon: '⬡', label: 'Zones d’influence (Voronoï : la zone de chaque lieu)', render: GC.remember(voronoimap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: EV_GRID, options: [REC, C('colorBy', 'Couleur selon', 'select', {choices: [['surname', 'Le nom de famille le plus présent'], ['side', 'Le côté (père, mère, les deux)'], ['ev', 'La sorte d’événement la plus présente']]}),
            C('opacity', 'Force des couleurs', 'range', {min: .1, max: 1, step: .05, def: .6}), C('sites', 'Montrer les lieux', 'check', {def: true}),
            C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Les plus grands'], ['all', 'Tous'], ['none', 'Aucun']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les villages de chaque nom'), map: 'fr', colorBy: 'surname'}, rows: EV_SAMPLE()}),
        fromApp: voroApp('⬡ Les lieux de ta généalogie', 'Chaque lieu où il s’est passé quelque chose a sa zone. Jamais un vivant ni une fiche confidentielle.', 'surname', 'Les zones d’influence de la famille'),
        describe: spec => i18n('Zones d’influence : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ ⚑ Plus présent qu'attendu ═════════ */
    const POP_FILE = 'assets/data/tn2-sgf-recensements.json.gz', POP_TABLE = 'REC_T234';
    let POPD = null, popP = null, popErr = ''; const popWait = new Map();
    /** le tableau « Population légale par département aux divers recensements » (1801-1921) : copie en lecture de ext.diagramCartesPlus3 */
    function parsePop(f) {
        const t = (f?.tables || []).find(x => x.id === POP_TABLE), data = f?.data?.[POP_TABLE]; if (!t || !Array.isArray(data)) throw new Error(i18n('Chiffres de population introuvables.'));
        const cols = []; (t.cols || []).forEach((c, j) => { const m = String(c).match(/^Population légale par département aux divers recensements, (1[89]\d\d|19[0-2]\d)\b/); if (m) cols.push([j, Number(m[1])]); });
        const units = [];
        data.forEach(r => { const u = f.units?.[r[0]]; if (!u || u[1] !== 'D' || !Array.isArray(u[2])) return; const v = {};
            cols.forEach(([j, y]) => { const x = r[j + 1]; if (typeof x === 'number' && Number.isFinite(x) && x > 1000 && x < 2e7) v[y] = x; });
            units.push({n: String(u[0]), deps: u[2].map(String), sgf: String(u[3] || ''), v}); });
        return {years: cols.map(c => c[1]), units, meta: {url: String(f.url || 'https://www.insee.fr/fr/statistiques/2653233'), mention: String(f.mention || 'Source : Insee')}};
    }
    function popFor(P, year) {
        const P3 = ext.diagramCartesPlus3; if (typeof P3?.popFor === 'function') return P3.popFor(P, year);
        const claim = new Map();
        P.units.forEach(u => { const pop = u.v[year]; if (!pop) return; const deps = u.sgf === '68' && !u.deps.includes('68') && year < 1872 ? ['68', ...u.deps] : u.deps;
            deps.forEach(d => { const c = claim.get(d); if (!c || deps.length < c.deps.length) claim.set(d, {u, deps, pop}); }); });
        const units = new Map(); claim.forEach((c, d) => { let x = units.get(c.u); if (!x) units.set(c.u, x = {n: c.u.n, pop: c.pop, deps: []}); x.deps.push(d); });
        return {year, byDep: new Map([...claim].map(([d, c]) => [d, units.get(c.u)])), units: [...units.values()]};
    }
    async function readGz(r) {
        const buf = new Uint8Array(await r.arrayBuffer()); if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') throw new Error(i18n('Ce navigateur ne sait pas ouvrir ces fichiers.'));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    /** les chiffres de population : ceux déjà chargés par ‰ (ext.diagramCartesPlus3.loadPop), sinon le fichier livré avec l'app */
    function loadPop() {
        if (POPD) return Promise.resolve(POPD);
        if (!popP) {
            const P3 = ext.diagramCartesPlus3;
            popP = (typeof P3?.loadPop === 'function' ? P3.loadPop() : fetch(`${POP_FILE}?v=1`, {credentials: 'same-origin'}).then(r => { if (!r.ok) throw new Error(i18n('Chiffres de population introuvables.')); return readGz(r); }).then(parsePop))
                .then(P => { POPD = P; popErr = ''; redraw(); return P; }).catch(e => { popP = null; popErr = e?.message || String(e); redraw(); throw e; });
        }
        return popP;
    }
    function redraw() {
        if (typeof document === 'undefined' || !document.querySelectorAll) return;
        setTimeout(() => document.querySelectorAll('[data-cq7-popwait]').forEach(el => { const tok = el.getAttribute('data-cq7-popwait'), wv = popWait.get(tok), root = el.closest('svg'); if (!wv || !root?.parentNode) return; popWait.delete(tok); try { root.outerHTML = DR.svg(wv.spec, wv.width); } catch (_) {} }), 30);
    }
    const nearest = (years, y) => years.reduce((b, x) => (Math.abs(x - y) < Math.abs(b - y) ? x : b), years[0]);
    /** observé / attendu par unité d'alors : attendu = total × part de la population ; écart = (O − A) / √A (loi de Poisson) ;
     *  neigh : avec les unités voisines (centres à moins de km), à la façon de Getis-Ord ; cls : -1 moins, 0 comme attendu, 1 plus */
    P7.hotspots = (counts, PY, {neigh = false, centers = null, km = 130, zcut = 2} = {}) => {
        const U = PY.units.map(u => ({...u, O: u.deps.reduce((s, d) => s + (counts.get(d) || 0), 0)})), popT = U.reduce((a, u) => a + u.pop, 0), tot = U.reduce((a, u) => a + u.O, 0);
        U.forEach(u => { u.E = popT ? tot * u.pop / popT : 0; u.ratio = u.E > 0 ? u.O / u.E : NaN; });
        U.forEach(u => { let O = u.O, E = u.E;
            if (neigh && centers) { const c = centers.get(u.n); if (c) U.forEach(v => { if (v === u) return; const c2 = centers.get(v.n); if (c2 && KM(c, c2) <= km) { O += v.O; E += v.E; } }); }
            u.z = E > 0 ? (O - E) / Math.sqrt(E) : 0; u.cls = u.z >= zcut ? 1 : u.z <= -zcut ? -1 : 0; });
        return {units: U, total: tot};
    };
    const HOT = {plus2: '#c2410c', plus: '#fd9a4d', same: '#ece6d8', moins: '#74b4ee', moins2: '#1c62b5'};
    const hotCol = u => (u.cls > 0 ? (u.ratio >= 2 ? HOT.plus2 : HOT.plus) : u.cls < 0 ? (u.ratio <= .5 ? HOT.moins2 : HOT.moins) : HOT.same);
    const HWHAT = [['births', 'Naissances'], ['deaths', 'Décès'], ['marriages', 'Mariages'], ['all', 'Tous les événements']];
    const hWord = w => i18n((HWHAT.find(x => x[0] === w) || HWHAT[0])[1]);
    const hPick = (w, r) => { const c = evOf(r); return w === 'all' ? c !== 'o' : c === ({births: 'b', deaths: 'd', marriages: 'm'}[w] || 'b'); };
    function hotspotmap(spec, W, fs) {
        const o = {...(spec.o || {}), map: 'fr', level: 'dep'}, sp2 = {...spec, o}, B0 = bases(sp2, W); if (B0.wait) return B0.wait;
        const w0 = needZones(sp2, W, 'dep'); if (w0) return w0;
        const what = opt(o, 'what', 'births'), all = locate(sp2, B0.list), zOf = zoneFinder('dep');
        const inF = all.pts.filter(p => hPick(what, p.r)), dated = inF.filter(p => p.y !== null && p.y >= 1801 && p.y <= 1921), late = inF.length - dated.length;
        const counts = new Map(); let abroad = 0; dated.forEach(p => { const z = zOf(p); if (!z || z.outre) { abroad++; return; } counts.set(z.id, (counts.get(z.id) || 0) + 1); });
        const ys = dated.map(p => p.y).sort((a, b) => a - b), deps = GC.loaded('fr-departements'), hid = uid('p7x'), land = color(o.zoneColor, GC.LAND);
        let tok = '', cy = null, R = null, noPopN = 0, noPopDeps = [];
        if (POPD) {
            cy = String(o.census ?? '').trim() ? nearest(POPD.years, num(o.census)) : nearest(POPD.years, ys.length ? ys[Math.floor(ys.length / 2)] : 1851);
            const PY = popFor(POPD, cy), centers = new Map(PY.units.map(u => { const zs = u.deps.map(d => deps.zones.find(z => z.id === d)).filter(Boolean); return [u.n, zs.length ? [zs.reduce((a, z) => a + z.label[0], 0) / zs.length, zs.reduce((a, z) => a + z.label[1], 0) / zs.length] : null]; }));
            R = P7.hotspots(counts, PY, {neigh: o.neigh === 'yes', centers}); R.byDep = new Map(); R.units.forEach(u => u.deps.forEach(d => R.byDep.set(d, u)));
            counts.forEach((n, d) => { if (!PY.byDep.get(d)) { noPopN += n; noPopDeps.push(d); } });
        } else if (!popErr) { loadPop().catch(() => {}); tok = uid('w'); popWait.set(tok, {spec: {...spec}, width: W + 32}); if (popWait.size > 200) popWait.delete(popWait.keys().next().value); }
        const nf = v => (Number.isFinite(v) ? fmt(Math.round(v * 10) / 10) : '—');
        const fillOf = z => { if (z.outre) return {fill: land, title: ''}; if (!R) return {fill: tok ? '#eef2f6' : `url(#${hid})`, title: `${z.name} (${z.id})`};
            const u = R.byDep.get(z.id); if (!u) return {fill: `url(#${hid})`, title: `${z.name} (${z.id}) : ${i18n('pas de chiffre de population')} (${cy})`};
            const word = u.cls > 0 ? i18n('Plus qu’attendu') : u.cls < 0 ? i18n('Moins qu’attendu') : i18n('Comme attendu');
            return {fill: hotCol(u), title: `${z.name} (${z.id}) : ${word} — ${i18n('{o} vus, {e} attendus (× {r})', {o: String(u.O), e: nf(u.E), r: nf(u.ratio)})} · ${i18n('écart {z}', {z: nf(u.z)})}${u.deps.length > 1 ? ` · ${u.n} (${[...u.deps].sort().join(', ')})` : ''}`}; };
        const F = frame(sp2, W, fs, o.fit === true ? dated.map(p => [p.lon, p.lat]) : [], fillOf, 'dep'); if (F.wait) return F.wait;
        const {w} = F;
        let svg = `<g data-c2-total="${dated.length}"${cy ? ` data-p7-census="${cy}"` : ''}${tok ? ` data-cq7-popwait="${tok}"` : ''}></g>${hatchDef(hid)}` + F.open;
        if (R && o.labels !== 'none') R.units.forEach(u => { if (!u.O && u.cls === 0) return; const z = deps.zones.find(zz => zz.id === u.deps[0]); if (!z) return; const [x, y] = F.pr.p(z.label[0], z.label[1]);
            svg += `<g class="p7-hot" data-p7-dep="${esc(u.deps.join(','))}" data-p7-o="${u.O}" data-p7-e="${r2(u.E)}" data-p7-z="${r2(u.z)}" data-p7-cls="${u.cls}">` + (o.labels === 'ratio' || !o.labels ? T(x, y, `×${nf(u.ratio)}`, {anchor: 'middle', size: clamp(fs * .62, 6.5, 12), weight: 700, fill: u.cls !== 0 && (u.ratio >= 2 || u.ratio <= .5) ? '#ffffff' : '#1d1d1f'}) : '') + '</g>'; });
        if (tok) svg += T(w / 2, F.h / 2, i18n('Chargement des chiffres de population…'), {anchor: 'middle', size: fs, fill: '#555', halo: '#ffffffcc'});
        svg += F.close;
        let H = F.h;
        const lines = [];
        if (R) { const plus = R.units.filter(u => u.cls > 0).length, moins = R.units.filter(u => u.cls < 0).length;
            lines.push(['sum', i18n('{n} de 1801 à 1921 · recensement de {y} · {p} départements plus qu’attendu, {m} moins', {n: `${hWord(what)} : ${dated.length}`, y: String(cy), p: String(plus), m: String(moins)})]);
            lines.push(['note', i18n('Comment lire : si la famille était répartie comme toute la population de {y}, chaque département aurait sa part d’événements (« attendus »). « × 2 » veut dire deux fois plus que cette part. Un département n’est coloré « plus » ou « moins » que si l’écart est trop grand pour être le hasard (écart d’au moins 2).', {y: String(cy)})]);
            lines.push(['note', i18n('Seulement la France, de 1801 à 1921 (recensements de la Statistique générale de la France) : {a} événements hors de ces années et {b} hors de France ne sont pas comptés{c}.', {a: String(late), b: String(abroad), c: noPopN ? ' ; ' + i18n('{n} dans un département sans chiffre de population ({d})', {n: String(noPopN), d: noPopDeps.sort().join(', ')}) : ''})]);
        } else if (popErr) lines.push(['note', `⚑ ${popErr}`]);
        const ft = foot({...F, h: H}, spec, fs, all, lines); svg += ft.svg; H = ft.h;
        if (POPD?.meta?.url) { const Ls = wrap(i18n('Population : Insee, Statistique générale de la France, recensements 1801-1921, Licence Ouverte 2.0'), w - 2 - fs, fs * .72);
            svg += `<a href="${esc(POPD.meta.url)}" target="_blank" rel="noopener noreferrer"><title>${esc(POPD.meta.url)}</title>${Ls.map((l, i) => `<text class="p7-popsrc" x="0" y="${r1(H + fs * .6 + i * fs * .95)}" font-size="${r2(fs * .72)}" fill="#2563c9" dominant-baseline="middle">${i ? '' : '↗ '}${esc(l)}</text>`).join('')}</a>`; H += fs * .5 + Ls.length * fs * .95; }
        if (!all.pts.length) svg += emptyMsg(w, F.h, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const legend = [{label: i18n('Bien plus qu’attendu (× 2 ou plus)'), color: HOT.plus2}, {label: i18n('Plus qu’attendu'), color: HOT.plus}, {label: i18n('Comme attendu'), color: HOT.same}, {label: i18n('Moins qu’attendu'), color: HOT.moins}, {label: i18n('Bien moins qu’attendu (÷ 2 ou moins)'), color: HOT.moins2}, {label: `▨ ${i18n('pas de chiffre de population')}`, color: '#d9d4ca'}];
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Plus présent qu’attendu : {what}, recensement de {y}.', {what: hWord(what).toLowerCase(), y: String(cy ?? '—')})};
    }
    const hotApp = {
        html: () => pane('⚑ Les événements de ta généalogie en France', 'Comptés par département, de 1801 à 1921. Jamais un vivant ni une fiche confidentielle.', popField() + sel('what', 'Quels événements', HWHAT)),
        bind: (box, io) => bindGo(box, async () => { const what = val(box, 'what') || 'births', ev = what === 'all' ? 'births,marriages,deaths' : what;
            const r = await get7({what: 'events', ev, ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, evRow(r), {what, title: i18n('Où la famille est plus présente qu’attendu'), source: i18n('Source : ta généalogie (événements situés) ; population : Insee, SGF.')});
            if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'événement'); }),
    };
    P2.add('hotspotmap', {icon: '⚑', label: 'Plus présent qu’attendu (selon la population, 1801-1921)', render: GC.remember(hotspotmap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: EV_GRID, options: [REC, C('what', 'Quels événements', 'select', {choices: HWHAT}),
            C('census', 'Recensement (vide = le plus proche du milieu de tes dates)', 'select', {choices: [['', 'Le plus proche'], ...[1801, 1821, 1831, 1841, 1851, 1856, 1861, 1866, 1872, 1876, 1881, 1886, 1891, 1896, 1901, 1906, 1911, 1921].map(y => [String(y), String(y)])]}),
            C('neigh', 'Écart', 'select', {choices: [['', 'Département seul'], ['yes', 'Avec les départements voisins (lissé)']]}), C('labels', 'Chiffres sur la carte', 'select', {choices: [['', 'Le rapport (× 2…)'], ['none', 'Aucun']]}),
            C('fit', 'Cadrer sur les événements (sinon : la France entière)', 'check', {def: false}), C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND}), C('borderColor', 'Couleur des limites', 'color', {def: '#cfcabe'}), C('showMissing', 'Signaler les lieux sans position', 'check', {def: true}),
            ...mapOpts.filter(x => ['proj'].includes(x.k))],
        sample: () => ({o: {title: i18n('Où la famille est plus présente qu’attendu'), map: 'fr', what: 'all'}, rows: EV_SAMPLE(true).map((r, i) => ({...r, date: String(1801 + (i * 13) % 120)}))}), fromApp: hotApp,
        describe: spec => i18n('Plus présent qu’attendu : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ « Graphique » : des points de départ tout prêts pour « Depuis l'app » ═════════ */
    const ALL_EV = ['births', 'marriages', 'deaths', 'residences'];
    const EVSETS = [['Tous les événements', {'[data-cq="ev"]': ALL_EV, '[data-cq="pop"]': 'all'}], ['Les naissances', {'[data-cq="ev"]': ['births'], '[data-cq="pop"]': 'all'}], ['Mes ancêtres', {'[data-cq="ev"]': ALL_EV, '[data-cq="pop"]': 'anc'}]];
    const PRESETS = {dotdensity: EVSETS, contourmap: EVSETS, minichartmap: EVSETS,
        surfacemap: ATTR_Q.map(([k, l]) => [l, {'[data-cq="attr"]': k, '[data-cq="pop"]': 'all'}]),
        ternarymap: [['Naissances, mariages, décès', {'[data-cq="mode"]': 'ev', '[data-cq="pop"]': 'all'}], ['Côté père, côté mère, les deux', {'[data-cq="mode"]': 'side', '[data-cq="pop"]': 'anc'}],
            ['Mes ancêtres : naissances, mariages, décès', {'[data-cq="mode"]': 'ev', '[data-cq="pop"]': 'anc'}],
            ['Hommes, femmes, enfants morts avant 5 ans', {'[data-cq="mode"]': 'ms', '[data-cq="ta"]': 'p_men', '[data-cq="tb"]': 'p_women', '[data-cq="tc"]': 'p_infant', '[data-cq="pop"]': 'all'}],
            ['Départs, arrivées, restés', {'[data-cq="mode"]': 'ms', '[data-cq="ta"]': 'mv_dep', '[data-cq="tb"]': 'mv_arr', '[data-cq="tc"]': 'mv_stay', '[data-cq="pop"]': 'all'}],
            ['Résidences, recensements, professions', {'[data-cq="mode"]': 'ms', '[data-cq="ta"]': 'ev_resi', '[data-cq="tb"]': 'ev_cens', '[data-cq="tc"]': 'ev_occu', '[data-cq="pop"]': 'all'}],
            ['Contrats de mariage, divorces, testaments', {'[data-cq="mode"]': 'ms', '[data-cq="ta"]': 'ev_marc', '[data-cq="tb"]': 'ev_div', '[data-cq="tc"]': 'ev_will', '[data-cq="pop"]': 'all'}],
            ['Ancêtres côté père, côté mère, et descendants', {'[data-cq="mode"]': 'ms', '[data-cq="ta"]': 'p_pat', '[data-cq="tb"]': 'p_mat', '[data-cq="tc"]': 'p_desc', '[data-cq="pop"]': 'all'}]],
        voronoimap: [['Les villages de chaque nom', {'[data-cq="colorBy"]': 'surname', '[data-cq="ev"]': ALL_EV}], ['Les villages de chaque côté', {'[data-cq="colorBy"]': 'side', '[data-cq="pop"]': 'anc', '[data-cq="ev"]': ALL_EV}], ['La sorte d’événement qui domine', {'[data-cq="colorBy"]': 'ev', '[data-cq="ev"]': ALL_EV}]],
        hotspotmap: [['Les naissances', {'[data-cq="what"]': 'births', '[data-cq="pop"]': 'all'}], ['Les décès', {'[data-cq="what"]': 'deaths', '[data-cq="pop"]': 'all'}], ['Mes ancêtres (tous les événements)', {'[data-cq="what"]': 'all', '[data-cq="pop"]': 'anc'}]]};
    function presets() { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v; }); }
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);

    ext.diagramCartesPlus7 = {PRESETS, presets, P7, loadPop, parsePop, popFor, setPopulation: f => { POPD = parsePop(f); popErr = ''; return POPD; },
        KINDS: ['dotdensity', 'contourmap', 'surfacemap', 'minichartmap', 'ternarymap', 'voronoimap', 'hotspotmap']};
})();
