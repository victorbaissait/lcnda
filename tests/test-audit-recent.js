#!/usr/bin/env node
'use strict';
/* 🔒 Audit du travail récent (enquête à la carte, cotes, cadres, critères, bulle, Open Archives, « Ce qui le concerne ») :
 * les cas de sécurité regroupés.
 *  1. PHP (ligne de commande, base d'essai fictive MAZAUD / LACOMBE / DURAND) :
 *     - cotes : « ↶ » (cote_restore) avec un « before » piégé (lien javascript:, tableaux, sorte inconnue) → rien de dangereux gardé ;
 *       en consultation, le nom d'une fiche confidentielle reliée à une cote n'est pas montré ;
 *     - enquête : « ↶ » d'une source faite depuis un document n'efface pas une source citée ailleurs ; perso_save ne garde que
 *       des liens http(s) (« Liens utiles ») et des cadres validés ;
 *     - Open Archives : une personne « probablement vivante » (statut inconnu, née il y a moins de 100 ans) n'est jamais cherchée en ligne,
 *       et un proche vivant ou confidentiel n'est pas proposé pour « dans le même acte » ;
 *     - blocs de l'enquête en consultation : ni nom ni dates d'une fiche confidentielle ou d'un vivant (petit arbre, homonymes) ;
 *     - cadres : valeurs piégées (CSS, url(), guillemets) jetées ; critères : champ ou condition inconnus refusés ;
 *     - bulle des diagrammes : vivants et fiches confidentielles jamais nommés.
 *  2. Serveur (php -S) : une écriture nouvelle sans jeton CSRF est refusée ; en mode consultation, perso_save, cote_save,
 *     ou_chercher_plan_semaine, dplus_precise et la recherche Open Archives sont refusés (423) ;
 *     la recherche Open Archives en GET (sans jeton) est refusée (405), sans historique ni demande en ligne.
 *  3. Écran (Playwright ; sinon sauté) : UI.extLink refuse « java<TAB>script: », la page d'enquête n'écrit jamais un lien
 *     autre que http(s) ; « Ce qui le concerne » n'envoie rien en ligne pour une personne vivante.
 *   node tests/test-audit-recent.js */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const phpPath = findPhp([devBundledPhp()]) || 'php';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-recent-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '2'};
    delete env.GENEALOGY_TEST;
    const run = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env, timeout: 60000});
    const php = code => { const r = run(`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; $pdo = db(); ${code}`); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout.trim().split('\n').pop()); };
    const seed = run(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $ls = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $ls, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'pere' => $per('Jean', 'MAZAUD', 'male', 'deceased', 1), 'mere' => $per('Anne', 'LACOMBE', 'female', 'unknown'),
    'homo' => $per('Pierre', 'MAZAUD', 'male', 'living'), 'luc' => $per('Luc', 'DURAND', 'male', 'unknown'), 'epouse' => $per('Rose', 'DURAND', 'female', 'living'), 'paul' => $per('Paul', 'DURAND', 'male')];
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $y) use ($pdo, $t) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)")->execute([$pid, $t($tag), (string) $y, $y]); };
$ev($ids['pierre'], 'BIRT', 1850); $ev($ids['pierre'], 'DEAT', 1910); $ev($ids['pere'], 'BIRT', 1820); $ev($ids['mere'], 'BIRT', 1985); $ev($ids['homo'], 'BIRT', 1852);
$ev($ids['luc'], 'BIRT', 1960); $ev($ids['paul'], 'BIRT', 1880); $ev($ids['paul'], 'DEAT', 1950);
$pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$ids['pere'], $ids['mere']]); $fam = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$fam, $ids['pierre']]);
$pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$ids['paul'], $ids['epouse']]);
$pdo->exec("INSERT INTO sources(title,text) VALUES('Registre de Tulle','')"); $src = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id) VALUES('person',?,?),('person',?,?)")->execute([$ids['pierre'], $src, $ids['paul'], $src]);
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['pierre'], 'Les parents de Pierre MAZAUD']); $inv = (int) $pdo->lastInsertId();
echo json_encode($ids + ['inv' => $inv, 'src' => $src]);`);
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskOn = `kiosk_enter(['password' => 'audit-1234']);`, kioskOff = `@unlink(kiosk_path());`;

    /* ═════════ 1. PHP ═════════ */
    await t('cotes : ↶ avec un « before » piégé → lien javascript: retiré, tableaux et sortes inconnues jetés', () => {
        const r = php(String.raw`require_once 'lib/cotes.php';
