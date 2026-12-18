'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — personnalisation T2 (heritage-tresors-t2.js, -t2-accueil.js, -t2-livret.js) :   node tests/test-tresors-t2.js
 * Arbre d'essai : tests/tresors-design-seed.php (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *  - 🖼 portraits : forme, sépia, silhouette quand il n'y a pas de portrait ; sections dans le panneau « ⚙ Réglages de ce trésor » ;
 *  - 🎨 styles tout prêts dans « Design de ce trésor… » (preset, ↶ Annuler) ;
 *  - 🖨 impression : papier, numéros, en-tête, page de garde (la fenêtre « Imprimer » reçoit les choix) ;
 *  - l'accueil : plus de badge « NOUVEAU » (retiré), 📌 épingler (menu de la carte, ×, ↶ Annuler), 📑 en onglet du menu, tri A → Z, affichage, 🎁 trésor du jour ;
 *  - 📚 livret : chapitres, sommaire, impression, atelier de mise en page (sommaire automatique) ;
 *  - 390 px clair et sombre (rien ne déborde), en anglais, en consultation (rien pour changer), aucune erreur.
 * T2_SHOTS=dossier : des captures.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-t2-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
const SHOTS = process.env.T2_SHOTS || '';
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
        const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
        // un trésor d'essai (un portrait absent : la silhouette ; une liste ; un dessin), ajouté après la première visite : il est « nouveau »
        const addFake = () => page.evaluate(() => { const ext = window.LCNDA_EXT; if (ext.tresorFeatures.some(f => f.key === 't2-essai')) return;
            ext.tresorFeatures.push({key: 't2-essai', group: 'outils', icon: '🧪', title: 'Zébulon, essai T2', desc: 'Un trésor pour l’essai.', render: async (host, T) => { const tr = await T.tree(); const p = tr.people.find(x => !x.portrait && !x.living);
                host.innerHTML = `<div class="t2e"><img data-t2e-img src="${T.portraitUrl(p)}" width="90" height="120" alt=""><h3>Les ancêtres</h3><ul>${tr.people.slice(0, 4).map(x => `<li>${T.esc(T.name(x))}</li>`).join('')}</ul><svg width="400" height="200" viewBox="0 0 400 200"><rect x="10" y="10" width="380" height="180" fill="#fde"/><text x="40" y="100">Arbre</text></svg></div>`;
                T.actions(host, {print: () => T.printNode('Zébulon', host)}); }}); });
        const boot = async () => { await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorT2 && window.LCNDA_EXT.tresorAccueil && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 }); };
        await boot();
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const hub = async () => { await page.evaluate(() => { history.pushState(null, '', '#tresors'); window.LCNDA_APP.setModule('tresors'); }); await page.waitForSelector('#workspace [data-tr-hub] .h-tr-card'); await page.waitForTimeout(250); };
        const redraw = () => page.evaluate(() => window.LCNDA_EXT.tresors.refreshMine());
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 15000 }); await page.waitForTimeout(400); };
        const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
        const acc = () => page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-accueil') || '{}'));
        const app = () => page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-apparence') || '{}'));
        /** la fenêtre « Imprimer » remplacée par un témoin : {title, html, opts} */
        const stubPrint = () => page.evaluate(() => { window.__t2print = null; const UI = window.LCNDA_UI; if (!UI.__t2orig) UI.__t2orig = UI.openPrintDialog; UI.openPrintDialog = o => { window.__t2print = {title: o.title, html: typeof o.html === 'string' ? o.html : '', opts: {paper: o.paper, orientation: o.orientation, margin: o.margin}}; return Promise.resolve(null); }; });
        const unstubPrint = () => page.evaluate(() => { const UI = window.LCNDA_UI; if (UI.__t2orig) UI.openPrintDialog = UI.__t2orig; });
        const overflow = () => page.evaluate(() => { const W = document.documentElement.clientWidth, out = [];
            document.querySelectorAll('#workspace *, dialog[open] *').forEach(e => { const dt = e.closest('details'); if (dt && !dt.open && !e.closest('summary')) return; if (e.closest('.t2-off, select, option')) return; const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && !e.closest('svg')) out.push(`${e.tagName}.${String(e.className || '').slice(0, 40)} ${Math.round(b.right)}`); });
            return { scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, over: out.slice(0, 6) }; });

        await t('accueil : la barre (trier, affichage, ⋯, livret), le trésor du jour, aucun « nouveau » à la première visite', async () => {
            await hub();
            assert.ok(await page.$('#workspace [data-t2-bar] [data-t2-sort]'));
            assert.ok(await page.$('#workspace [data-t2-bar] [data-t2-view]'));
            assert.ok(await page.$('#workspace [data-t2-bar] [data-t2-livret]'));
            assert.ok(await page.$('#workspace [data-t2-daily] .t2-daily-card[data-tr-open]'), 'trésor du jour');
            assert.equal(await page.$$eval('#workspace .t2-new', l => l.length), 0);
            const a = await acc(); assert.ok(Array.isArray(a.seen) && a.seen.length > 20, 'tout est « vu » au départ');
            await shot('accueil');
        });
        await t('plus de badge « NOUVEAU » (retiré) : un trésor arrivé ensuite n’en a pas ; ouvert, il est « vu » (et compté)', async () => {
            await addFake(); await redraw(); await page.waitForTimeout(200);
            assert.ok(await page.$('#workspace [data-tr-cell="t2-essai"]'), 'la carte arrivée ensuite');
            assert.equal(await page.$$eval('#workspace .t2-new, #workspace .t2-is-new', l => l.length), 0, 'aucun badge « nouveau »');
            assert.equal(await page.$$eval('#workspace [data-tr-cell]', l => l.filter(c => /^\s*NOUVEAU\s*$/.test(c.lastElementChild?.textContent || '')).length), 0);
            assert.equal((await acc()).seen.includes('t2-essai'), false, 'pas encore vu (le tri « Les nouveaux d’abord » le sait)');
            await page.click('#workspace [data-tr-cell="t2-essai"] .h-tr-card'); await page.waitForSelector('[data-tr-page="t2-essai"] [data-t2e-img]');
            const a = await acc(); assert.ok(a.seen.includes('t2-essai')); assert.equal(a.uses['t2-essai'][0], 1);
            await hub(); assert.equal(await page.$('#workspace [data-tr-cell="t2-essai"] .t2-new'), null);
            // un ancien réglage badge:'off' reste sans effet (et n'est plus gardé) ; le ⋯ n'a plus « Le badge « nouveau » »
            await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('genealogie-tresors-accueil') || '{}'); a.badge = 'off'; localStorage.setItem('genealogie-tresors-accueil', JSON.stringify(a)); window.LCNDA_EXT.tresors.refreshMine(); });
            await page.waitForSelector('#workspace [data-t2-bar]');
            assert.equal(await page.$$eval('#workspace .t2-new', l => l.length), 0);
            assert.equal(await page.evaluate(() => 'badge' in window.LCNDA_EXT.tresorAccueil.prefs()), false, 'badge:off oublié');
            await page.click('#workspace [data-t2-hubmore]'); await page.waitForSelector('.ui-actmenu');
            const items = await page.$$eval('.ui-actmenu button', l => l.map(b => b.textContent));
            assert.ok(!items.some(x => /badge/i.test(x)), JSON.stringify(items)); assert.ok(items.some(x => /Mes étiquettes/.test(x)), 'remplacé par « 🏷 Mes étiquettes… »');
            await page.keyboard.press('Escape'); await page.waitForTimeout(100);
        });
        await t('📌 épingler depuis le menu de la carte, la tuile en haut, × pour retirer, ↶ Annuler', async () => {
            await page.click('#workspace [data-tr-cell="t2-essai"] .h-tr-card', { button: 'right' });
            await page.locator('.ui-actmenu button:visible', { hasText: 'Épingler en haut' }).first().click();
            await page.waitForSelector('#workspace .t2-pins .t2-pin-card[data-tr-open="t2-essai"]');
            assert.deepEqual((await acc()).pins, ['t2-essai']);
            await page.click('#workspace [data-t2-unpin="t2-essai"]'); await page.waitForTimeout(200);
            assert.equal(await page.$('#workspace .t2-pin-card'), null);
            assert.ok(await page.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }), '↶ Annuler dans le message'); await page.waitForTimeout(300);
            assert.ok(await page.$('#workspace .t2-pin-card[data-tr-open="t2-essai"]'), 'revenu par ↶ Annuler');
        });
        await t('📑 en onglet du menu : un raccourci « tresor:… » qui ouvre le trésor ; retiré de la même façon', async () => {
            await open('t2-essai');
            assert.ok(await page.$('[data-tr-page="t2-essai"] [data-t2-tab]'), 'dans le ⋯ de la page');
            await page.evaluate(() => document.querySelector('[data-tr-page="t2-essai"] [data-t2-tab]').click());
            const tab = await page.evaluate(() => window.LCNDA_APP.customTabs().find(x => x.target === 'tresor:t2-essai'));
            assert.ok(tab && /^ct_[a-z0-9]{4,24}$/.test(tab.id), JSON.stringify(tab));
            await page.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await page.waitForTimeout(400);
            await page.evaluate(id => document.querySelector(`.main-nav [data-board="${id}"]`).click(), tab.id);
            await page.waitForSelector('[data-tr-page="t2-essai"] [data-t2e-img]');
            await page.evaluate(() => window.LCNDA_EXT.tresorAccueil.toggleTab('t2-essai'));
            assert.equal(await page.evaluate(() => !!window.LCNDA_APP.customTabs().find(x => x.target === 'tresor:t2-essai')), false);
        });
        await t('trier de A à Z, affichage liste / icônes, descriptions cachées', async () => {
            await hub();
            await page.selectOption('#workspace [data-t2-sort]', 'az'); await page.waitForSelector('#workspace .t2-sorted');
            const titles = await page.$$eval('#workspace .t2-sorted [data-tr-cell] .h-tr-card b', l => l.map(b => b.textContent.trim()));
            assert.ok(titles.length > 20);
            const sorted = [...titles].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' })); assert.deepEqual(titles, sorted);
            assert.equal(new Set(titles).size, titles.length, 'aucun trésor en double');
            await page.fill('#workspace [data-tr-search]', 'zébulon'); await page.waitForTimeout(200);
            assert.equal(await page.$$eval('#workspace [data-tr-cell]:not([hidden])', l => l.length), 1, 'la recherche marche après le tri');
            assert.equal(await page.$eval('#workspace [data-t2-top]', e => e.hidden), true);
            await page.fill('#workspace [data-tr-search]', ''); await page.waitForTimeout(150);
            await page.selectOption('#workspace [data-t2-view]', 'list'); await page.waitForSelector('#workspace [data-tr-hub].t2-view-list');
            await page.selectOption('#workspace [data-t2-view]', 'icons'); await page.waitForSelector('#workspace [data-tr-hub].t2-view-icons');
            assert.equal(await page.$eval('#workspace [data-tr-cell] .h-tr-card small', e => getComputedStyle(e).display), 'none');
            await shot('icones');
            await page.click('#workspace [data-t2-hubmore]'); await page.locator('.ui-actmenu button:visible', { hasText: 'descriptions' }).first().click(); await page.waitForTimeout(200);
            assert.equal((await acc()).desc, 'off');
            await page.evaluate(() => { const a = window.LCNDA_EXT.tresorAccueil, p = a.prefs(); delete p.sort; delete p.view; delete p.desc; a.save(p); window.LCNDA_EXT.tresors.refreshMine(); });
        });
        await t('🎁 trésor du jour : toujours le même (choisi), au hasard (🎲 un autre)', async () => {
            await page.evaluate(() => { const a = window.LCNDA_EXT.tresorAccueil, p = a.prefs(); p.daily = {mode: 'fixed', key: 't2-essai'}; a.save(p); window.LCNDA_EXT.tresors.refreshMine(); });
            await page.waitForSelector('#workspace [data-t2-daily="t2-essai"]');
            assert.equal(await page.$('#workspace [data-t2-daily-next]'), null);
            await page.evaluate(() => { const a = window.LCNDA_EXT.tresorAccueil, p = a.prefs(); p.daily = {mode: 'random'}; a.save(p); window.LCNDA_EXT.tresors.refreshMine(); });
            const seen = new Set(); for (let i = 0; i < 4; i++) { seen.add(await page.$eval('#workspace [data-t2-daily]', e => e.dataset.t2Daily)); await page.click('#workspace [data-t2-daily-next]'); await page.waitForTimeout(120); }
            assert.ok(seen.size >= 2, 'un autre trésor');
            await page.click('#workspace [data-t2-daily-set]'); await page.locator('.ui-actmenu button:visible', { hasText: 'Pas de trésor du jour' }).first().click(); await page.waitForTimeout(200);
            assert.equal(await page.$('#workspace [data-t2-daily]'), null);
            await page.evaluate(() => { const a = window.LCNDA_EXT.tresorAccueil, p = a.prefs(); delete p.daily; a.save(p); window.LCNDA_EXT.tresors.refreshMine(); });
        });
        await t('🖼 portraits : sections dans « ⚙ Réglages de ce trésor », ronds, sépia, silhouette', async () => {
            await open('t2-essai');
            assert.ok(await page.evaluate(() => typeof window.LCNDA_EXT.tresorPanel === 'function'), 'le panneau commun (T1)');
            await page.evaluate(() => window.LCNDA_EXT.tresorPanel('t2-essai'));
            await page.waitForSelector('[data-trp-sec="t2-portraits"] [data-t2-set="shape"]');
            assert.ok(await page.$('[data-trp-sec="t2-impression"]')); assert.ok(await page.$('[data-trp-sec="t2-styles"] [data-t2-preset]'));
            await page.click('[data-trp-sec="t2-portraits"] [data-t2-set="shape"][data-v="round"]');
            await page.click('[data-trp-sec="t2-portraits"] [data-t2-set="tone"][data-v="sepia"]');
            await page.click('[data-trp-sec="t2-portraits"] [data-t2-set="none"][data-v="silhouette"]');
            assert.deepEqual((await app())['t2-essai'], { shape: 'round', tone: 'sepia', none: 'silhouette' });
            await page.click('[data-trp-sec="t2-portraits"] [data-t2-undo]');
            assert.deepEqual((await app())['t2-essai'], { shape: 'round', tone: 'sepia' }, '↶ Annuler');
            await page.click('[data-trp-sec="t2-portraits"] [data-t2-set="none"][data-v="silhouette"]');
            await page.evaluate(() => document.querySelector('.trp-pop [data-trp-close], [data-trp-close]')?.click());
            await open('t2-essai');
            const img = await page.$eval('[data-t2e-img]', e => ({ src: e.getAttribute('src').slice(0, 40), t2: e.src.includes('data-t2pt'), br: getComputedStyle(e).borderRadius, f: getComputedStyle(e).filter }));
            assert.ok(img.t2 && /^data:image\/svg/.test(img.src), JSON.stringify(img)); assert.equal(img.br, '50%'); assert.match(img.f, /sepia/);
            await shot('portrait');
        });
        await t('🎨 styles tout prêts : dans « Design de ce trésor… », posés et ↶ Annuler', async () => {
            await page.evaluate(() => window.LCNDA_EXT.tresorDesign.open('t2-essai')); await page.waitForSelector('.trd-pop [data-t2-preset="parchemin"]');
            await page.click('.trd-pop [data-t2-preset="parchemin"]'); await page.waitForTimeout(200);
            assert.ok(await page.$('[data-tr-page="t2-essai"].trd-preset-parchemin'));
            const d = await page.evaluate(() => window.LCNDA_EXT.tresorDesign.read()['t2-essai']); assert.equal(d.preset, 'parchemin'); assert.equal(d.font, 'garamond');
            assert.equal(await page.$eval('.trd-pop [data-t2-preset="parchemin"]', e => e.getAttribute('aria-pressed')), 'true');
            assert.match(await page.evaluate(() => window.LCNDA_EXT.tresorDesign.printParts(document.querySelector('[data-tr-page] [data-tr-body]')).css), /radial-gradient/);
            await page.click('.trd-pop [data-trd-undo]'); await page.waitForTimeout(150);
            assert.equal(await page.$('[data-tr-page="t2-essai"].trd-preset-parchemin'), null);
            await page.click('.trd-pop [data-trd-close]');
        });
        await t('🖨 impression : papier, marges, en-tête, numéros et page de garde arrivent dans la fenêtre « Imprimer »', async () => {
            await page.evaluate(() => { const T2 = window.LCNDA_EXT.tresorT2, t = T2.read(); t['t2-essai'] = {...t['t2-essai'], paper: 'A5', head: 'Famille · {titre}', num: 'right', cover: true, coverTitle: 'Le livre de Zébulon'}; T2.write(t); });
            await stubPrint();
            await page.click('[data-tr-page="t2-essai"] [data-tr-print]'); await page.waitForFunction(() => window.__t2print);
            const p = await page.evaluate(() => window.__t2print);
            assert.equal(p.opts.paper, 'A5'); assert.equal(p.opts.margin, 12);
            assert.match(p.html, /class="t2-cover"/); assert.match(p.html, /Le livre de Zébulon/); assert.match(p.html, /@bottom-right\{content:counter\(page\)/); assert.match(p.html, /Famille · Zébulon/);
            assert.match(p.html, /sepia/, 'le ton des portraits à l’impression');
            await unstubPrint();
        });
        await t('📚 livret : la fenêtre, deux chapitres, imprimé (sommaire) et dans l’atelier de mise en page (sommaire automatique)', async () => {
            await hub(); await page.click('#workspace [data-t2-livret]'); await page.waitForSelector('dialog.t2-livret[open]');
            await page.fill('dialog.t2-livret [data-t2l-q]', 'zébulon'); await page.check('dialog.t2-livret [data-t2l-k="t2-essai"]');
            await page.fill('dialog.t2-livret [data-t2l-q]', ''); await page.check('dialog.t2-livret [data-t2l-k="prenoms-sauts"]');
            assert.equal(await page.$$eval('dialog.t2-livret [data-t2l-c]', l => l.length), 2);
            await page.click('dialog.t2-livret [data-t2l-up="prenoms-sauts"]');
            assert.deepEqual(await page.$$eval('dialog.t2-livret [data-t2l-c]', l => l.map(x => x.dataset.t2lC)), ['prenoms-sauts', 't2-essai']);
            await page.fill('dialog.t2-livret [name="t2l_title"]', 'Livret d’essai');
            await stubPrint();
            await page.click('dialog.t2-livret [data-t2l-go="print"]'); await page.waitForFunction(() => window.__t2print, null, { timeout: 40000 });
            const p = await page.evaluate(() => window.__t2print);
            assert.match(p.html, /class="t2-toc"/); assert.equal((p.html.match(/class="t2-ch"/g) || []).length, 2);
            assert.match(p.html, /Livret d’essai/); assert.match(p.html, /Arbre/); assert.doesNotMatch(p.html, /<button/);
            assert.equal(await page.$('.t2-off'), null, 'rien ne reste hors de l’écran');
            await unstubPrint();
            const L = await page.evaluate(async () => { const K = window.LCNDA_EXT.layoutKit, orig = K.openEditor; let doc = null; K.openEditor = async o => { doc = o.doc; }; try { const ch = await window.LCNDA_EXT.tresorLivret.build(['t2-essai']); await window.LCNDA_EXT.tresorLivret.toLayout({title: 'Livret', sub: '', cover: true, toc: true}, ch); } finally { K.openEditor = orig; }
                const items = doc.pages.flatMap(pg => pg.items); return {pages: doc.pages.length, toc: items.some(i => i.auto === 'toc'), chap: items.some(i => /ps-chapter/.test(i.html || '') && /Zébulon/.test(i.html)), frame: items.some(i => i.type === 'frame' && /^data:image\/svg\+xml;base64,/.test(i.src || '')), text: items.some(i => /Les ancêtres/.test(i.html || ''))}; });
            assert.ok(L.pages >= 3 && L.toc && L.chap && L.frame && L.text, JSON.stringify(L));
            assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-livret')).keys.length === 2), 'le dernier livret gardé');
        });
        await t('à 390 px, clair et sombre : rien ne déborde (accueil, livret, page)', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            await page.evaluate(() => { const a = window.LCNDA_EXT.tresorAccueil, p = a.prefs(); p.view = 'list'; a.save(p); });
            await hub(); let o = await overflow(); assert.equal(o.scroll, 0, JSON.stringify(o)); assert.deepEqual(o.over, []);
            await shot('accueil-390');
            await page.click('#workspace [data-t2-livret]'); await page.waitForSelector('dialog.t2-livret[open]');
            o = await overflow(); assert.deepEqual(o.over, [], 'livret à 390 px'); await shot('livret-390');
            await page.click('dialog.t2-livret [data-t2l-x]');
            const before = await page.evaluate(() => { const b = localStorage.getItem('genealogie-design'); const d = window.LCNDA_APP.readDesignSettings(); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); return b; });
            await hub(); o = await overflow(); assert.equal(o.scroll, 0); assert.deepEqual(o.over, []);
            const bg = await page.$eval('#workspace .t2-daily-card', e => getComputedStyle(e).backgroundColor); assert.notEqual(bg, 'rgb(255, 255, 255)', 'fond sombre');
            await shot('accueil-390-sombre');
            await open('t2-essai'); o = await overflow(); assert.equal(o.scroll, 0, JSON.stringify(o));
            await page.evaluate(b => { if (b == null) localStorage.removeItem('genealogie-design'); else localStorage.setItem('genealogie-design', b); window.LCNDA_APP.applyDesign(); }, before);
            await page.setViewportSize({ width: 1300, height: 900 });
        });
        await t('en anglais : la barre et le trésor du jour traduits', async () => {
            await page.evaluate(() => window.LCNDA_I18N.setLang('en')); await page.waitForFunction(() => window.LCNDA_I18N.lang === 'en');
            await hub();
            assert.equal(await page.$eval('#workspace [data-t2-bar] .t2-hb span', e => e.textContent.trim()), 'Sort');
            assert.match(await page.$eval('#workspace .t2-daily-lab', e => e.textContent), /Treasure of the day/);
            await page.evaluate(() => window.LCNDA_I18N.setLang('fr')); await page.waitForFunction(() => window.LCNDA_I18N.lang === 'fr');
        });
        await t('en consultation : épinglés et trésor du jour se voient, rien pour les changer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await hub();
            assert.equal(await page.$('#workspace [data-t2-bar]'), null);
            assert.ok(await page.$('#workspace .t2-pin-card')); assert.equal(await page.$('#workspace [data-t2-unpin]'), null);
            assert.equal(await page.$('#workspace [data-t2-daily-set]'), null);
            await open('t2-essai'); assert.equal(await page.$('[data-tr-page] [data-t2-pin], [data-tr-page] [data-t2-tab]'), null);
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.tresorT2.openDialog('t2-essai')), null);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('les réglages sont listés (💾 Réglages enregistrés, défaut du site, inventaire)', () => {
            const api = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8'), appjs = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8'), inv = fs.readFileSync(path.join(appRoot, 'docs/reglages-inventaire.md'), 'utf8');
            for (const k of ['genealogie-tresors-apparence', 'genealogie-tresors-accueil', 'genealogie-tresors-livret']) for (const [n, s] of [['api.php', api], ['app.js', appjs], ['inventaire', inv]]) assert.ok(s.includes(k), `${k} dans ${n}`);
        });
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors T2 (portraits, styles, impression, accueil, livret) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
