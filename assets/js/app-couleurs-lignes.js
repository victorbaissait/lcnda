/* LCNDA — 🎨 Colorer les lignes de la liste Personnes (maquette validée docs/design/couleurs-lignes-distances.html, partie 1).
 * Listes → Personnes : ⋯ → « 🎨 Colorer les lignes… » ; la colonne de gauche (liste des personnes) suit le même réglage.
 *
 * « genealogie-row-colors » = {mode: 'none' | 'branch' | 'rules', rules: [{k, c, label}], tint: bool} (suit la base, les 💾 Réglages
 * enregistrés, défaut du site)
 *   none (défaut) : comme avant ; branch : côté du père / côté de la mère (mêmes couleurs que les branches du design de l'arbre) ;
 *   rules (avancé) : mes propres règles, k = 'pat' | 'mat' | 'living' | 'sosa' | 'label' (label = numéro de l'étiquette),
 *   c = la couleur (UI.colorField) ; la première règle vraie colore la ligne ; ⠿ ou ↑ / ↓ pour l'ordre ;
 *   tint : teinter aussi le fond de la ligne (léger).
 * Le dessin : une bande de couleur à gauche de la ligne (et le fond teinté, au choix, par color-mix) : le texte garde ses couleurs,
 * lisible en clair comme en sombre. Le tri et les filtres ne changent pas. Les couleurs de départ sont celles que l'app a déjà
 * (branches du design de l'arbre, vert de la pastille « en vie », bleu du badge Sosa, couleur de chaque étiquette).
 * Les données (branche, Sosa, vivant, étiquettes) viennent du serveur (GET row_colors, lib/couleurs_lignes.php) : un invité ne reçoit
 * rien pour une fiche confidentielle, ni pour une personne vivante quand le propriétaire les masque.
 * Aucun script en ligne ni attribut on… (CSP) : tout passe par addEventListener.
 */
