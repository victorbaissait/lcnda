'use strict';
/**
 * 🌊 Fleuves et bassins : les rivières d'OpenStreetMap, un pack par pays (tl-fleuves_osm_<pays>, ODbL 1.0) — sans Internet :
 *     node tests/test-fleuves-osm.js
 * Deux petits packs inventés (Belgique : la Meuse, l'Ourthe, un ruisseau, un canal ; Allemagne : le Rhin), au format de
 * scripts/fleuves-bassins/osm.py, servis comme la version GitHub (GENEALOGY_TEST=1 + LCNDA_TEST_GP_DIR).
 * 1. Node : le sommaire (scripts/fleuves-bassins/manifest.js : licence ODbL, attribution, pays, ruisseaux, sha256) ; le nom et le poids
 *    de chaque pays (app-grands-packs.js) ; le travail GitHub (quoi : osm, pays : toute l'Europe…, ruisseaux, max_mo) ; LICENCES.txt.
 * 2. Navigateur (Playwright, sinon partie sautée), base d'essai (noms inventés MAZAUD, LACOMBE, DURAND, VALOMBRE ; une vivante aux
 *    Pays-Bas et une fiche confidentielle en Suisse) : les pays de la famille (Belgique, Allemagne, France ; jamais les Pays-Bas ni
 *    la Suisse) ; « Ma région / un pays » : les pays de la famille d'abord, « 📦 Installer (≈ N Mo) » et « ✓ … · ✗ … », les autres
 *    repliés ; installer la Belgique puis l'Allemagne : les deux dessinés ensemble, l'attribution OpenStreetMap et ODbL sous la carte
 *    ET dans le dessin ; la famille comptée par bassin OpenStreetMap ; le calque de Carte libre ; Réglages → 📜 Crédits ; mode
 *    consultation : aucune installation proposée ; 1440 px clair et 390 px sombre sans défilement de côté ; aucune erreur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const vm = require('node:vm');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const SHOTS = process.env.SHOTS || '';

/* ── les packs inventés (format de osm.py) ── */
const line = (x0, y0, x1, y1, k = 12) => { const a = []; for (let i = 0; i <= k; i++) a.push(+(x0 + (x1 - x0) * i / k).toFixed(4), +(y0 + (y1 - y0) * i / k).toFixed(4)); return a; };
const PACKS = {
    be: {v: 1, kind: 'fleuves', scope: 'osm_be', country: 'be', built: '2026-12-20', osm: '2026-12-19T20:21:00Z', licence: 'ODbL 1.0 (Open Database License)',
        licence_url: 'https://opendatacommons.org/licenses/odbl/1-0/', attribution: '© les contributeurs d’OpenStreetMap', source: 'OpenStreetMap, extrait Geofabrik (europe/belgium) — essai',
        url: 'https://www.openstreetmap.org/copyright', streams: true, bbox: [4.4, 50.1, 6.2, 51.1],
        basins: {o0: {name: 'Meuse', km: 180}, o1: {name: 'Escaut', km: 60}, x: {name: 'Autres cours d’eau', km: 2}},
        rows: [['o0', 5, 'Meuse', [line(4.8, 50.15, 5.7, 51.05)], 'r'], ['o0', 3, 'Ourthe', [line(5.9, 50.2, 5.58, 50.62)], 'r'], ['o0', 1, '', [line(5.75, 50.3, 5.8, 50.4, 4)], 's'],
            ['o1', 3, 'Escaut', [line(4.4, 50.6, 4.5, 51.0)], 'r'], ['o1', 2, 'Canal Albert', [line(4.5, 50.9, 5.6, 50.95)], 'c'], ['x', 1, '', [line(6.1, 50.2, 6.12, 50.22, 2)], 's']]},
    de: {v: 1, kind: 'fleuves', scope: 'osm_de', country: 'de', built: '2026-12-20', licence: 'ODbL 1.0 (Open Database License)', licence_url: 'https://opendatacommons.org/licenses/odbl/1-0/',
        attribution: '© les contributeurs d’OpenStreetMap', source: 'OpenStreetMap, extrait Geofabrik (europe/germany) — essai', url: 'https://www.openstreetmap.org/copyright', streams: false, bbox: [6.5, 50.3, 7.6, 51.5],
        basins: {o0: {name: 'Rhin', km: 300}}, rows: [['o0', 5, 'Rhin', [line(7.6, 50.3, 6.6, 51.5)], 'r'], ['o0', 3, 'Sieg', [line(7.5, 50.85, 7.05, 50.78)], 'r']]},
};
const gz = j => zlib.gzipSync(Buffer.from(JSON.stringify(j)));

