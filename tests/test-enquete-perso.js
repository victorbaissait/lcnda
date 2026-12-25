#!/usr/bin/env node
/* 🧩 La page d'une enquête à la carte (assets/js/heritage-enquete-perso.js, lib/enquetes_plus.php : perso, set_text, item_fields, cotes, doc_to_source).
 *  Blocs rangés, cachés, plus larges, pliés : gardés après rechargement ; un cadre à toi (budget avec le total) ; le rangement par défaut
 *  pour une nouvelle enquête ; les boutons du haut ; l'apparence ; Documents disponibles (lien « ↗ Nom du site » sans utm_, états, filtres,
 *  → piste, → source) ; Ce que je sais (gras, @mention) ; cotes retrouvées ; états à soi → colonnes ; champs d'une piste + rappel en retard ;
 *  frise, carte, tableau ; avancement ; mes modèles ; le rapport avec les blocs choisis ; consultation ; 1440 / 390 / sombre sans erreur.
 *   node tests/test-enquete-perso.js */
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
const t = async (name, fn) => { if (process.env.ENQ_ONLY && !new RegExp(process.env.ENQ_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-enqp-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    fs.writeFileSync(path.join(tmp, 'media', 'acte.png'), png);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $g]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male')];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO sources(title,text) VALUES('Registre paroissial de Tulle (3 E 123)','')"); $ids['source'] = (int) $pdo->lastInsertId();
$docs = "Acte de mariage https://www.geneanet.org/fonds/individus/?nom=MAZAUD&utm_source=news&utm_medium=mail&fbclid=XYZ\nCensus 1866 : 4 M 56\nLettre du curé";
$pdo->prepare("INSERT INTO investigations(person_id,title,question,known_facts,documents,status) VALUES(?,?,?,?,?,'open')")->execute([$ids['pierre'], 'Le mariage de Pierre MAZAUD', 'Où Pierre s’est-il marié ? Voir 3 E 123 et GR 1 K 205.', 'Il est **né** à Tulle.', $docs]); $inv = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['marie'], 'La naissance de Marie LACOMBE']); $inv2 = (int) $pdo->lastInsertId();
for ($i = 1; $i <= 6; $i++) { $pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status,created_at) VALUES(?,?,?,?,?)")->execute([$inv, $i % 2 ? 'source' : 'lead', "Registre de Tulle n° $i", $i <= 2 ? 'to_explore' : ($i <= 4 ? 'explored' : 'closed'), "2025-0$i-10 10:00:00"]); }
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Acte de mariage','acte.png','image')")->execute(); $mid = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_media(investigation_id,media_id,verdict,reason) VALUES(?,?,'interesting','')")->execute([$inv, $mid]);
echo json_encode($ids + ['inv' => $inv, 'inv2' => $inv2, 'media' => $mid]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const itemIds = JSON.parse(php(`echo json_encode(array_map('intval', $pdo->query('SELECT id FROM investigation_items WHERE investigation_id=${ID.inv} ORDER BY id')->fetchAll(PDO::FETCH_COLUMN)));`));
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
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PARTS?.renderInvestigations && window.LCNDA_EXT?.enqPerso, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso;
        const openInv = async (id, again = true) => { if (again) { await openInv(id, false).catch(async () => { await sleep(1500); }); if (await p.$('.investigation-detail [data-enq-grid]')) return; } await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); try { await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); } catch (e) { console.log('  [debug] ' + await p.evaluate(() => (document.querySelector('#workspace')?.innerHTML || '').slice(0, 600) + ' | module=' + window.LCNDA_APP.state.module + ' inv=' + window.LCNDA_APP.state.currentInvestigationId + ' EP=' + !!window.LCNDA_EXT?.enqPerso)); throw e; } await sleep(400); };
        const blocks = () => p.$$eval('.investigation-detail [data-enq-grid] > .enq-blk', b => b.filter(x => !x.hidden).map(x => x.dataset.enqBlk));
        const organise = async () => { if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); } };
        const done = async () => { if (await p.$('.investigation-detail.enq-editing')) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail:not(.enq-editing) [data-enq-grid]'); } };
        const settle = () => sleep(700);
        /** la barre du haut telle qu'on la voit (sans ⭐) : le texte de chaque bouton, « ⋯ » */
        const barNow = () => p.$$eval('.investigation-detail > .page-header > .ui-ph-actions > :not([hidden])', l => l.filter(x => getComputedStyle(x).display !== 'none' && !x.matches('.h-sc-star, [data-sc-star]')).map(x => (x.matches('details') ? '⋯' : x.textContent.replace(/\s+/g, ' ').trim())));
        /** un clic qui enregistre et redessine la page : attendre la nouvelle page */
        const act = async sel => { await p.evaluate(() => { const g = document.querySelector('[data-enq-grid]'); if (g) g.dataset.stale = '1'; }); if (typeof sel === 'function') await sel(); else await p.click(sel); await p.waitForSelector('.investigation-detail [data-enq-grid]:not([data-stale])', {timeout: 15000}); await sleep(150); };
        const LBL = {bup: /^Plus haut$/, bdown: /^Plus bas$/, bmove: /Mettre dans la section/, bfold: /^(Plier|Déplier)$/, bhide: /^(Cacher ce bloc|Cacher cette section|Retirer ce cadre)$/, cedit: /^Titre et icône$/, gedit: /^Titre et icône$/, gadd: /Ajouter un bloc dans/, gframe: /^Cadre autour/, gcadre: /Cadre de tous les blocs de cette section/, gdel: /^Retirer la section/,
            buttons: /^Boutons du haut$/, look: /^Apparence$/, statuses: /^États des pistes$/, fieldsel: /^Champs des pistes$/, 'print-blocks': /^Blocs du rapport$/, asdefault: /^Par défaut/, savemodel: /^Enregistrer comme modèle$/, reset: /^Comme au départ$/};
        /** en rangeant, l'en-tête n'a plus que ⠿, la largeur, 🖌 et ⋯ : ces boutons ouvrent le menu de l'app (K14) ; on y choisit par le libellé */
        const appMenu = () => p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
        const pickApp = re => p.evaluate(r => { const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop(); const b = [...m.querySelectorAll('.ui-actmenu-i')].find(x => new RegExp(r).test((x.querySelector('b')?.textContent || '').trim())); if (!b) throw new Error('menu : ' + r + ' / ' + m.textContent); b.click(); }, re.source);
        const labelOf = sel => { const m = sel.match(/data-enq-([a-z-]+)(?:="?([^"\]]*))?/); if (m[1] === 'bw') return new RegExp('^' + {12: '1', 6: '1/2', 4: '1/3', 3: '1/4', 8: '2/3', 9: '3/4'}[m[2].split(':')[1]].replace('/', '\\/') + '$'); return LBL[m[1]]; };
        const tool = async (key, sel, save = true) => { const m = /data-enq-bw=/.test(sel) ? 'wmenu' : 'bmenu'; await p.click(`[data-enq-${m}="${key}"]`); await appMenu(); const re = labelOf(sel); if (save) await act(() => pickApp(re)); else await pickApp(re); };
        const orgMore = async sel => { await p.click('.enq-orgbar [data-enq-orgmore]'); await appMenu(); await pickApp(labelOf(sel)); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).then(() => sleep(200));

        /* ═════════ serveur ═════════ */
        await t('serveur : réglage de l’enquête (perso), texte écrit sur la page, champs d’une piste + rappel, cotes, document → source', async () => {
            const r = await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {layout: {order: ['journal'], hidden: [], widths: {journal: '6'}, folded: []}}});
            assert.strictEqual(r.perso.layout.widths.journal, '6');
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {}});
            assert.deepStrictEqual(await perso(ID.inv2), {}, 'vide : retour au défaut');
            const s = await post('enquetes_plus', {op: 'set_text', investigation_id: ID.inv2, field: 'question', value: 'Où est née Marie ?'});
            assert.strictEqual(s.before, ''); assert.ok((await post('enquetes_plus', {op: 'set_text', investigation_id: ID.inv2, field: 'title', value: 'x'})).error, 'champ refusé');
            const c = await api('enquetes_plus', {op: 'cotes', cotes: '3 E 123|9 Z 999'});
            assert.strictEqual(c.found['3 E 123'].source.id, ID.source); assert.ok(!c.found['9 Z 999']);
            const src = await post('enquetes_plus', {op: 'doc_to_source', investigation_id: ID.inv2, title: 'Test', url: 'https://example.org/a'});
            assert.ok(src.id); assert.strictEqual(php(`echo $pdo->query('SELECT count(*) FROM source_links WHERE source_record_id=${src.id}')->fetchColumn();`), '1');
            await post('enquetes_plus', {op: 'undo_source', source_id: src.id});
            assert.strictEqual(php(`echo $pdo->query('SELECT count(*) FROM sources WHERE id=${src.id}')->fetchColumn();`), '0');
        });

        /* ═════════ 1. blocs à la carte ═════════ */
        await t('blocs : ranger (↑), cacher, largeur 1/2, plier — gardés après rechargement ; ↶ Annuler', async () => {
            await openInv(ID.inv);
            const b0 = await blocks();
            assert.deepStrictEqual(b0, ['question', 'known', 'documents', 'conclusion', 'journal', 'negatives', 'pieces', 'diagrams', 'boards'], 'au départ (pas de personne liée : pas de bloc Personnes)');
            assert.strictEqual(await p.$('.investigation-detail > .investigation-summary'), null, 'les encadrés sont devenus des blocs');
            await organise();
            assert.ok(await p.isVisible('.enq-orgbar [data-enq-add]'));
            await tool('journal', '[data-enq-bup="journal"]');
            assert.deepStrictEqual((await blocks()).slice(3, 5), ['journal', 'conclusion']);
            await tool('negatives', '[data-enq-bhide="negatives"]');
            assert.ok(!(await blocks()).includes('negatives'));
            for (const w of ['3', '9']) { // 1/4 et 3/4, comme sur la fiche et les sections
                await tool('journal', `[data-enq-bw="journal:${w}"]`);
                assert.ok(await p.$eval('[data-enq-blk="journal"]', (b, w) => b.classList.contains('enq-w-' + w), w), 'largeur ' + w);
            }
            await tool('journal', '[data-enq-bw="journal:6"]');
            assert.match(await p.textContent('[data-enq-wmenu="journal"]'), /1\/2 ▾/, 'la largeur se lit sur son bouton');
            assert.ok(await p.$eval('[data-enq-blk="journal"]', b => b.classList.contains('enq-w-6')));
            await tool('pieces', '[data-enq-bfold="pieces"]');
            assert.ok(await p.$eval('[data-enq-blk="pieces"]', b => b.classList.contains('is-folded')));
            assert.ok(!(await p.isVisible('.investigation-media-grid')), 'plié : les pièces ne se voient plus');
            await done();
            await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.enqPerso && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 30000});
            await openInv(ID.inv);
            const b1 = await blocks();
            assert.deepStrictEqual(b1, ['question', 'known', 'documents', 'journal', 'conclusion', 'pieces', 'diagrams', 'boards'], JSON.stringify(b1));
            assert.ok(await p.$eval('[data-enq-blk="journal"]', b => b.classList.contains('enq-w-6')));
            assert.ok(await p.$eval('[data-enq-blk="pieces"]', b => b.classList.contains('is-folded')));
            const pp = await perso(ID.inv); assert.deepStrictEqual(pp.layout.folded, ['pieces']); assert.ok(pp.layout.hidden.includes('negatives'));
            // ↶ Annuler : déplier, puis remettre « Recherches sans résultat » depuis la bibliothèque
            await act('[data-enq-bfold="pieces"]');
            await organise(); await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]');
            await act('dialog.enq-lib [data-enq-lib-show="negatives"]');
            assert.ok((await blocks()).includes('negatives'));
            await toastUndo('ajouté'); assert.ok(!(await blocks()).includes('negatives'), '↶ le cache de nouveau');
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]'); await act('dialog.enq-lib [data-enq-lib-show="negatives"]');
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]'); await act('dialog.enq-lib [data-enq-lib-show="progress"]');
            assert.ok((await blocks()).includes('progress'));
        });

        /* ═════════ 2. cadres à toi ═════════ */
        await t('cadre à toi : « Budget » (total des montants) et un cadre vide « Contacts » (liste à cocher), gardés', async () => {
            await openInv(ID.inv); await organise();
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]');
            await act(() => p.evaluate(() => [...document.querySelectorAll('dialog.enq-lib [data-enq-lib-preset]')].find(b => /Budget/.test(b.textContent)).click()));
            const key = await p.$eval('.enq-blk.enq-custom', b => b.dataset.enqBlk);
            for (const [txt, amt] of [['Copie de l’acte', '12,50'], ['Déplacement', '30']]) { await p.fill(`[data-enq-blk="${key}"] [data-enq-ci-add] [name=t]`, txt); await p.fill(`[data-enq-blk="${key}"] [data-enq-ci-add] [name=amount]`, amt); await act(() => p.press(`[data-enq-blk="${key}"] [data-enq-ci-add] [name=amount]`, 'Enter')); }
            assert.match(await p.textContent(`[data-enq-blk="${key}"] [data-enq-budget-total]`), /42,5/);
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]'); await p.click('dialog.enq-lib [data-enq-lib-blank]');
            await p.waitForSelector('dialog.enq-cust-dlg[open]'); await p.fill('dialog.enq-cust-dlg [name=title]', 'Contacts'); await p.fill('dialog.enq-cust-dlg [name=icon]', '📇'); await p.selectOption('dialog.enq-cust-dlg [name=kind]', 'list');
            await act('dialog.enq-cust-dlg [data-ok]');
            const c2 = await p.evaluate(() => [...document.querySelectorAll('.enq-blk.enq-custom')].find(b => /Contacts/.test(b.textContent)).dataset.enqBlk);
            await p.fill(`[data-enq-blk="${c2}"] [data-enq-ci-add] [name=t]`, 'Cousin Paul (Brive)'); await act(() => p.press(`[data-enq-blk="${c2}"] [data-enq-ci-add] [name=t]`, 'Enter'));
            await p.check(`[data-enq-blk="${c2}"] [data-enq-ci-done="0"]`); await settle();
            const pp = await perso(ID.inv);
            assert.strictEqual(pp.custom.length, 2); assert.strictEqual(pp.custom[1].items[0].done, true); assert.strictEqual(pp.custom[0].items.length, 2);
            await done();
        });

        /* ═════════ 1 bis. par défaut pour les nouvelles enquêtes ═════════ */
        await t('⭐ par défaut : une nouvelle enquête a les mêmes blocs, largeurs et cadres (vides)', async () => {
            await openInv(ID.inv); await organise();
            await orgMore('[data-enq-asdefault]'); await sleep(500);
            const d = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-enquete-perso')));
            assert.strictEqual(d.layout.widths.journal, '6'); assert.strictEqual(d.custom.length, 2); assert.deepStrictEqual(d.custom[0].items, []);
            await done();
            const r = await post('save_investigation', {person_id: ID.jean, title: 'Nouvelle enquête sur Jean', question: '', known_facts: '', documents: '', status: 'open'});
            ID.inv3 = Number(r.id);
            await openInv(ID.inv3);
            const b = await blocks();
            assert.deepStrictEqual(b.slice(0, 5), ['question', 'known', 'documents', 'journal', 'conclusion'], JSON.stringify(b));
            assert.ok(await p.$eval('[data-enq-blk="journal"]', x => x.classList.contains('enq-w-6')));
            assert.strictEqual(await p.$$eval('.enq-blk.enq-custom', x => x.length), 2);
            assert.deepStrictEqual(await perso(ID.inv3), {}, 'rien d’enregistré dans la nouvelle : elle suit le défaut');
            // la barre du haut d'une fiche : ✏️ Organiser · ＋ Bloc · ⤓ Exporter ▾ · 🖨 Imprimer · ⋯ (· ⭐), aucun bouton bleu ; ✎ et ⏱ dans ⋯
            assert.deepStrictEqual(await barNow(), ['✏️ Organiser', '＋ Bloc', '⤓ Exporter ▾', '🖨 Imprimer', '📚 Ranger ce qu’on a trouvé', '⋯']);
            assert.strictEqual(await p.$$eval('.investigation-detail > .page-header > .ui-ph-actions > .button:not(.secondary)', l => l.length), 0, 'pas de bouton bleu');
            assert.ok(await p.$('.investigation-detail > .page-header .ui-ph-menu > #edit-investigation') && await p.$('.investigation-detail > .page-header .ui-ph-menu > [data-enq-chrono]'), '✎ et ⏱ dans ⋯');
            // ＋ Bloc : la bibliothèque des blocs, tout de suite
            await p.click('.investigation-detail .enq-add-btn'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-card]', {timeout: 10000});
            await closeDialogs();
        });

        /* ═════════ 3. boutons du haut ═════════ */
        await t('🔘 boutons du haut : anciens réglages (cases décochées → Caché) ; Bouton / Dans ⋯ / Caché ; l’ordre (rangée et ⋯) ; ↶ ; ↺', async () => {
            // une enquête rangée avant : « Modifier » et le chronomètre décochés
            const p0 = await perso(ID.inv); delete p0.head; p0.buttonsOff = ['edit', 'chrono'];
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: p0});
            await openInv(ID.inv);
            assert.ok(!(await p.isVisible('#edit-investigation'))); assert.ok(!(await p.isVisible('[data-enq-chrono]')));
            assert.ok(await p.isVisible('[data-enq-print]'));
            await organise(); await orgMore('[data-enq-buttons]'); await p.waitForSelector('dialog.enq-btn-dlg[open] [data-order-key="edit"]');
            const stOf = k => p.$eval(`dialog.enq-btn-dlg [data-order-key="${k}"] [data-hh-st].is-active`, b => b.dataset.hhSt);
            assert.strictEqual(await stOf('edit'), 'hidden'); assert.strictEqual(await stOf('chrono'), 'hidden'); assert.strictEqual(await stOf('m:dup'), 'menu', 'ce qui était dans ⋯ y reste');
            const setSt = (k, v) => act(() => p.click(`dialog.enq-btn-dlg [data-order-key="${k}"] [data-hh-st="${v}"]`));
            const H = '.investigation-detail > .page-header';
            await setSt('edit', 'menu');
            assert.ok(await p.$(`${H} .ui-ph-menu #edit-investigation`), '« Modifier » dans ⋯');
            await setSt('m:dup', 'button');
            assert.ok(await p.isVisible(`${H} .ui-ph-actions [data-enq-dup]`), '« Dupliquer » en bouton');
            await setSt('m:delete', 'hidden');
            assert.ok(!(await p.isVisible('#delete-investigation'))); assert.strictEqual(await p.$(`${H} .ui-ph-menu > #delete-investigation:not([hidden])`), null);
            await setSt('chrono', 'button'); assert.ok(await p.isVisible('[data-enq-chrono]'));
            assert.deepStrictEqual((await perso(ID.inv)).head.st.edit, 'menu');
            // l'ordre : « Imprimer » avant « Exporter » dans la rangée ; « Exporter le rapport » en tête du ⋯
            await act(() => p.$eval('dialog.enq-btn-dlg [data-order-key="print"] [data-hh-move="-1"]', b => b.click()));
            const before = (a, b) => p.evaluate(([x, y]) => !!(document.querySelector(x).compareDocumentPosition(document.querySelector(y)) & Node.DOCUMENT_POSITION_FOLLOWING), [a, b]);
            assert.ok(await before(`${H} [data-enq-print]`, `${H} [data-enq-export]`), 'Imprimer, puis Exporter');
            const menuOrder = () => p.$$eval(`${H} .ui-ph-menu > [data-enq-hk]:not([hidden])`, l => l.map(x => x.dataset.enqHk));
            const m0 = await menuOrder(); assert.deepStrictEqual(m0.slice(0, 3), ['edit', 'm:org', 'm:printblocks'], 'le ⋯ suit l’ordre de la liste ' + JSON.stringify(m0));
            let o2 = null;
            for (let i = 0; i < 3; i++) { if (i === 2) o2 = (await perso(ID.inv)).head.order; await act(() => p.$eval('dialog.enq-btn-dlg [data-order-key="m:report"] [data-hh-move="-1"]', b => b.click())); }
            const m1 = await menuOrder(); assert.ok(m1.indexOf('m:report') < m1.indexOf('m:org'), JSON.stringify(m1));
            // ↶ : l'ordre d'avant
            await toastUndo('Boutons du haut');
            assert.deepStrictEqual((await perso(ID.inv)).head.order, o2, '↶ le dernier déplacement');
            // ↺ Comme au départ
            await act(() => p.click('dialog.enq-btn-dlg [data-enq-head-reset]'));
            assert.ok(!(await perso(ID.inv)).head);
            // au départ : « ✎ Modifier » et « ⏱ » en tête du ⋯ (la barre d'une fiche ; voir aussi « une nouvelle enquête »)
            assert.deepStrictEqual(await barNow(), ['✓ Terminé', '＋ Bloc', '⤓ Exporter ▾', '🖨 Imprimer', '📚 Ranger ce qu’on a trouvé', '⋯'], 'en organisation');
            assert.ok(!(await p.isVisible('#edit-investigation')) && !(await p.isVisible('[data-enq-chrono]')));
            assert.deepStrictEqual((await menuOrder()).slice(0, 2), ['edit', 'chrono'], '✎ et ⏱ en tête du ⋯');
            await closeDialogs();
            // de nouveau « sans Modifier ni chronomètre » (la suite des essais l'attend)
            await orgMore('[data-enq-buttons]'); await p.waitForSelector('dialog.enq-btn-dlg[open] [data-order-key="edit"]');
            await setSt('edit', 'hidden'); await setSt('chrono', 'hidden');
            assert.ok(!(await p.isVisible('#edit-investigation'))); assert.ok(!(await p.isVisible('[data-enq-chrono]')));
            await closeDialogs(); await done();
        });

        await t('🔘 un ordre gardé d’avant (sans « ✏️ Organiser » ni « ＋ Bloc » dans la liste) : la barre reste telle qu’elle était', async () => {
            const p0 = await perso(ID.inv2);
            const old = {order: ['edit', 'export', 'print', 'star', 'chrono', 'm:org', 'm:printblocks', 'm:report', 'm:dup', 'm:chronoreset', 'm:delete', 'more'],
                st: {edit: 'button', export: 'button', print: 'menu', star: 'button', chrono: 'button', 'm:org': 'menu', 'm:printblocks': 'menu', 'm:report': 'menu', 'm:dup': 'menu', 'm:chronoreset': 'menu', 'm:delete': 'menu', more: 'button'}};
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {...p0, head: old}});
            try {
                await openInv(ID.inv2);
                const row = await p.$$eval('.investigation-detail > .page-header > .ui-ph-actions > :not([hidden])', l => l.filter(x => getComputedStyle(x).display !== 'none' && !x.matches('.h-sc-star, [data-sc-star]')).map(x => (x.matches('details') ? '⋯' : x.matches('[data-enq-chrono]') ? '⏱' : x.textContent.replace(/\s+/g, ' ').trim())));
                const PORTE = '📚 Ranger ce qu’on a trouvé'; // nouveau venu demandé « sous la main » : un vrai bouton, même dans une barre déjà rangée
                assert.ok(row.includes(PORTE), row.join(' | '));
                assert.deepStrictEqual(row.filter(x => x !== PORTE), ['✎ Modifier', '⤓ Exporter ▾', '✏️ Organiser', '⏱', '⋯'], 'comme avant (🖨 dans ⋯, gardé)');
                assert.ok(await p.$('.investigation-detail > .page-header .ui-ph-menu > .enq-add-btn'), '« ＋ Bloc », nouveau venu : dans ⋯');
            } finally { await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: p0}); }
        });

        /* ═════════ 4. apparence ═════════ */
        await t('🎨 apparence : couleur, icône, couverture (une pièce), compacte', async () => {
            await openInv(ID.inv); await organise();
            await orgMore('[data-enq-look]'); await p.waitForSelector('dialog.enq-look-dlg[open]');
            await p.check('dialog.enq-look-dlg [name=color][value="#1aa34a"]', {force: true}); await p.check('dialog.enq-look-dlg [name=icon][value="⛪"]', {force: true});
            await p.check(`dialog.enq-look-dlg [name=cover][value="${ID.media}"]`, {force: true}); await p.check('dialog.enq-look-dlg [name=density][value=compact]');
            await act('dialog.enq-look-dlg [data-ok]');
            assert.strictEqual(await p.$eval('.investigation-detail', x => x.style.getPropertyValue('--enq-c')), '#1aa34a');
            assert.ok(await p.$eval('.investigation-detail', x => x.classList.contains('enq-dense') && x.classList.contains('enq-has-color')));
            assert.match(await p.textContent('.investigation-detail .page-header h2'), /⛪/);
            assert.match(await p.getAttribute('.enq-cover img', 'src'), /acte\.png/);
            await done();
        });

        /* ═════════ 5-6. documents disponibles ═════════ */
        await t('📄 documents : « ↗ Geneanet » sans utm_/fbclid (adresse complète en bulle), états, filtre, → piste, → source', async () => {
            await openInv(ID.inv);
            const a = await p.$eval('[data-enq-sum="documents"] a[data-enq-link]', x => ({href: x.getAttribute('href'), text: x.textContent, title: x.title}));
            assert.match(a.text, /↗ Geneanet/); assert.ok(!/utm_|fbclid/.test(a.href), a.href); assert.match(a.href, /nom=MAZAUD/);
            assert.match(a.title, /Adresse complète.*utm_source=news/);
            assert.strictEqual(await p.$$eval('[data-enq-sum="documents"] .enq-doc', x => x.length), 3);
            const k = await p.$eval('[data-enq-sum="documents"] .enq-doc', x => x.dataset.enqDoc);
            await p.selectOption(`[data-enq-doc-state="${k}"]`, 'received'); await settle();
            assert.strictEqual((await perso(ID.inv)).docs[k].s, 'received');
            await p.click('[data-enq-docf="received"]'); await sleep(200);
            assert.strictEqual(await p.$$eval('[data-enq-sum="documents"] .enq-doc:not([hidden])', x => x.length), 1);
            await p.click('[data-enq-docf=""]'); await sleep(200);
            const before = Number(php(`echo $pdo->query('SELECT count(*) FROM investigation_items WHERE investigation_id=${ID.inv}')->fetchColumn();`));
            await act(`[data-enq-doc-piste="${k}"]`);
            assert.strictEqual(Number(php(`echo $pdo->query('SELECT count(*) FROM investigation_items WHERE investigation_id=${ID.inv}')->fetchColumn();`)), before + 1);
            const it = JSON.parse(php(`echo json_encode($pdo->query('SELECT kind,title,url FROM investigation_items WHERE investigation_id=${ID.inv} ORDER BY id DESC LIMIT 1')->fetch(PDO::FETCH_ASSOC));`));
            assert.strictEqual(it.kind, 'link'); assert.strictEqual(it.title, 'Acte de mariage'); assert.ok(!/utm_/.test(it.url));
            assert.ok(await p.$(`[data-enq-doc="${k}"] .ui-badge`), 'marqué « piste »');
            const k2 = await p.$$eval('[data-enq-sum="documents"] .enq-doc', x => x[1].dataset.enqDoc);
            const nSrc = Number(php(`echo $pdo->query('SELECT count(*) FROM sources')->fetchColumn();`));
            await act(() => p.dblclick(`[data-enq-doc-source="${k2}"]`)); await sleep(600); // 🔒 un double-clic : une seule source (audit)
            assert.strictEqual(Number(php(`echo $pdo->query('SELECT count(*) FROM sources')->fetchColumn();`)), nSrc + 1, 'double-clic : une seule source');
            const src = JSON.parse(php(`echo json_encode($pdo->query("SELECT id,title FROM sources ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC));`));
            assert.match(src.title, /Census 1866/); assert.ok((await perso(ID.inv)).docs[k2].source);
        });

        /* ═════════ 7. texte mis en forme et @mentions ═════════ */
        await t('💡 Ce que je sais : gras, liste, @mention d’une personne de la base', async () => {
            await openInv(ID.inv);
            assert.match(await p.innerHTML('[data-enq-sum="known"] .enq-sum-body'), /<b>né<\/b>/);
            await p.click('[data-enq-text="known_facts"]'); await p.waitForSelector('[data-enq-sum="known"] textarea');
            await p.fill('[data-enq-sum="known"] textarea', 'Il est **né** à Tulle.\n- baptisé le lendemain\nSon témoin : ');
            await p.click('[data-enq-sum="known"] [data-rt="at"]'); await p.keyboard.type('Jea');
            await p.waitForSelector('[data-enq-sum="known"] [data-enq-mention]', {timeout: 10000});
            await p.click('[data-enq-sum="known"] [data-enq-mention="0"]');
            await act('[data-enq-sum="known"] [data-ed-ok]');
            const v = php(`echo $pdo->query('SELECT known_facts FROM investigations WHERE id=${ID.inv}')->fetchColumn();`);
            assert.match(v, new RegExp(`@\\[Jean DURAND\\]\\(p:${ID.jean}\\)`), v);
            assert.ok(await p.$(`[data-enq-sum="known"] .enq-mention[data-open-person="${ID.jean}"]`));
            assert.ok(await p.$('[data-enq-sum="known"] .enq-rt ul li'));
        });

        /* ═════════ 8. cotes ═════════ */
        await t('🏷 cotes : « 3 E 123 » retrouvée dans les sources de la base, « GR 1 K 205 » → chercher cette cote', async () => {
            await openInv(ID.inv);
            await p.waitForSelector('[data-enq-sum="question"] .enq-cote.is-found', {timeout: 10000});
            const cotes = await p.$$eval('[data-enq-sum="question"] .enq-cote', b => b.map(x => [x.dataset.enqCote, x.classList.contains('is-found')]));
            assert.deepStrictEqual(cotes, [['3 E 123', true], ['GR 1 K 205', false]]);
            assert.ok(await p.$('[data-enq-sum="documents"] .enq-cote[data-enq-cote="4 M 56"]'), 'aussi dans les documents');
            await p.click('[data-enq-sum="question"] .enq-cote[data-enq-cote="GR 1 K 205"]'); await p.waitForSelector('.ui-actmenu');
            const labels = await p.$$eval('.ui-actmenu .ui-actmenu-i', b => b.map(x => x.textContent));
            assert.ok(labels.some(x => /Chercher cette cote/.test(x)), labels.join(' | ')); await p.keyboard.press('Escape'); await sleep(200);
            await p.click('[data-enq-sum="question"] .enq-cote[data-enq-cote="3 E 123"]'); await p.waitForSelector('.ui-actmenu');
            assert.ok((await p.$$eval('.ui-actmenu .ui-actmenu-i', b => b.map(x => x.textContent))).some(x => /Registre paroissial/.test(x)));
            await p.keyboard.press('Escape'); await sleep(200);
        });

        /* ═════════ 9. états à soi → colonnes ═════════ */
        await t('🏷 états à soi : cinq colonnes (avec « À demander »), une piste glissée dedans', async () => {
            await openInv(ID.inv); await organise();
            await orgMore('[data-enq-statuses]'); await p.waitForSelector('dialog.enq-st-dlg[open]');
            await p.click('dialog.enq-st-dlg [data-st-add]');
            await p.fill('dialog.enq-st-dlg .enq-st-row:last-child [name=name]', 'À demander'); await p.fill('dialog.enq-st-dlg .enq-st-row:last-child [name=icon]', '📮');
            await p.click('dialog.enq-st-dlg .enq-st-row:last-child [data-st-up]'); await p.click('dialog.enq-st-dlg .enq-st-row:nth-child(4) [data-st-up]'); await p.click('dialog.enq-st-dlg .enq-st-row:nth-child(3) [data-st-up]');
            await act('dialog.enq-st-dlg [data-ok]'); await done();
            await p.click('[data-enq-pview="columns"]'); await p.waitForSelector('[data-enq-kanban]');
            const cols = await p.$$eval('[data-enq-kcol] h4', h => h.map(x => x.textContent.replace(/\s*\d+$/, '').trim()));
            assert.deepStrictEqual(cols, ['À explorer', '📮 À demander', 'En cours', 'Explorée', 'Impasse'], JSON.stringify(cols));
            const newKey = (await perso(ID.inv)).statuses[1].key;
            const iid = Number(await p.getAttribute('[data-enq-kcol="todo"] [data-enq-kcard]', 'data-enq-kcard'));
            await p.locator(`[data-enq-kcard="${iid}"]`).dragTo(p.locator(`[data-enq-kdrop="${newKey}"]`));
            await p.waitForFunction(([k, i]) => document.querySelector(`[data-enq-kcol="${k}"] [data-enq-kcard="${i}"]`), [newKey, iid], {timeout: 10000});
            assert.strictEqual((await perso(ID.inv)).items[String(iid)].st, newKey);
            assert.strictEqual(php(`echo $pdo->query('SELECT status FROM investigation_items WHERE id=${iid}')->fetchColumn();`), 'to_explore', 'compte toujours comme « à explorer »');
            await p.click('[data-enq-pview="list"]'); await p.waitForSelector('.investigation-items:not([hidden])');
            assert.match(await p.textContent(`.investigation-item[data-enq-piste="${iid}"] .investigation-item-status-badge`), /À demander/);
        });

        /* ═════════ 10. champs d'une piste + rappel ═════════ */
        await t('📋 champs d’une piste (dépôt, cote, coût, dates, lieu) ; réponse attendue dépassée → rappel en retard', async () => {
            await openInv(ID.inv);
            const iid = itemIds[1];
            await p.click(`[data-enq-fields="${iid}"]`); await p.waitForSelector('dialog.enq-fields-dlg[open]');
            await p.fill('dialog.enq-fields-dlg [name=depot]', 'AD de la Corrèze'); await p.fill('dialog.enq-fields-dlg [name=cote]', '3 E 123'); await p.fill('dialog.enq-fields-dlg [name=cost]', '8');
            await p.fill('dialog.enq-fields-dlg [name=asked]', '2026-09-01'); await p.fill('dialog.enq-fields-dlg [name=due]', '2026-10-01');
            await p.evaluate(([pid]) => { const h = document.querySelector('dialog.enq-fields-dlg [name="enq_f_place"]'); if (h) { h.value = String(pid); h.dispatchEvent(new CustomEvent('picker-change', {bubbles: true, detail: {item: {id: pid, title: 'Tulle', kind: 'place'}}})); } }, [ID.tulle]);
            await act('dialog.enq-fields-dlg [data-enq-fields-go]');
            const row = JSON.parse(php(`echo json_encode($pdo->query('SELECT reminder_mode, reminder_due_at FROM investigation_items WHERE id=${iid}')->fetch(PDO::FETCH_ASSOC));`));
            assert.deepStrictEqual(row, {reminder_mode: 'on', reminder_due_at: '2026-10-01'});
            const f = (await perso(ID.inv)).items[String(iid)];
            assert.strictEqual(f.depot, 'AD de la Corrèze'); assert.strictEqual(f.place_id, ID.tulle);
            assert.ok(await p.$eval(`.investigation-item[data-enq-piste="${iid}"]`, x => x.classList.contains('enq-late')), 'en retard (date dépassée)');
            assert.match(await p.textContent(`.investigation-item[data-enq-piste="${iid}"] .enq-fchips`), /en retard/);
            const rem = await api('list', {type: 'reminders'});
            assert.ok(JSON.stringify(rem).includes('Registre de Tulle n° 2'), 'dans la liste des rappels');
            // ⋯ de la piste : « Champs de la piste… »
            await p.click(`[data-enq-pmenu="${iid}"]`); await p.waitForSelector('.ui-actmenu');
            assert.ok((await p.$$eval('.ui-actmenu .ui-actmenu-i', b => b.map(x => x.textContent))).some(x => /Champs de la piste/.test(x))); await p.keyboard.press('Escape'); await sleep(200);
        });

        /* ═════════ 11. frise, carte, tableau, filtres gardés ═════════ */
        await t('🕰 frise, 🗺 carte, ▦ tableau (tri) ; un filtre gardé', async () => {
            await openInv(ID.inv);
            await p.click('[data-enq-jview="timeline"]'); await p.waitForSelector('.enq-frise .enq-frise-i');
            assert.ok(await p.$eval('.investigation-items', x => x.hidden));
            const years = await p.$$eval('.enq-frise-year', y => y.map(x => x.textContent)); assert.ok(years.includes('2025') && years.includes('2026'), years.join(','));
            await p.click('[data-enq-jview="map"]'); await p.waitForSelector('.enq-map .enq-map-pin');
            assert.ok(await p.$('.enq-map .enq-map-tile[src*="offline_tile"]'), 'fond hors ligne');
            await p.click('[data-enq-jview="table"]'); await p.waitForSelector('.enq-jtable tbody tr');
            await p.click('[data-enq-tsort="title"]'); await sleep(200);
            const t1 = await p.$$eval('.enq-jtable tbody tr td:first-child', x => x.map(y => y.textContent));
            await p.click('[data-enq-tsort="title"]'); await sleep(200);
            const t2 = await p.$$eval('.enq-jtable tbody tr td:first-child', x => x.map(y => y.textContent));
            assert.deepStrictEqual(t2, t1.slice().reverse());
            assert.match(await p.textContent('.enq-jtable tfoot'), /8/);
            await p.fill('[data-enq-jq]', 'n° 3'); await sleep(500);
            assert.strictEqual(await p.$$eval('.enq-jtable tbody tr', x => x.length), 1);
            await p.click('[data-enq-filters]'); await p.waitForSelector('.ui-actmenu');
            p.once('dialog', d => d.accept('Le registre 3'));
            await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].find(x => /Garder ce filtre/.test(x.textContent)).click());
            const ask = await p.waitForSelector('dialog[open] input', {timeout: 3000}).catch(() => null);
            if (ask) { await ask.fill('Le registre 3'); await p.keyboard.press('Enter'); }
            await settle();
            assert.strictEqual((await perso(ID.inv)).filters[0].q, 'n° 3');
            await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('genealogie-enquetes-prefs') || '{}'); s.pistesView = 'list'; localStorage.setItem('genealogie-enquetes-prefs', JSON.stringify(s)); });
        });

        /* ═════════ 12. avancement ═════════ */
        await t('📊 avancement : à explorer, explorées, impasses, documents reçus, temps', async () => {
            await openInv(ID.inv);
            const n = await p.$$eval('[data-enq-blk="progress"] [data-enq-prog]', li => Object.fromEntries(li.map(x => [x.dataset.enqProg, x.querySelector('b').textContent])));
            const st = JSON.parse(php(`echo json_encode($pdo->query("SELECT sum(status IN ('to_explore','to_explore_priority')) a, sum(status IN ('explored','promising')) b, sum(status='closed') c FROM investigation_items WHERE investigation_id=${ID.inv}")->fetch(PDO::FETCH_ASSOC));`));
            assert.deepStrictEqual([n.todo, n.done, n.dead], [String(st.a), String(st.b), String(st.c)]);
            assert.strictEqual(n.docs, '1');
            assert.ok(await p.$('[data-enq-blk="progress"] .enq-prog-bar .is-done'));
        });

        /* ═════════ 13. mes modèles ═════════ */
        await t('🗂 modèle : enregistré (blocs, cadres, états), une nouvelle enquête « depuis un modèle », renommé, supprimé + ↶', async () => {
            await openInv(ID.inv); await organise();
            await orgMore('[data-enq-savemodel]'); await p.waitForSelector('dialog.enq-model-dlg[open]');
            await p.fill('dialog.enq-model-dlg [name=name]', 'Mariage en Corrèze'); await p.uncheck('dialog.enq-model-dlg [name=items]');
            await p.click('dialog.enq-model-dlg [data-ok]'); await sleep(500); await done();
            // mes modèles sont rangés dans la généalogie (table enquete_modeles, heritage-enquete-modeles.js), plus dans le navigateur
            const mineNow = () => p.evaluate(async () => { const E = window.LCNDA_EXT.enqModeles; await E.loadStore(true); return E.mine(); });
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-enquete-modeles')), null, 'rien dans le navigateur');
            const m = await mineNow();
            assert.strictEqual(m.length, 1); assert.strictEqual(m[0].perso.statuses.length, 5);
            await p.click('#new-investigation-template'); await p.waitForSelector('.enq-tpl-dialog[open]');
            await p.check(`.enq-tpl-dialog input[value="m:${m[0].id}"]`);
            await p.evaluate(id => { document.querySelector('.enq-tpl-dialog [name="enq_tpl_person"]').value = String(id); }, ID.marie);
            await p.fill('.enq-tpl-dialog [data-enq-tpl-title]', 'Le mariage de Marie');
            await p.click('.enq-tpl-dialog [data-enq-tpl-go]');
            await p.waitForFunction(() => /Le mariage de Marie/.test(document.querySelector('.investigation-detail .page-header h2')?.textContent || ''), null, {timeout: 20000});
            await p.waitForSelector('.investigation-detail [data-enq-grid]'); await sleep(400);
            const nid = await p.evaluate(() => window.LCNDA_APP.state.currentInvestigationId);
            const np = await perso(nid);
            assert.strictEqual(np.statuses.length, 5); assert.strictEqual(np.custom.length, 2);
            assert.strictEqual(await p.$$eval('.enq-blk.enq-custom', x => x.length), 2);
            // renommer, supprimer (↶)
            await p.click('#new-investigation-template'); await p.waitForSelector('.enq-tpl-dialog[open]');
            p.once('dialog', d => d.accept('Mariages corréziens'));
            await p.click(`.enq-tpl-dialog [data-enq-tpl-ren="${m[0].id}"]`);
            const ask = await p.waitForSelector('dialog[open]:not(.enq-tpl-dialog) input', {timeout: 3000}).catch(() => null);
            if (ask) { await ask.fill('Mariages corréziens'); await p.keyboard.press('Enter'); }
            await p.waitForFunction(() => /Mariages corréziens/.test(document.querySelector('.enq-tpl-dialog .enq-tpl-list')?.textContent || ''), null, {timeout: 5000});
            await p.click(`.enq-tpl-dialog [data-enq-tpl-del="${m[0].id}"]`); await sleep(300);
            assert.ok(!(await p.textContent('.enq-tpl-dialog .enq-tpl-list')).includes('Mariages corréziens'));
            assert.strictEqual((await mineNow()).length, 0);
            await closeDialogs();
            await toastUndo('supprimé');
            assert.strictEqual((await mineNow()).length, 1, '↶ le modèle revient');
            await post('delete_investigation', {id: nid});
        });

        /* ═════════ 14. le rapport : les blocs choisis ═════════ */
        await t('🖨 rapport : sans « Pièces », la conclusion d’abord, un cadre à toi ; la fenêtre Imprimer montre les blocs', async () => {
            await openInv(ID.inv); await organise();
            await orgMore('[data-enq-print-blocks]'); await p.waitForSelector('dialog.enq-pr-dlg[open]');
            const keys = await p.$$eval('dialog.enq-pr-dlg li', l => l.map(x => x.dataset.k));
            const ci = keys.indexOf('conclusion'); for (let i = ci; i > 0; i--) await p.click(`dialog.enq-pr-dlg [data-pr-up="${i}"]`);
            await p.uncheck('dialog.enq-pr-dlg li[data-k="pieces"] input');
            await act('dialog.enq-pr-dlg [data-ok]'); await done();
            const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv);
            assert.ok(!/<h2>Pièces<\/h2>/.test(html), 'sans les pièces');
            assert.ok(html.indexOf('<h2>Conclusion</h2>') < html.indexOf('<h2>Question</h2>'), 'la conclusion d’abord');
            assert.match(html, /Copie de l’acte/); assert.match(html, /Cousin Paul/);
            await p.click('[data-enq-print]'); await p.waitForSelector('dialog.k-print[open]', {timeout: 10000});
            const opts = await p.$$eval('dialog.k-print [data-k-q] input[type=checkbox]', b => b.map(x => x.checked));
            assert.ok(opts.length >= 7 && opts.includes(false), JSON.stringify(opts));
            await closeDialogs();
        });

        /* ═════════ 15. 🧱 la bibliothèque commune des blocs riches (heritage-blocs-communs.js, heritage-blocs-communs2.js) ═════════ */
        await t('🧱 bibliothèque commune : 🔍 recherche, rubriques ; les 134 sortes se créent dans le cadre commun, se remplissent (↶), se lisent en consultation, s’impriment', async () => {
            const K21 = ['table', 'timeline', 'gallery', 'links', 'fields', 'counter', 'qa', 'compose', 'map', 'query', 'excerpt', 'grid', 'kanban', 'sched', 'mail', 'chrono', 'ptree', 'htree', 'inv', 'voice', 'sketch',
                // 🧱 lots 3 et 4 (heritage-blocs-communs3.js / 4.js ; essais à part : tests/test-blocs-communs34.js)
                'cands', 'parishes', 'depouil', 'dnam', 'epoque', 'press', 'proof', 'next', 'share', 'files', 'thread', 'priv', 'tags',
                'route', 'addr', 'cadas', 'oral', 'photod', 'illeg', 'biblio', 'where2', 'mind', 'toc', 'conf', 'changes', 'cal',
                // 🧱 lots 5 et 6 (heritage-blocs-communs5.js / 6.js ; essais à part : tests/test-blocs-communs56.js)
                'meteo', 'sky', 'placeold', 'money', 'oldmap', 'house', 'same', 'goods', 'gloss', 'vote', 'pin', 'read',
                'trade', 'cost', 'names', 'pop', 'travel', 'sign', 'lang', 'thatday', 'commons', 'missing', 'tabs', 'more', 'space', 'pbreak', 'banner',
                // 🧭 blocs-enquetes-2 (heritage-blocs-enquetes-2.js / 2b.js ; essais à part : tests/test-blocs-enquetes-2.js) : 17 nouveaux + 👤 bloc de la fiche
                // d’une personne, et 🔢 ◧ 🎞 ❓ 🧮 des Fiches, maintenant partagés avec l’enquête
                'rplan', 'census', 'decen', 'matri', 'notar', 'askweb', 'cluetl', 'agecalc', 'scripts', 'godw', 'namevar', 'dist', 'proofrep', 'discard', 'pblock',
                'oneline', 'handover', 'tofiche', 'sosa', 'ba', 'tour', 'quiz', 'datecalc',
                // 📒 fiches-plus (heritage-fiches-plus.js ; essais à part : tests/test-fiches-plus.js) : 8 des 10 blocs de plus des Fiches, partagés avec l’enquête
                'heirloom', 'letter', 'keyfig', 'ftree', 'worldtl', 'fmap', 'fnote', 'avmedia',
                // ⚖️ bloc partagé « Dossier de succession » (heritage-blocs-succ.js ; essais à part : tests/test-successoral-plus4.js)
                'succdos',
                // 🧶 blocs-enquetes-3 (heritage-blocs-enquetes-3.js ; essais à part : tests/test-blocs-enquetes-3.js) : 6 nouveaux
                'ariane', 'cotes', 'samename', 'spend', 'rlog', 'falsify',
                // 📒 blocs-fiches-3 (heritage-blocs-fiches-3.js ; essais à part : tests/test-blocs-fiches-3.js) : 6 nouveaux, aussi dans l’enquête
                'oldword', 'dayl', 'song', 'plainsrc', 'further', 'credits',
                // 🧩 modeles-blocs-3 (heritage-blocs-modeles-3.js ; essais à part : tests/test-modeles-blocs-3.js) : 2 pièces nouvelles, aussi dans les fiches
                'photonum', 'dcalc',
                // 🗂 lot 7 (heritage-blocs-communs7.js ; essais à part : tests/test-enquete-modeles.js) : 12 blocs des modèles d’enquête, aussi dans les fiches
                'demarch', 'srcser', 'involved', 'limits', 'fmatri', 'crew', 'services', 'medals', 'pension', 'sigcmp', 'worklife', 'censuss',
                // 🧾 « La mort vue par le fisc » (heritage-blocs-fisc.js ; essais à part : tests/test-fisc-deces.js) : l’enquête seulement (la fiche d’une personne a son propre bloc)
                'fisc',
                // 🗃 « Les archives qui parlent » (app-archives-parlent.js ; essais à part : tests/test-archives-parlent.js) : l’enquête seulement (idem)
                'archive'];
            const keep = await perso(ID.inv2);
            await openInv(ID.inv2); await organise();
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-q]');
            const lib = await p.evaluate(() => { const d = document.querySelector('dialog.enq-lib[open]'); return {x: [...d.querySelectorAll('[data-enq-lib-xkind]')].map(b => [b.dataset.enqLibXkind, b.closest('[data-blk-lib-grp]')?.dataset.blkLibGrp]), grps: [...d.querySelectorAll('[data-blk-lib-grp]')].map(x => x.dataset.blkLibGrp)}; });
            assert.deepStrictEqual(lib.x.map(x => x[0]).sort(), [...K21].sort(), 'les 134 sortes, une fois chacune (74 + 23 de blocs-enquetes-2 + 8 de fiches-plus + 1 de blocs-succ + 6 de blocs-enquetes-3 + 6 de blocs-fiches-3 + 2 de modeles-blocs-3 + 12 du lot 7 + 1 de blocs-fisc + 1 des archives qui parlent)');
            assert.ok(lib.x.every(([, g]) => ['person', 'search', 'organize', 'conclude', 'epoque', 'share'].includes(g)), 'rangées dans les rubriques de l’enquête (et, lots 5 et 6, « Le lieu et l’époque », « Raconter et mettre en page ») : ' + JSON.stringify(lib.x));
            assert.deepStrictEqual(lib.grps.filter(g => ['person', 'search', 'organize', 'conclude', 'fiches'].includes(g)), ['person', 'search', 'organize', 'conclude', 'fiches'], 'les rubriques de toujours, d’abord et dans l’ordre');
            const shown = () => p.evaluate(() => { const d = document.querySelector('dialog.enq-lib[open]'); return {cards: [...d.querySelectorAll('[data-blk-lib-card]')].filter(x => !x.hidden).map(x => x.dataset.enqLibXkind || x.textContent.trim().slice(0, 20)), none: !d.querySelector('[data-blk-lib-none]').hidden}; });
            await p.fill('dialog.enq-lib [data-blk-lib-q]', 'kanban'); let v = await shown(); assert.deepStrictEqual(v.cards, ['kanban']);
            await p.fill('dialog.enq-lib [data-blk-lib-q]', 'echeancier'); v = await shown(); assert.deepStrictEqual(v.cards, ['sched'], 'sans les accents');
            await p.fill('dialog.enq-lib [data-blk-lib-q]', 'zzzz rien'); v = await shown(); assert.deepStrictEqual(v.cards, []); assert.ok(v.none);
            await p.fill('dialog.enq-lib [data-blk-lib-q]', ''); await p.click('dialog.enq-lib [data-blk-lib-grp="person"] > summary');
            assert.strictEqual(await p.evaluate(() => document.querySelector('dialog.enq-lib [data-blk-lib-grp="person"]').open), false, 'une rubrique se plie');
            // l’app retient une rubrique pliée d’une fois sur l’autre (app-ui.js) : la rouvrir, comme on le ferait, avant de choisir ses blocs
            await p.click('dialog.enq-lib [data-blk-lib-grp="person"] > summary');
            assert.strictEqual(await p.evaluate(() => document.querySelector('dialog.enq-lib [data-blk-lib-grp="person"]').open), true, 'et se déplie'); await sleep(200);
            await closeDialogs();
            for (const k of K21) { await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]'); await act(`dialog.enq-lib [data-enq-lib-xkind="${k}"]`); }
            let pp = await perso(ID.inv2);
            assert.deepStrictEqual(pp.custom.map(c => c.kind).filter(k => K21.includes(k)), K21, 'créées : ' + pp.custom.map(c => c.kind).join(','));
            await done();
            const mine = pp.custom.filter(c => K21.includes(c.kind));
            const frames = await p.evaluate(ids => ids.map(id => { const b = document.querySelector(`[data-enq-blk="${id}"]`), f = b?.querySelector('.enq-frame') || (b?.classList.contains('enq-frame') ? b : null); if (!f) return null; const s = getComputedStyle(f); return {bw: parseFloat(s.borderTopWidth), r: s.borderTopLeftRadius, sh: s.boxShadow !== 'none', nested: f.querySelectorAll('.enq-frame').length}; }), mine.map(c => c.id));
            frames.forEach((f, i) => { assert.ok(f, `${K21[i]} : dans le cadre commun`); assert.ok(f.bw >= 1 && f.r === '0px' && f.sh, `${K21[i]} : ${JSON.stringify(f)}`); assert.strictEqual(f.nested, 0, `${K21[i]} : pas de cadre dans le cadre`); });
            const id = k => pp.custom.find(c => c.kind === k).id;
            await act(`[data-enq-blk="${id('counter')}"] [data-enq-k-inc="1"]`);
            assert.strictEqual(Number((await perso(ID.inv2)).custom.find(c => c.kind === 'counter').n), 1);
            await toastUndo('Compteur'); assert.strictEqual(Number((await perso(ID.inv2)).custom.find(c => c.kind === 'counter').n), 0, '↶ Annuler');
            await p.fill(`[data-enq-blk="${id('sched')}"] [data-enq-k-sch-add] [name=d]`, '2031-04-02'); await p.fill(`[data-enq-blk="${id('sched')}"] [data-enq-k-sch-add] [name=t]`, 'Écrire aux archives de Tulle');
            await act(() => p.press(`[data-enq-blk="${id('sched')}"] [data-enq-k-sch-add] [name=t]`, 'Enter'));
            assert.strictEqual(php(`echo $pdo->query("SELECT count(*) FROM standalone_reminders WHERE reminder_category='Enquêtes' AND reminder_due_at='2031-04-02'")->fetchColumn();`), '1', 'la tâche datée a son rappel');
            await p.fill(`[data-enq-blk="${id('qa')}"] [data-enq-k-qa-add] [name=q]`, 'Où est née Marie ?'); await act(() => p.press(`[data-enq-blk="${id('qa')}"] [data-enq-k-qa-add] [name=q]`, 'Enter'));
            pp = await perso(ID.inv2); assert.strictEqual(pp.custom.find(c => c.kind === 'qa').qs[0].q, 'Où est née Marie ?');
            const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv2);
            for (const re of [/Écrire aux archives de Tulle/, /Où est née Marie/, /Kanban/, /Croquis/]) assert.match(html, re);
            assert.doesNotMatch(html, /<button|<form|<select/, 'le rapport n’a ni bouton ni formulaire');
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            try {
                await openInv(ID.inv2);
                const n = await p.evaluate(() => document.querySelectorAll('.investigation-detail .enq-custom [data-enq-k-inc], .investigation-detail .enq-custom [data-enq-k-sch-add], .investigation-detail .enq-custom [data-enq-k-qa-add], .investigation-detail .enq-custom [data-enq-k-kb-add], .investigation-detail .enq-custom [data-enq-k-row-add], .investigation-detail .enq-custom [data-enq-k-sk-edit], .investigation-detail .enq-custom input:not([disabled])').length);
                assert.strictEqual(n, 0, 'consultation : rien à changer');
            } finally { await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar(); }); }
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: keep || {}});
        });

        /* ═════════ consultation ═════════ */
        await t('mode consultation : la page telle qu’elle a été rangée, rien à modifier', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await openInv(ID.inv);
            const b = await blocks(); assert.strictEqual(b[3], 'journal');
            for (const sel of ['[data-enq-org]', '[data-enq-add]', '[data-enq-bfold]', '[data-enq-text]', '[data-enq-doc-piste]', '[data-enq-doc-state]', '[data-enq-ci-add]', '[data-enq-fields]', '[data-enq-ci-del]']) assert.strictEqual(await p.$(`.investigation-detail ${sel}`), null, sel);
            assert.ok(await p.$('.investigation-detail .enq-doc-st'), 'l’état des documents se lit');
            assert.ok(await p.$eval('[data-enq-blk="journal"]', x => x.classList.contains('enq-w-6')));
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar(); });
        });

        /* ═════════ 1440 / 390 / sombre ═════════ */
        await t('1440, 390 px et mode sombre : rien ne déborde, pas d’erreur', async () => {
            for (const [w, dark] of [[1440, false], [390, false], [390, true], [1440, true]]) {
                await p.setViewportSize({width: w, height: 860});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                for (const view of ['list', 'timeline', 'table', 'map']) {
                    await p.evaluate(v => { const s = JSON.parse(localStorage.getItem('genealogie-enquetes-prefs') || '{}'); s.pistesView = v; localStorage.setItem('genealogie-enquetes-prefs', JSON.stringify(s)); }, view);
                    await openInv(ID.inv); await organise(); await p.mouse.move(2, 500); await sleep(150); // (le menu ⋯ fermé n'est pas montré : il ne compte pas)
                    const over = await p.evaluate(() => [...document.querySelectorAll('#workspace .investigation-detail *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 2 && !e.closest('.data-table-wrap,svg,.ui-actmenu,.enq-map,details:not([open]) > :not(summary)'); }).slice(0, 5).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right)));
                    if (process.env.ENQ_SHOT) { await p.evaluate(() => document.querySelector('[data-enq-blk="progress"]')?.scrollIntoView()); await sleep(200); await p.screenshot({path: `${process.env.ENQ_SHOT}/s-${w}-${dark ? 'd' : 'l'}-${view}.png`}); }
                    assert.deepStrictEqual(over, [], `${w}px ${dark ? 'sombre' : 'clair'} ${view}`);
                    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'pas de défilement horizontal');
                    if (dark) { const c = await p.$eval('.enq-cote', x => [getComputedStyle(x).color, getComputedStyle(x).backgroundColor]); assert.notStrictEqual(c[0], c[1]); }
                    await done();
                }
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; const s = JSON.parse(localStorage.getItem('genealogie-enquetes-prefs') || '{}'); s.pistesView = 'list'; localStorage.setItem('genealogie-enquetes-prefs', JSON.stringify(s)); });
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('390 px, clair et sombre : sans « Modifier » (boutons du haut), le menu ⋯ tient dans l’écran', async () => {
            await p.setViewportSize({width: 390, height: 860});
            await openInv(ID.inv); await organise();
            await orgMore('[data-enq-buttons]'); await p.waitForSelector('dialog.enq-btn-dlg[open]');
            await p.waitForSelector('dialog.enq-btn-dlg[open] [data-order-key="edit"]');
            if (!(await p.$('dialog.enq-btn-dlg [data-order-key="edit"] [data-hh-st="hidden"].is-active'))) await act(() => p.click('dialog.enq-btn-dlg [data-order-key="edit"] [data-hh-st="hidden"]'));
            await closeDialogs(); await done();
            for (const dark of [false, true]) {
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openInv(ID.inv);
                assert.ok(!(await p.isVisible('#edit-investigation')), '« Modifier » caché');
                await p.click('.investigation-detail > .page-header details.ui-ph-more > summary'); // le ⋯ ouvre le menu de l'app (app-actions.js : UI.menuAt)
                await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width > 0));
                await sleep(250);
                const r = await p.evaluate(() => { const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width > 0).pop(); const b = m.getBoundingClientRect(); return {l: b.left, r: b.right, t: b.top, w: b.width, vw: window.innerWidth, items: [...m.querySelectorAll('button')].filter(c => c.getBoundingClientRect().width).map(c => { const x = c.getBoundingClientRect(); return [x.left, x.right]; }), txt: m.textContent}; });
                assert.match(r.txt, /Organiser la page/, 'le menu de la page');
                assert.ok(r.l >= 0 && r.r <= r.vw + 1 && r.w > 150, `${dark ? 'sombre' : 'clair'} : menu ${JSON.stringify([r.l, r.r, r.vw])}`);
                assert.ok(r.items.every(([l, rr]) => l >= 0 && rr <= r.vw + 1), 'chaque ligne du menu est visible');
                assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'pas de défilement horizontal');
                await p.keyboard.press('Escape'); await sleep(200);
            }
            await openInv(ID.inv); await organise();
            await orgMore('[data-enq-buttons]'); await p.waitForSelector('dialog.enq-btn-dlg[open]');
            await p.waitForSelector('dialog.enq-btn-dlg[open] [data-order-key="edit"]'); await act(() => p.click('dialog.enq-btn-dlg [data-order-key="edit"] [data-hh-st="button"]')); await closeDialogs(); await done();
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });
        assert.deepStrictEqual(errs, [], 'erreurs JS : ' + errs.join(' | '));
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
