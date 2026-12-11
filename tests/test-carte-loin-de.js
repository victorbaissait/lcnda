'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺 « Loin de… (distance au plus proche) » (assets/js/heritage-diagram-loin-de.js) et 🎀 l'habillage des cartes
 * (assets/js/heritage-diagram-habillage.js) :   node tests/test-carte-loin-de.js   (captures : SHOTS=dossier node tests/test-carte-loin-de.js)
 *  1. Bac à sable (vm) : une distance connue sur un petit jeu inventé (à 2 % près), le plus proche juste, « à l'année » (ce qui
 *     existait), les 5 plus loin (maxima locaux bien rangés et écartés), les pourcentages de la phrase, la loi de Tobler et le
 *     temps sur un relief inventé, la loupe (encart, traits, cercle, noms), l'affiche (titre, sources ↗, échelle), l'habillage sur
 *     bubblemap et dotmap, quelques milliers de lieux en un temps raisonnable, textes traduits, rien en ligne ;
 *  2. serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE) : les lieux de la famille sans vivant ni fiche
 *     confidentielle ; un panier avec un lieu ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px, à 390 px en sombre : la vignette dans Cartes, « Loin de quoi ? » (famille,
 *     une donnée livrée avec l'app, un panier, « à installer »), « Prendre ces données », le curseur « À l'année », le clic sur la
 *     carte (📌 Ce lieu, 🔍 loupe ici, ＋ classement), export SVG valide qui s'ouvre comme une image, pas de défilement de côté,
 *     aucune erreur dans la console ; en mode consultation : on regarde seulement.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const J = x => JSON.parse(JSON.stringify(x)); // les tableaux du bac à sable viennent d'un autre « royaume »
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b}`);
const has = (svg, re, msg) => assert.ok(re.test(svg), (msg || '') + ' — attendu ' + re);
const SECRET = /Claire MAZAUD|Anne VIALLE|Valombre-Secret|Le Mas Caché/;

/* ═════ 1. Bac à sable ═════ */
const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, Intl, Math, JSON, DataView, Uint8Array,
    fetch: async url => { try { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; } catch (_) { return {ok: false}; } }};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js'])
    vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, K = R.KINDS, LD = ext.diagramLoinDe, CO = LD.core, HB = ext.mapHabillage;
const draw = async (kind, spec, W = 900) => R.svg(await K[kind].resolve({kind, ...spec}), W);
const num = (svg, re) => Number((svg.match(re) || [])[1]);
/** un petit jeu inventé : trois lieux sur le méridien 2° E, à 45,0°, 45,2° et 45,6° N */
const TRIO = [{name: 'Combes', lat: 45.0, lon: 2.0, from: '1800', to: ''}, {name: 'Valombre', lat: 45.2, lon: 2.0, from: '1850', to: '1900'}, {name: 'Lacombe', lat: 45.6, lon: 2.0, from: '1920', to: ''}];

const sandbox = async () => {
    await t('une distance connue : le plus proche et sa distance (à 2 % près), la grille entière juste', () => {
        const P = TRIO.map(r => ({lat: r.lat, lon: r.lon})), I = CO.index(P, 2);
        // à 45,4° N : à mi-chemin de Valombre (45,2) et Lacombe (45,6) → 0,2° = 22,24 km
        const [d, b] = CO.nearest(I, 0, 45.4 * 111.195); near(d, .2 * 111.195, .2 * 111.195 * .02, 'mi-chemin');
        const [d2, b2] = CO.nearest(I, (2.3 - 2) * Math.cos(45.1 * Math.PI / 180) * 111.195, 45.1 * 111.195); near(d2, CO.hav(2.3, 45.1, 2, 45.0) < CO.hav(2.3, 45.1, 2, 45.2) ? CO.hav(2.3, 45.1, 2, 45.0) : CO.hav(2.3, 45.1, 2, 45.2), .5, 'en biais, comparé à haversine');
        assert.ok(b >= 0 && b2 >= 0);
        near(CO.hav(2, 45, 2, 45.2), 22.24, .05, 'haversine');
        // la grille sur une « projection » simple : chaque case = le plus proche, comparé à la force brute
        const pr = {inv: (x, y) => [1.5 + x / 100, 45.8 - y / 100], p: (lon, lat) => [(lon - 1.5) * 100, (45.8 - lat) * 100]};
        const G = CO.grid({pr, w: 100, h: 100, cols: 25, I});
        let worst = 0; for (let k = 0; k < G.D.length; k++) { const lon = G.LON[k], lat = G.LAT[k], bf = Math.min(...P.map(p => CO.hav(lon, lat, p.lon, p.lat))); worst = Math.max(worst, Math.abs(G.D[k] - bf) / bf); }
        assert.ok(worst < .02, 'grille à 2 % de la force brute : ' + worst);
    });
    await t('« à l’année » : seulement ce qui existait (ouvert avant, pas encore fermé ; sans date : gardé)', () => {
        const pts = TRIO.map(r => ({from: r.from ? Number(r.from) : null, to: r.to ? Number(r.to) : null}));
        assert.deepEqual(pts.map(p => CO.existsIn(p, 1880)), [true, true, false]);
        assert.deepEqual(pts.map(p => CO.existsIn(p, 1930)), [true, false, true]);
        assert.deepEqual(pts.map(p => CO.existsIn(p, 1820)), [true, false, false]);
        assert.equal(CO.existsIn({from: null, to: null}, 1500), true);
    });
    await t('les 5 plus loin : maxima locaux du plus haut au plus bas, écartés', () => {
        const cols = 40, rows = 30, D = new Float32Array(cols * rows), M = new Uint8Array(cols * rows).fill(1), peaks = [[5, 5, 9], [30, 6, 7], [20, 20, 12], [8, 25, 5], [35, 26, 3], [22, 22, 11.5]];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) D[j * cols + i] = Math.max(...peaks.map(([pi, pj, h]) => h - Math.hypot(i - pi, j - pj)));
        const G = {cols, rows, g: 2, D, M, LON: new Float32Array(cols * rows), LAT: new Float32Array(cols * rows)};
        const m = CO.maxima(G, 5, 5); assert.deepEqual(J(m.map(x => [x.i, x.j])), [[20, 20], [5, 5], [30, 6], [8, 25], [35, 26]], 'le sommet voisin (22,22) est écarté');
        assert.ok(m.every((x, i) => !i || m[i - 1].v >= x.v));
    });
    await t('la phrase : les pourcentages de la zone sous chaque seuil', () => {
        const D = Float32Array.from([.5, .8, 2, 3, 6, 7, 12, 20, NaN, 1]), M = Uint8Array.from([1, 1, 1, 1, 1, 1, 1, 1, 1, 0]);
        const s = CO.shares({D, M}, [1, 5, 15]); assert.equal(s.n, 8); assert.deepEqual(J(s.pct).map(x => Math.round(x * 10) / 10), [25, 50, 87.5]);
        assert.deepEqual(J(CO.parseSteps('15, 2; 0.5 x', [1])), [.5, 2, 15]); assert.deepEqual(J(CO.parseSteps('', [1, 5])), [1, 5]);
    });
    await t('le relief : loi de Tobler (6 km/h à −5 %, 5 km/h à plat) et le temps à pied sur une pente inventée', () => {
        near(CO.tobler(-.05), 6, 1e-9, 'Tobler au mieux'); near(CO.tobler(0), 5.04, .01, 'à plat');
        const rows = 3, cols = 11, flat = {rows, cols, s: 45, n: 45.02, w: 2, e: 2.1, z: Array(rows * cols).fill(100)};
        const Tm = CO.costSurface(flat, [[2, 45.01]]), km = .1 * 111.195 * Math.cos(45.01 * Math.PI / 180);
        near(Tm[1 * cols + 10], km / 5.04 * 60, 2, 'à plat : distance / 5 km/h');
        const hill = {...flat, z: Array.from({length: rows * cols}, (_, i) => 100 + (i % cols) * 80)};
        assert.ok(CO.costSurface(hill, [[2, 45.01]])[1 * cols + 10] > Tm[1 * cols + 10] * 1.35, 'la montée ralentit (pente de 10 % : 3,55 km/h au lieu de 5,04)');
        assert.ok(CO.costSurface(flat, [[2, 45.01]], 2)[1 * cols + 10] < Tm[1 * cols + 10] * .6, 'à cheval : plus vite');
        near(CO.sampleSurface(flat, Tm, 2.05, 45.01), Tm[1 * cols + 5], .01, 'lecture de la grille');
    });
    const base = {o: {dsLabel: 'les lieux de la famille', hbPoster: true}, rows: TRIO, famPl: TRIO.map(r => [r.lat, r.lon, r.name]), famBox: [2, 45, 2, 45.6], srcs: [{label: 'Gares inventées — Licence Ouverte', url: 'https://exemple.invalid/gares'}]};
    let svg0 = '';
    await t('le dessin : grille, lieux, classement, loupe (encart, traits, cercle, noms), phrase, échelle, affiche avec sources ↗', async () => {
        const svg = svg0 = await draw('loindist', base);
        has(svg, /data-geo-map=/); has(svg, /class="ld-raster"/); has(svg, /class="ld-pts"/); has(svg, /data-ld-n="3"/);
        has(svg, /class="hb-top" data-hb-top="5"/); has(svg, /data-hb-rank="1"/);
        has(svg, /class="hb-loupe"/); has(svg, /<use href="#hb/); assert.equal((svg.match(/class="hb-link"/g) || []).length, 2, 'deux traits');
        has(svg, /class="hb-radius"/);
        // les noms dans la loupe : sur l'exemple (42 lieux inventés), assez serrés pour que le plus proche tienne dans l'encart
        const s0 = K.loindist.sample(), ex = await draw('loindist', {...s0, o: {...s0.o, hbPoster: true}}), nm = (ex.match(/<g class="hb-near">[\s\S]*?<\/g>/) || [''])[0].replace(/<[^>]+>/g, '').trim();
        assert.ok(nm && s0.rows.some(r => r.name === nm), 'un nom de lieu dans la loupe : ' + nm);
        has(svg, /class="hb-phrase"/); has(svg, /% de la zone est à moins de 1 km du plus proche/); has(svg, /class="ld-scale"/);
        has(svg, /class="hb-poster" data-hb-dark="1"/); has(svg, /Le plus loin que l’on puisse être/); has(svg, /<a href="https:\/\/exemple\.invalid\/gares"/); has(svg, /Gares inventées — Licence Ouverte ↗/);
        assert.doesNotMatch(svg, /#\d+\b(?![0-9a-f])/i.test('') ? /$^/ : /#id\b/);
        const mx = num(svg, /data-ld-max="([\d.]+)"/); assert.ok(mx > 15 && mx < 120, 'le plus loin dans la zone : ' + mx);
        assert.ok(!/<image[^>]*href="(?!data:)/.test(svg), 'images : data: seulement');
    });
    await t('« à l’année » sur le dessin : 1880 → 2 lieux ; 1930 → 2 autres ; sans filtre → 3', async () => {
        assert.match(await draw('loindist', {...base, o: {...base.o, year: 1880}}), /data-ld-n="2"/);
        const s30 = await draw('loindist', {...base, o: {...base.o, year: 1930}}); assert.match(s30, /data-ld-year="1930" data-ld-n="2"/);
        assert.match(await draw('loindist', {...base, o: {...base.o, year: 1930, yearOn: false}}), /data-ld-n="3"/);
    });
    await t('la loupe ailleurs (clic) et un point ajouté au classement ; l’affiche claire ; tout éteint', async () => {
        const s = await draw('loindist', {...base, o: {...base.o, hbLoupeAt: [2.3, 45.3], hbPins: [[2.25, 45.1, 'Les Fraux']], hbDark: false}});
        has(s, /data-hb-loupe="2\.3,45\.3"/); has(s, /data-hb-rank="📌"/); has(s, /Les Fraux/); has(s, /data-hb-dark="0"/);
        const off = await draw('loindist', {...base, o: {...base.o, hbLoupe: false, hbTop: false, hbPhrase: false, hbPoster: false}});
        assert.doesNotMatch(off, /hb-loupe|hb-top|hb-phrase|hb-poster/); has(off, /class="ld-scale"/, 'l’échelle reste');
    });
    await t('une zone de l’app (le département du Cantal, 15) : coupée à son contour ; couleurs (nuit, bleu→rouge, gris, les miennes)', async () => {
        const s = await draw('loindist', {...base, o: {...base.o, zone: 'dep:15'}}); has(s, /clipPath id="ld\w+Z"/); has(s, /clip-path="url\(#ld\w+Z\)"/);
        const st = o => CO.ramp(o === 'perso' ? [[1, 2, 3], [100, 100, 100], [250, 250, 250]] : CO.SCALES[o].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))), 0);
        assert.deepEqual([...st('')], [27, 27, 75]); assert.deepEqual([...st('gris')], [247, 247, 247]); assert.deepEqual([...st('perso')], [1, 2, 3]);
        assert.ok(K.loindist.options.some(x => x.k === 'c0' && x.type === 'color'), 'mes couleurs : le sélecteur de l’app (type color)');
    });
    await t('« Comment mesurer » : à pied et à cheval grisés avec la raison quand le relief n’est pas installé', () => {
        const h = K.loindist.options.find(x => x.k === 'measureUi').html({o: {}}); assert.match(h, /value="walk" disabled/); assert.match(h, /value="horse" disabled/); assert.match(h, /relief/);
    });
    await t('l’habillage réutilisable : « Carte à symboles proportionnels » et « Carte en points » (les 5 plus grands, loupe, phrase)', async () => {
        for (const k of ['bubblemap', 'dotmap']) {
            assert.ok(K[k].options.some(x => x.k === 'hbLoupe') && K[k].options.some(x => x.k === 'hbTop') && K[k].options.some(x => x.k === 'hbPoster'), k + ' : réglages');
            const sp = K[k].sample(), plain = await draw(k, sp); assert.doesNotMatch(plain, /hb-top|hb-loupe/, k + ' : éteint au départ');
            const on = await draw(k, {...sp, o: {...sp.o, hbTop: true, hbLoupe: true, hbPhrase: true, hbPoster: true}});
            has(on, /class="hb-top"/, k); has(on, /class="hb-loupe"/, k); has(on, /Les \d+ plus grands lieux font [\d,]+ % du total/, k); has(on, /class="hb-poster"/, k);
        }
    });
    await t('des milliers de lieux : 4 000 points dessinés en un temps raisonnable (et gardés en mémoire)', async () => {
        let a = 3; const rnd = () => (a = (a * 9301 + 49297) % 233280) / 233280;
        const rows = Array.from({length: 4000}, (_, i) => ({name: 'Moulin ' + i, lat: 43 + rnd() * 6, lon: -1 + rnd() * 7, from: '', to: ''}));
        const s = await K.loindist.resolve({kind: 'loindist', o: {zone: 'pts', hbPoster: false}, rows}); const t0 = performance.now(), svg = R.svg(s, 900), dt = performance.now() - t0;
        has(svg, /data-ld-n="4000"/); assert.ok(dt < 8000, '4 000 lieux en ' + Math.round(dt) + ' ms');
        const t1 = performance.now(); R.svg(s, 900); assert.ok(performance.now() - t1 < dt, 'le deuxième dessin profite de la mémoire'); console.log(`  (4 000 lieux : ${Math.round(dt)} ms, Node sans toile)`);
    });
    await t('rangé dans Cartes, textes traduits (carte-loin-de.tsv, 8 colonnes), rien en ligne, jamais « #id », chargé par index.php', () => {
        assert.equal(K.loindist.group, 'Cartes'); assert.equal(K.loindist.label, 'Loin de… (distance au plus proche)');
        const tsv = src('assets/i18n/src/carte-loin-de.tsv').split('\n').filter(l => l && !l.startsWith('#')); assert.ok(tsv.length > 40);
        tsv.forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 50)));
        const en = JSON.parse(src('assets/i18n/en.json')); for (const s of ['Loin de… (distance au plus proche)', 'Habillage', 'Ce lieu', 'Mettre la loupe ici', 'Ajouter au classement', 'Les {n} coins les plus loin', 'Comment mesurer']) assert.ok(en[s] || en['=' + s], 'traduit : ' + s);
        for (const f of ['assets/js/heritage-diagram-loin-de.js', 'assets/js/heritage-diagram-habillage.js']) { const js = src(f); assert.doesNotMatch(js, /fetch\(\s*['"`]https?:|XMLHttpRequest|sendBeacon|method:\s*['"]POST/); assert.doesNotMatch(js, /(?<!url\(|href=")#\$\{[^}]*\bid\b/, 'jamais « #id » montré (les url(#…) des dessins mis à part)'); }
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-habillage\.js\?v=\d+/); assert.match(idx, /heritage-diagram-loin-de\.js\?v=\d+/);
        assert.ok(idx.indexOf('heritage-diagram-loin-de.js') > idx.indexOf('heritage-diagram-habillage.js') && idx.indexOf('heritage-diagram-habillage.js') > idx.indexOf('heritage-diagram-cartes-plus9.js'));
        assert.match(src('lib/verrou.php'), /'loindist'/); assert.match(src('assets/js/app-verrou.js'), /map_loindist:/);
    });
    return svg0;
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
$pdo->exec("INSERT INTO places(id,name,state,country,latitude,longitude) VALUES
 (1,'Tulle','Corrèze','France',45.2694,1.768),(2,'Naves','Corrèze','France',45.3118,1.7521),(3,'Valombre','Corrèze','France',45.40,1.90),(4,'Meymac','Corrèze','France',45.5361,2.1464),
 (5,'Le Mas Caché','Corrèze','France',45.10,2.30),(6,'Valombre-Secret','Corrèze','France',45.00,1.50),(7,'Argentat','Corrèze','France',45.0928,1.9381)");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Marie','LACOMBE','female','deceased',0,0],[3,'Pierre','DURAND','male','deceased',0,0],[4,'Louise','VALOMBRE','female','deceased',0,0],
  [20,'Claire','MAZAUD','female','living',0,0],[21,'Paul','DURAND','male','deceased',0,1],[22,'Anne','VIALLE','female','living',0,0]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','1850',1850,'1850',2],[2,'person',1,null,'DEAT','1920',1920,'1920',1],[3,'person',2,null,'BIRT','1855',1855,'1855',3],[4,'family',null,1,'MARR','1878',1878,'1878',1],
  [5,'person',3,null,'BIRT','1880',1880,'1880',4],[6,'person',4,null,'RESI','1900',1900,'1900',7],
  [7,'person',20,null,'BIRT','1990',1990,'1990',5],[8,'person',21,null,'BIRT','1850',1850,'1850',6],[9,'person',22,null,'RESI','2010',2010,'2010',5]];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
