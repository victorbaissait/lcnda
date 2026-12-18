'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🚗 « ▶ Rejouer la tournée » (assets/js/heritage-tournee-animee.js, lib/diagram_lot17ter.php what=tourvisit ; maquette docs/design/tournee-animee.html)
 *     node tests/test-tournee-animee.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_TOURNEE=21031)
 *  1. Bac à sable : la sorte « tourplay » (galerie : icône, groupe Lieux, tableau, réglages, « Partir des données ») ; l'exemple se dessine
 *     à 900 et 390 px, à 0 %, 50 % et 100 %, avec chaque réglage, sans NaN ; le tableau de bord (km, miles, étapes, jours, essence) ;
 *     le calcul pas à pas (tourSteps) donne le même ordre que la Tournée de visites ; 2 000 lieux calculés par morceaux ; textes piégés ;
 *     index.php, la clé genealogie-tournee-animee (app.js et api.php), les textes traduits, rien en ligne.
 *  2. Navigateur (PHP + Playwright ; sinon sauté) avec une petite base (un vivant, une fiche confidentielle, une tombe, une sortie sur le
 *     terrain, un « mort pour la France ») : la tuile dans la galerie ; l'éditeur, ▶ / ⏸ / curseur qui changent le tableau de bord ;
 *     « Partir des données » sans vivant ni fiche confidentielle ; Carte → 🧭 Outils → « 🚗 Rejouer la tournée… » ; les tournées toutes
 *     prêtes ; 2 000 lieux sans figer la page ; 390 px sans défilement de côté (aussi en sombre) ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
const BAD = /Dessin impossible|NaN|undefined|Infinity/;

