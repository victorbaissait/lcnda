#!/usr/bin/env node
/* 🧩 Les fenêtres « ajouter / créer un bloc » : une seule mise en page (assets/css/blocs-fenetres.css).
 *  Le modèle : Réglages → Éditeur de blocs → « ＋ Nouveau bloc » → « Par quoi commencer ? » (assets/js/heritage-more.js) ; aussi
 *  Fiche → « ＋ Ajouter un bloc » (heritage-fiches.js, des cartes à cliquer, plus de bouton radio), Enquête → « Bibliothèque des blocs »
 *  (heritage-enquete-perso.js), « ＋ Une partie… » d'un bloc composé (heritage-blocs-communs.js), « 📋 À partir d'un bloc existant ».
 *  Pour chacune : large (1700 px au plus), 5 colonnes sur un grand écran, une seule 🔍, la recherche opaque collée en haut (les cartes ne
 *  passent ni dessus ni à travers), une carte = icône, titre en gras, une phrase ; un clic (ou Entrée) ajoute.
 *  « 📋 À partir d'un bloc existant » : tous les blocs (Personnes, Enquêtes, Fiches, ⭐ Mes blocs) ; la copie part dans l'éditeur, l'original
 *  ne change pas ; ↶ Annuler. Les 20 modèles de plus (heritage-modeles-blocs.js). 390 px, thème sombre, aucune erreur.
 *  🔒 Fiche → bloc « Personnes » en consultation (kiosque, ou appareil invité du réseau local), page chargée déjà en consultation :
 *  ni personne vivante ni fiche confidentielle (lib/topic_sheets.php, topic_people_kiosk).
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-blocs-fenetres.js */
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
let fails = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const NEW_MODELS = {
    person: ['commerce', 'administration', 'associations', 'signalement', 'affaires_justice', 'biens_ventes', 'prisonnier', 'papiers_detail'],
    enquete: ['divorce', 'changement_nom', 'disparu', 'filiation', 'nationalite', 'photo_identifier'],
    fiche: ['ecole', 'entreprise', 'navire', 'cimetiere', 'rue', 'association'],
};

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bfen-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; require_once 'lib/topic_sheets.php'; $pdo = db();
$per = function ($f, $l, $g, $st = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'jean' => $per('Jean', 'DURAND', 'male', 'living'), 'anne' => $per('Anne', 'VALOMBRE', 'female', 'deceased', 1), 'marie' => $per('Marie', 'LACOMBE', 'female')];
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['pierre'], 'Le moulin des MAZAUD']); $ids['inv'] = (int) $pdo->lastInsertId();
$s = save_topic_sheet($pdo, ['title' => 'Les LACOMBE de Tulle', 'blocks' => [['id' => 'b_t', 'type' => 'text', 'title' => 'En bref', 'width' => '12', 'text' => 'Un moulin en Corrèze.'], ['id' => 'b_p', 'type' => 'people', 'title' => 'La famille', 'width' => '12', 'ids' => [$ids['pierre'], $ids['jean'], $ids['anne'], $ids['marie']]]]]);
$ids['sheet'] = (int) $s['id'];
$ids['kiosk'] = kiosk_path();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"sheet"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskOn = on => { if (on) fs.writeFileSync(ID.kiosk, JSON.stringify({hash: 'essai', since: '2026-12-09'})); else fs.rmSync(ID.kiosk, {force: true}); };
    kioskOn(false);

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = q => {
        q.on('pageerror', e => errs.push(e.message));
        q.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        q.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile\.openstreetmap/.test(m.text())) errs.push('[console] ' + m.text().slice(0, 300)); });
    };
    try {
        const ctx = await browser.newContext({viewport: {width: 1920, height: 1080}});
        const p = await ctx.newPage(); watch(p);
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocModels && window.LCNDA_EXT?.bpp && window.LCNDA_EXT?.blocsCommuns?.KINDS && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.enqPerso?.BUILTIN && window.LCNDA_EXT?.fiches?.KINDS, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const defs = async () => (await api('custom_blocks_defs')).blocks;
        const sheet = async () => api('topic_sheet', {id: ID.sheet});
        const perso = async () => (await api('enquetes_plus', {op: 'detail', id: ID.inv})).extras.perso || {};
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const until = async (fn, msg) => { for (let i = 0; i < 75; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const editorList = async () => { await closeDialogs(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000}); await sleep(300); };
        const openNew = async () => { await editorList(); await p.click('#workspace [data-h-be-new]'); await p.waitForSelector('dialog[open] [data-be-starts]'); await sleep(250); };
        const setTargets = async list => { for (const k of ['person', 'enquete', 'fiche']) { const el = await p.$(`dialog[open] [name="be-target"][value="${k}"]`); if (list.includes(k) !== await el.isChecked()) { await el.click(); await sleep(200); } } };
        const openSheet = async (editing = true) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, ID.sheet); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000});
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('#workspace [data-fi-mode]'); await p.waitForSelector(editing ? '#workspace .h-fi.is-editing' : '#workspace .h-fi:not(.is-editing)'); } await sleep(300); };
        const openAddFiche = async () => { await openSheet(); await p.click('#workspace [data-fi-add]'); await p.waitForSelector('dialog.blk-pick[open] [data-fi-kind]'); await sleep(250); };
        const openInv = async () => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, ID.inv); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(400); };
        const openLib = async () => { await openInv(); if (!await p.$('.investigation-detail.enq-editing')) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); } await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib.blk-pick[open]'); await sleep(250); };
        const openParts = async () => {
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {custom: [{id: 'c_comp', kind: 'compose', title: 'Le dossier MAZAUD', icon: '🧱', parts: []}]}});
            await openInv(); await p.waitForSelector('#workspace [data-enq-cbody="c_comp"] [data-enq-k-part-add]', {timeout: 15000});
            await p.click('#workspace [data-enq-cbody="c_comp"] [data-enq-k-part-add]'); await p.waitForSelector('dialog.enq-k-part-dlg.blk-pick[open]'); await sleep(250);
        };
        const openCopy = async () => { await openNew(); await p.click('dialog[open] [data-be-copy]'); await p.waitForSelector('dialog[data-be-copy-dlg][open] [data-be-copy-src]'); await sleep(250); };

        /** la forme commune d'une fenêtre : largeur, colonnes, cartes, une loupe, la recherche opaque au-dessus des cartes quand on fait défiler */
        const look = sel => p.evaluate(s => {
            const d = document.querySelector(s), body = d.querySelector('.h-dialog-body, .enq-dlg-body'), bar = d.querySelector('.blk-lib-search'), grid = d.querySelector('.blk-pick-grid');
            const card = grid.querySelector('.blk-pick-card:not([hidden])'), kids = [...card.children];
            const mags = ((bar.textContent || '') + (bar.querySelector('input')?.placeholder || '')).split('🔍').length - 1;
            const before = body.getBoundingClientRect(); body.scrollTop = 0; const gapTop = bar.getBoundingClientRect().top;
            const prev = bar.previousElementSibling?.matches('fieldset') ? bar.previousElementSibling.getBoundingClientRect().bottom : null;
            body.scrollTop = Math.min(700, body.scrollHeight);
            const cs = getComputedStyle(bar), rb = body.getBoundingClientRect(), rs = bar.getBoundingClientRect();
            const alpha = (/rgba?\(([^)]+)\)/.exec(cs.backgroundColor) || [0, '0,0,0,0'])[1].split(',').map(Number)[3];
            const pts = [[rs.left + 4, rs.top + 2], [rs.left + rs.width / 2, rs.top + rs.height / 2], [rs.right - 8, rs.bottom - 2], [rs.left + 4, rs.bottom - 2]];
            const hits = pts.map(([x, y]) => bar.contains(document.elementFromPoint(x, y)));
            const out = {cls: d.className, width: Math.round(d.getBoundingClientRect().width), cols: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
                card: {tag: card.tagName, ico: kids[0]?.classList.contains('blk-pick-ico'), title: /^(STRONG|B)$/.test(kids[1]?.tagName || ''), bold: Number(getComputedStyle(kids[1]).fontWeight) >= 700, desc: kids.some(k => k.tagName === 'SMALL'), dir: getComputedStyle(card).flexDirection, radius: getComputedStyle(card).borderTopLeftRadius, border: getComputedStyle(card).borderTopStyle},
                radios: d.querySelectorAll('input[type=radio]').length, mags, bg: cs.backgroundColor, opaque: alpha === undefined || alpha === 1, sticky: cs.position, z: Number(cs.zIndex) || 0,
                scrolled: body.scrollTop, stuck: Math.abs(rs.top - rb.top - body.clientTop) <= 2, full: rs.left <= rb.left + body.clientLeft + 1 && rs.right >= rb.left + body.clientLeft + body.clientWidth - 1,
                padT: parseFloat(cs.paddingTop), padB: parseFloat(cs.paddingBottom), hits, gap: prev === null ? null : gapTop - prev, folds: d.querySelectorAll('details.blk-lib-grp > summary').length,
                over: body.scrollWidth - body.clientWidth, page: document.documentElement.scrollWidth - window.innerWidth, right: d.getBoundingClientRect().right, vw: window.innerWidth, bodyTop: before.top};
            body.scrollTop = 0;
            return out;
        }, sel);
        const checkLook = (r, name, {cols = 5, wide = true} = {}) => {
            assert.match(r.cls, /\bblk-pick\b/, `${name} : la classe commune`);
            if (wide) assert.ok(r.width >= 1490 && r.width <= 1500, `${name} : large, la largeur commune des grandes fenêtres (--modal-win-w, 1500 px depuis 627d58c) (${r.width} px)`);
            assert.strictEqual(r.cols, cols, `${name} : ${cols} colonnes (${r.cols})`);
            assert.deepStrictEqual(r.card, {tag: 'BUTTON', ico: true, title: true, bold: true, desc: true, dir: 'column', radius: '0px', border: 'solid'}, `${name} : icône en haut, titre en gras, une phrase`);
            assert.strictEqual(r.radios, 0, `${name} : pas de bouton radio`);
            assert.strictEqual(r.mags, 1, `${name} : une seule loupe`);
            assert.strictEqual(r.sticky, 'sticky'); assert.ok(r.opaque, `${name} : la recherche est opaque (${r.bg})`); assert.ok(r.z >= 10, `${name} : au-dessus des cartes`);
            assert.ok(r.scrolled > 0, `${name} : on a fait défiler`); assert.ok(r.stuck, `${name} : collée en haut`); assert.ok(r.full, `${name} : sur toute la largeur`);
            assert.ok(r.padT >= 8 && r.padB >= 8, `${name} : de l’air au-dessus et au-dessous (${r.padT} / ${r.padB})`);
            assert.deepStrictEqual(r.hits, [true, true, true, true], `${name} : aucune carte ne passe par-dessus la recherche`);
            assert.ok(r.folds >= 1, `${name} : des rubriques repliables`);
        };

        /* ═════════ « Nouveau bloc » (le modèle) ═════════ */
        await t('« Nouveau bloc » : large, 5 colonnes, une loupe, la recherche opaque, de l’air sous « Pour quoi fabriques-tu ce bloc ? »', async () => {
            await openNew();
            const r = await look('dialog[open]'); checkLook(r, 'Nouveau bloc');
            assert.ok(r.gap >= 10, 'de l’air entre le cadre et la recherche : ' + r.gap);
            const first = await p.$$eval('dialog[open] [data-be-first] [data-blk-lib-card]', x => x.map(e => e.dataset.modelId || (e.dataset.beCopy !== undefined ? 'copy' : '')));
            assert.deepStrictEqual(first, ['vide', 'copy'], '« Bloc vide » puis « 📋 À partir d’un bloc existant »');
            assert.match(await p.textContent('dialog[open] [data-be-copy]'), /📋\s*À partir d’un bloc existant/);
            // ▾ une rubrique se plie et se déplie
            const g = 'dialog[open] [data-blk-lib-grp="m_p_vie"]';
            await p.click(`${g} > summary`); assert.strictEqual(await p.$eval(g, e => e.open), false); await p.click(`${g} > summary`); assert.strictEqual(await p.$eval(g, e => e.open), true);
            // un clic sur une carte : l'éditeur
            await p.click('dialog[open] [data-model-id="mariage"]'); await p.waitForSelector('#workspace [data-be-save]', {timeout: 15000});
            assert.strictEqual(await p.inputValue('#workspace [data-bd=name]'), 'Mariage en détail');
            await p.click('#workspace [data-be-cancel]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000});
        });

        /* ═════════ 📋 À partir d'un bloc existant ═════════ */
        await t('📋 « À partir d’un bloc existant » : tous les blocs (Personnes, Enquêtes, Fiches, ⭐ Mes blocs), la même fenêtre, la 🔍 filtre', async () => {
            const r0 = await post('save_custom_block_def', {name: 'Carnet des VALOMBRE', icon: '📓', targets: ['person'], fields: [{type: 'text', label: 'Note'}, {type: 'date', label: 'Le'}]});
            assert.ok(!r0.error, r0.error);
            await openCopy();
            const r = await look('dialog[data-be-copy-dlg][open]'); checkLook(r, 'À partir d’un bloc existant');
            const want = await p.evaluate(() => ({app: window.LCNDA_EXT.bpp.CATALOGUE.length + window.LCNDA_EXT.bpp.MERGED.length, enq: window.LCNDA_EXT.enqPerso.BUILTIN.length, fiche: window.LCNDA_EXT.fiches.KINDS.length}));
            const got = await p.evaluate(() => Object.fromEntries(['cp_person', 'cp_enquete', 'cp_fiche', 'cp_mine'].map(g => [g, document.querySelectorAll(`dialog[data-be-copy-dlg][open] [data-blk-lib-grp="${g}"] [data-be-copy-src]`).length])));
            assert.ok(got.cp_person >= 30 + want.app, 'Personnes : les blocs de l’app et les 20 de la fiche en plus ' + JSON.stringify(got));
            assert.strictEqual(got.cp_enquete, want.enq, 'Enquêtes : tous les blocs'); assert.strictEqual(got.cp_fiche, want.fiche, 'Fiches : les blocs habituels'); assert.strictEqual(got.cp_mine, 1, '⭐ Mes blocs');
            await p.fill('dialog[data-be-copy-dlg][open] [data-blk-lib-q]', 'documents disponibles'); await sleep(250);
            const vis = await p.$$eval('dialog[data-be-copy-dlg][open] [data-be-copy-src]', x => x.filter(e => !e.hidden).map(e => e.dataset.beCopySrc));
            assert.deepStrictEqual(vis, ['enq:documents']);
            await closeDialogs();
        });

        await t('📋 chaque bloc existant donne une copie : ses champs (Personnes) ou ses morceaux (Enquêtes, Fiches), aucun morceau qui ne va pas', async () => {
            await openCopy();
            const srcs = await p.$$eval('dialog[data-be-copy-dlg][open] [data-be-copy-src]', x => x.map(e => e.dataset.beCopySrc));
            const problems = [];
            for (const src of srcs) {
                if (!await p.$('dialog[data-be-copy-dlg][open]')) await openCopy();
                await p.$eval(`dialog[data-be-copy-dlg][open] [data-be-copy-src="${src}"]`, b => { b.closest('details').open = true; b.click(); });
                await p.waitForSelector('#workspace [data-be-save]', {timeout: 15000}); await sleep(150);
                const st = await p.evaluate(() => ({name: document.querySelector('#workspace [data-bd=name]')?.value || '', tg: [...document.querySelectorAll('#workspace [name="be-tg"]:checked')].map(e => e.value),
                    fields: document.querySelectorAll('#workspace [data-be-i]').length, parts: document.querySelectorAll('#workspace [data-bp-i]').length, bad: document.querySelectorAll('#workspace .h-be-part.is-bad').length}));
                const host = src.split(':')[0];
                if (!/^Copie de « .+ »$/.test(st.name)) problems.push(`${src} : nom ${st.name}`);
                if (['app', 'bpp'].includes(host) && (st.tg.join() !== 'person' || st.fields < 1)) problems.push(`${src} : ${st.tg} ${st.fields} champ(s)`);
                if (host === 'enq' && (st.tg.join() !== 'enquete' || st.parts < 1)) problems.push(`${src} : ${st.tg} ${st.parts} morceau(x)`);
                if (host === 'fiche' && (st.tg.join() !== 'fiche' || st.parts < 1)) problems.push(`${src} : ${st.tg} ${st.parts} morceau(x)`);
                if (host === 'mine' && st.fields !== 2) problems.push(`${src} : ${st.fields} champ(s)`);
                if (st.bad) problems.push(`${src} : ${st.bad} morceau(x) qui ne vont pas`);
                await p.click('#workspace [data-be-cancel]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000});
            }
            assert.ok(srcs.length >= 100, srcs.length + ' blocs');
            assert.deepStrictEqual(problems, []);
        });

        await t('📋 la copie s’enregistre comme un bloc à soi ; l’original ne change pas ; « ↶ Annuler » revient à « Par quoi commencer ? »', async () => {
            const before = await defs(), orig = before.find(d => d.name === 'Carnet des VALOMBRE');
            // ↶ Annuler : rien n'est gardé, on revient au choix
            await openCopy(); await p.click('dialog[data-be-copy-dlg][open] [data-be-copy-src="bpp:papiers"]'); await p.waitForSelector('#workspace [data-be-save]');
            assert.strictEqual(await p.inputValue('#workspace [data-bd=name]'), 'Copie de « Papiers d’identité »');
            assert.strictEqual(await p.$eval('#workspace [data-be-privacy]', e => e.value), 'living', 'la confidentialité du bloc de l’app est gardée');
            await toastUndo('prête');
            await p.waitForSelector('dialog[open] [data-be-starts]', {timeout: 10000}); assert.ok(await p.$('#workspace [data-h-be-new]'), 'la liste des blocs, et « Par quoi commencer ? »');
            assert.strictEqual((await defs()).length, before.length, 'rien d’enregistré');
            // une enquête : « Documents disponibles » → un tableau avec ses colonnes
            await closeDialogs(); await openCopy(); await p.click('dialog[data-be-copy-dlg][open] [data-be-copy-src="enq:documents"]'); await p.waitForSelector('#workspace [data-be-save]');
            await p.fill('#workspace [data-bd=name]', 'Documents des DURAND'); await p.dispatchEvent('#workspace [data-bd=name]', 'input');
            await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000}); await sleep(300);
            const dd = (await defs()).find(d => d.name === 'Documents des DURAND'); assert.ok(dd, 'enregistré');
            assert.deepStrictEqual(dd.targets, ['enquete']); assert.strictEqual(dd.parts[0].kind, 'table'); assert.deepStrictEqual(dd.parts[0].cols.map(c => c.n), ['Document', 'État', 'Cote', 'Lien']);
            // ⭐ un de mes blocs : la copie change, l'original non
            await openCopy(); await p.click(`dialog[data-be-copy-dlg][open] [data-be-copy-src="mine:${orig.id}"]`); await p.waitForSelector('#workspace [data-be-save]');
            await p.fill('#workspace [data-bd=name]', 'Carnet des LACOMBE'); await p.dispatchEvent('#workspace [data-bd=name]', 'input');
            await p.$eval('#workspace [data-be-i="0"] [data-be-del]', b => b.click()); await sleep(250);
            await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000}); await sleep(300);
            const after = await defs(), copy = after.find(d => d.name === 'Carnet des LACOMBE'), again = after.find(d => Number(d.id) === Number(orig.id));
            assert.ok(copy && Number(copy.id) !== Number(orig.id), 'un nouveau bloc'); assert.strictEqual(copy.fields.length, 1);
            assert.strictEqual(again.name, 'Carnet des VALOMBRE'); assert.deepStrictEqual(again.fields.map(f => f.label), orig.fields.map(f => f.label), 'l’original ne change pas');
            // une fiche : « Personnes » → un tableau avec une colonne personne
            await openCopy(); await p.click('dialog[data-be-copy-dlg][open] [data-be-copy-src="fiche:people"]'); await p.waitForSelector('#workspace [data-be-save]');
            assert.deepStrictEqual(await p.$$eval('#workspace [name="be-tg"]:checked', x => x.map(e => e.value)), ['fiche']);
            await p.click('#workspace [data-be-cancel]'); await p.waitForSelector('#workspace [data-h-be-new]');
        });

        /* ═════════ les 20 modèles de plus ═════════ */
        await t('les 20 modèles de plus : cibles, icône, famille, champs ou morceaux ; noms uniques', async () => {
            const M = await p.evaluate(() => { const B = window.LCNDA_EXT.blocModels; return {models: B.MODELS.map(m => ({id: m.id, name: m.name, icon: m.icon, targets: m.targets, family: m.family, nf: (m.fields || []).length, np: (m.parts || []).length, privacy: m.privacy || '', photo: !!m.photo})), fams: B.FAMILIES.map(f => f[0]),
                others: [...window.LCNDA_EXT.bpp.CATALOGUE, ...window.LCNDA_EXT.bpp.MERGED].map(c => c.name)}; });
            const all = Object.values(NEW_MODELS).flat(); assert.strictEqual(all.length, 20);
            for (const [tg, ids] of Object.entries(NEW_MODELS)) for (const id of ids) {
                const m = M.models.find(x => x.id === id); assert.ok(m, id);
                assert.deepStrictEqual(m.targets, [tg], `${id} : pour ${tg}`); assert.ok(m.icon && M.fams.includes(m.family), `${id} : icône et famille`);
                if (tg === 'person') assert.ok(m.nf >= 8, `${id} : ${m.nf} champs`); else assert.ok(m.np >= 4, `${id} : ${m.np} morceaux`);
            }
            const names = M.models.map(m => m.name); assert.strictEqual(new Set(names).size, names.length);
            for (const n of names) assert.ok(!M.others.includes(n), `« ${n} » n’est pas un bloc de la fiche en plus`);
            assert.strictEqual(M.models.find(m => m.id === 'papiers_detail').privacy, 'living', 'papiers : jamais pour un vivant');
            assert.strictEqual(M.models.find(m => m.id === 'affaires_justice').privacy, 'deceased', 'justice : seulement un décédé');
            assert.ok(M.models.find(m => m.id === 'photo_identifier').photo, '📷 le lien vers Enquête photo');
        });
        await t('les 20 modèles de plus : chacun ouvre l’éditeur pour ses cibles (et 📷 « Identifier une photo » : 🔎 Ouvrir l’Enquête photo)', async () => {
            const problems = [];
            for (const [tg, ids] of Object.entries(NEW_MODELS)) {
                await openNew(); await setTargets([tg]);
                for (const id of ids) {
                    if (!await p.$('dialog[open] [data-be-starts]')) { await openNew(); await setTargets([tg]); }
                    const sel = `dialog[open] [data-model-id="${id}"]`;
                    if (!await p.$(sel)) { problems.push(`${id} : absent pour ${tg}`); continue; }
                    await p.$eval(sel, b => { b.closest('details')?.setAttribute('open', ''); b.click(); });
                    await p.waitForSelector('#workspace [data-be-save]', {timeout: 15000}); await sleep(150);
                    const st = await p.evaluate(() => ({name: document.querySelector('#workspace [data-bd=name]')?.value || '', tg: [...document.querySelectorAll('#workspace [name="be-tg"]:checked')].map(e => e.value),
                        fields: document.querySelectorAll('#workspace [data-be-i]').length, parts: document.querySelectorAll('#workspace [data-bp-i]').length, bad: document.querySelectorAll('#workspace .h-be-part.is-bad').length, photo: !!document.querySelector('#workspace [data-be-photo]')}));
                    if (!st.name) problems.push(`${id} : pas de nom`);
                    if (st.tg.join() !== tg) problems.push(`${id} : cibles ${st.tg}`);
                    if (tg === 'person' ? st.fields < 8 : st.parts < 4) problems.push(`${id} : ${st.fields} champs, ${st.parts} morceaux`);
                    if (st.bad) problems.push(`${id} : ${st.bad} morceau(x) qui ne vont pas`);
                    if (st.photo !== (id === 'photo_identifier')) problems.push(`${id} : lien Enquête photo ${st.photo}`);
                    if (id === 'photo_identifier') {
                        await p.click('#workspace [data-be-photo]'); await p.waitForSelector('dialog.mpk-dialog[open]', {timeout: 10000}); await sleep(300);
                        if (!/Quelle photo identifier/.test(await p.textContent('dialog.mpk-dialog[open] .mpk-head'))) problems.push('photo : la fenêtre de choix de la photo');
                        await closeDialogs();
                    }
                    await p.click('#workspace [data-be-cancel]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000});
                }
            }
            assert.deepStrictEqual(problems, []);
        });
        await t('un bloc enregistré depuis « Une école » (Fiches) et depuis « Commerçant ou artisan » (Personnes)', async () => {
            for (const [id, tg, name] of [['ecole', 'fiche', 'L’école de VALOMBRE'], ['commerce', 'person', 'La boutique MAZAUD']]) {
                await openNew(); await setTargets([tg]);
                await p.$eval(`dialog[open] [data-model-id="${id}"]`, b => { b.closest('details')?.setAttribute('open', ''); b.click(); });
                await p.waitForSelector('#workspace [data-be-save]'); await p.fill('#workspace [data-bd=name]', name); await p.dispatchEvent('#workspace [data-bd=name]', 'input');
                await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000}); await sleep(300);
                const d = (await defs()).find(x => x.name === name); assert.ok(d, name); assert.deepStrictEqual(d.targets, [tg]);
                if (tg === 'fiche') assert.ok(d.parts.some(x => x.kind === 'table' && x.cols.some(c => c.t === 'person')), 'les élèves de la famille'); else assert.ok(d.fields.length >= 10);
            }
        });

        /* ═════════ Fiche › « ＋ Ajouter un bloc » ═════════ */
        await t('Fiche › « ＋ Ajouter un bloc » : la même fenêtre (large, 5 colonnes, une loupe, recherche opaque), des cartes à cliquer', async () => {
            await openAddFiche();
            const r = await look('dialog.blk-pick[open]'); checkLook(r, 'Fiche');
            assert.deepStrictEqual(await p.$$eval('dialog.blk-pick[open] [data-blk-lib-grp]', x => x.slice(0, 2).map(e => e.dataset.blkLibGrp)), ['habituels', 'mesblocs'], 'les blocs habituels, puis ⭐ Mes blocs');
            assert.ok(await p.$('dialog.blk-pick[open] [data-fi-mbnew].blk-pick-card'), '« ＋ Créer mon bloc… »');
            assert.ok(!await p.$('dialog.blk-pick[open] .modal-actions [type=submit]'), 'plus de bouton « Ajouter »');
            const n = (await sheet()).blocks.length;
            await p.click('dialog.blk-pick[open] [data-fi-kind="kit:table"]');
            await until(async () => (await sheet()).blocks.length === n + 1, 'le tableau posé');
            assert.ok(!await p.$('dialog.blk-pick[open]'), 'la fenêtre se ferme');
            await toastUndo('ajouté'); await until(async () => (await sheet()).blocks.length === n, '↶ Annuler le retire');
        });
        await t('Fiche › au clavier : Entrée sur une carte l’ajoute ; « Texte » ouvre ses réglages', async () => {
            await openAddFiche();
            const n = (await sheet()).blocks.length;
            await p.focus('dialog.blk-pick[open] [data-fi-kind="kit:qa"]'); await p.keyboard.press('Enter');
            await until(async () => (await sheet()).blocks.some(b => b.type === 'kit' && b.kit.kind === 'qa'), 'Entrée ajoute « Questions-réponses »');
            assert.strictEqual((await sheet()).blocks.length, n + 1);
            await toastUndo('ajouté'); await until(async () => (await sheet()).blocks.length === n, '↶');
            await openAddFiche(); await p.click('dialog.blk-pick[open] [data-fi-kind="text"]');
            await p.waitForSelector('textarea[name=text]', {timeout: 10000}); await closeDialogs();
        });

        /* ═════════ Enquête › « Bibliothèque des blocs » ═════════ */
        await t('Enquête › « Bibliothèque des blocs » : la même fenêtre (large, 5 colonnes, une loupe, recherche opaque) ; un clic, Entrée', async () => {
            await openLib();
            const r = await look('dialog.enq-lib[open]'); checkLook(r, 'Enquête');
            const grps = await p.$$eval('dialog.enq-lib[open] [data-blk-lib-grp]', x => x.map(e => e.dataset.blkLibGrp));
            for (const g of ['mine', 'fiches', 'own']) assert.ok(grps.includes(g), `rubrique ${g}`);
            assert.match(await p.textContent('dialog.enq-lib[open] [data-blk-lib-grp="own"] summary'), /Tes propres cadres/);
            const n = ((await perso()).custom || []).length;
            await p.click('dialog.enq-lib[open] [data-enq-lib-xkind="table"]');
            await until(async () => ((await perso()).custom || []).length === n + 1, 'le tableau posé');
            await openLib();
            await p.focus('dialog.enq-lib[open] [data-enq-lib-xkind="qa"]'); await p.keyboard.press('Enter');
            await until(async () => ((await perso()).custom || []).some(c => c.kind === 'qa'), 'Entrée ajoute « Questions-réponses »');
        });

        /* ═════════ « ＋ Une partie… » d'un bloc composé ═════════ */
        await t('Bloc composé › « ＋ Une partie… » : la même fenêtre (large, 5 colonnes, une loupe, recherche opaque) ; un clic ajoute la partie, ↶', async () => {
            await openParts();
            const r = await look('dialog.enq-k-part-dlg[open]'); checkLook(r, 'Une partie');
            await p.click('dialog.enq-k-part-dlg[open] [data-enq-k-part-kind="table"]');
            const comp = async () => ((await perso()).custom || []).find(c => c.id === 'c_comp');
            await until(async () => (await comp())?.parts?.length === 1, 'une partie');
            assert.strictEqual((await comp()).parts[0].kind, 'table');
            await toastUndo('ajoutée'); await until(async () => (await comp())?.parts?.length === 0, '↶');
        });

        /* ═════════ 390 px, thème sombre ═════════ */
        await t('390 px, clair et sombre : chaque fenêtre tient dans l’écran, une colonne, la recherche opaque', async () => {
            await p.setViewportSize({width: 390, height: 844});
            const opens = [['Nouveau bloc', openNew, 'dialog[open]'], ['À partir d’un bloc existant', openCopy, 'dialog[data-be-copy-dlg][open]'], ['Fiche', openAddFiche, 'dialog.blk-pick[open]'], ['Enquête', openLib, 'dialog.enq-lib[open]'], ['Une partie', openParts, 'dialog.enq-k-part-dlg[open]']];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const [name, open, sel] of opens) {
                    await open();
                    const r = await look(sel); checkLook(r, `${name} (${theme}, 390 px)`, {cols: 1, wide: false});
                    assert.ok(r.page <= 1 && r.over <= 1 && r.right <= r.vw + 1, `${name} (${theme}) : rien ne déborde ${JSON.stringify({page: r.page, over: r.over, right: r.right})}`);
                    if (theme === 'dark') {
                        assert.strictEqual(r.bg, 'rgb(33, 33, 33)', `${name} : la recherche a le fond de la fenêtre sombre`);
                        const c = await p.$eval(`${sel} .blk-pick-card`, e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color]);
                        assert.notStrictEqual(c[0], 'rgb(255, 255, 255)', `${name} : cartes sombres`); assert.notStrictEqual(c[0], c[1]);
                    }
                    await closeDialogs();
                }
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await p.setViewportSize({width: 1920, height: 1080});
        });

        /* ═════════ 🔒 Fiche › bloc « Personnes » en consultation ═════════ */
        await t('🔒 consultation (page chargée déjà en consultation) : le bloc « Personnes » ne montre ni vivant ni fiche confidentielle', async () => {
            // hors consultation : les quatre
            const open = await sheet();
            assert.deepStrictEqual(open.blocks.find(b => b.type === 'people').ids.length, 4);
            kioskOn(true);
            const c2 = await browser.newContext({viewport: {width: 1440, height: 900}});
            try {
                const q = await c2.newPage(); watch(q);
                await q.goto(base);
                await q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk'), null, {timeout: 30000});
                await q.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, ID.sheet);
                await q.waitForSelector('#workspace .h-fi-grid', {timeout: 20000}); await sleep(600);
                const txt = await q.textContent('#workspace .h-fi-grid');
                assert.match(txt, /Pierre MAZAUD/); assert.match(txt, /Marie LACOMBE/);
                assert.doesNotMatch(txt, /Jean DURAND/, 'pas la personne vivante'); assert.doesNotMatch(txt, /Anne VALOMBRE/, 'pas la fiche confidentielle');
                assert.doesNotMatch(txt, /Personne #|fiche n°/i);
                const d = await q.evaluate(i => window.LCNDA_APP.api('topic_sheet', {id: i}), ID.sheet);
                assert.deepStrictEqual(d.blocks.find(b => b.type === 'people').ids, [ID.pierre, ID.marie], 'le serveur ne donne même pas leur numéro');
                assert.deepStrictEqual(Object.keys(d.people).map(Number).sort(), [ID.pierre, ID.marie].sort());
                assert.doesNotMatch(JSON.stringify(d), /DURAND|VALOMBRE/);
            } finally { await c2.close(); kioskOn(false); }
            assert.strictEqual((await sheet()).blocks.find(b => b.type === 'people').ids.length, 4, 'en sortant : rien n’a été retiré de la fiche');
        });

        await t('aucune erreur JavaScript, aucun message d’erreur, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        kioskOn(false);
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${passed} essai(s) passent, ${fails} en échec` : `\nTous les essais passent (${passed}).`);
    process.exit(fails ? 1 : 0);
})();
