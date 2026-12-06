#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ⑂ Branches, trains de banlieue, lignes futures et cartes des grandes listes :
 *     node tests/test-metros-branches.js
 * Deux villes inventées (tests/fixtures/metros/fourches-essai.osm, catalogue-fourches.json) passées par les VRAIS scripts (sources.sh avec
 * osmium, build.js) :
 *  - Lutèce : métro 13 et 7 à deux branches (Saint-Denis – Université / Les Courtilles ; Mairie d'Ivry / Villejuif – Louis Aragon), une
 *    vraie boucle (2, roundtrip=yes), un tram T1 dont la relation finit par son premier arrêt (le long trait Asnières → Noisy-le-Sec du plan
 *    de Paris), RER A–E (B vers l'aéroport ET Mitry, C à trois branches), Transilien H, J, L, et un TGV, un Intercités, un TER (pas gardés),
 *    la ligne 15 en travaux (ouverture prévue en 2031) avec deux stations futures ; PACK_V 3 : des lignes futures qui ne sont QUE des voies
 *    (railway=construction + construction=subway, railway=proposed + proposed=light_rail : la 16 « Mazaud – Lacombe – Durand – Valombre »,
 *    la 18 « Valombre-Nord – Lacombe-Ouest », année par Wikidata), la voie de la 15 (relation déjà là : pas en double, elle prend le tracé),
 *    et des voies à laisser (raccordement court, voie sans nom, LGV, ligne hors de la ville) ;
 *  - Tannburg : S-Bahn S1 et S8 (un ICE et un RE pas gardés), métro U1.
 * Le pack : br (branches), loop, geo réuni (le tronc une seule fois, coupé au carré de la ville), mode train, fut {lines, rows}, PACK_V 3.
 * Le diagramme « Plan de métro » (« 🚇 Un vrai réseau… ») : chaque branche (13, 7) sans tronçon en double, le terminus de chaque branche ;
 * 🚧 les lignes futures au choix (cachées au départ), en pointillé, l'année prévue au survol.
 * Le plan : chaque branche dessinée, aucun trait plus long que 6 × la médiane de la ligne (et 3 km), T1 sans trait d'un terminus à
 * l'autre, le groupe « Trains de banlieue / RER » à montrer / cacher, 🚧 lignes et stations futures (cachées au départ ; en pointillé
 * réglable ; l'année prévue au survol), la fiche d'une ligne à branches, la liste des stations (état « En travaux »).
 * Les cartes des listes : une grande liste (20 000 lignes) → un échantillon réparti, puis en zoomant les points de la zone arrivent tout
 * seuls (tous, dans le temps imparti).
 * Avec LCNDA_METROS_REAL_DIR=<dossier avec tu-metro_fr_paris.json.gz et telech-u-manifest.json> (la version GitHub telech-u-metros) :
 * le vrai Paris aussi (T1 sans saut, la carte de la liste au zoom de Paris : des stations, des lignes dont les stations sont à l'écran).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const {spawn, spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const FIXD = path.join(__dirname, 'fixtures/metros');
const PORT = Number(process.env.METROS_BR_PORT || 20933);
const LU = 'tu-metro_fr_lutece', TA = 'tu-metro_de_tannburg';
const REAL = process.env.LCNDA_METROS_REAL_DIR || '';
let failed = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, +(process.env.MTR_LINES || 8)).join('\n  ')); } };
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-mbr-')), srcDir = path.join(work, 'src'), out = path.join(work, 'sortie');
const envB = {...process.env, LCNDA_METROS_CATALOGUE: path.join(FIXD, 'catalogue-fourches.json'), LCNDA_METROS_LOCAL: path.join(FIXD, 'fourches-essai.osm'), LCNDA_METROS_DATE: '2026-12-06'};
function build(p) {
    const d = path.join(srcDir, 'ville-' + p); fs.mkdirSync(d, {recursive: true});
    let r = spawnSync('bash', [path.join(root, 'scripts/metros-monde/sources.sh'), 'ville', p, srcDir], {env: envB, encoding: 'utf8'});
    if (r.status !== 0) throw new Error(r.stderr + r.stdout);
    // Wikidata : une station future connue seulement de Wikidata (P5817 : en travaux) ; rien d'autre
    const wd = p === 'lutece' ? {stations: {results: {bindings: [{s: {value: 'http://www.wikidata.org/entity/Q90009001'}, sLabel: {value: 'Saint-Cloud (15)'}, t: {value: 'http://www.wikidata.org/entity/Q928830'},
        coord: {value: 'Point(2.215 48.84)'}, open: {value: '2031-01-01T00:00:00Z'}, use: {value: 'http://www.wikidata.org/entity/Q12377751'}}]}},
        // la ligne 18 (Q90009018, seulement des voies en projet, wikidata= sur la voie) : ouverture prévue en 2033
        lines: {results: {bindings: [{s: {value: 'http://www.wikidata.org/entity/Q90009001'}, line: {value: 'http://www.wikidata.org/entity/Q90009018'}, lineLabel: {value: 'ligne 18'}, lopen: {value: '2033-01-01T00:00:00Z'}}]}}} : {};
    fs.writeFileSync(path.join(d, 'wd.json'), JSON.stringify(wd)); fs.writeFileSync(path.join(d, 'img.json'), '{}');
    r = spawnSync(process.execPath, [path.join(root, 'scripts/metros-monde/build.js'), 'ville', p, srcDir, out], {env: envB, encoding: 'utf8'});
    if (r.status !== 0) throw new Error(r.stderr + r.stdout);
}

