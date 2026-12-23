#!/usr/bin/env node
/* ✨ Réglages › Look et Navigation (maquette VALIDÉE docs/design/look-navigation-bilan.html ; assets/js/app-look-nav.js et les écrans touchés).
 *  1. les pages de la maquette : Thème et couleurs (6 onglets, « Le reste » vidé), « Formes et tailles » (Nouveau : 5 onglets), Notifications,
 *     Menus et colonne (Menu, Écrans montrés, Colonne, Boutons du haut, Ouverture), « ✓ Les 25 changements », « 🧾 Où est passé… » ;
 *  2. chaque réglage d’avant est encore là, à sa nouvelle place, et listé dans « Où est passé… » (↗ y mène) ; les valeurs déjà choisies sont gardées ;
 *  3. les 25 changements : 25 lignes, chacune avec ↗ Voir, et ce qu’elles annoncent est bien à l’écran ;
 *  4. ⋯ et clic droit sur une navigation gardée (Utiliser, Remplacer, Renommer, Supprimer + « ↶ Annuler ») ; ce qu’on voit après la création ;
 *  5. les options qui n’apparaissent qu’une fois la case choisie (À heures fixes, Grisage, Garder la navigation, Exceptions) ;
 *  6. consultation (kiosque) : tout se voit, rien ne se change ;
 *  7. 390 px en sombre : rien ne déborde ; aucune erreur, jamais de confirm() / alert() / prompt().
 * Base : tests/prendre-depuis-seed.js (familles MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *   node tests/test-look-navigation.js */
'use strict';
const assert = require('assert');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

