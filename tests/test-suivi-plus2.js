'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🐾 Suivi des animaux, « encore 20 idées » (assets/js/heritage-suivi-plus2.js, lib/suivi_plus2.php ;
 * maquette docs/design/suivi-animaux-complet.html, section 2) :   node tests/test-suivi-plus2.js
 *  0. le moteur seul (Node) : 🥚 dates de la couveuse (poule 21 j, caille 17 j, cane 28 j, oie 30 j, réglage à soi), 📷 photos de
 *     piège regroupées en passages (écart réglable), date EXIF lue par le lecteur de l'app, ⚖️ échelle 1–9 / 1–5, prochaines dates,
 *     🌡 l'alerte ne fait AUCUNE requête quand la météo est éteinte ou sans prévisions, 📖 le livret sans vivant sans la case,
 *     🤝 une ligne d'accueil nettoyée de l'adoptant ;
 *  1. le serveur (base neuve) : une GET n'écrit jamais (aucune table sp2_ créée, journal inchangé), visites et rappels,
 *     couveuse (rappels mirage et éclosion), lots (pesée en série puis ↶), plan des lieux (déplacement puis ↶), piège photo en lot
 *     (observations « piège » puis ↶), 🤝 l'adoptant absent des listes, du CSV, du journal, de l'export JSON et des colis,
 *     refusé en consultation ; 🕰 frise : vivants masqués en consultation, fiche confidentielle jamais ; 📜 bêtes d'un ancêtre ;
 *     📖 fiche du livret : maîtres vivants marqués ; mode consultation : écriture refusée.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const C = require('../assets/js/heritage-suivi-plus2.js');
const PM = require('../assets/js/app-photos-meta.js');
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); } console.log('\nTout est bon.'); };

/** un petit JPEG avec seulement l'EXIF « DateTimeOriginal » (ce que le lecteur de l'app sait lire) */
function jpegWithDate(taken) {
    const le16 = n => Buffer.from([n & 255, n >> 8]), le32 = n => Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]);
    const str = Buffer.from(taken + '\0', 'ascii'); // 20 octets
    // TIFF : en-tête (8) + IFD0 (2 + 12 + 4) → pointe vers l'IFD Exif ; IFD Exif (2 + 12 + 4) ; puis la chaîne
    const ifd0 = 8, exif = ifd0 + 18, data = exif + 18;
    const tiff = Buffer.concat([Buffer.from('II'), le16(42), le32(ifd0),
        le16(1), le16(0x8769), le16(4), le32(1), le32(exif), le32(0),
        le16(1), le16(0x9003), le16(2), le32(str.length), le32(data), le32(0), str]);
    const app1 = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
    return new Uint8Array(Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE1]), Buffer.from([(app1.length + 2) >> 8, (app1.length + 2) & 255]), app1, Buffer.from([0xFF, 0xD9])]));
}

