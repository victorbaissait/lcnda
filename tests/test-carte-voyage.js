'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧭 « Carte de voyage » (assets/js/heritage-diagram-voyage.js, lib/carte_voyage.php) :   node tests/test-carte-voyage.js
 *    (captures : SHOTS=dossier node tests/test-carte-voyage.js)
 *  1. Bac à sable (vm) : deux trajets de couleurs différentes avec leurs flèches, un symbole par sorte d'étape (⚓ ★ ▲ ✝ ⌂),
 *     les points de passage sans étiquette, le fond de carte choisi (data-map-bg), la légende (et sa place), le cartouche, les mers,
 *     l'encart, le nom actuel entre parenthèses, la date en italique, la lecture ▶ (Carte qui raconte), les sortes devinées des
 *     événements, une trace GPS, textes traduits (carte-voyage.tsv, 8 colonnes), rien en ligne, jamais « #id » ;
 *  2. serveur (base neuve, familles inventées MAZAUD, LACOMBE) : les voyages d'une ou deux personnes, jamais une personne vivante
 *     ni une fiche confidentielle (ni son nom, ni ses lieux, ni ceux du couple), la tournée ; un GET n'écrit rien ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px et à 390 px en sombre : la vignette dans Cartes, l'exemple, « Fond de carte »
 *     qui change le fond, « ⚙️ Réglages avancés ▸ », « Depuis l'app » (une personne, deux personnes), 📐 atelier, pas de défilement
 *     de côté, aucune erreur dans la console ; en mode consultation : ni vivant ni fiche confidentielle, pas d'atelier.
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
const J = x => JSON.parse(JSON.stringify(x)); // les objets du bac à sable viennent d'un autre « royaume »
const has = (svg, re, msg) => assert.ok(re.test(svg), (msg || '') + ' — attendu ' + re);
const all = (svg, re) => [...svg.matchAll(re)].map(m => m[1]);
const SECRET = /Claire MAZAUD|Paul DURAND|Valombre-Secret|Le Mas Caché/;

/* ═════ 1. Bac à sable ═════ */
const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, Intl, Math, JSON, DataView, Uint8Array, URL,
    fetch: async url => { if (/^https?:/i.test(String(url))) throw new Error('en ligne : ' + url); try { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; } catch (_) { return {ok: false}; } }};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js', 'heritage-diagram-voyage.js'])
    vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, K = R.KINDS, V = ext.diagramVoyage;
const draw = async (spec, W = 900) => R.svg(await K.voyagemap.resolve({kind: 'voyagemap', ...J(spec)}), W);
/** sans le groupe <g class="cls"> (l'encart redessine les trajets en petit, la légende ses symboles) */
const stripG = (svg, cls) => { const i = svg.indexOf(`<g class="${cls}"`); if (i < 0) return svg; let d = 0, k = i;
    for (const m of svg.slice(i).matchAll(/<g[\s>]|<\/g>/g)) { d += m[0] === '</g>' ? -1 : 1; if (!d) { k = i + m.index + 4; break; } } return svg.slice(0, i) + svg.slice(k); };