(async () => {
    const B = await start();
    const p = B.page;
    try {
        const DO = (fn, arg) => p.evaluate(fn, arg);
        const idle = async (ms = 600) => { await sleep(ms); await p.waitForFunction(() => !document.querySelector('#workspace .loading-screen'), null, {timeout: 30000}).catch(() => {}); await sleep(250); };
        await p.waitForFunction(() => window.LCNDA_APP?.state && window.LCNDA_EXT?.lookNav, null, {timeout: 30000});
        await DO(() => { window.__dlg = []; ['confirm', 'alert', 'prompt'].forEach(k => { window[k] = (...a) => { window.__dlg.push(k + ':' + a.join(' ')); return null; }; }); localStorage.removeItem('genealogie-reglages-presentation'); });
        const go = async (page, tab = '') => { await DO(({page, tab}) => window.LCNDA_EXT.lookNav.goTo(page, tab), {page, tab}); await idle(); };
        const tabs = () => DO(() => [...document.querySelectorAll('#workspace .reg-a-tabs [role="tab"]')].map(b => b.textContent.replace(/\s+/g, ' ').trim()));
        const curTab = () => DO(() => document.querySelector('#workspace .reg-a-tabs [role="tab"][aria-selected="true"]')?.textContent.replace(/\s+/g, ' ').trim() || '');
        const vis = sel => DO(sel => { const e = document.querySelector(sel); return !!e && !!e.getClientRects().length && !e.closest('[hidden],.reg-a-off'); }, sel);
        const visText = re => DO(src => { const r = new RegExp(src); return [...document.querySelectorAll('#workspace h3, #workspace h4, #workspace legend')].some(h => r.test(h.textContent.trim()) && h.getClientRects().length && !h.closest('[hidden],.reg-a-off')); }, re.source);
        const closeAll = () => DO(() => { document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); });
        const sideItems = () => DO(() => [...document.querySelectorAll('#sidebar-content button, #sidebar-content a')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean));

        await t('les pages de la maquette sont dans la colonne des Réglages (Formes et tailles, Notifications, Menus et colonne, Les 25 changements, Où est passé…)', async () => {
            await go('look_theme', 'Thème');
            const s = await sideItems();
            for (const w of ['Thème et couleurs', 'Formes et tailles', 'Notifications', 'Menus et colonne', 'Les 25 changements', 'Où est passé', 'Visionneuse et lecteur', 'Ce que j’ai changé'])
                assert.ok(s.some(x => x.includes(w)), w + ' — ' + s.join(' | '));
            assert.ok(!s.some(x => /Menus, colonne et listes|Notifications et boutons/.test(x)), 'les anciens noms ont disparu de la colonne');
            assert.ok(s.some(x => /Pour vérifier/.test(x)) || await DO(() => /Pour vérifier/.test(document.getElementById('sidebar-content').textContent)), 'le groupe « Pour vérifier »');
        });

        await t('Thème et couleurs : Thème, Cadres, Fonds, Texte et liens, « Langue, noms, dates, unités », Icône de l’app (« Le reste » vidé, donc caché)', async () => {
            await go('look_theme', 'Thème');
            assert.deepStrictEqual(await tabs(), ['Thème', 'Cadres', 'Fonds', 'Texte et liens', 'Langue, noms, dates, unités', 'Icône de l’app']);
        });
        await t('Formes et tailles (Nouveau) : Boutons, Interrupteurs, Listes, Icônes, Densité', async () => {
            await go('look_formes', 'Boutons');
            assert.deepStrictEqual(await tabs(), ['Boutons', 'Interrupteurs', 'Listes', 'Icônes', 'Densité']);
        });
        await t('Menus et colonne : Menu, Écrans montrés, Colonne, Boutons du haut, Ouverture', async () => {
            await go('nav_menus', 'Menu');
            assert.deepStrictEqual(await tabs(), ['Menu', 'Écrans montrés', 'Colonne', 'Boutons du haut', 'Ouverture']);
        });

        // [page, onglet, ce qui doit s'y voir]
        const PLACES = [
            ['look_theme', 'Thème', ['#lc-theme-follow', '[name="preset"]', '#lnv-theme-extra']],
            ['look_theme', 'Texte et liens', ['#lnv-font', '[name="fontScale"]', '#lc-liens-panel', '[data-lnv-underline]']],
            ['look_theme', 'Langue, noms, dates, unités', ['[name="interfaceLanguage"]', '[name="defaultCalendar"]', '#lnv-print-lang', '#lc-noms-dates', '#lc-distances', '#lc-accord']],
            ['look_formes', 'Boutons', ['#lc-a6-host']],
            ['look_formes', 'Interrupteurs', ['#lc-k16-host', '#lnv-switch-more']],
            ['look_formes', 'Listes', ['#lc-a8-host', '#h-hidden-rows']],
            ['look_formes', 'Icônes', ['#lc-a3-host', '#lnv-icons-more']],
            ['look_formes', 'Densité', ['#lc-a2-host', '#lnv-density-more']],
            ['look_msgs', '', ['.toast-prefs', '.toast-more']],
            ['look_layouts', '', ['#lnv-navsets']],
            ['nav_menus', 'Menu', ['#lnv-menu-place', '#lc-mcache-host']],
            ['nav_menus', 'Écrans montrés', ['#lc-usage']],
            ['nav_menus', 'Boutons du haut', ['#lnv-tb-click', '#lc-topbar-buttons', '[name="ownerFirst"]', '[name="ownerLast"]']],
            ['nav_menus', 'Ouverture', ['#lc-start-screen']],
            ['viewer_prefs', '', ['#lb-av-skip']]];
        await t('chaque réglage d’avant est encore là, à sa nouvelle place (et visible)', async () => {
            const miss = [];
            for (const [pg, tb, sels] of PLACES) {
                await go(pg, tb);
                if (tb) assert.strictEqual(await curTab(), tb, pg);
                for (const s of sels) if (!(await vis(s))) miss.push(`${pg} › ${tb} : ${s}`);
            }
            assert.deepStrictEqual(miss, []);
            await go('look_theme', 'Langue, noms, dates, unités');
            assert.ok(await DO(() => !!document.querySelector('#design-form [name="fontFamily"]') && !!document.querySelector('#design-form [name="navPosition"]') && !!document.querySelector('#design-form [name="brandDisplay"]')), 'les champs d’origine restent dans le formulaire (écrits par les nouvelles cases)');
            await go('nav_menus', 'Menu'); assert.ok(await visText(/^Ordre et noms du menu principal/), 'Ordre et noms du menu principal');
            const order = await DO(() => { const page = document.querySelector('#workspace > .page'), kids = [...page.children]; const top = el => { while (el && el.parentElement !== page) el = el.parentElement; return el; };
                const h = [...page.querySelectorAll('h3,h4,legend')].find(x => /^Ordre et noms du menu principal/.test(x.textContent.trim())); return [kids.indexOf(document.getElementById('lnv-menu-place')), kids.indexOf(top(h))]; });
            assert.ok(order[0] >= 0 && order[0] < order[1], '« Où est le menu » est au-dessus de l’ordre du menu : ' + order);
            await go('nav_menus', 'Colonne'); assert.ok(await visText(/^Colonne de gauche/), 'Colonne de gauche');
            await go('nav_menus', 'Boutons du haut');
            const o2 = await DO(() => { const page = document.querySelector('#workspace > .page'), kids = [...page.children]; const top = el => { while (el && el.parentElement !== page) el = el.parentElement; return el; }; return [kids.indexOf(document.getElementById('lnv-tb-click')), kids.indexOf(top(document.getElementById('lc-topbar-buttons')))]; });
            assert.ok(o2[0] >= 0 && o2[0] < o2[1], '« Le clic sur un bouton d’outil » avant les boutons du haut : ' + o2);
            await go('accessibilite', 'app');
            assert.ok(await vis('#lnv-focus'), 'le contour du clavier (Accessibilité)');
            assert.ok(await vis('.a11y-font-moved'), 'Accessibilité montre un raccourci vers la police');
        });

        await t('« 🧾 Où est passé… » : 21 réglages avant → après ; chaque ↗ mène à la bonne page et au bon onglet, qui n’est pas vide ; la recherche filtre', async () => {
            await go('look_ou');
            const rows = await DO(() => [...document.querySelectorAll('#workspace tr[data-lnv-move]')].map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim())));
            assert.strictEqual(rows.length, 21, 'MOVES (20 + « ⚖️ Dossiers de succession », qui suivent 🧭 Usage de l’app)');
            for (const w of ['Dossiers de succession', 'Premier écran à l’ouverture', 'Police', 'Liens toujours soulignés', 'Durée des messages', 'Forme des boutons', 'Interrupteurs ou cases', 'Forme des listes', 'Lignes cachées', 'Icônes', 'Densité', 'Calendrier par défaut', 'Langue de l’app', 'Prénom affiché', 'Lecteur audio', 'Le clic ouvre', '🧓 Mode simple', '🧭 Usage de l’app'])
                assert.ok(rows.some(r => r[0].includes(w)), w);
            assert.ok(rows.every(r => r[1] && r[2] && r[1] !== r[2]), 'avant et après remplis');
            const moves = await DO(() => window.LCNDA_EXT.lookNav.MOVES.map(m => [m[3], m[4]]));
            for (let i = 0; i < moves.length; i++) {
                await go('look_ou');
                await p.click(`#workspace tr[data-lnv-move]:nth-child(${i + 1}) [data-lnv-go]`); await idle(400);
                const [pg, tb] = moves[i];
                const s = await DO(() => ({tab: window.LCNDA_APP.state.maintenanceTab, a11y: sessionStorage.getItem('lcnda-a11y-tab') || '', n: document.querySelector('#workspace').textContent.trim().length,
                    cur: document.querySelector('#workspace .reg-a-tabs [role="tab"][aria-selected="true"]')?.textContent.replace(/\s+/g, ' ').trim() || ''}));
                assert.strictEqual(s.tab, pg, 'ligne ' + (i + 1));
                if (tb && pg === 'accessibilite') assert.strictEqual(s.a11y, tb);
                else if (tb) assert.strictEqual(s.cur, tb, 'ligne ' + (i + 1));
                assert.ok(s.n > 200, 'la page n’est pas vide');
            }
            await go('look_ou');
            await p.fill('#workspace [data-lnv-ou-q]', 'police'); await sleep(200);
            const n = await DO(() => document.querySelectorAll('#workspace tr[data-lnv-move]').length);
            assert.ok(n >= 1 && n < 21, 'filtré : ' + n);
            await p.fill('#workspace [data-lnv-ou-q]', 'zzzz'); await sleep(200);
            assert.ok(await DO(() => /Aucun réglage ne correspond/.test(document.getElementById('workspace').textContent)));
        });

        await t('les valeurs choisies avant le déplacement sont gardées (lecteur, lignes cachées, menu en bas, police, messages)', async () => {
            await DO(() => { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.avSkipSeconds = 30; d.navPosition = 'bottom'; localStorage.setItem('genealogie-design', JSON.stringify(d));
                localStorage.setItem('genealogie-hidden-rows', JSON.stringify({mode: 'keep', level: 45}));
                const a = JSON.parse(localStorage.getItem('genealogie-accessibilite') || '{}'); a.font = 'dys'; localStorage.setItem('genealogie-accessibilite', JSON.stringify(a));
                const m = JSON.parse(localStorage.getItem('genealogie-messages') || '{}'); m.size = '18'; localStorage.setItem('genealogie-messages', JSON.stringify(m)); });
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state && window.LCNDA_EXT?.lookNav, null, {timeout: 30000}); await idle();
            await DO(() => { window.__dlg = []; ['confirm', 'alert', 'prompt'].forEach(k => { window[k] = (...a) => { window.__dlg.push(k + ':' + a.join(' ')); return null; }; }); });
            await go('viewer_prefs'); assert.strictEqual(await DO(() => document.querySelector('[data-lb-av-skip]')?.value), '30');
            await go('look_formes', 'Listes'); assert.strictEqual(await DO(() => document.querySelector('#h-hidden-rows input[name="hr-mode"][value="keep"]')?.checked), true);
            await go('nav_menus', 'Menu'); assert.strictEqual(await DO(() => document.querySelector('input[name="lnv_navPosition"]:checked')?.value), 'bottom');
            await go('look_theme', 'Texte et liens'); assert.strictEqual(await DO(() => document.querySelector('input[name="lnv_font"]:checked')?.value), 'dys');
            await go('look_msgs'); await p.waitForFunction(() => document.querySelector('select[data-toast-size]')?.value === '18', null, {timeout: 15000}).catch(() => {}); assert.strictEqual(await DO(() => document.querySelector('select[data-toast-size]')?.value), '18');
            await DO(() => { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); delete d.avSkipSeconds; delete d.navPosition; localStorage.setItem('genealogie-design', JSON.stringify(d)); localStorage.removeItem('genealogie-hidden-rows');
                const a = JSON.parse(localStorage.getItem('genealogie-accessibilite') || '{}'); delete a.font; localStorage.setItem('genealogie-accessibilite', JSON.stringify(a)); localStorage.removeItem('genealogie-messages'); });
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state && window.LCNDA_EXT?.lookNav, null, {timeout: 30000}); await idle();
            await DO(() => { window.__dlg = []; ['confirm', 'alert', 'prompt'].forEach(k => { window[k] = (...a) => { window.__dlg.push(k + ':' + a.join(' ')); return null; }; }); });
        });

        await t('« ✓ Les 25 changements » : 25 lignes (Fusionné, Plus clair, Déplacé, Nouveau), chacune avec ↗ Voir qui mène à sa page', async () => {
            await go('look_bilan');
            const li = await DO(() => [...document.querySelectorAll('#workspace [data-lnv-change]')].map(l => [l.dataset.lnvChange, l.textContent.replace(/\s+/g, ' ').trim(), !!l.querySelector('[data-lnv-go]')]));
            assert.strictEqual(li.length, 25);
            assert.ok(li.every(x => x[2]), 'un ↗ par ligne');
            const kinds = li.reduce((o, [k]) => (o[k] = (o[k] || 0) + 1, o), {});
            assert.ok(kinds.fus >= 3 && kinds.ren >= 3 && kinds.mov >= 3 && kinds.new >= 5, JSON.stringify(kinds));
            const bil = await DO(() => window.LCNDA_EXT.lookNav.BILAN.map(b => [b[2], b[3]]));
            for (let i = 0; i < bil.length; i++) {
                await go('look_bilan');
                await p.click(`#workspace [data-lnv-change]:nth-child(${i + 1}) [data-lnv-go]`); await idle(350);
                assert.strictEqual(await DO(() => window.LCNDA_APP.state.maintenanceTab), bil[i][0], 'changement ' + (i + 1));
            }
            await go('look_bilan'); await p.click('#workspace .lnv-bilan > p [data-lnv-go="look_ou"]'); await idle(300);
            assert.strictEqual(await DO(() => window.LCNDA_APP.state.maintenanceTab), 'look_ou');
        });

        await t('ce que les 25 changements annoncent est à l’écran (noms nouveaux, cases, choix en plus)', async () => {
            await go('look_theme', 'Thème');
            assert.ok(await DO(() => !!document.querySelector('input[name="themeMode"][value="heures"]')), 'À heures fixes');
            assert.ok(await DO(() => !!document.querySelector('[data-lnv="sel"]') && !!document.querySelector('input[name="lnv_sb"]')), 'texte sélectionné, barres de défilement');
            const bt = await DO(() => [...document.querySelectorAll('#workspace button')].map(b => b.textContent.trim()));
            assert.ok(bt.some(x => x.includes('Proposer ces réglages aux autres appareils')) && bt.some(x => x.includes('📥 Prendre les réglages proposés')), 'défaut du site renommé');
            assert.ok(!bt.some(x => /défaut du site/i.test(x)), 'plus de « défaut du site » dans les boutons');
            await go('look_theme', 'Cadres');
            assert.ok(await DO(() => /↺ Remettre comme au départ/.test(document.getElementById('workspace').textContent)), 'un seul nom pour remettre à zéro');
            await go('look_msgs');
            assert.ok(await DO(() => !!document.querySelector('select[data-toast-size]') && document.querySelectorAll('[data-toast-max] option').length === 6 && document.querySelectorAll('[data-toast-sound] option').length >= 8), 'messages : taille, nombre affiché, sons');
            assert.ok(await DO(() => [...document.querySelectorAll('.toast-prefs option, .toast-prefs label')].some(o => /Jusqu’à ce que je le ferme/.test(o.textContent))), '« jusqu’à ce que je le ferme »');
            await go('look_formes', 'Interrupteurs');
            assert.ok(await DO(() => ['swSize', 'swColor', 'swText'].every(k => document.querySelector(`[data-lnv="${k}"]`))));
            await go('look_formes', 'Icônes');
            assert.ok(await DO(() => !!document.querySelector('[data-lnv-range="icw"]') && ['icBar', 'icSide', 'icFiche'].every(k => document.querySelector(`[data-lnv="${k}"]`))));
            await go('look_formes', 'Densité');
            assert.strictEqual(await DO(() => document.querySelectorAll('[data-lnv-dens]').length), 5);
            await go('look_theme', 'Langue, noms, dates, unités');
            assert.ok(await DO(() => document.querySelector('[data-lnv="printLang"]')?.options.length > 8), 'langue des impressions');
            await go('accessibilite', 'simple');
            assert.ok(await DO(() => /Mode grand-parent/.test(document.getElementById('workspace').textContent) && ![...document.querySelectorAll('#workspace [role="tab"], #workspace .ms-pagetabs button')].some(b => /Mode simple/.test(b.textContent))), '🧓 Mode grand-parent');
        });

        await t('les options qui n’apparaissent qu’une fois la case choisie (À heures fixes, Grisage, Exceptions, Garder la navigation)', async () => {
            await go('look_theme', 'Thème');
            const d0 = await DO(() => localStorage.getItem('genealogie-design'));
            assert.strictEqual(await DO(() => document.querySelector('[data-tf-hours]')?.hidden), true, 'heures cachées au départ');
            await p.click('input[name="themeMode"][value="heures"]'); await idle(400);
            assert.ok(await DO(() => { const h = document.querySelector('[data-tf-hours]'); return !!h && !h.hidden && !!h.querySelector('input[name="themeDarkFrom"]') && !!h.querySelector('input[name="themeLightFrom"]'); }), 'Sombre à partir de / Clair à partir de');
            assert.strictEqual(await DO(() => JSON.parse(localStorage.getItem('genealogie-design') || '{}').themeMode), 'heures', 'gardé');
            await DO(d0 => { if (d0 == null) localStorage.removeItem('genealogie-design'); else localStorage.setItem('genealogie-design', d0); window.LCNDA_APP.applyDesign?.(); }, d0);
            await go('look_formes', 'Listes');
            await p.click('#h-hidden-rows input[name="hr-mode"][value="keep"]'); await sleep(200);
            assert.strictEqual(await DO(() => document.querySelector('#h-hidden-rows .h-hr-level').hidden), true);
            await p.click('#h-hidden-rows input[name="hr-mode"][value="dim"]'); await sleep(200);
            assert.strictEqual(await DO(() => document.querySelector('#h-hidden-rows .h-hr-level').hidden), false, 'le grisage apparaît');
            await DO(() => localStorage.removeItem('genealogie-hidden-rows'));
            await go('nav_menus', 'Boutons du haut');
            const ex = await DO(() => { const d = document.querySelector('#lnv-tb-click details'); const before = d && !d.open; d.querySelector('summary').click(); return {before, after: d.open, n: d.querySelectorAll('select[data-lnv-tb-exc]').length}; });
            assert.ok(ex.before && ex.after && ex.n >= 1, JSON.stringify(ex));
            await go('look_layouts');
            assert.strictEqual(await DO(() => document.querySelector('#lnv-navsets [data-lnv-saverow]').hidden), true);
            await p.click('#lnv-navsets [data-lnv-set-new]'); await sleep(200);
            assert.strictEqual(await DO(() => document.querySelector('#lnv-navsets [data-lnv-saverow]').hidden), false, 'le nom apparaît après « ＋ Garder… »');
        });

        await t('🧭 Mes réglages de navigation : garder (ce qu’on voit après), ⋯ et clic droit (même menu), renommer, supprimer avec « ↶ Annuler »', async () => {
            await DO(() => localStorage.removeItem('genealogie-nav-sets'));
            await go('look_layouts');
            await p.click('#lnv-navsets [data-lnv-set-new]'); await sleep(150);
            await p.fill('#lnv-navsets [data-lnv-set-name]', 'Recherche VALOMBRE'); await p.press('#lnv-navsets [data-lnv-set-name]', 'Enter'); await sleep(300);
            const row = await DO(() => { const r = document.querySelector('#lnv-navsets [data-lnv-set]'); return r ? {txt: r.textContent.replace(/\s+/g, ' ').trim(), use: !!r.querySelector('[data-lnv-set-use]'), more: !!r.querySelector('[data-lnv-set-more]')} : null; });
            assert.ok(row && /Recherche VALOMBRE/.test(row.txt) && row.use && row.more, JSON.stringify(row));
            const saved = await DO(() => JSON.parse(localStorage.getItem('genealogie-nav-sets'))[0]);
            assert.ok(saved.data && 'genealogie-menu-order' in saved.data && saved.data.design, 'la navigation gardée');
            await closeAll(); await p.click('#lnv-navsets [data-lnv-set-more]'); await sleep(250);
            const m1 = await DO(() => [...document.querySelectorAll('.ui-actmenu [role="menuitem"], .ui-actmenu button')].map(b => b.textContent.replace(/\s+/g, ' ').trim()));
            for (const w of ['Utiliser', 'Remplacer par la navigation actuelle', 'Renommer', 'Supprimer']) assert.ok(m1.some(x => x.includes(w)), w + ' : ' + m1.join(' | '));
            await closeAll();
            await p.click('#lnv-navsets [data-lnv-set] b', {button: 'right'}); await sleep(250);
            const m2 = await DO(() => [...document.querySelectorAll('.ui-actmenu [role="menuitem"], .ui-actmenu button')].map(b => b.textContent.replace(/\s+/g, ' ').trim()));
            const own = m => m.filter(x => !/^🖼|^↺Comme les autres/.test(x)); // les cadres de l’app ajoutent, comme partout au clic droit, « 🖼 Cadre… »
            assert.deepStrictEqual(own(m2), own(m1), 'clic droit = ⋯');
            await DO(() => [...document.querySelectorAll('.ui-actmenu [role="menuitem"], .ui-actmenu button')].find(b => /Renommer/.test(b.textContent)).click()); await sleep(250);
            await p.fill('#lnv-navsets [data-lnv-rename]', 'Présentation LACOMBE'); await p.press('#lnv-navsets [data-lnv-rename]', 'Enter'); await sleep(300);
            assert.strictEqual(await DO(() => JSON.parse(localStorage.getItem('genealogie-nav-sets'))[0].name), 'Présentation LACOMBE');
            await closeAll(); await p.click('#lnv-navsets [data-lnv-set-more]'); await sleep(250);
            await DO(() => [...document.querySelectorAll('.ui-actmenu [role="menuitem"], .ui-actmenu button')].find(b => /Supprimer/.test(b.textContent)).click()); await sleep(300);
            assert.strictEqual(await DO(() => localStorage.getItem('genealogie-nav-sets')), null, 'supprimée');
            const undo = await DO(() => { const b = [...document.querySelectorAll('.toast-region button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; });
            assert.ok(undo, '« ↶ Annuler » dans le message'); await sleep(300);
            assert.strictEqual(await DO(() => JSON.parse(localStorage.getItem('genealogie-nav-sets') || '[]').length), 1, 'revenue');
            assert.deepStrictEqual(await DO(() => window.__dlg), [], 'jamais confirm / alert / prompt');
            await DO(() => localStorage.removeItem('genealogie-nav-sets'));
        });

        await t('un réglage nouveau s’applique et s’annule (interrupteurs « Grande », densité des Réglages, contour du clavier)', async () => {
            await go('look_formes', 'Interrupteurs');
            await p.selectOption('[data-lnv="swSize"]', 'grande'); await sleep(300);
            assert.strictEqual(await DO(() => document.documentElement.getAttribute('data-lnv-sw-size')), 'grande');
            await DO(() => [...document.querySelectorAll('.toast-region button')].filter(x => /Annuler/.test(x.textContent)).pop()?.click()); await sleep(300);
            assert.strictEqual(await DO(() => document.documentElement.getAttribute('data-lnv-sw-size')), null, '↶ Annuler');
            await go('look_formes', 'Densité');
            await p.selectOption('[data-lnv-dens="regl"]', 'compacte'); await idle(300);
            assert.strictEqual(await DO(() => document.documentElement.getAttribute('data-lc-density')), 'compacte', 'la page des Réglages devient compacte');
            await DO(() => localStorage.removeItem('genealogie-look-plus')); await DO(() => window.LCNDA_EXT.lookNav.apply());
            await go('accessibilite', 'app');
            await p.selectOption('[data-lnv="focusC"]', 'rouge'); await sleep(300);
            assert.strictEqual(await DO(() => getComputedStyle(document.documentElement).getPropertyValue('--lnv-fc').trim()), '#d00000');
            await DO(() => localStorage.removeItem('genealogie-look-plus')); await DO(() => window.LCNDA_EXT.lookNav.apply());
        });

        await t('les clés nouvelles sont partagées comme les autres (défauts proposés aux autres appareils)', async () => {
            const src = require('fs').readFileSync(require('path').join(__dirname, '../api.php'), 'utf8'), app = require('fs').readFileSync(require('path').join(__dirname, '../assets/js/app.js'), 'utf8');
            for (const key of ['genealogie-look-plus', 'genealogie-nav-sets']) { assert.ok(src.includes(`'${key}'`), 'api.php ' + key); assert.ok(app.includes(`'${key}'`), 'app.js ' + key); }
        });

        await t('consultation (kiosque) : tout se voit, rien ne se change', async () => {
            await DO(() => document.body.classList.add('is-kiosk'));
            const before = await DO(() => localStorage.getItem('genealogie-look-plus'));
            await go('look_formes', 'Interrupteurs');
            assert.ok(await DO(() => [...document.querySelectorAll('[data-lnv]')].every(s => s.disabled)), 'listes grisées');
            await DO(() => { const s = document.querySelector('[data-lnv="swSize"]'); s.disabled = false; s.value = 'grande'; s.dispatchEvent(new Event('change', {bubbles: true})); });
            await sleep(200);
            assert.strictEqual(await DO(() => localStorage.getItem('genealogie-look-plus')), before, 'rien n’est écrit');
            await go('look_theme', 'Texte et liens');
            assert.ok(await DO(() => [...document.querySelectorAll('input[name="lnv_font"]')].every(i => i.disabled)), 'police grisée');
            await go('look_layouts'); assert.strictEqual(await DO(() => document.querySelector('[data-lnv-set-new]').disabled), true, 'garder la navigation grisé');
            await go('viewer_prefs'); assert.strictEqual(await DO(() => document.querySelector('[data-lb-av-skip]').disabled), true, 'lecteur grisé');
            await go('nav_menus', 'Boutons du haut'); assert.ok(await DO(() => [...document.querySelectorAll('input[name="lnv_tb_all"]')].every(i => i.disabled)), 'clic sur un outil grisé');
            await go('look_ou'); assert.strictEqual(await DO(() => document.querySelectorAll('#workspace tr[data-lnv-move]').length), 21, 'Où est passé… se lit');
            await DO(() => document.body.classList.remove('is-kiosk'));
        });

        await t('jamais « Personne #id » ni « fiche n° » dans ces pages', async () => {
            for (const [pg, tb] of [['look_bilan', ''], ['look_ou', ''], ['nav_menus', 'Ouverture'], ['mes_changements', '']]) {
                await go(pg, tb);
                assert.ok(await DO(() => !/Personne #\d|fiche n°/i.test(document.getElementById('workspace').textContent)), pg);
            }
        });

        await t('390 px en sombre : rien ne déborde (Où est passé…, Les 25 changements, Formes et tailles, Menus et colonne, Notifications)', async () => {
            await p.setViewportSize({width: 390, height: 844}); await DO(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const bad = [];
            for (const [pg, tb] of [['look_ou', ''], ['look_bilan', ''], ['look_formes', 'Icônes'], ['look_formes', 'Densité'], ['look_formes', 'Interrupteurs'], ['nav_menus', 'Boutons du haut'], ['nav_menus', 'Menu'], ['look_msgs', ''], ['look_layouts', ''], ['look_theme', 'Texte et liens'], ['viewer_prefs', '']]) {
                await go(pg, tb);
                const r = await DO(() => { const over = document.documentElement.scrollWidth - innerWidth;
                    const wide = [...document.querySelectorAll('#workspace .lnv-card, #workspace .lnv-table, #workspace #lnv-tb-click, #workspace .toast-more, #workspace #lb-av-skip, #workspace .lnv-bilan')].filter(e => e.getClientRects().length).map(e => [e.id || e.className, Math.round(e.getBoundingClientRect().right)]).filter(([, r]) => r > innerWidth + 1);
                    const bg = getComputedStyle(document.body).backgroundColor; return {over, wide, bg}; });
                if (r.over > 0 || r.wide.length) bad.push(`${pg} ${tb} : ${JSON.stringify(r)}`);
            }
            await DO(() => document.documentElement.removeAttribute('data-theme'));
            await p.setViewportSize({width: 1440, height: 900});
            assert.deepStrictEqual(bad, []);
        });

        await t('aucune erreur JavaScript, jamais confirm / alert / prompt', async () => { assert.deepStrictEqual(B.errs, []); assert.deepStrictEqual(await DO(() => window.__dlg || []), []); });
    } finally { await B.stop(); }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
