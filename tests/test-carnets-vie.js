'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📒 Carnets de la vie (maquette docs/design/idees-inattendues.html ; lib/carnets_vie.php, assets/js/app-carnets-vie-core.js,
 * heritage-carnets-vie-defs.js, heritage-carnets-vie.js, heritage-carnets-vie-b.js, app-carnets-vie.js) :   node tests/test-carnets-vie.js
 *  0. le moteur seul (Node) : 💶 le moins de remboursements possible (parts égales, parts pondérées, centimes), 🥾 GPX (distance, D+,
 *     refus des entités), rappels qui reviennent (31 janvier + 1 mois), champions, records, bois, pluie, prêts, les 25 définitions
 *     (aucun champ plaque, une position secrète seulement pour la pêche, 4 carnets confidentiels, 2 partagés) ;
 *  1. le serveur (base neuve) : une GET n'écrit jamais (aucune table cv_) ; chacun des 25 carnets : une fiche, une entrée, un rappel,
 *     relus ; ↶ retirer et remettre ; ✓ rappel fait (prochaine échéance) ; l'agenda et le widget ; 🔐 les carnets confidentiels et
 *     les coins secrets CHIFFRÉS (ni la base, ni l'export SQLite, ni l'export JSON, ni le GEDCOM, ni le journal) ; une plaque jamais
 *     gardée ; 📦 déménagement → domicile (Résidence) et ↶ ; 📤 partage d'un carnet (fichier) et ↶ ; mode consultation : rien de
 *     confidentiel, aucun coin, écriture refusée (423) ;
 *  2. le navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : l'accueil, les 25 carnets et leurs vues, une fiche
 *     créée par la fenêtre puis relue après rechargement, ↶ Annuler, un coin flou jusqu'au clic ; rien qui dépasse à 390 px ;
 *     aucune erreur JS ni violation CSP ; consultation : pas de carnet confidentiel, aucun POST.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const K = require('../assets/js/app-carnets-vie-core.js');
