#!/usr/bin/env node
/* 🧩 Les modèles de l'Éditeur de blocs (« ＋ Nouveau bloc » → « Par quoi commencer ? » : assets/js/heritage-modeles-blocs.js,
 *  assets/js/heritage-more.js ; les blocs de la fiche en plus : assets/js/heritage-blocs-personne-plus.js).
 *  « Bloc vide » toujours en tête ; les 4 modèles d'avant + 31 nouveaux, puis 20 de plus (51), puis 12 de plus (63) (+ 11 fondus dans un bloc ou un modèle déjà là, montrés une fois) ;
 *  les blocs de l'app (Poilu, Sépulture, Recensement…) et les 20 blocs de la fiche en plus ; filtrés par les cases Personnes / Enquêtes /
 *  Fiches ; 🔍 une seule recherche ; ⭐ Mes blocs ; aucun nom en double ; chaque modèle ouvre l'éditeur pour ses cibles, chaque pièce se
 *  retire ; quelques blocs enregistrés depuis un modèle de chaque cible ; 390 px clair et sombre ; aucune erreur, aucun dialogue.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-modeles-blocs.js */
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

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-modb-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')");
echo json_encode(['pierre' => (int) $pdo->lastInsertId()]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocModels && window.LCNDA_EXT?.bpp && window.LCNDA_EXT?.blocsCommuns?.KINDS && window.LCNDA_EXT?.maintenance?.block_editor, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const defs = async () => (await api('custom_blocks_defs')).blocks;
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const editorList = async () => { await closeDialogs(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000}); await sleep(300); };
        const openNew = async () => { await editorList(); await p.click('#workspace [data-h-be-new]'); await p.waitForSelector('dialog[open] [name="be-target"]'); await sleep(200); };
        const setTarget = async (k, on) => { const el = await p.$(`dialog[open] [name="be-target"][value="${k}"]`); if (on !== await el.isChecked()) await el.click(); await sleep(250); };
        const setTargets = async list => { for (const k of ['person', 'enquete', 'fiche']) if (list.includes(k)) await setTarget(k, true); for (const k of ['person', 'enquete', 'fiche']) if (!list.includes(k)) await setTarget(k, false); };
        const shownModels = () => p.$$eval('dialog[open] [data-be-starts] [data-model-id]', x => x.map(e => e.dataset.modelId));
        const M = await p.evaluate(() => { const B = window.LCNDA_EXT.blocModels; return {models: B.MODELS.map(m => ({id: m.id, name: m.name, targets: m.targets, old: m.old, from: m.from || '', fromParts: m.fromParts || '', family: m.family, nf: (m.fields || []).length + (m.extra || []).length, np: (m.parts || []).length, kinds: (m.parts || []).map(x => x.k)})), merged: B.MERGED_MODELS, fams: B.FAMILIES.map(f => f[0])}; });
        const fitsTg = (m, tg) => tg.length && tg.every(x => m.targets.includes(x));

        await t('le compte : 4 modèles d’avant + 63 nouveaux + 11 fondus (74 demandés), chacun dans une famille connue ; aucun nom en double', async () => {
            // + 7 modèles « k7_* » ajoutés par heritage-blocs-communs7.js (🗂 modèles d’enquête : démarches, fiche matricule, états de service…)
            const K7 = ['k7_demarch', 'k7_fmatri', 'k7_services', 'k7_medals', 'k7_pension', 'k7_worklife', 'k7_censuss'];
            assert.deepStrictEqual(M.models.filter(m => m.id.startsWith('k7_')).map(m => m.id).sort(), [...K7].sort(), 'les 7 modèles k7');
            assert.strictEqual(M.models.length, 67 + K7.length); assert.strictEqual(M.models.filter(m => !m.id.startsWith('k7_')).length, 67);
            assert.strictEqual(M.models.filter(m => m.old !== undefined).length, 4);
            assert.deepStrictEqual(M.models.filter(m => m.old !== undefined).map(m => m.old).sort(), [0, 1, 2, 3]);
            assert.strictEqual(M.models.filter(m => m.old === undefined && !m.id.startsWith('k7_')).length + M.merged.length, 74, '74 modèles demandés (56, puis 18 de modeles-blocs-3)');
            assert.ok(M.models.every(m => M.fams.includes(m.family)));
            const names = M.models.map(m => m.name); assert.strictEqual(new Set(names).size, names.length, 'noms uniques');
            const ids = M.models.map(m => m.id); assert.strictEqual(new Set(ids).size, ids.length);
            for (const x of M.merged) assert.ok(!names.includes(x.name), `« ${x.name} » fondu, pas montré deux fois`);
            const bpp = await p.evaluate(() => [...window.LCNDA_EXT.bpp.CATALOGUE, ...window.LCNDA_EXT.bpp.MERGED].map(c => c.name));
            assert.strictEqual(bpp.length, 20, 'les 20 blocs de la fiche en plus');
            for (const n of names) assert.ok(!bpp.includes(n), `« ${n} » n’est pas aussi un bloc de la fiche en plus`);
        });

        await t('chaque pièce d’un modèle va dans toutes ses cibles (morceaux) et chaque champ est d’un type de l’éditeur', async () => {
            const bad = await p.evaluate(() => {
                const B = window.LCNDA_EXT.blocModels, L = window.LCNDA_EXT.blocsCommuns, out = [];
                const TYPES = ['text', 'longtext', 'date', 'number', 'select', 'checkbox', 'url', 'person', 'place', 'media', 'person_info', 'map', 'journey', 'widget', 'stat', 'auto'];
                const COLT = ['text', 'number', 'date', 'check', 'choice', 'person', 'link'];
                B.MODELS.forEach(m => {
                    const hosts = m.targets.filter(x => x !== 'person');
                    (m.parts || []).forEach(sp => {
                        if (!L.KINDS[sp.k] && !L.PART_KINDS.includes(sp.k)) out.push(`${m.id} : sorte inconnue ${sp.k}`);
                        hosts.forEach(h => { if (!L.fits(sp.k, h)) out.push(`${m.id} : ${sp.k} ne va pas dans ${h}`); });
                        [...(sp.cols || []), ...(sp.fields || [])].forEach(c => { if (!COLT.includes(c[1])) out.push(`${m.id} : colonne ${c[0]} de type ${c[1]}`); });
                    });
                    [...(m.fields || []), ...(m.extra || [])].forEach(f => { if (!TYPES.includes(f[0])) out.push(`${m.id} : champ ${f[1]} de type ${f[0]}`); });
                    if (m.targets.includes('person') && !(m.fields || m.extra || m.old !== undefined || m.from)) out.push(`${m.id} : pour les Personnes sans champ`);
                    if (hosts.length && !(m.parts || []).length && !m.fromParts) out.push(`${m.id} : pour ${hosts} sans morceau`);
                    if ((m.parts || []).length > 12) out.push(`${m.id} : plus de 12 morceaux`);
                });
                return out;
            });
            assert.deepStrictEqual(bad, []);
        });

        await t('« Bloc vide » en tête ; Personnes : les 4 d’avant (data-h-tpl), les modèles 👤, les blocs de l’app et les 20 blocs de la fiche en plus', async () => {
            await openNew();
            assert.deepStrictEqual(await p.$$eval('dialog[open] [name="be-target"]:checked', x => x.map(e => e.value)), ['person']);
            const first = await p.$eval('dialog[open] [data-be-starts] [data-blk-lib-card]', e => [e.dataset.modelId, e.closest('[data-be-first]') ? 1 : 0, e.querySelector('strong').textContent]);
            assert.deepStrictEqual(first, ['vide', 1, 'Bloc vide'], '« Bloc vide » est la toute première carte');
            assert.deepStrictEqual(await p.$$eval('dialog[open] [data-h-tpl]', x => x.map(e => e.dataset.modelId).sort()), ['decorations', 'maison', 'temoignage', 'vide'], 'les 4 d’avant');
            assert.deepStrictEqual((await shownModels()).sort(), M.models.filter(m => fitsTg(m, ['person'])).map(m => m.id).sort(), 'tous les modèles pour les Personnes');
            const app = await p.$$eval('dialog[open] [data-h-tpl-app] strong', x => x.map(e => e.textContent));
            for (const n of ['Poilu 14-18', 'Sépulture', 'Recensement', 'Résistant', 'Militaire (registre matricule)', 'Départs et émigration', 'Enfant placé']) assert.ok(app.includes(n), `bloc de l’app « ${n} »`);
            assert.ok(app.length >= 30, 'tous les blocs de l’app : ' + app.length);
            assert.strictEqual(await p.$$eval('dialog[open] [data-h-tpl-bpp]', x => x.length), 20, 'les 20 blocs de la fiche en plus');
            for (const m of M.models.filter(x => x.from && fitsTg(x, ['person']))) assert.ok(app.includes(m.from), `« ${m.name} » part d’un bloc de l’app qui existe (${m.from})`);
            assert.match(await p.textContent('dialog[open] .h-be-merged'), /Pas de doublon/);
            assert.strictEqual(await p.$$eval('dialog[open] [data-blk-lib-q]', x => x.length), 1, 'une seule recherche');
            const names = await p.$$eval('dialog[open] [data-be-starts] [data-blk-lib-card] strong', x => x.map(e => e.textContent.trim()));
            const dup = names.filter((n, i) => names.indexOf(n) !== i); assert.deepStrictEqual(dup, [], 'aucun nom en double à l’écran');
        });

        await t('filtrés par les cases : Enquêtes, Fiches, Enquêtes + Fiches, Personnes + Fiches, rien', async () => {
            for (const tg of [['enquete'], ['fiche'], ['enquete', 'fiche'], ['person', 'fiche'], ['person', 'enquete', 'fiche']]) {
                await setTargets(tg);
                assert.deepStrictEqual((await shownModels()).sort(), M.models.filter(m => fitsTg(m, tg)).map(m => m.id).sort(), `modèles pour ${tg}`);
                assert.strictEqual(await p.$eval('dialog[open] [data-be-starts] [data-blk-lib-card]', e => e.dataset.modelId), 'vide', `${tg} : « Bloc vide » en tête`);
                const person = tg.includes('person');
                assert.strictEqual(!!await p.$('dialog[open] [data-h-tpl-app]'), person, `${tg} : blocs de l’app seulement avec Personnes`);
                assert.strictEqual(!!await p.$('dialog[open] [data-h-tpl]'), person, `${tg} : data-h-tpl seulement avec Personnes`);
                const names = await p.$$eval('dialog[open] [data-be-starts] [data-blk-lib-card] strong', x => x.map(e => e.textContent.trim()));
                assert.deepStrictEqual(names.filter((n, i) => names.indexOf(n) !== i), [], `${tg} : aucun nom en double`);
            }
            assert.ok(M.models.filter(m => fitsTg(m, ['enquete'])).length >= 12 && M.models.filter(m => fitsTg(m, ['fiche'])).length >= 11);
            await setTargets([]);
            assert.match(await p.textContent('dialog[open] [data-be-starts]'), /Coche au moins une case/);
        });

        await t('🔍 la recherche filtre les modèles (et ouvre la bonne famille) ; ⭐ Mes blocs à côté', async () => {
            await setTargets(['enquete']);
            await p.fill('dialog[open] [data-blk-lib-q]', 'tombe'); await sleep(300);
            assert.ok(await p.$eval('dialog[open] [data-model-id="tombe"]', e => e.offsetParent !== null), 'trouve « Retrouver une tombe »');
            assert.ok(await p.$eval('dialog[open] [data-model-id="mur"]', e => e.offsetParent === null), 'cache le reste');
            await setTarget('fiche', true); await setTarget('enquete', false); await sleep(200);
            assert.strictEqual(await p.inputValue('dialog[open] [data-blk-lib-q]'), '', 'd’autres cases : la recherche repart de zéro');
            assert.ok(await p.$eval('dialog[open] [data-model-id="village"]', e => e.offsetParent !== null), 'rien ne reste caché');
            await p.fill('dialog[open] [data-blk-lib-q]', 'chateau domaine'); await p.dispatchEvent('dialog[open] [data-blk-lib-q]', 'input'); await sleep(300);
            assert.ok(await p.$eval('dialog[open] [data-model-id="chateau"]', e => e.offsetParent !== null), 'sans accent aussi');
            assert.ok(await p.$eval('dialog[open] [data-model-id="village"]', e => e.offsetParent === null));
            await setTargets(['person']); await p.fill('dialog[open] [data-blk-lib-q]', 'papiers'); await p.dispatchEvent('dialog[open] [data-blk-lib-q]', 'input'); await sleep(300);
            assert.ok(await p.$eval('dialog[open] [data-h-tpl-bpp="papiers"]', e => e.offsetParent !== null), 'les blocs de la fiche en plus aussi');
            await p.fill('dialog[open] [data-blk-lib-q]', ''); await p.dispatchEvent('dialog[open] [data-blk-lib-q]', 'input');
            // ⭐ Mes blocs : un bloc à moi pour les Personnes
            const r = await p.evaluate(async () => { try { return await window.LCNDA_APP.api('save_custom_block_def', {}, {method: 'POST', body: {name: 'Carnet des VALOMBRE', icon: '📓', fields: [{type: 'text', label: 'Note'}]}}); } catch (e) { return {error: e.message}; } });
            assert.ok(!r.error, r.error);
            await openNew();
            assert.ok(await p.$('dialog[open] [data-blk-lib-grp="mine"] [data-h-tpl-mine]'), '⭐ Mes blocs');
            assert.match(await p.textContent('dialog[open] [data-blk-lib-grp="mine"]'), /Carnet des VALOMBRE/);
            await setTargets(['enquete']); assert.ok(!await p.$('dialog[open] [data-h-tpl-mine]'), 'pas pour les enquêtes');
        });

        await t('chaque modèle ouvre l’éditeur pour ses cibles, avec ses champs et / ou ses morceaux', async () => {
            const problems = [];
            for (const m of M.models) {
                await openNew(); await setTargets(m.targets);
                const sel = `dialog[open] [data-model-id="${m.id}"]`;
                if (!await p.$(sel)) { problems.push(`${m.id} : absent pour ${m.targets}`); continue; }
                await p.$eval(sel, b => { b.closest('details')?.setAttribute('open', ''); b.click(); });
                await p.waitForSelector('#workspace [data-be-save]', {timeout: 15000}); await sleep(250);
                const st = await p.evaluate(() => ({name: document.querySelector('#workspace [data-bd=name]')?.value || '', tg: [...document.querySelectorAll('#workspace [name="be-tg"]:checked')].map(e => e.value),
                    fields: document.querySelectorAll('#workspace [data-be-i]').length, parts: document.querySelectorAll('#workspace [data-bp-i]').length, bad: document.querySelectorAll('#workspace .h-be-part.is-bad').length}));
                if (m.id !== 'vide' && !st.name) problems.push(`${m.id} : pas de nom`);
                if (JSON.stringify(st.tg.sort()) !== JSON.stringify(m.targets.slice().sort())) problems.push(`${m.id} : cibles ${st.tg}`);
                if (m.targets.includes('person') && st.fields < 1) problems.push(`${m.id} : pas de champ`);
                if (m.targets.some(x => x !== 'person') && st.parts < 1) problems.push(`${m.id} : pas de morceau`);
                if (st.bad) problems.push(`${m.id} : ${st.bad} morceau(x) qui ne vont pas`);
                if (m.from && st.fields < m.nf) problems.push(`${m.id} : champs du bloc de l’app manquants`);
                if (m.fromParts && st.parts !== m.np + 1) problems.push(`${m.id} : le morceau « ${m.fromParts} » manque (${st.parts})`);
                await p.click('#workspace [data-be-cancel]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000});
            }
            assert.deepStrictEqual(problems, []);
        });

        const fromModel = async (id, tg, name, edit) => {
            await openNew(); await setTargets(tg);
            await p.$eval(`dialog[open] [data-model-id="${id}"]`, b => { b.closest('details')?.setAttribute('open', ''); b.click(); });
            await p.waitForSelector('#workspace [data-be-save]', {timeout: 15000}); await sleep(250);
            if (edit) await edit();
            await p.fill('#workspace [data-bd=name]', name); await p.dispatchEvent('#workspace [data-bd=name]', 'input');
            await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000}); await sleep(300);
            const d = (await defs()).find(x => x.name === name); assert.ok(d, `${name} enregistré`); return d;
        };
        await t('Personnes : blocs enregistrés depuis « Service militaire » (champ retiré), « Décorations et médailles » et « Naissance et parrainage » (🤖)', async () => {
            let n = 0;
            const sm = await fromModel('service_militaire', ['person'], 'Service de Pierre MAZAUD', async () => { n = await p.$$eval('#workspace [data-be-i]', x => x.length); await p.$eval('#workspace [data-be-i="0"] [data-be-del]', b => b.click()); await sleep(250); });
            assert.deepStrictEqual(sm.targets, ['person']); assert.strictEqual(sm.fields.length, n - 1, 'un champ retiré');
            assert.ok(sm.fields.some(f => f.label === 'Régiment, unité') && sm.fields.some(f => f.type === 'journey'), 'ses champs à lui');
            assert.ok(sm.fields.some(f => f.label === 'Source en ligne ↗' && f.type === 'url'), 'source ↗');
            const labels = sm.fields.map(f => f.label.toLowerCase()); assert.strictEqual(new Set(labels).size, labels.length, 'pas deux fois le même champ');
            const dec = await fromModel('decorations', ['person'], 'Médailles de Pierre MAZAUD'); assert.ok(dec.fields.length >= 2);
            const nai = await fromModel('naissance', ['person'], 'Naissance de Louis DURAND'); assert.ok(nai.fields.some(f => f.type === 'auto' && f.calc), 'un champ 🤖 calculé');
        });

        await t('Enquêtes : « Retrouver une tombe » (part du bloc Sépulture ; un morceau retiré) et « Mur de briques »', async () => {
            let n = 0;
            const tb = await fromModel('tombe', ['enquete'], 'Tombe des LACOMBE', async () => { n = await p.$$eval('#workspace [data-bp-i]', x => x.length); await p.$eval(`#workspace [data-bp-i="${n - 1}"] [data-bp-del]`, b => b.click()); await sleep(250); });
            assert.deepStrictEqual(tb.targets, ['enquete']); assert.strictEqual(tb.parts.length, n - 1, 'un morceau retiré');
            assert.strictEqual(tb.parts[0].kind, 'fields', 'le bloc « Sépulture » en fiche à champs'); assert.ok(tb.parts.some(x => x.kind === 'where2'));
            const mur = await fromModel('mur', ['enquete'], 'Mur des DURAND'); assert.ok(mur.parts.some(x => x.kind === 'htree') && mur.parts.some(x => x.kind === 'table'));
            assert.deepStrictEqual(mur.fields, []);
        });

        await t('Fiches : « Un village », « Un château ou un domaine » ; Personnes + Fiches : « Maison de famille » ; partout : « Témoignage enregistré »', async () => {
            const v = await fromModel('village', ['fiche'], 'Le village de VALOMBRE'); assert.deepStrictEqual(v.targets, ['fiche']);
            assert.ok(v.parts.length >= 3 && v.parts.every(x => x.kind !== 'kanban'));
            const c = await fromModel('chateau', ['fiche'], 'Le domaine VALOMBRE'); assert.ok(c.parts.some(x => x.kind === 'table' && x.cols?.length >= 3), 'ses colonnes');
            const m = await fromModel('maison', ['person', 'fiche'], 'La maison MAZAUD'); assert.deepStrictEqual(m.targets.sort(), ['fiche', 'person']);
            assert.ok(m.fields.length >= 2 && m.parts.some(x => x.kind === 'addr'), 'champs et morceaux');
            const tm = await fromModel('temoignage', ['person', 'enquete', 'fiche'], 'Souvenirs de Jeanne LACOMBE');
            assert.deepStrictEqual(tm.targets.sort(), ['enquete', 'fiche', 'person']); assert.ok(tm.fields.length >= 3 && tm.parts.some(x => x.kind === 'oral'));
        });

        await t('390 px, clair et sombre : « Par quoi commencer ? » ne déborde pas', async () => {
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.blocModels, null, {timeout: 30000});
                await q.evaluate(th => { document.documentElement.dataset.theme = th; const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }, theme);
                await q.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000}); await q.click('#workspace [data-h-be-new]'); await q.waitForSelector('dialog[open] [data-be-starts]'); await sleep(400);
                for (const k of ['enquete', 'fiche']) { await q.click(`dialog[open] [name="be-target"][value="${k}"]`); await sleep(200); }
                await q.click('dialog[open] [name="be-target"][value="person"]'); await sleep(200); await q.click('dialog[open] [name="be-target"][value="person"]'); await sleep(300);
                const over = await q.evaluate(() => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll('dialog[open] [data-be-starts] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).slice(0, 5).map(e => e.className || e.tagName)}));
                assert.ok(over.doc <= 1 && !over.bad.length, `${theme} : débordement ${JSON.stringify(over)}`);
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
