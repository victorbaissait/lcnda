#!/usr/bin/env node
/* ⋯ et 🖌 de chaque bloc de la « Fiche d'un village » (assets/js/village-blocs-menu.js, crochets dans heritage-more.js).
 *  · le 🖌 « Cadre… » et le ⋯ sont DANS le bloc (jamais sur son trait ni son ombre), sur la ligne du titre, 32 à 40 px, avec un nom ;
 *  · ⋯ : « 📏 Taille de ce bloc… », « 👁 Ne plus afficher ce bloc… », « 🧺 Ajouter au panier », « 🖌 Cadre de ce bloc… », « Réorganiser ce menu… » ;
 *  · taille « Sur toutes les fiches de village » / « Sur la fiche de Valombre seulement », sur deux communes ; choix retenu ; aperçu, Annuler ;
 *  · ne plus afficher + ↶ Annuler ; point bleu « Rangement propre à cette fiche », « ↺ Reprendre celui de toutes les fiches » ;
 *  · au panier : un lieu (la commune) avec le texte du bloc ; consultation (kiosque) : ni 🖌 ni ⋯ ; 390 px : rien ne dépasse ; pas d'erreur.
 * Base temporaire, php -S + Playwright, sans Internet.   node tests/test-village-blocs-menu.js */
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
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const t = async (name, fn) => { if (ONLY && !ONLY.test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const phpPath = findPhp([devBundledPhp()]) || 'php';
const VKEY = 'genealogie-village-layout', XKEY = 'genealogie-village-fiches', PREF = 'genealogie-village-blocs-portee';
const VAL = '99001', COMBE = '99002';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-vbm-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1'};
    // chaque outil en ligne lit un dossier vide : rien ne part sur Internet (comme tests/test-fiche-village-organiser.js)
    const offline = path.join(tmp, 'hors-ligne'); fs.mkdirSync(offline);
    for (const k of ['BA', 'BNF', 'BO', 'BR', 'CC', 'CELEB', 'CL', 'CPLUS', 'CX', 'DICOTOPO', 'ELECTIONS', 'ESP', 'GOV', 'GP', 'HIST', 'IIIF', 'INSEE', 'L10O', 'L10T', 'L10V', 'L9A', 'L9B', 'LP', 'METEO', 'MR', 'OPENARCH', 'PM', 'PRENOMS', 'TD', 'TELECHA', 'TM', 'TN', 'TR', 'UKUS']) env[`LCNDA_TEST_${k}_DIR`] = offline;
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,occupation) VALUES(1,'Jean','MAZAUD','male','deceased',1,'meunier'),(2,'Marie','LACOMBE','female','deceased',0,'couturière'),(3,'Pierre','DURAND','male','deceased',0,'laboureur')");
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin4_code) VALUES(1,'Valombre','Corrèze','France',45.27,1.77,'99001'),(2,'Combelune','Corrèze','France',45.30,1.80,'99002')");
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$ins = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)");
foreach ([[1,'BIRT',1840,1],[1,'DEAT',1915,1],[2,'BIRT',1845,1],[2,'DEAT',1920,2],[3,'BIRT',1870,2],[3,'DEAT',1940,2]] as [$p,$g,$y,$pl]) $ins->execute([$p,$t($g),(string)$y,$y,(string)$y,$pl]);
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // pas d'Internet dans l'essai
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|ERR_FAILED/.test(m.text())) errs.push('[console] ' + m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.villageLayoutApi && window.LCNDA_EXT?.villageBlocs && window.LCNDA_UI?.menus, null, {timeout: 60000});
        await p.goto(base); await ready();
        const openVillage = async key => {
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(() => document.querySelectorAll('#workspace .h-village').forEach(x => x.setAttribute('data-vbm-old', ''))); // (la même commune : attendre la fiche redessinée)
            await p.evaluate(k => { const A = window.LCNDA_APP; A.state.listType = 'villages'; A.state.hVillage = k; A.state.workspaceToken = (A.state.workspaceToken || 0) + 1; A.setModule('listes'); }, key);
            await p.waitForFunction(k => document.querySelector(`#workspace .h-village[data-vkey="${k}"]:not([data-vbm-old]) .h-village-flow [data-vsec="church"]`), key, {timeout: 20000});
            let last = -1; // les autres outils posent leurs parties un peu après : on attend que ça se calme
            for (let i = 0; i < 40; i++) { const n = await p.evaluate(() => document.querySelector('#workspace .h-village')?.innerHTML.length || 0); if (n === last) break; last = n; await sleep(250); }
        };
        const ls = k => p.evaluate(x => JSON.parse(localStorage.getItem(x) || 'null'), k);
        const span = id => p.evaluate(k => { const el = document.querySelector(`#workspace .h-village-flow > [data-vsec="${k}"]`); return el ? String(el.style.getPropertyValue('--vspan')).trim() : null; }, id);
        const shown = id => p.evaluate(k => { const el = document.querySelector(`#workspace .h-village-flow > [data-vsec="${k}"]`); return !!el && !el.hidden && getComputedStyle(el).display !== 'none'; }, id);
        const dot = () => p.evaluate(() => !!document.querySelector('#workspace .h-village > [data-vbm-own]'));
        const menuOf = async id => {
            await p.evaluate(() => document.querySelectorAll('.ui-actmenu').forEach(m => m.remove()));
            await p.evaluate(k => { const b = document.querySelector(`#workspace [data-vsec="${k}"] [data-vbm-more]`); if (!b) throw new Error('pas de ⋯ sur ' + k); b.scrollIntoView({block: 'center'}); b.click(); }, id);
            await p.waitForSelector('.ui-actmenu', {timeout: 5000});
            return p.$$eval('.ui-actmenu button', bs => bs.map(b => b.textContent.replace(/\s+/g, ' ').trim()));
        };
        const clickMenu = re => p.evaluate(r => [...document.querySelectorAll('.ui-actmenu button')].find(b => new RegExp(r).test(b.textContent)).click(), re);
        const toastText = () => p.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' | '));
        const toastUndo = async re => {
            await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(600);
        };
        const clearToasts = () => p.evaluate(() => document.querySelectorAll('.ui-toast').forEach(x => x.remove()));
        /** le 🖌 et le ⋯ de chaque bloc : dans le cadre du bloc, à l'intérieur de son trait */
        const geometry = () => p.evaluate(() => [...document.querySelectorAll('#workspace .h-village-flow > [data-vsec]')].filter(el => el.querySelector('[data-vbm-tools]') && getComputedStyle(el).display !== 'none').map(el => {
            const box = el.querySelector('[data-vbm-tools]'), fr = box.parentElement, cs = getComputedStyle(fr), r = fr.getBoundingClientRect();
            const inner = {l: r.left + parseFloat(cs.borderLeftWidth), t: r.top + parseFloat(cs.borderTopWidth), r: r.right - parseFloat(cs.borderRightWidth), b: r.bottom - parseFloat(cs.borderBottomWidth)};
            const btns = [...box.querySelectorAll('button')].map(b => { const q = b.getBoundingClientRect(); return {cls: b.className, l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height, aria: b.getAttribute('aria-label') || ''}; });
            const title = fr.querySelector('h3, h2, h4'), tr = title && !box.contains(title) ? title.getBoundingClientRect() : null;
            return {id: el.dataset.vsec, inner, btns, titleTop: tr ? tr.top : null, titleBottom: tr ? tr.bottom : null, boxTop: box.getBoundingClientRect().top};
        }));

        await openVillage(VAL);

        await t('🖌 et ⋯ : dans le bloc, à l’intérieur du trait, sur la ligne du titre, 32 à 40 px, avec un nom (jamais en coin sur le bord)', async () => {
            const g = await geometry();
            const ids = g.map(x => x.id);
            for (const k of ['church', 'jobs', 'families', 'memo', 'postcards']) assert.ok(ids.includes(k), `le bloc ${k} a ses outils : ${ids.join(' ')}`);
            for (const x of g) {
                assert.ok(x.btns.some(b => /vbm-more/.test(b.cls)), `${x.id} : le ⋯`);
                assert.ok(x.btns.some(b => /cadre-btn/.test(b.cls)), `${x.id} : le 🖌 à côté du ⋯`);
                for (const b of x.btns) {
                    assert.ok(b.w >= 32 && b.w <= 40 && b.h >= 32 && b.h <= 40, `${x.id} : bouton de 32 à 40 px (${b.w}×${b.h})`);
                    assert.ok(b.aria.length > 2, `${x.id} : nom du bouton`);
                    assert.ok(b.l >= x.inner.l - 0.5 && b.r <= x.inner.r + 0.5 && b.t >= x.inner.t - 0.5 && b.b <= x.inner.b + 0.5, `${x.id} : le bouton est dans le bloc, pas sur son trait ${JSON.stringify({b, inner: x.inner})}`);
                }
                if (x.titleTop !== null) assert.ok(x.boxTop < x.titleBottom && x.boxTop >= x.inner.t, `${x.id} : sur la ligne du titre (${x.boxTop} / ${x.titleTop}–${x.titleBottom})`);
            }
            const floats = await p.evaluate(() => [...document.querySelectorAll('#workspace .h-village-flow .cadre-float')].map(b => `${b.parentElement.closest('[data-vsec]')?.dataset.vsec}:${b.parentElement.tagName}.${b.parentElement.className}:${b.dataset.cadreBlock || ''}`));
            assert.deepStrictEqual(floats, [], 'plus de 🖌 posé en coin');
            // le cadre d'un bloc d'un autre outil (Cartes postales : un panneau dans une enveloppe) : les outils sont dans le panneau
            assert.ok(await p.evaluate(() => !!document.querySelector('#workspace [data-vsec="postcards"] > section [data-vbm-tools]')), 'dans le panneau des cartes postales');
        });

        await t('⋯ : Taille, Ne plus afficher, Ajouter au panier, Cadre de ce bloc (une seule fois), Réorganiser ce menu', async () => {
            const rows = await menuOf('church');
            for (const re of [/Taille de ce bloc…/, /Ne plus afficher ce bloc…/, /Ajouter au panier/, /Cadre de ce bloc…/, /Organiser la fiche…/, /Réorganiser ce menu…/]) assert.ok(rows.some(r => re.test(r)), `${re} : ${rows.join(' | ')}`);
            assert.strictEqual(rows.filter(r => /Cadre/.test(r)).length, 1, 'un seul « Cadre » : ' + rows.join(' | '));
            assert.ok(!rows.some(r => /Personne #|fiche n°/i.test(r)), 'pas de numéro');
            // « Cadre de ce bloc… » ouvre le panneau du cadre de ce bloc
            await clickMenu('Cadre de ce bloc'); await p.waitForSelector('.cadre-pop', {timeout: 5000});
            await p.keyboard.press('Escape'); await sleep(300);
            await p.evaluate(() => document.querySelectorAll('.cadre-pop').forEach(x => x.remove()));
        });

        await t('📏 Taille : « toutes les fiches de village » puis « la fiche de Combelune seulement », sur deux communes ; choix retenu ; aperçu et Annuler', async () => {
            await p.evaluate(k => localStorage.removeItem(k), PREF);
            const was = await span('jobs');
            await menuOf('jobs'); await clickMenu('Taille de ce bloc'); await p.waitForSelector('dialog[open].vbm-dlg [data-vbm-w]');
            assert.ok(await p.evaluate(() => document.querySelector('dialog[open] [name="vbm-scope"][value="all"]').checked), '« toutes les fiches de village » coché d’abord');
            assert.match(await p.textContent('dialog[open]'), /Sur la fiche de Valombre seulement/);
            // aperçu puis Annuler : rien de gardé
            await p.click('dialog[open] [data-vbm-w="w3"]'); await sleep(100);
            assert.strictEqual(await span('jobs'), '3', 'aperçu sur la fiche');
            await p.click('dialog[open] [data-h-close]'); await sleep(300);
            assert.strictEqual(await span('jobs'), was, 'Annuler : la taille d’avant');
            assert.ok(!(await ls(VKEY))?.width?.jobs, 'rien de gardé');
            // toutes les fiches : pleine largeur
            await menuOf('jobs'); await clickMenu('Taille de ce bloc'); await p.waitForSelector('dialog[open].vbm-dlg');
            await p.click('dialog[open] [data-vbm-w="full"]'); await p.click('dialog[open] [type=submit]'); await sleep(500);
            assert.strictEqual((await ls(VKEY)).width.jobs, 'full', 'gardé pour toutes les fiches');
            assert.strictEqual(await span('jobs'), '12');
            assert.match(await toastText(), /pleine|toute la largeur.*toutes les fiches de village/);
            await openVillage(COMBE);
            assert.strictEqual(await span('jobs'), '12', 'Combelune aussi');
            // cette fiche seulement : ⅓ sur Combelune
            await menuOf('jobs'); await clickMenu('Taille de ce bloc'); await p.waitForSelector('dialog[open].vbm-dlg');
            await p.click('dialog[open] [data-vbm-w="w4"]'); await p.check('dialog[open] [name="vbm-scope"][value="here"]'); await p.click('dialog[open] [type=submit]'); await sleep(500);
            assert.strictEqual(await span('jobs'), '4', '⅓ ici');
            assert.deepStrictEqual((await ls(XKEY))[COMBE].width, {jobs: 'w4'}, 'l’exception de Combelune');
            assert.strictEqual((await ls(VKEY)).width.jobs, 'full', 'toutes les fiches : inchangé');
            assert.ok(await dot(), 'le point bleu');
            assert.match(await toastText(), /sur la fiche de Combelune/);
            assert.strictEqual((await ls(PREF)).size, 'here', 'le choix est retenu');
            await openVillage(VAL);
            assert.strictEqual(await span('jobs'), '12', 'Valombre garde la pleine largeur');
            assert.ok(!await dot(), 'pas de point bleu sur Valombre');
            await menuOf('jobs'); await clickMenu('Taille de ce bloc'); await p.waitForSelector('dialog[open].vbm-dlg');
            assert.ok(await p.evaluate(() => document.querySelector('dialog[open] [name="vbm-scope"][value="here"]').checked), 'la fois suivante : « seulement ici » coché');
            await p.click('dialog[open] [data-h-close]'); await sleep(200);
            // ↺ Reprendre celui de toutes les fiches (Combelune), avec ↶ Annuler
            await openVillage(COMBE); await clearToasts();
            await p.click('#workspace [data-vbm-unown]'); await sleep(400);
            assert.strictEqual(await span('jobs'), '12'); assert.ok(!await dot(), 'plus de point bleu');
            await toastUndo('reprend le rangement');
            assert.strictEqual(await span('jobs'), '4', '↶ Annuler : l’exception revient'); assert.ok(await dot());
        });

        await t('👁 Ne plus afficher : toutes les fiches puis ↶ Annuler ; seulement ici (l’autre commune le garde)', async () => {
            await openVillage(VAL); await clearToasts();
            await p.evaluate(k => localStorage.removeItem(k), PREF);
            assert.ok(await shown('church'));
            await menuOf('church'); await clickMenu('Ne plus afficher ce bloc'); await p.waitForSelector('dialog[open].vbm-dlg[data-vbm-hide]');
            await p.click('dialog[open] [type=submit]'); await sleep(500);
            assert.ok(!await shown('church'), 'caché');
            assert.ok((await ls(VKEY)).hidden.includes('church'), 'pour toutes les fiches');
            assert.match(await toastText(), /est caché sur toutes les fiches de village/);
            await toastUndo('est caché sur toutes les fiches de village');
            assert.ok(await shown('church'), '↶ Annuler le remet');
            assert.ok(!(await ls(VKEY)).hidden.includes('church'));
            await clearToasts();
            await menuOf('church'); await clickMenu('Ne plus afficher ce bloc'); await p.waitForSelector('dialog[open].vbm-dlg');
            await p.check('dialog[open] [name="vbm-scope"][value="here"]'); await p.click('dialog[open] [type=submit]'); await sleep(500);
            assert.ok(!await shown('church'), 'caché ici'); assert.ok(await dot(), 'point bleu');
            assert.deepStrictEqual((await ls(XKEY))[VAL].hidden, ['church']);
            await openVillage(COMBE);
            assert.ok(await shown('church'), 'Combelune le garde');
            await openVillage(VAL);
            assert.ok(!await shown('church'), 'toujours caché sur Valombre');
            await p.click('#workspace [data-vbm-unown]'); await sleep(400);
            assert.ok(await shown('church'), '↺ Reprendre : le bloc revient');
        });

        await t('🧺 Ajouter au panier : la commune (un lieu) avec le texte du bloc, ↶ Annuler proposé', async () => {
            await openVillage(VAL); await clearToasts();
            await menuOf('jobs'); await clickMenu('Ajouter au panier');
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /🧺/.test(x.textContent)), null, {timeout: 10000});
            const items = JSON.parse(php("echo json_encode($pdo->query('SELECT kind, ref_id, title, value FROM cx_basket_items')->fetchAll(PDO::FETCH_ASSOC));"));
            const it = items.find(x => /Valombre/.test(x.title));
            assert.ok(it, 'dans le panier : ' + JSON.stringify(items));
            assert.strictEqual(it.kind, 'place'); assert.strictEqual(Number(it.ref_id), 1);
            assert.match(it.title, /Valombre — .*Métiers/); assert.match(it.value, /meunier|laboureur|couturière|Aucun métier/i);
            assert.match(await toastText(), /Annuler/);
        });

        await t('390 px : la fiche et les outils tiennent dans l’écran, le menu aussi', async () => {
            await p.setViewportSize({width: 390, height: 844}); await openVillage(VAL); await sleep(300);
            const d = await p.evaluate(() => ({sw: document.documentElement.scrollWidth, over: [...document.querySelectorAll('#workspace [data-vbm-tools] button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.right > 390 || r.left < 0); }).length}));
            assert.ok(d.sw <= 390, 'pas de défilement de côté : ' + d.sw); assert.strictEqual(d.over, 0, 'aucun bouton hors de l’écran');
            const g = await geometry();
            for (const x of g) for (const b of x.btns) assert.ok(b.r <= x.inner.r + 0.5 && b.l >= x.inner.l - 0.5, `${x.id} : dans le bloc à 390 px`);
            await menuOf('church');
            const m = await p.evaluate(() => { const r = document.querySelector('.ui-actmenu').getBoundingClientRect(); return {l: r.left, r: r.right}; });
            assert.ok(m.l >= 0 && m.r <= 390, 'le menu tient : ' + JSON.stringify(m));
            await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()));
            await menuOf('jobs'); await clickMenu('Taille de ce bloc'); await p.waitForSelector('dialog[open].vbm-dlg');
            const dl = await p.evaluate(() => { const r = document.querySelector('dialog[open]').getBoundingClientRect(); return {l: r.left, r: r.right, sw: document.querySelector('dialog[open]').scrollWidth, cw: document.querySelector('dialog[open]').clientWidth}; });
            assert.ok(dl.l >= 0 && dl.r <= 390 && dl.sw <= dl.cw + 1, 'la fenêtre tient : ' + JSON.stringify(dl));
            await p.click('dialog[open] [data-h-close]');
            await p.setViewportSize({width: 1440, height: 900});
        });

        await t('consultation (kiosque) : ni 🖌 ni ⋯, rien ne s’ouvre', async () => {
            kioskOn(true);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.villageBlocs, null, {timeout: 30000});
                await openVillage(VAL); await sleep(500);
                assert.strictEqual(await p.evaluate(() => document.querySelectorAll('#workspace .h-village [data-vbm-more], #workspace .h-village .cadre-btn, #workspace .h-village [data-vbm-tools]').length), 0, 'rien');
                await p.evaluate(() => { window.LCNDA_EXT.villageBlocs.askSize('jobs'); window.LCNDA_EXT.villageBlocs.askHide('jobs'); }); await sleep(300);
                assert.ok(!await p.$('dialog[open].vbm-dlg'), 'aucune fenêtre');
            } finally { kioskOn(false); }
        });

        await t('aucune erreur dans la console', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