$s = cote_save($pdo, ['cote' => '3 E 145', 'title' => 'Notaire DURAND', 'url' => 'javascript:alert(1)']);
$id = $s['id'];
cote_restore($pdo, ['id' => $id, 'before' => ['cote' => '3 E 145', 'cote_key' => '3e145', 'title' => ['x'], 'url' => 'javascript:alert(document.cookie)', 'doc_type' => '<b>', 'state' => 'pirate', 'links_json' => 'pas du json', 'note' => str_repeat('a', 9000)]]);
$q = $pdo->prepare('SELECT * FROM archive_cotes WHERE id=?'); $q->execute([$id]); $row = $q->fetch(PDO::FETCH_ASSOC);
echo json_encode(['saved_url' => $s['record']['url'], 'url' => $row['url'], 'title' => $row['title'], 'doc' => $row['doc_type'], 'state' => $row['state'], 'links' => $row['links_json'], 'note' => mb_strlen($row['note'])]);`);
        assert.strictEqual(r.saved_url, '', 'cote_save refuse javascript:');
        assert.strictEqual(r.url, '', 'cote_restore refuse javascript:');
        assert.strictEqual(r.title, ''); assert.strictEqual(r.doc, ''); assert.strictEqual(r.state, ''); assert.strictEqual(r.links, '[]');
        assert.ok(r.note <= 8000, 'note bornée');
    });
    await t('cotes : en consultation, une fiche confidentielle reliée n’est pas nommée', () => {
        const r = php(String.raw`require_once 'lib/cotes.php';
$s = cote_save($pdo, ['cote' => '4 M 56', 'links' => [['kind' => 'person', 'id' => ${ID.pere}], ['kind' => 'person', 'id' => ${ID.pierre}]]]);
${kioskOn} $k = cote_get($pdo, ['id' => $s['id']])['record']['links']; ${kioskOff}
$o = cote_get($pdo, ['id' => $s['id']])['record']['links'];
echo json_encode(['kiosk' => array_column($k, 'label'), 'owner' => array_column($o, 'label')]);`);
        assert.deepStrictEqual(r.kiosk, ['Fiche confidentielle', 'Pierre MAZAUD']);
        assert.deepStrictEqual(r.owner, ['Jean MAZAUD', 'Pierre MAZAUD']);
    });
    await t('enquête : « ↶ » d’une source citée ailleurs ne l’efface pas', () => {
        const r = php(String.raw`$e = ''; try { enqp_post($pdo, ['op' => 'undo_source', 'source_id' => ${ID.src}]); } catch (Throwable $x) { $e = $x->getMessage(); }
echo json_encode(['err' => $e, 'still' => (int) $pdo->query('SELECT count(*) FROM sources WHERE id=${ID.src}')->fetchColumn(), 'links' => (int) $pdo->query('SELECT count(*) FROM source_links WHERE source_record_id=${ID.src}')->fetchColumn()]);`);
        assert.match(r.err, /citée ailleurs/); assert.strictEqual(r.still, 1); assert.strictEqual(r.links, 2);
    });
    await t('enquête : perso_save garde seulement les liens http(s) du bloc « Liens utiles » et des cadres validés', () => {
        const r = php(String.raw`$r = enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => ${ID.inv}, 'perso' => ['bx' => ['links' => [['id' => 'a', 'title' => 'x', 'url' => 'javascript:alert(1)'], ['id' => 'b', 'title' => 'y', 'url' => ' data:text/html,x'], ['id' => 'c', 'title' => 'Geneanet', 'url' => 'https://www.geneanet.org/']]],
  'cadres' => ['b1' => ['bc' => 'red;background:url(https://evil.example)', 'bw' => 2], 'x"><img>' => ['bw' => 1]]]]);
$p = enqp_extras($pdo, ${ID.inv})['perso']; enqp_post($pdo, ['op' => 'perso_save', 'investigation_id' => ${ID.inv}, 'perso' => []]);
echo json_encode(['links' => array_column($p['bx']['links'], 'url'), 'cadres' => $p['cadres']]);`);
        assert.deepStrictEqual(r.links, ['https://www.geneanet.org/']);
        assert.deepStrictEqual(r.cadres, {b1: {bw: 2}});
    });
    await t('Open Archives : une personne probablement vivante n’est pas cherchée, un proche vivant ou confidentiel n’est pas proposé', () => {
        const r = php(String.raw`require_once 'lib/ou_chercher.php'; require_once 'lib/ou_chercher_openarch.php';
