'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — 🏷 « Mes étiquettes » (assets/js/heritage-tresors-etiquettes.js, heritage-tresors-t2-accueil.js, tresors-t2.css) :
 *   node tests/test-tresors-etiquettes.js
 * Arbre d'essai : tests/tresors-design-seed.php (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *  - le badge « NOUVEAU » est parti (même pour un trésor arrivé ensuite) ; le ⋯ de l'accueil propose « 🏷 Mes étiquettes… » ;
 *  - une étiquette créée avec les réglages avancés (police, couleur du texte, majuscules, trait, épaisseur, coins, ombre,
 *    « 🖌 Plus de traits… ») : l'aperçu suit, posée sur 2 cartes ; par le ⋯ d'une carte (« 🏷 Étiquette ▸ », Retirer + ↶) ;
 *    sur tout un dossier ; sur un trésor à moi (« À MOI » gardé) ;
 *  - 🗑 dans « Mes étiquettes » puis « ↶ Annuler » ; le texte « <img src=x onerror=alert(1)> » reste du texte partout ;
 *  - jamais sur le ⋯ d'une carte (toutes les places) ; en consultation : visibles, rien pour changer ;
 *  - 390 px : rien ne déborde (accueil et panneau) ; aucune erreur dans la console.
 * ET_SHOTS=dossier : des captures.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-et-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
