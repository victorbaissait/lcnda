#!/usr/bin/env node
/* 🕰 ⌚ ⋯ Les carrés de la barre du haut (assets/js/app-carres.js, app-carres-plus.js, app-carres-perso.js, assets/css/carres.css ;
 *  réglages : app-apparence.js « Boutons en haut à droite » ; serveur : lib/carres.php ; maquette : docs/design/topbar-heures-monde.html).
 *  1. Tous cachés au départ ; les cocher / décocher / changer l'ordre dans Réglages → Apparence ; recherche et groupes dans la liste.
 *  2. 🕰 les villes choisies, dans l'ordre choisi (ajouter, monter, retirer + ↶) ; ⌚ le rectangle et ses réglages (modèle, ↺ + ↶) ;
 *     📐 « Améliorer dans l'atelier de mise en page ».
 *  3. « ⋯ » : la barre reste sur une ligne à 1440 et à 390 px ; ce qui ne tient pas passe dans « ⋯ ».
 *  4. ＋ Créer un carré, l'exporter (fichier et code), l'importer (liste blanche : ni script, ni site, SVG nettoyé), ✕ + ↶.
 *  5. Les huit carrés de la section 10 s'ouvrent ; 🖧 et 🔔 sont de vraies lignes ; consultation 🔒 : rien ne change ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-carres-barre.js */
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
const EIGHT = ['mesures', 'caracteres', 'qr', 'imprimer', 'pause', 'concentration', 'rappels', 'vocale'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-carres-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Jeanne','LACOMBE','female','deceased'),('Louis','DURAND','male','living')");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    await t('serveur : carres_jour (le travail du jour, en lecture seule)', async () => {
        const out = JSON.parse(php(String.raw`require_once 'lib/carres.php'; echo json_encode(carres_jour($pdo));`));
        for (const k of ['day', 'created', 'modified', 'sources', 'media', 'total', 'last_sources']) assert.ok(k in out, 'clé ' + k);
        assert.ok(Array.isArray(out.last_sources));
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = (p, tag) => {
        p.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
        p.on('dialog', d => { errs.push(`${tag} : dialogue du navigateur : ${d.message()}`); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
    };
    const ready = p => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.carres?.perso && window.LCNDA_EXT?.carres?.plus && window.LCNDA_APPARENCE?.applyTopbar && document.getElementById('tb-go-act_horloge'), null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-reglages-presentation', 'old'); } catch (_) {} });
        const p = await ctx.newPage(); watch(p, '1440');
        await p.goto(base); await ready(p); await sleep(1500);
        const ids = await p.evaluate(() => window.LCNDA_EXT.carres.all().map(o => o.id));
        const shown = () => p.evaluate(() => [...document.querySelectorAll('.topbar-meta > button')].filter(e => !e.hidden && !e.hasAttribute('data-tb-off') && getComputedStyle(e).display !== 'none').map(e => e.id));
        const closePops = () => p.evaluate(() => { window.LCNDA_EXT.carres.closePop(false); document.querySelectorAll('dialog[open]').forEach(d => { delete d.dataset.dirty; d.close(); }); }).then(() => sleep(200));
        const setOn = (keys, on = true) => p.evaluate(([k, o]) => { k.forEach(x => window.LCNDA_APPARENCE.topbarSetShown(x, o)); }, [keys, on]).then(() => sleep(300));

        await t('au départ : tous les carrés existent, tous cachés ; « ⋯ » caché ; la barre ne change pas', async () => {
            assert.ok(ids.length >= 52, `2 + 42 + 8 carrés (🧺 et 🖧 sont des lignes de la liste, ⬅️ ➡️ deux carrés) : ${ids.length}`);
            for (const id of ['horloge', 'heure', ...EIGHT, 'theme', 'sauver', 'objectif', 'favoris']) assert.ok(ids.includes(id), 'carré ' + id);
            const off = await p.evaluate(l => l.filter(id => { const e = document.getElementById('tb-go-act_' + id); return !e || !e.hasAttribute('data-tb-off'); }), ids);
            assert.deepStrictEqual(off, [], 'tous cachés');
            assert.strictEqual(await p.$eval('#lc-cr-more', e => e.hidden), true, '⋯ caché');
            assert.ok(!(await shown()).some(id => /act_/.test(id)));
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-topbar-buttons')), null, 'rien d’enregistré');
        });

        await t('🖧 et 🔔 : de vraies lignes de la liste quand leur pastille est là', async () => {
            const keys = await p.evaluate(() => window.LCNDA_APPARENCE.TOPBAR_ITEMS.map(b => b[0]));
            assert.ok(keys.includes('lan') && keys.includes('loans'), 'lan et loans dans TB_ITEMS');
            const r = await p.evaluate(() => { const m = document.querySelector('.topbar-meta'); let rl = document.getElementById('rl-pill'), made = false;
                if (!rl) { rl = document.createElement('button'); rl.id = 'rl-pill'; rl.type = 'button'; rl.className = 'screen-tool'; rl.textContent = '🖧 1'; rl.title = 'Partage'; m.insertBefore(rl, m.querySelector('.status-dot')); made = true; }
                const was = rl.hidden; rl.hidden = false;
                const has = window.LCNDA_APPARENCE.topbarCfg().order.includes('lan');
                rl.hidden = true; const gone = !window.LCNDA_APPARENCE.topbarCfg().order.includes('lan');
                rl.hidden = was; if (made) rl.remove();
                return {has, gone}; });
            assert.deepStrictEqual(r, {has: true, gone: true});
        });

        await t('Réglages → Apparence : cocher, décocher, changer l’ordre ; chercher et filtrer par groupe', async () => {
            await p.evaluate(() => { location.hash = '#maintenance/design'; }); await sleep(2500);
            await p.waitForSelector('#lc-topbar-buttons [data-cr-q]', {timeout: 15000});
            assert.strictEqual(await p.$eval('#lc-tb-order [data-order-key="act_theme"]', e => e.dataset.crGroup), 'Affichage');
            assert.ok(await p.$('#lc-tb-order [data-order-key="act_heure"] [data-cr-cfg]'), '⚙ sur la ligne ⌚');
            await p.click('#lc-tb-order [data-order-key="act_theme"] [data-tb-show]'); await sleep(700);
            assert.ok((await shown()).includes('tb-go-act_theme'), '🌓 montré');
            await p.click('#lc-tb-order [data-order-key="act_qr"] [data-tb-show]'); await sleep(700);
            assert.ok((await shown()).includes('tb-go-act_qr'), '▦ montré');
            const before = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-topbar-buttons')).order);
            const iq = before.indexOf('act_qr');
            await p.focus('#lc-tb-order [data-order-key="act_qr"] .order-grip'); await p.keyboard.press('Alt+ArrowUp'); await sleep(600);
            const after = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-topbar-buttons')).order);
            assert.strictEqual(after.indexOf('act_qr'), iq - 1, 'monté d’un cran');
            const bar = await p.evaluate(() => [...document.querySelectorAll('.topbar-meta > button')].map(e => e.id));
            const o = after.filter(k => bar.includes('tb-go-' + k)).map(k => 'tb-go-' + k), b = bar.filter(id => o.includes(id));
            assert.deepStrictEqual(b, o, 'la barre suit l’ordre');
            await p.click('#lc-tb-order [data-order-key="act_theme"] [data-tb-show]'); await sleep(700);
            assert.ok(!(await shown()).includes('tb-go-act_theme'), '🌓 caché');
            await p.fill('#lc-topbar-buttons [data-cr-q]', 'concentration'); await sleep(200);
            const vis = await p.$$eval('#lc-tb-order .order-row', els => els.filter(e => !e.hidden).map(e => e.dataset.orderKey));
            assert.deepStrictEqual(vis, ['act_concentration']);
            await p.fill('#lc-topbar-buttons [data-cr-q]', ''); await p.selectOption('#lc-topbar-buttons [data-cr-g]', 'Mon rythme'); await sleep(200);
            const grp = await p.$$eval('#lc-tb-order .order-row', els => els.filter(e => !e.hidden).map(e => e.dataset.orderKey));
            for (const k of ['act_pause', 'act_concentration', 'act_rappels', 'act_vocale']) assert.ok(grp.includes(k), k);
            assert.ok(grp.every(k => k.startsWith('act_')));
            await p.selectOption('#lc-topbar-buttons [data-cr-g]', '');
        });

        await t('🕰 les villes choisies, dans l’ordre choisi : ajouter, monter, retirer (↶ la remet)', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-carres-villes', JSON.stringify([{tz: 'Europe/Paris', name: 'Paris', country: 'France'}])));
            await setOn(['act_horloge']);
            await p.click('#tb-go-act_horloge'); await p.waitForSelector('#lc-cr-clock');
            await p.click('#lc-cr-clock [data-cr-edit]'); await sleep(200);
            for (const q of ['Tokyo', 'Montréal']) { await p.fill('#lc-cr-q', q); await sleep(200); await p.keyboard.press('Enter'); await sleep(300); }
            const names = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-villes')).map(c => c.name));
            assert.deepStrictEqual(await names(), ['Paris', 'Tokyo', 'Montréal']);
            await p.click('#lc-cr-clock .lc-cr-edrow[data-i="2"] [data-cr-mv="-1"]'); await sleep(200);
            assert.deepStrictEqual(await names(), ['Paris', 'Montréal', 'Tokyo']);
            await p.click('#lc-cr-clock .lc-cr-edrow[data-i="0"] [data-cr-rm]'); await sleep(300);
            assert.deepStrictEqual(await names(), ['Montréal', 'Tokyo']);
            await p.locator('.toast', {hasText: 'retirée'}).last().locator('button', {hasText: 'Annuler'}).click(); await sleep(400);
            assert.deepStrictEqual(await names(), ['Paris', 'Montréal', 'Tokyo'], '↶ Annuler');
            await p.click('#lc-cr-clock [data-cr-done]'); await sleep(200);
            const shownNames = await p.$$eval('#lc-cr-clock .lc-cr-city .lc-cr-nm', els => els.map(e => e.firstChild.textContent.trim()));
            assert.deepStrictEqual(shownNames, ['Paris', 'Montréal', 'Tokyo'], 'le panneau suit l’ordre');
            await closePops();
        });

        await t('⌚ le rectangle : options, modèle « Gare », ↺ + ↶, export ; 📐 ouvre l’atelier de mise en page', async () => {
            await setOn(['act_heure']);
            assert.match(await p.$eval('#tb-go-act_heure', e => e.textContent), /\d{1,2}:\d{2}/, 'l’heure est là');
            await p.click('#lc-tb-order [data-order-key="act_heure"] [data-cr-cfg]'); await p.waitForSelector('dialog[open] [data-cr-rf]');
            await p.check('dialog[open] [data-cr-rf] input[name="week"]'); await sleep(300);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-horloge')).rect.week), true, 'n° de semaine gardé');
            assert.match(await p.$eval('#tb-go-act_heure', e => e.textContent), /S\d{1,2}|W\d{1,2}/, 'la vraie barre suit');
            await p.click('dialog[open] [data-cr-pre="1"]'); await sleep(300);
            const gare = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-horloge')).rect);
            assert.strictEqual(gare.sec, true); assert.strictEqual(gare.kind, 'both'); assert.strictEqual(gare.auto, false);
            await p.click('dialog[open] [data-cr-reset]'); await sleep(300);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-horloge')).rect.kind), 'digital');
            await p.locator('.toast', {hasText: 'Sobre'}).last().locator('button', {hasText: 'Annuler'}).click(); await sleep(400);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-horloge')).rect.kind), 'both', '↶ Annuler');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog[open] [data-cr-export]')]);
            const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); assert.strictEqual(j.type, 'lcnda-rectangle-heure'); assert.strictEqual(j.style.kind, 'both');
            await p.evaluate(() => { window.LCNDA_EXT.layoutKit.openEditor = async o => { window.__lay = o; }; });
            await p.click('dialog[open] [data-cr-rlayout]'); await sleep(400);
            const lay = await p.evaluate(() => ({name: window.__lay?.name, n: window.__lay?.doc?.pages?.[0]?.items?.length, src: String(window.__lay?.doc?.pages?.[0]?.items?.[1]?.src || window.__lay?.doc?.pages?.[0]?.items?.[1]?.frame?.src || JSON.stringify(window.__lay?.doc?.pages?.[0]?.items?.[1] || '')).slice(0, 40)}));
            assert.ok(lay.name && lay.n >= 2, '📐 : un document avec le dessin : ' + JSON.stringify(lay));
            assert.match(lay.src, /svg/);
            await closePops();
        });

        await t('« ⋯ » : à 1440 px, la barre tient sur une ligne ; ce qui dépasse est dans « ⋯ » et s’ouvre de là', async () => {
            await setOn(ids.filter(id => !/^my_/.test(id)).map(id => 'act_' + id)); await sleep(800);
            const m = await p.evaluate(() => { const meta = document.querySelector('.topbar-meta'), bs = [...meta.children].filter(e => e.tagName === 'BUTTON' && e.getClientRects().length && getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect()), t0 = Math.min(...bs.map(r => r.top));
                return {rows: bs.some(r => r.top >= t0 + 20) ? 2 : 1, more: !document.getElementById('lc-cr-more').hidden, ovf: meta.querySelectorAll(':scope > [data-tb-ovf]').length, h: Math.round(document.querySelector('.topbar').getBoundingClientRect().height), scroll: document.documentElement.scrollWidth - innerWidth}; });
            assert.strictEqual(m.rows, 1, 'une seule ligne'); assert.ok(m.more && m.ovf > 0, '⋯ montré avec ' + m.ovf); assert.ok(m.scroll <= 0, 'pas de défilement de côté');
            assert.strictEqual(await p.evaluate(() => document.getElementById('lc-cr-more').nextElementSibling?.id), 'aide-haut-open', '⋯ juste avant ?');
            await p.click('#lc-cr-more'); await p.waitForSelector('.lc-cr-morepop [role=menuitem]');
            await p.fill('.lc-cr-morepop [data-cr-more-q]', 'mesures'); await sleep(150); await p.keyboard.press('Enter');
            await p.waitForSelector('.lc-cr-p-mesures'); await closePops();
        });

        await t('les huit carrés de la section 10 s’ouvrent (📏 Ω ▦ 🖨 ☕ ◎ ⏰ 🎙)', async () => {
            await setOn(ids.filter(id => !EIGHT.includes(id) && !/^my_/.test(id)).map(id => 'act_' + id), false); await setOn(EIGHT.map(id => 'act_' + id)); await sleep(500);
            const go = id => p.evaluate(i => document.getElementById('tb-go-act_' + i).click(), id).then(() => sleep(500));
            await go('mesures'); assert.ok(await p.$('.lc-cr-p-mesures [data-cr-af] *'), '📏 le convertisseur d’autrefois'); await closePops();
            await p.evaluate(() => { const i = document.createElement('input'); i.id = 't-char'; document.body.appendChild(i); i.focus(); });
            await go('caracteres'); assert.ok((await p.$$('.lc-cr-p-chars [data-cr-ch]')).length > 5, 'Ω des caractères');
            const rel = await p.$$eval('.lc-cr-p-chars [data-cr-ch]', els => els.map(e => e.dataset.crCh).filter(c => ['✝', '✞', '✡', '☪', '☦', '☩'].includes(c)));
            assert.deepStrictEqual(rel, [], 'aucun symbole religieux');
            await p.click('.lc-cr-p-chars [data-cr-ch]'); await sleep(200);
            assert.ok((await p.$eval('#t-char', e => e.value)).length >= 1, 'tapé dans la case'); await closePops(); await p.evaluate(() => document.getElementById('t-char').remove());
            await go('qr'); assert.ok(await p.$('.lc-cr-p-qr .lc-cr-qr svg path'), '▦ le code QR fait ici');
            assert.ok(await p.$('.lc-cr-p-qr [data-cr-qrl]'), '📐 sur le QR');
            await p.evaluate(() => { window.__lay = null; }); await p.click('.lc-cr-p-qr [data-cr-qrl]'); await sleep(300);
            assert.ok(await p.evaluate(() => !!window.__lay?.doc), '📐 QR → atelier'); await closePops();
            await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
            await go('imprimer'); await sleep(600); assert.ok(await p.evaluate(() => window.__printed >= 1 || !!document.querySelector('dialog[open]')), '🖨 imprime (ou ouvre le choix d’impression)'); await closePops();
            await go('pause'); await p.check('.lc-cr-p-pause [data-cr-pon]'); await sleep(200);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-donnees')).pause.on), true, '☕ allumé'); await closePops();
            await go('concentration'); assert.ok(await p.evaluate(() => document.documentElement.classList.contains('lc-cr-focus')), '◎ allumé');
            assert.ok(await p.$('#lc-cr-focus-out'), '◎ Sortir'); await p.keyboard.press('Escape'); await sleep(200);
            assert.ok(!(await p.evaluate(() => document.documentElement.classList.contains('lc-cr-focus'))), 'Échap : sorti');
            await go('rappels'); await p.waitForSelector('.lc-cr-p-rappels .lc-cr-pop-body :is(ul, p)'); await closePops();
            await go('vocale'); assert.ok(await p.$('.lc-cr-p-vocale [data-cr-vrec]'), '🎙 ● Enregistrer'); await closePops();
        });

        await t('＋ Créer un carré : éditeur, aperçu, 📐 ; il arrive dans la barre et dans « Mes carrés »', async () => {
            await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { location.hash = '#maintenance/design'; }); await sleep(2500);
            await p.waitForSelector('#lc-topbar-buttons .lc-cr-mine [data-cr-new]');
            await p.click('#lc-topbar-buttons [data-cr-new]'); await p.waitForSelector('dialog[open] [data-cr-mf]');
            await p.fill('dialog[open] input[name="label"]', 'Les VALOMBRE'); await p.fill('dialog[open] input[name="icon"]', '🏡');
            await p.fill('dialog[open] input[name="tip"]', 'Notes sur la famille VALOMBRE');
            await p.selectOption('dialog[open] select[name="kind"]', 'panel'); await p.fill('dialog[open] textarea[name="v_panel"]', 'Le moulin VALOMBRE, voir https://exemple.invalid/x');
            await p.selectOption('dialog[open] select[name="shape"]', 'arrondi'); await sleep(200);
            assert.match(await p.$eval('dialog[open] [data-cr-mprev]', e => e.textContent), /🏡/, 'aperçu en direct');
            await p.evaluate(() => { window.__lay = null; }); await p.click('dialog[open] [data-cr-mlayout]'); await sleep(300);
            assert.ok(await p.evaluate(() => !!window.__lay?.doc?.pages?.[0]?.items?.length), '📐 carré → atelier');
            await p.click('dialog[open] button[type=submit]'); await sleep(1500);
            const l = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-perso')));
            assert.strictEqual(l.length, 1); assert.strictEqual(l[0].label, 'Les VALOMBRE'); assert.ok(!/https?:/.test(l[0].action.v), 'pas d’adresse de site gardée');
            const id = 'tb-go-act_my_' + l[0].id;
            assert.strictEqual(await p.$eval('#' + id, e => e.hasAttribute('data-tb-off')), false, 'dans la barre (ou dans « ⋯ »)');
            assert.ok(await p.$(`#${id}.is-arrondi`));
            await p.evaluate(x => document.getElementById(x).click(), id); await p.waitForSelector('.lc-cr-pop .lc-cr-paneltxt'); assert.match(await p.textContent('.lc-cr-pop .lc-cr-paneltxt'), /moulin VALOMBRE/); await closePops();
            await p.waitForSelector(`#lc-topbar-buttons .lc-cr-mylist [data-cr-my="${l[0].id}"]`);
        });

        await t('partager : fichier .lcnda-carre et code ; importer : vérifié par liste blanche (ni script, ni site, SVG nettoyé)', async () => {
            const myId = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-perso'))[0].id);
            await p.click(`.lc-cr-mylist [data-cr-my="${myId}"] [data-cr-mysh]`); await p.waitForSelector('dialog[open] [data-cr-code]');
            const code = await p.$eval('dialog[open] [data-cr-code]', e => e.value); assert.match(code, /^LCNDA-CARRE-1:/);
            assert.ok(await p.$('dialog[open] .lc-cr-qr svg'), 'code QR');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog[open] [data-cr-file]')]);
            assert.match(dl.suggestedFilename(), /\.lcnda-carre$/);
            const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); assert.strictEqual(file.type, 'lcnda-carre'); assert.strictEqual(file.carre.label, 'Les VALOMBRE');
            await closePops();
            const evil = await p.evaluate(() => { const P = window.LCNDA_EXT.carres.perso; const r = P.unpack(JSON.stringify({type: 'lcnda-carre', version: 1, carre: {label: 'DURAND <script>x</script>', icon: '<img src=x onerror=alert(1)>',
                svg: '<svg viewBox="0 0 24 24" onload="alert(1)"><script>alert(1)</script><a href="https://exemple.invalid"><circle cx="12" cy="12" r="9" fill="url(https://exemple.invalid/x)"/></a><rect x="2" y="2" width="20" height="20" style="fill:red"/><image href="https://exemple.invalid/a.png"/></svg>',
                action: {kind: 'link', v: 'https://exemple.invalid'}}}));
                let bad = ''; try { P.unpack('{"type":"autre"}'); } catch (e) { bad = e.message; }
                let big = ''; try { P.unpack('x'.repeat(30000)); } catch (e) { big = e.message; }
                return {o: r.o, drop: r.drop, bad, big}; });
            assert.ok(!/[<>]/.test(evil.o.label), 'nom nettoyé : ' + evil.o.label);
            assert.ok(!/[<>]/.test(evil.o.icon), 'icône nettoyée');
            assert.ok(!/script|onload|href|url\(|style|image/i.test(evil.o.svg), 'SVG nettoyé : ' + evil.o.svg);
            assert.ok(/<rect/.test(evil.o.svg), 'les formes restent');
            assert.notStrictEqual(evil.o.action.kind, 'link'); assert.ok(!/https?:/.test(JSON.stringify(evil.o).split('http://www.w3.org/2000/svg').join('')), 'aucune adresse de site (seul l’espace de noms SVG)');
            assert.ok(evil.drop.length >= 1, 'on dit ce qui n’est pas repris'); assert.ok(evil.bad && evil.big, 'erreurs claires');
            // importer le code par la fenêtre
            await p.click('#lc-topbar-buttons [data-cr-imp]'); await p.waitForSelector('dialog[open] [data-cr-ic]');
            await p.fill('dialog[open] [data-cr-ic]', code); await sleep(300);
            assert.match(await p.textContent('dialog[open] [data-cr-iprev]'), /Les VALOMBRE/, 'aperçu avant');
            await p.click('dialog[open] button[type=submit]'); await sleep(1500);
            const l = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-perso')));
            assert.strictEqual(l.length, 2); assert.notStrictEqual(l[0].id, l[1].id, 'un nouvel identifiant');
            assert.strictEqual(await p.$eval('#tb-go-act_my_' + l[1].id, e => e.hasAttribute('data-tb-off')), false);
            // ✕ retirer, ↶ le remet
            await p.waitForSelector(`.lc-cr-mylist [data-cr-my="${l[1].id}"] [data-cr-myrm]`);
            await p.click(`.lc-cr-mylist [data-cr-my="${l[1].id}"] [data-cr-myrm]`); await sleep(1200);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-perso')).length), 1);
            assert.strictEqual(await p.$('#tb-go-act_my_' + l[1].id), null, 'parti de la barre');
            await p.locator('.toast', {hasText: 'retiré'}).last().locator('button', {hasText: 'Annuler'}).click(); await sleep(1200);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-perso')).length), 2, '↶ Annuler');
        });

        await t('390 px et thème sombre : une ligne, pas de défilement de côté, « ⋯ » ouvre ce qui est caché', async () => {
            const keep = await p.evaluate(() => Object.fromEntries(['genealogie-topbar-buttons', 'genealogie-carres-perso', 'genealogie-carres-villes', 'genealogie-carres-horloge', 'genealogie-carres-donnees'].map(k => [k, localStorage.getItem(k)])));
            const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
            await c2.addInitScript(k => { try { if (!sessionStorage.getItem('t-once')) { sessionStorage.setItem('t-once', '1'); Object.entries(k).forEach(([a, b]) => { if (b != null) localStorage.setItem(a, b); }); } } catch (_) {} }, keep);
            const q = await c2.newPage(); watch(q, '390');
            await q.goto(base); await ready(q);
            await q.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); }); await sleep(2000);
            const m = await q.evaluate(() => { const meta = document.querySelector('.topbar-meta'), vis = [...meta.children].filter(e => e.tagName === 'BUTTON' && e.getClientRects().length && getComputedStyle(e).display !== 'none'), t0 = Math.min(...vis.map(e => e.getBoundingClientRect().top));
                return {rows: vis.some(e => e.getBoundingClientRect().top >= t0 + 20) ? 2 : 1, more: getComputedStyle(document.getElementById('lc-cr-more')).display !== 'none' && !document.getElementById('lc-cr-more').hidden,
                    scroll: document.documentElement.scrollWidth - innerWidth, right: Math.round(Math.max(...vis.map(e => e.getBoundingClientRect().right)) - innerWidth), dark: document.documentElement.dataset.theme}; });
            assert.strictEqual(m.dark, 'dark'); assert.ok(m.rows <= 1, 'une ligne'); assert.ok(m.more, '⋯ visible'); assert.ok(m.scroll <= 0 && m.right <= 0, 'rien ne dépasse : ' + JSON.stringify(m));
            await q.click('#lc-cr-more'); await q.waitForSelector('.lc-cr-morepop [role=menuitem]');
            const pr = await q.$eval('.lc-cr-morepop', e => { const r = e.getBoundingClientRect(); return {l: r.left, r: r.right}; }); assert.ok(pr.l >= 0 && pr.r <= 390, 'le menu tient dans l’écran');
            await q.click('.lc-cr-morepop [data-cr-i]'); await sleep(500);
            await c2.close();
        });

        await t('consultation 🔒 : les carrés se lisent, rien ne se crée ni ne s’importe', async () => {
            kioskOn(true);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.carres?.perso, null, {timeout: 30000}); await sleep(1500);
                await p.evaluate(() => { location.hash = '#maintenance/design'; }); await sleep(2500);
                if (await p.$('#lc-topbar-buttons .lc-cr-mine')) {
                    assert.strictEqual(await p.$eval('#lc-topbar-buttons [data-cr-new]', e => e.disabled), true, '＋ grisé');
                    assert.strictEqual(await p.$eval('#lc-topbar-buttons [data-cr-imp]', e => e.disabled), true, '⇣ grisé');
                }
                const n0 = await p.evaluate(() => localStorage.getItem('genealogie-carres-perso'));
                await p.evaluate(() => { window.LCNDA_EXT.carres.perso.openEditor(); window.LCNDA_EXT.carres.perso.openImport(); }); await sleep(300);
                assert.strictEqual(await p.$('dialog[open] [data-cr-mf], dialog[open] [data-cr-ic]'), null, 'aucune fenêtre de création');
                assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-carres-perso')), n0);
                await p.evaluate(() => window.LCNDA_APPARENCE.topbarSetShown('act_vocale', true)); await sleep(300);
                await p.evaluate(() => document.getElementById('tb-go-act_vocale').click()); await sleep(300);
                assert.strictEqual(await p.$('.lc-cr-p-vocale'), null, '🎙 ne s’ouvre pas en consultation');
                await p.evaluate(() => document.getElementById('tb-go-act_horloge')?.click()); await sleep(300);
                if (await p.$('#lc-cr-clock')) assert.strictEqual(await p.$eval('#lc-cr-clock [data-cr-edit]', e => e.disabled), true, '✎ grisé');
                await closePops();
            } finally { kioskOn(false); }
        });

        await t('aucune erreur JavaScript, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTous les essais passent.');
    process.exit(fails ? 1 : 0);
})();
