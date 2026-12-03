/* 🗂 Calques et éléments : le panneau commun « Calques / objets » des éditeurs (comme dans les logiciels de dessin).
 * Branché sur le Tableau (heritage-boards.js) ; fait pour être repris par les autres éditeurs qui ont des calques.
 *
 *   const p = LCNDA_UI.objectsPanel({
 *       host,                 // l'élément où poser le panneau (l'éditeur : le plein écran le garde)
 *       anchor,               // le bouton qui l'ouvre (le panneau se pose dessous ; à 640 px et moins : feuille en bas de l'écran)
 *       title,                // « 🗂 Calques et éléments »
 *       data: () => ({readOnly, layers: [{id, name, main, active, hidden, locked, items: [{id, icon, kind, name, hidden, locked, sel}]}]}),
 *                             // le haut de la liste = le devant : premier calque = celui du dessus, premier élément = celui du dessus
 *       select(id, add), toggle(kind 'layer'|'item', id, 'hidden'|'locked'), rename(layerId, name), removeLayer(id), newLayer(),
 *       activate(layerId), selectLayer(id), moveItem(id, layerId, index), moveLayer(id, index), order(id|null, 'front'|'up'|'down'|'back'),
 *       moveSelToActive(), hasSel(), onClose(),
 *       inline                // vrai : posé dans le panneau de l'éditeur (pas de fenêtre flottante, pas de ×) ; p.mount(hôte) l'y remet
 *   });
 *   p.refresh()   relit data() (léger si rien n'a changé que la sélection) ; p.close() ; p.mount(hôte) ; p.el
 *   Un calque peut avoir sa couleur (color : une pastille devant son nom, comme dans la Mise en page).
 *
 * ⠿ se glisse (souris, doigt) ou se pousse avec ↑ ↓ ; ↑ ↓ sur les noms passent d'une ligne à l'autre ; Échap ferme. */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const norm = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const NARROW = '(max-width: 640px)';
    let seq = 0;

    function objectsPanel(o = {}) {
        const UI = window.LCNDA_UI || {};
        const n0 = ++seq, folded = new Set();
        let data = {layers: []}, sig = '', q = '', drag = null, closed = false;
        const el = document.createElement('section');
        const inline = !!o.inline;
        el.className = 'ui-ob' + (inline ? ' is-inline' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', i18n('Calques et éléments'));
        el.innerHTML = `<header class="ui-ob-head"><span class="ui-ob-handle" aria-hidden="true"></span><div><span class="ui-ob-eyebrow">${esc(i18n('Ordre et affichage'))}</span><h3>${esc(o.title || i18n('🗂 Calques et éléments'))}</h3></div><button type="button" class="icon-button ui-ob-close" data-ob-close title="${esc(i18n('Fermer (Échap)'))}" aria-label="${esc(i18n('Fermer'))}">×</button></header>
            <div class="ui-ob-tools"><input type="search" class="ui-ob-q" data-ob-q placeholder="${esc(i18n('Chercher un élément…'))}" aria-label="${esc(i18n('Chercher un élément'))}"></div>
            <div class="ui-ob-list" data-ob-list data-dnd-off data-ord-off></div>
            <div class="ui-ob-order"><span class="ui-ob-eyebrow">${esc(i18n('Ordre de la sélection'))}</span><span class="segmented ui-ob-seg" role="group" aria-label="${esc(i18n('Ordre de la sélection'))}">
                <button type="button" data-ob-order="front" title="${esc(i18n('Mettre au premier plan'))}" aria-label="${esc(i18n('Mettre au premier plan'))}">⇈</button><button type="button" data-ob-order="up" title="${esc(i18n('Monter d’un cran'))}" aria-label="${esc(i18n('Monter d’un cran'))}">↑</button><button type="button" data-ob-order="down" title="${esc(i18n('Descendre d’un cran'))}" aria-label="${esc(i18n('Descendre d’un cran'))}">↓</button><button type="button" data-ob-order="back" title="${esc(i18n('Mettre à l’arrière-plan'))}" aria-label="${esc(i18n('Mettre à l’arrière-plan'))}">⇊</button></span></div>
            <footer class="ui-ob-foot"><button type="button" class="button small" data-ob-newlayer>${esc(i18n('＋ Nouveau calque'))}</button><button type="button" class="button small secondary" data-ob-movesel>${esc(i18n('Mettre la sélection sur le calque choisi'))}</button></footer>
            <p class="ui-ob-help">${esc(i18n('Caché (👁), un calque ou un élément ne s’affiche pas, ni dans les exports. Verrouillé (🔒), il ne bouge plus. Glisse ⠿ pour changer l’ordre ou le calque (↑ ↓ au clavier). ● : les nouveaux éléments vont sur ce calque.'))}</p>`;
        const list = el.querySelector('[data-ob-list]');
        const get = () => { try { return o.data?.() || {layers: []}; } catch (_) { return {layers: []}; } };
        const itemsOf = L => (L.items || []).filter(it => !q || norm(`${it.name} ${it.kind}`).includes(q) || norm(L.name).includes(q));
        const tg = (kind, what, on, label) => `<button type="button" class="ui-ob-tg${on ? ' is-on' : ''}" data-ob-toggle="${what}" aria-pressed="${what === 'hidden' ? !on : on}" title="${esc(label)}" aria-label="${esc(label)}">${what === 'hidden' ? (on ? '👁' : '<s>👁</s>') : on ? '🔒' : '🔓'}</button>`;
        const itemRow = (L, it) => {
            const nm = it.name || it.kind;
            return `<li class="ui-ob-item${it.sel ? ' is-sel' : ''}${it.hidden ? ' is-hidden' : ''}${it.locked ? ' is-locked' : ''}" data-ob-item="${esc(it.id)}">
                <button type="button" class="ui-ob-grip" data-ob-grip title="${esc(i18n('Glisser pour changer l’ordre ou le calque (↑ ↓ au clavier)'))}" aria-label="${esc(i18n('Changer la place de « {name} » (↑ ↓)', {name: nm}))}">⠿</button>
                <span class="ui-ob-ico" aria-hidden="true">${esc(it.icon || '•')}</span>
                <button type="button" class="ui-ob-name" data-ob-pick aria-pressed="${!!it.sel}" title="${esc(i18n('Choisir sur le tableau (Maj : en ajouter)'))}"><b data-i18n-off>${esc(nm)}</b>${it.name ? `<small>${esc(it.kind || '')}</small>` : ''}</button>
                ${tg('item', 'hidden', !it.hidden, i18n(it.hidden ? 'Afficher' : 'Masquer'))}${tg('item', 'locked', !!it.locked, i18n(it.locked ? 'Déverrouiller' : 'Verrouiller'))}</li>`;
        };
        const layerRow = L => {
            const its = itemsOf(L), open = !folded.has(L.id) || !!q, n = (L.items || []).length;
            if (q && !its.length) return '';
            return `<div class="ui-ob-group${L.active ? ' is-active' : ''}${L.hidden ? ' is-hidden' : ''}${L.locked ? ' is-locked' : ''}${L.main ? ' is-main' : ''}" data-ob-layer="${esc(L.id)}">
                <div class="ui-ob-lrow">
                    ${L.main ? '<span class="ui-ob-grip is-none" aria-hidden="true"></span>' : `<button type="button" class="ui-ob-grip" data-ob-lgrip title="${esc(i18n('Glisser pour changer l’ordre des calques (↑ ↓ au clavier)'))}" aria-label="${esc(i18n('Changer la place du calque « {name} » (↑ ↓)', {name: L.name}))}">⠿</button>`}
                    <button type="button" class="ui-ob-fold" data-ob-fold aria-expanded="${open}" title="${esc(i18n(open ? 'Replier' : 'Déplier'))}" aria-label="${esc(i18n(open ? 'Replier' : 'Déplier'))}">${open ? '▾' : '▸'}</button>
                    <label class="ui-ob-act" title="${esc(i18n('Les nouveaux éléments vont sur ce calque'))}"><input type="radio" name="ob-act-${n0}" data-ob-active ${L.active ? 'checked' : ''} aria-label="${esc(i18n('Calque où vont les nouveaux éléments : {name}', {name: L.name}))}"></label>
                    ${L.color ? `<i class="ui-ob-lcolor" style="background:${esc(L.color)}" aria-hidden="true"></i>` : ''}${L.main ? `<span class="ui-ob-lname">${esc(L.name)}</span>` : `<input class="ui-ob-lname" data-ob-lname value="${esc(L.name)}" maxlength="60" aria-label="${esc(i18n('Nom du calque'))}" data-i18n-off>`}
                    <span class="ui-ob-count" title="${esc(i18n('{n} sur ce calque', {n: String(n)}))}">${n}</span>
                    ${L.main ? '' : tg('layer', 'hidden', !L.hidden, i18n(L.hidden ? 'Afficher le calque' : 'Masquer le calque')) + tg('layer', 'locked', !!L.locked, i18n(L.locked ? 'Déverrouiller le calque' : 'Verrouiller le calque'))}
                    <button type="button" class="ui-ob-tg" data-ob-lmore title="${esc(i18n('Plus : renommer, choisir ce qu’il contient, supprimer…'))}" aria-label="${esc(i18n('Plus'))}">⋯</button>
                </div>
                ${open ? `<ul class="ui-ob-items" aria-label="${esc(L.name)}">${its.map(it => itemRow(L, it)).join('') || `<li class="ui-ob-empty">${esc(i18n('Vide : glisse un élément ici.'))}</li>`}</ul>` : ''}</div>`;
        };
        const keyOf = a => (a?.closest?.('[data-ob-item]') ? `i:${a.closest('[data-ob-item]').dataset.obItem}` : a?.closest?.('[data-ob-layer]') ? `l:${a.closest('[data-ob-layer]').dataset.obLayer}` : '');
        function draw() {
            const f = document.activeElement, inside = list.contains(f), k = inside ? keyOf(f) : '', what = inside ? [...f.attributes].map(a => a.name).find(x => x.startsWith('data-ob-')) : '', top = list.scrollTop;
            list.innerHTML = data.layers.map(layerRow).join('') || `<p class="ui-ob-empty">${esc(i18n('Rien trouvé.'))}</p>`;
            list.scrollTop = top;
            if (k && what) { const host = k.startsWith('i:') ? list.querySelector(`[data-ob-item="${CSS.escape(k.slice(2))}"]`) : list.querySelector(`[data-ob-layer="${CSS.escape(k.slice(2))}"] .ui-ob-lrow`); host?.querySelector(`[${what}]`)?.focus({preventScroll: true}); }
            const ro = !!data.readOnly;
            el.querySelectorAll('[data-ob-newlayer], [data-ob-movesel], [data-ob-order]').forEach(b => { b.disabled = ro; });
            el.querySelector('[data-ob-movesel]').hidden = !o.hasSel?.();
            el.querySelectorAll('[data-ob-order]').forEach(b => { b.disabled = ro || !o.hasSel?.(); });
            el.classList.toggle('is-ro', ro);
        }
        const selSig = () => data.layers.map(L => (L.items || []).filter(i => i.sel).map(i => i.id).join(',')).join('|');
        function refresh() {
            if (closed || drag) return;
            data = get();
            const s = JSON.stringify(data.layers.map(L => [L.id, L.name, L.active, L.hidden, L.locked, (L.items || []).map(i => [i.id, i.name, i.kind, i.hidden, i.locked])])) + q + data.readOnly + [...folded].join();
            // un nom de calque en cours d'écriture : on attend qu'il soit fini
            if (s !== sig) { if (document.activeElement?.matches?.('[data-ob-lname]') && list.contains(document.activeElement)) { sig = ''; return; } sig = s; draw(); return; }
            // seule la sélection a changé : les lignes surlignées, sans tout redessiner
            const on = new Set(data.layers.flatMap(L => (L.items || []).filter(i => i.sel).map(i => i.id)));
            list.querySelectorAll('[data-ob-item]').forEach(li => { const v = on.has(li.dataset.obItem); li.classList.toggle('is-sel', v); li.querySelector('[data-ob-pick]')?.setAttribute('aria-pressed', String(v)); });
            el.querySelector('[data-ob-movesel]').hidden = !o.hasSel?.();
            el.querySelectorAll('[data-ob-order]').forEach(b => { b.disabled = !!data.readOnly || !o.hasSel?.(); });
            const first = list.querySelector('.ui-ob-item.is-sel'); if (first && on.size === 1 && !list.contains(document.activeElement)) first.scrollIntoView({block: 'nearest'});
        }
        // ── où le poser : sous le bouton ; feuille en bas sur un petit écran ──
        const mq = window.matchMedia ? window.matchMedia(NARROW) : null;
        function place() {
            if (closed || inline) return;
            const narrow = !!mq?.matches; el.classList.toggle('is-sheet', narrow);
            if (narrow || !o.anchor) { el.style.left = el.style.top = ''; return; }
            const r = o.anchor.getBoundingClientRect(), w = el.offsetWidth, vw = innerWidth, vh = innerHeight;
            el.style.left = Math.max(8, Math.min(r.right - w, vw - w - 8)) + 'px';
            el.style.top = Math.max(8, Math.min(r.bottom + 8, vh - 200)) + 'px';
            el.style.maxHeight = Math.max(200, vh - Math.max(8, Math.min(r.bottom + 8, vh - 200)) - 12) + 'px';
        }
        function close() { if (closed) return; closed = true; removeEventListener('resize', place); mq?.removeEventListener?.('change', place); el.remove(); o.anchor?.setAttribute('aria-expanded', 'false'); o.anchor?.classList.remove('is-on'); o.onClose?.(); }
        // ── ↑ ↓ : une place plus haut ou plus bas ; au bord d'un calque, sur le calque voisin ──
        function stepItem(id, d) {
            const Ls = data.layers, li = Ls.findIndex(L => (L.items || []).some(i => i.id === id)); if (li < 0) return false;
            const arr = Ls[li].items, k = arr.findIndex(i => i.id === id);
            if (k + d >= 0 && k + d < arr.length) { o.moveItem?.(id, Ls[li].id, k + d); return true; }
            const L2 = Ls[li + d]; if (!L2) return false;
            o.moveItem?.(id, L2.id, d < 0 ? (L2.items || []).length : 0); return true;
        }
        function stepLayer(id, d) {
            const real = data.layers.filter(L => !L.main), k = real.findIndex(L => L.id === id);
            if (k < 0 || k + d < 0 || k + d >= real.length) return false;
            o.moveLayer?.(id, k + d); return true;
        }
        const refocus = sel0 => requestAnimationFrame(() => list.querySelector(sel0)?.focus({preventScroll: false}));
        // ── glisser ⠿ (souris ou doigt) ──
        const clearMarks = () => list.querySelectorAll('.is-drop-above, .is-drop-below, .is-drop-into, .is-drag').forEach(x => x.classList.remove('is-drop-above', 'is-drop-below', 'is-drop-into', 'is-drag'));
        list.addEventListener('pointerdown', e => {
            const g = e.target.closest('[data-ob-grip], [data-ob-lgrip]'); if (!g || e.button || data.readOnly) return;
            const layer = g.matches('[data-ob-lgrip]'), row = layer ? g.closest('[data-ob-layer]') : g.closest('[data-ob-item]');
            drag = {layer, id: layer ? row.dataset.obLayer : row.dataset.obItem, row, x: e.clientX, y: e.clientY, moved: false, target: null};
            try { g.setPointerCapture(e.pointerId); } catch (_) {}
            e.preventDefault();
        });
        list.addEventListener('pointermove', e => {
            if (!drag) return;
            if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
            drag.moved = true; clearMarks(); drag.row.classList.add('is-drag'); drag.target = null;
            const lr = list.getBoundingClientRect(); if (e.clientY < lr.top + 24) list.scrollTop -= 12; else if (e.clientY > lr.bottom - 24) list.scrollTop += 12;
            const under = document.elementFromPoint(e.clientX, e.clientY); if (!under || !list.contains(under)) return;
            if (drag.layer) {
                const grp = under.closest('[data-ob-layer]'); if (!grp || grp === drag.row) return;
                const r = grp.getBoundingClientRect(), below = grp.classList.contains('is-main') || e.clientY > r.top + r.height / 2;
                const real = data.layers.filter(L => !L.main && L.id !== drag.id); let k = grp.classList.contains('is-main') ? real.length : real.findIndex(L => L.id === grp.dataset.obLayer); if (k < 0) return;
                if (below && !grp.classList.contains('is-main')) k++;
                grp.classList.add(below ? 'is-drop-below' : 'is-drop-above'); drag.target = {index: k};
                return;
            }
            const li = under.closest('[data-ob-item]'), grp = under.closest('[data-ob-layer]'); if (!grp) return;
            const L = data.layers.find(x => x.id === grp.dataset.obLayer); if (!L) return;
            const others = (L.items || []).filter(i => i.id !== drag.id);
            if (li && li !== drag.row) { const r = li.getBoundingClientRect(), below = e.clientY > r.top + r.height / 2; let k = others.findIndex(i => i.id === li.dataset.obItem); if (below) k++; li.classList.add(below ? 'is-drop-below' : 'is-drop-above'); drag.target = {layer: L.id, index: k}; return; }
            if (!li) { grp.classList.add('is-drop-into'); drag.target = {layer: L.id, index: under.closest('.ui-ob-lrow') ? 0 : others.length}; }
        });
        const endDrag = e => {
            if (!drag) return; const d = drag; drag = null; clearMarks();
            try { e.target.releasePointerCapture?.(e.pointerId); } catch (_) {}
            if (!d.moved || !d.target || e.type === 'pointercancel') { refresh(); return; }
            if (d.layer) o.moveLayer?.(d.id, d.target.index); else o.moveItem?.(d.id, d.target.layer, d.target.index);
            refresh();
        };
        list.addEventListener('pointerup', endDrag); list.addEventListener('pointercancel', endDrag);
        // ── clics ──
        el.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
            if (b.matches('[data-ob-close]')) { close(); o.anchor?.focus?.(); return; }
            if (b.matches('[data-ob-newlayer]')) { o.newLayer?.(); refresh(); requestAnimationFrame(() => { const inp = list.querySelector('.ui-ob-group.is-active [data-ob-lname]'); inp?.focus(); inp?.select(); }); return; }
            if (b.matches('[data-ob-movesel]')) { o.moveSelToActive?.(); refresh(); return; }
            if (b.matches('[data-ob-order]')) { o.order?.(null, b.dataset.obOrder); refresh(); return; }
            const itemEl = b.closest('[data-ob-item]'), grp = b.closest('[data-ob-layer]');
            if (b.matches('[data-ob-pick]') && itemEl) { o.select?.(itemEl.dataset.obItem, e.shiftKey || e.metaKey || e.ctrlKey); refresh(); return; }
            if (b.matches('[data-ob-toggle]')) { const what = b.dataset.obToggle; if (itemEl) o.toggle?.('item', itemEl.dataset.obItem, what); else if (grp) o.toggle?.('layer', grp.dataset.obLayer, what); refresh(); refocus(itemEl ? `[data-ob-item="${CSS.escape(itemEl.dataset.obItem)}"] [data-ob-toggle="${what}"]` : `[data-ob-layer="${CSS.escape(grp.dataset.obLayer)}"] > .ui-ob-lrow [data-ob-toggle="${what}"]`); return; }
            if (b.matches('[data-ob-fold]') && grp) { const id = grp.dataset.obLayer; if (folded.has(id)) folded.delete(id); else folded.add(id); refresh(); refocus(`[data-ob-layer="${CSS.escape(id)}"] [data-ob-fold]`); return; }
            if (b.matches('[data-ob-lmore]') && grp) { layerMenu(b, grp.dataset.obLayer); }
        });
        el.addEventListener('change', e => {
            const grp = e.target.closest('[data-ob-layer]'); if (!grp) return;
            if (e.target.matches('[data-ob-active]')) { o.activate?.(grp.dataset.obLayer); refresh(); }
            if (e.target.matches('[data-ob-lname]')) { const v = e.target.value.trim(); if (v) o.rename?.(grp.dataset.obLayer, v.slice(0, 60)); sig = ''; e.target.blur(); refresh(); }
        });
        el.querySelector('[data-ob-q]').addEventListener('input', e => { q = norm(e.target.value.trim()); refresh(); });
        function layerMenu(btn, id) {
            const L = data.layers.find(x => x.id === id); if (!L || !UI.menuAt) return;
            const real = data.layers.filter(x => !x.main), k = real.findIndex(x => x.id === id);
            UI.menuAt(btn, [
                !L.main && {icon: '✎', label: i18n('Renommer'), run: () => { const inp = list.querySelector(`[data-ob-layer="${CSS.escape(id)}"] [data-ob-lname]`); inp?.focus(); inp?.select(); }},
                {icon: '⬚', label: i18n('Choisir ce qu’il contient'), run: () => { o.selectLayer?.(id); refresh(); }},
                !L.main && {icon: '↑', label: i18n('Monter le calque'), disabled: k <= 0 || data.readOnly, run: () => { stepLayer(id, -1); refresh(); }},
                !L.main && {icon: '↓', label: i18n('Descendre le calque'), disabled: k < 0 || k >= real.length - 1 || data.readOnly, run: () => { stepLayer(id, 1); refresh(); }},
                !L.main && {icon: '🗑', label: i18n('Supprimer le calque'), help: i18n('Ses éléments vont sur le calque principal. ↶ Annuler juste après.'), danger: true, disabled: data.readOnly, run: () => { o.removeLayer?.(id); refresh(); }},
            ].filter(Boolean), {title: L.name});
        }
        // clic droit sur une ligne : l'ordre, afficher, verrouiller
        list.addEventListener('contextmenu', e => {
            const li = e.target.closest('[data-ob-item]'); if (!li || !UI.contextMenu || e.target.closest('input')) return;
            e.preventDefault(); e.stopPropagation();
            const id = li.dataset.obItem, it = data.layers.flatMap(L => L.items || []).find(x => x.id === id); if (!it) return;
            if (!it.sel) o.select?.(id, false);
            const ro = !!data.readOnly;
            UI.contextMenu(e, [ // K14 : le menu commun de l'app
                {icon: '⇈', label: i18n('Mettre au premier plan'), shortcut: ']', disabled: ro, run: () => { o.order?.(id, 'front'); refresh(); }},
                {icon: '↑', label: i18n('Monter d’un cran'), disabled: ro, run: () => { o.order?.(id, 'up'); refresh(); }},
                {icon: '↓', label: i18n('Descendre d’un cran'), disabled: ro, run: () => { o.order?.(id, 'down'); refresh(); }},
                {icon: '⇊', label: i18n('Mettre à l’arrière-plan'), shortcut: '[', disabled: ro, run: () => { o.order?.(id, 'back'); refresh(); }},
                '-',
                {icon: '👁', label: i18n(it.hidden ? 'Afficher' : 'Masquer'), disabled: ro, run: () => { o.toggle?.('item', id, 'hidden'); refresh(); }},
                {icon: '🔒', label: i18n(it.locked ? 'Déverrouiller' : 'Verrouiller'), disabled: ro, run: () => { o.toggle?.('item', id, 'locked'); refresh(); }},
            ], {title: it.name || it.kind});
        });
        // ── clavier ──
        el.addEventListener('keydown', e => {
            if (e.key === 'Escape') { if (inline || e.target.matches('[data-ob-q]') && e.target.value) return; e.preventDefault(); e.stopPropagation(); close(); o.anchor?.focus?.(); return; }
            const up = e.key === 'ArrowUp', down = e.key === 'ArrowDown'; if (!up && !down) return;
            const g = e.target.closest('[data-ob-grip], [data-ob-lgrip]');
            if (g && !e.target.matches('input')) {
                e.preventDefault(); if (data.readOnly) return;
                const d = up ? -1 : 1;
                if (g.matches('[data-ob-lgrip]')) { const id = g.closest('[data-ob-layer]').dataset.obLayer; if (stepLayer(id, d)) { refresh(); refocus(`[data-ob-layer="${CSS.escape(id)}"] [data-ob-lgrip]`); } }
                else { const id = g.closest('[data-ob-item]').dataset.obItem; if (stepItem(id, d)) { refresh(); refocus(`[data-ob-item="${CSS.escape(id)}"] [data-ob-grip]`); } }
                return;
            }
            if (e.target.matches('[data-ob-pick], [data-ob-lname], [data-ob-fold]') || e.target.matches('[data-ob-q]') && down) {
                const all = [...list.querySelectorAll('[data-ob-pick], .ui-ob-lrow [data-ob-fold]')], k = all.indexOf(e.target.closest('.ui-ob-lrow') && !e.target.matches('[data-ob-pick]') ? e.target.closest('.ui-ob-lrow').querySelector('[data-ob-fold]') : e.target);
                const next = all[e.target.matches('[data-ob-q]') ? 0 : k + (up ? -1 : 1)]; if (next) { e.preventDefault(); next.focus(); }
            }
        });
        el.addEventListener('pointerdown', e => e.stopPropagation()); // pas jusqu'au fond de l'éditeur
        el.addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); }); // ↑ ↓, Suppr… : pour le panneau, pas pour l'éditeur derrière
        (o.host || document.body).appendChild(el);
        o.anchor?.setAttribute('aria-expanded', 'true'); o.anchor?.classList.add('is-on');
        refresh(); place();
        addEventListener('resize', place); mq?.addEventListener?.('change', place);
        if (inline) el.querySelector('[data-ob-close]').hidden = true;
        else requestAnimationFrame(() => { place(); (list.querySelector('.ui-ob-item.is-sel [data-ob-pick]') || el.querySelector('[data-ob-q]')).focus({preventScroll: true}); });
        /** posé ailleurs (le panneau de l'éditeur a été redessiné) : le même panneau, son filtre et ses calques repliés gardés */
        const mount = host => { if (closed || !host) return; if (el.parentNode !== host) host.appendChild(el); sig = ''; refresh(); };
        return {el, refresh, close, place, mount, get isOpen() { return !closed; }};
    }
    const install = () => { const UI = window.LCNDA_UI = window.LCNDA_UI || {}; UI.objectsPanel = objectsPanel; };
    install();
    // app-ui.js remplace parfois window.LCNDA_UI : on se réinstalle au chargement
    if (document.readyState !== 'complete') addEventListener('DOMContentLoaded', install);
})();
