#!/usr/bin/env node
/* 📦 Champs « tout faits » et 🔗 champs liés (champs-plus-4, lot G) : assets/js/heritage-champs-toutfaits.js, lib/champs_plus_toutfaits.php
 *  (crochets : heritage-champs-registre.js, heritage-champs-plus-d.js, heritage-more.js, lib/champs_plus.php, lib/heritage_more.php, api.php).
 *  - 📦 la catégorie « Tout faits » de la palette : chaque tout fait = un 🔁 groupe déjà garni (≤ 12 sous-champs, tous permis dans un groupe,
 *    acceptés tels quels par le serveur), « Lieu et date » = le champ Lieu avec la date ; les modèles de blocs existants repris (Maison de famille…) ;
 *  - total tout seul (inventaire après décès, frais) ; 🔒 groupe privé (santé : rien pour un vivant, jamais en consultation, jamais perdu) ;
 *  - 📦 Mes tout faits : enregistrer, renommer, supprimer (↶ Annuler), clé genealogie-champs-toutfaits dans « 💾 Réglages enregistrés » ;
 *    changer / supprimer un tout fait ne touche jamais un bloc déjà rempli ;
 *  - 🔗 liaison : lue à la source à chaque affichage, changée ailleurs = changée ici, source disparue → dernière valeur ⚠, « Détacher »,
 *    « Relier de nouveau », « ✎ Modifier aussi dans la fiche » (↶ Annuler) ; consultation : lecture seule, jamais un vivant ;
 *  - 390 px clair et sombre ; aucune erreur JavaScript. Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-toutfaits.js */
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

