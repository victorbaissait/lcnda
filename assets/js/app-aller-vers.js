/* LCNDA — 🔗 « Aller vers… » dans le ⋯ des listes (maquette validée : docs/design/menu-aller-vers.html).
 *
 * Dans le ⋯ de la barre de chaque liste (les barres à la carte, app-barres.js : [data-bar-key] > details.ui-ph-more), une ligne
 * « 🔗 Aller vers… ▸ », juste avant « ⚙️ Réorganiser cette barre… » (après « 🖼️ Cadres… »). Elle ouvre un petit menu :
 * « Tes raccourcis · <la liste> », les raccourcis, puis « ⚙ Choisir mes raccourcis… » (la fenêtre).
 *  - Rien n'est recréé : le catalogue est fait de ce qui existe déjà — les onglets (app.js appModules, les noms du menu, le catalogue
 *    de « ＋ Ajouter un onglet » : LCNDA_EXT.tabsPlus.catalog), les onglets à soi, Listes (orderedListTypes, les groupes de Listes :
 *    LCNDA_EXT.listGroupDefaults), les outils du widget « Raccourcis » (LCNDA_EXT.shortcuts.catalog : tool:…), les « 🛠️ Outils de
 *    modification » (LCNDA_EXT.editToolsList), les diagrammes et statistiques de Graphiques, les carrés du haut (LCNDA_EXT.carres),
 *    les Jeux, les parties de Réglages. On y va avec leurs fonctions à eux : LCNDA_APP.openCustomScreen (module:, list:, maint:,
 *    graph:, stat:, search:), LCNDA_EXT.shortcuts.openTarget (tool:, tab:), openEditToolTab, le carré lui-même.
 *    Un onglet caché (📚 Recueils, 🏘️ Fiche d'un village, 📑 Dépouillements, 🗓 Mon agenda, 📜 Calendrier de la famille) ouvre
 *    le même écran dans Listes (LCNDA_EXT.listeOnglets.MODS) tant que son onglet n'est pas montré.
 *  - Au départ : 4 raccourcis proches de la liste où l'on est (CTX), sinon 📅 Agenda, 🗺️ Carte, 📚 Recueils, 🔎 Recherche.
 *  - « Pour tous les ⋯ » (un seul réglage) ou « Pour ce ⋯ seulement » (une exception, gardée par la clé de la barre) : une exception
 *    met un petit point bleu sur la ligne (« Raccourcis propres à ce ⋯ »).
 *  - « ⚙️ Réglages avancés » : l'ordre (↑ ↓), un trait de séparation, la ligne aussi dans les ⋯ des blocs et de la fiche d'une
 *    personne (éteint au départ ; là, « ⚙ Réorganiser ce menu… » peut la cacher, comme les autres lignes).
 *  - Consultation (kiosque), invité du réseau de la maison, base en lecture seule : seulement les écrans à regarder (pas d'outil
 *    de modification, pas de Réglages), et pas de « Choisir mes raccourcis… ».
 *  - Clavier : → ouvre le petit menu (et Entrée / Espace), ← ou Échap le referme, ↑ ↓ dedans. Écran étroit : il s'ouvre sous la ligne.
 * Gardé dans « genealogie-aller-vers » = {all: [cibles], per: {cléDeLaBarre: [cibles]}, fiches: true} (« - » = un trait) ;
 * suit la base (SITE_DEFAULT_KEYS, api.php site_defaults_allowed_keys).
 * Branché par une ligne dans UI.menuAt (app-ui.js : UI.allerVers.rows). Essai : tests/test-aller-vers.js
 */
