#!/usr/bin/env node
/* 📚 L'écran d'un recueil dans le navigateur :
 *  - « ⚙️ Personnaliser le résumé » : ⠿ | ☑ | icône titre | combien | largeurs 1 · 1/2 · 1/3 · 1/4 · 2/3 · 3/4 (comme les blocs de la fiche) ;
 *    choisir 1/3 et 3/4, enregistrer → grid-column calculé ; un ancien réglage « wide: true » → toute la largeur ; glisser ⠿ et ↑ ↓ au clavier ;
 *    à 390 px en sombre, rien ne dépasse ;
 *  - rien de collé : sur chaque onglet (Résumé, État, Sommaire, Pages, Versions, Rattachements) et la liste des recueils,
 *    deux boutons voisins ≥ 6 px, alignés ; un bouton sous un tableau ≥ 8 px ;
 *  - aucune erreur JavaScript.
 *   node tests/test-recueils-ecran.js */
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
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** dans la page : boutons voisins (même ligne) à moins de 6 px ou mal alignés ; un bouton sous un tableau à moins de 8 px */
function glued(scope) {
    const out = [], root = document.querySelector(scope) || document.body;
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (!el.checkVisibility || el.checkVisibility({checkVisibilityCSS: true})); };
    const name = el => (el.textContent || el.title || '').trim().slice(0, 30) || el.className;
    const isBtn = el => el.matches('button.button, button.icon-button, a.button') && !el.closest('.segmented, .block-widths, .h-rc-mosaic, .h-rc-for-strip, table thead');
    const parents = new Set([...root.querySelectorAll('button.button, button.icon-button, a.button')].filter(b => isBtn(b) && vis(b)).map(b => b.parentElement));
    for (const p of parents) {
        const bs = [...p.children].filter(b => isBtn(b) && vis(b));
        for (let i = 1; i < bs.length; i++) {
            const a = bs[i - 1].getBoundingClientRect(), b = bs[i].getBoundingClientRect();
            if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < 4) continue; // pas sur la même ligne
            const gap = b.left - a.right;
            if (gap < 6) out.push(`collés (${gap.toFixed(1)} px) : « ${name(bs[i - 1])} » + « ${name(bs[i])} »`);
            const dc = Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2);
            if (dc > 2) out.push(`pas alignés (${dc.toFixed(1)} px) : « ${name(bs[i - 1])} » + « ${name(bs[i])} »`);
        }
    }
    // dans une ligne de tableau : les boutons à la hauteur du texte de la ligne (ni plus haut, ni plus bas)
    root.querySelectorAll('tbody tr').forEach(tr => {
        const tx = [...tr.cells].find(c => !c.querySelector('button, a') && c.textContent.trim()), bs = [...tr.querySelectorAll('td button.button, td button.icon-button')].filter(vis);
        if (!tx || !bs.length) return;
        const w = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT, {acceptNode: n => n.textContent.trim() ? 1 : 3}), node = w.nextNode(); if (!node) return;
        const rg = document.createRange(); rg.selectNodeContents(node); const line = rg.getClientRects()[0]; if (!line) return; const mid = (line.top + line.bottom) / 2;
        bs.forEach(b => { const q = b.getBoundingClientRect(), d = Math.abs((q.top + q.bottom) / 2 - mid); if (d > 4) out.push(`bouton pas à la hauteur du texte de sa ligne (${d.toFixed(1)} px) : « ${name(b)} »`); });
    });
    // un bouton (ou une rangée de boutons) juste sous un tableau
    root.querySelectorAll('.data-table-wrap, table').forEach(tb => {
        if (tb.matches('table') && tb.closest('.data-table-wrap')) return;
        const nx = tb.nextElementSibling; if (!nx || !vis(nx) || !(nx.matches('button, .button') || nx.querySelector(':scope > button'))) return;
        const gap = nx.getBoundingClientRect().top - tb.getBoundingClientRect().bottom;
        if (gap < 8) out.push(`bouton collé sous le tableau (${gap.toFixed(1)} px) : « ${name(nx)} »`);
    });
    return out;
}

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rcecran-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env});
    const seed = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1)");
