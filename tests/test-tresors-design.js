'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — 🎨 « Design de ce trésor… » (assets/js/heritage-tresors-design.js, tresors-design.css) :   node tests/test-tresors-design.js
 * Un arbre d'essai de 7 générations (tests/tresors-design-seed.php ; MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *  - le panneau s'ouvre depuis le ⋯ de l'en-tête et depuis le clic droit de la carte dans l'accueil ;
 *  - police, taille du texte, couleur d'accent, mise en page des listes (2 colonnes, groupes repliés), forme des blocs : vus à l'écran ;
 *  - ↶ Annuler, persistance après rechargement, « Appliquer à tous les trésors », « Copier le design de… », « ↺ Remettre comme au départ » ;
 *  - l'impression reprend le design ; en consultation, rien pour le changer ;
 *  - 390 px (le panneau en bas, rien ne déborde), thème sombre ;
 *  - 👶 prénoms et 🛠️ métiers : regroupés, liens sans soulignement, aucun bloc collé (même mesure que test-rien-de-colle-3.js).
 * TRD_SHOTS=dossier : des captures (deviceScaleFactor 2).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const { detect3 } = require('./test-rien-de-colle-3.js');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-design-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
const SHOTS = process.env.TRD_SHOTS || '';
let failed = 0, count = 0;
const T0 = Date.now(); const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-design-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, deviceScaleFactor: SHOTS ? 2 : 1 });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        const boot = async () => { await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorDesign && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 }); };
        await boot();
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 15000 }); await page.waitForTimeout(600); };
        const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
        const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-design') || '{}'));
        /** le panneau : par le ⋯ de l'en-tête */
        const panel = async () => {
            if (await page.$('.trd-pop')) return;
            // le ⋯ de l'en-tête ouvre le menu d'actions de l'app (app-actions.js, UI.menuAt) avec les boutons du ⋯
            await page.click('[data-tr-page] .page-header details.ui-ph-more > summary');
            await page.locator('.ui-actmenu .ui-actmenu-i:visible', { hasText: 'Design de ce trésor' }).first().click();
            await page.waitForSelector('.trd-pop .trd-body');
        };
        const closePanel = async () => { if (await page.$('.trd-pop')) await page.click('.trd-pop [data-trd-close]'); };
        const slide = (k, v) => page.evaluate(([k, v]) => { const r = document.querySelector(`.trd-pop [data-trd-range="${k}"]`); r.value = String(v); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }, [k, v]);
        /** rien ne dépasse à droite (la page entière) */
        const overflow = () => page.evaluate(() => { const W = document.documentElement.clientWidth, out = [];
            document.querySelectorAll('[data-tr-page] *, .trd-pop, .trd-pop *').forEach(e => { const dt = e.closest('details'); if (dt && !dt.open && !e.closest('summary')) return; const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && !e.closest('svg')) out.push(`${e.tagName}.${e.className || ''} ${Math.round(b.right)}`); });
            return { scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, over: out.slice(0, 5) }; });
        /** les blocs collés du corps de la page : deux blocs voisins à moins de 4 px ; dans chaque bloc, le texte à 12 px du trait (8 en haut et en bas) */
        const glue = () => page.evaluate(src => {
            const detect3 = new Function('return ' + src)(), out = [];
            const body = document.querySelector('[data-tr-page] [data-tr-body]'); body.setAttribute('data-trd-win', '');
            (detect3({ win: '[data-trd-win]', panel: true }) || []).filter(x => x.type === 'voisins').forEach(x => out.push(`voisins ${x.item} | ${x.label} ${x.bad}`));
            const blocks = [...body.querySelectorAll('.trd-b')].filter(b => !b.closest('form') && b.getBoundingClientRect().height > 0 && !b.closest('details:not([open]) > :not(summary)'));
            blocks.forEach((b, i) => { b.setAttribute('data-trd-g', String(i)); (detect3({ win: `[data-trd-g="${i}"]`, panel: true }) || []).filter(x => x.type !== 'double').forEach(x => out.push(`${b.className.split(' ')[0]} : ${x.type} ${x.item} « ${x.label} » ${x.bad}`)); b.removeAttribute('data-trd-g'); });
            body.removeAttribute('data-trd-win');
            return { n: blocks.length, out: [...new Set(out)].slice(0, 12) };
        }, detect3.toString());

        await t('👶 les prénoms : une carte repliable par prénom, avec son nombre, des liens sans soulignement', async () => {
            await open('prenoms-sauts'); await shot('prenoms-apres');
            const r2 = await page.evaluate(() => { const g = [...document.querySelectorAll('[data-tr-body] details.h-tr-nm-g')];
                return { n: g.length, counts: g.map(d => d.querySelector('.h-tr-nm-n')?.textContent), lines: g.map(d => d.querySelectorAll('li').length), deco: getComputedStyle(document.querySelector('[data-tr-body] .h-tr-link')).textDecorationLine,
                    gap: (() => { const [a, b] = document.querySelectorAll('[data-tr-body] .h-tr-nm-lines li'); return b.getBoundingClientRect().top - a.getBoundingClientRect().bottom; })(), liH: document.querySelector('[data-tr-body] .h-tr-nm-lines li').getBoundingClientRect().height }; });
            assert.ok(r2.n >= 4, `${r2.n} prénoms`);
            r2.counts.forEach((c, i) => assert.match(c, new RegExp(`^${r2.lines[i]} fois$`), 'le nombre de fois = le nombre de lignes'));
            assert.equal(r2.deco, 'none', 'liens non soulignés');
            assert.ok(r2.liH >= 30, `lignes aérées (${r2.liH} px)`);
            // Tout fermer / Tout ouvrir
            await page.click('[data-nm-all="0"]'); assert.equal(await page.$$eval('details.h-tr-nm-g[open]', l => l.length), 0);
            await page.click('[data-nm-all="1"]'); assert.equal(await page.$$eval('details.h-tr-nm-g:not([open])', l => l.length), 0);
        });
        await t('👶 les prénoms : aucun bloc collé', async () => { const g = await glue(); assert.ok(g.n >= 4, `${g.n} blocs mesurés`); assert.deepEqual(g.out, []); });
        await t('🛠️ les métiers : de l’espace entre le graphique et chaque génération, des puces lisibles, rien de collé', async () => {
            await open('metiers-lignee'); await shot('metiers-apres');
            const r2 = await page.evaluate(() => { const note = document.querySelector('.tr-ep-note'), gens = [...document.querySelectorAll('.tr-ep-gen')];
                const gaps = [gens[0].getBoundingClientRect().top - note.getBoundingClientRect().bottom, ...gens.slice(1).map((g, i) => g.getBoundingClientRect().top - gens[i].getBoundingClientRect().bottom)];
                const chips = [...document.querySelectorAll('.tr-ep-chip')].slice(0, 2).map(c => c.getBoundingClientRect()); const ch = getComputedStyle(document.querySelector('.tr-ep-chip'));
                return { gaps, chipGap: chips[1].left - chips[0].right, pad: parseFloat(ch.paddingLeft), n: gens.length }; });
            assert.ok(r2.n >= 4, `${r2.n} générations`);
            r2.gaps.forEach(g => assert.ok(g >= 12, `deux blocs à ${g} px`));
            assert.ok(r2.chipGap >= 8 && r2.pad >= 8, `puces : ${r2.chipGap} px entre, ${r2.pad} px dedans`);
            const g = await glue(); assert.ok(g.n >= 4, `${g.n} blocs mesurés`); assert.deepEqual(g.out, []);
        });

        await t('🎨 le panneau s’ouvre depuis le ⋯ de l’en-tête ; police, taille, couleur, mise en page, forme : vus à l’écran', async () => {
            await page.evaluate(() => localStorage.removeItem('genealogie-tresors-design'));
            await open('prenoms-sauts'); await panel();
            assert.equal(await page.$eval('.trd-pop', p => p.getBoundingClientRect().width > 300), true);
            // police
            await page.selectOption('.trd-pop [data-trd-font]', 'georgia'); await page.waitForTimeout(100);
            assert.match(await page.$eval('[data-tr-body] .h-tr-nm-lines li', e => getComputedStyle(e).fontFamily), /Georgia/);
            assert.match(await page.$eval('[data-tr-page] .page-header h2', e => getComputedStyle(e).fontFamily), /Georgia/);
            // tailles
            await slide('text', 20); await slide('title', 30);
            assert.equal(await page.$eval('[data-tr-body] .h-tr-nm-lines li', e => getComputedStyle(e).fontSize), '20px');
            assert.equal(await page.$eval('[data-tr-page] .page-header h2', e => getComputedStyle(e).fontSize), '30px');
            // couleur d'accent : le titre et les boutons ; liens
            await page.click('.trd-pop [data-trd-col="accent"][data-v="rouge"]');
            assert.equal(await page.$eval('[data-tr-page] .page-header h2', e => getComputedStyle(e).color), 'rgb(208, 24, 47)');
            await page.click('.trd-pop [data-trd-col="link"][data-v="sapin"]');
            assert.equal(await page.$eval('[data-tr-body] .h-tr-link', e => getComputedStyle(e).color), 'rgb(47, 107, 58)');
            await page.click('.trd-pop [data-trd-set="under"][data-v="on"]');
            assert.equal(await page.$eval('[data-tr-body] .h-tr-link', e => getComputedStyle(e).textDecorationLine), 'underline');
            // mise en page : 2 colonnes, puis groupes repliés
            await page.click('.trd-pop [data-trd-set="layout"][data-v="cols2"]');
            assert.equal(await page.$eval('[data-tr-body] .h-tr-nm-groups', e => getComputedStyle(e).gridTemplateColumns.split(' ').length), 2);
            await page.click('.trd-pop [data-trd-set="layout"][data-v="groups"]');
            assert.equal(await page.$$eval('[data-tr-body] details.trd-grp[open]', l => l.length), 0, 'tout replié');
            // forme des blocs : coins ronds, trait en tirets, ombre douce
            await page.click('.trd-pop [data-trd-fr="br"][data-v="16"]'); await page.click('.trd-pop [data-trd-fr="bs"][data-v="dashed"]'); await page.click('.trd-pop [data-trd-sh][data-v="soft"]');
            const fr = await page.$eval('[data-tr-body] details.h-tr-nm-g', e => { const s = getComputedStyle(e); return { r: s.borderTopLeftRadius, s: s.borderTopStyle, sh: s.boxShadow }; });
            assert.deepEqual([fr.r, fr.s], ['16px', 'dashed']); assert.match(fr.sh, /14px/);
            // espace : très aéré
            await page.click('.trd-pop [data-trd-dens][data-v="xairy"]');
            assert.equal(await page.$eval('[data-tr-body] .h-tr-nm-groups', e => getComputedStyle(e).rowGap), '36px');
            // icônes et description
            await page.click('.trd-pop [data-trd-show="desc"]');
            assert.equal(await page.$eval('[data-tr-page] .page-header .ui-ph-text > p', e => getComputedStyle(e).display), 'none');
            await shot('panneau-reglages');
            const s = await store(); assert.equal(s['prenoms-sauts'].font, 'georgia'); assert.equal(s['prenoms-sauts'].layout, 'groups');
        });
        await t('🎨 ↶ Annuler défait le dernier changement, puis le précédent', async () => {
            await page.click('.trd-pop [data-trd-undo]');
            assert.notEqual(await page.$eval('[data-tr-page] .page-header .ui-ph-text > p', e => getComputedStyle(e).display), 'none', 'la description revient');
            await page.click('.trd-pop [data-trd-undo]');
            assert.equal((await store())['prenoms-sauts'].gap, undefined, 'la densité défaite');
            assert.equal(await page.$eval('[data-tr-page]', e => e.classList.contains('trd-lay-groups')), true, 'le reste est toujours là');
        });
        await t('🎨 gardé après rechargement ; l’impression reprend le design', async () => {
            await page.reload(); await page.waitForFunction(() => window.LCNDA_EXT?.tresorDesign && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
            await open('prenoms-sauts');
            assert.match(await page.$eval('[data-tr-body] .h-tr-nm-lines li', e => getComputedStyle(e).fontFamily), /Georgia/);
            assert.equal(await page.$eval('[data-tr-page]', e => e.classList.contains('trd-lay-groups')), true);
            const pr = await page.evaluate(() => window.LCNDA_EXT.tresorDesign.printParts(document.querySelector('[data-tr-body]')).css);
            assert.match(pr, /Georgia/); assert.match(pr, /font-size:20px/);
        });
        await t('🎨 « Appliquer à tous les trésors », puis « Copier le design de… » et « ↺ Remettre comme au départ »', async () => {
            await panel(); await page.click('.trd-pop [data-trd-toall]');
            const s = await store(); assert.deepEqual(Object.keys(s), ['_tous']); assert.equal(s._tous.font, 'georgia');
            await closePanel(); await open('metiers-lignee');
            assert.match(await page.$eval('[data-tr-body] .tr-ep-chip', e => getComputedStyle(e).fontFamily), /Georgia/, 'un autre trésor suit le design commun');
            // les métiers : leur propre police (machine à écrire)
            await panel(); await page.selectOption('.trd-pop [data-trd-font]', 'courier'); await closePanel();
            assert.match(await page.$eval('[data-tr-body] .tr-ep-chip', e => getComputedStyle(e).fontFamily), /Courier/);
            // les prénoms copient le design des métiers
            await open('prenoms-sauts'); await panel();
            await page.selectOption('.trd-pop [data-trd-copy]', 'metiers-lignee');
            assert.match(await page.$eval('[data-tr-body] .h-tr-nm-lines li', e => getComputedStyle(e).fontFamily), /Courier/);
            // ↺ comme au départ : le design commun reste ; « L’enlever » : la police de l'app revient
            await page.click('.trd-pop [data-trd-reset]');
            assert.match(await page.$eval('[data-tr-body] .h-tr-nm-lines li', e => getComputedStyle(e).fontFamily), /Georgia/);
            await page.click('.trd-pop [data-trd-reset-all]');
            assert.doesNotMatch(await page.$eval('[data-tr-body] .h-tr-nm-lines li', e => getComputedStyle(e).fontFamily), /Georgia|Courier/);
            assert.equal(await page.$eval('[data-tr-page]', e => [...e.classList].filter(c => /^trd-(font|lay|title|text)/.test(c)).length), 0);
            await page.click('.trd-pop [data-trd-undo]'); // ↶ : le design commun revient
            assert.match(await page.$eval('[data-tr-body] .h-tr-nm-lines li', e => getComputedStyle(e).fontFamily), /Georgia/);
            await closePanel();
        });
        await t('🎨 le clic droit d’une carte dans l’accueil des Trésors ouvre la page et le panneau', async () => {
            await page.evaluate(() => { history.pushState(null, '', '#tresors'); window.LCNDA_APP.setModule('tresors'); });
            await page.waitForSelector('.h-tr[data-tr-hub] [data-tr-cell="metiers-lignee"]');
            await page.click('.h-tr[data-tr-hub] [data-tr-cell="metiers-lignee"] .h-tr-card', { button: 'right' });
            await page.locator('.ui-actmenu .ui-actmenu-i:visible', { hasText: 'Design de ce trésor' }).first().click();
            await page.waitForSelector('[data-tr-page="metiers-lignee"]'); await page.waitForSelector('.trd-pop[data-trd-key="metiers-lignee"]');
        });
        await t('🎨 à 390 px : le panneau en bas de l’écran, rien ne déborde', async () => {
            await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
            const b = await page.$eval('.trd-pop', p => { const r = p.getBoundingClientRect(); return { l: r.left, r: r.right, b: r.bottom, t: r.top }; });
            assert.ok(b.l >= 0 && b.r <= 390 && b.b <= 844 && b.t > 200, JSON.stringify(b));
            await shot('panneau-390');
            const o = await overflow(); assert.ok(o.scroll <= 1, `déborde de ${o.scroll} px`); assert.deepEqual(o.over, []);
            await closePanel(); await open('prenoms-sauts');
            const o2 = await overflow(); assert.ok(o2.scroll <= 1); assert.deepEqual(o2.over, []);
            const g = await glue(); assert.deepEqual(g.out, [], 'prénoms à 390 px');
            await shot('prenoms-390');
            await open('metiers-lignee'); const g2 = await glue(); assert.deepEqual(g2.out, [], 'métiers à 390 px');
            await page.setViewportSize({ width: 1400, height: 950 }); await page.waitForTimeout(200);
        });
        await t('🎨 thème sombre : le panneau et les cartes suivent le thème', async () => {
            // le thème sombre de l'app (Réglages → Apparence : le préréglage « dark »)
            const before = await page.evaluate(() => { const b = localStorage.getItem('genealogie-design'); const d = window.LCNDA_APP.readDesignSettings(); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); return b; });
            await open('prenoms-sauts'); await panel(); await page.waitForTimeout(200);
            const lum = c => { const [r, g, b] = (c.match(/[\d.]+/g) || []).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
            const bg = await page.evaluate(() => [getComputedStyle(document.querySelector('.trd-pop')).backgroundColor, getComputedStyle(document.querySelector('.h-tr-nm-g')).backgroundColor, getComputedStyle(document.querySelector('.h-tr-nm-lines li')).color]);
            assert.ok(lum(bg[0]) < 0.35, `panneau ${bg[0]}`); assert.ok(lum(bg[1]) < 0.35, `carte ${bg[1]}`); assert.ok(lum(bg[2]) > 0.6, `texte ${bg[2]}`);
            await shot('panneau-sombre');
            await closePanel(); await page.evaluate(b => { if (b == null) localStorage.removeItem('genealogie-design'); else localStorage.setItem('genealogie-design', b); window.LCNDA_APP.applyDesign(); }, before);
        });
        await t('🎨 en consultation : le design se voit, rien pour le changer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await open('prenoms-sauts');
            assert.equal(await page.$('[data-tr-page] [data-trd-open]'), null);
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.tresorDesign.open('prenoms-sauts')), null);
            assert.match(await page.$eval('[data-tr-body] .h-tr-nm-lines li', e => getComputedStyle(e).fontFamily), /Georgia/);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('🎨 le réglage est dans le défaut du site et l’inventaire', () => {
            const api = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8'), app = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8'), inv = fs.readFileSync(path.join(appRoot, 'docs/reglages-inventaire.md'), 'utf8');
            for (const [n, s] of [['api.php', api], ['app.js', app], ['inventaire', inv]]) assert.ok(s.includes("genealogie-tresors-design"), n);
        });
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} design des trésors : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
