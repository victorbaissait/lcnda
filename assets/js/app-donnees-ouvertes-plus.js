/* LCNDA — 🧭 Données ouvertes en plus (maquette validée docs/design/donnees-ouvertes-plus.html) : ce qui reste chargé au démarrage (petit).
 *  Les entrées : Listes (📚 Livres libres dans « Médias et documents », 👑 Qui gouvernait ? dans « Histoire », 🗣️ Noms en langues régionales
 *  et 🏠 Âge des maisons dans « Lieux et maisons », 🧑‍🏭 Métiers classés (HISCO) dans « Personnes et familles »), le bloc de la fiche
 *  « 🧭 Données ouvertes en plus », la fiche d'un village, la monographie, les listes de données, les couches de carte, « À la demande »,
 *  Réglages → 🧭 Données ouvertes en plus, ⌘K, l'étagère « 📚 Livres libres » de la liseuse (ext.liseuseShelves, ext.livresLibres).
 *  Le reste (calcul et écrans) : à la première utilisation, LCNDA_LAZY.load('donneesOuvertesPlus') (app-a-la-demande.js) :
 *    app-donnees-ouvertes-plus-core.js, heritage-donnees-ouvertes-plus.js. Serveur : lib/donnees_ouvertes_plus.php.
 *  🔒 Rien ne part sur Internet sans un clic ; jamais pour un invité ni en consultation ; jamais une personne vivante ou confidentielle.
 *  Essai : tests/test-donnees-ouvertes-plus.js */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const KEY = 'genealogie-donnees-ouvertes-plus';
    const on = k => { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; return s[k] !== false; } catch (_) { return true; } };

    /* ═════════ le reste, chargé à la demande ═════════ */
    let loading = null;
    function ensure() {
        if (ext.dop?.ready) return Promise.resolve(true);
        if (!loading) loading = (window.LCNDA_LAZY?.load ? window.LCNDA_LAZY.load('donneesOuvertesPlus') : Promise.resolve(false)).then(ok => { loading = null; return ok && !!ext.dop?.ready; });
        return loading;
    }
    const via = fn => async (...a) => ((await ensure()) ? fn(ext.dop, ...a) : null);

    /* ═════════ 📋 les pages des Listes : [clé, ordre, nom, groupe, après] ═════════ */
    const PAGES = [['dop_livres', '04c2b', '📚 Livres libres', 'g_docs', 'i2a_livres'], ['dop_frise', '08d1', '👑 Qui gouvernait ?', 'g_history', 'world_events'],
        ['dop_noms', '02d1', '🗣️ Noms en langues régionales', 'g_places', 'villages'], ['dop_maison', '02d2', '🏠 Âge des maisons', 'g_places', 'houses'],
        ['dop_hisco', '01d1', '🧑‍🏭 Métiers classés (HISCO)', 'g_people', 'occupations']];
    ext.lists = ext.lists || {};
    async function render(key, token) {
        const w = document.getElementById('workspace'); if (!w) return;
        if (!ext.dop?.ready) w.innerHTML = `<section class="page dop-page">${UI().spinner ? UI().spinner(T('On prépare la page…')) : esc(T('On prépare la page…'))}</section>`;
        const ok = await ensure();
        if (token !== undefined && A().state && token !== A().state.workspaceToken) return;
        if (!ok) { w.innerHTML = `<section class="page dop-page">${UI().notice ? UI().notice('error', T('{x} n’a pas pu se charger. Recharge la page.', {x: T((PAGES.find(p => p[0] === key) || [])[2] || '')})) : ''}</section>`; return; }
        return ext.dop.pages[key](token);
    }
    PAGES.forEach(([k]) => { ext.lists[k] = token => render(k, token ?? A().state?.workspaceToken); });
    function open(key) { const S = A().state; if (!S) return; S.listType = key; A().setModule?.('listes'); }
    function addLists() {
        const app = A(); if (!Array.isArray(app.defaultListTypes)) return false;
        PAGES.forEach(([k, ord, label, g, after]) => {
            if (!app.defaultListTypes.some(x => x[0] === k)) app.defaultListTypes.push([k, ord, label]);
            const G = (ext.listGroupDefaults || []).find(x => x[0] === g); if (G && Array.isArray(G[3]) && !G[3].includes(k)) { const i = G[3].indexOf(after); G[3].splice(i >= 0 ? i + 1 : G[3].length, 0, k); }
        });
        return true;
    }
    addLists(); document.addEventListener('DOMContentLoaded', addLists, {once: true});

    /* ═════════ 📖 l'étagère « 📚 Livres libres » de la liseuse (la liseuse l'affiche si elle sait lire ext.liseuseShelves) ═════════ */
    const shelf = {id: 'dop_livres', icon: '📚', label: 'Livres libres', hint: 'Wikisource et Standard Ebooks : des livres libres de droits.', open: () => open('dop_livres')};
    ext.liseuseShelves = ext.liseuseShelves || []; if (!ext.liseuseShelves.some(s => s.id === shelf.id)) ext.liseuseShelves.push(shelf);
    ext.livresLibres = {open: () => open('dop_livres'), ensure};

    /* ═════════ 👤 le bloc de la fiche ═════════ */
    const TAB = ['donnees_ouvertes_plus', '25tk', '🧭 Données ouvertes en plus'];
    const BLOCK = 'dop_person';
    const ANY = ['regnes', 'tempetes', 'trains', 'hisco', 'maison', 'noms', 'presse'];
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks[BLOCK] = (index, detail) => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal' || !ANY.some(on)) return '';
        if (p.living_status === 'living' || Number(p.is_private) === 1) return '';
        return A().card(index, T('🧭 Données ouvertes en plus'), '', `<div class="dop-block" data-dop-person="${Number(p.id)}"></div>`, 'span-12').replace('<section class="card ', '<section hidden class="card ');
    };
    (ext.afterPerson = ext.afterPerson || []).push(() => {
        const hosts = document.querySelectorAll('#workspace [data-dop-person]'); if (!hosts.length) return;
        ensure().then(ok => { if (!ok) return; hosts.forEach(async h => { const n = await ext.dop.personInto(h, Number(h.dataset.dopPerson)); const card = h.closest('section.card'); if (card) card.hidden = !n; }); });
    });

    /* ═════════ 🏘 la fiche d'un village ═════════ */
    const PLACE = ['noms', 'tempetes', 'trains'];
    (ext.villageSectionDefs = ext.villageSectionDefs || []).push({id: 'dop_place', host: '[data-dop-host]', icon: '🧭', label: 'Données ouvertes en plus', group: 'Données téléchargées', enabled: () => PLACE.some(on)});
    function villagePlace(v) {
        const pli = v.querySelector('[data-pli-host]');
        return {id: Number(pli?.dataset.pliPlace) || 0, name: pli?.dataset.pliName || (v.querySelector('.page-header h2, h2')?.textContent || '').trim(), insee: pli?.dataset.pliInsee || '',
            lat: pli?.dataset.pliLat ? Number(pli.dataset.pliLat) : null, lon: pli?.dataset.pliLon ? Number(pli.dataset.pliLon) : null};
    }
    function decorate() {
        const v = document.getElementById('workspace')?.querySelector('.h-village:not([data-dop])'); if (!v) return;
        v.dataset.dop = '1';
        if (!PLACE.some(on)) return;
        const anchor = v.querySelector('[data-tj-host]') || v.querySelector('.cplus-place') || v.querySelector('.h-village-grid');
        const box = '<div class="dop-place" data-dop-host></div>';
        if (anchor) anchor.insertAdjacentHTML('afterend', box); else v.insertAdjacentHTML('beforeend', box);
        const host = v.querySelector('[data-dop-host]');
        ensure().then(ok => ok && ext.dop.placeInto(host, villagePlace(v))).catch(() => {});
    }
    let pending = 0;
    new MutationObserver(() => { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; try { decorate(); } catch (_) {} }); }).observe(document.documentElement, {childList: true, subtree: true});

    /* ═════════ 📜 la monographie ═════════ */
    const MONO = [['noms', 'dop_noms', '🗣️', 'Le nom en langue régionale', 'Wikidata (CC0)'], ['tempetes', 'dop_tempetes', '🌪️', 'Grandes tempêtes passées près d’ici', 'Wikidata (CC0)'],
        ['trains', 'dop_trains', '🚂', 'Gares et lignes de chemin de fer fermées', 'OpenStreetMap (ODbL) ; SNCF Réseau (ODbL)']];
    (ext.monographSections = ext.monographSections || []).push(...MONO.map(([kind, id, icon, label, source]) => ({id, icon, label, group: 'Le lieu', defaultOn: true, enabled: () => on(kind), source,
        render: via(async (D, place, host) => { const html = await D.placePart(kind, {...place, lat: place.latitude ?? place.lat, lon: place.longitude ?? place.lon}); if (!html) return false; host.innerHTML = `<div class="hist-life dop-life">${html}</div>`; return true; })})));

    /* ═════════ 🧰 les listes de données ═════════ */
    const F = (key, label, type = 'text', more = {}) => ({key, label: T(label), type, ...more});
    const openSrc = r => { const u = String(r.src || ''); if (/^https:\/\//.test(u)) window.open(u, '_blank', 'noopener'); };
    const L = (id, icon, label, theme, source, sourceUrl, kind, fields, extra = {}) => ({id, pack: extra.pack, icon, label: T(label), theme, group: extra.group || 'Le monde', source, sourceUrl, enabled: () => on(kind),
        load: via(D => D.lists[extra.from || id]()), installed: async () => !!(await ensure()) && !(await ext.dop.rowsOf(extra.file)).missing, fields, open: openSrc, ...extra});
    (ext.dataLists = ext.dataLists || []).push(
        L('dop_tempetes', '🌪️', 'Grandes tempêtes en Europe depuis 1500', 'ciel', 'Wikidata (CC0)', 'https://www.wikidata.org/wiki/Q81054', 'tempetes',
            [F('date', 'Date', 'date'), F('name', 'Nom'), F('countries', 'Pays', 'enum'), F('dead', 'Morts', 'number'), F('src', 'Source', 'url')], {pack: 'dop-tempetes', file: 'tempetes', period: r => [r.year, r.year], geo: r => [r.lat, r.lon], familyColumn: true, familyKm: 150}),
        L('dop_sncf', '🚂', 'Lignes du réseau ferré national et leur statut', 'routes', 'SNCF Réseau (ODbL)', 'https://www.data.gouv.fr/datasets/lignes-par-statut', 'trains',
            [F('name', 'Ligne'), F('statut', 'Statut', 'enum'), F('from', 'Ouverte en', 'year'), F('code', 'Code de la ligne'), F('src', 'Source', 'url')], {pack: 'dop-sncf-lignes', file: 'sncf', geo: r => [r.lat, r.lon], group: 'Le lieu'}),
        L('dop_gares', '🚉', 'Gares et haltes fermées (OpenStreetMap)', 'routes', 'OpenStreetMap (ODbL)', 'https://www.openstreetmap.org/copyright', 'trains',
            [F('name', 'Gare', 'place'), F('kind', 'Sorte', 'enum'), F('from', 'Ouverte en', 'year'), F('to', 'Fermée en', 'year'), F('src', 'Source', 'url')], {pack: 'th-osm-gares', file: 'gares', period: r => [r.from, r.to], geo: r => [r.lat, r.lon], group: 'Le lieu'}),
        L('dop_souverains', '👑', 'Régimes de la France et souverains d’Europe depuis 1500', 'pouvoirs', 'Wikidata (CC0)', 'https://www.wikidata.org/', 'regnes',
            [F('name', 'Nom'), F('title', 'Fonction', 'enum'), F('state', 'État', 'enum'), F('from', 'Depuis', 'year'), F('to', 'Jusqu’à', 'year'), F('src', 'Source', 'url')], {pack: 'dop-regnes', file: 'regnes', period: r => [r.from, r.to]}),
        L('dop_noms_regionaux', '🗣️', 'Noms des communes en langues régionales', 'lieux', 'Wikidata (CC0)', 'https://www.wikidata.org/wiki/Property:P374', 'noms',
            [F('name', 'Nom régional'), F('lang', 'Langue', 'enum'), F('fr', 'Commune', 'place'), F('insee', 'Code INSEE'), F('src', 'Source', 'url')], {pack: 'dop-noms-regionaux', file: 'noms', from: 'dop_noms', group: 'Le lieu'}),
        L('dop_livres_cat', '📚', 'Livres libres (Wikisource, Standard Ebooks)', 'livres', 'Wikisource ; Standard Ebooks (CC0) ; Wikidata (CC0)', 'https://fr.wikisource.org/', 'livres',
            [F('title', 'Titre'), F('author', 'Auteur', 'enum'), F('year', 'Année', 'year'), F('died', 'Auteur mort en', 'year'), F('source', 'Source', 'enum'), F('src', 'Page', 'url')], {pack: 'dop-livres', file: 'livres', from: 'dop_livres', period: r => [r.year, r.year]}));

    /* ═════════ 🗺 les couches de carte ═════════ */
    const inBox = (b, lat, lon) => !b || (lon >= b[0] && lat >= b[1] && lon <= b[2] && lat <= b[3]);
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const ptLayer = (id, icon, label, kind, src, group = 'Le lieu') => ({id, icon, label: T(label), group, kind: 'points', source: src, enabled: () => on(kind),
        run: async ({q, bbox, from, to, max = 3000}) => { if (!(await ensure())) return {features: [], source: src}; const rows = await ext.dop.layers[id]();
            return {features: rows.filter(r => inBox(bbox, r.lat, r.lon) && (!from || r.y == null || r.y >= from) && (!to || r.y == null || r.y <= to) && (!q || fold(r.label).includes(fold(q)))).slice(0, max).map(r => ({type: 'pt', lat: r.lat, lon: r.lon, label: r.label})), source: src}; }});
    (ext.mapLayerSources = ext.mapLayerSources || []).push(
        ptLayer('dop_tempetes', '🌪️', 'Grandes tempêtes (lieux touchés)', 'tempetes', 'Wikidata (CC0)', 'Le monde'),
        ptLayer('dop_gares', '🚉', 'Gares fermées', 'trains', 'OpenStreetMap (ODbL)'),
        {id: 'dop_sncf', icon: '🛤', label: T('Lignes fermées du réseau ferré (SNCF Réseau)'), group: 'Le lieu', kind: 'lines', source: 'SNCF Réseau (ODbL)', enabled: () => on('trains'),
            run: async ({q, bbox, max = 3000}) => { if (!(await ensure())) return {features: [], source: 'SNCF Réseau (ODbL)'}; const out = [];
                for (const r of await ext.dop.layers.dop_sncf()) { if (q && !fold(r.label).includes(fold(q))) continue; if (bbox && !r.pts.some(p => inBox(bbox, p[0], p[1]))) continue; out.push({type: 'line', pts: r.pts, label: r.label}); if (out.length >= max) break; }
                return {features: out, source: 'SNCF Réseau (ODbL)'}; }});

    /* ═════════ 🧰 À la demande ═════════ */
    const personOf = c => Number(c.person?.id || c.person?.person?.id || c.person) || 0;
    const privOf = c => { const p = c.person?.person || c.person; return !!(p && typeof p === 'object' && (p.living_status === 'living' || Number(p.is_private) === 1)); };
    const DS = (id, icon, label, parts, empty) => ({id, icon, label: T(label), group: 'La personne', needs: ['person'], online: false, installed: () => true,
        run: via(async (D, c, host) => { const pid = personOf(c); if (!pid) { host.innerHTML = `<p class="muted">${esc(T('Choisis une personne.'))}</p>`; return null; }
            host.innerHTML = '<div></div>'; const n = await D.personInto(host.firstElementChild, pid, {parts, force: true, detached: true, private: privOf(c)});
            if (!n) host.innerHTML = `<p class="muted">${esc(T(empty))}</p>`; return n; })});
    (ext.dataSources = ext.dataSources || []).push(
        DS('dopp_regnes', '👑', 'Qui gouvernait à sa naissance, à son mariage, à sa mort', ['regnes'], 'Rien de connu (personne décédée seulement, avec des dates).'),
        DS('dopp_tempetes', '🌪️', 'Les grandes tempêtes de sa vie', ['tempetes'], 'Aucune grande tempête connue près de ses lieux, de son vivant.'),
        DS('dopp_trains', '🚂', 'Gares et lignes fermées près de chez elle', ['trains'], 'Aucune gare ni ligne fermée connue près de ses lieux.'),
        DS('dopp_maison', '🏠', 'L’âge de ses maisons (BDNB)', ['maison'], 'Aucune adresse sur ses faits, ou commune sans code INSEE.'),
        DS('dopp_hisco', '🧑‍🏭', 'Ses métiers classés (HISCO)', ['hisco'], 'Aucun métier noté.'),
        DS('dopp_presse', '📰', 'La presse ancienne des pays où elle a vécu', ['presse'], 'Aucun lieu en Bavière, Finlande, Norvège, Suède, Danemark ou Tchéquie.'),
        {id: 'dop_lieu', icon: '🧭', label: T('Données ouvertes en plus pour ce lieu'), group: 'Le lieu', needs: ['place'], online: false, installed: () => true,
            run: via(async (D, c, host) => { const pl = c.place; if (!pl) { host.innerHTML = `<p class="muted">${esc(T('Choisis un lieu.'))}</p>`; return null; }
                host.innerHTML = '<div></div>'; return D.placeInto(host.firstElementChild, {id: pl.id, name: pl.name || pl.place_name || '', insee: pl.insee || pl.admin4_code || '', lat: pl.lat ?? pl.latitude, lon: pl.lon ?? pl.longitude}, {force: true, detached: true}); })});

    /* ═════════ ⚙️ Réglages ═════════ */
    ext.maintenance = ext.maintenance || {};
    ext.maintenance[TAB[0]] = token => { ensure().then(ok => ok && ext.dop.drawSettings(token)); };
    function register() {
        const app = A(), tabs = app.defaultMaintenanceTabs;
        if (Array.isArray(tabs) && !tabs.some(t => t[0] === TAB[0])) { const i = tabs.findIndex(t => t[0] === 'telech_j'); tabs.splice(i < 0 ? tabs.length : i + 1, 0, TAB); }
        const B = app.defaultPersonBlocks;
        if (Array.isArray(B) && !B.some(b => b[0] === BLOCK)) { const i = B.findIndex(b => b[0] === 'telech_j'); B.splice(i < 0 ? B.length : i + 1, 0, [BLOCK, '🧭 Données ouvertes en plus']); }
        if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans[BLOCK] ||= '12';
        return !!tabs;
    }
    if (!register()) document.addEventListener('DOMContentLoaded', register, {once: true});

    /* ═════════ ⌘K, 🧭 Je veux… ═════════ */
    const WORDS = {dop_livres: 'livre livres libre libres wikisource epub liseuse lire roman', dop_frise: 'roi reine empereur regne gouvernait president regime souverain frise',
        dop_noms: 'breton occitan basque alsacien corse catalan langue regionale nom', dop_maison: 'maison age construction batiment bdnb adresse', dop_hisco: 'hisco metier metiers classification profession'};
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return [];
        return PAGES.filter(p => w.every(x => fold(`${T(p[2])} ${p[2]} ${WORDS[p[0]]}`).includes(x))).map(p => ({label: T(p[2]), hint: T('Listes'), go: () => open(p[0])})).slice(0, 5);
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    ext.donneesOuvertesPlus = {ensure, open, TAB, KEY, PAGES};
})();
