'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Cartes complexes, vague 11 (assets/js/heritage-diagram-cartes-plus11.js) :   node tests/test-cartes-plus11.js
 *  1. Bac à sable (vm) : ➗ les lignes de partage coupent les points à peu près à moitié (et en tiers, en quarts), un gros village posé
 *     sur la ligne partagé, le lieu le plus près de la ligne ; 🌫 la force de la couleur grandit avec le nombre de personnes, légende 3 × 3 ;
 *     ↗ les signes des flèches (vers le haut en plus, vers le bas en moins), en nombre et en part ; la phrase ; exemples et vides honnêtes ;
 *     textes traduits (8 colonnes), rien en ligne, jamais « #id », index.php, registre des exports.
 *  2. Serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE ; une vivante et une fiche confidentielle) :
 *     les données prises par « Depuis l'app » ne montrent ni l'une ni l'autre.
 *  3. Navigateur (Playwright ; sinon sauté), 1440 px clair et 390 px sombre : les 3 vignettes dans Cartes, chaque éditeur, simple puis
 *     « ⚙️ Réglages avancés ▸ » avec « ✓ · ✗ », un clic sur une zone montre ses chiffres, ▶ par siècle, 📐 atelier, mode consultation
 *     (rien de vivant ni de confidentiel, on regarde seulement), export SVG qui s'ouvre comme une image, pas de défilement de côté,
 *     console propre.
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
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b}`);
const has = (svg, re, msg) => assert.ok(re.test(svg), (msg || '') + ' — attendu ' + re);
const SECRET = /Claire MAZAUD|Anne VIALLE|Valombre-Secret|Le Mas Caché/;
const KINDS = ['splitlines', 'alphamap', 'shiftmap'];

/* ═════ 1. Bac à sable ═════ */
const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, Intl, Math, JSON, DataView, Uint8Array,
    fetch: async url => { try { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; } catch (_) { return {ok: false}; } }};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js', 'heritage-diagram-cartes-plus10.js', 'heritage-diagram-cartes-plus11.js'])
    vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, K = R.KINDS, CO = ext.diagramCartesPlus11.core;
const draw = async (kind, spec, W = 900) => R.svg(await K[kind].resolve({kind, ...spec}), W);
const attr = (svg, a) => (svg.match(new RegExp(`${a}="([^"]*)"`)) || [])[1];
const all = (svg, re) => [...svg.matchAll(re)];
let a0 = 17; const rnd = () => (a0 = (a0 * 9301 + 49297) % 233280) / 233280;
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / Math.sqrt(.5); };
const phraseOf = svg => all(svg, /<g class="hb-phrase">([^]*?)<\/g>/g).map(m => m[1].replace(/<[^>]+>/g, '')).join(' ');

