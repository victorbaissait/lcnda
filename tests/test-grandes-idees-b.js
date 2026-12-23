'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🏡 Vie de famille — grandes idées 8 à 15 (maquette validée docs/design/grandes-idees.html ; assets/js/app-vie-famille-core.js,
 * assets/js/heritage-vie-famille.js, heritage-vie-famille-b.js, lib/vie_famille.php) :   node tests/test-grandes-idees-b.js
 *  0. le moteur seul (Node) : réponses et budget d'une fête, famille proche, dates difficiles (fête des mères, six mois, une date à soi),
 *     semaines d'aménorrhée, toise « au même âge » (jamais de norme), arbre des boutures, quand semer, générations (âges moyens,
 *     distances), audio-guide (déplacements et phrases), arbre d'exemple imaginaire, fichier d'élève, empreinte du code ;
 *  1. le serveur (base neuve) : une GET n'écrit jamais (aucune table vf_, journal inchangé) ; fête, deuil, grossesse, toise, plantes
 *     enregistrés puis relus ; « le bébé est né » crée la fiche vivante reliée aux parents, puis ↶ ; la toise reprend le trésor ;
 *     rien dans l'export JSON ni le journal ; mode consultation : rien de privé, les plantes sans les vivants, écriture refusée (423) ;
 *  2. le navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : les 8 pages, rien qui dépasse à 390 px ; 🎧 l'audio-guide
 *     au clavier avec une voix simulée ; 🎒 le mode élève coupe le réseau et ne se quitte qu'avec le code ; consultation sans POST ;
 *     aucun attribut on…= ni script en ligne ; aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const K = require('../assets/js/app-vie-famille-core.js');
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); } console.log('\nTout est bon.'); };
const SECRET_MEM = 'Il sifflait en taillant la vigne VALOMBRE-SOUVENIR';
const FETE = 'Les 80 ans de Jeanne LACOMBE-FETE';

