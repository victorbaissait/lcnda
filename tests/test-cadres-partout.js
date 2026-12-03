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
