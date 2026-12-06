'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🪄 Créer son trésor (assets/js/heritage-tresors-mes.js, heritage-tresors-mes-atelier.js, tresors-mes.css, lib/tresors_mes.php) :
 *   node tests/test-tresors-creer-mon.js
 * Arbre d'essai : tests/tresors-creer-mon-seed.php (MAZAUD, LACOMBE, DURAND, VALOMBRE ; Léa MAZAUD et ses parents vivants,
 * Catherine VALOMBRE confidentielle).
 *  - l'accueil : « ＋ Créer un trésor » à côté de ⚙️ Réglages, la carte, le dossier « 🪄 Mes trésors » en premier, l'étiquette « À MOI » ;
 *  - « Par quoi commencer ? » : trésor vierge d'abord, recettes, trésors de l'app (« tout se change » / « en partie »), recherche ;
 *  - l'atelier : un morceau de chaque famille, données et filtres, {mots} remplacés (et accordés), ↑ ↓ ⧉ 🗑 + ↶, design appliqué ;
 *  - depuis un trésor de l'app : refait en morceaux (Ce jour-là) ou « tel quel » (un seul morceau) ; l'original ne bouge pas ;
 *  - enregistré → versions → « ↺ Revenir » ; fichier .lcnda-tresor.json (la forme, aucune fiche) → importé ;
 *  - widget du tableau de bord, bloc de la fiche ; impression ; consultation (rien ne se change, ni vivant ni confidentiel) ;
 *  - 390 px en clair et en sombre (rien ne déborde) ; aucune erreur dans la console.
 * TMC_SHOTS=dossier : des captures (atelier, « Par quoi commencer ? », Mes trésors, téléphone).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-mes-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
