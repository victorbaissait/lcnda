'use strict';
/**
 * 🗂 Carte en couches (assets/js/heritage-diagram-couches.js) et les options de cartes qui vont avec (heritage-diagram-cartes.js :
 * cadre imposé o.__frame, 📐 seuils naturels de Jenks, ↔ couleurs divergentes, ▦ motifs au lieu des couleurs, 〰 faisceaux ;
 * heritage-diagram-cartes-plus4.js : faisceaux des flux regroupés) :
 *     node tests/test-diagramme-couches.js
 * 1. Sans navigateur : 3 couches de sortes différentes se calent sur le même cadre (un lieu connu au même pixel dans chaque
 *    couche, et le même point dessiné au même endroit) ; fond et source dessinés une seule fois ; ordre, opacité, mélange,
 *    couches cachées ; une légende par couche, titrée de son nom ; cartes abstraites refusées (message) ; apparition des couches
 *    (réglage du Studio) ; Jenks juste (jeu connu, et contre la recherche de toutes les découpes) et rapide ; couleur neutre au
 *    centre (moyenne, médiane, valeur tapée) ; motifs dans les zones et la légende (plus serrés pour les grands chiffres) ;
 *    faisceaux : les milieux des flux voisins se rapprochent, les bouts ne bougent pas, force 0 = lignes droites.
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve : l'éditeur (renommer, cacher, opacité, ↑ ↓ et flèches du clavier,
 *    glisser-déposer, dupliquer, supprimer et ↶ Annuler, ajouter depuis la galerie et depuis mes cartes, carte refusée,
 *    « Modifier cette couche » puis retour) ; « Graphique » : les assemblages tout prêts ; enregistré ; mode consultation ;
 *    export SVG valide et PNG, noté dans « Qui a vu quoi » ; scène du 🎞 Studio (image 0) ; ▦ Motifs dans ⚙️ Personnaliser ;
 *    faisceaux des flux regroupés ; 1440 px, 390 px sombre sans défilement de côté ; aucune erreur JavaScript.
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

/* ── 1. Bac à sable ── */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, Response, Blob, DecompressionStream,
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-couches.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, G = ext.diagramCartes, R = ext.diagramRender, L = ext.diagramCouches;
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const sample = k => JSON.parse(JSON.stringify({kind: k, ...R.KINDS[k].sample()}));
const PARIS = [2.3522, 48.8566];
/** trois couches : zones colorées, ronds, flux (les deux dernières ont Paris : un rond, un point de départ) */
const three = (extra = {}) => ({kind: 'layers', o: {title: 'Trois couches', ...extra}, layers: [
    {id: 'zones', name: 'Zones <b>colorées</b>', opacity: 100, visible: true, spec: sample('choropleth')},
    {id: 'ronds', name: 'Ronds', opacity: 70, visible: true, spec: {...sample('bubblemap'), rows: [{label: 'Paris 48.8566, 2.3522', s0: 40}, {label: 'Rennes 48.11, -1.68', s0: 20}]}},
    {id: 'flux', name: 'Flux', opacity: 90, visible: true, blend: 'multiply', spec: {...sample('flowmap'), rows: [{from: 'Rennes 48.11, -1.68', to: 'Paris 48.8566, 2.3522', value: 12}, {from: 'Brest 48.39, -4.49', to: 'Paris 48.8566, 2.3522', value: 5}]}}]});
