#!/usr/bin/env node
/* 🧠 Une page quittée s'en va de la mémoire. Une écoute posée sur la fenêtre ou le document par un morceau de page garde tout ce que sa fonction
 * connaît, donc la page entière : chaque page de Réglages ouverte laissait ≈ 78 000 éléments en mémoire, pour toujours.
 *   1. l'outil LCNDA_PERF.tantQue (assets/js/app-observateurs.js) : appelée tant que l'élément est dans la page, arrêtée ensuite, retirable
 *   2. en vrai (navigateur) : Thème ⇄ Menus trois fois, puis les Listes, sans une seule page gardée ; l'éditeur de diagrammes, le dessin
 *      vectoriel et la retouche ouverts et refermés quatre fois, sans fenêtre gardée
 * SANS_NAVIGATEUR=1 : la première partie seule */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), ROOT = path.join(__dirname, '..'); let ok = 0, ko = 0;
const t = async (nom, fn) => { try { await fn(); ok++; console.log('✓ ' + nom); } catch (e) { ko++; console.log('✗ ' + nom + '\n  ' + (e.stack || e)); } };
const MAX = 12000; // éléments de plus acceptés après six pages (une seule page gardée en laisserait ≈ 38 000)
(async () => {
    await t('LCNDA_PERF.tantQue : appelée si l’élément est là, retirée quand il n’existe plus, arrêtable, mêmes options', async () => {
        const src = fs.readFileSync(path.join(ROOT, 'assets/js/app-observateurs.js'), 'utf8'), refs = []; class Ref { constructor(v) { this.v = v; refs.push(this); } deref() { return this.v; } }
        const mk = () => { const L = []; return {L, addEventListener: (ty, f, o) => L.push([ty, f, o]), removeEventListener: (ty, f, o) => { const i = L.findIndex(x => x[0] === ty && x[1] === f && x[2] === o); if (i >= 0) L.splice(i, 1); }, dire(ty, e = {}) { L.slice().forEach(x => x[0] === ty && x[1](e)); }}; };
        class MO { observe() {} disconnect() {} takeRecords() { return []; } } class IO { observe() {} unobserve() {} disconnect() {} }
        const w = {MutationObserver: MO, IntersectionObserver: IO, WeakRef: Ref, Set, Map, WeakMap, WeakSet, Symbol, Promise, setTimeout, clearTimeout, requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame: clearTimeout, console}; w.window = w; w.document = Object.assign(mk(), {documentElement: {}, body: {}, readyState: 'complete', hidden: false}); Object.assign(w, mk());
        vm.runInNewContext(src, w); const on = w.LCNDA_PERF.tantQue; assert.equal(typeof on, 'function'); const cible = mk(), el = {isConnected: true}, vu = []; const n0 = refs.length;
        const off = on(el, cible, 'resize', e => vu.push(e.n), true); assert.equal(cible.L[0][2], true); cible.dire('resize', {n: 1}); el.isConnected = false; cible.dire('resize', {n: 2}); el.isConnected = true; cible.dire('resize', {n: 3}); assert.deepEqual(vu, [1, 3]);
        off(); assert.equal(cible.L.length, 0); on(el, cible, 'resize', () => vu.push('x')); assert.ok(refs.length > n0); refs.slice(-2).forEach(r => { r.v = undefined; }); cible.dire('resize'); assert.equal(cible.L.length, 0, 'l’écoute s’en va avec l’élément'); assert.deepEqual(vu, [1, 3]);
        on(null, cible, 'resize', () => vu.push('sans')); cible.dire('resize'); assert.equal(vu.pop(), 'sans');
    });
    if (process.env.SANS_NAVIGATEUR) return fin();
    const R = require('./robot-maladroit.js'), B = await R.start({base: 'famille', w: 1280, h: 900}), p = B.page;
    try {
        await B.quiet(2500); const cdp = await p.context().newCDPSession(p); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
        const nodes = async () => { for (let i = 0; i < 4; i++) { await cdp.send('HeapProfiler.collectGarbage'); await p.waitForTimeout(150); } return (await cdp.send('Performance.getMetrics')).metrics.find(x => x.name === 'Nodes').value; };
        const reglage = async tab => { await p.evaluate(x => { const A = window.LCNDA_APP; A.state.maintenanceTab = x; A.setModule('maintenance'); }, tab); await p.locator('#workspace .reg-a-tabs [data-reg-a-tab]').first().waitFor({state: 'attached', timeout: 60000}); /* (jamais waitForSelector ici : la poignée rendue garde la page) */ await p.waitForTimeout(3500); };
        const module = async m => { await p.evaluate(x => window.LCNDA_APP.setModule(x), m); await p.waitForTimeout(3000); };
        await t('Réglages : trois allers-retours Thème ⇄ Menus, aucune page gardée en mémoire', async () => {
            await reglage('look_theme'); await reglage('nav_menus'); await module('listes'); const a = await nodes(); // tout est chargé
            for (let i = 0; i < 3; i++) { await reglage('look_theme'); await reglage('nav_menus'); } await module('listes'); const b = await nodes(); assert.ok(b - a < MAX, `${b - a} éléments de plus après six pages`);
        });
        const fermer = async () => { for (let i = 0; i < 5; i++) { if (!await p.evaluate(() => document.querySelectorAll('dialog[open]').length)) return; await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.evaluate(() => { const l = [...document.querySelectorAll('dialog[open]')].pop(), b = l && [...l.querySelectorAll('button')].find(x => /^(Fermer|Partir) sans enregistrer/.test(x.textContent.trim())); if (b) b.click(); }); await p.waitForTimeout(300); } assert.fail('une fenêtre ne se ferme pas'); };
        const OUVRIR = {
            '📐 éditeur de diagrammes': () => { const D = window.LCNDA_EXT.diagramsInternals, m = D.TEMPLATES().find(x => x.kind === 'columns') || D.TEMPLATES()[0]; window.LCNDA_EXT.openDiagramEditor(null, {spec: D.presetSpec(m), name: 'Essai', onSave() {}}); },
            '✏ dessin vectoriel': () => { window.LCNDA_EXT.openVectorEditor({}); },
            '🖌 retouche': () => { const c = document.createElement('canvas'); c.width = 600; c.height = 400; c.getContext('2d').fillRect(0, 0, 600, 400); c.toBlob(b => window.LCNDA_EXT.sendTo('image', {blob: b}, {to: 'retouch', title: 'Essai'})); }};
        for (const [nom, ouvrir] of Object.entries(OUVRIR)) await t(`${nom} : ouvert et refermé quatre fois, aucune fenêtre gardée`, async () => {
            const un = async () => { await p.evaluate(ouvrir); await p.locator('dialog[open]').first().waitFor({state: 'attached', timeout: 60000}); await p.waitForTimeout(1200); await fermer(); };
            await un(); await un(); const a = await nodes(); for (let i = 0; i < 4; i++) await un(); const b = await nodes(); assert.ok(b - a < 400, `${b - a} éléments de plus après quatre ouvertures`);
        });
    } finally { await B.stop(); }
    fin();
})().catch(e => { console.error(e); process.exit(1); });
function fin() { console.log(`\n${ok} réussi(s), ${ko} raté(s)`); process.exit(ko ? 1 : 0); }
