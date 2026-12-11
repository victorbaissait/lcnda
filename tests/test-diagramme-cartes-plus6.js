'use strict';
/**
 * 🗺️ Les anamorphoses (assets/js/heritage-diagram-cartes-plus6.js) : 🌀 formes étirées (Dougenik, Chrisman, Niemeyer),
 * 🔻 formes réduites sur place (Olson), ⏱️ temps de trajet.
 *     node tests/test-diagramme-cartes-plus6.js        (captures : SHOTS=dossier node tests/test-diagramme-cartes-plus6.js)
 * 1. Sans navigateur, sur le vrai fond des départements : 🌀 après N passes, la part de surface de chaque zone suit la part de
 *    son chiffre (écart moyen < 10 %), aucun NaN, polygones valides, les voisins partagent toujours leurs sommets (la carte
 *    reste d'un seul tenant), 0 % = la vraie carte exactement ; 🔻 rapports de surface exacts, centres inchangés ;
 *    ⏱️ distance au centre ∝ temps, direction gardée ; le fond (⚙️ Personnaliser) passe toujours par drawBase, tuiles retirées
 *    sous une carte étirée ; textes traduits dans les 8 langues ; index.php.
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve : les 3 sortes dans la galerie « Cartes » ; chacune s'ouvre et
 *    se dessine en moins de 2 s à 1440 px, 390 px et en sombre, sans défilement de côté ; le curseur « Déformation » redessine
 *    et s'enregistre (l'export SVG suit) ; mode consultation : le curseur n'enregistre rien ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const KINDS = ['anamorph', 'olsonmap', 'travelmap'];
const SHOTS = process.env.SHOTS || ''; // SHOTS=dossier : captures d'écran

/* ── 1. Bac à sable (les fonds lus sur le disque, rien sur le réseau) ── */
const seenI18n = new Set();
const localFetch = async url => { const f = path.join(appRoot, String(url).split('?')[0]); if (!f.startsWith(appRoot) || !fs.existsSync(f)) return {ok: false, json: async () => ({})}; const buf = fs.readFileSync(f); return {ok: true, json: async () => JSON.parse(buf)}; };
const sb = {window: {LCNDA_APP: {mapTileUrl: (k, z, x, y) => `tile/${k}/${z}/${x}/${y}.png`}, LCNDA_I18N: {t: (s, v) => { seenI18n.add(s); return String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)); }}}, console, setTimeout, clearTimeout, performance, Intl, fetch: localFetch};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus6.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, GC = ext.diagramCartes, X = ext.diagramCartesPlus6;
const finite = a => Array.from(a).every(Number.isFinite);
const ringA = r => { let s = 0; const m = r.length / 2; for (let i = 0; i < m; i++) { const j = (i + 1) % m; s += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; } return s / 2; };
/** centre de gravité de polygones écran [[Float64Array]] (anneaux extérieurs) */
const centroidOf = polys => { let sx = 0, sy = 0, sa = 0; polys.forEach(pp => { const r = pp[0], m = r.length / 2; let cx = 0, cy = 0, s2 = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m, c = r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1]; s2 += c; cx += (r[2 * i] + r[2 * j]) * c; cy += (r[2 * i + 1] + r[2 * j + 1]) * c; } if (Math.abs(s2) > 1e-12) { const w = Math.abs(s2); sx += cx / (3 * s2) * w; sy += cy / (3 * s2) * w; sa += w; } }); return [sx / sa, sy / sa]; };