(async () => {
    /* ═════ 0. le moteur seul ═════ */
    await t('🎉 réponses et budget : oui, peut-être, non, sans réponse ; prévu, dépensé, reste', () => {
        const r = K.replyTotals([{ reply: 'yes', count: 2 }, { reply: 'maybe', count: 1 }, { reply: 'no' }, { reply: '' }]);
        assert.deepEqual([r.yes, r.maybe, r.no, r.none, r.people], [1, 1, 1, 1, 2]);
        const b = K.budgetTotals([{ planned: '100,50', spent: 80 }, { planned: 50, spent: 90 }]);
        assert.equal(b.planned, 150.5); assert.equal(b.spent, 170); assert.equal(b.over, true);
    });
    await t('👪 famille proche des personnes fêtées : les vivants seulement (Léa et Tom autour de Marc et Claire)', () => {
        const tr = K.exampleTree(), ids = K.closeFamily(tr, [15]).map(x => x.id);
        assert.ok(ids.includes(16) && ids.includes(17) && ids.includes(14)); assert.ok(!ids.includes(1), 'pas les morts');
    });
    await t('🕯️ dates difficiles : anniversaire du départ (la première année), six mois, fête des mères, une date à soi chaque année', () => {
        const d = K.hardDates({ death: '2026-09-10', birth: '1940-02-03' }, '2026-12-22', 365, { holidays: ['mothers'], extra: [{ iso: '1965-06-20', label: 'rencontre' }] });
        const kinds = d.map(x => x.kind); assert.ok(kinds.includes('death') && kinds.includes('sixmonths') && kinds.includes('mothers') && kinds.includes('own') && kinds.includes('birth'));
        assert.equal(d.find(x => x.kind === 'death').first, true); assert.equal(d.find(x => x.kind === 'sixmonths').iso, '2027-03-10');
        assert.equal(K.mothersDay(2026), '2026-05-31'); assert.equal(K.fathersDay(2026), '2026-06-21');
    });
    await t('🤰 semaines d’aménorrhée et terme ; dates dans le futur signalées', () => {
        const g = K.pregnancy({ lmp: '2026-06-08' }, '2026-12-22'); assert.equal(g.sa, 28); assert.equal(g.trimester, 2); assert.equal(g.due, '2027-03-22');
        assert.equal(K.pregnancy({ lmp: '2027-06-08' }, '2026-12-22').before, true); assert.equal(K.pregnancy({}, '2026-12-22'), null);
        assert.ok(K.treeNames(K.exampleTree(), 'f', 5).length >= 3);
    });
    await t('📏 toise : âge à la mesure, « au même âge » que le parent ; aucune norme dans le moteur', () => {
        const kid = K.growth([{ id: 1, date: '2022-01-01', cm: 102 }], '2018-01-01'), dad = K.growth([{ id: 2, date: '1990-01-01', cm: 99 }], '1986-01-01');
        const c = K.sameAge(kid, [{ id: 9, name: 'Marc DURAND', series: dad }]); assert.equal(c[0].age, 4); assert.equal(c[0].v, 99); assert.equal(c[0].parentName, 'Marc DURAND');
        assert.ok(!Object.keys(K).some(k => /norm|percentile|oms|who/i.test(k)), 'aucune fonction de norme');
    });
    await t('🌱 arbre des boutures (sans boucle), quand semer ce mois-ci', () => {
        const tr = K.cuttingsTree([{ id: 1, parent: null, date: '1950' }, { id: 2, parent: 1, date: '1970' }, { id: 3, parent: 2 }, { id: 4, parent: 4 }]);
        assert.equal(tr.length, 2); assert.equal(tr.find(x => x.id === 1).kids[0].kids[0].id, 3); assert.equal(K.treeDepth(tr), 3);
        assert.deepEqual(K.sowNow([{ id: 1, title: 'Haricot', sow: [4, 5] }, { id: 2, title: 'Rosier', sow: [11] }], 5).map(x => x.id), [1]);
    });
    await t('📊 générations depuis la racine : âges moyens au mariage et au décès, distances entre lieux de naissance', () => {
        const rows = K.generations(K.exampleTree(), 16, { mode: 'up' });
        assert.ok(rows.length >= 4); assert.equal(rows[0].gen, 1);
        assert.ok(rows.some(r => r.death != null) && rows.some(r => r.marriageF != null || r.marriageM != null) && rows.some(r => r.km != null));
        assert.match(K.csv(rows, [['gen', 'G'], ['death', 'D']]), /^G;D\r?\n/);
    });
    await t('🎧 audio-guide : haut = parents, bas = enfants, gauche/droite = frères et sœurs ; la phrase dit où aller', () => {
        const tr = K.exampleTree();
        assert.equal(K.guideMove(tr, 16, 'right'), 17); assert.equal(K.guideMove(tr, 17, 'left'), 16); assert.equal(K.guideMove(tr, 16, 'left'), null);
        const up = K.guideMove(tr, 16, 'up'); assert.ok([14, 15].includes(up)); assert.equal(K.guideMove(tr, up, 'down'), 16);
        const s = K.guideText(tr, 16); assert.match(s, /Tu es sur Léa DURAND/); assert.match(s, /Flèche haut : ses parents/); assert.match(s, /Gauche ou droite/);
    });
    await t('🏫 arbre d’exemple imaginaire (MAZAUD, LACOMBE, DURAND, VALOMBRE), fiches par niveau, fichier d’élève relu, empreinte du code', async () => {
        const tr = K.exampleTree(); assert.equal(tr.fictional, true);
        assert.deepEqual([...new Set(tr.people.map(p => p.last))].sort(), ['DURAND', 'LACOMBE', 'MAZAUD', 'VALOMBRE']);
        for (const [lv] of K.LEVELS) assert.ok(K.SHEETS[lv].length >= 3, lv);
        const f = K.studentFile({ name: 'Zoé', klass: 'CM1', answers: { 'c3a:0': 'Pierre' }, invented: [{ role: 'moi', first: 'Zoé', year: '2016' }], today: '2026-12-22' });
        assert.equal(f.type, 'lcnda-classe-eleve'); const back = K.readStudentFile(JSON.stringify(f)); assert.equal(back.name, 'Zoé'); assert.equal(K.readStudentFile('{"type":"autre"}'), null);
        const h = await K.hashCode('1234'); assert.match(h, /^[0-9a-f]{64}$/); assert.notEqual(h, await K.hashCode('1235'));
    });

    /* ═════ 1. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-grandes-idees-b-'));
    const dir = path.join(tmp, 'data');
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $db = db();
$db->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1,'Mende','Lozère','France',44.518,3.501),(2,'Rodez','Aveyron','France',44.35,2.575)");
$db->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES
 (1,'Pierre','MAZAUD','male','deceased',0),(2,'Rose','VALOMBRE','female','deceased',0),(3,'Jeanne','MAZAUD','female','living',0),
 (4,'Marc','DURAND','male','living',0),(5,'Léa','DURAND','female','living',1)");
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$B = $tag('BIRT'); $D = $tag('DEAT'); $M = $tag('MARR');
$ev = function (int $id, int $t, string $iso, ?int $pl) use ($db) { $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$id, $t, $iso, (int) substr($iso, 0, 4), $iso, $pl]); };
$ev(1, $B, '1920-03-04', 1); $ev(1, $D, '2026-09-10', 1); $ev(2, $B, '1925-05-06', 2); $ev(2, $D, '2001-01-02', 2); $ev(3, $B, '1950-07-08', 1); $ev(4, $B, '1984-02-01', 2); $ev(5, $B, '2016-04-05', 2);
$fam = function (int $a, int $b, array $kids, ?string $m) use ($db, $M) { $db->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $db->lastInsertId();
  if ($m) $db->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date) VALUES('family',?,?,?,?,?)")->execute([$f, $M, $m, (int) substr($m, 0, 4), $m]);
  foreach ($kids as $k) $db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); return $f; };
$fam(1, 2, [3], '1948-06-12'); $fam(4, 3, [5], null);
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
    const get = async (op, q = {}) => { const r = await getRaw('vie_famille', { op, ...q }); assert.equal(r.status, 200, `${op} : ${JSON.stringify(r.body)}`); return r.body.result ?? r.body; };
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async (op, body = {}) => { const r = await post('vie_famille_write', { op, ...body }); assert.equal(r.status, 200, `${op} : ${JSON.stringify(r.body)}`); return r.body.result; };
    const ids = {};
    let sansNavigateur = false;
    try {
        await t('🔒 une GET n’écrit jamais : toutes les lectures sur une base sans table, aucune table vf_ créée, journal inchangé ; pas d’écriture par GET', async () => {
            const before = sql('SELECT count(*) AS n FROM change_log')[0].n;
            for (const [op, q] of [['list', { kind: 'fete' }], ['list', { kind: 'deuil' }], ['list', { kind: 'grossesse' }], ['item', { id: 1 }], ['toise', {}], ['plantes', {}], ['widget', {}]]) {
                const r = await getRaw('vie_famille', { op, ...q }); assert.ok([200, 422].includes(r.status), `${op} : ${r.status} ${JSON.stringify(r.body)}`);
            }
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'vf_%'"), []);
            assert.equal(sql('SELECT count(*) AS n FROM change_log')[0].n, before);
            assert.notEqual((await getRaw('vie_famille_write', { op: 'save', kind: 'fete', title: 'x' })).status, 200);
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'vf_%'"), []);
        });
        await t('🎉 8 · une fête : invités (de l’arbre et hors de l’arbre), réponses, tâche, budget, relus ; la cousinade n’est qu’un renvoi', async () => {
            ids.fete = (await w('save', { kind: 'fete', title: FETE, date: '2027-07-08', data: { type: 'anniversaire', place: 'Mende', honorees: [3] } })).id;
            ids.g1 = (await w('save', { kind: 'fete_guest', parent_id: ids.fete, person_id: 4, data: { reply: 'yes', count: 2 } })).id;
            await w('save', { kind: 'fete_guest', parent_id: ids.fete, data: { name: 'Voisine Odette', reply: '' } });
            await w('save', { kind: 'fete_task', parent_id: ids.fete, title: 'Réserver la salle', data: { who: 'Marc', done: false } });
            await w('save', { kind: 'fete_budget', parent_id: ids.fete, title: 'Traiteur', data: { planned: '450', spent: 0 } });
            const L = await get('list', { kind: 'fete' }); assert.equal(L.items.length, 1); assert.deepEqual([L.items[0].counts.guests, L.items[0].counts.yes, L.items[0].counts.none], [2, 1, 1]);
            const I = await get('item', { id: ids.fete }); assert.equal(I.item.title, FETE); assert.equal(I.children.length, 4); assert.equal(I.people['4'].name.includes('Marc'), true);
            const bad = await post('vie_famille_write', { op: 'save', kind: 'fete', title: 'x', data: { type: 'messe' } }); assert.equal(bad.status, 200); // type inconnu → « autre »
            assert.equal((await get('item', { id: bad.body.result.id })).item.data.type, 'autre');
            await w('delete', { id: bad.body.result.id });
            const c = await w('save', { kind: 'fete', title: 'Cousinade des MAZAUD', data: { type: 'cousinade', cousinade_id: 0 } }); await w('delete', { id: c.id });
        });
        await t('🕯️ 10 · un carnet de deuil (ouvert seulement si on le veut) : souvenir, message ; au tableau de bord seulement si demandé, sans texte', async () => {
            ids.deuil = (await w('save', { kind: 'deuil', person_id: 1, data: { dash: false } })).id;
            await w('save', { kind: 'deuil_mem', parent_id: ids.deuil, date: '2026-12-01', data: { text: SECRET_MEM, by: 'Jeanne' } });
            await w('save', { kind: 'deuil_msg', parent_id: ids.deuil, data: { from: 'Famille LACOMBE', how: 'carte', text: 'Toutes nos pensées' } });
            assert.deepEqual((await get('widget')).mourn, []);
            await w('save', { kind: 'deuil', id: ids.deuil, person_id: 1, data: { dash: true } });
            const W = await get('widget'); assert.equal(W.mourn.length, 1); assert.ok(!JSON.stringify(W).includes('VALOMBRE-SOUVENIR'));
            const I = await get('item', { id: ids.deuil }); assert.equal(I.people['1'].death, '2026-09-10'); assert.equal(I.children.length, 2);
        });
        await t('🤰 11 · un journal de grossesse : semaine, échographie gardée dans le journal ; « le bébé est né » crée la fiche vivante reliée, puis ↶', async () => {
            ids.gro = (await w('save', { kind: 'grossesse', title: 'Bébé DURAND', data: { parents: [4, 3], lmp: '2026-06-08', names: [{ n: 'Rose', sex: 'f', fav: true }] } })).id;
            await w('save', { kind: 'gro_week', parent_id: ids.gro, data: { sa: 20, note: 'Premiers coups de pied' } });
            const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
            await w('save', { kind: 'gro_echo', parent_id: ids.gro, data: { img: png, sa: 12 } });
            const bad = await post('vie_famille_write', { op: 'save', kind: 'gro_echo', parent_id: ids.gro, data: { img: 'data:text/html;base64,PHNjcmlwdD4=' } }); assert.equal(bad.status, 422);
            const media = sql('SELECT count(*) AS n FROM media')[0].n;
            const r = await w('born', { id: ids.gro, first_name: 'Rose', last_name: 'DURAND', gender: 'female', birth_date: '2027-03-10', birth_place: 'Rodez' });
            ids.baby = Number(r.person_id || r.id || r.born_id); assert.ok(ids.baby > 5, JSON.stringify(r));
            const p = sql(`SELECT living_status FROM persons WHERE id=${ids.baby}`)[0]; assert.equal(p.living_status, 'living');
            assert.equal(sql(`SELECT count(*) AS n FROM family_children WHERE child_id=${ids.baby}`)[0].n, 1);
            assert.equal(sql('SELECT count(*) AS n FROM media')[0].n, media, 'l’échographie ne va jamais dans les médias');
            assert.equal((await get('item', { id: ids.gro })).item.data.born_id, ids.baby);
            await w('born_undo', { id: ids.gro });
            assert.equal(sql(`SELECT count(*) AS n FROM persons WHERE id=${ids.baby}`)[0].n, 0, '↶ la fiche est retirée');
            assert.ok(!(await get('item', { id: ids.gro })).item.data.born_id);
        });
        await t('📏 12 · la toise : mesures dans le trésor 📏 (tresor_items « height »), relues avec les parents ; suppression puis ↶', async () => {
            const a = await w('toise_save', { person_id: 5, date: '2020-04-05', cm: '102', kg: '16,5' });
            await w('toise_save', { person_id: 4, date: '1988-02-01', cm: '101' });
            assert.equal(sql("SELECT count(*) AS n FROM tresor_items WHERE kind='height'")[0].n, 2);
            const T = await get('toise'); assert.equal(T.items.length, 2); assert.deepEqual(T.parents['5'], [4, 3].filter(x => T.parents['5'].includes(x)));
            assert.equal(T.items.find(x => x.person_id === 5).kg, 16.5);
            const d = await w('toise_delete', { id: a.id }); assert.equal((await get('toise')).items.length, 1);
            await w('toise_restore', { row: d.row }); assert.equal((await get('toise')).items.length, 2);
            assert.equal((await post('vie_famille_write', { op: 'toise_save', person_id: 5, date: '2020-04-05', cm: '900' })).status, 422);
        });
        await t('🌱 13 · une plante transmise et ses dons (de Rose à Jeanne, de Jeanne à Léa), quand semer', async () => {
            ids.plant = (await w('save', { kind: 'plante', title: 'Haricot de grand-mère', person_id: 2, data: { how: 'graines', sow: [4, 5], origin: 'Le jardin de Rodez', place_id: 2 } })).id;
            const g1 = await w('save', { kind: 'plante_gift', parent_id: ids.plant, date: '1975-04-01', data: { from_id: 2, to_id: 3, how: 'graines' } });
            await w('save', { kind: 'plante_gift', parent_id: ids.plant, date: '2022-04-01', data: { from_id: 3, to_id: 5, how: 'graines', parent: g1.id } });
            const P = await get('plantes'); assert.equal(P.items.length, 1); assert.equal(P.gifts.length, 2); assert.ok(P.people['5']);
            assert.deepEqual(P.items[0].data.sow, [4, 5]);
        });
        await t('🔒 rien dans l’export JSON ni dans le journal (fête, souvenir, grossesse)', async () => {
            const ex = await (await fetch(`${base}api.php?action=export_json`, { headers: { Cookie: cookie } })).text();
            for (const s of ['VALOMBRE-SOUVENIR', 'LACOMBE-FETE', 'Premiers coups de pied', 'Bébé DURAND']) assert.ok(!ex.includes(s), s);
            const log = JSON.stringify(sql('SELECT * FROM change_log'));
            for (const s of ['VALOMBRE-SOUVENIR', 'LACOMBE-FETE', 'Premiers coups de pied']) assert.ok(!log.includes(s), 'journal : ' + s);
        });
        await t('🔒 mode consultation : fêtes, deuil, grossesse, toise, widget verrouillés ; plantes sans les vivants ; écriture refusée (423)', async () => {
            const k = await post('kiosk_enter', { password: 'secret1' }); assert.equal(k.status, 200, JSON.stringify(k.body));
            try {
                for (const [op, q] of [['list', { kind: 'fete' }], ['list', { kind: 'deuil' }], ['list', { kind: 'grossesse' }], ['item', { id: ids.fete }], ['item', { id: ids.deuil }], ['toise', {}], ['widget', {}]]) {
                    const r = await get(op, q); assert.equal(r.locked, true, op); const s = JSON.stringify(r); assert.ok(!/LACOMBE-FETE|VALOMBRE-SOUVENIR|Marc|Léa/.test(s), `${op} : ${s}`);
                }
                const P = await get('plantes'); assert.equal(P.items.length, 1); assert.ok(!P.people['5'] && !P.people['3'], 'aucun vivant'); assert.ok(P.people['2'], 'la grand-mère disparue reste');
                assert.ok(!JSON.stringify(P).match(/Jeanne|Léa/));
                const r = await post('vie_famille_write', { op: 'save', kind: 'fete', title: 'x' }); assert.equal(r.status, 423, JSON.stringify(r.body));
            } finally { const x = await post('kiosk_exit', { password: 'secret1' }); assert.equal(x.status, 200, JSON.stringify(x.body)); }
        });

        /* ═════ 2. le navigateur ═════ */
        let chromium = null;
        try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { /* sauté */ } }
        if (process.env.GIB_SANS_NAVIGATEUR) chromium = null; // partie serveur seule (essai rapide)
        if (!chromium) { console.log('— Playwright absent : partie navigateur sautée'); sansNavigateur = true; return; }
        const browser = await chromium.launch();
        const errors = [];
        const noScroll = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'défilement de côté');
        const open = async (vp, dark = false) => {
            const ctx = await browser.newContext({ viewport: vp, colorScheme: dark ? 'dark' : 'light' });
            await ctx.addInitScript(() => { // 🔊 une voix simulée : on garde ce qui est dit
                window.__spoken = [];
                const synth = { speaking: false, pending: false, paused: false, speak(u) { window.__spoken.push(u.text); }, cancel() {}, pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
                try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); } catch (_) {}
                window.SpeechSynthesisUtterance = function (text) { this.text = text; this.rate = 1; this.lang = ''; this.addEventListener = () => {}; };
            });
            const p = await ctx.newPage();
            p.on('pageerror', e => errors.push('pageerror ' + e.message));
            p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource|Mode élève/.test(m.text())) errors.push('console ' + m.text()); });
            await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.vieFamille?.open && window.LCNDA_EXT?.vieFamilleRender?.vf_audio);
            if (dark) { await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: 'dark' })); }); await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.vieFamilleRender?.vf_audio); }
            return { ctx, p };
        };
        const page = async (p, key, sel, sub = 0) => { await p.evaluate(([k, s]) => window.LCNDA_EXT.vieFamille.open(k, s), [key, sub]); await p.waitForSelector(`#workspace .vf-page ${sel}`, { timeout: 12000 }); await p.waitForTimeout(300); };
        const noInline = async p => assert.equal(await p.evaluate(() => [...document.querySelectorAll('#workspace .vf-page *')].filter(e => [...e.attributes].some(a => /^on/i.test(a.name))).length + document.querySelectorAll('#workspace .vf-page script').length), 0, 'aucun on…= ni script');
        try {
            for (const [name, vp, dark] of [['1440', { width: 1440, height: 950 }, false], ['390', { width: 390, height: 844 }, false], ['sombre', { width: 1440, height: 950 }, true]]) {
                const { ctx, p } = await open(vp, dark);
                await t(`[${name}] 🎉 fêtes : la liste, puis la fête (réponses, tâches, budget, plan de table, livret, couleur par le sélecteur de l’app)`, async () => {
                    await page(p, 'vf_fetes', '[data-vf-open-fete]');
                    assert.match(await p.textContent('#workspace'), /LACOMBE-FETE/);
                    await page(p, 'vf_fetes', '[data-vf-guests]', ids.fete);
                    const txt = await p.textContent('#workspace'); assert.match(txt, /1 oui/); assert.match(txt, /Réserver la salle/); assert.match(txt, /Traiteur/); assert.match(txt, /plan de table des cousins/i);
                    assert.ok(await p.$('#workspace [data-vf-livret]') && await p.$('#workspace [data-vf-livret-layout]'));
                    assert.ok(await p.$('#workspace [data-vf-color] input'), 'couleur par UI.colorField');
                    await noInline(p); if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 🕯️ deuil : souvenir, dates difficiles, messages, démarches (data-sp9-steps-board), bougie, cimetière`, async () => {
                    await page(p, 'vf_deuil', '[data-sp9-steps-board]', ids.deuil);
                    const txt = await p.textContent('#workspace'); assert.match(txt, /VALOMBRE-SOUVENIR/); assert.match(txt, /L’anniversaire de son départ/); assert.match(txt, /Famille LACOMBE/);
                    assert.ok(await p.$('#workspace [data-vf-tresor="bougie"]') && await p.$('#workspace [data-vf-tresor="carnet-cimetiere"]'));
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 🤰 grossesse : semaines, échographie, prénoms (et ceux de l’arbre), « Le bébé est né »`, async () => {
                    await page(p, 'vf_grossesse', '[data-vf-born]', ids.gro);
                    const txt = await p.textContent('#workspace'); assert.match(txt, /SA/); assert.match(txt, /Premiers coups de pied/); assert.match(txt, /Rose/);
                    assert.ok(await p.$('#workspace .vf-thumbs img'));
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 📏 toise : la courbe, « au même âge » que Marc, jamais de norme`, async () => {
                    await page(p, 'vf_toise', '[data-vf-toise-form]');
                    const txt = await p.textContent('#workspace'); assert.match(txt, /au même âge/); assert.match(txt, /Jamais de comparaison|aucune courbe « normale »/);
                    assert.ok(await p.$('#workspace [data-vf-chart] svg'));
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 🌱 semences : la plante, l’arbre des boutures`, async () => {
                    await page(p, 'vf_semences', '[data-vf-open-plant]');
                    await page(p, 'vf_semences', '.vf-chart svg', ids.plant);
                    assert.match(await p.textContent('#workspace'), /Haricot de grand-mère/);
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 🏫 classe : arbre imaginaire, fiches par niveau (cases empilées ✓ · ✗), trésors d’école`, async () => {
                    await page(p, 'vf_classe', '[data-vfc-sheets] li');
                    const txt = await p.textContent('#workspace'); assert.match(txt, /MAZAUD/); assert.match(txt, /✓ .* · ✗ /); assert.match(txt, /exposé pour l’école/i);
                    assert.ok(!txt.includes('Léa DURAND') || txt.includes('imaginaire'));
                    await p.click('#workspace .vf-radios input[value="c2"]'); await p.waitForTimeout(200);
                    assert.match(await p.textContent('[data-vfc-sheets]'), new RegExp(K.SHEETS.c2[0].title.slice(0, 12)));
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 📊 chiffres : tableau par génération, dessin, phrase descriptive, exports`, async () => {
                    await page(p, 'vf_chiffres', '.vf-table.is-stack tbody tr');
                    assert.ok(await p.$('#workspace .vf-chart svg')); assert.ok((await p.textContent('#workspace [data-vf-desc]')).length > 10);
                    assert.ok(await p.$('#workspace [data-vfn-csv]') && await p.$('#workspace [data-vfn-layout]'));
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 🎧 audio-guide : flèches, Entrée, vitesse ; aria-live ; voix simulée`, async () => {
                    await page(p, 'vf_audio', '[data-vfa-guide]');
                    await p.evaluate(() => { window.LCNDA_EXT.vieFamille.setPref('audioLast', 5); });
                    await page(p, 'vf_audio', '[data-vfa-card] .vf-big');
                    assert.match(await p.textContent('[data-vfa-card]'), /Léa/);
                    await p.focus('[data-vfa-guide]'); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(150);
                    assert.match(await p.textContent('[data-vfa-card]'), /Marc|Jeanne/);
                    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(150); assert.match(await p.textContent('[data-vfa-card]'), /Léa/);
                    await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150);
                    await p.keyboard.press('Enter'); await p.waitForTimeout(150);
                    await p.keyboard.press('+'); await p.waitForTimeout(150);
                    assert.equal(await p.getAttribute('[data-vfa-live]', 'aria-live'), 'polite');
                    await p.waitForTimeout(100);
                    const spoken = await p.evaluate(() => window.__spoken.join(' | ')); assert.match(spoken, /Léa/); assert.match(spoken, /Pas de frère ou sœur avant/); assert.match(spoken, /Vitesse 1,1/);
                    if (name === '390') await noScroll(p);
                });
                await ctx.close();
            }
            await t('🎒 mode élève : réseau coupé, le reste de l’app inerte, on ne sort qu’avec le code ; le travail se rend en fichier', async () => {
                const { ctx, p } = await open({ width: 390, height: 844 });
                await page(p, 'vf_classe', '[data-vfc-start]');
                await p.fill('[data-vfc-start] [name=code]', 'prof42'); await p.click('[data-vfc-go]');
                await p.waitForSelector('#vf-eleve .vf-eleve-in');
                assert.equal(await p.evaluate(() => document.querySelector('.app-shell, #app, main')?.closest('[inert]') != null || [...document.body.children].filter(e => e.id !== 'vf-eleve').every(e => e.hasAttribute('inert'))), true);
                const net = await p.evaluate(async () => { try { await fetch('api.php?action=kiosk_state'); return 'passé'; } catch (e) { return 'coupé'; } }); assert.equal(net, 'coupé');
                const xhr = await p.evaluate(() => { try { const x = new XMLHttpRequest(); x.open('GET', 'api.php'); return 'passé'; } catch (_) { return 'coupé'; } }); assert.equal(xhr, 'coupé');
                assert.equal(await p.evaluate(() => window.open('https://example.org')), null);
                await p.fill('#vf-eleve [name=name]', 'Zoé'); await p.fill('#vf-eleve [data-vfe-a]', 'Pierre MAZAUD');
                const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#vf-eleve [data-vfe-give]')]);
                const f = K.readStudentFile(fs.readFileSync(await dl.path(), 'utf8')); assert.equal(f.name, 'Zoé'); assert.ok(Object.values(f.answers).includes('Pierre MAZAUD'));
                await p.reload(); await p.waitForSelector('#vf-eleve .vf-eleve-in', { timeout: 10000 }); // un rechargement ne fait pas sortir
                await noScroll(p);
                await p.click('#vf-eleve details summary'); await p.fill('#vf-eleve [data-vfe-code]', 'faux'); await p.click('#vf-eleve [data-vfe-exit]'); await p.waitForTimeout(300);
                assert.ok(await p.$('#vf-eleve')); assert.match(await p.textContent('#vf-eleve [data-vfe-err]'), /pas le bon code/);
                await p.fill('#vf-eleve [data-vfe-code]', 'prof42'); await p.click('#vf-eleve [data-vfe-exit]'); await p.waitForTimeout(400);
                assert.equal(await p.$('#vf-eleve'), null); assert.equal(await p.evaluate(() => document.querySelectorAll('[inert]').length), 0);
                assert.equal(await p.evaluate(async () => (await fetch('api.php?action=kiosk_state')).status), 200, 'réseau rendu');
                await ctx.close();
            });
            await t('🎒 mode élève, code oublié : le code se montre en le tapant, il reste sur cet ordinateur ; « Code oublié ? » ouvre la sortie après 15 minutes, bandeau visible ; sans aucun code gardé, on n’est pas enfermé', async () => {
                const { ctx, p } = await open({ width: 390, height: 844 });
                await page(p, 'vf_classe', '[data-vfc-start]');
                await p.fill('[data-vfc-start] [name=code]', 'prof42'); await p.click('[data-vfc-show]'); assert.equal(await p.getAttribute('[data-vfc-start] [name=code]', 'type'), 'text');
                await p.click('[data-vfc-show]'); assert.equal(await p.getAttribute('[data-vfc-start] [name=code]', 'type'), 'password');
                await p.click('[data-vfc-go]'); await p.waitForSelector('#vf-eleve .vf-eleve-in');
                const kept = await p.evaluate(() => ({pref: localStorage.getItem('genealogie-vie-famille') || '', st: JSON.parse(localStorage.getItem('lcnda-classe-eleve'))}));
                assert.ok(!/classeHash|prof42/.test(kept.pref), 'pas dans les réglages copiés dans la base'); assert.match(kept.st.hash, /^[0-9a-f]{64}$/); assert.ok(!JSON.stringify(kept.st).includes('prof42'));
                await p.click('#vf-eleve details summary'); await p.click('#vf-eleve [data-vfe-forgot]'); await p.waitForSelector('#vf-eleve [data-vfe-left]');
                assert.match(await p.textContent('#vf-eleve [data-vfe-wait]'), /sans le code.*(15:00|14:5\d)/s); assert.equal(await p.$('#vf-eleve [data-vfe-free]'), null, 'pas de sortie tout de suite');
                await noScroll(p); await p.waitForTimeout(2300); assert.match(await p.textContent('#vf-eleve [data-vfe-left]'), /^14:5\d$/, 'le temps passe');
                await p.click('#vf-eleve [data-vfe-waitx]'); assert.equal(await p.$('#vf-eleve [data-vfe-wait]'), null); assert.equal(await p.evaluate(() => 'waited' in JSON.parse(localStorage.getItem('lcnda-classe-eleve'))), false, 'annulé');
                await p.evaluate(() => { const k = 'lcnda-classe-eleve', s = JSON.parse(localStorage.getItem(k)); s.waited = 898; localStorage.setItem(k, JSON.stringify(s)); });
                await p.reload(); await p.waitForSelector('#vf-eleve [data-vfe-free]', { timeout: 15000 }); await p.click('#vf-eleve [data-vfe-free]'); await p.waitForTimeout(300);
                assert.equal(await p.$('#vf-eleve'), null); assert.equal(await p.evaluate(() => localStorage.getItem('lcnda-classe-eleve')), null);
                await p.evaluate(() => localStorage.setItem('lcnda-classe-eleve', JSON.stringify({on: true, level: 'c3'}))); await p.reload(); await p.waitForSelector('#vf-eleve .vf-eleve-in', { timeout: 10000 }); // l'empreinte perdue (réglages remis à zéro)
                await p.click('#vf-eleve details summary'); await p.click('#vf-eleve [data-vfe-exit]'); await p.waitForTimeout(400); assert.equal(await p.$('#vf-eleve'), null, 'plus de code gardé : on sort');
                await ctx.close();
            });
            await t('🧭 Je veux… : « organiser une fête », « audio guide » trouvés ; widget 🏡 au tableau de bord', async () => {
                const { ctx, p } = await open({ width: 1280, height: 900 });
                const found = await p.evaluate(() => { const out = []; for (const f of window.LCNDA_EXT.quickSearchProviders) { try { out.push(...(f('fête') || []).map(x => x.label), ...(f('audio guide') || []).map(x => x.label)); } catch (_) {} } return out.join(' | '); });
                assert.match(found, /Fêtes de famille/); assert.match(found, /Audio-guide/);
                assert.ok(await p.evaluate(() => window.LCNDA_APP.defaultDashboardBlocks.some(b => b[0] === 'vf_widget')));
                await ctx.close();
            });
            await t('mode consultation : fêtes, deuil, grossesse, toise montrent le cadenas ; aucun POST ; l’audio-guide sans les vivants', async () => {
                const r = await post('kiosk_enter', { password: 'secret1' }); assert.equal(r.status, 200, JSON.stringify(r.body));
                try {
                    const { ctx, p } = await open({ width: 1280, height: 900 });
                    const posts = []; p.on('request', q => { if (q.method() !== 'GET' && !/save_settings|kiosk/.test(q.url())) posts.push(q.url()); });
                    await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, { timeout: 8000 });
                    for (const k of ['vf_fetes', 'vf_deuil', 'vf_grossesse', 'vf_toise']) { await page(p, k, '.vf-lock'); assert.ok(!/LACOMBE-FETE|VALOMBRE-SOUVENIR|Premiers coups/.test(await p.textContent('#workspace')), k); }
                    await page(p, 'vf_audio', '[data-vfa-card] .vf-big');
                    assert.ok(!/Léa|Marc|Jeanne/.test(await p.textContent('#workspace [data-vfa-guide]')), 'aucun vivant');
                    await page(p, 'vf_semences', '[data-vf-open-plant]'); assert.equal(await p.$('#workspace [data-vf-plant-new]'), null);
                    assert.deepEqual(posts, []);
                    await ctx.close();
                } finally { const x = await post('kiosk_exit', { password: 'secret1' }); assert.equal(x.status, 200, JSON.stringify(x.body)); }
            });
            await t('aucune erreur JavaScript', async () => { assert.deepEqual(errors, []); });
        } finally { await browser.close(); }
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });        if (sansNavigateur) finish();
    }
    finish();
})();
