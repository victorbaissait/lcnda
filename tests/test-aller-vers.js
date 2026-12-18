/**
 * 🔗 « Aller vers… » dans le ⋯ des listes (app-aller-vers.js ; maquette docs/design/menu-aller-vers.html).
 *  1. La ligne est dans le ⋯ de la barre d'une liste, entre « 🖼 Cadres… » et « ⚙️ Réorganiser cette barre… ».
 *  2. Le petit menu : « Tes raccourcis · … », 4 raccourcis au départ, « ⚙ Choisir mes raccourcis… » ; un clic y va.
 *  3. La fenêtre : cocher, Enregistrer → le raccourci est là ; « ↶ Annuler » remet comme avant.
 *  4. « Pour ce ⋯ seulement » : une autre liste n'est pas touchée ; un point bleu sur la ligne.
 *  5. Clavier : → ouvre, ↑ ↓ dedans, ← et Échap referment le petit menu seulement.
 *  6. Consultation (lecture seule) : pas de « Choisir mes raccourcis… », jamais un outil de modification ni Réglages.
 *  7. 390 px : rien ne déborde (le petit menu s'ouvre dessous, la fenêtre tient).
 *  8. Aucune erreur dans la console.
 * Lancer : node tests/test-aller-vers.js
 */
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : essai sauté'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-av-'));
    const dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->prepare('INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)')->execute(['Jeanne', 'MAZAUD', 'female']);
