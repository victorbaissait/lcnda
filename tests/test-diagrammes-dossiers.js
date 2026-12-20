#!/usr/bin/env node
/* 📁 Dossiers et sous-dossiers de l'onglet 📈 Diagrammes (assets/js/app-diagrammes-onglet.js, assets/js/app-side-folders.js ;
 *   maquette validée docs/design/diagrammes-dossiers.html).
 *  1. cinq niveaux de dossiers créés dans la page (« ＋ Nouveau dossier ici ») ; la colonne suit (dépliée, surlignée) ;
 *  2. le fil d'Ariane (DIAGRAMMES › 📁 A › 📁 B) : chaque niveau se clique ;
 *  3. les sous-dossiers AVANT les diagrammes, en ▦ Vignettes (« n diagrammes · m dossiers ») et en ≡ Liste (Type « Dossier », « Contenu ») ;
 *     le tri vaut pour les deux ;
 *  4. « ＋ Nouveau diagramme ici » : il arrive dans ce dossier, même si le « Dossier par défaut » dit autre chose ;
 *  5. glisser une carte, une ligne ou un dossier sur un dossier (vignette, colonne) + « ↶ Annuler » ;
 *  6. un dossier ne va jamais dans lui-même ni dans un de ses sous-dossiers (glisser et ⋯ → Déplacer…) ;
 *  7. ⋯ → 🎨 couleur (UI.colorField), elle teinte l'icône ; ⋯ → Supprimer : le contenu remonte d'un niveau, ↶ le remet ;
 *  8. « Tous » : réglage « afficher aussi les dossiers ? » (Oui par défaut, Non), une ligne ✓ / ✗ par choix ; colonne « Dossier » en liste ;
 *  9. un rangement abîmé (boucles, 1000 dossiers, 50 niveaux) : nettoyé à la lecture (500 dossiers, 12 niveaux), rien ne casse ;
 * 10. un nom piégé reste du texte (vignette, ligne, fil d'Ariane, colonne) ;
 * 11. mode consultation : on ouvre les dossiers, on ne crée, ne déplace, ne renomme ni ne supprime rien ;
 * 12. 390 px en sombre : rien ne déborde (le fil d'Ariane passe à la ligne) ; aucune erreur JavaScript.
 * Noms fictifs : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-diagrammes-dossiers.js */
