#!/usr/bin/env node
/* 🗂 Présentation des réglages : la nouvelle (recommandée) ou comme avant (assets/js/app-look-nav.js ; app.js reglagesA / setReglagesA).
 *  1. le bandeau « Les réglages ont été rangés autrement » : la première fois qu’on ouvre les Réglages, une seule fois ; reste pendant
 *     la visite, ×, « Où est passé… ? » ; jamais en mode consultation ni pour un invité du réseau local ; « Revenir à l’ancien » ;
 *  2. la carte « 🗂 Présentation des réglages » en tête de « ✓ Les 25 changements » : deux cases empilées avec ✓ · ✗, agit tout de suite,
 *     « ↶ Annuler » ; « Comme avant » montre la page Apparence d’avant, avec la même carte pour revenir ;
 *  3. « Comme avant » : chaque cadre des pages en onglets est encore là, et se voit ;
 *  4. la clé est dans SITE_DEFAULT_KEYS (app.js) et site_defaults_allowed_keys() (api.php) ; la FAQ en parle ;
 *  5. 390 px en sombre : le bandeau et la carte ne débordent pas ; aucune erreur, jamais confirm() / alert() / prompt().
 * Base : tests/prendre-depuis-seed.js.
 *   node tests/test-reglages-presentation.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const PRES = 'genealogie-reglages-presentation', SEEN = 'lcnda-reglages-annonce';

(async () => {
    await t('la clé est proposée aux autres appareils (SITE_DEFAULT_KEYS et site_defaults_allowed_keys) ; la FAQ en parle', async () => {
        const app = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1];
        const php = fs.readFileSync(path.join(root, 'api.php'), 'utf8').match(/function site_defaults_allowed_keys\(\): array\s*\{[^\[]*return \[([\s\S]*?)\];/)[1];
        assert.ok(app.includes(`'${PRES}'`), 'app.js'); assert.ok(php.includes(`'${PRES}'`), 'api.php');
        const faq = require(path.join(root, 'scripts/build-faq-i18n.js'));
        const e = faq.entries().find(x => /^Je préfère l’ancienne présentation des réglages/.test(x.q));
        assert.ok(e && /Comme avant/.test(e.a) && /↶ Annuler/.test(e.a), 'question de la FAQ');
        for (const L of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const txt = fs.readFileSync(path.join(root, `assets/i18n/faq/src/${L}/reglages-presentation.tsv`), 'utf8');
            assert.ok(txt.includes(`${e.id}.${e.ah}\t`), 'traduction ' + L);
        }
    });

    const B = await start();
    const p = B.page;
    try {
        const DO = (fn, arg) => p.evaluate(fn, arg);
        const idle = async (ms = 600) => { await sleep(ms); await p.waitForFunction(() => !document.querySelector('#workspace .loading-screen'), null, {timeout: 30000}).catch(() => {}); await sleep(250); };
        await p.waitForFunction(() => window.LCNDA_APP?.state && window.LCNDA_EXT?.lookNav, null, {timeout: 30000});
        await DO(({PRES, SEEN}) => { window.__dlg = []; ['confirm', 'alert', 'prompt'].forEach(k => { window[k] = (...a) => { window.__dlg.push(k + ':' + a.join(' ')); return null; }; }); localStorage.removeItem(PRES); localStorage.removeItem(SEEN); }, {PRES, SEEN});
        const go = async (page, tab = '') => { await DO(({page, tab}) => window.LCNDA_EXT.lookNav.goTo(page, tab), {page, tab}); await idle(); };
        const leave = async () => { await DO(() => window.LCNDA_APP.setModule('dashboard')); await idle(); };
        const banner = () => DO(() => { const b = document.querySelector('#workspace > #lnv-annonce'); return b && b.getClientRects().length ? b.textContent.replace(/\s+/g, ' ').trim() : ''; });
        const ls = k => DO(k => localStorage.getItem(k), k);
        const toastUndo = async re => { await p.waitForFunction(src => [...document.querySelectorAll('.toast')].some(x => new RegExp(src).test(x.textContent) && x.querySelector('button')), re.source, {timeout: 8000}); };
        const side = () => DO(() => [...document.querySelectorAll('#sidebar-content [data-side-value]')].map(b => b.dataset.sideValue));

        await t('bandeau : la première fois qu’on ouvre les Réglages — « Garder le nouveau », « Revenir à l’ancien », « Où est passé… ? », et ×', async () => {
            await go('look_theme', 'Thème');
            const txt = await banner();
            assert.match(txt, /Les réglages ont été rangés autrement\./);
            for (const w of ['Garder le nouveau', 'Revenir à l’ancien', 'Où est passé… ?']) assert.ok(txt.includes(w), w);
            assert.strictEqual(await ls(SEEN), '1', 'montré une fois : retenu');
            assert.strictEqual(await DO(() => document.querySelector('#workspace').firstElementChild?.id), 'lnv-annonce', 'tout en haut, hors des onglets de la page');
            await go('look_formes', 'Boutons'); assert.ok(await banner(), 'reste pendant la visite des Réglages');
            await p.click('#lnv-annonce [data-lnv-annonce="ou"]'); await idle();
            assert.strictEqual(await DO(() => window.LCNDA_APP.state.maintenanceTab), 'look_ou');
            assert.ok(await DO(() => document.querySelectorAll('#workspace tr[data-lnv-move]').length > 10), '« Où est passé… » s’ouvre');
            assert.ok(await banner(), 'le bandeau attend encore un choix');
            await p.click('#lnv-annonce [data-lnv-annonce="x"]'); await sleep(200);
            assert.strictEqual(await banner(), '', '× le ferme');
            await go('look_theme', 'Thème'); assert.strictEqual(await banner(), '', 'et il ne revient pas');
            assert.strictEqual(await ls(PRES), null, '× ne choisit rien à ta place');
            await leave(); await go('look_bilan'); assert.strictEqual(await banner(), '', 'une seule fois, même en revenant');
        });

        await t('bandeau : jamais en mode consultation ni pour un invité du réseau local', async () => {
            for (const mode of ['kiosk', 'guest']) {
                await leave();
                await DO(({PRES, SEEN, mode}) => { localStorage.removeItem(PRES); localStorage.removeItem(SEEN); if (mode === 'kiosk') document.body.classList.add('is-kiosk'); else window.LCNDA_GUEST = {name: 'Invité'}; }, {PRES, SEEN, mode});
                await go('look_theme', 'Thème');
                assert.strictEqual(await banner(), '', mode);
                assert.strictEqual(await ls(SEEN), null, mode + ' : rien n’est retenu, il viendra pour la personne de l’appareil');
                await DO(() => { document.body.classList.remove('is-kiosk'); delete window.LCNDA_GUEST; });
            }
        });

        await t('bandeau : « Revenir à l’ancien » → la page Apparence d’avant tout de suite, « ↶ Annuler » la remet', async () => {
            await leave(); await DO(({PRES, SEEN}) => { localStorage.removeItem(PRES); localStorage.removeItem(SEEN); }, {PRES, SEEN});
            await go('look_theme', 'Thème'); assert.ok(await banner());
            await p.click('#lnv-annonce [data-lnv-annonce="old"]'); await idle(900);
            assert.strictEqual(await ls(PRES), 'old');
            assert.strictEqual(await DO(() => window.LCNDA_APP.state.maintenanceTab), 'design');
            assert.strictEqual(await banner(), '');
            const s = await side(); assert.ok(s.includes('design') && !s.includes('look_theme'), 'la colonne d’avant : ' + s.slice(0, 8).join(','));
            await toastUndo(/présentation comme avant/);
            await p.locator('.toast', {hasText: 'présentation comme avant'}).last().locator('button', {hasText: 'Annuler'}).click(); await idle(900);
            assert.notStrictEqual(await ls(PRES), 'old', '↶ Annuler'); assert.strictEqual(await DO(() => window.LCNDA_APP.reglagesA()), true);
            assert.strictEqual(await DO(() => window.LCNDA_APP.state.maintenanceTab), 'look_bilan', 'on revient là où est la carte');
        });

        await t('carte « 🗂 Présentation des réglages » en tête de « ✓ Les 25 changements » : deux cases empilées, ✓ · ✗, « Nouvelle » cochée', async () => {
            await go('look_bilan');
            const c = await DO(() => { const box = document.querySelector('#workspace #lnv-pres'); if (!box) return null; const page = box.closest('.page'), list = page?.querySelector('.lnv-bilan');
                return {afterHead: !!list && box.getBoundingClientRect().bottom <= list.getBoundingClientRect().top && !!(page.querySelector('.page-header').compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING), inPage: !!page, h: box.querySelector('h3').textContent.trim(),
                    opts: [...box.querySelectorAll('input[name="lnv_pres"]')].map(i => [i.value, i.checked, i.closest('label').textContent.replace(/\s+/g, ' ').trim()]),
                    stacked: (() => { const l = [...box.querySelectorAll('label.lc-tf-o')].map(x => x.getBoundingClientRect()); return l.length === 2 && l[1].top >= l[0].bottom - 1; })()}; });
            assert.ok(c && c.inPage && c.afterHead, 'en tête de la page');
            assert.match(c.h, /Présentation des réglages/);
            assert.deepStrictEqual(c.opts.map(o => [o[0], o[1]]), [['a', true], ['old', false]]);
            assert.match(c.opts[0][2], /^Nouvelle \(recommandée\).*✓ .*✗ /); assert.match(c.opts[1][2], /^Comme avant.*✓ .*✗ /);
            assert.ok(c.stacked, 'empilées');
        });

        await t('« Comme avant » : tout de suite, la page Apparence d’avant avec la même carte (« Comme avant » cochée) ; « ↶ Annuler »', async () => {
            await go('look_bilan');
            await p.check('#lnv-pres input[value="old"]'); await idle(900);
            assert.strictEqual(await ls(PRES), 'old');
            assert.strictEqual(await DO(() => window.LCNDA_APP.state.maintenanceTab), 'design');
            await p.waitForSelector('#workspace #lnv-pres', {timeout: 10000});
            assert.strictEqual(await DO(() => document.querySelector('#lnv-pres input[value="old"]').checked), true);
            assert.strictEqual(await DO(() => { const box = document.querySelector('#lnv-pres'), form = document.querySelector('#workspace #design-form'); return !!form && box.getBoundingClientRect().bottom <= form.getBoundingClientRect().top; }), true, 'en tête d’Apparence, avant les réglages');
            await toastUndo(/présentation comme avant/);
            await p.locator('.toast', {hasText: 'présentation comme avant'}).last().locator('button', {hasText: 'Annuler'}).click(); await idle(900);
            assert.strictEqual(await DO(() => window.LCNDA_APP.reglagesA()), true, '↶ Annuler');
            assert.strictEqual(await DO(() => window.LCNDA_APP.state.maintenanceTab), 'look_bilan');
        });

        await t('« Comme avant » montre vraiment tout : chaque cadre des pages en onglets est sur la page Apparence d’avant, visible', async () => {
            // les cadres de la nouvelle présentation (pages Look et Navigation), relevés onglet par onglet
            const frames = new Set();
            for (const pg of ['look_theme', 'look_portraits', 'look_msgs', 'look_layouts', 'nav_menus']) {
                await go(pg); const n = await DO(() => document.querySelectorAll('#workspace .reg-a-tabs [data-reg-a-tab]').length);
                for (let i = 0; i < Math.max(1, n); i++) {
                    if (n) { await p.click(`#workspace .reg-a-tabs [data-reg-a-tab="${i}"]`); await sleep(150); }
                    (await DO(() => [...document.querySelectorAll('#workspace > .page [id]')].filter(e => e.getClientRects().length && !e.closest('.reg-a-off')).map(e => e.id)
                        .filter(id => /^(lc-|design-form$|my-presets$)/.test(id)))).forEach(id => frames.add(id));
                }
            }
            assert.ok(frames.size >= 10, 'des cadres relevés : ' + [...frames].join(' '));
            await go('look_bilan'); await p.check('#lnv-pres input[value="old"]'); await idle(1200);
            const st = await DO(() => ({tab: window.LCNDA_APP.state.maintenanceTab, a: window.LCNDA_APP.reglagesA(), h: document.querySelector('#workspace h2')?.textContent, form: !!document.querySelector('#workspace #design-form')}));
            assert.ok(st.tab === 'design' && !st.a, JSON.stringify(st));
            await p.waitForSelector('#workspace #design-form', {timeout: 15000}); await sleep(800);
            const miss = await DO(ids => ids.filter(id => { const e = document.getElementById(id); return !e || !e.getClientRects().length || e.closest('[hidden],.reg-a-off'); }), [...frames]);
            assert.deepStrictEqual(miss, [], 'introuvables ou cachés comme avant');
            // (la police : le menu est caché dès le départ, c'est son bouton « Aa … » qui se voit, #detect-local-fonts)
            const fields = await DO(() => ['preset', 'blue', 'fontScale', 'navPosition', 'ownerFirst', 'interfaceLanguage', 'defaultCalendar'].filter(n => { const e = document.querySelector(`#design-form [name="${n}"]`); return !e || !e.getClientRects().length; })
                .concat(document.querySelector('#design-form [name="fontFamily"]') && document.querySelector('#design-form #detect-local-fonts')?.getClientRects().length ? [] : ['fontFamily (bouton Aa)']));
            assert.deepStrictEqual(fields, [], 'les champs d’avant se voient');
            await p.check('#lnv-pres input[value="a"]'); await idle(900);
            assert.strictEqual(await ls(PRES), 'a'); assert.strictEqual(await DO(() => window.LCNDA_APP.state.maintenanceTab), 'look_bilan');
        });

        await t('390 px en sombre : le bandeau et la carte ne débordent pas', async () => {
            await p.setViewportSize({width: 390, height: 844}); await DO(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await leave(); await DO(({PRES, SEEN}) => { localStorage.removeItem(PRES); localStorage.removeItem(SEEN); }, {PRES, SEEN});
            await go('look_bilan');
            const r = await DO(() => { const out = e => { if (!e) return 'absent'; const b = e.getBoundingClientRect(); return b.left < -1 || b.right > innerWidth + 1 ? [b.left, b.right] : ''; };
                return {over: document.documentElement.scrollWidth - innerWidth, banner: out(document.getElementById('lnv-annonce')), card: out(document.getElementById('lnv-pres')),
                    acts: [...document.querySelectorAll('#lnv-annonce button')].map(out).filter(Boolean)}; });
            await DO(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900});
            assert.deepStrictEqual(r, {over: 0, banner: '', card: '', acts: []});
        });

        await t('aucune erreur JavaScript, jamais confirm / alert / prompt', async () => { assert.deepStrictEqual(B.errs, []); assert.deepStrictEqual(await DO(() => window.__dlg || []), []); });
    } finally { await B.stop(); }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
