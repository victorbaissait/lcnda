/**
 * 🪟 La vue « un seul widget, lecture seule » : ce que montre la petite fenêtre d'un widget du tableau de bord posé sur le bureau
 * (application de bureau : electron/main.js → openDeskDash). Adresse : index.php?view={"module":"dashboard","desk":{id, t, l, c, n, top, sz, cadre?}}.
 * Chargé tout en haut de la page (avant app.js) ; sans « desk » dans l'adresse, il ne fait RIEN.
 *
 * Comment n'importe quel widget s'y dessine : l'application démarre comme un deuxième écran (?view=…, app.js : rien n'est recopié
 * depuis la base, pas de sauvegarde automatique…) sur le tableau de bord ; ici, la lecture de « genealogie-dashboard-blocks »
 * rend une page qui ne contient QUE ce widget (le vrai, retrouvé par son id dans le tableau de bord, le Suivi ou un onglet à soi ;
 * sinon celui donné dans l'adresse). Le moteur habituel (renderDashboard, ext.dashboard[type], widgets à soi cw_*) le dessine donc
 * exactement comme sur le tableau de bord ; le CSS ne laisse voir que lui.
 *
 * Lecture seule : les réglages écrits par la page restent dans cette fenêtre (jamais dans le localStorage commun), aucune demande
 * qui écrit ne part (fetch / XHR / sendBeacon refusés ; l'application de bureau les refuse aussi de son côté), l'adresse ne change pas,
 * les menus du widget (✎, ⋯, clic droit) n'y sont pas. Un clic sur une personne, un lien ou un bouton qui mènerait ailleurs ouvre la
 * grande fenêtre (« ↗ Ouvrir dans l'app ») ; le ⋯ de la petite fenêtre ouvre le menu de l'application de bureau (Actualiser,
 * Toujours au-dessus, Taille, Ouvrir dans l'app, Retirer du bureau).
 */
