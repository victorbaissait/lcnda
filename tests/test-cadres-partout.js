#!/usr/bin/env node
/* 🖼 Cadres partout (assets/js/heritage-cadres-pages.js, heritage-cadres.js) :   node tests/test-cadres-partout.js
 *  1. Recherche → « Que manque-t-il ? » : « 🖼 Cadres… » est dans le ⋯ de la page ; « Les cadres des personnes » → 5 px, rouge, coins 12 px
 *     posés en direct sur les cadres des personnes, gardés (genealogie-cadres-pages, rechargé), « ↺ Comme au départ » → comme avant ;
 *  2. chaque page couverte a l'entrée (Documents, Enquêtes, Chronologie, Données, Comparaison, Recherche › Où chercher, Poser une question…) ;
 *  3. mode consultation : pas d'entrée ; la clé est dans SITE_DEFAULT_KEYS (api.php et app.js) ; aucune erreur JavaScript.
 * Base de tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND).
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 10).join('\n  ')); } };
const RED = 'rgb(208, 24, 47)';

(async () => {
    await t('fichiers : script dans index.php, clé dans SITE_DEFAULT_KEYS (api.php et app.js), traductions', () => {
        assert.match(read('index.php'), /heritage-cadres-pages\.js\?v=\d+/);
        assert.ok(read('api.php').includes("'genealogie-cadres-pages'"), 'api.php');
        assert.ok(read('assets/js/app.js').includes("'genealogie-cadres-pages'"), 'app.js');
        const en = JSON.stringify(JSON.parse(read('assets/i18n/en.json')));
        assert.ok(en.includes('Which frames?') && en.includes('Frame of this card…'));
    });

    const {start, sleep} = require('./prendre-depuis-seed.js');
    const B = await start();
    const p = B.page;
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    const style = sel => p.evaluate(s => { const el = document.querySelector(s); if (!el) return null; const c = getComputedStyle(el); return {w: c.borderTopWidth, c: c.borderTopColor, r: c.borderTopLeftRadius}; }, sel);
    const closeAll = () => p.evaluate(() => { window.LCNDA_EXT.cadres?.close(); document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); }); });
    const goResearch = async k => { await closeAll(); await p.evaluate(k => { const A = window.LCNDA_APP; A.state.researchKind = k; A.setModule('recherche'); }, k); };
    const goModule = async m => { await closeAll(); await p.evaluate(m => window.LCNDA_APP.setModule(m), m); };
    const num = async (k, v) => { await p.fill(`.cadre-pop [data-cadre-num="${k}"]`, String(v)); await p.$eval(`.cadre-pop [data-cadre-num="${k}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true}))); };
    const setRed = async () => { await p.waitForSelector('.cadre-pop', {timeout: 8000}); await num('bw', 5); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="rouge"]'); await num('br', 12); };
    const closePop = async () => { await p.click('.cadre-pop .cadre-foot [data-cadre-close]'); await p.waitForSelector('.cadre-pop', {state: 'detached'}); await sleep(300); };
    /** ouvre « 🖼 Cadres… » (dans le ⋯ de l'en-tête) puis choisit une sorte de cadres */
    const openEntry = async label => {
        await p.waitForSelector('#workspace [data-cadres-page]', {state: 'attached', timeout: 15000});
        await p.evaluate(() => { const d = document.querySelector('#workspace [data-cadres-page]').closest('details'); if (d) d.open = true; });
        await p.click('#workspace [data-cadres-page]');
        await p.waitForSelector('.ui-actmenu', {timeout: 5000});
        if (label) await p.locator('.ui-actmenu-i', {hasText: label}).first().click();
    };
    const CARD = '#workspace .h-gap-card';
    let base;
    try {
        await t('🔍 Que manque-t-il ? : « 🖼 Cadres… » dans le ⋯ de la page', async () => {
            await goResearch('gaps'); await p.waitForSelector(CARD, {timeout: 30000}); await sleep(500);
            const where = await p.evaluate(() => { const b = document.querySelector('#workspace [data-cadres-page]'); return b && !!b.closest('.page-header details.ui-ph-more'); });
            assert.strictEqual(where, true, 'l’entrée est rangée dans le ⋯ de l’en-tête');
            base = await style(CARD);
        });
        await t('🔍 Que manque-t-il ? : les cadres des personnes — 5 px, rouge, coins 12 px, en direct, gardés, rechargés', async () => {
            await openEntry('Les cadres des personnes');
            await setRed();
            let s = await style(CARD); assert.deepStrictEqual([s.w, s.c, s.r], ['5px', RED, '12px'], 'en direct');
            await closePop();
            const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages') || '{}'));
            assert.deepStrictEqual(kept['recherche.gaps'].person, {bw: 5, bc: 'rouge', br: 12});
            const all = await p.evaluate(s => [...document.querySelectorAll(s)].every(el => getComputedStyle(el).borderTopWidth === '5px'), CARD);
            assert.ok(all, 'tous les cadres des personnes');
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.cadresPages, null, {timeout: 60000});
            await goResearch('gaps'); await p.waitForSelector(CARD, {timeout: 30000}); await sleep(600);
            s = await style(CARD); assert.deepStrictEqual([s.w, s.c, s.r], ['5px', RED, '12px'], 'après rechargement');
        });
        await t('🔍 Que manque-t-il ? : « ↺ Comme au départ » → comme avant ; ↶ Annuler le remet', async () => {
            await openEntry('Comme au départ'); await sleep(400);
            const s = await style(CARD); assert.deepStrictEqual([s.w, s.c, s.r], [base.w, base.c, base.r], 'comme avant');
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-cadres-pages')), null, 'plus rien de gardé');
            const u = p.locator('.toast.undo .ui-toast-btn').last(); await u.waitFor({timeout: 8000}); await u.click(); await sleep(600);
            assert.strictEqual((await style(CARD)).w, '5px', '↶ Annuler');
            await p.evaluate(() => { localStorage.removeItem('genealogie-cadres-pages'); window.LCNDA_EXT.cadresPages.paint(); }); await sleep(200);
        });
        // chaque page couverte : l'entrée est là (et propose au moins une sorte de cadres)
        const PAGES = [['module', 'documents'], ['module', 'enquetes'], ['module', 'chronologie'], ['module', 'donnees'], ['module', 'comparaison'],
            ['research', 'ou_chercher'], ['research', 'question'], ['research', 'web'], ['research', 'saved']];
        for (const [kind, k] of PAGES) {
            await t(`🖼 « Cadres… » sur ${kind === 'module' ? k : 'Recherche › ' + k}`, async () => {
                if (kind === 'module') await goModule(k); else await goResearch(k);
                await p.waitForSelector('#workspace [data-cadres-page]', {state: 'attached', timeout: 20000});
                const n = await p.evaluate(() => window.LCNDA_EXT.cadresPages.current()?.kinds.length || 0);
                assert.ok(n >= 1, 'au moins une sorte de cadres');
            });
        }
        await t('🔍 Que manque-t-il ? : l’espace dedans et autour (curseur, chaque côté à part), gardé, « ↺ Comme avant »', async () => {
            await goResearch('gaps'); await p.waitForSelector(CARD, {timeout: 30000}); await sleep(300);
            const pad0 = await p.$eval(CARD, el => getComputedStyle(el).paddingLeft);
            await openEntry('Les cadres des personnes'); await p.waitForSelector('.cadre-pop');
            await num('pd', 30); await num('mg', 20);
            let r = await p.$eval(CARD, el => { const c = getComputedStyle(el); return [c.paddingLeft, c.paddingTop, c.marginTop]; });
            assert.deepStrictEqual(r, ['30px', '30px', '20px'], 'en direct');
            await p.click('.cadre-pop [data-cadre-sp="pd"][data-on="1"]'); await num('pdc.3', 44);
            r = await p.$eval(CARD, el => { const c = getComputedStyle(el); return [c.paddingLeft, c.paddingTop]; });
            assert.deepStrictEqual(r, ['44px', '30px'], 'chaque côté à part');
            await closePop();
            const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages') || '{}')['recherche.gaps'].person);
            assert.deepStrictEqual(kept, {pdc: [30, 30, 30, 44], mg: 20});
            await openEntry('Les cadres des personnes'); await p.waitForSelector('.cadre-pop');
            await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            assert.strictEqual(await p.$eval(CARD, el => getComputedStyle(el).paddingLeft), pad0, '« ↺ Comme avant »');
            await p.evaluate(() => { localStorage.removeItem('genealogie-cadres-pages'); window.LCNDA_EXT.cadresPages.paint(); });
        });
        await t('🖌 les traits dessinés : chacun dans le panneau (avec son dessin) et posé en border-image visible', async () => {
            const r = await p.evaluate(() => {
                const C = window.LCNDA_EXT.cadres, box = document.createElement('div'); box.style.cssText = 'width:200px;height:80px'; document.getElementById('workspace').appendChild(box);
                const out = C.DRAWN.map(d => { C.apply(box, {bs: d.k, bw: 5, bc: 'rouge'}); const c = getComputedStyle(box); return [d.k, c.borderImageSource.startsWith('url("data:image/svg+xml') || c.borderImageSource.startsWith("url('data:image/svg+xml"), c.borderTopStyle, c.borderTopWidth]; });
                box.remove(); return {n: C.DRAWN.length, out};
            });
            assert.ok(r.n >= 20, 'au moins 20 traits dessinés');
            r.out.forEach(([k, img, st, w]) => { assert.ok(img, k + ' : border-image'); assert.strictEqual(st, 'solid', k); assert.strictEqual(w, '5px', k); });
            await openEntry('Les cadres des personnes'); await p.waitForSelector('.cadre-pop');
            const tiles = await p.$$eval('.cadre-pop .cadre-bsx button[data-v]', bs => bs.filter(b => (b.querySelector('i')?.getAttribute('style') || '').includes('border-image')).length);
            assert.ok(tiles >= 20, 'les dessins dans la grille des styles');
            assert.ok(await p.$('.cadre-pop .cadre-bsg'), 'rangés : Classiques / Lignes / Motifs / Ornements (repliables)');
            await p.click('.cadre-pop [data-cadre-grp="m"]'); // (les groupes sont fermés au départ : ▸ Motifs)
            await p.click('.cadre-pop [data-cadre-set="bs"][data-v="pearls"]');
            assert.match(await p.$eval(CARD, el => getComputedStyle(el).borderImageSource), /svg/, 'en direct');
            await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            await p.evaluate(() => { localStorage.removeItem('genealogie-cadres-pages'); window.LCNDA_EXT.cadresPages.paint(); });
        });
        await t('🕵️ enquête : un trait sur le bloc « Journal » → le contenu ne colle plus au bord (≥ 8 px)', async () => {
            await B.openInv(1); await sleep(600);
            const r = await p.evaluate(() => new Promise(res => {
                const blk = document.querySelector('.investigation-detail [data-enq-blk="journal"]'); if (!blk) return res(null);
                window.LCNDA_EXT.cadres.apply(blk, {bw: 4, bc: 'rouge'});
                requestAnimationFrame(() => requestAnimationFrame(() => {
                    const b = blk.getBoundingClientRect(), bl = parseFloat(getComputedStyle(blk).borderLeftWidth);
                    const eb = blk.querySelector('.eyebrow') || blk.querySelector('h3'); const q = eb.getBoundingClientRect();
                    res({gap: q.left - (b.left + bl), auto: blk.classList.contains('cadre-pad-auto')});
                }));
            }));
            assert.ok(r, 'le bloc Journal'); assert.ok(r.auto, 'espace ajouté tout seul'); assert.ok(r.gap >= 8, 'écart ' + r.gap);
        });
        await t('serveur : les traits dessinés et l’espace sont gardés (cadre_clean), le même dessin qu’à l’écran (cadre_drawn_css)', async () => {
            const {spawnSync} = require('child_process');
            const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
            const php = findPhp([devBundledPhp()]) || 'php';
            const js = await p.evaluate(() => { const C = window.LCNDA_EXT.cadres; return Object.fromEntries(C.DRAWN.map(d => [d.k, C.drawnCss(d.k, '#d0182f')])); });
            const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`require 'lib/cadres.php'; $j = json_decode(stream_get_contents(STDIN), true); $bad = []; foreach ($j as $k => $v) { if (cadre_drawn_css($k, '#d0182f') !== $v) { $bad[] = $k; } }
                echo json_encode(['bad' => $bad, 'c' => cadre_clean(['bs' => 'wave', 'pd' => 12, 'mgc' => [1, 2, 3, 4], 'sides' => ['t' => ['s' => 'wave']]]), 'evil' => cadre_clean(['bs' => 'wave;x', 'pd' => 81, 'mg' => -1, 'pdc' => [1, 2, 3]]), 'attr' => cadre_from_attr(cadre_to_attr(['pdc' => [1, 2, 3, 4], 'mg' => 5]))]);`], {cwd: root, encoding: 'utf8', input: JSON.stringify(js)});
            const o = JSON.parse(r.stdout);
            assert.deepStrictEqual(o.bad, [], 'même dessin');
            assert.deepStrictEqual(o.c, {bs: 'wave', pd: 12, mgc: [1, 2, 3, 4]}, 'un côté à part : traits de CSS seulement');
            assert.deepStrictEqual(o.evil, [], 'valeurs piégées refusées');
            assert.deepStrictEqual(o.attr, {pdc: [1, 2, 3, 4], mg: 5});
        });
        await t('📄 Documents : « 🖼 Cadre de cette carte… » (clic droit) → cette carte seulement, par-dessus la page ; « ↺ Comme les autres »', async () => {
            await goModule('documents'); await p.waitForSelector('#workspace .ui-card[data-ong-card]', {timeout: 20000}); await sleep(500);
            const C1 = '#workspace .ui-card[data-ong-card]', C2 = '#workspace .ui-card[data-ong-card] ~ .ui-card[data-ong-card]';
            const b0 = await style(C2);
            await p.click(C1, {button: 'right'}); await p.waitForSelector('.ui-actmenu');
            await p.locator('.ui-actmenu-i', {hasText: 'Cadre de cette carte'}).first().click();
            await setRed(); await closePop();
            let s = await style(C1); assert.deepStrictEqual([s.w, s.c, s.r], ['5px', RED, '12px'], 'la carte');
            s = await style(C2); assert.deepStrictEqual([s.w, s.c], [b0.w, b0.c], 'les autres ne bougent pas');
            const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages') || '{}').documents);
            const k = Object.keys(kept)[0]; assert.match(k, /^i:cards:ong-card\./, 'gardée par carte'); assert.deepStrictEqual(kept[k], {bw: 5, bc: 'rouge', br: 12});
            // la page entière en bleu : la carte garde son rouge par-dessus
            await openEntry('Les cartes'); await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="bleu"]'); await closePop();
            assert.strictEqual((await style(C1)).c, RED, 'la carte passe devant la page');
            assert.notStrictEqual((await style(C2)).c, b0.c === RED ? 'x' : RED, 'les autres suivent la page');
            await p.click(C1, {button: 'right'}); await p.waitForSelector('.ui-actmenu');
            await p.locator('.ui-actmenu-i', {hasText: 'Comme les autres'}).first().click(); await sleep(300);
            assert.strictEqual((await style(C1)).c, (await style(C2)).c, '« ↺ Comme les autres » : comme la page');
            await p.evaluate(() => { localStorage.removeItem('genealogie-cadres-pages'); window.LCNDA_EXT.cadresPages.paint(); });
        });
        await t('⚙️ Réglages de l’onglet (Diagrammes) : la ligne « 🖼 Cadres de l’onglet » (même réglage que le ⋯ de la page)', async () => {
            await goModule('diagrammes'); await p.waitForSelector('#workspace [data-dgo-settings]', {timeout: 20000});
            await p.click('#workspace .page-header [data-dgo-settings]'); await p.waitForSelector('dialog[open] [data-cadres-tab]', {timeout: 8000});
            const r = await p.evaluate(() => [document.querySelector('dialog[open] [data-cadres-tab]').dataset.cadresTab, window.LCNDA_EXT.cadresPages.current()?.id]);
            assert.strictEqual(r[0], r[1]); assert.strictEqual(r[0], 'diagrammes');
            await closeAll();
        });
        await t('⚙️ Réglages → Apparence : « 🖼 Tous les cadres » — règle générale, règles des pages, exceptions ; filtre ; ↺ Enlever et ↶ ; consultation', async () => {
            await closeAll();
            await p.evaluate(() => {
                localStorage.setItem('genealogie-cadres-app', JSON.stringify({all: {bw: 3}}));
                localStorage.setItem('genealogie-cadres-pages', JSON.stringify({'recherche.gaps': {person: {bw: 5, bc: 'rouge'}}, documents: {'i:cards:ong-card.1': {br: 12}}}));
                localStorage.setItem('genealogie-cadres-pages-noms', JSON.stringify({documents: 'Documents', 'documents|i:cards:ong-card.1': 'img001.png'}));
                const A = window.LCNDA_APP; A.state.maintenanceTab = 'design'; A.setModule('maintenance');
            });
            await p.waitForSelector('#workspace .reg-a-tabs [data-reg-a-tab]', {timeout: 30000}); await p.locator('#workspace .reg-a-tabs [data-reg-a-tab]', {hasText: 'Cadres'}).first().click(); // l’onglet « Cadres » de « Thème et couleurs »
            await p.waitForSelector('#workspace [data-cadres-all] [data-ca-row]', {timeout: 30000});
            const cnt = await p.$eval('[data-ca-count]', el => el.textContent);
            assert.match(cnt, /: 1 · .*: 1 · .*: 1/, cnt);
            assert.ok(await p.$('[data-ca-row="app:all"]'), 'la règle générale');
            assert.ok(await p.$('[data-ca-row="recherche.gaps|person"]'), 'la règle de la page');
            const ex = '[data-ca-row="documents|i:cards:ong-card.1"]';
            assert.match(await p.$eval(ex, el => el.textContent), /img001\.png/, 'l’exception, avec le nom de la carte');
            assert.ok(await p.$(ex + ' .cadres-all-sw.has-cadre-br'), 'son aperçu');
            await p.fill('[data-cadres-all] input[type=search]', 'img001');
            await p.waitForFunction(() => document.querySelectorAll('[data-cadres-all] [data-ca-row]').length === 1, null, {timeout: 15000}).catch(() => {}); // la recherche attend la fin de la frappe : le vrai résultat, pas un délai
            assert.strictEqual(await p.$$eval('[data-cadres-all] [data-ca-row]', r => r.length), 1, 'filtre');
            await p.fill('[data-cadres-all] input[type=search]', ''); await p.waitForFunction(() => document.querySelectorAll('[data-cadres-all] [data-ca-row]').length >= 3, null, {timeout: 15000});
            await p.click(ex + ' [data-ca-drop]'); await sleep(300);
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages') || '{}').documents), undefined, '↺ Enlever');
            const u = p.locator('.toast.undo .ui-toast-btn').last(); await u.waitFor({timeout: 8000}); await u.click(); await sleep(500);
            assert.deepStrictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages') || '{}').documents), {'i:cards:ong-card.1': {br: 12}}, '↶ Annuler');
            await p.click('[data-ca-row="recherche.gaps|person"] [data-ca-edit]'); await p.waitForSelector('.cadre-pop');
            await p.click('.cadre-pop [data-cadre-set="bc"][data-v="bleu"]'); await closePop();
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages'))['recherche.gaps'].person.bc), 'bleu', '✏️ Modifier');
            await p.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.cadresPages.drawOverview(document.querySelector('[data-cadres-all]')); });
            assert.strictEqual(await p.$('[data-cadres-all] [data-ca-edit], [data-cadres-all] [data-ca-drop], [data-cadres-all] [data-ca-resetall]'), null, 'consultation : lecture seule');
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_EXT.cadresPages.drawOverview(document.querySelector('[data-cadres-all]')); });
            await p.click('[data-ca-resetall]'); await sleep(400);
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-cadres-pages') || localStorage.getItem('genealogie-cadres-app')), null, 'Tout remettre comme au départ');
            const u2 = p.locator('.toast.undo .ui-toast-btn').last(); await u2.waitFor({timeout: 8000}); await u2.click(); await sleep(500);
            assert.ok(await p.evaluate(() => !!localStorage.getItem('genealogie-cadres-pages') && !!localStorage.getItem('genealogie-cadres-app')), '↶ Annuler');
            await p.evaluate(() => { ['genealogie-cadres-pages', 'genealogie-cadres-app', 'genealogie-cadres-pages-noms'].forEach(k => localStorage.removeItem(k)); window.LCNDA_APP.applyDesign?.(); });
        });
        await t('mode consultation : pas d’entrée « 🖼 Cadres… »', async () => {
            await goResearch('gaps'); await p.waitForSelector(CARD, {timeout: 30000});
            await p.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.cadresPages.paint(); });
            assert.strictEqual(await p.$('#workspace [data-cadres-page]'), null);
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_EXT.cadresPages.paint(); });
        });
        await t('aucune erreur JavaScript', () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await B.stop?.();
    }
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
