#!/usr/bin/env node
/* 🧩 Champs des blocs, lot B : les sortes 15 à 23 (assets/js/heritage-champs-plus-b.js ; serveur : lib/champs_plus_b.php).
 *  👫 couple, 🧬 parenté calculée (degré civil / canonique et chemin, par le sang ou par les alliances), 📇 contact d'aujourd'hui 🔒,
 *  🏛 lieu ancien et rattachements (INSEE, Atlas d'Ancien Régime), ✏️ zone dessinée sur la carte, ▦ parcelle cadastrale.
 *  1. Serveur : chaque valeur nettoyée et relue (noms, mariage, enfants, degré, chemin, communes, parcelle) ; 🔒 le contact hors de
 *     « data » (propriétaire seulement), absent des trésors, des recueils, du texte et de la consultation ; en consultation, les
 *     personnes vivantes et les fiches confidentielles cachées.
 *  2. Navigateur : les sortes rangées dans 👤 Personnes et 📍 Lieux ; réglages ; « Remplir » de bout en bout (vrai menu de choix,
 *     clics sur la petite carte, ↶ Annuler) ; affichage ; texte ; consultation ; 390 px clair et sombre ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-b.js */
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

const SECRET = 'Appeler VALOMBRE après 18 h, code 4417';
const FIELDS = [
    {key: 'cpl', type: 'couple', label: 'Le ménage'},
    {key: 'kin', type: 'kinship', label: 'Parenté', show: 'both', law: 'both'},
    {key: 'kin2', type: 'kinship', label: 'Par alliance', show: 'path', alliances: true},
    {key: 'ct', type: 'contact', label: 'À joindre'},
    {key: 'lieu', type: 'placeat', label: 'Lieu de l’acte'},
    {key: 'zone', type: 'zone', label: 'Les terres'},
    {key: 'parc', type: 'parcel', label: 'Le pré'},
];
const PEOPLE_TYPES = ['couple', 'kinship', 'contact'];
const PLACE_TYPES = ['placeat', 'zone', 'parcel'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champsb-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    /* la famille : Jean MAZAUD × Anne VALOMBRE → Pierre, Louise ; Pierre × Jeanne LACOMBE (mariés le 12 mai 1885 à Tulle) → Paul, Lucie (vivante) ;
       Louise × Henri DURAND → Marie DURAND ; Lucie × Marc LACOMBE (vivant) ; Rose DURAND, fiche confidentielle */
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ids = [];
$ins = $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)');
foreach ([['jean','Jean','MAZAUD','male','deceased',0], ['anne','Anne','VALOMBRE','female','deceased',0], ['pierre','Pierre','MAZAUD','male','deceased',0], ['louise','Louise','MAZAUD','female','deceased',0],
    ['jeanne','Jeanne','LACOMBE','female','deceased',0], ['paul','Paul','MAZAUD','male','deceased',0], ['lucie','Lucie','MAZAUD','female','living',0], ['henri','Henri','DURAND','male','deceased',0],
    ['marie','Marie','DURAND','female','deceased',0], ['marc','Marc','LACOMBE','male','living',0], ['rose','Rose','DURAND','female','deceased',1]] as [$k, $f, $l, $g, $s, $pv]) { $ins->execute([$f, $l, $g, $s, $pv]); $ids[$k] = (int) $pdo->lastInsertId(); }
$fam = $pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)'); $kid = $pdo->prepare('INSERT INTO family_children(family_id, child_id, position) VALUES(?,?,?)');
foreach (['f0' => ['jean', 'anne', ['pierre', 'louise']], 'f1' => ['pierre', 'jeanne', ['paul', 'lucie']], 'f2' => ['henri', 'louise', ['marie', 'rose']], 'f3' => ['marc', 'lucie', []]] as $k => [$a, $b, $kids]) {
    $fam->execute([$ids[$a], $ids[$b]]); $ids[$k] = (int) $pdo->lastInsertId(); foreach ($kids as $i => $c) { $kid->execute([$ids[$k], $ids[$c], $i]); } }
