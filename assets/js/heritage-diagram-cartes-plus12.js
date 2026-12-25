/* LCNDA — 🗺️ Cartes complexes (vague 12), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes (maquette validée :
 * docs/design/lignes-de-partage.html, sections 2 et 3). Mêmes outils que les vagues 10 et 11 (ext.diagramCartesComplexes.kit, et
 * ext.diagramCartesPlus11.kit : réglages d'allure, ▶ par siècle, 📐 atelier), mêmes données (cartes_plus7&what=events : lieu, année,
 * nom, côté père / mère ; jamais un vivant ni une fiche confidentielle, filtrés par le serveur) :
 *  👨‍👩 sidesline — La frontière entre les deux côtés : la droite qui sépare le mieux les lieux du côté paternel de ceux du côté maternel
 *                   (balayage des angles, degré par degré, et du meilleur seuil pour chacun : la droite qui classe bien le plus
 *                   d'événements) ; « Le côté paternel vivait surtout au nord-est d'une ligne Limoges – Tulle ; 82 % des lieux sont du
 *                   bon côté. » ; siècle par siècle avec ▶ ;
 *  ⭕ halfcircle  — Le cercle de la moitié : autour du centre de gravité de la famille (le barycentre de la vague 10), le plus petit cercle
 *                   centré qui contient la moitié des événements (médiane pondérée des distances) ; rayon en km, lieu le plus proche
 *                   du centre ; siècle par siècle avec ▶ (les autres siècles en pointillés) ;
 *  🌍 humanline   — Où vit l'humanité : la ligne qui coupe toute l'humanité en deux (nord–sud, est–ouest ou les deux ; moitiés, tiers,
 *                   quarts), année par année de 1975 à 2030 (pas de 5 ans) ; la ligne de la famille en pointillé (« Ta famille vivait
 *                   21° plus au nord que l'humanité ») ; les mêmes allures que « Les lignes de partage » ; la source sous la carte (↗).
 *                   Données : assets/data/geo/population-monde.json.gz (GHS-POP R2023A, Commission européenne, Centre commun de
 *                   recherche — CC BY 4.0), fabriqué par scripts/population-monde/build.py (.github/workflows/population-monde.yml),
 *                   en grille de 0,5° ; absent : la carte le dit et propose de le télécharger (🗂 Données, pack « geo »).
 * Réglages : spec.o, simples d'abord puis « ⚙️ Réglages avancés ▸ » ; les derniers choix d'allure dans « genealogie-cartes-plus11 ».
 * Essai : tests/test-lignes-partage-zones.js. API : LCNDA_EXT.diagramCartesPlus12 = {core, KINDS, loadPop, POP_URL}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, HB = ext.mapHabillage, LD = ext.diagramLoinDe, CXM = ext.diagramCartesComplexes, P11 = ext.diagramCartesPlus11;
    if (!P2 || !HB || !LD?.kit || !CXM?.kit || !P11?.kit) return;
    const {T, esc, num, clamp, r1, r2, fmt, str, C, pl, REC, i18n, A, GC, color, pane, siecle, fold, sel} = P2.H;
    const {finish, boxFor, frameFor, credit, group, dots, nameAt, NN, bar} = CXM.kit;
    const K11 = P11.kit, {wq, splitLines, centuries, centAt, filterPop, empty2, geoLine, deg, pct, PC, ADV, advd, evBind, POP, nameField, S0, evSample, LOOK_OPTS, LOOK_ADV, LOOK_KEYS, STYLE_KEYS, partCols, refLines, nightBg, glow, endPcts, afterDraw, resolve: resolve11, centBar, LAYOUT_KINDS, CENT_KINDS, POPSET} = K11;
    const ptsOf = CXM.ptsOf, KIT = LD.kit, hav = LD.core.hav, RAD = Math.PI / 180, KMD = 111.195, kiosk = HB.kiosk;
    const MIN_SIDE = 3, MIN_EV = 6;

    /* ═════════════════════════ Les calculs (aussi pour les essais : core) ═════════════════════════ */
    /** 👨‍👩 la droite qui sépare le mieux deux groupes de lieux pesés G = [{lon, lat, a, b}] (a : côté père, b : côté mère) :
     *  pour chaque angle (pas de 1°), le meilleur seuil le long de la normale ; → {theta, c, dir, acc, lon0, lat0, n} (acc : part bien classée, 0..1) */
    function bestLine(G, step = 1) {
        const W = G.reduce((t, g) => t + g.a + g.b, 0), A0 = G.reduce((t, g) => t + g.a, 0); if (!W || !A0 || A0 === W) return null;
        const lat0 = G.reduce((t, g) => t + g.lat * (g.a + g.b), 0) / W, lon0 = G.reduce((t, g) => t + g.lon * (g.a + g.b), 0) / W, k = Math.cos(lat0 * RAD);
        const XY = G.map(g => ({x: (g.lon - lon0) * k * KMD, y: (g.lat - lat0) * KMD, a: g.a, b: g.b}));
        let best = null;
        for (let deg0 = 0; deg0 < 180; deg0 += step) {
            const th = deg0 * RAD, cs = Math.cos(th), sn = Math.sin(th), L = XY.map(p => ({t: p.x * cs + p.y * sn, a: p.a, b: p.b})).sort((u, v) => u.t - v.t);
            // seuil avant le i-ième : à gauche (t < c) a1 + b1, à droite le reste ; « a à droite » : (A0 − a1) + b1 ; « a à gauche » : a1 + (B0 − b1)
            let a1 = 0, b1 = 0; const B0 = W - A0;
            for (let i = 0; i <= L.length; i++) {
                if (i > 0 && i < L.length && L[i].t - L[i - 1].t < 1e-9) { a1 += L[i].a; b1 += L[i].b; continue; }
                const c = i === 0 ? L[0].t - 1 : i === L.length ? L[L.length - 1].t + 1 : (L[i - 1].t + L[i].t) / 2;
                const right = (A0 - a1) + b1, left = a1 + (B0 - b1);
                if (!best || right > best.ok + 1e-9) best = {ok: right, theta: deg0, c, dir: 1};
                if (left > best.ok + 1e-9) best = {ok: left, theta: deg0, c, dir: -1};
                if (i < L.length) { a1 += L[i].a; b1 += L[i].b; }
            }
        }
        return {...best, acc: best.ok / W, lon0, lat0, n: W, k};
    }
    /** un point de la droite (s : km le long d'elle) → [lon, lat] */
    function linePoint(B, s) { const th = B.theta * RAD, nx = Math.cos(th), ny = Math.sin(th), x = B.c * nx - s * ny, y = B.c * ny + s * nx; return [B.lon0 + x / (B.k * KMD), B.lat0 + y / KMD]; }
    /** le côté (1 : côté de « a ») d'un lieu par rapport à la droite */
    function sideOf(B, lon, lat) { const th = B.theta * RAD, t = (lon - B.lon0) * B.k * KMD * Math.cos(th) + (lat - B.lat0) * KMD * Math.sin(th); return (t - B.c) * B.dir > 0 ? 1 : 0; }
    /** la direction (vers le côté de « a ») en 8 points : 0 = nord, 1 = nord-est… */
    const dir8 = B => { const th = B.theta * RAD, ex = Math.cos(th) * B.dir, ny = Math.sin(th) * B.dir, ang = (Math.atan2(ex, ny) / RAD + 360) % 360; return Math.round(ang / 45) % 8; };
    const DIR_L = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'];
    /** ⭕ le centre de gravité (pondéré) et le rayon (km) du plus petit cercle centré qui contient la moitié du poids */
    function halfCircle(P, q = .5) { const b = CXM.core.bary(P); if (!b) return null; const r = wq(P.map(p => ({v: hav(b.lon, b.lat, p.lon, p.lat), w: p.w ?? 1})), q); return {lon: b.lon, lat: b.lat, r, n: b.n}; }
    /** un cercle de r km autour d'un point (72 sommets, sur la sphère) */
    function ring(lon, lat, km, n = 72) { const d = km / 6371.0088, p1 = lat * RAD, l1 = lon * RAD, out = []; for (let i = 0; i <= n; i++) { const b = i / n * 2 * Math.PI, p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b)); out.push([(l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))) / RAD, p2 / RAD]); } return out; }
    /** « de Tulle », « d'Ussel » (pour le français ; les autres langues traduisent les deux phrases de la même façon) */
    const vowel = s => /^[aeiouyhàâäéèêëîïôöûüœæ]/i.test(String(s || '').trim());
    const core = {bestLine, linePoint, sideOf, dir8, halfCircle, ring, humanLines: null};

    /* ═════════ Les petits outils ═════════ */
    const pathOf = (pr, pts) => { let d = ''; pts.forEach(([lon, lat]) => { const [x, y] = pr.p(lon, lat); if (Number.isFinite(x)) d += (d ? 'L' : 'M') + r1(x) + ' ' + r1(y); }); return d; };
    const inCent = (p, c) => p.y !== null && p.y >= c && p.y < c + 100;
    const look = o => { const NIGHT = !!o.night; return {NIGHT, ink: NIGHT ? '#eef1f6' : '#1d1d1f', halo: NIGHT ? 'rgba(7,11,20,.88)' : 'rgba(255,255,255,.9)', haloLine: NIGHT ? '#070b14' : '#ffffff'}; };
    /** les lieux de la famille (pour nommer) : lieux réunis avec leur nom */
    const famNames = (spec, all) => [...(Array.isArray(spec.famPl) ? spec.famPl.map(p => ({lat: num(p[0]), lon: num(p[1]), name: str(p[2], 80)})) : []), ...group(all).map(g => ({lat: g.lat, lon: g.lon, name: g.name}))].filter(p => p.name && Number.isFinite(p.lat) && Number.isFinite(p.lon));
    const nearestName = (cands, lon, lat) => { let b = null; cands.forEach(p => { const d = hav(lon, lat, p.lon, p.lat); if (!b || d < b.d) b = {d, name: p.name}; }); return b; };

    /* ═════════════════════════ 👨‍👩 La frontière entre les deux côtés ═════════════════════════ */
    function sidesGroups(P) { const m = new Map(); P.forEach(p => { if (p.side !== 'p' && p.side !== 'm') return; const k = `${r2(p.lon * 50)}|${r2(p.lat * 50)}`; let g = m.get(k); if (!g) m.set(k, g = {lon: p.lon, lat: p.lat, a: 0, b: 0, name: p.name}); if (p.side === 'p') g.a++; else g.b++; }); return [...m.values()]; }
    function sidesline(spec, W, fs) {
        const o = spec.o || {}, all = filterPop(spec, ptsOf(spec)), Cs = centuries(all), bySc = !!o.bySiecle && Cs.length >= 1, at = bySc ? centAt(o, Cs) : null;
        if (!all.length) return empty2('sidesline', spec, W, fs, 'Prends les événements de ta famille (« Depuis l’app ») : il faut des lieux placés et le côté (père ou mère) de chaque personne.');
        const P0 = bySc ? all.filter(p => inCent(p, at)) : all, G = sidesGroups(P0), nP = G.reduce((t, g) => t + g.a, 0), nM = G.reduce((t, g) => t + g.b, 0);
        const {box} = boxFor(spec, all), F = frameFor(spec, W, box); if (F.wait) return F.wait;
        if (nP < MIN_SIDE || nM < MIN_SIDE) return empty2('sidesline', spec, W, fs, i18n('Trop peu de lieux d’un côté ({p} côté père, {m} côté mère pour {when}) : il en faut au moins {min} de chaque côté.', {p: String(nP), m: String(nM), when: bySc ? siecle(at) : i18n('ce choix'), min: String(MIN_SIDE)}), box);
        const B = bestLine(G), pr = F.pr, {NIGHT, ink, halo, haloLine} = look(o), cP = color(o.cP, '#1864ab'), cM = color(o.cM, '#d9480f'), lw = clamp(F.w / 260, 1.8, 3.4), cL = NIGHT && !o.cLine ? '#ffffff' : color(o.cLine, '#1d1d1f');
        const span = Math.max(4000, (box[2] - box[0]) * KMD * 2 + (box[3] - box[1]) * KMD * 2), Ln = Array.from({length: 81}, (_, i) => linePoint(B, -span + 2 * span * i / 80));
        let svg = `<g data-c2-total="${P0.length}" data-cx-acc="${r1(B.acc * 100)}" data-cx-theta="${B.theta}" data-cx-dir="${dir8(B)}"${bySc ? ` data-cx-at="${at}"` : ''}></g>${F.open}`;
        if (NIGHT) svg += nightBg(F);
        if (o.refs) svg += refLines(o, pr, box, F, fs, NIGHT);
        // les autres siècles : leur frontière en pointillés
        if (bySc && o.ghosts !== false) Cs.filter(c => c !== at).forEach(c => { const Gc = sidesGroups(all.filter(p => inCent(p, c))); if (Gc.reduce((t, g) => t + g.a, 0) < MIN_SIDE || Gc.reduce((t, g) => t + g.b, 0) < MIN_SIDE) return; const Bc = bestLine(Gc);
            svg += `<path class="cx12-ghost" data-cx-c="${c}" d="${pathOf(pr, Array.from({length: 41}, (_, i) => linePoint(Bc, -span + 2 * span * i / 40)))}" fill="none" stroke="${cL}" stroke-width="${r2(lw * .5)}" stroke-dasharray="4 4" stroke-opacity=".5"/>`; });
        // la moitié « côté père » de la carte, à peine teintée
        if (o.shade !== false) { const far = span * 3, th = B.theta * RAD, nx = Math.cos(th) * B.dir, ny = Math.sin(th) * B.dir, off = (x, y) => [B.lon0 + x / (B.k * KMD), B.lat0 + y / KMD];
            const a = linePoint(B, -span), b = linePoint(B, span), toXY = ([lon, lat]) => [(lon - B.lon0) * B.k * KMD, (lat - B.lat0) * KMD], A2 = toXY(a), B2 = toXY(b);
            const poly = [a, ...Array.from({length: 20}, (_, i) => linePoint(B, -span + 2 * span * (i + 1) / 21)), b, off(B2[0] + nx * far, B2[1] + ny * far), off(A2[0] + nx * far, A2[1] + ny * far)];
            svg += `<path class="cx12-shade" d="${pathOf(pr, poly)}Z" fill="${cP}" fill-opacity="${NIGHT ? .14 : .08}"/>`; }
        // les lieux : bleu côté père, orange côté mère (les deux : violet)
        if (o.showPts !== false) { if (NIGHT) svg += glow(F, G.map(g => ({...g, w: g.a + g.b})), g => (g.a && g.b ? '#b197fc' : g.a ? cP : cM));
            else { const sz = clamp(F.w / 300, 1.6, 3.2); svg += `<g data-cx-side="p">${dots(F, G.filter(g => g.a && !g.b), cP, sz)}</g><g data-cx-side="m">${dots(F, G.filter(g => g.b && !g.a), cM, sz)}</g><g data-cx-side="b">${dots(F, G.filter(g => g.a && g.b), '#7048e8', sz)}</g>`; } }
        const d = pathOf(pr, Ln); svg += `<g class="cx12-line"><path d="${d}" fill="none" stroke="${haloLine}" stroke-width="${r2(lw + 2.4)}"/><path d="${d}" fill="none" stroke="${cL}" stroke-width="${r2(lw)}"/></g>`;
        // les deux côtés écrits de part et d'autre, au milieu de la ligne
        const mid = linePoint(B, 0), th = B.theta * RAD, nx = Math.cos(th) * B.dir, ny = Math.sin(th) * B.dir, step = clamp((box[3] - box[1]) * KMD * .12, 8, 400);
        const lab = (x, y, t, c) => { const [px, py] = pr.p(mid[0] + x / (B.k * KMD), mid[1] + y / KMD); return Number.isFinite(px) ? T(clamp(px, 40, F.w - 40), clamp(py, 16, F.h - 8), t, {anchor: 'middle', size: clamp(fs * .9, 10, 14), weight: 800, fill: c, halo}) : ''; };
        svg += `<g class="cx12-sides">${lab(nx * step, ny * step, i18n('côté père'), cP)}${lab(-nx * step, -ny * step, i18n('côté mère'), cM)}</g>`;
        svg += F.close + credit(F);
        // la phrase : la direction, deux lieux sur la ligne (les lieux de la famille les plus près), la part bien classée
        const cands = famNames(spec, all), XY = G.map(g => ({s: -(g.lon - B.lon0) * B.k * KMD * Math.sin(th) + (g.lat - B.lat0) * KMD * Math.cos(th), w: g.a + g.b})), s1 = wq(XY.map(x => ({v: x.s, w: x.w})), .15), s2 = wq(XY.map(x => ({v: x.s, w: x.w})), .85);
        const n1 = nearestName(cands, ...linePoint(B, s1)), n2 = nearestName(cands, ...linePoint(B, s2)), where = n1 && n2 && n1.name !== n2.name ? `${n1.name} – ${n2.name}` : n1?.name || '—';
        let phrase = i18n('Le côté paternel vivait surtout {dir} d’une ligne {a} ; {p} des lieux sont du bon côté.', {dir: i18n(DIR_L[dir8(B)]), a: where, p: pct(B.acc * 100)});
        if (B.acc < .62) phrase += ' ' + i18n('Les deux côtés sont très mêlés : cette ligne ne sépare pas grand-chose.');
        if (bySc) phrase = `${siecle(at)} — ${phrase}`;
        const items = G.slice().sort((a, b) => (b.a + b.b) - (a.a + a.b)).slice(0, NN(o)).map(g => { const [x, y] = pr.p(g.lon, g.lat); return {x, y, v: g.a + g.b, lon: g.lon, lat: g.lat, name: g.name || nameAt(spec, g.lon, g.lat, all)}; });
        return finish('sidesline', spec, fs, {F, svg, items, fmtV: v => pl(v, 'événement'), rankTitle: i18n('Les {n} lieux les plus remplis', {n: String(NN(o))}), phrase, near0: all,
            title: i18n('La frontière entre les deux côtés'), sub: i18n('{p} côté père, {m} côté mère : la ligne droite qui les sépare le mieux.', {p: pl(nP, 'événement'), m: pl(nM, 'événement')}),
            info: (lon, lat) => ({title: nameAt(spec, lon, lat, all), lines: [i18n(sideOf(B, lon, lat) ? 'Ici : plutôt le côté du père' : 'Ici : plutôt le côté de la mère')]}),
            attrs: ` data-cx-n="${P0.length}"`, desc: i18n('La frontière entre les deux côtés : {p} bien classés.', {p: pct(B.acc * 100)})});
    }

    /* ═════════════════════════ ⭕ Le cercle de la moitié ═════════════════════════ */
    function centreName(spec, all, lon, lat) {
        const com = GC.loaded('fr-communes'); if (com && GC.zoneAt) { try { const z = GC.zoneAt(com, lon, lat); if (z?.name) return z.name; } catch (_) {} }
        return nearestName(famNames(spec, all), lon, lat)?.name || `${fmt(Math.round(lat * 100) / 100)}, ${fmt(Math.round(lon * 100) / 100)}`;
    }
    function halfcircle(spec, W, fs) {
        const o = spec.o || {}, all = filterPop(spec, ptsOf(spec)), Cs = centuries(all), bySc = !!o.bySiecle && Cs.length >= 1, at = bySc ? centAt(o, Cs) : null, q = clamp((num(o.share) || 50) / 100, .1, .95);
        if (!all.length) return empty2('halfcircle', spec, W, fs, 'Prends les événements de ta famille (« Depuis l’app ») : il faut des lieux placés sur la carte.');
        const P0 = bySc ? all.filter(p => inCent(p, at)) : all;
        const H = P0.length >= MIN_EV ? halfCircle(P0, q) : null, {box: b0} = boxFor(spec, all);
        // la boîte : les lieux, et le cercle en entier
        let box = b0; if (H && !(spec.o?.frame)) { const R = ring(H.lon, H.lat, H.r * 1.08, 24); box = [Math.min(b0[0], ...R.map(p => p[0])), Math.min(b0[1], ...R.map(p => p[1])), Math.max(b0[2], ...R.map(p => p[0])), Math.max(b0[3], ...R.map(p => p[1]))]; }
        const F = frameFor(spec, W, box); if (F.wait) return F.wait;
        if (!H) return empty2('halfcircle', spec, W, fs, i18n('Trop peu de données : {n} pour {when}. Il en faut au moins {min}.', {n: pl(P0.length, 'événement situé', 'événements situés'), when: bySc ? siecle(at) : i18n('ce choix'), min: String(MIN_EV)}), box);
        const pr = F.pr, {NIGHT, ink, halo, haloLine} = look(o), cC = NIGHT && !o.cCircle ? '#ffd27a' : color(o.cCircle, '#c2185b'), lw = clamp(F.w / 260, 1.8, 3.4), one = NIGHT && !o.ptColor ? '#9fc5ff' : color(o.ptColor, '#2f6fed');
        let svg = `<g data-c2-total="${P0.length}" data-cx-r="${r1(H.r)}" data-cx-clon="${r2(H.lon * 100) / 100}" data-cx-clat="${r2(H.lat * 100) / 100}"${bySc ? ` data-cx-at="${at}"` : ''}></g>${F.open}`;
        if (NIGHT) svg += nightBg(F);
        if (o.refs) svg += refLines(o, pr, box, F, fs, NIGHT);
        const ghosts = bySc && o.ghosts !== false ? Cs.filter(c => c !== at).map(c => { const Q = all.filter(p => inCent(p, c)); return Q.length >= MIN_EV ? {c, H: halfCircle(Q, q)} : null; }).filter(Boolean) : [];
        ghosts.forEach(g => { svg += `<path class="cx12-ghost" data-cx-c="${g.c}" d="${pathOf(pr, ring(g.H.lon, g.H.lat, g.H.r))}" fill="none" stroke="${cC}" stroke-width="${r2(lw * .5)}" stroke-dasharray="4 4" stroke-opacity=".55"/>`;
            const [x, y] = pr.p(g.H.lon, g.H.lat + g.H.r / KMD); if (Number.isFinite(x)) svg += T(x, y - 3, String(Math.floor(g.c / 100) + 1) + 'e', {anchor: 'middle', size: clamp(fs * .7, 8, 11), weight: 700, fill: cC, halo}); });
        if (o.showPts !== false) { if (NIGHT) svg += glow(F, group(P0), () => one); else svg += dots(F, P0, one, clamp(F.w / 300, 1.6, 3.2)); }
        const d = pathOf(pr, ring(H.lon, H.lat, H.r)) + 'Z';
        svg += `<g class="cx12-circle"><path d="${d}" fill="${cC}" fill-opacity="${NIGHT ? .1 : .07}" stroke="${haloLine}" stroke-width="${r2(lw + 2.4)}"/><path d="${d}" fill="none" stroke="${cC}" stroke-width="${r2(lw)}"/></g>`;
        const [cx, cy] = pr.p(H.lon, H.lat); if (Number.isFinite(cx)) { const s = clamp(F.w / 90, 5, 9); svg += `<g class="cx12-centre"><path d="M${r1(cx - s)} ${r1(cy)}H${r1(cx + s)}M${r1(cx)} ${r1(cy - s)}V${r1(cy + s)}" stroke="${haloLine}" stroke-width="5"/><path d="M${r1(cx - s)} ${r1(cy)}H${r1(cx + s)}M${r1(cx)} ${r1(cy - s)}V${r1(cy + s)}" stroke="${ink}" stroke-width="2.2"/></g>`;
            const [, ty] = pr.p(H.lon, H.lat + H.r / KMD); svg += T(cx, Number.isFinite(ty) ? Math.max(14, ty - 6) : cy - 14, KIT.fmtKm(H.r), {anchor: 'middle', size: clamp(fs * .95, 10, 15), weight: 800, fill: ink, halo}); }
        svg += F.close + credit(F);
        const all0 = all, place = centreName(spec, all0, H.lon, H.lat), shareTxt = Math.round(q * 100);
        let phrase = shareTxt === 50 ? i18n(vowel(place) ? 'La moitié de la famille vivait à moins de {km} d’{lieu}.' : 'La moitié de la famille vivait à moins de {km} de {lieu}.', {km: KIT.fmtKm(H.r), lieu: place})
            : i18n('{p} de la famille vivait à moins de {km} du centre ({lieu}).', {p: pct(shareTxt), km: KIT.fmtKm(H.r), lieu: place});
        if (bySc) { phrase = `${siecle(at)} — ${phrase}`; const ok = Cs.filter(c => all.filter(p => inCent(p, c)).length >= MIN_EV);
            if (ok.length >= 2) { const a = halfCircle(all.filter(p => inCent(p, ok[0])), q), b = halfCircle(all.filter(p => inCent(p, ok[ok.length - 1])), q);
                phrase += ' ' + i18n('Du {s1} au {s2}, le cercle est passé de {a} à {b}.', {s1: siecle(ok[0]), s2: siecle(ok[ok.length - 1]), a: KIT.fmtKm(a.r), b: KIT.fmtKm(b.r)}); } }
        const U = group(P0).sort((a, b) => b.w - a.w), items = U.slice(0, NN(o)).map(p => { const [x, y] = pr.p(p.lon, p.lat); return {x, y, v: p.w, lon: p.lon, lat: p.lat, name: p.name || nameAt(spec, p.lon, p.lat, all)}; });
        return finish('halfcircle', spec, fs, {F, svg, items, fmtV: v => pl(v, 'événement'), rankTitle: i18n('Les {n} lieux les plus remplis', {n: String(NN(o))}), phrase, near0: all,
            title: i18n('Le cercle de la moitié'), sub: i18n('{n} autour du centre de gravité de la famille.', {n: pl(P0.length, 'événement situé', 'événements situés')}),
            info: (lon, lat) => { const dk = hav(H.lon, H.lat, lon, lat), inside = P0.filter(p => hav(H.lon, H.lat, p.lon, p.lat) <= dk).length; return {title: nameAt(spec, lon, lat, all), lines: [i18n('À {km} du centre : {p} de la famille vivait plus près', {km: KIT.fmtKm(dk), p: pct(inside / P0.length * 100)})]}; },
            attrs: ` data-cx-n="${P0.length}"`, desc: i18n('Le cercle de la moitié : {km}.', {km: KIT.fmtKm(H.r)})});
    }

    /* ═════════════════════════ 🌍 Où vit l'humanité ═════════════════════════ */
    const POP_URL = 'assets/data/geo/population-monde.json.gz', POP_SRC = 'https://human-settlement.emergency.copernicus.eu/ghs_pop2023.php';
    let popState = null; // {data} | {absent: true, why} | {promise}
    function checkPop(j) {
        if (!j || !Array.isArray(j.epochs) || !Array.isArray(j.cells) || !j.pop || typeof j.pop !== 'object') return null;
        const res = Number(j.res) || .5, n = j.cells.length >> 1; if (!n || res <= 0 || res > 10) return null;
        const eps = j.epochs.map(Number).filter(y => Number.isFinite(y) && Array.isArray(j.pop[y]) && j.pop[y].length === n); if (!eps.length) return null;
        return {res, n, epochs: eps, cells: j.cells, pop: j.pop, attr: String(j.attr || 'GHS-POP R2023A — Commission européenne, Centre commun de recherche (JRC)').slice(0, 400), licence: String(j.licence || 'CC BY 4.0').slice(0, 60), url: /^https:\/\//.test(String(j.url || '')) ? String(j.url).slice(0, 300) : POP_SRC, built: String(j.built || '').slice(0, 10), demo: !!j.demo, memo: new Map()};
    }
    function loadPop(force = false) {
        if (force) popState = null;
        if (popState?.data || popState?.absent) return Promise.resolve(popState); if (popState?.promise) return popState.promise;
        const p = (async () => {
            try {
                const r = await fetch(POP_URL, {credentials: 'same-origin'}); if (!r || !r.ok) return (popState = {absent: true});
                const buf = new Uint8Array(await r.arrayBuffer()); let txt;
                if (buf[0] === 0x1f && buf[1] === 0x8b) { if (typeof DecompressionStream === 'undefined') return (popState = {absent: true, why: 'gzip'}); txt = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
                else txt = new TextDecoder().decode(buf);
                const d = checkPop(JSON.parse(txt)); return (popState = d ? {data: d} : {absent: true, why: 'bad'});
            } catch (_) { return (popState = {absent: true}); }
        })();
        popState = {promise: p}; return p;
    }
    /** les cases d'une époque : [{lon, lat, w}] (le centre de chaque case) */
    function popPts(D, year) { const k = `p${year}`; if (D.memo.has(k)) return D.memo.get(k); const v = D.pop[year], out = []; for (let i = 0; i < D.n; i++) { const w = Number(v[i]) || 0; if (w > 0) out.push({lon: -180 + (D.cells[2 * i] + .5) * D.res, lat: -90 + (D.cells[2 * i + 1] + .5) * D.res, w}); } D.memo.set(k, out); return out; }
    /** ➗ les lignes de l'humanité (médianes pondérées par la population), gardées par époque et par nombre de parts */
    function humanLines(D, year, K) { const k = `l${year}|${K}`; if (D.memo.has(k)) return D.memo.get(k); const L = splitLines(popPts(D, year), K); D.memo.set(k, L); return L; }
    core.humanLines = humanLines;
    const yearOf = (o, D) => { const y = Math.round(num(o.year)); if (D.epochs.includes(y)) return y; const now = new Date().getFullYear(); return D.epochs.reduce((b, e) => (Math.abs(e - now) < Math.abs(b - now) ? e : b), D.epochs[0]); };
    /** la grille dessinée : une image (navigateur), sinon des petits carrés pour les cases les plus peuplées (essais dans Node) */
    function popLayer(F, Pts, colOf, night) {
        const mx = Math.max(1, ...Pts.map(p => p.w)), lg = w => clamp(Math.log10(1 + w) / Math.log10(1 + mx), 0, 1);
        if (typeof document !== 'undefined' && document.createElement) {
            try { const cv = document.createElement('canvas'), sc = 2; cv.width = Math.round(F.w * sc); cv.height = Math.round(F.h * sc); const cx = cv.getContext('2d'); if (cx) {
                cx.scale(sc, sc); if (night) cx.globalCompositeOperation = 'lighter';
                Pts.forEach(p => { const [x, y] = F.pr.p(p.lon, p.lat); if (!Number.isFinite(x) || x < -6 || y < -6 || x > F.w + 6 || y > F.h + 6) return; const [x2] = F.pr.p(p.lon + .5, p.lat), s = clamp(Math.abs(x2 - x) || 1, .6, 40), t = lg(p.w);
                    cx.globalAlpha = night ? .15 + .85 * t : .12 + .8 * t; cx.fillStyle = colOf(p); if (night) { cx.beginPath(); cx.arc(x, y, s * (.45 + t * .9), 0, 2 * Math.PI); cx.fill(); } else cx.fillRect(x - s / 2, y - s / 2, s + .2, s + .2); });
                const u = cv.toDataURL('image/png'); if (/^data:image\/png;base64,/.test(u)) return `<image class="cx12-popimg" href="${u}" x="0" y="0" width="${r1(F.w)}" height="${r1(F.h)}" preserveAspectRatio="none"/>`; } } catch (_) {}
        }
        let s = ''; Pts.slice().sort((a, b) => b.w - a.w).slice(0, 2500).forEach(p => { const [x, y] = F.pr.p(p.lon, p.lat); if (!Number.isFinite(x) || x < 0 || y < 0 || x > F.w || y > F.h) return; s += `<rect x="${r1(x - 1)}" y="${r1(y - 1)}" width="2" height="2" fill="${colOf(p)}" fill-opacity="${r2(.2 + .8 * lg(p.w))}"/>`; });
        return `<g class="cx12-popimg">${s}</g>`;
    }
    const AXES = {ns: ['lat'], eo: ['lon'], both: ['lat', 'lon']};
    function humanline(spec, W, fs) {
        const o = spec.o || {}, st = popState, D = st?.data, K = {half: 2, third: 3, quart: 4}[o.parts] || 2, axes = AXES[o.cut] || AXES.ns, fam = filterPop(spec, ptsOf(spec));
        const box0 = [-180, -57, 180, 83.7], F = frameFor({...spec, o: {map: 'monde', ...o}}, W, box0); if (F.wait) return F.wait;
        if (!D) return empty2('humanline', {...spec, o: {map: 'monde', ...o}}, W, fs, st?.absent ? 'La carte de la population du monde n’est pas encore installée : « 📦 Télécharger » juste sous la carte (≈ 2 Mo, une seule fois).' : 'Je lis la carte de la population du monde…', box0);
        const year = yearOf(o, D), Pts = popPts(D, year), L0 = humanLines(D, year, K), L = {lat: axes.includes('lat') ? L0.lat : [], lon: axes.includes('lon') ? L0.lon : []};
        const pr = F.pr, box = pr.view && pr.view.length === 4 ? pr.view : box0, {NIGHT, ink, halo, haloLine} = look(o), lw = clamp(F.w / 260, 1.8, 3.4), cLine = NIGHT && !o.cLine ? '#ffffff' : color(o.cLine, '#c2185b');
        const axisC = o.colAxis === 'lon' || !axes.includes('lat') ? 'lon' : 'lat', PCOL = partCols(o, K), partOf = p => L0[axisC].filter(v => p[axisC] > v).length, one = NIGHT ? '#ffd27a' : color(o.ptColor, '#2f6fed');
        const total = Pts.reduce((t, p) => t + p.w, 0);
        let svg = `<g data-c2-total="${Math.round(total)}" data-cx-year="${year}" data-cx-parts="${K}" data-cx-lat="${L.lat.map(v => r2(v * 100) / 100).join(',')}" data-cx-lon="${L.lon.map(v => r2(v * 100) / 100).join(',')}"${NIGHT ? ' data-cx-night="1"' : ''}${D.demo ? ' data-cx-demo="1"' : ''}></g>${F.open}`;
        if (NIGHT) svg += nightBg(F);
        if (o.refs) svg += refLines(o, pr, box, F, fs, NIGHT);
        svg += popLayer(F, Pts, p => (o.twoCol ? PCOL[partOf(p)] : one), NIGHT);
        const fr = (i, n) => (n === 2 ? '½' : n === 3 ? ['⅓', '⅔'][i] : ['¼', '½', '¾'][i]);
        L.lat.forEach((v, i) => { const d = geoLine(pr, box, 'lat', v), [, y] = pr.p((box[0] + box[2]) / 2, v); svg += `<g class="cx11-line" data-cx-axis="lat" data-cx-v="${r2(v * 100) / 100}"><path d="${d}" fill="none" stroke="${haloLine}" stroke-width="${r2(lw + 2.4)}"/><path d="${d}" fill="none" stroke="${cLine}" stroke-width="${r2(lw)}"/>${Number.isFinite(y) ? T(6, y - lw - 4, K === 2 ? `${i18n('½ au nord · ½ au sud')} — ${deg(v)}` : `${fr(i, K)} — ${deg(v)}`, {size: clamp(fs * .8, 9, 13), weight: 700, fill: ink, halo}) : ''}</g>`; });
        L.lon.forEach((v, i) => { const d = geoLine(pr, box, 'lon', v), [x] = pr.p(v, (box[1] + box[3]) / 2); svg += `<g class="cx11-line" data-cx-axis="lon" data-cx-v="${r2(v * 100) / 100}"><path d="${d}" fill="none" stroke="${haloLine}" stroke-width="${r2(lw + 2.4)}"/><path d="${d}" fill="none" stroke="${cLine}" stroke-width="${r2(lw)}"/>${Number.isFinite(x) ? T(x + lw + 4, 14 + i * clamp(fs * 1.1, 11, 16), K === 2 ? `${i18n('½ à l’ouest · ½ à l’est')} — ${deg(v)}` : `${fr(i, K)} — ${deg(v)}`, {size: clamp(fs * .8, 9, 13), weight: 700, fill: ink, halo, anchor: x > F.w * .6 ? 'end' : 'start'}) : ''}</g>`; });
        if (o.pctEnds) { const cc = o.twoCol ? {lat: axisC === 'lat' ? PCOL : Array(K).fill(ink), lon: axisC === 'lon' ? PCOL : Array(K).fill(ink)} : null; svg += endPcts(Pts, L, pr, box, F, fs, cc, ink, halo, 0, 0); }
        // 🧬 la ligne de la famille, en pointillé
        let famTxt = '';
        if (o.fam !== false && fam.length >= MIN_EV) { const FL = splitLines(fam.map(p => ({lon: p.lon, lat: p.lat, w: 1})), 2), cF = NIGHT ? '#9fe870' : color(o.cFam, '#2b8a3e');
            if (axes.includes('lat')) { const d = geoLine(pr, box, 'lat', FL.lat[0]), [, y] = pr.p(box[0] + (box[2] - box[0]) * .5, FL.lat[0]); svg += `<g class="cx12-fam" data-cx-famlat="${r2(FL.lat[0] * 100) / 100}"><path d="${d}" fill="none" stroke="${haloLine}" stroke-width="${r2(lw + 1.6)}" stroke-dasharray="7 5"/><path d="${d}" fill="none" stroke="${cF}" stroke-width="${r2(lw * .8)}" stroke-dasharray="7 5"/>${Number.isFinite(y) ? T(F.w * .5, y - 6, `${i18n('Ta famille')} — ${deg(FL.lat[0])}`, {anchor: 'middle', size: clamp(fs * .78, 9, 12), weight: 700, fill: cF, halo}) : ''}</g>`;
                const h1 = humanLines(D, year, 2).lat[0], dd = Math.round(Math.abs(FL.lat[0] - h1) * 10) / 10, north = FL.lat[0] >= h1; famTxt = dd < .1 ? i18n('Ta famille vivait à la même latitude que l’humanité.') : i18n(north ? 'Ta famille vivait {d}° plus au nord que l’humanité.' : 'Ta famille vivait {d}° plus au sud que l’humanité.', {d: fmt(dd)}); }
            if (axes.includes('lon')) { const d = geoLine(pr, box, 'lon', FL.lon[0]); svg += `<g class="cx12-fam" data-cx-famlon="${r2(FL.lon[0] * 100) / 100}"><path d="${d}" fill="none" stroke="${haloLine}" stroke-width="${r2(lw + 1.6)}" stroke-dasharray="7 5"/><path d="${d}" fill="none" stroke="${cF}" stroke-width="${r2(lw * .8)}" stroke-dasharray="7 5"/></g>`;
                const h2 = K === 2 ? L0.lon[0] : humanLines(D, year, 2).lon[0], dd = Math.round(Math.abs(FL.lon[0] - h2) * 10) / 10; if (!axes.includes('lat')) famTxt = dd < .1 ? i18n('Ta famille vivait à la même longitude que l’humanité.') : i18n(FL.lon[0] >= h2 ? 'Ta famille vivait {d}° plus à l’est que l’humanité.' : 'Ta famille vivait {d}° plus à l’ouest que l’humanité.', {d: fmt(dd)}); } }
        svg += F.close + credit(F);
        // la source, écrite sous la carte (↗ : le lien est dans la barre sous l'aperçu)
        const sz = clamp(fs * .7, 8, 11), srcL = HB.wrapText(`${i18n('Source :')} ${D.attr} — ${D.licence}${D.demo ? ' — ' + i18n('fichier de démonstration') : ' — ' + i18n('regroupée en cases de {r}°', {r: fmt(D.res)})} ↗`, Math.max(60, F.w - 12), sz), extraH = srcL.length * sz * 1.35 + 8;
        const extra = `<g class="cx12-src" transform="translate(0 ${r1(F.h)})">${srcL.map((l, i) => T(6, sz * 1.25 + i * sz * 1.35, l, {size: sz, fill: '#555555'})).join('')}</g>`;
        const h2 = humanLines(D, year, 2), atLat = h2.lat[0];
        let phrase = axes.includes('lat') ? i18n('En {y}, la moitié de l’humanité vivait au nord de {lat} de latitude.', {y: String(year), lat: deg(atLat)}) : i18n('En {y}, la moitié de l’humanité vivait à l’est de {lon} de longitude.', {y: String(year), lon: deg(h2.lon[0])});
        if (famTxt) phrase += ' ' + famTxt;
        if (D.epochs.length >= 2) { const a = humanLines(D, D.epochs[0], 2), b = humanLines(D, D.epochs[D.epochs.length - 1], 2), dy = b.lat[0] - a.lat[0]; if (axes.includes('lat') && Math.abs(dy) >= .1) phrase += ' ' + i18n('De {a} à {b}, cette ligne s’est déplacée de {d}° vers le {dir}.', {a: String(D.epochs[0]), b: String(D.epochs[D.epochs.length - 1]), d: fmt(Math.round(Math.abs(dy) * 10) / 10), dir: i18n(dy > 0 ? 'nord' : 'sud')}); }
        const spec2 = {...spec, srcs: [{label: `${D.attr} (${D.licence})`, url: D.url}, ...(fam.length ? [{label: i18n('ta généalogie (LCNDA)'), url: ''}] : [])]};
        const items = Pts.slice().sort((a, b) => b.w - a.w).slice(0, NN(o)).map(p => { const [x, y] = pr.p(p.lon, p.lat); return {x, y, v: p.w, lon: p.lon, lat: p.lat, name: nameAt(spec, p.lon, p.lat, [])}; });
        return finish('humanline', spec2, fs, {F, svg, extra, extraH, items, fmtV: v => i18n('{n} habitants', {n: fmt(Math.round(v))}), rankTitle: i18n('Les {n} cases les plus peuplées', {n: String(NN(o))}), phrase, near0: [],
            title: i18n('Où vit l’humanité'), sub: i18n('{n} habitants en {y}, coupés en {k} parts égales.', {n: fmt(Math.round(total)), y: String(year), k: String(K)}),
            info: (lon, lat) => { const no = Pts.reduce((t, p) => t + (p.lat > lat ? p.w : 0), 0) / (total || 1) * 100, we = Pts.reduce((t, p) => t + (p.lon < lon ? p.w : 0), 0) / (total || 1) * 100; return {title: `${fmt(Math.round(lat * 10) / 10)}°, ${fmt(Math.round(lon * 10) / 10)}°`, lines: [i18n('Plus au nord que ce point : {a} de l’humanité · plus à l’ouest : {b}', {a: pct(no), b: pct(we)})]}; },
            attrs: ` data-cx-n="${Pts.length}"`, desc: i18n('Où vit l’humanité en {y}.', {y: String(year)})});
    }
    /** l'année (▶ et curseur), l'installation du fichier s'il manque, et le lien ↗ de la source */
    function popBar(prev, api) {
        const b = bar(prev, 'cx12-pop'); if (!b) return; b.dataset.kind = 'humanline'; b._api = api;
        const D = popState?.data;
        if (!D) {
            if (!popState?.absent) { b.innerHTML = ''; (popState?.promise || loadPop()).then(() => { if (!prev.isConnected || !popState || popState.promise) return; if (popState.data && prev.querySelector('[data-cx-empty]')) api.redraw?.(); else popBar(prev, api); }); return; }
            const ro = kiosk(), M = ext.listesMaj;
            b.innerHTML = `<span class="ui-hint">${esc(i18n('La grille de population du monde (GHS-POP, Commission européenne, CC BY 4.0) n’est pas installée.'))}</span>${ro ? '' : ` <button type="button" class="button small" data-cx12-dl>📦 ${esc(i18n('Télécharger (≈ 2 Mo)'))}</button>`} <a href="${esc(POP_SRC)}" target="_blank" rel="noopener noreferrer">↗ ${esc(i18n('La source'))}</a>`;
            b.querySelector('[data-cx12-dl]')?.addEventListener('click', async e => { const btn = e.currentTarget; btn.disabled = true;
                try { if (!M?.apply) { A()?.toast?.(i18n('Réglages → 🗂 Données : mets à jour le pack « geo ».')); return; } const r = await M.apply(['geo'], {label: i18n('Population du monde')});
                    await loadPop(true); if (popState?.data) api.redraw?.(); else if (r !== false) A()?.toast?.(i18n('Pas encore en ligne : la grille sera fabriquée bientôt. Réessaie plus tard.'), 'error'); }
                finally { if (btn.isConnected) btn.disabled = false; } });
            return;
        }
        const s = api.spec(), y = yearOf(s.o || {}, D);
        if (!b.querySelector('[data-cx12-year]')) {
            b.innerHTML = `<button type="button" class="button small secondary" data-cx-play aria-pressed="false">▶ ${esc(i18n('Lecture'))}</button><label class="cx-year cx-dec">${esc(i18n('Année'))} <input type="range" data-cx12-year min="0" max="0" step="1" value="0" aria-label="${esc(i18n('Année'))}"><output data-cx12-yout></output></label><a href="${esc(D.url)}" target="_blank" rel="noopener noreferrer" data-cx12-src>↗ ${esc(i18n('La source'))}</a>`;
            const go = i => { const D2 = popState?.data; if (D2) b._api.set({year: D2.epochs[(i + D2.epochs.length) % D2.epochs.length]}); };
            b.addEventListener('input', e => { if (e.target.matches('[data-cx12-year]')) { clearInterval(b._t); b._t = 0; go(Number(e.target.value)); } });
            b.addEventListener('click', e => { const pb = e.target.closest('[data-cx-play]'); if (!pb) return; if (b._t) { clearInterval(b._t); b._t = 0; } else b._t = setInterval(() => { if (!b.isConnected) { clearInterval(b._t); return; } go(Number(b.querySelector('[data-cx12-year]').value) + 1); }, 1100);
                pb.setAttribute('aria-pressed', String(!!b._t)); pb.textContent = b._t ? `⏸ ${i18n('Pause')}` : `▶ ${i18n('Lecture')}`; });
        }
        const r = b.querySelector('[data-cx12-year]'); r.max = String(D.epochs.length - 1); r.value = String(Math.max(0, D.epochs.indexOf(y))); b.querySelector('[data-cx12-yout]').textContent = String(y);
    }

    /* ═════════ « Depuis l'app », exemples, réglages ═════════ */
    const FROM = {
        sidesline: {html: () => pane('👨‍👩 Les événements des deux côtés', 'Les naissances, mariages, décès et résidences situés, avec le côté (père ou mère) de chaque personne. Jamais un vivant ni une fiche confidentielle.', sel('pop', 'Qui', POP.filter(p => p[0] === 'all' || p[0] === 'anc')) + nameField()), bind: evBind},
        halfcircle: {html: () => pane('⭕ Les événements de ta famille', 'Les naissances, mariages, décès et résidences situés. Jamais un vivant ni une fiche confidentielle.', sel('pop', 'Qui', POP) + nameField()), bind: evBind},
        humanline: {html: () => pane('🧬 Ta famille, pour comparer', 'Facultatif : les événements situés de ta famille, pour tracer sa ligne à côté de celle de l’humanité. Jamais un vivant ni une fiche confidentielle.', sel('pop', 'Qui', POP)), bind: evBind},
    };
    const SAMPLES = {
        sidesline: () => S0('sidesline', {rows: evSample(5).map((r, i) => ({...r, side: (Number(r.lon) > 1.9 ? i % 5 : (i % 5) + 2) < 3 ? 'p' : 'm'})), o: {hbLoupe: false}}),
        halfcircle: () => S0('halfcircle', {rows: evSample(5), o: {hbLoupe: false}}),
        humanline: () => S0('humanline', {rows: evSample(5), o: {hbLoupe: false, map: 'monde', proj: 'equalearth', twoCol: true, pctEnds: true, refs: true}}),
    };
    const SHOW = [C('showPts', 'Montrer les événements', 'check', {def: true})];
    const NIGHT_REFS = LOOK_OPTS.filter(x => /^(refs|refEq|refTrop|refPol|refGreen|refParis|night|refsPc|nightPc)$/.test(x.k));
    const OPTS = {
        sidesline: [REC, C('bySiecle', 'Siècle par siècle (avec ▶)', 'check', {def: false}), PC('bySiecle', {0: ['toute l’histoire en une fois', 'les déménagements s’annulent'], 1: ['on voit la frontière bouger', 'moins de lieux par siècle']}, false),
            C('shade', 'Teinter le côté du père', 'check', {def: true}), PC('shade', {1: ['on voit les deux moitiés d’un coup d’œil', 'la carte est un peu teintée'], 0: ['la carte reste claire', 'il faut suivre la ligne']}, true),
            ...NIGHT_REFS, ADV, ...advd([C('ghosts', 'Les autres siècles en pointillés', 'check', {def: true, when: s => !!s.o?.bySiecle}), C('cP', 'Couleur du côté père', 'color', {def: '#1864ab'}), C('cM', 'Couleur du côté mère', 'color', {def: '#d9480f'}), C('cLine', 'Couleur de la ligne', 'color', {def: '#1d1d1f'}), ...SHOW, ZONE_ADV()])],
        halfcircle: [REC, C('bySiecle', 'Siècle par siècle (avec ▶)', 'check', {def: false}), PC('bySiecle', {0: ['toute l’histoire en une fois', 'les départs lointains comptent peu'], 1: ['on voit le cercle grandir avec l’exode rural', 'moins d’événements par siècle']}, false),
            C('share', 'Part de la famille dans le cercle', 'range', {unit: '%', min: 25, max: 90, step: 5, def: 50}), PC('share', {50: ['« la moitié » : facile à retenir', 'un seul cercle cache les branches lointaines'], '*': ['montre un autre seuil', 'moins parlant que la moitié']}, 50),
            ...NIGHT_REFS, ADV, ...advd([C('ghosts', 'Les autres siècles en pointillés', 'check', {def: true, when: s => !!s.o?.bySiecle}), C('cCircle', 'Couleur du cercle', 'color', {def: '#c2185b'}), C('ptColor', 'Couleur des événements', 'color', {def: '#2f6fed'}), ...SHOW, ZONE_ADV()])],
        humanline: [REC, C('cut', 'Couper', 'select', {choices: [['ns', 'Du nord au sud (une ligne est–ouest)'], ['eo', 'D’ouest en est (une ligne nord–sud)'], ['both', 'Les deux']]}),
            PC('cut', {ns: ['la ligne de ton image : vers 25° nord', 'ne dit rien de l’est et de l’ouest'], eo: ['montre le poids de l’Asie', 'moins parlant pour une famille d’Europe'], both: ['tout d’un coup', 'deux lignes à lire']}, 'ns'),
            C('parts', 'Couper en', 'select', {choices: [['half', 'Deux moitiés'], ['third', 'Trois tiers'], ['quart', 'Quatre quarts']]}),
            C('year', 'Année', 'select', {choices: [['', 'La plus proche d’aujourd’hui'], ...[1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025, 2030].map(y => [String(y), String(y)])]}),
            C('fam', '🧬 Ma famille sur la même carte (en pointillé)', 'check', {def: true}), PC('fam', {1: ['« Ta famille vivait 21° plus au nord que l’humanité »', 'il faut prendre ta famille (« Depuis l’app »)'], 0: ['seulement l’humanité', 'pas de comparaison']}, true),
            ...LOOK_OPTS, ADV, ...advd([...LOOK_ADV, C('cLine', 'Couleur des lignes', 'color', {def: '#c2185b'}), C('ptColor', 'Couleur de la population', 'color', {def: '#2f6fed'}), C('cFam', 'Couleur de la ligne de la famille', 'color', {def: '#2b8a3e'})])],
    };
    function ZONE_ADV() { return C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND}); }
    // (les réglages d'allure gardés : ceux des lignes de partage, STYLE_KEYS de la vague 11 — sans y ajouter les nôtres, qui changeraient ses cartes)

    async function resolve(spec) { const s = await resolve11(spec); if (s.kind === 'humanline') await loadPop(); else { const b = boxFor(s, ptsOf(s)).box; if (KIT.inFrance(b)) await GC.load('fr-communes').catch(() => {}); } return s; }
    ['sidesline', 'halfcircle', 'humanline'].forEach(k => LAYOUT_KINDS.add(k)); ['sidesline', 'halfcircle'].forEach(k => CENT_KINDS.add(k));
    const after = kind => { const base = afterDraw(kind); return (prev, api) => { base(prev, api); if (kind === 'humanline') popBar(prev, api); }; };

    const EVGRID = [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('year', 'Année'), C('surname', 'Nom de famille'), C('side', 'Côté (p : père, m : mère)')]}];
    const KINDS = {
        sidesline: ['👨‍👩', 'La frontière entre les deux côtés (père et mère)', sidesline, EVGRID],
        halfcircle: ['⭕', 'Le cercle de la moitié (autour du centre de la famille)', halfcircle, EVGRID],
        humanline: ['🌍', 'Où vit l’humanité (la ligne qui coupe le monde en deux)', humanline, EVGRID],
    };
    Object.entries(KINDS).forEach(([k, [icon, label, fn, grids]]) => P2.add(k, {icon, label, render: GC.remember(fn), noLegend: true, resolve, afterDraw: after(k), multi: false, multiWhy: 'Une seule donnée à la fois.',
        grids, options: OPTS[k], sample: SAMPLES[k], fromApp: FROM[k], describe: spec => i18n('{t} : {n}.', {t: i18n(label), n: pl(ptsOf(spec).length, 'ligne')})}));
    const presets = () => { const G = ext.diagramGraphique; if (G?.PANELS) ['sidesline', 'halfcircle', 'humanline'].forEach(k => { if (!G.PANELS[k]) G.PANELS[k] = POPSET.filter(([, set]) => k !== 'sidesline' || ['all', 'anc'].includes(set['[data-cq="pop"]'])).map(([l, set]) => [i18n(l), set]); }); };
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);
    if (typeof document !== 'undefined') { const css = '.cx-bar.cx12-pop{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;border:2px solid var(--ink,#111);border-radius:0;box-shadow:4px 4px 0 var(--blue,#2b59c3);padding:6px 8px;background:var(--white,#fff);max-width:100%;box-sizing:border-box}.cx-bar.cx12-pop:empty{display:none}.cx12-pop .button{border-radius:0}.cx12-pop .cx-dec{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:100%}.cx12-pop .cx-dec input{min-width:0;flex:1 1 120px}.cx12-pop .ui-hint{overflow-wrap:anywhere}[data-theme="dark"] .cx12-pop{background:var(--card-bg,#1c1f24)}';
        const put = () => { if (document.getElementById('cx12-css') || !document.head) return; const st = document.createElement('style'); st.id = 'cx12-css'; st.textContent = css; document.head.appendChild(st); }; if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put); }
    ext.diagramCartesPlus12 = {core, KINDS: Object.keys(KINDS), loadPop, POP_URL, checkPop};
})();
