/**
 * 🗑 La corbeille commune (Réglages → 🗑 Corbeille) : tout ce qui a été jeté depuis moins de 30 jours, quelle que soit sa
 * partie (cartes, diagrammes, notes rapides, dossiers de preuve, héritages, recherche d'héritiers, famille, listes…), avec un
 * filtre par sorte et « ↶ Remettre » (« ↶ Annuler » le rejette). Vider pour de bon reste dans chaque partie.
 * Lecture : lib/corbeille.php (corbeille_list) ; mode consultation et appareils invités du réseau : rien à remettre.
 * « Tout chercher » y mène pour un élément supprimé : LCNDA_EXT.corbeille.open({table, id}).
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.maintenance = ext.maintenance || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => (A()?.toast ? A().toast(m, k, o) : null);
    const S = () => A().state;
    const TAB = 'corbeille';
    const KIND_KEY = 'genealogie-corbeille-sorte';
    const readOnly = () => !!window.LCNDA_GUEST || document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    let focus = null; // {table, id} : la ligne à montrer en arrivant (Tout chercher)
    let kind = (() => { try { return localStorage.getItem(KIND_KEY) || ''; } catch (_) { return ''; } })();

    function registerTab() {
        const tabs = A()?.defaultMaintenanceTabs;
        if (tabs && !tabs.some(t => t[0] === TAB)) tabs.push([TAB, '15c', '🗑 Corbeille']);
    }
    /* « Chercher un réglage… » et 🧭 Je veux… trouvent la page par ces mots (app-maintenance.js MAINT_KEYWORDS) */
    const addWords = () => { const k = ext.maintKeywords; if (k && !k[TAB]) k[TAB] = 'corbeille poubelle supprimé supprimés jeté jetés effacé remettre restaurer récupérer annuler une suppression 30 jours'; };
    registerTab(); addWords(); document.addEventListener('DOMContentLoaded', () => { registerTab(); addWords(); }, {once: true});

    const open = (o = null) => { focus = o && o.table ? {table: String(o.table), id: Number(o.id) || 0} : null; S().maintenanceTab = TAB; A().setModule('maintenance'); };
    ext.corbeille = {open};

    const ago = d => (d <= 0 ? i18n('aujourd’hui') : d === 1 ? i18n('hier') : i18n('il y a {n} jours', {n: d}));
    const left = n => (n <= 1 ? i18n('effacé demain') : i18n('encore {n} jours', {n}));

    function rowHtml(it, ro) {
        const name = it.title || i18n(it.what);
        return `<li class="corb-row" data-corb-row data-table="${esc(it.table)}" data-id="${it.id}" data-kind="${esc(it.kind)}">
            <span class="corb-ic" aria-hidden="true">${esc(it.icon)}</span>
            <span class="corb-main"><b>${esc(name)}</b><small class="muted">${esc(i18n(it.what))} · ${esc(ago(it.days))} · ${esc(left(it.left))}</small></span>
            ${ro ? '' : `<button type="button" class="button secondary corb-back" data-corb-restore>${esc(i18n('↶ Remettre'))}</button>`}
        </li>`;
    }

    ext.maintenance[TAB] = async token => {
        const ws = A().$('#workspace');
        const help = esc(i18n('Tout ce qui a été jeté depuis moins de 30 jours, quelle que soit sa partie. « ↶ Remettre » le remet à sa place ; vider pour de bon se fait dans chaque partie.'));
        const head = UI().pageHeader ? UI().pageHeader({icon: '🗑', title: i18n('Corbeille'), help}) : `<h2>🗑 ${esc(i18n('Corbeille'))}</h2>`;
        ws.innerHTML = `<section class="page corb-page" data-corb-page>${head}<div data-corb-body>${UI().spinner ? UI().spinner() : ''}</div></section>`;
        let r;
        try { r = await A().api('corbeille_list'); } catch (e) { r = {items: [], kinds: [], error: e.message}; }
        if (token !== S().workspaceToken || S().module !== 'maintenance' || S().maintenanceTab !== TAB) return;
        const body = ws.querySelector('[data-corb-body]');
        if (r.error) { body.innerHTML = UI().notice ? UI().notice('error', r.error) : esc(r.error); return; }
        const ro = readOnly() || !!r.kiosk;
        if (r.kiosk) { body.innerHTML = UI().notice ? UI().notice('info', i18n('Mode consultation : la corbeille n’est pas montrée.')) : ''; return; }
        let items = r.items || [];
        const draw = () => {
            const counts = {}; items.forEach(it => { counts[it.kind] = (counts[it.kind] || 0) + 1; });
            if (kind && !counts[kind]) kind = '';
            const segs = [{on: !kind, attrs: 'data-corb-kind=""', html: `${esc(i18n('Tout'))} <small>${items.length}</small>`}]
                .concat((r.kinds || []).filter(k => counts[k.key]).map(k => ({on: kind === k.key, attrs: `data-corb-kind="${esc(k.key)}"`, html: `${esc(k.icon)} ${esc(i18n(k.label))} <small>${counts[k.key]}</small>`})));
            const shown = items.filter(it => !kind || it.kind === kind);
            body.innerHTML = !items.length
                ? (A().emptyState ? A().emptyState({icon: '🗑', text: i18n('La corbeille est vide.'), hint: i18n('Ce qui est jeté y reste 30 jours.')}) : `<p class="muted">${esc(i18n('La corbeille est vide.'))}</p>`)
                : `<div class="corb-bar">${UI().segmented ? UI().segmented({items: segs, label: i18n('Sorte'), cls: 'corb-kinds'}) : ''}</div>
                   <ul class="corb-list">${shown.map(it => rowHtml(it, ro)).join('')}</ul>`;
            if (focus) {
                const el = body.querySelector(`[data-corb-row][data-table="${CSS.escape(focus.table)}"][data-id="${focus.id}"]`);
                if (el) { el.classList.add('is-focus'); el.scrollIntoView?.({block: 'center'}); }
                focus = null;
            }
        };
        draw();
        body.addEventListener('click', async e => {
            const seg = e.target.closest('[data-corb-kind]');
            if (seg) { kind = seg.dataset.corbKind; try { localStorage.setItem(KIND_KEY, kind); } catch (_) {} draw(); return; }
            const btn = e.target.closest('[data-corb-restore]'); if (!btn || ro) return;
            const row = btn.closest('[data-corb-row]'), table = row.dataset.table, id = Number(row.dataset.id);
            const it = items.find(x => x.table === table && x.id === id); if (!it) return;
            btn.disabled = true;
            try {
                const res = await A().api('corbeille_restore', {}, {method: 'POST', body: {table, id}});
                items = items.filter(x => x !== it); draw();
                const name = it.title || i18n(it.what);
                const undo = async () => { await A().api('corbeille_rejeter', {}, {method: 'POST', body: {table, id, at: res.at || it.at}}); items = [it, ...items].sort((a, b) => String(b.at).localeCompare(String(a.at))); if (ws.contains(body)) draw(); };
                const redo = async () => { await A().api('corbeille_restore', {}, {method: 'POST', body: {table, id}}); items = items.filter(x => !(x.table === table && x.id === id)); if (ws.contains(body)) draw(); };
                if (A().undoToast) A().undoToast(i18n('« {x} » est remis à sa place.', {x: name}), {undo, redo, icon: '↶'});
                else toast(i18n('« {x} » est remis à sa place.', {x: name}));
            } catch (err) { btn.disabled = false; toast(err.message, 'error'); }
        });
    };
})();