$mt = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='MARR' AND scope='family' ORDER BY id LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(name, latitude, longitude) VALUES('Tulle', 45.2658, 1.7722)"); $pl = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO events(scope, family_id, event_type_id, date_text, year, place_id) VALUES('family', ?, ?, '12 mai 1885', 1885, ?)")->execute([$ids['f1'], $mt, $pl]);
$pdo->prepare("INSERT INTO events(scope, family_id, event_type_id, date_text, year, place_id) VALUES('family', ?, ?, '3 juin 1990', 1990, ?)")->execute([$ids['f3'], $mt, $pl]);
$pdo->exec("INSERT INTO living_contacts(first_name, last_name, relationship, email, phone_mobile, address, postal_code, city, country) VALUES('Claire', 'Valombre', 'cousine', 'claire.valombre@example.org', '06 12 34 56 78', '3 rue des Combes', '19000', 'Tulle', 'France')"); $ids['contact'] = (int) $pdo->lastInsertId();
cadastre_schema($pdo);
$pdo->exec("INSERT INTO cadastre_parcels(insee, commune_name, section, numero, lieu_dit, surface_m2, nature, old_ref) VALUES('19272', 'Tulle', 'B', '0245', 'Les Combes', 1250, 'pré', 'B 245 (1830)')"); $ids['parcel'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const BLOCK = (pid, more = '') => String.raw`$b = array_values(array_filter(custom_blocks_for_person($pdo, ${pid}), fn($x) => (int) $x['id'] === ${DEF}))[0]; ${more}`;

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : 15 à 23 nettoyés et relus ; 🔒 le contact hors des données partagées, gardé quand un autre outil enregistre sans lui', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify(FIELDS)}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet VALOMBRE', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$raw = json_decode(<<<'J'
${JSON.stringify({cpl: {id: ID.f1}, kin: {a: {id: ID.paul}, b: {id: ID.marie}}, kin2: {a: ID.jeanne, b: String(ID.henri)},
        ct: {cid: ID.contact, name: '', phone: '<b>05 55</b> 26 00 00', email: 'pas un mail', note: SECRET, extra: 'jeté'},
        lieu: {place: 'Brivezac (19)', lat: 'x', lon: 2, date: '12 mai 1885', extra: [{k: 'Paroisse', v: 'Saint-Martin'}, {k: 'vide', v: ''}, 'n’importe quoi']},
        zone: {name: 'Les terres du moulin', pts: [[45.27, 1.77], [45.271, 1.772], [45.269, 1.773], ['x', 1], [91, 0]], color: '#3366CC'},
        parc: {id: ID.parcel, commune: '', year: 1830, section: 'B', num: '245', lieudit: 'Les Combes', nature: 'pré', surf: '12,5', unit: 'a', url: 'javascript:alert(1)'}})}
J, true);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.pierre}, 'data' => $raw])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $stored = json_decode($s->fetchColumn(), true);
$noCt = $raw; unset($noCt['ct']); save_custom_block_entry($pdo, ['id' => $id, 'block_id' => $d['id'], 'person_id' => ${ID.pierre}, 'data' => $noCt]);
$s->execute([$id]); $kept = json_decode($s->fetchColumn(), true)['ct'] ?? null;
$own = array_values(array_filter(custom_blocks_for_person($pdo, ${ID.pierre}), fn($x) => (int) $x['id'] === (int) $d['id']))[0]['entries'][0];
// d'autres valeurs : une parcelle inconnue, un couple supprimé, deux fois la même personne, des époux, sans aucun lien, une zone à deux points
$bad = [];
foreach ($def['fields'] as $f) { $bad[$f['key']] = champs_plus_value($pdo, $f, ['cpl' => ['id' => 99999], 'kin' => ['a' => 'x', 'b' => ['id' => -3]], 'kin2' => [], 'ct' => ['email' => 'claire@example.org'], 'lieu' => ['place' => ''],
    'zone' => ['name' => '', 'pts' => [[1, 1], [2, 2]]], 'parc' => ['id' => 99999, 'year' => 1200, 'unit' => 'km']][$f['key']]); }
