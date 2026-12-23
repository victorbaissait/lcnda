'use strict';
/* 🌐 Un mot déjà traduit n'est pas traduit une deuxième fois.
 *     node tests/test-i18n-deux-fois.js
 * L'app traduit de deux façons : t('Prénom') dans le code, et un « filet » qui traduit les textes français écrits en dur dans la page.
 * En espagnol, « Prénom » donne « Nombre »… qui est aussi un mot français : le filet en faisait « Cantidad ».
 * 1. Node : translateText() laisse tranquille ce que t() et plural() viennent de rendre, seul ou au milieu d'un texte ; un mot français jamais rendu reste traduit.
 * 2. Navigateur (Playwright, sinon sauté) : la même chose dans une vraie page, dans les attributs, les boutons, et après un changement de langue.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const dict = code => JSON.parse(fs.readFileSync(path.join(root, 'assets/i18n', code + '.json'), 'utf8'));

(async () => {
    const I = require('../assets/js/app-i18n.js');
    const use = code => { I.provide(code, dict(code)); I.setLang(code); };
    await t('espagnol : « Prénom » rendu « Nombre » n’est pas repris comme le mot français « Nombre »', () => {
        use('es');
        assert.equal(I.translateText('Nombre'), 'Cantidad', 'le mot français écrit en dur est traduit');
        assert.equal(I.t('Prénom'), 'Nombre');
        assert.equal(I.translateText('Nombre'), null, 'le mot rendu par t() est laissé');
        assert.equal(I.translateText('✎ Nombre'), null, 'avec un symbole devant');
        assert.equal(I.translateText('Nombre :'), null, 'avec deux-points');
    });
    await t('anglais : « Boîte » rendu « Box », « Fermer » rendu « Close », « 3 places » : laissés tels quels', () => {
        use('en');
        for (const fr of ['Boîte', 'Fermer', 'Enregistrer']) { const out = I.t(fr); assert.notEqual(out, fr); assert.equal(I.translateText(out), null, fr + ' → ' + out); }
        const n = I.plural(3, 'lieu', 'lieux'); assert.equal(I.translateText(n), null, n);
    });
    await t('changer de langue oublie ce qui a été rendu avant', () => {
        use('es'); I.t('Prénom'); use('en'); use('es');
        assert.equal(I.translateText('Nombre'), 'Cantidad');
    });
    await t('le français écrit en dur reste traduit, même après des milliers de textes rendus', () => {
        use('en');
        for (let i = 0; i < 20000; i++) I.t('{n} personnes', {n: i});
        assert.equal(I.translateText('Enregistrer'), I.t('Enregistrer'));
    });

    let playwright = null; try { playwright = require('playwright'); } catch (_) { try { playwright = require('/opt/node22/lib/node_modules/playwright'); } catch (_2) { /* sans navigateur */ } }
    if (!playwright || process.env.SANS_NAVIGATEUR === '1') { console.log('· navigateur : sauté'); }
    else await t('navigateur : textes, attributs, boutons ; la langue change et revient', async () => {
        const b = await playwright.chromium.launch();
        try {
            const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
            await p.route('http://langue.test/**', r => {
                const u = new URL(r.request().url()); if (u.pathname === '/') return r.fulfill({contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="fr"><body><p id="brut">Nombre</p><div id="z"></div></body></html>'});
                const f = path.join(root, u.pathname.slice(1)); return fs.existsSync(f) ? r.fulfill({path: f}) : r.fulfill({status: 404, body: ''});
            });
            await p.goto('http://langue.test/'); await p.evaluate(() => localStorage.setItem('lcnda-langue', 'es')); await p.reload(); await p.addScriptTag({url: 'http://langue.test/assets/js/app-i18n.js'});
            const out = await p.evaluate(async () => {
                const I = window.LCNDA_I18N, T = I.t, z = document.getElementById('z'), brut = document.getElementById('brut'), wait = () => new Promise(r => setTimeout(r, 120)), res = {brut: brut.textContent};
                z.innerHTML = `<b>${T('Prénom')}</b><i title="${T('Prénom')}">✎ ${T('Prénom')}</i><input type="button" value="${T('Prénom')}"><em>Enregistrer</em>`; await wait();
                res.b = z.querySelector('b').textContent; res.i = z.querySelector('i').textContent; res.title = z.querySelector('i').title; res.value = z.querySelector('input').value; res.em = z.querySelector('em').textContent;
                I.setLang('fr'); await wait(); res.fr = brut.textContent; I.setLang('en'); await wait(); res.en = brut.textContent; return res;
            });
            assert.deepEqual(out, {brut: 'Cantidad', b: 'Nombre', i: '✎ Nombre', title: 'Nombre', value: 'Nombre', em: 'Guardar', fr: 'Nombre', en: dict('en').Nombre ?? out.en});
            assert.deepEqual(errors, []);
        } finally { await b.close(); }
    });
    console.log(`\n${count} réussi(s), ${failed} échec(s)`);
    process.exit(failed ? 1 : 0);
})();
