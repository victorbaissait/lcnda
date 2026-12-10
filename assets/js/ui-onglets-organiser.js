/* 🗂 « Organiser les onglets » : la fenêtre commune pour ranger une rangée d'onglets (le même dessin que « ⚙ Onglets » de la
 * galerie des diagrammes, heritage-diagram-ensembles.js : classes dgs-*).
 * Branchée sur ⚖️ Successions (heritage-successoral-onglets.js) et sur un recueil (heritage-recueil-onglets.js).
 *
 *   LCNDA_UI.tabsOrganizer.open({
 *       eyebrow, title,                          // « ⚖️ Successions », « 🗂 Organiser les onglets »
 *       groups: [{id, title?, hint, withDef,     // une liste par rangée (ex. les onglets ; « Liste | Fiches »)
 *                 items: () => [[clé, libellé, àMoi?]],   // dans l'ordre naturel ; les onglets à moi compris
 *                 get: () => ({order, hidden, def}), set: g => …}],   // le réglage de la rangée (l'appelant l'enregistre)
 *       newLabel, onNew: async () => vrai si un onglet a été fait (la fenêtre se ferme), // « ＋ Faire un onglet à moi »
 *       onRename: async k => …, onDelete: k => …,                                       // un onglet à moi (✎, 🗑 avec ↶ Annuler : à l'appelant)
 *       resetMsg, onChange: () => …,                                                    // après chaque changement (redessiner la page)
 *   })  → le <dialog> (null en mode consultation : body.is-kiosk, LCNDA_GUEST, mode simple)
 *   LCNDA_UI.tabsOrganizer.arrange(clés, {order, hidden}) → {all, vis} : l'ordre retenu (un onglet nouveau va à la fin), au moins un montré
 *   LCNDA_UI.tabsOrganizer.cleanGroup(g, withDef), cleanName(v, n), cleanIcon(v), readOnly()
 *
 * ⠿ se glisse ; ↑ ↓ au clavier et au doigt ; « Montrer » (le dernier montré ne se masque pas) ; ★ l'onglet ouvert au départ ;
 * « ↺ Remettre comme au départ » (↶ Annuler). Essais : tests/test-successoral-onglets.js, tests/test-recueil-onglets.js */
