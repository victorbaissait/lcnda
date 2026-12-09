'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Cartes complexes (assets/js/heritage-diagram-cartes-plus10.js, lib/cartes_plus10.php) :   node tests/test-cartes-complexes.js
 *  1. Bac à sable (vm) : chaque sorte dessinée sur son exemple (avec l'habillage) et vide (ce qu'il faut ajouter) ; réponses connues :
 *     le barycentre, la zone des 80 % qui tient 80 % des points, le z de Getis-Ord sur un groupe planté, le bassin visuel sur un
 *     relief inventé, la carte « Où chercher » qui met la commune plantée en premier ; le temps de trajet (le train raccourcit) ;
 *     le crédit du fond hors de la loupe ; textes traduits, rien en ligne, jamais « #id ».
 *  2. Serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE) : cartes_plus10 seek / lineage sans vivant ni
 *     fiche confidentielle.
 *  3. Navigateur (Playwright ; sinon sauté) à 1440 px et 390 px en sombre : les 9 vignettes dans Cartes, chaque éditeur, « Où chercher »
 *     depuis l'app avec les registres, export SVG qui s'ouvre comme une image, GIF de l'animation, relief grisé, réglages gardés,
 *     la case de l'année de « Loin de… » pas coupée à 390 px, pas de défilement de côté, console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b}`);
const has = (svg, re, msg) => assert.ok(re.test(svg), (msg || '') + ' — attendu ' + re);
const SECRET = /Claire MAZAUD|Anne VIALLE|Valombre-Secret|Le Mas Caché/;
const KINDS = ['seekmap', 'gravitymap', 'basinmap', 'timecarto', 'sidesdiff', 'outliermap', 'viewshed', 'dnaorigin', 'spreadanim'];

/* ═════ 1. Bac à sable ═════ */
const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, Intl, Math, JSON, DataView, Uint8Array,
    fetch: async url => { try { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; } catch (_) { return {ok: false}; } }};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js', 'heritage-diagram-cartes-plus10.js'])
    vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, K = R.KINDS, CX = ext.diagramCartesComplexes, CO = CX.core;
const draw = async (kind, spec, W = 900) => R.svg(await K[kind].resolve({kind, ...spec}), W);
const attr = (svg, a) => (svg.match(new RegExp(`${a}="([^"]*)"`)) || [])[1];
let a0 = 17; const rnd = () => (a0 = (a0 * 9301 + 49297) % 233280) / 233280;
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / Math.sqrt(.5); };

