/* « ↶ Annuler » cliqué une fois parti sur une autre page : la page où l'on est reste la bonne (app.js stayOnPage) ;
 * resté sur la même page, c'est le geste annulé qui la redessine. — node tests/test-annuler-ailleurs.js */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js');
let ok = 0, ko = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('✓ ' + name); } catch (e) { ko++; console.log('✗ ' + name + '\n  ' + String(e.stack || e).slice(0, 600)); } };
(async () => {
    const B = await R.start({base: 'famille', w: 1440, h: 900}), p = B.page; p.setDefaultTimeout(20000);
    // un geste annulable qui redessine « sa » page dans l'écran, comme beaucoup de modules
    const offer = () => p.evaluate(() => { window.LCNDA_APP.undoToast('Lien retiré.', {undo: async () => { await window.LCNDA_APP.api('people', {}); document.querySelector('#workspace').innerHTML = '<section class="page page-d-avant"><h2>Page d’avant</h2></section>'; }}); });
    const undo = () => p.evaluate(() => { const b = [...document.querySelectorAll('.ui-toast-btn, .toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (!b) throw new Error('pas de bouton ↶ Annuler'); b.click(); });
    const top = () => p.evaluate(() => document.querySelector('#workspace')?.firstElementChild?.className || '');
    try {
        await t('parti sur une fiche : « ↶ Annuler » ne la remplace pas par la page d’avant', async () => {
            await B.go('#listes'); await B.quiet(500); await offer();
            await B.go('#personnes/1'); await p.waitForSelector('#workspace .person-page'); await undo();
            await p.waitForFunction(() => [...document.querySelectorAll('.toast, .ui-toast')].some(x => /Annulé/.test(x.textContent)));
            await p.waitForFunction(() => document.querySelector('#workspace')?.firstElementChild?.classList.contains('person-page'));
            await p.waitForTimeout(1200); assert.match(await top(), /person-page/); assert.strictEqual(await p.evaluate(() => location.hash.slice(0, 12)), '#personnes/1');
        });
        await t('resté sur la même page : c’est bien le geste annulé qui la redessine', async () => {
            await offer(); await undo(); await p.waitForSelector('#workspace .page-d-avant'); await p.waitForTimeout(900); assert.match(await top(), /page-d-avant/);
        });
        await t('aucune erreur de l’app', () => { const E = B.take().map(String).filter(x => !/BnF|Internet|connect to server|net::ERR/.test(x)); assert.deepStrictEqual(E, []); });
    } finally { await B.stop(); }
    console.log(ko ? `✗ ${ko} échec(s), ${ok} réussi(s)` : `✓ ${ok} vérifications`); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('✗', e.message); process.exit(1); });
