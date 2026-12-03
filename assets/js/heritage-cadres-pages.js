/* LCNDA — 🖼 « Cadres… » partout : le trait, la couleur, le style, les coins, l'ombre et l'espace des cadres d'une page (cartes,
 * cadres des personnes, panneaux, blocs) que rien d'autre ne permettait de régler. Le même panneau partout (ext.cadres.editor).
 *  - « 🖼 Cadres… » dans le ⋯ de l'en-tête de la page (data-ph-more : app-pages.js la range toujours dans ⋯) ;
 *  - « 🖼 Cadres de l'onglet » dans la fenêtre « ⚙️ Réglages de l'onglet » (la même chose, au même endroit gardée) ;
 *  - plusieurs sortes de cadres sur la page : un petit menu « Quels cadres ? » d'abord ; « ↺ Comme au départ » ;
 *  - 🖼 « Cadre de cette carte… » dans le ⋯ d'une carte (menu de l'app ou ⋯ d'une vignette) : son cadre à elle, par-dessus celui
 *    de la page ; « ↺ Comme les autres » le retire ;
 *  - gardé dans localStorage « genealogie-cadres-pages » = {page: {sorte: style, 'i:sorte:clé': style}} (aussi dans le défaut du site) ;
 *    page = l'onglet (et la liste, la recherche… ouverte) ;
 *  - posé en direct (ext.cadres.apply) à chaque fois que la page se redessine ;
 *  - mode consultation (body.is-kiosk, LCNDA_GUEST) : le style se voit, rien pour le changer.
 * Les écrans qui ont déjà leur 🖌 (fiches, fiche d'une personne, tableau de bord, livrets, rapports, enquête, Réglages) n'en ont pas.
 * API : LCNDA_EXT.cadresPages = {KINDS, KEY, read(), write(table), current(), paint(), edit(sorte, ancre), editItem(el, ancre), reset(), open(btn)}
 * Essai : tests/test-cadres-partout.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const A = () => window.LCNDA_APP || {};
    const C = () => ext.cadres || null;
    const KEY = 'genealogie-cadres-pages';
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');

    /** les sortes de cadres : [clé, libellé, sélecteur] — une page ne propose que celles qu'elle montre */
    const KINDS = [
        ['person', 'Les cadres des personnes', '.ui-person-card, .ui-person-tb, .h-gap-card'],
        ['groups', 'Les groupes (services d’archives, communes…)', '.h-gaps-group'],
        ['cards', 'Les cartes', '.ui-card, .ui-item-card, .dgo-card, .timeline-card, .h-tr-card, .tq-card, .jv-card'],
        ['panels', 'Les panneaux', '.maintenance-panel, .dr-box, .h-dna-law, .map-legend, .map-caption, .ui-notice'],
        ['blocks', 'Les blocs', 'section.card:not(.dashboard-widget), article.card:not(.dashboard-widget)'],
    ];
    /** les écrans qui ont déjà leur propre 🖌 (ou qui sont des réglages) */
    const OWN = '.person-page, .dashboard-page, .investigation-detail, .h-fi, .h-booklet, .h-booklets, .h-rapports';
    const SKIP_MODULES = ['maintenance'];

    const read = () => { try { const t = JSON.parse(localStorage.getItem(KEY) || '{}'); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; } catch (_) { return {}; } };
    /** garde la table validée (rien de réglé : la clé est retirée) */
    const write = t => {
        const out = {};
        Object.entries(t || {}).forEach(([pg, m]) => { if (!/^[A-Za-z0-9_:.-]{1,80}$/.test(pg)) return; const c = C()?.cleanMap ? C().cleanMap(m) : {}; if (Object.keys(c).length) out[pg] = c; });
        try { if (Object.keys(out).length) localStorage.setItem(KEY, JSON.stringify(out)); else localStorage.removeItem(KEY); } catch (_) {}
        return out;
    };
    const ws = () => document.getElementById('workspace');
    const safe = v => String(v ?? '').replace(/[^A-Za-z0-9_.-]+/g, '_').slice(0, 40);
    /** la page ouverte : {id, label, root, kinds: [[clé, libellé, sélecteur]…]} ; null = rien à régler ici */
    function current() {
        const w = ws(), st = A().state || {}; if (!w) return null;
        const mod = st.module || ''; if (!mod || SKIP_MODULES.includes(mod)) return null;
        const root = w.querySelector(':scope > .page, :scope > section, :scope > article, :scope > div') || w;
        if (w.querySelector(OWN)) return null;
        const sub = mod === 'listes' ? st.listType : mod === 'recherche' ? st.researchKind : '';
        const id = safe(sub ? `${mod}.${sub}` : mod);
        const h2 = (w.querySelector('.page-header h2, h2')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);
        const kinds = KINDS.filter(([, , sel]) => els(root, sel).length);
        return {id, label: h2 || T('Cette page'), root, kinds};
    }
    const els = (root, sel) => (root ? [...root.querySelectorAll(sel)].filter(el => !el.closest('dialog, .cadre-pop, .page-header, .ui-actmenu')) : []);
    /** la clé d'une carte : son premier attribut data-* qui ressemble à un identifiant (data-dgo-card="12" → « dgo-card.12 ») */
    function itemKey(el) {
        for (const a of el.attributes) {
            if (!a.name.startsWith('data-') || /^data-(cadre|ui|lc|i18n|ph)/.test(a.name) || !a.value || a.value.length > 40) continue;
            return safe(`${a.name.slice(5)}.${a.value}`);
        }
        return '';
    }
    const kindOf = (pg, el) => pg?.kinds.find(([, , sel]) => el.matches(sel)) || null;
    const ikey = (k, key) => `i:${k}:${key}`.slice(0, 80);

    /** pose les styles gardés sur les cadres de la page (et retire ceux qu'on a posés avant et qui ne sont plus réglés) */
    function paint() {
        const K = C(); if (!K) return;
        const pg = current(), w = ws(); if (!w) return;
        const t = pg ? K.cleanMap(read()[pg.id] || {}) : {};
        const seen = new Set();
        if (pg) pg.kinds.forEach(([k, , sel]) => {
            els(pg.root, sel).forEach(el => {
                if (seen.has(el)) return; seen.add(el);
                const key = itemKey(el), own = key ? t[ikey(k, key)] : null;
                const st = own ? K.merge(t[k], own) : t[k];
                if (st && !K.isEmpty(st)) { const sig = JSON.stringify(st); if (el.dataset.cadrePg !== sig) { K.apply(el, st); el.dataset.cadrePg = sig; } }
                else if (el.dataset.cadrePg) { K.apply(el, {}); delete el.dataset.cadrePg; }
            });
        });
        w.querySelectorAll('[data-cadre-pg]').forEach(el => { if (!seen.has(el)) { K.apply(el, {}); delete el.dataset.cadrePg; } });
        // l'entrée « 🖼 Cadres… » dans le ⋯ de l'en-tête
        const has = w.querySelector('[data-cadres-page]');
        if (!pg || !pg.kinds.length || ro()) { has?.remove(); return; }
        if (has && has.dataset.cadresPage === pg.id) return;
        has?.remove();
        const acts = w.querySelector('.page-header .page-actions') || w.querySelector('.page-header');
        if (!acts) return;
        const menu = acts.querySelector(':scope > details.ui-ph-more .ui-ph-menu');
        (menu || acts).insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-cadres-page="${esc(pg.id)}" data-ph-more title="${esc(T('Le trait, la couleur, les coins et l’ombre des cadres de cette page'))}">🖼 ${esc(T('Cadres…'))}</button>`);
    }
    let queued = false;
    const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { paint(); } catch (e) { console.error(e); } }); };

    function undo(msg, before) {
        const after = read();
        const put = t => { write(t); paint(); };
        if (A().undoToast) A().undoToast(msg, {undo: () => put(before), redo: () => put(after)});
    }
    const saver = (pg, k) => st => { const K = C(), t = read(); t[pg.id] = t[pg.id] || {}; if (K.isEmpty(st)) delete t[pg.id][k]; else t[pg.id][k] = K.clean(st); write(t); paint(); };
    /** le panneau commun pour une sorte de cadres de la page */
    function edit(k, anchor) {
        const pg = current(), K = C(); if (!pg || !K || ro()) return null;
        const kind = pg.kinds.find(x => x[0] === k) || pg.kinds[0]; if (!kind) return null;
        const before = read();
        return K.editor(anchor, (before[pg.id] || {})[kind[0]] || {}, saver(pg, kind[0]), {
            title: T(kind[1]), head: kind[0] === 'person' || kind[0] === 'blocks', preview: () => els(pg.root, kind[2]),
            onClose: (st, changed) => { if (changed) undo(T('Cadres de la page changés'), before); }});
    }
    /** 🖼 le cadre d'une seule carte (par-dessus celui de la page) */
    function editItem(el, anchor) {
        const pg = current(), K = C(); if (!pg || !K || ro() || !el) return null;
        const kind = kindOf(pg, el), key = itemKey(el); if (!kind || !key) return null;
        const before = read(), k = ikey(kind[0], key), base = (before[pg.id] || {})[kind[0]] || null;
        const name = (el.querySelector('.ui-card-name, .dgo-name, .ui-person-card-name, .h-gap-card-name, h3, h4, strong, b')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);
        return K.editor(anchor || el, (before[pg.id] || {})[k] || {}, saver(pg, k), {
            title: name || T('Cette carte'), base, head: kind[0] === 'person' || kind[0] === 'blocks', preview: () => [el],
            onClose: (st, changed) => { if (changed) undo(T('Cadre de « {nm} » changé', {nm: name || T('Cette carte')}), before); }});
    }
    function dropItem(el) {
        const pg = current(); if (!pg || ro()) return;
        const kind = kindOf(pg, el), key = itemKey(el); if (!kind || !key) return;
        const before = read(), t = read(), k = ikey(kind[0], key); if (!t[pg.id]?.[k]) return;
        delete t[pg.id][k]; write(t); paint(); undo(T('Cadre de la carte remis comme les autres'), before);
    }
    const hasOwn = el => { const pg = current(); const kind = pg && kindOf(pg, el), key = itemKey(el); return !!(kind && key && read()[pg.id]?.[ikey(kind[0], key)]); };
    /** « ↺ Comme au départ » : tous les cadres de la page reviennent comme avant */
    function reset() {
        const pg = current(); if (!pg) return;
        const before = read(); if (!before[pg.id]) return;
        const t = read(); delete t[pg.id]; write(t); paint();
        undo(T('Cadres de la page remis comme au départ'), before);
    }
    function open(btn) {
        const pg = current(); if (!pg || !pg.kinds.length) { A().toast?.(T('Pas de cadre à régler sur cette page.'), 'info'); return; }
        const det = btn.closest('details'); const anchor = det?.querySelector('summary') || btn;
        if (det) det.open = false;
        const set = read()[pg.id] || {};
        const items = pg.kinds.map(([k, l]) => ({icon: set[k] ? '🖌' : '▫', label: T(l), help: set[k] ? C().label(set[k]) : '', run: () => edit(k, anchor)}));
        items.push('-', {icon: '↺', label: T('Comme au départ'), disabled: !Object.keys(set).length, run: reset});
        if (window.LCNDA_UI?.menuAt) window.LCNDA_UI.menuAt(anchor, items, {title: T('Quels cadres ?')});
        else edit(pg.kinds[0][0], anchor);
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-cadres-page], [data-cadres-tab]'); if (b) { e.preventDefault(); e.stopPropagation(); if (!ro()) open(b); return; }
        const it = e.target.closest?.('[data-cadres-item]'); if (!it) return;
        e.preventDefault(); e.stopPropagation(); if (ro()) return;
        const el = it.__cadreEl; const det = it.closest('details'); if (det) det.open = false;
        if (it.dataset.cadresItem === 'drop') dropItem(el); else editItem(el, det?.querySelector('summary') || el);
    }, true);

    /* ── 🖼 dans le ⋯ d'une carte : le menu de l'app (UI.menuAt) et le ⋯ d'une vignette (details.ui-card-more) ── */
    const cardOf = anchor => { if (!(anchor instanceof Element) || ro()) return null; const pg = current(); if (!pg) return null; const sel = pg.kinds.map(x => x[2]).join(', '); const el = sel ? anchor.closest(sel) : null; return el && itemKey(el) && ws()?.contains(el) ? el : null; };
    const wrapMenu = () => {
        const UI = window.LCNDA_UI; if (!UI?.menuAt || UI.menuAt.__cadres) return;
        const orig = UI.menuAt;
        UI.menuAt = function (anchor, items, opts) {
            try {
                const el = cardOf(anchor);
                if (el && Array.isArray(items)) items = [...items, '-', {icon: '🖼', label: T('Cadre de cette carte…'), run: () => editItem(el, anchor)}, ...(hasOwn(el) ? [{icon: '↺', label: T('Comme les autres'), help: T('Retirer le cadre propre à cette carte'), run: () => dropItem(el)}] : [])];
            } catch (e) { console.error(e); }
            return orig.call(this, anchor, items, opts);
        };
        UI.menuAt.__cadres = true;
    };
    document.addEventListener('toggle', e => {
        const d = e.target; if (!d?.matches?.('details.ui-card-more, details.ui-more') || !d.open) return;
        const menu = d.querySelector('.ui-ph-menu'); const el = cardOf(d); if (!menu || !el) return;
        menu.querySelectorAll('[data-cadres-item]').forEach(x => x.remove());
        menu.insertAdjacentHTML('beforeend', `<button type="button" data-cadres-item="edit">🖼 ${esc(T('Cadre de cette carte…'))}</button>${hasOwn(el) ? `<button type="button" data-cadres-item="drop">↺ ${esc(T('Comme les autres'))}</button>` : ''}`);
        menu.querySelectorAll('[data-cadres-item]').forEach(x => { x.__cadreEl = el; });
    }, true);

    /* ── « ⚙️ Réglages de l'onglet » : la ligne « 🖼 Cadres de l'onglet » ── */
    const TAB_RE = /R[ée]glages de l[’']onglet/i;
    function tabRow(dlg) {
        if (!dlg || dlg.querySelector('[data-cadres-tab]') || ro()) return;
        const head = dlg.querySelector('h1, h2, h3, .modal-title, header'); if (!head || !TAB_RE.test(head.textContent || '')) return;
        const pg = current(); if (!pg) return;
        const row = document.createElement('div'); row.className = 'cadres-tab-row';
        row.innerHTML = `<div><b>🖼 ${esc(T('Cadres de l’onglet'))}</b><small class="muted">${esc(T('Le trait, la couleur, les coins et l’ombre des cadres de cet onglet (aussi dans le ⋯ de la page).'))}</small></div><button type="button" class="button small secondary" data-cadres-tab="${esc(pg.id)}">🖌 ${esc(T('Régler…'))}</button>`;
        const foot = dlg.querySelector('.modal-actions, .modal-foot, footer, menu');
        const body = foot?.parentElement || dlg.querySelector('form') || dlg;
        if (foot) body.insertBefore(row, foot); else body.appendChild(row);
    }
    const scanDialogs = () => document.querySelectorAll('dialog[open]').forEach(tabRow);

    const watch = () => {
        const w = ws(); if (!w) { setTimeout(watch, 400); return; }
        new MutationObserver(schedule).observe(w, {childList: true, subtree: true});
        let dq = false; new MutationObserver(() => { if (dq) return; dq = true; requestAnimationFrame(() => { dq = false; scanDialogs(); }); }).observe(document.body, {childList: true, subtree: false, attributes: true, attributeFilter: ['open'], attributeOldValue: false});
        document.addEventListener('lcnda:dialog-open', scanDialogs);
        wrapMenu(); schedule();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
    window.addEventListener('load', wrapMenu);
    window.addEventListener('storage', e => { if (e.key === KEY) schedule(); });

    ext.cadresPages = {KINDS, KEY, read, write, current, paint, edit, editItem, dropItem, reset, open, itemKey};
})();
