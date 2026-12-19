'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺 « Le plus proche de… » (assets/js/heritage-diagram-plus-proche.js) :   node tests/test-carte-plus-proche.js
 *   (captures : SHOTS=dossier node tests/test-carte-plus-proche.js)
 *  1. Bac à sable (vm) : les zones de Voronoï (chaque zone contient son point, elles ne se chevauchent pas, leurs voisins
 *     sont réciproques), le coloriage (deux voisines jamais de la même couleur), les pourcentages (≈ 100), la phrase du haut
 *     (Paris contre la plus grande zone ; sans Paris : la plus grande zone), la famille / les ancêtres / les habitants
 *     (recensements 1801-1921 ; absents : grisé avec la raison), « à l'année », les exemples, mes propres points, plus de
 *     12 points (« Autres : N % »), 1 900 points en un temps raisonnable, plus de 2 000 : le message franc, « à pied » grisé
 *     sans relief, textes traduits, rien en ligne, jamais « #id » ;
 *  2. serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE) : les lieux de la famille sans vivant ni
 *     fiche confidentielle ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px clair et 390 px sombre : la vignette dans Cartes, l'exemple dessiné,
 *     « Le plus proche de quoi ? » (l'ordre des choix, mes propres points, la famille), « ⚙️ Réglages avancés ▸ », le clic sur
 *     une zone (son nom et sa part), 📐 l'atelier de mise en page, l'export SVG, pas de défilement de côté, aucune erreur ;
 *     en mode consultation : on regarde seulement, jamais un vivant ni une fiche confidentielle.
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
const J = x => JSON.parse(JSON.stringify(x));
const has = (svg, re, msg) => assert.ok(re.test(svg), (msg || '') + ' — attendu ' + re);
const SECRET = /Claire MAZAUD|Anne VIALLE|Valombre-Secret|Le Mas Caché/;
const FILES = ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus7.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js', 'heritage-diagram-plus-proche.js'];

/* ═════ 1. Bac à sable ═════ */
const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const box = (noPop = false) => {
    const sb = {window: {LCNDA_APP: {state: {}}}, console, setTimeout, clearTimeout, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, Intl, Math, JSON, DataView, Uint8Array,
        fetch: async url => { if (noPop && /tn2-sgf-recensements/.test(url)) return {ok: false}; try { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; } catch (_) { return {ok: false}; } }};
    vm.createContext(sb); for (const f of FILES) vm.runInContext(src('assets/js/' + f), sb, {filename: f}); return sb.window.LCNDA_EXT;
};
const ext = box(), R = ext.diagramRender, K = R.KINDS, PP = ext.diagramPlusProche, CO = PP.core;
const draw = async (spec, W = 900) => R.svg(await K.nearestmap.resolve({kind: 'nearestmap', ...spec}), W);
const phraseOf = svg => (svg.match(/<g class="pp-phrase">([\s\S]*?)<\/g>/) || ['', ''])[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const legendPct = svg => [...svg.matchAll(/>([^<>]*?) (\d+|< 1) %</g)].map(m => m[2] === '< 1' ? .4 : Number(m[2]));
/** l'aire d'un polygone (formule du lacet) ; un point dedans (rayon pair-impair) */
const area = P => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

const sandbox = async () => {
    await t('les zones de Voronoï : chacune contient son point, aucune ne chevauche, l’aire totale est celle du cadre, voisins réciproques', () => {
        let a = 11; const rnd = () => (a = (a * 9301 + 49297) % 233280) / 233280;
        const sites = Array.from({length: 60}, () => ({x: rnd() * 500, y: rnd() * 400})), cs = CO.cells(sites, [0, 0, 500, 400]);
        cs.forEach((c, i) => { assert.ok(c.poly.length >= 3, 'zone ' + i); assert.ok(inside(c.poly, sites[i].x, sites[i].y), 'le point ' + i + ' est dans sa zone'); });
        const tot = cs.reduce((s, c) => s + area(c.poly), 0); assert.ok(Math.abs(tot - 500 * 400) < 1, 'pas de chevauchement ni de trou : ' + tot);
        // au hasard : chaque point du cadre est dans la zone de son plus proche (et dans une seule)
        for (let k = 0; k < 400; k++) { const x = rnd() * 500, y = rnd() * 400; let b = 0, bd = Infinity; sites.forEach((s, i) => { const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; b = i; } });
            const hits = cs.map((c, i) => inside(c.poly, x, y) ? i : -1).filter(i => i >= 0); assert.ok(hits.length <= 1 && (hits.length === 0 || hits[0] === b), `point (${x}, ${y}) : ${hits} au lieu de ${b}`); }
        cs.forEach((c, i) => c.nb.forEach(j => assert.ok(cs[j].nb.includes(i), `voisins réciproques ${i} ↔ ${j}`)));
        const col = CO.colorize(60, cs.map(c => c.nb), sites.map((_, i) => i)); cs.forEach((c, i) => c.nb.forEach(j => assert.notEqual(col[i], col[j], `voisines ${i} et ${j} de même couleur`)));
        assert.ok(Math.max(...col) < 12, '12 couleurs suffisent');
    });
    await t('le plan en km et retour (zones et « plus proche » dans le même plan)', () => {
        const [x, y] = CO.toKm(2.35, 48.86, 2), [lon, lat] = CO.fromKm(x, y, 2); assert.ok(Math.abs(lon - 2.35) < 1e-9 && Math.abs(lat - 48.86) < 1e-9);
        const R0 = CO.ranking([3, 0, 7]); assert.equal(R0.tot, 10); assert.deepEqual(J(R0.list.map(x => x.i)), [2, 0, 1]); assert.equal(CO.pc(.3), '< 1'); assert.equal(CO.pc(17.6), '18');
    });
    let s0 = '';
    await t('l’exemple : 5 zones coupées au bord de la France, la phrase « Seulement N % … Paris que de Limoges », la légende (≈ 100 %)', async () => {
        const sp = K.nearestmap.sample(), svg = s0 = await draw(sp);
        assert.equal((svg.match(/class="pp-cell"/g) || []).length, 5, 'cinq zones'); has(svg, /clip-path="url\(#ld\w+P\)"/, 'coupées au contour');
        const ph = phraseOf(svg); assert.match(ph, /^Seulement \d+ % de la famille vivait plus près de Paris que de Limoges \(\d+ %\)\.$/, ph);
        const sum = Number((svg.match(/data-pp-sum="([\d.]+)"/) || [])[1]); assert.ok(Math.abs(sum - 100) < .5, 'les parts font 100 : ' + sum);
        const L = legendPct(svg.slice(svg.lastIndexOf('pp-notes'))); assert.ok(L.length >= 5, 'la légende : ' + L); const tot = L.slice(-5).reduce((a, b) => a + b, 0); assert.ok(tot >= 97 && tot <= 103, 'la légende fait ≈ 100 : ' + tot);
        has(svg, /class="pp-dots"/, 'les petits points de la famille'); has(svg, /class="pp-sites"/); has(svg, /class="pp-label"/);
        assert.ok(!/<image[^>]*href="(?!data:)/.test(svg), 'images : data: seulement'); assert.doesNotMatch(svg, /Personne #|#\d+\b(?![0-9a-fA-F])(?=[^"]*<)/);
    });
    await t('les ancêtres, les habitants (recensement le plus proche), « à l’année » (événements à 25 ans près)', async () => {
        const sp = K.nearestmap.sample();
        const anc = await draw({...sp, o: {...sp.o, count: 'anc'}}); assert.match(phraseOf(anc), /des ancêtres vivaient plus près de/); has(anc, /data-pp-count="anc"/);
        const pop = await draw({...sp, o: {...sp.o, count: 'pop', census: '1851'}}); assert.match(phraseOf(pop), /des habitants \(1851\) vivaient plus près de/); has(pop, /Statistique générale de la France/);
        const s = Number((pop.match(/data-pp-sum="([\d.]+)"/) || [])[1]); assert.ok(Math.abs(s - 100) < .5);
        const all = Number((s0.match(/data-c2-total="(\d+)"/) || [])[1]), y = await draw({...sp, o: {...sp.o, year: 1800}}), n = Number((y.match(/data-c2-total="(\d+)"/) || [])[1]);
        has(y, /data-pp-year="1800"/); assert.ok(n > 0 && n < all, `à l’année : ${n} sur ${all}`); has(y, /à 25 ans près de 1800/);
    });
    await t('les habitants sans les chiffres du recensement : grisé, avec la raison ; « à pied » grisé sans relief', async () => {
        const e2 = box(true), K2 = e2.diagramRender.KINDS; await e2.diagramPlusProche.popReady();
        const h = K2.nearestmap.options.find(x => x.k === 'countUi').html({o: {}}); assert.match(h, /value="pop" disabled/); assert.match(h, /data-pp-why/); assert.match(h, /recensement|population/i);
        const ok = K.nearestmap.options.find(x => x.k === 'countUi'); await PP.popReady(); assert.doesNotMatch(ok.html({o: {}}), /value="pop" disabled/, 'avec les chiffres : choisissable');
        const m = K.nearestmap.options.find(x => x.k === 'measureUi').html({o: {}}); assert.match(m, /value="walk" disabled/); assert.match(m, /relief/);
        assert.match(m, /✓ simple et rapide · ✗/, 'avantage · inconvénient');
    });
    await t('les exemples : les capitales (9 points, Paris en tête : la phrase générale), les grandes villes ; mes propres points', async () => {
        const sp = K.nearestmap.sample(), cap = await draw({...sp, o: {...sp.o, preset: 'cap'}}); has(cap, /data-pp-n="9"/); assert.match(phraseOf(cap), /de la famille vivait plus près de Paris que de tout autre point choisi/);
        const vil = await draw({...sp, o: {...sp.o, preset: 'vil'}}); has(vil, /data-pp-n="20"/);
        // sans Paris : la plus grande zone nommée
        const noP = await draw({...sp, rows: sp.rows.filter(r => r.name !== 'Paris')}); assert.match(phraseOf(noP), /^\d+ % de la famille vivait plus près de Limoges que de tout autre point choisi\.$/);
        const m = PP.parseMine('Tulle ; 45.2694 ; 1.768\nLyon\nBrive 45,159 1,533\nnulle part', {pl: []}); assert.deepEqual(J(m.rows.map(r => r.name)), ['Tulle', 'Lyon', 'Brive']); assert.deepEqual(J(m.bad), ['nulle part']);
    });
    await t('plus de 12 points : deux zones voisines jamais de la même couleur ; légende : les 12 plus grandes parts puis « Autres : N % »', async () => {
        const sp = K.nearestmap.sample(), svg = await draw({...sp, o: {...sp.o, preset: 'vil'}});
        const col = new Map([...svg.matchAll(/class="pp-cell" data-pp-i="(\d+)"[^>]*fill="(#[0-9a-f]{6})"/g)].map(m => [Number(m[1]), m[2]]));
        assert.ok(col.size >= 15, 'zones : ' + col.size); has(svg, /Autres : (\d+|< 1) %/);
        const sites = PP.ptsOf({rows: [], o: {preset: 'vil'}}), lon0 = 2.2, cs = CO.cells(sites.map(p => { const [x, y] = CO.toKm(p.lon, p.lat, lon0); return {x, y}; }), [-900, 4000, 900, 6000]);
        cs.forEach((c, i) => c.nb.forEach(j => { if (col.has(i) && col.has(j)) assert.notEqual(col.get(i), col.get(j), `${sites[i].name} et ${sites[j].name}`); }));
    });
    await t('beaucoup de points : 1 900 en un temps raisonnable ; plus de 2 000 : le message franc (zone ou année)', async () => {
        let a = 3; const rnd = () => (a = (a * 9301 + 49297) % 233280) / 233280, sp = K.nearestmap.sample();
        const rows = Array.from({length: 1900}, (_, i) => ({name: 'Église ' + i, lat: 43 + rnd() * 6, lon: -1 + rnd() * 7}));
        const t0 = performance.now(), svg = await draw({...sp, rows, o: {...sp.o, zone: ''}}), dt = performance.now() - t0;
        has(svg, /data-pp-n="1900"/); assert.ok(dt < 8000, '1 900 points en ' + Math.round(dt) + ' ms'); console.log(`  (1 900 points : ${Math.round(dt)} ms, Node sans toile)`);
        const big = Array.from({length: 2600}, (_, i) => ({name: 'Croix ' + i, lat: 43 + rnd() * 6, lon: -1 + rnd() * 7}));
        const m = await draw({...sp, rows: big, o: {...sp.o, zone: 'pts'}}); has(m, /class="pp-msg"/); has(m, /trop pour des zones lisibles \(au plus 2[  ]?000\)/); has(m, /Choisis une zone/); has(m, /data-pp-n="0"/);
        // une zone choisie (le Cantal) : seuls les points de son cadre sont gardés
        const z = await draw({...sp, rows: big, o: {...sp.o, zone: 'dep:15'}}); assert.doesNotMatch(z, /class="pp-msg"/); has(z, /seuls les \d+ du cadre sont gardés/);
    });
    await t('les réglages : simple d’abord, puis « ⚙️ Réglages avancés ▸ » (couleurs de l’app, noms, petits points, frontières), chaque choix avec ✓ · ✗', () => {
        const O = K.nearestmap.options, by = k => O.find(x => x.k === k);
        assert.ok(by('adv')); assert.equal(by('pal').when({o: {}}), false); assert.equal(by('pal').when({o: {adv: true}}), true);
        assert.equal(by('c1').type, 'color'); assert.equal(by('c1').when({o: {adv: true, pal: 'perso'}}), true);
        for (const k of ['labels', 'dots', 'era', 'opacity', 'hbPoster']) assert.equal(by(k).when({o: {}}), false, k + ' : avancé');
        assert.match(by('zonePro').html({o: {}}), /^<small class="ui-hint pp-pro">✓ .+ · ✗ .+<\/small>$/); assert.match(by('presetPro').html({o: {}}), /✓ .+ · ✗ /);
    });
    await t('rangé dans Cartes, textes traduits (carte-plus-proche.tsv, 8 colonnes), rien en ligne, chargé par index.php après « Loin de… », journal', () => {
        assert.equal(K.nearestmap.group, 'Cartes'); assert.equal(K.nearestmap.label, 'Le plus proche de… (la zone de chaque point)');
        const tsv = src('assets/i18n/src/carte-plus-proche.tsv').split('\n').filter(l => l && !l.startsWith('#')); assert.ok(tsv.length > 80);
        tsv.forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 50)));
        const en = JSON.parse(src('assets/i18n/en.json')); for (const s of ['Le plus proche de… (la zone de chaque point)', 'Le plus proche de quoi ?', 'Les pourcentages comptent', 'Seulement {p} % de la famille vivait plus près de {a} que de {b} ({t} %).', 'Autres : {p} %']) assert.ok(en[s], 'traduit : ' + s);
        const js = src('assets/js/heritage-diagram-plus-proche.js'); assert.doesNotMatch(js, /fetch\(\s*['"`]https?:|XMLHttpRequest|sendBeacon|method:\s*['"]POST|\bconfirm\(|\bprompt\(|\balert\(/); assert.doesNotMatch(js, /(?<!url\(|href=")#\$\{[^}]*\bid\b/);
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-plus-proche\.js\?v=\d+/); assert.ok(idx.indexOf('heritage-diagram-plus-proche.js') > idx.indexOf('heritage-diagram-loin-de.js'));
        assert.match(src('lib/verrou.php'), /'nearestmap'/); assert.match(src('assets/js/app-verrou.js'), /map_nearestmap:/);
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
echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(process.env.PP_TMP || os.tmpdir(), 'lcnda-pp-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    let proc = null;
    try {
        const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const api = async (a, q) => (await fetch(`${base}api.php?action=${a}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
        await t('serveur : les lieux de la famille (cartes_plus7) sans vivant ni fiche confidentielle', async () => {
            const r = await api('cartes_plus7', {what: 'events', ev: 'births,marriages,deaths,residences', pop: 'all'}); const names = Object.values(r.places || {}).map(p => p[0]).sort();
            assert.deepEqual(names, ['Argentat', 'Meymac', 'Naves', 'Tulle', 'Valombre']); assert.doesNotMatch(JSON.stringify(r), SECRET);
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext(opts), p = await ctx.newPage(), tag = label.replace(/\W+/g, '-'), errors = [];
                const keep = m => { if (errors.length < 40) errors.push(String(m).slice(0, 400)); else errors.more = (errors.more || 0) + 1; }; // une avalanche d'erreurs ne doit pas remplir la mémoire
                p.on('pageerror', e => keep(e.message));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) keep(m.text()); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramPlusProche && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.dataListsEngine, null, {timeout: 40000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
                const preview = () => p.$eval('[data-dg-preview]', e => e.innerHTML);
                const prevHas = (re, ms = 30000) => p.waitForFunction(src => new RegExp(src).test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), re.source, {timeout: ms});
                /** le milieu d'une zone (son point) amené au milieu de ce qu'on voit de l'aperçu */
                const zonePoint = name => p.$eval('[data-dg-preview] [data-geo-hit]', (e, name) => {
                    const svg = e.closest('svg'), cell = [...svg.querySelectorAll('.pp-cell')].find(c => c.getAttribute('data-pp-name') === name) || svg.querySelector('.pp-cell');
                    cell.scrollIntoView({block: 'center'}); let sc = e.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
                    document.querySelectorAll('#toast-region > *').forEach(x => x.remove());
                    const r = cell.getBoundingClientRect(), b = sc ? sc.getBoundingClientRect() : {top: 0, bottom: innerHeight}, mid = (Math.max(0, b.top) + Math.min(innerHeight, b.bottom)) / 2;
                    (sc || document.scrollingElement).scrollTop += r.top + r.height / 2 - mid;
                    // un point de la zone : on cherche dans sa boîte un point qui la touche vraiment
                    const r2 = cell.getBoundingClientRect(); for (let k = 0; k < 200; k++) { const x = r2.left + r2.width * (.3 + .4 * ((k * 7919) % 100) / 100), y = r2.top + r2.height * (.3 + .4 * ((k * 104729) % 100) / 100); const el = document.elementFromPoint(x, y); if (el === cell) return {x, y}; }
                    return {x: r2.left + r2.width / 2, y: r2.top + r2.height / 2}; }, name);
                await t(`la vignette « Le plus proche de… » dans Cartes (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType(); });
                    await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                    await p.waitForSelector('.h-dg-gallery[data-dg-ready]', {state: 'attached', timeout: 30000});
                    await p.waitForFunction(() => !document.querySelector('dialog.h-dg-gallery [data-geo-wait]'), null, {timeout: 40000});
                    const tl = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, map: !!e.querySelector('svg [data-geo-map]'), group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})).find(x => x.text.includes('Le plus proche de… (la zone de chaque point)')));
                    assert.ok(tl, 'dans la galerie'); assert.ok(tl.map, 'vignette dessinée'); assert.equal(tl.group, 'Cartes'); await noSide(); await closeAll(p);
                });
                await t(`l’exemple dessiné : zones, phrase, légende ; 📐 l’atelier de mise en page (${label})`, async () => {
                    await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'nearestmap'}); });
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg .pp-cell', {timeout: 40000, state: 'attached'}); await noSide(); await shot(p, `plusproche-exemple-${tag}`);
                    const h = await preview(); assert.match(phraseOf(h), /^Seulement \d+ % de la famille vivait plus près de Paris que de Limoges/); has(h, /Limoges \d+ %/);
                    assert.ok(!!await p.$('dialog.h-dg-dlg[open] [data-pp-layout], dialog.h-dg-dlg[open] [data-p7-layout], dialog.h-dg-dlg[open] [data-l18c-layout]'), '📐 Améliorer dans l’atelier de mise en page');
                });
                await t(`« Le plus proche de quoi ? » : l’ordre des choix, une donnée de l’app, mes propres points, la famille (sans vivant ni fiche confidentielle) (${label})`, async () => {
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-pp-kind]');
                    assert.deepEqual(await p.$$eval('[data-pp-kind]', x => x.map(e => e.value)), ['list', 'fam', 'pers', 'basket', 'mine', 'preset']);
                    await p.waitForSelector('[data-pp-picker] [data-ld-pick]', {timeout: 20000}); const ids = await p.$$eval('[data-pp-picker] [data-ld-pick]', x => x.map(e => e.dataset.ldPick)); assert.ok(ids.includes('chateaux'), 'châteaux'); assert.ok(ids.length > 50, 'beaucoup de données : ' + ids.length);
                    await p.check('[data-pp-kind][value="mine"]'); await p.fill('[data-pp-mine]', 'Tulle ; 45.2694 ; 1.768\nUssel ; 45.548 ; 2.31\nBrive ; 45.159 ; 1.533'); await p.click('[data-cq-go]');
                    await prevHas(/data-pp-n="3"/).catch(async () => { throw new Error('mes points : ' + await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent)); });
                    let h = await preview(); assert.match(phraseOf(h), /de la famille vivait plus près de (Tulle|Ussel|Brive)/); assert.doesNotMatch(h, SECRET);
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-pp-kind]'); await p.check('[data-pp-kind][value="fam"]'); await p.click('[data-cq-go]');
                    await prevHas(/data-pp-n="5"/).catch(async () => { throw new Error('famille : ' + await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent)); });
                    h = await preview(); assert.doesNotMatch(h, SECRET, 'ni vivant ni fiche confidentielle'); assert.doesNotMatch(h, /Personne #|\(#\d+\)/); await noSide(); await shot(p, `plusproche-famille-${tag}`);
                });
                await t(`les réglages : simples d’abord, puis « ⚙️ Réglages avancés ▸ » ; les habitants choisissables (${label})`, async () => {
                    await p.click('[data-dg-tab="opts"]').catch(() => p.click('[data-dg-tab="settings"]'));
                    await p.waitForSelector('[data-opt="adv"]', {state: 'attached', timeout: 15000}); assert.equal(!!await p.$('[data-opt="pal"]'), false, 'les couleurs : cachées au départ');
                    await p.$eval('[data-opt="adv"]', el => { el.checked = true; el.dispatchEvent(new Event('input', {bubbles: true})); });
                    await p.waitForSelector('[data-opt="pal"]', {state: 'attached', timeout: 15000}); assert.ok(!!await p.$('[data-opt="era"]'), 'les frontières de l’époque');
                    await p.waitForFunction(() => { const o = document.querySelector('[data-opt="count"] option[value="pop"]'); return o && !o.disabled; }, null, {timeout: 30000});
                    await p.selectOption('[data-opt="count"]', 'pop'); await prevHas(/data-pp-count="pop"/); assert.match(phraseOf(await preview()), /des habitants \(\d{4}\)/);
                    await p.selectOption('[data-opt="count"]', 'fam'); await prevHas(/data-pp-count="fam"/);
                    await noSide(); await shot(p, `plusproche-reglages-${tag}`);
                });
                await t(`clic sur une zone : son nom et sa part (${label})`, async () => {
                    const q = await zonePoint('Tulle'); await p.mouse.click(q.x, q.y); await p.waitForSelector('.hb-pop', {timeout: 5000});
                    const txt = await p.$eval('.hb-pop', e => e.textContent); assert.match(txt, /Zone de [^:]+ : \d+ % de la famille|Zone de [^:]+ : < 1 % de la famille/, txt);
                    await p.evaluate(() => document.querySelector('.hb-pop')?.remove()); await noSide();
                });
                await t(`export : SVG valide qui s’ouvre comme une image (${label})`, async () => {
                    const bad = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, out = [], sp = {kind: 'nearestmap', ...R.KINDS.nearestmap.sample()};
                        const svg = R.svg(await R.KINDS.nearestmap.resolve(sp), 1200);
                        if (!/class="pp-cell"/.test(svg)) out.push('pas de zones'); if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push('XML');
                        if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push('image');
                        return out; });
                    assert.deepEqual(bad, []);
                });
                await t(`mode consultation : le clic montre la zone mais ne change rien ; pas d’atelier (${label})`, async () => {
                    await p.evaluate(() => document.body.classList.add('is-kiosk'));
                    const q = await zonePoint('Tulle'); await p.mouse.click(q.x, q.y); await p.waitForSelector('.hb-pop');
                    assert.ok(await p.$eval('.hb-pop [data-hb-act="loupe"]', b => b.disabled), 'loupe éteinte'); assert.ok(await p.$eval('.hb-pop [data-hb-act="pin"]', b => b.disabled), 'classement éteint');
                    assert.doesNotMatch(await preview(), SECRET);
                    await p.evaluate(() => { document.body.classList.remove('is-kiosk'); document.querySelector('.hb-pop')?.remove(); }); await closeAll(p);
                });
                await t(`aucune erreur dans la console (${label})`, () => { assert.deepEqual(errors, [], errors.more ? `et ${errors.more} de plus` : undefined); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { if (proc) proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.PP_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Carte « Le plus proche de… » : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
