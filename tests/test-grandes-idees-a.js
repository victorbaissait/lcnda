'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 💡 Grandes idées 1 à 7 (maquette docs/design/grandes-idees.html ; lib/grandes_idees_a.php, assets/js/app-grandes-idees-a-core.js,
 * assets/js/heritage-grandes-idees-a.js) :   node tests/test-grandes-idees-a.js
 *  0. le moteur seul (Node) : jamais un mot de passe, l'état d'un papier (la règle des pièces d'identité), le plan 3-2-1, l'estimation à
 *     refaire, les signes d'une arnaque, les feuilles à imprimer (échappées, sans mot de passe) ;
 *  1. le serveur (base neuve) : une GET n'écrit jamais (aucune table gia_) ; 🗝️ comptes, 🕊️ volontés, 📋 directives, 🗂️ papiers
 *     enregistrés, relus, retirés et remis (↶) ; un mot de passe refusé (422) ; le contenu CHIFFRÉ dans la base (le fichier, l'export
 *     SQLite, l'export JSON, le GEDCOM et le journal ne contiennent aucun texte en clair) ; échéances du widget ; 💍 valeurs ;
 *     💾 empreintes : premier calcul par paquets, reprise, un fichier modifié, un fichier disparu, « c'est voulu », « oublier », ↶ ;
 *     mode consultation : rien (locked), écriture refusée (423) ;
 *  2. le navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : 🕊️ Préparer l'après (ajout d'un compte, alerte
 *     « mot de passe », relu après rechargement), volontés, directives, papiers, arnaques ; 💾 plan 3-2-1 et calcul des empreintes ;
 *     💍 sur l'inventaire des objets ; le widget ; rien qui dépasse à 390 px ; aucune erreur JS ni violation CSP ; consultation : rien.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const K = require('../assets/js/app-grandes-idees-a-core.js');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`\n${passed} réussi(s), ${failed} échec(s)`); if (failed) process.exit(1); console.log('Tout est bon.'); process.exit(0); };
const SECRET_MARK = ['MESSAGERIE-MAZAUD', 'Rocher-de-VALOMBRE', 'Paul LACOMBE', 'Clinique-DURAND-PRIVE', 'BAGUE-DURAND-4200'];

(async () => {
    /* ═════ 0. le moteur seul ═════ */
    await t('🔒 jamais un mot de passe : « mot de passe : … », un mot qui mêle majuscules, minuscules et chiffres ; pas une phrase, une adresse, un téléphone', () => {
        for (const s of ['mot de passe : Rex2019!', 'MDP=chouette12', 'Tr0ub4dor&3', 'code pin : 4521', 'MazaudJ2024']) assert.equal(K.secretLike(s), true, s);
        for (const s of ['Le mot de passe est dans l’enveloppe chez le notaire', 'jeanne.mazaud@exemple.fr', '06 12 34 56 78', 'https://exemple.fr/a1B2c3D4', 'le carnet bleu du secrétaire', '']) assert.equal(K.secretLike(s), false, s);
    });
    await t('🗂️ papiers : expiré, bientôt (60 jours comme les pièces d’identité de la succession), bon, sans date ; rangés expirés d’abord', () => {
        assert.equal(K.ID_WARN, 60);
        assert.deepEqual(K.paperState('2026-12-01', '2026-12-22'), { state: 'expired', days: -21 });
        assert.equal(K.paperState('2027-02-01', '2026-12-22').state, 'soon');
        assert.equal(K.paperState('2028-02-01', '2026-12-22').state, 'ok');
        assert.equal(K.paperState('', '2026-12-22').state, 'none');
        const s = K.sortPapers([{ id: 1, data: { expiry: '2028-01-01' } }, { id: 2, data: {} }, { id: 3, data: { expiry: '2026-01-01' } }, { id: 4, data: { expiry: '2027-01-05' } }], '2026-12-22', 60);
        assert.deepEqual(s.map(x => x.id), [3, 4, 1, 2]);
    });
    await t('💾 plan 3-2-1 : la base seule (1/1/0) ; + sauvegarde sur un autre disque + copie chez un proche cochée = rempli', () => {
        let P = K.plan321({}); assert.deepEqual([P.copies, P.supports, P.away, P.all], [1, 1, 0, false]);
        P = K.plan321({ auto: { last_ok_time: '2026-12-20T10:00:00', custom: true, same_disk: false }, ticks: { family: true } });
        assert.deepEqual([P.copies, P.supports, P.away, P.all], [3, 3, 1, true]);
        P = K.plan321({ auto: { last_ok_time: 'x', custom: false }, offsite: { dirs: [{ reachable: true, last_file: { name: 'a' }, same_disk: true }] } });
        assert.deepEqual([P.copies, P.supports, P.away], [3, 1, 0], 'trois copies sur le même disque : un seul support');
        assert.equal(K.plan321({ vault: { last_sent_days: 4 } }).away, 1, 'la copie chez un cousin compte hors de la maison');
    });
    await t('💍 estimation : à refaire au bout de 5 ans (ou du nombre noté) ; total', () => {
        assert.deepEqual(K.valueDue({ date: '2020-03-01' }, '2026-12-22', 5), { due: '2025-03-01', late: true });
        assert.equal(K.valueDue({ date: '2024-03-01', years: 10 }, '2026-12-22', 5).late, false);
        assert.equal(K.valueDue({}, '2026-12-22').late, false);
        assert.equal(K.total({ 1: { value: 1200 }, 2: { value: 300.5 }, 3: {} }), 1500.5);
        assert.equal(K.euro(1500.5), '1 500,5 €'.replace(' ', '\u202f'));
    });
    await t('🛡️ arnaque : 0 signe rien, 1 signe prudence, 2 signes arnaque ; « frais d’avance » repéré', () => {
        assert.equal(K.scamLevel([]).level, 'none'); assert.equal(K.scamLevel(['fees']).level, 'doubt'); assert.equal(K.scamLevel(['fees']).fees, true);
        assert.equal(K.scamLevel(['fees', 'urgent']).level, 'scam'); assert.equal(K.scamLevel(['inconnu']).n, 0);
        const sh = K.scamSheet(); assert.ok(sh.parts[0].lines.length === K.SIGNS.length); assert.match(K.sheetHtml(sh), /cybermalveillance\.gouv\.fr/);
    });
    await t('🖨 feuilles : échappées, la personne de confiance signe, l’identité à écrire à la main, « à qui » quand on transmet', () => {
        const a = K.accountsSheet([{ data: { service: '<b>Mail</b>', category: 'mail', wish: 'transmit', to: 'Claire VALOMBRE', access: 'enveloppe' } }]);
        assert.match(a.parts[0].lines[0], /à Claire VALOMBRE/); const h = K.sheetHtml(a); assert.ok(!h.includes('<b>Mail</b>') && h.includes('&lt;b&gt;Mail'));
        const d = K.directivesSheet({ trusted_name: 'Paul LACOMBE', wishes_life: 'pas d’acharnement' }); const txt = JSON.stringify(d);
        assert.match(txt, /Paul LACOMBE/); assert.match(txt, /Nom et prénoms : …/); assert.match(txt, /Signature de la personne de confiance/); assert.equal(d.sign, true);
        const f = K.funeralSheet({ mode: 'cremation', ashes: 'jardin du souvenir', contract: 'yes', contract_who: 'Mutuelle LACOMBE' }); assert.match(JSON.stringify(f), /jardin du souvenir/); assert.match(JSON.stringify(f), /Mutuelle LACOMBE/);
        const v = K.valuablesSheet([{ id: 1, title: 'Bague' }, { id: 2, title: 'Horloge' }], { 1: { value: 4200, date: '2024-05-02', by: 'M. DURAND' } }); assert.equal(v.parts.length, 1); assert.match(v.intro, /4\s200 €/);
        assert.ok(K.sheetParas(v).length > 2);
    });

    /* ═════ 1. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : partie serveur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-grandes-idees-a-'));
    const dir = path.join(tmp, 'data'), media = path.join(dir, 'media');
    const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
    fs.mkdirSync(media, { recursive: true });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    for (let i = 1; i <= 5; i++) fs.writeFileSync(path.join(media, `photo-${i}.png`), Buffer.concat([png, Buffer.from([i])]));
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','MAZAUD','female','living',1)");
for ($i = 1; $i <= 5; $i++) { $pdo->exec("INSERT INTO media(id,title,media_type,filename,source_type) VALUES($i,'Photo $i','image','photo-$i.png','local')"); }
$pdo->exec("INSERT INTO family_objects(id,title,kind,description,location_text) VALUES(1,'La bague de Jeanne','bijou','Or et grenat','le secrétaire'),(2,'L’horloge','meuble','Comtoise','')");
$pdo->exec("CREATE TABLE IF NOT EXISTS family_collection_media(id INTEGER PRIMARY KEY AUTOINCREMENT, collection_type TEXT NOT NULL, collection_id INTEGER NOT NULL, media_id INTEGER NOT NULL, position REAL NOT NULL DEFAULT 0)");
$pdo->exec("INSERT INTO family_collection_media(collection_type,collection_id,media_id,position) VALUES('family_object',1,1,0),('family_object',1,2,1)");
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
    const get = async (op, q = {}) => { const r = await getRaw('gia', { op, ...q }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
    const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
    const w = async (op, body = {}) => { const r = await post('gia_write', { op, ...body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
    const ids = {};
    const iso = n => { const d = new Date(Date.now() + n * 86400000); return d.toISOString().slice(0, 10); };
    const dbText = () => fs.readFileSync(path.join(dir, 'genealogy.sqlite')).toString('latin1') + (fs.existsSync(path.join(dir, 'genealogy.sqlite-wal')) ? fs.readFileSync(path.join(dir, 'genealogy.sqlite-wal')).toString('latin1') : '');
    let browserDone = Promise.resolve();
    try {
        await t('🔒 une GET n’écrit jamais : toutes les lectures sur une base sans table, aucune table gia_ créée ; une écriture par GET refusée', async () => {
            for (const [op, q] of [['items', { kind: 'account' }], ['items', { kind: 'paper' }], ['page', { kind: 'funeral' }], ['page', { kind: 'directives' }], ['page', { kind: 'plan321' }], ['values', {}], ['due', {}], ['fp', {}]]) {
                const r = await getRaw('gia', { op, ...q }); assert.equal(r.status, 200, `${op} : ${JSON.stringify(r.body)}`);
            }
            assert.equal((await get('fp')).total, 5);
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'gia_%'"), []);
            assert.notEqual((await getRaw('gia_write', { op: 'item_save' })).status, 200);
            assert.equal((await getRaw('gia', { op: 'nimporte' })).status, 422);
            assert.deepEqual(sql("SELECT name FROM sqlite_master WHERE name LIKE 'gia_%'"), []);
        });
        await t('🗝️ héritage numérique : un compte enregistré, relu, modifié (↶ remet l’ancien), retiré puis remis ; un mot de passe refusé (422)', async () => {
            const r = await w('item_save', { kind: 'account', data: { service: SECRET_MARK[0], category: 'mail', wish: 'transmit', to: 'Claire VALOMBRE', access: 'enveloppe chez le notaire', notify: 'Paul' } });
            ids.acc = r.id; assert.equal(r.prev, null);
            const bad = await post('gia_write', { op: 'item_save', kind: 'account', data: { service: 'Banque', access: 'mot de passe : Rex2019!' } });
            assert.equal(bad.status, 422); assert.match(bad.body.error, /mot de passe/);
            assert.equal((await post('gia_write', { op: 'item_save', kind: 'account', data: { service: '' } })).status, 422);
            const r2 = await w('item_save', { kind: 'account', id: ids.acc, data: { service: SECRET_MARK[0], category: 'mail', wish: 'close' } }); assert.equal(r2.prev.wish, 'transmit');
            let L = (await get('items', { kind: 'account' })).items; assert.equal(L.length, 1); assert.equal(L[0].data.wish, 'close'); assert.equal(L[0].data.password, undefined);
            await w('item_save', { kind: 'account', id: ids.acc, data: r2.prev });
            await w('item_delete', { id: ids.acc }); assert.equal((await get('items', { kind: 'account' })).items.length, 0);
            await w('item_restore', { id: ids.acc }); L = (await get('items', { kind: 'account' })).items; assert.equal(L[0].data.wish, 'transmit'); assert.equal(L[0].data.to, 'Claire VALOMBRE');
        });
        await t('🕊️ volontés funéraires et 📋 directives anticipées : une page chacune, relue ; ↶ (prev) ; données hors liste ramenées au choix par défaut', async () => {
            const f = await w('page_save', { kind: 'funeral', data: { mode: 'cremation', ashes: SECRET_MARK[1], ceremony: 'civile', music: 'Le temps des cerises', contract: 'yes', contract_who: 'Mutuelle', evil: 'x' } });
            assert.equal(f.prev, null); const F = await get('page', { kind: 'funeral' }); assert.equal(F.data.ashes, SECRET_MARK[1]); assert.equal(F.data.evil, undefined); assert.equal(F.data.mode, 'cremation');
            const d = await w('page_save', { kind: 'directives', data: { situation: 'nope', trusted_name: SECRET_MARK[2], wishes_life: 'Pas d’acharnement', doctor: true } });
            assert.equal(d.data.situation, 'healthy'); const D = await get('page', { kind: 'directives' }); assert.equal(D.data.trusted_name, SECRET_MARK[2]); assert.equal(D.data.doctor, true);
            const d2 = await w('page_save', { kind: 'directives', data: { trusted_name: 'X' } }); assert.equal(d2.prev.trusted_name, SECRET_MARK[2]);
            await w('page_save', { kind: 'directives', data: d2.prev }); assert.equal((await get('page', { kind: 'directives' })).data.trusted_name, SECRET_MARK[2]);
            assert.equal((await post('gia_write', { op: 'page_save', kind: 'secret', data: {} })).status, 422);
        });
        await t('🗂️ papiers : un expiré, un dans 20 jours, un dans 3 ans → le widget (due) montre les deux premiers, l’expiré d’abord', async () => {
            await w('item_save', { kind: 'paper', data: { type: 'passeport', holder: 'Léa DURAND', where: 'tiroir du bureau', expiry: iso(-5) } });
            await w('item_save', { kind: 'paper', data: { type: 'cni', holder: 'Hugo DURAND', expiry: iso(20) } });
            await w('item_save', { kind: 'paper', data: { type: 'permis', holder: SECRET_MARK[3], expiry: iso(1100) } });
            assert.equal((await post('gia_write', { op: 'item_save', kind: 'paper', data: { type: 'cni' } })).status, 422, 'à qui ?');
            const due = await get('due', { warn: 60 }); assert.deepEqual(due.papers.map(p => p.type), ['passeport', 'cni']); assert.equal(due.papers[0].state, 'expired'); assert.equal(due.papers[1].days, 20);
            assert.equal((await get('items', { kind: 'paper' })).items.length, 3);
        });
        await t('💍 objets de valeur : valeur, date, auteur, référence, photo de détail ; une estimation de 2019 « à refaire » ; un objet inconnu refusé', async () => {
            const r = await w('value_save', { object_id: 1, data: { value: '4 200,50', date: '2019-05-02', by: 'M. DURAND', ref: SECRET_MARK[4], detail_media: 2 } });
            assert.equal(r.data.value, 4200.5); assert.equal(r.prev, null);
            const V = await get('values'); assert.equal(V.values['1'].ref, SECRET_MARK[4]); assert.equal(V.values['1'].detail_media, 2);
            assert.deepEqual((await get('due', { years: 5 })).values.map(v => v.object_id), [1]);
            assert.equal((await post('gia_write', { op: 'value_save', object_id: 99, data: { value: 1 } })).status, 422);
            const r2 = await w('value_save', { object_id: 2, data: { value: 300, date: iso(-10) } }); await w('value_save', { object_id: 2, data: r2.prev });
            assert.equal((await get('values')).values['2'], undefined, '↶ : plus d’estimation');
        });
        await t('🔐 chiffré : ni le fichier de la base, ni l’export SQLite, ni l’export JSON, ni le GEDCOM, ni le journal ne contiennent un texte en clair', async () => {
            const raw = dbText(); for (const m of SECRET_MARK) assert.ok(!raw.includes(m), `base : ${m}`);
            const sealed = sql("SELECT sealed FROM gia_items LIMIT 1")[0].sealed; assert.match(sealed, /^[kf]1:/);
            for (const a of ['export_json', 'export_gedcom', 'export_sqlite']) {
                const b = Buffer.from(await (await fetch(`${base}api.php?action=${a}`, { headers: { Cookie: cookie } })).arrayBuffer()).toString('latin1');
                for (const m of SECRET_MARK) assert.ok(!b.includes(m), `${a} : ${m}`);
            }
            assert.ok(!JSON.stringify(sql('SELECT * FROM change_log')).match(/MAZAUD-MESS|VALOMBRE|LACOMBE|DURAND-PRIVE|BAGUE/), 'journal');
            const src = ['lib/colis.php', 'lib/website_php.php', 'lib/backup.php'].filter(f => fs.existsSync(path.join(appRoot, f))).map(f => fs.readFileSync(path.join(appRoot, f), 'utf8')).join('');
            assert.ok(!/gia_(items|pages|values)/.test(src), 'ni les colis, ni le site, ni la sauvegarde ne lisent ces tables en clair');
        });
        await t('💾 empreintes : calcul par paquets de 2 (reprise où il s’était arrêté), puis un fichier modifié, un disparu ; ✓ c’est voulu, ✕ oublier, ↶', async () => {
            let r = await w('fp_run', { max: 2 }); assert.equal(r.finished, false); assert.equal(r.done, 2);
            let s = await get('fp'); assert.equal(s.running, true); assert.equal(s.done, 2);
            for (let i = 0; i < 5 && !r.finished; i++) r = await w('fp_run', { max: 2 });
            assert.equal(r.finished, true); s = await get('fp'); assert.equal(s.ok, 5); assert.ok(s.last); assert.equal(s.running, false);
            fs.writeFileSync(path.join(media, 'photo-3.png'), Buffer.concat([png, Buffer.from([99, 99])])); fs.unlinkSync(path.join(media, 'photo-4.png'));
            r = await w('fp_run', { max: 500 }); assert.equal(r.finished, true);
            s = await get('fp'); assert.deepEqual(s.changed.map(x => x.path), ['photo-3.png']); assert.deepEqual(s.missing.map(x => x.path), ['photo-4.png']); assert.equal(s.changed[0].title, 'Photo 3');
            const a = await w('fp_accept', { paths: ['photo-3.png'] }); assert.equal((await get('fp')).changed.length, 0);
            await w('fp_undo', { prev: a.prev }); assert.equal((await get('fp')).changed.length, 1);
            await w('fp_accept', { paths: ['photo-3.png'] });
            const f = await w('fp_forget', { paths: ['photo-4.png'] }); assert.equal((await get('fp')).missing.length, 0);
            await w('fp_undo', { prev: f.prev }); assert.equal((await get('fp')).missing.length, 1);
            fs.writeFileSync(path.join(media, 'photo-4.png'), Buffer.concat([png, Buffer.from([4])]));
            await w('fp_run', { restart: 1, max: 500 }); s = await get('fp'); assert.equal(s.missing.length, 0); assert.equal(s.changed.length, 0, 'remis à l’identique : intact');
        });
        await t('🔒 mode consultation (et appareil invité, même règle) : tout est « locked », aucun texte ; écriture refusée (423)', async () => {
            const k = await post('kiosk_enter', { password: 'secret1' }); assert.equal(k.status, 200, JSON.stringify(k.body));
            try {
                for (const [op, q] of [['items', { kind: 'account' }], ['items', { kind: 'paper' }], ['page', { kind: 'funeral' }], ['page', { kind: 'directives' }], ['values', {}], ['due', {}], ['fp', {}]]) {
                    const r = await get(op, q); assert.equal(r.locked, true, op); for (const m of SECRET_MARK) assert.ok(!JSON.stringify(r).includes(m), op);
                }
                const r = await post('gia_write', { op: 'item_save', kind: 'account', data: { service: 'x' } }); assert.equal(r.status, 423, JSON.stringify(r.body));
            } finally { const x = await post('kiosk_exit', { password: 'secret1' }); assert.equal(x.status, 200, JSON.stringify(x.body)); }
        });

        /* ═════ 2. le navigateur ═════ */
        let chromium = null;
        if (!process.env.GIA_SKIP_BROWSER) try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) console.log('— Playwright absent : partie navigateur sautée');
        else browserDone = (async () => {
        const browser = await chromium.launch();
        const errors = [];
        const noScroll = async p => { const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth })); assert.ok(o.sw <= o.iw + 1, `défilement de côté : ${o.sw} > ${o.iw}`); };
        const open = async (vp, dark = false) => {
            const ctx = await browser.newContext({ viewport: vp, colorScheme: dark ? 'dark' : 'light' });
            const p = await ctx.newPage();
            p.on('pageerror', e => errors.push('pageerror ' + e.message));
            p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
            await p.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }); });
            await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.gia && window.LCNDA_EXT?.maintenance?.preparer_apres);
            if (dark) { await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: 'dark' })); }); await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.gia); }
            return { ctx, p };
        };
        const goTab = async (p, tab, sub) => { await p.evaluate(([t1, s1]) => window.LCNDA_EXT.gia.goPage(t1, s1), [tab, sub || '']); await p.waitForSelector(tab === 'plan_321' ? '[data-gia-321]' : `[data-gia-body][data-gia-show="${sub}"] .gia-acts, [data-gia-body][data-gia-show="${sub}"] form`, { timeout: 10000 }); await p.waitForTimeout(300); };
        try {
            for (const [name, vp, dark] of [['1440', { width: 1440, height: 950 }, false], ['390', { width: 390, height: 844 }, false], ['sombre', { width: 1440, height: 950 }, true]]) {
                const { ctx, p } = await open(vp, dark);
                await t(`[${name}] 🗝️ un compte ajouté à l’écran : alerte « mot de passe » (rien n’est envoyé), puis enregistré et relu après rechargement`, async () => {
                    await goTab(p, 'preparer_apres', 'digital');
                    assert.match(await p.textContent('[data-gia-list]'), new RegExp(SECRET_MARK[0]));
                    await p.click('[data-gia-add]'); await p.fill('[data-gia-form] [name=service]', `Album ${name}`);
                    let posts = 0; const onReq = r => { if (r.method() === 'POST' && /gia_write/.test(r.url())) posts++; }; p.on('request', onReq);
                    await p.fill('[data-gia-form] [name=access]', 'mot de passe : Chou2024!'); await p.waitForSelector('[data-gia-pw] [role=alert]');
                    await p.click('[data-gia-form] button[type=submit]'); await p.waitForTimeout(400); assert.equal(posts, 0, 'rien n’est envoyé');
                    await p.fill('[data-gia-form] [name=access]', 'le carnet bleu'); await p.check('[data-gia-form] input[name=wish][value=memorial]');
                    assert.equal(await p.isHidden('[data-gia-form] [data-gia-to]'), true, '« à qui » caché hors « transmettre »');
                    await p.click('[data-gia-form] button[type=submit]'); await p.waitForFunction(n => document.querySelector('[data-gia-list]')?.textContent.includes(n), `Album ${name}`);
                    p.off('request', onReq);
                    if (name === '390') await noScroll(p);
                    await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.gia); await goTab(p, 'preparer_apres', 'digital');
                    assert.match(await p.textContent('[data-gia-list]'), new RegExp(`Album ${name}`));
                });
                await t(`[${name}] 🕊️ volontés, 📋 directives (lien ↗ officiel), 🗂️ papiers (badges), 🛡️ arnaques (verdict) ; cases radio empilées avec ✓ et ✗`, async () => {
                    await goTab(p, 'preparer_apres', 'funeral');
                    assert.equal(await p.inputValue('[name=ashes]'), SECRET_MARK[1]); assert.ok((await p.$$('.gia-radio .gia-pc')).length >= 10);
                    await p.fill('[name=music]', `Musique ${name}`); await p.click('[data-gia-form] button[type=submit]'); await p.waitForFunction(() => /✓/.test(document.querySelector('[data-gia-saved]')?.textContent || ''));
                    if (name === '390') await noScroll(p);
                    await goTab(p, 'preparer_apres', 'directives');
                    assert.ok(await p.$('a.gia-out[href="https://www.service-public.fr/"][target="_blank"]')); assert.equal(await p.inputValue('[name=trusted_name]'), SECRET_MARK[2]);
                    await goTab(p, 'preparer_apres', 'papers');
                    const txt = await p.textContent('[data-gia-list]'); assert.match(txt, /Expiré depuis/); assert.match(txt, /Léa DURAND/);
                    if (name === '390') await noScroll(p);
                    await goTab(p, 'preparer_apres', 'scams');
                    await p.check('[name=sign_fees]'); await p.check('[name=sign_urgent]'); assert.match(await p.textContent('[data-gia-verdict]'), /arnaque/);
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 💾 plan 3-2-1 : trois tuiles ; une copie cochée enregistrée ; les empreintes vérifiées à l’écran`, async () => {
                    await goTab(p, 'plan_321');
                    assert.equal((await p.$$('.gia-tile')).length, 3);
                    await p.check('[data-gia-ticks] [name=family]'); await p.waitForTimeout(800);
                    await p.waitForSelector('[data-gia-ticks] [name=family]:checked');
                    await p.click('[data-gia-fp-run]'); await p.waitForFunction(() => /Dernière vérification/.test(document.querySelector('[data-gia-fp]')?.textContent || ''), null, { timeout: 15000 });
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 💍 l’inventaire des objets : la section « Objets de valeur », la bague à 4 200,5 €, « à refaire » ; une estimation ajoutée à l’horloge`, async () => {
                    await p.evaluate(() => window.LCNDA_EXT.tresors.open('objets-famille'));
                    await p.waitForSelector('[data-gia-values] table', { timeout: 15000 });
                    const s = await p.textContent('[data-gia-values]'); assert.match(s, /4\s?200,5\s?€/); assert.match(s, /à refaire/); assert.match(s, new RegExp(SECRET_MARK[4]));
                    if (name === '1440') {
                        await p.click('[data-gia-val="2"]'); await p.fill('[data-gia-valform="2"] [name=value]', '350'); await p.click('[data-gia-valform="2"] button[type=submit]');
                        await p.waitForFunction(() => /350/.test(document.querySelector('[data-gia-obj="2"]')?.textContent || ''));
                    }
                    if (name === '390') await noScroll(p);
                });
                await t(`[${name}] 🗂️ le widget du Tableau de bord : le passeport expiré, la carte dans 20 j, la bague à refaire estimer`, async () => {
                    const h = await p.evaluate(async () => { const e = window.LCNDA_EXT.dashboard.papiers_echeances; return e.render('1', { id: 'x', type: 'papiers_echeances' }, 'span-6', await e.load()); });
                    assert.match(h, /Passeport/); assert.match(h, /dans 20 j/); assert.match(h, /estimer/);
                });
                await t(`[${name}] 🧭 Je veux… et ⌘K trouvent les nouveautés ; aucune erreur JS, aucune violation CSP`, async () => {
                    const r = await p.evaluate(() => (window.LCNDA_EXT.quickSearchProviders || []).flatMap(f => { try { return f('directives anticipées') || []; } catch (_) { return []; } }).map(x => x.label));
                    assert.ok(r.some(l => /Directives anticipées/.test(l)), JSON.stringify(r));
                    const hand = await p.evaluate(() => (window.LCNDA_EXT.intentsHand || []).flatMap(f => { try { return f((id, fam, icon, name) => ({ id, name }), {}); } catch (_) { return []; } }).map(x => x.id));
                    for (const id of ['gia_digital', 'gia_funeral', 'gia_directives', 'gia_papers', 'gia_scams', 'gia_321', 'gia_values']) assert.ok(hand.includes(id), id);
                    assert.deepEqual(await p.evaluate(() => window.__csp || []), []);
                    assert.deepEqual(errors, []);
                });
                await ctx.close();
            }
            await t('🔒 consultation dans le navigateur : les pages ne s’ouvrent pas, la section « Objets de valeur » n’existe pas, aucun POST gia_write', async () => {
                const k = await post('kiosk_enter', { password: 'secret1' }); assert.equal(k.status, 200);
                try {
                    const { ctx, p } = await open({ width: 1280, height: 900 });
                    let posts = 0; p.on('request', r => { if (r.method() === 'POST' && /gia_write/.test(r.url())) posts++; });
                    await p.evaluate(() => window.LCNDA_EXT.gia.goPage('preparer_apres', 'digital')); await p.waitForSelector('.gia-page .ui-notice, .gia-page .gia-msg');
                    const txt = await p.textContent('#workspace'); for (const m of SECRET_MARK) assert.ok(!txt.includes(m), m);
                    await p.evaluate(() => window.LCNDA_EXT.tresors.open('objets-famille')); await p.waitForTimeout(1500);
                    assert.equal(await p.$('[data-gia-values]'), null);
                    const h = await p.evaluate(async () => { const e = window.LCNDA_EXT.dashboard.papiers_echeances; return e.render('1', { id: 'x', type: 'papiers_echeances' }, 'span-6', await e.load()); });
                    assert.ok(!/Passeport|DURAND/.test(h)); assert.equal(posts, 0);
                    await ctx.close();
                } finally { await post('kiosk_exit', { password: 'secret1' }); }
            });
        } finally { await browser.close(); }
        })();
        await browserDone;
    } finally {
        await browserDone; proc.kill(); fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
