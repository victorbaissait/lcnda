/* LCNDA — 🗺️ Cartes complexes (vague 11), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes (maquette validée :
 * docs/design/cartes-complexes-manquantes.html). Toutes avec l'habillage (heritage-diagram-habillage.js) et les outils communs de la
 * vague 10 (ext.diagramCartesComplexes.kit : fond, cadrage, loupe, classement, phrase-chiffre, affiche) :
 *  ➗ splitlines — Les lignes de partage : les médianes (pondérées par le nombre d'événements) des événements situés de la famille,
 *                  une ligne nord–sud et une ligne est–ouest ; en moitiés, en tiers ou en quarts ; deux profils en bordure (bas et
 *                  droite) ; une phrase (« La moitié de la famille vivait au sud d'une ligne passant par 46,1° de latitude, à peu
 *                  près à la hauteur de … » : le lieu de la famille, sinon la commune livrée avec l'app, le plus près de la ligne) ;
 *                  par siècle avec ▶ ; toute la famille, les ancêtres, un côté, un nom ;
 *  🌫 alphamap   — Chiffre et confiance (valeur × transparence) : par zone (départements, régions, pays ou carrés), la couleur
 *                  suit le chiffre (mortalité avant 1 an, savait signer, âge moyen au mariage, longévité médiane) et la force
 *                  de la couleur suit le nombre de personnes derrière ; légende en carré 3 × 3 (chiffre × nombre) ;
 *  ↗ shiftmap   — Les glissements : deux périodes ; dans chaque zone une flèche, vers le haut en vert s'il y a plus d'événements
 *                  de la famille qu'à la période 1, vers le bas en rouge s'il y en a moins ; longueur = l'écart (en nombre ou en
 *                  part de la famille) ; les plus grandes flèches nommées ; « De P1 à P2 : la famille quitte A pour B et C ».
 * Données de l'app : cartes_plus7&what=events (événements situés, nom de famille, côté) et attr, cartes_plus5&what=ages et
 * signers — rien de nouveau côté serveur ; jamais un vivant ni une fiche confidentielle (filtrés côté serveur). Rien ne part sur
 * Internet. Mode consultation et invités du wifi : on regarde seulement (le 📐 et les réglages gardés sont éteints).
 * Réglages : spec.o (simples d'abord, puis « ⚙️ Réglages avancés ▸ ») ; les derniers choix d'allure dans « genealogie-cartes-plus11 ».
 * Essai : tests/test-cartes-plus11.js. API : LCNDA_EXT.diagramCartesPlus11 = {core, KINDS}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, HB = ext.mapHabillage, LD = ext.diagramLoinDe, CXM = ext.diagramCartesComplexes;
    if (!P2 || !HB || !LD?.kit || !CXM?.kit) return;
    const {T, esc, num, clamp, r1, r2, fmt, str, C, pl, bindGo, sel, val, startId, REC, i18n, A, DR, GC, color, pane, siecle, median, fold} = P2.H;
    const {finish, boxFor, frameFor, credit, group, dots, nameAt, NN, resolve: resolve10, bar, withCtx, ZONE, tail, rnd0} = CXM.kit;
    const ptsOf = CXM.ptsOf, KIT = LD.kit, hav = LD.core.hav, RAD = Math.PI / 180, KMD = 111.195, LS_KEY = 'genealogie-cartes-plus11', kiosk = HB.kiosk;

    /* ═════════════════════════ Les calculs (aussi pour les essais : core) ═════════════════════════ */
    /** le quantile pondéré q (0..1) de [{v, w}] : la plus petite valeur qui laisse au moins q du poids à sa gauche (milieu de deux à égalité) */
    function wq(list, q) {
        const s = list.filter(x => Number.isFinite(x.v) && (x.w ?? 1) > 0).sort((a, b) => a.v - b.v), W = s.reduce((t, x) => t + (x.w ?? 1), 0); if (!W) return NaN;
        const target = q * W; let c = 0;
        for (let i = 0; i < s.length; i++) { c += s[i].w ?? 1; if (c >= target - 1e-9) return Math.abs(c - target) < 1e-9 && i + 1 < s.length ? (s[i].v + s[i + 1].v) / 2 : s[i].v; }
        return s[s.length - 1].v;
    }
    /** ➗ les lignes qui coupent en k parts égales : {lon: [k−1 méridiens d'ouest en est], lat: [k−1 parallèles du sud au nord]} */
    function splitLines(P, k) {
        const q = Array.from({length: k - 1}, (_, i) => (i + 1) / k);
        return {lon: q.map(x => wq(P.map(p => ({v: p.lon, w: p.w ?? 1})), x)), lat: q.map(x => wq(P.map(p => ({v: p.lat, w: p.w ?? 1})), x))};
    }
    /** ➗ la part du poids de chaque côté d'une ligne (les points sur la ligne comptent à moitié de chaque côté) */
    function sides(P, axis, v) {
        let lo = 0, hi = 0; P.forEach(p => { const w = p.w ?? 1, x = p[axis]; if (Math.abs(x - v) < 1e-12) { lo += w / 2; hi += w / 2; } else if (x < v) lo += w; else hi += w; });
        const t = lo + hi || 1; return {below: lo / t, above: hi / t};
    }
    /** ➗ le lieu le plus près d'une ligne (axis 'lat' : un parallèle ; 'lon' : un méridien), près du milieu de la famille (c) :
     *  les lieux de la famille d'abord (à moins de 12 km de la ligne), sinon les communes livrées avec l'app, sinon le lieu le plus près */
    function nearLine(cands, axis, v, c, coms = []) {
        const score = p => { const dLine = axis === 'lat' ? Math.abs(p.lat - v) * KMD : Math.abs(p.lon - v) * KMD * Math.cos(p.lat * RAD), along = axis === 'lat' ? Math.abs(p.lon - c) * KMD * Math.cos(p.lat * RAD) : Math.abs(p.lat - c) * KMD; return {d: dLine, s: dLine + along * .2}; };
        const best = list => { let b = null; list.forEach(p => { if (!p.name) return; const x = score(p); if (!b || x.s < b.s) b = {...x, name: p.name, p}; }); return b; };
        const fam = best(cands.filter(p => score(p).d <= 12)); if (fam) return {...fam, from: 'fam'};
        const com = best(coms.filter(p => score(p).d <= 6)); if (com) return {...com, from: 'com'};
        const any = best(cands); return any ? {...any, from: 'far'} : null;
    }
    /** ➗ un lieu posé sur une ligne (beaucoup d'événements au même endroit) : la part de son poids comptée du côté sud / ouest pour que
     *  chaque part fasse juste 1 / k (sinon un gros village sur la ligne fausse les parts) */
    function fracs(P, axis, V, K) { const W = P.reduce((t, p) => t + (p.w ?? 1), 0); return V.map((v, n) => { let below = 0, on = 0; P.forEach(p => { const w = p.w ?? 1; if (Math.abs(p[axis] - v) < 1e-12) on += w; else if (p[axis] < v) below += w; }); return on ? clamp(((n + 1) / K * W - below) / on, 0, 1) : .5; }); }
    /** ➗ la part d'un point dans la case i d'un axe coupé par les lignes V (F : fracs) */
    function memb(V, x, i, F) { let k = 0, on = -1; V.forEach((v, n) => { if (Math.abs(x - v) < 1e-12) on = n; else if (x > v) k++; }); if (on < 0) return k === i ? 1 : 0; const f = F ? F[on] : .5; return i === on ? f : i === on + 1 ? 1 - f : 0; }
    /** 🌫 la force de la couleur selon le nombre de personnes : de presque rien (1) à pleine (nFull et plus), en racine */
    const alphaOf = (n, nFull) => (n > 0 ? clamp(.1 + .9 * Math.sqrt(Math.min(1, n / Math.max(1, nFull))), .1, 1) : 0);
    /** 🌫 le chiffre d'une zone : un taux (moyenne de 0 / 1), une moyenne ou une médiane */
    const MEASURES = [['infant', 'Mortalité avant 1 an', '%', 'rate'], ['sign', 'Savait signer', '%', 'rate'], ['marriage', 'Âge moyen au mariage', 'ans', 'mean'], ['longevity', 'Longévité (âge médian au décès)', 'ans', 'median']];
    const measureOf = k => MEASURES.find(m => m[0] === k) || MEASURES[0];
    function zoneStat(vals, how) { const v = vals.filter(Number.isFinite), n = v.length; if (!n) return {n: 0, v: NaN}; return {n, v: how === 'median' ? median(v) : v.reduce((s, x) => s + x, 0) / n}; }
    /** ↗ l'écart d'une zone entre deux périodes : en nombre (c2 − c1) ou en part de la famille (points de %) */
    const shiftOf = (c1, c2, T1, T2, mode) => (mode === 'share' ? ((T2 ? c2 / T2 : 0) - (T1 ? c1 / T1 : 0)) * 100 : c2 - c1);
    /** les siècles où il y a des événements (débuts : 1600, 1700…) */
    const centuries = P => [...new Set(P.filter(p => p.y !== null).map(p => Math.floor(p.y / 100) * 100))].sort((a, b) => a - b);

    /* ═════════ Les zones : départements, régions, pays (fonds de l'app) ou carrés ═════════ */
    const ZB = {dep: 'fr-departements', reg: 'fr-regions', pays: 'monde-50m'};
    const LVLS = [['dep', 'Les départements (France)'], ['reg', 'Les régions (France)'], ['pays', 'Les pays'], ['grid', 'Des carrés de même taille']];
    const lvlOf = o => (LVLS.some(x => x[0] === o.lvl) ? o.lvl : 'dep');
    const normDep = z => { const s = String(z ?? '').trim().toUpperCase(); return /^\d$/.test(s) ? '0' + s : /^(\d\d|2A|2B|97\d)$/.test(s) ? s : ''; };
    /** la zone d'un point → {k, name, lon, lat, z | cell} (null : hors des zones) */
    function zoner(lvl, P, cellKm = 25) {
        if (lvl === 'grid') {
            const lat0 = P.length ? P.reduce((s, p) => s + p.lat, 0) / P.length : 46, dlat = cellKm / KMD, dlon = cellKm / (KMD * Math.cos(lat0 * RAD));
            const f = p => { const i = Math.floor(p.lon / dlon), j = Math.floor(p.lat / dlat); return {k: `g${i}|${j}`, name: '', lon: (i + .5) * dlon, lat: (j + .5) * dlat, cell: [i * dlon, j * dlat, (i + 1) * dlon, (j + 1) * dlat]}; };
            f.at = (lon, lat) => f({lon, lat}); return f;
        }
        const base = GC.loaded(ZB[lvl]); if (!base) { const f = () => null; f.at = () => null; return f; }
        const byId = new Map(base.zones.map(z => [String(z.id), z])), memo = new Map();
        const wrap = z => { if (!z) return null; const lb = Array.isArray(z.label) && Number.isFinite(z.label[0]) ? z.label : [(z.bbox[0] + z.bbox[2]) / 2, (z.bbox[1] + z.bbox[3]) / 2]; return {k: String(z.id), z, name: String(z.name || z.id), lon: lb[0], lat: lb[1]}; };
        const at = (lon, lat) => { const k = `${Math.round(lon * 50)}|${Math.round(lat * 50)}`; if (memo.has(k)) return memo.get(k); let z = null; try { z = GC.zoneAt(base, lon, lat); } catch (_) { z = null; } memo.set(k, z); return z; };
        const f = p => { let z = null; if (lvl === 'dep') { const c = normDep(p.dep); if (c) z = byId.get(c) || null; } return wrap(z || at(p.lon, p.lat)); };
        f.at = (lon, lat) => wrap(at(lon, lat)); return f;
    }
    /** les points rangés par zone : Map k → {k, name, lon, lat, z | cell, list} */
    function byZone(P, zf) { const Z = new Map(); let out = 0; P.forEach(p => { const e = zf(p); if (!e) { out++; return; } let x = Z.get(e.k); if (!x) Z.set(e.k, x = {...e, list: []}); x.list.push(p); }); Z.out = out; return Z; }
    /** le tracé d'une zone (un carré : ses quatre bords, suivis point par point pour les projections courbes) */
    function zonePath(e, pr) {
        if (e.z) return KIT.ringsPath(e.z, pr);
        const [a, b, c, d] = e.cell, n = 6, pts = []; for (let i = 0; i <= n; i++) pts.push([a + (c - a) * i / n, b]); for (let i = 1; i <= n; i++) pts.push([c, b + (d - b) * i / n]); for (let i = 1; i <= n; i++) pts.push([c - (c - a) * i / n, d]); for (let i = 1; i < n; i++) pts.push([a, d - (d - b) * i / n]);
        let s = ''; pts.forEach(([lon, lat]) => { const [x, y] = pr.p(lon, lat); if (Number.isFinite(x)) s += (s ? 'L' : 'M') + r1(x) + ' ' + r1(y); }); return s ? s + 'Z' : '';
    }
    /** le nom d'une zone (un carré : le lieu de la famille, la commune, ou les coordonnées de son centre) */
    const zName = (spec, e, P) => e.name || nameAt(spec, e.lon, e.lat, P);

    /* ═════════ Les petits outils de dessin ═════════ */
    const wrapLines = (s, w, size) => HB.wrapText(s, Math.max(40, w - 16), size);
    /** une carte sans assez de données : le fond, et le message (coupé à la largeur : rien ne déborde à 390 px) */
    function empty2(kind, spec, W, fs, msg, box = null) {
        const b = box || boxFor(spec, []).box, F = frameFor(spec, W, b); if (F.wait) return F.wait;
        const s = clamp(fs, 10, 15), L = wrapLines(i18n(msg), F.w, s), y0 = F.h / 2 - (L.length - 1) * s * .65;
        const txt = L.map((l, i) => T(F.w / 2, y0 + i * s * 1.3, l, {anchor: 'middle', size: s, weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)'})).join('');
        return {h: F.h, svg: `<g class="cx-map cx-empty" data-cx-kind="${kind}" data-cx-empty="1">${F.open}${F.close}${credit(F)}<g class="cx11-msg">${txt}</g></g>`, geo: F.geo, legend: [], desc: i18n(msg)};
    }
    const deg = v => `${fmt(Math.round(v * 10) / 10)}°`;
    const pct = v => `${fmt(v >= 10 ? Math.round(v) : Math.round(v * 10) / 10)} %`;
    const signed = (v, mode) => { const a = mode === 'share' ? Math.round(v * 10) / 10 : Math.round(v); return `${a > 0 ? '+' : a < 0 ? '−' : '±'}${fmt(Math.abs(a))}${mode === 'share' ? ' ' + i18n('pt') : ''}`; };
    /** une ligne sur la carte qui suit un parallèle (lat) ou un méridien (lon), de bord à bord de la boîte */
    function geoLine(pr, box, axis, v) { let d = ''; for (let i = 0; i <= 40; i++) { const t = i / 40, lon = axis === 'lon' ? v : box[0] + (box[2] - box[0]) * t, lat = axis === 'lon' ? box[1] + (box[3] - box[1]) * t : v, [x, y] = pr.p(lon, lat); if (Number.isFinite(x)) d += (d ? 'L' : 'M') + r1(x) + ' ' + r1(y); } return d; }
    const listAnd = L => (L.length <= 1 ? L[0] || '' : `${L.slice(0, -1).join(', ')} ${i18n('et')} ${L[L.length - 1]}`);
    const pcLine = (a, b) => `<small class="ui-hint cx11-pc">✓ ${esc(i18n(a))} · ✗ ${esc(i18n(b))}</small>`;
    /** « ✓ avantage · ✗ inconvénient » du choix en cours d'un réglage (map : valeur → [avantage, inconvénient]) */
    const PC = (k, map, def = '') => C(k + 'Pc', '', 'html', {src: false, html: s => { let v = s.o?.[k]; if (v === undefined || v === '' || v === null) v = def; if (typeof v === 'boolean') v = v ? '1' : '0'; const x = map[String(v)] || map['*'] || map[String(def)]; return x ? pcLine(x[0], x[1]) : ''; }});
    const ADV = C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false});
    const advd = list => list.map(o => ({...o, when: s => !!s.o?.adv && (!o.when || o.when(s))}));

    /* ═════════════════════════ ➗ Les lignes de partage ═════════════════════════ */
    const PARTS = {half: 2, third: 3, quart: 4};
    const MIN_SPLIT = 6;
    const filterPop = (spec, P) => { const sn = fold(spec.o?.surname || ''); return sn ? P.filter(p => fold(p.surname) === sn) : P; };
    const centAt = (o, Cs) => { const y = Number.isFinite(o.__year) ? o.__year : num(o.at); const c = Math.floor(y / 100) * 100; return Cs.includes(c) ? c : Cs[Cs.length - 1]; };
    function splitlines(spec, W, fs) {
        const o = spec.o || {}, all = filterPop(spec, ptsOf(spec)), K = PARTS[o.parts] || 2, Cs = centuries(all), bySc = !!o.bySiecle && Cs.length >= 1, at = bySc ? centAt(o, Cs) : null;
        if (!all.length) return empty2('splitlines', spec, W, fs, ptsOf(spec).length ? 'Personne de ce nom parmi les événements situés : choisis un autre nom dans les réglages.' : 'Prends les événements de ta famille (« Depuis l’app ») : il faut des lieux placés sur la carte.');
        const P0 = bySc ? all.filter(p => p.y !== null && p.y >= at && p.y < at + 100) : all, wOf = P => (o.once ? group(P).map(g => ({...g, w: 1})) : P.map(p => ({lon: p.lon, lat: p.lat, w: 1, name: p.name})));
        const {box} = boxFor(spec, all), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        if (P0.length < MIN_SPLIT) return empty2('splitlines', spec, W, fs, i18n('Trop peu de données : {n} pour {when}. Il en faut au moins {min} pour tracer des lignes de partage honnêtes.', {n: pl(P0.length, 'événement situé', 'événements situés'), when: bySc ? siecle(at) : i18n('ce choix'), min: String(MIN_SPLIT)}), box);
        const PW = wOf(P0), L = splitLines(PW, K), pr = F.pr, cLine = color(o.cLine, '#c2185b'), cProf = color(o.cProf, '#1d1d1f'), lw = clamp(F.w / 260, 1.8, 3.4);
        let svg = `<g data-c2-total="${P0.length}" data-cx-parts="${K}" data-cx-lon="${L.lon.map(v => r2(v * 100) / 100).join(',')}" data-cx-lat="${L.lat.map(v => r2(v * 100) / 100).join(',')}"${bySc ? ` data-cx-at="${at}"` : ''}></g>${F.open}`;
        // les points : ceux du siècle en couleur, les autres en gris
        if (o.showPts !== false) { if (bySc) svg += dots(F, all.filter(p => !(p.y !== null && p.y >= at && p.y < at + 100)), '#b5bac4'); svg += dots(F, P0, color(o.ptColor, '#2f6fed'), clamp(F.w / 300, 1.6, 3.2)); }
        // les autres siècles : leurs lignes du milieu, fines et en pointillés
        if (bySc && o.ghosts !== false) Cs.filter(c => c !== at).forEach(c => { const Q = wOf(all.filter(p => p.y !== null && p.y >= c && p.y < c + 100)); if (Q.length < MIN_SPLIT) return; const M = splitLines(Q, 2), lab = String(Math.floor(c / 100) + 1) + 'e';
            svg += `<g class="cx11-ghost" data-cx-c="${c}"><path d="${geoLine(pr, box, 'lat', M.lat[0])}" fill="none" stroke="${cLine}" stroke-width="${r2(lw * .5)}" stroke-dasharray="4 4" stroke-opacity=".55"/><path d="${geoLine(pr, box, 'lon', M.lon[0])}" fill="none" stroke="${cLine}" stroke-width="${r2(lw * .5)}" stroke-dasharray="4 4" stroke-opacity=".55"/>`;
            const [gx, gy] = pr.p(M.lon[0], M.lat[0]); if (Number.isFinite(gx)) svg += T(gx + 4, gy - 6, lab, {size: clamp(fs * .7, 8, 11), weight: 700, fill: cLine, halo: 'rgba(255,255,255,.85)'}); svg += '</g>'; });
        // 📊 les deux profils, en bordure (bas : d'ouest en est ; droite : du nord au sud)
        const ph = clamp(F.h * .13, 26, 80), pw = clamp(F.w * .11, 24, 80), nb = Math.round(clamp(F.w / 14, 18, 60)), bx = new Array(nb).fill(0), by = new Array(nb).fill(0);
        PW.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x)) return; bx[clamp(Math.floor(x / F.w * nb), 0, nb - 1)] += p.w; by[clamp(Math.floor(y / F.h * nb), 0, nb - 1)] += p.w; });
        if (o.profiles !== false) { const mx = Math.max(1, ...bx, ...by), cw = F.w / nb, ch = F.h / nb; let d1 = '', d2 = '';
            bx.forEach((v, i) => { if (v) { const hh = v / mx * (ph - 4); d1 += `M${r1(i * cw + .5)} ${r1(F.h)}h${r2(cw - 1)}v${r2(-hh)}h${r2(-(cw - 1))}z`; } });
            by.forEach((v, i) => { if (v) { const ww = v / mx * (pw - 4); d2 += `M${r1(F.w)} ${r1(i * ch + .5)}v${r2(ch - 1)}h${r2(-ww)}v${r2(-(ch - 1))}z`; } });
            svg += `<g class="cx11-prof"><rect x="0" y="${r1(F.h - ph)}" width="${r1(F.w)}" height="${r1(ph)}" fill="#ffffff" fill-opacity=".55"/><rect x="${r1(F.w - pw)}" y="0" width="${r1(pw)}" height="${r1(F.h)}" fill="#ffffff" fill-opacity=".55"/><path d="${d1}${d2}" fill="${cProf}" fill-opacity=".72"/></g>`; }
        // les lignes, d'un bord à l'autre
        const HALF = K === 2, fr = (i, n) => (n === 2 ? '½' : n === 3 ? ['⅓', '⅔'][i] : ['¼', '½', '¾'][i]);
        L.lat.forEach((v, i) => { const d = geoLine(pr, box, 'lat', v), [, y] = pr.p((box[0] + box[2]) / 2, v); svg += `<g class="cx11-line" data-cx-axis="lat" data-cx-v="${r2(v * 100) / 100}"><path d="${d}" fill="none" stroke="#ffffff" stroke-width="${r2(lw + 2.4)}"/><path d="${d}" fill="none" stroke="${cLine}" stroke-width="${r2(lw)}"/>${Number.isFinite(y) ? T(6, y - lw - clamp(fs * .95, 10, 15), HALF ? `${i18n('½ au nord · ½ au sud')} — ${deg(v)}` : `${fr(i, K)} — ${deg(v)}`, {size: clamp(fs * .8, 9, 13), weight: 700, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)'}) : ''}</g>`; });
        L.lon.forEach((v, i) => { const d = geoLine(pr, box, 'lon', v), [x] = pr.p(v, (box[1] + box[3]) / 2); svg += `<g class="cx11-line" data-cx-axis="lon" data-cx-v="${r2(v * 100) / 100}"><path d="${d}" fill="none" stroke="#ffffff" stroke-width="${r2(lw + 2.4)}"/><path d="${d}" fill="none" stroke="${cLine}" stroke-width="${r2(lw)}"/>${Number.isFinite(x) ? T(x + lw + 4, 14 + i * clamp(fs * 1.1, 11, 16), HALF ? `${i18n('½ à l’ouest · ½ à l’est')} — ${deg(v)}` : `${fr(i, K)} — ${deg(v)}`, {size: clamp(fs * .8, 9, 13), weight: 700, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)', anchor: x > F.w * .6 ? 'end' : 'start'}) : ''}</g>`; });
        // en moitiés : la part de chaque coin
        // la part d'une case entre les lignes (un lieu posé sur une ligne : partagé pour que chaque part fasse 1 / k)
        const FX = fracs(PW, 'lon', L.lon, K), FY = fracs(PW, 'lat', L.lat, K);
        const cellShare = (lon, lat) => { const i = L.lon.filter(v => lon > v).length, j = L.lat.filter(v => lat > v).length; let s = 0; PW.forEach(p => { s += p.w * memb(L.lon, p.lon, i, FX) * memb(L.lat, p.lat, j, FY); }); const t = PW.reduce((a, p) => a + p.w, 0) || 1; return {share: s / t * 100, n: s, i, j}; };
        if (HALF) { const [cx, cy] = pr.p(L.lon[0], L.lat[0]); if (Number.isFinite(cx)) [[-1, -1, 'nw'], [1, -1, 'ne'], [-1, 1, 'sw'], [1, 1, 'se']].forEach(([sx, sy, k]) => {
            const lon = L.lon[0] + sx * 1e-6, lat = L.lat[0] - sy * 1e-6, c = cellShare(lon, lat), tx = clamp(cx + sx * clamp(F.w * .12, 30, 90), 20, F.w - pw - 20), ty = clamp(cy + sy * clamp(F.h * .1, 22, 70), 20, F.h - ph - 10);
            svg += `<g class="cx11-quad" data-cx-q="${k}" data-cx-share="${r1(c.share)}">${T(tx, ty, pct(c.share), {anchor: 'middle', size: clamp(fs * 1.05, 11, 17), weight: 800, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)'})}</g>`; }); }
        svg += F.close + credit(F);
        // la phrase : la ligne, et le lieu le plus près d'elle (lieux de la famille, sinon communes de l'app : rien d'Internet)
        const cands = [...(Array.isArray(spec.famPl) ? spec.famPl.map(p => ({lat: num(p[0]), lon: num(p[1]), name: str(p[2], 80)})) : []), ...group(all).map(g => ({lat: g.lat, lon: g.lon, name: g.name}))].filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
        const comBase = GC.loaded('fr-communes'), coms = comBase && KIT.inFrance(box) ? comBase.zones.filter(z => !z.old && !z.outre && Array.isArray(z.label) && z.label[0] >= box[0] && z.label[0] <= box[2] && z.label[1] >= box[1] && z.label[1] <= box[3]).map(z => ({lon: z.label[0], lat: z.label[1], name: z.name})) : [];
        const midLon = wq(PW.map(p => ({v: p.lon, w: p.w})), .5), midLat = wq(PW.map(p => ({v: p.lat, w: p.w})), .5), atLat = v => nearLine(cands, 'lat', v, midLon, coms)?.name || '—', atLon = v => nearLine(cands, 'lon', v, midLat, coms)?.name || '—';
        let phrase = K === 2 ? i18n('La moitié de la famille vivait au sud d’une ligne passant par {lat} de latitude, à peu près à la hauteur de {x}, et la moitié à l’ouest d’une ligne passant par {lon} de longitude, à peu près à la hauteur de {y}.', {lat: deg(L.lat[0]), x: atLat(L.lat[0]), lon: deg(L.lon[0]), y: atLon(L.lon[0])})
            : K === 3 ? i18n('Un tiers de la famille vivait au nord d’une ligne passant par {a} de latitude (à peu près à la hauteur de {x}), un tiers au sud d’une ligne passant par {b} (à peu près à la hauteur de {y}).', {a: deg(L.lat[1]), x: atLat(L.lat[1]), b: deg(L.lat[0]), y: atLat(L.lat[0])})
                : i18n('Un quart de la famille vivait au nord d’une ligne passant par {a} de latitude (à peu près à la hauteur de {x}), un quart au sud d’une ligne passant par {b} (à peu près à la hauteur de {y}) ; la moitié de chaque côté de {c} ({z}).', {a: deg(L.lat[2]), x: atLat(L.lat[2]), b: deg(L.lat[0]), y: atLat(L.lat[0]), c: deg(L.lat[1]), z: atLat(L.lat[1])});
        if (bySc) { phrase = `${siecle(at)} — ${phrase}`; const ok = Cs.filter(c => all.filter(p => p.y !== null && p.y >= c && p.y < c + 100).length >= MIN_SPLIT);
            if (ok.length >= 2) { const m = c => splitLines(wOf(all.filter(p => p.y !== null && p.y >= c && p.y < c + 100)), 2), a = m(ok[0]), b = m(ok[ok.length - 1]), dy = (b.lat[0] - a.lat[0]) * KMD;
                if (Math.abs(dy) >= 1) phrase += ' ' + i18n('Du {s1} au {s2}, la ligne est–ouest s’est déplacée de {km} vers le {dir}.', {s1: siecle(ok[0]), s2: siecle(ok[ok.length - 1]), km: KIT.fmtKm(Math.abs(dy)), dir: i18n(dy > 0 ? 'nord' : 'sud')}); } }
        const U = group(P0).sort((a, b) => b.w - a.w), items = U.slice(0, NN(o)).map(p => { const [x, y] = pr.p(p.lon, p.lat); return {x, y, v: p.w, lon: p.lon, lat: p.lat, name: p.name || nameAt(spec, p.lon, p.lat, all)}; });
        return finish('splitlines', spec, fs, {F, svg, items, fmtV: v => pl(v, 'événement'), rankTitle: i18n('Les {n} lieux les plus remplis', {n: String(NN(o))}), phrase, near0: all, moreSrc: [],
            title: fold(o.surname) ? i18n('Les lignes de partage du nom {n}', {n: String(o.surname).toUpperCase()}) : i18n('Les lignes de partage de la famille'), sub: i18n('{n}, coupés en {k} parts égales du nord au sud et d’ouest en est (médianes pondérées).', {n: pl(P0.length, 'événement situé', 'événements situés'), k: String(K)}),
            info: (lon, lat) => { const c = cellShare(lon, lat), north = sides(PW, 'lat', lat).above * 100, west = sides(PW, 'lon', lon).below * 100;
                return {title: nameAt(spec, lon, lat, all), lines: [i18n('Dans cette part de la carte : {p} de la famille ({n})', {p: pct(c.share), n: pl(Math.round(c.n), 'événement')}), i18n('Plus au nord que ce point : {a} · plus à l’ouest : {b}', {a: pct(north), b: pct(west)})]}; },
            attrs: ` data-cx-n="${P0.length}"`, desc: i18n('Les lignes de partage : {n}.', {n: pl(P0.length, 'événement')})});
    }

    /* ═════════════════════════ 🌫 Chiffre et confiance ═════════════════════════ */
    const mix = (st, t) => LD.core.ramp(st, t);
    function alphamap(spec, W, fs) {
        const o = spec.o || {}, m = measureOf(o.measure || spec.measure), lvl = lvlOf(o), nFull = Math.round(clamp(num(o.nFull) || 30, 3, 500)), minN = Math.round(clamp(num(o.minN) || 5, 1, 200));
        const isPct = m[2] === '%', P = ptsOf(spec).filter(p => String(p.v ?? '').trim() !== '' && Number.isFinite(num(p.v)) && (m[0] !== 'longevity' || o.kids !== false || num(p.v) >= 5));
        if (!P.length) return empty2('alphamap', spec, W, fs, 'Prends une mesure de ta famille (« Depuis l’app ») : décès avant 1 an, signatures, âges au mariage ou âges au décès.');
        if (spec.measure && measureOf(spec.measure)[0] !== m[0]) return empty2('alphamap', spec, W, fs, i18n('Ces valeurs sont celles de « {a} » : pour « {b} », reprends « Depuis l’app » avec cette mesure.', {a: i18n(measureOf(spec.measure)[1]), b: i18n(m[1])}));
        if (lvl !== 'grid') { const w0 = GC.needBases(spec, W, [ZB[lvl]]); if (w0) return w0; }
        const zf = zoner(lvl, P, num(o.cellKm) || 25), Z = byZone(P, zf), zs = [...Z.values()].map(e => ({...e, ...zoneStat(e.list.map(p => num(p.v)), m[3])}));
        const {box} = boxFor(spec, P), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        if (!zs.length) return empty2('alphamap', spec, W, fs, 'Aucun lieu dans ces zones : choisis « Des carrés de même taille » ou un autre découpage.', box);
        const sure = zs.filter(e => e.n >= minN), ref = sure.length >= 2 ? sure : zs, lo = Math.min(...ref.map(e => e.v)), hi = Math.max(...ref.map(e => e.v)), st = [color(o.c0, '#1c7ed6'), color(o.c1, '#ae3ec9'), color(o.c2, '#e03131')].map(KIT.hexRgb);
        const tOf = v => (hi > lo ? clamp((v - lo) / (hi - lo), 0, 1) : .5), colOf = v => `rgb(${mix(st, tOf(v)).join(',')})`, fv = v => (isPct ? pct(v * 100) : `${fmt(Math.round(v * 10) / 10)} ${i18n('ans')}`);
        let svg = `<g data-c2-total="${P.length}" data-cx-zones="${zs.length}" data-cx-out="${Z.out}"></g>${F.open}<g class="cx11-zones">`;
        zs.sort((a, b) => a.n - b.n).forEach(e => { const d = zonePath(e, F.pr); if (!d) return; const a = alphaOf(e.n, nFull);
            svg += `<path class="cx11-az" d="${d}" fill="${colOf(e.v)}" fill-opacity="${r2(a)}" stroke="#000000" stroke-width=".7" stroke-opacity=".55" fill-rule="evenodd" data-cx-n="${e.n}" data-cx-a="${r2(a)}" data-cx-v="${r2(isPct ? e.v * 100 : e.v)}"><title>${esc(`${zName(spec, e, P)} : ${fv(e.v)} · ${pl(e.n, 'personne')}${e.n < minN ? ' · ' + i18n('trop peu : à lire avec prudence') : ''}`)}</title></path>`; });
        svg += '</g>';
        if (o.showVal !== false) zs.filter(e => e.n >= minN).forEach(e => { const [x, y] = F.pr.p(e.lon, e.lat); if (Number.isFinite(x)) svg += T(x, y + clamp(fs * 1.1, 12, 18), isPct ? pct(e.v * 100) : fmt(Math.round(e.v)), {anchor: 'middle', size: clamp(fs * .72, 8, 12), weight: 700, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'}); });
        svg += F.close + credit(F);
        // la légende en carré : le chiffre (lignes, du bas en haut) × le nombre de personnes (colonnes)
        const s = clamp(fs * 1.7, 16, 26), lx = 4, ly = F.h + clamp(fs * 2.2, 22, 32), ns = [Math.max(1, Math.round(nFull / 9)), Math.max(2, Math.round(nFull / 3)), nFull], vs = [lo + (hi - lo) / 6, (lo + hi) / 2, hi - (hi - lo) / 6], tc = '#555555', ts = clamp(fs * .72, 8, 11);
        let leg = `<g class="cx11-legend" data-cx-legend="3x3">${T(lx, F.h + clamp(fs, 10, 14), i18n('Couleur : {m} · force : nombre de personnes', {m: i18n(m[1]).toLowerCase()}), {size: clamp(fs * .8, 9, 12), weight: 700})}`;
        vs.forEach((v, r) => ns.forEach((n, c) => { leg += `<rect class="cx11-leg" x="${r1(lx + c * s)}" y="${r1(ly + (2 - r) * s)}" width="${r1(s)}" height="${r1(s)}" fill="${colOf(v)}" fill-opacity="${r2(alphaOf(n, nFull))}" stroke="#000000" stroke-width=".8" data-cx-a="${r2(alphaOf(n, nFull))}"/>`; }));
        vs.forEach((v, r) => { leg += T(lx + 3 * s + 6, ly + (2 - r) * s + s / 2, fv(v), {size: ts, fill: tc}); });
        ns.forEach((n, c) => { leg += T(lx + c * s + s / 2, ly + 3 * s + ts * .9, (c === 2 ? '≥' : '≈') + n, {size: ts, anchor: 'middle', fill: tc}); });
        leg += T(lx, ly + 3 * s + ts * 2.3, i18n('chiffre ↑ · nombre de personnes →'), {size: ts, fill: tc}) + '</g>';
        const legH = ly - F.h + 3 * s + ts * 2.3 + 8;
        const best = [...sure].sort((a, b) => b.v - a.v), few = zs.filter(e => e.n < minN).length;
        const items = best.slice(0, NN(o)).map(e => { const [x, y] = F.pr.p(e.lon, e.lat); return {x, y, v: e.v, lon: e.lon, lat: e.lat, name: zName(spec, e, P)}; });
        const phrase = best.length ? i18n('{name} a le chiffre le plus haut : {v}, sur {n}. {k} zones sur {t} reposent sur moins de {min} personnes : elles restent pâles.', {name: zName(spec, best[0], P), v: fv(best[0].v), n: pl(best[0].n, 'personne'), k: String(few), t: String(zs.length), min: String(minN)})
            : i18n('Aucune zone n’a au moins {min} personnes : tout reste pâle, ces chiffres ne disent pas grand-chose.', {min: String(minN)});
        const info = (lon, lat) => { const hit = zf.at(lon, lat), e = hit ? Z.get(hit.k) : null; if (!e) return {title: hit ? zName(spec, hit, P) : nameAt(spec, lon, lat, P), lines: [i18n('Personne de la famille ici pour cette mesure.')]};
            const st2 = zoneStat(e.list.map(p => num(p.v)), m[3]); return {title: zName(spec, e, P), lines: [`${i18n(m[1])} : ${fv(st2.v)}`, i18n('Sur {n} (force de la couleur : {a} %)', {n: pl(st2.n, 'personne'), a: String(Math.round(alphaOf(st2.n, nFull) * 100))}), ...(st2.n < minN ? [i18n('trop peu : à lire avec prudence')] : [])]}; };
        return finish('alphamap', spec, fs, {F, svg, extra: leg, extraH: legH, items, fmtV: fv, rankTitle: i18n('Les {n} zones au chiffre le plus haut', {n: String(NN(o))}), phrase, near0: P, info,
            valueAt: (lon, lat) => { const hit = zf.at(lon, lat), e = hit ? Z.get(hit.k) : null; return e ? {v: zoneStat(e.list.map(p => num(p.v)), m[3]).v, name: zName(spec, e, P)} : {v: undefined, name: ''}; },
            title: i18n('Chiffre et confiance : {m}', {m: i18n(m[1]).toLowerCase()}), sub: i18n('Les zones pâles reposent sur trop peu de personnes ; pleine couleur à partir de {n}.', {n: pl(nFull, 'personne')}),
            attrs: ` data-cx-measure="${m[0]}" data-cx-lvl="${lvl}" data-cx-few="${few}"`, desc: i18n('Chiffre et confiance : {n} zones.', {n: String(zs.length)})});
    }

    /* ═════════════════════════ ↗ Les glissements ═════════════════════════ */
    /** les deux périodes : celles choisies, sinon le premier et le dernier tiers des années (arrondis à la décennie) */
    function periods(o, P) {
        const ys = P.map(p => p.y).filter(y => y !== null); if (!ys.length) return null;
        const y0 = Math.min(...ys), y1 = Math.max(...ys), span = Math.max(10, y1 - y0), third = Math.max(10, Math.round(span / 3 / 10) * 10), d = v => Math.floor(v / 10) * 10;
        const a1 = num(o.a1) || d(y0), a2 = num(o.a2) || d(y0) + third, b1 = num(o.b1) || d(y1) - third + 10, b2 = num(o.b2) || d(y1) + 10;
        return {a1: Math.min(a1, a2), a2: Math.max(a1, a2), b1: Math.min(b1, b2), b2: Math.max(b1, b2)};
    }
    const MIN_SHIFT = 3;
    function shiftmap(spec, W, fs) {
        const o = spec.o || {}, P = ptsOf(spec).filter(p => p.y !== null), lvl = lvlOf(o), mode = o.count === 'share' ? 'share' : 'n';
        if (!P.length) return empty2('shiftmap', spec, W, fs, 'Prends les événements datés de ta famille (« Depuis l’app ») : il faut des lieux et des années.');
        if (lvl !== 'grid') { const w0 = GC.needBases(spec, W, [ZB[lvl]]); if (w0) return w0; }
        const pd = periods(o, P), in1 = p => p.y >= pd.a1 && p.y < pd.a2, in2 = p => p.y >= pd.b1 && p.y < pd.b2, P1 = P.filter(in1), P2_ = P.filter(in2), w1 = `${pd.a1}–${pd.a2}`, w2 = `${pd.b1}–${pd.b2}`;
        const {box} = boxFor(spec, P), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        if (P1.length < MIN_SHIFT || P2_.length < MIN_SHIFT) return empty2('shiftmap', spec, W, fs, i18n('Trop peu d’événements dans une des deux périodes ({a} : {n1} ; {b} : {n2}). Il en faut au moins {min} dans chacune : élargis les périodes.', {a: w1, b: w2, n1: String(P1.length), n2: String(P2_.length), min: String(MIN_SHIFT)}), box);
        const zf = zoner(lvl, [...P1, ...P2_], num(o.cellKm) || 25), Z = new Map(), add = (p, k) => { const e = zf(p); if (!e) return; let x = Z.get(e.k); if (!x) Z.set(e.k, x = {...e, c1: 0, c2: 0, list: []}); x[k]++; x.list.push(p); };
        P1.forEach(p => add(p, 'c1')); P2_.forEach(p => add(p, 'c2'));
        const T1 = P1.length, T2 = P2_.length, zs = [...Z.values()].map(e => ({...e, d: shiftOf(e.c1, e.c2, T1, T2, mode)})), mxA = Math.max(1e-9, ...zs.map(e => Math.abs(e.d))), ZD = new Map(zs.map(e => [e.k, e]));
        const cUp = color(o.cUp, '#2b8a3e'), cDown = color(o.cDown, '#c92a2a'), Lmax = clamp(F.h * .14, 18, 70), sw = clamp(F.w / 220, 2, 4.5), nLab = Math.round(clamp(num(o.labels) || 5, 0, 20));
        let svg = `<g data-c2-total="${T1 + T2}" data-cx-p1="${T1}" data-cx-p2="${T2}" data-cx-zones="${zs.length}"></g>${F.open}`;
        if (o.shade !== false) { svg += '<g class="cx11-shade">'; zs.forEach(e => { if (!e.d) return; const d = zonePath(e, F.pr); if (d) svg += `<path d="${d}" fill="${e.d > 0 ? cUp : cDown}" fill-opacity="${r2(.06 + .22 * Math.abs(e.d) / mxA)}" stroke="#000000" stroke-width=".5" stroke-opacity=".4" fill-rule="evenodd"/>`; }); svg += '</g>'; }
        const order = [...zs].sort((a, b) => Math.abs(b.d) - Math.abs(a.d)), labeled = new Set(order.filter(e => e.d).slice(0, nLab).map(e => e.k));
        order.slice().reverse().forEach(e => { const [x, y] = F.pr.p(e.lon, e.lat); if (!Number.isFinite(x) || !e.d) return; const up = e.d > 0, L = Math.max(6, Lmax * Math.abs(e.d) / mxA), hd = clamp(sw * 2.6, 6, 12), hw = hd * .6, y2 = up ? y - L : y + L, c = up ? cUp : cDown, yb = up ? y2 + hd : y2 - hd;
            svg += `<g class="cx11-arrow" data-cx-zone="${esc(e.k)}" data-cx-sign="${up ? 'up' : 'down'}" data-cx-d="${r2(e.d)}" data-cx-c1="${e.c1}" data-cx-c2="${e.c2}"><line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(x)}" y2="${r1(yb)}" stroke="#ffffff" stroke-width="${r2(sw + 2)}"/><line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(x)}" y2="${r1(yb)}" stroke="${c}" stroke-width="${r2(sw)}"/><path d="M${r1(x)} ${r1(y2)}L${r1(x - hw)} ${r1(yb)}L${r1(x + hw)} ${r1(yb)}Z" fill="${c}" stroke="#ffffff" stroke-width=".8"/><title>${esc(`${zName(spec, e, P)} : ${w1} ${e.c1} → ${w2} ${e.c2} (${signed(e.d, mode)})`)}</title></g>`;
            if (labeled.has(e.k)) svg += `<g class="cx11-alab">${T(x + hw + 4, up ? y - L * .5 : y + L * .5, `${zName(spec, e, P)} ${signed(e.d, mode)}`, {size: clamp(fs * .78, 9, 13), weight: 700, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)', anchor: x > F.w * .7 ? 'end' : 'start'})}</g>`; });
        svg += F.close + credit(F);
        const gain = order.filter(e => e.d > 0), loss = order.filter(e => e.d < 0), pick = L => L.slice(0, 2).filter((e, i) => i === 0 || Math.abs(e.d) >= Math.abs(L[0].d) * .4).map(e => zName(spec, e, P));
        const A_ = pick(loss), B_ = pick(gain), vv = {p1: w1, p2: w2, a: listAnd(A_), b: listAnd(B_)};
        const phrase = A_.length && B_.length ? i18n('De {p1} à {p2} : la famille quitte {a} pour {b}.', vv) : B_.length ? i18n('De {p1} à {p2} : la famille gagne {b}, sans reculer nulle part.', vv) : A_.length ? i18n('De {p1} à {p2} : la famille recule, surtout à {a}.', vv) : i18n('De {p1} à {p2} : rien ne bouge d’une zone à l’autre.', vv);
        const items = order.filter(e => e.d).slice(0, NN(o)).map(e => { const [x, y] = F.pr.p(e.lon, e.lat); return {x, y, v: e.d, lon: e.lon, lat: e.lat, name: zName(spec, e, P)}; });
        const lh = clamp(fs * 1.2, 14, 19), ts = clamp(fs * .78, 9, 12); let leg = '<g class="cx11-legend">';
        [[cUp, '↑', 'Plus d’événements de la famille qu’en {p}'], [cDown, '↓', 'Moins d’événements de la famille qu’en {p}']].forEach(([c, a, l], i) => { const y = F.h + 6 + i * lh + lh / 2; leg += T(4, y, a, {size: lh * .9, weight: 800, fill: c}) + T(lh + 4, y, i18n(l, {p: w1}), {size: ts}); });
        leg += T(4, F.h + 6 + 2 * lh + lh / 2, mode === 'share' ? i18n('Longueur : l’écart de part de la famille (en points de %).') : i18n('Longueur : l’écart en nombre d’événements.'), {size: ts, fill: '#555555'}) + '</g>';
        const info = (lon, lat) => { const hit = zf.at(lon, lat), e = hit ? ZD.get(hit.k) : null; if (!e) return {title: hit ? zName(spec, hit, P) : nameAt(spec, lon, lat, P), lines: [i18n('Aucun événement de la famille ici pendant ces deux périodes.')]};
            return {title: zName(spec, e, P), lines: [`${w1} : ${pl(e.c1, 'événement')} (${pct(T1 ? e.c1 / T1 * 100 : 0)})`, `${w2} : ${pl(e.c2, 'événement')} (${pct(T2 ? e.c2 / T2 * 100 : 0)})`, i18n('Écart : {d}', {d: signed(e.d, mode)})]}; };
        return finish('shiftmap', spec, fs, {F, svg, extra: leg, extraH: 3 * lh + 12, items, fmtV: v => signed(v, mode), rankTitle: i18n('Les {n} plus grands glissements', {n: String(NN(o))}), phrase, near0: P, info,
            valueAt: (lon, lat) => { const hit = zf.at(lon, lat), e = hit ? ZD.get(hit.k) : null; return e ? {v: e.d, name: zName(spec, e, P)} : {v: undefined, name: ''}; },
            title: i18n('Les glissements : de {p1} à {p2}', {p1: w1, p2: w2}), sub: i18n('{a} puis {b} ; une flèche par zone.', {a: pl(T1, 'événement'), b: pl(T2, 'événement')}),
            attrs: ` data-cx-up="${gain.length}" data-cx-down="${loss.length}" data-cx-mode="${mode}"`, desc: i18n('Les glissements de {p1} à {p2}.', {p1: w1, p2: w2})});
    }
    const core = {wq, splitLines, sides, memb, fracs, nearLine, alphaOf, zoneStat, shiftOf, centuries, periods, zoner, MEASURES};

    /* ═════════ « Depuis l'app » ═════════ */
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    const plc = (r, id) => { const p = r.places?.[id]; return p && Number.isFinite(Number(p[2])) && Number.isFinite(Number(p[3])) ? {name: String(p[0] || ''), dep: String(p[1] || ''), lat: p[2], lon: p[3]} : null; };
    const nameField = () => `<label>${esc(i18n('Un seul nom de famille (facultatif)'))}<input data-cq="sname" autocomplete="off" maxlength="60" placeholder="${esc(i18n('ex. MAZAUD'))}"></label>`;
    const evBind = (box, io) => bindGo(box, async () => {
        const r = await A().api('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences', pop: val(box, 'pop') || 'all', root: startId()}); if (r.error) throw new Error(r.error);
        const s = io.spec(); s.rows = (r.rows || []).map(([, id, d, , surname, side]) => { const p = plc(r, id); return p ? {...p, year: String(P2.H.yearOf(d) ?? ''), surname: String(surname || ''), side: String(side || '')} : null; }).filter(Boolean);
        if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu placé pour ce choix.'));
        const sn = str(val(box, 'sname'), 60).toUpperCase(), extra = {};
        if (box.querySelector('[data-cq="sname"]')) { if (sn && !s.rows.some(x => fold(x.surname) === fold(sn))) throw new Error(i18n('Aucun événement situé pour le nom {n}.', {n: sn})); extra.surname = sn; }
        await withCtx(io, s, extra); return pl(s.rows.length, 'événement');
    });
    const FROM = {
        splitlines: {html: () => pane('➗ Les événements de ta famille', 'Les naissances, mariages, décès et résidences situés. Jamais un vivant ni une fiche confidentielle.', sel('pop', 'Qui', POP) + nameField()), bind: evBind},
        shiftmap: {html: () => pane('↗ Les événements datés de ta famille', 'Les naissances, mariages, décès et résidences datés et situés ; les deux périodes se choisissent dans les réglages. Jamais un vivant ni une fiche confidentielle.', sel('pop', 'Qui', POP)), bind: evBind},
        alphamap: {html: () => pane('🌫 Une mesure', 'Une valeur par personne, à son lieu. Jamais un vivant ni une fiche confidentielle.', sel('measure', 'Mesure', MEASURES.map(m => [m[0], m[1]]), 'infant') + sel('pop', 'Qui', POP)),
            bind: (box, io) => bindGo(box, async () => {
                const m = measureOf(val(box, 'measure')), q = {pop: val(box, 'pop') || 'all', root: startId()}; let rows = [], r;
                // les mêmes calculs que ⏳ longévité, ✍️ signatures et ⚑ zones à part : âges au décès (cartes_plus5), signatures, âges au mariage (cartes_plus7)
                if (m[0] === 'infant' || m[0] === 'longevity') { r = await A().api('cartes_plus5', {what: 'ages', ...q}); rows = (r.rows || []).map(([, dpl, bpl, , , age]) => ({id: m[0] === 'infant' ? bpl || dpl : dpl || bpl, v: m[0] === 'infant' ? (num(age) < 1 ? 1 : 0) : num(age)})); }
                else if (m[0] === 'sign') { r = await A().api('cartes_plus5', {what: 'signers', ...q}); rows = (r.rows || []).filter(x => x[3] !== null).map(([, id, , sg]) => ({id, v: Number(sg) ? 1 : 0})); }
                else { r = await A().api('cartes_plus7', {what: 'attr', attr: 'marriage', ...q}); rows = (r.rows || []).map(([, id, , v]) => ({id, v: num(v)})); }
                if (r.error) throw new Error(r.error);
                const s = io.spec(); s.measure = m[0]; s.rows = rows.map(x => { const p = plc(r, x.id); return p ? {...p, v: String(x.v)} : null; }).filter(Boolean);
                if (!s.rows.length) throw new Error(i18n('Aucune valeur avec un lieu placé pour cette mesure.')); await withCtx(io, s, {measure: m[0]}); return pl(s.rows.length, 'valeur');
            })},
    };

    /* ═════════ Les exemples (familles inventées : MAZAUD, LACOMBE, DURAND, VALOMBRE ; communes réelles) ═════════ */
    const PL = [['Tulle', 45.2694, 1.768, '19'], ['Naves', 45.3118, 1.7521, '19'], ['Meymac', 45.5361, 2.1464, '19'], ['Ussel', 45.5481, 2.3097, '19'], ['Brive-la-Gaillarde', 45.1589, 1.5331, '19'], ['Guéret', 46.1711, 1.8714, '23'], ['Aubusson', 45.9569, 2.1683, '23'],
        ['Bourganeuf', 45.9533, 1.7558, '23'], ['Limoges', 45.8336, 1.2611, '87'], ['Clermont-Ferrand', 45.7772, 3.087, '63'], ['Paris', 48.8566, 2.3522, '75'], ['Lyon', 45.764, 4.8357, '69'], ['Bordeaux', 44.8378, -0.5792, '33'], ['Aurillac', 44.9264, 2.4396, '15']];
    const NAMES = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
    const famPl = () => PL.map(([n, lat, lon]) => [lat, lon, n]);
    const saved = kind => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v[kind] === 'object' && !Array.isArray(v[kind]) ? v[kind] : {}; } catch (_) { return {}; } };
    const S0 = (kind, extra) => ({famPl: famPl(), srcs: [{label: i18n('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE'), url: ''}], ...extra, o: {...(extra.o || {}), ...saved(kind)}});
    /** des événements de 1660 à 1950 : la Creuse d'abord, puis Paris, Lyon, Limoges */
    const evSample = (seed = 5) => { const rnd = rnd0(seed), out = []; for (let i = 0; i < 260; i++) { const y = 1660 + Math.floor(i * 1.12), late = (y - 1660) / 290;
        const pool = late < .45 ? [5, 6, 7, 5, 6, 0, 1, 8, 2] : late < .75 ? [5, 6, 0, 8, 8, 9, 10, 1, 2, 3, 4] : [10, 10, 11, 10, 8, 11, 4, 0, 12, 5, 9], p = PL[pool[Math.floor(rnd() * pool.length)]];
        out.push({name: p[0], lat: String(p[1]), lon: String(p[2]), dep: p[3], year: String(y), surname: NAMES[Math.floor(rnd() * 4)], side: ['p', 'm'][i % 2]}); } return out; };
    const SAMPLES = {
        splitlines: () => S0('splitlines', {rows: evSample(5), o: {hbLoupe: false}}),
        shiftmap: () => S0('shiftmap', {rows: evSample(7), o: {a1: 1750, a2: 1800, b1: 1850, b2: 1900, hbLoupe: false}}),
        alphamap: () => { const rnd = rnd0(9), rows = []; [[0, 70, .27], [1, 40, .27], [2, 25, .3], [5, 30, .1], [6, 12, .12], [8, 9, .2], [9, 6, .06], [13, 20, .34], [10, 2, .5], [11, 3, 0], [12, 1, 1]].forEach(([i, n, rate]) => { const p = PL[i]; for (let k = 0; k < n; k++) rows.push({name: p[0], lat: String(p[1]), lon: String(p[2]), dep: p[3], v: String(rnd() < rate ? 1 : 0)}); });
            return S0('alphamap', {measure: 'infant', rows, o: {measure: 'infant', hbLoupe: false}}); },
    };

    /* ═════════ Les réglages : simples d'abord, puis ⚙️ Réglages avancés ▸ ═════════ */
    const LVL = C('lvl', 'Zones', 'select', {choices: LVLS});
    const LVL_PC = PC('lvl', {dep: ['des zones connues de tous', 'leurs tailles très différentes'], reg: ['peu de zones, des chiffres plus solides', 'les détails disparaissent'], pays: ['pour une famille qui a voyagé', 'trop grossier pour un seul pays'], grid: ['toutes les zones ont la même taille', 'les carrés ne portent pas de nom connu']}, 'dep');
    const CELL = C('cellKm', 'Taille des carrés', 'select', {choices: [['25', '25 km'], ['10', '10 km'], ['50', '50 km'], ['100', '100 km']], when: s => lvlOf(s.o || {}) === 'grid'});
    const tailAdv = top => [ZONE, C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND}), ...tail(top).filter(x => x.k !== 'zoneColor')];
    const OPTS = {
        splitlines: [REC, C('parts', 'Couper en', 'select', {choices: [['half', 'Deux moitiés'], ['third', 'Trois tiers'], ['quart', 'Quatre quarts']]}),
            PC('parts', {half: ['se lit en une seconde, comme une affiche', 'ne dit rien des petits foyers isolés'], third: ['montre le centre et les deux bords', 'trois lignes de plus à lire'], quart: ['le détail : un quart au nord, un quart au sud', 'chargé sur une petite carte']}, 'half'),
            C('bySiecle', 'Siècle par siècle (avec ▶)', 'check', {def: false}), PC('bySiecle', {0: ['toute l’histoire en une fois', 'les déménagements s’annulent'], 1: ['on voit les lignes bouger', 'moins d’événements par siècle']}, false),
            C('surname', 'Un seul nom', 'select', {groups: s => [[i18n('Noms'), [['', i18n('Tous les noms')], ...[...new Set(ptsOf(s).map(p => String(p.surname || '').toUpperCase()).filter(Boolean))].sort().slice(0, 300).map(n => [n, n])]]], search: 'Chercher un nom…', choices: [['', 'Tous les noms']]}),
            PC('surname', {'': ['toute la famille', 'les grandes branches cachent les petites'], '*': ['une seule branche, bien visible', 'moins d’événements : des lignes moins sûres']}, ''), ADV,
            ...advd([C('once', 'Chaque lieu compte une fois', 'check', {def: false}), PC('once', {0: ['les gros villages pèsent leur poids', 'un seul lieu très rempli tire la ligne'], 1: ['montre l’étendue de la famille', 'un hameau compte autant qu’une ville']}, false),
                C('profiles', 'Profils en bordure (bas et droite)', 'check', {def: true}), PC('profiles', {1: ['on voit où la famille se tasse', 'prend un peu de place sur la carte'], 0: ['la carte entière', 'on ne voit plus les tassements']}, true),
                C('ghosts', 'Les autres siècles en pointillés', 'check', {def: true, when: s => !!s.o?.bySiecle}),
                C('cLine', 'Couleur des lignes', 'color', {def: '#c2185b'}), C('cProf', 'Couleur des profils', 'color', {def: '#1d1d1f'}), C('showPts', 'Montrer les événements', 'check', {def: true}), C('ptColor', 'Couleur des événements', 'color', {def: '#2f6fed', when: s => s.o?.showPts !== false}),
                ...tailAdv('Classement « les 5 lieux les plus remplis »')])],
        alphamap: [REC, C('measure', 'Le chiffre', 'select', {choices: MEASURES.map(m => [m[0], m[1]])}),
            PC('measure', {infant: ['dit la dureté d’une époque', 'beaucoup de bébés morts sans acte'], sign: ['une trace de l’école', 'seulement les actes où la signature est notée'], marriage: ['dit quand on fondait une famille', 'il faut la naissance et le mariage datés'], longevity: ['la médiane : peu sensible aux extrêmes', 'les enfants morts tirent l’âge vers le bas']}, 'infant'),
            LVL, LVL_PC, CELL, C('nFull', 'Pleine couleur à partir de', 'range', {unit: 'pers.', min: 5, max: 200, step: 5, def: 30}), PC('nFull', {30: ['un taux sur 30 personnes tient à peu près', 'les petites zones restent pâles']}, 30), ADV,
            ...advd([C('minN', 'Écrit sur la carte à partir de', 'range', {unit: 'pers.', min: 1, max: 50, step: 1, def: 5}), PC('minN', {5: ['seulement les chiffres assez solides', 'les petites zones n’ont pas de chiffre écrit']}, 5),
                C('kids', 'Longévité : compter les enfants morts jeunes', 'check', {def: true, when: s => (s.measure || s.o?.measure) === 'longevity'}),
                C('showVal', 'Écrire le chiffre dans les zones', 'check', {def: true}), C('c0', 'Couleur des chiffres bas', 'color', {def: '#1c7ed6'}), C('c1', 'Couleur du milieu', 'color', {def: '#ae3ec9'}), C('c2', 'Couleur des chiffres hauts', 'color', {def: '#e03131'}),
                ...tailAdv('Classement « les 5 zones au chiffre le plus haut »')])],
        shiftmap: [REC, C('a1', 'Période 1 : de (année, vide = automatique)', 'number', {min: 1000, max: 2100}), C('a2', 'Période 1 : à', 'number', {min: 1000, max: 2100}), C('b1', 'Période 2 : de', 'number', {min: 1000, max: 2100}), C('b2', 'Période 2 : à', 'number', {min: 1000, max: 2100}),
            C('count', 'Compter', 'select', {choices: [['n', 'En nombre d’événements'], ['share', 'En part de la famille']]}), PC('count', {n: ['les vrais chiffres', 'une famille qui grandit monte partout'], share: ['corrige une famille qui grandit', 'une part qui baisse n’est pas un départ']}, 'n'),
            LVL, LVL_PC, CELL, ADV,
            ...advd([C('labels', 'Flèches nommées', 'range', {min: 0, max: 20, step: 1, def: 5}), PC('labels', {5: ['on lit les grands mouvements', 'les petites flèches restent sans nom']}, 5), C('shade', 'Teinter les zones', 'check', {def: true}),
                C('cUp', 'Couleur de « plus »', 'color', {def: '#2b8a3e'}), C('cDown', 'Couleur de « moins »', 'color', {def: '#c92a2a'}), ...tailAdv('Classement « les 5 plus grands glissements »')])],
    };
    const STYLE_KEYS = ['parts', 'once', 'profiles', 'ghosts', 'cLine', 'cProf', 'showPts', 'ptColor', 'lvl', 'cellKm', 'nFull', 'minN', 'showVal', 'c0', 'c1', 'c2', 'count', 'labels', 'shade', 'cUp', 'cDown', 'hbLoupe', 'hbTop', 'hbPhrase', 'hbPoster', 'hbDark', 'hbZoom', 'hbTopN'];

    /* ═════════ Avant de dessiner, après ═════════ */
    async function resolve(spec) {
        const s = await resolve10(spec), o = s.o || {};
        if (s.kind === 'splitlines') { const b = boxFor(s, ptsOf(s)).box; if (KIT.inFrance(b)) await GC.load('fr-communes').catch(() => {}); }
        if (s.kind !== 'splitlines' && lvlOf(o) !== 'grid') await GC.load(ZB[lvlOf(o)]).catch(() => {});
        return s;
    }
    /** ➗ ▶ et le curseur des siècles */
    function centBar(prev, api) {
        const b = bar(prev, 'cx11-anim'); if (!b) return; b.dataset.kind = 'splitlines'; b._api = api;
        const s = api.spec(), Cs = centuries(filterPop(s, ptsOf(s))); if (!s.o?.bySiecle || Cs.length < 2) { clearInterval(b._t); b._t = 0; b.innerHTML = ''; return; }
        if (!b.querySelector('[data-cx-play]')) {
            b.innerHTML = `<button type="button" class="button small secondary" data-cx-play aria-pressed="false">▶ ${esc(i18n('Lecture'))}</button><label class="cx-year cx-dec">${esc(i18n('Siècle'))} <input type="range" data-cx-cent min="0" max="0" step="1" value="0" aria-label="${esc(i18n('Siècle'))}"><output data-cx-centout></output></label>`;
            const go = i => { const s2 = b._api.spec(), C2 = centuries(filterPop(s2, ptsOf(s2))); if (C2.length) b._api.set({at: C2[(i + C2.length) % C2.length]}); };
            b.addEventListener('input', e => { if (e.target.matches('[data-cx-cent]')) { clearInterval(b._t); b._t = 0; go(Number(e.target.value)); } });
            b.addEventListener('click', e => { const pb = e.target.closest('[data-cx-play]'); if (!pb) return; if (b._t) { clearInterval(b._t); b._t = 0; } else b._t = setInterval(() => { if (!b.isConnected) { clearInterval(b._t); return; } go(Number(b.querySelector('[data-cx-cent]').value) + 1); }, 1200);
                pb.setAttribute('aria-pressed', String(!!b._t)); pb.textContent = b._t ? `⏸ ${i18n('Pause')}` : `▶ ${i18n('Lecture')}`; });
        }
        const at = centAt(s.o || {}, Cs), r = b.querySelector('[data-cx-cent]'); r.max = String(Cs.length - 1); r.value = String(Math.max(0, Cs.indexOf(at))); b.querySelector('[data-cx-centout]').textContent = siecle(at);
    }
    /* 📐 Améliorer dans l'atelier de mise en page : le dessin (tel qu'il est montré) dans une page, avec le titre et la phrase */
    const b64 = s => btoa(unescape(encodeURIComponent(s)));
    async function toLayout(svg, spec) {
        const Kit = ext.layoutKit; if (!Kit?.openEditor) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; }
        const title = str(spec?.o?.hbTitle, 200) || i18n(KINDS[spec?.kind]?.[1] || 'Carte'), th = (Kit.THEMES || [])[0], doc = Kit.themeDoc(th, ''); doc.title = title;
        const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg) || [0, 100, 80], ratio = Number(m[2]) / Number(m[1]) || .8, w = 150, h = Math.min(220, w * ratio), x = 30;
        doc.pages = [{id: Kit.nid ? Kit.nid('p') : 'p1', master: doc.masters?.[0]?.id || 'A', items: [Kit.textItem({x, y: 25, w, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: i18n('Titre')}),
            Kit.shapeItem('frame', {x, y: 45, w, h, src: 'data:image/svg+xml;base64,' + b64(svg), srcName: title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Dessin')})]}];
        await Kit.openEditor({id: 0, name: title, doc}); return true;
    }
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-cx11-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.cx11Layout = '1'; b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const svg = dlg.querySelector('[data-dg-preview] svg')?.outerHTML || DR.svg(api.spec()); toLayout(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
        // seulement pour ces trois cartes : caché quand la fenêtre passe à une autre sorte
        new MutationObserver(() => { b.hidden = !dlg.querySelector('[data-dg-preview] [data-cx-kind="splitlines"], [data-dg-preview] [data-cx-kind="alphamap"], [data-dg-preview] [data-cx-kind="shiftmap"]'); }).observe(prev, {childList: true, subtree: false});
    }
    const afterDraw = kind => (prev, api) => {
        P2.H.afterDraw(prev, api); HB.bind(prev, api);
        if (kind === 'splitlines') centBar(prev, api);
        try { layoutButton(prev, api); } catch (_) {}
        if (kiosk()) return; // 💾 les derniers choix d'allure (Réglages enregistrés)
        try { const o = api.spec().o || {}, keep = {}; STYLE_KEYS.forEach(k => { if (o[k] !== undefined && o[k] !== '') keep[k] = o[k]; }); const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; all[kind] = keep; localStorage.setItem(LS_KEY, JSON.stringify(all)); } catch (_) {}
    };

    /* ═════════ Rangées dans « Cartes » ═════════ */
    const EVGRID = [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('year', 'Année'), C('surname', 'Nom de famille')]}];
    const KINDS = {
        splitlines: ['➗', 'Les lignes de partage (où la famille se coupe en deux)', splitlines, EVGRID],
        alphamap: ['🌫', 'Chiffre et confiance (la couleur pâlit quand il y a peu de personnes)', alphamap, [{key: 'rows', label: 'Les valeurs (une par personne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('v', 'Valeur (0 ou 1 pour un taux)', 'number'), C('dep', 'Département')]}]],
        shiftmap: ['↗', 'Les glissements (plus ou moins d’événements d’une période à l’autre)', shiftmap, [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('year', 'Année'), C('dep', 'Département')]}]],
    };
    Object.entries(KINDS).forEach(([k, [icon, label, fn, grids]]) => P2.add(k, {icon, label, render: GC.remember(fn), noLegend: true, resolve, afterDraw: afterDraw(k), multi: false, multiWhy: 'Une seule donnée à la fois.',
        grids, options: OPTS[k], sample: SAMPLES[k], fromApp: FROM[k], describe: spec => i18n('{t} : {n}.', {t: i18n(label), n: pl(ptsOf(spec).length, 'ligne')})}));

    if (typeof document !== 'undefined') {
        const css = `.cx11-pc{display:block;margin:-2px 0 8px;line-height:1.35;overflow-wrap:anywhere;color:var(--muted,#555)}
.cx11-anim{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;border:2px solid var(--ink,#111);border-radius:0;box-shadow:4px 4px 0 var(--blue,#2b59c3);padding:6px 8px;background:var(--white,#fff);max-width:100%;box-sizing:border-box}
.cx11-anim:empty{display:none}.cx11-anim .button{border-radius:0}.cx11-anim .cx-dec{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%}.cx11-anim .cx-dec input{min-width:0;flex:1 1 120px}
[data-cx11-layout]{border-radius:0}
[data-theme="dark"] .cx11-anim{background:var(--card-bg,#1c1f24)}[data-theme="dark"] .cx11-pc{color:var(--muted,#aab0c0)}`;
        const put = () => { if (document.getElementById('cx11-css') || !document.head) return; const st = document.createElement('style'); st.id = 'cx11-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    /* « Graphique » : des points de départ tout prêts dans « Depuis l'app », comme les autres cartes */
    const POPSET = POP.map(([k, l]) => [l, {'[data-cq="pop"]': k}]);
    const PRESETS = {splitlines: POPSET, shiftmap: POPSET, alphamap: MEASURES.map(([k, l]) => [l, {'[data-cq="measure"]': k, '[data-cq="pop"]': 'all'}])};
    const presets = () => { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v.map(([l, set]) => [i18n(l), set]); }); };
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);
    ext.diagramCartesPlus11 = {core, KINDS: Object.keys(KINDS), ptsOf, toLayout};
})();
