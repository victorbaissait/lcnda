/* LCNDA — ⋯ et 🖌 sur chaque bloc de la « Fiche d'un village » (Listes → Fiche d'un village, heritage-more.js : VILLAGE_SECTIONS).
 *  Comme sur un bloc de la fiche d'une personne (app-fiche-blocs-direct.js) :
 *  - en haut à droite de chaque bloc, DANS le bloc, sur la ligne du titre : le 🖌 « Cadre… » (heritage-cadres.js, posé ici par l'option
 *    host de villageCadres) et, juste à côté, un ⋯ « Plus d'actions » (jamais sur le trait ni sur l'ombre du bloc) ;
 *  - le ⋯ : « 📏 Taille de ce bloc… » (1, ¾, ⅔, ½, ⅓, ¼ ; aperçu sur la fiche même), « 👁 Ne plus afficher ce bloc… »,
 *    chacun « Sur toutes les fiches de village » / « Sur la fiche de <commune> seulement » (le dernier choix est retenu :
 *    « genealogie-village-blocs-portee »), « ↶ Annuler » ; « 🧺 Ajouter au panier » (le panier de l'app : un lieu, avec le texte du bloc) ;
 *    « 🏷 Étiquettes… » (les étiquettes de la commune, app-etiquettes-partout.js, quand la fiche du village existe) ; « 🖌 Cadre de ce bloc… » ;
 *    « ⚙️ Organiser la fiche… » ; « ⚙ Réorganiser ce menu… » (app-menus.js, ajouté tout seul).
 *  Rangement : « toutes les fiches » = l'organisation qui existait déjà (genealogie-village-layout : hidden, width) ;
 *  « cette fiche seulement » = une exception par commune, « genealogie-village-fiches » = {cléDuVillage: {hidden: [], shown: [], width: {}}},
 *  rappelée par un point bleu « Rangement propre à cette fiche » (« ↺ Reprendre celui de toutes les fiches », avec « ↶ Annuler »).
 *  Consultation (kiosque), invité du réseau, base en lecture seule, fiche dans un widget ou un onglet : ni 🖌 ni ⋯.
 *  Essais : tests/test-village-blocs-menu.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const VKEY = 'genealogie-village-layout';
    const XKEY = 'genealogie-village-fiches';
    const PREF = 'genealogie-village-blocs-portee'; // {size: 'all' | 'here', hide: 'all' | 'here'}
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly') || !!A().state?.kiosk?.on;
    const lsRaw = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
    const lsPut = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} };
    const readJ = k => { try { const o = JSON.parse(lsRaw(k) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (_) { return {}; } };
    const okId = k => typeof k === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(k);
    const okVk = k => typeof k === 'string' && k.length > 0 && k.length <= 160;
    const ids = a => (Array.isArray(a) ? [...new Set(a.filter(okId))].slice(0, 200) : []);
    /** [valeur gardée, signe, nom] : les largeurs de la fiche d'un village (VILLAGE_WIDTHS), de la plus large à la plus étroite */
    const SIZES = [['full', '1', 12], ['w9', '¾', 9], ['w8', '⅔', 8], ['half', '½', 6], ['w4', '⅓', 4], ['w3', '¼', 3]];
    const okW = w => SIZES.some(x => x[0] === w);
    const spanOf = w => (SIZES.find(x => x[0] === w) || SIZES[0])[2];
    const sizeName = w => ({full: T('toute la largeur'), w9: T('¾ largeur'), w8: T('⅔ largeur'), half: T('½ largeur'), w4: T('⅓ largeur'), w3: T('¼ largeur')})[w] || w;
    const pref = what => (readJ(PREF)[what] === 'here' ? 'here' : 'all');
    const setPref = (what, v) => { const o = readJ(PREF); o[what] = v === 'here' ? 'here' : 'all'; lsPut(PREF, JSON.stringify(o)); };

    /* ═════════ l'exception d'une commune ═════════ */
    function cleanX(x) {
        const o = x && typeof x === 'object' && !Array.isArray(x) ? x : {}, width = {};
        if (o.width && typeof o.width === 'object') Object.entries(o.width).slice(0, 200).forEach(([k, w]) => { if (okId(k) && okW(w)) width[k] = w; });
        return {hidden: ids(o.hidden), shown: ids(o.shown), width};
    }
    const emptyX = x => !x.hidden.length && !x.shown.length && !Object.keys(x.width).length;
    const allX = () => { const out = {}; Object.entries(readJ(XKEY)).slice(0, 2000).forEach(([vk, x]) => { if (okVk(vk)) { const c = cleanX(x); if (!emptyX(c)) out[vk] = c; } }); return out; };
    const getX = vk => cleanX(allX()[vk]);
    function setX(vk, x) {
        if (!okVk(vk)) return;
        const all = allX(), c = cleanX(x);
        if (emptyX(c)) delete all[vk]; else all[vk] = c;
        lsPut(XKEY, Object.keys(all).length ? JSON.stringify(all) : null);
    }

    /** la fiche du village ouverte dans l'onglet Listes : {page, vk, name, placeId, profileId} (rien dans un widget, un onglet à part…) */
    function cur() {
        const page = document.querySelector('#workspace .h-village'); if (!page || !page.querySelector(':scope > .h-village-flow')) return null;
        if (page.closest('.dashboard-widget, .card-body')) return null;
        const st = A().state || {}, vk = String(page.dataset.vkey || st.hVillage || '');
        if (!okVk(vk) || window.LCNDA_SCREEN_LAYOUT?.kind === 'village') return null;
        const name = page.dataset.vname || (page.querySelector('.page-header h2, .page-header h1')?.textContent || '').trim() || T('cette commune');
        return {page, vk, name, placeId: Number(page.dataset.vplace) || 0, profileId: Number(page.dataset.vprofile) || 0};
    }
    /** appelé par villageLayout (heritage-more.js) : l'exception de la commune ouverte passe par-dessus l'organisation de toutes les fiches */
    function overlay(l) {
        const c = cur0(); if (!c) return l;
        const x = getX(c); if (emptyX(x)) return l;
        const hidden = [...new Set([...l.hidden.filter(k => !x.shown.includes(k)), ...x.hidden.filter(k => !l.keys || l.keys.includes(k))])];
        return {hidden, width: {...l.width, ...x.width}};
    }
    /** (pendant le dessin, la fiche n'est pas encore dans la page : la commune vient de l'état de l'app) */
    function cur0() {
        const st = A().state || {};
        if (st.module !== 'listes' || st.listType !== 'villages' || window.LCNDA_SCREEN_LAYOUT?.kind === 'village') return null;
        const vk = String(st.hVillage || ''); return okVk(vk) ? vk : null;
    }
    const hasX = vk => !emptyX(getX(vk));

    /* ═════════ les blocs de la fiche ═════════ */
    const flowOf = page => page?.querySelector(':scope > .h-village-flow');
    const blocks = page => [...(flowOf(page)?.children || [])].filter(el => el.dataset.vsec && el.dataset.vplaced);
    const blockEl = key => [...(flowOf(document.querySelector('#workspace .h-village'))?.children || [])].find(el => el.dataset.vsec === key) || null;
    const defs = () => { try { return ext.villageLayoutApi?.defs?.() || []; } catch (_) { return []; } };
    const EMOJI = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:[\uFE0F\u200D\u20E3]|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
    const titleOf = el => (el?.querySelector('h3, h2, h4, summary, .eyebrow')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    function info(key) {
        const raw = defs().find(d => d.id === key)?.label || titleOf(blockEl(key)) || key;
        const m = String(raw).match(EMOJI);
        return {icon: m ? m[1] : '🧩', name: (m ? String(raw).slice(m[0].length) : String(raw)).trim() || key, full: String(raw)};
    }
    /** la largeur gardée pour toutes les fiches (ou celle de départ) et celle de la fiche à l'écran */
    const widthAll = key => { const w = readJ(VKEY).width?.[key]; if (okW(w)) return w; const d = defs().find(x => x.id === key)?.width; return okW(d) ? d : 'full'; };
    const widthNow = key => { try { const l = ext.villageLayoutApi.layout(); const w = l.width[key] || l.defs.find(x => x.id === key)?.width; return okW(w) ? w : 'full'; } catch (_) { return widthAll(key); } };
    const setSpan = (el, w) => { if (!el) return; const s = spanOf(w); el.style.setProperty('--vspan', s); el.classList.toggle('is-vnarrow', s <= 4); };

    /** où poser le 🖌 et le ⋯ : dans le bloc lui-même, ou dans le panneau qu'il enveloppe (un bloc venu d'un autre outil, <div data-…-host>) */
    function frameOf(el) {
        const kids = [...el.children].filter(k => !k.matches('[data-vbm-tools], script, style, template, link'));
        if (kids.length === 1 && kids[0].matches('section, article, .maintenance-panel, .card, [class*="-panel"]') && !/^(flex|inline-flex|grid|inline-grid)$/.test(getComputedStyle(el).display)) return kids[0];
        return el;
    }
    /** la boîte des outils d'un bloc (un bloc qui n'a encore rien d'autre reste caché, village-blocs-menu.css) */
    function toolsOf(el) {
        if (!el || !el.isConnected) return null;
        const has = [...el.querySelectorAll('[data-vbm-tools]')];
        const fr = frameOf(el);
        let box = has.find(t => t.parentElement === fr) || null;
        has.filter(t => t !== box).forEach(t => t.remove());
        if (!box) {
            box = document.createElement('div'); box.className = 'vbm-tools'; box.setAttribute('data-vbm-tools', '');
            fr.insertBefore(box, fr.firstChild);
        } else if (fr.firstElementChild !== box) fr.insertBefore(box, fr.firstChild);
        const disp = getComputedStyle(fr).display;
        box.classList.toggle('is-flexrow', /flex/.test(disp) && !/column/.test(getComputedStyle(fr).flexDirection));
        box.classList.toggle('is-flexcol', /flex/.test(disp) && /column/.test(getComputedStyle(fr).flexDirection));
        box.classList.toggle('is-grid', /grid/.test(disp));
        return box;
    }
    /** pas d'outils : lecture seule, ou la fiche dans un widget, un onglet à part (son organisation est ailleurs) */
    const offPage = page => RO() || !!page.closest('.dashboard-widget, .card-body') || !page.closest('#workspace') || window.LCNDA_SCREEN_LAYOUT?.kind === 'village';
    /** pose les outils sur chaque bloc (appelé avant chaque 🖌, voir villagePaintCadres) ; en lecture seule : rien */
    function decorate(page) {
        if (!page || !flowOf(page)) return;
        if (offPage(page)) { page.querySelectorAll('[data-vbm-tools], [data-vbm-own]').forEach(x => x.remove()); return; }
        blocks(page).forEach(el => {
            el.querySelectorAll(':scope > .cadre-float').forEach(x => x.remove()); // (un 🖌 posé en coin avant : il revient dans la boîte)
            const box = toolsOf(el); if (!box) return;
            if (!box.querySelector(':scope > [data-vbm-more]')) {
                const lab = T('Plus d’actions sur « {b} »', {b: info(el.dataset.vsec).name});
                box.insertAdjacentHTML('beforeend', `<button type="button" class="vbm-more" data-vbm-more="${esc(el.dataset.vsec)}" title="${esc(T('Plus d’actions'))}" aria-label="${esc(lab)}">⋯</button>`);
            }
        });
        paintOwn(page);
        watch(page);
    }
    /** le point bleu « Rangement propre à cette fiche » */
    function paintOwn(page) {
        const c = cur(), old = page.querySelector(':scope > [data-vbm-own]');
        if (!c || !hasX(c.vk)) { old?.remove(); return; }
        if (old) return;
        flowOf(page).insertAdjacentHTML('beforebegin', `<p class="fsec-own vbm-own" data-vbm-own><span class="fsec-own-dot" aria-hidden="true"></span>${esc(T('Rangement propre à cette fiche'))} <button type="button" class="link-button" data-vbm-unown>${esc(T('↺ Reprendre celui de toutes les fiches'))}</button></p>`);
    }
    /** un autre outil redessine son bloc (son contenu est remplacé) : les outils reviennent */
    function watch(page) {
        const flow = flowOf(page); if (!flow || flow.__vbmWatch || typeof MutationObserver === 'undefined') return;
        let q = false;
        const mo = new MutationObserver(() => {
            if (!flow.isConnected) { mo.disconnect(); return; }
            if (q) return; q = true;
            requestAnimationFrame(() => { q = false; mo.takeRecords(); if (!offPage(page) && blocks(page).some(needsFix)) { decorate(page); repaintCadres(page); } mo.takeRecords(); });
        });
        mo.observe(flow, {childList: true, subtree: true});
        flow.__vbmWatch = mo;
    }
    /** un bloc dont les outils manquent, ou ne sont plus à leur place (son contenu vient d'arriver ou a été redessiné) */
    function needsFix(el) {
        const fr = frameOf(el), box = fr.querySelector(':scope > [data-vbm-tools]');
        return !box || fr.firstElementChild !== box || el.querySelectorAll('[data-vbm-tools]').length > 1 || !box.querySelector(':scope > [data-vbm-more]') || (!!ext.cadres && !box.querySelector(':scope > [data-cadre-block]')) || !!el.querySelector(':scope > .cadre-float');
    }
    const repaintCadres = page => { try { ext.villageLayoutApi?.cadres?.(page)?.paint(); } catch (e) { console.error(e); } };
    /** heritage-cadres.js : le 🖌 d'un bloc va dans sa boîte d'outils (sinon, comme avant, en coin) */
    const host = el => { const pg = el?.closest?.('.h-village'); return pg && !offPage(pg) ? toolsOf(el) : null; };

    /* ═════════ changer, avec « ↶ Annuler » ═════════ */
    const relayout = () => { try { ext.villageLayoutApi?.relayout?.(); } catch (e) { console.error(e); } const p = document.querySelector('#workspace .h-village'); if (p) { paintOwn(p); } };
    function undoable(fn, msg) {
        const keys = [VKEY, XKEY], read = () => keys.map(lsRaw), write = v => keys.forEach((k, i) => lsPut(k, v[i]));
        const before = read(); fn(); const after = read(); relayout();
        return A().undoToast?.(msg, {undo: () => { write(before); relayout(); }, redo: () => { write(after); relayout(); }});
    }
    /** pour toutes les fiches : l'organisation qui existait (les autres réglages de la clé restent) ; la commune ouverte suit (son exception pour ce bloc est retirée) */
    function changeAll(c, key, fn) {
        const s = readJ(VKEY);
        s.hidden = Array.isArray(s.hidden) ? s.hidden.filter(k => typeof k === 'string') : [];
        s.width = s.width && typeof s.width === 'object' && !Array.isArray(s.width) ? s.width : {};
        if (!Array.isArray(s.order) || !s.order.length) { try { s.order = ext.villageLayoutApi.layout(true).order; } catch (_) {} }
        fn(s); lsPut(VKEY, JSON.stringify(s));
        if (c) { const x = getX(c.vk); x.hidden = x.hidden.filter(k => k !== key); x.shown = x.shown.filter(k => k !== key); delete x.width[key]; setX(c.vk, x); }
    }
    function resize(c, key, w, scope) {
        const {name} = info(key);
        undoable(() => {
            if (scope === 'here') { const x = getX(c.vk); if (w === widthAll(key)) delete x.width[key]; else x.width[key] = w; setX(c.vk, x); }
            else changeAll(c, key, s => { s.width[key] = w; });
        }, scope === 'here' ? T('📏 « {b} » : {w} sur la fiche de {name}.', {b: name, w: sizeName(w), name: c.name}) : T('📏 « {b} » : {w} sur toutes les fiches de village.', {b: name, w: sizeName(w)}));
    }
    function hide(c, key, scope) {
        const {name} = info(key);
        undoable(() => {
            if (scope === 'here') { const x = getX(c.vk); x.shown = x.shown.filter(k => k !== key); x.hidden = [...new Set([...x.hidden, key])]; setX(c.vk, x); }
            else changeAll(c, key, s => { s.hidden = [...new Set([...s.hidden, key])]; });
        }, scope === 'here' ? T('« {b} » est caché sur la fiche de {name}.', {b: name, name: c.name}) : T('« {b} » est caché sur toutes les fiches de village.', {b: name}));
    }
    function unown() {
        const c = cur(); if (!c || RO()) return;
        undoable(() => setX(c.vk, null), T('La fiche de {name} reprend le rangement de toutes les fiches de village.', {name: c.name}));
    }

    /* ═════════ les petites fenêtres ═════════ */
    const opt = (v, on, title, sub) => `<label class="fbd-opt${on ? ' is-on' : ''}"><input type="radio" name="vbm-scope" value="${v}"${on ? ' checked' : ''}><span><b>${esc(title)}</b><small>${esc(sub)}</small></span></label>`;
    const scopeOf = form => (form.querySelector('[name="vbm-scope"]:checked')?.value === 'here' ? 'here' : 'all');
    const bindScope = d => d.addEventListener('change', e => { if (e.target.name === 'vbm-scope') d.querySelectorAll('.fbd-opt').forEach(l => l.classList.toggle('is-on', l.contains(e.target))); });
    function askHide(key) {
        const c = cur(); if (!c || RO() || !ext.openDialog) return null;
        const {name} = info(key), here = pref('hide') === 'here';
        return ext.openDialog({eyebrow: T('BLOC DE LA FICHE D’UN VILLAGE'), title: T('👁 Ne plus afficher « {b} »', {b: name}), submitLabel: T('Ne plus l’afficher'),
            body: `<div class="fbd-opts" role="radiogroup" aria-label="${esc(T('Où ne plus l’afficher ?'))}">${opt('all', !here, T('Sur toutes les fiches de village'), T('Le bloc disparaît de toutes les fiches de village. « ⚙️ Organiser la fiche » le remet.'))}${opt('here', here, T('Sur la fiche de {name} seulement', {name: c.name}), T('Les autres fiches de village gardent le bloc. Un point bleu le rappelle.'))}</div>`,
            onOpen: d => { d.classList.add('fbd-dlg', 'vbm-dlg'); d.dataset.vbmHide = key; bindScope(d); },
            onSubmit: form => { const scope = scopeOf(form); setPref('hide', scope); const c2 = cur(); if (c2 && c2.vk === c.vk) hide(c2, key, scope); return true; }});
    }
    function askSize(key) {
        const c = cur(); if (!c || RO() || !ext.openDialog) return null;
        const {name} = info(key), here = pref('size') === 'here', was = widthNow(key);
        let pick = was, done = false;
        const wbtn = ([w, sign, n]) => `<button type="button" class="fbd-w${w === was ? ' is-on' : ''}" data-vbm-w="${w}" aria-pressed="${w === was}" title="${esc(sizeName(w))}"><b>${esc(sign)}${w === 'full' ? ` · ${esc(T('toute'))}` : ''}</b><i style="width:${Math.round(n / 12 * 100)}%"></i></button>`;
        return ext.openDialog({eyebrow: T('BLOC DE LA FICHE D’UN VILLAGE'), title: T('📏 Taille de « {b} »', {b: name}), submitLabel: T('Appliquer'),
            body: `<p class="fbd-lab"><b>${esc(T('Largeur'))}</b> <small class="muted">${esc(T('(la fiche change tout de suite, pour voir)'))}</small></p><div class="fbd-ws" role="group" aria-label="${esc(T('Largeur'))}">${SIZES.map(wbtn).join('')}</div>
                <p class="fbd-lab"><b>${esc(T('Où ?'))}</b></p><div class="fbd-opts" role="radiogroup" aria-label="${esc(T('Où ?'))}">${opt('all', !here, T('Sur toutes les fiches de village'), T('Le bloc a cette taille sur toutes les fiches de village.'))}${opt('here', here, T('Sur la fiche de {name} seulement', {name: c.name}), T('Les autres fiches de village gardent leur taille. Un point bleu le rappelle.'))}</div>`,
            onOpen: d => {
                d.classList.add('fbd-dlg', 'vbm-dlg'); d.dataset.vbmSize = key; bindScope(d);
                d.querySelectorAll('[data-vbm-w]').forEach(b => b.addEventListener('click', () => {
                    pick = b.dataset.vbmW; d.querySelectorAll('[data-vbm-w]').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
                    setSpan(blockEl(key), pick); // l'aperçu, sur la fiche même
                }));
                d.addEventListener('close', () => { if (!done) setSpan(blockEl(key), was); }); // fermé sans appliquer : la fiche reprend sa taille
            },
            onSubmit: form => {
                const scope = scopeOf(form); setPref('size', scope); done = true;
                const c2 = cur(); if (!c2 || c2.vk !== c.vk) return true;
                if (pick === was && (scope === 'here' || !hasX(c.vk) || !(key in getX(c.vk).width))) { setSpan(blockEl(key), was); return true; }
                resize(c2, key, pick, scope);
                return true;
            }});
    }

    /* ═════════ 🧺 au panier : un lieu (la commune), avec le texte du bloc ═════════ */
    function basketItem(c, key) {
        const {name} = info(key), el = blockEl(key);
        const clone = el?.cloneNode(true); clone?.querySelectorAll('[data-vbm-tools], button, select, script, style, .cadre-btn').forEach(x => x.remove());
        const text = (clone?.innerText || clone?.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000);
        return {kind: 'place', ref_id: c.placeId || 0, title: `${c.name} — ${name}`.slice(0, 200), value: text,
            data: {icon: info(key).icon, village: c.vk, block: key, commune: c.name},
            origin: {kind: 'village', id: c.placeId || 0, label: T('Fiche du village : {name}', {name: c.name}).slice(0, 120), screen: 'listes'}};
    }
    const basketOk = () => !!ext.connexions?.take && !RO() && (ext.connexions.enabled ? ext.connexions.enabled() !== false : true);
    function toBasket(key, anchor) { const c = cur(); if (!c || !basketOk()) return null; return ext.connexions.take([basketItem(c, key)], {anchor}); }

    /* ═════════ le ⋯ ═════════ */
    function menu(btn) {
        const c = cur(), key = btn?.dataset.vbmMore; if (!c || !key || RO()) return;
        const {name} = info(key), rows = [
            {icon: '📏', label: T('Taille de ce bloc…'), help: T('Toute la largeur, la moitié, un tiers… · sur toutes les fiches de village ou seulement celle-ci'), key: 'vbm-size', run: () => askSize(key)},
            {icon: '👁', label: T('Ne plus afficher ce bloc…'), help: T('Sur toutes les fiches de village ou seulement sur celle-ci'), key: 'vbm-hide', run: () => askHide(key)},
        ];
        if (basketOk()) rows.push('-', {icon: '🧺', label: T('Ajouter au panier'), help: T('La commune et le contenu de ce bloc, pour plus tard'), key: 'vbm-basket', run: () => toBasket(key, btn)});
        if (ext.etiquettesPartout?.open && c.profileId) rows.push({icon: '🏷', label: T('Étiquettes…'), help: T('Les étiquettes de la commune'), key: 'vbm-labels', _etq: true, run: () => ext.etiquettesPartout.open({type: 'village', id: c.profileId, title: c.name})});
        const ctl = (() => { try { return ext.villageLayoutApi?.cadres?.(c.page); } catch (_) { return null; } })();
        rows.push('-');
        if (ctl) rows.push({icon: '🖌', label: T('Cadre de ce bloc…'), help: T('Le trait, la couleur, les coins et l’ombre de ce bloc'), key: 'vbm-cadre', run: () => ctl.edit(key, btn.isConnected ? btn : blockEl(key))});
        if (c.page.querySelector('[data-h-village-layout]')) rows.push({icon: '⚙️', label: T('Organiser la fiche…'), help: T('Ranger, masquer et élargir toutes les parties de la fiche'), key: 'vbm-organise', run: () => c.page.querySelector('[data-h-village-layout]')?.click()});
        UI().menuAt?.(btn, rows, {title: name, id: 'village:bloc'});
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-vbm-more]');
        if (b) { e.preventDefault(); e.stopPropagation(); menu(b); return; }
        if (e.target.closest?.('[data-vbm-unown]')) { e.preventDefault(); unown(); }
    });

    ext.villageBlocs = {host, decorate, overlay, askSize, askHide, toBasket, unown, menu, KEYS: [XKEY, PREF], exception: vk => getX(vk)};
})();
