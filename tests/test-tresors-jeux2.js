'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — jeux et maison (assets/js/heritage-tresors-jeux2.js) :   node tests/test-tresors-jeux2.js
 * Le petit arbre des Trésors (tests/tresors-seed.php) + des résidences, deux objets de famille et une maison (tests/tresors-jeux2-seed.php).
 * Chaque trésor s'ouvre et marche sur ces données, aucune erreur console, rien ne déborde à 390 px, la consultation ne modifie rien.
 * Une capture par trésor (TRESORS_SHOTS=dossier).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-jeux2-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
const shots = process.env.TRESORS_SHOTS || '';
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const KEYS = ['qui-est-ce', 'memory-lieux', 'loto-prenoms', 'objets-famille', 'maison-famille'];

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    for (const f of ['tresors-seed.php', 'tresors-jeux2-seed.php']) {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, f)], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(f + ' : ' + (r.stderr || r.stdout));
    }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1300, height: 950 }, acceptDownloads: true });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        await page.goto(base, { timeout: 90000 }); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorFeatures?.length, null, { timeout: 60000 });
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 20000 }); await page.waitForTimeout(400); };
        const body = () => page.$eval('[data-tr-body]', b => b.innerText);
        const shot = async name => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true }); };
        /** rien ne dépasse à droite (la page entière, et chaque élément de la page du trésor) */
        const overflow = () => page.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), bad = [];
            if (document.documentElement.scrollWidth > w + 1) bad.push(`page ${document.documentElement.scrollWidth} > ${w}`);
            pg?.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && !el.closest('details:not([open]) > :not(summary)') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} ${Math.round(r.right)}`); });
            return bad.slice(0, 6); });

        await t('les 5 trésors sont dans l’onglet, chacun dans sa partie', async () => {
            const got = await page.evaluate(k => k.map(x => (window.LCNDA_EXT.tresorFeatures.find(f => f.key === x) || {}).group), KEYS);
            assert.deepEqual(got, ['jouer', 'jouer', 'jouer', 'memoire', 'lieux']);
        });
        await t('mode_simple_data : les lieux de vie (résidences) sont lus', async () => {
            const d = await page.evaluate(() => window.LCNDA_APP.api('mode_simple_data'));
            const b = (d.persons ? Object.values(d.persons) : []).find(p => p.first === 'Firmin');
            assert.deepEqual(b?.homes, ['Ussel', 'Meymac']);
        });

        await t('🕵️ Le Qui est-ce ? : un plateau de portraits, des questions tirées de l’arbre (dont « a vécu à »), puis la partie contre l’app', async () => {
            await open('qui-est-ce');
            assert.equal(await page.$$eval('[data-who-board] .h-tr2-face', l => l.length), 16);
            const qs = await page.$eval('[data-who-qs]', u => u.innerText);
            assert.match(qs, /a-t-elle vécu à/, 'une question sur les résidences');
            await page.click('[data-seg="size"] [data-v="9"]'); assert.equal(await page.$$eval('[data-who-board] .h-tr2-face', l => l.length), 9);
            const names = await page.$$eval('[data-who-board] .h-tr2-face b', l => l.map(b => b.textContent));
            assert.ok(!names.includes('Léa MARTIN'), 'jamais les vivants');
            await shot('13-qui-est-ce');
            await page.click('[data-tr-page] .page-header [data-who-play]');
            await page.waitForSelector('.jf-page.jf-quiz #jf-setup-form', { timeout: 20000 });
            // la préparation reçoit les réglages du trésor (9 portraits, toute la généalogie)
            assert.equal(await page.evaluate(() => window.LCNDA_APP.state.module), 'jeu');
            await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('.jf-page.jf-quiz [data-jf-play] *', { timeout: 20000 });
            assert.ok((await page.$$('.jf-quiz [data-jf-play] .jfq-card, .jf-quiz [data-jf-play] [data-p]')).length >= 9 || /9/.test(await page.$eval('[data-jf-play]', e => e.innerText)), 'la partie commence');
        });

        await t('🗺️ Le mémory des lieux : deux sortes de paires, trois niveaux, la partie s’ouvre réglée ; le record est gardé et montré', async () => {
            await open('memory-lieux');
            assert.match(await body(), /Meymac/);
            await page.click('[data-seg="kind"] [data-v="lieu"]'); await page.click('[data-seg="level"] [data-v="facile"]');
            assert.equal(await page.$eval('[data-seg="level"] [aria-pressed="true"]', b => b.dataset.v), 'facile');
            await page.evaluate(() => localStorage.setItem('genealogie-jeux-memory-records', JSON.stringify({'lieu:6': {moves: 9, ms: 61000, at: '2026-11-30'}})));
            await open('memory-lieux'); await page.click('[data-seg="kind"] [data-v="lieu"]');
            assert.match(await page.$eval('[data-mem-records]', e => e.innerText), /6 paires : 9 coups en 1:01/);
            await shot('14-memory-lieux');
            await page.click('[data-seg="level"] [data-v="facile"]');
            await page.click('[data-tr-page] .page-header [data-mem-play]');
            await page.waitForSelector('.jf-page.jf-memory #jf-setup-form', { timeout: 20000 });
            await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('.jfm-grid', { timeout: 20000 });
            const cfg = await page.evaluate(() => JSON.parse(localStorage.getItem('lcnda-jeux-famille-v1'))[0].cfg);
            assert.equal(cfg.kind, 'lieu', 'les paires choisies dans le trésor'); assert.equal(cfg.pairs, 6, 'le niveau facile');
            assert.equal(await page.$$eval('.jfm-card', l => l.length), 12, '6 paires');
            // jouer jusqu'au bout (on lit les paires dans la partie gardée) : un nouveau record (moins de 9 coups)
            const cards = await page.evaluate(() => { const g = JSON.parse(localStorage.getItem('lcnda-jeux-famille-v1'))[0]; return g.cards.map(c => c.pair); });
            const byPair = {}; cards.forEach((p, i) => (byPair[p] = byPair[p] || []).push(i));
            for (const [a, b] of Object.values(byPair)) { await page.click(`.jfm-card[data-c="${a}"]`); await page.click(`.jfm-card[data-c="${b}"]`); await page.waitForTimeout(80); }
            await page.waitForSelector('.jfm-rec'); assert.match(await page.$eval('.jfm-rec', e => e.textContent), /Nouveau record/);
            const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-jeux-memory-records'))['lieu:6']);
            assert.equal(rec.moves, 6);
        });

        await t('🎱 Le loto des prénoms : des grilles toutes différentes, le tirage (↶ Annuler), la vérification, l’impression', async () => {
            await open('loto-prenoms');
            const sets = await page.$$eval('[data-loto-cards] .h-tr2-card', l => l.map(c => [...c.querySelectorAll('td')].map(td => td.textContent).sort().join(',')));
            assert.ok(sets.length >= 6); assert.equal(new Set(sets).size, sets.length, 'toutes différentes');
            assert.ok(!sets.join(',').includes('Léa') || await page.$eval('[data-loto-living]', i => i.checked), 'les vivants seulement si demandé');
            const same = await page.evaluate(() => { const {T} = window.LCNDA_EXT.tresors, L = window.LCNDA_EXT.tresorLoto; return T.tree().then(tr => { const p = L.namePool(tr, true); return JSON.stringify(L.lotoCards(T, p, 10, 4321)) === JSON.stringify(L.lotoCards(T, p, 10, 4321)); }); });
            assert.ok(same, 'une même série = les mêmes grilles');
            await page.click('[data-tr-page] .page-header [data-loto-pull]');
            const ball = await page.$eval('[data-loto-ball]', e => e.textContent); assert.notEqual(ball, '🎱');
            await page.click('[data-tr-page] .page-header [data-loto-pull]'); await page.click('[data-loto-undo]');
            assert.match(await page.$eval('[data-loto-draw]', e => e.innerText), /1 prénoms tirés|1 prénom/);
            // la vérification : on tire tout, la grille 1 est pleine
            for (let i = 0; i < 60; i++) { const left = await page.$eval('[data-loto-draw]', e => { const m = e.innerText.match(/(\d+) prénoms tirés sur (\d+)/); return m ? Number(m[2]) - Number(m[1]) : 0; }); if (!left) break; await page.click('[data-tr-page] .page-header [data-loto-pull]'); }
            assert.match(await page.$eval('[data-loto-result]', e => e.textContent), /Carton plein/);
            await shot('15-loto-prenoms');
            await page.click('[data-tr-page] .page-header [data-tr-print]'); await page.click('.ui-actmenu .ui-actmenu-i:has-text("Les grilles")');
            const fr = await (await page.waitForSelector('dialog.k-print[open] iframe', { timeout: 15000 })).contentFrame();
            await fr.waitForSelector('.cd'); assert.equal(await fr.$$eval('.cd', l => l.length), 8, '8 grilles à imprimer');
            await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        });

        await t('🏺 L’inventaire des objets : photo, origine, chaîne, où il est ; « à qui il ira » se garde ; lien avec la liste', async () => {
            await open('objets-famille');
            const txt = await body();
            assert.match(txt, /Horloge comtoise/); assert.match(txt, /Achetée à la foire de Meymac/); assert.match(txt, /Baptiste MAZAUD → Firmin VALOMBRE \(1890\)/); assert.match(txt, /Dans l’entrée, à Égletons/);
            await page.click('[data-obj-heir-edit]'); await page.fill('dialog[open] [name=to_text]', 'Petit-cousin Jules LACOMBE'); await page.fill('dialog[open] [name=note]', 'pour ses 18 ans');
            await page.click('dialog[open] [type=submit]'); await page.waitForFunction(() => /Jules LACOMBE/.test(document.querySelector('[data-obj-heir]')?.textContent || ''));
            const items = await page.evaluate(() => window.LCNDA_APP.api('tresors', {kind: 'object_to'}));
            assert.equal(items.items.length, 1); assert.equal(items.items[0].data.to_text, 'Petit-cousin Jules LACOMBE');
            await page.click('[data-obj-chain]'); await page.waitForFunction(() => /MAZAUD/.test(document.querySelector('[data-obj-chain-box]')?.textContent || ''), null, { timeout: 15000 });
            await shot('16-objets-famille');
            // la liste des Objets de famille renvoie au trésor
            await page.evaluate(() => { window.LCNDA_APP.state.listType = 'family_objects'; return window.LCNDA_APP.setModule('listes'); });
            await page.waitForSelector('[data-tr2-goto="objets-famille"]', { timeout: 15000 }); await page.click('[data-tr2-goto="objets-famille"]');
            await page.waitForSelector('[data-tr-page="objets-famille"] [data-obj]', { timeout: 15000 });
            // et le trésor renvoie à la liste (en haut)
            assert.ok(await page.$('[data-tr-page="objets-famille"] [data-tr-rel]'), 'le lien vers la liste');
        });

        await t('🏠 La maison de famille : la frise de qui y a vécu, les liens carte / cadastre / vieux plans / IGN / Mérimée', async () => {
            await open('maison-famille');
            const txt = await body();
            assert.match(txt, /La ferme des MAZAUD/); assert.match(txt, /Baptiste MAZAUD/); assert.match(txt, /Antoine MARTIN/, 'au même lieu (Naves)');
            assert.ok(await page.$('[data-tr-body] svg.h-tr2-frise rect'), 'la frise');
            const hrefs = await page.$$eval('[data-tr-body] a[target=_blank]', l => l.map(a => a.href));
            assert.ok(hrefs.some(h => h.startsWith('https://pop.culture.gouv.fr/search/list?') && /Naves/.test(decodeURIComponent(h))), 'Mérimée');
            assert.ok(hrefs.some(h => h.startsWith('https://remonterletemps.ign.fr/')), 'IGN');
            assert.ok(await page.$('[data-ho2-map]') && await page.$('[data-ho2-list="cadastre"]') && await page.$('[data-ho2-list="old_maps"]'));
            await page.waitForSelector('[data-ho2-photos] .empty-line, [data-ho2-photos] .h-tr2-photos');
            await shot('17-maison-famille');
        });

        await t('390 px et thème sombre : rien ne déborde, aucune erreur', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const bad = [];
            for (const k of KEYS) { await open(k); const o = await overflow(); if (o.length) bad.push(`${k} : ${o.join(' | ')}`); }
            assert.deepEqual(bad, []);
            await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
            await page.setViewportSize({ width: 1300, height: 950 });
        });

        await t('consultation (mode kiosque) : lecture seule, aucun envoi', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            // save_settings : l'onglet ✨ Trésors retient les derniers trésors ouverts (genealogie-tresors-recent), un réglage de cet ordinateur — pas une donnée
            const posts = []; const onReq = r => { if (r.method() === 'POST' && !/action=save_settings/.test(r.url())) posts.push(r.url()); }; page.on('request', onReq);
            for (const k of KEYS) await open(k);
            await open('objets-famille');
            assert.equal(await page.$$('[data-obj-heir-edit], [data-obj-edit], [data-obj-add]').then(l => l.length), 0, 'pas de bouton pour modifier');
            await open('maison-famille'); assert.equal(await page.$('[data-ho2-new], [data-ho2-open]'), null);
            await open('loto-prenoms'); assert.equal(await page.$('[data-loto-living]'), null, 'pas de prénoms des vivants');
            await page.click('[data-tr-page] .page-header [data-loto-pull]');
            await page.waitForTimeout(300); page.off('request', onReq);
            assert.deepEqual(posts, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors jeux et maison : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