$e = ''; try { ouc_oa_search($pdo, ['id' => ${ID.luc}]); } catch (Throwable $x) { $e = $x->getMessage(); }
echo json_encode(['err' => $e, 'luc' => ouc_oa_person($pdo, ${ID.luc})['living'], 'kin_paul' => ouc_oa_person($pdo, ${ID.paul})['kin'], 'kin_pierre' => ouc_oa_person($pdo, ${ID.pierre})['kin']]);`);
        assert.match(r.err, /vivante/);
        assert.strictEqual(r.luc, 'living', 'statut inconnu, né en 1960 : probablement vivant');
        assert.ok(!r.kin_paul.spouse, 'épouse vivante : pas proposée ' + JSON.stringify(r.kin_paul));
        assert.ok(!r.kin_pierre.father && !r.kin_pierre.mother, 'père confidentiel, mère probablement vivante : pas proposés ' + JSON.stringify(r.kin_pierre));
    });
    await t('blocs de l’enquête en consultation : ni nom ni dates d’une fiche confidentielle ou d’un vivant (arbre, homonymes)', () => {
        const r = php(String.raw`require_once 'lib/enquete_blocs.php';
$own = enqb_blocks($pdo, ['id' => ${ID.inv}, 'keys' => 'tree,homonyms']);
${kioskOn} $k = enqb_blocks($pdo, ['id' => ${ID.inv}, 'keys' => 'tree,homonyms']); ${kioskOff}
echo json_encode(['own' => [$own['tree']['gens'][1], array_column($own['homonyms']['list'], 'id')], 'kiosk' => [$k['tree']['gens'][1], array_column($k['homonyms']['list'], 'id')]]);`);
        assert.strictEqual(r.own[0][0].name, 'Jean MAZAUD', 'le propriétaire voit tout');
        assert.ok(r.own[1].includes(ID.homo));
        const [fa, mo] = r.kiosk[0];
        assert.strictEqual(fa.name, 'Fiche confidentielle'); assert.strictEqual(fa.years, ''); assert.strictEqual(fa.id, 0);
        assert.strictEqual(mo.name, 'Personne vivante'); assert.strictEqual(mo.years, '');
        assert.ok(!r.kiosk[1].includes(ID.homo), 'homonyme vivant caché en consultation');
    });
    await t('cadres piégés : aucun texte CSS gardé (url(), guillemets, expressions) ; attribut sans guillemet', () => {
        const r = php(String.raw`$bad = ['bw' => '3;background:url(https://evil.example/x)', 'bc' => 'red;x:url(https://evil.example)', 'br' => 1e9, 'bs' => 'solid"', 'shadow' => 'on', 'head' => '<b>',
  'sides' => ['t' => ['w' => 2, 's' => 'dashed', 'c' => 'expression(alert(1))']], 'rc' => [1, 2, 3, '4px'], 'sh' => [['x' => 1, 'y' => 1, 'c' => '#fff;}body{x:y']]];
$c = cadre_clean($bad); $a = cadre_to_attr(cadre_from_attr('bw:3;bc:"><img src=x>;sh:1,1,1,1,url(x),50'));
echo json_encode(['clean' => $c, 'css' => cadre_inline($bad), 'attr' => $a, 'any' => cadre_clean_any(['ok' => ['bw' => 2], 'x"y' => ['bw' => 2]])]);`);
        assert.deepStrictEqual(r.clean, {shadow: 'on', sides: {t: {w: 2, s: 'dashed'}}});
        assert.ok(!/url|expression|evil|["<>{}]/.test(r.css), r.css);
        assert.ok(!/["<>]/.test(r.attr) && !/url/.test(r.attr), r.attr);
        assert.deepStrictEqual(Object.keys(r.any), ['ok']);
    });
    await t('critères : champ, condition ou valeur piégés refusés (liste blanche)', () => {
        const r = php(String.raw`$out = [];
foreach ([[['field' => 'id) OR 1=1 --', 'op' => 'eq', 'value' => 'x']], [['field' => 'last_name', 'op' => 'eq; DROP TABLE persons', 'value' => 'x']], [['field' => 'year', 'from' => '1 OR 1']], [['field' => 'last_name', 'value' => ['a']]], 'pas du json', str_repeat('[', 30000)] as $raw) {
  try { criteria_clean($raw); $out[] = 'PASSE'; } catch (LcndaBadInput $e) { $out[] = 'refus'; } }
