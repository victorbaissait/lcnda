'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🌿 Suivi des animaux, faune et nature (assets/js/heritage-suivi-nature.js, lib/suivi_nature.php ;
 * maquette docs/design/suivi-animaux-complet.html) :   node tests/test-suivi-nature.js
 *  0. le moteur seul (Node) : dates d'arrivée comparées aux années d'avant, heure de comptage (dernier week-end de janvier),
 *     oiseaux du jardin tirés des comptages, Darwin Core (les bonnes colonnes, coordonnées floutées à 0,1° par défaut,
 *     recordedBy absent par défaut), registre (CSV sans le nom de l'acheteur) ;
 *  1. les widgets : sans heritage-suivi-soins.js, ceux des soins, œufs et promenades ne sont pas proposés et rien ne casse ;
 *     un widget qui manque ou qui plante ne casse rien ;
 *  2. le serveur (base neuve) : une GET n'écrit rien (aucune table créée) ; nichoir, saison, événement et date, mesure,
 *     registre ; supprimer puis ↶ remettre ; mode consultation : les noms masqués, écriture refusée (423).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const vm = require('node:vm');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const FILE = path.join(appRoot, 'assets/js/heritage-suivi-nature.js');
const E = require(FILE);
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/** le fichier chargé comme dans la page (document, LCNDA_APP simulés) */
function loadInPage(extra = {}) {
    const noop = () => {}, listeners = {};
    const doc = { addEventListener: (k, f) => { (listeners[k] = listeners[k] || []).push(f); }, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { contains: () => false } }, body: { classList: { contains: () => false } } };
    const app = { defaultDashboardBlocks: [['stats', 'Chiffres']], defaultDashboardBlockSpans: {}, dashboardWidgetInfo: {}, defaultDashboardBlockLimits: {}, state: { module: 'suivi' },
        card: (i, title, c, body, span) => `<section class="card ${span}"><h3>${title}</h3>${body}</section>`, empty: text => `<p>${text}</p>`, toast: noop, api: async () => ({}) };
    const win = { LCNDA_EXT: { ...extra }, LCNDA_APP: app, addEventListener: noop };
    win.window = win;
    const sb = { window: win, document: doc, localStorage: { getItem: () => null, setItem: noop }, console, setTimeout, clearTimeout, setInterval, clearInterval, CSS: { escape: s => s } };
    vm.createContext(sb); vm.runInContext(fs.readFileSync(FILE, 'utf8'), sb);
    return { win, app, ext: win.LCNDA_EXT, listeners };
}

