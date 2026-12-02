'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 👆 Clics sur les éléments posés sur les cartes des diagrammes, dans l'aperçu de l'éditeur :
 *     node tests/test-cartes-clics.js            (CLICS_PORT=port)
 * Le cadrage à la souris (assets/js/heritage-diagram-cartes.js, afterDraw) ne doit pas avaler les clics :
 * pour chaque sorte de carte qui a des éléments cliquables (points, liens, communes, étapes…), avec une vraie souris :
 *  1. un clic sur un élément → son action (fenêtre de détail, étape suivante, personnes derrière un point) ;
 *  2. un glisser qui part de ce même élément → la carte bouge (« Mon cadrage » enregistré) et aucun clic n'est déclenché ;
 *  3. la molette zoome toujours ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
let chromium = null;
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch (_) { chromium = null; } }
const phpPath = findPhp([devBundledPhp()]);

/** [sorte, élément cliquable, ce que fait le clic] — « dialog:sel » : une fenêtre s'ouvre ; « step » : l'étape change ; « people » : les personnes du point */
const CASES = [
    ['researchmap', '.cpr-c', 'dialog:.cpr-dialog'],
    ['trademap', '[data-cq-i]', 'dialog:.cq-detail'],
    ['mirrormap', '[data-cq-i]', 'dialog:.cq-detail'],
    ['lifearea', '[data-cq-i]', 'dialog:.cq-detail'],
    ['linkmap', '.cq-link[data-cq-i]', 'dialog:.cq-detail'],
    ['crisismap', '[data-cq-i]', 'dialog:.cq-detail'],
    ['storymap', '[data-c2-step]', 'step'], // la carte qui raconte ne se cadre pas à la souris : le clic seulement
    ['dotmap', '[data-c2-pids]', 'people'],
    ['surnamemap', '[data-c2-pids]', 'people'],
    ['firstnamemap', '[data-c2-pids]', 'people'],
    ['voronoimap', '[data-c2-pids]', 'people'],
    ['travelmap', '[data-c2-pids]', 'people'],
    ['burialmap', '[data-c2-pids]', 'people'],
];

