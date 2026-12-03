#!/usr/bin/env node
/* 🖼 Les cadres suivent VRAIMENT la règle (assets/js/heritage-cadres-pages.js) :   node tests/test-cadres-appliques.js
 * On mesure avec getComputedStyle, pas l'aperçu.
 *  1. ✨ Trésors, « Toute la page », 8 px avec le style « Par défaut » : chaque carte trésor a 8 px (le bogue signalé) ;
 *  2. la matrice, sur quelques pages (Trésors, Paniers, un dossier de succession, la fiche d'une personne, une liste, une page
 *     des Réglages) : chaque réglage seul (épaisseur, couleur, coins, ombre, tirets, espace dedans, espace autour), les autres
 *     « Par défaut » × chaque portée (« Seulement ici », « Ce bloc partout », « Toute la page », « Tous les cadres de l'app ») ;
 *  2 bis. Paniers, Documents, Graphiques : le trait séparateur des panneaux côte à côte touche le cadre ; rien ne colle ailleurs ;
 *  3. toutes les pages qui ont « 🖼 Cadres… » : le réglage complet (8 px, rouge, coins 14 px, tirets, ombre) × les 4 portées.
 * Un cadre visible qui ne change pas fait échouer l'essai (la page, la portée, le réglage, le cadre).
 * Base de tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND).
 */
'use strict';
const assert = require('assert');
const path = require('path');
const {spawnSync} = require('child_process');

let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 30).join('\n  ')); } };

const SH = [{x: 0, y: 4, b: 9, s: 0, c: 'rouge', o: 50}];
const PROPS = [['épaisseur', {bw: 8}], ['couleur', {bc: 'rouge'}], ['coins', {br: 14}], ['ombre', {sh: SH}], ['tirets', {bs: 'dashed'}], ['espace dedans', {pd: 11}], ['espace autour', {mg: 18}], ['côté du haut seul', {sides: {t: {w: 6, c: 'rouge'}}}], ['côté gauche seul', {sides: {l: {w: 6}}}]];
const FULL = {bw: 8, bc: 'rouge', br: 14, bs: 'dashed', sh: SH};
const SCOPES = ['here', 'type', 'page', 'app'];
const SCOPE_FR = {here: 'Seulement ici', type: 'Ce bloc partout', page: 'Toute la page', app: 'Tous les cadres de l’app'};

