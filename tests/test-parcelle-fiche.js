#!/usr/bin/env node
'use strict';
/* 👤 🗺 Relier une parcelle du cadastre à une personne (assets/js/heritage-cadastre-relier.js, lib/cadastre.php).
 *   node tests/test-parcelle-fiche.js            tout (PARCELLE_SHOTS=dossier : captures ; PARCELLE_NODE=1 : sans navigateur)
 *  1. Node : « AB 185 », « ab185 », « 0185 »… → section et numéro ;
 *  2. serveur (base neuve, réponses IGN enregistrées) : numéro sans section (API Carto, puis WFS en secours), relier (créée si elle
 *     manque, jamais en double, ni la parcelle ni le lien), « ↶ Annuler » (la parcelle part seulement si ce geste l'a créée et que rien
 *     n'y a été ajouté), invités : personnes vivantes et confidentielles jamais données, aucune recherche en ligne ;
 *  3. navigateur : fiche (＋ Ajouter un bloc, fenêtre, liste, carte), Carte (bulle), option de la ligne en pointillé, consultation,
 *     390 et 1280 px, clair et sombre, anglais.  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE. */
process.env.GENEALOGY_SKIP_REFERENCE = '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const {parseRef} = require('../assets/js/heritage-cadastre-relier.js');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-parcelle-'));
const SHOTS = process.env.PARCELLE_SHOTS || '';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

/* ═════ 1. la référence écrite ═════ */
for (const [t, w] of [['AB 185', ['AB', '185']], ['ab185', ['AB', '185']], ['0185', ['', '185']], ['185', ['', '185']], ['B 12', ['B', '12']], ['0A 0012', ['0A', '12']], ['Section AB n° 185', ['AB', '185']], ['12/45', ['12', '45']], ['NO 7', ['NO', '7']]]) {
    const r = parseRef(t); eq([r?.section, r?.numero], w, t);
}
for (const t of ['', 'AB', '0', 'AB 0', '12345', '<b>x</b>', 'ABC 12']) eq(parseRef(t), null, `« ${t} » n’est pas une référence`);

/* ═════ réponses IGN simulées ═════ */
const FIX0 = path.join(__dirname, 'fixtures', 'cadastre'), FIX = path.join(dir, 'fix');
fs.cpSync(FIX0, FIX, {recursive: true});
const feat = (sec, num, k, prefixe = '000') => ({type: 'Feature', properties: {idu: `19272${prefixe}${sec}${num}`, code_insee: '19272', com_abs: prefixe, section: sec, numero: num, nom_com: 'Tulle', contenance: 2860 + k},
    geometry: {type: 'MultiPolygon', coordinates: [[[[1.77 + k / 500, 45.265], [1.771 + k / 500, 45.265], [1.771 + k / 500, 45.266], [1.77 + k / 500, 45.266], [1.77 + k / 500, 45.265]]]]}});
const extra = [];
const fix = (match, feats, status = 200) => { const file = `p${extra.length}.json`; if (feats) fs.writeFileSync(path.join(FIX, file), JSON.stringify({type: 'FeatureCollection', features: feats})); extra.push({match, file, status}); };
fix('cadastre/parcelle?code_insee=19272&numero=0185', [feat('0B', '0185', 3), feat('AB', '0185', 0)]);
fix('cadastre/parcelle?code_insee=19272&numero=0151', [feat('AB', '0151', 1)]);
fix('cadastre/parcelle?code_insee=19272&numero=0999', []);
fix('cadastre/parcelle?code_insee=19272&numero=0007', null, 500);
fix("CQL_FILTER=code_insee='19272' AND numero='0007'", [feat('ZC', '0007', 5)]);
fix('cadastre/parcelle?code_insee=19272&section=AB&numero=0185', [feat('AB', '0185', 0)]);
fix('cadastre/parcelle?code_insee=19272&section=AB&numero=0151', [feat('AB', '0151', 1)]);
fs.writeFileSync(path.join(FIX, 'index.json'), JSON.stringify([...extra, ...JSON.parse(fs.readFileSync(path.join(FIX0, 'index.json'), 'utf8'))]));

