#!/usr/bin/env node
/* 💧 Le carré « Pipette » (assets/js/app-carre-pipette.js, assets/css/carre-pipette.css ; l'historique commun : UI.colors dans app-ui.js ;
 *  maquette : docs/design/carre-pipette.html).
 *  1. Les clés genealogie-pipette et genealogie-mes-couleurs sont dans SITE_DEFAULT_KEYS (app.js) et site_defaults_allowed_keys() (api.php).
 *  2. Le carré existe (groupe Outils), caché au départ ; il s'ouvre : codes #HEX / rgb() / hsl(), 📋 Copier (presse-papiers), nom proche,
 *     nuances, historique (24 au départ ; 12 / 48 en avancé), ⭐ Garder, clic droit (Copier, Garder, Nommer dans la fenêtre, Retirer + ↶),
 *     Vider (les ⭐ restent, ↶), → Toutes mes couleurs, code copié par défaut, contraste, aperçu daltonien.
 *  3. La fenêtre commune des couleurs montre ⭐ Mes couleurs d'abord, et son clic droit ne la ferme pas.
 *  4. La palette .gpl : export puis lecture, et refus stricts.
 *  5. Consultation : on prend et on copie, rien n'est enregistré. 390 px et sombre : rien ne déborde. Aucune erreur.
 *   node tests/test-carre-pipette.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

(async () => {
    await t('clés dans SITE_DEFAULT_KEYS et site_defaults_allowed_keys()', async () => {
        const js = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), php = fs.readFileSync(path.join(root, 'api.php'), 'utf8');
        for (const k of ['genealogie-pipette', 'genealogie-mes-couleurs']) { assert.ok(js.includes(`'${k}'`), 'app.js ' + k); assert.ok(php.includes(`'${k}'`), 'api.php ' + k); }
        const idx = fs.readFileSync(path.join(root, 'index.php'), 'utf8');
        assert.ok(/app-carre-pipette\.js\?v=\d+/.test(idx) && /carre-pipette\.css\?v=\d+/.test(idx), 'chargés dans index.php');
    });

    const {start} = require('./prendre-depuis-seed.js');
    const B = await start({empty: true});
    const {page: p, ctx, base, errs} = B;
    const cons = [];
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) cons.push(m.text().slice(0, 300)); });
    p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], {origin: base.replace(/\/$/, '')});
    const LS = k => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);
    const clip = () => p.evaluate(() => navigator.clipboard.readText());
    const openPip = async () => { await p.evaluate(() => { window.LCNDA_EXT.carres.closePop(false); document.getElementById('tb-go-act_pipette').click(); }); await p.waitForSelector('.lc-cr-pop.lc-pp [data-pp-copy]'); };
    const cur = () => p.$eval('.lc-pp .lc-pp-code code', e => e.textContent);
    try {
        await p.waitForFunction(() => window.LCNDA_EXT?.carres && window.LCNDA_EXT?.pipette && window.LCNDA_APPARENCE?.applyTopbar && document.getElementById('tb-go-act_pipette'), null, {timeout: 30000});
        await sleep(800);

        await t('le carré 💧 : groupe Outils, caché au départ', async () => {
            const o = await p.evaluate(() => { const o = window.LCNDA_EXT.carres.byId('pipette'); return {g: o.group, icon: o.icon, off: document.getElementById('tb-go-act_pipette').hasAttribute('data-tb-off')}; });
            assert.strictEqual(o.g, 'Outils'); assert.strictEqual(o.icon, '💧'); assert.ok(o.off, 'caché au départ');
            await p.evaluate(() => window.LCNDA_APPARENCE.topbarSetShown('act_pipette', true)); await sleep(300);
            assert.ok(!(await p.$eval('#tb-go-act_pipette', e => e.hasAttribute('data-tb-off'))));
        });

        await t('le panneau : codes, nom proche, lisibilité, 7 nuances ; 📋 Copier', async () => {
            await p.evaluate(() => { localStorage.removeItem('genealogie-recent-colors'); localStorage.removeItem('genealogie-mes-couleurs'); localStorage.removeItem('genealogie-pipette'); });
            await openPip();
            assert.strictEqual(await cur(), '#055DFF');
            const txt = await p.$eval('.lc-pp', e => e.textContent);
            assert.ok(/rgb\(5, 93, 255\)/.test(txt) && /hsl\(\d+ \d+% \d+%\)/.test(txt), 'rgb et hsl');
            assert.ok(/Proche de : bleu/.test(txt), 'nom proche'); assert.ok(/texte (blanc|noir) lisible dessus/.test(txt));
            assert.strictEqual(await p.$$eval('.lc-pp-shades button', l => l.length), 7);
            await p.click('.lc-pp [data-pp-copy="hex"]'); await sleep(200);
            assert.strictEqual(await clip(), '#055DFF');
            assert.ok(/✓ Copié/.test(await p.$eval('.lc-pp [data-pp-copy="hex"]', e => e.textContent)));
            assert.deepStrictEqual(await LS('genealogie-recent-colors'), ['#055dff'], 'copier met dans l’historique');
        });

        await t('une nuance se prend et va dans l’historique (le même que la fenêtre des couleurs)', async () => {
            await p.click('.lc-pp-shades button:first-child'); await sleep(150);
            const c = (await cur()).toLowerCase();
            assert.notStrictEqual(c, '#055dff');
            assert.strictEqual((await LS('genealogie-recent-colors'))[0], c);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_UI.recentColors()[0]), c);
        });

        await t('24 couleurs au départ, puis 12 / 48 dans les réglages avancés', async () => {
            await p.evaluate(() => { for (let i = 0; i < 40; i++) window.LCNDA_UI.rememberColor('#' + (0x100000 + i * 997).toString(16)); });
            assert.strictEqual(await p.evaluate(() => window.LCNDA_UI.recentColors().length), 24);
            await openPip(); await p.click('.lc-pp-adv summary');
            await p.check('.lc-pp input[name="lc-pp-n"][value="12"]'); await sleep(150);
            assert.strictEqual((await LS('genealogie-pipette')).n, 12);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_UI.recentColors().length), 12);
            assert.ok(await p.$eval('.lc-pp-adv', e => e.open), 'les réglages restent ouverts');
            await p.check('.lc-pp input[name="lc-pp-n"][value="48"]'); await sleep(100);
            await p.evaluate(() => { for (let i = 0; i < 60; i++) window.LCNDA_UI.rememberColor('#' + (0x200000 + i * 991).toString(16)); });
            assert.strictEqual(await p.evaluate(() => window.LCNDA_UI.recentColors().length), 48);
            await p.check('.lc-pp input[name="lc-pp-n"][value="24"]'); await sleep(100);
        });

        await t('⭐ Garder : en premier, jamais chassée ; clic droit → ✎ Nommer dans la fenêtre', async () => {
            await openPip();
            const c = (await cur()).toLowerCase();
            await p.click('.lc-pp [data-pp-fav]'); await sleep(150);
            assert.deepStrictEqual(await LS('genealogie-mes-couleurs'), [{c}]);
            const firstBtn = '.lc-pp-hist button:first-child';
            assert.strictEqual(await p.$eval(firstBtn, e => e.dataset.c), c); assert.ok(await p.$eval(firstBtn, e => e.classList.contains('is-fav')));
            await p.evaluate(() => { for (let i = 0; i < 30; i++) window.LCNDA_UI.rememberColor('#' + (0x300000 + i * 983).toString(16)); });
            assert.strictEqual(await p.evaluate(() => window.LCNDA_UI.colors.history()[0].c), c, 'pas chassée');
            await p.click(firstBtn, {button: 'right'}); await p.waitForSelector('.lc-pp .ui-cmenu');
            const labels = await p.$$eval('.lc-pp .ui-cmenu b', l => l.map(x => x.textContent));
            assert.deepStrictEqual(labels, ['Copier le code', 'Ne plus garder', 'Nommer', 'Retirer']);
            await p.click('.lc-pp .ui-cmenu button:nth-child(3)');
            await p.waitForSelector('.lc-pp .ui-cname input');
            await p.fill('.lc-pp .ui-cname input', 'Bleu des MAZAUD'); await p.press('.lc-pp .ui-cname input', 'Enter'); await sleep(150);
            assert.deepStrictEqual(await LS('genealogie-mes-couleurs'), [{c, name: 'Bleu des MAZAUD'}]);
            assert.ok((await p.$eval(firstBtn, e => e.title)).startsWith('Bleu des MAZAUD'), 'nom en bulle');
            assert.ok(await p.isVisible('.lc-cr-pop.lc-pp'), 'le panneau reste ouvert');
        });

        await t('clic droit → 📋 Copier le code (format par défaut : #HEX, puis rgb())', async () => {
            const c = await p.$eval('.lc-pp-hist button:nth-child(2)', e => e.dataset.c);
            await p.click('.lc-pp-hist button:nth-child(2)', {button: 'right'}); await p.click('.lc-pp .ui-cmenu button:nth-child(1)'); await sleep(200);
            assert.strictEqual(await clip(), c.toUpperCase());
            await p.click('.lc-pp-adv summary').catch(() => {}); if (!(await p.$eval('.lc-pp-adv', e => e.open))) await p.click('.lc-pp-adv summary');
            await p.check('.lc-pp input[name="lc-pp-fmt"][value="rgb"]'); await sleep(100);
            await p.click('.lc-pp-hist button:nth-child(2)', {button: 'right'}); await p.click('.lc-pp .ui-cmenu button:nth-child(1)'); await sleep(200);
            assert.ok(/^rgb\(\d+, \d+, \d+\)$/.test(await clip()));
            await p.check('.lc-pp input[name="lc-pp-fmt"][value="hex"]'); await sleep(100);
        });

        await t('✕ Retirer (↶ Annuler) ; Vider l’historique : les ⭐ restent (↶ Annuler)', async () => {
            const c = await p.$eval('.lc-pp-hist button:nth-child(2)', e => e.dataset.c);
            await p.click('.lc-pp-hist button:nth-child(2)', {button: 'right'}); await p.click('.lc-pp .ui-cmenu button:nth-child(4)'); await sleep(200);
            assert.ok(!(await p.evaluate(() => window.LCNDA_UI.recentColors())).includes(c));
            await p.click('.toast button:has-text("Annuler")'); await sleep(200);
            assert.ok((await p.evaluate(() => window.LCNDA_UI.recentColors())).includes(c), '↶ remis');
            const n = (await p.evaluate(() => window.LCNDA_UI.recentColors())).length;
            await p.click('.lc-pp [data-pp-clear]'); await sleep(200);
            assert.strictEqual((await p.evaluate(() => window.LCNDA_UI.recentColors())).length, 0);
            assert.strictEqual((await LS('genealogie-mes-couleurs')).length, 1, 'les ⭐ restent');
            assert.strictEqual(await p.$$eval('.lc-pp-hist button', l => l.length), 1);
            await p.click('.toast button:has-text("Annuler")'); await sleep(200);
            assert.strictEqual((await p.evaluate(() => window.LCNDA_UI.recentColors())).length, n);
        });

        await t('→ Toutes mes couleurs, contraste chiffré, aperçu daltonien', async () => {
            await openPip(); await p.click('.lc-pp [data-pp-all]');
            const t1 = await p.$eval('.lc-pp .lc-pp-list', e => e.textContent); assert.ok(t1.includes('⭐ Bleu des MAZAUD'));
            await p.click('.lc-pp [data-pp-back]');
            if (!(await p.$eval('.lc-pp-adv', e => e.open))) await p.click('.lc-pp-adv summary');
            await p.$eval('.lc-pp [data-pp-wcag]', e => e.closest('label').scrollIntoView({block: 'center'})); await p.click('.lc-pp label:has([data-pp-wcag])'); await sleep(100); await p.$eval('.lc-pp [data-pp-dalto]', e => e.closest('label').scrollIntoView({block: 'center'})); await p.click('.lc-pp label:has([data-pp-dalto])'); await sleep(150);
            assert.deepStrictEqual([(await LS('genealogie-pipette')).wcag, (await LS('genealogie-pipette')).dalto], [true, true]);
            assert.ok(/blanc [\d,]+ : 1 [✓✗]/.test(await p.$eval('.lc-pp-wcag', e => e.textContent)));
            assert.strictEqual(await p.$$eval('.lc-pp-dalto figure', l => l.length), 4);
            assert.ok(/a11y-sim-/.test(await p.$eval('.lc-pp-dalto span', e => e.getAttribute('style'))), 'les simulations de Réglages → Accessibilité');
        });

        await t('palette .gpl : écrite puis relue ; refus stricts', async () => {
            const r = await p.evaluate(() => { const P = window.LCNDA_EXT.pipette, out = {};
                const txt = P.gplText([{c: '#055dff', name: 'Bleu des MAZAUD'}, {c: '#7a2a2a', name: ''}]); out.txt = txt; out.back = P.parseGpl(txt);
                const bad = s => { try { P.parseGpl(s); return 'accepté'; } catch (e) { return e.message; } };
                out.b1 = bad('Palette\n1 2 3 x'); out.b2 = bad('GIMP Palette\n300 0 0 trop'); out.b3 = bad('GIMP Palette\n1 2 x'); out.b4 = bad('GIMP Palette\n# rien'); out.b5 = bad('GIMP Palette\n<script>alert(1)</script>');
                out.ok = P.parseGpl('\uFEFFGIMP Palette\r\nName: VALOMBRE\r\nColumns: 4\r\n#\r\n255 0 0\tRouge DURAND\r\n  0   0 255 Untitled\r\n');
                return out; });
            assert.ok(r.txt.startsWith('GIMP Palette\n'));
            assert.deepStrictEqual(r.back, [{c: '#055dff', name: 'Bleu des MAZAUD'}, {c: '#7a2a2a', name: ''}]);
            for (const k of ['b1', 'b2', 'b3', 'b4', 'b5']) assert.notStrictEqual(r[k], 'accepté', k);
            assert.deepStrictEqual(r.ok, [{c: '#ff0000', name: 'Rouge DURAND'}, {c: '#0000ff', name: ''}]);
        });

        await t('la fenêtre commune des couleurs : ⭐ Mes couleurs d’abord, clic droit sans la fermer', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.carres.closePop(false); const f = window.LCNDA_UI.colorField({value: '#111111'}); f.id = 'pp-test-field'; f.style.cssText = 'position:fixed;left:20px;top:120px;z-index:99999'; document.body.appendChild(f); });
            await p.click('#pp-test-field .ui-color-btn'); await p.waitForSelector('.ui-colorbox');
            const smalls = await p.$$eval('.ui-colorbox > small, .ui-colorbox [data-ui-hist] small', l => l.map(x => x.textContent));
            assert.ok(smalls.indexOf('⭐ Mes couleurs') >= 0 && smalls.indexOf('⭐ Mes couleurs') < smalls.indexOf('Récentes'), smalls.join(' | '));
            assert.ok((await p.$eval('.ui-colorbox .ui-sw-row.is-mine .ui-sw-btn', e => e.title)).startsWith('Bleu des MAZAUD'));
            await p.click('.ui-colorbox .ui-sw-row.is-mine .ui-sw-btn', {button: 'right'}); await p.waitForSelector('.ui-colorbox .ui-cmenu');
            await p.click('.ui-colorbox .ui-cmenu button:nth-child(2)'); await sleep(200); // ⭐ Ne plus garder
            assert.ok(await p.isVisible('.ui-colorbox'), 'la fenêtre reste ouverte');
            assert.deepStrictEqual(await LS('genealogie-mes-couleurs'), []);
            assert.strictEqual(await p.$$eval('.ui-colorbox .ui-sw-row.is-mine', l => l.length), 0, 'redessinée');
            await p.keyboard.press('Escape'); await p.evaluate(() => document.getElementById('pp-test-field')?.remove());
        });

        await t('consultation : on prend et on copie, rien n’est enregistré', async () => {
            await p.evaluate(() => document.documentElement.classList.add('base-readonly'));
            const before = await p.evaluate(() => [localStorage.getItem('genealogie-recent-colors'), localStorage.getItem('genealogie-mes-couleurs'), localStorage.getItem('genealogie-pipette')]);
            await openPip();
            assert.strictEqual(await p.$$eval('.lc-pp [data-pp-fav], .lc-pp [data-pp-clear], .lc-pp [data-pp-import], .lc-pp input[name="lc-pp-n"]', l => l.length), 0);
            await p.click('.lc-pp-shades button:last-child'); await sleep(100);
            await p.click('.lc-pp [data-pp-copy="hex"]'); await sleep(200);
            assert.strictEqual(await clip(), await cur());
            await p.evaluate(() => window.LCNDA_UI.rememberColor('#123456'));
            await p.click('.lc-pp-hist button:first-child', {button: 'right'});
            assert.deepStrictEqual(await p.$$eval('.lc-pp .ui-cmenu b', l => l.map(x => x.textContent)), ['Copier le code']);
            await p.keyboard.press('Escape'); await sleep(100);
            assert.strictEqual(await p.$$eval('.lc-pp .ui-cmenu', l => l.length), 0, 'Échap ferme le menu');
            assert.ok(await p.isVisible('.lc-cr-pop.lc-pp'), '… et seulement le menu');
            const after = await p.evaluate(() => [localStorage.getItem('genealogie-recent-colors'), localStorage.getItem('genealogie-mes-couleurs'), localStorage.getItem('genealogie-pipette')]);
            assert.deepStrictEqual(after, before);
            await p.evaluate(() => { document.documentElement.classList.remove('base-readonly'); window.LCNDA_EXT.carres.closePop(false); });
        });

        await t('390 px et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 800});
            await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); window.LCNDA_APPARENCE.topbarSetShown('act_pipette', true); }); await sleep(500);
            assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
            await p.evaluate(() => window.LCNDA_EXT.carres.closePop(false));
            await p.evaluate(() => window.LCNDA_EXT.carres.byId('pipette').go(document.getElementById('tb-go-act_pipette'))); await p.waitForSelector('.lc-pp [data-pp-copy]');
            await p.click('.lc-pp-adv summary');
            const m = await p.evaluate(() => { const e = document.querySelector('.lc-cr-pop.lc-pp'), r = e.getBoundingClientRect(), b = e.querySelector('.lc-cr-pop-body');
                const over = [...e.querySelectorAll('*')].filter(x => { const q = x.getBoundingClientRect(); return q.width && (q.right > r.right + 1 || q.left < r.left - 1); }).map(x => x.className || x.tagName).slice(0, 5);
                return {left: r.left, right: r.right, sw: b.scrollWidth, cw: b.clientWidth, over, doc: document.documentElement.scrollWidth}; });
            const bg = await p.$eval('.lc-cr-pop.lc-pp', e => getComputedStyle(e).backgroundColor); assert.ok(!/255, 255, 255/.test(bg), 'fond sombre : ' + bg);
            assert.ok(m.left >= 0 && m.right <= 390, JSON.stringify(m)); assert.ok(m.sw <= m.cw + 1, JSON.stringify(m)); assert.deepStrictEqual(m.over, []);
            await p.screenshot({path: '/tmp/claude-0/s/122761783791/scratchpad/pipette-390-sombre.png'});
        });

        await t('aucune erreur JS', async () => { assert.deepStrictEqual(errs, []); assert.deepStrictEqual(cons, []); });
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
