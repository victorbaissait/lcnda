#!/usr/bin/env node
/* ⏱ Les onglets du haut réagissent tout de suite (« cliquer sur Documents est lent ; le bleu passe de l'ancien onglet au nouveau en retard ») :
 *  - à la première image après le clic, UN seul onglet est bleu (le nouveau, son fond bleu final : pas de fondu) et l'ancien n'a plus
 *    rien (ni fond, ni demi-état) ;
 *  - l'onglet bleu est peint en moins de 100 ms (visé : 50 ms ; marge pour un ordinateur chargé), avant le dessin de l'écran ;
 *  - un premier contenu utile arrive vite (visé : 300 ms ; bornes larges ici), et revenir sur un onglet déjà vu (tableau de bord,
 *    fiche) remontre aussitôt son écran de la dernière fois, le temps du vrai dessin (visé : 100 ms ; borne 400 ms : avant, 1,4 à 3 s) ;
 *  - aucune erreur JavaScript.
 *   node tests/test-onglets-reactivite.js        (VERBOSE=1 : toutes les mesures) */
'use strict';
const assert = require('assert');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const TABS = ['dashboard', 'personnes', 'graphiques', 'carte', 'listes', 'documents', 'recherche', 'enquetes', 'fiches', 'diagrammes', 'donnees', 'maintenance', 'chronologie'];

// clic sur l'onglet ; à chaque image : l'onglet est-il bleu (fond final), l'ancien éteint, un seul actif ? le contenu est-il là ?
const measure = (p, mod) => p.evaluate(mod => new Promise(done => {
    const btn = [...document.querySelectorAll('.main-nav .nav-item')].find(b => b.dataset.module === mod && !b.dataset.board);
    if (!btn) return done({mod, skip: true});
    btn.hidden = false; btn.style.removeProperty('display'); btn.scrollIntoView({inline: 'nearest'});
    const old = document.querySelector('.main-nav .nav-item.is-active');
    const probe = document.createElement('div'); probe.style.background = 'var(--blue)'; document.body.appendChild(probe); const want = getComputedStyle(probe).backgroundColor; probe.remove();
    const clear = c => /^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(c);
    const ws = document.getElementById('workspace');
    // (visible : l'ancien écran, enlevé de l'affichage pendant l'image de l'onglet bleu, ne compte pas)
    const useful = () => !ws.querySelector(':scope > .loading-screen') && !!ws.firstElementChild && getComputedStyle(ws.firstElementChild).display !== 'none' && ws.textContent.trim().length > 20;
    let first = null, tA = 0, tB = 0; const t0 = performance.now();
    const frame = () => {
        const on = getComputedStyle(btn).backgroundColor === want, oldOff = !old || old === btn || (!old.classList.contains('is-active') && clear(getComputedStyle(old).backgroundColor));
        const n = document.querySelectorAll('.main-nav .nav-item.is-active').length;
        if (!first) first = {on, oldOff, n, oldBg: old && old !== btn ? getComputedStyle(old).backgroundColor : '', bg: getComputedStyle(btn).backgroundColor};
        if (!tA && on && oldOff && n === 1) tA = performance.now() - t0;
        if (!tB && useful()) tB = performance.now() - t0;
        if ((tA && tB) || performance.now() - t0 > 20000) return done({mod, a: Math.round(tA), b: Math.round(tB), first});
        requestAnimationFrame(frame);
    };
    btn.click(); requestAnimationFrame(frame);
}), mod);

// avant chaque clic : la page au calme (aucune longue tâche depuis 1 s, 10 s au plus) — on mesure le changement d'onglet, pas la fin de
// l'écran d'avant (un tableau de bord qui finit ses widgets)
const calm = p => p.evaluate(() => new Promise(ok => { const t0 = performance.now(); let last = performance.now();
    const po = new PerformanceObserver(l => { if (l.getEntries().length) last = performance.now(); }); try { po.observe({type: 'longtask'}); } catch (_) {}
    const tick = () => { if (performance.now() - last > 1000 || performance.now() - t0 > 10000) { po.disconnect(); ok(); } else setTimeout(tick, 100); }; tick(); }));

