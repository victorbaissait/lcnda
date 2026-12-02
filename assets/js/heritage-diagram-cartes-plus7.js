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
    function dotdensity(spec, W, fs) {
        const o = spec.o || {}, lvl = lvlOf(o), B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const w0 = needZones(spec, W, lvl); if (w0) return w0;
        const all = locate(spec, B0.list), zOf = zoneFinder(lvl), Z = new Map(); let out = 0;
        all.pts.forEach(p => { const z = zOf(p); if (!z) { out++; return; } let e = Z.get(z.id); if (!e) Z.set(z.id, e = {z, n: 0, by: {}, pids: []}); const c = evOf(p.r); e.n++; e.by[c] = (e.by[c] || 0) + 1; if (p.pid) e.pids.push(p.pid); });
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
            P.forEach(([lo, la], i) => { const [x, y] = pr.p(lo, la); if (!Number.isFinite(x)) return; used.add(cats[i]); svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(r)}" fill="${EVC[cats[i]][1]}" fill-opacity=".9"/>`; });
            svg += '</g>'; dots += P.length;
        });
        svg += F.close;
        const ft = foot(F, spec, fs, all, [['sum', all.pts.length ? i18n('{a} · {b} · 1 point = {u}', {a: pl(total, 'événement'), b: pl(dots, 'point'), u: fmt(unit)}) + (out ? ' · ' + i18n('{n} hors des zones', {n: String(out)}) : '') : ''],
            ['note', all.pts.length ? i18n('Les points sont posés au hasard dans leur zone : un point ne montre pas un lieu précis, seulement combien il y a d’événements dans la zone.') : '']]);
        svg += ft.svg; if (!all.pts.length) svg += emptyMsg(w, F.h, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const legend = [{label: i18n('1 point = {n}', {n: pl(unit, 'événement')}), color: '#8880'}, ...['b', 'm', 'd', 'r', 'o'].filter(c => used.has(c)).map(c => ({label: i18n(EVC[c][0]), color: EVC[c][1]}))];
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
        for (const s of adj.keys()) {
            if (seen.has(s)) continue; const ring = []; let prev = null, cur = s, closed = false;
            for (let guard = 0; guard < 1e6; guard++) { seen.add(cur); const q = ept.get(cur), lq = ring[ring.length - 1]; if (!lq || Math.abs(lq[0] - q[0]) + Math.abs(lq[1] - q[1]) > 1e-9) ring.push(q); const nb = adj.get(cur); if (nb.length !== 2) break;
                const nx2 = nb[0] === prev ? nb[1] : nb[0]; if (nx2 === s && ring.length > 2) { closed = true; break; } if (seen.has(nx2)) break; prev = cur; cur = nx2; }
            if (ring.length >= 3) out.push({pts: ring, closed});
        }
        return out;
    };
    /** l'échelle de la carte : pixels pour 1 km au milieu */
    const pxPerKm = (pr, w, h) => { const c = pr.inv(w / 2, h / 2), [lo, la] = Number.isFinite(c[0]) && Number.isFinite(c[1]) ? c : [(pr.view[0] + pr.view[2]) / 2, (pr.view[1] + pr.view[3]) / 2], a = pr.p(lo, la), b = pr.p(lo, la + .2); const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return Number.isFinite(d) && d > 0 ? d / 22.24 : 1; };
    const CT_SHARES = {'': [25, 50, 75, 90], few: [50, 90], many: [10, 25, 50, 75, 90]};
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
            C('levels', 'Courbes', 'select', {choices: [['', '25 %, 50 %, 75 %, 90 %'], ['few', '50 % et 90 %'], ['many', '10 %, 25 %, 50 %, 75 %, 90 %']]}), C('bw', 'Lissage en km (0 = tout seul)', 'number', {min: 0, max: 300, def: 0, unit: 'km'}),
            C('bands', 'Bandes colorées entre les courbes', 'check', {def: true}), C('opacity', 'Force des couleurs', 'range', {min: .05, max: 1, step: .05, def: .35}), C('lineLabels', 'Écrire « 50 % » sur les courbes', 'check', {def: true}),
            C('points', 'Montrer les lieux', 'check', {def: true}), C('clipLand', 'Couper au bord des terres', 'check', {def: true}),
            C('ramp', 'Couleurs', 'select', {choices: [['', 'Oranges'], ['rouges', 'Rouges'], ['bleus', 'Bleus'], ['verts', 'Verts'], ['violets', 'Violets']]}), ...mapOpts, ...COMMON],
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
            C('ramp', 'Couleurs', 'select', {choices: [['', 'Selon la valeur'], ['bleus', 'Bleus'], ['verts', 'Verts'], ['oranges', 'Oranges'], ['violets', 'Violets'], ['jaunerouge', 'Jaune → rouge']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Âge au décès'), map: 'fr', attr: 'death'}, rows: SURF_SAMPLE()}), fromApp: surfApp,
        describe: spec => i18n('Surface lissée : {n}.', {n: pl(rows(spec).length, 'valeur')})});

    /* ═════════ ▦ Petits graphiques sur la carte ═════════ */
    /** les nombres d'un petit graphique : par décennie (courbe), par siècle (barres) ou par sorte (camembert) */
    P7.series = (list, chart, from, to) => {
        if (chart === 'pie') { const c = {}; list.forEach(p => { const k = evOf(p.r || p); c[k] = (c[k] || 0) + 1; }); return ['b', 'm', 'd', 'r', 'o'].filter(k => c[k]).map(k => [k, c[k]]); }
        const step = chart === 'bars' ? 100 : 10, a = Math.floor(from / step) * step, n = Math.max(1, Math.floor(to / step) - Math.floor(from / step) + 1), out = Array.from({length: n}, (_, i) => [a + i * step, 0]);
        list.forEach(p => { const y = p.y ?? yearOfRow(p.r || p); if (y === null || y === undefined) return; const i = Math.floor(y / step) - Math.floor(from / step); if (i >= 0 && i < n) out[i][1]++; });
        return out; };
    /** les boîtes posées sans se chevaucher : à leur place, sinon décalées autour ; sinon laissées de côté (comptées) */
    P7.placeBoxes = (items, w, h, pad = 2) => { const placed = [], skipped = [];
        items.forEach(it => { const {x, y, bw, bh} = it; let ok = null;
            for (const [dx, dy] of [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -2], [2, 0], [0, 2], [-2, 0]]) {
                const X = x - bw / 2 + dx * (bw + pad), Y = y - bh / 2 + dy * (bh + pad);
                if (X < 0 || Y < 0 || X + bw > w || Y + bh > h) continue;
                if (placed.some(b => X < b.X + b.bw + pad && X + bw + pad > b.X && Y < b.Y + b.bh + pad && Y + bh + pad > b.Y)) continue;
                ok = {...it, X, Y, moved: dx !== 0 || dy !== 0}; break; }
            if (ok) placed.push(ok); else skipped.push(it); });
        return {placed, skipped}; };
    function minichartmap(spec, W, fs) {
        const o = spec.o || {}, chart = ['bars', 'pie'].includes(o.chart) ? o.chart : 'spark', byZone = o.groupBy === 'zone', lvl = lvlOf(o), B0 = bases(spec, W); if (B0.wait) return B0.wait;
        if (byZone) { const w0 = needZones(spec, W, lvl); if (w0) return w0; }
        const all = locate(spec, B0.list), zOf = byZone ? zoneFinder(lvl) : null, G = new Map();
        all.pts.forEach(p => { let k, name, lon, lat; if (byZone) { const z = zOf(p); if (!z) return; k = z.id; name = z.name; lon = z.label[0]; lat = z.label[1]; } else { k = `${r2(p.lon)}|${r2(p.lat)}`; name = p.place; lon = p.lon; lat = p.lat; }
            let e = G.get(k); if (!e) G.set(k, e = {k, name, lon, lat, list: []}); e.list.push(p); });
        const ys = all.pts.map(p => p.y).filter(y => y !== null), from = ys.length ? Math.min(...ys) : 1800, to = ys.length ? Math.max(...ys) : 1900, minN = Math.round(optN(o, 'minN', 2, 1, 1000));
        const groups = [...G.values()].filter(e => e.list.length >= minN).map(e => ({...e, s: P7.series(e.list, chart, from, to)})).sort((a, b) => b.list.length - a.list.length).slice(0, Math.round(optN(o, 'max', 60, 1, 300)));
        const F = frame(spec, W, fs, all.pts.map(p => [p.lon, p.lat]), null, byZone ? lvl : ''); if (F.wait) return F.wait;
        const {pr, w, h} = F, S = clamp(w / 13, 30, 78) * clamp(num(o.size) || 1, .4, 2.5), bw = chart === 'pie' ? S * .62 : S, bh = chart === 'pie' ? S * .62 : S * .56;
        const gmax = Math.max(1, ...groups.flatMap(e => (chart === 'pie' ? [e.list.length] : e.s.map(x => x[1])))), same = o.scale !== 'own';
        const items = groups.map(e => { const [x, y] = pr.p(e.lon, e.lat); return {e, x, y, bw, bh}; }).filter(it => Number.isFinite(it.x) && it.x >= 0 && it.x <= w && it.y >= 0 && it.y <= h);
        const {placed, skipped} = P7.placeBoxes(items, w, h);
        let svg = `<g data-c2-total="${all.pts.length}" data-p7-skipped="${skipped.length}"></g>` + F.open;
        placed.forEach(({e, x, y, X, Y, moved}) => {
            const sum = e.s.reduce((a, q) => a + q[1], 0), max = same ? gmax : Math.max(1, ...e.s.map(q => q[1]));
            svg += `<g class="p7-mini" data-p7-place="${esc(e.name)}" data-p7-n="${e.list.length}" data-p7-sum="${sum}" data-p7-vals="${e.s.map(q => q[1]).join(',')}" data-c2-pids="${pidsAttr(e.list.map(p => p.pid))}">`;
            svg += tip(`${e.name} : ${pl(e.list.length, 'événement')}` + (chart === 'pie' ? '\n' + e.s.map(([c, n]) => `${i18n(EVC[c][0])} ${n}`).join(' · ') : ''));
            if (moved) svg += `<line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(X + bw / 2)}" y2="${r1(Y + bh / 2)}" stroke="#555" stroke-width=".7" stroke-opacity=".7"/>`;
            svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="1.8" fill="#1d1d1f"/>`;
            if (chart === 'pie') { const cx = X + bw / 2, cy = Y + bh / 2, R = (bw / 2 - 1) * (same ? Math.max(.35, Math.sqrt(e.list.length / gmax)) : 1); let a0 = -Math.PI / 2;
                svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(R + 1)}" fill="#ffffffd9"/>`;
                e.s.forEach(([c, n]) => { const a1 = a0 + n / sum * Math.PI * 2; svg += `<path class="p7-part" data-p7-c="${c}" data-p7-v="${n}" d="${slice(cx, cy, R, a0, a1)}" fill="${EVC[c][1]}" stroke="#fff" stroke-width=".5"/>`; a0 = a1; }); }
            else { svg += `<rect x="${r1(X)}" y="${r1(Y)}" width="${r1(bw)}" height="${r1(bh)}" rx="3" fill="#ffffffe6" stroke="#8a8f98" stroke-width=".6"/>`;
                const ix = X + 3, iw = bw - 6, iy = Y + 3, ih = bh - 6 - fs * .55, n = e.s.length;
                if (chart === 'bars') { const bwi = iw / n; e.s.forEach(([, v], i) => { const hh = ih * v / max; if (v) svg += `<rect class="p7-bar" data-p7-v="${v}" x="${r1(ix + i * bwi + .5)}" y="${r1(iy + ih - hh)}" width="${r1(Math.max(.8, bwi - 1))}" height="${r1(hh)}" fill="#1c7ed6"/>`; }); }
                else { const P = e.s.map(([, v], i) => [ix + (n === 1 ? iw / 2 : iw * i / (n - 1)), iy + ih - ih * v / max]); svg += `<path class="p7-spark" d="M${P.map(([a, b]) => `${r1(a)},${r1(b)}`).join('L')}" fill="none" stroke="#c2255c" stroke-width="1.3" stroke-linejoin="round"/>`; }
                svg += T(X + bw / 2, Y + bh - fs * .32, e.name, {anchor: 'middle', size: clamp(fs * .5, 6, 10), fill: '#333'}); }
            if (chart === 'pie' && o.placeLabels !== 'none') svg += T(X + bw / 2, Y + bh + fs * .45, e.name, {anchor: 'middle', size: clamp(fs * .55, 6, 11), fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'});
            svg += '</g>';
        });
        svg += F.close;
        const word = chart === 'pie' ? i18n('un camembert des sortes d’événements') : chart === 'bars' ? i18n('des barres par siècle ({a}–{b})', {a: String(Math.floor(from / 100) * 100), b: String(Math.floor(to / 100) * 100 + 99)}) : i18n('une courbe par décennie ({a}–{b})', {a: String(Math.floor(from / 10) * 10), b: String(Math.floor(to / 10) * 10 + 9)});
        const ft = foot(F, spec, fs, all, [['sum', groups.length ? i18n('{n} petits graphiques : {what}', {n: String(placed.length), what: word}) + (skipped.length ? ' · ' + i18n('{n} sans place sur la carte (trop serrés)', {n: String(skipped.length)}) : '') : ''],
            ['note', groups.length && same && chart !== 'pie' ? i18n('Tous les graphiques ont la même échelle : le plus haut point vaut {n}.', {n: pl(gmax, 'événement')}) : '']]);
        svg += ft.svg; if (!groups.length) svg += emptyMsg(w, h, fs, all.pts.length ? 'Pas assez d’événements par lieu.' : 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const legend = chart === 'pie' ? ['b', 'm', 'd', 'r', 'o'].filter(c => groups.some(e => e.s.some(q => q[0] === c))).map(c => ({label: i18n(EVC[c][0]), color: EVC[c][1]})) : [];
        return {h: ft.h, svg, legend, geo: F.geo, desc: i18n('Petits graphiques : {n}.', {n: String(placed.length)})};
    }
    P2.add('minichartmap', {icon: '▦', label: 'Petits graphiques sur la carte (un par lieu ou par zone)', render: GC.remember(minichartmap), legend: 'bottom', resolve: resolveWith(['label'], true),
        grids: EV_GRID, options: [REC, C('chart', 'Graphique', 'select', {choices: [['', 'Une courbe : événements par décennie'], ['bars', 'Des barres : événements par siècle'], ['pie', 'Un camembert : les sortes d’événements']]}),
            C('groupBy', 'Un graphique par', 'select', {choices: [['', 'Lieu (commune)'], ['zone', 'Zone']]}), {...ZLVL, when: s => s.o?.groupBy === 'zone'}, C('scale', 'Échelle', 'select', {choices: [['', 'La même pour tous (on compare)'], ['own', 'Chacun la sienne (on voit la forme)']]}),
            C('minN', 'Un graphique à partir de', 'number', {min: 1, max: 1000, def: 2, unit: i18n('événements')}), C('max', 'Au plus', 'number', {min: 1, max: 300, def: 60, unit: i18n('graphiques')}), C('size', 'Taille des graphiques', 'range', {min: .4, max: 2.5, step: .1, def: 1}),
            C('placeLabels', 'Noms des lieux', 'select', {choices: [['', 'Oui'], ['none', 'Non']], when: s => s.o?.chart === 'pie'}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les événements de la famille, lieu par lieu'), map: 'fr', minN: 4}, rows: EV_SAMPLE()}),
        fromApp: evApp('▦ Les événements de ta généalogie', 'Un petit graphique par lieu (ou par zone). Jamais un vivant ni une fiche confidentielle.', 'Les événements de la famille, lieu par lieu'),
        describe: spec => i18n('Petits graphiques : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ △ Carte à trois chiffres ═════════ */
    const TRI = {ev: [['b', 'Naissances', '#d9480f'], ['m', 'Mariages', '#1864ab'], ['d', 'Décès', '#2b8a3e']], side: [['p', 'Côté père', '#1864ab'], ['m', 'Côté mère', '#d9480f'], ['b', 'Les deux', '#2b8a3e']]};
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
        const o = spec.o || {}, mode = o.mode === 'side' ? 'side' : 'ev', lvl = lvlOf(o), byPlace = o.zoneLevel === 'place', B0 = bases(spec, W); if (B0.wait) return B0.wait;
        if (!byPlace) { const w0 = needZones(spec, W, lvl); if (w0) return w0; }
        const D = TRI[mode], cols = D.map(x => color(o['col' + x[0]], x[2])), names = D.map(x => i18n(x[1])), keyOf = mode === 'side' ? r => str(r.side, 2) : r => evOf(r);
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
            popField() + sel('mode', 'Les trois chiffres', [['ev', 'Naissances, mariages, décès'], ['side', 'Côté père, côté mère, les deux']])),
        bind: (box, io) => bindGo(box, async () => { const mode = val(box, 'mode') || 'ev';
            const r = await get7({what: 'events', ev: 'births,marriages,deaths', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = fill(io.spec(), r, evRow(r), {mode, title: i18n(mode === 'side' ? 'Côté père, côté mère' : 'Naissances, mariages, décès'), source: i18n('Source : ta généalogie (événements situés).')});
            if (mode === 'side') s.rows = s.rows.filter(x => x.side);
            if (!s.rows.length) throw new Error(i18n(mode === 'side' ? 'Aucun ancêtre avec un lieu : choisis une personne de départ qui a des ancêtres.' : 'Aucun événement avec un lieu pour ce choix.')); io.apply(s); return pl(s.rows.length, 'événement'); }),
    };
    P2.add('ternarymap', {icon: '△', label: 'Carte à trois chiffres (le mélange de trois parts)', render: GC.remember(ternarymap), legend: 'bottom', resolve: resolveWith(['label'], true),
        grids: EV_GRID, options: [REC, C('mode', 'Les trois chiffres', 'select', {choices: [['ev', 'Naissances, mariages, décès'], ['side', 'Côté père, côté mère, les deux']]}),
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
        if (POPD?.meta?.url) { const Ls = wrap(i18n('Population : Insee, Statistique générale de la France, recensements 1801-1921, Licence Ouverte 2.0') + ' ↗', w - 2, fs * .72);
            svg += `<a href="${esc(POPD.meta.url)}" target="_blank" rel="noopener">${Ls.map((l, i) => `<text class="p7-popsrc" x="0" y="${r1(H + fs * .6 + i * fs * .95)}" font-size="${r2(fs * .72)}" fill="#2563c9" dominant-baseline="middle">${esc(l)}</text>`).join('')}</a>`; H += fs * .5 + Ls.length * fs * .95; }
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
        ternarymap: [['Naissances, mariages, décès', {'[data-cq="mode"]': 'ev', '[data-cq="pop"]': 'all'}], ['Côté père, côté mère, les deux', {'[data-cq="mode"]': 'side', '[data-cq="pop"]': 'anc'}]],
        voronoimap: [['Les villages de chaque nom', {'[data-cq="colorBy"]': 'surname', '[data-cq="ev"]': ALL_EV}], ['Les villages de chaque côté', {'[data-cq="colorBy"]': 'side', '[data-cq="pop"]': 'anc', '[data-cq="ev"]': ALL_EV}], ['La sorte d’événement qui domine', {'[data-cq="colorBy"]': 'ev', '[data-cq="ev"]': ALL_EV}]],
        hotspotmap: [['Les naissances', {'[data-cq="what"]': 'births', '[data-cq="pop"]': 'all'}], ['Les décès', {'[data-cq="what"]': 'deaths', '[data-cq="pop"]': 'all'}], ['Mes ancêtres (tous les événements)', {'[data-cq="what"]': 'all', '[data-cq="pop"]': 'anc'}]]};
    function presets() { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v; }); }
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);

    ext.diagramCartesPlus7 = {PRESETS, presets, P7, loadPop, parsePop, popFor, setPopulation: f => { POPD = parsePop(f); popErr = ''; return POPD; },
        KINDS: ['dotdensity', 'contourmap', 'surfacemap', 'minichartmap', 'ternarymap', 'voronoimap', 'hotspotmap']};
})();
