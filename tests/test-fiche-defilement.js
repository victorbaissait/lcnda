#!/usr/bin/env node
/* ⏱ Défiler dans une grande fiche (assets/js/app-fiche-lazy.js) : « quand on remonte, le haut de la fiche reste vide un moment ».
 *  - la fiche s'ouvre vite : l'identité et les événements sont là en quelques secondes au plus ;
 *  - on descend tout en bas (à la molette, puis d'un coup), puis on remonte à la molette : 300 ms après chaque pas, aucune bande vide
 *    (le fond quadrillé sur toute la largeur) dans ce qu'on voit, et chaque bloc visible a son contenu ou, en attendant, son titre et son
 *    squelette (jamais un bloc plat) ;
 *  - un bloc rendu reste rendu (rien n'est retiré quand il sort de l'écran) ;
 *  - un bloc en attente garde sa vraie hauteur (pas de saut quand il arrive) ;
 *  - pendant le défilement, pas de longue tâche de plus de 600 ms (le navigateur ne peindrait pas : le fond quadrillé en remontant) ;
 *  - aucune erreur JavaScript.
 *   node tests/test-fiche-defilement.js */
'use strict';
const assert = require('assert');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

// ce qui se voit dans #workspace : les bandes horizontales (≥ 160 px) où TOUTE la largeur tombe sur le fond (page, section, grille), et
// les blocs visibles « plats » (ni contenu, ni squelette)
const look = p => p.evaluate(() => { const t0 = performance.now(); try {
    const ws = document.getElementById('workspace'), r = ws.getBoundingClientRect();
    const BG = el => !el || el === ws || el.matches('.person-page, .fsec-wrap, .fsec, .fsec-body, .card-grid, [data-ws-snap]');
    let run = 0, worst = 0, at = 0;
    for (let y = Math.max(0, r.top) + 4; y < Math.min(innerHeight, r.bottom) - 4; y += 8) {
        let all = true;
        for (let x = r.left + 24; x < r.right - 24; x += 48) { if (!BG(document.elementFromPoint(x, y))) { all = false; break; } }
        run = all ? run + 8 : 0; if (run > worst) { worst = run; at = Math.round(y - r.top); }
    }
    const flat = [...ws.querySelectorAll('[data-pblock]:not([hidden])')].filter(s => { const b = s.getBoundingClientRect(); return b.bottom > r.top && b.top < r.bottom && b.height > 0; })
        .filter(s => s.classList.contains('is-lazy') ? !(s.querySelector(':scope > header') && getComputedStyle(s, '::after').content !== 'none' && s.getBoundingClientRect().height >= 90) : !s.children.length)
        .map(s => s.dataset.pblock);
    return {blank: worst, at, flat, top: ws.scrollTop};
} finally { (window.__looks ||= []).push([t0, performance.now()]); } }); // (le temps de cette vérification n'est pas compté dans les longues tâches)

