'use strict';
/**
 * ✨ « Projections, encore » (maquette docs/design/projections-encore.html) : node tests/test-projections-encore.js
 * Sans navigateur (d3-geo de assets/vendor/d3-geo, heritage-projections-surprenantes.js, heritage-projections-reserve.js,
 * heritage-diagram-cartes.js et heritage-carte-outils.js dans un bac à sable) :
 *  · les 21 projections : dans les choix (groupe, « ✓ … · ✗ … », nom court), jamais de nom de marque ; chacune dessine le bord
 *    de la Terre sans NaN, la France là où elle doit l'être, et fait l'aller et retour ; les réglages (Hufnagel et l'hyperelliptique
 *    au curseur, l'azimutale à deux points) changent vraiment la carte ; valeurs piégées refusées ;
 *  · points de référence : Briesemeister = Hammer oblique centrée 10° E 45° N (le centre au milieu), les 50 États (GS-50) et
 *    l'Alaska autour de leur centre, Ptolémée (le parallèle 36° N droit sur la 1re, Thulé en haut), les 12 fuseaux de 30°
 *    (polyconique : le méridien central de chacun est droit et juste) ;
 *  · 🔤 chercher par ancien nom (Sanson-Flamsteed → la sinusoïdale ; carte plate → l'équirectangulaire ; sans accents) ;
 *  · 🧭 les lignes de portulan (data-map-portulan, 17 roses, couleur réglable, refus d'une couleur piégée).
 * La partie navigateur (les deux fenêtres de choix, la planche des fuseaux, 390 px sombre) : tests/test-projections-reserve.js.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {console, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, Response, Blob, DecompressionStream,
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
sb.window = sb; sb.globalThis = sb; sb.LCNDA_APP = {};
vm.createContext(sb);
for (const f of ['internmap', 'd3-array', 'd3-geo', 'd3-geo-projection', 'd3-geo-polygon']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/vendor/d3-geo', f + '.min.js'), 'utf8'), sb, {filename: f});
for (const f of ['heritage-projections-surprenantes.js', 'heritage-projections-reserve.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-carte-outils.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.LCNDA_EXT, GC = ext.diagramCartes, PS = ext.projSurprenantes, d3 = sb.d3;
const RAD = Math.PI / 180;
const ENCORE = ['airy', 'bromley', 'cahillkeyes', 'fahey', 'hufnagel', 'hyperelliptical', 'iquartic', 'isinumoll', 'mtquartic', 'rectpolyconic', 'twopointaz', 'gs50', 'alaska',
    'complexlog', 'imollweide', 'ptolemy1', 'ptolemy2', 'ortelius', 'apian', 'briesemeister', 'gores'];
/** le centre de chaque projection pour l'essai (celles d'une région : la région) */
const CTR = {gs50: [-100, 40], alaska: [-150, 64], airy: [2, 46], complexlog: [2, 46], twopointaz: [2, 46], rectpolyconic: [2, 46]};
const X = {twopointaz: {pts: [[1.77, 45.27], [-73.57, 45.5]]}};
const bbox = rings => { let b = [Infinity, Infinity, -Infinity, -Infinity], nan = 0; rings.forEach(r => { for (let i = 0; i + 1 < r.length; i += 2) { if (!Number.isFinite(r[i]) || !Number.isFinite(r[i + 1])) { nan++; continue; } b = [Math.min(b[0], r[i]), Math.min(b[1], r[i + 1]), Math.max(b[2], r[i]), Math.max(b[3], r[i + 1])]; } }); return {b, nan}; };
const near = (a, b, e) => Math.abs(a - b) <= e;
const lonDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

