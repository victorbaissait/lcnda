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
 *  - Diagrammes, 🚇 Plan de métro : « Partir des données » → « 🚇 Un vrai réseau… » (une ville installée, ses lignes au choix).
 *  - La fiche d'une personne (🌍 Le monde autour) : les gares et arrêts près de ses lieux, à son époque (seulement ceux déjà ouverts).
 * window.LCNDA_EXT.metros = {index, refresh, installedList, isInstalled, packName, approx, entryOf, load, loadAll, offerHtml, install, remove,
 *   catalogDialog, stationCard, lineCard, nearPlace, nearLife, metroSpec, pickNetwork, stationRows, lineRows, oldRows, wireDiagram}
 * Le « 👁 Ce que je vois » (photo-guide) n'est pas encore fait. Essai : tests/test-metros.js.
 */
(function (root) {
    'use strict';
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
    const INDEX_URL = 'assets/data/geo/metros-monde.json', INDEX_V = 1;
    const PACK_RE = /^tu-(metro|gares)_([a-z]{2})(?:_([a-z]{2,8}))?$/;
    const KINDS = {metro: 'Métro', lrt: 'Métro léger', tram: 'Tram', trolley: 'Trolleybus', funi: 'Funiculaire', gare: 'Gare', halte: 'Halte'};
    const MODES = {subway: 'Métro', light_rail: 'Métro léger', tram: 'Tram', trolleybus: 'Trolleybus', funicular: 'Funiculaire', monorail: 'Monorail', train: 'Train'};
    const kindLabel = k => T(KINDS[k] || k || '—');
    const modeLabel = m => T(MODES[m] || m || '—');

    /* ─────────── le petit index livré (aucune requête vers Internet) ─────────── */
    let idx = null, idxP = null;
    function index() {
        if (idx) return Promise.resolve(idx);
        if (!idxP) idxP = (typeof fetch === 'function' ? fetch(`${INDEX_URL}?v=${INDEX_V}`, {credentials: 'same-origin'}) : Promise.reject(new Error('fetch')))
            .then(r => (r.ok ? r.json() : {})).then(j => { idx = {villes: (j?.villes || []).filter(e => e && /^tu-metro_/.test(e.pack) && PACK_RE.test(e.pack)), pays: (j?.pays || []).filter(e => e && PACK_RE.test(e.pack)), liens: Array.isArray(j?.liens) ? j.liens : []}; paintOffers(); return idx; })
            .catch(() => { idxP = null; return {villes: [], pays: [], liens: []}; });
        return idxP;
    }
    const entryOf = id => (idx ? [...idx.villes, ...idx.pays].find(e => e.pack === id) || null : null);
    const isVille = id => /^tu-metro_/.test(String(id));
    const paysName = cc => (idx?.pays || []).find(e => e.c === cc)?.n || root.LCNDA_EXT?.diagramCartes?.paysName?.(cc) || cc;
    /** « Métro, tram · Paris » ou « Gares · France » (Réglages → Données, toasts) */
    const packName = id => { const e = entryOf(id), m = String(id).match(PACK_RE); if (!m) return String(id);
        return isVille(id) ? T('Métro et tram · {v}', {v: e?.n || m[3] || ''}) : T('Gares · {p}', {p: e?.n || m[2].toUpperCase()}); };
    const approx = id => Number(entryOf(id)?.size) || 0;
    /** « du métro de Paris », « des gares de France » */
    const whatOf = id => { const e = entryOf(id); return isVille(id) ? T('le métro et le tram de {v}', {v: e?.n || id}) : T('les gares de {p}', {p: e?.n || id}); };

    /* ─────────── ce qui est installé (gp_status, sur l'ordinateur) ─────────── */
    let installed = new Set();
    function refresh() {
        const gp = GP(); if (!gp?.status) return Promise.resolve(false);
        return gp.status(true).then(st => { const was = [...installed].sort().join(','); installed = new Set(Object.keys(st?.packs || {}).filter(id => PACK_RE.test(id))); return was !== [...installed].sort().join(','); }).catch(() => false);
    }
    let started = false;
    function ensure() { if (started) return; started = true; refresh().then(d => { if (d) changed(); }); }
    const isInstalled = id => { ensure(); return installed.has(id); };
    const installedList = () => { ensure(); return [...installed].sort((a, b) => (isVille(b) - isVille(a)) || packName(a).localeCompare(packName(b), 'fr')); };
    const LISTS = ['metros_stations', 'metros_lignes', 'metros_trams'];
    function changed() {
        packs.forEach((p, id) => { if (!installed.has(id)) packs.delete(id); });
        LISTS.forEach(id => { try { E()?.forget?.(id); } catch (_) {} });
        paintOffers();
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
        const lines = (Array.isArray(j?.lines) ? j.lines : []).filter(l => l && l.id).map(l => ({...l, colour: HEX.test(l.colour || '') ? l.colour : '', stops: Array.isArray(l.stops) ? l.stops : [], geo: geoOf(l.geo)}));
        const byLine = new Map(lines.map(l => [l.id, l]));
        const stations = (Array.isArray(j?.rows) ? j.rows : []).map(r => { const o = {}; F.forEach((k, i) => { o[k] = r[i]; }); return o; })
            .filter(s => s.id && s.name && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lon)))
            .map(s => { const ls = (Array.isArray(s.lines) ? s.lines : []).filter(x => byLine.has(x)); const lo = ls.map(x => byLine.get(x).opened).filter(Number.isFinite);
                return {...s, lat: Number(s.lat), lon: Number(s.lon), lines: ls, opened: Number(s.opened) || null, closed: Number(s.closed) || null, openedLine: !s.opened && lo.length ? Math.min(...lo) : null, pack: id}; });
        const images = {}; Object.entries(j?.images || {}).forEach(([k, v]) => { if (v && DATA_IMG.test(String(v.d || ''))) images[k] = {d: v.d, a: String(v.a || ''), l: String(v.l || ''), lu: /^https:\/\//.test(v.lu || '') ? v.lu : '', u: /^https:\/\//.test(v.u || '') ? v.u : ''}; });
        return {id, kind: j?.kind === 'pays' ? 'pays' : 'ville', n: String(j?.n || ''), c: String(j?.c || ''), lines, byLine, stations, byId: new Map(stations.map(s => [s.id, s])),
            old: (Array.isArray(j?.old) ? j.old : []).filter(o => o && Number.isFinite(Number(o.lat))), systems: (Array.isArray(j?.systems) ? j.systems : []).filter(s => s && s.name),
            images, exits: exitsOf(j?.exits), licence: String(j?.licence || ''), attribution: String(j?.attribution || ''), built: String(j?.built || ''), urls: j?.urls || {}};
    }
    function load(id) {
        if (!PACK_RE.test(String(id))) return Promise.reject(new Error(T('Pack inconnu.')));
        if (!packs.has(id)) packs.set(id, readGz(`assets/data/${id}.json.gz`).then(j => normalize(id, j)).catch(e => { packs.delete(id); throw e; }));
        return packs.get(id);
    }
    async function loadAll() { await refresh(); const out = []; for (const id of installedList()) { try { out.push(await load(id)); } catch (_) {} } return out; }

    /* ─────────── ⤓ installer, retirer ─────────── */
    function offerHtml(id) {
        if (!idx) { index(); return `<span class="muted" data-mtr-offer="${esc(id)}"></span>`; }
        const e = entryOf(id); if (!e) return '';
        if (installed.has(id)) return `<span class="mtr-offer" data-mtr-offer="${esc(id)}">✓ ${esc(T('installé'))}${kiosk() ? '' : ` <button type="button" class="btn-link" data-mtr-remove="${esc(id)}">🗑 ${esc(T('Désinstaller'))}</button>`}</span>`;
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
    /** 🚇 toutes les villes et tous les pays : recherche, taille, ⤓ / 🗑 ; les sources mises de côté (lien seulement) */
    async function catalogDialog(focus = '') {
        await index(); await refresh();
        if (!ext.openDialog) return false;
        const k = kiosk();
        const row = e => { const on = installed.has(e.pack), n = e.n, sub = isVille(e.pack) ? `${paysName(e.c)}${e.modes?.length ? ' · ' + e.modes.map(modeLabel).join(', ') : ''}` : T('gares et haltes, ouvertes ou fermées ; tramways d’autrefois');
            const cnt = Number(e.stations) ? ` · ${esc(T('{n} stations', {n: nf(e.stations)}))}` : '';
            return `<li class="mtr-cat-row${on ? ' is-on' : ''}" data-mtr-cat-row="${esc(fold(n + ' ' + e.c + ' ' + paysName(e.c)))}"><span class="mtr-cat-name"><b>${esc(n)}</b>${on ? ` · ${esc(T('installé'))}` : ''}<br><small class="muted">${esc(sub)}${cnt}</small></span>`
                + `<span class="mtr-cat-act">${k ? '' : offerHtml(e.pack)}</span></li>`; };
        const villes = idx.villes.slice().sort((a, b) => (a.c === 'FR' ? -1 : 0) - (b.c === 'FR' ? -1 : 0) || paysName(a.c).localeCompare(paysName(b.c), 'fr') || a.n.localeCompare(b.n, 'fr'));
        const pays = idx.pays.slice().sort((a, b) => (a.c === 'FR' ? -1 : 0) - (b.c === 'FR' ? -1 : 0) || a.n.localeCompare(b.n, 'fr'));
        const liens = (idx.liens || []).filter(l => /^https:\/\//.test(l.url || ''));
        const body = `<p class="ui-hint">${esc(T('Un pack par ville (métro, tram, trolleybus, funiculaire : stations, lignes et leurs couleurs, dates d’ouverture) et un pack par pays (toutes les gares et haltes, même fermées, et les réseaux de tram d’autrefois). À télécharger une fois, puis lus sans Internet.'))}</p>`
            + (k ? `<p class="muted">${esc(T('Mode consultation : rien ne se télécharge.'))}</p>` : '')
            + `<input type="search" class="mtr-search" data-mtr-cat-search placeholder="${esc(T('Chercher une ville ou un pays…'))}" aria-label="${esc(T('Chercher une ville ou un pays…'))}" value="${esc(focus)}">`
            + `<details class="mtr-cat-group" data-mtr-cat-group open><summary><b>🚇 ${esc(T('Villes'))}</b> <span class="muted" data-mtr-cat-n>(${villes.length})</span></summary><ul class="mtr-cat-list">${villes.map(row).join('')}</ul></details>`
            + `<details class="mtr-cat-group" data-mtr-cat-group open><summary><b>🚂 ${esc(T('Pays (gares)'))}</b> <span class="muted" data-mtr-cat-n>(${pays.length})</span></summary><ul class="mtr-cat-list">${pays.map(row).join('')}</ul></details>`
            + `<p class="muted" data-mtr-cat-none hidden>${esc(T('Rien ne correspond.'))}</p>`
            + `<p class="muted"><small>${esc(SRC_NOTE())} ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap')} ${link('https://www.wikidata.org/wiki/Wikidata:Licensing', 'Wikidata')}</small></p>`
            + (liens.length ? `<details class="mtr-links"><summary>${esc(T('Autres sources (lien seulement : licence pas assez claire pour les reprendre)'))}</summary><ul>${liens.map(l => `<li>${link(l.url, l.n)} — <small class="muted">${esc(T(l.why || ''))}</small></li>`).join('')}</ul></details>` : '');
        const d = ext.openDialog({eyebrow: T('🚇 MÉTROS, TRAMS ET GARES DU MONDE'), title: T('Télécharger des réseaux'), wide: true, submitLabel: T('Fermer'), body, onSubmit: () => true,
            onOpen: dlg => { dlg.classList.add('mtr-cat-dlg');
                const filter = () => { const q = fold(dlg.querySelector('[data-mtr-cat-search]')?.value || '').trim(); let any = false;
                    dlg.querySelectorAll('[data-mtr-cat-group]').forEach(g => { let n = 0; g.querySelectorAll('[data-mtr-cat-row]').forEach(r => { const hit = !q || r.dataset.mtrCatRow.includes(q); r.hidden = !hit; if (hit) n++; }); g.hidden = !n; const cn = g.querySelector('[data-mtr-cat-n]'); if (cn) cn.textContent = `(${n})`; any = any || n > 0; });
                    const none = dlg.querySelector('[data-mtr-cat-none]'); if (none) none.hidden = any; };
                dlg.querySelector('[data-mtr-cat-search]')?.addEventListener('input', filter); filter(); }});
        return !!d;
    }

    /* ─────────── les lignes de la liste 🧰 (toutes les villes et tous les pays installés) ─────────── */
    const effOpen = s => s.opened || s.openedLine || null;
    const lineLabel = l => (l.ref && l.name && !fold(l.name).includes(fold(l.ref)) ? `${l.ref} · ${l.name}` : l.name || l.ref || l.id);
    async function stationRows() {
        const out = [];
        for (const P of await loadAll()) for (const s of P.stations) {
            out.push({name: s.name, where: P.n, kind: kindLabel(s.kind), lines: s.lines.map(x => lineLabel(P.byLine.get(x))), opened: effOpen(s), closed: s.closed, state: s.state === 'closed' ? T('Fermée') : T('Ouverte'),
                lat: s.lat, lon: s.lon, wd: wdUrl(s.wd), osm: osmUrl(s.osm), _p: P.id, _id: s.id});
        }
        return out;
    }
    async function lineRows() {
        const out = [];
        for (const P of await loadAll()) for (const l of P.lines) {
            const st = l.stops.map(x => P.byId.get(x)).filter(Boolean), mid = st[Math.floor(st.length / 2)] || (P.stations.find(s => s.lines.includes(l.id)));
            out.push({line: lineLabel(l), where: P.n, mode: modeLabel(l.mode), opened: l.opened || null, closed: l.closed || null, state: l.state === 'open' || !l.state ? T('Ouverte') : T('Fermée'), stations: st.length || P.stations.filter(s => s.lines.includes(l.id)).length,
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
        const open = s.opened ? T('Ouverte en {y}', {y: String(s.opened)}) : s.openedLine ? T('Date d’ouverture inconnue ; sa ligne a ouvert en {y}', {y: String(s.openedLine)}) : T('Date d’ouverture inconnue');
        const close = s.state === 'closed' ? (s.closed ? T('Fermée en {y}', {y: String(s.closed)}) : T('Fermée (date inconnue)')) : '';
        const src = [link(osmUrl(s.osm), 'OpenStreetMap'), link(wdUrl(s.wd), 'Wikidata')].filter(Boolean).join(' ');
        return `<div class="mtr-card" data-mtr-card="${esc(s.id)}">`
            + (img ? `<figure class="mtr-fig"><img src="${esc(img.d)}" alt="${esc(s.name)}" loading="lazy"><figcaption>${esc(T('Photo : {a}', {a: img.a || T('auteur inconnu')}))} — ${img.lu ? link(img.lu, img.l) : esc(img.l)} ${link(img.u, 'Wikimedia Commons')}</figcaption></figure>` : '')
            + `<dl class="mtr-dl"><div><dt>${esc(T('Sorte'))}</dt><dd>${esc(kindLabel(s.kind))} · ${esc(P.n)}</dd></div>`
            + `<div><dt>${esc(T('Ouverture'))}</dt><dd>${esc(open)}</dd></div>${close ? `<div><dt>${esc(T('Fermeture'))}</dt><dd>${esc(close)}</dd></div>` : ''}`
            + (ls.length ? `<div><dt>${esc(T('Lignes'))}</dt><dd class="mtr-lines">${ls.map(chip).join(' ')}</dd></div>` : '')
            + (s.entrances ? `<div><dt>${esc(T('Sorties'))}</dt><dd>${esc(nf(s.entrances))}</dd></div>` : '')
            + `<div><dt>${esc(T('Position'))}</dt><dd>${esc(`${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`)}</dd></div></dl>`
            + `<p class="mtr-src"><small>${esc(T('Sources :'))} ${src || '—'}<br><span class="muted">${esc(P.licence)}</span></small></p>`
            + (P.kind === 'ville' && ls.length ? planCta(P, ls.map(l => l.id), ls.length > 1) : '')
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
        const st = l.stops.length ? l.stops.map(x => P.byId.get(x)).filter(Boolean) : P.stations.filter(s => s.lines.includes(lid));
        const F = lineFacts(P, l, st), closed = l.state && l.state !== 'open';
        const tile = (v, k) => `<div class="mtr-tile"><b>${esc(v)}</b><small>${esc(k)}</small></div>`;
        const tiles = [tile(nf(st.length), T('arrêts', {ctx: 'metro'})),
            F.len ? tile(`≈ ${nf(F.len, 1)} km`, T('de long (d’arrêt en arrêt)')) : '',
            tile(l.opened ? String(l.opened) : '—', T('ouverture', {ctx: 'metro'})),
            closed ? tile(l.closed ? String(l.closed) : '?', T('fermeture', {ctx: 'metro'})) : '',
            F.conn.length ? tile(nf(F.conn.length), T('lignes en correspondance')) : ''].join('');
        const head = `<div class="mtr-head"${l.colour ? ` style="--mtr-c:${l.colour}"` : ''}><span class="mtr-head-band" aria-hidden="true"></span>`
            + `<div class="mtr-head-txt"><span class="mtr-badge">${esc(modeLabel(l.mode))}</span> <span class="mtr-badge">📍 ${esc(P.n)}</span> ${l.network && fold(l.network) !== fold(P.n) ? `<span class="mtr-badge">🏢 ${esc(l.network)}</span> ` : ''}<span class="mtr-badge ${closed ? 'is-closed' : 'is-open'}">${esc(closed ? T('Fermée') : T('Ouverte'))}</span>`
            + (F.first && F.last ? `<p class="mtr-term">${esc(F.first.name)} <span aria-hidden="true">⇄</span><span class="mtr-sr">${esc(T('jusqu’à', {ctx: 'metro'}))}</span> ${esc(F.last.name)}</p>` : '') + `</div></div>`;
        const hist = F.years.length > 1 ? `<h4 class="mtr-h">📅 ${esc(T('Comment la ligne a grandi'))}</h4><ul class="mtr-years">${F.years.map(([y, n]) => `<li><b>${esc(String(y))}</b> · ${esc(n > 1 ? T('{n} arrêts ouverts', {n: nf(n)}) : T('1 arrêt ouvert'))}</li>`).join('')}</ul>` : '';
        const conn = F.conn.length ? `<h4 class="mtr-h">🔀 ${esc(T('Correspondances', {ctx: 'metro'}))}</h4><p class="mtr-lines">${F.conn.map(chip).join(' ')}</p>` : '';
        const stops = `<h4 class="mtr-h">🚏 ${esc(F.ordered ? T('Les arrêts, dans l’ordre') : T('Les arrêts'))}</h4><ol class="mtr-route${F.ordered ? '' : ' is-loose'}"${l.colour ? ` style="--mtr-c:${l.colour}"` : ''}>${st.map((s, i) => {
            const other = s.lines.filter(x => x !== l.id).map(x => P.byLine.get(x)).filter(Boolean);
            const term = F.ordered && (i === 0 || i === st.length - 1);
            return `<li class="${term ? 'is-term' : ''}"><button type="button" class="btn-link mtr-stop" data-mtr-station="${esc(P.id)}|${esc(s.id)}">${esc(s.name)}</button>`
                + `${effOpen(s) ? ` <small class="muted">${esc(String(effOpen(s)))}</small>` : ''}${s.state === 'closed' ? ` <small class="mtr-badge is-closed">${esc(T('Fermée'))}</small>` : ''}`
                + (other.length ? `<span class="mtr-stop-conn">${other.map(o => `<span class="mtr-line mtr-line-s"${o.colour ? ` style="--mtr-c:${o.colour}"` : ''} title="${esc(lineLabel(o))}"><i aria-hidden="true"></i>${esc(o.ref || lineLabel(o))}</span>`).join('')}</span>` : '') + `</li>`; }).join('')}</ol>`;
        const body = `<div class="mtr-card mtr-linecard">${head}<div class="mtr-tiles">${tiles}</div>`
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
                const o = effOpen(s); if (!o || o > to) continue; // seulement si elle était déjà ouverte (date connue)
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
    /** spec du diagramme : une ligne par ligne choisie, ses arrêts dans l'ordre ; geo : les arrêts à leur vraie place (o.pos) */
    function metroSpec(P, lineIds, {geo = true, dates = true} = {}) {
        const ls = lineIds.map(id => P.byLine.get(id)).filter(l => l && l.stops.length > 1);
        const names = new Map(), used = new Set();
        const label = l => { let b = lineLabel(l).slice(0, 60), x = b, i = 2; while (used.has(x)) x = `${b} (${i++})`; used.add(x); return x; };
        const lines = [], rows = [];
        ls.forEach(l => { const nm = label(l); lines.push({name: nm, ...(l.colour ? {color: l.colour} : {})});
            l.stops.map(x => P.byId.get(x)).filter(Boolean).forEach(s => { const stop = s.name.slice(0, 80); names.set(stop, s); if (rows.length < 2000) rows.push({line: nm, stop, date: dates && effOpen(s) ? String(effOpen(s)) : ''}); }); });
        const o = {title: T('{v} : le réseau', {v: P.n}), pos: {}, labels: 'tilt', dates: !!dates, source: T('Source : OpenStreetMap (© les contributeurs d’OpenStreetMap, ODbL) ; Wikidata (CC0)')};
        if (geo && names.size > 1) {
            const pts = [...names.values()], lat0 = pts.reduce((a, s) => a + s.lat, 0) / pts.length, lon0 = pts.reduce((a, s) => a + s.lon, 0) / pts.length, c = Math.cos(lat0 * Math.PI / 180);
            const xs = pts.map(s => (s.lon - lon0) * c), ys = pts.map(s => -(s.lat - lat0)), span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
            const S = Math.max(600, 110 * Math.sqrt(pts.length)) / span;
            names.forEach((s, n) => { o.pos[n] = [Math.round((s.lon - lon0) * c * S), Math.round(-(s.lat - lat0) * S)]; });
        }
        return {kind: 'metro', o, lines, rows};
    }
    /** « 🚇 Un vrai réseau… » : la ville (parmi celles installées), les lignes, à leur vraie place ou non → la spec (ou une erreur si rien) */
    async function pickNetwork(spec = {}) {
        await index(); await refresh();
        const villes = installedList().filter(isVille);
        if (!ext.openDialog) throw new Error(T('La fenêtre ne peut pas s’ouvrir.'));
        if (!villes.length) {
            const some = (idx?.villes || []).filter(e => e.c === 'FR').slice(0, 6).concat((idx?.villes || []).filter(e => e.c !== 'FR').slice(0, 3));
            ext.openDialog({eyebrow: `🚇 ${T('UN VRAI RÉSEAU')}`, title: T('Aucune ville téléchargée'), submitLabel: T('Fermer'), onSubmit: () => true,
                body: `<p class="ui-hint">${esc(T('Pour dessiner un vrai réseau, télécharge d’abord le métro ou le tram d’une ville (une fois, puis sans Internet).'))}</p>${kiosk() ? `<p class="muted">${esc(T('Mode consultation : rien ne se télécharge.'))}</p>` : `<ul class="mtr-cat-list">${some.map(e => `<li class="mtr-cat-row"><span class="mtr-cat-name"><b>${esc(e.n)}</b></span><span class="mtr-cat-act">${offerHtml(e.pack)}</span></li>`).join('')}</ul><p><button type="button" class="btn-link" data-mtr-catalog>${esc(T('Toutes les villes…'))}</button></p>`}`});
            throw new Error(T('Aucune ville téléchargée : télécharge d’abord un réseau (🧰 Données → 🚇 Stations de métro, arrêts de tram et gares).'));
        }
        return new Promise((resolve, reject) => {
            let done = false;
            const lineBoxes = P => { const grp = new Map(); P.lines.filter(l => l.stops.length > 1).forEach(l => { const m = modeLabel(l.mode); if (!grp.has(m)) grp.set(m, []); grp.get(m).push(l); });
                let k = 0; const m0 = [...grp.keys()][0]; return [...grp.entries()].map(([m, ls]) => `<fieldset class="mtr-pick-grp"><legend>${esc(m)}</legend>${ls.map(l => `<label class="mtr-pick-row"><input type="checkbox" name="ln" value="${esc(l.id)}"${m === m0 && k++ < 4 ? ' checked' : ''}> ${chip(l)} <small class="muted">${esc(T('{n} arrêts', {n: l.stops.length}))}</small></label>`).join('')}</fieldset>`).join('') || `<p class="muted">${esc(T('Pas de ligne dans ce pack.'))}</p>`; };
            ext.openDialog({eyebrow: `🚇 ${T('UN VRAI RÉSEAU')}`, title: T('Dessiner un vrai réseau'), submitLabel: T('Prendre ce réseau'),
                body: `<label>${esc(T('Ville'))} <select name="pk" data-mtr-pick-city>${villes.map(id => `<option value="${esc(id)}">${esc(entryOf(id)?.n || id)}</option>`).join('')}</select></label>
                    <div data-mtr-pick-lines class="mtr-pick-lines"><p class="muted">${esc(T('Chargement…'))}</p></div>
                    <label class="mtr-pick-row"><input type="checkbox" name="geo" checked> ${esc(T('Placer les arrêts comme sur la carte (sinon : en plan simplifié)'))}</label>
                    <label class="mtr-pick-row"><input type="checkbox" name="dates" checked> ${esc(T('Écrire l’année d’ouverture de chaque arrêt'))}</label>
                    <p class="muted"><small>${esc(T('Tout reste modifiable ensuite (onglet Données). Sources : OpenStreetMap (ODbL), Wikidata (CC0).'))}</small></p>`,
                onOpen: d => { const sel = d.querySelector('[data-mtr-pick-city]'), host = d.querySelector('[data-mtr-pick-lines]');
                    const paint = () => load(sel.value).then(P => { host.innerHTML = lineBoxes(P); }).catch(e => { host.innerHTML = `<p class="error">${esc(e.message)}</p>`; });
                    sel.addEventListener('change', paint); paint(); d.addEventListener('close', () => { if (!done) reject(new Error(T('Rien n’a été pris.'))); }); },
                onSubmit: async form => { const P = await load(form.querySelector('[name=pk]').value), ids = [...form.querySelectorAll('input[name=ln]:checked')].map(i => i.value);
                    if (!ids.length) throw new Error(T('Coche au moins une ligne.'));
                    const s = metroSpec(P, ids, {geo: form.querySelector('[name=geo]').checked, dates: form.querySelector('[name=dates]').checked});
                    done = true; resolve({...spec, ...s, o: {...(spec.o?.palette ? {palette: spec.o.palette} : {}), ...s.o}}); return true; }});
        });
    }
    /** ajoute « 🚇 Un vrai réseau… » aux points de départ du plan de métro (heritage-diagram-logigramme.js) */
    function wireDiagram() {
        const K = ext.diagramRender?.KINDS, k = K?.metro; if (!k) return false;
        if (k.app?._mtr) return true;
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

    /* ─────────── 🧰 Données : trois listes (le moteur commun) ─────────── */
    const anyInstalled = async () => { await refresh(); return installed.size > 0; };
    const installHost = () => catalogDialog();
    const barHtml = () => { const ls = installedList(); return `<div class="mtr-bar" data-mtr-bar>🚇 ${esc(T('Installés :'))} ${ls.length ? ls.map(id => `<span class="mtr-chip">${esc(entryOf(id)?.n || id)}</span>`).join(' ') : '—'} <button type="button" class="btn-link" data-mtr-catalog>${kiosk() ? esc(T('Voir les villes et les pays…')) : `⤓ ${esc(T('Télécharger d’autres villes ou pays…'))}`}</button></div>`; };
    const painted = res => { const page = res?.closest?.('.ld-page'); if (!page) return; const old = page.querySelector('[data-mtr-bar]'), h = barHtml(); if (old) { if (old.outerHTML !== h) old.outerHTML = h; return; } const bar = page.querySelector('.ld-bar'); if (bar) bar.insertAdjacentHTML('beforebegin', h); };
    const SOURCE = 'OpenStreetMap (ODbL) · Wikidata (CC0) · Wikimedia Commons';
    function registerLists() {
        const L = ext.dataLists = ext.dataLists || [];
        if (L.some(d => d && d.id === 'metros_stations')) return;
        L.push({id: 'metros_stations', icon: '🚇', label: 'Stations de métro, arrêts de tram et gares (téléchargés)', group: 'Le monde', theme: 'routes', source: SOURCE, sourceUrl: 'https://www.openstreetmap.org/copyright',
            installed: anyInstalled, install: installHost, painted, load: stationRows, defaultSort: ['name', 'asc'], cards: true,
            fields: [{key: 'name', label: 'Station ou gare', type: 'text'}, {key: 'where', label: 'Ville ou pays', type: 'enum'}, {key: 'kind', label: 'Sorte', type: 'enum'}, {key: 'lines', label: 'Lignes', type: 'enum'},
                {key: 'opened', label: 'Ouverture', type: 'year'}, {key: 'closed', label: 'Fermeture', type: 'year'}, {key: 'state', label: 'Ouverte ou fermée', type: 'enum'}, {key: 'wd', label: 'Wikidata', type: 'url'}, {key: 'osm', label: 'OpenStreetMap', type: 'url'}],
            period: r => [r.opened, r.closed], geo: r => (r.lat != null ? [r.lat, r.lon] : null), open: r => stationCard(r._p, r._id), cardTitle: r => r.name});
        L.push({id: 'metros_lignes', icon: '🚇', label: 'Lignes de métro, de tram et de train (téléchargées)', group: 'Le monde', theme: 'routes', source: SOURCE, sourceUrl: 'https://www.openstreetmap.org/copyright',
            installed: anyInstalled, install: installHost, painted, load: lineRows, defaultSort: ['where', 'asc'], cards: true,
            fields: [{key: 'line', label: 'Ligne', type: 'text', html: r => `<span class="mtr-line"${HEX.test(r._c || '') ? ` style="--mtr-c:${r._c}"` : ''}><i aria-hidden="true"></i>${esc(r.line)}</span>`}, {key: 'where', label: 'Ville ou pays', type: 'enum'}, {key: 'mode', label: 'Sorte', type: 'enum'},
                {key: 'opened', label: 'Ouverture', type: 'year'}, {key: 'closed', label: 'Fermeture', type: 'year'}, {key: 'state', label: 'Ouverte ou fermée', type: 'enum'}, {key: 'stations', label: 'Arrêts', type: 'number'}, {key: 'wd', label: 'Wikidata', type: 'url'}, {key: 'osm', label: 'OpenStreetMap', type: 'url'}],
            period: r => [r.opened, r.closed], geo: r => (r.lat != null ? [r.lat, r.lon] : null), open: r => lineCard(r._p, r._id)});
        L.push({id: 'metros_trams', icon: '🚋', label: 'Tramways d’autrefois (réseaux et voies disparues)', group: 'Le monde', theme: 'routes', source: SOURCE, sourceUrl: 'https://www.wikidata.org/wiki/Wikidata:Licensing',
            installed: anyInstalled, install: installHost, painted, load: oldRows, defaultSort: ['from', 'asc'],
            fields: [{key: 'name', label: 'Tramway', type: 'text'}, {key: 'where', label: 'Lieu', type: 'enum'}, {key: 'what', label: 'Sorte', type: 'enum'}, {key: 'from', label: 'Ouverture', type: 'year'}, {key: 'to', label: 'Fermeture', type: 'year'},
                {key: 'km', label: 'Longueur (km)', type: 'number'}, {key: 'wd', label: 'Wikidata', type: 'url'}, {key: 'osm', label: 'OpenStreetMap', type: 'url'}],
            period: r => [r.from, r.to], geo: r => (r.lat != null ? [r.lat, r.lon] : null)});
    }

    /* ─────────── dans la page ─────────── */
    if (root.document) {
        root.document.addEventListener('click', ev => {
            const b = ev.target.closest?.('[data-mtr-install]'); if (b) { ev.preventDefault(); b.disabled = true; install(b.dataset.mtrInstall).finally(() => { if (b.isConnected) b.disabled = false; }); return; }
            const r = ev.target.closest?.('[data-mtr-remove]'); if (r) { ev.preventDefault(); remove(r.dataset.mtrRemove); return; }
            const c = ev.target.closest?.('[data-mtr-catalog]'); if (c) { ev.preventDefault(); root.document.querySelectorAll('dialog[open]').forEach(d => { if (d.querySelector('[data-mtr-catalog]') === c || d.contains(c)) d.close(); }); catalogDialog(); return; }
            const s = ev.target.closest?.('[data-mtr-station]'); if (s) { ev.preventDefault(); const [p, id] = String(s.dataset.mtrStation).split('|'); stationCard(p, id); return; }
            const pl = ev.target.closest?.('[data-mtr-plan]'); if (pl) { ev.preventDefault(); openPlan(pl.dataset.mtrPlan, String(pl.dataset.mtrLines || '').split(',').filter(Boolean)).catch(e => A().toast?.(e.message, 'error')); }
        });
        root.addEventListener?.('lcnda:installs-changed', () => { setTimeout(() => refresh().then(d => { if (d) changed(); }), 0); });
        let pending = 0;
        const schedule = () => { if (pending) return; pending = setTimeout(() => { pending = 0; wireDiagram(); decoratePerson().catch(() => {}); }, 220); };
        const boot = () => { registerLists(); wireDiagram(); setTimeout(ensure, 1500); try { new MutationObserver(schedule).observe(root.document.documentElement, {childList: true, subtree: true}); } catch (_) {} };
        if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot, {once: true}); else boot();
    }
    ext.metros = {index, refresh, installedList, isInstalled, packName, approx, entryOf, load, loadAll, normalize, offerHtml, install, remove, catalogDialog, stationCard, lineCard,
        nearPlace, nearLife, metroSpec, pickNetwork, stationRows, lineRows, oldRows, wireDiagram, registerLists, PACK_RE};
})(typeof window !== 'undefined' ? window : globalThis);
