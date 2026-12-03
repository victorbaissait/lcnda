/* LCNDA — 🖼 « Cadres… » dans le ⋯ des pages : le trait, la couleur, le style, les coins, l'ombre et l'espace des cadres d'une page
 * (cartes, blocs, panneaux) que rien d'autre ne permettait de régler. Le même panneau partout (ext.cadres.editor, heritage-cadres.js).
 *  - une entrée « 🖼 Cadres… » rangée dans le ⋯ de l'en-tête de la page (data-ph-more : app-pages.js la met toujours dans ⋯) ;
 *  - une page qui a plusieurs sortes de cadres : un petit menu « Quels cadres ? » d'abord, puis le panneau ; « ↺ Comme au départ » ;
 *  - gardé dans localStorage « genealogie-cadres-pages » = {page: {sorte: style}} (aussi dans le défaut du site : SITE_DEFAULT_KEYS) ;
 *  - posé en direct (apply) sur les cadres de la page, à chaque fois qu'elle se redessine ;
 *  - mode consultation (body.is-kiosk, LCNDA_GUEST) : le style se voit, l'entrée n'est pas là.
 * Les pages qui ont déjà leur 🖌 (fiches, fiche d'une personne, tableau de bord, livrets, rapports, enquête…) ne sont pas ici.
 * API : LCNDA_EXT.cadresPages = {PAGES, KEY, read(), write(table), current(), paint(), edit(sorte, ancre), reset()}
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

    /** les pages : id (clé gardée), label, root (ce qui dit qu'on y est, dans #workspace), test() facultatif, kinds [[clé, libellé, sélecteur, {head}]] */
    const PAGES = [
        {id: 'gaps', label: 'Que manque-t-il ?', root: '.page.h-gaps', kinds: [['person', 'Les cadres des personnes', '.h-gap-card'], ['group', 'Les groupes (services d’archives, communes…)', '.h-gaps-group']]},
    ];
    ext.cadresPagesAdd = (...defs) => { defs.forEach(d => { if (d && d.id && !PAGES.some(p => p.id === d.id)) PAGES.push(d); }); schedule(); };

    const read = () => { try { const t = JSON.parse(localStorage.getItem(KEY) || '{}'); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; } catch (_) { return {}; } };
    /** garde la table validée (rien de réglé : la clé est retirée) */
    const write = t => {
        const out = {};
        Object.entries(t || {}).forEach(([pg, m]) => { if (!/^[a-z0-9_-]{1,40}$/i.test(pg)) return; const c = C()?.cleanMap ? C().cleanMap(m) : {}; if (Object.keys(c).length) out[pg] = c; });
        try { if (Object.keys(out).length) localStorage.setItem(KEY, JSON.stringify(out)); else localStorage.removeItem(KEY); } catch (_) {}
        return out;
    };
    const ws = () => document.getElementById('workspace');
    const current = () => { const w = ws(); if (!w) return null; return PAGES.find(p => w.querySelector(p.root) && (!p.test || p.test())) || null; };
    const els = (pg, sel) => { const w = ws(); if (!w) return []; const r = w.querySelector(pg.root) || w; return [...r.querySelectorAll(sel)].filter(el => !el.closest('dialog, .cadre-pop')); };

    /** pose les styles gardés sur les cadres de la page (et retire ceux qu'on a posés avant et qui ne sont plus réglés) */
    function paint() {
        const pg = current(), K = C(); if (!K) return;
        const t = pg ? (read()[pg.id] || {}) : {};
        if (pg) pg.kinds.forEach(([k, , sel]) => {
            const st = K.cleanMap({[k]: t[k]})[k];
            els(pg, sel).forEach(el => {
                if (st) { const sig = JSON.stringify(st); if (el.dataset.cadrePg !== sig) { K.apply(el, st); el.dataset.cadrePg = sig; } }
                else if (el.dataset.cadrePg) { K.apply(el, {}); delete el.dataset.cadrePg; }
            });
        });
        // l'entrée « 🖼 Cadres… » dans le ⋯ de l'en-tête
        const w = ws(); if (!w) return;
        const has = w.querySelector('[data-cadres-page]');
        if (!pg || ro()) { has?.remove(); return; }
        if (has && has.dataset.cadresPage === pg.id) return;
        has?.remove();
        const acts = w.querySelector(`${pg.root} .page-header .page-actions, ${pg.root} > .page-header`) || (pg.host ? w.querySelector(pg.host) : null);
        if (!acts) return;
        const menu = acts.querySelector(':scope > details.ui-ph-more .ui-ph-menu');
        (menu || acts).insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-cadres-page="${esc(pg.id)}" data-ph-more title="${esc(T('Le trait, la couleur, les coins et l’ombre des cadres de cette page'))}">🖼 ${esc(T('Cadres…'))}</button>`);
    }
    let queued = false;
    const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { paint(); } catch (e) { console.error(e); } }); };

    /** le panneau commun pour une sorte de cadres de la page */
    function edit(k, anchor) {
        const pg = current(), K = C(); if (!pg || !K || ro()) return null;
        const kind = pg.kinds.find(x => x[0] === k) || pg.kinds[0]; if (!kind) return null;
        const before = read();
        const save = st => { const t = read(); t[pg.id] = t[pg.id] || {}; if (K.isEmpty(st)) delete t[pg.id][kind[0]]; else t[pg.id][kind[0]] = K.clean(st); write(t); paint(); };
        return K.editor(anchor, (before[pg.id] || {})[kind[0]] || {}, save, {
            title: `${T(pg.label)} · ${T(kind[1])}`, head: !!kind[3]?.head, preview: () => els(pg, kind[2]),
            onClose: (st, changed) => { if (!changed) return; undo(T('Cadres de la page changés'), before); }});
    }
    function undo(msg, before) {
        const after = read();
        const put = t => { write(t); paint(); };
        if (A().undoToast) A().undoToast(msg, {undo: () => put(before), redo: () => put(after)});
    }
    /** « ↺ Comme au départ » : tous les cadres de la page reviennent comme avant */
    function reset() {
        const pg = current(); if (!pg) return;
        const before = read(); if (!before[pg.id]) return;
        const t = read(); delete t[pg.id]; write(t); paint();
        undo(T('Cadres de la page remis comme au départ'), before);
    }
    function open(btn) {
        const pg = current(); if (!pg) return;
        const det = btn.closest('details'); const anchor = det?.querySelector('summary') || btn;
        if (det) det.open = false;
        const set = read()[pg.id] || {};
        if (pg.kinds.length === 1 && !Object.keys(set).length) { edit(pg.kinds[0][0], anchor); return; }
        const items = pg.kinds.map(([k, l]) => ({icon: set[k] ? '🖌' : '▫', label: T(l), help: set[k] ? C().label(set[k]) : '', run: () => edit(k, anchor)}));
        items.push('-', {icon: '↺', label: T('Comme au départ'), disabled: !Object.keys(set).length, run: reset});
        if (window.LCNDA_UI?.menuAt) window.LCNDA_UI.menuAt(anchor, items, {title: T('Quels cadres ?')});
        else edit(pg.kinds[0][0], anchor);
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-cadres-page]'); if (!b) return;
        e.preventDefault(); e.stopPropagation(); if (ro()) return; open(b);
    }, true);
    const watch = () => {
        const w = ws(); if (!w) { setTimeout(watch, 400); return; }
        new MutationObserver(schedule).observe(w, {childList: true, subtree: true});
        schedule();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
    window.addEventListener('storage', e => { if (e.key === KEY) schedule(); });

    ext.cadresPages = {PAGES, KEY, read, write, current, paint, edit, reset, open};
})();