const main = svg => stripG(stripG(svg, 'cv-inset'), 'cv-legend');
const stopSyms = svg => all(main(svg), /<g class="cv-stop"[^>]*>(?:<title>[^<]*<\/title>)?<text class="cv-sym" data-cv-type="(\w+)"/g);
const routeGroups = svg => [...main(svg).matchAll(/<g class="cv-route" data-cv-route="(\d+)" data-cv-color="([^"]+)">([\s\S]*?)<\/g>/g)].map(m => ({i: m[1], color: m[2], body: m[3]}));
const labels = svg => all(svg, /<g class="cv-label">([\s\S]*?)<\/g>/g).map(x => x.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
/** un petit voyage inventé, une étape par sorte, chacune dans un lieu bien à part (France, Espagne, Italie) */
const ROW = (trajet, date, place, type, now = '') => ({trajet, date, place, now, type, note: ''});
const MINI = {o: {mapTitle: 'Petit tour', mapDates: '1860 – 1870', inset: 'none'}, places: {}, rows: [
    ROW('Jean', '1860', 'Brest 48.39, -4.49', 'depart'), ROW('Jean', '', '45.5, -6', 'way'), ROW('Jean', '1862', 'Bilbao 43.26, -2.93', 'escale'),
    ROW('Jean', '1864', 'Saragosse 41.65, -0.88', 'passage'), ROW('Jean', '1870', 'Marseille 43.3, 5.37', 'deces'),
    ROW('Marie', '1861', 'Lille 50.63, 3.06', 'depart'), ROW('Marie', '1866', 'Turin 45.07, 7.69', 'install', 'Torino')]};

const sandbox = async () => {
    await t('l’exemple : deux trajets (MAZAUD, LACOMBE) de couleurs différentes, chacun avec ses flèches de sens', async () => {
        const svg = await draw(K.voyagemap.sample());
        has(svg, /data-cv-routes="2"/); assert.doesNotMatch(svg, /Dessin impossible/);
        const g = routeGroups(svg); assert.equal(g.length, 2, 'deux trajets');
        assert.notEqual(g[0].color.toLowerCase(), g[1].color.toLowerCase(), 'deux couleurs');
        g.forEach(r => { const n = (r.body.match(/class="cv-arrow"/g) || []).length; assert.ok(n >= 2, `trajet ${r.i} : ${n} flèche(s)`); assert.ok(r.body.includes(`fill="${r.color}"`), 'flèche de la couleur du trajet'); });
        has(svg, /class="cv-cartouche"/); has(svg, /class="cv-title"[^>]*>[^<]*Le voyage de Jean MAZAUD et le retour de Marie LACOMBE/); has(svg, /class="cv-dates"[^>]*>1852 – 1856/);
        has(svg, /class="cv-sea" data-cv-sea="[^"]+"/, 'les mers sur une carte du monde'); assert.match(all(svg, /<text class="cv-sea"[^>]*>([\s\S]*?)<\/text>/g).join(' ').replace(/<[^>]+>/g, ' '), /atlantique/i);
        has(svg, /class="cv-inset"/, 'l’encart'); has(svg, /Río de la Plata/);
        has(svg, /\(Buenos Aires\)/, 'le nom actuel entre parenthèses'); has(svg, /class="cv-date"[^>]*font-style="italic"/, 'la date en italique');
        assert.ok(!/<image[^>]*href="(?!data:)/.test(svg), 'aucune image en ligne'); assert.doesNotMatch(svg, /Personne #|#\d+\)/);
    });
    await t('les couleurs choisies (rc1, rc2) et les flèches éteintes ou seulement à l’arrivée', async () => {
        const s = K.voyagemap.sample(), svg = await draw({...s, o: {...s.o, rc1: '#123456', rc2: '#abcdef'}});
        assert.deepEqual(routeGroups(svg).map(r => r.color.toLowerCase()), ['#123456', '#abcdef']);
        const none = await draw({...s, o: {...s.o, arrows: 'none'}}), end = await draw({...s, o: {...s.o, arrows: 'end'}});
        assert.equal(routeGroups(none).reduce((n, r) => n + (r.body.match(/class="cv-arrow"/g) || []).length, 0), 0, 'sans flèches');
        assert.deepEqual(routeGroups(end).map(r => (r.body.match(/class="cv-arrow"/g) || []).length), [1, 1], 'une flèche par trajet, à l’arrivée');
    });
    let mini = '';
    await t('un symbole par sorte d’étape (⚓ départ, ★ escale, ▲ passage, ✝ décès, ⌂ installation), aucun pour un point de passage', async () => {
        const svg = mini = await draw(MINI);
        const want = MINI.rows.filter(r => r.type !== 'way').map(r => r.type).sort();
        const types = stopSyms(svg).sort(); assert.deepEqual(types, want, 'exactement un symbole par étape, de sa sorte');
        const glyph = Object.fromEntries(all(main(svg), /<text class="cv-sym" data-cv-type="(\w+"[^>]*>[^<]*)</g).map(x => [x.split('"')[0], x.split('>').pop()]));
        assert.equal(glyph.depart.replace('\uFE0E', ''), '⚓'); assert.equal(glyph.escale, '★'); assert.equal(glyph.passage, '▲'); assert.equal(glyph.deces, '✝'); assert.equal(glyph.install, '⌂');
        assert.equal(V.typeOf('Point de passage sans arrêt'), 'way'); assert.equal(V.typeOf('✝'), 'deces'); assert.equal(V.typeOf('escale'), 'escale');
    });
    await t('le point de passage : pas d’étiquette, pas de symbole, mais la ligne passe par lui (courbe)', async () => {
        const L = labels(mini); assert.equal(L.length, 6, 'six étiquettes pour six étapes : ' + L.join(' | '));
        assert.ok(L.every(x => !/45\.5|-6/.test(x)), 'aucun nom pour le point de passage');
        assert.ok(L.some(x => /Turin \(Torino\)/.test(x)), 'ancien nom (nom actuel) : ' + L.join(' | '));
        const noWay = await draw({...MINI, rows: MINI.rows.filter(r => r.type !== 'way')});
        const p = svg => (routeGroups(svg)[0].body.match(/<path d="([^"]+)"/) || [])[1];
        assert.notEqual(p(mini), p(noWay), 'le trait se plie au point de passage');
    });
    await t('« Fond de carte » : la liste vient des fonds de l’app (pas écrite en dur) et change le fond (data-map-bg)', async () => {
        const opt = K.voyagemap.options.find(x => x.k === 'mapBg'); assert.ok(opt, 'réglage mapBg'); assert.equal(typeof opt.groups, 'function');
        const groups = J(opt.groups({o: {}})), values = groups.flatMap(g => g[1].map(c => c[0]));
        const menu = J(ext.diagramFondCarte.menu({})).flatMap(g => g[1].map(c => c[0])); assert.deepEqual(values, menu, 'le même menu que les fonds de l’app');
        for (const v of ['paper', 'night', 'borders']) assert.ok(values.includes(v), v); assert.ok(values.some(v => v.startsWith('tile:')), 'des fonds en tuiles');
        const a = await draw(MINI), b = await draw({...MINI, o: {...MINI.o, mapBg: 'paper'}}), c = await draw({...MINI, o: {...MINI.o, mapBg: 'night'}});
        const bg = s => (s.match(/data-map-bg="([^"]+)"/) || [])[1] || '';
        assert.equal(bg(b), 'paper'); assert.equal(bg(c), 'night'); assert.notEqual(bg(a), 'paper'); assert.notEqual(b, c);
        has(b, /class="cv-attr"[^>]*>[^<]*↗/, 'la source du fond ↗');
        assert.ok(K.voyagemap.options.some(x => x.type === 'html' && /✓[\s\S]*·[\s\S]*✗/.test(String(typeof x.html === 'function' ? x.html({o: {}}) : x.html))), 'une ligne « ✓ avantage · ✗ inconvénient »');
    });
    await t('la légende : les trajets et les symboles utilisés, à sa place (ou rien)', async () => {
        const leg = (mini.match(/<g class="cv-legend"[\s\S]*?<\/g><\/g>/) || [''])[0] || mini; has(mini, /class="cv-legend"/);
        assert.equal((mini.match(/data-cv-leg="route"/g) || []).length, 2, 'deux trajets dans la légende');
        for (const ty of ['depart', 'escale', 'passage', 'deces', 'install']) has(leg, new RegExp(`data-cv-leg="${ty}"`), ty);
        assert.doesNotMatch(mini, /data-cv-leg="way"/);
        const pos = async p => { const s = await draw({...MINI, o: {...MINI.o, legendPos: p}}); return (s.match(/class="cv-legend"[^>]*data-cv-pos="([^"]+)"/) || [])[1] || (/class="cv-legend"/.test(s) ? '?' : 'none'); };
        assert.equal(await pos('none'), 'none'); assert.notEqual(await pos('tr'), 'none');
    });
    await t('▶ la lecture étape par étape : la même barre que la Carte qui raconte (data-c2-story)', async () => {
        const s = await draw({...MINI, o: {...MINI.o, anim: true, step: 1}}); has(s, /data-c2-story="[^"]+"/); has(s, /data-c2-n="6"/); has(s, /data-c2-cur="1"/);
        assert.doesNotMatch(await draw(MINI), /data-c2-story/);
    });
    await t('à 390 px : tout tient (cartouche, légende, encart sous la carte), rien ne déborde', async () => {
        const s = await draw(K.voyagemap.sample(), 390), vb = (s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) || []).slice(1).map(Number);
        assert.equal(vb[0], 390); has(s, /class="cv-cartouche"/); has(s, /class="cv-legend"/); has(s, /class="cv-inset"/);
        const xs = all(s, /<text class="cv-(?:title|dates)"[^>]* x="([\d.-]+)"/g).map(Number); assert.ok(xs.every(x => x >= 0 && x <= 390), 'le titre dans le cadre');
    });
    await t('« Depuis l’app » : les sortes devinées des événements, les étapes en double fusionnées, une trace GPS', () => {
        assert.equal(V.guessType({tag: 'BIRT'}, true), 'depart'); assert.equal(V.guessType({tag: 'RESI'}, false), 'install'); assert.equal(V.guessType({tag: 'DEAT'}, false), 'deces');
        assert.equal(V.guessType({tag: 'EMIG'}, false), 'depart'); assert.equal(V.guessType({tag: '', kind: 'Service militaire'}, false), 'passage'); assert.equal(V.guessType({tag: 'MARR'}, false), 'escale');
        const places = {}, rows = J(V.fromRoute({name: 'Jean MAZAUD', steps: [{tag: 'BIRT', kind: 'Naissance', place: 'Naves', lat: 45.31, lon: 1.75, date: '1850'}, {tag: 'RESI', kind: 'Résidence', place: 'Naves', lat: 45.31, lon: 1.75, date: '1860'},
            {tag: 'EMIG', kind: 'Émigration', place: 'Buenos-Ayres', now: 'Buenos Aires', lat: -34.6, lon: -58.4, date: '1872'}, {tag: 'DEAT', kind: 'Décès', place: 'Buenos-Ayres', now: 'Buenos Aires', lat: -34.6, lon: -58.4, date: '1890'}, {tag: 'BURI', place: 'Nulle part', lat: null, lon: null}]}, places));
        assert.deepEqual(rows.map(r => [r.place, r.type, r.now]), [['Naves', 'depart', ''], ['Buenos-Ayres', 'deces', 'Buenos Aires']], 'fusion des étapes au même lieu, sans lieu placé : sautée');
        assert.ok(places.naves && places['buenos ayres'], 'les positions gardées');
        const g = J(V.fromGps({tracks: [{name: 'Rando', segs: [Array.from({length: 200}, (_, i) => [2 + i / 1000, 45 + i / 1000, 0, 0])]}], wpts: [{name: 'Col', lon: 2.1, lat: 45.1}]}, 'rando'));
        assert.equal(g[0].type, 'depart'); assert.equal(g[g.length - 1].type, 'escale'); assert.ok(g.length <= 45, 'allégée : ' + g.length);
        assert.ok(g.some(r => r.type === 'escale' && /^Col /.test(r.place)), 'le repère nommé devient une escale'); assert.ok(g.filter(r => r.type === 'way').length > 10, 'le reste : points de passage');
    });
    await t('rangé dans Cartes, réglages simples puis « ⚙️ Réglages avancés ▸ », textes traduits (carte-voyage.tsv, 8 colonnes), rien en ligne, chargé par index.php', () => {
        assert.equal(K.voyagemap.group, 'Cartes'); assert.equal(K.voyagemap.icon, '🧭');
        const ks = K.voyagemap.options.map(x => x.k), adv = ks.indexOf('adv'); assert.ok(adv > 0, 'Réglages avancés');
        for (const k of ['mapTitle', 'mapDates', 'mapBg', 'inset']) assert.ok(ks.indexOf(k) >= 0 && ks.indexOf(k) < adv, k + ' : simple');
        for (const k of ['arrows', 'labelSize', 'legendPos', 'titleFont', 'anim']) assert.ok(ks.indexOf(k) > adv, k + ' : avancé');
        const tsv = src('assets/i18n/src/carte-voyage.tsv').split('\n').filter(l => l && !l.startsWith('#')); assert.ok(tsv.length > 80);
        assert.equal(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl'); tsv.forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 50)));
        const en = JSON.parse(src('assets/i18n/en.json')), de = JSON.parse(src('assets/i18n/de.json'));
        for (const s of ['Carte de voyage (trajets, escales, façon carte ancienne)', 'Escale', 'Point de passage sans arrêt', 'Encart zoomé', 'Flèches de sens', 'Prendre ces trajets', 'Océan Atlantique Nord'])
            assert.ok((en[s] || en['=' + s]) && (de[s] || de['=' + s]), 'traduit : ' + s);
        const js = src('assets/js/heritage-diagram-voyage.js'), php = src('lib/carte_voyage.php');
        assert.doesNotMatch(js, /fetch\(\s*['"`]https?:|XMLHttpRequest|sendBeacon|method:\s*['"]POST/); assert.doesNotMatch(js, /\bconfirm\(|\bprompt\(|\balert\(/);
        assert.doesNotMatch(js, /Personne #|(?<!url\(|href=")#\$\{[^}]*\bid\b/); assert.doesNotMatch(php, /curl_|file_get_contents\(\s*['"]https?:|INSERT |UPDATE |DELETE /);
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-voyage\.js\?v=\d+/); assert.ok(idx.indexOf('heritage-diagram-voyage.js') > idx.indexOf('heritage-diagram-cartes-plus2.js'));
        assert.match(src('api.php'), /'carte_voyage' =>/); assert.match(src('lib/verrou.php'), /'voyagemap'/); assert.match(src('assets/js/app-verrou.js'), /map_voyagemap:/);
        const faq = src('assets/js/heritage-more.js'); assert.match(faq, /Comment dessiner le voyage d’un ancêtre sur une carte ancienne/);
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
$pdo->exec("INSERT INTO places(id,name,state,country,latitude,longitude) VALUES
 (1,'Bordeaux','Gironde','France',44.84,-0.58),(2,'Buenos Aires','','Argentine',-34.6,-58.4),(3,'Montevideo','','Uruguay',-34.9,-56.2),(4,'Le Havre','Seine-Maritime','France',49.49,0.1),
 (5,'Le Mas Caché','Corrèze','France',45.10,2.30),(6,'Valombre-Secret','Corrèze','France',45.00,1.50),(7,'Funchal','Madère','Portugal',32.65,-16.9)");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Marie','LACOMBE','female','deceased',0,0],[20,'Claire','MAZAUD','female','living',0,0],[21,'Paul','DURAND','male','deceased',0,1]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,1,20)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?,?)');
$emig = $t('EMIG') ?: $t('RESI');
$E = [[1,'person',1,null,'BIRT','1830',1830,'1830',1],[2,'person',1,null,$emig,'3 mars 1852',1852,'1852-03-03',7],[3,'person',1,null,'RESI','1853',1853,'1853',2],[4,'family',null,1,'MARR','1854',1854,'1854',3],
  [5,'person',1,null,'DEAT','1855',1855,'1855',2],[6,'person',2,null,'BIRT','1832',1832,'1832',3],[7,'person',2,null,'RESI','1856',1856,'1856',4],
  [8,'family',null,2,'MARR','1870',1870,'1870',5],[9,'person',20,null,'RESI','2010',2010,'2010',5],[10,'person',21,null,'BIRT','1850',1850,'1850',6]];
foreach ($E as $r) { if (!is_int($r[4])) { $r[4] = $t($r[4]); } $ev->execute($r); }
$fp = in_array('former_place_name', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true);
if ($fp) { $pdo->exec("UPDATE events SET former_place_name='Buenos-Ayres' WHERE id=3"); }
echo 'ok', $fp ? ' fp' : '';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(process.env.CV_TMP || os.tmpdir(), 'lcnda-cv-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    let proc = null;
    try {
        const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
        const hasFormer = String(seed.stdout).includes('fp');
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const api = async (a, q) => { const r = await fetch(`${base}api.php?action=${a}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}}); return {status: r.status, ...(await r.json())}; };
        const dbFile = path.join(dir, 'genealogy.sqlite'), sum = () => fs.statSync(dbFile).mtimeMs + ':' + fs.statSync(dbFile).size;
        await t('serveur : les voyages de deux personnes, dans l’ordre, avec le nom de l’époque et le nom actuel', async () => {
            const before = sum(), r = await api('carte_voyage', {what: 'person', ids: '1,2'});
            assert.equal(r.status, 200, JSON.stringify(r)); assert.deepEqual(r.routes.map(x => x.name), ['Jean MAZAUD', 'Marie LACOMBE']); assert.equal(r.skipped, 0);
            const j = r.routes[0].steps; assert.deepEqual(j.map(s => s.tag).filter(x => x !== 'EMIG' && x !== 'RESI'), ['BIRT', 'MARR', 'DEAT']); assert.equal(j[0].place, 'Bordeaux');
            assert.ok(j.every(s => Number.isFinite(s.lat) && Number.isFinite(s.lon)));
            if (hasFormer) { const ba = j.find(s => s.year === 1853); assert.equal(ba.place, 'Buenos-Ayres'); assert.equal(ba.now, 'Buenos Aires'); }
            assert.doesNotMatch(JSON.stringify(r), SECRET, 'ni le lieu du couple avec une personne vivante'); assert.equal(sum(), before, 'un GET n’écrit rien');
        });
        await t('serveur : jamais une personne vivante ni une fiche confidentielle (ni son nom, ni ses lieux)', async () => {
            for (const ids of ['20', '21', '20,21']) { const r = await api('carte_voyage', {what: 'person', ids}); assert.deepEqual(r.routes, []); assert.equal(r.skipped, ids.split(',').length); assert.doesNotMatch(JSON.stringify(r), SECRET); }
            const m = await api('carte_voyage', {what: 'person', ids: '1,21'}); assert.equal(m.routes.length, 1); assert.equal(m.skipped, 1); assert.doesNotMatch(JSON.stringify(m), SECRET);
            const bad = await api('carte_voyage', {what: 'places', person: 20}); assert.equal(bad.status, 422); assert.doesNotMatch(JSON.stringify(bad), SECRET);
            const tour = await api('carte_voyage', {what: 'places', person: 1, gens: 3}); assert.ok(tour.places.length >= 3); assert.equal(tour.root, 'Jean MAZAUD'); assert.doesNotMatch(JSON.stringify(tour), SECRET);
            assert.deepEqual((await api('carte_voyage', {what: 'person', ids: 'abc'})).routes.map(x => x.name), ['Jean MAZAUD'], 'rien de lisible : la personne de départ');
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
                p.on('dialog', d => { errors.push('boîte du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramVoyage && window.LCNDA_EXT?.openDiagramEditor, null, {timeout: 40000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
                const preview = () => p.$eval('[data-dg-preview]', e => e.innerHTML);
                /** l'onglet « Depuis l'app » (les bulles d'info, à 390 px, peuvent couvrir les onglets : on les ferme d'abord) */
                const openApp = async () => { await p.evaluate(() => document.querySelectorAll('#toast-region > *').forEach(x => x.remove()));
                    await p.waitForFunction(() => !document.querySelector('[data-dg-preview] [data-geo-wait]'), null, {timeout: 30000}).catch(() => {});
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cv-src]', {timeout: 30000}); };
                // « Prendre ces trajets » : l'app lit la base, revient toute seule à l'onglet « Données », puis refait le dessin (on attend le NOUVEAU dessin, pas celui d'avant)
                const take = async () => { await p.evaluate(() => { const s = document.querySelector('[data-dg-preview] svg'); if (s) s.dataset.avant = '1'; }); await p.click('.cv-app [data-cq-go]');
                    await p.waitForSelector('[data-dg-tab="data"].is-active', {timeout: 30000}).catch(async () => { throw new Error('« Prendre ces trajets » : ' + await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent)); });
                    await p.waitForFunction(() => document.querySelector('[data-dg-preview] svg') && !document.querySelector('[data-dg-preview] svg[data-avant]'), null, {timeout: 30000}); };
                const waitPreview = re => p.waitForFunction(src => new RegExp(src).test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), re.source, {timeout: 30000});
                await t(`la vignette « 🧭 Carte de voyage » dans Cartes (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType(); });
                    await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                    await p.waitForSelector('.h-dg-gallery[data-dg-ready]', {state: 'attached', timeout: 30000});
                    await p.waitForFunction(() => !document.querySelector('dialog.h-dg-gallery [data-geo-wait]'), null, {timeout: 40000});
                    const tl = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, map: !!e.querySelector('svg [data-cv-map]'), group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})).find(x => x.text.includes('Carte de voyage')));
                    assert.ok(tl, 'dans la galerie'); assert.ok(tl.map, 'vignette dessinée'); assert.equal(tl.group, 'Cartes'); await noSide(); await closeAll(p);
                });
                await t(`l’exemple, puis « Fond de carte » qui change le fond, « ⚙️ Réglages avancés ▸ », 📐 atelier (${label})`, async () => {
                    await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'voyagemap'}); });
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-cv-map]', {timeout: 40000, state: 'attached'});
                    let h = await preview(); has(h, /data-cv-routes="2"/); has(h, /class="cv-legend"/); has(h, /class="cv-cartouche"/); has(h, /class="cv-arrow"/);
                    await noSide(); await shot(p, `voyage-exemple-${tag}`);
                    await p.click('[data-dg-tab="opts"]').catch(() => p.click('[data-dg-tab="settings"]'));
                    await p.waitForSelector('[data-opt="mapBg"]', {state: 'attached', timeout: 15000});
                    const vals = await p.$$eval('[data-opt="mapBg"] option', x => x.map(o => o.value)); assert.ok(vals.includes('paper') && vals.some(v => v.startsWith('tile:')), 'les fonds de l’app : ' + vals.length);
                    assert.ok(await p.$('.cv-pro'), 'une ligne ✓ · ✗');
                    await p.selectOption('[data-opt="mapBg"]', 'paper'); await waitPreview(/data-map-bg="paper"/);
                    await p.selectOption('[data-opt="mapBg"]', 'night'); await waitPreview(/data-map-bg="night"/);
                    await p.selectOption('[data-opt="mapBg"]', ''); await waitPreview(/data-cv-map/);
                    const arr0 = await p.$('[data-opt="arrows"]'); assert.ok(!arr0 || await arr0.isHidden(), 'les réglages avancés cachés au départ');
                    const advSel = '[data-opt="adv"]'; const advEl = await p.$(advSel);
                    assert.ok(advEl, '« ⚙️ Réglages avancés ▸ »'); // la case redessine le panneau : cochée comme le ferait un clic
                    await p.$eval(advSel, e => { e.checked = true; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); });
                    await p.waitForSelector('[data-opt="arrows"]', {state: 'visible', timeout: 10000});
                    await p.selectOption('[data-opt="arrows"]', 'end'); await p.waitForFunction(() => (document.querySelector('[data-dg-preview]')?.innerHTML.match(/class="cv-arrow"/g) || []).length <= 6, null, {timeout: 20000});
                    h = await preview(); assert.ok((h.match(/class="cv-arrow"/g) || []).length >= 2, 'une flèche à l’arrivée de chaque trajet');
                    assert.ok(await p.$('[data-cv-layout]'), '📐 Améliorer dans l’atelier de mise en page'); await noSide(); await shot(p, `voyage-reglages-${tag}`);
                });
                await t(`« Depuis l’app » : une personne, puis deux personnes ; jamais une personne vivante (${label})`, async () => {
                    await openApp();
                    assert.deepEqual(await p.$$eval('[data-cv-src]', x => x.map(e => e.value)), ['one', 'two', 'tour', 'gps', 'hand']);
                    await take(); // la personne de départ : Jean MAZAUD
                    await waitPreview(/data-cv-routes="1"/).catch(async () => { throw new Error('une personne : ' + await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent)); });
                    let h = await preview(); has(h, /Les voyages de Jean MAZAUD/); has(h, /Bordeaux/); has(h, /data-cv-type="deces"/); assert.doesNotMatch(h, SECRET);
                    await openApp(); await p.check('[data-cv-src][value="two"]');
                    const put = (name, id) => p.evaluate(([name, id]) => { const pk = document.querySelector(`[data-cq-pk="${name}"] .pk`); window.LCNDA_PICKER.pickerSet(pk, id); }, [name, id]);
                    await put('cvp2a', 1); await put('cvp2b', 20); await take();
                    await waitPreview(/data-cv-routes="1"/); // la personne vivante ne vient pas : un seul trajet, celui de Jean
                    assert.doesNotMatch(await preview(), SECRET, 'la personne vivante ne vient pas');
                    await openApp(); await p.check('[data-cv-src][value="two"]');
                    await put('cvp2a', 1); await put('cvp2b', 2); await take(); await waitPreview(/data-cv-routes="2"/);
                    await waitPreview(/class="cv-dates"[^>]*>1830 – 1856/).catch(() => {}); // (le dessin définitif : un premier peut venir avant tous les lieux)
                    h = await preview(); has(h, /Les voyages de Jean MAZAUD et de Marie LACOMBE/); has(h, /class="cv-dates"[^>]*>1830 – 1856/, 'les années calculées, lu : « ' + (h.match(/class="cv-dates"[^>]*>([^<]*)/)?.[1] ?? 'aucune') + ' »'); assert.doesNotMatch(h, SECRET); assert.doesNotMatch(h, /Personne #/);
                    await noSide(); await shot(p, `voyage-deux-${tag}`);
                });
                await t(`export : SVG valide qui s’ouvre comme une image (${label})`, async () => {
                    const bad = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, sp = {kind: 'voyagemap', ...R.KINDS.voyagemap.sample()}, out = [];
                        const svg = R.svg(await R.KINDS.voyagemap.resolve(sp), 1200);
                        if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push('XML');
                        if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push('image');
                        return out; });
                    assert.deepEqual(bad, []); await closeAll(p);
                });
                await t(`aucune erreur dans la console (${label})`, () => { assert.deepEqual(errors, []); });
                await ctx.close();
            }
            await t('mode consultation : le serveur ne donne ni vivant ni fiche confidentielle ; pas d’atelier', async () => {
                const ctx = await browser.newContext({viewport: {width: 390, height: 844}}), p = await ctx.newPage(), errors = [];
                p.on('pageerror', e => errors.push(e.message)); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
                await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.diagramVoyage, null, {timeout: 40000});
                const post = (a, b) => p.evaluate(async ([a, b]) => (await fetch('api.php?action=' + a, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: JSON.stringify({...b, csrf: window.LCNDA_APP.state.csrf})})).json(), [a, b]);
                assert.ok(!(await post('kiosk_enter', {password: '1234'})).error);
                try {
                    await p.reload(); await p.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.diagramVoyage, null, {timeout: 40000});
                    const get = q => p.evaluate(async q => (await fetch('api.php?action=carte_voyage&' + q)).json(), q);
                    const r = await get('what=person&ids=1,21'); assert.equal(r.routes.length, 1); assert.equal(r.skipped, 1); assert.doesNotMatch(JSON.stringify(r), SECRET);
                    const r2 = await get('what=person&ids=20'); assert.deepEqual(r2.routes, []); assert.equal(r2.skipped, 1);
                    assert.doesNotMatch(JSON.stringify(await get('what=places&person=1&gens=3')), SECRET);
                    await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'voyagemap'}); });
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-cv-map]', {timeout: 40000, state: 'attached'});
                    assert.equal(await p.$('[data-cv-layout]'), null, 'pas d’atelier en consultation');
                    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
                } finally { await post('kiosk_exit', {password: '1234'}); }
                assert.deepEqual(errors, []); await ctx.close();
            });
        } finally { await browser.close(); }
    } finally { if (proc) proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CV_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Carte de voyage : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