const phpPath = findPhp([devBundledPhp()]) || 'php';
const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), LCNDA_CADASTRE_FIXTURES: FIX, PHP_CLI_SERVER_WORKERS: '4'};
fs.mkdirSync(path.join(dir, 'media'));
const php = code => {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    return JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
};

/* ═════ 2. serveur ═════ */
const o = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; require 'tests/api_functions.php'; require_once 'lib/picker.php';
$pdo = db(); $o = [];
$try = static function (callable $f) { try { return ['ok' => $f()]; } catch (Throwable $e) { return ['err' => $e->getMessage()]; } };
$ins = static function ($f, $l, $g, $st, $priv = 0) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)')->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$paul = $ins('Paul', 'Mazaud', 'male', 'deceased'); $jeanne = $ins('Jeanne', 'Lacombe', 'female', 'deceased'); $antoine = $ins('Antoine', 'Durand', 'male', 'living'); $louis = $ins('Louis', 'Valombre', 'male', 'deceased', 1);
$pdo->exec("INSERT INTO places(name,county,country,admin4_code,latitude,longitude) VALUES('Tulle','Corrèze','France','19272',45.2658,1.7723)"); $tulle = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,country) VALUES('Genève','Suisse')"); $gen = (int) $pdo->lastInsertId();
$ty = static fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$ev = static function ($p, $t, $pl, $y) use ($pdo, $ty) { $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,place_id,date_text,year) VALUES("person",?,?,?,?,?)')->execute([$p, $ty($t), $pl, (string) $y, $y]); return (int) $pdo->lastInsertId(); };
$ev($paul, 'BIRT', $tulle, 1850); $ev($paul, 'RESI', $gen, 1880); $evLiving = $ev($antoine, 'RESI', $tulle, 1990); $evDead = $ev($jeanne, 'RESI', $tulle, 1890);
$o['ids'] = compact('paul', 'jeanne', 'antoine', 'louis', 'tulle'); require_once 'lib/shortcuts.php'; set_start_person($pdo, ['person_id' => $paul]);
$look = static fn($q) => cadastre_lookup($pdo, ['mode' => 'ref', 'insee' => '19272'] + $q);
$a = $look(['numero' => '185']); $o['nosec'] = [$a['source'], array_column($a['parcels'], 'title'), $a['parcels'][0]['geometry'] !== null, isset($a['more'])];
$w = $look(['numero' => '7']); $o['nosec_wfs'] = [$w['source'], array_column($w['parcels'], 'idu')];
$o['nosec_bad'] = [$try(fn() => $look([])), $try(fn() => $look(['section' => '<b>', 'numero' => '185']))];
$P = $look(['section' => 'AB', 'numero' => '185'])['parcels'][0]; $body = ['person_id' => $paul, 'parcel' => $P + ['commune_name' => $P['commune']], 'role' => 'propriétaire', 'from' => '1887', 'to' => ''];
$count = static fn() => [(int) $pdo->query('SELECT count(*) FROM cadastre_parcels')->fetchColumn(), (int) $pdo->query('SELECT count(*) FROM cadastre_parcel_links')->fetchColumn()];
$r1 = cadastre_attach($pdo, $body); $o['new'] = [$r1['created'], $r1['already'], $r1['title'], $r1['person'], $count()];
$g = cadastre_get($pdo, $r1['parcel_id']); $o['new_link'] = [$g['links'][0]['primary'], $g['links'][0]['role'], $g['links'][0]['from'], $g['parcel']['surface_m2'], $g['parcel']['geometry'] !== null, $g['parcel']['commune']];
$r2 = cadastre_attach($pdo, $body); $o['again'] = [$r2['created'], $r2['already'], $count()];
$r3 = cadastre_attach($pdo, ['person_id' => $jeanne, 'role' => 'fermier'] + $body); $o['second'] = [$r3['created'], $r3['parcel_id'] === $r1['parcel_id'], $count(), cadastre_get($pdo, $r1['parcel_id'])['links'][1]['primary']];
$o['mark'] = $look(['numero' => '185'])['parcels'][1]['existing_id'] === $r1['parcel_id'];
// ↶ de la première : l'autre personne y est maintenant, la parcelle reste ; puis ↶ de la seconde : elle ne l'avait pas créée
$o['undo_kept'] = [cadastre_detach($pdo, ['parcel_id' => $r1['parcel_id'], 'person_id' => $paul, 'created' => true, 'updated_at' => $r1['updated_at']]), $count()];
$o['undo_second'] = [cadastre_detach($pdo, ['parcel_id' => $r3['parcel_id'], 'person_id' => $jeanne, 'created' => false]), $count()];
$pdo->exec('DELETE FROM cadastre_parcels');
$r4 = cadastre_attach($pdo, $body); $o['undo_created'] = [cadastre_detach($pdo, ['parcel_id' => $r4['parcel_id'], 'person_id' => $paul, 'created' => true, 'updated_at' => $r4['updated_at']]), $count()];
$r5 = cadastre_attach($pdo, $body); $pdo->exec("UPDATE cadastre_parcels SET notes='mon mot'"); $o['undo_edited'] = [cadastre_detach($pdo, ['parcel_id' => $r5['parcel_id'], 'person_id' => $paul, 'created' => true, 'updated_at' => $r5['updated_at']]), $count()];
$pdo->exec('DELETE FROM cadastre_parcels');
// une parcelle notée à la main, sans code de commune : la même, pas une deuxième
$m = save_cadastre_parcel($pdo, ['commune_name' => 'tulle', 'section' => 'AB', 'numero' => '185']); $r6 = cadastre_attach($pdo, $body); $o['manual'] = [$r6['parcel_id'] === $m['id'], $r6['created'], $count()];
$o['bad'] = [$try(fn() => cadastre_attach($pdo, ['person_id' => 9999] + $body)), $try(fn() => cadastre_attach($pdo, ['person_id' => $paul, 'parcel' => ['section' => 'AB']])), $try(fn() => cadastre_attach($pdo, ['person_id' => $paul, 'parcel_id' => 9999])), $count()];
// invités
$id = $r6['parcel_id'];
foreach ([$antoine, $louis, $jeanne] as $x) { cadastre_link($pdo, ['parcel_id' => $id, 'kind' => 'person', 'id' => $x, 'role' => 'propriétaire', 'on' => true]); }
foreach ([$evLiving, $evDead] as $x) { cadastre_link($pdo, ['parcel_id' => $id, 'kind' => 'event', 'id' => $x, 'on' => true]); }
$pdo->exec("INSERT INTO media(title,filename,media_type) VALUES('Portrait d’Antoine DURAND','a.jpg','image')"); $med = (int) $pdo->lastInsertId(); $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES($med,'person',$antoine)");
cadastre_link($pdo, ['parcel_id' => $id, 'kind' => 'media', 'id' => $med, 'on' => true]);
$pdo->exec("UPDATE cadastre_parcels SET notes='vendue par Antoine DURAND', commune_place_id=$tulle");
$see = static fn() => ['list' => cadastre_list($pdo, []), 'get' => cadastre_get($pdo, $id), 'for' => cadastre_for($pdo, 'person', $paul), 'place' => cadastre_for($pdo, 'place', $tulle), 'fiche' => heritage_person_data($pdo, $paul)['parcels']];
$txt = static fn($v) => json_encode($v, JSON_UNESCAPED_UNICODE);
$o['owner_sees'] = array_map(static fn($v) => [str_contains($txt($v), 'DURAND'), str_contains($txt($v), 'VALOMBRE')], $see());
file_put_contents(kiosk_path(), json_encode(['hash' => password_hash('secret1', PASSWORD_DEFAULT), 'since' => 'x']));
$o['guest_sees'] = array_map(static fn($v) => [str_contains($txt($v), 'DURAND'), str_contains($txt($v), 'VALOMBRE'), str_contains($txt($v), 'MAZAUD'), str_contains($txt($v), 'LACOMBE')], $see());
$o['guest_count'] = cadastre_list($pdo, [])['items'][0]['counts'];
$o['guest_hidden'] = [cadastre_for($pdo, 'person', $antoine), cadastre_for($pdo, 'person', $louis), heritage_person_data($pdo, $antoine)['parcels']];
$o['guest_net'] = [$try(fn() => $look(['numero' => '185'])), $try(fn() => cadastre_lookup($pdo, ['mode' => 'point', 'lat' => 45.2681, 'lon' => 1.7722])), $try(fn() => cadastre_lookup($pdo, ['mode' => 'sections', 'insee' => '19272'])), cadastre_address(45.2, 1.7), $try(fn() => cadastre_dvf($pdo, ['idu' => '19272000AB0100']))];
$o['guest_write'] = [kiosk_blocks('cadastre_attach', true), kiosk_blocks('cadastre_detach', true)];
unlink(kiosk_path());
$pdo->exec('DELETE FROM cadastre_parcel_links'); $pdo->exec('DELETE FROM cadastre_parcels');
echo json_encode($o, JSON_UNESCAPED_UNICODE);`);
eq(o.nosec, ['apicarto', ['Section B n° 185', 'Section AB n° 185'], true, false], 'numéro sans section : les deux parcelles, avec leur contour');
eq(o.nosec_wfs, ['wfs', ['19272000ZC0007']], 'numéro sans section : WFS en secours');
ok(/section/.test(o.nosec_bad[0].err) && /section/.test(o.nosec_bad[1].err), 'ni section ni numéro, section forgée : message clair');
eq(o.new, [true, false, 'Section AB n° 185', 'Paul MAZAUD', [1, 1]], 'relier : la parcelle est créée');
eq(o.new_link, [true, 'propriétaire', '1887', 2860, true, 'Tulle'], 'propriétaire (★), date, surface, contour, commune');
eq(o.again, [false, true, [1, 1]], 'deux fois le même geste : ni parcelle ni lien en double');
eq(o.second, [false, true, [1, 2], false], 'une autre personne : la même parcelle ; un fermier n’est pas ★');
ok(o.mark, 'la recherche dit « déjà dans ta liste »');
eq(o.undo_kept, [{removed: true, parcel_deleted: false}, [1, 1]], '↶ : une autre personne y est reliée, la parcelle reste');
eq(o.undo_second, [{removed: true, parcel_deleted: false}, [1, 0]], '↶ : la parcelle existait avant, elle reste');
eq(o.undo_created, [{removed: true, parcel_deleted: true}, [0, 0]], '↶ : créée par ce geste, elle part');
eq(o.undo_edited, [{removed: true, parcel_deleted: false}, [1, 0]], '↶ : des notes ajoutées depuis, elle reste');
eq(o.manual, [true, false, [1, 1]], 'une parcelle notée à la main (sans code de commune) est reprise');
ok(o.bad.slice(0, 3).every(x => x.err) && o.bad[3][0] === 1, 'fiche absente, parcelle incomplète ou absente : refusées, rien de créé');
Object.entries(o.owner_sees).forEach(([k, v]) => eq(v, [true, true], `propriétaire de l’app : voit tout (${k})`));
Object.entries(o.guest_sees).forEach(([k, v]) => eq(v, [false, false, true, true], `invité : ni vivant ni confidentiel (${k})`));
eq([o.guest_count.person, o.guest_count.event, o.guest_count.media], [2, 1, 0], 'invité : ils ne sont pas comptés non plus');
eq(o.guest_hidden, [[], [], []], 'invité : les parcelles d’une personne vivante ou confidentielle ne sont pas données');
ok([0, 1, 2, 4].every(i => /consultation|n’ont pas pu/.test(o.guest_net[i].err || '')) && o.guest_net[3] === '', 'invité : aucune recherche en ligne ' + JSON.stringify(o.guest_net));
eq(o.guest_write, [true, true], 'invité : aucune écriture');
console.log(`  ✓ Node et serveur : ${n} vérifications`);

/* ═════ 3. navigateur : une seule page pour tout, chaque étape note ses échecs et la suite continue (tests/inc-parcelle-nav.js) ═════ */
(async () => {
    let pw = null; if (!process.env.PARCELLE_NODE) for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!pw) { console.log('  – navigateur : sauté'); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`, {paul, jeanne, antoine} = o.ids;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const {t, page, step, ok, eq, fits, done, BLOCK: PB} = await require('./inc-parcelle-nav')({pw, base, shots: SHOTS, from: n, bye: () => { proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }});
        const dlg = {locator: q => page.locator('dialog.cadr-dlg').locator(q), count: () => page.locator('dialog.cadr-dlg').count()};
        const parcels = async () => (await t.api('cadastre_parcels', {}, true)).r.items, empty = async () => { for (const x of await parcels()) await t.api('delete_cadastre_parcel', {id: x.id}); };
        const undo = async (name = '↶ Annuler') => { await page.getByRole('button', {name}).last().click(); await page.waitForTimeout(1300); await t.calm(); };
        const addBlock = async () => { await page.click('[data-fbd-add-open]'); await page.waitForSelector('dialog[open] [data-fbd-pick="cad:parcels"]'); }, pick = async () => { await page.click('[data-fbd-pick="cad:parcels"]'); await page.waitForSelector('dialog[open] .cadr'); await page.waitForTimeout(500); await t.calm(); };

        /* — la fiche puis la carte : tout le chemin à 1280 px clair et à 390 px sombre, les fenêtres aux deux autres — */
        for (const [w, dark, full] of [[1280, false, true], [390, false, false], [390, true, true], [1280, true, false]]) { t.as(w, dark); await step(full ? 'le chemin' : 'les fenêtres', async () => {
            await t.shut(); await empty(); await t.sheet(jeanne); await t.sheet(paul);
            eq(await page.locator(`${PB}, .cadr-line`).count(), 0, 'fiche sans parcelle : ni bloc, ni ligne (option éteinte au départ)');
            // ＋ Ajouter un bloc → la fenêtre
            await addBlock(); eq(await page.locator('[data-blk-lib-grp="unused"] [data-fbd-pick="cad:parcels"]').count(), 1, 'sous « Pas encore utilisés »'); await pick();
            ok(/Tulle/.test(await dlg.locator('[data-cadr-com]').innerText()), 'commune proposée d’avance (Genève n’est pas en France : Tulle, la naissance)');
            ok(/Genève/.test(await dlg.locator('.cadr-chips').innerText()), 'l’autre lieu reste proposé');
            await fits('dialog.cadr-dlg', 'fenêtre vide');
            await dlg.locator('[data-cadr-ref]').fill('0185'); await dlg.locator('.cadr-hit').nth(1).waitFor();
            ok(/2 parcelles portent ce numéro/.test(await dlg.locator('[data-cadr-hits]').innerText()), 'sans section : une liste à choisir');
            await fits('dialog.cadr-dlg', 'fenêtre, liste'); await t.shot('fenetre-liste');
            await dlg.locator('[data-cadr-ref]').fill('999'); await page.waitForFunction(() => /Aucune parcelle avec ce numéro/.test(document.querySelector('[data-cadr-hits]')?.textContent || ''));
            await dlg.locator('[data-cadr-ref]').fill('ab185'); await page.waitForFunction(() => document.querySelectorAll('.cadr-hit').length === 1);
            ok(/Section AB n° 185/.test(await dlg.locator('.cadr-hit').innerText()) && /2\s860\sm²/.test(await dlg.locator('.cadr-hit').innerText()) && await dlg.locator('.cadr-hit svg path').count() === 1, '« ab185 » : la parcelle, sa forme, sa surface');
            eq((await parcels()).length, 0, 'rien n’est relié ni créé sans le clic');
            await dlg.locator('[data-cadr-ref]').press('Enter'); await page.waitForTimeout(500); eq(await dlg.count(), 1, 'Entrée cherche, elle ne ferme pas la fenêtre');
            await dlg.locator('.cadr-more').evaluate(d => { if (!d.open) d.querySelector('summary').click(); }); await dlg.locator('[data-cadr-from]').fill('1887'); await t.calm(); await fits('dialog.cadr-dlg', 'fenêtre remplie'); await t.shot('fenetre');
            await dlg.locator('[data-cadr-put]').click(); await page.waitForSelector(PB); await t.bring();
            const txt = await page.innerText(PB);
            ok(/Propriétaire de…/.test(txt) && /Section AB n° 185 · Tulle/.test(txt) && /depuis 1887/.test(txt), 'le bloc est sur la fiche ' + txt);
            eq(await page.locator(`${PB} [data-cadr-add]`).count(), 1, 'bloc rempli : « ＋ Ajouter »'); await fits(PB, 'bloc'); await t.shot('bloc');
            if (full) {
                await undo(); eq([(await parcels()).length, await page.locator(PB).count()], [0, 0], '« ↶ Annuler » : ni lien ni parcelle');
                await undo('↷ Rétablir'); eq([(await parcels()).length, await page.locator(PB).count()], [1, 1], '« ↷ Rétablir »'); await t.bring();
            }
            // « ＋ Ajouter » du bloc : déjà sur sa fiche ; puis la carte, personne déjà choisie
            await page.click(`${PB} [data-cadr-add]`); await page.waitForSelector('dialog.cadr-dlg'); await page.waitForTimeout(500); await t.calm();
            await dlg.locator('[data-cadr-ref]').fill('AB 185'); await page.waitForSelector('.cadr-hit');
            ok(/Déjà sur sa fiche/.test(await dlg.locator('.cadr-hit').innerText()) && !(await dlg.locator('[data-cadr-put]').count()), 'déjà reliée : pas de second bouton');
            await dlg.locator('[data-cadr-map]').click(); await page.waitForSelector('.cadr-for'); await page.waitForTimeout(1200);
            eq([/Paul Mazaud/i.test(await page.innerText('.cadr-for')), await page.locator('[data-cad-pick][aria-pressed="true"]').count()], [true, 1], 'Carte : la personne est déjà choisie, le clic prêt');
            const clickMap = async (dx, dy) => { await page.evaluate(() => document.querySelector('#map-stage').scrollIntoView({block: 'center'})); await t.calm(); const st = await page.locator('#map-stage').boundingBox(); await page.mouse.click(st.x + st.width / 2 + dx, st.y + st.height / 2 + dy); await page.waitForSelector('.cad-pop .cad-pop-act', {state: 'attached'}); await t.calm(); };
            await clickMap(20, 15); await page.waitForSelector('.cad-pop [data-cadr-p]');
            eq(await page.locator('[data-cadr-p][aria-pressed="true"]').getAttribute('data-cadr-p'), String(paul), 'bulle : Paul, coché');
            const people = await page.locator('[data-cadr-p]').allInnerTexts();
            ok(/Sosa 1/.test(people[0]) && people.some(x => /Jeanne LACOMBE/.test(x)), 'Sosa 1 en premier, puis les fiches ouvertes récemment ' + JSON.stringify(people));
            await fits('.cad-pop', 'bulle');
            ok(await page.evaluate(() => { const p = document.querySelector('.cad-pop').getBoundingClientRect(), s = document.querySelector('#map-stage').getBoundingClientRect(); return p.top >= s.top - 1 && p.bottom <= s.bottom + 1; }), 'la bulle reste dans la carte'); await t.shot('bulle');
            if (!full) return t.clean();
            await page.locator('[data-cadr-link]').click(); await page.waitForSelector('.cadr-ok');
            eq([(await parcels()).length, await page.locator('.cadr-for').count()], [2, 0], 'reliée depuis la carte ; le bandeau part');
            // la même bulle (déjà dans la liste) : une autre personne par la recherche, rôle et dates
            await page.locator('.cad-pop-x').click(); if (!(await page.locator('[data-cad-pick][aria-pressed="true"]').count())) await page.click('[data-cad-pick]');
            await clickMap(20, 15); await page.click('[data-cadr-who]'); await page.waitForSelector('[data-cadr-p]');
            eq(await page.locator('.cad-pop [data-cad-popopen]').count(), 1, 'déjà dans la liste : « ↗ Ouvrir ma fiche » reste');
            await page.locator('.cadr-who .pk-input').fill('Durand'); await page.locator('.cadr-who .pk-row').first().waitFor(); await page.locator('.cadr-who .pk-row').first().click(); await page.waitForTimeout(300);
            await page.locator('[data-cadr-role]').selectOption('fermier'); await page.locator('[data-cadr-to]').fill('1990'); await fits('.cad-pop', 'bulle, une autre personne'); await t.shot('bulle-autre'); await page.locator('[data-cadr-link]').click(); await page.waitForSelector('.cadr-ok');
            let ls = (await parcels()).find(x => x.numero === '0233').people;
            eq([(await parcels()).length, ls.map(x => [x.id, x.role, x.to])], [2, [[paul, 'propriétaire', ''], [antoine, 'fermier', '1990']]], 'une autre personne sur la même parcelle, avec son rôle');
            await undo(); ls = (await parcels()).find(x => x.numero === '0233')?.people; eq(ls?.map(x => x.id), [paul], '« ↶ Annuler » sur la carte : seul ce lien part');
            // 🔗 Prendre dans ma liste, pour Jeanne
            await t.sheet(jeanne); await addBlock(); await pick();
            await dlg.locator('[data-cadr-list]').click(); await dlg.locator('[data-cadr-listbox] .pk-input').fill('ab 185'); await dlg.locator('[data-cadr-listbox] .pk-row').first().waitFor(); await dlg.locator('[data-cadr-listbox] .pk-row').first().click();
            await page.waitForSelector(PB); eq((await parcels()).length, 2, '« 🔗 Prendre dans ma liste » : reliée, pas recréée'); t.clean();
        }); }

        // le bloc caché : il revient avec la parcelle, « ↶ Annuler » le recache
        t.as(); await step('bloc caché', async () => {
            await t.shut(); await empty();
            await page.evaluate(() => { const s = window.LCNDA_APP.personBlockSettings(0, 'human'); s.hidden = [...new Set([...s.hidden, 'parcels'])]; window.LCNDA_APP.savePersonBlockSettings(s, 0, 'human'); });
            const hidden = () => page.evaluate(() => window.LCNDA_APP.personBlockSettings(0, 'human').hidden.includes('parcels'));
            await t.sheet(paul); await addBlock(); eq(await page.locator('[data-fbd-pick="k:parcels"]').count(), 0, 'caché et vide : une seule carte'); await pick();
            await page.fill('[data-cadr-ref]', 'AB151'); await page.click('[data-cadr-put]'); await page.waitForSelector(PB); ok(!(await hidden()), 'le bloc caché est remis');
            await undo(); ok(await hidden(), '« ↶ Annuler » le recache');
            await page.evaluate(() => { const s = window.LCNDA_APP.personBlockSettings(0, 'human'); s.hidden = s.hidden.filter(k => k !== 'parcels'); window.LCNDA_APP.savePersonBlockSettings(s, 0, 'human'); });
        });

        // l'option, dans les réglages des fiches : la ligne en pointillé
        await step('l’interrupteur', async () => { await t.shut(); await empty(); await page.evaluate(() => window.LCNDA_SECTIONS.openSheetsPage('fsec-cfg')); await page.waitForSelector('[data-fsec-opt-check="cadLine"]', {state: 'attached'});
            await page.evaluate(() => { const c = document.querySelector('[data-fsec-opt-check="cadLine"]'); if (!c.checked) c.click(); }); ok(await page.evaluate(() => window.LCNDA_SECTIONS.opts().cadLine === true), 'l’option se règle et se garde'); });
        for (const [w, dark] of [[1280, false], [390, true]]) { t.as(w, dark); await step('la ligne', async () => {
            await t.shut(); await empty(); await page.evaluate(() => { const S = window.LCNDA_SECTIONS; if (!S.opts().cadLine) S.saveOpts({...S.opts(), cadLine: true}); }); await t.sheet(paul); await page.waitForSelector('.cadr-line', {state: 'attached'});
            await page.evaluate(() => { const s = document.querySelector('.cadr-line').closest('.fsec'); if (s?.classList.contains('is-folded')) s.querySelector('[data-fsec-chev], [data-fsec-fold]').click(); }); // sur téléphone, la section est repliée au départ
            await page.locator('.cadr-line').scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelector('.cadr-line [data-cadr-add]')); /* un bloc éloigné n'est dessiné qu'en arrivant à l'écran (app-fiche-lazy.js) */ await t.calm(); ok(/Aucune parcelle/.test(await page.innerText('.cadr-line')), 'option allumée : la ligne'); await fits('.cadr-line', 'ligne'); await t.shot('ligne');
            await page.click('.cadr-line [data-cadr-add]'); await page.waitForSelector('dialog.cadr-dlg'); await t.shut(); t.clean();
        }); }

        t.as(1280, false, 'en'); await step('anglais', async () => { await t.shut(); await t.sheet(paul); await page.evaluate(() => window.LCNDA_EXT.cadastreRelier.openAdd({person: {id: window.LCNDA_APP.state.currentPerson.person.id, title: 'Paul MAZAUD'}})); await page.waitForSelector('dialog.cadr-dlg .cadr'); await page.waitForTimeout(700);
            const en = await page.innerText('dialog.cadr-dlg'); ok(/Click on the map/.test(en) && /Take from my list/.test(en) && !/Cliquer|Rôle|Écris/.test(en), 'anglais : ' + en); await t.shot('anglais'); });
        t.as();

        // consultation : aucun bouton, aucune connexion, ni vivant ni confidentiel
        await step('consultation', async () => {
            if (await page.evaluate(() => document.body.classList.contains('is-kiosk'))) { await t.api('kiosk_exit', {password: 'secret1'}); await page.reload({waitUntil: 'domcontentloaded'}); await t.ready(); } // l'étape recommence
            await empty(); const lk = (await t.api('cadastre_lookup', {mode: 'ref', insee: '19272', section: 'AB', numero: '185'}, true)).r.parcels[0];
            const at = await t.api('cadastre_attach', {person_id: antoine, parcel: {...lk, commune_name: 'Tulle'}, role: 'propriétaire'}); ok(at.ok, 'une parcelle reliée à une personne vivante');
            const pid = (at.r.result || at.r).parcel_id; ok((await t.api('cadastre_attach', {person_id: jeanne, parcel_id: pid, role: 'propriétaire'})).ok, 'et à Jeanne');
            const csrf = await page.evaluate(async () => (await fetch('api.php?action=cadastre_attach', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'})).status); ok(csrf >= 400, 'sans jeton CSRF : refusé');
            ok((await t.api('kiosk_enter', {password: 'secret1'})).ok, 'mode consultation'); await page.reload({waitUntil: 'domcontentloaded'}); await t.ready(); await page.waitForFunction(() => document.body.classList.contains('is-kiosk'));
            for (const [a, b, g] of [['cadastre_attach', {person_id: paul, parcel_id: pid}], ['cadastre_detach', {person_id: jeanne, parcel_id: pid}], ['cadastre_lookup', {mode: 'ref', insee: '19272', numero: '185'}, true]]) { const r = await t.api(a, b, g); ok(!r.ok, `consultation : ${a} refusé`); }
            const seen = JSON.stringify([(await t.api('cadastre_parcels', {}, true)).r, (await t.api('cadastre_parcel', {id: pid}, true)).r, (await t.api('person', {id: jeanne}, true)).r?.heritage?.parcels]);
            ok(!/DURAND/i.test(seen) && /LACOMBE/.test(seen), 'consultation : la personne vivante n’est pas donnée comme propriétaire');
            await t.sheet(paul); eq(await page.locator('.cadr-line, [data-cadr-add], [data-fbd-add-open]').count(), 0, 'consultation : ni ligne ni bouton');
            await t.sheet(jeanne); eq([await page.locator(PB).count(), await page.locator('[data-cadr-add]').count()], [1, 0], 'consultation : le bloc se lit, sans « ＋ Ajouter »');
            t.out.length = 0; await page.locator(`${PB} .ui-row-name`).first().click(); await page.waitForSelector('dialog[open] .cad-sheet'); await page.waitForTimeout(1200); eq(t.out, [], 'consultation : la fiche de la parcelle n’appelle aucun site'); await t.shot('consultation');
            await t.shut(); await page.evaluate(() => window.LCNDA_APP.setModule('carte')); await page.waitForSelector('#cad-layer', {state: 'attached'}); eq(await page.locator('[data-cad-pick]').count(), 0, 'consultation : pas de « 📍 Parcelle ici »'); t.clean();
        });
        await done();
    } finally { proc.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => fs.rmSync(dir, {recursive: true, force: true}));