(async () => {
    const B = await start({big: true});
    const p = B.page;
    try {
        await sleep(3000);
        const rows = [];
        await t('premier passage sur chaque onglet : un seul bleu dès la 1re image, peint vite, contenu vite', async () => {
            for (const m of TABS) { await calm(p); const r = await measure(p, m); if (!r.skip) rows.push(r); if (process.env.VERBOSE) console.log('  ', JSON.stringify(r)); await sleep(1800); }
            console.log('   ' + rows.map(r => `${r.mod} ${r.a}/${r.b} ms`).join(' · '));
            const ghosts = rows.filter(r => !(r.first.on && r.first.oldOff && r.first.n === 1)).map(r => `${r.mod}: ${JSON.stringify(r.first)}`);
            assert.deepStrictEqual(ghosts, [], 'à la 1re image : l’ancien onglet garde du bleu, ou le nouveau n’est pas encore bleu');
            // (ordinateur partagé : un onglet lent est remesuré une fois, depuis un autre onglet — c'est la peinture de l'onglet qu'on mesure)
            for (const r of rows.filter(r => !r.a || r.a > 100)) { await calm(p); await measure(p, r.mod === 'recherche' ? 'diagrammes' : 'recherche'); await calm(p); const again = await measure(p, r.mod); console.log(`   remesuré : ${r.mod} ${r.a} → ${again.a} ms`); r.a = Math.min(r.a || 1e9, again.a || 1e9); }
            const slowTab = rows.filter(r => !r.a || r.a > 100).map(r => `${r.mod} ${r.a} ms`);
            assert.deepStrictEqual(slowTab, [], 'onglet bleu peint en plus de 100 ms');
            const slowView = rows.filter(r => !r.b || r.b > 3000).map(r => `${r.mod} ${r.b} ms`);
            assert.deepStrictEqual(slowView, [], 'premier contenu en plus de 3 s');
        });
        await t('aller-retour : l’onglet suit tout de suite, l’écran déjà vu revient aussitôt (tableau de bord, fiche)', async () => {
            const back = [];
            // (1er tour : chaque écran revu une fois — l'écran de la dernière fois ne sert que 2 min ; les mesures : les 2 tours suivants)
            for (let k = 0; k < 3; k++) for (const m of ['listes', 'documents', 'dashboard', 'personnes']) { await calm(p); const r = await measure(p, m); r.k = k; if (k) back.push(r); if (process.env.VERBOSE) console.log('  ', JSON.stringify(r)); await sleep(2200); }
            console.log('   ' + back.map(r => `${r.mod} ${r.a}/${r.b} ms`).join(' · '));
            assert.deepStrictEqual(back.filter(r => !(r.first.on && r.first.oldOff && r.first.n === 1)).map(r => r.mod), []);
            const best = m => Math.min(...back.filter(r => r.mod === m).map(r => r.a || 1e9)); // le meilleur des deux allers-retours (ordinateur partagé)
            assert.deepStrictEqual(['listes', 'documents', 'dashboard', 'personnes'].filter(m => best(m) > 100).map(m => `${m} ${best(m)}`), []);
            assert.ok(back.every(r => r.a && r.a < 500), back.map(r => r.a).join(' '));
            const bestB = m => Math.min(...back.filter(r => r.mod === m).map(r => r.b || 1e9));
            assert.deepStrictEqual(['dashboard', 'personnes'].filter(m => bestB(m) > 400).map(m => `${m} ${bestB(m)}`), [], 'écran déjà vu');
            assert.deepStrictEqual(back.filter(r => ['dashboard', 'personnes'].includes(r.mod) && (!r.b || r.b > 900)).map(r => `${r.mod} ${r.b}`), [], 'écran déjà vu');
            assert.deepStrictEqual(back.filter(r => !r.b || r.b > 1000).map(r => `${r.mod} ${r.b}`), []);
        });
        await t('l’écran revenu est remplacé par le vrai dessin (rien d’inerte ne reste)', async () => {
            await sleep(3000);
            assert.strictEqual(await p.evaluate(() => document.querySelectorAll('#workspace [data-ws-snap], #workspace [inert]').length), 0);
            assert.ok(await p.evaluate(() => !!document.querySelector('#workspace .person-page [data-pblock="identity"]')));
        });
        await t('après une modification, l’écran de la dernière fois n’est pas remontré', async () => {
            await measure(p, 'dashboard'); await sleep(1500);
            await p.evaluate(() => window.LCNDA_APP.api('save_person', {}, {method: 'POST', body: {id: 1, first_name: 'Jean', last_name: 'MAZAUD', gender: 'male', living_status: 'deceased'}}));
            // (guetté jusqu'au vrai dessin : l'écran de la dernière fois ne doit apparaître à aucun moment)
            const shown = await p.evaluate(() => new Promise(ok => { let seen = false; const ws = document.getElementById('workspace');
                const mo = new MutationObserver(() => { if (ws.querySelector(':scope > [data-ws-snap] .person-page')) seen = true; }); // (la fiche d'avant ; pas l'écran du tableau de bord qui finissait)
                mo.observe(ws, {childList: true});
                const b = document.querySelector('.main-nav .nav-item[data-module="personnes"]'); b.click();
                const t0 = performance.now(); const tick = () => { if (ws.querySelector(':scope > [data-ws-snap] .person-page')) seen = true; if (seen || ws.querySelector('.person-page [data-pblock="identity"]') || performance.now() - t0 > 15000) { mo.disconnect(); ok(seen); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
            assert.strictEqual(shown, false);
            await p.waitForSelector('#workspace .person-page [data-pblock="identity"]', {timeout: 15000});
        });
        await t('aucune erreur JavaScript', async () => assert.deepStrictEqual(B.errs, []));
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
