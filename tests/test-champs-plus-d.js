#!/usr/bin/env node
/* 🧩 Champs des blocs, lot D : les réglages et sortes communs (assets/js/heritage-champs-registre.js, heritage-champs-plus-d.js ;
 *  serveur : lib/champs_plus.php, lib/heritage_more.php).
 *  36 🔁 Groupe de champs répétable (sous-champs de n'importe quelle sorte, jamais un groupe ni une note privée ; ＋ 🗑 ↑ ↓ ↶ Annuler ;
 *     valeurs, obligatoire, format, affichage conditionnel et texte faits par le serveur) ; 37 🕓 Dates de saisie et de modification ;
 *  38 🔒 Verrouillé une fois validé (« ✔ Valider » / « 🔓 Déverrouiller », imposé par le serveur) ; 39 🎨 Couleur selon la valeur
 *     (UI.colorField) ; 40 Format attendu (chiffres, lettres, année, cote « 3 E 45/12 », masque simple ; message clair, vérifié par le serveur).
 *  Consultation (kiosque) en lecture seule ; 390 px clair et sombre ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-d.js */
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

const SUBS = [
    {key: 'nom', type: 'text', label: 'Prénom', required: true, fmt: 'letters'},
    {key: 'ne', type: 'date', label: 'Né le'},
    {key: 'qui', type: 'person', label: 'Fiche'},
    {key: 'jumeau', type: 'checkbox', label: 'Jumeau'},
    {key: 'rang', type: 'text', label: 'Rang', condKey: 'jumeau', condOp: 'checked'},
    {key: 'note', type: 'stars', label: 'Note'},
    {key: 'dedans', type: 'group', label: 'Groupe dans un groupe'},
    {key: 'secret', type: 'privnote', label: 'Secret'},
    {key: 'photo', type: 'media', label: 'Photo'},
];
const FIELDS = [
    {key: 'cote', type: 'text', label: 'Cote', fmt: 'cote', lockable: true, colorRules: [{op: 'contains', val: 'E', color: '#FFD966'}, {op: 'equals', val: 'x', color: 'rouge'}]},
    {key: 'annee', type: 'text', label: 'Année', fmt: 'mask', mask: '9999'},
    {key: 'statut', type: 'select', label: 'Statut', options: ['à vérifier', 'vérifié'], colorRules: JSON.stringify([{op: 'equals', val: 'vérifié', color: '#b6e3b6'}])},
    {key: 'nb', type: 'number', label: 'Enfants nés', colorRules: [{op: 'gt', val: '5', color: '#f4b6b6'}]},
    {key: 'enfants', type: 'group', label: 'Enfants', rowName: 'Enfant', sub: JSON.stringify(SUBS)},
    {key: 'quand', type: 'stamps', label: 'Suivi', show: 'both', time: true},
];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champsd-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jeanne','LACOMBE','female','deceased')"); $ids['jeanne'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Paul','DURAND','male','living')"); $ids['paul'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    /** enregistrer une ligne par le serveur : {id} ou {err} */
    const save = (data, id = 0, person = ID.jeanne) => JSON.parse(php(String.raw`try { echo json_encode(save_custom_block_entry($pdo, ['id' => ${id}, 'block_id' => ${DEF}, 'person_id' => ${person}, 'data' => json_decode(<<<'J'
${JSON.stringify(data)}
J, true)])); } catch (Throwable $e) { echo json_encode(['err' => $e->getMessage()], JSON_UNESCAPED_UNICODE); }`));
    const stored = id => JSON.parse(php(String.raw`$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([${id}]); echo $s->fetchColumn();`));

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : réglages nettoyés (groupe sans groupe ni note privée ni média, couleurs valables, format, verrou) ; les anciens champs inchangés', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify(FIELDS)}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Registre VALOMBRE', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'types' => custom_field_types()], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        assert.ok(out.types.includes('group') && out.types.includes('stamps'), 'group et stamps connus du serveur');
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        assert.deepStrictEqual(by.cote.colorRules, [{op: 'contains', val: 'E', color: '#ffd966'}], 'une couleur invalide est retirée');
        assert.strictEqual(by.cote.lockable, true); assert.strictEqual(by.cote.fmt, 'cote');
        assert.deepStrictEqual([by.annee.fmt, by.annee.mask], ['mask', '9999']);
        assert.deepStrictEqual(by.statut.colorRules, [{op: 'equals', val: 'vérifié', color: '#b6e3b6'}], 'règles envoyées en texte JSON');
        assert.ok(!('lockable' in by.statut) && !('fmt' in by.statut) && !('colorRules' in by.enfants), 'rien d’ajouté aux champs qui ne s’en servent pas');
        assert.deepStrictEqual(by.enfants.sub.map(s => s.key), ['nom', 'ne', 'qui', 'jumeau', 'rang', 'note'], 'ni groupe, ni note privée, ni média dans un groupe');
        assert.strictEqual(by.enfants.rowName, 'Enfant'); assert.strictEqual(by.enfants.sub[0].fmt, 'letters'); assert.strictEqual(by.enfants.sub[0].required, true);
        assert.deepStrictEqual([by.enfants.sub[4].condKey, by.enfants.sub[4].condOp], ['jumeau', 'checked']);
        assert.deepStrictEqual([by.quand.show, by.quand.time], ['both', true]);
    });

    let E1 = 0;
    await t('serveur : 36 lignes du groupe nettoyées (ligne vide retirée, sous-champ caché par sa condition non gardé, sortes du registre) et son texte', async () => {
        const r = save({cote: '3 E 45/12', annee: '1885', statut: 'vérifié', nb: '7', enfants: [
            {_id: 'raaa111', nom: 'Jean', ne: '12 mai 1885', qui: ID.pierre, jumeau: 1, rang: '2', note: 4, intrus: '<b>x</b>'},
            {_id: 'bad id!', nom: '', ne: '', jumeau: 0},
            {nom: 'Marie', ne: 'vers 1887', jumeau: 0, rang: 'caché', qui: ID.paul},
        ]});
        assert.ok(r.id > 0, JSON.stringify(r)); E1 = r.id;
        const v = stored(E1);
        assert.strictEqual(v.enfants.length, 2, 'la ligne vide est retirée');
        assert.deepStrictEqual(v.enfants[0], {_id: 'raaa111', nom: 'Jean', ne: '12 mai 1885', qui: ID.pierre, jumeau: 1, rang: '2', note: 4});
        assert.ok(/^r[0-9a-f]{8}$/.test(v.enfants[1]._id), 'un identifiant de ligne neuf');
        assert.ok(!('rang' in v.enfants[1]), 'Rang caché (pas jumeau) : pas gardé'); assert.strictEqual(v.enfants[1].qui, ID.paul);
        const txt = php(String.raw`$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${DEF}))[0]; $f = array_values(array_filter($def['fields'], fn($x) => $x['key'] === 'enfants'))[0];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([${E1}]); echo champs_plus_text($f, json_decode($s->fetchColumn(), true)['enfants']);`);
        assert.strictEqual(txt, '1. Prénom : Jean, Né le : 12 mai 1885, Jumeau : oui, Rang : 2, Note : 4 ; 2. Prénom : Marie, Né le : vers 1887');
        // relu pour la fiche : les noms des personnes ; 🔒 en consultation, jamais un vivant
        const own = JSON.parse(php(String.raw`$b = array_values(array_filter(custom_blocks_for_person($pdo, ${ID.jeanne}), fn($x) => (int) $x['id'] === ${DEF}))[0]; echo json_encode($b['entries'][0]['data']['enfants'], JSON_UNESCAPED_UNICODE);`));
        assert.strictEqual(own[0]._people.qui.last_name, 'MAZAUD'); assert.strictEqual(own[1]._people.qui.last_name, 'DURAND');
        kioskOn(true);
        try { const k = JSON.parse(php(String.raw`$b = array_values(array_filter(custom_blocks_for_person($pdo, ${ID.jeanne}), fn($x) => (int) $x['id'] === ${DEF}))[0]; echo json_encode($b['entries'][0]['data']['enfants'], JSON_UNESCAPED_UNICODE);`));
            assert.strictEqual(k[0]._people.qui.last_name, 'MAZAUD'); assert.strictEqual(k[1]._people.qui.first_name, 'Personne vivante'); assert.strictEqual(k[1].qui, 0);
            assert.ok(!JSON.stringify(k).includes('DURAND'), 'consultation : le vivant jamais nommé');
        } finally { kioskOn(false); }
    });

    await t('serveur : 40 format attendu vérifié (cote, masque, lettres dans une ligne du groupe) ; obligatoire dans une ligne', async () => {
        let r = save({cote: 'abc', annee: '1885'}); assert.match(r.err || '', /« Cote » : Une cote d’archives, par exemple 3 E 45\/12\./);
        r = save({cote: '2 MI 120', annee: '18a5'}); assert.match(r.err || '', /« Année » : Le format attendu est « 9999 », par exemple 1234/);
        r = save({annee: '1885', enfants: [{nom: 'Jean'}, {nom: 'R2D2'}]}); assert.match(r.err || '', /« Prénom » \(ligne 2 de « Enfants »\) : Seulement des lettres/);
        r = save({enfants: [{ne: '1890'}]}); assert.match(r.err || '', /Le champ « Prénom » est obligatoire\. \(ligne 1 de « Enfants »\)/);
        for (const ok of ['3 E 45/12', '2 MI 120', '4E12', '1 J 5', '']) { r = save({cote: ok}); assert.ok(r.id, `${ok} : ${r.err}`); php(`$pdo->exec('DELETE FROM custom_block_entries WHERE id=${r.id}');`); }
    });

    await t('serveur : 38 un champ validé garde sa valeur jusqu’à « 🔓 Déverrouiller » ; une valeur vide n’est pas validée', async () => {
        let r = save({cote: '3 E 45/12', annee: '1885', _lock: ['cote', 'annee']}, E1);
        let v = stored(E1); assert.ok(r.id && v._locks?.cote?.at, JSON.stringify(v)); assert.ok(!v._locks.annee, 'Année n’est pas verrouillable');
        r = save({cote: '9 Z 9', annee: '1886', _locks: {}}, E1); v = stored(E1);
        assert.strictEqual(v.cote, '3 E 45/12', 'la page ne peut pas changer un champ validé'); assert.strictEqual(v.annee, '1886'); assert.ok(v._locks.cote);
        r = save({cote: 'faux', annee: '1886'}, E1); assert.ok(r.id, 'la valeur envoyée est ignorée avant le contrôle du format');
        r = save({cote: '9 Z 9', annee: '1886', _unlock: ['cote']}, E1); v = stored(E1);
        assert.strictEqual(v.cote, '9 Z 9'); assert.ok(!('_locks' in v), 'déverrouillé');
        r = save({cote: '', _lock: ['cote']}, E1); v = stored(E1); assert.ok(!('_locks' in v), 'vide : rien à valider');
        save({cote: '3 E 45/12', annee: '1885', statut: 'vérifié', nb: '7', enfants: [{_id: 'raaa111', nom: 'Jean', jumeau: 1, rang: '2'}]}, E1);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('group') && window.LCNDA_FIELDS?.get('stamps') && window.LCNDA_FIELDS?.get('auto') && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog && window.LCNDA_UI?.colorField, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(400); };
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async (q = p, who = ID.pierre) => { if (q === p) await closeDialogs(); await q.evaluate(i => window.LCNDA_APP.openPersonById(i), who); await shown(q); await sleep(400); };
        const D = 'dialog[open] form', fx = k => `${D} [data-fx="${k}"]`;
        const row = k => `#workspace [data-be-i]:has(> .h-be-field-head [data-be="label"][value="${k}"])`;
        const defNow = () => JSON.parse(php(String.raw`$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${DEF}))[0]; echo json_encode(array_column($def['fields'], null, 'key'), JSON_UNESCAPED_UNICODE);`));

        await t('registre : 🔁 Groupe et 🕓 Dates de saisie dans la palette ; outils du registre (format, couleur) comme le serveur', async () => {
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS; const f = {key: 'c', type: 'text', fmt: 'cote'}, m = {key: 'm', type: 'text', fmt: 'mask', mask: 'AA-999'};
                return {cat: [F.get('group').cat, F.get('stamps').cat], ok: ['3 E 45/12', '2 MI 120', '4E12'].map(x => F.formatError(f, x)), bad: F.formatError(f, 'abc'), mask: [F.formatError(m, 'AB-123'), F.formatError(m, 'A1-123')],
                    col: [F.colorFor({key: 'n', type: 'number', colorRules: [{op: 'gt', val: '5', color: '#F4B6B6'}]}, 7), F.colorFor({key: 'n', type: 'number', colorRules: [{op: 'gt', val: '5', color: '#f4b6b6'}]}, 3)],
                    formatable: [F.formatable({type: 'text'}), F.formatable({type: 'stars'}), F.formatable({type: 'group'})]}; });
            assert.deepStrictEqual(r.cat, ['text', 'dates']); assert.deepStrictEqual(r.ok, ['', '', '']); assert.match(r.bad, /cote d’archives, par exemple 3 E 45\/12/);
            assert.strictEqual(r.mask[0], ''); assert.match(r.mask[1], /« AA-999 », par exemple AB-123 \(9 = un chiffre, A = une lettre/); assert.ok(!/\\d|\[|\^/.test(r.mask[1]), 'jamais d’expression montrée');
            assert.deepStrictEqual(r.col, ['#f4b6b6', '']); assert.deepStrictEqual(r.formatable, [true, false, false]);
            await openEditor(DEF);
            assert.ok(await p.$('#workspace [data-fp-cat="text"] [data-be-add="group"]') && await p.$('#workspace [data-fp-cat="dates"] [data-be-add="stamps"]'));
        });

        await t('éditeur : sous-champs du groupe (＋, 🗑 ↶ Annuler, ↑), réglages 38-40 (verrou, format, couleur par UI.colorField) enregistrés', async () => {
            await openEditor(DEF);
            const g = row('Enfants');
            assert.deepStrictEqual(await p.$$eval(`${g} [data-gs-row]`, x => x.map(e => e.dataset.key)), ['nom', 'ne', 'qui', 'jumeau', 'rang', 'note']);
            assert.strictEqual(await p.$eval(`${g} [data-gs-row][data-key="nom"] [data-gsbe="fmt"]`, e => e.value), 'letters');
            const opts = await p.$$eval(`${g} [data-gs-addtype] option`, x => x.map(o => o.value));
            assert.ok(opts.includes('number') && opts.includes('stars') && !opts.includes('group') && !opts.includes('privnote') && !opts.includes('media') && !opts.includes('stamps'), opts.join(','));
            await p.selectOption(`${g} [data-gs-addtype]`, 'number'); await p.click(`${g} [data-gs-add]`); await sleep(200);
            await p.fill(`${g} [data-gs-row]:last-child [data-gs-label]`, 'Âge'); await p.press(`${g} [data-gs-row]:last-child [data-gs-label]`, 'Tab'); await sleep(200);
            await p.click(`${g} [data-gs-row][data-key="note"] [data-gs-del]`); await sleep(200);
            assert.ok(!await p.$(`${g} [data-gs-row][data-key="note"]`), 'retiré tout de suite');
            await toastUndo('Sous-champ'); assert.ok(await p.$(`${g} [data-gs-row][data-key="note"]`), '↶ Annuler le remet');
            await p.click(`${g} [data-gs-row]:last-child [data-gs-up]`); await sleep(200);
            const keys = await p.$$eval(`${g} [data-gs-row]`, x => x.map(e => e.querySelector('[data-gs-label]').value));
            assert.deepStrictEqual(keys, ['Prénom', 'Né le', 'Fiche', 'Jumeau', 'Rang', 'Âge', 'Note']);
            // 40 : format d'un champ texte ; 38 : verrou ; 39 : une règle de couleur (UI.colorField)
            const st = row('Statut'), an = row('Année');
            assert.ok(await p.$(`${st} [data-fx-behd]`) && !await p.$(`${st} [data-be="fmt"]`), 'une liste de choix n’a pas de format');
            assert.strictEqual(await p.$eval(`${an} [data-be="fmt"]`, e => e.value), 'mask'); assert.ok(await p.$eval(`${an} [data-fx-maskwrap]`, e => !e.hidden));
            await p.$eval(`${an} [data-fx-behd]`, d => { d.open = true; });
            await p.selectOption(`${an} [data-be="fmt"]`, 'year'); await sleep(100); assert.ok(await p.$eval(`${an} [data-fx-maskwrap]`, e => e.hidden), 'le masque se cache');
            await p.$eval(`${st} [data-fx-behd]`, d => { d.open = true; });
            await p.check(`${st} [data-be="lockable"]`);
            await p.click(`${st} [data-fx-cradd]`); await p.waitForSelector(`${st} [data-fx-crrow]:nth-child(2) .ui-color`, {timeout: 5000});
            await p.selectOption(`${st} [data-fx-crrow]:nth-child(2) [data-fx-crop]`, 'equals'); await p.fill(`${st} [data-fx-crrow]:nth-child(2) [data-fx-crval]`, 'à vérifier');
            await p.$eval(`${st} [data-fx-crrow]:nth-child(2) .ui-color input`, i => { i.value = '#f9cb9c'; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(200);
            await p.click(`${st} [data-fx-crrow]:nth-child(1) [data-fx-crdel]`); await toastUndo('Règle');
            assert.strictEqual(await p.$$eval(`${st} [data-fx-crrow]`, x => x.length), 2, '↶ Annuler remet la règle');
            assert.ok(!await p.$(`${st} input[type=color]`), 'la couleur se choisit avec la pastille de l’app');
            await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 10000}); await sleep(300);
            const d = defNow();
            assert.deepStrictEqual(d.enfants.sub.map(s => s.label), ['Prénom', 'Né le', 'Fiche', 'Jumeau', 'Rang', 'Âge', 'Note']); assert.strictEqual(d.enfants.sub[5].type, 'number');
            assert.strictEqual(d.annee.fmt, 'year'); assert.strictEqual(d.statut.lockable, true);
            assert.deepStrictEqual(d.statut.colorRules, [{op: 'equals', val: 'vérifié', color: '#b6e3b6'}, {op: 'equals', val: 'à vérifier', color: '#f9cb9c'}]);
            assert.deepStrictEqual(d.cote.colorRules, [{op: 'contains', val: 'E', color: '#ffd966'}], 'les autres champs inchangés'); assert.strictEqual(d.cote.lockable, true);
        });

        let E2 = 0;
        await t('« Remplir » : 40 message clair et refus, 36 lignes (＋, condition, 🗑 ↶, ↑ ↶), 38 « ✔ Valider » ; serveur, affichage (39 couleur, 🔒, 37 dates)', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector(`${fx('enfants')} [data-gp-add]`, {timeout: 10000});
            assert.match(await p.textContent(fx('quand')), /Notées toutes seules/);
            // 40 : la cote
            await p.fill(`${fx('cote')} input[name="f_cote"]`, 'abc'); await p.press(`${fx('cote')} input[name="f_cote"]`, 'Tab'); await sleep(100);
            assert.match(await p.textContent(`${fx('cote')} [data-fx-fmtmsg]`), /Une cote d’archives, par exemple 3 E 45\/12\./);
            assert.strictEqual(await p.getAttribute(`${fx('cote')} input[name="f_cote"]`, 'placeholder'), '3 E 45/12');
            await p.fill(`${fx('annee')} input[name="f_annee"]`, '85');
            let posted = 0; const onReq = r => { if (/save_custom_block_entry/.test(r.url())) posted++; }; p.on('request', onReq);
            await p.click('dialog[open] .modal-actions button[type=submit]'); await sleep(500);
            assert.strictEqual(posted, 0, 'rien n’est envoyé tant que le format n’est pas bon'); assert.ok(await p.$(fx('cote')), 'la fenêtre reste ouverte');
            await p.fill(`${fx('cote')} input[name="f_cote"]`, '3 E 45/12'); await p.press(`${fx('cote')} input[name="f_cote"]`, 'Tab');
            assert.ok(await p.$eval(`${fx('cote')} [data-fx-fmtmsg]`, e => e.hidden), 'message retiré');
            await p.fill(`${fx('annee')} input[name="f_annee"]`, '1885');
            await p.selectOption(`${fx('statut')} select`, 'vérifié');
            // 36 : trois lignes
            const rows = `${fx('enfants')} [data-gp-row]`, add = async (nom, ne) => { await p.click(`${fx('enfants')} [data-gp-add]`); await sleep(150); const last = `${rows}:last-child`; await p.fill(`${last} [data-fx$="__nom"] input`, nom); await p.fill(`${last} [data-fx$="__ne"] input`, ne); };
            await add('Jean', '12 mai 1885');
            assert.ok(await p.$eval(`${rows}:first-child [data-fx$="__rang"]`, e => e.hidden), 'Rang caché tant que « Jumeau » n’est pas coché');
            await p.check(`${rows}:first-child [data-fx$="__jumeau"] input`); await sleep(200);
            assert.ok(await p.$eval(`${rows}:first-child [data-fx$="__rang"]`, e => !e.hidden), 'Rang montré'); await p.fill(`${rows}:first-child [data-fx$="__rang"] input`, '2');
            await add('Marie', 'vers 1887'); await add('Paul', '1890');
            assert.deepStrictEqual(await p.$$eval(`${rows} [data-gp-n]`, x => x.map(e => e.textContent)), ['1', '2', '3']);
            const names = () => p.$$eval(`${rows} [data-fx$="__nom"] input`, x => x.map(e => e.value));
            await p.click(`${rows}:nth-child(2) [data-gp-del]`); await sleep(150); assert.deepStrictEqual(await names(), ['Jean', 'Paul'], 'retirée tout de suite');
            await toastUndo('Ligne 2'); assert.deepStrictEqual(await names(), ['Jean', 'Marie', 'Paul'], '↶ Annuler la remet à sa place');
            await p.click(`${rows}:nth-child(3) [data-gp-up]`); await sleep(150); assert.deepStrictEqual(await names(), ['Jean', 'Paul', 'Marie']);
            await toastUndo('Ligne 3'); assert.deepStrictEqual(await names(), ['Jean', 'Marie', 'Paul'], '↶ Annuler remet l’ordre');
            assert.ok(await p.$eval(`${rows}:first-child [data-gp-up]`, b => b.disabled) && await p.$eval(`${rows}:last-child [data-gp-down]`, b => b.disabled));
            await p.click(`${rows}:nth-child(3) [data-gp-up]`); await sleep(150);
            // 40 dans une ligne : des lettres seulement
            await p.fill(`${rows}:nth-child(2) [data-fx$="__nom"] input`, 'P4ul'); await p.press(`${rows}:nth-child(2) [data-fx$="__nom"] input`, 'Tab');
            assert.match(await p.textContent(`${rows}:nth-child(2) [data-fx-fmtmsg]`), /Seulement des lettres/); await p.fill(`${rows}:nth-child(2) [data-fx$="__nom"] input`, 'Paul');
            // 38 : « ✔ Valider » la cote
            await p.click(`${fx('cote')} [data-fx-validate]`); await sleep(150);
            assert.ok(await p.$eval(`${fx('cote')} input[name="f_cote"]`, e => e.disabled), 'verrouillée tout de suite'); assert.match(await p.textContent(`${fx('cote')} [data-fx-lockbar]`), /verrouillé à l’enregistrement/);
            await toastUndo('validé'); assert.ok(await p.$eval(`${fx('cote')} input[name="f_cote"]`, e => !e.disabled), '↶ Annuler');
            await p.click(`${fx('cote')} [data-fx-validate]`); await sleep(150);
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000}); p.off('request', onReq);
            await p.waitForFunction(s => /Marie/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 15000});
            E2 = Number(php(String.raw`echo $pdo->query('SELECT id FROM custom_block_entries WHERE person_id=${ID.pierre} ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            const v = stored(E2);
            assert.strictEqual(v.cote, '3 E 45/12'); assert.ok(v._locks?.cote?.at); assert.strictEqual(v.annee, '1885');
            assert.deepStrictEqual(v.enfants.map(r => [r.nom, r.ne, r.jumeau, r.rang ?? null]), [['Jean', '12 mai 1885', 1, '2'], ['Paul', '1890', 0, null], ['Marie', 'vers 1887', 0, null]]);
            assert.ok(v.enfants.every(r => /^r[a-z0-9]{3,15}$/.test(r._id)), 'chaque ligne garde son identifiant');
            // l'affichage : 39 couleurs, 🔒, 36 lignes, 37 dates
            const c = card();
            assert.strictEqual(await p.$eval(`${c} .data-row:has(dt:text-is("Cote")) [data-fx-tint]`, e => e.dataset.fxTint), '#ffd966');
            assert.strictEqual(await p.$eval(`${c} .data-row:has(dt:text-is("Statut")) [data-fx-tint]`, e => e.dataset.fxTint), '#b6e3b6');
            assert.ok(await p.$eval(`${c} .data-row:has(dt:text-is("Statut")) [data-fx-tint]`, e => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'));
            assert.match(await p.getAttribute(`${c} .data-row:has(dt:text-is("Cote")) [data-fx-locked]`, 'title'), /^Validé le \d/);
            assert.deepStrictEqual(await p.$$eval(`${c} .h-gp-view > li`, x => x.map(e => [...e.querySelectorAll('.h-gp-cell')].map(g => `${g.querySelector('dt').textContent}=${g.querySelector('dd').textContent.trim()}`).join(' | '))),
                ['Prénom=Jean | Né le=12 mai 1885 | Jumeau=✅ oui | Rang=2', 'Prénom=Paul | Né le=1890 | Jumeau=—', 'Prénom=Marie | Né le=vers 1887 | Jumeau=—']);
            assert.match(await p.textContent(`${c} .h-fx-stamps`), /Saisie le \d{1,2}(er)? \S+ \d{4} à \d\d:\d\d/);
            assert.ok(!await p.$(`${c} input, ${c} textarea, ${c} [data-fx-validate], ${c} [data-fx-unlock]`), 'l’affichage ne contient rien à remplir');
            const txt = await p.evaluate(d => { const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => Number(x.id) === d), e = b.entries[0]; return Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})])); }, DEF);
            assert.strictEqual(txt.enfants, '1. Prénom : Jean, Né le : 12 mai 1885, Jumeau : oui, Rang : 2 ; 2. Prénom : Paul, Né le : 1890 ; 3. Prénom : Marie, Né le : vers 1887');
            assert.match(txt.quand, /^Saisie le /);
        });

        await t('« Modifier » : le champ validé est verrouillé ; « 🔓 Déverrouiller » (↶) puis changé ; 37 la date de modification apparaît', async () => {
            php(String.raw`$pdo->exec("UPDATE custom_block_entries SET created_at='2026-01-05 09:30:00', updated_at='2026-01-05 09:30:00' WHERE id=${E2}");`);
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="${E2}"]`, b => b.click()); await p.waitForSelector(`${fx('cote')} [data-fx-lockbar]`, {timeout: 10000});
            assert.ok(await p.$eval(`${fx('cote')} input[name="f_cote"]`, e => e.disabled)); assert.match(await p.textContent(`${fx('cote')} [data-fx-lockbar]`), /Validé le/);
            assert.match(await p.textContent(fx('quand')), /Saisie le 5 janvier 2026/);
            assert.strictEqual(await p.$$eval(`${fx('enfants')} [data-gp-row]`, x => x.length), 3, 'les lignes reviennent');
            await p.click(`${fx('cote')} [data-fx-unlock]`); await sleep(150); assert.ok(await p.$eval(`${fx('cote')} input[name="f_cote"]`, e => !e.disabled));
            await toastUndo('déverrouillé'); assert.ok(await p.$eval(`${fx('cote')} input[name="f_cote"]`, e => e.disabled), '↶ Annuler reverrouille');
            await p.click(`${fx('cote')} [data-fx-unlock]`); await sleep(150);
            await p.fill(`${fx('cote')} input[name="f_cote"]`, '4 E 1');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            await p.waitForFunction(s => /4 E 1/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 15000});
            const v = stored(E2); assert.strictEqual(v.cote, '4 E 1'); assert.ok(!('_locks' in v));
            assert.match(await p.textContent(`${card()} .h-fx-stamps`), /Saisie le 5 janvier 2026 à \d\d:30.*Modifiée le/);
            assert.ok(!await p.$(`${card()} .data-row:has(dt:text-is("Cote")) [data-fx-locked]`), 'plus de 🔒');
        });

        await t('consultation (kiosque) : lecture seule (ni « Remplir », ni « Valider »), le serveur refuse ; le vivant d’une ligne n’est pas nommé', async () => {
            save({cote: '5 E 2', enfants: [{nom: 'Paul', qui: ID.paul}]}, 0, ID.pierre);
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                await openFiche(q);
                const txt = await q.textContent(card()); assert.match(txt, /4 E 1/); assert.match(txt, /Marie/); assert.ok(!/DURAND/.test(txt), 'le vivant n’est jamais nommé');
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} input, ${card()} [data-fx-validate], ${card()} [data-fx-unlock], ${card()} [data-gp-add]`), 'rien à remplir');
                const r = await q.evaluate(([d, pid, id]) => window.LCNDA_APP.api('save_custom_block_entry', {}, {method: 'POST', body: {id, block_id: d, person_id: pid, data: {cote: '1 Z 1'}}}).then(() => 'ok', e => 'refusé : ' + e.message), [DEF, ID.pierre, E2]);
                assert.match(r, /^refusé/); assert.strictEqual(stored(E2).cote, '4 E 1');
                await c2.close();
            } finally { kioskOn(false); }
        });

        await t('390 px, clair et sombre : l’éditeur, « Remplir » et la fiche ne débordent pas', async () => {
            await ctx.close();
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await ready(q);
                await q.evaluate(th => { if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); document.documentElement.dataset.theme = 'dark'; } }, theme);
                const over = sel => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, datalist'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                await q.evaluate(() => document.querySelectorAll('#workspace [data-fx-behd]').forEach(d => { d.open = true; })); await sleep(300);
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.evaluate(s => document.querySelector(s)?.scrollIntoView(), card()); await sleep(600);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="${E2}"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="enfants"] [data-gp-row]'); await sleep(500);
                await q.click('dialog[open] [data-fx="cote"] [data-fx-validate]').catch(() => {}); await sleep(200);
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