$ok = criteria_clean([['field' => 'last_name', 'op' => 'contains', 'value' => "MAZAUD' OR '1'='1"]]);
echo json_encode(['out' => $out, 'n' => count(criteria_person_ids($pdo, $ok[0], $ok[1])), 'persons' => (int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn()]);`);
        assert.deepStrictEqual(r.out, Array(6).fill('refus'));
        assert.strictEqual(r.n, 0, 'la valeur reste une valeur'); assert.ok(r.persons >= 7);
    });
    /* ═════════ 2. Serveur ═════════ */
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    let browser = null;
    try {
        // un jeton et le cookie de séance, comme la page
        const boot = await fetch(base + 'api.php?action=bootstrap');
        const cookie = (boot.headers.get('set-cookie') || '').split(';')[0];
        const csrf = (await boot.json()).csrf;
        assert.ok(csrf, 'jeton CSRF');
        const POST = (action, body, {token = csrf} = {}) => fetch(base + 'api.php?action=' + action, {method: 'POST', headers: {'Content-Type': 'application/json', Cookie: cookie, ...(token ? {'X-CSRF-Token': token} : {})}, body: JSON.stringify({...body, ...(token ? {csrf: token} : {})})})
            .then(async r => ({status: r.status, body: await r.json().catch(() => ({}))}));
        const WRITES = [['enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {look: {color: '#ff0000'}}}], ['enquetes_plus', {op: 'cote_save', cote: '2 Fi 34'}],
            ['ou_chercher_plan_semaine', {person_id: ID.pierre, tip: 'matricule', title: 'Registre matricule'}], ['dplus_precise', {id: 1, name: 'Tulle'}], ['enquetes_plus', {op: 'undo_source', source_id: ID.src}],
            ['ou_chercher_openarch', {id: ID.pierre, last: 'MAZAUD'}]]; // 🇳🇱🇧🇪 la recherche Open Archives : POST seulement (elle écrit l'historique et part en ligne)

        await t('bulle des diagrammes : vivants et fiches confidentielles jamais nommés, ni dates ni numéro', async () => {
            const r = await fetch(base + `api.php?action=diagram_bulle&ids=${ID.pere},${ID.homo},${ID.pierre},abc,0`, {headers: {Cookie: cookie}}).then(x => x.json());
            const by = Object.fromEntries(r.people.map(q => [q.ask, q]));
            assert.strictEqual(by[ID.pere].name, 'Fiche confidentielle'); assert.strictEqual(by[ID.pere].id, 0); assert.strictEqual(by[ID.pere].birth, null);
            assert.strictEqual(by[ID.homo].name, 'Personne vivante'); assert.strictEqual(by[ID.homo].birth, null);
            assert.strictEqual(by[ID.pierre].name, 'Pierre MAZAUD');
            assert.strictEqual(r.people.length, 3);
        });
        await t('CSRF : les écritures nouvelles sans jeton (ou avec un faux) sont refusées', async () => {
            for (const [a, b] of WRITES) {
                const r0 = await POST(a, b, {token: ''}); assert.ok(r0.status >= 400 && r0.status < 500, `${a}/${b.op || ''} sans jeton : ${r0.status}`);
                const r1 = await POST(a, b, {token: 'faux' + csrf.slice(4)}); assert.ok(r1.status >= 400 && r1.status < 500, `${a}/${b.op || ''} faux jeton : ${r1.status}`);
            }
            const perso = php(String.raw`echo json_encode(enqp_extras($pdo, ${ID.inv})['perso']);`);
            assert.ok(!perso || !perso.look, 'rien n’a été écrit');
        });
        await t('Open Archives : un GET sans jeton (page piégée, <img src>) est refusé — ni historique écrit, ni demande à openarchieven.nl', async () => {
            const hist = () => php(String.raw`try { echo json_encode((int) $pdo->query('SELECT count(*) FROM ouc_oa_searches')->fetchColumn() + (int) $pdo->query('SELECT count(*) FROM ouc_oa_cache')->fetchColumn()); } catch (Throwable $e) { echo json_encode(0); }`);
            const n0 = hist();
            for (const q of [`id=${ID.pierre}`, `id=${ID.pierre}&last=MAZAUD&fresh=1`]) {
                const r = await fetch(base + `api.php?action=ou_chercher_openarch&${q}`, {headers: {Cookie: cookie}});
                assert.strictEqual(r.status, 405, `GET ${q} : ${r.status}`);
                assert.match(String((await r.json()).error || ''), /POST/);
            }
            assert.strictEqual(hist(), n0, 'rien d’écrit');
        });
        await t('mode consultation : perso_save, cote_save, plan de la semaine, préciser un lieu, ↶ source → 423', async () => {
            const on = await POST('kiosk_enter', {password: 'audit-5678'}); assert.ok(on.status < 300, JSON.stringify(on));
            try {
                for (const [a, b] of WRITES) { const r = await POST(a, b); assert.strictEqual(r.status, 423, `${a}/${b.op || ''} : ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`); }
                const perso = php(String.raw`echo json_encode(enqp_extras($pdo, ${ID.inv})['perso']);`);
                assert.ok(!perso || !perso.look, 'rien n’a été écrit');
            } finally { await POST('kiosk_exit', {password: 'audit-5678'}); }
            assert.strictEqual((await fetch(base + 'api.php?action=kiosk_state').then(r => r.json())).on, false);
        });

        /* ═════════ 3. Écran ═════════ */
        if (!chromium) { console.log('— navigateur absent : partie écran sautée'); return; }
        browser = await chromium.launch();
        const ctx = await browser.newContext({viewport: {width: 1300, height: 900}});
        const outside = []; ctx.on('request', r => { if (!r.url().startsWith(base)) outside.push(r.url()); });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        const p = await ctx.newPage();
        const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_UI?.extLink && window.LCNDA_EXT?.enqPerso?.linkHtml && window.LCNDA_EXT?.toutSur?.plan, null, {timeout: 40000});

        await t('liens : « java⇥script: », « data: », espaces ou retours à la ligne → jamais un lien qui s’exécute', async () => {
            const r = await p.evaluate(() => {
                const bad = ['java\tscript:alert(1)', ' javascript:alert(1)', 'jav\nascript:alert(1)', '\u0001javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'JaVaScRiPt:alert(1)', 'vbscript:x'];
                const h = document.createElement('div'); document.body.appendChild(h);
                h.innerHTML = bad.map(u => window.LCNDA_UI.extLink(u, 'x')).join('') + bad.map(u => window.LCNDA_EXT.enqPerso.linkHtml(u, 'x')).join('') + window.LCNDA_EXT.enqPerso.linkHtml('https://www.geneanet.org/?utm_source=x', '')
                    + window.LCNDA_EXT.enqPerso.rich('[clic](javascript:alert(1)) et <img src=x onerror=window.__xss=1> **gras**');
                const hrefs = [...h.querySelectorAll('a')].map(a => a.getAttribute('href')); const imgs = h.querySelectorAll('img').length; h.remove();
                return {hrefs, imgs};
            });
            assert.strictEqual(r.imgs, 0);
            assert.ok(r.hrefs.every(x => x === '#' || /^https:\/\//.test(x)), r.hrefs.join(' | '));
            assert.ok(r.hrefs.includes('https://www.geneanet.org/'), 'un vrai lien reste (sans pistage)');
        });
        await t('« Ce qui le concerne » : aucune source en ligne sur la personne pour un vivant (ou probablement) ou une fiche confidentielle', async () => {
            const r = await p.evaluate(async ids => {
                const TS = window.LCNDA_EXT.toutSur, A = window.LCNDA_APP;
                const count = async id => { const d = await A.api('person', {id}); return TS.plan({person: d}).filter(x => x.group === 'person' && TS.isOnline(x.d)).length; };
                return {pierre: await count(ids.pierre), homo: await count(ids.homo), luc: await count(ids.luc), pere: await count(ids.pere)};
            }, ID);
            assert.strictEqual(r.homo, 0, 'vivant'); assert.strictEqual(r.luc, 0, 'probablement vivant'); assert.strictEqual(r.pere, 0, 'confidentiel');
            assert.ok(r.pierre > 0, 'une personne décédée garde ses sources en ligne (le garde-fou ne coupe pas tout)');
        });
        await t('aucune erreur JavaScript, aucune demande hors de l’app', async () => {
            assert.deepStrictEqual(errs, []);
            assert.deepStrictEqual(outside.filter(u => /evil|alert/.test(u)), []);
        });
    } finally {
        if (browser) await browser.close().catch(() => {});
        proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
        console.log(fails ? `\n${fails} échec(s), ${count} réussi(s)` : `\n${count} vérifications réussies`);
        process.exit(fails ? 1 : 0);
    }
})().catch(e => { console.error(e); process.exit(1); });
