#!/usr/bin/env node
/* 🖼 « Cadre… » dans tous les ⋯ (assets/js/heritage-cadres-pages.js) :   node tests/test-cadres-menus.js
 *  1. audit : chaque onglet à 1440 px, chaque ⋯ visible (un de chaque sorte), et un clic droit sur quelques cartes : tout menu ouvert
 *     depuis un cadre (carte, panneau, bloc, widget) propose « 🖼 Cadre… » (ou le 🖌 de l'écran) ; les ⋯ de l'en-tête de la page n'en
 *     ont pas besoin (« 🖼 Cadres… » y est déjà) ;
 *  2. ✨ Trésors (le ⋯ d'un trésor) : un style posé, gardé après rechargement, « ↺ Comme les autres » le retire ; 👤 le bloc
 *     « Événements » : « Ce bloc partout » change 2 fiches, « Seulement ici » une seule, « ↺ Réinitialiser » revient au niveau du
 *     dessus, ↶ remet ; les clés localStorage changées sont toutes dans « Réglages enregistrés : toute l'app » ;
 *  3. Réglages : la règle générale « pour tous les cadres, même ceux qui ont leur règle » (compte, ↶ Annuler), « Enlever toutes
 *     les règles de page », « Enlever toutes les exceptions », « Enlever les exceptions de cette page » ; « 🖼 Tous les cadres » :
 *     quatre sections dans l'ordre de priorité, une règle dans chacune ;
 *  4. mode consultation : rien ; aucune erreur JavaScript.
 * Base de tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND).
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 12).join('\n  ')); } };
const RED = 'rgb(208, 24, 47)';

(async () => {
    await t('fichiers : script dans index.php, traductions', () => {
        assert.match(read('index.php'), /heritage-cadres-pages\.js\?v=\d+/);
        const en = JSON.stringify(JSON.parse(read('assets/i18n/en.json')));
        assert.ok(en.includes('Frame of this card…') && en.includes('Frame…'));
    });

    const {start, sleep} = require('./prendre-depuis-seed.js');
    /** (un autre essai peut fermer les navigateurs pendant le lancement : on réessaie) */
    const boot = async () => { for (let k = 0; ; k++) { try { return await start({viewport: {width: 1440, height: 900}}); } catch (e) { if (k >= 3) throw e; await sleep(2000); } } };
    let B = await boot();
    let p = B.page;
    const errs = [];
    const hook = () => p.on('pageerror', e => errs.push(e.message));
    hook();
    /** un navigateur fermé par un autre essai (pkill) : on en relance un */
    const revive = async () => { try { await B.stop?.(); } catch (_) {} B = await boot(); p = B.page; hook(); };
    const retry = async fn => { for (let k = 0; ; k++) { try { return await fn(); } catch (e) { if (k < 2 && /closed|crashed|Target/.test(String(e.message))) { await revive(); continue; } throw e; } } };
    const closeAll = () => p.evaluate(() => { window.LCNDA_EXT.cadres?.close(); document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('#workspace details[open]').forEach(d => { d.open = false; }); document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); }); });
    const go = async (m, extra = {}) => { await closeAll(); await B.go(m, extra); };
    const style = sel => p.evaluate(s => { const el = document.querySelector(s); if (!el) return null; const c = getComputedStyle(el); return {w: c.borderTopWidth, c: c.borderTopColor, r: c.borderTopLeftRadius}; }, sel);
    const num = async (k, v) => { await p.fill(`.cadre-pop [data-cadre-num="${k}"]`, String(v)); await p.$eval(`.cadre-pop [data-cadre-num="${k}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true}))); };
    const setRed = async () => { await p.waitForSelector('.cadre-pop', {timeout: 8000}); await num('bw', 5); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="rouge"]'); await num('br', 12); };
    const closePop = async () => { await p.click('.cadre-pop .cadre-foot [data-cadre-close]'); await p.waitForSelector('.cadre-pop', {state: 'detached'}); await sleep(300); };
    const lsSnap = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
    const changedKeys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k] && /cadr|block|bloc/i.test(k)); // (les clés des cadres : pas l'état passager des écrans)
    const allKeysOk = async keys => { const bad = await p.evaluate(ks => ks.filter(k => !window.LCNDA_EXT.settingsRegistry?.isAllKey(k)), keys); assert.deepStrictEqual(bad, [], 'clés hors de « toute l’app »'); };

    const PAGES0 = {'recherche.gaps': {person: {bw: 5, bc: 'rouge'}, cards: {br: 4}}, documents: {'i:cards:ong-card.1': {bc: 'rouge', br: 12}, 'i:cards:ong-card.2': {br: 3}}};
    const pagesNow = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages') || 'null'));
    const appNow = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-app') || 'null'));
    const undoLast = async () => { const u = p.locator('.toast.undo .ui-toast-btn').last(); await u.waitFor({timeout: 8000}); await u.click(); await sleep(700); };
    /* ── 1. l'audit : tous les ⋯ de tous les onglets ── */
    const audit = {checked: 0, withEntry: 0, header: 0, noFrame: 0, noMenu: 0, missing: [], ctxChecked: 0, ctxWith: 0, ctxNoMenu: 0};
    await t('audit : chaque ⋯ ouvert depuis un cadre propose « 🖼 Cadre… » (1440 px, tous les onglets)', async () => {
        const mods = await retry(() => p.$$eval('.nav-item[data-module]', bs => [...new Set(bs.map(b => b.dataset.module))]));
        for (const m of mods) {
            await retry(async () => {
                await go(m); await sleep(1200);
                const n = await p.evaluate(() => {
                    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight * 3; };
                    const sig = b => { const c = []; for (let e = b; e && e.id !== 'workspace' && c.length < 5; e = e.parentElement) c.push(e.tagName + '.' + [...e.classList].slice(0, 2).join('.')); return c.join('<'); };
                    const seen = new Set(), L = [];
                    document.querySelectorAll('#workspace [data-audit]').forEach(x => delete x.dataset.audit);
                    [...document.querySelectorAll('#workspace button, #workspace summary')].filter(b => /^(⋯|…|•••)$/.test(b.textContent.trim()) && vis(b)).forEach(b => { const s = sig(b); if (seen.has(s) || L.length >= 14) return; seen.add(s); L.push(b); });
                    L.forEach((b, i) => { b.dataset.audit = i; }); return L.length;
                });
                for (let i = 0; i < n; i++) {
                    const pre = await p.evaluate(i => {
                        const b = document.querySelector(`[data-audit="${i}"]`); if (!b) return null;
                        const w = document.getElementById('workspace');
                        // un cadre autour (vu par l'essai, sans le code de l'app) : une carte, un panneau, un bloc ; ou un trait sur 3 côtés / une ombre
                        let framed = null;
                        // (le ⋯ d'une ligne de liste agit sur la ligne : le panneau qui contient la ligne n'est pas « son » cadre — heritage-cadres-pages.js, ROW)
                        const row = b.closest('tbody > tr, [role="row"], .ui-row, [data-sel-id], li[class*="-row"]');
                        for (let e = b.parentElement; e && e !== w && e.parentElement !== w && !e.matches('.page'); e = e.parentElement) {
                            if (row && e !== row && e.contains(row)) break;
                            if (e.matches('button, a, summary, header, nav, form, .page-actions, .ui-toolbar')) continue;
                            const cs = getComputedStyle(e), r = e.getBoundingClientRect();
                            const sides = ['Top', 'Right', 'Bottom', 'Left'].filter(s => parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none').length;
                            if (/(^|\s|-)(card|panel|widget)(\s|-|$)/.test(e.className) || ((sides >= 3 || cs.boxShadow !== 'none') && r.width >= 80 && r.height >= 28)) { framed = e.tagName + '.' + [...e.classList].slice(0, 2).join('.'); break; }
                        }
                        return {header: !!b.closest('.page-header'), framed, where: b.className};
                    }, i);
                    if (!pre) continue;
                    if (pre.header) { audit.header++; continue; }
                    await closeAll();
                    try { await p.click(`[data-audit="${i}"]`, {timeout: 2500}); } catch (_) { audit.noMenu++; continue; }
                    await sleep(350);
                    const r = await p.evaluate(() => {
                        const m = document.querySelector('.ui-actmenu'); const d = [...document.querySelectorAll('#workspace details[open]')].pop();
                        const items = m ? [...m.querySelectorAll('.ui-actmenu-i')].map(x => x.textContent) : d ? [...d.querySelectorAll('button, a')].map(x => x.textContent) : null;
                        return items && {title: m?.querySelector('.ui-actmenu-t')?.textContent || '', has: items.some(x => /🖼|🖌/.test(x) && /Cadre/i.test(x))};
                    });
                    if (!r) { audit.noMenu++; continue; }
                    audit.checked++;
                    if (r.has) audit.withEntry++;
                    else if (pre.framed) audit.missing.push(`${m} · ${pre.where} · ${pre.framed} · « ${r.title} »`);
                    else audit.noFrame++;
                }
                // un clic droit sur quelques cartes : un menu qui s'ouvre propose aussi « 🖼 Cadre… »
                const cards = await p.evaluate(() => {
                    document.querySelectorAll('#workspace [data-audit-ctx]').forEach(x => delete x.dataset.auditCtx);
                    const L = [...document.querySelectorAll('#workspace .ui-card, #workspace .h-tr-card, #workspace .timeline-card, #workspace .ui-item-card, #workspace .dgo-card, #workspace .h-gap-card')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 40 && r.height > 20 && r.top > 0 && r.bottom < innerHeight && !el.closest('.page-header'); }).slice(0, 2);
                    L.forEach((el, i) => { el.dataset.auditCtx = i; }); return L.length;
                });
                for (let i = 0; i < cards; i++) {
                    await closeAll();
                    try { await p.click(`[data-audit-ctx="${i}"]`, {button: 'right', timeout: 2500}); } catch (_) { continue; }
                    await sleep(350);
                    const has = await p.evaluate(() => { const m = document.querySelector('.ui-actmenu'); return m ? [...m.querySelectorAll('.ui-actmenu-i')].some(x => /🖼|🖌/.test(x.textContent) && /Cadre/i.test(x.textContent)) : null; });
                    if (has === null) { audit.ctxNoMenu++; continue; }
                    audit.ctxChecked++; if (has) audit.ctxWith++; else audit.missing.push(`${m} · clic droit sur une carte`);
                }
                await closeAll();
            });
        }
        console.log(`  ⋯ ouverts : ${audit.checked}, avec « 🖼 Cadre… » : ${audit.withEntry}, hors cadre : ${audit.noFrame}, en-tête de page (déjà « Cadres… ») : ${audit.header}, sans menu : ${audit.noMenu} ; clics droits : ${audit.ctxChecked} (avec : ${audit.ctxWith}), sans menu : ${audit.ctxNoMenu}`);
        if (audit.missing.length) console.log('  sans « 🖼 Cadre… » : ' + audit.missing.join(' ; '));
        assert.deepStrictEqual(audit.missing, [], 'menus d’un cadre sans « 🖼 Cadre… »');
        assert.ok(audit.checked + audit.ctxChecked >= 20, 'au moins 20 menus ouverts (⋯ et clics droits)');
        assert.ok(audit.withEntry >= 12, 'au moins 12 ⋯ avec « 🖼 Cadre… »');
    });

    /* ── 2. Trésors et le bloc « Événements » d'une fiche ── */
    const TR = '#workspace .h-tr-card[data-tr-open]';
    await t('✨ Trésors : le ⋯ d’un trésor → « 🖼 Cadre de cette carte… » → 5 px rouge, gardé, rechargé ; « ↺ Comme les autres »', async () => {
        await retry(async () => {
            await go('tresors'); await p.waitForSelector(TR, {timeout: 20000}); await sleep(400);
            await p.evaluate(() => localStorage.removeItem('genealogie-cadres-pages'));
            const key = await p.$eval(TR, el => el.dataset.trOpen), CARD = `#workspace .h-tr-card[data-tr-open="${key}"]`, OTHER = `#workspace .h-tr-card:not([data-tr-open="${key}"])`;
            const b0 = await style(CARD), ls0 = await lsSnap();
            await p.click(`#workspace [data-tr-more="${key}"]`); await p.waitForSelector('.ui-actmenu');
            const items = await p.$$eval('.ui-actmenu .ui-actmenu-i', bs => bs.map(b => b.textContent));
            assert.ok(items.some(x => /Ouvrir/.test(x)) && items.some(x => /Cadre de cette carte/.test(x)), items.join(' | '));
            assert.ok(!items.some(x => /Comme les autres/.test(x)), 'pas encore de « Comme les autres »');
            await p.locator('.ui-actmenu-i', {hasText: 'Cadre de cette carte'}).click();
            await setRed(); await closePop();
            let s = await style(CARD); assert.deepStrictEqual([s.w, s.c, s.r], ['5px', RED, '12px'], 'la carte');
            assert.notStrictEqual((await style(OTHER)).c, RED, 'les autres ne bougent pas');
            await allKeysOk(changedKeys(ls0, await lsSnap()));
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.cadresPages, null, {timeout: 60000});
            await go('tresors'); await p.waitForSelector(CARD, {timeout: 20000}); await sleep(600);
            s = await style(CARD); assert.deepStrictEqual([s.w, s.c, s.r], ['5px', RED, '12px'], 'après rechargement');
            await p.click(`#workspace [data-tr-more="${key}"]`); await p.waitForSelector('.ui-actmenu');
            await p.locator('.ui-actmenu-i', {hasText: 'Comme les autres'}).click(); await sleep(400);
            s = await style(CARD); assert.deepStrictEqual([s.w, s.c], [b0.w, b0.c], '« ↺ Comme les autres »');
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-cadres-pages')), null);
        });
    });
    /* 👤 le bloc « Événements » des fiches : les quatre niveaux (seulement ici › ce bloc partout › la page › l'app) */
    const EV = '#workspace [data-pblock="events"]';
    const toPerson = async id => { await closeAll(); await p.evaluate(async i => { const A = window.LCNDA_APP; A.state.currentPersonId = i; await A.setModule('personnes'); await A.selectPerson(i, false); }, id);
        await p.waitForSelector(`${EV} [data-pin-block]`, {timeout: 30000}); await sleep(600); };
    const evMenu = async () => { await closeAll(); await p.click(`${EV} [data-pin-block]`); await p.waitForSelector('.ui-actmenu'); return p.$$eval('.ui-actmenu .ui-actmenu-i', bs => bs.map(b => b.textContent)); };
    const pickLvl = async lv => { await p.click(`.cadre-pop [data-cadres-lvl="${lv}"]`); await p.waitForFunction(v => document.querySelector(`.cadre-pop [data-cadres-lvl="${v}"]`)?.checked, lv, {timeout: 5000}); await sleep(200); };
    const BLUE = async () => p.evaluate(() => { const d = document.createElement('div'); d.style.color = 'var(--blue)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    let ev0 = null;
    await t('👤 fiche : le ⋯ du bloc « Événements » → « 🖼 Cadre… » ; « Ce bloc partout » change les 2 fiches, clé gardée dans « toute l’app »', async () => {
        await retry(async () => {
            await p.evaluate(() => localStorage.removeItem('genealogie-cadres-pages'));
            await toPerson(1); ev0 = await style(EV);
            const ls0 = await lsSnap();
            const items = await evMenu();
            assert.ok(items.some(x => /tableau de bord/.test(x)) && items.some(x => /🖼\s*Cadre…/.test(x)), items.join(' | '));
            await p.locator('.ui-actmenu-i', {hasText: 'Cadre…'}).click(); await p.waitForSelector('.cadre-pop [data-cadres-lvl="here"]:checked');
            const lv = await p.$$eval('.cadre-pop [data-cadres-lvl]', rs => rs.map(r => r.value));
            assert.deepStrictEqual(lv, ['here', 'type', 'page', 'app'], 'les quatre niveaux');
            assert.match(await p.$eval('.cadre-pop [data-cadres-lvl-src]', el => el.textContent), /Ce cadre suit : la règle générale/);
            await pickLvl('type'); await setRed(); await closePop();
            let s = await style(EV); assert.deepStrictEqual([s.w, s.c, s.r], ['5px', RED, '12px'], 'fiche 1');
            const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages'))._blocs);
            assert.deepStrictEqual(kept, {'b.pblock.events': {bw: 5, bc: 'rouge', br: 12}}, 'une règle par genre de bloc');
            const keys = changedKeys(ls0, await lsSnap()); assert.ok(keys.includes('genealogie-cadres-pages'), keys.join());
            await allKeysOk(keys);
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.settingsRegistry.isAllKey('genealogie-cadres-pages')), 'la clé de « Ce bloc partout » est gardée');
            await toPerson(2);
            s = await style(EV); assert.deepStrictEqual([s.w, s.c, s.r], ['5px', RED, '12px'], 'fiche 2 aussi');
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.cadresPages, null, {timeout: 60000});
            await toPerson(2); s = await style(EV); assert.strictEqual(s.c, RED, 'après rechargement');
        });
    });
    await t('👤 « Seulement ici » ne change qu’une fiche ; « ↺ Réinitialiser » revient au niveau du dessus ; ↶ remet', async () => {
        await retry(async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-cadres-pages', JSON.stringify({_blocs: {'b.pblock.events': {bw: 5, bc: 'rouge', br: 12}}}))); // (l'état de l'essai d'avant : aussi après un navigateur relancé)
            await toPerson(1); const blue = await BLUE();
            await evMenu(); await p.locator('.ui-actmenu-i', {hasText: 'Cadre…'}).click(); await p.waitForSelector('.cadre-pop [data-cadres-lvl="here"]:checked');
            assert.match(await p.$eval('.cadre-pop [data-cadres-lvl-src]', el => el.textContent), /la règle du bloc « Événements/);
            await p.click('.cadre-pop [data-cadre-set="bc"][data-v="bleu"]'); await closePop();
            assert.strictEqual((await style(EV)).c, blue, 'fiche 1 : bleu (seulement ici passe devant le bloc)');
            const k = Object.keys(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages')).personnes || {}));
            assert.ok(k.length === 1 && /^i:x:p1:/.test(k[0]), k.join());
            await toPerson(2); assert.strictEqual((await style(EV)).c, RED, 'fiche 2 : toujours la règle du bloc');
            await toPerson(1);
            assert.ok((await evMenu()).some(x => /Comme les autres/.test(x)), '« ↺ Comme les autres »');
            await p.locator('.ui-actmenu-i', {hasText: 'Cadre…'}).click(); await p.waitForSelector('.cadre-pop [data-cadres-lvl-reset="here"]');
            assert.ok(await p.$('.cadre-pop [data-cadres-lvl-reset="type"]'), '↺ à côté du niveau « Ce bloc partout » aussi');
            await p.click('.cadre-pop [data-cadres-lvl-reset="here"]'); await sleep(600);
            assert.strictEqual((await style(EV)).c, RED, '↺ Réinitialiser « seulement ici » : la règle du bloc revient');
            await p.waitForSelector('.cadre-pop'); assert.strictEqual(await p.$('.cadre-pop [data-cadres-lvl-reset="here"]'), null);
            await closePop();
            await undoLast(); assert.strictEqual((await style(EV)).c, blue, '↶ Annuler : de nouveau bleu');
            // ↺ le bloc partout puis seulement ici : comme au départ
            await evMenu(); await p.locator('.ui-actmenu-i', {hasText: 'Cadre…'}).click(); await p.waitForSelector('.cadre-pop [data-cadres-lvl-reset="type"]');
            await p.click('.cadre-pop [data-cadres-lvl-reset="type"]'); await sleep(500); await closePop();
            assert.strictEqual((await style(EV)).c, blue, 'seulement ici reste');
            await evMenu(); await p.locator('.ui-actmenu-i', {hasText: 'Comme les autres'}).click(); await sleep(600);
            const s = await style(EV); assert.deepStrictEqual([s.w, s.c], [ev0.w, ev0.c], 'comme au départ');
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-cadres-pages')), null);
        });
    });
    await t('🖼 un cadre sans identifiant : gardé par son titre (clé « h.… »), retrouvé après un nouveau dessin', async () => {
        await retry(async () => {
            const r = await p.evaluate(() => {
                const P = window.LCNDA_EXT.cadresPages, w = document.getElementById('workspace');
                const box = document.createElement('div'); box.className = 'zz-essai-panneau'; box.style.cssText = 'border:1px solid #888;width:300px;height:80px'; box.innerHTML = '<h3>Mon panneau d’essai (12)</h3><button type="button" class="icon-action">⋯</button>';
                (w.querySelector('.page') || w).appendChild(box);
                const k = P.frameKey(box), f = P.frameOf(box.querySelector('button')) === box, tg = P.menuTarget(box.querySelector('button'), false);
                box.remove(); return {k, f, tk: tg?.k};
            });
            assert.strictEqual(r.k, 'h.c_zz-essai-panneau.mon-panneau-d-essai', r.k);
            assert.ok(r.f, 'le cadre le plus proche du ⋯');
            assert.ok(/^i:x:([pef]\d+:)?h\./.test(r.tk || ''), r.tk);
        });
    });
    await t('mode consultation : pas de « 🖼 Cadre… » dans les ⋯', async () => {
        await retry(async () => {
            await go('tresors'); await p.waitForSelector(TR, {timeout: 20000});
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            const key = await p.$eval(TR, el => el.dataset.trOpen);
            await p.click(`#workspace [data-tr-more="${key}"]`); await p.waitForSelector('.ui-actmenu');
            const items = await p.$$eval('.ui-actmenu .ui-actmenu-i', bs => bs.map(b => b.textContent));
            await p.evaluate(() => document.body.classList.remove('is-kiosk')); await closeAll();
            assert.ok(!items.some(x => /Cadre/.test(x)), items.join(' | '));
        });
    });

    /* ── 3. la règle générale (« À qui ? ») et « 🖼 Tous les cadres » : enlever les règles ── */
    const goDesign = async () => { await closeAll(); await p.evaluate(pg => { Object.keys(localStorage).filter(k => /^genealogie-(person|animal)-blocks/.test(k)).forEach(k => { try { const v = JSON.parse(localStorage.getItem(k)); if (v && v.cadres) { delete v.cadres; localStorage.setItem(k, JSON.stringify(v)); } } catch (_) {} }); localStorage.setItem('genealogie-cadres-pages', JSON.stringify(pg)); localStorage.removeItem('genealogie-cadres-app'); const A = window.LCNDA_APP; A.state.maintenanceTab = 'design'; A.setModule('maintenance'); }, PAGES0);
        await p.waitForSelector('#workspace .reg-a-tabs [data-reg-a-tab]', {timeout: 30000}); await p.locator('#workspace .reg-a-tabs [data-reg-a-tab]', {hasText: 'Cadres'}).first().click(); // « 🎨 Thème et couleurs » est rangé en onglets
        await p.waitForSelector('#workspace [data-cadres-app-edit="all"]', {timeout: 30000}); await p.waitForSelector('#workspace [data-cadres-all] [data-ca-row]', {timeout: 30000}); await sleep(400); };
    await t('⚙️ règle générale « Tous les cadres, même ceux qui ont leur règle » : le compte, les réglages changés retirés des règles, ↶ remet tout', async () => {
        await retry(async () => {
            await goDesign();
            await p.click('#workspace [data-cadres-app-edit="all"]'); await p.waitForSelector('.cadre-pop [data-cadres-scope]');
            assert.strictEqual(await p.$eval('.cadre-pop [data-cadres-scope="free"]', b => b.getAttribute('aria-pressed')), 'true', 'au départ : seulement les cadres sans règle');
            assert.match(await p.$eval('.cadre-pop [data-cadres-scope-n]', el => el.textContent), /gardent/);
            await p.click('.cadre-pop [data-cadre-set="bc"][data-v="bleu"]');
            await p.click('.cadre-pop [data-cadres-scope="all"]'); await sleep(200);
            assert.strictEqual(await p.$eval('.cadre-pop [data-cadres-scope-n]', el => el.textContent), '1 règle de page et 1 exception seront changées');
            await num('br', 6); await sleep(200);
            assert.strictEqual(await p.$eval('.cadre-pop [data-cadres-scope-n]', el => el.textContent), '2 règles de page et 2 exceptions seront changées', 'les coins aussi');
            await closePop(); await sleep(400);
            assert.deepStrictEqual(await appNow(), {all: {bc: 'bleu', br: 6}});
            assert.deepStrictEqual(await pagesNow(), {'recherche.gaps': {person: {bw: 5}}}, 'couleur et coins retirés partout (le trait de 5 px reste)');
            await undoLast();
            assert.deepStrictEqual(await pagesNow(), PAGES0, '↶ Annuler : les règles reviennent');
            assert.strictEqual(await appNow(), null, '↶ Annuler : la règle générale aussi');
        });
    });
    await t('⚙️ règle générale « Seulement les cadres sans règle à eux » : les règles et exceptions gardent leur réglage', async () => {
        await retry(async () => {
            await goDesign();
            await p.click('#workspace [data-cadres-app-edit="all"]'); await p.waitForSelector('.cadre-pop [data-cadres-scope]');
            await p.click('.cadre-pop [data-cadre-set="bc"][data-v="bleu"]'); await closePop();
            assert.deepStrictEqual(await appNow(), {all: {bc: 'bleu'}});
            assert.deepStrictEqual(await pagesNow(), PAGES0);
            await p.evaluate(() => localStorage.removeItem('genealogie-cadres-app'));
        });
    });
    await t('🖼 Tous les cadres : « La règle générale » a aussi « À qui ? » ; enlever toutes les règles de page / exceptions / celles d’une page, ↶ remet', async () => {
        await retry(async () => {
            await goDesign();
            await p.click('[data-ca-row="app:all"] [data-ca-edit]'); await p.waitForSelector('.cadre-pop [data-cadres-scope]', {timeout: 8000});
            await p.click('.cadre-pop [data-cadres-scope="all"]'); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="bleu"]'); await sleep(200);
            assert.strictEqual(await p.$eval('.cadre-pop [data-cadres-scope-n]', el => el.textContent), '1 règle de page et 1 exception seront changées');
            await closePop(); await sleep(300);
            assert.strictEqual((await pagesNow())['recherche.gaps'].person.bc, undefined);
            await undoLast(); assert.deepStrictEqual(await pagesNow(), PAGES0);
            await p.evaluate(() => localStorage.removeItem('genealogie-cadres-app'));
            await goDesign();
            await p.click('[data-cadres-all] [data-ca-droplvl="page"]'); await sleep(500);
            assert.deepStrictEqual(await pagesNow(), {documents: PAGES0.documents}, 'les règles de page enlevées, les exceptions restent');
            await undoLast(); assert.deepStrictEqual(await pagesNow(), PAGES0, '↶');
            await p.waitForSelector('[data-cadres-all] [data-ca-droplvl="item"]');
            await p.click('[data-cadres-all] [data-ca-droplvl="item"]'); await sleep(500);
            assert.deepStrictEqual(await pagesNow(), {'recherche.gaps': PAGES0['recherche.gaps']}, 'les exceptions enlevées, les règles de page restent');
            await undoLast(); assert.deepStrictEqual(await pagesNow(), PAGES0, '↶');
            await p.waitForSelector('[data-cadres-all] [data-ca-dropgrp]');
            assert.strictEqual(await p.$$eval('[data-cadres-all] [data-ca-dropgrp]', bs => bs.length), 1, 'une page a des exceptions');
            await p.click('[data-cadres-all] [data-ca-dropgrp]'); await sleep(500);
            assert.deepStrictEqual(await pagesNow(), {'recherche.gaps': PAGES0['recherche.gaps']}, 'les exceptions de la page');
            await undoLast(); assert.deepStrictEqual(await pagesNow(), PAGES0, '↶');
            await p.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.cadresPages.drawOverview(document.querySelector('[data-cadres-all]')); });
            assert.strictEqual(await p.$('[data-cadres-all] [data-ca-droplvl], [data-cadres-all] [data-ca-dropgrp]'), null, 'consultation : rien à enlever');
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); ['genealogie-cadres-pages', 'genealogie-cadres-app', 'genealogie-cadres-pages-noms'].forEach(k => localStorage.removeItem(k)); window.LCNDA_APP.applyDesign?.(); });
        });
    });

    await t('🖼 Tous les cadres : quatre sections dans l’ordre (seulement ici, ce bloc partout, la page, l’app), une règle dans chacune ; « Enlever toutes les règles de blocs », ↶', async () => {
        await retry(async () => {
            await closeAll();
            const PG = {...PAGES0, _blocs: {'c.h-tr-card': {br: 4}}};
            await p.evaluate(pg => { localStorage.setItem('genealogie-cadres-pages', JSON.stringify(pg)); localStorage.setItem('genealogie-cadres-app', JSON.stringify({all: {bw: 2}})); const A = window.LCNDA_APP; A.state.maintenanceTab = 'design'; A.setModule('maintenance'); }, PG);
            await p.waitForSelector('#workspace .reg-a-tabs [data-reg-a-tab]', {timeout: 30000}); await p.locator('#workspace .reg-a-tabs [data-reg-a-tab]', {hasText: 'Cadres'}).first().click(); // l’onglet « Cadres » de « Thème et couleurs »
            await p.waitForSelector('#workspace [data-cadres-all] [data-ca-sec="bloc"] [data-ca-row]', {timeout: 30000});
            const secs = await p.$$eval('[data-cadres-all] [data-ca-sec]', ss => ss.map(x => [x.dataset.caSec, x.querySelectorAll('[data-ca-row]').length]));
            assert.deepStrictEqual(secs.map(x => x[0]), ['item', 'bloc', 'page', 'app'], 'ordre de priorité');
            secs.forEach(([k, n]) => assert.ok(n >= 1, `une règle dans « ${k} »`));
            assert.match(await p.$eval('[data-ca-row="documents|i:cards:ong-card.1"]', el => el.textContent), /1 cadre/, 'combien de cadres');
            assert.ok(await p.$('[data-ca-row="documents|i:cards:ong-card.1"] [data-ca-edit]') && await p.$('[data-ca-row="documents|i:cards:ong-card.1"] [data-ca-drop]'), 'Modifier et ↺');
            await p.click('[data-cadres-all] [data-ca-droplvl="bloc"]'); await sleep(500);
            assert.strictEqual((await pagesNow())._blocs, undefined, 'les règles de blocs enlevées');
            await undoLast(); assert.deepStrictEqual((await pagesNow())._blocs, PG._blocs, '↶');
            await p.waitForSelector('[data-cadres-all] [data-ca-droplvl="app"]');
            await p.click('[data-cadres-all] [data-ca-droplvl="app"]'); await sleep(500);
            assert.strictEqual(await appNow(), null, 'la règle générale par défaut');
            await undoLast(); assert.deepStrictEqual(await appNow(), {all: {bw: 2}}, '↶');
            await p.evaluate(() => { ['genealogie-cadres-pages', 'genealogie-cadres-app', 'genealogie-cadres-pages-noms'].forEach(k => localStorage.removeItem(k)); window.LCNDA_APP.applyDesign?.(); });
        });
    });

    await t('aucune erreur JavaScript', () => { assert.deepStrictEqual(errs, []); });
    await B.stop?.();
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
