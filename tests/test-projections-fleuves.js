'use strict';
/**
 * ✨ Les projections surprenantes, ⬆/⬇ le sud en haut et 🌊 Fleuves et bassins (maquette docs/design/projections-fleuves.html) :
 *     node tests/test-projections-fleuves.js
 * 1. Sans navigateur (d3-geo de assets/vendor/d3-geo et heritage-projections-surprenantes.js chargés dans un bac à sable) :
 *    le groupe « ✨ Surprenantes » et ses 40 projections (20, puis 12 et 8 de plus : docs/design/projections-villes.html), chacune avec « ✓ … · ✗ … » (ni « Dymaxion », ni AuthaGraph, ni Craig) ;
 *    chacune dessine le bord de la Terre et les terres du monde sans NaN, tout dans son cadre (rien qui part à l'infini) et sans
 *    trait parasite qui traverse une coupure (aucun segment plus long que le tiers de la carte) ; l'aller et retour à Paris ;
 *    leurs réglages (deux ou trois lieux, satellite, village, trajet du ruban) ; centre déplacé ; ⬇ Sud en haut : la carte
 *    retournée (Paris au-dessous de Madrid), l'aller et retour, la rose des vents ; les valeurs piégées refusées.
 * 2. Navigateur (Playwright, sinon partie sautée), base d'essai (noms inventés MAZAUD, LACOMBE, DURAND, VALOMBRE ; une vivante et
 *    une fiche confidentielle) : 🌊 Fleuves et bassins avec l'esquisse (aucun pack installé) : rivières, légende, sources ↗,
 *    « 📦 Installer » ; « Depuis l'app » : la famille comptée par bassin (Adour-Garonne, Loire-Bretagne…), les métiers de l'eau,
 *    jamais la vivante ni la fiche confidentielle ; réglages simples puis « ⚙️ Réglages avancés » ; une projection surprenante
 *    et le sud en haut sur cette carte (rose des vents, pas de NaN) ; le panneau 🧭 Projection (lieux, ruban, ⬆/⬇) ; mode
 *    consultation (invités) : les boutons sont grisés ; 1440 px clair et 390 px sombre sans défilement de côté ; aucune erreur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const SHOTS = process.env.SHOTS || '';

/* ═════ 1. Bac à sable ═════ */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {console, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, Response, Blob, DecompressionStream,
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
sb.window = sb; sb.globalThis = sb;
sb.LCNDA_APP = {mapTileUrl: (k, z, x, y) => `tile/${k}/${z}/${x}/${y}.png`};
vm.createContext(sb);
for (const f of ['internmap', 'd3-array', 'd3-geo', 'd3-geo-projection', 'd3-geo-polygon']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/vendor/d3-geo', f + '.min.js'), 'utf8'), sb, {filename: f});
for (const f of ['heritage-projections-surprenantes.js', 'heritage-projections-reserve.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-carte-outils.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.LCNDA_EXT, GC = ext.diagramCartes, PS = ext.projSurprenantes;
const RAD = Math.PI / 180, WORLD_V = [-180, -60, 180, 85];
const SURPRISE = GC.PROJS.filter(p => p[2] === 4).map(p => p[0]);
// les terres du monde (TopoJSON de l'app, 1:110 m) : des anneaux [λ, φ, λ, φ…] en degrés
const world = (() => {
    const t0 = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/data/geo/monde-110m.json'), 'utf8')).topo, [sx, sy] = t0.transform.scale, [tx, ty] = t0.transform.translate;
    const arcs = t0.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
    const ringOf = idx => { const pts = []; idx.forEach(i => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; a.forEach((p, j) => { if (j || !pts.length) pts.push(p); }); }); return pts.flat(); };
    const rings = []; t0.objects.z.geometries.forEach(g => { const P = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []; P.forEach(pp => pp.forEach(r => rings.push(ringOf(r)))); });
    return rings;
})();
/** une projection : le bord, les terres coupées, les méridiens ; tout ce qui sort de bizarre */
function survey(P) {
    const out = P.outlineRings(); let b = [Infinity, Infinity, -Infinity, -Infinity], nan = 0;
    out.forEach(r => { for (let i = 0; i + 1 < r.length; i += 2) { if (!Number.isFinite(r[i]) || !Number.isFinite(r[i + 1])) { nan++; continue; } b = [Math.min(b[0], r[i]), Math.min(b[1], r[i + 1]), Math.max(b[2], r[i]), Math.max(b[3], r[i + 1])]; } });
    const W = b[2] - b[0], H = b[3] - b[1], tol = Math.max(W, H) * .02; let outside = 0, longest = 0, pieces = 0;
    const look = (a, closed) => { pieces++; for (let i = 0; i + 1 < a.length; i += 2) { const x = a[i], y = a[i + 1]; if (!Number.isFinite(x) || !Number.isFinite(y)) { nan++; continue; }
        if (x < b[0] - tol || x > b[2] + tol || y < b[1] - tol || y > b[3] + tol) outside++;
        const j = i + 2 < a.length ? i + 2 : closed ? 0 : -1; if (j < 0) continue; const d = Math.hypot(a[j] - x, a[j + 1] - y) / Math.max(W, H);
        if (d > longest && !onRim((x + a[j]) / 2, (y + a[j + 1]) / 2)) longest = d; } };
    // un long trait posé sur le bord même de la Terre (le méridien 180° de Peirce, la coupure d'un lobe) n'est pas un trait parasite
    const onRim = (x, y) => out.some(r => { for (let i = 0; i + 3 < r.length + 2; i += 2) { const ax = r[i], ay = r[i + 1], bx = r[(i + 2) % r.length], by = r[(i + 3) % r.length], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        const u = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0; if (Math.hypot(x - ax - u * dx, y - ay - u * dy) < Math.max(W, H) * .005) return true; } return false; });
    world.forEach(r => P.cut(r).forEach(a => look(a, true)));
    for (let lo = -180; lo <= 180; lo += 30) { const m = []; for (let la = -90; la <= 90; la += 2) m.push(lo, la); P.cutLine(m).forEach(a => look(a, false)); }
    for (let la = -60; la <= 60; la += 30) { const m = []; for (let lo = -180; lo <= 180; lo += 2) m.push(lo, la); P.cutLine(m).forEach(a => look(a, false)); }
    return {rings: out.length, W, H, nan, outside, longest, pieces};
}

const sandbox = async () => {
    await t('le groupe « ✨ Surprenantes » : 53 projections, chacune « ✓ avantage · ✗ inconvénient », d3 prêt', () => {
        assert.ok(GC.PROJ_GROUPS.some(g => /✨ Surprenantes/.test(g)), GC.PROJ_GROUPS.join());
        assert.equal(SURPRISE.length, 53, SURPRISE.join()); // 40, puis 9 de « Projections, encore » (tests/test-projections-encore.js), puis 4 de « la réserve » (tests/test-projections-reserve.js)
        for (const k of ['spilhaus', 'fuller', 'waterman', 'goode', 'berghaus', 'peirce', 'bertin', 'nicolosi', 'lee', 'twopoint', 'village', 'satellite', 'werner', 'hemispheres', 'armadillo', 'loximuthal', 'atlantis', 'ribbon', 'goodeocean', 'planet']) {
            assert.ok(SURPRISE.includes(k), k); assert.ok(GC.D3P.has(k), k + ' : calculée par d3'); assert.ok(PS.KEYS.includes(k), k + ' : dans le pont');
        }
        GC.PROJS.filter(p => p[2] === 4).forEach(([k, name, , hint]) => { assert.match(hint, /^✓ \S.* · ✗ \S.*$/, k); assert.doesNotMatch(name + hint, /Dymaxion|AuthaGraph|Craig/i, k); assert.ok(GC.PROJ_TAGS[k], k + ' : nom court'); });
        assert.ok(PS.ready && GC.d3Ready(), 'd3 et le pont chargés');
        const menu = GC.projChoices(); assert.ok(menu.some(([g, ch]) => /Surprenantes/.test(g) && ch.length === 53), 'le menu');
    });
    await t('chaque projection surprenante : le bord et les terres sans NaN, tout dans le cadre, aucun trait parasite, aller et retour à Paris', () => {
        const bad = [];
        for (const k of SURPRISE) {
            const P = GC.makeProj({kind: k}, WORLD_V); if (!P.d3) { bad.push(`${k} : pas calculée par d3`); continue; }
            const s = survey(P);
            if (!s.rings) bad.push(`${k} : pas de bord`); if (s.nan) bad.push(`${k} : ${s.nan} NaN`); if (!(s.W > 0 && s.H > 0 && s.W < 1e3 && s.H < 1e3)) bad.push(`${k} : cadre ${s.W}×${s.H}`);
            if (s.outside) bad.push(`${k} : ${s.outside} points hors du cadre`); if (s.longest > 1 / 3) bad.push(`${k} : un trait parasite (${s.longest.toFixed(2)} de la carte)`); if (s.pieces < (k === 'ribbon' ? 5 : 50)) bad.push(`${k} : ${s.pieces} morceaux seulement`); // le ruban : une bande étroite
            const q = P.f(2.35 * RAD, 48.85 * RAD);
            if (Number.isFinite(q[0]) && Number.isFinite(q[1])) { const b = P.inv(q[0], q[1]); if (!(Math.abs(b[0] / RAD - 2.35) < 1e-4 && Math.abs(b[1] / RAD - 48.85) < 1e-4)) bad.push(`${k} : Paris → ${b.map(v => v / RAD)}`); }
            else if (!['planet', 'ribbon', 'twopoint', 'satellite', 'nicolosi', 'village', 'armadillo'].includes(k)) bad.push(`${k} : Paris pas visible`);
        }
        assert.deepEqual(bad, []);
    });
    await t('centrées sur Tulle : le village, la petite planète, le satellite, le ruban, l’équidistante voient Tulle', () => {
        const bad = [];
        for (const k of SURPRISE) {
            const P = GC.makeProj({kind: k, lon: 1.77, lat: 45.27}, [-10, 35, 30, 60]), s = survey(P);
            if (s.nan || s.outside || s.longest > 1 / 3) bad.push(`${k} : nan ${s.nan}, hors ${s.outside}, trait ${s.longest.toFixed(2)}`);
            const q = P.f(1.77 * RAD, 45.27 * RAD); if ((!Number.isFinite(q[0]) || !Number.isFinite(q[1])) && k !== 'complexlog') bad.push(`${k} : Tulle pas visible`); // 🌀 la spirale : le lieu en est l'œil, jamais dessiné
        }
        assert.deepEqual(bad, []);
        const V = GC.makeProj({kind: 'village', lon: 1.77, lat: 45.27}, [-10, 35, 30, 60]), c = V.f(1.77 * RAD, 45.27 * RAD); assert.ok(Math.hypot(c[0], c[1]) < 1e-9, 'le village au centre');
        const Pl = GC.makeProj({kind: 'planet', lon: 1.77, lat: 45.27}, [-10, 35, 30, 60]), v = Pl.f(1.77 * RAD, 45.27 * RAD), ctr = Pl.f(1.77 * RAD, -29.73 * RAD); assert.ok(v[1] > ctr[1] + .5, 'le village en haut de la petite planète');
    });
    await t('les réglages en plus : deux lieux, Chamberlin à trois, satellite (altitude, pente, cap), grossissement, trajet du ruban', () => {
        const tulle = [1.77, 45.27], montreal = [-73.57, 45.5], alger = [3.06, 36.75], RAD2 = 6371;
        const two = GC.projExtra({projPts: [{lon: tulle[0], lat: tulle[1], name: 'Tulle'}, {lon: montreal[0], lat: montreal[1], name: 'Montréal'}]}, 'twopoint');
        assert.equal(JSON.stringify(two.pts), JSON.stringify([tulle, montreal]));
        const P = PS.make('twopoint', 0, 0, two), d3 = sb.d3, a = P.f(tulle[0] * RAD, tulle[1] * RAD), b = P.f(montreal[0] * RAD, montreal[1] * RAD), q = P.f(alger[0] * RAD, alger[1] * RAD);
        // équidistante à deux points : la distance sur la carte (en rayons) = la vraie distance depuis chacun des deux lieux
        assert.ok(Math.abs(Math.hypot(q[0] - a[0], q[1] - a[1]) - d3.geoDistance(tulle, alger)) < 1e-3, 'Tulle → Alger juste');
        assert.ok(Math.abs(Math.hypot(q[0] - b[0], q[1] - b[1]) - d3.geoDistance(montreal, alger)) < 1e-3, 'Montréal → Alger juste');
        const three = GC.projExtra({projThree: 1, projPts: [{lon: tulle[0], lat: tulle[1]}, {lon: montreal[0], lat: montreal[1]}, {lon: alger[0], lat: alger[1]}]}, 'twopoint');
        assert.equal(three.pts.length, 3); const s3 = survey(PS.make('twopoint', 0, 0, three)); assert.equal(s3.nan, 0); assert.ok(s3.longest < 1 / 3);
        assert.equal(GC.projExtra({projPts: [{lon: 999, lat: 1}, {lon: 'x', lat: 2}]}, 'twopoint'), null, 'valeurs piégées refusées');
        for (const [alt, tilt] of [[500, 60], [2500, 25], [20000, 0]]) { const s = survey(GC.makeProj({kind: 'satellite', lon: 1.77, lat: 45.27, x: {alt, tilt, rot: 40}}, [-10, 35, 30, 60])); assert.equal(s.nan, 0, `satellite ${alt}`); assert.equal(s.outside, 0, `satellite ${alt}`); assert.ok(s.longest < 1 / 3, `satellite ${alt} : ${s.longest}`); }
        const z1 = PS.make('village', 1.77 * RAD, 45.27 * RAD, {k: 5}), z2 = PS.make('village', 1.77 * RAD, 45.27 * RAD, {k: 200}), near = [2.0 * RAD, 45.27 * RAD];
        assert.ok(Math.hypot(...z2.f(...near)) > Math.hypot(...z1.f(...near)), 'plus de grossissement : les alentours grossissent');
        const route = [{lon: 1.77, lat: 45.27, name: 'Tulle'}, {lon: 1.26, lat: 45.83, name: 'Limoges'}, {lon: .34, lat: 46.58, name: 'Poitiers'}, {lon: -1.55, lat: 47.22, name: 'Nantes'}, {lon: -4.49, lat: 48.39, name: 'Brest'}];
        const rx = GC.projExtra({projRoute: route, projWidth: 200}, 'ribbon'); assert.equal(rx.pts.length, 5); assert.equal(rx.k, 200);
        const R = GC.makeProj({kind: 'ribbon', x: rx}, [-10, 35, 30, 60]), s = survey(R); assert.equal(s.nan, 0); assert.ok(s.W > 3 * s.H, `une bande : ${s.W} × ${s.H}`);
        for (const p of route) { const xy = R.f(p.lon * RAD, p.lat * RAD); assert.ok(Number.isFinite(xy[0]) && Math.abs(xy[1]) < s.H / 2 + 1e-9, p.name + ' dans la bande'); }
        // un trajet en zigzag (Tulle, Paris, Rennes, Brest) : la bande s'élargit pour ne perdre aucune étape
        const zig = [[1.77, 45.27], [2.35, 48.85], [-1.68, 48.11], [-4.49, 48.39]], Z = PS.make('ribbon', 0, 0, {pts: zig, k: 60}), sz = survey(Z);
        for (const [lo, la] of zig) { const xy = Z.f(lo * RAD, la * RAD); assert.ok(Number.isFinite(xy[0]) && Math.abs(xy[1]) < sz.H / 2 + 1e-9, `${lo},${la} dans la bande`); }
        assert.ok(GC.projExtra({projRoute: Array.from({length: 50}, (_, i) => ({lon: i, lat: 45}))}, 'ribbon').pts.length === 30, '30 étapes au plus');
    });
    await t('🎞 d’une projection à l’autre en douceur : Mercator → Equal Earth à 0, 50, 100 %, sans NaN, aller et retour ; le réglage du Studio d’animation', () => {
        assert.equal(GC.mixOf({projTo: 'equalearth', projMix: 50}, 'equalearth'), null, 'vers elle-même : rien');
        assert.equal(GC.mixOf({projTo: 'spilhaus', projMix: 50}, 'mercator'), null, 'pas vers une interrompue');
        assert.equal(GC.mixOf({projTo: 'equalearth', projMix: 0}, 'mercator'), null, '0 % : la projection de départ');
        const pr = GC.projOf({proj: 'mercator', projTo: 'equalearth', projMix: 50}, WORLD_V); assert.equal(pr.mix.to, 'equalearth'); assert.equal(pr.mix.t, .5);
        const h = [];
        for (const m of [1, 50, 100]) {
            const spec = GC.projOf({proj: 'mercator', projTo: 'equalearth', projMix: m}, WORLD_V), P = GC.makeProj(spec, WORLD_V), s = survey(P);
            assert.ok(P.d3, `${m} % : calculée par d3`); assert.equal(s.nan, 0, `${m} %`); assert.equal(s.outside, 0, `${m} %`); assert.ok(s.longest < 1 / 3, `${m} % : ${s.longest}`); h.push(s.H / s.W);
            const q = P.f(2.35 * RAD, 48.85 * RAD), b = P.inv(q[0], q[1]); assert.ok(Math.abs(b[0] / RAD - 2.35) < 1e-6 && Math.abs(b[1] / RAD - 48.85) < 1e-6, `${m} % : Paris`);
            const S = GC.fitProj({...spec, south: true}, WORLD_V, 800, 3000, true), N = GC.fitProj(spec, WORLD_V, 800, 3000, true); assert.ok(S.p(2.35, 48.85)[1] > S.p(-3.7, 40.42)[1] && N.p(2.35, 48.85)[1] < N.p(-3.7, 40.42)[1], `${m} % : sud en haut`);
            assert.notEqual(S.kind, GC.fitProj(GC.projOf({proj: 'mercator', projTo: 'equalearth', projMix: m === 50 ? 51 : 50}, WORLD_V), WORLD_V, 800, 3000, true).kind, 'chaque étape a son dessin (cache)');
        }
        assert.ok(h[0] > h[1] && h[1] > h[2], `Mercator haute, Equal Earth plus plate : ${h.map(v => v.toFixed(2))}`);
        const mp = GC.morphParam({kind: 'choropleth', o: {proj: 'mercator', projTo: 'equalearth'}}); assert.equal(mp.key, 'projMix'); assert.equal(mp.max, 100);
        assert.equal(mp.apply({kind: 'choropleth', o: {proj: 'mercator'}}, 40).o.projMix, 40); assert.equal(GC.morphParam({kind: 'choropleth', o: {proj: 'mercator'}}), null);
    });
    await t('🧰 les outils de la carte : Tissot, jour et nuit (avec et sans heure), même latitude (villes de l’app), vraie taille (surface gardée)', async () => {
        const CO = ext.carteOutils; assert.ok(CO, 'heritage-carte-outils.js chargé');
        // ☀️ le Soleil : solstice d'été, midi UTC → déclinaison ≈ 23,44°, sous le méridien de Greenwich (± 1°)
        const s0 = CO.sun(Date.UTC(2024, 5, 21, 12, 0)); assert.ok(Math.abs(s0.decl - 23.44) < .2 && Math.abs(s0.lon) < 1, JSON.stringify(s0));
        const s1 = CO.sun(Date.UTC(2024, 11, 21, 12, 0)); assert.ok(Math.abs(s1.decl + 23.44) < .2, JSON.stringify(s1));
        assert.equal(CO.instant('2024-06-21', '14:00').ms, Date.UTC(2024, 5, 21, 12, 0), 'heure de Paris, l’été : UTC+2');
        assert.equal(CO.instant('1850-01-01', '13:00').ms, Date.UTC(1850, 0, 1, 12, 0)); assert.equal(CO.instant('1850-01-01', '').hasTime, false); assert.equal(CO.instant('rien', ''), null);
        // 🌗 la ligne jour/nuit : sous le Soleil, à 66,5° de l'autre côté du pôle éclairé ; la nuit polaire au sud en juin
        const np = CO.nightPolygon(s0), at0 = np[2 * Math.round(s0.lon + 180) + 1]; assert.ok(Math.abs(at0 + 66.56) < 1.5, `terminateur sous le Soleil : ${at0}`);
        const pn = CO.polarNight(s0.decl); assert.ok(pn && pn[1] < -66 && pn[1] > -67, 'nuit polaire au sud du cercle polaire');
        const pr = GC.fitProj('equalearth', WORLD_V, 900, 3000, true);
        const dayT = CO.overlay({mapNight: {date: '2024-06-21', time: '14:00'}}, pr, 900, pr.h, 'tt');
        assert.match(dayT, /data-map-night="1"/); assert.match(dayT, /data-map-twilight="96"/); assert.match(dayT, /data-map-sun/); assert.match(dayT, /heure de Paris/); assert.doesNotMatch(dayT, /NaN|Infinity/);
        const noT = CO.overlay({mapNight: {date: '2024-06-21'}}, pr, 900, pr.h, 'tt');
        assert.match(noT, /data-map-night="polaire"/); assert.match(noT, /sans heure/); assert.doesNotMatch(noT, /data-map-twilight|data-map-sun|NaN/);
        // 🔴 Tissot, sur toutes les projections (et le sud en haut)
        for (const k of ['equalearth', 'mercator', 'ortho', 'spilhaus', 'goodeocean']) { for (const south of [false, true]) {
            const q = GC.fitProj({kind: k, south}, WORLD_V, 900, 3000, true), sv = CO.overlay({mapTissot: 1}, q, 900, q.h, 'tt');
            assert.match(sv, /data-map-tissot/, k); assert.doesNotMatch(sv, /NaN|Infinity/, k); } }
        // ↔ à la même latitude que Tulle : les villes de l'app (sans réseau), à moins d'un degré
        await GC.load('@villes'); const V = GC.loaded('@villes'); assert.ok(V.length > 500, `${V.length} villes`);
        const hits = CO.citiesOnLat(V, 45.27); assert.ok(hits.some(c => c.n === 'Montréal') && hits.some(c => c.n === 'Milan'), hits.map(c => c.n).join()); assert.ok(hits.every(c => Math.abs(c.lat - 45.27) <= 1));
        assert.deepEqual([...CO.needs({mapLat: {lat: 45.27, lon: 1.77, name: 'Tulle'}})], ['@villes']);
        const lat = CO.overlay({mapLat: {lat: 45.27, lon: 1.77, name: 'Tulle'}}, pr, 900, pr.h, 'tt');
        assert.match(lat, /data-map-samelat="1"/); assert.match(lat, /data-map-city="Montréal"/); assert.match(lat, /Tulle/); assert.doesNotMatch(lat, /NaN/);
        // 🗺 la vraie taille : le Groenland posé sur l'équateur garde sa surface (sur la sphère) et devient petit sur Mercator
        await GC.load('monde-110m'); const gl = GC.loaded('monde-110m').zones.find(z => z.id === 'GL'), ring = Array.from(gl.polys[0][0]);
        const c0 = CO.centreOf([ring]), moved = CO.moveRing(ring, c0, [20, 0]);
        const area = r => { const pts = []; for (let i = 0; i < r.length; i += 2) pts.push([r[i], r[i + 1]]); return sb.d3.geoArea({type: 'Polygon', coordinates: [pts]}); };
        const a0 = area(ring), a1 = area(moved); assert.ok(Math.abs(a0 - a1) / Math.min(a0, a1, 4 * Math.PI - a0) < 1e-6 || Math.abs((4 * Math.PI - a0) - (4 * Math.PI - a1)) < 1e-9, `${a0} ≠ ${a1}`);
        const merc = GC.fitProj('mercator', WORLD_V, 900, 3000, true), ts1 = CO.overlay({trueSize: {id: 'GL', name: 'Groenland', lon: 20, lat: 0}}, merc, 900, merc.h, 'tt');
        assert.match(ts1, /data-ts-shape="1"/); assert.match(ts1, /data-ts-lon="20"/); assert.match(ts1, /Groenland/); assert.match(ts1, /tabindex="0" role="button" aria-label="[^"]+flèches/); assert.doesNotMatch(ts1, /NaN/);
        const bb = d => { const n = (d.match(/-?\d+(\.\d+)?/g) || []).map(Number); const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); };
        const home = CO.overlay({trueSize: {id: 'GL', name: 'Groenland'}}, merc, 900, merc.h, 'tt').match(/<path d="([^"]+)" fill="#7e57c2"/)[1], eq = ts1.match(/<path d="([^"]+)" fill="#7e57c2"/)[1];
        assert.ok(bb(home) > 4 * bb(eq), `sur Mercator, le Groenland chez lui paraît bien plus grand qu’à l’équateur (${Math.round(bb(home))} / ${Math.round(bb(eq))})`);
        // tout ensemble, dans le fond de la carte (drawBase) : les outils passent sous la rose des vents
        const base = GC.loaded('monde-110m'), B = GC.drawBase({kind: 'choropleth', o: {mapTissot: 1, projSouth: '1'}}, base, null, GC.fitProj({kind: 'equalearth', south: true}, WORLD_V, 900, 3000, true), 900, 450, () => ({fill: '#eee', title: ''}), 'db');
        assert.match(B.svg, /data-map-tools[\s\S]*>N</, 'outils puis rose des vents');
        // 🖌 la Carte libre : une projection sans tracé tout fait (pr.p seul) — les mêmes outils, sans NaN
        const k = 900 / 360, cl = {p: (lo, la) => [(lo + 180) * k, (85 - la) * k], inv: (x, y) => [x / k - 180, 85 - y / k], view: [-180, -60, 180, 85]};
        const svCl = CO.overlay({mapTissot: 1, mapNight: {date: '2024-06-21', time: '14:00'}, mapLat: {lat: 45.27, lon: 1.77, name: 'Tulle'}, trueSize: {id: 'GL', name: 'Groenland', lon: 20, lat: 0}}, cl, 900, 450, 'cl');
        for (const a of ['data-map-tissot', 'data-map-night="1"', 'data-map-samelat', 'data-ts-shape']) assert.ok(svCl.includes(a), 'Carte libre : ' + a);
        assert.doesNotMatch(svCl, /NaN|Infinity/);
    });
    await t('⬇ Sud en haut : la carte retournée pour toutes les projections, aller et retour, rose des vents', () => {
        const bad = [];
        for (const k of ['equalearth', 'lambert', 'ortho', 'bonne', ...SURPRISE]) {
            const view = [-12, 34, 30, 62], N = GC.fitProj({kind: k}, view, 800, 3000, true), S = GC.fitProj({kind: k, south: true}, view, 800, 3000, true);
            const pn = N.p(2.35, 48.85), mn = N.p(-3.7, 40.42), ps = S.p(2.35, 48.85), ms = S.p(-3.7, 40.42);
            if (![pn, mn, ps, ms].every(q => Number.isFinite(q[0]) && Number.isFinite(q[1]))) continue; // pas visibles tous les deux (le ruban par défaut…)
            if (k !== 'fuller' && k !== 'complexlog' && !(pn[1] < mn[1])) bad.push(`${k} : nord en haut, Paris devrait être au-dessus de Madrid`); // l'icosaèdre n'a ni haut ni bas ; le monde en spirale non plus (en haut : près du lieu, en bas : loin)
            if (!((ps[1] - ms[1]) * (pn[1] - mn[1]) < 0)) bad.push(`${k} : sud en haut, la carte n’est pas retournée`);
            if (!(ps[0] > ms[0]) === !(pn[0] > mn[0])) bad.push(`${k} : l’est et l’ouest aussi retournés`);
            const back = S.inv(ps[0], ps[1]); if (!(Math.abs(back[0] - 2.35) < 1e-4 && Math.abs(back[1] - 48.85) < 1e-4)) bad.push(`${k} : aller et retour ${back}`);
            if (!S.south || N.south) bad.push(`${k} : drapeau south`);
        }
        assert.deepEqual(bad, []);
        const rose = GC.compassRose(800, 600); assert.match(rose, /<svg|<g/); assert.match(rose, />N</); assert.ok(GC.isSouth({projSouth: '1'}) && !GC.isSouth({}));
    });
};