(async () => {
    /* ═════ 0. le moteur seul ═════ */
    await t('🥚 couveuse : poule mise le 1er mars 2026 → mirage le 8, arrêt du retournement le 19, éclosion le 22 (indicatif) ; caille 17 j, cane 28 j, oie 30 j ; réglage à soi', () => {
        const p = C.hatchPlan('poule', '01/03/2026');
        assert.deepEqual([p.days, p.candle1, p.stopTurn, p.due], [21, '2026-03-08', '2026-03-19', '2026-03-22']);
        assert.equal(C.hatchPlan('caille', '2026-03-01').due, '2026-03-18');
        assert.equal(C.hatchPlan('cane', '2026-03-01').due, '2026-03-29');
        assert.equal(C.hatchPlan('oie', '2026-12-20').due, '2027-01-19');
        assert.equal(C.hatchPlan('poule', '2026-03-01', { poule: 22 }).due, '2026-03-23');
        assert.equal(C.hatchDay(p, '2026-03-11'), 10);
        assert.equal(C.hatchPlan('poule', 'hier'), null);
    });
    await t('📷 piège photo : 7 photos → 3 passages avec 5 min d’écart, 2 avec 30 min, 1 avec 40 min, 7 avec 0 ; l’ordre de prise compte, pas celui des fichiers', () => {
        const T = (h, m, s = 0) => new Date(2026, 5, 12, h, m, s).getTime();
        const items = [T(22, 1), T(22, 0), T(22, 3), T(22, 40), T(22, 41, 30), T(23, 5), T(22, 2)].map((t0, i) => ({ t: t0, name: `IMG_${i}.JPG` }));
        const g5 = C.groupPassages(items, 5);
        assert.deepEqual(g5.map(g => g.items.length), [4, 2, 1]);
        assert.equal(g5[0].items[0].name, 'IMG_1.JPG'); assert.equal(g5[0].t1, T(22, 3));
        assert.deepEqual(C.groupPassages(items, 30).map(g => g.items.length), [4, 3]); assert.deepEqual(C.groupPassages(items, 40).map(g => g.items.length), [7]);
        assert.equal(C.groupPassages(items, 0).length, 7);
        assert.equal(C.groupPassages([{ t: NaN }, { t: T(1, 0) }], 5).length, 1, 'une photo sans heure est mise de côté');
    });
    await t('📷 la date de prise est lue dans l’EXIF par le lecteur de l’app (heure de l’appareil)', () => {
        const ms = C.exifTime(jpegWithDate('2026:06:12 22:03:41'), PM);
        assert.equal(ms, new Date(2026, 5, 12, 22, 3, 41).getTime());
        assert.equal(C.exifTime(new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]), PM), null);
    });
    await t('⚖️ note d’état : 1–9 pour chien, chat, cheval ; 1–5 pour la ferme ; mots à nous ; zones', () => {
        assert.equal(C.bcsScale('chien'), 9); assert.equal(C.bcsScale('cheval'), 9); assert.equal(C.bcsScale('ferme'), 5); assert.equal(C.bcsScale('ferme', { ferme: 9 }), 9);
        assert.equal(C.bcsZone(5, 9), 'ok'); assert.equal(C.bcsZone(2, 9), 'low'); assert.equal(C.bcsZone(5, 5), 'high'); assert.equal(C.bcsZone(3, 5), 'ok');
        assert.match(C.bcsWords(5, 9), /Juste bien/);
    });
    await t('🐴 🗓 prochaines dates : 8 semaines après le 2 janvier ; une tâche du 15 mars revient l’an prochain une fois passée ; 29 février', () => {
        assert.equal(C.nextDue('2026-01-02', 8), '2026-02-27');
        assert.equal(C.nextOccurrence(3, 15, '2026-12-22'), '2027-03-15'); assert.equal(C.nextOccurrence(12, 25, '2026-12-22'), '2026-12-25');
        assert.equal(C.nextOccurrence(2, 29, '2026-12-22'), '2027-02-28');
        assert.deepEqual(C.weighGap(40000, 46000, 10), { pct: 15, big: true }); assert.equal(C.weighGap(40000, 41000, 10).big, false); assert.equal(C.weighGap(0, 1000), null);
    });
    await t('🌡 l’alerte : météo éteinte ou sans prévisions → aucune requête (fetch jamais appelé, prévision jamais demandée)', async () => {
        const realFetch = globalThis.fetch; let calls = 0; globalThis.fetch = () => { calls++; throw new Error('requête interdite'); };
        try {
            let asked = 0; const meteo = { forecast: async () => { asked++; return [{ date: '2026-07-01', tmax: 36, tmin: 20 }]; } };
            assert.deepEqual(await C.weatherAlerts({ meteo: null, outdoor: [1] }), { state: 'off', alerts: [] });
            assert.deepEqual(await C.weatherAlerts({ meteo, on: false, outdoor: [1] }), { state: 'off', alerts: [] });
            assert.deepEqual(await C.weatherAlerts({ meteo: { settings: {} }, outdoor: [1] }), { state: 'noforecast', alerts: [] });
            assert.deepEqual(await C.weatherAlerts({ meteo, outdoor: [] }), { state: 'nobody', alerts: [] });
            assert.equal(asked, 0); assert.equal(calls, 0);
            const r = await C.weatherAlerts({ meteo: { forecast: async () => [{ date: '2026-07-01', tmax: 36, tmin: 20 }, { date: '2027-01-10', tmax: 2, tmin: -6 }] }, outdoor: [1], heat: 30, frost: 0 });
            assert.deepEqual(r.alerts.map(a => a.kind), ['heat', 'frost']); assert.equal(calls, 0);
        } finally { globalThis.fetch = realFetch; }
    });
    await t('📖 livret : sans la case, ni maître vivant, ni éleveur, ni vétérinaire ; un maître décédé reste ; avec la case, tout', () => {
        const sheet = { title: 'Rex', data: { species: 'chien', breeder: 'Élevage LACOMBE', vet: 'Dr DURAND', affix: 'du Val', allergies: 'pollen' },
            owners: [{ name: 'Jeanne MAZAUD', role: 'maître', living: true }, { name: 'Pierre MAZAUD', role: 'maître', living: false }] };
        const m = C.livretModel(sheet), txt = JSON.stringify(m);
        assert.ok(!txt.includes('Jeanne') && !txt.includes('LACOMBE') && !txt.includes('DURAND'), txt);
        assert.deepEqual(m.owners.map(o => o.name), ['Pierre MAZAUD']); assert.equal(m.hiddenOwners, 1); assert.equal(m.people.affix, 'du Val');
        const m2 = C.livretModel(sheet, { consent: true });
        assert.equal(m2.owners.length, 2); assert.equal(m2.people.breeder, 'Élevage LACOMBE'); assert.equal(m2.people.vet, 'Dr DURAND');
    });
    await t('🤝 une ligne d’accueil prête à partir n’a jamais l’adoptant', () => {
        const r = C.scrubFoster({ id: 1, name: 'Mistigri', private_text: 'Famille VALOMBRE', adopter: 'x' });
        assert.deepEqual(Object.keys(r).sort(), ['id', 'name']);
    });

    /* ═════ 1. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-suivi-plus2-'));
    const dir = path.join(tmp, 'data');
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','MAZAUD','female','living',1),(2,'Pierre','MAZAUD','male','deceased',0),(3,'Louise','LACOMBE','female','living',0)");
$pdo->exec("UPDATE persons SET is_private=1 WHERE id=3");
echo 'ok';`);
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const sql = q => { const r = php(`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q)})->fetchAll(PDO::FETCH_ASSOC));`); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const getRaw = async (action, q = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const get = async (action, q = {}) => { const r = await getRaw(action, q); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async (op, body = {}) => { const r = await post('suivi_plus2_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
    const pet = async data => { const r = await post('save_pet', { data, make_person: true }); assert.equal(r.status, 200, JSON.stringify(r.body)); return Number(r.body.result?.id ?? r.body.id); };
    const ids = {};
    const ADOPTER = 'Famille VALOMBRE-ADOPTANTE';
    try {
        await t('des animaux : Rex (chien, maîtres Jeanne vivante et Pierre décédé), Bijou (cheval), trois brebis', async () => {
            ids.rex = await pet({ name: 'Rex', species: 'chien', sex: 'M', breeder: 'Élevage LACOMBE', vet: 'Dr DURAND', microchip: '250269600000001',
                owners: [{ person_id: 1, name: 'Jeanne MAZAUD', role: 'maître' }, { person_id: 2, name: 'Pierre MAZAUD', role: 'maître' }, { person_id: 3, name: 'Louise LACOMBE', role: 'maître' }] });
            ids.bijou = await pet({ name: 'Bijou', species: 'cheval', sex: 'F' });
            ids.b1 = await pet({ name: 'Brebis 1', species: 'ferme', breed: 'brebis Lacaune' }); ids.b2 = await pet({ name: 'Brebis 2', species: 'ferme', breed: 'brebis Lacaune' }); ids.b3 = await pet({ name: 'Brebis 3', species: 'ferme', breed: 'brebis Lacaune' });
        });
        await t('🔒 une GET n’écrit jamais : toutes les lectures sur une base sans table, aucune table sp2_ créée, journal inchangé', async () => {
            const before = sql("SELECT count(*) AS n FROM change_log")[0].n;
            for (const [op, q] of [['animal', { id: ids.rex }], ['overview', {}], ['hatch', {}], ['tasks', {}], ['plans', {}], ['fosters', {}], ['foster_csv', {}], ['lots', {}], ['family_time', {}], ['beasts', { person_id: 1 }], ['sheet', { id: ids.rex }], ['foster_private', { id: 1 }]]) {
                const r = await getRaw('suivi_plus2', { op, ...q }); assert.equal(r.status, 200, `${op} : ${JSON.stringify(r.body)}`);
            }
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'sp2_%'"), []);
            assert.equal(sql("SELECT count(*) AS n FROM change_log")[0].n, before);
            const r = await getRaw('suivi_plus2_write', { op: 'care_save' }); assert.notEqual(r.status, 200, 'pas d’écriture par GET');
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'sp2_%'"), []);
        });
        await t('🐴 visite des sabots de Bijou, prochaine dans 8 semaines → ⏰ Rappels ; ⚖️ note d’état ; 🗑 puis ↶ remettre', async () => {
            const due = C.nextDue(C.isoOf(new Date()), 8);
            const r = await w('care_save', { pet_id: ids.bijou, kind: 'hoof', date: C.isoOf(new Date()), data: { what: 'Parage', who: 'M. DURAND', weeks: 8 }, next: due, remind_title: 'Sabots de Bijou' });
            assert.ok(r.id > 0); assert.equal(r.reminder?.due, due);
            const a = await get('suivi_plus2', { op: 'animal', id: ids.bijou });
            assert.equal(a.care[0].data.who, 'M. DURAND'); assert.equal(a.reminders[`hoof:${ids.bijou}`].due, due);
            const b = await w('care_save', { pet_id: ids.bijou, kind: 'bcs', date: '2026-12-01', data: { score: 5.5, scale: 9 } });
            const bad = await post('suivi_plus2_write', { op: 'care_save', pet_id: ids.bijou, kind: 'bcs', date: '2026-12-01', data: { score: '', scale: 9 } }); assert.equal(bad.status, 422);
            await w('delete', { type: 'care', id: b.id });
            assert.equal((await get('suivi_plus2', { op: 'animal', id: ids.bijou })).care.filter(c => c.kind === 'bcs').length, 0);
            await w('restore', { type: 'care', id: b.id });
            assert.equal((await get('suivi_plus2', { op: 'animal', id: ids.bijou })).care.find(c => c.kind === 'bcs').data.score, 5.5);
        });
        await t('🥚 couveuse de poule mise aujourd’hui : éclosion dans 21 jours, rappels du mirage et de l’éclosion ; 🗑 les rappels partent', async () => {
            const start = C.isoOf(new Date()), r = await w('hatch_save', { species: 'poule', start, eggs: 12, title: 'Couvée' });
            assert.equal(r.due, C.addDays(start, 21));
            const H = await get('suivi_plus2', { op: 'hatch' });
            assert.equal(H.items[0].due, C.hatchPlan('poule', start).due); assert.ok(H.reminders[`hatch:${r.id}:due`]); assert.ok(H.reminders[`hatch:${r.id}:candle`]);
            assert.equal((await get('suivi_plus2', { op: 'overview' })).hatch.length, 1);
            await w('hatch_save', { id: r.id, species: 'poule', start, eggs: 12, hatched: 9 });
            assert.equal((await get('suivi_plus2', { op: 'overview' })).hatch.length, 0, 'éclose : plus « en cours »');
            await w('delete', { type: 'hatch', id: r.id });
            assert.equal(Object.keys((await get('suivi_plus2', { op: 'hatch' })).reminders).length, 0);
        });
        await t('🐄 lot de trois brebis : pesée en série (écarts), un soin à tous, puis ↶ Annuler la série', async () => {
            const l = await w('lot_save', { name: 'Brebis du haut', pet_ids: [ids.b1, ids.b2, ids.b3] });
            const L = await get('suivi_plus2', { op: 'lots' }); assert.deepEqual(L.lots[0].members.sort(), [ids.b1, ids.b2, ids.b3].sort());
            const r = await w('lot_action', { action: 'weigh', pet_ids: [ids.b1, ids.b2, ids.b3], date: '20/12/2026', weights: [{ pet_id: ids.b1, g: 61000 }, { pet_id: ids.b2, g: 58000 }] });
            assert.equal(r.n, 2); assert.equal(sql(`SELECT count(*) AS n FROM animal_health WHERE what_kind='pesee'`)[0].n, 2);
            assert.equal((await get('suivi_plus2', { op: 'lots' })).last_weight[ids.b1].g, 61000);
            const c = await w('lot_action', { action: 'care', pet_ids: [ids.b1, ids.b2, ids.b3], date: '21/12/2026', what: 'Vermifuge' });
            assert.equal(c.n, 3);
            await w('batch_undo', { batch: c.batch }); await w('batch_undo', { batch: r.batch });
            assert.equal(sql('SELECT count(*) AS n FROM animal_health')[0].n, 0);
            assert.equal((await w('batch_undo', { batch: r.batch })).already, true);
            void l;
        });
        await t('🏠 plan des lieux : deux box, Bijou glissée du box 1 au box 2 (le séjour d’avant se ferme), puis ↶', async () => {
            const p = await w('plan_save', { name: 'La ferme', cells: [{ id: 'b1', name: 'Box 1', x: 10, y: 10, w: 100, h: 80 }, { id: 'b2', name: 'Box 2', x: 120, y: 10, w: 100, h: 80 }] });
            await w('place_move', { plan_id: p.id, cell: 'b1', pet_id: ids.bijou, date: '2026-12-01' });
            const m = await w('place_move', { plan_id: p.id, cell: 'b2', pet_id: ids.bijou, date: '2026-12-10' });
            let P = await get('suivi_plus2', { op: 'plans' });
            assert.deepEqual(P.moves.map(x => [x.cell, x.end]), [['b1', '2026-12-10'], ['b2', '']]);
            await w('batch_undo', { batch: m.batch });
            P = await get('suivi_plus2', { op: 'plans' }); assert.deepEqual(P.moves.map(x => [x.cell, x.end]), [['b1', '']]);
        });
        await t('📷 piège photo en lot : deux passages → deux observations « piège » (n° du piège), puis ↶ les retire', async () => {
            const r = await w('trap_import', { items: [{ date: '12/06/2026', time: '22:00', camera: 'P3', note: '📷 Renard roux', count: 1, place_text: 'Piège P3' }, { date: '12/06/2026', time: '22:40', camera: 'P3', note: '📷 Blaireau' }] });
            assert.equal(r.ids.length, 2);
            const rows = sql('SELECT source, sea_json FROM animal_observations ORDER BY id');
            assert.deepEqual(rows.map(x => x.source), ['piege', 'piege']); assert.match(rows[0].sea_json, /P3/);
            await w('batch_undo', { batch: r.batch }); assert.equal(sql('SELECT count(*) AS n FROM animal_observations')[0].n, 0);
        });
        await t('🤝 l’adoptant reste privé : ni dans la liste, ni dans le CSV, ni au journal, ni dans l’export JSON, ni dans les colis', async () => {
            const f = await w('foster_save', { name: 'Mistigri', species: 'chat', arrival: '01/10/2026', departure: '15/12/2026', assoc: 'Refuge LACOMBE', outcome: 'adopte', private_text: ADOPTER });
            const F = await get('suivi_plus2', { op: 'fosters' });
            assert.equal(F.items[0].has_private, true); assert.ok(!JSON.stringify(F).includes(ADOPTER));
            const csv = await get('suivi_plus2', { op: 'foster_csv' }); assert.match(csv.csv, /Mistigri/); assert.ok(!csv.csv.includes(ADOPTER));
            assert.equal((await get('suivi_plus2', { op: 'foster_private', id: f.id })).text, ADOPTER, 'à la demande, sur cet ordinateur');
            await w('foster_save', { id: f.id, name: 'Mistigri', species: 'chat', arrival: '01/10/2026', assoc: 'Refuge LACOMBE', care: 'vermifuge' }); // sans le champ : l'adoptant est gardé
            assert.equal((await get('suivi_plus2', { op: 'foster_private', id: f.id })).text, ADOPTER);
            await w('delete', { type: 'foster', id: f.id }); await w('restore', { type: 'foster', id: f.id });
            assert.ok(!JSON.stringify(sql('SELECT * FROM change_log')).includes(ADOPTER), 'journal');
            const ex = await fetch(`${base}api.php?action=export_json`, { headers: { Cookie: cookie } }); assert.ok(!(await ex.text()).includes(ADOPTER), 'export JSON');
            const colisSrc = fs.readFileSync(path.join(appRoot, 'lib/colis.php'), 'utf8') + fs.readFileSync(path.join(appRoot, 'lib/suivi_share.php'), 'utf8');
            assert.ok(!/sp2_|private_text/.test(colisSrc), 'les colis et le partage du suivi ne lisent pas les accueils');
        });
        await t('📜 bêtes d’un ancêtre (Pierre, inventaire de 1789) ; 🕰 frise : Jeanne visible chez soi, fiche confidentielle jamais', async () => {
            const b = await w('beast_save', { person_id: 2, species: 'vaches', count: 4, date: '12 mars 1789', value: '120 livres' });
            const B = await get('suivi_plus2', { op: 'beasts', person_id: 2 }); assert.equal(B.items[0].year, 1789); assert.equal(B.items[0].count, 4);
            void b;
            const T = await get('suivi_plus2', { op: 'family_time' });
            const names = T.owners.map(o => o.name);
            assert.ok(names.includes('Jeanne MAZAUD') && names.includes('Pierre MAZAUD')); assert.ok(!names.some(n => /LACOMBE/.test(n)), 'confidentielle');
            assert.equal(T.pets.find(p => p.id === ids.rex).owners.length, 2);
        });
        await t('📖 fiche du livret : Jeanne marquée vivante, Pierre non, Louise (confidentielle) absente ; sans la case, aucun vivant', async () => {
            const S = await get('suivi_plus2', { op: 'sheet', id: ids.rex });
            assert.deepEqual(S.owners.map(o => [o.name, o.living]), [['Jeanne MAZAUD', true], ['Pierre MAZAUD', false]]);
            const txt = JSON.stringify(C.livretModel(S));
            assert.ok(!txt.includes('Jeanne') && !txt.includes('LACOMBE') && !txt.includes('DURAND'), txt);
            assert.ok(txt.includes('Pierre MAZAUD'));
        });
        await t('🔒 mode consultation : frise sans vivant, adoptant et CSV refusés, écriture refusée', async () => {
            const k = await post('kiosk_enter', { password: 'secret1' }); assert.equal(k.status, 200, JSON.stringify(k.body));
            try {
                const T = await get('suivi_plus2', { op: 'family_time' });
                assert.ok(!JSON.stringify(T).includes('Jeanne')); assert.ok(T.owners.some(o => o.masked)); assert.ok(JSON.stringify(T).includes('Pierre MAZAUD'));
                const fid = sql('SELECT id FROM sp2_fosters LIMIT 1')[0].id;
                assert.equal((await getRaw('suivi_plus2', { op: 'foster_private', id: fid })).status, 422);
                assert.equal((await getRaw('suivi_plus2', { op: 'foster_csv' })).status, 422);
                const r = await post('suivi_plus2_write', { op: 'task_save', title: 'Tonte', month: 5, day: 15 }); assert.equal(r.status, 423, JSON.stringify(r.body));
            } finally { const x = await post('kiosk_exit', { password: 'secret1' }); assert.equal(x.status, 200, JSON.stringify(x.body)); }
        });
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})();