const sandbox = async () => {
    await GC.load('fr-departements'); await GC.load('monde-110m'); await GC.load('monde-50m');
    const base = GC.loaded('fr-departements'), metro = base.zones.filter(z => !z.outre);
    const pr = GC.fitProj('laea', [-5.2, 41.3, 9.6, 51.15], 900, 2400, true);
    const mesh = X.meshOf(metro, (lo, la) => pr.p(lo, la));
    const vals = mesh.zones.map((m, i) => 1 + (i * 7919) % 10); // des chiffres de 1 à 10, toujours les mêmes

    await t('rangées dans Graphiques → Cartes, avec leurs réglages (option conseillée au départ)', () => {
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K, k); assert.equal(K.group, 'Cartes', k); assert.ok(K.label && K.icon && typeof K.render === 'function' && typeof K.sample === 'function', k); assert.ok(K.options.length > 8, k); }
        assert.equal(R.KINDS.anamorph.label, 'Anamorphose (formes étirées)'); assert.equal(R.KINDS.olsonmap.label, 'Anamorphose (formes réduites sur place)'); assert.equal(R.KINDS.travelmap.label, 'Anamorphose par le temps de trajet');
        const A = Object.fromEntries(R.KINDS.anamorph.options.map(o => [o.k, o]));
        assert.equal(A.morph.type, 'range'); assert.equal(A.morph.min, 0); assert.equal(A.morph.max, 100); assert.equal(A.morph.def, 100);
        assert.equal(A.passes.min, 4); assert.equal(A.passes.max, 20); assert.equal(A.keepSmall.def, true);
        const lv = R.KINDS.anamorph.options.filter(o => o.k === 'level').flatMap(o => o.choices.map(c => c[0]));
        assert.ok(lv.includes('dep') && lv.includes('reg') && lv.includes('pays'), lv.join()); assert.ok(!lv.includes('com') && !lv.includes('par'), 'pas les communes');
        assert.ok(R.KINDS.anamorph.options.some(o => o.type === 'link' && /tuiles/.test(o.hint)), 'l’aide dit pourquoi les tuiles sont retirées');
        assert.ok(R.KINDS.travelmap.options.some(o => o.type === 'link' && /approximatifs/.test(o.hint)), 'temps approximatifs, écrit');
        const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8'); assert.match(idx, /heritage-diagram-cartes-plus6\.js\?v=\d+/);
        assert.ok(idx.indexOf('heritage-diagram-cartes-plus6.js') > idx.indexOf('heritage-diagram-cartes-plus2.js'), 'après la vague 2 (P2.add)');
        // 📜 Qui a vu quoi : l'export de ces cartes est noté (logExport) — la sorte doit être connue du serveur et du registre
        const ver = fs.readFileSync(path.join(appRoot, 'lib/verrou.php'), 'utf8').match(/what === 'map_export'[\s\S]*?in_array\(\$kind, \[([^\]]*)\]/)[1], reg = fs.readFileSync(path.join(appRoot, 'assets/js/app-verrou.js'), 'utf8');
        for (const k of KINDS) { assert.ok(R.KINDS[k].logExport, k); assert.ok(ver.includes(`'${k}'`), `${k} accepté par lib/verrou.php`); assert.match(reg, new RegExp(`map_${k}: '`), `${k} nommé dans le registre`); }
    });

    await t('🌀 maillage : chaque sommet une seule fois, les limites communes partagées', () => {
        assert.equal(mesh.zones.length, 96, '96 départements de métropole'); assert.equal(mesh.k, 1, 'pas de simplification pour 96 zones');
        assert.ok(finite(mesh.xy)); assert.ok(mesh.xy.length / 2 > 5000);
        const owners = new Map(); mesh.zones.forEach((m, j) => m.polys.forEach(pp => pp.forEach(Rg => Rg.forEach(i => { const s = owners.get(i) || new Set(); s.add(j); owners.set(i, s); }))));
        const shared = [...owners.values()].filter(s => s.size > 1).length; assert.ok(shared > 1500, `${shared} sommets partagés`);
    });

    // les paires de zones voisines (au moins deux sommets en commun)
    const pairsOf = (m, coord) => { const by = new Map(); m.zones.forEach((z, j) => z.polys.forEach(pp => pp.forEach(Rg => Rg.forEach(i => { const k = coord(i); const s = by.get(k) || new Set(); s.add(j); by.set(k, s); })))); const cnt = new Map(); by.forEach(s => { const a = [...s].sort((x, y) => x - y); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const k = a[i] + '-' + a[j]; cnt.set(k, (cnt.get(k) || 0) + 1); } }); return new Set([...cnt].filter(([, c]) => c >= 2).map(([k]) => k)); };
    let xy20 = null;
    await t('🌀 après 20 passes, la surface de chaque zone suit son chiffre (écart moyen < 10 %), sans NaN', () => {
        const err0 = X.errorOf(mesh.xy, mesh, vals), t0 = Date.now(); xy20 = X.dcn(mesh, vals, 20); const ms = Date.now() - t0;
        const err = X.errorOf(xy20, mesh, vals); console.log(`    écart moyen : ${err0.toFixed(1)} % (vraie carte) → ${err.toFixed(2)} % (20 passes, ${ms} ms dans node:vm)`);
        assert.ok(finite(xy20), 'aucun NaN'); assert.ok(err < 10, `écart moyen ${err}`); assert.ok(err < err0 / 4, 'bien mieux que la vraie carte');
        const G = X.areasOf(xy20, mesh), TA = G.reduce((a, g) => a + g.A, 0), TV = vals.reduce((a, v) => a + v, 0);
        G.forEach((g, j) => { const e = Math.abs(g.A / TA - vals[j] / TV) / (vals[j] / TV); assert.ok(e < .4, `${mesh.zones[j].z.name} : ${Math.round(e * 100)} %`); assert.ok(g.A > 0 && Number.isFinite(g.cx)); });
        const e10 = X.errorOf(X.dcn(mesh, vals, 10), mesh, vals), e4 = X.errorOf(X.dcn(mesh, vals, 4), mesh, vals); assert.ok(e4 > e10 && e10 > err, `plus de passes, plus juste : ${e4} > ${e10} > ${err}`);
    });

    await t('🌀 polygones valides, les voisins partagent toujours leurs sommets (carte d’un seul tenant)', () => {
        mesh.zones.forEach(m => m.polys.forEach(pp => pp.forEach(Rg => { assert.ok(Rg.length >= 3); const r = new Float64Array(Rg.length * 2); Rg.forEach((i, k) => { r[2 * k] = xy20[2 * i]; r[2 * k + 1] = xy20[2 * i + 1]; }); assert.ok(Math.abs(ringA(r)) > 0, m.z.name); })));
        // en degrés (le fond que drawBase dessine) : un sommet commun à deux zones a exactement la même place dans les deux
        const ll = new Float64Array(xy20.length); for (let i = 0; i < xy20.length; i += 2) { const [lo, la] = X.unproject(pr, xy20[i], xy20[i + 1]); ll[i] = lo; ll[i + 1] = la; }
        assert.ok(finite(ll), 'aucun NaN en degrés');
        const fb = X.fakeBase('essai', mesh.zones.map(m => ({src: m.z, polys: m.polys.map(pp => pp.map(Rg => { const r = new Float64Array(Rg.length * 2); Rg.forEach((i, k) => { r[2 * k] = ll[2 * i]; r[2 * k + 1] = ll[2 * i + 1]; }); return r; }))})));
        const where = new Map(); let checked = 0;
        fb.zones.forEach((z, j) => z.polys.forEach((pp, a) => pp.forEach((r, b) => mesh.zones[j].polys[a][b].forEach((i, k) => { const key = mesh.keys[i], p = `${r[2 * k]},${r[2 * k + 1]}`, w = where.get(key); if (w === undefined) where.set(key, p); else { assert.equal(p, w, `sommet ${key}`); checked++; } }))));
        assert.ok(checked > 1500, `${checked} sommets communs vérifiés`);
        const before = pairsOf(mesh, i => mesh.keys[i]), after = pairsOf(mesh, i => `${ll[2 * i]},${ll[2 * i + 1]}`);
        assert.ok(before.size > 200, `${before.size} paires de voisins`); assert.deepEqual([...after].sort(), [...before].sort(), 'mêmes voisins après la déformation');
        const cor = mesh.zones.findIndex(m => m.z.name === 'Corrèze'), cre = mesh.zones.findIndex(m => m.z.name === 'Creuse'); assert.ok(after.has(`${Math.min(cor, cre)}-${Math.max(cor, cre)}`), 'Corrèze et Creuse toujours voisines');
    });

    await t('🌀 déformation 0 % = la vraie carte exactement ; 50 % = à mi-chemin', () => {
        const m0 = X.morph(mesh.xy, xy20, 0); assert.deepEqual(Array.from(m0), Array.from(mesh.xy));
        const m1 = X.morph(mesh.xy, xy20, 1); assert.deepEqual(Array.from(m1), Array.from(xy20));
        const m5 = X.morph(mesh.xy, xy20, .5); for (let i = 0; i < m5.length; i += 97) assert.ok(Math.abs(m5[i] - (mesh.xy[i] + xy20[i]) / 2) < 1e-9);
        // retour en degrés : les vrais sommets (à 1e-7 degré près)
        mesh.keys.forEach((k, i) => { if (i % 13) return; const [lo, la] = k.split(',').map(Number), [a, b] = X.unproject(pr, m0[2 * i], m0[2 * i + 1]); assert.ok(Math.abs(a - lo) < 1e-7 && Math.abs(b - la) < 1e-7, `${k} → ${a},${b}`); });
        // le dessin à 0 % : le même tracé que celui de la vraie carte (même fond, même projection)
        const s = {kind: 'anamorph', ...R.KINDS.anamorph.sample()}; s.o = {...s.o, morph: 0, title: '', subtitle: ''};
        const svg0 = R.svg(s, 900); assert.match(svg0, /data-ana-morph="0"/); assert.doesNotMatch(svg0, /NaN/);
        const corr = base.zones.find(z => z.name === 'Corrèze'), P0 = GC.fitProj('laea', GC.viewOf(s.o), 900 - 32, 2400, true), d0 = GC.drawBase({o: {}}, {...base, id: 'vrai', zones: [corr]}, null, {...P0, allOutre: true}, 868, P0.h, () => ({fill: '#000', title: 'x'}), 'z').svg.match(/ d="([^"]+)"/)[1];
        assert.ok(svg0.includes(d0), 'le tracé de la Corrèze à 0 % est celui de la vraie carte');
    });

    await t('🌀 le dessin : écart moyen écrit, zones sans chiffre petites, mémoire des calculs', () => {
        const s = {kind: 'anamorph', ...R.KINDS.anamorph.sample()};
        let t0 = Date.now(); const a = R.svg(s, 900), ms1 = Date.now() - t0; t0 = Date.now(); const b = R.svg(s, 900), ms2 = Date.now() - t0;
        console.log(`    dessin de l’exemple : ${ms1} ms, puis ${ms2} ms (gardé en mémoire)`);
        assert.doesNotMatch(a, /NaN|undefined/); assert.match(a, /data-ana="anamorph"/); assert.match(a, /Écart moyen des surfaces : [\d,]+ %/); assert.match(a, /Corrèze/);
        assert.ok(ms2 < ms1 / 3 || ms2 < 40, 'le 2e dessin ne recalcule pas');
        const err = Number(a.match(/data-ana-err="([\d.]+)"/)[1]); assert.ok(err < 15, `écart de l’exemple : ${err}`);
        // les zones sans chiffre : plus petites que sur la vraie carte ; sans « petite taille » : leur vraie taille
        const S = X.setup(s, 868), e1 = X.cartogramOf(S, 10, true), e2 = X.cartogramOf(S, 10, false);
        const share = (xy, e, j) => { const G = X.areasOf(xy, e.mesh), T = G.reduce((q, g) => q + g.A, 0); return G[j].A / T; };
        const j = e1.has.findIndex(h => !h); assert.ok(j >= 0);
        assert.ok(share(e1.def, e1, j) < share(e1.orig, e1, j) * .6, 'petite taille');
        assert.ok(Math.abs(share(e2.def, e2, j) / share(e2.orig, e2, j) - 1) < .35, 'vraie taille gardée');
        // la légende
        const c = R.svg({...s, o: {...s.o, legend: 'none'}}, 900); assert.doesNotMatch(c, /Écart moyen/);
        const d = R.svg({...s, o: {...s.o, passes: 4, morph: 40}}, 900); assert.match(d, /4 passes, déformation 40 %/);
        assert.match(R.svg({...s, rows: []}, 900), /Ajoute des zones/);
    });

    await t('🌀 🔻 le fond passe par drawBase : vieux papier, aucun fond ; tuiles retirées sous la carte étirée (et c’est écrit)', () => {
        const s = {kind: 'anamorph', ...R.KINDS.anamorph.sample()};
        assert.match(R.svg({...s, o: {...s.o, mapBg: 'paper'}}, 900), /data-map-bg="paper"/);
        assert.match(R.svg({...s, o: {...s.o, mapBg: 'none'}}, 900), /data-map-bg="none"/);
        const tl = R.svg({...s, o: {...s.o, mapBg: 'tile:offline'}}, 900); assert.doesNotMatch(tl, /data-map-bg="tile:/); assert.match(tl, /Fond en tuiles retiré/);
        const t0 = R.svg({...s, o: {...s.o, mapBg: 'tile:offline', morph: 0}}, 900); assert.match(t0, /data-map-bg="tile:offline"/, 'à 0 % : la vraie carte, les tuiles tombent juste'); assert.doesNotMatch(t0, /Fond en tuiles retiré/);
        const o = {kind: 'olsonmap', ...R.KINDS.olsonmap.sample()}; assert.match(R.svg({...o, o: {...o.o, mapBg: 'tile:offline'}}, 900), /data-map-bg="tile:offline"/, '🔻 : chaque zone reste à sa place, les tuiles restent');
        const tr = {kind: 'travelmap', ...R.KINDS.travelmap.sample()}; assert.match(R.svg({...tr, o: {...tr.o, mapBg: 'night'}}, 900), /data-map-bg="night"/);
    });

    await t('🌀 le monde (pays) : simplifié s’il le faut, sans NaN', () => {
        const s = {kind: 'anamorph', o: {map: 'monde', level: 'pays', title: 'Monde'}, series: [{name: 'N'}], rows: [['France', 50], ['Canada', 20], ['Algérie', 12], ['Argentine', 6], ['États-Unis', 9]].map(([label, s0]) => ({label, s0}))};
        const t0 = Date.now(), svg = R.svg(s, 900); console.log(`    monde : ${Date.now() - t0} ms dans node:vm`);
        assert.doesNotMatch(svg, /NaN/); assert.match(svg, /data-ana="anamorph"/); assert.match(svg, /France/);
    });

    await t('🔻 rapports de surface exacts, centres inchangés, la zone de référence garde sa taille', () => {
        for (const by of ['value', 'dense']) {
            const O = X.olson(mesh, vals, by), G = X.areasOf(mesh.xy, mesh);
            const A = O.map(x => X.flatArea(x.polys)), ref = O.findIndex(x => x.ref); assert.ok(ref >= 0); assert.ok(Math.abs(O[ref].s - 1) < 1e-12, 'la zone de référence garde sa taille');
            O.forEach((x, j) => { assert.ok(Math.abs(A[j] / A[ref] - vals[j] / vals[ref]) < 1e-9 * Math.max(1, vals[j] / vals[ref]), `${by} : ${mesh.zones[j].z.name}`);
                const c = centroidOf(x.polys); assert.ok(Math.hypot(c[0] - G[j].cx, c[1] - G[j].cy) < 1e-6, `centre de ${mesh.zones[j].z.name}`);
                assert.ok(x.polys.every(pp => pp.every(r => finite(r)))); });
            if (by === 'dense') assert.ok(O.every(x => x.s <= 1 + 1e-12), 'aucune ne grandit');
        }
        const s = {kind: 'olsonmap', ...R.KINDS.olsonmap.sample()}, svg = R.svg(s, 900);
        assert.match(svg, /data-ana="olson"/); assert.doesNotMatch(svg, /NaN/); assert.match(svg, /Corrèze garde sa taille : c’est le plus grand chiffre/);
        assert.match(R.svg({...s, o: {...s.o, sizeBy: 'dense'}}, 900), /garde sa taille : c’est la plus remplie pour sa surface/);
        assert.ok((svg.match(/fill="#ecebe6"/g) || []).length >= 1, 'la vraie carte pâle derrière');
        assert.doesNotMatch(R.svg({...s, o: {...s.o, ghost: false}}, 900), /fill="#ecebe6"/);
    });

    await t('⏱️ distance au centre ∝ temps de trajet, direction gardée ; temps de l’époque', () => {
        assert.equal(X.travelHours(0, 'pied'), 0); assert.ok(Math.abs(X.travelHours(36, 'pied') - 36 * 1.25 / 4.5) < 1e-12, '36 km à pied = 10 h');
        assert.ok(X.travelHours(100, 'train') < X.travelHours(100, 'diligence') && X.travelHours(100, 'diligence') < X.travelHours(100, 'pied'));
        assert.equal(X.travelHours(2, 'train'), X.travelHours(2, 'pied'), 'au village d’à côté, on marche');
        assert.equal(X.modeFor({}, 1700), 'pied'); assert.equal(X.modeFor({}, 1800), 'diligence'); assert.equal(X.modeFor({}, 1880), 'train'); assert.equal(X.modeFor({trainYear: 1900}, 1880), 'diligence'); assert.equal(X.modeFor({mode: 'cheval'}, 1950), 'cheval'); assert.equal(X.modeFor({year: 1700}, NaN), 'pied');
        const c = [400, 300], pts = Array.from({length: 40}, (_, i) => { const a = i * .7, d = 20 + i * 9; return {x: c[0] + d * Math.cos(a), y: c[1] + d * Math.sin(a), hours: 1 + (i * 37 % 23)}; });
        const L = X.travelLayout(c, pts, 12.5);
        L.forEach((g, i) => { const r = Math.hypot(g.nx - c[0], g.ny - c[1]); assert.ok(Math.abs(r / g.hours - 12.5) < 1e-9, 'r ∝ t');
            const a0 = Math.atan2(pts[i].y - c[1], pts[i].x - c[0]), a1 = Math.atan2(g.ny - c[1], g.nx - c[0]); assert.ok(Math.abs(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0))) < 1e-9, 'même direction'); });
        // le dessin : chaque point à k × heures du centre, sur la direction de sa vraie place (le trait qui les relie passe par le centre)
        const s = {kind: 'travelmap', ...R.KINDS.travelmap.sample()}, svg = R.svg(s, 900);
        assert.doesNotMatch(svg, /NaN/); assert.match(svg, /data-ana="travel"/); assert.match(svg, /Temps approximatifs/); assert.match(svg, />1 jour</); assert.match(svg, />½ journée</);
        const k = Number(svg.match(/data-ana-k="([\d.]+)"/)[1]), pts2 = [...svg.matchAll(/data-ana-h="([\d.]+)" data-ana-r="([\d.]+)"/g)].map(m => [Number(m[1]), Number(m[2])]);
        assert.ok(pts2.length >= 10, pts2.length + ' points'); pts2.forEach(([h, r]) => { if (h > .05) assert.ok(Math.abs(r / h - k) < .02 * k + .02, `${r}/${h} ≠ ${k}`); });
        const cm = svg.match(/<g pointer-events="none"><circle cx="([\d.]+)" cy="([\d.]+)"/), C0 = [Number(cm[1]), Number(cm[2])];
        [...svg.matchAll(/<line x1="([\d.-]+)" y1="([\d.-]+)" x2="([\d.-]+)" y2="([\d.-]+)" stroke="#6b7280"/g)].forEach(m => { const [x1, y1, x2, y2] = m.slice(1).map(Number), a0 = Math.atan2(y1 - C0[1], x1 - C0[0]), a1 = Math.atan2(y2 - C0[1], x2 - C0[0]); assert.ok(Math.abs(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0))) < .03, 'direction gardée à l’écran'); });
        assert.match(R.svg({...s, o: {...s.o, mode: 'pied'}}, 900), /À pied 4,5 km\/h/); assert.doesNotMatch(R.svg({...s, o: {...s.o, rings: false}}, 900), />1 jour</);
        assert.match(R.svg({kind: 'travelmap', o: {map: 'fr'}, rows: []}, 600), /Ajoute des lieux/);
    });

    await t('textes visibles traduits dans les 8 langues (diagramme-cartes-plus6.tsv)', () => {
        const tsv = fs.readFileSync(path.join(appRoot, 'assets/i18n/src/diagramme-cartes-plus6.tsv'), 'utf8').split('\n');
        assert.equal(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l.slice(0, 60)));
        // tout ce que les 3 sortes font passer par i18n, et leurs libellés de réglages, existe dans chaque langue
        for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, ...K.grids.flatMap(g => [g.label, ...g.cols.map(c => c.label)]), ...K.options.filter(o => !['map', 'country', 'level', 'frame', 'frameZone', 'view', 'proj', 'insets', 'idf', 'parentLines', 'context', 'sea', 'seaColor', 'height'].includes(o.k)).flatMap(o => [o.label, o.hint, ...(o.choices || []).map(c => c[1])])].forEach(s => s && seenI18n.add(s)); }
        const data = new Set(['Corrèze', 'Puy-de-Dôme', 'Rhône', 'Bouches-du-Rhône', 'Lozère', 'Haute-Vienne', 'Creuse', 'Cantal', 'Lot', 'Paris', 'Dordogne', 'Gironde', 'Aveyron', 'Charente', 'Haute-Garonne', 'Allier', 'Indre', 'Lot-et-Garonne', 'Seine-Saint-Denis', 'Hauts-de-Seine', 'Cher', 'Nord', 'Tarn-et-Garonne', 'Loiret']);
        for (const lang of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const J = JSON.parse(fs.readFileSync(path.join(appRoot, `assets/i18n/${lang}.json`), 'utf8')), miss = [...seenI18n].filter(s => s && !data.has(s) && !/^[\d\s.,{}a-z]*$/i.test(s) && !(s in J)); assert.deepEqual(miss, [], lang); }
    });
};

