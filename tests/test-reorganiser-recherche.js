#!/usr/bin/env node
/* 🔍 Chercher dans les listes à ranger (assets/js/app-reorder-search.js, UI.reorderSearch ; docs/UI.md « Chercher dans une liste à ranger »).
 *  1. Sans navigateur : la logique (accents, plusieurs mots, surlignage, états, ligne gardée), jamais l'ordre ; chargement ; textes traduits.
 *  2. Navigateur : les pages de l'app et des Réglages, et chaque fenêtre ouverte par « Réorganiser / Réordonner / Organiser / Ranger / Colonnes… » :
 *     une liste de 8 éléments ou plus a sa case ; une recherche la réduit, ne déplace rien et n'enregistre rien ; effacer remet tout ;
 *     une seule barre de défilement, titre et bas en vue. Puis, en détail, « Réorganiser cette barre » (Carte) : noms clairs et clés gardées
 *     inchangées, nom près de l'icône, masquer une ligne trouvée (gardé après rechargement), ↑ pendant une recherche (ordre complet),
 *     glisser en pause, Échap en deux temps, états ; un réglage redessiné garde le texte ; 390 px, sombre ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE.
 *   node tests/test-reorganiser-recherche.js        (LCNDA_SHOTS=dossier : deux images de la fenêtre) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/** les formes de listes que la visite doit rencontrer (≥ 8 éléments, base presque vide) */
