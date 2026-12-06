'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🌳 Graphiques : arbres de 1 à 100 générations (tâche 77, côté page : assets/js/app-graphiques.js).
 *     node tests/test-arbres-graphiques-100.js
 * Un vrai « php -S » sur une base neuve (une lignée fictive MAZAUD / LACOMBE de 110 générations, chaque épouse DURAND avec ses
 * parents et grands-parents VALOMBRE), puis un navigateur (Playwright ; sinon sauté) :
 *  1. Générations : le champ − [ n ] + va jusqu'à 100 (gardé dans state.graphDepth), ↑ ↓ aussi ; message au-delà de 20 ;
 *  2. ascendants, descendants et sablier à 100 : le dessin se termine, aucune erreur, « 🪶 aperçu allégé » tout seul ;
 *     au-delà du nombre de cases réglé, l'arbre est coupé avec un message ; la fenêtre « 🪶 Aperçu allégé » ;
 *  3. éventail à 100 : borné à 10 générations, avec un message qui propose une autre forme ;
 *  4. « Sans source » : le dessin du design (genealogie-tree-design, ou LCNDA_EXT.treeDesign) sur les cases de l'arbre,
 *     du diagramme carré et de l'éventail ; le trait du design sur l'éventail ; la légende ;
 *  5. un ancêtre déjà dessiné ({repeat_of}) : une case « ↪ voir plus haut : Nom », jamais un numéro ;
 *  6. 390 px : rien ne déborde ; aucun sélecteur de couleur du navigateur (règle C2).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-arbres-100-'));
const dir = path.join(tmp, 'a');
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
const GENS = 110, GENS_TOP = GENS;
{
    // personne 1 = la plus jeune ; le père de i est i+1 (… jusqu'à 110) ; chaque épouse a ses parents et grands-parents paternels
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->beginTransaction();
$ins = $p->prepare('INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)');
$G = ${GENS};
for ($i = 1; $i <= $G; $i++) $ins->execute([$i === 1 ? 'Jeanne' : 'Pierre '.$i, $i % 2 ? 'MAZAUD' : 'LACOMBE', $i === 1 ? 'female' : 'male']);
$fam = $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
$kid = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,0)');
$mk = function ($f, $l, $g) use ($ins, $p) { $ins->execute([$f, $l, $g]); return (int) $p->lastInsertId(); };
for ($i = 1; $i < $G; $i++) {
    $wife = $mk('Rose '.$i, 'DURAND', 'female');
    $fam->execute([$i + 1, $wife]); $kid->execute([(int) $p->lastInsertId(), $i]);
    $wf = $mk('Louis '.$i, 'DURAND', 'male'); $wm = $mk('Anne '.$i, 'VALOMBRE', 'female');
    $fam->execute([$wf, $wm]); $kid->execute([(int) $p->lastInsertId(), $wife]);
    $wff = $mk('Jean '.$i, 'DURAND', 'male'); $wfm = $mk('Marie '.$i, 'VALOMBRE', 'female');
    $fam->execute([$wff, $wfm]); $kid->execute([(int) $p->lastInsertId(), $wf]);
}
$p->exec("INSERT INTO sources(title) VALUES('Registre paroissial')");
$sl = $p->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id) VALUES('person',?,1)");
for ($i = 1; $i <= $G; $i += 2) $sl->execute([$i]); // les MAZAUD (impairs) ont une source, les LACOMBE non
$p->commit(); $p = null;
require 'lib/bootstrap.php'; db(); echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env: envFor(dir) });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
}
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const DESIGN = { name: 'Essai 77', ns: { on: true, style: 'hatch', color: '#2f9e44', opacity: 60, text: 'à sourcer', width: 3, legend: true, crit: { person: true, event: true, family: false, media: false, census: false, need: 'any', livingSkip: false } },
    border: { width: 3, style: 'dashed', color: '#1c7ed6' } };

