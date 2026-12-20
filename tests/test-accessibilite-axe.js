'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ♿ Lecteurs d'écran et clavier (VoiceOver, NVDA) : axe-core sur tous les écrans, et les gestes du clavier.
 *   node tests/test-accessibilite-axe.js            (axe-core : devDependency, « npm install » ; sinon AXE_CORE=/chemin/axe.min.js)
 *   ONLY=dashboard,personnes node tests/test-accessibilite-axe.js   (quelques écrans seulement)
 *
 *  A. sans navigateur : « Aller au contenu » est le premier élément de la page (index.php) et vise la zone principale #workspace ;
 *     app-lecteurs-ecran.js et lecteurs-ecran.css sont chargés ; les lignes de Personnes et les titres des thèmes de Données ne
 *     contiennent plus d'élément interactif (⋯ caché aux lecteurs d'écran, menu par la touche menu / Maj + F10) ; les groupes de
 *     boutons à bascule de Documents et du Catalogue ne se disent plus « onglets » ;
 *  B. axe-core (règles WCAG 2 A et AA, contraste compris) sur tous les modules de la barre du haut, la fiche d'une personne, la
 *     visionneuse d'un média, la fenêtre « Nouvelle fiche », la recherche rapide (⌘/Ctrl K), l'historique des actions, le menu ⋯
 *     d'une ligne, les messages (dont « ↶ Annuler ») et deux pages des Réglages (Accessibilité, Apparence) — en clair et en sombre
 *     (thèmes de départ), à 1280 et à 390 px : aucune violation. L'injection d'axe passe par l'outil de test (page.evaluate d'un
 *     texte), pas par la page : la CSP de la fenêtre principale (pas d'eval, pas de script en ligne) n'est pas affaiblie.
 *     Exclu du seul contraste : les initiales des portraits ronds (.pk-av, .lc-av, aria-hidden, à côté du nom déjà écrit) dont
 *     les couleurs de départ sont un choix de design vérifié ailleurs (tests/test-harmo-portraits-colonne.js).
 *  C. clavier : Tab → « Aller au contenu » visible, Entrée → focus dans #workspace ; une fenêtre ouverte au clavier garde le focus
 *     (Tab, Maj + Tab), Échap la ferme et rend le focus au bouton ; visionneuse : pareil ; menu d'une ligne par la touche menu,
 *     flèches, Échap → retour à la ligne ; ⌘/Ctrl + ⌥/Alt + M → bouton « ↶ Annuler » du dernier message, Échap → retour ;
 *     chaque fenêtre ouverte a un nom lu par le lecteur d'écran.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {start, sleep} = require('./prendre-depuis-seed.js');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

let AXE = '';
try { AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch (_) { if (process.env.AXE_CORE && fs.existsSync(process.env.AXE_CORE)) AXE = fs.readFileSync(process.env.AXE_CORE, 'utf8'); }

const MODULES = ['dashboard', 'personnes', 'animaux', 'suivi', 'documents', 'catalogue', 'successoral', 'graphiques', 'diagrammes', 'carte', 'listes', 'donnees', 'recueils', 'villages', 'depouillements', 'agenda', 'calendrier', 'chronologie', 'recherche', 'enquetes', 'fiches', 'paniers', 'adn', 'comparaison', 'jeu', 'tresors', 'maintenance'];
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const VARIANTS = [{w: 1280, dark: false}, {w: 1280, dark: true}, {w: 390, dark: false}, {w: 390, dark: true}];
// contraste non vérifié : initiales des portraits (couleurs garanties par test-harmo-portraits-colonne.js, cachées aux lecteurs
// d'écran, le nom est écrit à côté). Les échantillons de styles de liens (« Archives », Réglages → Apparence) sont vérifiés :
// en sombre, la couleur du lien dans une boîte est éclaircie jusqu'à 4,5 : 1 (app-liens-style-core.js, boxText)
const DECORATIVE = ['.pk-av', '.lc-av'];

(async () => {
    /* ═════ A. sans navigateur ═════ */
    await t('statique : « Aller au contenu », zone principale, fichiers chargés, rien d’interactif dans une ligne', async () => {
        const idx = read('index.php');
        const body = idx.slice(idx.indexOf('<body'));
        assert.match(body, /^<body[^\n]*>\n<a class="lc-skip-link" href="#workspace" data-skip-link>Aller au contenu<\/a>\n<div class="app-shell/, 'le lien est le tout premier élément');
        assert.match(idx, /<main class="workspace" id="workspace" tabindex="-1">/);
        assert.match(idx, /<nav class="main-nav" aria-label="Navigation principale">/);
        assert.match(idx, /assets\/js\/app-lecteurs-ecran\.js\?v=\d+" defer/);
        assert.match(idx, /assets\/css\/lecteurs-ecran\.css\?v=\d+/);
        const js = read('assets/js/app-lecteurs-ecran.js');
        assert.doesNotMatch(js, /\beval\(|new Function|innerHTML\s*=\s*[^;]*on\w+=/, 'rien contre la CSP');
        const app = read('assets/js/app.js');
        assert.match(app, /<span class="pa-row-more" aria-hidden="true" data-pa-row-more=/, '⋯ d’une ligne de Personnes : caché aux lecteurs d’écran');
        assert.doesNotMatch(app, /class="pa-row-more" role="button"/);
        const dno = read('assets/js/app-donnees-onglet.js');
        assert.match(dno, /<span class="dno-more" data-dno-more="\$\{esc\(t\.id\)\}" aria-hidden="true"/, '⋯ d’un thème de Données : pas un bouton dans le <summary>');
        assert.match(dno, /on\(content, 'contextmenu'/, 'le menu d’un thème au clavier (touche menu)');
        for (const f of ['assets/js/heritage-onglets-documents.js', 'assets/js/heritage-onglets-catalogue.js']) assert.doesNotMatch(read(f), /role="tablist"/, `${f} : des boutons à bascule (aria-pressed), pas des onglets`);
    });

    const B = await start();
    try {
        const go = async (page, m, extra = {}) => {
            await page.evaluate(([m, e]) => { document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); Object.assign(window.LCNDA_APP.state, e); window.LCNDA_APP.setModule(m); }, [m, extra]);
            await sleep(1300);
            await page.waitForFunction(() => ![...document.querySelectorAll('#workspace .ui-spinner,#workspace .loading-screen')].some(e => e.offsetParent), null, {timeout: 15000}).catch(() => {});
            await sleep(300);
        };
        const newPage = async V => {
            const ctx = await B.browser.newContext({viewport: {width: V.w, height: V.w > 500 ? 900 : 844}});
            await ctx.addInitScript(dark => {
                try { ['suivi', 'animaux', 'fiches', 'adn', 'tresors', 'documents', 'catalogue'].forEach(k => localStorage.setItem('genealogie-menu-' + k, '1')); } catch (_) {}
                // le thème sombre de départ, comme s'il était choisi dans Réglages → Apparence (sa couleur principale avec lui) ;
                // en clair, on revient au thème de départ : le réglage d'une page sombre précédente est recopié dans la base
                const fix = s => { const d = JSON.parse(s || '{}'); if (dark) { d.preset = 'dark'; delete d.blue; } else if (d.preset === 'dark') { d.preset = 'portfolio'; delete d.blue; } return JSON.stringify(d); };
                let v; Object.defineProperty(window, 'LCNDA_SETTINGS', {configurable: true, get: () => v, set: x => { try { if (x && typeof x === 'object') x['genealogie-design'] = fix(x['genealogie-design']); } catch (_) {} v = x; }});
                try { localStorage.setItem('genealogie-design', fix(localStorage.getItem('genealogie-design'))); } catch (_) {}
            }, V.dark);
            await ctx.route(u => !u.href.startsWith(B.base), r => r.abort()); // pas d'internet (tuiles, polices)
            const page = await ctx.newPage();
            const errs = [];
            page.on('pageerror', e => errs.push(e.message));
            page.on('dialog', d => { errs.push('boîte du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
            await page.goto(B.base);
            await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
            await sleep(1200);
            return {ctx, page, errs};
        };
        const axeRun = (page, include = null) => page.evaluate(([inc, deco]) => window.axe.run(inc ? {include: [[inc]]} : document, {runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'],
            rules: {}}).then(r => r.violations.map(v => ({id: v.id, nodes: v.nodes.filter(n => !(v.id === 'color-contrast' && deco.some(d => n.target.join(' ').includes(d) || n.html.includes(`class="${d.slice(1)}`)))).map(n => `${n.target.join(' ')} — ${n.html.slice(0, 120)}`)})).filter(v => v.nodes.length)), [include, DECORATIVE]);
        // la carte « Médias » de la fiche se dessine quand elle arrive à l'écran (is-lazy) : on la fait défiler jusque-là
        const showMedia = async page => { await page.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()).catch(() => {}); await sleep(400); for (let i = 0; i < 6 && !(await page.$('[data-media-index]')); i++) { await page.evaluate(() => { const c = document.querySelector('[data-pblock="media"]'); c?.scrollIntoView({block: 'center'}); window.dispatchEvent(new Event('scroll')); }); await sleep(900); } await sleep(300); };
        const fmt = v => v.map(x => `${x.id} ×${x.nodes.length} : ${x.nodes.slice(0, 3).join(' ¦ ')}`).join('\n    ');

        /* ═════ B. axe-core ═════ */
        if (!AXE) console.log('⚠ axe-core absent (lance « npm install », ou AXE_CORE=/chemin/axe.min.js) : partie B sautée, le clavier (C) est vérifié quand même');
        for (const V of AXE ? VARIANTS : []) {
            const tag = `${V.w} px ${V.dark ? 'sombre' : 'clair'}`;
            const {ctx, page, errs} = await newPage(V);
            await t(`axe ${tag} : thème appliqué`, async () => assert.equal(await page.evaluate(() => document.documentElement.dataset.theme || 'light'), V.dark ? 'dark' : 'light'));
            await page.evaluate(AXE); // le texte d'axe-core, évalué par l'outil de test (hors CSP de la page)
            const bad = [];
            for (const m of MODULES.filter(x => !ONLY.length || ONLY.includes(x))) {
                await go(page, m);
                const v = await axeRun(page);
                if (v.length) bad.push(`${m} → ${fmt(v)}`);
            }
            await t(`axe ${tag} : ${ONLY.length || MODULES.length} écrans sans violation WCAG A/AA`, async () => assert.deepEqual(bad, [], bad.join('\n  ')));
            // la fiche, et les fenêtres qui comptent
            const extra = [];
            const check = async (name, include = null) => { const v = await axeRun(page, include); if (v.length) extra.push(`${name} → ${fmt(v)}`); };
            await go(page, 'personnes');
            await page.evaluate(() => window.LCNDA_APP.openPersonById(4)); await sleep(2500); await showMedia(page);
            await check('fiche');
            if (await page.$('[data-media-index]')) {
                await page.evaluate(() => document.querySelector('[data-media-index]').click()); await page.waitForSelector('#lightbox[open]', {timeout: 10000}); await sleep(800);
                await check('visionneuse', '#lightbox');
                await page.keyboard.press('Escape'); await sleep(400);
            } else extra.push('fiche n° 4 : aucun média à ouvrir');
            await go(page, 'personnes');
            await page.evaluate(() => document.getElementById('new-person')?.click()); await page.waitForSelector('dialog[open]', {timeout: 10000}); await sleep(500);
            await check('Nouvelle fiche', 'dialog[open]');
            await page.keyboard.press('Escape'); await sleep(400);
            await page.evaluate(() => { const r = document.querySelector('.person-list-item[data-person-id]'); const b = r.getBoundingClientRect(); r.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: b.left + 20, clientY: b.top + 10})); });
            await page.waitForSelector('.ui-actmenu', {timeout: 5000}); await sleep(200);
            await check('menu ⋯ d’une ligne', '.ui-actmenu');
            await page.keyboard.press('Escape'); await sleep(200);
            await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k'); await sleep(700);
            // la recherche rapide est une fenêtre à elle (#quick-search, role=dialog), pas un <dialog>
            if (await page.$('#quick-search')) { await check('recherche rapide', '#quick-search'); await page.keyboard.press('Escape'); await sleep(300); await page.evaluate(() => document.getElementById('quick-search')?.remove()); } else extra.push('recherche rapide : pas ouverte par Ctrl K');
            await page.evaluate(() => { window.LCNDA_UI?.openUndoHistory?.(); }); await sleep(500);
            if (await page.$('dialog[open]')) { await check('historique des actions', 'dialog[open]'); await page.keyboard.press('Escape'); await sleep(300); }
            await page.evaluate(() => { const A = window.LCNDA_APP; A.toast('Fiche enregistrée.', 'success'); A.undoToast('Note supprimée', {undo: () => ({ok: true})}); A.toast('Essai d’une erreur', 'error'); }); await sleep(400);
            await check('messages', '#toast-region');
            await page.evaluate(() => document.querySelectorAll('#toast-region .toast').forEach(x => x.remove()));
            for (const tab of ['accessibilite', 'look_theme']) { await go(page, 'maintenance', {maintenanceTab: tab}); await check(`Réglages → ${tab}`); }
            await t(`axe ${tag} : fiche et fenêtres (visionneuse, Nouvelle fiche, menu ⋯, recherche rapide, historique, messages, Réglages) sans violation`, async () => assert.deepEqual(extra, [], extra.join('\n  ')));
            await t(`axe ${tag} : aucune erreur JavaScript, aucune boîte du navigateur`, async () => assert.deepEqual(errs, []));
            await ctx.close();
        }

        /* ═════ C. clavier (1280 px, clair) ═════ */
        const {ctx, page, errs} = await newPage({w: 1280, dark: false});
        const active = () => page.evaluate(() => { const a = document.activeElement; return a ? {tag: a.tagName, id: a.id, cls: String(a.className || ''), skip: a.hasAttribute('data-skip-link'), inDialog: !!a.closest('dialog[open]'), menu: a.getAttribute('role') === 'menuitem', toastBtn: a.matches('.ui-toast-btn'), txt: (a.textContent || '').trim().slice(0, 40)} : null; });
        await t('clavier : Tab → « Aller au contenu » visible, Entrée → zone principale', async () => {
            await go(page, 'dashboard');
            await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
            await page.mouse.click(1, 1); // le focus revient au début du document
            await page.evaluate(() => { const a = document.createElement('span'); a.tabIndex = -1; document.body.prepend(a); a.focus(); a.remove(); });
            await page.keyboard.press('Tab');
            const a = await active(); assert.ok(a.skip, `le premier Tab va sur « Aller au contenu » (et pas sur ${a.tag} ${a.cls})`);
            const r = await page.evaluate(() => { const b = document.querySelector('[data-skip-link]').getBoundingClientRect(); return {top: b.top, h: b.height, w: b.width}; });
            assert.ok(r.top >= 0 && r.h > 20 && r.w > 60, `visible quand il a le focus (${JSON.stringify(r)})`);
            await page.keyboard.press('Enter'); await sleep(200);
            assert.equal((await active()).id, 'workspace', 'Entrée → focus dans #workspace');
            assert.doesNotMatch(await page.evaluate(() => location.hash), /workspace/, 'l’adresse de l’écran ne change pas');
        });
        await t('clavier : « Nouvelle fiche » — le focus entre, reste dans la fenêtre (Tab, Maj + Tab), Échap ferme et le rend au bouton', async () => {
            await go(page, 'personnes');
            await page.focus('#new-person'); await page.keyboard.press('Enter');
            await page.waitForSelector('dialog[open]', {timeout: 10000}); await sleep(400);
            assert.ok((await active()).inDialog, 'le focus est dans la fenêtre');
            const name = await page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); const id = d.getAttribute('aria-labelledby'); return (d.getAttribute('aria-label') || (id && document.getElementById(id)?.textContent) || '').trim(); });
            assert.ok(name.length > 2, 'la fenêtre a un nom lu');
            for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); const a = await active(); assert.ok(a.inDialog, `Tab n° ${i + 1} : toujours dans la fenêtre (${a.tag} ${a.cls})`); }
            for (let i = 0; i < 6; i++) { await page.keyboard.press('Shift+Tab'); assert.ok((await active()).inDialog, 'Maj + Tab : toujours dans la fenêtre'); }
            await page.keyboard.press('Escape'); await sleep(400);
            assert.equal(await page.$('dialog[open]'), null, 'Échap ferme');
            assert.equal((await active()).id, 'new-person', 'le focus revient au bouton « Nouvelle fiche »');
        });
        await t('clavier : menu d’une ligne par la touche menu, flèches, Échap → retour à la ligne', async () => {
            await page.focus('.person-list-item[data-person-id]');
            const row = await page.evaluate(() => document.activeElement.dataset.personId);
            await page.keyboard.press('Shift+F10'); await sleep(300);
            if (!await page.$('.ui-actmenu')) { await page.keyboard.press('ContextMenu'); await sleep(300); }
            assert.ok(await page.$('.ui-actmenu'), 'le menu s’ouvre au clavier');
            const a1 = await active(); assert.ok(a1.menu, 'le focus est sur une ligne du menu');
            await page.keyboard.press('ArrowDown'); const a2 = await active(); assert.ok(a2.menu && a2.txt !== a1.txt, 'flèche bas : la ligne suivante');
            await page.keyboard.press('Escape'); await sleep(200);
            assert.equal(await page.$('.ui-actmenu'), null, 'Échap ferme le menu');
            assert.equal(await page.evaluate(() => document.activeElement?.dataset?.personId), row, 'le focus revient à la ligne');
        });
        await t('clavier : visionneuse d’un média — ouverte au clavier, Échap la ferme et rend le focus', async () => {
            await page.evaluate(() => window.LCNDA_APP.openPersonById(4)); await sleep(2500); await showMedia(page);
            await page.focus('[data-media-index]'); await page.keyboard.press('Enter');
            await page.waitForSelector('#lightbox[open]', {timeout: 10000}); await sleep(600);
            assert.ok((await active()).inDialog, 'le focus est dans la visionneuse');
            assert.ok(await page.$('#a11y-lb-alt-text'), 'le champ « Description (lue par les lecteurs d’écran) » est là');
            await page.keyboard.press('Escape'); await sleep(400);
            assert.equal(await page.$('#lightbox[open]'), null);
            assert.ok(await page.evaluate(() => document.activeElement?.matches?.('[data-media-index]')), 'le focus revient à la vignette');
        });
        await t('clavier : ⌘/Ctrl + ⌥/Alt + M → « ↶ Annuler » du dernier message, Échap → retour', async () => {
            await go(page, 'personnes'); await page.focus('#new-person');
            await page.evaluate(() => window.LCNDA_APP.undoToast('Note supprimée', {undo: () => ({ok: true})})); await sleep(300);
            await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Alt+KeyM' : 'Control+Alt+KeyM'); await sleep(200);
            const a = await active(); assert.ok(a.toastBtn && /Annuler/.test(a.txt), `le focus est sur « ↶ Annuler » (${a.txt})`);
            assert.equal(await page.evaluate(() => document.getElementById('toast-region').getAttribute('aria-live')), 'polite');
            await page.keyboard.press('Escape'); await sleep(300);
            assert.equal((await active()).id, 'new-person', 'Échap : le focus revient où il était');
        });
        /* fenêtres faites de <div role="dialog"> (pas de <dialog>) : app-lecteurs-ecran.js leur donne le focus, garde Tab dedans,
           Échap les ferme et rend le focus au bouton */
        const inSel = sel => page.evaluate(s => !!document.activeElement?.closest?.(s), sel);
        await t('clavier : recherche rapide (Ctrl + K) — focus dedans, Tab y reste, Échap ferme et rend le focus', async () => {
            await go(page, 'personnes'); await page.focus('#new-person');
            await page.keyboard.press(process.platform === 'darwin' ? 'Meta+KeyK' : 'Control+KeyK');
            await page.waitForSelector('.quick-search', {timeout: 10000}); await sleep(300);
            assert.ok(await inSel('.quick-search'), 'le focus est dans la recherche rapide');
            for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); assert.ok(await inSel('.quick-search'), `Tab n° ${i + 1} : toujours dedans`); }
            await page.keyboard.press('Shift+Tab'); assert.ok(await inSel('.quick-search'), 'Maj + Tab : toujours dedans');
            await page.keyboard.press('Escape'); await sleep(300);
            assert.equal(await page.$('.quick-search'), null, 'Échap ferme');
            assert.equal((await active()).id, 'new-person', 'le focus revient au bouton');
        });
        await t('clavier : Carte, panneau « Filtres » — focus dedans, Tab y reste, Échap ferme et rend le focus au bouton', async () => {
            await go(page, 'carte'); await page.waitForSelector('#map-filter-btn', {timeout: 15000});
            await page.evaluate(() => { const p = document.getElementById('map-filter-panel'); if (p && !p.hidden) document.getElementById('map-filter-close')?.click(); });
            await page.focus('#map-filter-btn'); await page.keyboard.press('Enter'); await sleep(500);
            assert.equal(await page.evaluate(() => document.getElementById('map-filter-panel')?.hidden), false, 'le panneau s’ouvre');
            assert.ok(await inSel('#map-filter-panel'), 'le focus est dans le panneau');
            for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); assert.ok(await inSel('#map-filter-panel'), `Tab n° ${i + 1} : toujours dans le panneau`); }
            for (let i = 0; i < 4; i++) { await page.keyboard.press('Shift+Tab'); assert.ok(await inSel('#map-filter-panel'), 'Maj + Tab : toujours dans le panneau'); }
            await page.keyboard.press('Escape'); await sleep(400);
            assert.equal(await page.evaluate(() => document.getElementById('map-filter-panel')?.hidden), true, 'Échap ferme');
            assert.equal((await active()).id, 'map-filter-btn', 'le focus revient au bouton « Filtres »');
        });
        await t('clavier : aide (❓) — focus dedans, Tab y reste, Échap ferme et rend le focus', async () => {
            await go(page, 'personnes'); await page.focus('#new-person');
            await page.evaluate(() => window.LCNDA_EXT?.aideHaut?.open?.() ?? document.querySelector('[data-ah-open], #aide-haut-btn')?.click());
            const opened = await page.waitForSelector('.ah-panel', {timeout: 5000}).then(() => true, () => false);
            if (!opened) { console.log('  (aide du haut absente : vérification sautée)'); return; }
            await sleep(300);
            assert.ok(await inSel('.ah-panel'), 'le focus est dans l’aide');
            for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); assert.ok(await inSel('.ah-panel'), `Tab n° ${i + 1} : toujours dedans`); }
            await page.keyboard.press('Escape'); await sleep(300);
            assert.equal(await page.$('.ah-panel'), null, 'Échap ferme');
        });
        await t('lecteur d’écran : les blocs de la fiche ne restent pas « en chargement » (aria-busy) quand on navigue au clavier', async () => {
            await go(page, 'personnes'); await page.focus('#new-person'); await page.keyboard.press('Tab');
            await page.evaluate(() => window.LCNDA_APP.openPersonById(4));
            let busy = -1;
            for (let i = 0; i < 60 && busy !== 0; i++) { await sleep(500); busy = await page.evaluate(() => document.querySelectorAll('[data-pblock][aria-busy="true"]').length); }
            assert.equal(busy, 0, 'plus aucun bloc aria-busy après quelques secondes');
            assert.ok(await page.evaluate(() => document.querySelectorAll('[data-pblock]').length) > 3, 'la fiche a bien ses blocs');
        });
        await t('lecteur d’écran : Alt + ↓ sur une poignée annonce la nouvelle place (aria-live)', async () => {
            const ok = await page.evaluate(() => { const a = window.LCNDA_EXT?.lecteurs?.announce; if (!a) return 'absent'; a('Déplacé : 2 sur 5'); return 'ok'; });
            assert.equal(ok, 'ok', 'LCNDA_EXT.lecteurs.announce existe');
            await sleep(200);
            const r = await page.evaluate(() => { const el = document.querySelector('.lc-sr[aria-live]'); return el ? {live: el.getAttribute('aria-live'), txt: el.textContent} : null; });
            assert.ok(r && r.live === 'polite' && /2 sur 5/.test(r.txt), `zone lue : ${JSON.stringify(r)}`);
        });
        await t('clavier : aucune erreur JavaScript', async () => assert.deepEqual(errs, []));
        await ctx.close();
    } finally { await B.stop(); }
    console.log(`${failed ? '✗' : '✓'} accessibilité (axe-core, clavier) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