(async () => {
    const {start, sleep} = require('./prendre-depuis-seed.js');
    const boot = async () => { for (let k = 0; ; k++) { try { return await start({viewport: {width: 1440, height: 900}}); } catch (e) { if (k >= 4) throw e; await sleep(2000); } } };
    let B, p, REC = {};
    const errs = [];
    const dead = e => /closed|crashed|Target|ECONNREFUSED|CONNECTION_REFUSED|disconnected/.test(String(e && e.message || e));
    const prepare1 = async () => {
        try { await B?.stop?.(); } catch (_) {}
        B = await boot(); p = B.page; p.setDefaultTimeout(12000);
        p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss().catch(() => {}));
        await p.addStyleTag({content: '*, *::before, *::after { transition: none !important; animation: none !important; }'}); // (une couleur mesurée pendant sa transition serait à mi-chemin)
        await p.evaluate(async () => {
            const E = window.LCNDA_EXT, A = window.LCNDA_APP;
            try { (E.tabsPlus?.catalog() || []).forEach(x => { try { E.tabsPlus.setShown(x.k, true); } catch (_) {} }); } catch (_) {}
            const post = (a, b) => A.api(a, {}, {method: 'POST', body: b}).then(r => r?.result ?? r).catch(e => ({error: String(e)}));
            await post('successoral_write', {op: 'save', deceased_id: 1, opened_at: '2026-04-02'});
            await post('cx_write', {op: 'folder_new', name: 'Famille MAZAUD', basket_name: 'Cadastre'});
            try { localStorage.removeItem('genealogie-cadres-pages'); localStorage.removeItem('genealogie-cadres-app'); } catch (_) {}
        });
        const r = spawnSync('php', ['-r', `$p=new PDO('sqlite:'.$argv[1]);echo (int)$p->query('SELECT MIN(id) FROM succ_cases')->fetchColumn();`, path.join(B.tmp, 'genealogy.sqlite')], {encoding: 'utf8'});
        REC = {sucCase: Number(r.stdout) || 1};
    };
    const prepare = async () => { for (let k = 0; ; k++) { try { return await prepare1(); } catch (e) { if (!dead(e) || k >= 4) throw e; await sleep(1500); } } };
    const closeAll = () => p.evaluate(() => { window.LCNDA_EXT.cadres?.close(); document.querySelectorAll('.ui-actmenu').forEach(x => x.remove());
        document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; try { d.close(); } catch (_) {} }); });
    const openT = tg => p.evaluate(async ([tg, R]) => {
        const A = window.LCNDA_APP, E = window.LCNDA_EXT, st = A.state;
        if (tg === 'fiche:personne') { st.currentPersonId = 1; await A.setModule('personnes'); await A.selectPerson(1, false); return; }
        if (tg === 'fiche:dossier') { await A.setModule('successoral'); await new Promise(r => setTimeout(r, 600)); return E.successoral?.openCase?.(R.sucCase); }
        return E.shortcuts.openTarget(tg);
    }, [tg, REC]);
    /** dans la page : chaque style × chaque portée, posé pour de vrai puis mesuré ; renvoie {frames, checked, bad: [...]} */
    const measure = (styles, scopes) => p.evaluate(async ([styles, scopes]) => {
        const E = window.LCNDA_EXT, cp = E.cadresPages, K = E.cadres, A = window.LCNDA_APP, w = document.getElementById('workspace');
        const RED = 'rgb(208, 24, 47)'; // (« rouge » de la palette)
        const tick = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const LS = ['genealogie-cadres-pages', 'genealogie-cadres-app'], save = LS.map(k => localStorage.getItem(k));
        const restore = () => { LS.forEach((k, i) => { if (save[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, save[i]); }); A.applyDesign?.(); cp.paint(); };
        cp.markFrames(w, true); cp.paint(); await tick();
        const vis = el => { const r = el.getBoundingClientRect(); return r.width >= 24 && r.height >= 14 && r.top < innerHeight * 2.5 && r.bottom > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.page-header, dialog, [hidden]'); };
        const foreign = el => el.classList.contains('has-cadre') && !el.dataset.cadrePg; // (réglé par le 🖌 de son écran : il passe devant)
        const frames = [...w.querySelectorAll('[data-cadre-fr]')].filter(el => vis(el) && !foreign(el)).slice(0, 60);
        if (!frames.length) return {frames: 0, checked: 0, bad: []};
        const t0 = frames.map(el => cp.targetOf(el)).find(x => x && x.k);
        const desc = el => `${el.tagName.toLowerCase()}.${[...el.classList].filter(c => !/^(has-|cadre-)/.test(c)).slice(0, 2).join('.')}`;
        const px = v => Math.round(parseFloat(v) * 2) / 2;
        // le rendu, pas seulement la règle : la place du cadre (espace autour), le trait dessiné (clientTop / clientLeft)
        const rectOf = el => { const r = el.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; };
        const ok = (el, st, r0) => { const cs = getComputedStyle(el), why = [];
            if ('bw' in st && Math.abs(el.clientTop - st.bw) > 0.6 && cs.display !== 'inline') why.push(`trait dessiné ${el.clientTop}px`);
            if ('mg' in st && r0) { const r = rectOf(el); if (Math.abs(r.x - r0.x) < 1 && Math.abs(r.y - r0.y) < 1 && Math.abs(r.w - r0.w) < 1 && Math.abs(r.h - r0.h) < 1 && px(cs.marginTop) !== 0) why.push('espace autour : le cadre n’a pas bougé'); }
            if (st.sides?.t && px(cs.borderTopWidth) !== st.sides.t.w) why.push(`haut ${cs.borderTopWidth}`);
            if (st.sides?.t?.c && cs.borderTopColor !== RED) why.push(`haut ${cs.borderTopColor}`);
            if (st.sides?.l && (px(cs.borderLeftWidth) !== st.sides.l.w || el.clientLeft !== st.sides.l.w)) why.push(`gauche ${cs.borderLeftWidth} / ${el.clientLeft}`);
            if ('bw' in st && px(cs.borderTopWidth) !== st.bw) why.push(`trait ${cs.borderTopWidth}`);
            if (st.bc && cs.borderTopColor !== RED) why.push(`couleur ${cs.borderTopColor}`);
            if ('br' in st && px(cs.borderTopLeftRadius) !== st.br) why.push(`coins ${cs.borderTopLeftRadius}`);
            if (st.bs && cs.borderTopStyle !== st.bs) why.push(`style ${cs.borderTopStyle}`);
            if (st.sh && !/9px/.test(cs.boxShadow)) why.push(`ombre ${cs.boxShadow.slice(0, 40)}`);
            if ('pd' in st && px(cs.paddingTop) !== st.pd) why.push(`dedans ${cs.paddingTop}`);
            if ('mg' in st && px(cs.marginTop) !== st.mg) why.push(`autour ${cs.marginTop}`);
            return why; };
        const out = {frames: frames.length, checked: 0, bad: [], skipped: []};
        for (const sc of scopes) for (const [nm, st] of styles) {
            if ((sc === 'here' || sc === 'type') && !t0) { out.skipped.push(`${sc} (aucun cadre avec une clé)`); continue; }
            if (sc === 'type' && !t0.ty) { out.skipped.push('type (pas de genre)'); continue; }
            if (sc === 'app' && st.sides) continue; // (« Cadres de l'app » n'a pas de côté à part : le panneau ne le propose pas)
            const before = new Map([...frames, ...(t0 ? [t0.el] : [])].map(el => [el, rectOf(el)]));
            const tab = cp.read();
            if (sc === 'here') { tab[t0.id] = {...(tab[t0.id] || {}), [t0.k]: st}; cp.write(tab); }
            else if (sc === 'type') { tab._blocs = {...(tab._blocs || {}), [t0.ty]: st}; cp.write(tab); }
            else if (sc === 'page') { tab[t0?.id || cp.pageId()] = {...(tab[t0?.id || cp.pageId()] || {}), all: st}; cp.write(tab); }
            else { K.app.write({all: st}); A.applyDesign?.(); }
            cp.paint(); await tick();
            const want = sc === 'here' ? [t0.el] : sc === 'type' ? cp.locateType(w, t0.ty).filter(vis) : frames;
            let miss = want.filter(el => { out.checked++; return ok(el, st, before.get(el)).length; });
            if (miss.length) { await new Promise(r => setTimeout(r, 450)); await tick(); miss = miss.filter(el => el.isConnected && ok(el, st, before.get(el)).length); } // (un écran qui se redessine : le dessin suivant reprend le style)
            miss.forEach(el => out.bad.push(`${sc} · ${nm} · ${desc(el)} : ${ok(el, st, before.get(el)).join(', ')}`));
            restore(); await tick();
        }
        restore();
        return out;
    }, [styles, scopes]);
    const once = async (tg, styles, scopes) => {
        for (let k = 0; ; k++) {
            try {
                if (!p || p.isClosed()) await prepare();
                await closeAll(); await Promise.race([openT(tg), sleep(8000)]); await sleep(tg.startsWith('fiche:') ? 1500 : 700);
                if (tg === 'fiche:dossier') await p.waitForSelector('#workspace [data-succ-case] .page-header', {timeout: 20000});
                await closeAll();
                const has = await p.evaluate(() => { const w = document.getElementById('workspace'); const h = [...w.querySelectorAll('.page-header, .person-hero')].find(x => !x.closest('dialog')); return !!h && (!!h.querySelector('[data-cadres-page]') || [...h.querySelectorAll('button, summary, a')].some(b => /🖼|🖌/.test(b.textContent) && /Cadre/i.test(b.textContent))) || !!w.querySelector('.person-page'); });
                if (!has) return null;
                return await measure(styles, scopes);
            } catch (e) { if (dead(e) && k < 3) { await prepare(); continue; } throw e; }
        }
    };

    const ONLY = process.env.APPLIQUES_ONLY || ''; // (matrice, panneaux, pages : une partie seulement)
    const want = k => !ONLY || ONLY.split(',').includes(k);
    await prepare();
    /* ── 1. le bogue signalé ── */
    await t('✨ Trésors : « Toute la page », 8 px avec le style « Par défaut » → chaque carte trésor a 8 px (mesuré)', async () => {
        for (let k = 0; ; k++) {
            try {
                await closeAll(); await openT('module:tresors'); await p.waitForSelector('#workspace .h-tr-card', {timeout: 20000}); await sleep(800);
                const r = await p.evaluate(async () => {
                    const cp = window.LCNDA_EXT.cadresPages, tab = cp.read(); tab[cp.pageId()] = {all: {bw: 8}}; cp.write(tab); cp.paint();
                    await new Promise(r => setTimeout(r, 300));
                    const cards = [...document.querySelectorAll('#workspace .h-tr-card')].filter(el => el.getClientRects().length);
                    const ws = cards.map(el => getComputedStyle(el).borderTopWidth);
                    localStorage.removeItem('genealogie-cadres-pages'); cp.paint();
                    return ws;
                });
                assert.ok(r.length >= 2, 'cartes : ' + r.length);
                assert.deepStrictEqual([...new Set(r)], ['8px']);
                break;
            } catch (e) { if (dead(e) && k < 3) { await prepare(); continue; } throw e; }
        }
    });
    /* ── 2. la matrice : chaque réglage seul × chaque portée ── */
    const MATRIX = ['module:tresors', 'module:paniers', 'fiche:dossier', 'fiche:personne', 'list:places', 'maint:design'];
    const sum = {pages: 0, frames: 0, checked: 0};
    if (want('matrice')) await t(`matrice : ${PROPS.length} réglages seuls (« Par défaut » pour les autres) × 4 portées, sur ${MATRIX.length} pages`, async () => {
        const bad = [];
        for (const tg of MATRIX) {
            const r = await once(tg, PROPS, SCOPES);
            if (!r || !r.frames) { bad.push(`${tg} : pas de cadre à mesurer`); continue; }
            sum.pages++; sum.frames += r.frames; sum.checked += r.checked;
            r.bad.forEach(x => bad.push(`${tg} · ${x}`));
            if (r.skipped.length) console.log(`  ${tg} : sauté ${[...new Set(r.skipped)].join(', ')}`);
        }
        console.log(`  ${sum.pages} pages, ${sum.frames} cadres, ${sum.checked} mesures`);
        const grp = {}; bad.forEach(x => { const k = x.split(' · ').slice(0, 3).join(' · ') + ' · ' + (x.split(' · ')[3] || '').split(' : ')[0]; grp[k] = (grp[k] || 0) + 1; });
        if (bad.length) console.log('  en défaut (page · portée · réglage · cadre : nombre) :\n    ' + Object.entries(grp).map(([k, n]) => `${k} : ${n}`).join('\n    '));
        assert.deepStrictEqual(bad.slice(0, 40), [], `${bad.length} cadres ne suivent pas la règle`);
    });
    /* ── 2 bis. les blocs à panneaux côte à côte (Paniers, Documents, Graphiques) : avec un trait réglé sur la page, le trait
     *    séparateur (colonne des dossiers | contenu) touche le bord intérieur du cadre en haut et en bas ; ailleurs, l'espace
     *    dedans automatique reste là où un texte collerait au trait (rien ne colle) */
    const panes = () => p.evaluate(async () => {
        const cp = window.LCNDA_EXT.cadresPages, w = document.getElementById('workspace');
        const tab = cp.read(); tab[cp.pageId()] = {all: {bw: 5}}; cp.write(tab); cp.markFrames(w, true); cp.paint();
        for (let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r));
        await new Promise(r => setTimeout(r, 200));
        const desc = el => `${el.tagName.toLowerCase()}.${[...el.classList].filter(c => !/^(has-|cadre-)/.test(c)).slice(0, 2).join('.')}`;
        const out = {split: 0, glue: 0, bad: []};
        [...w.querySelectorAll('[data-cadre-pg]')].filter(el => el.getClientRects().length && !el.closest('.page-header')).forEach(el => {
            const cs = getComputedStyle(el), r = el.getBoundingClientRect(), bt = el.clientTop, bb = parseFloat(cs.borderBottomWidth) || 0, ih = r.height - bt - bb;
            const side = /grid|flex/.test(cs.display) && el.children.length >= 2 ? [...el.children].filter(c => { const q = c.getBoundingClientRect(); return q.width && ih > 0 && q.height >= ih * .9; }) : [];
            if (side.length >= 2) {
                out.split++;
                side.forEach(c => { const q = c.getBoundingClientRect();
                    if (q.top - (r.top + bt) > 1 || (r.bottom - bb) - q.bottom > 1) out.bad.push(`${desc(el)} › ${desc(c)} : ${Math.round(q.top - (r.top + bt))} px en haut, ${Math.round((r.bottom - bb) - q.bottom)} px en bas`); });
                return;
            }
            // rien ne colle : le premier texte visible est à 4 px au moins du trait de gauche et 2 px du trait du haut
            const L = r.left + el.clientLeft, T = r.top + bt, rg = document.createRange(), tw = document.createTreeWalker(el, 4); let n, k = 0;
            while ((n = tw.nextNode()) && k < 25) {
                if (!n.textContent.trim() || n.parentElement?.closest('.cadre-btn, [data-cadre-block]')) continue;
                const pe = n.parentElement; if (pe && (pe.closest('[data-cadre-pg]') !== el)) continue; // (le texte d'un cadre dedans : son affaire)
                k++; rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); if (!q.width) continue;
                out.glue++;
                if (q.left - L < 3.5 || q.top - T < 1.5) out.bad.push(`${desc(el)} : le texte « ${n.textContent.trim().slice(0, 20)} » colle au trait (${Math.round(q.left - L)} px, ${Math.round(q.top - T)} px)`);
                break;
            }
        });
        localStorage.removeItem('genealogie-cadres-pages'); cp.paint();
        return out;
    });
    if (want('panneaux')) await t('🧺 📄 📈 panneaux côte à côte : le trait séparateur touche le cadre en haut et en bas ; ailleurs, aucun texte ne colle au trait', async () => {
        const bad = [], seen = {};
        for (const tg of ['module:paniers', 'module:documents', 'module:graphiques']) {
            for (let k = 0; ; k++) {
                try {
                    if (!p || p.isClosed()) await prepare();
                    await closeAll(); await Promise.race([openT(tg), sleep(8000)]); await sleep(1200);
                    const r = await panes(); seen[tg] = r; r.bad.forEach(x => bad.push(`${tg} · ${x}`)); break;
                } catch (e) { if (dead(e) && k < 3) { await prepare(); continue; } throw e; }
            }
        }
        console.log('  ' + Object.entries(seen).map(([k, r]) => `${k} : ${r.split} bloc(s) à panneaux, ${r.glue} cadre(s) au texte vérifié`).join(' ; '));
        assert.ok(seen['module:paniers']?.split >= 1, 'Paniers : le bloc à panneaux (.pn-bd) est un cadre de la page');
        assert.deepStrictEqual(bad, []);
    });
    /* ── 3. toutes les pages qui ont « 🖼 Cadres… » ── */
    if (want('pages')) await t('toutes les pages qui ont « 🖼 Cadres… » : 8 px, rouge, coins 14 px, tirets, ombre × 4 portées, mesurés', async () => {
        const cat = await p.evaluate(() => window.LCNDA_EXT.shortcuts.catalog().map(x => x.target).filter(x => /^(module|list|maint|graph|stat):/.test(x)));
        const targets = [...new Set(cat), 'fiche:personne', 'fiche:dossier'];
        const all = {pages: 0, frames: 0, checked: 0, none: [], failed: []}, bad = [];
        const t0 = Date.now(); let i = 0;
        for (const tg of targets) {
            if (++i % 50 === 0) console.log(`  … ${i} / ${targets.length} (${Math.round((Date.now() - t0) / 1000)} s, ${bad.length} en défaut)`);
            try {
                const r = await Promise.race([once(tg, [['tout', FULL]], SCOPES), sleep(45000).then(() => { throw new Error('trop long (45 s)'); })]);
                if (!r) continue;
                if (!r.frames) { all.none.push(tg); continue; }
                all.pages++; all.frames += r.frames; all.checked += r.checked;
                r.bad.forEach(x => bad.push(`${tg} · ${x}`));
            } catch (e) { all.failed.push(`${tg} : ${String(e.message).split('\n')[0].slice(0, 80)}`); }
        }
        console.log(`  ${targets.length} pages ouvertes ; ${all.pages} avec « Cadres… » et des cadres : ${all.frames} cadres, ${all.checked} mesures ; ${bad.length} en défaut`);
        if (all.none.length) console.log(`  avec « Cadres… » mais sans cadre visible : ${all.none.length} (${all.none.slice(0, 12).join(', ')}${all.none.length > 12 ? '…' : ''})`);
        if (all.failed.length) console.log(`  pas pu ouvrir : ${all.failed.join(' ; ')}`);
        if (bad.length) console.log('  ' + bad.slice(0, 60).join('\n  '));
        assert.deepStrictEqual(bad.slice(0, 40), [], `${bad.length} cadres ne suivent pas la règle`);
        assert.ok(all.pages >= 100, `${all.pages} pages seulement`);
    });
    const mine = errs.filter(m => /cadres/.test(m));
    await t('aucune erreur JavaScript des cadres', () => { assert.deepStrictEqual(mine, []); });
    try { await B?.stop?.(); } catch (_) {}
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