require_once 'lib/connexions.php'; cx_schema($pdo);
$pdo->exec("INSERT INTO cx_baskets(id,name) VALUES(7,'Lieux à visiter')");
$pdo->exec("INSERT INTO cx_basket_items(basket_id,kind,ref_id,title,value,data_json,origin_json,position) VALUES(7,'place',3,'Valombre','','','',1),(7,'row',0,'Moulin de Combes','','{\"columns\":[\"Nom\",\"Latitude\",\"Longitude\"],\"row\":[\"Moulin de Combes\",\"45.33\",\"1.81\"]}','',2)");
echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const scratch = process.env.LD_TMP || os.tmpdir();
    const dir = fs.mkdtempSync(path.join(scratch, 'lcnda-ld-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    let proc = null;
    try {
        const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const api = async (a, q) => (await fetch(`${base}api.php?action=${a}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
        await t('serveur : les lieux de la famille (cartes_plus7) sans vivant ni fiche confidentielle ; le panier', async () => {
            const r = await api('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences', pop: 'all'}); const names = Object.values(r.places || {}).map(p => p[0]).sort();
            assert.deepEqual(names, ['Argentat', 'Meymac', 'Naves', 'Tulle', 'Valombre']); assert.doesNotMatch(JSON.stringify(r), SECRET);
            const b = await api('cx_basket', {basket_id: 7}); assert.equal(b.items.length, 2);
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext(opts), p = await ctx.newPage(), tag = label.replace(/\W+/g, '-'), errors = [];
                p.on('pageerror', e => errors.push(e.message));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramLoinDe && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.dataListsEngine, null, {timeout: 40000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
                const preview = () => p.$eval('[data-dg-preview]', e => e.innerHTML);
                /** un point de la carte (fractions fx, fy) amené au milieu de ce qu'on voit de l'aperçu (à 390 px, l'aperçu est sous les réglages et la carte plus haute que lui) */
                const mapPoint = (fx, fy) => p.$eval('[data-dg-preview] [data-geo-hit]', (e, [fx, fy]) => {
                    e.scrollIntoView({block: 'center'}); let sc = e.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
                    document.querySelectorAll('#toast-region > *').forEach(x => x.remove()); // les bulles d'info (« 5 lieux »…) ne sont pas la carte
                    const b = sc ? sc.getBoundingClientRect() : {top: 0, bottom: innerHeight}, mid = (Math.max(0, b.top) + Math.min(innerHeight, b.bottom)) / 2;
                    const r0 = e.getBoundingClientRect(), dy = r0.top + r0.height * fy - mid; (sc || document.scrollingElement).scrollTop += dy;
                    const r = e.getBoundingClientRect(); return {x: r.left + r.width * fx, y: r.top + r.height * fy}; }, [fx, fy]);
                await t(`la vignette « Loin de… » dans Cartes (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType(); });
                    await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                    await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                    await p.waitForFunction(() => !document.querySelector('dialog.h-dg-gallery [data-geo-wait]'), null, {timeout: 40000});
                    const tl = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, map: !!e.querySelector('svg [data-geo-map]'), group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})).find(x => x.text.includes('Loin de… (distance au plus proche)')));
                    assert.ok(tl, 'dans la galerie'); assert.ok(tl.map, 'vignette dessinée'); assert.equal(tl.group, 'Cartes'); await noSide(); await closeAll(p);
                });
                await t(`l’exemple, puis « Loin de quoi ? » : famille, données (une livrée avec l’app, « à installer »), panier ; « Prendre ces données » (${label})`, async () => {
                    await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'loindist'}); });
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg .ld-raster image', {timeout: 40000, state: 'attached'}); await noSide(); await shot(p, `loindist-exemple-${tag}`);
                    let h = await preview(); has(h, /class="hb-loupe"/); has(h, /class="hb-top"/); has(h, /class="hb-phrase"/); has(h, /<image href="data:image\/png;base64,/);
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-ld-kind]');
                    assert.deepEqual(await p.$$eval('[data-ld-kind]', x => x.map(e => e.value)), ['fam', 'pers', 'list', 'basket']);
                    // une donnée : les listes à coordonnées, trouvées toutes seules (les châteaux, livrés avec l'app ; les gares, à installer)
                    await p.check('[data-ld-kind][value="list"]'); await p.waitForSelector('[data-ld-picker] [data-ld-pick]');
                    const ids = await p.$$eval('[data-ld-picker] [data-ld-pick]', x => x.map(e => e.dataset.ldPick)); assert.ok(ids.includes('chateaux'), 'châteaux'); assert.ok(ids.includes('ha_phares'), 'phares'); assert.ok(ids.length > 50, 'beaucoup de données : ' + ids.length);
                    const geoN = await p.evaluate(() => window.LCNDA_EXT.diagramLoinDe.geoLists().length); assert.equal(ids.length <= geoN, true);
                    if (ids.includes('hist_gares')) { await p.click('[data-ld-pick="hist_gares"]'); await p.waitForFunction(() => /installée|installer/.test(document.querySelector('[data-ld-inst]')?.textContent || ''), null, {timeout: 20000});
                        const txt = await p.$eval('[data-ld-inst]', e => e.textContent); if (/à installer/.test(txt)) assert.ok(await p.$('[data-ld-install="hist_gares"]'), 'le lien pour installer'); }
                    // un panier
                    await p.check('[data-ld-kind][value="basket"]'); await p.waitForFunction(() => [...document.querySelectorAll('[data-ld-basket] option')].some(o => o.value === '7'), null, {timeout: 20000});
                    await p.selectOption('[data-ld-basket]', '7'); await p.click('[data-cq-go]');
                    await p.waitForFunction(() => /data-ld-n="2"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 30000})
                        .catch(async () => { throw new Error('panier : ' + await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent)); });
                    // les lieux de la famille
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-ld-kind]'); await p.check('[data-ld-kind][value="fam"]'); await p.click('[data-cq-go]');
                    await p.waitForFunction(() => /data-ld-n="5"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 30000})
                        .catch(async () => { throw new Error('famille : ' + await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent)); });
                    h = await preview(); assert.doesNotMatch(h, SECRET, 'ni vivant ni fiche confidentielle'); has(h, /Lieux de la famille/); assert.doesNotMatch(h, /#\d{1,6}\b(?![0-9a-fA-F])/.test('') ? /$^/ : /\(#\d+\)/);
                    await noSide(); await shot(p, `loindist-famille-${tag}`);
                });
                await t(`« À l’année » dans les réglages : le curseur filtre (1860 → 2 lieux) ; « Comment mesurer » expliqué (${label})`, async () => {
                    await p.click('[data-dg-tab="opts"]').catch(() => p.click('[data-dg-tab="settings"]'));
                    await p.waitForSelector('[data-opt="year"]', {state: 'attached', timeout: 15000});
                    await p.$eval('[data-opt="year"]', el => { el.value = '1860'; el.dispatchEvent(new Event('input', {bubbles: true})); });
                    await p.waitForFunction(() => /data-ld-year="1860" data-ld-n="2"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 20000});
                    assert.ok(await p.$('[data-ld-why]'), 'la raison sous « Comment mesurer »'); await noSide(); await shot(p, `loindist-reglages-${tag}`);
                });
                await t(`clic sur la carte : 📌 Ce lieu, 🔍 Mettre la loupe ici, ＋ Ajouter au classement (${label})`, async () => {
                    const q1 = await mapPoint(.3, .6); await p.mouse.click(q1.x, q1.y); await p.waitForSelector('.hb-pop', {timeout: 5000});
                    const txt = await p.$eval('.hb-pop', e => e.textContent); assert.match(txt, /Ce lieu/); assert.match(txt, /km du plus proche/);
                    await p.click('.hb-pop [data-hb-act="pin"]'); await p.waitForFunction(() => /data-hb-rank="📌"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 15000});
                    const q2 = await mapPoint(.7, .3); await p.mouse.click(q2.x, q2.y); await p.waitForSelector('.hb-pop'); await p.click('.hb-pop [data-hb-act="loupe"]');
                    await p.waitForFunction(() => { const sp = window.LCNDA_EXT && document.querySelector('[data-dg-preview]')?.innerHTML || ''; return /data-hb-loupe="/.test(sp) && document.querySelector('[data-hb-reset="loupe"]'); }, null, {timeout: 15000});
                    await noSide(); await shot(p, `loindist-clic-${tag}`);
                });
                await t(`export : SVG valide qui s’ouvre comme une image (raster en data:), affiche (${label})`, async () => {
                    const bad = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, out = [], sp = {kind: 'loindist', ...R.KINDS.loindist.sample()}; sp.o = {...sp.o, hbPoster: true};
                        const svg = R.svg(await R.KINDS.loindist.resolve(sp), 1200);
                        if (!/<image href="data:image\/png;base64,/.test(svg)) out.push('pas d’image'); if (!/class="hb-poster"/.test(svg)) out.push('pas d’affiche');
                        if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push('XML');
                        if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push('image');
                        return out; });
                    assert.deepEqual(bad, []);
                });
                await t(`des milliers de lieux dans le navigateur : 5 000 points en moins de 3 s (${label})`, async () => {
                    const ms = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender; let a = 5; const rnd = () => (a = (a * 9301 + 49297) % 233280) / 233280;
                        const rows = Array.from({length: 5000}, (_, i) => ({name: 'Croix ' + i, lat: 43 + rnd() * 6, lon: -1 + rnd() * 7, from: '', to: ''}));
                        const s = await R.KINDS.loindist.resolve({kind: 'loindist', o: {zone: 'pts'}, rows}); const t0 = performance.now(); const svg = R.svg(s, 1200); return /data-ld-n="5000"/.test(svg) ? performance.now() - t0 : -1; });
                    assert.ok(ms > 0 && ms < 3000, '5 000 lieux : ' + Math.round(ms) + ' ms'); console.log(`  (5 000 lieux dans le navigateur : ${Math.round(ms)} ms)`);
                });
                await t(`mode consultation : le clic montre « Ce lieu » mais ne change rien (${label})`, async () => {
                    await p.evaluate(() => document.body.classList.add('is-kiosk'));
                    const q3 = await mapPoint(.5, .5); await p.mouse.click(q3.x, q3.y); await p.waitForSelector('.hb-pop');
                    assert.ok(await p.$eval('.hb-pop [data-hb-act="loupe"]', b => b.disabled), 'loupe éteinte'); assert.ok(await p.$eval('.hb-pop [data-hb-act="pin"]', b => b.disabled), 'classement éteint');
                    await p.evaluate(() => { document.body.classList.remove('is-kiosk'); document.querySelector('.hb-pop')?.remove(); }); await closeAll(p);
                });
                await t(`« genealogie-carte-loin-de » : les derniers choix d’allure gardés (Réglages enregistrés) (${label})`, async () => {
                    assert.ok(await p.evaluate(() => !!localStorage.getItem('genealogie-carte-loin-de')));
                });
                await t(`aucune erreur dans la console (${label})`, () => { assert.deepEqual(errors, []); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { if (proc) proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.LD_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Carte « Loin de… » : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