$kf = array_values(array_filter($def['fields'], fn($f) => $f['key'] === 'kin'))[0];
$load = fn($a, $b) => champs_plus_load($pdo, $kf, ['a' => ['id' => $a], 'b' => ['id' => $b]]);
$more = ['same' => $load(${ID.paul}, ${ID.paul}), 'spouse' => $load(${ID.pierre}, ${ID.jeanne}), 'none' => $load(${ID.jeanne}, ${ID.henri}), 'uncle' => $load(${ID.marie}, ${ID.pierre}), 'gp' => $load(${ID.paul}, ${ID.jean})];
require_once 'lib/tresors_mes.php';
$tresor = json_encode(tresor_mes_bloc($pdo, (int) $d['id'], ${ID.pierre}), JSON_UNESCAPED_UNICODE);
$recueil = json_encode(recueil_media_targets($pdo, 'person', '${ID.pierre}'), JSON_UNESCAPED_UNICODE);
$texts = []; foreach ($def['fields'] as $f) { $texts[$f['key']] = champs_plus_text($f, $own['data'][$f['key']] ?? ($own['private_notes'][$f['key']] ?? null)); }
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'v' => $stored, 'kept' => $kept, 'own' => $own, 'bad' => $bad, 'more' => $more, 'tresor' => $tresor, 'recueil' => $recueil, 'texts' => $texts, 'types' => custom_field_types()], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        if (process.env.DUMP) console.log(JSON.stringify(out, null, 1));
        [...PEOPLE_TYPES, ...PLACE_TYPES].forEach(k => assert.ok(out.types.includes(k), `${k} est une sorte connue du serveur`));
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        assert.deepStrictEqual([by.kin.show, by.kin.law, by.kin.alliances, by.kin2.show], ['both', 'both', true, 'path'], 'réglages de la parenté gardés');
        const v = out.v, o = out.own.data;
        // stockage
        assert.deepStrictEqual(v.cpl, {id: ID.f1}); assert.deepStrictEqual(v.kin, {a: {id: ID.paul}, b: {id: ID.marie}}); assert.deepStrictEqual(v.kin2, {a: {id: ID.jeanne}, b: {id: ID.henri}});
        assert.deepStrictEqual(v.ct, {cid: ID.contact, name: 'Claire VALOMBRE', rel: 'cousine', phone: '05 55 26 00 00', email: 'claire.valombre@example.org', addr: '3 rue des Combes\n19000 Tulle', note: SECRET},
            'contact : un e-mail faux refusé, le téléphone nettoyé, les cases vides remplies depuis le 📇 Répertoire des vivants');
        assert.deepStrictEqual(v.lieu, {place: 'Brivezac (19)', lat: null, lon: null, date: '12 mai 1885', extra: [{k: 'Paroisse', v: 'Saint-Martin'}]});
        assert.deepStrictEqual(v.zone, {name: 'Les terres du moulin', pts: [[45.27, 1.77], [45.271, 1.772], [45.269, 1.773]], color: '#3366cc'}, 'points impossibles retirés, couleur nettoyée');
        assert.deepStrictEqual(v.parc, {id: ID.parcel, commune: '', year: 1830, section: 'B', num: '245', lieudit: 'Les Combes', nature: 'pré', surf: 12.5, unit: 'a', url: ''}, 'javascript: refusé');
        assert.deepStrictEqual(out.kept, v.ct, '🔒 gardé quand un autre outil enregistre la ligne sans lui');
        assert.ok(!('ct' in o), '🔒 pas dans data'); assert.deepStrictEqual(out.own.private_notes, {ct: v.ct}, '🔒 seulement pour le propriétaire');
        assert.ok(!/VALOMBRE après|4417|claire\.valombre/.test(out.tresor + out.recueil), '🔒 ni dans un trésor, ni dans les recueils');
        assert.strictEqual(out.texts.ct, '', '🔒 aucun texte pour l’impression ni l’export');
        // 👫 couple relu
        assert.strictEqual(o.cpl.id, ID.f1); assert.strictEqual(o.cpl.a.n, 'Pierre MAZAUD'); assert.strictEqual(o.cpl.b.n, 'Jeanne LACOMBE');
        assert.deepStrictEqual([o.cpl.m, o.cpl.mp, o.cpl.nk, o.cpl.kids.map(k => k.n)], ['12 mai 1885', 'Tulle', 2, ['Paul MAZAUD', 'Lucie MAZAUD']]);
        assert.strictEqual(out.texts.cpl, 'Pierre MAZAUD et Jeanne LACOMBE, mariés 12 mai 1885 à Tulle ; enfants : Paul MAZAUD, Lucie MAZAUD');
        // 🧬 degré et chemin
        assert.deepStrictEqual([o.kin.label, o.kin.civil, o.kin.canon, o.kin.a.n, o.kin.b.n], ['la cousine germaine', 4, 2, 'Paul MAZAUD', 'Marie DURAND']);
        assert.deepStrictEqual(o.kin.anc.map(x => x.n).sort(), ['Anne VALOMBRE', 'Jean MAZAUD'], 'les deux ancêtres communs');
        assert.strictEqual(o.kin.how, 'blood'); assert.strictEqual(o.kin.steps.length, 5);
        assert.deepStrictEqual([o.kin.steps[0].p.n, o.kin.steps[1].p.n, o.kin.steps[3].p.n, o.kin.steps[4].p.n], ['Paul MAZAUD', 'Pierre MAZAUD', 'Louise MAZAUD', 'Marie DURAND']);
        assert.deepStrictEqual([o.kin.steps[0].rel, o.kin.steps[1].rel, o.kin.steps[3].rel, o.kin.steps[4].rel], ['fils de', 'fils de', 'mère de', '']);
        assert.match(o.kin.steps[2].rel, /^(père|mère) de$/);
        assert.match(out.texts.kin, /^Marie DURAND est la cousine germaine de Paul MAZAUD \(4e degré civil, 2e degré canonique\) ; Paul MAZAUD → fils de → Pierre MAZAUD → fils de → /);
        assert.ok(!('label' in o.kin2), '« Le chemin seulement » : pas de degré calculé');
        assert.strictEqual(o.kin2.how, 'any', 'par les alliances'); assert.strictEqual(o.kin2.steps.length, 5);
        assert.deepStrictEqual([o.kin2.steps[0].p.n, o.kin2.steps[0].rel, o.kin2.steps[3].rel, o.kin2.steps[4].p.n], ['Jeanne LACOMBE', 'épouse de', 'épouse de', 'Henri DURAND']);
        assert.match(out.texts.kin2, /^Jeanne LACOMBE → épouse de → Pierre MAZAUD → fils de → .* → Louise MAZAUD → épouse de → Henri DURAND$/);
        const m = out.more;
        assert.ok(m.same.same && !m.same.steps, 'la même personne'); assert.deepStrictEqual([m.spouse.label, m.spouse.spouse], ['l’épouse', 1]);
        assert.ok(m.none.none, 'sans lien de sang : aucun degré'); assert.deepStrictEqual([m.uncle.label, m.uncle.civil, m.uncle.canon], ['l’oncle', 3, 2]);
        assert.deepStrictEqual([m.gp.label, m.gp.civil, m.gp.canon], ['le grand-père', 2, 2]);
        // 🏛 lieu ancien : Brivezac, commune déléguée de Beaulieu-sur-Dordogne depuis 2019
        const L = Object.fromEntries(o.lieu.calc.lines.map(l => [l[0], l[1]]));
        assert.strictEqual(o.lieu.calc.y, 1885);
        assert.strictEqual(L['Commune en {year}'], 'Brivezac'); assert.match(L['Département en {year}'], /Corrèze/);
        assert.match(L['Commune aujourd’hui'], /Beaulieu-sur-Dordogne/); assert.match(L['Changement'], /Brivezac.*Beaulieu-sur-Dordogne.*2019/);
        assert.ok(L['Arrondissement aujourd’hui'] && L['Canton aujourd’hui'], 'arrondissement et canton');
        assert.ok(o.lieu.calc.srcs.length >= 1 && o.lieu.calc.srcs.every(s => /^https:\/\//.test(s.u) && s.lic), 'chaque source : un lien officiel et sa licence');
        assert.match(out.texts.lieu, /^Brivezac \(19\) \(12 mai 1885\) — Commune en 1885 : Brivezac ; .*Commune aujourd’hui : Beaulieu-sur-Dordogne.* ; Paroisse : Saint-Martin$/);
        // ✏️ zone
        assert.match(out.texts.zone, /^Les terres du moulin : zone de 3 points, environ [\d,]+ ha$/);
        // ▦ parcelle
        assert.deepStrictEqual(o.parc.p, {id: ID.parcel, t: 'Section B n° 245', c: 'Tulle', ld: 'Les Combes', s: 1250, n: 'pré', old: 'B 245 (1830)'});
        assert.strictEqual(out.texts.parc, 'Tulle, cadastre de 1830, section B n° 245, « Les Combes », pré, 12,5 a');
        // valeurs refusées
        const b = out.bad;
        assert.deepStrictEqual(b.cpl, {id: ''}, 'un couple inconnu'); assert.deepStrictEqual(b.kin, {a: null, b: null}); assert.deepStrictEqual(b.kin2, {a: null, b: null});
        assert.deepStrictEqual(b.ct, {email: 'claire@example.org'}); assert.deepStrictEqual(b.lieu, []); assert.deepStrictEqual(b.zone, [], 'deux points ne font pas une zone');
        assert.deepStrictEqual(b.parc, [], 'une parcelle inconnue, une année impossible : rien');
    });

    await t('serveur, consultation : personnes vivantes et fiches confidentielles cachées ; le contact jamais envoyé', async () => {
        php(String.raw`$e = $pdo->prepare('INSERT INTO custom_block_entries(block_id, person_id, data_json, position) VALUES(?,?,?,?)');
            $e->execute([${DEF}, ${ID.pierre}, json_encode(['cpl' => ['id' => ${ID.f3}], 'kin' => ['a' => ['id' => ${ID.paul}], 'b' => ['id' => ${ID.lucie}]], 'kin2' => ['a' => ['id' => ${ID.paul}], 'b' => ['id' => ${ID.rose}]]]), 5]);
            $e->execute([${DEF}, ${ID.pierre}, json_encode(['cpl' => ['id' => ${ID.f2}], 'kin' => ['a' => ['id' => ${ID.marie}], 'b' => ['id' => ${ID.marc}]]]), 6]);`);
        const get = () => JSON.parse(php(BLOCK(ID.pierre, 'echo json_encode($b, JSON_UNESCAPED_UNICODE);')));
        const own = get();
        assert.strictEqual(own.entries.length, 3);
        assert.deepStrictEqual(own.entries[1].data.cpl.b.n, 'Lucie MAZAUD', 'le propriétaire voit tout');
        kioskOn(true);
        try {
            const k = get(), s = JSON.stringify(k), [e0, e1, e2] = k.entries;
            assert.ok(!/VALOMBRE après|4417|claire\.valombre|06 12 34/.test(s) && !k.entries.some(e => e.private_notes), '🔒 le contact n’est jamais envoyé');
            assert.ok(!/Lucie|Marc|Rose/.test(s), 'aucune personne vivante ni confidentielle nommée : ' + s.match(/.{40}(Lucie|Marc|Rose).{40}/)?.[0]);
            assert.deepStrictEqual(e0.data.cpl.kids.map(x => x.n), ['Paul MAZAUD', 'Personne vivante'], 'un enfant vivant caché');
            assert.deepStrictEqual([e1.data.cpl.n, e1.data.cpl.hid], ['Couple caché', 1], 'deux vivants : le couple caché, sans mariage');
            assert.ok(!('m' in e1.data.cpl) && !/1990/.test(s), 'le mariage d’un couple vivant jamais montré');
            assert.strictEqual(e1.data.kin.hid, 1, 'le lien vers une personne vivante caché'); assert.ok(!e1.data.kin.label && !e1.data.kin.steps);
            assert.strictEqual(e1.data.kin2.hid, 1, 'le lien vers une fiche confidentielle caché'); assert.strictEqual(e1.data.kin2.b.n, 'Fiche confidentielle');
            assert.deepStrictEqual([e2.data.cpl.a.n, e2.data.cpl.b.n, e2.data.cpl.kids.map(x => x.n)], ['Henri DURAND', 'Louise MAZAUD', ['Marie DURAND', 'Fiche confidentielle']]);
            assert.strictEqual(e2.data.kin.hid, 1);
            assert.strictEqual(e0.data.kin.label, 'la cousine germaine', 'les liens entre personnes décédées restent');
        } finally { kioskOn(false); }
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries WHERE position IN (5, 6)');`);
    });

    if (process.env.SERVER_ONLY) { fs.rmSync(tmp, {recursive: true, force: true}); console.log(fails ? `\n${fails} essai(s) en échec` : '\nTous les essais passent.'); process.exit(fails ? 1 : 0); }
    php(String.raw`$pdo->exec('DELETE FROM custom_block_entries'); $pdo->exec('INSERT OR IGNORE INTO custom_block_flags(block_id, person_id) VALUES(${DEF}, ${ID.pierre})');`);
    await t('le site familial et ses exports ne lisent jamais les blocs faits soi-même', async () => {
        for (const f of fs.readdirSync(path.join(root, 'lib')).filter(x => /^(website|export|visite_mobile)/.test(x))) assert.ok(!/custom_block/.test(fs.readFileSync(path.join(root, 'lib', f), 'utf8')), f);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('parcel') && window.LCNDA_FIELDS?.get('couple') && window.LCNDA_PICKER?.pickerSet && window.LCNDA_EXT?.miniMap && window.LCNDA_EXT?.placeField && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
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
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async (q = p) => { if (q === p) await closeDialogs(); await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(q); await sleep(400); };
        const D = 'dialog[open] form', fx = k => `${D} [data-fx="${k}"]`;
        /** le vrai menu de choix : le n-ième menu du champ, écrire, puis cliquer la ligne trouvée */
        const pick = async (k, n, q, re) => {
            const pk = p.locator(`${fx(k)} .pk`).nth(n), input = pk.locator('.pk-search:not([hidden]) .pk-input');
            await input.click(); await input.fill(q);
            const row = pk.locator('.pk-item.pk-row', {hasText: re}).first(); await row.waitFor({timeout: 10000}); await row.click(); await sleep(400);
        };
        /** un clic sur la petite carte de la zone, à (dx, dy) de son centre */
        const clickMap = async (dx, dy) => {
            const sel = `${fx('zone')} [data-fxb-map] .h-map`;
            await p.waitForFunction(s => { const el = document.querySelector(s); el?.scrollIntoView({block: 'center'}); const c = el && window.LCNDA_EXT.miniMapOf?.(el); return !!(c?.view && c.w); }, sel, {timeout: 15000});
            const b = await p.$eval(sel, e => { const r = e.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
            await p.mouse.click(b.x + dx, b.y + dy); await sleep(350);
        };
        const zpts = () => p.$eval(`${fx('zone')} input[type=hidden][name]:not([name$="_color"])`, e => JSON.parse(e.value).length);

        await t('registre et palette : 👫 🧬 📇 dans « Personnes et liens », 🏛 ✏️ ▦ dans « Lieux » ; la recherche les trouve', async () => {
            const r = await p.evaluate(ts => Object.fromEntries(ts.map(k => { const d = window.LCNDA_FIELDS.get(k); return [k, d && [d.cat, !!d.icon, !!d.label, !!d.help]]; })), [...PEOPLE_TYPES, ...PLACE_TYPES]);
            PEOPLE_TYPES.forEach(k => assert.deepStrictEqual(r[k], ['people', true, true, true], k)); PLACE_TYPES.forEach(k => assert.deepStrictEqual(r[k], ['places', true, true, true], k));
            await openEditor(DEF);
            for (const k of PEOPLE_TYPES) assert.ok(await p.$(`#workspace [data-fp-cat="people"] [data-be-add="${k}"]`), `palette Personnes : ${k}`);
            for (const k of PLACE_TYPES) assert.ok(await p.$(`#workspace [data-fp-cat="places"] [data-be-add="${k}"]`), `palette Lieux : ${k}`);
            await p.fill('#workspace [data-fp-q]', 'cadastr');
            assert.ok((await p.$$eval('#workspace [data-be-add]', x => x.filter(e => e.offsetParent !== null).map(e => e.dataset.beAdd))).includes('parcel'));
            await p.fill('#workspace [data-fp-q]', '');
        });

        await t('éditeur : réglages de la parenté (montrer, degrés, alliances) ; une sorte de chaque, montrée dans l’aperçu', async () => {
            await openEditor(DEF);
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            assert.strictEqual(await p.$eval(`${row('Parenté')} select[data-be="show"]`, e => e.value), 'both');
            assert.strictEqual(await p.$eval(`${row('Par alliance')} select[data-be="show"]`, e => e.value), 'path');
            assert.strictEqual(await p.$eval(`${row('Parenté')} select[data-be="law"]`, e => e.value), 'both');
            assert.ok(await p.$eval(`${row('Par alliance')} input[data-be="alliances"]`, e => e.checked));
            assert.deepStrictEqual(await p.$$eval(`${row('Parenté')} select[data-be="show"] option`, x => x.map(o => o.textContent)), ['Le degré et le chemin', 'Le degré seulement', 'Le chemin seulement']);
            for (const k of [...PEOPLE_TYPES, ...PLACE_TYPES]) { await p.click(`#workspace [data-be-add="${k}"]`); await sleep(120); }
            const types = await p.$$eval('#workspace [data-be-i]', x => x.map(e => e.dataset.beType));
            assert.deepStrictEqual(types.slice(-6), [...PEOPLE_TYPES, ...PLACE_TYPES]);
            for (const k of [...PEOPLE_TYPES, ...PLACE_TYPES]) assert.ok(await p.$(`#workspace [data-be-preview] [data-fx-type="${k}"]`), `aperçu : ${k}`);
            assert.ok(!/#\d/.test(await p.textContent('#workspace [data-be-preview]')), 'jamais de « #numéro »');
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('« Remplir » sur la fiche : les 6 sortes de bout en bout (menu de choix, carte, ↶ Annuler) → serveur → affichage', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector(`${fx('cpl')} select`, {timeout: 10000});
            // 👫 les couples de la fiche, puis ceux d'une autre personne
            await p.waitForFunction(([s, id]) => !!document.querySelector(`${s} option[value="${id}"]`), [`${fx('cpl')} select`, ID.f1], {timeout: 10000});
            assert.match(await p.$eval(`${fx('cpl')} select option[value="${ID.f1}"]`, e => `${e.parentElement.label} | ${e.textContent}`), /^Les couples de la fiche \| Pierre MAZAUD et Jeanne LACOMBE/);
            await pick('cpl', 0, 'Louise', /Louise MAZAUD/);
            await p.waitForFunction(([s, id]) => document.querySelector(s)?.value === String(id), [`${fx('cpl')} select`, ID.f2], {timeout: 10000});
            // 🧬 la fiche au départ, puis une deuxième personne ; le chemin : deux autres personnes
            assert.match(await p.textContent(`${fx('kin')} .pk >> nth=0`), /Pierre MAZAUD/, 'la fiche est la première personne au départ');
            await pick('kin', 1, 'Marie', /Marie DURAND/);
            await p.click(`${fx('kin2')} .pk >> nth=0 >> [data-pk="remove"]`); await sleep(200);
            await pick('kin2', 0, 'Jeanne', /Jeanne LACOMBE/); await pick('kin2', 1, 'Henri', /Henri DURAND/);
            // 📇 le contact : pris dans le Répertoire des vivants, complété à la main
            assert.match(await p.textContent(fx('ct')), /Seulement pour toi/);
            await pick('ct', 0, 'Claire', /Claire VALOMBRE/);
            assert.deepStrictEqual(await p.$$eval(`${fx('ct')} input[name$="_name"], ${fx('ct')} input[name$="_rel"], ${fx('ct')} input[name$="_email"]`, x => x.map(e => e.value)), ['Claire VALOMBRE', 'cousine', 'claire.valombre@example.org']);
            await p.fill(`${fx('ct')} input[name$="_phone"]`, '05 55 26 00 00'); await p.fill(`${fx('ct')} textarea[name$="_note"]`, SECRET);
            // 🏛 un lieu de la base et une date d'Ancien Régime ; deux rattachements, l'un retiré puis ↶, puis retiré
            await pick('lieu', 0, 'Tulle', /Tulle/);
            await p.fill(`${fx('lieu')} input[name$="_date"]`, '1750');
            await p.click(`${fx('lieu')} [data-fxb-xadd]`); await p.keyboard.type('Paroisse'); await p.fill(`${fx('lieu')} [data-fxb-xrow]:nth-child(1) [data-fxb-xv]`, 'Saint-Pierre');
            await p.click(`${fx('lieu')} [data-fxb-xadd]`); await p.keyboard.type('Seigneurie'); await p.fill(`${fx('lieu')} [data-fxb-xrow]:nth-child(2) [data-fxb-xv]`, 'VALOMBRE');
            await p.click(`${fx('lieu')} [data-fxb-xrow]:nth-child(2) [data-fxb-xdel]`); await sleep(150);
            assert.strictEqual(await p.$$eval(`${fx('lieu')} [data-fxb-xrow]`, x => x.length), 1, 'retiré tout de suite (jamais de question)');
            await toastUndo('Rattachement'); assert.deepStrictEqual(await p.$$eval(`${fx('lieu')} [data-fxb-xv]`, x => x.map(e => e.value)), ['Saint-Pierre', 'VALOMBRE'], '↶ Annuler le remet');
            await p.click(`${fx('lieu')} [data-fxb-xrow]:nth-child(2) [data-fxb-xdel]`); await sleep(150);
            // ✏️ la zone : quatre clics, le dernier retiré, tout effacé puis ↶
            await p.fill(`${fx('zone')} input[name$="_name"]`, 'Les terres du moulin');
            await clickMap(-60, -40); await clickMap(60, -40); await clickMap(40, 50); await clickMap(-50, 45);
            assert.strictEqual(await zpts(), 4);
            await p.click(`${fx('zone')} [data-fxb-zback]`); await sleep(300); assert.strictEqual(await zpts(), 3, '↶ Retirer le dernier point');
            assert.match(await p.textContent(`${fx('zone')} [data-fxb-zout]`), /^3 points · environ [\d\s ,]+ (ha|km²)$/);
            await p.click(`${fx('zone')} [data-fxb-zclear]`); await sleep(200); assert.strictEqual(await zpts(), 0);
            await toastUndo('Zone effacée'); assert.strictEqual(await zpts(), 3, '↶ Annuler remet la zone');
            // ▦ la parcelle du Cadastre de l'app, et les cases de l'ancien cadastre
            await pick('parc', 0, 'Combes', /Section B n° 245/);
            await p.fill(`${fx('parc')} input[name$="_year"]`, '1830'); await p.fill(`${fx('parc')} input[name$="_section"]`, 'B'); await p.fill(`${fx('parc')} input[name$="_num"]`, '245');
            await p.fill(`${fx('parc')} input[name$="_surf"]`, '12,5'); await p.selectOption(`${fx('parc')} select[name$="_unit"]`, 'a');
            await p.fill(`${fx('parc')} input[name$="_url"]`, 'https://archives.example.org/cadastre-tulle');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            await p.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return /Henri DURAND/.test(e?.textContent || ''); }, card(), {timeout: 15000});
            const saved = JSON.parse(php(BLOCK(ID.pierre, `$e = $b['entries'][0]; $s = $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn(); echo json_encode(['raw' => json_decode($s, true), 'priv' => $e['private_notes'] ?? null], JSON_UNESCAPED_UNICODE);`)));
            const s = saved.raw;
            assert.deepStrictEqual(s.cpl, {id: ID.f2}); assert.deepStrictEqual(s.kin, {a: {id: ID.pierre}, b: {id: ID.marie}}); assert.deepStrictEqual(s.kin2, {a: {id: ID.jeanne}, b: {id: ID.henri}});
            assert.deepStrictEqual(s.ct, {cid: ID.contact, name: 'Claire VALOMBRE', rel: 'cousine', phone: '05 55 26 00 00', email: 'claire.valombre@example.org', addr: '3 rue des Combes\n19000 Tulle', note: SECRET}, 'contact');
            assert.strictEqual(s.lieu.place, 'Tulle'); assert.strictEqual(s.lieu.date, '1750'); assert.deepStrictEqual(s.lieu.extra, [{k: 'Paroisse', v: 'Saint-Pierre'}]);
            assert.ok(Number.isFinite(s.lieu.lat) && Number.isFinite(s.lieu.lon), 'le point du lieu de la base : ' + JSON.stringify(s.lieu));
            assert.strictEqual(s.zone.name, 'Les terres du moulin'); assert.strictEqual(s.zone.pts.length, 3); assert.match(s.zone.color, /^#[0-9a-f]{6}$/);
            assert.ok(s.zone.pts.every(([la, lo]) => la > 30 && la < 60 && lo > -10 && lo < 15), 'des points en France : ' + JSON.stringify(s.zone.pts));
            assert.deepStrictEqual(s.parc, {id: ID.parcel, commune: '', year: 1830, section: 'B', num: '245', lieudit: '', nature: '', surf: 12.5, unit: 'a', url: 'https://archives.example.org/cadastre-tulle'});
            assert.deepStrictEqual(saved.priv, {ct: s.ct}, '🔒 seulement dans les notes privées du propriétaire');
            // l'affichage sur la fiche
            const c = card(), txt = await p.textContent(c);
            assert.match(txt, /Henri DURAND\s*et\s*Louise MAZAUD/); assert.match(txt, /Enfants \(2\) : Marie DURAND, Rose DURAND/);
            assert.match(txt, /Marie DURAND\s*est\s*la nièce\s*de\s*Pierre MAZAUD/);
            assert.deepStrictEqual(await p.$$eval(`${c} .h-fxb-kin .h-fxb-chip`, x => x.map(e => e.textContent)), ['3e degré civil', '2e degré canonique']);
            assert.strictEqual(await p.$$eval(`${c} .h-fxb-path`, x => x.length), 2, 'deux chemins');
            assert.deepStrictEqual(await p.$$eval(`${c} .h-fxb-path >> nth=0 >> .h-fxb-rel`, x => x.map(e => e.textContent)), ['↓ fils de', '↓ père de', '↓ mère de']);
            assert.match(txt, /Chemin par les alliances \(4 étapes\)/);
            assert.ok(await p.$(`${c} .h-fxb-path [data-h-person="${ID.jeanne}"]`), 'chaque personne du chemin s’ouvre');
            const priv = await p.textContent(`${c} [data-fx-private]`); assert.match(priv, /Claire VALOMBRE/); assert.match(priv, /4417/);
            assert.ok(await p.$(`${c} [data-fx-private] a[href="tel:0555260000"]`) && await p.$(`${c} [data-fx-private] a[href="mailto:claire.valombre@example.org"]`));
            const dts = await p.$$eval(`${c} .h-fxb-placeat dt`, x => x.map(e => e.textContent));
            ['Commune aujourd’hui', 'Département aujourd’hui', 'Province en 1789', 'Généralité en 1789', 'Diocèse en 1789', 'Paroisse'].forEach(l => assert.ok(dts.includes(l), `${l} dans ${dts.join(', ')}`));
            assert.ok(await p.$$eval(`${c} .h-fxb-src a[target=_blank][rel~=noopener]`, x => x.length >= 2 && x.every(a => /↗$/.test(a.textContent.trim()) && /^https:\/\//.test(a.href))), 'chaque source avec son ↗');
            assert.match(await p.textContent(`${c} .h-fxb-src`), /Atlas d’Ancien Régime|CC BY-SA/);
            assert.ok(await p.$(`${c} .h-fx-map.is-ro .h-map`), 'la zone sur une petite carte'); assert.match(txt, /Les terres du moulin\s*—\s*environ/);
            assert.match(txt, /cadastre de 1830, section B n° 245, 12,5 ares/);
            assert.ok(await p.$(`${c} [data-fxb-parcel="${ID.parcel}"]`) && await p.$(`${c} a[href="https://archives.example.org/cadastre-tulle"][rel~=noopener]`));
            assert.ok(!await p.$(`${c} input, ${c} textarea, ${c} select`), 'l’affichage ne contient aucune case à remplir');
            assert.ok(!/#\d/.test(txt), 'jamais de « #numéro »');
            // ▦ la parcelle s'ouvre dans le Cadastre de l'app
            await p.click(`${c} [data-fxb-parcel="${ID.parcel}"]`);
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some(d => /245|Combes/.test(d.textContent)), null, {timeout: 10000});
            await closeDialogs();
        });

        await t('texte (impression, export, recherche) : chaque sorte ; 🔒 le contact jamais, ni à l’impression', async () => {
            await openFiche();
            const r = await p.evaluate(() => {
                const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet VALOMBRE'), e = b.entries[0];
                return {text: Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})])), inData: 'ct' in e.data, all: JSON.stringify(b.entries.map(x => x.data))};
            });
            assert.ok(!r.inData && !/4417|claire\.valombre/.test(r.all), '🔒 hors de data');
            assert.strictEqual(r.text.ct, '');
            assert.strictEqual(r.text.cpl, 'Henri DURAND et Louise MAZAUD ; Enfants : Marie DURAND, Rose DURAND');
            assert.match(r.text.kin, /^Marie DURAND est la nièce de Pierre MAZAUD \(3e degré civil, 2e degré canonique\) ; Pierre MAZAUD → fils de → /);
            assert.match(r.text.kin2, /^Jeanne LACOMBE → épouse de → Pierre MAZAUD → .* → Henri DURAND$/);
            assert.match(r.text.lieu, /^Tulle \(1750\) — .*Province en 1789 : .*Paroisse : Saint-Pierre$/);
            assert.match(r.text.zone, /^Les terres du moulin : 3 points, environ /);
            assert.match(r.text.parc, /^Tulle, cadastre de 1830, section B n° 245, 12,5 ares, aujourd’hui Section B n° 245, https:\/\/archives\.example\.org\/cadastre-tulle$/);
            await p.emulateMedia({media: 'print'});
            assert.ok(await p.$eval(`${card()} [data-fx-private]`, e => getComputedStyle(e.closest('.data-row') || e).display === 'none'), '@media print');
            await p.emulateMedia({media: 'screen'});
            assert.ok(await p.evaluate(s => { document.body.classList.add('k-print-doc'); const e = document.querySelector(s); const ok = getComputedStyle(e.closest('.data-row') || e).display === 'none'; document.body.classList.remove('k-print-doc'); return ok; }, `${card()} [data-fx-private]`), 'copie d’impression');
            assert.ok(await p.$eval(`${card()} [data-fx-private]`, e => e.classList.contains('no-print') && e.classList.contains('no-export')));
            const tr = await p.evaluate(([b, pid]) => window.LCNDA_APP.api('tresors_mes', {bloc: b, person_id: pid}).then(x => JSON.stringify(x)).catch(e => 'ERR ' + e.message), [DEF, ID.pierre]);
            assert.ok(/Carnet VALOMBRE/.test(tr) && !/4417|claire\.valombre/.test(tr), 'trésor : ' + tr.slice(0, 200));
        });

        await t('consultation (kiosque) : lecture seule ; vivants et confidentiels cachés ; le contact n’arrive même pas dans la page', async () => {
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                await openFiche(q);
                const txt = await q.textContent(card());
                assert.match(txt, /Henri DURAND/); assert.match(txt, /Marie DURAND/); assert.match(txt, /Fiche confidentielle/); assert.ok(!/Rose/.test(txt), 'la fiche confidentielle pas nommée');
                assert.match(txt, /la nièce/); assert.match(txt, /Province en 1789/);
                const page = await q.content(), st = JSON.stringify(await q.evaluate(() => window.LCNDA_APP.state.currentPerson));
                // « 4417 » tout seul (pas quatre chiffres au milieu d'une clé, d'un port ou d'une heure tirés au hasard) ; un rouge dit ce qu'il a trouvé, et où
                const fuite = (page + st).match(/.{0,80}(?:(?<![0-9a-z])4417(?![0-9a-z])|Appeler VALOMBRE|claire\.valombre|Claire VALOMBRE|06 12 34|05 55 26).{0,60}/i);
                assert.ok(!fuite, '🔒 le contact jamais dans la page : ' + (fuite && fuite[0]));
                assert.ok(!await q.$(`${card()} [data-fx-private]`), 'pas même sa case');
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} input, ${card()} textarea, ${card()} select`), 'rien à remplir');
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
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.parentElement?.closest('.h-map, .leaflet-container, .h-mini-map') && !e.closest('datalist'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.evaluate(s => document.querySelector(s)?.scrollIntoView(), card()); await sleep(800);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="zone"]'); await sleep(800);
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
