'use strict';
/**
 * 🔗 Style des liens (Réglages → Apparence) : assets/js/app-liens-style-core.js (le moteur, dans <head>) et assets/js/app-liens-style.js (le réglage).
 *   node tests/test-liens-style.js
 *  1. le code : un seul réglage « genealogie-liens-style » dans les 💾 Réglages enregistrés (app.js, api.php, heritage-studio.js), le moteur
 *     sans defer dans <head>, le nettoyage (couleurs, nombres, icône), aucune ressource extérieure, sans réglage : aucune règle ;
 *  2. le navigateur (base d'essai tests/prendre-depuis-seed.js) : sans réglage les liens sont comme avant ; chaque tout prêt ; le créateur de trait et de cadre ;
 *     la grille d'icônes commune ; liens dans l'app ≠ liens externes sur les vrais liens de l'app (lieu de la fiche, liste, fiche du lieu) ;
 *     boutons, onglets, menus et cartes intacts ; gardé dans les défauts du site ; ↶ Annuler ; après rechargement (posé avant le premier dessin) ;
 *     390 px en clair et en sombre ; mouvement réduit ; mode consultation sans réglage ; aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`\n${count} réussi(s), ${failed} échoué(s)`); process.exit(failed ? 1 : 0); };
const KEY = 'genealogie-liens-style';

/** le moteur dans Node (sans navigateur) */
function engine(stored = null) {
    const win = {addEventListener() {}};
    const store = {v: stored};
    const sandbox = {window: win, localStorage: {getItem: () => store.v, setItem: (k, v) => { store.v = v; }, removeItem: () => { store.v = null; }},
        document: {getElementById: () => null, head: {appendChild() {}}, documentElement: {classList: {add() {}, remove() {}}}, createElement: () => ({})}, console};
    const vm = require('node:vm');
    vm.runInNewContext(read('assets/js/app-liens-style-core.js'), sandbox);
    return {L: win.LCNDA_LIENS, store};
}