global.window = { LCNDA_EXT: {} };
require('../assets/js/heritage-carnets-vie-defs.js');
const { CARNETS, GROUPS } = global.window.LCNDA_EXT.carnetsVieDefs;
delete global.window;
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`\n${passed} réussi(s), ${failed} échec(s)`); if (failed) process.exit(1); console.log('Tout est bon.'); process.exit(0); };
const SECRET = ['AIDANT-VALOMBRE-DOSE', 'BULLETIN-LACOMBE-NOTE', 'COMPTE-DURAND-SECRET', 'JOURNAL-MAZAUD-INTIME', 'PIECE-JOINTE-AIDANT'];
const SPOT = { lat: 45.718273, lon: 3.264519 };
const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Tour du lac VALOMBRE</name><trkseg>
<trkpt lat="45.0000" lon="3.0000"><ele>500</ele><time>2026-06-01T08:00:00Z</time></trkpt>
<trkpt lat="45.0100" lon="3.0000"><ele>520</ele><time>2026-06-01T08:20:00Z</time></trkpt>
<trkpt lat="45.0200" lon="3.0100"><ele>510</ele><time>2026-06-01T08:40:00Z</time></trkpt></trkseg></trk></gpx>`;

(async () => {
    /* ═════ 0. le moteur seul ═════ */
    await t('💶 qui doit quoi : parts égales, le moins de remboursements possible, au centime, jamais de virement', () => {
        const bal = K.balances([{ amount: 90, payer: 'Anne', for: ['Anne', 'Paul', 'Lise'] }, { amount: 30, payer: 'Anne', for: ['Anne', 'Paul', 'Lise'] }, { amount: 15, payer: 'Paul', for: ['Paul', 'Lise'] }], ['Anne', 'Paul', 'Lise']);
        assert.deepEqual(bal, { Anne: 8000, Paul: -3250, Lise: -4750 });
        const tr = K.transfers(bal); assert.equal(tr.length, 2, 'deux remboursements suffisent');
        assert.deepEqual(tr, [{ from: 'Lise', to: 'Anne', amount: 47.5 }, { from: 'Paul', to: 'Anne', amount: 32.5 }]);
        const b2 = K.balances([{ amount: 10, payer: 'A', for: ['A', 'B', 'C'] }], ['A', 'B', 'C']); assert.equal(Object.values(b2).reduce((s, x) => s + x, 0), 0, 'les centimes tombent juste');
        const many = K.transfers({ A: 5000, B: 3000, C: -2000, D: -2000, E: -4000 }); assert.ok(many.length <= 4); assert.equal(many.reduce((s, x) => s + x.amount, 0), 80);
        assert.deepEqual(K.transfers({ A: 0, B: 0 }), []);
        const src = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-carnets-vie-b.js'), 'utf8') + fs.readFileSync(path.join(appRoot, 'lib/carnets_vie.php'), 'utf8');
        assert.ok(!/paypal|lydia|iban|stripe|virement\(|sepa/i.test(src.replace(/aucun virement/gi, '')), 'aucun paiement lancé');
    });
    await t('🥾 GPX lu sur place : distance, D+, D−, date, nom ; une entité XML refusée ; sans heure aussi', () => {
        const g = K.gpx(GPX, null); assert.equal(g.name, 'Tour du lac VALOMBRE'); assert.equal(g.date, '2026-06-01'); assert.equal(g.points.length, 3);
        assert.ok(g.km > 2.4 && g.km < 2.6, String(g.km)); assert.equal(g.up, 20); assert.equal(g.down, 10);
        assert.throws(() => K.gpx('<!DOCTYPE x [<!ENTITY a "b">]><gpx><trk><trkseg><trkpt lat="1" lon="1"/></trkseg></trk></gpx>', null));
        const n = K.gpx(GPX.replace(/<time>[^<]*<\/time>/g, ''), null); assert.equal(n.points.length, 3);
        assert.equal(K.profile(g.points).length, 3);
    });
    await t('⏰ rappels : 31 janvier + 1 mois = 28 février ; chaque année ; tous les 10 jours ; prêts (30 jours), bocaux, arrosage', () => {
        assert.equal(K.addMonths('2025-01-31', 1), '2025-02-28'); assert.equal(K.nextDue('2025-01-31', 1, 0, '2026-12-22'), '2026-12-31');
        assert.equal(K.nextDue('2024-03-10', 12, 0, '2026-12-22'), '2027-03-10'); assert.equal(K.nextDue('2026-12-01', 0, 10, '2026-12-22'), '2026-12-31');
        assert.equal(K.loanState({ lent_on: '2026-10-01' }, '2026-12-22').state, 'late'); assert.equal(K.loanState({ lent_on: '2026-12-10' }, '2026-12-22').state, 'out');
        assert.equal(K.loanState({ lent_on: '2026-10-01', back_on: '2026-11-01' }, '2026-12-22').state, 'back');
        assert.equal(K.waterDue({ watered: '2026-12-20', water_every: 7 }, '2026-12-22'), '2026-12-27');
    });
    await t('🎲 champions (Noël à part), 🏅 records (temps et distance), 🪵 bois qui sèche, 🥕 pluie par mois, 📔 il y a un an', () => {
        const ch = K.champions([{ date: '2025-12-25', occasion: 'Noël', text: 'Anne : 12\nPaul : 20' }, { date: '2025-07-01', text: 'Anne : 30\nPaul : 2' }]);
        assert.deepEqual(ch.map(x => [x.year, x.noel, x.champions.join()]), [['2025', true, 'Paul'], ['2025', false, 'Anne']]);
        const b = K.bests([{ event: '10 km', value: '0:52:10', who: 'A' }, { event: '10 km', value: '0:49:00', who: 'B' }, { event: 'Saut', value: '5,2', better: 'high', who: 'C' }, { event: 'Saut', value: '4,9', better: 'high', who: 'D' }]);
        assert.equal(b['10 km'].who, 'B'); assert.equal(b.Saut.who, 'C');
        const w = K.woodStock([{ date: '2023-01-10', steres: 6, used: 2 }, { date: '2026-02-01', steres: 4 }], '2026-12-22'); assert.deepEqual([w.dry, w.drying], [4, 4]);
        const r = K.rainMonths([{ date: '2026-03-02', rain: 12, tmin: 2, tmax: 10 }, { date: '2026-03-20', rain: '3,5', tmin: 4, tmax: 14 }, { date: '2025-03-01', rain: 99 }], 2026);
        assert.deepEqual(r[2], { rain: 15.5, tn: 3, tx: 12, n: 2 });
        assert.deepEqual(K.yearAgo([{ date: '2025-12-22' }, { date: '2024-12-22' }, { date: '2025-12-21' }], '2026-12-22').map(x => x.date), ['2025-12-22', '2024-12-22']);
        assert.deepEqual(K.overlaps([{ title: 'a', from: '2026-07-01', to: '2026-07-10' }, { title: 'b', from: '2026-07-10', to: '2026-07-12' }, { title: 'c', from: '2026-08-01', to: '2026-08-02' }]).map(([x, y]) => x.title + y.title), ['ab']);
    });
    await t('📒 les 25 carnets : 4 thèmes, aucun champ plaque ni immatriculation, une position secrète seulement en pêche, confidentiels et partagés', () => {
        assert.equal(Object.keys(CARNETS).length, 25); assert.equal(GROUPS.length, 4);
        const conf = Object.keys(CARNETS).filter(k => CARNETS[k].conf).sort(); assert.deepEqual(conf, ['aidant', 'comptes', 'journal', 'scolaire']);
        assert.deepEqual(Object.keys(CARNETS).filter(k => CARNETS[k].share).sort(), ['planning', 'vacances']);
        const allFields = Object.entries(CARNETS).flatMap(([k, c]) => [...(c.types || []).flatMap(t => t.fields), ...Object.values(c.ents || {}).flatMap(e => e.fields)].map(f => [k, f]));
        assert.ok(!allFields.some(([, f]) => /plaque|immat|plate|registration|vin/i.test(f.k + ' ' + f.l)), 'aucune plaque');
        assert.deepEqual([...new Set(allFields.filter(([, f]) => f.t === 'spot').map(([k]) => k))], ['peche']);
        for (const [k, c] of Object.entries(CARNETS)) { assert.ok(c.icon && c.title && c.help && c.pro && c.con, k); assert.ok(GROUPS.some(g => g[0] === c.group), k); assert.ok((c.types || []).length || (c.free || []).length, k); }
        const defs = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-carnets-vie-defs.js'), 'utf8');
        assert.ok(!/\b(renault|peugeot|citro[eë]n|toyota|volkswagen|bordeaux|champagne|ch[aâ]teau [A-Z])/i.test(defs), 'aucune marque');
    });

    /* ═════ 1. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnets-vie-'));
    const dir = path.join(tmp, 'data');
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','MAZAUD','female','living',1),(2,'Paul','LACOMBE','male','deceased',0)");
$pdo->exec("INSERT INTO places(id,name,latitude,longitude) VALUES(1,'Valombre-sur-Lac',45.1,3.2),(2,'Durand-le-Bourg',45.3,3.4)");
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
    const get = async (op, q = {}) => { const r = await getRaw('carnets_vie', { op, ...q }); assert.equal(r.status, 200, `${op} ${JSON.stringify(r.body)}`); return r.body; };
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async (op, body = {}) => { const r = await post('carnets_vie_write', { op, ...body }); assert.equal(r.status, 200, `${op} ${JSON.stringify(r.body)}`); return r.body.result; };
    const dbText = () => fs.readFileSync(path.join(dir, 'genealogy.sqlite')).toString('latin1') + (fs.existsSync(path.join(dir, 'genealogy.sqlite-wal')) ? fs.readFileSync(path.join(dir, 'genealogy.sqlite-wal')).toString('latin1') : '');
    const iso = n => { const d = new Date(Date.now() + n * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const ids = {};
    let browserDone = Promise.resolve();
    try {
        await t('🔒 une GET n’écrit jamais : toutes les lectures sur une base sans table, aucune table cv_ créée', async () => {
            for (const [op, q] of [['home', {}], ['all', { carnet: 'maison' }], ['all', { carnet: 'journal' }], ['due', { days: 30 }], ['search', { q: 'perceuse' }], ['share', { carnet: 'vacances' }], ['meteo', { place_id: 1, year: 2025 }], ['spot', { id: 1 }]]) {
                const r = await getRaw('carnets_vie', { op, ...q }); assert.equal(r.status, 200, `${op} : ${JSON.stringify(r.body)}`);
            }
            assert.equal((await getRaw('carnets_vie', { op: 'file', id: 1 })).status, 422);
            assert.equal((await getRaw('my_agenda')).status, 200);
            assert.equal(sql("SELECT name FROM sqlite_master WHERE name LIKE 'cv_%'").length, 0);
            const h = await get('home'); assert.equal(Object.keys(h.carnets).length, 25);
        });
        await t('📒 les 25 carnets : une fiche, une entrée, un rappel chacun, relus', async () => {
            for (const [k, c] of Object.entries(CARNETS)) {
                const ty = (c.types || [])[0]; let recId = 0;
                const mark = k === 'aidant' ? SECRET[0] : k === 'scolaire' ? SECRET[1] : k === 'comptes' ? SECRET[2] : k === 'journal' ? SECRET[3] : `Fiche ${k}`;
                if (ty) { recId = (await w('save', { carnet: k, kind: 'rec', title: mark, data: { t: ty.k, note: `note ${mark}`, _p: [1], _pl: [1], _h: [] } })).id; ids[k] = recId; }
                const ek = ty ? (ty.ents || [])[0] : (c.free || [])[0];
                if (ek) ids[k + '_ent'] = (await w('save', { carnet: k, kind: 'ent', parent_id: ty ? recId : 0, date: '2025-12-22', title: '', data: { e: ek, text: mark, word: mark } })).id;
                ids[k + '_rem'] = (await w('save', { carnet: k, kind: 'rem', parent_id: recId, date: iso(5), title: `Rappel ${mark}`, data: { every_months: 12 } })).id;
                const A = await get('all', { carnet: k });
                assert.equal(A.items.length, (ty ? 1 : 0) + (ek ? 1 : 0) + 1, k);
                if (ty) { const r = A.items.find(i => i.id === recId); assert.equal(r.title, mark, k); assert.equal(r.data.t, ty.k); assert.equal(A.people['1'].name, 'Jeanne MAZAUD'); assert.equal(A.places['1'].name, 'Valombre-sur-Lac'); }
            }
            const h = await get('home'); assert.equal(h.carnets.maison.rec, 1); assert.equal(h.carnets.journal.ent, 1);
        });
        await t('🚗 véhicules : une plaque ou une immatriculation n’est jamais gardée', async () => {
            const r = await w('save', { carnet: 'vehicules', kind: 'rec', title: 'La voiture bleue de Paul', data: { t: 'vehicule', plate: 'AB-123-CD', immatriculation: 'AB-123-CD', registration: 'x', story: 'Les vacances' } });
            const it = (await get('all', { carnet: 'vehicules' })).items.find(i => i.id === r.id);
            assert.equal(it.data.plate, undefined); assert.equal(it.data.immatriculation, undefined); assert.equal(it.data.story, 'Les vacances');
            assert.ok(!dbText().includes('AB-123-CD'));
        });
        await t('↶ retirer une fiche retire ses entrées et rappels ; remettre les rend ; modifier rend l’état d’avant', async () => {
            const d = await w('delete', { id: ids.maison }); assert.equal(d.ids.length, 3);
            assert.equal((await get('all', { carnet: 'maison' })).items.length, 0);
            await w('restore', { ids: d.ids, files: d.files }); assert.equal((await get('all', { carnet: 'maison' })).items.length, 3);
            const s = await w('save', { id: ids.maison, title: 'Chaudière', data: { t: 'equip', room: 'cave' } }); assert.equal(s.prev.title, 'Fiche maison');
            await w('save', { id: ids.maison, ...s.prev }); assert.equal((await get('all', { carnet: 'maison' })).items.find(i => i.id === ids.maison).title, 'Fiche maison');
        });
        await t('✓ un rappel fait : chaque année → l’année suivante ; tous les mois depuis un 31 → fin du mois ; une seule fois → fait', async () => {
            const r = await w('done', { id: ids.maison_rem, done: true }); assert.equal(r.next, iso(5).replace(/^\d{4}/, y => String(Number(y) + 1)).replace(/-02-29$/, '-02-28'));
            const m = await w('save', { carnet: 'vehicules', kind: 'rem', date: '2025-01-31', title: 'Vidange', data: { every_months: 1 } });
            const n = await w('done', { id: m.id, done: true }); assert.match(n.next, /-(28|29|30|31)$/); assert.ok(n.next > iso(0));
            const o = await w('save', { carnet: 'vehicules', kind: 'rem', date: iso(-2), title: 'Contrôle', data: {} });
            await w('done', { id: o.id, done: true }); assert.equal((await get('all', { carnet: 'vehicules' })).items.find(i => i.id === o.id).data.done, true);
            assert.equal((await post('carnets_vie_write', { op: 'save', carnet: 'maison', kind: 'rem', title: 'sans date' })).status, 422);
        });
        await t('⏰ widget et 🗓 agenda : les rappels arrivent ; un prêt de plus de 30 jours ; un confidentiel n’a qu’un titre neutre', async () => {
            await w('save', { carnet: 'prets', kind: 'rec', title: 'La perceuse', data: { t: 'pret', to_text: 'Paul', lent_on: iso(-45) } });
            const due = (await get('due', { days: 30 })).items;
            assert.ok(due.some(x => x.carnet === 'prets' && x.title === 'La perceuse' && x.late)); assert.ok(due.some(x => x.title === 'Rappel Fiche vehicules · Fiche vehicules'), 'un rappel posé (le rappel de la maison, fait, est passé à l’an prochain)');
            const ag = (await getRaw('my_agenda')).body; const items = JSON.stringify(ag);
            assert.match(items, /📒 Rappel Fiche vehicules/); for (const m of SECRET) assert.ok(!items.includes(m), m);
            assert.match(items, /🔒/);
        });
        await t('🔐 chiffré : carnets confidentiels, coins secrets et pièces jointes confidentielles absents de la base, des exports et du journal', async () => {
            const sp = await w('save', { carnet: 'peche', kind: 'rec', title: 'Le coin aux cèpes', data: { t: 'coin', sort: 'cueillette' }, spot: SPOT }); ids.spot = sp.id;
            await w('file_add', { item_id: ids.aidant, name: 'ordonnance.txt', data: 'data:text/plain;base64,' + Buffer.from(SECRET[4]).toString('base64') });
            const raw = dbText(); for (const m of [...SECRET, Buffer.from(SECRET[4]).toString('base64'), '45.718273', '3.264519']) assert.ok(!raw.includes(m), `base : ${m}`);
            assert.match(sql(`SELECT sealed FROM cv_items WHERE id=${ids.journal_ent}`)[0].sealed, /^[a-z0-9]+:/i);
            assert.equal(sql(`SELECT title FROM cv_items WHERE id=${ids.journal_ent}`)[0].title, '');
            for (const a of ['export_json', 'export_gedcom', 'export_sqlite']) {
                const b = Buffer.from(await (await fetch(`${base}api.php?action=${a}`, { headers: { Cookie: cookie } })).arrayBuffer()).toString('latin1');
                for (const m of [...SECRET, '45.718273', '3.264519']) assert.ok(!b.includes(m), `${a} : ${m}`);
            }
            assert.ok(!/AIDANT|BULLETIN|COMPTE-DURAND|JOURNAL-MAZAUD|45\.71827/.test(JSON.stringify(sql('SELECT * FROM change_log'))), 'journal des changements');
            const src = ['lib/colis.php', 'lib/website_php.php', 'lib/backup.php', 'lib/presentation.php', 'lib/gedcom.php'].filter(f => fs.existsSync(path.join(appRoot, f))).map(f => fs.readFileSync(path.join(appRoot, f), 'utf8')).join('');
            assert.ok(!/cv_items|cv_files/.test(src), 'ni les colis, ni le site, ni la présentation, ni le GEDCOM ne lisent ces tables');
            const J = await get('all', { carnet: 'journal' }); assert.equal(J.items.find(i => i.id === ids.journal_ent).data.word, SECRET[3], 'relu en clair sur l’ordinateur principal');
            const f = (await get('all', { carnet: 'aidant' })).files[0]; assert.equal(f.data, undefined, 'la liste ne contient jamais le contenu');
            assert.equal(Buffer.from((await get('file', { id: f.id })).data.split(',')[1], 'base64').toString(), SECRET[4]);
            const P = await get('all', { carnet: 'peche' }); const coin = P.items.find(i => i.id === ids.spot); assert.equal(coin.has_spot, true); assert.ok(!JSON.stringify(P).includes('45.71'));
            assert.deepEqual((await get('spot', { id: ids.spot })).spot, SPOT, 'au clic seulement');
            assert.equal((await post('carnets_vie_write', { op: 'save', carnet: 'maison', kind: 'rec', title: 'x', data: {}, spot: SPOT })).status, 422, 'seule la pêche a des coins');
        });
        await t('🔎 la recherche trouve « perceuse », jamais un coin ; 🥕 météo d’autrefois : rien en ligne (installée ou non)', async () => {
            const s = (await get('search', { q: 'perceuse' })).items; assert.ok(s.some(x => x.carnet === 'prets'));
            assert.equal((await get('search', { q: '45.718' })).items.length, 0);
            const m = await get('meteo', { place_id: 1, year: 2025 }); assert.equal(typeof m.installed, 'boolean');
        });
        await t('🥾 une randonnée GPX enregistrée (trace, distance, D+) puis relue', async () => {
            const g = K.gpx(GPX, null);
            const r = await w('save', { carnet: 'rando', kind: 'rec', title: g.name, date: g.date, data: { t: 'rando', day: g.date, track: g.points, km: g.km, up: g.up, down: g.down } });
            const it = (await get('all', { carnet: 'rando' })).items.find(i => i.id === r.id); assert.equal(it.data.track.length, 3); assert.equal(it.data.up, 20);
        });
        await t('📦 le déménagement est fait : un domicile (Résidence) pour la personne choisie ; ↶ retire seulement celui-là', async () => {
            const before = sql("SELECT COUNT(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='RESI'")[0].n;
            const mv = await w('save', { carnet: 'demenagement', kind: 'rec', title: 'Vers Durand-le-Bourg', data: { t: 'move', day: '2026-11-15', address: '3 rue des Tilleuls, Durand-le-Bourg', who: [2], _p: [2] } });
            assert.equal((await post('carnets_vie_write', { op: 'move_done', id: mv.id, persons: [], address: 'x' })).status, 422, 'personne choisie : rien');
            const x = await w('move_done', { id: mv.id, persons: [2], address: '3 rue des Tilleuls, Durand-le-Bourg', date: '2026-11-15', place_id: 2 });
            assert.equal(x.events.length, 1);
            const ev = sql(`SELECT e.* FROM events e WHERE e.id=${x.events[0]}`)[0]; assert.equal(Number(ev.person_id), 2); assert.match(ev.date_text || '', /15 novembre 2026/);
            assert.equal(sql("SELECT COUNT(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='RESI'")[0].n, before + 1);
            const u = await w('move_undo', { id: mv.id, events: [...x.events, 999999] }); assert.deepEqual(u.removed, x.events);
            assert.equal(sql("SELECT COUNT(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='RESI'")[0].n, before);
        });
        await t('📤 maison de vacances partagée par un fichier : reçu ailleurs (ajout), un changement plus récent remplace, ↶ ; un confidentiel ne se partage pas', async () => {
            const s = await w('save', { carnet: 'vacances', kind: 'rec', title: 'Séjour des LACOMBE', data: { t: 'sejour', from: '2027-07-01', to: '2027-07-14', _p: [1] } });
            await w('save', { carnet: 'vacances', kind: 'ent', parent_id: s.id, date: '2027-07-02', data: { e: 'x', text: 'arrivée' } }).catch(() => {});
            const pk = await get('share', { carnet: 'vacances' }); assert.equal(pk.format, 'lcnda-carnet'); assert.ok(!JSON.stringify(pk).includes('"_p"'), 'les fiches de personnes ne voyagent pas');
            assert.equal((await getRaw('carnets_vie', { op: 'share', carnet: 'journal' })).status, 422);
            // reçu « ailleurs » : on retire tout puis on applique
            const all = (await get('all', { carnet: 'vacances' })).items; const del = []; for (const it of all.filter(i => i.kind === 'rec')) del.push(...(await w('delete', { id: it.id })).ids);
            sql("SELECT 1"); php(`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec("UPDATE cv_items SET uuid='' WHERE carnet='vacances' AND deleted=1");`);
            const r = await w('share_apply', { package: pk }); assert.equal(r.added.length, pk.items.length);
            assert.equal((await get('all', { carnet: 'vacances' })).items.filter(i => i.kind === 'rec').length, pk.items.filter(i => i.kind === 'rec').length);
            const again = await w('share_apply', { package: pk }); assert.equal(again.added.length + again.replaced.length, 0, 'deux fois le même fichier : rien');
            const newer = { ...pk, items: pk.items.map(i => ({ ...i, title: i.title + ' (modifié)', updated_at: '2999-01-01 00:00:00' })) };
            const r2 = await w('share_apply', { package: newer }); assert.ok(r2.replaced.length >= 1);
            await w('share_undo', { receipt: r2 }); assert.ok(!(await get('all', { carnet: 'vacances' })).items.some(i => /modifié/.test(i.title)));
            await w('share_undo', { receipt: r }); assert.equal((await get('all', { carnet: 'vacances' })).items.length, 0);
            assert.equal((await post('carnets_vie_write', { op: 'share_apply', package: { ...pk, carnet: 'journal' } })).status, 422);
        });
        await t('🔒 mode consultation (et appareil invité, même règle) : aucun carnet confidentiel, aucun coin, pas un vivant nommé ; écriture refusée (423)', async () => {
            const k = await post('kiosk_enter', { password: 'secret1' }); assert.equal(k.status, 200, JSON.stringify(k.body));
            try {
                for (const c of ['aidant', 'scolaire', 'comptes', 'journal']) { const r = await get('all', { carnet: c }); assert.equal(r.locked, true, c); assert.equal(r.items.length, 0); }
                const h = await get('home'); for (const c of ['aidant', 'scolaire', 'comptes', 'journal']) { assert.equal(h.carnets[c].locked, true); assert.equal(h.carnets[c].rec, 0); }
                const all = JSON.stringify([h, await get('due', { days: 400 }), await get('search', { q: 'Fiche' }), await get('search', { q: 'VALOMBRE' }), (await getRaw('my_agenda')).body]);
                for (const m of SECRET) assert.ok(!all.includes(m), m);
                assert.equal((await get('spot', { id: ids.spot })).locked, true);
                const m = await get('all', { carnet: 'maison' }); assert.equal(m.ro, true); assert.equal(m.people['1'].name, '', 'une personne vivante n’est pas nommée'); assert.equal(m.people['1'].hidden, true);
                const f = sql("SELECT id FROM cv_files LIMIT 1")[0]; assert.equal((await get('file', { id: f.id })).locked, true);
                const r = await post('carnets_vie_write', { op: 'save', carnet: 'maison', kind: 'rec', title: 'x', data: {} }); assert.equal(r.status, 423, JSON.stringify(r.body));
            } finally { const x = await post('kiosk_exit', { password: 'secret1' }); assert.equal(x.status, 200, JSON.stringify(x.body)); }
        });

        /* ═════ 2. le navigateur ═════ */
        let chromium = null;
        if (!process.env.CV_SKIP_BROWSER) try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) console.log('— Playwright absent : partie navigateur sautée');
        else browserDone = (async () => {
            const browser = await chromium.launch();
            const errors = [];
            const noScroll = async (p, what) => { const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth })); assert.ok(o.sw <= o.iw + 1, `défilement de côté (${what}) : ${o.sw} > ${o.iw}`); };
            const open = async (vp, dark = false) => {
                const ctx = await browser.newContext({ viewport: vp, colorScheme: dark ? 'dark' : 'light' });
                const p = await ctx.newPage();
                p.on('pageerror', e => errors.push('pageerror ' + e.message));
                p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
                await p.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }); });
                await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
                await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.carnetsVie?.open);
                if (dark) { await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: 'dark' })); }); await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.carnetsVie?.open); }
                return { ctx, p };
            };
            const home = async p => { await p.evaluate(() => window.LCNDA_EXT.carnetsVie.open('')); await p.waitForSelector('.cv-page .cv-cards', { timeout: 20000 }); };
            const carnet = async (p, k) => { await p.evaluate(key => window.LCNDA_EXT.carnetsVie.open(key), k); await p.waitForSelector(`[data-cv-carnet="${k}"] .cv-tabs, [data-cv-carnet="${k}"] .cv-head`, { timeout: 15000 }); };
            try {
                for (const [name, vp, dark] of [['1440', { width: 1440, height: 900 }, false], ['390', { width: 390, height: 844 }, false], ['sombre', { width: 1280, height: 900 }, true]]) {
                    await t(`🖥 ${name} : l’accueil, les 25 carnets, chacune de leurs vues, une fiche ouverte ; rien ne dépasse ; aucune erreur`, async () => {
                        const { ctx, p } = await open(vp, dark);
                        try {
                            await home(p);
                            assert.equal(await p.$$eval('.cv-card-open[data-cv-open]', b => b.length), 25);
                            if (name === '390') await noScroll(p, 'accueil');
                            await p.fill('#cv-hq', 'perceuse'); await p.press('#cv-hq', 'Enter'); await p.waitForFunction(() => /perceuse/i.test(document.querySelector('[data-cv-hres]')?.textContent || ''));
                            for (const k of Object.keys(CARNETS)) {
                                await carnet(p, k);
                                const tabs = await p.$$eval('[data-cv-tab]', b => b.map(x => x.dataset.cvTab));
                                for (const tab of tabs) {
                                    await p.click(`[data-cv-tab="${tab}"]`); await p.waitForSelector(`[data-cv-tab="${tab}"].is-on`); await p.waitForTimeout(tab === 'pluie' ? 400 : 40);
                                    if (name === '390') await noScroll(p, `${k} / ${tab}`);
                                }
                                await p.click('[data-cv-tab="fiches"]');
                                const first = await p.$('[data-cv-rec-open]');
                                if (first) { await first.click(); await p.waitForSelector('.cv-head h2'); if (name === '390') await noScroll(p, `${k} / fiche`); }
                            }
                            assert.deepEqual(errors, []); assert.deepEqual(await p.evaluate(() => window.__csp || []), []);
                        } finally { await ctx.close(); }
                    });
                }
                await t('✍️ une fiche créée par la fenêtre (mode simple puis réglages avancés), relue après rechargement ; ↶ Annuler ; un rappel « chaque année »', async () => {
                    const { ctx, p } = await open({ width: 1280, height: 900 });
                    try {
                        await carnet(p, 'materiel');
                        await p.click('[data-cv-addrec]'); await p.waitForSelector('dialog.h-modal [name=f_title]');
                        assert.equal(await p.$eval('dialog.h-modal details.cv-adv', d => d.open), false, 'les réglages avancés sont fermés');
                        await p.fill('dialog.h-modal [name=f_title]', 'Tente VALOMBRE six places'); await p.fill('dialog.h-modal [name=f_where]', 'grenier');
                        await p.click('dialog.h-modal button[type=submit]'); await p.waitForFunction(() => /Tente VALOMBRE/.test(document.querySelector('.cv-head h2')?.textContent || ''));
                        await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.carnetsVie?.open); await carnet(p, 'materiel');
                        assert.ok(/Tente VALOMBRE/.test(await p.textContent('.cv-page')));
                        await p.click('[data-cv-rec-open]:has-text("Tente VALOMBRE")'); await p.waitForSelector('[data-cv-addrem]');
                        await p.click('[data-cv-addrem]'); await p.waitForSelector('dialog.h-modal .cv-radios');
                        assert.equal(await p.$$eval('dialog.h-modal .cv-radios label', l => l.length), 4); assert.ok(await p.$eval('dialog.h-modal .cv-radios', e => /✓/.test(e.textContent) && /✗/.test(e.textContent)));
                        await p.fill('dialog.h-modal [name=title]', 'Vérifier les arceaux'); await p.fill('dialog.h-modal [name=date]', iso(20)); await p.check('dialog.h-modal [name=repeat][value="12"]');
                        await p.click('dialog.h-modal button[type=submit]'); await p.waitForFunction(() => /Vérifier les arceaux/.test(document.querySelector('.cv-rems')?.textContent || ''));
                        await p.click('[data-cv-del]'); await p.waitForFunction(() => !document.querySelector('.cv-head'));
                        await p.waitForSelector('text=Retiré : « Tente VALOMBRE >> visible=true', { timeout: 5000 }); await p.locator('.ui-toast', { hasText: 'Tente VALOMBRE' }).locator('text=↶ Annuler').first().click(); // le toast du retrait (pas celui du rappel posé juste avant)
                        await p.waitForFunction(() => /Tente VALOMBRE/.test(document.querySelector('.cv-page')?.textContent || ''));
                        assert.deepEqual(errors, []);
                    } finally { await ctx.close(); }
                });
                await t('🤫 un coin secret : flou jusqu’au clic, puis lisible ; pas dans la page avant', async () => {
                    const { ctx, p } = await open({ width: 1280, height: 900 });
                    try {
                        await carnet(p, 'peche'); await p.click(`[data-cv-rec-open="${ids.spot}"]`); await p.waitForSelector('[data-cv-spot]');
                        assert.ok(!(await p.content()).includes('45.71827'));
                        await p.click('[data-cv-spot]'); await p.waitForSelector('[data-cv-spot].is-shown'); assert.match(await p.textContent('[data-cv-spot] .cv-blur'), /45\.71827/);
                        await p.click('[data-cv-print]').catch(() => {}); await p.waitForTimeout(500);
                        const printed = await p.evaluate(() => [...document.querySelectorAll('iframe')].map(f => { try { return f.contentDocument?.documentElement?.outerHTML || f.srcdoc || ''; } catch (_) { return ''; } }).join(''));
                        assert.ok(!printed.includes('45.71827'), 'jamais imprimé');
                    } finally { await ctx.close(); }
                });
                await t('🔒 consultation dans le navigateur : pas de carnet confidentiel, pas de coin, aucun POST carnets_vie_write', async () => {
                    const k = await post('kiosk_enter', { password: 'secret1' }); assert.equal(k.status, 200);
                    try {
                        const { ctx, p } = await open({ width: 1280, height: 900 });
                        let posts = 0; p.on('request', r => { if (r.method() === 'POST' && /carnets_vie_write/.test(r.url())) posts++; });
                        await home(p);
                        const cards = await p.$$eval('.cv-card-open[data-cv-open]', b => b.map(x => x.dataset.cvOpen)); for (const c of ['aidant', 'scolaire', 'comptes', 'journal']) assert.ok(!cards.includes(c), c);
                        await p.evaluate(() => window.LCNDA_EXT.carnetsVie.open('journal')); await p.waitForSelector('.cv-lock');
                        await carnet(p, 'peche'); await p.click(`[data-cv-rec-open="${ids.spot}"]`); await p.waitForSelector('.cv-head');
                        assert.equal(await p.$('[data-cv-spot]'), null); assert.equal(await p.$('[data-cv-addrec], [data-cv-editrec], [data-cv-del]'), null);
                        const txt = await p.textContent('#workspace'); for (const m of SECRET) assert.ok(!txt.includes(m), m);
                        assert.equal(posts, 0); await ctx.close();
                    } finally { await post('kiosk_exit', { password: 'secret1' }); }
                });
            } finally { await browser.close(); }
        })();
        await browserDone;
    } finally {
        await browserDone.catch(() => {}); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
