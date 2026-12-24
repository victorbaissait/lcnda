#!/usr/bin/env node
/* 📁 Dossiers de personnes, onglet Personnes (lib/dossiers_personnes.php ; assets/js/heritage-dossiers-personnes.js et -page.js).
 *  1. Lire un nom écrit à la main (« Jean MAZAUD 1790-1850, voisin ») : seulement ce qui est écrit, rien de deviné.
 *  2. Serveur : dossiers et sous-dossiers sans limite, jamais dans lui-même ; une personne dans plusieurs dossiers reste dans la liste ;
 *     chaque geste s'annule et se refait ; supprimer un dossier ne supprime personne ; gens cités : fiche créée hors généalogie ;
 *     filtre « Dossier » de la liste ; fusion de deux fiches, fiche supprimée puis remise ; consultation : rien ne s'écrit, un dossier ou
 *     une fiche confidentiels n'existent pas.
 *  3. Navigateur : créer un dossier, un sous-dossier, y mettre des gens (glisser, menu, gens cités vérifiés), la page d'un dossier, la note
 *     « pourquoi », la pastille de la fiche, ← du navigateur, les réglages ; 390 px sombre sans débordement ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-dossiers-personnes.js          SANS_NAVIGATEUR=1 : seulement 1 et 2          PD_SHOTS=<dossier> : garde des images */
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const {parseLine} = require('../assets/js/heritage-dossiers-personnes-page.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

(async () => {
    /* ═════════ 1. un nom écrit à la main ═════════ */
    await t('un nom par ligne : prénom, nom (particules, capitales), années, remarque ; une année seule n’est jamais une naissance', async () => {
        const is = (line, want) => assert.deepStrictEqual(parseLine(line), {first: '', last: '', birth: '', death: '', note: '', ...want}, line);
        is('Jean MAZAUD 1790-1850, voisin', {first: 'Jean', last: 'MAZAUD', birth: '1790', death: '1850', note: 'voisin'});
        is('Marie LACOMBE, marraine en 1822', {first: 'Marie', last: 'LACOMBE', note: 'marraine en 1822'});
        is('DURAND Pierre (1801–)', {first: 'Pierre', last: 'DURAND', birth: '1801'});
        is('Pierre de VALOMBRE né vers 1790, soldat', {first: 'Pierre', last: 'de VALOMBRE', birth: 'vers 1790', note: 'soldat'});
        is('- Louise DE LA ROCHE née le 3 mai 1802, morte en 1880 (nourrice)', {first: 'Louise', last: 'DE LA ROCHE', birth: '3 mai 1802', death: '1880', note: 'nourrice'});
        is('Jean-Baptiste DU PONT d’AUBRAC', {first: 'Jean-Baptiste', last: 'DU PONT d’AUBRAC'});
        is('Paul de la Tour 1822', {first: 'Paul', last: 'de la Tour', note: '1822'});
        is('Antoine Lacombe', {first: 'Antoine', last: 'Lacombe'}); is('MAZAUD', {last: 'MAZAUD'}); assert.strictEqual(parseLine('   '), null);
    });

    /* ═════════ 2. serveur ═════════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pfd-')); fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php'; $p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null; require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,occupation,is_private,outside_genealogy) VALUES(?,?,?,?,?,?,?)'); $id = [];
foreach ([['pierre','Pierre','MAZAUD','male','deceased','meunier',0,0],['marie','Marie','LACOMBE','female','deceased','',0,0],['jean','Jean','DURAND','male','deceased','soldat',0,1],['louise','Louise','VALOMBRE','female','deceased','nourrice',0,1],['secret','Paul','VALOMBRE','male','deceased','',1,0],['jean2','Jean','DURAND','male','deceased','',0,0]] as $p) { $ins->execute([$p[1],$p[2],$p[3],$p[4],$p[5],$p[6],$p[7]]); $id[$p[0]] = (int) $pdo->lastInsertId(); }
$pdo->prepare("INSERT OR REPLACE INTO app_settings(key,value) VALUES('start_person_id',?)")->execute([(string) $id['pierre']]);
echo json_encode($id);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const P = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, 'router.php'], {cwd: root, env, stdio: 'ignore'});
    const stop = () => { try { srv.kill(); } catch (_) {} };
    process.on('exit', stop);
    let cookie = '', csrf = '';
    const call = async (action, q = {}, body = null) => {
        const r = await fetch(`${base}api.php?${new URLSearchParams({action, ...q})}`, {method: body ? 'POST' : 'GET', headers: {...(cookie ? {cookie} : {}), ...(body ? {'content-type': 'application/json', 'x-csrf-token': csrf, 'x-lcnda-csrf': csrf} : {})}, ...(body ? {body: JSON.stringify({csrf, ...body})} : {})});
        const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; const j = await r.json().catch(() => ({})); return {status: r.status, ...j};
    };
    for (let i = 0; i < 60; i++) { try { const b = await call('bootstrap'); if (b.csrf) { csrf = b.csrf; break; } } catch (_) {} await sleep(250); }
    const w = async body => { const r = await call('pfd_write', {}, body); if (r.status !== 200) throw new Error(`${r.status} ${r.error || ''} ${JSON.stringify(body).slice(0, 120)}`); return r; };
    const tree = async () => (await call('pfd_tree', {members: 1})), of = async p => (await call('pfd_of', {person: p})).folders.map(f => f.path.join('/')).sort();
    const F = {};
    /** l'arbre tel qu'on le voit (l'ordre des frères compte, pas leur numéro de place), avec qui est dans chaque dossier et sa note */
    const snap = async () => { const r = await tree(), walk = async id => { const out = []; for (const f of r.folders.filter(x => x.parent === id)) { const g = await call('pfd_page', {id: f.id, deep: 0, sort: 'hand'}); out.push([f.name, f.color, f.note, f.private, f.n, f.total, g.people.map(p => [p.id, p.note, p.origin]), await walk(f.id)]); } return out; }; return JSON.stringify(await walk(0)); };
    /** le geste, puis ↶ remet exactement l'état d'avant, puis ↷ l'état d'après */
    const both = async body => { const a = await snap(), r = await w(body), b = await snap(); const u = await w({op: 'undo', steps: r.undo}); assert.strictEqual(await snap(), a, `↶ ${body.op}`); await w({op: 'undo', steps: u.undo}); assert.strictEqual(await snap(), b, `↷ ${body.op}`); return r; };

    await t('serveur : sans dossier, tout répond et rien n’est écrit', async () => { const r = await tree(); assert.deepStrictEqual([r.folders, r.people], [[], 0]); assert.strictEqual(php("echo db_table_exists($pdo,'person_folders') ? 1 : 0;"), '0', 'une lecture ne crée pas de table'); assert.deepStrictEqual(await of(P.pierre), []); });
    await t('serveur : dossier, sous-dossier, sous-sous-dossier… jusqu’à 30 niveaux ; un nom est demandé', async () => {
        F.enq = (await w({op: 'create', name: '  Mon   enquête ', color: '#0066cc', note: 'Pour retrouver Pierre'})).id; F.sol = (await w({op: 'create', name: 'Soldats', parent: F.enq})).id; F.reg = (await w({op: 'create', name: '2e régiment', parent: F.sol})).id; F.voi = (await w({op: 'create', name: 'Voisins'})).id;
        const r = await tree(), by = Object.fromEntries(r.folders.map(f => [f.id, f])); assert.strictEqual(by[F.enq].name, 'Mon enquête'); assert.strictEqual(by[F.reg].parent, F.sol);
        assert.strictEqual((await call('pfd_write', {}, {op: 'create', name: '   '})).status, 422);
        let p = F.reg; const made = []; for (let i = 0; i < 27; i++) { p = (await w({op: 'create', name: `Niveau ${i + 4}`, parent: p})).id; made.push(p); } assert.strictEqual((await tree()).folders.length, 31);
        await w({op: 'delete', id: made[0], deep: 1}); assert.strictEqual((await tree()).folders.length, 4);
    });
    await t('serveur : ranger (une ou plusieurs personnes, dans plusieurs dossiers) ; les nombres ne comptent personne deux fois ; ↶ et ↷ exacts', async () => {
        let r = await both({op: 'add', id: F.reg, persons: [P.pierre, P.jean], note: 'cités page 12', origin: {kind: 'document', label: 'Livre d’essai, p. 12', ref: '3'}}); assert.strictEqual(r.added.length, 2);
        r = await w({op: 'add', id: F.reg, persons: [P.pierre, 999999]}); assert.deepStrictEqual([r.added, r.already], [[], [P.pierre]], 'déjà là : rien en double ; numéro inconnu : ignoré');
        await both({op: 'add', id: F.sol, persons: [P.pierre, P.louise]}); const by = Object.fromEntries((await tree()).folders.map(f => [f.id, f])); assert.deepStrictEqual([by[F.sol].n, by[F.sol].total, by[F.enq].n, by[F.enq].total], [2, 3, 0, 3]);
        assert.deepStrictEqual(await of(P.pierre), ['Mon enquête/Soldats', 'Mon enquête/Soldats/2e régiment']);
    });
    await t('serveur : la liste des personnes reste entière ; le filtre « Dossier » (avec ou sans les sous-dossiers, « dans aucun ») la limite', async () => {
        const n = async q => (await call('people', {limit: 180, ...q})).people.map(p => Number(p.id)).sort((a, b) => a - b);
        assert.strictEqual((await n({})).length, 6); assert.deepStrictEqual(await n({folder: F.enq}), [P.pierre, P.jean, P.louise].sort((a, b) => a - b)); assert.deepStrictEqual(await n({folder: F.enq, folder_only: 1}), []);
        assert.deepStrictEqual(await n({folder: 'none'}), [P.marie, P.secret, P.jean2].sort((a, b) => a - b)); assert.deepStrictEqual(await n({folder: 99999}), []);
    });
    await t('serveur : la page d’un dossier — gens, sous-dossier, note, d’où ça vient, recherche sans accents, tris', async () => {
        let d = await call('pfd_page', {id: F.enq, sort: 'name'}); assert.deepStrictEqual(d.people.map(p => p.last_name), ['DURAND', 'MAZAUD', 'VALOMBRE']); const j = d.people[0]; assert.deepStrictEqual([j.at, j.note, j.origin.label, j.outside], [[F.reg], 'cités page 12', 'Livre d’essai, p. 12', 1]);
        assert.strictEqual((await call('pfd_page', {id: F.enq, deep: 0})).total, 0); assert.deepStrictEqual((await call('pfd_page', {id: F.enq, q: 'CITÉS dur'})).people.map(p => p.id), [P.jean]); assert.strictEqual((await call('pfd_page', {id: 99999})).status, 422);
        await both({op: 'note', id: F.reg, person: P.jean, note: 'son capitaine\nde 1813'}); assert.strictEqual((await call('pfd_page', {id: F.reg, q: 'capitaine'})).people[0].note, 'son capitaine\nde 1813');
        await both({op: 'order', id: F.reg, persons: [P.jean, P.pierre]}); assert.deepStrictEqual((await call('pfd_page', {id: F.reg, sort: 'hand'})).people.map(p => p.id), [P.jean, P.pierre]);
    });
    await t('serveur : déplacer un dossier (dedans, ordre), jamais dans lui-même ni dans un de ses sous-dossiers ; ↶ et ↷ exacts', async () => {
        await both({op: 'move', id: F.voi, parent: F.enq, before: F.sol}); assert.deepStrictEqual((await tree()).folders.filter(f => f.parent === F.enq).map(f => f.id), [F.voi, F.sol]);
        for (const parent of [F.enq, F.reg]) assert.strictEqual((await call('pfd_write', {}, {op: 'move', id: F.enq, parent})).status, 422); await both({op: 'move', id: F.voi, parent: 0}); await both({op: 'edit', id: F.voi, name: 'Les voisins', color: '#f2c230', note: 'x', private: 0});
    });
    await t('serveur : changer de dossier, sortir, les dossiers d’une personne ; ↶ rend la note et l’origine', async () => {
        await both({op: 'transfer', id: F.reg, persons: [P.jean], to: F.voi}); assert.deepStrictEqual(await of(P.jean), ['Les voisins']); assert.strictEqual((await call('pfd_page', {id: F.voi})).people[0].origin.label, 'Livre d’essai, p. 12', 'la note et l’origine suivent');
        await both({op: 'transfer', moves: [{id: F.voi, persons: [P.jean]}], to: F.reg}); await both({op: 'take', id: F.sol, persons: [P.pierre]}); await both({op: 'set_of', persons: [P.pierre], folders: [F.voi, F.sol]}); assert.deepStrictEqual(await of(P.pierre), ['Les voisins', 'Mon enquête/Soldats']);
        await both({op: 'set_of', persons: [P.pierre, P.marie], folders: [F.voi]}); assert.deepStrictEqual(await of(P.pierre), ['Les voisins', 'Mon enquête/Soldats'], 'plusieurs personnes : on ajoute, on ne retire rien');
    });
    await t('serveur : supprimer un dossier ne supprime personne ; ce qu’il contient remonte d’un niveau, ou part avec lui ; remis tel quel', async () => {
        await both({op: 'delete', id: F.sol}); assert.deepStrictEqual(await of(P.louise), ['Mon enquête']); let r = await call('pfd_trash'); assert.strictEqual(r.items[0].name, 'Soldats'); await w({op: 'restore', log: r.items[0].log}); assert.deepStrictEqual(await of(P.louise), ['Mon enquête/Soldats']); assert.deepStrictEqual((await call('pfd_trash')).items.filter(x => x.name === 'Soldats'), []);
        await both({op: 'delete', id: F.enq, deep: 1}); assert.deepStrictEqual((await tree()).folders.map(f => f.id), [F.voi]); assert.strictEqual((await call('people', {limit: 180})).people.length, 6); r = await call('pfd_trash'); assert.deepStrictEqual([r.items[0].folders, r.items[0].name], [3, 'Mon enquête']); await w({op: 'restore', log: r.items[0].log}); assert.strictEqual((await tree()).folders.length, 4);
    });
    await t('serveur : des gens cités — une fiche qui existe, une fiche créée hors généalogie avec sa note ; ↶ retire la fiche créée', async () => {
        const r = await w({op: 'people', id: F.reg, origin: {kind: 'document', label: 'Lettre d’essai'}, people: [{id: P.marie, note: 'témoin'}, {first_name: 'Anne', last_name: 'DURAND', gender: 'female', birth: '3 mai 1802', death: '1880', outside: 1, note: 'nourrice'}]}); assert.strictEqual(r.made.length, 1);
        const a = (await call('pfd_page', {id: F.reg, q: 'anne'})).people[0]; assert.deepStrictEqual([a.outside, a.note, a.origin.label, String(a.birth_year), String(a.death_year)], [1, 'nourrice', 'Lettre d’essai', '1802', '1880']);
        await w({op: 'undo', steps: r.undo}); assert.strictEqual((await call('people', {limit: 180})).people.length, 6); assert.deepStrictEqual((await call('pfd_page', {id: F.reg, q: 'marie'})).people, []); assert.strictEqual((await call('pfd_write', {}, {op: 'people', id: F.reg, people: [{first_name: ' '}]})).status, 422);
    });
    await t('serveur : deux fiches fusionnées : celle qui reste garde les dossiers des deux ; une fiche supprimée puis remise retrouve les siens', async () => {
        await w({op: 'add', id: F.voi, persons: [P.jean2]}); let r = await call('merge_people', {}, {target_id: P.jean, source_id: P.jean2}); assert.strictEqual(r.status, 200, r.error); assert.deepStrictEqual(await of(P.jean), ['Les voisins', 'Mon enquête/Soldats/2e régiment']);
        r = await call('delete_person', {}, {id: P.louise}); assert.strictEqual(r.status, 200, r.error); assert.deepStrictEqual((await tree()).members[P.louise], undefined); const log = Number(php(`echo $pdo->query("SELECT id FROM change_log WHERE entity_type='person' AND action='delete' AND entity_id=${P.louise} ORDER BY id DESC LIMIT 1")->fetchColumn();`)), back = await call('restore_change', {}, {id: log, change_id: log}); assert.strictEqual(back.status, 200, back.error); assert.deepStrictEqual(await of(P.louise), ['Mon enquête/Soldats']);
    });
    const kioskFile = php('echo kiosk_path();'), kiosk = on => (on ? fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})) : fs.rmSync(kioskFile, {force: true}));
    await t('consultation : on lit, rien ne s’écrit ; un dossier confidentiel, une fiche confidentielle, les notes et les origines n’existent pas', async () => {
        await w({op: 'add', id: F.sol, persons: [P.secret]}); await w({op: 'edit', id: F.voi, private: 1}); await w({op: 'edit', id: F.enq, note: 'Ma note secrète'}); kiosk(true);
        try {
            const r = await tree(); assert.deepStrictEqual(r.folders.map(f => f.name).sort(), ['2e régiment', 'Mon enquête', 'Soldats']); assert.ok(!JSON.stringify(r).includes('secrète') && !(P.secret in r.members)); const d = await call('pfd_page', {id: F.enq}); assert.ok(d.people.length && d.people.every(p => p.note === '' && !p.origin && p.id !== P.secret)); assert.strictEqual((await call('pfd_page', {id: F.voi})).status, 422); assert.deepStrictEqual((await call('pfd_trash')).items, []);
            const x = await call('pfd_write', {}, {op: 'create', name: 'Intrus'}); assert.ok(x.status >= 400, 'refusé'); assert.deepStrictEqual((await call('people', {limit: 180, folder: F.voi})).people, []);
        } finally { kiosk(false); }
        await w({op: 'edit', id: F.voi, private: 0}); await w({op: 'take', id: F.sol, persons: [P.secret]});
    });

    /* 🏷️ des étiquettes (comme des tags) et 🧺 un panier créé avec le dossier */
    const labelIds = () => JSON.parse(php(`$pdo->exec("INSERT OR IGNORE INTO labels(name,color) VALUES('À chercher','#cc0000'),('Marine','#0a7d55'),('Voisinage','#7c3aed')"); echo json_encode($pdo->query("SELECT id FROM labels WHERE name IN ('À chercher','Marine','Voisinage') ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`)).map(Number);
    const tagsOf = async id => ((await tree()).folders.find(f => f.id === id)?.labels || []).map(l => l.id).sort((a, b) => a - b);
    const baskets = () => JSON.parse(php(`echo db_table_exists($pdo,'cx_baskets') ? json_encode($pdo->query("SELECT id, name, icon, color FROM cx_baskets ORDER BY id")->fetchAll(PDO::FETCH_ASSOC)) : '[]';`));
    const inBasket = id => JSON.parse(php(`echo json_encode($pdo->query("SELECT ref_id FROM cx_basket_items WHERE basket_id=${Number(id)} AND kind='person' ORDER BY ref_id")->fetchAll(PDO::FETCH_COLUMN));`)).map(Number);
    const sorted = l => l.map(Number).sort((a, b) => a - b);
    await t('serveur : une ou plusieurs étiquettes sur un dossier ; dans Listes → Étiquettes ; ↶ et ↷ ; elles reviennent avec le dossier supprimé', async () => {
        const L = labelIds(); assert.strictEqual(L.length, 3);
        const a = await w({op: 'create', name: 'Marins', labels: [L[0], L[1], L[1], 999999]}); F.mar = a.id; assert.deepStrictEqual(await tagsOf(F.mar), sorted([L[0], L[1]]), 'deux étiquettes, jamais deux fois la même, jamais une étiquette qui n’existe pas');
        const e = await w({op: 'edit', id: F.mar, labels: [L[2]]}); assert.deepStrictEqual(await tagsOf(F.mar), [L[2]]);
        const u = await w({op: 'undo', steps: e.undo}); assert.deepStrictEqual(await tagsOf(F.mar), sorted([L[0], L[1]]), '↶'); await w({op: 'undo', steps: u.undo}); assert.deepStrictEqual(await tagsOf(F.mar), [L[2]], '↷');
        await w({op: 'edit', id: F.mar, note: 'Une note'}); assert.deepStrictEqual(await tagsOf(F.mar), [L[2]], 'changer la note ne touche pas aux étiquettes');
        const g = await call('etq_get', {type: 'person_folder', id: F.mar}); assert.deepStrictEqual([g.status, (g.labels || []).map(l => Number(l.id)), g.title], [200, [L[2]], 'Marins']);
        const linked = await call('etq_linked', {id: L[2], label_id: L[2]}); if (linked.status === 200) assert.ok(JSON.stringify(linked).includes('Marins'), 'le dossier est dans la liste de son étiquette');
        const d = await w({op: 'delete', id: F.mar, deep: 1}); assert.strictEqual(php(`echo $pdo->query("SELECT COUNT(*) FROM label_links WHERE entity_type='person_folder' AND entity_id=${F.mar}")->fetchColumn();`), '0', 'rien ne traîne');
        await w({op: 'undo', steps: d.undo}); assert.deepStrictEqual(await tagsOf(F.mar), [L[2]], 'le dossier remis retrouve ses étiquettes');
        kiosk(true); try { assert.ok(!JSON.stringify(await tree()).includes('Voisinage'), 'un invité ne voit pas les étiquettes'); } finally { kiosk(false); }
    });
    await t('serveur : un panier créé avec le dossier, avec ses personnes ; il reçoit celles qu’on range plus tard ; ↶ et ↷ ; panier supprimé : on peut en refaire un', async () => {
        const n0 = baskets().length, r = await w({op: 'create', name: 'À retrouver', color: '#cc0000', persons: [P.pierre, P.marie], basket: 1, basket_follow: 1}); F.ret = r.id;
        const b = baskets().find(x => Number(x.id) === Number(r.basket)); assert.ok(b, 'le panier existe'); assert.deepStrictEqual([b.name, b.icon, b.color], ['À retrouver', '📁', '#cc0000']); assert.deepStrictEqual(inBasket(b.id), sorted([P.pierre, P.marie])); assert.ok(baskets().length >= 2, '« Mon panier » est toujours là');
        const f = async () => (await tree()).folders.find(x => x.id === F.ret); assert.deepStrictEqual([(await f()).basket, (await f()).follow], [Number(b.id), 1]);
        const add = await w({op: 'add', id: F.ret, persons: [P.jean, P.marie]}); assert.deepStrictEqual(inBasket(b.id), sorted([P.pierre, P.marie, P.jean]), 'la personne rangée plus tard, une seule fois');
        const u = await w({op: 'undo', steps: add.undo}); assert.deepStrictEqual(inBasket(b.id), sorted([P.pierre, P.marie]), '↶ la ressort du panier'); await w({op: 'undo', steps: u.undo}); assert.deepStrictEqual(inBasket(b.id), sorted([P.pierre, P.marie, P.jean]), '↷ l’y remet');
        const sub = await w({op: 'create', name: 'Dedans', parent: F.ret}); await w({op: 'add', id: sub.id, persons: [P.louise]}); assert.ok(inBasket(b.id).includes(Number(P.louise)), 'rangée dans un sous-dossier : aussi dans le panier du dossier au-dessus');
        await w({op: 'edit', id: F.ret, basket_follow: 0}); await w({op: 'add', id: F.ret, persons: [P.jean2]}); assert.ok(!inBasket(b.id).includes(Number(P.jean2)), 'case décochée : le panier ne bouge plus');
        const undoAll = await w({op: 'create', name: 'Essai', persons: [P.pierre], basket: 1}); const nb = baskets().length; const back = await w({op: 'undo', steps: undoAll.undo}); assert.strictEqual(baskets().length, nb - 1, '↶ : le dossier et son panier s’en vont'); assert.ok(!(await tree()).folders.some(x => x.name === 'Essai'));
        await w({op: 'undo', steps: back.undo}); assert.strictEqual(baskets().length, nb, '↷ : tous les deux reviennent'); const es = (await tree()).folders.find(x => x.name === 'Essai'); assert.ok(es.basket, 'et le dossier retrouve son panier'); assert.deepStrictEqual(inBasket(es.basket), [Number(P.pierre)]);
        php(`$pdo->exec("DELETE FROM cx_basket_items WHERE basket_id=${es.basket}"); $pdo->exec("DELETE FROM cx_baskets WHERE id=${es.basket}");`); assert.strictEqual((await tree()).folders.find(x => x.id === es.id).basket, 0, 'panier supprimé depuis : le dossier n’en a plus');
        const again = await w({op: 'edit', id: es.id, basket: 1, basket_follow: 1}); assert.ok(again.basket && inBasket(again.basket).includes(Number(P.pierre)), 'un nouveau panier'); const u3 = await w({op: 'undo', steps: again.undo}); assert.strictEqual((await tree()).folders.find(x => x.id === es.id).basket, 0); await w({op: 'undo', steps: u3.undo});
        for (const id of [es.id, F.ret, F.mar]) await w({op: 'delete', id, deep: 1}); assert.ok(baskets().length > n0, 'supprimer un dossier ne supprime pas son panier');
        kiosk(true); try { const g = await call('pfd_write', {}, {op: 'create', name: 'Intrus', basket: 1}); assert.ok(g.status >= 400); } finally { kiosk(false); }
    });

    if (process.env.SANS_NAVIGATEUR === '1') { stop(); console.log(fails ? `\n${fails} échec(s)` : '\nTout passe (sans navigateur).'); process.exit(fails ? 1 : 0); }

    /* ═════════ 3. navigateur ═════════ */
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
    const browser = await chromium.launch(), shots = process.env.PD_SHOTS || ''; if (shots) fs.mkdirSync(shots, {recursive: true});
    const openPage = async (w2, h, dark) => {
        const ctx = await browser.newContext({viewport: {width: w2, height: h}, colorScheme: dark ? 'dark' : 'light', locale: 'fr-FR'}), p = await ctx.newPage(); p.setDefaultTimeout(20000); p.errors = [];
        p.on('pageerror', e => p.errors.push(String(e.message).slice(0, 300))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon/.test(m.text())) p.errors.push(m.text().slice(0, 300)); }); p.on('dialog', d => { p.errors.push('dialogue du navigateur : ' + d.message()); d.dismiss(); });
        await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await p.addInitScript(d => { try { localStorage.setItem('genealogie-premier', '{"usage":"genealogie"}'); if (d) localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); } catch (_) {} }, dark);
        await p.goto(base + '#personnes/' + P.marie); await p.waitForSelector('#workspace > .person-page'); await p.waitForSelector('[data-pfd-box] .pfd-h'); if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); return p;
    };
    const shot = async (p, n) => { if (shots) await p.screenshot({path: path.join(shots, n + '.png')}); };
    const fits = async (p, what) => { let r; for (let k = 0; k < 8; k++) { if (k) await p.waitForTimeout(200); r = await p.evaluate(() => { const W = innerWidth, bad = [...document.querySelectorAll('.pfd-box *, .pfd-page *, dialog[open] .pfd-choose *, dialog[open] .pfd-fs *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && getComputedStyle(e).visibility !== 'hidden' && b.right > W + 1 && !e.closest('.ui-page-more'); }).slice(0, 4).map(e => e.className || e.tagName); return {over: document.documentElement.scrollWidth - W, bad}; }); if (r.over <= 1 && !r.bad.length) break; } /* l’en-tête se range juste après l’ouverture : on lui laisse 1,5 s */ assert.ok(r.over <= 1 && !r.bad.length, `${what} déborde : ${JSON.stringify(r)}`); };
    const row = (p, name) => p.locator('[data-pfd-box] .pfd-row', {has: p.locator('.pfd-t', {hasText: new RegExp(`^${name}$`)})});
    const calm = async p => { for (let i = 0; i < 12 && await p.locator('.ui-toast [data-toast-x]').count(); i++) await p.evaluate(() => document.querySelector('.ui-toast [data-toast-x]')?.click()).then(() => p.waitForTimeout(120)); }; // les messages couvrent le bas de la colonne
    const menu = async (p, label) => { await p.locator('.ui-actmenu [role^=menuitem], .ui-actmenu button').filter({hasText: label}).first().click(); };

    const p = await openPage(1440, 900, false);
    await t('écran : le bloc 📁 au-dessus de la liste entière ; un dossier créé puis un sous-dossier ; ↶ Annuler', async () => {
        assert.ok(await p.evaluate(() => { const b = document.querySelector('[data-pfd-box]'), l = document.getElementById('person-list'); return b.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING; }), 'au-dessus de la liste'); const people = await p.locator('#person-list .person-list-item').count(); assert.strictEqual(people, 5);
        await p.click('[data-pfd-box] [data-pfd-new]'); await p.fill('dialog[open] [name=name]', 'Gens cités'); await p.click('dialog[open] [type=submit]'); await row(p, 'Gens cités').waitFor(); await row(p, 'Gens cités').locator('[data-pfd-more]').click(); await menu(p, 'Nouveau sous-dossier'); await p.fill('dialog[open] [name=name]', 'Livre du village'); await p.click('dialog[open] [type=submit]'); await row(p, 'Livre du village').waitFor();
        await p.locator('.ui-toast .ui-toast-btn', {hasText: 'Annuler'}).last().click(); await row(p, 'Livre du village').waitFor({state: 'detached'}); assert.strictEqual(await p.locator('#person-list .person-list-item').count(), people, 'personne ne quitte la liste');
    });
    await t('écran : une personne glissée de la liste sur un dossier ; elle reste dans la liste ; sa fiche porte le dossier', async () => {
        await calm(p); await p.locator(`#person-list [data-person-id="${P.marie}"]`).dragTo(row(p, 'Gens cités')); await p.waitForFunction(() => /2 dossiers/.test(document.querySelector('.pfd-badge')?.textContent || '')); assert.match(await p.getAttribute('.pfd-badge', 'title'), /Gens cités/); assert.deepStrictEqual(await of(P.marie), ['Gens cités', 'Les voisins']); assert.strictEqual(await p.locator(`#person-list [data-person-id="${P.marie}"]`).count(), 1); await shot(p, 'colonne-et-fiche');
    });
    await t('écran : la page d’un dossier (adresse à elle) : sous-dossiers, gens, note « pourquoi », ← du navigateur revient à la fiche', async () => {
        await row(p, 'Mon enquête').locator('[data-pfd-open]').click(); await p.waitForSelector('.pfd-page .pfd-person'); assert.match(await p.evaluate(() => location.hash), /^#personnes\/dossier-\d+$/); assert.ok(await p.locator('.pfd-page .pfd-tile').count()); await fits(p, 'la page');
        const c = p.locator('.pfd-person').first(); if (await c.locator('[data-pfd-why]').count()) await c.locator('[data-pfd-why]').first().click(); await p.fill('[data-pfd-whyf] textarea', 'cité comme témoin'); await p.click('[data-pfd-whyf] [type=submit]'); await p.waitForFunction(() => /cité comme témoin/.test(document.querySelector('.pfd-page')?.textContent || '') && !document.querySelector('[data-pfd-whyf]')); await shot(p, 'page-dossier');
        await p.goBack(); await p.waitForSelector('#workspace > .person-page'); await p.goForward(); await p.waitForSelector('.pfd-page .pfd-person'); await p.reload(); await p.waitForSelector('.pfd-page .pfd-person'); await p.locator('.pfd-person [data-pfd-sheet]').first().click(); await p.waitForSelector('#workspace > .person-page'); assert.match(await p.evaluate(() => location.hash), /^#personnes\/\d+/);
    });
    await t('écran : des gens cités : les fiches préparées, « déjà dans ta base ? » demandé, puis créées hors généalogie', async () => {
        await row(p, 'Gens cités').locator('[data-pfd-open]').click(); await p.waitForSelector('.pfd-page [data-pfd-act=people]'); await p.click('[data-pfd-act=people]'); await p.fill('dialog[open] [data-pfd-lines]', 'Pierre MAZAUD, meunier\nColas LACOMBE 1788-1840, voisin'); await p.click('dialog[open] [data-pfd-prep]'); await p.waitForFunction(() => document.querySelectorAll('dialog[open] [data-pfd-r]').length === 2 && document.querySelector('dialog[open] [data-f=is]')); await shot(p, 'gens-cites');
        const s = p.locator('dialog[open] [data-f=is]').first(); await s.selectOption({index: 1}); await p.click('dialog[open] [type=submit]'); await p.waitForFunction(() => /Colas LACOMBE/.test(document.querySelector('.pfd-page')?.textContent || '')); assert.deepStrictEqual((await of(P.pierre)).includes('Gens cités'), true); const c = (await call('people', {limit: 180, q: 'colas'})).people[0]; assert.deepStrictEqual([Number(c.outside_genealogy), String(c.birth_year)], [1, '1788']); await p.locator('#person-list .person-list-item', {hasText: 'Colas'}).waitFor();
    });
    await t('écran : plusieurs personnes cochées, « Mettre aussi dans… » avec un dossier créé dans la fenêtre ; ⌘K trouve un dossier', async () => {
        for (const i of [0, 1]) await p.locator('.pfd-page [data-pfd-ck]').nth(i).check(); await p.click('[data-pfd-s=also]'); await p.click('dialog[open] [data-pfd-cn="0"]'); await p.fill('dialog[open] [data-pfd-cname]', 'À relire'); await p.keyboard.press('Enter'); await p.waitForFunction(() => /À relire/.test(document.querySelector('dialog[open] [data-pfd-clist]')?.textContent || '')); await shot(p, 'choisir'); await p.click('dialog[open] [type=submit]'); await row(p, 'À relire').waitFor(); await p.waitForFunction(() => { const r = [...document.querySelectorAll('[data-pfd-box] .pfd-row')].find(x => /À relire/.test(x.textContent)); return r && /2/.test(r.querySelector('.pfd-c')?.textContent || ''); });
        assert.ok(await p.evaluate(() => window.LCNDA_EXT.quickSearchProviders.some(f => { try { const r = f('relire'); return Array.isArray(r) && r.some(x => /À relire/.test(x.label)); } catch (_) { return false; } })));
    });
    await t('écran : le filtre « Dossier » limite la liste, puis « Montrer tout le monde » ; les réglages (sous la liste, marques, remis au départ)', async () => {
        await row(p, 'À relire').locator('[data-pfd-more]').click(); await menu(p, 'Montrer seulement ces personnes'); await p.waitForFunction(() => document.querySelectorAll('#person-list .person-list-item').length === 2); await p.click('[data-pfd-box] [data-pfd-menu]'); await menu(p, 'Montrer tout le monde'); await p.waitForFunction(() => document.querySelectorAll('#person-list .person-list-item').length === 6);
        await p.click('[data-pfd-box] [data-pfd-menu]'); await menu(p, 'Réglages des dossiers'); await p.check('dialog[open] [name=where][value=bottom]'); await p.check('dialog[open] [name=marks]'); await p.click('dialog[open] [type=submit]'); await p.waitForFunction(() => document.querySelector('#person-list + [data-pfd-box]') && document.querySelector('.pfd-mark')); await p.click('[data-pfd-box] [data-pfd-menu]'); await menu(p, 'Réglages des dossiers'); await p.click('dialog[open] [data-pfd-reset]'); await p.waitForFunction(() => document.querySelector('[data-pfd-box] + #person-list') && !document.querySelector('.pfd-mark'));
    });
    await t('écran : un dossier glissé dans un autre ; Alt + ↓ ; supprimé : ses gens restent dans la liste ; ↶ le remet', async () => {
        await calm(p); await row(p, 'À relire').dragTo(row(p, 'Gens cités')); await p.waitForFunction(() => { const r = [...document.querySelectorAll('[data-pfd-box] .pfd-row')].find(x => /À relire/.test(x.textContent)); return r && r.style.getPropertyValue('--d') === '1'; });
        const order = () => p.evaluate(() => [...document.querySelectorAll('[data-pfd-box] .pfd-row')].filter(r => r.style.getPropertyValue('--d') === '0').map(r => r.querySelector('.pfd-t').textContent)); const o1 = await order(); await row(p, o1[0]).locator('[data-pfd-open]').focus(); await p.keyboard.press('Alt+ArrowDown'); await p.waitForFunction(n => [...document.querySelectorAll('[data-pfd-box] .pfd-row')].filter(r => r.style.getPropertyValue('--d') === '0')[1]?.querySelector('.pfd-t').textContent === n, o1[0]);
        const n = await p.locator('#person-list .person-list-item').count(); await calm(p); await row(p, 'Gens cités').locator('[data-pfd-more]').click(); await menu(p, 'Supprimer aussi ses sous-dossiers'); await row(p, 'Gens cités').waitFor({state: 'detached'}); assert.strictEqual(await p.locator('#person-list .person-list-item').count(), n); await p.locator('.ui-toast .ui-toast-btn', {hasText: 'Annuler'}).last().click(); await row(p, 'À relire').waitFor(); assert.deepStrictEqual(p.errors, []);
    });
    await t('écran : « Nouveau dossier » : rien de collé ; deux étiquettes, un panier créé avec, les dossiers sous la liste ; puis le ⋯ les remet au-dessus', async () => {
        await calm(p); await p.locator('[data-pfd-box] [data-pfd-new]').first().click(); await p.waitForSelector('dialog[open] .pfd-edit'); await p.waitForTimeout(300);
        const gaps = await p.evaluate(() => { const d = document.querySelector('dialog[open]'), b = d.querySelector('.h-dialog-body').getBoundingClientRect(), k = [...d.querySelectorAll('.pfd-edit > *')].filter(e => e.getBoundingClientRect().height).map(e => e.getBoundingClientRect()); return {top: k[0].top - b.top, left: k[0].left - b.left, between: k.slice(1).map((r, i) => r.top - k[i].bottom)}; });
        assert.ok(gaps.top >= 12 && gaps.left >= 12 && gaps.between.every(g => g >= 12), 'de l’air partout : ' + JSON.stringify(gaps)); await shot(p, 'nouveau-dossier');
        await p.fill('dialog[open] [name=name]', 'Marins de Montval');
        for (const name of ['Marine', 'À chercher']) { if (!(await p.locator('dialog[open] .h-lp-box:not([hidden])').count())) await p.click('dialog[open] [data-lp-add]'); await p.click('dialog[open] .h-lp-box .pk-input'); await p.locator('.pk-item:visible', {hasText: name}).first().click(); await p.waitForTimeout(250); }
        await p.click('dialog[open] [name=name]'); assert.strictEqual(await p.locator('dialog[open] [data-pfd-bkf]').isVisible(), false); await p.check('dialog[open] [name=basket]'); assert.ok(await p.locator('dialog[open] [name=basket_follow]').isChecked(), 'proposé avec la case'); await p.check('dialog[open] [name=where][value=bottom]'); await p.click('dialog[open] [type=submit]');
        await row(p, 'Marins de Montval').waitFor(); const below = () => p.evaluate(() => !!(document.querySelector('#person-list').compareDocumentPosition(document.querySelector('[data-pfd-box]')) & Node.DOCUMENT_POSITION_FOLLOWING)); await p.waitForFunction(() => document.querySelector('#person-list').compareDocumentPosition(document.querySelector('[data-pfd-box]')) & Node.DOCUMENT_POSITION_FOLLOWING); assert.ok(await below(), 'sous la liste');
        assert.strictEqual(await row(p, 'Marins de Montval').locator('.pfd-dots i').count(), 2, 'deux carrés de couleur'); const f = (await tree()).folders.find(x => x.name === 'Marins de Montval'); assert.deepStrictEqual([f.labels.map(l => l.name).sort(), f.follow, f.basket > 0], [['Marine', 'À chercher'], 1, true]);
        await calm(p); await p.locator('[data-pfd-box] [data-pfd-menu]').click(); await menu(p, 'Mettre les dossiers au-dessus de la liste'); await p.waitForFunction(() => document.querySelector('#person-list').compareDocumentPosition(document.querySelector('[data-pfd-box]')) & Node.DOCUMENT_POSITION_PRECEDING);
        await w({op: 'add', id: f.id, persons: [P.pierre, P.louise]}); await p.evaluate(() => window.LCNDA_EXT.dossiersPersonnes.open(0)); await p.waitForSelector('.pfd-page [data-pfd-tag]'); await p.locator('.pfd-page [data-pfd-tag]', {hasText: 'Marine'}).click(); await p.waitForFunction(() => document.querySelectorAll('.pfd-page .pfd-tn').length === 1); await shot(p, 'dossiers-par-etiquette');
        await p.evaluate(id => window.LCNDA_EXT.dossiersPersonnes.open(id), f.id); await p.waitForSelector('.pfd-page .pfd-line'); assert.strictEqual(await p.locator('.pfd-page .pfd-line .label-chip').count(), 2); await shot(p, 'dossier-etiquettes-panier');
        await calm(p); await p.locator('.pfd-page .pfd-line [data-pfd-act=ownbasket]').click(); await p.waitForFunction(() => /Marins de Montval/.test((document.querySelector('dialog.cx-bview') || document.querySelector('#workspace')).textContent) && /MAZAUD/.test((document.querySelector('dialog.cx-bview') || document.querySelector('#workspace')).textContent), null, {timeout: 15000}); await shot(p, 'panier-du-dossier');
        await p.evaluate(() => { document.querySelector('dialog.cx-bview')?.close(); location.hash = '#personnes'; }); await p.waitForSelector('[data-pfd-box] .pfd-h'); assert.deepStrictEqual(p.errors, []);
    });
    await p.context().close();
    const m = await openPage(390, 844, true);
    await t('390 px, sombre : la colonne, la page d’un dossier, « Ranger dans un dossier… » sans débordement ; aucune erreur', async () => {
        await fits(m, 'la colonne'); await shot(m, '390-colonne'); await m.evaluate(id => window.LCNDA_EXT.dossiersPersonnes.open(id), F.enq); await m.waitForSelector('.pfd-page .pfd-person'); await fits(m, 'la page'); await shot(m, '390-page'); m.evaluate(id => { window.LCNDA_EXT.dossiersPersonnes.file([id], 'Marie LACOMBE'); }, P.marie); await m.waitForSelector('dialog[open] .pfd-choose'); await fits(m, 'la fenêtre'); await shot(m, '390-choisir'); assert.deepStrictEqual(m.errors, []);
    });
    kiosk(true);
    const k = await openPage(1440, 900, false);
    await t('consultation : on parcourt les dossiers, aucun bouton pour modifier', async () => {
        await row(k, 'Mon enquête').locator('[data-pfd-open]').click(); await k.waitForSelector('.pfd-page .pfd-person'); assert.strictEqual(await k.locator('[data-pfd-new], .pfd-page [data-pfd-act=people], .pfd-page [data-pfd-ck], .pfd-page [data-pfd-why], .pfd-page [data-pfd-sub]').count(), 0); assert.deepStrictEqual(k.errors, []);
    });
    kiosk(false); await browser.close(); stop();
    console.log(fails ? `\n${fails} échec(s)` : '\nTout passe.'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