async function main() {
    if (spawnSync('osmium', ['--version']).error) { console.log('… osmium absent : essai sauté'); return; }
    build('lutece'); build('tannburg');
    const B = require(path.join(root, 'scripts/metros-monde/build.js'));
    const pack = id => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(out, id + '.json.gz'))));
    const L = pack(LU), G = pack(TA);
    const allRows = P => P.rows.concat(P.fut?.rows || []), nameOf = P => { const m = new Map(allRows(P).map(r => [r[0], r[1]])); return id => m.get(id); };
    const line = (P, ref) => P.lines.concat(P.fut?.lines || []).find(l => l.ref === ref);
    const ends = (P, l) => { const n = nameOf(P); return new Set((l.br || [l.stops]).flatMap(b => [n(b[0]), n(b[b.length - 1])])); };
    const segs = (P, seq) => { const by = new Map(allRows(P).map(r => [r[0], r])); const o = []; for (let i = 1; i < seq.length; i++) { const a = by.get(seq[i - 1]), b = by.get(seq[i]); o.push(km(a[3], a[4], b[3], b[4])); } return o; };

    await t('le pack : PACK_V 3 ; 13 et 7 avec leurs deux branches (br), tous leurs arrêts ; le tronc dessiné une seule fois', () => {
        assert.equal(B.PACK_V, 3);
        const l13 = line(L, '13'), l7 = line(L, '7'), n = nameOf(L);
        assert.equal(l13.br.length, 2); assert.equal(l7.br.length, 2, 'l’autre sens et le service partiel ne sont pas des branches');
        for (const w of ['Saint-Denis – Université', 'Les Courtilles', 'Montparnasse']) assert.ok(ends(L, l13).has(w), '13 : ' + w);
        for (const w of ['Villejuif – Louis Aragon', "Mairie d'Ivry", 'Opéra']) assert.ok(ends(L, l7).has(w), '7 : ' + w);
        const st13 = new Set(l13.br.flat().map(n));
        for (const w of ['Brochant', 'Mairie de Clichy', 'Les Courtilles', 'Guy Môquet']) assert.ok(st13.has(w), w);
        assert.deepEqual(l13.stops, l13.br[0], 'stops : la plus longue branche (comme avant)');
        assert.ok(L.rows.filter(r => r[1] === 'Mairie de Clichy' || r[1] === 'Le Kremlin-Bicêtre').every(r => r[5].length === 1), 'les arrêts des branches ont leur ligne');
        assert.equal(l13.geo.length, 2, 'deux morceaux : le tronc avec une branche, puis l’autre branche');
        const key = p => p.map(q => q.join(',')).join(' '), trunk = l13.geo.flat().filter(q => q[0] === 48.875 && q[1] === 2.325);
        assert.equal(trunk.length, 1, 'Saint-Lazare : le tronc n’est pas dessiné deux fois ' + key(l13.geo.flat()));
    });
    await t('le pack : T1 ne revient pas à son premier arrêt ; la 2 (roundtrip=yes) est une vraie boucle', () => {
        const t1 = line(L, 'T1'), n = nameOf(L);
        assert.equal(new Set(t1.stops).size, t1.stops.length, 'aucun arrêt deux fois');
        assert.deepEqual([n(t1.stops[0]), n(t1.stops[t1.stops.length - 1])], ['Noisy-le-Sec', 'Asnières – Quatre Routes']);
        assert.ok(Math.max(...segs(L, t1.stops)) < 5, 'pas de trait de 14 km (Asnières → Noisy-le-Sec)');
        const l2 = line(L, '2'); assert.equal(l2.loop, true); assert.equal(l2.stops[0], l2.stops[l2.stops.length - 1]);
    });
    await t('le pack : RER A–E et Transilien H, J, L (mode train, couleur, ref) ; B vers l’aéroport ET Mitry, C à trois branches ; ni TGV, ni Intercités, ni TER', () => {
        for (const r of ['A', 'B', 'C', 'D', 'E', 'H', 'J', 'L']) { const l = line(L, r); assert.ok(l, r); assert.equal(l.mode, 'train', r); assert.match(l.colour, /^#[0-9a-f]{6}$/, r); }
        assert.equal(line(L, 'A').colour, '#e3051c');
        const b = ends(L, line(L, 'B')); assert.ok(b.has('Aéroport Charles de Gaulle 2') && b.has('Mitry – Claye') && b.has('Bourg-la-Reine'), [...b].join(', '));
        const c = ends(L, line(L, 'C')); for (const w of ['Issy', 'Pontoise (Lutèce)', 'Ivry-sur-Seine']) assert.ok(c.has(w), w);
        for (const r of ['TGV', 'IC', 'TER']) assert.equal(line(L, r), undefined, r);
        assert.ok(L.modes.includes('train'));
        // le tracé du B : coupé au carré de la ville (+ 5 %)
        const box = [2.35 - 10 / (111 * Math.cos(48.86 * Math.PI / 180)), 48.86 - 10 / 111, 2.35 + 10 / (111 * Math.cos(48.86 * Math.PI / 180)), 48.86 + 10 / 111];
        assert.ok(line(L, 'B').geo.flat().every(q => q[0] <= box[3] + .01 && q[1] <= box[2] + .02), JSON.stringify(line(L, 'B').geo));
        const sb = ['S1', 'S8'].map(r => line(G, r)); assert.ok(sb.every(l => l && l.mode === 'train'), 'S-Bahn de Tannburg');
        assert.equal(line(G, 'ICE 5'), undefined); assert.equal(line(G, 'RE 2'), undefined); assert.equal(line(G, 'U1').mode, 'subway');
    });
    await t('le pack : 🚧 la 15 en travaux (2031) et ses stations futures, à part (fut) ; rien de futur dans lines / rows', () => {
        assert.equal(L.lines.find(l => l.ref === '15'), undefined, 'pas avec les lignes ouvertes (les versions d’avant de l’app les montreraient)');
        const l15 = L.fut.lines.find(l => l.ref === '15'); assert.equal(l15.state, 'construction'); assert.equal(l15.opened, 2031);
        const fr = L.fut.rows.map(r => [r[1], r[2], r[8], r[6]]);
        assert.ok(fr.some(r => r[0] === "Fort d'Issy – Vanves – Clamart" && r[1] === 'metro' && r[2] === 'construction' && r[3] === 2031), JSON.stringify(fr));
        assert.ok(fr.some(r => r[0] === 'Châtillon – Montrouge (15)'), 'construction:railway=station');
        assert.ok(fr.some(r => r[0] === 'Saint-Cloud (15)' && r[2] === 'construction'), 'Wikidata P5817 : en travaux');
        assert.ok(L.rows.every(r => r[8] === 'open' || r[8] === 'closed'));
        const vj = L.rows.find(r => r[1] === 'Villejuif – Louis Aragon'); assert.ok(vj[5].includes(l15.id), 'la station ouverte sait que la 15 y passera');
    });
    await t('le pack : 🚧 les lignes futures faites seulement de voies (16 en travaux, 18 en projet) : stations dans l’ordre, tracé, année ; la 15 pas en double ; rien pour les voies à laisser', () => {
        const n = nameOf(L), l16 = line(L, '16'), l18 = line(L, '18');
        assert.ok(l16 && L.fut.lines.includes(l16) && !L.lines.some(l => l.ref === '16'), 'la 16 avec les lignes futures (fut), pas avec les ouvertes');
        assert.deepEqual([l16.state, l16.mode, l16.opened, l16.colour, l16.osm, l16.name], ['construction', 'subway', 2030, '#f3a4ba', 'way/5100', 'Ligne 16'], 'construction:end_date=2030 ; colour= ; la plus petite voie');
        const s16 = l16.stops.map(n); assert.ok(['Mazaud,Lacombe,Durand – Valombre', 'Durand – Valombre,Lacombe,Mazaud'].includes(s16.join(',')), 'dans l’ordre le long de la voie : ' + s16);
        assert.ok(!s16.includes('Valombre (tram)'), 'un arrêt de tram futur près d’une voie de métro : pas sur la ligne');
        const pts = l16.geo.flat(); assert.ok(pts.some(q => q[0] === 48.806 && q[1] === 2.45), 'la voie sans nom qui touche la 16 en fait partie : ' + JSON.stringify(l16.geo));
        assert.ok(pts.some(q => q[0] === 48.8 && q[1] === 2.4) && pts.some(q => q[0] === 48.808 && q[1] === 2.47), 'les deux bouts');
        assert.deepEqual([l18.state, l18.mode, l18.opened, l18.stops.map(n).sort().join(',')], ['proposed', 'light_rail', 2033, 'Lacombe-Ouest,Valombre-Nord'], 'en projet ; l’année de Wikidata');
        const l15 = L.fut.lines.filter(l => l.ref === '15'); assert.equal(l15.length, 1, 'la 15 (relation) et sa voie « Ligne 15 Sud » : une seule ligne');
        assert.ok(l15[0].geo?.flat().some(q => q[0] === 48.812 && q[1] === 2.302), 'la 15 prend le tracé de sa voie');
        for (const w of ['Raccordement', 'LGV', 'Ligne 17']) assert.ok(!L.fut.lines.some(l => l.name.includes(w)), w);
        assert.equal(L.fut.lines.length, 3, L.fut.lines.map(l => l.name).join(', '));
        const ma = L.fut.rows.find(r => r[1] === 'Mazaud'); assert.ok(ma[5].includes(l16.id) && ma[2] === 'metro' && ma[8] === 'construction');
        assert.ok(L.rows.every(r => !r[5].includes(l16.id)), 'aucune station ouverte sur la 16');
    });

    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) {} }
    if (!chromium) { console.log('… navigateur absent : la suite est sautée'); return; }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-mbr-d-')), gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir);
    const man = JSON.parse(fs.readFileSync(path.join(out, 'telech-u-manifest.json'), 'utf8'));
    for (const id of [LU, TA]) fs.copyFileSync(path.join(out, id + '.json.gz'), path.join(gpDir, id + '.json.gz'));
    const index = JSON.parse(fs.readFileSync(path.join(out, 'metros-monde.json'), 'utf8'));
    const realOk = REAL && fs.existsSync(path.join(REAL, 'tu-metro_fr_paris.json.gz'));
    if (realOk) { const rm = JSON.parse(fs.readFileSync(path.join(REAL, 'telech-u-manifest.json'), 'utf8')); man.packs['tu-metro_fr_paris'] = rm.packs['tu-metro_fr_paris']; fs.copyFileSync(path.join(REAL, 'tu-metro_fr_paris.json.gz'), path.join(gpDir, 'tu-metro_fr_paris.json.gz'));
        const ri = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/geo/metros-monde.json'), 'utf8')); index.villes.push(ri.villes.find(v => v.p === 'paris')); }
    fs.writeFileSync(path.join(gpDir, 'telech-u-manifest.json'), JSON.stringify(man));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1)");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${PORT}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${PORT}/`;
    for (let i = 0; i < 150; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch(), errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); } catch (_) {} });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        await ctx.route(/assets\/data\/geo\/metros-monde\.json/, r => r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(index)}));
        const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /heritage-metros|app-listes-donnees|mini-carte/.test(m.text())) errs.push(m.text()); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.metros && window.LCNDA_EXT?.grandsPacks && window.LCNDA_EXT?.dataListsEngine && window.LCNDA_EXT?.miniMap, null, {timeout: 60000});
        await p.evaluate(() => localStorage.removeItem('lcnda-metros-plan'));
        for (const id of [LU, TA].concat(realOk ? ['tu-metro_fr_paris'] : [])) {
            await p.evaluate(id => window.LCNDA_EXT.metros.install(id), id);
            await p.waitForFunction(id => window.LCNDA_EXT.metros.isInstalled(id), id, {timeout: 60000});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        }
        /** tous les traits d'une ligne (km) : chaque segment, la médiane, le plus long */
        const traits = (pk, ref, trace) => p.evaluate(async ([pk, ref, trace]) => { const M = window.LCNDA_EXT.metros, P = await M.load(pk), l = P.lines.find(x => x.ref === ref), r = Math.PI / 180;
            const km = (q, w) => 12742 * Math.asin(Math.sqrt(Math.sin((w[0] - q[0]) * r / 2) ** 2 + Math.cos(q[0] * r) * Math.cos(w[0] * r) * Math.sin((w[1] - q[1]) * r / 2) ** 2));
            const ps = M.pathsOf(P, l, trace), s = ps.flatMap(pc => pc.slice(1).map((q, i) => ({d: km(pc[i], q), a: pc[i], b: q})));
            const m = s.map(x => x.d).sort((a, b) => a - b)[s.length >> 1] || 0; return {pieces: ps.length, segs: s, med: m, max: Math.max(0, ...s.map(x => x.d))}; }, [pk, ref, trace]);
        const plan = '.mtr-plan-dlg[open]', host = `${plan} [data-mtr-pl-map]`;
        const openPlan = async id => { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await p.evaluate(id => window.LCNDA_EXT.metros.networkPlan(id), id); await p.waitForSelector(`${plan} .mtr-pl-map [data-mm-ready] .mm-lines polyline`, {timeout: 20000}); };
        const shown = () => p.$eval(host, m => m.dataset.mtrLines.split(',').filter(Boolean));

        await t('🗺 Plan (d’une station à l’autre) : 13 et 7 dessinées avec leurs deux branches, sans trait en double ; leurs stations sur la carte', async () => {
            await openPlan(LU);
            const r = await p.evaluate(async pk => { const M = window.LCNDA_EXT.metros, P = await M.load(pk), get = ref => P.lines.find(l => l.ref === ref);
                const ends = l => M.pathsOf(P, l, 'stops').flatMap(pc => [pc[0], pc[pc.length - 1]].map(q => P.stations.find(s => Math.abs(s.lat - q[0]) < 1e-6 && Math.abs(s.lon - q[1]) < 1e-6)?.name));
                const seg = l => { const k = M.pathsOf(P, l, 'stops').flatMap(pc => pc.slice(1).map((q, i) => [pc[i], q].map(x => x.join(',')).sort().join('|'))); return [k.length, new Set(k).size]; };
                return {e13: ends(get('13')), e7: ends(get('7')), s13: seg(get('13')), s7: seg(get('7')), l13: get('13').id}; }, LU);
            for (const w of ['Saint-Denis – Université', 'Les Courtilles', 'Montparnasse']) assert.ok(r.e13.includes(w), '13 : ' + w + ' ' + r.e13);
            for (const w of ['Villejuif – Louis Aragon', "Mairie d'Ivry"]) assert.ok(r.e7.includes(w), '7 : ' + w + ' ' + r.e7);
            assert.equal(r.s13[0], r.s13[1], 'aucun tronçon dessiné deux fois'); assert.equal(r.s7[0], r.s7[1]);
            assert.ok(await p.$$eval(`${host} .mm-lines polyline[data-mm-line="mtr-l|${r.l13}"]`, ls => ls.length) >= 2, 'deux traits pour la 13');
            const names = await p.$$eval(`${host} .h-map-point.mtr-pt title`, ts => ts.map(x => x.textContent));
            for (const w of ['Mairie de Clichy', 'Les Courtilles', 'Le Kremlin-Bicêtre', 'Villejuif – Louis Aragon']) assert.ok(names.includes(w), w);
        });
        await t('🗺 Plan : aucun trait plus long que 6 × la médiane de sa ligne (et 3 km) ; T1 sans trait Noisy-le-Sec ↔ Asnières (les deux tracés)', async () => {
            const refs = await p.evaluate(async pk => (await window.LCNDA_EXT.metros.load(pk)).lines.filter(l => !l.fut).map(l => l.ref), LU);
            for (const trace of ['stops', 'geo']) for (const ref of refs) { const x = await traits(LU, ref, trace); assert.ok(x.max <= Math.max(3, 6 * x.med) + 1e-9, `${trace} ${ref} : ${x.max.toFixed(2)} km (médiane ${x.med.toFixed(2)})`); }
            const t1 = await traits(LU, 'T1', 'stops'), far = t1.segs.filter(s => (Math.abs(s.a[0] - 48.896) < 1e-6 && Math.abs(s.b[0] - 48.927) < 1e-6) || (Math.abs(s.b[0] - 48.896) < 1e-6 && Math.abs(s.a[0] - 48.927) < 1e-6));
            assert.equal(far.length, 0, 'T1 : pas de terminus à terminus'); assert.equal(t1.pieces, 1);
            // un vieux pack (avant PACK_V 2 : T1 qui revient à Noisy, pas de br) : la visionneuse remet les arrêts en ordre toute seule
            const old = await p.evaluate(async pk => { const M = window.LCNDA_EXT.metros, P0 = await M.load(pk), raw = {fields: ['id', 'name', 'kind', 'lat', 'lon', 'lines', 'opened', 'closed', 'state', 'wd', 'osm', 'img', 'entrances', 'place', 'src'],
                rows: P0.stations.map(s => [s.id, s.name, s.kind, s.lat, s.lon, s.lines, null, null, 'open', '', '', '', 0, '', []]), lines: P0.lines.filter(l => !l.fut).map(l => ({id: l.id, ref: l.ref, name: l.name, mode: l.mode, colour: l.colour, stops: l.ref === 'T1' ? l.stops.concat([l.stops[0]]) : l.stops.concat(l.ref === '7' ? [l.stops[1]] : [])}))};
                const P = M.normalize('tu-metro_fr_vieux', raw), l = P.lines.find(x => x.ref === 'T1'), ps = M.pathsOf(P, l, 'stops'), l7 = M.pathsOf(P, P.lines.find(x => x.ref === '7'), 'stops');
                return {n: ps.length, last: ps[ps.length - 1][ps[ps.length - 1].length - 1], first: ps[0][0], pts7: l7.flat().length}; }, LU);
            assert.equal(old.n, 1); assert.notDeepEqual(old.last, old.first, 'vieux pack : pas de retour au premier arrêt');
        });
        await t('🗺 Plan : le groupe « Trains de banlieue / RER » se montre et se cache d’un clic ; les autres restent', async () => {
            const ids = await p.evaluate(async pk => { const P = await window.LCNDA_EXT.metros.load(pk); return {train: P.lines.filter(l => l.mode === 'train').map(l => l.id), metro: P.lines.filter(l => l.mode === 'subway' && !l.fut).map(l => l.id)}; }, LU);
            assert.equal(ids.train.length, 8);
            const heads = await p.$$eval(`${plan} [data-mtr-pl-gtog]`, bs => bs.map(b => b.dataset.mtrPlGtog));
            assert.deepEqual(heads, ['metro', 'tram', 'train'], 'pas de groupe 🚧 tant que les lignes futures sont cachées');
            assert.equal((await shown()).filter(x => ids.train.includes(x)).length, 8, 'les trains de banlieue montrés au départ');
            await p.click(`${plan} [data-mtr-pl-gtog="train"]`);
            await p.waitForFunction(([sel, tr]) => !document.querySelector(sel).dataset.mtrLines.split(',').some(x => tr.includes(x)), [host, ids.train], {timeout: 10000});
            const s = await shown(); assert.ok(ids.metro.every(x => s.includes(x)), 'le métro reste');
            assert.equal(await p.$eval(`${plan} [data-mtr-pl-gtog="train"]`, b => b.getAttribute('aria-pressed')), 'false');
            await p.click(`${plan} [data-mtr-pl-gtog="train"]`);
            await p.waitForFunction(([sel, tr]) => tr.every(x => document.querySelector(sel).dataset.mtrLines.split(',').includes(x)), [host, ids.train], {timeout: 10000});
        });
        await t('🗺 Plan : 🚧 lignes et stations futures cachées au départ ; montrées : en pointillé (réglable), stations creuses, l’année prévue au survol, leur groupe', async () => {
            assert.equal(await p.$(`${host} .mm-lines polyline.mtr-fut-line`), null); assert.equal(await p.$(`${host} .h-map-point.mtr-fut`), null);
            assert.equal(await p.$$eval(`${plan} [data-mtr-pl-row]`, rs => rs.filter(r => /🚧/.test(r.textContent)).length), 0);
            await p.check(`${plan} [data-mtr-pl-show="fut"]`);
            await p.waitForSelector(`${host} .mm-lines polyline.mtr-fut-line`, {timeout: 10000});
            const fl = await p.$$eval(`${host} .mm-lines polyline.mtr-fut-line`, ls => ls.map(l => [l.getAttribute('stroke-dasharray'), l.getAttribute('opacity'), l.querySelector('title')?.textContent || '']));
            assert.ok(fl.length >= 3 && fl.every(x => x[0] === '10 7' && x[1] === '0.7' && /travaux|projet/.test(x[2])), JSON.stringify(fl));
            assert.ok(fl.some(x => /\b15\b/.test(x[2]) && /2031/.test(x[2]) && /travaux/.test(x[2])), '15 : 2031');
            assert.ok(fl.some(x => /Ligne 16/.test(x[2]) && /2030/.test(x[2]) && /travaux/.test(x[2])), '16 (seulement des voies) : 2030 au survol');
            assert.ok(fl.some(x => /Ligne 18/.test(x[2]) && /2033/.test(x[2]) && /projet/.test(x[2])), '18 (en projet) : 2033 au survol');
            assert.ok(await p.$(`${host} .mm-lines polyline.mtr-fut-line[data-mm-line="mtr-l|w5100"]`), 'la 16 dessinée (d’une station à l’autre)');
            const fp = await p.$$eval(`${host} .h-map-point.mtr-fut`, gs => gs.map(g => [g.querySelector('title').textContent, g.querySelector('circle').getAttribute('stroke-dasharray')]));
            assert.ok(fp.some(x => /Fort d'Issy/.test(x[0]) && /2031/.test(x[0]) && x[1]), JSON.stringify(fp));
            assert.ok(fp.some(x => /Mazaud/.test(x[0]) && x[1]) && fp.some(x => /Durand – Valombre/.test(x[0])), 'les stations de la 16, creuses');
            assert.ok(await p.$(`${plan} [data-mtr-pl-gtog="fut"]`), 'le groupe « En projet / en travaux »');
            assert.match(await p.$eval(`${plan} [data-mtr-pl-grp="fut"]`, g => g.textContent), /En projet \/ en travaux/);
            assert.ok(await p.$$eval(`${plan} [data-mtr-pl-row]`, rs => rs.some(r => /🚧/.test(r.textContent) && /2031/.test(r.textContent))));
            await p.selectOption(`${plan} [data-mtr-pl-fdash]`, 'dots');
            await p.waitForFunction(sel => [...document.querySelectorAll(sel + ' .mm-lines polyline.mtr-fut-line')].every(l => l.getAttribute('stroke-dasharray') === '1 6'), host, {timeout: 10000});
            await p.$eval(`${plan} [data-mtr-pl-op="fop"]`, i => { i.value = '40'; i.dispatchEvent(new Event('input', {bubbles: true})); });
            await p.waitForFunction(sel => [...document.querySelectorAll(sel + ' .mm-lines polyline.mtr-fut-line')].every(l => l.getAttribute('opacity') === '0.4'), host, {timeout: 10000});
            const pr = await p.evaluate(() => JSON.parse(localStorage.getItem('lcnda-metros-plan'))); assert.deepEqual([pr.fut, pr.fdash, pr.fop], [true, 'dots', 40], 'gardé');
            await p.uncheck(`${plan} [data-mtr-pl-show="fut"]`);
            await p.waitForFunction(sel => !document.querySelector(sel + ' .mm-lines polyline.mtr-fut-line') && !document.querySelector(sel + ' .h-map-point.mtr-fut'), host, {timeout: 10000});
            assert.equal(await p.$(`${plan} [data-mtr-pl-gtog="fut"]`), null);
        });
        await t('390 px et 1440 px, clair et sombre, 🚧 et les groupes montrés : rien ne déborde ; groupes à bords nets', async () => {
            await p.check(`${plan} [data-mtr-pl-show="fut"]`); await p.waitForSelector(`${plan} [data-mtr-pl-gtog="fut"]`);
            for (const [w, h] of [[390, 844], [1440, 900]]) for (const theme of ['light', 'dark']) {
                await p.setViewportSize({width: w, height: h});
                await p.evaluate(th => { if (th === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme'); }, theme);
                await sleep(250);
                const ok = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && [...document.querySelectorAll('dialog[open]')].every(d => { const r = d.getBoundingClientRect(); return r.right <= window.innerWidth + 1 && r.left >= -1 && d.scrollWidth <= d.clientWidth + 1; }));
                assert.ok(ok, `${w} px ${theme} : ça déborde`);
                const g = await p.$eval(`${plan} [data-mtr-pl-gtog="train"]`, b => { const c = getComputedStyle(b); return [c.borderRadius, c.borderTopStyle, c.backgroundColor]; });
                assert.equal(g[0], '0px'); assert.equal(g[1], 'solid'); if (theme === 'dark') assert.equal(g[2], 'rgb(26, 26, 26)');
                if (process.env.MTR_SHOTS) await p.screenshot({path: path.join(process.env.MTR_SHOTS, `plan-${w}-${theme}.png`), fullPage: false});
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900});
            await p.uncheck(`${plan} [data-mtr-pl-show="fut"]`);
        });
        await t('📊 Plan de métro (metroSpec) : 13 et 7 avec toutes leurs branches, chaque tronçon une fois, une ligne par branche (son terminus, même couleur)', async () => {
            const r = await p.evaluate(async pk => { const M = window.LCNDA_EXT.metros, P = await M.load(pk), id = ref => P.lines.find(l => l.ref === ref && !l.fut).id;
                const s = M.metroSpec(P, [id('13'), id('7')], {geo: true, dates: true}), by = {}; s.rows.forEach(x => (by[x.line] ||= []).push(x.stop));
                const edges = []; Object.values(by).forEach(st => st.slice(1).forEach((x, i) => edges.push([st[i], x].sort().join('|'))));
                return {lines: s.lines, by, edges, colours: P.lines.filter(l => ['13', '7'].includes(l.ref)).map(l => l.colour)}; }, LU);
            assert.equal(r.lines.length, 4, 'deux lignes, deux branches : ' + r.lines.map(l => l.name).join(' ; '));
            assert.equal(new Set(r.edges).size, r.edges.length, 'aucun tronçon deux fois');
            const all = Object.values(r.by).flat();
            for (const w of ['Saint-Denis – Université', 'Les Courtilles', 'Mairie de Clichy', 'Brochant', 'Montparnasse', 'Villejuif – Louis Aragon', "Mairie d'Ivry", 'Le Kremlin-Bicêtre', 'Opéra']) assert.ok(all.includes(w), w);
            const br = r.lines.filter(l => / → /.test(l.name)); assert.equal(br.length, 2);
            assert.ok(br.some(l => /Les Courtilles|Saint-Denis – Université/.test(l.name)) && br.some(l => /Villejuif – Louis Aragon|Mairie d'Ivry/.test(l.name)), 'le terminus de chaque branche : ' + br.map(l => l.name));
            for (const b of br) { const st = r.by[b.name], term = b.name.split(' → ')[1]; assert.ok(st[0].startsWith(term) || st[st.length - 1].startsWith(term), b.name + ' : ' + st); assert.ok(r.colours.includes(b.color), 'même couleur'); }
            assert.ok(r.by[br[0].name].length >= 2 && r.by[br[0].name].length < 5, 'une branche part de sa fourche : ' + r.by[br[0].name]);
        });
        await t('📊 Plan de métro « 🚇 Un vrai réseau… » : 🚧 lignes futures cachées au départ ; cochées : en pointillé, l’année au survol ; les branches dessinées', async () => {
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            const pick = async (fut) => {
                await p.evaluate(() => { window.__ed = window.LCNDA_EXT.openDiagramEditor(null, {kind: 'metro'}); });
                await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg', {timeout: 20000});
                await p.click('[data-dg-tab="app"]');
                await p.waitForSelector('[data-dg-kapp] option[value="net:real"]', {state: 'attached', timeout: 10000});
                await p.selectOption('[data-dg-kapp]', 'net:real'); await p.click('[data-dg-kappgo]');
                await p.waitForSelector('dialog[open] [data-mtr-pick-city]', {timeout: 10000});
                await p.selectOption('dialog[open] [data-mtr-pick-city]', LU);
                await p.waitForSelector('dialog[open] [data-mtr-pick-lines] [data-mtr-pick-fut]', {timeout: 10000});
                assert.equal(await p.$eval('dialog[open] [data-mtr-pick-futset]', f => f.hidden), true, '🚧 cachées au départ');
                assert.ok(!(await p.$$eval('dialog[open] input[name=ln]', is => is.map(i => i.value))).includes('w5100'), 'la 16 pas avec les lignes ouvertes');
                await p.$$eval('dialog[open] input[name=ln]', is => is.forEach(i => { i.checked = false; }));
                const id13 = await p.evaluate(async pk => (await window.LCNDA_EXT.metros.load(pk)).lines.find(l => l.ref === '13').id, LU);
                await p.check(`dialog[open] input[name=ln][value="${id13}"]`);
                if (fut) { await p.check('dialog[open] [data-mtr-pick-fut]'); assert.equal(await p.$eval('dialog[open] [data-mtr-pick-futset]', f => f.hidden), false);
                    assert.ok(await p.$eval('dialog[open] input[name=lnf][value="w5100"]', i => i.checked), 'la 16 cochée dans les lignes futures'); }
                await p.click('dialog[open] .modal-actions [type=submit]');
                await p.waitForFunction(() => /Plan de métro : \d+ lignes/.test(document.querySelector('dialog.h-dg-dlg[open] [data-dg-preview] svg desc')?.textContent || ''), null, {timeout: 20000});
                await p.waitForFunction(() => /Les Courtilles/.test(document.querySelector('dialog.h-dg-dlg[open] [data-dg-preview] svg')?.outerHTML || ''), null, {timeout: 20000});
                const svg = await p.$eval('dialog.h-dg-dlg[open] [data-dg-preview] svg', s => s.outerHTML);
                if (process.env.MTR_SHOTS) await (await p.$('dialog.h-dg-dlg[open] [data-dg-preview]')).screenshot({path: path.join(process.env.MTR_SHOTS, `diagramme-${fut ? 'futur' : 'branches'}.png`)});
                await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
                return svg;
            };
            const s0 = await pick(false);
            for (const w of ['Les Courtilles', 'Saint-Denis – Université', 'Mairie de Clichy', 'Montparnasse', ' → ']) assert.ok(s0.includes(w), w);
            assert.ok(!s0.includes('mtr-dg-fut') && !s0.includes('🚧'), 'pas de ligne future sans la cocher');
            const s1 = await pick(true);
            assert.match(s1, /<path [^>]*stroke-dasharray="[\d.]+ [\d.]+"[^>]*class="mtr-dg-fut"/, 'la 16 en pointillé');
            assert.match(s1, /<title>🚧 [^<]*16[^<]*2030[^<]*<\/title>/, 'l’année prévue au survol');
            for (const w of ['Mazaud', 'Lacombe', 'Durand – Valombre', 'Les Courtilles']) assert.ok(s1.includes(w), w);
            assert.match(s1, /data-lg-node="Mazaud"[^>]*><title>Mazaud — 2030 — 🚧 en travaux · ouverture prévue en 2030<\/title><(?:circle|rect) stroke-dasharray/, 'une station seulement future : rond creux (pointillé), « en travaux · 2030 » au survol');
            assert.doesNotMatch(s1, /data-lg-node="Villejuif – Louis Aragon"[^>]*>(?:<title>[^<]*<\/title>)?<(?:circle|rect) stroke-dasharray/, 'une station ouverte où passera la 15 : pleine');
        });
        await t('la fiche de la 13 : ses branches (terminus, « Branche vers … », tous ses arrêts) ; la liste des stations : « En travaux » (filtre État)', async () => {
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            const id13 = await p.evaluate(async pk => (await window.LCNDA_EXT.metros.load(pk)).lines.find(l => l.ref === '13').id, LU);
            await p.evaluate(([pk, id]) => window.LCNDA_EXT.metros.lineCard(pk, id), [LU, id13]);
            await p.waitForSelector('dialog[open] .mtr-linecard');
            const txt = await p.$eval('dialog[open] .mtr-linecard', c => c.textContent.replace(/\s+/g, ' '));
            assert.match(txt, /Terminus : .*Saint-Denis – Université/); assert.match(txt, /Les Courtilles/); assert.match(txt, /Branche vers/);
            for (const w of ['Brochant', 'Mairie de Clichy', 'Guy Môquet']) assert.ok(txt.includes(w), w);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            const rows = await p.evaluate(() => window.LCNDA_EXT.metros.stationRows());
            const fo = rows.find(r => r.name === "Fort d'Issy – Vanves – Clamart"); assert.equal(fo.state, 'En travaux'); assert.equal(fo.opened, 2031);
            assert.ok(rows.filter(r => r.state === 'En travaux').length >= 3);
            const lr = await p.evaluate(() => window.LCNDA_EXT.metros.lineRows()); assert.equal(lr.find(r => /\b15\b/.test(r.line)).state, 'En travaux');
            assert.equal(lr.find(r => /\b13$/.test(r.line)).stations, 8, 'les arrêts des deux branches');
        });
        await t('🧰 la carte d’une grande liste (20 000 lignes) : un échantillon réparti, puis la zone zoomée arrive toute seule, complète, vite', async () => {
            await p.evaluate(() => {
                const many = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
                for (let i = 0; i < 20000; i++) many.push({name: 'A' + String(i).padStart(5, '0'), lat: -50 + rnd() * 110, lon: -170 + rnd() * 340}); // tri par nom : le monde entier d'abord
                for (let i = 0; i < 700; i++) many.push({name: 'Z-Lutèce ' + i, lat: 48.80 + rnd() * 0.12, lon: 2.25 + rnd() * 0.2}); // la zone : en DERNIER dans l'ordre
                (window.LCNDA_EXT.dataLists = window.LCNDA_EXT.dataLists || []).push({id: 'test_big_map', icon: '📍', label: 'Grande liste inventée', group: 'Le monde', load: async () => many,
                    fields: [{key: 'name', label: 'Nom', type: 'text'}], geo: r => [r.lat, r.lon], defaultSort: ['name', 'asc']});
            });
            await p.waitForFunction(() => window.LCNDA_APP.defaultListTypes.some(x => x[0] === 'data_test_big_map'), null, {timeout: 10000});
            await p.evaluate(() => { localStorage.setItem('lcnda-ld:test_big_map', JSON.stringify({view: 'map'})); const A = window.LCNDA_APP; A.state.listType = 'data_test_big_map'; A.setModule('listes'); });
            const t0 = Date.now();
            await p.waitForSelector('[data-ld-page="test_big_map"] .ld-results [data-mm-ready]', {timeout: 20000});
            const first = Date.now() - t0;
            assert.ok(first < 8000, `première carte en ${first} ms`);
            const note = await p.textContent('[data-ld-map-note]'); assert.match(note, /1\s500 points sur la carte/); assert.match(note, /réparties sur toute la carte/);
            const spread = await p.evaluate(() => { const rows = document.querySelector('.ld-results').__ldMapRows; return {zone: rows.filter(r => r.lat > 48.79 && r.lat < 48.93 && r.lon > 2.24 && r.lon < 2.46).length, cells: new Set(rows.map(r => `${Math.floor(r.lat / 10)}|${Math.floor(r.lon / 10)}`)).size}; });
            assert.ok(spread.zone < 120 && spread.cells > 150, 'un échantillon réparti sur le monde : ' + JSON.stringify(spread));
            const t1 = Date.now();
            await p.evaluate(() => window.LCNDA_EXT.miniMapOf(document.querySelector('.ld-results .h-map')).setView(48.86, 2.35, 11, true));
            await p.waitForFunction(() => /tous ceux de cette zone/.test(document.querySelector('[data-ld-map-note]')?.textContent || ''), null, {timeout: 10000});
            const zone = Date.now() - t1;
            const r = await p.evaluate(() => { const c = window.LCNDA_EXT.miniMapOf(document.querySelector('.ld-results .h-map')), b = c.bounds(), rows = document.querySelector('.ld-results').__ldMapRows;
                return {z: c.view.z, rows: rows.length, inView: rows.filter(x => x.lat >= b.south && x.lat <= b.north && x.lon >= b.west && x.lon <= b.east).length, lut: rows.filter(x => /^Z-Lutèce/.test(x.name)).length, pts: document.querySelectorAll('.ld-results .h-map-point').length}; });
            assert.equal(r.lut, 700, 'tous les points de la zone'); assert.equal(r.inView, r.rows, 'seulement ce qu’on voit'); assert.equal(r.pts, r.rows);
            assert.ok(Math.abs(r.z - 11) < 1e-6, 'la carte reste où elle était');
            assert.ok(zone < 3000, `la zone en ${zone} ms`);
            // dézoomé : de nouveau toute la recherche
            await p.click('.ld-results .mm-ctl [data-mm-fit]'); // ⤢ Tout voir
            await p.waitForFunction(() => /réparties sur toute la carte/.test(document.querySelector('[data-ld-map-note]')?.textContent || ''), null, {timeout: 10000});
            console.log(`   (mesures : première carte ${first} ms, zone zoomée ${zone} ms)`);
        });
        if (realOk) {
            await t('🇫🇷 le vrai Paris (version GitHub) : T1 sans trait d’un terminus à l’autre, aucun saut ; la liste des stations au zoom de Paris', async () => {
                for (const trace of ['stops', 'geo']) { const x = await traits('tu-metro_fr_paris', 'T1', trace); assert.ok(x.max < 3, `${trace} T1 : ${x.max.toFixed(2)} km`); }
                const refs = await p.evaluate(async () => (await window.LCNDA_EXT.metros.load('tu-metro_fr_paris')).lines.map(l => l.ref));
                for (const ref of refs) { const x = await traits('tu-metro_fr_paris', ref, 'stops'); assert.ok(x.max <= Math.max(3, 6 * x.med) + 1e-9, `${ref} : ${x.max.toFixed(2)} km (médiane ${x.med.toFixed(2)})`); }
                await p.evaluate(() => { localStorage.setItem('lcnda-ld:metros_stations', JSON.stringify({view: 'map'})); window.LCNDA_EXT.dataListsEngine.open('metros_stations'); });
                await p.waitForSelector('[data-ld-page="metros_stations"] .ld-results [data-mm-ready]', {timeout: 60000});
                await p.evaluate(() => window.LCNDA_EXT.miniMapOf(document.querySelector('.ld-results .h-map')).setView(48.86, 2.35, 12, true));
                await sleep(800); await p.waitForFunction(() => !document.querySelector('[data-ld-zone-busy]') && /points? sur la carte/.test(document.querySelector('[data-ld-map-note]')?.textContent || ''), null, {timeout: 20000}); // (zone chargée si la liste est grande)
                const r = await p.evaluate(async () => { const c = window.LCNDA_EXT.miniMapOf(document.querySelector('.ld-results .h-map')), b = c.bounds(), inb = (la, lo) => la >= b.south && la <= b.north && lo >= b.west && lo <= b.east;
                    const rows = document.querySelector('.ld-results').__ldMapRows, P = await window.LCNDA_EXT.metros.load('tu-metro_fr_paris');
                    const ids = new Set(rows.map(r => r._id)), drawn = P.lines.filter(l => !l.fut && l.mode === 'subway' && l.stops.some(x => ids.has(x)));
                    const inv = drawn.map(l => { const st = l.stops.map(x => P.byId.get(x)).filter(s => inb(s.lat, s.lon)); return st.length ? st.filter(s => ids.has(s.id)).length / st.length : 1; });
                    return {pts: rows.filter(x => inb(x.lat, x.lon)).length, lines: document.querySelectorAll('.ld-results .mm-lines polyline').length, metro: drawn.length, cover: Math.min(...inv)}; });
                assert.ok(r.pts > 300, 'des stations à l’écran : ' + r.pts); assert.ok(r.metro >= 14, 'les lignes de métro : ' + r.metro); assert.ok(r.cover > 0.9, 'les stations à l’écran de chaque ligne y sont : ' + r.cover);
            });
        } else console.log('… LCNDA_METROS_REAL_DIR absent : le vrai Paris n’est pas essayé');
        await t('aucune erreur JS', () => { assert.deepEqual(errs, []); });
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
}

(async () => {
    try { await main(); } catch (e) { failed++; console.log('✗ ' + (e.stack || e)); }
    try { fs.rmSync(work, {recursive: true, force: true}); } catch (_) {}
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