const sandbox = async () => {
    for (const k of KINDS) {
        await t(`${k} : l’exemple dessiné avec l’habillage, sans « #id » ni NaN ; affiche à 390 px`, async () => {
            const svg = await draw(k, K[k].sample());
            has(svg, new RegExp(`data-cx-kind="${k}"`)); has(svg, /data-geo-map=/); assert.doesNotMatch(svg, /data-geo-wait|data-cx-empty/);
            has(svg, /class="hb-phrase"/, k); has(svg, /class="hb-top"/, k); assert.doesNotMatch(svg, /\(#\d+\)|#id\b|Personne #/); assert.doesNotMatch(svg, /NaN|undefined/, 'pas de NaN');
            const pos = await draw(k, {...K[k].sample(), o: {...K[k].sample().o, hbPoster: true}}, 390); has(pos, /class="hb-poster"/, 'affiche à 390 px');
            assert.match(JSON.stringify(K[k].sample()), /MAZAUD|LACOMBE|DURAND|VALOMBRE/, 'familles inventées');
        });
        await t(`${k} : vide — un message honnête, coupé à la largeur (390 px)`, async () => {
            const svg = await draw(k, {o: {}}, 390); has(svg, /data-cx-empty="1"/); has(svg, /« Depuis l’app »/);
            all(svg, /<g class="cx11-msg">([^]*?)<\/g>/g).forEach(m => all(m[1], />([^<]*)<\/text>/g).forEach(x => assert.ok(x[1].length < 60, 'ligne courte : ' + x[1])));
        });
    }
    await t('➗ la médiane pondérée coupe les points à peu près à moitié (et en tiers, en quarts) ; poids respectés', () => {
        const P = Array.from({length: 401}, () => ({lon: 1.5 + gauss() * .8, lat: 45.5 + gauss() * .5, w: 1}));
        const L = CO.splitLines(P, 2); for (const ax of ['lon', 'lat']) { const s = CO.sides(P, ax, L[ax][0]); near(s.below, .5, 1 / 401 + 1e-9, ax + ' : moitié'); }
        const L3 = CO.splitLines(P, 3), L4 = CO.splitLines(P, 4); assert.equal(L3.lat.length, 2); assert.equal(L4.lon.length, 3);
        near(CO.sides(P, 'lat', L3.lat[0]).below, 1 / 3, .01, 'premier tiers'); near(CO.sides(P, 'lat', L3.lat[1]).below, 2 / 3, .01, 'deuxième tiers');
        L4.lon.forEach((v, i) => near(CO.sides(P, 'lon', v).below, (i + 1) / 4, .01, 'quart ' + (i + 1)));
        assert.equal(CO.wq([{v: 1, w: 1}, {v: 2, w: 1}, {v: 10, w: 8}], .5), 10, 'le poids compte'); assert.equal(CO.wq([{v: 1}, {v: 2}, {v: 3}, {v: 4}], .5), 2.5, 'milieu de deux');
        // un gros village posé sur la ligne : partagé pour que chaque côté fasse juste la moitié
        const Q = [{lon: 1, lat: 45, w: 3}, {lon: 2, lat: 46, w: 10}, {lon: 3, lat: 47, w: 5}], F = CO.fracs(Q, 'lat', [46], 2); near(3 + 10 * F[0], 9, 1e-9, 'sud = moitié');
    });
    await t('➗ sur la carte : lignes, profils en bordure, parts des coins (½), phrase avec le lieu le plus près de la ligne', async () => {
        const s = K.splitlines.sample(), svg = await draw('splitlines', s), lat = Number(attr(svg, 'data-cx-lat')), lon = Number(attr(svg, 'data-cx-lon'));
        const P = s.rows.map(r => ({lon: Number(r.lon), lat: Number(r.lat), w: 1}));
        near(CO.sides(P, 'lat', lat).below, .5, .07, 'nord / sud'); near(CO.sides(P, 'lon', lon).below, .5, .07, 'ouest / est');
        const q = Object.fromEntries(all(svg, /data-cx-q="(\w+)" data-cx-share="([\d.]+)"/g).map(m => [m[1], Number(m[2])])); near(q.nw + q.ne, 50, .2, 'le nord fait la moitié'); near(q.nw + q.sw, 50, .2, 'l’ouest fait la moitié');
        has(svg, /class="cx11-prof"/, 'profils'); assert.equal(all(svg, /class="cx11-line" data-cx-axis/g).length, 2);
        has(phraseOf(svg), /La moitié de la famille vivait au sud d’une ligne passant par \d+(,\d)?° de latitude, à peu près à la hauteur de [A-ZÉ]/);
        const p3 = await draw('splitlines', {...s, o: {...s.o, parts: 'quart', profiles: false}}); assert.equal(all(p3, /class="cx11-line" data-cx-axis/g).length, 6); assert.doesNotMatch(p3, /class="cx11-prof"/); has(phraseOf(p3), /Un quart de la famille/);
        const n1 = CO.nearLine([{lat: 46.02, lon: 1.5, name: 'Bourg A'}, {lat: 46.5, lon: 1.5, name: 'Bourg B'}], 'lat', 46, 1.5); assert.equal(n1.name, 'Bourg A'); assert.equal(n1.from, 'fam');
        const n2 = CO.nearLine([{lat: 47, lon: 1.5, name: 'Loin'}], 'lat', 46, 1.5, [{lat: 46.01, lon: 1.52, name: 'Commune C'}]); assert.equal(n2.name, 'Commune C', 'sinon une commune de l’app');
        const by = await draw('splitlines', {...s, o: {...s.o, bySiecle: true, at: 1800}}); assert.equal(attr(by, 'data-cx-at'), '1800'); has(by, /class="cx11-ghost"/); has(phraseOf(by), /19e siècle —/);
        const nm = await draw('splitlines', {...s, o: {...s.o, surname: 'VALOMBRE', hbPoster: true}}); assert.ok(Number(attr(nm, 'data-cx-n')) < s.rows.length && Number(attr(nm, 'data-cx-n')) > 20, 'un seul nom'); has(nm, /Les lignes de partage du nom VALOMBRE/);
        const few = await draw('splitlines', {rows: s.rows.slice(0, 3), o: {}}, 390); has(few, /Trop peu de données/);
    });
    await t('🌫 la force de la couleur grandit avec le nombre de personnes ; légende 3 × 3 ; les petites zones pâles', async () => {
        let prev = 0; for (const n of [1, 2, 5, 10, 20, 30]) { const a = CO.alphaOf(n, 30); assert.ok(a > prev, `n = ${n} : ${a}`); prev = a; } assert.equal(CO.alphaOf(30, 30), 1); assert.equal(CO.alphaOf(300, 30), 1); assert.equal(CO.alphaOf(0, 30), 0);
        assert.equal(JSON.stringify(CO.zoneStat([1, 0, 0, 1], 'rate')), JSON.stringify({n: 4, v: .5})); assert.equal(CO.zoneStat([20, 80, 30], 'median').v, 30);
        const svg = await draw('alphamap', K.alphamap.sample()), Z = all(svg, /class="cx11-az"[^>]*data-cx-n="(\d+)" data-cx-a="([\d.]+)"/g).map(m => [Number(m[1]), Number(m[2])]);
        assert.ok(Z.length >= 5, 'des zones : ' + Z.length); Z.sort((x, y) => x[0] - y[0]); for (let i = 1; i < Z.length; i++) assert.ok(Z[i][1] >= Z[i - 1][1], 'alpha croissant avec n : ' + JSON.stringify(Z));
        assert.ok(Z[0][1] < .4 && Z[Z.length - 1][1] === 1, 'pâle sur 1 personne, pleine sur beaucoup');
        assert.equal(all(svg, /class="cx11-leg"/g).length, 9, 'légende 3 × 3'); has(svg, /data-cx-legend="3x3"/); has(phraseOf(svg), /reposent sur moins de 5 personnes : elles restent pâles/);
        for (const lvl of ['reg', 'grid']) { const s2 = await draw('alphamap', {...K.alphamap.sample(), o: {...K.alphamap.sample().o, lvl}}); assert.equal(attr(s2, 'data-cx-lvl'), lvl); assert.doesNotMatch(s2, /data-cx-empty/); }
        const mis = await draw('alphamap', {...K.alphamap.sample(), o: {...K.alphamap.sample().o, measure: 'marriage'}}); has(mis, /reprends « Depuis l’app » avec cette mesure/, 'pas de mélange de mesures');
    });
    await t('↗ les flèches : vers le haut en plus, vers le bas en moins (en nombre et en part) ; les plus grandes nommées ; la phrase', async () => {
        assert.equal(CO.shiftOf(2, 5, 10, 10, 'n'), 3); assert.equal(CO.shiftOf(5, 2, 10, 10, 'n'), -3); near(CO.shiftOf(5, 10, 10, 40, 'share'), -25, 1e-9, 'plus en nombre, moins en part');
        const rows = [];
        const at = (name, lat, lon, dep, y, n) => { for (let i = 0; i < n; i++) rows.push({name, lat: String(lat), lon: String(lon), dep, year: String(y + i % 40)}); };
        at('Guéret', 46.1711, 1.8714, '23', 1750, 20); at('Guéret', 46.1711, 1.8714, '23', 1850, 4); at('Paris', 48.8566, 2.3522, '75', 1750, 2); at('Paris', 48.8566, 2.3522, '75', 1850, 15);
        at('Lyon', 45.764, 4.8357, '69', 1850, 8); at('Tulle', 45.2694, 1.768, '19', 1750, 6); at('Tulle', 45.2694, 1.768, '19', 1850, 6);
        const svg = await draw('shiftmap', {rows, o: {a1: 1750, a2: 1800, b1: 1850, b2: 1900}}), A = Object.fromEntries(all(svg, /data-cx-zone="(\w+)" data-cx-sign="(up|down)" data-cx-d="(-?[\d.]+)"/g).map(m => [m[1], [m[2], Number(m[3])]]));
        assert.deepEqual(A['23'], ['down', -16]); assert.deepEqual(A['75'], ['up', 13]); assert.deepEqual(A['69'], ['up', 8]); assert.equal(A['19'], undefined, 'pas de flèche sans écart');
        has(phraseOf(svg), /De 1750–1800 à 1850–1900 : la famille quitte Creuse pour Paris et Rhône\./); has(svg, /class="cx11-alab"/);
        const sh = await draw('shiftmap', {rows, o: {a1: 1750, a2: 1800, b1: 1850, b2: 1900, count: 'share', labels: 1}}); assert.equal(attr(sh, 'data-cx-mode'), 'share');
        const B = Object.fromEntries(all(sh, /data-cx-zone="(\w+)" data-cx-sign="(up|down)" data-cx-d="(-?[\d.]+)"/g).map(m => [m[1], [m[2], Number(m[3])]])); assert.equal(B['19'][0], 'down', 'Tulle : même nombre, part plus petite'); assert.equal(all(sh, /class="cx11-alab"/g).length, 1);
        const few = await draw('shiftmap', {rows, o: {a1: 1500, a2: 1600, b1: 1850, b2: 1900}}, 390); has(few, /Trop peu d’événements dans une des deux périodes/);
        const s = await draw('shiftmap', K.shiftmap.sample()); has(phraseOf(s), /^De 1750–1800 à 1850–1900 : la famille/);
    });
    await t('réglages : simples d’abord, puis « ⚙️ Réglages avancés ▸ » ; chaque choix a sa ligne ✓ · ✗ ; couleurs de l’app ; clic : les chiffres de la zone', () => {
        for (const k of KINDS) { const O = K[k].options, i = O.findIndex(x => x.k === 'adv'); assert.ok(i > 1, k + ' : avancés après les simples');
            assert.ok(O.slice(i + 1).every(x => x.when && !x.when({o: {}}) || x.type === 'html' && !x.when), k + ' : avancés cachés au départ');
            const pcs = O.filter(x => /Pc$/.test(x.k)).map(x => x.html({o: {}, kind: k})); assert.ok(pcs.length >= 2 && pcs.every(h => /✓ .+ · ✗ /.test(h)), k + ' : ✓ · ✗');
            assert.ok(O.filter(x => /^c[A-Z0-9]|Color$/.test(x.k)).every(x => x.type === 'color'), k + ' : couleurs de l’app');
            assert.equal(K[k].group, 'Cartes'); assert.ok(typeof K[k].fromApp?.html === 'function'); }
        const pc = K.splitlines.options.find(x => x.k === 'partsPc'); assert.match(pc.html({o: {parts: 'third'}}), /montre le centre/);
    });
    await t('textes traduits (8 colonnes) ; rien en ligne ; jamais « #id » ; index.php ; registre des exports ; outils de la vague 10 repris', () => {
        const tsv = src('assets/i18n/src/cartes-plus11.tsv').split('\n').filter(l => l && !l.startsWith('#')); assert.ok(tsv.length > 120); tsv.forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 50)));
        const en = JSON.parse(src('assets/i18n/en.json')); for (const s of KINDS.map(k => K[k].label).concat(['La moitié de la famille vivait au sud d’une ligne passant par {lat} de latitude, à peu près à la hauteur de {x}, et la moitié à l’ouest d’une ligne passant par {lon} de longitude, à peu près à la hauteur de {y}.', 'De {p1} à {p2} : la famille quitte {a} pour {b}.', 'chiffre ↑ · nombre de personnes →'])) assert.ok(en[s], 'traduit : ' + s);
        const js = src('assets/js/heritage-diagram-cartes-plus11.js'); assert.doesNotMatch(js, /fetch\(\s*['"`]https?:|XMLHttpRequest|sendBeacon|method:\s*['"]POST|\bconfirm\(|\bprompt\(|\balert\(/); assert.doesNotMatch(js, /Personne #/);
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-cartes-plus11\.js\?v=\d+/); assert.ok(idx.indexOf('heritage-diagram-cartes-plus11.js') > idx.indexOf('heritage-diagram-cartes-plus10.js'));
        KINDS.forEach(k => { assert.match(src('lib/verrou.php'), new RegExp(`'${k}'`)); assert.match(src('assets/js/app-verrou.js'), new RegExp(`map_${k}:`)); });
        assert.ok(ext.diagramCartesComplexes.kit.finish, 'outils de cartes-plus10 repris, pas copiés');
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
$pdo->exec("INSERT INTO places(id,name,state,country,latitude,longitude,admin2_code,admin4_code) VALUES
 (1,'Tulle','Corrèze','France',45.2694,1.768,'19','19272'),(2,'Naves','Corrèze','France',45.3118,1.7521,'19','19146'),(3,'Guéret','Creuse','France',46.1711,1.8714,'23',''),(4,'Paris','Paris','France',48.8566,2.3522,'75',''),
 (5,'Le Mas Caché','Corrèze','France',45.10,2.30,'19',''),(6,'Valombre-Secret','Corrèze','France',45.00,1.50,'19',''),(7,'Lyon','Rhône','France',45.764,4.8357,'69','')");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Marie','LACOMBE','female','deceased',0,0],[3,'Pierre','DURAND','male','deceased',0,0],[4,'Louise','VALOMBRE','female','deceased',0,0],
  [5,'Paul','MAZAUD','male','deceased',0,0],[6,'Anne','LACOMBE','female','deceased',0,0],[20,'Claire','MAZAUD','female','living',0,0],[21,'Paul','DURAND','male','deceased',0,1],[22,'Anne','VIALLE','female','living',0,0]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,5,6),(3,21,22)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,4),(1,20),(2,1)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','1850',1850,'1850',2],[2,'person',1,null,'DEAT','1920',1920,'1920',4],[4,'family',null,1,'MARR','1878',1878,'1878',2],
  [5,'person',3,null,'BIRT','1880',1880,'1880',1],[6,'person',4,null,'BIRT','1883',1883,'1883',1],[7,'person',2,null,'RESI','1890',1890,'1890',4],[15,'person',3,null,'DEAT','1880',1880,'1880',1],
  [8,'person',20,null,'BIRT','1990',1990,'1990',5],[9,'person',21,null,'BIRT','1850',1850,'1850',6],[10,'person',22,null,'BIRT','1852',1852,'1852',5],[11,'family',null,3,'MARR','1875',1875,'1875',6],
  [12,'person',5,null,'BIRT','1820',1820,'1820',3],[13,'person',6,null,'BIRT','1825',1825,'1825',3],[14,'family',null,2,'MARR','1848',1848,'1848',3],[16,'person',2,null,'BIRT','1855',1855,'1855',7],[17,'person',4,null,'DEAT','1950',1950,'1950',7]];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(process.env.CX_TMP || os.tmpdir(), 'lcnda-cx11-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    let proc = null;
    try {
        const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const api = async (a, q) => (await fetch(`${base}api.php?action=${a}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
        await t('serveur : les données des trois cartes (événements, âges, signatures, mariages) sans vivant ni fiche confidentielle', async () => {
            const ev = await api('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences', pop: 'all'}); assert.ok(ev.rows.length >= 8); assert.doesNotMatch(JSON.stringify(ev), SECRET);
            assert.ok(ev.rows.some(r => r[4] === 'MAZAUD'), 'le nom de famille pour « un nom »');
            for (const q of [['cartes_plus5', {what: 'ages', pop: 'all'}], ['cartes_plus5', {what: 'signers', pop: 'all'}], ['cartes_plus7', {what: 'attr', attr: 'marriage', pop: 'all'}]]) { const r = await api(...q); assert.ok(!r.error, JSON.stringify(r)); assert.doesNotMatch(JSON.stringify(r), SECRET); }
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [];
                p.on('pageerror', e => errors.push(e.message));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
                await p.goto(base, {timeout: 60000});
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus11 && window.LCNDA_EXT?.openDiagramEditor, null, {timeout: 60000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
                const preview = () => p.$eval('[data-dg-preview]', e => e.innerHTML);
                const openKind = async k => { await closeAll(p); await p.evaluate(k2 => { window.LCNDA_EXT.openDiagramEditor(null, {kind: k2}); }, k);
                    await p.waitForSelector(`dialog.h-dg-dlg[open] [data-dg-preview] svg [data-cx-kind="${k}"]`, {timeout: 40000, state: 'attached'}); };
                const mapPoint = (fx, fy) => p.$eval('[data-dg-preview] [data-geo-hit]', (e, [fx, fy]) => {
                    e.scrollIntoView({block: 'center'}); let sc = e.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
                    document.querySelectorAll('#toast-region > *').forEach(x => x.remove());
                    const b = sc ? sc.getBoundingClientRect() : {top: 0, bottom: innerHeight}, mid = (Math.max(0, b.top) + Math.min(innerHeight, b.bottom)) / 2;
                    const r0 = e.getBoundingClientRect(), dy = r0.top + r0.height * fy - mid; (sc || document.scrollingElement).scrollTop += dy;
                    const r = e.getBoundingClientRect(); return {x: r.left + r.width * fx, y: r.top + r.height * fy}; }, [fx, fy]);
                const optsTab = () => p.click('[data-dg-tab="opts"]').catch(() => p.click('[data-dg-tab="settings"]'));
                await t(`les 3 vignettes dans Cartes (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType(); });
                    await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                    const tl = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})));
                    for (const lab of ['Les lignes de partage', 'Chiffre et confiance', 'Les glissements']) { const x = tl.find(y => y.text.includes(lab)); assert.ok(x, 'dans la galerie : ' + lab); assert.equal(x.group, 'Cartes'); }
                    await noSide(); await closeAll(p);
                });
                for (const k of KINDS) await t(`${k} : l’éditeur, l’exemple habillé ; réglages simples puis avancés avec ✓ · ✗ ; 📐 ; pas de défilement de côté (${label})`, async () => {
                    await openKind(k); const h = await preview(); has(h, /class="hb-phrase"/); assert.doesNotMatch(h, /\(#\d+\)|Personne #/);
                    assert.ok(await p.$('dialog.h-dg-dlg[open] [data-cx11-layout]:not([hidden])'), '📐 Améliorer dans l’atelier de mise en page');
                    await optsTab(); await p.waitForSelector('[data-opt="adv"]', {state: 'attached'});
                    assert.ok(await p.$$eval('.cx11-pc', els => els.length >= 2 && els.every(e => /✓ .+ · ✗ /.test(e.textContent))), 'les lignes ✓ · ✗');
                    assert.equal(await p.$('[data-opt="hbLoupe"]'), null, 'avancés cachés au départ'); const n0 = (await p.$$('[data-opt]')).length;
                    await p.$eval('[data-opt="adv"]', el => el.click());
                    await p.waitForSelector('[data-opt="hbLoupe"]', {state: 'attached', timeout: 15000}); assert.ok((await p.$$('[data-opt]')).length > n0 + 3, 'les réglages avancés apparaissent');
                    await p.$eval('[data-opt="adv"]', el => el.click()); await p.waitForFunction(() => !document.querySelector('[data-opt="hbLoupe"]'), null, {timeout: 15000});
                    await noSide();
                });
                await t(`🌫 un clic sur une zone montre ses chiffres ; ailleurs, « Ce lieu » (${label})`, async () => {
                    await openKind('alphamap');
                    // la zone a son info-bulle : la 💬 bulle des diagrammes (heritage-diagram-bulle.js) la montre au clic ; ailleurs sur la carte, « 📌 Ce lieu »
                    const c = await p.evaluate(() => { const z = [...document.querySelectorAll('[data-dg-preview] .cx11-az')].sort((a, b) => Number(b.dataset.cxN) - Number(a.dataset.cxN))[0]; z.scrollIntoView({block: 'center'}); const r = z.getBoundingClientRect();
                        for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const x = r.left + r.width * i / 10, y = r.top + r.height * j / 10; if (document.elementFromPoint(x, y) === z) return {x, y, n: z.dataset.cxN}; } return null; });
                    assert.ok(c, 'un point dans la zone'); await p.mouse.click(c.x, c.y); await p.waitForSelector('.h-bl');
                    const txt = await p.$eval('.h-bl', e => e.textContent); assert.match(txt, new RegExp(`\\d+ % · ${c.n} personnes`), txt);
                    await p.evaluate(() => document.querySelectorAll('.h-bl').forEach(x => x.remove()));
                    const ps = await p.$$eval('[data-dg-preview] .cx11-az', els => els.map(e => e.dataset.cxN));
                    const pt = await mapPoint(.04, .04); await p.mouse.click(pt.x, pt.y); await p.waitForSelector('.hb-pop');
                    assert.match(await p.$eval('.hb-pop', e => e.textContent), /Ce lieu/); assert.ok(ps.length >= 5);
                    await p.evaluate(() => document.querySelector('.hb-pop')?.remove()); await noSide();
                });
                await t(`➗ siècle par siècle : ▶ et le curseur des siècles (${label})`, async () => {
                    await openKind('splitlines'); await optsTab(); await p.waitForSelector('[data-opt="bySiecle"]', {state: 'attached'});
                    await p.$eval('[data-opt="bySiecle"]', el => el.click());
                    await p.waitForSelector('.cx11-anim [data-cx-play]', {timeout: 20000});
                    await p.$eval('.cx11-anim [data-cx-cent]', el => { el.value = '0'; el.dispatchEvent(new Event('input', {bubbles: true})); });
                    await p.waitForFunction(() => /data-cx-at="1600"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 20000});
                    await p.click('.cx11-anim [data-cx-play]'); await p.waitForFunction(() => /data-cx-at="1700"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 20000});
                    await p.click('.cx11-anim [data-cx-play]'); await noSide();
                });
                await t(`mode consultation : « Depuis l’app » sans vivant ni fiche confidentielle, le clic ne change rien, pas de 📐 (${label})`, async () => {
                    await p.evaluate(() => document.body.classList.add('is-kiosk'));
                    for (const k of ['splitlines', 'shiftmap', 'alphamap']) {
                        await openKind(k); await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]');
                        const before = await preview(); await p.click('[data-cq-go]');
                        await p.waitForFunction(b => { const h = document.querySelector('[data-dg-preview]')?.innerHTML || ''; return h !== b && /data-cx-kind/.test(h) && !/data-geo-wait/.test(h); }, before, {timeout: 30000});
                        const h = await preview(); assert.doesNotMatch(h, SECRET, k); assert.doesNotMatch(h, /Personne #|\(#\d+\)/);
                        if (k === 'splitlines') { assert.equal(attr(h, 'data-cx-n'), '14', 'les 14 événements situés de la base, sans la vivante ni la fiche confidentielle'); has(h, /La moitié de la famille vivait au sud/); }
                        if (k === 'shiftmap') has(h, /data-cx-empty="1"|data-cx-arrow|cx11-arrow/, 'trop peu : un message honnête');
                        assert.equal(await p.$('dialog.h-dg-dlg[open] [data-cx11-layout]:not([hidden])'), null, 'pas de 📐 en consultation');
                    }
                    await openKind('shiftmap'); const pt = await mapPoint(.5, .4);
                    await p.mouse.click(pt.x, pt.y); await p.waitForSelector('.hb-pop');
                    const pop = await p.$eval('.hb-pop', e => e.textContent.replace(/\s+/g, ' ')), m = /: (\d+) événements?[^:]*: (\d+) événements?.*Écart : ([+−±])(\d+)/.exec(pop);
                    if (m) { const d = Number(m[2]) - Number(m[1]); assert.equal(m[3], d > 0 ? '+' : d < 0 ? '−' : '±', pop); assert.equal(Number(m[4]), Math.abs(d), pop); } else assert.match(pop, /Aucun événement de la famille ici/, pop);
                    assert.ok(await p.$eval('.hb-pop [data-hb-act="loupe"]', b => b.disabled), 'loupe éteinte'); assert.ok(await p.$eval('.hb-pop [data-hb-act="pin"]', b => b.disabled), 'classement éteint');
                    await p.evaluate(() => { document.body.classList.remove('is-kiosk'); document.querySelector('.hb-pop')?.remove(); }); await closeAll(p); await noSide();
                });
                await t(`export : chaque sorte en SVG valide qui s’ouvre comme une image (${label})`, async () => {
                    const bad = await p.evaluate(async ks => { const R = window.LCNDA_EXT.diagramRender, out = [];
                        for (const k of ks) { const sp = {kind: k, ...R.KINDS[k].sample()}; sp.o = {...sp.o, hbPoster: true}; const svg = R.svg(await R.KINDS[k].resolve(sp), 1000);
                            if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push(k + ' XML');
                            if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push(k + ' image'); }
                        return out; }, KINDS);
                    assert.deepEqual(bad, []);
                    assert.ok(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('genealogie-cartes-plus11') || '{}')).length >= 2), 'réglages d’allure gardés');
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
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Cartes complexes (vague 11) : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
