#!/usr/bin/env node
/* ⏱ La fiche se charge à mesure qu'on la lit (assets/js/app-fiche-lazy.js, branché dans app.js : renderPerson) :
 *  - les blocs loin de l'écran attendent (en-tête gardé, contenu sorti de la page) ; ceux du premier écran, l'identité et les événements
 *    sont là tout de suite ;
 *  - moins de demandes au serveur à l'ouverture qu'en chargeant tout (LCNDA_SHEET_LAZY_OFF) ;
 *  - en défilant, les blocs juste sous l'écran sont remplis avant d'y arriver (ordinateur et téléphone) ;
 *  - un bloc qui arrive à l'écran sans défilement (ceux du dessus se cachent, la fenêtre rétrécit) se remplit aussi ;
 *  - un bloc qui arrive à l'écran revient, et les modules qui le remplissent (ext.afterPerson) le remplissent, lui seul ;
 *  - la fiche redessinée après un enregistrement garde sous les yeux le bloc qu'on regardait (ordinateur et téléphone) ;
 *  - un bandeau qui arrive alors au-dessus (réponse du serveur) ne fait rien bouger, même une image ;
 *  - une fiche devenue plus courte après un enregistrement ne laisse pas de vide sous les yeux ;
 *  - et si l'on défile juste après, un bloc du haut qui se remplit ne pousse pas ce qu'on lit ;
 *  - ⌘F (Ctrl+F) et l'impression ramènent toute la fiche ; une adresse de section (#personnes/1/documents) ramène ses blocs ;
 *  - aucune erreur JavaScript.
 *   node tests/test-fiche-lazy.js          (SEUL='plus courte|bandeau' : seulement ces étapes-là) */