'use strict';
const assert = require('assert');
const {start, sleep} = require('./prendre-depuis-seed.js');
const {detect} = require('./test-rien-de-colle.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const TRAP = '<img src=x onerror="window.__xss=1">';

(async () => {
    const B = await start();
    const p = B.page;
    try {
        const DO = (fn, arg) => p.evaluate(fn, arg);
        const idle = async (ms = 400) => { await sleep(ms); await p.waitForFunction(() => !document.querySelector('#workspace .loading-screen'), null, {timeout: 30000}).catch(() => {}); await sleep(150); };
        const closeAll = () => DO(() => { document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }); });
        const data = () => DO(() => window.LCNDA_SIDE_FOLDERS.read('diagram'));
        const fid = async name => (await data()).folders.find(f => f.name === name)?.id || '';
        const hash = () => DO(() => location.hash);
        // (le rappel de copie 🛟 peut arriver à tout moment : ce n'est pas la réponse à l'action)
        const lastToast = async () => { await sleep(250); return DO(() => [...document.querySelectorAll('.toast:not(.is-leaving) .ui-toast-text')].map(x => x.textContent).filter(x => !x.startsWith('🛟')).pop() || ''); };
        const clearToasts = () => DO(() => document.querySelectorAll('.toast').forEach(x => x.remove()));
        const clickUndo = async () => { const u = p.locator('.toast button', {hasText: '↶'}).last(); await u.waitFor({timeout: 8000}); await u.click(); await sleep(700); };
        const menuItem = async label => { const b = p.locator('.ui-actmenu button', {hasText: label}).first(); await b.waitFor({timeout: 5000}); await b.click(); await sleep(400); };
        const ask = async v => { await p.waitForSelector('dialog.ask-text-dialog[open] input', {timeout: 5000}); await p.fill('dialog.ask-text-dialog[open] input', v); await p.click('dialog.ask-text-dialog[open] [data-ask-ok]'); await sleep(600); };
        const goF = async id => { await DO(x => window.LCNDA_EXT.diagrammesOnglet.go({view: 'home', nav: x}), id); await p.waitForSelector('#workspace [data-dgo-page="home"]', {timeout: 20000}); await idle(); };
        const setView = v => DO(x => { window.LCNDA_EXT.diagrammesOnglet.savePrefs({view: x}); }, v);

        // l'onglet allumé, quatre diagrammes
        await DO(() => window.LCNDA_EXT.diagrammesOnglet.setOn(true, {undo: false}));
        const D = await DO(async () => {
            const P = window.LCNDA_EXT.diagramsInternals.presetSpec, out = [];
            for (const [name, kind] of [['Où sont nés les MAZAUD', 'bars'], ['Les MAZAUD en chiffres', 'columns'], ['Frise des LACOMBE', 'pie'], ['Les DURAND de VALOMBRE', 'donut']]) {
                const r = await window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: {name, kind, spec: P({kind})}}); out.push(Number(r.result?.id || r.id));
            }
            await window.LCNDA_EXT.diagramList(true); return out;
        });
        await DO(() => window.LCNDA_APP.setModule('diagrammes')); await idle(800);
        await goF('all');
        assert.ok(D.every(Boolean), 'quatre diagrammes');

        /* ═════════ 1. cinq niveaux ═════════ */
        const NAMES = ['Familles', 'MAZAUD', 'Naissances', 'VALOMBRE', 'DURAND'];
        const F = {};
        await t('cinq niveaux de dossiers : « ＋ Nouveau dossier » puis « ＋ Nouveau dossier ici » ; la colonne suit, dépliée et surlignée', async () => {
            await p.click('#sidebar-content [data-dgo-newfolder]'); await ask(NAMES[0]);
            F[NAMES[0]] = await fid(NAMES[0]); assert.match(F[NAMES[0]], /^f_/);
            for (let i = 1; i < NAMES.length; i++) {
                await goF(F[NAMES[i - 1]]);
                assert.strictEqual(await hash(), `#diagrammes/dossier/${F[NAMES[i - 1]]}`);
                await p.click('#workspace [data-dgo-newhere]'); await ask(NAMES[i]);
                F[NAMES[i]] = await fid(NAMES[i]); assert.match(F[NAMES[i]], /^f_/, NAMES[i]);
                assert.strictEqual((await data()).folders.find(f => f.id === F[NAMES[i]]).parent, F[NAMES[i - 1]], `${NAMES[i]} dans ${NAMES[i - 1]}`);
                assert.ok(await p.$(`#workspace [data-dgo-ftile="${F[NAMES[i]]}"]`), 'la vignette du nouveau sous-dossier');
            }
            await goF(F.DURAND);
            const depth = await DO(id => window.LCNDA_SIDE_FOLDERS.tree.depthOf(window.LCNDA_SIDE_FOLDERS.read('diagram'), id), F.DURAND);
            assert.strictEqual(depth, 5, 'cinq niveaux');
            // la colonne : chaque niveau un cran plus loin, le dossier ouvert surligné
            const deps = await p.$$eval('#sidebar-content .dgo-frow[data-dgo-drop^="f_"]', a => a.map(r => [r.dataset.dgoDrop, r.style.getPropertyValue('--dgo-dep')]));
            assert.deepStrictEqual(deps.map(x => x[1]), ['0', '1', '2', '3', '4']);
            assert.ok(await p.$(`#sidebar-content [data-side-value="nav:${F.DURAND}"].is-active`), 'surligné dans la colonne');
            // replié dans la colonne, puis rouvert tout seul en revenant dans un sous-dossier
            await goF(F.Familles);
            await p.click(`#sidebar-content [data-dgo-ftog="${F.Familles}"]`); await sleep(300);
            assert.ok(!(await p.$(`#sidebar-content [data-side-value="nav:${F.MAZAUD}"]`)), 'replié : ses sous-dossiers cachés');
            assert.strictEqual(await p.$eval(`#sidebar-content [data-dgo-ftog="${F.Familles}"]`, b => b.getAttribute('aria-expanded')), 'false');
            await goF(F.Naissances);
            assert.ok(await p.$(`#sidebar-content [data-side-value="nav:${F.Naissances}"].is-active`), 'la colonne se déplie jusqu’au dossier ouvert');
            // un sixième niveau, et au-delà de 3 (l'ancienne limite) : permis pour les diagrammes
            assert.strictEqual(await DO(() => window.LCNDA_SIDE_FOLDERS.limits('diagram').depth), 12);
            assert.strictEqual(await DO(() => window.LCNDA_SIDE_FOLDERS.limits('graph').depth), 3, 'Mes graphiques : 3 niveaux, comme avant');
        });

        /* ═════════ 2. le fil d'Ariane ═════════ */
        await t('le fil d’Ariane : DIAGRAMMES › 📁 Familles › … › 📁 DURAND ; chaque niveau se clique, la colonne suit', async () => {
            await goF(F.DURAND);
            const crumb = await p.$eval('#workspace .dgo-crumb', n => ({txt: n.textContent.replace(/\s+/g, ' ').trim(), links: [...n.querySelectorAll('a')].map(a => a.dataset.dgoNav), cur: n.querySelector('[aria-current="page"]')?.textContent}));
            assert.match(crumb.txt, /^Diagrammes › 📁 Familles › 📁 MAZAUD › 📁 Naissances › 📁 VALOMBRE › 📁 DURAND$/);
            assert.deepStrictEqual(crumb.links, ['all', F.Familles, F.MAZAUD, F.Naissances, F.VALOMBRE]);
            assert.strictEqual(crumb.cur, '📁 DURAND');
            await p.click(`#workspace .dgo-crumb a[data-dgo-nav="${F.MAZAUD}"]`); await idle();
            assert.strictEqual(await hash(), `#diagrammes/dossier/${F.MAZAUD}`);
            assert.match(await p.$eval('#workspace .page-header h2', e => e.textContent), /MAZAUD/);
            assert.ok(await p.$(`#sidebar-content [data-side-value="nav:${F.MAZAUD}"].is-active`));
            await p.click('#workspace .dgo-crumb a[data-dgo-nav="all"]'); await idle();
            assert.strictEqual(await hash(), '#diagrammes');
        });

        /* ═════════ 3. sous-dossiers en vignettes et en liste ═════════ */
        await t('les sous-dossiers avant les diagrammes : ▦ vignettes (« n diagrammes · m dossiers ») et ≡ liste (Type « Dossier », « Contenu ») ; le tri vaut pour les deux', async () => {
            // un 2e sous-dossier dans Familles (LACOMBE), D0 et D1 dans MAZAUD, D2 dans Familles
            await goF(F.Familles); await p.click('#workspace [data-dgo-newhere]'); await ask('LACOMBE'); F.LACOMBE = await fid('LACOMBE');
            await DO(([a, b, c, m, fam]) => { const S = window.LCNDA_SIDE_FOLDERS, d = S.read('diagram'); d.of[a] = m; d.of[b] = m; d.of[c] = fam; S.write('diagram', d); }, [String(D[0]), String(D[1]), String(D[2]), F.MAZAUD, F.Familles]);
            await setView('grid'); await DO(() => { window.LCNDA_UI?.setSort?.('diagrammes', 'name'); }); await p.selectOption('#workspace [data-dgo-sort]', 'name').catch(() => {}); await goF(F.Familles);
            await p.selectOption('#workspace [data-dgo-sort]', 'name'); await idle();
            const g = await DO(() => { const fg = document.querySelector('#workspace [data-dgo-flist]'), dg = document.querySelector('#workspace .dgo-grid');
                return {tiles: [...document.querySelectorAll('#workspace [data-dgo-ftile]')].map(x => x.querySelector('.dgo-fname').textContent), counts: [...document.querySelectorAll('#workspace [data-dgo-ftile] .dgo-fcount')].map(x => x.textContent),
                    before: !!(fg && dg && (fg.compareDocumentPosition(dg) & Node.DOCUMENT_POSITION_FOLLOWING)), cards: [...document.querySelectorAll('#workspace [data-dgo-card]')].map(x => Number(x.dataset.dgoCard)), heads: [...document.querySelectorAll('#workspace .dgo-sech')].map(h => h.textContent)}; });
            assert.deepStrictEqual(g.tiles, ['LACOMBE', 'MAZAUD'], 'triés par nom');
            assert.deepStrictEqual(g.counts, ['0 diagramme', '2 diagrammes · 1 dossier']);
            assert.ok(g.before, 'les dossiers avant les diagrammes');
            assert.deepStrictEqual(g.cards, [D[2]], 'dans le dossier : ses diagrammes à lui');
            assert.deepStrictEqual(g.heads, ['Sous-dossiers', 'Diagrammes']);
            // ≡ liste
            await setView('list'); await goF(F.Familles);
            const l = await DO(() => ({head: [...document.querySelectorAll('#workspace .dgo-lt thead th')].map(x => x.textContent.trim()),
                rows: [...document.querySelectorAll('#workspace .dgo-lt tbody tr')].map(r => r.dataset.dgoFrow ? 'F:' + [...r.cells].map(c => c.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join('|') : 'D:' + r.dataset.dgoCard)}));
            assert.ok(l.head.includes('Contenu') && l.head.includes('Type'), l.head.join('|'));
            assert.ok(!l.head.includes('Dossier'), 'pas de colonne « Dossier » dans un dossier');
            assert.strictEqual(l.rows.length, 3);
            assert.match(l.rows[0], /^F:📁 LACOMBE\|📁 Dossier\|0 diagramme\|/); assert.match(l.rows[1], /^F:📁 MAZAUD\|📁 Dossier\|2 diagrammes · 1 dossier\|/);
            assert.strictEqual(l.rows[2], 'D:' + D[2]);
            // le tri « les plus récents » : MAZAUD (qui a des diagrammes) passe devant LACOMBE (vide)
            await p.selectOption('#workspace [data-dgo-sort]', 'recent'); await idle();
            assert.deepStrictEqual(await p.$$eval('#workspace .dgo-lt tbody tr[data-dgo-frow]', a => a.map(r => r.querySelector('.dgo-nm').textContent.trim())), ['📁 MAZAUD', '📁 LACOMBE']);
            // un clic sur une ligne de dossier l'ouvre
            await p.click(`#workspace .dgo-lt [data-dgo-fopen="${F.MAZAUD}"]`); await idle();
            assert.strictEqual(await hash(), `#diagrammes/dossier/${F.MAZAUD}`);
            await setView('grid');
        });

        /* ═════════ 4. nouveau diagramme ici ═════════ */
        await t('« ＋ Nouveau diagramme ici » : il est rangé dans ce dossier (même avec « Dossier par défaut : sans dossier »)', async () => {
            await DO(() => window.LCNDA_EXT.diagrammesOnglet.savePrefs({folder: ''}));
            await goF(F.LACOMBE);
            await p.click('#workspace [data-dgo-new][data-dgo-here]'); await idle();
            assert.match(await p.$eval('#workspace .dgo-where', e => e.textContent), /Il sera rangé dans : 📁 LACOMBE/);
            await p.click('[data-dgo-door="data"]'); await idle();
            await p.click('#workspace [data-dgo-fromdata="list"]'); await p.waitForSelector('#workspace .h-dg-inline', {timeout: 15000}); await idle(1500);
            const h = await hash(); assert.match(h, /^#diagrammes\/\d+$/);
            const id = h.split('/')[1];
            assert.strictEqual((await data()).of[id], F.LACOMBE, 'rangé dans LACOMBE');
            D.push(Number(id));
            await goF(F.LACOMBE);
            assert.deepStrictEqual(await p.$$eval('#workspace [data-dgo-card]', a => a.map(x => x.dataset.dgoCard)), [id]);
            await DO(() => window.LCNDA_EXT.diagrammesOnglet.savePrefs({folder: 'open'}));
        });

        /* ═════════ 5. glisser ═════════ */
        await setView('grid');
        await t('glisser une carte sur une vignette de dossier, puis « ↶ Annuler » ; glisser un dossier sur un dossier (page et colonne)', async () => {
            await goF(F.Familles); await clearToasts();
            await p.dragAndDrop(`#workspace [data-dgo-card="${D[2]}"]`, `#workspace [data-dgo-ftile="${F.LACOMBE}"]`); await sleep(700);
            assert.strictEqual((await data()).of[String(D[2])], F.LACOMBE, 'rangé par le glisser');
            assert.match(await lastToast(), /rangé dans « LACOMBE »/);
            await clickUndo();
            assert.strictEqual((await data()).of[String(D[2])], F.Familles, '↶ : revenu dans Familles');
            // une ligne (≡ liste) sur un dossier de la colonne
            await setView('list'); await goF(F.Familles);
            await p.dragAndDrop(`#workspace tr[data-dgo-card="${D[2]}"]`, `#sidebar-content [data-dgo-drop="${F.VALOMBRE}"]`); await sleep(700);
            assert.strictEqual((await data()).of[String(D[2])], F.VALOMBRE, 'une ligne aussi');
            await clickUndo(); await setView('grid'); await goF(F.Familles);
            // un dossier (vignette) sur un autre : LACOMBE dans MAZAUD, puis ↶
            await p.dragAndDrop(`#workspace [data-dgo-ftile="${F.LACOMBE}"]`, `#workspace [data-dgo-ftile="${F.MAZAUD}"]`); await sleep(700);
            assert.strictEqual((await data()).folders.find(f => f.id === F.LACOMBE).parent, F.MAZAUD);
            assert.match(await lastToast(), /Dossier « LACOMBE » rangé dans « MAZAUD »/);
            await clickUndo();
            assert.strictEqual((await data()).folders.find(f => f.id === F.LACOMBE).parent, F.Familles);
            // dans la colonne : LACOMBE sur « Sans dossier » → au premier niveau, puis ↶
            await goF(F.Familles);
            await p.dragAndDrop(`#sidebar-content .dgo-frow[data-dgo-drop="${F.LACOMBE}"]`, '#sidebar-content [data-dgo-drop=""]'); await sleep(700);
            assert.strictEqual((await data()).folders.find(f => f.id === F.LACOMBE).parent, null);
            await clickUndo();
            assert.strictEqual((await data()).folders.find(f => f.id === F.LACOMBE).parent, F.Familles);
            // sur le fil d'Ariane : remonter une carte d'un niveau
            await goF(F.MAZAUD);
            await p.dragAndDrop(`#workspace [data-dgo-card="${D[0]}"]`, `#workspace .dgo-crumb a[data-dgo-drop="${F.Familles}"]`); await sleep(700);
            assert.strictEqual((await data()).of[String(D[0])], F.Familles, 'déposé sur le fil d’Ariane');
            await clickUndo();
        });

        /* ═════════ 6. pas dans son propre sous-arbre ═════════ */
        await t('un dossier ne va pas dans un de ses sous-dossiers (glisser, ⋯ → Déplacer…) ; rien ne change', async () => {
            await goF(F.Familles); await clearToasts();
            const before = JSON.stringify(await data());
            await p.dragAndDrop(`#sidebar-content .dgo-frow[data-dgo-drop="${F.Familles}"]`, `#sidebar-content .dgo-frow[data-dgo-drop="${F.Naissances}"]`); await sleep(600);
            assert.match(await lastToast(), /propres sous-dossiers/);
            assert.strictEqual(JSON.stringify(await data()), before);
            await p.dragAndDrop(`#workspace [data-dgo-ftile="${F.MAZAUD}"]`, `#sidebar-content .dgo-frow[data-dgo-drop="${F.DURAND}"]`); await sleep(600);
            assert.match(await lastToast(), /propres sous-dossiers/);
            assert.strictEqual(JSON.stringify(await data()), before);
            assert.strictEqual(await DO(([a, b]) => window.LCNDA_EXT.diagrammesOnglet.folders.moveFolderTo(a, b), [F.MAZAUD, F.MAZAUD]), false, 'pas dans lui-même');
            // ⋯ → Déplacer… : ses sous-dossiers ne se choisissent pas
            await p.click(`#workspace [data-dgo-ftile="${F.MAZAUD}"] [data-dgo-fmore]`); await menuItem('Déplacer…');
            const items = await p.$$eval('.ui-actmenu button', a => a.map(b => [b.textContent.replace(/\s+/g, ' ').trim(), b.disabled]));
            const of = name => items.find(([l]) => l.endsWith(name));
            assert.ok(of('Naissances')?.[1] === true || !of('Naissances'), 'Naissances (sous-dossier) refusé : ' + JSON.stringify(items));
            assert.ok(of('DURAND')?.[1] === true || !of('DURAND'));
            assert.strictEqual(of('LACOMBE')?.[1], false, 'un frère se choisit');
            await menuItem('LACOMBE');
            assert.strictEqual((await data()).folders.find(f => f.id === F.MAZAUD).parent, F.LACOMBE, 'déplacé au clavier');
            await clickUndo();
            assert.strictEqual(JSON.stringify(await data()), before);
            await closeAll();
        });

        /* ═════════ 7. couleur, renommer, supprimer ═════════ */
        await t('⋯ → 🎨 couleur (UI.colorField) : elle teinte l’icône (vignette, colonne) ; ↶', async () => {
            await goF(F.Familles);
            await p.click(`#workspace [data-dgo-ftile="${F.MAZAUD}"] [data-dgo-fmore]`); await menuItem('Couleur');
            await p.waitForSelector('dialog.dgo-fcolor[open] .ui-color', {timeout: 5000});
            await DO(() => { const i = document.querySelector('dialog.dgo-fcolor [data-dgo-fcval]'); i.value = '#2a9d5c'; });
            await p.click('dialog.dgo-fcolor [data-dgo-fcok]'); await sleep(600);
            assert.strictEqual((await data()).folders.find(f => f.id === F.MAZAUD).color, '#2a9d5c');
            assert.strictEqual(await p.$eval(`#workspace [data-dgo-ftile="${F.MAZAUD}"] .dgo-fshape`, e => e.style.getPropertyValue('--dgo-fc')), '#2a9d5c');
            assert.strictEqual(await p.$eval(`#workspace [data-dgo-ftile="${F.MAZAUD}"] .dgo-fshape`, e => getComputedStyle(e).backgroundColor), 'rgb(42, 157, 92)');
            assert.ok(await p.$(`#sidebar-content [data-side-value="nav:${F.MAZAUD}"] .dgo-fsm`), 'la colonne aussi');
            await clickUndo();
            assert.strictEqual((await data()).folders.find(f => f.id === F.MAZAUD).color, undefined);
            // ✎ renommer (askText, pas de prompt)
            await p.click(`#workspace [data-dgo-ftile="${F.LACOMBE}"] [data-dgo-fmore]`); await menuItem('Renommer'); await ask('LACOMBE de VALOMBRE');
            assert.strictEqual((await data()).folders.find(f => f.id === F.LACOMBE).name, 'LACOMBE de VALOMBRE');
            await clickUndo();
        });
        await t('⋯ → Supprimer le dossier : ses diagrammes et ses sous-dossiers remontent d’un niveau, rien n’est perdu ; ↶ le remet', async () => {
            await goF(F.MAZAUD); await clearToasts();
            const before = await data();
            await p.click('#workspace .page-actions [data-dgo-fmore]'); await menuItem('Supprimer le dossier');
            assert.strictEqual(await DO(() => document.querySelectorAll('dialog[open]').length), 0, 'pas de question');
            const d = await data();
            assert.ok(!d.folders.some(f => f.id === F.MAZAUD));
            assert.strictEqual(d.folders.find(f => f.id === F.Naissances).parent, F.Familles, 'Naissances remonte dans Familles');
            assert.strictEqual(d.of[String(D[0])], F.Familles); assert.strictEqual(d.of[String(D[1])], F.Familles);
            assert.strictEqual(await hash(), `#diagrammes/dossier/${F.Familles}`, 'la page revient au dossier parent');
            assert.match(await lastToast(), /supprimé/);
            await clickUndo();
            assert.deepStrictEqual(await data(), before);
        });

        /* ═════════ 8. « Tous » ═════════ */
        await t('« Tous » : dossiers en premier par défaut, la liste complète ensuite ; réglage Non / Oui (une ligne ✓ / ✗ chacun) ; colonne « Dossier » en liste', async () => {
            await DO(() => { const k = 'genealogie-diagrammes-onglet', o = JSON.parse(localStorage.getItem(k) || '{}'); delete o.tousFolders; localStorage.setItem(k, JSON.stringify(o)); });
            assert.strictEqual(await DO(() => window.LCNDA_EXT.diagrammesOnglet.prefs().tousFolders), 'first', 'Oui par défaut');
            await goF('all');
            const n = await DO(() => window.LCNDA_EXT.diagramList().then(l => l.length));
            assert.deepStrictEqual(await p.$$eval('#workspace [data-dgo-ftile]', a => a.map(x => x.querySelector('.dgo-fname').textContent)), ['Familles'], 'les dossiers du premier niveau');
            assert.strictEqual(await p.$$eval('#workspace [data-dgo-card]', a => a.length), n, 'la liste complète des diagrammes');
            await p.click('#workspace [data-dgo-settings]'); await p.waitForSelector('dialog.dgo-settings[open] .dgo-choice');
            const opts = await p.$$eval('dialog.dgo-settings .dgo-chopt', a => a.map(b => [b.dataset.v, b.getAttribute('aria-checked'), b.querySelector('small').textContent]));
            assert.deepStrictEqual(opts.map(o => o[0]), ['no', 'first']); assert.strictEqual(opts[1][1], 'true');
            opts.forEach(o => assert.match(o[2], /^✓ .+ · ✗ .+$/, 'une ligne avantage · inconvénient'));
            await p.click('dialog.dgo-settings .dgo-chopt[data-v="no"]'); await sleep(300);
            assert.strictEqual(await DO(() => window.LCNDA_EXT.diagrammesOnglet.prefs().tousFolders), 'no');
            await p.click('dialog.dgo-settings [data-close]'); await idle();
            assert.strictEqual(await p.$$eval('#workspace [data-dgo-ftile]', a => a.length), 0, 'Non : pas de dossier dans Tous');
            assert.strictEqual(await p.$$eval('#workspace [data-dgo-card]', a => a.length), n);
            // une valeur forgée : retour au conseillé
            await DO(() => { const k = 'genealogie-diagrammes-onglet', o = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({...o, tousFolders: '<b>x</b>'})); });
            assert.strictEqual(await DO(() => window.LCNDA_EXT.diagrammesOnglet.prefs().tousFolders), 'first');
            // ≡ liste : colonne « Dossier »
            await setView('list'); await goF('all');
            const head = await p.$$eval('#workspace .dgo-lt thead th', a => a.map(x => x.textContent.trim()));
            assert.ok(head.includes('Dossier'), head.join('|'));
            assert.match(await p.$eval(`#workspace tr[data-dgo-card="${D[0]}"] .dgo-fcol`, e => e.textContent), /MAZAUD/);
            assert.match(await p.$eval(`#workspace tr[data-dgo-card="${D[3]}"] .dgo-fcol`, e => e.textContent), /—/);
            assert.ok(await p.$(`#workspace tr[data-dgo-frow="${F.Familles}"]`), 'Oui : la ligne du dossier en premier');
            await p.click(`#workspace tr[data-dgo-card="${D[0]}"] .dgo-fcol [data-dgo-fopen]`); await idle();
            assert.strictEqual(await hash(), `#diagrammes/dossier/${F.MAZAUD}`, 'la colonne « Dossier » ouvre le dossier');
            await setView('grid');
        });

        /* ═════════ 9. rangement abîmé ═════════ */
        await t('rangement abîmé (boucles, 1000 dossiers, 50 niveaux) : nettoyé à la lecture, rien ne casse', async () => {
            const keep = await DO(() => localStorage.getItem('genealogie-side-folders'));
            const r = await DO(() => {
                const folders = [];
                for (let i = 0; i < 50; i++) folders.push({id: 'f_deep' + i, name: 'Niveau ' + i, parent: i ? 'f_deep' + (i - 1) : null});
                folders.push({id: 'f_la', name: 'boucle A', parent: 'f_lb'}, {id: 'f_lb', name: 'boucle B', parent: 'f_lc'}, {id: 'f_lc', name: 'boucle C', parent: 'f_la'}, {id: 'f_self', name: 'lui-même', parent: 'f_self'});
                for (let i = 0; i < 1000; i++) folders.push({id: 'f_m' + i, name: 'M' + i, parent: i % 7 ? 'f_m' + (i - 1) : null, color: i % 2 ? '#12ab34' : 'red;}<x>'});
                localStorage.setItem('genealogie-side-folders', JSON.stringify({diagram: {folders, of: {'1': 'f_deep49'}, closed: 'pas une liste'}, graph: {folders: folders.slice(0, 50)}}));
                const S = window.LCNDA_SIDE_FOLDERS, d = S.read('diagram'), g = S.read('graph');
                const depth = (x, id) => S.tree.depthOf(x, id);
                const loop = x => x.folders.some(f => { const seen = new Set(); let c = f; while (c) { if (seen.has(c.id)) return true; seen.add(c.id); c = c.parent ? x.folders.find(y => y.id === c.parent) : null; } return false; });
                return {n: d.folders.length, max: Math.max(...d.folders.map(f => depth(d, f.id))), loop: loop(d), parents: d.folders.every(f => !f.parent || d.folders.some(y => y.id === f.parent)),
                    colors: [...new Set(d.folders.map(f => f.color).filter(Boolean))], gn: g.folders.length, gmax: Math.max(...g.folders.map(f => depth(g, f.id))), of1: d.of['1'], closed: d.closed};
            });
            assert.strictEqual(r.n, 500, '500 dossiers au plus');
            assert.ok(r.max <= 12, 'profondeur ' + r.max); assert.strictEqual(r.loop, false); assert.strictEqual(r.parents, true);
            assert.deepStrictEqual(r.colors, ['#12ab34'], 'seules les couleurs #rrggbb restent');
            assert.strictEqual(r.gn, 50); assert.ok(r.gmax <= 3, 'Mes graphiques : 3 niveaux');
            assert.match(r.of1 || '', /^f_deep/); assert.deepStrictEqual(r.closed, []);
            await goF('all'); await goF('f_deep11');
            assert.ok(await p.$('#workspace [data-dgo-page="home"]'), 'la page s’affiche');
            assert.ok(await p.$$eval('#sidebar-content .dgo-frow', a => a.length) > 100, 'la colonne aussi');
            await DO(k => { localStorage.setItem('genealogie-side-folders', k); }, keep); await goF('all');
            assert.ok(await p.$(`#workspace [data-dgo-ftile="${F.Familles}"]`), 'le rangement d’avant revient');
        });

        /* ═════════ 10. nom piégé ═════════ */
        await t('un nom de dossier piégé reste du texte (vignette, ligne, fil d’Ariane, colonne)', async () => {
            await DO(([id, trap]) => { const S = window.LCNDA_SIDE_FOLDERS, d = S.read('diagram'); d.folders.find(f => f.id === id).name = trap; S.write('diagram', d); }, [F.VALOMBRE, TRAP]);
            await goF(F.Naissances);
            assert.strictEqual(await p.$eval(`#workspace [data-dgo-ftile="${F.VALOMBRE}"] .dgo-fname`, e => e.textContent), TRAP.slice(0, 60));
            await setView('list'); await goF(F.Naissances); await setView('grid');
            await goF(F.DURAND);
            assert.ok((await p.$eval('#workspace .dgo-crumb', e => e.textContent)).includes(TRAP.slice(0, 60)));
            assert.strictEqual(await DO(() => document.querySelectorAll('#workspace img[src="x"], #sidebar-content img[src="x"], #workspace [onerror], #sidebar-content [onerror]').length), 0);
            assert.strictEqual(await DO(() => window.__xss), undefined);
            await DO(id => { const S = window.LCNDA_SIDE_FOLDERS, d = S.read('diagram'); d.folders.find(f => f.id === id).name = 'VALOMBRE'; S.write('diagram', d); }, F.VALOMBRE);
        });

        /* ═════════ 11. mode consultation ═════════ */
        await t('mode consultation : on ouvre les dossiers et on voit tout ; ni création, ni glisser, ni ⋯, ni renommer, ni supprimer', async () => {
            await DO(() => document.body.classList.add('is-kiosk'));
            try {
                await goF(F.Familles);
                const before = JSON.stringify(await data());
                assert.ok(!(await p.$('#workspace [data-dgo-newhere]')) && !(await p.$('#workspace [data-dgo-new]')), 'pas de ＋');
                assert.ok(!(await p.$('#workspace [data-dgo-fmore]')) && !(await p.$('#sidebar-content [data-dgo-fmore]')), 'pas de ⋯ de dossier');
                assert.strictEqual(await p.$$eval('#workspace [draggable="true"], #sidebar-content [draggable="true"]', a => a.length), 0, 'rien ne se glisse');
                assert.ok(!(await p.$('#workspace .dgo-crumb [data-dgo-drop]')));
                assert.strictEqual(await p.$$eval('#workspace [data-dgo-ftile]', a => a.length), 2, 'les sous-dossiers se voient');
                await p.click(`#workspace [data-dgo-ftile="${F.MAZAUD}"] [data-dgo-fopen]`); await idle();
                assert.strictEqual(await hash(), `#diagrammes/dossier/${F.MAZAUD}`, 'un dossier s’ouvre');
                assert.strictEqual(await p.$$eval('#workspace [data-dgo-card]', a => a.length), 2);
                // les fonctions elles-mêmes refusent
                await DO(([a, b]) => { const X = window.LCNDA_EXT.diagrammesOnglet.folders; X.moveFolderTo(a, b); X.deleteFolder(a); X.newFolder(a); X.folderColor(a); }, [F.LACOMBE, F.MAZAUD]);
                await sleep(300);
                assert.strictEqual(await DO(() => document.querySelectorAll('dialog[open]').length), 0);
                assert.strictEqual(JSON.stringify(await data()), before, 'rien n’a changé');
                // replier dans la colonne : seulement pour la visite
                await p.click(`#sidebar-content [data-dgo-ftog="${F.Familles}"]`); await sleep(300);
                assert.strictEqual(JSON.stringify(await data()), before);
            } finally { await DO(() => document.body.classList.remove('is-kiosk')); }
            await goF(F.MAZAUD);
        });

        await t('invité (appareil du réseau) : il ouvre les dossiers, sans ＋ dossier, ⋯, glisser de dossier ni rangement', async () => {
            await DO(() => { window.LCNDA_GUEST = {name: 'Tablette DURAND'}; });
            try {
                await goF(F.Familles);
                const before = JSON.stringify(await data());
                assert.ok(!(await p.$('#workspace [data-dgo-newhere]')) && !(await p.$('#workspace [data-dgo-fmore]')) && !(await p.$('#sidebar-content [data-dgo-fmore]')) && !(await p.$('#sidebar-content [data-dgo-newfolder]')));
                assert.strictEqual(await p.$$eval('#workspace [data-dgo-fdrag], #sidebar-content [data-dgo-fdrag]', a => a.length), 0);
                await DO(([a, b, d]) => { const X = window.LCNDA_EXT.diagrammesOnglet.folders; X.moveFolderTo(a, b); X.deleteFolder(a); X.newFolder(a); X.folderColor(a); }, [F.LACOMBE, F.MAZAUD]);
                await sleep(300);
                assert.strictEqual(await DO(() => document.querySelectorAll('dialog[open]').length), 0);
                assert.strictEqual(JSON.stringify(await data()), before);
                await p.click(`#workspace [data-dgo-ftile="${F.MAZAUD}"] [data-dgo-fopen]`); await idle();
                assert.strictEqual(await hash(), `#diagrammes/dossier/${F.MAZAUD}`);
            } finally { await DO(() => { delete window.LCNDA_GUEST; }); }
        });

        /* ═════════ 12. 390 px, sombre ═════════ */
        await t('390 px en sombre : un dossier profond (vignettes et liste) et « Tous » ne débordent pas ; le fil d’Ariane passe à la ligne', async () => {
            await DO(([id, long]) => { const S = window.LCNDA_SIDE_FOLDERS, d = S.read('diagram'); d.folders.find(f => f.id === id).name = long; S.write('diagram', d); }, [F.Naissances, 'Naissances et baptêmes de la famille MAZAUD à VALOMBRE']);
            await p.setViewportSize({width: 390, height: 844});
            await DO(() => { document.documentElement.dataset.theme = 'dark'; });
            try {
                const check = async (label, nav, view) => {
                    await setView(view); await goF(nav); await idle(400);
                    const o = await DO(() => { const w = document.getElementById('workspace'), page = w.querySelector('[data-dgo-page]'), c = w.querySelector('.dgo-crumb');
                        return {doc: document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth, ws: w.scrollWidth - w.clientWidth, page: Math.round(page.scrollWidth - page.clientWidth), crumb: c ? Math.round(c.scrollWidth - c.clientWidth) : 0, crumbH: c ? c.getBoundingClientRect().height : 0}; });
                    assert.ok(o.doc <= 1 && o.ws <= 1 && o.page <= 1 && o.crumb <= 1, `${label} : déborde ${JSON.stringify(o)}`);
                    const bad = await p.evaluate(detect, {root: '#workspace [data-dgo-page]', min: 4});
                    assert.deepStrictEqual(bad.map(b => `${b.item} dans ${b.box} : ${b.bad.map(x => x.kind + x.side).join(',')}`), [], label);
                    return o;
                };
                const o = await check('dossier profond, vignettes', F.DURAND, 'grid');
                assert.ok(o.crumbH > 30, 'le fil d’Ariane passe à la ligne (' + o.crumbH + ' px)');
                await check('dossier, vignettes', F.Familles, 'grid');
                await check('dossier, liste', F.Familles, 'list');
                await check('Tous, vignettes', 'all', 'grid');
                const fg = await DO(() => getComputedStyle(document.querySelector('#workspace .dgo-page h2')).color);
                assert.ok(!/rgb\(0, 0, 0\)|rgb\(8, 8, 8\)/.test(fg), 'le texte suit le mode sombre : ' + fg);
                const tile = await DO(() => { const t = document.querySelector('#workspace [data-dgo-ftile]'); if (!t) return null; const s = getComputedStyle(t); return {radius: s.borderTopLeftRadius, shadow: s.boxShadow, border: s.borderTopWidth}; });
                if (tile) { assert.strictEqual(tile.radius, '0px', 'angles droits'); assert.match(tile.shadow, /5px 5px 0px/, 'ombre bleue décalée'); assert.strictEqual(tile.border, '2px'); }
            } finally { await p.setViewportSize({width: 1440, height: 900}); await DO(() => { delete document.documentElement.dataset.theme; }); await setView('grid'); }
        });

        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
