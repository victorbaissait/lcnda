/* LCNDA — ⭐ Les favoris et les ensembles de la galerie des diagrammes (« Nouveau diagramme », « Changer de type »,
 *  « 📊 Partir des données » → « Le bon dessin ») : la même rangée d'onglets partout.
 *  - ⭐ Favoris : l'étoile de chaque vignette (☆ / ★, au clavier aussi) ;
 *  - mes ensembles à moi (« Mes cartes », « Pour le livret ») : un nom, une icône facultative, des dessins dans l'ordre choisi
 *    (glisser, ou ↑ ↓ dans « ↕ Ranger ») ; ⋯ d'une vignette → « Ajouter à l'ensemble… », « ＋ Nouvel ensemble… » ;
 *    ✎ Renommer, ⧉ Dupliquer, 🗑 Supprimer (↶ Annuler, jamais de question) ;
 *  - ⚙ Onglets : l'ordre des onglets (glisser, ↑ ↓), montrer ou masquer chacun (« Tous » reste toujours), l'onglet ouvert au départ
 *    (« ⭐ Ouvrir sur cet onglet » ; « Tous » au départ).
 *  Réglage : localStorage « genealogie-diagram-ensembles » (gardé aussi dans le défaut du site : SITE_DEFAULT_KEYS) =
 *    {v: 1, fav: [id], sets: [{id: 'e_…', name, icon, items: [id]}], order: ['fav', 'e_…', 'all'], hidden: ['fav' | 'e_…'], def: 'all'}
 *  Un dessin = l'identifiant d'un type de la galerie (heritage-diagram-kinds.js : « kind », « kind:layout », « kind:preset »).
 *  Tout ce qui est lu est vérifié (un JSON abîmé ne casse rien) ; un dessin qui n'existe plus est simplement sauté.
 *  API : LCNDA_EXT.diagramSets = {KEY, load, save, clean, view, render, wrap, attach, isFav, toggleFav, createSet}
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A()?.toast?.(m, k);
    const KEY = 'genealogie-diagram-ensembles';
    const MAX_SETS = 60, MAX_ITEMS = 400;

    /* ═════════ Le réglage : lu, vérifié, écrit ═════════ */
    const okId = v => typeof v === 'string' && v.length > 0 && v.length <= 120 && /^[\w:.-]+$/.test(v);
    const okSet = v => typeof v === 'string' && /^e_[a-z0-9]{1,24}$/.test(v);
    const uniq = a => [...new Set(a)];
    const ids = a => (Array.isArray(a) ? uniq(a.filter(okId)).slice(0, MAX_ITEMS) : []);
    const cleanName = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) : '');
    const cleanIcon = v => (typeof v === 'string' ? Array.from(v.replace(/<[^>]*>/g, '').replace(/[\s<>&"'`]/g, '')).slice(0, 4).join('') : '');
    function clean(raw) {
        const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
        const sets = [], seen = new Set();
        (Array.isArray(o.sets) ? o.sets : []).forEach(s => {
            if (!s || typeof s !== 'object' || !okSet(s.id) || seen.has(s.id) || sets.length >= MAX_SETS) return;
            seen.add(s.id); sets.push({id: s.id, name: cleanName(s.name), icon: cleanIcon(s.icon), items: ids(s.items)});
        });
        const valid = new Set(['fav', 'all', ...sets.map(s => s.id)]);
        const order = uniq((Array.isArray(o.order) ? o.order : []).filter(x => typeof x === 'string' && valid.has(x)));
        if (!order.includes('fav')) order.unshift('fav');
        sets.forEach(s => { if (order.includes(s.id)) return; const i = order.indexOf('all'); if (i >= 0) order.splice(i, 0, s.id); else order.push(s.id); });
        if (!order.includes('all')) order.push('all');
        const hidden = uniq((Array.isArray(o.hidden) ? o.hidden : []).filter(x => typeof x === 'string' && valid.has(x) && x !== 'all'));
        const def = typeof o.def === 'string' && valid.has(o.def) && !hidden.includes(o.def) ? o.def : 'all';
        return {v: 1, fav: ids(o.fav), sets, order, hidden, def};
    }
    let memo = {txt: undefined, st: null}; // la même chaîne : pas relue (une vignette sur 200 demande si elle est en favori)
    function load() {
        let txt = null; try { txt = localStorage.getItem(KEY); } catch (_) { txt = null; }
        if (txt === memo.txt && memo.st) return JSON.parse(JSON.stringify(memo.st));
        let raw = null;
        try { raw = JSON.parse(txt || 'null'); } catch (_) { raw = null; }
        memo = {txt, st: clean(raw)};
        return JSON.parse(JSON.stringify(memo.st));
    }
    function save(st) {
        const c = clean(st);
        try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) {}
        try { window.dispatchEvent(new CustomEvent('lcnda:diagram-sets')); } catch (_) {}
        return c;
    }
    const change = fn => { const st = load(); const r = fn(st); save(st); return r; };
    const setOf = (st, id) => st.sets.find(s => s.id === id) || null;
    const listOf = (st, tab) => (tab === 'fav' ? st.fav : setOf(st, tab)?.items || null);
    const newId = st => { let id; do id = 'e_' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6); while (setOf(st, id)); return id; };
    const visibleTabs = st => st.order.filter(id => !st.hidden.includes(id));
    const tabName = (st, id) => (id === 'fav' ? T('Favoris') : id === 'all' ? T('Tous') : setOf(st, id)?.name || T('Sans nom'));
    const tabIcon = (st, id) => (id === 'fav' ? '⭐' : id === 'all' ? '' : setOf(st, id)?.icon || '');
    const tabLabel = (st, id) => `${tabIcon(st, id) ? tabIcon(st, id) + ' ' : ''}${tabName(st, id)}`;

    const isFav = id => load().fav.includes(id);
    const toggleFav = id => change(st => { const i = st.fav.indexOf(id); if (i >= 0) st.fav.splice(i, 1); else st.fav.push(id); return i < 0; });
    /** déplace un élément d'une liste à la place d'un autre (glisser) */
    const moveTo = (list, id, to) => { const a = list.indexOf(id), b = list.indexOf(to); if (a < 0 || b < 0 || a === b) return false; list.splice(a, 1); list.splice(b, 0, id); return true; };
    /** d'un cran, en sautant ce qui n'est pas montré ici (has) */
    const moveBy = (list, id, d, has = () => true) => { const vis = list.filter(x => x === id || has(x)), i = vis.indexOf(id), to = vis[i + d]; return i >= 0 && to !== undefined ? moveTo(list, id, to) : false; };
    function createSet(name, icon = '', items = []) {
        return change(st => {
            if (st.sets.length >= MAX_SETS) return null;
            const s = {id: newId(st), name: cleanName(name) || T('Mon ensemble'), icon: cleanIcon(icon), items: ids(items)};
            st.sets.push(s); const i = st.order.indexOf('all'); st.order.splice(i >= 0 ? i : st.order.length, 0, s.id); return s;
        });
    }

    /* ═════════ Une petite fenêtre : le nom et l'icône d'un ensemble ═════════ */
    function askSet({title, name = '', icon = '', ok}) {
        return new Promise(resolve => {
            const dlg = document.createElement('dialog'); dlg.className = 'modal small-modal dgs-ask';
            dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><h2>${esc(title)}</h2></div><button class="icon-button" type="button" data-dgs-x aria-label="${esc(T('Annuler'))}">×</button></div>
                <div class="form-grid one-column"><label>${esc(T('Nom de l’ensemble'))}<input name="name" maxlength="60" autocomplete="off" required placeholder="${esc(T('ex. Mes cartes, Pour le livret'))}"></label>
                <label>${esc(T('Icône (facultative)'))}<input name="icon" maxlength="8" autocomplete="off" placeholder="${esc(T('ex. 🗺️'))}"></label></div>
                <div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-dgs-x>${esc(T('Annuler'))}</button><button class="button" type="submit" data-dgs-ok>${esc(ok)}</button></div></form>`;
            document.body.appendChild(dlg);
            const n = dlg.querySelector('[name=name]'), ic = dlg.querySelector('[name=icon]'); n.value = name; ic.value = icon;
            let answer = null;
            dlg.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const v = cleanName(n.value); if (!v) { n.focus(); return; } answer = {name: v, icon: cleanIcon(ic.value)}; dlg.close(); });
            dlg.querySelectorAll('[data-dgs-x]').forEach(b => b.addEventListener('click', () => dlg.close()));
            dlg.addEventListener('close', () => { dlg.remove(); resolve(answer); });
            dlg.showModal(); n.focus(); n.select();
        });
    }

    /* ═════════ L'affichage ═════════ */
    /** l'état d'une galerie ouverte : l'onglet montré (celui du départ : « Tous » sauf choix), le panneau ⚙, « ↕ Ranger » */
    const view = () => ({tab: load().def, panel: false, arrange: false});
    const fixTab = (st, v) => { if (!visibleTabs(st).includes(v.tab)) { v.tab = visibleTabs(st).includes(st.def) ? st.def : 'all'; v.arrange = false; } };

    /** la vignette d'un dessin, avec ☆ et ⋯ (inner : le bouton de la vignette, déjà fait par la galerie) */
    function wrap(inner, id, label, v) {
        const st = load(), on = st.fav.includes(id), drag = v && v.tab !== 'all' && !!listOf(st, v.tab);
        return `<div class="dgs-tw" data-dgs-item="${esc(id)}"${drag ? ` draggable="true" data-dgs-drag="item:${esc(id)}"` : ''}>${inner}<span class="dgs-acts">`
            + `<button type="button" class="dgs-star${on ? ' is-on' : ''}" data-dgs-star="${esc(id)}" aria-pressed="${on}" aria-label="${esc(on ? T('Retirer « {name} » des favoris', {name: label}) : T('Ajouter « {name} » aux favoris', {name: label}))}" title="${esc(on ? T('Retirer des favoris') : T('Ajouter aux favoris'))}">${on ? '★' : '☆'}</button>`
            + `<button type="button" class="dgs-more" data-dgs-more="${esc(id)}" aria-haspopup="menu" aria-label="${esc(T('Plus d’actions pour « {name} »', {name: label}))}" title="${esc(T('Favoris, ensembles'))}">⋯</button></span></div>`;
    }
    function panelHtml(st) {
        const rows = st.order.map((id, i) => {
            const shown = !st.hidden.includes(id), isSet = !!setOf(st, id), nm = tabLabel(st, id);
            return `<li class="dgs-prow" data-dgs-row="${esc(id)}" draggable="true" data-dgs-drag="tab:${esc(id)}"><span class="dgs-grip" aria-hidden="true">⠿</span><span class="dgs-pname">${esc(nm)}</span>
                <span class="dgs-pacts"><button type="button" class="icon-button small" data-dgs-tabup="${esc(id)}" aria-label="${esc(T('Monter « {name} »', {name: nm}))}"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" class="icon-button small" data-dgs-tabdown="${esc(id)}" aria-label="${esc(T('Descendre « {name} »', {name: nm}))}"${i === st.order.length - 1 ? ' disabled' : ''}>↓</button>
                <label class="ui-toggle dgs-show"><input type="checkbox" data-dgs-show="${esc(id)}"${shown ? ' checked' : ''}${id === 'all' ? ' disabled' : ''} aria-label="${esc(T('Montrer l’onglet « {name} »', {name: nm}))}"><i></i>${esc(T('Montrer'))}</label>
                <button type="button" class="icon-button small dgs-defbtn${st.def === id ? ' is-on' : ''}" data-dgs-def="${esc(id)}" aria-pressed="${st.def === id}" aria-label="${esc(T('Ouvrir sur « {name} »', {name: nm}))}" title="${esc(T('⭐ Ouvrir sur cet onglet'))}"${shown ? '' : ' disabled'}>${st.def === id ? '★' : '☆'}</button>
                ${isSet ? `<button type="button" class="icon-button small" data-dgs-ren="${esc(id)}" aria-label="${esc(T('Renommer « {name} »', {name: nm}))}">✎</button><button type="button" class="icon-button small" data-dgs-dup="${esc(id)}" aria-label="${esc(T('Dupliquer « {name} »', {name: nm}))}">⧉</button><button type="button" class="icon-button small" data-dgs-del="${esc(id)}" aria-label="${esc(T('Supprimer « {name} »', {name: nm}))}">🗑</button>` : ''}</span></li>`;
        }).join('');
        return `<div class="dgs-panel" data-dgs-panel data-ord-off data-dnd-off role="region" aria-label="${esc(T('Onglets'))}"><p class="ui-hint">${esc(T('Glisse une ligne ou utilise ↑ ↓ pour ranger les onglets. « Montrer » décoché : l’onglet disparaît (il revient ici). ★ : l’onglet ouvert au départ. « Tous » reste toujours.'))}</p>
            <ol class="dgs-plist">${rows}</ol><div class="dgs-pfoot"><button type="button" class="button small secondary" data-dgs-new>${esc(T('＋ Nouvel ensemble…'))}</button></div></div>`;
    }
    // data-ord-off / data-dnd-off : ces listes ont déjà leur ⠿ et leur glisser (heritage-dnd.js ne pose pas les siens)
    /** la rangée d'onglets, le panneau ⚙, les outils de l'onglet, puis son contenu.
     *  o : {has(id), tile(id) → HTML (déjà passé par wrap), list(html) → la grille, all() → le contenu de « Tous », nAll, label(id)} */
    function render(v, o) {
        const st = load(); fixTab(st, v);
        const count = id => (id === 'all' ? Number(o.nAll) || 0 : (listOf(st, id) || []).filter(x => o.has(x)).length);
        const tabs = visibleTabs(st).map(id => `<button type="button" role="tab" class="dgs-tab${v.tab === id ? ' is-active' : ''}" data-dgs-tab="${esc(id)}" aria-selected="${v.tab === id}" tabindex="${v.tab === id ? 0 : -1}" draggable="true" data-dgs-drag="tab:${esc(id)}">${esc(tabLabel(st, id))} <span class="dgs-n">(${count(id)})</span></button>`).join('');
        const list = listOf(st, v.tab), isSet = !!setOf(st, v.tab), here = list ? list.filter(x => o.has(x)) : [];
        const tools = [
            v.tab === st.def ? `<span class="dgs-isdef">✓ ${esc(T('S’ouvre sur cet onglet'))}</span>` : `<button type="button" class="link-button" data-dgs-def="${esc(v.tab)}">${esc(T('⭐ Ouvrir sur cet onglet'))}</button>`,
            list && here.length > 1 ? `<button type="button" class="link-button" data-dgs-arrange aria-pressed="${v.arrange}">${esc(v.arrange ? T('✓ Fini de ranger') : T('↕ Ranger'))}</button>` : '',
            isSet ? `<button type="button" class="link-button" data-dgs-ren="${esc(v.tab)}">${esc(T('✎ Renommer'))}</button><button type="button" class="link-button" data-dgs-dup="${esc(v.tab)}">${esc(T('⧉ Dupliquer'))}</button>` : '',
            v.tab !== 'all' ? `<button type="button" class="link-button" data-dgs-hide="${esc(v.tab)}">${esc(T('Masquer l’onglet'))}</button>` : '',
            isSet ? `<button type="button" class="link-button dgs-danger" data-dgs-del="${esc(v.tab)}">${esc(T('🗑 Supprimer l’ensemble'))}</button>` : '',
        ].filter(Boolean).join('');
        let body;
        if (!list) body = o.all();
        else if (!here.length) body = `<p class="dgs-empty">${esc(v.tab === 'fav' ? T('Pas encore de favori. Clique ☆ sur une vignette (onglet « Tous ») pour la garder ici.') : T('Cet ensemble est vide. Pour y ranger un dessin : onglet « Tous », bouton ⋯ de sa vignette → « Ajouter à l’ensemble… ».'))}</p>`;
        else if (v.arrange) body = `<ol class="dgs-order" data-ord-off data-dnd-off aria-label="${esc(T('Ordre des dessins'))}">${here.map((id, i) => `<li data-dgs-item="${esc(id)}" draggable="true" data-dgs-drag="item:${esc(id)}"><span class="dgs-grip" aria-hidden="true">⠿</span><span class="dgs-pname">${esc(o.label(id))}</span><span class="dgs-pacts"><button type="button" class="icon-button small" data-dgs-up="${esc(id)}" aria-label="${esc(T('Monter « {name} »', {name: o.label(id)}))}"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" class="icon-button small" data-dgs-down="${esc(id)}" aria-label="${esc(T('Descendre « {name} »', {name: o.label(id)}))}"${i === here.length - 1 ? ' disabled' : ''}>↓</button><button type="button" class="icon-button small" data-dgs-out="${esc(id)}" aria-label="${esc(v.tab === 'fav' ? T('Retirer « {name} » des favoris', {name: o.label(id)}) : T('Retirer « {name} » de l’ensemble', {name: o.label(id)}))}">×</button></span></li>`).join('')}</ol>`;
        else body = o.list(here.map(o.tile).join(''));
        return `<div class="dgs" data-dgs><div class="dgs-bar"><div class="dgs-tabs" role="tablist" aria-label="${esc(T('Quels dessins'))}">${tabs}</div>
            <button type="button" class="button small secondary dgs-cfgbtn" data-dgs-cfg aria-expanded="${v.panel}">${esc(T('⚙ Onglets'))}</button></div>
            ${v.panel ? panelHtml(st) : ''}<div class="dgs-tools">${tools}</div></div><div class="dgs-body" role="tabpanel" aria-label="${esc(tabLabel(st, v.tab))}">${body}</div>`;
    }

    /* ═════════ Les gestes : clics, clavier, glisser ═════════ */
    /** root : l'élément qui garde la galerie (son contenu est redessiné) ; getView() : l'état ; ctx : {repaint(), has(id), label(id)} */
    function attach(root, getView, ctx) {
        if (!root || root.__dgs) return; root.__dgs = true;
        const paint = focusSel => { ctx.repaint(); if (focusSel) { try { root.querySelector(focusSel)?.focus({preventScroll: true}); } catch (_) {} } };
        const has = id => (ctx.has ? ctx.has(id) : true);
        const label = id => (ctx.label ? ctx.label(id) : id);
        const sel = (attr, id) => `[${attr}="${CSS.escape(id)}"]`;
        const renameSet = async id => { const s = setOf(load(), id); if (!s) return; const r = await askSet({title: T('Renommer l’ensemble'), name: s.name, icon: s.icon, ok: T('Renommer')}); if (!r) return; change(st => { const x = setOf(st, id); if (x) { x.name = r.name; x.icon = r.icon; } }); paint(); };
        const dupSet = id => { const v = getView(); const s2 = change(st => { const s = setOf(st, id); if (!s || st.sets.length >= MAX_SETS) return null; const c = {id: newId(st), name: cleanName(`${s.name} ${T('(copie)')}`), icon: s.icon, items: [...s.items]}; st.sets.splice(st.sets.indexOf(s) + 1, 0, c); st.order.splice(st.order.indexOf(id) + 1, 0, c.id); return c; });
            if (!s2) return; v.tab = s2.id; v.arrange = false; paint(); toast(T('« {name} » créé.', {name: s2.name})); };
        const delSet = id => {
            const before = load(), s = setOf(before, id); if (!s) return; const v = getView(), was = v.tab;
            change(st => { st.sets = st.sets.filter(x => x.id !== id); });
            if (v.tab === id) { v.tab = 'all'; v.arrange = false; } paint();
            const msg = T('Ensemble « {name} » supprimé', {name: s.name || T('Sans nom')});
            if (A()?.undoToast) A().undoToast(msg, {icon: '🗑', undo: () => { save(before); v.tab = was; ctx.repaint(); }}); else toast(msg);
        };
        const newSet = async (withItem = null) => {
            const r = await askSet({title: T('Nouvel ensemble'), ok: T('Créer')}); if (!r) return null;
            const s = createSet(r.name, r.icon, withItem ? [withItem] : []); if (!s) { toast(T('Trop d’ensembles : supprimes-en un d’abord.'), 'error'); return null; }
            const v = getView(); if (!withItem) { v.tab = s.id; v.arrange = false; }
            paint(); toast(withItem ? T('Ajouté à « {name} »', {name: s.name}) : T('« {name} » créé.', {name: s.name})); return s;
        };
        const toggleIn = (setId, id) => { const added = change(st => { const s = setOf(st, setId); if (!s) return null; const i = s.items.indexOf(id); if (i >= 0) { s.items.splice(i, 1); return false; } if (s.items.length >= MAX_ITEMS) return null; s.items.push(id); return true; });
            const s = setOf(load(), setId); if (added === null || !s) return; paint(); toast(added ? T('Ajouté à « {name} »', {name: s.name}) : T('Retiré de « {name} »', {name: s.name})); };
        const moveItem = (id, d) => { const v = getView(); let ok = false; change(st => { const l = listOf(st, v.tab); if (l) ok = moveBy(l, id, d, has); }); return ok; };
        const removeFrom = (tab, id) => change(st => { const l = listOf(st, tab); const i = l ? l.indexOf(id) : -1; if (i >= 0) l.splice(i, 1); });
        const menu = (btn, id) => {
            const st = load(), v = getView(), fav = st.fav.includes(id), list = listOf(st, v.tab), nm = label(id), U = UI();
            const items = [
                {icon: fav ? '★' : '☆', label: fav ? T('Retirer des favoris') : T('Ajouter aux favoris'), run: () => { toggleFav(id); paint(sel('data-dgs-more', id)); }},
                st.sets.length ? {icon: '📂', label: T('Ajouter à l’ensemble…'), run: () => setTimeout(() => {
                    const subs = st.sets.map(s => ({icon: s.items.includes(id) ? '✓' : (s.icon || '·'), label: s.name || T('Sans nom'), help: s.items.includes(id) ? T('déjà dedans : le retirer') : '', run: () => toggleIn(s.id, id)}));
                    U?.menuAt?.(btn.isConnected ? btn : root.querySelector(sel('data-dgs-more', id)) || btn, [...subs, '-', {icon: '＋', label: T('Nouvel ensemble…'), run: () => newSet(id)}], {title: T('Ajouter à l’ensemble…')}); }, 0)} : null,
                {icon: '＋', label: T('Nouvel ensemble…'), run: () => newSet(id)},
                ...(list && list.includes(id) ? ['-',
                    {icon: '↑', label: T('Plus tôt'), run: () => { if (moveItem(id, -1)) paint(sel('data-dgs-more', id)); }},
                    {icon: '↓', label: T('Plus tard'), run: () => { if (moveItem(id, 1)) paint(sel('data-dgs-more', id)); }},
                    {icon: '×', label: v.tab === 'fav' ? T('Retirer des favoris') : T('Retirer de « {name} »', {name: tabName(st, v.tab)}), run: () => { removeFrom(v.tab, id); paint(); }}] : []),
            ].filter(Boolean);
            if (U?.menuAt) U.menuAt(btn, items, {title: nm});
        };
        root.addEventListener('click', e => {
            const b = e.target.closest?.('[data-dgs-tab], [data-dgs-cfg], [data-dgs-star], [data-dgs-more], [data-dgs-def], [data-dgs-arrange], [data-dgs-ren], [data-dgs-dup], [data-dgs-del], [data-dgs-hide], [data-dgs-new], [data-dgs-up], [data-dgs-down], [data-dgs-out], [data-dgs-tabup], [data-dgs-tabdown]');
            if (!b || !root.contains(b) || b.disabled) return;
            e.preventDefault(); e.stopPropagation();
            const v = getView(), d = b.dataset;
            if (d.dgsTab !== undefined) { if (v.tab !== d.dgsTab) { v.tab = d.dgsTab; v.arrange = false; } return paint(sel('data-dgs-tab', d.dgsTab)); }
            if (b.hasAttribute('data-dgs-cfg')) { v.panel = !v.panel; return paint('[data-dgs-cfg]'); }
            if (d.dgsStar !== undefined) { toggleFav(d.dgsStar); return paint(sel('data-dgs-star', d.dgsStar)); }
            if (d.dgsMore !== undefined) return menu(b, d.dgsMore);
            if (d.dgsDef !== undefined) { change(st => { if (!st.hidden.includes(d.dgsDef)) st.def = d.dgsDef; }); toast(T('La galerie s’ouvrira sur « {name} ».', {name: tabLabel(load(), d.dgsDef)})); return paint(v.panel ? sel('data-dgs-def', d.dgsDef) : '[data-dgs-tab].is-active'); }
            if (b.hasAttribute('data-dgs-arrange')) { v.arrange = !v.arrange; return paint('[data-dgs-arrange]'); }
            if (d.dgsRen !== undefined) return renameSet(d.dgsRen);
            if (d.dgsDup !== undefined) return dupSet(d.dgsDup);
            if (d.dgsDel !== undefined) return delSet(d.dgsDel);
            if (d.dgsHide !== undefined) { const id = d.dgsHide; change(st => { if (id !== 'all' && !st.hidden.includes(id)) st.hidden.push(id); }); toast(T('Onglet « {name} » masqué : ⚙ Onglets pour le remontrer.', {name: tabLabel(load(), id)})); return paint('[data-dgs-cfg]'); }
            if (b.hasAttribute('data-dgs-new')) return newSet();
            if (d.dgsUp !== undefined || d.dgsDown !== undefined) { const id = d.dgsUp ?? d.dgsDown, up = d.dgsUp !== undefined; moveItem(id, up ? -1 : 1); return paint(sel(up ? 'data-dgs-up' : 'data-dgs-down', id)); }
            if (d.dgsOut !== undefined) { removeFrom(v.tab, d.dgsOut); return paint('[data-dgs-arrange], [data-dgs-tab].is-active'); }
            if (d.dgsTabup !== undefined || d.dgsTabdown !== undefined) { const id = d.dgsTabup ?? d.dgsTabdown, up = d.dgsTabup !== undefined; change(st => moveBy(st.order, id, up ? -1 : 1)); return paint(sel(up ? 'data-dgs-tabup' : 'data-dgs-tabdown', id)); }
        });
        root.addEventListener('change', e => {
            const c = e.target.closest?.('[data-dgs-show]'); if (!c || !root.contains(c)) return;
            const id = c.dataset.dgsShow; if (id === 'all') return;
            change(st => { st.hidden = st.hidden.filter(x => x !== id); if (!c.checked) st.hidden.push(id); });
            paint(sel('data-dgs-show', id));
        });
        // ← → entre les onglets (le clavier d'une rangée d'onglets)
        root.addEventListener('keydown', e => {
            const tab = e.target.closest?.('[data-dgs-tab]'); if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            const all = [...tab.parentElement.querySelectorAll('[data-dgs-tab]')], i = all.indexOf(tab);
            const j = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
            e.preventDefault(); all[j]?.focus();
        });
        // glisser : un onglet sur un autre (rangée ou panneau), un dessin sur un autre (dans un ensemble ou les favoris)
        let dragging = '';
        const kindOf = s => String(s || '').split(':')[0];
        const target = e => { const t = e.target.closest?.('[data-dgs-drag]'); return t && root.contains(t) && kindOf(t.dataset.dgsDrag) === kindOf(dragging) && t.dataset.dgsDrag !== dragging ? t : null; };
        root.addEventListener('dragstart', e => { const s = e.target.closest?.('[data-dgs-drag]'); if (!s || !root.contains(s)) return; dragging = s.dataset.dgsDrag; s.classList.add('is-dragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragging); } catch (_) {} });
        root.addEventListener('dragend', () => { dragging = ''; root.querySelectorAll('.is-dragging, .is-drop').forEach(x => x.classList.remove('is-dragging', 'is-drop')); });
        root.addEventListener('dragover', e => { if (!dragging) return; const t = target(e); root.querySelectorAll('.is-drop').forEach(x => x !== t && x.classList.remove('is-drop')); if (!t) return; e.preventDefault(); t.classList.add('is-drop'); try { e.dataTransfer.dropEffect = 'move'; } catch (_) {} });
        root.addEventListener('drop', e => {
            if (!dragging) return; const t = target(e); if (!t) return; e.preventDefault();
            const [k, ...a] = dragging.split(':'), from = a.join(':'), to = t.dataset.dgsDrag.slice(k.length + 1); dragging = '';
            const v = getView();
            if (k === 'tab') change(st => moveTo(st.order, from, to));
            else change(st => { const l = listOf(st, v.tab); if (l) moveTo(l, from, to); });
            paint();
        });
    }

    ext.diagramSets = {KEY, load, save, clean, view, render, wrap, attach, isFav, toggleFav, createSet, tabs: () => visibleTabs(load())};
})();
