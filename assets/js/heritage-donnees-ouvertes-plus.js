/**
 * LCNDA — 🧭 Données ouvertes en plus (maquette validée docs/design/donnees-ouvertes-plus.html) : les écrans, chargés à la demande
 * (LCNDA_LAZY « donneesOuvertesPlus », app-a-la-demande.js ; le petit fichier toujours chargé est app-donnees-ouvertes-plus.js).
 *
 *  👤 Fiche d'une personne (bloc « 🧭 Données ouvertes en plus ») : 👑 qui gouvernait à sa naissance, à son mariage, à sa mort ;
 *     🌪️ les grandes tempêtes de sa vie près de ses lieux ; 🚂 gares et lignes fermées près de chez elle ; 🧑‍🏭 ses métiers classés (HISCO) ;
 *     🏠 l'âge de ses maisons (BDNB) ; 🗣️ le nom de son village en langue régionale ; 🔊 écouter le nom (Lingua Libre, sur un clic) ;
 *     📰 la presse ancienne des pays où elle a vécu (lien, et « commune date » dans le presse-papiers).
 *  🏘 Fiche d'un village, monographie : noms régionaux, 🔊, tempêtes, chemins de fer.
 *  📋 Listes : 📚 Livres libres (étagère ; ⤓ « Ajouter à ma liseuse »), 👑 Qui gouvernait ?, 🗣️ Noms en langues régionales,
 *     🧑‍🏭 Métiers classés (HISCO), 🏠 Âge des maisons — et les listes de données (tempêtes, lignes, régimes, livres).
 *  🗺 Cartes : tempêtes, lignes du réseau ferré (statut), gares fermées.   ⚙️ Réglages → 🧭 Données ouvertes en plus.
 * Hors ligne : les paquets assets/data/dop-*.json.gz (Wikidata CC0, SNCF Réseau ODbL, HISCO selon sa licence) et th-osm-gares (OSM ODbL) ;
 * la BDNB (Licence Ouverte 2.0) par département, installée à la demande (grand pack ty-bdnb_d…).
 * En ligne SEULEMENT sur un clic, jamais pour un invité ni en consultation (lib/donnees_ouvertes_plus.php) : noms régionaux de Wikidata,
 * enregistrements de Lingua Libre (licence lue pour chaque fichier), export EPUB de Wikisource. Une personne vivante ou confidentielle : rien.
 * localStorage « genealogie-donnees-ouvertes-plus ». Essai : tests/test-donnees-ouvertes-plus.js
 */
