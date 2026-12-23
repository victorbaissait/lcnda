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
$o['ids'] = compact('paul', 'jeanne', 'antoine', 'louis', 'tulle');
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

/* ═════ 3. navigateur : la file d'attente est longue, alors chaque étape note ses échecs et la suite continue ═════ */
(async () => {
    let pw = null; if (!process.env.PARCELLE_NODE) for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!pw) { console.log('  – navigateur : sauté'); return; }
    const fails = [], bad = m => { fails.push(m); console.log('  ✗ ' + m); };
    const ok = (c, m) => { n++; if (!c) bad(m); }, eq = (a, b, m) => { let same = true; try { assert.deepStrictEqual(a, b); } catch (_) { same = false; } ok(same, same ? m : `${m} : reçu ${JSON.stringify(a)}, attendu ${JSON.stringify(b)}`); };
    let ctx0 = null; const step = async (name, f) => { try { await f(); } catch (e) { bad(`${name} : ${String(e.message).split('\n').slice(0, 3).join(' ')}`); } finally { await ctx0?.close().catch(() => {}); ctx0 = null; } };
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`, {paul, jeanne, antoine} = o.ids;
    let browser = null;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        browser = await pw.chromium.launch();
        const open = async (w, dark, {lang = '', line = false} = {}) => {
            const ctx = ctx0 = await browser.newContext({viewport: {width: w, height: 860}}), out = [];
            await ctx.route(/^https:\/\//, rt => { out.push(rt.request().url()); rt.fulfill({status: 200, contentType: 'image/png', body: PNG}); });
            await ctx.addInitScript(({dark, lang, line}) => { try {
                if (dark) { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); }
                if (lang) localStorage.setItem('genealogie-lang', lang);
                if (line) localStorage.setItem('genealogie-sheet-sections', JSON.stringify({cadLine: true}));
            } catch (_) {} }, {dark, lang, line});
            const page = await ctx.newPage(); page.setDefaultTimeout(10000); const errors = [];
            page.on('pageerror', e => errors.push('pageerror ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
            page.on('dialog', d => { errors.push('dialogue du navigateur ' + d.message()); d.dismiss(); });
            await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.cadastreRelier && window.LCNDA_APP.state.csrf, null, {timeout: 60000});
            const api = (action, body, get = false) => page.evaluate(async ({action, body, get}) => { try { const r = get ? await window.LCNDA_APP.api(action, body || {}) : await window.LCNDA_APP.api(action, {}, {method: 'POST', body}); return {ok: true, r}; } catch (e) { return {ok: false, e: e.message}; } }, {action, body, get});
            const sheet = async id => { await page.evaluate(id => window.LCNDA_APP.openPersonById(id), id); await page.waitForFunction(id => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && document.querySelector('#workspace .person-page'), id, {timeout: 20000}); await page.waitForTimeout(900); };
            const parcels = async () => (await api('cadastre_parcels', {}, true)).r.items;
            const undo = async (name = '↶ Annuler') => { await page.getByRole('button', {name}).last().click(); await page.waitForTimeout(1300); };
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await page.screenshot({path: path.join(SHOTS, `${name}-${w}${dark ? '-sombre' : ''}.png`)}); } };
            return {ctx, page, errors, out, api, sheet, parcels, undo, shot, w, dark};
        };
        /** rien ne sort de la fenêtre ou de la bulle, ni de l'écran */
        const fits = async (t, sel, what) => { const r = await t.page.evaluate(sel => { const e = document.querySelector(sel), b = e.getBoundingClientRect(); return [e.scrollWidth - e.clientWidth, Math.round(b.left), Math.round(b.right), innerWidth]; }, sel); ok(r[0] <= 1 && r[1] >= 0 && r[2] <= r[3] + 1, `${what}, ${t.w} px${t.dark ? ' sombre' : ''} : tient en largeur (${r})`); };
        const PB = '#workspace .person-page [data-pblock="parcels"]';
        /** le bloc arrive à l'écran : la fiche ne dessine les blocs éloignés qu'à ce moment (app-fiche-lazy.js) */
        const bring = async page => { await page.locator(PB).scrollIntoViewIfNeeded(); await page.evaluate(sel => window.LCNDA_SHEET_LAZY?.show(document.querySelector(sel)), PB); await page.waitForSelector(`${PB} .cadb`); await page.waitForTimeout(500); };

        let first = true;
        for (const [w, dark] of [[1280, false], [390, false], [1280, true], [390, true]]) await step(`${w} px${dark ? ' sombre' : ''}`, async () => {
            const t = await open(w, dark), {page} = t;
            if (first) { ok((await t.api('set_start_person', {person_id: paul})).ok, 'Paul est la personne de départ'); await page.reload(); await page.waitForFunction(() => window.LCNDA_EXT?.cadastreRelier && window.LCNDA_APP.state.csrf && window.LCNDA_APP.state.bootstrap?.startPersonId); }
            if (dark) ok(await page.evaluate(() => document.documentElement.dataset.theme === 'dark'), 'thème sombre posé');
            await t.sheet(jeanne); await t.sheet(paul);
            eq(await page.locator(`${PB}, .cadr-line`).count(), 0, 'fiche sans parcelle : ni bloc, ni ligne (option éteinte au départ)');
            // ＋ Ajouter un bloc → la fenêtre
            await page.click('[data-fbd-add-open]'); await page.waitForSelector('dialog[open] [data-fbd-pick="cad:parcels"]');
            ok(await page.locator('[data-blk-lib-grp="unused"] [data-fbd-pick="cad:parcels"]').count() === 1, 'sous « Pas encore utilisés »');
            await page.click('[data-fbd-pick="cad:parcels"]'); await page.waitForSelector('dialog[open] .cadr'); await page.waitForTimeout(900);
            const dlg = page.locator('dialog.cadr-dlg');
            ok(/Tulle/.test(await dlg.locator('[data-cadr-com]').innerText()), 'commune proposée d’avance (Genève n’est pas en France : Tulle, la naissance)');
            ok(/Genève/.test(await dlg.locator('.cadr-chips').innerText()), 'l’autre lieu reste proposé');
            await fits(t, 'dialog.cadr-dlg', 'fenêtre vide');
            await dlg.locator('[data-cadr-ref]').fill('0185'); await dlg.locator('.cadr-hit').nth(1).waitFor({timeout: 8000});
            ok(/2 parcelles portent ce numéro/.test(await dlg.locator('[data-cadr-hits]').innerText()), 'sans section : une liste à choisir');
            await t.shot('fenetre-liste');
            await dlg.locator('[data-cadr-ref]').fill('999'); await page.waitForFunction(() => /Aucune parcelle avec ce numéro/.test(document.querySelector('[data-cadr-hits]')?.textContent || ''));
            await dlg.locator('[data-cadr-ref]').fill('ab185'); await page.waitForFunction(() => document.querySelectorAll('.cadr-hit').length === 1);
            ok(/Section AB n° 185/.test(await dlg.locator('.cadr-hit').innerText()) && /2\s860\sm²/.test(await dlg.locator('.cadr-hit').innerText()) && await dlg.locator('.cadr-hit svg path').count() === 1, '« ab185 » : la parcelle, sa forme, sa surface');
            eq((await t.parcels()).length, 0, 'rien n’est relié ni créé sans le clic');
            await dlg.locator('[data-cadr-ref]').press('Enter'); await page.waitForTimeout(500); eq(await dlg.count(), 1, 'Entrée cherche, elle ne ferme pas la fenêtre');
            await dlg.locator('.cadr-more summary').click(); await dlg.locator('[data-cadr-from]').fill('1887'); await fits(t, 'dialog.cadr-dlg', 'fenêtre remplie'); await t.shot('fenetre');
            await dlg.locator('[data-cadr-put]').click(); await page.waitForSelector(PB); await page.waitForTimeout(600); await bring(page);
            const txt = await page.innerText(PB);
            ok(/Propriétaire de…/.test(txt) && /Section AB n° 185 · Tulle/.test(txt) && /depuis 1887/.test(txt), 'le bloc est sur la fiche ' + txt);
            ok(await page.locator(`${PB} [data-cadr-add]`).count() === 1, 'bloc rempli : « ＋ Ajouter »');
            await t.shot('bloc');
            await t.undo(); eq([(await t.parcels()).length, await page.locator(PB).count()], [0, 0], '« ↶ Annuler » : ni lien ni parcelle');
            await t.undo('↷ Rétablir'); eq([(await t.parcels()).length, await page.locator(PB).count()], [1, 1], '« ↷ Rétablir »');
            // « ＋ Ajouter » du bloc : déjà sur sa fiche ; puis la carte, personne déjà choisie
            await page.click(`${PB} [data-cadr-add]`); await page.waitForSelector('dialog.cadr-dlg'); await page.waitForTimeout(700);
            await dlg.locator('[data-cadr-ref]').fill('AB 185'); await page.waitForSelector('.cadr-hit');
            ok(/Déjà sur sa fiche/.test(await dlg.locator('.cadr-hit').innerText()) && !(await dlg.locator('[data-cadr-put]').count()), 'déjà reliée : pas de second bouton');
            await dlg.locator('[data-cadr-map]').click(); await page.waitForSelector('.cadr-for', {timeout: 15000}); await page.waitForTimeout(1200);
            eq([/Paul Mazaud/i.test(await page.innerText('.cadr-for')), await page.locator('[data-cad-pick][aria-pressed="true"]').count()], [true, 1], 'Carte : la personne est déjà choisie, le clic prêt');
            const st = await page.locator('#map-stage').boundingBox();
            const clickMap = async (dx, dy) => { await page.mouse.click(st.x + st.width / 2 + dx, st.y + st.height / 2 + dy); await page.waitForSelector('.cad-pop .cad-pop-act', {state: 'attached', timeout: 10000}); };
            await clickMap(20, 15); await page.waitForSelector('.cad-pop [data-cadr-p]');
            eq(await page.locator('[data-cadr-p][aria-pressed="true"]').getAttribute('data-cadr-p'), String(paul), 'bulle : Paul, coché');
            const people = await page.locator('[data-cadr-p]').allInnerTexts();
            ok(/Sosa 1/.test(people[0]) && people.some(x => /Jeanne LACOMBE/.test(x)) , 'Sosa 1 en premier, puis les fiches ouvertes récemment ' + JSON.stringify(people));
            await fits(t, '.cad-pop', 'bulle'); 
            const inside = await page.evaluate(() => { const p = document.querySelector('.cad-pop').getBoundingClientRect(), s = document.querySelector('#map-stage').getBoundingClientRect(); return p.top >= s.top - 1 && p.bottom <= s.bottom + 1; });
            ok(inside, 'la bulle reste dans la carte'); await t.shot('bulle');
            await page.locator('[data-cadr-link]').click(); await page.waitForSelector('.cadr-ok');
            eq([(await t.parcels()).length, await page.locator('.cadr-for').count()], [2, 0], 'reliée depuis la carte ; le bandeau part');
            // la même bulle (déjà dans la liste) : une autre personne par la recherche, rôle et dates
            await page.locator('.cad-pop-x').click(); if (!(await page.locator('[data-cad-pick][aria-pressed="true"]').count())) await page.click('[data-cad-pick]');
            await clickMap(20, 15); await page.click('[data-cadr-who]'); await page.waitForSelector('[data-cadr-p]');
            ok(await page.locator('.cad-pop [data-cad-popopen]').count() === 1, 'déjà dans la liste : « ↗ Ouvrir ma fiche » reste');
            await page.locator('.cadr-who .pk-input').fill('Durand'); await page.locator('.cadr-who .pk-row').first().waitFor(); await page.locator('.cadr-who .pk-row').first().click(); await page.waitForTimeout(300);
            await page.locator('[data-cadr-role]').selectOption('fermier'); await page.locator('[data-cadr-to]').fill('1990'); await page.locator('[data-cadr-link]').click(); await page.waitForSelector('.cadr-ok');
            let ls = (await t.parcels()).find(x => x.numero === '0233').people;
            eq([(await t.parcels()).length, ls.map(x => [x.id, x.role, x.to])], [2, [[paul, 'propriétaire', ''], [antoine, 'fermier', '1990']]], 'une autre personne sur la même parcelle, avec son rôle');
            await t.undo(); ls = (await t.parcels()).find(x => x.numero === '0233')?.people; eq(ls?.map(x => x.id), [paul], '« ↶ Annuler » sur la carte : seul ce lien part');
            // 🔗 Prendre dans ma liste, pour Jeanne
            await t.sheet(jeanne); await page.click('[data-fbd-add-open]'); await page.click('[data-fbd-pick="cad:parcels"]'); await page.waitForSelector('dialog.cadr-dlg'); await page.waitForTimeout(500);
            await dlg.locator('[data-cadr-list]').click(); await dlg.locator('[data-cadr-listbox] .pk-input').fill('ab 185'); await dlg.locator('[data-cadr-listbox] .pk-row').first().waitFor(); await dlg.locator('[data-cadr-listbox] .pk-row').first().click();
            await page.waitForSelector(PB); eq((await t.parcels()).length, 2, '« 🔗 Prendre dans ma liste » : reliée, pas recréée');
            ok(!t.errors.length, `aucune erreur (${w} px${dark ? ' sombre' : ''}) : ${t.errors.join(' | ')}`);
            for (const x of await t.parcels()) await t.api('delete_cadastre_parcel', {id: x.id});
            first = false;
        });

        // le bloc caché : il revient avec la parcelle, « ↶ Annuler » le recache
        await step('bloc caché', async () => { const t = await open(1280, false); for (const x of await t.parcels()) await t.api('delete_cadastre_parcel', {id: x.id}); // si une étape d'avant s'est arrêtée en route
        await t.page.evaluate(() => { const s = window.LCNDA_APP.personBlockSettings(0, 'human'); s.hidden = [...s.hidden, 'parcels']; window.LCNDA_APP.savePersonBlockSettings(s, 0, 'human'); });
        const hidden = () => t.page.evaluate(() => window.LCNDA_APP.personBlockSettings(0, 'human').hidden.includes('parcels'));
        await t.sheet(paul); await t.page.click('[data-fbd-add-open]'); eq(await t.page.locator('[data-fbd-pick="k:parcels"]').count(), 0, 'caché et vide : une seule carte'); await t.page.click('[data-fbd-pick="cad:parcels"]'); await t.page.waitForSelector('.cadr'); await t.page.waitForTimeout(700);
        await t.page.fill('[data-cadr-ref]', 'AB151'); await t.page.click('[data-cadr-put]'); await t.page.waitForSelector(PB); ok(!(await hidden()), 'le bloc caché est remis');
        await t.undo(); ok(await hidden(), '« ↶ Annuler » le recache'); });

        // l'option : la ligne en pointillé
        for (const [w, dark] of [[1280, false], [390, true]]) await step(`ligne ${w} px`, async () => {
            const t = await open(w, dark, {line: true}); await t.sheet(paul);
            await t.page.locator('.cadr-line').scrollIntoViewIfNeeded(); ok(/Aucune parcelle/.test(await t.page.innerText('.cadr-line')), 'option allumée : la ligne'); await fits(t, '.cadr-line', 'ligne'); await t.shot('ligne');
            await t.page.click('.cadr-line [data-cadr-add]'); await t.page.waitForSelector('dialog.cadr-dlg'); ok(!t.errors.length, t.errors.join(' | '));
        });
        await step('l’interrupteur', async () => { const t = await open(1280, false); // l'interrupteur, dans les réglages des fiches
        await t.page.evaluate(() => window.LCNDA_SECTIONS.openSheetsPage('fsec-cfg')); await t.page.waitForSelector('[data-fsec-opt-check="cadLine"]', {state: 'attached', timeout: 20000});
        await t.page.evaluate(() => { const c = document.querySelector('[data-fsec-opt-check="cadLine"]'); if (!c.checked) c.click(); }); ok(await t.page.evaluate(() => window.LCNDA_SECTIONS.opts().cadLine === true), 'l’option se règle et se garde'); });

        // anglais
        await step('anglais', async () => { const t = await open(1280, false, {lang: 'en'}); await t.sheet(paul); await t.page.evaluate(() => window.LCNDA_EXT.cadastreRelier.openAdd({person: {id: window.LCNDA_APP.state.currentPersonId, title: 'Paul MAZAUD'}})); await t.page.waitForTimeout(900);
        const en = await t.page.innerText('dialog.cadr-dlg'); ok(/Click on the map/.test(en) && /Take from my list/.test(en) && !/Cliquer|Rôle|Écris/.test(en), 'anglais : ' + en); });

        // consultation : aucun bouton, aucune connexion, ni vivant ni confidentiel
        await step('consultation', async () => { const t = await open(1280, false, {line: true});
        const lk = (await t.api('cadastre_lookup', {mode: 'ref', insee: '19272', section: 'AB', numero: '185'}, true)).r.parcels[0];
        const at = await t.api('cadastre_attach', {person_id: antoine, parcel: {...lk, commune_name: 'Tulle'}, role: 'propriétaire'}); ok(at.ok, 'une parcelle reliée à une personne vivante');
        const pid = (at.r.result || at.r).parcel_id; ok((await t.api('cadastre_attach', {person_id: jeanne, parcel_id: pid, role: 'propriétaire'})).ok, 'et à Jeanne');
        const csrf = await t.page.evaluate(async () => (await fetch('api.php?action=cadastre_attach', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'})).status); ok(csrf >= 400, 'sans jeton CSRF : refusé');
        ok((await t.api('kiosk_enter', {password: 'secret1'})).ok, 'mode consultation'); await t.page.reload(); await t.page.waitForFunction(() => window.LCNDA_EXT?.cadastreRelier && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
        for (const [a, b, g] of [['cadastre_attach', {person_id: paul, parcel_id: pid}], ['cadastre_detach', {person_id: jeanne, parcel_id: pid}], ['cadastre_lookup', {mode: 'ref', insee: '19272', numero: '185'}, true]]) { const r = await t.api(a, b, g); ok(!r.ok, `consultation : ${a} refusé`); }
        const seen = JSON.stringify([(await t.api('cadastre_parcels', {}, true)).r, (await t.api('cadastre_parcel', {id: pid}, true)).r, (await t.api('person', {id: jeanne}, true)).r?.heritage?.parcels]);
        ok(!/DURAND/.test(seen) && /LACOMBE/.test(seen), 'consultation : la personne vivante n’est pas donnée comme propriétaire');
        await t.sheet(paul); eq(await t.page.locator('.cadr-line, [data-cadr-add], [data-fbd-add-open]').count(), 0, 'consultation : ni ligne ni bouton');
        await t.sheet(jeanne); ok(await t.page.locator(PB).count() === 1 && !(await t.page.locator('[data-cadr-add]').count()), 'consultation : le bloc se lit, sans « ＋ Ajouter »');
        await bring(t.page); t.out.length = 0; await t.page.locator(`${PB} .ui-row-name`).first().click(); await t.page.waitForSelector('dialog[open] .cad-sheet'); await t.page.waitForTimeout(1200); eq(t.out, [], 'consultation : la fiche de la parcelle n’appelle aucun site');
        await t.page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_APP.setModule('carte'); }); await t.page.waitForSelector('#cad-layer', {state: 'attached'}); eq(await t.page.locator('[data-cad-pick]').count(), 0, 'consultation : pas de « 📍 Parcelle ici »');
        ok(!t.errors.length, 'consultation : aucune erreur ' + t.errors.join(' | ')); await t.api('kiosk_exit', {password: 'secret1'}); });
        console.log(fails.length ? `  ✗ ${fails.length} échec(s) sur ${n} vérifications` : `  ✓ navigateur : ${n} vérifications en tout`); if (fails.length) process.exitCode = 1;
    } finally { if (browser) await browser.close(); proc.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => fs.rmSync(dir, {recursive: true, force: true}));
