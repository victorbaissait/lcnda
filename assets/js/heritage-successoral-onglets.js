/* LCNDA — ⚖️ Successions : « 🗂 Organiser les onglets… » (⋯ en haut de la page, et ⋯ d'un dossier).
 *  La page (Dossiers · Héritiers à contacter · Courriers · 📈 Activité) :
 *   - l'ordre des onglets (⠿ à glisser, ou ↑ ↓ au clavier et au doigt), « Montrer » coché ou non (au moins un reste),
 *     ★ l'onglet ouvert au départ, « ↺ Remettre comme au départ » (↶ Annuler) ;
 *   - « ＋ Faire un onglet à moi » : une vue enregistrée d'une des listes (Dossiers, Héritiers à contacter, Courriers),
 *     avec un nom, un emoji, et ses propres filtres et tri (ceux de la liste : « Filtrer ▾ », « Trier », « Liste | Fiches »),
 *     retenus dans l'onglet ; ✎ Renommer, 🗑 Supprimer (↶ Annuler, jamais de question) ;
 *   - la petite rangée « Liste | Fiches » sous les onglets : l'ordre des deux, et « Montrer » (au moins un reste).
 *  Un dossier ouvert : l'ordre de ses onglets (📁 Dossier, 👥 Héritiers…), « Montrer », ★ l'onglet ouvert au départ.
 *  Mode consultation et mode simple : rien (la page des successions n'y est pas montrée ; la fenêtre ne s'ouvre pas).
 *  Réglage : localStorage « genealogie-succ-onglets » (aussi dans le défaut du site : SITE_DEFAULT_KEYS) =
 *    {v: 1, views: {order, hidden, def}, custom: [{id: 'u_…', base, name, icon, lb: {q, f, sort, view}}], kinds: {order, hidden}, tabs: {order, hidden, def}}
 *  Tout ce qui est lu est vérifié (un JSON abîmé ne casse rien).
 *  Essais : tests/test-successoral-onglets.js
 *  API : LCNDA_EXT.succOnglets = {KEY, load, save, clean, views, custom, def, ctx, kinds, caseTabs, caseDef, banner, open, editCustom}
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A()?.toast?.(m, k);
    const KEY = 'genealogie-succ-onglets';
    const ro = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open');
    /** les listes qu'un onglet à moi peut montrer (📈 Activité n'est pas une liste : pas de filtres à retenir) */
    const BASES = [['cases', SENS('Dossiers', 'files'), '📁'], ['heirs', 'Héritiers à contacter', '👥'], ['mail', 'Courriers', '📮']];
    const KINDS = [['list', 'Liste'], ['cards', 'Fiches']];
    const MAX_CUSTOM = 30;

    /* ═════════ Le réglage : lu, vérifié, écrit ═════════ */
    const okKey = v => typeof v === 'string' && /^[a-z0-9_]{1,30}$/.test(v);
    const okCustom = v => typeof v === 'string' && /^u_[a-z0-9]{1,24}$/.test(v);
    const keys = a => (Array.isArray(a) ? [...new Set(a.filter(okKey))].slice(0, 80) : []);
    const cleanName = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) : '');
    const cleanIcon = v => (typeof v === 'string' ? Array.from(v.replace(/<[^>]*>/g, '').replace(/[\s<>&"'`]/g, '')).slice(0, 4).join('') : '');
    const cleanStr = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n) : '');
    /** l'état d'une barre de liste (Chercher, Filtrer, Trier, Liste | Fiches) : seulement des textes, des cases, des listes de textes */
    function cleanLb(o) {
        if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
        const f = {};
        if (o.f && typeof o.f === 'object' && !Array.isArray(o.f)) Object.entries(o.f).slice(0, 20).forEach(([k, v]) => {
            if (!/^[\w-]{1,30}$/.test(k)) return;
            if (typeof v === 'boolean') f[k] = v;
            else if (typeof v === 'string' || typeof v === 'number') f[k] = cleanStr(String(v), 120);
            else if (Array.isArray(v)) f[k] = v.filter(x => typeof x === 'string' || typeof x === 'number').map(x => cleanStr(String(x), 120)).slice(0, 40);
        });
        return {q: cleanStr(o.q, 200), f, sort: cleanStr(o.sort, 60), view: o.view === 'cards' ? 'cards' : 'list'};
    }
    const cleanGroup = (g, withDef = true) => { const o = g && typeof g === 'object' && !Array.isArray(g) ? g : {}; const r = {order: keys(o.order), hidden: keys(o.hidden)}; if (withDef) r.def = okKey(o.def) ? o.def : ''; return r; };
    function clean(raw) {
        const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
        const custom = [], seen = new Set();
        (Array.isArray(o.custom) ? o.custom : []).forEach(c => {
            if (!c || typeof c !== 'object' || !okCustom(c.id) || seen.has(c.id) || custom.length >= MAX_CUSTOM) return;
            if (!BASES.some(b => b[0] === c.base)) return;
            seen.add(c.id); custom.push({id: c.id, base: c.base, name: cleanName(c.name) || T('Mon onglet'), icon: cleanIcon(c.icon), lb: cleanLb(c.lb)});
        });
        const kinds = cleanGroup(o.kinds, false);
        kinds.order = kinds.order.filter(k => KINDS.some(x => x[0] === k)); kinds.hidden = kinds.hidden.filter(k => KINDS.some(x => x[0] === k)).slice(0, KINDS.length - 1);
        return {v: 1, views: cleanGroup(o.views), custom, kinds, tabs: cleanGroup(o.tabs)};
    }
    let memo = {txt: undefined, st: null};
    function load() {
        let txt = null; try { txt = localStorage.getItem(KEY); } catch (_) { txt = null; }
        if (txt !== memo.txt || !memo.st) { let raw = null; try { raw = JSON.parse(txt || 'null'); } catch (_) { raw = null; } memo = {txt, st: clean(raw)}; }
        return JSON.parse(JSON.stringify(memo.st));
    }
    function save(st) {
        const c = clean(st);
        try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) {}
        try { window.dispatchEvent(new CustomEvent('lcnda:succ-onglets')); } catch (_) {}
        return c;
    }
    const change = fn => { const st = load(); const r = fn(st); save(st); return r; };
    const newId = st => { let id; do id = 'u_' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6); while (st.custom.some(c => c.id === id)); return id; };
    const customOf = (st, id) => st.custom.find(c => c.id === id) || null;
    const baseName = b => T((BASES.find(x => x[0] === b) || BASES[0])[1]);
    const customLabel = c => `${c.icon ? c.icon + ' ' : ''}${c.name}`;

    /** l'ordre : celui retenu (ce qui existe encore), puis ce qui n'y est pas encore (un onglet nouveau arrive à la fin) */
    const ordered = (natural, order) => { const known = new Set(natural); const out = order.filter(k => known.has(k)); natural.forEach(k => { if (!out.includes(k)) out.push(k); }); return out; };
    const visible = (all, hidden) => { const v = all.filter(k => !hidden.includes(k)); return v.length ? v : all.slice(0, 1); };

    /* ═════════ La page : les onglets du haut ═════════ */
    /** V : [[clé, libellé]] des onglets de la page → tous, dans l'ordre, avec les onglets à moi : [{k, label, custom, hidden}] */
    function allViews(V, st = load()) {
        const lab = new Map(V.map(([k, l]) => [k, l]));
        st.custom.forEach(c => lab.set(c.id, customLabel(c)));
        const all = ordered([...V.map(v => v[0]), ...st.custom.map(c => c.id)], st.views.order), vis = visible(all, st.views.hidden);
        return all.map(k => ({k, label: lab.get(k), custom: okCustom(k), hidden: !vis.includes(k)}));
    }
    /** les onglets montrés : [[clé, libellé]] (le libellé d'un onglet à moi : son emoji et son nom) */
    const views = V => allViews(V).filter(x => !x.hidden).map(x => [x.k, x.label]);
    const custom = id => (okCustom(id) ? customOf(load(), id) : null);
    /** l'onglet ouvert au départ ('' = le dernier ouvert, comme avant) */
    const def = () => load().views.def;
    /** pour un onglet à moi : la clé de sa barre de liste (ses filtres à lui), remplie d'après le réglage ; onState : retient chaque changement */
    function ctx(c) {
        if (!c) return {};
        const key = 'succ:u:' + c.id;
        try { if (c.lb) localStorage.setItem('lcnda-listbar:' + key, JSON.stringify({q: c.lb.q, f: c.lb.f, sort: c.lb.sort, view: c.lb.view})); else localStorage.removeItem('lcnda-listbar:' + key); } catch (_) {}
        return {key, onState: s => { if (ro()) return; change(st2 => { const x = customOf(st2, c.id); if (x) x.lb = cleanLb({q: s.q, f: s.filters, sort: s.sort, view: s.view}); }); }};
    }
    /** la ligne sous les onglets d'un onglet à moi */
    const banner = c => `<p class="ui-hint so-banner" data-so-banner="${esc(c.id)}">🔖 ${esc(T('Onglet à moi : la liste « {list} », avec ses propres filtres et son tri (Filtrer ▾, Trier). Ils restent retenus ici.', {list: baseName(c.base)}))}${ro() ? '' : ` <button type="button" class="link-button" data-so-editc="${esc(c.id)}">${esc(T('✎ Modifier l’onglet'))}</button>`}</p>`;

    /* ── « Liste | Fiches » sous les onglets : l'ordre et « Montrer » ── */
    function applyKinds(vt) {
        if (!vt || vt.dataset.soKinds) return; vt.dataset.soKinds = '1';
        const st = load(), order = ordered(KINDS.map(k => k[0]), st.kinds.order), vis = visible(order, st.kinds.hidden);
        order.forEach(k => { const b = vt.querySelector(`button[data-view="${k}"]`); if (b) vt.appendChild(b); });
        KINDS.forEach(([k]) => { const b = vt.querySelector(`button[data-view="${k}"]`); if (b) b.hidden = !vis.includes(k); });
        if (vis.length < 2) { vt.hidden = true; vt.closest('.ui-listbar-view')?.setAttribute('hidden', ''); }
        if (!vis.includes(vt.value) && typeof vt.set === 'function') vt.set(vis[0]);
    }
    /** body : le contenu de la page ; la barre de liste arrive après la lecture des données */
    function kinds(body) {
        if (!body) return;
        const run = () => body.querySelectorAll('.ui-listbar .ui-viewtoggle').forEach(applyKinds);
        run();
        try { const mo = new MutationObserver(() => { if (!body.isConnected) { mo.disconnect(); return; } run(); }); mo.observe(body, {childList: true, subtree: true}); setTimeout(() => mo.disconnect(), 60000); } catch (_) {}
    }

    /* ═════════ Un dossier : ses onglets ═════════ */
    /** TABS : [[clé, libellé]] → ceux montrés, dans l'ordre ; force : un onglet caché ouvert exprès (un lien du dossier) reste là */
    function caseTabs(TABS, force = '') {
        const st = load(), all = ordered(TABS.map(t => t[0]), st.tabs.order), vis = visible(all, st.tabs.hidden);
        const by = new Map(TABS.map(t => [t[0], t]));
        return all.filter(k => vis.includes(k) || (force && k === force)).map(k => by.get(k));
    }
    const caseDef = () => load().tabs.def;

    /* ═════════ La fenêtre « 🗂 Organiser les onglets… » (la fenêtre commune : ui-onglets-organiser.js) ═════════ */
    /** where : 'page' (V : les onglets de la page) ou 'case' (V : les onglets du dossier) ; rerender() : redessine la page derrière */
    function open(where, V, rerender) {
        const TO = UI()?.tabsOrganizer; if (ro() || !TO) return null;
        const isCase = where === 'case';
        const grp = (id, items, withDef, extra = {}) => ({id, withDef, items, get: () => load()[id], set: g => change(st => { st[id] = withDef ? g : {order: g.order, hidden: g.hidden}; }), ...extra});
        const groups = isCase
            ? [grp('tabs', () => V.map(([k, l]) => [k, T(l)]), true, {hint: T('Glisse une ligne (⠿) ou utilise ↑ ↓ pour ranger les onglets du dossier. « Montrer » décoché : l’onglet disparaît (il revient ici). ★ : l’onglet ouvert au départ.')})]
            : [grp('views', () => { const st = load(); return [...V.map(([k, l]) => [k, T(l)]), ...st.custom.map(c => [c.id, customLabel(c), true])]; }, true, {hint: T('Glisse une ligne (⠿) ou utilise ↑ ↓ pour ranger les onglets. « Montrer » décoché : l’onglet disparaît (il revient ici). ★ : l’onglet ouvert au départ.')}),
                grp('kinds', () => KINDS.map(([k, l]) => [k, T(l)]), false, {title: T('Liste | Fiches'), hint: T('La petite rangée sous les onglets : l’ordre des deux façons de montrer une liste. Une seule montrée : la rangée disparaît.')})];
        let dlg = null;
        dlg = TO.open({eyebrow: isCase ? T('⚖️ Dossier de succession') : T('⚖️ Successions'), title: T('🗂 Organiser les onglets'), groups, onChange: () => rerender?.(),
            resetMsg: isCase ? T('Onglets du dossier remis comme au départ.') : T('Onglets remis comme au départ (tes onglets à toi restent, à la fin).'),
            ...(isCase ? {} : {newLabel: T('＋ Faire un onglet à moi'), onNew: async () => { const c = await editCustom(null); if (c) { setTimeout(() => goView(c.id)); return true; } return false; },
                onRename: id => editCustom(id), onDelete: (id, repaint) => delCustom(id, () => { repaint(); rerender?.(); })})});
        return dlg;
    }
    /** ouvrir un onglet de la page (la page des successions le dessine) */
    const goView = id => { try { localStorage.setItem('genealogie-succ-view', JSON.stringify(id)); } catch (_) {} ext.successoral?.setView?.(id); };

    /** ＋ Faire un onglet à moi / ✎ Modifier : le nom, l'emoji, la liste ; « reprendre les filtres de la liste » */
    async function editCustom(id = null, {after = null} = {}) {
        const TO = UI()?.tabsOrganizer; if (ro() || !TO) return null;
        const c0 = id ? custom(id) : null; if (id && !c0) return null;
        const baseOpts = BASES.map(([k, l, ic]) => `<option value="${k}"${(c0?.base || 'cases') === k ? ' selected' : ''}>${esc(`${ic} ${T(l)}`)}</option>`).join('');
        const r = await TO.askTab({title: c0 ? T('✎ Modifier l’onglet') : T('＋ Faire un onglet à moi'), submitLabel: c0 ? T('Enregistrer') : T('Créer l’onglet'), name: c0?.name || '', icon: c0?.icon || '', placeholder: T('ex. Mes dossiers en retard, À relancer'),
            extra: `<label>${esc(T('Ce que montre l’onglet'))}<select name="so_base">${baseOpts}</select></label>
                <label class="checkbox-line"><input type="checkbox" name="so_copy"${c0 ? '' : ' checked'}> ${esc(T('Reprendre les filtres et le tri de cette liste, tels qu’ils sont maintenant'))}</label>
                <p class="ui-hint">${esc(T('Ensuite, dans l’onglet, « Filtrer ▾ » et « Trier » choisissent ce qu’il montre : l’onglet le retient.'))}</p>`});
        if (!r) return null;
        const {name, icon, form} = r, base = form.elements.so_base.value, copy = form.elements.so_copy.checked;
        if (!BASES.some(b => b[0] === base)) return null;
        const lbOf = () => cleanLb(UI()?.listBarState?.({cases: 'succ:board', heirs: 'succ:heirs', mail: 'succ:mail'}[base]) || null);
        let out;
        if (c0) { change(st => { const x = customOf(st, c0.id); if (!x) return; const was = x.base; Object.assign(x, {name, icon, base}); if (copy) x.lb = lbOf(); else if (was !== base) x.lb = null; }); out = custom(c0.id); toast(T('Onglet « {name} » modifié.', {name})); }
        else {
            out = change(st => { if (st.custom.length >= MAX_CUSTOM) return null; const x = {id: newId(st), base, name, icon, lb: copy ? lbOf() : null}; st.custom.push(x); return x; });
            if (!out) { toast(T('Trop d’onglets à toi : supprimes-en un d’abord.'), 'error'); return null; }
            toast(T('Onglet « {name} » créé.', {name}));
        }
        try { after?.(out); } catch (e) { console.error(e); }
        return out;
    }
    function delCustom(id, after) {
        if (ro()) return;
        const before = load(), c = customOf(before, id); if (!c) return;
        change(st => { st.custom = st.custom.filter(x => x.id !== id); st.views.order = st.views.order.filter(x => x !== id); st.views.hidden = st.views.hidden.filter(x => x !== id); if (st.views.def === id) st.views.def = ''; });
        try { localStorage.removeItem('lcnda-listbar:succ:u:' + id); } catch (_) {}
        after?.();
        const msg = T('Onglet « {name} » supprimé', {name: c.name});
        const undo = () => { save(before); after?.(); };
        if (A()?.undoToast) A().undoToast(msg, {icon: '🗑', undo}); else toast(msg);
    }
    // « ✎ Modifier l'onglet » sous les onglets d'un onglet à moi
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-so-editc]'); if (!b) return; e.preventDefault(); editCustom(b.dataset.soEditc, {after: () => ext.successoral?.refresh?.()}); });

    ext.succOnglets = {KEY, BASES, load, save, clean, views, allViews, custom, def, ctx, kinds, caseTabs, caseDef, banner, open, editCustom, delCustom};
})();
