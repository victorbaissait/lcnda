#!/usr/bin/env node
/* 📑 Répartir en pages et 👥 les noms de l'acte (Atelier de transcription) : node tests/test-atelier-pages-noms.js   (SHOTS=dossier : captures)
 *  1. Sans navigateur : heritage-atelier-pages-noms-data.js — le texte remis dans l'ordre des pages (la cause du « page 2 suivie de
 *     la page 1 »), « C'est la page X », glisser, ↕ Inverser, les places des zones et des personnes qui suivent ; les décisions sur les
 *     personnes (renommer, fusionner, séparer, ignorer, rôle) retrouvées quand le texte change ; un nom gardé qui suit sa correction ;
 *     côté serveur : data.noms nettoyé (borné, rien d'autre ne passe).
 *  2. Navigateur (Playwright, sinon sauté) :
 *     📑 un acte commencé sur la page 2 d'un document de 2 pages : le texte s'ouvre dans l'ordre des pages (page 1, puis page 2),
 *        l'ancien texte dans 🕘 Versions, ↶ Annuler ; un acte où la page 2 contient la page 2 puis la page 1 : « 📑 Répartir en pages »,
 *        un passage choisi → « C'est la page 1 », ↕ Inverser, ↶ dans la fenêtre, Appliquer, ↶ Annuler, la zone suit son texte ;
 *     👥 « Catherine LAERAP » corrigé en « Catherine LACROIX » dans le texte : « Ce que l'app a trouvé » suit (sans clic), la personne
 *        gardée aussi (fiche reliée gardée), ce qui était écarté reste écarté ; ✎ Renommer (partout, ↶ Annuler ; sans toucher au texte),
 *        ⤵ Fusionner, ✂ Séparer, 🗑 Ignorer (« C'est une personne »), 🎭 Rôle ; gardé avec l'acte et retrouvé à la réouverture ;
 *        le tableau 👥 Personnes et liens : ⋯ (et rien en consultation) ; 390 px, sombre ; aucune erreur JS.
 * Personnes et lieux fictifs (LAERAP, LACROIX, VIDAL, FAURE, ROUX).
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
let chromium = null;
try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const SHOTS = process.env.SHOTS || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, count = 0;
const t = async (name, fn) => { count++; try { await fn(); console.log('  ✓ ' + name); } catch (e) { fails++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 14).join('\n    ')); } };

const X = require('../assets/js/heritage-atelier-pages-noms-data.js');
const MK = n => `— page ${n} —`;
const P1 = 'L’an mil huit cent douze, le trois mai,\npar-devant nous, maire de la commune,';
const P2 = 'a comparu Louis VIDAL, laboureur,\nlequel a déclaré la naissance.';

(async () => {
    console.log('1. Sans navigateur');
    await t('📑 la cause : un texte « page 2 puis page 1 » (acte commencé sur la page 2) est remis dans l’ordre des pages, zones et personnes comprises', () => {
        const old = P2 + '\n' + MK(1) + '\n' + P1; // ce que faisait l'Atelier : la page de l'acte d'abord, les autres pages à la suite
        const r = X.sortToOrder(old, [2, 1], [1, 2], MK);
        assert.equal(r.body, P1 + '\n' + MK(2) + '\n' + P2); assert.deepEqual(r.pages, [1, 2]);
        const at = old.indexOf('Louis VIDAL'), z = r.remap({s: at, e: at + 11, id: 'z1'});
        assert.equal(r.body.slice(z.s, z.e), 'Louis VIDAL'); assert.equal(z.id, 'z1', 'le reste de la zone est gardé');
        const a2 = old.indexOf('par-devant'), y = r.remap({s: a2, e: a2 + 10}); assert.equal(r.body.slice(y.s, y.e), 'par-devant');
        assert.equal(X.sortToOrder(r.body, [1, 2], [1, 2], MK), null, 'déjà dans l’ordre : rien');
        // une page qui n'est plus dans le document : son texte reste, à la fin
        const r3 = X.sortToOrder('c\n' + MK(2) + '\na\n' + MK(3) + '\nb', [3, 1, 2], [1, 2], MK);
        assert.equal(r3.body, 'a\n' + MK(2) + '\nb\n' + MK(3) + '\nc'); assert.deepEqual(r3.pages, [1, 2, 3]);
    });
    await t('📑 « C’est la page 1 » : la page 2 contenait la page 2 puis la page 1 → chaque texte dans sa page ; la suite depuis le curseur aussi', () => {
        const body = '\n' + MK(2) + '\n' + P2 + '\n' + P1, m = X.model(body, 2), t2 = X.pageText(m, 1);
        assert.equal(X.pageText(m, 0), ''); assert.equal(t2, P2 + '\n' + P1);
        assert.equal(X.moveText(m, 1, t2.indexOf(P1), t2.length, 0), true);
        const b = X.build(m, MK); assert.equal(b.body, P1 + '\n' + MK(2) + '\n' + P2);
        const at = body.indexOf('maire'), z = b.remap({s: at, e: at + 5}); assert.equal(b.body.slice(z.s, z.e), 'maire', 'une place du passage déplacé le suit');
        const at2 = body.indexOf('Louis'), z2 = b.remap({s: at2, e: at2 + 5}); assert.equal(b.body.slice(z2.s, z2.e), 'Louis');
        // vers une page d'après : au début de la page, une ligne au-dessus du texte qui y était
        const m2 = X.model('A1\nB2\n' + MK(2) + '\nC2', 2); X.moveText(m2, 0, 3, 5, 1); assert.equal(X.build(m2, MK).body, 'A1\n' + MK(2) + '\nB2\nC2');
        assert.equal(X.moveText(X.model('A\n' + MK(2) + '\nB', 2), 0, 0, 0, 1), false, 'rien de choisi, rien à déplacer');
    });
    await t('📑 glisser le texte d’une page, ↕ Inverser les pages : les images ne bougent pas, les repères restent dans l’ordre', () => {
        const m = X.model('un\n' + MK(2) + '\ndeux\n' + MK(3) + '\ntrois', 3);
        X.movePage(m, 2, 0); assert.equal(X.build(m, MK).body, 'trois\n' + MK(2) + '\nun\n' + MK(3) + '\ndeux');
        X.reverse(m); assert.equal(X.build(m, MK).body, 'deux\n' + MK(2) + '\nun\n' + MK(3) + '\ntrois');
        assert.deepEqual(X.emptyPages('\n' + MK(2) + '\nx'), [0]);
    });
    await t('📑 ✂ les titres de page écrits (« Page 2 », « --- page 2 --- », « [p. 3] », « Folio 1 ») : le texte va dans sa page, le titre s’en va ; une phrase qui parle d’une page n’est pas un titre', () => {
        const typed = 'Page 1\nAAA\n--- page 2 ---\nBBB\n\n[p. 3]\nCCC', m = X.model(typed + '\n' + MK(2) + '\n\n' + MK(3) + '\n', 3);
        assert.deepEqual(X.headings(typed).map(h => h.n), [1, 2, 3]);
        assert.equal(X.splitAtHeadings(m), 3); assert.equal(X.build(m, MK).body, 'AAA\n' + MK(2) + '\nBBB\n' + MK(3) + '\nCCC');
        const m2 = X.model('Folio 2 :\nDeux\nFolio 1\nUn\n' + MK(2) + '\n', 2); X.splitAtHeadings(m2); assert.equal(X.build(m2, MK).body, 'Un\n' + MK(2) + '\nDeux', 'une lecture qui a rendu la page 2 avant la page 1');
        assert.deepEqual(X.headings('Il a payé page 2 de son livre\nla page 3 est blanche'), []);
    });
    const RF = () => ({people: [
        {key: 'r1', name: 'Catherine LAERAP', given: 'Catherine', surname: 'LAERAP', mentions: [[30, 46]], s: 30, e: 46, variants: [], fields: {age: {value: 20}}},
        {key: 'r2', name: 'Jacques LAERAP', given: 'Jacques', surname: 'LAERAP', mentions: [[60, 74]], s: 60, e: 74, variants: [], fields: {role: {value: 'pere'}}},
        {key: 'r3', name: 'Antoine VIDAL', given: 'Antoine', surname: 'VIDAL', mentions: [[100, 113]], s: 100, e: 113, variants: [], fields: {}},
        {key: 'r4', name: 'Ant. VIDAL', given: 'Ant.', surname: 'VIDAL', mentions: [[200, 210]], s: 200, e: 210, variants: [], fields: {job: {value: 'tisserand'}}},
        {key: 'r5', name: 'Saint MARTIN', given: 'Saint', surname: 'MARTIN', mentions: [[150, 162]], s: 150, e: 162, variants: [], fields: {}}], rejected: [], ages: [{owner: 'r4'}]});
    await t('👥 les décisions : renommer, fusionner (champs et âges regroupés), ignorer (dans Écartés), rôle, séparer — retrouvées par la place ou le nom', () => {
        const rules = X.cleanRules([{op: 'rename', at: [{n: X.norm('Jacques LAERAP'), s: 60, e: 74}], to: 'Jacques LACROIX'},
            {op: 'merge', at: [{n: X.norm('Antoine VIDAL'), s: 100, e: 113}, {n: X.norm('Ant. VIDAL'), s: 200, e: 210}], to: 'Antoine VIDAL'},
            {op: 'ignore', at: [{n: X.norm('Saint MARTIN'), s: 150, e: 162}]}, {op: 'role', at: [{n: X.norm('Catherine LAERAP'), s: 30, e: 46}], role: 'sujet'},
            {op: 'bad'}, {op: 'merge', at: [{n: 'x'}]}, {op: 'role', at: [{n: 'x'}], role: 'roi'}]);
        assert.equal(rules.length, 4, 'les règles mal faites partent');
        const rf = X.applyRich(RF(), rules);
        assert.deepEqual(rf.people.map(p => p.name), ['Catherine LAERAP', 'Jacques LACROIX', 'Antoine VIDAL']);
        const v = rf.people[2]; assert.deepEqual(v.mentions, [[100, 113], [200, 210]]); assert.equal(v.fields.job.value, 'tisserand'); assert.ok(v.variants.includes('Ant. VIDAL'));
        assert.equal(rf.ages[0].owner, 'r3', 'l’âge de la personne fusionnée va à celle qui reste');
        assert.equal(rf.rejected[0].label, 'Saint MARTIN'); assert.equal(rf.rejected[0].why, 'user');
        assert.equal(rf.people[0].fields.role.value, 'sujet'); assert.equal(rf.people[0].fields.age.value, 20);
        assert.ok(rf.people[1].variants.includes('Jacques LAERAP') && rf.people[1].byHand);
        // le texte a changé : les places ont bougé de +5, « LAERAP » est devenu « LACROIX » → la décision retrouve sa personne par sa place
        const moved = RF(); moved.people.forEach(p => { p.s += 5; p.e += 5; p.mentions = p.mentions.map(([a, b]) => [a + 5, b + 5]); }); moved.people[0].name = 'Catherine LACROIX';
        const sh = X.cleanRules(rules); X.shiftRules(sh, r => { r.s += 5; r.e += 5; });
        assert.equal(X.applyRich(moved, sh).people[0].fields.role.value, 'sujet', 'par sa place');
        // sans place (décalée ailleurs), par un nom proche
        const far = X.cleanRules([{op: 'role', at: [{n: X.norm('Catherine LAERAP'), s: 900, e: 910}], role: 'temoin'}]);
        assert.equal(X.applyRich(moved, far).people.find(p => p.name === 'Catherine LACROIX').fields.role.value, 'temoin', 'par un nom proche');
        // ✂ séparer : une personne qui en cachait deux
        const sp = X.applyRich({people: [{key: 'r1', name: 'Jean et Marie ROUX', mentions: [[0, 18]], s: 0, e: 18, fields: {role: {value: 'parent'}}, variants: []}], rejected: []},
            [{op: 'split', at: [{n: X.norm('Jean et Marie ROUX'), s: 0, e: 18}], to: X.splitGuess({name: 'Jean et Marie ROUX'})}]);
        assert.deepEqual(sp.people.map(p => p.name), ['Jean ROUX', 'Marie ROUX']); assert.equal(sp.people[0].fields.role.value, 'parent'); assert.deepEqual(sp.people[1].fields, {});
    });
    await t('👥 extractAct (tableau, « Ajouter à la généalogie ») : fusion = les liens vont à la personne gardée ; ignorée = ses liens partent', () => {
        const ex = {people: [{key: 'p1', name: 'Catherine LAERAP', role: 'sujet', s: 30, e: 46, relations: []}, {key: 'p2', name: 'Jacques LAERAP', role: 'parent', s: 60, e: 74, relations: [{type: 'parent_of', of: 'p1'}]},
            {key: 'p3', name: 'Jacq. LAERAP', role: 'autre', s: 300, e: 312, relations: [], job: 'meunier'}, {key: 'p4', name: 'Saint MARTIN', role: 'autre', s: 150, e: 162, relations: [{type: 'witness_of', of: 'p1'}]}],
            relations: [{type: 'parent', child: 'p1', father: 'p3'}, {type: 'spouse', a: 'p4', b: 'p1'}]};
        X.applyEx(ex, [{op: 'merge', at: [{n: X.norm('Jacques LAERAP'), s: 60, e: 74}, {n: X.norm('Jacq. LAERAP'), s: 300, e: 312}], to: 'Jacques LAERAP'}, {op: 'ignore', at: [{n: X.norm('Saint MARTIN'), s: 150, e: 162}]}]);
        assert.deepEqual(ex.people.map(p => p.key), ['p1', 'p2']); assert.equal(ex.people[1].job, 'meunier');
        assert.deepEqual(ex.relations, [{type: 'parent', child: 'p1', father: 'p2'}]);
    });
    await t('👥 mapPeople : la personne d’avant → celle d’après (place et rôle, puis nom, puis nom proche) ; un nom gardé suit sa correction', () => {
        const a = RF().people, b = RF().people.map(p => ({...p})); b[0] = {...b[0], key: 'r9', name: 'Catherine LACROIX'}; b.reverse();
        const m = X.mapPeople(a, b); assert.equal(m.r1, 'r9'); assert.equal(m.r3, 'r3');
        const text = 'Baptême de Catherine LACROIX, fille de Jacques.', kept = [{name: 'Catherine LAERAP', role: 'sujet', person_id: 7, s: 11, e: 28}];
        assert.equal(X.syncKept(kept, text, [21, 28]), 1); assert.deepEqual(kept[0], {name: 'Catherine LACROIX', role: 'sujet', person_id: 7, s: 11, e: 28});
        const k2 = [{name: 'Jacques', s: 39, e: 47}]; X.syncKept(k2, text, [0, 5]); assert.equal(k2[0].name, 'Jacques', 'une correction ailleurs ne touche pas au nom');
        assert.deepEqual(X.occurrences('Jean VIDAL et Jean VIDALE, Jean VIDAL.', 'Jean VIDAL'), [[0, 10], [27, 37]]);
        assert.ok(X.nameSim('Catherine LAERAP', 'Catherine LACROIX') > X.nameSim('Catherine LAERAP', 'Antoine VIDAL'));
    });

    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pages-noms-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = (code, extra = {}) => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env: {...env, ...extra}});
    const BAPT = 'L’an mil sept cent quatre-vingt, le douze mars, a été baptisée Catherine LAERAP, née d’hier, fille de Jacques LAERAP, laboureur, et de Marie FAURE.\nLe parrain a été Antoine VIDAL, tisserand, et la marraine Jeanne CHAMBON,\nen présence de Martin ROUX, meunier.';
    const seed = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Catherine','LACROIX','female','deceased',1)");
$cols = [[230,215,180],[214,214,232],[236,206,206],[210,230,230],[226,226,226]];
foreach ([1,2,3,4,5] as $i) { $im = imagecreatetruecolor(500, 420); [$r,$g,$b] = $cols[$i-1]; imagefill($im, 0, 0, imagecolorallocate($im, $r, $g, $b)); $ink = imagecolorallocate($im, 60, 45, 30);
  for ($l = 0; $l < 5; $l++) for ($x = 40; $x < 460; $x += 9) imagefilledrectangle($im, $x, 40 + $l * 64, $x + 5, 60 + $l * 64, $ink); imagepng($im, MEDIA_DIR . "/feuille$i.png"); }
$m = $pdo->prepare("INSERT INTO media(id,title,filename,thumbnail,media_type,transcription) VALUES(?,?,?,?,'image',?)");
$m->execute([1, 'Naissance Vidal, feuillet 1', 'feuille1.png', 'feuille1.png', getenv('TX_P1')]);
$m->execute([2, 'Naissance Vidal, feuillet 2', 'feuille2.png', 'feuille2.png', '']);
$m->execute([3, 'Contrat Roux, feuillet 1', 'feuille3.png', 'feuille3.png', '']);
$m->execute([4, 'Contrat Roux, feuillet 2', 'feuille4.png', 'feuille4.png', '']);
$m->execute([5, 'Baptême de Catherine LAERAP', 'feuille5.png', 'feuille5.png', '']);
$m->execute([6, 'Lettre, recto', 'feuille1.png', 'feuille1.png', '']);
$m->execute([7, 'Lettre, verso', 'feuille2.png', 'feuille2.png', 'texte du verso']);
media_pages_save($pdo, ['media_id' => 1, 'pages' => [['media_id' => 1, 'label' => 'recto'], ['media_id' => 2, 'label' => 'verso']]]);
media_pages_save($pdo, ['media_id' => 6, 'pages' => [['media_id' => 6, 'label' => 'recto'], ['media_id' => 7, 'label' => 'verso']]]);
media_pages_save($pdo, ['media_id' => 3, 'pages' => [['media_id' => 3, 'label' => 'page'], ['media_id' => 4, 'label' => 'page']]]);
act_transcriptions_ensure($pdo);
$a = $pdo->prepare("INSERT INTO act_transcriptions(id,title,kind,media_id,body,data_json,updated_at) VALUES(?,?,?,?,?,?,?)");
// commencé sur la page 2 (feuillet 2), avant que la page 1 soit reliée
$a->execute([1, 'Naissance de Louis VIDAL', 'naissance', 2, getenv('TX_P2'), json_encode(['zones' => [['id' => 'zv', 'x' => 40, 'y' => 40, 'w' => 400, 'h' => 30, 's' => 10, 'e' => 21, 'p' => 2]], 'people' => [['name' => 'Louis VIDAL', 'role' => 'sujet', 'person_id' => 0, 's' => 10, 'e' => 21]]]), '2026-01-01 10:00:00']);
// la page 2 contient la page 2, puis la page 1
$a->execute([2, 'Contrat Roux', 'notarial', 3, getenv('TX_MIX'), json_encode(['pages' => [3, 4], 'zones' => [['id' => 'zm', 'x' => 40, 'y' => 40, 'w' => 400, 'h' => 30, 's' => mb_strpos(getenv('TX_MIX'), 'par-devant'), 'e' => mb_strpos(getenv('TX_MIX'), 'par-devant') + 10, 'p' => 3]]]), '2026-01-01 10:00:00']);
$a->execute([3, 'Baptême de Catherine LAERAP', 'bapteme', 5, getenv('TX_BAPT'), '{}', '2026-01-01 10:00:00']);
require_once 'lib/atelier_pages_noms_data.php';
echo json_encode(['ok' => 1, 'clean' => txpn_clean_extra(['noms' => [
  ['op' => 'rename', 'at' => [['n' => 'catherine laerap', 's' => 5, 'e' => 21]], 'to' => "Catherine\0 LACROIX\n"],
  ['op' => 'merge', 'at' => [['n' => 'a', 's' => 1, 'e' => 2]]], ['op' => 'role', 'at' => [['n' => 'a']], 'role' => 'roi'], ['op' => 'drop', 'at' => [['n' => 'a']]],
  ['op' => 'split', 'at' => [['n' => 'jean et marie roux', 's' => -4, 'e' => 3]], 'to' => ['Jean ROUX', '', 'Marie ROUX', ['x']]],
  ['op' => 'ignore', 'at' => [['n' => str_repeat('x', 400), 's' => 0, 'e' => 0], 'pas un tableau'], 'extra' => 'non']]]),
  'many' => count(txpn_clean_extra(['noms' => array_fill(0, 90, ['op' => 'ignore', 'at' => [['n' => 'a']]])])['noms']),
  'none' => txpn_clean_extra(['noms' => 'texte'])], JSON_UNESCAPED_UNICODE);`, {TX_P1: P1, TX_P2: P2, TX_MIX: '\n' + MK(2) + '\n' + P2 + '\n' + P1, TX_BAPT: BAPT});
    let srv = null;
    await t('🛡 serveur : data.noms nettoyé (sortes connues, places bornées, noms courts sans caractère nul, 60 au plus, rien d’autre)', () => {
        assert.equal(seed.status, 0, seed.stderr || seed.stdout); srv = JSON.parse(seed.stdout);
        const c = srv.clean.noms;
        assert.deepEqual(c[0], {op: 'rename', at: [{n: 'catherine laerap', s: 5, e: 21}], to: 'Catherine LACROIX'});
        assert.deepEqual(c[1], {op: 'split', at: [{n: 'jean et marie roux', s: 0, e: 3}], to: ['Jean ROUX', 'Marie ROUX']});
        assert.equal(c[2].op, 'ignore'); assert.equal(c[2].at.length, 1); assert.equal(c[2].at[0].n.length, 160); assert.equal('extra' in c[2], false);
        assert.equal(c.length, 3); assert.equal(srv.many, 60); assert.deepEqual(srv.none, []);
    });
    if (!chromium || seed.status !== 0) { console.log(`  (navigateur sauté : ${chromium ? 'base' : 'Playwright absent'})`); console.log(fails ? `${fails} échec(s)` : `${count} vérifications réussies`); process.exit(fails ? 1 : 0); }

    console.log('2. Navigateur');
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name)}); } };
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.openActTranscriber && window.LCNDA_EXT?.txPN && window.LCNDA_EXT?.txNames && window.LCNDA_EXT?.mediaPages && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
        await p.evaluate(() => { try { Object.keys(localStorage).filter(k => /^genealogie-tx-/.test(k)).forEach(k => localStorage.removeItem(k)); localStorage.setItem('genealogie-tx-aides', '0'); localStorage.removeItem('genealogie-transcribe-pages-mode'); } catch (_) {} });
        const D = 'dialog.h-tx-dlg';
        const api = (a, q = {}) => p.evaluate(([x, y]) => window.LCNDA_APP.api(x, y), [a, q]);
        const get = () => p.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('dialog.h-tx-dlg').txApi.get())));
        const body = () => p.evaluate(() => document.querySelector('dialog.h-tx-dlg [data-tx-body]').value);
        const closeAct = async () => { await p.evaluate(() => { const d = document.querySelector('dialog.h-tx-dlg'); if (d) d.querySelector('[data-tx-cmd="close"]')?.click(); }); await sleep(250);
            await p.evaluate(() => { const c = [...document.querySelectorAll('dialog[open]')].find(d => /Fermer sans enregistrer/.test(d.textContent) && !d.classList.contains('h-tx-dlg')); c?.querySelector('button.danger, [value="default"], button[type="submit"]')?.click(); }); await sleep(250);
            await p.evaluate(() => document.querySelectorAll('dialog.h-tx-dlg, dialog.h-modal').forEach(d => { try { d.close(); } catch (_) {} d.remove(); })); };
        const openAct = async id => { await closeAct(); await p.evaluate(i => { window.LCNDA_EXT.openActTranscriber({id: i}); }, id);
            await p.waitForFunction(d => document.querySelector(`${d} [data-tx-img]`)?.getAttribute('href'), D, {timeout: 15000}); await sleep(900); };
        const save = async () => { await p.evaluate(d => document.querySelector(`${d} [data-tx-cmd="save"]`).click(), D); await p.waitForFunction(() => /Enregistré/.test(document.querySelector('dialog.h-tx-dlg [data-tx-status]')?.textContent || document.querySelector('dialog.h-tx-dlg [data-tx-status]')?.title || ''), null, {timeout: 10000}); await sleep(300); };
        const undoLast = async re => { const ok = await p.evaluate(src => { const rx = new RegExp(src); const tt = [...document.querySelectorAll('.ui-toast, .toast')].filter(x => rx.test(x.textContent)).at(-1); const b = tt && [...tt.querySelectorAll('button')].find(x => /Annuler/.test(x.textContent)); if (b) b.click(); return !!b; }, re); assert.ok(ok, 'pas de ↶ Annuler pour ' + re); await sleep(900); };
        const topDlg = () => '[open]:is(dialog.h-modal):last-of-type';
        const pickMenu = async label => { await p.waitForSelector('.ui-actmenu'); const ok = await p.evaluate(l => { const b = [...document.querySelectorAll('.ui-actmenu [role="menuitem"], .ui-actmenu button')].find(x => x.textContent.includes(l)); if (b) b.click(); return !!b; }, label); assert.ok(ok, 'menu : ' + label); await sleep(400); };
        const submitTop = () => p.evaluate(() => { const d = [...document.querySelectorAll('dialog.h-modal[open]')].at(-1); d.querySelector('[type=submit]').click(); });
        void topDlg;

        /* ─── 📑 la cause ─── */
        await t('📑 un acte commencé sur la page 2 : il s’ouvre dans l’ordre des pages (page 1 puis page 2), la zone et la personne suivent, version gardée, ↶ Annuler', async () => {
            const v0 = (await api('act_transcription_versions', {act_id: 1})).items.length;
            await openAct(1);
            const b = await body(); assert.equal(b, P1 + '\n' + MK(2) + '\n' + P2, JSON.stringify(b));
            const g = await get(); assert.deepEqual(g.data.pages, [1, 2]);
            const z = g.data.zones.find(q => q.id === 'zv'); assert.equal(b.slice(z.s, z.e), 'Louis VIDAL'); assert.equal(z.p, 2);
            assert.equal(b.slice(g.data.people[0].s, g.data.people[0].e), 'Louis VIDAL');
            const tabs = await p.$$eval(`${D} [data-tx-page]`, x => x.map(y => y.textContent.trim())); assert.deepEqual(tabs, ['1 Recto', '2 Verso']);
            let v1 = v0; for (let k = 0; k < 20 && v1 === v0; k++) { await sleep(200); v1 = (await api('act_transcription_versions', {act_id: 1})).items.length; }
            assert.equal(v1, v0 + 1, 'l’ancien texte dans 🕘 Versions');
            await undoLast('ordre des pages'); assert.equal(await body(), P2 + '\n' + MK(1) + '\n' + P1, '↶ Annuler remet le texte d’avant');
            await closeAct();
        });
        await t('📑 un nouvel acte ouvert sur la page 2 avec son texte : chaque page reçoit le sien, dans l’ordre', async () => {
            await closeAct(); await p.evaluate(() => window.LCNDA_EXT.mediaPages.clear?.());
            await p.evaluate(() => { window.LCNDA_EXT.openActTranscriber({mediaId: 7, filename: 'feuille2.png', title: 'Essai', text: 'texte du verso'}); });
            await p.waitForFunction(d => document.querySelector(`${d} [data-tx-img]`)?.getAttribute('href'), D, {timeout: 15000}); await sleep(900);
            assert.equal(await body(), '\n' + MK(2) + '\ntexte du verso', 'la page 1 (vide) d’abord, puis le texte du verso');
            assert.deepEqual((await get()).data.pages, [6, 7]);
            await closeAct();
        });
        await t('📑 Répartir en pages : la page 2 contenait la page 2 puis la page 1 → « C’est la page 1 », ↶ dans la fenêtre, Appliquer, la zone suit, ↶ Annuler', async () => {
            await openAct(2);
            assert.equal(await body(), '\n' + MK(2) + '\n' + P2 + '\n' + P1);
            assert.equal(await p.isVisible(`${D} [data-tx-repartir]`), true, 'le bouton dans la barre des pages');
            await p.click(`${D} [data-tx-repartir]`); await p.waitForSelector('dialog.apn-dlg[open] [data-apn-ta="1"]');
            const imgs = await p.$$eval('dialog.apn-dlg [data-apn-row] img', x => x.map(i => i.getAttribute('src'))); assert.deepEqual(imgs, ['media/feuille3.png', 'media/feuille4.png'], 'chaque page avec son image');
            await shot('repartir-avant.png');
            // ↕ Inverser puis ↶ (dans la fenêtre)
            await p.click('dialog.apn-dlg [data-apn-rev]'); await sleep(150);
            assert.equal(await p.$eval('dialog.apn-dlg [data-apn-ta="0"]', x => x.value), P2 + '\n' + P1);
            await p.click('dialog.apn-dlg [data-apn-undo]'); await sleep(150);
            assert.equal(await p.$eval('dialog.apn-dlg [data-apn-ta="0"]', x => x.value), '');
            // rien de choisi dans la page 1 vide : une phrase
            await p.click('dialog.apn-dlg [data-apn-to="0:1"]'); await sleep(200);
            // le passage de la page 1, choisi dans le texte de la page 2
            await p.evaluate(s => { const ta = document.querySelector('dialog.apn-dlg [data-apn-ta="1"]'); ta.focus(); const a = ta.value.indexOf(s); ta.setSelectionRange(a, ta.value.length); ta.dispatchEvent(new Event('select', {bubbles: true})); ta.dispatchEvent(new MouseEvent('mouseup', {bubbles: true})); }, P1.slice(0, 12));
            await p.click('dialog.apn-dlg [data-apn-to="1:0"]'); await sleep(200);
            assert.equal(await p.$eval('dialog.apn-dlg [data-apn-ta="0"]', x => x.value), P1); assert.equal(await p.$eval('dialog.apn-dlg [data-apn-ta="1"]', x => x.value), P2);
            assert.match(await p.$eval('dialog.apn-dlg .apn-all pre', x => x.textContent), /— page 2 —/);
            await shot('repartir-apres.png');
            await submitTop(); await sleep(700);
            const b = await body(); assert.equal(b, P1 + '\n' + MK(2) + '\n' + P2);
            const z = (await get()).data.zones.find(q => q.id === 'zm'); assert.equal(b.slice(z.s, z.e), 'par-devant', 'la zone suit son texte');
            await undoLast('réparti'); assert.equal(await body(), '\n' + MK(2) + '\n' + P2 + '\n' + P1);
            // aussi dans Édition
            await p.click(`${D} [data-ui-menu="Édition"]`); await sleep(150);
            assert.equal(await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu [role="menuitem"]')].some(b => /Répartir en pages/.test(b.textContent))), true);
            await p.keyboard.press('Escape');
        });
        await t('📑 clic droit sur des lignes choisies → « Mettre dans la Page 1 » : les lignes entières changent de page, la ligne surlignée (zone) et les lignes relues ✓ suivent, ↶ Annuler', async () => {
            await openAct(2);
            assert.equal(await body(), '\n' + MK(2) + '\n' + P2 + '\n' + P1);
            const k1 = await p.evaluate(() => { const RV = window.LCNDA_EXT.txReview; return RV ? RV.lineKey('par-devant nous, maire de la commune,') : null; });
            if (k1) await p.evaluate(k => { const a = document.querySelector('dialog.h-tx-dlg').txApi; const g = a.get(); g.data.reviewed = [...(g.data.reviewed || []), k]; }, k1);
            // le passage choisi commence au milieu d'une ligne : la ligne entière part
            await p.evaluate(s => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.focus(); const i = a.value.indexOf(s); a.setSelectionRange(i + 4, a.value.length); }, P1.slice(0, 12));
            await p.evaluate(() => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'), r = a.getBoundingClientRect(); a.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: r.x + 60, clientY: r.bottom - 30})); }); await sleep(300);
            const items = await p.$$eval('.ui-actmenu [role="menuitem"], .ui-actmenu button', x => x.map(b => b.textContent.trim()));
            assert.ok(items.some(x => /Mettre dans la Page 1/.test(x)), JSON.stringify(items));
            assert.ok(!items.some(x => /Mettre dans la Page 2/.test(x)), 'pas la page où sont déjà les lignes');
            await pickMenu('Mettre dans la Page 1'); await sleep(700);
            const b = await body(); assert.equal(b, P1 + '\n' + MK(2) + '\n' + P2);
            const g = await get(); const z = g.data.zones.find(q => q.id === 'zm'); assert.equal(b.slice(z.s, z.e), 'par-devant', 'la ligne surlignée suit son texte'); assert.equal(z.p, 3, 'toujours sur son image');
            if (k1) assert.ok(g.data.reviewed.includes(k1), 'la ligne relue ✓ le reste');
            assert.ok(await p.evaluate(() => !!document.querySelector('dialog.h-tx-dlg [data-tx-zone="zm"], dialog.h-tx-dlg [data-zone-id="zm"], dialog.h-tx-dlg mark, dialog.h-tx-dlg .h-tx-mirror *')), 'le surlignage est toujours dessiné');
            await undoLast('mises dans la'); assert.equal(await body(), '\n' + MK(2) + '\n' + P2 + '\n' + P1);
            const z2 = (await get()).data.zones.find(q => q.id === 'zm'); assert.equal((await body()).slice(z2.s, z2.e), 'par-devant', '↶ : la zone revient aussi');
        });
        await t('📑 glisser ⠿ le texte d’une page sur l’autre, puis Appliquer ; en consultation : pas de bouton', async () => {
            await p.click(`${D} [data-tx-repartir]`); await p.waitForSelector('dialog.apn-dlg[open] [data-apn-grip="1"]');
            await p.locator('dialog.apn-dlg [data-apn-grip="1"]').dragTo(p.locator('dialog.apn-dlg [data-apn-txt="0"]')); await sleep(300);
            assert.equal(await p.$eval('dialog.apn-dlg [data-apn-ta="0"]', x => x.value), P2 + '\n' + P1);
            await submitTop(); await sleep(600);
            assert.equal(await body(), P2 + '\n' + P1 + '\n' + MK(2) + '\n');
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await p.evaluate(() => document.querySelector('dialog.h-tx-dlg [data-tx-page="1"]').click()); await sleep(400);
            assert.equal(await p.$(`${D} [data-tx-repartir]`), null);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
            await closeAct();
        });

        await t('📑 « Mettre dans la Page 1 », Enregistrer, rouvrir : pas de doublon (l’autre page suit le nouveau texte) ; supprimer à la main reste supprimé', async () => {
            await openAct(2);
            assert.equal(await body(), '\n' + MK(2) + '\n' + P2 + '\n' + P1);
            await save(); // la page 2 (feuillet 4) reçoit son morceau : la page 2 puis la page 1
            await p.evaluate(s => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.focus(); const i = a.value.indexOf(s); a.setSelectionRange(i, a.value.length); }, P1.slice(0, 12));
            await p.evaluate(() => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'), r = a.getBoundingClientRect(); a.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: r.x + 60, clientY: r.bottom - 30})); }); await sleep(300);
            await pickMenu('Mettre dans la Page 1'); await sleep(700);
            assert.equal(await body(), P1 + '\n' + MK(2) + '\n' + P2);
            await save(); await closeAct(); await openAct(2);
            const b = await body(); assert.equal(b, P1 + '\n' + MK(2) + '\n' + P2, 'rouvert sans doublon : ' + JSON.stringify(b)); assert.ok(!b.includes('———'));
            // un vieux doublon supprimé à la main : il ne revient pas
            await p.evaluate(v => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.value = v; a.dispatchEvent(new Event('input', {bubbles: true})); }, P1 + '\n' + MK(2) + '\n' + P2 + '\n———\n' + P2 + '\n' + P1);
            await save();
            await p.evaluate(v => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.value = v; a.dispatchEvent(new Event('input', {bubbles: true})); }, P1 + '\n' + MK(2) + '\n' + P2);
            await save(); await closeAct(); await openAct(2);
            assert.equal(await body(), P1 + '\n' + MK(2) + '\n' + P2, 'le doublon supprimé reste supprimé');
            // un document déjà touché avant la correction : le vieux morceau de la page 2 (page 2 puis page 1) est encore gardé à part
            await p.evaluate(() => window.LCNDA_APP.api('save_media_transcription', {}, {method: 'POST', body: {media_id: 4, transcription: 'a comparu Louis VIDAL, laboureur,\nlequel a déclaré la naissance.\nL’an mil huit cent douze, le trois mai,\npar-devant nous, maire de la commune,'}}));
            await closeAct(); await openAct(2);
            assert.match(await body(), /———/, 'le vieux morceau revient une fois (comme chez toi)');
            await p.evaluate(v => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.value = v; a.dispatchEvent(new Event('input', {bubbles: true})); }, P1 + '\n' + MK(2) + '\n' + P2);
            await save(); await closeAct(); await openAct(2);
            assert.equal(await body(), P1 + '\n' + MK(2) + '\n' + P2, 'supprimé à la main : il ne revient plus');
            // une ANCIENNE LECTURE de la page 2, d'autres mots (rien de commun avec le texte) : reprise une fois, effacée, enregistrée, quittée, rouverte → partie
            const OLD = 'Fest garçon Charpentier, âgé de vingt-un ans au plus,\nCorby aussi charpentier, âgé de 22 ans, D’infest ſ';
            await p.evaluate(v => window.LCNDA_APP.api('save_media_transcription', {}, {method: 'POST', body: {media_id: 4, transcription: v}}), OLD);
            await closeAct(); await openAct(2);
            assert.equal(await body(), P1 + '\n' + MK(2) + '\n' + P2 + '\n———\n' + OLD, 'reprise une fois (rien n’est perdu)');
            await p.evaluate(v => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.value = v; a.dispatchEvent(new Event('input', {bubbles: true})); }, P1 + '\n' + MK(2) + '\n' + P2);
            await save(); await closeAct(); await openAct(2);
            assert.equal(await body(), P1 + '\n' + MK(2) + '\n' + P2, 'effacée, enregistrée, quittée, rouverte : elle ne revient plus');
            await closeAct(); await openAct(2);
            assert.equal(await body(), P1 + '\n' + MK(2) + '\n' + P2, 'ni la fois d’après');
            await closeAct();
        });

        await t('📑 ✂ « Couper aux titres de page écrits » : un texte tapé ou lu avec « Page 2 … Page 1 … » va dans ses pages', async () => {
            await openAct(2);
            await p.evaluate(v => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.value = v; a.dispatchEvent(new Event('input', {bubbles: true})); }, 'Page 2\nDeux\nPage 1\nUn\n' + MK(2) + '\n');
            await p.click(`${D} [data-tx-repartir]`); await p.waitForSelector('dialog.apn-dlg[open] [data-apn-heads]:not([hidden])');
            assert.match(await p.$eval('dialog.apn-dlg [data-apn-heads]', x => x.textContent), /\(2\)/);
            await p.click('dialog.apn-dlg [data-apn-heads]'); await sleep(200);
            assert.equal(await p.$eval('dialog.apn-dlg [data-apn-ta="0"]', x => x.value), 'Un'); assert.equal(await p.$eval('dialog.apn-dlg [data-apn-ta="1"]', x => x.value), 'Deux');
            assert.equal(await p.$eval('dialog.apn-dlg [data-apn-heads]', x => x.hidden), true, 'plus de titre à couper');
            await submitTop(); await sleep(600);
            assert.equal(await body(), 'Un\n' + MK(2) + '\nDeux');
            await closeAct();
        });

        /* ─── 👥 les noms ─── */
        const cards = () => p.$$eval(`${D} [data-tf-card]`, x => x.map(c => ({k: c.dataset.tfCard, name: c.querySelector('.h-tf-name b')?.textContent.trim(), off: c.classList.contains('is-off')})));
        const detect = async () => { await p.evaluate(d => document.querySelector(`${d} [data-tx-cmd="detect"]`).click(), D); await p.waitForSelector(`${D} [data-tf-card]`, {state: 'attached', timeout: 10000}); await sleep(500); };
        const cardOf = async name => (await cards()).find(c => c.name === name);
        const more = async name => { const c = await cardOf(name); assert.ok(c, 'carte ' + name + ' dans ' + JSON.stringify(await cards())); await p.evaluate(([d, k]) => document.querySelector(`${d} [data-tf-more="${k}"]`).click(), [D, c.k]); };
        await t('👥 « Catherine LAERAP » → « Catherine LACROIX » dans le texte : « Ce que l’app a trouvé » suit sans clic ; la personne gardée (et sa fiche) aussi ; l’écarté reste écarté', async () => {
            await openAct(3); await detect();
            assert.ok(await cardOf('Catherine LAERAP'), JSON.stringify(await cards()));
            // garder Catherine, relier à sa fiche (id 1) ; écarter Martin ROUX
            await p.evaluate(([d, k]) => document.querySelector(`${d} [data-tf-keep="${k}"]`).click(), [D, (await cardOf('Catherine LAERAP')).k]); await sleep(300);
            await p.evaluate(() => { const g = document.querySelector('dialog.h-tx-dlg').txApi.get(); g.data.people.find(x => /LAERAP/.test(x.name)).person_id = 1; });
            await more('Martin ROUX'); await pickMenu('Écarter'); assert.equal((await cardOf('Martin ROUX')).off, true);
            await p.evaluate(() => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'), at = a.value.indexOf('LAERAP'); a.focus(); a.setRangeText('LACROIX', at, at + 6, 'end'); a.dispatchEvent(new Event('input', {bubbles: true})); });
            await p.waitForFunction(d => [...document.querySelectorAll(`${d} [data-tf-card] .h-tf-name b`)].some(b => b.textContent.trim() === 'Catherine LACROIX'), D, {timeout: 5000});
            assert.equal(await cardOf('Catherine LAERAP'), undefined);
            const kept = (await get()).data.people.find(x => x.person_id === 1); assert.equal(kept.name, 'Catherine LACROIX'); assert.equal(kept.role, 'sujet');
            assert.equal((await cardOf('Martin ROUX')).off, true, 'toujours écarté');
            // (la fiche reliée par son nom, jamais « fiche n° N » : app.js personNameSlot, rempli dès que le nom est lu)
            await p.waitForFunction(d => /Catherine LACROIX/.test(document.querySelector(`${d} [data-tf-card] .h-tx-linked`)?.textContent || ''), D, {timeout: 5000}).catch(() => {});
            assert.equal(await p.evaluate(d => document.querySelector(`${d} [data-tf-card] .h-tx-linked`)?.textContent || '', D).then(x => /Catherine LACROIX/.test(x)), true, 'la fiche reliée est toujours montrée');
            await shot('noms-trouve.png');
        });
        await t('👥 ✎ Renommer partout (le texte change, ↶ Annuler), puis sans toucher au texte (gardé quand le texte change)', async () => {
            await more('Antoine VIDAL'); await pickMenu('Renommer');
            await p.waitForSelector('dialog.h-modal[open] [name="to"]'); await p.fill('dialog.h-modal[open] [name="to"]', 'Antoine VIDAL-MERLE');
            assert.equal(await p.isChecked('dialog.h-modal[open] [name="where"][value="all"]'), true); await submitTop(); await sleep(900);
            assert.match(await body(), /a été Antoine VIDAL-MERLE, tisserand/); assert.ok(await cardOf('Antoine VIDAL-MERLE'));
            await undoLast('renommé'); assert.match(await body(), /a été Antoine VIDAL, tisserand/);
            await more('Antoine VIDAL'); await pickMenu('Renommer');
            await p.waitForSelector('dialog.h-modal[open] [name="to"]'); await p.fill('dialog.h-modal[open] [name="to"]', 'Antoine VIDAL (dit Merle)'); await p.check('dialog.h-modal[open] [name="where"][value="none"]'); await submitTop(); await sleep(900);
            assert.match(await body(), /a été Antoine VIDAL, tisserand/, 'le texte ne change pas');
            // une ligne ajoutée au début : tout est repéré de nouveau, le nom choisi reste
            await p.evaluate(() => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.setRangeText('Registre des baptêmes.\n', 0, 0, 'end'); a.dispatchEvent(new Event('input', {bubbles: true})); }); await sleep(1600);
            assert.ok(await cardOf('Antoine VIDAL (dit Merle)'), JSON.stringify(await cards()));
            assert.ok((await get()).data.noms.some(r => r.op === 'rename'));
        });
        await t('👥 ⤵ Fusionner deux personnes (une carte, ses mentions regroupées), ✂ Séparer les remet, ↶ Annuler', async () => {
            const before = (await cards()).length;
            await more('Jeanne CHAMBON'); await pickMenu('Fusionner');
            await p.waitForSelector('dialog.h-modal[open] [name="o"]');
            await p.evaluate(() => { const d = [...document.querySelectorAll('dialog.h-modal[open]')].at(-1); d.querySelectorAll('[name="o"]').forEach(x => { x.checked = /Marie FAURE/.test(x.closest('label').textContent); }); });
            await p.fill('dialog.h-modal[open] [name="to"]', 'Jeanne CHAMBON'); await submitTop(); await sleep(900);
            assert.equal((await cards()).length, before - 1); assert.equal(await cardOf('Marie FAURE'), undefined);
            assert.match(await p.evaluate(d => [...document.querySelectorAll(`${d} [data-tf-card]`)].find(c => /Jeanne CHAMBON/.test(c.textContent)).textContent, D), /Marie FAURE/, 'l’autre nom en variante');
            await more('Jeanne CHAMBON'); await pickMenu('Séparer'); await p.waitForSelector('dialog.h-modal[open] [name="names"]'); await submitTop(); await sleep(900);
            assert.ok(await cardOf('Marie FAURE'), 'séparées : la fusion faite à la main est défaite'); assert.equal((await cards()).length, before);
            await undoLast('séparé'); assert.equal(await cardOf('Marie FAURE'), undefined);
            await undoLast('fusionnées'); assert.ok(await cardOf('Marie FAURE')); assert.equal((await cards()).length, before);
        });
        await t('👥 🗑 Ignorer (dans « Écartés », « C’est une personne ») et 🎭 Rôle (la personne gardée aussi)', async () => {
            await more('Martin ROUX'); await pickMenu('Ignorer'); await sleep(300);
            assert.equal(await cardOf('Martin ROUX'), undefined);
            assert.match(await p.$eval(`${D} [data-tf-rej]`, x => x.textContent), /Martin ROUX.*ignoré par toi/s);
            await p.evaluate(d => { document.querySelector(`${d} [data-tf-rej]`).open = true; document.querySelector(`${d} [data-tf-unignore]`).click(); }, D); await sleep(900);
            assert.ok(await cardOf('Martin ROUX'));
            await more('Catherine LACROIX'); await pickMenu('Changer le rôle'); await p.waitForSelector('dialog.h-modal[open] [name="role"]');
            await p.check('dialog.h-modal[open] [name="role"][value="temoin"]'); await submitTop(); await sleep(900);
            assert.equal((await get()).data.people.find(x => x.person_id === 1).role, 'témoin');
            assert.match(await p.evaluate(d => [...document.querySelectorAll(`${d} [data-tf-card]`)].find(c => /Catherine LACROIX/.test(c.textContent)).textContent, D), /Témoin/);
            await undoLast('Rôle'); assert.equal((await get()).data.people.find(x => x.person_id === 1).role, 'sujet');
        });
        await t('👥 enregistré avec l’acte (data.noms), retrouvé à la réouverture', async () => {
            await save();
            const row = JSON.parse((await api('act_transcription', {id: 3})).data_json || '{}');
            const noms = row.noms || (await get()).data.noms; assert.ok(noms.some(r => r.op === 'rename' && r.to === 'Antoine VIDAL (dit Merle)'), JSON.stringify(noms));
            await openAct(3); await detect();
            assert.ok(await cardOf('Antoine VIDAL (dit Merle)')); assert.ok(await cardOf('Catherine LACROIX'));
        });
        await t('👥 le tableau « Personnes et liens » : ⋯ Renommer, Fusionner, Séparer, Ignorer, Rôle ; le tableau suit ; rien en consultation', async () => {
            const menu = async (m, label) => { await p.click(`${D} [data-ui-menu="${m}"]`); await sleep(150); return p.evaluate(l => { const b = [...document.querySelectorAll('.ui-actmenu [role="menuitem"]')].find(x => x.textContent.includes(l)); if (b) b.click(); return !!b; }, label); };
            assert.ok(await menu('Outils', 'Personnes et liens')); await p.waitForSelector('dialog.ap3-pdlg [data-ap3-pmore]');
            const key = await p.evaluate(() => [...document.querySelectorAll('dialog.ap3-pdlg [data-ap3-row]')].find(r => /Martin ROUX/.test(r.textContent))?.dataset.ap3Row);
            assert.ok(key, 'Martin ROUX dans le tableau');
            await p.click(`dialog.ap3-pdlg [data-ap3-pmore="${key}"]`);
            const items = await p.$$eval('.ui-actmenu [role="menuitem"]', x => x.map(b => b.textContent.trim()));
            ['Renommer', 'Fusionner', 'Séparer', 'Changer le rôle', 'Ignorer'].forEach(l => assert.ok(items.some(i => i.includes(l)), l + ' dans ' + items));
            await pickMenu('Ignorer'); await sleep(600);
            assert.equal(await p.evaluate(() => [...document.querySelectorAll('dialog.ap3-pdlg [data-ap3-row]')].some(r => /Martin ROUX/.test(r.textContent))), false, 'le tableau suit');
            await undoLast('ignoré'); await sleep(300);
            assert.equal(await p.evaluate(() => [...document.querySelectorAll('dialog.ap3-pdlg [data-ap3-row]')].some(r => /Martin ROUX/.test(r.textContent))), true);
            await p.evaluate(() => document.querySelector('dialog.ap3-pdlg').close()); await sleep(200);
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            assert.ok(await menu('Outils', 'Personnes et liens')); await p.waitForSelector('dialog.ap3-pdlg [data-ap3-row]');
            assert.equal(await p.$('dialog.ap3-pdlg [data-ap3-pmore]'), null, 'pas de ⋯ en consultation');
            await p.evaluate(() => document.querySelector('dialog.ap3-pdlg').close());
            const c = await cardOf('Martin ROUX'); await p.evaluate(([d, k]) => document.querySelector(`${d} [data-tf-more="${k}"]`).click(), [D, c.k]); await sleep(200);
            assert.equal(await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu [role="menuitem"]')].some(b => /Renommer/.test(b.textContent))), false, 'ni dans « Ce que l’app a trouvé »');
            await p.keyboard.press('Escape');
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
            await closeAct();
        });
        await t('📱 390 px et 🌙 sombre : « Répartir en pages » sans défilement de côté, l’image au-dessus du texte ; couleurs du thème sombre', async () => {
            await p.setViewportSize({width: 390, height: 800}); await p.emulateMedia({colorScheme: 'dark'}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await openAct(2);
            await p.evaluate(d => document.querySelector(`${d} [data-tx-repartir]`).click(), D); await p.waitForSelector('dialog.apn-dlg[open] [data-apn-row]');
            const s = await p.evaluate(() => { const d = document.querySelector('dialog.apn-dlg'), b = d.querySelector('.h-dialog-body'), row = d.querySelector('[data-apn-row]'), img = row.querySelector('.apn-img').getBoundingClientRect(), txt = row.querySelector('.apn-txt').getBoundingClientRect();
                return {over: b.scrollWidth - b.clientWidth, dw: d.getBoundingClientRect().width, stacked: txt.top >= img.bottom - 1, over2: getComputedStyle(document.documentElement).getPropertyValue('--apn-over').trim(), bg: getComputedStyle(row.querySelector('.apn-txt')).backgroundColor, dbg: getComputedStyle(d).backgroundColor, ink: getComputedStyle(row.querySelector('.apn-ta')).color, page: document.documentElement.scrollWidth - window.innerWidth}; });
            const lum = c => { const [r, g, b] = (c.match(/\d+/g) || [255, 255, 255]).map(Number); return (r * 299 + g * 587 + b * 114) / 1000; };
            assert.ok(Math.abs(lum(s.bg) - lum(s.dbg)) < 40, 'le bloc suit le fond de la fenêtre (thème) : ' + s.bg + ' / ' + s.dbg); assert.ok(Math.abs(lum(s.ink) - lum(s.bg)) > 100, 'le texte se lit : ' + s.ink + ' sur ' + s.bg); assert.ok(s.page <= 2, 'pas de défilement de côté de la page');
            assert.ok(s.over <= 1, 'pas de défilement de côté : ' + s.over); assert.ok(s.dw <= 390, 'la fenêtre tient : ' + s.dw); assert.equal(s.stacked, true); assert.equal(s.over2, '#1c2b45');
            await shot('repartir-390-sombre.png');
            await p.evaluate(() => document.querySelector('dialog.apn-dlg').close()); await closeAct();
            await p.setViewportSize({width: 1440, height: 900}); await p.emulateMedia({colorScheme: 'light'}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });
        await t('aucune erreur JS', async () => { assert.deepEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
    }
    console.log(fails ? `${fails} échec(s)` : `${count} vérifications réussies`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