(async () => {
    /* ═════ 0. le moteur ═════ */
    await t('🌸 dates d’arrivée : chaque année comparée à la moyenne des années d’avant (5 jours plus tôt), années bissextiles ramenées', () => {
        const c = E.phenoCompare([{ year: 2026, iso: '2026-03-25' }, { year: 2024, iso: '2024-04-02' }, { year: 2025, iso: '2025-03-28' }]);
        assert.deepEqual(c.map(x => x.year), [2024, 2025, 2026]);
        assert.equal(c[0].gap, null); assert.equal(c[2].gap, -5); assert.equal(c[2].prevN, 2);
        assert.equal(E.doy('2024-03-01'), E.doy('2025-03-01'));
    });
    await t('⏱ l’heure de comptage : le dernier week-end de janvier (ou de mai), l’année d’après une fois passé', () => {
        assert.deepEqual(E.nextCountDate('jan', '2026-12-22'), { sat: '2027-01-30', sun: '2027-01-31' });
        assert.deepEqual(E.nextCountDate('jan', '2027-01-31'), { sat: '2027-01-30', sun: '2027-01-31' });
        assert.equal(E.nextCountDate('may', '2026-06-01').sat, '2027-05-29');
    });
    await t('🐦 oiseaux du jardin : tirés des comptages (unité = espèce), le plus grand nombre vu en même temps, pluriels regroupés', () => {
        const counts = [{ site_id: 1, iso: '2026-01-31', unit: 'mésanges bleues', number: 4 }, { site_id: 1, iso: '2026-02-08', unit: 'Mésange bleue', number: 6 }, { site_id: 1, iso: '2026-02-08', unit: 'animaux', number: 9 }, { site_id: 2, iso: '2026-02-08', unit: 'corneilles', number: 40 }, { site_id: 1, iso: '2025-01-25', unit: 'rouge-gorge familier', number: 1 }];
        const r = E.gardenBirds({ counts }, { siteIds: [1], year: 2026 });
        assert.deepEqual(r.species.map(s => [s.max, s.iso]), [[6, '2026-02-08']]);
        assert.deepEqual(r.years, [2026, 2025]);
    });
    await t('🧾 Darwin Core : les bonnes colonnes, basisOfRecord, coordonnées floutées à 0,1° par défaut, sans recordedBy par défaut', () => {
        const recs = [{ id: 'lcnda-obs-1', iso: '2026-05-02', time: '08:40', sci: 'Hirundo rustica', vern: 'hirondelle rustique', count: 3, lat: 45.763421, lon: 4.835659, locality: 'Mon jardin', by: 'Jeanne MAZAUD' }, { id: 'x', iso: '', sci: 'Sans date' }];
        const csv = E.toDarwinCore(recs); const [head, row, extra] = csv.trim().split('\r\n');
        const cols = head.split(',');
        for (const c of ['occurrenceID', 'eventDate', 'scientificName', 'decimalLatitude', 'decimalLongitude', 'individualCount', 'basisOfRecord']) assert.ok(cols.includes(c), c);
        assert.ok(!cols.includes('recordedBy'));
        const v = Object.fromEntries(cols.map((c, i) => [c, row.split(',')[i]]));
        assert.equal(v.basisOfRecord, 'HumanObservation'); assert.equal(v.decimalLatitude, '45.8'); assert.equal(v.decimalLongitude, '4.8');
        assert.equal(v.eventDate, '2026-05-02'); assert.equal(v.individualCount, '3'); assert.equal(v.locality, '');
        assert.ok(Number(v.coordinateUncertaintyInMeters) > 5000);
        assert.equal(extra, undefined, 'une ligne sans date n’est pas exportée');
        assert.ok(!csv.includes('MAZAUD') && !csv.includes('Mon jardin'));
        const exact = E.toDarwinCore(recs, { blur: 0, recordedBy: true });
        assert.ok(exact.includes('45.763421') && exact.split('\r\n')[0].endsWith(',recordedBy') && exact.includes('Jeanne MAZAUD'));
    });
    await t('🧾 Darwin Core : les animaux de la famille restent dehors (faune sauvage seulement), le nom latin vient du catalogue', () => {
        const D = { animals: [{ id: 1, profile: 'oiseau', taxon: 'mésange bleue' }, { id: 2, profile: 'compagnie', taxon: 'chat' }], observations: [{ id: 5, pet_id: 1, iso: '2026-04-01', lat: 45.1, lon: 4.1 }, { id: 6, pet_id: 2, iso: '2026-04-01', lat: 45.1, lon: 4.1 }], counts: [{ id: 9, site_id: 3, iso: '2026-01-31', unit: 'animaux', number: 4 }], sites: [{ id: 3, lat: 45, lon: 4 }] };
        const N = { catalog: [{ fr: 'mésange bleue', la: 'Cyanistes caeruleus' }] };
        const r = E.dwcRecords(D, N); assert.deepEqual(r.map(x => x.id), ['lcnda-obs-5']); assert.equal(r[0].sci, 'Cyanistes caeruleus');
        assert.equal(E.dwcRecords(D, N, { wildOnly: false }).length, 2);
    });
    await t('📒 registre : le CSV n’exporte jamais le nom de l’acheteur (ni celui d’un maître) ; un élevage non privé reste', () => {
        const N = { register: [{ id: 1, pet_id: 7, kind: 'vente', iso: '2026-06-01', party: 'Paul DURAND', party_private: true, count: 1 }, { id: 2, pet_id: 8, kind: 'achat', iso: '2026-02-01', party: 'Élevage de VALOMBRE', party_private: false, count: 1 }],
            register_auto: [{ pet_id: 7, kind: 'naissance', iso: '2025-03-10', auto: true, party: '' }, { pet_id: 7, kind: 'sortie', iso: '2026-06-01', auto: true, party: 'Paul DURAND', party_private: true }] };
        const rows = E.registerRows(N);
        assert.equal(rows.length, 3, 'la sortie calculée doublonne la vente : gardée une fois');
        const csv = E.registerCsv(rows, { nameOf: id => ({ 7: 'Filou', 8: 'Bijou' })[id] });
        assert.ok(!csv.includes('DURAND')); assert.ok(csv.includes('(privé)')); assert.ok(csv.includes('Élevage de VALOMBRE')); assert.ok(csv.includes('Filou'));
        assert.equal(E.officialLink('chien').url, 'https://www.service-public.gouv.fr/particuliers/vosdroits/F33452');
        assert.equal(E.officialLink('ferme'), null);
    });

    /* ═════ 1. les widgets ═════ */
    await t('🧩 sans heritage-suivi-soins.js : soins, œufs et promenades ne sont pas proposés ; les miens oui, famille « animals »', () => {
        const { app, ext } = loadInPage();
        const types = app.defaultDashboardBlocks.map(x => x[0]);
        for (const k of ['sv_nest', 'sv_pheno', 'sv_tank', 'sv_birds']) { assert.ok(types.includes(k), k); assert.equal(ext.widgetFamilies[k], 'animals'); }
        for (const k of ['sv_care', 'sv_eggs', 'sv_walks']) { assert.ok(!types.includes(k), k); assert.equal(ext.dashboard[k], undefined); }
        assert.equal(ext.suiviNature.soinsFn('eggs'), null);
        assert.doesNotThrow(() => ext.dashboard.sv_nest.render('01', { id: 'a', type: 'sv_nest', config: {} }, 'span-6', null));
        assert.doesNotThrow(() => ext.dashboard.sv_tank.render('01', { id: 'b', type: 'sv_tank', config: {} }, 'span-4', { D: {}, N: {} }));
        assert.ok(ext.suivi.headerMore(true).every(h => !/data-sn-open="(quick|dwc)"/.test(h)), 'lecture seule : ni saisie rapide ni export');
    });
    await t('🧩 avec ses fonctions : proposés ; une fonction qui plante ou qui disparaît ne casse rien', async () => {
        const soins = { widgets: { sv_eggs: { load: async () => { throw new Error('panne'); }, render: () => { throw new Error('panne'); } } }, quick: { eggs: () => 1 } };
        const { app, ext } = loadInPage({ suiviSoins: soins });
        assert.ok(app.defaultDashboardBlocks.some(x => x[0] === 'sv_eggs'));
        assert.ok(!app.defaultDashboardBlocks.some(x => x[0] === 'sv_care'));
        assert.equal(typeof ext.suiviNature.soinsFn('eggs'), 'function');
        assert.equal(await ext.dashboard.sv_eggs.load([]), null);
        assert.match(ext.dashboard.sv_eggs.render('01', { id: 'e', type: 'sv_eggs', config: {} }, 'span-4', null), /panne/);
        delete ext.suiviSoins;
        assert.match(ext.dashboard.sv_eggs.render('01', { id: 'e', type: 'sv_eggs', config: {} }, 'span-4', null), /pas installée/);
    });

    /* ═════ 2. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-suivi-nature-'));
    const dir = path.join(tmp, 'data');
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','MAZAUD','female','living',1),(2,'Paul','DURAND','male','living',0)");
echo 'ok';`);
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const tables = () => { const r = php(String.raw`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); echo json_encode($p->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`); return JSON.parse(r.stdout || '[]'); };
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        let cookie = '';
        const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
        const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
        const get = async (action, q = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
        const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
        const w = async (op, body) => { const r = await post('suivi_nature_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
        const sv = async (op, body) => { const r = await post('suivi_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
        const ids = {};
        await t('une GET n’écrit rien : aucune table « sn_ » créée, la lecture répond vide', async () => {
            const before = tables();
            const r = await get('suivi_nature', { op: 'overview' }); assert.equal(r.status, 200, JSON.stringify(r.body));
            assert.deepEqual(r.body.nests, []); assert.deepEqual(r.body.register, []); assert.ok(r.body.catalog.length > 50, 'le catalogue livré');
            const after = tables();
            assert.deepEqual(after, before); assert.ok(!after.some(n => n.startsWith('sn_')));
        });
        await t('🪺 nichoir (site « nichoir ») et saison ; plus d’envols que d’éclosions refusé ; supprimer puis ↶ remettre', async () => {
            ids.site = Number((await sv('save_site', { id: 0, name: 'Nichoir du cerisier', kind: 'nichoir', outline: [] })).id);
            const s = await w('save_nest', { site_id: ids.site, year: 2026, occupied: '1', species: 'mésange bleue', eggs: 8, hatched: 7, fledged: 6, first_egg: '2026-04-12' });
            const bad = await post('suivi_nature_write', { op: 'save_nest', site_id: ids.site, year: 2025, eggs: 3, hatched: 2, fledged: 5 }); assert.equal(bad.status, 422);
            const d = await w('delete', { type: 'nest', id: s.id });
            assert.equal((await get('suivi_nature')).body.nests.length, 0);
            await w('restore', d);
            const n = (await get('suivi_nature')).body.nests; assert.equal(n.length, 1); assert.equal(n[0].fledged, 6); assert.equal(n[0].occupied, true);
        });
        await t('🌸 événement et dates (une par année) ; 🐠 mesure avec virgule', async () => {
            const ev = await w('save_pheno_event', { label: 'Premières hirondelles', icon: '🐦' });
            await w('save_pheno_date', { event_id: ev.id, date: '2025-03-28' }); await w('save_pheno_date', { event_id: ev.id, date: '2026-03-25' }); await w('save_pheno_date', { event_id: ev.id, date: '2026-03-24' });
            ids.tank = Number((await sv('save_site', { id: 0, name: 'Aquarium du salon', kind: 'aquarium', outline: [] })).id);
            await w('save_measure', { site_id: ids.tank, date: '2026-12-01', param: 'pH', value: '7,2' });
            const N = (await get('suivi_nature')).body;
            assert.deepEqual(N.pheno_dates.map(d => d.iso), ['2025-03-28', '2026-03-24']); assert.equal(N.measures[0].value, 7.2);
            const del = await w('delete', { type: 'pheno_event', id: ev.id }); assert.equal(del.children.length, 2);
            await w('restore', del); assert.equal((await get('suivi_nature')).body.pheno_dates.length, 2);
        });
        await t('📒 registre : ligne saisie + ce qui vient des fiches (naissance, maître) ; nom privé hors du CSV', async () => {
            const r = await post('save_pet', { data: { name: 'Filou', species: 'chien', birth_date: '10/03/2025', microchip: '250269812345678', owners: [{ person_id: 2, name: 'Paul DURAND', from: '01/06/2026' }] } });
            assert.equal(r.status, 200, JSON.stringify(r.body)); ids.pet = Number(r.body.result?.id ?? r.body.id);
            await w('save_register', { pet_id: ids.pet, kind: 'vente', date: '2026-06-01', party: 'Paul DURAND' });
            const N = (await get('suivi_nature')).body;
            assert.equal(N.register[0].party, 'Paul DURAND'); assert.equal(N.register[0].party_private, true);
            assert.ok(N.register_auto.some(x => x.kind === 'naissance' && x.iso === '2025-03-10' && x.ident === '250269812345678'));
            assert.ok(N.register_auto.some(x => x.kind === 'entree' && x.iso === '2026-06-01'));
            const csv = E.registerCsv(E.registerRows(N), { nameOf: () => 'Filou' });
            assert.ok(!csv.includes('DURAND'), csv);
        });
        await t('mode consultation : les noms masqués à la lecture, écriture refusée (423), rien de créé', async () => {
            const k = await post('kiosk_enter', { password: 'secret12' }); assert.equal(k.status, 200, JSON.stringify(k.body));
            const N = (await get('suivi_nature')).body;
            assert.equal(N.ro, true); assert.equal(N.register[0].party, ''); assert.equal(N.register[0].party_masked, true);
            assert.ok(!JSON.stringify(N).includes('DURAND'));
            const x = await post('suivi_nature_write', { op: 'save_pheno_event', label: 'x' }); assert.equal(x.status, 423);
        });
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})();
function finish() {
    if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); }
    console.log('\nTout est bon.');
}