const sb = { window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch;
vm.createContext(sb);
{ const app = src('assets/js/app.js'), i0 = app.indexOf('const journalierWages='), i1 = app.indexOf('// Reconnaissance OCR/HTR par lot');
    vm.runInContext(app.slice(i0, i1) + ';window.LCNDA_APP={journalierWageSols};', sb); }
for (const f of ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js',
    'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-tournee-animee.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, LC = ext.diagramLot17c, TA = ext.tourneeAnimee;
const sample = () => ({ kind: 'tourplay', ...J(R.KINDS.tourplay.sample()) });
const rand = seed => { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const many = (n, seed = 7) => { const r = rand(seed); return Array.from({ length: n }, (_, i) => ({ name: 'Lieu ' + i, place: 'Corrèze', lat: String(44.6 + r() * 1.6), lon: String(1.0 + r() * 2.4), n: String(1 + i % 4), years: '1800–1850', gen: String(2 + i % 8), branch: '', color: '' })); };

async function sandbox() {
    await t('la sorte « 🚗 Tournée animée » : icône, groupe, aide, tableau, réglages, exemple, « Partir des données », lecteur à elle', () => {
        const K = R.KINDS.tourplay; assert.ok(K && TA, 'chargée');
        assert.equal(K.icon, '🚗'); assert.equal(K.group, 'Lieux'); assert.ok(K.help && K.label && K.vector && K.ownPlayer);
        assert.ok(K.grids[0].cols.map(c => c.k).join() === 'name,place,kind,lat,lon,n,years,gen,branch,color');
        assert.ok(!JSON.stringify(K.grids).includes('eglise'), 'aucune église en tournée');
        for (const k of ['startMode', 'round', 'speed', 'hpd', 'stopMin', 'conso', 'price', 'unit', 'show', 'lineMode', 'lineColor']) assert.ok(K.options.some(o => o.k === k), k);
        assert.deepEqual(J(K.app.sources.map(s => s[0])), ['tree', 'fa', 'mo', 'todo', 'graves', 'monuments', 'ex']);
        assert.equal(typeof K.resolve, 'function'); assert.equal(typeof K.afterDraw, 'function');
        // ce qui existait déjà : la Tournée de visites reste là, son calcul est repris (pas recopié)
        assert.ok(R.KINDS.tour && LC.tourSteps); assert.doesNotMatch(src('assets/js/heritage-tournee-animee.js'), /2-opt[^\n]*for \(let i = 1/, 'pas de deuxième 2-opt');
        assert.match(src('assets/js/heritage-tournee-animee.js'), /LC\.tourSteps\(/); assert.match(src('assets/js/heritage-tournee-animee.js'), /EX\(\)\.encodeFrames/);
    });
    await t('l’exemple : noms inventés seulement (MAZAUD), dessiné à 900 et 390 px, à 0, 50 et 100 %, avec chacun des réglages, sans NaN', () => {
        const caps = [...new Set([...JSON.stringify(R.KINDS.tourplay.sample()).matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))];
        assert.deepEqual(caps.filter(w => !/^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/.test(w)), []);
        for (const W of [900, 390]) for (const p of [0, 50, 100]) {
            const s = sample(); s.o.progress = p; const svg = R.svg(s, W); assert.doesNotMatch(svg, BAD, `${W} ${p}`); assert.match(svg, /data-ta-key/);
            for (const o of R.KINDS.tourplay.options) {
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Texte'];
                for (const v of vals) { const sp = J(s); sp.o[o.k] = v; assert.doesNotMatch(R.svg(sp, W), BAD, `${W} ${o.k}=${v}`); }
            }
        }
        const half = sample(); half.o.progress = 50; assert.notEqual(R.svg(half, 900), R.svg(sample(), 900), 'le moment montré change le dessin');
    });
    await t('le tableau de bord : étapes, km ou miles, jours et heures, essence, prochain lieu, retour au départ', () => {
        const s = sample(), S = TA.sceneOf(s, 860, 12), N = s.rows.length;
        assert.equal(S.N, N); assert.ok(S.total > 50 && S.total < 1200, String(S.total));
        const a = TA.stateAt(S, 0), b = TA.stateAt(S, .5), c = TA.stateAt(S, 1);
        assert.equal(a.L, 0); assert.ok(a.steps <= 1); assert.equal(c.steps, N); assert.ok(c.done); assert.ok(b.steps > a.steps && b.steps < N);
        assert.ok(Math.abs(c.fuel - S.total * 6.5 / 100 * 1.85) < 1e-6, 'essence = km × L/100 × prix');
        const hrs = S.total / 60 + N * 20 / 60; assert.equal(c.days, Math.floor(hrs / 8)); assert.equal(c.h, Math.round(hrs - c.days * 8));
        assert.ok(b.nextStop && b.nextStop.name, 'le prochain lieu');
        const m = sample(); m.o.unit = 'mi'; const Sm = TA.sceneOf(m, 860, 12); assert.ok(Math.abs(TA.stateAt(Sm, 1).kmShown - S.total * .621371) < 1e-6, 'miles');
        const nr = sample(); nr.o.round = false; assert.ok(TA.sceneOf(nr, 860, 12).total < S.total, 'sans retour : plus court');
        // le départ : le berceau (le plus d'ancêtres nés là), chez moi (ajouté en tête, pas compté comme étape)
        const cr = sample(); cr.o.startMode = 'cradle'; const Sc = TA.sceneOf(cr, 860, 12); assert.equal(Sc.P.stops[Sc.route[0]].name, 'Meymac');
        const hm = sample(); Object.assign(hm.o, { startMode: 'home', homeName: 'Chez moi', homeLat: '45.83', homeLon: '1.26' }); const Sh = TA.sceneOf(hm, 860, 12);
        assert.ok(Sh.P.stops[Sh.route[0]].home); assert.equal(Sh.N, N); assert.equal(TA.stateAt(Sh, 1).steps, N);
        // le trait : une couleur, la couleur de la branche, par génération
        for (const mode of ['one', 'branch', 'gen']) { const x = sample(); x.o.lineMode = mode; const svg = R.svg(x, 700); assert.doesNotMatch(svg, BAD, mode); if (mode !== 'one') assert.match(svg, /dg-leg|<rect[^>]+fill="#/, mode); }
    });
    await t('le calcul pas à pas (tourSteps) donne le même ordre que la Tournée de visites ; 2 000 lieux par morceaux, sans bloquer', async () => {
        const r = rand(3), P = Array.from({ length: 40 }, () => [44 + r() * 2, 1 + r() * 3]);
        const a = LC.tour(P, { start: 0, round: true }); const g = LC.tourSteps(P, { start: 0, round: true }); let x = g.next(); while (!x.done) x = g.next();
        assert.deepEqual(J(x.value.order), J(a.order)); assert.ok(Math.abs(x.value.km - a.km) < 1e-9);
        const sq = [[45, 2], [45.1, 2.1], [45, 2.1], [45.1, 2]]; assert.ok(Math.abs(LC.tour(sq).km - LC.tourLen([0, 3, 1, 2], sq, true)) < 1e-6, 'la Tournée de visites inchangée');
        const big = { kind: 'tourplay', rows: many(2000), o: {} }; let maxGap = 0, last = Date.now(), ticks = 0; const progress = [];
        const timer = setInterval(() => { const now = Date.now(); maxGap = Math.max(maxGap, now - last); last = now; ticks++; }, 5);
        const t0 = Date.now(); await TA.ensureOrder(big, k => progress.push(k)); const dt = Date.now() - t0; clearInterval(timer);
        assert.ok(dt < 15000, `2 000 lieux en ${dt} ms`); assert.ok(maxGap < 250, `la page reste libre (plus longue attente : ${maxGap} ms)`); assert.ok(ticks > 5 && progress.length > 5 && progress.at(-1) === 1, 'une barre d’avancement');
        const t1 = Date.now(), svg = R.svg(big, 900); assert.doesNotMatch(svg, BAD); assert.ok(Date.now() - t1 < 4000, 'dessin en ' + (Date.now() - t1) + ' ms');
        const S = TA.sceneOf(big, 900, 12); assert.equal(S.N, 2000); assert.ok(!S.pending, 'l’ordre est prêt');
        const seen = new Set(S.route); assert.equal(seen.size, 2000, 'chaque lieu une fois');
        const t2 = Date.now(); for (let i = 0; i <= 60; i++) TA.frameOps(S, i / 60); assert.ok((Date.now() - t2) / 61 < 40, 'une image en moins de 40 ms');
        // sans calcul fait (plus de 300 lieux) : le dessin attend, dans l'ordre du tableau, et le dit
        const big2 = { kind: 'tourplay', rows: many(500, 11), o: {} }; assert.match(R.svg(big2, 700), /en cours de calcul/);
    });
    await t('vide, lignes abîmées, textes piégés : un message, échappés, jamais d’erreur', () => {
        for (const spec of [{ kind: 'tourplay' }, { kind: 'tourplay', rows: [null, 4, 'x', {}, { name: 'A', lat: 'x', lon: '2' }], o: null }, { kind: 'tourplay', rows: [{ name: 'Seul', lat: '45', lon: '2' }] },
            { kind: 'tourplay', rows: [{ name: 'A', lat: '45', lon: '2' }, { name: 'A', lat: '45', lon: '2' }] }]) for (const W of [390, 900]) assert.doesNotMatch(R.svg(spec, W), /Dessin impossible|NaN/, JSON.stringify(spec).slice(0, 80));
        const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
        const s = sample(); s.rows[0].name = TRAP; s.rows[1].place = TRAP; s.rows[2].years = TRAP; s.rows[3].branch = TRAP; s.rows[3].color = '"><script>'; s.o.lineMode = 'branch'; s.o.homeName = TRAP; s.o.nWord = TRAP; s.o.show = 'years';
        for (const p of [0, 40, 100]) { s.o.progress = p; assert.doesNotMatch(R.svg(s, 700), /<img|<script|onerror="/); }
    });
    await t('index.php, la clé de réglages (app.js et api.php), la route, les textes traduits, la FAQ, rien en ligne', () => {
        const idx = src('index.php'); assert.match(idx, /<script src="assets\/js\/heritage-tournee-animee\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('heritage-tournee-animee.js') > idx.indexOf('heritage-diagram-lot17d.js'), 'après le lot 17 ter');
        assert.match(src('assets/js/app.js'), /'genealogie-tournee-animee'/); assert.match(src('api.php'), /'genealogie-tournee-animee'/);
        assert.match(src('lib/diagram_lot17.php'), /'tourvisit'/); assert.match(src('lib/diagram_lot17ter.php'), /function dl17t_tourvisit/);
        const js = src('assets/js/heritage-tournee-animee.js'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|confirm\(|prompt\(|alert\(/); assert.doesNotMatch(js, /Personne #|fiche n°/);
        const urls = [...js.matchAll(/https?:\/\/[^'"\s`]+/g)].map(m => m[0]).filter(u => !/w3\.org/.test(u)); assert.deepEqual(urls.sort(), ['https://geoservices.ign.fr/adminexpress', 'https://www.naturalearthdata.com/'], 'seulement les liens ↗ des fonds');
        const tsv = src('assets/i18n/src/tournee-animee.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        for (const l of tsv.slice(1)) if (l.trim() && !l.startsWith('#')) assert.equal(l.split(' ¦ ').length, 8, l.slice(0, 60));
        const en = JSON.parse(src('assets/i18n/en.json')); for (const k of ['Rejouer la tournée', 'Quels lieux visiter ?', 'Tournée animée (▶ rejouer le trajet sur la carte)', 'EN ROUTE VERS', 'Ma liste à moi']) assert.ok(en[k], k);
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) assert.ok(fs.existsSync(path.join(appRoot, `assets/i18n/faq/src/${l}/tournee-animee.tsv`)), l);
        assert.match(src('assets/js/heritage-more.js'), /Rejouer la tournée/);
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-tournee-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    // une petite base : la personne de départ VIVANTE (1, née à Vivantville), ses ancêtres (2 à 15) nés dans des villages de Corrèze, une arrière-grand-mère
    // confidentielle (13, née à Secretville), un « mort pour la France » (8), une tombe, une sortie sur le terrain (mairie à visiter, archives déjà faites)
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Vivantville, Corrèze', 45.70, 1.30], ['Secretville, Corrèze', 45.00, 2.50], ['Treignac, Corrèze', 45.537, 1.795], ['Meymac, Corrèze', 45.536, 2.146], ['Ussel, Corrèze', 45.548, 2.310], ['Tulle, Corrèze', 45.267, 1.770], ['Uzerche, Corrèze', 45.424, 1.563], ['Égletons, Corrèze', 45.406, 2.047], ['Argentat, Corrèze', 45.093, 1.939]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[] = (int) $pdo->lastInsertId(); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
for ($s = 1; $s <= 15; $s++) { $g = (int) floor(log($s, 2)); $by = 1990 - 30 * $g; $male = $s === 1 || $s % 2 === 0; $living = $s === 1; $priv = $s === 13 ? 1 : 0;
  $ins->execute([$s, $s === 1 ? 'Zéphirin' : ($s === 13 ? 'Ursule' : ($male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4])), $s === 1 ? 'VIVANTNOM' : ($s === 13 ? 'SECRETNOM' : $SUR[$s % 4]), $male ? 'male' : 'female', $living ? 'living' : 'deceased', $priv, $s === 1 ? 1 : 0]);
  $place = $s === 1 ? $pl[0] : ($s === 13 ? $pl[1] : $pl[2 + $s % 7]);
  $ev->execute(['person', $s, $t('BIRT'), (string) $by, $by, $place]);
  if (!$living) { $ev->execute(['person', $s, $t('DEAT'), (string) ($by + 60), $by + 60, $pl[2 + ($s + 3) % 7]]); $ev->execute(['person', $s, $t('BURI'), (string) ($by + 60), $by + 60, $s === 13 ? $pl[1] : $pl[2 + ($s + 3) % 7]]); } }
for ($s = 1; $s <= 7; $s++) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([2 * $s, 2 * $s + 1]); $f = (int) $pdo->lastInsertId(); $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $s]); }
$pdo->exec("UPDATE persons SET mort_pour_la_france='yes' WHERE id=8");
$pdo->exec("INSERT INTO graves(cemetery_name, city, gps_lat, gps_lon) VALUES ('Cimetière de Treignac', 'Treignac', 45.538, 1.796), ('Tombe cachée', 'Secretville', 45.001, 2.501)");
$pdo->exec("INSERT INTO grave_persons(grave_id, person_id) VALUES (1, 4), (2, 13)");
$pdo->exec("INSERT INTO field_trips(title) VALUES ('Sortie en Corrèze')"); $tid = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO field_trip_stops(trip_id, kind, title, place_text, lat, lon, done) VALUES (?, 'mairie', 'Mairie', 'Meymac', 45.536, 2.146, 0), (?, 'archives', 'Archives de la Corrèze', 'Tulle', 45.267, 1.770, 1), (?, 'archives', 'Archives municipales', 'Ussel', 45.548, 2.310, 0)")->execute([$tid, $tid, $tid]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_TOURNEE) || 21031, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_TOURNEE=…)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const SECRET = /VIVANTNOM|Zéphirin|Vivantville|SECRETNOM|Ursule|Secretville|Tombe cachée/;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        await t('API tourvisit : mairies et archives « à visiter » (pas celles déjà faites), tombes, monuments ; jamais une fiche confidentielle', async () => {
            const r = await (await fetch(base + 'api.php?action=diagram_lot17&what=tourvisit&share=1')).json();
            const by = k => r.rows.filter(x => x.set === k);
            assert.deepEqual(by('todo').map(x => x.place).sort(), ['Meymac', 'Ussel']); assert.ok(!by('todo').some(x => x.place === 'Tulle'), 'archives déjà faites : laissées');
            assert.deepEqual(by('graves').map(x => x.place), ['Treignac'], 'la tombe d’une fiche confidentielle est laissée');
            assert.equal(by('monuments').length, 1); assert.equal(by('monuments')[0].n, 1);
            assert.doesNotMatch(JSON.stringify(r), SECRET);
        });
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }], ['390 px', { viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true }], ['390 px sombre', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.tourneeAnimee && window.LCNDA_EXT?.diagramsInternals && window.LCNDA_EXT?.openDialog, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
            const live = sel => p.$eval(sel + ' [data-ta-live]', e => e.textContent);
            const stepOf = s => Number((String(s).match(/(\d[\d\s  ]*) \/ /) || [])[1]?.replace(/\D/g, '') || NaN);

            if (full) await t(`navigateur : la tuile « 🚗 Tournée animée » dans la galerie, avec sa vignette (${label})`, async () => {
                await closeAll(); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 });
                const ok = await p.evaluate(() => { const tr = s => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s), lab = tr(window.LCNDA_EXT.diagramRender.KINDS.tourplay.label);
                    const tile = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')].find(x => x.textContent.includes(lab)); return !!tile && !!tile.querySelector('.h-dg-mini svg') && !/NaN|Dessin impossible/.test(tile.innerHTML) && !tile.querySelector('.tna-bar'); });
                assert.ok(ok, 'la tuile et sa vignette (sans lecteur)'); await noSide(); await shot('galerie');
            });
            await t(`navigateur : l’éditeur — ▶, ⏸ et le curseur font avancer le tableau de bord ; « Partir des données » sans vivant ni fiche confidentielle (${label})`, async () => {
                await closeAll(); await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, { kind: 'tourplay' }));
                await p.waitForSelector('.h-dg-dlg [data-dg-preview] .tna-bar canvas, .h-dg-dlg [data-dg-preview] foreignObject canvas', { state: 'attached', timeout: 20000 });
                const P = '.h-dg-dlg [data-dg-preview]';
                assert.doesNotMatch(await p.$eval(P, e => e.innerHTML), /NaN|Dessin impossible/);
                await p.click(`${P} [data-ta="restart"]`); const s0 = await live(P); assert.ok(stepOf(s0) <= 1 && / 0 km /.test(s0), s0);
                await p.$eval(`${P} [data-ta="prog"]`, e => { e.value = '500'; e.dispatchEvent(new Event('input', { bubbles: true })); });
                const s1 = await live(P); assert.ok(stepOf(s1) > 0 && s1 !== s0, 'le curseur : ' + s1);
                await p.selectOption(`${P} [data-ta="rate"]`, '3'); await p.click(`${P} [data-ta="play"]`);
                await p.waitForTimeout(700); const s2 = await live(P); assert.notEqual(s2, s1, 'la lecture avance'); assert.equal(await p.$eval(`${P} [data-ta="play"]`, b => b.textContent), '⏸');
                await p.click(`${P} [data-ta="play"]`); const s3 = await live(P); await p.waitForTimeout(400); assert.equal(await live(P), s3, 'en pause, plus rien ne bouge');
                assert.equal(await p.$eval(`${P} [data-ta="play"]`, b => b.textContent), '▶');
                assert.ok(await p.$eval(`${P} foreignObject canvas`, c => c.width > 50 && c.height > 50), 'le canevas sur la carte');
                await noSide('éditeur'); await shot('editeur');
                // « Partir des données » : tous les villages, une branche, les tournées toutes prêtes
                const res = await p.evaluate(async () => { const K = window.LCNDA_EXT.diagramRender.KINDS.tourplay, out = {};
                    for (const [key] of K.app.sources) { if (key === 'ex') continue; try { const s = await K.app.fill({ kind: 'tourplay', o: {} }, key); out[key] = { ok: true, n: s.rows.length, txt: JSON.stringify(s) + window.LCNDA_EXT.diagramRender.svg(s, 600) }; } catch (e) { out[key] = { ok: false, msg: String(e.message || e) }; } }
                    return out; });
                for (const [k, r] of Object.entries(res)) { if (r.ok) { assert.ok(r.n > 0, k); assert.doesNotMatch(r.txt, SECRET, k + ' : vivant ou fiche confidentielle'); assert.doesNotMatch(r.txt, /NaN/, k); } else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot/, k + ' : ' + r.msg); }
                for (const k of ['tree', 'fa', 'mo', 'todo', 'graves', 'monuments']) assert.ok(res[k].ok, k + ' : ' + res[k].msg);
                assert.match(res.tree.txt, /Treignac/); assert.match(res.todo.txt, /Mairie de Meymac/); assert.match(res.graves.txt, /Cimetière de Treignac/); assert.match(res.monuments.txt, /Monument aux morts/);
                await closeAll();
            });
            await t(`navigateur : Carte → 🧭 Outils → « 🚗 Rejouer la tournée… » — la fenêtre, les tournées toutes prêtes, le tableau de bord, sans vivant nommé (${label})`, async () => {
                await closeAll(); await p.evaluate(() => window.LCNDA_APP.setModule?.('carte'));
                await p.waitForSelector('[data-cpo-tools]', { timeout: 20000 }); await p.click('[data-cpo-tools]');
                const item = p.locator('.ui-menu [role="menuitem"], .ui-menu button, [role="menu"] button').filter({ hasText: /Rejouer la tournée|Replay the tour/ }).first();
                await item.waitFor({ timeout: 10000 }); await item.click();
                await p.waitForSelector('dialog.tna-dlg [data-ta-host] foreignObject canvas', { state: 'attached', timeout: 30000 });
                const D = 'dialog.tna-dlg';
                assert.equal(await p.$$eval(`${D} input[name="ta-set"]`, l => l.length), 6, 'six tournées toutes prêtes');
                assert.equal(await p.$$eval(`${D} .tna-side .tna-pc .y`, l => l.length) >= 10, true, 'chaque choix avec sa ligne ✓ · ✗');
                if (/sombre/.test(label)) { const s = await live(D); await p.waitForTimeout(500); assert.equal(await live(D), s, 'Réduire les animations : rien ne part tout seul'); }
                await p.$eval(`${D} [data-ta="prog"]`, e => { e.value = '400'; e.dispatchEvent(new Event('input', { bubbles: true })); });
                assert.ok(stepOf(await live(D)) > 0, 'le tableau de bord');
                assert.match(await p.$eval(D, e => e.textContent), /vol d’oiseau|vol d'oiseau/);
                assert.doesNotMatch(await p.$eval(D, e => e.textContent + e.querySelector('svg').outerHTML), SECRET, 'ni vivant ni fiche confidentielle');
                // une autre tournée : les cimetières ; une branche
                await p.check(`${D} input[name="ta-set"][value="graves"]`); await p.waitForFunction(d => /Cimetière/.test(document.querySelector(d + ' [data-ta-host]')?.innerHTML || ''), D, { timeout: 20000 });
                await p.check(`${D} input[name="ta-set"][value="branch"]`); await p.waitForSelector(`${D} [data-ta-branch-row]:not([hidden])`);
                await p.waitForFunction(d => !!document.querySelector(d + ' [data-ta-host] svg'), D, { timeout: 20000 });
                await p.check(`${D} input[name="ta-set"][value="tree"]`); await p.waitForFunction(d => /Treignac|Meymac|Ussel/.test(document.querySelector(d + ' [data-ta-host]')?.innerHTML || ''), D, { timeout: 20000 });
                // ⚙️ réglages avancés : miles, la couleur avec le sélecteur de l'app
                await p.$eval(`${D} [data-ta-adv]`, d => { d.open = true; }); await p.selectOption(`${D} select[data-ta-o="unit"]`, 'mi');
                await p.waitForFunction(d => / mi /.test(document.querySelector(d + ' [data-ta-live]')?.textContent || ''), D, { timeout: 10000 });
                assert.ok(await p.$(`${D} [data-ta-color] .ui-color`), 'UI.colorField');
                const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tournee-animee') || '{}')); assert.equal(saved.unit, 'mi', 'réglage enregistré');
                await noSide('fenêtre de la carte'); await shot('carte');
                if (full) { // 🎞 GIF fabriqué par l'encodeur de l'app
                    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click(`${D} .tna-side [data-ta-x="gif"]`)]);
                    const f = await dl.path(); const head = fs.readFileSync(f).subarray(0, 6).toString('latin1'); assert.equal(head, 'GIF89a');
                }
                await closeAll(); await p.evaluate(() => localStorage.removeItem('genealogie-tournee-animee'));
            });
            if (full) await t(`navigateur : 2 000 lieux — calcul par morceaux avec la barre d’avancement, la page ne se fige pas, la lecture reste fluide (${label})`, async () => {
                await closeAll();
                const r = await p.evaluate(async () => {
                    let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
                    const rows = Array.from({ length: 2000 }, (_, i) => ({ name: 'Lieu ' + i, place: '', lat: String(43 + rnd() * 6), lon: String(-1 + rnd() * 7), n: '1', years: '', gen: '', branch: '', color: '' }));
                    let last = performance.now(), maxGap = 0; const iv = setInterval(() => { const n = performance.now(); maxGap = Math.max(maxGap, n - last); last = n; }, 10);
                    const t0 = performance.now(); let sawBar = false; const obs = setInterval(() => { const w = document.querySelector('dialog.tna-dlg [data-ta-load]'); if (w && !w.hidden) sawBar = true; }, 20);
                    window.LCNDA_EXT.tourneeAnimee.openTour({ rows, title: 'Grande tournée' });
                    await new Promise((ok, ko) => { const c = setInterval(() => { if (document.querySelector('dialog.tna-dlg [data-ta-host] foreignObject canvas')) { clearInterval(c); ok(); } else if (performance.now() - t0 > 60000) { clearInterval(c); ko(new Error('trop long')); } }, 30); });
                    const dt = performance.now() - t0; clearInterval(iv); clearInterval(obs);
                    // la lecture : combien d'images en une seconde
                    const host = document.querySelector('dialog.tna-dlg [data-ta-host]'); const ta = window.LCNDA_EXT.tourneeAnimee; ta.stop(host); host._ta.t = 0; let frames = 0; const out0 = host.querySelector('[data-ta-live]').textContent;
                    const mo = new MutationObserver(() => frames++); mo.observe(host.querySelector('[data-ta-live]'), { childList: true, characterData: true, subtree: true });
                    let raf = 0, on = true; const tick = () => { if (on) { raf++; requestAnimationFrame(tick); } }; requestAnimationFrame(tick);
                    ta.play(host); await new Promise(ok => setTimeout(ok, 1000)); ta.stop(host); mo.disconnect(); on = false;
                    return { dt, maxGap, sawBar, frames, raf, steps: host.querySelector('[data-ta-live]').textContent, out0, n: host._ta.S.N };
                });
                assert.equal(r.n, 2000); assert.ok(r.dt < 30000, `prêt en ${Math.round(r.dt)} ms`); assert.ok(r.maxGap < 400, `la page reste libre (plus longue attente : ${Math.round(r.maxGap)} ms)`);
                assert.ok(r.sawBar, 'la barre d’avancement'); assert.ok(r.frames >= 15 || r.frames >= r.raf * .9, `lecture fluide : ${r.frames} images en 1 s (le navigateur : ${r.raf})`); assert.notEqual(r.steps, r.out0);
                await closeAll();
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, async () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ navigateur', e); }
    console.log(`\n${passed} réussi(s), ${failed} échoué(s)`);
    process.exit(failed ? 1 : 0);
})();
