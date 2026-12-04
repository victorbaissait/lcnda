'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ❓ L'aide en haut (assets/js/app-aide-haut.js, assets/css/aide-haut.css, assets/i18n/src/aide-haut.tsv) :   node tests/test-aide-haut.js
 *  1. code : le fichier est chargé par index.php (avec son CSS), le bouton est dans la liste « Boutons en haut à droite »
 *     (clé « aide », montré au départ), les textes sont dans aide-haut.tsv, la page FAQ n'est pas touchée ;
 *  2. navigateur (1440, 390, sombre) : le « ? » est un bouton carré de la rangée du haut (même taille que ses voisins), le
 *     dernier avant le compteur ; il ouvre la fenêtre « Que veux-tu faire ou savoir ? » ; sans rien taper : des actions et
 *     les thèmes de la FAQ ; un thème → ses questions ; en tapant : « ▶ Faire » et « ? Comprendre » dans une seule liste ;
 *     ▶ emmène au bon écran ; une réponse s'ouvre sur place ; ↑ ↓ Entrée Échap ; la touche « ? » ; décocher dans
 *     « Boutons en haut à droite » le cache ; mode consultation : rien qui modifie ; la page FAQ montre « ▶ Faire » ;
 *     en anglais : traduit ; 390 px : le bouton reste, sans défilement de côté ; rien de collé ; aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n    ')); } };

