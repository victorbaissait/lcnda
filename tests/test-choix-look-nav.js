'use strict';
/**
 * Les douze petites choses de « Look et navigation » (choix 33) :   node tests/test-choix-look-nav.js
 * listes qui s’enregistrent seules, un seul endroit pour les raccourcis, « Proposer aux autres appareils », Je veux…, « thème »,
 * widget posé une seule fois, navigation gardée avec les boutons du haut, « Ce que j’ai changé » sans nom technique, chemins et mots.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const R = require('./robot-maladroit.js');
const root = path.join(__dirname, '..');
const src = f => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e && e.message || e).split('\n').slice(0, 4).join('\n    ')); } };
/* les textes affichés des scripts : sans la FAQ ni les lignes de commentaire */
const shown = () => fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js') && f !== 'heritage-more.js')
    .flatMap(f => src('assets/js/' + f).split('\n').filter(l => !/^\s*(\*|\/\/|\/\*)/.test(l)).map(l => ({f, l: l.replace(/\/\*.*?\*\//g, '').replace(/\s\/\/ .*$/, '')})));

(async () => {
    await t('10 · 11 · 12 : plus de « Réglages → Apparence → », de « mode simple » ni de ⇪ « Partager » dans les textes', async () => {
        const L = shown(), find = rx => L.filter(x => rx.test(x.l)).map(x => x.f);
        assert.deepEqual(find(/Réglages (→|›) Apparence/), []);
        assert.deepEqual(find(/en mode simple|le mode simple n’est|\(mode simple\)|les livres, le mode simple/), []);
        assert.deepEqual(find(/⇪[^'`]{0,20}[Pp]artag/), []);
    });
    await t('4 : Raccourcis et Je veux… partent avec « Proposer aux autres appareils »', async () => {
        const js = src('assets/js/app.js').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1];
        for (const k of ['genealogie-shortcuts', 'genealogie-shortcut-presets', 'genealogie-editor-shortcuts', 'genealogie-je-veux', 'genealogie-je-veux-presets']) {
            assert.ok(js.includes(`'${k}'`), k); assert.ok(src('api.php').includes(`'${k}'`), 'serveur ' + k);
        }
    });

    const B = await R.start({base: 'famille', w: 1440, h: 900, dark: false}), p = B.page;
    const go = async (tab, sub) => { await p.evaluate(async ([tab, sub]) => { const A = window.LCNDA_APP; A.state.maintenanceTab = tab; if (sub) A.state.regATab = {...(A.state.regATab || {}), [tab]: sub}; await A.setModule('maintenance'); }, [tab, sub]); await p.waitForTimeout(1500); };
    const ls = k => p.evaluate(k => localStorage.getItem(k), k);
    try {
        await B.go('#dashboard'); await p.waitForTimeout(1500);
        await t('1 · 6 : thèmes et formes s’enregistrent seuls, « ↺ » sur les deux ; on dit « thème »', async () => {
            await go('look_theme', 'Thème');
            await p.waitForSelector('#my-presets', {timeout: 20000});
            assert.equal(await p.$('[data-my-preset-saveorder]'), null, 'plus de bouton « Enregistrer l’ordre… »');
            assert.ok(await p.$('[data-my-preset-reset]'), '↺ des thèmes');
            assert.doesNotMatch(await p.locator('#workspace').innerText(), /\bpreset/i);
            await p.evaluate(() => { document.querySelector('#my-presets details').open = true; });
            await p.locator('#my-presets [data-order-key="soft"] [data-my-preset-show]').uncheck({force: true});
            assert.match(await ls('genealogie-design-custom-presets') || '', /"hidden":\["soft"\]/);
            await p.evaluate(() => document.querySelector('#my-presets [data-order-key="soft"] [data-my-preset-move="-1"]').click()); // flèches cachées à la souris (on glisse)
            assert.equal(JSON.parse(await ls('genealogie-design-custom-presets')).order[0], 'soft');
            await p.locator('[data-my-preset-reset]').click({force: true});
            assert.deepEqual(JSON.parse(await ls('genealogie-design-custom-presets')).order, []);
            await go('look_portraits');
            await p.waitForSelector('#lc-avatar-shapes', {timeout: 20000});
            assert.equal(await p.$('[data-shp-saveorder]'), null);
            await p.evaluate(() => { document.querySelector('#lc-avatar-shapes details').open = true; });
            const id = await p.locator('#lc-avatar-shapes [data-order-key]').nth(1).getAttribute('data-order-key');
            await p.locator(`#lc-avatar-shapes [data-order-key="${id}"] [data-shp-show]`).uncheck({force: true});
            assert.ok((await ls('genealogie-avatar-shapes') || '').includes(id), 'gardé sans bouton');
            assert.ok(await p.$('[data-shp-reset]'));
        });
        await t('2 · 3 : les touches des outils se règlent dans Raccourcis clavier seulement ; ↺ et « Réglages enregistrés » les couvrent', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-editor-shortcuts', JSON.stringify({montage: {'data-mt-cmd=split': 'S'}})));
            await go('montage_prefs');
            await p.waitForSelector('[data-mtp-allkeys]', {timeout: 20000});
            assert.equal(await p.$('[data-ek-box]'), null, 'pas de second réglage');
            await p.locator('[data-mtp-allkeys]').click({force: true});
            await p.waitForSelector('#editor-keys-box [data-ek-tab]', {timeout: 20000});
            assert.equal(await p.locator('#shortcut-reset-all').isDisabled(), false, 'une touche d’outil suffit');
            await p.locator('#shortcut-reset-all').click();
            assert.equal(await ls('genealogie-editor-shortcuts'), null);
            const code = src('assets/js/app.js'); assert.ok(/editors:editorShortcuts\(\)/.test(code), 'un réglage enregistré garde aussi les touches des outils');
        });
        await t('5 : « Je veux… » a ses Réglages enregistrés, et le détail est replié sous « Réglages avancés »', async () => {
            await go('je_veux');
            await p.waitForSelector('[data-jv-settings]', {timeout: 20000});
            assert.match(await p.locator('[data-jv-settings]').innerText(), /Réglages enregistrés/);
            assert.equal(await p.$eval('[data-jv-cover]', x => x.closest('details').open), false);
        });
        await t('7 : une seule place pour le widget ; l’ancien « en haut du tableau de bord » est repris', async () => {
            await p.evaluate(() => { localStorage.setItem('genealogie-je-veux', '{"widget":true}'); window.LCNDA_EXT.jeVeux.apply(); });
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await p.waitForTimeout(2500);
            assert.equal(await p.$$eval('#workspace [data-jv-wform]', x => x.length), 1, 'une seule fois');
            assert.equal(await p.$eval('#workspace .dashboard-widget', x => x.dataset.widgetType), 'je_veux_widget', 'en haut');
            assert.doesNotMatch(await ls('genealogie-je-veux') || '', /widget/);
        });
        await t('8 : une navigation gardée reprend aussi 🧮 et les autres boutons du haut', async () => {
            await go('look_layouts');
            await p.waitForSelector('[data-lnv-set-new]', {timeout: 20000});
            await p.locator('[data-lnv-set-new]').click({force: true}); await p.locator('[data-lnv-set-save]').click({force: true});
            const data = JSON.parse(await ls('genealogie-nav-sets'))[0].data;
            assert.equal(typeof data.shown?.calc, 'boolean'); assert.equal(typeof data.shown?.simple, 'boolean');
            const was = data.shown.calc;
            await p.evaluate(on => window.LCNDA_APPARENCE.topbarSetShown('calc', on), !was);
            await p.locator('[data-lnv-set-use]').first().click({force: true}); await p.waitForTimeout(500);
            assert.equal(await p.evaluate(() => window.LCNDA_APPARENCE.topbarShown('calc')), was);
        });
        await t('9 : « Ce que j’ai changé » montre les choix « lcnda- », et jamais un nom technique', async () => {
            await p.evaluate(() => { localStorage.setItem('genealogie-map-default', 'x'); localStorage.setItem('genealogie-map-zzz', '{"a":1}'); localStorage.setItem('lcnda-ecouter-vitesse', '{"last":1.5}'); localStorage.setItem('lcnda-tab', 'etat'); });
            await go('mes_changements');
            await p.waitForSelector('.mc-page [data-mc-row]', {timeout: 20000});
            const txt = await p.locator('.mc-page').textContent();
            assert.match(txt, /Écouter : la vitesse de lecture/);
            assert.match(txt, /Cartes et lieux : ses réglages/);
            assert.doesNotMatch(txt, /Map default|Map zzz|genealogie-|lcnda-/);
            const row = p.locator('.mc-page [data-mc-row]', {hasText: 'Cartes et lieux : ses réglages'});
            await row.locator('[data-mc-reset]').click();
            assert.equal(await ls('genealogie-map-zzz'), null); assert.equal(await ls('lcnda-tab'), 'etat', 'l’état de l’écran n’est pas touché');
        });
    } finally { await B.stop(); }
    console.log(`${pass} ✓, ${fail} ✗`); process.exit(fail ? 1 : 0);
})();