(async () => {
    await t('les 21 projections dans les choix : groupe, « ✓ … · ✗ … », nom court, calculées par d3 ; aucun nom de marque', () => {
        const byKey = new Map(GC.PROJS.map(p => [p[0], p]));
        for (const k of ENCORE) {
            const p = byKey.get(k); assert.ok(p, k); assert.ok(p[2] >= 0 && p[2] <= 4, k + ' : groupe'); assert.match(p[3], /^✓ \S.* · ✗ \S.*$/, k);
            assert.ok(GC.PROJ_TAGS[k], k + ' : nom court'); assert.ok(GC.D3P.has(k), k + ' : d3'); assert.ok(PS.KEYS.includes(k), k + ' : dans le pont');
            assert.doesNotMatch(p[1] + p[3] + GC.PROJ_TAGS[k], /Dymaxion|AuthaGraph|Craig/i, k);
        }
        assert.doesNotMatch(JSON.stringify(GC.PROJ_ALIASES), /Dymaxion|AuthaGraph|Craig/i, 'les anciens noms non plus');
        // McBryde-Thomas : la quartique à pôles plats est une entrée à part (la « mcbryde » d'avant : parabolique et sinusoïdale)
        assert.equal(JSON.stringify(GC.PROJ_VARS.mcbryde.map(v => v[0])), '["parabolic","sinusoidal"]'); assert.ok(byKey.has('mtquartic'));
    });
    await t('chacune : le bord de la Terre sans NaN, un cadre fini, la France dessinée (sauf les cartes d’ailleurs), l’aller et retour', () => {
        const bad = [], FR = Float64Array.from([-4.5, 48.4, 2.5, 51, 8, 49, 7.5, 43.6, 3, 42.5, -1.7, 43.4, -4.5, 48.4]);
        for (const k of ENCORE) {
            const [l0, p0] = CTR[k] || [0, 0], P = PS.make(k, l0 * RAD, p0 * RAD, X[k] || {}), {b, nan} = bbox(P.outlineRings());
            if (nan) bad.push(`${k} : ${nan} NaN`); if (!(b[2] - b[0] > 0 && b[2] - b[0] < 50 && b[3] - b[1] > 0 && b[3] - b[1] < 50)) bad.push(`${k} : cadre ${b}`);
            if (!['gs50', 'alaska'].includes(k) && !P.cut(FR).length) bad.push(`${k} : pas de France`);
            let tot = 0, wrong = 0;
            for (let lo = l0 - 50; lo <= l0 + 50; lo += 11) for (let la = Math.max(-70, p0 - 35); la <= Math.min(75, p0 + 25); la += 9) {
                const q = P.f(lo * RAD, la * RAD); if (!Number.isFinite(q[0])) continue; tot++;
                const z = P.inv(q[0], q[1]); if (!(lonDiff(z[0] / RAD, lo) < 1e-4 && near(z[1] / RAD, la, 1e-4))) wrong++;
            }
            if (tot < 5) bad.push(`${k} : ${tot} points seulement`); if (wrong > tot * .03) bad.push(`${k} : ${wrong}/${tot} allers et retours faux`); // une coupure peut tomber pile sur un point de la grille
        }
        assert.deepEqual(bad, []);
    });
    await t('les réglages : le curseur de Hufnagel et de l’hyperelliptique change la forme (surfaces gardées) ; les deux lieux ; valeurs piégées', () => {
        for (const k of ['hufnagel', 'hyperelliptical']) {
            const a = PS.make(k, 0, 0, {k: 10}), b = PS.make(k, 0, 0, {k: 90}), ba = bbox(a.outlineRings()).b, bb = bbox(b.outlineRings()).b;
            assert.ok(Math.abs((ba[3] - ba[1]) / (ba[2] - ba[0]) - (bb[3] - bb[1]) / (bb[2] - bb[0])) > .02, k + ' : la forme change');
            // surfaces justes : deux cases de 10° × 10° (équateur et 50° N) gardent le rapport de leurs surfaces sur la Terre
            const area = (P, la) => { const r = []; for (const [lo, l] of [[0, la], [10, la], [10, la + 10], [0, la + 10]]) r.push(P.f(lo * RAD, l * RAD)); let s = 0; for (let i = 0; i < 4; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % 4]; s += x1 * y2 - x2 * y1; } return Math.abs(s / 2); };
            const ratio = area(b, 50) / area(b, 0), sph = (Math.sin(60 * RAD) - Math.sin(50 * RAD)) / Math.sin(10 * RAD); assert.ok(near(ratio, sph, .02), `${k} : ${ratio} ≠ ${sph}`);
        }
        const x = GC.projExtra({projShape: '<img onerror=1>', projPts: [{lon: 1.77, lat: 45.27}, {lon: 'x', lat: 2}, {lon: 300, lat: 1}]}, 'hufnagel'); assert.equal(x, null, 'valeurs piégées refusées');
        const x2 = GC.projExtra({projPts: [{lon: 1.77, lat: 45.27}, {lon: -73.57, lat: 45.5}, {lon: 2.35, lat: 48.85}], projThree: 1}, 'twopointaz'); assert.equal(x2.pts.length, 2, 'jamais trois lieux');
        const P = PS.make('twopointaz', 0, 0, x2), Q = PS.make('twopointaz', 0, 0, {pts: [[1.77, 45.27], [2.35, 48.85]]});
        assert.notDeepEqual(P.f(-30 * RAD, 50 * RAD), Q.f(-30 * RAD, 50 * RAD), 'les lieux comptent');
    });
    await t('points de référence : Briesemeister (10° E 45° N au milieu, rapport 1,75), Ptolémée, les 12 fuseaux, GS-50 et l’Alaska', () => {
        const B = PS.make('briesemeister', 0, 0, {}), c = B.f(10 * RAD, 45 * RAD); assert.ok(Math.hypot(c[0], c[1]) < 1e-9, 'le centre ' + c);
        const {b} = bbox(B.outlineRings()); assert.ok(near((b[2] - b[0]) / (b[3] - b[1]), 1.75, .01), 'rapport ' + (b[2] - b[0]) / (b[3] - b[1]));
        // Ptolémée, 1re projection : les parallèles sont des cercles autour d'un même point (un cône) ; Thulé (63° N) au-dessus de l'équateur
        const P1 = PS.make('ptolemy1', 0, 0, {}), th = P1.f(0, 63 * RAD), eq = P1.f(0, 0); assert.ok(th[1] > eq[1], 'Thulé en haut');
        const r1 = P1.f(-40 * RAD, 36 * RAD), r2 = P1.f(40 * RAD, 36 * RAD); assert.ok(near(r1[1], r2[1], 1e-9) && r1[0] < 0 && r2[0] > 0, 'symétrique');
        // les fuseaux : 12 morceaux ; le méridien central de chaque fuseau (polyconique) est droit et juste : 90° de latitude = π/2
        const G = PS.make('gores', 0, 0, {}); const m = [0, 30, 60, 90, 120, 150, -30, -60, -90, -120, -150, 180].map(lo => { const a = G.f((lo - 15) * RAD, 0), z = G.f((lo - 15) * RAD, 89.999 * RAD); return z[1] - a[1]; });
        m.forEach((d, i) => assert.ok(near(d, Math.PI / 2, 1e-3), `fuseau ${i} : ${d}`));
        const g50 = PS.make('gs50', 0, 0, {}), al = PS.make('alaska', 0, 0, {}); assert.ok(Number.isFinite(g50.f(-100 * RAD, 40 * RAD)[0]) && !Number.isFinite(g50.f(10 * RAD, 50 * RAD)[0]), 'GS-50 : les États-Unis, pas l’Europe');
        assert.ok(Number.isFinite(al.f(-150 * RAD, 64 * RAD)[0]) && !Number.isFinite(al.f(-100 * RAD, 40 * RAD)[0]), 'Alaska seulement');
    });
    await t('🔤 chercher par ancien nom : Sanson-Flamsteed, carte plate, Peters, sans accents ni majuscules ; rien pour un nom inconnu', () => {
        assert.equal(GC.projFind('Sanson-Flamsteed')[0][0], 'sinusoidal'); assert.equal(GC.projFind('sanson flamsteed')[0][2], 'Sanson-Flamsteed', 'l’ancien nom trouvé est dit');
        assert.ok(GC.projFind('carte plate').some(r => r[0] === 'equirect')); assert.ok(GC.projFind('PETERS').some(r => r[0] === 'gallpeters'));
        assert.ok(GC.projFind('ptolemee').some(r => r[0] === 'ptolemy1') && GC.projFind('ptolemee').some(r => r[0] === 'ptolemy2'), 'sans accents');
        assert.ok(GC.projFind('Mollweide').length >= 2 && GC.projFind('Mollweide')[0][2] === '', 'les noms d’abord');
        assert.equal(GC.projFind('zzzz').length, 0); assert.equal(GC.projFind('a').length, 0, 'au moins deux lettres');
        assert.ok(GC.projFind('Waldseemüller').some(r => r[0] === 'gores'));
    });
    await t('🧭 les lignes de portulan : 17 roses, 32 caps chacune, couleur réglable, couleur piégée refusée, rien sans la case', () => {
        const pr = {p: (lo, la) => [lo + 180, 90 - la], view: [-180, -85, 180, 85]};
        assert.doesNotMatch(ext.carteOutils.overlay({}, pr, 800, 400), /data-map-portulan/);
        const s = ext.carteOutils.overlay({mapPortulan: {c: '#123456'}}, pr, 800, 400);
        assert.match(s, /data-map-portulan="1"/); assert.match(s, /data-map-rose="1"/); assert.match(s, />N</); assert.ok((s.match(/#123456/g) || []).length > 5);
        assert.equal((s.match(/<circle /g) || []).length, 17, '16 roses autour, une au milieu');
        const d = (s.match(/d="([^"]+)"/g) || []).join(''), segs = (d.match(/M/g) || []).length; assert.equal(segs, 17 * 32, '32 caps par rose');
        const bad = ext.carteOutils.overlay({mapPortulan: {c: 'red" onload="x'}}, pr, 800, 400); assert.doesNotMatch(bad, /onload/); assert.match(bad, /#8b2e16/, 'la couleur par défaut');
        assert.ok(ext.carteOutils.KEYS.includes('mapPortulan'));
    });
    console.log(failed ? `\n${failed} échec(s), ${n} réussi(s)` : `\n✓ ${n} essais réussis`);
    process.exit(failed ? 1 : 0);
})();
