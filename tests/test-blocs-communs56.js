#!/usr/bin/env node
/* 🧱 La bibliothèque commune des blocs riches, lots 5 et 6 (assets/js/heritage-blocs-communs5.js, heritage-blocs-communs6.js ;
 *  serveur : lib/blocs_communs5.php, appelé par lib/enquetes_plus.php et lib/topic_sheets.php).
 *  1. Serveur : chaque sorte gardée pour ses hôtes (27 dans l'enquête, 30 dans une Fiche ; 🗳 vote refusé dans une Fiche ; 🔢 Sosa,
 *     ◧ avant / après, 🎞 visite, ❓ quiz refusés dans l'enquête) ; 🗂 📌 ✂ 🎏 🎞 🗳 jamais dans un bloc composé ; liens http(s) et
 *     images de Commons seulement ; en consultation : vivants et fiches confidentielles remplacés, les voix sans nom ;
 *     chaque lecture (k5pl, k5house, k5same, k5sosa, k5trade, k5names, k5hist, k5trip, k5sign, k5gaps, k5placeold) répond.
 *  2. Navigateur, enquête : la bibliothèque (rubriques de l'enquête d'abord, puis « Le lieu et l'époque », « Raconter et mettre en
 *     page ») propose les 27 sortes, pas celles des Fiches seules ; recherche ; chaque sorte s'ajoute (↶) ; 📌 se pose en haut ;
 *     les blocs remplis se dessinent, s'enregistrent, tiennent après rechargement, s'impriment ; 🗂 onglets (clic, clavier, ＋) ;
 *     🗳 une voix (↶) ; consultation : lecture seule, sans vivant, voix sans nom ; 390 px clair et sombre.
 *  3. Navigateur, Fiche : « Les blocs habituels » d'abord, puis les rubriques (dont « Le lieu et l'époque », « La famille »,
 *     « Raconter et partager ») ; 🗳 absent ; chaque sorte s'ajoute ; ❓ quiz ; 🎏 couleur par la boîte de l'app ; impression
 *     (✂ saut de page, 🗂 tous les onglets, ◧ côte à côte) ; 390 px clair et sombre ; aucune erreur dans la console.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-blocs-communs56.js */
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
const t = async (name, fn) => { if (process.env.BC56_ONLY && !new RegExp(process.env.BC56_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const L5 = ['meteo', 'sky', 'placeold', 'money', 'oldmap', 'house', 'same', 'sosa', 'goods', 'gloss', 'ba', 'tour', 'quiz', 'vote', 'pin', 'read'];
const L6 = ['trade', 'cost', 'names', 'pop', 'travel', 'sign', 'lang', 'thatday', 'commons', 'missing', 'tabs', 'more', 'space', 'pbreak', 'banner'];
// Depuis blocs-enquetes-2, 🔢 ◧ 🎞 ❓ (autrefois des Fiches seules) sont aussi proposés dans l’enquête, et 🗳 (autrefois de l’enquête seule)
// dans les Fiches : partage voulu. Les deux hôtes ont donc les mêmes sortes ; WAS_F_ONLY garde la liste pour les vérifier dans l’enquête.
const WAS_F_ONLY = ['sosa', 'ba', 'tour', 'quiz'], F_ONLY = [], E_ONLY = [];
const E = [...L5, ...L6].filter(k => !F_ONLY.includes(k));
const F = [...L5, ...L6].filter(k => !E_ONLY.includes(k));
const NOPART = ['tabs', 'pin', 'pbreak', 'tour', 'vote', 'banner'];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bc56-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    for (const f of ['moulin1900.png', 'moulin2026.png']) fs.writeFileSync(path.join(tmp, 'media', f), PNG);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/topic_sheets.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 64 << 20}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $st = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male', 'living'), 'anne' => $per('Anne', 'VALOMBRE', 'female', 'deceased', 1), 'leon' => $per('Léonard', 'MAZAUD', 'male')];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Limoges','France',45.833,1.261)"); $ids['limoges'] = (int) $pdo->lastInsertId();
$ty = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $y, $pl) use ($pdo, $ty) { if ($ty($tag)) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)")->execute([$pid, $ty($tag), $y, (string) $y, $pl]); } };
$ev($ids['pierre'], 'BIRT', 1772, $ids['tulle']); $ev($ids['pierre'], 'DEAT', 1840, $ids['tulle']); $ev($ids['marie'], 'BIRT', 1775, $ids['tulle']); $ev($ids['leon'], 'BIRT', 1745, $ids['tulle']);
$pdo->prepare("INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)")->execute([$ids['pierre'], $ids['marie']]); $fam = (int) $pdo->lastInsertId();
if ($ty('MARR')) { $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,1795,'1795',?)")->execute([$fam, $ty('MARR'), $ids['tulle']]); }
$pdo->prepare("INSERT INTO family_children(family_id,child_id) VALUES(?,?)")->execute([$fam, $ids['jean']]);
$pdo->prepare("INSERT INTO families(partner1_id) VALUES(?)")->execute([$ids['leon']]); $pdo->prepare("INSERT INTO family_children(family_id,child_id) VALUES(?,?)")->execute([(int) $pdo->lastInsertId(), $ids['pierre']]);
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Le moulin vers 1900','moulin1900.png','image')")->execute(); $ids['m1'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Le moulin aujourd’hui','moulin2026.png','image')")->execute(); $ids['m2'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['pierre'], 'Le moulin de Pierre MAZAUD']); $ids['inv'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['marie'], 'La naissance de Marie LACOMBE']); $ids['inv2'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const P = (id, n) => ({id, n});
    const pierre = P(ID.pierre, 'Pierre MAZAUD'), tulle = {pl: ID.tulle, pn: 'Tulle'};

    /** un bloc de chaque sorte, rempli (mêmes noms partout) */
    const filled = k => {
        const x = {
            meteo: {d: '1795-06-12', ...tulle}, sky: {d: '1795-06-12', ...tulle, t: '22:00'}, placeold: {...tulle, y: 1790, own: [{id: 'o1', n: 'Diocèse', v: 'Diocèse de Tulle'}]},
            money: {y: 1790, reg: '', rows: [{id: 'm1', q: '12 livres 10 sous'}]}, oldmap: {...tulle, lay: 'cassini', op: 60, z: 12},
            house: {p: pierre, y: 1800}, same: {p: pierre, y: 1800, gen: 2}, sosa: {p: pierre, gen: 3},
            goods: {src: 'Inventaire après décès, 3 E 145', y: '1840', rows: [{id: 'g1', t: 'Un lit garni de plumes', room: 'chambre', q: '1', v: '30 livres', note: ''}]},
            gloss: {terms: [{id: 't1', t: 'Ondoyé', d: 'Baptisé en urgence, sans la cérémonie', url: 'https://fr.wiktionary.org/wiki/ondoyer'}, {id: 't2', t: 'Piège', d: 'x', url: 'javascript:alert(1)'}]},
            ba: {a: {mid: ID.m1, l: 'Le moulin vers 1900'}, b: {mid: ID.m2, l: 'Le moulin aujourd’hui'}, pos: 40},
            tour: {steps: [{id: 's1', mid: ID.m1, t: 'Le moulin de Tulle', x: 'Ici vivait Pierre MAZAUD.'}, {id: 's2', mid: ID.m2, t: 'Le moulin aujourd’hui', x: 'Le même endroit.'}]},
            quiz: {qs: [{id: 'q1', q: 'Où est né Pierre MAZAUD ?', o: ['Tulle', 'Limoges'], ok: 0, why: 'Le registre de Tulle, 1772'}]},
            vote: {q: 'Quel titre pour le livret ?', opts: [{id: 'o1', t: 'Le moulin de Tulle'}, {id: 'o2', t: 'Les MAZAUD'}], votes: [{id: 'v1', who: 'Paulette', o: 'o1'}], closed: false},
            pin: {text: 'Pierre MAZAUD est né à Tulle en 1772.', tone: 'info'}, read: {text: 'Il était une fois le moulin de Tulle.', src: 'own', rate: 1, lang: ''},
            trade: {q: 'meunier'}, cost: {y: 1790, city: 'Paris'}, names: {y: 1900, ...tulle, sex: 0}, pop: {...tulle, y: 1900},
            travel: {a: {...tulle}, b: {pl: ID.limoges, pn: 'Limoges'}, y: 1850}, sign: {p: pierre}, lang: {...tulle, loc: 'Tula', names: [{l: 'oc', n: 'Tula'}]},
            thatday: {d: '1795-06-12', ...tulle},
            commons: {...tulle, items: [{t: 'Tulle, le moulin vers 1905', th: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Moulin.jpg/320px-Moulin.jpg', page: 'https://commons.wikimedia.org/wiki/File:Moulin.jpg', lic: 'CC BY-SA 4.0', lu: 'https://creativecommons.org/licenses/by-sa/4.0/', au: 'Paul DURAND', y: 1905},
                {t: 'Piège', th: 'https://exemple.org/x.jpg', page: 'https://exemple.org/x', lic: '', lu: '', au: '', y: 0}]},
            missing: {p: pierre, gen: 2},
            tabs: {parts: [{id: 'p1', kind: 'text', title: 'Le moulin', text: 'Le moulin tournait sur la Corrèze.'}, {id: 'p2', kind: 'gloss', title: 'Les mots', terms: [{id: 't1', t: 'Bief', d: 'Le canal qui mène l’eau au moulin', url: ''}]}], on: ''},
            more: {sum: 'Le détail du moulin', text: 'Trois meules et un bief.'}, space: {h: 40, line: true}, pbreak: {},
            banner: {t: 'La famille MAZAUD', sub: 'Meuniers à Tulle', bg: '#1f4e9c', mid: 0, f: '', al: 'center'},
        }[k] || {};
        return {id: 'c_' + k, kind: k, title: '', ...x};
    };

    /* ═════════ 1. serveur (sans navigateur) ═════════ */
    await t('serveur : 27 sortes dans l’enquête, 30 dans une Fiche ; 🗳 refusé dans une Fiche, 🔢 ◧ 🎞 ❓ refusés dans l’enquête ; 🗂 📌 ✂ 🎏 🎞 🗳 jamais dans un composé', async () => {
        const out = JSON.parse(php(String.raw`
$all = json_decode('${JSON.stringify([...L5, ...L6])}', true); $NP = json_decode('${JSON.stringify(NOPART)}', true);
$enq = array_column(enqp_custom_clean($pdo, array_map(fn($k) => ['id' => 'c_' . $k, 'kind' => $k, 'title' => ''], $all), 'enquete'), 'kind');
$fi = []; foreach ($all as $k) { $b = topic_clean_block(['type' => 'kit', 'kit' => ['id' => 'c_' . $k, 'kind' => $k, 'title' => '']]); $fi[$k] = $b ? $b['kit']['kind'] : null; }
$parts = []; foreach (['enquete', 'fiche'] as $h) { $c = enqp_custom_clean($pdo, [['id' => 'c_comp', 'kind' => 'compose', 'title' => '', 'parts' => array_map(fn($k) => ['id' => 'p_' . $k, 'kind' => $k], array_merge($NP, ['gloss', 'cost', 'more']))]], $h); $parts[$h] = array_column($c[0]['parts'] ?? [], 'kind'); }
$tabs = enqp_custom_clean($pdo, [['id' => 'c_t', 'kind' => 'tabs', 'title' => '', 'parts' => [['id' => 'p1', 'kind' => 'gloss'], ['id' => 'p2', 'kind' => 'tabs'], ['id' => 'p3', 'kind' => 'quiz']]]], 'enquete');
echo json_encode(['enq' => $enq, 'fi' => $fi, 'parts' => $parts, 'tabs' => array_column($tabs[0]['parts'] ?? [], 'kind')]);`));
        assert.deepStrictEqual(out.enq, E, 'les 27 sortes gardées dans l’enquête');
        for (const k of F) assert.strictEqual(out.fi[k], k, `« ${k} » va dans une Fiche`);
        assert.strictEqual(out.fi.vote, 'vote', '🗳 partagé avec les Fiches (blocs-enquetes-2)');
        for (const h of ['enquete', 'fiche']) { for (const k of NOPART) assert.ok(!out.parts[h].includes(k), `${h} : « ${k} » jamais dans un composé`); assert.ok(out.parts[h].includes('gloss') && out.parts[h].includes('cost'), `${h} : ${out.parts[h]}`); }
        assert.deepStrictEqual(out.tabs, ['gloss', 'quiz'], '🗂 pas d’onglets dans des onglets ; ❓ partagé avec l’enquête (blocs-enquetes-2)');
    });
    await t('serveur : le contenu est nettoyé (liens http(s), images de Commons seulement, nombres bornés, couleur #rrggbb, un vote par nom)', async () => {
        const raw = [...L5, ...L6].map(filled);
        raw.find(c => c.kind === 'oldmap').op = 900; raw.find(c => c.kind === 'space').h = 9999; raw.find(c => c.kind === 'banner').bg = 'red;background:url(x)';
        raw.find(c => c.kind === 'vote').votes.push({id: 'v2', who: 'paulette', o: 'o2'}, {id: 'v3', who: 'Marc', o: 'inconnu'});
        const out = JSON.parse(php(String.raw`
$list = json_decode(base64_decode('${Buffer.from(JSON.stringify(raw)).toString('base64')}'), true);
$e = []; foreach (enqp_custom_clean($pdo, $list, 'enquete') as $x) { $e[$x['kind']] = $x; }
$f = []; foreach (topic_kits_fix($pdo, array_values(array_filter(array_map(fn($c) => topic_clean_block(['type' => 'kit', 'kit' => $c]), $list)))) as $b) { $f[$b['kit']['kind']] = $b['kit']; }
echo json_encode(['e' => $e, 'f' => $f], JSON_UNESCAPED_UNICODE);`));
        const {e, f} = out;
        assert.deepStrictEqual(e.gloss.terms.map(x => x.url), ['https://fr.wiktionary.org/wiki/ondoyer', ''], 'javascript: refusé');
        assert.deepStrictEqual(e.commons.items.map(x => x.t), ['Tulle, le moulin vers 1905'], 'une image hors de Wikimedia Commons est retirée');
        assert.ok(e.oldmap.op <= 100, 'opacité bornée'); assert.ok(e.space.h <= 200, 'hauteur bornée'); assert.match(e.banner.bg, /^#[0-9a-f]{6}$/i, 'couleur #rrggbb seulement : ' + e.banner.bg);
        assert.ok(e.vote.votes.length <= 2, 'un vote par nom, choix connus seulement : ' + JSON.stringify(e.vote.votes)); assert.ok(e.vote.votes.every(v => ['o1', 'o2'].includes(v.o)));
        assert.strictEqual(f.ba.a.f, 'moulin1900.png', '◧ le nom du fichier relu dans la base'); assert.strictEqual(f.tour.steps[1].f, 'moulin2026.png');
        assert.strictEqual(f.quiz.qs[0].ok, 0); assert.strictEqual(f.tabs.parts.length, 2, '🗂 les onglets gardent leurs blocs');
    });
    await t('serveur : en consultation, vivants et fiches confidentielles remplacés (foyer, au même moment, Sosa, signer, ce qui manque), les voix sans nom', async () => {
        kioskOn(true);
        try {
            const list = ['house', 'same', 'sign', 'missing'].map(k => ({...filled(k), id: 'c_' + k + '2', p: P(ID.jean, 'Jean DURAND')})).concat([{...filled('sosa'), id: 'c_sosa2', p: P(ID.anne, 'Anne VALOMBRE')}, filled('vote'), filled('house')]);
            const out = JSON.parse(php(String.raw`
$list = enqp_custom_clean($pdo, json_decode(base64_decode('${Buffer.from(JSON.stringify(list)).toString('base64')}'), true), 'enquete');
$f = topic_kits_kiosk($pdo, [topic_clean_block(['type' => 'kit', 'kit' => json_decode(base64_decode('${Buffer.from(JSON.stringify({...filled('sosa'), p: P(ID.anne, 'Anne VALOMBRE')})).toString('base64')}'), true)])]);
echo json_encode(['k' => enqp_custom_kiosk($pdo, $list), 'f' => $f], JSON_UNESCAPED_UNICODE);`));
            const s = JSON.stringify(out);
            assert.doesNotMatch(s, /Jean DURAND|Anne VALOMBRE|Paulette/, 'ni vivant, ni fiche confidentielle, ni nom de votant : ' + s.slice(0, 400));
            assert.match(s, /Pierre MAZAUD/, 'les morts restent');
            assert.strictEqual(out.k.find(c => c.kind === 'vote').votes.length, 1, 'la voix compte toujours');
        } finally { kioskOn(false); }
    });
    await t('serveur : chaque lecture répond (k5pl, k5house, k5same, k5sosa, k5trade, k5names, k5hist, k5trip, k5sign, k5gaps, k5placeold) ; un vivant reste masqué en consultation', async () => {
        const q = {k5pl: {pl: ID.tulle}, k5house: {pid: ID.pierre, y: 1800}, k5same: {pid: ID.pierre, y: 1800, gen: 2}, k5sosa: {pid: ID.pierre, gen: 3}, k5trade: {q: 'meunier'}, k5names: {y: 1900, pl: ID.tulle},
            k5hist: {pl: ID.tulle}, k5trip: {a: ID.tulle, b: ID.limoges, y: 1850}, k5sign: {pid: ID.pierre}, k5gaps: {pid: ID.pierre, gen: 2}, k5placeold: {pl: ID.tulle, y: 1790}};
        const r = JSON.parse(php(String.raw`$q = json_decode('${JSON.stringify(q)}', true); $o = []; foreach ($q as $op => $x) { try { $o[$op] = enqp5_get($pdo, $op, $x); } catch (Throwable $e) { $o[$op] = ['error' => $e->getMessage()]; } } echo json_encode($o, JSON_UNESCAPED_UNICODE);`));
        for (const op of Object.keys(q)) assert.ok(r[op] && !r[op].error, `${op} : ${JSON.stringify(r[op]).slice(0, 200)}`);
        assert.strictEqual(r.k5pl.place.name, 'Tulle');
        assert.deepStrictEqual(r.k5sosa.rows.map(x => x.sosa), [1, 2], '🔢 1 Pierre, 2 son père Léonard : ' + JSON.stringify(r.k5sosa.rows.map(x => [x.sosa, x.who.n])));
        assert.ok(r.k5same.rows.some(x => x.rel === 'spouse' && /Marie LACOMBE/.test(x.who.n)), JSON.stringify(r.k5same.rows).slice(0, 300));
        assert.ok(r.k5trip.ok && r.k5trip.trip.km > 50 && r.k5trip.trip.modes.some(m => m.mode === 'walk'), JSON.stringify(r.k5trip).slice(0, 300));
        assert.ok(r.k5trade.found, '🔨 le meunier est dans le dictionnaire'); assert.ok(r.k5trade.source && r.k5trade.source.sources.length, 'avec ses sources');
        assert.ok(Array.isArray(r.k5gaps.items) && r.k5gaps.items.length, '🕳 des actes manquent'); assert.ok('installed' in r.k5names && 'installed' in r.k5hist, 'dit s’il est installé');
        kioskOn(true);
        try { const h = JSON.parse(php(String.raw`echo json_encode(enqp5_get($pdo, 'k5same', ['pid' => ${ID.pierre}, 'y' => 1800, 'gen' => 1]), JSON_UNESCAPED_UNICODE);`)); assert.doesNotMatch(JSON.stringify(h), /Jean DURAND/, 'le fils vivant est masqué'); }
        finally { kioskOn(false); }
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], consoleErrs = [], online = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        // rien ne part sur Internet pendant les essais : les tuiles et les images de Commons sont servies par l'essai (et notées)
        await ctx.route(url => !/^http:\/\/127\.0\.0\.1[:/]/.test(String(url)) && !/^(data|blob):/.test(String(url)), r => { online.push(r.request().url()); return r.fulfill({status: 200, contentType: 'image/png', body: PNG}); });
        const p = await ctx.newPage();
        let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) consoleErrs.push(m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocsCommuns5 && window.LCNDA_EXT?.blocsCommuns6 && window.LCNDA_EXT?.enqPerso && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 30000});
        await p.goto(base); await ready();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso || {};
        const cust = async (id, ref) => ((await perso(id)).custom || []).find(c => c.id === ref);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const openInv = async id => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}).catch(async () => { await p.evaluate(() => window.LCNDA_APP.setModule('enquetes')); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 30000}); }); await sleep(500); }; // la toute première ouverture peut être lente
        const settled = () => p.waitForFunction(() => !document.querySelector('#workspace [data-enq-k-load]'), null, {timeout: 20000});
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const until = async (fn, msg) => { for (let i = 0; i < 75; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        const inBlk = (ref, sel) => `#workspace [data-enq-cbody="${ref}"] ${sel}`;
        const editMode = async () => { if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); } };
        const openLib = async () => { await editMode(); await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-q]'); };

        /* ═════════ 2. enquête ═════════ */
        await t('enquête : « Ajouter un bloc » — les rubriques de l’enquête d’abord, puis « Le lieu et l’époque » et « Raconter et mettre en page » ; les 27 sortes, pas celles des Fiches seules ; 👥 Homonymes est celui de toujours ; recherche', async () => {
            await openInv(ID.inv2); await openLib();
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.enq-lib[open]');
                return {lib: [...d.querySelectorAll('[data-enq-lib-xkind]')].map(b => [b.dataset.enqLibXkind, b.closest('[data-blk-lib-grp]')?.dataset.blkLibGrp]), secs: [...d.querySelectorAll('[data-enq-lib-sec]')].map(x => x.dataset.enqLibSec),
                    homonyms: !!d.querySelector('[data-enq-lib-show="homonyms"], [data-enq-lib-there="homonyms"]')}; });
            const iP = r.secs.indexOf('person'), iE = r.secs.indexOf('epoque'), iS = r.secs.indexOf('share');
            assert.ok(iP === 0 && iE > r.secs.indexOf('conclude') && iS > iE, 'les rubriques de toujours d’abord : ' + r.secs);
            for (const k of E) { const x = r.lib.find(y => y[0] === k); assert.ok(x, `« ${k} » proposé`); if (!WAS_F_ONLY.includes(k)) assert.ok(['person', 'epoque', 'share'].includes(x[1]), `${k} : ${x[1]}`); } // 🔢 ◧ 🎞 ❓ partagés : rangés par blocs-enquetes-2 dans les rubriques de l’enquête
            for (const k of WAS_F_ONLY) assert.ok(r.lib.some(x => x[0] === k), `« ${k} » proposé dans l’enquête (partagé, blocs-enquetes-2)`);
            assert.ok(r.homonyms, '👥 Homonymes possibles : le bloc de toujours de l’enquête');
            const vis = () => p.evaluate(() => [...document.querySelectorAll('dialog.enq-lib [data-blk-lib-card]')].filter(x => !x.hidden && x.dataset.enqLibXkind).map(x => x.dataset.enqLibXkind));
            await p.fill('dialog.enq-lib [data-blk-lib-q]', 'onglets'); assert.deepStrictEqual(await vis(), ['tabs']);
            await p.fill('dialog.enq-lib [data-blk-lib-q]', 'cassini'); assert.deepStrictEqual(await vis(), ['oldmap'], 'par l’aide');
            await p.fill('dialog.enq-lib [data-blk-lib-q]', 'prenoms a la mode'); assert.deepStrictEqual(await vis(), ['names'], 'sans les accents');
            await closeDialogs();
        });
        await t('enquête : chaque sorte s’ajoute depuis la bibliothèque (pleine largeur pour 🗂 🎏 🗺…) ; 📌 se pose en haut ; ↶ Annuler retire le dernier', async () => {
            await openInv(ID.inv2);
            for (const k of E) {
                await openLib(); await p.fill('dialog.enq-lib [data-blk-lib-q]', '');
                await p.click(`dialog.enq-lib [data-enq-lib-xkind="${k}"]`);
                await until(async () => ((await perso(ID.inv2)).custom || []).some(c => c.kind === k), `« ${k} » ajouté`);
                await closeDialogs();
            }
            const ps = await perso(ID.inv2), byK = Object.fromEntries(ps.custom.map(c => [c.kind, c.id]));
            assert.deepStrictEqual(ps.custom.map(c => c.kind).sort(), [...E].sort(), 'les 27 sortes enregistrées');
            assert.strictEqual(ps.layout.order[0], byK.pin, '📌 « À retenir » en haut de la page');
            for (const k of ['tabs', 'banner', 'oldmap']) assert.strictEqual(String(ps.layout.widths[byK[k]]), '12', `${k} : pleine largeur`);
            await toastUndo('ajouté');
            await until(async () => !((await perso(ID.inv2)).custom || []).some(c => c.kind === E[E.length - 1]), '↶ : le dernier retiré');
            assert.strictEqual(confirms, 0, 'jamais de confirm()');
        });

        const filledE = E.map(filled);
        await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {custom: filledE}});
        const checkE = async label => {
            await openInv(ID.inv); await settled();
            const r = await p.evaluate(ids => ids.map(id => { const b = document.querySelector(`[data-enq-cbody="${id}"]`); const f = b?.closest('.enq-frame'); const s = f && getComputedStyle(f); return {id, ok: !!b, txt: b?.textContent || '', frame: !!f, r: s?.borderTopLeftRadius}; }), filledE.map(c => c.id));
            for (const x of r) { assert.ok(x.ok && x.frame, `${label} ${x.id} : dessiné dans son cadre`); assert.strictEqual(x.r, '0px', x.id); assert.doesNotMatch(x.txt, /Chargement…/, x.id); }
            return Object.fromEntries(r.map(x => [x.id.slice(2), x.txt]));
        };
        await t('enquête : les 27 blocs remplis se dessinent avec la base d’exemple, chaque source a son ↗, rien ne part sur Internet sans qu’on le demande', async () => {
            const txt = await checkE('');
            assert.match(txt.sky, /Meeus/); assert.match(txt.money, /12 livres 10 sous/); assert.match(txt.gloss, /Ondoyé/); assert.match(txt.goods, /lit garni/);
            assert.match(txt.house, /Pierre MAZAUD|Marie LACOMBE/); assert.match(txt.same, /Marie LACOMBE/); assert.match(txt.trade, /meunier/i); assert.match(txt.travel, /Limoges/);
            assert.match(txt.thatday, /1795/); assert.match(txt.lang, /Occitan|Limousin|Tula/); assert.match(txt.commons, /moulin vers 1905/); assert.match(txt.vote, /Le moulin de Tulle/);
            assert.match(txt.tabs, /Le moulin tournait/); assert.match(txt.more, /Le détail du moulin/); assert.match(txt.banner, /La famille MAZAUD/); assert.match(txt.missing, /acte|Rien ne manque/);
            assert.match(txt.meteo + txt.names + txt.pop + txt.placeold, /Installer depuis Données|installé/, 'un jeu de données absent : un message clair, avec le lien pour l’installer');
            assert.ok(await p.$(inBlk('c_meteo', '[data-enq-k5-install], .enq-k5-install')) || /relev/.test(txt.meteo), '📦 le bouton d’installation');
            for (const k of ['sky', 'money', 'gloss', 'trade', 'thatday', 'commons', 'lang']) assert.ok(await p.$(inBlk('c_' + k, 'a[href^="https://"]')), `↗ ${k}`);
            assert.ok(!online.some(u => /wikidata|commons\.wikimedia|wikipedia|api\./.test(u) && !/upload\.wikimedia/.test(u)), 'aucune demande en ligne sans clic : ' + online.slice(0, 3));
        });
        await t('enquête : enregistrés, les blocs tiennent après rechargement de la page', async () => {
            await p.reload(); await ready();
            const txt = await checkE('rechargé'); assert.match(txt.pin, /né à Tulle en 1772/); assert.match(txt.gloss, /Ondoyé/); // ❓ est maintenant aussi dans l’enquête : « Ondoyé » est dans 📖
        });
        await t('enquête : 🗂 onglets — un clic et ← → changent d’onglet ; « ＋ Un onglet… » ajoute un bloc dedans (↶)', async () => {
            await openInv(ID.inv); await settled();
            const shown = () => p.evaluate(() => [...document.querySelectorAll('[data-enq-cbody="c_tabs"] [role=tabpanel]')].filter(x => !x.hidden).map(x => x.dataset.enqKPart));
            assert.deepStrictEqual(await shown(), ['p1']);
            await p.click(inBlk('c_tabs', '[data-enq-k6-tab="p2"]')); assert.deepStrictEqual(await shown(), ['p2']);
            await p.focus(inBlk('c_tabs', '[data-enq-k6-tab="p2"]')); await p.keyboard.press('ArrowRight'); assert.deepStrictEqual(await shown(), ['p1'], 'au clavier');
            // « ＋ Un onglet… » : la même fenêtre que « ＋ Ajouter un bloc » (cartes, 🔍), plus un petit menu
            await p.click(inBlk('c_tabs', '[data-enq-k-part-add]')); await p.waitForSelector('dialog.enq-k-part-dlg.blk-pick[open] [data-enq-k-part-kind]', {timeout: 5000});
            const items = await p.evaluate(() => [...document.querySelectorAll('dialog.enq-k-part-dlg[open] [data-enq-k-part-kind]')].map(x => x.textContent.trim()));
            assert.ok(!items.some(x => /Onglets|Bandeau|Saut de page/.test(x)), 'ni onglets, ni bandeau, ni saut de page dans des onglets : ' + items.join(' | '));
            await p.evaluate(() => [...document.querySelectorAll('dialog.enq-k-part-dlg[open] [data-enq-k-part-kind]')].find(x => /Glossaire/.test(x.textContent)).click());
            await until(async () => (await cust(ID.inv, 'c_tabs')).parts.length === 3, 'un onglet de plus');
            await toastUndo('ajoutée'); await until(async () => (await cust(ID.inv, 'c_tabs')).parts.length === 2, '↶ onglet');
        });
        await t('enquête : 🗳 une voix sur l’ordinateur (↶) ; 🗺 le curseur de la carte ancienne s’enregistre ; aucune fenêtre de confirmation', async () => {
            await openInv(ID.inv); await settled();
            await p.click(inBlk('c_vote', '[data-enq-k5-vt-add]')); await p.waitForSelector('dialog[open] [name=who]');
            await p.fill('dialog[open] [name=who]', 'Bernard'); await p.check('dialog[open] [name=o][value="o2"]'); await p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit());
            await until(async () => (await cust(ID.inv, 'c_vote')).votes.length === 2, 'voix comptée');
            await toastUndo('Voix'); await until(async () => (await cust(ID.inv, 'c_vote')).votes.length === 1, '↶ voix');
            await openInv(ID.inv); await settled();
            await p.$eval(inBlk('c_oldmap', '[data-enq-k5-op]'), el => { el.value = '30'; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); });
            await until(async () => (await cust(ID.inv, 'c_oldmap')).op === 30, 'opacité enregistrée');
            assert.strictEqual(confirms, 0);
        });
        await t('enquête, consultation : lecture seule, sans vivant ni nom de votant, rien demandé à Internet', async () => {
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {custom: [...filledE, {...filled('same'), id: 'c_same2', p: P(ID.jean, 'Jean DURAND')}]}});
            kioskOn(true); const before = online.length;
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openInv(ID.inv); await settled();
                const r = await p.evaluate(() => { const w = document.querySelector('.investigation-detail'), k = [...w.querySelectorAll('[data-enq-cbody]')];
                    return {enabled: k.flatMap(b => [...b.querySelectorAll('input:not([disabled]):not([type=range]):not(.ui-num-input), select:not([disabled]), textarea, form')]).length,
                        acts: k.flatMap(b => [...b.querySelectorAll('[data-enq-k5-set], [data-enq-k6-set], [data-enq-k5-vt-add], [data-enq-k6-cm-find], [data-enq-k6-wd], [data-enq-k-part-add], [data-enq-k5-install], [data-enq-k6-install]')]).length, text: w.textContent}; });
                assert.strictEqual(r.enabled, 0, 'aucun champ'); assert.strictEqual(r.acts, 0, 'aucun geste, aucun bouton « installer »');
                assert.doesNotMatch(r.text, /Jean DURAND|Anne VALOMBRE|Paulette/, 'ni vivant, ni fiche confidentielle, ni nom de votant');
                assert.match(r.text, /Pierre MAZAUD/);
                assert.ok(!online.slice(before).some(u => /upload\.wikimedia|data\.geopf|ign\.fr|tile/.test(u)), 'en consultation, ni tuile ni image d’Internet : ' + online.slice(before, before + 3));
            } finally { kioskOn(false); await p.evaluate(() => { document.body.classList.remove('is-kiosk'); }); await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {custom: filledE}}); }
        });
        await t('enquête : le rapport imprime chaque bloc rempli, sans bouton ni formulaire', async () => {
            const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv);
            for (const re of [/Ondoyé/, /12 livres 10 sous/, /lit garni/, /Quel titre pour le livret/, /né à Tulle en 1772/, /Le moulin tournait/, /Bief/, /Trois meules/, /La famille MAZAUD/, /Meeus/, /meunier/i, /Limoges/])
                assert.match(html, re);
            assert.doesNotMatch(html, /<button|<form|<select|<textarea|<input/, 'ni bouton ni formulaire');
            assert.doesNotMatch(html, /Paulette/, 'les noms des votants ne sont pas imprimés');
        });
        await t('⭐ modèles : la forme sans le contenu', async () => {
            const r = await p.evaluate(list => { const L = window.LCNDA_EXT.blocsCommuns; return list.map(c => ({k: c.kind, sk: L.skeleton(c)})); }, [...filledE, ...WAS_F_ONLY.filter(k => !filledE.some(c => c.kind === k)).map(filled)]);
            const s = JSON.stringify(r);
            for (const re of ['Ondoyé', 'lit garni', 'Paulette', 'né à Tulle', 'Le moulin tournait', 'Trois meules', 'La famille MAZAUD', 'Pierre MAZAUD', 'moulin vers 1905']) assert.ok(!s.includes(re), `« ${re} » n’est pas dans le modèle`);
            const by = Object.fromEntries(r.map(x => [x.k, x.sk]));
            assert.strictEqual(by.tabs.parts.length, 2, '🗂 les onglets restent (vides)'); assert.strictEqual(by.banner.bg, '#1f4e9c', '🎏 la couleur reste'); assert.strictEqual(by.space.h, 40);
        });
        await t('enquête, 390 px clair et sombre : les blocs des lots 5 et 6 tiennent dans l’écran', async () => {
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 860});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openInv(ID.inv); await settled();
                const r = await p.evaluate(() => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll('#workspace [data-enq-cbody]')].flatMap(b => [...b.querySelectorAll('*')]).filter(e => { const x = e.getBoundingClientRect(); return x.width && x.right > window.innerWidth + 2 && !e.closest('svg, .enq-k5-map, .enq-map, .data-table-wrap, .enq-k-scroll, table, details:not([open]) > :not(summary), [hidden]'); }).slice(0, 4).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right)),
                    tab: getComputedStyle(document.querySelector('[data-enq-k6-tab][aria-selected=true]')), banner: getComputedStyle(document.querySelector('.enq-k5-banner'))}));
                assert.ok(r.page <= 392, `${dark ? 'sombre' : 'clair'} : la page ${r.page}px`); assert.deepStrictEqual(r.out, [], `${dark ? 'sombre' : 'clair'} : rien ne dépasse`);
                const st = await p.evaluate(() => { const a = getComputedStyle(document.querySelector('[data-enq-k6-tab][aria-selected=true]')), b = getComputedStyle(document.querySelector('[data-enq-k6-tab][aria-selected=false]')); return {a: [a.backgroundColor, a.color, a.borderTopLeftRadius], b: [b.backgroundColor, b.color]}; });
                assert.notStrictEqual(st.a[0], st.a[1], 'l’onglet choisi se lit'); assert.notStrictEqual(st.b[0], st.b[1], 'les autres onglets se lisent'); assert.strictEqual(st.a[2], '0px', 'coins carrés');
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await p.setViewportSize({width: 1440, height: 900});
        });

        /* ═════════ 3. Fiche ═════════ */
        const sheet = await post('save_topic_sheet', {title: 'Le moulin de Tulle', subtitle: '', icon: '🏘', color: '', blocks: [{id: 'b_t', type: 'text', title: 'En bref', width: '12', text: 'Le moulin.'}]});
        const SID = Number(sheet.id);
        const kits = async id => ((await api('topic_sheet', {id})).blocks || []).filter(b => b.type === 'kit');
        const openSheet = async (id, editing = false) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, id); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000});
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } await sleep(300); };
        const openAdd = async () => { await openSheet(SID, true); await p.click('[data-fi-add]'); await p.waitForSelector('dialog[open] [data-blk-lib-q]'); };
        await t('Fiche : « Les blocs habituels » d’abord, puis les rubriques claires (dont Le lieu et l’époque, La famille, Raconter et partager) ; 🗳 absent ; recherche', async () => {
            assert.ok(SID, 'Fiche créée'); await openAdd();
            const r = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return {grps: [...d.querySelectorAll('[data-blk-lib-grp]')].map(x => x.dataset.blkLibGrp), all: [...d.querySelectorAll('[data-fi-kind]')].map(x => [x.dataset.fiKind, x.closest('[data-blk-lib-grp]').dataset.blkLibGrp])}; });
            assert.strictEqual(r.grps[0], 'habituels', 'les blocs habituels en premier');
            for (const g of ['epoque', 'famille', 'raconter']) assert.ok(r.grps.includes(g), `rubrique « ${g} »`);
            assert.ok(r.grps.indexOf('epoque') < r.grps.indexOf('mise') && r.grps.indexOf('relier') < r.grps.indexOf('epoque'), 'les nouvelles rubriques avant « Mise en page » : ' + r.grps);
            for (const k of F) assert.ok(r.all.some(x => x[0] === 'kit:' + k), `« ${k} » proposé`);
            assert.ok(r.all.some(x => x[0] === 'kit:vote'), '🗳 le vote de la famille partagé avec les Fiches (blocs-enquetes-2)');
            const g = Object.fromEntries(r.all.map(x => [x[0].replace(/^kit:/, ''), x[1]]));
            assert.strictEqual(g.sosa, 'famille'); assert.strictEqual(g.cost, 'epoque'); assert.strictEqual(g.quiz, 'raconter'); assert.strictEqual(g.banner, 'mise'); assert.strictEqual(g.tabs, 'mise');
            const vis = () => p.evaluate(() => [...document.querySelectorAll('dialog[open] [data-blk-lib-card]')].filter(x => !x.hidden).map(x => x.dataset.fiKind));
            await p.fill('dialog[open] [data-blk-lib-q]', 'sosa'); assert.deepStrictEqual(await vis(), ['kit:sosa']);
            await p.fill('dialog[open] [data-blk-lib-q]', 'rideau'); assert.deepStrictEqual(await vis(), ['kit:ba'], 'par l’aide');
            await closeDialogs();
        });
        await t('Fiche, 390 px clair et sombre : la fenêtre « Ajouter un bloc » tient dans l’écran, la recherche marche', async () => {
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 800});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openAdd(); await p.fill('dialog[open] [data-blk-lib-q]', 'voyager');
                const r = await p.evaluate(() => { const d = document.querySelector('dialog[open]'), b = d.getBoundingClientRect(), body = d.querySelector('.h-dialog-body');
                    return {left: b.left, right: b.right, sw: body.scrollWidth, cw: body.clientWidth, page: document.documentElement.scrollWidth, cards: [...d.querySelectorAll('[data-blk-lib-card]')].filter(x => !x.hidden).map(x => x.dataset.fiKind)}; });
                assert.ok(r.left >= 0 && r.right <= 391 && r.sw <= r.cw + 1 && r.page <= 391, JSON.stringify(r)); assert.deepStrictEqual(r.cards, ['kit:travel']);
                await closeDialogs();
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('Fiche : chaque sorte s’ajoute depuis « Ajouter un bloc » et s’enregistre ; 📌 se pose en haut ; ↶ Annuler retire le dernier', async () => {
            for (const k of F) {
                await openAdd(); await p.evaluate(x => { const i = document.querySelector(`dialog[open] [data-fi-kind="kit:${x}"]`); i.closest('details').open = true; i.click(); }, k);
                await p.waitForFunction(() => !document.querySelector('dialog[open] [data-blk-lib-q]'));
                await until(async () => (await kits(SID)).some(b => b.kit.kind === k), `« ${k} » ajouté`);
            }
            const ks = await kits(SID); assert.deepStrictEqual(ks.map(b => b.kit.kind).sort(), [...F].sort(), 'les 30 sortes enregistrées');
            const s = await api('topic_sheet', {id: SID}); assert.strictEqual(s.blocks[0].kit?.kind, 'pin', '📌 en haut de la Fiche');
            assert.strictEqual(String(s.blocks.find(b => b.kit?.kind === 'banner').width), '12', '🎏 pleine largeur');
            await toastUndo('ajouté|Bloc'); await until(async () => !(await kits(SID)).some(b => b.kit.kind === F[F.length - 1]), '↶ : le dernier retiré');
        });
        const fiKits = F.map(filled);
        await post('save_topic_sheet', {id: SID, title: 'Le moulin de Tulle', subtitle: '', icon: '🏘', color: '', blocks: fiKits.map((c, i) => ({id: 'b_' + i, type: 'kit', title: '', width: '12', kit: c}))});
        const checkF = async () => {
            await openSheet(SID); await settled();
            const r = await p.evaluate(ids => ids.map(id => ({id, ok: !!document.querySelector(`#workspace [data-enq-cbody="${id}"]`), txt: document.querySelector(`#workspace [data-enq-cbody="${id}"]`)?.textContent || ''})), fiKits.map(c => c.id));
            for (const x of r) { assert.ok(x.ok, `${x.id} : dessiné`); assert.doesNotMatch(x.txt, /Chargement…/, x.id); }
            return Object.fromEntries(r.map(x => [x.id.slice(2), x.txt]));
        };
        await t('Fiche : les 30 blocs remplis se dessinent, tiennent après rechargement ; ❓ le quiz répond ; ◧ le rideau ; 🔢 la liste Sosa', async () => {
            let txt = await checkF();
            assert.match(txt.sosa, /Léonard MAZAUD/); assert.match(txt.quiz, /Où est né Pierre MAZAUD/); assert.match(txt.tour, /Le moulin de Tulle/);
            assert.ok(await p.$(inBlk('c_ba', '[data-enq-k5-ba-pos]')), '◧ le curseur du rideau');
            await p.click(inBlk('c_quiz', '[data-enq-k5-qz="q1:0"]')); await p.waitForSelector(inBlk('c_quiz', '.enq-k5-qopt.is-ok'));
            assert.match(await p.textContent(inBlk('c_quiz', '')), /Bonne réponse|1 bonne/);
            await p.reload(); await ready(); txt = await checkF(); assert.match(txt.banner, /La famille MAZAUD/); assert.match(txt.gloss, /Ondoyé/);
        });
        await t('Fiche : 🎏 la couleur du bandeau se choisit par la boîte de l’app (pas le sélecteur du navigateur) et s’enregistre (↶)', async () => {
            await openSheet(SID, true); await settled();
            await p.click(inBlk('c_banner', '[data-enq-k6-set]')); await p.waitForSelector('dialog[open] [name=t]');
            assert.strictEqual(await p.$('dialog[open] input[type=color]'), null, 'jamais le sélecteur du navigateur');
            await p.evaluate(() => { const i = document.querySelector('dialog[open] [name=bg]'); i.value = '#8a1c1c'; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); });
            await p.fill('dialog[open] [name=t]', 'Les MAZAUD de Tulle'); await p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit());
            await until(async () => (await kits(SID)).find(b => b.kit.kind === 'banner').kit.bg === '#8a1c1c', 'couleur enregistrée');
            assert.match(await p.getAttribute(inBlk('c_banner', '.enq-k5-banner'), 'style'), /138, 28, 28|8a1c1c/i);
            await toastUndo('réglé'); await until(async () => (await kits(SID)).find(b => b.kit.kind === 'banner').kit.bg === '#1f4e9c', '↶ couleur');
        });
        await t('Fiche : 🖨 l’impression — ✂ saut de page, 🗂 tous les onglets, ◧ les deux images côte à côte, ❓ les réponses à la fin, ni bouton ni formulaire', async () => {
            await openSheet(SID); await settled();
            const html = await p.evaluate(async () => { let printed = ''; const UI = window.LCNDA_UI, keep = UI.openPrintDialog; UI.openPrintDialog = o => { printed = o.html({texts: true, people: true, screens: false, quotes: true, data: true}); };
                try { document.querySelector('[data-fi-print]').click(); for (let i = 0; i < 60 && !printed; i++) await new Promise(r => setTimeout(r, 100)); } finally { UI.openPrintDialog = keep; }
                return printed; });
            assert.ok(html, 'la fenêtre Imprimer est appelée');
            assert.match(html, /break-after:\s*page|page-break-after:\s*always/, '✂ le saut de page');
            assert.match(html, /Le moulin tournait/); assert.match(html, /Bief/, '🗂 les deux onglets');
            assert.match(html, /enq-k5-ba-print/); assert.match(html, /Les réponses/); assert.match(html, /Le registre de Tulle, 1772/);
            assert.match(html, /La famille MAZAUD/); assert.match(html, /Le détail du moulin/); assert.match(html, /Trois meules/, '➕ le texte replié est imprimé ouvert');
            assert.doesNotMatch(html, /<button|<form|<select|<textarea|<input/, 'ni bouton ni formulaire');
            assert.doesNotMatch(html, /Une nouvelle page commence ici/, 'le repère d’écran n’est pas imprimé');
        });
        await t('Fiche, 390 px clair et sombre : les blocs tiennent dans l’écran', async () => {
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 860});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openSheet(SID); await settled();
                const r = await p.evaluate(() => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll('#workspace .h-fi-kit')].flatMap(b => [...b.querySelectorAll('*')]).filter(e => { const x = e.getBoundingClientRect(); return x.width && x.right > window.innerWidth + 2 && !e.closest('svg, .enq-k5-map, .enq-map, .data-table-wrap, .enq-k-scroll, table, details:not([open]) > :not(summary), [hidden]'); }).slice(0, 4).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right))}));
                assert.ok(r.page <= 392, `${dark ? 'sombre' : 'clair'} : la page ${r.page}px`); assert.deepStrictEqual(r.out, [], `${dark ? 'sombre' : 'clair'} : rien ne dépasse`);
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('Fiche, consultation : lecture seule, sans vivant ni fiche confidentielle, sans image d’Internet', async () => {
            await post('save_topic_sheet', {id: SID, title: 'Le moulin de Tulle', subtitle: '', icon: '🏘', color: '', blocks: [...fiKits, {...filled('sosa'), id: 'c_sosa2', p: P(ID.anne, 'Anne VALOMBRE')}].map((c, i) => ({id: 'b_' + i, type: 'kit', title: '', width: '12', kit: c}))});
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openSheet(SID); await settled();
                const k = await p.evaluate(() => ({which: [...document.querySelectorAll("#workspace .h-fi-kit input:not([disabled]):not([type=range]):not(.ui-num-input), #workspace .h-fi-kit select:not([disabled]), #workspace .h-fi-kit textarea, #workspace .h-fi-kit form")].map(e => e.outerHTML.slice(0, 160) + " @ " + e.closest("[data-enq-cbody]")?.dataset.enqCbody), text: document.querySelector("#workspace").textContent, img: [...document.querySelectorAll('#workspace .h-fi-kit img')].map(i => i.getAttribute('src')).filter(s => /^https?:/.test(s)), enabled: document.querySelectorAll('#workspace .h-fi-kit input:not([disabled]):not([type=range]):not(.ui-num-input), #workspace .h-fi-kit select:not([disabled]), #workspace .h-fi-kit textarea, #workspace .h-fi-kit form').length}));
                assert.strictEqual(k.enabled, 0, 'lecture seule : ' + k.which.join(' ; ')); assert.doesNotMatch(k.text, /Jean DURAND|Anne VALOMBRE/); assert.deepStrictEqual(k.img, [], 'aucune image d’Internet');
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('aucune erreur JavaScript ni dans la console', async () => { assert.deepStrictEqual(errs, []); assert.deepStrictEqual(consoleErrs, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
