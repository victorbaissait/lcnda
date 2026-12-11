#!/usr/bin/env node
/* 📒 Blocs des Fiches, 3e série (assets/js/heritage-blocs-fiches-3.js ; serveur : lib/blocs_fiches3.php) et ce qu'elle ajoute à des blocs
 *  qui existaient déjà (🥖 prix et salaires à soi, 🎏 couverture, 🎞 en galerie, 🗂 seulement les intertitres, 🍲 savoir-faire).
 *  1. Serveur : les 6 sortes gardées dans une fiche, dans l'enquête et dans un bloc composé ; bornes (liens http(s), heures, sortes) ;
 *     les ajouts aux blocs d'avant ; consultation : vivant et fiche confidentielle masqués, image privée retirée.
 *  2. Fiche : « ＋ Ajouter un bloc » montre les 6 (icône en haut, nom, une ligne d'aide, bonne rubrique) ; la recherche trouve les 16 idées
 *     (y compris celles qui existaient déjà) ; chacun s'ajoute (↶ Annuler), se remplit par ses fenêtres (lieu et personne par le menu de choix
 *     standard), s'enregistre, tient après rechargement ; × puis ↶ ; titre, couleur, ↑ ↓ comme les autres ; consultation : lecture seule ;
 *     390 px clair et sombre : rien ne dépasse.
 *  3. Enquête : les 6 dans la bibliothèque de l'enquête ; Éditeur de blocs : morceaux possibles d'un bloc composé.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-blocs-fiches-3.js */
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
const t = async (name, fn) => { if (process.env.BF3_ONLY && !new RegExp(process.env.BF3_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NEW = ['oldword', 'dayl', 'song', 'plainsrc', 'further', 'credits'];
const GROUP = {oldword: 'epoque', dayl: 'epoque', song: 'raconter', plainsrc: 'sourcer', further: 'raconter', credits: 'sourcer'};
const SECTION = {oldword: 'epoque', dayl: 'epoque', song: 'share', plainsrc: 'search', further: 'conclude', credits: 'share'};
/** les 16 idées demandées : ce qu'on tape, et la carte qui doit sortir (6 nouvelles, 10 qui existaient déjà) */
const IDEAS = [['couverture', 'banner'], ['sommaire', 'toc'], ['saviez', 'didyk'], ['avant apres', 'ba'], ['mot d epoque', 'oldword'], ['prix salaires', 'cost'],
    ['vie d un jour', 'dayl'], ['savoir-faire', 'recipe'], ['chanson poeme', 'song'], ['plan du lieu', 'cadas'], ['legendes', 'tour'], ['chiffres en grand', 'keyfig'],
    ['source a lire', 'plainsrc'], ['glossaire', 'gloss'], ['aller plus loin', 'further'], ['remerciements', 'credits']];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bf3-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    fs.writeFileSync(path.join(tmp, 'media', 'acte.png'), png); fs.writeFileSync(path.join(tmp, 'media', 'prive.png'), png);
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
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Acte de mariage','acte.png','image')")->execute(); $ids['media'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Photo de famille','prive.png','image')")->execute(); $ids['priv'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)")->execute([$ids['priv'], 'person', $ids['jean']]);
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['pierre'], 'La vie de Pierre MAZAUD']); $ids['inv'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64');

    /** un bloc de chaque sorte, rempli */
    const filled = k => ({id: 'c_' + k, kind: k, title: '', icon: '', ...({
        oldword: {w: 'Brassier', nat: 'nom masculin', d: 'Ouvrier agricole qui n’a que ses bras pour travailler.', now: 'journalier', ex: 'Pierre MAZAUD, brassier, demeurant à Tulle', exs: 'Acte de mariage, Tulle, 1791', era: 'jusqu’au XIXe siècle', src: 'Dictionnaire du monde rural', url: 'https://example.org/brassier'},
        dayl: {who: 'un meunier', pl: ID.tulle, pn: 'Tulle', y: 1850, rows: [{id: 'r2', h: '12:00', t: 'La soupe', note: ''}, {id: 'r1', h: '05:00', t: 'Ouvrir les vannes du moulin', note: 'Avant le jour'}, {id: 'r3', h: '25:99', t: 'Heure fausse', note: ''}]},
        song: {sk: 'song', tx: 'Là-haut sur la montagne\nL’était un vieux chalet', tr: 'Une chanson de veillée', au: 'inconnu', y: 'XIXe siècle', who: 'Marie LACOMBE', src: 'Cahier de chansons', url: 'javascript:alert(1)'},
        plainsrc: {ex: 'L’an mil sept cent nonante et un, le trois mai…', plain: 'Le 3 mai 1791, Pierre MAZAUD épouse Marie LACOMBE.', ref: 'Registre de Tulle, 4 E 272', d: '3 mai 1791', url: 'https://archives.example.org/4E272', mid: ID.media, f: 'faux.png'},
        further: {rows: [{id: 'r1', q: 'Où Pierre a-t-il appris le métier ?', who: 'fam', p: {id: ID.jean, n: 'Jean DURAND'}, note: ''}, {id: 'r2', q: 'Le contrat de mariage existe-t-il ?', who: 'res', p: {id: 0, n: ''}, note: 'Notaire de Tulle'}, {id: 'r3', q: '', who: 'fam'}]},
        credits: {rows: [{id: 'r1', k: 'thx', n: 'Jean, mon cousin', p: {id: ID.jean, n: 'Jean DURAND'}, what: 'les photos de famille'}, {id: 'r2', k: 'img', n: 'Acte de mariage', what: 'AD de la Corrèze', lic: 'domaine public', url: 'https://archives.example.org/'}, {id: 'r3', k: 'zzz', n: 'Marie LACOMBE', p: {id: ID.marie, n: 'Marie LACOMBE'}, what: ''}]},
    })[k] || {}});

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : les 6 sortes gardées dans une fiche, dans l’enquête et dans un bloc composé ; bornes (lien, heure, sorte, image relue)', async () => {
        const all = NEW.map(filled).concat([{id: 'c_cmp', kind: 'compose', title: 'Suite', icon: '', parts: NEW.map((k, i) => ({...filled(k), id: 'p' + i}))}]);
        const out = JSON.parse(php(String.raw`$l = json_decode(base64_decode('${b64(all)}'), true);
$e = enqp_custom_clean($pdo, $l, 'enquete'); $f = [];
foreach ($l as $c) { $b = topic_clean_block(['type' => 'kit', 'title' => '', 'kit' => $c]); if ($b) { $f[] = $b['kit']['kind']; } }
echo json_encode(['e' => $e, 'f' => $f], JSON_UNESCAPED_UNICODE);`));
        const by = Object.fromEntries(out.e.map(c => [c.id, c]));
        for (const k of NEW) { assert.ok(by['c_' + k], `enquête garde ${k}`); assert.ok(out.f.includes(k), `fiche garde ${k}`); }
        assert.deepStrictEqual(by.c_cmp.parts.map(p => p.kind), NEW, '🧩 les 6 dans un bloc composé');
        assert.deepStrictEqual(by.c_dayl.rows.map(r => r.h), ['12:00', '05:00', ''], 'heure fausse : vide');
        assert.strictEqual(by.c_song.url, '', 'javascript: refusé'); assert.strictEqual(by.c_oldword.url, 'https://example.org/brassier');
        assert.strictEqual(by.c_plainsrc.f, 'acte.png', 'le nom de fichier relu dans la base, jamais celui envoyé');
        assert.strictEqual(by.c_further.rows.length, 2, 'question vide retirée'); assert.deepStrictEqual(by.c_credits.rows.map(r => r.k), ['thx', 'img', 'thx'], 'sorte inconnue → merci');
    });
    await t('serveur : ce qui s’ajoute aux blocs d’avant — 🥖 prix à soi (toujours une source), 🎏 couverture, 🎞 galerie, 🗂 intertitres, 🍲 savoir-faire', async () => {
        const l = [{id: 'c_cost', kind: 'cost', title: '', icon: '', y: 1850, city: 'Paris', own: [{id: 'o1', k: 'price', t: '1 kg de pain', v: '3 sous', y: 1789, src: 'Mercuriale de Tulle', url: ''}, {id: 'o2', k: 'wage', t: 'Une journée de maçon', v: '1,50 franc', y: 1850, src: '', url: ''}, {id: 'o3', k: 'zzz', t: 'Le sel', v: '2 sous', src: '', url: 'https://example.org/sel'}]},
            {id: 'c_ban', kind: 'banner', title: '', icon: '', t: 'Les MAZAUD', sub: 'Meuniers de Tulle', bg: '#1f4e9c', size: 'cover'}, {id: 'c_tour', kind: 'tour', title: '', icon: '', steps: [], lay: 'grid'},
            {id: 'c_toc', kind: 'toc', title: '', icon: '', num: true, only: true}, {id: 'c_rec', kind: 'recipe', title: '', icon: '', sf: true, ings: [{id: 'i1', t: 'Une serpe'}], steps: [{id: 's1', t: 'Couper l’osier'}]}, {id: 'c_ban2', kind: 'banner', size: 'géant'}];
        const out = JSON.parse(php(String.raw`$l = json_decode(base64_decode('${b64(l)}'), true); $r = []; foreach ($l as $c) { $b = topic_clean_block(['type' => 'kit', 'kit' => $c]); $r[$c['id']] = $b ? $b['kit'] : null; } echo json_encode($r, JSON_UNESCAPED_UNICODE);`));
        assert.deepStrictEqual(out.c_cost.own.map(o => [o.k, o.t, o.v]), [['price', '1 kg de pain', '3 sous'], ['price', 'Le sel', '2 sous']], 'sans source : retiré ; sorte inconnue : un prix');
        assert.strictEqual(out.c_ban.size, 'cover'); assert.strictEqual(out.c_ban2.size, 'band'); assert.strictEqual(out.c_tour.lay, 'grid'); assert.strictEqual(out.c_toc.only, true); assert.strictEqual(out.c_rec.sf, true); assert.strictEqual(out.c_rec.ings[0].t, 'Une serpe');
    });
    await t('serveur : consultation — le vivant et la fiche confidentielle masqués (même le nom écrit à la main), l’image privée retirée', async () => {
        kioskOn(true);
        try {
            const l = [filled('further'), filled('credits'), {...filled('plainsrc'), id: 'c_p2', mid: ID.priv}, {...filled('credits'), id: 'c_c2', rows: [{id: 'a', k: 'thx', n: 'Anne', p: {id: ID.anne, n: 'Anne VALOMBRE'}, what: 'la généalogie'}]}];
            const out = JSON.parse(php(String.raw`$b = array_map(fn($c) => topic_clean_block(['type' => 'kit', 'kit' => $c]), json_decode(base64_decode('${b64(l)}'), true)); $b = topic_kits_fix($pdo, $b); echo json_encode(topic_kits_kiosk($pdo, $b), JSON_UNESCAPED_UNICODE);`));
            const s = JSON.stringify(out);
            assert.doesNotMatch(s, /Jean DURAND|Jean, mon cousin|Anne VALOMBRE|"Anne"/, s.slice(0, 600));
            assert.match(s, /Marie LACOMBE/, 'les morts restent');
            const p2 = out.find(b => b.kit.id === 'c_p2').kit; assert.deepStrictEqual([p2.mid, p2.f], [0, ''], 'image privée retirée');
        } finally { kioskOn(false); }
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], consoleErrs = [], online = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(url => !/^http:\/\/127\.0\.0\.1[:/]/.test(String(url)) && !/^(data|blob):/.test(String(url)), r => { online.push(r.request().url()); return r.fulfill({status: 200, contentType: 'image/png', body: Buffer.alloc(0)}); });
        const p = await ctx.newPage();
        let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) consoleErrs.push(m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocsFiches3 && window.LCNDA_EXT?.blocsCommuns?.KINDS?.credits && window.LCNDA_EXT?.enqPerso?.hostKit, null, {timeout: 30000});
        try { await p.goto(base); } catch (_) { await p.goto(base); }
        await ready();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const until = async (fn, msg) => { for (let i = 0; i < 75; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        const submit = () => p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit());
        const fit390 = async sel => p.evaluate(s => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll(s)].flatMap(b => [b, ...b.querySelectorAll('*')]).filter(e => { const x = e.getBoundingClientRect(); return x.width && x.right > window.innerWidth + 2 && !e.closest('svg, table, details:not([open]) > :not(summary), [hidden]'); }).slice(0, 4).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right))}), sel);
        const sheet = id => api('topic_sheet', {id});
        const kits = async id => ((await sheet(id)).blocks || []).filter(b => b.type === 'kit');
        const kitOf = async (id, kind) => (await kits(id)).find(b => b.kit.kind === kind)?.kit;
        const openSheet = async (id, editing = false) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, id); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000});
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } await sleep(300); };
        const openAdd = async id => { await openSheet(id, true); await p.click('[data-fi-add]'); await p.waitForSelector('dialog[open] [data-blk-lib-q]'); };
        const inBlk = (ref, sel) => `#workspace [data-enq-cbody="${ref}"] ${sel}`;
        const clickIn = async (ref, sel) => { await p.waitForSelector(inBlk(ref, sel)); await p.evaluate(x => document.querySelector(x).click(), inBlk(ref, sel)); };
        const pickInPicker = async (q, name) => { await p.waitForSelector('dialog.pk-dialog[open] .pk-input'); await p.fill('dialog.pk-dialog[open] .pk-input', q); await p.waitForSelector('dialog.pk-dialog[open] .pk-item'); await p.locator('dialog.pk-dialog[open] .pk-item', {hasText: name}).first().click(); await sleep(300); };

        const created = await post('save_topic_sheet', {title: 'Le moulin des MAZAUD', subtitle: '', icon: '🏘', color: '', blocks: [{id: 'b_t', type: 'divider', title: 'Les origines', width: '12'}, {id: 'b_x', type: 'text', title: 'En bref', width: '12', text: 'Le moulin.'}]});
        const SID = Number(created.id); assert.ok(SID, 'fiche créée');

        /* ═════════ 2. Fiche : la bibliothèque ═════════ */
        await t('« ＋ Ajouter un bloc » : les 6 cartes (icône en haut, nom, une ligne d’aide) dans leur rubrique ; la recherche trouve les 16 idées', async () => {
            await openAdd(SID);
            const r = await p.evaluate(ks => Object.fromEntries(ks.map(k => { const c = document.querySelector(`dialog[open] [data-fi-kind="kit:${k}"]`); return [k, c ? {grp: c.closest('[data-blk-lib-grp]')?.dataset.blkLibGrp, first: c.firstElementChild?.textContent.trim(), txt: c.textContent.replace(/\s+/g, ' ').trim()} : null]; })), NEW);
            for (const k of NEW) { assert.ok(r[k], `carte ${k}`); assert.strictEqual(r[k].grp, GROUP[k], `${k} dans « ${GROUP[k]} »`); assert.ok(/^\p{Extended_Pictographic}/u.test(r[k].first || ''), `${k} : icône en haut (${r[k].first})`); assert.ok(r[k].txt.length > 20, JSON.stringify(r[k])); }
            for (const [q, k] of IDEAS) {
                await p.fill('dialog[open] [data-blk-lib-q]', q); await sleep(120);
                const vis = await p.evaluate(() => [...document.querySelectorAll('dialog[open] [data-blk-lib-card]')].filter(x => !x.hidden).map(x => String(x.dataset.fiKind || '').replace(/^kit:/, '')));
                assert.ok(vis.includes(k), `« ${q} » → ${k} : ${vis.join(', ')}`);
            }
            await closeDialogs();
        });
        await t('chaque nouveau bloc s’ajoute depuis la bibliothèque, dans le cadre commun ; « ↶ Annuler » retire le dernier ; jamais de confirm()', async () => {
            for (const k of NEW) {
                await openAdd(SID); await p.evaluate(x => { const i = document.querySelector(`dialog[open] [data-fi-kind="kit:${x}"]`); i.closest('details').open = true; i.click(); }, k);
                await until(async () => !!(await kitOf(SID, k)), `« ${k} » ajouté`);
            }
            await p.waitForFunction(n => document.querySelectorAll('#workspace .h-fi-kit').length >= n, NEW.length);
            const r = await p.evaluate(() => [...document.querySelectorAll('#workspace .h-fi-block')].filter(b => b.querySelector('.h-fi-kit')).map(b => { const s = getComputedStyle(b); return {bw: parseFloat(s.borderTopWidth), radius: s.borderTopLeftRadius, shadow: s.boxShadow, up: !!b.querySelector('[data-fi-up]'), edit: !!b.querySelector('[data-fi-edit]'), del: !!b.querySelector('[data-fi-del]')}; }));
            assert.strictEqual(r.length, NEW.length);
            for (const x of r) { assert.ok(x.bw >= 1 && x.radius === '0px' && x.shadow !== 'none' && x.up && x.edit && x.del, JSON.stringify(x)); }
            await toastUndo('ajouté'); await until(async () => !(await kitOf(SID, 'credits')), '↶ le dernier retiré');
            assert.strictEqual(confirms, 0);
            await openAdd(SID); await p.evaluate(() => { const i = document.querySelector('dialog[open] [data-fi-kind="kit:credits"]'); i.closest('details').open = true; i.click(); }); await until(async () => !!(await kitOf(SID, 'credits')), 'remis');
        });
        const ref = async k => (await kitOf(SID, k)).id;
        await t('se remplir par ses fenêtres : 🪶 le mot, 🕰 pour qui (lieu par le menu de choix) et deux heures, 🎵 les vers, 📃 l’extrait, 🔭 une question (à qui : menu de choix), 🙏 un merci', async () => {
            await openSheet(SID);
            const R = Object.fromEntries(await Promise.all(NEW.map(async k => [k, await ref(k)])));
            // 🪶
            await clickIn(R.oldword, '[data-f3-set]'); await p.waitForSelector('dialog[open] [name=w]');
            await p.fill('dialog[open] [name=w]', 'Brassier'); await p.fill('dialog[open] [name=d]', 'Ouvrier agricole qui n’a que ses bras.'); await p.fill('dialog[open] [name=ex]', 'Pierre MAZAUD, brassier'); await p.fill('dialog[open] [name=src]', 'Dictionnaire du monde rural'); await submit();
            await until(async () => (await kitOf(SID, 'oldword')).w === 'Brassier', 'le mot');
            // 🕰
            await clickIn(R.dayl, '[data-f3-set]'); await p.waitForSelector('dialog[open] [name=who]');
            await p.fill('dialog[open] [name=who]', 'un meunier'); await p.fill('dialog[open] [name=y]', '1850');
            await p.click('dialog.bf3-dlg[open] [data-f3-pick="place:pl"]'); await pickInPicker('Tulle', 'Tulle'); await submit();
            await until(async () => { const k = await kitOf(SID, 'dayl'); return k.who === 'un meunier' && k.pl === ID.tulle && k.pn === 'Tulle' && k.y === 1850; }, 'pour qui, où, quand');
            for (const [h, tx] of [['12:00', 'La soupe'], ['05:00', 'Ouvrir les vannes du moulin']]) {
                await clickIn(R.dayl, '[data-f3-add]'); await p.waitForSelector('dialog[open] .ui-hm.is-time .ui-hm-input');
                await p.fill('dialog[open] .ui-hm.is-time .ui-hm-input', h); await p.press('dialog[open] .ui-hm.is-time .ui-hm-input', 'Tab'); await p.fill('dialog[open] [name=t]', tx); await submit(); await sleep(500);
            }
            await until(async () => (await kitOf(SID, 'dayl')).rows.length === 2, 'deux heures');
            await p.waitForFunction(r => { const l = [...document.querySelectorAll(`[data-enq-cbody="${r}"] .bf3-hour`)].map(x => x.textContent); return l.length === 2 && /5/.test(l[0]) && /12/.test(l[1]); }, R.dayl);
            assert.ok(await p.$(inBlk(R.dayl, '.bf3-daybar .bf3-dot')), 'la frise de 24 h');
            // 🎵
            await clickIn(R.song, '[data-f3-set]'); await p.waitForSelector('dialog[open] [name=tx]');
            await p.selectOption('dialog[open] [name=sk]', 'poem'); await p.fill('dialog[open] [name=tx]', 'Mignonne, allons voir si la rose\nQui ce matin avait déclose'); await p.fill('dialog[open] [name=au]', 'Pierre de Ronsard'); await p.fill('dialog[open] [name=src]', 'Odes, 1550'); await submit();
            await until(async () => (await kitOf(SID, 'song')).sk === 'poem', 'le poème');
            // 📃
            await clickIn(R.plainsrc, '[data-f3-set]'); await p.waitForSelector('dialog[open] [name=ex]');
            await p.fill('dialog[open] [name=ex]', 'L’an mil sept cent nonante et un, le trois mai…'); await p.fill('dialog[open] [name=plain]', 'Le 3 mai 1791, Pierre MAZAUD épouse Marie LACOMBE.'); await p.fill('dialog[open] [name=ref]', 'Registre de Tulle, 4 E 272'); await p.fill('dialog[open] [name=url]', 'pas un lien'); await submit(); await sleep(300);
            assert.ok(await p.$('dialog.bf3-dlg[open]'), 'un lien faux : la fenêtre reste ouverte'); await p.fill('dialog[open] [name=url]', 'https://archives.example.org/4E272'); await submit();
            await until(async () => /3 mai 1791/.test((await kitOf(SID, 'plainsrc')).plain), 'en clair');
            // 🔭
            await clickIn(R.further, '[data-f3-add]'); await p.waitForSelector('dialog[open] [name=q]');
            await p.fill('dialog[open] [name=q]', 'Qui a repris le moulin ?'); await p.click('dialog.bf3-dlg[open] [data-f3-pick="person:p"]'); await pickInPicker('LACOMBE', 'Marie LACOMBE'); await submit();
            await until(async () => (await kitOf(SID, 'further')).rows.some(r => r.p.id === ID.marie && r.who === 'fam'), 'question + personne');
            // 🙏
            await clickIn(R.credits, '[data-f3-add]'); await p.waitForSelector('dialog[open] [name=n]');
            await p.fill('dialog[open] [name=n]', 'Les archives de la Corrèze'); await p.fill('dialog[open] [name=what]', 'les registres'); await submit();
            await until(async () => (await kitOf(SID, 'credits')).rows.length === 1, 'un merci');
            assert.strictEqual(confirms, 0);
        });
        await t('ce qui s’ajoute aux blocs d’avant : 🥖 un prix à moi (source exigée), 🎏 couverture, 🎞 en galerie, 🗂 seulement les intertitres, 🍲 savoir-faire', async () => {
            const s = await sheet(SID);
            const more = [{kind: 'cost', y: 0, city: 'Paris'}, {kind: 'banner', t: 'Le moulin des MAZAUD', sub: 'Tulle, 1750-1900', bg: '#1f4e9c', mid: 0, f: '', al: 'center'}, {kind: 'tour', steps: [{id: 's1', mid: ID.media, f: '', t: 'L’acte', x: 'Le mariage de Pierre MAZAUD et Marie LACOMBE, une longue histoire racontée ici.'}]}, {kind: 'toc', num: true}, {kind: 'recipe', ings: [], steps: []}];
            await post('save_topic_sheet', {id: SID, title: s.title, subtitle: '', icon: s.icon, color: '', blocks: [...s.blocks, ...more.map((x, i) => ({id: 'b_m' + i, type: 'kit', title: '', width: '12', kit: {id: 'c_m' + x.kind, title: '', icon: '', ...x}}))]});
            await openSheet(SID);
            // 🥖
            await clickIn('c_mcost', '[data-f3-add]'); await p.waitForSelector('dialog[open] [name=v]');
            await p.fill('dialog[open] [name=t]', '1 kg de pain'); await p.fill('dialog[open] [name=v]', '3 sous'); await p.fill('dialog[open] [name=y]', '1789'); await submit(); await sleep(300);
            assert.ok(await p.$('dialog.bf3-dlg[open]'), 'sans source : refusé'); await p.fill('dialog[open] [name=src]', 'Mercuriale de Tulle'); await submit();
            await until(async () => (await kitOf(SID, 'cost')).own?.[0]?.src === 'Mercuriale de Tulle', 'prix sourcé');
            await p.waitForFunction(() => /3 sous/.test(document.querySelector('[data-enq-cbody="c_mcost"]')?.textContent || ''));
            // 🎏
            await clickIn('c_mbanner', '[data-enq-k6-set]'); await p.waitForSelector('dialog[open] [name=size]'); await p.selectOption('dialog[open] [name=size]', 'cover'); await submit();
            await until(async () => (await kitOf(SID, 'banner')).size === 'cover', 'couverture'); await p.waitForSelector(inBlk('c_mbanner', '.enq-k5-banner.is-cover'));
            const fs0 = await p.$eval(inBlk('c_mbanner', '.enq-k5-banner-t'), e => parseFloat(getComputedStyle(e).fontSize)); assert.ok(fs0 >= 36, 'grand titre : ' + fs0);
            // 🎞
            await clickIn('c_mtour', '[data-enq-k5-tr-lay]'); await until(async () => (await kitOf(SID, 'tour')).lay === 'grid', 'galerie'); await p.waitForSelector(inBlk('c_mtour', '.enq-k5-tour.is-grid'));
            // 🗂
            await p.check(inBlk('c_mtoc', '[data-enq-k-toc-only]')); await until(async () => (await kitOf(SID, 'toc')).only === true, 'intertitres');
            await p.waitForFunction(() => { const l = [...document.querySelectorAll('[data-enq-cbody="c_mtoc"] .enq-k-toc li')].map(x => x.textContent.trim()); return l.length === 1 && l[0] === 'Les origines'; });
            // 🍲
            await clickIn('c_mrecipe', '[data-kf-recipe-sf]'); await until(async () => (await kitOf(SID, 'recipe')).sf === true, 'savoir-faire');
            await p.waitForFunction(() => /Outils et matériaux/.test(document.querySelector('[data-enq-cbody="c_mrecipe"]')?.textContent || ''));
            // 🙏 « Les images de cette page » : l'image de la visite guidée
            const cr = await ref('credits'); await clickIn(cr, '[data-f3-scan]');
            await until(async () => (await kitOf(SID, 'credits')).rows.some(r => r.k === 'img'), 'image reprise');
        });
        await t('après rechargement, tout est là ; × retire une ligne et « ↶ Annuler » la remet ; titre et couleur ; ↓ déplace', async () => {
            await p.reload(); await ready(); await openSheet(SID);
            const R = Object.fromEntries(await Promise.all(NEW.map(async k => [k, await ref(k)])));
            const txt = Object.fromEntries(await p.evaluate(rs => Object.entries(rs).map(([k, r]) => [k, document.querySelector(`#workspace [data-enq-cbody="${r}"]`)?.textContent || '']), R));
            assert.match(txt.oldword, /Brassier/); assert.match(txt.oldword, /Pierre MAZAUD, brassier/); assert.match(txt.dayl, /La journée : un meunier/); assert.match(txt.dayl, /vers 1850/); assert.match(txt.dayl, /Tulle/); assert.match(txt.dayl, /Ouvrir les vannes/);
            assert.match(txt.song, /Mignonne/); assert.match(txt.song, /Ronsard/); assert.match(txt.plainsrc, /En clair/); assert.match(txt.plainsrc, /4 E 272/);
            assert.match(txt.further, /Qui a repris le moulin/); assert.match(txt.further, /Marie LACOMBE/); assert.match(txt.credits, /archives de la Corrèze/);
            assert.doesNotMatch(Object.values(txt).join(' '), /Personne #|#\d{2,}|fiche n°/i, 'jamais un numéro à la place d’un nom');
            await clickIn(R.dayl, '[data-f3-del]'); await until(async () => (await kitOf(SID, 'dayl')).rows.length === 1, 'ligne retirée');
            await toastUndo('retirée'); await until(async () => (await kitOf(SID, 'dayl')).rows.length === 2, '↶ ligne remise');
            // ✎ titre et couleur (la fenêtre de tous les blocs), puis ↓
            await openSheet(SID, true);
            const i = (await sheet(SID)).blocks.findIndex(b => b.type === 'kit' && b.kit.kind === 'song');
            await p.evaluate(x => document.querySelector(`#workspace [data-fi-edit="${x}"]`).click(), i); await p.waitForSelector('[name=kicon]');
            await p.fill('form [name=title]', 'La chanson des VALOMBRE'); await p.check('form [name=hascolor]'); await p.fill('form [name=color]', '#0055aa').catch(() => p.evaluate(() => { document.querySelector('form [name=color]').value = '#0055aa'; }));
            await p.click('form.h-fi-back [type=submit], dialog[open] .modal-actions [type=submit]');
            await p.waitForFunction(() => /La chanson des VALOMBRE/.test(document.querySelector('#workspace')?.textContent || ''), null, {timeout: 10000});
            const b = (await sheet(SID)).blocks[i]; assert.deepStrictEqual([b.title, b.color], ['La chanson des VALOMBRE', '#0055aa']);
            await p.evaluate(x => document.querySelector(`#workspace [data-fi-down="${x}"]`).click(), i);
            await until(async () => (await sheet(SID)).blocks.findIndex(b => b.type === 'kit' && b.kit.kind === 'song') === i + 1, 'déplacé');
        });
        await t('consultation (kiosque) : lecture seule ; le vivant ni l’image privée ne se montrent', async () => {
            const s = await sheet(SID); const j = s.blocks.findIndex(b => b.type === 'kit' && b.kit.kind === 'further');
            s.blocks[j].kit.rows.push({id: 'rx', q: 'Que sait Jean ?', who: 'fam', p: {id: ID.jean, n: 'Jean DURAND'}, note: ''});
            await post('save_topic_sheet', {id: SID, title: s.title, subtitle: '', icon: s.icon, color: '', blocks: s.blocks});
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openSheet(SID);
                const r = await p.evaluate(() => { const k = [...document.querySelectorAll('#workspace [data-enq-cbody]')];
                    return {enabled: k.flatMap(b => [...b.querySelectorAll('input:not([disabled]), select:not([disabled]), textarea, form')]).length, acts: k.flatMap(b => [...b.querySelectorAll('[data-f3-add], [data-f3-edit], [data-f3-del], [data-f3-set], [data-f3-scan], [data-f3-img], [data-enq-k5-tr-lay], [data-kf-recipe-sf]')]).length, txt: document.querySelector('#workspace').textContent}; });
                assert.deepStrictEqual([r.enabled, r.acts], [0, 0], 'rien à modifier');
                assert.doesNotMatch(r.txt, /Jean DURAND/); assert.match(r.txt, /Que sait Jean/);
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('390 px clair puis sombre : rien ne dépasse ; traits nets, coins carrés ; 4 px entre un libellé et son champ', async () => {
            await p.setViewportSize({width: 390, height: 860});
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await openSheet(SID);
                const r = await fit390('#workspace .h-fi-kit'); assert.ok(r.page <= 392, `${theme} : la page ${r.page}px`); assert.deepStrictEqual(r.out, [], theme);
            }
            const st = await p.$eval('#workspace .bf3-word', el => { const s = getComputedStyle(el); return [s.borderTopLeftRadius, s.boxShadow, s.paddingTop]; });
            assert.strictEqual(st[0], '0px'); assert.match(st[1], /5, 93, 255/, 'ombre bleue décalée'); assert.strictEqual(st[2], '12px');
            const R = await ref('further'); await clickIn(R, '[data-f3-add]'); await p.waitForSelector('dialog.bf3-dlg[open] label');
            const d = await p.evaluate(() => { const dl = document.querySelector('dialog.bf3-dlg[open]'), b = dl.getBoundingClientRect(), l = dl.querySelector('.bf3-form label'); return {gap: getComputedStyle(l).rowGap, left: b.left, right: b.right, sw: document.documentElement.scrollWidth}; });
            assert.strictEqual(d.gap, '4px'); assert.ok(d.left >= 0 && d.right <= 391 && d.sw <= 392, JSON.stringify(d));
            await closeDialogs();
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        /* ═════════ 3. Enquête et Éditeur de blocs ═════════ */
        await t('enquête : les 6 dans la bibliothèque (bonne rubrique) ; un bloc s’y ajoute ; Éditeur de blocs : ce sont des morceaux possibles', async () => {
            await closeDialogs();
            await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, ID.inv);
            await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000});
            if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); }
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-q]');
            const sec = await p.evaluate(ks => Object.fromEntries(ks.map(k => [k, document.querySelector(`dialog.enq-lib[open] [data-enq-lib-xkind="${k}"]`)?.closest('[data-enq-lib-sec]')?.dataset.enqLibSec || null])), NEW);
            assert.deepStrictEqual(sec, SECTION);
            await p.click('dialog.enq-lib [data-enq-lib-xkind="oldword"]');
            await until(async () => ((await api('enquetes_plus', {op: 'detail', id: ID.inv})).extras?.perso?.custom || []).some(c => c.kind === 'oldword'), 'ajouté dans l’enquête');
            const parts = await p.evaluate(() => window.LCNDA_EXT.blocsCommuns.PART_KINDS); for (const k of NEW) assert.ok(parts.includes(k), `morceau ${k}`);
        });
        await t('aucune erreur JavaScript ni dans la console, rien demandé à Internet, aucune fenêtre de confirmation', async () => { assert.deepStrictEqual(errs, []); assert.deepStrictEqual(consoleErrs, []); assert.deepStrictEqual(online, []); assert.strictEqual(confirms, 0); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
