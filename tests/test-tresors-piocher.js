'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🪄 Créer son trésor — 🧩 « Piocher des morceaux… » (assets/js/heritage-tresors-mes-atelier.js : pickPieces, insertPicked) :
 *   node tests/test-tresors-piocher.js
 * Arbre d'essai : tests/tresors-creer-mon-seed.php (MAZAUD, LACOMBE, DURAND, VALOMBRE ; vivants et une fiche confidentielle).
 *  - la bibliothèque, famille « ✨ Un morceau d'un autre trésor » : « 🧩 Piocher des morceaux… » ; la fenêtre liste mes trésors
 *    et les trésors de l'app qui se refont en morceaux (DECOMP), avec un petit aperçu de chaque morceau (sans vivants) ;
 *  - 2 morceaux d'un trésor + 1 d'un autre → posés après le morceau choisi, en COPIES (nouveaux numéros, mêmes réglages,
 *    « venu de : … » dans « Ce morceau »), chacune se change seule ;
 *  - un seul « ↶ Annuler » (le message, ou ↶ de l'atelier) retire tout l'ajout ; les trésors d'origine ne changent pas ;
 *  - en consultation : rien ne s'ouvre ; aucune erreur dans la console.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-pioche-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
let failed = 0, count = 0;
const T0 = Date.now(); const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-creer-mon-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorMes && window.LCNDA_EXT.tresorMesAtelier && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 });
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const S = () => page.evaluate(() => { const s = window.LCNDA_EXT.tresorMesAtelier.state(); return s && JSON.parse(JSON.stringify({ item: s.item, sel: s.sel })); });
        const pieces = async () => (await S()).item.data.pieces;
        const flush = () => page.evaluate(() => window.LCNDA_EXT.tresorMesAtelier.flush());
        /** la base telle que le serveur la garde : {id: data.pieces} */
        const server = () => page.evaluate(async () => { const r = await window.LCNDA_APP.api('tresors_mes'); return Object.fromEntries((r.items || []).map(it => [it.id, JSON.stringify((typeof it.data === 'string' ? JSON.parse(it.data) : it.data).pieces)])); });
        // trois trésors à moi : deux où piocher (MAZAUD, LACOMBE) et celui qu'on fabrique (DURAND)
        const ids = await page.evaluate(async () => { const M = window.LCNDA_EXT.tresorMes; await M.ready();
            const mk = async (name, ps) => (await M.save({name, icon: '🪄', data: {...M.blank(), pieces: ps}}, {label: 'essai'})).id;
            const a = await mk('Le carnet MAZAUD', [M.newPiece('heading', {opts: {text: 'Les MAZAUD', sub: ''}}), M.newPiece('text', {title: 'Il était une fois', opts: {text: 'Les MAZAUD du moulin.'}}), M.newPiece('quote', {opts: {text: 'Le moulin tourne.', author: 'Pierre MAZAUD'}}), M.newPiece('people', {title: 'Toute la famille', src: {who: 'all', filters: [], sort: 'name', dir: 'asc', limit: 6, more: true}})]);
            const b = await mk('Les LACOMBE', [M.newPiece('counter', {opts: {metric: 'people', label: 'personnes LACOMBE'}}), M.newPiece('sep')]);
            const c = await mk('Mon trésor DURAND', [M.newPiece('heading', {opts: {text: 'Les DURAND', sub: ''}}), M.newPiece('sep')]);
            return {a, b, c}; });
        const srcBefore = await server();
        const A0 = await page.evaluate(id => window.LCNDA_EXT.tresorMes.byId(id).data.pieces, ids.a), B0 = await page.evaluate(id => window.LCNDA_EXT.tresorMes.byId(id).data.pieces, ids.b);
        await page.evaluate(() => window.LCNDA_APP.setModule('tresors')); await page.waitForSelector('#workspace [data-tr-hub]', { timeout: 15000 });
        await page.evaluate(id => window.LCNDA_EXT.tresorMesAtelier.open(id), ids.c);
        await page.waitForSelector('[data-tm-at] [data-tm-preview] .tm-blk', { timeout: 15000 });
        const C0 = await pieces();
        /** ouvre « 🧩 Piocher des morceaux… », coche 2 morceaux (texte, citation) du carnet MAZAUD et 1 (compteur) des LACOMBE, ajoute */
        const pickFlow = async ({ checkUi = false } = {}) => {
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${C0[0].id}"] .tm-in`); // le grand titre choisi : les copies vont juste après
            await page.click('[data-tm-libbody] [data-tm-pickfrom]');
            await page.waitForSelector('dialog.tm-pkdialog[open] [data-tm-pksrc]');
            if (checkUi) {
                const srcs = await page.$$eval('dialog.tm-pkdialog [data-tm-pksrc]', l => l.map(b => b.dataset.tmPksrc));
                assert.ok(srcs.includes(`mine:${ids.a}`) && srcs.includes(`mine:${ids.b}`), srcs.join());
                assert.ok(!srcs.includes(`mine:${ids.c}`), 'pas le trésor qu’on fabrique');
                assert.ok(srcs.some(s => s.startsWith('app:')), 'des trésors de l’app refaits en morceaux');
                assert.ok(await page.evaluate(l => l.filter(s => s.startsWith('app:')).every(s => !!window.LCNDA_EXT.tresorMesAtelier.DECOMP[s.slice(4)]), srcs), 'seulement ceux qui ont des morceaux (DECOMP)');
            }
            await page.click(`dialog.tm-pkdialog [data-tm-pksrc="mine:${ids.a}"]`);
            await page.waitForSelector(`dialog.tm-pkdialog [data-tm-pkp="mine:${ids.a}|${A0[1].id}"]`);
            assert.equal(await page.$$eval('dialog.tm-pkdialog .tm-pk-row', l => l.length), 4);
            if (checkUi) {
                await page.waitForFunction(() => document.querySelectorAll('dialog.tm-pkdialog .tm-pk-prev .tm-blk').length === 4, null, { timeout: 15000 });
                assert.match(await page.$eval('dialog.tm-pkdialog [data-tm-pkprev] .tm-blk.k-quote', e => e.textContent), /Le moulin tourne/);
                const ppl = await page.$eval(`dialog.tm-pkdialog [data-tm-pkprev="${A0[3].id}"]`, e => e.innerText);
                assert.doesNotMatch(ppl, /Léa/, 'l’aperçu ne montre pas les vivants');
                assert.doesNotMatch(ppl, /Catherine/, 'ni les fiches confidentielles');
            }
            await page.check(`dialog.tm-pkdialog [data-tm-pkp="mine:${ids.a}|${A0[1].id}"]`);
            await page.check(`dialog.tm-pkdialog [data-tm-pkp="mine:${ids.a}|${A0[2].id}"]`);
            await page.click(`dialog.tm-pkdialog [data-tm-pksrc="mine:${ids.b}"]`);
            await page.waitForSelector(`dialog.tm-pkdialog [data-tm-pkp="mine:${ids.b}|${B0[0].id}"]`);
            await page.check(`dialog.tm-pkdialog [data-tm-pkp="mine:${ids.b}|${B0[0].id}"]`);
            if (checkUi) {
                assert.equal(await page.$eval(`dialog.tm-pkdialog [data-tm-pkcnt="mine:${ids.a}"]`, e => e.textContent), '✓ 2');
                assert.equal(await page.$$eval('dialog.tm-pkdialog [data-tm-pkbasket] .tm-pill', l => l.length), 3);
                // retour au premier trésor : ses cases restent cochées
                await page.click(`dialog.tm-pkdialog [data-tm-pksrc="mine:${ids.a}"]`);
                assert.equal(await page.$eval(`dialog.tm-pkdialog [data-tm-pkp="mine:${ids.a}|${A0[2].id}"]`, e => e.checked), true);
            }
            assert.match(await page.$eval('dialog.tm-pkdialog [type=submit]', e => e.textContent), /Ajouter 3 morceaux/);
            await page.click('dialog.tm-pkdialog [type=submit]');
            await page.waitForFunction(() => !document.querySelector('dialog.tm-pkdialog[open]'));
            await page.waitForTimeout(400);
        };

        await t('« 🧩 Piocher des morceaux… » : dans la famille « Un morceau d’un autre trésor », la fenêtre, les aperçus, 2 + 1 morceaux ajoutés en copies', async () => {
            assert.match(await page.$eval('[data-tm-libbody] [data-tm-fam="autre"]', e => e.textContent), /Piocher des morceaux/);
            await pickFlow({ checkUi: true });
            const P = await pieces();
            assert.deepEqual(P.map(p => p.kind), ['heading', 'text', 'quote', 'counter', 'sep'], 'après le morceau choisi, dans l’ordre');
            const [, tx, qu, co] = P;
            for (const [c, s] of [[tx, A0[1]], [qu, A0[2]], [co, B0[0]]]) {
                assert.notEqual(c.id, s.id, 'un nouveau numéro');
                const { id: _a, from, ...rest } = c, { id: _b, ...src } = s;
                assert.deepEqual(rest, src, 'les mêmes réglages');
                assert.ok(from && from.t, 'd’où il vient');
            }
            assert.match(tx.from.t, /Le carnet MAZAUD/); assert.match(co.from.t, /Les LACOMBE/);
            assert.equal(new Set(P.map(p => p.id)).size, P.length, 'aucun numéro en double');
            // « Ce morceau » : venu de…
            assert.equal((await S()).sel, tx.id);
            assert.match(await page.$eval('[data-tm-setbody] .tm-from', e => e.textContent), /venu de : 🪄 Le carnet MAZAUD/);
            assert.match(await page.$eval('[data-tm-preview]', e => e.innerText), /Le moulin tourne/);
        });

        await t('un seul « ↶ Annuler » retire les trois copies', async () => {
            assert.ok(await page.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }), '↶ Annuler dans le message');
            await page.waitForTimeout(400);
            assert.deepEqual((await pieces()).map(p => p.id), C0.map(p => p.id));
            // et le ↶ de l'atelier aussi, d'un seul coup
            await pickFlow();
            assert.equal((await pieces()).length, C0.length + 3);
            await page.click('[data-tm-undo]'); await page.waitForTimeout(400);
            assert.deepEqual((await pieces()).map(p => p.id), C0.map(p => p.id), 'un seul ↶ pour tout l’ajout');
        });

        await t('chaque copie se change seule ; les trésors d’origine ne bougent pas (même sur le serveur)', async () => {
            await pickFlow();
            const P = await pieces(), tx = P[1], co = P[3];
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${tx.id}"] .tm-in`);
            await page.fill('[data-tm-setbody] [data-tm-title]', 'Il était une fois chez les DURAND'); await page.waitForTimeout(200);
            await page.click(`[data-tm-preview] .tm-blk[data-tm-p="${co.id}"] .tm-in`);
            await page.fill('[data-tm-setbody] [data-tm-opt="label"]', 'cousins DURAND'); await page.waitForTimeout(200);
            await flush(); await page.waitForTimeout(300);
            const P2 = await pieces();
            assert.equal(P2[1].title, 'Il était une fois chez les DURAND'); assert.equal(P2[3].opts.label, 'cousins DURAND');
            assert.equal(P2[2].title, A0[2].title, 'l’autre copie n’a pas bougé');
            assert.deepEqual(await page.evaluate(id => window.LCNDA_EXT.tresorMes.byId(id).data.pieces, ids.a), A0);
            assert.deepEqual(await page.evaluate(id => window.LCNDA_EXT.tresorMes.byId(id).data.pieces, ids.b), B0);
            const now = await server();
            assert.equal(now[ids.a], srcBefore[ids.a], 'le carnet MAZAUD inchangé sur le serveur');
            assert.equal(now[ids.b], srcBefore[ids.b], 'les LACOMBE inchangés sur le serveur');
            assert.match(now[ids.c], /cousins DURAND/, 'le trésor fabriqué, lui, est enregistré');
        });

        await t('rien à piocher en consultation', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await page.evaluate(() => window.LCNDA_EXT.tresorMesAtelier.pickPieces()); await page.waitForTimeout(300);
            assert.equal(await page.$('dialog.tm-pkdialog'), null);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} 🧩 piocher des morceaux : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
