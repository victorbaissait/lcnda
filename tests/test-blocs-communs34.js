#!/usr/bin/env node
/* 🧱 La bibliothèque commune des blocs riches, lots 3 et 4 (assets/js/heritage-blocs-communs3.js, heritage-blocs-communs4.js ;
 *  serveur : lib/blocs_communs3.php, appelé par lib/enquetes_plus.php et lib/topic_sheets.php).
 *  1. Serveur : chaque sorte est nettoyée pour ses hôtes (26 dans l'enquête, 18 dans une Fiche ; celles de l'enquête seule refusées
 *     dans une Fiche ; 🧮 refusé en haut de l'enquête ; 🔐 🗂 🏷 📤 jamais dans un bloc composé) ; liens http(s) seulement ; en
 *     consultation : 🔐 disparaît (enquête et Fiche), vivants et fiches confidentielles remplacés (candidats, ADN, confiance, parcours) ;
 *     📤 kmask ; 📎 fichiers (le contenu dit ce qu'il est, 8 Mo au plus, refus en consultation) ; 📖 kdep_add puis ↶ kdep_undo ;
 *     chaque lecture (kcand, kpar, kdnal, kepoque, kroute, kaddr, kwhere, kconf, kchg, ktags) répond.
 *  2. Navigateur, enquête : la bibliothèque propose les 26 sortes dans les rubriques de l'enquête ; créer (↶) ; gestes avec ↶ :
 *     🏷 mot-clé, 💬 message, ✅ grille, 🎯 étape, 🧠 bulle (ajout, flèches du clavier), 📆 calendrier, 📎 fichier (type et taille
 *     refusés, PDF gardé) ; jamais de confirm() ; 🏷 filtre la liste des enquêtes ; consultation : lecture seule, sans 🔐, sans vivant ;
 *     le rapport : tout sauf 🔐, sans bouton ; ⭐ modèle sans contenu ; 390 px clair et sombre.
 *  3. Navigateur, Fiche : 🔐 jamais imprimé, exporté (Markdown, page web), ni montré en consultation ; 🏷 filtre la liste des Fiches ;
 *     🧮 calcul de dates ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-blocs-communs34.js */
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
const t = async (name, fn) => { if (process.env.BC34_ONLY && !new RegExp(process.env.BC34_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const E = ['cands', 'parishes', 'depouil', 'dnam', 'epoque', 'press', 'proof', 'next', 'share', 'files', 'thread', 'priv', 'tags',
    'route', 'addr', 'cadas', 'oral', 'photod', 'illeg', 'biblio', 'where2', 'mind', 'toc', 'conf', 'changes', 'cal'];
const F = ['epoque', 'press', 'datecalc', 'share', 'files', 'thread', 'priv', 'tags', 'route', 'addr', 'cadas', 'oral', 'photod', 'biblio', 'where2', 'mind', 'toc', 'changes'];
// Depuis blocs-enquetes-2, ces sortes de l’enquête sont aussi proposées dans les Fiches (partage voulu) : elles ne sont plus « réservées ».
const SHARED_F = ['cands', 'dnam', 'proof', 'illeg', 'conf', 'cal'];
const E_ONLY = E.filter(k => !F.includes(k) && !SHARED_F.includes(k));
const NOPART = ['priv', 'toc', 'tags', 'share'];
const SECRET = 'SECRET-MAZAUD-PRIVE';
const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bc34-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'acte.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/topic_sheets.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 64 << 20}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $st = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male', 'living'), 'anne' => $per('Anne', 'VALOMBRE', 'female', 'deceased', 1)];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Naves','France',45.313,1.767)"); $ids['naves'] = (int) $pdo->lastInsertId();
$bt = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' ORDER BY id LIMIT 1")->fetchColumn();
if ($bt) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,1772,'1772',?)")->execute([$ids['pierre'], $bt, $ids['tulle']]); }
$pdo->exec("INSERT INTO sources(title,text) VALUES('Registre paroissial de Tulle','')"); $ids['source'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Acte de mariage','acte.png','image')")->execute(); $ids['media'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['pierre'], 'Le moulin de Pierre MAZAUD']); $ids['inv'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$ids['inv'], 'lead', 'Registre de Naves', 'to_explore']);
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['marie'], 'La naissance de Marie LACOMBE']); $ids['inv2'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /** un bloc de chaque sorte, rempli (les mêmes noms partout) */
    const filled = (k, pdfPath = '') => {
        const base = {id: 'c_' + k, kind: k, title: ''};
        const x = {
            cands: {pp: [{id: ID.marie, n: 'Marie LACOMBE'}, {id: ID.jean, n: 'Jean DURAND'}, {id: ID.anne, n: 'Anne VALOMBRE'}], note: 'Comparer les parrains'},
            parishes: {pl: ID.tulle, n: 'Tulle', km: 12, st: {'p:2': 'seen', 'bad key!': 'seen', 'p:9': 'nimporte'}},
            depouil: {reg: {cote: '3 E 145', lieu: 'Tulle', ans: '1780-1792'}, rows: [{id: 'r1', ty: 'bapteme', d: '3 mai 1781', nom: 'LACOMBE', pre: 'Antoine', sx: 'male', par: 'Pierre LACOMBE, parrain', vue: '12'}]},
            dnam: {ms: [{id: 'd1', mid: 0, n: 'Cousin VALOMBRE', cm: 99999, rel: 'cousin', anc: {id: ID.pierre, n: 'Pierre MAZAUD'}, note: 'Côté moulin'}]},
            epoque: {pl: ID.tulle, n: 'Tulle', from: 1800, to: 1780},
            press: {arts: [{id: 'a1', t: 'Incendie du moulin de Tulle', d: '1790', j: 'Le Courrier', url: 'https://gallica.bnf.fr/essai', x: 'Le moulin a brûlé'}, {id: 'a2', t: 'Lien piégé', url: 'javascript:alert(1)'}]},
            datecalc: {calcs: [{id: 'k1', t: 'Écart entre deux dates : 1 an'}, {id: 'k2', t: '   '}]},
            proof: {done: {search: true, nimporte: true}, notes: {search: 'Registres de Tulle vus'}},
            next: {off: ['ok:1', 'PAS BIEN !']},
            share: {intro: 'Pour la famille', out: 'Jean DURAND et Anne VALOMBRE, enfants de Pierre MAZAUD', at: '2026-12-05'},
            files: {files: [...(pdfPath ? [{id: 'f1', f: pdfPath, n: 'acte.pdf', size: PDF.length}] : []), {id: 'f2', f: '../../etc/passwd', n: 'x'}]},
            thread: {posts: [{id: 'm1', at: '2026-12-05T10:00:00Z', who: 'Paul', t: 'Bonjour la famille'}, {id: 'm2', t: '  '}]},
            priv: {text: SECRET},
            tags: {tags: ['Corrèze', 'corrèze', 'Meunier#', '']},
            route: {pid: ID.pierre, pn: 'Pierre MAZAUD', steps: [{id: 's1', d: '1772', t: 'Naissance', pl: ID.tulle, lat: 999, lon: 1}, {id: 's2', d: '1800', t: 'Ailleurs', lat: 999, lon: 1}]},
            addr: {q: 'rue du Moulin', own: [{id: 'o1', y: '1836', who: 'Pierre MAZAUD', note: 'Recensement de Tulle'}]},
            cadas: {mid: ID.media, iw: 1, ih: 1, marks: [{id: 'p1', x: 0.1, y: 0.1, w: 0.2, h: 0.2, n: 'B 112', note: 'La maison du moulin'}, {id: 'p2', x: 5, y: 5, w: 0, h: 0}], src: 'Cadastre napoléonien de Tulle'},
            oral: {who: 'Tante LACOMBE', d: '2026-11-30', qs: [{id: 'q1', q: 'Où habitait ton grand-père ?', done: true}], tx: 'Il habitait au moulin.', notes: [{id: 'a1', f: '../x.webm'}]},
            photod: {mid: ID.media, clues: [{id: 'c1', g: 'own', n: 'Col cassé', from: 1900, to: 1920, url: 'https://example.org/col'}, {id: 'c2', n: ''}], note: 'La noce'},
            illeg: {mid: ID.media, words: [{id: 'w1', crop: [0.1, 0.1, 0.2, 0.1], r: ['Mazaud', 'Mazand'], pick: 5}]},
            biblio: {refs: [{id: 'b1', ty: 'book', a: 'DURAND, Paul', t: 'Histoire des moulins de Tulle', y: '1900', url: 'ftp://x'}]},
            where2: {pl: ID.tulle, n: 'Tulle', st: {mairie: 'done'}},
            mind: {nodes: [{id: 'n1', t: 'Le moulin', x: 200, y: 100}, {id: 'n2', t: 'Le mariage', x: 5000, y: 300}], arrows: [{id: 'f1', a: 'n1', b: 'n2', t: 'donc'}, {id: 'f2', a: 'n1', b: 'zz'}]},
            toc: {num: true},
            conf: {p: {id: ID.pierre, n: 'Pierre MAZAUD'}},
            changes: {since: '2026-01-01'},
            cal: {own: [{id: 'e1', d: '2026-12-20', t: 'Archives de Tulle'}, {id: 'e2', d: 'pas une date', t: 'x'}]},
        }[k] || {};
        return {...base, ...x};
    };

    /* ═════════ 1. serveur (sans navigateur) ═════════ */
    await t('serveur : les 26 sortes de l’enquête et les 18 de la Fiche gardées ; celles de l’enquête seule refusées dans une Fiche ; 🧮 pas en haut de l’enquête ; 🔐 🗂 🏷 📤 jamais dans un composé', async () => {
        const out = JSON.parse(php(String.raw`
$E = json_decode('${JSON.stringify(E)}', true); $F = json_decode('${JSON.stringify(F)}', true); $NP = json_decode('${JSON.stringify(NOPART)}', true);
$enq = array_column(enqp_custom_clean($pdo, array_map(fn($k) => ['id' => 'c_' . $k, 'kind' => $k, 'title' => ''], array_merge($E, ['datecalc'])), 'enquete'), 'kind');
$fi = []; foreach (array_unique(array_merge($E, $F)) as $k) { $b = topic_clean_block(['type' => 'kit', 'kit' => ['id' => 'c_' . $k, 'kind' => $k, 'title' => '']]); $fi[$k] = $b ? $b['kit']['kind'] : null; }
$parts = []; foreach (['enquete', 'fiche'] as $h) { $c = enqp_custom_clean($pdo, [['id' => 'c_comp', 'kind' => 'compose', 'title' => '', 'parts' => array_map(fn($k) => ['id' => 'p_' . $k, 'kind' => $k], array_merge($NP, ['press', 'mind', 'datecalc']))]], $h); $parts[$h] = array_column($c[0]['parts'] ?? [], 'kind'); }
echo json_encode(['enq' => $enq, 'fi' => $fi, 'parts' => $parts]);`));
        assert.deepStrictEqual(out.enq, [...E, 'datecalc'], 'les 26 sortes gardées dans l’enquête, et 🧮 aussi : depuis blocs-enquetes-2, le calcul de dates est partagé avec l’enquête (il remplace sa carte « Dates »)');
        for (const k of F) assert.strictEqual(out.fi[k], k, `« ${k} » va dans une Fiche`);
        for (const k of E_ONLY) assert.strictEqual(out.fi[k], null, `« ${k} » est réservé à l’enquête`);
        for (const k of SHARED_F) assert.strictEqual(out.fi[k], k, `« ${k} » partagé avec les Fiches (blocs-enquetes-2)`);
        for (const h of ['enquete', 'fiche']) { for (const k of NOPART) assert.ok(!out.parts[h].includes(k), `${h} : « ${k} » jamais dans un composé`); assert.ok(out.parts[h].includes('press') && out.parts[h].includes('mind'), `${h} : ${out.parts[h]}`); }
    });
    await t('serveur : le contenu est nettoyé (liens http(s), nombres bornés, états connus, flèches vers des bulles qui existent, mots-clés sans doublon, fichier inconnu retiré)', async () => {
        const out = JSON.parse(php(String.raw`
$list = json_decode(base64_decode('${Buffer.from(JSON.stringify(E.map(k => filled(k)))).toString('base64')}'), true);
$c = enqp_custom_clean($pdo, $list, 'enquete'); $by = []; foreach ($c as $x) { $by[$x['kind']] = $x; }
$d = topic_clean_block(['type' => 'kit', 'kit' => json_decode(base64_decode('${Buffer.from(JSON.stringify(filled('datecalc'))).toString('base64')}'), true)]);
echo json_encode(['by' => $by, 'dc' => $d['kit']], JSON_UNESCAPED_UNICODE);`));
        const b = out.by;
        assert.strictEqual(b.press.arts[1].url, '', 'javascript: refusé'); assert.strictEqual(b.press.arts[0].url, 'https://gallica.bnf.fr/essai');
        assert.strictEqual(b.biblio.refs[0].url, '', 'ftp: refusé');
        assert.strictEqual(b.dnam.ms[0].cm, 4000, 'cM bornés'); assert.deepStrictEqual([b.epoque.from, b.epoque.to], [1780, 1800], 'années remises dans l’ordre');
        assert.deepStrictEqual(b.parishes.st, {'p:2': 'seen'}, 'états connus seulement'); assert.deepStrictEqual(b.proof.done, {search: true});
        assert.deepStrictEqual(b.next.off, ['ok:1']); assert.deepStrictEqual(b.tags.tags, ['Corrèze', 'Meunier'], 'sans doublon ni #');
        assert.strictEqual(b.thread.posts.length, 1, 'message vide retiré'); assert.strictEqual(b.files.files.length, 0, 'fichier inconnu ou chemin étrange : retiré');
        assert.strictEqual(b.oral.notes.length, 0); assert.strictEqual(b.cadas.marks.length, 1, 'parcelle hors de l’image : retirée'); assert.strictEqual(b.photod.clues.length, 1);
        assert.strictEqual(b.illeg.words[0].pick, 1, 'lecture choisie bornée'); assert.strictEqual(b.mind.nodes[1].x, 1000); assert.strictEqual(b.mind.arrows.length, 1, 'flèche vers une bulle inconnue retirée');
        assert.deepStrictEqual(b.cal.own.map(x => x.d), ['2026-12-20']); assert.strictEqual(b.route.steps[1].lat, null, 'coordonnées impossibles retirées'); assert.strictEqual(b.route.steps[0].lat, 45.267, 'les coordonnées du lieu relues dans la base');
        assert.doesNotMatch(b.share.out, /Jean DURAND|Anne VALOMBRE/, '📤 la version gardée ne nomme ni vivant ni fiche confidentielle'); assert.match(b.share.out, /Pierre MAZAUD/);
        assert.strictEqual(b.priv.text, SECRET, 'le bloc privé est gardé (pour soi)');
        assert.deepStrictEqual(out.dc.calcs.map(x => x.t), ['Écart entre deux dates : 1 an']);
    });
    await t('serveur : en consultation, 🔐 disparaît (enquête et Fiche) ; candidats, ADN, confiance, parcours, dépouillement sans vivant ni fiche confidentielle', async () => {
        kioskOn(true);
        try {
            const out = JSON.parse(php(String.raw`
$list = enqp_custom_clean($pdo, json_decode(base64_decode('${Buffer.from(JSON.stringify([...E.map(k => filled(k)), {...filled('route'), id: 'c_route2', pid: ID.jean, pn: 'Jean DURAND'}, {...filled('conf'), id: 'c_conf2', p: {id: ID.anne, n: 'Anne VALOMBRE'}}, {...filled('depouil'), id: 'c_dep2', rows: [{id: 'r9', nom: 'DURAND', pre: 'Jean', pid: ID.jean}]}, {id: 'c_comp', kind: 'compose', title: '', parts: [{id: 'p1', kind: 'cands', pp: [{id: ID.jean, n: 'Jean DURAND'}]}]}])).toString('base64')}'), true), 'enquete');
$k = enqp_custom_kiosk($pdo, $list);
$blocks = [topic_clean_block(['type' => 'kit', 'kit' => ['id' => 'c_p', 'kind' => 'priv', 'title' => 'À moi', 'text' => '${SECRET}']]), topic_clean_block(['type' => 'kit', 'kit' => ['id' => 'c_t', 'kind' => 'tags', 'tags' => ['Corrèze']]])];
echo json_encode(['k' => $k, 'f' => topic_kits_kiosk($pdo, $blocks)], JSON_UNESCAPED_UNICODE);`));
            const s = JSON.stringify(out);
            assert.ok(!out.k.some(c => c.kind === 'priv'), '🔐 disparaît de l’enquête'); assert.ok(!s.includes(SECRET), 'le texte privé n’est nulle part');
            assert.deepStrictEqual(out.f.map(b => b.kit.kind), ['tags'], '🔐 disparaît de la Fiche');
            assert.doesNotMatch(s, /Jean DURAND|Anne VALOMBRE|Cousin VALOMBRE/, 'ni vivant, ni fiche confidentielle, ni nom de cousin ADN : ' + s.slice(0, 300));
            assert.match(s, /Pierre MAZAUD/, 'les morts restent'); assert.match(s, /Marie LACOMBE/);
            assert.strictEqual(out.k.find(c => c.id === 'c_route2').steps.length, 0, 'le parcours d’un vivant n’est pas montré');
        } finally { kioskOn(false); }
    });
    await t('serveur : 📎 un fichier trop gros est refusé (8 Mo au plus)', async () => {
        const r = php(`try { enqp3_file($pdo, ['name' => 'gros.txt', 'data' => base64_encode(str_repeat('a', 8000001))], ${ID.inv}); echo 'accepté'; } catch (Throwable $e) { echo $e->getMessage(); }`);
        assert.match(r, /trop gros/);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocsCommuns3 && window.LCNDA_EXT?.blocsCommuns4 && window.LCNDA_EXT?.enqPerso && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso || {};
        const cust = async (id, ref) => ((await perso(id)).custom || []).find(c => c.id === ref);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const openInv = async id => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(500); };
        const settled = () => p.waitForFunction(() => !document.querySelector('#workspace [data-enq-k-load]'), null, {timeout: 15000});
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const until = async (fn, msg) => { for (let i = 0; i < 60; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        const inBlk = (ref, sel) => `#workspace [data-enq-cbody="${ref}"] ${sel}`;

        /* ═════════ 2. serveur, par l'app ═════════ */
        let pdfPath = '';
        await t('serveur : 📤 kmask ; 📎 PDF et CSV gardés, faux PDF, .exe, .eml sans en-tête refusés ; rien en consultation', async () => {
            const m = await post('enquetes_plus', {op: 'kmask', text: 'Jean DURAND, Anne VALOMBRE et Pierre MAZAUD'});
            assert.doesNotMatch(m.out, /Jean DURAND|Anne VALOMBRE/, JSON.stringify(m)); assert.match(m.out, /Pierre MAZAUD/);
            const up = (name, buf, extra = {}) => post('enquetes_plus', {op: 'perso_file', investigation_id: ID.inv, name, data: Buffer.from(buf).toString('base64'), ...extra});
            const a = await up('acte.pdf', PDF); assert.match(a.f || '', /^enquetes-fichiers\/enq\d+-[a-f0-9]{16}\.pdf$/, JSON.stringify(a)); assert.ok(fs.existsSync(path.join(tmp, 'media', a.f))); pdfPath = a.f;
            const c = await up('baptemes.csv', 'nom;prénom\nMAZAUD;Pierre\n'); assert.strictEqual(c.ty, 'csv', JSON.stringify(c));
            const e = await up('lettre.eml', 'From: archives@example.org\nSubject: Acte\n\nBonjour'); assert.strictEqual(e.ty, 'eml', JSON.stringify(e));
            const s = await post('enquetes_plus', {op: 'perso_file', sheet_id: 999999, name: 'acte.pdf', data: PDF.toString('base64')}); assert.ok(s.error, 'Fiche inconnue : refusé');
            for (const [n, b] of [['faux.pdf', 'pas un pdf'], ['programme.exe', 'MZ\x90\x00\x03'], ['sans.eml', 'Bonjour, rien d’autre'], ['page.txt', '<?php echo 1;'], ['image.png', fs.readFileSync(path.join(tmp, 'media', 'acte.png'))]]) {
                const r = await up(n, b); assert.ok(r.error, `« ${n} » refusé : ${JSON.stringify(r)}`);
            }
            kioskOn(true);
            try { assert.ok((await up('acte.pdf', PDF)).error, 'consultation : refusé'); assert.ok((await post('enquetes_plus', {op: 'kmask', text: 'x'})).error); }
            finally { kioskOn(false); }
        });
        await t('serveur : 📖 kdep_add fait les fiches et leur événement ; ↶ kdep_undo les retire (seulement elles, avec le jeton de l’ajout, et pas celles qui ont de la famille)', async () => {
            const r = await post('enquetes_plus', {op: 'kdep_add', investigation_id: ID.inv, lieu: 'Tulle', src: '3 E 145', rows: [{id: 'r1', ty: 'bapteme', d: '3 mai 1781', nom: 'LACOMBE', pre: 'Antoine', sx: 'male'}, {id: 'r2', ty: 'deces', d: '1790', nom: 'MAZAUD', pre: 'Léonard'}, {id: 'r3', nom: '', pre: ''}]});
            assert.strictEqual((r.made || []).length, 2, JSON.stringify(r));
            const pids = r.made.map(x => x.pid);
            assert.strictEqual(php(`echo $pdo->query("SELECT count(*) FROM persons WHERE id IN (${pids.join(',')})")->fetchColumn();`), '2');
            assert.ok(r.made.every(x => x.eid > 0), 'chacune avec son événement');
            assert.ok((await post('enquetes_plus', {op: 'kdep_undo', pids, tok: 'faux'})).error, 'sans le jeton de l’ajout : refusé');
            assert.ok((await post('enquetes_plus', {op: 'kdep_undo', pids: [ID.pierre], tok: r.tok})).error, 'une autre fiche : refusé');
            assert.strictEqual(php(`echo $pdo->query("SELECT count(*) FROM persons WHERE id=${ID.pierre}")->fetchColumn();`), '1', 'Pierre est toujours là');
            const u = await post('enquetes_plus', {op: 'kdep_undo', pids, tok: r.tok});
            assert.deepStrictEqual(u.gone.sort(), [...pids].sort(), JSON.stringify(u));
            assert.strictEqual(php(`echo $pdo->query("SELECT count(*) FROM persons WHERE id IN (${pids.join(',')})")->fetchColumn();`), '0');
            const r2 = await post('enquetes_plus', {op: 'kdep_add', investigation_id: ID.inv, rows: [{id: 'r1', ty: 'bapteme', nom: 'LACOMBE', pre: 'Jeanne', sx: 'female'}]}), pid2 = r2.made[0].pid;
            php(`$pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([${ID.marie}, ${pid2}]);`);
            const keep = await post('enquetes_plus', {op: 'kdep_undo', pids: [pid2], tok: r2.tok}); assert.deepStrictEqual(keep.gone, [], 'une fiche qui a déjà de la famille n’est pas retirée');
        });
        await t('serveur : chaque lecture répond (kcand, kpar, kdnal, kepoque, kroute, kaddr, kwhere, kconf, kchg, ktags) ; un vivant n’a pas de parcours en consultation', async () => {
            const q = {kcand: {iid: ID.inv, ids: [ID.marie, ID.jean].join(',')}, kpar: {pl: ID.tulle, km: 12}, kdnal: {}, kepoque: {pl: ID.tulle, from: 1780, to: 1800}, kroute: {pid: ID.pierre},
                kaddr: {q: 'Moulin'}, kwhere: {pl: ID.tulle}, kconf: {iid: ID.inv}, kchg: {iid: ID.inv}, ktags: {}};
            const r = {};
            for (const [op, x] of Object.entries(q)) { r[op] = await api('enquetes_plus', {op, ...x}); assert.ok(!r[op].error, `${op} : ${r[op].error}`); }
            assert.strictEqual(r.kcand.list.length, 2); assert.match(r.kcand.base.name, /Pierre MAZAUD/);
            assert.ok(r.kpar.list.some(x => x.n === 'Naves'), 'Naves est à côté : ' + JSON.stringify(r.kpar).slice(0, 300));
            assert.ok(Array.isArray(r.kepoque.list)); assert.ok(r.kroute.steps.some(s => s.pn === 'Tulle'), JSON.stringify(r.kroute));
            assert.ok(r.kwhere.list.some(x => x.url && /^https:/.test(x.url)), 'chaque endroit a son lien ↗'); assert.strictEqual(r.kconf.person.id, ID.pierre);
            kioskOn(true);
            try { const h = await api('enquetes_plus', {op: 'kroute', pid: ID.jean}); assert.strictEqual(h.hidden, 1); assert.deepStrictEqual(h.steps, []); assert.doesNotMatch(JSON.stringify(h), /Jean DURAND/); }
            finally { kioskOn(false); }
        });

        /* ═════════ 3. enquête ═════════ */
        await t('enquête : la bibliothèque propose les 26 sortes (rubriques de l’enquête) ; créer un bloc, puis ↶ Annuler le retire', async () => {
            await openInv(ID.inv2);
            if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); }
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-q]');
            const lib = await p.evaluate(() => [...document.querySelectorAll('dialog.enq-lib[open] [data-enq-lib-xkind]')].map(b => [b.dataset.enqLibXkind, b.closest('[data-blk-lib-grp]')?.dataset.blkLibGrp]));
            for (const k of E) { const x = lib.find(y => y[0] === k); assert.ok(x, `« ${k} » proposé`); assert.ok(['person', 'search', 'organize', 'conclude'].includes(x[1]), `${k} : ${x[1]}`); }
            assert.ok(lib.some(x => x[0] === 'datecalc'), '🧮 : depuis blocs-enquetes-2, le calcul de dates est proposé dans l’enquête (une seule carte avec « Dates »)');
            await p.fill('dialog.enq-lib [data-blk-lib-q]', 'mots illisibles');
            assert.deepStrictEqual(await p.evaluate(() => [...document.querySelectorAll('dialog.enq-lib [data-blk-lib-card]')].filter(x => !x.hidden).map(x => x.dataset.enqLibXkind)), ['illeg']);
            await p.click('dialog.enq-lib [data-enq-lib-xkind="illeg"]');
            await until(async () => ((await perso(ID.inv2)).custom || []).some(c => c.kind === 'illeg'), 'le bloc est créé');
            await toastUndo('ajouté');
            await until(async () => !((await perso(ID.inv2)).custom || []).some(c => c.kind === 'illeg'), '↶ : retiré');
            await closeDialogs();
        });

        const filledE = E.map(k => filled(k, pdfPath));
        await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {custom: filledE}});
        await t('enquête : les 26 blocs remplis se dessinent dans le cadre commun, chacun lit ce qu’il faut (rien ne reste « Chargement… »), chaque source a son ↗', async () => {
            await openInv(ID.inv); await settled();
            const r = await p.evaluate(ids => ids.map(id => { const b = document.querySelector(`[data-enq-cbody="${id}"]`); const f = b?.closest('.enq-frame'); const s = f && getComputedStyle(f); return {id, ok: !!b, txt: b?.textContent || '', frame: !!f, r: s?.borderTopLeftRadius, sh: s && s.boxShadow !== 'none'}; }), filledE.map(c => c.id));
            for (const x of r) { assert.ok(x.ok && x.frame, `${x.id} : dessiné dans son cadre`); assert.strictEqual(x.r, '0px', x.id); assert.ok(x.sh, `${x.id} : l’ombre décalée`); }
            const txt = Object.fromEntries(r.map(x => [x.id.slice(2), x.txt]));
            assert.match(txt.press, /Incendie du moulin de Tulle/); assert.match(txt.thread, /Bonjour la famille/); assert.match(txt.biblio, /Histoire des moulins de Tulle/);
            assert.match(txt.priv, new RegExp(SECRET), 'le bloc privé se lit… pour soi'); assert.match(txt.cal, /Archives de Tulle/); assert.match(txt.route, /Tulle/);
            assert.match(txt.where2, /Archives|mairie|Mairie/); assert.match(txt.toc, /Revue de presse|Incendie|Candidats|Bloc privé/);
            assert.ok(await p.$(inBlk('c_press', 'a[href^="https://gallica"]')), '↗ l’article'); assert.ok(await p.$(inBlk('c_where2', 'a[href^="https://"]')), '↗ où chercher');
            assert.ok(await p.$(inBlk('c_files', 'a[download]')), '📎 le PDF se télécharge');
            assert.ok(await p.$(inBlk('c_route', 'svg .enq-map-line, svg polyline')), '🛤 le trait sur la carte');
        });
        await t('enquête : gestes avec ↶ Annuler — 🏷 mot-clé, 💬 message, ✅ grille, 🎯 étape mise de côté, 📆 date, 🧠 bulle (ajout, flèches du clavier)', async () => {
            await openInv(ID.inv); await settled();
            await p.fill(inBlk('c_tags', '[data-enq-k-tag-add] [name=t]'), 'Moulin'); await p.press(inBlk('c_tags', '[data-enq-k-tag-add] [name=t]'), 'Enter');
            await until(async () => (await cust(ID.inv, 'c_tags')).tags.includes('Moulin'), 'mot-clé ajouté');
            await toastUndo('Mot-clé'); await until(async () => !(await cust(ID.inv, 'c_tags')).tags.includes('Moulin'), '↶ mot-clé');
            await openInv(ID.inv); await settled();
            await p.fill(inBlk('c_thread', '[data-enq-k-th-add] [name=t]'), 'Le moulin est à Naves'); await p.click(inBlk('c_thread', '[data-enq-k-th-add] [type=submit]'));
            await until(async () => (await cust(ID.inv, 'c_thread')).posts.length === 2, 'message ajouté');
            await toastUndo('Message'); await until(async () => (await cust(ID.inv, 'c_thread')).posts.length === 1, '↶ message');
            await openInv(ID.inv); await settled();
            await p.click(inBlk('c_proof', '[data-enq-k-gps="cite"]'));
            await until(async () => (await cust(ID.inv, 'c_proof')).done.cite === true, 'grille cochée');
            await toastUndo('fait'); await until(async () => !(await cust(ID.inv, 'c_proof')).done.cite, '↶ grille');
            await openInv(ID.inv); await settled();
            const step = await p.getAttribute(inBlk('c_next', '[data-enq-k-nx-off]'), 'data-enq-k-nx-off'); assert.ok(step, 'une étape conseillée');
            await p.click(inBlk('c_next', '[data-enq-k-nx-off]'));
            await until(async () => (await cust(ID.inv, 'c_next')).off.includes(step), 'étape mise de côté');
            await toastUndo('Étape'); await until(async () => !(await cust(ID.inv, 'c_next')).off.includes(step), '↶ étape');
            await openInv(ID.inv); await settled();
            await p.fill(inBlk('c_cal', '[data-enq-k-cal-add] [name=d]'), '2026-12-24'); await p.fill(inBlk('c_cal', '[data-enq-k-cal-add] [name=t]'), 'Écrire à la mairie de Naves'); await p.press(inBlk('c_cal', '[data-enq-k-cal-add] [name=t]'), 'Enter');
            await until(async () => (await cust(ID.inv, 'c_cal')).own.length === 2, 'date ajoutée');
            await toastUndo('Ajouté'); await until(async () => (await cust(ID.inv, 'c_cal')).own.length === 1, '↶ date');
            await openInv(ID.inv); await settled();
            await p.click(inBlk('c_mind', '[data-enq-k-mm-add]')); await p.waitForSelector('dialog[open] [name=t]');
            await p.fill('dialog[open] [name=t]', 'Les parrains'); await p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit());
            await until(async () => (await cust(ID.inv, 'c_mind')).nodes.length === 3, 'bulle ajoutée');
            await toastUndo('Bulle'); await until(async () => (await cust(ID.inv, 'c_mind')).nodes.length === 2, '↶ bulle');
            await openInv(ID.inv); await settled();
            const x0 = (await cust(ID.inv, 'c_mind')).nodes[0].x;
            await p.focus(inBlk('c_mind', '[data-enq-k-mn="n1"]')); await p.keyboard.press('ArrowRight');
            await until(async () => (await cust(ID.inv, 'c_mind')).nodes[0].x === x0 + 20, 'la bulle avance de 20 au clavier');
            await toastUndo('déplacée'); await until(async () => (await cust(ID.inv, 'c_mind')).nodes[0].x === x0, '↶ bulle déplacée');
            assert.strictEqual(confirms, 0, 'jamais de confirm()');
        });
        await t('enquête : 📎 type et taille refusés avant l’envoi (.exe, plus de 8 Mo) ; un PDF est joint, ↶ le retire du bloc', async () => {
            await openInv(ID.inv); await settled();
            const toasts = () => p.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' | '));
            await p.setInputFiles(inBlk('c_files', '[data-enq-k-fi-input]'), {name: 'programme.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ')});
            await until(async () => /Type de fichier refusé/.test(await toasts()), 'type refusé');
            await p.setInputFiles(inBlk('c_files', '[data-enq-k-fi-input]'), {name: 'gros.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(8_000_001, 32)});
            await until(async () => /Fichier trop gros/.test(await toasts()), 'taille refusée');
            assert.strictEqual((await cust(ID.inv, 'c_files')).files.length, 1, 'rien n’a été ajouté');
            await p.setInputFiles(inBlk('c_files', '[data-enq-k-fi-input]'), {name: 'mariage.pdf', mimeType: 'application/pdf', buffer: PDF});
            await until(async () => (await cust(ID.inv, 'c_files')).files.length === 2, 'PDF joint');
            await toastUndo('joint'); await until(async () => (await cust(ID.inv, 'c_files')).files.length === 1, '↶ fichier');
        });
        await t('enquête : 🏷 les mots-clés filtrent la liste des enquêtes', async () => {
            await closeDialogs();
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = 0; A.state.investigationFolderId = 0; A.state.investigationTag = ''; A.setModule('enquetes'); });
            await p.waitForSelector('[data-enq-tagf]', {timeout: 20000});
            const has = re => p.evaluate(r => new RegExp(r).test(document.querySelector('#workspace').textContent), re);
            assert.ok(await has('La naissance de Marie LACOMBE'));
            await p.click('[data-enq-tagf="Corrèze"]'); await p.waitForSelector('[data-enq-tagf="Corrèze"].is-on');
            assert.ok(await has('Le moulin de Pierre MAZAUD')); assert.ok(!(await has('La naissance de Marie LACOMBE')), 'l’autre enquête est cachée');
            await p.click('[data-enq-tagf="Corrèze"]'); await p.waitForSelector('[data-enq-tagf="Corrèze"]:not(.is-on)');
            assert.ok(await has('La naissance de Marie LACOMBE'), 'un second clic enlève le filtre');
        });
        await t('enquête, consultation : lecture seule (aucun champ, aucun bouton pour changer), sans 🔐, sans vivant ni fiche confidentielle', async () => {
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openInv(ID.inv); await settled();
                const r = await p.evaluate(() => { const w = document.querySelector('.investigation-detail'), k = [...w.querySelectorAll('[data-enq-cbody]')];
                    return {enabled: k.flatMap(b => [...b.querySelectorAll('input:not([disabled]), select:not([disabled]), textarea, form')]).length,
                        acts: k.flatMap(b => [...b.querySelectorAll('[data-enq-k-tag-add], [data-enq-k-th-add], [data-enq-k-mm-add], [data-enq-k-cal-add], [data-enq-k-fi-add], [data-enq-k-priv-edit], [data-enq-k-dep-base], [data-enq-k-cand-add], [data-enq-k-nx-off], [data-enq-k-mn][tabindex]')]).length,
                        priv: !!w.querySelector('[data-enq-cbody="c_priv"]'), text: w.textContent, ro: /Lecture seule/.test(w.querySelector('[data-enq-cbody="c_thread"]')?.textContent || '')}; });
                assert.strictEqual(r.enabled, 0, 'aucun champ'); assert.strictEqual(r.acts, 0, 'aucun geste');
                assert.ok(!r.priv, '🔐 pas montré'); assert.ok(!r.text.includes(SECRET));
                assert.doesNotMatch(r.text, /Jean DURAND|Anne VALOMBRE|Cousin VALOMBRE/, 'ni vivant ni fiche confidentielle'); assert.match(r.text, /Marie LACOMBE/);
                assert.ok(r.ro, '💬 le fil dit qu’il est en lecture seule');
            } finally { kioskOn(false); await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar?.(); }); }
        });
        await t('enquête : le rapport imprime chaque bloc rempli, jamais 🔐, sans bouton ni formulaire', async () => {
            const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv);
            for (const re of [/Incendie du moulin de Tulle/, /Bonjour la famille/, /Histoire des moulins de Tulle/, /Le moulin/, /Il habitait au moulin/, /Archives de Tulle/, /Comparer les parrains/, /3 E 145/, /Registres de Tulle vus/, /La maison du moulin/, /Col cassé/, /Mazaud/, /Corrèze/, /enfants de Pierre MAZAUD/])
                assert.match(html, re);
            assert.ok(!html.includes(SECRET), '🔐 jamais imprimé'); assert.doesNotMatch(html, /<button|<form|<select|<textarea/, 'ni bouton ni formulaire');
        });
        await t('⭐ modèles et « Par défaut » : la forme sans le contenu (et jamais le texte privé)', async () => {
            const r = await p.evaluate(list => { const L = window.LCNDA_EXT.blocsCommuns; return list.map(c => ({k: c.kind, sk: L.skeleton(c)})); }, filledE);
            const s = JSON.stringify(r);
            for (const re of [SECRET, 'Incendie', 'Bonjour la famille', 'Archives de Tulle', 'Comparer les parrains', 'Antoine', 'Il habitait', 'Col cassé', 'Histoire des moulins', 'Corrèze', 'Pour la famille']) assert.ok(!s.includes(re), `« ${re} » n’est pas dans le modèle`);
            const by = Object.fromEntries(r.map(x => [x.k, x.sk]));
            assert.deepStrictEqual(by.oral.qs.map(q => [q.q, q.done]), [['Où habitait ton grand-père ?', false]], '🗣 les questions restent (pas cochées)');
            assert.strictEqual(by.mind.nodes.length, 2, '🧠 les bulles restent'); assert.strictEqual(by.parishes.km, 12, '⛪ le rayon reste');
        });
        await t('390 px, clair et sombre : les blocs des lots 3 et 4 tiennent dans l’écran', async () => {
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 860});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openInv(ID.inv); await settled();
                const r = await p.evaluate(() => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll('#workspace [data-enq-cbody]')].flatMap(b => [...b.querySelectorAll('*')]).filter(e => { const x = e.getBoundingClientRect(); return x.width && x.right > window.innerWidth + 2 && !e.closest('svg, .enq-map, .data-table-wrap, .enq-k-scroll, table, details:not([open]) > :not(summary)'); }).slice(0, 4).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right)),
                    bg: getComputedStyle(document.querySelector('[data-enq-cbody="c_thread"]')?.closest('.enq-frame') || document.body).backgroundColor, fg: getComputedStyle(document.querySelector('[data-enq-cbody="c_thread"]') || document.body).color}));
                assert.ok(r.page <= 392, `${dark ? 'sombre' : 'clair'} : la page ${r.page}px`); assert.deepStrictEqual(r.out, [], `${dark ? 'sombre' : 'clair'} : rien ne dépasse`);
                assert.notStrictEqual(r.bg, r.fg, 'le texte se lit');
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await p.setViewportSize({width: 1440, height: 900});
        });

        /* ═════════ 4. Fiche ═════════ */
        const fiKits = [...F.map(k => filled(k, '')), {...filled('tags'), id: 'c_tags'}].filter((c, i, a) => a.findIndex(y => y.id === c.id) === i);
        const created = await post('save_topic_sheet', {title: 'Le moulin de Tulle', subtitle: '', icon: '🏘', color: '', blocks: fiKits.map((c, i) => ({id: 'b_' + i, type: 'kit', title: '', width: '12', kit: c}))});
        const other = await post('save_topic_sheet', {title: 'Le village de Naves', subtitle: '', icon: '🏘', color: '', blocks: [{id: 'b_t', type: 'text', title: 'En bref', width: '12', text: 'Le village.'}]});
        const SID = Number(created.id);
        const openSheet = async id => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, id); await p.waitForSelector(id ? '#workspace .h-fi-grid' : '#workspace [data-fi-tag], #workspace .h-fi-index, #workspace', {timeout: 20000}); await sleep(600); };
        await t('Fiche : les 18 sortes se dessinent ; 🧮 le calcul de dates calcule et garde un résultat (↶)', async () => {
            assert.ok(SID && other.id, 'fiches créées');
            const s = await api('topic_sheet', {id: SID}); assert.deepStrictEqual(s.blocks.map(b => b.kit.kind), F, 'les 18 sortes gardées');
            await openSheet(SID); await settled();
            if (!(await p.$('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector('.h-fi.is-editing'); await settled(); }
            const box = inBlk('c_datecalc', '[data-eb2-dates]'); assert.ok(await p.$(box), 'le calculateur est là');
            const gap = await p.$(inBlk('c_datecalc', '[data-eb2-dt="d1"], [name=d1]'));
            if (gap) { await p.fill(inBlk('c_datecalc', '[data-eb2-dt="d1"], [name=d1]'), '1781-05-03'); await p.fill(inBlk('c_datecalc', '[data-eb2-dt="d2"], [name=d2]'), '1790-01-01'); await sleep(300); }
            await p.click(inBlk('c_datecalc', '[data-enq-k-dc-keep]'));
            await until(async () => ((await api('topic_sheet', {id: SID})).blocks.find(b => b.kit.kind === 'datecalc').kit.calcs || []).length > 1, 'résultat gardé');
            await toastUndo('gardé'); await until(async () => (await api('topic_sheet', {id: SID})).blocks.find(b => b.kit.kind === 'datecalc').kit.calcs.length === 1, '↶ calcul');
        });
        await t('Fiche : 🔐 jamais dans 🖨 Imprimer, ⤓ Markdown, la page web, ni en consultation', async () => {
            await openSheet(SID); await settled();
            const r = await p.evaluate(async () => { let printed = ''; const UI = window.LCNDA_UI, keep = UI.openPrintDialog; UI.openPrintDialog = o => { printed = o.html({texts: true, people: true, screens: false, quotes: true, data: true}); };
                try { document.querySelector('[data-fi-print]').click(); for (let i = 0; i < 60 && !printed; i++) await new Promise(r => setTimeout(r, 100)); } finally { UI.openPrintDialog = keep; }
                return {printed, md: window.LCNDA_EXT.fiches.exportMarkdown?.() || '', html: window.LCNDA_EXT.fiches.exportHtml?.() || ''}; });
            assert.ok(r.printed, 'la fenêtre Imprimer est appelée');
            for (const [n, h] of Object.entries(r)) { assert.ok(!h.includes(SECRET), `${n} : pas de texte privé`); assert.match(h, /Incendie du moulin de Tulle/, n); }
            for (const h of [r.printed, r.html]) assert.doesNotMatch(h, /<button|<form|<select|<textarea/);
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openSheet(SID); await settled();
                const k = await p.evaluate(() => ({text: document.querySelector('#workspace').textContent, priv: !!document.querySelector('#workspace [data-enq-cbody="c_priv"]'), enabled: document.querySelectorAll('#workspace .h-fi-kit input:not([disabled]), #workspace .h-fi-kit select:not([disabled]), #workspace .h-fi-kit textarea, #workspace .h-fi-kit form').length}));
                assert.ok(!k.priv && !k.text.includes(SECRET), 'consultation : 🔐 pas montré'); assert.strictEqual(k.enabled, 0, 'lecture seule');
                assert.doesNotMatch(k.text, /Jean DURAND|Anne VALOMBRE/);
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('Fiche : 🏷 les mots-clés filtrent la liste des Fiches', async () => {
            await openSheet(0); await p.waitForSelector('[data-fi-tag]', {timeout: 20000});
            const has = re => p.evaluate(r => new RegExp(r).test(document.querySelector('#workspace').textContent), re);
            assert.ok(await has('Le village de Naves'));
            await p.click('[data-fi-tag="Meunier"]'); await p.waitForSelector('[data-fi-tag="Meunier"].is-on');
            assert.ok(await has('Le moulin de Tulle')); assert.ok(!(await has('Le village de Naves')), 'l’autre Fiche est cachée');
            await p.click('[data-fi-tag="Meunier"]'); await p.waitForSelector('[data-fi-tag="Meunier"]:not(.is-on)');
            assert.ok(await has('Le village de Naves'));
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