const layerParts = svg => [...svg.matchAll(/<g data-layer="([^"]+)" data-layer-kind="([^"]+)"[^>]*?(?: opacity="([\d.]+)")?(?: style="([^"]*)")? clip-path/g)].map(m => ({id: m[1], kind: m[2], op: m[3] ? Number(m[3]) : 1, style: m[4] || ''}));
/** le centre du rond (ou du point) dont la bulle commence par « Paris » dans une couche */
const parisIn = (svg, id) => { const i = svg.indexOf(`<g data-layer="${id}"`), j = svg.indexOf('<g data-layer="', i + 10), part = svg.slice(i, j > 0 ? j : undefined); const m = part.match(/<circle cx="([\d.]+)" cy="([\d.]+)"[^>]*><title>Paris/); return m ? [Number(m[1]), Number(m[2])] : null; };

const sandbox = async () => {
    await t('la sorte « Carte en couches » : groupe Cartes, réglages, exemple de 3 couches, assemblages tout prêts, export noté, réglage du Studio', () => {
        const K = R.KINDS.layers; assert.ok(K && K.group === 'Cartes' && K.icon && /couches/i.test(K.label));
        assert.ok(K.options.some(o => o.k === 'frame') && K.options.some(o => o.k === 'proj'), 'cadrage et projection communs');
        assert.equal(K.sample().layers.length, 3); assert.ok(K.logExport && K.dataPane && K.fromApp?.html && K.fromApp?.bind && K.resolve);
        assert.ok(Object.keys(L.PRESET_DEF).length >= 3); for (const k of ['zones_ronds', 'zones_flux']) assert.ok(L.presetLayers(k).length >= 2, k); // les autres : dans le navigateur (toutes les cartes chargées)
        assert.equal(K.animParams?.[0]?.key, 'fade');
        const php = fs.readFileSync(path.join(appRoot, 'lib/verrou.php'), 'utf8'); assert.match(php, /'layers'[^\]]*\], true\)/, 'liste des exports de cartes (lib/verrou.php)'); // d'autres sortes de cartes la suivent
        assert.match(fs.readFileSync(path.join(appRoot, 'assets/js/app-verrou.js'), 'utf8'), /map_layers:/);
        const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8'); assert.ok(idx.indexOf('heritage-diagram-couches.js') > idx.indexOf('heritage-diagram-nouveaux4.js'), 'chargé après les autres diagrammes');
        const js = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-diagram-couches.js'), 'utf8'); assert.doesNotMatch(js, /fetch\(\s*['"`]https?:|https?:\/\//, 'rien sur le réseau');
    });
    await t('3 couches de sortes différentes : le même cadre, un lieu connu (Paris) au même pixel dans chaque couche et dans le dessin', async () => {
        const spec = await R.KINDS.layers.resolve(three()), W = 868, fs0 = 12, FR = L.frameOf(spec, W, fs0);
        assert.ok(FR && FR.F && FR.pr, 'cadre commun'); const ref = FR.pr.p(...PARIS); assert.ok(ref.every(Number.isFinite));
        for (const Lr of L.layersOf(spec)) {
            const K = R.KINDS[Lr.spec.kind], out = K.render({...Lr.spec, o: {...Lr.spec.o, __frame: {...FR.F, bare: true}}}, W, fs0);
            const q = out.geo.pr.p(...PARIS); assert.ok(Math.abs(q[0] - ref[0]) < .01 && Math.abs(q[1] - ref[1]) < .01, `${Lr.spec.kind} : ${q} ≠ ${ref}`);
            assert.equal(out.geo.h, FR.pr.h, `${Lr.spec.kind} : même hauteur`);
            assert.doesNotMatch(out.svg, /data-map-bg|fill="#e3edf6"/, `${Lr.spec.kind} : pas de fond à elle`);
        }
        // le cadre imposé passe par projOf et fitProj, quelle que soit la vue ou la taille demandée
        const pr2 = G.fitProj(G.projOf({__frame: FR.F, proj: 'mercator'}, [0, 0, 1, 1]), [0, 0, 1, 1], 123, 456, true), q2 = pr2.p(...PARIS);
        assert.ok(Math.abs(q2[0] - ref[0]) < .01 && Math.abs(q2[1] - ref[1]) < .01 && pr2.h === FR.pr.h);
        assert.deepEqual(Array.from(G.viewOf({__frame: FR.F, frame: 'france'})), Array.from(FR.F.view));
        // dans le dessin : le rond de Paris (couche « Ronds ») et le point de départ de Paris (couche « Flux ») au même endroit
        const svg = R.svg(spec, 900), a = parisIn(svg, 'ronds'), b = parisIn(svg, 'flux');
        assert.ok(a && b, 'Paris dans les deux couches'); assert.ok(Math.abs(a[0] - b[0]) < .15 && Math.abs(a[1] - b[1]) < .15, `${a} / ${b}`);
        assert.ok(Math.abs(a[0] - ref[0]) < .15 && Math.abs(a[1] - ref[1]) < .15, 'au pixel du cadre commun');
        assert.doesNotMatch(svg, /NaN|Infinity|data-geo-wait|data-lay-wait/);
        // une projection commune choisie (Bonne) : toujours calées
        const s2 = await R.KINDS.layers.resolve(three({proj: 'bonne'})), svg2 = R.svg(s2, 900), a2 = parisIn(svg2, 'ronds'), b2 = parisIn(svg2, 'flux');
        assert.ok(Math.abs(a2[0] - b2[0]) < .15 && Math.abs(a2[1] - b2[1]) < .15, 'Bonne : calées'); assert.equal(L.frameOf(s2, 868, 12).F.proj.kind, 'bonne'); assert.notEqual(svg2, svg, 'un autre dessin');
        assert.doesNotMatch(svg2, /⚠ « /, 'aucune couche refusée');
    });
    await t('fond et source une seule fois, tout en bas ; ordre, opacité, mélange, couche cachée ; une légende par couche, titrée et échappée', async () => {
        const spec = await R.KINDS.layers.resolve(three()), svg = R.svg(spec, 900);
        assert.equal((svg.match(/fill="#e3edf6"/g) || []).length, 1, 'la mer une fois'); assert.equal((svg.match(/>Fond : /g) || []).length, 1, 'la source une fois');
        assert.ok(svg.indexOf('fill="#e3edf6"') < svg.indexOf('<g data-layer='), 'le fond sous les couches');
        assert.equal((svg.match(/data-geo-map="/g) || []).length, 1, 'un seul cadre de carte (cadrage à la souris)');
        const P = layerParts(svg); assert.deepEqual(P.map(x => x.id), ['zones', 'ronds', 'flux']); assert.deepEqual(P.map(x => x.op), [1, .7, .9]); assert.match(P[2].style, /mix-blend-mode:multiply/);
        const legs = [...svg.matchAll(/<g data-layer-legend="([^"]+)"/g)].map(m => m[1]); assert.deepEqual(legs, ['zones', 'ronds', 'flux'], 'une légende par couche, dans l’ordre');
        assert.match(svg, /Zones &lt;b&gt;colorées&lt;\/b&gt;/, 'nom échappé'); assert.doesNotMatch(svg, /<b>colorées/);
        const legZ = svg.slice(svg.indexOf('<g data-layer-legend="zones"'), svg.indexOf('<g data-layer-legend="ronds"')); assert.match(legZ, /<use href="#lay\d+l0"/, 'la légende de la carte colorée reprise');
        // ordre changé, une couche cachée, une autre à 0 %
        const s2 = JSON.parse(JSON.stringify(spec)); s2.layers.reverse(); s2.layers[1].visible = false; s2.layers[0].opacity = 0;
        const svg2 = R.svg(s2, 900), P2 = layerParts(svg2); assert.deepEqual(P2.map(x => x.id), ['flux', 'zones']); assert.equal(P2[0].op, 0);
        assert.deepEqual([...svg2.matchAll(/<g data-layer-legend="([^"]+)"/g)].map(m => m[1]), ['flux', 'zones'], 'pas de légende pour une couche cachée');
        // sans légende
        assert.doesNotMatch(R.svg({...spec, o: {...spec.o, legend: 'none'}}, 900), /data-layer-legend/);
        // apparition des couches (réglage qui bouge du Studio) : 3 couches, fade 0,5 → la 1re entière, la 2e à moitié, la 3e pas encore
        const K = R.KINDS.layers, half = K.animParams[0].apply(spec, .5), P3 = layerParts(R.svg(half, 900)); assert.deepEqual(P3.map(x => x.op), [1, .35, 0]);
        assert.equal(spec.o.fade, undefined, 'apply ne touche pas le diagramme');
    });
    await t('les cartes abstraites sont refusées, avec un message ; anamorphose acceptée à 0 % ; carte sans couche', async () => {
        for (const k of ['tilegrid', 'cartogram', 'map3d', 'smallmaps', 'beforeafter', 'layers']) assert.ok(L.refusal({kind: k}), k);
        assert.ok(L.refusal({kind: 'pie'}), 'pas une carte'); assert.ok(L.refusal({kind: 'nimporte'}));
        for (const k of ['choropleth', 'flowmap', 'bubblemap']) assert.equal(L.refusal({kind: k}), '', k);
        const spec = three(); spec.layers.push({id: 'dedans', name: 'Une autre', spec: {kind: 'layers', o: {}, layers: []}});
        const svg = R.svg(await R.KINDS.layers.resolve(spec), 900); assert.equal(layerParts(svg).length, 3); assert.match(svg, /⚠ « Une autre » n’est pas dessinée : une carte en couches ne se met pas dans une autre/);
        assert.match(R.svg({kind: 'layers', o: {}, layers: []}, 600), /Ajoute une couche/);
        assert.match(R.svg({kind: 'layers', o: {}, layers: [{id: 'a', visible: false, spec: sample('choropleth')}]}, 600), /cachées/);
        assert.equal(L.layersOf({layers: Array.from({length: 20}, (_, i) => ({id: 'x' + i, spec: {kind: 'choropleth'}}))}).length, 12, '12 couches au plus');
    });
    await t('📐 seuils naturels (Jenks) : jeu connu, comparaison avec toutes les découpes, au-delà de 2 000 valeurs', () => {
        assert.deepEqual([...G.jenks([1, 2, 3, 10, 11, 12, 20, 21, 22], 3)], [10, 20]);
        assert.deepEqual([...G.jenks([1, 2, 4, 5, 7, 9, 10, 20], 3)], [7, 20]); // classes 1–5, 7–10, 20 (somme des écarts au carré : 14,67, la plus petite)
        assert.deepEqual([...G.breaksOf([22, 1, 12, 3, 10, 2, 21, 11, 20], {classes: 3, method: 'jenks'})], [10, 20]);
        const sdcm = (s, br) => { const cl = [[]]; let bi = 0; s.forEach(v => { while (bi < br.length && v >= br[bi]) { cl.push([]); bi++; } cl[cl.length - 1].push(v); }); return cl.reduce((t0, c) => { if (!c.length) return t0; const m = c.reduce((a, b) => a + b, 0) / c.length; return t0 + c.reduce((a, v) => a + (v - m) ** 2, 0); }, 0); };
        const best = (s, k) => { let b = Infinity; const rec = (st, left, br) => { if (left === 1) { b = Math.min(b, sdcm(s, br)); return; } for (let i = st + 1; i <= s.length - left + 1; i++) if (s[i] !== s[i - 1]) rec(i, left - 1, [...br, s[i]]); }; rec(0, k, []); return b; };
        for (let trial = 0; trial < 60; trial++) {
            const m = 6 + Math.floor(rnd() * 8), s = Array.from({length: m}, () => Math.round(rnd() * 100)).sort((a, b) => a - b), k = 2 + Math.floor(rnd() * 3);
            if (new Set(s).size <= k) continue;
            const j = G.jenks(s, k); assert.equal(j.length, k - 1, `${s} / ${k}`); assert.ok(Math.abs(sdcm(s, j) - best(s, k)) < 1e-6, `${s} en ${k} : ${j}`);
        }
        const big = Array.from({length: 6000}, (_, i) => (i % 3) * 100 + rnd() * 5), t0 = performance.now(), b = G.jenks(big, 3);
        assert.ok(performance.now() - t0 < 1500, 'rapide'); assert.equal(b.length, 2); assert.ok(b[0] >= 100 && b[0] < 105 && b[1] >= 200 && b[1] < 205, String(b));
        const C = R.KINDS.choropleth.options.find(o => o.k === 'method'); assert.ok(C.choices.some(c => c[0] === 'jenks' && /Jenks/.test(c[1])));
    });
    await t('↔ couleurs divergentes : la zone au centre (moyenne, médiane, valeur tapée) a la couleur neutre ; légende avec le centre', async () => {
        const base = {kind: 'choropleth', o: {map: 'fr', level: 'dep', colorMode: 'diverge', labels: 'none'}, series: [{name: 'N'}], rows: [{label: 'Gers', s0: 10}, {label: 'Cantal', s0: 20}, {label: 'Ain', s0: 30}, {label: 'Var', s0: 100}]};
        const fillOf = (svg, name) => (svg.match(new RegExp(`<path class="dgm-z" d="[^"]*" fill="([^"]+)"><title>${name} `)) || [])[1];
        const s1 = R.svg(await R.KINDS.choropleth.resolve(base), 800); // moyenne : 40 → aucune zone pile au centre
        assert.match(s1, /data-div-centre="40"/); assert.match(s1, /Au centre \(couleur neutre\) : la moyenne, 40/);
        assert.equal(fillOf(s1, 'Gers'), '#2166ac', 'tout en bas : le bleu'); assert.equal(fillOf(s1, 'Var'), '#b2182b', 'tout en haut : le rouge');
        const s2 = R.svg(await R.KINDS.choropleth.resolve({...base, o: {...base.o, divCentre: 'median'}}), 800); // médiane : 25
        assert.match(s2, /data-div-centre="25"/);
        const s3 = R.svg(await R.KINDS.choropleth.resolve({...base, o: {...base.o, divCentre: 'value', divValue: '20'}}), 800);
        assert.equal(fillOf(s3, 'Cantal'), '#f7f7f7', 'la valeur tapée : neutre'); assert.notEqual(fillOf(s3, 'Ain'), '#f7f7f7');
        const s4 = R.svg(await R.KINDS.choropleth.resolve({...base, rows: [{label: 'Gers', s0: 10}, {label: 'Cantal', s0: 20}, {label: 'Ain', s0: 30}], o: {...base.o, divRamp: 'vertviolet'}}), 800);
        assert.equal(fillOf(s4, 'Cantal'), '#f7f7f7', 'la moyenne (20) : neutre'); assert.equal(fillOf(s4, 'Gers'), '#1b7837');
        const sc = G.scaleOf([1, 2, 3, 50], {colorMode: 'diverge', divCentre: 'median'}); assert.equal(sc.centre, 2.5); assert.equal(sc.color(2.5), '#f7f7f7');
    });
    await t('▦ motifs au lieu des couleurs : un motif par classe, plus serré quand le chiffre grandit, les mêmes dans la légende ; dans une couche aussi', async () => {
        const C = R.KINDS.choropleth, s = await C.resolve({...sample('choropleth'), o: {...sample('choropleth').o, patterns: true}}), svg = R.svg(s, 900);
        const pats = [...svg.matchAll(/<pattern id="([^"]+)" data-pat-for="(#[0-9a-f]{6})" data-pat-level="(\w+)" patternUnits="userSpaceOnUse" width="([\d.]+)"/g)];
        const lv = pats.filter(m => m[3] !== 'none'); assert.ok(lv.length >= 4, lv.length + ' motifs');
        const sizes = lv.sort((a, b) => Number(a[3]) - Number(b[3])).map(m => Number(m[4])); assert.ok(sizes.every((v, i) => !i || v < sizes[i - 1]), 'plus serré à chaque classe : ' + sizes);
        assert.ok(pats.some(m => m[3] === 'none'), 'zones sans chiffre : leur motif');
        assert.ok((svg.match(/<path class="dgm-z" d="[^"]*" fill="url\(#/g) || []).length > 50, 'les zones en motifs'); assert.doesNotMatch(svg, /<path class="dgm-z" d="[^"]*" fill="#/);
        const legRects = [...svg.matchAll(/<rect [^>]*fill="url\(#([^)]+)\)" data-pat="1"/g)].map(m => m[1]); assert.ok(lv.every(m => legRects.includes(m[1])), 'chaque motif dans la légende');
        // une couche en motifs
        const spec = three(); spec.layers[0].spec.o.patterns = true; const sv = R.svg(await R.KINDS.layers.resolve(spec), 900);
        const legZ = sv.slice(sv.indexOf('<g data-layer-legend="zones"'), sv.indexOf('<g data-layer-legend="ronds"'));
        assert.match(sv, /<pattern id="[^"]+" data-pat-for=/); assert.match(legZ, /<use href="#lay\d+l0"/);
        assert.ok(L.ZONE_KINDS.has('choropleth') && !L.ZONE_KINDS.has('flowmap'));
    });
    await t('〰 faisceaux : les milieux des flux voisins se rapprochent, les bouts ne bougent pas ; force 0 = lignes droites ; sur la carte des migrations', async () => {
        const segs = [[100, 100, 700, 140], [100, 118, 700, 160], [110, 140, 690, 175], [95, 160, 705, 190], [400, 600, 420, 300]];
        const mid = pl => { let tot = 0; for (let i = 1; i < pl.length; i++) tot += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); let acc = 0; for (let i = 1; i < pl.length; i++) { const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); if (acc + l >= tot / 2) { const f = (tot / 2 - acc) / l; return [pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * f, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * f]; } acc += l; } return pl[0]; };
        const near = P => { let s = 0, c = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const a = mid(P[i]), b = mid(P[j]); s += Math.hypot(a[0] - b[0], a[1] - b[1]); c++; } return s / c; };
        const straight = segs.map(q => [[q[0], q[1]], [q[2], q[3]]]), B = G.bundleFlows(segs, {strength: 1}), B5 = G.bundleFlows(segs, {strength: .5});
        assert.ok(near(B) < near(straight) * .4, `${near(B)} / ${near(straight)}`); assert.ok(near(B5) < near(straight) && near(B5) > near(B), 'force 50 % : entre les deux');
        B.forEach((pl, i) => { assert.deepEqual(Array.from(pl[0]), [segs[i][0], segs[i][1]]); assert.deepEqual(Array.from(pl[pl.length - 1]), [segs[i][2], segs[i][3]]); });
        const lone = B[4]; assert.ok(lone.every(q => Math.abs(q[0] - (400 + (q[1] - 600) * (20 / -300))) < 1), 'un flux sans voisin reste droit');
        assert.deepEqual(G.bundleFlows(segs, {strength: 0}).map(pl => pl.length), [2, 2, 2, 2, 2]);
        const F = R.KINDS.flowmap, sp = await F.resolve({...sample('flowmap'), o: {...sample('flowmap').o, bundle: 80}}), svg = R.svg(sp, 900);
        assert.ok((svg.match(/data-bundled="1"/g) || []).length >= 5); assert.doesNotMatch(svg, /NaN|Infinity/);
        assert.equal((R.svg(await F.resolve(sample('flowmap')), 900).match(/data-bundled/g) || []).length, 0, 'sans faisceaux par défaut');
        assert.ok(F.options.some(o => o.k === 'bundle'));
    });
};

/* ── 2. Navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lay-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db(); echo "ok";'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const seedr = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seedr.status !== 0 || !/^ok famille/m.test(seedr.stdout)) throw new Error(seedr.stderr || seedr.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramCouches && window.LCNDA_EXT?.diagramPerso && window.LCNDA_EXT?.diagramsInternals && window.LCNDA_EXT?.animRender && window.LCNDA_EXT?.diagramRender?.KINDS?.flowsmap && window.LCNDA_EXT?.diagramRender?.KINDS?.dotmap, null, {timeout: 40000}); await p.waitForTimeout(400); };
    const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg, .h-dg-gallery').forEach(d => { if (d.open) d.close(); d.remove(); }));
    const openSpec = async (p, spec, name = 'Couches') => { await closeEditor(p); await p.evaluate(([s, n2]) => { window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: n2}); }, [spec, name]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
    const until = (p, fn, arg, what, timeout = 25000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const order = p => p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg [data-layer]')].map(g => g.getAttribute('data-layer-name')));
    const drawn = (p, k) => until(p, kk => document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg [data-layer]').length === kk && !document.querySelector('.h-dg-dlg [data-dg-preview] [data-lay-wait], .h-dg-dlg [data-dg-preview] [data-geo-wait]'), k, `${k} couches dessinées`);
    const layerSpec = (p, names) => p.evaluate(nm => { const R = window.LCNDA_EXT.diagramRender, S = k => ({kind: k, ...JSON.parse(JSON.stringify(R.KINDS[k].sample()))}); return {kind: 'layers', o: {title: 'Ma carte en couches'}, layers: nm.map(([id, name, k]) => ({id, name, opacity: 100, visible: true, spec: S(k)}))}; }, names);
    const apiPost = (p, action, body) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}), [action, body]);
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p); await ready(p);
        await t('navigateur : dans la galerie (Cartes), avec la projection et le fond communs (⚙️ Personnaliser) ; les « Graphique » tout prêts', async () => {
            const info = await p.evaluate(() => { const I = window.LCNDA_EXT.diagramsInternals, T = I.TEMPLATES(); return {tpl: T.filter(x => x.kind === 'layers').map(x => x.group), panels: (window.LCNDA_EXT.diagramGraphique.PANELS.layers || []).map(x => x[0]), proj: window.LCNDA_EXT.diagramProjections?.isGeo({kind: 'layers'}), fond: window.LCNDA_EXT.diagramFondCarte?.isMap({kind: 'layers'})}; });
            assert.deepEqual(info.tpl, ['Cartes']); assert.ok(info.panels.length >= 2 && info.panels.includes('Zones colorées + ronds') && info.panels.includes('Chaleur + points'), info.panels.join(' | '));
            assert.equal(info.proj, true); assert.equal(info.fond, true);
            // « Partir des données » → Graphique : un assemblage, puis le bouton
            await openSpec(p, await layerSpec(p, [['a', 'Zones', 'choropleth']]));
            await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-dgg]');
            const v = await p.$eval('.h-dg-dlg [data-dgg]', s => [...s.options].find(o => /Chaleur/.test(o.textContent)).value); await p.selectOption('.h-dg-dlg [data-dgg]', v);
            await until(p, () => document.querySelector('[data-lay-preset]')?.value === 'chaleur_points', null, 'assemblage réglé');
            assert.match(await p.$eval('[data-dgg-hint]', e => e.textContent), /Prendre cet assemblage/);
            await p.click('.h-dg-dlg [data-lay-go]'); await drawn(p, 2);
            assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg [data-layer]')].map(g => g.getAttribute('data-layer-kind'))), ['contourmap', 'dotmap']);
            assert.equal(await p.$$eval('.h-dg-dlg [data-lay-list] li', l => l.length), 2, 'l’onglet Données montre les 2 couches');
        });
        await t('navigateur : 4 couches de sortes différentes calées (Paris au même pixel), renommer, cacher, opacité, mélange', async () => {
            await openSpec(p, await layerSpec(p, [['z', 'Zones', 'choropleth'], ['r', 'Ronds', 'bubblemap'], ['f', 'Flux', 'flowmap'], ['d', 'Points', 'dotmap']]));
            await drawn(p, 4);
            const al = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, L = window.LCNDA_EXT.diagramCouches, I = window.LCNDA_EXT.diagramsInternals;
                const s = await R.KINDS.layers.resolve(JSON.parse(JSON.stringify((await I.resolveLive({kind: 'layers', o: {}, layers: ['choropleth', 'bubblemap', 'flowmap', 'dotmap', 'heatdecades'].map((k, i) => ({id: 'l' + i, spec: {kind: k, ...R.KINDS[k].sample()}}))})))));
                const FR = L.frameOf(s, 868, 12), ref = FR.pr.p(2.3522, 48.8566);
                return L.layersOf(s).map(x => { const out = R.KINDS[x.spec.kind].render({...x.spec, o: {...x.spec.o, __frame: {...FR.F, bare: true}}}, 868, 12), q = out.geo?.pr?.p(2.3522, 48.8566); return [x.spec.kind, q ? Math.hypot(q[0] - ref[0], q[1] - ref[1]) : -1, out.geo?.h === FR.pr.h]; }); });
            al.forEach(([k, d, sameH]) => { assert.ok(d >= 0 && d < .01, `${k} : ${d} px`); assert.ok(sameH, k + ' : même hauteur'); });
            assert.deepEqual(await order(p), ['Zones', 'Ronds', 'Flux', 'Points']);
            // renommer (la couche du haut de la liste = Points)
            const name = '.h-dg-dlg [data-lay-id="d"] [data-lay-name]'; await p.fill(name, 'Les points <i>'); await p.press(name, 'Tab');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-layer="d"]')?.getAttribute('data-layer-name') === 'Les points <i>', null, 'renommée');
            assert.match(await p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.outerHTML), /Les points &lt;i&gt;/);
            // cacher
            await p.click('.h-dg-dlg [data-lay-id="r"] [data-lay-eye]'); await drawn(p, 3); assert.deepEqual(await order(p), ['Zones', 'Flux', 'Les points <i>']);
            assert.equal(await p.$eval('.h-dg-dlg [data-lay-id="r"] [data-lay-eye]', b => b.getAttribute('aria-pressed')), 'false');
            await p.click('.h-dg-dlg [data-lay-id="r"] [data-lay-eye]'); await drawn(p, 4);
            // opacité, mélange
            await p.$eval('.h-dg-dlg [data-lay-id="f"] [data-lay-op]', e => { e.value = '40'; e.dispatchEvent(new Event('input', {bubbles: true})); });
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-layer="f"]')?.getAttribute('opacity') === '0.4', null, 'opacité 40 %');
            await p.selectOption('.h-dg-dlg [data-lay-id="f"] [data-lay-blend]', 'multiply');
            await until(p, () => /multiply/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-layer="f"]')?.getAttribute('style') || ''), null, 'mélange');
            assert.equal(await p.$$eval('.h-dg-dlg [data-dg-preview] svg [data-layer-legend]', l => l.length), 4, 'une légende par couche');
        });
        await t('navigateur : ranger (↑ ↓, flèches du clavier, glisser-déposer), dupliquer, supprimer puis ↶ Annuler', async () => {
            await p.click('.h-dg-dlg [data-lay-id="z"] [data-lay-up]'); await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-layer]')?.getAttribute('data-layer') === 'r', null, 'Zones montée');
            assert.deepEqual(await order(p), ['Ronds', 'Zones', 'Flux', 'Les points <i>']);
            await p.focus('.h-dg-dlg [data-lay-id="z"] [data-lay-grip]'); await p.keyboard.press('ArrowDown');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-layer]')?.getAttribute('data-layer') === 'z', null, 'Zones redescendue au clavier');
            assert.equal(await p.evaluate(() => document.activeElement?.matches('[data-lay-grip]') && document.activeElement.closest('[data-lay-id]').dataset.layId), 'z', 'la poignée garde la main');
            await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp');
            await until(p, () => [...document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg [data-layer]')].map(g => g.getAttribute('data-layer')).join() === 'r,f,z,d', null, 'deux fois vers le haut');
            // glisser « Zones » sur « Points » (en haut de la liste) : Zones passe tout en haut
            await p.$eval('.h-dg-dlg [data-lay-id="d"]', e => e.scrollIntoView({block: 'start'})); // la première ligne en haut, comme à la main
            await p.dragAndDrop('.h-dg-dlg [data-lay-id="z"] [data-lay-grip]', '.h-dg-dlg [data-lay-id="d"] [data-lay-name]');
            await until(p, () => [...document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg [data-layer]')].map(g => g.getAttribute('data-layer')).join() === 'r,f,d,z', null, 'glissée par-dessus');
            assert.equal(await p.$eval('.h-dg-dlg [data-lay-list] li', li => li.dataset.layId), 'z', 'en tête de la liste');
            // dupliquer, supprimer, annuler
            await p.click('.h-dg-dlg [data-lay-id="f"] [data-lay-dup]'); await drawn(p, 5);
            assert.ok((await order(p)).includes('Flux (copie)'));
            await p.click('.h-dg-dlg [data-lay-id="r"] [data-lay-del]'); await drawn(p, 4); assert.ok(!(await order(p)).includes('Ronds'));
            await p.locator('.toast:has-text("Couche « Ronds » supprimée") button:has-text("Annuler")').last().click();
            await drawn(p, 5); assert.equal((await order(p))[0], 'Ronds', 'remise à sa place');
        });
        await t('navigateur : ajouter depuis la galerie, une carte refusée, une de mes cartes ; « Modifier cette couche » puis retour', async () => {
            await openSpec(p, await layerSpec(p, [['z', 'Zones', 'choropleth']])); await drawn(p, 1);
            await p.click('.h-dg-dlg [data-lay-add="gallery"]'); await p.waitForSelector('dialog.h-dg-gallery [data-tpl]');
            await p.locator('dialog.h-dg-gallery .h-dg-tile', {hasText: 'Carte en grille'}).first().click();
            await until(p, () => [...document.querySelectorAll('.toast')].some(x => /ne peut pas être une couche/.test(x.textContent)), null, 'message de refus');
            assert.equal(await p.$$eval('.h-dg-dlg [data-lay-list] li', l => l.length), 1);
            assert.deepEqual(await p.evaluate(() => { const L = window.LCNDA_EXT.diagramCouches; return [!!L.refusal({kind: 'anamorph', o: {}}), L.refusal({kind: 'anamorph', o: {morph: 0}}), !!L.refusal({kind: 'travelmap', o: {}}), !!L.refusal({kind: 'map3d'}), L.refusal({kind: 'dotmap'}), L.refusal({kind: 'flowsmap'})]; }), [true, '', true, true, '', ''], 'anamorphose : seulement à 0 %');
            await p.click('.h-dg-dlg [data-lay-add="gallery"]'); await p.waitForSelector('dialog.h-dg-gallery [data-tpl]');
            await p.locator('dialog.h-dg-gallery .h-dg-tile', {hasText: 'Carte des migrations'}).first().click(); await drawn(p, 2);
            // une de mes cartes (une copie)
            await apiPost(p, 'save_diagram', {id: 0, name: 'Mes ronds enregistrés', kind: 'bubblemap', spec: (({kind, ...rest}) => rest)(await p.evaluate(() => ({kind: 'bubblemap', ...window.LCNDA_EXT.diagramRender.KINDS.bubblemap.sample()}))), links: []});
            await p.evaluate(() => window.LCNDA_EXT.diagramsInternals.list(true));
            await p.click('.h-dg-dlg [data-lay-add="saved"]'); await p.waitForSelector('.h-dg-dlg [data-lay-saved]');
            const opt = await p.$eval('.h-dg-dlg [data-lay-saved]', s => [...s.options].find(o => /Mes ronds enregistrés/.test(o.textContent))?.value); assert.ok(opt, 'ma carte proposée');
            await p.selectOption('.h-dg-dlg [data-lay-saved]', opt); await p.click('.h-dg-dlg [data-lay-take]'); await drawn(p, 3);
            assert.equal((await order(p))[2], 'Mes ronds enregistrés');
            // modifier la couche du bas (carte colorée) dans l'éditeur habituel, puis revenir
            await p.click('.h-dg-dlg [data-lay-id="z"] [data-lay-edit]');
            await until(p, () => document.querySelectorAll('.h-dg-dlg').length === 2, null, 'le second éditeur');
            const inner = '.h-dg-dlg >> nth=1';
            assert.match(await p.locator(inner).locator('[data-dg-save]').textContent(), /Garder et revenir/);
            await p.locator(inner).locator('[data-dg-tab="opts"]').click(); await p.locator(inner).locator('select[data-opt="colorMode"]').selectOption('diverge');
            await p.locator(inner).locator('[data-dg-name]').fill('Zones divergentes');
            await p.locator(inner).locator('[data-dg-save]').click();
            await until(p, () => document.querySelectorAll('.h-dg-dlg').length === 1, null, 'retour');
            await until(p, () => !!document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-layer="z"] [data-div-centre]') || !!document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-div-centre]'), null, 'couleurs divergentes dans la couche');
            assert.equal(await p.$eval('.h-dg-dlg [data-lay-id="z"] [data-lay-name]', e => e.value), 'Zones divergentes');
            // enregistré avec ses couches
            await p.fill('.h-dg-dlg [data-dg-name]', 'Couches enregistrées'); await p.click('.h-dg-dlg [data-dg-save]'); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg'));
            const d = await p.evaluate(async () => (await window.LCNDA_EXT.diagramsInternals.list(true)).find(x => x.name === 'Couches enregistrées'));
            assert.ok(d && d.kind === 'layers'); assert.equal(d.spec.layers.length, 3); assert.equal(d.spec.layers[0].spec.o.colorMode, 'diverge');
        });
        await t('navigateur : mode consultation (lecture seule) ; export SVG valide et PNG, noté dans « Qui a vu quoi » ; scène du Studio', async () => {
            const id = await p.evaluate(async () => (await window.LCNDA_EXT.diagramsInternals.list(true)).find(x => x.name === 'Couches enregistrées').id);
            await p.evaluate(i => window.LCNDA_EXT.diagramsInternals.openEditor(i), id); await p.waitForSelector('.h-dg-dlg [data-lay-list]');
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.click('.h-dg-dlg [data-dg-tab="data"]');
            assert.equal(await p.$('.h-dg-dlg [data-lay-add]'), null); assert.equal(await p.$('.h-dg-dlg [data-lay-del]'), null); assert.equal(await p.$('.h-dg-dlg [data-lay-edit]'), null);
            assert.ok(await p.$$eval('.h-dg-dlg [data-lay-op], .h-dg-dlg [data-lay-eye], .h-dg-dlg [data-lay-blend]', l => l.length && l.every(e => e.disabled)));
            assert.equal(await p.$eval('.h-dg-dlg [data-lay-name]', e => e.readOnly), true);
            await p.evaluate(() => document.body.classList.remove('is-kiosk')); await closeEditor(p);
            const notes = []; p.on('request', rq => { if (rq.method() === 'POST' && /access_note/.test(rq.url())) notes.push(rq.postData()); });
            const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(async i => { const I = window.LCNDA_EXT.diagramsInternals; await I.exportAs('svg', 'Couches', I.specOf(I.byId(i))); }, id)]);
            const txt = fs.readFileSync(await dl.path(), 'utf8'); assert.match(txt, /^<svg/); assert.doesNotMatch(txt, /NaN|Infinity|data-lay-wait|data-geo-wait/);
            assert.equal(await p.evaluate(s => { const d = new DOMParser().parseFromString(s, 'image/svg+xml'); return d.querySelector('parsererror') ? 'erreur' : d.documentElement.nodeName; }, txt), 'svg', 'SVG bien formé');
            assert.equal((txt.match(/<g data-layer="/g) || []).length, 3);
            const [png] = await Promise.all([p.waitForEvent('download'), p.evaluate(async i => { const I = window.LCNDA_EXT.diagramsInternals; await I.exportAs('png', 'Couches', I.specOf(I.byId(i)), {quality: 96}); }, id)]);
            const buf = fs.readFileSync(await png.path()); assert.equal(buf.slice(1, 4).toString(), 'PNG'); assert.ok(buf.length > 20000, 'PNG ' + buf.length);
            await until(p, () => true, null, '');
            await p.waitForTimeout(300); assert.ok(notes.some(b => /"kind":"layers"/.test(b || '')), 'export noté');
            const ok = await apiPost(p, 'access_note', {what: 'map_export', kind: 'layers', format: 'svg'}); assert.equal(ok.ok, true);
            // 🎞 Studio : la carte en couches comme scène, image 0
            const st = await p.evaluate(async i => { const I = window.LCNDA_EXT.diagramsInternals, sc = {id: 'dlay', type: 'diagram', dur: 2, spec: I.specOf(I.byId(i)), cam: {mode: 'fit', keys: []}, params: {fade: [{t: 0, v: 0}, {t: 1, v: 1}]}, captions: [], pics: []};
                const a = await window.LCNDA_EXT.animRender.diagramSvgAt(sc, 320, 180, 0, 0), b = await window.LCNDA_EXT.animRender.diagramSvgAt(sc, 320, 180, 1, 2);
                const c = document.createElement('canvas'); c.width = 320; c.height = 180; await window.LCNDA_EXT.animRender.drawFrame(c.getContext('2d'), {format: '16:9', fps: 5, bg: '#111111', scenes: [sc]}, 0, 320, 180);
                const px = c.getContext('2d').getImageData(0, 0, 320, 180).data; let lit = 0; for (let k = 0; k < px.length; k += 4) if (px[k] + px[k + 1] + px[k + 2] > 120) lit++;
                return {a: a?.svg || '', b: b?.svg || '', lit}; }, id);
            assert.match(st.a, /data-layer="/); assert.doesNotMatch(st.a, /data-lay-wait|data-geo-wait/);
            assert.ok((st.a.match(/opacity="0"/g) || []).length >= 3 && !/<g data-layer="[^"]+"[^>]* opacity="0" clip/.test(st.b), 'les couches apparaissent l’une après l’autre');
            assert.ok(st.lit > 2000, 'image 0 dessinée : ' + st.lit);
        });
        await t('navigateur : ⚙️ Personnaliser → ▦ Motifs (carte colorée : zones et légende), pas pour une carte des migrations ; faisceaux des flux regroupés', async () => {
            await openSpec(p, await p.evaluate(() => ({kind: 'choropleth', ...window.LCNDA_EXT.diagramRender.KINDS.choropleth.sample()})), 'Motifs');
            await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]');
            await p.evaluate(() => document.querySelectorAll('[data-dgp-xsec="motifs"]').forEach(d => { d.open = true; }));
            await p.check('[data-dgp-xsec="motifs"] [data-pat-on]');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg pattern[data-pat-for]') && document.querySelector('.h-dg-dlg [data-dg-preview] svg rect[data-pat="1"]'), null, 'motifs dans les zones et la légende');
            await p.locator('.toast:has-text("Motifs à la place des couleurs") button:has-text("Annuler")').last().click();
            await until(p, () => !document.querySelector('.h-dg-dlg [data-dg-preview] svg pattern[data-pat-for]'), null, 'couleurs remises');
            await openSpec(p, await p.evaluate(() => ({kind: 'flowmap', ...window.LCNDA_EXT.diagramRender.KINDS.flowmap.sample()})), 'Flux');
            await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]');
            assert.equal(await p.$('[data-dgp-xsec="motifs"]'), null, 'pas de motifs pour des flèches');
            const fl = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, K = R.KINDS.flowsmap, s0 = {kind: 'flowsmap', ...K.sample()}; const s = await K.resolve(JSON.parse(JSON.stringify(s0))), s2 = await K.resolve(JSON.parse(JSON.stringify({...s0, o: {...s0.o, bundle: 90}})));
                const ends = svg => [...svg.matchAll(/data-p4-flow="([^"]+)"[^>]*? d="M([\d.]+)[ ,]([\d.]+)/g)].map(m => m[1] + '@' + Math.round(m[2]) + ',' + Math.round(m[3])).sort(); const a = R.svg(s, 900), b = R.svg(s2, 900);
                return {plain: (a.match(/data-bundled/g) || []).length, bund: (b.match(/data-bundled="1"/g) || []).length, same: JSON.stringify(ends(a)) === JSON.stringify(ends(b)), nan: /NaN/.test(b), opt: K.options.some(o => o.k === 'bundle')}; });
            assert.equal(fl.plain, 0); assert.ok(fl.bund >= 3, String(fl.bund)); assert.ok(fl.same, 'les traits partent du même point'); assert.equal(fl.nan, false); assert.ok(fl.opt);
        });
        await ctx.close();
        const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'}), q = await c2.newPage(); watch(q); await ready(q);
        await t('navigateur : 390 px sombre, le panneau « Couches » tient dans la largeur et se lit', async () => {
            await q.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await openSpec(q, await layerSpec(q, [['z', 'Zones', 'choropleth'], ['f', 'Flux', 'flowmap']])); await drawn(q, 2);
            await q.$eval('.h-dg-dlg [data-lay]', e => e.scrollIntoView());
            assert.ok(await q.$eval('.h-dg-dlg [data-lay]', e => e.scrollWidth - e.clientWidth) <= 1, 'le panneau ne déborde pas');
            for (const sel of ['[data-lay-id="z"] [data-lay-name]', '[data-lay-id="z"] [data-lay-op]', '[data-lay-id="z"] [data-lay-edit]', '[data-lay-add="gallery"]']) { const b = await (await q.$('.h-dg-dlg ' + sel)).boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= 391, sel + ' se voit'); }
            assert.ok(await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1, 'pas de défilement de côté');
            const [fg, bg] = await q.$eval('.h-dg-dlg [data-lay-id="z"] .h-lay-kind', e => { const c = getComputedStyle(e).color; let n2 = e, b = 'rgba(0, 0, 0, 0)'; while (n2 && /rgba\(0, 0, 0, 0\)|transparent/.test(b)) { b = getComputedStyle(n2).backgroundColor; n2 = n2.parentElement; } return [c, b]; });
            const lum = c => { const m = c.match(/\d+(\.\d+)?/g).map(Number), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
            const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); assert.ok(ratio >= 4.5, `contraste ${ratio.toFixed(2)} (${fg} sur ${bg})`);
        });
        await c2.close();
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🗂 Carte en couches : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