foreach (range(1, 8) as $id) { $im = imagecreatetruecolor(80, 100); imagefill($im, 0, 0, imagecolorallocate($im, 200 + $id * 5, 215, 180)); imagepng($im, MEDIA_DIR . "/m$id.png"); }
$m = $pdo->prepare("INSERT INTO media(id,title,filename,thumbnail,media_type) VALUES(?,?,?,?,'image')"); foreach (range(1, 8) as $id) { $m->execute([$id, "Vue $id", "m$id.png", "m$id.png"]); }
$r = save_recueil($pdo, ['title' => 'Registre de Sancoins', 'reference' => '3 E 1234', 'description' => 'Baptêmes, mariages, sépultures.', 'first_version' => 'Photos 2015']);
recueil_add_images($pdo, ['recueil_id' => $r['id'], 'version_id' => (int) $pdo->query('SELECT MAX(id) FROM recueil_versions')->fetchColumn(), 'mode' => 'new_pages', 'media_ids' => [1, 2, 3]]);
// 3 versions : 2015 (3 pages), 2020 (3 pages), 2024 (2 pages seulement : la page 3 n'a pas de photo)
recueil_add_images($pdo, ['recueil_id' => $r['id'], 'new_version' => 'Photos 2020', 'media_ids' => [4, 5, 6], 'mode' => 'fill']);
recueil_add_images($pdo, ['recueil_id' => $r['id'], 'new_version' => 'Photos 2024', 'media_ids' => [7, 8], 'mode' => 'fill']);
save_recueil_link($pdo, ['recueil_id' => $r['id'], 'entity_type' => 'person', 'entity_key' => '1', 'note' => 'son baptême']);
// un ancien réglage : « wide » seulement (sans w)
$old = save_recueil($pdo, ['title' => 'Ancien réglage']);
$pdo->prepare('UPDATE recueils SET summary=? WHERE id=?')->execute([json_encode(['blocks' => [['type' => 'description', 'on' => true, 'n' => 12, 'wide' => true], ['type' => 'figures', 'on' => true, 'n' => 12, 'wide' => false]]]), $old['id']]);
echo json_encode(['ok' => 1, 'rid' => $r['id'], 'old' => $old['id']]);`);
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const {rid, old} = JSON.parse(seed.stdout.slice(seed.stdout.indexOf('{')));
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.openRecueil && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        // 📱 390 px, design sombre (comme tests/test-rien-de-colle.js)
        const darkPhone = async () => { const c = await browser.newContext({viewport: {width: 390, height: 844}});
            await c.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, preset: 'dark'})); } catch (_) {} });
            const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
            await m.goto(base); await m.waitForFunction(() => window.LCNDA_EXT?.openRecueil && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
            await m.evaluate(() => window.LCNDA_APP.applyDesign?.());
            assert.equal(await m.evaluate(() => document.documentElement.dataset.theme), 'dark'); return m; };
        const bgOf = (m, sel) => m.$eval(sel, el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; });
        const tab = async k => { await p.evaluate(k => document.querySelector(`[data-rc-tab="${k}"]`).click(), k); await sleep(500); };
        const openDlg = async () => { await tab('summary'); await p.waitForSelector('[data-rc-custom]'); await p.click('[data-rc-custom]'); await p.waitForSelector('dialog[open] [data-sb-list] .h-sb-row'); };
        const order = () => p.$$eval('dialog[open] [data-sb-list] .h-sb-row', rs => rs.map(r => r.dataset.orderKey.replace(/-\d+$/, '')));

        await p.evaluate(id => window.LCNDA_EXT.openRecueil(id), rid);
        await p.waitForSelector('.h-rc-summary .h-rc-block', {timeout: 20000});

        await t('« Personnaliser le résumé » : même présentation que les blocs de la fiche (⠿, ☑, icône et titre, combien, largeurs 1 · 1/2 · 1/3 · 1/4 · 2/3 · 3/4), plus de case « large »', async () => {
            await openDlg();
            const s = await p.evaluate(() => { const d = document.querySelector('dialog[open]'), r = d.querySelector('[data-sb-list] .h-sb-row');
                return {large: /\blarge\b/.test(d.querySelector('[data-sb-list]').textContent), wideBox: !!d.querySelector('[data-sb-f="wide"]'), grip: r.querySelector('.order-grip')?.textContent, box: !!r.querySelector('.order-visible input[type=checkbox]'),
                    widths: [...r.querySelectorAll('.block-widths [data-block-width]')].map(b => b.dataset.blockWidth + ':' + b.textContent), pressed: r.querySelectorAll('.block-widths [aria-pressed="true"]').length,
                    combien: !!d.querySelector('[data-sb-f="n"]'), note: !!d.querySelector('[data-sb-note]'), reset: !!d.querySelector('[data-sb-reset]'), last: r.lastElementChild.classList.contains('block-widths'),
                    widthsRight: r.querySelector('.block-widths').getBoundingClientRect().left > r.querySelector('.h-sb-title').getBoundingClientRect().right, cls: r.className}; });
            assert.equal(s.large, false); assert.equal(s.wideBox, false); assert.equal(s.grip, '⠿'); assert.ok(s.box); assert.match(s.cls, /order-row has-visibility/);
            assert.deepEqual(s.widths, ['12:1', '6:1/2', '4:1/3', '3:1/4', '8:2/3', '9:3/4']); assert.equal(s.pressed, 1);
            assert.ok(s.combien && s.note && s.reset && s.last && s.widthsRight, JSON.stringify(s));
        });
        await t('⠿ glisser une ligne, puis ↑ ↓ au clavier sur la poignée', async () => {
            const o0 = await order();
            // glisser la 3e ligne tout en haut (glisser-déposer du navigateur)
            await p.dragAndDrop('dialog[open] [data-sb-list] .h-sb-row:nth-child(3) .order-grip', 'dialog[open] [data-sb-list] .h-sb-row:nth-child(1)', {targetPosition: {x: 30, y: 2}});
            await sleep(200);
            const o1 = await order();
            assert.equal(o1[0], o0[2], 'glissée en tête : ' + o1.slice(0, 4));
            assert.equal(await p.$eval('dialog[open] [data-sb-list] .h-sb-row:nth-child(1) .order-number', x => x.textContent), '01');
            // ↓ au clavier : la 1re ligne descend d'un cran, la poignée garde le focus
            await p.focus('dialog[open] [data-sb-list] .h-sb-row:nth-child(1) [data-sb-grip]'); await p.keyboard.press('ArrowDown');
            const o2 = await order(); assert.deepEqual([o2[0], o2[1]], [o1[1], o1[0]]);
            assert.ok(await p.evaluate(() => document.activeElement?.matches('[data-sb-list] .h-sb-row:nth-child(2) [data-sb-grip]')), 'le focus suit la ligne');
            await p.keyboard.press('ArrowUp'); assert.deepEqual(await order(), o1);
            await p.keyboard.press('ArrowUp'); assert.deepEqual(await order(), o1, 'déjà en tête : rien ne bouge');
        });
        await t('choisir 1/3 et 3/4, enregistrer : grid-column calculé « span 4 » et « span 9 » ; gardé côté serveur (w)', async () => {
            const types = await order(); const a = types[0], b = types[1];
            await p.click('dialog[open] [data-sb-list] .h-sb-row:nth-child(1) [data-block-width="4"]');
            await p.click('dialog[open] [data-sb-list] .h-sb-row:nth-child(2) [data-block-width="9"]');
            assert.equal(await p.$eval('dialog[open] [data-sb-list] .h-sb-row:nth-child(2) [data-block-width="9"]', x => x.getAttribute('aria-pressed')), 'true');
            await p.evaluate(() => document.querySelectorAll('dialog[open] [data-sb-list] .h-sb-row:nth-child(-n+2) [data-sb-f="on"]').forEach(c => { c.checked = true; }));
            await p.click('dialog[open] [type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open]') && document.querySelectorAll('.h-rc-summary .h-rc-block').length > 1, null, {timeout: 15000}); await sleep(300);
            const g = await p.evaluate(() => [...document.querySelectorAll('.h-rc-summary .h-rc-block')].slice(0, 2).map(x => [x.dataset.rcW, getComputedStyle(x).gridColumnStart, Math.round(x.getBoundingClientRect().width / x.parentElement.getBoundingClientRect().width * 100)]));
            assert.deepEqual(g.map(x => x.slice(0, 2)), [['4', 'span 4'], ['9', 'span 9']]);
            assert.ok(g[0][2] > 28 && g[0][2] < 36 && g[1][2] > 70 && g[1][2] < 78, JSON.stringify(g));
            assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.h-rc-summary')).gridTemplateColumns.split(' ').length), 12);
            const R = await api('recueil', {id: rid}); const bl = R.recueil.summary.blocks;
            assert.deepEqual([bl[0].type, bl[0].w, bl[0].wide, bl[1].type, bl[1].w, bl[1].wide], [a, 4, false, b, 9, false]);
        });
        await t('côté serveur : largeur hors liste refusée (→ 4, ou 12 si l’ancien « wide »), les blocs État, Sommaire, Où il est… sont gardés', async () => {
            const r = await p.evaluate(async id => { const A = window.LCNDA_APP, R = await A.api('recueil', {id}); await A.api('save_recueil', {}, {method: 'POST', body: {...R.recueil, summary: {blocks: [{type: 'toc', on: true, w: 7}, {type: 'links', on: true, w: '5', wide: true}, {type: 'etat', on: true, w: 6}, {type: 'where', on: true, w: 3}, {type: 'bidon', on: true, w: 6}]}}}); return (await A.api('recueil', {id})).recueil.summary.blocks; }, old);
            assert.deepEqual(r.map(b => [b.type, b.w, b.wide]), [['toc', 4, false], ['links', 12, true], ['etat', 6, false], ['where', 3, false]]);
            php(`require 'lib/bootstrap.php'; db()->prepare('UPDATE recueils SET summary=? WHERE id=?')->execute([json_encode(['blocks' => [['type' => 'description', 'on' => true, 'n' => 12, 'wide' => true], ['type' => 'figures', 'on' => true, 'n' => 12, 'wide' => false]]]), ${old}]);`);
        });
        await t('un ancien réglage « wide: true » : toute la largeur ; « wide: false » : 1/3 ; la fenêtre montre 1 et 1/3', async () => {
            await p.evaluate(id => window.LCNDA_EXT.openRecueil(id), old);
            await p.waitForFunction(() => document.querySelectorAll('.h-rc-summary .h-rc-block').length === 2, null, {timeout: 20000});
            const g = await p.evaluate(() => [...document.querySelectorAll('.h-rc-summary .h-rc-block')].map(x => [getComputedStyle(x).gridColumnStart, getComputedStyle(x).gridColumnEnd, Math.round(x.getBoundingClientRect().width - x.parentElement.getBoundingClientRect().width)]));
            assert.deepEqual(g[0], ['1', '-1', 0]); assert.equal(g[1][0], 'span 4');
            await openDlg();
            assert.deepEqual(await p.$$eval('dialog[open] .h-sb-row', rs => rs.slice(0, 2).map(r => r.querySelector('[aria-pressed="true"]').textContent)), ['1', '1/3']);
            await p.click('dialog[open] [data-sb-reset]'); // ↺ Remettre comme au départ : des largeurs choisies partout
            assert.ok(await p.$$eval('dialog[open] .h-sb-row', rs => rs.every(r => r.querySelectorAll('[aria-pressed="true"]').length === 1)));
            await p.keyboard.press('Escape'); await sleep(300);
        });
        await t('écran moyen (1100 px) : 1/3 et 3/4 passent à la moitié', async () => {
            await p.evaluate(id => window.LCNDA_EXT.openRecueil(id), rid); await p.waitForSelector('.h-rc-summary [data-rc-w="9"]', {timeout: 20000});
            await p.setViewportSize({width: 1100, height: 900}); await sleep(300);
            assert.deepEqual(await p.evaluate(() => ['4', '9'].map(w => getComputedStyle(document.querySelector(`.h-rc-summary [data-rc-w="${w}"]`)).gridColumnStart)), ['span 6', 'span 6']);
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('390 px en sombre : les blocs prennent toute la largeur ; la fenêtre tient sans défiler de côté, largeurs sous le titre', async () => {
            const m = await darkPhone();
            await m.evaluate(id => window.LCNDA_EXT.openRecueil(id), rid); await m.waitForSelector('.h-rc-summary .h-rc-block', {timeout: 20000});
            const full = await m.evaluate(() => [...document.querySelectorAll('.h-rc-summary .h-rc-block')].every(x => Math.abs(x.getBoundingClientRect().width - x.parentElement.getBoundingClientRect().width) < 1));
            assert.ok(full, 'toute la largeur');
            await m.click('[data-rc-custom]'); await m.waitForSelector('dialog[open] .h-sb-row');
            const s = await m.evaluate(() => { const d = document.querySelector('dialog[open]'), rows = [...d.querySelectorAll('.h-sb-row')];
                const over = rows.flatMap(r => { const R = r.getBoundingClientRect(); return [...r.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > R.right + 1 || q.left < R.left - 1); }).map(e => e.className || e.tagName); });
                const r = rows.find(x => x.querySelector('[data-sb-f="n"]')) || rows[0], ti = r.querySelector('.h-sb-title').getBoundingClientRect(), wi = r.querySelector('.block-widths').getBoundingClientRect();
                return {over, docW: document.documentElement.scrollWidth, dlgW: d.getBoundingClientRect().width, below: wi.top >= ti.bottom - 1, bg: '', btn: getComputedStyle(r.querySelector('.block-widths button[aria-pressed="false"]')).backgroundColor}; });
            s.bg = await bgOf(m, 'dialog[open] .h-sb-row');
            assert.deepEqual(s.over, []); assert.ok(s.docW <= 390 && s.dlgW <= 390, JSON.stringify(s)); assert.ok(s.below, 'largeurs sous le titre');
            const lum = c => { const [r, g, b] = c.match(/\d+/g).map(Number); return (r + g + b) / 3; };
            assert.ok(lum(s.bg) < 80 && lum(s.btn) < 80, 'sombre : ' + s.bg + ' / ' + s.btn);
            await m.context().close();
        });
        await t('⇄ Comparer les versions : 3 colonnes, « Pas de photo » quand il manque, ⭐ Garder celle-ci, ⭐ pour toutes les pages, ↶ Annuler', async () => {
            await p.evaluate(id => window.LCNDA_EXT.openRecueil(id), rid); await p.waitForSelector('.h-rc-summary .h-rc-block', {timeout: 20000});
            await tab('versions'); await p.waitForSelector('.h-rc-cmpbox');
            assert.match(await p.$eval('.h-rc-cmpbox h3', x => x.textContent), /Comparer les versions/);
            assert.equal(await p.$$eval('.h-rc-cmprow.is-head .h-rc-cmphead', x => x.length), 2, 'deux versions au départ');
            await p.click('[data-rc-cmpadd]'); await p.waitForFunction(() => document.querySelectorAll('.h-rc-cmprow.is-head .h-rc-cmphead').length === 3);
            assert.ok(!(await p.$('[data-rc-cmpadd]')), 'plus de ＋ : les 3 versions sont là');
            const names = () => p.$$eval('.h-rc-cmphead select', ss => ss.map(x => x.selectedOptions[0].textContent));
            assert.deepEqual(await names(), ['Photos 2015', 'Photos 2020', 'Photos 2024']);
            // ranger les colonnes : 2024 à gauche de 2020
            await p.click('[data-rc-cmpmove="2:-1"]'); await p.waitForFunction(() => document.querySelectorAll('.h-rc-cmphead select')[1].selectedOptions[0].textContent === 'Photos 2024');
            const row3 = await p.$$eval('.h-rc-cmprow:not(.is-head)', rs => rs.map(r => [...r.querySelectorAll('.h-rc-cmpcell')].map(c => c.classList.contains('is-empty') ? 'vide' : 'img')));
            assert.deepEqual(row3, [['img', 'img', 'img'], ['img', 'img', 'img'], ['img', 'vide', 'img']], 'page 3 : pas de photo en 2024');
            assert.match(await p.$eval('.h-rc-cmprow:nth-child(4) .h-rc-cmpcell.is-empty', x => x.textContent), /Pas de photo de cette page dans « Photos 2024 »/);
            // côte à côte : trois colonnes de même largeur sur la même ligne
            const xs = await p.$$eval('.h-rc-cmprow:nth-child(2) .h-rc-cmpcell', cs => cs.map(c => Math.round(c.getBoundingClientRect().top)));
            assert.equal(new Set(xs).size, 1);
            const best = async () => (await api('recueil', {id: rid})).pages.map(x => x.best_image_id);
            const imgOf = async (pageIdx, ver) => { const R = await api('recueil', {id: rid}), v = R.versions.find(x => x.name === ver); return R.images.find(i => i.page_id === R.pages[pageIdx].id && i.version_id === v.id && i.role === 'page').id; };
            assert.deepEqual(await best(), [null, null, null]);
            // ⭐ page 1 : la photo de 2015
            await p.click('.h-rc-cmprow:nth-child(2) .h-rc-cmpcell[data-col="0"] [data-rc-keep]');
            await p.waitForFunction(() => document.querySelector('.h-rc-cmprow:nth-child(2) .h-rc-cmpcell[data-col="0"]')?.classList.contains('is-best'), null, {timeout: 10000});
            assert.deepEqual(await best(), [await imgOf(0, 'Photos 2015'), null, null]);
            assert.match(await p.$eval('.h-rc-cmprow:nth-child(2) .h-rc-cmpkept', x => x.textContent), /⭐ Photos 2015/);
            assert.equal(await p.$eval('.h-rc-cmprow:nth-child(2) [data-col="0"] [data-rc-keep]', x => x.getAttribute('aria-pressed')), 'true');
            // ⭐ 2024 pour toutes les pages où elle existe (pages 1 et 2 ; la page 3 garde son choix)
            await p.click('.h-rc-cmphead[data-col="1"] [data-rc-keepall]');
            await p.waitForFunction(() => /gardée pour 2 pages/.test([...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), null, {timeout: 10000});
            assert.deepEqual(await best(), [await imgOf(0, 'Photos 2024'), await imgOf(1, 'Photos 2024'), null]);
            // ↶ Annuler : tout revient comme avant (page 1 : 2015, page 2 : rien)
            await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /gardée pour 2 pages/.test(x.textContent)).querySelector('button').click());
            await p.waitForFunction(() => document.querySelector('.h-rc-cmprow:nth-child(2) .h-rc-cmpcell[data-col="0"]')?.classList.contains('is-best'), null, {timeout: 10000});
            assert.deepEqual(await best(), [await imgOf(0, 'Photos 2015'), null, null]);
            // × retirer une colonne
            await p.click('[data-rc-cmpdel="2"]'); await p.waitForFunction(() => document.querySelectorAll('.h-rc-cmphead').length === 2);
            await p.click('[data-rc-cmpadd]'); await p.waitForFunction(() => document.querySelectorAll('.h-rc-cmphead').length === 3);
        });
        await t('⇄ Comparer à 390 px en sombre : une version à la fois, ‹ › pour passer à la suivante, rien ne déborde', async () => {
            const m = await darkPhone();
            await m.evaluate(id => window.LCNDA_EXT.openRecueil(id), rid); await m.waitForSelector('[data-rc-tab="versions"]', {timeout: 20000});
            await m.evaluate(() => document.querySelector('[data-rc-tab="versions"]').click()); await m.waitForSelector('.h-rc-cmpbox');
            await m.click('[data-rc-cmpadd]'); await m.waitForFunction(() => document.querySelectorAll('.h-rc-cmphead').length === 3);
            const shown = () => m.evaluate(() => [...document.querySelectorAll('.h-rc-cmprow:nth-child(2) .h-rc-cmpcell')].filter(c => c.getBoundingClientRect().width > 0).map(c => c.dataset.col));
            const at = await m.$eval('.h-rc-cmp', x => x.dataset.at);
            assert.deepEqual(await shown(), [at], 'une seule version à la fois');
            await m.click(`.h-rc-cmphead[data-col="${at}"] [data-rc-cmpat="-1"]`); await m.waitForFunction(a => document.querySelector('.h-rc-cmp').dataset.at === String(a - 1), Number(at));
            assert.deepEqual(await shown(), [String(at - 1)]);
            const s = await m.evaluate(() => ({w: document.documentElement.scrollWidth, cell: document.querySelector('.h-rc-cmprow:nth-child(2) .h-rc-cmpcell:not([style*="none"])').getBoundingClientRect().right,
}));
            s.bg = await bgOf(m, '.h-rc-cmpbox');
            assert.ok(s.w <= 390 && s.cell <= 390, JSON.stringify(s));
            const lum = c => { const [r, g, b] = c.match(/\d+/g).map(Number); return (r + g + b) / 3; }; assert.ok(lum(s.bg) < 80, 'sombre : ' + s.bg);
            await m.screenshot({path: path.join(os.tmpdir(), 'lcnda-rc-cmp-390.png')}).catch(() => {});
            await m.context().close();
        });
        await t('rien de collé : chaque onglet du recueil et la liste des recueils (boutons voisins ≥ 6 px et alignés, bouton sous un tableau ≥ 8 px)', async () => {
            await p.evaluate(id => window.LCNDA_EXT.openRecueil(id), rid); await p.waitForSelector('.h-rc-summary .h-rc-block', {timeout: 20000});
            const bad = [];
            const tabs = await p.$$eval('[data-rc-tab]', bs => bs.map(b => b.dataset.rcTab));
            assert.ok(tabs.includes('links') && tabs.includes('pages'));
            for (const k of tabs) { await tab(k); await sleep(700); (await p.evaluate(glued, '#workspace')).forEach(x => bad.push(k + ' — ' + x)); }
            await tab('links'); await p.waitForSelector('.h-cols-bar [data-cols-cfg]', {timeout: 10000}).catch(() => {});
            (await p.evaluate(glued, '#workspace')).forEach(x => bad.push('links (avec ⚙️ Colonnes) — ' + x));
            await p.click('[data-rc-back]'); await p.waitForSelector('[data-open-recueil], [data-rc-settings]', {timeout: 20000}); await sleep(800);
            (await p.evaluate(glued, '#workspace')).forEach(x => bad.push('liste — ' + x));
            assert.deepEqual([...new Set(bad)], []);
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `${fails} essai(s) en échec` : 'L’écran des recueils marche.');
    process.exit(fails ? 1 : 0);
})();
