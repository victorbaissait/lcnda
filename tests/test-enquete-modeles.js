#!/usr/bin/env node
/* 🗂 Les modèles d'enquête (assets/js/heritage-enquete-modeles.js, enquete-modeles-data-*.js, heritage-blocs-communs7.js ;
 *  serveur : lib/enquete_modeles.php, appelé par lib/enquetes_plus.php et api.php).
 *  1. Les données : 362 modèles, 34 familles (+ « Enquête vide »), clés uniques, aucune adresse web, sources officielles nommées ;
 *     les 3 modèles de toujours gardent leur clé ; « sobre » sur les sujets sensibles ; 🔍 nom, usage, pistes.
 *  2. Le choix « Nouvelle enquête depuis un modèle » : ⭐ en haut, familles pliées sous « Guerres et armées » et « Métiers »,
 *     recherche ; 5 enquêtes créées depuis des modèles variés, dont 🧭 origines (⛔ non retirable, confidentielle, démarches).
 *  3. Le gestionnaire : créer un modèle (vierge, depuis un modèle) sans créer d'enquête ; modifier un modèle fourni (« modifié »,
 *     ↺ comme à l'origine) ; dupliquer, cacher, supprimer (↶) ; exporter / importer (fichier piégé refusé) ; migration d'un vieux
 *     modèle du navigateur.
 *  4. Les 12 blocs du lot 7 dans une enquête, une Fiche et sur la page d'une personne (⭐ Mes blocs) ; « Mes annonces » (📣) existe ;
 *     les blocs changés (pourquoi rien, texte verrouillé, contenu prêt « Préparer une rencontre », Courriers dans les Fiches).
 *  5. Consultation et invités : lecture seule, aucune enquête confidentielle ne fuit ; 🔐 mot de passe en plus ; 390 px sombre.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-enquete-modeles.js */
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
const t = async (name, fn) => { if (process.env.ENQM_ONLY && !new RegExp(process.env.ENQM_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const K7 = ['demarch', 'srcser', 'involved', 'limits', 'fmatri', 'crew', 'services', 'medals', 'pension', 'sigcmp', 'worklife', 'censuss'];

(async () => {
    /* ═════════ 1. les données, sans navigateur ═════════ */
    const W = {}; global.window = W;
    for (const g of ['guerres', 'metiers', 'autres']) { const f = path.join(root, 'assets/js/enquete-modeles-data-' + g + '.js'); delete require.cache[f]; require(f); }
    const D = W.LCNDA_ENQ_MODELES_DATA; delete global.window;
    const FAMS = [...D.guerres.fams, ...D.metiers.fams, ...D.autres.fams], TPLS = [...D.guerres.tpls, ...D.metiers.tpls, ...D.autres.tpls];
    await t('données : 362 modèles, 34 familles (+ « Enquête vide »), clés uniques, chaque modèle complet', async () => {
        assert.ok(TPLS.length >= 362, 'au moins 362 modèles : ' + TPLS.length);
        const used = new Set(TPLS.map(x => x.f));
        assert.strictEqual(FAMS.filter(f => f.id !== 'divers').length, 34, '34 familles');
        assert.ok(FAMS.every(f => used.has(f.id)), 'aucune famille vide');
        assert.deepStrictEqual(TPLS.filter(x => x.f === 'divers').map(x => x.k), ['vide'], '« Enquête vide » à part');
        assert.strictEqual(D.guerres.fams.length, 10, 'Guerres et armées : 10 périodes'); assert.strictEqual(D.metiers.fams.length, 15, 'Métiers : 15 sous-familles');
        assert.strictEqual(D.guerres.tpls.length, 105); assert.strictEqual(D.metiers.tpls.length, 190); assert.strictEqual(D.autres.tpls.length, 67);
        const keys = TPLS.map(x => x.k); assert.strictEqual(new Set(keys).size, keys.length, 'clés uniques');
        for (const k of ['parents', 'soldat', 'emigre', 'vide', 'origines', 'cousin']) assert.ok(keys.includes(k), 'la clé « ' + k + ' » existe');
        assert.strictEqual(TPLS.find(x => x.k === 'soldat').n, 'Un soldat de 1914-1918', '« soldat » renommé');
        for (const x of TPLS) {
            assert.ok(x.i && x.n && x.f && FAMS.some(f => f.id === x.f), 'modèle complet : ' + x.k);
            assert.ok(x.k === 'vide' || x.u, 'une ligne « quand s’en servir » : ' + x.k);
            assert.ok(Array.isArray(x.p) && x.p.every(it => it.length === 3), 'pistes sans adresse : ' + x.k);
            assert.ok(x.b === 'origines' || Array.isArray(x.b), 'page de départ : ' + x.k);
        }
        const raw = ['guerres', 'metiers', 'autres'].map(g => fs.readFileSync(path.join(root, 'assets/js/enquete-modeles-data-' + g + '.js'), 'utf8')).join('\n');
        assert.doesNotMatch(raw.replace(/\/\*[\s\S]*?\*\//g, ''), /https?:|www\.|\.fr\b|\.com\b|\.org\b/i, 'aucune adresse web');
        assert.doesNotMatch(raw, /Personne #|fiche n°/i);
        assert.doesNotMatch(raw, /(Dieu|foi chrétienne|catholique|protestant|juif|musulman|gauche|droite) /i, 'ton neutre');
        for (const k of ['origines', 'cousin']) { const x = TPLS.find(y => y.k === k); assert.ok(x.c && x.x && x.s, k + ' : confidentiel, ⛔, sobre'); }
        assert.ok(TPLS.filter(x => x.s).length >= 10, 'les sujets sensibles sont « sobres »');
        assert.ok(TPLS.find(x => x.k === 'soldat').p.some(it => /Fiche matricule/.test(it[1])), 'les pistes du soldat');
    });

    /* ═════════ le serveur, le navigateur ═════════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-enqm-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $g]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male'), 'louise' => $per('Louise', 'VALOMBRE', 'female')];
$pdo->prepare("INSERT INTO investigations(person_id,title,question,status) VALUES(?,?,?,'open')")->execute([$ids['pierre'], 'Le mariage de Pierre MAZAUD', 'Où Pierre s’est-il marié ?']); $ids['inv'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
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
        // 🚚 un vieux modèle rangé dans le navigateur, avant la première ouverture (localStorage genealogie-enquete-modeles)
        await p.addInitScript(() => { if (!sessionStorage.getItem('enqm-seeded')) { sessionStorage.setItem('enqm-seeded', '1'); localStorage.setItem('genealogie-enquete-modeles', JSON.stringify([{id: 'm_vieux1', name: 'Mon vieux modèle', icon: '🧓', question: 'Qui était {name} ?', items: [['lead', 'Le cadastre de Tulle', 'to_explore', '']], perso: {layout: {order: ['question', 'known'], hidden: [], widths: {}, folded: [], parent: {}, added: [], v: 2}, custom: [{id: 'c_a1', kind: 'list', title: 'À demander', icon: '📮', items: [{t: 'Écrire à la mairie', done: false}]}]}}])); } });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PARTS?.renderInvestigations && window.LCNDA_EXT?.enqPerso && window.LCNDA_EXT?.enqModeles && window.LCNDA_EXT?.blocsCommuns7, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message, status: e.status})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const M = (op, b = {}) => post('enquete_modeles', {op, ...b});
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso;
        const invCount = async () => (await api('investigations', {status: 'all'})).investigations.length;
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const openInv = async id => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(500); };
        const blocks = () => p.$$eval('.investigation-detail [data-enq-grid] .enq-blk', b => b.filter(x => !x.hidden && !x.closest('[hidden]')).map(x => x.dataset.enqBlk));
        const E = () => p.evaluate(() => window.LCNDA_EXT.enqModeles.loadData().then(() => true));
        const openPicker = async () => { await closeDialogs(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = 0; A.setModule('enquetes'); }); await p.waitForSelector('#new-investigation-template', {timeout: 20000}); await p.click('#new-investigation-template'); await p.waitForSelector('.enq-tpl-dialog[open] [data-enqm-q]'); await sleep(200); };
        const createVia = async (key, pid, title, extra) => {
            await openPicker();
            const q = await p.$('.enq-tpl-dialog [data-enqm-q]'); await q.fill(''); await q.type(String(key === 'origines' ? 'origines' : ''));
            await p.evaluate(k => { const i = document.querySelector(`.enq-tpl-dialog input[value="${k}"]`); i.closest('details')?.setAttribute('open', ''); i.click(); }, key);
            await p.evaluate(id => { document.querySelector('.enq-tpl-dialog [name="enq_tpl_person"]').value = String(id); }, pid);
            await p.fill('.enq-tpl-dialog [data-enq-tpl-title]', title);
            if (extra) await extra();
            await p.click('.enq-tpl-dialog [data-enq-tpl-go]');
            await p.waitForFunction(tt => (document.querySelector('.investigation-detail .page-header h2')?.textContent || '').includes(tt), title, {timeout: 20000});
            await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(600);
            return p.evaluate(() => Number(window.LCNDA_APP.state.currentInvestigationId));
        };

        /* ═════════ 🚚 la migration du navigateur ═════════ */
        await t('migration : le vieux modèle du navigateur passe dans la généalogie, une seule fois, sans rien perdre', async () => {
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.loadStore(true));
            let L = await api('enquete_modeles', {op: 'list'});
            const m = L.mine.find(x => x.id === 'm_vieux1'); assert.ok(m, 'le modèle est dans la base');
            assert.strictEqual(m.name, 'Mon vieux modèle'); assert.strictEqual(m.items.length, 1); assert.strictEqual(m.perso.custom[0].items[0].t, 'Écrire à la mairie');
            assert.deepStrictEqual(L.migrated, ['m_vieux1']);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-enquete-modeles')).length), 1, 'le navigateur garde sa copie');
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.loadStore(true));
            await M('delete', {id: 'm_vieux1'}); await p.evaluate(() => window.LCNDA_EXT.enqModeles.loadStore(true));
            L = await api('enquete_modeles', {op: 'list'});
            assert.ok(!L.mine.some(x => x.id === 'm_vieux1'), 'supprimé : il ne revient pas du navigateur');
            await M('restore', {id: 'm_vieux1'}); await p.evaluate(() => window.LCNDA_EXT.enqModeles.loadStore(true));
            assert.strictEqual((await api('enquete_modeles', {op: 'list'})).mine.filter(x => x.id === 'm_vieux1').length, 1, 'pas en double');
        });

        /* ═════════ 2. le choix d'un modèle ═════════ */
        await t('choix : ⭐ en haut, familles pliées sous Guerres et armées / Métiers / autres ; valeurs uniques ; 🔍 nom, usage, pistes', async () => {
            await openPicker();
            const r = await p.evaluate(() => { const d = document.querySelector('.enq-tpl-dialog');
                return {grps: [...d.querySelectorAll('[data-enqm-grp]')].map(x => x.dataset.enqmGrp), open: [...d.querySelectorAll('[data-enqm-fam]')].filter(x => x.open).length, fams: d.querySelectorAll('[data-enqm-fam]').length,
                    vals: [...d.querySelectorAll('input[name=tpl]')].map(x => x.value), soldatVis: !!d.querySelector('input[value="soldat"]').offsetParent, h3: [...d.querySelectorAll('[data-enqm-grp] > h3')].map(x => x.textContent)}; });
            assert.deepStrictEqual(r.grps.slice(0, 2), ['fav', 'mine']); assert.deepStrictEqual(r.grps.slice(2), ['guerres', 'metiers', 'autres']);
            assert.strictEqual(r.open, 0, 'familles pliées'); assert.strictEqual(r.fams, 34, '34 familles montrées');
            assert.strictEqual(new Set(r.vals).size, r.vals.length, 'chaque modèle une fois'); assert.ok(r.vals.length >= 363, 'tous les modèles (+ les miens) : ' + r.vals.length);
            assert.ok(r.soldatVis, '« soldat » visible en haut');
            assert.match(r.h3.join('|'), /Guerres et armées.*par période/); assert.match(r.h3.join('|'), /Métiers.*par sous-famille/);
            const vis = () => p.evaluate(() => [...document.querySelectorAll('.enq-tpl-dialog [data-enqm-card]')].filter(x => !x.hidden && x.offsetParent).map(x => x.querySelector('input').value));
            await p.fill('.enq-tpl-dialog [data-enqm-q]', 'boulanger'); await sleep(150);
            assert.ok((await vis()).some(k => /boulang/.test(k)), 'par le nom : ' + (await vis()));
            await p.fill('.enq-tpl-dialog [data-enqm-q]', 'cnaop'); await sleep(150);
            assert.ok((await vis()).includes('origines'), 'par les pistes');
            await p.fill('.enq-tpl-dialog [data-enqm-q]', 'matricule poilu'); await sleep(150);
            const v3 = await vis(); assert.ok(v3.length >= 1, 'plusieurs mots');
            await p.fill('.enq-tpl-dialog [data-enqm-q]', 'zzzqqq'); await sleep(150);
            assert.deepStrictEqual(await vis(), []); assert.ok(await p.isVisible('.enq-tpl-dialog [data-enqm-none]'), '« Aucun modèle ne correspond »');
            const s = await p.evaluate(() => window.LCNDA_EXT.enqModeles.search('pension veuve').map(x => x.key));
            assert.ok(s.includes('veuve-de-guerre-pensions'), 'search() : ' + s.slice(0, 5));
            await closeDialogs();
        });

        await t('choix, 390 px clair et sombre : rien ne déborde, la recherche marche', async () => {
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 800});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openPicker(); await p.fill('.enq-tpl-dialog [data-enqm-q]', 'meunier'); await sleep(200);
                const r = await p.evaluate(() => { const d = document.querySelector('.enq-tpl-dialog[open]'), b = d.getBoundingClientRect(), l = d.querySelector('.enq-tpl-list');
                    return {left: b.left, right: b.right, sw: l.scrollWidth, cw: l.clientWidth, page: document.documentElement.scrollWidth, cards: [...d.querySelectorAll('[data-enqm-card]')].filter(x => !x.hidden && x.offsetParent).map(x => { const r2 = x.getBoundingClientRect(); return [r2.left, r2.right]; })}; });
                assert.ok(r.left >= 0 && r.right <= 391 && r.sw <= r.cw + 1 && r.page <= 391, JSON.stringify(r).slice(0, 300));
                assert.ok(r.cards.length && r.cards.every(([a, b]) => a >= 0 && b <= 391), 'les cartes tiennent');
                await closeDialogs();
                await p.evaluate(() => window.LCNDA_EXT.enqModeles.openManager()); await p.waitForSelector('dialog.enqm-manager[open]'); await sleep(200);
                await p.evaluate(() => document.querySelector('dialog.enqm-manager [data-enqm-fam]').open = true); await sleep(100);
                const m = await p.evaluate(() => { const d = document.querySelector('dialog.enqm-manager[open]'), b = d.getBoundingClientRect(), body = d.querySelector('.enqm-mbody'); return {l: b.left, r: b.right, sw: body.scrollWidth, cw: body.clientWidth}; });
                assert.ok(m.l >= 0 && m.r <= 391 && m.sw <= m.cw + 1, 'gestionnaire : ' + JSON.stringify(m));
                await closeDialogs();
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        const made = [];
        await t('5 enquêtes depuis 5 modèles variés : soldat (pistes, question), émigré, un métier, une guerre, 🧭 origines', async () => {
            await E();
            let id = await createVia('soldat', ID.jean, 'Le parcours militaire de Jean DURAND'); made.push(id);
            assert.strictEqual(await p.$$eval('.investigation-detail .investigation-item', a => a.length), 6, 'les 6 pistes du soldat');
            const inv = (await api('investigations', {status: 'all'})).investigations.find(i => i.id === id); assert.match(inv.question, /a-t-il servi/);
            const ps = await perso(id); assert.ok(ps.custom.some(c => c.kind === 'fmatri'), '🪪 la fiche matricule posée');
            assert.ok((await blocks()).some(k => ps.custom.find(c => c.kind === 'fmatri').id === k), '🪪 visible');
            id = await createVia('emigre', ID.marie, 'Le départ de Marie LACOMBE'); made.push(id);
            const metier = await p.evaluate(() => window.LCNDA_EXT.enqModeles.all().find(x => x.fam === 'm_bois').key);
            id = await createVia(metier, ID.pierre, 'Le métier de Pierre MAZAUD'); made.push(id);
            const ps3 = await perso(id); assert.ok(ps3.custom.length >= 1, 'les blocs du métier'); assert.strictEqual(ps3.tpl.key, metier);
            const guerre = await p.evaluate(() => window.LCNDA_EXT.enqModeles.all().find(x => x.fam === 'g39' && x.rec?.p.length).key);
            id = await createVia(guerre, ID.jean, 'Jean DURAND en 1940'); made.push(id);
            assert.ok(await p.$$eval('.investigation-detail .investigation-item', a => a.length) >= 1, 'les pistes préparées');
            assert.strictEqual(await p.evaluate(() => document.body.textContent.includes('Personne #')), false);
        });

        let orig = 0;
        await t('🧭 origines : la situation coche les démarches, 14 blocs, ⛔ non retirable, confidentielle d’office', async () => {
            orig = await createVia('origines', ID.louise, 'Les origines de Louise VALOMBRE', async () => {
                assert.ok(await p.isVisible('.enq-tpl-dialog [data-enqm-orig]'), 'la question de la situation');
                await p.selectOption('.enq-tpl-dialog [name=enqm_sit]', 'adopte');
            });
            made.push(orig);
            const ps = await perso(orig);
            const shown = ps.layout.order.filter(k => !ps.layout.hidden.includes(k));
            assert.strictEqual(shown.length, 14, '14 blocs : ' + shown.join(','));
            const lim = ps.custom.find(c => c.kind === 'limits'); assert.ok(lim && lim.keep, '⛔ posé, gardé'); assert.strictEqual(shown[0], lim.id, '⛔ en haut');
            const dem = ps.custom.find(c => c.kind === 'demarch');
            assert.deepStrictEqual(dem.steps.map(s => s.pre), ['cnaop', 'acte', 'jug', 'ase', 'ad'], 'les démarches de l’adoption');
            const kb = ps.custom.find(c => c.kind === 'kanban'); assert.strictEqual(kb.cols.length, 6); assert.match(kb.cols.map(c => c.n).join('|'), /En attente de réponse.*Bonnes pistes.*Fausses pistes/);
            assert.ok(ps.custom.filter(c => c.kind === 'more').every(c => c.lock), 'les textes d’information verrouillés');
            assert.ok(ps.custom.some(c => c.kind === 'priv'), '🔒 journal intime');
            assert.ok(ps.custom.find(c => c.kind === 'list').items.length >= 5, '🤝 préparer une rencontre : liste prête');
            assert.ok(ps.tpl.sobre, 'sobre');
            const conf = await api('enquete_modeles', {op: 'conf', investigation_id: orig}); assert.ok(conf.conf && !conf.lock, '🔐 confidentielle');
            await p.waitForSelector('.investigation-detail [data-enqm-conf]', {timeout: 5000});
            const txt = await p.textContent('.investigation-detail');
            assert.match(txt, /à vérifier sur le site officiel ↗/); assert.doesNotMatch(txt, /https?:\/\//);
            // ⛔ : pas de « Retirer ce cadre » dans son menu, et le geste est refusé
            const lid = lim.id;
            await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing');
            await p.click(`[data-enq-bmenu="${lid}"]`); await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
            const items = await p.evaluate(() => [...[...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop().querySelectorAll('.ui-actmenu-i')].map(x => x.textContent.trim()));
            assert.ok(!items.some(x => /Retirer ce cadre|Cacher ce bloc/.test(x)), '⛔ pas de « Retirer » : ' + items);
            await p.keyboard.press('Escape'); await sleep(200);
            await p.click('.investigation-detail .enq-org-btn'); await sleep(500);
            // 🏛 « Envoyée aujourd'hui » pose une relance dans l'échéancier
            const before = await api('enquetes_plus', {op: 'detail', id: orig});
            await p.click(`[data-enq-cbody="${dem.id}"] [data-k7-sent="0"]`); await sleep(1200);
            const d2 = (await perso(orig)).custom.find(c => c.kind === 'demarch');
            assert.ok(d2.steps[0].sent, 'envoyée'); assert.ok(d2.tasks.some(x => /CNAOP|relancer/i.test(x.t) && x.d), 'une relance datée : ' + JSON.stringify(d2.tasks));
            assert.ok(before);
        });

        await t('🧭 la lettre type : imprimer, copier, 📐 atelier, sans adresse web', async () => {
            await openInv(orig);
            const dem = (await perso(orig)).custom.find(c => c.kind === 'demarch');
            await p.click(`[data-enq-cbody="${dem.id}"] [data-k7-letter="0"]`); await p.waitForSelector('dialog[open] [data-k7-llayout]');
            const txt = await p.evaluate(() => document.querySelector('dialog[open]').textContent);
            assert.match(txt, /Améliorer dans l’atelier de mise en page/); assert.doesNotMatch(txt, /https?:/);
            await closeDialogs();
        });

        await t('🔐 un mot de passe en plus : demandé à l’ouverture (faux refusé), retiré', async () => {
            let r = await M('lock_set', {investigation_id: orig, password: 'court', password2: 'court'}); assert.ok(r.error, 'trop court');
            r = await M('lock_set', {investigation_id: orig, password: 'valombre-2026', password2: 'valombre-2026'}); assert.ok(r.lock);
            const ctx2 = await browser.newContext({viewport: {width: 1200, height: 860}}); const q = await ctx2.newPage();
            q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
            await q.goto(base); await q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.enqModeles, null, {timeout: 30000});
            const raw = await q.evaluate(i => window.LCNDA_APP.api('investigation', {id: i}).then(() => 'ok', e => e.message), orig);
            assert.notStrictEqual(raw, 'ok', 'fermé sans le mot de passe');
            await q.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.setModule('enquetes'); }, orig);
            await q.waitForSelector('dialog.enqm-unlock[open] [name=pw]', {timeout: 15000});
            const refus = q.waitForResponse(r => /action=enquete_modeles/.test(r.url()) && r.status() === 422, {timeout: 20000}); // la réponse au faux mot de passe, pas une durée
            await q.fill('dialog.enqm-unlock [name=pw]', 'pas-le-bon'); await q.keyboard.press('Enter'); await refus; await sleep(400);
            assert.ok(await q.$('dialog.enqm-unlock[open]'), 'faux : la fenêtre reste');
            await q.fill('dialog.enqm-unlock [name=pw]', 'valombre-2026'); await q.keyboard.press('Enter');
            await q.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000});
            await ctx2.close();
            r = await M('lock_remove', {investigation_id: orig, password: 'faux-faux'}); assert.ok(r.error);
            r = await M('lock_remove', {investigation_id: orig, password: 'valombre-2026'}); assert.strictEqual(r.lock, false);
        });

        /* ═════════ 3. le gestionnaire ═════════ */
        await t('créer un modèle : vierge et depuis un modèle — aucune enquête créée', async () => {
            const n0 = await invCount(), m0 = (await api('enquete_modeles', {op: 'list'})).mine.length;
            await closeDialogs(); await p.evaluate(() => window.LCNDA_EXT.enqModeles.openManager()); await p.waitForSelector('dialog.enqm-manager[open]');
            await p.click('dialog.enqm-manager [data-enqm-new]'); await p.waitForSelector('dialog.enqm-create[open]');
            await p.click('dialog.enqm-create [data-enqm-from=""]'); await p.waitForSelector('dialog.enqm-editor[open]');
            assert.match(await p.textContent('dialog.enqm-editor .enqm-banner'), /Tu modifies un modèle, pas une enquête/);
            await p.click('dialog.enqm-editor [data-enqm-badd]'); await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
            await p.evaluate(() => { const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop(); [...m.querySelectorAll('.ui-actmenu-i')].find(x => /Démarches officielles/.test(x.textContent)).click(); }); await sleep(200);
            await p.click('dialog.enqm-editor [data-enqm-tab="pistes"]'); await p.click('dialog.enqm-editor [data-enqm-iadd]');
            await p.fill('dialog.enqm-editor [data-enqm-it="0"]', 'Le registre matricule de la Corrèze');
            await p.click('dialog.enqm-editor [data-enqm-tab="reglages"]');
            await p.fill('dialog.enqm-editor [name=enqm_name]', 'Mes conscrits corréziens'); await p.fill('dialog.enqm-editor [name=enqm_q]', 'Où {name} a-t-il été recensé ?');
            await p.click('dialog.enqm-editor [data-enqm-save]'); await sleep(900);
            let L = (await api('enquete_modeles', {op: 'list'})).mine; const a = L.find(x => x.name === 'Mes conscrits corréziens');
            assert.ok(a, 'créé vierge'); assert.strictEqual(a.items[0][1], 'Le registre matricule de la Corrèze'); assert.ok(a.perso.custom.some(c => c.kind === 'demarch'), 'avec son bloc');
            // depuis un modèle fourni
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.openCreate()); await p.waitForSelector('dialog.enqm-create[open]');
            await p.fill('dialog.enqm-create [data-enqm-cq]', 'émigré'); await sleep(150);
            await p.click('dialog.enqm-create [data-enqm-from="emigre"]'); await p.waitForSelector('dialog.enqm-editor[open]');
            await p.click('dialog.enqm-editor [data-enqm-save]'); await sleep(900);
            L = (await api('enquete_modeles', {op: 'list'})).mine;
            const b = L.find(x => /Copie de/.test(x.name)); assert.ok(b && b.items.length >= 4 && b.from === 'emigre', 'depuis « émigré »');
            assert.strictEqual(L.length, m0 + 2); assert.strictEqual(await invCount(), n0, 'aucune enquête créée');
            await closeDialogs();
        });

        await t('modifier un modèle fourni : « modifié », gardé ; ↺ comme à l’origine (↶) ; « nouveautés disponibles »', async () => {
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.openEditor(window.LCNDA_EXT.enqModeles.byKey('parents'))); await p.waitForSelector('dialog.enqm-editor[open]');
            await p.click('dialog.enqm-editor [data-enqm-tab="reglages"]'); await p.fill('dialog.enqm-editor [name=enqm_name]', 'Les parents (ma version)');
            await p.click('dialog.enqm-editor [data-enqm-save]'); await sleep(900);
            let t1 = await p.evaluate(() => { const x = window.LCNDA_EXT.enqModeles.byKey('parents'); return {name: x.name, edited: x.edited, news: x.news}; });
            assert.deepStrictEqual(t1, {name: 'Les parents (ma version)', edited: true, news: false});
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.openManager()); await p.waitForSelector('dialog.enqm-manager[open]');
            await p.fill('dialog.enqm-manager [data-enqm-mq]', 'parents'); await sleep(200);
            const row = '[data-enqm-key="parents"]';
            assert.match(await p.textContent(`dialog.enqm-manager ${row}`), /modifié/);
            // une mise à jour de l'app ne l'écrase pas : la base gardée diffère → « nouveautés disponibles »
            await p.evaluate(() => { const S = window.LCNDA_EXT.enqModeles.store(); S.edits.parents.base = 'autre'; });
            assert.strictEqual(await p.evaluate(() => window.LCNDA_EXT.enqModeles.byKey('parents').news), true);
            await p.click(`dialog.enqm-manager ${row} [data-enqm-reset]`); await sleep(800);
            t1 = await p.evaluate(() => window.LCNDA_EXT.enqModeles.byKey('parents').edited); assert.strictEqual(t1, false, '↺ remis');
            await toastUndo('origine'); await sleep(300);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_EXT.enqModeles.byKey('parents').name), 'Les parents (ma version)', '↶ ma version revient');
            await M('reset', {key: 'parents'}); await p.evaluate(() => window.LCNDA_EXT.enqModeles.loadStore(true));
            await closeDialogs();
        });

        await t('dupliquer, 🎨 icône, 🙈 cacher (absent du choix), 🗑 supprimer (↶)', async () => {
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.openManager()); await p.waitForSelector('dialog.enqm-manager[open]');
            await p.click('dialog.enqm-manager [data-enqm-dup="m:m_vieux1"]'); await p.waitForSelector('dialog.enqm-editor[open]');
            await p.click('dialog.enqm-editor [data-enqm-save]'); await sleep(900);
            let L = (await api('enquete_modeles', {op: 'list'})).mine; const dup = L.find(x => x.name === 'Copie de « Mon vieux modèle »'); assert.ok(dup, 'dupliqué');
            await p.fill('dialog.enqm-manager [data-enqm-mq]', 'Un soldat de 1914-1918'); await sleep(200);
            await p.click('dialog.enqm-manager [data-enqm-hide="soldat"]'); await sleep(700);
            assert.deepStrictEqual((await api('enquete_modeles', {op: 'list'})).hidden, ['soldat']);
            await closeDialogs(); await openPicker();
            assert.strictEqual(await p.$('.enq-tpl-dialog input[value="soldat"]'), null, '🙈 caché du choix'); await closeDialogs();
            await M('hide', {key: 'soldat', on: 0}); await p.evaluate(() => window.LCNDA_EXT.enqModeles.loadStore(true));
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.openManager()); await p.waitForSelector('dialog.enqm-manager[open]');
            await p.click(`dialog.enqm-manager [data-enqm-del="m:${dup.id}"]`); await sleep(700);
            assert.ok(!(await api('enquete_modeles', {op: 'list'})).mine.some(x => x.id === dup.id), 'supprimé');
            await toastUndo('supprimé');
            assert.ok((await api('enquete_modeles', {op: 'list'})).mine.some(x => x.id === dup.id), '↶ il revient');
            await closeDialogs();
        });

        await t('⤓ exporter / ⤒ importer : sans contenu ni adresse ; fichiers piégés refusés', async () => {
            const text = await p.evaluate(() => { const E = window.LCNDA_EXT.enqModeles; const t = E.byKey('origines'); return JSON.stringify(E.exportData(t)); });
            const j = JSON.parse(text); assert.strictEqual(j.format, 'lcnda-modele-enquete');
            assert.ok(!j.modele.perso.custom.some(c => c.kind === 'priv'), 'pas de bloc privé exporté');
            const id = await p.evaluate(x => window.LCNDA_EXT.enqModeles.importText(x), text); assert.ok(id, 'importé');
            const imp = (await api('enquete_modeles', {op: 'list'})).mine.find(x => x.id === id);
            assert.strictEqual(imp.name, 'Retrouver ses origines / un proche perdu'); assert.ok(imp.perso.custom.find(c => c.kind === 'limits').keep);
            // un fichier avec une adresse, un bloc privé, une personne : tout ça est retiré
            const sneaky = {format: 'lcnda-modele-enquete', v: 1, modele: {name: 'Rien de grave', items: [['link', 'Un site', 'to_explore', 'https://exemple.test/x']], perso: {custom: [{id: 'c_p1', kind: 'priv', title: 'Secret', text: 'mon secret'}, {id: 'c_i1', kind: 'involved', title: 'Personnes', rows: [{id: 'r1', p: {id: ID.marie, n: 'Marie LACOMBE'}, role: 'Témoin'}]}, {id: 'c_g1', kind: 'gallery', title: 'Images', items: [{mid: 3, f: 'acte-lacombe.png'}]}]}}};
            const r = await M('import', {file: JSON.stringify(sneaky)}); assert.ok(r.id, JSON.stringify(r));
            const s = (await api('enquete_modeles', {op: 'list'})).mine.find(x => x.id === r.id);
            assert.strictEqual(s.items[0][3], '', 'adresse retirée'); assert.ok(!JSON.stringify(s).includes('mon secret') && !JSON.stringify(s).includes('LACOMBE'), 'aucun contenu');
            for (const bad of [JSON.stringify({...sneaky, modele: {...sneaky.modele, name: '<script>alert(1)</script>'}}), JSON.stringify({...sneaky, modele: {...sneaky.modele, icon: '<img src=x onerror=alert(1)>'}}),
                JSON.stringify({format: 'autre', modele: {name: 'x'}}), 'pas du json', JSON.stringify({...sneaky, pad: 'x'.repeat(210000)}), JSON.stringify({...sneaky, modele: {...sneaky.modele, use: 'javascript:alert(1)'}})]) {
                const rr = await M('import', {file: bad}); assert.ok(rr.error, 'refusé : ' + bad.slice(0, 60));
            }
            const n = (await api('enquete_modeles', {op: 'list'})).mine.length;
            await p.evaluate(() => window.LCNDA_EXT.enqModeles.importText('{"format":"lcnda-modele-enquete","modele":{"name":"<svg onload=alert(1)>"}}')); await sleep(400);
            assert.strictEqual((await api('enquete_modeles', {op: 'list'})).mine.length, n, 'rien d’ajouté');
            assert.ok(await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].some(x => /refusé/.test(x.textContent))), 'un message clair');
        });

        await t('« Enregistrer comme modèle » depuis une enquête : dans la généalogie, puis une enquête depuis ce modèle', async () => {
            const n0 = (await api('enquete_modeles', {op: 'list'})).mine.length;
            const id = await p.evaluate(() => window.LCNDA_EXT.enqModeles.saveMine({name: 'Mariage en Corrèze', icon: '💍', items: [], perso: {layout: {order: ['question'], hidden: [], widths: {}, folded: [], parent: {}, added: [], v: 2}, statuses: [{k: 'a', n: 'A'}]}}));
            assert.strictEqual((await api('enquete_modeles', {op: 'list'})).mine.length, n0 + 1);
            const nid = await createVia('m:' + id, ID.marie, 'Le mariage de Marie LACOMBE'); made.push(nid);
            assert.ok(await perso(nid), 'la page du modèle');
        });

        /* ═════════ 4. les blocs ═════════ */
        await t('les 12 blocs du lot 7 (+ 📣 Mes annonces) dans une enquête : dessinés, remplis, sans erreur', async () => {
            const custom = await p.evaluate(ks => ks.map(k => { const X = window.LCNDA_EXT.blocsCommuns7; return {id: 'c_' + k, kind: k, title: X.KINDS[k][1], icon: X.KINDS[k][0], ...X.fresh(k)}; }), K7);
            custom.find(c => c.kind === 'fmatri').v = {cls: '1912', num: '1234'};
            const r = await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {layout: {order: ['question', ...custom.map(c => c.id), ...(await p.evaluate(() => window.LCNDA_EXT.enqPerso.BUILTIN.some(b => b[0] === 'annonces')) ? ['annonces'] : [])], hidden: [], widths: {}, folded: [], parent: {}, added: ['annonces'], v: 2}, custom}});
            assert.ok(!r.error, JSON.stringify(r));
            await openInv(ID.inv);
            const b = await blocks();
            for (const k of K7) assert.ok(b.includes('c_' + k), `« ${k} » dessiné`);
            const ps = await perso(ID.inv); assert.deepStrictEqual(ps.custom.map(c => c.kind).sort(), [...K7].sort(), 'gardés par le serveur');
            const ann = await p.evaluate(() => window.LCNDA_EXT.enqPerso.BUILTIN.some(b => b[0] === 'annonces'));
            if (ann) assert.ok(b.includes('annonces'), '📣 Mes annonces (l’autre chantier) se pose aussi');
            // ＋ une démarche toute prête (CNAOP) depuis le menu
            await p.click('[data-enq-cbody="c_demarch"] [data-k7-pre]'); await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
            await p.evaluate(() => { const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop(); [...m.querySelectorAll('.ui-actmenu-i')].find(x => /CNAOP/.test(x.textContent)).click(); }); await sleep(1000);
            assert.ok((await perso(ID.inv)).custom.find(c => c.kind === 'demarch').steps.some(s => s.pre === 'cnaop'));
            // bibliothèque : les 12 sortes proposées
            const lib = await p.evaluate(() => window.LCNDA_EXT.blocsCommuns.libFor('enquete').map(x => x[0]));
            for (const k of K7) assert.ok(lib.includes(k), `« ${k} » dans la bibliothèque de l’enquête`);
        });

        await t('les 12 blocs dans une Fiche', async () => {
            const lib = await p.evaluate(() => window.LCNDA_EXT.blocsCommuns.libFor('fiche').map(x => x[0]));
            for (const k of K7) assert.ok(lib.includes(k), `« ${k} » dans la bibliothèque des Fiches`);
            assert.ok(lib.includes('mail'), '✉️ Courriers dans les Fiches (existait déjà)');
            const kits = await p.evaluate(ks => ks.map(k => { const X = window.LCNDA_EXT.blocsCommuns7; return {id: 'c_' + k, kind: k, title: X.KINDS[k][1], icon: X.KINDS[k][0], ...X.fresh(k)}; }), K7);
            const sh = await post('save_topic_sheet', {title: 'Le moulin de Tulle', subtitle: '', icon: '🏘', color: '', blocks: kits.map((c, i) => ({id: 'b_' + i, type: 'kit', title: '', width: '12', kit: c}))});
            assert.ok(sh.id, JSON.stringify(sh));
            const back = ((await api('topic_sheet', {id: sh.id})).blocks || []).filter(b => b.type === 'kit').map(b => b.kit.kind);
            assert.deepStrictEqual(back.sort(), [...K7].sort(), 'gardés dans la Fiche');
            await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, Number(sh.id)); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000}); await sleep(800);
            for (const k of K7) assert.ok(await p.$(`#workspace [data-enq-cbody="c_${k}"]`), `« ${k} » dessiné dans la Fiche`);
        });

        await t('la page d’une personne : les blocs du lot 7 dans ⭐ Mes blocs (modèles pour Personnes)', async () => {
            const ms = await p.evaluate(() => window.LCNDA_EXT.blocModels.MODELS.filter(m => /^k7_/.test(m.id)).map(m => ({id: m.id, t: m.targets, f: (m.fields || []).length, fam: m.family, ok: window.LCNDA_EXT.blocModels.FAMILIES ? true : true})));
            assert.strictEqual(ms.length, 7, '7 modèles');
            assert.ok(ms.every(m => m.t.join() === 'person' && m.f >= 3), JSON.stringify(ms)); // dans Enquêtes et Fiches, ce sont des blocs de la bibliothèque
            await closeDialogs(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000}); await sleep(300);
            await p.click('#workspace [data-h-be-new]'); await p.waitForSelector('dialog[open] [name="be-target"]'); await sleep(200);
            for (const k of ['enquete', 'fiche']) { const el = await p.$(`dialog[open] [name="be-target"][value="${k}"]`); if (await el.isChecked()) await el.click(); await sleep(200); }
            const el = await p.$('dialog[open] [name="be-target"][value="person"]'); if (!(await el.isChecked())) await el.click(); await sleep(200);
            await p.$eval('dialog[open] [data-model-id="k7_fmatri"]', b => { b.closest('details')?.setAttribute('open', ''); b.click(); });
            await p.waitForSelector('#workspace [data-be-save]', {timeout: 15000}); await sleep(250);
            await p.fill('#workspace [data-bd=name]', 'Matricule de Jean DURAND'); await p.dispatchEvent('#workspace [data-bd=name]', 'input');
            await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000}); await sleep(300);
            const d = (await api('custom_blocks_defs')).blocks.find(x => x.name === 'Matricule de Jean DURAND'); assert.ok(d && (d.fields || []).length >= 5, 'bloc enregistré pour les Personnes');
        });

        await t('blocs changés : ❓ pourquoi rien, 🔒 texte verrouillé, 🤝 contenu prêt « Préparer une rencontre »', async () => {
            // ❓ Recherches sans résultat
            let r = await post('enquetes_plus', {op: 'save_negative', investigation_id: ID.inv, repository: 'AD de la Corrèze', cote: '3 E 145/2', year_from: 1850, year_to: 1860, why: 'gap'});
            assert.ok(!r.error, JSON.stringify(r));
            const negs = (await api('enquetes_plus', {op: 'detail', id: ID.inv})).negatives; assert.strictEqual(negs[0].why, 'gap');
            r = await post('enquetes_plus', {op: 'save_negative', investigation_id: ID.inv, repository: 'AD', cote: 'X', why: 'pirate'}); assert.ok(!r.error);
            assert.ok((await api('enquetes_plus', {op: 'detail', id: ID.inv})).negatives.every(n => ['gap', ''].includes(n.why)), 'pourquoi : valeurs connues seulement');
            // 📌 / ➕ texte verrouillé ; 🤝 liste prête
            const ps = await perso(ID.inv);
            ps.custom.push({id: 'c_pin', kind: 'pin', title: 'À retenir', icon: '📌', text: 'Ne pas confondre les deux Jean DURAND.'}, {id: 'c_more', kind: 'more', title: 'En savoir plus', icon: '➕', text: 'Le registre a brûlé en 1871.', sum: 'Le registre'}, {id: 'c_meet', kind: 'list', title: 'Préparer une rencontre', icon: '🤝', items: []});
            ps.layout.order.push('c_pin', 'c_more', 'c_meet');
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: ps});
            await openInv(ID.inv);
            await p.click('[data-enq-cbody="c_pin"] [data-enq-k7-lock]'); await sleep(1000);
            assert.strictEqual((await perso(ID.inv)).custom.find(c => c.id === 'c_pin').lock, true, '📌 verrouillé, gardé');
            assert.strictEqual(await p.$('[data-enq-cbody="c_pin"] [data-enq-k5-pin-edit]'), null, '✎ caché quand c’est verrouillé');
            await p.click('[data-enq-cbody="c_more"] [data-enq-k7-lock]'); await sleep(1000);
            assert.strictEqual((await perso(ID.inv)).custom.find(c => c.id === 'c_more').lock, true, '➕ verrouillé');
            await p.click('[data-enq-cbody="c_meet"] [data-k7-ready="meet"]'); await sleep(1000);
            assert.ok((await perso(ID.inv)).custom.find(c => c.id === 'c_meet').items.length >= 5, '🤝 la liste prête');
            // le préréglage de la bibliothèque
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_EXT.blocsCommuns7.readyItems('meet').length >= 5), true);
        });

        /* ═════════ 5. consultation, invités ═════════ */
        await t('consultation : lecture seule, le choix et le gestionnaire sans action, aucune enquête confidentielle ne fuit', async () => {
            php(`kiosk_enter(['password' => 'kiosque-1234']);`);
            try {
                const list = await api('investigations', {status: 'all'});
                assert.ok(!list.investigations.some(i => i.id === orig), 'absente de la liste');
                const d = await api('investigation', {id: orig}); assert.ok(d.error, 'détail refusé');
                const pl = await api('enquetes_plus', {op: 'detail', id: orig}); assert.ok(pl.error, 'page refusée');
                const pe = await api('person', {id: ID.louise}); assert.ok(!JSON.stringify(pe).includes('Les origines de Louise'), 'absente de la fiche de la personne');
                const ml = await api('enquete_modeles', {op: 'list'}); assert.deepStrictEqual(ml.mine, [], 'pas de modèles à moi en consultation');
                const w = await M('save_mine', {tpl: {name: 'x'}}); assert.ok(w.error, 'aucune écriture');
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await p.evaluate(() => window.LCNDA_EXT.enqModeles.openPicker()); await sleep(400);
                assert.strictEqual(await p.$('.enq-tpl-dialog[open]'), null, 'pas de nouvelle enquête');
                await p.evaluate(() => window.LCNDA_EXT.enqModeles.openManager()); await p.waitForSelector('dialog.enqm-manager[open]');
                assert.strictEqual(await p.$('dialog.enqm-manager [data-enqm-new], dialog.enqm-manager [data-enqm-edit], dialog.enqm-manager [data-enqm-del]'), null, 'gestionnaire sans action');
                await closeDialogs();
            } finally { php(`@unlink(kiosk_path());`); await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar(); }); }
            const back = await api('investigations', {status: 'all'}); assert.ok(back.investigations.some(i => i.id === orig && i.enq_conf), 'de retour pour le propriétaire, marquée 🔐');
        });

        await t('une enquête de la page à la carte en 390 px sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 860}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            for (const id of [orig, ID.inv]) {
                await openInv(id); await sleep(400);
                const r = await p.evaluate(() => ({page: document.documentElement.scrollWidth, vw: window.innerWidth}));
                assert.ok(r.page <= r.vw + 2, `${id} : pas de défilement horizontal ${JSON.stringify(r)}`);
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        for (const id of made) await post('delete_investigation', {id});
        assert.deepStrictEqual(errs, [], 'erreurs JS : ' + errs.join(' | '));
        console.log('✓ aucune erreur JS ni dialogue du navigateur');
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
