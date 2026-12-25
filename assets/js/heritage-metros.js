/**
 * LCNDA — 🚇 Métros, trams et gares du monde, téléchargés ville par ville (réseaux de métro, tram, trolleybus, funiculaire) et pays par
 * pays (gares et haltes, ouvertes ou fermées, et les réseaux de tram d'autrefois). Rien n'est livré avec l'app : chaque pack
 * (tu-metro_<pays>_<ville>.json.gz, tu-gares_<pays>.json.gz) est fabriqué par .github/workflows/metros-monde.yml
 * (scripts/metros-monde/) et déposé dans la version GitHub « telech-u-metros ». Le petit index des packs (assets/data/geo/metros-monde.json :
 * nom, poids, nombres) est livré : la taille « ≈ X Mo » est dite sans rien demander à Internet. Installation, ↶ Annuler, 🗑 Désinstaller :
 * le chemin commun des grands packs (app-grands-packs.js, lib/grands_packs.php, lot « u ») ; seul le nom du pack est demandé au dépôt
 * de LCNDA : rien de personnel n'est envoyé. Mode consultation et invités du réseau local : rien ne se télécharge ni ne se retire.
 * Une fois installé, le pack se lit sans Internet (le routeur le sert à l'adresse assets/data/<pack>.json.gz), images comprises
 * (vignettes gardées dans le pack, avec leur auteur et leur licence).
 *  - Listes → 🧰 Données (thème 🚂 Routes, trains et bateaux) : « 🚇 Stations, arrêts et gares », « 🚇 Lignes de métro et de tram »,
 *    « 🚋 Tramways d’autrefois » (le moteur commun : filtres ville, ligne, année d'ouverture, ouverte / fermée, 📍 autour de…, 🗺) ;
 *    pas encore installé : « 📦 Installer » ouvre la liste des villes et des pays, « ⤓ Télécharger le métro de Paris (≈ X Mo) ».
 *  - La fiche d'une station : dates, lignes (leur couleur), sorties, image avec son auteur et sa licence, sources ↗.
 *  - La fiche d'une ligne : bandeau de sa couleur, terminus, chiffres (arrêts, longueur ≈, ouverture, correspondances), comment elle a
 *    grandi (arrêts ouverts par année), les arrêts dans l'ordre sur un trait de sa couleur avec leurs correspondances, sources ↗ ;
 *    « 📊 En faire un diagramme » dit clairement qu'un nouveau diagramme « Plan de métro » est créé dans l'onglet Diagrammes.
 *  - Diagrammes, 🚇 Plan de métro : « Partir des données » → « 🚇 Un vrai réseau… » (une ville installée, ses lignes au choix) : toutes
 *    les branches (« 13 → Les Courtilles »), chaque tronçon une fois ; 🚧 lignes futures au choix (décochées au départ), en pointillé
 *    (futDash : ajouté à ce que rend heritage-diagram-logigramme.js, qui n'est pas touché).
 *  - 🗺 Plan du réseau (networkPlan) : la carte d'une ville installée, chaque ligne d'un trait de sa couleur, stations en ronds blancs
 *    cerclés de noir (correspondances plus grosses) ; à gauche : 🔎 une station, opacité (fond / lignes), pastilles rondes des lignes
 *    (montrer / cacher, Toutes / Aucune), Stations / 👻 fermées / 🚪 Sorties (zoom ≥ 16) ; tracé « d'une station à l'autre (comme
 *    JPGR) » ou « le long des voies » (gardé : localStorage « lcnda-metros-plan ») ; dessous : la station cliquée (lignes et « desservie
 *    depuis », sorties : un clic la centre), le tableau des lignes (un clic : cette ligne seule). Barre ⚙ app-barres.js (« metros-plan »).
 *    Ouvert depuis la barre « Installés » des listes, la liste des villes, la fiche d'une ligne ou d'une station.
 *    La carte des listes (lignes, stations) dessine aussi le tracé des lignes et les stations (mapLayer / mapPoint du moteur).
 *  - La fiche d'une personne (🌍 Le monde autour) : les gares et arrêts près de ses lieux, à son époque (seulement ceux déjà ouverts).
 * window.LCNDA_EXT.metros = {index, refresh, installedList, isInstalled, packName, approx, entryOf, load, loadAll, offerHtml, install, remove,
 *   catalogDialog, stationCard, lineCard, nearPlace, nearLife, metroSpec, futDash, pickNetwork, stationRows, lineRows, oldRows, wireDiagram}
 *  - ⑂ Les branches d'une ligne (br, packs PACK_V 2) dessinées chacune, le tronc une seule fois ; les arrêts remis en ordre (cleanSeq :
 *    un arrêt revu plus loin, le retour au premier arrêt seulement pour une vraie boucle, un saut > 6 × la médiane coupé), aussi pour
 *    les vieux packs (le trait Asnières → Noisy-le-Sec du T1 de Paris) ; groupes du plan : Métro, Tram, Trains de banlieue / RER,
 *    🚧 En projet / en travaux (fut : lignes et stations futures, cachées au départ, en pointillé réglable).
 * Le « 👁 Ce que je vois » (photo-guide) n'est pas encore fait. Essais : tests/test-metros.js, tests/test-metros-plan.js, tests/test-metros-branches.js.
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const GP = () => ext.grandsPacks || null;
    const E = () => ext.dataListsEngine || null;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => !!(root.document?.body?.classList.contains('is-kiosk') || root.LCNDA_GUEST);
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const nf = (n, d = 0) => Number(n || 0).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
    const fmtSize = b => (GP()?.fmtSize ? GP().fmtSize(b) : `${(Math.round((Number(b) || 0) / 1e5) / 10).toLocaleString('fr-FR')} ${T('Mo')}`);
    const link = (url, label) => (/^https:\/\/[^\s"'<>]+$/.test(String(url || '')) ? (root.LCNDA_UI?.extLink ? root.LCNDA_UI.extLink(url, label) : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`) : '');
    const osmUrl = o => (/^(node|way|relation)\/\d+$/.test(String(o || '')) ? `https://www.openstreetmap.org/${o}` : '');
    const wdUrl = q => (/^Q\d+$/.test(String(q || '')) ? `https://www.wikidata.org/wiki/${q}` : '');
    const HEX = /^#[0-9a-f]{6}$/i;
    const DATA_IMG = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
    const INDEX_URL = 'assets/data/geo/metros-monde.json', INDEX_V = 2;
    const PACK_RE = /^tu-(metro|gares)_([a-z]{2})(?:_([a-z]{2,8}))?$/;
    const KINDS = {metro: 'Métro', lrt: 'Métro léger', tram: 'Tram', trolley: 'Trolleybus', funi: 'Funiculaire', gare: 'Gare', halte: 'Halte'};
    const MODES = {subway: 'Métro', light_rail: 'Métro léger', tram: 'Tram', trolleybus: 'Trolleybus', funicular: 'Funiculaire', monorail: 'Monorail', train: 'Train'};
    const kindLabel = k => T(KINDS[k] || k || '—');
    const FUT = new Set(['construction', 'proposed']); // 🚧 en travaux, en projet
    const stateLabel = x => (x.state === 'construction' ? T('En travaux') : x.state === 'proposed' ? T('En projet') : x.state === 'closed' || (x.state && x.state !== 'open' && !x.lines) ? T('Fermée') : T('Ouverte'));
    const futText = x => `${x.state === 'construction' ? T('en travaux') : T('en projet')}${x.opened && x.opened > NOW_Y ? ` · ${T('ouverture prévue en {y}', {y: String(x.opened)})}` : ''}`;
    const NOW_Y = new Date().getFullYear();
    const modeLabel = m => T(MODES[m] || m || '—');

    /* ─────────── le petit index livré (aucune requête vers Internet) ─────────── */
    let idx = null, idxP = null;
    function index() {
        if (idx) return Promise.resolve(idx);
        if (!idxP) idxP = (typeof fetch === 'function' ? fetch(`${INDEX_URL}?v=${INDEX_V}`, {credentials: 'same-origin'}) : Promise.reject(new Error('fetch')))
            .then(r => (r.ok ? r.json() : {})).then(j => { idx = {villes: (j?.villes || []).filter(e => e && /^tu-metro_/.test(e.pack) && PACK_RE.test(e.pack)), pays: (j?.pays || []).filter(e => e && PACK_RE.test(e.pack)), liens: Array.isArray(j?.liens) ? j.liens : []}; paintOffers(); paintBars(); return idx; })
            .catch(() => { idxP = null; return {villes: [], pays: [], liens: []}; });
        return idxP;
    }
    const entryOf = id => (idx ? [...idx.villes, ...idx.pays].find(e => e.pack === id) || null : null);
    const isVille = id => /^tu-metro_/.test(String(id));
    const paysName = cc => (idx?.pays || []).find(e => e.c === cc)?.n || root.LCNDA_EXT?.diagramCartes?.paysName?.(cc) || cc;
    /** « Métro, tram · Paris » ou « Gares · France » (Réglages → Données, toasts) */
    const packName = id => { const e = entryOf(id), m = String(id).match(PACK_RE); if (!m) return String(id);
        return isVille(id) ? T('Métro et tram · {v}', {v: (e && cityName(e)) || m[3] || ''}) : T('Gares · {p}', {p: e?.n || m[2].toUpperCase()}); };
    /** le nom d'un pack pour les listes et les menus (une ville : dans la langue de l'app) */
    const nameOfPack = id => { const e = entryOf(id); if (e) return isVille(id) ? cityName(e) : e.n;
        const m = String(id).match(PACK_RE); if (!m) return String(id); // l'index n'est pas encore là : un nom lisible quand même
        return m[3] ? m[3].charAt(0).toUpperCase() + m[3].slice(1) : paysName(m[2]); };
    const approx = id => Number(entryOf(id)?.size) || 0;
    /** « du métro de Paris », « des gares de France » */
    const whatOf = id => { const e = entryOf(id); return isVille(id) ? T('le métro et le tram de {v}', {v: (e && cityName(e)) || id}) : T('les gares de {p}', {p: e?.n || id}); };

    /* ─────────── ce qui est installé (gp_status, sur l'ordinateur) ─────────── */
    let installed = new Set();
    let instBuilt = new Map(); // la date de fabrication de chaque pack installé
    /** une version plus récente est en ligne (plans refaits : branches, RER et trains de banlieue, lignes futures…) */
    const stale = id => { const e = entryOf(id), have = instBuilt.get(id); return !!(installed.has(id) && e?.built && /^\d{4}-\d\d-\d\d$/.test(String(e.built)) && (!have || String(e.built) > have)); };
    const staleList = () => [...installed].filter(stale);
    const dateFr = d => { const t = Date.parse(`${d}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString(lang(), {day: 'numeric', month: 'short', year: 'numeric'}) : d; };
    async function updateAll() { const ls = staleList(); if (!ls.length || kiosk()) return false; const gp = GP(); if (!gp?.install) return false; const ok = await gp.install(ls); await refresh(); changed(); return ok; }
    function refresh() {
        const gp = GP(); if (!gp?.status) return Promise.resolve(false);
        return gp.status(true).then(st => { const was = [...installed].sort().join(','); installed = new Set(Object.keys(st?.packs || {}).filter(id => PACK_RE.test(id))); instBuilt = new Map([...installed].map(id => [id, String(st.packs[id]?.built || '').slice(0, 10)])); return was !== [...installed].sort().join(','); }).catch(() => false);
    }
    let started = false;
    function ensure() { if (started) return; started = true; refresh().then(d => { if (d) changed(); }); }
    const isInstalled = id => { ensure(); return installed.has(id); };
    const installedList = () => { ensure(); return [...installed].sort((a, b) => (isVille(b) - isVille(a)) || packName(a).localeCompare(packName(b), 'fr')); };
    const LISTS = ['metros_stations', 'metros_lignes', 'metros_trams'];
    function changed() {
        packs.forEach((p, id) => { if (!installed.has(id)) packs.delete(id); }); ready.forEach((p, id) => { if (!installed.has(id)) ready.delete(id); });
        LISTS.forEach(id => { try { E()?.forget?.(id); } catch (_) {} });
        paintOffers(); paintBars();
        try { root.dispatchEvent?.(new CustomEvent('lcnda:metros', {detail: {installed: installedList()}})); } catch (_) {}
    }

    /* ─────────── lire un pack installé ─────────── */
    const packs = new Map();
    async function readGz(url) {
        const r = await fetch(url, {credentials: 'same-origin'}); if (!r.ok) throw new Error(T('Ce pack n’est pas installé.'));
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    /** le pack brut → {id, kind, n, c, lines, byLine, stations, old, systems, images, licence, attribution, built} ; les stations en objets */
    // le tracé d'une ligne (des morceaux de [lat, lon]) et les sorties d'une station : seulement des nombres et des textes courts
    const geoOf = g => (Array.isArray(g) ? g.filter(Array.isArray).map(p => p.filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [q[0], q[1]])).filter(p => p.length > 1) : []);
    const exitsOf = x => { const o = new Map(); if (x && typeof x === 'object') Object.entries(x).forEach(([k, v]) => { if (!Array.isArray(v)) return; const l = v.filter(e => Array.isArray(e) && Number.isFinite(e[0]) && Number.isFinite(e[1])).map(e => ({lat: e[0], lon: e[1], ref: String(e[2] ?? '').slice(0, 12), name: String(e[3] ?? '').slice(0, 80), wheel: ['y', 'n', 'l'].includes(e[4]) ? e[4] : '', how: ['stairs', 'esc', 'lift'].includes(e[5]) ? e[5] : '', exitOnly: e[6] === 1, osm: /^(node|way)\/\d+$/.test(e[7] || '') ? e[7] : ''})); if (l.length) o.set(k, l); }); return o; };
    function normalize(id, j) {
        const F = Array.isArray(j?.fields) ? j.fields : [], at = k => F.indexOf(k);
        // 🚧 lignes et stations futures (en travaux, en projet) : à part dans le pack (fut), pour que les versions d'avant de l'app ne les montrent pas comme ouvertes
        const fu = j?.fut && typeof j.fut === 'object' ? j.fut : {}, futL = (Array.isArray(fu.lines) ? fu.lines : []).filter(l => l && typeof l === 'object').map(l => ({...l, state: FUT.has(l.state) ? l.state : 'proposed'}));
        const ids = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string') : []);
        const lines = (Array.isArray(j?.lines) ? j.lines : []).concat(futL).filter(l => l && l.id).map(l => ({...l, colour: HEX.test(l.colour || '') ? l.colour : '', stops: ids(l.stops), geo: geoOf(l.geo),
            br: (Array.isArray(l.br) ? l.br : []).map(ids).filter(b => b.length > 1), loop: l.loop === true, fut: FUT.has(l.state)}));
        const byLine = new Map(lines.map(l => [l.id, l]));
        const stations = (Array.isArray(j?.rows) ? j.rows : []).concat(Array.isArray(fu.rows) ? fu.rows : []).filter(Array.isArray).map(r => { const o = {}; F.forEach((k, i) => { o[k] = r[i]; }); return o; })
            .filter(s => s.id && s.name && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lon)))
            .map(s => { const ls = (Array.isArray(s.lines) ? s.lines : []).filter(x => byLine.has(x)); const lo = ls.map(x => byLine.get(x).opened).filter(Number.isFinite);
                return {...s, lat: Number(s.lat), lon: Number(s.lon), lines: ls, opened: Number(s.opened) || null, closed: Number(s.closed) || null, openedLine: !s.opened && lo.length ? Math.min(...lo) : null, fut: FUT.has(s.state), pack: id}; });
        const images = {}; Object.entries(j?.images || {}).forEach(([k, v]) => { if (v && DATA_IMG.test(String(v.d || ''))) images[k] = {d: v.d, a: String(v.a || ''), l: String(v.l || ''), lu: /^https:\/\//.test(v.lu || '') ? v.lu : '', u: /^https:\/\//.test(v.u || '') ? v.u : ''}; });
        return {id, kind: j?.kind === 'pays' ? 'pays' : 'ville', n: String(j?.n || ''), c: String(j?.c || ''), lines, byLine, stations, byId: new Map(stations.map(s => [s.id, s])),
            old: (Array.isArray(j?.old) ? j.old : []).filter(o => o && Number.isFinite(Number(o.lat))), systems: (Array.isArray(j?.systems) ? j.systems : []).filter(s => s && s.name),
            images, exits: exitsOf(j?.exits), licence: String(j?.licence || ''), attribution: String(j?.attribution || ''), built: String(j?.built || ''), urls: j?.urls || {}};
    }
    function load(id) {
        if (!PACK_RE.test(String(id))) return Promise.reject(new Error(T('Pack inconnu.')));
        if (!packs.has(id)) packs.set(id, readGz(`assets/data/${id}.json.gz`).then(j => { const P = normalize(id, j); ready.set(id, P); return P; }).catch(e => { packs.delete(id); throw e; }));
        return packs.get(id);
    }
    async function loadAll() { await refresh(); const out = []; for (const id of installedList()) { try { out.push(await load(id)); } catch (_) {} } return out; }

    /* ─────────── ⤓ installer, retirer ─────────── */
    function offerHtml(id) {
        if (!idx) { index(); return `<span class="muted" data-mtr-offer="${esc(id)}"></span>`; }
        const e = entryOf(id); if (!e) return '';
        if (installed.has(id)) return `<span class="mtr-offer" data-mtr-offer="${esc(id)}">✓ ${esc(T('installé'))}${!kiosk() && stale(id) ? ` <button type="button" class="button small secondary mtr-get" data-mtr-install="${esc(id)}">↻ ${esc(T('Mettre à jour (version du {d})', {d: dateFr(entryOf(id).built)}))}</button> <span class="muted" data-gp-progress="${esc(id)}"></span>` : ''}${kiosk() ? '' : ` <button type="button" class="btn-link" data-mtr-remove="${esc(id)}">🗑 ${esc(T('Désinstaller'))}</button>`}</span>`;
        if (kiosk()) return `<span class="mtr-offer muted" data-mtr-offer="${esc(id)}">${esc(T('Mode consultation : rien ne se télécharge.'))}</span>`;
        const size = Number(e.size) || 0, w = whatOf(id);
        return `<span class="mtr-offer" data-mtr-offer="${esc(id)}"><button type="button" class="button small secondary mtr-get" data-mtr-install="${esc(id)}">⤓ ${esc(size ? T('Télécharger {w} (≈ {s})', {w, s: fmtSize(size)}) : T('Télécharger {w}', {w}))}</button> <span class="muted" data-gp-progress="${esc(id)}"></span>${size ? '' : ` <small class="muted">${esc(T('(pas encore fabriqué : la taille sera connue après)'))}</small>`}</span>`;
    }
    function paintOffers() { root.document?.querySelectorAll?.('[data-mtr-offer]').forEach(el => { const h = offerHtml(el.dataset.mtrOffer); if (!h) return; const t = root.document.createElement('div'); t.innerHTML = h; const n = t.firstElementChild; if (n && sig(n) !== sig(el)) el.replaceWith(n); }); }
    // la même offre (mêmes boutons, même texte) n'est pas refaite : d'autres modules ajoutent leurs marques (data-ia-done…) aux boutons
    const sig = el => { const c = el.cloneNode(true); c.querySelectorAll('[data-gp-progress]').forEach(x => x.remove()); return sig2(el, c.textContent); };
    const sig2 = (el, text) => [el.className, text, ...[...el.querySelectorAll('[data-mtr-install],[data-mtr-remove]')].map(b => b.outerHTML.replace(/\sdata-(?!mtr-)[\w-]+="[^"]*"/g, ''))].join('|');
    async function install(id) {
        if (!PACK_RE.test(String(id))) return false;
        if (kiosk()) { A().toast?.(T('Mode consultation : rien ne se télécharge.'), 'error'); return false; }
        const gp = GP(); if (!gp?.install) return false;
        await index();
        const ok = await gp.install([id]);
        await refresh(); changed();
        return ok;
    }
    async function remove(id) {
        if (!PACK_RE.test(String(id)) || kiosk()) return false;
        const gp = GP(); if (!gp?.remove) return false;
        await gp.remove(id); await refresh(); changed();
        return true;
    }
    const SRC_NOTE = () => T('Sources : OpenStreetMap (ODbL, © les contributeurs d’OpenStreetMap), Wikidata (CC0), images de Wikimedia Commons (licence de chaque image). Seul le nom du pack est demandé au dépôt de LCNDA : rien de personnel n’est envoyé.');
    /* ─────────── la liste des villes (des centaines) : langue de l'app, continents, pays, métro / tram ─────────── */
    const lang = () => String(root.LCNDA_I18N?.lang || root.document?.documentElement?.lang || 'fr').slice(0, 2);
    /** le nom d'une ville dans la langue de l'app (ns : les noms qui diffèrent du français, venus de Wikidata) */
    const cityName = e => String((e?.ns && typeof e.ns === 'object' && typeof e.ns[lang()] === 'string' && e.ns[lang()]) || e?.n || '');
    let dn = null, dnLang = '';
    const countryName = cc => { const c = String(cc || '').toUpperCase(); if (!/^[A-Z]{2}$/.test(c)) return c;
        try { if (!dn || dnLang !== lang()) { dn = new Intl.DisplayNames([lang(), 'fr'], {type: 'region'}); dnLang = lang(); } const n = dn.of(c); if (n && n !== c) return n; } catch (_) {}
        return paysName(c); };
    const CONTS = [['eu', 'Europe'], ['af', 'Afrique'], ['as', 'Asie'], ['na', 'Amérique du Nord'], ['sa', 'Amérique du Sud'], ['oc', 'Océanie'], ['', 'Autres']];
    /** métro et/ou tram : ce que le pack a vraiment (modes d'OpenStreetMap), sinon ce que dit le catalogue (Wikidata) */
    const kindsOf = e => { const md = Array.isArray(e?.modes) ? e.modes : [], m = Array.isArray(e?.m) ? e.m : [];
        const metro = md.includes('subway') || (!md.length && m.includes('metro')), tram = md.includes('tram') || md.includes('light_rail') || (!md.length && m.includes('tram'));
        return {metro, tram}; };
    const badges = e => { const k = kindsOf(e); return `${k.metro ? `<span class="mtr-kb is-metro">${esc(T('Métro'))}</span>` : ''}${k.tram ? `<span class="mtr-kb is-tram">${esc(T('Tram'))}</span>` : ''}`; };
    /** 🚇 toutes les villes et tous les pays : recherche, taille, ⤓ / 🗑 ; les sources mises de côté (lien seulement) */
    async function catalogDialog(focus = '') {
        await index(); await refresh();
        if (!ext.openDialog) return false;
        const k = kiosk(), coll = (() => { try { return new Intl.Collator(lang(), {sensitivity: 'base', numeric: true}); } catch (_) { return {compare: (a, b) => String(a).localeCompare(String(b))}; } })();
        const row = e => { const on = installed.has(e.pack), ville = isVille(e.pack), n = ville ? cityName(e) : (countryName(e.c) || e.n), kd = kindsOf(e);
            const sub = ville ? `${e.modes?.length ? e.modes.map(modeLabel).join(', ') : ''}` : T('gares et haltes, ouvertes ou fermées ; tramways d’autrefois');
            const cnt = Number(e.stations) ? `${sub ? ' · ' : ''}${esc(T('{n} stations', {n: nf(e.stations)}))}` : '';
            const words = fold([n, e.n, ...Object.values(e.ns || {}), e.c, countryName(e.c), paysName(e.c)].join(' '));
            return `<li class="mtr-cat-row${on ? ' is-on' : ''}" data-mtr-cat-row="${esc(words)}" data-mtr-kind="${kd.metro ? 'm' : ''}${kd.tram ? 't' : ''}"${on ? ' data-mtr-on' : ''}><span class="mtr-cat-name"><b>${esc(n)}</b>${ville ? ' ' + badges(e) : ''}${on ? ` · ${esc(T('installé'))}` : ''}${sub || cnt ? `<br><small class="muted">${esc(sub)}${cnt}</small>` : ''}</span>`
                + `<span class="mtr-cat-act">${on && ville ? netBtn(e.pack) + ' ' : ''}${k ? '' : offerHtml(e.pack)}</span></li>`; };
        // les villes : par continent, puis par pays (nom dans la langue de l'app), puis par nom
        const byCont = new Map(CONTS.map(([c]) => [c, new Map()]));
        for (const e of idx.villes) { const c = CONTS.some(([x]) => x && x === e.k) ? e.k : ''; const m = byCont.get(c); if (!m.has(e.c)) m.set(e.c, []); m.get(e.c).push(e); }
        const nMetro = idx.villes.filter(e => kindsOf(e).metro).length, nTram = idx.villes.filter(e => kindsOf(e).tram).length;
        const mine = new Set(idx.villes.filter(e => installed.has(e.pack)).map(e => e.k || ''));
        const contHtml = ([c, label]) => { const m = byCont.get(c); if (!m?.size) return '';
            const ccs = [...m.keys()].sort((a, b) => coll.compare(countryName(a), countryName(b)));
            const n = [...m.values()].reduce((s, l) => s + l.length, 0), open = idx.villes.length <= 40 || (c === 'eu' && !mine.size) || mine.has(c) || !!focus;
            return `<details class="mtr-cat-group mtr-cat-cont" data-mtr-cat-group data-mtr-cont="${esc(c)}"${open ? ' open' : ''}><summary><b>${esc(T(label))}</b> <span class="muted" data-mtr-cat-n>(${n})</span></summary>`
                + ccs.map(cc => { const l = m.get(cc).slice().sort((a, b) => coll.compare(cityName(a), cityName(b)));
                    return `<ul class="mtr-cat-list" data-mtr-cat-cc="${esc(cc)}"><li class="mtr-cat-cc"><b>${esc(countryName(cc))}</b> <span class="muted" data-mtr-cc-n>(${l.length})</span></li>${l.map(row).join('')}</ul>`; }).join('')
                + '</details>'; };
        const filters = `<div class="mtr-cat-filters" role="group" aria-label="${esc(T('Métro ou tram'))}">${[['', T('Tout'), idx.villes.length], ['m', T('Métro'), nMetro], ['t', T('Tram'), nTram], ['on', T('Installés'), idx.villes.filter(e => installed.has(e.pack)).length]].map(([v, l, n], i) => `<button type="button" class="mtr-chip mtr-chip-btn${i ? '' : ' is-on'}" data-mtr-cat-kind="${v}" aria-pressed="${i ? 'false' : 'true'}">${esc(l)} <span class="muted">${nf(n)}</span></button>`).join(' ')}</div>`;
        const pays = idx.pays.slice().sort((a, b) => (a.c === 'FR' ? -1 : 0) - (b.c === 'FR' ? -1 : 0) || coll.compare(countryName(a.c) || a.n, countryName(b.c) || b.n));
        const liens = (idx.liens || []).filter(l => /^https:\/\//.test(l.url || ''));
        const body = `<p class="ui-hint">${esc(T('Un pack par ville (métro, tram, trolleybus, funiculaire : stations, lignes et leurs couleurs, dates d’ouverture) et un pack par pays (toutes les gares et haltes, même fermées, et les réseaux de tram d’autrefois). À télécharger une fois, puis lus sans Internet.'))}</p>`
            + (k ? `<p class="muted">${esc(T('Mode consultation : rien ne se télécharge.'))}</p>` : '')
            + `<input type="search" class="mtr-search" data-mtr-cat-search placeholder="${esc(T('Chercher une ville ou un pays…'))}" aria-label="${esc(T('Chercher une ville ou un pays…'))}" value="${esc(focus)}">`
            + filters
            + `<h4 class="mtr-cat-h">🚇 ${esc(T('Villes'))} <span class="muted" data-mtr-cat-total>(${nf(idx.villes.length)})</span></h4>`
            + CONTS.map(contHtml).join('')
            + `<details class="mtr-cat-group" data-mtr-cat-group open><summary><b>🚂 ${esc(T('Pays (gares)'))}</b> <span class="muted" data-mtr-cat-n>(${pays.length})</span></summary><ul class="mtr-cat-list">${pays.map(row).join('')}</ul></details>`
            + `<p class="muted" data-mtr-cat-none hidden>${esc(T('Rien ne correspond.'))}</p>`
            + `<p class="muted"><small>${esc(SRC_NOTE())} ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap')} ${link('https://www.wikidata.org/wiki/Wikidata:Licensing', 'Wikidata')}</small></p>`
            + (liens.length ? `<details class="mtr-links"><summary>${esc(T('Autres sources (lien seulement : licence pas assez claire pour les reprendre)'))}</summary><ul>${liens.map(l => `<li>${link(l.url, l.n)} — <small class="muted">${esc(T(l.why || ''))}</small></li>`).join('')}</ul></details>` : '');
        const d = ext.openDialog({eyebrow: T('🚇 MÉTROS, TRAMS ET GARES DU MONDE'), title: T('Télécharger des réseaux'), wide: true, submitLabel: T('Fermer'), body, onSubmit: () => true,
            onOpen: dlg => { dlg.classList.add('mtr-cat-dlg');
                let kind = '';
                const filter = () => { const q = fold(dlg.querySelector('[data-mtr-cat-search]')?.value || '').trim(); let any = false, total = 0;
                    const hitRow = r => (!q || q.split(/\s+/).every(w => r.dataset.mtrCatRow.includes(w))) && (!kind || (kind === 'on' ? r.hasAttribute('data-mtr-on') : (r.dataset.mtrKind || '').includes(kind)));
                    dlg.querySelectorAll('[data-mtr-cat-group]').forEach(g => { let n = 0;
                        g.querySelectorAll('.mtr-cat-list').forEach(ul => { let c = 0; ul.querySelectorAll('[data-mtr-cat-row]').forEach(r => { const hit = hitRow(r); r.hidden = !hit; if (hit) c++; });
                            const cc = ul.querySelector('.mtr-cat-cc'); if (cc) { cc.hidden = !c; const x = cc.querySelector('[data-mtr-cc-n]'); if (x) x.textContent = `(${c})`; } ul.hidden = !c; n += c; });
                        g.hidden = !n; const cn = g.querySelector('[data-mtr-cat-n]'); if (cn) cn.textContent = `(${n})`; any = any || n > 0;
                        if (g.dataset.mtrCont !== undefined) { total += n; if ((q || kind) && n && n <= 60) g.open = true; } });
                    const t = dlg.querySelector('[data-mtr-cat-total]'); if (t) t.textContent = `(${nf(total)})`;
                    const none = dlg.querySelector('[data-mtr-cat-none]'); if (none) none.hidden = any; };
                dlg.querySelectorAll('[data-mtr-cat-kind]').forEach(b => b.addEventListener('click', () => { kind = b.dataset.mtrCatKind || '';
                    dlg.querySelectorAll('[data-mtr-cat-kind]').forEach(x => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); filter(); }));
                dlg.querySelector('[data-mtr-cat-search]')?.addEventListener('input', filter); filter(); }});
        return !!d;
    }

    /* ─────────── les lignes de la liste 🧰 (toutes les villes et tous les pays installés) ─────────── */
    const effOpen = s => s.opened || s.openedLine || null;
    const lineLabel = l => (l.ref && l.name && !fold(l.name).includes(fold(l.ref)) ? `${l.ref} · ${l.name}` : l.name || l.ref || l.id);
    async function stationRows() {
        const out = [];
        for (const P of await loadAll()) for (const s of P.stations) {
            out.push({name: s.name, where: P.n, kind: kindLabel(s.kind), lines: s.lines.map(x => lineLabel(P.byLine.get(x))), opened: effOpen(s), closed: s.closed, state: s.fut ? stateLabel(s) : s.state === 'closed' ? T('Fermée') : T('Ouverte'),
                lat: s.lat, lon: s.lon, wd: wdUrl(s.wd), osm: osmUrl(s.osm), _p: P.id, _id: s.id});
        }
        return out;
    }
    async function lineRows() {
        const out = [];
        for (const P of await loadAll()) for (const l of P.lines) {
            // 🗺 le point de la ligne (sa pastille, sur la carte de la liste) : entre ses deux arrêts du milieu, pas sur une station
            const st = l.stops.map(x => P.byId.get(x)).filter(Boolean), m1 = st[Math.floor(st.length / 2)], m0 = st[Math.floor(st.length / 2) - 1], all = stopsOf(P, l);
            const mid = m0 && m1 ? {lat: (m0.lat + m1.lat) / 2, lon: (m0.lon + m1.lon) / 2} : m1 || P.stations.find(s => s.lines.includes(l.id));
            out.push({line: lineLabel(l), where: P.n, mode: modeLabel(l.mode), opened: l.opened || null, closed: l.closed || null, state: l.fut ? stateLabel(l) : l.state === 'open' || !l.state ? T('Ouverte') : T('Fermée'), stations: all.length || P.stations.filter(s => s.lines.includes(l.id)).length,
                lat: mid?.lat ?? null, lon: mid?.lon ?? null, wd: wdUrl(l.wd), osm: osmUrl(l.osm), _p: P.id, _id: l.id, _c: l.colour});
        }
        return out;
    }
    async function oldRows() {
        const out = [];
        for (const P of await loadAll()) {
            P.systems.forEach(s => out.push({name: s.name, where: s.place || P.n, what: T('Réseau de tram (Wikidata)'), from: s.opened || null, to: s.closed || null, km: null, lat: s.lat ?? null, lon: s.lon ?? null, wd: wdUrl(s.id), osm: '', _p: P.id, _sys: s.id}));
            P.old.forEach(o => out.push({name: o.name || T('Ancienne voie de tram'), where: P.n, what: T('Ancienne voie de tram (OpenStreetMap)'), from: o.from || null, to: o.to || null, km: o.km ?? null, lat: o.lat, lon: o.lon, wd: '', osm: osmUrl(o.osm?.[0]), _p: P.id}));
        }
        return out;
    }

    /* ─────────── la fiche d'une station ─────────── */
    const chip = l => `<span class="mtr-line"${l.colour ? ` style="--mtr-c:${l.colour}"` : ''}><i aria-hidden="true"></i>${esc(lineLabel(l))}</span>`;
    function stationHtml(P, s) {
        const ls = s.lines.map(x => P.byLine.get(x)).filter(Boolean), img = s.img && P.images[s.img];
        const open = s.fut ? T('Pas encore ouverte') : s.opened ? T('Ouverte en {y}', {y: String(s.opened)}) : s.openedLine ? T('Date d’ouverture inconnue ; sa ligne a ouvert en {y}', {y: String(s.openedLine)}) : T('Date d’ouverture inconnue');
        const close = s.fut ? `🚧 ${futText(s)}` : s.state === 'closed' ? (s.closed ? T('Fermée en {y}', {y: String(s.closed)}) : T('Fermée (date inconnue)')) : '';
        const src = [link(osmUrl(s.osm), 'OpenStreetMap'), link(wdUrl(s.wd), 'Wikidata')].filter(Boolean).join(' ');
        return `<div class="mtr-card" data-mtr-card="${esc(s.id)}">`
            + (img ? `<figure class="mtr-fig"><img src="${esc(img.d)}" alt="${esc(s.name)}" loading="lazy"><figcaption>${esc(T('Photo : {a}', {a: img.a || T('auteur inconnu')}))} — ${img.lu ? link(img.lu, img.l) : esc(img.l)} ${link(img.u, 'Wikimedia Commons')}</figcaption></figure>` : '')
            + `<dl class="mtr-dl"><div><dt>${esc(T('Sorte'))}</dt><dd>${esc(kindLabel(s.kind))} · ${esc(P.n)}</dd></div>`
            + `<div><dt>${esc(T('Ouverture'))}</dt><dd>${esc(open)}</dd></div>${close ? `<div><dt>${esc(s.fut ? T('État') : T('Fermeture'))}</dt><dd>${esc(close)}</dd></div>` : ''}`
            + (ls.length ? `<div><dt>${esc(T('Lignes', {ctx: 'lines'}))}</dt><dd class="mtr-lines">${ls.map(chip).join(' ')}</dd></div>` : '')
            + (s.entrances ? `<div><dt>${esc(T('Sorties'))}</dt><dd>${esc(nf(s.entrances))}</dd></div>` : '')
            + `<div><dt>${esc(T('Position'))}</dt><dd>${esc(`${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`)}</dd></div></dl>`
            + `<p class="mtr-src"><small>${esc(T('Sources :'))} ${src || '—'}<br><span class="muted">${esc(P.licence)}</span></small></p>`
            + (P.kind === 'ville' && ls.length ? `<p class="mtr-net-row">${netBtn(P.id, {station: s.id})}</p>` + planCta(P, ls.map(l => l.id), ls.length > 1) : '')
            + '</div>';
    }
    async function stationCard(packId, sid) {
        const P = await load(packId), s = P.byId.get(sid); if (!s || !ext.openDialog) return null;
        return ext.openDialog({eyebrow: `🚇 ${T('STATION')}`, title: s.name, submitLabel: T('Fermer'), body: stationHtml(P, s), onSubmit: () => true, onOpen: d => d.classList.add('mtr-card-dlg')});
    }
    /** 📊 le cadre « En faire un diagramme » : dit clairement qu'un nouveau diagramme est créé dans l'onglet Diagrammes */
    const planCta = (P, ids, many) => `<div class="mtr-cta"><div class="mtr-cta-txt"><b>📊 ${esc(T('En faire un diagramme'))}</b><br><small>${esc(many ? T('Crée un nouveau diagramme « Plan de métro » dans l’onglet Diagrammes, avec ces lignes et leurs arrêts. Tu pourras ensuite tout modifier.') : T('Crée un nouveau diagramme « Plan de métro » dans l’onglet Diagrammes, avec cette ligne et ses arrêts. Tu pourras ensuite tout modifier.'))}</small></div>`
        + `<button type="button" class="button mtr-cta-btn" data-mtr-plan="${esc(P.id)}" data-mtr-lines="${esc(ids.join(','))}">📊 ${esc(T('Créer le diagramme'))} →</button></div>`;
    /** les chiffres d'une ligne : arrêts, longueur (arrêts dans l'ordre), terminus, ouvertures par année, correspondances */
    function lineFacts(P, l, st) {
        const ordered = l.stops.length > 1;
        let len = 0; if (ordered) for (let i = 1; i < st.length; i++) len += km(st[i - 1].lat, st[i - 1].lon, st[i].lat, st[i].lon);
        const years = new Map(); st.forEach(s => { const y = effOpen(s); if (y) years.set(y, (years.get(y) || 0) + 1); });
        const conn = new Map(); st.forEach(s => s.lines.forEach(x => { if (x !== l.id && P.byLine.has(x)) conn.set(x, P.byLine.get(x)); }));
        return {len: ordered ? len : 0, ordered, years: [...years].sort((a, b) => a[0] - b[0]), conn: [...conn.values()], first: ordered ? st[0] : null, last: ordered ? st[st.length - 1] : null};
    }
    async function lineCard(packId, lid) {
        const P = await load(packId), l = P.byLine.get(lid); if (!l || !ext.openDialog) return null;
        const st = l.stops.length ? branchesOf(P, l)[0] || l.stops.map(x => P.byId.get(x)).filter(Boolean) : P.stations.filter(s => s.lines.includes(lid));
        const F = lineFacts(P, l, st), closed = l.state && l.state !== 'open' && !l.fut;
        // ⑂ les branches (ex. 13 : Saint-Denis et Les Courtilles) : chacune ses arrêts après la fourche, sous le tronc
        const main = new Set(st.map(s => s.id)), brs = branchesOf(P, l).slice(1).map(b => { const extra = b.filter(s => !main.has(s.id)); extra.forEach(s => main.add(s.id)); return {to: b[b.length - 1], extra}; }).filter(b => b.extra.length);
        const nAll = main.size, terms = [F.first, F.last, ...brs.map(b => b.to)].filter(Boolean).filter((s, i, a) => a.findIndex(x => x.id === s.id) === i);
        const tile = (v, k) => `<div class="mtr-tile"><b>${esc(v)}</b><small>${esc(k)}</small></div>`;
        const tiles = [tile(nf(nAll), T('arrêts', {ctx: 'metro'})), brs.length ? tile(nf(brs.length + 1), T('branches', {ctx: 'metro'})) : '',
            F.len ? tile(`≈ ${nf(F.len, 1)} km`, T('de long (d’arrêt en arrêt)')) : '',
            tile(l.opened ? String(l.opened) : '—', T('ouverture', {ctx: 'metro'})),
            closed ? tile(l.closed ? String(l.closed) : '?', T('fermeture', {ctx: 'metro'})) : '',
            F.conn.length ? tile(nf(F.conn.length), T('lignes en correspondance')) : ''].join('');
        const head = `<div class="mtr-head"${l.colour ? ` style="--mtr-c:${l.colour}"` : ''}><span class="mtr-head-band" aria-hidden="true"></span>`
            + `<div class="mtr-head-txt"><span class="mtr-badge">${esc(modeLabel(l.mode))}</span> <span class="mtr-badge">📍 ${esc(P.n)}</span> ${l.network && fold(l.network) !== fold(P.n) ? `<span class="mtr-badge">🏢 ${esc(l.network)}</span> ` : ''}<span class="mtr-badge ${l.fut ? 'is-fut' : closed ? 'is-closed' : 'is-open'}">${esc(l.fut ? `🚧 ${futText(l)}` : closed ? T('Fermée') : T('Ouverte'))}</span>`
            + (brs.length ? `<p class="mtr-term">${esc(T('Terminus : {t}', {t: terms.map(s => s.name).join(' · ')}))}</p>` : F.first && F.last ? `<p class="mtr-term">${esc(F.first.name)} <span aria-hidden="true">⇄</span><span class="mtr-sr">${esc(T('jusqu’à', {ctx: 'metro'}))}</span> ${esc(F.last.name)}</p>` : '') + `</div></div>`;
        const hist = F.years.length > 1 ? `<h4 class="mtr-h">📅 ${esc(T('Comment la ligne a grandi'))}</h4><ul class="mtr-years">${F.years.map(([y, n]) => `<li><b>${esc(String(y))}</b> · ${esc(n > 1 ? T('{n} arrêts ouverts', {n: nf(n)}) : T('1 arrêt ouvert'))}</li>`).join('')}</ul>` : '';
        const conn = F.conn.length ? `<h4 class="mtr-h">🔀 ${esc(T('Correspondances', {ctx: 'metro'}))}</h4><p class="mtr-lines">${F.conn.map(chip).join(' ')}</p>` : '';
        const stops = `<h4 class="mtr-h">🚏 ${esc(F.ordered ? T('Les arrêts, dans l’ordre') : T('Les arrêts'))}</h4><ol class="mtr-route${F.ordered ? '' : ' is-loose'}"${l.colour ? ` style="--mtr-c:${l.colour}"` : ''}>${st.map((s, i) => {
            const other = s.lines.filter(x => x !== l.id).map(x => P.byLine.get(x)).filter(Boolean);
            const term = F.ordered && (i === 0 || i === st.length - 1);
            return `<li class="${term ? 'is-term' : ''}"><button type="button" class="btn-link mtr-stop" data-mtr-station="${esc(P.id)}|${esc(s.id)}">${esc(s.name)}</button>`
                + `${effOpen(s) ? ` <small class="muted">${esc(String(effOpen(s)))}</small>` : ''}${s.state === 'closed' ? ` <small class="mtr-badge is-closed">${esc(T('Fermée'))}</small>` : ''}`
                + (other.length ? `<span class="mtr-stop-conn">${other.map(o => `<span class="mtr-line mtr-line-s"${o.colour ? ` style="--mtr-c:${o.colour}"` : ''} title="${esc(lineLabel(o))}"><i aria-hidden="true"></i>${esc(o.ref || lineLabel(o))}</span>`).join('')}</span>` : '') + `</li>`; }).join('')}</ol>`
            + brs.map(b => `<h5 class="mtr-h mtr-branch-h">⑂ ${esc(T('Branche vers {t}', {t: b.to.name}))}</h5><ol class="mtr-route"${l.colour ? ` style="--mtr-c:${l.colour}"` : ''}>${b.extra.map((s, i) => `<li class="${i === b.extra.length - 1 ? 'is-term' : ''}"><button type="button" class="btn-link mtr-stop" data-mtr-station="${esc(P.id)}|${esc(s.id)}">${esc(s.name)}</button></li>`).join('')}</ol>`).join('');
        const body = `<div class="mtr-card mtr-linecard">${head}<div class="mtr-tiles">${tiles}</div>`
            + (P.kind === 'ville' ? `<p class="mtr-net-row">${netBtn(P.id, {line: l.id})}</p>` : '')
            + (P.kind === 'ville' && st.length > 1 ? planCta(P, [l.id], false) : '')
            + hist + conn + stops
            + `<p class="mtr-src"><small>${esc(T('Sources :'))} ${[link(osmUrl(l.osm), 'OpenStreetMap'), link(wdUrl(l.wd), 'Wikidata')].filter(Boolean).join(' ') || '—'}${P.licence ? `<br><span class="muted">${esc(P.licence)}</span>` : ''}</small></p></div>`;
        return ext.openDialog({eyebrow: `🚇 ${T('LIGNE')}`, title: lineLabel(l), submitLabel: T('Fermer'), body, onSubmit: () => true, onOpen: d => d.classList.add('mtr-card-dlg')});
    }

    /* ─────────── 📍 près de chez l'ancêtre, à son époque (seulement ce qui était déjà ouvert) ─────────── */
    const RAD = {metro: 2, lrt: 2, tram: 2, trolley: 2, funi: 2, gare: 8, halte: 5};
    /** les stations, gares et tramways autour d'un point pendant [from, to] : ouverts avant « to », pas fermés avant « from » */
    function nearPlace(list, lat, lon, from, to, {max = 6} = {}) {
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(to)) return [];
        const hits = [];
        for (const P of list) {
            for (const s of P.stations) {
                const o = effOpen(s); if (!o || o > to || s.fut) continue; // seulement si elle était déjà ouverte (date connue) ; jamais une station future
                if (s.state === 'closed' && (!s.closed || s.closed < from)) continue;
                const d = km(lat, lon, s.lat, s.lon); if (d > (RAD[s.kind] || 3)) continue;
                hits.push({type: 'station', P, s, d, y: o, name: s.name});
            }
            for (const t of P.systems) { if (!Number.isFinite(t.lat) || !t.opened || t.opened > to || (t.closed && t.closed < from)) continue; const d = km(lat, lon, t.lat, t.lon); if (d > 10) continue; hits.push({type: 'system', P, t, d, y: t.opened, name: t.name}); }
            for (const o of P.old) { if (!o.from || o.from > to || (o.to && o.to < from)) continue; const d = km(lat, lon, o.lat, o.lon); if (d > 3) continue; hits.push({type: 'old', P, o, d, y: o.from, name: o.name || T('Ancienne voie de tram')}); }
        }
        const seen = new Set();
        return hits.sort((a, b) => a.d - b.d).filter(h => { const k = fold(h.name) + '|' + (h.s?.kind || h.type); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, max);
    }
    const yOf = v => { const m = String(v ?? '').match(/^(-?\d{3,4})/); return m ? Number(m[1]) : null; };
    /** L : la vie (lot_o_life : naissance, décès, lieux) → [{place, hits}] */
    async function nearLife(L) {
        const by = yOf(L?.birth); if (!by) return [];
        const dy = yOf(L?.death) || by + 80, list = await loadAll(); if (!list.length) return [];
        const places = [L.bplace, L.dplace].filter(p => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)));
        const seen = new Set(), out = [];
        places.forEach(p => { const k = `${p.lat},${p.lon}`; if (seen.has(k)) return; seen.add(k); const hits = nearPlace(list, Number(p.lat), Number(p.lon), by, dy); if (hits.length) out.push({place: p, hits}); });
        return out;
    }
    const hitHtml = h => {
        const dist = T('à {k} km', {k: nf(h.d, 1)});
        if (h.type === 'station') { const s = h.s; return `<button type="button" class="btn-link" data-mtr-station="${esc(h.P.id)}|${esc(s.id)}">${esc(kindLabel(s.kind))} ${esc(s.name)}</button> <small class="muted">(${esc(s.opened ? T('ouverte en {y}', {y: String(s.opened)}) : T('sa ligne a ouvert en {y}', {y: String(s.openedLine)}))}, ${esc(dist)})</small> ${link(osmUrl(s.osm) || wdUrl(s.wd), s.osm ? 'OpenStreetMap' : 'Wikidata')}`; }
        if (h.type === 'system') return `🚋 ${esc(h.t.name)} <small class="muted">(${esc(h.t.closed ? `${h.t.opened}–${h.t.closed}` : T('depuis {y}', {y: String(h.t.opened)}))}, ${esc(dist)})</small> ${link(wdUrl(h.t.id), 'Wikidata')}`;
        return `🚋 ${esc(h.name)} <small class="muted">(${esc(h.o.to ? `${h.o.from}–${h.o.to}` : T('depuis {y}', {y: String(h.o.from)}))}, ${esc(dist)})</small> ${link(osmUrl(h.o.osm?.[0]), 'OpenStreetMap')}`;
    };
    function nearDialog(L, res) {
        if (!ext.openDialog) return;
        const body = `<p class="ui-hint">${esc(T('Les gares, stations et tramways à côté de ses lieux, déjà ouverts pendant sa vie ({a}–{b}). Calculé sur l’ordinateur, avec les réseaux téléchargés.', {a: yOf(L.birth), b: yOf(L.death) || '…'}))}</p>`
            + res.map(r => `<h4>📍 ${esc(r.place.name)}</h4><ul class="mtr-near">${r.hits.map(h => `<li>${hitHtml(h)}</li>`).join('')}</ul>`).join('')
            + `<p class="muted"><small>${esc(T('Sources : OpenStreetMap (ODbL, © les contributeurs d’OpenStreetMap), Wikidata (CC0).'))}</small></p>`;
        ext.openDialog({eyebrow: `🚇 ${T('PRÈS DE CHEZ LUI')}`, title: L.name || T('Gares et arrêts'), submitLabel: T('Fermer'), body, onSubmit: () => true});
    }
    async function decoratePerson() {
        const page = root.document?.querySelector('#workspace .person-page'); if (!page) return;
        const wh = page.querySelector('[data-world-host]'), wl = wh?.querySelector('.h-world-lead'); if (!wl || wh.querySelector('[data-mtr-line]')) return;
        if (!installed.size) { await refresh(); if (!installed.size) return; }
        const L = await ext.lotOVie?.life?.(Number(wh.dataset.worldHost)); if (!L?.ok || !wh.isConnected || wh.querySelector('[data-mtr-line]')) return;
        const res = await nearLife(L); if (!res.length || !wh.isConnected || wh.querySelector('[data-mtr-line]')) return;
        const first = res[0].hits[0], n = res.reduce((a, r) => a + r.hits.length, 0);
        const html = `<p class="h-world-phrase mtr-near-line" data-mtr-line>🚇 ${esc(T('Pendant sa vie, près de {p} :', {p: res[0].place.name}))} ${hitHtml(first)}${n > 1 ? ` <button type="button" class="btn-link" data-mtr-near-all>${esc(T('Tout voir ({n})', {n}))}</button>` : ''}</p>`;
        wl.insertAdjacentHTML('afterend', html);
        wh.querySelector('[data-mtr-near-all]')?.addEventListener('click', () => nearDialog(L, res));
    }

    /* ─────────── 🚇 le plan de métro d'un vrai réseau (diagramme « metro ») ─────────── */
    /** spec du diagramme : une ligne par ligne choisie, ses arrêts dans l'ordre ; geo : les arrêts à leur vraie place (o.pos).
     *  ⑂ Chaque branche (br) aussi : la plus longue sous le nom de la ligne, puis chaque autre branche à partir de la fourche, sous
     *  « <numéro> → <terminus> » (même couleur) ; un tronçon déjà dessiné ne l'est jamais deux fois. 🚧 Une ligne future (fut) :
     *  « 🚧 <ligne> (<année prévue>) », dessinée en pointillé (FUT_MARK : marque lue par le dessin, wireDiagram) ; une station future :
     *  la note « 🚧 en travaux · ouverture prévue en … » (au survol), rond creux. */
    const FUT_MARK = '🚧';
    function metroSpec(P, lineIds, {geo = true, dates = true} = {}) {
        const ls = lineIds.map(id => P.byLine.get(id)).filter(l => l && l.stops.length > 1);
        const N = netOf(P), gk = s => (N.ofStation.get(s.id) || s).id;
        const names = new Map(), used = new Set();
        const label = (b, max = 60) => { b = String(b).slice(0, max); let x = b, i = 2; while (used.has(x)) x = `${b.slice(0, max - 5)} (${i++})`; used.add(x); return x; };
        const lines = [], rows = [];
        const futName = l => `${FUT_MARK} ${lineLabel(l).slice(0, 40)} (${l.opened ? String(l.opened) : l.state === 'construction' ? T('en travaux') : T('en projet')})`;
        ls.forEach(l => {
            const base = l.fut ? futName(l) : lineLabel(l).slice(0, 60);
            // les morceaux à dessiner : chaque branche, sans les tronçons déjà faits (une branche commence à sa fourche)
            const cl = cleaned(P, l).pieces, seqs = cl.length ? cl : [l.stops.map(x => P.byId.get(x)).filter(Boolean)], done = new Set(), seen = new Set(), pieces = [];
            seqs.forEach(b => { let cur = null;
                for (let i = 1; i < b.length; i++) { const a = gk(b[i - 1]), c = gk(b[i]), k = a < c ? `${a}|${c}` : `${c}|${a}`;
                    if (a === c) continue;
                    if (done.has(k)) { cur = null; continue; } done.add(k);
                    if (!cur) { cur = {st: [b[i - 1]]}; pieces.push(cur); } cur.st.push(b[i]); } });
            pieces.forEach((pc, k) => {
                // le terminus d'une branche : le bout qui n'était pas encore desservi (l'autre bout est la fourche)
                const end = !k ? null : !seen.has(gk(pc.st[0])) ? pc.st[0] : pc.st[pc.st.length - 1];
                const short = `${l.fut ? FUT_MARK + ' ' : ''}${String(l.ref || lineLabel(l)).slice(0, 20)}`, nm = label(!k ? base : `${short} → ${end.name.slice(0, 34)}`);
                pc.st.forEach(s => seen.add(gk(s)));
                lines.push({name: nm, ...(l.colour ? {color: l.colour} : {}), ...(l.fut ? {fut: l.state} : {})});
                pc.st.forEach(s => { const stop = s.name.slice(0, 80); names.set(stop, s); if (rows.length < 2000) rows.push({line: nm, stop, date: dates && effOpen(s) ? String(effOpen(s)) : '', ...(s.fut ? {note: `${FUT_MARK} ${futText({...s, opened: effOpen(s)})}`} : {})}); });
            });
        });
        const o = {title: T('{v} : le réseau', {v: P.n}), pos: {}, labels: 'tilt', dates: !!dates, source: T('Source : OpenStreetMap (© les contributeurs d’OpenStreetMap, ODbL) ; Wikidata (CC0)')};
        if (geo && names.size > 1) {
            const pts = [...names.values()], lat0 = pts.reduce((a, s) => a + s.lat, 0) / pts.length, lon0 = pts.reduce((a, s) => a + s.lon, 0) / pts.length, c = Math.cos(lat0 * Math.PI / 180);
            const xs = pts.map(s => (s.lon - lon0) * c), ys = pts.map(s => -(s.lat - lat0)), span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
            const S = Math.max(600, 110 * Math.sqrt(pts.length)) / span;
            names.forEach((s, n) => { o.pos[n] = [Math.round((s.lon - lon0) * c * S), Math.round(-(s.lat - lat0) * S)]; });
        }
        return {kind: 'metro', o, lines, rows};
    }
    /** 🚧 le plan de métro dessiné : les lignes marquées « 🚧 » en pointillé, leurs arrêts qui ne sont que futurs en rond creux (le
     *  dessin lui-même est dans heritage-diagram-logigramme.js : on ne fait qu'ajouter le pointillé à ce qu'il rend) */
    function futDash(out, spec) {
        if (!out || typeof out.svg !== 'string' || !out.svg.includes(FUT_MARK)) return out;
        const fut = new Set(), now = new Set();
        // une station seulement future : sa note « 🚧 en travaux · ouverture prévue en … » (une station ouverte où passera une ligne future reste pleine)
        (Array.isArray(spec?.rows) ? spec.rows : []).forEach(r => { if (!r || !r.stop) return; (String(r.note || '').trim().startsWith(FUT_MARK) ? fut : now).add(String(r.stop).replace(/\s+/g, ' ').trim()); });
        const unesc = x => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
        // le pointillé suit l'épaisseur du trait (bouts arrondis : le vide paraît plus court de l'épaisseur)
        const dash = attrs => { const w = Number((attrs.match(/stroke-width="([\d.]+)"/) || [])[1]) || 7; return `stroke-dasharray="${Math.round(w * 1.6 * 10) / 10} ${Math.round(w * 2.2 * 10) / 10}"`; };
        let svg = out.svg.replace(/(<g data-lg-line="\d+"><title>)([^<]*)(<\/title><path )([^>]*>)/g, (m, a, t, b, rest) => (unesc(t).trim().startsWith(FUT_MARK) && !/stroke-dasharray/.test(rest) ? `${a}${t}${b}${dash(rest)} class="mtr-dg-fut" ${rest}` : m));
        svg = svg.replace(/(<line [^>]*?)(\/>)(?=<text[^>]*>🚧)/g, (m, a, b) => (/stroke-dasharray/.test(a) ? m : `${a} ${dash(a)}${b}`));
        svg = svg.replace(/(<g data-lg-node=")([^"]*)("[^>]*>(?:<title>[^<]*<\/title>)?<(?:circle|rect) )(?![^>]*stroke-dasharray)/g, (m, a, n, b) => { const k = unesc(n); return fut.has(k) && !now.has(k) ? `${a}${n}${b}stroke-dasharray="3 3" ` : m; });
        return {...out, svg};
    }
    /** « 🚇 Un vrai réseau… » : la ville (parmi celles installées), les lignes, à leur vraie place ou non → la spec (ou une erreur si rien) */
    async function pickNetwork(spec = {}) {
        await index(); await refresh();
        const villes = installedList().filter(isVille);
        if (!ext.openDialog) throw new Error(T('La fenêtre ne peut pas s’ouvrir.'));
        if (!villes.length) {
            const some = (idx?.villes || []).filter(e => e.c === 'FR').slice(0, 6).concat((idx?.villes || []).filter(e => e.c !== 'FR').slice(0, 3));
            ext.openDialog({eyebrow: `🚇 ${T('UN VRAI RÉSEAU')}`, title: T('Aucune ville téléchargée'), submitLabel: T('Fermer'), onSubmit: () => true,
                body: `<p class="ui-hint">${esc(T('Pour dessiner un vrai réseau, télécharge d’abord le métro ou le tram d’une ville (une fois, puis sans Internet).'))}</p>${kiosk() ? `<p class="muted">${esc(T('Mode consultation : rien ne se télécharge.'))}</p>` : `<ul class="mtr-cat-list">${some.map(e => `<li class="mtr-cat-row"><span class="mtr-cat-name"><b>${esc(cityName(e))}</b></span><span class="mtr-cat-act">${offerHtml(e.pack)}</span></li>`).join('')}</ul><p><button type="button" class="btn-link" data-mtr-catalog>${esc(T('Toutes les villes…'))}</button></p>`}`});
            throw new Error(T('Aucune ville téléchargée : télécharge d’abord un réseau (🧰 Données → 🚇 Stations de métro, arrêts de tram et gares).'));
        }
        return new Promise((resolve, reject) => {
            let done = false;
            // ⑂ le nombre d'arrêts : toutes les branches ; 🚧 les lignes futures à part, cachées tant que « Lignes et stations futures » n'est pas coché
            const nStops = (P, l) => stopsOf(P, l).length || l.stops.length;
            const row = (P, l, nm, on) => `<label class="mtr-pick-row"><input type="checkbox" name="${nm}" value="${esc(l.id)}"${on ? ' checked' : ''}> ${chip(l)} <small class="muted">${esc(T('{n} arrêts', {n: nStops(P, l)}))}${l.br.length > 1 ? ` · ⑂ ${esc(T('{n} branches', {n: l.br.length}))}` : ''}${l.fut ? ` · 🚧 ${esc(futText(l))}` : ''}</small></label>`;
            const lineBoxes = P => { const grp = new Map(); P.lines.filter(l => l.stops.length > 1 && !l.fut).forEach(l => { const m = modeLabel(l.mode); if (!grp.has(m)) grp.set(m, []); grp.get(m).push(l); });
                const fl = P.lines.filter(l => l.stops.length > 1 && l.fut).sort((a, b) => natCmp(a.ref || a.name, b.ref || b.name));
                let k = 0; const m0 = [...grp.keys()][0]; return ([...grp.entries()].map(([m, ls]) => `<fieldset class="mtr-pick-grp"><legend>${esc(m)}</legend>${ls.map(l => row(P, l, 'ln', m === m0 && k++ < 4)).join('')}</fieldset>`).join('') || `<p class="muted">${esc(T('Pas de ligne dans ce pack.'))}</p>`)
                    + (fl.length ? `<label class="mtr-pick-row mtr-pick-futon"><input type="checkbox" name="fut" data-mtr-pick-fut> 🚧 ${esc(T('Lignes et stations futures'))} <small class="muted">${esc(T('(en pointillé)'))}</small></label>
                        <fieldset class="mtr-pick-grp is-fut" data-mtr-pick-futset hidden><legend>🚧 ${esc(T('En projet / en travaux'))}</legend>${fl.map(l => row(P, l, 'lnf', true)).join('')}</fieldset>` : ''); };
            ext.openDialog({eyebrow: `🚇 ${T('UN VRAI RÉSEAU')}`, title: T('Dessiner un vrai réseau'), submitLabel: T('Prendre ce réseau'),
                body: `<label>${esc(T('Ville'))} <select name="pk" data-mtr-pick-city>${villes.map(id => `<option value="${esc(id)}">${esc(nameOfPack(id))}</option>`).join('')}</select></label>
                    <div data-mtr-pick-lines class="mtr-pick-lines">${window.LCNDA_UI.spinner(T('Chargement…'))}</div>
                    <label class="mtr-pick-row"><input type="checkbox" name="geo" checked> ${esc(T('Placer les arrêts comme sur la carte (sinon : en plan simplifié)'))}</label>
                    <label class="mtr-pick-row"><input type="checkbox" name="dates" checked> ${esc(T('Écrire l’année d’ouverture de chaque arrêt'))}</label>
                    <p class="muted"><small>${esc(T('Tout reste modifiable ensuite (onglet Données). Sources : OpenStreetMap (ODbL), Wikidata (CC0).'))}</small></p>`,
                onOpen: d => { const sel = d.querySelector('[data-mtr-pick-city]'), host = d.querySelector('[data-mtr-pick-lines]');
                    const paint = () => load(sel.value).then(P => { host.innerHTML = lineBoxes(P); }).catch(e => { host.innerHTML = `<p class="error">${esc(e.message)}</p>`; });
                    host.addEventListener('change', e => { if (e.target.matches?.('[data-mtr-pick-fut]')) { const f = host.querySelector('[data-mtr-pick-futset]'); if (f) f.hidden = !e.target.checked; } });
                    sel.addEventListener('change', paint); paint(); d.addEventListener('close', () => { if (!done) reject(new Error(T('Rien n’a été pris.'))); }); },
                onSubmit: async form => { const P = await load(form.querySelector('[name=pk]').value), futOn = !!form.querySelector('[data-mtr-pick-fut]')?.checked;
                    const ids = [...form.querySelectorAll('input[name=ln]:checked')].map(i => i.value).concat(futOn ? [...form.querySelectorAll('input[name=lnf]:checked')].map(i => i.value) : []);
                    if (!ids.length) throw new Error(T('Coche au moins une ligne.'));
                    const s = metroSpec(P, ids, {geo: form.querySelector('[name=geo]').checked, dates: form.querySelector('[name=dates]').checked});
                    done = true; resolve({...spec, ...s, o: {...(spec.o?.palette ? {palette: spec.o.palette} : {}), ...s.o}}); return true; }});
        });
    }
    /** ajoute « 🚇 Un vrai réseau… » aux points de départ du plan de métro (heritage-diagram-logigramme.js) */
    function wireDiagram() {
        const K = ext.diagramRender?.KINDS, k = K?.metro; if (!k) return false;
        if (k.app?._mtr) return true;
        // 🚧 le pointillé des lignes futures : ajouté à ce que rend le plan de métro (le dessin reste celui des diagrammes)
        if (typeof k.render === 'function' && !k.render._mtr) { const r0 = k.render; k.render = Object.assign((spec, ...a) => futDash(r0(spec, ...a), spec), {_mtr: true}); }
        const old = k.app, label = () => T('🚇 Un vrai réseau (métro, tram) d’une ville téléchargée…');
        k.app = {_mtr: true, title: old?.title || '📋 Modèles prêts', hint: old?.hint || '', done: T('Réseau pris : tout reste modifiable.'),
            get sources() { return [['net:real', label()], ...((old?.sources) || [])]; },
            fill: (spec, key) => (key === 'net:real' ? pickNetwork(spec) : old.fill(spec, key))};
        return true;
    }
    async function openPlan(packId, ids) {
        const P = await load(packId), spec = metroSpec(P, ids);
        root.document?.querySelectorAll('dialog.mtr-card-dlg[open]').forEach(d => d.close());
        if (ext.openDiagramEditor) ext.openDiagramEditor(null, {spec}); else A().toast?.(T('Les diagrammes ne sont pas chargés.'), 'error');
    }

    /* ─────────── 🗺 le plan du réseau d'une ville (sur la carte : les lignes à leur couleur, les stations, les sorties) ─────────── */
    // comme le plan du « jeu de piste » de Paris : chaque ligne d'un trait de sa couleur, les stations en ronds blancs cerclés de noir,
    // les correspondances plus grosses ; tracé « d'une station à l'autre » (comme JPGR) ou « le long des voies » (le tracé OSM du pack).
    const PLAN_KEY = 'lcnda-metros-plan';
    const planPrefs = () => { let v = {}; try { v = JSON.parse(localStorage.getItem(PLAN_KEY) || '{}') || {}; } catch (_) {}
        const pct = (x, d) => (Number.isFinite(Number(x)) ? Math.max(0, Math.min(100, Math.round(Number(x)))) : d);
        return {trace: v.trace === 'geo' ? 'geo' : 'stops', bg: pct(v.bg, 100), ln: pct(v.ln, 100), st: v.st !== false, ghost: v.ghost === true, exits: v.exits !== false,
            fut: v.fut === true, fdash: DASHES[v.fdash] ? v.fdash : 'long', fop: Math.max(20, pct(v.fop, 70))}; };
    // 🚧 le pointillé des lignes futures (réglable) ; les groupes de lignes du plan (chacun se montre ou se cache d'un clic)
    const DASHES = {long: '10 7', short: '4 4', dots: '1 6'};
    const GROUPS = [['metro', 'Métro'], ['tram', 'Tram'], ['train', 'Trains de banlieue / RER'], ['fut', 'En projet / en travaux']];
    const groupOf = l => (l.fut ? 'fut' : l.mode === 'train' ? 'train' : ['tram', 'trolleybus', 'funicular'].includes(l.mode) ? 'tram' : 'metro');
    const savePlanPrefs = p => { try { localStorage.setItem(PLAN_KEY, JSON.stringify(p)); } catch (_) {} };
    const MODE_RANK = {subway: 0, light_rail: 1, monorail: 2, train: 3, tram: 4, funicular: 5, trolleybus: 6};
    const WIDTH = {subway: 5, light_rail: 5, monorail: 4, train: 4, tram: 4, funicular: 3, trolleybus: 3};
    const inkOf = hex => { if (!HEX.test(hex || '')) return '#fff'; const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#111' : '#fff'; };
    const colOf = l => l?.colour || '#5a7fb8';
    const refOf = l => String(l.ref || l.name || l.id).slice(0, 6);
    const natCmp = (a, b) => String(a).localeCompare(String(b), 'fr', {numeric: true});
    /** le réseau d'un pack : les stations regroupées (même nom, à moins de 350 m : quais, métro et tram, grande gare) et les lignes rangées */
    const NETS = new WeakMap();
    function netOf(P) {
        if (NETS.has(P)) return NETS.get(P);
        const groups = [], byName = new Map(), ofStation = new Map();
        P.stations.forEach(s => { const k = fold(s.name); let list = byName.get(k); if (!list) byName.set(k, list = []);
            let g = list.find(x => km(x.lat0, x.lon0, s.lat, s.lon) < 0.35);
            if (!g) { g = {id: s.id, name: s.name, members: [], lines: new Set(), lat0: s.lat, lon0: s.lon}; list.push(g); groups.push(g); }
            g.members.push(s); s.lines.forEach(x => g.lines.add(x)); ofStation.set(s.id, g); });
        groups.forEach(g => { const m = g.members.filter(s => s.lines.length).length ? g.members.filter(s => s.lines.length) : g.members;
            g.lat = m.reduce((a, s) => a + s.lat, 0) / m.length; g.lon = m.reduce((a, s) => a + s.lon, 0) / m.length;
            g.closed = g.members.every(s => s.state === 'closed'); g.fut = g.members.every(s => s.fut);
            g.nNow = [...g.lines].filter(x => !P.byLine.get(x)?.fut).length; const oy = g.members.map(s => s.opened).filter(Number.isFinite); g.opened = oy.length ? Math.min(...oy) : null; g.state = g.members.find(s => s.fut)?.state || '';
            g.exits = g.members.flatMap(s => P.exits.get(s.id) || []); });
        const lines = P.lines.filter(l => l.stops.length > 1 || l.geo.length).sort((a, b) => (a.fut - b.fut) || ((MODE_RANK[a.mode] ?? 9) - (MODE_RANK[b.mode] ?? 9)) || natCmp(a.ref || a.name, b.ref || b.name));
        const n = {groups, byId: new Map(groups.map(g => [g.id, g])), ofStation, lines};
        NETS.set(P, n); return n;
    }
    /** les morceaux de trait d'une ligne : le long des voies (si le pack a son tracé) ou d'une station à l'autre */
    function pathsOf(P, l, trace) {
        if ((trace === 'geo' || l.stops.length < 2) && l.geo.length) return l.geo; // (une ligne future sans deux stations connues : sa voie)
        return stopPaths(P, l);
    }
    /** ⟋ d'une station à l'autre : chaque branche de la ligne (l.br ; sinon ses arrêts) remise en ordre (cleanSeq), puis les tronçons
     *  communs dessinés une seule fois : une polyligne par morceau, jamais un trait du dernier arrêt au premier (sauf vraie boucle) */
    const STOPS = new WeakMap();
    function branchesOf(P, l) {
        return cleaned(P, l).lists;
    }
    function cleaned(P, l) {
        const N = netOf(P); let c = STOPS.get(l); if (c && c.P === P) return c;
        const seqs = (l.br.length ? l.br : [l.stops]).map(b => b.map(x => P.byId.get(x)).filter(Boolean));
        const per = seqs.map(sq => cleanSeq(sq, s => N.ofStation.get(s.id) || s, l.loop));
        STOPS.set(l, c = {P, pieces: per.flat().filter(b => b.length > 1), lists: per.map(ps => ps.flat()).filter(b => b.length > 1)}); return c;
    }
    function stopsOf(P, l) { const seen = new Set(), out = []; branchesOf(P, l).forEach(b => b.forEach(s => { if (!seen.has(s.id)) { seen.add(s.id); out.push(s); } })); return out.length ? out : l.stops.map(x => P.byId.get(x)).filter(Boolean); }
    function stopPaths(P, l) {
        const N = netOf(P), gk = s => (N.ofStation.get(s.id) || s).id, done = new Set(), out = [];
        cleaned(P, l).pieces.forEach(b => { let cur = null;
            for (let i = 1; i < b.length; i++) { const a = gk(b[i - 1]), c = gk(b[i]), k = a < c ? `${a}|${c}` : `${c}|${a}`;
                if (done.has(k)) { cur = null; continue; } done.add(k);
                if (!cur) { cur = [[b[i - 1].lat, b[i - 1].lon]]; out.push(cur); } cur.push([b[i].lat, b[i].lon]); } });
        return out;
    }
    /** une suite d'arrêts remise d'aplomb (vieux packs compris) : arrêts répétés (quais d'une même station, une station revue plus loin :
     *  on garde la place qui fait le moins de détour), le retour au premier arrêt seulement pour une vraie boucle (loop, ou un dernier saut
     *  ordinaire), puis coupée là où un saut est bien plus long que d'habitude (> 6 × la médiane, au moins 3 km) : renvoie des morceaux */
    function cleanSeq(sq, grp, loop = false) {
        const d = (a, b) => km(a.lat, a.lon, b.lat, b.lon), med = xs => { const b = xs.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
        let a = sq.filter((s, i) => i === 0 || grp(s) !== grp(sq[i - 1]));
        let closed = false;
        if (a.length > 3 && grp(a[0]) === grp(a[a.length - 1])) { const ds = []; for (let i = 1; i < a.length - 1; i++) ds.push(d(a[i - 1], a[i])); closed = loop || d(a[a.length - 2], a[0]) <= Math.max(3 * med(ds), 0.3); a = a.slice(0, -1); }
        const occ = new Map(); a.forEach((s, i) => { const g = grp(s); if (!occ.has(g)) occ.set(g, []); occ.get(g).push(i); });
        const drop = new Set();
        occ.forEach(is => { if (is.length < 2) return; const cost = i => { const p = a[i - 1], n = a[i + 1], x = a[i]; return p && n ? d(p, x) + d(x, n) - d(p, n) : p ? d(p, x) : n ? d(x, n) : 0; };
            const keep = is.reduce((m, i) => (cost(i) < cost(m) ? i : m), is[0]); is.forEach(i => { if (i !== keep) drop.add(i); }); });
        a = a.filter((_, i) => !drop.has(i)); a = a.filter((s, i) => i === 0 || grp(s) !== grp(a[i - 1]));
        if (closed && a.length > 2) a.push(a[0]);
        const ds = []; for (let i = 1; i < a.length; i++) ds.push(d(a[i - 1], a[i]));
        const lim = Math.max(3, 6 * med(ds)), out = [a.slice(0, 1)];
        for (let i = 1; i < a.length; i++) { if (ds[i - 1] > lim) out.push([a[i]]); else out[out.length - 1].push(a[i]); }
        return out.filter(p => p.length > 1);
    }
    const lenOf = pieces => pieces.reduce((a, p) => { for (let i = 1; i < p.length; i++) a += km(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); return a; }, 0);
    /** l'année depuis laquelle une ligne passe à cette station (la plus tardive de la station et de la ligne, quand on la sait) */
    const servedSince = (g, l) => { const ys = g.members.filter(s => s.lines.includes(l.id)).map(s => s.opened).filter(Number.isFinite); const a = ys.length ? Math.min(...ys) : null, b = Number.isFinite(l.opened) ? l.opened : null; return a && b ? Math.max(a, b) : a || b || null; };
    // la taille des ronds suit le zoom (de loin : petits, pour voir les lignes ; de près : comme sur un plan)
    const sizeK = z => (z < 12 ? 0.5 : z < 13.5 ? 0.7 : z < 15 ? 0.85 : 1);
    const stationPt = (g, sel, k = 1) => (g.fut ? {lat: g.lat, lon: g.lon, label: `🚧 ${g.name} — ${futText(g)}`, color: 'rgba(255,255,255,.35)', stroke: sel ? '#055dff' : '#555', sw: sel ? 4 : 1.8, dash: true, r: Math.round((5.5 * k + (sel ? 2 : 0)) * 10) / 10, key: `mtr-g|${g.id}`, cls: 'mtr-pt mtr-fut'}
        : {lat: g.lat, lon: g.lon, label: g.name, color: '#fff', stroke: sel ? '#055dff' : '#111', sw: sel ? 4 : k < 0.6 ? 1.5 : 2, r: Math.round(((g.nNow ?? g.lines.size) > 1 ? 7 : 4.5) * k * 10 + (sel ? 20 : 0)) / 10, key: `mtr-g|${g.id}`, cls: 'mtr-pt'});
    /** le trait d'une ligne sur la carte : sa couleur ; une ligne future en pointillé (style et opacité du plan), son nom et son année au survol */
    const linePath = (l, coords, width, pr = planPrefs()) => ({coords, color: colOf(l), width, key: `mtr-l|${l.id}`, label: l.fut ? `🚧 ${lineLabel(l)} — ${futText(l)}` : lineLabel(l),
        ...(l.fut ? {dashed: DASHES[pr.fdash] || DASHES.long, opacity: pr.fop / 100, cls: 'mtr-fut-line'} : {})});
    const ghostPt = g => ({lat: g.lat, lon: g.lon, label: `👻 ${g.name}${g.members[0]?.closed ? ` (${T('fermée en {y}', {y: String(g.members[0].closed)})})` : ''}`, color: '#e4e4e4', stroke: '#777', sw: 1.5, dash: true, r: 4.5, key: `mtr-g|${g.id}`, cls: 'mtr-pt mtr-ghost'});
    const HOW = {stairs: ['🪜', 'escalier'], esc: ['↗', 'escalator'], lift: ['🛗', 'ascenseur']};
    const WHEEL = {y: ['♿', 'accessible en fauteuil'], l: ['♿', 'en partie accessible en fauteuil'], n: ['🚫', 'pas accessible en fauteuil']};
    const exitLabel = e => [e.ref ? T('Sortie {r}', {r: e.ref}) : T('Sortie', {ctx: 'metro'}), e.name].filter(Boolean).join(' · ');

    /** 🗺 Plan du réseau : ouvre la fenêtre (ville installée ; au besoin une ligne seule ou une station choisie) */
    async function networkPlan(packId, {line = '', station = ''} = {}) {
        await refresh();
        const villes = installedList().filter(isVille);
        if (!packId || !villes.includes(packId)) packId = villes[0];
        if (!packId || !ext.openDialog || !ext.miniMap) { A().toast?.(T('Aucune ville téléchargée : télécharge d’abord un réseau (🧰 Données → 🚇 Stations de métro, arrêts de tram et gares).'), 'error'); return null; }
        root.document?.querySelectorAll('dialog.mtr-card-dlg[open]').forEach(d => d.close());
        const body = `<div class="mtr-plan" data-mtr-plan-root>
            <div class="mtr-pl-head"><div class="mtr-pl-bar" data-bar-key="metros-plan">
                <button type="button" class="button small" data-bar-item="diagram" data-mtr-pl-diagram>📊 ${esc(T('En faire un diagramme'))}</button>
                <button type="button" class="button small secondary" data-bar-item="fit" data-mtr-pl-fit>⤢ ${esc(T('Tout voir'))}</button>
                <button type="button" class="button small secondary" data-bar-item="nb" data-mtr-pl-nb>◐ ${esc(T('Noir et blanc'))}</button>
                ${ext.carteLibre ? `<button type="button" class="button small secondary" data-bar-item="draw" data-mtr-pl-draw>🖌 ${esc(T('Dessiner'))}</button>` : ''}
                <button type="button" class="button small secondary" data-bar-item="cities" data-bar-def="menu" data-mtr-catalog>🚇 ${esc(kiosk() ? T('Voir les villes et les pays…') : T('Télécharger d’autres villes ou pays…'))}</button>
            </div></div>
            <div class="mtr-pl-grid">
                <aside class="mtr-pl-side" data-mtr-pl-side></aside>
                <div class="mtr-pl-main"><div class="mtr-pl-map" data-mtr-pl-map></div><p class="mtr-pl-zoom muted" data-mtr-pl-zoom aria-live="polite"></p>
                    <div class="mtr-pl-card" data-mtr-pl-card hidden></div></div>
            </div>
            <h4 class="mtr-h">🚇 ${esc(T('Les lignes', {ctx: 'metro'}))} <small class="muted">${esc(T('(un clic : cette ligne seule ; un autre clic : toutes)'))}</small></h4>
            <div class="mtr-pl-tablewrap" data-mtr-pl-table></div>
            <p class="mtr-src" data-mtr-pl-src></p></div>`;
        const dlg = ext.openDialog({eyebrow: `🗺 ${T('PLAN DU RÉSEAU')}`, title: T('Plan du réseau'), wide: true, submitLabel: T('Fermer'), body, onSubmit: () => true,
            onOpen: d => { d.classList.add('mtr-plan-dlg'); }});
        if (!dlg) return null;
        const S = {P: null, net: null, pr: planPrefs(), hidden: new Set(), only: '', sel: '', selExit: -1, exitsOn: false, box: null, villes, k: 0};
        const $ = sel => dlg.querySelector(sel);
        const host = $('[data-mtr-pl-map]');
        const visible = () => S.net.lines.filter(l => (l.fut ? S.pr.fut : true) && (S.only ? l.id === S.only : !S.hidden.has(l.id)));
        const applyOpacity = () => { const r = $('[data-mtr-plan-root]'); r.style.setProperty('--mtr-op-bg', String(S.pr.bg / 100)); r.style.setProperty('--mtr-op-ln', String(S.pr.ln / 100)); };
        const ctl = () => ext.miniMapOf?.(host) || null;
        const zoomNow = () => ctl()?.getView?.()?.zoom ?? 0;
        /** la carte, redessinée (même cadrage, sauf fit) */
        function draw({fit = false} = {}) {
            const c = ctl(), view = fit ? null : c?.getView?.() || null, P = S.P, vis = visible(), visIds = new Set(vis.map(l => l.id));
            const paths = [], k = S.k = view ? sizeK(view.zoom) : S.k || 0.7;
            vis.slice().reverse().forEach(l => pathsOf(P, l, S.pr.trace).forEach(coords => paths.push(linePath(l, coords, Math.round((WIDTH[l.mode] || 4) * Math.max(0.6, k) * 10) / 10, S.pr))));
            const pts = [], shown = S.net.groups.filter(g => !g.closed && (S.pr.fut || !g.fut) && [...g.lines].some(x => visIds.has(x)));
            if (S.pr.ghost) S.net.groups.filter(g => g.closed && g.id !== S.sel).forEach(g => pts.push(ghostPt(g)));
            if (S.pr.st) shown.forEach(g => pts.push(stationPt(g, g.id === S.sel, k)));
            const selG = S.sel && S.net.byId.get(S.sel); if (selG && !(S.pr.st && shown.includes(selG))) pts.push(stationPt(selG, true, k)); // la station choisie : toujours sur la carte
            // 🚪 les sorties : seulement de près (zoom 16 et plus), autour de ce qu'on voit
            const z = view ? view.zoom : 0, b = c?.bounds?.();
            S.exitsOn = !!(S.pr.exits && !fit && z >= 16 && b);
            S.box = null;
            if (S.exitsOn) {
                const dx = b.east - b.west, dy = b.north - b.south; S.box = {west: b.west - dx, east: b.east + dx, south: b.south - dy, north: b.north + dy};
                const near = shown.concat(S.sel && !shown.some(g => g.id === S.sel) ? [S.net.byId.get(S.sel)].filter(Boolean) : []);
                near.forEach(g => g.exits.forEach((e, i) => { if (e.lat < S.box.south || e.lat > S.box.north || e.lon < S.box.west || e.lon > S.box.east) return;
                    const on = g.id === S.sel && i === S.selExit;
                    pts.push({lat: e.lat, lon: e.lon, label: `🚪 ${exitLabel(e)} — ${g.name}`, color: on ? '#d4380d' : '#1a7f37', stroke: '#fff', sw: 1.5, r: on ? 6 : 3.5, key: `mtr-x|${g.id}|${i}`, cls: 'mtr-pt mtr-exit'}); }));
            }
            if (!pts.length && !paths.length) { const all = P.stations.length ? P.stations : [{lat: 0, lon: 0}]; pts.push({lat: all.reduce((a, s) => a + s.lat, 0) / all.length, lon: all.reduce((a, s) => a + s.lon, 0) / all.length, label: '', color: 'transparent', stroke: 'transparent', r: 0.01}); }
            host.innerHTML = ext.miniMap(pts, paths, {height: 600, view, cluster: false});
            host.dataset.mtrTrace = S.pr.trace; host.dataset.mtrLines = vis.map(l => l.id).join(','); host.dataset.mtrFut = String(!!S.pr.fut);
            ext.miniMapOf?.(host);
            paintZoom();
        }
        function paintZoom() {
            const z = zoomNow(), el = $('[data-mtr-pl-zoom]'); if (!el) return;
            const hasExits = S.net.groups.some(g => g.exits.length);
            el.textContent = !S.pr.exits || !hasExits ? '' : z >= 16 ? T('🚪 Les sorties sont sur la carte (points verts).') : T('🚪 Zoome davantage pour voir les sorties (à partir du zoom 16).');
        }
        host.addEventListener('minimap-view', e => {
            const z = e.detail?.zoom ?? 0, b = e.detail?.bounds; paintZoom();
            const want = !!(S.pr.exits && z >= 16);
            const out = want && S.box && b && (b.west < S.box.west || b.east > S.box.east || b.south < S.box.south || b.north > S.box.north);
            if (want !== S.exitsOn || out || sizeK(z) !== S.k) draw();
        });
        const chipBtn = l => `<button type="button" class="mtr-rchip" data-mtr-pl-line="${esc(l.id)}" aria-pressed="${S.only ? l.id === S.only : !S.hidden.has(l.id)}" style="--mtr-c:${colOf(l)};--mtr-ink:${inkOf(colOf(l))}" title="${esc(lineLabel(l))}"><span>${esc(refOf(l))}</span></button>`;
        function paintSide() {
            const p = S.pr, cities = S.villes.length > 1 ? `<label class="mtr-pl-f">${esc(T('Ville'))} <select data-mtr-pl-city>${S.villes.map(id => `<option value="${esc(id)}"${id === S.P.id ? ' selected' : ''}>${esc(nameOfPack(id))}</option>`).join('')}</select></label>` : '';
            $('[data-mtr-pl-side]').innerHTML = `${cities}
                <label class="mtr-pl-f">🔍 ${esc(T('Chercher une station'))}<input type="search" data-mtr-pl-q autocomplete="off" placeholder="${esc(T('Nom de la station…'))}"></label>
                <ul class="mtr-pl-hits" data-mtr-pl-hits></ul>
                <fieldset class="mtr-pl-fs"><legend>${esc(T('Tracé', {ctx: 'metro'}))}</legend>
                    <label class="mtr-pl-ck"><input type="radio" name="mtr-trace" value="stops" data-mtr-pl-trace${p.trace === 'stops' ? ' checked' : ''}> ⟋ ${esc(T('D’une station à l’autre (comme JPGR)'))}</label>
                    <label class="mtr-pl-ck"><input type="radio" name="mtr-trace" value="geo" data-mtr-pl-trace${p.trace === 'geo' ? ' checked' : ''}> 〰 ${esc(T('Le long des voies'))}</label>
                    ${S.net.lines.some(l => !l.geo.length) && S.net.lines.some(l => l.geo.length) ? `<small class="muted">${esc(T('Les lignes sans tracé des voies sont dessinées d’une station à l’autre.'))}</small>` : !S.net.lines.some(l => l.geo.length) ? `<small class="muted">${esc(T('Ce pack n’a pas encore le tracé des voies : d’une station à l’autre.'))}</small>` : ''}</fieldset>
                <fieldset class="mtr-pl-fs"><legend>${esc(T('Opacité'))}</legend>
                    <label class="mtr-pl-f">${esc(T('Fond de carte'))} <span data-mtr-pl-opv="bg">${p.bg} %</span><input type="range" min="0" max="100" step="5" value="${p.bg}" data-mtr-pl-op="bg"></label>
                    <label class="mtr-pl-f">${esc(T('Lignes', {ctx: 'metro'}))} <span data-mtr-pl-opv="ln">${p.ln} %</span><input type="range" min="0" max="100" step="5" value="${p.ln}" data-mtr-pl-op="ln"></label></fieldset>
                <fieldset class="mtr-pl-fs"><legend>${esc(T('Lignes', {ctx: 'metro'}))}</legend>
                    ${GROUPS.map(([gk, gl]) => { const ls = S.net.lines.filter(l => groupOf(l) === gk); if (!ls.length || (gk === 'fut' && !p.fut)) return '';
                        const on = ls.some(l => !S.hidden.has(l.id));
                        return `<div class="mtr-pl-grp" data-mtr-pl-grp="${gk}"><button type="button" class="mtr-pl-gtog" data-mtr-pl-gtog="${gk}" aria-pressed="${on}" title="${esc(T('Montrer ou cacher tout ce groupe'))}">${gk === 'fut' ? '🚧 ' : ''}${esc(T(gl))} <small>(${ls.length})</small></button><div class="mtr-pl-chips" data-mtr-pl-chips>${ls.map(chipBtn).join('')}</div></div>`; }).join('')}
                    <div class="mtr-pl-all"><button type="button" class="button small secondary" data-mtr-pl-all="1">${esc(T('Toutes'))}</button><button type="button" class="button small secondary" data-mtr-pl-all="0">${esc(T('Aucune'))}</button></div></fieldset>
                <fieldset class="mtr-pl-fs"><legend>${esc(T('Sur la carte'))}</legend>
                    <label class="mtr-pl-ck"><input type="checkbox" data-mtr-pl-show="st"${p.st ? ' checked' : ''}> ⚪ ${esc(T('Stations'))}</label>
                    <label class="mtr-pl-ck"><input type="checkbox" data-mtr-pl-show="ghost"${p.ghost ? ' checked' : ''}> 👻 ${esc(T('Stations fermées'))}</label>
                    <label class="mtr-pl-ck"><input type="checkbox" data-mtr-pl-show="exits"${p.exits ? ' checked' : ''}> 🚪 ${esc(T('Sorties'))} <small class="muted">${esc(T('(de près : zoom 16 et plus)'))}</small></label>
                    ${S.net.lines.some(l => l.fut) || S.net.groups.some(g => g.fut) ? `<label class="mtr-pl-ck"><input type="checkbox" data-mtr-pl-show="fut"${p.fut ? ' checked' : ''}> 🚧 ${esc(T('Lignes et stations futures'))}</label>
                    <div class="mtr-pl-futset" data-mtr-pl-futset${p.fut ? '' : ' hidden'}><label class="mtr-pl-f">${esc(T('Pointillé'))} <select data-mtr-pl-fdash>${[['long', 'Tirets longs'], ['short', 'Tirets courts'], ['dots', 'Points']].map(([v, t]) => `<option value="${v}"${p.fdash === v ? ' selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>
                        <label class="mtr-pl-f">${esc(T('Opacité des lignes futures'))} <span data-mtr-pl-opv="fop">${p.fop} %</span><input type="range" min="20" max="100" step="5" value="${p.fop}" data-mtr-pl-op="fop"></label></div>` : ''}</fieldset>`;
        }
        const syncChips = () => { dlg.querySelectorAll('[data-mtr-pl-line]').forEach(b => b.setAttribute('aria-pressed', String(S.only ? b.dataset.mtrPlLine === S.only : !S.hidden.has(b.dataset.mtrPlLine))));
            dlg.querySelectorAll('[data-mtr-pl-gtog]').forEach(b => b.setAttribute('aria-pressed', String(S.net.lines.some(l => groupOf(l) === b.dataset.mtrPlGtog && (S.only ? l.id === S.only : !S.hidden.has(l.id)))))); };
        function paintTable() {
            const rows = S.net.lines.filter(l => !l.fut || S.pr.fut).map(l => { const st = stopsOf(S.P, l).length || S.P.stations.filter(s => s.lines.includes(l.id)).length, len = lenOf(pathsOf(S.P, l, S.pr.trace));
                const cls = [S.only === l.id ? 'is-only' : '', (S.only ? S.only !== l.id : S.hidden.has(l.id)) ? 'is-off' : ''].filter(Boolean).join(' ');
                return `<tr data-mtr-pl-row="${esc(l.id)}" tabindex="0"${cls ? ` class="${cls}"` : ''}><td><span class="mtr-rchip is-static" style="--mtr-c:${colOf(l)};--mtr-ink:${inkOf(colOf(l))}"><span>${esc(refOf(l))}</span></span></td><td>${esc(l.name || lineLabel(l))} <small class="muted">${esc(modeLabel(l.mode))}</small>${l.fut ? ` <small class="mtr-badge is-fut">🚧 ${esc(stateLabel(l))}</small>` : ''}</td><td>${l.opened ? esc(l.fut ? T('prévue en {y}', {y: String(l.opened)}) : String(l.opened)) : '—'}</td><td class="mtr-num">${esc(nf(st))}</td><td class="mtr-num">${len ? `${esc(nf(len, 1))} km` : '—'}</td></tr>`; }).join('');
            $('[data-mtr-pl-table]').innerHTML = `<table class="mtr-pl-table"><thead><tr><th>${esc(T('Ligne', {ctx: 'metro'}))}</th><th>${esc(T('Nom', {ctx: 'metro'}))}</th><th>${esc(T('Ouverture', {ctx: 'metro'}))}</th><th>${esc(T('Stations'))}</th><th>${esc(T('Longueur'))}</th></tr></thead><tbody>${rows}</tbody></table>`;
        }
        function paintCard() {
            const box = $('[data-mtr-pl-card]'), g = S.sel && S.net.byId.get(S.sel);
            if (!g) { box.hidden = true; box.innerHTML = ''; return; }
            const ls = [...g.lines].map(x => S.P.byLine.get(x)).filter(Boolean).sort((a, b) => S.net.lines.indexOf(a) - S.net.lines.indexOf(b));
            const m0 = g.members.find(s => s.lines.length) || g.members[0], op = g.members.map(effOpen).filter(Boolean);
            const meta = [[...new Set(g.members.map(s => kindLabel(s.kind)))].join(', '), op.length ? T('ouverte en {y}', {y: String(Math.min(...op))}) : '', g.closed ? T('Fermée') : ''].filter(Boolean).join(' · ');
            const ex = g.exits.map((e, i) => { const h = HOW[e.how], w = WHEEL[e.wheel];
                return `<li><button type="button" class="mtr-pl-exit${i === S.selExit ? ' is-on' : ''}" data-mtr-pl-exit="${i}"><b>🚪 ${esc(exitLabel(e))}</b>${h ? ` <span title="${esc(T(h[1]))}">${h[0]} ${esc(T(h[1]))}</span>` : ''}${w ? ` <span class="mtr-wheel is-${e.wheel}" title="${esc(T(w[1]))}">${w[0]} ${esc(T(w[1]))}</span>` : ''}${e.exitOnly ? ` <span class="mtr-badge">${esc(T('sortie seulement'))}</span>` : ''}</button></li>`; }).join('');
            box.innerHTML = `<div class="mtr-pl-card-head"><h4>${esc(g.name)}</h4><button type="button" class="icon-button small" data-mtr-pl-unsel aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
                ${meta ? `<p class="muted">${esc(meta)}</p>` : ''}
                ${ls.length ? `<ul class="mtr-pl-serv">${ls.map(l => { const y = servedSince(g, l); return `<li><span class="mtr-rchip is-static" style="--mtr-c:${colOf(l)};--mtr-ink:${inkOf(colOf(l))}"><span>${esc(refOf(l))}</span></span> ${esc(lineLabel(l))}${y ? ` <small class="muted">— ${esc(T('desservie depuis {y}', {y: String(y)}))}</small>` : ''}</li>`; }).join('')}</ul>` : ''}
                ${g.exits.length ? `<h5 class="mtr-h">🚪 ${esc(T('Sorties'))} (${g.exits.length}) <small class="muted">${esc(T('un clic : la sortie au centre de la carte'))}</small></h5><ul class="mtr-pl-exits">${ex}</ul>` : `<p class="muted">${esc(T('Pas de sortie connue dans OpenStreetMap.'))}</p>`}
                <p><button type="button" class="btn-link" data-mtr-station="${esc(S.P.id)}|${esc(m0.id)}">${esc(T('La fiche de la station…'))}</button></p>`;
            box.hidden = false;
        }
        function select(gid, {center = false, z = 16} = {}) {
            S.sel = gid || ''; S.selExit = -1; paintCard();
            const g = S.sel && S.net.byId.get(S.sel), c = ctl();
            if (g && center && c) { c.setView(g.lat, g.lon, Math.max(z, zoomNow()), true); }
            draw();
        }
        function paintSrc() {
            $('[data-mtr-pl-src]').innerHTML = `<small>${esc(T('Sources :'))} ${link('https://www.openstreetmap.org/copyright', T('OpenStreetMap (ODbL)'))} ${link('https://www.wikidata.org/wiki/Wikidata:Licensing', T('Wikidata (CC0)'))}${S.P.built ? ` · <span class="muted">${esc(T('pack du {d}', {d: S.P.built}))}</span>` : ''}${S.P.attribution ? `<br><span class="muted">${esc(S.P.attribution)}</span>` : ''}</small>`;
        }
        async function show(id) {
            const P = await load(id); S.P = P; S.net = netOf(P); S.hidden = new Set(); S.only = ''; S.sel = ''; S.selExit = -1;
            const h = dlg.querySelector('.modal-head h2'); if (h) h.textContent = T('Plan du réseau · {v}', {v: P.n || nameOfPack(id)});
            paintSide(); paintTable(); paintSrc(); paintCard(); applyOpacity();
            dlg.querySelector('[data-mtr-pl-diagram]').hidden = !S.net.lines.some(l => l.stops.length > 1);
            draw({fit: true});
        }
        dlg.addEventListener('click', ev => {
            const t = ev.target;
            const k = t.closest?.('[data-mm-key]'); if (k && host.contains(k)) { ev.preventDefault(); ev.stopPropagation(); const [kind, gid, i] = k.dataset.mmKey.split('|');
                if (kind === 'mtr-g') select(gid); else if (kind === 'mtr-x') { S.sel = gid; S.selExit = Number(i); paintCard(); draw(); } return; }
            const ln = t.closest?.('[data-mtr-pl-line]'); if (ln) { const id = ln.dataset.mtrPlLine;
                if (S.only) { S.hidden = new Set(S.net.lines.map(l => l.id).filter(x => x !== S.only)); S.only = ''; }
                if (S.hidden.has(id)) S.hidden.delete(id); else S.hidden.add(id); syncChips(); paintTable(); draw(); return; }
            const gt = t.closest?.('[data-mtr-pl-gtog]'); if (gt) { const ls = S.net.lines.filter(l => groupOf(l) === gt.dataset.mtrPlGtog);
                if (S.only) { S.hidden = new Set(S.net.lines.map(l => l.id).filter(x => x !== S.only)); S.only = ''; }
                const on = ls.some(l => !S.hidden.has(l.id)); ls.forEach(l => (on ? S.hidden.add(l.id) : S.hidden.delete(l.id))); gt.setAttribute('aria-pressed', String(!on)); syncChips(); paintTable(); draw(); return; }
            const all = t.closest?.('[data-mtr-pl-all]'); if (all) { S.only = ''; S.hidden = all.dataset.mtrPlAll === '1' ? new Set() : new Set(S.net.lines.map(l => l.id)); syncChips(); paintTable(); draw({fit: all.dataset.mtrPlAll === '1'}); return; }
            const row = t.closest?.('[data-mtr-pl-row]'); if (row) { const id = row.dataset.mtrPlRow; S.only = S.only === id ? '' : id; if (!S.only) S.hidden = new Set(); syncChips(); paintTable(); draw({fit: true}); return; }
            const ex = t.closest?.('[data-mtr-pl-exit]'); if (ex) { const g = S.net.byId.get(S.sel), e = g?.exits[Number(ex.dataset.mtrPlExit)]; if (!e) return; S.selExit = Number(ex.dataset.mtrPlExit); paintCard(); ctl()?.setView(e.lat, e.lon, Math.max(17, zoomNow()), true); draw(); return; }
            const hit = t.closest?.('[data-mtr-pl-hit]'); if (hit) { $('[data-mtr-pl-hits]').innerHTML = ''; select(hit.dataset.mtrPlHit, {center: true}); return; }
            if (t.closest?.('[data-mtr-pl-unsel]')) { select(''); return; }
            if (t.closest?.('[data-mtr-pl-fit]')) { ctl()?.fit(); return; }
            if (t.closest?.('[data-mtr-pl-nb]')) { host.querySelector('[data-mm-nb]')?.click(); return; }
            if (t.closest?.('[data-mtr-pl-draw]')) { host.querySelector('[data-cl-draw]')?.click(); return; }
            if (t.closest?.('[data-mtr-pl-diagram]')) { const ids = visible().filter(l => l.stops.length > 1).map(l => l.id); if (!ids.length) { A().toast?.(T('Montre au moins une ligne.'), 'error'); return; } dlg.close(); openPlan(S.P.id, ids).catch(e => A().toast?.(e.message, 'error')); }
        });
        dlg.addEventListener('keydown', ev => {
            if (ev.key === 'Enter' && ev.target.matches?.('[data-mtr-pl-q]')) { ev.preventDefault(); dlg.querySelector('[data-mtr-pl-hit]')?.click(); return; }
            if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('[data-mtr-pl-row]')) { ev.preventDefault(); ev.target.click(); }
        });
        dlg.addEventListener('input', ev => {
            const t = ev.target;
            if (t.matches('[data-mtr-pl-q]')) { const q = fold(t.value).trim(), list = q ? S.net.groups.filter(g => fold(g.name).includes(q)).sort((a, b) => (b.lines.size ? 1 : 0) - (a.lines.size ? 1 : 0) || (fold(a.name).startsWith(q) ? 0 : 1) - (fold(b.name).startsWith(q) ? 0 : 1) || a.name.localeCompare(b.name, 'fr')).slice(0, 8) : [];
                $('[data-mtr-pl-hits]').innerHTML = q && !list.length ? `<li class="muted">${esc(T('Rien ne correspond.'))}</li>` : list.map(g => `<li><button type="button" class="btn-link" data-mtr-pl-hit="${esc(g.id)}">${esc(g.name)}</button> ${[...g.lines].map(x => S.P.byLine.get(x)).filter(Boolean).map(l => `<span class="mtr-rchip is-static is-s" style="--mtr-c:${colOf(l)};--mtr-ink:${inkOf(colOf(l))}"><span>${esc(refOf(l))}</span></span>`).join('')}${g.closed ? ` <small class="muted">${esc(T('Fermée'))}</small>` : ''}</li>`).join(''); return; }
            if (t.matches('[data-mtr-pl-op]')) { S.pr[t.dataset.mtrPlOp] = Number(t.value); const v = dlg.querySelector(`[data-mtr-pl-opv="${t.dataset.mtrPlOp}"]`); if (v) v.textContent = `${t.value} %`; applyOpacity(); savePlanPrefs(S.pr); if (t.dataset.mtrPlOp === 'fop') draw(); }
        });
        dlg.addEventListener('change', ev => {
            const t = ev.target;
            if (t.matches('[data-mtr-pl-trace]')) { S.pr.trace = t.value === 'geo' ? 'geo' : 'stops'; savePlanPrefs(S.pr); paintTable(); draw(); return; }
            if (t.matches('[data-mtr-pl-show]')) { S.pr[t.dataset.mtrPlShow] = t.checked; savePlanPrefs(S.pr); paintZoom(); if (t.dataset.mtrPlShow === 'fut') { paintSide(); paintTable(); } draw(); return; }
            if (t.matches('[data-mtr-pl-fdash]')) { S.pr.fdash = DASHES[t.value] ? t.value : 'long'; savePlanPrefs(S.pr); draw(); return; }
            if (t.matches('[data-mtr-pl-city]')) { show(t.value).catch(e => A().toast?.(e.message, 'error')); }
        });
        try { await show(packId); } catch (e) { A().toast?.(e.message, 'error'); dlg.close(); return null; }
        const bar = dlg.querySelector('[data-bar-key="metros-plan"]'); try { root.LCNDA_UI?.bars?.arrange?.(bar); } catch (_) {}
        if (line && S.P.byLine.has(line)) { S.only = line; syncChips(); paintTable(); draw({fit: true}); }
        if (station) { const g = S.net.ofStation.get(station); if (g) select(g.id, {center: true}); }
        return dlg;
    }
    const netBtn = (packId, {line = '', station = '', cls = 'button small secondary'} = {}) => `<button type="button" class="${cls} mtr-net-btn" data-mtr-network="${esc(packId)}|${esc(line)}|${esc(station)}">🗺 ${esc(T('Plan du réseau'))}</button>`;

    /* ─────────── 🗺 la carte des listes 🧰 : les lignes à leur couleur, les stations blanches cerclées de noir ─────────── */
    const ready = new Map(); // les packs déjà lus (la carte des listes se dessine sans attendre)
    function listLayer(rows, {lineRowsMode = false} = {}) {
        const trace = planPrefs().trace, paths = [], pts = [], seenL = new Set(), seenG = new Set();
        const byPack = new Map(); rows.forEach(r => { const P = ready.get(r._p); if (!P || P.kind !== 'ville') return; if (!byPack.has(P)) byPack.set(P, []); byPack.get(P).push(r); });
        byPack.forEach((rs, P) => { const N = netOf(P);
            const lines = lineRowsMode ? rs.map(r => P.byLine.get(r._id)).filter(Boolean) : N.lines.filter(l => rs.some(r => l.stops.includes(r._id) || P.byId.get(r._id)?.lines.includes(l.id)));
            lines.sort((a, b) => (MODE_RANK[b.mode] ?? 9) - (MODE_RANK[a.mode] ?? 9)).forEach(l => { if (seenL.has(P.id + l.id)) return; seenL.add(P.id + l.id); pathsOf(P, l, trace).forEach(coords => paths.push(linePath(l, coords, WIDTH[l.mode] || 4))); });
            if (lineRowsMode) { const ids = new Set(lines.map(l => l.id)); N.groups.forEach(g => { if (g.closed || seenG.has(P.id + g.id) || ![...g.lines].some(x => ids.has(x))) return; seenG.add(P.id + g.id); pts.push({...stationPt(g, false, 0.6), key: `mtr-st|${P.id}|${g.members.find(s => s.lines.length)?.id || g.id}`}); }); }
        });
        return {paths, points: pts};
    }
    const linePoint = r => { const P = ready.get(r._p), l = P?.byLine.get(r._id), c = HEX.test(r._c || '') ? r._c : '#5a7fb8', ref = l ? refOf(l) : '';
        return {color: c, stroke: '#111', sw: 2, ink: inkOf(c), ...(ref && ref.length <= 3 ? {n: ref} : {r: 8})}; };
    const stationPoint = r => { const P = ready.get(r._p), s = P?.byId.get(r._id); if (!s) return null;
        if (s.state === 'closed') return {color: '#e4e4e4', stroke: '#777', sw: 1.5, dash: true, r: 4.5};
        if (s.fut) return {color: 'rgba(255,255,255,.35)', stroke: '#555', sw: 1.5, dash: true, r: 4};
        const g = P.kind === 'ville' ? netOf(P).ofStation.get(s.id) : null; return {color: '#fff', stroke: '#111', sw: 1.5, r: (g ? g.lines.size : s.lines.length) > 1 ? 4.5 : 3}; };

    /* ─────────── 🧰 Données : trois listes (le moteur commun) ─────────── */
    const anyInstalled = async () => { await refresh(); return installed.size > 0; };
    const installHost = () => catalogDialog();
    const barHtml = () => { const ls = installedList(); if (!idx) index(); return `<div class="mtr-bar" data-mtr-bar>🚇 ${esc(T('Installés :'))} ${ls.length ? ls.map(id => (isVille(id) ? `<button type="button" class="mtr-chip mtr-chip-btn" data-mtr-network="${esc(id)}||" title="${esc(T('Plan du réseau'))}">${esc(nameOfPack(id))}</button>` : `<span class="mtr-chip">🚉 ${esc(packName(id))}</span>`)).join(' ') : '—'} ${!kiosk() && staleList().length ? `<button type="button" class="button small secondary" data-mtr-update-all title="${esc(T('Les plans refaits : branches, RER et trains de banlieue, lignes futures'))}">↻ ${esc(T('Mettre à jour {n} plan(s) téléchargé(s)', {n: staleList().length}))}</button> ` : ''}<button type="button" class="btn-link" data-mtr-catalog>${kiosk() ? esc(T('Voir les villes et les pays…')) : `⤓ ${esc(T('Télécharger d’autres villes ou pays…'))}`}</button></div>`; };
    /** les noms propres arrivent avec le petit index : la barre déjà dessinée est refaite (sinon « tu-metro_fr_paris ») */
    function paintBars() { root.document?.querySelectorAll?.('[data-mtr-bar]').forEach(el => { const h = barHtml(); if (el.outerHTML !== h) el.outerHTML = h; }); }
    const painted = res => { const page = res?.closest?.('.ld-page'); if (!page) return; const old = page.querySelector('[data-mtr-bar]'), h = barHtml(); if (old) { if (old.outerHTML !== h) old.outerHTML = h; return; } const bar = page.querySelector('.ld-bar'); if (bar) bar.insertAdjacentHTML('beforebegin', h); };
    const SOURCE = 'OpenStreetMap (ODbL) · Wikidata (CC0) · Wikimedia Commons';
    function registerLists() {
        const L = ext.dataLists = ext.dataLists || [];
        if (L.some(d => d && d.id === 'metros_stations')) return;
        L.push({id: 'metros_stations', icon: '🚇', label: 'Stations de métro, arrêts de tram et gares (téléchargés)', group: 'Le monde', theme: 'routes', source: SOURCE, sourceUrl: 'https://www.openstreetmap.org/copyright',
            installed: anyInstalled, install: installHost, painted, paintedOnMap: true, load: stationRows, defaultSort: ['name', 'asc'], cards: true,
            fields: [{key: 'name', label: 'Station ou gare', type: 'text'}, {key: 'where', label: 'Ville ou pays', type: 'enum'}, {key: 'kind', label: 'Sorte', type: 'enum'}, {key: 'lines', label: SENS('Lignes', 'lines'), type: 'enum'},
                {key: 'opened', label: 'Ouverture', type: 'year'}, {key: 'closed', label: 'Fermeture', type: 'year'}, {key: 'state', label: 'Ouverte ou fermée', type: 'enum'}, {key: 'wd', label: 'Wikidata', type: 'url'}, {key: 'osm', label: 'OpenStreetMap', type: 'url'}],
            period: r => [r.opened, r.closed], geo: r => (r.lat != null ? [r.lat, r.lon] : null), open: r => stationCard(r._p, r._id), cardTitle: r => r.name,
            mapPoint: stationPoint, mapLayer: rows => ({...listLayer(rows), ...(rows.length <= 3000 ? {cluster: false} : {})})});
        L.push({id: 'metros_lignes', icon: '🚇', label: 'Lignes de métro, de tram et de train (téléchargées)', group: 'Le monde', theme: 'routes', source: SOURCE, sourceUrl: 'https://www.openstreetmap.org/copyright',
            installed: anyInstalled, install: installHost, painted, paintedOnMap: true, load: lineRows, defaultSort: ['where', 'asc'], cards: true,
            fields: [{key: 'line', label: 'Ligne', type: 'text', html: r => `<span class="mtr-line"${HEX.test(r._c || '') ? ` style="--mtr-c:${r._c}"` : ''}><i aria-hidden="true"></i>${esc(r.line)}</span>`}, {key: 'where', label: 'Ville ou pays', type: 'enum'}, {key: 'mode', label: 'Sorte', type: 'enum'},
                {key: 'opened', label: 'Ouverture', type: 'year'}, {key: 'closed', label: 'Fermeture', type: 'year'}, {key: 'state', label: 'Ouverte ou fermée', type: 'enum'}, {key: 'stations', label: 'Arrêts', type: 'number'}, {key: 'wd', label: 'Wikidata', type: 'url'}, {key: 'osm', label: 'OpenStreetMap', type: 'url'}],
            period: r => [r.opened, r.closed], geo: r => (r.lat != null ? [r.lat, r.lon] : null), open: r => lineCard(r._p, r._id),
            mapPoint: linePoint, mapLayer: rows => ({...listLayer(rows, {lineRowsMode: true}), cluster: false})});
        L.push({id: 'metros_trams', icon: '🚋', label: 'Tramways d’autrefois (réseaux et voies disparues)', group: 'Le monde', theme: 'routes', source: SOURCE, sourceUrl: 'https://www.wikidata.org/wiki/Wikidata:Licensing',
            installed: anyInstalled, install: installHost, painted, paintedOnMap: true, load: oldRows, defaultSort: ['from', 'asc'],
            fields: [{key: 'name', label: 'Tramway', type: 'text'}, {key: 'where', label: 'Lieu', type: 'enum'}, {key: 'what', label: 'Sorte', type: 'enum'}, {key: 'from', label: 'Ouverture', type: 'year'}, {key: 'to', label: 'Fermeture', type: 'year'},
                {key: 'km', label: 'Longueur', unit: 'km', type: 'number'}, {key: 'wd', label: 'Wikidata', type: 'url'}, {key: 'osm', label: 'OpenStreetMap', type: 'url'}],
            period: r => [r.from, r.to], geo: r => (r.lat != null ? [r.lat, r.lon] : null)});
    }

    /* ─────────── dans la page ─────────── */
    if (root.document) {
        root.document.addEventListener('click', ev => {
            const b = ev.target.closest?.('[data-mtr-install]'); if (b) { ev.preventDefault(); b.disabled = true; install(b.dataset.mtrInstall).finally(() => { if (b.isConnected) b.disabled = false; }); return; }
            const u = ev.target.closest?.('[data-mtr-update-all]'); if (u) { ev.preventDefault(); u.disabled = true; updateAll().finally(() => { if (u.isConnected) u.disabled = false; }); return; }
            const r = ev.target.closest?.('[data-mtr-remove]'); if (r) { ev.preventDefault(); remove(r.dataset.mtrRemove); return; }
            const c = ev.target.closest?.('[data-mtr-catalog]'); if (c) { ev.preventDefault(); root.document.querySelectorAll('dialog[open]').forEach(d => { if (d.querySelector('[data-mtr-catalog]') === c || d.contains(c)) d.close(); }); catalogDialog(); return; }
            const s = ev.target.closest?.('[data-mtr-station]'); if (s) { ev.preventDefault(); const [p, id] = String(s.dataset.mtrStation).split('|'); stationCard(p, id); return; }
            const nw = ev.target.closest?.('[data-mtr-network]'); if (nw) { ev.preventDefault(); const [p, line, station] = String(nw.dataset.mtrNetwork).split('|'); root.document.querySelectorAll('dialog[open]').forEach(d => { if (d.contains(nw) && !d.matches('.mtr-plan-dlg')) d.close(); }); networkPlan(p, {line, station}).catch(e => A().toast?.(e.message, 'error')); return; }
            const mk = ev.target.closest?.('[data-mm-key^="mtr-st|"]'); if (mk && !mk.closest('.mtr-plan')) { ev.preventDefault(); const [, p, id] = String(mk.dataset.mmKey).split('|'); stationCard(p, id); return; }
            const pl = ev.target.closest?.('[data-mtr-plan]'); if (pl) { ev.preventDefault(); openPlan(pl.dataset.mtrPlan, String(pl.dataset.mtrLines || '').split(',').filter(Boolean)).catch(e => A().toast?.(e.message, 'error')); }
        });
        root.addEventListener?.('lcnda:installs-changed', () => { setTimeout(() => refresh().then(d => { if (d) changed(); }), 0); });
        let pending = 0;
        const schedule = () => { if (pending) return; pending = setTimeout(() => { pending = 0; wireDiagram(); decoratePerson().catch(() => {}); }, 220); };
        const boot = () => { registerLists(); wireDiagram(); setTimeout(ensure, 1500); try { new MutationObserver(schedule).observe(root.document.documentElement, {childList: true, subtree: true}); } catch (_) {} };
        if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot, {once: true}); else boot();
    }
    ext.metros = {index, refresh, cityName, kindsOf, installedList, isInstalled, packName, approx, entryOf, load, loadAll, normalize, offerHtml, install, remove, updateAll, staleList, catalogDialog, stationCard, lineCard,
        nearPlace, nearLife, metroSpec, futDash, pickNetwork, stationRows, lineRows, oldRows, wireDiagram, registerLists, PACK_RE, networkPlan, netOf, pathsOf, stopPaths, branchesOf, stopsOf, cleanSeq, planPrefs};
})(typeof window !== 'undefined' ? window : globalThis);
