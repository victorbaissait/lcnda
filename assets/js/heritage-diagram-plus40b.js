/* LCNDA — ＋ Diagrammes « plus 40 » (seconde moitié : 19 sortes ; mêmes outils que le lot 17 : ext.diagramLot17.H) :
 *  Cartes (groupe « Cartes ») — fond : ext.diagramLoinDe.kit ; habillage : ext.mapHabillage ; le monde : le fond « monde-110m » de
 *  heritage-diagram-cartes.js, projeté ici :
 *   🥧 piemap      — Carte en camemberts : un camembert par lieu, sa surface suit le total ;
 *   🧭 azimuthal   — Le monde vu de mon village : projection azimutale équidistante centrée sur un lieu, cercles de distance, vraies directions ;
 *   🌍 globe       — Globe qui tourne : projection orthographique (la face cachée ne se voit pas), tourne seul, se tourne à la souris ;
 *                    ▶ Lecture (kind.time) : un tour en vidéo WebM/MP4 ; 🎞 Studio d'animation (animParams « rot ») : GIF ;
 *   🔲 odgrid      — Carte origine-destination en grille : chaque case de départ contient la petite grille de ses arrivées ;
 *   🕰 minitimemap — Mini-frises sur la carte : une petite frise à chaque lieu.
 *   (« Carte à mini-graphiques » existe déjà : minichartmap, heritage-diagram-cartes-plus7.js — pas refaite ici.)
 *  Temps et récit : 🌊 histomap (des courants dont la largeur suit la part, siècle après siècle), 🧱 nestederas (époques emboîtées, en
 *   glaçons le long du temps), 🔤 wordtime (les mots dans le temps), 🔎 kwic (mot en contexte), 🎲 gooseboard (jeu de l'oie d'une vie),
 *   💬 datacomic (données en bande dessinée), ↔ sequence (diagramme de séquence).
 *  Schémas : 🗄 dataschema (tables, champs, relations), ✳ hubspoke (moyeu et rayons emboîtés), ⚠ riskmatrix (matrice 5 × 5).
 *  Art et son : 🧶 familycarpet (tapis de famille), 🎵 melody (mélodie des données, WebAudio), ✍ calligram, 🖋 typoposter (affiche
 *   typographique, polices de LCNDA_FONTS).
 * « Partir des données » : la base (anim_people, sans fiche confidentielle ; un vivant n'est jamais pris) ; les textes (mots, contexte) :
 * api diagram_lot17&what=p4texts (lib/diagram_plus40b.php : rien de relié à un vivant ou à une fiche confidentielle). Rien ne part sur
 * Internet. Mode consultation et invités du wifi : on regarde seulement (rien d'enregistré, aucune source ouverte depuis le contexte).
 * Les derniers choix d'allure : « genealogie-diagram-plus40b ». Essai : tests/test-diagrammes-plus40b.js. API : LCNDA_EXT.diagramPlus40b.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS;
    const {i18n, esc, num, color, clamp, r1, r2, fmt, fmtV, textW, cut, T, tip, rowsOf, str, C, empty, mix, pick, hashN, INK, MUTED, LINE, ticks, wrap, lines, base, rootOf, sosaOf, appOf, PALETTE_OPT, yearOf} = L17.H;
    const A = () => window.LCNDA_APP;
    const LS_KEY = 'genealogie-diagram-plus40b', RAD = Math.PI / 180, ok = Number.isFinite, EARTH = 6371.0088;
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const pt = (x, y) => `${r1(x)} ${r1(y)}`;
    const yw = v => fmt(Math.round(v), 0).replace(/\s/g, '');
    const yr = v => { const n = num(v); return ok(n) ? n : (yearOf(v) ?? NaN); };
    const sentence = (W, y, s, fs) => lines(W / 2, y, wrap(s, W * .95, fs * .78, 2), fs * .78, {fill: MUTED});
    const wrap180 = a => ((((a + 180) % 360) + 360) % 360) - 180;

    /* ═════════ 💾 les derniers choix d'allure (Réglages enregistrés) ═════════ */
    const saved = k => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v[k] === 'object' && !Array.isArray(v[k]) ? v[k] : {}; } catch (_) { return {}; } };
    const withSaved = (k, s) => ({...s, o: {...(s.o || {}), ...saved(k)}});
    const STYLE_T = new Set(['color', 'select', 'check', 'range']);
    function keep(k, api) {
        if (kiosk()) return;
        try { const o = api.spec().o || {}, out = {}; (K[k]?.options || []).forEach(x => { if (STYLE_T.has(x.type) && !/^hb/.test(x.k) && o[x.k] !== undefined && o[x.k] !== '') out[x.k] = o[x.k]; });
            const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; all[k] = out; localStorage.setItem(LS_KEY, JSON.stringify(all)); } catch (_) {}
    }

    /* ═════════ la famille dans la base (jamais un vivant, jamais une fiche confidentielle) ═════════ */
    async function fam() { const D = await base(), P = D.people.filter(p => !D.isLiving(p)), ok1 = new Set(P.map(p => p.id)); return {D, P, ev: D.events.filter(e => ok1.has(e[0])), ok1}; }
    const nothing = () => new Error(i18n('Rien à compter dans ta base.'));
    const surnameOf = p => String(p.l || '').toUpperCase().trim();
    const EVK = s => (/^(birt|birth|naiss|bapm|chr|bapt)/.test(s) ? 'b' : /^(marr|mari)/.test(s) ? 'm' : /^(deat|death|deces|décès|buri|inhum|sepul)/.test(s) ? 'd' : 'o');
    const EVN = {b: 'Naissances', m: 'Mariages', d: 'Décès', o: 'Autres événements'};
    const EV1 = {b: 'Naissance', m: 'Mariage', d: 'Décès', o: 'Autre événement'};
    /** les textes de la base (actes, médias, notes), sans rien de relié à un vivant ni à une fiche confidentielle */
    async function texts() {
        if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.'));
        const r = await A().api('diagram_lot17', {what: 'p4texts'}), rows = (r?.rows || []).filter(x => x && String(x.text || '').trim());
        if (!rows.length) throw new Error(i18n('Aucun texte dans ta base : transcris un acte, ou écris une note.'));
        return rows.map(x => ({text: String(x.text).slice(0, 20000), year: String(x.year ?? ''), source: str(x.source, 90), ref: /^(act|media|person):\d+$/.test(x.ref || '') ? x.ref : ''}));
    }

    /* ═════════ les cartes : fond (ext.diagramLoinDe.kit), habillage (ext.mapHabillage) ═════════ */
    const HB = () => ext.mapHabillage, KIT = () => ext.diagramLoinDe?.kit, GC = () => ext.diagramCartes;
    const MDEFS = {hbLoupe: false, hbTop: false, hbPhrase: true, hbPoster: false, hbDark: true};
    const llOk = (lat, lon) => ok(lat) && ok(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
    function mapFrame(spec, W, pts) {
        const o = spec.o || {}, kit = KIT(), box0 = [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
        if (kit?.frame) { const box = kit.padBox(box0, .12); return kit.frame({...spec, o: {...o, map: o.map || (kit.inFrance(box) ? 'fr' : 'monde')}}, W, box); }
        const b = [box0[0] - .5, box0[1] - .4, box0[2] + .5, box0[3] + .4], cl = Math.cos((b[1] + b[3]) / 2 * RAD), sx = W / ((b[2] - b[0]) * cl), h = clamp((b[3] - b[1]) * sx, 160, W * 1.1), sy = h / (b[3] - b[1]);
        const pr = {p: (lon, lat) => [(lon - b[0]) * cl * sx, (b[3] - lat) * sy], inv: (x, y) => [b[0] + x / (cl * sx), b[3] - y / sy]}, id = 'p4bm' + Math.round(W + h);
        return {pr, w: W, h, uid: id, open: `<g data-geo-map="${id}"><rect width="${r1(W)}" height="${r1(h)}" fill="#f1f0ec"/>`, close: `<rect data-geo-hit="1" width="${r1(W)}" height="${r1(h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`, geo: {uid: id, pr, w: W, h}};
    }
    function dress(spec, fs, F, res, items, phrase, title, sub, legend, fmtX) {
        const hb = HB(); if (!hb?.decorate) return {...res, legend, desc: phrase};
        hb.register?.(F.uid, {pr: F.pr, w: F.w, h: F.h, info: (lon, lat) => { const n = items.map(p => ({p, d: (p.lon - lon) ** 2 + (p.lat - lat) ** 2})).sort((a, b) => a.d - b.d)[0]?.p; return {title: n?.name || '', lines: n ? [fmtX(n.v)] : []}; }});
        const out = hb.decorate({spec, fs, res, items, fmtV: fmtX, rankTitle: i18n('Les plus grandes valeurs'), phrase, defs: MDEFS, title, sub,
            sources: [{label: str(spec.o?.source, 160) || i18n('ta généalogie (LCNDA)'), url: ''}, ...(F.base && GC()?.attrOf ? [{label: GC().attrOf(F.base, F.ctx), url: ''}] : [])], near: tg => items.filter(it => it.name !== tg.name).slice(0, 6), valueAt: () => ({v: undefined, name: ''})});
        return {h: out.h, svg: out.svg, geo: {...F.geo, mapY: out.mapY}, legend, desc: phrase};
    }
    /** un secteur (degrés, 0 = midi, sens des aiguilles) ; r0 > 0 : un anneau */
    function arc(cx, cy, r, a0, a1, r0 = 0) {
        if (a1 - a0 >= 359.99) { const c = rr => `M${pt(cx - rr, cy)}a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(2 * rr)} 0a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-2 * rr)} 0Z`; return c(r) + (r0 ? c(r0) : ''); }
        const P = (rr, a) => [cx + rr * Math.sin(a * RAD), cy - rr * Math.cos(a * RAD)], big = a1 - a0 > 180 ? 1 : 0, [x0, y0] = P(r, a0), [x1, y1] = P(r, a1);
        if (!r0) return `M${pt(cx, cy)}L${pt(x0, y0)}A${r1(r)} ${r1(r)} 0 ${big} 1 ${pt(x1, y1)}Z`;
        const [x2, y2] = P(r0, a1), [x3, y3] = P(r0, a0); return `M${pt(x0, y0)}A${r1(r)} ${r1(r)} 0 ${big} 1 ${pt(x1, y1)}L${pt(x2, y2)}A${r1(r0)} ${r1(r0)} 0 ${big} 0 ${pt(x3, y3)}Z`;
    }
    const placeRows = (spec, max = 5000) => rowsOf(spec, 'rows', max).map(r => ({...r, lat: num(r.lat), lon: num(r.lon)}));

    /* ═════════ 🥧 Carte en camemberts ═════════ */
    function piemap(spec, W, fs) {
        const o = spec.o || {}, by = new Map(), cats = [];
        placeRows(spec).forEach(r => { const v = num(r.value), c = str(r.category, 40) || i18n('Autre'); if (!llOk(r.lat, r.lon) || !ok(v) || v <= 0) return; const k = `${r2(r.lat)}|${r2(r.lon)}`, e = by.get(k) || {name: str(r.place, 60) || k, lat: r.lat, lon: r.lon, parts: new Map(), tot: 0}; e.parts.set(c, (e.parts.get(c) || 0) + v); e.tot += v; by.set(k, e); if (!cats.includes(c)) cats.push(c); });
        const S0 = [...by.values()];
        if (!S0.length) return empty(W, fs, 'Ajoute des lieux : le nom, la latitude, la longitude, une catégorie et sa valeur.');
        const F = mapFrame(spec, W, S0.map(s => [s.lon, s.lat])); if (F.wait) return F.wait;
        const {pr, w} = F, tmax = Math.max(...S0.map(s => s.tot)), rMax = clamp(w / 16, 12, 44) * clamp(num(o.size) || 1, .4, 2.5), colOf = c => pick(spec, cats.indexOf(c)), line = color(o.lineColor, '#ffffff');
        const S = S0.map(s => { const [x, y] = pr.p(s.lon, s.lat); return {...s, x, y}; }).filter(s => ok(s.x) && ok(s.y)).sort((a, b) => b.tot - a.tot);
        let map = F.open;
        S.forEach((s, i) => { const r = Math.max(3, rMax * Math.sqrt(s.tot / tmax)); let a = 0, g = `<g data-p4b-pie="${i}" data-total="${r2(s.tot)}" data-r="${r2(r)}">${tip(`${s.name} : ${fmtV(s.tot)} — ${cats.filter(c => s.parts.has(c)).map(c => `${c} ${fmtV(s.parts.get(c))}`).join(', ')}`)}`;
            cats.filter(c => s.parts.has(c)).forEach(c => { const b = a + s.parts.get(c) / s.tot * 360; g += `<path d="${arc(s.x, s.y, r, a, b, o.donut ? r * .5 : 0)}" fill="${colOf(c)}" fill-rule="evenodd" stroke="${line}" stroke-width=".8"/>`; a = b; });
            g += `<circle cx="${r1(s.x)}" cy="${r1(s.y)}" r="${r1(r)}" fill="none" stroke="${INK}" stroke-width=".8"/>`;
            if (o.labels !== false && r > 7) g += T(s.x, s.y + r + fs * .55, cut(s.name, 120, fs * .62), {size: fs * .62, weight: 700, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"'});
            map += g + '</g>'; });
        map += F.close;
        const items = S.map(s => ({x: s.x, y: s.y, v: s.tot, lon: s.lon, lat: s.lat, name: s.name})), phrase = i18n('{n} lieux : chaque camembert montre les parts du lieu ; sa surface suit le total (le plus grand : {m}).', {n: String(S.length), m: fmtV(tmax)});
        return dress(spec, fs, F, {h: F.h, svg: map, geo: F.geo}, items, phrase, str(o.title, 120) || i18n('Carte en camemberts'), i18n('{n} lieux', {n: String(S.length)}), cats.map(c => ({label: c, color: colOf(c)})), fmtV);
    }
    const CANTAL = [['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Salers', 45.14, 2.5], ['Saint-Flour', 45.03, 3.09], ['Mauriac', 45.22, 2.33], ['Maurs', 44.71, 2.2], ['Riom-ès-Montagnes', 45.28, 2.66], ['Chaudes-Aigues', 44.85, 3.0]];
    const samplePie = () => { const rows = []; CANTAL.forEach(([place, lat, lon], i) => [[i18n('Naissances'), 40 - i * 4], [i18n('Mariages'), 12 + (i * 5) % 9], [i18n('Décès'), 30 - i * 3]].forEach(([category, v]) => rows.push({place, lat: String(lat), lon: String(lon), category, value: String(Math.max(2, v))})));
        return {o: {title: i18n('Naissances, mariages et décès dans le Cantal (exemple inventé)')}, rows}; };
    async function pieFrom(spec, key) {
        const {D, P, ev} = await fam(), m = new Map(), put = (pl, cat) => { const ll = pl && D.ll(pl); if (!ll) return; const k = pl + '\u0001' + cat, e = m.get(k) || {place: D.placeName(pl), lat: String(ll[0]), lon: String(ll[1]), category: cat, value: 0}; e.value++; m.set(k, e); };
        if (key === 'names') { const cnt = new Map(); P.forEach(p => { const l = surnameOf(p); if (l && p.bp) cnt.set(l, (cnt.get(l) || 0) + 1); }); const top = new Set([...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]));
            P.forEach(p => { const l = surnameOf(p); if (l && p.bp) put(p.bp, top.has(l) ? l : i18n('Autres noms')); }); }
        else ev.forEach(e => put(e[3], i18n(EVN[EVK(String(e[2]).toLowerCase())])));
        if (!m.size) throw new Error(i18n('Aucun lieu placé sur la carte (latitude, longitude) dans ta base.'));
        return {...spec, rows: [...m.values()].map(e => ({...e, value: String(e.value)})), o: {...(spec.o || {}), title: i18n(key === 'names' ? 'Les noms de famille, au lieu de naissance' : 'Naissances, mariages et décès, lieu par lieu')}};
    }

    /* ═════════ le monde projeté ici (fond monde-110m) ═════════ */
    /** 🧭 azimutale équidistante centrée en (lat0, lon0) : {x, y} sur la sphère unité (|(x, y)| = c, l'angle au centre), c */
    function aeqd(lat0, lon0, lat, lon) {
        const f0 = lat0 * RAD, f = lat * RAD, dl = (lon - lon0) * RAD, cc = clamp(Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(dl), -1, 1), c = Math.acos(cc), k = c < 1e-9 ? 1 : c / Math.sin(c);
        return {x: k * Math.cos(f) * Math.sin(dl), y: k * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(dl)), c};
    }
    /** 🌍 orthographique centrée en (lat0, lon0) : {x, y} sur le disque unité, vis = sur la face visible */
    function ortho(lat0, lon0, lat, lon) {
        const f0 = lat0 * RAD, f = lat * RAD, dl = (lon - lon0) * RAD, cc = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(dl);
        return {x: Math.cos(f) * Math.sin(dl), y: Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(dl), vis: cc >= 0};
    }
    const gcKm = (a, b) => { const x = Math.sin((b[0] - a[0]) * RAD / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin((b[1] - a[1]) * RAD / 2) ** 2; return 2 * EARTH * Math.asin(Math.sqrt(Math.min(1, x))); };
    const WORLD = 'monde-110m';
    const worldWait = (spec, W) => (GC()?.needBases ? GC().needBases(spec, W, [WORLD]) : null);
    const world = () => GC()?.loaded?.(WORLD) || null;
    const fmtKm = v => i18n('{n} km', {n: fmt(Math.round(v), 0)});
    const COMPASS = [[0, 'Nord'], [90, 'Est'], [180, 'Sud'], [270, 'Ouest']];

    /* ═════════ 🧭 Le monde vu de mon village ═════════ */
    function centreOf(o, P) {
        const la = num(o.cLat), lo = num(o.cLon); if (llOk(la, lo)) return {name: str(o.cName, 60) || i18n('Le centre'), lat: la, lon: lo};
        const n = str(o.cName, 60), f = n && P.find(p => p.name.toLowerCase() === n.toLowerCase()); return f || P[0] || null;
    }
    function azimuthal(spec, W, fs) {
        const o = spec.o || {}, P = placeRows(spec).map(r => ({name: str(r.name, 60), lat: r.lat, lon: r.lon, v: num(r.value)})).filter(p => llOk(p.lat, p.lon));
        const c0 = centreOf(o, P);
        if (!c0 || P.filter(p => p !== c0).length < 1) return empty(W, fs, 'Ajoute au moins deux lieux (le nom, la latitude, la longitude) : le premier, ou celui des réglages, est le centre.');
        const wt = worldWait(spec, W); if (wt) return wt;
        const others = P.filter(p => p !== c0 && !(p.lat === c0.lat && p.lon === c0.lon)), pj = others.map(p => ({...p, ...aeqd(c0.lat, c0.lon, p.lat, p.lon)})), maxC = Math.max(.02, ...pj.map(p => p.c));
        if (!pj.length) return empty(W, fs, 'Ajoute au moins deux lieux (le nom, la latitude, la longitude) : le premier, ou celui des réglages, est le centre.');
        const cMax = o.whole ? Math.PI : Math.min(Math.PI, maxC * 1.18), Rp = Math.min(W, 720) / 2 - fs * 1.4, cx = W / 2, cy = Rp + fs * 1.4, kp = Rp / cMax, id = 'p4baz' + Math.round(W);
        const P2 = (x, y) => [cx + x * kp, cy - y * kp], sea = color(o.seaColor, '#dbe8f3'), land = color(o.landColor, '#ece6d6'), cR = color(o.ringColor, '#b03a2e'), cP = color(o.pointColor, '#1f4e79');
        let svg = `<defs><clipPath id="${id}"><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rp)}"/></clipPath></defs><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rp)}" fill="${sea}"/><g clip-path="url(#${id})">`;
        const B = world(); if (B?.zones) { let d = ''; B.zones.forEach(z => z.polys.forEach(pp => pp.forEach(rg => { let s = '', n = 0, bad = false; for (let i = 0; i < rg.length; i += 2) { const q = aeqd(c0.lat, c0.lon, rg[i + 1], rg[i]); if (q.c > 2.95) { bad = true; break; } const [x, y] = P2(q.x, q.y); s += (n++ ? 'L' : 'M') + pt(x, y); } if (!bad && n > 2) d += s + 'Z'; })));
            svg += `<path data-p4b-land="1" d="${d}" fill="${land}" stroke="#b9b2a0" stroke-width=".5"/>`; }
        const tk = ticks(0, cMax * EARTH, W < 500 ? 4 : 6).ticks.filter(v => v > 0 && v < cMax * EARTH * .999);
        tk.forEach(v => { svg += `<circle data-p4b-ring="${r1(v)}" cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(v / EARTH * kp)}" fill="none" stroke="${cR}" stroke-width=".9" stroke-dasharray="4 3"/>` + T(cx + 3, cy - v / EARTH * kp - fs * .45, fmtKm(v), {anchor: 'start', size: fs * .62, weight: 700, fill: cR, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"'}); });
        for (let a = 0; a < 360; a += 45) { const [x, y] = [cx + Rp * Math.sin(a * RAD), cy - Rp * Math.cos(a * RAD)]; svg += `<line x1="${r1(cx)}" y1="${r1(cy)}" x2="${r1(x)}" y2="${r1(y)}" stroke="${INK}" stroke-opacity="${a % 90 ? .18 : .35}" stroke-width=".7"/>`; }
        const lab = o.labels !== false;
        pj.forEach((p, i) => { const [x, y] = P2(p.x, p.y), km = p.c * EARTH, az = (Math.atan2(p.x, p.y) / RAD + 360) % 360;
            svg += `<g data-p4b-place="${i}" data-km="${r1(km)}" data-px="${r2(Math.hypot(x - cx, y - cy))}" data-kmpx="${(EARTH / kp).toPrecision(6)}">${tip(i18n('{p} : {d}, cap {a}°', {p: p.name, d: fmtKm(km), a: fmt(az, 0)}))}<line x1="${r1(cx)}" y1="${r1(cy)}" x2="${r1(x)}" y2="${r1(y)}" stroke="${cP}" stroke-opacity=".45" stroke-width="1"/><circle cx="${r1(x)}" cy="${r1(y)}" r="3.6" fill="${cP}" stroke="#ffffff" stroke-width="1"/>`
                + (lab ? T(x + 5, y - 5, cut(p.name, 110, fs * .66), {anchor: 'start', size: fs * .66, weight: 700, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"'}) : '') + '</g>'; });
        svg += `</g><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rp)}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
        COMPASS.forEach(([a, n]) => { svg += T(cx + (Rp + fs * .7) * Math.sin(a * RAD), cy - (Rp + fs * .7) * Math.cos(a * RAD), i18n(n), {size: fs * .7, weight: 800}); });
        svg += `<g data-p4b-centre="1">${tip(c0.name)}<rect x="${r1(cx - 5)}" y="${r1(cy - 5)}" width="10" height="10" fill="${cR}" stroke="${INK}"/></g>` + T(cx, cy + fs * .95, c0.name, {size: fs * .75, weight: 800, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3"'});
        const far = pj.reduce((a, p) => (p.c > (a?.c || 0) ? p : a), null), sum = i18n('Vu depuis {c} : chaque lieu est à sa vraie distance et dans sa vraie direction (le plus loin : {p}, {d}).', {c: c0.name, p: far.name, d: fmtKm(far.c * EARTH)});
        const hh = cy + Rp + fs * 1.4; svg += sentence(W, hh + fs * .4, sum, fs);
        return {h: hh + fs * 2.2, svg, legend: [{label: i18n('Cercles de distance'), color: cR}, {label: i18n('Les lieux de la famille'), color: cP}], desc: sum};
    }
    const WORLDP = [['Aurillac', 44.93, 2.44, 40], ['Paris', 48.857, 2.352, 12], ['Lyon', 45.76, 4.84, 6], ['Bordeaux', 44.84, -.58, 5], ['Alger', 36.75, 3.06, 3], ['Montréal', 45.5, -73.57, 4], ['Buenos Aires', -34.6, -58.38, 3], ['Nouméa', -22.27, 166.44, 1], ['Hô Chi Minh-Ville', 10.82, 106.63, 1], ['New York', 40.71, -74.0, 2]];
    const sampleAz = () => ({o: {title: i18n('Le monde vu d’Aurillac : où sont partis les cousins (exemple inventé)'), cName: 'Aurillac'}, rows: WORLDP.map(([name, lat, lon, value]) => ({name, lat: String(lat), lon: String(lon), value: String(value)}))});
    async function worldFrom(spec) {
        const {D, P, ev} = await fam(), m = new Map(), add = pl => { const ll = pl && D.ll(pl); if (!ll) return; const e = m.get(pl) || {name: D.placeName(pl), lat: String(ll[0]), lon: String(ll[1]), value: 0}; e.value++; m.set(pl, e); };
        ev.forEach(e => add(e[3])); P.forEach(p => { add(p.bp); add(p.dp); });
        if (m.size < 2) throw new Error(i18n('Il faut au moins deux lieux placés sur la carte (latitude, longitude) dans ta base.'));
        const births = new Map(); P.forEach(p => { if (p.bp && D.ll(p.bp)) births.set(p.bp, (births.get(p.bp) || 0) + 1); }); const home = [...births.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || [...m.keys()][0];
        const rows = [m.get(home), ...[...m.entries()].filter(([k]) => k !== home).map(x => x[1])].map(e => ({...e, value: String(e.value)}));
        return {...spec, rows, o: {...(spec.o || {}), cName: rows[0].name, cLat: '', cLon: '', title: i18n('Le monde vu de {p}', {p: rows[0].name})}};
    }

    /* ═════════ 🌍 Globe qui tourne ═════════ */
    function globeBody(spec, cx, cy, Rr, rot, tilt) {
        const o = spec.o || {}, sea = color(o.seaColor, '#cfe0f0'), land = color(o.landColor, '#e9dfc4'), cP = color(o.pointColor, '#c0392b');
        const pj = (lat, lon) => { const q = ortho(tilt, rot, lat, lon); if (q.vis) return [cx + Rr * q.x, cy - Rr * q.y, true]; const n = Math.hypot(q.x, q.y) || 1; return [cx + Rr * q.x / n, cy - Rr * q.y / n, false]; };
        let s = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rr)}" fill="${sea}"/>`;
        if (o.graticule !== false) { let d = ''; const line = ptsF => { let on = false; ptsF.forEach(([la, lo]) => { const q = ortho(tilt, rot, la, lo); if (!q.vis) { on = false; return; } d += (on ? 'L' : 'M') + pt(cx + Rr * q.x, cy - Rr * q.y); on = true; }); };
            for (let lo = -180; lo < 180; lo += 30) line(Array.from({length: 37}, (_, i) => [-90 + i * 5, lo]));
            for (let la = -60; la <= 60; la += 30) line(Array.from({length: 73}, (_, i) => [la, -180 + i * 5]));
            s += `<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width=".6"/>`; }
        const B = world(); if (B?.zones) { let d = ''; B.zones.forEach(z => z.polys.forEach(pp => pp.forEach(rg => { let t = '', n = 0, vis = 0; for (let i = 0; i < rg.length; i += 2) { const [x, y, v] = pj(rg[i + 1], rg[i]); if (v) vis++; t += (n++ ? 'L' : 'M') + pt(x, y); } if (vis && n > 2) d += t + 'Z'; })));
            s += `<path data-p4b-land="1" d="${d}" fill="${land}" stroke="#a89f86" stroke-width=".45" stroke-linejoin="round"/>`; }
        let hidden = 0;
        placeRows(spec).forEach((p, i) => { if (!llOk(p.lat, p.lon)) return; const q = ortho(tilt, rot, p.lat, p.lon); if (!q.vis) { hidden++; return; } const x = cx + Rr * q.x, y = cy - Rr * q.y, nm = str(p.name, 60);
            s += `<g data-p4b-place="${i}">${tip(nm)}<circle cx="${r1(x)}" cy="${r1(y)}" r="3.4" fill="${cP}" stroke="#ffffff" stroke-width="1"/>${o.labels !== false ? T(x + 5, y - 5, cut(nm, 100, Rr / 14 + 4), {anchor: 'start', size: Rr / 14 + 4, weight: 700, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"'}) : ''}</g>`; });
        const sh = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rr)}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
        return s + sh + `<g data-p4b-hidden="${hidden}"></g>`;
    }
    function globe(spec, W, fs) {
        const o = spec.o || {}, P = placeRows(spec).filter(p => llOk(p.lat, p.lon));
        if (!P.length) return empty(W, fs, 'Ajoute des lieux (le nom, la latitude, la longitude) : ils se placent sur le globe.');
        const wt = worldWait(spec, W); if (wt) return wt;
        const rot0 = ok(o.__rot) ? o.__rot : ok(num(o.rot)) ? num(o.rot) : P[0].lon, rot = wrap180(rot0), tilt = clamp(ok(num(o.tilt)) ? num(o.tilt) : clamp(P[0].lat, -60, 60), -80, 80);
        const Rr = Math.min(W, 640) * .44, cx = W / 2, cy = Rr + fs * .8;
        let svg = `<g data-p4b-globe="1" data-cx="${r1(cx)}" data-cy="${r1(cy)}" data-r="${r1(Rr)}" data-rot="${r1(rot)}" data-tilt="${r1(tilt)}" style="cursor:grab;touch-action:none">${globeBody(spec, cx, cy, Rr, rot, tilt)}</g>`;
        const sum = i18n('{n} lieux sur le globe ; la face cachée ne se voit pas. Glisse pour le tourner ; ▶ Lecture en fait une vidéo, le Studio d’animation un GIF.', {n: String(P.length)});
        svg += sentence(W, cy + Rr + fs * 1.2, sum, fs);
        return {h: cy + Rr + fs * 2.6, svg, legend: [{label: i18n('Les lieux de la famille'), color: color(o.pointColor, '#c0392b')}], desc: sum};
    }
    const sampleGlobe = () => ({o: {title: i18n('Les lieux de la famille autour du monde (exemple inventé)')}, rows: WORLDP.map(([name, lat, lon]) => ({name, lat: String(lat), lon: String(lon)}))});
    /** l'aperçu : il tourne tout seul et se tourne à la souris (rien d'enregistré en consultation) */
    function globeAfter(prev, api) {
        if (!prev?.querySelector || prev.closest?.('.h-dg-mini')) return;
        const st = prev._p4bG || (prev._p4bG = {}); st.api = api; clearInterval(st.timer); st.timer = 0;
        const g = () => prev.querySelector('[data-p4b-globe]'), g0 = g(); if (!g0) return;
        st.rot = +g0.dataset.rot || 0; st.tilt = +g0.dataset.tilt || 0;
        const paint = () => { const e = g(); if (!e) return; e.innerHTML = globeBody(st.api.spec(), +e.dataset.cx, +e.dataset.cy, +e.dataset.r, st.rot, st.tilt); e.dataset.rot = r1(st.rot); };
        if (!st.bound) { st.bound = true;
            prev.addEventListener('pointerdown', e => { const e0 = e.target.closest?.('[data-p4b-globe]'); if (!e0 || e.button !== 0) return; const svg = e0.ownerSVGElement, rc = svg.getBoundingClientRect(), vb = svg.viewBox?.baseVal;
                st.drag = {x: e.clientX, y: e.clientY, rot: st.rot, tilt: st.tilt, k: vb && rc.width ? vb.width / rc.width : 1, R: +e0.dataset.r || 100}; try { prev.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
            prev.addEventListener('pointermove', e => { const d = st.drag; if (!d) return; st.rot = wrap180(d.rot - (e.clientX - d.x) * d.k / d.R / RAD); st.tilt = clamp(d.tilt + (e.clientY - d.y) * d.k / d.R / RAD, -80, 80); paint(); });
            const up = () => { if (!st.drag) return; st.drag = null; if (!kiosk()) st.api?.set?.({rot: String(Math.round(st.rot)), tilt: String(Math.round(st.tilt))}); };
            prev.addEventListener('pointerup', up); prev.addEventListener('pointercancel', up); }
        const o = api.spec().o || {}, reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        if (o.spin !== false && !reduce) st.timer = setInterval(() => { if (!prev.isConnected || !g()) { clearInterval(st.timer); return; } if (st.drag) return; st.rot = wrap180(st.rot + clamp(num(o.speed) || 1, .2, 6)); paint(); }, 70);
    }

    /* ═════════ 🔲 Carte origine-destination en grille ═════════ */
    const movesOf = spec => rowsOf(spec, 'rows', 5000).map(r => ({a: str(r.from, 60), b: str(r.to, 60), la1: num(r.fromLat), lo1: num(r.fromLon), la2: num(r.toLat), lo2: num(r.toLon), n: str(r.count ?? '') === '' ? 1 : num(r.count)})).filter(m => llOk(m.la1, m.lo1) && llOk(m.la2, m.lo2) && ok(m.n) && m.n > 0);
    /** les cases de départ : {i, j, tot, d: Map('di,dj' → n)} */
    function odCells(M, n, m, g) {
        const cell = (x, y) => [clamp(Math.floor(x / g), 0, n - 1), clamp(Math.floor(y / g), 0, m - 1)], OD = new Map();
        M.forEach(mm => { const [i, j] = cell(mm.x1, mm.y1), [di, dj] = cell(mm.x2, mm.y2), k = i + ',' + j, e = OD.get(k) || {i, j, tot: 0, d: new Map(), names: new Set()}, dk = di + ',' + dj; e.d.set(dk, (e.d.get(dk) || 0) + mm.n); e.tot += mm.n; e.names.add(mm.a); OD.set(k, e); });
        return [...OD.values()];
    }
    function odgrid(spec, W, fs) {
        const o = spec.o || {}, M0 = movesOf(spec);
        if (!M0.length) return empty(W, fs, 'Ajoute des départs : le lieu de départ et d’arrivée avec leurs latitudes et longitudes, et combien de personnes.');
        const F = mapFrame(spec, W, M0.flatMap(m => [[m.lo1, m.la1], [m.lo2, m.la2]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, M = M0.map(m => { const [x1, y1] = pr.p(m.lo1, m.la1), [x2, y2] = pr.p(m.lo2, m.la2); return {...m, x1, y1, x2, y2}; }).filter(m => [m.x1, m.y1, m.x2, m.y2].every(ok));
        const n = clamp(Math.round(num(o.cells)) || 5, 3, 9), g = w / n, m = Math.max(1, Math.ceil(h / g - .01)), cells = odCells(M, n, m, g), vmax = Math.max(1, ...cells.flatMap(c => [...c.d.values()])), c0 = color(o.lowColor, '#fde0c5'), c1 = color(o.highColor, '#7f2704'), cS = color(o.selfColor, '#1f4e79');
        let map = F.open;
        for (let i = 1; i < n; i++) map += `<line x1="${r1(i * g)}" x2="${r1(i * g)}" y1="0" y2="${r1(h)}" stroke="${INK}" stroke-opacity=".25" stroke-width=".6"/>`; for (let j = 1; j < m; j++) map += `<line x1="0" x2="${r1(w)}" y1="${r1(j * g)}" y2="${r1(j * g)}" stroke="${INK}" stroke-opacity=".25" stroke-width=".6"/>`;
        cells.forEach(c => { const x = c.i * g, y = c.j * g, p = g * .07, s = (g - 2 * p) / Math.max(n, m), ox = x + p + (g - 2 * p - s * n) / 2, oy = y + p + (g - 2 * p - s * m) / 2;
            let t = `<g data-p4b-od="${c.i},${c.j}" data-n="${c.tot}">${tip(i18n('{n} départs depuis cette case ({p})', {n: fmt(c.tot, 0), p: [...c.names].slice(0, 3).join(', ')}))}<rect x="${r1(x + 1)}" y="${r1(y + 1)}" width="${r1(g - 2)}" height="${r1(g - 2)}" fill="#ffffff" fill-opacity=".88" stroke="${INK}" stroke-width="1"/>`;
            for (let dj = 0; dj < m; dj++) for (let di = 0; di < n; di++) { const v = c.d.get(di + ',' + dj) || 0, self = di === c.i && dj === c.j;
                t += `<rect${v ? ` data-p4b-odc="${c.i},${c.j}>${di},${dj}" data-n="${v}"` : ''} x="${r1(ox + di * s)}" y="${r1(oy + dj * s)}" width="${r1(s - .4)}" height="${r1(s - .4)}" fill="${v ? mix(c0, c1, Math.sqrt(v / vmax)) : '#f2f2f2'}"${self ? ` stroke="${cS}" stroke-width="1.4"` : ''}>${v ? tip(i18n('{n} vers cette case', {n: fmt(v, 0)})) : ''}</rect>`; }
            map += t + '</g>'; });
        map += F.close;
        const tot = M.reduce((s, x) => s + x.n, 0), items = cells.map(c => { const [lon, lat] = pr.inv((c.i + .5) * g, (c.j + .5) * g); return {x: (c.i + .5) * g, y: (c.j + .5) * g, v: c.tot, lon, lat, name: [...c.names][0] || ''}; }).sort((a, b) => b.v - a.v);
        const phrase = i18n('{n} départs : la carte est coupée en cases ; dans chaque case de départ, une petite carte en cases montre où les gens sont allés (plus foncé : plus nombreux ; encadrée : la case elle-même).', {n: fmt(tot, 0)});
        return dress(spec, fs, F, {h: F.h, svg: map, geo: F.geo}, items, phrase, str(o.title, 120) || i18n('Carte origine-destination en grille'), i18n('{n} cases de départ', {n: String(cells.length)}), [{label: i18n('Peu de départs'), color: c0}, {label: i18n('Beaucoup de départs'), color: c1}, {label: i18n('Rester dans sa case'), color: cS}], v => fmt(v, 0));
    }
    const sampleOd = () => { const D0 = [['Paris', 48.857, 2.352], ['Clermont-Ferrand', 45.78, 3.08], ['Lyon', 45.76, 4.84], ['Bordeaux', 44.84, -.58], ['Aurillac', 44.93, 2.44]], rows = [];
        CANTAL.forEach((a, i) => D0.forEach((b, k) => { const n = (i * 7 + k * 3) % 6; if (n && a[0] !== b[0]) rows.push({from: a[0], fromLat: String(a[1]), fromLon: String(a[2]), to: b[0], toLat: String(b[1]), toLon: String(b[2]), count: String(n * (k === 0 ? 3 : 1))}); }));
        return {o: {title: i18n('D’où vers où partaient les familles ? (exemple inventé)')}, rows}; };
    async function odFrom(spec, key) {
        const {D, P, ok1} = await fam(), m = new Map(), add = (a, b) => { const A1 = D.ll(a), B1 = D.ll(b); if (!A1 || !B1 || a === b) return; const k = a + '>' + b; m.set(k, {a, b, A1, B1, n: (m.get(k)?.n || 0) + 1}); };
        if (key === 'kids') P.forEach(p => [p.fa, p.mo].forEach(par => { const q = par && ok1.has(par) ? D.byId.get(par) : null; if (q?.bp && p.bp) add(q.bp, p.bp); }));
        else P.forEach(p => { if (p.bp && p.dp) add(p.bp, p.dp); });
        if (!m.size) throw new Error(i18n('Aucun départ d’un lieu placé vers un autre lieu placé dans ta base.'));
        return {...spec, rows: [...m.values()].map(e => ({from: D.placeName(e.a), fromLat: String(e.A1[0]), fromLon: String(e.A1[1]), to: D.placeName(e.b), toLat: String(e.B1[0]), toLon: String(e.B1[1]), count: String(e.n)})), o: {...(spec.o || {}), title: i18n(key === 'kids' ? 'Du lieu de naissance des parents à celui des enfants' : 'Du lieu de naissance au lieu de décès')}};
    }

    /* ═════════ 🕰 Mini-frises sur la carte ═════════ */
    function minitimemap(spec, W, fs) {
        const o = spec.o || {}, by = new Map(), kinds = [];
        placeRows(spec).forEach(r => { const a = yr(r.from), b = yr(r.to); if (!llOk(r.lat, r.lon) || !ok(a)) return; const k = `${r2(r.lat)}|${r2(r.lon)}`, e = by.get(k) || {name: str(r.place, 60) || k, lat: r.lat, lon: r.lon, items: []}, kd = str(r.kind, 30);
            if (!kinds.includes(kd)) kinds.push(kd); e.items.push({a, b: ok(b) && b > a ? b : NaN, label: str(r.label, 80), kd}); by.set(k, e); });
        const S0 = [...by.values()].sort((x, y) => y.items.length - x.items.length).slice(0, clamp(Math.round(num(o.max)) || 30, 1, 200));
        if (!S0.length) return empty(W, fs, 'Ajoute des événements datés à des lieux : le lieu, la latitude, la longitude, l’année (et une année de fin pour une durée).');
        const F = mapFrame(spec, W, S0.map(s => [s.lon, s.lat])); if (F.wait) return F.wait;
        const {pr, w, h} = F, all = S0.flatMap(s => s.items), a0 = Math.min(...all.map(x => x.a)), b0 = Math.max(...all.map(x => (ok(x.b) ? x.b : x.a))), b1 = b0 > a0 ? b0 : a0 + 1;
        const bw = clamp(w / 6, 60, 130) * clamp(num(o.size) || 1, .5, 2), colOf = kd => pick(spec, kinds.indexOf(kd)), cB = color(o.boxColor, '#fffdf6');
        let map = F.open;
        S0.map(s => { const [x, y] = pr.p(s.lon, s.lat); return {...s, x, y}; }).filter(s => ok(s.x) && ok(s.y)).sort((p, q) => p.y - q.y).forEach((s, i) => {
            const spans = s.items.filter(x => ok(x.b)), lanes = Math.min(4, spans.length), bh = 14 + lanes * 4.5, bx = clamp(s.x - bw / 2, 2, w - bw - 2), by_ = clamp(s.y + 7, 2, h - bh - 2), X = v => bx + 4 + (v - a0) / (b1 - a0) * (bw - 8);
            let t = `<g data-p4b-mtl="${i}" data-n="${s.items.length}">${tip(`${s.name} : ${s.items.map(x => `${x.label || x.kd} ${yw(x.a)}${ok(x.b) ? '–' + yw(x.b) : ''}`).slice(0, 12).join(' ; ')}`)}<line x1="${r1(s.x)}" y1="${r1(s.y)}" x2="${r1(clamp(s.x, bx, bx + bw))}" y2="${r1(by_)}" stroke="${INK}" stroke-width=".7"/><circle cx="${r1(s.x)}" cy="${r1(s.y)}" r="2.6" fill="${INK}"/>`;
            t += `<rect x="${r1(bx)}" y="${r1(by_)}" width="${r1(bw)}" height="${r1(bh)}" fill="${cB}" fill-opacity=".95" stroke="${INK}" stroke-width="1"/>`;
            spans.forEach((x, k) => { t += `<rect x="${r1(X(x.a))}" y="${r1(by_ + 3 + (k % 4) * 4.5)}" width="${r1(Math.max(1.5, X(x.b) - X(x.a)))}" height="3.4" fill="${colOf(x.kd)}"/>`; });
            const ay = by_ + bh - 5; t += `<line x1="${r1(bx + 4)}" x2="${r1(bx + bw - 4)}" y1="${r1(ay)}" y2="${r1(ay)}" stroke="${INK}" stroke-width=".8"/>`;
            s.items.filter(x => !ok(x.b)).forEach(x => { t += `<circle cx="${r1(X(x.a))}" cy="${r1(ay)}" r="2.1" fill="${colOf(x.kd)}" stroke="${INK}" stroke-width=".4"/>`; });
            if (o.labels !== false) t += T(bx + bw / 2, by_ - fs * .42, cut(s.name, bw + 20, fs * .58), {size: fs * .58, weight: 700, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"'});
            map += t + '</g>'; });
        map += F.close;
        const items = S0.map(s => { const [x, y] = pr.p(s.lon, s.lat); return {x, y, v: s.items.length, lon: s.lon, lat: s.lat, name: s.name}; }), phrase = i18n('{n} lieux : chaque petite frise va de {a} à {b} (la même pour tous) ; un point par événement, un trait par durée.', {n: String(S0.length), a: yw(a0), b: yw(b1)});
        return dress(spec, fs, F, {h: F.h, svg: map, geo: F.geo}, items, phrase, str(o.title, 120) || i18n('Mini-frises sur la carte'), `${yw(a0)} – ${yw(b1)}`, kinds.map(k => ({label: k || i18n('Événements'), color: colOf(k)})), v => i18n('{n} événements', {n: fmt(v, 0)}));
    }
    const sampleMini = () => { const S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], rows = [];
        CANTAL.forEach(([place, lat, lon], i) => { for (let k = 0; k < 3 + (i % 3); k++) { const y = 1720 + ((i * 37 + k * 53) % 170), kind = [i18n('Naissance'), i18n('Mariage'), i18n('Décès')][k % 3]; rows.push({place, lat: String(lat), lon: String(lon), label: `${kind} ${S[(i + k) % 4]}`, from: String(y), to: '', kind}); }
            if (i % 2 === 0) rows.push({place, lat: String(lat), lon: String(lon), label: i18n('La ferme {n}', {n: S[i % 4]}), from: String(1760 + i * 9), to: String(1830 + i * 7), kind: i18n('Durée')}); });
        return {o: {title: i18n('Ce qui s’est passé dans chaque village (exemple inventé)')}, rows}; };
    async function miniFrom(spec) {
        const {D, ev} = await fam(), rows = [];
        ev.forEach(e => { const ll = e[3] && D.ll(e[3]); if (!ll || !ok(e[1])) return; const k = EVK(String(e[2]).toLowerCase()), p = D.byId.get(e[0]); rows.push({place: D.placeName(e[3]), lat: String(ll[0]), lon: String(ll[1]), label: `${i18n(EV1[k])} ${D.nameOf(p)}`, from: String(e[1]), to: '', kind: i18n(EVN[k])}); });
        if (!rows.length) throw new Error(i18n('Aucun événement daté à un lieu placé sur la carte dans ta base.'));
        return {...spec, rows: rows.slice(0, 5000), o: {...(spec.o || {}), title: i18n('Les événements de ma base, lieu par lieu')}};
    }

    /* ═════════ 🌊 Histomap ═════════ */
    /** les parts de chaque catégorie, année par année : {years, cats, share[y][c]} (chaque année : la somme fait 1) */
    function histoShares(rows) {
        const m = new Map(), cats = [];
        rows.forEach(r => { const y = yr(r.year), v = num(r.value), c = str(r.category, 50); if (!ok(y) || !ok(v) || v < 0 || !c) return; if (!cats.includes(c)) cats.push(c); const e = m.get(y) || new Map(); e.set(c, (e.get(c) || 0) + v); m.set(y, e); });
        const years = [...m.keys()].sort((a, b) => a - b).filter(y => [...m.get(y).values()].some(v => v > 0));
        return {years, cats, share: years.map(y => { const e = m.get(y), t = [...e.values()].reduce((s, v) => s + v, 0) || 1; return cats.map(c => (e.get(c) || 0) / t); })};
    }
    function histomap(spec, W, fs) {
        const o = spec.o || {}, Hs = histoShares(rowsOf(spec));
        if (Hs.years.length < 2 || !Hs.cats.length) return empty(W, fs, 'Ajoute au moins deux années, avec pour chacune la valeur de chaque courant (une ligne par année et par courant).');
        const {years, cats, share} = Hs, y0 = years[0], y1 = years.at(-1), L = textW('0000', fs * .72) + fs * .7, pw = W - L - fs * .4, top = fs * .4, H = clamp(W * 1.15, 320, 980), Y = v => top + (v - y0) / (y1 - y0) * H, line = color(o.lineColor, '#ffffff');
        let svg = '';
        const bounds = share.map(row => { let c = 0; return row.map(v => { const a = c; c += v; return [L + a * pw, L + c * pw]; }); });
        cats.forEach((c, k) => { const left = years.map((y, i) => pt(bounds[i][k][0], Y(y))), right = years.map((y, i) => pt(bounds[i][k][1], Y(y))).reverse(), mx = Math.max(...share.map(r => r[k]));
            svg += `<path data-p4b-stream="${k}" data-max="${r2(mx)}" d="M${left.join('L')}L${right.join('L')}Z" fill="${pick(spec, k)}" stroke="${line}" stroke-width="1">${tip(`${c} : ${fmt(mx * 100, 0)} % ${i18n('au plus')}`)}</path>`; });
        const tk = ticks(y0, y1, W < 500 ? 6 : 10).ticks.filter(v => v >= y0 && v <= y1);
        tk.forEach(v => { svg += `<line x1="${r1(L - fs * .25)}" x2="${r1(L + pw)}" y1="${r1(Y(v))}" y2="${r1(Y(v))}" stroke="${INK}" stroke-opacity=".35" stroke-width=".6"/>` + T(L - fs * .35, Y(v), yw(v), {anchor: 'end', size: fs * .72, weight: 700}); });
        if (o.labels !== false) cats.forEach((c, k) => { let bi = 0; share.forEach((r, i) => { if (r[k] > share[bi][k]) bi = i; }); const [a, b] = bounds[bi][k], bwid = b - a; if (bwid < fs * 2.2) return;
            const yy = clamp(Y(years[bi]), top + fs * 1.4, top + H - fs * 1.4), ls = wrap(c, bwid - 6, fs * .78, 2); svg += lines((a + b) / 2, yy, ls, fs * .78, {weight: 800, fill: '#ffffff', extra: ` paint-order="stroke" stroke="${INK}" stroke-width="2.4"`}); });
        svg += `<rect x="${r1(L)}" y="${r1(top)}" width="${r1(pw)}" height="${r1(H)}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
        const sum = i18n('{n} courants de {a} à {b} : la largeur de chacun est sa part du total, année après année.', {n: String(cats.length), a: yw(y0), b: yw(y1)});
        svg += sentence(W, top + H + fs * 1.1, sum, fs);
        return {h: top + H + fs * 2.4, svg, legend: cats.map((c, k) => ({label: c, color: pick(spec, k)})), desc: sum};
    }
    const sampleHisto = () => { const S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], rows = [];
        for (let y = 1600; y <= 1900; y += 25) S.forEach((s, k) => rows.push({year: String(y), category: i18n('Maison {n}', {n: s}), value: String(Math.round(20 + 15 * Math.sin((y - 1600) / 60 + k * 1.7) + k * 3))}));
        return {o: {title: i18n('La part des terres de quatre maisons, siècle après siècle (exemple inventé)')}, rows}; };
    async function histoFrom(spec) {
        const {P} = await fam(), cnt = new Map(); P.forEach(p => { const l = surnameOf(p); if (l && ok(p.by)) cnt.set(l, (cnt.get(l) || 0) + 1); });
        const top = new Set([...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0])), m = new Map();
        P.forEach(p => { const l = surnameOf(p); if (!l || !ok(p.by)) return; const k = Math.floor(p.by / 25) * 25 + '\u0001' + (top.has(l) ? l : i18n('Autres noms')); m.set(k, (m.get(k) || 0) + 1); });
        const rows = [...m.entries()].map(([k, v]) => { const [y, c] = k.split('\u0001'); return {year: y, category: c, value: String(v)}; }).sort((a, b) => a.year - b.year);
        if (new Set(rows.map(r => r.year)).size < 2) throw nothing();
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les noms de famille des naissances, par quart de siècle')}};
    }

    /* ═════════ 🧱 Frise des époques emboîtées ═════════ */
    function nestederas(spec, W, fs) {
        const o = spec.o || {}, E = rowsOf(spec).map((r, i) => { const a = yr(r.start), b = yr(r.end); return {i, name: str(r.name, 80), a, b: ok(b) && b >= a ? b : a, pt: !(ok(b) && b > a), lv: clamp(Math.round(num(r.level)) || 1, 1, 4)}; }).filter(e => e.name && ok(e.a));
        if (!E.length) return empty(W, fs, 'Ajoute des périodes : le nom, l’année de début, l’année de fin et le niveau (1 = époque, 2 = règne ou période, 3 = événement).');
        const a0 = Math.min(...E.map(e => e.a)), b0 = Math.max(...E.map(e => e.b)), b1 = b0 > a0 ? b0 : a0 + 1, lvs = [...new Set(E.map(e => e.lv))].sort((x, y) => x - y), bh = clamp(fs * 2.3, 24, 46), pad = fs * .4, X = v => pad + (v - a0) / (b1 - a0) * (W - 2 * pad);
        const names = str(o.levelNames, 200).split(/[,;]/).map(s => s.trim()), lvName = lv => names[lv - 1] || i18n(['Époques', 'Périodes', 'Événements', 'Détails'][lv - 1]);
        const tops = E.filter(e => e.lv === lvs[0]), colOf = e => { const t = e.lv === lvs[0] ? e : tops.find(t2 => t2.a <= e.a && e.a <= t2.b); const k = t ? tops.indexOf(t) : e.i; return mix(pick(spec, k), '#ffffff', (lvs.indexOf(e.lv)) * .22); };
        let svg = '';
        lvs.forEach((lv, li) => { const y = fs * .3 + li * (bh + 3); svg += `<rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(bh)}" fill="${li % 2 ? '#f4f4f4' : '#fafafa'}"/>` + T(pad + 2, y + fs * .45, lvName(lv), {anchor: 'start', size: fs * .55, weight: 700, fill: MUTED});
            E.filter(e => e.lv === lv).forEach(e => { const x0 = X(e.a), x1 = Math.max(x0 + 3, X(e.b)), wd = x1 - x0, c = colOf(e);
                svg += `<g data-p4b-era="${e.i}" data-level="${lv}">${tip(`${e.name} : ${yw(e.a)}${e.pt ? '' : '–' + yw(e.b)}`)}<rect x="${r1(x0)}" y="${r1(y + fs * .8)}" width="${r1(wd)}" height="${r1(bh - fs * .8 - 2)}" fill="${c}" stroke="${INK}" stroke-width="1"/>`
                    + (wd > fs * 1.6 ? T(x0 + wd / 2, y + fs * .8 + (bh - fs * .8 - 2) / 2, cut(e.name, wd - 4, fs * .68), {size: fs * .68, weight: 700, fill: '#1d1d1f'}) : '') + '</g>'; }); });
        const yA = fs * .3 + lvs.length * (bh + 3) + 2, cAx = color(o.accent, INK); let ax = `<line x1="${r1(X(a0))}" x2="${r1(X(b1))}" y1="${r1(yA)}" y2="${r1(yA)}" stroke="${cAx}" stroke-width="1.6"/>`;
        ticks(a0, b1, W < 500 ? 4 : 8).ticks.filter(v => v >= a0 && v <= b1).forEach(v => { ax += `<line x1="${r1(X(v))}" x2="${r1(X(v))}" y1="${r1(yA)}" y2="${r1(yA + fs * .3)}" stroke="${cAx}"/>` + T(X(v), yA + fs * .85, yw(v), {size: fs * .72, fill: MUTED}); });
        const sum = i18n('{n} périodes de {a} à {b}, rangées en {l} niveaux : chacune sous celle qui la contient.', {n: String(E.length), a: yw(a0), b: yw(b1), l: String(lvs.length)});
        return {h: yA + fs * 3.4, svg: svg + ax + sentence(W, yA + fs * 2.2, sum, fs), legend: tops.slice(0, 12).map((t, k) => ({label: t.name, color: pick(spec, k)})), desc: sum};
    }
    const sampleEras = () => ({o: {title: i18n('Les temps de la famille, emboîtés (exemple inventé)'), levelNames: i18n('Époques, Générations, Événements')}, rows: [
        [i18n('Le temps des moulins'), 1700, 1820, 1], [i18n('Le temps du rail'), 1820, 1910, 1], [i18n('Le temps des usines'), 1910, 1980, 1],
        ['Pierre MAZAUD', 1712, 1771, 2], ['Jean MAZAUD', 1748, 1802, 2], ['Anne LACOMBE', 1781, 1840, 2], ['Louis DURAND', 1822, 1889, 2], ['Marie VALOMBRE', 1861, 1935, 2], ['Paul DURAND', 1903, 1970, 2],
        [i18n('Le grand gel'), 1709, '', 3], [i18n('Le moulin neuf'), 1768, 1770, 3], [i18n('La crue'), 1810, '', 3], [i18n('La gare du bourg'), 1866, '', 3], [i18n('Le nouveau pont'), 1898, 1901, 3], [i18n('L’usine ferme'), 1975, '', 3]]
        .map(([name, start, end, level]) => ({name, start: String(start), end: String(end), level: String(level)}))});
    async function erasFrom(spec) {
        const {D} = await fam(), root = rootOf(D), S = sosaOf(D, root, 5), life = [...S.values()].filter(p => !D.isLiving(p) && ok(p.by));
        if (!life.length) throw nothing();
        const a = Math.floor(Math.min(...life.map(p => p.by)) / 100) * 100, b = Math.max(...life.map(p => (ok(p.dy) ? p.dy : p.by)));
        const rows = []; for (let c = a; c <= b; c += 100) rows.push({name: i18n('{s}e siècle', {s: String(c / 100 + 1)}), start: String(c), end: String(c + 100), level: '1'});
        life.forEach(p => rows.push({name: D.nameOf(p), start: String(p.by), end: ok(p.dy) ? String(p.dy) : '', level: '2'}));
        const ids = new Set(life.map(p => p.id)); D.couples.forEach(([x, y, yy]) => { if (ids.has(x) && ids.has(y) && ok(yy)) rows.push({name: i18n('Mariage {a} et {b}', {a: D.nameOf(D.byId.get(x)), b: D.nameOf(D.byId.get(y))}), start: String(yy), end: '', level: '3'}); });
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les siècles, les vies de mes ancêtres, leurs mariages'), levelNames: i18n('Siècles, Vies, Mariages')}};
    }

    /* ═════════ 🔤 Les mots dans le temps · 🔎 Mot en contexte ═════════ */
    const foldS = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const tokens = s => foldS(s).match(/[\p{L}\p{N}]+/gu) || [];
    const STOP = new Set('dans pour avec cette leurs sont etait avait comme entre apres avant aussi encore depuis toute toutes tous plus moins elle elles nous vous ainsi alors celui celle ceux sous chez lequel laquelle'.split(' '));
    /** les mots à suivre (« pain, blé ») ; vide : les 4 mots les plus fréquents (5 lettres au moins) */
    function wordsOf(o, rows) {
        const w = str(o.words, 300).split(/[,;]/).map(s => s.trim()).filter(s => tokens(s).length).slice(0, 8); if (w.length) return w;
        const c = new Map(); rows.forEach(r => tokens(r.text).forEach(t => { if (t.length >= 5 && !STOP.has(t) && !/^\d+$/.test(t)) c.set(t, (c.get(t) || 0) + 1); }));
        return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4).map(x => x[0]);
    }
    /** combien de fois chaque mot (ou suite de mots), par tranche d'années : [{d, n: [par mot], tot (mots lus)}] */
    function wordCounts(rows, words, step = 10) {
        const Wt = words.map(tokens), m = new Map();
        rows.forEach(r => { const y = yr(r.year); if (!ok(y)) return; const d = Math.floor(y / step) * step, tk = tokens(r.text), e = m.get(d) || {d, n: Wt.map(() => 0), tot: 0}; e.tot += tk.length;
            Wt.forEach((w, k) => { if (!w.length) return; for (let i = 0; i + w.length <= tk.length; i++) { let hit = true; for (let j = 0; j < w.length; j++) if (tk[i + j] !== w[j]) { hit = false; break; } if (hit) e.n[k]++; } }); m.set(d, e); });
        return [...m.values()].sort((a, b) => a.d - b.d);
    }
    function plot(W, fs, xa, xb, ya, yb, {h = 220, xFmt = fmtV, yFmt = fmtV, yn = 5, top = fs * .6} = {}) {
        const ty = ticks(ya, yb, yn), lo = ty.lo, hi = ty.hi, tx = ticks(xa, xb, W < 500 ? 4 : 7);
        const L = Math.max(fs * 2, ...ty.ticks.map(v => textW(yFmt(v), fs * .72))) + fs * .6, ph = h, pw = Math.max(40, W - L - fs * .8);
        const x = v => L + (v - xa) / ((xb - xa) || 1) * pw, y = v => top + ph - (v - lo) / ((hi - lo) || 1) * ph;
        let s = `<rect x="${r1(L)}" y="${r1(top)}" width="${r1(pw)}" height="${r1(ph)}" fill="none" stroke="${LINE}"/>`;
        ty.ticks.forEach(v => { s += `<line x1="${r1(L)}" x2="${r1(L + pw)}" y1="${r1(y(v))}" y2="${r1(y(v))}" stroke="${LINE}" stroke-width=".6"/>` + T(L - fs * .3, y(v), yFmt(v), {anchor: 'end', size: fs * .72, fill: MUTED}); });
        tx.ticks.filter(v => v >= xa - 1e-9 && v <= xb + 1e-9).forEach(v => { s += `<line x1="${r1(x(v))}" x2="${r1(x(v))}" y1="${r1(top + ph)}" y2="${r1(top + ph + fs * .3)}" stroke="${INK}"/>` + T(x(v), top + ph + fs * .9, xFmt(v), {size: fs * .72, fill: MUTED}); });
        s += `<line x1="${r1(L)}" x2="${r1(L + pw)}" y1="${r1(top + ph)}" y2="${r1(top + ph)}" stroke="${INK}"/><line x1="${r1(L)}" x2="${r1(L)}" y1="${r1(top)}" y2="${r1(top + ph)}" stroke="${INK}"/>`;
        return {x, y, svg: s, L, top, pw, ph, bottom: top + ph + fs * 1.7};
    }
    const TEXTS_EMPTY = 'Ajoute des textes (un acte, une note, une transcription par ligne) avec leur année.';
    function wordtime(spec, W, fs) {
        const o = spec.o || {}, rows = rowsOf(spec).map(r => ({text: String(r.text ?? '').slice(0, 20000), year: r.year})).filter(r => r.text.trim() && ok(yr(r.year)));
        if (!rows.length) return empty(W, fs, TEXTS_EMPTY);
        const words = wordsOf(o, rows); if (!words.length) return empty(W, fs, 'Ajoute les mots à suivre dans les Réglages (séparés par des virgules).');
        const ys = rows.map(r => yr(r.year)), span = Math.max(...ys) - Math.min(...ys); let step = [5, 10, 25, 50].includes(Math.round(num(o.step))) ? Math.round(num(o.step)) : 10;
        while (span / step > 2000) step *= 10; // une année tapée de travers (« 18500512 ») : des tranches plus larges, pas des millions de tranches
        const C0 = wordCounts(rows, words, step), d0 = C0[0].d, d1 = C0.at(-1).d, all = [];
        for (let d = d0; d <= d1; d += step) all.push(C0.find(e => e.d === d) || {d, n: words.map(() => 0), tot: 0});
        const per = o.per === 'k', val = (e, k) => (per ? (e.tot ? e.n[k] / e.tot * 1000 : 0) : e.n[k]), vmax = Math.max(1e-9, ...all.flatMap(e => words.map((_, k) => val(e, k))));
        const G = plot(W, fs, d0, Math.max(d1, d0 + step), 0, vmax, {h: clamp(W * .42, 160, 320), xFmt: yw, yFmt: v => (per ? fmt(v, 1) : fmt(v, 0))});
        let svg = G.svg.split(INK).join(color(o.axisColor, INK));
        words.forEach((w, k) => { const c = pick(spec, k), P = all.map(e => [G.x(e.d), G.y(val(e, k))]);
            svg += `<g data-p4b-word="${k}" data-counts="${all.map(e => `${e.d}:${e.n[k]}`).join(',')}">${tip(w)}<polyline points="${P.map(p => pt(p[0], p[1])).join(' ')}" fill="none" stroke="${c}" stroke-width="2.2"/>${P.map((p, i) => `<rect x="${r1(p[0] - 2.5)}" y="${r1(p[1] - 2.5)}" width="5" height="5" fill="${c}">${tip(`${w} — ${yw(all[i].d)} : ${all[i].n[k]}`)}</rect>`).join('')}</g>`; });
        svg += T(G.L, G.top - fs * .05, i18n(per ? 'Pour 1 000 mots' : 'Nombre de fois'), {anchor: 'start', size: fs * .72, weight: 700, fill: MUTED});
        const tot = all.reduce((s, e) => s + e.tot, 0), sum = i18n('{n} textes, {t} mots lus ; par tranche de {s} ans : {w}.', {n: String(rows.length), t: fmt(tot, 0), s: String(step), w: words.map((w, k) => `« ${w} » ${all.reduce((s, e) => s + e.n[k], 0)}`).join(', ')});
        svg += sentence(W, G.bottom + fs * .6, sum, fs);
        return {h: G.bottom + fs * 2.3, svg, legend: words.map((w, k) => ({label: w, color: pick(spec, k)})), desc: sum};
    }
    /** chaque endroit du texte (lettre par lettre, sans accents, en minuscules) et sa place dans le texte d'origine */
    function foldIdx(s) { let f = '', i = 0; const map = []; for (const ch of s) { const x = foldS(ch); for (let k = 0; k < x.length; k++) map.push(i); f += x; i += ch.length; } map.push(i); return {f, map}; }
    const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    /** 🔎 chaque fois que le mot (ou la suite de mots) paraît : {row, left, hit, right} */
    function kwicFind(rows, word, width = 40) {
        const wt = tokens(word); if (!wt.length) return [];
        const re = new RegExp('(?<![\\p{L}\\p{N}])' + wt.map(escRe).join('[^\\p{L}\\p{N}]+') + '(?![\\p{L}\\p{N}])', 'gu'), out = [];
        rows.forEach((r, i) => { const s = String(r.text ?? '').replace(/\s+/g, ' ').slice(0, 20000), {f, map} = foldIdx(s); re.lastIndex = 0; let m;
            while ((m = re.exec(f))) { const a = map[m.index], b = map[m.index + m[0].length]; out.push({row: i, left: s.slice(Math.max(0, a - width), a), hit: s.slice(a, b), right: s.slice(b, b + width), year: str(r.year, 12), source: str(r.source, 90), ref: /^(act|media|person):\d+$/.test(r.ref || '') ? r.ref : ''}); if (!m[0].length) re.lastIndex++; } });
        return out;
    }
    const cutLeft = (s, max, f) => { s = String(s); if (textW(s, f) <= max) return s; const n = Math.max(2, Math.ceil(max / f / .27) + 2); if (s.length > n) s = s.slice(-n); while (s.length > 1 && textW('…' + s, f) > max) s = s.slice(1); return '…' + s; };
    function kwic(spec, W, fs) {
        const o = spec.o || {}, rows = rowsOf(spec).filter(r => String(r.text ?? '').trim());
        if (!rows.length) return empty(W, fs, TEXTS_EMPTY);
        const word = str(o.word, 60); if (!tokens(word).length) return empty(W, fs, 'Ajoute le mot à chercher dans les Réglages.');
        let H = kwicFind(rows, word, 80); const total = H.length;
        if (!H.length) { const msg = i18n('« {w} » n’est dans aucun texte. Ajoute des textes, ou un autre mot.', {w: word}); return {h: 60, svg: T(W / 2, 30, msg, {size: fs, fill: '#888888'}), legend: [], desc: msg}; }
        const fk = s => foldS(s).trim();
        if (o.sort === 'right') H.sort((a, b) => fk(a.right).localeCompare(fk(b.right))); else if (o.sort === 'left') H.sort((a, b) => fk(a.left).split(' ').reverse().join(' ').localeCompare(fk(b.left).split(' ').reverse().join(' '))); else if (o.sort === 'year') H.sort((a, b) => (yr(a.year) || 0) - (yr(b.year) || 0));
        H = H.slice(0, clamp(Math.round(num(o.max)) || 60, 5, 400));
        const f = fs * .78, rh = f * 1.55, wide = W >= 560, gut = wide ? Math.min(W * .24, 200) : textW('0000', f * .8) + 6, cx = gut + (W - gut) / 2, cH = color(o.hitColor, '#b03a2e'), cl = kiosk();
        let svg = '';
        H.forEach((h, k) => { const y = fs * .4 + k * rh + rh / 2, hw = textW(h.hit, f) + 2, la = cx - hw / 2 - 5 - gut - 2, ra = W - (cx + hw / 2 + 5) - 2, go = h.ref && !cl;
            svg += `<g data-p4b-kwic="${k}" data-row="${h.row}"${go ? ` data-ref="${esc(h.ref)}" style="cursor:pointer"` : ''}>${tip(`${h.source || i18n('Texte')}${h.year ? ' (' + h.year + ')' : ''}${go ? ' — ' + i18n('cliquer pour ouvrir') : ''}`)}`
                + (k % 2 ? '' : `<rect x="0" y="${r1(y - rh / 2)}" width="${r1(W)}" height="${r1(rh)}" fill="#f3f5f8"/>`)
                + T(2, y, wide ? cut(`${h.year} ${h.source}`.trim(), gut - 8, f * .8) : h.year, {anchor: 'start', size: f * .8, fill: MUTED})
                + T(cx - hw / 2 - 5, y, cutLeft(h.left, la, f), {anchor: 'end', size: f}) + T(cx, y, h.hit, {size: f, weight: 800, fill: cH}) + T(cx + hw / 2 + 5, y, cut(h.right, ra, f), {anchor: 'start', size: f}) + '</g>'; });
        const hh = fs * .4 + H.length * rh; svg += `<line x1="${r1(cx)}" x2="${r1(cx)}" y1="${r1(fs * .3)}" y2="${r1(hh)}" stroke="${cH}" stroke-opacity=".25"/>`;
        const sum = i18n('« {w} » : {n} fois dans {t} textes{m}.', {w: word, n: String(total), t: String(new Set(kwicFind(rows, word, 0).map(x => x.row)).size), m: total > H.length ? ' ' + i18n('({k} montrées)', {k: String(H.length)}) : ''});
        return {h: hh + fs * 2, svg: svg + sentence(W, hh + fs * .9, sum, fs), legend: [], desc: sum};
    }
    function openRef(ref) {
        const m = /^(act|media|person):(\d+)$/.exec(ref || ''); if (!m || kiosk()) return; const id = +m[2];
        if (m[1] === 'person') { document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); A()?.openPersonById?.(id); }
        else if (m[1] === 'media') ext.openDocMedia?.(id); else ext.openActTranscriber?.({id});
    }
    function kwicAfter(prev) {
        if (!prev?.addEventListener || prev._p4bK) return; prev._p4bK = true;
        prev.addEventListener('click', e => { const g = e.target.closest?.('[data-p4b-kwic][data-ref]'); if (g && !g.closest('.h-dg-mini')) openRef(g.getAttribute('data-ref')); });
    }
    const TXT = [[1782, 'Le moulin de la Roche moud le blé de toute la paroisse ; Jean MAZAUD y est meunier.'], [1788, 'Le pain manque au printemps ; le blé est cher à la foire de Salers.'],
        [1791, 'Pierre LACOMBE achète deux setiers de blé et loue le moulin pour trois ans.'], [1803, 'Un moulin neuf est bâti sur la rivière. Le Moulin de la Roche reste au fils MAZAUD.'],
        [1812, 'Hiver dur : plus de pain, le moulin gelé, la foire remise.'], [1826, 'Anne DURAND tient la boulangerie ; le pain se vend au poids.'], [1834, 'La foire de mai attire les marchands de bestiaux ; on parle d’une école au bourg.'],
        [1847, 'Le blé noir remplace le froment ; le moulin tourne moins.'], [1858, 'L’école ouvre ; le maître écrit aux familles VALOMBRE et DURAND.'], [1866, 'La gare est construite ; le blé part par le train.'],
        [1871, 'Le moulin ferme ; la foire se tient près de la gare.'], [1884, 'L’école compte quarante enfants ; la gare reçoit le courrier.'], [1893, 'Une usine de sabots s’installe près de l’ancien moulin.'], [1899, 'L’usine embauche ; le pain vient de la ville par la gare.']];
    // les textes de l'exemple restent en français : des registres et des lettres d'une paroisse française (les mots cherchés aussi)
    const sampleTexts = () => TXT.map(([y, text], i) => ({text, year: String(y), source: i18n(i % 3 ? 'Registre (inventé)' : 'Lettre (inventée)')}));
    const sampleWords = () => ({o: {title: i18n('Les mots des actes, décennie par décennie (exemple inventé)'), words: 'moulin, blé, pain, gare, école'}, rows: sampleTexts()});
    const sampleKwic = () => ({o: {title: i18n('« moulin » dans les textes (exemple inventé)'), word: 'moulin'}, rows: sampleTexts()});
    async function textsFrom(spec, key, k) { const rows = await texts(); return {...spec, rows, o: {...(spec.o || {}), title: i18n(k === 'kwic' ? 'Un mot dans les textes de ma base' : 'Les mots de ma base, dans le temps')}}; }

    /* ═════════ 🎲 Jeu de l'oie d'une vie ═════════ */
    function spiral(c, r) { const out = []; let x0 = 0, y0 = 0, x1 = c - 1, y1 = r - 1;
        while (x0 <= x1 && y0 <= y1) { for (let x = x0; x <= x1; x++) out.push([x, y1]); for (let y = y1 - 1; y >= y0; y--) out.push([x1, y]); if (y0 < y1) for (let x = x1 - 1; x >= x0; x--) out.push([x, y0]); if (x0 < x1) for (let y = y0 + 1; y <= y1 - 1; y++) out.push([x0, y]); x0++; y0++; x1--; y1--; }
        return out; }
    function gooseboard(spec, W, fs) {
        const o = spec.o || {}, E = rowsOf(spec).map(r => ({y: yr(r.year), label: str(r.label, 80), kind: str(r.kind, 30)})).filter(e => ok(e.y) && e.label).sort((a, b) => a.y - b.y).slice(0, 80);
        if (!E.length) return empty(W, fs, 'Ajoute les événements d’une vie : l’année et ce qui s’est passé (naissance, mariage, déménagement…).');
        const N = Math.max(clamp(Math.round(num(o.squares)) || 63, 20, 99), E.length + 2), cols = W < 520 ? 6 : 9, rws = Math.ceil(N / cols), path = spiral(cols, rws).slice(0, N), m = fs * .4, s = (W - 2 * m) / cols;
        const y0 = E[0].y, span = (E.at(-1).y - y0) || 1, used = new Array(N).fill(null), kinds = [...new Set(E.map(e => e.kind))];
        E.forEach(e => { let k = Math.round((e.y - y0) / span * (N - 1)); let d = 0; while (d < N) { const a = k + d, b = k - d; if (a < N && !used[a]) { k = a; break; } if (b >= 0 && !used[b]) { k = b; break; } d++; } used[k] = e; });
        const cA = color(o.boardColor, '#f6e7c1'), cB = color(o.altColor, '#ffffff'), f = clamp(s / 7.5, 6, fs * .8);
        let svg = `<rect x="${r1(m - 3)}" y="${r1(m - 3)}" width="${r1(cols * s + 6)}" height="${r1(rws * s + 6)}" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
        path.forEach(([cx, cy], n) => { const x = m + cx * s, y = m + cy * s, e = used[n], fill = e ? mix(pick(spec, kinds.indexOf(e.kind)), '#ffffff', .45) : n % 2 ? cA : cB;
            svg += `<g data-p4b-sq="${n}"${e ? ' data-ev="1"' : ''}>${e ? tip(`${yw(e.y)} — ${e.label}`) : ''}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(s)}" height="${r1(s)}" fill="${fill}" stroke="${INK}" stroke-width="1.1"/>` + T(x + 3, y + f * .75, String(n + 1), {anchor: 'start', size: f * .9, weight: 800, fill: MUTED});
            if (e) svg += T(x + s - 3, y + f * .75, yw(e.y), {anchor: 'end', size: f * .9, weight: 800}) + lines(x + s / 2, y + s * .58, wrap(e.label, s - 6, f, 3), f, {weight: 600});
            else if (n === 0) svg += T(x + s / 2, y + s * .58, SENS('Départ', 'start'), {size: f, weight: 800}); else if (n === N - 1) svg += T(x + s / 2, y + s * .58, SENS('Arrivée', 'finish'), {size: f, weight: 800});
            svg += '</g>'; });
        const cell = n => { const [cx, cy] = path[n]; return [m + (cx + .5) * s, m + (cy + .5) * s]; }; let d = ''; for (let n = 0; n < N; n++) { const [x, y] = cell(n); d += (n ? 'L' : 'M') + pt(x, y); }
        svg = `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".12" stroke-width="${r1(s * .2)}"/>` + svg;
        const hh = m * 2 + rws * s, sum = i18n('{n} moments de {a} à {b}, sur un parcours de {c} cases en spirale (à imprimer : un dé, des pions).', {n: String(E.length), a: yw(y0), b: yw(E.at(-1).y), c: String(N)});
        return {h: hh + fs * 1.8, svg: svg + sentence(W, hh + fs * .6, sum, fs), legend: kinds.map((k, i) => ({label: k || i18n('Événements'), color: mix(pick(spec, i), '#ffffff', .45)})), desc: sum};
    }
    const sampleGoose = () => ({o: {title: i18n('La vie de Jean MAZAUD en jeu de l’oie (exemple inventé)')}, rows: [
        [1802, 'Naissance à Murat', 'Naissance'], [1803, 'Baptême', 'Naissance'], [1815, 'Berger chez les DURAND', 'Métier'], [1824, 'Meunier au moulin de la Roche', 'Métier'], [1827, 'Mariage avec Anne LACOMBE', 'Mariage'],
        [1828, 'Naissance de Pierre', 'Enfant'], [1831, 'Naissance de Marie', 'Enfant'], [1835, 'Installation à Salers', 'Déménagement'], [1840, 'Le moulin brûle', 'Épreuve'], [1844, 'Naissance de Louis', 'Enfant'],
        [1852, 'Achète un pré', 'Bien'], [1858, 'Mariage de Pierre', 'Famille'], [1866, 'Décès d’Anne', 'Épreuve'], [1871, 'Décès à Salers', 'Décès']]
        .map(([year, label, kind]) => ({year: String(year), label: i18n(label), kind: i18n(kind)}))});
    async function gooseFrom(spec) {
        const {D, ok1} = await fam(), p = rootOf(D); if (D.isLiving(p)) throw new Error(i18n('La personne de départ est vivante : choisis une personne décédée.'));
        const rows = [], add = (y, label, kind) => { if (ok(y)) rows.push({year: String(y), label, kind: i18n(kind)}); };
        add(p.by, p.bp ? i18n('Naissance à {p}', {p: D.placeName(p.bp)}) : i18n('Naissance'), 'Naissance');
        D.events.filter(e => e[0] === p.id && !/^(birt|birth|naiss|deat|death|deces|décès)/.test(String(e[2]).toLowerCase())).forEach(e => { const k = EVK(String(e[2]).toLowerCase()); if (k === 'm' || k === 'd') return; if (k === 'b') add(e[1], i18n('Baptême'), 'Naissance'); else add(e[1], e[3] ? i18n('Installation à {p}', {p: D.placeName(e[3])}) : i18n('Un événement'), 'Vie'); });
        D.couples.forEach(([a, b, y]) => { const q = a === p.id ? b : b === p.id ? a : 0; if (q) add(y, ok1.has(q) ? i18n('Mariage avec {n}', {n: D.nameOf(D.byId.get(q))}) : i18n('Mariage'), 'Mariage'); });
        (D.kids.get(p.id) || []).forEach(k => { const c = D.byId.get(k); if (c && ok1.has(k)) add(c.by, i18n('Naissance de {n}', {n: c.f || D.nameOf(c)}), 'Enfant'); });
        add(p.dy, p.dp ? i18n('Décès à {p}', {p: D.placeName(p.dp)}) : i18n('Décès'), 'Décès');
        if (!rows.length) throw nothing();
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('La vie de {n} en jeu de l’oie', {n: D.nameOf(p)})}};
    }

    /* ═════════ 💬 Données en bande dessinée ═════════ */
    const seriesOf = s => String(s ?? '').split(/[;|]/).map(x => num(x.trim())).filter(ok).slice(0, 40);
    function datacomic(spec, W, fs) {
        const o = spec.o || {}, Pn = rowsOf(spec, 'rows', 24).map(r => ({cap: str(r.caption, 160), val: str(r.value, 20), unit: str(r.unit, 30), kind: str(r.kind, 10), ser: seriesOf(r.series), bub: str(r.bubble, 120)})).filter(p => p.cap || p.val || p.ser.length);
        if (!Pn.length) return empty(W, fs, 'Ajoute des cases : une légende, un nombre (ou une série « 3 ; 5 ; 8 ») et, si tu veux, une bulle.');
        const cols = W < 520 ? 1 : W < 820 ? 2 : 3, gp = fs * .6, pw = (W - gp * (cols + 1)) / cols, ph = pw * (cols === 1 ? .72 : .86), cC = color(o.captionColor, '#fff1a8'), cA = color(o.accent, '#c0392b'), cP = color(o.panelColor, '#ffffff');
        let svg = '';
        Pn.forEach((p, i) => { const x = gp + (i % cols) * (pw + gp), y = gp + Math.floor(i / cols) * (ph + gp), f = clamp(pw / 18, 8, fs);
            let g = `<g data-p4b-panel="${i}"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(pw)}" height="${r1(ph)}" fill="${cP}" stroke="${INK}" stroke-width="2.6"/>`;
            const cl = wrap(p.cap, pw - f * 1.4, f * .9, 2), chh = cl.length * f * 1.05 + f * .7;
            if (p.cap) g += `<rect x="${r1(x + 5)}" y="${r1(y + 5)}" width="${r1(pw - 10)}" height="${r1(chh)}" fill="${cC}" stroke="${INK}" stroke-width="1.3"/>` + lines(x + pw / 2, y + 5 + chh / 2, cl, f * .9, {weight: 700});
            const top = y + 10 + (p.cap ? chh : 0), bot = y + ph - (p.bub ? f * 3.2 : f * .8), hh = bot - top, cx = x + pw / 2;
            const kind = ['bars', 'line', 'pie'].includes(p.kind) && p.ser.length ? p.kind : p.val ? 'number' : p.ser.length ? 'bars' : 'number';
            if (kind === 'number') { const big = clamp(Math.min(hh * .62, (pw - f * 2) / Math.max(1, textW(p.val, 1))), f, f * 6); g += T(cx, top + hh * .45, p.val, {size: big, weight: 900, fill: cA, extra: ` paint-order="stroke" stroke="${INK}" stroke-width="${r1(big / 26)}"`}) + (p.unit ? T(cx, top + hh * .45 + big * .62, cut(p.unit, pw - f, f * .9), {size: f * .9, weight: 700}) : ''); }
            else if (kind === 'pie') { const r = Math.min(hh, pw) * .38, tot = p.ser.reduce((s, v) => s + Math.max(0, v), 0) || 1; let a = 0; p.ser.forEach((v, k) => { const b = a + Math.max(0, v) / tot * 360; g += `<path d="${arc(cx, top + hh / 2, r, a, b)}" fill="${pick(spec, k)}" stroke="${INK}" stroke-width="1"/>`; a = b; }); }
            else { const mx = Math.max(1e-9, ...p.ser.map(Math.abs)), L0 = x + f, wd = pw - 2 * f, n = p.ser.length, Y = v => bot - f * .2 - Math.max(0, v) / mx * (hh - f * .6);
                g += `<line x1="${r1(L0)}" x2="${r1(L0 + wd)}" y1="${r1(bot - f * .2)}" y2="${r1(bot - f * .2)}" stroke="${INK}" stroke-width="1.4"/>`;
                if (kind === 'bars') p.ser.forEach((v, k) => { const bw = wd / n; g += `<rect x="${r1(L0 + k * bw + bw * .12)}" y="${r1(Y(v))}" width="${r1(bw * .76)}" height="${r1(bot - f * .2 - Y(v))}" fill="${cA}" stroke="${INK}" stroke-width="1"/>`; });
                else g += `<polyline points="${p.ser.map((v, k) => pt(L0 + (n > 1 ? k / (n - 1) : .5) * wd, Y(v))).join(' ')}" fill="none" stroke="${cA}" stroke-width="2.6"/>`;
                if (p.val) g += T(x + pw - f * .6, top + f * .5, p.val + (p.unit ? ' ' + p.unit : ''), {anchor: 'end', size: f, weight: 800}); }
            if (p.bub) { const bl = wrap(p.bub, pw - f * 3, f * .82, 2), bx = x + f * .8, by = y + ph - f * 2.9, bw = pw - f * 1.6, bh = f * 2.3;
                g += `<path d="M${pt(bx + bw * .2, by)}L${pt(bx + bw * .14, by - f * .7)}L${pt(bx + bw * .3, by)}Z" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/><rect x="${r1(bx)}" y="${r1(by)}" width="${r1(bw)}" height="${r1(bh)}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>` + lines(bx + bw / 2, by + bh / 2, bl, f * .82, {italic: true}); }
            g += T(x + pw - 6, y + ph - 6, String(i + 1), {anchor: 'end', size: f * .7, weight: 800, fill: MUTED});
            svg += g + '</g>'; });
        const hh = gp + Math.ceil(Pn.length / cols) * (ph + gp), sum = i18n('{n} cases : chacune raconte un chiffre.', {n: String(Pn.length)});
        return {h: hh, svg, legend: [], desc: sum};
    }
    const sampleComic = () => ({o: {title: i18n('La famille en quatre cases (exemple inventé)')}, rows: [
        {caption: i18n('Au départ, une seule famille au village…'), value: '1', unit: i18n('famille MAZAUD'), kind: '', series: '', bubble: i18n('On vient de Murat !')},
        {caption: i18n('Puis les naissances s’enchaînent, siècle après siècle.'), value: '', unit: '', kind: 'bars', series: '12;31;54;40', bubble: ''},
        {caption: i18n('On vit de plus en plus vieux.'), value: '71 ' + i18n('ans'), unit: '', kind: 'line', series: '41;45;52;63;71', bubble: i18n('Mon arrière-grand-mère a vu le train arriver.')},
        {caption: i18n('Quatre noms, une seule famille.'), value: '', unit: '', kind: 'pie', series: '40;25;20;15', bubble: 'MAZAUD, LACOMBE, DURAND, VALOMBRE'}]});
    async function comicFrom(spec) {
        const {P} = await fam(); if (!P.length) throw nothing();
        const ages = P.filter(p => ok(p.by) && ok(p.dy) && p.dy >= p.by && p.dy - p.by < 120), avg = ages.length ? Math.round(ages.reduce((s, p) => s + p.dy - p.by, 0) / ages.length) : 0;
        const cent = new Map(); P.forEach(p => { if (ok(p.by)) { const c = Math.floor(p.by / 100); cent.set(c, (cent.get(c) || 0) + 1); } }); const cs = [...cent.keys()].sort((a, b) => a - b);
        const sn = new Map(); P.forEach(p => { const l = surnameOf(p); if (l) sn.set(l, (sn.get(l) || 0) + 1); }); const top = [...sn.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const rows = [{caption: i18n('Dans ma base, des vies retrouvées…'), value: fmt(P.length, 0), unit: i18n('personnes'), kind: '', series: '', bubble: ''},
            {caption: i18n('Les naissances, siècle par siècle.'), value: '', unit: '', kind: 'bars', series: cs.map(c => cent.get(c)).join(';'), bubble: ''}];
        if (avg) rows.push({caption: i18n('L’âge moyen au décès.'), value: String(avg), unit: i18n('ans'), kind: '', series: '', bubble: ''});
        if (top.length) rows.push({caption: i18n('Les noms les plus portés.'), value: '', unit: '', kind: 'pie', series: top.map(x => x[1]).join(';'), bubble: top.map(x => x[0]).join(', ')});
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Ma famille en bande dessinée')}};
    }

    /* ═════════ ↔ Diagramme de séquence ═════════ */
    function sequence(spec, W, fs) {
        const o = spec.o || {}, actors = rowsOf(spec, 'actors', 30).map(r => str(r.name, 40)).filter(Boolean), M = rowsOf(spec, 'rows', 200).map(r => ({a: str(r.from, 40), b: str(r.to, 40), msg: str(r.message, 120), kind: str(r.kind, 10)})).filter(m => m.a);
        if (!M.length) return empty(W, fs, 'Ajoute des messages : qui envoie, à qui, et quoi (dans l’ordre).');
        M.forEach(m => [m.a, m.b].forEach(x => { if (x && !actors.includes(x)) actors.push(x); }));
        const n = actors.length, cw = (W - fs * .4) / n, ax = i => fs * .2 + cw * (i + .5), f = clamp(Math.min(fs * .78, cw / 7), 7, fs * .8), bh = f * 2.4, top = fs * .3, rh = f * 2.6, cL = color(o.lineColor, '#1f4e79'), cB = color(o.boxColor, '#e8eef6'), num1 = o.numbers !== false;
        const box = (i, y) => { const bw = Math.min(cw - 6, textW(actors[i], f) + f * 1.6); return `<rect x="${r1(ax(i) - bw / 2)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(bh)}" fill="${cB}" stroke="${INK}" stroke-width="1.6"/>` + T(ax(i), y + bh / 2, cut(actors[i], bw - 6, f), {size: f, weight: 800}); };
        const ys = []; let y = top + bh + f * 1.6; M.forEach(m => { ys.push(y); y += m.a === m.b || !m.b ? rh * 1.35 : rh; });
        const bottom = y + f * .4;
        let svg = actors.map((_, i) => `<line x1="${r1(ax(i))}" x2="${r1(ax(i))}" y1="${r1(top + bh)}" y2="${r1(bottom)}" stroke="${INK}" stroke-width="1" stroke-dasharray="5 4"/>`).join('');
        M.forEach((m, k) => { const i = actors.indexOf(m.a), j = m.b ? actors.indexOf(m.b) : i, yy = ys[k], lab = (num1 ? `${k + 1}. ` : '') + m.msg;
            let g = `<g data-p4b-msg="${k}" data-from="${i}" data-to="${j}" data-y="${r1(yy)}">${tip(`${m.a} → ${m.b || m.a} : ${m.msg}`)}`;
            if (m.kind === 'note') { const x0 = Math.min(ax(i), ax(j)) - cw * .4, x1 = Math.max(ax(i), ax(j)) + cw * .4; g += `<rect x="${r1(x0)}" y="${r1(yy - f * .9)}" width="${r1(x1 - x0)}" height="${r1(f * 1.8)}" fill="#fff6c8" stroke="${INK}" stroke-width="1"/>` + T((x0 + x1) / 2, yy, cut(lab, x1 - x0 - 6, f * .85), {size: f * .85}); }
            else if (i === j) { const x0 = ax(i), w0 = Math.min(cw * .45, f * 3); g += `<path d="M${pt(x0, yy - f * .5)}H${r1(x0 + w0)}V${r1(yy + f * .7)}H${r1(x0 + 4)}" fill="none" stroke="${cL}" stroke-width="1.6"/><path d="M${pt(x0, yy + f * .7)}l7 -3.5v7z" fill="${cL}"/>` + T(x0 + w0 + 4, yy - f * .1, cut(lab, W - x0 - w0 - 8, f * .85), {anchor: 'start', size: f * .85}); }
            else { const x0 = ax(i), x1 = ax(j), dir = x1 > x0 ? 1 : -1, reply = m.kind === 'reply';
                g += `<line x1="${r1(x0)}" x2="${r1(x1 - dir * 2)}" y1="${r1(yy)}" y2="${r1(yy)}" stroke="${cL}" stroke-width="1.6"${reply ? ' stroke-dasharray="6 4"' : ''}/>` + (reply ? `<path d="M${pt(x1 - dir * 9, yy - 4.5)}L${pt(x1, yy)}L${pt(x1 - dir * 9, yy + 4.5)}" fill="none" stroke="${cL}" stroke-width="1.6"/>` : `<path d="M${pt(x1, yy)}l${-dir * 9} -4.5v9z" fill="${cL}"/>`)
                    + T((x0 + x1) / 2, yy - f * .65, cut(lab, Math.abs(x1 - x0) + cw * .6, f * .85), {size: f * .85}); }
            svg += g + '</g>'; });
        svg += actors.map((_, i) => `<g data-p4b-actor="${i}">${box(i, top)}${box(i, bottom)}</g>`).join('');
        const sum = i18n('{n} messages entre {a} acteurs, dans l’ordre, de haut en bas.', {n: String(M.length), a: String(n)});
        return {h: bottom + bh + fs * 1.8, svg: svg + sentence(W, bottom + bh + fs * .8, sum, fs), legend: [], desc: sum};
    }
    const sampleSeq = () => ({o: {title: i18n('Retrouver l’acte de mariage de Jean MAZAUD (exemple inventé)')}, actors: [{name: i18n('Moi')}, {name: i18n('Mairie de Murat')}, {name: i18n('Archives départementales')}, {name: i18n('Cousine LACOMBE')}],
        rows: [['Moi', 'Cousine LACOMBE', 'Tu as la date du mariage ?', ''], ['Cousine LACOMBE', 'Moi', 'Vers 1827, à Murat', 'reply'], ['Moi', 'Mairie de Murat', 'Demande de copie de l’acte', ''], ['Mairie de Murat', 'Moi', 'Registre versé aux archives', 'reply'],
            ['Moi', 'Archives départementales', 'Consultation du registre 1827', ''], ['Archives départementales', 'Archives départementales', 'Recherche dans les tables', ''], ['Archives départementales', 'Moi', 'Copie de l’acte, vue 42', 'reply'], ['Moi', 'Moi', 'Je transcris l’acte', 'note']]
            .map(([from, to, message, kind]) => ({from: i18n(from), to: i18n(to), message: i18n(message), kind}))});

    /** ↔ une famille de la base racontée en séquence : root = la personne de départ (ses mariages, ses enfants, son décès) ;
     *  parents = ses parents (leur mariage, la naissance de leurs enfants, leurs décès). Un vivant n'apparaît jamais (ni son nom ni ses dates). */
    async function seqFrom(spec, key) {
        const {D, ok1} = await fam(), root = rootOf(D), alive = p => !p || !ok1.has(p.id);
        const heads = key === 'parents' ? [root.fa, root.mo].map(id => D.byId.get(id)).filter(Boolean) : [root];
        if (!heads.length) throw new Error(i18n('Les parents de la personne de départ ne sont pas dans ta base.'));
        const E = [], hid = new Set(heads.map(h => h.id));
        if (key !== 'parents' && ok(root.by)) E.push({y: root.by, a: root, b: root, m: 'Naissance'});
        D.couples.forEach(([x, y0, yr]) => { if (!hid.has(x) && !hid.has(y0)) return; if (key === 'parents' && !(hid.has(x) && hid.has(y0))) return; E.push({y: yr, a: D.byId.get(hid.has(x) ? x : y0), b: D.byId.get(hid.has(x) ? y0 : x), m: 'Mariage'}); });
        const kids = [...new Set(heads.flatMap(h => D.kids.get(h.id) || []))].map(k => D.byId.get(k)).filter(c => c && !alive(c)).sort((x, y) => (ok(x.by) ? x.by : 9999) - (ok(y.by) ? y.by : 9999)).slice(0, 8);
        kids.forEach(c => E.push({y: c.by, a: heads.find(h => h.id === c.fa) || heads.find(h => h.id === c.mo) || heads[0], b: c, m: 'Naissance'}));
        heads.forEach(h => { if (ok(h.dy)) E.push({y: h.dy, a: h, b: h, m: 'Décès'}); });
        const L = E.filter(e => !alive(e.a) && !alive(e.b)).sort((x, y) => (ok(x.y) ? x.y : 9999) - (ok(y.y) ? y.y : 9999)), actors = [];
        const nm = p => { const n = D.nameOf(p); if (!actors.includes(n)) actors.push(n); return n; };
        const rows = L.slice(0, 40).map(e => { const from = nm(e.a), to = nm(e.b); return {from, to, message: `${i18n(e.m)}${ok(e.y) ? ` (${e.y})` : ''}`, kind: from === to ? 'note' : ''}; });
        if (rows.length < 2) throw new Error(i18n(key === 'parents' ? 'Pas assez de faits connus sur les parents de la personne de départ (mariage, enfants, décès).' : 'Pas assez de faits connus sur la personne de départ (mariage, enfants, décès), ou elle est vivante.'));
        return {...spec, actors: actors.map(name => ({name})), rows, o: {...(spec.o || {}), title: i18n(key === 'parents' ? 'La famille de mes parents, dans l’ordre' : 'Ma famille, dans l’ordre')}};
    }

    /* ═════════ 🗄 Schéma de données ═════════ */
    function clipBox(b, tx, ty) { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = tx - cx, dy = ty - cy; if (!dx && !dy) return [cx, cy]; const s = Math.min(Math.abs((b.w / 2) / (dx || 1e-9)), Math.abs((b.h / 2) / (dy || 1e-9))); return [cx + dx * s, cy + dy * s]; }
    function dataschema(spec, W, fs) {
        const o = spec.o || {}, F0 = rowsOf(spec, 'rows', 600).map(r => ({t: str(r.table, 40), f: str(r.field, 40), ty: str(r.type, 24), key: str(r.key, 4).toUpperCase()})).filter(x => x.t), Rl = rowsOf(spec, 'rels', 200).map(r => ({a: str(r.from, 40), b: str(r.to, 40), card: str(r.card, 8), lab: str(r.label, 40)})).filter(r => r.a && r.b);
        const tabs = []; F0.forEach(x => { if (!tabs.includes(x.t)) tabs.push(x.t); }); Rl.forEach(r => [r.a, r.b].forEach(t => { if (!tabs.includes(t)) tabs.push(t); }));
        if (!tabs.length) return empty(W, fs, 'Ajoute des tables et leurs champs : le nom de la table, le champ, son type et sa clé (PK, FK).');
        const cols = W < 520 ? 1 : W < 900 ? 2 : 3, gp = fs * 1.6, bw = (W - gp * (cols + 1)) / cols, f = clamp(fs * .78, 8, 13), rh = f * 1.5, hh = f * 2, cH = color(o.headColor, '#1f4e79'), cK = color(o.keyColor, '#b8860b'), cR = color(o.relColor, '#c0392b');
        const B = new Map(); let y = gp * .6, rowMax = 0;
        tabs.forEach((t, i) => { const c = i % cols; if (c === 0 && i) { y += rowMax + gp; rowMax = 0; } const fl = F0.filter(x => x.t === t && x.f), h = hh + Math.max(1, fl.length) * rh + 4; B.set(t, {x: gp + c * (bw + gp), y, w: bw, h, fl}); rowMax = Math.max(rowMax, h); });
        let svg = '';
        Rl.forEach((r, k) => { const a = B.get(r.a), b = B.get(r.b); if (a === b) return; const [x1, y1] = clipBox(a, b.x + b.w / 2, b.y + b.h / 2), [x2, y2] = clipBox(b, a.x + a.w / 2, a.y + a.h / 2), [c1, c2] = (r.card || '1-n').split(/[-:/]/).map(s => s.trim());
            const ang = Math.atan2(y2 - y1, x2 - x1), off = (x, y, d, s) => [x + Math.cos(ang) * d * s - Math.sin(ang) * f * .7, y + Math.sin(ang) * d * s + Math.cos(ang) * f * .7];
            const [lx1, ly1] = off(x1, y1, f, 1), [lx2, ly2] = off(x2, y2, f, -1);
            svg += `<g data-p4b-rel="${k}">${tip(`${r.a} → ${r.b}${r.lab ? ' : ' + r.lab : ''} (${r.card || '1-n'})`)}<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${cR}" stroke-width="1.6"/>` + (c1 ? T(lx1, ly1, c1, {size: f * .85, weight: 800, fill: cR}) : '') + (c2 ? T(lx2, ly2, c2, {size: f * .85, weight: 800, fill: cR}) : '')
                + (r.lab ? T((x1 + x2) / 2, (y1 + y2) / 2 - f * .6, cut(r.lab, 140, f * .8), {size: f * .8, italic: true, fill: cR, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3"'}) : '') + '</g>'; });
        tabs.forEach(t => { const b = B.get(t); let g = `<g data-p4b-table="${esc(t)}" data-fields="${b.fl.length}"><rect x="${r1(b.x + 4)}" y="${r1(b.y + 4)}" width="${r1(b.w)}" height="${r1(b.h)}" fill="${INK}" fill-opacity=".18"/><rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>`
            + `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(hh)}" fill="${cH}" stroke="${INK}" stroke-width="1.6"/>` + T(b.x + b.w / 2, b.y + hh / 2, cut(t, b.w - 8, f * 1.05), {size: f * 1.05, weight: 800, fill: '#ffffff'});
            b.fl.forEach((x, k) => { const yy = b.y + hh + rh * (k + .5) + 2; if (k) g += `<line x1="${r1(b.x)}" x2="${r1(b.x + b.w)}" y1="${r1(yy - rh / 2)}" y2="${r1(yy - rh / 2)}" stroke="${LINE}" stroke-width=".6"/>`;
                g += (x.key ? T(b.x + 5, yy, x.key, {anchor: 'start', size: f * .75, weight: 800, fill: cK}) : '') + T(b.x + f * 2.2, yy, cut(x.f, b.w * .55, f), {anchor: 'start', size: f, weight: x.key === 'PK' ? 800 : 400, extra: x.key === 'PK' ? ' text-decoration="underline"' : ''}) + T(b.x + b.w - 5, yy, cut(x.ty, b.w * .3, f * .85), {anchor: 'end', size: f * .85, fill: MUTED}); });
            svg += g + '</g>'; });
        const H = y + rowMax + gp * .6, sum = i18n('{t} tables, {f} champs, {r} relations.', {t: String(tabs.length), f: String(F0.filter(x => x.f).length), r: String(Rl.length)});
        return {h: H + fs * 1.6, svg: svg + sentence(W, H + fs * .5, sum, fs), legend: [{label: i18n('Clé (PK : la clé de la table ; FK : renvoie à une autre table)'), color: cK}, {label: i18n('Relations'), color: cR}], desc: sum};
    }
    const sampleSchema = () => ({o: {title: i18n('Le modèle d’une généalogie (exemple inventé)')}, rows: [
        ['personne', 'numero', 'nombre', 'PK'], ['personne', 'prenom', 'texte', ''], ['personne', 'nom', 'texte', ''], ['personne', 'famille_parents', 'nombre', 'FK'],
        ['famille', 'numero', 'nombre', 'PK'], ['famille', 'conjoint_1', 'nombre', 'FK'], ['famille', 'conjoint_2', 'nombre', 'FK'],
        ['evenement', 'numero', 'nombre', 'PK'], ['evenement', 'sorte', 'texte', ''], ['evenement', 'annee', 'nombre', ''], ['evenement', 'personne', 'nombre', 'FK'], ['evenement', 'lieu', 'nombre', 'FK'],
        ['lieu', 'numero', 'nombre', 'PK'], ['lieu', 'nom', 'texte', ''], ['lieu', 'latitude', 'nombre', ''], ['source', 'numero', 'nombre', 'PK'], ['source', 'titre', 'texte', ''], ['source', 'cote', 'texte', '']]
        .map(([table, field, type, key]) => ({table, field: i18n(field), type: i18n(type), key})),
        rels: [['famille', 'personne', '1-n', 'enfants'], ['personne', 'evenement', '1-n', 'vit'], ['lieu', 'evenement', '1-n', 'se passe à'], ['source', 'evenement', 'n-n', 'prouve']].map(([from, to, card, label]) => ({from, to, card, label: i18n(label)}))});

    /* ═════════ ✳ Moyeu et rayons ═════════ */
    function hubspoke(spec, W, fs) {
        const o = spec.o || {}, N = new Map(); rowsOf(spec, 'rows', 600).forEach(r => { const n = str(r.name, 60); if (n && !N.has(n)) N.set(n, {name: n, parent: str(r.parent, 60), v: num(r.value), kids: []}); });
        if (!N.size) return empty(W, fs, 'Ajoute le moyeu et ses rayons : un nom et son parent (vide pour le moyeu), et une valeur si tu veux.');
        const roots = [...N.values()].filter(x => !x.parent || !N.has(x.parent) || x.parent === x.name);
        [...N.values()].forEach(x => { if (!roots.includes(x)) N.get(x.parent).kids.push(x); });
        const root = roots.length === 1 ? roots[0] : {name: str(o.center, 60) || i18n('Le moyeu'), kids: roots, v: NaN}, maxD = clamp(Math.round(num(o.depth)) || 4, 1, 6);
        const wt = (x, d = 0, seen = new Set()) => { if (seen.has(x)) return 1; seen.add(x); x.d = d; x.w = x.kids.length && d < maxD ? x.kids.reduce((s, k) => s + wt(k, d + 1, seen), 0) : (ok(x.v) && x.v > 0 ? x.v : 1); return x.w; }; wt(root);
        const H = Math.min(W, 760), cx = W / 2, cy = H / 2, Rr = H / 2 - fs * 3.2, rd = d => Rr * Math.pow(d / maxD, .85), out = [];
        const place = (x, a0, a1, br) => { x.a = (a0 + a1) / 2; x.br = br; out.push(x); if (x.d >= maxD) return; let a = a0; x.kids.forEach((k, i) => { const b = a + (a1 - a0) * k.w / x.w; place(k, a, b, x.d === 0 ? i : br); a = b; }); };
        place(root, 0, 360, 0);
        const P = x => [cx + rd(x.d) * Math.sin(x.a * RAD), cy - rd(x.d) * Math.cos(x.a * RAD)], colOf = x => mix(pick(spec, x.br), '#ffffff', Math.max(0, x.d - 1) * .18), cS = color(o.hubColor, '#1d1d1f');
        let svg = '';
        if (o.rings !== false) for (let d = 1; d <= maxD; d++) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rd(d))}" fill="none" stroke="${LINE}" stroke-width=".6" stroke-dasharray="2 3"/>`;
        out.forEach(x => { if (!x.d) return; const par = out.find(p => p.kids.includes(x)) || root, [x1, y1] = P(par), [x2, y2] = P(x); svg += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${colOf(x)}" stroke-width="${r1(1 + 6 * Math.sqrt(x.w / root.w))}" stroke-linecap="square"/>`; });
        out.forEach((x, i) => { if (!x.d) return; const [px, py] = P(x), r = 3 + 7 * Math.sqrt(x.w / root.w), leaf = !x.kids.length || x.d >= maxD, side = Math.sin(x.a * RAD) >= 0, f = clamp(fs * (leaf ? .62 : .7), 7, 13);
            svg += `<g data-p4b-node="${i}" data-depth="${x.d}" data-w="${r2(x.w)}">${tip(`${x.name}${ok(x.v) ? ' : ' + fmtV(x.v) : ''}`)}<rect x="${r1(px - r)}" y="${r1(py - r)}" width="${r1(2 * r)}" height="${r1(2 * r)}" fill="${colOf(x)}" stroke="${INK}" stroke-width="1"/>`
                + (o.labels !== false ? (leaf ? T(px + (side ? r + 3 : -r - 3), py, cut(x.name, W / 2 - Math.abs(px - cx) - r - 6, f), {anchor: side ? 'start' : 'end', size: f, weight: 600}) : T(px, py - r - f * .6, cut(x.name, 110, f), {size: f, weight: 800, extra: ' paint-order="stroke" stroke="#ffffff" stroke-width="3"'})) : '') + '</g>'; });
        const hr = clamp(fs * 2.4, 18, 46); svg += `<g data-p4b-node="hub" data-depth="0"><rect x="${r1(cx - hr)}" y="${r1(cy - hr * .7)}" width="${r1(hr * 2)}" height="${r1(hr * 1.4)}" fill="${cS}" stroke="${INK}"/>` + lines(cx, cy, wrap(root.name, hr * 1.9, fs * .62, 2), fs * .62, {weight: 800, fill: '#ffffff'}) + '</g>';
        const sum = i18n('{n} rayons autour de « {c} », sur {d} niveaux : chaque branche est d’autant plus épaisse qu’elle porte de feuilles.', {n: String(out.length - 1), c: root.name, d: String(Math.max(...out.map(x => x.d)))});
        return {h: H + fs * 1.6, svg: svg + sentence(W, H + fs * .4, sum, fs), legend: root.kids.slice(0, 12).map((k, i) => ({label: k.name, color: pick(spec, i)})), desc: sum};
    }
    const sampleHub = () => ({o: {title: i18n('La famille MAZAUD et ses branches (exemple inventé)')}, rows: [
        ['La famille MAZAUD', ''], ['Pierre MAZAUD', 'La famille MAZAUD'], ['Marie MAZAUD', 'La famille MAZAUD'], ['Louis MAZAUD', 'La famille MAZAUD'],
        ['Jean MAZAUD', 'Pierre MAZAUD'], ['Anne MAZAUD', 'Pierre MAZAUD'], ['Paul LACOMBE', 'Marie MAZAUD'], ['Rose LACOMBE', 'Marie MAZAUD'], ['Jeanne LACOMBE', 'Marie MAZAUD'],
        ['Henri MAZAUD', 'Louis MAZAUD'], ['Léon DURAND', 'Jean MAZAUD'], ['Lucie DURAND', 'Jean MAZAUD'], ['Émile VALOMBRE', 'Rose LACOMBE'], ['Berthe VALOMBRE', 'Rose LACOMBE'], ['Marcel MAZAUD', 'Henri MAZAUD']]
        .map(([name, parent]) => ({name, parent, value: ''}))});
    async function hubFrom(spec, key) {
        const {D, ok1} = await fam(), root = rootOf(D), rows = [];
        if (key === 'desc') { const seen = new Set([root.id]); rows.push({name: D.nameOf(root), parent: '', value: ''}); const walk = (p, g) => { if (g >= 3) return; (D.kids.get(p.id) || []).forEach(k => { const c = D.byId.get(k); if (!c || !ok1.has(k) || seen.has(k)) return; seen.add(k); rows.push({name: D.nameOf(c) + (rows.some(r => r.name === D.nameOf(c)) ? ` (${c.by || ''})` : ''), parent: rows.find(r => r._id === p.id)?.name || D.nameOf(p), value: '', _id: k}); walk(c, g + 1); }); }; walk(root, 0); }
        else { const S = sosaOf(D, root, 4), nm = new Map(); [...S.entries()].sort((a, b) => a[0] - b[0]).forEach(([s, p]) => { let n = D.nameOf(p); if ([...nm.values()].includes(n)) n += ` (${s})`; nm.set(s, n); rows.push({name: n, parent: s > 1 ? nm.get(s >> 1) || '' : '', value: ''}); }); }
        if (rows.length < 2) throw new Error(i18n(key === 'desc' ? 'Aucun descendant (décédé) de la personne de départ dans ta base.' : 'Aucun ancêtre de la personne de départ dans ta base.'));
        return {...spec, rows: rows.map(({_id, ...r}) => r), o: {...(spec.o || {}), title: i18n(key === 'desc' ? 'Ma descendance, en moyeu et rayons' : 'Mes ancêtres, en moyeu et rayons')}};
    }

    /** 🗄 le vrai modèle de LCNDA (data/schema.sql), en deux parts : core = les personnes, les familles, les événements, les lieux ;
     *  docs = les sources, les citations, les médias et les notes. Les noms des tables et des champs sont ceux de la base. */
    function schemaFrom(spec, key) {
        const N = i18n('nombre'), X = i18n('texte'), F = i18n('nombre à virgule');
        const T0 = key === 'docs' ? {
            sources: [['id', N, 'PK'], ['title', X, ''], ['author', X, ''], ['agency', X, ''], ['url', X, '']],
            source_links: [['id', N, 'PK'], ['source_record_id', N, 'FK'], ['entity_type', X, ''], ['entity_id', N, ''], ['page', X, ''], ['quality', X, '']],
            media: [['id', N, 'PK'], ['title', X, ''], ['media_type', X, ''], ['filename', X, ''], ['date_text', X, '']],
            media_links: [['id', N, 'PK'], ['media_id', N, 'FK'], ['entity_type', X, ''], ['entity_id', N, '']],
            notes: [['id', N, 'PK'], ['entity_type', X, ''], ['entity_id', N, ''], ['title', X, ''], ['body', X, '']]} : {
            persons: [['id', N, 'PK'], ['first_name', X, ''], ['last_name', X, ''], ['gender', X, ''], ['living_status', X, '']],
            families: [['id', N, 'PK'], ['partner1_id', N, 'FK'], ['partner2_id', N, 'FK']],
            family_children: [['id', N, 'PK'], ['family_id', N, 'FK'], ['child_id', N, 'FK'], ['relation_to_partner1', X, '']],
            events: [['id', N, 'PK'], ['person_id', N, 'FK'], ['family_id', N, 'FK'], ['event_type_id', N, 'FK'], ['date_text', X, ''], ['place_id', N, 'FK']],
            event_types: [['id', N, 'PK'], ['scope', X, ''], ['label', X, ''], ['gedcom_tag', X, '']],
            places: [['id', N, 'PK'], ['name', X, ''], ['county', X, ''], ['country', X, ''], ['latitude', F, ''], ['longitude', F, '']]};
        const R0 = key === 'docs' ? [['sources', 'source_links', '1-n', 'citée par'], ['media', 'media_links', '1-n', 'reliée à']]
            : [['persons', 'families', '1-n', 'conjoint'], ['families', 'family_children', '1-n', 'enfants'], ['persons', 'family_children', '1-n', 'enfant'], ['persons', 'events', '1-n', 'vit'], ['families', 'events', '1-n', 'vit'], ['event_types', 'events', '1-n', 'sorte'], ['places', 'events', '1-n', 'lieu']];
        return {...spec, rows: Object.entries(T0).flatMap(([table, f]) => f.map(([field, type, k]) => ({table, field, type, key: k}))), rels: R0.map(([from, to, card, label]) => ({from, to, card, label: i18n(label)})),
            o: {...(spec.o || {}), title: i18n(key === 'docs' ? 'La base de l’app : sources, médias et notes' : 'La base de l’app : personnes, familles, événements, lieux')}};
    }

    /* ═════════ ⚠ Matrice de risques ═════════ */
    const zoneOf = (p, g) => { const s = p * g; return s >= 15 ? 3 : s >= 8 ? 2 : s >= 4 ? 1 : 0; };
    function riskmatrix(spec, W, fs) {
        const o = spec.o || {}, I = rowsOf(spec, 'rows', 200).map((r, i) => ({i, name: str(r.name, 80), p: Math.round(num(r.prob)), g: Math.round(num(r.grav)), cat: str(r.category, 30)})).filter(x => x.name && x.p >= 1 && x.p <= 5 && x.g >= 1 && x.g <= 5);
        if (!I.length) return empty(W, fs, 'Ajoute des risques : un nom, la probabilité (1 à 5) et la gravité (1 à 5).');
        const Zc = [color(o.c0, '#7cc47f'), color(o.c1, '#f3d64e'), color(o.c2, '#f39a4a'), color(o.c3, '#d9463b')], PL = str(o.probNames, 200).split(/[,;]/).map(s => s.trim()), GL = str(o.gravNames, 200).split(/[,;]/).map(s => s.trim());
        const pN = k => PL[k - 1] || i18n(['Rare', 'Peu probable', 'Possible', 'Probable', 'Presque sûr'][k - 1]), gN = k => GL[k - 1] || i18n(['Minime', 'Faible', SENS('Moyenne', 'medium'), 'Grave', 'Très grave'][k - 1]);
        const f = clamp(fs * .7, 7, 12), L = fs * 1.6 + Math.min(W * .22, Math.max(...[1, 2, 3, 4, 5].map(k => textW(gN(k), f)))) + 6, s = Math.min((W - L - fs * .6) / 5, fs * 6), top = fs * .6, X = p => L + (p - 1) * s, Y = g => top + (5 - g) * s;
        let svg = '';
        for (let p = 1; p <= 5; p++) for (let g = 1; g <= 5; g++) svg += `<rect data-p4b-cell="${p},${g}" x="${r1(X(p))}" y="${r1(Y(g))}" width="${r1(s)}" height="${r1(s)}" fill="${Zc[zoneOf(p, g)]}" stroke="${INK}" stroke-width="1.2"/>`;
        svg += `<rect x="${r1(L)}" y="${r1(top)}" width="${r1(5 * s)}" height="${r1(5 * s)}" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
        for (let k = 1; k <= 5; k++) svg += T(X(k) + s / 2, top + 5 * s + f * .9, cut(pN(k), s - 2, f * .9), {size: f * .9}) + T(L - 5, Y(k) + s / 2, cut(gN(k), L - fs * 1.6, f * .9), {anchor: 'end', size: f * .9});
        svg += T(L + 2.5 * s, top + 5 * s + f * 2.3, str(o.xLabel, 40) || i18n('Probabilité →'), {size: f, weight: 800}) + T(fs * .7, top + 2.5 * s, str(o.yLabel, 40) || i18n('Gravité →'), {size: f, weight: 800, rotate: -90});
        const cells = new Map(); I.forEach(x => { const k = x.p + ',' + x.g; cells.set(k, [...(cells.get(k) || []), x]); });
        cells.forEach(list => list.forEach((x, k) => { const per = 3, cr = s / (per * 2 + 1.2), col = k % per, row = Math.floor(k / per); if (row >= per) return; const px = X(x.p) + s * .2 + (col + .5) * (s * .6 / per) * 1.0 + col * 0, py = Y(x.g) + s * .2 + (row + .5) * (s * .6 / per);
            svg += `<g data-p4b-risk="${x.i}" data-p="${x.p}" data-g="${x.g}" data-zone="${zoneOf(x.p, x.g)}">${tip(`${I.indexOf(x) + 1}. ${x.name} — ${pN(x.p)}, ${gN(x.g)}`)}<circle cx="${r1(px)}" cy="${r1(py)}" r="${r1(Math.max(6, cr))}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>` + T(px, py, String(I.indexOf(x) + 1), {size: Math.max(6, cr) * 1.05, weight: 800}) + '</g>'; }));
        const y0 = top + 5 * s + f * 3.6, cl = W >= 620 ? 2 : 1, cw = (W - fs) / cl, lh = f * 1.4;
        I.forEach((x, k) => { const c = k % cl, r = Math.floor(k / cl); svg += `<rect x="${r1(fs * .5 + c * cw)}" y="${r1(y0 + r * lh - f * .45)}" width="${r1(f * .9)}" height="${r1(f * .9)}" fill="${Zc[zoneOf(x.p, x.g)]}" stroke="${INK}" stroke-width=".8"/>` + T(fs * .5 + c * cw + f * 1.3, y0 + r * lh, cut(`${k + 1}. ${x.name} (${x.p} × ${x.g})`, cw - f * 2, f), {anchor: 'start', size: f}); });
        const hh = y0 + Math.ceil(I.length / cl) * lh, crit = I.filter(x => zoneOf(x.p, x.g) === 3).length, sum = i18n('{n} risques, dont {c} critiques (probabilité × gravité ≥ 15).', {n: String(I.length), c: String(crit)});
        return {h: hh + fs * 1.6, svg: svg + sentence(W, hh + fs * .4, sum, fs), legend: [['Faible', 0], ['Modéré', 1], ['Élevé', 2], ['Critique', 3]].map(([l, z]) => ({label: i18n(l), color: Zc[z]})), desc: sum};
    }
    /** ⚠ les alertes du Contrôle de la base, sorte par sorte : la probabilité suit leur nombre, la gravité leur couleur (rouge : impossible, orange : à vérifier, jaune : curieux) */
    async function riskFrom(spec) {
        const st = await A().api('controle'), al = Array.isArray(st?.alerts) ? st.alerts : [];
        if (!al.length) throw new Error(i18n('Le Contrôle ne trouve aucune alerte dans ta base : rien à placer.'));
        const SO = {dates: 'Dates', ages: 'Âges', parents: 'Parents', doublons: 'Doublons', lieux: 'Lieux', socface: 'Recensement SocFace'}, LV = {red: [5, 'impossible'], orange: [3, 'à vérifier'], yellow: [2, 'curieux']};
        const g = new Map(); al.forEach(x => { const lv = LV[x.level] ? x.level : 'yellow', k = `${x.sort || ''}|${lv}`; g.set(k, (g.get(k) || 0) + 1); });
        const probOf = n => (n >= 50 ? 5 : n >= 20 ? 4 : n >= 8 ? 3 : n >= 3 ? 2 : 1);
        const rows = [...g.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, n]) => { const [so, lv] = k.split('|'), cat = i18n(SO[so] || 'Autre');
            return {name: i18n('{s} : {l} ({n})', {s: cat, l: i18n(LV[lv][1]), n: String(n)}), prob: String(probOf(n)), grav: String(LV[lv][0]), category: cat}; });
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les alertes du Contrôle de ma base'), probNames: i18n('1 ou 2, 3 à 7, 8 à 19, 20 à 49, 50 et plus'), xLabel: i18n('Combien'), yLabel: i18n('Gravité')}};
    }
    const sampleRisk = () => ({o: {title: i18n('Ce qui peut bloquer la recherche des MAZAUD (exemple inventé)')}, rows: [
        ['Registre détruit ou perdu', 2, 5], ['Deux Jean MAZAUD homonymes', 4, 4], ['Nom mal orthographié dans les tables', 4, 2], ['Acte en latin difficile à lire', 3, 2], ['Archives fermées pour travaux', 2, 2],
        ['Mariage dans une autre paroisse', 3, 3], ['Date de naissance fausse sur l’acte de décès', 3, 4], ['Branche partie à l’étranger', 2, 4], ['Page manquante dans le registre', 1, 3], ['Confusion entre deux villages', 4, 3]]
        .map(([name, prob, grav]) => ({name: i18n(name), prob: String(prob), grav: String(grav), category: ''}))});

    /* ═════════ 🧶 Tapis de famille ═════════ */
    const MOTIFS = ['diamond', 'chevron', 'dots'];
    const motifOf = sex => (/^(m|h|homme|male|masculin)/i.test(sex) ? 'diamond' : /^(f|femme|female|féminin)/i.test(sex) ? 'chevron' : 'dots');
    function familycarpet(spec, W, fs) {
        const o = spec.o || {}, P = rowsOf(spec, 'rows', 240).map((r, i) => ({i, name: str(r.name, 80), br: str(r.branch, 40), tr: str(r.trade, 40), by: yr(r.born), sex: str(r.sex, 10), kids: clamp(Math.round(num(r.kids)) || 0, 0, 20)})).filter(p => p.name);
        if (!P.length) return empty(W, fs, 'Ajoute des personnes : une ligne chacune (nom, branche, métier, année de naissance, sexe, enfants).');
        const by = ['trade', 'century'].includes(o.colorBy) ? o.colorBy : 'branch', keyOf = p => (by === 'trade' ? p.tr || i18n('Sans métier') : by === 'century' ? (ok(p.by) ? i18n('{s}e siècle', {s: String(Math.floor(p.by / 100) + 1)}) : i18n('Sans date')) : p.br || i18n('Sans branche')), cats = [];
        P.forEach(p => { const k = keyOf(p); if (!cats.includes(k)) cats.push(k); });
        const m = fs * .5, fr = fs * .9, rh = clamp(W / 34, 9, 20), cw = W - 2 * m, top = m + fr, cBd = color(o.borderColor, '#5a2e1a'), cWarp = color(o.fringeColor, '#d8c9a8');
        let svg = '';
        for (let x = m + 3; x < m + cw; x += 6) svg += `<line x1="${r1(x)}" x2="${r1(x)}" y1="${r1(m)}" y2="${r1(top)}" stroke="${cWarp}" stroke-width="1.4"/><line x1="${r1(x)}" x2="${r1(x)}" y1="${r1(top + P.length * rh)}" y2="${r1(top + P.length * rh + fr)}" stroke="${cWarp}" stroke-width="1.4"/>`;
        const sel = rh * .9;
        P.forEach((p, k) => { const y = top + k * rh, col = pick(spec, cats.indexOf(keyOf(p))), mo = motifOf(p.sex), reps = 4 + Math.min(p.kids, 12) * 2, mw = (cw - 2 * sel) / reps, lt = mix(col, '#ffffff', .62), dk = mix(col, '#000000', .35), ph = (hashN(p.name) % 2) * .5, cy = y + rh / 2;
            let g = `<g data-p4b-row="${k}" data-motif="${mo}" data-reps="${reps}" data-color="${col}">${tip(`${p.name}${p.br ? ' — ' + p.br : ''}${p.tr ? ', ' + p.tr : ''}${ok(p.by) ? ', ' + yw(p.by) : ''}`)}<rect x="${r1(m)}" y="${r1(y)}" width="${r1(cw)}" height="${r1(rh)}" fill="${col}"/>`;
            const cent = ok(p.by) ? Math.floor(p.by / 100) % 3 : 0; [m, m + cw - sel].forEach(x => { g += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(sel)}" height="${r1(rh)}" fill="${dk}"/>` + (cent === 1 ? `<rect x="${r1(x + sel * .35)}" y="${r1(y)}" width="${r1(sel * .3)}" height="${r1(rh)}" fill="${lt}"/>` : cent === 2 ? `<circle cx="${r1(x + sel / 2)}" cy="${r1(cy)}" r="${r1(sel * .2)}" fill="${lt}"/>` : ''); });
            let d = ''; for (let j = 0; j < reps; j++) { const x0 = m + sel + (j + ph) * mw, xm = x0 + mw / 2; if (x0 + mw > m + cw - sel + .1) break;
                if (mo === 'diamond') d += `M${pt(x0 + mw * .1, cy)}L${pt(xm, y + rh * .12)}L${pt(x0 + mw * .9, cy)}L${pt(xm, y + rh * .88)}Z`;
                else if (mo === 'chevron') d += `M${pt(x0, y + rh * .75)}L${pt(xm, y + rh * .25)}L${pt(x0 + mw, y + rh * .75)}L${pt(x0 + mw, y + rh * .92)}L${pt(xm, y + rh * .42)}L${pt(x0, y + rh * .92)}Z`;
                else d += `M${pt(xm - rh * .16, cy)}a${r1(rh * .16)} ${r1(rh * .16)} 0 1 0 ${r1(rh * .32)} 0a${r1(rh * .16)} ${r1(rh * .16)} 0 1 0 ${r1(-rh * .32)} 0Z`; }
            g += `<path d="${d}" fill="${lt}"/><line x1="${r1(m)}" x2="${r1(m + cw)}" y1="${r1(y + rh)}" y2="${r1(y + rh)}" stroke="${dk}" stroke-width=".5"/>`;
            svg += g + '</g>'; });
        const hh = top + P.length * rh;
        svg += `<rect x="${r1(m)}" y="${r1(top)}" width="${r1(cw)}" height="${r1(P.length * rh)}" fill="none" stroke="${cBd}" stroke-width="3"/><rect x="${r1(m + 4)}" y="${r1(top + 4)}" width="${r1(cw - 8)}" height="${r1(Math.max(0, P.length * rh - 8))}" fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width="1" stroke-dasharray="3 3"/>`;
        const sum = i18n('{n} personnes, une rangée chacune : la couleur dit la {c}, le motif le sexe (losanges, chevrons, points), sa densité le nombre d’enfants, les lisières le siècle.', {n: String(P.length), c: i18n(by === 'trade' ? 'métier' : by === 'century' ? 'siècle' : 'branche')});
        return {h: hh + fr + fs * 2, svg: svg + sentence(W, hh + fr + fs * .8, sum, fs), legend: cats.slice(0, 16).map((c, i) => ({label: c, color: pick(spec, i)})), desc: sum};
    }
    const sampleCarpet = () => { const S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], F = ['Jean', 'Marie', 'Pierre', 'Anne', 'Louis', 'Jeanne', 'Antoine', 'Rose'], Tr = ['Laboureur', 'Meunier', 'Tisserand', 'Forgeron', 'Couturière', 'Berger'], rows = [];
        for (let i = 0; i < 24; i++) rows.push({name: `${F[(i * 3) % 8]} ${S[i % 4]}`, branch: S[i % 4], trade: i18n(Tr[(i * 5) % 6]), born: String(1690 + i * 9), sex: (i * 3) % 8 % 2 ? 'f' : 'm', kids: String((i * 7) % 9)});
        return {o: {title: i18n('Le tapis de la famille, une rangée par personne (exemple inventé)')}, rows}; };
    async function carpetFrom(spec) {
        const {D, P} = await fam(); const L = P.filter(p => ok(p.by)).sort((a, b) => a.by - b.by).slice(0, 200); if (!L.length) throw nothing();
        return {...spec, rows: L.map(p => ({name: D.nameOf(p), branch: surnameOf(p), trade: str(p.occ, 40), born: String(p.by), sex: p.g || '', kids: String((D.kids.get(p.id) || []).length)})), o: {...(spec.o || {}), title: i18n('Le tapis de ma famille')}};
    }

    /* ═════════ 🎵 Mélodie des données ═════════ */
    const SCALES = {major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9], blues: [0, 3, 5, 6, 7, 10], chrom: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]};
    const ROOTS = {c: 0, d: 2, e: 4, f: 5, g: 7, a: 9};
    /** les notes (MIDI) d'une série : la plus petite valeur → la note la plus grave de la gamme ; jamais plus grave quand la valeur monte */
    function notesOf(vals, {scale = 'major', oct = 2, root = 60} = {}) {
        const st = SCALES[scale] || SCALES.major, pool = []; for (let k = 0; k < oct; k++) st.forEach(s => pool.push(root + k * 12 + s)); pool.push(root + oct * 12);
        const lo = Math.min(...vals), hi = Math.max(...vals); return vals.map(v => pool[hi > lo ? Math.round((v - lo) / (hi - lo) * (pool.length - 1)) : Math.floor((pool.length - 1) / 2)]);
    }
    const LET = [[0, ''], [0, '♯'], [1, ''], [1, '♯'], [2, ''], [3, ''], [3, '♯'], [4, ''], [4, '♯'], [5, ''], [5, '♯'], [6, '']];
    const stepOf = mi => { const pc = ((mi % 12) + 12) % 12, oc = Math.floor(mi / 12) - 1; return [oc * 7 + LET[pc][0], LET[pc][1]]; };
    function melody(spec, W, fs) {
        const o = spec.o || {}, S = rowsOf(spec, 'rows', 400).map(r => ({label: str(r.label, 40), v: num(r.value)})).filter(x => ok(x.v));
        if (S.length < 2) return empty(W, fs, 'Ajoute au moins deux valeurs dans l’ordre : chacune devient une note.');
        const scale = SCALES[o.scale] ? o.scale : 'major', oct = clamp(Math.round(num(o.octaves)) || 2, 1, 3), root = 60 + (ROOTS[o.key] ?? 0) - (oct === 3 ? 12 : 0), N = notesOf(S.map(x => x.v), {scale, oct, root});
        const lg = clamp(fs * .62, 6, 10), sp = clamp(fs * 2.1, 20, 40), L = lg * 5, per = Math.max(2, Math.floor((W - L - fs) / sp)), sysH = lg * 4 + lg * 9 + fs * 1.3, cN = color(o.noteColor, '#1d1d1f'), cA = color(o.accent, '#c0392b');
        let svg = '';
        const systems = Math.ceil(S.length / per);
        for (let s = 0; s < systems; s++) { const yT = fs * .4 + s * sysH + lg * 4.5, yB = yT + lg * 4, x0 = fs * .3, x1 = W - fs * .3;
            for (let k = 0; k < 5; k++) svg += `<line x1="${r1(x0)}" x2="${r1(x1)}" y1="${r1(yT + k * lg)}" y2="${r1(yT + k * lg)}" stroke="${INK}" stroke-width=".9"/>`;
            svg += `<line x1="${r1(x0)}" x2="${r1(x0)}" y1="${r1(yT)}" y2="${r1(yB)}" stroke="${INK}" stroke-width="1.2"/><line x1="${r1(x1)}" x2="${r1(x1)}" y1="${r1(yT)}" y2="${r1(yB)}" stroke="${INK}" stroke-width="${s === systems - 1 ? 2.4 : 1.2}"/>`;
            const cx = x0 + lg * 1.6, ym = yT + 3 * lg; svg += `<path data-p4b-clef="1" d="M${pt(cx + 2, yB + lg * 1.6)}L${pt(cx + 2, yT - lg * 1.4)}C${pt(cx + 9, yT - lg * .4)} ${pt(cx - 6, yT + lg)} ${pt(cx - 4, ym)}C${pt(cx - 2, yB + lg * .4)} ${pt(cx + 9, yB)} ${pt(cx + 7, ym - lg * .2)}C${pt(cx + 5, ym - lg)} ${pt(cx - 1, ym - lg * .4)} ${pt(cx + 2, ym + lg * .3)}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
            S.slice(s * per, (s + 1) * per).forEach((x, j) => { const i = s * per + j, mi = N[i], [st, acc] = stepOf(mi), pos = st - 30, y = yB - pos * lg / 2, nx = L + j * sp + sp / 2;
                let g = `<g data-p4b-note="${i}" data-midi="${mi}">${tip(`${x.label || i + 1} : ${fmtV(x.v)}`)}`;
                for (let q = -2; q >= pos; q -= 2) g += `<line x1="${r1(nx - lg)}" x2="${r1(nx + lg)}" y1="${r1(yB - q * lg / 2)}" y2="${r1(yB - q * lg / 2)}" stroke="${INK}" stroke-width=".9"/>`;
                for (let q = 10; q <= pos; q += 2) g += `<line x1="${r1(nx - lg)}" x2="${r1(nx + lg)}" y1="${r1(yB - q * lg / 2)}" y2="${r1(yB - q * lg / 2)}" stroke="${INK}" stroke-width=".9"/>`;
                if (acc) g += T(nx - lg * 1.5, y, acc, {size: lg * 1.6, weight: 700});
                const up = pos < 4; g += `<ellipse cx="${r1(nx)}" cy="${r1(y)}" rx="${r1(lg * .66)}" ry="${r1(lg * .48)}" transform="rotate(-20 ${r1(nx)} ${r1(y)})" fill="${cN}"/><line x1="${r1(nx + (up ? lg * .6 : -lg * .6))}" x2="${r1(nx + (up ? lg * .6 : -lg * .6))}" y1="${r1(y)}" y2="${r1(y + (up ? -1 : 1) * lg * 3.3)}" stroke="${cN}" stroke-width="1.2"/>`;
                g += T(nx, yB + lg * 5.6, cut(x.label, sp * 1.05, fs * .55), {size: fs * .55, fill: MUTED});
                svg += g + '</g>'; if ((j + 1) % 4 === 0 && j < per - 1 && i < S.length - 1) svg += `<line x1="${r1(nx + sp / 2)}" x2="${r1(nx + sp / 2)}" y1="${r1(yT)}" y2="${r1(yB)}" stroke="${INK}" stroke-width=".8"/>`; }); }
        const hh = fs * .4 + systems * sysH, SN = {major: 'majeure', minor: 'mineure', penta: 'pentatonique', blues: 'blues', chrom: 'chromatique'};
        const sum = i18n('{n} valeurs, {n} notes en gamme {g} : plus la valeur est grande, plus la note est aiguë. ▶ Jouer pour l’entendre.', {n: String(S.length), g: i18n(SN[scale])});
        return {h: hh + fs * 1.6, svg: `<g data-p4b-staff="1" data-tempo="${clamp(num(o.tempo) || 120, 40, 240)}" data-wave="${['sine', 'triangle', 'square', 'sawtooth'].includes(o.wave) ? o.wave : 'triangle'}" data-accent="${cA}">${svg}</g>` + sentence(W, hh + fs * .3, sum, fs), legend: [], desc: sum};
    }
    let AC = null; const timers = [];
    function stopMelody() { timers.splice(0).forEach(clearTimeout); try { AC?.close?.(); } catch (_) {} AC = null; document.querySelectorAll?.('[data-p4b-note][data-on]').forEach(g => { g.removeAttribute('data-on'); g.querySelector('ellipse')?.setAttribute('fill', g.dataset.fill || '#1d1d1f'); }); }
    function playMelody(prev) {
        stopMelody(); const st = prev.querySelector('[data-p4b-staff]'), Cx = window.AudioContext || window.webkitAudioContext; if (!st || !Cx) return;
        AC = new Cx(); const d = 60 / (+st.dataset.tempo || 120), wave = st.dataset.wave || 'triangle', acc = st.dataset.accent || '#c0392b', notes = [...st.querySelectorAll('[data-p4b-note]')], t0 = AC.currentTime + .05;
        notes.forEach((g, i) => { const t = t0 + i * d, f = 440 * 2 ** ((+g.dataset.midi - 69) / 12), osc = AC.createOscillator(), G = AC.createGain(); osc.type = wave; osc.frequency.value = f;
            G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(.22, t + .02); G.gain.exponentialRampToValueAtTime(.001, t + d * .95); osc.connect(G); G.connect(AC.destination); osc.start(t); osc.stop(t + d);
            timers.push(setTimeout(() => { const e = g.querySelector('ellipse'); if (!e) return; g.dataset.fill ||= e.getAttribute('fill'); notes.forEach(n => { n.removeAttribute('data-on'); n.querySelector('ellipse')?.setAttribute('fill', n.dataset.fill || g.dataset.fill); }); g.setAttribute('data-on', '1'); e.setAttribute('fill', acc); }, (t - AC.currentTime) * 1000)); });
        timers.push(setTimeout(stopMelody, (notes.length * d + .3) * 1000));
    }
    function melodyAfter(prev) {
        if (!prev?.querySelector || prev.closest?.('.h-dg-mini') || !prev.querySelector('[data-p4b-staff]') || prev.querySelector('.p4b-play')) return;
        prev.insertAdjacentHTML('afterbegin', `<div class="p4b-play" style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 6px"><button type="button" class="button small" data-p4b-play>▶ ${esc(i18n('Jouer'))}</button><button type="button" class="button small secondary" data-p4b-stop>■ ${esc(i18n('Arrêter'))}</button></div>`);
        prev.querySelector('[data-p4b-play]').addEventListener('click', () => playMelody(prev)); prev.querySelector('[data-p4b-stop]').addEventListener('click', stopMelody);
    }
    const sampleMelody = () => ({o: {title: i18n('Les naissances de la famille, décennie par décennie, en musique (exemple inventé)')}, rows: [12, 15, 14, 19, 23, 21, 26, 30, 28, 22, 18, 20, 25, 31, 34, 29].map((v, i) => ({label: String(1750 + i * 10), value: String(v)}))});
    async function melodyFrom(spec, key) {
        const {P} = await fam(), m = new Map();
        P.forEach(p => { if (!ok(p.by)) return; if (key === 'ages' && !(ok(p.dy) && p.dy >= p.by && p.dy - p.by < 120)) return; const d = Math.floor(p.by / 10) * 10, e = m.get(d) || [0, 0]; e[0]++; e[1] += key === 'ages' ? p.dy - p.by : 0; m.set(d, e); });
        const ds = [...m.keys()].sort((a, b) => a - b); if (ds.length < 2) throw nothing();
        const rows = []; for (let d = ds[0]; d <= ds.at(-1); d += 10) { const e = m.get(d); if (key === 'ages' && !e) continue; rows.push({label: String(d), value: String(key === 'ages' ? Math.round(e[1] / e[0]) : e ? e[0] : 0)}); }
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'ages' ? 'L’âge moyen au décès, en musique' : 'Les naissances de ma base, en musique')}};
    }

    /* ═════════ ✍ Calligramme ═════════ */
    const UNIT = {house: [[.5, 0], [1, .42], [.88, .42], [.88, 1], [.12, 1], [.12, .42], [0, .42]], tree: [[.5, 0], [.8, .32], [.66, .32], [.92, .64], [.57, .64], [.57, 1], [.43, 1], [.43, .64], [.08, .64], [.34, .32], [.2, .32]]};
    function heartPts() { const p = []; for (let i = 0; i < 90; i++) { const t = i / 90 * 2 * Math.PI; p.push([16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); } return p; }
    const circlePts = () => Array.from({length: 72}, (_, i) => [Math.cos(i / 72 * 2 * Math.PI), Math.sin(i / 72 * 2 * Math.PI)]);
    /** un tracé SVG (M L H V C S Q T Z, absolus ou relatifs) : les points de son premier contour (courbes en petits segments) */
    function pathPts(d) {
        const tk = String(d || '').slice(0, 20000).match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) || [], out = []; let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, closed = false, lc = null;
        const n = () => { const v = +tk[i++]; return ok(v) ? v : 0; }, isN = () => i < tk.length && !/^[a-zA-Z]$/.test(tk[i]);
        const curve = (pts) => { for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t; out.push(pts.length === 3 ? [u * u * pts[0][0] + 2 * u * t * pts[1][0] + t * t * pts[2][0], u * u * pts[0][1] + 2 * u * t * pts[1][1] + t * t * pts[2][1]] : [u ** 3 * pts[0][0] + 3 * u * u * t * pts[1][0] + 3 * u * t * t * pts[2][0] + t ** 3 * pts[3][0], u ** 3 * pts[0][1] + 3 * u * u * t * pts[1][1] + 3 * u * t * t * pts[2][1] + t ** 3 * pts[3][1]]); } };
        while (i < tk.length && out.length < 6000 && !closed) {
            if (/^[a-zA-Z]$/.test(tk[i])) cmd = tk[i++]; else if (!cmd) break;
            const rel = cmd === cmd.toLowerCase(), U = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
            if (U === 'Z') { closed = out.length > 2; x = sx; y = sy; if (!closed) cmd = ''; continue; }
            if (!isN()) { if (i < tk.length && /^[a-zA-Z]$/.test(tk[i])) continue; break; }
            if (U === 'M') { if (out.length > 2) break; x = ox + n(); y = oy + n(); sx = x; sy = y; out.length = 0; out.push([x, y]); cmd = rel ? 'l' : 'L'; }
            else if (U === 'L') { x = ox + n(); y = oy + n(); out.push([x, y]); }
            else if (U === 'H') { x = ox + n(); out.push([x, y]); } else if (U === 'V') { y = oy + n(); out.push([x, y]); }
            else if (U === 'C') { const c1 = [ox + n(), oy + n()], c2 = [ox + n(), oy + n()], e = [ox + n(), oy + n()]; curve([[x, y], c1, c2, e]); lc = c2; [x, y] = e; }
            else if (U === 'S') { const c1 = lc ? [2 * x - lc[0], 2 * y - lc[1]] : [x, y], c2 = [ox + n(), oy + n()], e = [ox + n(), oy + n()]; curve([[x, y], c1, c2, e]); lc = c2; [x, y] = e; }
            else if (U === 'Q') { const c1 = [ox + n(), oy + n()], e = [ox + n(), oy + n()]; curve([[x, y], c1, e]); lc = c1; [x, y] = e; }
            else if (U === 'T') { const c1 = lc ? [2 * x - lc[0], 2 * y - lc[1]] : [x, y], e = [ox + n(), oy + n()]; curve([[x, y], c1, e]); lc = c1; [x, y] = e; }
            else break;
            if (!/[CSQT]/.test(U)) lc = null;
        }
        return out.length > 2 ? out : null;
    }
    /** la forme, en pixels, dans une boîte de largeur S : [[x, y]] */
    function shapePoly(o, S) {
        let p = o.shape === 'custom' ? pathPts(o.path) : o.shape === 'heart' ? heartPts() : o.shape === 'circle' ? circlePts() : UNIT[o.shape === 'tree' ? 'tree' : 'house'];
        if (!p) p = UNIT.house;
        const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = (Math.max(...xs) - x0) || 1, h = (Math.max(...ys) - y0) || 1, k = S / Math.max(w, h * .8);
        return p.map(([x, y]) => [(x - x0) * k + (S - w * k) / 2, (y - y0) * k]);
    }
    const polyArea = P => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
    function inPoly(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
    function scan(P, y) { const xs = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y)) xs.push(xi + (y - yi) / (yj - yi) * (xj - xi)); } xs.sort((a, b) => a - b); const out = []; for (let k = 0; k + 1 < xs.length; k += 2) out.push([xs[k], xs[k + 1]]); return out; }
    const inter = (A, B) => { const out = []; A.forEach(([a, b]) => B.forEach(([c, d]) => { const l = Math.max(a, c), r = Math.min(b, d); if (r > l) out.push([l, r]); })); return out; };
    /** ✍ la mise en place : {poly, fs, lines: [{x1, x2, y, s}]} — chaque ligne tient dans la forme (ses quatre coins sont dedans) */
    function calli(spec, W, fs0) {
        const o = spec.o || {}, words = rowsOf(spec, 'rows', 2000).map(r => str(r.text, 200)).filter(Boolean), sep = o.sep === 'space' ? ' ' : ' · ';
        if (!words.length) return null;
        const S = Math.min(W - fs0, 620), poly = shapePoly(o, S), H = Math.max(...poly.map(p => p[1])), txt = words.join(sep) + sep, area = polyArea(poly);
        const fs = clamp(Math.sqrt(area / (Math.max(8, txt.length) * .62 * 1.2)) * clamp(num(o.textSize) || 1, .4, 3), 5, 48), lh = fs * 1.12, half = fs * .42, out = [];
        let pos = 0, used = 0; const rep = o.repeat !== false;
        for (let y = half + .5; y <= H - half - .5 && out.length < 400; y += lh) {
            inter(scan(poly, y - half), scan(poly, y + half)).forEach(([a0, b0]) => { const a = a0 + fs * .12, b = b0 - fs * .12; if (b - a < fs * 1.4 || (!rep && used >= txt.length)) return;
                let s = ''; while (true) { if (!rep && used >= txt.length) break; const ch = txt[pos % txt.length]; if (!s && ch === ' ') { pos++; used++; continue; } if (textW(s + ch, fs) > b - a) break; s += ch; pos++; used++; if (s.length > 400) break; }
                s = s.replace(/\s+$/, ''); if (s) out.push({x1: a, x2: Math.min(b, a + textW(s, fs) * 1.5), y, s}); }); }
        return {poly, fs, half, lines: out, H, S, total: txt.length, used: Math.min(used, txt.length)};
    }
    function calligram(spec, W, fs) {
        const o = spec.o || {}, Lc = calli(spec, W, fs);
        if (!Lc) return empty(W, fs, 'Ajoute des noms ou un texte (une ligne chacun) : ils rempliront la forme.');
        if (!Lc.lines.length) return empty(W, fs, 'Ajoute un tracé qui forme une surface fermée (un « d » SVG), ou choisis une autre forme.');
        const ox = (W - Lc.S) / 2, oy = fs * .4, cT = color(o.textColor, '#7a2e1d'), cO = color(o.outlineColor, '#1d1d1f');
        let svg = `<g transform="translate(${r1(ox)} ${r1(oy)})">`;
        if (o.outline !== false) svg += `<path d="M${Lc.poly.map(p => pt(p[0], p[1])).join('L')}Z" fill="${color(o.fillColor, '#fbf6ea')}" stroke="${cO}" stroke-width="1.4"/>`;
        Lc.lines.forEach((l, k) => { svg += `<text data-p4b-cl="${k}" data-x1="${r2(l.x1)}" data-x2="${r2(l.x2)}" data-y="${r2(l.y)}" x="${r2(l.x1)}" y="${r2(l.y)}" font-size="${r2(Lc.fs)}" textLength="${r2(l.x2 - l.x1)}" lengthAdjust="spacingAndGlyphs" dominant-baseline="middle" fill="${cT}"${o.bold ? ' font-weight="700"' : ''}>${esc(l.s)}</text>`; });
        svg += '</g>';
        const sum = i18n('{n} lignes de texte dans la forme ({p} % du texte, {r}).', {n: String(Lc.lines.length), p: fmt(Lc.used / Lc.total * 100, 0), r: o.repeat !== false ? i18n('répété pour la remplir') : i18n('une seule fois')});
        return {h: oy + Lc.H + fs * 2, svg: svg + sentence(W, oy + Lc.H + fs * .9, sum, fs), legend: [], desc: sum};
    }
    const sampleCalli = () => ({o: {title: i18n('La maison des ancêtres (exemple inventé)'), shape: 'house'}, rows: ['Jean MAZAUD', 'Marie LACOMBE', 'Pierre MAZAUD', 'Anne DURAND', 'Louis VALOMBRE', 'Jeanne MAZAUD', 'Antoine LACOMBE', 'Rose DURAND', 'Paul VALOMBRE', 'Louise MAZAUD', 'Henri LACOMBE', 'Berthe DURAND'].map(text => ({text}))});
    async function calliFrom(spec, key) {
        const {D, P} = await fam(); let rows;
        if (key === 'surnames') { const c = new Map(); P.forEach(p => { const l = surnameOf(p); if (l) c.set(l, (c.get(l) || 0) + 1); }); rows = [...c.entries()].sort((a, b) => b[1] - a[1]).map(x => ({text: x[0]})); }
        else rows = P.filter(p => p.f || p.l).slice(0, 600).map(p => ({text: D.nameOf(p)}));
        if (!rows.length) throw nothing();
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'surnames' ? 'Les noms de ma famille' : 'Les gens de ma famille')}};
    }

    /* ═════════ 🖋 Affiche typographique ═════════ */
    const FONT_FALL = [['', 'Celle de l’app'], ['georgia', 'Georgia'], ['times', 'Times'], ['courier', 'Machine à écrire']];
    const fontChoices = () => { try { const L = window.LCNDA_FONTS?.LIST; if (Array.isArray(L) && L.length) return L.filter(x => Array.isArray(x) && typeof x[0] === 'string').slice(0, 200).map(x => [x[0], x[0] ? String(x[1]) : i18n('Celle de l’app')]); } catch (_) {} return FONT_FALL.map(([k, l]) => [k, k === '' || k === 'courier' ? i18n(l) : l]); };
    const fontStack = (k, d) => { try { const s = k && window.LCNDA_FONTS?.stack?.(k); if (s) return s; } catch (_) {} return {georgia: 'Georgia,serif', times: '"Times New Roman",serif', courier: '"Courier New",monospace'}[k] || d; };
    const FONT_OPT = (k, label) => { const o = {k, label, type: 'select'}; Object.defineProperty(o, 'choices', {get: fontChoices, enumerable: true}); return o; };
    let lastApi = null;
    const FONT_BTN = {k: 'fontPick', type: 'html', html: () => (kiosk() || !window.LCNDA_FONTS?.open ? '' : `<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="button small secondary" data-p4b-font="font">Aa… ${esc(i18n('Police des titres'))}</button><button type="button" class="button small secondary" data-p4b-font="font2">Aa… ${esc(i18n('Police du texte'))}</button></div>`)};
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { const b = e.target?.closest?.('[data-p4b-font]'); if (!b || kiosk() || !lastApi || !window.LCNDA_FONTS?.open) return; const k = b.getAttribute('data-p4b-font');
        Promise.resolve(window.LCNDA_FONTS.open({value: lastApi.spec().o?.[k] || '', format: 'key', title: i18n(k === 'font' ? 'Police des titres' : 'Police du texte')})).then(r => { if (r && lastApi) lastApi.set({[k]: r.key ?? r.value ?? ''}); }).catch(() => {}); });
    function typoposter(spec, W, fs) {
        const o = spec.o || {}, F = rowsOf(spec, 'rows', 12).map(r => ({v: str(r.value, 24), l: str(r.label, 120)})).filter(x => x.v);
        if (!F.length) return empty(W, fs, 'Ajoute des chiffres clés : la valeur (« 1 248 », « 1642 ») et ce qu’elle veut dire.');
        const paper = color(o.paper, '#f3ead6'), ink = color(o.ink, '#2b2118'), acc = color(o.accent, '#a8321e'), f1 = fontStack(o.font, 'Georgia,serif'), f2 = fontStack(o.font2, f1), m = W * .06, cw = W - 2 * m;
        const ff = s => ` font-family="${esc(s)}"`, title = str(o.title2, 80) || str(o.title, 80) || i18n('Notre famille en chiffres'), sub = str(o.subtitle, 120), foot = str(o.footer, 140);
        let y = m + fs * .6, svg = '';
        if (sub) { svg += T(W / 2, y, sub.toUpperCase(), {size: fs * .72, weight: 700, fill: acc, extra: ff(f2) + ' letter-spacing="3"'}); y += fs * 1.3; }
        const ts = clamp(cw / Math.max(1, textW(title.toUpperCase(), 1)) * .95, fs, fs * 4.2); svg += T(W / 2, y + ts * .45, title.toUpperCase(), {size: ts, weight: 900, fill: ink, extra: ff(f1) + ' letter-spacing="1"'}); y += ts * 1.05;
        const orn = yy => { let s = `<line x1="${r1(m)}" x2="${r1(W / 2 - fs * 2)}" y1="${r1(yy)}" y2="${r1(yy)}" stroke="${ink}" stroke-width="1.4"/><line x1="${r1(W / 2 + fs * 2)}" x2="${r1(W - m)}" y1="${r1(yy)}" y2="${r1(yy)}" stroke="${ink}" stroke-width="1.4"/>`; [-1.2, 0, 1.2].forEach(d => { const cx = W / 2 + d * fs, r = fs * (d ? .28 : .42); s += `<path d="M${pt(cx, yy - r)}L${pt(cx + r, yy)}L${pt(cx, yy + r)}L${pt(cx - r, yy)}Z" fill="${d ? ink : acc}"/>`; }); return s; };
        svg += orn(y + fs * .4); y += fs * 1.4;
        F.forEach((x, i) => { const big = i === 0 ? 5.6 : i % 2 ? 3.4 : 4.2, ns = clamp(cw / Math.max(1, textW(x.v, 1)) * .9, fs, fs * big), col = i % 2 ? acc : ink;
            svg += `<g data-p4b-fig="${i}">${T(W / 2, y + ns * .42, x.v, {size: ns, weight: 900, fill: col, extra: ff(f1)})}`; y += ns * .92;
            const ls = wrap(x.l.toUpperCase(), cw * .9, fs * .82, 3); svg += lines(W / 2, y + ls.length * fs * .47, ls, fs * .82, {weight: 700, fill: ink, extra: ff(f2) + ' letter-spacing="2"'}) + '</g>'; y += ls.length * fs * .95 + fs * .5;
            if (i < F.length - 1) { svg += `<line x1="${r1(m + cw * .3)}" x2="${r1(W - m - cw * .3)}" y1="${r1(y)}" y2="${r1(y)}" stroke="${ink}" stroke-width="2.4"/><line x1="${r1(m + cw * .3)}" x2="${r1(W - m - cw * .3)}" y1="${r1(y + 3.5)}" y2="${r1(y + 3.5)}" stroke="${ink}" stroke-width=".8"/>`; y += fs * 1.1; } });
        svg += orn(y + fs * .3); y += fs * 1.2;
        if (foot) { const ls = wrap(foot, cw, fs * .66, 2); svg += lines(W / 2, y + ls.length * fs * .38, ls, fs * .66, {fill: ink, italic: true, extra: ff(f2)}); y += ls.length * fs * .8 + fs * .4; }
        const H = y + m * .7;
        const frame = `<rect x="0" y="0" width="${r1(W)}" height="${r1(H)}" fill="${paper}"/><rect x="${r1(m * .35)}" y="${r1(m * .35)}" width="${r1(W - m * .7)}" height="${r1(H - m * .7)}" fill="none" stroke="${ink}" stroke-width="3"/><rect x="${r1(m * .35 + 6)}" y="${r1(m * .35 + 6)}" width="${r1(W - m * .7 - 12)}" height="${r1(H - m * .7 - 12)}" fill="none" stroke="${ink}" stroke-width="1"/>`;
        return {h: H, svg: frame + svg, legend: [], desc: F.map(x => `${x.v} ${x.l}`).join(' · ')};
    }
    const samplePoster = () => ({o: {title: i18n('Affiche de la famille (exemple inventé)'), title2: i18n('La famille MAZAUD'), subtitle: i18n('Trois siècles dans le Cantal'), footer: i18n('Relevé dans les registres de Murat, Salers et Aurillac.')}, rows: [
        {value: '1 248', label: i18n('ancêtres retrouvés')}, {value: '1642', label: i18n('le plus ancien acte')}, {value: '73 ' + i18n('ans'), label: i18n('âge moyen au décès')}, {value: '4', label: i18n('noms : MAZAUD, LACOMBE, DURAND, VALOMBRE')}, {value: '38', label: i18n('communes')}]});
    async function posterFrom(spec) {
        const {D, P} = await fam(); if (!P.length) throw nothing();
        const ys = P.flatMap(p => [p.by, p.dy]).filter(ok), ages = P.filter(p => ok(p.by) && ok(p.dy) && p.dy >= p.by && p.dy - p.by < 120), places = new Set(P.flatMap(p => [p.bp, p.dp]).filter(Boolean));
        const sn = new Map(); P.forEach(p => { const l = surnameOf(p); if (l) sn.set(l, (sn.get(l) || 0) + 1); }); const top = [...sn.entries()].sort((a, b) => b[1] - a[1])[0];
        const rows = [{value: fmt(P.length, 0), label: i18n('personnes retrouvées')}];
        if (ys.length) rows.push({value: String(Math.min(...ys)), label: i18n('la plus ancienne date')});
        if (ages.length) rows.push({value: `${Math.round(ages.reduce((s, p) => s + p.dy - p.by, 0) / ages.length)} ${i18n('ans')}`, label: i18n('âge moyen au décès')});
        if (top) rows.push({value: fmt(top[1], 0), label: i18n('porteurs du nom {n}', {n: top[0]})});
        if (places.size) rows.push({value: fmt(places.size, 0), label: i18n('lieux de naissance et de décès')});
        return {...spec, rows, o: {...(spec.o || {}), title2: top ? i18n('La famille {n}', {n: top[0]}) : i18n('Notre famille en chiffres'), title: i18n('Les chiffres clés de ma base')}};
    }

    /* ═════════ Le catalogue ═════════ */
    const COLOR = (k, label, def) => C(k, label, 'color', {def});
    const CA = 'Cartes', TR = 'Temps et récit', SC = 'Schémas', AS = 'Art et son';
    const PLACES = cols => ({key: 'rows', label: 'Les lieux', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), ...cols]});
    const MOVES = {key: 'rows', label: 'Les départs', cols: [C('from', 'Départ'), C('fromLat', 'Latitude du départ', 'number'), C('fromLon', 'Longitude du départ', 'number'), C('to', 'Arrivée'), C('toLat', 'Latitude de l’arrivée', 'number'), C('toLon', 'Longitude de l’arrivée', 'number'), C('count', 'Combien', 'number')]};
    const TEXTS = {key: 'rows', label: 'Les textes (un par ligne)', cols: [C('text', 'Texte'), C('year', 'Année', 'number'), C('source', 'Source')]};
    const NEW = {
        piemap: {icon: '🥧', label: 'Carte en camemberts (un par lieu, à la taille du total)', group: CA, render: piemap, legend: 'bottom', sample: samplePie,
            help: 'Un camembert posé sur chaque lieu : ses parts disent la répartition (naissances, mariages, décès ; des noms ; des métiers), et sa surface suit le total du lieu. Les gros lieux se voient d’abord, les petits restent lisibles par-dessus.',
            grids: [{key: 'rows', label: 'Les valeurs (une ligne par lieu et par catégorie)', cols: [C('place', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('category', 'Catégorie'), C('value', 'Valeur', 'number')]}],
            options: [C('size', 'Taille des camemberts', 'range', {min: .4, max: 2.5, step: .1, def: 1}), C('donut', 'En anneaux', 'check'), C('labels', 'Écrire les lieux', 'check', {def: true}), COLOR('lineColor', 'Couleur des séparations', '#ffffff'), PALETTE_OPT]},
        azimuthal: {icon: '🧭', label: 'Le monde vu de mon village (distances et directions vraies)', group: CA, render: azimuthal, legend: 'bottom', sample: sampleAz,
            help: 'Une carte du monde centrée sur ton village (projection azimutale équidistante) : depuis le centre, chaque lieu est à sa vraie distance et dans sa vraie direction. Les cercles disent les kilomètres ; une ligne droite depuis le centre est le plus court chemin.',
            grids: [PLACES([C('value', 'Valeur (facultatif)', 'number')])],
            options: [C('cName', 'Le centre (un lieu du tableau ; vide = le premier)'), C('cLat', 'Ou sa latitude', 'number'), C('cLon', 'Et sa longitude', 'number'), C('whole', 'Le monde entier (jusqu’aux antipodes)', 'check'), C('labels', 'Écrire les lieux', 'check', {def: true}),
                COLOR('ringColor', 'Couleur des cercles', '#b03a2e'), COLOR('pointColor', 'Couleur des lieux', '#1f4e79'), COLOR('landColor', 'Couleur des terres', '#ece6d6'), COLOR('seaColor', 'Couleur de la mer', '#dbe8f3')]},
        globe: {icon: '🌍', label: 'Globe qui tourne (vu de l’espace, à tourner à la souris)', group: CA, render: globe, legend: 'bottom', sample: sampleGlobe,
            help: 'La Terre vue de l’espace (projection orthographique) avec les lieux de la famille : la face cachée ne se voit pas. Le globe tourne tout seul dans l’aperçu et se tourne en glissant. ▶ Lecture en fait une vidéo (WebM ou MP4) ; le Studio d’animation, un GIF.',
            grids: [PLACES([])],
            options: [C('rot', 'Longitude au centre (vide = le premier lieu)', 'number', {min: -180, max: 180}), C('tilt', 'Latitude au centre', 'number', {min: -80, max: 80}), C('spin', 'Tourner tout seul dans l’aperçu', 'check', {def: true}), C('speed', 'Vitesse', 'range', {min: .2, max: 6, step: .2, def: 1}),
                C('graticule', 'Méridiens et parallèles', 'check', {def: true}), C('labels', 'Écrire les lieux', 'check', {def: true}), COLOR('pointColor', 'Couleur des lieux', '#c0392b'), COLOR('landColor', 'Couleur des terres', '#e9dfc4'), COLOR('seaColor', 'Couleur de la mer', '#cfe0f0')]},
        odgrid: {icon: '🔲', label: 'Carte origine-destination en grille (une petite grille par case)', group: CA, render: odgrid, legend: 'bottom', sample: sampleOd,
            help: 'La carte est coupée en cases. Dans chaque case d’où l’on part, une petite copie de la grille montre où les gens sont arrivés : plus la petite case est foncée, plus ils sont nombreux. On lit d’un coup qui part loin, qui reste, et vers où.',
            grids: [MOVES], options: [C('cells', 'Cases en largeur', 'range', {min: 3, max: 9, def: 5}), COLOR('lowColor', 'Couleur de peu de départs', '#fde0c5'), COLOR('highColor', 'Couleur de beaucoup de départs', '#7f2704'), COLOR('selfColor', 'Cadre de la case elle-même', '#1f4e79')]},
        minitimemap: {icon: '🕰', label: 'Mini-frises sur la carte (une petite frise par lieu)', group: CA, render: minitimemap, legend: 'bottom', sample: sampleMini,
            help: 'À chaque lieu, une petite frise, toutes sur la même échelle de temps : un point par événement, un trait par durée (une ferme tenue, un métier). On voit où et quand la famille a vécu, d’un seul regard.',
            grids: [{key: 'rows', label: 'Les événements', cols: [C('place', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('label', 'Ce qui s’est passé'), C('from', 'Année', 'number'), C('to', 'Année de fin (facultatif)', 'number'), C('kind', 'Sorte (pour la couleur)')]}],
            options: [C('size', 'Taille des frises', 'range', {min: .5, max: 2, step: .1, def: 1}), C('max', 'Au plus (lieux)', 'number', {min: 1, max: 200, def: 30}), C('labels', 'Écrire les lieux', 'check', {def: true}), COLOR('boxColor', 'Fond des frises', '#fffdf6'), PALETTE_OPT]},
        histomap: {icon: '🌊', label: 'Histomap (des courants dont la largeur suit la part)', group: TR, render: histomap, legend: 'bottom', sample: sampleHisto,
            help: 'Comme les grandes affiches d’histoire : le temps descend, et chaque courant (une maison, un nom, un métier) prend une largeur égale à sa part du total ce moment-là. On voit qui grandit, qui s’efface, sans changer d’échelle.',
            grids: [{key: 'rows', label: 'Les valeurs (une ligne par année et par courant)', cols: [C('year', 'Année', 'number'), C('category', 'Courant'), C('value', 'Valeur', 'number')]}],
            options: [C('labels', 'Écrire les courants', 'check', {def: true}), COLOR('lineColor', 'Couleur des séparations', '#ffffff'), PALETTE_OPT]},
        nestederas: {icon: '🧱', label: 'Frise des époques emboîtées (époques, périodes, événements)', group: TR, render: nestederas, legend: 'bottom', sample: sampleEras,
            help: 'Les grandes époques en haut, dessous les périodes qu’elles contiennent, puis les événements : chaque niveau est une rangée, le long du même axe du temps, et chaque élément prend la couleur de l’époque qui le contient.',
            grids: [{key: 'rows', label: 'Les périodes', cols: [C('name', 'Nom'), C('start', 'Début', 'number'), C('end', 'Fin (vide : un moment)', 'number'), C('level', 'Niveau (1 = époque, 2, 3…)', 'number')]}],
            options: [C('levelNames', 'Noms des niveaux (séparés par des virgules)'), PALETTE_OPT, COLOR('accent', 'Couleur des repères', '#1d1d1f')]},
        wordtime: {icon: '🔤', label: 'Les mots dans le temps (fréquence par décennie)', group: TR, render: wordtime, legend: 'bottom', sample: sampleWords,
            help: 'Combien de fois des mots choisis paraissent dans tes textes (actes transcrits, notes, transcriptions), décennie par décennie : « moulin » qui disparaît, « gare » qui arrive. Les accents et majuscules ne comptent pas ; une suite de mots se cherche aussi.',
            grids: [TEXTS], options: [C('words', 'Les mots à suivre (séparés par des virgules ; vide = les plus fréquents)'), C('step', 'Tranches', 'select', {choices: [['', '10 ans'], ['5', '5 ans'], ['25', '25 ans'], ['50', '50 ans']]}), C('per', 'Compter', 'select', {choices: [['', 'Le nombre de fois'], ['k', 'Pour 1 000 mots lus']]}), PALETTE_OPT, COLOR('axisColor', 'Couleur des repères', '#1d1d1f')]},
        kwic: {icon: '🔎', label: 'Mot en contexte (concordance alignée)', group: TR, render: kwic, noLegend: true, sample: sampleKwic,
            help: 'Chaque fois qu’un mot paraît dans tes textes, une ligne : ce qui le précède à gauche, le mot au milieu, ce qui suit à droite, tous alignés. Un clic ouvre l’acte, le document ou la fiche d’où vient la ligne (pas en mode consultation).',
            grids: [TEXTS], options: [C('word', 'Le mot (ou les mots) à chercher'), C('sort', SENS('Ranger', 'sort'), 'select', {choices: [['', 'Dans l’ordre des textes'], ['right', 'Selon ce qui suit'], ['left', 'Selon ce qui précède'], ['year', 'Par année']]}), C('max', 'Au plus (lignes)', 'number', {min: 5, max: 400, def: 60}), COLOR('hitColor', 'Couleur du mot', '#b03a2e')]},
        gooseboard: {icon: '🎲', label: 'Jeu de l’oie d’une vie (un plateau en spirale, à imprimer)', group: TR, render: gooseboard, legend: 'bottom', sample: sampleGoose,
            help: 'La vie d’une personne en plateau de jeu de l’oie : un parcours de cases en spirale, de la naissance au centre, chaque événement sur la case qui correspond à son moment. À imprimer, avec un dé et des pions, pour raconter la vie d’un ancêtre aux enfants.',
            grids: [{key: 'rows', label: 'Les événements de la vie', cols: [C('year', 'Année', 'number'), C('label', 'Ce qui s’est passé'), C('kind', 'Sorte (pour la couleur)')]}],
            options: [C('squares', 'Cases', 'range', {min: 20, max: 99, def: 63}), COLOR('boardColor', 'Couleur des cases', '#f6e7c1'), COLOR('altColor', 'Couleur des autres cases', '#ffffff'), PALETTE_OPT]},
        datacomic: {icon: '💬', label: 'Données en bande dessinée (des cases, un chiffre chacune)', group: TR, render: datacomic, noLegend: true, sample: sampleComic,
            help: 'Une histoire en cases de bande dessinée : chaque case montre un chiffre ou un petit graphique (barres, courbe, camembert) avec sa légende et, si tu veux, une bulle. Tout se change dans le tableau.',
            grids: [{key: 'rows', label: 'Les cases (dans l’ordre)', cols: [C('caption', 'Légende'), C('value', 'Chiffre'), C('unit', 'Unité'), C('kind', 'Graphique', 'select', {choices: [['', 'Le chiffre'], ['bars', 'Des barres'], ['line', 'Une courbe'], ['pie', 'Un camembert']]}), C('series', 'Série (3 ; 5 ; 8)'), C('bubble', 'Bulle')]}],
            options: [COLOR('captionColor', 'Couleur des légendes', '#fff1a8'), COLOR('accent', 'Couleur des chiffres', '#c0392b'), COLOR('panelColor', 'Fond des cases', '#ffffff'), PALETTE_OPT]},
        sequence: {icon: '↔', label: 'Diagramme de séquence (acteurs et messages dans l’ordre)', group: TR, render: sequence, noLegend: true, sample: sampleSeq,
            help: 'Qui écrit à qui, et dans quel ordre : un acteur par colonne avec sa ligne de vie, chaque message en flèche de haut en bas (la réponse en pointillés, une note dans un cadre). Pour raconter une recherche, une succession, un échange de lettres.',
            grids: [{key: 'actors', label: 'Les acteurs (facultatif : leur ordre)', cols: [C('name', 'Acteur')]}, {key: 'rows', label: 'Les messages (dans l’ordre)', cols: [C('from', 'De'), C('to', 'À'), C('message', 'Message'), C('kind', 'Sorte', 'select', {choices: [['', 'Message'], ['reply', 'Réponse'], ['note', 'Note']]})]}],
            options: [C('numbers', 'Numéroter les messages', 'check', {def: true}), COLOR('lineColor', 'Couleur des flèches', '#1f4e79'), COLOR('boxColor', 'Fond des acteurs', '#e8eef6')]},
        dataschema: {icon: '🗄', label: 'Schéma de données (tables, champs, relations)', group: SC, render: dataschema, legend: 'bottom', sample: sampleSchema,
            help: 'Des tables avec leurs champs (PK : la clé de la table, FK : un renvoi vers une autre table), reliées par leurs relations (1-n, n-n). Pour décrire une base, un tableur, un fichier de relevés.',
            grids: [{key: 'rows', label: 'Les champs', cols: [C('table', 'Table'), C('field', 'Champ'), C('type', 'Type'), C('key', 'Clé (PK, FK)')]}, {key: 'rels', label: 'Les relations', cols: [C('from', 'De la table'), C('to', 'Vers la table'), C('card', 'Cardinalité (1-n)'), C('label', 'Nom')]}],
            options: [COLOR('headColor', 'Couleur des en-têtes', '#1f4e79'), COLOR('keyColor', 'Couleur des clés', '#b8860b'), COLOR('relColor', 'Couleur des relations', '#c0392b')]},
        hubspoke: {icon: '✳', label: 'Moyeu et rayons (des rayons qui se divisent)', group: SC, render: hubspoke, legend: 'bottom', sample: sampleHub,
            help: 'Un moyeu au centre, des rayons autour, et des rayons plus fins au bout de chaque rayon : chaque branche prend une part du tour selon ce qu’elle porte. Pour une famille et ses branches, un projet et ses tâches, un lieu et ce qui en dépend.',
            grids: [{key: 'rows', label: 'Les éléments', cols: [C('name', 'Nom (unique)'), C('parent', 'Rattaché à (vide pour le moyeu)'), C('value', 'Valeur (facultatif)', 'number')]}],
            options: [C('depth', 'Niveaux', 'range', {min: 1, max: 6, def: 4}), C('center', 'Nom du moyeu (s’il y en a plusieurs)'), C('rings', 'Cercles des niveaux', 'check', {def: true}), C('labels', 'Écrire les noms', 'check', {def: true}), COLOR('hubColor', 'Couleur du moyeu', '#1d1d1f'), PALETTE_OPT]},
        riskmatrix: {icon: '⚠', label: 'Matrice de risques (probabilité × gravité, 5 × 5)', group: SC, render: riskmatrix, legend: 'bottom', sample: sampleRisk,
            help: 'Chaque risque placé dans une grille de 5 sur 5 : sa probabilité en largeur, sa gravité en hauteur. Les zones vont du vert (faible) au rouge (critique) ; la liste numérotée dessous dit lequel est où.',
            grids: [{key: 'rows', label: 'Les risques', cols: [C('name', 'Risque'), C('prob', 'Probabilité (1 à 5)', 'number'), C('grav', 'Gravité (1 à 5)', 'number'), C('category', 'Catégorie (facultatif)')]}],
            options: [C('probNames', 'Noms des probabilités (5, séparés par des virgules)'), C('gravNames', 'Noms des gravités (5, séparés par des virgules)'), C('xLabel', 'Nom de l’axe horizontal'), C('yLabel', 'Nom de l’axe vertical'),
                COLOR('c0', 'Couleur : faible', '#7cc47f'), COLOR('c1', 'Couleur : modéré', '#f3d64e'), COLOR('c2', 'Couleur : élevé', '#f39a4a'), COLOR('c3', 'Couleur : critique', '#d9463b')]},
        familycarpet: {icon: '🧶', label: 'Tapis de famille (une rangée tissée par personne)', group: AS, render: familycarpet, legend: 'bottom', sample: sampleCarpet,
            help: 'Un tapis tissé, une rangée par personne : la couleur vient de la branche (ou du métier, ou du siècle), le motif du sexe (losanges, chevrons, points), sa densité du nombre d’enfants, les lisières du siècle. Toujours le même dessin pour les mêmes données ; à imprimer.',
            grids: [{key: 'rows', label: 'Les personnes (une rangée chacune)', cols: [C('name', 'Nom'), C('branch', 'Branche'), C('trade', 'Métier'), C('born', 'Année de naissance', 'number'), C('sex', 'Sexe (m, f)'), C('kids', 'Enfants', 'number')]}],
            options: [C('colorBy', 'La couleur suit', 'select', {choices: [['', 'La branche'], ['trade', 'Le métier'], ['century', 'Le siècle de naissance']]}), COLOR('borderColor', 'Couleur de la bordure', '#5a2e1a'), COLOR('fringeColor', 'Couleur des franges', '#d8c9a8'), PALETTE_OPT]},
        melody: {icon: '🎵', label: 'Mélodie des données (une note par valeur, à écouter)', group: AS, render: melody, noLegend: true, sample: sampleMelody,
            help: 'Chaque valeur devient une note sur une portée : plus elle est grande, plus la note est aiguë, dans la gamme choisie. ▶ Jouer la fait entendre (le son est fait par le navigateur, rien n’est téléchargé) ; ■ Arrêter la coupe.',
            grids: [{key: 'rows', label: 'Les valeurs (dans l’ordre)', cols: [C('label', 'Repère'), C('value', 'Valeur', 'number')]}],
            options: [C('scale', 'Gamme', 'select', {choices: [['', 'Majeure'], ['minor', 'Mineure'], ['penta', 'Pentatonique'], ['blues', 'Blues'], ['chrom', 'Chromatique']]}), C('key', 'Tonalité', 'select', {choices: [['', 'Do'], ['d', 'Ré'], ['e', 'Mi'], ['f', 'Fa'], ['g', 'Sol'], ['a', 'La']]}),
                C('octaves', 'Octaves', 'range', {min: 1, max: 3, def: 2}), C('tempo', 'Tempo (battements par minute)', 'range', {min: 40, max: 240, step: 10, def: 120}), C('wave', 'Son', 'select', {choices: [['', 'Doux (triangle)'], ['sine', 'Pur (sinus)'], ['square', 'Rétro (carré)'], ['sawtooth', 'Brillant (dents de scie)']]}),
                COLOR('noteColor', 'Couleur des notes', '#1d1d1f'), COLOR('accent', 'Couleur de la note jouée', '#c0392b')]},
        calligram: {icon: '✍', label: 'Calligramme (le texte qui remplit une forme)', group: AS, render: calligram, noLegend: true, sample: sampleCalli,
            help: 'Des noms ou un texte qui remplissent une forme, ligne après ligne, comme les poèmes dessinés : une maison, un arbre, un cœur, un cercle, ou ta propre forme (un tracé SVG « d »). Le texte reste toujours dans la forme.',
            grids: [{key: 'rows', label: 'Les noms ou le texte (une ligne chacun)', cols: [C('text', 'Texte')]}],
            options: [C('shape', 'Forme', 'select', {choices: [['', 'Une maison'], ['tree', 'Un arbre'], ['heart', 'Un cœur'], ['circle', 'Un cercle'], ['custom', 'Mon tracé (ci-dessous)']]}), C('path', 'Mon tracé (SVG « d », par exemple M0 0 L100 0 L50 90 Z)'),
                C('sep', 'Entre les noms', 'select', {choices: [['', 'Un point ( · )'], ['space', 'Une espace']]}), C('repeat', 'Répéter pour remplir la forme', 'check', {def: true}), C('textSize', 'Taille du texte', 'range', {min: .4, max: 3, step: .1, def: 1}), C('bold', 'En gras', 'check'), C('outline', 'Dessiner la forme', 'check', {def: true}),
                COLOR('textColor', 'Couleur du texte', '#7a2e1d'), COLOR('fillColor', 'Fond de la forme', '#fbf6ea'), COLOR('outlineColor', 'Couleur du contour', '#1d1d1f')]},
        typoposter: {icon: '🖋', label: 'Affiche typographique (les chiffres clés, façon ancienne)', group: AS, render: typoposter, noLegend: true, sample: samplePoster,
            help: 'Les chiffres clés de la famille composés comme une affiche ancienne d’imprimerie : grands chiffres, petites capitales espacées, filets et ornements, deux couleurs d’encre sur papier crème. Les polices viennent de la liste de l’app.',
            grids: [{key: 'rows', label: 'Les chiffres clés', cols: [C('value', 'Chiffre'), C('label', 'Ce qu’il veut dire')]}],
            options: [C('title2', 'Grand titre de l’affiche'), C('subtitle', 'Surtitre'), C('footer', 'Pied de page'), FONT_OPT('font', 'Police des titres'), FONT_OPT('font2', 'Police du texte'), FONT_BTN,
                COLOR('paper', 'Couleur du papier', '#f3ead6'), COLOR('ink', 'Couleur de l’encre', '#2b2118'), COLOR('accent', 'Seconde encre', '#a8321e')]},
    };
    const APPS = {
        piemap: [['events', '🌳 Naissances, mariages et décès, lieu par lieu', pieFrom], ['names', '🔤 Les noms de famille, au lieu de naissance', pieFrom]],
        azimuthal: [['all', '🌳 Les lieux de ma famille, vus du lieu où l’on naît le plus', worldFrom]],
        globe: [['all', '🌳 Les lieux de ma famille', worldFrom]],
        odgrid: [['life', '🌳 Du lieu de naissance au lieu de décès', odFrom], ['kids', '👪 Du lieu de naissance des parents à celui des enfants', odFrom]],
        minitimemap: [['events', '🌳 Les événements de ma base, lieu par lieu', miniFrom]],
        histomap: [['names', '🌳 Les noms de famille des naissances, par quart de siècle', histoFrom]],
        nestederas: [['tree', '🌳 Les siècles, les vies de mes ancêtres, leurs mariages', erasFrom]],
        wordtime: [['texts', '📜 Les actes transcrits, les transcriptions et les notes de ma base', (s, k) => textsFrom(s, k, 'wordtime')]],
        kwic: [['texts', '📜 Les actes transcrits, les transcriptions et les notes de ma base', (s, k) => textsFrom(s, k, 'kwic')]],
        gooseboard: [['root', '👤 La vie de la personne de départ', gooseFrom]],
        datacomic: [['all', '🌳 Les chiffres de ma base', comicFrom]],
        hubspoke: [['anc', '🌳 Mes ancêtres (4 générations)', hubFrom], ['desc', '👪 Ma descendance (3 générations, sans les vivants)', hubFrom]],
        familycarpet: [['all', '🌳 Les personnes de ma base, par année de naissance', carpetFrom]],
        melody: [['births', '🌳 Les naissances de ma base, décennie par décennie', melodyFrom], ['ages', '⏳ L’âge moyen au décès, décennie par décennie', melodyFrom]],
        calligram: [['names', '🌳 Les prénoms et noms de ma base', calliFrom], ['surnames', '🔤 Les noms de famille de ma base', calliFrom]],
        typoposter: [['all', '🌳 Les chiffres clés de ma base', posterFrom]],
        sequence: [['root', '👤 Ma famille dans l’ordre : mariages, enfants, décès (personne de départ)', seqFrom], ['parents', '👪 La famille de mes parents dans l’ordre', seqFrom]],
        dataschema: [['core', '🗄 La base de l’app : personnes, familles, événements, lieux', schemaFrom], ['docs', '🗄 La base de l’app : sources, médias et notes', schemaFrom]],
        riskmatrix: [['controle', '✅ Les alertes du Contrôle de ma base (combien × gravité)', riskFrom]],
    };
    const MAPS = new Set(['piemap', 'odgrid', 'minitimemap']);
    const AFTER = {globe: globeAfter, kwic: kwicAfter, melody: melodyAfter};
    Object.entries(NEW).forEach(([k, kind]) => {
        const s0 = kind.sample; kind.sample = () => withSaved(k, s0());
        Object.assign(kind, {vector: true, noCrit: true, app: appOf(k, APPS[k] || [])});
        if (MAPS.has(k)) { const hb = HB(); if (hb?.options) kind.options = [...kind.options, ...hb.options({defs: MDEFS})]; if (GC()?.remember) kind.render = GC().remember(kind.render); }
        kind.afterDraw = (prev, api) => { lastApi = api; if (MAPS.has(k)) HB()?.bind?.(prev, api); try { AFTER[k]?.(prev, api); } catch (_) {} keep(k, api); };
        if (!K[k]) K[k] = kind;
    });
    // 🌍 le globe : ▶ Lecture (un tour, en vidéo) et 🎞 Studio d'animation (la rotation, en GIF)
    if (K.globe === NEW.globe) Object.assign(NEW.globe, {time: {range: () => [-180, 180], at: (spec, y) => { spec.o = {...(spec.o || {}), __rot: y}; return spec; }},
        animParams: [{key: 'rot', label: 'Rotation du globe', min: -180, max: 180, step: 1, default: 0, get: s => (ok(num(s.o?.rot)) ? num(s.o.rot) : NaN), apply: (s, v) => ({...s, o: {...(s.o || {}), __rot: v}})}]});
    ext.diagramPlus40b = {KINDS: Object.keys(NEW), aeqd, ortho, gcKm, kwicFind, wordCounts, wordsOf, histoShares, notesOf, SCALES, calli, inPoly, shapePoly, pathPts, spiral, odCells, zoneOf, motifOf, tokens};
})();
