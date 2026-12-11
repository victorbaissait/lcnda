#!/usr/bin/env node
/* 🧩 Les blocs de la fiche « en plus » (assets/js/heritage-blocs-personne-plus.js ; l'Éditeur de blocs : assets/js/heritage-more.js ;
 *  serveur : lib/heritage_more.php — colonnes color, builtin, privacy ; set_custom_block_flag ; champ « auto »).
 *  1. Serveur : un bloc de l'app (builtin) n'existe qu'une fois, sa clé est sur liste blanche, sa confidentialité ne descend jamais sous
 *     celle de départ ; couleur #hex seulement ; champ « 🤖 Calculé » : calcul sur liste blanche ;
 *     🧾 Papiers d'identité : jamais pour une personne vivante ni une fiche confidentielle (lecture, écriture, pose) ;
 *     ⚖️ Justice : seulement pour une personne décédée, jamais en consultation.
 *  2. Navigateur : « 🧩 Blocs en plus » sur la fiche : les 15 blocs se posent (↶ Annuler), les 5 doublons renvoient au bloc existant ;
 *     les champs s'enregistrent (sources ↗) ; les champs calculés (lieux, contexte avec sources ↗, chiffres, anniversaires + 🔔 rappel) ;
 *     ✎ Personnaliser : nom, icône, couleur, champs (ajouter, retirer, monter) ; ✕ Retirer (↶) ; vivant / confidentiel / consultation :
 *     rien ne se montre ; 390 px clair et sombre ; aucune erreur, aucun dialogue du navigateur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-blocs-personne-plus.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const KEYS = ['adresses', 'lieux', 'frise_contexte', 'loisirs', 'recettes', 'apparence', 'papiers', 'biens', 'ecrits', 'parrainages', 'fonctions', 'justice', 'a_verifier', 'chiffres', 'dates'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bpp-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(name,county,country,latitude,longitude) VALUES('Tulle','Corrèze','France',45.27,1.77),('Brive','Corrèze','France',45.16,1.53)");
$ins = function ($f, $l, $g, $st, $priv = 0) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)')->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $ins('Pierre', 'MAZAUD', 'male', 'deceased'), 'jeanne' => $ins('Jeanne', 'LACOMBE', 'female', 'deceased'), 'louis' => $ins('Louis', 'MAZAUD', 'male', 'deceased'),
  'marie' => $ins('Marie', 'DURAND', 'female', 'living'), 'jean' => $ins('Jean', 'DURAND', 'male', 'deceased', 1), 'paul' => $ins('Paul', 'VALOMBRE', 'male', 'unknown')];
$pdo->exec("INSERT INTO families(partner1_id,partner2_id) VALUES({$ids['pierre']},{$ids['jeanne']})"); $fam = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES($fam,{$ids['louis']})");
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES
  ('person',{$ids['pierre']},{$t('BIRT')},'12 mars 1850',1850,1),('person',{$ids['pierre']},{$t('DEAT')},'3 janvier 1920',1920,2),
  ('person',{$ids['louis']},{$t('BIRT')},'5 juin 1876',1876,1),('person',{$ids['jean']},{$t('BIRT')},'1 mai 1840',1840,1),('person',{$ids['paul']},{$t('BIRT')},'2 avril 1890',1890,1)");
$pdo->exec("INSERT INTO events(scope,family_id,event_type_id,date_text,year,place_id) VALUES('family',$fam,{$t('MARR')},'8 février 1875',1875,1)");
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : bloc de l’app sur liste blanche, une seule fois ; confidentialité jamais sous celle de départ ; couleur #hex ; calcul sur liste blanche', async () => {
        const out = JSON.parse(php(String.raw`
$f = [['key' => 'a', 'type' => 'auto', 'label' => 'Lieux', 'calc' => 'places'], ['key' => 'b', 'type' => 'auto', 'label' => 'Bidon', 'calc' => 'rm -rf'], ['key' => 'c', 'type' => 'text', 'label' => 'Note']];
$bad = save_custom_block_def($pdo, ['name' => 'Bidon', 'builtin' => 'pas_un_bloc', 'fields' => $f, 'color' => 'red']);
$pap = save_custom_block_def($pdo, ['name' => 'Papiers des MAZAUD', 'builtin' => 'papiers', 'privacy' => '', 'color' => '#ABCDEF', 'fields' => $f]);
$again = save_custom_block_def($pdo, ['name' => 'Papiers (deux)', 'builtin' => 'papiers', 'fields' => $f]);
$jus = save_custom_block_def($pdo, ['name' => 'Justice', 'builtin' => 'justice', 'privacy' => 'living', 'fields' => $f]);
$enq = save_custom_block_def($pdo, ['name' => 'Pour les enquêtes', 'builtin' => 'loisirs', 'targets' => ['enquete'], 'parts' => [['id' => 'p1', 'kind' => 'qa']]]);
// on renomme les papiers sans renvoyer builtin, privacy, color : ils restent
save_custom_block_def($pdo, ['id' => $pap['id'], 'name' => 'Papiers renommés', 'fields' => $f]);
$defs = array_column(custom_blocks_defs($pdo), null, 'id');
$o = ['bad' => [$defs[$bad['id']]['builtin'], $defs[$bad['id']]['color'], array_column($defs[$bad['id']]['fields'], 'calc')],
  'pap' => [$defs[$pap['id']]['builtin'], $defs[$pap['id']]['privacy'], $defs[$pap['id']]['color'], $defs[$pap['id']]['name']], 'again' => [$again['id'] === $pap['id'], !empty($again['existing'])],
  'jus' => $defs[$jus['id']]['privacy'], 'enq' => $defs[$enq['id']]['builtin'], 'count' => count($defs)];
foreach (custom_blocks_defs($pdo) as $d) { custom_block_def_erase($pdo, (int) $d['id']); }
echo json_encode($o, JSON_UNESCAPED_UNICODE);`));
        assert.strictEqual(out.bad[0], '', 'clé inconnue : pas un bloc de l’app'); assert.strictEqual(out.bad[1], '', 'couleur « red » refusée');
        assert.strictEqual(out.bad[2][0], 'places', 'calcul connu gardé'); assert.notStrictEqual(out.bad[2][1], 'rm -rf', 'calcul inconnu refusé');
        assert.deepStrictEqual(out.pap, ['papiers', 'living', '#abcdef', 'Papiers renommés'], 'papiers : « vivants exclus » même si on demande « partout » ; gardés au renommage');
        assert.deepStrictEqual(out.again, [true, true], 'pas deux fois le même bloc de l’app');
        assert.strictEqual(out.jus, 'deceased', 'justice : « décédés seulement » au moins');
        assert.strictEqual(out.enq, '', 'un bloc de l’app est pour les Personnes');
        assert.strictEqual(out.count, 4);
    });

    await t('serveur : 🧾 papiers jamais pour un vivant ni une fiche confidentielle ; ⚖️ justice seulement décédé, jamais en consultation', async () => {
        const code = String.raw`
$f = [['key' => 'num', 'type' => 'text', 'label' => 'Numéro']];
$pap = save_custom_block_def($pdo, ['name' => 'Papiers d’identité', 'builtin' => 'papiers', 'privacy' => 'living', 'fields' => $f])['id'];
$jus = save_custom_block_def($pdo, ['name' => 'Justice', 'builtin' => 'justice', 'privacy' => 'deceased', 'fields' => $f])['id'];
$try = function ($fn) { try { $fn(); return 'ok'; } catch (Throwable $e) { return $e->getMessage(); } };
$o = [];
foreach (['pierre' => ${ID.pierre}, 'marie' => ${ID.marie}, 'jean' => ${ID.jean}, 'paul' => ${ID.paul}] as $k => $pid) {
  $o[$k] = ['flagPap' => $try(fn() => set_custom_block_flag($pdo, ['person_id' => $pid, 'block_id' => $pap, 'on' => 1])),
    'flagJus' => $try(fn() => set_custom_block_flag($pdo, ['person_id' => $pid, 'block_id' => $jus, 'on' => 1])),
    'entryPap' => $try(fn() => save_custom_block_entry($pdo, ['block_id' => $pap, 'person_id' => $pid, 'data' => ['num' => 'N° 1234']])),
    'shown' => array_column(custom_blocks_for_person($pdo, $pid), 'builtin')];
}
// une ligne posée en douce dans la base pour Marie (vivante) : jamais rendue
$pdo->prepare('INSERT INTO custom_block_entries(block_id, person_id, data_json) VALUES(?,?,?)')->execute([$pap, ${ID.marie}, '{"num":"SECRET-MARIE"}']);
$o['leak'] = str_contains(json_encode(custom_blocks_for_person($pdo, ${ID.marie})), 'SECRET-MARIE');
echo json_encode($o, JSON_UNESCAPED_UNICODE);`;
        const out = JSON.parse(php(code));
        assert.deepStrictEqual([out.pierre.flagPap, out.pierre.flagJus, out.pierre.entryPap], ['ok', 'ok', 'ok'], 'Pierre, décédé : tout est permis');
        assert.ok(out.pierre.shown.includes('papiers') && out.pierre.shown.includes('justice'));
        for (const k of ['marie', 'jean']) {
            assert.match(out[k].flagPap, /pas permis/, `${k} : papiers refusés`); assert.match(out[k].flagJus, /pas permis/, `${k} : justice refusée`);
            assert.match(out[k].entryPap, /pas permis/, `${k} : rien ne s’écrit`); assert.deepStrictEqual(out[k].shown.filter(Boolean), [], `${k} : rien ne se lit`);
        }
        assert.strictEqual(out.leak, false, 'une ligne d’une personne vivante ne sort jamais');
        assert.strictEqual(out.paul.flagPap, 'ok', 'Paul (vivant ou non, on ne sait pas) : papiers permis');
        assert.match(out.paul.flagJus, /pas permis/, 'Paul : pas de décès connu, pas de justice');
        kioskOn(true);
        try {
            const k = JSON.parse(php(String.raw`echo json_encode(array_column(custom_blocks_for_person($pdo, ${ID.pierre}), 'builtin'));`));
            assert.ok(!k.includes('justice'), 'consultation : pas de justice'); assert.ok(k.includes('papiers'), 'consultation : papiers d’un décédé, oui');
        } finally { kioskOn(false); }
        php(String.raw`foreach (custom_blocks_defs($pdo) as $d) { custom_block_def_erase($pdo, (int) $d['id']); }`);
    });

    /* ═════════ 2. navigateur ═════════ */
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; }); // toute la fiche tout de suite (app-fiche-lazy.js)
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.bpp?.CATALOGUE && window.LCNDA_EXT?.personBlocks?.custom_blocks && window.LCNDA_EXT?.maintenance?.block_editor, null, {timeout: 30000});
        await p.goto(base); await ready();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const defs = async () => (await api('custom_blocks_defs')).blocks;
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(1200); };
        const openPerson = async id => { await closeDialogs(); await p.evaluate(i => { window.LCNDA_APP.state.currentPersonId = 0; window.LCNDA_APP.openPersonById(i); }, id);
            await p.waitForFunction(i => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === i && document.querySelector('.person-page'), id, {timeout: 20000}); await sleep(700); };
        const card = key => `#workspace section[data-cb-builtin="${key}"]`;

        // (« 🧩 Blocs en plus », la palette de la fiche, a été retirée à la demande : les 15 blocs se posent depuis « ＋ Ajouter un bloc »)
        const offered = () => p.evaluate(() => { const B = window.LCNDA_EXT.bpp, pr = window.LCNDA_APP.state.currentPerson?.person; return B.CATALOGUE.filter(c => B.allowed(c, pr)).map(c => c.key); });
        await t('plus de section « 🧩 Blocs en plus » sur la fiche ; les 15 blocs (et 5 doublons) restent proposés ; vivant / confidentiel : ni papiers ni justice', async () => {
            await openPerson(ID.pierre);
            assert.ok(!await p.$('[data-pblock="blocs_plus"], [data-bpp-palette]'), 'la section est retirée');
            assert.deepStrictEqual((await offered()).sort(), KEYS.slice().sort(), 'les 15 pour un décédé');
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_EXT.bpp.MERGED.map(m => m.to).sort()), ['awards', 'education', 'health', 'pets', 'reseau'], 'les doublons renvoient au bloc existant');
            await openPerson(ID.paul);
            const paul = await offered(); assert.ok(paul.includes('papiers') && !paul.includes('justice'), 'Paul (décès inconnu) : papiers oui, justice non');
            await openPerson(ID.marie);
            const marie = await offered(); assert.ok(!marie.includes('papiers') && !marie.includes('justice'), 'Marie (vivante) : ni papiers ni justice'); assert.strictEqual(marie.length, 13);
            await openPerson(ID.jean);
            const jean = await offered(); assert.ok(!jean.includes('papiers') && !jean.includes('justice'), 'Jean (confidentiel) : ni papiers ni justice');
        });

        await t('chacun des 15 blocs se pose sur la fiche (↶ Annuler), avec ses champs ; une seule définition par bloc', async () => {
            await openPerson(ID.pierre);
            // poser : la fiche se redessine après chaque bloc ; on attend la tuile « posé » du nouveau dessin (un clic sur l'ancien dessin ne fait rien)
            const put = async key => {
                for (let i = 0; i < 3; i++) {
                    await closeDialogs();
                    await p.evaluate(([pid, k]) => window.LCNDA_EXT.bpp.add(pid, k), [ID.pierre, key]);
                    const ok = await p.waitForFunction(s => document.querySelector(s), card(key), {timeout: 8000}).then(() => true, () => false);
                    if (ok) { await sleep(700); await closeDialogs(); return; }
                }
                throw new Error(`${key} : pas posé ; messages : ${await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' | '))}`);
            };
            for (const key of KEYS) {
                await put(key);
                if (key === 'adresses') {
                    await toastUndo('posé sur la fiche'); await p.waitForFunction(s => !document.querySelector(s), card(key), {timeout: 10000}); await sleep(700);
                    await put(key);
                }
            }
            const d = await defs(), cat = await p.evaluate(() => window.LCNDA_EXT.bpp.CATALOGUE.map(c => ({key: c.key, n: c.fields.length, privacy: c.privacy || ''})));
            for (const c of cat) {
                const x = d.filter(y => y.builtin === c.key); assert.strictEqual(x.length, 1, `${c.key} : une seule définition`);
                assert.strictEqual(x[0].fields.length, c.n, `${c.key} : tous ses champs`); assert.strictEqual(x[0].privacy, c.privacy, `${c.key} : confidentialité`);
                assert.deepStrictEqual(x[0].targets, ['person']); assert.strictEqual(x[0].display, 'flag');
            }
            const on = await p.evaluate(() => (window.LCNDA_APP.state.currentPerson?.heritage?.custom_blocks || []).filter(b => b.flagged).map(b => b.builtin).sort());
            assert.deepStrictEqual(on, KEYS.slice().sort(), 'tous posés sur la fiche de Pierre');
            assert.strictEqual(await p.$$eval('#workspace section[data-cb-builtin]', x => new Set(x.map(e => e.dataset.cbBuiltin)).size), 15, 'les 15 blocs sont sur la fiche');
        });

        await t('les champs s’enregistrent (sources ↗) ; une adresse apparaît dans « Lieux de sa vie »', async () => {
            await p.$eval(`${card('adresses')} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector('dialog[open] form', {timeout: 10000});
            const d = (await defs()).find(x => x.builtin === 'adresses'), F = l => d.fields.find(f => f.label === l).key;
            // le lieu : menu de choix (pastille) ; on pose le texte et les coordonnées comme le menu le ferait
            await p.waitForSelector(`dialog[open] [name="f_${F('Adresse')}"]`, {state: 'attached'});
            await p.evaluate(([k]) => { const f = document.querySelector(`dialog[open] [name="f_${k}"]`).form; f.querySelector(`[name="f_${k}"]`).value = 'Brive, rue des LACOMBE'; f.querySelector(`[name="f_${k}_lat"]`).value = '45.16'; f.querySelector(`[name="f_${k}_lon"]`).value = '1.53'; }, [F('Adresse')]);
            await p.fill(`dialog[open] [name="f_${F('Commune, quartier, lieu-dit')}"]`, 'Quartier VALOMBRE');
            await p.fill(`dialog[open] [name="f_${F('Du')}"]`, '1880');
            await p.selectOption(`dialog[open] [name="f_${F('Statut')}"]`, 'locataire');
            await p.fill(`dialog[open] [name="f_${F('Source (cote, registre, page)')}"]`, 'AD19, 6 M 412');
            await p.fill(`dialog[open] [name="f_${F('Source en ligne ↗')}"]`, 'https://archives.example.org/recensement-1881');
            await p.click('dialog[open] .modal-actions .button:not(.secondary), dialog[open] button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form'), null, {timeout: 10000});
            await p.waitForFunction(s => /Quartier VALOMBRE/.test(document.querySelector(s)?.textContent || ''), card('adresses'), {timeout: 15000});
            const b = (await p.evaluate(() => window.LCNDA_APP.state.currentPerson.heritage.custom_blocks)).find(x => x.builtin === 'adresses');
            const e = b.entries[0].data;
            assert.strictEqual(e[F('Commune, quartier, lieu-dit')], 'Quartier VALOMBRE'); assert.strictEqual(e[F('Statut')], 'locataire');
            assert.strictEqual(e[F('Adresse')].text, 'Brive, rue des LACOMBE'); assert.strictEqual(e[F('Source (cote, registre, page)')], 'AD19, 6 M 412');
            const link = await p.$eval(`${card('adresses')} a[href="https://archives.example.org/recensement-1881"]`, a => a.textContent);
            assert.match(link, /↗/, 'la source s’ouvre ↗');
            assert.match(await p.textContent(`${card('lieux')} .bpp-places`), /Brive, rue des LACOMBE/, 'les lieux de sa vie reprennent l’adresse');
            assert.match(await p.textContent(`${card('lieux')} .bpp-places`), /Tulle/, 'et les lieux des événements');
        });

        await t('champs calculés : chiffres, contexte (sources ↗), anniversaires et 🔔 rappel (↶), montants expliqués', async () => {
            const figs = await p.textContent(`${card('chiffres')} .bpp-figs`);
            assert.match(figs, /1850/); assert.match(figs, /25 ans/, 'âge au mariage (1875 − 1850)'); assert.match(figs, /70 ans/, 'âge au décès (1920 − 1850)');
            await p.waitForFunction(s => { const h = document.querySelector(`${s} [data-bpp-ctx]`); return h && h.dataset.done && !h.querySelector('.ui-spinner, .spinner') && h.textContent.trim().length > 10; }, card('frise_contexte'), {timeout: 20000});
            const ctxTxt = await p.textContent(`${card('frise_contexte')} [data-bpp-ctx]`);
            assert.match(ctxTxt, /1850|1875|1920/, 'sa vie y est');
            const world = await p.$$eval(`${card('frise_contexte')} .bpp-ctx-list li.is-world`, x => x.length);
            if (world) assert.ok(await p.$$eval(`${card('frise_contexte')} .bpp-ctx-list li.is-world a[href^="http"]`, x => x.length && x.every(a => /↗/.test(a.textContent) && a.target === '_blank')), 'chaque événement du monde a sa source ↗');
            const dts = await p.textContent(`${card('dates')} .bpp-dates`);
            assert.match(dts, /12 mars 1850/); assert.match(dts, /Prochain anniversaire/);
            const remCount = () => Number(php(String.raw`echo (int) $pdo->query("SELECT count(*) FROM standalone_reminders WHERE title LIKE '%Pierre MAZAUD%'")->fetchColumn();`));
            await p.$eval(`${card('dates')} [data-bpp-remind]`, b => b.click());
            await p.waitForFunction(() => /Rappel posé/.test([...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), null, {timeout: 10000});
            assert.strictEqual(remCount(), 1, 'un rappel ordinaire de l’app est posé');
            await toastUndo('Rappel posé');
            assert.strictEqual(remCount(), 0, '↶ le retire');
            // 💰 un montant écrit comme dans l'acte
            const bi = (await defs()).find(x => x.builtin === 'biens'), K = l => bi.fields.find(f => f.label === l).key;
            const r = await p.evaluate(async b => { try { return await window.LCNDA_APP.api('save_custom_block_entry', {}, {method: 'POST', body: b}); } catch (e) { return {error: e.message}; } },
                {block_id: bi.id, person_id: ID.pierre, data: {[K('Bien')]: 'Pré du moulin VALOMBRE', [K('Montant (tel qu’écrit)')]: '300 livres', [K('Date')]: '1780'}});
            assert.ok(!r.error, r.error);
            await openPerson(ID.pierre);
            assert.match(await p.textContent(card('biens')), /Pré du moulin VALOMBRE/);
            assert.ok(await p.$(`${card('biens')} [data-bpp-calc="amounts"]`), 'la case des montants expliqués');
        });

        await t('✎ Personnaliser : renommer, icône, couleur, ajouter / retirer / monter un champ ; le bloc reste un bloc de l’app', async () => {
            const before = (await defs()).find(x => x.builtin === 'loisirs');
            await p.$eval(`${card('loisirs')} [data-h-cb-custom]`, b => b.click());
            await p.waitForSelector('#workspace [data-bd=name]', {timeout: 15000}); await sleep(1200); // (l'éditeur fini de se dessiner)
            assert.strictEqual(await p.inputValue('#workspace [data-bd=name]'), before.name);
            await p.fill('#workspace [data-bd=name]', 'Passions de Pierre MAZAUD');
            await p.$eval('#workspace [data-bd=icon]', el => { el.value = '🎻'; el.dispatchEvent(new Event('input', {bubbles: true})); }); // (la case est derrière la grille d'icônes)
            await p.$eval('#workspace [data-be-color]', el => { el.value = '#cc3300'; el.dispatchEvent(new Event('input', {bubbles: true})); });
            assert.ok(await p.isChecked('#workspace [data-be-hascolor]'), 'choisir une couleur coche la case');
            const n0 = await p.$$eval('#workspace [data-be-i]', x => x.length);
            await p.$eval('#workspace [data-be-add="text"]', b => b.click()); await sleep(300);
            assert.strictEqual(await p.$$eval('#workspace [data-be-i]', x => x.length), n0 + 1, 'un champ en plus');
            const last = n0;
            await p.fill(`#workspace [data-be-i="${last}"] [data-be=label]`, 'Instrument'); await p.dispatchEvent(`#workspace [data-be-i="${last}"] [data-be=label]`, 'input'); await p.dispatchEvent(`#workspace [data-be-i="${last}"] [data-be=label]`, 'change'); await sleep(200);
            await p.$eval(`#workspace [data-be-i="${last}"] [data-be-up]`, b => b.click()); await sleep(300);
            await p.$eval('#workspace [data-be-i="0"] [data-be-del]', b => b.click()); await sleep(300);
            await p.$eval('#workspace [data-be-save]', b => b.click());
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'personnes' && document.querySelector('.person-page'), null, {timeout: 15000}); await sleep(900);
            const after = (await defs()).find(x => x.id === before.id);
            assert.strictEqual(after.name, 'Passions de Pierre MAZAUD'); assert.strictEqual(after.icon, '🎻'); assert.strictEqual(after.color, '#cc3300');
            assert.strictEqual(after.builtin, 'loisirs', 'toujours le bloc « Loisirs » (pas de doublon ensuite)');
            assert.strictEqual(after.fields.length, before.fields.length, '+1 −1');
            assert.ok(!after.fields.some(f => f.label === before.fields[0].label), 'le premier champ retiré');
            assert.strictEqual(after.fields[after.fields.length - 2].label, 'Instrument', 'monté d’un cran');
            await p.waitForSelector(`${card('loisirs')}[data-cb-color]`, {timeout: 15000});
            assert.match(await p.textContent(`${card('loisirs')} h3`), /🎻 Passions de Pierre MAZAUD/);
            assert.match(await p.getAttribute(card('loisirs'), 'style'), /--cb-color:\s*#cc3300/);
            // 🔒 papiers : « partout » n'est pas permis
            await p.$eval(`${card('papiers')} [data-h-cb-custom]`, b => b.click()); await p.waitForSelector('#workspace [data-be-privacy]', {timeout: 15000});
            assert.strictEqual(await p.inputValue('#workspace [data-be-privacy]'), 'living');
            assert.ok(await p.$eval('#workspace [data-be-privacy] option[value=""]', o => o.disabled), 'papiers : « partout » grisé');
            await p.$eval('#workspace [data-be-cancel]', b => b.click());
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'personnes', null, {timeout: 15000}); await sleep(600);
        });

        await t('✕ Retirer un bloc posé (vide) : tout de suite, ↶ le remet', async () => {
            await openPerson(ID.pierre);
            const rm = `${card('recettes')} [data-bpp-remove]`;
            await p.waitForSelector(rm, {timeout: 10000}); await p.$eval(rm, b => b.click());
            await p.waitForFunction(s => !document.querySelector(s), card('recettes'), {timeout: 10000});
            await toastUndo('retiré de la fiche');
            await p.waitForSelector(card('recettes'), {timeout: 10000});
        });

        await t('consultation : ni justice, ni ✎ ; les papiers d’un décédé se lisent', async () => {
            kioskOn(true);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.bpp, null, {timeout: 30000});
                await openPerson(ID.pierre);
                await p.waitForSelector(card('papiers'), {timeout: 15000});
                assert.ok(!await p.$(card('justice')), 'pas de justice en consultation');
                assert.ok(!await p.$('[data-h-cb-custom], [data-bpp-remove]'), 'rien à modifier');
            } finally { kioskOn(false); }
            await p.reload(); await ready();
        });

        await t('une fiche devenue confidentielle : papiers et justice disparaissent (écran) ; le recueil ne les montre pas non plus', async () => {
            php(String.raw`$pdo->exec('UPDATE persons SET is_private=1 WHERE id=${ID.pierre}');`);
            try {
                await p.reload(); await ready(); // (les lectures gardées par l'écran repartent : le changement a été fait derrière son dos)
                await openPerson(ID.pierre);
                await p.waitForSelector(card('loisirs'), {timeout: 15000});
                assert.ok(!await p.$(card('papiers')) && !await p.$(card('justice')), 'masqués');
                const shown = JSON.parse(php(String.raw`echo json_encode(array_column(custom_blocks_for_person($pdo, ${ID.pierre}), 'builtin'));`));
                assert.ok(!shown.includes('papiers') && !shown.includes('justice'), 'le serveur ne les rend plus (exports, recueils, invités)');
            } finally { php(String.raw`$pdo->exec('UPDATE persons SET is_private=0 WHERE id=${ID.pierre}');`); }
        });

        await t('390 px, clair et sombre : la fiche et ses blocs ne débordent pas', async () => {
            await ctx.close(); // (une seule page lourde à la fois : le navigateur de test tient mieux)
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                await c2.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.bpp, null, {timeout: 30000});
                await q.evaluate(([th, i]) => { // le vrai thème de l'app (couleurs des cartes comprises), pas seulement l'attribut
                    if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); }
                    window.LCNDA_APP.openPersonById(i); }, [theme, ID.pierre]);
                await q.waitForSelector('#workspace section[data-cb-builtin="lieux"]', {state: 'attached', timeout: 20000}); await sleep(500);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); // les sections pliées sur un téléphone
                await q.waitForSelector('#workspace section[data-cb-builtin="lieux"]', {timeout: 20000});
                await sleep(1500);
                const over = await q.evaluate(() => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll('#workspace .h-cb-card *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.bpp-ctx-list, .leaflet-container, .h-mini-map, .bpp-map, .person-map-stage'); }).slice(0, 5).map(e => e.className || e.tagName)}));
                assert.ok(over.doc <= 1 && !over.bad.length, `${theme} : débordement ${JSON.stringify(over)}`);
                if (theme === 'dark') {
                    assert.strictEqual(await q.evaluate(() => document.documentElement.dataset.theme), 'dark', 'le thème sombre est bien appliqué');
                    // (la palette « Blocs en plus » est retirée : on vérifie que le texte d'un bloc posé se lit sur son fond)
                    const ratio = await q.$eval('#workspace .h-cb-card .card-head h3', e => {
                        const rgb = c => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number), lum = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
                        let bgEl = e, bg = 'rgba(0, 0, 0, 0)'; while (bgEl && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
                        const a = lum(getComputedStyle(e).color), b = lum(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); });
                    assert.ok(ratio >= 4.5, `sombre : le titre d'un bloc posé se lit (contraste ${ratio.toFixed(2)})`);
                }
                await c2.close();
            }
        });

        await t('aucune erreur JavaScript, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTous les essais passent.');
    process.exit(fails ? 1 : 0);
})();