$p->prepare('INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)')->execute(['Pierre', 'LACOMBE', 'male']);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const kf = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; echo kiosk_path();`], {cwd: appRoot, encoding: 'utf8', env});
    const kioskFile = kf.stdout.trim().split('\n').pop();
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { if (d.type() === 'beforeunload') { d.accept(); return; } errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const open = async (w, h) => {
        const p = await browser.newPage({viewport: {width: w, height: h}}); watch(p);
        await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.fulfill({status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')}));
        await p.goto(base, {timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_UI?.allerVers && window.LCNDA_EXT?.openDialog, null, {timeout: 60000}); await p.waitForTimeout(300);
        return p;
    };
    const list = async (p, type) => { await p.evaluate(async ty => { const A = window.LCNDA_APP; document.querySelectorAll('dialog[open]').forEach(d => d.close()); A.state.listType = ty; await A.setModule('listes'); }, type); await p.waitForSelector('#workspace [data-bar-key] details.ui-ph-more > summary', {timeout: 20000}); await p.waitForTimeout(250); };
    const openMore = async p => { await p.locator('#workspace [data-bar-key] details.ui-ph-more > summary').first().click(); await p.waitForSelector('.ui-actmenu', {timeout: 5000}); };
    const menuRows = p => p.evaluate(() => [...document.querySelectorAll('.ui-actmenu:not(.av-sub) > button')].map(b => ({key: b.dataset.menuKey || '', text: b.querySelector('b')?.textContent || b.textContent.trim(), dot: !!b.querySelector('.av-dot'), dotTitle: b.querySelector('.av-dot')?.title || ''})));
    const openSub = async p => { await p.locator('.ui-actmenu [data-menu-key="aller-vers"]').click(); await p.waitForSelector('.av-sub', {timeout: 5000}); };
    const subInfo = p => p.evaluate(() => { const s = document.querySelector('.av-sub'); if (!s) return null; return {head: s.querySelector('.av-sub-t')?.textContent || '', items: [...s.querySelectorAll('[data-av-go]')].map(b => ({t: b.dataset.avGo, label: b.querySelector('b').textContent})), cfg: !!s.querySelector('[data-av-cfg]'), role: s.getAttribute('role'), roles: [...s.querySelectorAll('button')].every(b => b.getAttribute('role') === 'menuitem')}; });
    const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');

    const p = await open(1280, 900);
    await t('1. La ligne « 🔗 Aller vers… » est dans le ⋯ d’une liste, avant « Réorganiser cette barre… »', async () => {
        await list(p, 'events'); await openMore(p);
        const rows = await menuRows(p), keys = rows.map(x => x.key), texts = rows.map(x => x.text);
        const i = keys.indexOf('aller-vers'), cfg = texts.findIndex(x => /Réorganiser cette barre/.test(x)), cad = texts.findIndex(x => /Cadres/.test(x));
        assert.ok(i >= 0, 'la ligne est là : ' + texts.join(' | '));
        assert.equal(rows[i].text, 'Aller vers…');
        assert.ok(cfg === i + 1, 'juste avant « Réorganiser cette barre… » : ' + texts.join(' | '));
        if (cad >= 0) assert.ok(cad < i, 'après « Cadres… »');
        const a = await p.evaluate(() => { const b = document.querySelector('.ui-actmenu [data-menu-key="aller-vers"]'), r = b.getBoundingClientRect(); return {role: b.getAttribute('role'), pop: b.getAttribute('aria-haspopup'), exp: b.getAttribute('aria-expanded'), arrow: b.querySelector('.av-ar')?.textContent, h: r.height, menuRole: b.parentElement.getAttribute('role')}; });
        assert.deepEqual([a.role, a.pop, a.exp, a.arrow, a.menuRole], ['menuitem', 'menu', 'false', '▸', 'menu']);
        assert.ok(a.h >= 44, 'cible de 44 px : ' + a.h);
        await p.keyboard.press('Escape');
        noError();
    });

    await t('2. Le petit menu : 4 raccourcis au départ, « Choisir mes raccourcis… » ; un clic y va', async () => {
        await list(p, 'events'); await openMore(p); await openSub(p);
        const s = await subInfo(p);
        assert.match(s.head, /Tes raccourcis · Événements/);
        assert.equal(s.items.length, 4, JSON.stringify(s.items));
        assert.ok(s.cfg, '« Choisir mes raccourcis… »'); assert.equal(s.role, 'menu'); assert.ok(s.roles, 'role=menuitem');
        assert.ok(s.items.some(x => x.t === 'module:carte'), 'la Carte au départ');
        const exp = await p.evaluate(() => document.querySelector('.ui-actmenu [data-menu-key="aller-vers"]').getAttribute('aria-expanded'));
        assert.equal(exp, 'true');
        await p.locator('.av-sub [data-av-go="module:carte"]').click();
        await p.waitForFunction(() => window.LCNDA_APP.state.module === 'carte', null, {timeout: 10000});
        const left = await p.evaluate(() => document.querySelectorAll('.ui-actmenu').length);
        assert.equal(left, 0, 'le menu s’est fermé');
        // un onglet caché (📚 Recueils) : le même écran, dans Listes
        const rec = await p.evaluate(async () => { const A = window.LCNDA_APP, on = window.LCNDA_EXT.tabsPlus?.inMenu?.({module: 'recueils'}); await window.LCNDA_UI.allerVers.go('module:recueils'); return {on, mod: A.state.module, list: A.state.listType}; });
        if (!rec.on) assert.deepEqual([rec.mod, rec.list], ['listes', 'recueils']); else assert.equal(rec.mod, 'recueils');
        await p.waitForTimeout(400);
        noError();
    });

    await t('3. La fenêtre : cocher, Enregistrer, il apparaît ; « ↶ Annuler » remet comme avant', async () => {
        await list(p, 'events'); await openMore(p); await openSub(p);
        await p.locator('.av-sub [data-av-cfg]').click();
        await p.waitForSelector('dialog.av-dialog[open]', {timeout: 5000});
        const d = await p.evaluate(() => { const g = id => document.querySelector(`dialog.av-dialog [data-av-g="${id}"] .av-cat`)?.textContent; const dl = document.querySelector('dialog.av-dialog'); return {tabs: g('tabs'), lists: g('lists'), tools: g('tools'), scope: [...dl.querySelectorAll('[name="av-scope"]')].map(i => i.parentElement.textContent.trim()), pro: dl.querySelector('[data-av-pro]').textContent, reset: !!dl.querySelector('[data-av-reset]'), adv: dl.querySelector('.av-adv > summary')?.textContent, checked: [...dl.querySelectorAll('[data-av-t]:checked')].length, search: !!dl.querySelector('[data-av-q]')}; });
        assert.deepEqual([d.tabs, d.lists, d.tools], ['Onglets', 'Listes', 'Outils et diagrammes']);
        assert.deepEqual(d.scope, ['Pour tous les ⋯', 'Pour ce ⋯ seulement']);
        assert.match(d.pro, /^✓ .+ · ✗ .+/);
        assert.ok(d.reset && d.search, '↺ et la recherche'); assert.match(d.adv, /Réglages avancés/); assert.equal(d.checked, 4);
        // la recherche
        await p.fill('dialog.av-dialog [data-av-q]', 'médias');
        const vis = await p.evaluate(() => [...document.querySelectorAll('dialog.av-dialog [data-av-tile]:not([hidden])')].map(l => l.dataset.avTile));
        assert.ok(vis.includes('list:media') && vis.length < 20, 'la recherche filtre : ' + vis.join(','));
        await p.locator('dialog.av-dialog [data-av-tile="list:media"]').click();
        // l'ordre (Réglages avancés) : Médias monte d'un cran
        await p.locator('dialog.av-dialog .av-adv > summary').click();
        const ord0 = await p.evaluate(() => [...document.querySelectorAll('dialog.av-dialog [data-av-o]')].map(li => li.dataset.avO));
        assert.equal(ord0.at(-1), 'list:media');
        await p.locator('dialog.av-dialog [data-av-o="list:media"] [data-av-mv="-1"]').click();
        const ord1 = await p.evaluate(() => [...document.querySelectorAll('dialog.av-dialog [data-av-o]')].map(li => li.dataset.avO));
        assert.equal(ord1.at(-2), 'list:media');
        const fichesOff = await p.evaluate(() => document.querySelector('dialog.av-dialog [data-av-fiches]').checked);
        assert.equal(fichesOff, false, '« … blocs et fiches » éteint au départ');
        await p.locator('dialog.av-dialog .modal-actions button[type="submit"]').click();
        await p.waitForFunction(() => !document.querySelector('dialog.av-dialog'), null, {timeout: 5000});
        const toastTxt = await p.evaluate(() => document.querySelector('#toast-region')?.textContent || document.body.textContent.match(/Raccourcis enregistrés[^.]*\./)?.[0] || '');
        assert.match(toastTxt, /Raccourcis enregistrés pour tous les ⋯\./);
        const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-aller-vers') || 'null'));
        assert.ok(saved && saved.all && saved.all.includes('list:media'), JSON.stringify(saved));
        await openMore(p); await openSub(p);
        const s = await subInfo(p);
        assert.equal(s.items.length, 5); assert.equal(s.items[3].t, 'list:media', 'dans l’ordre choisi');
        await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
        // ↶ Annuler
        await p.locator('#toast-region button', {hasText: 'Annuler'}).last().click();
        await p.waitForFunction(() => localStorage.getItem('genealogie-aller-vers') === null, null, {timeout: 5000});
        await openMore(p); await openSub(p);
        const s2 = await subInfo(p);
        assert.equal(s2.items.length, 4); assert.ok(!s2.items.some(x => x.t === 'list:media'));
        await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
        noError();
    });

    await t('4. « Pour ce ⋯ seulement » : une exception, avec son point bleu ; l’autre liste n’est pas touchée', async () => {
        await list(p, 'events'); await openMore(p); await openSub(p);
        await p.locator('.av-sub [data-av-cfg]').click();
        await p.waitForSelector('dialog.av-dialog[open]');
        await p.locator('dialog.av-dialog .av-scope label', {hasText: 'Pour ce ⋯ seulement'}).click();
        const pro = await p.evaluate(() => document.querySelector('dialog.av-dialog [data-av-pro]').textContent);
        assert.match(pro, /Événements/);
        await p.locator('dialog.av-dialog [data-av-tile="module:chronologie"]').click();
        await p.locator('dialog.av-dialog .modal-actions button[type="submit"]').click();
        await p.waitForFunction(() => !document.querySelector('dialog.av-dialog'));
        const toastTxt = await p.evaluate(() => document.querySelector('#toast-region')?.textContent || '');
        assert.match(toastTxt, /Raccourcis enregistrés pour ce ⋯\./);
        const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-aller-vers') || 'null'));
        assert.ok(!saved.all && saved.per && Object.keys(saved.per).length === 1, JSON.stringify(saved));
        await openMore(p);
        const rows = await menuRows(p), line = rows.find(x => x.key === 'aller-vers');
        assert.ok(line.dot, 'le point bleu'); assert.equal(line.dotTitle, 'Raccourcis propres à ce ⋯');
        await openSub(p);
        assert.ok((await subInfo(p)).items.some(x => x.t === 'module:chronologie'));
        await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
        await list(p, 'places'); await openMore(p);
        const rows2 = await menuRows(p), line2 = rows2.find(x => x.key === 'aller-vers');
        assert.ok(line2 && !line2.dot, 'pas de point bleu ailleurs');
        await openSub(p);
        const s2 = await subInfo(p);
        assert.ok(!s2.items.some(x => x.t === 'module:chronologie'), 'l’autre liste garde les siens');
        assert.equal(s2.items.length, 4);
        assert.ok(s2.items.some(x => x.t === 'module:villages' || x.t === 'module:carte'), 'proches des lieux : ' + s2.items.map(x => x.t).join(','));
        await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
        noError();
    });

    await t('5. Clavier : → ouvre, ↑ ↓ dedans, ← et Échap referment le petit menu seulement', async () => {
        await list(p, 'events'); await openMore(p);
        await p.locator('.ui-actmenu [data-menu-key="aller-vers"]').focus();
        await p.keyboard.press('ArrowRight');
        await p.waitForSelector('.av-sub');
        const f1 = await p.evaluate(() => ({inSub: !!document.activeElement.closest('.av-sub'), t: document.activeElement.dataset.avGo || ''}));
        assert.ok(f1.inSub, 'le focus est dans le petit menu');
        await p.keyboard.press('ArrowDown');
        const f2 = await p.evaluate(() => document.activeElement.dataset.avGo || '');
        assert.ok(f2 && f2 !== f1.t, '↓ passe au suivant');
        const ring = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
        assert.notEqual(ring, 'none', 'le focus se voit');
        await p.keyboard.press('ArrowLeft');
        const f3 = await p.evaluate(() => ({sub: !!document.querySelector('.av-sub'), menu: !!document.querySelector('.ui-actmenu'), key: document.activeElement.dataset.menuKey || '', exp: document.querySelector('[data-menu-key="aller-vers"]')?.getAttribute('aria-expanded')}));
        assert.deepEqual(f3, {sub: false, menu: true, key: 'aller-vers', exp: 'false'});
        await p.keyboard.press('Enter');
        await p.waitForSelector('.av-sub');
        await p.keyboard.press('Escape');
        const f4 = await p.evaluate(() => ({sub: !!document.querySelector('.av-sub'), menu: !!document.querySelector('.ui-actmenu'), key: document.activeElement.dataset.menuKey || ''}));
        assert.deepEqual(f4, {sub: false, menu: true, key: 'aller-vers'}, 'Échap : le petit menu seulement');
        await p.keyboard.press('ArrowRight'); await p.waitForSelector('.av-sub');
        await p.keyboard.press('End');
        const last = await p.evaluate(() => document.activeElement.hasAttribute('data-av-cfg'));
        assert.ok(last, 'Fin : « Choisir mes raccourcis… »');
        await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
        const f5 = await p.evaluate(() => document.querySelectorAll('.ui-actmenu').length);
        assert.equal(f5, 0, 'Échap encore : le menu se ferme');
        noError();
    });

    await t('6. Consultation (vraie) : pas de « Choisir mes raccourcis… », jamais un écran à modifier', async () => {
        await p.evaluate(() => localStorage.setItem('genealogie-aller-vers', JSON.stringify({all: ['tool:retouche', 'maint:duplicates', 'module:carte', 'et:retouche', 'module:chronologie']})));
        kioskOn(true);
        try {
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk') && window.LCNDA_UI?.allerVers && window.LCNDA_EXT?.openDialog, null, {timeout: 60000});
            const st = await p.evaluate(() => { const AV = window.LCNDA_UI.allerVers, l = AV.listFor('auto:listes:events'), m = new Map(AV.catalog().map(x => [x.t, x])); return {l, bad: l.filter(t => t !== '-' && !m.get(t)?.ro)}; });
            assert.deepEqual(st.l, ['module:carte', 'module:chronologie']);
            assert.deepEqual(st.bad, []);
            await list(p, 'events'); await openMore(p);
            const rows = await menuRows(p);
            assert.ok(!rows.some(x => /Réorganiser/.test(x.text)), 'pas de « Réorganiser » en consultation');
            assert.ok(rows.some(x => x.key === 'aller-vers'), 'la ligne est là, en consultation aussi : ' + rows.map(x => x.text).join(' | '));
            await openSub(p);
            const s = await subInfo(p);
            assert.equal(s.cfg, false, 'pas de « Choisir mes raccourcis… »');
            assert.deepEqual(s.items.map(x => x.t), ['module:carte', 'module:chronologie']);
            await p.locator('.av-sub [data-av-go="module:chronologie"]').click();
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'chronologie', null, {timeout: 10000});
            // sans réglage : les 4 du départ, tous à regarder
            await p.evaluate(() => localStorage.removeItem('genealogie-aller-vers'));
            const d = await p.evaluate(() => { const AV = window.LCNDA_UI.allerVers, m = new Map(AV.catalog().map(x => [x.t, x])), l = AV.listFor('x'); return {n: l.length, ro: l.every(t => m.get(t)?.ro)}; });
            assert.deepEqual(d, {n: 4, ro: true});
            const dlg = await p.evaluate(() => window.LCNDA_UI.allerVers.openDialog({kind: 'list', key: 'x', name: 'x'}));
            assert.equal(dlg, null, 'la fenêtre ne s’ouvre pas en consultation');
            await p.evaluate(async () => { await window.LCNDA_UI.allerVers.go('tool:retouche'); });
            const opened = await p.evaluate(() => document.querySelectorAll('dialog[open]').length);
            assert.equal(opened, 0, 'un outil de modification ne s’ouvre pas');
            // invité du réseau de la maison : pareil
            const g = await p.evaluate(() => { window.LCNDA_GUEST = true; document.body.classList.remove('is-kiosk'); const r = window.LCNDA_UI.allerVers.readOnly(); delete window.LCNDA_GUEST; document.body.classList.add('is-kiosk'); return r; });
            assert.equal(g, true);
        } finally { kioskOn(false); }
        await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && !document.body.classList.contains('is-kiosk') && window.LCNDA_UI?.allerVers && window.LCNDA_EXT?.openDialog, null, {timeout: 60000});
        await p.evaluate(() => localStorage.removeItem('genealogie-aller-vers'));
        noError();
    });

    await t('6b. Les blocs et la fiche : la ligne seulement si on l’a demandé', async () => {
        const r1 = await p.evaluate(() => { const b = document.createElement('div'); b.className = 'person-page'; b.innerHTML = '<button type="button" data-fsec-hero-more>⋯</button>'; document.getElementById('workspace').appendChild(b); const btn = b.firstChild; const AV = window.LCNDA_UI.allerVers;
            const off = AV.rows([{icon: '✎', label: 'Modifier', run() {}}], {anchor: btn}).length;
            localStorage.setItem('genealogie-aller-vers', JSON.stringify({fiches: true}));
            const on = AV.rows([{icon: '✎', label: 'Modifier', run() {}}], {anchor: btn}).some(x => x && x.key === 'aller-vers');
            localStorage.removeItem('genealogie-aller-vers'); b.remove(); return {off, on}; });
        assert.deepEqual(r1, {off: 1, on: true});
        noError();
    });
    await p.close();

    await t('7. À 390 px : le petit menu s’ouvre dessous, la fenêtre tient, rien ne déborde', async () => {
        const q = await open(390, 800);
        await list(q, 'events'); await openMore(q); await openSub(q);
        const r = await q.evaluate(() => { const s = document.querySelector('.av-sub'), m = document.querySelector('.ui-actmenu'), sr = s.getBoundingClientRect(), mr = m.getBoundingClientRect(); return {inline: s.classList.contains('is-inline'), inMenu: m.contains(s), sl: sr.left, sr: sr.right, ml: mr.left, mr: mr.right, sw: document.documentElement.scrollWidth}; });
        assert.ok(r.inline && r.inMenu, 'dessous, dans le menu');
        assert.ok(r.sl >= 0 && r.sr <= 390 && r.ml >= 0 && r.mr <= 390, JSON.stringify(r));
        assert.ok(r.sw <= 390, 'pas de défilement de côté : ' + r.sw);
        await q.locator('.av-sub [data-av-cfg]').click();
        await q.waitForSelector('dialog.av-dialog[open]');
        await q.locator('dialog.av-dialog .av-adv > summary').click();
        const d = await q.evaluate(() => { const dl = document.querySelector('dialog.av-dialog'), rr = dl.getBoundingClientRect(); const over = [...dl.querySelectorAll('.av-it, .av-ord, .av-scope, .av-search, .modal-actions button')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > 390.5 || b.left < -0.5); }).map(e => e.className); const small = [...dl.querySelectorAll('.av-it, .av-ord-mv button, .av-scope label')].filter(e => e.getBoundingClientRect().height < 43.5).length; return {l: rr.left, r: rr.right, over, small, sw: document.documentElement.scrollWidth}; });
        assert.ok(d.l >= 0 && d.r <= 390.5, JSON.stringify(d));
        assert.deepEqual(d.over, [], 'rien ne dépasse');
        assert.equal(d.small, 0, 'des cibles de 44 px');
        assert.ok(d.sw <= 390, 'pas de défilement de côté');
        await q.close();
        noError();
    });

    await t('8. Thème sombre : le petit menu et la fenêtre se lisent', async () => {
        const q = await open(1280, 900);
        await q.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
        await list(q, 'events'); await openMore(q); await openSub(q);
        const c = await q.evaluate(() => { const s = document.querySelector('.av-sub .av-i'); return {bg: getComputedStyle(s).backgroundColor, fg: getComputedStyle(s).color}; });
        assert.notEqual(c.bg, c.fg);
        assert.ok(!/255, 255, 255/.test(c.bg), 'pas de fond blanc en sombre : ' + c.bg);
        await q.close();
        noError();
    });

    await t('9. Aucune erreur dans la console', async () => noError());
    await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    if (failed) { console.error(failed + ' échec(s)'); process.exit(1); }
    console.log('Tout est bon.');
})();