const sandbox = async () => {
    for (const k of KINDS) {
        await t(`${k} : l’exemple dessiné avec l’habillage (loupe, classement, phrase), sans « #id »`, async () => {
            const svg = await draw(k, K[k].sample());
            has(svg, new RegExp(`data-cx-kind="${k}"`)); has(svg, /data-geo-map=/); assert.doesNotMatch(svg, /data-geo-wait/); assert.doesNotMatch(svg, /data-cx-empty/);
            has(svg, /class="hb-phrase"/, k); has(svg, /class="hb-top"/, k); has(svg, /class="hb-loupe"/, k);
            assert.doesNotMatch(svg, /\(#\d+\)|#id\b/); assert.doesNotMatch(svg, /NaN/, 'pas de NaN dans le dessin');
            const pos = await draw(k, {...K[k].sample(), o: {...K[k].sample().o, hbPoster: true}}, 390); has(pos, /class="hb-poster"/, 'affiche à 390 px');
        });
        await t(`${k} : vide — dit quelles données ajouter`, async () => { const svg = await draw(k, {o: {}}, 390); has(svg, /data-cx-empty="1"/); has(svg, /« Depuis l’app »|Relie des correspondances|Choisis/); });
    }
    await t('🎯 barycentre : la moyenne des points (pondérée), l’ellipse allongée dans le bon sens', () => {
        const P = [{lon: 1, lat: 45}, {lon: 2, lat: 45}, {lon: 3, lat: 45}, {lon: 2, lat: 46, w: 3}];
        const b = CO.bary(P); near(b.lon, (1 + 2 + 3 + 6) / 6, 1e-9, 'lon'); near(b.lat, (45 * 3 + 46 * 3) / 6, 1e-9, 'lat');
        const line = CO.bary([{lon: 1, lat: 45}, {lon: 3, lat: 45}]); assert.ok(line.a > 70 && line.b < 1e-6, 'est-ouest : grand axe ' + line.a); near(Math.abs(Math.cos(line.ang)), 1, 1e-6, 'axe horizontal');
        const svg = R.svg({kind: 'gravitymap', o: {period: '100'}, rows: [{name: 'A', lat: 45, lon: 1, year: '1710'}, {name: 'B', lat: 45, lon: 3, year: '1720'}, {name: 'C', lat: 45.2, lon: 2, year: '1730'}, {name: 'D', lat: 46, lon: 2, year: '1810'}, {name: 'E', lat: 46, lon: 2.2, year: '1820'}, {name: 'F', lat: 46.2, lon: 2.1, year: '1830'}]}, 900);
        const pts = [...svg.matchAll(/data-cx-bary="([\d.-]+),([\d.-]+)"/g)].map(m => [Number(m[1]), Number(m[2])]); assert.equal(pts.length, 2);
        near(pts[0][0], 2, .002, '18e lon'); near(pts[0][1], 45.0667, .002, '18e lat'); near(pts[1][0], 2.1, .002, '19e lon'); near(pts[1][1], 46.0667, .002, '19e lat');
        has(svg, /class="cx-ell"/); has(svg, /marker-end="url\(#/); has(svg, /18e siècle/);
    });
    await t('🫧 la zone des 80 % tient 80 % des points (± 4 %), et elle est plus petite que l’enveloppe', () => {
        const P = []; for (let i = 0; i < 240; i++) P.push({lon: 1.8 + gauss() * .05, lat: 45.3 + gauss() * .04}); for (let i = 0; i < 60; i++) P.push({lon: 2.3 + gauss() * .03, lat: 45.5 + gauss() * .03});
        const h = CO.silverman(P), H = CO.hdr(P, .8, h), share = P.filter(p => CO.densAt(P, p.lon, p.lat, h) >= H.t).length / P.length; near(share, .8, .04, 'part des points dedans');
        const cx = 400 * Math.cos(45.4 * Math.PI / 180), pr = {inv: (x, y) => [1.5 + x / cx, 45.8 - y / 400], p: (lon, lat) => [(lon - 1.5) * cx, (45.8 - lat) * 400]}, G = CO.cells(pr, 400, 400, 200), D = CO.kde(G, P, h);
        const inside = P.filter(p => { const [x, y] = pr.p(p.lon, p.lat), k = Math.floor(y / G.g) * G.cols + Math.floor(x / G.g); return D[k] >= H.t; }).length / P.length; near(inside, .8, .05, 'sur la grille');
        const cells = [...D].filter(v => v >= H.t).length, hull = ext.diagramCartesPlus2.H.hull(P.map(p => pr.p(p.lon, p.lat))); let ar = 0; for (let i = 0; i < hull.length; i++) { const p = hull[i], q = hull[(i + 1) % hull.length]; ar += p[0] * q[1] - q[0] * p[1]; }
        assert.ok(cells * G.g * G.g < Math.abs(ar) / 2, 'plus petite que l’enveloppe convexe'); assert.ok(CO.iso(G, D, H.t).length > 50, 'un contour');
    });
    await t('⚑ Getis-Ord Gi* : le groupe planté ressort (z ≥ 1,96), les zones loin non ; le minimum d’événements', () => {
        const Z = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const hot = i >= 4 && j >= 4; Z.push({lon: 1 + i * .13, lat: 45 + j * .09, n: 20, mean: hot ? 31 : 25 + ((i * 7 + j) % 3 - 1) * .3}); }
        const z = CO.getisOrd(Z, 15, 10), idx = (i, j) => i * 7 + j;
        assert.ok(z[idx(5, 5)] >= 1.96, 'au centre du groupe : ' + z[idx(5, 5)]); assert.ok(Math.abs(z[idx(0, 0)]) < 1.96 && Math.abs(z[idx(1, 2)]) < 1.96, 'loin : ' + z[idx(0, 0)]);
        Z[0].n = 3; assert.ok(Number.isNaN(CO.getisOrd(Z, 15, 10)[0]), 'pas assez de données');
        const lz = CO.localZ([{n: 20, mean: 31, sum: 620, sum2: 620 * 31 + 20}, ...Array.from({length: 10}, () => ({n: 20, mean: 25, sum: 500, sum2: 500 * 25 + 20}))], 10); assert.ok(lz[0] > 3 && lz[1] < 0);
        const svg = R.svg({kind: 'outliermap', measure: 'marriage', o: {minN: 30}, rows: K.outliermap.sample().rows}, 900); has(svg, /data-cx-few="12"/); has(svg, /Pas assez de données : il faut au moins 30 événements par zone/);
        const s2 = R.svg({kind: 'outliermap', ...K.outliermap.sample()}, 900); assert.ok(Number(attr(s2, 'data-cx-hi')) >= 1); has(s2, /Plus haut que dans le reste de la famille/); assert.doesNotMatch(s2, /anormal|bizarre/i, 'mots neutres');
    });
    await t('🔭 bassin visuel sur un relief inventé : le mur cache ce qui est derrière, la courbure, une tour derrière le mur se voit', async () => {
        const rows = 21, cols = 41, z = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) z.push(c === 20 ? 300 : 100);
        const Rg = {rows, cols, z, s: 45, n: 45.1, w: 2, e: 2.2}, V = CO.viewshed(Rg, 2 + 5 * .005, 45.05, 1.7), at = (r, c) => V.vis[r * cols + c];
        assert.equal(at(10, 10), 1, 'devant le mur'); assert.equal(at(10, 20), 1, 'le mur'); assert.equal(at(10, 30), 0, 'derrière le mur'); assert.equal(at(10, 39), 0, 'loin derrière');
        assert.equal(CO.sees(Rg, 2.025, 45.05, 2.15, 45.05, 0), false, 'un moulin derrière'); assert.equal(CO.sees(Rg, 2.025, 45.05, 2.15, 45.05, 900), true, 'une tour très haute');
        const flat = {rows, cols, z: Array(rows * cols).fill(100), s: 45, n: 45.1, w: 2, e: 2.2}, FV = CO.viewshed(flat, 2.1, 45.05).vis; // à plat, yeux à 1,7 m : l’horizon est à ~4,7 km (courbure)
        for (let c = 0; c < cols; c++) { const km = Math.abs(c - 20) * .005 * 111.32 * Math.cos(45.05 * Math.PI / 180); if (km < 4) assert.equal(FV[10 * cols + c], 1, 'à plat, ' + km.toFixed(1) + ' km : vu'); if (km > 6) assert.equal(FV[10 * cols + c], 0, 'à plat, ' + km.toFixed(1) + ' km : sous l’horizon'); }
        const svg = await draw('viewshed', K.viewshed.sample()); assert.ok(Number(attr(svg, 'data-cx-vis')) > 0 && Number(attr(svg, 'data-cx-vis')) < 100); has(svg, /data-cx-seen="1"/); has(await draw('viewshed', {...K.viewshed.sample(), o: {...K.viewshed.sample().o, hbPoster: true, hbSources: true}}), /Relief inventé/);
        const h = K.viewshed.options.find(x => x.k === 'reliefUi').html({o: {}}); assert.match(h, /data-cx-relief="0"/); assert.match(h, /aria-disabled="true"/);
        const no = await draw('viewshed', {o: {lat: 45.27, lon: 1.77}}); has(no, /Le relief n’est pas installé/); has(no, /Rien n’est cherché sur Internet/);
    });
    await t('🔎 « Où chercher » : la commune plantée en premier (loi de la base et loi par défaut), en %, honnête', async () => {
        await ext.diagramCartes.load('fr-communes'); const com = ext.diagramCartes.loaded('fr-communes').zones.find(z => z.name === 'Naves' && z.parent === '19'); assert.ok(com, 'Naves (19)');
        const [lon, lat] = com.label, known = [['marr', 1878], ['child', 1880], ['child', 1883], ['resi', 1885]].map(([kind, y]) => ({kind, name: 'Naves', lat: String(lat), lon: String(lon), year: String(y)}));
        let b = 3; const r2 = () => (b = (b * 9301 + 49297) % 233280) / 233280, dist = Array.from({length: 80}, () => Math.round(-Math.log(1 - r2() * .97) * 8 * 10) / 10);
        for (const d of [dist, dist.slice(0, 10)]) {
            const svg = await draw('seekmap', {o: {}, known, dist: {b2m: d, spouse: d}, person: {name: 'Marie LACOMBE'}});
            assert.equal(attr(svg, 'data-cx-first'), com.id, 'la commune plantée'); assert.equal(attr(svg, 'data-cx-law'), d.length >= 30 ? 'base' : 'defaut');
            has(svg, /Estimation : \d/); has(svg, /Ce n’est qu’une piste à vérifier/); has(await draw('seekmap', {o: {hbPoster: true}, known, dist: {b2m: d, spouse: d}, person: {name: 'Marie LACOMBE'}}), /pas une preuve/); has(svg, /Les 5 communes les plus probables/i); assert.ok(Number(attr(svg, 'data-cx-cand')) > 20, 'des communes autour');
        }
        const L = CO.distLaw([]), E = CO.distLaw(dist); assert.equal(L.empirical, false); near(L.f(0), 1 / CO.DEF_MEAN, 1e-5, 'noyau par défaut'); assert.equal(E.empirical, true); assert.ok(E.f(2) > E.f(60));
        const p = CO.softmax([0, Math.log(3)]); near(p[1], .75, 1e-9, 'les %');
    });
    await t('⏱ temps de trajet : les vitesses par époque, le train raccourcit quand la gare est ouverte, sinon les routes seulement', async () => {
        assert.ok(CO.speedOf('coach', 1740) < CO.speedOf('coach', 1840)); assert.equal(CO.speedOf('', 1800), 4.5);
        const c = {lon: 1.768, lat: 45.27}, q = {lon: 2.35, lat: 48.85}, st = [{lon: 1.77, lat: 45.26, from: 1860, to: null}, {lon: 2.36, lat: 48.84, from: 1850, to: null}];
        const t1 = CO.travel(c, q, 1840, '', st), t2 = CO.travel(c, q, 1900, '', st); assert.equal(t1.how, 'road'); assert.equal(t2.how, 'train'); assert.ok(t2.h < t1.h / 5);
        const s = K.timecarto.sample(), a = await draw('timecarto', s); has(a, /data-cx-train="ok"/); assert.ok(Number(attr(a, 'data-cx-moved')) > 0, 'des lieux rapprochés'); has(a, /data-cx-year="1830"/); has(a, /data-cx-year="1900"/); has(a, /data-cx-how="train"/);
        const n = await draw('timecarto', {...s, stations: []}); has(n, /data-cx-train="none"/); has(n, /ne sont pas installées/);
        has(await draw('timecarto', s, 390), /data-cx-year="1830"/, 'à 390 px : l’un sous l’autre');
    });
    await t('⚖️ 🧬 🌱 : la différence père / mère, l’ADN pondéré par les cM, l’animation décennie par décennie', async () => {
        const sd = await draw('sidesdiff', K.sidesdiff.sample()); has(sd, /côté père/); has(sd, /class="cx-scale"/);
        const dn = await draw('dnaorigin', K.dnaorigin.sample()); has(dn, /autour de Meymac/, 'le plus de cM : Meymac'); assert.doesNotMatch(dn, /Jean MAZAUD \(#/);
        const s = K.spreadanim.sample(), f1 = await draw('spreadanim', {...s, o: {...s.o, at: 1720}}), f2 = await draw('spreadanim', {...s, o: {...s.o, at: 1940}});
        assert.ok(Number(attr(f1, 'data-c2-total')) < Number(attr(f2, 'data-c2-total')), 'ça se répand'); has(f2, /1940–1949/); assert.ok(attr(f2, 'data-cx-decades').split(',').length > 20);
        assert.equal(CX.animFrames(s, 300).length, attr(f2, 'data-cx-decades').split(',').length, 'une image par décennie');
        const bs = await draw('basinmap', K.basinmap.sample()); assert.ok(Number(attr(bs, 'data-cx-gens')) >= 3); has(bs, /Génération 1/); has(await draw('basinmap', {...K.basinmap.sample(), o: {method: 'hull'}}), /class="cx-basin" data-cx-gen=/);
    });
    await t('🎀 le crédit du fond (« Fond : … ») n’est plus dans la loupe', async () => {
        const svg = await draw('loindist', {...K.loindist.sample(), o: {...K.loindist.sample().o, hbLoupe: true}}); has(svg, /class="hb-loupe"/);
        has(svg, /Fond : [^<]*<\/text><g class="hb-(mark|loupe)"/, 'le crédit juste après la carte grossie, hors du groupe');
        const mine = await draw('gravitymap', K.gravitymap.sample()); has(mine, /Fond : [^<]*<\/text><g class="hb-(mark|loupe)"/);
    });
    await t('rangées dans Cartes ; réglages (couleurs de l’app) ; textes traduits (8 colonnes) ; rien en ligne ; index.php, verrou', () => {
        KINDS.forEach(k => { assert.equal(K[k].group, 'Cartes', k); assert.ok(K[k].options.some(x => x.k === 'hbLoupe') && K[k].options.some(x => x.k === 'hbTop'), k + ' : habillage'); assert.ok(typeof K[k].fromApp?.html === 'function', k + ' : depuis l’app'); assert.ok(K[k].options.filter(x => /^c[A-Z0-9]|Color$/.test(x.k)).every(x => x.type === 'color'), k + ' : couleurs de l’app'); });
        const tsv = src('assets/i18n/src/cartes-complexes.tsv').split('\n').filter(l => l && !l.startsWith('#')); assert.ok(tsv.length > 120); tsv.forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 50)));
        const en = JSON.parse(src('assets/i18n/en.json')); for (const s of KINDS.map(k => K[k].label).concat(['Ouvrir les registres', 'Pas assez de données', 'Plus haut que dans le reste de la famille', 'Le relief n’est pas installé : il vient avec la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois). Rien n’est cherché sur Internet.'])) assert.ok(en[s], 'traduit : ' + s);
        const js = src('assets/js/heritage-diagram-cartes-plus10.js'); assert.doesNotMatch(js, /fetch\(\s*['"`]https?:|XMLHttpRequest|sendBeacon|method:\s*['"]POST/); assert.doesNotMatch(js, /(?<!url\(|href="|id=")#\$\{[^}]*\bid\b/);
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-cartes-plus10\.js\?v=\d+/); assert.ok(idx.indexOf('heritage-diagram-cartes-plus10.js') > idx.indexOf('heritage-diagram-loin-de.js'));
        KINDS.forEach(k => { assert.match(src('lib/verrou.php'), new RegExp(`'${k}'`)); assert.match(src('assets/js/app-verrou.js'), new RegExp(`map_${k}:`)); });
        assert.match(src('assets/js/heritage-diagram-loin-de.js'), /\.ld-year \.ui-num\.is-auto>input\.ui-num-input/, 'la case de l’année élargie');
    });
};

/* ═════ 2 et 3. Serveur, navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,state,country,latitude,longitude,admin4_code) VALUES
 (1,'Tulle','Corrèze','France',45.2694,1.768,'19272'),(2,'Naves','Corrèze','France',45.3118,1.7521,'19146'),(3,'Valombre','Corrèze','France',45.40,1.90,''),(4,'Meymac','Corrèze','France',45.5361,2.1464,'19136'),
 (5,'Le Mas Caché','Corrèze','France',45.10,2.30,''),(6,'Valombre-Secret','Corrèze','France',45.00,1.50,''),(7,'Argentat','Corrèze','France',45.0928,1.9381,'19010')");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Marie','LACOMBE','female','deceased',0,0],[3,'Pierre','DURAND','male','deceased',0,0],[4,'Louise','VALOMBRE','female','deceased',0,0],
  [5,'Paul','MAZAUD','male','deceased',0,0],[6,'Anne','LACOMBE','female','deceased',0,0],[20,'Claire','MAZAUD','female','living',0,0],[21,'Paul','DURAND','male','deceased',0,1],[22,'Anne','VIALLE','female','living',0,0]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,5,6),(3,21,22)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,4),(1,20),(2,1)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','1850',1850,'1850',2],[2,'person',1,null,'DEAT','1920',1920,'1920',1],[4,'family',null,1,'MARR','1878',1878,'1878',2],
  [5,'person',3,null,'BIRT','1880',1880,'1880',2],[6,'person',4,null,'BIRT','1883',1883,'1883',1],[7,'person',2,null,'RESI','1890',1890,'1890',7],
  [8,'person',20,null,'BIRT','1990',1990,'1990',5],[9,'person',21,null,'BIRT','1850',1850,'1850',6],[10,'person',22,null,'BIRT','1852',1852,'1852',5],[11,'family',null,3,'MARR','1875',1875,'1875',6],
  [12,'person',5,null,'BIRT','1820',1820,'1820',4],[13,'person',6,null,'BIRT','1825',1825,'1825',3],[14,'family',null,2,'MARR','1848',1848,'1848',4]];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(process.env.CX_TMP || os.tmpdir(), 'lcnda-cx-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    let proc = null;
    try {
        const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const api = async (a, q) => (await fetch(`${base}api.php?action=${a}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
        await t('serveur : cartes_plus10 seek (lieux connus, distances en km seulement) et lineage, sans vivant ni fiche confidentielle', async () => {
            const r = await api('cartes_plus10', {what: 'seek', root: 2}); assert.equal(r.name, 'Marie LACOMBE'); assert.equal(r.birth, null, 'naissance inconnue');
            const kinds = r.known.map(k => k[0]).sort(); assert.deepEqual(kinds, ['child', 'child', 'marr', 'resi', 'spouse']); assert.doesNotMatch(JSON.stringify(r), SECRET);
            assert.ok(r.dist.spouse.length === 1 && r.dist.b2m.length >= 2 && r.dist.b2m.every(x => typeof x === 'number'), 'seulement des nombres'); assert.deepEqual(Object.keys(r.dist).sort(), ['b2m', 'spouse']); assert.doesNotMatch(JSON.stringify(Object.values(r.dist)), /[A-Za-z"]/);
            const h = await api('cartes_plus10', {what: 'seek', root: 20}); assert.ok(h.error, 'une vivante : refusée');
            const l = await api('cartes_plus10', {what: 'lineage', pop: 'anc', root: 3}); assert.ok(l.rows.length >= 3); assert.ok(l.rows.every(x => x[4] >= 1)); assert.doesNotMatch(JSON.stringify(l), SECRET);
            assert.ok(l.rows.some(x => x[4] === 3), 'les grands-parents : génération 3');
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext({...opts, acceptDownloads: true}), p = await ctx.newPage(), errors = [];
                p.on('pageerror', e => errors.push(e.message));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
                await p.goto(base, {timeout: 60000});
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesComplexes && window.LCNDA_EXT?.openDiagramEditor, null, {timeout: 60000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
                await t(`les 9 vignettes dans Cartes (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType(); });
                    await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                    const tl = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})));
                    for (const lab of ['Où chercher cet ancêtre', 'Centre de gravité de la famille', 'Bassin de vie d’une lignée', 'Carte déformée par le temps de trajet', 'Côté père contre côté mère', 'Zones qui sortent de l’ordinaire', 'Ce que l’on voyait depuis la maison', 'Cousins ADN : où vivait l’ancêtre commun', 'La famille qui se répand']) {
                        const x = tl.find(y => y.text.includes(lab)); assert.ok(x, 'dans la galerie : ' + lab); assert.equal(x.group, 'Cartes'); }
                    await noSide(); await closeAll(p);
                });
                for (const k of KINDS) await t(`${k} : l’éditeur, l’exemple dessiné et habillé, pas de défilement de côté (${label})`, async () => {
                    await closeAll(p); await p.evaluate(k2 => { window.LCNDA_EXT.openDiagramEditor(null, {kind: k2}); }, k);
                    await p.waitForSelector(`dialog.h-dg-dlg[open] [data-dg-preview] svg [data-cx-kind="${k}"]`, {timeout: 40000, state: 'attached'});
                    const h = await p.$eval('[data-dg-preview]', e => e.innerHTML); has(h, /class="hb-phrase"/); assert.doesNotMatch(h, /\(#\d+\)/);
                    if (!['gravitymap', 'outliermap', 'timecarto'].includes(k)) has(h, /<image href="data:image\/png;base64,/, 'la toile');
                    if (k === 'spreadanim') { await p.waitForSelector('.cx-anim-x [data-cx-play]'); await p.$eval('.cx-anim-x [data-cx-dec]', el => { el.value = '3'; el.dispatchEvent(new Event('input', {bubbles: true})); }); await p.waitForFunction(() => /data-cx-at="17[0-9]0"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 20000}); }
                    await noSide();
                });
                await t(`🔎 « Depuis l’app » : une personne sans lieu de naissance → communes rangées, « 📜 Ouvrir les registres » (${label})`, async () => {
                    await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'seekmap'}); });
                    await p.waitForSelector('[data-dg-preview] svg [data-cx-kind="seekmap"]', {state: 'attached', timeout: 40000});
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-pk="cxp"] .pk', {state: 'attached'});
                    await p.evaluate(() => window.LCNDA_PICKER.pickerSet(document.querySelector('[data-cq-pk="cxp"] .pk'), 2)); await p.click('[data-cq-go]');
                    await p.waitForFunction(() => /data-c2-total="5"[^>]*data-cx-law="defaut"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 30000}).catch(async () => { throw new Error('seek : ' + await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent)); });
                    const h = await p.$eval('[data-dg-preview]', e => e.innerHTML); assert.doesNotMatch(h, SECRET); has(h, /Marie LACOMBE/); has(h, /data-cx-law="defaut"/, 'base trop petite : le noyau par défaut');
                    await p.waitForSelector('.cx-seek-x [data-cx-rank="1"]'); await p.waitForSelector('.cx-seek-x a.cx-reg', {timeout: 20000});
                    const href = await p.$eval('.cx-seek-x a.cx-reg', a => a.getAttribute('href')); assert.match(href, /^https?:\/\//); await noSide();
                });
                await t(`export : chaque sorte en SVG valide qui s’ouvre comme une image ; GIF de l’animation (${label})`, async () => {
                    const bad = await p.evaluate(async ks => { const R = window.LCNDA_EXT.diagramRender, out = [];
                        for (const k of ks) { const sp = {kind: k, ...R.KINDS[k].sample()}; sp.o = {...sp.o, hbPoster: true}; const svg = R.svg(await R.KINDS[k].resolve(sp), 1000);
                            if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push(k + ' XML');
                            if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push(k + ' image'); }
                        const g = await window.LCNDA_EXT.diagramCartesComplexes.exportAnim({kind: 'spreadanim', ...R.KINDS.spreadanim.sample()}, 'gif', {width: 240}); const hd = new TextDecoder().decode(new Uint8Array(await g.blob.arrayBuffer()).slice(0, 6)); if (hd !== 'GIF89a' || g.blob.size < 2000) out.push('gif ' + hd);
                        return out; }, KINDS);
                    assert.deepEqual(bad, []);
                });
                await t(`🔭 sans relief installé : grisé avec pourquoi ; 💾 réglages gardés ; la case de l’année de « Loin de… » pas coupée (${label})`, async () => {
                    const r = await p.evaluate(async () => { await window.LCNDA_EXT.diagramLoinDe.kit.reliefState(); return window.LCNDA_APP && window.LCNDA_EXT.diagramRender.KINDS.viewshed.options.find(x => x.k === 'reliefUi').html({o: {}}); });
                    assert.match(r, /is-off/); assert.match(r, /Météo d’autrefois/);
                    const keep = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cartes-plus10') || '{}')); assert.ok(Object.keys(keep).length >= 5, 'des réglages gardés : ' + Object.keys(keep));
                    await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'loindist'}); });
                    await p.waitForSelector('[data-dg-preview] svg .ld-raster', {state: 'attached', timeout: 40000});
                    await p.click('[data-dg-tab="opts"]').catch(() => p.click('[data-dg-tab="settings"]')); await p.waitForSelector('[data-opt="year"]', {state: 'attached'});
                    await p.$eval('[data-opt="year"]', el => { el.value = '1860'; el.dispatchEvent(new Event('input', {bubbles: true})); }); await p.waitForTimeout(1200);
                    await p.click('[data-dg-tab="data"]').catch(() => {}); await p.click('[data-dg-tab="opts"]').catch(() => p.click('[data-dg-tab="settings"]'));
                    await p.waitForSelector('.ld-year .ui-num-input', {state: 'attached', timeout: 15000});
                    const m = await p.$eval('.ld-year .ui-num-input', e => ({v: e.value, sw: e.scrollWidth, cw: e.clientWidth})); assert.equal(m.v, '1860'); assert.ok(m.sw <= m.cw + 1, 'l’année entière : ' + JSON.stringify(m));
                    await noSide(); await closeAll(p);
                });
                await t(`aucune erreur dans la console (${label})`, () => { assert.deepEqual(errors, []); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { if (proc) proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CX_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Cartes complexes : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
