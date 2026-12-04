#!/usr/bin/env node
/* 📏 Ranger les blocs d'une page ne change pas leur taille (assets/js/ui-page-blocs.js, assets/css/page-blocs.css) :
 *  - 08 Enquêtes, vue « Fiches » (des cartes dans une grille auto-fill .ui-cards) : ⋯ → Monter / Descendre et le ⠿ de « ✥ Ranger » :
 *    chaque carte garde exactement sa largeur, les places restent les mêmes (seul l'ordre change), à 1440 px et à 390 px ;
 *  - ⋯ → Largeur : ¼ ⅓ ½ ⅔ ¾ et pleine donnent vraiment cette part de la ligne (12 colonnes) — avant, la grille de la page
 *    (4 pistes de 220 px) gardait la main : « span 3 » prenait 3 pistes sur 4, ¼ donnait ¾ ; à 390 px tout prend la ligne (dit dans l'aide) ;
 *  - Réglages → Connexions (des blocs l'un sous l'autre) : ↓ ne change pas les largeurs non plus.
 * Noms fictifs (MAZAUD, LACOMBE, VALOMBRE).   node tests/test-blocs-taille.js   (SHOTS=dossier pour garder les captures) */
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
const AKEY = 'genealogie-page-blocs';
const SHOTS = process.env.SHOTS || '';
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg} : ${a} au lieu de ${b} (± ${tol})`);

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-btaille-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Marie','LACOMBE','female','deceased')");
$pdo->exec("INSERT INTO investigations(person_id,title,question,status) VALUES(1,'Les parents de Pierre MAZAUD','Qui est sa mère ?','open'),(2,'Marie LACOMBE à VALOMBRE','Où est-elle née ?','open')");
echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        for (const W of [1440, 390]) {
            const ctx = await browser.newContext({viewport: {width: W, height: 900}, deviceScaleFactor: SHOTS ? 2 : 1});
            const p = await ctx.newPage();
            p.on('pageerror', e => errs.push(`${W} : ${e.message}`));
            const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, `${n}-${W}.png`), fullPage: true}); } };
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.pageBlocs && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 30000});
            await p.evaluate(k => localStorage.setItem(k, '{}'), AKEY);
            const goCards = async () => {
                await p.evaluate(() => { const A = window.LCNDA_APP; Object.assign(A.state, {enquetesTab: 'enquetes', currentInvestigationId: 0, investigationFolderId: 0, investigationDisplay: 'cards'}); return A.setModule('enquetes'); });
                await p.waitForSelector('#workspace .investigation-cards .ui-card.pb-b > .pb-more', {state: 'attached', timeout: 20000});
                await sleep(500);
            };
            /** les cartes : {clé: {x, y, w}} et la racine */
            const cards = () => p.evaluate(() => {
                const r = document.querySelector('#workspace .investigation-cards [data-pb-root]');
                const out = {}; r.querySelectorAll(':scope > .pb-b').forEach(c => { const b = c.getBoundingClientRect(); out[c.dataset.blocKey] = {x: Math.round(b.left * 10) / 10, y: Math.round(b.top * 10) / 10, w: Math.round(b.width * 10) / 10}; });
                const cs = getComputedStyle(r);
                return {cards: out, flow: r.classList.contains('pb-flow'), own: r.classList.contains('pb-order'), inner: r.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), gap: parseFloat(cs.columnGap) || 0, page: r.dataset.pbRoot};
            });
            const menu = async (key, re) => {
                await p.evaluate(k => document.querySelector(`#workspace [data-bloc-key="${k}"] > .pb-more`).click(), key);
                await p.waitForSelector('.ui-actmenu');
                const i = await p.evaluate(src => { const b = [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].find(x => new RegExp(src).test(x.textContent)); if (!b) return 'absent'; if (b.disabled) return 'disabled'; b.click(); return 'ok'; }, re.source);
                await sleep(350);
                return i;
            };
            const sameSizes = (a, b, msg) => { assert.deepEqual(Object.keys(b.cards).sort(), Object.keys(a.cards).sort()); for (const k of Object.keys(a.cards)) near(b.cards[k].w, a.cards[k].w, 0.5, `${msg} — largeur de ${k}`); };
            const samePlaces = (a, b, msg) => { const pl = o => Object.values(o.cards).map(c => `${c.x}|${c.w}`).sort(); assert.deepEqual(pl(b), pl(a), `${msg} — les mêmes places`); };

            await t(`${W} px — Enquêtes en Fiches : ⋯ → Descendre / Monter : chaque carte garde sa largeur, seules les places s'échangent`, async () => {
                await goCards();
                const a = await cards(), ks = Object.keys(a.cards);
                assert.equal(ks.length, 2, JSON.stringify(a)); assert.equal(a.page, 'enquetes.enquetes');
                if (W > 760) assert.ok(a.cards[ks[0]].w < a.inner * 0.4, `côte à côte, petites : ${JSON.stringify(a)}`);
                await shot('blocs-taille-1-avant');
                const first = ks.sort((x, y) => a.cards[x].y - a.cards[y].y || a.cards[x].x - a.cards[y].x)[0];
                assert.equal(await menu(first, /Descendre/), 'ok');
                const b = await cards();
                sameSizes(a, b, 'après ↓'); samePlaces(a, b, 'après ↓');
                assert.ok(b.cards[first].y > a.cards[first].y || b.cards[first].x > a.cards[first].x, 'la carte est bien descendue : ' + JSON.stringify(b));
                assert.ok(!b.flow && b.own, 'la grille de fiches gardée (pas de grille de 12) : ' + JSON.stringify(b));
                await shot('blocs-taille-2-apres-descendre');
                assert.equal(await menu(first, /Monter/), 'ok');
                const c = await cards();
                sameSizes(a, c, 'après ↑'); assert.deepEqual(c.cards[first], a.cards[first], 'revenue à sa place');
                // rechargé : la même disposition
                await goCards();
                sameSizes(a, await cards(), 'la page rouverte');
            });

            await t(`${W} px — ✥ Ranger sur la page, puis ⠿ glissé : les largeurs ne bougent pas`, async () => {
                await goCards();
                const a = await cards(), ks = Object.keys(a.cards).sort((x, y) => a.cards[x].y - a.cards[y].y || a.cards[x].x - a.cards[y].x);
                assert.equal(await menu(ks[0], /Ranger sur la page/), 'ok');
                await p.waitForSelector('#workspace .is-pb-arranging .pb-grip');
                const b = await cards(); sameSizes(a, b, 'en rangeant');
                const before = await p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), AKEY);
                await p.evaluate(k => { const el = document.querySelector(`#workspace [data-bloc-key="${k}"]`); window.scrollBy(0, el.getBoundingClientRect().top - 160); if (window.__dbgOn) return; window.__dbgOn = 1; window.__dbg = []; ['dragstart', 'dragover', 'drop', 'dragend'].forEach(n => document.addEventListener(n, e => { if (window.__dbg.length < 30 && (n !== 'dragover' || window.__dbg.filter(x => x[0] === n).length < 3)) window.__dbg.push([n, e.target.className?.slice?.(0, 30), Math.round(e.clientY)]); }, true)); }, ks[0]); await sleep(200);
                await p.dragAndDrop(`#workspace [data-bloc-key="${ks[0]}"] .pb-grip`, `#workspace [data-bloc-key="${ks[1]}"]`, {targetPosition: await p.evaluate(k => { const r = document.querySelector(`#workspace [data-bloc-key="${k}"]`).getBoundingClientRect(); return {x: r.width - 30, y: r.height - 30}; }, ks[1])});
                await sleep(400);
                const after = await p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), AKEY);
                if (process.env.DBG) console.log(await p.evaluate(() => JSON.stringify([window.__dbg, [...document.querySelectorAll('#workspace .pb-b')].map(b => [b.dataset.blocKey, Math.round(b.getBoundingClientRect().top), Math.round(b.getBoundingClientRect().height)]), scrollY])));
                assert.notDeepEqual(after, before, 'le ⠿ a rangé : ' + JSON.stringify(after));
                const c = await cards(); sameSizes(a, c, 'après ⠿');
                await shot('blocs-taille-3-ranger-glisse');
                await p.click('#workspace [data-pb-done]'); await sleep(300);
                sameSizes(a, await cards(), 'fini de ranger');
            });

            await t(`${W} px — ⋯ → Largeur : ¼ ⅓ ½ ⅔ ¾ pleine donnent vraiment cette part de la ligne${W <= 760 ? ' (téléphone : toute la ligne)' : ''}`, async () => {
                await p.evaluate(k => localStorage.setItem(k, '{}'), AKEY);
                await goCards();
                const a = await cards(), ks = Object.keys(a.cards).sort((x, y) => a.cards[x].y - a.cards[y].y || a.cards[x].x - a.cards[y].x), k = ks[0], other = ks[1];
                for (const [v, lab] of [['6', '1/2'], ['4', '1/3'], ['8', '2/3'], ['9', '3/4'], ['12', 'pleine largeur'], ['3', '1/4']]) {
                    assert.equal(await menu(k, /Largeur/), 'ok');
                    const r = await p.evaluate(l => { const b = [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].find(x => x.textContent.trim().endsWith(l) || x.textContent.includes(l)); if (!b) return 'absent'; b.click(); return 'ok'; }, lab);
                    assert.equal(r, 'ok', lab); await sleep(350);
                    const s = await cards(), n = Number(v);
                    if (W <= 760) { near(s.cards[k].w, a.cards[k].w, 0.5, `${lab} sur un téléphone : toute la ligne`); continue; }
                    if (v === '3') { near(s.cards[k].w, a.cards[k].w, 0.5, '¼ (= sa largeur de départ) : comme au départ'); assert.ok(!s.flow, 'retour à la grille de fiches'); continue; }
                    assert.ok(s.flow, `${lab} : la grille de 12`);
                    const want = (s.inner - 11 * s.gap) / 12 * n + (n - 1) * s.gap;
                    near(s.cards[k].w, want, 1, `${lab} : la part de la ligne`);
                    const wo = (s.inner - 11 * s.gap) / 12 * 3 + 2 * s.gap;
                    near(s.cards[other].w, wo, 1, `l'autre carte reste à ¼ (${lab})`);
                    if (v === '6') await shot('blocs-taille-4-largeur-demi');
                }
                if (W <= 760) { // dit dans l'aide (⋯ → Largeur et la fenêtre)
                    await p.evaluate(kk => document.querySelector(`#workspace [data-bloc-key="${kk}"] > .pb-more`).click(), k); await p.waitForSelector('.ui-actmenu');
                    assert.ok(/écran étroit/.test(await p.textContent('.ui-actmenu')), 'l’aide du ⋯ le dit');
                    await p.keyboard.press('Escape');
                }
                await p.evaluate(() => window.LCNDA_EXT.pageBlocs.open(document.querySelector('#workspace [data-pb-root][data-pb-auto]'))); await p.waitForSelector('dialog[open] [data-pb-body]');
                assert.ok(/écran étroit/.test(await p.textContent('dialog[open] [data-pb-body] .ui-hint')), 'l’aide de la fenêtre le dit');
                await p.evaluate(() => document.querySelector('dialog[open]').close()); await sleep(200);
                await p.evaluate(k => localStorage.setItem(k, '{}'), AKEY);
            });

            await t(`${W} px — Réglages → Connexions (blocs l'un sous l'autre) : ↓ ne change aucune largeur`, async () => {
                await p.evaluate(() => { Object.assign(window.LCNDA_APP.state, {maintenanceTab: 'connexions'}); return window.LCNDA_APP.setModule('maintenance'); });
                await p.waitForSelector('#workspace [data-pb-root][data-pb-auto] > .pb-b > .pb-more', {state: 'attached', timeout: 20000}); await sleep(900);
                const get = () => p.evaluate(() => { const r = document.querySelector('#workspace [data-pb-root][data-pb-auto]'); const o = {}; r.querySelectorAll(':scope > .pb-b').forEach(b => { if (!b.hidden) o[b.dataset.blocKey] = {x: Math.round(b.getBoundingClientRect().left * 10) / 10, w: Math.round(b.getBoundingClientRect().width * 10) / 10}; }); return {cards: o}; });
                const a = await get(), k = Object.keys(a.cards)[0];
                assert.ok(Object.keys(a.cards).length >= 3, JSON.stringify(a));
                assert.equal(await menu(k, /Descendre/), 'ok');
                const b = await get(); sameSizes(a, b, 'Connexions après ↓');
                for (const x of Object.keys(a.cards)) near(b.cards[x].x, a.cards[x].x, 0.5, `Connexions : ${x} reste aligné`);
                // « pleine largeur » choisie : vraiment toute la ligne (même pour un panneau qui s'arrête de lui-même à 750 px)
                const k2 = Object.keys(a.cards)[1];
                assert.equal(await menu(k2, /Largeur/), 'ok');
                assert.equal(await p.evaluate(() => { const b = [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].find(x => x.textContent.includes('pleine largeur')); if (!b) return 'absent'; b.click(); return 'ok'; }), 'ok'); await sleep(350);
                const full = await p.evaluate(k => { const r = document.querySelector('#workspace [data-pb-root][data-pb-auto]'), cs = getComputedStyle(r); return {w: document.querySelector(`#workspace [data-bloc-key="${k}"]`).getBoundingClientRect().width, inner: r.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)}; }, k2);
                near(full.w, full.inner, 1, 'pleine largeur');
                const c = await get(); for (const x of Object.keys(a.cards)) if (x !== k2) near(c.cards[x].w, a.cards[x].w, 0.5, `les autres gardent leur largeur (${x})`);
                await shot('blocs-taille-5-connexions');
                await p.evaluate(k => localStorage.setItem(k, '{}'), AKEY);
            });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    if (errs.length) { fails++; console.log('✗ erreurs JS :\n  ' + errs.join('\n  ')); } else console.log('✓ aucune erreur JS');
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