(() => {
    'use strict';
    let view = null;
    try { const raw = new URLSearchParams(location.search).get('view'); view = raw ? JSON.parse(raw) : null; } catch (_) { view = null; }
    const D = view && typeof view === 'object' && view.module === 'dashboard' && view.desk && typeof view.desk === 'object' ? view.desk : null;
    if (!D || !/^[A-Za-z0-9_-]{1,80}$/.test(String(D.id || '')) || !/^[a-z][a-z0-9_]{0,47}$/.test(String(D.t || ''))) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const ELECTRON = /\bElectron\//.test(navigator.userAgent || '');
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
    const html = document.documentElement;
    html.classList.add('is-desk-view', 'is-screen-embed');

    /* 1. le widget : le vrai (par son id), avec le cadre de sa page ; sinon celui de l'adresse */
    const store = window.localStorage, proto = Storage.prototype;
    const get0 = proto.getItem, set0 = proto.setItem, rm0 = proto.removeItem;
    const read = k => { try { return JSON.parse(get0.call(store, k) || 'null'); } catch (_) { return null; } };
    let found = null, pageCadre = null;
    const look = (list, cadre) => { if (found || !Array.isArray(list)) return; const w = list.find(x => x && x.id === D.id && x.type === D.t); if (w) { found = w; pageCadre = obj(cadre); } };
    for (const k of ['genealogie-dashboard-blocks', 'genealogie-suivi-blocks']) {
        const v = obj(read(k)); if (!v) continue; const cad = obj(v.cadres) || {};
        (Array.isArray(v.pages) ? v.pages : []).forEach(p => p && look(p.widgets, cad[p.id]));
        look(v.widgets, cad.pg_main);
    }
    const tabs = read('genealogie-custom-tabs'), tabCad = obj(obj(read('genealogie-dashboard-blocks'))?.cadres) || {};
    if (Array.isArray(tabs)) tabs.forEach(t => t && look(t.widgets, tabCad['tab:' + t.id]));
    const own = obj(D.cadre);
    const widget = {...(found || {id: D.id, type: D.t, limit: Number(D.l) || 0, config: obj(D.c) || {}}), width: '12'};
    widget.config = {...(obj(widget.config) || {})};
    if (own) { widget.config.cadre = own; pageCadre = null; } // ⚙️ « un autre cadre pour le bureau »
    const page = JSON.stringify({widgets: [widget], cadres: pageCadre ? {pg_main: pageCadre} : {}});
    window.LCNDA_DESK_VIEW = {id: D.id, type: D.t, title: String(D.n || '').slice(0, 80), found: !!found, onTop: D.top === true, size: String(D.sz || '')};

    /* 2. lecture seule : les réglages restent dans cette fenêtre */
    const over = new Map(), gone = new Set();
    proto.getItem = function (k) {
        if (this === store) { k = String(k); if (over.has(k)) return over.get(k); if (k === 'genealogie-dashboard-blocks') return page; if (gone.has(k)) return null; } // (« Changer » d'un widget au hasard réécrit la page : ici seulement)
        return get0.call(this, k);
    };
    proto.setItem = function (k, v) { if (this === store) { over.set(String(k), String(v)); gone.delete(String(k)); return; } return set0.call(this, k, v); };
    proto.removeItem = function (k) { if (this === store) { over.delete(String(k)); gone.add(String(k)); return; } return rm0.call(this, k); };
    const RO = () => new Error(i18n('Lecture seule : rien ne se modifie dans un widget posé sur le bureau.'));
    const writes = m => !['GET', 'HEAD'].includes(String(m || 'GET').toUpperCase());
    const f0 = window.fetch;
    window.fetch = function (input, init) { if (writes((init && init.method) || (input && typeof input === 'object' && input.method))) return Promise.reject(RO()); return f0.apply(this, arguments); };
    const open0 = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m) { if (writes(m)) throw RO(); return open0.apply(this, arguments); };
    try { navigator.sendBeacon = () => false; } catch (_) {}
    try { history.pushState = () => {}; history.replaceState = () => {}; } catch (_) {} // l'adresse reste celle du widget (↻ le redessine)

    /* 3. ce qu'on voit : le widget seul, sous une fine barre (glisser la fenêtre, ↻, ⋯) */
    const css = `
html.is-desk-view,html.is-desk-view body{height:100%;overflow:hidden}
html.is-desk-view body{margin:0;padding-top:30px}
html.is-desk-view body>*:not(#app):not(.desk-bar):not(.ui-actmenu):not(script):not(style):not(link){display:none!important}
html.is-desk-view dialog{display:none!important}
html.is-desk-view #app,html.is-desk-view .app-shell{height:calc(100vh - 30px);min-height:0}
html.is-desk-view #workspace{padding:0!important;margin:0!important;overflow:auto;height:calc(100vh - 30px)}
html.is-desk-view #workspace *:not(:has(.dashboard-widget)):not(.dashboard-widget):not(.dashboard-widget *){display:none!important}
html.is-desk-view #workspace :has(.dashboard-widget):not(.dashboard-widget *){display:block!important;padding:0!important;margin:0!important;border:0!important;box-shadow:none!important;background:transparent!important;max-width:none!important;width:auto!important;min-height:0!important;gap:0!important}
html.is-desk-view #workspace .dashboard-widget{width:auto!important;max-width:none!important;margin:6px!important;min-height:calc(100vh - 44px)}
html.is-desk-view .dashboard-widget-tools{display:none!important}
html.is-desk-view .desk-bar{position:fixed;inset:0 0 auto 0;height:30px;z-index:2147483000;display:flex;align-items:center;gap:4px;padding:0 4px 0 10px;background:var(--card-bg,#fff);color:var(--ink,#111);border-bottom:2px solid var(--ink,#111);-webkit-app-region:drag;user-select:none;cursor:move;font:700 12px/1 system-ui,sans-serif}
html.is-desk-view .desk-bar b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html.is-desk-view .desk-bar button{-webkit-app-region:no-drag;border:0;background:none;color:inherit;font-size:16px;width:28px;height:26px;cursor:pointer}
html.is-desk-view .desk-bar button:hover,html.is-desk-view .desk-bar button:focus-visible{background:var(--blue-bright,#055dff);color:var(--on-blue-bright,#fff);outline:0}
html.is-desk-view .desk-empty{position:fixed;inset:30px 0 0 0;display:grid;place-items:center;padding:16px;text-align:center;color:var(--muted,#5b6270);font:14px/1.4 system-ui,sans-serif}`;
    const st = document.createElement('style'); st.textContent = css; (document.head || html).appendChild(st);

    const openInApp = hash => {
        const h = /^#[A-Za-z0-9_\-/]{0,100}$/.test(hash || '') ? hash : '#dashboard';
        if (ELECTRON) { window.open(location.origin + '/index.php' + h, 'lcnda-desk-open'); return; }
        window.open('index.php' + h, '_blank', 'noopener'); // dans un navigateur (essai) : un nouvel onglet de l'application
    };
    const titleNow = () => (window.LCNDA_DESK_VIEW.title || document.querySelector('#workspace .dashboard-widget .card-head h3, #workspace .dashboard-widget h3, #workspace .dashboard-widget h2')?.textContent || '').trim();
    const bar = () => {
        if (!document.body || document.querySelector('.desk-bar')) return;
        const b = document.createElement('div'); b.className = 'desk-bar';
        b.innerHTML = `<span aria-hidden="true">🪟</span><b></b><button type="button" data-desk-refresh title="${i18n('↻ Actualiser')}" aria-label="${i18n('Actualiser')}">↻</button><button type="button" data-desk-more title="${i18n('Plus d’actions')}" aria-label="${i18n('Plus d’actions')}">⋯</button>`;
        b.querySelector('b').textContent = titleNow();
        document.body.appendChild(b);
    };
    const menuInPage = anchor => { // dans un navigateur (essai), sans l'application de bureau : le même menu, en plus court
        const UI = window.LCNDA_UI; if (!UI?.menuAt) return;
        UI.menuAt(anchor, [{icon: '↻', label: i18n('Actualiser'), run: () => location.reload()}, {icon: '↗', label: i18n('Ouvrir dans l’app'), run: () => openInApp('#dashboard')}], {title: titleNow()});
    };
    /** où mène un clic dans le widget : la fiche d'une personne, une adresse de l'app, sinon le tableau de bord */
    const hashFor = el => {
        for (const n of [el, ...el.querySelectorAll('[data-person-id], [data-open-dashboard-person]')]) {
            for (const [k, v] of Object.entries(n.dataset || {})) if (/person/i.test(k) && /^\d{1,9}$/.test(v)) return '#personnes/' + v;
        }
        const href = el.getAttribute?.('href') || '';
        if (/^#[A-Za-z0-9_\-/]{1,100}$/.test(href)) return href;
        return '#dashboard';
    };
    // les petits boutons qui restent DANS le widget (une autre personne, page suivante, quiz, plier/déplier) : rien ne s'écrit
    const STAY = /^[\s↻⟳⟲‹›«»←→◀▶◂▸⏮⏭▾▴⌃⌄+−-]*$/;
    const STAY_DATA = /^(reroll|shuffle|next|prev|more|toggle|page|tab|zoom)|Reroll|Shuffle|Next|Prev/;
    const stays = el => el.matches('summary, [data-dashboard-quiz-choice], input, select, label, option') || (el.matches('button') && !el.closest('a') && (STAY.test(el.textContent || '') || Object.keys(el.dataset || {}).some(k => STAY_DATA.test(k))));
    document.addEventListener('click', e => {
        const t = e.target instanceof Element ? e.target : null; if (!t) return;
        const inBar = t.closest('.desk-bar');
        if (inBar) {
            if (t.closest('[data-desk-refresh]')) { e.preventDefault(); location.reload(); }
            else if (t.closest('[data-desk-more]')) { e.preventDefault(); if (ELECTRON) window.open('about:blank', 'lcnda-desk-menu'); else menuInPage(t.closest('[data-desk-more]')); }
            return;
        }
        if (t.closest('.ui-actmenu')) return;
        const el = t.closest('a[href], button, [role="button"], [data-open-dashboard-person], [data-person-id], [tabindex]:not([tabindex="-1"])');
        if (!el || !t.closest('#workspace .dashboard-widget') || stays(el)) return;
        e.preventDefault(); e.stopImmediatePropagation();
        openInApp(hashFor(el));
    }, true);
    // pas de menu de l'app (Régler, Dupliquer, Supprimer…) au clic droit : celui de l'application de bureau à la place
    window.addEventListener('contextmenu', e => { e.stopImmediatePropagation(); if (!ELECTRON) e.preventDefault(); }, true);
    // les raccourcis de l'app (recherche, ＋ fiche…) ne s'ouvrent pas ici
    window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey || e.altKey) && !['c', 'a'].includes(String(e.key).toLowerCase())) e.stopImmediatePropagation(); }, true);

    let shown = false, tries = 0;
    const tick = () => {
        bar();
        const w = document.querySelector('#workspace .dashboard-widget');
        const lbl = document.querySelector('.desk-bar b'); if (lbl && !lbl.textContent) lbl.textContent = titleNow();
        if (w) { shown = true; document.querySelector('.desk-empty')?.remove(); return; }
        if (!shown && ++tries === 120 && document.body && !document.querySelector('.desk-empty')) { // ~1 min sans widget : il a été supprimé, ou sa sorte n'existe plus
            const m = document.createElement('div'); m.className = 'desk-empty'; m.textContent = i18n('Ce widget n’existe plus sur le tableau de bord. ⋯ → Retirer du bureau, ou remets-le depuis « 🪟 Widgets sur le bureau… ».'); document.body.appendChild(m);
        }
    };
    const iv = setInterval(() => { tick(); if (shown && document.querySelector('.desk-bar b')?.textContent) clearInterval(iv); }, 500);
    document.addEventListener('DOMContentLoaded', tick);
})();
