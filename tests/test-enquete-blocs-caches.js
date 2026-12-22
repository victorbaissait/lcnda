#!/usr/bin/env node
/* 🙈 Enquête : les blocs que la personne n'a jamais ajoutés restent cachés (assets/js/heritage-enquete-perso.js, eff() / own() / LAYOUT_V).
 *  Le bug : un ancien réglage (order sans les blocs en plus arrivés après) les cachait sans les nommer ; le premier glisser-déposer réécrivait
 *  order avec toutes les clés de la page sans les mettre dans hidden → 🧬 ADN, 🏛 Où chercher, 🔎 Recherches toutes prêtes, 🗺 Carte… apparaissaient.
 *  1. Ancien réglage : rien des blocs en plus ; glisser-déposer, ↓, largeur : toujours rien ; le réglage est écrit en entier (v 2).
 *  2. Enquête déjà abîmée (une fournée entière montrée) : réparée toute seule ; à moitié abîmée : « 🙈 Masquer les blocs que je n'ai pas ajoutés » + ↶.
 *  3. « Cacher ce bloc » tient après rechargement : réglage de plus de 120 clés, clés fusionnées (dna, where, dates, compare), clé inconnue gardée.
 *  4. Un bloc ajouté par la personne (＋ Ajouter un bloc) reste : ni la réparation ni « Masquer… » ne le retirent.
 *  5. « ↺ Revenir à la disposition de départ » : blocs de l'app comme au départ, cadres à soi gardés ; ↶ Annuler. Jamais de confirm().
 *  6. Serveur : plus de 160 cadres → refusé (rien perdu en silence) ; fiche de plus de 300 blocs → refusée.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-enquete-blocs-caches.js   (EBC_OLD=1 : avec l'ancien fichier, doit échouer) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync, execSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0, passes = 0;
const t = async (name, fn) => { if (process.env.EBC_ONLY && !new RegExp(process.env.EBC_ONLY).test(name)) return; try { await fn(); passes++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// le réglage d'une page d'enquête faite le 2 décembre, avant les blocs en plus
const OLD_ORDER = ['persons', 'question', 'known', 'documents', 'conclusion', 'journal', 'negatives', 'pieces', 'progress'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ebc-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/topic_sheets.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 64 << 20}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; $pdo = db();
$per = function ($f, $l, $g) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $g]); return (int) $pdo->lastInsertId(); };
$ids = ['gaspard' => $per('Gaspard', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'louise' => $per('Louise', 'DURAND', 'female'), 'anne' => $per('Anne', 'VALOMBRE', 'female')];
$inv = function ($pid, $title) use ($pdo) { $pdo->prepare("INSERT INTO investigations(person_id,title,status,question) VALUES(?,?,'open','Qui sont ses parents ?')")->execute([$pid, $title]); return (int) $pdo->lastInsertId(); };
foreach (['old' => ['gaspard', 'Gaspard MAZAUD, ses parents'], 'broken' => ['marie', 'Marie LACOMBE, déjà abîmée'], 'half' => ['louise', 'Louise DURAND, à moitié abîmée'],
    'long' => ['anne', 'Anne VALOMBRE, longue page'], 'noorder' => ['gaspard', 'Gaspard MAZAUD, sans ordre'], 'reset' => ['marie', 'Marie LACOMBE, départ']] as $k => [$p, $t]) { $ids[$k] = $inv($ids[$p], $t); }
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/gaspard/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64');
    const store = (id, perso) => php(`enqp_perso_store($pdo, ${id}, json_decode(base64_decode('${b64(perso)}'), true)); echo 'ok';`);

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(url => !/^http:\/\/127\.0\.0\.1[:/]/.test(String(url)) && !/^(data|blob):/.test(String(url)), r => r.fulfill({status: 200, contentType: 'image/png', body: Buffer.alloc(0)}));
        if (process.env.EBC_OLD) { const old = execSync('git show HEAD:assets/js/heritage-enquete-perso.js', {cwd: root, maxBuffer: 64 << 20}); await ctx.route(/heritage-enquete-perso\.js/, r => r.fulfill({status: 200, contentType: 'application/javascript', body: old})); }
        const p = await ctx.newPage();
        let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
        p.on('pageerror', e => errs.push(e.message));
        try { await p.goto(base); } catch (_) { await p.goto(base); }
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.enqPerso && window.LCNDA_EXT?.enqBlocs2 && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso || {};
        const C = await p.evaluate(() => { const E = window.LCNDA_EXT; return {more: E.enqPerso.MORE.map(m => m[0]), x2: E.enqBlocs2.MORE.map(m => m[0]), plus: (E.enqBlocsPlus || []).flatMap(x => (x.MORE || []).map(m => m[0])), bkeys: E.enqPerso.BUILTIN.map(b => b[0])}; });
        const CORE = C.more.filter(k => !C.x2.includes(k) && k !== 'annonces' && !C.plus.includes(k)), OFF0 = ['progress', ...C.more];
        assert.ok(CORE.length === 20 && C.x2.length === 15, 'deux fournées : 20 + 15'); assert.strictEqual(C.more.filter(k => k === 'annonces').length, 1, '📣 « Mes annonces » : un bloc à part, après les deux fournées'); assert.strictEqual(C.more.length, 36 + C.plus.length);
        assert.ok(C.plus.includes('fiche_widgets'), '🧩 « Widgets » (heritage-fiche-widgets.js) : un bloc à part (ext.enqBlocsPlus), après les fournées'); assert.deepStrictEqual(C.more.slice(-C.plus.length), C.plus, 'à la fin, hors des fournées');
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(150));
        const openInv = async id => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id);
            await p.waitForFunction(i => window.LCNDA_APP.state.currentInvestigationId === i && document.querySelector('.investigation-detail [data-enq-grid] [data-enq-blk]'), id, {timeout: 30000}); await sleep(600); };
        const shown = () => p.evaluate(() => [...document.querySelectorAll('.investigation-detail [data-enq-grid] [data-enq-blk]')].filter(b => !b.hidden && !b.closest('[hidden]')).map(b => b.dataset.enqBlk));
        const shownMore = async () => (await shown()).filter(k => OFF0.includes(k));
        const organise = async () => { if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); } };
        const fire = async data => { await p.evaluate(d => { const g = document.querySelector('.investigation-detail [data-enq-grid]'); const b = document.createElement('button'); b.type = 'button'; b.hidden = true; Object.entries(d).forEach(([k, v]) => { b.dataset[k] = v; }); g.appendChild(b); b.click(); b.remove(); }, data); await sleep(900); };
        const drag = async (key, beforeKey) => { // ⠿ glisser « key » avant « beforeKey » (les vrais événements de la page)
            await p.evaluate(([k, bk]) => { const g = document.querySelector('.investigation-detail [data-enq-grid]'), b = g.querySelector(`[data-enq-blk="${k}"]`), o = g.querySelector(`[data-enq-blk="${bk}"]`);
                b.draggable = true; const dt = new DataTransfer(); b.dispatchEvent(new DragEvent('dragstart', {bubbles: true, dataTransfer: dt})); o.before(b); b.dispatchEvent(new DragEvent('dragend', {bubbles: true, dataTransfer: dt})); }, [key, beforeKey]);
            await sleep(1200); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(1100); };
        const menuItems = () => p.evaluate(() => [...document.querySelectorAll('.ui-menu [role="menuitem"], .ui-pop button')].map(b => b.textContent.trim()).filter(Boolean));
        const clickMenu = async re => { await p.evaluate(r => [...document.querySelectorAll('.ui-menu [role="menuitem"], .ui-pop button')].find(b => new RegExp(r).test(b.textContent))?.click(), re); await sleep(1100); };
        const libAdd = async k => { await fire({enqAdd: ''}); await p.waitForSelector(`dialog[open] [data-enq-lib-show="${k}"]`, {timeout: 10000}); await p.click(`dialog[open] [data-enq-lib-show="${k}"]`); await sleep(1100); };
        const until = async (fn, msg) => { for (let i = 0; i < 75; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        const reload = async id => { await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.enqPerso, null, {timeout: 30000}); await openInv(id); };

        /* ═════════ 1. un ancien réglage ═════════ */
        store(ID.old, {layout: {order: OLD_ORDER, hidden: ['progress'], widths: {}, folded: []}});
        await t('ancien réglage (2 décembre) : aucun bloc en plus montré (ni 🧬 ADN, ni 🏛 Où chercher, ni 🔎, ni 🗺)', async () => {
            await openInv(ID.old);
            assert.deepStrictEqual(await shownMore(), []);
            for (const k of ['question', 'journal', 'pieces']) assert.ok((await shown()).includes(k), k + ' reste montré');
        });
        await t('ancien réglage : ⠿ glisser-déposer, ↓ et largeur → les blocs en plus restent cachés, après rechargement aussi ; réglage écrit en entier', async () => {
            await organise();
            await drag('journal', 'question');
            assert.deepStrictEqual(await shownMore(), [], 'après le glisser-déposer');
            const L = (await perso(ID.old)).layout;
            for (const k of OFF0) assert.ok(L.hidden.includes(k), `${k} écrit dans hidden`);
            assert.ok(L.order.indexOf('journal') < L.order.indexOf('question'), 'le déplacement est gardé');
            assert.strictEqual(L.v, 2);
            await fire({enqBdown: 'question'}); await fire({enqBw: 'question:6'});
            await reload(ID.old);
            assert.deepStrictEqual(await shownMore(), [], 'après rechargement');
            assert.strictEqual((await perso(ID.old)).layout.widths.question, '6');
        });
        await t('ancien réglage : ＋ Ajouter un bloc (🔎 via la bibliothèque) fonctionne et tient ; « Cacher ce bloc » tient après rechargement', async () => {
            await organise();
            await libAdd('searches');
            assert.ok((await shown()).includes('searches'), '🔎 ajouté');
            await until(async () => (await perso(ID.old)).layout?.added?.includes('searches'), 'ajout enregistré');
            await reload(ID.old);
            assert.deepStrictEqual(await shownMore(), ['searches'], 'seul le bloc ajouté');
            assert.deepStrictEqual((await perso(ID.old)).layout.added, ['searches']);
            await organise(); await fire({enqBhide: 'searches'});
            await reload(ID.old);
            assert.deepStrictEqual(await shownMore(), [], 'caché après rechargement');
        });

        /* ═════════ 2. déjà abîmées ═════════ */
        // ce que l'ancien glisser-déposer a écrit : toutes les clés dans order, hidden d'avant ; plus un bloc vraiment ajouté (📌 Post-it, dans order avant)
        store(ID.broken, {layout: {order: C.bkeys.filter(k => k !== 'annonces' && !C.plus.includes(k)), hidden: ['progress'], widths: {}, folded: []}}); // (📣 « Mes annonces » et les blocs de ext.enqBlocsPlus, 🧩 « Widgets »… sont venus après : l'ancien glisser-déposer ne les connaissait pas)
        await t('enquête déjà abîmée (les 35 blocs en plus montrés d’un coup) : réparée toute seule, et ça tient après un enregistrement', async () => {
            await openInv(ID.broken);
            assert.deepStrictEqual(await shownMore(), []);
            await organise(); await drag('journal', 'question'); await reload(ID.broken);
            assert.deepStrictEqual(await shownMore(), []);
            const L = (await perso(ID.broken)).layout; assert.strictEqual(L.v, 2); for (const k of C.more) assert.ok(L.hidden.includes(k), k);
        });
        const halfHidden = ['progress', 'dna', 'where', 'kin'];
        store(ID.half, {layout: {order: C.bkeys, hidden: halfHidden, widths: {}, folded: []}});
        await t('à moitié abîmée (la personne en a caché quelques-uns) : pas devinée ; « 🙈 Masquer les blocs que je n’ai pas ajoutés » dans ⋯ du bloc et ⋯ d’Organiser ; ↶ Annuler', async () => {
            await openInv(ID.half);
            const before = await shownMore();
            assert.strictEqual(before.length, C.more.length - 3, 'rien deviné : ' + before.length);
            await organise();
            await p.click('[data-enq-bmenu="searches"]'); await sleep(300);
            assert.ok((await menuItems()).some(x => /Masquer les blocs que je n’ai pas ajoutés/.test(x)), 'dans le ⋯ du bloc : ' + (await menuItems()).join(' | '));
            await p.keyboard.press('Escape'); await sleep(200);
            await p.click('[data-enq-orgmore]'); await sleep(300);
            const items = await menuItems();
            assert.ok(items.some(x => /Masquer les blocs que je n’ai pas ajoutés/.test(x)) && items.some(x => /Revenir à la disposition de départ/.test(x)), items.join(' | '));
            await clickMenu('Masquer les blocs que je n’ai pas ajoutés');
            assert.deepStrictEqual(await shownMore(), []);
            await toastUndo('masqué');
            assert.strictEqual((await shownMore()).length, before.length, '↶ remet comme avant');
            await fire({enqHideunadded: ''});
            await reload(ID.half);
            assert.deepStrictEqual(await shownMore(), [], 'après rechargement');
        });

        /* ═════════ 3. longue page, clés fusionnées ou inconnues ═════════ */
        const cust = Array.from({length: 130}, (_, i) => ({id: 'c_t' + i, kind: 'text', title: 'Note ' + i, icon: '', text: 'Registre ' + i}));
        store(ID.long, {custom: cust, layout: {order: [...C.bkeys, ...cust.map(c => c.id), 'zz_futur'], hidden: ['progress', ...C.more, 'zz_futur', 'c_t5'], widths: {}, folded: [], v: 2}});
        await t('page de plus de 120 clés (130 cadres) avec clés fusionnées (dna, where, dates, compare) et une clé inconnue : « Cacher ce bloc » tient', async () => {
            await openInv(ID.long);
            assert.deepStrictEqual(await shownMore(), []);
            assert.ok(!(await shown()).includes('c_t5') && (await shown()).includes('c_t129'));
            await organise(); await fire({enqBhide: 'c_t120'}); await libAdd('homonyms'); await fire({enqBhide: 'question'});
            await reload(ID.long);
            const s = await shown();
            assert.ok(!s.includes('c_t120') && !s.includes('question') && s.includes('homonyms') && s.includes('c_t119'), s.join(' '));
            const P = await perso(ID.long);
            assert.strictEqual(P.custom.length, 130, 'aucun cadre perdu');
            assert.ok(P.layout.order.length > 160, 'ordre entier : ' + P.layout.order.length);
            assert.ok(P.layout.hidden.includes('zz_futur') && P.layout.order.includes('zz_futur'), 'la clé inconnue est gardée');
            for (const k of ['where', 'dates', 'compare']) assert.ok(P.layout.hidden.includes(k), k);
            await fire({enqBhide: 'homonyms'}); await reload(ID.long);
            assert.ok(!(await shown()).includes('homonyms'), 'caché de nouveau');
        });
        store(ID.noorder, {layout: {hidden: ['progress']}});
        await t('réglage avec hidden mais sans order : les blocs en plus restent cachés ; order sans hidden aussi', async () => {
            await openInv(ID.noorder);
            assert.deepStrictEqual(await shownMore(), []);
            store(ID.noorder, {layout: {order: OLD_ORDER}}); await openInv(ID.old); await openInv(ID.noorder);
            assert.deepStrictEqual(await shownMore(), []);
        });

        /* ═════════ 4. disposition de départ ═════════ */
        store(ID.reset, {custom: [{id: 'c_mine', kind: 'text', title: 'Mes notes VALOMBRE', icon: '', text: 'x'}], groups: [{id: 'g_s1', title: 'Archives'}],
            layout: {order: ['c_mine', 'journal', 'g_s1', ...C.bkeys], hidden: ['question', 'progress', ...C.more.filter(k => k !== 'map')], widths: {journal: '6'}, folded: ['pieces'], parent: {map: 'g_s1'}, v: 2}});
        await t('« ↺ Revenir à la disposition de départ » : blocs de l’app comme au départ, mes cadres et sections gardés ; ↶ Annuler ; jamais de confirm()', async () => {
            await openInv(ID.reset);
            assert.ok((await shown()).includes('map') && !(await shown()).includes('question'));
            await organise(); await p.click('[data-enq-orgmore]'); await sleep(300); await clickMenu('Revenir à la disposition de départ');
            let s = await shown();
            assert.ok(s.includes('question') && !s.includes('map') && s.includes('c_mine') && s.includes('g_s1'), s.join(' '));
            const P = await perso(ID.reset);
            assert.deepStrictEqual(P.layout.order.slice(0, C.bkeys.length), C.bkeys); assert.ok(!P.layout.widths.journal && !P.layout.folded.includes('pieces'));
            assert.strictEqual(P.custom.length, 1); assert.strictEqual(P.groups.length, 1);
            await toastUndo('Disposition de départ');
            s = await shown(); assert.ok(s.includes('map') && !s.includes('question'), '↶ : ' + s.join(' '));
            assert.strictEqual(confirms, 0, 'pas de confirm()');
        });

        /* ═════════ 5. serveur : jamais de bloc perdu en silence ═════════ */
        await t('serveur : plus de 160 cadres → refusé, rien d’écrit ; fiche de plus de 300 blocs → refusée', async () => {
            const many = Array.from({length: 161}, (_, i) => ({id: 'c_m' + i, kind: 'text', title: 'N' + i, icon: '', text: ''}));
            const r = await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.long, perso: {custom: many}});
            assert.match(String(r.error || ''), /160 au plus/);
            assert.strictEqual((await perso(ID.long)).custom.length, 130, 'rien écrit');
            const ok = await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.long, perso: {...(await perso(ID.long)), custom: many.slice(0, 160)}});
            assert.ok(!ok.error, ok.error); assert.strictEqual((await perso(ID.long)).custom.length, 160);
            const blocks = Array.from({length: 301}, (_, i) => ({id: 'b_x' + String(i).padStart(4, '0'), type: 'text', title: '', text: 'DURAND'}));
            const f = await post('save_topic_sheet', {title: 'Fiche MAZAUD', blocks});
            assert.match(String(f.error || ''), /300 au plus/);
            const g = await post('save_topic_sheet', {title: 'Fiche MAZAUD', blocks: blocks.slice(0, 300)});
            assert.ok(!g.error && Number(g.id) > 0, JSON.stringify(g).slice(0, 200));
        });
        await t('bloc composé : la 13e partie est refusée tout de suite (le serveur n’en garde que 12), rien perdu en silence', async () => {
            const parts = Array.from({length: 12}, (_, i) => ({id: 'p' + i, kind: 'text', title: 'Partie ' + i, icon: '', text: 'LACOMBE'}));
            store(ID.reset, {custom: [{id: 'c_cmp', kind: 'compose', title: 'Suivi DURAND', icon: '', parts}], layout: {order: ['c_cmp', ...C.bkeys], hidden: OFF0, widths: {}, folded: [], parent: {}, v: 2}});
            await openInv(ID.reset);
            await p.click('[data-enq-blk="c_cmp"] [data-enq-k-part-add]'); await sleep(500);
            const card = await p.$('dialog[open] [data-blk-lib-card]');
            if (card) { await card.click(); await sleep(900); } else { await clickMenu('Texte'); }
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /12 parties au plus/.test(x.textContent)), null, {timeout: 5000});
            assert.strictEqual((await perso(ID.reset)).custom[0].parts.length, 12);
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close().catch(() => {});
        proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(`\n${passes} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