(async () => {
    /* ═════ 1. le code ═════ */
    await t('un seul réglage, listé dans les 💾 Réglages enregistrés (app.js, api.php, heritage-studio.js)', () => {
        const app = read('assets/js/app.js'), keys = app.slice(app.indexOf('const SITE_DEFAULT_KEYS'), app.indexOf('];', app.indexOf('const SITE_DEFAULT_KEYS')));
        assert.ok(keys.includes(`'${KEY}'`), 'SITE_DEFAULT_KEYS');
        const api = read('api.php'), al = api.slice(api.indexOf('function site_defaults_allowed_keys'), api.indexOf('];', api.indexOf('function site_defaults_allowed_keys')));
        assert.ok(al.includes(`'${KEY}'`), 'site_defaults_allowed_keys');
        assert.ok(read('assets/js/heritage-studio.js').includes(`'${KEY}'`), 'Réglages enregistrés : l’Apparence');
        const ui = read('assets/js/app-liens-style.js') + read('assets/js/app-liens-style-core.js');
        assert.deepEqual([...new Set(ui.match(/genealogie-[a-z-]+/g))], [KEY], 'aucune autre clé');
        assert.doesNotMatch(ui, /\bconfirm\(|\bprompt\(/, 'jamais confirm() / prompt()');
    });
    await t('index.php : le moteur sans defer dans <head> (?v=3), le réglage en ?v=4 et sa feuille en ?v=2', () => {
        const ix = read('index.php'), head = ix.slice(0, ix.indexOf('</head>'));
        assert.match(head, /<script src="assets\/js\/app-liens-style-core\.js\?v=3"><\/script>/); // ?v=3 : « Liens toujours soulignés » garde le trait choisi (maquette look-navigation-bilan.html)
        assert.match(head, /assets\/css\/liens-style\.css\?v=2/); // ?v=2 : la feuille a changé (l'aperçu ne colle plus, test-rien-de-colle-3.js)
        assert.match(ix, /<script src="assets\/js\/app-liens-style\.js\?v=\d+" defer><\/script>/); // ?v=2 : le bouton « ↺ Remettre comme au départ » (K3) ; ?v=3 : onglets sans aria-pressed (♿ axe) ; ?v=4 : « Liens toujours soulignés » en tête (maquette look-navigation-bilan.html)
    });
    await t('le moteur : sans réglage aucune règle ; nettoyage des couleurs, nombres et de l’icône ; rien d’extérieur', () => {
        const {L} = engine();
        assert.equal(L.css(null), '');
        assert.equal(L.css({int: {}, ext: {c: 'nope'}}), '', 'des valeurs invalides = comme l’app');
        const c = L.clean({int: {c: 'red;}body{display:none', h: '#ABCDEF', isz: 999, ico: '"};x{', ip: 'evil', ul: 'a b', bx: 'pastille'}, mine: {ul: {'bad id': {n: 'x', cust: {}}, m_ok: {n: '<b>Joli</b>', cust: {w: 99, style: 'zz', c1: 'url(x)'}}}}});
        assert.equal(c.int.c, null); assert.equal(c.int.h, '#abcdef'); assert.equal(c.int.isz, 160); assert.equal(c.int.ico, 'x'); assert.equal(c.int.ip, null); assert.equal(c.int.ul, null);
        assert.deepEqual(Object.keys(c.mine.ul), ['m_ok']); assert.equal(c.mine.ul.m_ok.n, 'bJoli/b'); assert.equal(c.mine.ul.m_ok.cust.w, 12); assert.equal(c.mine.ul.m_ok.cust.style, 'solid'); assert.equal(c.mine.ul.m_ok.cust.c1, '#2f5bea');
        // tous les tout prêts, tous les traits et cadres, des deux côtés
        let all = '';
        Object.keys(L.PRE).forEach(k => { all += L.css({int: L.base(k), ext: {...L.base(k), v: '#6a3ea8'}}); });
        Object.keys(L.UL).forEach(k => { all += L.css({int: {...L.base('classique'), ul: k}}); });
        Object.keys(L.BX).forEach(k => { all += L.css({ext: {...L.base('classique'), bx: k}}); });
        const urls = [...all.matchAll(/url\(\s*["']?([^"')]+)/g)].map(m => m[1]);
        assert.ok(urls.length > 0 && urls.every(u => u.startsWith('data:image/svg+xml,')), 'seulement des SVG en data: URI');
        assert.doesNotMatch(all, /@import|https?:\/\/(?!www\.w3\.org\/2000\/svg)/, 'aucune ressource extérieure');
        assert.match(all, /prefers-reduced-motion: reduce/);
        assert.match(all, /:root\[data-theme="dark"\]/);
        assert.match(L.SEL.int, /\.link-button/); assert.match(L.SEL.ext, /a\[href\^="http"\]/);
        for (const x of ['.button', '.icon-button', '[role=tab]', '[role=menuitem]', '.ui-card-thumb', '.segmented', '[role=toolbar]', 'nav', '.ui-tabs']) { assert.ok(L.SEL.int.includes(x) && L.SEL.ext.includes(x), x); }
    });

    /* ═════ 2. le navigateur ═════ */
    let S;
    try { S = require('./prendre-depuis-seed.js'); } catch (e) { console.log('— navigateur : base d’essai absente, partie sautée'); finish(); return; }
    let B;
    try { B = await S.start(); } catch (e) { console.log('— navigateur : Playwright ou PHP absent, partie sautée', e.message); finish(); return; }
    const {page: p, sleep} = {page: B.page, sleep: S.sleep};
    const consoleErrs = [];
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|tile\.openstreetmap|net::/i.test(m.text())) consoleErrs.push(m.text()); });
    try {
        const openSettings = async () => { await B.go('maintenance', {maintenanceTab: 'look_theme', regATab: {look_theme: 'Texte et liens'}}); /* l’onglet du cadre */ await p.waitForSelector('#lc-liens-panel [data-lks-pre="classique"]', {timeout: 20000}); await p.click('#lc-liens-panel [data-lks-tab="int"]'); await sleep(300); };
        const openPerson = async () => { await B.go('personnes', {currentPersonId: 3}); await p.waitForSelector('#workspace .fl-place-link', {timeout: 20000}); await sleep(300); };
        const openPlace = async () => { await openPerson(); await p.click('#workspace .fl-place-link'); await p.waitForSelector('#workspace a.ui-ext-link:not(.button)', {timeout: 20000, state: 'attached'}); await sleep(300); };
        const openList = async () => { await B.go('listes', {listType: 'persons'}); await p.waitForSelector('#workspace .table-link', {timeout: 20000}); await sleep(300); };
        const setStore = v => p.evaluate(([k, x]) => { if (x == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(x)); window.LCNDA_LIENS.apply(true); window.LCNDA_EXT.liensStyle?.refresh?.(); }, [KEY, v]);
        const stored = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
        /** le dessin calculé d'éléments (et de leurs ::before / ::after) */
        const look = sel => p.evaluate(s => [...document.querySelectorAll(s)].filter(el => el.getClientRects().length).slice(0, 6).map(el => { const c = getComputedStyle(el), b = getComputedStyle(el, '::before'), a = getComputedStyle(el, '::after');
            return [c.color, c.backgroundColor, c.backgroundImage, c.borderTopWidth, c.borderTopStyle, c.borderLeftWidth, c.textDecorationLine, c.textDecorationStyle, c.textDecorationThickness, c.fontWeight, c.fontStyle, c.paddingLeft, c.boxShadow, b.content, a.content].join('|'); }), sel);
        const one = (sel, pseudo = null) => p.evaluate(([s, ps]) => { const el = [...document.querySelectorAll(s)].find(x => x.getClientRects().length) || document.querySelector(s); if (!el) return null; const c = getComputedStyle(el, ps); return {color: c.color, bg: c.backgroundColor, bgi: c.backgroundImage, bt: c.borderTopWidth, bl: c.borderLeftWidth, bls: c.borderLeftStyle, td: c.textDecorationLine, tds: c.textDecorationStyle, tdt: c.textDecorationThickness, fw: c.fontWeight, fs: c.fontStyle, content: c.content, tr: c.transitionDuration, fv: c.fontVariantCaps}; }, [sel, pseudo]);
        const rgbOf = h => `rgb(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ')})`;
        /** les mêmes éléments, avec puis sans la feuille du style des liens : rien ne doit changer */
        const untouched = async what => { for (const sel of UNTOUCHED) { const with_ = await look(sel); await p.evaluate(() => { document.getElementById('lc-liens-style').media = 'not all'; }); const without = await look(sel); await p.evaluate(() => { document.getElementById('lc-liens-style').media = ''; }); assert.deepEqual(with_, without, `${what} : ${sel}`); } };
        const UNTOUCHED = ['#workspace .button', '#workspace a.button[href^="http"]', '[role=tab]', '.nav-item', '#workspace .segmented button', '#workspace .icon-button', '.ui-card-thumb', '.fsec-toggle'];

        // la base : ce que montre l'app sans réglage
        await setStore(null);
        const base = {};
        await openPerson(); base.person = {place: await look('#workspace .fl-place-link')};
        await openPlace(); base.place = {ext: await look('#workspace a.ui-ext-link:not(.button)')};
        await openList(); base.list = {tl: await look('#workspace .table-link')};

        await t('sans réglage : aucune feuille, et les liens sont exactement comme avant (après un réglage puis « Tout remettre par défaut »)', async () => {
            assert.equal(await p.evaluate(() => !!document.getElementById('lc-liens-style')), false);
            await openSettings();
            await p.click('#lc-liens-panel [data-lks-pre="archive"]'); await p.click('#lc-liens-panel [data-lks-tab="ext"]'); await p.click('#lc-liens-panel [data-lks-pre="bouton"]');
            assert.equal(await p.evaluate(() => !!document.getElementById('lc-liens-style')), true);
            await p.click('#lc-liens-panel [data-lks-resetall]'); await sleep(200);
            assert.equal(await stored(), null, 'plus rien de gardé');
            assert.equal(await p.evaluate(() => !!document.getElementById('lc-liens-style')), false);
            await openPerson(); assert.deepEqual(await look('#workspace .fl-place-link'), base.person.place);
            await openPlace(); assert.deepEqual(await look('#workspace a.ui-ext-link:not(.button)'), base.place.ext);
            await openList(); assert.deepEqual(await look('#workspace .table-link'), base.list.tl);
        });

        await t('chaque tout prêt (liens dans l’app et liens externes) : couleur, gras, italique, trait, cadre, icône, aperçu clair et sombre', async () => {
            await openSettings();
            const PRE = await p.evaluate(() => window.LCNDA_LIENS.PRE);
            for (const tab of ['int', 'ext']) {
                await p.click(`#lc-liens-panel [data-lks-tab="${tab}"]`);
                for (const [k, pr] of Object.entries(PRE)) {
                    await p.click(`#lc-liens-panel [data-lks-pre="${k}"]`); await sleep(60);
                    const s = (await stored())[tab];
                    assert.equal(s.c, pr.c, `${tab} ${k} couleur gardée`); assert.equal(s.ul, pr.ul); assert.equal(s.bx, pr.bx);
                    assert.equal(await p.evaluate(([tb, kk]) => document.querySelector(`#lc-liens-panel [data-lks-pre="${kk}"]`).classList.contains('is-on') && document.querySelector(`#lc-liens-panel [data-lks-tab="${tb}"]`).classList.contains('is-active'), [tab, k]), true, `${k} allumé`);
                    const dsel = `#lc-liens-panel .lks-pv-l .lks-demo-${tab}:not(.lks-vis)`, l = await one(dsel), d = await one(dsel.replace('pv-l', 'pv-d'));
                    assert.equal(l.color, rgbOf(pr.c), `${tab} ${k} : couleur en clair`);
                    if (['#111111', '#333333', '#5a3a18', '#1a3bb0'].includes(pr.c)) assert.notEqual(d.color, l.color, `${tab} ${k} : éclairci en sombre`);
                    assert.equal(l.fw, pr.b ? '700' : (tab === 'int' ? '400' : l.fw), `${tab} ${k} : gras`);
                    if (pr.i) assert.equal(l.fs, 'italic');
                    if (pr.ip === 'after') assert.equal((await one(dsel, '::after')).content, JSON.stringify(pr.ico));
                    if (pr.ip === 'before') assert.equal((await one(dsel, '::before')).content, JSON.stringify(pr.ico));
                    if (pr.bx === 'pastille') assert.equal(l.bg, 'rgb(227, 234, 255)');
                    if (pr.bx === 'bouton') assert.equal(l.bt, '2px');
                    if (pr.ul === 'pointille') assert.equal(l.tds, 'dotted');
                    if (pr.ul === 'main') assert.match(l.bgi, /^url\("data:image\/svg\+xml/);
                    if (pr.ul === 'feutre') assert.match(l.bgi, /linear-gradient/);
                }
            }
            // « Comme aujourd’hui » : ce côté n'a plus de réglage
            await p.click('#lc-liens-panel [data-lks-pre=""]'); assert.equal((await stored()).ext, null);
            await p.click('#lc-liens-panel [data-lks-tab="int"]'); await p.click('#lc-liens-panel [data-lks-pre=""]'); assert.equal(await stored(), null);
        });

        await t('traits et cadres tout prêts : chaque choix s’allume et se dessine', async () => {
            await openSettings();
            const keys = await p.evaluate(() => ({ul: Object.keys(window.LCNDA_LIENS.UL), bx: Object.keys(window.LCNDA_LIENS.BX)}));
            for (const cat of ['ul', 'bx']) for (const k of keys[cat]) {
                await p.click(`#lc-liens-panel [data-lks-set="${cat}:${k}"]`);
                assert.equal((await stored()).int[cat], k);
                assert.equal(await p.evaluate(s => document.querySelector(s).classList.contains('is-on'), `#lc-liens-panel [data-lks-set="${cat}:${k}"]`), true);
            }
            await p.click('#lc-liens-panel [data-lks-set="ul:"]'); await p.click('#lc-liens-panel [data-lks-set="bx:"]');
            assert.equal(await stored(), null, 'tout « comme l’app » : plus rien de gardé');
        });

        await t('✏️ Mon trait : le créateur (forme, épaisseur, couleur), gardé avec un nom, choisi, renommé', async () => {
            await openSettings();
            await p.click('#lc-liens-panel [data-lks-open="ul"]');
            await p.selectOption('#lc-liens-panel [data-lks-b="u_style"]', 'dashed');
            await p.fill('#lc-liens-panel [data-lks-b="u_w"]', '4');
            await p.selectOption('#lc-liens-panel [data-lks-b="u_anim"]', 'grow');
            // l'exemple a « transition: text-decoration-thickness .2s » : lu tout de suite, on tombait au milieu (3,15 px, 3,75 px…) ;
            // on attend la fin des transitions, la valeur attendue reste 4 px
            await p.evaluate(() => Promise.all(document.getAnimations().filter(a => typeof CSSTransition !== 'undefined' && a instanceof CSSTransition).map(a => a.finished.catch(() => {}))));
            const pv = await one('#lks-ulprev'); assert.equal(pv.tds, 'dashed'); assert.equal(pv.tdt, '4px');
            await p.fill('#lc-liens-panel [data-lks-name="ul"]', 'Tirets MAZAUD');
            await p.click('#lc-liens-panel [data-lks-keep="ul"]');
            const s = await stored(), id = Object.keys(s.mine.ul)[0];
            assert.equal(s.mine.ul[id].n, 'Tirets MAZAUD'); assert.equal(s.mine.ul[id].cust.style, 'dashed'); assert.equal(s.mine.ul[id].cust.w, 4); assert.equal(s.int.ul, id);
            const d = await one('#lc-liens-panel .lks-pv-l .lks-demo-int'); assert.equal(d.tds, 'dashed'); assert.equal(d.tdt, '4px');
            assert.ok(await p.isVisible(`#lc-liens-panel [data-lks-set="ul:${id}"]`), 'dans les choix');
            await p.click(`#lc-liens-panel [data-lks-ren="ul:${id}"]`);
            await p.fill(`#lc-liens-panel [data-lks-renin="ul:${id}"]`, 'Mes tirets');
            await p.press(`#lc-liens-panel [data-lks-renin="ul:${id}"]`, 'Enter');
            assert.equal((await stored()).mine.ul[id].n, 'Mes tirets');
        });

        await t('✏️ Mon cadre : le créateur (bordure à gauche, épaisseur, fond), gardé et choisi', async () => {
            await openSettings();
            await p.click('#lc-liens-panel [data-lks-open="bx"]');
            await p.selectOption('#lc-liens-panel [data-lks-b="b_style"]', 'solid');
            await p.fill('#lc-liens-panel [data-lks-b="b_w"]', '3');
            await p.selectOption('#lc-liens-panel [data-lks-b="b_sides"]', 'left');
            await p.selectOption('#lc-liens-panel [data-lks-b="b_hov"]', 'lift');
            const pv = await one('#lks-bxprev'); assert.equal(pv.bl, '3px'); assert.equal(pv.bt, '0px');
            await p.click('#lc-liens-panel [data-lks-keep="bx"]');
            const s = await stored(), id = Object.keys(s.mine.bx)[0];
            assert.match(s.mine.bx[id].n, /^Mon cadre 1$/); assert.equal(s.int.bx, id);
            const d = await one('#lc-liens-panel .lks-pv-l .lks-demo-int'); assert.equal(d.bl, '3px'); assert.equal(d.bls, 'solid');
        });

        await t('🔣 Icône : la grille d’icônes commune (recherche, choix), texte libre, place, ↺', async () => {
            await openSettings();
            await p.click('#lc-liens-panel [data-lks-pick]');
            await p.waitForSelector('.ui-ig', {timeout: 5000});
            await p.fill('.ui-ig .ui-ig-q', 'maison');
            await p.mouse.move(2, 2); // (la souris restée sur une case de la grille : sa bulle K12 retire son title pendant le survol)
            await sleep(200);
            await p.click('.ui-ig .ui-ig-tile[title="maison"] >> nth=0');
            await sleep(200);
            let s = (await stored()).int; assert.equal(s.ico, '🏠'); assert.equal(s.ip, 'after');
            assert.equal((await one('#lc-liens-panel .lks-pv-l .lks-demo-int', '::after')).content, '"🏠"');
            await p.selectOption('#lc-liens-panel [data-lks-i="ip"]', 'before');
            assert.equal((await one('#lc-liens-panel .lks-pv-l .lks-demo-int', '::before')).content, '"🏠"');
            await p.fill('#lc-liens-panel [data-lks-i="ico"]', '»');
            assert.equal((await stored()).int.ico, '»');
            await p.click('#lc-liens-panel [data-lks-reset="ico"]');
            s = (await stored()).int; assert.equal(s.ico, null); assert.equal(s.ip, null);
            assert.equal((await one('#lc-liens-panel .lks-pv-l .lks-demo-int', '::before')).content, 'none');
        });

        await t('↺ par réglage et ↶ Annuler (supprimer « Mes styles », tout remettre par défaut)', async () => {
            await openSettings();
            await p.click('#lc-liens-panel [data-lks-pre="pastille"]');
            await p.click('#lc-liens-panel [data-lks-reset="c"]');
            assert.equal((await stored()).int.c, null, '↺ couleur');
            await p.click('.toast-region button:has-text("Annuler") >> nth=-1'); await sleep(250);
            assert.equal((await stored()).int.c, '#1a3bb0', '↶ Annuler remet la couleur');
            // ⭐ Mes styles : garder, renommer, supprimer, annuler
            await p.click('#lc-liens-panel [data-lks-stopen]'); await p.fill('#lc-liens-panel [data-lks-stname]', 'Pastille LACOMBE'); await p.click('#lc-liens-panel [data-lks-stsave]');
            let s = await stored(); const id = Object.keys(s.mine.st)[0]; assert.equal(s.mine.st[id].n, 'Pastille LACOMBE'); assert.equal(s.mine.st[id].s.bx, 'pastille');
            await p.click(`#lc-liens-panel [data-lks-del="st:${id}"]`);
            assert.equal((await stored()).mine.st[id], undefined, 'supprimé');
            await p.click('.toast-region button:has-text("Annuler") >> nth=-1'); await sleep(250);
            assert.equal((await stored()).mine.st[id].n, 'Pastille LACOMBE', '↶ Annuler le remet');
            assert.ok(await p.isVisible(`#lc-liens-panel [data-lks-chip="st:${id}"]`));
            // le style gardé s'applique à l'autre onglet
            await p.click('#lc-liens-panel [data-lks-tab="ext"]'); await p.click(`#lc-liens-panel [data-lks-use="st:${id}"]`);
            assert.equal((await stored()).ext.bx, 'pastille');
            // tout remettre, puis annuler
            const before = await stored();
            await p.click('#lc-liens-panel [data-lks-resetall]');
            s = await stored(); assert.equal(s.int, null); assert.equal(s.ext, null); assert.ok(s.mine.st[id], 'Mes styles restent');
            await p.click('.toast-region button:has-text("Annuler") >> nth=-1'); await sleep(250);
            assert.deepEqual(await stored(), before);
        });

        await t('sur les vrais liens de l’app : liens dans l’app ≠ liens externes ; boutons, onglets, menus et cartes intacts', async () => {
            await setStore({v: 1, int: {...(await p.evaluate(() => window.LCNDA_LIENS.base('pastille')))}, ext: {...(await p.evaluate(() => window.LCNDA_LIENS.base('bouton')))}});
            await openPerson();
            const pl = await one('#workspace .fl-place-link'), plb = await one('#workspace .fl-place-link', '::before');
            assert.equal(pl.bg, 'rgb(227, 234, 255)', 'le lieu de la fiche : pastille'); assert.equal(pl.color, rgbOf('#1a3bb0')); assert.equal(plb.content, '"📍"');
            await untouched('fiche : boutons et onglets intacts');
            await openPlace();
            const ex = await one('#workspace a.ui-ext-link:not(.button)'), exa = await one('#workspace a.ui-ext-link:not(.button)', '::after');
            assert.equal(ex.bt, '2px', 'lien externe : bouton'); assert.equal(exa.content, '"↗"'); assert.notEqual(ex.bg, 'rgb(227, 234, 255)', 'pas le style des liens dans l’app');
            await untouched('fiche du lieu : boutons (même ceux en <a href="http…">) intacts');
            await openList();
            const tl = await one('#workspace .table-link'); assert.equal(tl.bg, 'rgb(227, 234, 255)', 'nom dans une liste : lien dans l’app');
            await untouched('liste : boutons intacts');
            // la colonne de gauche, la barre du haut : jamais
            assert.equal(await p.evaluate(() => [...document.querySelectorAll('.sidebar .link-button, .topbar .link-button, nav .link-button')].filter(el => getComputedStyle(el).backgroundColor === 'rgb(227, 234, 255)').length), 0);
        });

        await t('thème sombre : couleurs éclaircies sur les vrais liens ; mouvement réduit : pas d’animation', async () => {
            await setStore({v: 1, int: {...(await p.evaluate(() => window.LCNDA_LIENS.base('archive'))), ul: 'dessine'}});
            await openPerson();
            const light = await one('#workspace .fl-place-link');
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            const dark = await one('#workspace .fl-place-link');
            assert.equal(light.color, rgbOf('#5a3a18')); assert.notEqual(dark.color, light.color);
            assert.notEqual(dark.bg, light.bg, 'le fond de l’étiquette assombri');
            await p.evaluate(() => { document.documentElement.dataset.theme = ''; });
            assert.notEqual((await one('#workspace .fl-place-link')).tr, '0s');
            await p.emulateMedia({reducedMotion: 'reduce'});
            assert.equal((await one('#workspace .fl-place-link')).tr, '0s');
            await p.emulateMedia({reducedMotion: null});
        });

        await t('💾 gardé dans les défauts du site (Réglages enregistrés : toute l’app)', async () => {
            await openSettings();
            await p.click('#lc-liens-panel [data-lks-pre="feutre"]');
            await p.evaluate(() => document.getElementById('save-site-defaults')?.scrollIntoView());
            assert.ok(await p.$('#save-site-defaults'), 'le bouton « défaut du site »');
            await p.evaluate(() => document.getElementById('save-site-defaults').click());
            await p.waitForFunction(k => !!window.LCNDA_APP.state.bootstrap?.siteDefaults?.settings?.[k], KEY, {timeout: 10000});
            const sd = await p.evaluate(k => JSON.parse(window.LCNDA_APP.state.bootstrap.siteDefaults.settings[k]), KEY);
            assert.equal(sd.int.ul, 'feutre');
        });

        await t('après rechargement : gardé, et la feuille est là avant le premier dessin (pas de clignotement)', async () => {
            await p.addInitScript(() => { window.__lksFirst = null; new MutationObserver((m, o) => { if (document.body) { window.__lksFirst = !!document.getElementById('lc-liens-style'); o.disconnect(); } }).observe(document, {childList: true, subtree: true}); });
            await p.reload();
            await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
            assert.equal(await p.evaluate(() => window.__lksFirst), true, 'posée avant <body>');
            assert.equal((await stored()).int.ul, 'feutre');
            await openPerson();
            assert.match((await one('#workspace .fl-place-link')).bgi, /linear-gradient/);
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await openSettings();
                await p.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await p.click('#lc-liens-panel [data-lks-open="ul"]'); await p.click('#lc-liens-panel [data-lks-open="bx"]'); await p.click('#lc-liens-panel [data-lks-stopen]');
                await sleep(200);
                const over = await p.evaluate(() => { const box = document.getElementById('lc-liens-panel'), r0 = box.getBoundingClientRect(); return [...box.querySelectorAll('*')].filter(el => { const r = el.getBoundingClientRect(); return r.width && (r.right > r0.right + 1 || r.left < r0.left - 1) && !el.closest('[hidden]'); }).map(el => el.className || el.tagName).slice(0, 5).concat(r0.right > window.innerWidth + 1 ? ['panel'] : []); });
                assert.deepEqual(over, [], `${theme || 'clair'} : ${over.join(', ')}`);
                const sw = await p.evaluate(() => { const w = document.getElementById('workspace'); return w.scrollWidth - w.clientWidth; });
                assert.ok(sw <= 1, `pas de défilement de côté (${sw})`);
                if (process.env.LKS_SHOTS) await p.screenshot({path: path.join(process.env.LKS_SHOTS, `lks-390-${theme || 'light'}.png`)});
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = ''; });
            await p.setViewportSize({width: 1440, height: 900});
        });

        await t('mode consultation : le style se voit, rien à régler', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await B.go('maintenance', {maintenanceTab: 'look_theme'}); await sleep(1200);
            assert.equal(await p.$('#lc-liens-panel'), null);
            assert.equal(await p.evaluate(() => !!document.getElementById('lc-liens-style')), true);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('aucune erreur JS', async () => {
            assert.deepEqual(B.errs, []);
            assert.deepEqual(consoleErrs, []);
        });
    } finally { await B.stop(); }
    finish();
})();