/* ═════ 2. Navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const browserPart = async () => {
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fleuves-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', LCNDA_FRONTIERES_DIR: path.join(tmp, 'frontieres')};
    const seed = spawnSync(php, ['-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES (1,'Tulle','Corrèze','France',45.2675,1.7711),(2,'Bergerac','Dordogne','France',44.853,0.483),
 (3,'Nantes','Loire-Atlantique','France',47.2184,-1.5536),(4,'Rouen','Seine-Maritime','France',49.4431,1.0993),(5,'Strasbourg','Bas-Rhin','France',48.5734,7.7521),(6,'Lille','Nord','France',50.6292,3.0573)");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private,occupation) VALUES(?,?,?,?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased',1,0,''],[2,'Pierre','LACOMBE','male','deceased',0,0,'Batelier'],[3,'Marie','DURAND','female','deceased',0,0,''],[4,'Louis','VALOMBRE','male','deceased',0,0,'Gabarier'],
    [20,'Claire','MAZAUD','female','living',0,0,'Meunier'],[21,'Luc','DURAND','male','deceased',0,1,'Passeur']] as $r) { $ins->execute($r); }
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?)');
foreach ([[1,'BIRT',1850,1],[1,'DEAT',1910,1],[2,'BIRT',1820,2],[2,'DEAT',1880,3],[3,'BIRT',1825,3],[3,'DEAT',1890,4],[4,'BIRT',1830,2],[4,'OCCU',1855,2],[20,'BIRT',1990,5],[21,'BIRT',1850,6],[21,'DEAT',1920,6]] as [$pid,$tag,$y,$pl]) {
    $ev->execute(['person', $pid, $t($tag), (string) $y, $y, $y.'-01-01', $pl]); }
$pdo->exec("UPDATE events SET title='Gabarier' WHERE person_id=4 AND event_type_id=".$t('OCCU'));
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); failed++; return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch();
    const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
    try {
        for (const [label, opts] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), narrow = opts.viewport.width < 500, tag = narrow ? '390-sombre' : '1440', errors = [];
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramFleuves && window.LCNDA_EXT?.diagramRender?.KINDS?.fleuves && window.LCNDA_EXT?.openDiagramEditor, null, {timeout: 30000});
            if (narrow) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const perso = async () => { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]'); await p.evaluate(() => document.querySelectorAll('[data-dgp-xsec="projection"]').forEach(d => { d.open = true; })); await p.waitForSelector('.h-dg-dlg [data-prj] [data-prj-proj]', {timeout: 10000}); };
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            const openFleuves = async o => { await closeAll(p); await p.evaluate(x => { const K = window.LCNDA_EXT.diagramRender.KINDS.fleuves, s0 = {kind: 'fleuves', ...(K.sample ? K.sample() : {})}; s0.o = {...(s0.o || {}), ...(x || {})}; window.LCNDA_EXT.openDiagramEditor(null, {spec: s0, name: 'Fleuves'}); }, o || null);
                await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg', {timeout: 20000});
                await p.waitForFunction(() => !document.querySelector('[data-dg-preview] [data-fb-wait], [data-dg-preview] [data-geo-wait]'), null, {timeout: 30000}); };
            await t(`🌊 l’exemple avec l’esquisse : rivières par bassin, légende, 👪 par bassin, 🚣 métiers, sources ↗, 📦 Installer (${label})`, async () => {
                await openFleuves();
                const r = await p.evaluate(() => { const pv = document.querySelector('[data-dg-preview]'), svg = pv.querySelector('svg');
                    return {html: pv.innerHTML, paths: svg.querySelectorAll('path').length, basins: [...svg.querySelectorAll('[data-fb-basin]')].map(e => [e.getAttribute('data-fb-basin'), Number(e.getAttribute('data-fb-n'))]),
                        jobs: svg.querySelectorAll('[data-fb-job]').length, links: [...document.querySelectorAll('dialog[open] a[href^="https://"]')].map(a => a.href), install: !!document.querySelector('dialog[open] [data-gp-install], dialog[open] [data-tl-install], dialog[open] .gp-offer, dialog[open] [data-gp-offer]')}; });
                assert.doesNotMatch(r.html, /NaN|undefined/); assert.ok(r.paths > 10, `${r.paths} traits`);
                assert.ok(r.basins.length >= 3, JSON.stringify(r.basins)); assert.ok(r.basins.some(([b, n]) => b === 'ag' && n > 0), 'Adour-Garonne compté (Bergerac, Cahors)');
                assert.ok(r.jobs >= 3, `${r.jobs} métiers`); assert.match(r.html, /Batelier|Gabarier|Marinier/);
                assert.match(r.html, /esquisse/i, 'la source dit que c’est une esquisse');
                assert.ok(r.links.some(h => /sandre\.eaufrance\.fr|naturalearthdata\.com/.test(h)), 'les sources ↗ ' + r.links.join(' '));
                assert.ok(r.install || /📦/.test(await p.evaluate(() => document.querySelector('dialog[open]').textContent)), '📦 Installer proposé');
                await noSide(); await shot(p, `fleuves-exemple-${tag}`);
            });
            await t(`🌊 « Depuis l’app » : la famille par bassin et les métiers de l’eau, jamais la vivante ni la fiche confidentielle (${label})`, async () => {
                await openFleuves();
                await p.click('[data-dg-tab="app"]'); await p.waitForSelector('dialog[open] [data-cq-go]'); await p.click('dialog[open] [data-cq-go]');
                // réussi : l'éditeur revient à l'aperçu (le message part avec l'onglet) ; raté : « ⚠️ … » reste écrit
                await p.waitForFunction(() => /⚠️/.test(document.querySelector('dialog[open] [data-cq-msg]')?.textContent || '') || (!document.querySelector('[data-dg-preview] [data-fb-wait]') && /Tulle/.test(document.querySelector('[data-dg-preview]')?.innerHTML || '')), null, {timeout: 20000});
                const msg = await p.evaluate(() => document.querySelector('dialog[open] [data-cq-msg]')?.textContent || ''); assert.doesNotMatch(msg, /⚠️/, msg);
                const r = await p.evaluate(() => { const pv = document.querySelector('[data-dg-preview]'); return {html: pv.innerHTML, basins: Object.fromEntries([...pv.querySelectorAll('[data-fb-basin]')].map(e => [e.getAttribute('data-fb-basin'), Number(e.getAttribute('data-fb-n'))]))}; });
                assert.doesNotMatch(r.html, /Claire|Luc DURAND|Strasbourg|Lille|Meunier|Passeur/, 'ni la vivante ni la fiche confidentielle');
                assert.doesNotMatch(r.html, /NaN/);
                // Tulle (naissance + décès de Jean) et Bergerac (Pierre, Louis) : Adour-Garonne ; Nantes (décès de Pierre, naissance de Marie) : Loire-Bretagne ; Rouen : Seine-Normandie
                assert.equal(r.basins.ag, 4, JSON.stringify(r.basins)); assert.equal(r.basins.lb, 2, JSON.stringify(r.basins)); assert.equal(r.basins.sn, 1, JSON.stringify(r.basins));
                assert.ok(!r.basins.rh && !r.basins.ap, 'Strasbourg (vivante) et Lille (confidentielle) pas comptés');
                assert.match(r.html, /Batelier|Gabarier/, 'les métiers de l’eau');
                await noSide(); await shot(p, `fleuves-app-${tag}`);
            });
            await t(`🌊 réglages : simples d’abord (✓ · ✗), puis « ⚙️ Réglages avancés » : rivières, couleurs des bassins, fond, échelle (${label})`, async () => {
                await openFleuves();
                await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('dialog[open] [data-opt]');
                const before = await p.evaluate(() => [...document.querySelectorAll('dialog[open] [data-opt]')].map(e => e.getAttribute('data-opt')));
                assert.ok(before.includes('colors') && before.includes('adv'), before.join()); assert.ok(!before.includes('riverBg') && !before.includes('scale'), 'les avancés cachés');
                assert.match(await p.evaluate(() => document.querySelector('dialog[open] .h-dg-side')?.textContent || ''), /✓ .+ · ✗ /);
                await p.click('dialog[open] input[data-opt="adv"]'); await p.waitForSelector('dialog[open] [data-opt="riverBg"]');
                const after = await p.evaluate(() => [...document.querySelectorAll('dialog[open] [data-opt]')].map(e => e.getAttribute('data-opt')));
                for (const k of ['detail', 'basinCols', 'riverBg', 'scale', 'proj']) assert.ok(after.includes(k), k);
                await p.selectOption('dialog[open] select[data-opt="riverBg"]', 'papier');
                await p.waitForFunction(() => /#f/i.test(document.querySelector('[data-dg-preview] svg rect')?.getAttribute('fill') || ''), null, {timeout: 10000});
                await noSide();
            });
            await t(`✨ une projection surprenante et ⬇ le sud en haut sur la carte des fleuves : dessinée, rose des vents, sans NaN (${label})`, async () => {
                for (const proj of ['spilhaus', 'goodeocean', 'atlantis']) {
                    await openFleuves({proj, projSouth: '1', scale: 'monde'});
                    await p.waitForFunction(() => document.querySelector('[data-dg-preview] svg') && !document.querySelector('[data-dg-preview] [data-geo-wait], [data-dg-preview] [data-fb-wait]'), null, {timeout: 30000});
                    const html = await p.$eval('[data-dg-preview]', e => e.innerHTML); assert.doesNotMatch(html, /NaN|Infinity/, proj); assert.match(html, /data-compass|>N</, proj + ' : rose des vents');
                }
                await shot(p, `fleuves-sud-${tag}`);
            });
            await t(`🧭 le panneau Projection : ✨ groupe, lieux de l’équidistante, trajet du ruban, ⬆/⬇ (${label})`, async () => {
                await openFleuves(); await perso();
                const groups = await p.$$eval('dialog[open] [data-prj-proj] optgroup', g => g.map(x => [x.label, x.children.length]));
                assert.ok(groups.some(([l, c]) => /Surprenantes/.test(l) && c === 53), JSON.stringify(groups));
                await p.selectOption('dialog[open] [data-prj-proj]', 'twopoint'); await p.waitForSelector('dialog[open] [data-prj-pt="1"]');
                assert.match(await p.textContent('dialog[open] [data-prj]'), /✓ .+ · ✗ /);
                await p.selectOption('dialog[open] [data-prj-proj]', 'ribbon'); await p.waitForSelector('dialog[open] [data-prj-radd]');
                await p.fill('dialog[open] [data-prj-radd]', 'Tulle 45.27, 1.77'); await p.click('dialog[open] [data-prj-raddgo]');
                await p.waitForSelector('dialog[open] .h-prj-route li', {timeout: 10000});
                await p.click('dialog[open] [data-prj-life]'); await p.waitForFunction(() => /✓|⚠|Pas assez|trajet/i.test(document.querySelector('dialog[open] [data-prj-ptmsg]')?.textContent || '') || document.querySelectorAll('dialog[open] .h-prj-route li').length >= 2, null, {timeout: 15000});
                await p.click('dialog[open] [data-prj-south="1"]'); await p.waitForSelector('dialog[open] [data-prj-south="1"][aria-pressed="true"]');
                assert.doesNotMatch(await p.$eval('[data-dg-preview]', e => e.innerHTML), /NaN/);
                await noSide(); await shot(p, `panneau-${tag}`);
            });
            const TOOLS = {scale: 'monde', proj: 'equalearth', mapTissot: 1, trueSize: {id: 'GL', name: 'Groenland', lon: 20, lat: 0}, mapNight: {date: '1850-03-12', time: '18:30'}, mapLat: {lat: 45.2675, lon: 1.7711, name: 'Tulle'}};
            await t(`🧰 les outils de la carte : Tissot, vraie taille (flèches du clavier), jour et nuit, même latitude ; le panneau avec ✓ · ✗ (${label})`, async () => {
                await openFleuves(TOOLS);
                await p.waitForFunction(() => document.querySelector('[data-dg-preview] [data-map-city]') && document.querySelector('[data-dg-preview] [data-ts-shape]'), null, {timeout: 20000});
                const html = await p.$eval('[data-dg-preview]', e => e.innerHTML);
                for (const a of ['data-map-tissot', 'data-ts-shape', 'data-map-night="1"', 'data-map-twilight', 'data-map-sun', 'data-map-samelat="1"', 'data-map-city="Montréal"']) assert.ok(html.includes(a), a);
                assert.doesNotMatch(html, /NaN|Infinity/);
                // 🗺 au clavier : → déplace le Groenland de 5° vers l'est, et il garde le focus
                await p.focus('[data-dg-preview] [data-ts-shape]'); await p.keyboard.press('ArrowRight');
                await p.waitForFunction(() => document.querySelector('[data-dg-preview] [data-ts-shape]')?.getAttribute('data-ts-lon') === '25', null, {timeout: 10000});
                assert.ok(await p.evaluate(() => !!document.activeElement?.matches?.('[data-ts-shape]')), 'le pays garde le focus');
                await perso(); await p.waitForSelector('.h-dg-dlg .h-prj-tools[open] [data-mt-tissot]');
                const txt = await p.textContent('.h-dg-dlg .h-prj-tools');
                for (const re of [/✓ on comprend pourquoi le Groenland paraît énorme · ✗ charge un peu la carte/, /✓ très surprenant et parlant · ✗ un jeu plus qu’un outil/, /✓ original, lié aux dates de la base · ✗ il faut l’heure exacte/, /✓ amusant et instructif · ✗ petite chose/]) assert.match(txt, re);
                // 🔴 décocher Tissot : plus de cercles ; ↶ Annuler les remet
                await p.uncheck('.h-dg-dlg [data-mt-tissot]');
                await p.waitForFunction(() => !document.querySelector('[data-dg-preview] [data-map-tissot]'), null, {timeout: 10000});
                // 🌗 enlever l'heure : la nuit polaire seulement, et la carte le dit
                await perso(); // l'heure : la case de l'app (heures, minutes) écrit dans le champ caché, qui prévient par « change »
                await p.evaluate(() => { const i = document.querySelector('.h-dg-dlg [data-mt-ntime]'); i.value = ''; i.dispatchEvent(new Event('change', {bubbles: true})); });
                await p.waitForFunction(() => /sans heure/.test(document.querySelector('[data-dg-preview]')?.textContent || '') && !document.querySelector('[data-dg-preview] [data-map-twilight]'), null, {timeout: 10000});
                // ↔ « Le lieu de la première naissance » : Bergerac (Pierre LACOMBE, 1820) — jamais la vivante ni la fiche confidentielle
                await perso(); await p.click('.h-dg-dlg [data-mt-latfam]');
                await p.waitForFunction(() => /Bergerac/.test(document.querySelector('[data-dg-preview] [data-map-samelat-me]')?.textContent || ''), null, {timeout: 15000});
                assert.doesNotMatch(await p.$eval('[data-dg-preview]', e => e.innerHTML), /Strasbourg|Lille|NaN/);
                await noSide(); await shot(p, `outils-${tag}`);
            });
            await t(`🌐 faire tourner le monde : le bouton, l’aide visible, les flèches, ↺ Recentrer ; 🎞 passage d’une projection à l’autre (${label})`, async () => {
                await openFleuves({scale: 'monde', proj: 'mercator', projTo: 'equalearth', projMix: 40});
                await p.waitForSelector('.h-dg-dlg .dgm-bar [data-dgm="spin"]', {timeout: 10000});
                assert.doesNotMatch(await p.$eval('[data-dg-preview]', e => e.innerHTML), /NaN|Infinity/, 'Mercator → Equal Earth à 40 %');
                assert.ok(await p.$eval('.h-dg-dlg .dgm-bar [data-dgm="recentre"]', e => e.hidden), '↺ Recentrer caché sans centre choisi');
                await p.click('.h-dg-dlg .dgm-bar [data-dgm="spin"]');
                assert.equal(await p.getAttribute('.h-dg-dlg .dgm-bar [data-dgm="spin"]', 'aria-pressed'), 'true');
                assert.ok(await p.$eval('.h-dg-dlg .dgm-bar .dgm-bar-spin', e => !e.hidden && /flèches/.test(e.textContent) && /✓ .+ · ✗ /.test(e.textContent)), 'l’aide au clavier est visible');
                await p.focus('.h-dg-dlg .dgm-bar [data-dgm="spin"]'); await p.keyboard.press('ArrowRight');
                await p.waitForFunction(() => document.querySelector('.h-dg-dlg .dgm-bar [data-dgm="recentre"]') && !document.querySelector('.h-dg-dlg .dgm-bar [data-dgm="recentre"]').hidden, null, {timeout: 10000});
                assert.doesNotMatch(await p.$eval('[data-dg-preview]', e => e.innerHTML), /NaN|Infinity/);
                await p.click('.h-dg-dlg .dgm-bar [data-dgm="recentre"]');
                await p.waitForFunction(() => document.querySelector('.h-dg-dlg .dgm-bar [data-dgm="recentre"]')?.hidden === true, null, {timeout: 10000});
                // 🎞 le panneau : « Vers », « Passage » à 40 %, ▶ Voir le passage, ✓ · ✗
                await perso(); await p.waitForSelector('.h-dg-dlg [data-prj-mix]');
                assert.equal(await p.inputValue('.h-dg-dlg [data-prj-to]'), 'equalearth'); assert.equal(await p.inputValue('.h-dg-dlg [data-prj-mix]'), '40');
                assert.match(await p.textContent('.h-dg-dlg [data-prj]'), /✓ magnifique en présentation · ✗ surtout pour montrer/);
                await noSide();
            });
            await t(`🖌 la Carte libre : « 🧰 Outils de la carte… » (outil enregistré), dessinés par-dessus, réglés dans la fenêtre, ↶ Annuler (${label})`, async () => {
                await closeAll(p);
                const r = await p.evaluate(async () => { const C = window.LCNDA_EXT.carteLibre;
                    const svg = await C.render({view: {bbox: [-180, -60, 180, 85], projection: 'equalearth'}, layers: [], mapTools: {mapTissot: 1, mapLat: {lat: 45.2675, lon: 1.7711, name: 'Tulle'}, mapNight: {date: '1850-03-12', time: '18:30'}}});
                    return {tool: !!C.tools['carte-outils'], svg: String(svg?.svg || svg || '')}; });
                assert.ok(r.tool, 'outil enregistré');
                for (const a of ['data-map-tissot', 'data-map-samelat', 'data-map-city="Montréal"', 'data-map-night="1"']) assert.ok(r.svg.includes(a), 'Carte libre : ' + a);
                assert.doesNotMatch(r.svg, /NaN|Infinity/);
                await p.evaluate(() => { const C = window.LCNDA_EXT.carteLibre; C.open(C.normalize({view: {bbox: [-180, -60, 180, 85], projection: 'equalearth'}, layers: [], mapTools: {mapTissot: 1}})); });
                await p.waitForFunction(() => window.LCNDA_EXT.carteLibre.current?.()?.spec, null, {timeout: 15000});
                await p.evaluate(() => window.LCNDA_EXT.carteOutils.openCL(window.LCNDA_EXT.carteLibre.current()));
                await p.waitForSelector('dialog.clo-dlg[open] [data-mt-tissot]');
                assert.match(await p.textContent('dialog.clo-dlg[open]'), /✓ amusant et instructif · ✗ petite chose/);
                await p.uncheck('dialog.clo-dlg[open] [data-mt-tissot]');
                await p.waitForFunction(() => !window.LCNDA_EXT.carteLibre.current().spec().mapTools?.mapTissot, null, {timeout: 10000});
                await noSide();
                await p.evaluate(() => document.querySelectorAll('dialog.clo-dlg[open] [data-clo-x]')[0]?.click());
                await p.evaluate(() => { const c = window.LCNDA_EXT.carteLibre.current(); c?.el?.querySelector('[data-cl-cmd="close"]')?.click(); });
                await closeAll(p);
            });
            await t(`mode consultation (invités) : le panneau Projection et les outils sont grisés, rien ne se glisse (${label})`, async () => {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                try {
                    await openFleuves({...TOOLS, proj: 'twopoint'}); await perso();
                    const dis = await p.evaluate(() => { const box = document.querySelector('.h-dg-dlg [data-prj]'); return [...box.querySelectorAll('select, input, button[data-prj-fam], button[data-prj-south], button[data-mt-nfam], button[data-mt-latfam], button[data-mt-latgo]')].map(e => [e.outerHTML.slice(0, 60), e.disabled]).filter(([, d]) => !d); });
                    assert.deepEqual(dis, [], 'tout grisé');
                    await p.waitForSelector('[data-dg-preview] [data-ts-shape]', {timeout: 15000});
                    await p.focus('[data-dg-preview] [data-ts-shape]'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400);
                    assert.equal(await p.getAttribute('[data-dg-preview] [data-ts-shape]', 'data-ts-lon'), '20', 'le pays ne bouge pas');
                } finally { await p.evaluate(() => document.body.classList.remove('is-kiosk')); await closeAll(p); }
            });
            await t(`aucune erreur JavaScript (${label})`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.argv.includes('--sans-navigateur')) await browserPart();
    console.log(failed ? `\n${failed} échec(s), ${n} réussi(s)` : `\n✓ ${n} essais réussis`);
    process.exit(failed ? 1 : 0);
})();
