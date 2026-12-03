#!/usr/bin/env node
/* 🖼 Les cadres suivent VRAIMENT la règle (assets/js/heritage-cadres-pages.js) :   node tests/test-cadres-appliques.js
 * On mesure avec getComputedStyle, pas l'aperçu.
 *  1. ✨ Trésors, « Toute la page », 8 px avec le style « Par défaut » : chaque carte trésor a 8 px (le bogue signalé) ;
 *  2. la matrice, sur quelques pages (Trésors, Paniers, un dossier de succession, la fiche d'une personne, une liste, une page
 *     des Réglages) : chaque réglage seul (épaisseur, couleur, coins, ombre, tirets, espace dedans, espace autour), les autres
 *     « Par défaut » × chaque portée (« Seulement ici », « Ce bloc partout », « Toute la page », « Tous les cadres de l'app ») ;
 *  2 bis. Paniers, Documents, Graphiques : le trait séparateur des panneaux côte à côte touche le cadre ; rien ne colle ailleurs ;
 *  2 ter. « Espace dedans » sur « Par défaut » : le curseur montre l'espace dessiné (≥ 6 px sur les cartes Trésors), 0 exprès reste 0 ;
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
    let gen = 0; // (chaque navigateur neuf : un numéro ; un essai abandonné ne relance plus rien)
    const prepare = async () => { gen++; for (let k = 0; ; k++) { try { return await prepare1(); } catch (e) { if (!dead(e) || k >= 4) throw e; await sleep(1500); } } };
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
        const ms = {mark: 0, paint: 0, check: 0, design: 0}, clock = (k, t) => { ms[k] += performance.now() - t; };
        const restore = (app = false) => { LS.forEach((k, i) => { if (save[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, save[i]); }); if (app) { const t = performance.now(); A.applyDesign?.(); clock('design', t); } const t = performance.now(); cp.paint(); clock('paint', t); };
        let tm = performance.now(); cp.markFrames(w, true); clock('mark', tm); tm = performance.now(); cp.paint(); clock('paint', tm); await tick();
        const vis = el => { const r = el.getBoundingClientRect(); return r.width >= 24 && r.height >= 14 && r.top < innerHeight * 2.5 && r.bottom > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.page-header, dialog, [hidden]'); };
        const foreign = el => el.classList.contains('has-cadre') && !el.dataset.cadrePg; // (réglé par le 🖌 de son écran : il passe devant)
        const frames = [...w.querySelectorAll('[data-cadre-fr]')].filter(el => vis(el) && !foreign(el)).slice(0, 40); // (40 au plus : les cadres visibles)
        if (!frames.length) return {frames: 0, checked: 0, bad: []};
        const t0 = frames.map(el => cp.targetOf(el)).find(x => x && x.k);
        const one = el => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${[...el.classList].filter(c => !/^(has-|cadre-|lc-)/.test(c)).slice(0, 2).map(c => "." + c).join("")}`;
        const desc = el => { const c = []; for (let e = el; e && e !== w && c.length < 3; e = e.parentElement) c.unshift(one(e)); return c.join(" > "); }; // (le sélecteur du cadre : lui et ses deux parents)
        const px = v => Math.round(parseFloat(v) * 2) / 2;
        // le rendu, pas seulement la règle : la place du cadre (espace autour), le trait dessiné (clientTop / clientLeft)
        const rectOf = el => { const r = el.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; };
        const ok = (el, st, r0) => { const cs = getComputedStyle(el), why = [];
            if ('bw' in st && Math.abs(el.clientTop - st.bw) > 0.6 && cs.display !== 'inline') why.push(`trait dessiné ${el.clientTop}px au lieu de ${st.bw}px`);
            if ('mg' in st && r0) { const r = rectOf(el); if (Math.abs(r.x - r0.x) < 1 && Math.abs(r.y - r0.y) < 1 && Math.abs(r.w - r0.w) < 1 && Math.abs(r.h - r0.h) < 1 && px(cs.marginTop) !== 0) why.push('espace autour : le cadre n’a pas bougé'); }
            if (st.sides?.t && px(cs.borderTopWidth) !== st.sides.t.w) why.push(`haut ${cs.borderTopWidth} au lieu de ${st.sides.t.w}px`);
            if (st.sides?.t?.c && cs.borderTopColor !== RED) why.push(`haut ${cs.borderTopColor} au lieu de ${RED}`);
            if (st.sides?.l && (px(cs.borderLeftWidth) !== st.sides.l.w || el.clientLeft !== st.sides.l.w)) why.push(`gauche ${cs.borderLeftWidth} (dessiné ${el.clientLeft}px) au lieu de ${st.sides.l.w}px`);
            if ('bw' in st && px(cs.borderTopWidth) !== st.bw) why.push(`trait ${cs.borderTopWidth} au lieu de ${st.bw}px`);
            if (st.bc && cs.borderTopColor !== RED) why.push(`couleur ${cs.borderTopColor} au lieu de ${RED}`);
            if ('br' in st && px(cs.borderTopLeftRadius) !== st.br) why.push(`coins ${cs.borderTopLeftRadius} au lieu de ${st.br}px`);
            if (st.bs && cs.borderTopStyle !== st.bs) why.push(`style ${cs.borderTopStyle} au lieu de ${st.bs}`);
            if (st.sh && !/9px/.test(cs.boxShadow)) why.push(`ombre « ${cs.boxShadow.slice(0, 40)} » au lieu de 0 4px 9px rouge`);
            if ('pd' in st && px(cs.paddingTop) !== st.pd) why.push(`dedans ${cs.paddingTop} au lieu de ${st.pd}px`);
            if ('mg' in st && px(cs.marginTop) !== st.mg) why.push(`autour ${cs.marginTop} au lieu de ${st.mg}px`);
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
            else { K.app.write({all: st}); tm = performance.now(); A.applyDesign?.(); clock('design', tm); }
            tm = performance.now(); cp.paint(); clock('paint', tm); await tick();
            const want = sc === 'here' ? [t0.el] : sc === 'type' ? cp.locateType(w, t0.ty).filter(vis) : frames;
            tm = performance.now();
            let miss = want.filter(el => { out.checked++; return ok(el, st, before.get(el)).length; });
            clock('check', tm);
            if (miss.length) { await new Promise(r => setTimeout(r, 450)); await tick(); miss = miss.filter(el => el.isConnected && ok(el, st, before.get(el)).length); } // (un écran qui se redessine : le dessin suivant reprend le style)
            miss.forEach(el => out.bad.push(`${sc} · ${nm} · ${desc(el)} : ${ok(el, st, before.get(el)).join(', ')}`));
            restore(sc === 'app'); await tick();
        }
        out.ms = Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, Math.round(v)]));
        return out;
    }, [styles, scopes]);
    /** attend que la page ne bouge plus (aucun changement pendant `quiet` ms, 3 s au plus) */
    const settle = quiet => p.evaluate(q => new Promise(res => { const w = document.getElementById('workspace'); let t = setTimeout(done, q); const end = setTimeout(done, 3000);
        const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(done, q); }); mo.observe(w, {childList: true, subtree: true});
        function done() { mo.disconnect(); clearTimeout(t); clearTimeout(end); res(); } }), quiet);
    const step = m => { if (process.env.APPLIQUES_BAVARD === '2') console.log(`    · ${m}`); };
    const once = async (tg, styles, scopes, my = {}) => {
        const g0 = gen;
        for (let k = 0; ; k++) {
            if (my.cancel || gen !== g0 && k === 0) throw new Error('abandonné');
            try {
                if (!p || p.isClosed()) await prepare();
                step('ouvre'); await closeAll(); await Promise.race([openT(tg), sleep(2500)]); step('ouvert'); // (certains écrans ne rendent jamais la main : on regarde quand la page ne bouge plus)
                await settle(tg.startsWith('fiche:') ? 600 : 300);
                if (tg === 'fiche:dossier') await p.waitForSelector('#workspace [data-succ-case] .page-header', {timeout: 20000});
                await closeAll();
                const has = await p.evaluate(() => { const w = document.getElementById('workspace'); const h = [...w.querySelectorAll('.page-header, .person-hero')].find(x => !x.closest('dialog')); return !!h && (!!h.querySelector('[data-cadres-page]') || [...h.querySelectorAll('button, summary, a')].some(b => /🖼|🖌/.test(b.textContent) && /Cadre/i.test(b.textContent))) || !!w.querySelector('.person-page'); });
                if (!has) return null;
                step('mesure'); const r = await measure(styles, scopes); step('mesuré'); return r;
            } catch (e) { if (dead(e) && k < 3 && !my.cancel) { await prepare(); continue; } throw e; }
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
    /* ── 2 ter. « Espace dedans » sur « Par défaut » : le curseur et la case montrent l'espace vraiment dessiné (jamais 0 sur une carte
     *    dont le texte collerait au trait) ; toucher le curseur sans le bouger ne change rien ; 0 réglé exprès reste 0 ; « Par défaut » revient ── */
    const padCase = sel => p.evaluate(async sel => {
        const cp = window.LCNDA_EXT.cadresPages, K = window.LCNDA_EXT.cadres, w = document.getElementById('workspace');
        const tick = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        cp.markFrames(w, true);
        const el = [...w.querySelectorAll(sel || '[data-cadre-fr]')].find(x => x.getClientRects().length && !x.closest('.page-header, dialog') && cp.targetOf(x)); if (!el) return null;
        const pad = () => { const cs = getComputedStyle(el); return ['Top', 'Right', 'Bottom', 'Left'].map(s => Math.round(parseFloat(cs['padding' + s]) || 0)); };
        const gap = () => { const r = el.getBoundingClientRect(), rg = document.createRange(), tw = document.createTreeWalker(el, 4); let n;
            while ((n = tw.nextNode())) { if (!n.textContent.trim() || n.parentElement?.closest('.cadre-btn, [data-cadre-block]')) continue; rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); if (q.width) return Math.round(Math.min(q.left - r.left - el.clientLeft, q.top - r.top - el.clientTop)); } return null; };
        cp.editItem(el, el, 'here'); await tick();
        const pop = document.querySelector('.cadre-pop'), q = s => pop.querySelector(s);
        q('[data-cadre-set="bc"][data-v="rouge"]').click(); await tick(); await tick();
        const out = {desc: `${el.tagName.toLowerCase()}.${[...el.classList].filter(c => !/^(has-|cadre-)/.test(c)).slice(0, 2).join('.')}`, auto: el.classList.contains('cadre-pad-auto')};
        out.def = {range: Number(q('[data-cadre-range="pd"]').value), ph: q('[data-cadre-num="pd"]').placeholder, num: q('[data-cadre-num="pd"]').value, pad: pad(), gap: gap(), on: q('.cadre-def[data-cadre-set="pd"]').classList.contains('is-on')};
        const r = q('[data-cadre-range="pd"]'); r.value = r.value; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); await tick();
        out.touched = pad();
        const n = q('[data-cadre-num="pd"]'); n.value = '0'; n.dispatchEvent(new Event('input', {bubbles: true})); n.dispatchEvent(new Event('change', {bubbles: true})); await tick();
        out.zero = pad();
        q('.cadre-def[data-cadre-set="pd"]').click(); await tick(); await tick();
        out.back = {pad: pad(), range: Number(q('[data-cadre-range="pd"]').value)};
        q('[data-cadre-reset]')?.click(); K.close?.(); localStorage.removeItem('genealogie-cadres-pages'); cp.paint();
        return out;
    }, sel);
    if (want('espace')) await t('« Espace dedans » sur « Par défaut » : le curseur montre l’espace dessiné (≥ 6 px sur les cartes Trésors), 0 réglé exprès reste possible', async () => {
        const bad = [], seen = [];
        for (const [tg, sel] of [['module:tresors', '#workspace .h-tr-card'], ['module:dashboard'], ['module:donnees'], ['list:places'], ['module:listes']]) {
            for (let k = 0; ; k++) {
                try {
                    if (!p || p.isClosed()) await prepare();
                    await closeAll(); await Promise.race([openT(tg), sleep(8000)]); await sleep(1000);
                    if (sel) await p.waitForSelector(sel, {timeout: 20000});
                    const r = await padCase(sel); await closeAll();
                    if (!r) { if (sel) bad.push(`${tg} : pas de carte`); break; }
                    const min = Math.min(...r.def.pad); seen.push(`${tg} ${r.desc} : ${r.def.range} px${r.auto ? ' (ajouté tout seul)' : ''}`);
                    if (!r.def.on) bad.push(`${tg} ${r.desc} : « Par défaut » pas allumé`);
                    if (r.def.range !== min || r.def.ph !== String(min) || r.def.num !== '') bad.push(`${tg} ${r.desc} : le curseur montre ${r.def.range} (case « ${r.def.num || r.def.ph} ») au lieu de ${min} px dessinés`);
                    if (sel && min < 6) bad.push(`${tg} ${r.desc} : espace dedans par défaut ${min} px (< 6)`);
                    if (r.auto && min < 6) bad.push(`${tg} ${r.desc} : espace ajouté tout seul ${min} px (< 6)`);
                    if (r.def.gap !== null && (r.def.gap < 3 && (r.auto || sel))) bad.push(`${tg} ${r.desc} : le texte colle au trait (${r.def.gap} px)`);
                    if (JSON.stringify(r.touched) !== JSON.stringify([min, min, min, min]) && min === Math.max(...r.def.pad)) bad.push(`${tg} ${r.desc} : curseur touché sans bouger → ${r.touched}`);
                    if (Math.min(...r.touched) < min) bad.push(`${tg} ${r.desc} : curseur touché sans bouger → ${r.touched} (moins que ${min})`);
                    if (r.zero.some(v => v !== 0)) bad.push(`${tg} ${r.desc} : 0 réglé exprès → ${r.zero}`);
                    if (JSON.stringify(r.back.pad) !== JSON.stringify(r.def.pad) || r.back.range !== min) bad.push(`${tg} ${r.desc} : « Par défaut » ne revient pas (${r.back.pad}, curseur ${r.back.range})`);
                    break;
                } catch (e) { if (dead(e) && k < 3) { await prepare(); continue; } throw e; }
            }
        }
        console.log('  ' + seen.join(' ; '));
        assert.ok(seen.length >= 3, 'au moins 3 pages mesurées');
        assert.deepStrictEqual(bad, []);
    });
    /* ── 3. toutes les pages qui ont « 🖼 Cadres… » ── */
    if (want('pages')) await t('toutes les pages qui ont « 🖼 Cadres… » : 8 px, rouge, coins 14 px, tirets, ombre × 4 portées, mesurés', async () => {
        const cat = await p.evaluate(() => window.LCNDA_EXT.shortcuts.catalog().map(x => x.target).filter(x => /^(module|list|maint|graph|stat):/.test(x)));
        // un échantillon par sorte de page (tous les onglets et toutes les pages des Réglages ; une liste sur 8, un graphique et une
        // statistique sur 4) ; APPLIQUES_LENT=1 : toutes les pages ; APPLIQUES_LIMITE=n : les n premières
        const SLOW = process.env.APPLIQUES_LENT === '1', LIM = Number(process.env.APPLIQUES_LIMITE) || 0;
        const by = {}; [...new Set(cat)].forEach(x => { const k = x.split(':')[0]; (by[k] = by[k] || []).push(x); });
        const step = {list: 8, graph: 4, stat: 4};
        let targets = [...Object.entries(by).flatMap(([k, v]) => (SLOW ? v : v.filter((_, j) => j % (step[k] || 1) === 0))), 'fiche:personne', 'fiche:dossier'];
        if (process.env.APPLIQUES_PAGES) targets = process.env.APPLIQUES_PAGES.split(','); // (quelques pages nommées)
        const FROM = Number(process.env.APPLIQUES_DEPUIS) || 0; if (FROM) targets = targets.slice(FROM); // (reprendre plus loin)
        if (LIM) targets = targets.slice(0, LIM);
        const all = {pages: 0, frames: 0, checked: 0, none: [], failed: [], slow: []}, bad = [];
        const t0 = Date.now(); let i = 0;
        console.log(`  ${targets.length} pages${SLOW ? ' (toutes)' : ' (échantillon ; APPLIQUES_LENT=1 pour toutes)'}`);
        for (const tg of targets) {
            if (++i % 25 === 0) console.log(`  … ${i} / ${targets.length} (${Math.round((Date.now() - t0) / 1000)} s, ${bad.length} en défaut)`);
            const tp = Date.now(); if (process.env.APPLIQUES_BAVARD) console.log(`  → ${tg}`);
            try {
                const my = {};
                const r = await Promise.race([once(tg, [['tout', FULL]], SCOPES, my), sleep(45000).then(() => { my.cancel = true; throw new Error('trop long (45 s)'); })]);
                const dt = Date.now() - tp; if (dt > 5000) { all.slow.push(tg); console.log(`  ⏱ ${tg} : ${Math.round(dt / 1000)} s ${JSON.stringify(r?.ms || {})}`); }
                if (!r) continue;
                if (!r.frames) { all.none.push(tg); continue; }
                all.pages++; all.frames += r.frames; all.checked += r.checked;
                r.bad.forEach(x => { bad.push(`${tg} · ${x}`); console.log(`  ✗ ${tg} · ${x}`); }); // (tout de suite : lisible même si l'essai est coupé)
            } catch (e) {
                const m = String(e.message).split('\n')[0].slice(0, 80); all.failed.push(`${tg} : ${m}`); console.log(`  ⚠ ${tg} : ${m}`);
                if (/trop long/.test(m)) await prepare(); // (une page bloquée : un navigateur neuf pour la suite)
            }
        }
        console.log(`  ${Math.round((Date.now() - t0) / 1000)} s en tout, ${Math.round((Date.now() - t0) / targets.length / 100) / 10} s par page ; plus de 5 s : ${all.slow.length}`);
        console.log(`  ${targets.length} pages ouvertes ; ${all.pages} avec « Cadres… » et des cadres : ${all.frames} cadres, ${all.checked} mesures ; ${bad.length} en défaut`);
        if (all.none.length) console.log(`  avec « Cadres… » mais sans cadre visible : ${all.none.length} (${all.none.slice(0, 12).join(', ')}${all.none.length > 12 ? '…' : ''})`);
        if (all.failed.length) console.log(`  pas pu ouvrir : ${all.failed.join(' ; ')}`);
        assert.deepStrictEqual(bad.slice(0, 40), [], `${bad.length} cadres ne suivent pas la règle`);
        assert.ok(all.pages >= (LIM || process.env.APPLIQUES_PAGES ? 1 : SLOW ? 300 : 80), `${all.pages} pages seulement`);
    });
    const mine = errs.filter(m => /cadres/.test(m));
    await t('aucune erreur JavaScript des cadres', () => { assert.deepStrictEqual(mine, []); });
    try { await B?.stop?.(); } catch (_) {}
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