/* ── 2. Navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { console.log('… pas de Playwright : partie navigateur sautée'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ana-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db(); echo "ok";'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramCartesPlus6 && window.LCNDA_EXT?.diagramFondCarte, null, {timeout: 30000}); await p.waitForTimeout(300); };
    const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }));
    const until = (p, fn, arg, what, timeout = 15000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    /** ouvre l'exemple d'une sorte ; rend le temps jusqu'au dessin fini (fond compris) */
    const openKind = async (p, k, extra = {}) => {
        await closeEditor(p);
        const ms = await p.evaluate(async ([k2, ex]) => { const R = window.LCNDA_EXT.diagramRender, s = {kind: k2, ...R.KINDS[k2].sample()}; s.o = {...s.o, ...ex}; const t0 = performance.now(); window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: R.KINDS[k2].label});
            for (let i = 0; i < 400; i++) { const g = document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-ana]'); if (g && !document.querySelector('.h-dg-dlg [data-dg-preview] [data-geo-wait]')) return performance.now() - t0; await new Promise(r => setTimeout(r, 10)); } return -1; }, [k, extra]);
        assert.ok(ms > 0, `${k} : dessin jamais fini`); return ms;
    };
    const noSideScroll = async (p, what) => { const o = await p.evaluate(() => ({doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, dlg: [...document.querySelectorAll('.h-dg-dlg .h-dg-pane, .h-dg-dlg .h-dg-side, .c6-morph')].map(e => e.scrollWidth - e.clientWidth)})); assert.ok(o.doc <= 1, `${what} : la page déborde de ${o.doc}`); o.dlg.forEach(x => assert.ok(x <= 1, `${what} : déborde de ${x}`)); };
    /** le temps du dessin seul, sans mémoire (une largeur jamais dessinée), le meilleur de 3 essais (la machine peut être occupée ailleurs) */
    let wSeq = 0;
    const drawMs = (p, k, extra = {}) => p.evaluate(([k2, ex, w0]) => { const R = window.LCNDA_EXT.diagramRender, s = {kind: k2, ...R.KINDS[k2].sample()}; s.o = {...s.o, ...ex}; let best = Infinity;
        for (let i = 0; i < 3; i++) { const t0 = performance.now(), svg = R.svg(s, w0 + i); best = Math.min(best, performance.now() - t0); if (!/data-ana=/.test(svg)) return -1; } return best; }, [k, extra, Math.min(1400, Math.max(320, p.viewportSize().width - 60)) + 0.25 * (++wSeq)]);
    const apiGet = async action => (await (await fetch(base + 'api.php?action=' + action)).json());
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p); await ready(p);
        await t('navigateur : les 3 anamorphoses dans la galerie « Cartes », vignettes dessinées', async () => {
            await p.evaluate(() => { window.__ch = window.LCNDA_EXT.diagramsInternals.chooseType(); });
            await p.waitForSelector('.h-dg-gallery .h-dg-tile');
            await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
            await until(p, () => !document.querySelector('dialog.h-dg-gallery [data-geo-wait]'), null, 'vignettes dessinées', 30000);
            const groups = await p.$$eval('.h-dg-gallery h4', hs => Object.fromEntries(hs.map(h => [h.textContent, [...h.nextElementSibling.querySelectorAll('.h-dg-tile')].map(x => x.textContent.trim())])));
            for (const k of KINDS) { const label = await p.evaluate(k2 => window.LCNDA_EXT.diagramRender.KINDS[k2].label, k); assert.ok(groups.Cartes?.some(x => x.includes(label)), `${k} dans Cartes`); }
            const minis = await p.$$eval('.h-dg-gallery .h-dg-tile .h-dg-mini svg [data-ana]', els => els.map(e => e.getAttribute('data-ana'))); assert.deepEqual([...new Set(minis)].sort(), ['anamorph', 'olson', 'travel']);
            await p.click('.h-dg-gallery [data-close]');
        });
        await t('navigateur : « Graphique » avec au moins deux choix dans « Partir des données », pour chaque sorte', async () => {
            for (const k of KINDS) {
                assert.ok(await p.evaluate(k2 => (window.LCNDA_EXT.diagramGraphique?.PANELS?.[k2] || []).length, k) >= 2, `${k} : points de départ`);
                await closeEditor(p); await p.evaluate(k2 => { window.LCNDA_EXT.openDiagramEditor(null, {kind: k2}); }, k);
                await p.waitForSelector('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]');
                const count = () => p.evaluate(() => { const pane = document.querySelector('dialog[open] .h-dg-side'); const lab = [...pane.querySelectorAll('label')].find(l => /^Graphique/.test(l.textContent.trim())); const s = lab?.querySelector('select'); return s ? [...s.options].filter(o => o.value && !o.disabled).length : 0; });
                await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] .h-dg-side label')].some(l => /^Graphique/.test(l.textContent.trim()) && [...(l.querySelector('select')?.options || [])].filter(o => o.value && !o.disabled).length >= 2), null, {timeout: 8000}).catch(() => {});
                const nb = await count(); assert.ok(nb >= 2, `${k} : ${nb} choix dans « Graphique »`);
            }
            await closeEditor(p);
        });
        await t('navigateur 1440 px : chaque sorte s’ouvre et se dessine en moins de 2 s', async () => {
            for (const k of KINDS) {
                const open = await openKind(p, k), ms = await drawMs(p, k); console.log(`    ${k} : dessin ${Math.round(ms)} ms (sans mémoire), éditeur ouvert et dessiné en ${Math.round(open)} ms`);
                assert.ok(ms > 0 && ms < 2000, `${k} : ${ms} ms`); assert.ok(open < 8000, `${k} : éditeur en ${open} ms`);
                const svg = await p.$eval('.h-dg-dlg [data-dg-preview] svg', e => e.outerHTML); assert.doesNotMatch(svg, /NaN|undefined/); await noSideScroll(p, k);
            }
            // 🌀 96 départements, 10 et 20 passes
            const ms = [await drawMs(p, 'anamorph', {passes: 10}), await drawMs(p, 'anamorph', {passes: 20})];
            console.log(`    🌀 96 départements, sans mémoire : ${ms.map(x => Math.round(x) + ' ms').join(' (10 passes), ')} (20 passes)`); ms.forEach(x => assert.ok(x < 2000, `${x} ms`));
        });
        await t('navigateur : le curseur « Déformation » redessine, s’enregistre, et l’export suit', async () => {
            await openKind(p, 'anamorph');
            await p.waitForSelector('.h-dg-dlg [data-dg-preview] .c6-morph input[data-c6-morph]');
            assert.equal(await p.$eval('.c6-morph input', e => e.value), '100');
            await p.$eval('.c6-morph input', e => { e.value = '0'; e.dispatchEvent(new Event('input', {bubbles: true})); });
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-ana-morph="0"]'), null, 'vraie carte à 0 %');
            await p.$eval('.c6-morph input', e => { e.value = '30'; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); });
            await p.waitForTimeout(400); // l'éditeur redessine avec le réglage enregistré
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-ana-morph="30"]') && document.querySelector('.c6-morph output')?.textContent === '30 %', null, 'redessiné à 30 %');
            await p.click('.h-dg-dlg [data-dg-tab="opts"]'); assert.equal(await p.$eval('.h-dg-dlg [data-opt="morph"]', e => e.value), '30', 'le réglage suit le curseur');
            await p.click('.h-dg-dlg [data-dg-save]'); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg'));
            const d = (await apiGet('diagrams')).diagrams.find(x => x.name === 'Anamorphose (formes étirées)'); assert.ok(d, 'enregistré'); assert.equal(Number(d.spec.o.morph), 30);
            const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals; await I.exportAs('svg', 'Ana', I.specOf(I.byId(id))); }, d.id)]);
            const txt = fs.readFileSync(await dl.path(), 'utf8'); assert.match(txt, /data-ana-morph="30"/, 'l’export est le dessin de l’aperçu'); assert.match(txt, /déformation 30 %/);
        });
        await t('navigateur : mode consultation, le curseur ne change pas le diagramme', async () => {
            await openKind(p, 'anamorph', {morph: 80}); await p.waitForSelector('.c6-morph input');
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await p.$eval('.c6-morph input', e => { e.value = '10'; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); });
            await p.waitForTimeout(400); await p.click('.h-dg-dlg [data-dg-tab="opts"]');
            assert.equal(await p.$eval('.h-dg-dlg [data-opt="morph"]', e => e.value), '80', 'rien enregistré');
            await p.evaluate(() => document.body.classList.remove('is-kiosk')); await closeEditor(p);
        });
        await ctx.close();
        for (const [w, dark] of [[390, false], [390, true], [1440, true]]) {
            const c2 = await browser.newContext({viewport: {width: w, height: 844}, colorScheme: dark ? 'dark' : 'light'}), q = await c2.newPage(); watch(q); await ready(q);
            await t(`navigateur ${w} px${dark ? ' sombre' : ''} : les 3 sortes dessinées, lisibles, sans défilement de côté`, async () => {
                for (const k of KINDS) {
                    const open = await openKind(q, k), ms = await drawMs(q, k); assert.ok(ms > 0 && ms < 2000, `${k} : ${ms} ms`); assert.ok(open < 8000, `${k} : éditeur en ${open} ms`); await noSideScroll(q, k);
                    const box = await q.$eval('.h-dg-dlg [data-dg-preview] svg', e => { const b = e.getBoundingClientRect(); return {x: b.x, r: b.right, w: b.width}; }); assert.ok(box.w > 100 && box.r <= w + 1, `${k} : l’image tient (${JSON.stringify(box)})`);
                    // texte lisible : le fond du dessin reste clair (le texte sombre des cartes s'y lit en mode sombre aussi)
                    const bg = await q.$eval('.h-dg-dlg [data-dg-preview] svg', e => { let el = e; while (el) { const c = getComputedStyle(el).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; el = el.parentElement; } return 'rgb(255, 255, 255)'; });
                    const [r0, g0, b0] = bg.match(/\d+/g).map(Number); assert.ok(r0 * .299 + g0 * .587 + b0 * .114 > 150, `${k} : le texte sombre des cartes doit rester sur fond clair (${bg})`);
                    if (SHOTS) await (await q.$('.h-dg-dlg [data-dg-preview]')).screenshot({path: path.join(SHOTS, `${k}-${w}${dark ? '-sombre' : ''}.png`)});
                    if (k === 'anamorph') { await q.waitForSelector('.c6-morph input'); const b = await (await q.$('.c6-morph input')).boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= w + 1, 'le curseur se voit'); }
                }
                await closeEditor(q);
            });
            await c2.close();
        }
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🗺 Anamorphoses : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