(() => {
    'use strict';
    const UI = window.LCNDA_UI = window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const A = () => window.LCNDA_APP;
    const toast = (m, k) => A()?.toast?.(m, k);
    const readOnly = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('ms-open');
    const okKey = v => typeof v === 'string' && /^[a-z0-9_]{1,30}$/.test(v);
    const keys = a => (Array.isArray(a) ? [...new Set(a.filter(okKey))].slice(0, 80) : []);
    const cleanGroup = (g, withDef = true) => { const o = g && typeof g === 'object' && !Array.isArray(g) ? g : {}; const r = {order: keys(o.order), hidden: keys(o.hidden)}; if (withDef) r.def = okKey(o.def) ? o.def : ''; return r; };
    const cleanName = (v, n = 40) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
    const cleanIcon = v => (typeof v === 'string' ? Array.from(v.replace(/<[^>]*>/g, '').replace(/[\s<>&"'`]/g, '')).slice(0, 4).join('') : '');
    /** l'ordre retenu (ce qui existe encore), puis ce qui n'y est pas encore ; les montrés (au moins un) */
    function arrange(natural, g = {}) {
        const known = new Set(natural), out = (g.order || []).filter(k => known.has(k));
        natural.forEach(k => { if (!out.includes(k)) out.push(k); });
        let vis = out.filter(k => !(g.hidden || []).includes(k)); if (!vis.length) vis = out.slice(0, 1);
        return {all: out, vis};
    }

    function rowHtml(grp, x, i, n, def, canHide) {
        const nm = x.label, shown = !x.hidden, id = `${grp}:${x.k}`;
        return `<li class="dgs-prow so-row${shown ? '' : ' is-off'}" data-so-row="${esc(id)}" draggable="true"><span class="dgs-grip" aria-hidden="true">⠿</span><span class="dgs-pname">${esc(nm)}${x.own ? ` <small class="muted">${esc(T('à moi'))}</small>` : ''}</span>
            <span class="dgs-pacts"><button type="button" class="icon-button small" data-so-up="${esc(id)}" aria-label="${esc(T('Monter « {name} »', {name: nm}))}"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" class="icon-button small" data-so-down="${esc(id)}" aria-label="${esc(T('Descendre « {name} »', {name: nm}))}"${i === n - 1 ? ' disabled' : ''}>↓</button>
            <label class="ui-toggle dgs-show"><input type="checkbox" data-so-show="${esc(id)}"${shown ? ' checked' : ''}${shown && !canHide ? ' disabled' : ''} aria-label="${esc(T('Montrer l’onglet « {name} »', {name: nm}))}"><i></i>${esc(T('Montrer'))}</label>
            ${def !== null ? `<button type="button" class="icon-button small dgs-defbtn${def === x.k ? ' is-on' : ''}" data-so-def="${esc(id)}" aria-pressed="${def === x.k}" aria-label="${esc(T('Ouvrir sur « {name} »', {name: nm}))}" title="${esc(T('⭐ Ouvrir sur cet onglet'))}"${shown ? '' : ' disabled'}>${def === x.k ? '★' : '☆'}</button>` : ''}
            ${x.own ? `<button type="button" class="icon-button small" data-so-ren="${esc(x.k)}" aria-label="${esc(T('Renommer « {name} »', {name: nm}))}" title="${esc(T('✎ Renommer'))}">✎</button><button type="button" class="icon-button small" data-so-del="${esc(x.k)}" aria-label="${esc(T('Supprimer « {name} »', {name: nm}))}" title="${esc(T('🗑 Supprimer'))}">🗑</button>` : ''}</span></li>`;
    }

    function open(o = {}) {
        if (readOnly() || typeof window.LCNDA_EXT?.openDialog !== 'function') return null;
        const groups = o.groups || [];
        const G = id => groups.find(g => g.id === id);
        const itemsOf = g => { const nat = g.items(), lab = new Map(nat.map(x => [x[0], x])), {all, vis} = arrange(nat.map(x => x[0]), g.get()); return all.map(k => ({k, label: lab.get(k)[1], own: !!lab.get(k)[2], hidden: !vis.includes(k)})); };
        const body = () => groups.map((g, gi) => {
            const its = itemsOf(g), nVis = its.filter(x => !x.hidden).length, def = g.withDef ? (g.get().def || '') : null;
            return `${g.title ? `<h3 class="so-h">${esc(g.title)}</h3>` : ''}<div class="dgs-panel so-panel" data-so-panel="${esc(g.id)}" data-ord-off data-dnd-off>${g.hint ? `<p class="ui-hint">${esc(g.hint)}</p>` : ''}
                <ol class="dgs-plist" data-so-list="${esc(g.id)}">${its.map((x, i) => rowHtml(g.id, x, i, its.length, def, nVis > 1)).join('')}</ol>
                ${gi === 0 ? `<div class="dgs-pfoot">${o.onNew ? `<button type="button" class="button small" data-so-new>${esc(o.newLabel || T('＋ Faire un onglet à moi'))}</button>` : ''}<button type="button" class="button small secondary" data-so-reset>${esc(T('↺ Remettre comme au départ'))}</button></div>` : ''}</div>`;
        }).join('');
        let dlg = null;
        const paint = (focus = '') => { const box = dlg?.querySelector('[data-so-body]'); if (!box || !box.isConnected) return; box.innerHTML = body(); if (focus) { try { box.querySelector(focus)?.focus({preventScroll: true}); } catch (_) {} } try { o.onChange?.(); } catch (e) { console.error(e); } };
        const upd = (gid, fn) => { const g = G(gid); if (!g) return; const v = JSON.parse(JSON.stringify(g.get())); fn(v, g); g.set(v); };
        const keysOf = gid => itemsOf(G(gid)).map(x => x.k);
        const sel = (attr, v) => `[${attr}="${CSS.escape(v)}"]`;
        dlg = window.LCNDA_EXT.openDialog({eyebrow: o.eyebrow || '', title: o.title || T('🗂 Organiser les onglets'), submitLabel: 'Fermer', onSubmit: () => true, body: `<div class="so-dialog" data-so-body>${body()}</div>`});
        if (!dlg) return null;
        dlg.classList.add('so-modal');
        dlg.soRepaint = () => paint();
        const root = dlg.querySelector('[data-so-body]');
        root.addEventListener('click', async e => {
            const b = e.target.closest?.('[data-so-up], [data-so-down], [data-so-def], [data-so-ren], [data-so-del], [data-so-new], [data-so-reset]');
            if (!b || b.disabled) return; e.preventDefault();
            const d = b.dataset;
            if (d.soUp || d.soDown) { const [g, k] = (d.soUp || d.soDown).split(':'); upd(g, v => { const all = keysOf(g), i = all.indexOf(k), j = i + (d.soUp ? -1 : 1); if (i < 0 || j < 0 || j >= all.length) return; [all[i], all[j]] = [all[j], all[i]]; v.order = all; }); return paint(sel(d.soUp ? 'data-so-up' : 'data-so-down', `${g}:${k}`)); }
            if (d.soDef) {
                const [g, k] = d.soDef.split(':'), nm = (itemsOf(G(g)).find(x => x.k === k) || {}).label || k;
                upd(g, v => { v.def = v.def === k ? '' : k; });
                toast(G(g).get().def ? T('« {name} » s’ouvrira au départ.', {name: nm}) : T('Au départ : le dernier onglet ouvert.'));
                return paint(sel('data-so-def', d.soDef));
            }
            if (d.soRen) { await o.onRename?.(d.soRen); return paint(); }
            if (d.soDel) { o.onDelete?.(d.soDel, () => paint()); return paint(); }
            if (b.hasAttribute('data-so-new')) { const made = await o.onNew(); if (made) dlg.close(); else paint(); return; }
            if (b.hasAttribute('data-so-reset')) {
                const before = groups.map(g => JSON.parse(JSON.stringify(g.get())));
                groups.forEach(g => g.set(g.withDef ? {order: [], hidden: [], def: ''} : {order: [], hidden: []}));
                paint('[data-so-reset]');
                const undo = () => { groups.forEach((g, i) => g.set(before[i])); paint(); };
                const msg = o.resetMsg || T('Onglets remis comme au départ.');
                if (A()?.undoToast) A().undoToast(msg, {icon: '↺', undo}); else toast(msg);
            }
        });
        root.addEventListener('change', e => {
            const c = e.target.closest?.('[data-so-show]'); if (!c) return;
            const [g, k] = c.dataset.soShow.split(':');
            upd(g, v => { v.hidden = (v.hidden || []).filter(x => x !== k); if (!c.checked) { v.hidden.push(k); if (v.def === k) v.def = ''; } });
            paint(sel('data-so-show', c.dataset.soShow));
        });
        // ⠿ glisser une ligne sur une autre (dans la même liste)
        let dragging = '';
        const target = e => { const t = e.target.closest?.('[data-so-row]'); return t && root.contains(t) && dragging && t.dataset.soRow !== dragging && t.dataset.soRow.split(':')[0] === dragging.split(':')[0] ? t : null; };
        root.addEventListener('dragstart', e => { const r = e.target.closest?.('[data-so-row]'); if (!r) return; dragging = r.dataset.soRow; r.classList.add('is-dragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragging); } catch (_) {} });
        root.addEventListener('dragend', () => { dragging = ''; root.querySelectorAll('.is-dragging, .is-drop').forEach(x => x.classList.remove('is-dragging', 'is-drop')); });
        root.addEventListener('dragover', e => { const t = target(e); root.querySelectorAll('.is-drop').forEach(x => x !== t && x.classList.remove('is-drop')); if (!t) return; e.preventDefault(); t.classList.add('is-drop'); });
        root.addEventListener('drop', e => {
            const t = target(e); if (!t) return; e.preventDefault();
            const [g, k] = dragging.split(':'), to = t.dataset.soRow.split(':')[1]; dragging = '';
            upd(g, v => { const all = keysOf(g), i = all.indexOf(k), j = all.indexOf(to); if (i < 0 || j < 0 || i === j) return; all.splice(i, 1); all.splice(j, 0, k); v.order = all; });
            paint();
        });
        return dlg;
    }

    /** « Nom, emoji (et ce que montre l'onglet) » : la petite fenêtre d'un onglet à moi. extra : HTML de plus ; read(form) → les valeurs de plus */
    function askTab({title, submitLabel, name = '', icon = '', extra = '', placeholder = ''} = {}) {
        return new Promise(resolve => {
            let out = null;
            const dlg = window.LCNDA_EXT.openDialog({eyebrow: '', title, submitLabel,
                body: `<div class="form-grid one-column so-edit"><label>${esc(T('Nom de l’onglet'))}<input name="so_name" maxlength="40" autocomplete="off" required placeholder="${esc(placeholder)}"></label>
                    <label>${esc(T('Emoji (facultatif)'))}<input name="so_icon" maxlength="8" autocomplete="off" placeholder="${esc(T('ex. ⏰'))}"></label>${extra}</div>`,
                onSubmit: form => {
                    const nm = cleanName(form.elements.so_name.value); if (!nm) { UI.fail?.(form.elements.so_name, T('Donne un nom à l’onglet.')); form.elements.so_name.focus(); return false; }
                    out = {name: nm, icon: cleanIcon(form.elements.so_icon.value), form}; return true;
                }});
            dlg.querySelector('[name=so_name]').value = name; dlg.querySelector('[name=so_icon]').value = icon;
            setTimeout(() => dlg.querySelector('[name=so_name]')?.focus());
            dlg.addEventListener('close', () => resolve(out));
        });
    }

    UI.tabsOrganizer = {open, arrange, askTab, cleanGroup, cleanName, cleanIcon, readOnly, okKey};
})();
