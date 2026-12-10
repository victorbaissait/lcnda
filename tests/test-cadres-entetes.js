#!/usr/bin/env node
/* 🖼 Le ⋯ de l'en-tête de CHAQUE page a une entrée de cadre (assets/js/heritage-cadres-pages.js) :   node tests/test-cadres-entetes.js
 *  1. inventaire dans le code : les fichiers qui dessinent un en-tête de page avec ⋯ (UI.pageHeader, details.ui-ph-more…) ;
 *  2. inventaire des pages de l'app (le catalogue des raccourcis : écrans, listes, Réglages, graphiques, statistiques, outils,
 *     « ＋ Créer… ») et des fiches (personne, enquête, lieu, source, dossier de succession, recueil, panier, fiche) ; chaque page
 *     est ouverte à 1440 px, son ⋯ d'en-tête ouvert : il faut « 🖼 Cadres… » ou « 🖼 Cadres de la page… » ; l'essai échoue sinon ;
 *     ce qui n'a pas pu s'ouvrir (ou n'a pas d'en-tête, ou pas de ⋯) est listé ;
 *     une page sans en-tête, seulement une barre d'outils (Graphiques, Carte, Statistiques, lieu, source…) : le ⋯ carré au bout
 *     de la barre (details.ui-ph-more, comme celui des en-têtes), « 🖼 Cadres de la page… » dedans, qui ouvre le panneau,
 *     « Toute la page » cochée ; il faut le ⋯ ET l'entrée ET le panneau sur chacune ;
 *  2 bis. 📊 Graphiques (sablier) : ⋯ de la barre → « 🖼 Cadres de la page… » → « Toute la page » ; 5 px rouge mesurés à l'écran
 *     sur les cadres du graphique, gardés dans « graphiques », ↺ ; à 390 px le ⋯ se voit, au bout de la barre, sans déborder ;
 *  3. ⚖️ un dossier de succession : ⋯ → « 🖼 Cadres de la page… » → le panneau, niveau « Toute la page » coché, les autres
 *     niveaux là ; 5 px rouge sur les cadres de la page, gardé (« toute l'app »), rechargé ; « ↺ Réinitialiser », ↶ remet.
 * Base de tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND).
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');

const root = path.resolve(__dirname, '..');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 14).join('\n  ')); } };
const RED = 'rgb(208, 24, 47)';

(async () => {
    /* ── 1. dans le code ── */
    const code = {files: [], sites: 0};
    await t('inventaire du code : les en-têtes de page avec ⋯', () => {
        const dir = path.join(root, 'assets/js');
        fs.readdirSync(dir).filter(f => f.endsWith('.js')).forEach(f => {
            const s = fs.readFileSync(path.join(dir, f), 'utf8');
            const n = (s.match(/pageHeader\(\{|ui-ph-more|data-ph-more/g) || []).length;
            if (n) { code.files.push(f); code.sites += n; }
        });
        console.log(`  ${code.files.length} fichiers, ${code.sites} endroits (pageHeader, ui-ph-more, data-ph-more)`);
        assert.ok(code.files.includes('app-pages.js') && code.files.length >= 20, code.files.join());
    });

    const {start, sleep} = require('./prendre-depuis-seed.js');
    const boot = async () => { for (let k = 0; ; k++) { try { return await start({viewport: {width: 1440, height: 900}}); } catch (e) { if (k >= 4) throw e; await sleep(2000); } } };
    let B, p;
    const errs = [];
    const dead = e => /closed|crashed|Target|ECONNREFUSED|CONNECTION_REFUSED|disconnected/.test(String(e && e.message || e));
    /** une base prête : tous les onglets montrés, une fiche de chaque sorte (dossier, recueil, panier, fiche) */
    let REC = {};
    const prepare = async () => { for (let k = 0; ; k++) { try { return await prepare1(); } catch (e) { if (!dead(e) || k >= 4) throw e; await sleep(1500); } } };
    const prepare1 = async () => {
        try { await B?.stop?.(); } catch (_) {}
        B = await boot(); p = B.page; p.setDefaultTimeout(12000);
        p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss().catch(() => {}));
        await p.evaluate(async () => {
            const E = window.LCNDA_EXT, A = window.LCNDA_APP;
            try { (E.tabsPlus?.catalog() || []).forEach(x => { try { E.tabsPlus.setShown(x.k, true); } catch (_) {} }); } catch (_) {}
            const post = (a, b) => A.api(a, {}, {method: 'POST', body: b}).then(r => r?.result ?? r).catch(e => ({error: String(e)}));
            await post('successoral_write', {op: 'save', deceased_id: 1, opened_at: '2026-04-02'});
            await post('save_recueil', {title: 'Registre paroissial de Treignac'});
            await post('cx_write', {op: 'folder_new', name: 'Famille MAZAUD', basket_name: 'Cadastre'});
            await post('save_topic_sheet', {title: 'Le métier de sabotier', blocks: [{type: 'text', title: 'Partie 1', text: 'Texte'}]});
        });
        const q = sql => { const r = spawnSync('php', ['-r', `$p=new PDO('sqlite:'.$argv[1]);foreach(explode(';',$argv[2]) as $s){try{echo (int)$p->query($s)->fetchColumn();}catch(Throwable $e){echo 0;}echo ',';}`, path.join(B.tmp, 'genealogy.sqlite'), sql], {encoding: 'utf8'}); return (r.stdout || '').split(',').map(Number); };
        const [place, source, sucCase, recueil, sheet] = q('SELECT MIN(id) FROM places;SELECT MIN(id) FROM sources;SELECT MIN(id) FROM succ_cases;SELECT MIN(id) FROM recueils;SELECT MIN(id) FROM topic_sheets');
        REC = {place, source, sucCase, recueil, sheet};
    };
    const closeAll = () => p.evaluate(() => { window.LCNDA_EXT.cadres?.close(); document.querySelectorAll('.ui-actmenu').forEach(x => x.remove());
        document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; try { d.close(); } catch (_) {} });
        document.querySelectorAll('#workspace details[open]').forEach(d => d.removeAttribute('open')); });
    /** ouvre une page de l'inventaire */
    const openT = tg => p.evaluate(async ([tg, R]) => {
        const A = window.LCNDA_APP, E = window.LCNDA_EXT, st = A.state, [ty, v] = [tg.split(':')[0], tg.slice(tg.indexOf(':') + 1)];
        if (ty === 'fiche') {
            if (v === 'personne') { st.currentPersonId = 1; await A.setModule('personnes'); await A.selectPerson(1, false); return; }
            if (v === 'enquete') { Object.assign(st, {enquetesTab: 'enquetes', currentInvestigationId: 1, investigationFolderId: 0}); await A.setModule('enquetes'); return; }
            if (v === 'lieu') return E.shortcuts.openTarget(`place:${R.place}`);
            if (v === 'source') return E.shortcuts.openTarget(`source:${R.source}`);
            if (v === 'dossier') { await A.setModule('successoral'); await new Promise(r => setTimeout(r, 600)); return E.successoral?.openCase?.(R.sucCase); }
            if (v === 'recueil') return E.openRecueil?.(R.recueil);
            if (v === 'panier') return A.setModule('paniers');
            if (v === 'fiche') { st.ficheId = R.sheet; return A.setModule('fiches'); }
        }
        return E.shortcuts.openTarget(tg);
    }, [tg, REC]);
    const MORE = /^(⋯|…|•••|⋮)$/;
    /** le ⋯ de l'en-tête de la page ouverte → les lignes de son menu */
    const headMenu = async () => {
        const info = await p.evaluate(MS => {
            const rx = new RegExp(MS), w = document.getElementById('workspace');
            document.querySelectorAll('[data-hd-audit]').forEach(x => delete x.dataset.hdAudit);
            const h = [...w.querySelectorAll('.page-header, .person-hero')].find(x => !x.closest('dialog') && x.getClientRects().length); // (la fiche d'une personne : son bandeau du haut)
            if (!h) { // une page à barre d'outils : son ⋯ au bout de la barre
                const ts = w.querySelector(':scope > * > .tool-strip'); if (!ts) return {none: 'sans en-tête'};
                const title = (ts.querySelector('strong, .eyebrow')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
                const b = [...ts.querySelectorAll('details.ui-ph-more > summary')].find(x => rx.test(x.textContent.trim()) && x.getClientRects().length);
                if (!b) return {none: 'barre d’outils sans ⋯', title, strip: true};
                const last = b.parentElement.parentElement === ts && ts.lastElementChild === b.parentElement;
                b.dataset.hdAudit = '1'; return {title, strip: true, last};
            }
            const title = (h.querySelector('h1, h2')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
            const b = [...h.querySelectorAll('details.ui-ph-more > summary, button, summary')].find(x => rx.test(x.textContent.trim()) && x.getClientRects().length);
            if (!b) return {none: 'en-tête sans ⋯', title};
            b.dataset.hdAudit = '1'; return {title};
        }, MORE.source);
        if (info.none) return info;
        await p.click('[data-hd-audit]'); await sleep(250);
        const items = await p.evaluate(() => {
            const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getClientRects().length).pop();
            if (m) return [...m.querySelectorAll('.ui-actmenu-i')].map(x => x.textContent.replace(/\s+/g, ' ').trim());
            const d = document.querySelector('[data-hd-audit]')?.closest('details');
            return d?.open ? [...d.querySelectorAll('.ui-ph-menu button, .ui-ph-menu a, [role=menu] button')].map(x => x.textContent.replace(/\s+/g, ' ').trim()) : null;
        });
        return {...info, items};
    };
    const hasEntry = items => items.some(x => /🖼|🖌/.test(x) && /Cadre/i.test(x)); // (« 🖼 Cadres… », « 🖼 Cadres de la page… », ou le 🖌 de l'écran : « Cadre de tous les widgets… »)

    /* ── 2. toutes les pages ── */
    const audit = {pages: 0, menus: 0, ok: 0, missing: [], noHead: [], noMore: [], failed: [], noMenu: [], windows: [], toolbar: [], tbNotLast: [], tbEditor: []};
    /** « 🖼 Cadres de la page… » du ⋯ ouvert : le panneau, « Toute la page » cochée (sinon : ce qui manque) */
    const openEditor = async () => {
        await p.locator('.ui-actmenu .ui-actmenu-i', {hasText: 'Cadres de la page…'}).last().click();
        try { await p.waitForSelector('.cadre-pop [data-cadres-lvl="page"]:checked', {timeout: 6000}); } catch (_) { return await p.$('.cadre-pop') ? 'panneau sans « Toute la page » cochée' : 'pas de panneau'; }
        const lv = await p.$$eval('.cadre-pop [data-cadres-lvl]', rs => rs.map(x => x.value));
        await p.evaluate(() => window.LCNDA_EXT.cadres?.close()); await p.waitForSelector('.cadre-pop', {state: 'detached', timeout: 4000}).catch(() => {});
        return lv.includes('app') ? '' : `niveaux : ${lv.join()}`;
    };
    /** l'outil s'est ouvert dans une fenêtre ou par-dessus la page (pas une page de l'app) */
    const inWindow = () => p.evaluate(() => { if ([...document.querySelectorAll('dialog[open]')].some(d => d.getClientRects().length)) return true;
        if ([...document.querySelectorAll('.cm-win')].some(w => !w.hidden && w.getClientRects().length)) return true; // une fenêtre flottante (🧮 calculette) : posée sur un côté, pas forcément au milieu
        const el = document.elementFromPoint(innerWidth * 0.6, innerHeight * 0.55); return !!el && !el.closest('#workspace, #sidebar, .sidebar, nav, .app-header, header, .toast, #toast-region'); });
    await t('chaque ⋯ d’en-tête de chaque page (onglets, listes, Réglages, graphiques, statistiques, outils, fiches) a une entrée de cadre', async () => {
        await prepare();
        const cat = await p.evaluate(() => window.LCNDA_EXT.shortcuts.catalog().map(x => x.target).filter(x => /^(module|list|maint|graph|stat|tool|create):/.test(x)));
        const targets = [...new Set(cat), ...['personne', 'enquete', 'lieu', 'source', 'dossier', 'recueil', 'panier', 'fiche'].map(x => 'fiche:' + x)];
        console.log(`  ${targets.length} pages à ouvrir : ` + Object.entries(targets.reduce((o, x) => { const k = x.split(':')[0]; o[k] = (o[k] || 0) + 1; return o; }, {})).map(([k, n]) => `${k} ${n}`).join(', '));
        for (let i = 0; i < targets.length; i++) {
            const tg = targets[i];
            for (let k = 0; ; k++) {
                try {
                    await closeAll();
                    await Promise.race([openT(tg), sleep(8000)]); await sleep(tg.startsWith('fiche:') ? 1400 : 550);
                    if (/^(tool|create):/.test(tg) && await inWindow()) { audit.windows.push(tg); await closeAll().catch(() => {}); await p.keyboard.press('Escape').catch(() => {}); break; }
                    await closeAll().catch(() => {});
                    let r = await headMenu();
                    if (/sans ⋯/.test(r.none || '')) { await sleep(1500); r = await headMenu(); } // (machine chargée : l'en-tête range ses boutons dans ⋯ un peu plus tard ; on regarde une 2e fois, pas plus)
                    audit.pages++;
                    if (r.none === 'sans en-tête') audit.noHead.push(tg);
                    else if (r.none) audit.noMore.push(`${tg} (${r.none} : ${r.title})`);
                    else if (!r.items) audit.noMenu.push(`${tg} (${r.title})`);
                    else { audit.menus++; if (hasEntry(r.items)) audit.ok++; else audit.missing.push(`${tg} (${r.title}) : ${r.items.slice(0, 6).join(' | ')}`); }
                    if (r.strip && !r.none) { // la barre d'outils : le ⋯ au bout, l'entrée exacte, et elle ouvre le panneau
                        audit.toolbar.push(tg);
                        if (!r.last) audit.tbNotLast.push(tg);
                        if (r.items && !r.items.some(x => /🖼\s*Cadres de la page…/.test(x))) audit.missing.push(`${tg} (barre : ${r.title}) : ${r.items.join(' | ')}`);
                        else if (r.items) { const bad = await openEditor(); if (bad) audit.tbEditor.push(`${tg} : ${bad}`); }
                    }
                    break;
                } catch (e) {
                    if (dead(e) && k < 3) { await prepare(); continue; }
                    audit.failed.push(`${tg} : ${String(e.message).split('\n')[0].slice(0, 90)}`); break;
                }
            }
        }
        console.log(`  pages ouvertes : ${audit.pages} / ${targets.length} ; ⋯ d'en-tête ouverts : ${audit.menus}, avec une entrée de cadre : ${audit.ok}`);
        console.log(`  outils ouverts dans une fenêtre (pas une page) : ${audit.windows.length}${audit.windows.length ? ' — ' + audit.windows.join(', ') : ''}`);
        console.log(`  pages à barre d'outils (graphiques, carte, statistiques, lieu… : le ⋯ au bout de la barre) : ${audit.toolbar.length}${audit.toolbar.length ? ' — ' + audit.toolbar.join(', ') : ''}`);
        if (audit.tbNotLast.length) console.log(`  ⋯ pas au bout de la barre : ${audit.tbNotLast.join(', ')}`);
        if (audit.tbEditor.length) console.log(`  « Cadres de la page… » de la barre qui n'ouvre pas le panneau : ${audit.tbEditor.join(' ; ')}`);
        console.log(`  sans en-tête de page (une fenêtre, un outil plein écran…) : ${audit.noHead.length}${audit.noHead.length ? ' — ' + audit.noHead.join(', ') : ''}`);
        console.log(`  en-tête sans ⋯ : ${audit.noMore.length}${audit.noMore.length ? ' — ' + audit.noMore.join(', ') : ''}`);
        if (audit.noMenu.length) console.log(`  ⋯ sans menu : ${audit.noMenu.join(', ')}`);
        if (audit.failed.length) console.log(`  pas pu ouvrir : ${audit.failed.join(' ; ')}`);
        if (audit.missing.length) console.log('  sans entrée de cadre :\n    ' + audit.missing.join('\n    '));
        assert.deepStrictEqual(audit.missing, [], '⋯ d’en-tête sans « Cadres… » ni « Cadres de la page… »');
        assert.deepStrictEqual(audit.noMenu, [], '⋯ d’en-tête qui n’ouvre rien');
        assert.deepStrictEqual(audit.noMore, [], 'en-tête de page (ou barre d’outils) sans ⋯ (donc sans entrée de cadre)');
        assert.deepStrictEqual(audit.tbNotLast, [], '⋯ de la barre d’outils pas tout à droite');
        assert.deepStrictEqual(audit.tbEditor, [], '« Cadres de la page… » de la barre d’outils sans le panneau « Toute la page »');
        assert.ok(audit.toolbar.length >= 20, `${audit.toolbar.length} pages à barre d’outils seulement`);
        assert.ok(audit.menus >= 200, `${audit.menus} ⋯ d’en-tête seulement`);
    });

    /* ── 2 bis. 📊 Graphiques : le ⋯ de la barre d'outils, « Toute la page » ── */
    await t('📊 Graphiques (sablier) : ⋯ de la barre → « 🖼 Cadres de la page… » → « Toute la page » ; 5 px rouge mesurés à l’écran ; à 390 px le ⋯ se voit', async () => {
        for (let k = 0; ; k++) {
            try {
                if (!p || p.isClosed()) await prepare();
                await p.evaluate(() => localStorage.removeItem('genealogie-cadres-pages'));
                await closeAll(); await openT('graph:hourglass'); await p.waitForSelector('#workspace .graph-layout > .tool-strip > details.cadres-tb-more > summary', {timeout: 15000}); await sleep(900);
                // le même bouton que le ⋯ des en-têtes : ses classes, carré, tout à droite de la barre
                const b = await p.$eval('#workspace .graph-layout > .tool-strip > details.cadres-tb-more', d => { const s = d.querySelector(':scope > summary'), r = s.getBoundingClientRect(), sr = d.parentElement.getBoundingClientRect();
                    return {cls: d.className, scls: s.className, txt: s.textContent.trim(), w: r.width, h: r.height, last: d.parentElement.lastElementChild === d, right: sr.right - r.right}; });
                assert.ok(/\bui-ph-more\b/.test(b.cls) && /\bbutton\b/.test(b.scls) && /\bsecondary\b/.test(b.scls) && /\bui-ph-more-btn\b/.test(b.scls), JSON.stringify(b));
                assert.strictEqual(b.txt, '⋯'); assert.ok(b.last && b.right < 40, JSON.stringify(b));
                assert.ok(b.h >= 32 && b.w >= 32 && b.w <= 60, `taille du ⋯ : ${b.w}×${b.h}`);
                const r = await headMenu(); assert.ok(r.strip && r.items, JSON.stringify(r));
                assert.deepStrictEqual(r.items.filter(x => /Cadre/.test(x)).map(x => x.replace(/\s+/g, '')), ['🖼Cadresdelapage…'], r.items.join(' | '));
                await p.locator('.ui-actmenu-i', {hasText: 'Cadres de la page…'}).click();
                await p.waitForSelector('.cadre-pop [data-cadres-lvl="page"]:checked', {timeout: 8000});
                assert.match(await p.$eval('.cadre-pop .cadres-lvl-row.is-on', el => el.textContent), /tous les cadres de cette page/);
                const num = async (x, v) => { await p.fill(`.cadre-pop [data-cadre-num="${x}"]`, String(v)); await p.$eval(`.cadre-pop [data-cadre-num="${x}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true}))); };
                await num('bw', 5); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="rouge"]');
                await p.click('.cadre-pop .cadre-foot [data-cadre-close]'); await p.waitForSelector('.cadre-pop', {state: 'detached'}); await sleep(600);
                // mesuré à l'écran : des cadres du graphique (pas le ⋯ ni son menu) ont un trait rouge de 5 px, visible
                const m = await p.evaluate(c => [...document.querySelectorAll('#workspace [data-cadre-fr]')].filter(el => { const cs = getComputedStyle(el), r = el.getBoundingClientRect();
                    return cs.borderTopColor === c && Math.round(parseFloat(cs.borderTopWidth)) === 5 && r.width > 20 && r.height > 20 && r.bottom > 0 && r.top < innerHeight; })
                    .map(el => ({tb: !!el.closest('[data-cadres-tb], .tool-strip'), w: Math.round(el.getBoundingClientRect().width)})), RED);
                assert.ok(m.length >= 1, 'aucun cadre rouge de 5 px à l’écran');
                assert.deepStrictEqual(m.filter(x => x.tb), [], 'la barre d’outils ou le ⋯ pris pour un cadre');
                const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages') || '{}'));
                assert.deepStrictEqual(kept.graphiques?.all, {bw: 5, bc: 'rouge'}, JSON.stringify(kept));
                // ↺ « Réinitialiser » « Toute la page » : plus de rouge
                await headMenu(); await p.locator('.ui-actmenu-i', {hasText: 'Cadres de la page…'}).click();
                await p.click('.cadre-pop [data-cadres-lvl-reset="page"]'); await sleep(700);
                await p.click('.cadre-pop .cadre-foot [data-cadre-close]').catch(() => {}); await sleep(300);
                assert.strictEqual(await p.evaluate(c => [...document.querySelectorAll('#workspace [data-cadre-fr]')].filter(el => getComputedStyle(el).borderTopColor === c).length, RED), 0, '↺ : plus de rouge');
                // 390 px : le ⋯ se voit (rien par-dessus), dans l'écran, et la page ne déborde pas
                await p.setViewportSize({width: 390, height: 844}); await sleep(700);
                const sm = await p.evaluate(() => { const s = document.querySelector('#workspace .tool-strip > details.cadres-tb-more > summary'); if (!s) return null; const r = s.getBoundingClientRect();
                    const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return {left: r.left, right: r.right, hit: !!el && s.contains(el), docW: document.documentElement.scrollWidth}; });
                await p.setViewportSize({width: 1440, height: 900}); await sleep(300);
                assert.ok(sm && sm.hit && sm.left >= 0 && sm.right <= 390 && sm.docW <= 390, JSON.stringify(sm));
                await p.evaluate(() => localStorage.removeItem('genealogie-cadres-pages'));
                break;
            } catch (e) { if (dead(e) && k < 3) { await prepare(); continue; } throw e; }
        }
    });

    /* ── 3. « 🖼 Cadres de la page… » d'un dossier de succession ── */
    await t('⚖️ dossier de succession : ⋯ → « 🖼 Cadres de la page… » → « Toute la page » ; rouge partout, gardé, rechargé ; ↺ Réinitialiser, ↶', async () => {
        for (let k = 0; ; k++) {
            try {
                if (!p || p.isClosed()) await prepare();
                await p.evaluate(() => localStorage.removeItem('genealogie-cadres-pages'));
                const openCase = async () => { await closeAll(); await openT('fiche:dossier'); await p.waitForSelector('#workspace [data-succ-case] .page-header', {timeout: 20000}); await sleep(800); };
                await openCase();
                const r = await headMenu(); assert.ok(r.items, JSON.stringify(r));
                assert.ok(r.items.some(x => /Organiser les onglets/.test(x)), r.items.join(' | '));
                assert.ok(r.items.some(x => /🖼\s*Cadres de la page…/.test(x)), r.items.join(' | '));
                await p.locator('.ui-actmenu-i', {hasText: 'Cadres de la page…'}).click();
                await p.waitForSelector('.cadre-pop [data-cadres-lvl="page"]:checked', {timeout: 8000});
                const lv = await p.$$eval('.cadre-pop [data-cadres-lvl]', rs => rs.map(x => x.value));
                assert.ok(lv.includes('here') && lv.includes('page') && lv.includes('app'), lv.join());
                assert.match(await p.$eval('.cadre-pop .cadres-lvl-row.is-on', el => el.textContent), /tous les cadres de cette page/);
                const ls0 = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(x => [x, localStorage.getItem(x)])));
                const num = async (x, v) => { await p.fill(`.cadre-pop [data-cadre-num="${x}"]`, String(v)); await p.$eval(`.cadre-pop [data-cadre-num="${x}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true}))); };
                await num('bw', 5); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="rouge"]');
                await p.click('.cadre-pop .cadre-foot [data-cadre-close]'); await p.waitForSelector('.cadre-pop', {state: 'detached'}); await sleep(500);
                const reds = () => p.evaluate(c => [...document.querySelectorAll('#workspace [data-cadre-fr]')].filter(el => getComputedStyle(el).borderTopColor === c).length, RED);
                const n1 = await reds(); assert.ok(n1 >= 2, `cadres rouges : ${n1}`);
                const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-pages') || '{}'));
                assert.deepStrictEqual(kept.successoral?.all, {bw: 5, bc: 'rouge'}, JSON.stringify(kept));
                const ls1 = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(x => [x, localStorage.getItem(x)])));
                const changed = Object.keys({...ls0, ...ls1}).filter(x => ls0[x] !== ls1[x] && /cadr/.test(x));
                assert.ok(changed.includes('genealogie-cadres-pages'), changed.join());
                assert.deepStrictEqual(await p.evaluate(ks => ks.filter(x => !window.LCNDA_EXT.settingsRegistry?.isAllKey(x)), changed), [], 'clés hors de « toute l’app »');
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.cadresPages && window.LCNDA_EXT?.successoral, null, {timeout: 60000});
                await openCase(); await sleep(1200);
                assert.ok(await reds() >= 2, 'après rechargement');
                await headMenu(); await p.locator('.ui-actmenu-i', {hasText: 'Cadres de la page…'}).click();
                await p.waitForSelector('.cadre-pop [data-cadres-lvl-reset="page"]', {timeout: 8000});
                await p.click('.cadre-pop [data-cadres-lvl-reset="page"]'); await sleep(700);
                assert.strictEqual(await reds(), 0, '↺ Réinitialiser : plus de rouge');
                await p.click('.cadre-pop .cadre-foot [data-cadre-close]').catch(() => {}); await sleep(300);
                const u = p.locator('.toast.undo .ui-toast-btn').last(); await u.waitFor({timeout: 8000}); await u.click(); await sleep(900);
                assert.ok(await reds() >= 2, '↶ Annuler : de nouveau rouge');
                await p.evaluate(() => localStorage.removeItem('genealogie-cadres-pages'));
                break;
            } catch (e) { if (dead(e) && k < 3) { await prepare(); continue; } throw e; }
        }
    });
    await t('mode consultation : pas de « Cadres de la page… »', async () => {
        for (let k = 0; ; k++) {
            try {
                if (!p || p.isClosed()) await prepare();
                await closeAll(); await openT('fiche:dossier'); await p.waitForSelector('#workspace [data-succ-case] .page-header', {timeout: 20000}); await sleep(600);
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                const r = await headMenu();
                await p.evaluate(() => document.body.classList.remove('is-kiosk'));
                assert.ok(!r.items || !r.items.some(x => /Cadres/.test(x)), (r.items || []).join(' | '));
                // la barre d'outils (Graphiques) : pas de ⋯ en consultation, il revient ensuite
                await closeAll(); await openT('graph:hourglass'); await p.waitForSelector('#workspace .graph-layout > .tool-strip [data-cadres-tb]', {timeout: 15000});
                await p.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.cadresPages.paint(); });
                const inKiosk = await p.evaluate(() => [...document.querySelectorAll('#workspace .tool-strip [data-cadres-tb], #workspace .tool-strip [data-cadres-page]')].filter(x => x.getClientRects().length).length);
                await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_EXT.cadresPages.paint(); });
                assert.strictEqual(inKiosk, 0, '⋯ de la barre d’outils en consultation');
                assert.ok(await p.$('#workspace .tool-strip [data-cadres-tb]'), 'le ⋯ revient hors consultation');
                break;
            } catch (e) { if (dead(e) && k < 3) { await prepare(); continue; } throw e; }
        }
    });
    const mine = errs.filter(m => /cadres-pages|heritage-cadres/.test(m));
    await t('aucune erreur JavaScript des cadres', () => { assert.deepStrictEqual(mine, []); });
    if (errs.length) console.log(`  (${errs.length} erreur(s) JavaScript d’autres écrans pendant l’inventaire : ${[...new Set(errs)].slice(0, 5).map(x => x.slice(0, 80)).join(' ; ')})`);
    try { await B?.stop?.(); } catch (_) {}
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