const SHOTS = process.env.ET_SHOTS || '';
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
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorAccueil && window.LCNDA_EXT.tresorEtiquettes && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 });
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const hub = async () => { await page.evaluate(() => { history.pushState(null, '', '#tresors'); window.LCNDA_APP.setModule('tresors'); }); await page.waitForSelector('#workspace [data-tr-hub] .h-tr-card'); await page.waitForTimeout(250); };
        const redraw = async () => { await page.evaluate(() => window.LCNDA_EXT.tresors.refreshMine()); await page.waitForTimeout(200); };
        const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
        const labels = () => page.evaluate(() => (JSON.parse(localStorage.getItem('genealogie-tresors-accueil') || '{}').labels || { defs: [], on: {} }));
        const undoToast = async () => { assert.ok(await page.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }), '↶ Annuler dans le message'); await page.waitForTimeout(300); };
        const menuClick = async re => { await page.waitForSelector('.ui-actmenu'); const b = page.locator('.ui-actmenu button:visible', { hasText: re }).last(); await b.click(); await page.waitForTimeout(150); };
        const openPanel = async () => { await page.click('#workspace [data-t2-hubmore]'); await menuClick(/Mes étiquettes/); await page.waitForSelector('dialog.t2et-dlg[open]'); };
        const closePanel = async () => { await page.click('dialog.t2et-dlg [data-t2et-x]'); await page.waitForTimeout(150); };
        const overflow = sel => page.evaluate(s => { const W = document.documentElement.clientWidth, out = [];
            document.querySelectorAll(s).forEach(e => { const dt = e.closest('details'); if (dt && !dt.open && !e.closest('summary')) return; if (e.closest('select, option, svg')) return; const b = e.getBoundingClientRect(), clip = e.closest('.t2et-clip')?.getBoundingClientRect(), right = clip ? Math.min(b.right, clip.right) : b.right; // (le coin en biais est rogné par son cadre : seule la partie visible compte)
                if (b.width && right > W + 1) out.push(`${e.tagName}.${String(e.className || '').slice(0, 40)} ${Math.round(b.right)}`); });
            return { scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, over: out.slice(0, 6) }; }, sel);
        /** les étiquettes posées sur le ⋯ ou le ☆ d'une carte (les rectangles qui se croisent) */
        const covers = () => page.evaluate(() => { const out = [];
            document.querySelectorAll('#workspace [data-tr-cell].has-t2et').forEach(c => { const l = c.querySelector('.t2et').getBoundingClientRect();
                c.querySelectorAll('.h-tr-more, .h-tr-fav').forEach(b => { const r = b.getBoundingClientRect(); if (l.left < r.right && l.right > r.left && l.top < r.bottom && l.bottom > r.top) out.push(`${c.dataset.trCell} ${b.className}`); }); });
            return out; });
        let k1 = '', k2 = '', k3 = '', id1 = '';

        await t('le badge « NOUVEAU » est parti, même pour un trésor arrivé après la première visite ; le ⋯ propose « 🏷 Mes étiquettes… »', async () => {
            await hub();
            await page.evaluate(() => { const ext = window.LCNDA_EXT; ext.tresorFeatures.push({key: 'et-essai', group: 'outils', icon: '🧪', title: 'Zébulon, essai étiquettes', desc: 'Un trésor pour l’essai.', render: async host => { host.innerHTML = '<p>Essai</p>'; }}); });
            await redraw();
            assert.ok(await page.$('#workspace [data-tr-cell="et-essai"]'));
            assert.equal(await page.$$eval('#workspace .t2-new, #workspace .t2-is-new', l => l.length), 0, 'aucun badge');
            assert.equal(await page.evaluate(() => /NOUVEAU/.test(document.querySelector('#workspace [data-tr-hub]').innerText)), false, 'le mot NOUVEAU n’apparaît plus');
            await page.click('#workspace [data-t2-hubmore]'); await page.waitForSelector('.ui-actmenu');
            const items = await page.$$eval('.ui-actmenu button', l => l.map(b => b.textContent));
            assert.ok(!items.some(x => /badge/i.test(x)), JSON.stringify(items)); assert.ok(items.some(x => /Mes étiquettes/.test(x)));
            await page.keyboard.press('Escape'); await page.waitForTimeout(100);
            [k1, k2, k3] = await page.$$eval('#workspace [data-tr-hub] .h-tr-sec:not(.is-mes) [data-tr-cell]', l => l.slice(0, 3).map(c => c.dataset.trCell));
            assert.ok(k1 && k2 && k3);
        });

        await t('créer une étiquette avec les réglages avancés (aperçu en direct, « 🖌 Plus de traits… ») et la poser sur 2 cartes', async () => {
            await openPanel();
            await page.fill('dialog.t2et-dlg [data-t2et-text]', 'Pour Noël');
            await page.click('dialog.t2et-dlg [data-t2et-col="#2f9e44"]');
            await page.click('dialog.t2et-dlg [data-t2et-seg="size"] [data-v="l"]');
            await page.click('dialog.t2et-dlg [data-t2et-seg="pos"] [data-v="tr"]');
            assert.match(await page.$eval('dialog.t2et-dlg [data-t2et-pc="pos"]', e => e.textContent), /✓ discrète · ✗ dépasse/);
            await page.click('dialog.t2et-dlg [data-t2et-seg="pos"] [data-v="diag"]');
            assert.match(await page.$eval('dialog.t2et-dlg [data-t2et-pc="pos"]', e => e.textContent), /✓ se voit de loin · ✗ texte court seulement/);
            await page.click('dialog.t2et-dlg [data-t2et-seg="pos"] [data-v="tr"]');
            await page.click('dialog.t2et-dlg [data-t2et-adv] summary');
            await page.selectOption('dialog.t2et-dlg [data-t2et-sel="font"]', 'serif');
            await page.selectOption('dialog.t2et-dlg [data-t2et-sel="fg"]', 'black');
            await page.check('dialog.t2et-dlg [data-t2et-caps]');
            // 🖌 Plus de traits… : le choix des 🖌 Cadres
            await page.click('dialog.t2et-dlg [data-t2et-more]'); await page.waitForSelector('.cadre-pick');
            const drawn = await page.evaluate(() => { const b = document.querySelector('.cadre-pick [data-cadre-set]'); const v = b.dataset.v; b.click(); return v; });
            await page.waitForTimeout(150);
            assert.equal(await page.$('.cadre-pick'), null, 'fermé après le choix');
            const pd = await page.$eval('dialog.t2et-dlg [data-t2et-prev] .t2et', e => ({ bi: getComputedStyle(e).borderImageSource }));
            assert.match(pd.bi, /url\(/, `trait dessiné « ${drawn} » dans l’aperçu`);
            assert.notEqual(await page.$eval('dialog.t2et-dlg [data-t2et-traitname]', e => e.textContent.trim()), '');
            await page.click('dialog.t2et-dlg [data-t2et-seg="trait"] [data-v="dashed"]');
            await page.selectOption('dialog.t2et-dlg [data-t2et-sel="bw"]', '3');
            await page.selectOption('dialog.t2et-dlg [data-t2et-sel="rad"]', '20');
            await page.selectOption('dialog.t2et-dlg [data-t2et-sel="sh"]', 'none');
            const pv = await page.$eval('dialog.t2et-dlg [data-t2et-prev] .t2et', e => { const s = getComputedStyle(e); return { text: e.textContent, tt: s.textTransform, ff: s.fontFamily, bs: s.borderTopStyle, bw: s.borderTopWidth, br: s.borderTopLeftRadius, color: s.color, bg: s.backgroundColor, sh: s.boxShadow, fs: s.fontSize, cls: e.className }; });
            assert.equal(pv.text, 'Pour Noël'); assert.equal(pv.tt, 'uppercase'); assert.match(pv.ff, /Georgia/); assert.equal(pv.bs, 'dashed'); assert.equal(pv.bw, '3px'); assert.equal(pv.br, '20px');
            assert.equal(pv.color, 'rgb(8, 8, 8)'); assert.equal(pv.bg, 'rgb(47, 158, 68)'); assert.equal(pv.sh, 'none'); assert.equal(pv.fs, '16px'); assert.match(pv.cls, /t2et-tr/);
            assert.match(await page.$eval('dialog.t2et-dlg [data-t2et-save]', e => e.textContent), /Enregistrer « Pour Noël »/);
            // sur 2 cartes choisies
            await page.check(`dialog.t2et-dlg [data-t2et-k="${k1}"]`); await page.check(`dialog.t2et-dlg [data-t2et-k="${k2}"]`);
            await shot('panneau');
            await page.click('dialog.t2et-dlg [data-t2et-save]'); await page.waitForTimeout(300);
            const L = await labels();
            assert.equal(L.defs.length, 1); const d = L.defs[0]; id1 = d.id;
            assert.deepEqual({ ...d, id: '' }, { id: '', text: 'Pour Noël', color: '#2f9e44', size: 'l', pos: 'tr', font: 'serif', fg: 'black', caps: true, trait: 'dashed', bw: 3, rad: 20, sh: 'none' });
            assert.equal(L.on[k1], id1); assert.equal(L.on[k2], id1); assert.equal(Object.keys(L.on).length, 2);
            assert.match(await page.$eval(`dialog.t2et-dlg [data-t2et-row="${id1}"] .t2et-cnt`, e => e.textContent), /2 trésors/);
            await closePanel();
            const onCards = await page.$$eval('#workspace [data-tr-cell] > .t2et', l => l.map(e => [e.closest('[data-tr-cell]').dataset.trCell, e.textContent]));
            assert.deepEqual(onCards.sort(), [[k1, 'Pour Noël'], [k2, 'Pour Noël']].sort());
            assert.deepEqual(await covers(), [], 'le ⋯ et le ☆ restent libres');
            await shot('accueil');
        });

        await t('par le ⋯ d’une carte : « 🏷 Étiquette ▸ » pose une étiquette existante ; « Retirer » puis ↶ Annuler', async () => {
            await page.click(`#workspace [data-tr-more="${k3}"]`);
            await menuClick(/Étiquette ▸/);
            const sub = await page.$$eval('.ui-actmenu button', l => l.map(b => b.textContent.trim()));
            assert.ok(sub.some(x => /Pour Noël/.test(x)) && sub.some(x => /Nouvelle…/.test(x)), JSON.stringify(sub));
            assert.ok(!sub.some(x => /Retirer/.test(x)), 'rien à retirer encore');
            await menuClick(/Pour Noël/);
            assert.equal((await labels()).on[k3], id1);
            assert.ok(await page.$(`#workspace [data-tr-cell="${k3}"] > .t2et`));
            await page.click(`#workspace [data-tr-cell="${k3}"] .h-tr-card`, { button: 'right' });
            await menuClick(/Étiquette ▸/); await menuClick(/^\s*✕?\s*Retirer/);
            assert.equal((await labels()).on[k3], undefined);
            assert.equal(await page.$(`#workspace [data-tr-cell="${k3}"] > .t2et`), null);
            await undoToast();
            assert.equal((await labels()).on[k3], id1, 'revenue par ↶ Annuler');
            // « ＋ Nouvelle… » ouvre le panneau avec cette carte déjà cochée
            await page.click(`#workspace [data-tr-more="${k3}"]`); await menuClick(/Étiquette ▸/); await menuClick(/Nouvelle…/);
            await page.waitForSelector('dialog.t2et-dlg[open]');
            assert.equal(await page.$eval(`dialog.t2et-dlg [data-t2et-k="${k3}"]`, e => e.checked), true);
            await closePanel();
        });

        await t('sur tout un dossier, et sur un trésor à moi (« À MOI » gardé)', async () => {
            const folder = await page.evaluate(() => (document.querySelector('#workspace [data-tr-hub]').__t2folders || []).find(x => x[0] && x[1].length >= 2));
            assert.ok(folder, 'un dossier');
            await openPanel();
            await page.fill('dialog.t2et-dlg [data-t2et-text]', 'Fini !');
            await page.click('dialog.t2et-dlg [data-t2et-col="#1971c2"]');
            await page.click('dialog.t2et-dlg [data-t2et-seg="pos"] [data-v="br"]');
            await page.click('dialog.t2et-dlg [data-t2et-seg="on"] [data-v="folder"]');
            await page.selectOption('dialog.t2et-dlg [data-t2et-folder]', folder[0]);
            await page.click('dialog.t2et-dlg [data-t2et-save]'); await page.waitForTimeout(300);
            const L = await labels(), d2 = L.defs.find(d => d.text === 'Fini !');
            assert.ok(d2); for (const k of folder[1]) assert.equal(L.on[k], d2.id, `${k} dans le dossier « ${folder[0]} »`);
            await closePanel();
            // un trésor à moi (mt-<id>)
            const mk = await page.evaluate(async () => { const M = window.LCNDA_EXT.tresorMes; await M.ready(); const it = await M.save({name: 'Le carnet VALOMBRE', icon: '🪄', data: M.blank()}, {label: 'essai'}); window.LCNDA_EXT.tresors.refreshMine(); return M.keyOf(it.id); });
            await page.waitForSelector(`#workspace [data-tr-cell="${mk}"]`);
            assert.ok(await page.evaluate(([k, id]) => window.LCNDA_EXT.tresorEtiquettes.assign([k], id), [mk, id1]));
            await page.waitForSelector(`#workspace [data-tr-cell="${mk}"] > .t2et`);
            assert.ok(await page.$(`#workspace [data-tr-cell="${mk}"] .h-tr-mine-tag`), '« À MOI » toujours là');
            assert.deepEqual(await covers(), []);
        });

        await t('🗑 dans « Mes étiquettes » puis ↶ Annuler : l’étiquette et ses cartes reviennent', async () => {
            const before = await labels(), d2 = before.defs.find(d => d.text === 'Fini !'), n = Object.values(before.on).filter(x => x === d2.id).length;
            await openPanel();
            await page.click(`dialog.t2et-dlg [data-t2et-row="${d2.id}"] [data-t2et-del]`); await page.waitForTimeout(200);
            const mid = await labels();
            assert.equal(mid.defs.some(d => d.id === d2.id), false); assert.equal(Object.values(mid.on).filter(x => x === d2.id).length, 0);
            assert.equal(await page.$(`dialog.t2et-dlg [data-t2et-row="${d2.id}"]`), null);
            await undoToast();
            assert.deepEqual(await labels(), before);
            assert.ok(await page.$(`dialog.t2et-dlg [data-t2et-row="${d2.id}"]`), 'revenue dans la liste');
            assert.ok(n > 0);
            // ✎ puis ⧉
            await page.click(`dialog.t2et-dlg [data-t2et-row="${id1}"] [data-t2et-edit]`);
            assert.equal(await page.$eval('dialog.t2et-dlg [data-t2et-text]', e => e.value), 'Pour Noël');
            assert.match(await page.$eval('dialog.t2et-dlg [data-t2et-save]', e => e.textContent), /changements/);
            await page.click(`dialog.t2et-dlg [data-t2et-row="${id1}"] [data-t2et-dup]`); await page.waitForTimeout(150);
            assert.ok((await labels()).defs.some(d => d.text === 'Pour Noël (copie)'));
            await undoToast();
            assert.equal((await labels()).defs.some(d => d.text === 'Pour Noël (copie)'), false);
            await closePanel();
        });

        await t('le texte « <img src=x onerror=alert(1)> » reste du texte (cartes, liste, menu, message)', async () => {
            const evil = '<img src=x onerror=alert(1)>';
            await openPanel();
            await page.fill('dialog.t2et-dlg [data-t2et-text]', evil);
            assert.equal(await page.$eval('dialog.t2et-dlg [data-t2et-prev] .t2et', e => e.textContent), evil);
            await page.click('dialog.t2et-dlg [data-t2et-seg="pos"] [data-v="band"]');
            await page.check(`dialog.t2et-dlg [data-t2et-k="${k1}"]`);
            await page.click('dialog.t2et-dlg [data-t2et-save]'); await page.waitForTimeout(300);
            const L = await labels(), d = L.defs.find(x => x.text === evil); assert.ok(d); assert.equal(L.on[k1], d.id);
            assert.equal(await page.$eval(`dialog.t2et-dlg [data-t2et-row="${d.id}"] .t2et`, e => e.textContent), evil);
            await closePanel();
            assert.equal(await page.$eval(`#workspace [data-tr-cell="${k1}"] > .t2et`, e => e.textContent), evil);
            await page.click(`#workspace [data-tr-more="${k2}"]`); await menuClick(/Étiquette ▸/);
            assert.ok(await page.evaluate(e => [...document.querySelectorAll('.ui-actmenu button')].some(b => b.textContent.includes(e)), evil));
            await page.keyboard.press('Escape'); await page.waitForTimeout(100);
            assert.equal(await page.evaluate(() => document.querySelectorAll('img[src="x"], [onerror]').length), 0, 'aucune image injectée');
            assert.ok(await page.evaluate(e => [...document.querySelectorAll('.toast')].some(x => x.textContent.includes(e)), evil), 'le message montre le texte tel quel');
            assert.deepEqual(await covers(), []);
        });

        await t('jamais sur le ⋯ ni le ☆ : chaque place, en grandes cartes, petites cartes, liste et icônes', async () => {
            const bad = [];
            for (const view of ['', 'small', 'list', 'icons']) {
                for (const pos of ['tl', 'tr', 'bl', 'br', 'band', 'diag']) {
                    await page.evaluate(([v, p, id]) => { const A = window.LCNDA_EXT.tresorAccueil, q = A.prefs(); q.labels.defs.forEach(d => { d.pos = p; d.size = 'l'; d.text = d.id === id ? 'Pour Noël avec Mamie DURAND' : d.text; }); if (v) q.view = v; else delete q.view; A.save(q); window.LCNDA_EXT.tresors.refreshMine(); }, [view, pos, id1]);
                    await page.waitForTimeout(120);
                    const c = await covers(); if (c.length) bad.push(`${view || 'grandes'}/${pos} : ${c.join(', ')}`);
                }
            }
            assert.deepEqual(bad, []);
            await page.evaluate(id => { const A = window.LCNDA_EXT.tresorAccueil, q = A.prefs(); delete q.view; q.labels.defs.forEach(d => { if (d.id === id) { d.pos = 'tr'; d.text = 'Pour Noël'; } }); A.save(q); window.LCNDA_EXT.tresors.refreshMine(); }, id1);
        });

        await t('à 390 px : rien ne déborde (accueil avec étiquettes, panneau)', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            await page.evaluate(() => { const A = window.LCNDA_EXT.tresorAccueil, q = A.prefs(); q.labels.defs[0].pos = 'diag'; A.save(q); });
            await hub();
            let o = await overflow('#workspace *'); assert.equal(o.scroll, 0, JSON.stringify(o)); assert.deepEqual(o.over, []);
            assert.deepEqual(await covers(), []);
            await shot('accueil-390');
            await openPanel(); await page.click('dialog.t2et-dlg [data-t2et-adv] summary'); await page.waitForTimeout(150);
            o = await overflow('dialog.t2et-dlg[open] *'); assert.equal(o.scroll, 0, JSON.stringify(o)); assert.deepEqual(o.over, []);
            await shot('panneau-390');
            await closePanel();
            await page.evaluate(() => { const A = window.LCNDA_EXT.tresorAccueil, q = A.prefs(); q.labels.defs[0].pos = 'tr'; A.save(q); });
            await page.setViewportSize({ width: 1300, height: 900 });
        });

        await t('en consultation : les étiquettes se voient, rien pour les changer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await hub();
            assert.ok(await page.$$eval('#workspace [data-tr-cell] > .t2et, #workspace [data-tr-cell] > .t2et-clip', l => l.length) >= 3, 'visibles');
            assert.equal(await page.$('#workspace [data-t2-bar]'), null);
            await page.click(`#workspace [data-tr-cell="${k1}"] .h-tr-card`, { button: 'right' });
            await page.waitForTimeout(200);
            assert.equal(await page.evaluate(() => [...document.querySelectorAll('.ui-actmenu button')].some(b => /Étiquette/.test(b.textContent))), false, 'pas de « 🏷 Étiquette ▸ »');
            await page.keyboard.press('Escape');
            const before = await labels();
            const res = await page.evaluate(([k, id]) => { const E = window.LCNDA_EXT.tresorEtiquettes; return {open: E.open() === null, assign: E.assign([k], id), remove: E.remove(id), un: E.unassign(k)}; }, [k3, id1]);
            assert.deepEqual(res, { open: true, assign: false, remove: false, un: false });
            assert.deepEqual(await labels(), before, 'rien n’a changé');
            assert.equal(await page.$('dialog.t2et-dlg'), null);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors : 🏷 mes étiquettes : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
