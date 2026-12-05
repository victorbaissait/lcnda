'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎨 Le sélecteur de couleur de l'app PARTOUT (assets/js/app-ui.js, « le filet ») :   node tests/test-couleurs-partout.js
 * Aucun input type=color n'ouvre la petite fenêtre du système : toujours le cadre de l'app
 * (« Couleurs de l'app », « Récentes », « Choisir une autre couleur » : Nuances / TLS / RVB / CMJN, 💧 Pipette, code, Annuler / OK).
 *  - Trésors › « Design de ce trésor » (L'arbre en papier découpé) : la pastille arc-en-ciel de « Couleur du trait » ;
 *    la couleur choisie s'applique et reste après rechargement ;
 *  - d'autres endroits faits d'un input couleur brut (trésors gazette, fond d'écran, faire-part, sept familles, 🗺 carte libre…) :
 *    le cadre de l'app s'ouvre, la couleur choisie arrive aux écouteurs (input + change) ;
 *  - les chemins par le code : .showPicker() sur un input caché, .click() sur un input jamais posé dans la page, Espace au clavier ;
 *    data-ui-native garde la fenêtre du système ; Échap ferme ;
 *  - 390 px en thème sombre : le cadre reste dans l'écran, rien ne déborde.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-couleurs-partout-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
let failed = 0, count = 0;
const ONLY = process.env.CP_ONLY || ''; // CP_ONLY=carte : seulement les vérifications dont le nom contient ce mot
const T0 = Date.now(); const t = async (name, fn) => { if (ONLY && !name.includes(ONLY)) return; try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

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
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile|tuile/i.test(m.text())) errors.push(m.text()); });
        // espion : la fenêtre du système = un clic sur un input couleur que personne n'a empêché, ou le vrai showPicker appelé
        await page.addInitScript(() => {
            window.__native = []; const IP = HTMLInputElement.prototype, sp = IP.showPicker;
            IP.showPicker = function () { if (this.type === 'color') { window.__native.push('showPicker'); return; } return sp.apply(this, arguments); };
            addEventListener('click', e => { const el = e.composedPath()[0]; if (el instanceof HTMLInputElement && el.type === 'color' && !e.defaultPrevented) window.__native.push('click ' + (el.outerHTML || '').slice(0, 80)); }, false);
        });
        const boot = async () => { await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorDesign && window.LCNDA_UI?.openColorFor && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 }); };
        await boot();
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 15000 }); await page.waitForTimeout(500); };
        const box = '.ui-pop.ui-colorbox';
        const native = () => page.evaluate(() => window.__native.splice(0));
        const assertAppBox = async (what) => {
            await page.waitForSelector(box, { timeout: 4000 });
            const b = await page.$eval(box, el => ({ txt: el.textContent, tabs: [...el.querySelectorAll('[data-cb-tab]')].map(x => x.textContent), sv: !!el.querySelector('[data-cb-sv]'), hue: !!el.querySelector('[data-cb-hue]'), hex: !!el.querySelector('[data-ui-hex]'), ok: !!el.querySelector('[data-ui-ok]'), cancel: !!el.querySelector('[data-ui-cancel]') }));
            assert.match(b.txt, /Couleurs de l’app/, what); assert.match(b.txt, /Choisir une autre couleur/, what);
            assert.deepEqual(b.tabs, ['Nuances', 'TLS', 'RVB', 'CMJN'], what); assert.ok(b.sv && b.hue && b.hex && b.ok && b.cancel, what);
            assert.deepEqual(await native(), [], `${what} : pas de fenêtre du système`);
        };
        const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-design') || '{}'));

        await t('✂️ Design de ce trésor › « Couleur du trait » : la pastille arc-en-ciel ouvre le sélecteur de l’app, la couleur s’applique et reste', async () => {
            await open('arbre-papier');
            await page.evaluate(() => window.LCNDA_EXT.tresorDesign.open('arbre-papier')); await page.waitForSelector('.trd-pop .trd-body');
            const pick = '.trd-pop .trd-sw-pick input[data-trd-pick="bc"]';
            await page.click(pick); // la vraie souris, sur la pastille arc-en-ciel
            await assertAppBox('Couleur du trait');
            // une couleur de l'app : appliquée tout de suite, le cadre se ferme
            await page.click(`${box} .ui-sw-btn[data-c="#d0182f"]`);
            await page.waitForSelector(box, { state: 'detached' });
            assert.equal((await store())['arbre-papier']?.frame?.bc, '#d0182f');
            // « Choisir une autre couleur » : le code puis OK
            await page.click(pick); await page.waitForSelector(box);
            await page.fill(`${box} [data-ui-hex]`, '#2F6B3A'); await page.click(`${box} [data-ui-ok]`);
            await page.waitForSelector(box, { state: 'detached' });
            assert.equal((await store())['arbre-papier']?.frame?.bc, '#2f6b3a');
            // Annuler remet la couleur d'avant
            await page.click(pick); await page.waitForSelector(box);
            await page.click(`${box} .ui-cb-sv`, { position: { x: 20, y: 20 } });
            assert.notEqual((await store())['arbre-papier']?.frame?.bc, '#2f6b3a', 'essai visible tout de suite');
            await page.click(`${box} [data-ui-cancel]`); await page.waitForSelector(box, { state: 'detached' });
            assert.equal((await store())['arbre-papier']?.frame?.bc, '#2f6b3a', 'Annuler');
            // au clavier : Espace sur la pastille, Échap ferme
            await page.focus(pick); await page.keyboard.press('Space'); await assertAppBox('Espace');
            await page.keyboard.press('Escape'); await page.waitForSelector(box, { state: 'detached' });
            assert.ok(await page.$('.trd-pop'), 'Échap ferme le sélecteur, pas le panneau');
            // la couleur reste après rechargement, et se voit sur les blocs
            await boot(); await open('arbre-papier');
            assert.equal((await store())['arbre-papier']?.frame?.bc, '#2f6b3a', 'gardé');
            const seen = await page.evaluate(() => [...document.querySelectorAll('[data-tr-page="arbre-papier"] .trd-b')].some(b => getComputedStyle(b).borderTopColor === 'rgb(47, 107, 58)'));
            assert.ok(seen, 'le trait des blocs est vert sapin');
            await page.evaluate(() => window.LCNDA_EXT.tresorDesign.open('arbre-papier')); await page.waitForSelector('.trd-pop .trd-body');
            assert.equal(await page.inputValue(pick), '#2f6b3a');
            await page.click('.trd-pop [data-trd-close]');
        });

        /** un endroit : le premier input couleur du conteneur ; on clique dessus comme l'utilisateur (ou son étiquette / sa pastille) */
        const tryPlace = async (what, container, color) => {
            const ok = await page.evaluate(([sel]) => {
                const inp = [...document.querySelectorAll(`${sel} input[type=color]`)].find(i => !i.disabled); if (!inp) return false;
                window.__ev = []; window.__inp = inp;
                inp.addEventListener('input', () => window.__ev.push('input ' + inp.value)); inp.addEventListener('change', () => window.__ev.push('change ' + inp.value));
                // un clic d'utilisateur : la pastille de l'app si l'input en a une, sinon l'input (souvent transparent, posé sur un dessin), sinon showPicker() (input caché)
                const btn = inp.closest('.ui-color')?.querySelector('.ui-color-btn');
                if (btn && btn.getClientRects().length) btn.click(); else if (inp.getClientRects().length) inp.click(); else inp.showPicker();
                return true;
            }, [container]);
            assert.ok(ok, `${what} : un input couleur`);
            await assertAppBox(what);
            await page.click(`${box} .ui-sw-btn[data-c="${color}"]`, {timeout: 5000}).catch(async err => { const d = await page.evaluate(c => { const b = document.querySelector('.ui-colorbox'); if (!b) return 'no box'; const sw = b.querySelector(`.ui-sw-btn[data-c="${c}"]`).getBoundingClientRect(); const top = document.elementFromPoint(sw.x + sw.width / 2, sw.y + sw.height / 2); return JSON.stringify({open: b.matches(':popover-open'), n: document.querySelectorAll('.ui-colorbox').length, parent: b.parentElement.className, r: b.getBoundingClientRect().toJSON(), top: top?.outerHTML.slice(0, 100), dialogs: [...document.querySelectorAll('dialog[open]')].map(d => d.className + ':' + d.matches(':modal')), pops: [...document.querySelectorAll(':popover-open')].map(x => x.className)}); }, color); throw new Error(err.message.split('\n')[0] + ' ' + d); });
            await page.waitForSelector(box, { state: 'detached' });
            const ev = await page.evaluate(() => ({ ev: window.__ev, v: window.__inp.value }));
            assert.equal(ev.v, color, `${what} : la valeur`); assert.ok(ev.ev.includes('input ' + color) && ev.ev.includes('change ' + color), `${what} : ${JSON.stringify(ev.ev)}`);
        };
        for (const [key, color] of [['gazette', '#7a2a2a'], ['fond-ecran', '#055dff'], ['faire-part', '#a88a4a'], ['sept-familles', '#1aa34a']]) {
            await t(`🎨 trésor « ${key} » : son input couleur ouvre le sélecteur de l’app, la couleur arrive à l’outil`, async () => {
                await open(key);
                // certains ne montrent l'input qu'après un choix : on prend le premier input couleur présent dans la page
                await tryPlace(key, `[data-tr-page="${key}"]`, color);
            });
        }
        await t('🗺 carte libre : un input couleur de ses panneaux ouvre le sélecteur de l’app', async () => {
            await page.evaluate(() => window.LCNDA_EXT.carteLibre.open({ title: 'Essai couleurs', layers: [] }));
            await page.waitForFunction(() => document.querySelector('dialog.cl-tool[open] input[type=color]'), null, { timeout: 15000 });
            await page.waitForTimeout(2000); // la carte finit de se poser (ses panneaux se redessinent une fois)
            const sel = await page.evaluate(() => { const i = document.querySelector('dialog.cl-tool[open] input[type=color]'); const host = i.closest('dialog') || i.parentElement; host.setAttribute('data-test-cl', ''); return '[data-test-cl]'; });
            await tryPlace('carte libre', sel, '#e9a23b');
            await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('🧩 par le code : showPicker() d’un input caché, click() d’un input hors de la page, input ajouté dans une fenêtre ; data-ui-native reste natif', async () => {
            // un input caché ouvert par un bouton « autre couleur » (showPicker)
            await page.evaluate(() => { const b = document.createElement('button'); b.id = 'autre'; b.textContent = '🌈 autre couleur'; b.style.cssText = 'position:fixed;left:40px;top:120px;z-index:5';
                const i = document.createElement('input'); i.type = 'color'; i.hidden = true; i.id = 'cache'; i.value = '#111111'; window.__got = [];
                i.addEventListener('change', () => window.__got.push(i.value)); b.onclick = () => i.showPicker(); document.body.append(b, i); });
            await page.click('#autre'); await assertAppBox('showPicker');
            const r1 = await page.$eval(box, el => { const r = el.getBoundingClientRect(), b = document.getElementById('autre').getBoundingClientRect(); return Math.abs(r.top - b.bottom) < 40 && Math.abs(r.left - b.left) < 40; });
            assert.ok(r1, 'posé contre le bouton cliqué');
            await page.click(`${box} .ui-sw-btn[data-c="#5b3a29"]`); assert.deepEqual(await page.evaluate(() => window.__got), ['#5b3a29']);
            // un input créé à la volée, jamais posé (heritage-cadres.js, app-carte-couleurs.js : repli) : .click()
            await page.evaluate(() => { const i = document.createElement('input'); i.type = 'color'; i.value = '#ffffff'; window.__loose = []; i.addEventListener('change', () => window.__loose.push(i.value)); i.click(); });
            await assertAppBox('click() hors page');
            await page.click(`${box} .ui-sw-btn[data-c="#d9488f"]`); assert.deepEqual(await page.evaluate(() => window.__loose), ['#d9488f']);
            // un input ajouté plus tard dans une fenêtre <dialog>, avec son <label>
            await page.evaluate(() => { const d = document.createElement('dialog'); d.id = 'dlgc'; d.innerHTML = '<label id="labc">Fond <input type="color" id="inc" value="#000000" style="opacity:0;width:24px;height:24px"></label>'; document.body.appendChild(d); d.showModal();
                window.__dlg = []; d.querySelector('input').addEventListener('input', e => window.__dlg.push(e.target.value)); });
            await page.click('#labc'); await assertAppBox('étiquette dans une fenêtre');
            await page.keyboard.press('Escape'); await page.waitForSelector(box, { state: 'detached' });
            assert.ok(await page.evaluate(() => document.getElementById('dlgc').open), 'Échap ferme le sélecteur, pas la fenêtre');
            await page.click('#labc'); await page.waitForSelector(box); await page.click(`${box} .ui-sw-btn[data-c="#e1a500"]`);
            assert.deepEqual(await page.evaluate(() => window.__dlg), ['#e1a500']);
            await page.evaluate(() => { document.getElementById('dlgc').close(); document.getElementById('dlgc').remove(); document.getElementById('autre').remove(); });
            // data-ui-native : la fenêtre du système, voulue
            await page.evaluate(() => { const i = document.createElement('input'); i.type = 'color'; i.setAttribute('data-ui-native', ''); i.hidden = true; document.body.appendChild(i); i.showPicker(); i.remove(); });
            assert.equal(await page.$(box), null); assert.deepEqual(await native(), ['showPicker']);
        });

        await t('🛡 garde : chaque input couleur présent (5 trésors et le panneau Design) — clic, Espace, .click(), .showPicker() — ouvre l’app, jamais le système', async () => {
            const keys = ['gazette', 'fond-ecran', 'faire-part', 'sept-familles', 'arbre-papier'];
            let n = 0;
            for (const key of keys) {
                await open(key);
                if (key === 'arbre-papier') { await page.evaluate(() => window.LCNDA_EXT.tresorDesign.open('arbre-papier')); await page.waitForSelector('.trd-pop .trd-body'); }
                const bad = await page.evaluate(async () => {
                    const out = []; const wait = ms => new Promise(r => setTimeout(r, ms));
                    const inputs = [...document.querySelectorAll('input[type=color]')].filter(i => !i.disabled && !i.closest('[data-ui-native]'));
                    for (const [k, inp] of inputs.entries()) for (const how of ['click', 'showPicker', 'key']) {
                        window.__native.length = 0;
                        if (how === 'click') inp.click(); else if (how === 'showPicker') inp.showPicker(); else { inp.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, composed: true})); }
                        await wait(30);
                        const box = document.querySelector('.ui-pop.ui-colorbox');
                        if (!box || window.__native.length) out.push(`${how} #${k} ${inp.outerHTML.slice(0, 90)} ${window.__native.join('|')}`);
                        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
                        await wait(10);
                        if (document.querySelector('.ui-pop.ui-colorbox')) document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}));
                        await wait(10);
                    }
                    return {out, n: inputs.length};
                });
                n += bad.n; assert.deepEqual(bad.out, [], key);
                if (key === 'arbre-papier') await page.click('.trd-pop [data-trd-close]');
            }
            assert.ok(n >= 5, `inputs essayés : ${n}`);
        });
        await t('🛡 garde sur le code : personne ne rouvre la fenêtre du système', () => {
            const dir = path.join(appRoot, 'assets/js'), offenders = [];
            const NATIVE_OK = new Set([]); // fichiers autorisés à mettre data-ui-native (aucun aujourd'hui : à justifier dans REGLES-INTERFACE.md, C2)
            for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) {
                const src = fs.readFileSync(path.join(dir, f), 'utf8');
                if (/data-ui-native|dataset\.uiNative|uiNative\s*=/.test(src) && f !== 'app-ui.js' && !NATIVE_OK.has(f)) offenders.push(`${f} : data-ui-native`);
                // remplacer showPicker / click du prototype sans repasser par la version d'avant enlèverait le filet
                if (f !== 'app-ui.js') src.split('\n').filter(l => /HTMLInputElement\.prototype\.(showPicker|click)\s*=/.test(l)).forEach(l => { if (!/return\s+\w+\.(apply|call)\(this/.test(l)) offenders.push(`${f} : remplace sans repasser par l’ancienne : ${l.trim().slice(0, 80)}`); });
                // une fenêtre couleur maison qui ne soit pas celle de l'app
                if (/new\s+window\.EyeDropper|new\s+EyeDropper/.test(src) && f !== 'app-ui.js' && !/openColorBox|colorField/.test(src)) offenders.push(`${f} : pipette hors du sélecteur de l'app`);
            }
            const ui = fs.readFileSync(path.join(dir, 'app-ui.js'), 'utf8');
            assert.match(ui, /IP\.showPicker = function/, 'le filet showPicker'); assert.match(ui, /IP\.click = function/, 'le filet click()');
            assert.match(ui, /addEventListener\('click', e => \{\s*const inp = e\.composedPath/, 'le filet des clics');
            assert.deepEqual(offenders, []);
        });
        await t('🌙 390 px, thème sombre : le sélecteur reste dans l’écran, rien ne déborde', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            await page.evaluate(() => { const d = window.LCNDA_APP.readDesignSettings(); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); });
            await open('arbre-papier');
            await page.evaluate(() => window.LCNDA_EXT.tresorDesign.open('arbre-papier')); await page.waitForSelector('.trd-pop .trd-body');
            const pick = '.trd-pop .trd-sw-pick input[data-trd-pick="bc"]';
            await page.$eval(pick, el => el.scrollIntoView({ block: 'center' }));
            await page.click(pick); await assertAppBox('390 px');
            await page.waitForTimeout(250);
            const m = await page.evaluate(sel => { const el = document.querySelector(sel), r = el.getBoundingClientRect(), cs = getComputedStyle(el);
                const over = [...el.querySelectorAll('*')].filter(x => { const b = x.getBoundingClientRect(); return b.width && (b.right > innerWidth + 0.5 || b.left < -0.5); }).map(x => x.className).slice(0, 4);
                return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight, scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, over, bg: cs.backgroundColor, fg: cs.color, theme: document.documentElement.dataset.theme || document.documentElement.className }; }, box);
            assert.ok(m.l >= 0 && m.r <= m.w && m.t >= 0 && m.b <= m.h, JSON.stringify(m));
            assert.equal(m.scroll, 0, 'pas de défilement de côté'); assert.deepEqual(m.over, []);
            const lum = s => { const [r, g, b] = s.match(/\d+/g).map(Number); return 0.3 * r + 0.59 * g + 0.11 * b; };
            assert.ok(lum(m.bg) < 90 && lum(m.fg) > 150, `sombre : fond ${m.bg}, texte ${m.fg}`);
            await page.keyboard.press('Escape'); await page.click('.trd-pop [data-trd-close]');
        });
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} sélecteur de couleur partout : ${count} vérifications${failed ? `, ${failed} échec(s)` : ''}`); process.exit(failed ? 1 : 0); }
