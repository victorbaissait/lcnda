#!/usr/bin/env node
/* Messages après une action (assets/js/app.js toast / undoToast, assets/js/app-editeurs.js UI.autoSaveDialog) :
 *  - chaque message a un bouton « ✕ » qui le ferme tout de suite ;
 *  - plusieurs changements de suite dans la même fenêtre de réglages = un seul message « … : enregistré. »,
 *    et son « ↶ Annuler » remet tout comme à l'ouverture (pas seulement le dernier changement).
 *   node tests/test-toast-fermer.js */
'use strict';
const assert = require('assert');
const {start} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

(async () => {
    for (const [viewport, tag] of [[{width: 1440, height: 900}, '1440 px'], [{width: 390, height: 844}, '390 px']]) {
        const B = await start({viewport});
        const p = B.page; const errors = [];
        p.on('pageerror', e => errors.push(String(e)));
        p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        try {
            // au départ, l'app peut rappeler « 🛟 Pense à une copie hors de cet ordinateur » : son message est fermé (par son ✕) avant l'essai
            await p.waitForFunction(() => window.LCNDA_APP?.toast);
            await p.evaluate(() => [...document.querySelectorAll('.toast-region .toast [data-toast-x]')].forEach(x => x.click()));
            await p.waitForFunction(() => !document.querySelector('.toast-region .toast'));
            const live = () => p.evaluate(() => [...document.querySelectorAll('.toast-region .toast:not(.is-leaving)')].map(x => x.querySelector('.ui-toast-text')?.textContent));
            await t(`${tag} : un message a un bouton ✕ qui le ferme`, async () => {
                await p.evaluate(() => window.LCNDA_APP.toast('Message d’essai VALOMBRE', '', {duration: 60000}));
                const mine = '.toast-region .toast:has-text("VALOMBRE") [data-toast-x]';
                await p.waitForSelector(mine);
                const lbl = await p.getAttribute(mine, 'aria-label');
                assert.ok(lbl && lbl.length > 3, 'le ✕ a un nom lisible');
                const box = await p.evaluate(() => { const it = [...document.querySelectorAll('.toast-region .toast')].find(x => /VALOMBRE/.test(x.textContent)), x = it.querySelector('[data-toast-x]').getBoundingClientRect(), tt = it.getBoundingClientRect(); return {x: {l: x.left, r: x.right, w: x.width}, t: {l: tt.left, r: tt.right}}; });
                assert.ok(box.x.w >= 20 && box.x.l >= box.t.l && box.x.r <= box.t.r + 0.5, 'le ✕ est visible, dans le message : ' + JSON.stringify(box));
                await p.click(mine);
                await p.waitForFunction(() => ![...document.querySelectorAll('.toast-region .toast:not(.is-leaving)')].some(x => /VALOMBRE/.test(x.textContent)), null, {timeout: 3000});
            });
            await t(`${tag} : un message avec « ↶ Annuler » a aussi son ✕, et le fermer n'annule rien`, async () => {
                await p.evaluate(() => { window.__undone = 0; window.LCNDA_APP.undoToast('Réglage changé', {undo: () => { window.__undone++; }}); });
                await p.waitForSelector('.toast-region .toast .ui-toast-btn');
                assert.ok(await p.$('.toast-region .toast [data-toast-x]'), 'le ✕ est là');
                await p.click('.toast-region .toast [data-toast-x]');
                await p.waitForFunction(() => !document.querySelector('.toast-region .toast:not(.is-leaving)'), null, {timeout: 3000});
                assert.equal(await p.evaluate(() => window.__undone), 0, 'fermer ≠ annuler');
            });
            await t(`${tag} : quatre changements de suite dans une fenêtre de réglages → un seul message, « ↶ Annuler » remet tout`, async () => {
                await p.evaluate(() => {
                    try { localStorage.removeItem('genealogie-essai-toast'); } catch (_) {}
                    const UI = window.LCNDA_UI; const dlg = document.createElement('dialog'); dlg.className = 'modal'; dlg.id = 'essai-toast';
                    dlg.innerHTML = '<div class="modal-head"><b>Essai</b></div><input id="essai-toast-in" type="checkbox">';
                    document.body.appendChild(dlg); dlg.show();
                    window.__k = 0;
                    UI.autoSaveDialog(dlg, {keys: ['genealogie-essai-toast'], label: 'Menu d’actions', save: () => { localStorage.setItem('genealogie-essai-toast', String(window.__k)); }, reload: () => {}});
                });
                for (let i = 1; i <= 4; i++) {
                    await p.evaluate(n => { window.__k = n; document.getElementById('essai-toast-in').dispatchEvent(new Event('change', {bubbles: true})); }, i);
                    await p.waitForFunction(n => localStorage.getItem('genealogie-essai-toast') === String(n), i, {timeout: 3000});
                    await p.waitForTimeout(120);
                }
                await p.waitForTimeout(300);
                const msgs = (await live()).filter(m => /enregistré/.test(m || ''));
                assert.equal(msgs.length, 1, 'un seul message : ' + JSON.stringify(msgs));
                await p.click('.toast-region .toast:not(.is-leaving) .ui-toast-btn');
                await p.waitForFunction(() => localStorage.getItem('genealogie-essai-toast') === null, null, {timeout: 3000});
                await p.evaluate(() => { document.getElementById('essai-toast')?.remove(); try { localStorage.removeItem('genealogie-essai-toast'); } catch (_) {} });
            });
            await t(`${tag} : aucune erreur, jamais de dialogue du navigateur`, async () => { assert.deepEqual(errors, []); });
        } finally { await B.stop(); }
    }
    console.log(fails ? `\n${fails} échec(s).` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
