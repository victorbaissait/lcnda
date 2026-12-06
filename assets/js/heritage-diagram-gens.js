/* LCNDA — 🔢 Diagrammes et cartes : « Générations », un nombre au choix (de 1 à 50) au lieu d'un menu fixe.
 * Chaque panneau « Depuis l'app » garde son menu <select data-…="gens"> (les essais, les préréglages « Graphique » et les diagrammes déjà faits
 * le lisent et le règlent) ; ce fichier le rend libre, sans rien changer aux panneaux :
 *   − [ 17 ] +  : un champ nombre (1 à 50, ou moins si le calcul de ce diagramme est borné plus bas : CAPS) et ses boutons ;
 *   le menu devient la liste des raccourcis rangés dans l'ordre (2, 3, 4, 5, 6, 8, 10, 12, 15, 20 + ceux qu'il avait, « tout » s'il l'avait) ;
 *   toute valeur posée (à la main, par un préréglage, par un diagramme rouvert) est bornée et ajoutée au menu si elle n'y est pas.
 * Seuls les menus dont tous les choix sont des nombres (le libellé reprend le nombre : « 8 », « 8 générations », « tout ») sont pris :
 * les quartiers (« 8 quartiers » pour 3) ou « g3 » restent comme avant.
 * Le serveur borne aussi (lib/*.php : au plus 50, moins pour l'éventail, les cousins, l'accordéon).
 * upgrade(select, {max}) : un max donné par l'appel peut aller jusqu'à 100 (HARD : les arbres de 📊 Graphiques) ; sans lui, 50 au plus.
 * API : LCNDA_EXT.diagramGens = {upgrade(select, {max}), scan(racine), CAPS, SHORT, MAX, HARD}. Essai : tests/test-diagram-bulle-gens.js.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    if (ext.diagramGens) return;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const MAX = 50, HARD = 100, SHORT = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20]; // HARD : le plus grand max qu'un appel peut demander (📊 Graphiques → arbres : 100)
    /** les diagrammes dont le calcul s'arrête plus tôt (le dessin, ou un calcul qui grossit trop vite) */
    const CAPS = {fan: 10, genbars: 10, ancestorgrid: 10, accordion: 5, cousinage: 6, rings: 10, n1descfan: 8, n1braid: 7};
    const DESC = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    const isGensAttr = el => [...el.attributes].some(a => a.name.startsWith('data-') && a.value === 'gens');
    const kindOf = el => { try { return el.closest('.h-dg-dlg')?.querySelector('[data-dg-preview]')?._blSpec?.kind || ''; } catch (_) { return ''; } };

    /** un menu de générations ? (des nombres seulement, chacun écrit dans son libellé) → le modèle du libellé (« {n} générations ») */
    function modelOf(sel) {
        const opts = [...sel.options]; if (opts.length < 2) return null;
        let tpl = null;
        for (const o of opts) {
            const v = o.value.trim(), t = o.textContent.trim();
            if (!/^\d{1,3}$/.test(v)) return null;
            if (v === '0') continue; // « tout »
            if (!new RegExp(`(^|\\D)${v}(\\D|$)`).test(t)) return null;
            const m = t.replace(new RegExp(`(^|\\D)${v}(?=\\D|$)`), '$1{n}');
            if (m.length > 40 || /quartier/i.test(m)) return null;
            tpl = tpl || m;
        }
        return {tpl: tpl || '{n}', all: opts.find(o => o.value === '0')?.textContent.trim() || ''};
    }

    function upgrade(sel, {max = 0} = {}) {
        if (!sel || sel._gens || sel.tagName !== 'SELECT' || !sel.isConnected) return null;
        const model = modelOf(sel); if (!model) return null;
        // un max donné par l'appel (jusqu'à 100) ; sinon le plafond du diagramme, au plus 50
        const cap = Number(max) > 0 ? Math.min(HARD, Math.round(Number(max))) : Math.min(MAX, CAPS[kindOf(sel)] || MAX), hasAll = !!model.all;
        const orig = [...sel.options].map(o => Number(o.value)).filter(n => n > 0);
        const lo = 1;
        const clampN = v => { const n = Math.round(Number(v)); if (!Number.isFinite(n)) return null; if (n === 0 && hasAll) return 0; return Math.max(lo, Math.min(cap, n)); };
        const label = n => (n === 0 ? model.all : model.tpl.replace('{n}', String(n)));
        const cur0 = DESC.get.call(sel);
        // les raccourcis, dans l'ordre (ceux qu'il avait gardés : les préréglages et les essais les choisissent)
        const list = [...new Set([...orig.filter(n => n <= cap), ...SHORT.filter(n => n <= cap), ...(Number(cur0) > 0 ? [clampN(cur0)] : [])])].sort((a, b) => a - b);
        sel.innerHTML = list.map(n => `<option value="${n}">${esc(label(n))}</option>`).join('') + (hasAll ? `<option value="0">${esc(model.all)}</option>` : '');
        DESC.set.call(sel, cur0 !== '' && cur0 !== null ? String(clampN(cur0) ?? list[0]) : String(list[0]));
        /** une valeur qui n'est pas dans le menu : ajoutée à sa place */
        const ensure = n => {
            if ([...sel.options].some(o => Number(o.value) === n && o.value !== '')) return;
            const o = document.createElement('option'); o.value = String(n); o.textContent = label(n);
            const after = [...sel.options].find(x => x.value !== '0' && Number(x.value) > n) || sel.querySelector('option[value="0"]');
            sel.insertBefore(o, after || null);
        };
        sel._gens = {cap, ensure};
        sel.classList.add('h-gens-sel'); sel.setAttribute('aria-label', i18n('Raccourcis'));
        sel.title = i18n('Raccourcis');
        const box = document.createElement('span'); box.className = 'h-gens'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', i18n('Nombre de générations'));
        // le champ en premier : c'est lui que vise l'étiquette « Générations » qui entoure le menu
        box.innerHTML = `<input type="number" class="h-gens-n" data-gens-n inputmode="numeric" min="${hasAll ? 0 : lo}" max="${cap}" step="1" aria-label="${esc(i18n('Nombre de générations (1 à {n})', {n: cap}))}" title="${esc(hasAll ? i18n('0 = tout') : i18n('De 1 à {n}', {n: cap}))}"><button type="button" class="icon-button small h-gens-b" data-gens-dec aria-label="${esc(i18n('Une génération de moins'))}" title="${esc(i18n('Une génération de moins'))}">−</button><button type="button" class="icon-button small h-gens-b" data-gens-inc aria-label="${esc(i18n('Une génération de plus'))}" title="${esc(i18n('Une génération de plus'))}">＋</button>`;
        sel.before(box); box.appendChild(sel);
        const inp = box.querySelector('[data-gens-n]');
        const show = () => { const v = DESC.get.call(sel); inp.value = v; inp.removeAttribute('aria-invalid'); box.querySelector('[data-gens-dec]').disabled = Number(v) <= lo && v !== '0'; box.querySelector('[data-gens-inc]').disabled = Number(v) >= cap; };
        // une valeur posée par le code (préréglage, diagramme rouvert) : bornée, ajoutée au menu, le champ suit
        Object.defineProperty(sel, 'value', {configurable: true, enumerable: true, get() { return DESC.get.call(this); }, set(v) {
            const s = String(v ?? ''); const n = /^\s*-?\d+(\.\d+)?\s*$/.test(s) ? clampN(s) : null;
            if (n !== null) { ensure(n); DESC.set.call(this, String(n)); } else DESC.set.call(this, s);
            show(); }});
        const put = v => { const n = clampN(v); if (n === null) { inp.setAttribute('aria-invalid', 'true'); return; }
            if (String(n) === DESC.get.call(sel)) { show(); return; }
            ensure(n); DESC.set.call(sel, String(n)); show();
            sel.dispatchEvent(new Event('input', {bubbles: true})); sel.dispatchEvent(new Event('change', {bubbles: true})); };
        inp.addEventListener('change', () => put(inp.value));
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); put(inp.value); } });
        box.addEventListener('click', e => { const b = e.target.closest('[data-gens-dec],[data-gens-inc]'); if (!b) return; const v = Number(DESC.get.call(sel)) || 0;
            put(b.hasAttribute('data-gens-inc') ? (v === 0 ? cap : v + 1) : Math.max(lo, v - 1)); });
        sel.addEventListener('change', show);
        show();
        return box;
    }
    /** tous les menus de générations d'un morceau de page (un panneau qui vient d'être dessiné) */
    function scan(rootEl) {
        if (!rootEl?.querySelectorAll) return;
        const list = rootEl.tagName === 'SELECT' ? [rootEl] : [...rootEl.querySelectorAll('select')];
        list.forEach(s => { if (!s._gens && isGensAttr(s) && s.closest('.h-dg-dlg, .h-dg-app, [data-gens-scope]')) { try { upgrade(s); } catch (e) { console.error(e); } } });
    }
    // les panneaux des diagrammes sont redessinés souvent : on regarde ce qui arrive dans l'éditeur
    const mo = new MutationObserver(recs => {
        for (const r of recs) for (const n of r.addedNodes) {
            if (n.nodeType !== 1) continue;
            if (n.closest?.('.h-dg-dlg') || n.querySelector?.('.h-dg-dlg')) scan(n);
        }
    });
    const start = () => { mo.observe(document.body, {childList: true, subtree: true}); document.querySelectorAll('.h-dg-dlg').forEach(scan); };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    ext.diagramGens = {upgrade, scan, CAPS, SHORT, MAX, HARD};
})();