/* un bloc fait à la main, comme le ferait l'éditeur avec des tout faits */
const FIELDS = [
    {key: 'nai', type: 'date', label: 'Né le', linkFrom: 'self', linkWhat: 'birth_date'},
    {key: 'lieu', type: 'place', label: 'Né à', linkFrom: 'self', linkWhat: 'birth_place'},
    {key: 'src', type: 'sourceref', label: 'Source'},
    {key: 'cote', type: 'text', label: 'Cote', linkFrom: 'src', linkWhat: 'src_cote'},
    {key: 'notaire', type: 'text', label: 'Notaire', linkFrom: 'src', linkWhat: 'src_notary'},
    {key: 'mauvais', type: 'number', label: 'Nombre lié', linkFrom: 'self', linkWhat: 'birth_date'}, // un Nombre ne se lie pas
    {key: 'mauvais2', type: 'text', label: 'Lien faux', linkFrom: 'src', linkWhat: 'birth_date'}, // une source n'a pas de naissance
    {key: 'parrains', type: 'group', label: 'Parrain et marraine', rowName: 'Parrain', tf: 'godparents', sub: [
        {key: 'qui', type: 'person', label: 'Qui'}, {key: 'ne', type: 'date', label: 'Né(e) le', linkFrom: 'qui', linkWhat: 'birth_date'},
        {key: 'met', type: 'text', label: 'Métier', linkFrom: 'qui', linkWhat: 'occupation'}]},
    {key: 'frais', type: 'group', label: 'Frais', sumKey: 'mt', sub: [{key: 'quoi', type: 'text', label: 'Pour quoi'}, {key: 'mt', type: 'number', label: 'Montant'}]},
    {key: 'sante', type: 'group', label: 'Santé', priv: true, sub: [{key: 'mal', type: 'text', label: 'Maladie'}]},
];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-toutfaits-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(name, country, latitude, longitude) VALUES('Tulle', 'France', 45.27, 1.77)"); $tulle = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES('Pierre','MAZAUD','male','deceased','menuisier')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES('Jeanne','LACOMBE','female','deceased','couturière')"); $ids['jeanne'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES('Paul','DURAND','male','living','facteur')"); $ids['paul'] = (int) $pdo->lastInsertId();
$e = $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, date_text, year, place_id) VALUES('person',?,?,?,?,?)");
$e->execute([$ids['pierre'], $ty('BIRT'), '12 mai 1885', 1885, $tulle]); $ids['ev_pierre'] = (int) $pdo->lastInsertId();
$e->execute([$ids['jeanne'], $ty('BIRT'), '3 mars 1860', 1860, null]); $ids['ev_jeanne'] = (int) $pdo->lastInsertId();
$e->execute([$ids['paul'], $ty('BIRT'), '8 juin 1990', 1990, null]);
$pdo->exec("INSERT INTO sources(title, author, archive_cote) VALUES('Minutes de Maître VALOMBRE', '', '3 E 45/12')"); $ids['src'] = (int) $pdo->lastInsertId();
$pdo->exec("CREATE TABLE IF NOT EXISTS source_models (source_id INTEGER PRIMARY KEY REFERENCES sources(id) ON DELETE CASCADE, model TEXT NOT NULL DEFAULT '', fields_json TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$pdo->prepare("INSERT INTO source_models(source_id, model, fields_json) VALUES(?, 'notaire', ?)")->execute([$ids['src'], json_encode(['notaire' => 'Maître VALOMBRE'])]);
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    let DEF = 0;
    const save = (data, id = 0, person = ID.pierre) => JSON.parse(php(String.raw`try { echo json_encode(save_custom_block_entry($pdo, ['id' => ${id}, 'block_id' => ${DEF}, 'person_id' => ${person}, 'data' => json_decode(<<<'J'
${JSON.stringify(data)}
J, true)])); } catch (Throwable $e) { echo json_encode(['err' => $e->getMessage()], JSON_UNESCAPED_UNICODE); }`));
    const stored = id => JSON.parse(php(String.raw`$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([${id}]); echo $s->fetchColumn();`));
    /** la ligne relue pour la fiche (custom_blocks_for_person) */
    const loaded = (id, person = ID.pierre) => JSON.parse(php(String.raw`foreach (custom_blocks_for_person($pdo, ${person}) as $b) { if ((int) $b['id'] !== ${DEF}) continue; foreach ($b['entries'] as $e) { if ((int) $e['id'] === ${id}) { echo json_encode($e, JSON_UNESCAPED_UNICODE); exit; } } } echo 'null';`));
    const sql = q => php(String.raw`$pdo->exec(<<<'S'
${q}
S); echo 'ok';`);

    /* ═════════ 1. serveur ═════════ */
    let E1 = 0, E2 = 0;
    await t('serveur : réglages 🔗 lié, total, 🔒 privé gardés ; une liaison impossible (Nombre, mauvaise source) retirée', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify(FIELDS)}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Acte VALOMBRE', 'icon' => '📦', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
echo json_encode(['id' => $d['id'], 'fields' => array_column($def['fields'], null, 'key')], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id; const f = out.fields;
        assert.deepStrictEqual([f.nai.linkFrom, f.nai.linkWhat, f.cote.linkFrom, f.cote.linkWhat], ['self', 'birth_date', 'src', 'src_cote']);
        assert.ok(!('linkFrom' in f.mauvais) && !('linkFrom' in f.mauvais2), 'liaison impossible retirée');
        const subs = Object.fromEntries(f.parrains.sub.map(s => [s.key, s]));
        assert.deepStrictEqual([subs.ne.linkFrom, subs.ne.linkWhat, subs.met.linkWhat], ['qui', 'birth_date', 'occupation']);
        assert.strictEqual(f.frais.sumKey, 'mt'); assert.strictEqual(f.sante.priv, true); assert.strictEqual(f.parrains.tf, 'godparents');
        assert.ok(!('priv' in f.frais) && !('sumKey' in f.sante), 'rangés seulement s’ils servent');
    });

    await t('serveur : 🔗 lu à la source (fiche, personne d’une ligne, source + notaire) ; la dernière valeur lue est notée dans la ligne', async () => {
        E1 = save({nai: '', lieu: '', src: {id: ID.src}, cote: '', notaire: '', parrains: [{_id: 'raaa111', qui: ID.jeanne, ne: '', met: ''}], frais: [{quoi: 'Copie', mt: '12,5'}, {quoi: 'Timbre', mt: 3}], sante: [{mal: 'Typhoïde'}]}).id;
        assert.ok(E1 > 0);
        const e = loaded(E1);
        assert.strictEqual(e.data.nai, '12 mai 1885'); assert.strictEqual(e.data.lieu.text, 'Tulle'); assert.strictEqual(e.data.cote, '3 E 45/12'); assert.strictEqual(e.data.notaire, 'Maître VALOMBRE');
        assert.strictEqual(e._linked.nai.st, 'ok'); assert.strictEqual(e._linked.nai.k, 'person'); assert.match(e._linked.nai.n, /Pierre MAZAUD/);
        const r = e.data.parrains[0]; assert.strictEqual(r.ne, '3 mars 1860'); assert.strictEqual(r.met, 'couturière'); assert.strictEqual(r._lk.ne.st, 'ok');
        const s = stored(E1); assert.strictEqual(s.nai, '12 mai 1885'); assert.strictEqual(s.parrains[0].met, 'couturière'); assert.ok(!('_lk' in s.parrains[0]) && !('_linked' in s));
        // 🔒 santé : hors de « data », pour le propriétaire seulement (personne décédée)
        assert.ok(!('sante' in e.data)); assert.strictEqual(e.private_notes.sante[0].mal, 'Typhoïde');
    });

    await t('serveur : changée ailleurs = changée ici ; source disparue ou vidée → dernière valeur connue, ⚠ ; rien n’est perdu', async () => {
        sql(`UPDATE events SET date_text='14 mai 1885' WHERE id=${ID.ev_pierre}; UPDATE persons SET occupation='brodeuse' WHERE id=${ID.jeanne}; UPDATE sources SET archive_cote='3 E 45/13' WHERE id=${ID.src};`);
        let e = loaded(E1);
        assert.strictEqual(e.data.nai, '14 mai 1885'); assert.strictEqual(e.data.parrains[0].met, 'brodeuse'); assert.strictEqual(e.data.cote, '3 E 45/13');
        assert.strictEqual(stored(E1).nai, '14 mai 1885', 'dernière valeur notée');
        sql(`DELETE FROM events WHERE id=${ID.ev_jeanne}; DELETE FROM sources WHERE id=${ID.src};`);
        e = loaded(E1);
        assert.strictEqual(e.data.parrains[0].ne, '3 mars 1860'); assert.strictEqual(e.data.parrains[0]._lk.ne.st, 'gone');
        assert.strictEqual(e.data.cote, '3 E 45/13'); assert.strictEqual(e._linked.cote.st, 'gone'); assert.strictEqual(e.data.notaire, 'Maître VALOMBRE');
        assert.strictEqual(stored(E1).parrains[0].ne, '3 mars 1860');
    });

    await t('serveur : « Détacher » garde ma valeur, « Relier de nouveau » relit la fiche ; la santé non envoyée est gardée', async () => {
        const st = stored(E1);
        assert.ok(save({...st, nai: 'vers 1885', _linkOff: ['nai', 'parrains/raaa111/met', 'nimporte/quoi']}, E1).id);
        let s = stored(E1); assert.deepStrictEqual(s._links, {nai: 'off', 'parrains/raaa111/met': 'off'}); assert.strictEqual(s.sante[0].mal, 'Typhoïde', 'santé gardée (pas envoyée)');
        sql(`UPDATE persons SET occupation='lingère' WHERE id=${ID.jeanne};`);
        let e = loaded(E1); assert.strictEqual(e.data.nai, 'vers 1885'); assert.strictEqual(e._linked.nai.st, 'off'); assert.strictEqual(e.data.parrains[0].met, 'brodeuse'); assert.deepStrictEqual(e._links, s._links);
        s = stored(E1); assert.ok(save({...s, _linkOn: ['nai']}, E1).id);
        e = loaded(E1); assert.strictEqual(e.data.nai, '14 mai 1885'); assert.deepStrictEqual(stored(E1)._links, {'parrains/raaa111/met': 'off'}, 'l’autre reste détaché');
        // une ligne retirée : sa liaison détachée s'en va avec elle
        s = stored(E1); assert.ok(save({...s, parrains: []}, E1).id); assert.ok(!('_links' in stored(E1)));
    });

    await t('serveur : 🔒 santé et vivants — rien pour une personne vivante, rien en consultation ; un vivant lu dans une ligne n’est jamais montré en consultation', async () => {
        E2 = save({sante: [{mal: 'Grippe'}], parrains: [{_id: 'rbbb222', qui: ID.paul}]}, 0, ID.paul).id;
        let e = loaded(E2, ID.paul); assert.ok(!e.private_notes && !('sante' in e.data)); assert.strictEqual(e._privhid.sante, 1);
        assert.strictEqual(e.data.parrains[0].met, 'facteur', 'le propriétaire voit tout');
        assert.ok(save({parrains: [{_id: 'rbbb222', qui: ID.paul}]}, E2, ID.paul).id); assert.strictEqual(stored(E2).sante[0].mal, 'Grippe', 'jamais perdue');
        kioskOn(true);
        try {
            e = loaded(E2, ID.paul); assert.ok(!e.private_notes && !('sante' in e.data) && !e._privhid);
            assert.strictEqual(e.data.parrains[0].met, ''); assert.strictEqual(e.data.parrains[0]._lk.met.st, 'hid'); assert.ok(!/facteur|1990/.test(JSON.stringify(e)));
            e = loaded(E1); assert.ok(!e.private_notes, 'santé jamais en consultation');
            const before = stored(E2); loaded(E2, ID.paul); assert.deepStrictEqual(stored(E2), before, 'rien d’écrit en consultation');
        } finally { kioskOn(false); }
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('group') && window.LCNDA_EXT?.toutFaits && window.LCNDA_FIELDS?.get('evidence') && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog && window.LCNDA_EXT?.blocModels && window.LCNDA_EXT?.blockTemplates, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(500); };
        const openEditor = async (id = 0) => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const openFiche = async (q = p, who = ID.pierre) => { if (q === p) await closeDialogs(); await q.evaluate(i => window.LCNDA_APP.openPersonById(i), who); await q.waitForSelector(card(), {timeout: 20000});
            await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); await sleep(400); };
        const D = 'dialog[open] form', fx = k => `${D} [data-fx="${k}"]`;

        await t('📦 chaque tout fait se fabrique (≤ 12 sous-champs permis dans un groupe, liaisons et conditions sur de vrais sous-champs) et le serveur le garde tel quel', async () => {
            const r = await p.evaluate(() => {
                const X = window.LCNDA_EXT.toutFaits, F = window.LCNDA_FIELDS, NO = ['group', 'media', 'person_info', 'map', 'journey', 'widget', 'stat', 'auto', 'privnote'];
                const out = X.TF.map(tf => { const f = X.build(tf); if (!f) return {id: tf.id, bad: 'null'};
                    if (f.type !== 'group') return {id: tf.id, type: f.type};
                    const keys = f.sub.map(s => s.key), bad = f.sub.filter(s => NO.includes(s.type) || !F.get(s.type) || F.get(s.type).fillable === false).map(s => s.type);
                    const refs = f.sub.filter(s => (s.condKey && !keys.includes(s.condKey)) || (s.linkFrom && s.linkFrom !== 'self' && !keys.includes(s.linkFrom))).map(s => s.label);
                    return {id: tf.id, n: f.sub.length, bad: bad.join(','), refs: refs.join(','), sum: f.sumKey || '', priv: !!f.priv, links: f.sub.filter(s => s.linkFrom).length, field: f}; });
                return out;
            });
            assert.ok(r.length >= 38, `${r.length} tout faits`);
            r.forEach(x => { assert.ok(!x.bad, `${x.id} : ${x.bad}`); assert.ok(!x.refs, `${x.id} : références ${x.refs}`); if (!x.type) assert.ok(x.n >= 2 && x.n <= 12, `${x.id} : ${x.n} sous-champs`); });
            const by = Object.fromEntries(r.map(x => [x.id, x]));
            assert.strictEqual(by.placedate.type, 'placedate', 'Lieu et date = le Lieu avec la date (existait déjà)');
            assert.ok(by.probate.sum && by.costs.sum && by.health.priv && by.godparents.links === 2 && by.notarial.links === 2 && by.actref.links === 1);
            // les modèles existants repris : Maison de famille (Adresse, Période, Souvenirs), Contrat de mariage (Régime), Sépulture (Cimetière)
            const lab = id => by[id].field.sub.map(s => s.label);
            assert.ok(['Adresse', 'Période', 'Souvenirs'].every(l => lab('house').includes(l)), lab('house').join());
            assert.ok(lab('marriage_contract').includes('Régime') && lab('burial').includes('Cimetière') && lab('census').includes('Place dans le ménage'));
            const fields = r.filter(x => x.field).map(x => x.field);
            const back = JSON.parse(php(String.raw`$f = json_decode(<<<'J'
${JSON.stringify(fields)}
J, true); echo json_encode(custom_fields_clean($f), JSON_UNESCAPED_UNICODE);`));
            assert.strictEqual(back.length, fields.length);
            back.forEach((b, i) => { const a = fields[i]; assert.strictEqual(b.type, a.type);
                if (a.type === 'group') { assert.strictEqual(b.sub.length, a.sub.length, `${a.label} : sous-champs gardés par le serveur`);
                    a.sub.forEach((s, j) => { assert.strictEqual(b.sub[j].linkWhat || '', s.linkWhat || '', `${a.label} / ${s.label} : liaison`); assert.strictEqual(b.sub[j].condKey || '', s.condKey || ''); });
                    assert.strictEqual(b.sumKey || '', a.sumKey || ''); assert.strictEqual(!!b.priv, !!a.priv); } });
        });

        let NEWDEF = 0;
        await t('📦 la palette : catégorie « Tout faits », 🔍 la trouve ; un clic pose un 🔁 groupe garni, modifiable ; le réglage 🔗 « Lié à… » est là', async () => {
            await openEditor();
            await p.click('#workspace [data-h-be-new]'); await sleep(500);
            await p.waitForSelector('[data-h-tpl="3"]', {timeout: 10000}); await p.click('[data-h-tpl="3"]'); // 🧩 Bloc vide
            await p.waitForSelector('#workspace [data-fp-cat="toutfaits"]', {timeout: 15000});
            const n = await p.$$eval('#workspace [data-fp-cat="toutfaits"] [data-be-add^="tf:"]', b => b.length); assert.ok(n >= 38, `${n} boutons`);
            await p.fill('#workspace [data-fp-q]', 'témoins signer'); await sleep(200);
            const vis = await p.$$eval('#workspace [data-fp] [data-be-add]', bs => bs.filter(b => !b.hidden && !b.closest('[hidden]')).map(b => b.dataset.beAdd));
            assert.ok(vis.includes('tf:witnesses'), vis.join());
            await p.fill('#workspace [data-fp-q]', ''); await p.dispatchEvent('#workspace [data-fp-q]', 'input'); await sleep(200);
            await p.fill('#workspace [data-bd="name"]', 'Baptême VALOMBRE');
            await p.click('#workspace [data-be-add="tf:godparents"]'); await sleep(500);
            await p.click('#workspace [data-be-add="tf:probate"]'); await sleep(500);
            const rows = await p.$$eval('#workspace .h-be-field', rs => rs.map(r => ({type: r.dataset.beType, label: r.querySelector('[data-be="label"]').value, subs: r.querySelectorAll('[data-gs-row]').length})));
            const g = rows.find(x => x.label === 'Parrain et marraine'); assert.ok(g && g.type === 'group' && g.subs === 6, JSON.stringify(rows));
            assert.ok(rows.find(x => x.label === 'Inventaire après décès'));
            // le sous-champ « Né(e) le » est lié au champ « Qui » (date de naissance) ; « Rôle » (une liste) n'a pas le réglage
            const link = await p.$eval('#workspace .h-be-field:has([data-be="label"][value="Parrain et marraine"]) [data-gs-row]:has([data-gs-label][value="Né(e) le"])', li => ({from: li.querySelector('[data-tf-linkfrom]')?.selectedOptions[0]?.textContent, what: li.querySelector('[data-tf-linkwhat]')?.value}));
            assert.match(link.from, /Qui/); assert.strictEqual(link.what, 'birth_date');
            assert.ok(!await p.$('#workspace [data-gs-row]:has([data-gs-label][value="Rôle"]) [data-tf-linkset]'));
            // un champ Texte de premier niveau : le réglage 🔗 avec « la personne de la fiche »
            await p.click('#workspace .h-be-field[data-be-type="text"] [data-tf-linkset] > summary'); // le réglage se déplie
            const t0 = await p.$('#workspace .h-be-field[data-be-type="text"] [data-tf-linkfrom]'); assert.ok(t0);
            await t0.selectOption('self'); await sleep(200);
            const opts = await p.$$eval('#workspace .h-be-field[data-be-type="text"] [data-tf-linkwhat] option', o => o.map(x => x.value)); assert.ok(opts.includes('occupation') && opts.includes('birth_date'));
            await p.selectOption('#workspace .h-be-field[data-be-type="text"] [data-tf-linkwhat]', 'occupation'); await sleep(200);
            // le total tout seul est réglé sur « Valeur »
            assert.match(await p.$eval('#workspace .h-be-field:has([data-be="label"][value="Inventaire après décès"]) [data-tf-sumkey]', s => s.selectedOptions[0].textContent), /Valeur/);
            await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 10000}); await sleep(300);
            const defs = JSON.parse(php(String.raw`echo json_encode(array_values(array_filter(custom_blocks_defs($pdo), fn($x) => $x['name'] === 'Baptême VALOMBRE')), JSON_UNESCAPED_UNICODE);`));
            assert.strictEqual(defs.length, 1); NEWDEF = defs[0].id;
            const f = defs[0].fields; const tx = f.find(x => x.type === 'text'); assert.deepStrictEqual([tx.linkFrom, tx.linkWhat], ['self', 'occupation']);
            const gp = f.find(x => x.tf === 'godparents'); assert.strictEqual(gp.sub.find(s => s.label === 'Né(e) le').linkWhat, 'birth_date');
            assert.ok(f.find(x => x.tf === 'probate').sumKey);
        });

        await t('📦 Mes tout faits : enregistrer un groupe, le retrouver dans la palette, renommer, supprimer (↶ Annuler) ; le bloc déjà fait ne bouge pas ; clé dans « 💾 Réglages enregistrés »', async () => {
            await openEditor(NEWDEF);
            await p.click('#workspace .h-be-field:has([data-be="label"][value="Parrain et marraine"]) [data-tf-saveas]'); await sleep(400);
            let mine = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-champs-toutfaits') || '{}').list || []);
            assert.strictEqual(mine.length, 1); assert.strictEqual(mine[0].field.sub.length, 6);
            assert.ok(await p.$(`#workspace [data-fp-cat="toutfaits"] [data-be-add="tfu:${mine[0].id}"]`), 'dans la palette');
            await p.click(`#workspace [data-be-add="tfu:${mine[0].id}"]`); await sleep(400);
            assert.strictEqual(await p.$$eval('#workspace .h-be-field[data-be-type="group"]', r => r.length), 3, 'posé une 2e fois');
            await p.click('#workspace [data-tf-manage]'); await p.waitForSelector('dialog[open] [data-tf-my]');
            await p.fill('dialog[open] [data-tf-myname]', 'Mes parrains'); await p.dispatchEvent('dialog[open] [data-tf-myname]', 'change'); await sleep(200);
            mine = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-champs-toutfaits')).list); assert.strictEqual(mine[0].name, 'Mes parrains');
            await p.click('dialog[open] [data-tf-mydel]'); await sleep(300);
            assert.strictEqual((await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-champs-toutfaits')).list)).length, 0);
            await toastUndo('Mes parrains');
            mine = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-champs-toutfaits')).list); assert.strictEqual(mine.length, 1); assert.strictEqual(mine[0].name, 'Mes parrains');
            await closeDialogs();
            assert.ok(/'genealogie-champs-toutfaits'/.test(fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8')) && /'genealogie-champs-toutfaits'/.test(fs.readFileSync(path.join(root, 'api.php'), 'utf8')));
            const before = JSON.parse(php(String.raw`echo json_encode(array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${NEWDEF}))[0]['fields'], JSON_UNESCAPED_UNICODE);`));
            await p.evaluate(() => window.LCNDA_EXT.toutFaits.saveMine([])); // tout supprimé
            const after = JSON.parse(php(String.raw`echo json_encode(array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${NEWDEF}))[0]['fields'], JSON_UNESCAPED_UNICODE);`));
            assert.deepStrictEqual(after, before, 'le bloc ne bouge pas');
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        let E3 = 0;
        await t('🔗 « Remplir » : lu dans la fiche ; changer propose « Modifier aussi dans la fiche » (↶ Annuler) ou « Détacher » ; enregistrer sans choisir détache', async () => {
            sql(`UPDATE persons SET occupation='couturière' WHERE id=${ID.jeanne}; UPDATE events SET date_text='12 mai 1885' WHERE id=${ID.ev_pierre};`);
            E3 = save({nai: '', lieu: '', parrains: [{_id: 'rccc333', qui: ID.jeanne}], frais: [{quoi: 'Copie', mt: 12.5}, {quoi: 'Timbre', mt: 3}], sante: [{mal: 'Rougeole'}]});
            E3 = E3.id; loaded(E3);
            await openFiche();
            const txt = await p.textContent(card());
            assert.match(txt, /12 mai 1885/); assert.match(txt, /couturière/); assert.match(txt, /Total « Montant » : 15,5/); assert.match(txt, /Rougeole/);
            assert.ok(await p.$(`${card()} [data-tf-lk]`), '🔗 montré');
            assert.ok(await p.$(`${card()} [data-tf-warn]`), '⚠ (la cote de la source supprimée)');
            await p.$eval(`${card()} [data-h-cb-edit="${E3}"]`, b => b.click()); await p.waitForSelector(`${fx('nai')} [data-tf-link]`, {timeout: 10000});
            assert.match(await p.textContent(`${fx('nai')} [data-tf-link]`), /Lu dans la fiche : Date de naissance — Pierre MAZAUD/);
            assert.match(await p.textContent(`${fx('frais')} [data-tf-total]`), /15,5/);
            await p.fill(`${fx('nai')} [name="f_nai"]`, '13 mai 1885'); await sleep(200);
            await p.waitForSelector(`${fx('nai')} [data-tf-push]`);
            await p.click(`${fx('nai')} [data-tf-push]`); await sleep(600);
            assert.strictEqual(php(`echo $pdo->query('SELECT date_text FROM events WHERE id=${ID.ev_pierre}')->fetchColumn();`), '13 mai 1885', 'écrit dans la fiche');
            await toastUndo('Modifié aussi dans la fiche');
            assert.strictEqual(php(`echo $pdo->query('SELECT date_text FROM events WHERE id=${ID.ev_pierre}')->fetchColumn();`), '12 mai 1885', '↶ Annuler remet l’ancienne date');
            assert.ok(await p.$(`${fx('nai')} [data-tf-off]`), 'de nouveau le choix');
            // une ligne du groupe : le métier lu chez Jeanne, changé sans choisir → détaché à l'enregistrement
            const met = `${D} [data-fx="parrains__rccc333__met"]`;
            assert.match(await p.textContent(`${met} [data-tf-link]`), /Métier — Jeanne LACOMBE/);
            await p.fill(`${met} [name="f_parrains__rccc333__met"]`, 'brodeuse à façon'); await sleep(200);
            await p.click(`${fx('nai')} [data-tf-off]`); await sleep(200);
            assert.match(await p.textContent(`${fx('nai')} [data-tf-link]`), /Détaché/);
            // la saisie du total suit les lignes
            await p.fill(`${D} [data-fx="frais"] [data-gp-row]:first-child [name$="__mt"]`, '20'); await sleep(300);
            assert.match(await p.textContent(`${fx('frais')} [data-tf-total]`), /23/);
            await p.click('dialog[open] [type=submit], dialog[open] .dialog-actions .button:not(.secondary)').catch(() => {});
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            const s = stored(E3);
            assert.deepStrictEqual(s._links, {nai: 'off', 'parrains/rccc333/met': 'off'}); assert.strictEqual(s.nai, '13 mai 1885'); assert.strictEqual(s.parrains[0].met, 'brodeuse à façon');
            assert.strictEqual(s.sante[0].mal, 'Rougeole', 'santé gardée');
            assert.strictEqual(php(`echo $pdo->query('SELECT occupation FROM persons WHERE id=${ID.jeanne}')->fetchColumn();`), 'couturière', 'la fiche de Jeanne n’a pas changé');
            await p.waitForFunction(s2 => /brodeuse à façon/.test(document.querySelector(s2)?.textContent || ''), card(), {timeout: 15000});
            // Relier de nouveau
            await p.$eval(`${card()} [data-h-cb-edit="${E3}"]`, b => b.click()); await p.waitForSelector(`${fx('nai')} [data-tf-on]`, {timeout: 10000});
            await p.click(`${fx('nai')} [data-tf-on]`);
            await p.click('dialog[open] [type=submit], dialog[open] .dialog-actions .button:not(.secondary)').catch(() => {});
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            assert.deepStrictEqual(stored(E3)._links, {'parrains/rccc333/met': 'off'});
            await p.waitForFunction(s2 => /12 mai 1885/.test(document.querySelector(s2)?.textContent || ''), card(), {timeout: 15000});
        });

        await t('consultation (kiosque) : lecture seule, ni barre 🔗 ni santé ; « Modifier aussi dans la fiche » refusé par le serveur', async () => {
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                await openFiche(q);
                const txt = await q.textContent(card()); assert.match(txt, /12 mai 1885/); assert.ok(!/Rougeole|Typhoïde/.test(txt), 'santé jamais en consultation');
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} input, ${card()} [data-tf-link]`));
                const r = await q.evaluate(([pid]) => window.LCNDA_APP.api('toutfaits_link_push', {}, {method: 'POST', body: {kind: 'person', id: pid, what: 'occupation', value: 'x'}}).then(() => 'ok', e => 'refusé : ' + e.message), [ID.jeanne]);
                assert.match(r, /^refusé/); assert.strictEqual(php(`echo $pdo->query('SELECT occupation FROM persons WHERE id=${ID.jeanne}')->fetchColumn();`), 'couturière');
                await c2.close();
            } finally { kioskOn(false); }
        });

        await t('390 px, clair et sombre : palette 📦, éditeur, « Remplir » et la fiche ne débordent pas', async () => {
            await ctx.close();
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await ready(q);
                await q.evaluate(th => { if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); document.documentElement.dataset.theme = 'dark'; } }, theme);
                const over = sel => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, datalist'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${NEWDEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${NEWDEF}"]`); await q.waitForSelector('#workspace [data-fp-cat="toutfaits"]'); await sleep(500);
                await q.evaluate(() => document.querySelectorAll('#workspace [data-tf-linkset], #workspace [data-fp-cat]').forEach(d => { d.open = true; })); await sleep(300);
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.evaluate(s => document.querySelector(s)?.scrollIntoView(), card()); await sleep(600);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="${E3}"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-tf-link]'); await sleep(500);
                await q.fill('dialog[open] [name="f_lieu"]', 'Brive').catch(() => {}); await sleep(300);
                o = await over('dialog[open] *'); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} « Remplir » : ${JSON.stringify(o)}`);
                if (theme === 'dark') assert.strictEqual(await q.evaluate(() => document.documentElement.dataset.theme), 'dark');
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
