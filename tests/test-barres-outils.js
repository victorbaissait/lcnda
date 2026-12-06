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
 *  3. Le ⋯ : un seul aspect (celui du menu de l'app) ; un interrupteur dans ⋯ garde son interrupteur et marche ; un bouton devient une ligne
 *     (icône, nom, raccourci) ; « ⚙ Réorganiser » pas grisé ; « 🖼 Cadres de la page… » mis dans la barre n'est plus dans ⋯ ; l'ordre du ⋯
 *     (↓ au clavier, ⠿ glisser) gardé, « ↺ Revenir au réglage d'origine » + ↶ Annuler ; l'aide « Molette… » se cache ou va dans ⋯ ;
 *     l'en-tête montre « Pierre MAZAUD », jamais « Personne #1 » (et plus aucun modèle « Personne #… » dans le code) ; 390 px clair et sombre.
 *  4. Les barres suivent la base et « 💾 Réglages enregistrés » : « genealogie-barres » arrive dans app_settings ; un ensemble « toute l'app »
 *     remet la barre et l'ordre du ⋯ après tout remis comme au départ ; l'ancien « lcnda-barres » est repris une fois (même sur un ordinateur
 *     déjà passé par la première reprise) ; les réglages des listes (tri, Liste | Fiches, filtres) vont aussi dans la base, sans la recherche tapée.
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

    await t('jamais « Personne #N » à l’écran : plus aucun modèle « Personne #… » dans le code (JS, PHP) ; la règle est écrite', () => {
        const bad = [];
        const scan = dir => fs.readdirSync(path.join(root, dir)).filter(f => /\.(js|php)$/.test(f)).forEach(f => {
            read(path.join(dir, f)).split('\n').forEach((line, i) => {
                const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
                if (/i18n\(\s*'Personne #\{|['"`]Personne #['"]?\s*(\.|\+)|`Personne #\$\{|'Fiche #\{id\}'|`Fiche n° \$\{/.test(code)) bad.push(`${dir}/${f}:${i + 1}`);
            });
        });
        ['assets/js', 'lib'].forEach(scan);
        assert.deepStrictEqual(bad, [], 'des « Personne #N » montrés à l’écran');
        assert.ok(!/'Personne #' \./.test(read('api.php')), 'api.php');
        const app = read('assets/js/app.js');
        assert.match(app, /function summaryFromState\(\)\{[^\n]*unknownName:true\}/, 'une fiche pas chargée n’a plus le nom « Personne #N »');
        assert.match(app, /async function ensurePersonName\(id\)/); assert.match(app, /function personNameSlot\(id\)/);
        assert.match(read('assets/js/app-graphiques.js'), /current\.unknownName&&state\.currentPersonId\)current=\(await window\.LCNDA_APP\.ensurePersonName/, 'Graphiques : le nom est demandé');
        assert.match(read('docs/REGLES-INTERFACE.md'), /Personne #/, 'la règle dans REGLES-INTERFACE.md');
        assert.match(read('assets/js/heritage-cadres-pages.js'), /bars\?\.holds\?\.\(from, '\[data-cadres-page\]/, 'une place à un seul endroit (« 🖼 Cadres de la page… »)');
    });

    await t('les barres et les réglages des listes suivent la base : clé « genealogie-barres », reprise de « lcnda-barres », plus dans VOLATILE, nom clair', () => {
        assert.match(read('assets/js/app-barres.js'), /const KEY = 'genealogie-barres'/);
        const app = read('assets/js/app.js');
        assert.match(app, /'lcnda-barres':'genealogie-barres'/, 'SETTING_RENAMES');
        assert.match(app, /WAVE2=new Set\(\['lcnda-barres','lcnda-tresors-groups'\]\)/, 'reprise à part (déjà « v1 » ailleurs)');
        assert.match(app, /'lcnda-tresors-groups':'genealogie-tresors-groups'/, 'les dossiers des Trésors suivent la base, comme ceux des Listes');
        assert.match(read('assets/js/heritage-tresors.js'), /key: 'genealogie-tresors-groups'/);
        assert.match(app, /LIST_KEY=\/\^lcnda-\(sort\|view\|listbar\):/, 'les listes suivent la base (app.js)');
        assert.match(read('lib/settings.php'), /lcnda-\(sort\|view\|listbar\):\[A-Za-z0-9_:\.-\]\{1,120\}\$\|\^lcnda-ld:/, 'même règle côté serveur');
        const vol = read('assets/js/app-pages.js').match(/const VOLATILE = (\/.*\/);/)[1];
        assert.ok(!/barres/.test(vol), 'plus dans VOLATILE (K2) : ' + vol);
        assert.match(read('assets/js/app-maintenance.js'), /'genealogie-barres':'Barres d’actions/, 'un nom clair dans « Ce que j’ai changé »');
        assert.match(read('assets/js/heritage-studio.js'), /'lcnda-settings-renamed-v2'/, 'la marque n’est pas un réglage');
        assert.match(read('lib/verrou_page.php'), /lcnda-\(sort\|view\|listbar\|ld\):/, 'la page verrouillée efface aussi les réglages des listes venus de la base');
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
            try { await pg.waitForSelector(`${STRIP}[data-bar-key] > details.ui-ph-more [data-bar-cfg]`, {state: 'attached', timeout: 20000}); }
            catch (e) { throw new Error(e.message.split('\n')[0] + ' — ' + JSON.stringify(await pg.evaluate(s => { const r = document.querySelector(s); return {module: window.LCNDA_APP.state.module, body: document.body.className, html: document.documentElement.className, guest: !!window.LCNDA_GUEST, key: r?.dataset.barKey, on: r?.classList.contains('bar-on'), kids: [...(r?.children || [])].map(e => e.tagName + (e.dataset.barItem ? '[' + e.dataset.barItem + ']' : '')).join(' '), menu: [...(r?.querySelectorAll(':scope > details.ui-ph-more > .ui-ph-menu > *') || [])].map(e => e.dataset.barItem || e.className).join(' ')}; }, STRIP))); }
            await sleep(900); };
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
            await p.evaluate(() => localStorage.removeItem('genealogie-barres'));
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
            const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-barres') || '{}'));
            assert.strictEqual(saved['outils:graphiques:descendants']?.st?.['#graph-person'], 'hidden', JSON.stringify(saved));
            await p.reload(); await p.waitForFunction(READY, null, {timeout: 30000}); await graph();
            const b = await bar(); const print = R.find(r => /Imprimer/.test(r.name)).k;
            assert.ok(b.hidden.includes('#graph-person') && b.menu.includes(print), JSON.stringify(b));
            assert.ok(await p.$eval('#graph-person', e => getComputedStyle(e).display === 'none'), 'toujours caché');
        });
        await t('le ⋯ ouvert tel quel : un champ (liste, case) s’en sert sans que le menu se ferme', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-barres', JSON.stringify({'outils:graphiques:descendants': {order: [], st: {'#graph-depth': 'menu'}}})));
            await graph();
            await p.click(`${STRIP} > details.ui-ph-more > summary`); await sleep(300);
            assert.ok(!await p.$('.ui-actmenu') && await p.$(`${STRIP} > details.ui-ph-more[open]`), 'ouvert tel quel (un champ dedans)');
            assert.ok(await p.isVisible(`${STRIP} > details.ui-ph-more[open] #graph-depth`), 'la liste « Générations » se voit dans le ⋯');
            await p.click(`${STRIP} > details.ui-ph-more[open] #graph-depth`); await sleep(200);
            assert.ok(await p.$(`${STRIP} > details.ui-ph-more[open]`), 'toujours ouvert après un clic sur la liste');
            const box = await p.$eval(`${STRIP} > details.ui-ph-more > .ui-ph-menu`, e => { const r = e.getBoundingClientRect(); return {l: r.left, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight}; });
            assert.ok(box.l >= 0 && box.r <= box.w && box.b <= box.h + 1, 'le menu tient dans l’écran : ' + JSON.stringify(box));
            await p.keyboard.press('Escape'); await sleep(200);
            await p.evaluate(() => localStorage.removeItem('genealogie-barres'));
        });
        /* ── ⋯ : des lignes de menu (interrupteur gardé), une place à un seul endroit, l'ordre du ⋯, l'aide de la souris, jamais « Personne #N » ── */
        const KEY_D = 'outils:graphiques:descendants';
        const setPrefs = async (v, pg = p) => { await pg.evaluate(([k, v]) => { const o = JSON.parse(localStorage.getItem('genealogie-barres') || '{}'); if (v) o[k] = v; else delete o[k]; localStorage.setItem('genealogie-barres', JSON.stringify(o)); }, [KEY_D, v]); };
        const openMore = async (pg = p) => { await pg.click(`${STRIP} > details.ui-ph-more > summary`); await sleep(350); };
        const closeMore = async (pg = p) => { await pg.keyboard.press('Escape'); await pg.evaluate(() => document.querySelectorAll('#workspace .tool-strip > details.ui-ph-more[open]').forEach(d => d.removeAttribute('open'))); await sleep(200); };
        /** le ⋯ ouvert tel quel : chaque ligne (son allure) */
        const menuLook = (pg = p) => pg.evaluate(s => { const m = document.querySelector(`${s} > details.ui-ph-more[open] > .ui-ph-menu`); if (!m) return null; const cs = getComputedStyle(m);
            const line = el => { const c = getComputedStyle(el), ico = el.querySelector('.bar-mi-ico'), sw = el.querySelector('input[type="checkbox"] + i'), swc = sw && getComputedStyle(sw), r = el.getBoundingClientRect();
                return {id: el.dataset.barItem || (el.hasAttribute('data-bar-cfg') ? 'cfg' : ''), text: el.textContent.replace(/\s+/g, ' ').trim(), cls: el.className, display: c.display, bt: c.borderTopWidth, bg: c.backgroundColor, fs: c.fontSize, color: c.color, op: c.opacity,
                    ico: ico ? ico.textContent.trim() : null, icoLeft: ico ? Math.round(ico.getBoundingClientRect().left) : null, key: !!el.querySelector('.bar-mi-k'),
                    sw: sw ? {w: Math.round(sw.getBoundingClientRect().width), h: Math.round(sw.getBoundingClientRect().height), r: swc.borderTopLeftRadius, bg: swc.backgroundColor, right: Math.round(sw.getBoundingClientRect().right)} : null, right: Math.round(r.right), hidden: c.display === 'none'}; };
            return {border: cs.borderTopWidth + ' ' + cs.borderTopStyle + ' ' + cs.borderTopColor, shadow: cs.boxShadow, radius: cs.borderTopLeftRadius, lines: [...m.children].map(line).filter(x => !x.hidden),
                box: (() => { const r = m.getBoundingClientRect(); return {l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight}; })()}; }, STRIP);

        await t('Graphiques : l’en-tête montre le nom de la personne (« Pierre MAZAUD »), jamais « Personne #1 »', async () => {
            await setPrefs(null); await graph();
            const who = await p.$eval(`${STRIP} .gp-who`, e => e.textContent.trim());
            assert.strictEqual(who, 'Pierre MAZAUD');
            const all = await p.$eval('#workspace', e => e.innerText);
            assert.ok(!/Personne\s*(#|n°)\s*\d/.test(all), 'aucun « Personne #N » dans la page : ' + (all.match(/Personne\s*(#|n°)\s*\d+/) || [''])[0]);
        });
        await t('dans ⋯ : un interrupteur garde son interrupteur (🛡 Vue solidité, 🐾) et marche ; les boutons sont des lignes de menu (icône, nom, raccourci) ; « ⚙ Réorganiser » n’est pas grisé', async () => {
            await setPrefs({order: [], st: {'in:pv-tree': 'menu', '#graph-pets': 'menu', 'gp-print': 'menu', 'gp-poster': 'menu', 'gp-full': 'menu'}});
            await graph(); await openMore();
            assert.ok(!await p.$('.ui-actmenu') && await p.$(`${STRIP} > details.ui-ph-more[open]`), 'ouvert tel quel (des interrupteurs dedans)');
            const L = await menuLook();
            assert.match(L.border, /^2px solid rgb\(17, 17, 17\)$/, 'le cadre noir du menu de l’app : ' + L.border);
            assert.match(L.shadow, /5px 5px 0px/, 'l’ombre bleue décalée : ' + L.shadow); assert.strictEqual(L.radius, '0px');
            const by = id => L.lines.find(x => x.id === id);
            for (const id of ['in:pv-tree', '#graph-pets']) {
                const x = by(id); assert.ok(x, id + ' dans ⋯ : ' + JSON.stringify(L.lines.map(y => y.id)));
                assert.ok(/bar-mi-switch/.test(x.cls), 'une ligne à interrupteur : ' + JSON.stringify(x));
                assert.ok(x.sw && x.sw.w === 34 && x.sw.h === 20 && x.sw.r === '12px' && !/rgba\(0, 0, 0, 0\)|transparent/.test(x.sw.bg), 'l’interrupteur est dessiné : ' + JSON.stringify(x.sw));
                assert.ok(x.right - x.sw.right <= 16, 'l’interrupteur à droite de la ligne : ' + JSON.stringify(x));
            }
            assert.strictEqual(by('in:pv-tree').ico, '🛡'); assert.match(by('in:pv-tree').text, /Vue solidité/);
            for (const id of ['gp-print', 'gp-poster', 'gp-full']) {
                const x = by(id); assert.ok(x, id);
                assert.ok(x.display === 'flex' && x.bt === '0px' && x.fs === '14px' && x.bg === 'rgb(255, 255, 255)', 'une ligne de menu, pas un bouton nu ni un bouton de barre : ' + JSON.stringify(x));
                assert.ok(x.ico !== null && x.ico !== '', 'sa colonne d’icône : ' + JSON.stringify(x));
            }
            assert.strictEqual(by('gp-print').ico, '🖨'); assert.ok(by('gp-print').key, '« 🖨 Imprimer » : son raccourci (⌘P / Ctrl P) à droite');
            assert.match(by('gp-full').text, /Plein écran/, '⛶ : son nom écrit à côté');
            const lefts = L.lines.filter(x => x.icoLeft !== null).map(x => x.icoLeft);
            assert.ok(Math.max(...lefts) - Math.min(...lefts) <= 2, 'une seule colonne d’icônes : ' + JSON.stringify(L.lines.map(x => [x.id, x.icoLeft])));
            const cfg = L.lines.at(-1); assert.strictEqual(cfg.id, 'cfg', '« ⚙ Réorganiser » au bout');
            assert.ok(cfg.color === 'rgb(17, 17, 17)' && cfg.op === '1', '« ⚙ Réorganiser » comme les autres lignes, pas grisé : ' + JSON.stringify(cfg));
            // l'interrupteur marche, dans le ⋯
            const before = await p.$eval('[data-pv-tree]', e => e.checked);
            await p.click(`${STRIP} > details.ui-ph-more[open] > .ui-ph-menu > [data-bar-item="in:pv-tree"]`); await sleep(500);
            assert.strictEqual(await p.$eval('[data-pv-tree]', e => e.checked), !before, 'un clic sur la ligne bascule « 🛡 Vue solidité »');
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-tree-solidite')), before ? '0' : '1', 'et c’est gardé');
            assert.ok(await p.$(`${STRIP} > details.ui-ph-more[open]`), 'le ⋯ reste ouvert après un interrupteur');
            await p.click(`${STRIP} > details.ui-ph-more[open] > .ui-ph-menu > [data-bar-item="in:pv-tree"]`); await sleep(400);
            // de retour dans la barre : plus rien du menu (ni icône à part, ni raccourci)
            await closeMore(); await setPrefs(null); await graph();
            const back = await p.$eval(`${STRIP} [data-bar-item="gp-print"]`, e => ({deco: e.querySelectorAll('[data-bar-deco]').length, mi: e.classList.contains('bar-mi'), text: e.textContent.trim(), btn: e.classList.contains('button')}));
            assert.deepStrictEqual(back, {deco: 0, mi: false, text: '🖨 Imprimer', btn: true}, 'dans la barre : le bouton tel qu’il était');
        });
        await t('un seul endroit : « 🖼 Cadres de la page… » mis dans la barre n’est plus dans ⋯ (menu de l’app et ⋯ ouvert tel quel) ; masqué : nulle part', async () => {
            await setPrefs({order: [], st: {'cadres-page': 'button'}});
            await graph();
            let b = await bar(); assert.ok(b.row.includes('cadres-page') && !b.menu.includes('cadres-page'), JSON.stringify(b));
            await openMore();
            const items = await p.$$eval('.ui-actmenu .ui-actmenu-i', bs => bs.map(x => x.textContent.trim()));
            assert.ok(items.length, 'le menu de l’app s’ouvre');
            assert.ok(!items.some(x => /Cadres de la page/.test(x)), 'pas une 2ᵉ fois dans ⋯ : ' + items.join(' | '));
            await p.keyboard.press('Escape'); await sleep(200);
            // ⋯ ouvert tel quel (un interrupteur dedans) : pas de ligne ajoutée non plus
            await setPrefs({order: [], st: {'cadres-page': 'button', '#graph-pets': 'menu'}}); await graph(); await openMore();
            assert.strictEqual(await p.$$eval(`${STRIP} > details.ui-ph-more > .ui-ph-menu :is([data-cadres-page], [data-cadres-item])`, x => x.length), 0, 'rien de « Cadres » dans le ⋯ ouvert');
            assert.strictEqual(await p.$$eval(`${STRIP} [data-cadres-page]`, x => x.length), 1, 'une seule place « 🖼 Cadres de la page… »');
            await closeMore();
            await setPrefs({order: [], st: {'cadres-page': 'hidden'}}); await graph(); await openMore();
            const items2 = await p.$$eval('.ui-actmenu .ui-actmenu-i', bs => bs.map(x => x.textContent.trim()));
            assert.ok(!items2.some(x => /Cadres de la page/.test(x)), 'masqué : nulle part : ' + items2.join(' | '));
            await p.keyboard.press('Escape'); await sleep(200); await setPrefs(null);
        });
        await t('l’ordre du ⋯ : ↓ dans « Ordre dans le menu ⋯ » le change ; gardé après rechargement ; « ↺ Revenir au réglage d’origine » le remet (↶ Annuler) ; « ⚙ Réorganiser » reste au bout', async () => {
            await setPrefs({order: [], st: {'gp-print': 'menu', 'gp-poster': 'menu'}}); await graph();
            let b = await bar(); const first = b.menu.slice();
            assert.ok(first.length >= 3 && first.includes('gp-print') && first.includes('gp-poster') && first.includes('cadres-page'), JSON.stringify(b));
            await openCfg();
            const M = () => p.$$eval(`${DLG} [data-bar-mlist] .order-row[data-menu-key]`, rs => rs.map(r => r.dataset.menuKey));
            assert.deepStrictEqual(await M(), first, 'la liste du ⋯ dans l’ordre du ⋯');
            assert.ok(await p.$eval(`${DLG} [data-bar-mreset]`, e => e.disabled), '« Revenir au réglage d’origine » : rien à remettre');
            // ↓ au clavier sur la 1ʳᵉ ligne
            await p.focus(`${DLG} [data-bar-mlist] .order-row[data-menu-key="${first[0]}"] [data-hh-move="1"]`); await p.keyboard.press('Enter'); await sleep(700);
            const want = [first[1], first[0], ...first.slice(2)];
            assert.deepStrictEqual(await M(), want, 'la ligne est descendue');
            const saved = await p.evaluate(k => JSON.parse(localStorage.getItem('genealogie-barres') || '{}')[k], KEY_D);
            assert.deepStrictEqual(saved.menu, want, 'gardé (prefs.menu) : ' + JSON.stringify(saved));
            b = await bar(); assert.deepStrictEqual(b.menu, want, 'le ⋯ suit : ' + JSON.stringify(b)); assert.ok(b.lastCfg, '« ⚙ Réorganiser » au bout');
            assert.ok(!await p.$eval(`${DLG} [data-bar-mreset]`, e => e.disabled));
            // le glisser ⠿ dans la même liste
            await p.dragAndDrop(`${DLG} [data-bar-mlist] .order-row[data-menu-key="${want[2]}"] .order-grip`, `${DLG} [data-bar-mlist] .order-row[data-menu-key="${want[0]}"]`, {targetPosition: {x: 20, y: 2}}); await sleep(800);
            const dragged = await M(); assert.strictEqual(dragged[0], want[2], 'glissé en tête : ' + JSON.stringify(dragged));
            b = await bar(); assert.deepStrictEqual(b.menu, dragged, 'le ⋯ suit le glisser');
            await closeCfg();
            await p.reload(); await p.waitForFunction(READY, null, {timeout: 30000}); await graph();
            b = await bar(); assert.deepStrictEqual(b.menu, dragged, 'gardé après rechargement'); assert.ok(b.lastCfg);
            await openCfg();
            await p.click(`${DLG} [data-bar-mreset]`); await sleep(700);
            assert.deepStrictEqual(await M(), first, 'l’ordre de départ');
            b = await bar(); assert.deepStrictEqual(b.menu, first, 'le ⋯ aussi');
            assert.ok(!(await p.evaluate(k => JSON.parse(localStorage.getItem('genealogie-barres') || '{}')[k]?.menu, KEY_D)), 'plus d’ordre propre gardé');
            await toastUndo('Barre d’actions');
            b = await bar(); assert.deepStrictEqual(b.menu, dragged, '↶ Annuler remet l’ordre choisi');
            await closeCfg(); await setPrefs(null);
        });
        await t('l’aide « Molette : zoomer… » est une place de la barre : « Masqué » la cache, « Dans ⋯ » en fait une ligne d’aide ; visible au départ', async () => {
            await setPrefs(null); await graph();
            let b = await bar(); assert.ok(b.row.includes('.wheel-hint'), 'visible au départ : ' + JSON.stringify(b));
            await openCfg();
            const r = await rows(); const h = r.find(x => /Aide de la souris/.test(x.name));
            assert.ok(h && h.k === '.wheel-hint', 'dans la fenêtre, sous un nom clair : ' + r.map(x => x.name).join(' | '));
            await setSt('.wheel-hint', 'hidden');
            assert.strictEqual(await p.$eval(`${STRIP} .wheel-hint`, e => getComputedStyle(e).display), 'none', 'masquée');
            await setSt('.wheel-hint', 'menu');
            b = await bar(); assert.ok(b.menu.includes('.wheel-hint') && !b.row.includes('.wheel-hint'), JSON.stringify(b));
            await closeCfg(); await openMore();
            const L = await menuLook(); const x = L.lines.find(y => y.id === '.wheel-hint');
            assert.ok(x && /bar-mi-note/.test(x.cls) && /Molette/.test(x.text), 'une ligne d’aide dans ⋯ : ' + JSON.stringify(x));
            await closeMore(); await setPrefs(null);
        });
        /* ── 4. la base et « 💾 Réglages enregistrés » ── */
        const dbSetting = k => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', "$p = new PDO('sqlite:' . getenv('GENEALOGY_DATA_DIR') . '/genealogy.sqlite'); $s = $p->prepare('SELECT value FROM app_settings WHERE key=?'); $s->execute([$argv[1]]); $v = $s->fetchColumn(); echo json_encode($v === false ? null : $v);", k], {cwd: root, encoding: 'utf8', env});
            return JSON.parse(r.stdout.trim() || 'null'); };
        const dbJson = k => { const v = dbSetting(k); return v === null ? null : JSON.parse(v); };
        const ALL_SETS = '.ui-presets[data-ui-presets="apparence-tous-les-reglages"]';
        const allFrame = async () => { await p.evaluate(async () => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'look_layouts'; await A.setModule('maintenance'); }); // Réglages › Apparence › 💾 Réglages enregistrés
            const f = p.locator(ALL_SETS); await f.waitFor(); if (!/is-open/.test(await f.getAttribute('class'))) await f.locator('[data-ps-toggle]').click(); return f; };
        const MINE = {order: [], st: {'gp-print': 'menu', 'gp-poster': 'menu', '.wheel-hint': 'hidden', 'gp-full': 'button'}, menu: ['gp-poster', 'cadres-page', 'gp-print']};
        await t('la base : « genealogie-barres » (barre, ordre du ⋯, aide masquée) arrive dans app_settings ; les réglages d’une liste aussi, sans la recherche tapée', async () => {
            await setPrefs(MINE); await sleep(1600);
            assert.deepStrictEqual(dbJson('genealogie-barres')?.[KEY_D], MINE, 'dans app_settings');
            await p.evaluate(() => { localStorage.setItem('lcnda-sort:essai-barres', 'az'); localStorage.setItem('lcnda-listbar:essai-barres', JSON.stringify({q: 'MAZ', f: {pays: 'FR'}, sort: 'az', view: 'cards'})); });
            await sleep(1600);
            assert.strictEqual(dbSetting('lcnda-sort:essai-barres'), 'az', 'le tri d’une liste');
            assert.deepStrictEqual(dbJson('lcnda-listbar:essai-barres'), {f: {pays: 'FR'}, sort: 'az', view: 'cards'}, 'la barre d’une liste, sans la recherche tapée');
            await p.reload(); await p.waitForFunction(READY, null, {timeout: 30000});
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('lcnda-listbar:essai-barres')).q), 'MAZ', 'la recherche tapée reste sur cet ordinateur');
            await p.evaluate(() => { localStorage.removeItem('lcnda-sort:essai-barres'); localStorage.removeItem('lcnda-listbar:essai-barres'); }); await sleep(1600);
            assert.strictEqual(dbSetting('lcnda-sort:essai-barres'), null, 'retiré de la base aussi');
        });
        await t('« 💾 Réglages enregistrés : toute l’app » : la barre et l’ordre du ⋯ enregistrés, tout remis comme au départ, puis l’ensemble appliqué : tout revient', async () => {
            try {
            await setPrefs(MINE); await sleep(300);
            let f = await allFrame();
            await f.locator('[data-ps-new]').click(); await f.locator('[data-ps-name]').fill('Barres VALOMBRE'); await f.locator('[data-ps-ok]').click();
            await f.locator('.ui-presets-name b', {hasText: 'Barres VALOMBRE'}).first().waitFor();
            const set = (await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-settings-profiles') || '[]'))).find(x => x.name === 'Barres VALOMBRE');
            assert.deepStrictEqual(JSON.parse(set.settings['genealogie-barres'])[KEY_D], MINE, 'dans l’ensemble');
            // tout remis comme au départ
            await p.evaluate(() => localStorage.removeItem('genealogie-barres')); await sleep(1600);
            assert.strictEqual(dbSetting('genealogie-barres'), null, 'retiré de la base');
            await p.reload(); await p.waitForFunction(READY, null, {timeout: 30000}); await graph();
            let b = await bar(); assert.ok(b.row.includes('.wheel-hint') && !b.menu.includes('gp-print'), 'comme au départ : ' + JSON.stringify(b));
            // appliquer l’ensemble
            f = await allFrame();
            const row = f.locator('li[data-i]', {has: p.locator('.ui-presets-name b', {hasText: /^Barres VALOMBRE$/})});
            await row.locator('[data-ps-apply]').click();
            await Promise.all([p.waitForNavigation({waitUntil: 'load', timeout: 15000}), p.locator('dialog.confirm-box-dialog[open] button', {hasText: 'Appliquer'}).click()]);
            await p.waitForFunction(READY, null, {timeout: 30000}); await sleep(1200);
            assert.deepStrictEqual(dbJson('genealogie-barres')?.[KEY_D], MINE, 'de retour dans la base');
            await graph(); b = await bar();
            assert.deepStrictEqual(b.menu.filter(x => MINE.menu.includes(x)), MINE.menu, 'l’ordre du ⋯ : ' + JSON.stringify(b));
            assert.ok(b.hidden.includes('.wheel-hint') && b.row.includes('gp-full') && b.lastCfg, 'la barre : ' + JSON.stringify(b));
            } finally { await p.evaluate(() => localStorage.removeItem('genealogie-barres')).catch(() => {}); await sleep(1600); }
        });
        await t('l’ancien « lcnda-barres » (ordinateur déjà passé par la première reprise) : repris une fois sous « genealogie-barres », envoyé à la base, l’ancien retiré', async () => {
            assert.strictEqual(dbSetting('genealogie-barres'), null);
            const OLD = {[KEY_D]: {order: [], st: {'gp-full': 'hidden', 'gp-print': 'menu'}, menu: ['gp-print', 'cadres-page']}};
            const c3 = await browser.newContext({viewport: {width: 1440, height: 900}});
            await c3.addInitScript(v => { if (sessionStorage.getItem('essai-reprise')) return; sessionStorage.setItem('essai-reprise', '1'); localStorage.setItem('lcnda-settings-renamed-v1', '1'); localStorage.setItem('lcnda-barres', v); }, JSON.stringify(OLD));
            const q = await c3.newPage(); watch(q);
            try {
                await q.goto(base); await q.waitForFunction(READY, null, {timeout: 30000});
                const ls = await q.evaluate(() => ({keys: Object.keys(localStorage), v: localStorage.getItem('genealogie-barres'), flag: localStorage.getItem('lcnda-settings-renamed-v2')}));
                assert.deepStrictEqual(JSON.parse(ls.v), OLD, 'repris sous le nouveau nom');
                assert.ok(!ls.keys.includes('lcnda-barres'), 'l’ancienne clé retirée : ' + ls.keys.filter(k => /barres/.test(k)));
                assert.strictEqual(ls.flag, '1', 'une seule fois');
                await sleep(1600); assert.deepStrictEqual(dbJson('genealogie-barres'), OLD, 'dans la base');
                await graph(q); const b = await bar(q);
                assert.ok(b.hidden.includes('gp-full') && b.menu.indexOf('gp-print') === 0, 'la barre d’avant : ' + JSON.stringify(b));
                await q.evaluate(() => localStorage.removeItem('genealogie-barres')); await sleep(1600);
            } finally { await c3.close(); }
            assert.strictEqual(dbSetting('genealogie-barres'), null);
        });
        await t('390 px, clair et sombre : le ⋯ avec ses interrupteurs tient dans l’écran, l’interrupteur est dessiné, la page ne déborde pas', async () => {
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); watch(q);
                await q.goto(base); await q.waitForFunction(READY, null, {timeout: 30000});
                await q.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await setPrefs({order: [], st: {'in:pv-tree': 'menu', '#graph-pets': 'menu', 'gp-print': 'menu'}}, q);
                await graph(q);
                assert.strictEqual(await q.$eval(`${STRIP} .gp-who`, e => e.textContent.trim()), 'Pierre MAZAUD', theme + ' : le nom');
                await openMore(q);
                const L = await menuLook(q);
                assert.ok(L && L.box.l >= 0 && L.box.r <= L.box.w + 1 && L.box.t >= 0 && L.box.b <= L.box.h + 1, `${theme} : le menu tient dans l’écran : ${JSON.stringify(L && L.box)}`);
                const sw = L.lines.find(x => x.id === 'in:pv-tree')?.sw;
                assert.ok(sw && sw.w === 34 && sw.h === 20, `${theme} : l’interrupteur dessiné : ${JSON.stringify(sw)}`);
                if (theme === 'dark') assert.ok(!/rgb\(255, 255, 255\)/.test(L.lines.find(x => x.id === 'gp-print').bg), 'sombre : les lignes ne sont pas blanches');
                assert.ok(await q.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, `${theme} : pas de débordement`);
                await c2.close();
            }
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
