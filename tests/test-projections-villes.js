'use strict';
/**
 * 🌍 Les 50 projections en plus et 🏙 « Villes affichées… » (maquette validée docs/design/projections-villes.html, sections 1, 1 bis et 2) :
 *     node tests/test-projections-villes.js            (la partie navigateur : flock …/browser2.lock node tests/test-projections-villes.js)
 * 1. Sans navigateur (d3-geo de assets/vendor/d3-geo, heritage-projections-surprenantes.js, heritage-diagram-cartes.js et
 *    heritage-villes-carte.js dans un bac à sable) :
 *    · 153 projections en 5 groupes, les 52 anciennes clés gardées, chaque nouvelle avec « ✓ … · ✗ … » et sa forme (PROJ_TAGS) ;
 *    · chacune dessine le bord de la Terre et la France sans NaN, tout dans son cadre ; aller et retour près de Paris ;
 *    · ⬇ Sud en haut et rotation (centre à 30° E) sur trois d’entre elles ; les États-Unis (trois cartes en une) refusent les deux ;
 *    · les réglages : cylindriques équivalentes (0, 30, 37,5, 50°), Van der Grinten II / III, Ginzburg IV-IX, McBryde-Thomas,
 *      Foucaut, Wagner (4 curseurs, valeurs piégées bornées), Bottomley, trimétrique (3 lieux, cadrée sur la région) ;
 *    · le dé : 6 faces, 10 plis, 7 languettes ; la rétroazimutale : seule la moitié lisible est dessinée ;
 *    · villes : norm() refuse les valeurs piégées, layerSvg() écrit les noms (échappés), sans chevauchement en automatique,
 *      étoile / carré / capitale, gras, étiquette encadrée ; les grandes villes filtrées sur le cadre ; overlayDiagram.
 * 2. Navigateur (Playwright + tests/prendre-depuis-seed.js ; noms inventés MAZAUD, LACOMBE, DURAND) :
 *    · chaque nouvelle projection dessine une carte des diagrammes et une Carte libre sans NaN ni erreur ; Sud en haut + rotation sur 3 ;
 *    · 🏙 la fenêtre : choisir 3 villes (recherche, liste collée), gras, ✕ et ↶ Annuler, 💾 enregistrer la liste, Appliquer ;
 *      recharger la page, reprendre la liste ; les noms sur la 🗺 Carte de l’app (bouton dans la barre, calque svg.vc-svg) ;
 *    · « Les lieux de ma famille » (api villes_famille) ; mode consultation : pas de bouton, les villes restent visibles ;
 *    · 390 px sombre sans défilement de côté ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/* ═════ 1. Bac à sable ═════ */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const store = new Map();