let failed = 0, count = 0, srv = null;
const T0 = Date.now(); const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { try { srv?.kill(); } catch (_) {} try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`\n${count} réussi(s), ${failed} échec(s)`); process.exitCode = failed ? 1 : 0; };

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-creer-mon-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
        let page = null;
        const newPage = async () => { // une page neuve (la consultation part d'une page neuve : moins de mémoire après tout l'atelier)
            if (page) await page.close().catch(() => {});
            page = await ctx.newPage();
            page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
            page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        };
        await newPage();
        const boot = async () => { await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorMes && window.LCNDA_EXT.tresorMesAtelier && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 }); };
        await boot();
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const hub = async () => { await page.evaluate(() => window.LCNDA_APP.setModule('tresors')); await page.waitForSelector('#workspace [data-tr-create]', { timeout: 15000 }); await page.waitForTimeout(300); };
        const S = () => page.evaluate(() => { const s = window.LCNDA_EXT.tresorMesAtelier.state(); return s && JSON.parse(JSON.stringify({ item: s.item, sel: s.sel })); });
        const pieces = async () => (await S()).item.data.pieces;
        const flush = () => page.evaluate(() => window.LCNDA_EXT.tresorMesAtelier.flush());
        const idle = () => page.waitForTimeout(450);
        const preview = () => page.$eval('[data-tm-preview]', el => el.innerText);
        const overflow = () => page.evaluate(() => { const W = document.documentElement.clientWidth, out = [];
            document.querySelectorAll('#workspace *, dialog[open] *').forEach(e => { if (e.closest('svg') || e.closest('.tm-outpage') || e.closest('.tm-scroll, .tm-embed, .tm-tree, .tm-start-grid, .tm-hist')) return; const dt = e.closest('details'); if (dt && !dt.open && !e.closest('summary')) return; const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1) out.push(`${e.tagName}.${String(e.className || '').slice(0, 40)} ${Math.round(b.right)}`); });
            return { scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, over: out.slice(0, 6) }; });
        const SHOTS = process.env.TMC_SHOTS || '';
        const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
        let mineId = 0;

        await t('① accueil : « ＋ Créer un trésor » à côté de ⚙️ Réglages, la carte « ＋ Créer un trésor », rien à moi encore', async () => {
            await hub();
            const h = await page.evaluate(() => { const b = document.querySelector('#workspace button[data-tr-create]'); const row = b.parentElement;
                return { btn: b.textContent.trim(), nextToSettings: [...row.querySelectorAll('button, a, summary')].some(x => /Réglages/.test(x.textContent)), card: !!document.querySelector('#workspace .h-tr-create[data-tr-create]')?.getClientRects().length, tag: document.querySelectorAll('#workspace .h-tr-mine-tag').length }; });
            assert.match(h.btn, /Créer un trésor/); assert.ok(h.nextToSettings, 'à côté de ⚙️ Réglages'); assert.ok(h.card, 'la carte « ＋ Créer un trésor » se voit'); assert.equal(h.tag, 0);
        });

        await t('② « Par quoi commencer ? » : trésor vierge d’abord, recettes, trésors de l’app étiquetés, recherche ; « Trésor vierge » ouvre l’atelier', async () => {
            await page.click('#workspace button[data-tr-create]');
            await page.waitForSelector('dialog[open] .tm-startdlg');
            const d = await page.evaluate(() => { const g = [...document.querySelectorAll('dialog[open] [data-tm-start]')];
                return { first: g[0].dataset.tmStart, recipes: g.filter(b => b.dataset.tmStart.startsWith('recipe:')).map(b => b.querySelector('b').textContent),
                    full: document.querySelectorAll('dialog[open] [data-tm-start] .tm-badge.is-full').length, part: document.querySelectorAll('dialog[open] [data-tm-start] .tm-badge.is-part').length,
                    cats: [...document.querySelectorAll('dialog[open] [data-tm-scat]')].map(b => b.textContent.trim()).slice(0, 3), submit: document.querySelector('dialog[open] [type=submit]').textContent }; });
            assert.equal(d.first, 'blank'); assert.deepEqual(d.recipes, ['Portrait d’un ancêtre', 'Notre village', 'Une année dans la famille', 'Pour une fête']);
            assert.ok(d.full >= 5 && d.part >= 20, JSON.stringify(d)); assert.deepEqual(d.cats, ['Tout', '⭐ Mes trésors', '🧾 Recettes toutes prêtes']); assert.match(d.submit, /Commencer avec « Trésor vierge » →/);
            await shot('2-commencer');
            await page.fill('dialog[open] [data-tm-sfind]', 'portrait ancetre');
            const vis = await page.$$eval('dialog[open] [data-tm-start]:not([hidden])', l => l.map(b => b.dataset.tmStart));
            assert.ok(vis.includes('blank') && vis.includes('recipe:portrait'), vis.join());
            await page.fill('dialog[open] [data-tm-sfind]', '');
            await page.click('dialog[open] [data-tm-start="blank"]');
            await page.click('dialog[open] [type=submit]');
            await page.waitForSelector('[data-tm-at] [data-tm-preview] .tm-blk', { timeout: 15000 });
            mineId = (await S()).item.id; assert.ok(mineId > 0);
            assert.equal((await pieces()).length, 1); // le grand titre
        });

        await t('③ atelier : trois parties, barre app-barres ; un morceau de chaque famille se pose et se dessine', async () => {
            const parts = await page.evaluate(() => ({ lib: !!document.querySelector('[data-tm-pane=lib] [data-tm-add]'), prev: !!document.querySelector('[data-tm-pane=prev] [data-tm-canvas]'), set: !!document.querySelector('[data-tm-pane=set] [data-tm-rtab]'), bar: document.querySelector('.tm-top[data-bar-key="tresors-atelier"]')?.querySelectorAll('[data-bar-item]').length || 0,
                fams: [...document.querySelectorAll('[data-tm-libbody] [data-tm-fam] > summary')].map(h => h.textContent.trim()) }));
            assert.ok(parts.lib && parts.prev && parts.set && parts.bar >= 7, JSON.stringify(parts));
            assert.ok(parts.fams.length >= 9, parts.fams.join(' | '));
            for (const k of ['text', 'people', 'events', 'timeline', 'map', 'counter', 'chart', 'gallery', 'quiz', 'riddle', 'sep', 'cols', 'person']) {
                await page.click(`[data-tm-libbody] [data-tm-add="${k}"]`); await idle();
            }
            const ps = await pieces();
            assert.equal(ps.length, 13, ps.map(p => p.kind).join()); // la carte de personne est posée dans les colonnes (le morceau choisi)
            assert.deepEqual(ps.find(p => p.kind === 'cols').children.map(c => c.kind), ['person']);
            await page.click('[data-tm-addzone]'); await idle(); await shot('3-atelier');
            await page.waitForFunction(() => !document.querySelector('[data-tm-preview] .tm-async:empty'), null, { timeout: 10000 }).catch(() => {});
            const txt = await preview();
            assert.doesNotMatch(txt, /n’a pas pu se dessiner/);
            assert.doesNotMatch(txt, /Personne #\d+/);
        });

        await t('③ données : qui, filtre « né(e) à », ordre et nombre ; « Ce qu’on montre » en cartes', async () => {
            const pid = (await pieces()).find(p => p.kind === 'people').id;
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${pid}"] .tm-h`);
            await page.waitForSelector('[data-tm-setbody] [data-tm-addfilter]');
            await page.selectOption('[data-tm-setbody] select[data-tm-src="who"]', 'all'); await idle();
            await page.click('[data-tm-setbody] [data-tm-addfilter]');
            await page.selectOption('[data-tm-setbody] [data-tm-fk]', 'born');
            await page.fill('[data-tm-setbody] [data-tm-fv]', 'Auch');
            await page.click('[data-tm-setbody] [data-tm-fok]'); await idle();
            await page.fill('[data-tm-setbody] input[data-tm-src="limit"]', '3'); await page.dispatchEvent('[data-tm-setbody] input[data-tm-src="limit"]', 'change'); await idle();
            await page.click('[data-tm-setbody] [data-tm-showv="mode"][data-val="cards"]'); await idle();
            const p = (await pieces()).find(x => x.id === pid);
            assert.equal(p.src.who, 'all'); assert.deepEqual(p.src.filters.map(f => f.k), ['born']); assert.equal(Number(p.src.limit), 3); assert.equal(p.show.mode, 'cards');
            const rows = await page.$$eval(`[data-tm-preview] .tm-blk[data-tm-p="${pid}"] .tm-ppl.is-cards > li`, l => l.length);
            assert.ok(rows > 0 && rows <= 3, String(rows));
        });

        await t('③ {mots} : prénom, nom, {né/née} accordé ; « { } Variables » montre les mots ; un mot mal écrit est proposé', async () => {
            const tid = (await pieces()).find(p => p.kind === 'text').id;
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${tid}"] .tm-h`);
            await page.waitForSelector('[data-tm-setbody] textarea[data-tm-opt="text"]');
            await page.fill('[data-tm-setbody] textarea[data-tm-opt="text"]', '{prénom} {nom}, {né/née} à {lieu_naissance}. {prenon}'); await idle();
            const html = await page.$eval(`[data-tm-preview] .tm-blk[data-tm-p="${tid}"] .tm-in`, el => el.innerText);
            assert.match(html, /Léa MAZAUD, née à /); assert.doesNotMatch(html, /\{prénom\}|\{nom\}/);
            const sug = await page.$eval('[data-tm-setbody]', el => el.innerText); assert.match(sug, /\{prenon\}.*\{prénom\}/s);
            await page.click('[data-tm-setbody] [data-tm-fixvar]'); await idle();
            assert.equal((await pieces()).find(p => p.id === tid).opts.text.includes('{prenon}'), false);
            await page.click('[data-tm-vars]'); await idle();
            assert.ok(await page.$(`[data-tm-preview] .tm-blk[data-tm-p="${tid}"] code.tm-var`));
            await page.click('[data-tm-vars]'); await idle();
        });

        await t('③ ↑ ↓ ⧉ 🗑 et « ↶ Annuler » ; ↶ ↷ de l’atelier', async () => {
            const before = (await pieces()).map(p => p.id);
            const second = before[1];
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${second}"] .tm-h`); // choisi : ses outils restent visibles
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${second}"] [data-tm-up]`); await idle();
            assert.equal((await pieces())[0].id, second);
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${second}"] [data-tm-down]`); await idle();
            assert.equal((await pieces())[1].id, second);
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${second}"] [data-tm-dup]`); await idle();
            assert.equal((await pieces()).length, before.length + 1);
            await page.click('[data-tm-undo]'); await idle();
            assert.equal((await pieces()).length, before.length);
            await page.click('[data-tm-redo]'); await idle();
            assert.equal((await pieces()).length, before.length + 1);
            await page.click('[data-tm-undo]'); await idle();
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${second}"] .tm-h`);
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${second}"] [data-tm-del]`); await idle();
            assert.equal((await pieces()).length, before.length - 1);
            const undo = page.locator('.toast button, .undo-toast button, [data-undo]', { hasText: /Annuler/ }).last();
            await undo.click(); await idle();
            assert.deepEqual((await pieces()).map(p => p.id), before);
        });

        await t('③ style du morceau (½, sans cadre, couleur) et 🎨 design du trésor appliqué à l’aperçu', async () => {
            const pid = (await pieces()).find(p => p.kind === 'counter').id;
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${pid}"] .tm-h`);
            await page.waitForSelector('[data-tm-setbody] [data-tm-stylev="w"]');
            await page.click('[data-tm-setbody] [data-tm-stylev="w"][data-val="half"]'); await idle();
            await page.click('[data-tm-setbody] [data-tm-stylev="frame"][data-val="none"]'); await idle();
            const cls = await page.$eval(`[data-tm-preview] .tm-blk[data-tm-p="${pid}"]`, el => el.className);
            assert.match(cls, /is-half/); assert.match(cls, /tm-noframe/);
            await page.evaluate(id => { const D = window.LCNDA_EXT.tresorDesign, all = D.read(); all['mt-' + id] = { ...(all['mt-' + id] || {}), accent: '#aa3377' }; D.write(all); D.applyAll?.(); }, mineId);
            await page.waitForTimeout(1200);
            const applied = await page.evaluate(() => { const pg = document.querySelector('[data-tm-at] [data-tr-page]'); return pg.getAttribute('style') || '' + [...pg.classList].join(' '); });
            assert.match(applied.toLowerCase(), /aa3377|trd/, applied);
            await flush();
            const saved = await page.evaluate(id => window.LCNDA_APP.api('tresors_mes').then(r => r.items.find(x => Number(x.id) === id)), mineId);
            assert.equal(saved.data?.design?.accent, '#aa3377');
        });

        await t('④ enregistré → versions (une par séance) → « ↺ Revenir » (la version d’avant gardée)', async () => {
            await flush();
            const v1 = await page.evaluate(id => window.LCNDA_APP.api('tresors_mes', { versions: id }).then(r => r.versions), mineId);
            assert.ok(v1.length >= 2, JSON.stringify(v1.map(v => v.label))); // la création + cette séance
            const n = (await pieces()).length;
            const old = v1[v1.length - 1];
            await page.click('[data-tm-versions]');
            await page.waitForSelector('dialog[open] [data-tm-revert]');
            await page.click(`dialog[open] [data-tm-revert="${old.id}"]`);
            await page.waitForFunction(n0 => window.LCNDA_EXT.tresorMesAtelier.state()?.item.data.pieces.length !== n0, n, { timeout: 10000 });
            assert.equal((await pieces()).length, 1);
            const v2 = await page.evaluate(id => window.LCNDA_APP.api('tresors_mes', { versions: id }).then(r => r.versions), mineId);
            assert.ok(v2.length > v1.length || v2.some(v => /Revenu/.test(v.label)), JSON.stringify(v2.map(v => v.label)));
            const back = v2[1]; // la version de cette séance (la plus récente avant « Revenir »)
            await page.evaluate(([id, v]) => window.LCNDA_APP.api('tresor_mes_write', {}, { method: 'POST', body: { op: 'revert', id, version: v } }), [mineId, back.id]);
            await page.evaluate(id => window.LCNDA_EXT.tresorMes.ready(true).then(() => window.LCNDA_EXT.tresorMesAtelier.open(id)), mineId);
            await page.waitForFunction(n0 => window.LCNDA_EXT.tresorMesAtelier.state()?.item.data.pieces.length === n0, n, { timeout: 10000 });
            await page.keyboard.press('Escape').catch(() => {});
            if (await page.$('dialog[open]')) await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('📍 où le voir : widget du tableau de bord et bloc de la fiche', async () => {
            await page.click('[data-tm-rtab="all"]'); await page.waitForSelector('[data-tm-setbody] [data-tm-where="widget"]');
            await page.check('[data-tm-setbody] [data-tm-where="widget"]'); await idle();
            await page.check('[data-tm-setbody] [data-tm-where="fiche"]'); await idle();
            await flush();
            await page.evaluate(() => window.LCNDA_APP.setModule('dashboard'));
            await page.waitForSelector(`[data-tm-widget="${mineId}"] .tm-blk`, { timeout: 15000 });
            const w = await page.$eval(`[data-tm-widget="${mineId}"]`, el => el.innerText); assert.match(w, /MAZAUD|LACOMBE|DURAND|VALOMBRE/);
            const start = await page.evaluate(() => window.LCNDA_EXT.tresors?.T?.tree?.().then(tr => tr.people.find(p => p.start)?.id) || null);
            await page.evaluate(id => window.LCNDA_APP.openPersonById(id), start || 1);
            await page.waitForSelector(`[data-tm-fiche] [data-tm-fone="${mineId}"] .tm-blk`, { timeout: 15000 });
            assert.equal(await page.$eval('[data-tm-fiche]', el => el.closest('section.card').hidden), false);
        });

        await t('🪄 depuis un trésor de l’app : refait en morceaux (Ce jour-là) ou « tel quel » ; l’original ne bouge pas', async () => {
            await hub();
            const before = await page.evaluate(() => window.LCNDA_EXT.tresorFeatures.filter(f => !f.mine).length);
            await page.evaluate(() => window.LCNDA_EXT.tresorMesAtelier.createFrom('ce-jour-la'));
            await page.waitForSelector('[data-tm-at] [data-tm-preview] .tm-blk', { timeout: 15000 });
            const a = await S(); assert.ok(a.item.data.pieces.length >= 2 && !a.item.data.pieces.some(p => p.kind === 'feature'), a.item.data.pieces.map(p => p.kind).join());
            const whole = await page.evaluate(() => window.LCNDA_EXT.tresorFeatures.find(f => !f.mine && !window.LCNDA_EXT.tresorMesAtelier.DECOMP[f.key] && f.key === 'gazette')?.key || window.LCNDA_EXT.tresorFeatures.find(f => !f.mine && !window.LCNDA_EXT.tresorMesAtelier.DECOMP[f.key]).key);
            await page.evaluate(k => window.LCNDA_EXT.tresorMesAtelier.createFrom(k), whole);
            await page.waitForFunction(k => window.LCNDA_EXT.tresorMesAtelier.state()?.item.data.origin?.key === k, whole, { timeout: 15000 });
            const b = await S(); assert.equal(b.item.data.pieces.length, 1); assert.equal(b.item.data.pieces[0].kind, 'feature'); assert.equal(b.item.data.pieces[0].opts.key, whole);
            await page.click('[data-tm-libbody] [data-tm-add="heading"]'); await idle();
            assert.equal((await pieces()).length, 2); // on ajoute autour
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.tresorFeatures.filter(f => !f.mine).length), before);
            await flush();
        });

        await t('① accueil : dossier « 🪄 Mes trésors » en premier, cartes « À MOI », ⋯ → « Créer un trésor à partir de celui-ci »', async () => {
            await hub();
            await shot('1-accueil');
            const h = await page.evaluate(() => { const secs = [...document.querySelectorAll('#workspace .h-tr-sec')].filter(s => !s.hidden);
                return { first: secs[0]?.matches('.is-mes'), tags: document.querySelectorAll('#workspace .is-mes .h-tr-mine-tag').length, create: !!document.querySelector('#workspace .is-mes .h-tr-create') }; });
            assert.ok(h.first, 'Mes trésors en premier'); assert.ok(h.tags >= 3, JSON.stringify(h)); assert.ok(h.create);
            await page.click('#workspace [data-tr-more="ce-jour-la"]');
            const items = await page.$$eval('.ui-actmenu .ui-actmenu-i b', l => l.map(x => x.textContent));
            assert.ok(items.includes('Créer un trésor à partir de celui-ci'), items.join(' | '));
            assert.ok(!items.includes('Supprimer ce trésor'), 'un trésor de l’app ne se supprime pas (il se cache) : ' + items.join(' | '));
            await page.keyboard.press('Escape');
            // un trésor à moi : ⋯ → « 🗑 Supprimer ce trésor », puis ↶ Annuler le remet
            const mk = await page.evaluate(id => window.LCNDA_EXT.tresorMes.keyOf(id), mineId);
            await page.click(`#workspace [data-tr-more="${mk}"]`);
            const mine = await page.$$eval('.ui-actmenu .ui-actmenu-i b', l => l.map(x => x.textContent));
            assert.ok(mine.includes('Supprimer ce trésor'), mine.join(' | '));
            await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Supprimer ce trésor' }).click();
            await page.waitForFunction(k => !document.querySelector(`#workspace [data-tr-cell="${k}"]`) && !window.LCNDA_EXT.tresorMes.byId(Number(k.split('-').pop()) || -1), mk, { timeout: 10000 }).catch(() => {});
            assert.ok(!await page.$(`#workspace [data-tr-cell="${mk}"]`), 'la carte a disparu');
            await page.locator('.toast button, .undo-toast button, [data-undo]', { hasText: /Annuler/ }).last().click();
            await page.waitForFunction(id => !!window.LCNDA_EXT.tresorMes.byId(id), mineId, { timeout: 10000 });
            await page.waitForSelector(`#workspace [data-tr-cell="${mk}"]`, { timeout: 10000 });
        });

        await t('④ Mes trésors : liste, ⧉ dupliquer, ✎ renommer, 🗑 + ↶ Annuler', async () => {
            await page.evaluate(() => window.LCNDA_EXT.tresors.open('mes-tresors'));
            await page.waitForSelector('[data-tm-manage] [data-tm-row]');
            const n = await page.$$eval('[data-tm-manage] [data-tm-row]', l => l.length); await shot('4-mes-tresors');
            await page.click(`[data-tm-row="${mineId}"] [data-tm-mdup]`);
            await page.waitForFunction(n0 => document.querySelectorAll('[data-tm-manage] [data-tm-row]').length === n0 + 1, n, { timeout: 10000 });
            await page.click(`[data-tm-row="${mineId}"] [data-tm-mren]`);
            await page.fill('[data-tm-rin]', 'Les MAZAUD de Lectoure'); await page.press('[data-tm-rin]', 'Enter');
            await page.waitForFunction(id => window.LCNDA_EXT.tresorMes.byId(id)?.name === 'Les MAZAUD de Lectoure', mineId, { timeout: 10000 });
            const dupId = await page.evaluate(() => Math.max(...window.LCNDA_EXT.tresorMes.list().map(x => x.id)));
            await page.click(`[data-tm-row="${dupId}"] [data-tm-mdel]`);
            await page.waitForFunction(id => !document.querySelector(`[data-tm-row="${id}"]`), dupId, { timeout: 10000 });
            await page.locator('.toast button, .undo-toast button, [data-undo]', { hasText: /Annuler/ }).last().click(); // le dernier message : « supprimé » (↶ Annuler)
            await page.waitForFunction(id => !!document.querySelector(`[data-tm-row="${id}"]`), dupId, { timeout: 10000 });
        });

        await t('⤓ fichier .lcnda-tresor.json : la forme seulement (aucune fiche, aucun numéro) ; 📥 importé', async () => {
            const f = await page.evaluate(id => window.LCNDA_EXT.tresorMes.fileOf(window.LCNDA_EXT.tresorMes.byId(id)), mineId);
            const s = JSON.stringify(f.data);
            assert.equal(f.kind, 'lcnda-tresor');
            assert.doesNotMatch(s, /MAZAUD|LACOMBE|DURAND|Léa|Catherine/);
            assert.doesNotMatch(s, /"(person|place|media|mine|subjectId|person_id)":\s*[1-9]/);
            const dl = page.waitForEvent('download');
            await page.click(`[data-tm-row="${mineId}"] [data-tm-mfile]`);
            const d = await dl; const p = await d.path(); const txt = fs.readFileSync(p, 'utf8');
            assert.match(d.suggestedFilename(), /\.lcnda-tresor\.json$/); assert.doesNotMatch(txt, /Léa|Catherine|LACOMBE|DURAND/);
            const n = await page.evaluate(() => window.LCNDA_EXT.tresorMes.list().length);
            await page.evaluate(async json => { const it = window.LCNDA_EXT.tresorMes.fromFile(JSON.parse(json)); await window.LCNDA_EXT.tresorMes.save({ id: 0, ...it }, { label: 'Importé d’un fichier', session: 'imp' }); }, txt);
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.tresorMes.list().length), n + 1);
            await page.click('[data-tm-manage] [data-tm-importbtn]'); // la fenêtre d'import de l'app (K13)
            await page.waitForSelector('dialog[open] input[type=file]', { state: 'attached' });
            await page.setInputFiles('dialog[open] input[type=file]', p);
            await page.waitForSelector('dialog[open] button[type=submit]:not([disabled]):not([hidden])', { timeout: 10000 });
            await page.click('dialog[open] button[type=submit]:not([hidden])');
            await page.waitForFunction(n0 => window.LCNDA_EXT.tresorMes.list().length === n0 + 2, n, { timeout: 10000 });
            await page.waitForSelector('[data-tm-at] [data-tm-preview] .tm-blk', { timeout: 15000 }); // ouvert dans l'atelier
        });

        await t('🖨 impression et partage : ni vivant ni confidentiel ; les quiz cachés avec réponses à la fin', async () => {
            const out = await page.evaluate(async id => { const { page: pg, host } = await window.LCNDA_EXT.tresorMesAtelier.outNode(id, { hideQuiz: true }); const r = { txt: host.textContent, html: host.innerHTML, quiz: !!host.querySelector('.tm-isquiz'), answers: !!host.querySelector('.tm-answers') }; pg.remove(); return r; }, mineId);
            assert.equal(out.quiz, false); assert.equal(out.answers, true);
            assert.doesNotMatch(out.txt, /Léa|Catherine VALOMBRE/); assert.doesNotMatch(out.html, /data-h-person/);
            await page.evaluate(id => window.LCNDA_EXT.tresorMesAtelier.share(id, 'print'), mineId);
            await page.waitForSelector('dialog[open] .tm-share [data-tm-doprint]');
            const sh = await page.$eval('dialog[open]', el => el.innerText);
            assert.match(sh, /A4 debout|Livret A5/); assert.match(sh, /Copier le lien/); assert.match(sh, /ne montre ni les personnes vivantes/);
            await page.click('dialog[open] [data-tm-doprint]');
            await page.waitForSelector('.ui-print-dialog, dialog[open] iframe, .print-dialog', { timeout: 10000 });
            const pv = await page.evaluate(() => { const f = document.querySelector('dialog[open] iframe'); return f?.contentDocument?.body?.innerText || document.querySelector('.ui-print-dialog, .print-dialog')?.innerText || ''; });
            assert.doesNotMatch(pv, /Léa|Catherine VALOMBRE/);
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('🔒 consultation : le trésor se regarde, rien ne se change, ni vivant ni confidentiel ; l’atelier refuse', async () => {
            const kin = await page.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
            assert.equal(kin, true);
            await newPage(); await boot(); await page.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, { timeout: 15000 });
            await page.evaluate(() => window.LCNDA_APP.setModule('tresors'));
            await page.waitForSelector('#workspace .h-tr-grid', { timeout: 15000 });
            assert.equal(await page.$('#workspace [data-tr-create]'), null);
            await page.evaluate(id => window.LCNDA_EXT.tresors.open('mt-' + id), mineId);
            await page.waitForSelector(`[data-tr-page="mt-${mineId}"] .tm-blk`, { timeout: 15000 });
            const k = await page.$eval(`[data-tr-page="mt-${mineId}"]`, el => ({ txt: el.innerText, edit: !!el.querySelector('.tm-tools, [data-tm-add], [contenteditable]') }));
            assert.doesNotMatch(k.txt, /Léa|Catherine VALOMBRE/); assert.equal(k.edit, false);
            const w = await page.evaluate(id => window.LCNDA_APP.api('tresor_mes_write', {}, { method: 'POST', body: { op: 'save', item: { id, name: 'Piraté', icon: '🪄', data: {} } } }).then(() => 'écrit', e => e.message), mineId);
            assert.notEqual(w, 'écrit');
            await page.evaluate(id => window.LCNDA_EXT.tresorMesAtelier.open(id), mineId); await page.waitForTimeout(800);
            assert.equal(await page.$('[data-tm-at]'), null);
            await page.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null));
            await boot();
        });

        for (const theme of ['light', 'dark']) {
            await t(`📱 390 px (${theme === 'dark' ? 'sombre' : 'clair'}) : l’atelier en trois onglets, la page « Par quoi commencer ? », Mes trésors — rien ne déborde`, async () => {
                await page.setViewportSize({ width: 390, height: 844 });
                await page.evaluate(th => { const d = window.LCNDA_APP.readDesignSettings(); d.preset = th; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); }, theme); // Réglages → Apparence : le préréglage
                await page.evaluate(id => window.LCNDA_EXT.tresorMesAtelier.open(id), mineId);
                await page.waitForSelector('[data-tm-at] [data-tm-preview] .tm-blk', { timeout: 15000 });
                await page.waitForTimeout(600);
                assert.equal(await page.$eval('.tm-edtabs', el => getComputedStyle(el).display), 'flex');
                for (const tab of ['lib', 'prev', 'set']) {
                    await page.click(`[data-tm-mtab="${tab}"]`); await page.waitForTimeout(200); await shot(`5-tel-${theme}-${tab}`);
                    const o = await overflow(); assert.ok(o.scroll <= 1 && !o.over.length, `${tab} : ${JSON.stringify(o)}`);
                }
                if (theme === 'dark') { const bg = await page.$eval('.tm-panel', el => [getComputedStyle(el).backgroundColor, document.documentElement.dataset.theme, getComputedStyle(document.documentElement).getPropertyValue('--card-bg')]); const lum = c => { const [r, g, b] = (c.match(/[\d.]+/g) || []).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }; assert.ok(lum(bg[0]) < 0.35, JSON.stringify(bg)); }
                await page.evaluate(() => window.LCNDA_EXT.tresorMesAtelier.start());
                await page.waitForSelector('dialog[open] .tm-startdlg'); await page.waitForTimeout(300);
                const o2 = await overflow(); assert.ok(o2.scroll <= 1 && !o2.over.length, JSON.stringify(o2));
                await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
                await page.evaluate(() => window.LCNDA_EXT.tresors.open('mes-tresors'));
                await page.waitForSelector('[data-tm-manage] [data-tm-row]'); await page.waitForTimeout(300);
                const o3 = await overflow(); assert.ok(o3.scroll <= 1 && !o3.over.length, JSON.stringify(o3));
                await page.setViewportSize({ width: 1400, height: 950 });
            });
        }

        await t('aucune erreur dans la console', async () => { assert.deepEqual(errors, []); });
    } finally {
        await browser.close();
        finish();
    }
})().catch(e => { console.error(e); failed++; finish(); });
