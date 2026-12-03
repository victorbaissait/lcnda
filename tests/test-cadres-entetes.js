#!/usr/bin/env node
/* 🖼 Le ⋯ de l'en-tête de CHAQUE page a une entrée de cadre (assets/js/heritage-cadres-pages.js) :   node tests/test-cadres-entetes.js
 *  1. inventaire dans le code : les fichiers qui dessinent un en-tête de page avec ⋯ (UI.pageHeader, details.ui-ph-more…) ;
 *  2. inventaire des pages de l'app (le catalogue des raccourcis : écrans, listes, Réglages, graphiques, statistiques, outils,
 *     « ＋ Créer… ») et des fiches (personne, enquête, lieu, source, dossier de succession, recueil, panier, fiche) ; chaque page
 *     est ouverte à 1440 px, son ⋯ d'en-tête ouvert : il faut « 🖼 Cadres… » ou « 🖼 Cadres de la page… » ; l'essai échoue sinon ;
 *     ce qui n'a pas pu s'ouvrir (ou n'a pas d'en-tête, ou pas de ⋯) est listé ;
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
            if (!h) return {none: w.querySelector(':scope > * > .tool-strip') ? 'barre d’outils' : 'sans en-tête'};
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
    const audit = {pages: 0, menus: 0, ok: 0, missing: [], noHead: [], noMore: [], failed: [], noMenu: [], windows: [], toolbar: []};
    /** l'outil s'est ouvert dans une fenêtre ou par-dessus la page (pas une page de l'app) */
    const inWindow = () => p.evaluate(() => { if ([...document.querySelectorAll('dialog[open]')].some(d => d.getClientRects().length)) return true;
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
                    const r = await headMenu();
                    audit.pages++;
                    if (r.none === 'sans en-tête') audit.noHead.push(tg);
                    else if (r.none === 'barre d’outils') audit.toolbar.push(tg);
                    else if (r.none) audit.noMore.push(`${tg} (${r.title})`);
                    else if (!r.items) audit.noMenu.push(`${tg} (${r.title})`);
                    else { audit.menus++; if (hasEntry(r.items)) audit.ok++; else audit.missing.push(`${tg} (${r.title}) : ${r.items.slice(0, 6).join(' | ')}`); }
                    break;
                } catch (e) {
                    if (dead(e) && k < 3) { await prepare(); continue; }
                    audit.failed.push(`${tg} : ${String(e.message).split('\n')[0].slice(0, 90)}`); break;
                }
            }
        }
        console.log(`  pages ouvertes : ${audit.pages} / ${targets.length} ; ⋯ d'en-tête ouverts : ${audit.menus}, avec une entrée de cadre : ${audit.ok}`);
        console.log(`  outils ouverts dans une fenêtre (pas une page) : ${audit.windows.length}${audit.windows.length ? ' — ' + audit.windows.join(', ') : ''}`);
        console.log(`  pages à barre d'outils (graphiques, carte, statistiques, lieu : pas d'en-tête ni de ⋯) : ${audit.toolbar.length}${audit.toolbar.length ? ' — ' + audit.toolbar.join(', ') : ''}`);
        console.log(`  sans en-tête de page (une fenêtre, un outil plein écran…) : ${audit.noHead.length}${audit.noHead.length ? ' — ' + audit.noHead.join(', ') : ''}`);
        console.log(`  en-tête sans ⋯ : ${audit.noMore.length}${audit.noMore.length ? ' — ' + audit.noMore.join(', ') : ''}`);
        if (audit.noMenu.length) console.log(`  ⋯ sans menu : ${audit.noMenu.join(', ')}`);
        if (audit.failed.length) console.log(`  pas pu ouvrir : ${audit.failed.join(' ; ')}`);
        if (audit.missing.length) console.log('  sans entrée de cadre :\n    ' + audit.missing.join('\n    '));
        assert.deepStrictEqual(audit.missing, [], '⋯ d’en-tête sans « Cadres… » ni « Cadres de la page… »');
        assert.deepStrictEqual(audit.noMenu, [], '⋯ d’en-tête qui n’ouvre rien');
        assert.deepStrictEqual(audit.noMore, [], 'en-tête de page sans ⋯ (donc sans entrée de cadre)');
        assert.ok(audit.menus >= 200, `${audit.menus} ⋯ d’en-tête seulement`);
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