const sb = {console, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, Response, Blob, DecompressionStream,
    localStorage: {getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)},
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
sb.window = sb; sb.globalThis = sb;
sb.LCNDA_APP = {mapTileUrl: (k, z, x, y) => `tile/${k}/${z}/${x}/${y}.png`, api: async () => ({places: [{n: 'Tulle', lat: 45.2675, lon: 1.7711, k: 3}]})};
vm.createContext(sb);
for (const f of ['internmap', 'd3-array', 'd3-geo', 'd3-geo-projection', 'd3-geo-polygon']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/vendor/d3-geo', f + '.min.js'), 'utf8'), sb, {filename: f});
for (const f of ['heritage-projections-surprenantes.js', 'heritage-projections-reserve.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-carte-outils.js', 'heritage-villes-carte.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.LCNDA_EXT, GC = ext.diagramCartes, PS = ext.projSurprenantes, VC = ext.villesCarte;
const RAD = Math.PI / 180;
// les 50 de la maquette (section 1 : 31 clés, dont Eckert I, II, III et V ; section 1 bis : 19)
const NEW1 = ['cube', 'dodeca', 'healpix', 'collignon', 'lagrange', 'august', 'guyou', 'gringorten', 'wiechel', 'bottomley', 'gilbert', 'retro', 'naturalearth2', 'wagner7', 'times', 'craster', 'boggs', 'baker', 'hill', 'vandergrinten4', 'nellhammer', 'ginzburg8', 'larrivee', 'eckert1', 'eckert2', 'eckert3', 'eckert5', 'gallstereo', 'littrow', 'eisenlohr', 'chamberlin'];
const NEW2 = ['butterfly', 'collignonfly', 'gingery', 'imago', 'isinu', 'cox', 'wagner', 'trimetric', 'homolosine', 'cylequal', 'wagner4', 'laskowski', 'vandergrinten23', 'ginzburg', 'mcbryde', 'foucaut', 'millerstereo', 'leepacific', 'usa'];
const NEW = [...NEW1, ...NEW2];
const OLD = ['equalearth', 'robinson', 'laea', 'lambert', 'mercator', 'naturalearth', 'winkel3', 'mollweide', 'hammer', 'aitoff', 'eckert4', 'eckert6', 'sinusoidal', 'equirect', 'miller', 'gallpeters', 'vandergrinten', 'ortho', 'albers', 'bonne', 'lambert93', 'spilhaus', 'fuller', 'waterman', 'goode', 'twopoint', 'satellite', 'ribbon', 'atlantis'];
const FRANCE = Float64Array.from([-4.5, 48.4, 2.5, 51, 8, 49, 7.5, 43.6, 3, 42.5, -1.7, 43.4, -4.5, 48.4]);
const REGION = {chamberlin: [10, 0], millerstereo: [15, 20], leepacific: [-160, 0], usa: [-98, 39], trimetric: [2, 46]};

const sandbox = async () => {
    await t('153 projections en 5 groupes ; les anciennes clés restent ; chaque nouvelle a « ✓ … · ✗ … », sa forme et son groupe', () => {
        const keys = GC.PROJS.map(p => p[0]);
        assert.equal(keys.length, 153, String(keys.length)); // 102, puis 21 de plus (« Projections, encore » : tests/test-projections-encore.js), puis 30 (« la réserve » : tests/test-projections-reserve.js)
        assert.equal(new Set(keys).size, keys.length);
        for (const k of OLD) assert.ok(keys.includes(k), 'ancienne clé ' + k);
        for (const k of NEW) {
            const p = GC.PROJS.find(x => x[0] === k); assert.ok(p, k); assert.match(p[3], /✓ \S.* · ✗ \S/, k); assert.ok(GC.PROJ_TAGS[k], k + ' : forme'); assert.ok(GC.D3P.has(k), k + ' : d3');
            assert.ok(PS.KEYS.includes(k), k + ' : pont'); assert.doesNotMatch(p[1] + p[3], /[<>]/, k);
        }
        const grp = k => GC.PROJS.find(x => x[0] === k)[2];
        for (const k of ['cube', 'healpix', 'bottomley', 'retro', 'butterfly', 'wagner', 'trimetric']) assert.equal(grp(k), 4, k + ' : ✨ Surprenantes');
        for (const k of ['naturalearth2', 'eckert1', 'cylequal', 'ginzburg', 'foucaut', 'homolosine']) assert.equal(grp(k), 0, k + ' : Monde');
        for (const k of ['gallstereo', 'littrow', 'eisenlohr']) assert.equal(grp(k), 3, k + ' : Historiques');
        for (const k of ['chamberlin', 'millerstereo', 'leepacific', 'usa']) assert.equal(grp(k), 1, k + ' : Pays et régions');
        assert.equal(GC.PROJS.filter(p => p[2] === 4).length, 53); // 40, puis 9 « Surprenantes » de plus (« Projections, encore »), puis 4 (« la réserve »)
        const menu = GC.projChoices(); assert.equal(menu.slice(1).reduce((a, g) => a + g[1].length, 0), 153);
    });
    await t('chaque nouvelle projection : le bord de la Terre et la France sans NaN, dans le cadre ; aller et retour', () => {
        const bad = [];
        for (const k of NEW) {
            const [l0, p0] = REGION[k] || [0, 0], x = k === 'trimetric' ? {pts: [[1.77, 45.27], [0.48, 44.85], [-1.55, 47.22]]} : {};
            const P = PS.make(k, l0 * RAD, p0 * RAD, x); if (!P) { bad.push(k + ' : rien'); continue; }
            const rings = P.outlineRings(); if (!rings.length) bad.push(k + ' : pas de bord');
            let b = [Infinity, Infinity, -Infinity, -Infinity];
            rings.forEach(r => { for (let i = 0; i + 1 < r.length; i += 2) { if (!Number.isFinite(r[i]) || !Number.isFinite(r[i + 1])) { bad.push(k + ' : NaN au bord'); return; } b = [Math.min(b[0], r[i]), Math.min(b[1], r[i + 1]), Math.max(b[2], r[i]), Math.max(b[3], r[i + 1])]; } });
            const tol = Math.max(b[2] - b[0], b[3] - b[1]) * .05;
            const fr = P.cut(FRANCE);
            if (!['leepacific', 'usa'].includes(k)) { if (!fr.length) bad.push(k + ' : la France manque'); fr.forEach(a => { for (let i = 0; i + 1 < a.length; i += 2) if (!Number.isFinite(a[i]) || a[i] < b[0] - tol || a[i] > b[2] + tol || a[i + 1] < b[1] - tol || a[i + 1] > b[3] + tol) { bad.push(k + ' : la France sort du cadre'); return; } }); }
            const [lo, la] = k === 'usa' ? [-100, 40] : k === 'leepacific' ? [-150, -10] : [2.35, 48.85], q = P.f(lo * RAD, la * RAD);
            if (!Number.isFinite(q[0])) { bad.push(k + ' : le point de départ n’est pas dessiné'); continue; }
            const back = P.inv(q[0], q[1]); if (!(Math.abs(back[0] / RAD - lo) < 1e-3 && Math.abs(back[1] / RAD - la) < 1e-3)) bad.push(`${k} : aller et retour ${back.map(v => v / RAD)}`);
        }
        assert.deepEqual(bad, []);
    });
    await t('⬇ Sud en haut et rotation (30° E) sur trois projections ; les États-Unis refusent les deux', () => {
        for (const k of ['wagner4', 'cylequal', 'homolosine']) {
            const N = GC.makeProj({kind: k, lon: 30}, [-180, -85, 180, 85]), S = GC.makeProj({kind: k, lon: 30, south: true}, [-180, -85, 180, 85]);
            const pn = N.f(2.35 * RAD, 48.85 * RAD), mn = N.f(-3.7 * RAD, 40.4 * RAD), ps = S.f(2.35 * RAD, 48.85 * RAD), ms = S.f(-3.7 * RAD, 40.4 * RAD);
            assert.ok(Math.sign(pn[1] - mn[1]) === -Math.sign(ps[1] - ms[1]) && pn[1] !== mn[1], k + ' : Sud en haut, Paris et Madrid échangés');
            const c = N.f(30 * RAD, 0); const e = N.f(0, 0); assert.ok(Math.abs(c[0]) < Math.abs(e[0]) + 1e-9, k + ' : 30° E au milieu');
            const back = S.inv(ps[0], ps[1]); assert.ok(Math.abs(back[0] / RAD - 2.35) < 1e-3 && Math.abs(back[1] / RAD - 48.85) < 1e-3, k + ' : aller et retour retourné');
        }
        const U = GC.makeProj({kind: 'usa', lon: 30, south: true}, [-130, 20, -60, 55]), q = U.f(-100 * RAD, 40 * RAD), r = U.f(-100 * RAD, 30 * RAD);
        const U0 = GC.makeProj({kind: 'usa'}, [-130, 20, -60, 55]), q0 = U0.f(-100 * RAD, 40 * RAD), r0 = U0.f(-100 * RAD, 30 * RAD); assert.equal(Math.sign(q[1] - r[1]), Math.sign(q0[1] - r0[1]), 'États-Unis : le nord reste en haut'); assert.ok(Math.abs(q[0] - q0[0]) < 1e-9, 'ni rotation'); assert.ok(U.composite, 'trois cartes en une');
    });
    await t('les réglages : variantes, Wagner (bornés), Bottomley, trimétrique cadrée sur la région', () => {
        assert.deepEqual(Object.keys(GC.PROJ_VARS).sort(), ['adams', 'cylequal', 'foucaut', 'ginzburg', 'mcbryde', 'putnins', 'schoolconic', 'ups', 'urmaev', 'vandergrinten23', 'wagnerx', 'winkel12']); // + les familles de « la réserve » (tests/test-projections-reserve.js)
        for (const [k, L] of Object.entries(GC.PROJ_VARS)) {
            const xs = new Set(); for (const [v, name, a, b] of L) { assert.ok(name && a && b, k + ' ' + v); const P = PS.make(k, 0, 0, GC.projExtra({projVar: v}, k)); xs.add(P.f(60 * RAD, 50 * RAD).map(z => z.toFixed(6)).join()); }
            assert.equal(xs.size, L.length, k + ' : chaque variante dessine autrement');
        }
        const Pv = PS.make('cylequal', 0, 0, GC.projExtra({projVar: '<script>'}, 'cylequal')); assert.ok(Number.isFinite(Pv.f(0, 0)[0]), 'variante piégée : la valeur par défaut');
        const w1 = PS.make('wagner', 0, 0, GC.projExtra({projWagner: {poleline: 0, parallels: 90, inflation: 0, ratio: 200}}, 'wagner')), w2 = PS.make('wagner', 0, 0, GC.projExtra({projWagner: {poleline: 90, parallels: 0, inflation: 50, ratio: 300}}, 'wagner'));
        assert.notEqual(w1.f(170 * RAD, 80 * RAD).join(), w2.f(170 * RAD, 80 * RAD).join(), 'les curseurs changent la forme');
        const wx = PS.make('wagner', 0, 0, GC.projExtra({projWagner: {poleline: 1e9, parallels: 'x', inflation: -5, ratio: NaN}}, 'wagner')); assert.ok(wx.outlineRings().every(r => Array.from(r).every(Number.isFinite)), 'valeurs piégées : bornées');
        const b1 = PS.make('bottomley', 0, 0, GC.projExtra({projShape: 10}, 'bottomley')), b2 = PS.make('bottomley', 0, 0, GC.projExtra({projShape: 90}, 'bottomley'));
        assert.notEqual(b1.f(150 * RAD, 30 * RAD).join(), b2.f(150 * RAD, 30 * RAD).join(), 'Bottomley : le curseur');
        const tri = GC.projExtra({projPts: [{lon: 1.77, lat: 45.27}, {lon: 0.48, lat: 44.85}, {lon: -1.55, lat: 47.22}]}, 'trimetric'); assert.equal(tri.pts.length, 3);
        const T = PS.make('trimetric', 0, 0, tri); assert.ok(T.region, 'cadrée sur la région');
    });
    await t('🎲 le dé : 6 faces, 10 plis, 7 languettes ; 🧭 la rétroazimutale ne dessine que la moitié lisible', () => {
        const net = PS.cubeNet(0); assert.equal(net.faces.length, 6); assert.equal(net.edges.filter(e => e.fold).length, 10, 'plis (5, vus des deux faces)'); assert.equal(net.edges.filter(e => !e.fold).length, 14, 'coupes'); assert.equal(net.edges.filter(e => e.tab).length, 7, 'languettes');
        const R = PS.make('retro', 1.77 * RAD, 45.27 * RAD, {}); assert.ok(Number.isFinite(R.f(10 * RAD, 50 * RAD)[0]), 'près du village : dessiné');
        assert.ok(!Number.isFinite(R.f(-178 * RAD, -45 * RAD)[0]), 'aux antipodes : rien (la moitié repliée n’est pas dessinée)');
    });
    await t('🏙 villes : norm refuse les valeurs piégées ; layerSvg écrit les noms échappés, sans chevauchement, formes et gras', () => {
        const c = VC.norm({mode: 'chosen', list: [{n: 'Tulle', lat: 45.2675, lon: 1.7711, b: 1}, {n: '<b>Brive</b>', lat: 45.1589, lon: 1.5321}, {n: 'Ussel', lat: 45.5481, lon: 2.3093}, {n: 'Mars', lat: 999, lon: 0}], look: 'evil', shape: 'star', size: 1e6, color: 'red;x', fs: -3, place: 'x', lang: 'zz', minZoom: 99});
        assert.equal(c.list.length, 3, 'la ville impossible est refusée'); assert.equal(c.look, 'dot'); assert.equal(c.shape, 'star'); assert.ok(c.size <= 14 && c.fs >= 7);
        assert.match(c.color, /^#[0-9a-f]{6}$/i); assert.equal(c.place, 'auto'); assert.equal(c.lang, 'app'); assert.ok(c.minZoom <= 18);
        assert.ok(!VC.active(VC.norm(null)) && VC.active(c));
        const pr = (lo, la) => [(lo - 1) * 400, (46 - la) * 400];
        const svg = VC.layerSvg(c, VC.citiesFor(c, null), pr, 800, 600);
        assert.match(svg, /Tulle/); assert.match(svg, /&lt;b&gt;Brive&lt;\/b&gt;/); assert.doesNotMatch(svg, /<b>Brive/); assert.match(svg, /font-weight="800"/); assert.doesNotMatch(svg, /NaN/);
        const boxes = [...svg.matchAll(/data-vc-label="([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)"/g)].map(m => m.slice(1).map(Number));
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const [a, b] = [boxes[i], boxes[j]]; assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], 'deux noms se chevauchent'); }
        for (const shape of ['circle', 'square', 'capital']) assert.doesNotMatch(VC.layerSvg({...c, shape}, c.list, pr, 800, 600), /NaN/, shape);
        assert.match(VC.layerSvg({...c, look: 'box'}, c.list, pr, 800, 600), /<rect/, 'étiquette encadrée');
        assert.doesNotMatch(VC.layerSvg({...c, look: 'name'}, c.list, pr, 800, 600), /<circle/, 'nom seul : pas de point');
        assert.deepEqual([...VC.needs({mode: 'big'})], ['@villes']); assert.deepEqual([...VC.needs({mode: 'family'})], ['@villes-famille']); assert.equal([...(VC.needs({mode: 'chosen', list: c.list}) || [])].length, 0);
    });
    await t('🏙 les grandes villes de la zone (filtrées sur le cadre, nom local) et overlayDiagram', async () => {
        await VC.warm('big');
        const big = VC.citiesFor({mode: 'big'}, [-5, 41, 10, 51.5], 300); assert.ok(big.length >= 5, String(big.length)); assert.ok(big.every(q => q.lon >= -5 && q.lon <= 10 && q.lat >= 41 && q.lat <= 51.5));
        assert.ok(big.some(q => /Paris/.test(q.n)));
        const lis = VC.citiesFor({mode: 'big'}, [-10, 37, -8, 40], 50).find(q => /Lisbon|Lisbonne|Lisboa/.test(q.n));
        if (lis) assert.equal(VC.nameOf(lis, {lang: 'local'}), 'Lisboa');
        const pr = GC.fitProj('equalearth', [-5, 41, 10, 51.5], 800, 3000, true);
        const svg = VC.overlayDiagram({mapCities: {mode: 'chosen', list: [{n: 'Tulle', lat: 45.2675, lon: 1.7711}]}}, pr, 800, pr.h); assert.match(svg, /Tulle/); assert.doesNotMatch(svg, /NaN/);
        assert.equal(VC.overlayDiagram({}, pr, 800, pr.h), '', 'sans réglage : rien, comme avant');
    });
};

/* ═════ 2. Navigateur ═════ */
const browserPart = async () => {
    let start; try { ({start} = require('./prendre-depuis-seed.js')); } catch (e) { console.log('— base d’essai indisponible : navigateur sauté'); return; }
    let B; try { B = await start(); } catch (e) { console.log('— navigateur sauté :', e.message.split('\n')[0]); return; }
    const {page: p, stop} = B, errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::|tile/.test(m.text())) errs.push(m.text()); });
    const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
    try {
        await p.waitForFunction(() => window.LCNDA_EXT?.villesCarte && window.LCNDA_EXT?.diagramCartes && window.LCNDA_EXT?.carteLibre, null, {timeout: 30000});
        await t('navigateur : chaque nouvelle projection dessine une carte des diagrammes et une Carte libre, sans NaN ; Sud en haut + rotation sur 3', async () => {
            const bad = await p.evaluate(async ({NEW}) => {
                const E = window.LCNDA_EXT, R = E.diagramRender, G = E.diagramCartes, C = E.carteLibre, out = []; await G.loadD3Proj();
                const K = R.KINDS.dotmap || R.KINDS.choropleth, kind = R.KINDS.dotmap ? 'dotmap' : 'choropleth';
                const draw = async o => { const s0 = {kind, ...(K.sample ? K.sample() : {})}; s0.o = {...(s0.o || {}), ...o}; const s = K.resolve ? await Promise.race([K.resolve(JSON.parse(JSON.stringify(s0))), new Promise(r => setTimeout(() => r(s0), 6000))]) : s0; return R.svg(s, 700); };
                for (const k of NEW) {
                    try { const svg = (await draw({proj: k})).replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, 'data:'); if (/NaN|Infinity|Dessin impossible/.test(svg) || !/<path/.test(svg)) out.push(k + ' : diagramme'); } catch (e) { out.push(k + ' : ' + e.message); }
                    try { const svg = C.renderSync(C.normalize({view: {bbox: [-180, -85, 180, 85], projection: `${k}@2,46`}, layers: []})); if (/NaN|Infinity/.test(svg)) out.push(k + ' : Carte libre'); } catch (e) { out.push(k + ' : Carte libre ' + e.message); }
                }
                for (const k of ['wagner4', 'cylequal', 'homolosine']) { const svg = await draw({proj: k, projSouth: '1', projLon: '30', projCentre: 'values'}); if (/NaN|Infinity/.test(svg) || !/>N</.test(svg) && !/data-compass/.test(svg)) out.push(k + ' : sud en haut'); }
                return out;
            }, {NEW});
            assert.deepEqual(bad, []);
        });
        await t('navigateur : 🏙 choisir 3 villes (recherche, liste collée), gras, ✕ puis ↶, 💾 enregistrer, Appliquer', async () => {
            await p.evaluate(() => { window.__vc = null; window.LCNDA_EXT.villesCarte.open({title: 'Essai', get: () => window.__vc, set: v => { window.__vc = v; }}); });
            await p.waitForSelector('dialog.vc-dialog[open]');
            const txt = await p.textContent('dialog.vc-dialog'); for (const re of [/✓ .+ · ✗ /, /Aucune/, /Celles que je choisis/, /Les grandes villes de la zone/, /Les lieux de ma famille/]) assert.match(txt, re);
            await p.check('dialog.vc-dialog [name="vc-mode"][value="chosen"]');
            await p.fill('dialog.vc-dialog [data-vc-q]', 'Treignac'); await p.click('dialog.vc-dialog [data-vc-go]');
            await p.waitForSelector('dialog.vc-dialog [data-vc-add]', {timeout: 15000}); await p.click('dialog.vc-dialog [data-vc-add="0"]');
            await p.click('dialog.vc-dialog [data-vc-paste]'); await p.fill('dialog.vc-dialog [data-vc-text]', 'Tulle ; 45.2675 ; 1.7711\nBourges ; 47.0810 ; 2.3988\nn’importe quoi');
            await p.click('dialog.vc-dialog [data-vc-pasteok]');
            await p.waitForFunction(() => document.querySelectorAll('dialog.vc-dialog [data-vc-list] li').length === 3, null, {timeout: 10000});
            assert.match(await p.textContent('dialog.vc-dialog [data-vc-msg]'), /2 villes ajoutées/);
            await p.check('dialog.vc-dialog [data-vc-bold="1"]');
            await p.click('dialog.vc-dialog [data-vc-del="2"]'); await p.waitForFunction(() => document.querySelectorAll('dialog.vc-dialog [data-vc-list] li').length === 2);
            await p.click('.toast button:has-text("Annuler"), [data-undo]', {timeout: 5000}).catch(async () => { await p.evaluate(() => [...document.querySelectorAll('button')].find(b => /Annuler/.test(b.textContent) && b.closest('.toast, .undo-toast, [role=status]'))?.click()); });
            await p.waitForFunction(() => document.querySelectorAll('dialog.vc-dialog [data-vc-list] li').length === 3, null, {timeout: 5000});
            assert.doesNotMatch(await p.innerHTML('dialog.vc-dialog [data-vc-prev]'), /NaN/);
            await p.fill('dialog.vc-dialog [data-vc-lname]', 'Villes des MAZAUD'); await p.click('dialog.vc-dialog [data-vc-save]');
            await p.click('dialog.vc-dialog summary'); await p.selectOption('dialog.vc-dialog [data-vc-k="shape"]', 'star');
            await p.click('dialog.vc-dialog [data-vc-ok]'); await p.waitForSelector('dialog.vc-dialog', {state: 'detached'});
            const v = await p.evaluate(() => window.__vc); assert.equal(v.mode, 'chosen'); assert.equal(v.list.length, 3); assert.equal(v.shape, 'star'); assert.equal(v.list[1].b, 1);
            const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-villes-listes') || '[]')); assert.equal(saved[0].name, 'Villes des MAZAUD'); assert.equal(saved[0].list.length, 3);
        });
        await t('navigateur : recharger la page, reprendre la liste enregistrée ; les noms sur la 🗺 Carte de l’app', async () => {
            await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.villesCarte && window.LCNDA_APP?.state?.bootstrap, null, {timeout: 30000});
            await p.evaluate(() => { window.__vc = null; window.LCNDA_EXT.villesCarte.open({get: () => window.__vc, set: v => { window.__vc = v; }}); });
            await p.waitForSelector('dialog.vc-dialog[open]');
            await p.click('dialog.vc-dialog [data-vc-load]'); await p.waitForFunction(() => document.querySelectorAll('dialog.vc-dialog [data-vc-list] li').length === 3);
            await p.click('dialog.vc-dialog [data-vc-ok]'); const v = await p.evaluate(() => window.__vc); assert.equal(v.list.length, 3);
            await p.evaluate(v0 => { localStorage.setItem('genealogie-map-villes', JSON.stringify(v0)); window.LCNDA_APP.setModule('carte'); }, v);
            await p.waitForSelector('[data-vc-map]', {state: 'attached', timeout: 30000}); // (la barre peut le ranger dans son menu ⋯)
            await p.waitForFunction(() => /Tulle/.test(document.querySelector('#map-stage svg.vc-svg')?.innerHTML || ''), null, {timeout: 20000});
            assert.doesNotMatch(await p.innerHTML('#map-stage svg.vc-svg'), /NaN/);
            await p.evaluate(() => document.querySelector('[data-vc-map]').click()); await p.waitForSelector('dialog.vc-dialog[open] [data-vc-k="minZoom"]', {timeout: 10000});
            await p.keyboard.press('Escape'); await p.waitForSelector('dialog.vc-dialog', {state: 'detached'});
        });
        await t('navigateur : « Les lieux de ma famille » (api villes_famille) ; mode consultation : pas de bouton, les villes restent', async () => {
            const r = await B.api('villes_famille'); assert.ok(Array.isArray(r.places) && r.places.length > 0, JSON.stringify(r).slice(0, 200));
            assert.ok(r.places.some(q => /Treignac/.test(q.n)));
            await p.evaluate(() => { document.body.classList.add('is-kiosk'); document.querySelectorAll('[data-vc-map]').forEach(b => b.remove()); window.LCNDA_EXT.mapSetup.forEach(f => f()); });
            assert.equal(await p.locator('[data-vc-map]').count(), 0, 'pas de bouton en consultation');
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.villesCarte.open({get: () => null, set: () => {}})), null);
            assert.ok(await p.evaluate(() => /Tulle/.test(document.querySelector('#map-stage svg.vc-svg')?.innerHTML || '')), 'les villes restent visibles');
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('navigateur : 390 px sombre, la fenêtre tient dans la largeur', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await p.evaluate(() => window.LCNDA_EXT.villesCarte.open({get: () => ({mode: 'chosen', list: [{n: 'Tulle', lat: 45.2675, lon: 1.7711}]}), set: () => {}}));
            await p.waitForSelector('dialog.vc-dialog[open]'); await noSide();
            const w = await p.$eval('dialog.vc-dialog', d => d.getBoundingClientRect().width); assert.ok(w <= 390, String(w));
            await p.keyboard.press('Escape');
        });
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errs, []); });
    } finally { await stop(); }
};

(async () => {
    await sandbox();
    if (!process.env.NO_BROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `✓ ${n} essais`);
    process.exit(failed ? 1 : 0);
})();
