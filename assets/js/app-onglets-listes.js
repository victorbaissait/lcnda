/* LCNDA — 📚 Recueils, 🏘️ Fiche d'un village, 📑 Dépouillements, 🗓 Mon agenda, 📜 Calendrier de la famille : cinq onglets du haut,
 * cachés au départ (＋ Ajouter un onglet, partie 1 : app-onglets-plus.js CATALOG + FLAGGED, repère genealogie-menu-<onglet>).
 * Chacun montre LE MÊME écran que Listes → Recueils / Fiche d'un village / Dépouillements / Mon agenda / Calendrier de la famille, pas une copie :
 *  - le même moteur (LCNDA_EXT.lists.recueils, .villages, .depouillements, .my_calendar, .genea_calendar :
 *    heritage-recueils.js, heritage-more.js, heritage-depouillements.js, heritage-calendars.js), dessiné dans #workspace ;
 *  - ce qu'on y ouvre (un recueil, une commune, un dépouillement) reste dans l'onglet ; Listes garde le sien : l'état de ce qui est
 *    ouvert (hRecueil, hVillage, hDigest, hCal) est mis de côté en entrant dans l'onglet et rendu à Listes en sortant ;
 *  - l'adresse : « #recueils/12 », « #villages/<commune> », « #depouillements/3 », « #agenda », « #calendrier » (liens, ← → du
 *    navigateur), comme l'onglet 📊 Données (app.js moduleHash).
 * Rien n'est stocké en plus (pas de réglage neuf, sauf les repères genealogie-menu-<onglet> de app-onglets-plus.js).
 * API : LCNDA_EXT.listeOnglets = {MODS, here, moduleOf, render, hash}
 * Essai : tests/test-onglets-recueils-village.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.lists = ext.lists || {};
    const A = () => window.LCNDA_APP || {};
    const S = () => A().state || {};
    const okId = v => (/^\d{1,9}$/.test(String(v || '')) ? Number(v) : 0);
    const okKey = v => (typeof v === 'string' && v.length <= 300 && !/[<>"]/.test(v) ? v : '');
    // module de l'onglet → la liste de Listes qu'il montre, l'état de ce qui y est ouvert, et la partie de l'adresse qui le dit
    const MODS = {
        recueils: {list: 'recueils', key: 'hRecueil',
            get: s => okId(s?.id), put: v => { const id = okId(v), st = (S().hRecueil ||= {id: 0, tab: 'summary', page: 0, view: 'grid', q: ''}); if (Number(st.id) !== id) Object.assign(st, {id, page: 0, image: 0, compare: 0, tab: id ? (ext.recueilOnglets?.def?.() || 'summary') : st.tab}); }},
        villages: {list: 'villages', key: 'hVillage', get: s => okKey(s || ''), put: v => { S().hVillage = okKey(v); }},
        depouillements: {list: 'depouillements', key: 'hDigest',
            get: s => okId(s?.id), put: v => { const id = okId(v), st = (S().hDigest ||= {id: 0, page: '', tab: 'pages', q: '', type: '', status: '', image: 0}); if (Number(st.id) !== id) Object.assign(st, {id, page: '', tab: 'pages', image: 0}); }},
        agenda: {list: 'my_calendar', key: 'hCal', get: () => '', put: () => {}},
        calendrier: {list: 'genea_calendar', key: 'hCal', get: () => '', put: () => {}},
    };
    const moduleOf = list => Object.keys(MODS).find(m => MODS[m].list === list) || '';
    /** l'écran de cette liste est-il celui de l'onglet ouvert ? (les moteurs de Listes le demandent pour savoir s'ils sont toujours à l'écran) */
    const here = list => { const m = S().module; return !!m && MODS[m]?.list === list; };

    /* ── l'état de l'onglet, à part de celui de Listes ── */
    const tabState = {}, listesState = {}, inside = {};
    function enter(mod) {
        Object.keys(inside).forEach(m => { if (m !== mod && inside[m]) leave(m); });
        if (inside[mod]) return;
        const k = MODS[mod].key, s = S();
        listesState[mod] = s[k]; s[k] = tabState[mod]; if (s[k] === undefined) delete s[k];
        inside[mod] = true;
    }
    function leave(mod) {
        if (!inside[mod]) return;
        const k = MODS[mod].key, s = S();
        tabState[mod] = s[k]; s[k] = listesState[mod]; if (s[k] === undefined) delete s[k];
        inside[mod] = false;
    }
    // l'onglet change (app.js setModule pose data-page-ouverte avant de dessiner) : Listes retrouve son état
    try {
        new MutationObserver(() => { const m = S().module; Object.keys(inside).forEach(x => { if (inside[x] && x !== m) leave(x); }); })
            .observe(document.documentElement, {attributes: true, attributeFilter: ['data-page-ouverte']});
    } catch (_) {}

    /* ── l'adresse ── */
    const last = {};
    const hashFor = mod => { const v = MODS[mod].get(S()[MODS[mod].key]); return v ? `#${mod}/${encodeURIComponent(String(v))}` : `#${mod}`; };
    /** app.js moduleHash : une adresse venue d'ailleurs (lien, ← →) est adoptée ; sinon, celle de ce qui est ouvert dans l'onglet */
    function hash(mod) {
        if (!MODS[mod]) return '';
        enter(mod);
        const h = location.hash, m = h.match(/^#([a-z]+)(?:\/([^?#]*))?\/?$/);
        if (m && m[1] === mod && h !== last[mod]) { let v = ''; try { v = decodeURIComponent(m[2] || ''); } catch (_) {} MODS[mod].put(v); }
        last[mod] = hashFor(mod); return last[mod];
    }
    /** après chaque dessin dans l'onglet : l'adresse suit ce qui est ouvert (une entrée de plus dans l'historique, pour ←) */
    function sync(mod) {
        if (S().module !== mod) return;
        const h = hashFor(mod); last[mod] = h;
        if (location.hash !== h) { try { history.pushState(null, '', location.pathname + location.search + h); } catch (_) {} }
    }
    /** le moteur de la liste, enveloppé une fois : rien ne change pour Listes */
    function wrap(mod) {
        const name = MODS[mod].list, f = ext.lists[name];
        if (typeof f !== 'function' || f.__lco) return;
        const w = async (...a) => { const r = await f(...a); try { sync(mod); } catch (_) {} return r; };
        w.__lco = true; ext.lists[name] = w;
    }
    async function render(mod, token) {
        if (!MODS[mod]) return;
        hash(mod); wrap(mod);
        const f = ext.lists[MODS[mod].list], ws = document.getElementById('workspace');
        if (typeof f !== 'function') { if (ws) ws.innerHTML = A().emptyState ? A().emptyState({icon: '⚠️', text: 'Cet écran n’a pas pu se charger.', hint: 'Recharge la page.'}) : ''; return; }
        return f(token);
    }
    /** ouvrir un recueil, un dépouillement… depuis l'onglet : on y reste (heritage-recueils.js openRecueil, heritage-depouillements.js) */
    function stay(list) {
        const mod = S().module; if (!MODS[mod] || MODS[mod].list !== list) return false;
        const f = ext.lists[list]; if (typeof f !== 'function') return false;
        f(++S().workspaceToken); return true;
    }
    ext.listeOnglets = {MODS, here, moduleOf, render, hash, stay};
})();