(async () => {
    const B = await start({big: true});
    const p = B.page;
    try {
        await B.go('dashboard'); await sleep(1500);
        let tId = 0, tEv = 0;
        await t('la fiche s’ouvre vite : identité puis événements', async () => {
            const t0 = Date.now();
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('#workspace .person-page [data-pblock="identity"]', {timeout: 15000}); tId = Date.now() - t0;
            await p.waitForSelector('#workspace [data-pblock="events"] .event-row', {timeout: 15000}); tEv = Date.now() - t0;
            console.log(`   identité ${tId} ms, événements ${tEv} ms`);
            assert.ok(tEv < 8000, `${tEv} ms`);
        });
        await sleep(3000);
        const shown = new Set();
        const noteShown = () => p.evaluate(() => [...document.querySelectorAll('#workspace [data-pblock]:not(.is-lazy)')].map(s => s.dataset.pblock));
        await t('un bloc en attente garde sa vraie hauteur (pas de saut quand il arrive)', async () => {
            const sizes = await p.evaluate(() => [...document.querySelectorAll('#workspace [data-pblock].is-lazy:not([hidden])')].slice(0, 12).map(s => [s.dataset.pblock, s.getBoundingClientRect().height]));
            assert.ok(sizes.length > 3, 'des blocs en attente');
            await p.evaluate(() => window.LCNDA_SHEET_LAZY.showAll()); await sleep(800);
            const after = await p.evaluate(keys => keys.map(k => document.querySelector(`#workspace [data-pblock="${k}"]`)?.getBoundingClientRect().height || 0), sizes.map(s => s[0]));
            const jumps = sizes.map(([k, h], i) => [k, Math.round(h), Math.round(after[i])]).filter(([, h, a]) => a > 0 && Math.abs(a - h) > Math.max(160, a * 0.5));
            assert.ok(jumps.length <= 2, JSON.stringify(jumps));
            // (une fiche neuve pour la suite : des blocs en attente à nouveau)
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentPersonId = 2; A.setModule('personnes'); });
            await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.id === 2 && document.querySelector('#workspace .person-page [data-pblock="identity"]'), null, {timeout: 20000});
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.id === 1 && !document.querySelector('#workspace [data-ws-snap]') && document.querySelector('#workspace [data-pblock="events"] .event-row'), null, {timeout: 20000}); await sleep(3000);
        });
        (await noteShown()).forEach(k => shown.add(k));
        await p.mouse.move(900, 500);
        // les longues tâches pendant qu'on défile (le navigateur ne peut pas peindre pendant ce temps : le fond quadrillé à la place des blocs)
        await p.evaluate(() => { window.__lt = []; window.__lt0 = performance.now(); new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([e.startTime, e.duration]))).observe({type: 'longtask'}); });
        const bad = [];
        await t('en descendant : jamais de bande vide ni de bloc plat 300 ms après un pas', async () => {
            for (let i = 0; i < 14; i++) { await p.mouse.wheel(0, 900); await sleep(300); const l = await look(p); if (l.blank >= 160 || l.flat.length) bad.push(['↓', i, l]); (await noteShown()).forEach(k => shown.add(k)); }
            await p.evaluate(() => { const ws = document.getElementById('workspace'); ws.scrollTop = ws.scrollHeight; }); await sleep(300);
            const l = await look(p); if (l.blank >= 160 || l.flat.length) bad.push(['fin', 0, l]);
            assert.deepStrictEqual(bad, []);
        });
        await t('en remontant (après être allé tout en bas d’un coup) : jamais de bande vide ni de bloc plat 300 ms après un pas', async () => {
            const bad2 = [];
            for (let i = 0; i < 60; i++) {
                await p.mouse.wheel(0, -900); await sleep(300);
                const l = await look(p); if (l.blank >= 160 || l.flat.length) bad2.push(['↑', i, l]);
                if (l.top <= 0) break;
            }
            assert.strictEqual(await p.evaluate(() => document.getElementById('workspace').scrollTop), 0, 'revenu tout en haut');
            assert.deepStrictEqual(bad2, []);
        });
        await t('pendant le défilement : pas de longue tâche de plus de 600 ms (avant : jusqu’à 0,8 s)', async () => {
            const lt = await p.evaluate(() => window.__lt.filter(([t, d]) => !(window.__looks || []).some(([a, b]) => t < b && t + d > a)).map(x => x[1]));
            console.log(`   longues tâches : ${lt.length}, ${Math.round(lt.reduce((a, b) => a + b, 0))} ms en tout, la plus longue ${Math.round(Math.max(0, ...lt))} ms`);
            assert.ok(Math.max(0, ...lt) < 600, String(Math.max(...lt)));
        });
        await t('un bloc rendu reste rendu (rien n’est retiré quand il sort de l’écran)', async () => {
            const lazyNow = await p.evaluate(() => [...document.querySelectorAll('#workspace [data-pblock].is-lazy')].map(s => s.dataset.pblock));
            const lost = lazyNow.filter(k => shown.has(k));
            assert.deepStrictEqual(lost, []);
        });
        await t('en haut : l’identité et les événements sont là, tout de suite', async () => {
            const l = await look(p);
            assert.ok(l.blank < 160 && !l.flat.length, JSON.stringify(l));
            assert.ok(await p.evaluate(() => !!document.querySelector('#workspace [data-pblock="identity"]:not(.is-lazy)') && !!document.querySelector('#workspace [data-pblock="events"] .event-row')));
        });
        await t('aucune erreur JavaScript', async () => assert.deepStrictEqual(B.errs, []));
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