(async () => {
    let failed = 0;
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, test sauté'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0); }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await pw.chromium.launch();
    let ctx, p;
    const errors = [];
    try {
        ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
        p = await ctx.newPage();
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_PARTS?.renderGraph, null, { timeout: 30000 });
        const open = (extra) => p.evaluate(async extra => {
            const A = window.LCNDA_APP; Object.assign(A.state, { graphTab: 'types', currentPersonId: 1 }, extra);
            if (A.state.module === 'graphiques') await window.LCNDA_PARTS.renderGraph(); else await A.setModule('graphiques');
        }, extra);
        const ready = async () => { await p.waitForSelector('#workspace .tree-stage', { timeout: 30000 }); await p.waitForTimeout(400); };
        const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
        const noIds = async () => { const txt = await p.evaluate(() => document.getElementById('workspace').innerText); assert.doesNotMatch(txt, /#\s?\d+|Personne #/, 'jamais « # 123 »'); };

        await t('Générations : le champ va jusqu’à 100, gardé ; message au-delà de 20 ; ↑ ↓', async () => {
            await open({ graphMode: 'ancestors', graphDepth: 4 }); await ready();
            await p.waitForSelector('.gp-depth .h-gens-n', { timeout: 10000 });
            assert.equal(await p.$eval('.gp-depth .h-gens-n', i => i.max), '100');
            await p.fill('.gp-depth .h-gens-n', '100'); await p.press('.gp-depth .h-gens-n', 'Enter');
            await p.waitForFunction(() => window.LCNDA_APP.state.graphDepth === 100 && document.querySelector('.gp-gens-note'), null, { timeout: 30000 });
            await ready();
            assert.equal(await p.$eval('#graph-depth', s => s.value), '100');
            assert.match(await p.textContent('.gp-gens-note'), /100 générations/);
            await p.evaluate(() => document.activeElement?.blur());
            await p.keyboard.press('ArrowDown'); await p.waitForFunction(() => window.LCNDA_APP.state.graphDepth === 99, null, { timeout: 15000 });
            await p.keyboard.press('ArrowUp'); await p.waitForFunction(() => window.LCNDA_APP.state.graphDepth === 100, null, { timeout: 15000 });
            await ready(); noError();
        });

        await t('ascendants à 100 : dessiné, aperçu allégé tout seul, aucune erreur', async () => {
            const t0 = Date.now(); await open({ graphMode: 'ancestors', graphDepth: 100 }); await ready();
            const r = await p.evaluate(() => ({ lite: !!document.querySelector('#workspace .tree-stage.gp-lite'), cards: document.querySelectorAll('#workspace .tree-card[data-tree-person]').length,
                av: document.querySelectorAll('#workspace .tree-card .lc-av, #workspace .tree-card img').length, plus: document.querySelectorAll('#workspace [data-tree-add-parent]').length, liteBtn: document.querySelector('#gp-lite')?.getAttribute('aria-pressed') }));
            assert.ok(r.lite, 'aperçu allégé'); assert.equal(r.liteBtn, 'true');
            assert.ok(r.cards > 60, 'des cases : ' + r.cards); assert.equal(r.plus, 0, 'pas de « ＋ ? » en aperçu allégé');
            assert.ok(Date.now() - t0 < 25000, 'dessiné en moins de 25 s');
            noError(); await noIds();
        });

        await t('trop de cases : l’arbre est coupé avec un message ; la fenêtre « 🪶 Aperçu allégé »', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-tree-lite', JSON.stringify({ mode: 'auto', from: 20, max: 100 })));
            await open({ graphMode: 'ancestors', graphDepth: 100 }); await ready();
            assert.match(await p.textContent('.gp-cut-note'), /Arbre coupé à 100 cases/);
            assert.ok(await p.evaluate(() => document.querySelectorAll('#workspace .tree-stage [data-tree-person]').length) <= 130, 'au plus ~100 cases');
            assert.ok(await p.$('#workspace .tree-continuation.gp-cut'), 'la coupe se voit');
            await p.click('#gp-lite'); await p.waitForSelector('#gp-lite-dlg[open]');
            assert.equal(await p.$$eval('#gp-lite-dlg input[type="color"], .graph-layout input[type="color"]', x => x.length), 0, 'aucun sélecteur de couleur du navigateur (C2)');
            assert.ok(await p.$('#gp-lite-dlg .ui-presets'), '💾 Réglages enregistrés');
            await p.check('#gp-lite-dlg input[value="never"]');
            await p.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-tree-lite') || '{}').mode === 'never');
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /Annuler/.test(x.textContent)), null, { timeout: 8000 });
            await p.click('#gp-lite-dlg .modal-actions [data-x]');
            await ready();
            assert.equal(await p.$('#workspace .tree-stage.gp-lite'), null, '« Jamais » : aperçu complet');
            await p.evaluate(() => localStorage.removeItem('genealogie-tree-lite'));
            noError();
        });

        await t('descendants et sablier à 100 : dessinés, aucune erreur', async () => {
            await open({ graphMode: 'descendants', graphDepth: 100, currentPersonId: GENS_TOP }); await ready();
            assert.ok(await p.evaluate(() => document.querySelectorAll('#workspace .tree-card[data-tree-person]').length) > 15);
            await open({ graphMode: 'hourglass', graphDepth: 100, currentPersonId: 50 }); await ready();
            assert.ok(await p.$('#workspace .hourglass-grid .tree-card[data-tree-person="50"]'));
            noError(); await noIds();
        });

        await t('éventail à 100 : borné à 10 générations, message et autre forme proposée', async () => {
            await open({ graphMode: 'fan', graphDepth: 100, currentPersonId: 1 }); await ready();
            assert.match(await p.textContent('.gp-cap-note'), /s’arrête à 10 générations/);
            const rings = await p.$$eval('#workspace path.fan-wedge[data-tree-person]', x => x.length);
            assert.ok(rings > 10 && rings < 2 ** 11, 'parts : ' + rings);
            await p.click('.gp-cap-note [data-gp-layout="ancestors"]');
            await p.waitForFunction(() => window.LCNDA_APP.state.graphMode === 'ancestors'); await ready();
            noError();
        });

        // un seul interrupteur : 🧷 Repères = « Sans source » ; le design (même avec l'ancien ns.on: true) dit seulement comment c'est dessiné
        const nsState = () => p.evaluate(() => ({ gp: document.querySelectorAll('#workspace .gp-ns').length, td: document.querySelectorAll('#workspace .td-ns').length, legend: document.querySelector('#workspace [data-gp-legend]')?.textContent || '',
            marks: localStorage.getItem('genealogie-graph-marks'), sel: document.querySelector('#gp-marks')?.value }));
        await t('« Sans source » : rien par défaut (profil neuf, même un design d’avant avec ns.on), 🧷 Repères l’allume et l’éteint, gardé au rechargement', async () => {
            await p.evaluate(() => { localStorage.removeItem('genealogie-graph-marks'); localStorage.removeItem('genealogie-tree-design'); });
            await open({ graphMode: 'ancestors', graphDepth: 6, currentPersonId: 1 }); await ready();
            await p.waitForFunction(() => document.querySelector('#gp-marks')?.dataset.filled, null, { timeout: 15000 }); await p.waitForTimeout(300);
            let s = await nsState();
            assert.equal(s.gp + s.td, 0, 'profil neuf : aucune case marquée'); assert.equal(s.legend, '', 'profil neuf : pas de légende « Sans source »'); assert.equal(s.sel, '', 'Repères : Aucun');
            assert.equal(await p.evaluate(() => window.LCNDA_EXT?.treeDesign ? window.LCNDA_EXT.treeDesign.current().ns.on : false), false);
            // un design enregistré avant ce correctif (ns.on: true, légende) : toujours rien tant que Repères = Aucun
            await p.evaluate(d => { const T = window.LCNDA_EXT?.treeDesign; localStorage.setItem('genealogie-tree-design', JSON.stringify(T?.clean ? { ...T.current(), ...d, ns: { ...T.current().ns, ...d.ns }, border: { ...T.current().border, ...d.border } } : d)); }, DESIGN);
            await open({ graphMode: 'ancestors', graphDepth: 6, currentPersonId: 1 }); await ready(); await p.waitForTimeout(300);
            s = await nsState(); assert.equal(s.gp + s.td, 0, 'design d’avant : aucune case marquée'); assert.equal(s.legend, '', 'design d’avant : pas de légende');
            // Repères = Sans source : les cases et la légende
            await p.selectOption('#gp-marks', 'nosource');
            await p.waitForFunction(() => document.querySelectorAll('#workspace .tree-card.gp-ns').length > 0 && document.querySelector('#workspace [data-gp-legend]'), null, { timeout: 15000 });
            s = await nsState(); assert.ok(s.gp > 0); assert.match(s.legend, /Sans source/); assert.equal(s.marks, '"nosource"');
            assert.equal(await p.evaluate(() => window.LCNDA_EXT?.treeDesign ? window.LCNDA_EXT.treeDesign.current().ns.on : true), true, 'le design lit le même réglage');
            // gardé au rechargement
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_PARTS?.renderGraph, null, { timeout: 30000 });
            await open({ graphMode: 'ancestors', graphDepth: 6, currentPersonId: 1 }); await ready();
            await p.waitForFunction(() => document.querySelectorAll('#workspace .tree-card.gp-ns').length > 0 && document.querySelector('#workspace [data-gp-legend]'), null, { timeout: 15000 });
            s = await nsState(); assert.equal(s.sel, 'nosource', 'Repères retrouvé après rechargement'); assert.match(s.legend, /Sans source/);
            // retour à Aucun : plus rien, ni case ni légende (ni la classe du design)
            await p.selectOption('#gp-marks', '');
            await p.waitForFunction(() => !document.querySelector('#workspace .gp-ns, #workspace .td-ns, #workspace [data-gp-legend]'), null, { timeout: 15000 }); await ready();
            s = await nsState(); assert.equal(s.gp + s.td, 0); assert.equal(s.legend, ''); assert.equal(s.marks, '""');
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_PARTS?.renderGraph, null, { timeout: 30000 });
            await open({ graphMode: 'ancestors', graphDepth: 6, currentPersonId: 1 }); await ready(); await p.waitForTimeout(300);
            s = await nsState(); assert.equal(s.gp + s.td, 0, 'Aucun gardé au rechargement'); assert.equal(s.legend, '');
            noError();
        });

        await t('« Sans source » : le dessin du design sur l’arbre, le diagramme carré et l’éventail ; légende ; trait de l’éventail', async () => {
            // le design en cours (le moteur 🎨 le relit dans le stockage ; sans lui, la page le lit aussi là) ; montré par 🧷 Repères
            await p.evaluate(d => { const T = window.LCNDA_EXT?.treeDesign; localStorage.setItem('genealogie-tree-design', JSON.stringify(T?.clean ? { ...T.current(), ...d, ns: { ...T.current().ns, ...d.ns }, border: { ...T.current().border, ...d.border } } : d)); localStorage.setItem('genealogie-graph-marks', '"nosource"'); }, DESIGN);
            await p.waitForTimeout(500);
            await open({ graphMode: 'ancestors', graphDepth: 6, currentPersonId: 1 }); await ready();
            await p.waitForFunction(() => document.querySelectorAll('#workspace .gp-ns').length > 0, null, { timeout: 15000 });
            const r = await p.evaluate(() => {
                const c = document.querySelector('#workspace .tree-card.gp-ns'), cs = getComputedStyle(c);
                return { cls: c.className, bg: cs.backgroundImage, outline: cs.outlineStyle, one: !!document.querySelector('#workspace .tree-card.gp-ns[data-tree-person="1"]'), two: !!document.querySelector('#workspace .tree-card.gp-ns[data-tree-person="2"]'), legend: document.querySelector('[data-gp-legend]')?.textContent || '' };
            });
            {
                assert.match(r.cls, /gp-ns-hatch/, r.cls); assert.match(r.bg, /repeating-linear-gradient/, 'hachures'); assert.notEqual(r.outline, 'solid', 'pas le contour rose d’avant');
                assert.match(r.legend, /Sans source/);
            }
            assert.ok(!r.one && r.two, 'Jeanne MAZAUD est sourcée, Pierre 2 LACOMBE non');
            // le design s'applique à toutes les cases (arbre, sablier, diagramme carré, renvoi), pas seulement à l'arbre
            const td = await p.evaluate(() => !!window.LCNDA_EXT?.treeDesign?.cardClass);
            const designed = sel => p.evaluate(s => { const c = document.querySelector(s); return !!c && /\btd-/.test(c.className) && !!c.getAttribute('style'); }, sel);
            if (td) assert.ok(await designed('#workspace .tree-card[data-tree-person="2"]'), 'arbre : classes et style du design');
            await open({ graphMode: 'square', graphDepth: 6 }); await ready();
            await p.waitForFunction(() => document.querySelectorAll('#workspace .diagram-person.gp-ns').length > 0, null, { timeout: 15000 });
            if (td) assert.ok(await designed('#workspace .diagram-person[data-tree-person="2"]'), 'diagramme carré : classes et style du design');
            await open({ graphMode: 'hourglass', graphDepth: 4, currentPersonId: 2 }); await ready();
            await p.waitForFunction(() => document.querySelectorAll('#workspace .hourglass-grid .tree-card.gp-ns').length > 0, null, { timeout: 15000 });
            if (td) assert.ok(await designed('#workspace .hourglass-grid .tree-card[data-tree-person="2"]'), 'sablier : classes et style du design');
            await open({ graphMode: 'fan', graphDepth: 6 }); await ready();
            await p.waitForFunction(() => document.querySelectorAll('#workspace path.fan-wedge.gp-ns').length > 0, null, { timeout: 15000 });
            assert.equal(await p.$eval('#workspace path.fan-wedge', e => e.getAttribute('stroke-dasharray')), '6 3', 'le trait du design (tirets) sur les parts');
            noError();
        });

        await t('implexe : « ↪ voir plus haut : Nom » (une case de renvoi, jamais un numéro)', async () => {
            await p.route(/action=tree\b/, async route => {
                const res = await route.fetch(); const j = await res.json();
                if (j.tree?.children?.[0]) (j.tree.children[0].children ||= []).push({ repeat_of: j.tree.person.id });
                await route.fulfill({ response: res, json: j });
            });
            for (const mode of ['ancestors', 'square', 'fan']) {
                await open({ graphMode: mode, graphDepth: 4, currentPersonId: 1 }); await ready();
                if (mode === 'fan') { assert.ok(await p.$('#workspace path.fan-repeat[data-tree-person="1"]'), 'part de renvoi'); continue; }
                const txt = await p.$eval('#workspace .tree-card-repeat', e => e.textContent);
                assert.match(txt, /voir plus haut/); assert.match(txt, /Jeanne MAZAUD/); assert.doesNotMatch(txt, /#|\d{2,}/);
            }
            await p.unroute(/action=tree\b/);
            noError(); await noIds();
        });

        await t('390 px : rien ne déborde (ascendants à 100, éventail)', async () => {
            await p.setViewportSize({ width: 390, height: 800 });
            for (const mode of ['ancestors', 'fan']) {
                await open({ graphMode: mode, graphDepth: 100, currentPersonId: 1 }); await ready();
                const o = await p.evaluate(() => {
                    const W = document.documentElement.clientWidth, bad = [...document.querySelectorAll('.gp-notes, .gp-notes *, .graph-layout > .tool-strip, .gp-legend')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1; }).map(e => e.className || e.tagName);
                    return { doc: document.documentElement.scrollWidth - W, bad };
                });
                assert.ok(o.doc <= 0, mode + ' : la page déborde de ' + o.doc + ' px');
                assert.deepEqual(o.bad, [], mode + ' : ' + o.bad.join(', '));
            }
            noError();
        });
    } finally {
        await browser.close().catch(() => {});
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
