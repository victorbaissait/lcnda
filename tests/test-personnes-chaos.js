#!/usr/bin/env node
/* 👤 Onglet Personnes — bugs, failles et utilisateur qui fait n'importe quoi (complète tests/test-audit-personnes.js) :
 *  serveur : types inattendus et ids absurdes (jamais de 500 ni d'avertissement PHP), noms invisibles refusés (espaces insécables,
 *  largeur nulle), soi-même parent et boucles refusés, journal et ⌘Z par le nom (jamais « fiche #N »), consultation : le journal
 *  ne montre pas un événement confidentiel et rien ne s'écrit, jeton CSRF, /media/../ refusé ;
 *  écran : texte piégé (HTML, guillemets) partout sans rien exécuter, fiche supprimée dans un autre onglet, clics rapides,
 *  hors ligne (la fiche montrée = la fiche ouverte), double envoi, Échap, 200 enfants, très longs textes et RTL à 390 px,
 *  le « singe » (clics et touches au hasard), puis la base vérifiée (intégrité, rien d'orphelin).
 *   node tests/test-personnes-chaos.js   (MONKEY_MS=60000 pour un singe plus long) */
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
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MONKEY_MS = Number(process.env.MONKEY_MS || 25000);

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pchaos-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env});
    // une fiche « piégée » : chaque case contient du HTML qui, s'il était interprété, laisserait une trace (window.__xss, data-xss)
    const seed = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$X = function ($k) { return "<img src=x onerror=\"window.__xss=(window.__xss||[]).concat('$k')\">\"'><svg onload=window.__xss=1 data-xss=$k>"; };
$pdo->prepare("INSERT INTO places(name, country, description) VALUES(?, 'France', ?)")->execute([$X('place'), $X('placedesc')]); $pl = (int) $pdo->lastInsertId();
$per = function ($f, $l, $g, $extra = []) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $g]); $id = (int) $pdo->lastInsertId();
    foreach ($extra as $k => $v) { $pdo->prepare("UPDATE persons SET $k=? WHERE id=?")->execute([$v, $id]); } return $id; };