(() => {
    'use strict';
    const KEY = 'genealogie-row-colors';
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const HEX = /^#[0-9a-f]{6}$/i;
    const KINDS = ['pat', 'mat', 'living', 'sosa', 'label'];
    const ro = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    const readJ = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };

    /* ═════ les couleurs que l'app a déjà ═════ */
    function treeRules() { const d = readJ('genealogie-tree-design'); return d && typeof d === 'object' && d.rules && typeof d.rules === 'object' ? d.rules : {}; }
    function cssVar(name, dflt) { try { const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return HEX.test(v) ? v : dflt; } catch (_) { return dflt; } }
    let labelsCache = null, labelsAt = 0;
    const labelColor = id => { const l = (labelsCache || []).find(x => Number(x.id) === Number(id)); return l && HEX.test(String(l.color || '')) ? l.color : '#7a4fd6'; };
    function defColor(k, label) {
        const r = treeRules();
        if (k === 'pat') return HEX.test(String(r.pat || '')) ? r.pat : '#1971c2';  // branche paternelle du design de l'arbre
        if (k === 'mat') return HEX.test(String(r.mat || '')) ? r.mat : '#c2255c';  // branche maternelle du design de l'arbre
        if (k === 'living') return '#20c56b';                                       // la pastille « en vie » de la colonne
        if (k === 'sosa') return cssVar('--person-badge-sosa-bg', '#055dff');       // le badge Sosa (Couleurs des badges)
        if (k === 'label') return labelColor(label);                                 // la couleur de l'étiquette
        return '#888888';
    }
    const DEFAULT_RULES = () => [{k: 'living', c: defColor('living')}, {k: 'pat', c: defColor('pat')}, {k: 'mat', c: defColor('mat')}];

    /* ═════ le réglage ═════ */
    function clean(v) {
        v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
        const rules = (Array.isArray(v.rules) ? v.rules : []).slice(0, 20).map(r => {
            const k = KINDS.includes(r?.k) ? r.k : null; if (!k) return null;
            const o = {k, c: HEX.test(String(r.c || '')) ? String(r.c).toLowerCase() : defColor(k, r.label)};
            if (k === 'label') { const id = Number(r.label) || 0; if (!id) return null; o.label = id; }
            return o;
        }).filter(Boolean);
        return {mode: ['branch', 'rules'].includes(v.mode) ? v.mode : 'none', rules: v.rules === undefined ? DEFAULT_RULES() : rules, tint: v.tint === true};
    }
    const settings = () => clean(readJ(KEY));
    function write(v) {
        const c = clean(v), d = clean({});
        try { if (c.mode === 'none' && !c.tint && JSON.stringify(c.rules) === JSON.stringify(d.rules)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) {}
    }

    /* ═════ la couleur d'une fiche ═════ */
    const test = (r, f) => (r.k === 'pat' ? !!f.f : r.k === 'mat' ? !!f.m : r.k === 'living' ? !!f.v : r.k === 'sosa' ? !!f.s : r.k === 'label' ? (f.l || []).some(x => x === r.label || x === '*') : false);
    /** f = {f, m, s, v, l} (null : la fiche n'a rien à montrer) → la couleur, ou '' */
    function colorOf(f, s = settings()) {
        if (!f || s.mode === 'none') return '';
        if (s.mode === 'branch') return f.f ? defColor('pat') : f.m ? defColor('mat') : '';
        for (const r of s.rules) if (test(r, f)) return r.c;
        return '';
    }

    /* ═════ les données des fiches (gardées jusqu'à la prochaine écriture) ═════ */
    const cache = new Map(); let cacheKey = '';
    const rootId = () => Number(A().state?.bootstrap?.startPersonId) || 0;
    async function flagsFor(ids) {
        const key = `${rootId()}|${A().state?.writeCount || 0}`;
        if (key !== cacheKey) { cache.clear(); cacheKey = key; }
        const miss = ids.filter(id => !cache.has(id));
        for (let i = 0; i < miss.length; i += 400) {
            const part = miss.slice(i, i + 400);
            try {
                const r = await A().api('row_colors', {ids: part.join(','), root: rootId()});
                const rows = r?.rows || {};
                part.forEach(id => cache.set(id, rows[id] || null));
            } catch (_) { part.forEach(id => cache.set(id, null)); }
        }
        return new Map(ids.map(id => [id, cache.get(id) || null]));
    }

    /* ═════ le dessin : la colonne de gauche, le tableau et les vignettes de Listes → Personnes ═════ */
    function rowsIn(rootEl) {
        if (!rootEl) return [];
        const out = [];
        rootEl.querySelectorAll('.person-list-item[data-person-id]').forEach(el => out.push([el, Number(el.dataset.personId)]));
        rootEl.querySelectorAll('table.data-table tr[data-sel-id]').forEach(el => out.push([el, Number(el.dataset.selId)]));
        rootEl.querySelectorAll('.ui-card').forEach(c => { const b = c.matches('[data-open-person]') ? c : c.querySelector('[data-open-person]'); if (b) out.push([c, Number(b.dataset.openPerson)]); });
        return out.filter(([, id]) => id > 0);
    }
    function clear(el) { el.style.removeProperty('--lc-rowc'); el.removeAttribute('data-lc-rowc'); el.classList.remove('lc-rowc-tint'); }
    let seq = 0;
    async function paint(rootEl) {
        const rows = rowsIn(rootEl); if (!rows.length) return;
        const s = settings(), my = ++seq;
        if (s.mode === 'none') { rows.forEach(([el]) => clear(el)); return; }
        if (s.rules.some(r => r.k === 'label') && !labelsCache) await loadLabels();
        const flags = await flagsFor([...new Set(rows.map(([, id]) => id))]);
        if (my !== seq && rootEl.isConnected === false) return;
        rows.forEach(([el, id]) => {
            const c = colorOf(flags.get(id), s);
            if (!c) { clear(el); return; }
            el.style.setProperty('--lc-rowc', c); el.setAttribute('data-lc-rowc', '');
            el.classList.toggle('lc-rowc-tint', s.tint);
        });
    }
    /** tout ce qui est à l'écran (après un changement du réglage) */
    function repaintAll() {
        paint(document.getElementById('person-list'));
        if (A().state?.module === 'listes' && A().state?.listType === 'persons') paint(document.getElementById('table-target'));
    }
    async function loadLabels() {
        if (labelsCache && Date.now() - labelsAt < 60000) return labelsCache;
        try { const r = await A().api('people_filter_choices'); labelsCache = (r?.labels || []).map(l => ({id: Number(l.id), name: String(l.name || ''), color: l.color || ''})); labelsAt = Date.now(); } catch (_) { labelsCache = labelsCache || []; }
        return labelsCache;
    }

    /* ═════ la fenêtre « 🎨 Colorer les lignes » ═════ */
    const pm = (y, n) => `<span class="cd-pm"><span class="cd-y">✓ ${esc(T(y))}</span> · <span class="cd-n">✗ ${esc(T(n))}</span></span>`;
    const kindName = (k, label) => (k === 'pat' ? T('Branche paternelle') : k === 'mat' ? T('Branche maternelle') : k === 'living' ? T('Personne vivante') : k === 'sosa' ? T('Ancêtre (numéro Sosa)')
        : T('Étiquette « {n} »', {n: (labelsCache || []).find(l => l.id === Number(label))?.name || T('étiquette')}));
    function kindOptions(r) {
        const base = ['pat', 'mat', 'living', 'sosa'].map(k => `<option value="${k}"${r.k === k ? ' selected' : ''}>${esc(kindName(k))}</option>`);
        const labs = (labelsCache || []).map(l => `<option value="label:${l.id}"${r.k === 'label' && r.label === l.id ? ' selected' : ''}>${esc(kindName('label', l.id))}</option>`);
        if (r.k === 'label' && !(labelsCache || []).some(l => l.id === r.label)) labs.push(`<option value="label:${r.label}" selected>${esc(T('Étiquette « {n} »', {n: T('étiquette retirée')}))}</option>`);
        return base.join('') + (labs.length ? `<optgroup label="${esc(T('Étiquettes'))}">${labs.join('')}</optgroup>` : '');
    }
    const ruleHtml = (r, i, n) => `<div class="order-row cd-rule" draggable="true" data-cd-rule>
            <span class="order-grip" title="${esc(T('Glisser pour changer l’ordre'))}" aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span>
            <span class="cd-sw" data-cd-sw data-c="${esc(r.c)}"></span>
            <select data-cd-kind aria-label="${esc(T('Ce qui colore la ligne'))}">${kindOptions(r)}</select>
            <span class="cd-rule-acts"><button type="button" class="icon-button small" data-cd-up aria-label="${esc(T('Monter'))}"${i ? '' : ' disabled'}>↑</button><button type="button" class="icon-button small" data-cd-down aria-label="${esc(T('Descendre'))}"${i < n - 1 ? '' : ' disabled'}>↓</button><button type="button" class="icon-button small" data-cd-del aria-label="${esc(T('Retirer cette règle'))}">✕</button></span></div>`;
    // l'aperçu : noms fictifs (la maquette)
    const SAMPLES = [{n: 'Jean MAZAUD', y: '1890–1961', f: {f: 1, m: 0, s: 1, v: 0, l: []}}, {n: 'Louise LACOMBE', y: '1894–1970', f: {f: 0, m: 1, s: 1, v: 0, l: ['*']}},
        {n: 'Paul MAZAUD', y: T('né en 1951'), f: {f: 0, m: 0, s: 0, v: 1, l: []}}, {n: 'Rose DURAND', y: '1921–2004', f: {f: 0, m: 1, s: 1, v: 0, l: []}}, {n: 'Henri VALOMBRE', y: '1870–1932', f: {f: 0, m: 0, s: 0, v: 0, l: ['*']}}];
    function bodyHtml(s) {
        const opt = (v, title, sub, y, n) => `<label class="cd-o"><input type="radio" name="cd_mode" value="${v}"${s.mode === v ? ' checked' : ''}><span><b>${esc(T(title))}</b>${sub ? ` ${esc(T(sub))}` : ''}${pm(y, n)}</span></label>`;
        return `<div class="cd cd-dlg"><div class="cd-row"><div class="cd-opts">
            ${opt('none', 'Pas de couleur', '(comme aujourd’hui)', 'liste calme', 'rien ne se repère d’un coup d’œil')}
            ${opt('branch', 'Selon la branche', ': paternelle / maternelle', 'on voit tout de suite de quel côté est chacun', 'les personnes hors de tes ancêtres restent sans couleur')}
            <details class="cd-adv" data-cd-adv${s.mode === 'rules' ? ' open' : ''}><summary>${esc(T('⚙️ Réglages avancés ▸ — mes propres règles'))}</summary>
                ${opt('rules', 'Mes propres règles', '', 'tu choisis ce qui se voit', 'un peu plus long à régler')}
                <p class="cd-note">${esc(T('La première règle vraie colore la ligne. Glisser ⠿ (ou ↑ ↓) pour changer l’ordre.'))}</p>
                <div class="cd-rules" data-cd-rules>${s.rules.map((r, i) => ruleHtml(r, i, s.rules.length)).join('')}</div>
                <button type="button" class="button small secondary cd-add" data-cd-add>${esc(T('＋ Ajouter une règle'))}</button>
                <label class="cd-chk"><input type="checkbox" data-cd-tint${s.tint ? ' checked' : ''}><span>${esc(T('Teinter aussi le fond de la ligne (léger)'))}${pm('la couleur se voit de loin', 'la liste est plus chargée')}</span></label>
            </details></div>
            <div><div class="cd-list" data-cd-pv aria-live="polite" data-i18n-off></div><p class="cd-note">${esc(T('Le tri et les filtres ne changent pas. Les invités voient les mêmes couleurs, sans les personnes masquées.'))}</p></div></div>
            <div class="cd-actions"><button type="button" class="button small secondary" data-ui-reset>${esc(T('↺ Remettre comme au départ'))}</button></div></div>`;
    }
    function previewInto(dlg, s) {
        const pv = dlg.querySelector('[data-cd-pv]'); if (!pv) return;
        pv.innerHTML = SAMPLES.map(p => `<div class="cd-p" data-cd-sample>${esc(p.n)}<small>${esc(p.y)}</small></div>`).join('');
        [...pv.children].forEach((el, i) => { const c = colorOf(SAMPLES[i].f, s); if (c) { el.style.setProperty('--lc-rowc', c); el.setAttribute('data-lc-rowc', ''); el.classList.toggle('lc-rowc-tint', s.tint); } });
    }
    /** ce que dit la fenêtre (l'ordre des règles est celui de l'écran) */
    function readDlg(dlg) {
        const mode = dlg.querySelector('[name="cd_mode"]:checked')?.value || 'none';
        const rules = [...dlg.querySelectorAll('[data-cd-rule]')].map(row => {
            const v = row.querySelector('[data-cd-kind]').value, c = row.querySelector('[data-cd-sw]')?._cdField?.value || row.querySelector('[data-cd-sw]')?.dataset.c || '';
            return v.startsWith('label:') ? {k: 'label', label: Number(v.slice(6)), c} : {k: v, c};
        });
        return {mode, rules, tint: !!dlg.querySelector('[data-cd-tint]')?.checked};
    }
    function fillColors(dlg) {
        dlg.querySelectorAll('[data-cd-sw]').forEach(sw => {
            if (sw._cdField) return;
            const f = UI().colorField ? UI().colorField({value: sw.dataset.c || '#1971c2', compact: true}) : null; if (!f) return;
            sw._cdField = f; sw.appendChild(f);
        });
    }
    function renumber(list) {
        const rows = [...list.querySelectorAll('[data-cd-rule]')];
        rows.forEach((r, i) => { const n = r.querySelector('.order-number'); if (n) n.textContent = String(i + 1).padStart(2, '0'); r.querySelector('[data-cd-up]').disabled = i === 0; r.querySelector('[data-cd-down]').disabled = i === rows.length - 1; });
    }
    let dlgOpen = null;
    async function openDialog() {
        if (ro()) return;
        await loadLabels();
        const opener = ext.openDialog;
        const s = settings();
        let dlg;
        if (opener) dlg = opener({eyebrow: T('LISTE PERSONNES'), title: T('🎨 Colorer les lignes'), wide: true, submitLabel: 'Fermer', onSubmit: () => true, body: bodyHtml(s)});
        else {
            dlg = document.createElement('dialog'); dlg.className = 'modal h-modal h-modal-wide';
            dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(T('LISTE PERSONNES'))}</span><h2>${esc(T('🎨 Colorer les lignes'))}</h2></div><button class="icon-button" type="submit" aria-label="${esc(T('Fermer'))}">×</button></div><div class="h-dialog-body">${bodyHtml(s)}</div><div class="modal-actions"><span class="spacer"></span><button type="submit" class="button secondary">${esc(T('Fermer'))}</button></div></form>`;
            document.body.appendChild(dlg); dlg.addEventListener('close', () => dlg.remove()); dlg.showModal();
        }
        dlg.classList.add('cd-modal'); dlgOpen = dlg;
        dlg.addEventListener('close', () => { if (dlgOpen === dlg) dlgOpen = null; });
        const list = () => dlg.querySelector('[data-cd-rules]');
        const draw = () => {
            const cur = settings();
            const body = dlg.querySelector('.cd-dlg'); const open = dlg.querySelector('[data-cd-adv]')?.open;
            const tmp = document.createElement('div'); tmp.innerHTML = bodyHtml(cur); body.replaceWith(tmp.firstElementChild);
            if (open) dlg.querySelector('[data-cd-adv]').open = true;
            fillColors(dlg); bindList(); previewInto(dlg, cur);
        };
        const bindList = () => { const l = list(); if (l && !l.dataset.cdDrag && A().setupDragOrder) { l.dataset.cdDrag = '1'; A().setupDragOrder(l); l.addEventListener('dragend', () => { renumber(l); toRules(); changed(); }); } };
        const changed = () => l0().dispatchEvent(new Event('change', {bubbles: true}));
        const l0 = () => dlg.querySelector('.cd-dlg') || dlg;
        /** toucher une règle, c'est vouloir ses propres règles */
        const toRules = () => { const r = dlg.querySelector('[name="cd_mode"][value="rules"]'); if (r && !r.checked) r.checked = true; };
        const save = () => { write(readDlg(dlg)); previewInto(dlg, settings()); repaintAll(); };
        fillColors(dlg); bindList(); previewInto(dlg, s);
        dlg.addEventListener('change', e => {
            const k = e.target.closest?.('[data-cd-kind]');
            if (k) { // une autre sorte de règle : sa couleur de départ (celle que l'app a déjà)
                const v = k.value, sw = k.closest('[data-cd-rule]').querySelector('[data-cd-sw]'), c = v.startsWith('label:') ? defColor('label', Number(v.slice(6))) : defColor(v);
                if (sw?._cdField) sw._cdField.value = c; else if (sw) sw.dataset.c = c;
                toRules();
            }
            if (e.target.closest?.('[data-cd-sw]')) toRules();
        }, true);
        dlg.addEventListener('click', e => {
            const b = e.target.closest?.('[data-cd-add], [data-cd-up], [data-cd-down], [data-cd-del]'); if (!b) return;
            e.preventDefault(); const l = list();
            if (b.matches('[data-cd-add]')) {
                const used = new Set(readDlg(dlg).rules.map(r => r.k === 'label' ? `label:${r.label}` : r.k));
                const next = ['pat', 'mat', 'living', 'sosa'].find(k => !used.has(k)) || ((labelsCache || []).find(lb => !used.has(`label:${lb.id}`)) ? 'label' : 'sosa');
                const r = next === 'label' ? (() => { const lb = labelsCache.find(x => !used.has(`label:${x.id}`)); return {k: 'label', label: lb.id, c: defColor('label', lb.id)}; })() : {k: next, c: defColor(next)};
                const n = l.children.length; l.insertAdjacentHTML('beforeend', ruleHtml(r, n, n + 1)); fillColors(dlg);
            } else {
                const row = b.closest('[data-cd-rule]');
                if (b.matches('[data-cd-del]')) row.remove();
                else if (b.matches('[data-cd-up]') && row.previousElementSibling) row.previousElementSibling.before(row);
                else if (b.matches('[data-cd-down]') && row.nextElementSibling) row.nextElementSibling.after(row);
                (b.isConnected ? b : l.querySelector('[data-cd-add]') || dlg.querySelector('[data-cd-add]'))?.focus?.();
            }
            renumber(l); toRules(); changed();
        });
        if (UI().autoSaveDialog) UI().autoSaveDialog(dlg, {keys: [KEY], label: T('Couleurs des lignes'), save, reload: () => { draw(); repaintAll(); }, reset: () => { try { localStorage.removeItem(KEY); } catch (_) {} },
            onChange: () => { UI().settingsRebase?.(); }});
        else dlg.addEventListener('change', () => save());
        ['input', 'change'].forEach(ev => dlg.addEventListener(ev, () => { dlg.dataset.dirty = ''; })); // tout s'applique tout de suite : rien à perdre en fermant
        return dlg;
    }

    document.addEventListener('click', e => { if (e.target.closest?.('[data-lc-rowc-open]')) { e.preventDefault(); openDialog(); } });
    // le réglage change ailleurs (↶ Annuler, un ensemble de réglages, la base relue, un autre onglet) : les lignes suivent
    window.addEventListener('storage', e => { if (e.key === KEY) repaintAll(); });
    let last = null; try { last = localStorage.getItem(KEY); } catch (_) {}
    setInterval(() => { let now = null; try { now = localStorage.getItem(KEY); } catch (_) {} if (now !== last) { last = now; repaintAll(); } }, 1500);

    ext.rowColors = {KEY, settings, clean, write, colorOf, defColor, paint, repaintAll, openDialog, flagsFor};
})();