(() => {
    'use strict';
    const UI = window.LCNDA_UI = window.LCNDA_UI || {};
    const A = () => window.LCNDA_APP || {};
    const EXT = () => window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').toLocaleLowerCase('fr').replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const KEY = 'genealogie-aller-vers';
    const ROW = 'aller-vers'; // la clé de la ligne (data-menu-key) : aussi dans « ⚙ Réorganiser ce menu… » des blocs
    const MAX = 24, SMALL = 600;
    const readOnly = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const ICON_RE = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[↔⚙])(?:[\uFE0F\u200D\u20E3]|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
    const splitIcon = s => { const t = String(s || '').trim(), m = t.match(ICON_RE); return m ? [m[1], t.slice(m[0].length).trim()] : ['', t]; };

    /* ── les réglages gardés ── */
    const okT = t => typeof t === 'string' && (t === '-' || /^[a-z]{2,8}:[\w:.-]{1,80}$/.test(t));
    const cleanList = a => (Array.isArray(a) ? [...new Set(a.filter(okT))].slice(0, MAX) : null);
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) { v = {}; }
        if (!v || typeof v !== 'object' || Array.isArray(v)) v = {};
        const per = {};
        if (v.per && typeof v.per === 'object' && !Array.isArray(v.per)) Object.entries(v.per).slice(0, 300).forEach(([k, l]) => { const c = cleanList(l); if (c && k.length <= 120) per[k] = c; });
        return {all: cleanList(v.all), per, fiches: v.fiches === true};
    }
    const raw = () => { try { return localStorage.getItem(KEY); } catch (_) { return null; } };
    const putRaw = v => { try { if (v == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (_) {} UI.settingsRebase?.(); };
    function savePrefs(p) {
        const o = {};
        if (p.all) o.all = p.all;
        if (p.per && Object.keys(p.per).length) o.per = p.per;
        if (p.fiches) o.fiches = true;
        putRaw(Object.keys(o).length ? JSON.stringify(o) : null);
    }

    /* ── le catalogue : ce qui existe déjà dans l'app ── */
    const GROUPS = [['tabs', 'Onglets'], ['lists', 'Listes'], ['tools', 'Outils et diagrammes'], ['games', 'Jeux'], ['settings', 'Réglages']];
    // l'émoji d'un onglet du menu qui n'en a pas : le « conseillé » de Réglages → Apparence → noms et émojis des onglets (app.js, MENU_EMOJI_SUGGEST)
    const TAB_ICONS = {dashboard: '🏠', personnes: '👥', animaux: '🐾', graphiques: '📊', carte: '🗺️', listes: '📋', chronologie: '🕰️', recherche: '🔎', enquetes: '🕵️', comparaison: '↔', maintenance: '⚙️', jeu: '🎲'};
    const safe = f => { try { return f(); } catch (_) { return null; } };
    const twins = () => EXT().listeOnglets?.MODS || {};
    const navItem = k => document.querySelector(`.main-nav .nav-item[data-module="${CSS.escape(k)}"]:not([data-board])`);
    /** l'onglet est-il dans le menu du haut ? (le même calcul que « ＋ Ajouter un onglet ») */
    const tabOn = k => { const tp = EXT().tabsPlus; if (tp?.inMenu) return !!safe(() => tp.inMenu({module: k})); return !!navItem(k) && !(safe(() => A().menuHiddenKeys?.()) || []).includes(k); };
    /** le nom de l'onglet tel que dans le menu (renommé, avec son émoji), sinon son nom d'origine */
    function tabName(k) {
        const b = navItem(k), mods = A().appModules || {};
        let txt = '';
        if (b) { const c = b.cloneNode(true); c.querySelector(':scope > span:first-child')?.remove(); c.querySelectorAll('.nav-badge, .ui-badge, [aria-hidden="true"]:empty').forEach(x => x.remove()); txt = c.textContent.replace(/\s+/g, ' ').trim(); }
        return splitIcon(txt || T(mods[k]?.[1] || k));
    }
    let catMemo = null, catAt = 0;
    function catalog() {
        if (catMemo && Date.now() - catAt < 1500) return catMemo;
        const out = [], seen = new Set(), names = new Set(), app = A(), ext = EXT(), mods = app.appModules || {};
        const add = (g, t, icon, label, o = {}) => {
            label = String(label || '').trim(); if (!t || !label || seen.has(t)) return;
            const n = g + '|' + fold(label); if (o.dedupe && names.has(n)) return; // (le même outil sous deux noms de cible : une seule tuile)
            seen.add(t); names.add(n); out.push({g, t, icon: icon || '•', label, words: o.words || '', ro: !!o.ro});
        };
        const cat = safe(() => ext.tabsPlus?.catalog?.()) || [];
        const tw = twins(), twinLists = new Set(Object.values(tw).map(x => x.list));
        // 1. Onglets : ceux du menu, dans son ordre, puis les cachés ; un onglet à soi ; Réglages et Jeux ont leur groupe
        const order = safe(() => app.orderedMenuKeys?.()) || [];
        [...order, ...Object.keys(mods)].forEach(k => {
            if (!Object.prototype.hasOwnProperty.call(mods, k) || k === 'jeu' || k === 'maintenance') return;
            const c = cat.find(x => x.module === k), [ic, nm] = tabName(k);
            add('tabs', 'module:' + k, ic || c?.icon || TAB_ICONS[k] || '🧭', nm || T(c?.name || mods[k][1]), {ro: true, words: [c?.words, tw[k] ? 'liste' : ''].join(' ')});
        });
        (safe(() => app.customTabs?.()) || []).forEach(t => { if (t && /^ct_[a-z0-9]{4,24}$/.test(String(t.id))) add('tabs', 'tab:' + t.id, t.icon || '🗂️', t.name || T('Mon onglet'), {ro: true}); });
        // 2. Listes (sans celles qui ont leur onglet : 📚 Recueils… est déjà dans Onglets)
        const groups = ext.listGroupDefaults || [];
        const gIcon = k => (groups.find(g => Array.isArray(g[3]) && g[3].includes(k)) || [])[1] || '📋';
        const lists = safe(() => app.orderedListTypes?.(true)) || app.defaultListTypes || [];
        lists.forEach(r => { const k = r[0]; if (!k || twinLists.has(k)) return; const c = cat.find(x => x.target === 'list:' + k), [ic, nm] = splitIcon(T(r[2] || k)); add('lists', 'list:' + k, ic || c?.icon || gIcon(k), nm || k, {ro: true, words: c?.words || ''}); });
        // 3. Outils et diagrammes : les outils du widget « Raccourcis », les 🛠️ Outils de modification, Graphiques, les carrés du haut
        (safe(() => ext.shortcuts?.catalog?.()) || []).filter(r => /^tool:/.test(r.target) && r.target !== 'tool:puzzle').forEach(r => add('tools', r.target, r.icon, T(r.label), {dedupe: true}));
        (safe(() => ext.editToolsList?.()) || []).forEach(t => { if (t && /^[a-z0-9_]{1,40}$/.test(String(t.key))) add('tools', 'et:' + t.key, t.icon || '🛠️', T(t.label), {dedupe: true}); });
        (safe(() => app.orderedGraphDiagramItems?.(true)) || []).forEach(([k, , l]) => add('tools', 'graph:' + k, '🌳', T(l), {ro: true}));
        (safe(() => app.orderedGraphStatsItems?.(true)) || []).forEach(([k, , l]) => add('tools', 'stat:' + k, '📊', T(l), {ro: true}));
        (safe(() => ext.carres?.all?.()) || []).forEach(o => { if (o && /^[\w-]{1,40}$/.test(String(o.id))) add('tools', 'carre:' + o.id, o.icon, T(o.label), {ro: !o.ro, dedupe: true}); });
        // 4. Jeux · 5. Réglages
        if (mods.jeu) { const [ic, nm] = tabName('jeu'); add('games', 'module:jeu', ic || TAB_ICONS.jeu, nm || T('Jeux'), {ro: true}); }
        (app.defaultMaintenanceTabs || []).forEach(([k, , l]) => { const [ic, nm] = splitIcon(T(l)); add('settings', 'maint:' + k, ic || '⚙️', nm || k); });
        catMemo = out; catAt = Date.now();
        return out;
    }
    const byTarget = () => new Map(catalog().map(x => [x.t, x]));
    /** en consultation : seulement les écrans à regarder (ni outil de modification, ni Réglages) */
    const roOk = x => !!x && x.ro;

    /* ── au départ : 4 raccourcis proches de l'écran où l'on est ── */
    const GLOBAL_DEF = ['module:agenda', 'module:carte', 'module:recueils', 'module:recherche'];
    const RESERVE = ['module:paniers', 'module:chronologie', 'module:villages', 'list:places', 'module:personnes', 'module:dashboard', 'module:graphiques'];
    const CTX = [
        [/^listes:(persons|events|sosa|daboville|families_list|surnames_list|labels|occupations|census|census_households|living_contacts|cited_names|closed_branches)$|^(personnes|chronologie|comparaison):/, ['module:agenda', 'module:carte', 'module:paniers', 'module:recherche']],
        [/^listes:(places|precise_places|villages|parishes|houses|old_maps|cadastre|photo_maps|field_trips)$|^(carte|villages):/, ['module:carte', 'module:villages', 'module:depouillements', 'module:recueils']],
        [/^listes:(media|recueils|depouillements|audios|videos|postcards|place_images|family_papers|act_transcriptions_list|sources_list|archives|courriers|cotes)$|^(recueils|depouillements|documents):/, ['module:recueils', 'module:depouillements', 'list:media', 'tool:transcription']],
        [/^listes:(my_calendar|genea_calendar|reminders|fairs|archive_visits|world_clocks)$|^(agenda|calendrier|dashboard):/, ['module:agenda', 'module:calendrier', 'list:reminders', 'module:chronologie']],
        [/^(recherche|paniers|enquetes|fiches):/, ['module:paniers', 'module:carte', 'module:agenda', 'module:recueils']],
    ];
    const here = () => { const st = A().state || {}; return `${st.module || ''}:${st.module === 'listes' ? st.listType || '' : ''}`; };
    /** la cible est-elle l'écran ouvert ? (📚 Recueils : l'onglet ou la liste) */
    function isHere(t) {
        const st = A().state || {}, [ty, v] = t.split(':');
        if (ty === 'module') return st.module === v || (st.module === 'listes' && twins()[v]?.list === st.listType);
        if (ty === 'list') return st.module === 'listes' && st.listType === v;
        return false;
    }
    function defaults() {
        const m = byTarget(), ro = readOnly(), h = here(), want = (CTX.find(([re]) => re.test(h)) || [null, GLOBAL_DEF])[1];
        const out = [];
        [...want, ...GLOBAL_DEF, ...RESERVE].forEach(t => { if (out.length >= 4 || out.includes(t) || isHere(t)) return; const x = m.get(t); if (x && (!ro || roOk(x))) out.push(t); });
        return out;
    }
    /** les raccourcis d'un ⋯ : son exception, sinon le réglage de tous les ⋯, sinon ceux du départ ; jamais un écran à modifier en consultation */
    function listFor(key) {
        const p = prefs(), own = (key && p.per[key]) || p.all, m = byTarget(), ro = readOnly();
        if (!own) return defaults();
        const l = own.filter(t => t === '-' || (m.has(t) && (!ro || roOk(m.get(t)))));
        return l.filter((t, i) => t !== '-' || (i > 0 && i < l.length - 1 && l[i - 1] !== '-'));
    }

    /* ── y aller : avec la fonction de l'écran lui-même ── */
    async function go(t, anchor) {
        const x = byTarget().get(t); if (!x) return toast(T('Cet écran n’existe plus.'), 'error');
        if (readOnly() && !roOk(x)) return toast(T('Mode consultation : on regarde, on ne change rien.'));
        const app = A(), ext = EXT(), i = t.indexOf(':'), ty = t.slice(0, i), v = t.slice(i + 1);
        try {
            if (ty === 'module') {
                if (v === 'jeu') return await app.setModule('jeu');
                const tw = twins()[v]; if (tw && !tabOn(v)) return await app.openCustomScreen('list:' + tw.list); // onglet caché : le même écran, dans Listes
                return await app.openCustomScreen(t);
            }
            if (ty === 'et') return await ext.openEditToolTab?.(v);
            if (ty === 'carre') { const c = (ext.carres?.tools?.() || []).find(o => o.key === 'act_' + v); const a = anchor && anchor.isConnected && anchor.getClientRects().length ? anchor : document.querySelector('.topbar .topbar-meta'); return await c?.go(a); }
            if ((ty === 'tool' || ty === 'tab') && ext.shortcuts?.openTarget) return await ext.shortcuts.openTarget(t);
            return await app.openCustomScreen(t);
        } catch (e) { toast(e?.message || String(e), 'error'); }
    }

    /* ── la ligne dans le menu ⋯ (appelé par UI.menuAt, avant le rangement du menu) ── */
    let pending = null, lastCtx = null;
    const pageTitle = bar => { const box = bar.closest('.page-header') || bar.closest('.page, section') || document.getElementById('workspace'); const h = box?.querySelector('h1, h2'); const t = (h?.textContent || '').replace(/\s+/g, ' ').trim(); return splitIcon(t)[1] || t; };
    function ctxOf(anchor, rows) {
        const el = anchor instanceof Element ? anchor : (rows.find(r => r && typeof r === 'object' && r.el instanceof Element)?.el || null);
        if (!el || el.closest('dialog, .ui-actmenu')) return null;
        const page = el.closest('.person-page');
        if (page) { // la fiche d'une personne : seulement si on l'a demandé (Réglages avancés)
            if (!prefs().fiches) return null;
            const nm = (page.querySelector('h1, h2')?.textContent || '').replace(/\s+/g, ' ').trim() || T('la fiche');
            if (el.matches('[data-fsec-hero-more]')) return {kind: 'fiche', key: 'fiche', name: nm, anchor: el};
            const blk = el.closest('[data-pblock]');
            if (blk) return {kind: 'bloc', key: 'bloc:' + String(blk.dataset.pblock).slice(0, 60), name: (blk.querySelector('h2, h3, h4')?.textContent || nm).replace(/\s+/g, ' ').trim(), anchor: el};
            if (el.closest('.fsec')) return {kind: 'bloc', key: 'section', name: nm, anchor: el};
            return null;
        }
        const d = el.closest('details.ui-ph-more'), bar = d?.closest('[data-bar-key]');
        if (!bar) return null;
        return {kind: 'list', key: String(bar.dataset.barKey).slice(0, 120), name: pageTitle(bar) || T('cette liste'), anchor: d.querySelector(':scope > summary') || el};
    }
    function rows(list, o = {}) {
        if (!Array.isArray(list) || list.some(r => r && r._avRow)) return list;
        const c = ctxOf(o.anchor, list); if (!c) return list;
        if (readOnly() && !hasSome(c.key)) return list; // (rien à montrer en consultation)
        lastCtx = c;
        const row = {key: ROW, _menuKey: ROW, _avRow: true, icon: '🔗', label: T('Aller vers…'), run: () => { const f = pending; pending = null; f?.(); }};
        const out = list.slice();
        const cfg = out.findIndex(r => r && typeof r === 'object' && (r.el?.matches?.('[data-bar-cfg]') || r.key === 'head-buttons'));
        if (cfg >= 0) out.splice(cfg, 0, row);
        else { // un bloc : avant ce qui est rouge (Supprimer…), sinon au bout ; un ⋯ vide en consultation : seule
            let at = out.findIndex(r => r && typeof r === 'object' && r.danger); if (at < 0) at = out.length;
            while (at > 0 && (out[at - 1] === '-' || out[at - 1] === null)) at--;
            out.splice(at, 0, ...(at > 0 ? ['-', row] : [row]));
        }
        queueMicrotask(decorate); // (UI.menuAt dessine le menu tout de suite après)
        return out;
    }
    /** en consultation, une barre sans rien dans son ⋯ le garde pour la ligne (app-barres.js, app-actions.js) */
    const hasSome = key => listFor(key).some(t => t !== '-');
    function inBar(row) {
        if (!readOnly() || !row?.dataset?.barKey || row.hasAttribute('data-bar-own') || row.closest('dialog, .person-page')) return false;
        try { return hasSome(String(row.dataset.barKey).slice(0, 120)); } catch (_) { return false; }
    }
    function inMore(d) {
        const sum = d?.querySelector?.(':scope > summary'); if (!sum) return false;
        try { const c = ctxOf(sum, []); return !!c && hasSome(c.key); } catch (_) { return false; }
    }
    function decorate() {
        const c = lastCtx; lastCtx = null;
        const b = [...document.querySelectorAll(`.ui-actmenu > [data-menu-key="${ROW}"]`)].pop();
        if (!b || !c || b._avCtx) return;
        b._avCtx = c; b.classList.add('av-line');
        b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false');
        b.title = T('Tes raccourcis vers les autres outils et listes de l’app');
        if (prefs().per[c.key]) b.insertAdjacentHTML('beforeend', `<span class="av-dot" role="img" title="${esc(T('Raccourcis propres à ce ⋯'))}" aria-label="${esc(T('Raccourcis propres à ce ⋯'))}"></span>`);
        b.insertAdjacentHTML('beforeend', '<span class="av-ar" aria-hidden="true">▸</span>');
    }

    /* ── le petit menu des raccourcis ── */
    let sub = null; // {el, line}
    function closeSub(focus = false) {
        if (!sub) return; const {el, line} = sub; sub = null;
        el.remove(); line.setAttribute('aria-expanded', 'false'); line.classList.remove('is-sub-open');
        if (focus && line.isConnected) line.focus({preventScroll: true});
    }
    function place(el, m, line) {
        const r = m.getBoundingClientRect(), lr = line.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, vw = innerWidth, vh = innerHeight;
        let left = null;
        if (r.right + 6 + w <= vw - 8) left = r.right + 6; else if (r.left - 6 - w >= 8) left = r.left - 6 - w;
        if (left === null) return false; // pas la place à côté : dessous (dans le menu)
        el.style.left = Math.round(left) + 'px'; el.style.top = Math.round(Math.max(8, Math.min(lr.top - 2, vh - h - 8))) + 'px';
        return true;
    }
    function openSub(line, focusFirst) {
        if (sub?.line === line) { closeSub(true); return; }
        closeSub();
        const c = line._avCtx, m = line.closest('.ui-actmenu'); if (!c || !m) return;
        const ro = readOnly(), map = byTarget(), list = listFor(c.key);
        const el = document.createElement('div');
        el.className = 'ui-actmenu av-sub'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', T('Tes raccourcis'));
        el.id = 'av-sub-' + Math.random().toString(36).slice(2, 8); line.setAttribute('aria-controls', el.id);
        el.innerHTML = `<div class="ui-actmenu-t av-sub-t">${esc(T('Tes raccourcis · {nom}', {nom: c.name}))}</div>`
            + list.map(t => { if (t === '-') return '<hr class="ui-actmenu-sep">'; const x = map.get(t); return `<button type="button" role="menuitem" class="ui-actmenu-i av-i" data-av-go="${esc(t)}"><span class="ui-actmenu-ico" aria-hidden="true">${esc(x.icon)}</span><b>${esc(x.label)}</b></button>`; }).join('')
            + (list.some(t => t !== '-') ? '' : `<p class="av-empty">${esc(T('Aucun raccourci pour l’instant.'))}</p>`)
            + (ro ? '' : `<hr class="ui-actmenu-sep"><button type="button" role="menuitem" class="ui-actmenu-i av-i av-set" data-av-cfg><span class="ui-actmenu-ico" aria-hidden="true">⚙</span><b>${esc(T('Choisir mes raccourcis…'))}</b></button>`);
        const narrow = innerWidth <= SMALL;
        if (narrow) { el.classList.add('is-inline'); line.after(el); }
        else { m.appendChild(el); if (!place(el, m, line)) { el.classList.add('is-inline'); line.after(el); } }
        sub = {el, line};
        line.setAttribute('aria-expanded', 'true'); line.classList.add('is-sub-open');
        el.addEventListener('click', e => {
            e.stopPropagation();
            const b = e.target.closest('button'); if (!b) return;
            const t = b.dataset.avGo;
            pending = t ? () => go(t, c.anchor) : b.hasAttribute('data-av-cfg') ? () => openDialog(c) : null;
            if (!pending) return;
            closeSub(); line._avPass = true; line.click(); // le menu se ferme comme pour toute ligne (UI.menuAt), puis on y va
        });
        if (narrow || el.classList.contains('is-inline')) el.scrollIntoView?.({block: 'nearest'});
        if (focusFirst) el.querySelector('button')?.focus({preventScroll: true});
    }
    const LINE = `.ui-actmenu [data-menu-key="${ROW}"]`;
    document.addEventListener('click', e => {
        const b = e.target.closest?.(LINE); if (!b || !b._avCtx) return;
        if (b._avPass) { b._avPass = false; return; } // (un raccourci choisi : le menu fait le reste)
        e.preventDefault(); e.stopPropagation();
        openSub(b, true);
    }, true);
    // ← et Échap referment le petit menu seulement (avant le menu lui-même : window passe avant document)
    window.addEventListener('keydown', e => {
        if (sub && !sub.el.isConnected) sub = null;
        if (sub) {
            const inSub = sub.el.contains(e.target);
            if (e.key === 'Escape' || (e.key === 'ArrowLeft' && inSub)) { e.preventDefault(); e.stopImmediatePropagation(); closeSub(true); return; }
            if (inSub && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
                e.preventDefault(); e.stopImmediatePropagation();
                const bs = [...sub.el.querySelectorAll('button:not([disabled])')], k = bs.indexOf(document.activeElement), n = bs.length;
                const i = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (k + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
                bs[i]?.focus(); return;
            }
            if (!inSub && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) closeSub(); // on repart dans le menu : le petit menu se ferme
            if (inSub && e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); closeSub(true); return; }
        }
        const b = e.target.closest?.(LINE);
        if (b && b._avCtx && e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); if (sub?.line !== b) openSub(b, true); else sub.el.querySelector('button')?.focus(); }
    }, true);
    window.addEventListener('resize', () => closeSub());

    /* ── « ⚙ Choisir mes raccourcis » ── */
    function openDialog(c) {
        if (readOnly()) return null;
        const opener = EXT().openDialog; if (!opener) { toast(T('La fenêtre n’est pas encore prête. Réessaie dans un instant.'), 'error'); return null; }
        const p0 = prefs(), cat = catalog(), map = new Map(cat.map(x => [x.t, x]));
        const known = l => l.filter(t => t === '-' || map.has(t));
        const startOf = scope => known(scope === 'here' ? (p0.per[c.key] || p0.all || defaults()) : (p0.all || defaults()));
        let scope = p0.per[c.key] ? 'here' : 'all', sel = startOf(scope), reset = false;
        const tile = x => `<label class="av-it" data-av-tile="${esc(x.t)}" data-av-words="${esc(fold(x.label + ' ' + x.words))}"><input type="checkbox" data-av-t="${esc(x.t)}"><span class="av-it-ico" aria-hidden="true">${esc(x.icon)}</span><span class="av-it-l">${esc(x.label)}</span></label>`;
        const groupsHtml = GROUPS.map(([g, l]) => { const xs = cat.filter(x => x.g === g); return xs.length ? `<section class="av-grp" data-av-g="${g}"><h3 class="av-cat">${esc(T(l))}</h3><div class="av-items">${xs.map(tile).join('')}</div></section>` : ''; }).join('');
        const PRO = {all: T('✓ un seul réglage partout · ✗ la même chose dans chaque liste.'), here: T('✓ juste ce qu’il faut pour « {nom} » · ✗ à refaire dans chaque liste.', {nom: c.name})};
        const body = `<div class="av-dlg">
            <div class="av-scope" role="radiogroup" aria-label="${esc(T('Pour quels menus ⋯ ?'))}">
                <label><input type="radio" name="av-scope" value="all"${scope === 'all' ? ' checked' : ''}>${esc(T('Pour tous les ⋯'))}</label>
                <label><input type="radio" name="av-scope" value="here"${scope === 'here' ? ' checked' : ''}>${esc(T('Pour ce ⋯ seulement'))}</label></div>
            <p class="muted av-pro" data-av-pro>${esc(PRO[scope])}</p>
            <input type="search" class="av-search" data-av-q data-no-dirty placeholder="${esc(T('Chercher… (carte, agenda, recensement)'))}" aria-label="${esc(T('Chercher un raccourci'))}" autocomplete="off">
            <div class="av-groups" data-av-groups>${groupsHtml}</div>
            <p class="muted av-none" data-av-none hidden>${esc(T('Rien ne correspond.'))}</p>
            <details class="av-adv"><summary>⚙️ ${esc(T('Réglages avancés'))}</summary>
                <h3 class="av-cat">${esc(T('L’ordre des raccourcis'))}</h3>
                <ol class="av-order" data-av-order aria-label="${esc(T('L’ordre des raccourcis'))}"></ol>
                <label class="checkbox-line av-chk"><input type="checkbox" data-av-sep> <span>${esc(T('Un trait de séparation (à placer avec ↑ ↓)'))}</span></label>
                <label class="checkbox-line av-chk"><input type="checkbox" data-av-fiches${p0.fiches ? ' checked' : ''}> <span>${esc(T('Montrer la ligne aussi dans les ⋯ des blocs et des fiches'))}</span></label>
            </details></div>`;
        const dlg = opener({eyebrow: T('MENU ⋯'), title: '🔗 ' + T('Choisir mes raccourcis'), wide: true, submitLabel: T('Enregistrer'), body, onSubmit: () => { save(); return true; }});
        dlg.classList.add('av-dialog'); dlg.dataset.avFor = c.key;
        const acts = dlg.querySelector('.modal-actions');
        acts?.insertAdjacentHTML('afterbegin', `<button type="button" class="button secondary" data-av-reset title="${esc(T('Les raccourcis du départ, proches de cette liste'))}">${esc(T('↺ Remettre comme au départ'))}</button>`);
        const q = s => dlg.querySelector(s);
        const order = q('[data-av-order]');
        const drawOrder = () => {
            order.innerHTML = sel.length ? sel.map((t, i) => { const x = t === '-' ? {icon: '—', label: T('Trait de séparation')} : map.get(t), nm = x.label;
                return `<li class="av-ord${t === '-' ? ' is-sep' : ''}" data-av-o="${esc(t)}"><span class="av-ord-n">${i + 1}</span><span aria-hidden="true">${esc(x.icon)}</span><b>${esc(nm)}</b><span class="av-ord-mv"><button type="button" class="icon-button small" data-av-mv="-1" ${i === 0 ? 'disabled' : ''} title="${esc(T('Monter'))}" aria-label="${esc(T('Monter « {nm} »', {nm}))}">↑</button><button type="button" class="icon-button small" data-av-mv="1" ${i === sel.length - 1 ? 'disabled' : ''} title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre « {nm} »', {nm}))}">↓</button></span></li>`; }).join('')
                : `<li class="muted av-ord-empty">${esc(T('Coche des raccourcis plus haut.'))}</li>`;
            q('[data-av-sep]').checked = sel.includes('-');
        };
        const drawTiles = () => dlg.querySelectorAll('[data-av-t]').forEach(i => { i.checked = sel.includes(i.dataset.avT); });
        const draw = () => { drawTiles(); drawOrder(); q('[data-av-pro]').textContent = PRO[scope]; };
        draw();
        const changed = () => { reset = false; dlg.dataset.dirty = '1'; };
        dlg.addEventListener('change', e => {
            const t = e.target;
            if (t.matches('[data-av-t]')) { const v = t.dataset.avT; sel = t.checked ? [...sel.filter(x => x !== v), v] : sel.filter(x => x !== v); if (sel.length > MAX) { sel = sel.slice(0, MAX); toast(T('{n} raccourcis au plus.', {n: MAX})); } changed(); drawTiles(); drawOrder(); }
            else if (t.matches('[name="av-scope"]')) { scope = t.value === 'here' ? 'here' : 'all'; sel = startOf(scope); reset = false; draw(); }
            else if (t.matches('[data-av-sep]')) { sel = t.checked ? [...sel.filter(x => x !== '-'), '-'] : sel.filter(x => x !== '-'); changed(); drawOrder(); }
            else if (t.matches('[data-av-fiches]')) changed();
        });
        order.addEventListener('click', e => {
            const b = e.target.closest('[data-av-mv]'); if (!b || b.disabled) return;
            const li = b.closest('[data-av-o]'), i = sel.indexOf(li.dataset.avO), j = i + Number(b.dataset.avMv); if (i < 0 || j < 0 || j >= sel.length) return;
            [sel[i], sel[j]] = [sel[j], sel[i]]; changed(); drawOrder();
            const nb = order.querySelector(`[data-av-o="${CSS.escape(sel[j])}"] [data-av-mv="${b.dataset.avMv}"]`); (nb && !nb.disabled ? nb : order.querySelector(`[data-av-o="${CSS.escape(sel[j])}"] [data-av-mv]:not([disabled])`))?.focus();
        });
        q('[data-av-q]').addEventListener('input', e => {
            const w = fold(e.target.value).trim().split(/\s+/).filter(Boolean); let any = false;
            dlg.querySelectorAll('[data-av-tile]').forEach(l => { const ok = w.every(x => l.dataset.avWords.includes(x)); l.hidden = !ok; any = any || ok; });
            dlg.querySelectorAll('.av-grp').forEach(g => { g.hidden = !g.querySelector('[data-av-tile]:not([hidden])'); });
            q('[data-av-none]').hidden = any;
        });
        q('[data-av-q]').addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); }); // (Entrée dans la recherche n'enregistre pas)
        q('[data-av-reset]').addEventListener('click', () => { sel = defaults(); draw(); reset = true; dlg.dataset.dirty = '1'; });
        function save() {
            const before = raw(), p = prefs(), list = cleanList(sel.filter((t, i) => t !== '-' || (i > 0 && i < sel.length - 1))) || [];
            if (scope === 'all') { p.all = reset ? null : list; delete p.per[c.key]; } else if (reset) delete p.per[c.key]; else p.per[c.key] = list;
            p.fiches = !!q('[data-av-fiches]').checked;
            savePrefs(p); delete dlg.dataset.dirty;
            const after = raw(); if (after === before) return;
            const msg = scope === 'all' ? T('Raccourcis enregistrés pour tous les ⋯.') : T('Raccourcis enregistrés pour ce ⋯.');
            if (A().undoToast) A().undoToast(msg, {undo: () => putRaw(before), redo: () => putRaw(after)}); else toast(msg);
        }
        return dlg;
    }

    UI.allerVers = {KEY, rows, inBar, inMore, catalog, defaults, listFor, prefs, go, openDialog, readOnly};
})();