$I = [];
$I['evil'] = $per($X('first'), 'MAZAUD' . $X('last'), 'male', ['middle_name' => $X('middle'), 'prefix' => $X('prefix'), 'suffix' => $X('suffix'), 'occupation' => $X('occ'), 'nationality' => $X('nat'), 'physical_description' => $X('phys'), 'reference_number' => $X('ref')]);
$I['anne'] = $per('Anne', 'LACOMBE', 'female');
$I['louis'] = $per('Louis', 'MAZAUD', 'male');
$I['rose'] = $per('Rose' . $X('spf'), 'DURAND', 'female');
$I['jean'] = $per('Jean', 'DURAND' . $X('childlast'), 'male');
$fam = function ($a, $b, $kids) use ($pdo) { $pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $i => $k) { $pdo->prepare('INSERT INTO family_children(family_id, child_id, position) VALUES(?,?,?)')->execute([$f, $k, $i]); } return $f; };
$fam($I['louis'], $I['anne'], [$I['evil']]); $f2 = $fam($I['evil'], $I['rose'], [$I['jean']]);
foreach (['BIRT', 'DEAT', 'OCCU', 'RESI'] as $t) {
    $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text, place_id, description, title, cause, address, agency, date_alternative) VALUES('person',?,?,1890,?,?,?,?,?,?,?,?)")
        ->execute([$I['evil'], $tag($t), $X("date$t"), $pl, $X("desc$t"), $X("title$t"), $X("cause$t"), $X("addr$t"), $X("agency$t"), $X("alt$t")]);
}
$pdo->prepare("INSERT INTO events(scope, family_id, event_type_id, year, date_text, place_id, description) VALUES('family',?,?,1915,?,?,?)")->execute([$f2, $tag('MARR'), $X('marrdate'), $pl, $X('marrdesc')]);
$pdo->prepare("INSERT INTO notes(entity_type, entity_id, title, body) VALUES('person',?,?,?)")->execute([$I['evil'], $X('notetitle'), $X('notebody') . "\n[lien](javascript:window.__xss=1) **gras**"]);
$pdo->prepare("INSERT INTO sources(title, author, url, text) VALUES(?,?,?,?)")->execute([$X('srctitle'), $X('srcauthor'), 'javascript:window.__xss=1', $X('srctext')]); $s = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id, page, note) VALUES('person',?,?,?,?)")->execute([$I['evil'], $s, $X('srcpage'), $X('srcnote')]);
$pdo->prepare("INSERT INTO media(title, description, media_type, filename, date_text, document_url) VALUES(?,?,'image',?,?,?)")->execute([$X('mtitle'), $X('mdesc'), "x\"><img src=x onerror=window.__xss=1>.jpg", '1900', 'javascript:window.__xss=1']); $m = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', ?)")->execute([$m, $I['evil']]);
$pdo->prepare("INSERT INTO labels(name, color, description) VALUES(?,?,?)")->execute([$X('label'), 'red;background:url(javascript:alert(1))" onmouseover="window.__xss=1', $X('labdesc')]); $lab = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO label_links(label_id, entity_type, entity_id) VALUES(?, 'person', ?)")->execute([$lab, $I['evil']]);
for ($i = 0; $i < 30; $i++) { $I['v' . $i] = $per('Paul' . $i, 'VALOMBRE', $i % 2 ? 'male' : 'female'); }
$pdo->exec('UPDATE persons SET is_start=1 WHERE id=' . $I['louis']);
echo json_encode($I);`);
    if (seed.status !== 0 || !/evil/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    // une séance « à la main » (sans navigateur) : cookie + jeton
    const r0 = await fetch(base + 'api.php?action=bootstrap'); const cookie = (r0.headers.get('set-cookie') || '').split(';')[0]; const csrf = (await r0.json()).csrf;
    const raw = async (action, {q = '', body = null, token = csrf} = {}) => { const res = await fetch(`${base}api.php?action=${action}${q ? '&' + q : ''}`, body ? {method: 'POST', headers: {cookie, 'Content-Type': 'application/json', ...(token ? {'X-CSRF-Token': token} : {})}, body: JSON.stringify(token ? {...body, csrf: token} : body)} : {headers: {cookie}}); return {status: res.status, text: await res.text()}; };
    const W = async (action, body) => { const r = await raw(action, {body}); let j = {}; try { j = JSON.parse(r.text); } catch (_) {} return {status: r.status, ...(j.result && typeof j.result === 'object' ? j.result : j), error: j.error}; };
    const phpNoise = /Warning|Notice|Deprecated|Fatal error|Stack trace|<br \/>/;
    const birt = Number(JSON.parse(php(String.raw`require 'lib/bootstrap.php'; echo json_encode((int) db()->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' ORDER BY id LIMIT 1")->fetchColumn());`).stdout.trim().split('\n').pop()));

    const browser = await chromium.launch();
    const errs = [], cons = [], dialogs = []; let offline = false;
    const watch = (pg, tag) => {
        pg.on('pageerror', e => errs.push(tag + ' ' + e.message));
        pg.on('console', m => { if (m.type() === 'error' && !offline && !/openstreetmap|ERR_|Failed to load resource|net::/.test(m.text())) cons.push(tag + ' ' + m.text().slice(0, 300)); });
        pg.on('dialog', d => { dialogs.push(tag + ' ' + d.type() + ' : ' + d.message()); d.dismiss().catch(() => {}); });
    };
    const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
    try {
        await t('serveur : types inattendus, ids absurdes, injections → jamais de 500 ni d’avertissement PHP', async () => {
            const weird = [[1, 2], {a: 1}, -1, 0, 'NaN', '1e400', 9007199254740993, '99999999999999999999', null, true, "1'; DROP TABLE persons;--", '../../etc/passwd', ' '];
            const bad = [];
            const enc = v => v && typeof v === 'object' ? (Array.isArray(v) ? v.map(x => 'id[]=' + encodeURIComponent(x)).join('&') : 'id[a]=1') : 'id=' + encodeURIComponent(String(v));
            for (const action of ['person', 'person_link', 'family_sheet', 'person_history', 'people_links', 'person_labels']) {
                for (const v of weird) for (const q of [enc(v), `id=${ID.evil}&root=${encodeURIComponent(String(v))}`, 'ids=' + encodeURIComponent(String(v))]) { const r = await raw(action, {q}); if (r.status >= 500 || phpNoise.test(r.text)) bad.push(`${action} ${q} → ${r.status} ${r.text.slice(0, 120)}`); }
            }
            for (const k of ['q', 'sort', 'gender', 'kind', 'limit', 'offset', 'sosa', 'branch', 'century', 'label', 'root']) {
                for (const v of [...weird, '%', '"', '*', 'NEAR(', '😀', '‮']) { const r = await raw('people', {q: `${k}=${encodeURIComponent(String(v))}`}); if (r.status >= 500 || phpNoise.test(r.text)) bad.push(`people ${k}=${v} → ${r.status}`); }
                const r = await raw('people', {q: `${k}[]=1&${k}[x]=2`}); if (r.status >= 500 || phpNoise.test(r.text)) bad.push(`people ${k}[] → ${r.status}`);
            }
            const writes = {delete_person: v => ({id: v}), save_event: v => ({id: v, date_text: '1900'}), delete_event: v => ({id: v}), remove_relation: v => ({person_id: v, related_id: ID.jean, relation_type: v}),
                set_portrait: v => ({person_id: ID.jean, media_id: v}), link_entity_media: v => ({entity_type: v, entity_id: v, media_id: v}), set_person_lock: v => ({id: v, locked: v}), restore_field: v => ({entity_type: v, id: v, field: v, value: v}),
                restore_last_delete: v => ({entity_type: v, entity_id: v}), save_note: v => ({id: v, body: v}), delete_note: v => ({id: v}), set_start_person: v => ({id: v}), undo_change: v => ({id: v}), event_keep_version: v => ({id: v}), merge_people: v => ({target_id: v, source_id: v})};
            for (const [a, f] of Object.entries(writes)) for (const v of weird) { if (v === 1.5) continue; const r = await raw(a, {body: f(v)}); if (r.status >= 500 || phpNoise.test(r.text)) bad.push(`${a} ${JSON.stringify(v)} → ${r.status} ${r.text.slice(0, 120)}`); }
            for (const field of ['first_name', 'last_name', 'gender', 'living_status', 'occupation', 'surname_group_id', 'kind', '_base', 'verify_status', 'mort_pour_la_france'])
                for (const v of [[1], {a: 1}, null, 12, true]) { const r = await raw('save_person', {body: {id: ID.v0, [field]: v}}); if (r.status >= 500 || phpNoise.test(r.text)) bad.push(`save_person ${field}=${JSON.stringify(v)} → ${r.status} ${r.text.slice(0, 120)}`); }
            for (const field of ['date_text', 'place_id', 'place_name', 'event_type_id', 'description', 'is_private', 'research_note', 'fact_confidence', 'date_calendar'])
                for (const v of [[1], {a: 1}, null, true, 'x'.repeat(30000)]) { const r = await raw('add_event', {body: {person_id: ID.v1, event_type_id: birt, [field]: v}}); if (r.status >= 500 || phpNoise.test(r.text)) bad.push(`add_event ${field} → ${r.status} ${r.text.slice(0, 120)}`); }
            assert.deepStrictEqual(bad, []);
            assert.ok(JSON.parse((await raw('person', {q: 'id=' + ID.evil})).text).person, 'la fiche piégée est toujours là');
        });

        await t('serveur : un nom fait d’espaces insécables ou de caractères invisibles est refusé (création et modification)', async () => {
            for (const [f, l] of [['​​', '‍'], ['  ', ''], ['﻿', '⁠'], ['   ', '\t'], ['　', ' ']]) {
                const r = await W('save_person', {first_name: f, last_name: l}); assert.equal(r.status, 422, JSON.stringify([f, l]) + ' accepté'); assert.match(r.error, /au moins un prénom ou un nom/);
            }
            const ok = await W('save_person', {first_name: 'Zoé‍', last_name: '  LACOMBE '}); assert.ok(ok.id, 'un vrai nom avec un invisible autour reste accepté');
            const up = await W('save_person', {id: ok.id, first_name: '​', last_name: ' '}); assert.equal(up.status, 422); assert.match(up.error, /au moins un prénom ou un nom/);
            const long = await W('save_person', {first_name: 'É'.repeat(10000), last_name: 'X'}); assert.equal(long.status, 422); assert.match(long.error, /trop long/);
            assert.ok((await W('save_person', {first_name: 'مريم 👩‍👩‍👧‍👦', last_name: 'עברית‮DURAND'})).id, 'RTL et émojis acceptés');
        });

        await t('serveur : soi-même parent, conjoint de soi, boucle d’ascendance refusés ; un lien en double n’ajoute rien', async () => {
            const a = (await W('save_person', {first_name: 'Pierre', last_name: 'MAZAUD'})).id, b = (await W('save_person', {first_name: 'Paul', last_name: 'MAZAUD'})).id, c = (await W('save_person', {first_name: 'Jacques', last_name: 'MAZAUD'})).id;
            assert.match((await W('add_relation', {person_id: a, related_id: a, relation_type: 'parent'})).error, /elle-même/);
            assert.match((await W('add_relation', {person_id: a, related_id: a, relation_type: 'spouse'})).error, /elle-même/);
            assert.ok(!(await W('add_relation', {person_id: b, related_id: a, relation_type: 'parent'})).error);
            assert.ok(!(await W('add_relation', {person_id: c, related_id: b, relation_type: 'parent'})).error);
            assert.match((await W('add_relation', {person_id: a, related_id: c, relation_type: 'parent'})).error, /ancêtre et le descendant/);
            assert.match((await W('add_relation', {person_id: c, related_id: a, relation_type: 'child'})).error, /ancêtre et le descendant/);
            await W('add_relation', {person_id: b, related_id: a, relation_type: 'parent'});
            assert.equal(JSON.parse((await raw('person', {q: 'id=' + b})).text).parents.length, 1, 'un seul parent après le lien en double');
        });

        await t('serveur : journal et ⌘Z disent le nom, jamais « fiche #N » (événement, note, couple)', async () => {
            const ev = await W('add_event', {person_id: ID.v2, event_type_id: birt, date_text: '1900'}); assert.ok(ev.id, ev.error);
            const c1 = JSON.parse((await raw('undo_candidate')).text); assert.equal(c1.summary, 'Ajout d’un événement à Paul2 VALOMBRE'); assert.doesNotMatch(c1.summary, /#\d/);
            await W('add_note', {person_id: ID.v2, body: 'à vérifier'});
            const c2 = JSON.parse((await raw('undo_candidate')).text); assert.equal(c2.summary, 'Ajout d’une note à Paul2 VALOMBRE');
            const fam = Number(php(String.raw`require 'lib/bootstrap.php'; echo (int) db()->query('SELECT id FROM families WHERE partner1_id=${ID.louis}')->fetchColumn();`).stdout.trim().split('\n').pop());
            const marr = Number(php(String.raw`require 'lib/bootstrap.php'; echo (int) db()->query("SELECT id FROM event_types WHERE gedcom_tag='MARR' ORDER BY id LIMIT 1")->fetchColumn();`).stdout.trim().split('\n').pop());
            assert.ok((await W('add_event', {event_scope: 'family', family_id: fam, event_type_id: marr, date_text: '1919'})).id);
            assert.equal(JSON.parse((await raw('undo_candidate')).text).summary, 'Ajout d’un événement au couple Louis MAZAUD et Anne LACOMBE');
        });

        await t('serveur : un enregistrement partiel garde Artiste, Hors de ma généalogie, Bloc militaire et la discipline', async () => {
            const id = (await W('save_person', {first_name: 'Lucie', last_name: 'VALOMBRE'})).id; assert.ok(id);
            php(String.raw`require 'lib/bootstrap.php'; db()->exec("UPDATE persons SET is_artist=1, outside_genealogy=1, show_military_block=1, artist_discipline='peinture', artist_events_display='both' WHERE id=${id}");`);
            const flags = () => JSON.parse(php(String.raw`require 'lib/bootstrap.php'; echo json_encode(db()->query('SELECT first_name, is_artist, outside_genealogy, show_military_block, artist_discipline, artist_events_display FROM persons WHERE id=${id}')->fetch(PDO::FETCH_ASSOC));`).stdout.trim().split('\n').pop());
            const r = await W('save_person', {id, first_name: 'Lucienne', last_name: 'VALOMBRE'}); assert.ok(!r.error, r.error);
            assert.deepStrictEqual(flags(), {first_name: 'Lucienne', is_artist: 1, outside_genealogy: 1, show_military_block: 1, artist_discipline: 'peinture', artist_events_display: 'both'});
            await W('save_person', {id, first_name: 'Lucienne', last_name: 'VALOMBRE', is_artist: 0}); // une case envoyée seule : seule elle change
            assert.deepStrictEqual(flags(), {first_name: 'Lucienne', is_artist: 0, outside_genealogy: 1, show_military_block: 1, artist_discipline: 'peinture', artist_events_display: 'both'});
            await W('save_person', {id, first_name: 'Lucienne', last_name: 'VALOMBRE', heritage_flags: '1'}); // la fenêtre Identité (cases décochées = pas envoyées)
            assert.deepStrictEqual(flags(), {first_name: 'Lucienne', is_artist: 0, outside_genealogy: 0, show_military_block: 0, artist_discipline: '', artist_events_display: 'events'});
        });

        await t('serveur : date impossible ou décès avant la naissance → enregistré quand même, avec un avertissement ; « -5 » et « 1e5 » ne deviennent pas 5 et 1', async () => {
            const id = (await W('save_person', {first_name: 'Hugo', last_name: 'DURAND'})).id;
            const deat = Number(php(String.raw`require 'lib/bootstrap.php'; echo (int) db()->query("SELECT id FROM event_types WHERE gedcom_tag='DEAT' ORDER BY id LIMIT 1")->fetchColumn();`).stdout.trim().split('\n').pop());
            const year = ev => JSON.parse(php(String.raw`require 'lib/bootstrap.php'; echo json_encode(db()->query('SELECT year, date_text FROM events WHERE id=${ev}')->fetch(PDO::FETCH_ASSOC));`).stdout.trim().split('\n').pop());
            for (const [d, warn] of [['31/02/1900', true], ['13/13/1900', true], ['3000', true], ['-5', true], ['1e5', true], ['vers 1850', false], ['avant 1700', false], ['29/02/2000', false], ['1850 - 1860', false]]) {
                const r = await W('add_event', {person_id: id, event_type_id: birt, date_text: d}); assert.ok(r.id, d + ' ' + r.error);
                const w = r.date_warnings || [];
                if (warn) assert.deepStrictEqual(w, ['⚠️ Date impossible : ' + d], d); else assert.ok(!w.some(x => /Date impossible/.test(x)), d + ' : ' + w);
                if (d === '-5' || d === '1e5') assert.deepStrictEqual(year(r.id), {year: null, date_text: d}, 'texte gardé tel quel, sans fausse année');
                await W('delete_event', {id: r.id});
            }
            assert.ok((await W('add_event', {person_id: id, event_type_id: birt, date_text: '12/05/1900'})).id);
            const d1 = await W('add_event', {person_id: id, event_type_id: deat, date_text: '1850'}); assert.ok(d1.id, d1.error);
            assert.deepStrictEqual(d1.date_warnings, ['⚠️ Décès avant la naissance']);
            const d2 = await W('save_event', {id: d1.id, person_id: id, event_type_id: deat, date_text: '1950'}); assert.ok(!d2.error, d2.error);
            assert.deepStrictEqual(d2.date_warnings || [], []);
        });

        await t('serveur : un parent marié à son enfant (ou un grand-parent à son petit-enfant) est refusé, dans les deux sens', async () => {
            const mk = async f => (await W('save_person', {first_name: f, last_name: 'LACOMBE'})).id;
            const g = await mk('Germain'), pa = await mk('Pascal'), k = await mk('Karine');
            assert.ok(!(await W('add_relation', {person_id: pa, related_id: g, relation_type: 'parent'})).error);
            assert.ok(!(await W('add_relation', {person_id: k, related_id: pa, relation_type: 'parent'})).error);
            for (const [x, y] of [[pa, k], [k, pa], [g, k], [k, g], [g, pa]]) assert.match((await W('add_relation', {person_id: x, related_id: y, relation_type: 'spouse'})).error || '', /seraient à la fois en couple et l’ancêtre/, `${x}+${y}`);
            // le lien dans l'autre ordre : d'abord le couple, ensuite « parent » ou « enfant »
            const s1 = await mk('Sylvain'), s2 = await mk('Sophie'), s3 = await mk('Simon');
            assert.ok(!(await W('add_relation', {person_id: s1, related_id: s2, relation_type: 'spouse'})).error);
            assert.match((await W('add_relation', {person_id: s1, related_id: s2, relation_type: 'parent'})).error || '', /seraient à la fois en couple/);
            assert.match((await W('add_relation', {person_id: s1, related_id: s2, relation_type: 'child'})).error || '', /seraient à la fois en couple/);
            assert.ok(!(await W('add_relation', {person_id: s2, related_id: s3, relation_type: 'parent'})).error); // Simon père de Sophie
            assert.match((await W('add_relation', {person_id: s3, related_id: s1, relation_type: 'parent'})).error || '', /seraient à la fois en couple/, 'Sylvain père de Simon = grand-père de sa femme');
            assert.match((await W('add_relation', {person_id: s1, related_id: s3, relation_type: 'child'})).error || '', /seraient à la fois en couple/, 'même lien, dit dans l’autre sens');
            assert.doesNotMatch(JSON.stringify(await W('add_relation', {person_id: g, related_id: s1, relation_type: 'spouse'})), /seraient/, 'deux personnes sans lien de sang');
        });

        await t('serveur : journal sans « #N » (recensement, média rattaché, source d’un événement, fusion)', async () => {
            const v = ID.v6, name = 'Paul6 VALOMBRE';
            const last = () => php(String.raw`require 'lib/bootstrap.php'; echo json_encode(db()->query('SELECT summary FROM change_log ORDER BY id DESC LIMIT 1')->fetchColumn());`).stdout.trim().split('\n').pop();
            assert.ok((await W('save_census_record', {person_id: v, year: 1906})).id); assert.equal(JSON.parse(last()), 'Ajout du recensement 1906 pour ' + name);
            const m = Number(php(String.raw`require 'lib/bootstrap.php'; echo (int) db()->query('SELECT id FROM media ORDER BY id LIMIT 1')->fetchColumn();`).stdout.trim().split('\n').pop());
            php(String.raw`require 'lib/bootstrap.php'; db()->exec("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(${m}, 'person', ${v})");`);
            const ev = (await W('add_event', {person_id: v, event_type_id: birt, date_text: '1901'})).id;
            const ml = await W('add_media_link', {media_id: m, person_id: v, entity_type: 'event', entity_id: ev}); assert.ok(!ml.error, ml.error);
            assert.match(JSON.parse(last()), /^Rattachement ajouté : .+ de Paul6 VALOMBRE$/); assert.doesNotMatch(last(), /#\d/);
            const src = await W('add_web_source', {person_id: v, title: 'Registre paroissial', entity_type: 'event', event_id: ev}); assert.ok(!src.error, src.error);
            assert.match(JSON.parse(last()), /l’événement .*Paul6 VALOMBRE/); assert.doesNotMatch(last(), /#\d/);
            const a = (await W('save_person', {first_name: 'Odile', last_name: 'MAZAUD'})).id, b = (await W('save_person', {first_name: 'Odile', last_name: 'MAZAUD'})).id;
            const mg = await W('merge_people', {target_id: a, source_id: b}); assert.ok(!mg.error, mg.error);
            const all = JSON.parse(php(String.raw`require 'lib/bootstrap.php'; echo json_encode(db()->query('SELECT summary FROM change_log')->fetchAll(PDO::FETCH_COLUMN));`).stdout.trim().split('\n').pop());
            assert.ok(all.includes('Fusion de la fiche « Odile MAZAUD » dans « Odile MAZAUD »'), 'fusion par le nom');
            assert.deepStrictEqual(all.filter(x => /#\d/.test(x)), [], 'un « #N » dans le journal');
        });

        await t('serveur : jeton CSRF exigé ; /media/../ refusé (pas de sortie du dossier des médias)', async () => {
            assert.equal((await raw('delete_person', {body: {id: ID.v3}, token: ''})).status, 419);
            assert.equal((await raw('delete_person', {body: {id: ID.v3}, token: 'faux'})).status, 419);
            assert.ok(JSON.parse((await raw('person', {q: 'id=' + ID.v3})).text).person, 'rien supprimé');
            for (const u of ['media/..%2fgenealogy.sqlite', 'media/../genealogy.sqlite', 'media/%2e%2e/genealogy.sqlite', 'media/..%5cgenealogy.sqlite', 'data/genealogy.sqlite']) {
                const res = await fetch(base + u); const body = Buffer.from(await res.arrayBuffer()); assert.ok(res.status >= 400, u + ' → ' + res.status); assert.ok(!body.toString('latin1').startsWith('SQLite format'), u);
            }
        });

        await t('consultation : 🕘 l’historique et le journal ne montrent pas un événement confidentiel ; rien ne s’écrit', async () => {
            const SECRET = 'NOTE-CONFIDENTIELLE-VALOMBRE';
            const ev = await W('add_event', {person_id: ID.v4, event_type_id: birt, date_text: '1901', description: SECRET + '-a', is_private: 1, research_note: SECRET + '-b'});
            assert.ok(!(await W('save_event', {id: ev.id, person_id: ID.v4, event_type_id: birt, date_text: '1902', description: SECRET + '-c', is_private: 1})).error);
            assert.match((await raw('person_history', {q: 'id=' + ID.v4})).text, new RegExp(SECRET), 'hors consultation, le propriétaire voit tout');
            assert.equal((await W('kiosk_enter', {password: '1234'})).status, 200);
            try {
                for (const [a, q] of [['person_history', 'id=' + ID.v4], ['changes', ''], ['list', 'type=changes'], ['person', 'id=' + ID.v4], ['people', 'q=VALOMBRE']]) {
                    const r = await raw(a, {q}); assert.equal(r.status, 200, a); assert.doesNotMatch(r.text, new RegExp(SECRET), a + ' : fuite');
                }
                assert.ok(JSON.parse((await raw('changes')).text).changes.length > 0, 'le reste du journal est toujours là');
                for (const [a, b] of [['save_person', {id: ID.v4, first_name: 'X'}], ['delete_person', {id: ID.v4}], ['add_event', {person_id: ID.v4, event_type_id: birt}], ['add_relation', {person_id: ID.v4, related_id: ID.v5, relation_type: 'spouse'}],
                    ['restore_field', {entity_type: 'person', id: ID.v4, field: 'occupation', value: 'x'}], ['undo_change', {id: 1}], ['set_person_bookmark', {id: ID.v4, bookmarked: 1}], ['quick_family', {person_id: ID.v4, qf_father: 'txt:Marc DURAND'}]])
                    assert.equal((await raw(a, {body: b})).status, 423, a + ' accepté en consultation');
            } finally { assert.equal((await W('kiosk_exit', {password: '1234'})).status, 200); }
            assert.equal(JSON.parse((await raw('person', {q: 'id=' + ID.v4})).text).person.first_name, 'Paul4');
        });

        const p = await ctx.newPage(); watch(p, 'A');
        await p.goto(base + '#personnes'); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.querySelector('#person-list .person-list-item'), null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const open = async (id, pg = p) => { await pg.evaluate(i => { window.LCNDA_SHEET_LAZY_OFF = true; return window.LCNDA_APP.openPersonById(i); }, id); await pg.waitForFunction(i => window.LCNDA_APP.state.currentPerson?.person?.id === i && document.querySelector('.person-page h2'), id, {timeout: 30000}); };
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const over = (pg = p) => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        const injected = () => p.evaluate(() => {
            const bad = [];
            document.querySelectorAll('[data-xss]').forEach(e => bad.push('élément ' + e.tagName + ' (' + e.getAttribute('data-xss') + ') dans ' + (e.parentElement?.className || e.parentElement?.tagName)));
            document.querySelectorAll('*').forEach(e => { for (const a of e.attributes) { if (/^on/i.test(a.name) && /__xss/.test(a.value)) bad.push('attribut ' + a.name + ' sur ' + e.tagName); if (/^(href|src|action|formaction)$/i.test(a.name) && /^\s*javascript:/i.test(a.value)) bad.push('lien javascript: sur ' + e.tagName); } });
            return {bad, xss: window.__xss || null};
        });

        await t('écran : texte piégé (HTML, guillemets, javascript:) dans la colonne, la fiche, les fenêtres et chez les proches → rien ne s’exécute', async () => {
            const steps = [];
            const check = async where => { await sleep(300); const r = await injected(); if (r.bad.length || r.xss) steps.push(where + ' : ' + JSON.stringify(r)); };
            await check('colonne');
            await open(ID.evil); await sleep(1500); await check('fiche');
            assert.match(await p.textContent('.person-page h2'), /<img src=x/, 'le texte piégé est montré tel quel');
            for (const sel of ['.person-hero [data-fsec-hero-more]', '.person-hero [data-pa-export-menu]', '[data-pa-family-sheet]', '[data-person-history]', '[data-pa-kin-head]', '[data-edit-person-inline]']) {
                const el = await p.$(sel); if (!el || !(await el.isVisible())) continue;
                await el.click({timeout: 3000}); await sleep(800); await check('après ' + sel);
                await p.keyboard.press('Escape'); await closeDialogs();
            }
            for (const e of (await p.$$eval('[data-edit-event]', x => x.map(y => y.dataset.editEvent))).slice(0, 3)) { await p.click(`[data-edit-event="${e}"]`).catch(() => {}); await sleep(500); await check('événement ' + e); await closeDialogs(); }
            for (const k of ['jean', 'rose', 'louis']) { await open(ID[k]); await sleep(1200); await check('fiche de ' + k); }
            await p.fill('#person-search', 'onerror'); await p.press('#person-search', 'Enter'); await sleep(1200); await check('recherche');
            for (const sec of ['famille', 'evenements', 'medias', 'notes', 'sources']) { await p.evaluate(([i, s]) => { location.hash = `#personnes/${i}/${s}`; }, [ID.evil, sec]); await sleep(700); await check('adresse ' + sec); }
            await p.fill('#person-search', ''); await p.press('#person-search', 'Enter');
            assert.deepStrictEqual(steps, []);
        });

        await t('écran : 🕘 historique de la fiche sans « person #N » ni « fiche #N »', async () => {
            await W('restore_field', {entity_type: 'person', id: ID.v6, field: 'occupation', value: 'tonnelier'});
            await W('add_event', {person_id: ID.v6, event_type_id: birt, date_text: '1880'});
            await open(ID.v6); await p.click('[data-person-history]'); await p.waitForSelector('#person-history-dialog .person-history-row');
            const txt = await p.textContent('#person-history-body');
            assert.match(txt, /Paul6 VALOMBRE/); assert.doesNotMatch(txt, /#\s?\d/, txt.slice(0, 300));
            await p.click('#person-history-dialog [data-close-person-history].button');
            await p.evaluate(() => document.activeElement?.blur?.()); await p.click('.person-hero h2'); await p.keyboard.press('Control+z');
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /Paul6 VALOMBRE/.test(x.textContent)), null, {timeout: 10000});
            assert.ok(!(await p.$$eval('.ui-toast', x => x.some(y => /fiche #\d|#\d+ »/.test(y.textContent)))), '⌘Z montre « fiche #N »');
        });

        await t('écran : fiche supprimée dans un autre onglet → message clair, rien de recréé ni de mélangé', async () => {
            const v = (await W('save_person', {first_name: 'Victor', last_name: 'VALOMBRE'})).id; await open(v);
            const p2 = await ctx.newPage(); watch(p2, 'B'); await p2.goto(base + '#personnes'); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
            await p2.evaluate(async i => window.LCNDA_APP.api('delete_person', {}, {method: 'POST', body: {id: i}}), v); await p2.close();
            await p.evaluate(() => document.querySelector('[data-edit-person-inline]')?.click()); await p.waitForSelector('#person-dialog[open]');
            await p.fill('#person-form [name=occupation]', 'cordonnier'); await p.evaluate(() => document.querySelector('#person-form').requestSubmit());
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /introuvable|n’existe plus/.test(x.textContent)), null, {timeout: 10000});
            await closeDialogs();
            assert.equal((await api('people', {q: 'Victor', limit: 20})).people.length, 0, 'Victor recréé');
            await p.evaluate(i => { location.hash = '#personnes/' + i; }, v);
            await p.waitForFunction(i => window.LCNDA_APP.state.currentPerson?.person?.id && window.LCNDA_APP.state.currentPerson.person.id !== i && window.LCNDA_APP.state.currentPersonId === window.LCNDA_APP.state.currentPerson.person.id, v, {timeout: 15000});
        });

        await t('écran : clics très rapides (A, B, C… avant que A arrive) → la dernière fiche cliquée, l’adresse suit ; ← → du navigateur', async () => {
            const ids = [ID.v7, ID.v8, ID.v9, ID.v10, ID.v11, ID.v12];
            await p.evaluate(list => { for (const i of list) window.LCNDA_APP.openPersonById(i); }, ids);
            await p.waitForFunction(i => window.LCNDA_APP.state.currentPerson?.person?.id === i, ids[5], {timeout: 20000}); await sleep(1200);
            const got = await p.evaluate(() => ({cur: window.LCNDA_APP.state.currentPersonId, det: window.LCNDA_APP.state.currentPerson.person.id, h2: document.querySelector('.person-page h2').textContent.trim(), hash: location.hash}));
            assert.deepStrictEqual(got, {cur: ids[5], det: ids[5], h2: 'Paul12 VALOMBRE', hash: '#personnes/' + ids[5]});
            await open(ID.v13); await p.goBack();
            await p.waitForFunction(i => window.LCNDA_APP.state.currentPerson?.person?.id === i && location.hash === '#personnes/' + i, ids[5], {timeout: 15000});
            for (const h of ['#personnes/NaN', '#personnes/-1', '#personnes/99999999', '#personnes/<img src=x onerror=alert(1)>', `#personnes/${ID.v13}/../../x`]) {
                await p.evaluate(x => { location.hash = x; }, h); await sleep(700);
                await p.waitForFunction(() => window.LCNDA_APP.state.currentPersonId === window.LCNDA_APP.state.currentPerson?.person?.id, null, {timeout: 10000}).catch(() => {}); // (ordinateur chargé : la réponse « pas trouvée » arrive un peu plus tard)
                assert.equal(await p.evaluate(() => window.LCNDA_APP.state.currentPersonId === window.LCNDA_APP.state.currentPerson?.person?.id), true, h);
            }
        });

        await t('écran : une fiche qui ne se charge pas (serveur injoignable) → la fiche affichée reste « la fiche ouverte » (colonne, adresse, 🖼 portrait)', async () => {
            await open(ID.v14);
            const cut = route => route.abort('connectionrefused');
            const match = url => /api\.php\?action=person&/.test(url) && new URL(url).searchParams.get('id') === String(ID.v15);
            await p.route(match, cut); offline = true;
            try {
                await p.click(`#person-list .person-list-item[data-person-id="${ID.v15}"]`);
                await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /Pas de connexion/.test(x.textContent)), null, {timeout: 10000}); await sleep(300);
                const s = await p.evaluate(() => ({cur: window.LCNDA_APP.state.currentPersonId, det: window.LCNDA_APP.state.currentPerson.person.id, active: [...document.querySelectorAll('#person-list .person-list-item.is-active')].map(x => Number(x.dataset.personId)), hash: location.hash}));
                assert.deepStrictEqual(s, {cur: ID.v14, det: ID.v14, active: [ID.v14], hash: '#personnes/' + ID.v14});
            } finally { await p.unroute(match, cut); offline = false; }
            await p.click(`#person-list .person-list-item[data-person-id="${ID.v15}"]`);
            await p.waitForFunction(i => window.LCNDA_APP.state.currentPerson?.person?.id === i && window.LCNDA_APP.state.currentPersonId === i, ID.v15, {timeout: 15000});
        });

        await t('écran : coupure du réseau puis retour → la colonne des Personnes revient (plus de « Chargement… » sans fin)', async () => {
            offline = true; await ctx.setOffline(true);
            try { await sleep(1500); } finally { await ctx.setOffline(false); }
            await p.waitForFunction(() => document.querySelectorAll('#person-list .person-list-item').length > 10, null, {timeout: 15000});
            await sleep(500); offline = false;
            await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.id === window.LCNDA_APP.state.currentPersonId && document.querySelector('.person-page h2'), null, {timeout: 15000});
        });

        await t('écran : double envoi de « Nouvelle fiche » = une seule fiche ; Échap sur une fenêtre remplie = question de l’app, pas du navigateur', async () => {
            await p.evaluate(() => document.querySelectorAll('.ui-toast [data-toast-x]').forEach(b => b.click())); await sleep(400); // (les messages d'avant couvrent le bas de la colonne)
            await p.click('#new-person'); await p.waitForSelector('#person-dialog[open]');
            await p.fill('#person-form [name=first_name]', 'Doublon'); await p.fill('#person-form [name=last_name]', 'DURAND');
            await p.evaluate(() => { const f = document.querySelector('#person-form'); for (let i = 0; i < 4; i++) f.requestSubmit(); });
            await p.waitForFunction(() => !document.querySelector('#person-dialog[open]'), null, {timeout: 15000}); await sleep(1500);
            assert.equal((await api('people', {q: 'Doublon', limit: 20})).people.length, 1);
            await p.evaluate(() => document.querySelectorAll('.ui-toast [data-toast-x]').forEach(b => b.click())); await sleep(400);
            await p.click('#new-person'); await p.waitForSelector('#person-dialog[open]');
            await p.fill('#person-form [name=first_name]', 'Echap'); await p.keyboard.press('Escape'); await sleep(400);
            assert.ok(await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].some(d => /Fermer sans enregistrer/.test(d.textContent))), 'question « Fermer sans enregistrer ? »');
            await closeDialogs();
            assert.equal((await api('people', {q: 'Echap', limit: 20})).people.length, 0);
        });

        await t('écran : une date impossible s’enregistre avec « ⚠️ Date impossible : 31/02/1900 » (pas de fenêtre du navigateur)', async () => {
            await open(ID.v5); await closeDialogs();
            await p.evaluate(() => document.querySelectorAll('.ui-toast [data-toast-x]').forEach(b => b.click())); await sleep(300);
            await p.evaluate(() => document.querySelector('[data-add-event-inline]').click()); await p.waitForSelector('#event-dialog[open]');
            await p.evaluate(b => { const f = document.querySelector('#event-form'); f.elements.event_type_id.value = String(b); f.elements.event_type_id.dispatchEvent(new Event('change', {bubbles: true})); f.elements.date_text.value = '31/02/1900'; f.elements.date_text.dispatchEvent(new Event('input', {bubbles: true})); }, birt);
            await p.evaluate(() => document.querySelector('#event-form').requestSubmit());
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /Date impossible : 31\/02\/1900/.test(x.textContent)), null, {timeout: 10000});
            await p.waitForFunction(() => (window.LCNDA_APP.state.currentPerson?.events || []).filter(e => e.date_text === '31/02/1900').length === 1, null, {timeout: 10000}); // enregistré quand même
        });

        await t('écran : 4 messages d’erreur empilés ne couvrent pas « ＋ Nouvelle fiche » (1440 et 390 px, thème sombre)', async () => {
            for (const [w, h, theme] of [[1440, 900, 'light'], [1440, 900, 'dark'], [390, 844, 'dark']]) {
                await p.setViewportSize({width: w, height: h}); await p.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await p.evaluate(() => document.querySelectorAll('.ui-toast [data-toast-x]').forEach(b => b.click())); await sleep(300);
                await p.evaluate(() => document.getElementById('new-person').scrollIntoView({block: 'end'})); await sleep(200);
                await p.evaluate(() => { for (let i = 0; i < 4; i++) window.LCNDA_APP.toast('⛔ Erreur ' + i + ' : un message assez long pour tenir sur deux lignes à l’écran', 'error'); }); await sleep(400);
                let hit = ''; for (let k = 0; k < 20 && hit !== 'ok'; k++) { if (k) await sleep(250); // les messages se rangent au-dessus du bouton (un peu plus tard sur un ordinateur chargé)
                    hit = await p.evaluate(() => { const r = document.getElementById('new-person').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e?.closest('#new-person') ? 'ok' : `${e ? e.tagName + '.' + e.className : 'hors de l’écran'} (bouton ${r.top | 0}–${r.bottom | 0}, écran ${innerHeight}, messages ${[...document.querySelectorAll('.ui-toast')].map(x => { const b = x.getBoundingClientRect(); return (b.top | 0) + '–' + (b.bottom | 0); }).join(' ')})`; }); }
                assert.equal(hit, 'ok', `${w} px ${theme} : le bouton est couvert (${hit})`);
                assert.equal(await p.evaluate(() => document.querySelectorAll('.ui-toast').length), 4, 'les messages restent visibles');
            }
            await p.evaluate(() => document.querySelectorAll('.ui-toast [data-toast-x]').forEach(b => b.click())); await sleep(300);
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        await t('écran : 200 enfants, très longs textes, RTL et émojis ; thème sombre et 390 px au milieu d’une modification → rien ne déborde', async () => {
            const big = (await W('save_person', {first_name: 'Louis', last_name: 'VALOMBRE'})).id;
            for (let i = 0; i < 200; i++) { const r = await W('add_relation', {person_id: big, relation_type: 'child', new_person: {first_name: 'Enfant' + i, last_name: 'VALOMBRE'}}); assert.ok(!r.error, r.error); }
            await open(big); assert.equal(await p.evaluate(() => window.LCNDA_APP.state.currentPerson.children.length), 200);
            const longp = (await W('save_person', {first_name: 'Marie', middle_name: 'A'.repeat(199), last_name: 'LACOMBE', occupation: 'x'.repeat(10000), physical_description: 'mot '.repeat(3000)})).id;
            const rtl = (await W('save_person', {first_name: 'مريم 👩‍👩‍👧‍👦', last_name: 'עברית‮DURAND'})).id;
            for (const d of ['31/02/1900', '0000', '9999', 'vers 1850', '-5', '1850-1840', '<b>1900</b>']) assert.ok((await W('add_event', {person_id: longp, event_type_id: birt, date_text: d})).id, d);
            await open(longp); await p.evaluate(() => document.querySelector('[data-edit-person-inline]')?.click()); await p.waitForSelector('#person-dialog[open]');
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await p.setViewportSize({width: 390, height: 844}); await sleep(500);
            assert.ok(await p.$('#person-dialog[open]'), 'la fenêtre reste ouverte'); assert.ok(await over() <= 0, 'débordement dans la fenêtre');
            await closeDialogs();
            for (const id of [big, longp, rtl, ID.evil]) { await open(id); await sleep(600); const o = await over(); assert.ok(o <= 0, `fiche ${id} : ${o} px de trop à 390 px`); }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        await t(`le singe : ${Math.round(MONKEY_MS / 1000)} s de clics et de touches au hasard (1440 puis 390 px) → pas d’erreur, pas de fenêtre du navigateur, pas de débordement`, async () => {
            let seedN = 20261215; const rnd = n => { seedN = (seedN * 1103515245 + 12345) & 0x7fffffff; return seedN % n; };
            await open(ID.jean);
            const keys = ['Escape', 'Enter', 'Tab', 'ArrowDown', 'ArrowUp', 'Space', 'a', 'Z', '/', 'Backspace', 'Control+z', '?', 'n', '1'];
            const t0 = Date.now(); let n = 0, small = false; const overs = [];
            while (Date.now() - t0 < MONKEY_MS) {
                n++;
                if (!small && Date.now() - t0 > MONKEY_MS / 2) { small = true; await p.setViewportSize({width: 390, height: 844}); }
                const r = rnd(10);
                try {
                    if (r < 6) {
                        const els = await p.$$('#workspace button:visible, #sidebar-content button:visible, #person-list .person-list-item:visible, .ui-actmenu button:visible, dialog[open] button:visible, dialog[open] input:visible');
                        if (els.length) {
                            const el = els[rnd(els.length)];
                            const txt = await el.evaluate(e => e.textContent.trim().slice(0, 40) + ' ' + (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || ''));
                            if (/Supprimer|Quitter|Télécharger|Exporter|Imprimer|⤓|🖨|Restaurer|Fusionner/.test(txt)) continue;
                            await el.click({timeout: 800, noWaitAfter: true});
                        }
                    } else if (r < 9) await p.keyboard.press(keys[rnd(keys.length)]);
                    else await p.keyboard.type('<b>x</b>😀​' + 'é'.repeat(rnd(40)));
                } catch (_) { /* l'élément est parti entre-temps : normal */ }
                if (!p.url().startsWith(base)) { await p.goto(base + '#personnes'); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 30000}); }
                for (const q of ctx.pages()) if (q !== p) await q.close().catch(() => {});
                if (n % 15 === 0) { await sleep(150); const o = await over(); if (o > 0) overs.push(`${n} : ${o} px ` + await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 2).map(e => e.tagName + '.' + e.className).join(' '))); }
            }
            await p.setViewportSize({width: 1440, height: 900});
            console.log(`  (${n} gestes)`);
            assert.deepStrictEqual(overs, []);
            const r = await injected(); assert.deepStrictEqual(r, {bad: [], xss: null});
        });

        await t('aucune erreur JavaScript, aucune erreur dans la console, aucune fenêtre confirm() / prompt() du navigateur', async () => {
            assert.deepStrictEqual(errs.filter(e => !/ResizeObserver/.test(e)), []);
            assert.deepStrictEqual(cons, []);
            assert.deepStrictEqual(dialogs, []);
        });
    } finally {
        await browser.close(); proc.kill();
    }
    await t('la base après tout ça : intègre, rien d’orphelin, la fiche piégée intacte', async () => {
        const out = php(String.raw`require 'lib/bootstrap.php'; $pdo = db(); $q = fn($s) => (int) $pdo->query($s)->fetchColumn();
echo json_encode(['integrity' => $pdo->query('PRAGMA integrity_check')->fetchColumn(), 'fk' => count($pdo->query('PRAGMA foreign_key_check')->fetchAll()),
  'ev' => $q("SELECT count(*) FROM events WHERE scope='person' AND person_id NOT IN (SELECT id FROM persons)"),
  'fc' => $q('SELECT count(*) FROM family_children WHERE child_id NOT IN (SELECT id FROM persons) OR family_id NOT IN (SELECT id FROM families)'),
  'fam' => $q('SELECT count(*) FROM families WHERE (partner1_id IS NOT NULL AND partner1_id NOT IN (SELECT id FROM persons)) OR (partner2_id IS NOT NULL AND partner2_id NOT IN (SELECT id FROM persons))'),
  'self' => $q('SELECT count(*) FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id IN (f.partner1_id, f.partner2_id)'),
  'links' => $q("SELECT (SELECT count(*) FROM notes WHERE entity_type='person' AND entity_id NOT IN (SELECT id FROM persons)) + (SELECT count(*) FROM media_links WHERE entity_type='person' AND entity_id NOT IN (SELECT id FROM persons)) + (SELECT count(*) FROM label_links WHERE entity_type='person' AND entity_id NOT IN (SELECT id FROM persons))"),
  'blank' => $q("SELECT count(*) FROM persons WHERE trim(replace(replace(replace(first_name || last_name, char(8203), ''), char(160), ''), char(8205), '')) = ''"),
  'evil' => $q('SELECT count(*) FROM persons WHERE id=${ID.evil}')]);`);
        const db = JSON.parse(out.stdout.trim().split('\n').pop());
        assert.deepStrictEqual(db, {integrity: 'ok', fk: 0, ev: 0, fc: 0, fam: 0, self: 0, links: 0, blank: 0, evil: 1});
    });
    fs.rmSync(tmp, {recursive: true, force: true});
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