(function (root) {
    'use strict';
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const C = root.LCNDA_DOP_CORE;
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const esc = v => (A().escapeHtml ? A().escapeHtml(String(v ?? '')) : String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])));
    const api = (a, q = {}) => A().api(a, q);
    const post = async (a, body = {}) => { const r = await A().api(a, {}, {method: 'POST', body}); return r && typeof r === 'object' && r.result && typeof r.result === 'object' ? r.result : r; };
    const toast = (m, k) => A().toast?.(m, k);
    const guest = () => !!(root.document?.body?.classList.contains('is-kiosk') || root.document?.body?.classList.contains('is-lan-guest') || root.LCNDA_GUEST || root.document?.documentElement?.classList.contains('base-readonly'));
    const nf = n => Number(n || 0).toLocaleString('fr-FR');
    const link = (u, label) => { const s = C.safeUrl(u); return s ? (UI().extLink ? UI().extLink(s, label) : `<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`) : esc(label); };
    const wd = q => (/^Q\d+$/.test(String(q || '')) ? `https://www.wikidata.org/wiki/${q}` : '');
    const emptyLine = (t, icon = 'ℹ️') => (A().empty ? A().empty(t, {icon}) : `<p class="muted">${esc(t)}</p>`);
    const spinner = t => (UI().spinner ? UI().spinner(t) : `<p class="muted">${esc(t)}</p>`);
    const row = (icon, html, src, extra = '') => `<div class="hist-row dop-row"><span class="hist-i" aria-hidden="true">${icon}</span><div class="hist-t"><p>${html}</p>${extra}${src ? `<small class="hist-src">${esc(T('Source :'))} ${src}</small>` : ''}</div></div>`;
    const more = (html, n) => (html ? `<details class="dop-more"><summary>${esc(T('▸ plus'))}${n ? ` <small class="muted">(${nf(n)})</small>` : ''}</summary>${html}</details>` : '');
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const dayTxt = iso => { const s = C.isoOf(iso); if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return s.endsWith('-07-01') && !/\d{1,2}[/. ]/.test(String(iso)) && /^\D*\d{4}\D*$/.test(String(iso)) ? String(y) : `${d === 1 ? '1er' : d} ${T(MONTHS[m - 1])} ${y}`; };
    const yearsTxt = (s, e) => [String(s || '').slice(0, 4), String(e || '').slice(0, 4)].filter(Boolean).join('–');

    /* ═════════════ réglages ═════════════ */
    const KEY = 'genealogie-donnees-ouvertes-plus';
    const PARTS = [
        ['regnes', '👑 Qui gouvernait ?', 'À sa naissance, à son mariage, à sa mort : le souverain ou le chef de l’État, le régime, l’an du règne (Wikidata, faits seulement).'],
        ['tempetes', '🌪️ Grandes tempêtes', 'Les grandes tempêtes de sa vie passées près de ses lieux (Wikidata).'],
        ['trains', '🚂 Chemins de fer d’autrefois', 'Les gares fermées et les lignes fermées ou déposées près de chez elle (OpenStreetMap, SNCF Réseau).'],
        ['hisco', '🧑‍🏭 Métiers classés (HISCO)', 'Ses métiers rangés dans la classification internationale des métiers anciens.'],
        ['maison', '🏠 Âge de la maison', 'L’année de construction de ses maisons, d’après l’adresse (BDNB, pack du département à installer).'],
        ['noms', '🗣️ Noms en langue régionale', 'Le nom de ses villages en breton, occitan, basque, alsacien, corse… (Wikidata).'],
        ['audio', '🔊 Prononciation', 'Un bouton pour écouter le nom d’un lieu (Lingua Libre, sur un clic, jamais pour un invité).'],
        ['presse', '📰 Presse ancienne de 6 pays', 'Bavière, Finlande, Norvège, Suède, Danemark, Tchéquie : le site, et la commune et la date dans le presse-papiers.'],
        ['livres', '📚 Livres libres', 'L’étagère des livres libres de droits dans les listes et dans la liseuse.']];
    const KMS = [[50, '✓ seulement les tempêtes qui ont touché ses lieux · ✗ en oublie quand la tempête n’a qu’un point dans Wikidata'],
        [150, '✓ le bon compromis · ✗ quelques tempêtes passées un peu loin'], [300, '✓ n’en oublie presque aucune · ✗ des tempêtes qui ne l’ont pas touché']];
    const settings = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { s = {}; } return {...Object.fromEntries(PARTS.map(p => [p[0], true])), km: 150, ...s}; };
    const on = k => settings()[k] !== false;
    const radius = () => (KMS.some(k => k[0] === Number(settings().km)) ? Number(settings().km) : 150);
    const saveSettings = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {} };

    /* ═════════════ les paquets (lus une fois, à la demande) ═════════════ */
    const DATA_V = 1;
    const FILES = {regnes: 'dop-regnes', tempetes: 'dop-tempetes', noms: 'dop-noms-regionaux', livres: 'dop-livres', sncf: 'dop-sncf-lignes', hisco: 'dop-hisco', gares: 'th-osm-gares', pouvoir: 'dp-pouvoir'};
    const data = {};
    async function readMaybeGz(r) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') throw new Error(T('Ce navigateur ne sait pas ouvrir ces fichiers.'));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    function load(kind) {
        if (!FILES[kind]) return Promise.resolve(null);
        if (!data[kind]) data[kind] = fetch(`assets/data/${FILES[kind]}.json.gz?v=${DATA_V}`, {credentials: 'same-origin'})
            .then(r => (r.status === 404 || !r.ok ? null : readMaybeGz(r)))
            .then(f => (f ? {meta: f, rows: !Array.isArray(f.rows) ? [] : f.fields ? C.table(f) : f.rows} : null))
            .catch(() => { delete data[kind]; return null; });
        return data[kind];
    }
    const rowsOf = kind => load(kind).then(D => D || {meta: {}, rows: [], missing: true});

    /* ═════════════ la personne ═════════════ */
    const lifeMemo = new Map();
    const lifeOf = id => { const H = ext.histoireAutour; if (H?.lifeOf) return H.lifeOf(id); if (!lifeMemo.has(id)) lifeMemo.set(id, api('ha_life', {id}).catch(e => { lifeMemo.delete(id); throw e; })); return lifeMemo.get(id); };
    const isDead = life => C.num(life?.person?.death) !== null || (life?.events || []).some(e => ['DEAT', 'BURI', 'CREM'].includes(String(e.tag || '').toUpperCase()));
    const past = life => isDead(life) || (C.num(life?.person?.birth) !== null && life.person.birth < C.NOW - 110);
    const ccOfEvent = e => (e.insee ? 'FR' : C.countryCode(e.country, true));
    const placesOf = life => (life?.events || []).filter(e => C.okLL(e)).map(e => ({lat: Number(e.lat), lon: Number(e.lon), name: e.place || '', cc: ccOfEvent(e), year: C.num(e.year), tag: String(e.tag || '').toUpperCase(), insee: e.insee || '', country: e.country || ''}));
    const KEY_EVENTS = [['BIRT', 'À sa naissance'], ['BAPM', 'À son baptême'], ['MARR', 'À son mariage'], ['DEAT', 'À sa mort'], ['BURI', 'À son inhumation']];

    /* ─────────── 👑 qui gouvernait ─────────── */
    async function rulersPacks() { const [dp, rg] = await Promise.all([rowsOf('pouvoir'), rowsOf('regnes')]); return {dp: dp.missing ? null : dp.meta, regnes: rg.missing ? null : rg.meta}; }
    const rulerTxt = r => `<b>${esc(r.name)}</b>${r.title ? ` <small class="muted">(${esc(r.state ? `${r.title}, ${r.state}` : r.title)})</small>` : r.state ? ` <small class="muted">(${esc(r.state)})</small>` : ''}${r.regnal ? ` · ${esc(T('an {n} du règne', {n: String(r.regnal)}))}` : ''} ${r.q ? link(wd(r.q), 'Wikidata') : ''}`;
    async function partRegnes(life) {
        const P = await rulersPacks(); if (!P.dp && !P.regnes) return '';
        const seen = new Set(), lines = [];
        for (const [tag, label] of KEY_EVENTS) {
            const e = (life.events || []).find(x => String(x.tag || '').toUpperCase() === tag && (x.date || x.date_text || x.year));
            if (!e || seen.has(tag === 'BAPM' ? 'BIRT' : tag === 'BURI' ? 'DEAT' : tag)) continue;
            seen.add(tag === 'BAPM' ? 'BIRT' : tag === 'BURI' ? 'DEAT' : tag);
            const cc = ccOfEvent(e), when = e.date || e.date_text || e.year;
            const R = C.rulersAt(P, cc, when); if (!R.rulers.length && !R.regime) continue;
            lines.push(`<li><b>${esc(T(label))}</b> <small class="muted">(${esc([dayTxt(when), T(C.COUNTRY_FR[cc] || cc)].filter(Boolean).join(', '))})</small> : ${R.rulers.map(rulerTxt).join(' ; ') || '—'}${R.regime ? ` · ${esc(T('régime : {r}', {r: R.regime.n}))}` : ''}</li>`);
        }
        if (!lines.length) return '';
        return row('👑', esc(T('Qui gouvernait ?')), `${link('https://www.wikidata.org/wiki/Wikidata:Copyright', 'Wikidata')} (CC0)`, `<ul class="hist-ul dop-ul">${lines.join('')}</ul>`);
    }

    /* ─────────── 🌪️ tempêtes ─────────── */
    const stormLi = x => `<li>🌪️ <b>${esc(dayTxt(x.s.d))}</b> · ${esc(x.s.n)}${x.near ? ` <small class="muted">(${esc(x.near.km < 1 ? T('sur place') : T('à {n} km de {p}', {n: String(Math.round(x.near.km)), p: x.near.place}))})</small>` : ''}${C.num(x.s.dead) ? ` · ${esc(T('{n} morts', {n: nf(x.s.dead)}))}` : ''} ${link(x.s.w || wd(x.s.q), x.s.w ? 'Wikipédia' : 'Wikidata')}</li>`;
    async function partTempetes(life) {
        const D = await rowsOf('tempetes'); if (!D.rows.length) return '';
        const by = C.num(life.person?.birth), dy = C.num(life.person?.death);
        const ys = (life.events || []).map(e => C.num(e.year)).filter(y => y !== null);
        const list = C.stormsFor(D.rows, placesOf(life), by ?? (ys.length ? Math.min(...ys) : null), dy ?? (by !== null ? by + 90 : ys.length ? Math.max(...ys) : null), radius());
        if (!list.length) return '';
        return row('🌪️', T('{n} grandes tempêtes de sa vie sont passées près de ses lieux.', {n: nf(list.length)}), `${link('https://www.wikidata.org/wiki/Q81054', 'Wikidata')} (CC0)`, `<ul class="hist-ul dop-ul">${list.slice(0, 12).map(stormLi).join('')}</ul>`);
    }

    /* ─────────── 🚂 chemins de fer ─────────── */
    async function railNear(lat, lon, maxKm = 3) {
        const [G, S] = await Promise.all([rowsOf('gares'), rowsOf('sncf')]);
        const st = C.stationsNear(G.rows.map(r => ({...r, lat: r.lat, lon: r.lon})), lat, lon, maxKm, 5);
        // une ligne est coupée en tronçons (un par statut) : le plus proche de chaque ligne et de chaque statut
        const vu = new Set(), ln = C.linesNear(S.rows.filter(r => C.statutOf(r.statut).gone), lat, lon, maxKm).filter(x => { const k = `${x.r.code || x.r.n}|${C.statutOf(x.r.statut).label}`; return !vu.has(k) && vu.add(k); }).slice(0, 5);
        return {st, ln, G, S};
    }
    const osmUrl = id => { const m = /^([nwr])(\d+)$/.exec(String(id || '')); return m ? `https://www.openstreetmap.org/${{n: 'node', w: 'way', r: 'relation'}[m[1]]}/${m[2]}` : ''; };
    const kmTxt = n => (n < 0.5 ? T('sur place') : T('à {n} km', {n: Number(n.toFixed(1))}));
    const lineName = r => r.n || (r.code ? T('Ligne {c}', {c: r.code}) : '?'), lineWiki = r => (r.w ? `https://fr.wikipedia.org/wiki/${encodeURIComponent(String(r.w).replace(/ /g, '_'))}` : '');
    const railHtml = ({st, ln}, name) => {
        const li = [...st.map(x => `<li>🚉 <b>${esc(x.r.n || T('gare sans nom'))}</b> <small class="muted">(${esc([x.r.k === 'halte' ? T('halte fermée') : T('gare fermée'), kmTxt(x.km), x.r.to ? T('fermée en {y}', {y: String(x.r.to)}) : ''].filter(Boolean).join(' · '))})</small> ${link(osmUrl(x.r.osm), 'OpenStreetMap')}</li>`),
            ...ln.map(x => `<li>🛤 <b>${esc(lineName(x.r))}</b> <small class="muted">(${esc([T(C.statutOf(x.r.statut).label), x.r.y ? T('ouverte en {y}', {y: String(x.r.y)}) : '', x.r.n && x.r.code ? T('ligne {c}', {c: x.r.code}) : '', kmTxt(x.km)].filter(Boolean).join(' · '))})</small>${lineWiki(x.r) ? ` ${link(lineWiki(x.r), T('Wikipédia'))}` : ''}</li>`)];
        if (!li.length) return '';
        const src = [st.length ? `${link('https://www.openstreetmap.org/copyright', '© les contributeurs d’OpenStreetMap')} (ODbL)` : '', ln.length ? `${link('https://www.data.gouv.fr/datasets/lignes-par-statut', 'SNCF Réseau — Lignes par statut')} (ODbL)${ln.some(x => x.r.n) ? ` ; ${link('https://www.wikidata.org/wiki/Property:P1671', 'Wikidata')} (CC0)` : ''}` : ''].filter(Boolean).join(' ; ');
        return row('🚂', T('Près de {p}, des gares et des lignes de chemin de fer aujourd’hui fermées.', {p: `<b>${esc(name)}</b>`}), src, `<ul class="hist-ul dop-ul">${li.join('')}</ul>`);
    };
    async function partTrains(life) {
        const pl = placesOf(life).filter(p => p.cc === 'FR'), seen = new Set(), out = [];
        for (const p of pl) { const k = `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`; if (seen.has(k)) continue; seen.add(k); const h = railHtml(await railNear(p.lat, p.lon), p.name); if (h) out.push(h); if (out.length >= 3) break; }
        return out.join('');
    }

    /* ─────────── 🧑‍🏭 HISCO ─────────── */
    let hiscoIdx = null, tradesP = null;
    async function hiscoIndex() { if (hiscoIdx) return hiscoIdx; const D = await rowsOf('hisco'); if (D.missing) return null; hiscoIdx = C.hiscoIndex(D.meta); return hiscoIdx; }
    const trades = () => (tradesP ||= fetch('assets/data/metiers-anciens.json', {credentials: 'same-origin'}).then(r => (r.ok ? r.json() : null)).catch(() => null));
    const tradeOf = async t => { const M = await trades(); const f = C.fold(t); return (M?.trades || []).find(x => C.fold(x.name) === f || (x.fem && C.fold(x.fem) === f)) || null; };
    const HISCO_URL = 'https://iisg.amsterdam/en/data/data-websites/history-of-work';
    async function hiscoLine(t) {
        const idx = await hiscoIndex(), h = idx ? C.hiscoLookup(idx, t, 'fr') : null, tr = await tradeOf(t);
        const trade = tr ? ` <button type="button" class="button small secondary" data-dop-trade="${esc(tr.key)}">🛠️ ${esc(T('le métier ancien'))}</button>` : '';
        return `<li>🧑‍🏭 <b>${esc(t)}</b>${h ? ` · ${esc(T('HISCO {c}', {c: h.code}))} <small class="muted">(${esc(T(h.group))})</small>` : ''}${trade}</li>`;
    }
    async function partHisco(life) {
        const jobs = (life.jobs || []).map(j => j.text).filter(Boolean).slice(0, 8); if (!jobs.length) return '';
        const idx = await hiscoIndex();
        const lis = await Promise.all(jobs.map(hiscoLine));
        const lic = idx ? (await rowsOf('hisco')).meta.licence || '' : T('lien seulement : licence pas encore vérifiée');
        const src = idx ? `${link('https://dataverse.nl/dataset.xhtml?persistentId=doi:10.34894/TCFH8N', 'HISCO — HSN')} (${esc(lic)})` : `${link(HISCO_URL, 'HISCO — History of Work')} (${esc(lic)})`;
        return row('🧑‍🏭', esc(T('Ses métiers, et leur place dans la classification HISCO.')), src, `<ul class="hist-ul dop-ul">${lis.join('')}</ul>`);
    }

    /* ─────────── 🏠 âge de la maison ─────────── */
    const VERDICT = {yes: '✓ la maison existait déjà', maybe: '≈ la maison venait d’être bâtie', no: '✗ la maison n’existait pas encore : celle d’aujourd’hui l’a remplacée', unknown: ''};
    const matter = (phrase, raw) => { const l = C.materials(raw).map(x => T(x, {ctx: 'matériau'})); return l.length ? T(phrase, {m: l.join(', ')}) : ''; };
    function houseLi(r) {
        const m = r.match, when = r.year ? String(r.year) : '';
        if (!r.insee) return `<li>🏠 ${esc(r.address)} <small class="muted">(${esc(T('commune sans code INSEE : impossible de chercher'))})</small></li>`;
        if (!r.installed) return `<li>🏠 ${esc(r.address)}, ${esc(r.place)} <small class="muted">(${esc(T('pack du département {d} pas installé', {d: r.dep || '?'}))})</small></li>`;
        if (!m) return `<li>🏠 ${esc(r.address)}, ${esc(r.place)} <small class="muted">(${esc(T('adresse pas trouvée dans la BDNB'))})</small></li>`;
        if (m.street_only) return `<li>🏠 ${esc(r.address)}, ${esc(r.place)} : ${esc(T('numéro pas trouvé ; dans cette rue, {n} bâtiments, le plus ancien de {y}', {n: nf(m.buildings), y: String(m.oldest ?? '?')}))}</li>`;
        const v = C.houseVerdict(m.year, r.year);
        const bits = [m.year ? T('bâtie vers {y}', {y: String(m.year)}) : T('année de construction inconnue'), m.surface ? T('{area} m² au sol', {area: nf(m.surface)}) : '', m.niveaux ? T('{n} niveaux', {n: String(m.niveaux)}) : '', matter('murs : {m}', m.mur), matter('toit : {m}', m.toit)].filter(Boolean);
        return `<li>🏠 <b>${esc(r.address)}</b>, ${esc(r.place)}${when ? ` <small class="muted">(${esc(T(r.label || r.tag))} ${esc(when)})</small>` : ''} : ${esc(bits.join(' · '))}${VERDICT[v] ? ` — <b>${esc(T(VERDICT[v]))}</b>` : ''}</li>`;
    }
    /** une commune écrite à la main (son nom ou son code INSEE) → [{insee, name}] : ce nom exactement, sinon les noms qui commencent ainsi (24 au plus) */
    async function townsOf(text) {
        const I = await ext.paysMemoire?.data?.('communes').catch(() => null), code = String(text).trim().toUpperCase();
        if (/^\d[\dAB]\d{3}$/.test(code)) return [{insee: code, name: I?.c?.[code]?.[0] || code}];
        if (!I) return [];
        const f = ext.paysMemoire.fold(String(text).replace(/\s*\(.*$/, '')), dep = (String(text).match(/\((\d[\dAB]\d?)\)/) || [])[1] || '';
        const codes = I.names.get(f) || (f.length < 3 ? [] : [...I.names].filter(([k]) => k.startsWith(f)).slice(0, 24).flatMap(([, l]) => l));
        return codes.filter(c => !dep || C.depOfInsee(c) === dep).sort().slice(0, 24).map(c => ({insee: c, name: I.c[c][0]}));
    }
    const installBtn = (need) => (guest() || !Object.keys(need || {}).length || !ext.grandsPacks?.install ? '' : Object.entries(need).slice(0, 4).map(([id, dep]) => `<button type="button" class="button small secondary" data-dop-bdnb-install="${esc(id)}">📦 ${esc(T('Installer le département {d} (BDNB)', {d: dep}))}</button> <span class="muted" data-gp-progress="${esc(id)}"></span>`).join(' '));
    async function partMaison(life) {
        const id = Number(life.person?.id); if (!id) return '';
        let d; try { d = await api('dop_house', {person_id: id}); } catch (_) { return ''; }
        const rows = (d?.rows || []).filter(r => r.address); if (!rows.length) return '';
        return row('🏠', esc(T('L’âge de ses maisons, d’après leur adresse.')), `${link('https://www.data.gouv.fr/datasets/base-de-donnees-nationale-des-batiments/', 'CSTB — BDNB')} (${esc(T('Licence Ouverte 2.0'))})`,
            `<ul class="hist-ul dop-ul">${rows.slice(0, 10).map(houseLi).join('')}</ul>${installBtn(d.need)}<small class="muted dop-hyp">${esc(T('L’année vient surtout des fichiers fonciers : souvent une estimation. Une adresse a pu changer de numéro.'))}</small>`);
    }

    /* ─────────── 🗣️ noms régionaux et 🔊 ─────────── */
    async function regionalNames(insee, name) {
        const D = await rowsOf('noms');
        if (!D.missing) return {names: C.regionalOf(D.meta, {insee, name}), from: 'pack'};
        if (!insee) return {names: [], from: ''};
        try { const c = await api('dop_cache', {kind: 'names', key: insee}); if (c?.cached) return {names: Object.entries(c.names || {}).map(([lang, n]) => ({lang, label: C.REG_LANGS[lang] || lang, name: n})), from: 'cache', q: c.q}; } catch (_) {}
        return {names: [], from: '', canAsk: !guest()};
    }
    const audioBtn = (word, lang = 'fra') => (guest() || !on('audio') || !word ? '' : `<button type="button" class="button small secondary dop-audio" data-dop-audio="${esc(word)}" data-dop-lang="${esc(lang)}" title="${esc(T('Écouter (Lingua Libre, sur Internet)'))}">🔊 ${esc(T('Écouter'))}</button>`);
    const LANG3 = {br: 'bre', oc: 'oci', eu: 'eus', ca: 'cat', co: 'cos', gsw: 'gsw', frp: 'frp', pcd: 'pcd', wa: 'wln', de: 'deu', it: 'ita'};
    async function namesHtml(insee, name) {
        const R = await regionalNames(insee, name);
        const ask = !R.names.length && R.canAsk && insee ? `<button type="button" class="button small secondary" data-dop-wdnames="${esc(insee)}">🔍 ${esc(T('Chercher sur Wikidata'))}</button>` : '';
        if (!R.names.length && !ask) return '';
        const li = R.names.map(n => `<li>🗣️ <b>${esc(n.name)}</b> <small class="muted">(${esc(T(n.label))})</small> ${LANG3[n.lang] ? audioBtn(n.name, LANG3[n.lang]) : ''}</li>`).join('');
        return row('🗣️', `${T('{p} dans les langues régionales.', {p: `<b>${esc(String(name || '').split(',')[0])}</b>`})} ${audioBtn(String(name || '').split(',')[0])}`,
            `${link('https://www.wikidata.org/wiki/Wikidata:Copyright', 'Wikidata')} (CC0) · ${link('https://www.fr.brezhoneg.bzh/', 'KerOfis')} (${esc(T('breton officiel, en lien'))})`,
            `${li ? `<ul class="hist-ul dop-ul" data-dop-names="${esc(insee || '')}">${li}</ul>` : ''}${ask}<div data-dop-audio-out></div>`);
    }
    async function partNoms(life) {
        const e = (life.events || []).find(x => ['BIRT', 'BAPM'].includes(String(x.tag || '').toUpperCase()) && (x.insee || x.place)) || (life.events || []).find(x => x.insee);
        return e ? namesHtml(e.insee || '', e.place || '') : '';
    }

    /* ─────────── 📰 presse ─────────── */
    function pressHtml(events) {
        const list = C.pressFor(events); if (!list.length) return '';
        const btn = s => `<li>${s.icon} ${link(s.home, T(s.label))} <button type="button" class="button small secondary" data-dop-copy="${esc(s.copy)}" title="${esc(T('Copier « {t} » pour le coller dans la recherche du site', {t: s.copy}))}">⧉ ${esc(T('Copier « {t} »', {t: s.copy}))}</button></li>`;
        return row('📰', esc(T('Journaux anciens des pays où elle a vécu : le site s’ouvre, la commune et la date se collent dans sa recherche.')), esc(T('liens seulement (chaque site a ses conditions)')),
            `<ul class="hist-ul dop-ul">${list.map(btn).join('')}</ul>`);
    }
    async function partPresse(life) { return pressHtml((life.events || []).map(e => ({country: e.insee ? 'France' : e.country, place_name: e.place, date_text: e.date || e.date_text || e.year}))); }

    const JOBS = {regnes: partRegnes, tempetes: partTempetes, trains: partTrains, hisco: partHisco, maison: partMaison, noms: partNoms, presse: partPresse};
    const PERSON_PARTS = ['regnes', 'tempetes', 'trains', 'hisco', 'maison', 'noms', 'presse'];
    async function personInto(host, id, opts = {}) {
        const s = settings(), want = (opts.parts || PERSON_PARTS).filter(k => opts.force || s[k]);
        if (!want.length) { host.innerHTML = ''; return 0; }
        let life; try { life = opts.life || await lifeOf(id); } catch (_) { host.innerHTML = ''; return 0; }
        if (!life?.ok || life.person?.kind === 'animal') { host.innerHTML = ''; return 0; }
        const priv = !!opts.private || life.person?.living_status === 'living' || Number(life.person?.is_private) === 1;
        if (priv || !past(life)) { host.innerHTML = ''; return 0; }
        const html = await Promise.all(want.filter(k => JOBS[k]).map(k => Promise.resolve().then(() => JOBS[k](life)).catch(e => { console.error(e); return ''; })));
        if (!host.isConnected && !opts.detached) return 0;
        const out = html.filter(Boolean);
        host.innerHTML = out.length ? `<div class="hist-life dop-life">${out.join('')}</div>` : '';
        return out.length;
    }

    /* ═════════════ le lieu ═════════════ */
    const PLACE_KINDS = ['noms', 'tempetes', 'trains'];
    async function placePart(kind, place) {
        const lat = C.num(place?.lat ?? place?.latitude), lon = C.num(place?.lon ?? place?.longitude), name = String(place?.name || '').split(',')[0];
        if (kind === 'noms') return namesHtml(place.insee || '', name);
        if (lat === null || lon === null || (lat === 0 && lon === 0)) return '';
        if (kind === 'tempetes') {
            const D = await rowsOf('tempetes'); if (!D.rows.length) return '';
            const list = C.stormsFor(D.rows, [{lat, lon, name, cc: 'FR'}], 1500, C.NOW, radius()).filter(x => x.near);
            return list.length ? row('🌪️', list.length === 1 ? T('Une grande tempête est passée près d’ici depuis 1500.') : T('{n} grandes tempêtes sont passées près d’ici depuis 1500.', {n: nf(list.length)}), `${link('https://www.wikidata.org/wiki/Q81054', 'Wikidata')} (CC0)`, more(`<ul class="hist-ul dop-ul">${list.map(stormLi).join('')}</ul>`, list.length)) : '';
        }
        if (kind === 'trains') return railHtml(await railNear(lat, lon), name);
        return '';
    }
    async function placeInto(host, place, opts = {}) {
        const s = settings(), kinds = (opts.parts || PLACE_KINDS).filter(k => opts.force || s[k]);
        const parts = await Promise.all(kinds.map(k => placePart(k, place).catch(e => { console.error(e); return ''; })));
        if (!host.isConnected && !opts.detached) return 0;
        const html = parts.filter(Boolean);
        host.innerHTML = html.length ? `<section class="maintenance-panel dop-panel"><h3>${esc(T('🧭 Données ouvertes en plus'))}</h3><div class="hist-life dop-life">${html.join('')}</div></section>` : '';
        return html.length;
    }

    /* ═════════════ les clics (une fois) ═════════════ */
    let audioEl = null;
    async function playAudio(b) {
        if (guest()) return;
        const word = b.dataset.dopAudio, lang = b.dataset.dopLang || 'fra';
        b.disabled = true; const was = b.textContent; b.textContent = `🔊 ${T('…')}`;
        try {
            const r = await post('dop_audio', {word, lang});
            if (r?.error) throw new Error(r.error);
            const out = b.closest('.hist-t, .dop-page')?.querySelector('[data-dop-audio-out]');
            if (!r?.file) { toast(T('Aucun enregistrement libre de « {w} » sur Lingua Libre.', {w: word})); if (out) out.innerHTML = ''; return; }
            if (out) out.innerHTML = `<small class="muted">${esc(T('« {w} » lu par {a}', {w: word, a: r.artist || r.speaker || '?'}))} · ${esc(r.licence)} · ${link(r.page, 'Wikimedia Commons')} (Lingua Libre)</small>`;
            audioEl ||= new Audio();
            audioEl.src = `api.php?action=dop_audio_file&f=${encodeURIComponent(r.file)}`;
            await audioEl.play().catch(() => {});
        } catch (e) { toast(T('L’enregistrement n’a pas pu venir : {e}', {e: e?.message || String(e)}), 'error'); }
        finally { b.disabled = false; b.textContent = was; }
    }
    async function askNames(b) {
        if (guest()) return;
        b.disabled = true;
        try {
            const r = await post('dop_wd_names', {insee: b.dataset.dopWdnames});
            if (r?.error || r?.offline) throw new Error(r.error || r.message);
            const names = Object.entries(r?.names || {});
            if (!names.length) { b.replaceWith(Object.assign(document.createElement('small'), {className: 'muted', textContent: T('Wikidata ne connaît pas de nom régional pour cette commune.')})); return; }
            const ul = document.createElement('ul'); ul.className = 'hist-ul dop-ul';
            ul.innerHTML = names.map(([lang, n]) => `<li>🗣️ <b>${esc(n)}</b> <small class="muted">(${esc(T(C.REG_LANGS[lang] || lang))})</small> ${LANG3[lang] ? audioBtn(n, LANG3[lang]) : ''}</li>`).join('');
            b.replaceWith(ul);
        } catch (e) { b.disabled = false; toast(T('La recherche n’a pas marché : {e}', {e: e?.message || String(e)}), 'error'); }
    }
    async function copyText(t) {
        try { await navigator.clipboard.writeText(t); toast(T('« {t} » copié : colle-le dans la recherche du site.', {t})); }
        catch (_) { toast(T('Copie impossible : écris « {t} » dans la recherche du site.', {t})); }
    }
    if (root.document && !root.__dopClicks) {
        root.__dopClicks = true;
        document.addEventListener('click', e => {
            const a = e.target.closest?.('[data-dop-audio]'); if (a) { e.preventDefault(); playAudio(a); return; }
            const n = e.target.closest?.('[data-dop-wdnames]'); if (n) { e.preventDefault(); askNames(n); return; }
            const c = e.target.closest?.('[data-dop-copy]'); if (c) { e.preventDefault(); copyText(c.dataset.dopCopy); return; }
            const t = e.target.closest?.('[data-dop-trade]'); if (t) { e.preventDefault(); ext.oldTrade?.open?.(t.dataset.dopTrade); return; }
            const i = e.target.closest?.('[data-dop-bdnb-install]'); if (i) { e.preventDefault(); if (guest()) return; i.disabled = true; // installé : la fiche ouverte montre tout de suite ses maisons
                Promise.resolve(ext.grandsPacks?.install?.(i.dataset.dopBdnbInstall)).then(ok => { if (ok && A().state?.module === 'personnes') ext.refreshView?.(); }).finally(() => { if (i.isConnected) i.disabled = false; }); return; }
            const bk = e.target.closest?.('[data-dop-book]'); if (bk) { e.preventDefault(); addBook(bk); return; }
            const ob = e.target.closest?.('[data-dop-open-book]'); if (ob) { e.preventDefault(); ext.i2aOpen?.('i2a_livres', {book: Number(ob.dataset.dopOpenBook)}); return; }
        });
    }

    /* ═════════════ 📚 livres libres ═════════════ */
    let booksAdded = {};
    async function addBook(b) {
        if (guest()) { toast(T('Mode consultation : rien ne se télécharge.'), 'error'); return; }
        const D = await rowsOf('livres'); const bk = D.rows.find(x => x.id === b.dataset.dopBook); if (!bk || bk.src !== 'ws') return;
        b.disabled = true; const was = b.textContent; b.textContent = `⤓ ${T('…')}`;
        try {
            const r = await post('dop_book_fetch', {lang: bk.lang, page: bk.page, title: bk.title, author: bk.author});
            if (r?.error) throw new Error(r.error);
            booksAdded[bk.id] = r.id;
            b.outerHTML = `<button type="button" class="button small" data-dop-open-book="${Number(r.id)}">📖 ${esc(T('Ouvrir dans Ma liseuse'))}</button>`;
            const undo = async () => { if (!r.dup) await post('dop_book_undo', {id: r.id}).catch(() => {}); delete booksAdded[bk.id]; ext.lists?.dop_livres?.(); };
            const msg = r.dup ? T('« {t} » était déjà dans Ma liseuse.', {t: bk.title}) : T('📖 « {t} » est dans Ma liseuse.', {t: bk.title});
            A().undoToast ? A().undoToast(msg, {undo, icon: '📚'}) : toast(msg, 'success');
        } catch (e) { b.disabled = false; b.textContent = was; toast(T('Le livre n’a pas pu venir : {e}', {e: e?.message || String(e)}), 'error'); }
    }
    const THEMES = [['', 'Tous'], ['village', 'Village et campagne'], ['metiers', 'Métiers'], ['memoires', 'Mémoires et souvenirs'], ['guerre', 'Guerre'], ['voyage', 'Voyages'], ['enfance', 'Enfance et école'], ['histoire', 'Histoire'], ['roman', 'Romans']];
    const bookLi = b => {
        const src = b.src === 'ws' ? `${link(C.wsPageUrl(b.lang, b.page), 'Wikisource')} <small class="muted">(${esc(T('domaine public ; mise en forme CC BY-SA 4.0'))})</small>` : `${link(C.seUrl(b.id), 'Standard Ebooks')} <small class="muted">(CC0)</small>`;
        const act = guest() ? '' : b.src === 'ws' ? (booksAdded[b.id] ? `<button type="button" class="button small" data-dop-open-book="${Number(booksAdded[b.id])}">📖 ${esc(T('Ouvrir dans Ma liseuse'))}</button>`
            : `<button type="button" class="button small secondary" data-dop-book="${esc(b.id)}">⤓ ${esc(T('Ajouter à ma liseuse'))}</button>`) : `<small class="muted">${esc(T('Télécharge le fichier EPUB sur la page du livre, puis ajoute-le dans Ma liseuse.'))}</small>`;
        return `<li class="dop-book"><b>${esc(b.title)}</b> <small class="muted">${esc([b.author, b.year, b.ad ? T('auteur mort en {y}', {y: String(b.ad)}) : ''].filter(Boolean).join(' · '))}</small><br>${src} ${act}</li>`;
    };
    async function drawLivres(host, st = {}) {
        const D = await rowsOf('livres');
        if (D.missing) { host.innerHTML = emptyLine(T('Le catalogue des livres libres n’est pas encore fabriqué (GitHub → Actions → « Données ouvertes en plus »).'), '📚'); return; }
        const list = C.bookFilter(D.rows, st);
        host.innerHTML = `<p class="muted">${esc(T('{n} livres', {n: nf(list.length)}))}</p><ul class="dop-books">${list.slice(0, 200).map(bookLi).join('')}</ul>${list.length > 200 ? `<p class="muted">${esc(T('Les 200 premiers : précise la recherche.'))}</p>` : ''}`;
    }

    /* ═════════════ les pages des listes ═════════════ */
    const page = (icon, title, help, body) => `<section class="page dop-page">${UI().pageHeader ? UI().pageHeader({title: T(title), icon, where: T('Listes'), help: esc(T(help))}) : `<header class="page-header"><h2>${icon} ${esc(T(title))}</h2></header>`}${body}</section>`;
    const ws = () => document.getElementById('workspace');
    const stale = token => token !== undefined && A().state && token !== A().state.workspaceToken;
    const PAGES = {
        async dop_livres(token) {
            const w = ws(); if (!w) return;
            w.innerHTML = page('📚', 'Livres libres', 'Des livres libres de droits pour Ma liseuse : Wikisource (export EPUB officiel) et Standard Ebooks (CC0). Auteurs morts depuis plus de 70 ans.',
                `<div class="maintenance-panel"><div class="dop-filters"><label>${esc(T('Chercher un titre, un auteur'))} <input type="search" data-dop-bq maxlength="80"></label>
                <label>${esc(T('Thème'))} <select data-dop-bt>${THEMES.map(([k, l]) => `<option value="${esc(k)}">${esc(T(l))}</option>`).join('')}</select></label>
                <label>${esc(T('Source'))} <select data-dop-bs><option value="">${esc(T('Toutes'))}</option><option value="ws">Wikisource</option><option value="se">Standard Ebooks</option></select></label></div>
                <div data-dop-books>${spinner(T('On prépare la page…'))}</div></div>`);
            if (stale(token)) return;
            const host = w.querySelector('[data-dop-books]'); const st = () => ({q: w.querySelector('[data-dop-bq]').value, theme: w.querySelector('[data-dop-bt]').value, src: w.querySelector('[data-dop-bs]').value});
            await drawLivres(host, st());
            let tm = 0; w.querySelectorAll('[data-dop-bq],[data-dop-bt],[data-dop-bs]').forEach(el => el.addEventListener(el.matches('input') ? 'input' : 'change', () => { clearTimeout(tm); tm = setTimeout(() => drawLivres(host, st()), 200); }));
        },
        async dop_frise(token) {
            const w = ws(); if (!w) return;
            const ccs = ['FR', 'DE', 'IT', 'ES', 'BE', 'CH', 'GB', 'PL', 'AT', 'PT', 'NL', 'CZ', 'HU', 'DK', 'SE'];
            w.innerHTML = page('👑', 'Qui gouvernait ?', 'Le souverain ou le chef de l’État, à une date, dans un pays (Wikidata, faits seulement), et la frise depuis 1500.',
                `<div class="maintenance-panel"><div class="dop-filters"><label>${esc(T('Pays'))} <select data-dop-fc>${ccs.map(c => `<option value="${c}">${esc(T(C.COUNTRY_FR[c]))}</option>`).join('')}</select></label>
                <label>${esc(T('Date'))} <input type="text" data-dop-fd value="1789-07-14" maxlength="30" inputmode="numeric"></label></div><div data-dop-fr></div><div data-dop-frise class="dop-frise-box"></div></div>`);
            const draw = async () => {
                const P = await rulersPacks(); if (stale(token)) return;
                const cc = w.querySelector('[data-dop-fc]').value, d = w.querySelector('[data-dop-fd]').value;
                if (!P.dp && !P.regnes) { w.querySelector('[data-dop-fr]').innerHTML = emptyLine(T('Les données ne sont pas encore fabriquées.')); return; }
                const R = C.rulersAt(P, cc, d);
                w.querySelector('[data-dop-fr]').innerHTML = R.iso ? `<p>${R.rulers.length ? R.rulers.map(rulerTxt).join(' ; ') : esc(T('Personne de connu pour cette date.'))}${R.regime ? ` · ${esc(T('régime : {r}', {r: R.regime.n}))}` : ''}</p>` : emptyLine(T('Écris une date (par exemple 1789-07-14 ou 14 juillet 1789).'));
                w.querySelector('[data-dop-frise]').innerHTML = friseSvg(C.frise(P, cc, 1500), R.iso);
            };
            w.querySelector('[data-dop-fc]').addEventListener('change', draw); w.querySelector('[data-dop-fd]').addEventListener('change', draw);
            await draw();
        },
        async dop_noms(token) {
            const w = ws(); if (!w) return;
            w.innerHTML = page('🗣️', 'Noms en langues régionales', 'Un nom breton, occitan, basque, alsacien, corse… → la commune d’aujourd’hui ; et l’inverse (Wikidata CC0).',
                `<div class="maintenance-panel"><div class="dop-filters"><label>${esc(T('Un nom (Kemper, Tolosa, Baiona…)'))} <input type="search" data-dop-nq maxlength="60"></label></div><div data-dop-nr></div></div>`);
            const D = await rowsOf('noms'); if (stale(token)) return;
            const out = w.querySelector('[data-dop-nr]');
            if (D.missing) { out.innerHTML = emptyLine(T('Le paquet des noms régionaux n’est pas encore fabriqué : sur la fiche d’un village, « 🔍 Chercher sur Wikidata » le demande pour une commune.')); return; }
            const draw = () => { const q = w.querySelector('[data-dop-nq]').value; const list = C.reverseRegional(D.meta, q);
                out.innerHTML = !q.trim() ? `<p class="muted">${esc(T('{n} communes ont au moins un nom régional.', {n: nf(D.meta.rows.length)}))}</p>` : list.length ? `<ul class="hist-ul dop-ul">${list.map(r => `<li>🗣️ <b>${esc(r.name)}</b> <small class="muted">(${esc(T(r.label))})</small> → ${esc(r.fr)} <small class="muted">(${esc(r.insee)})</small> ${audioBtn(r.fr)}</li>`).join('')}</ul><div data-dop-audio-out></div>` : emptyLine(T('Aucune commune ne porte ce nom.')); };
            draw(); w.querySelector('[data-dop-nq]').addEventListener('input', draw);
        },
        async dop_hisco(token) {
            const w = ws(); if (!w) return;
            w.innerHTML = page('🧑‍🏭', 'Métiers classés (HISCO)', 'Les métiers écrits dans la base, rangés dans la classification internationale des métiers anciens (HISCO).', `<div class="maintenance-panel" data-dop-hr>${spinner(T('On prépare la page…'))}</div>`);
            let d; try { d = await api('dop_occupations'); } catch (_) { d = {rows: []}; }
            const idx = await hiscoIndex(); if (stale(token)) return;
            const out = w.querySelector('[data-dop-hr]');
            const rows = (d?.rows || []).slice(0, 400);
            const lic = idx ? `<p class="muted">${link('https://dataverse.nl/dataset.xhtml?persistentId=doi:10.34894/TCFH8N', 'HISCO — HSN')} (${esc((await rowsOf('hisco')).meta.licence || '')}) · ${link(HISCO_URL, 'History of Work')}</p>` : `<p class="muted">${esc(T('Les codes HISCO ne sont pas encore dans l’app : leur licence doit d’abord être vérifiée sur le dépôt officiel.'))} ${link(HISCO_URL, 'History of Work')}</p>`;
            if (!rows.length) { out.innerHTML = lic + emptyLine(T('Aucun métier dans la base.')); return; }
            const groups = {};
            const lines = await Promise.all(rows.map(async r => { const h = idx ? C.hiscoLookup(idx, r.t, 'fr') : null, tr = await tradeOf(r.t); if (h) groups[h.group] = (groups[h.group] || 0) + r.n;
                return `<tr><td>${esc(r.t)}</td><td>${nf(r.n)}</td><td>${h ? esc(h.code) : '—'}</td><td>${h ? esc(T(h.group)) : ''}</td><td>${tr ? `<button type="button" class="button small secondary" data-dop-trade="${esc(tr.key)}">🛠️ ${esc(T('le métier ancien'))}</button>` : ''}</td></tr>`; }));
            out.innerHTML = `${lic}${Object.keys(groups).length ? `<ul class="hist-ul dop-ul">${Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([g, n]) => `<li><b>${esc(T(g))}</b> : ${nf(n)}</li>`).join('')}</ul>` : ''}
                <div class="dop-scroll"><table class="data-table"><thead><tr><th>${esc(T('Métier'))}</th><th>${esc(T('Personnes'))}</th><th>HISCO</th><th>${esc(T('Grand groupe'))}</th><th></th></tr></thead><tbody>${lines.join('')}</tbody></table></div>`;
        },
        async dop_maison(token) {
            const w = ws(); if (!w) return;
            w.innerHTML = page('🏠', 'Âge des maisons', 'Une adresse → l’année de construction du bâtiment, sa surface et ses matériaux (BDNB, CSTB, Licence Ouverte 2.0), sans Internet une fois le département installé.',
                `<div class="maintenance-panel"><div class="dop-filters"><label>${esc(T('Commune (nom ou code INSEE)'))} <input type="text" data-dop-mi maxlength="80" placeholder="Tulle"></label>
                <label>${esc(T('Adresse'))} <input type="text" data-dop-ma maxlength="160" placeholder="${esc(T('12 rue du Bourg'))}"></label>
                <button type="button" class="button" data-dop-mgo>🔍 ${esc(T('Chercher'))}</button></div><div data-dop-mr></div><div data-dop-mabout></div></div>`);
            const out = w.querySelector('[data-dop-mr]'), val = k => w.querySelector(k).value.trim();
            let last = '';
            const find = async (code = '') => {
                last = code;
                const town = val('[data-dop-mi]'), address = val('[data-dop-ma]');
                if (!town || !address) { out.innerHTML = emptyLine(T('Écris la commune et l’adresse.')); return; }
                try {
                    const list = await townsOf(code || town); if (!out.isConnected) return;
                    if (!list.length) { out.innerHTML = emptyLine(T('Aucune commune ne porte ce nom.')); return; }
                    if (list.length > 1) { out.innerHTML = `<p>${esc(T('Plusieurs communes portent ce nom'))} :</p><div class="dop-towns">${list.map(c => `<button type="button" class="button small secondary" data-dop-town="${esc(c.insee)}">${esc(`${c.name} (${C.depOfInsee(c.insee)})`)}</button>`).join('')}</div>`; return; }
                    const [{insee, name}] = list, r = await api('dop_bdnb', {insee, address}); if (!out.isConnected) return;
                    if (!r.installed) { out.innerHTML = `<p>${esc(T('Le département {d} n’est pas installé.', {d: r.dep}))}</p>${installBtn({[r.pack]: r.dep})}`; return; }
                    out.innerHTML = `<ul class="hist-ul dop-ul dop-answer">${houseLi({address, place: name, insee, installed: true, match: r.match})}</ul>`;
                } catch (e) { if (out.isConnected) out.innerHTML = emptyLine(e.message, '⚠️'); }
            };
            w.querySelector('[data-dop-mgo]').addEventListener('click', () => find());
            w.querySelectorAll('[data-dop-mi], [data-dop-ma]').forEach(x => x.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); find(); } }));
            out.addEventListener('click', e => { const b = e.target.closest('[data-dop-town]'); if (b) find(b.dataset.dopTown); });
            const note = w.querySelector('[data-dop-mabout]'), about = async () => {
                const d = await api('dop_about').catch(() => null); if (!note.isConnected) return;
                const inst = Object.keys(d?.bdnb || {});
                note.innerHTML = `<p class="muted">${esc(inst.length ? T('Départements installés : {l}.', {l: inst.map(id => C.depOfPack(id)).join(', ')}) : T('Aucun département installé : la recherche propose de l’installer (Réglages → 🗂 Données, grands packs).'))}</p>`;
            };
            // un département installé (ici ou ailleurs) : la réponse attendue arrive toute seule
            root.LCNDA_PERF?.tantQue?.(note, root, 'lcnda:installs-changed', () => { about(); if (out.querySelector('[data-dop-bdnb-install]')) find(last); });
            await about();
        }};
    function friseSvg(items, iso) {
        if (!items.length) return '';
        const W = 1000, rowH = 16, y0 = 1500, y1 = C.NOW, x = y => Math.round(((y - y0) / (y1 - y0)) * W);
        const lanes = []; const placed = items.map(it => { const s = Number(it.s.slice(0, 4)), e = it.e ? Number(it.e.slice(0, 4)) : C.NOW; let l = lanes.findIndex(end => end <= s); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = e + 1; return {...it, sy: s, ey: e, l}; });
        const H = Math.min(lanes.length, 12) * rowH + 24, ticks = []; for (let y = 1500; y <= y1; y += 50) ticks.push(y);
        const mark = iso ? x(Number(iso.slice(0, 4))) : null;
        return `<svg class="dop-frise" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Frise des souverains et chefs d’État depuis 1500'))}">${ticks.map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="0" y2="${H - 14}" class="dop-tick"/><text x="${x(t) + 2}" y="${H - 2}" class="dop-ticklab">${t}</text>`).join('')}
            ${placed.filter(p => p.l < 12).map(p => `<rect x="${x(Math.max(y0, p.sy))}" y="${p.l * rowH + 2}" width="${Math.max(2, x(Math.min(y1, p.ey)) - x(Math.max(y0, p.sy)))}" height="${rowH - 4}" class="dop-bar${p.state ? ' is-state' : ''}"><title>${esc(`${p.name}${p.title ? ` — ${p.title}` : ''}${p.state ? ` (${p.state})` : ''} : ${yearsTxt(p.s, p.e)}`)}</title></rect>`).join('')}
            ${mark !== null ? `<line x1="${mark}" x2="${mark}" y1="0" y2="${H - 14}" class="dop-mark"/>` : ''}</svg>`;
    }

    /* ═════════════ ⚙️ Réglages → 🧭 Données ouvertes en plus ═════════════ */
    const FILE_LABEL = [['regnes', '👑 Régimes et souverains'], ['tempetes', '🌪️ Grandes tempêtes'], ['noms', '🗣️ Noms en langues régionales'], ['livres', '📚 Livres libres (catalogue)'],
        ['sncf', '🚂 Lignes du réseau ferré (statut)'], ['gares', '🚉 Gares fermées'], ['hisco', '🧑‍🏭 HISCO']];
    const LINK_ONLY = [
        ['kerofis', '🗣️ KerOfis — noms de lieux bretons officiels (Office public de la langue bretonne)', 'https://www.fr.brezhoneg.bzh/', 'Aucune licence ouverte trouvée pour la base : en lien seulement.'],
        ['hisco', '🧑‍🏭 HISCO — History of Work (IISH)', HISCO_URL, 'La liste de l’IISH ne se lit pas toute seule : en lien seulement. Les codes de l’app viennent de la liste HSN (CC BY-SA 4.0), avec les métiers français courants ajoutés.'],
        ['xws', '🌪️ XWS — catalogue scientifique des tempêtes d’Europe', 'https://www.europeanwindstorms.org/', 'Licence illisible d’ici : en lien seulement.'],
        ['mf', '🌪️ Météo-France — tempêtes marquantes', 'https://meteofrance.com/', 'Licence de la liste illisible d’ici : en lien seulement.'],
        ['se_dl', '📚 Standard Ebooks — fichiers des livres', 'https://standardebooks.org/', 'Le catalogue est dans l’app (CC0) ; le fichier se télécharge sur la page du livre (l’adresse exacte du fichier n’a pas pu être vérifiée).'],
        ['presse', '📰 Presse ancienne de 6 pays', 'https://digipress.digitale-sammlungen.de/', 'Aucune adresse de recherche publique vérifiée : le site s’ouvre et la commune se colle (Bavière, Finlande, Norvège, Suède, Danemark, Tchéquie).']];
    async function drawSettings(token) {
        const w = ws(); if (!w) return;
        const metas = {}; await Promise.all(FILE_LABEL.map(async ([k]) => { const D = await load(k); if (D) metas[k] = D; }));
        const about = await api('dop_about').catch(() => null);
        if (stale(token)) return;
        const s = settings();
        const tg = ([k, label, sub]) => `<label class="checkbox-line dop-tg" data-dop-tg="${esc(k)}"><input type="checkbox" ${s[k] ? 'checked' : ''}><span><b>${esc(T(label))}</b><br><small class="muted">${esc(T(sub))}</small></span></label>`;
        const radios = KMS.map(([v, pro]) => `<label class="dop-radio"><input type="radio" name="dop-km" value="${v}" data-dop-km ${v === radius() ? 'checked' : ''}><span><b>${esc(T('{n} km', {n: String(v)}))}</b><br><small class="muted">${esc(T(pro))}</small></span></label>`).join('');
        const fileRow = ([k, label]) => { const D = metas[k]; if (!D) return `<tr><td>${esc(T(label))}</td><td colspan="4" class="muted">${esc(T('À fabriquer sur GitHub (Actions → « Données ouvertes en plus ») ; arrive ensuite par Réglages → 🗂 Données.'))}</td></tr>`;
            const m = D.meta; return `<tr><td>${esc(T(label))}</td><td>${link(m.url, m.source || '')}<br><small class="muted">${esc(m.what || '')}</small></td><td>${esc(nf(Array.isArray(m.rows) ? m.rows.length : (m.holders || []).length))}</td><td>${link(m.licence_url, m.licence || '')}</td><td>${esc(window.LCNDA_I18N?.fmtDate(m.built) || m.built || '')}</td></tr>`; };
        const bdnb = Object.keys(about?.bdnb || {});
        w.innerHTML = `<section class="page dop-settings" data-dop-settings-page>${UI().pageHeader ? UI().pageHeader({title: T('Données ouvertes en plus'), icon: '🧭', where: T('Réglages · Données'), help: esc(T('Neuf sources ouvertes de plus, lues sur l’ordinateur ; Internet seulement sur un clic.'))}) : `<header class="page-header"><h2>🧭 ${esc(T('Données ouvertes en plus'))}</h2></header>`}
            <div class="maintenance-panel"><h3>${esc(T('Ce qui s’affiche'))}</h3><p class="muted">${esc(T('Sur la fiche d’une personne décédée (bloc « 🧭 Données ouvertes en plus »), sur la fiche d’un village et dans la monographie.'))}</p>${PARTS.map(tg).join('')}
                <details class="dop-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><fieldset class="dop-radios"><legend>${esc(T('Tempêtes « près de ses lieux »'))}</legend>${radios}</fieldset></details></div>
            <div class="maintenance-panel"><h3>${esc(T('À propos des données'))}</h3><div class="dop-scroll"><table class="data-table"><thead><tr><th>${esc(T('Sujet'))}</th><th>${esc(T('Source'))}</th><th>${esc(T('Lignes'))}</th><th>${esc(T('Licence'))}</th><th>${esc(T('Fabriqué le'))}</th></tr></thead><tbody>
                ${FILE_LABEL.map(fileRow).join('')}
                <tr><td>${esc(T('🏠 Âge des maisons (BDNB)'))}</td><td>${link('https://www.data.gouv.fr/datasets/base-de-donnees-nationale-des-batiments/', 'CSTB — BDNB')}</td><td>${esc(T('{n} départements installés', {n: String(bdnb.length)}))}</td><td>${link('https://www.etalab.gouv.fr/licence-ouverte-open-licence/', 'Licence Ouverte 2.0')}</td><td></td></tr>
                <tr><td>${esc(T('🔊 Prononciation'))}</td><td>${link('https://lingualibre.org/', 'Lingua Libre')} · ${link('https://commons.wikimedia.org/', 'Wikimedia Commons')}</td><td></td><td>${esc(T('licence de chaque fichier (CC0, CC BY, CC BY-SA)'))}</td><td></td></tr>
                <tr><td>${esc(T('📚 Livres de Wikisource'))}</td><td>${link('https://ws-export.wmcloud.org/', 'WS Export')}</td><td></td><td>${esc(T('domaine public ; mise en forme CC BY-SA 4.0'))}</td><td></td></tr></tbody></table></div>
                <p class="muted">${esc(T('Sur Internet, seulement sur un clic et jamais pour un invité : noms régionaux (Wikidata), prononciation (Lingua Libre), livres de Wikisource. Gardé sur l’ordinateur : {n} réponses.', {n: nf(about?.cache?.count || 0)}))}</p>
                ${guest() ? '' : `<button type="button" class="button small secondary" data-dop-cache-clear>🗑 ${esc(T('Vider ce qui est gardé'))}</button>`}</div>
            <div class="maintenance-panel"><h3>${esc(T('En lien seulement'))}</h3><ul class="hist-ul dop-ul">${LINK_ONLY.map(([, l, u, why]) => `<li>${link(u, T(l))}<br><small class="muted">${esc(T(why))}</small></li>`).join('')}</ul></div></section>`;
    }
    const undoSetting = (msg, k, was) => A().undoToast?.(msg, {undo: () => { const x = settings(); x[k] = was; saveSettings(x); drawSettings(); }, icon: '🧭'});
    if (root.document && !root.__dopChanges) {
        root.__dopChanges = true;
        document.addEventListener('change', e => {
            const t = e.target.closest?.('[data-dop-tg]');
            if (t && e.target.matches('input')) {
                const s = settings(), k = t.dataset.dopTg, was = s[k];
                s[k] = e.target.checked; saveSettings(s);
                undoSetting(T(e.target.checked ? '« {p} » s’affiche.' : '« {p} » est caché.', {p: T(PARTS.find(p => p[0] === k)?.[1] || k)}), k, was);
                return;
            }
            if (e.target.matches?.('[data-dop-km]')) {
                const s = settings(), was = s.km, v = Number(e.target.value); if (!KMS.some(x => x[0] === v)) return;
                s.km = v; saveSettings(s); undoSetting(T('Tempêtes « près de ses lieux » : {n} km.', {n: String(v)}), 'km', was);
            }
        });
        document.addEventListener('click', async e => {
            const b = e.target.closest?.('[data-dop-cache-clear]'); if (!b || guest()) return;
            try {
                const r = await post('dop_cache_clear'); drawSettings();
                A().undoToast?.(T('{n} réponses gardées sont effacées.', {n: nf(r.removed)}), {undo: async () => { await post('dop_cache_restore', {token: r.token}); drawSettings(); }, icon: '🗑'});
            } catch (err) { toast(err.message, 'error'); }
        });
    }

    /* ═════════════ les listes de données (calculées à la demande) ═════════════ */
    const lists = {
        dop_tempetes: async () => (await rowsOf('tempetes')).rows.map(s => ({date: s.d, year: C.yearOf(s.d), name: s.n, countries: String(s.cc || '').split(' ').map(c => T(C.COUNTRY_FR[c] || c)).join(', '), dead: s.dead, lat: s.lat ?? s.pl?.[0]?.[1] ?? null, lon: s.lon ?? s.pl?.[0]?.[2] ?? null, src: s.w || wd(s.q)})),
        dop_sncf: async () => (await rowsOf('sncf')).rows.map(r => { const p = (Array.isArray(r.g?.[0]?.[0]) ? r.g[0] : r.g || [])[0] || []; return {code: r.code, name: lineName(r), statut: T(C.statutOf(r.statut).label), from: r.y ?? null, src: lineWiki(r), lat: p[0] ?? null, lon: p[1] ?? null}; }),
        dop_souverains: async () => { const D = await rowsOf('regnes'); const st = Object.fromEntries((D.meta.states || []).map(s => [s.q, s])); return [...(D.meta.regimes_fr || []).map(r => ({name: r.n, title: T('régime politique'), state: T('France'), from: C.yearOf(r.s), to: C.yearOf(r.e), src: wd(r.q)})),
            ...(D.meta.holders || []).map(h => ({name: h.n, title: h.offn, state: st[h.st]?.n || '', from: C.yearOf(h.s), to: C.yearOf(h.e), src: wd(h.q)}))]; },
        dop_noms: async () => { const D = await rowsOf('noms'); return (D.meta.rows || []).flatMap(r => Object.entries(r[3] || {}).map(([l, n]) => ({name: n, lang: T(C.REG_LANGS[l] || l), fr: r[2], insee: r[0], src: wd(r[1])}))); },
        dop_livres: async () => (await rowsOf('livres')).rows.map(b => ({title: b.title, author: b.author, year: b.year, died: b.ad, source: b.src === 'ws' ? 'Wikisource' : 'Standard Ebooks', src: b.src === 'ws' ? C.wsPageUrl(b.lang, b.page) : C.seUrl(b.id)})),
        dop_gares: async () => (await rowsOf('gares')).rows.map(r => ({name: r.n || T('gare sans nom'), kind: r.k === 'halte' ? T('halte fermée') : T('gare fermée'), from: r.from, to: r.to, lat: r.lat, lon: r.lon, src: osmUrl(r.osm)}))};
    const layers = {
        dop_tempetes: async () => (await rowsOf('tempetes')).rows.flatMap(s => [...(C.okLL(s) ? [{lat: s.lat, lon: s.lon, label: `${s.n} — ${dayTxt(s.d)}`, y: C.yearOf(s.d)}] : []), ...(s.pl || []).map(p => ({lat: p[1], lon: p[2], label: `${s.n} — ${p[0]}`, y: C.yearOf(s.d)}))]),
        dop_gares: async () => (await rowsOf('gares')).rows.filter(C.okLL).map(r => ({lat: r.lat, lon: r.lon, label: r.n || T('gare fermée'), y: r.to})),
        dop_sncf: async () => (await rowsOf('sncf')).rows.filter(r => C.statutOf(r.statut).gone).flatMap(r => (Array.isArray(r.g?.[0]?.[0]) ? r.g : r.g?.length ? [r.g] : []).map(pts => ({pts, label: `${lineName(r)} (${[T(C.statutOf(r.statut).label), r.y ? T('ouverte en {y}', {y: String(r.y)}) : ''].filter(Boolean).join(' · ')})`})))};

    ext.dop = {ready: true, core: C, load, rowsOf, settings, personInto, placeInto, placePart, drawSettings, pages: PAGES, lists, layers, friseSvg, lifeOf, LINK_ONLY, FILES, addBook, KEY};
})(typeof window !== 'undefined' ? window : globalThis);