(async () => {
    /* ═════ 1. Node ═════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fleuves-osm-')), gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir);
    for (const [cc, j] of Object.entries(PACKS)) fs.writeFileSync(path.join(gpDir, `tl-fleuves_osm_${cc}.json.gz`), gz(j));
    fs.writeFileSync(path.join(gpDir, 'telech-l-manifest.json'), JSON.stringify({version: '2026-12-01', packs: {}}));
    await t('📋 le sommaire (manifest.js) : chaque pays avec taille, sha256, licence ODbL 1.0, attribution, pays, ruisseaux, cadre', () => {
        const r = spawnSync(process.execPath, [path.join(appRoot, 'scripts/fleuves-bassins/manifest.js'), gpDir], {encoding: 'utf8'});
        assert.equal(r.status, 0, r.stderr); const m = JSON.parse(fs.readFileSync(path.join(gpDir, 'telech-l-manifest.json'), 'utf8'));
        for (const cc of ['be', 'de']) {
            const e = m.packs[`tl-fleuves_osm_${cc}`], buf = fs.readFileSync(path.join(gpDir, `tl-fleuves_osm_${cc}.json.gz`));
            assert.ok(e, cc); assert.equal(e.size, buf.length); assert.equal(e.sha256, crypto.createHash('sha256').update(buf).digest('hex'));
            assert.match(e.licence, /ODbL 1\.0/); assert.equal(e.licence_url, 'https://opendatacommons.org/licenses/odbl/1-0/'); assert.equal(e.url, 'https://www.openstreetmap.org/copyright');
            assert.match(e.attribution, /OpenStreetMap/); assert.equal(e.country, cc); assert.equal(e.bbox.length, 4);
        }
        assert.equal(m.packs['tl-fleuves_osm_be'].streams, true); assert.equal(m.packs['tl-fleuves_osm_de'].streams, false, 'sans les ruisseaux : dit');
        // un pack sans licence ODbL est refusé
        const bad = path.join(tmp, 'bad'); fs.mkdirSync(bad); fs.writeFileSync(path.join(bad, 'tl-fleuves_osm_lu.json.gz'), gz({...PACKS.be, country: 'lu', licence: 'CC0'}));
        assert.notEqual(spawnSync(process.execPath, [path.join(appRoot, 'scripts/fleuves-bassins/manifest.js'), bad], {encoding: 'utf8'}).status, 0);
    });
    await t('📦 app-grands-packs.js : chaque pays a un nom, un poids estimé, et figure dans les packs à installer', () => {
        const sb = {console, setTimeout, clearTimeout}; sb.window = sb; vm.createContext(sb);
        vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js/app-grands-packs.js'), 'utf8'), sb);
        const GP = sb.LCNDA_EXT.grandsPacks, EU = 'al ad at by be ba bg hr cy cz dk ee fo fi de gr hu is im ie it xk lv li lt lu mt md mc me nl mk no pl pt ro ru rs sk si es se ch ua gb ge am az tr'.split(' ');
        for (const cc of [...EU, 'dz', 'ma', 'tn', 'lb', 'vn', 'sn', 'mg', 'ca', 'us', 'ar', 'cl', 'mx', 'br', 'au']) {
            const id = `tl-fleuves_osm_${cc}`; assert.ok(GP.ID_RE.test(id), id); assert.ok(GP.approx(id) > 0, id); assert.match(GP.nameOf(id), /^🌊 .+ · .+ \(OpenStreetMap\)$/, id); assert.ok(GP.KNOWN.includes(id), id);
        }
        assert.ok(!GP.KNOWN.includes('tl-fleuves_osm_fr'), 'la France : BD TOPAGE'); assert.match(GP.FAMILY.licence, /ODbL 1\.0/); assert.match(GP.FAMILY.source, /OpenStreetMap/);
        assert.ok(GP.approx('tl-fleuves_osm_de') < 50e6 && GP.approx('tl-fleuves_osm_us') < 50e6, 'moins de 50 Mo');
    });
    await t('⚙️ le travail GitHub : quoi osm, la liste des pays (toute l’Europe), ruisseaux, max_mo ; un pays à la fois ; LICENCES.txt', () => {
        const y = fs.readFileSync(path.join(appRoot, '.github/workflows/fleuves-bassins.yml'), 'utf8');
        assert.match(y, /options: \[tout, fr, monde, osm\]/); assert.match(y, /ruisseaux:/); assert.match(y, /max_mo:/);
        const def = y.match(/pays:\n(?:.*\n){2}\s+default: '([a-z,]+)'/)[1].split(',');
        for (const cc of 'be ch lu it es de pt nl gb ie ca dz ma tn ar us pl at cz hu ro ua gr tr am lb vn sn mg br cl mx au al ad by ba bg hr cy dk ee fo fi is im xk lv li lt mt md mc me mk no rs sk si se ge az ru'.split(' ')) assert.ok(def.includes(cc), cc);
        assert.ok(!def.includes('fr'), 'la France : BD TOPAGE');
        assert.match(y, /download\.geofabrik\.de\/index-v1-nogeom\.json/); assert.match(y, /osmium tags-filter/); assert.match(y, /rm -f "\$P"/); assert.doesNotMatch(y, /overpass/i);
        const L = fs.readFileSync(path.join(appRoot, 'scripts/fleuves-bassins/LICENCES.txt'), 'utf8');
        assert.match(L, /ODbL\) 1\.0/); assert.match(L, /openstreetmap\.org\/copyright/); assert.match(L, /partage à\s+l'identique/);
    });

    /* ═════ 2. Navigateur ═════ */
    await t('Geofabrik ne répond pas du tout : un seul pays essaie, les suivants s’arrêtent aussitôt ; un extrait absent (404) reste « absent »', () => {
        const py = String.raw`
import importlib.util, os, sys, io, urllib.error
spec = importlib.util.spec_from_file_location('osm', sys.argv[1]); O = importlib.util.module_from_spec(spec); spec.loader.exec_module(O)
O.log = lambda *a: None; O.time.sleep = lambda s: None
vus = []
def muet(req, timeout=0): vus.append(req.full_url); raise urllib.error.URLError(OSError(101, 'Network is unreachable'))
def absent(req, timeout=0): vus.append(req.full_url); raise urllib.error.HTTPError(req.full_url, 404, 'Not Found', {}, io.BytesIO())
def geo_muet(req, timeout=0): return (muet if 'ftp5' not in req.full_url else absent)(req)
def essai(ouvre, dossier, pays):
    os.makedirs(dossier, exist_ok=True); vus.clear(); O.urllib.request.urlopen = ouvre
    try: O.download(pays, os.path.join(dossier, 'x.osm.pbf')); return 'fait'
    except Exception as e: return '%s %d' % (type(e).__name__, len(vus))
d = sys.argv[2]
print(essai(geo_muet, d + '/a', 'africa/mali'), '|', essai(geo_muet, d + '/a', 'africa/niger'), '|', essai(absent, d + '/b', 'africa/mali'), '|', essai(absent, d + '/b', 'africa/niger'))
`;
        const dossier = fs.mkdtempSync(path.join(tmp, 'geo-'));
        const r = spawnSync('python3', ['-I', '-c', py, path.join(appRoot, 'scripts/fleuves-bassins/osm.py'), dossier], {encoding: 'utf8'});
        assert.equal(r.status, 0, r.stderr.slice(-400));
        assert.equal(r.stdout.trim(), 'RuntimeError 11 | Injoignable 0 | Absent 12 | Absent 12'); // 5 essais chez Geofabrik + 6 adresses de la copie
    });

    await t('les extraits rangés en « …/nom/nom » : la Polynésie française n’est pas prise pour l’île de Clipperton (même code PF)', () => {
        const py = String.raw`
import importlib.util, sys
s = importlib.util.spec_from_file_location('osm', sys.argv[1]); O = importlib.util.module_from_spec(s); s.loader.exec_module(O)
def f(nom, iso, parent='australia-oceania'): return {'properties': {'id': nom, 'parent': parent, 'iso3166-1:alpha2': iso, 'urls': {'pbf': 'https://download.geofabrik.de/%s/%s/%s-latest.osm.pbf' % (parent, nom, nom)}}}
ix = {'features': [f('ile-de-clipperton', ['PF']), f('polynesie-francaise', ['PF']), f('new-caledonia', ['NC']), {'properties': {'id': 'fiji', 'parent': 'australia-oceania', 'iso3166-1:alpha2': ['FJ'], 'urls': {'pbf': 'https://download.geofabrik.de/australia-oceania/fiji-latest.osm.pbf'}}}]}
print(' '.join(','.join(O.extracts_for(c, ix)) for c in ('pf', 'nc', 'fj')))
`;
        const r = spawnSync('python3', ['-I', '-c', py, path.join(appRoot, 'scripts/fleuves-bassins/osm.py')], {encoding: 'utf8'});
        assert.equal(r.status, 0, r.stderr.slice(-400));
        assert.equal(r.stdout.trim(), 'australia-oceania/polynesie-francaise/polynesie-francaise australia-oceania/new-caledonia/new-caledonia australia-oceania/fiji');
    });

    const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
    if (!php || !chromium || process.argv.includes('--sans-navigateur')) { console.log('— navigateur sauté'); return finish(tmp); }
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir,
        LCNDA_FRONTIERES_DIR: path.join(tmp, 'frontieres')};
    const seed = spawnSync(php, ['-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES (1,'Liège','Liège','Belgique',50.6326,5.5797),(2,'Namur','Namur','Belgique',50.4674,4.8718),
 (3,'Cologne','Rhénanie','Allemagne',50.9375,6.9603),(4,'Tulle','Corrèze','France',45.2675,1.7711),(5,'Amsterdam','Hollande','Pays-Bas',52.3676,4.9041),(6,'Berne','Berne','Suisse',46.948,7.4474)");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Pierre','LACOMBE','male','deceased',0,0],[3,'Marie','DURAND','female','deceased',0,0],[4,'Louis','VALOMBRE','male','deceased',0,0],
    [20,'Claire','MAZAUD','female','living',0,0],[21,'Luc','DURAND','male','deceased',0,1]] as $r) { $ins->execute($r); }
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?)');
foreach ([[1,'BIRT',1850,1],[1,'DEAT',1910,1],[2,'BIRT',1820,1],[2,'DEAT',1880,2],[3,'BIRT',1825,3],[3,'DEAT',1890,3],[4,'BIRT',1830,4],[20,'BIRT',1990,5],[21,'BIRT',1850,6],[21,'DEAT',1920,6]] as [$pid,$tag,$y,$pl]) {
    $ev->execute(['person', $pid, $t($tag), (string) $y, $y, $y.'-01-01', $pl]); }
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); failed++; return finish(tmp); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch(), outside = [];
    const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png'), fullPage: false}); } };
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
    try {
        let first = true;
        for (const [label, opts] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), narrow = opts.viewport.width < 500, tag = narrow ? '390-sombre' : '1440', errors = [];
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); }); // rien d'Internet
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramFleuves && window.LCNDA_EXT?.grandsPacks && window.LCNDA_EXT?.openDiagramEditor, null, {timeout: 30000});
            if (narrow) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            // pays : remis à vide à chaque fois, car l’app garde les derniers choix (le pays de l’étape « Allemagne ») pour la carte suivante
            const openFleuves = async o => { await closeAll(p); await p.evaluate(x => { const K = window.LCNDA_EXT.diagramRender.KINDS.fleuves, s0 = {kind: 'fleuves', ...(K.sample ? K.sample() : {})};
                    s0.fam = [{name: 'Liège', lon: 5.5797, lat: 50.6326, b: 3, m: 0, d: 1}, {name: 'Namur', lon: 4.8718, lat: 50.4674, b: 0, m: 0, d: 1}, {name: 'Cologne', lon: 6.9603, lat: 50.9375, b: 1, m: 0, d: 1}]; s0.jobs = [];
                    s0.o = {...(s0.o || {}), scale: 'region', adv: true, pays: '', ...(x || {})}; window.LCNDA_EXT.openDiagramEditor(null, {spec: s0, name: 'Fleuves'}); }, o || null);
                await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg', {timeout: 20000});
                await p.waitForFunction(() => !document.querySelector('[data-dg-preview] [data-fb-wait], [data-dg-preview] [data-geo-wait]') && document.querySelector('dialog[open] [data-fb-note]'), null, {timeout: 30000}); };
            await t(`👪 les pays de la famille (serveur, base locale) : Belgique, Allemagne, France ; jamais la vivante (Pays-Bas) ni la fiche confidentielle (Suisse) (${label})`, async () => {
                const r = await p.evaluate(() => window.LCNDA_APP.api('gp_fleuves_family'));
                const cc = (r.countries || []).map(x => x.cc); assert.deepEqual(cc.slice(0, 1), ['be'], JSON.stringify(r)); assert.ok(cc.includes('de') && cc.includes('fr'), JSON.stringify(r));
                assert.ok(!cc.includes('nl') && !cc.includes('ch'), 'ni la vivante ni la fiche confidentielle : ' + JSON.stringify(r));
            });
            if (first) await t(`🗺 « Ma région / un pays » avant d’installer : les pays de la famille d’abord, 📦 Installer (≈ N Mo), ✓ · ✗, les autres repliés, OpenStreetMap ↗ et ODbL ↗ (${label})`, async () => {
                await openFleuves();
                await p.waitForSelector('dialog[open] [data-fb-osm-offer] > .fb-osm-list li', {timeout: 15000}); // les pays de la famille, lus sur la base locale
                const r = await p.evaluate(() => { const box = document.querySelector('dialog[open] [data-fb-osm-offer]'); if (!box) return null;
                    const fam = [...box.querySelectorAll(':scope > .fb-osm-list > li')].map(li => [li.dataset.fbOsmCc, li.textContent]);
                    return {fam, more: box.querySelectorAll('.fb-osm-more li').length, links: [...document.querySelectorAll('dialog[open] [data-fb-note] a')].map(a => a.href), txt: box.textContent}; });
                assert.ok(r, 'le bloc des pays'); assert.deepEqual(r.fam.map(x => x[0]).slice(0, 2), ['be', 'de'], JSON.stringify(r.fam));
                assert.match(r.fam[0][1], /📦 Installer \(≈ \d/); assert.match(r.fam[0][1], /✓ toutes les rivières du pays · ✗ fichier plus gros/);
                assert.ok(r.more > 40, `${r.more} autres pays`); assert.match(r.txt, /La France garde la BD TOPAGE/);
                assert.ok(r.links.includes('https://www.openstreetmap.org/copyright') && r.links.includes('https://opendatacommons.org/licenses/odbl/1-0/'), r.links.join(' '));
                await p.evaluate(() => { document.querySelector('dialog[open] .fb-osm-more').open = true; }); await noSide(); await shot(p, `fleuves-osm-offre-${tag}`);
                // 📦 installer la Belgique (le bouton), puis l'Allemagne
                await p.click('dialog[open] [data-fb-osm-offer] li[data-fb-osm-cc="be"] [data-gp-install]');
                await p.waitForFunction(() => window.LCNDA_EXT.grandsPacks.status(true).then(s => !!s.packs['tl-fleuves_osm_be']), null, {timeout: 30000, polling: 500});
                await p.waitForFunction(() => !document.querySelector('dialog[open] [data-gp-install][disabled]'), null, {timeout: 20000});
                for (let i = 0; i < 5; i++) { if (await p.evaluate(() => window.LCNDA_EXT.grandsPacks.install(['tl-fleuves_osm_de'], {quiet: true}))) break; await p.waitForTimeout(800); }
                const st = await p.evaluate(() => window.LCNDA_EXT.grandsPacks.status(true)); assert.ok(st.packs['tl-fleuves_osm_be'] && st.packs['tl-fleuves_osm_de'], JSON.stringify(Object.keys(st.packs)));
                assert.match(st.packs['tl-fleuves_osm_be'].licence, /ODbL/);
            });
            first = false;
            await t(`🌊 deux pays installés dessinés ensemble : Belgique + Allemagne, canaux en tirets, attribution OpenStreetMap et ODbL sous la carte et DANS le dessin (${label})`, async () => {
                await openFleuves();
                const r = await p.evaluate(() => { const pv = document.querySelector('[data-dg-preview]'), svg = pv.querySelector('svg'), g = svg.querySelector('[data-fb-osm]');
                    return {osm: g?.getAttribute('data-fb-osm'), src: svg.querySelector('[data-fb-src]')?.getAttribute('data-fb-src'), n: Number(svg.querySelector('[data-fb-rivers]')?.getAttribute('data-fb-rivers')),
                        dash: svg.querySelectorAll('.fb-rivers path[stroke-dasharray]').length, svgTxt: svg.textContent, html: pv.innerHTML, note: document.querySelector('dialog[open] [data-fb-note]').textContent,
                        installed: [...document.querySelectorAll('dialog[open] [data-fb-osm-offer] li')].filter(li => /✓ installé/.test(li.textContent)).map(li => li.dataset.fbOsmCc)}; });
                assert.equal(r.osm, 'be,de'); assert.ok(['mix', 'osm'].includes(r.src), r.src); assert.ok(r.n >= 6, `${r.n} cours d’eau`);
                assert.ok(r.dash >= 1, 'le canal en tirets');
                assert.doesNotMatch(r.html, /NaN|undefined/);
                assert.match(r.svgTxt, /© les contributeurs d’OpenStreetMap — ODbL 1\.0/, 'l’attribution dans le dessin (export, atelier)');
                assert.match(r.note, /© les contributeurs d’OpenStreetMap/); assert.match(r.note, /ODbL 1\.0/);
                assert.deepEqual(r.installed.sort(), ['be', 'de']);
                await noSide(); await shot(p, `fleuves-osm-carte-${tag}`);
            });
            await t(`👪 la famille par bassin avec les packs OpenStreetMap : Meuse (Liège, Namur), Rhin (Cologne) (${label})`, async () => {
                const r = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-dg-preview] [data-fb-basin]')].map(e => [e.getAttribute('data-fb-basin'), Number(e.getAttribute('data-fb-n'))])));
                assert.equal(r.beo0, 5, JSON.stringify(r)); assert.equal(r.deo0, 2, JSON.stringify(r));
                assert.match(await p.$eval('[data-dg-preview]', e => e.textContent), /Meuse[\s\S]*Rhin|Rhin[\s\S]*Meuse/);
            });
            await t(`🗺 un pays choisi (Allemagne) : le cadre du pays, ses rivières ; ⚙️ réglage « Pays » (${label})`, async () => {
                await openFleuves({pays: 'de'});
                const osm = await p.$eval('[data-dg-preview] [data-fb-osm]', e => e.getAttribute('data-fb-osm')); assert.match(osm, /de/);
                await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('dialog[open] select[data-opt="pays"]');
                assert.ok(await p.$$eval('dialog[open] select[data-opt="pays"] option', o => o.length) > 50); await noSide();
            });
            await t(`🖌 le calque de Carte libre : les rivières de Belgique dans le cadre, attribution OpenStreetMap (${label})`, async () => {
                const r = await p.evaluate(async () => { const fc = await window.LCNDA_EXT.diagramFleuves.clSource.load({bbox: [4.3, 50.0, 6.3, 51.2], params: {}}); return {n: fc.features.length, attr: fc.attribution, url: fc.url, lic: fc.licence}; });
                assert.ok(r.n >= 3, `${r.n} traits`); assert.match(r.attr, /OpenStreetMap/); assert.equal(r.url, 'https://www.openstreetmap.org/copyright'); assert.match(r.lic, /ODbL/);
            });
            await t(`📜 Réglages → Crédits et licences : Fleuves et bassins, OpenStreetMap ODbL 1.0, base dérivée (${label})`, async () => {
                await closeAll(p);
                await p.evaluate(() => { const A = window.LCNDA_APP; A.state.module = 'maintenance'; A.state.maintenanceTab = 'credits'; window.LCNDA_EXT.maintenance.credits(); });
                await p.waitForSelector('[data-dp-cred-fleuves]', {timeout: 20000});
                const txt = await p.$eval('[data-dp-credt]', e => e.textContent); assert.match(txt, /OpenStreetMap — rivières de chaque pays/); assert.match(txt, /base dérivée, publiée sous ODbL 1\.0/);
                await noSide();
            });
            await t(`mode consultation (invités) : aucun « 📦 Installer », aucun pays de la famille demandé (${label})`, async () => {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                try {
                    await openFleuves();
                    const r = await p.evaluate(() => ({install: document.querySelectorAll('dialog[open] [data-gp-install]').length, offer: !!document.querySelector('dialog[open] [data-fb-osm-offer]'),
                        attr: document.querySelector('dialog[open] [data-fb-note]').textContent}));
                    assert.equal(r.install, 0); assert.equal(r.offer, false); assert.match(r.attr, /OpenStreetMap/, 'l’attribution reste');
                } finally { await p.evaluate(() => document.body.classList.remove('is-kiosk')); await closeAll(p); }
            });
            await t(`aucune erreur JavaScript (${label})`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
        await t('rien n’est parti sur Internet (sauf les tuiles du fond de carte, refusées)', () => { assert.deepEqual(outside.filter(u => !/tile/i.test(u)), []); });
    } finally { await browser.close(); proc.kill(); }
    return finish(tmp);
})();

function finish(tmp) {
    try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    console.log(failed ? `\n${failed} échec(s), ${n} réussi(s)` : `\n✓ ${n} essais réussis`);
    process.exit(failed ? 1 : 0);
}
