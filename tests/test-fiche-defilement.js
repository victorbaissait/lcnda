#!/usr/bin/env node
/* ⏱ Défiler dans une grande fiche (assets/js/app-fiche-lazy.js) : « quand on remonte, le haut de la fiche reste vide un moment ».
 *  - la fiche s'ouvre vite : l'identité et les événements sont là en quelques secondes au plus ;
 *  - on descend tout en bas (à la molette, puis d'un coup), puis on remonte à la molette : 300 ms après chaque pas, aucune bande vide
 *    (le fond quadrillé sur toute la largeur) dans ce qu'on voit, et chaque bloc visible a son contenu ou, en attendant, son titre et son
 *    squelette (jamais un bloc plat) ;
 *  - un bloc rendu reste rendu (rien n'est retiré quand il sort de l'écran) ;
 *  - un bloc en attente garde sa vraie hauteur (pas de saut quand il arrive) ;
 *  - pendant le défilement, pas de longue tâche de plus de 600 ms (le navigateur ne peindrait pas : le fond quadrillé en remontant) ;
 *  - défilement très rapide (2 500 px à chaque coup de molette, sauts) : à chaque image, des cadres de blocs sur toute la hauteur visible ;
 *    et aucun écouteur de molette « non passif » au-dessus de la fiche (chaque coup attendrait le JavaScript avant de défiler) ;
 *  - clic sur une ligne de la liste → identité peinte : médiane < 450 ms ; fiche gardée (vue il y a peu) : < 300 ms ; une fiche gardée
 *    changée ailleurs est redessinée avec ce qui a changé ;
 *  - 🐾 fiche animal déjà réglée : un bloc masqué par défaut que le réglage ne connaît pas reste masqué ;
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
        await t('la molette ne fait pas attendre le fil principal : aucun écouteur de molette / toucher « non passif » au-dessus de la fiche', async () => {
            // (un seul, même sur document, et chaque coup de molette attend le JavaScript avant de défiler : en défilant vite, la zone restait
            // vide — le fond quadrillé — jusqu'à l'arrêt)
            const s = await p.context().newCDPSession(p);
            // (seulement ceux de l'application : pas ceux que l'outil de test lui-même installe, sans adresse)
            const urls = {}; s.on('Debugger.scriptParsed', e => { urls[e.scriptId] = e.url; }); await s.send('Debugger.enable'); await sleep(300);
            const {result} = await s.send('Runtime.evaluate', {expression: `(() => { const out = [window]; for (let n = document.querySelector('#workspace .person-page'); n; n = n.parentNode) out.push(n); return out; })()`});
            const {result: props} = await s.send('Runtime.getProperties', {objectId: result.objectId, ownProperties: true});
            const blocking = [];
            for (const pr of props.filter(x => /^\d+$/.test(x.name))) {
                const {listeners} = await s.send('DOMDebugger.getEventListeners', {objectId: pr.value.objectId});
                listeners.filter(l => /^(wheel|mousewheel|touchstart|touchmove)$/.test(l.type) && !l.passive && /\/assets\//.test(urls[l.scriptId] || '')).forEach(l => blocking.push(`${pr.value.description} ${l.type} ${String(urls[l.scriptId]).split('/').pop()}:${l.lineNumber + 1}`));
            }
            await s.send('Debugger.disable'); await s.detach();
            assert.ok(Object.values(urls).some(u => /\/assets\/js\/app\.js/.test(u)), 'scripts de l’application vus');
            assert.deepStrictEqual(blocking, []);
        });
        await t('défilement très rapide (grands coups de molette à chaque image, sauts) : à chaque image, des cadres de blocs partout', async () => {
            await p.evaluate(() => { document.getElementById('workspace').scrollTop = 0; }); await sleep(800);
            // à chaque image : la plus grande hauteur visible du workspace qu'aucun cadre (bloc, en-tête, section, bandeau) ne couvre,
            // et les blocs visibles « plats » (en attente sans titre ou sans squelette)
            await p.evaluate(() => { const ws = document.getElementById('workspace'); window.__fast = {frames: 0, gap: 0, gapAt: 0, flat: []}; window.__fastOn = true; window.__lt = []; window.__looks = [];
                const tick = () => { if (!window.__fastOn) return; const F = window.__fast; F.frames++; const r = ws.getBoundingClientRect();
                    const boxes = [...ws.querySelectorAll('.person-page > :not(.fsec-wrap), .fsec-head, [data-pblock]:not([hidden])')].map(e => e.getBoundingClientRect()).filter(b => b.height > 0 && b.bottom > r.top && b.top < r.bottom).map(b => [Math.max(r.top, b.top), Math.min(r.bottom, b.bottom)]).sort((a, b) => a[0] - b[0]);
                    let y = r.top; for (const [a, b] of boxes) { if (a - y > F.gap) { F.gap = Math.round(a - y); F.gapAt = ws.scrollTop; } y = Math.max(y, b); } if (r.bottom - y > F.gap && ws.scrollTop + ws.clientHeight < ws.scrollHeight - 2) { F.gap = Math.round(r.bottom - y); F.gapAt = ws.scrollTop; }
                    ws.querySelectorAll('[data-pblock].is-lazy:not([hidden])').forEach(s2 => { const b = s2.getBoundingClientRect(); if (b.bottom > r.top && b.top < r.bottom && !(s2.querySelector(':scope > header') && b.height >= 90) && F.flat.length < 5) F.flat.push(s2.dataset.pblock); });
                    requestAnimationFrame(tick); };
                requestAnimationFrame(tick); });
            await p.mouse.move(900, 500);
            for (let i = 0; i < 16; i++) await p.mouse.wheel(0, 2500);
            await p.evaluate(() => { const ws = document.getElementById('workspace'); ws.scrollTop = ws.scrollHeight; });
            for (let i = 0; i < 24; i++) await p.mouse.wheel(0, -2500);
            await p.evaluate(() => { const ws = document.getElementById('workspace'); ws.scrollTop = ws.scrollHeight / 2; });
            for (let i = 0; i < 20; i++) await p.mouse.wheel(0, i % 2 ? -3000 : 3000);
            const F = await p.evaluate(() => { window.__fastOn = false; return {...window.__fast, lt: window.__lt.map(x => Math.round(x[1]))}; });
            console.log(`   ${F.frames} images, plus grand trou ${F.gap} px (à ${F.gapAt}), longues tâches : ${F.lt.length}, la plus longue ${Math.max(0, ...F.lt)} ms`);
            assert.ok(F.frames >= 10, 'des images pendant le défilement');
            assert.ok(F.gap < 160, `trou de ${F.gap} px sans cadre de bloc (à ${F.gapAt})`);
            assert.deepStrictEqual(F.flat, []);
            assert.ok(Math.max(0, ...F.lt) < 600, F.lt.join(' '));
        });
        // ⏱ clic → identité peinte (mesuré depuis le bouton enfoncé, jusqu'à l'image où l'identité de CETTE fiche est là)
        const openTimed = async (sel, id, hover) => {
            await p.evaluate(s => document.querySelector(s)?.scrollIntoView({block: 'center'}), sel); await sleep(250);
            await p.evaluate(i => { const m = window.__open = {id: i, t0: 0, t: 0}; document.addEventListener('pointerdown', () => { m.t0 = performance.now();
                const tick = () => { const idn = document.querySelector('#workspace > .person-page [data-pblock="identity"]');
                    if (idn && window.LCNDA_APP.state.currentPerson?.person?.id === i && idn.textContent.length > 20) { m.t = performance.now() - m.t0; return; } requestAnimationFrame(tick); };
                requestAnimationFrame(tick); }, {once: true, capture: true}); }, id);
            if (hover) { await p.hover(sel); await sleep(hover); }
            await p.click(sel);
            await p.waitForFunction(() => window.__open.t > 0, null, {timeout: 20000});
            return Math.round(await p.evaluate(() => window.__open.t));
        };
        const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
        await t('clic sur une ligne de la liste (survolée un instant, comme à la souris) : l’identité est là en moins de 450 ms (médiane)', async () => {
            await p.evaluate(() => { document.getElementById('workspace').scrollTop = 0; }); await sleep(1500);
            const ids = await p.evaluate(() => [...document.querySelectorAll('.person-list-item[data-person-id]')].map(x => Number(x.dataset.personId)).filter(x => x > 1).slice(20, 24));
            const ms = [];
            for (const id of ids) { ms.push(await openTimed(`.person-list-item[data-person-id="${id}"]`, id, 150)); await sleep(1500); }
            console.log(`   identité : ${ms.join(', ')} ms`);
            assert.ok(median(ms) < 450, ms.join(' '));
        });
        await t('rouvrir une fiche vue il y a peu (gardée) : l’identité est là en moins de 300 ms (médiane), sans attendre le serveur', async () => {
            const ids = await p.evaluate(() => [...document.querySelectorAll('.person-list-item[data-person-id]')].map(x => Number(x.dataset.personId)).filter(x => x > 1).slice(20, 24));
            const ms = [];
            for (const id of ids) { ms.push(await openTimed(`.person-list-item[data-person-id="${id}"]`, id, 0)); await sleep(1200); }
            console.log(`   identité : ${ms.join(', ')} ms`);
            assert.ok(median(ms) < 300, ms.join(' '));
        });
        await t('fiche gardée puis changée ailleurs (une autre fenêtre) : montrée tout de suite, puis redessinée avec ce qui a changé', async () => {
            const [a, b] = await p.evaluate(() => [...document.querySelectorAll('.person-list-item[data-person-id]')].map(x => Number(x.dataset.personId)).filter(x => x > 1).slice(20, 22));
            await openTimed(`.person-list-item[data-person-id="${a}"]`, a, 0); await sleep(800);
            await openTimed(`.person-list-item[data-person-id="${b}"]`, b, 0); await sleep(800);
            // écrit sans passer par l'application (comme une autre fenêtre) : la fiche gardée ne le sait pas
            const r = await p.evaluate(async id => { const A = window.LCNDA_APP, d = await (await fetch(`api.php?action=person&id=${id}`)).json();
                const res = await fetch('api.php?action=save_person', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': A.state.csrf}, body: JSON.stringify({...d.person, occupation: 'Meunier à Treignac', csrf: A.state.csrf})});
                return res.status; }, a);
            assert.strictEqual(r, 200);
            await openTimed(`.person-list-item[data-person-id="${a}"]`, a, 0);
            await p.waitForFunction(() => /Meunier à Treignac/.test(document.querySelector('#workspace > .person-page [data-pblock="identity"]')?.textContent || ''), null, {timeout: 10000});
            assert.strictEqual(await p.evaluate(() => window.LCNDA_APP.state.currentPerson.person.occupation), 'Meunier à Treignac');
        });
        await t('🐾 fiche animal déjà réglée : un bloc masqué par défaut que ce réglage ne connaît pas reste masqué', async () => {
            const r = await p.evaluate(() => { const A = window.LCNDA_APP, key = A.blockBaseKey('animal'); let old = null; try { old = localStorage.getItem(key); } catch (_) {}
                try { // un réglage d'avant l'ajout de « pets » et « booklets » (masqués par défaut) : ni dans l'ordre ni dans « hidden »
                    const full = A.personBlockSettings(0, 'animal');
                    localStorage.setItem(key, JSON.stringify({order: full.order.filter(k => k !== 'pets' && k !== 'booklets'), hidden: ['census'], widths: {}}));
                    const s = A.personBlockSettings(0, 'animal'); return {pets: s.hidden.includes('pets'), booklets: s.hidden.includes('booklets'), census: s.hidden.includes('census'), identity: s.hidden.includes('identity'), web: s.hidden.includes('web_search')};
                } finally { if (old === null) localStorage.removeItem(key); else localStorage.setItem(key, old); } });
            // (web_search était dans l'ordre gardé et pas dans « hidden » : montré, comme l'utilisateur l'a choisi)
            assert.deepStrictEqual(r, {pets: true, booklets: true, census: true, identity: false, web: false});
        });
        await t('aucune erreur JavaScript', async () => assert.deepStrictEqual(B.errs, []));
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