(async () => {
    if (!chromium || !phpPath) { console.log('— Playwright ou PHP absent : essai sauté'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-clics-'));
    fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    // une petite base : Jean MAZAUD, Marie LACOMBE, Paul DURAND (aucun vivant)
    const SEED = String.raw`<?php
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
foreach ([['Jean','MAZAUD','male'],['Marie','LACOMBE','female'],['Paul','DURAND','male']] as $x) $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute($x);
echo 'ok';`;
    const seedFile = path.join(tmp, 'seed.php'); fs.writeFileSync(seedFile, SEED);
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), seedFile], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = Number(process.env.CLICS_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    try {
        const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramRender, null, { timeout: 20000 });
        await p.waitForTimeout(500);
        // les « actions » vues de la page : fenêtres ouvertes (hors éditeur), étapes, messages, clics arrivés au document sur un élément cliquable
        await p.evaluate(() => {
            window.__acts = { step: 0, toast: 0, docClicks: 0, people: 0 }; window.__toasts = [];
            document.addEventListener('c2-step', () => { window.__acts.step++; }, true);
            const A = window.LCNDA_APP, toast0 = A.toast; A.toast = function (...a) { if (!/^🛟/.test(String(a[0]))) { window.__acts.toast++; window.__toasts.push(String(a[0])); } return toast0?.apply(this, a); };
            document.addEventListener('click', e => { if (window.__sel && e.target.closest?.(window.__sel)) window.__acts.docClicks++; });
            // l'appui : son n° de pointeur, et s'il a été « empêché » (un élément cliquable garde son clic et son focus)
            document.addEventListener('pointerdown', e => { window.__down = { id: e.pointerId, prevented: e.defaultPrevented }; });
        });
        // les personnes derrière un point : demandées au serveur (cartes_plus / diagram_cartes2, what=people)
        p.on('request', q => { if (/[?&]what=people\b/.test(q.url())) p.evaluate(() => { window.__acts.people++; }).catch(() => {}); });
        const reset = sel => p.evaluate(s => { window.__sel = s; window.__toasts = []; Object.keys(window.__acts).forEach(k => { window.__acts[k] = 0; });
            document.querySelectorAll('dialog[open]:not(.h-dg-dlg)').forEach(d => { d.close(); d.remove(); }); }, sel);
        const acts = () => p.evaluate(() => ({ ...window.__acts, dialogs: document.querySelectorAll('dialog[open]:not(.h-dg-dlg)').length }));
        const view = () => p.evaluate(() => String(document.querySelector('[data-dg-preview]')?._dgmApi?.spec?.()?.o?.view || ''));
        /** un point d'un élément cliquable visible, bien sous la souris (pas caché par un autre) : le centre de ses formes, le milieu d'un trait */
        const target = sel => p.evaluate(s => {
            const prev = document.querySelector('[data-dg-preview]');
            for (const el of prev.querySelectorAll(`[data-geo-map] ${s}`)) {
                el.scrollIntoView({ block: 'center', inline: 'center' });
                const pts = [];
                for (const sh of [el, ...el.querySelectorAll('path,circle,ellipse,rect,polygon,line,text')]) {
                    const r = sh.getBoundingClientRect(); if (r.width + r.height < 2) continue; pts.push([r.left + r.width / 2, r.top + r.height / 2]);
                    if (sh.getTotalLength && sh.getScreenCTM) { try { const L = sh.getTotalLength(), m = sh.getScreenCTM(); for (const f of [.5, .3, .7]) { const q = sh.getPointAtLength(L * f); pts.push([m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]); } } catch (_) {} }
                }
                for (const [x, y] of pts) { const hit = document.elementFromPoint(x, y); if (hit && hit.closest(s) === el && x > 90 && y > 90 && x < innerWidth - 90 && y < innerHeight - 90) return { x, y }; }
            }
            return null;
        }, sel);

        for (const [kind, sel, expect] of CASES) {
            await t(`${kind} : un clic sur « ${sel} » fait son action, un glisser qui part de là déplace la carte sans rien ouvrir`, async () => {
                await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
                await p.evaluate(k => { window.LCNDA_EXT.openDiagramEditor(null, { kind: k }); }, kind);
                await p.waitForSelector(`dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map] ${sel}`, { timeout: 15000 });
                await p.waitForTimeout(500);
                // 1. le clic
                await reset(sel);
                let at = await target(sel); assert.ok(at, `${kind} : un « ${sel} » visible sur la carte`);
                await p.mouse.click(at.x, at.y);
                if (expect.startsWith('dialog:')) await p.waitForSelector(`dialog[open]:not(.h-dg-dlg) ${expect.slice(7)}`, { timeout: 5000 });
                else await p.waitForFunction(k => k === 'step' ? window.__acts.step > 0 : (window.__acts.toast + window.__acts.people + document.querySelectorAll('dialog[open]:not(.h-dg-dlg)').length) > 0, expect, { timeout: 5000 });
                const a1 = await acts();
                if (expect !== 'people') assert.equal(a1.docClicks, 1, `${kind} : le clic arrive au document`);
                else { await p.waitForTimeout(300); const a1b = await acts(); assert.equal(a1b.people + a1b.toast, 1, `${kind} : une seule action par clic`); }
                if (kind === 'storymap') { assert.equal(a1.step, 1, 'une seule étape'); return; }
                // 2. le glisser, depuis le même genre d'élément
                await reset(sel); await p.waitForTimeout(200);
                at = await target(sel); assert.ok(at, `${kind} : un « ${sel} » visible avant le glisser`);
                const v0 = await view();
                await p.mouse.move(at.x, at.y); await p.mouse.down();
                // tant que la souris n'a pas bougé de plus de 3 px : pas de capture du pointeur (sinon le clic n'arrive pas à l'élément, selon le navigateur)
                await p.mouse.move(at.x - 1, at.y - 1);
                const st0 = await p.evaluate(() => ({ cap: document.querySelector('[data-dg-preview]').hasPointerCapture(window.__down.id), prevented: window.__down.prevented }));
                assert.deepEqual(st0, { cap: false, prevented: false }, `${kind} : appui sur un élément cliquable, sans capture ni « preventDefault »`);
                await p.mouse.move(at.x - 30, at.y - 20, { steps: 3 });
                assert.equal(await p.evaluate(() => document.querySelector('[data-dg-preview]').hasPointerCapture(window.__down.id)), true, `${kind} : le glisser capture le pointeur`); await p.mouse.move(at.x - 70, at.y - 45, { steps: 4 });
                const tr = await p.$eval('[data-dg-preview]', e => [...e.querySelectorAll('[data-geo-map]')].map(m => m.style.transform || '-').join(' | '));
                const m = tr.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/);
                assert.ok(m && Math.abs(Number(m[1]) + 70) < 1 && Math.abs(Number(m[2]) + 45) < 1, `${kind} : la carte suit la souris (${tr})`);
                await p.mouse.up(); await p.waitForTimeout(700);
                const v1 = await view();
                assert.ok(v1 && v1 !== v0, `${kind} : la carte a bougé (${v0} → ${v1})`);
                const a2 = await acts();
                assert.deepEqual(a2, { step: 0, toast: 0, docClicks: 0, people: 0, dialogs: 0 }, `${kind} : aucun clic après un glisser ` + await p.evaluate(() => window.__toasts.join(' / ')));
            });
        }
        await t('la molette zoome toujours (carte des métiers)', async () => {
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
            await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, { kind: 'trademap' }); });
            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', { timeout: 15000 });
            const v0 = await view();
            const box = await (await p.$('[data-dg-preview] [data-geo-hit]')).boundingBox();
            await p.mouse.move(box.x + box.width * .5, box.y + Math.min(box.height * .5, 300)); await p.mouse.wheel(0, -300); await p.waitForTimeout(800);
            const v1 = await view(); assert.ok(v1 && v1 !== v0, `zoom : ${v0} → ${v1}`);
        });
        await t('aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
    }
    console.log(failed ? `✗ ${failed} échec(s)` : '✓ clics et glisser sur les cartes : tout est bon');
    process.exit(failed ? 1 : 0);
})();
