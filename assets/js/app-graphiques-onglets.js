/* LCNDA — 📊 Graphiques et 📈 Diagrammes réunis (maquette VALIDÉE : docs/design/graphiques-diagrammes-fusion.html).
 *
 *  Dans la colonne de Graphiques, trois onglets : « Graphiques | Diagrammes | Enregistrées ».
 *   - Graphiques : les 19 graphiques, les 39 statistiques, Mes graphiques, Mes diagrammes (l'ancien onglet « Diagrammes » de la colonne, renommé) ;
 *   - Diagrammes : TOUT l'écran 📈 Diagrammes (le module « diagrammes », app-diagrammes-onglet.js, rien de refait) : sa colonne garde
 *     les trois onglets en haut ; l'entrée « Diagrammes » du menu du haut reste là (visible au départ, à cacher dans Réglages → Menus,
 *     colonne et listes) ; cachée, c'est « Graphiques » qui s'allume dans le menu quand on est dans les diagrammes (app.js navModuleOf) ;
 *   - Enregistrées : les vues enregistrées (rien ne change).
 *  ← → (et Début / Fin) passent d'un onglet à l'autre au clavier (role="tablist").
 *  Les doublons sont RELIÉS, pas supprimés : « 📊 Aussi en diagramme » sur un graphique ou une statistique qui existe aussi en
 *  diagramme (un nouveau diagramme de cette sorte s'ouvre dans l'onglet Diagrammes), « 🌳 Aussi en graphique » en face.
 *  API : LCNDA_EXT.graphTabs = {html, bind, select, decorateGraph, decorateDiagram, MAP}
 *  Essai : tests/test-graphiques-diagrammes-fusion.js
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const toast = (m, k) => A().toast?.(m, k);

    /* ═════════ les trois onglets de la colonne ═════════ */
    const TABS = [['types', 'Graphiques'], ['diagrams', 'Diagrammes'], ['saved', 'Enregistrées']];
    /** l'onglet de la colonne en cours : 'diagrams' dans l'écran Diagrammes, sinon celui de Graphiques */
    const activeTab = () => (A().state?.module === 'diagrammes' ? (ext.diagrammesOnglet?.current?.().nav === 'saved' ? 'saved' : 'diagrams') : A().state?.graphTab === 'saved' ? 'saved' : 'types');
    function html(active = activeTab()) {
        return `<div class="segmented gd-tabs" role="tablist" aria-label="${esc(T('Graphiques et diagrammes'))}">${TABS.map(([k, l]) =>
            `<button type="button" role="tab" id="gd-tab-${k}" data-graph-tab="${k}" aria-selected="${k === active}" tabindex="${k === active ? 0 : -1}" class="${k === active ? 'is-active' : ''}">${esc(T(l))}</button>`).join('')}</div>`;
    }
    /** focus sur l'onglet choisi une fois la colonne redessinée (elle l'est après le changement d'écran) */
    function focusSoon(k) {
        const t0 = Date.now();
        const step = () => { const b = document.querySelector(`#sidebar-content [data-graph-tab="${k}"][aria-selected="true"]`); if (b) { if (document.activeElement !== b) b.focus(); return; } if (Date.now() - t0 < 4000) requestAnimationFrame(step); };
        requestAnimationFrame(step);
    }
    /** choisir un onglet : Diagrammes ouvre l'écran Diagrammes ; Enregistrées, sa liste commune (graphiques et diagrammes) ; Graphiques revient dans Graphiques */
    function select(k, {focus = false} = {}) {
        const st = A().state; if (!st || !TABS.some(t => t[0] === k)) return;
        if (focus) focusSoon(k);
        const D = ext.diagrammesOnglet;
        if (k === 'diagrams') { st.graphTab = 'diagrams'; A().persistUiState?.(); if (st.module !== 'diagrammes') return A().setModule?.('diagrammes'); if (D?.current?.().nav === 'saved') return D.go({view: 'home', nav: 'all'}); return; } // retenu : revenir dans Graphiques rouvre Diagrammes (app.js setModuleReal)
        if (k === 'saved' && D?.go) { st.graphTab = 'saved'; A().persistUiState?.(); return D.go({view: 'home', nav: 'saved'}); } // 💾 la liste commune (#diagrammes/enregistrees)
        st.graphTab = k;
        if (st.module === 'graphiques') { A().persistUiState?.(); return A().renderSidebar?.(); }
        return A().setModule?.('graphiques');
    }
    /** le clavier : ← → Début Fin (le clic est lu par chaque colonne, ou ici pour celle des diagrammes) */
    function bind(content, {click = false} = {}) {
        const bar = content?.querySelector('.gd-tabs'); if (!bar) return;
        const signal = A().sidebarSignal?.(), o = signal ? {signal} : undefined;
        bar.addEventListener('keydown', e => {
            const keys = TABS.map(t => t[0]), i = keys.indexOf(e.target.closest?.('[data-graph-tab]')?.dataset.graphTab || activeTab());
            const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? keys.length - 1 : null;
            if (j === null) return; e.preventDefault(); e.stopPropagation();
            select(keys[(j + keys.length) % keys.length], {focus: true});
        }, o);
        if (click) bar.addEventListener('click', e => { const b = e.target.closest('[data-graph-tab]'); if (!b) return; e.preventDefault(); select(b.dataset.graphTab); }, o);
    }

    /* ═════════ les doublons reliés ═════════ */
    // un graphique de la colonne (state.graphMode) → la sorte de diagramme qui montre la même chose (son modèle : kind ou kind:variante)
    const GRAPH_TO_TPL = {fan: 'fan', social: 'network', occupations: 'fametiers', hourglass: 'hourglass', kinship: 'dplkin', implexe: 'faimplexe', genogram: 'n1genogram'};
    // une statistique → une sorte de diagramme faite pour elle ; sinon (APP_STATS) la statistique elle-même, tenue à jour, en colonnes
    const STAT_TO_TPL = {death_causes: 'causesun', completeness: 'dplcomp', infant_mortality_period: 'vieenfants', marital_patterns: 'vieveuvage', sibling_birth_interval: 'fanaiss', mobility_by_generation: 'vieberceau', children_per_family: 'n1famsize'};
    // les statistiques de l'app qu'un diagramme sait relire (« 📊 D'un graphique », heritage-widgets.js : APP_STATS, source « app:… »)
    const STAT_LIVE = {surnames: 'columns', firstnames: 'columns', birth_places: 'columns', marriage_places: 'columns', death_places: 'columns', birth_countries: 'columns', death_countries: 'columns', sex_distribution: 'pie', birth_years: 'columns', death_years: 'columns', age_at_death: 'columns'};
    // en face : une sorte de diagramme → le graphique ou la statistique
    const TPL_TO_GRAPH = {fan: 'fan', network: 'social', fametiers: 'occupations', hourglass: 'hourglass', dplkin: 'kinship', faimplexe: 'implexe', n1genogram: 'genogram'};
    const KIND_TO_STAT = Object.fromEntries(Object.entries(STAT_TO_TPL).map(([s, k]) => [k, s]));
    const tplId = t => t.kind + (t.o?.layout ? ':' + t.o.layout : t.preset ? ':' + t.preset : '');
    const tplOf = id => (ext.diagramsInternals?.TEMPLATES?.() || []).find(t => tplId(t) === id) || null;

    /** ce qu'un graphique ou une statistique ouverte dans Graphiques a en diagramme : {tpl} ou {live, tpl} ou null */
    function diagramFor(st = A().state || {}) {
        if (st.graphMode === 'stats') { const k = String(st.graphStatsType || ''); if (STAT_TO_TPL[k]) return {tpl: STAT_TO_TPL[k]}; if (STAT_LIVE[k]) return {live: k, tpl: STAT_LIVE[k]}; return null; }
        return GRAPH_TO_TPL[st.graphMode] ? {tpl: GRAPH_TO_TPL[st.graphMode]} : null;
    }
    /** ce qu'un diagramme a en graphique : {mode} ou {stat} ou null */
    function graphFor(spec) {
        if (!spec || typeof spec !== 'object') return null;
        const live = String(spec.live?.key || ''); const m = live.match(/^app:([a-z_]{1,60})$/);
        if (m && STAT_LIVE[m[1]]) return {stat: m[1]};
        const k = String(spec.kind || '');
        if (TPL_TO_GRAPH[k]) return {mode: TPL_TO_GRAPH[k]};
        if (KIND_TO_STAT[k]) return {stat: KIND_TO_STAT[k]};
        return null;
    }
    const graphLabel = g => {
        const A0 = A();
        if (g.mode) return (A0.orderedGraphDiagramItems?.(true) || []).find(x => x[0] === g.mode)?.[2] || g.mode;
        return (A0.defaultGraphStatsItems || []).find(x => x[0] === g.stat)?.[1] || g.stat;
    };

    /** « 📊 Aussi en diagramme » : un nouveau diagramme de cette sorte, dans l'onglet Diagrammes */
    async function openAsDiagram(target = diagramFor()) {
        const D = ext.diagrammesOnglet, I = ext.diagramsInternals;
        if (!target || !D || !I?.presetSpec) return toast(T('Les diagrammes ne sont pas chargés.'), 'error');
        if (kiosk()) return select('diagrams'); // en consultation : on regarde ses diagrammes, on n'en crée pas
        const t = tplOf(target.tpl); if (!t) return select('diagrams');
        try {
            if (target.live) {
                const label = T((A().defaultGraphStatsItems || []).find(x => x[0] === target.live)?.[1] || target.live);
                const pairs = await ext.diagramStatRows('app:' + target.live);
                const spec = I.fillFrom(I.presetSpec(t), pairs, label); spec.o = {...(spec.o || {}), title: label}; spec.live = {key: 'app:' + target.live, label};
                return D.create({spec, name: label});
            }
            const spec = I.presetSpec(t);
            return D.create({spec, name: spec.o?.title || T(ext.diagramRender?.KINDS?.[spec.kind]?.label || t.label || 'Mon diagramme')});
        } catch (e) { toast(e.message || String(e), 'error'); }
    }
    /** « 🌳 Aussi en graphique » : le graphique ou la statistique, dans l'onglet Graphiques */
    function openAsGraph(g) {
        const st = A().state; if (!st || !g) return;
        st.graphTab = 'types';
        if (g.stat) { st.graphMode = 'stats'; st.graphStatsType = g.stat; st.graphStatsFrozenColors = null; } else st.graphMode = g.mode;
        return A().setModule?.('graphiques');
    }

    const lineHtml = inner => `<p class="gd-also">${inner}</p>`;
    /** Graphiques : après chaque dessin (app-graphiques.js gpAfterRender) */
    async function decorateGraph() {
        const st = A().state; if (!st || st.module !== 'graphiques') return;
        const ws = document.getElementById('workspace'); if (!ws) return;
        ws.querySelectorAll('.gd-also').forEach(x => x.remove());
        let html1 = '', where = ws.querySelector('.graph-layout > .tool-strip');
        if (st.graphMode === 'diagram') { // un diagramme ouvert dans Graphiques → Mes diagrammes
            const id = Number(st.graphDiagramId) || 0, d = id ? (await (ext.diagramList?.() || Promise.resolve([])).catch(() => []) || []).find(x => Number(x.id) === id) : null;
            if (A().state?.module !== 'graphiques' || A().state?.graphMode !== 'diagram') return;
            const g = d && graphFor({...(d.spec || {}), kind: d.spec?.kind || d.kind}); if (g) html1 = graphBtn(g);
            where = ws.querySelector('.h-dg-page > .page-header, .h-dg-page header');
        } else { const t = diagramFor(st); if (t && tplOf(t.tpl)) html1 = `<button type="button" class="button small secondary" data-gd-asdiagram title="${esc(T('Le même sujet dessiné en diagramme, dans l’onglet Diagrammes'))}">📊 ${esc(T('Aussi en diagramme'))}</button>`; }
        if (!html1 || !where) return;
        where.insertAdjacentHTML('afterend', lineHtml(html1));
    }
    const graphBtn = g => `<button type="button" class="button small secondary" data-gd-asgraph="${esc(g.mode ? 'g:' + g.mode : 's:' + g.stat)}" title="${esc(T('Le même sujet dans l’onglet Graphiques : {x}', {x: T(graphLabel(g))}))}">🌳 ${esc(T('Aussi en graphique'))}</button>`;
    /** Diagrammes : la page d'un diagramme (app-diagrammes-onglet.js renderEdit / renderView) */
    function decorateDiagram(page, spec) {
        if (!page) return; page.querySelectorAll(':scope > .gd-also').forEach(x => x.remove());
        const g = graphFor(spec); if (!g) return;
        page.insertAdjacentHTML('afterbegin', lineHtml(graphBtn(g)));
    }
    document.addEventListener('click', e => {
        const a = e.target.closest?.('[data-gd-asdiagram]'); if (a) { e.preventDefault(); return openAsDiagram(); }
        const g = e.target.closest?.('[data-gd-asgraph]'); if (g) { e.preventDefault(); const v = g.dataset.gdAsgraph; return openAsGraph(v.startsWith('s:') ? {stat: v.slice(2)} : {mode: v.slice(2)}); }
    });

    ext.graphTabs = {html, bind, select, activeTab, decorateGraph, decorateDiagram, diagramFor, graphFor, openAsDiagram, openAsGraph,
        MAP: {GRAPH_TO_TPL, STAT_TO_TPL, STAT_LIVE, TPL_TO_GRAPH}};
})();
