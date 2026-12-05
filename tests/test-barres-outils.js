#!/usr/bin/env node
/* ⚙ Les barres d'outils des pages sans en-tête deviennent des barres à la carte (assets/js/app-barres.js, TOOLBARS ; essais des
 *  barres d'en-tête : tests/test-barres.js) — et la pastille « 🔎 N » des cartes des Enquêtes photo ne recouvre plus rien.
 *  1. Sans navigateur : TOOLBARS inscrit .tool-strip et .dgo-bar ; « 🖼 Cadres de la page… » va dans le ⋯ de la barre (heritage-cadres-pages.js)
 *     au lieu d'un ⋯ à lui, sans « ⚙ Réorganiser » (la cause du ⋯ des Graphiques réduit à « 🖼 Cadres de la page… ») ; le mot « cadre »
 *     seul empêche ce ⋯ (pas le 🖌 de « 🖌 Dessiner cette carte » : la Carte n'avait pas de ⋯) ; un ⋯ avec un champ s'ouvre tel quel.
 *  2. Navigateur (1440 px) : Graphiques › Arbre des descendants : ⋯ avec « 🖼 Cadres de la page… » et « ⚙ Réorganiser cette barre… » au bout ;
 *     la fenêtre liste chaque place (Générations avec sa liste, le zoom − / curseur / + d'un seul bloc, Exporter, Imprimer, Plein écran…) ;
 *     « Masqué » cache « Choisir dans Personnes » (↶ Annuler le remet), « Dans ⋯ » met « 🖨 Imprimer » dans ⋯ ; gardés après rechargement ;
 *     Carte : un ⋯ avec « ⚙ Réorganiser » ; « 👑 Territoires d'autrefois » et son année : une seule place. Statistiques, Diagrammes : ⋯ + « ⚙ Réorganiser ». Enquêtes photo : « 🔎 N » et le ⋯ du bloc ne se touchent pas
 *     (1440 px clair, 390 px sombre). Une enquête : la barre « PIÈCES » (3 boutons ou plus) a aussi son ⋯ + « ⚙ Réorganiser ». 390 px : rien ne déborde, le ⋯ de la carte se voit. Aucune erreur JavaScript, aucun dialogue du navigateur.
 *  Noms inventés : MAZAUD, LACOMBE.
 *   node tests/test-barres-outils.js */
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

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('les barres d’outils sont inscrites ; « 🖼 Cadres de la page… » entre dans leur ⋯', () => {
        const b = read('assets/js/app-barres.js');
        assert.match(b, /\{sel: '\.tool-strip'/); assert.match(b, /\{sel: '\.dgo-bar'/);
        assert.match(b, /UI\.bars = \{[^}]*\btool\b[^}]*\brich\b/);
        const c = read('assets/js/heritage-cadres-pages.js');
        assert.match(c, /if \(strip\.hasAttribute\('data-bar-key'\)\) \{ strip\.insertAdjacentHTML\('beforeend'/, 'la ligne dans la barre (data-ph-more → dans ⋯)');
        assert.match(c, /isFrameWord\(b\.textContent/, '« 🖌 Dessiner cette carte » n’empêche plus le ⋯');
        assert.match(read('assets/js/app-actions.js'), /UI\.bars\?\.rich\?\.\(d\)/, 'un ⋯ avec un champ s’ouvre tel quel');
        const idx = read('index.php');
        assert.ok(idx.includes('assets/js/app-barres.js?v=') && idx.includes('assets/css/barres.css?v='));
    });

    /* ═════════ 2. navigateur ═════════ */
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    let phpPath = null, phpRuntimeArgs = null;
    try { const ps = require('../electron/php-server.js'); phpPath = ps.findPhp([ps.devBundledPhp()]); phpRuntimeArgs = ps.phpRuntimeArgs; } catch (_) { phpPath = null; }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(fails ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-barres-outils-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; require_once 'lib/enquete_photo.php'; $pdo = db(); ep_ready($pdo);
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Marie','LACOMBE','female','deceased')");
$im = imagecreatetruecolor(400, 300); imagefill($im, 0, 0, imagecolorallocate($im, 180, 150, 120)); imagepng($im, getenv('GENEALOGY_MEDIA_DIR').'/mazaud.png');
$pdo->exec("INSERT INTO media(title,filename,media_type) VALUES('Les MAZAUD','mazaud.png','image')"); $m = (int) $pdo->lastInsertId();
foreach (['Le mariage MAZAUD', 'La ferme LACOMBE', 'Le conscrit'] as $tt) { $pdo->prepare("INSERT INTO photo_inquiries(title) VALUES(?)")->execute([$tt]); $q = (int) $pdo->lastInsertId();
  $pdo->exec("INSERT INTO photo_inquiry_images(inquiry_id,media_id) VALUES($q,$m)"); $pdo->exec("INSERT INTO photo_inquiry_clues(inquiry_id,num,text) VALUES($q,1,'chapeau')"); }
$pdo->exec("INSERT INTO investigations(person_id,title,status) VALUES(1,'Le mariage de Pierre MAZAUD','open')");
echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const READY = () => window.LCNDA_APP?.state?.csrf && window.LCNDA_UI?.bars?.tool;
    const STRIP = '#workspace .tool-strip', DLG = 'dialog.bar-cfg-dlg[open]';
    try {
        const watch = pg => {
            pg.on('pageerror', e => errs.push(e.message));
            pg.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        };
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage(); watch(p);
        await p.goto(base); await p.waitForFunction(READY, null, {timeout: 30000});
        const graph = async (pg = p, mode = 'descendants') => { await pg.evaluate(m => { const A = window.LCNDA_APP; A.state.graphMode = m; A.state.currentPersonId = 1; A.setModule('graphiques'); }, mode);
            await pg.waitForSelector(`${STRIP}[data-bar-key] > details.ui-ph-more [data-bar-cfg]`, {state: 'attached', timeout: 20000}); await sleep(900); };
        const carte = async (pg = p) => { await pg.evaluate(() => window.LCNDA_APP.setModule('carte'));
            await pg.waitForSelector(`.map-layout .tool-strip[data-bar-key] > details.ui-ph-more [data-bar-cfg]`, {state: 'attached', timeout: 20000}); await sleep(1500); };
        const bar = (pg = p, sel = STRIP) => pg.evaluate(s => { const r = document.querySelector(s); if (!r) return null; const vis = e => getComputedStyle(e).display !== 'none' && !e.hidden;
            const m = r.querySelector(':scope > details.ui-ph-more > .ui-ph-menu');
            return {key: r.dataset.barKey, row: [...r.children].filter(e => e.dataset.barItem && vis(e)).map(e => e.dataset.barItem), menu: m ? [...m.children].filter(e => e.dataset.barItem && vis(e)).map(e => e.dataset.barItem) : [],
                hidden: [...r.querySelectorAll('[data-bar-hidden]')].map(e => e.dataset.barItem), lastCfg: !!m?.lastElementChild?.hasAttribute('data-bar-cfg'),
                cadres: !!m?.querySelector('[data-cadres-page]'), tops: [...new Set([...r.children].filter(e => vis(e) && e.getBoundingClientRect().width).map(e => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)))],
                sw: r.scrollWidth - r.clientWidth, right: Math.max(...[...r.children].filter(vis).map(e => e.getBoundingClientRect().right)), doc: document.documentElement.scrollWidth - innerWidth}; }, sel);
        /** ⋯ → « ⚙ Réorganiser cette barre… » (le menu de l'app, ou le ⋯ ouvert tel quel quand il a un champ) */
        const openCfg = async (pg = p, sel = STRIP) => {
            await pg.click(`${sel} > details.ui-ph-more > summary`); await sleep(300);
            if (await pg.$('.ui-actmenu')) await pg.locator('.ui-actmenu button', {hasText: 'Réorganiser cette barre'}).click();
            else { assert.ok(await pg.isVisible(`${sel} > details.ui-ph-more[open] [data-bar-cfg]`), '« ⚙ Réorganiser » se voit dans le ⋯ ouvert'); await pg.$eval(`${sel} > details.ui-ph-more[open] [data-bar-cfg]`, e => e.scrollIntoView({block: 'nearest'})); await sleep(150); await pg.click(`${sel} > details.ui-ph-more[open] [data-bar-cfg]`); }
            await pg.waitForSelector(DLG + ' .order-row', {timeout: 10000}); await sleep(250); };
        const closeCfg = async (pg = p) => { if (await pg.$(DLG)) await pg.evaluate(() => document.querySelector('dialog.bar-cfg-dlg[open]')?.close()); await sleep(300); };
        const rows = (pg = p) => pg.$$eval(DLG + ' .order-row[data-order-key]', rs => rs.map(r => ({k: r.dataset.orderKey, st: r.querySelector('[data-hh-st].is-active')?.dataset.hhSt, name: r.querySelector('b')?.textContent.trim()})));
        const setSt = async (id, st, pg = p) => { await pg.click(`${DLG} .order-row[data-order-key="${id}"] [data-hh-st="${st}"]`); await sleep(600); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(800); };

        await t('Graphiques › Arbre des descendants : ⋯ avec « 🖼 Cadres de la page… » et « ⚙ Réorganiser cette barre… » au bout', async () => {
            await p.evaluate(() => localStorage.removeItem('lcnda-barres'));
            await graph();
            const b = await bar();
            assert.strictEqual(b.key, 'outils:graphiques:descendants');
            assert.ok(b.lastCfg, '« ⚙ Réorganiser » au bout du ⋯ : ' + JSON.stringify(b));
            assert.ok(b.cadres, '« 🖼 Cadres de la page… » dans le même ⋯');
            assert.strictEqual(await p.$$eval(`${STRIP} details.ui-ph-more`, ds => ds.length), 1, 'un seul ⋯');
            assert.ok(b.row.includes('#graph-depth'), 'Générations dans la barre');
            assert.ok(b.doc <= 0, 'rien ne déborde : ' + JSON.stringify(b));
        });
        let R = [];
        await t('la fenêtre : chaque place de la barre, un champ avec son étiquette, le zoom d’un seul bloc', async () => {
            await openCfg();
            R = await rows();
            const names = R.map(r => r.name).join(' | ');
            for (const re of [/^Générations$/, /^Zoom$/, /avec les animaux/, /Portraits/, /Repères/, /Exporter/, /Imprimer/, /Grand format/, /Enregistrer la vue/, /Plein écran/, /Choisir dans Personnes/, /Comparer deux arbres/, /Cadres de la page/])
                assert.ok(R.some(r => re.test(r.name)), `${re} dans la fenêtre : ${names}`);
            assert.ok(!R.some(r => /Réorganiser/.test(r.name)), '« ⚙ Réorganiser » n’est pas dans la liste');
            assert.ok(!R.some(r => /^[−＋+]$/.test(r.name)), '− et + ne sont pas à part (le zoom bouge d’un bloc) : ' + names);
            const zoom = await p.$eval(`${STRIP} [data-bar-item]:has(#graph-zoom)`, e => ({kids: !!e.querySelector('#graph-zoom-out') && !!e.querySelector('#graph-zoom-in')}));
            assert.ok(zoom.kids, 'le zoom : −, curseur et + ensemble');
            const marks = await p.$eval(`${STRIP} [data-bar-item]:has(#gp-marks)`, e => !!e.querySelector('#gp-marks-n'));
            assert.ok(marks, '« 🧷 Repères » et son compte ensemble');
        });
        await t('« Masqué » : « Choisir dans Personnes » n’est plus nulle part ; ↶ Annuler le remet ; « Dans ⋯ » : « 🖨 Imprimer » dans le ⋯', async () => {
            await setSt('#graph-person', 'hidden');
            let b = await bar(); assert.ok(b.hidden.includes('#graph-person') && !b.row.includes('#graph-person') && !b.menu.includes('#graph-person'), JSON.stringify(b));
            assert.strictEqual(await p.$eval('#graph-person', e => getComputedStyle(e).display), 'none');
            await toastUndo('Barre d’actions');
            b = await bar(); assert.ok(!b.hidden.includes('#graph-person'), '↶ ' + JSON.stringify(b));
            await setSt('#graph-person', 'hidden');
            const print = R.find(r => /Imprimer/.test(r.name)).k;
            await setSt(print, 'menu');
            b = await bar(); assert.ok(b.menu.includes(print) && !b.row.includes(print), JSON.stringify(b));
            await closeCfg();
        });
        await t('gardé après rechargement (cette barre-là : « outils:graphiques:descendants »)', async () => {
            const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('lcnda-barres') || '{}'));
            assert.strictEqual(saved['outils:graphiques:descendants']?.st?.['#graph-person'], 'hidden', JSON.stringify(saved));
            await p.reload(); await p.waitForFunction(READY, null, {timeout: 30000}); await graph();
            const b = await bar(); const print = R.find(r => /Imprimer/.test(r.name)).k;
            assert.ok(b.hidden.includes('#graph-person') && b.menu.includes(print), JSON.stringify(b));
            assert.ok(await p.$eval('#graph-person', e => getComputedStyle(e).display === 'none'), 'toujours caché');
        });
        await t('le ⋯ ouvert tel quel : un champ (liste, case) s’en sert sans que le menu se ferme', async () => {
            await p.evaluate(() => localStorage.setItem('lcnda-barres', JSON.stringify({'outils:graphiques:descendants': {order: [], st: {'#graph-depth': 'menu'}}})));
            await graph();
            await p.click(`${STRIP} > details.ui-ph-more > summary`); await sleep(300);
            assert.ok(!await p.$('.ui-actmenu') && await p.$(`${STRIP} > details.ui-ph-more[open]`), 'ouvert tel quel (un champ dedans)');
            assert.ok(await p.isVisible(`${STRIP} > details.ui-ph-more[open] #graph-depth`), 'la liste « Générations » se voit dans le ⋯');
            await p.click(`${STRIP} > details.ui-ph-more[open] #graph-depth`); await sleep(200);
            assert.ok(await p.$(`${STRIP} > details.ui-ph-more[open]`), 'toujours ouvert après un clic sur la liste');
            const box = await p.$eval(`${STRIP} > details.ui-ph-more > .ui-ph-menu`, e => { const r = e.getBoundingClientRect(); return {l: r.left, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight}; });
            assert.ok(box.l >= 0 && box.r <= box.w && box.b <= box.h + 1, 'le menu tient dans l’écran : ' + JSON.stringify(box));
            await p.keyboard.press('Escape'); await sleep(200);
            await p.evaluate(() => localStorage.removeItem('lcnda-barres'));
        });
        await t('Carte : un ⋯ avec « ⚙ Réorganiser cette barre… » ; « 👑 Territoires d’autrefois » et son année : une seule place ; la page ne déborde pas', async () => {
            await carte();
            const b = await bar(p, '.map-layout .tool-strip');
            assert.strictEqual(b.key, 'outils:carte'); assert.ok(b.lastCfg, JSON.stringify(b));
            assert.ok(b.doc <= 0, 'la page ne déborde pas : ' + JSON.stringify(b));
            await openCfg(p, '.map-layout .tool-strip');
            const r = await rows();
            const names = r.map(x => x.name).join(' | ');
            for (const re of [/Territoires d’autrefois/, /Châteaux/, /Enquêtes photo/, /Recentrer/, /Exporter/, /Imprimer/, /Dessiner cette carte/, /Enregistrer la vue/, /Plein écran/, /Film de la famille/])
                assert.ok(r.some(x => re.test(x.name)), `${re} : ${names}`);
            const terr = await p.$('.map-layout .tool-strip [data-bar-item]:has([data-cht-layer]):has([data-cht-myear])');
            assert.ok(terr, 'l’interrupteur et l’année : une seule place');
            assert.ok(!r.some(x => x.name === 'Année des territoires'), 'l’année n’est pas à part : ' + names);
            await closeCfg();
        });
        await t('Statistiques et Diagrammes : un ⋯ avec « ⚙ Réorganiser cette barre… »', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.graphMode = 'stats'; A.setModule('graphiques'); });
            await p.waitForSelector(`${STRIP}[data-bar-key="outils:graphiques:stats"] > details.ui-ph-more [data-bar-cfg]`, {state: 'attached', timeout: 20000});
            await p.evaluate(() => window.LCNDA_APP.setModule('diagrammes'));
            await p.waitForSelector('#workspace .dgo-bar[data-bar-key="outils:diagrammes"] > details.ui-ph-more [data-bar-cfg]', {state: 'attached', timeout: 20000}); await sleep(500);
            await openCfg(p, '#workspace .dgo-bar');
            const r = await rows();
            assert.ok(r.some(x => /Filtrer/.test(x.name)) && r.some(x => /Choisir/.test(x.name)) && r.some(x => /Trier/.test(x.name)), r.map(x => x.name).join(' | '));
            await closeCfg();
        });
        await t('une enquête : la barre « PIÈCES — Médias évalués » (4 boutons) a son ⋯ et « ⚙ Réorganiser cette barre… »', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = 1; A.state.investigationFolderId = 0; A.setModule('enquetes'); });
            const SEL = '#workspace .section-title > .page-actions[data-bar-key="outils:enquetes:pieces"]';
            await p.waitForSelector(`${SEL} > details.ui-ph-more [data-bar-cfg]`, {state: 'attached', timeout: 20000}); await sleep(500);
            const b = await bar(p, SEL); assert.ok(b.row.includes('#new-investigation-folder') && b.row.includes('#upload-investigation-media') && b.lastCfg, JSON.stringify(b));
            await openCfg(p, SEL);
            assert.ok((await rows()).some(x => /Nouveau média/.test(x.name)));
            await closeCfg();
            await p.evaluate(() => { window.LCNDA_APP.state.currentInvestigationId = 0; });
        });
        const pillCheck = async pg => {
            await pg.evaluate(() => { const A = window.LCNDA_APP; A.state.enquetesTab = 'photo'; A.state.currentInvestigationId = 0; A.setModule('enquetes'); });
            await pg.waitForSelector('#workspace [data-eps-row] .ep-pill', {timeout: 20000}); await sleep(600);
            await pg.hover('#workspace [data-eps-row] .ui-card-thumb'); await sleep(300);
            return pg.evaluate(() => [...document.querySelectorAll('#workspace [data-eps-row]')].map(card => {
                const pill = card.querySelector('.ep-pill'), pr = pill.getBoundingClientRect();
                const hit = [...card.querySelectorAll('.pb-more, button, summary, input, .ui-badge')].filter(e => !pill.contains(e) && !e.matches('.ui-card-thumb') && getComputedStyle(e).display !== 'none').map(e => [e, e.getBoundingClientRect()])
                    .filter(([, r]) => r.width && r.right > pr.left && r.left < pr.right && r.bottom > pr.top && r.top < pr.bottom).map(([e]) => e.className || e.tagName);
                const th = card.querySelector('.ui-card-thumb').getBoundingClientRect();
                return {hit, inThumb: pr.left >= th.left && pr.right <= th.right && pr.top >= th.top && pr.bottom <= th.bottom, more: !!card.querySelector(':scope > .pb-more'), text: pill.textContent};
            }));
        };
        await t('Enquêtes photo, 1440 px clair : « 🔎 N » sur l’image, sans toucher le ⋯ du bloc ni rien d’autre', async () => {
            const r = await pillCheck(p);
            assert.ok(r.length === 3, JSON.stringify(r));
            r.forEach(x => { assert.deepStrictEqual(x.hit, [], 'rien sous la pastille : ' + JSON.stringify(x)); assert.ok(x.inThumb, 'sur l’image : ' + JSON.stringify(x)); assert.match(x.text, /🔎 \d/); });
        });
        await t('390 px, clair et sombre : Graphiques et Carte : la page ne déborde pas, ⋯ se voit ; « 🔎 N » ne touche rien (sombre)', async () => {
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); watch(q);
                await q.goto(base); await q.waitForFunction(READY, null, {timeout: 30000});
                await q.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await graph(q);
                let b = await bar(q); assert.ok(b.doc <= 0, `${theme} graphiques : ${JSON.stringify(b)}`);
                assert.ok(await q.$eval(`${STRIP} > details.ui-ph-more > summary`, e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.width > 0; }), `${theme} : le ⋯ des graphiques se voit (collé à droite)`);
                await openCfg(q);
                const over = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `${theme} : la fenêtre déborde`);
                await closeCfg(q);
                await carte(q);
                b = await bar(q, '.map-layout .tool-strip'); assert.ok(b.doc <= 0, `${theme} carte : ${JSON.stringify(b)}`);
                const more = await q.$eval('.map-layout .tool-strip > details.ui-ph-more > summary', e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.width > 0; });
                assert.ok(more, `${theme} : le ⋯ de la carte se voit (collé à droite)`);
                if (theme === 'dark') {
                    const r = await pillCheck(q);
                    r.forEach(x => { assert.deepStrictEqual(x.hit, [], 'rien sous la pastille : ' + JSON.stringify(x)); assert.ok(x.inThumb); });
                    assert.ok(await q.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Enquêtes photo : pas de débordement');
                }
                await c2.close();
            }
        });
        await t('aucune erreur JavaScript, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