const MUST = ['colonne', 'reordonner', 'ordre', 'panneau', 'tableau', 'reglages', 'palette', 'outils', 'disposition', 'especes', 'animal', 'types', 'adn', 'fonds', 'parties', 'fiche', 'champs', 'raccourcis'];

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const L = require('../assets/js/app-reorder-search.js');
    await t('la recherche : sans accents ni majuscules, plusieurs mots dans n’importe quel ordre', () => {
        assert.ok(L.match('evenement', 'Nombre d’Événements'));
        assert.ok(L.match('ICI parcelle', 'Parcelles du cadastre · Parcelle ici'));
        assert.ok(!L.match('parcelle rivière', 'Parcelle ici'));
        assert.ok(L.match('', 'tout')); assert.ok(L.match('   ', 'tout'));
        assert.ok(L.match('groupe nom', 'Nom', 'Groupe'), 'le groupe compte aussi');
    });
    await t('le surlignage : la place dans le texte d’origine, accents et signes composés compris', () => {
        const cut = (s, q) => L.spans(s, q).map(([a, b]) => s.slice(a, b));
        assert.deepStrictEqual(cut('Événements à l’église', 'eve egl'), ['Évé', 'égl']);
        assert.deepStrictEqual(cut('e\u0301te\u0301', 'ete'), ['e\u0301te\u0301']);
        assert.deepStrictEqual(cut('🗺️ Carte', 'carte'), ['Carte']);
        assert.deepStrictEqual(cut('banane', 'ana nan'), ['anan'], 'morceaux qui se touchent : un seul');
        assert.deepStrictEqual(L.spans('abc', ''), []);
    });
    await t('le tri des lignes : état et texte ; une ligne changée reste ; l’ordre n’est jamais touché', () => {
        const rows = [{text: 'Export', state: 'shown'}, {text: 'Exporter tout', state: 'hidden'}, {text: 'Aide', state: 'menu', kept: true}, {text: 'Autre', state: 'shown'}], copy = JSON.stringify(rows);
        assert.deepStrictEqual(L.filterRows(rows, {q: 'export', st: ''}), [true, true, true, false]);
        assert.deepStrictEqual(L.filterRows(rows, {q: 'export', st: 'hidden'}), [false, true, true, false]);
        assert.deepStrictEqual(L.filterRows(rows, {}), [true, true, true, true]);
        assert.strictEqual(JSON.stringify(rows), copy);
        assert.strictEqual(L.MIN, 8);
    });
    await t('chargée, traduite (8 langues), jamais de dialogue du navigateur ni de réglage écrit', () => {
        const idx = read('index.php'), src = read('assets/js/app-reorder-search.js');
        assert.ok(idx.includes('assets/css/reorder-search.css?v=') && idx.indexOf('assets/js/app-reorder-search.js?v=') > idx.indexOf('assets/js/app-ui.js?v='));
        assert.ok(!/localStorage|\bconfirm\(|\balert\(|\bprompt\(|innerHTML = .*onclick/.test(src));
        const tsv = read('assets/i18n/src/reorganiser-recherche.tsv').split('\n').filter(Boolean);
        assert.ok(tsv.every(l => l.split(' ¦ ').length === 8));
        const en = JSON.parse(read('assets/i18n/en.json'));
        [...src.matchAll(/\bT\('([^']+)'/g)].forEach(m => assert.ok(en[m[1]] !== undefined, 'à traduire : ' + m[1]));
    });

    /* ═════════ 2. navigateur ═════════ */
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    let phpPath = null, phpRuntimeArgs = null;
    try { const ps = require('../electron/php-server.js'); phpPath = ps.findPhp([ps.devBundledPhp()]); phpRuntimeArgs = ps.phpRuntimeArgs; } catch (_) { phpPath = null; }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(fails ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rs-')); fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Marie','LACOMBE','female','deceased')");
$fiche = save_topic_sheet($pdo, ['title' => 'Les MAZAUD de Tulle', 'icon' => '📒', 'blocks' => [['type' => 'text', 'title' => 'En bref', 'text' => 'Les MAZAUD.']]])['id'];
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(1,?,'open')")->execute(['Le mariage de Pierre MAZAUD']); $inv = (int) $pdo->lastInsertId();
echo json_encode(['fiche' => $fiche, 'inv' => $inv]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/fiche/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch(), errs = [];
    const READY = () => window.LCNDA_APP?.state?.csrf && window.LCNDA_UI?.reorderSearch && window.LCNDA_UI?.bars && window.LCNDA_EXT?.fiches?.render;
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}}), p = await ctx.newPage(); p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(90000);
        p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        const load = async () => { await p.goto(base, {waitUntil: 'domcontentloaded'}); await p.waitForFunction(READY, null, {timeout: 90000}); await sleep(800); };
        await load();

        /** toutes les listes connues à l'écran : la case est là s'il le faut ; une recherche réduit, ne déplace rien, n'enregistre rien ; effacer remet tout */
        const check = () => p.evaluate(async () => {
            const UI = window.LCNDA_UI, S = UI.reorderSearch, wait = ms => new Promise(r => setTimeout(r, ms)), out = [], bad = [];
            S.scan(); await wait(30);
            const taken = [], dump = () => JSON.stringify(Object.entries({...localStorage}).filter(([k]) => /^(genealogie|lcnda)-/.test(k) && !/vus|recent|organiser|perf|last|seen|hash/.test(k)).sort());
            for (const rule of S.RULES) for (const list of document.querySelectorAll(rule.root)) {
                if (!list.isConnected || !list.getClientRects().length || list.closest('[data-rs-off]') || taken.some(x => x.contains(list) || list.contains(x))) continue; taken.push(list);
                const rows = [...list.querySelectorAll(rule.row)].filter(r => !r.hidden), d = list.closest('dialog'), where = `${rule.id} · ${(d ? d.querySelector('h2')?.textContent : list.id || list.className) || '?'}`.slice(0, 70), c = S.of(list);
                if (rows.length < 8) { if (c && !c.bar.hidden) bad.push(where + ' : case pour ' + rows.length); continue; }
                out.push({id: rule.id, where, n: rows.length});
                if (!c || c.bar.hidden || !c.input.getClientRects().length) { bad.push(where + ' : pas de case (' + rows.length + ')'); continue; }
                const nVis = () => rows.filter(r => r.getClientRects().length).length, order0 = rows.slice(), before = nVis(), saved = dump();
                const mid = rows[Math.floor(rows.length / 2)], words = (mid.querySelector('b, strong, label, span:not([aria-hidden], .order-grip, .order-number)')?.textContent || mid.textContent).replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(w => w.length > 2).slice(0, 3).reverse().join(' ');
                const inputVal = [...mid.querySelectorAll('input[type="text"], input:not([type])')].map(i => i.value).find(Boolean), q = words || inputVal || '';
                if (q) { c.set({q: q.toLocaleUpperCase('fr')}); const n = nVis();
                    if (!mid.getClientRects().length && before === rows.length) bad.push(`${where} : « ${q} » ne trouve pas sa ligne`);
                    if (!n || n > before) bad.push(`${where} : ${n} lignes sur ${before} pour « ${q} »`); }
                c.set({q: 'zzqx introuvable'}); if (nVis()) bad.push(where + ' : des lignes restent'); if (c.empty.hidden) bad.push(where + ' : pas de phrase « Rien ne correspond »');
                c.clear(); await wait(20);
                if (nVis() !== before) bad.push(`${where} : effacer ne remet pas tout (${nVis()} / ${before})`);
                const now = [...list.querySelectorAll(rule.row)].filter(r => !r.hidden); if (now.length !== order0.length || now.some((r, i) => r !== order0[i])) bad.push(where + ' : ordre changé');
                if (dump() !== saved) bad.push(where + ' : un réglage a été enregistré');
                if (c.bar.scrollWidth > c.bar.clientWidth + 1) { const R = c.bar.getBoundingClientRect().right; bad.push(`${where} : la case dépasse (${c.bar.scrollWidth} / ${c.bar.clientWidth} : ${[...c.bar.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > R + 1).map(e => e.className || e.tagName).join(' ; ').slice(0, 120)})`); }
            }
            document.querySelectorAll('dialog.rs-win[open]').forEach(d => {
                const inner = [d, ...d.querySelectorAll('*')].filter(e => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 40 && !e.matches('textarea, select'); });
                const nested = inner.filter(e => inner.some(x => x !== e && x.contains(e))), h = d.querySelector('h2')?.textContent;
                if (nested.length) bad.push(`${h} : ${nested.length + 1} barres de défilement (${nested.map(e => e.className || e.tagName).join(' ; ').slice(0, 80)})`);
                const vh = innerHeight, head = d.querySelector('.modal-head'), foot = d.querySelector('.modal-actions'); d.scrollTop = 200;
                [head, foot].forEach(e => { if (!e || !e.getClientRects().length || getComputedStyle(e).position !== 'sticky') return; const r = e.getBoundingClientRect(); if (r.top < -1 || r.bottom > vh + 1) bad.push(`${h} : ${e.className} hors de vue`); }); d.scrollTop = 0;
            });
            return {out, bad};
        });
        const RE = /Réorganiser|Réordonner|Organiser|Ranger|Personnaliser|Colonnes|Boutons de l/.source;
        const found = new Map(), bad = new Set(), tried = new Set();
        const note = (r, at) => { r.out.forEach(x => { if (!found.has(x.where)) found.set(x.where, {...x, at}); }); r.bad.forEach(x => { const m = `${at} → ${x}`; if (!bad.has(m)) console.log('  ! ' + m); bad.add(m); }); };
        const closeAll = () => p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('.ui-actmenu').forEach(m => m.remove()); });
        const visit = async at => {
            note(await check(), at);
            const list = await p.evaluate(re => { const RX = new RegExp(re); document.querySelectorAll('[data-t-op]').forEach(x => x.removeAttribute('data-t-op'));
                return [...document.querySelectorAll('#workspace button, #sidebar-content button, .sidebar button')].filter(b => !b.closest('.rs-bar') && RX.test(`${b.textContent} ${b.title} ${b.getAttribute('aria-label') || ''}`)).map((b, i) => { b.dataset.tOp = i;
                    return [b.id, ...[...b.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-t-op').map(a => a.name), b.closest('[data-bar-key]')?.dataset.barKey || '', (b.textContent.trim() || b.title).slice(0, 40)].join('|'); }); }, RE);
            for (let i = 0; i < list.length; i++) { if (tried.has(list[i])) continue; tried.add(list[i]);
                await p.evaluate(k => document.querySelector(`[data-t-op="${k}"]`)?.click(), i); await sleep(350);
                if (await p.evaluate(() => !!document.querySelector('dialog[open]'))) note(await check(), `${at} › ${list[i].split('|').pop()}`);
                await closeAll(); await sleep(60); }
        };
        await t('chaque page et chaque fenêtre à ranger : case dès 8 éléments, recherche, rien d’enregistré, une seule barre de défilement', async () => {
            const mods = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-module]')].map(b => b.dataset.module))]);
            for (const m of mods) { await p.evaluate(x => window.LCNDA_APP.setModule(x), m).catch(() => {}); await sleep(700); await visit(m).catch(e => bad.add(`${m} : ${e.message.split('\n')[0]}`)); }
            await p.evaluate(id => { window.LCNDA_APP.state.ficheId = id; window.LCNDA_APP.setModule('fiches'); }, ID.fiche); await sleep(1000); await visit('une fiche');
            const tabs = await p.evaluate(() => [...new Set([...(window.LCNDA_APP.orderedMaintenanceTabs?.() || []).map(x => x[0]), ...Object.keys(window.LCNDA_EXT.maintenance || {})])]);
            assert.ok(tabs.length > 20, 'les pages des Réglages');
            for (const m of tabs) { await p.evaluate(x => { const A = window.LCNDA_APP; A.state.maintenanceTab = x; return A.setModule('maintenance'); }, m).catch(() => {}); await sleep(400); await visit('Réglages : ' + m).catch(e => bad.add(`${m} : ${e.message.split('\n')[0]}`)); }
            // ce qui ne s'ouvre pas par un bouton de ces pages : la fiche d'une personne et ses éditeurs, les sortes de champs, un menu ⋯, « Aller vers », les raccourcis
            await p.evaluate(async () => { const A = window.LCNDA_APP; A.state.currentPersonId = 1; await A.setModule('personnes'); await A.selectPerson(1, false); }); await sleep(1500); await visit('une personne');
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'design_sheets'; return A.setModule('maintenance'); }); await p.waitForSelector('.fsed-list'); await sleep(500); await visit('Réglages : éditeur des fiches');
            for (const [name, fn] of [
                ['Champs → Ranger', () => window.LCNDA_FIELDS.openRanger()],
                ['un menu ⋯', () => window.LCNDA_UI.menus.open('t:essai', Array.from({length: 12}, (_, i) => ({key: 'l:e' + i, g: i > 6 ? 1 : 0, label: 'Action numéro ' + 'abcdefghijkl'[i].repeat(3), icon: i ? '✎' : '', danger: false})), 'Essai')],
                ['Aller vers', () => window.LCNDA_UI.allerVers.openDialog({key: 'listes', kind: 'listes'})],
                ['Raccourcis', () => { const d = document.createElement('dialog'); d.className = 'modal'; d.innerHTML = '<div class="modal-head"><h2>Raccourcis</h2></div>' + window.LCNDA_EXT.shortcuts.editorHtml({links: Array.from({length: 10}, (_, i) => ({id: 'l_essai' + i, target: 'module:carte', label: 'Raccourci ' + 'abcdefghij'[i].repeat(3)}))}); document.body.appendChild(d); d.showModal(); }],
            ]) { await closeAll(); try { await p.evaluate(fn); await sleep(600); note(await check(), name); } catch (e) { bad.add(`${name} : ${e.message.split('\n')[0]}`); } }
            await closeAll();
            console.log(`  ${found.size} listes de 8 éléments ou plus :`); [...found.values()].forEach(x => console.log(`    ${x.n} · ${x.where}  (${x.at})`));
            assert.deepStrictEqual([...bad], []);
            const ids = new Set([...found.values()].map(x => x.id)); for (const id of MUST) assert.ok(ids.has(id), 'pas rencontrée : ' + id);
        });

        /* ── « Réorganiser cette barre » de la Carte, en détail ── */
        const DLG = 'dialog.bar-cfg-dlg[open]', Q = `${DLG} .bar-cfg-main [data-rs-q]`;
        const openBar = async () => { await closeAll(); await p.evaluate(() => window.LCNDA_APP.setModule('carte')); await p.waitForSelector('.map-layout .tool-strip[data-bar-key] [data-bar-item]', {state: 'attached', timeout: 30000}); await sleep(1500);
            await p.evaluate(() => window.LCNDA_UI.bars.open(document.querySelector('.map-layout .tool-strip'))); await p.waitForSelector(Q); await sleep(500); };
        const rows = () => p.$$eval(`${DLG} [data-bar-list] > .order-row`, rs => rs.map(r => ({k: r.dataset.orderKey, n: r.querySelector('.order-number').textContent, st: r.querySelector('[data-hh-st].is-active').dataset.hhSt, name: r.querySelector('b').textContent.trim(), ico: r.querySelector('.lc-hh-ico').textContent.trim(), vis: r.getClientRects().length > 0})));
        const shown = async () => (await rows()).filter(r => r.vis);
        const type = async s => { await p.fill(Q, s); await sleep(250); };
        const saved = () => p.evaluate(() => { const o = JSON.parse(localStorage.getItem('genealogie-barres') || '{}'); return o[document.querySelector('.map-layout .tool-strip').dataset.barKey] || null; });
        await t('Carte : des noms clairs, jamais « • », le nom près de l’icône ; les clés gardées ne changent pas', async () => {
            await openBar(); const R = await rows();
            assert.ok(R.length >= 8, String(R.length));
            for (const r of R) { assert.ok(r.name && !/[•▾]/.test(r.name + r.ico) && !/^\d/.test(r.name), JSON.stringify(r)); }
            assert.ok(R.some(r => r.name === 'Parcelles du cadastre et « Parcelle ici »' && r.k === '.cad-ctl'), JSON.stringify(R.map(r => r.k + '=' + r.name)));
            assert.ok(R.some(r => r.name === 'Outils de la carte et mes couches' && r.k === '.cpo-ctl'));
            assert.ok(R.some(r => r.name === 'Nombre de points sur la carte' && r.k === 't:evt'));
            const keys = await p.evaluate(() => { const src = document.querySelector('.map-layout .tool-strip'), mk = strip => { const c = src.cloneNode(true); c.querySelectorAll('*').forEach(e => { ['barItem', 'barN', 'barDef', 'barLabel'].forEach(k => delete e.dataset[k]); if (strip) e.removeAttribute('data-bar-name'); }); c.querySelector(':scope > details.ui-ph-more')?.remove(); c.removeAttribute('data-bar-key'); document.body.appendChild(c); window.LCNDA_UI.bars.tool(c, 'essai:' + strip, {tool: true}); const ks = [...c.querySelectorAll('[data-bar-item]')].map(e => e.dataset.barItem); c.remove(); return ks; }; return [mk(false), mk(true)]; });
            assert.ok(keys[0].length > 5); assert.deepStrictEqual(keys[0], keys[1], 'avec ou sans data-bar-name : les mêmes clés');
            const gaps = await p.$$eval(`${DLG} [data-bar-list] > .order-row`, rs => rs.map(r => { const g = document.createRange(); g.selectNodeContents(r.querySelector('b')); return Math.round(g.getBoundingClientRect().left - r.querySelector('.order-number').getBoundingClientRect().right); }));
            assert.ok(gaps.every(g => g >= 0 && g <= 60), 'numéro, icône, nom côte à côte : ' + gaps.join(','));
        });
        let first = [];
        await t('chercher, puis masquer la ligne trouvée : elle reste là, c’est gardé, et toujours vrai après rechargement', async () => {
            first = await rows(); await type('ICI parcélle'); let v = await shown();
            assert.deepStrictEqual(v.map(r => r.k), ['.cad-ctl']);
            assert.strictEqual(await p.textContent(`${DLG} .bar-cfg-main .rs-count`), `1 sur ${first.length}`);
            assert.strictEqual(v[0].n, first.find(r => r.k === '.cad-ctl').n, 'le numéro : la vraie place');
            assert.strictEqual(await saved(), null, 'chercher n’enregistre rien');
            await p.click(`${DLG} [data-order-key=".cad-ctl"] [data-hh-st="hidden"]`); await sleep(500);
            assert.strictEqual((await saved()).st['.cad-ctl'], 'hidden');
            assert.deepStrictEqual((await shown()).map(r => r.k), ['.cad-ctl']); assert.strictEqual(await p.inputValue(Q), 'ICI parcélle');
            await type(''); assert.deepStrictEqual((await rows()).map(r => [r.k, r.vis]), first.map(r => [r.k, true]), 'tout est revenu, dans le même ordre');
            await load(); await openBar(); assert.strictEqual((await rows()).find(r => r.k === '.cad-ctl').st, 'hidden');
            assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('.map-layout .cad-ctl')).display), 'none', 'et vraiment caché dans la barre');
        });
        await t('Tous / Affichés / Dans ⋯ / Masqués : leurs nombres ; une ligne remise reste jusqu’au prochain choix', async () => {
            assert.match(await p.textContent(`${DLG} .bar-cfg-main [data-rs-st="hidden"]`), /Masqués\s*1$/);
            await p.click(`${DLG} .bar-cfg-main [data-rs-st="hidden"]`); await sleep(150);
            assert.deepStrictEqual((await shown()).map(r => r.k), ['.cad-ctl']);
            await p.click(`${DLG} [data-order-key=".cad-ctl"] [data-hh-st="button"]`); await sleep(400);
            assert.deepStrictEqual((await shown()).map(r => r.k), ['.cad-ctl'], 'toujours là');
            await p.click(`${DLG} .bar-cfg-main [data-rs-st=""]`); await sleep(150); assert.strictEqual((await shown()).length, first.length);
        });
        await t('↑ pendant une recherche : un cran dans l’ordre complet, le numéro suit ; Alt + ↓ sur ⠿ le remet ; glisser est en pause', async () => {
            const b4 = (await rows()).map(r => r.k), i = b4.indexOf('.cpo-ctl'); assert.ok(i > 0);
            await type('mes couches'); assert.deepStrictEqual((await shown()).map(r => r.k), ['.cpo-ctl']);
            assert.ok(await p.isVisible(`${DLG} .bar-cfg-main .rs-note`), 'la phrase « Glisser est en pause »');
            assert.strictEqual(await p.evaluate(d => { const g = document.querySelector(`${d} [data-order-key=".cpo-ctl"] .order-grip`); return getComputedStyle(g).cursor; }, DLG), 'not-allowed');
            await p.click(`${DLG} [data-order-key=".cpo-ctl"] [data-hh-move="-1"]`); await sleep(400);
            const want = b4.slice(); [want[i - 1], want[i]] = [want[i], want[i - 1]];
            const r1 = await rows(); assert.deepStrictEqual(r1.map(r => r.k), want); assert.deepStrictEqual((await saved()).order.slice(0, want.length), want);
            assert.strictEqual(r1[i - 1].n, String(i).padStart(2, '0')); assert.strictEqual((await shown()).length, 1);
            await p.focus(`${DLG} [data-order-key=".cpo-ctl"] .order-grip`); await p.keyboard.press('Alt+ArrowDown'); await sleep(600);
            assert.deepStrictEqual((await rows()).map(r => r.k), b4);
            const box = await p.locator(`${DLG} [data-order-key=".cpo-ctl"] .order-grip`).boundingBox(); await p.mouse.move(box.x + 5, box.y + 5); await p.mouse.down(); await p.mouse.move(box.x + 5, box.y + 90, {steps: 5}); await p.mouse.up(); await sleep(300);
            assert.deepStrictEqual((await rows()).map(r => r.k), b4, 'glisser ne range rien');
        });
        await t('Échap : d’abord la recherche, ensuite la fenêtre ; Entrée ne ferme rien ; × efface ; rien trouvé : « Vider la recherche »', async () => {
            await p.focus(Q); await p.keyboard.press('Enter'); await sleep(150); assert.ok(await p.isVisible(DLG));
            await p.keyboard.press('Escape'); await sleep(200); assert.ok(await p.isVisible(DLG)); assert.strictEqual(await p.inputValue(Q), ''); assert.strictEqual((await shown()).length, first.length);
            await type('zzz'); assert.ok(await p.isVisible(`${DLG} .bar-cfg-main .rs-empty`)); await p.click(`${DLG} .bar-cfg-main .rs-empty [data-rs-clear]`); await sleep(200); assert.strictEqual((await shown()).length, first.length);
            await type('carte'); await p.click(`${DLG} .bar-cfg-main .ui-search-clear`); await sleep(250); assert.strictEqual((await shown()).length, first.length);
            await p.focus(Q); await p.keyboard.press('Escape'); await sleep(300); assert.ok(!(await p.isVisible(DLG)), 'vide : la fenêtre se ferme');
        });
        await t('une barre de défilement, titre, case et bas en vue quand on descend', async () => {
            await p.setViewportSize({width: 1280, height: 560}); await openBar();
            await p.evaluate(d => { document.querySelector(d).scrollTop = 260; }, DLG); await sleep(150);
            const g = await p.evaluate(d => { const D = document.querySelector(d), r = s => { const x = D.querySelector(s).getBoundingClientRect(); return [x.top, x.bottom]; }; return {dlg: [D.getBoundingClientRect().top, D.getBoundingClientRect().bottom], scr: D.scrollTop, body: getComputedStyle(D.querySelector('.h-dialog-body')).overflowY, head: r('.modal-head'), bar: r('.bar-cfg-main .rs-bar'), foot: r('.modal-actions')}; }, DLG);
            assert.ok(g.scr > 100, JSON.stringify(g)); assert.strictEqual(g.body, 'visible');
            assert.ok(g.head[0] >= g.dlg[0] - 1 && g.foot[1] <= g.dlg[1] + 1 && Math.abs(g.bar[0] - g.head[1]) <= 2, JSON.stringify(g));
        });
        await t('une page de réglages redessinée garde le texte cherché et le curseur', async () => {
            await closeAll(); await p.setViewportSize({width: 1280, height: 900});
            const r = await p.evaluate(async () => { const box = document.createElement('div'); document.getElementById('workspace').appendChild(box); const wait = ms => new Promise(r => setTimeout(r, ms));
                const draw = () => { box.innerHTML = `<div class="order-list" id="essai-rs">${Array.from({length: 12}, (_, i) => `<div class="order-row" data-order-key="k${i}"><b>Ligne ${i} ${i % 5 ? '' : 'été'}</b><input type="checkbox" checked></div>`).join('')}</div>`; };
                const vis = () => [...box.querySelectorAll('.order-row')].filter(x => x.getClientRects().length).map(x => x.dataset.orderKey);
                draw(); await wait(120); const inp = box.querySelector('[data-rs-q]'); inp.focus(); inp.value = 'ete'; inp.dispatchEvent(new Event('input', {bubbles: true})); await wait(150); const a = vis(); draw(); await wait(150);
                const n = box.querySelector('[data-rs-q]'), out = {a, b: vis(), val: n?.value, focus: document.activeElement === n, neuf: n !== inp}; box.remove(); return out; });
            assert.deepStrictEqual(r, {a: ['k0', 'k5', 'k10'], b: ['k0', 'k5', 'k10'], val: 'ete', focus: true, neuf: true});
        });
        const shots = process.env.LCNDA_SHOTS;
        if (shots) { await p.evaluate(() => localStorage.removeItem('genealogie-barres')); await openBar(); await type('car'); await p.screenshot({path: path.join(shots, 'barre-1280-clair.png')}); await type(''); await p.screenshot({path: path.join(shots, 'barre-1280-tout.png')}); }
        await t('390 px, sombre : rien ne dépasse, la case ne prend pas le curseur toute seule', async () => {
            await closeAll(); await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await openBar();
            const g = await p.evaluate(d => { const D = document.querySelector(d), b = D.querySelector('.rs-bar'); return {doc: document.documentElement.scrollWidth - innerWidth, dlg: D.scrollWidth - D.clientWidth, right: b.getBoundingClientRect().right - innerWidth, over: [...b.querySelectorAll('button')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent), focus: !!document.activeElement.closest?.('.rs-bar'), bg: getComputedStyle(b).backgroundColor}; }, DLG);
            assert.ok(g.doc <= 0 && g.dlg <= 0 && g.right <= 0, JSON.stringify(g)); assert.deepStrictEqual(g.over, []); assert.ok(!g.focus, 'pas de curseur tout seul');
            assert.ok(g.bg.match(/\d+/g).slice(0, 3).every(x => Number(x) < 70), g.bg);
            if (shots) { await type('car'); await p.screenshot({path: path.join(shots, 'barre-390-sombre.png')}); }
        });
        await t('aucune erreur JavaScript', () => assert.deepStrictEqual([...new Set(errs)], []));
    } finally { await browser.close().catch(() => {}); proc.kill(); await sleep(200); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'Tout est bon.'); process.exit(fails ? 1 : 0);
})();
