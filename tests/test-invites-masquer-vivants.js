#!/usr/bin/env node
'use strict';
/**
 * 👀 Ce que voient les invités (consultation / kiosque et appareils invités du réseau) — réglage du propriétaire
 * Réglages → 🔒 Confidentialité → « Masquer les personnes vivantes et confidentielles » (lib/visibilite.php vis_guests_*).
 *     node tests/test-invites-masquer-vivants.js        (sans navigateur)
 * Vérifie :
 *  - au départ (R6 de tests/test-audit-personnes.js, inchangé) : le réglage est coupé, l'invité voit les vivants comme avant ;
 *  - réglage allumé : en consultation et pour un appareil invité du réseau, ni nom, ni note, ni date, ni autre nom d'une personne
 *    vivante ou d'une fiche confidentielle dans Personnes (liste et recherche), la fiche, la recherche rapide, la carte, l'arbre,
 *    la lignée, la fiche familiale, l9b_person et l10t_person ; elles restent à leur place (« Personne vivante », « Fiche confidentielle ») ;
 *  - le propriétaire voit toujours tout ;
 *  - un invité ne peut pas changer le réglage (423), ni par save_settings ; un GET ne l'écrit pas ;
 *  - chercher le nom entier d'une personne cachée donne la même réponse que chercher un nom absent.
 * Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const GATE = 'porte-essai-invites-vivants';
const SECRETS = ['VALOMBRE', 'Odile', 'Mimi', 'secrète', 'cachée', '1987', '2015', 'Infirmière', 'Cachette'];

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : test sauté'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-invites-'));
    fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_GATE_SECRET: GATE };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], { cwd: root, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pdo->exec("INSERT INTO places(name, country, latitude, longitude) VALUES('Tulle', 'France', 45.267, 1.771)"); $tulle = (int) $pdo->lastInsertId();
$per = function ($f, $l, $g, $living, $priv, $evs) use ($pdo, $tag, $tulle) {
    $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)')->execute([$f, $l, $g, $living, $priv]); $id = (int) $pdo->lastInsertId();
    foreach ($evs as [$t, $y]) { $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text, place_id) VALUES('person',?,?,?,?,?)")->execute([$id, $tag($t), $y, (string) $y, $tulle]); }
    return $id; };
$I = [];
$I['jean'] = $per('Jean', 'MAZAUD', 'male', 'deceased', 0, [['BIRT', 1890], ['DEAT', 1960]]);
$I['marie'] = $per('Marie', 'VALOMBRE', 'female', 'living', 0, [['BIRT', 1987]]);
$I['odile'] = $per('Odile', 'LACOMBE', 'female', 'deceased', 1, [['BIRT', 1861]]);
$I['paul'] = $per('Paul', 'DURAND', 'male', 'deceased', 0, [['BIRT', 1920]]);
$pdo->exec('UPDATE persons SET is_start=1 WHERE id=' . $I['paul']);
$pdo->exec("UPDATE persons SET occupation='Infirmière' WHERE id=" . $I['marie']);
$fam = function ($a, $b, $kids) use ($pdo) { $pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $i => $k) { $pdo->prepare('INSERT INTO family_children(family_id, child_id, position) VALUES(?,?,?)')->execute([$f, $k, $i]); } return $f; };
$fam(null, $I['odile'], [$I['jean']]);
$I['fam'] = $fam($I['jean'], $I['marie'], [$I['paul']]);
$pdo->prepare("INSERT INTO events(scope, family_id, event_type_id, year, date_text, place_id) VALUES('family',?,?,2015,'2015',?)")->execute([$I['fam'], $tag('MARR'), $tulle]);
// un événement confidentiel aussi (private_events_shadow pose ses vues d'abord ; celles des invités s'y ajoutent)
$pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text, title, is_private) VALUES('person',?,?,1933,'1933','Cachette',1)")->execute([$I['jean'], $tag('RESI')]);
$pdo->prepare("INSERT INTO notes(entity_type, entity_id, title, body) VALUES('person', ?, 'Note', 'Note secrète sur Marie')")->execute([$I['marie']]);
$pdo->prepare("INSERT INTO notes(entity_type, entity_id, title, body) VALUES('person', ?, 'Note', 'Histoire cachée d’Odile')")->execute([$I['odile']]);
$pdo->prepare("INSERT INTO name_variants(person_id, type, first_name, last_name) VALUES(?, 'nickname', 'Mimi', 'VALOMBRE')")->execute([$I['marie']]);
// deux textes qui nomment une personne cachée, sur une fiche montrée et sur une source
$pdo->prepare("INSERT INTO notes(entity_type, entity_id, title, body) VALUES('person', ?, 'Le mariage de Marie VALOMBRE', 'Fêté à Tulle avec Odile LACOMBE et les voisins')")->execute([$I['paul']]);
$pdo->exec("INSERT INTO sources(title) VALUES('Carnet de Marie VALOMBRE, Tulle')");
echo json_encode($I);`], { cwd: root, encoding: 'utf8', env });
    if (seed.status !== 0 || !/jean/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskHash = php(`echo password_hash('bon-mot-de-passe', PASSWORD_DEFAULT);`);
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({ hash: kioskHash, since: '2026-12-20' })); else fs.rmSync(kioskFile, { force: true }); };
    const setting = () => php(`$s = $pdo->query("SELECT value FROM app_settings WHERE key='lcnda-vis-guests'")->fetchColumn(); echo $s === false ? 'absent' : $s;`);

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { cwd: root, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const session = async () => {
        const r = await fetch(base);
        const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
        const csrf = JSON.parse((await r.text()).match(/window\.INSTALL_CSRF = ("[^"]+")/)[1]);
        return { cookie, csrf, headers: { 'content-type': 'application/json', 'x-csrf-token': csrf, cookie, origin: base.slice(0, -1) } };
    };
    const LAN = { 'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef', 'x-carnet-device-name': 'Tablette' };
    const get = async (q, extra = {}) => { const r = await fetch(base + 'api.php?' + new URLSearchParams(q), { headers: extra }); const body = await r.text(); return { status: r.status, body, j: (() => { try { return JSON.parse(body); } catch (_) { return null; } })() }; };
    // les écrans principaux lus par un invité
    const READS = [
        ['Personnes (liste)', { action: 'people' }],
        ['Personnes (recherche)', { action: 'people', q: 'VALOMBRE' }],
        ['Personnes (recherche par autre nom)', { action: 'people', q: 'Mimi' }],
        ['Listes → Personnes', { action: 'list', type: 'persons' }],
        ['recherche rapide', { action: 'quick_search', q: 'VALOMBRE' }],
        ['recherche rapide (confidentielle)', { action: 'quick_search', q: 'Odile' }],
        ['recherche par nom', { action: 'search', q: 'VALOMBRE' }],
        ['fiche de la personne vivante', { action: 'person', id: ID.marie }],
        ['fiche confidentielle', { action: 'person', id: ID.odile }],
        ['fiche de son conjoint', { action: 'person', id: ID.jean }],
        ['fiche familiale', { action: 'family_sheet', id: ID.jean }],
        ['carte', { action: 'map' }],
        ['arbre (ancêtres)', { action: 'tree', id: ID.paul, mode: 'ancestors', depth: 4 }],
        ['arbre (descendants)', { action: 'tree', id: ID.jean, mode: 'descendants', depth: 4 }],
        ['lignée', { action: 'lineage', id: ID.paul, asc: 3, desc: 2 }],
        ['l9b_person (vivante)', { action: 'l9b_person', id: ID.marie }],
        ['l9b_person (conjoint)', { action: 'l9b_person', id: ID.jean }],
        ['l10t_person (vivante)', { action: 'l10t_person', id: ID.marie }],
        ['l10t_person (confidentielle)', { action: 'l10t_person', id: ID.odile }],
    ];
    const leaks = body => SECRETS.filter(s => body.includes(s));

    try {
        await t('au départ (R6, inchangé) : réglage coupé, l’invité en consultation voit encore la personne vivante', async () => {
            assert.equal(setting(), 'absent');
            kioskOn(true);
            try {
                const r = await get({ action: 'people', q: 'VALOMBRE' });
                assert.equal(r.status, 200, r.body.slice(0, 300));
                assert.match(r.body, /VALOMBRE/);
                const l = await get({ action: 'vis_list' });
                assert.equal(l.j.guests_hide, false); assert.equal(l.j.ro, true);
            } finally { kioskOn(false); }
        });

        const owner = await session();
        await t('le propriétaire allume le réglage (POST vis_guests), puis peut l’annuler (↶) et le rallumer', async () => {
            const on = await (await fetch(base + 'api.php?action=vis_guests', { method: 'POST', headers: owner.headers, body: JSON.stringify({ hide: 1, csrf: owner.csrf }) })).json();
            assert.equal(on.ok, true, JSON.stringify(on)); assert.equal(on.hide, true); assert.equal(on.before, false);
            const off = await (await fetch(base + 'api.php?action=vis_guests', { method: 'POST', headers: owner.headers, body: JSON.stringify({ hide: 0, csrf: owner.csrf }) })).json();
            assert.equal(off.hide, false); assert.equal(off.before, true);
            await fetch(base + 'api.php?action=vis_guests', { method: 'POST', headers: owner.headers, body: JSON.stringify({ hide: 1, csrf: owner.csrf }) });
            assert.equal(JSON.parse(setting()).hide, true);
            assert.equal((await get({ action: 'vis_list' })).j.guests_hide, true);
        });

        await t('le propriétaire voit toujours tout (noms, notes, dates, recherche)', async () => {
            const p = await get({ action: 'people', q: 'VALOMBRE' }); assert.match(p.body, /Marie/);
            const f = await get({ action: 'person', id: ID.marie }); assert.match(f.body, /VALOMBRE/); assert.match(f.body, /secrète/); assert.match(f.body, /1987/);
            const o = await get({ action: 'person', id: ID.odile }); assert.match(o.body, /Odile/);
            const q = await get({ action: 'quick_search', q: 'Mimi' }); assert.match(q.body, /VALOMBRE/);
            const tr = await get({ action: 'tree', id: ID.paul, mode: 'ancestors', depth: 4 }); assert.match(tr.body, /VALOMBRE/); assert.match(tr.body, /Odile/);
            const m = await get({ action: 'map' }); assert.match(m.body, /VALOMBRE/);
        });

        for (const [who, headers, wrap] of [['consultation (kiosque)', {}, async fn => { kioskOn(true); try { await fn(); } finally { kioskOn(false); } }], ['appareil invité du réseau', LAN, async fn => fn()]]) {
            await t(`${who}, réglage allumé : aucun nom, note, date ou autre nom d’une personne vivante ou confidentielle`, async () => {
                await wrap(async () => {
                    const bad = [];
                    for (const [label, q] of READS) {
                        const r = await get(q, headers);
                        if (r.status !== 200 && !(r.status === 422 && /introuvable/i.test(r.body))) { bad.push(`${label} : ${r.status} ${r.body.slice(0, 200)}`); continue; }
                        const l = leaks(r.body); if (l.length) bad.push(`${label} : ${l.join(', ')}`);
                    }
                    assert.deepEqual(bad, []);
                });
            });
            await t(`${who} : les fiches cachées restent à leur place, « Personne vivante » / « Fiche confidentielle », sans événements ni notes`, async () => {
                await wrap(async () => {
                    const m = await get({ action: 'person', id: ID.marie }, headers);
                    assert.equal(m.j.person.first_name, 'Personne vivante'); assert.equal(m.j.person.last_name, '');
                    assert.deepEqual(m.j.events || [], []);
                    const o = await get({ action: 'person', id: ID.odile }, headers);
                    assert.equal(o.j.person.first_name, 'Fiche confidentielle');
                    const j = await get({ action: 'person', id: ID.jean }, headers);
                    assert.equal(j.j.person.first_name, 'Jean'); assert.match(j.body, /1890/, 'une personne décédée garde ses dates');
                    const list = await get({ action: 'people' }, headers);
                    assert.match(list.body, /MAZAUD/); assert.match(list.body, /Personne vivante/); assert.match(list.body, /Fiche confidentielle/);
                    const s = await get({ action: 'people', q: 'VALOMBRE' }, headers);
                    assert.ok(!/Personne vivante/.test(s.body), 'la recherche par le vrai nom ne la trouve pas');
                    const tr = await get({ action: 'tree', id: ID.paul, mode: 'ancestors', depth: 4 }, headers);
                    assert.match(tr.body, /Personne vivante/); assert.match(tr.body, /Jean/);
                    const l10 = await get({ action: 'l10t_person', id: ID.marie }, headers);
                    assert.equal(l10.j.living, true); assert.deepEqual(l10.j.events, []);
                });
            });
            await t(`${who} : chercher le nom entier d’une personne cachée répond comme pour un nom absent, et redit ses mots tels quels`, async () => {
                await wrap(async () => {
                    const absent = x => x.replace(/marie|mârie/gi, 'Zorgluba').replace(/odile/gi, 'Quilpina').replace(/valombre/gi, 'XYLOPHONE').replace(/lacombe/gi, 'BRINDEZINC');
                    const nu = x => x.replace(/marie|mârie|Zorgluba|odile|Quilpina/gi, 'P').replace(/valombre|XYLOPHONE|lacombe|BRINDEZINC/gi, 'N')
                        .replace(/"rx":"([^"]*)"/g, (_, r) => '"rx":' + (/\[[aeiouycn]/.test(r) ? 'accents ouverts' : r)) // les mots à surligner : écrits de la même façon, lettres mises à part
                        .replace(/"(?:ms|took|time|date|now|generated|at)":[^,}]*/g, '');
                    const demandes = [['quick_search', 'q'], ['search', 'q'], ['people', 'q'], ['research', 'q'], ['online_registers', 'name'], ['tout_chercher', 'q'], ['list', 'q', { type: 'sources_list' }], ['list', 'q', { type: 'notes' }]];
                    const mal = []; let lues = 0;
                    for (const [action, cle, plus] of demandes) for (const mots of ['Marie VALOMBRE', '  valombre   mârie ', 'Odile LACOMBE', 'VALOMBRE Tulle Marie', 'mariage de Marie Valombre']) {
                        const a = await get({ action, ...plus, [cle]: mots }, headers), b = await get({ action, ...plus, [cle]: absent(mots) }, headers);
                        if (a.status === 200) lues++;
                        if (a.status !== b.status || nu(a.body) !== nu(b.body)) { let i = 0; const x = nu(a.body), y = nu(b.body); while (i < x.length && x[i] === y[i]) i++; mal.push(`${action} « ${mots} » : ${a.status}/${b.status} …${x.slice(Math.max(0, i - 60), i + 80)}… / …${y.slice(Math.max(0, i - 60), i + 80)}…`); }
                        if (/zq[b-x]{4}/i.test(a.body)) mal.push(`${action} « ${mots} » : un mot de remplacement reste`);
                    }
                    assert.deepEqual(mal, []); assert.ok(lues >= 20, `seulement ${lues} réponses lues`);
                    const v = await get({ action: 'quick_search', q: 'Jean MAZAUD' }, headers); assert.match(v.body, /MAZAUD/, 'une personne montrée se trouve toujours');
                });
            });
            await t(`${who} : ne peut pas changer le réglage (423), ni par save_settings`, async () => {
                await wrap(async () => {
                    const s = await session();
                    const r = await fetch(base + 'api.php?action=vis_guests', { method: 'POST', headers: { ...s.headers, ...headers }, body: JSON.stringify({ hide: 0, csrf: s.csrf }) });
                    assert.equal(r.status, 423, await r.text());
                    await fetch(base + 'api.php?action=save_settings', { method: 'POST', headers: { ...s.headers, ...headers }, body: JSON.stringify({ settings: { 'lcnda-vis-guests': '{"hide":false}' }, csrf: s.csrf }) });
                    assert.equal(JSON.parse(setting()).hide, true, 'toujours allumé');
                    const l = await get({ action: 'vis_list' }, headers); assert.equal(l.j.ro, true); assert.equal(l.j.guests_hide, true);
                });
            });
        }

        await t('rien n’est écrit dans la base par les lectures d’un invité (fiches et notes intactes)', async () => {
            assert.equal(php(`echo $pdo->query("SELECT first_name || ' ' || last_name FROM persons WHERE id=${ID.marie}")->fetchColumn();`), 'Marie VALOMBRE');
            assert.equal(php(`echo $pdo->query("SELECT count(*) FROM notes")->fetchColumn();`), '3');
            assert.equal(php(`echo $pdo->query("SELECT count(*) FROM sqlite_temp_master")->fetchColumn();`), '0');
        });

        await t('réglage recoupé par le propriétaire : l’invité revoit comme avant (R6)', async () => {
            await fetch(base + 'api.php?action=vis_guests', { method: 'POST', headers: owner.headers, body: JSON.stringify({ hide: 0, csrf: owner.csrf }) });
            kioskOn(true);
            try { const r = await get({ action: 'people', q: 'VALOMBRE' }); assert.match(r.body, /VALOMBRE/); } finally { kioskOn(false); }
        });
    } finally {
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