'use strict';
const assert = require('assert');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { if (process.env.SEUL && !new RegExp(process.env.SEUL).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

(async () => {
    const B = await start();
    const p = B.page;
    const openCounting = async (off) => {
        let n = 0, last = Date.now(); const on = r => { if (/api\.php/.test(r.url()) && !/save_settings/.test(r.url())) { n++; last = Date.now(); } };
        await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentPersonId = 0; A.setModule('dashboard'); }); await sleep(500);
        await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_SHEET_LAZY); await sleep(2500); // une page neuve : rien de gardé en mémoire d'une ouverture à l'autre
        await p.evaluate(o => { window.LCNDA_SHEET_LAZY_OFF = o; }, off);
        p.on('request', on);
        await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentPersonId = 1; A.setModule('personnes'); });
        await p.waitForSelector('#workspace .person-page [data-pblock]'); await sleep(6000);
        for (let i = 0; i < 100 && Date.now() - last < 3000; i++) await sleep(300); // (ordinateur chargé : on compte jusqu'à ce que plus rien ne parte)
        p.off('request', on); return n;
    };
    try {
        let nAll = 0, nLazy = 0;
        await t('moins de demandes au serveur qu’en chargeant toute la fiche', async () => {
            nLazy = await openCounting(false); nAll = await openCounting(true); await openCounting(false);
            console.log(`   demandes à l’ouverture : ${nAll} (tout) → ${nLazy} (à mesure)`);
            assert.ok(nLazy < nAll * 0.85, `${nLazy} / ${nAll}`);
        });
        await t('les blocs loin de l’écran attendent ; le premier écran, l’identité et les événements sont là', async () => {
            const r = await p.evaluate(() => { const L = window.LCNDA_SHEET_LAZY; const all = [...document.querySelectorAll('#workspace [data-pblock]')];
                return {pending: L.pending(), lazyCore: all.filter(s => s.classList.contains('is-lazy') && ['identity', 'events'].includes(s.dataset.pblock)).map(s => s.dataset.pblock),
                    lazyNear: all.filter(s => { const r = s.getBoundingClientRect(); return s.classList.contains('is-lazy') && r.height > 0 && r.top < innerHeight && r.bottom > 0; }).map(s => s.dataset.pblock + ':' + Math.round(s.getBoundingClientRect().top) + (s.hidden ? ':caché' : '')),
                    heads: all.filter(s => s.classList.contains('is-lazy')).every(s => s.querySelector(':scope > header.card-head') && s.children.length === 1),
                    identity: !!document.querySelector('[data-pblock="identity"]:not(.is-lazy)'), events: !!document.querySelector('[data-pblock="events"]:not(.is-lazy) .event-row')}; });
            assert.ok(r.pending > 0, 'des blocs en attente');
            assert.deepStrictEqual(r.lazyCore, [], 'l’identité et les événements ne sont jamais en attente');
            assert.deepStrictEqual(r.lazyNear, [], 'rien n’attend sur le premier écran');
            assert.ok(r.heads, 'un bloc en attente garde son en-tête, rien d’autre');
            assert.ok(r.identity && r.events);
        });
        await t('un bloc qui arrive à l’écran revient et se remplit (sans refaire les autres)', async () => {
            const key = await p.evaluate(() => [...document.querySelectorAll('#workspace [data-pblock].is-lazy:not([hidden])')].pop()?.dataset.pblock);
            assert.ok(key, 'un bloc en attente');
            const before = await p.evaluate(() => window.LCNDA_SHEET_LAZY.pending());
            await p.$eval(`[data-pblock="${key}"]`, e => e.scrollIntoView({block: 'center'}));
            await p.waitForFunction(k => !document.querySelector(`[data-pblock="${k}"]`).classList.contains('is-lazy'), key, {timeout: 5000});
            assert.ok(await p.$eval(`[data-pblock="${key}"]`, e => e.children.length > 1), 'son contenu est revenu');
            assert.ok(await p.evaluate(() => window.LCNDA_SHEET_LAZY.pending()) < before);
        });
        for (const [w, h, nom] of [[1440, 900, 'ordinateur'], [390, 800, 'téléphone']]) await t(`en défilant, les blocs juste sous l’écran sont prêts avant d’arriver (${nom})`, async () => {
            await p.setViewportSize({width: w, height: h}); await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.sheetHash = null; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('#workspace .person-page [data-pblock]'); await sleep(2500);
            const defile = d => p.evaluate(d => { const W = document.querySelector('#workspace'); if (d === null) { W.scrollTop = 0; scrollTo(0, 0); } else { W.scrollTop += d; scrollBy(0, d); } }, d);
            await defile(null); await sleep(600); // (la fiche rouvre où on l'avait laissée)
            // à chaque arrêt : les blocs qui commencent sous l'écran, à moins de 600 px (l'app s'y prend un écran d'avance)
            const dessous = () => p.evaluate(() => [...document.querySelectorAll('#workspace [data-pblock]')].filter(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= innerHeight && r.top < innerHeight + 600; }).map(e => [e.dataset.pblock, e.classList.contains('is-lazy')]));
            const vus = new Set();
            for (let k = 0; k < 9; k++) {
                await defile(450); let v = null;
                for (let i = 0; i < 24; i++) { await sleep(250); v = await dessous(); if (v.every(x => !x[1])) break; }
                v.forEach(x => vus.add(x[0])); assert.deepStrictEqual(v.filter(x => x[1]).map(x => x[0]), [], `encore vides après ${k + 1} pas`);
            }
            assert.ok(vus.size >= 3, `des blocs regardés : ${[...vus].join(' ')}`);
        });
        await t('un bloc qui arrive à l’écran sans qu’on défile (ceux du dessus se cachent, la fenêtre rétrécit) n’y reste pas vide', async () => {
            await p.setViewportSize({width: 1440, height: 1100}); await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.sheetHash = null; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('#workspace .person-page [data-pblock]'); await sleep(2500); await p.evaluate(() => { document.querySelector('#workspace').scrollTop = 0; }); await sleep(600);
            await p.setViewportSize({width: 1440, height: 700}); await sleep(600);
            const vide = () => p.evaluate(() => [...document.querySelectorAll('#workspace [data-pblock].is-lazy')].filter(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.bottom > 90 && r.top < innerHeight - 10; }).map(e => e.dataset.pblock));
            const cache = () => p.evaluate(() => { const e = [...document.querySelectorAll('#workspace [data-pblock]:not(.is-lazy)')].find(x => x.getBoundingClientRect().height > 0); if (e) e.style.display = 'none'; return !!e; });
            for (let k = 0; k < 7; k++) { await cache(); let v = null; for (let i = 0; i < 24; i++) { await sleep(200); v = await vide(); if (!v.length) break; } assert.deepStrictEqual(v, [], `resté vide après ${k + 1} bloc(s) caché(s)`); }
        });
        await p.setViewportSize({width: 1440, height: 900});
        await t('⌘F (Ctrl+F) ramène toute la fiche', async () => {
            await p.$eval('#workspace .person-hero', e => e.scrollIntoView());
            await p.keyboard.press('Control+f'); await sleep(300);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_SHEET_LAZY.pending()), 0);
            await p.keyboard.press('Escape');
        });
        await t('un bloc qui se branche juste après son dessin (📚 Recueils) répond aussi quand il arrive plus tard', async () => {
            await p.evaluate(() => { window.LCNDA_SHEET_LAZY_OFF = false; const A = window.LCNDA_APP; A.state.currentPersonId = 2; A.setModule('personnes'); });
            await p.waitForSelector('#workspace [data-pblock="recueils"]', {state: 'attached', timeout: 15000}); await sleep(800);
            await p.$eval('#workspace [data-pblock="recueils"]', e => e.scrollIntoView({block: 'center'}));
            await p.waitForSelector('#workspace [data-pblock="recueils"] [data-rc-attach]', {timeout: 10000});
            await p.click('#workspace [data-pblock="recueils"] [data-rc-attach]');
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some(d => /Aucun recueil/.test(d.textContent)), null, {timeout: 10000});
            await p.keyboard.press('Escape');
        });
        await t('une adresse de section ramène ses blocs (#personnes/1/documents)', async () => {
            await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { location.hash = '#personnes/1/documents'; });
            await p.waitForSelector('.fsec[data-fsec="s_docs"]', {timeout: 15000}); let n = -1; for (let i = 0; i < 40 && n !== 0; i++) { await sleep(250); n = await p.$$eval('.fsec[data-fsec="s_docs"] [data-pblock].is-lazy', x => x.length); }
            assert.strictEqual(n, 0);
        });
        // 📌 après un enregistrement, la fiche est redessinée : on reste devant le bloc qu'on regardait (avant : 2 à 4 écrans plus loin, et tout en haut sur téléphone)
        const read = async () => { for (let i = 0; i < 70; i++) { const end = await p.evaluate(() => { const w = document.querySelector('#workspace'), a = w.scrollTop + scrollY; w.scrollTop += innerHeight * 0.8; scrollBy(0, innerHeight * 0.8); return w.scrollTop + scrollY === a; }); await sleep(100); if (end) break; } await sleep(1000); };
        const topOf = k => p.$eval(`#workspace [data-pblock="${k}"]`, async e => { await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0))); /* une image peinte : la place est rendue */ const r = e.getBoundingClientRect(); return r.height ? Math.round(r.top) : null; }); // null : caché (un bloc « montré s'il a quelque chose » relit d'abord)
        for (const [w, h, nom] of [[1440, 900, 'ordinateur'], [390, 800, 'téléphone']]) await t(`après un enregistrement, le bloc regardé reste à sa place (${nom})`, async () => {
            await p.setViewportSize({width: w, height: h});
            await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.sheetHash = null; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('#workspace .person-page [data-pblock]'); await sleep(6500); await read(); // (toute la fiche lue, blocs remplis)
            for (const part of [0.35, 0.8]) {
                let key; for (let n = 0; n < 6; n++) { // (un bloc qui se cache tant qu'il n'a rien ne compte pas : le suivant)
                    key = await p.evaluate(([x, n]) => { const L = [...document.querySelectorAll('#workspace [data-pblock]')].filter(e => !e.hidden && e.getBoundingClientRect().height > 40), e = L[Math.min(L.length - 1, Math.floor(L.length * x) + n)]; e.scrollIntoView({block: 'center'}); return e.dataset.pblock; }, [part, n]);
                    await sleep(1500); if (await p.$eval(`#workspace [data-pblock="${key}"]`, e => e.getBoundingClientRect().height > 40)) break;
                }
                const before = await topOf(key), y = await p.evaluate(() => document.querySelector('#workspace').scrollTop + scrollY); assert.ok(y > 300, `assez bas dans la fiche (${y})`);
                await p.evaluate(() => { window.LCNDA_EXT.refreshView(); }); // ce que fait chaque enregistrement
                const same = async () => { const now = await topOf(key); assert.ok(now === null || Math.abs(now - before) <= 40, `« ${key} » : ${before} → ${now} px`); return now !== null; };
                for (const ms of [600, 1500, 3000]) { await sleep(ms); await same(); }
                for (let i = 0; i < 40 && !await same(); i++) await sleep(250);
                assert.ok(await same(), `« ${key} » est revenu`);
            }
            // et si on défile pendant ce temps, l'app ne ramène pas en arrière
            await p.evaluate(() => { window.LCNDA_EXT.refreshView(); }); await p.waitForFunction(() => document.querySelector('#workspace .person-page [data-pblock]')); await sleep(500);
            const y1 = await p.evaluate(() => { const w = document.querySelector('#workspace'); w.scrollTop = 0; scrollTo(0, 0); return 1; }); assert.ok(y1); await sleep(2500);
            assert.ok(await p.evaluate(() => document.querySelector('#workspace').scrollTop + scrollY) < 60, 'on est resté en haut');
        });
        for (const [w, h, nom] of [[1440, 900, 'ordinateur'], [390, 800, 'téléphone']]) await t(`après un enregistrement, un bandeau qui arrive au-dessus ne pousse pas ce qu’on lit (${nom})`, async () => {
            await p.setViewportSize({width: w, height: h}); await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.sheetHash = null; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('#workspace .person-page [data-pblock]'); await sleep(3000);
            await p.evaluate(() => { const L = [...document.querySelectorAll('#workspace [data-pblock]')].filter(e => !e.hidden && e.getBoundingClientRect().height > 40); L[Math.floor(L.length * .5)].scrollIntoView({block: 'center'}); }); await sleep(1500);
            const lus = await p.evaluate(() => { const W = document.querySelector('#workspace .person-page'), k = [...W.querySelectorAll('[data-pblock]')].filter(x => { const r = x.getBoundingClientRect(); return r.height > 40 && r.bottom > 130 && r.top < innerHeight; }).map(x => x.dataset.pblock); W.dataset.avant = '1'; window.LCNDA_EXT.refreshView(); return k; });
            // (un bloc qui attend sa réponse est caché : on attend le retour de ceux qu'on avait sous les yeux, sinon on suivrait un bloc de passage)
            await p.waitForFunction(k => { const W = document.querySelector('#workspace .person-page:not([data-avant])'); return W && k.every(x => W.querySelector(`[data-pblock="${CSS.escape(x)}"]`)?.offsetHeight > 40); }, lus, {timeout: 20000}); await sleep(1600);
            const [a, b] = await p.evaluate(async () => { // deux images après l'arrivée du bandeau, pas une de plus : l'œil ne doit rien voir bouger
                const image = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0))), W = document.querySelector('#workspace .person-page');
                const e = [...W.querySelectorAll('[data-pblock]:not(.is-lazy)')].find(x => { const r = x.getBoundingClientRect(); return r.height > 40 && r.top > 130 && r.top < innerHeight - 40; }) || [...W.querySelectorAll('[data-pblock]')].find(x => { const r = x.getBoundingClientRect(); return r.height > 40 && r.bottom > 200 && r.top < innerHeight; });
                [...W.querySelectorAll('[data-pblock]')].filter(x => x.getBoundingClientRect().height > 90).at(-1).style.display = 'none'; // (la fiche est alors plus courte que la hauteur gardée, comme pendant qu'elle se remplit)
                await image(); const y0 = e.getBoundingClientRect().top, d = document.createElement('div'); d.style.cssText = 'height:64px'; W.prepend(d); await image(); await image(); return [y0, e.getBoundingClientRect().top].map(Math.round); });
            assert.ok(Math.abs(a - b) <= 4, `le bloc lu a bougé : ${a} → ${b} px`);
        });
        await t('après un enregistrement, si le bloc du haut de l’écran n’est plus là, celui qu’on lit dessous ne bouge pas', async () => {
            await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.sheetHash = null; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('#workspace .person-page [data-pblock]'); await sleep(3000);
            const [haut, lu] = await p.evaluate(async () => { // le début d'une rangée de blocs un peu sous le haut de l'écran : la rangée d'avant ne montre plus que son bas
                const W = document.querySelector('#workspace .person-page'), tous = () => [...W.querySelectorAll('[data-pblock]')].filter(x => x.offsetHeight > 40), r = x => x.getBoundingClientRect(), h = r(document.querySelector('.topbar')).bottom, sc = document.querySelector('#workspace');
                const x = tous().find((x, k, l) => k > 6 && !l.slice(0, k).some(y => r(y).bottom > r(x).top + 1));
                for (let i = 0; i < 8; i++) { sc.scrollTop += r(x).top - h - 150; await new Promise(ok => setTimeout(ok, 500)); } // (il se remplit : on y revient)
                const k = tous().filter(y => r(y).bottom > h + 4 && r(y).top < r(x).top - 4).map(y => y.dataset.pblock); W.dataset.avant = '1'; window.LCNDA_EXT.refreshView(); return [k, x.dataset.pblock]; });
            assert.ok(haut.length, 'un bloc commencé plus haut que l’écran');
            await p.waitForFunction(k => { const W = document.querySelector('#workspace .person-page:not([data-avant])'); return W && k.every(x => W.querySelector(`[data-pblock="${CSS.escape(x)}"]`)?.offsetHeight > 40); }, [...haut, lu], {timeout: 20000}); await sleep(700);
            const [a, b] = await p.evaluate(async ([haut, lu]) => { const bloc = k => document.querySelector(`#workspace .person-page [data-pblock="${CSS.escape(k)}"]`), y = bloc(lu).getBoundingClientRect().top; haut.forEach(k => { bloc(k).style.display = 'none'; }); for (let i = 0; i < 4; i++) await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0))); return [y, bloc(lu).getBoundingClientRect().top].map(Math.round); }, [haut, lu]);
            assert.ok(Math.abs(a - b) <= 4, `le bloc lu a bougé : ${a} → ${b} px`);
        });
        for (const [w, h, nom] of [[1440, 900, 'ordinateur'], [390, 800, 'téléphone']]) await t(`une fiche devenue plus courte après un enregistrement ne laisse pas de vide sous les yeux (${nom})`, async () => {
            await p.setViewportSize({width: w, height: h}); await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.sheetHash = null; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('#workspace .person-page [data-pblock]'); await sleep(3000);
            await read(); // (tout en bas)
            await p.evaluate(() => { const s = new CSSStyleSheet(); s.replaceSync('#workspace .person-page:not([data-avant]) [data-pblock]:not([data-pblock="identity"], [data-pblock="events"], [data-pblock="web_search"]) { display: none !important; }'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; window.__court = s; document.querySelector('#workspace .person-page').dataset.avant = '1'; window.LCNDA_EXT.refreshView(); });
            await p.waitForFunction(() => document.querySelector('#workspace .person-page:not([data-avant]) [data-pblock]')); await sleep(1900);
            const m = await p.evaluate(() => { const bas = Math.max(...[...document.querySelectorAll('#workspace .person-page > *')].map(e => e.getBoundingClientRect().bottom)); document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== window.__court); return {bas: Math.round(bas), h: innerHeight}; });
            assert.ok(m.bas > m.h - 260, `le contenu s'arrête à ${m.bas} px, l'écran finit à ${m.h} px`);
        });
        /* enregistrer, défiler tout de suite, puis un bloc du haut reçoit sa réponse du serveur : ce qu'on lit ne part pas plus bas
         * (la fiche n'était plus suivie dès qu'on avait défilé, cliqué ou tapé après un enregistrement) */
        for (const [w, h, nom] of [[1440, 900, 'ordinateur'], [390, 800, 'téléphone']]) await t(`après un enregistrement puis un défilement, un bloc du haut qui se remplit ne pousse pas ce qu’on lit (${nom})`, async () => {
            await p.setViewportSize({width: w, height: h}); await p.evaluate(() => { location.hash = '#dashboard'; }); await sleep(800);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.sheetHash = null; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('#workspace .person-page [data-pblock]'); await sleep(3000);
            await p.evaluate(() => { const L = [...document.querySelectorAll('#workspace [data-pblock]')].filter(e => !e.hidden && e.getBoundingClientRect().height > 40); L[Math.floor(L.length * .5)].scrollIntoView({block: 'center'}); }); await sleep(1500);
            await p.evaluate(() => { const v = document.querySelector('#workspace .person-page'); v.dataset.avant = '1'; window.LCNDA_EXT.refreshView(); });
            await p.waitForFunction(() => document.querySelector('#workspace .person-page:not([data-avant]) [data-pblock]')); await sleep(300);
            await p.mouse.move(w / 2, h / 2); await p.mouse.wheel(0, 90); await sleep(3500); // (défiler relâche « on reste devant le bloc » ; les autres blocs ont fini d'arriver)
            const lu = () => p.evaluate(() => { const e = document.querySelector('[data-lu]') || [...document.querySelectorAll('#workspace [data-pblock]:not(.is-lazy)')].find(x => { const r = x.getBoundingClientRect(); return r.height > 40 && r.top > 130 && r.top < innerHeight - 40; }); if (!e) return null; e.dataset.lu = '1'; return Math.round(e.getBoundingClientRect().top); });
            for (let i = 0; i < 10 && await lu() === null; i++) { await p.mouse.wheel(0, 200); await sleep(900); } // (un bloc plus haut que le téléphone le remplit : on descend jusqu'au début du suivant)
            const avant = await lu(); assert.ok(avant !== null, 'un bloc commence à l’écran');
            await p.evaluate(() => { const d = document.createElement('div'); d.style.height = '700px'; document.querySelector('#workspace [data-pblock="identity"]').append(d); }); await sleep(500);
            const apres = await lu(); assert.ok(Math.abs(apres - avant) <= 4, `le bloc lu a bougé : ${avant} → ${apres} px`);
        });
        await p.setViewportSize({width: 1440, height: 900});
        await t('aucune erreur JavaScript', async () => assert.deepStrictEqual(B.errs, []));
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