(async () => {
    console.log('Le code');
    await t('index.php charge le fichier et son CSS ; la liste des boutons du haut le connaît', () => {
        const idx = read('index.php');
        assert.match(idx, /<script src="assets\/js\/app-aide-haut\.js\?v=\d+" defer><\/script>/);
        assert.match(idx, /<link rel="stylesheet" href="assets\/css\/aide-haut\.css\?v=\d+">/);
        assert.ok(idx.indexOf('app-aide-haut.js') > idx.indexOf('app-je-veux.js'), 'après app-je-veux.js');
        const ap = read('assets/js/app-apparence.js');
        assert.match(ap, /\['aide', '#aide-haut-open', '\?', /);
        assert.doesNotMatch(ap.match(/const TB_OWN = \[[^\]]*\]/)[0], /aide/, 'réglage ordinaire : montré au départ, caché par la liste');
    });
    await t('les textes sont dans aide-haut.tsv (8 langues) ; node --check', () => {
        const tsv = read('assets/i18n/src/aide-haut.tsv').split('\n');
        assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        const keys = new Set(tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).map(l => { const c = l.split(' ¦ '); assert.equal(c.length, 8, l); return c[0]; }));
        for (const k of ['Que veux-tu faire ou savoir ?', 'Faire', 'Aide : la FAQ et « Je veux faire » (touche ?)', 'Toute la FAQ']) assert.ok(keys.has(k), k);
        const src = read('assets/js/app-aide-haut.js');
        const used = [...src.matchAll(/\bT\('([^'\\]*(?:\\.[^'\\]*)*)'/g)].map(m => m[1]);
        const en = JSON.parse(read('assets/i18n/en.json'));
        const has = k => Object.prototype.hasOwnProperty.call(en, k);
        for (const k of used) assert.ok(has(k), 'traduit : ' + k);
        assert.equal(spawnSync(process.execPath, ['--check', path.join(appRoot, 'assets/js/app-aide-haut.js')]).status, 0);
    });

    let pw = null; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { pw = null; } }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur ou PHP absent : partie navigateur sautée'); console.log(`\n${pass} ✓, ${fail} ✗`); process.exit(fail ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-aide-haut-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute(['Camille', 'MAZAUD', 'female', 'living']);
$pdo->exec('UPDATE persons SET is_start=1');
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    const kill = () => { try { proc.kill(); } catch (_) {} };
    process.on('exit', kill);
    for (let i = 0; i < 300; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const {detect} = require('./test-rien-de-colle.js');
    const browser = await pw.chromium.launch();
    const errors = [];
    const open = async ({width = 1440, dark = false, lang = ''} = {}) => {
        const ctx = await browser.newContext({viewport: {width, height: 900}, colorScheme: dark ? 'dark' : 'light'});
        await ctx.addInitScript(lang => { try { localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); localStorage.setItem('genealogie-last-route', '#tableau-de-bord'); localStorage.setItem('genealogie-je-veux', JSON.stringify({show: 'never'})); if (lang) localStorage.setItem('lcnda-langue', lang); } catch (_) {} }, lang);
        if (lang) await ctx.addCookies([{name: 'lcnda_lang', value: lang, url: base}]);
        await ctx.route(u => !u.toString().startsWith(base), r => r.abort()); // sans Internet
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|net::ERR/.test(m.text())) errors.push(`${width} : ${m.text()}`); });
        p.on('dialog', d => d.dismiss().catch(() => {}));
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.aideHaut && window.LCNDA_EXT?.faqSearch && document.querySelector('#aide-haut-open'), null, {timeout: 60000});
        if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await p.waitForTimeout(400);
        return p;
    };
    const noHScroll = async (p, what) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), false, `${what} : pas de défilement de côté`);
    const glue = async (p, root, what) => { const bad = await p.evaluate(detect, {root, min: 4}); assert.deepEqual(bad, [], `${what} : rien de collé`); };
    const visible = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
    const openPanel = async p => { await p.click('#aide-haut-open'); await p.waitForSelector('#aide-haut .ah-list [role="option"]', {timeout: 20000}); };
    const type = async (p, q) => { await p.fill('#aide-haut input', q); await p.waitForFunction(() => { const l = document.querySelector('#aide-haut .ah-list'); return l && l.querySelector('.ah-sec') && !l.querySelector('.is-cat'); }, null, {timeout: 20000}); await p.waitForTimeout(500); };

    try {
        for (const [name, width, dark] of [['1440', 1440, false], ['390', 390, false], ['sombre', 1440, true]]) {
            console.log(`Navigateur ${name}`);
            const p = await open({width, dark});
            await t(`${name} : « ? » est un bouton carré de la rangée du haut, visible, avec « Aide »`, async () => {
                assert.equal(await visible(p, '#aide-haut-open'), true);
                const b = await p.$eval('#aide-haut-open', e => ({cls: e.className, label: e.getAttribute('aria-label'), txt: e.textContent.trim(), parent: e.parentElement.className, next: (() => { let n = e.nextElementSibling; while (n && (n.hidden || n.hasAttribute('data-tb-off'))) n = n.nextElementSibling; return n?.className; })(), w: e.offsetWidth, h: e.offsetHeight}));
                assert.match(b.cls, /\bscreen-tool\b/); assert.equal(b.label, 'Aide'); assert.equal(b.txt, '?'); assert.equal(b.parent, 'topbar-meta');
                assert.equal(b.next, 'status-dot', 'le dernier bouton, juste avant le compteur');
                if (width === 1440) {
                    const ref = await p.$eval('#side-panel-open', e => ({w: e.offsetWidth, h: e.offsetHeight, bw: getComputedStyle(e).borderTopWidth}));
                    assert.deepEqual({w: b.w, h: b.h}, {w: ref.w, h: ref.h}, 'même taille que ◫');
                    assert.equal(await p.$eval('#aide-haut-open', e => getComputedStyle(e).borderTopWidth), ref.bw, 'même bordure');
                } else {
                    const r = await p.$eval('#aide-haut-open', e => { const r = e.getBoundingClientRect(); return {l: r.left, r: innerWidth - r.right, t: r.top}; });
                    assert.ok(r.r >= 8 && r.t >= 4, 'pas collé au bord : ' + JSON.stringify(r));
                    assert.equal(await visible(p, '#side-panel-open'), false, 'les autres boutons restent cachés sur un petit écran');
                }
                await noHScroll(p, 'barre du haut');
            });
            await t(`${name} : sans rien taper : des actions (▶ Faire) et les thèmes de la FAQ ; un thème → ses questions, ← revient`, async () => {
                await openPanel(p);
                assert.equal(await p.$eval('#aide-haut-open', e => e.getAttribute('aria-expanded')), 'true');
                assert.equal(await p.$eval('#aide-haut input', e => e.placeholder), 'Que veux-tu faire ou savoir ?');
                assert.equal(await p.evaluate(() => document.activeElement === document.querySelector('#aide-haut input')), true, 'la case a le curseur');
                assert.ok((await p.$$('#aide-haut .ah-opt.is-do')).length >= 2, 'des actions proposées');
                const cats = await p.$$eval('#aide-haut .ah-opt.is-cat', e => e.length);
                assert.equal(cats, await p.evaluate(() => window.LCNDA_EXT.faqList().length), 'tous les thèmes');
                assert.ok(cats >= 5, 'les thèmes : ' + cats);
                await p.click('#aide-haut .ah-opt.is-cat >> nth=0');
                await p.waitForSelector('#aide-haut .ah-opt.is-back');
                assert.ok((await p.$$('#aide-haut .ah-opt.is-faq')).length >= 3);
                await p.keyboard.press('Escape');
                await p.waitForSelector('#aide-haut .ah-opt.is-cat');
                assert.ok(await p.evaluate(s => !!document.querySelector(s), '#aide-haut'), 'Échap dans un thème : retour aux thèmes, la fenêtre reste');
                await noHScroll(p, 'fenêtre');
                await glue(p, '#aide-haut .ah-panel', 'fenêtre (vide)');
            });
            await t(`${name} : en tapant, « ▶ Faire » et « ? Comprendre » dans une seule liste ; une réponse s'ouvre sur place`, async () => {
                await type(p, 'faire une sauvegarde');
                const secs = await p.$$eval('#aide-haut .ah-sec .ah-sec-t', e => e.map(x => x.textContent.trim()));
                assert.deepEqual(secs, ['▶ Faire', '? Comprendre']);
                assert.equal(await p.$$eval('#aide-haut [role="listbox"]', e => e.length), 1, 'une seule liste');
                assert.ok(await p.evaluate(s => !!document.querySelector(s), '#aide-haut .ah-opt.is-do[data-ah-i] .ah-txt b'));
                assert.match(await p.locator('#aide-haut .ah-opt.is-do').first().innerText(), /sauvegarde/i);
                assert.ok((await p.$$('#aide-haut .ah-opt.is-faq')).length >= 1);
                const faq = p.locator('#aide-haut .ah-opt.is-faq').first();
                assert.equal(await faq.locator('.ah-answer').isVisible(), false);
                await faq.locator('.ah-txt b').click();
                assert.equal(await faq.locator('.ah-answer').isVisible(), true, 'la réponse ouverte');
                assert.equal(await faq.getAttribute('aria-expanded'), 'true');
                assert.ok((await faq.locator('.ah-answer').innerText()).length > 40);
                if (dark) { // sombre : fond sombre, texte clair (lisible)
                    const lum = c => { const m = c.match(/\d+(\.\d+)?/g).map(Number); return (m[0] * .299 + m[1] * .587 + m[2] * .114); };
                    const col = await p.$eval('#aide-haut .ah-panel', e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color]);
                    assert.ok(lum(col[0]) < 80 && lum(col[1]) > 180, col.join(' / '));
                    const ans = await p.$eval('#aide-haut .ah-answer:not([hidden])', e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color]);
                    assert.ok(lum(ans[0]) < 80 && lum(ans[1]) > 180, ans.join(' / '));
                }
                await noHScroll(p, 'fenêtre');
                await glue(p, '#aide-haut .ah-panel', 'fenêtre (réponses)');
            });
            await t(`${name} : « ▶ Visite guidée » en bas de la fenêtre : ferme l’aide et lance la visite`, async () => {
                if (!(await p.$('#aide-haut'))) await openPanel(p);
                assert.ok(await p.$('#aide-haut .ah-foot [data-ah-tour]'), 'le bouton est là');
                await p.click('#aide-haut .ah-foot [data-ah-tour]');
                await p.waitForFunction(() => window.LCNDA_EXT?.tour?.isActive?.(), null, {timeout: 8000});
                assert.equal(await p.$('#aide-haut'), null, 'la fenêtre d’aide est fermée');
                await p.evaluate(() => window.LCNDA_EXT.tour.stop('skip'));
                await p.waitForTimeout(300);
                assert.equal(await p.evaluate(() => window.LCNDA_EXT.tour.isActive()), false);
                await openPanel(p);
            });
            await t(`${name} : au clavier : ↓ ↑ choisissent, Entrée ouvre une réponse, Échap ferme et rend la main`, async () => {
                await type(p, 'faire une sauvegarde');
                await p.focus('#aide-haut input');
                const nDo = await p.$$eval('#aide-haut .ah-opt.is-do', e => e.length);
                assert.equal(await p.$eval('#aide-haut .ah-opt.is-active', e => e.dataset.ahI), '0');
                for (let i = 0; i < nDo; i++) await p.keyboard.press('ArrowDown');
                const act = await p.$eval('#aide-haut .ah-opt.is-active', e => ({faq: e.classList.contains('is-faq'), id: e.id}));
                assert.equal(act.faq, true, 'après les actions : la 1re réponse');
                assert.equal(await p.$eval('#aide-haut input', e => e.getAttribute('aria-activedescendant')), act.id);
                const was = await p.$eval('#aide-haut .ah-opt.is-active', e => e.getAttribute('aria-expanded'));
                await p.keyboard.press('Enter');
                assert.notEqual(await p.$eval('#aide-haut .ah-opt.is-active', e => e.getAttribute('aria-expanded')), was, 'Entrée ouvre ou ferme la réponse');
                await p.keyboard.press('ArrowUp');
                assert.equal(await p.$eval('#aide-haut .ah-opt.is-active', e => e.classList.contains('is-do')), true);
                await p.keyboard.press('Escape');
                assert.equal(await p.evaluate(s => !!document.querySelector(s), '#aide-haut'), false, 'fermée');
                assert.equal(await p.$eval('#aide-haut-open', e => e.getAttribute('aria-expanded')), 'false');
            });
            await t(`${name} : ▶ emmène au bon écran (Entrée sur une action), la fenêtre se ferme`, async () => {
                await openPanel(p);
                await type(p, 'changer les couleurs');
                assert.equal(await p.$eval('#aide-haut .ah-opt.is-active', e => e.classList.contains('is-do')), true);
                const want = await p.evaluate(() => window.LCNDA_EXT.jeVeuxUI.reg().find(i => i.nameT === document.querySelector('#aide-haut .ah-opt.is-active b').textContent)?.module);
                await p.keyboard.press('Enter');
                await p.waitForFunction(() => !document.querySelector('#aide-haut'));
                await p.waitForFunction(w => window.LCNDA_APP.state.module === w, want, {timeout: 15000});
                assert.equal(await p.evaluate(() => window.LCNDA_APP.state.module), want);
            });
            if (name === '1440') {
                await t('la touche « ? » ouvre l’aide (pas dans une case de texte)', async () => {
                    await p.evaluate(() => { document.activeElement?.blur?.(); });
                    await p.keyboard.press('Shift+?');
                    await p.waitForSelector('#aide-haut', {timeout: 5000});
                    await p.keyboard.press('Escape');
                    await p.evaluate(() => { const i = document.createElement('input'); i.id = 'tmp-in'; document.body.append(i); i.focus(); });
                    await p.keyboard.type('?');
                    await p.waitForTimeout(200);
                    assert.equal(await p.evaluate(s => !!document.querySelector(s), '#aide-haut'), false, 'dans une case : on écrit « ? »');
                    assert.equal(await p.$eval('#tmp-in', e => e.value), '?');
                    await p.evaluate(() => document.getElementById('tmp-in').remove());
                });
                await t('mode consultation : rien qui modifie n’est proposé', async () => {
                    await p.evaluate(() => document.body.classList.add('is-kiosk'));
                    await openPanel(p);
                    assert.ok(await p.evaluate(s => !!document.querySelector(s), '#aide-haut .ah-kiosk'));
                    const ids = () => p.evaluate(() => { const reg = window.LCNDA_EXT.jeVeuxUI.reg(); return [...document.querySelectorAll('#aide-haut .ah-opt.is-do b')].map(b => reg.find(i => i.nameT === b.textContent)); });
                    for (const it of await ids()) assert.equal(it.ro, true, 'propose : ' + it.id);
                    assert.ok(!(await p.locator('#aide-haut .ah-list').innerText()).includes('Ajouter une personne'), 'sans rien taper');
                    await type(p, 'ajouter une personne');
                    for (const it of await ids()) assert.equal(it.ro, true, 'propose : ' + it.id);
                    assert.ok(!(await p.locator('#aide-haut .ah-opt.is-do').allInnerTexts()).some(x => /Ajouter une personne/.test(x)));
                    assert.ok((await p.$$('#aide-haut .ah-opt.is-faq')).length >= 1, 'la FAQ, elle, reste');
                    await p.keyboard.press('Escape');
                    await p.evaluate(() => document.body.classList.remove('is-kiosk'));
                });
                await t('la page FAQ montre « ▶ Faire » au-dessus des réponses quand on cherche ; ▶ y emmène', async () => {
                    await p.evaluate(() => window.LCNDA_UI.openFaq('faire une sauvegarde'));
                    await p.waitForSelector('[data-faq-results] .ah-pdo .ah-pdo-go', {timeout: 15000});
                    const first = await p.$eval('[data-faq-results]', e => e.firstElementChild.className);
                    assert.equal(first, 'ah-pdo', 'au-dessus des réponses');
                    assert.ok(await p.evaluate(s => !!document.querySelector(s), '[data-faq-results] .h-faq-item'), 'les réponses restent');
                    await p.click('[data-faq-results] .ah-pdo-go >> nth=0');
                    await p.waitForFunction(() => window.LCNDA_APP.state.maintenanceTab === 'export', null, {timeout: 15000});
                });
                await t('Réglages → Menus → « Boutons du haut » : décocher « ? » le cache ; le recocher le remet', async () => {
                    await p.evaluate(() => { const st = window.LCNDA_APP.state; st.maintenanceTab = 'nav_menus'; st.regATab = {...(st.regATab || {}), nav_menus: 'Boutons du haut'}; return window.LCNDA_APP.setModule('maintenance'); });
                    await p.waitForSelector('#lc-tb-order [data-order-key="aide"] [data-tb-show]', {timeout: 20000});
                    assert.equal(await p.$eval('#lc-tb-order [data-order-key="aide"] [data-tb-show]', e => e.checked), true, 'coché au départ');
                    await p.click('#lc-tb-order [data-order-key="aide"] [data-tb-show]'); await p.waitForTimeout(700);
                    assert.equal(await visible(p, '#aide-haut-open'), false);
                    await p.click('#lc-tb-order [data-order-key="aide"] [data-tb-show]'); await p.waitForTimeout(700);
                    assert.equal(await visible(p, '#aide-haut-open'), true);
                });
            }
            await p.close({runBeforeUnload: true}); await new Promise(r => setTimeout(r, 800)); await p.context().close(); // comme en vrai : en quittant, l’app envoie ses réglages (pagehide)
        }
        console.log('En anglais');
        {
            const p = await open({width: 1440, lang: 'en'});
            await t('en : le bouton et la fenêtre sont traduits', async () => {
                if (await p.evaluate(() => window.LCNDA_I18N?.lang) !== 'en') await p.evaluate(() => window.LCNDA_I18N.setLang?.('en'));
                await p.waitForFunction(() => window.LCNDA_I18N?.lang === 'en', null, {timeout: 10000});
                await p.evaluate(() => window.dispatchEvent(new Event('lcnda:lang')));
                assert.equal(await p.$eval('#aide-haut-open', e => e.getAttribute('aria-label')), 'Help');
                await openPanel(p);
                assert.equal(await p.$eval('#aide-haut input', e => e.placeholder), 'What do you want to do or know?');
                await type(p, 'make a backup');
                const secs = await p.$$eval('#aide-haut .ah-sec .ah-sec-t', e => e.map(x => x.textContent.trim()));
                assert.ok(secs.includes('? Understand') || secs.includes('▶ Do'), secs.join());
            });
            await p.context().close();
        }
        await t('aucune erreur JS', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); kill(); }
    console.log(`\n${pass} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
