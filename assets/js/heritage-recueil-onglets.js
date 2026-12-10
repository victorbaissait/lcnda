/* LCNDA — 📚 Un recueil : « 🗂 Organiser les onglets… » (⋯ en haut du recueil ; la fenêtre commune ui-onglets-organiser.js).
 *  La rangée 📋 Résumé · 🗂 État · 📑 Sommaire · 📄 Pages · 🗂️ Versions · 🔗 Rattachements (les nombres restent) :
 *   - l'ordre (⠿ à glisser, ↑ ↓), « Montrer » (au moins un reste), ★ l'onglet ouvert au départ, « ↺ Remettre comme au départ » (↶ Annuler) ;
 *   - « ＋ Faire un onglet à moi » : une vue des 📄 Pages avec un nom, un emoji, ce qu'elle garde (toutes, pas encore transcrites,
 *     transcrites, avec une note), un mot cherché et l'affichage (mosaïque ou tableau) ; son nombre de pages dans l'onglet ;
 *     ✎ Modifier, 🗑 Supprimer (↶ Annuler, pas de question). Ce qu'on tape dans « Chercher » de l'onglet y reste retenu.
 *  Un seul réglage pour tous les recueils : localStorage « genealogie-recueil-onglets » (SITE_DEFAULT_KEYS) =
 *    {v: 1, tabs: {order, hidden, def}, custom: [{id: 'u_…', name, icon, only, q, view}]}
 *  Mode consultation (body.is-kiosk, LCNDA_GUEST) : les onglets à moi se voient, mais rien ne s'organise (pas d'entrée ⋯).
 *  Essais : tests/test-recueil-onglets.js
 *  API : LCNDA_EXT.recueilOnglets = {KEY, load, save, clean, tabs, custom, def, remember, filter, moreHtml, open, editCustom}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A()?.toast?.(m, k);
    const KEY = 'genealogie-recueil-onglets';
    const ro = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open');
    const ONLY = [['', 'Toutes les pages'], ['todo', 'Pas encore transcrites'], ['done', 'Transcrites'], ['notes', 'Avec une note']];
    const MAX_CUSTOM = 20;
    const okKey = v => typeof v === 'string' && /^[a-z0-9_]{1,30}$/.test(v);
    const okCustom = v => typeof v === 'string' && /^u_[a-z0-9]{1,24}$/.test(v);
    const keys = a => (Array.isArray(a) ? [...new Set(a.filter(okKey))].slice(0, 60) : []);
    const cleanName = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) : '');
    const cleanIcon = v => (typeof v === 'string' ? Array.from(v.replace(/<[^>]*>/g, '').replace(/[\s<>&"'`]/g, '')).slice(0, 4).join('') : '');

    function clean(raw) {
        const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
        const g = o.tabs && typeof o.tabs === 'object' && !Array.isArray(o.tabs) ? o.tabs : {};
        const custom = [], seen = new Set();
        (Array.isArray(o.custom) ? o.custom : []).forEach(c => {
            if (!c || typeof c !== 'object' || !okCustom(c.id) || seen.has(c.id) || custom.length >= MAX_CUSTOM) return;
            seen.add(c.id);
            custom.push({id: c.id, name: cleanName(c.name) || T('Mon onglet'), icon: cleanIcon(c.icon), only: ONLY.some(x => x[0] === c.only) ? c.only : '', q: typeof c.q === 'string' ? c.q.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 120) : '', view: c.view === 'table' ? 'table' : 'grid'});
        });
        return {v: 1, tabs: {order: keys(g.order), hidden: keys(g.hidden), def: okKey(g.def) ? g.def : ''}, custom};
    }
    let memo = {txt: undefined, st: null};
    function load() {
        let txt = null; try { txt = localStorage.getItem(KEY); } catch (_) { txt = null; }
        if (txt !== memo.txt || !memo.st) { let raw = null; try { raw = JSON.parse(txt || 'null'); } catch (_) { raw = null; } memo = {txt, st: clean(raw)}; }
        return JSON.parse(JSON.stringify(memo.st));
    }
    function save(st) { const c = clean(st); try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) {} return c; }
    const change = fn => { const st = load(); const r = fn(st); save(st); return r; };
    const customOf = (st, id) => st.custom.find(c => c.id === id) || null;
    const newId = st => { let id; do id = 'u_' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6); while (customOf(st, id)); return id; };
    const arrange = (natural, g) => {
        if (UI()?.tabsOrganizer) return UI().tabsOrganizer.arrange(natural, g);
        const out = g.order.filter(k => natural.includes(k)); natural.forEach(k => { if (!out.includes(k)) out.push(k); });
        let vis = out.filter(k => !g.hidden.includes(k)); if (!vis.length) vis = out.slice(0, 1); return {all: out, vis};
    };

    /** les pages d'une vue à moi : ce qu'elle garde, puis le mot cherché */
    function filter(pages, c) {
        let ps = pages;
        if (c.only === 'todo') ps = ps.filter(p => !String(p.transcription || '').trim());
        else if (c.only === 'done') ps = ps.filter(p => String(p.transcription || '').trim());
        else if (c.only === 'notes') ps = ps.filter(p => String(p.notes || '').trim());
        return ps;
    }
    /** tabs : [[clé, icône, libellé, nombre]] de la rangée → ceux montrés, dans l'ordre, avec les onglets à moi (nombre de pages gardées) ; force : l'onglet ouvert reste */
    function tabs(TABS, pages = [], force = '') {
        const st = load(), all0 = [...TABS, ...st.custom.map(c => [c.id, c.icon || '🔖', c.name, filter(pages, c).length])];
        const by = new Map(all0.map(t => [t[0], t])), {all, vis} = arrange(all0.map(t => t[0]), st.tabs);
        return all.filter(k => vis.includes(k) || (force && k === force)).map(k => by.get(k));
    }
    const custom = id => (okCustom(id) ? customOf(load(), id) : null);
    const def = () => { const st = load(); return st.tabs.def && !st.tabs.hidden.includes(st.tabs.def) ? st.tabs.def : ''; };
    /** ce qu'on tape dans l'onglet à moi (Chercher, Mosaïque | Tableau) y reste */
    const remember = (id, patch) => { if (ro()) return; change(st => { const c = customOf(st, id); if (c) Object.assign(c, patch); }); };
    /** l'entrée du ⋯ en haut du recueil (rien en mode consultation) */
    const moreHtml = () => (ro() ? '' : `<button type="button" data-rc-org>🗂 ${esc(T('Organiser les onglets…'))}</button>`);

    /** TABS : les onglets du recueil (comme pour la rangée) ; rerender() : redessine le recueil ; go(k) : ouvre un onglet */
    function open(TABS, rerender, go) {
        const TO = UI()?.tabsOrganizer; if (ro() || !TO) return null;
        return TO.open({eyebrow: T('📚 Recueil'), title: T('🗂 Organiser les onglets'), onChange: () => rerender?.(),
            resetMsg: T('Onglets des recueils remis comme au départ (tes onglets à toi restent, à la fin).'),
            groups: [{id: 'tabs', withDef: true, hint: T('Pour tous les recueils. Glisse une ligne (⠿) ou utilise ↑ ↓ pour ranger les onglets. « Montrer » décoché : l’onglet disparaît (il revient ici). ★ : l’onglet ouvert au départ.'),
                items: () => [...TABS.map(([k, ic, l]) => [k, `${ic} ${T(l)}`]), ...load().custom.map(c => [c.id, `${c.icon || '🔖'} ${c.name}`, true])],
                get: () => load().tabs, set: g => change(st => { st.tabs = g; })}],
            newLabel: T('＋ Faire un onglet à moi'), onNew: async () => { const c = await editCustom(null); if (c) { setTimeout(() => go?.(c.id)); return true; } return false; },
            onRename: id => editCustom(id).then(c => { if (c) rerender?.(); }),
            onDelete: (id, repaint) => delCustom(id, () => { repaint(); rerender?.(); })});
    }
    async function editCustom(id = null) {
        const TO = UI()?.tabsOrganizer; if (ro() || !TO) return null;
        const c0 = id ? custom(id) : null; if (id && !c0) return null;
        const r = await TO.askTab({title: c0 ? T('✎ Modifier l’onglet') : T('＋ Faire un onglet à moi'), submitLabel: c0 ? T('Enregistrer') : T('Créer l’onglet'), name: c0?.name || '', icon: c0?.icon || '', placeholder: T('ex. À transcrire, Pages avec une note'),
            extra: `<label>${esc(T('Les pages à montrer'))}<select name="so_only">${ONLY.map(([k, l]) => `<option value="${k}"${(c0?.only || '') === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                <label>${esc(T('Avec ces mots (facultatif)'))}<input name="so_q" maxlength="120" autocomplete="off" value="${esc(c0?.q || '')}" placeholder="${esc(T('ex. baptême, MAZAUD'))}"></label>
                <label>${esc(T('Affichage'))}<select name="so_view"><option value="grid"${c0?.view !== 'table' ? ' selected' : ''}>▦ ${esc(T('Mosaïque'))}</option><option value="table"${c0?.view === 'table' ? ' selected' : ''}>☰ ${esc(T('Tableau'))}</option></select></label>
                <p class="ui-hint">${esc(T('Un onglet à toi : une vue des 📄 Pages, pour tous les recueils.'))}</p>`,
        });
        if (!r) return null;
        const f = r.form.elements, patch = {name: r.name, icon: r.icon, only: f.so_only.value, q: String(f.so_q.value || '').trim().slice(0, 120), view: f.so_view.value === 'table' ? 'table' : 'grid'};
        if (c0) { change(st => { const x = customOf(st, c0.id); if (x) Object.assign(x, patch); }); toast(T('Onglet « {name} » modifié.', {name: r.name})); return custom(c0.id); }
        const out = change(st => { if (st.custom.length >= MAX_CUSTOM) return null; const x = {id: newId(st), ...patch}; st.custom.push(x); return x; });
        if (!out) { toast(T('Trop d’onglets à toi : supprimes-en un d’abord.'), 'error'); return null; }
        toast(T('Onglet « {name} » créé.', {name: r.name}));
        return out;
    }
    function delCustom(id, after) {
        if (ro()) return;
        const before = load(), c = customOf(before, id); if (!c) return;
        change(st => { st.custom = st.custom.filter(x => x.id !== id); st.tabs.order = st.tabs.order.filter(x => x !== id); st.tabs.hidden = st.tabs.hidden.filter(x => x !== id); if (st.tabs.def === id) st.tabs.def = ''; });
        after?.();
        const msg = T('Onglet « {name} » supprimé', {name: c.name}), undo = () => { save(before); after?.(); };
        if (A()?.undoToast) A().undoToast(msg, {icon: '🗑', undo}); else toast(msg);
    }

    ext.recueilOnglets = {KEY, ONLY, load, save, clean, tabs, custom, def, remember, filter, moreHtml, open, editCustom, delCustom};
})();
