/* LCNDA — 🌿 Suivi des animaux, faune et nature (maquette validée docs/design/suivi-animaux-complet.html) :
 *  🪺 nichoirs (un nichoir = un site de suivi de sorte « nichoir » ; une saison par année, frise des saisons)
 *  🐦 oiseaux du jardin (les comptages existants, rien n'est copié ; « ⏱ L'heure de comptage » à date fixe)
 *  🌸 dates d'arrivée (phénologie : chaque année comparée aux années d'avant)
 *  🧾 export Darwin Core (TDWG, lu par GBIF et les atlas ; coordonnées floutées à 0,1° par défaut ; rien n'est envoyé)
 *  🐠 aquarium, terrarium, bassin (mesures, changements d'eau, mues des reptiles ; petites courbes)
 *  📒 registre des entrées et sorties (saisi + calculé depuis les fiches ; noms des personnes jamais dans le CSV)
 *  🕯 page souvenir d'un animal disparu (photos, histoire, frise de sa vie ; 📐 vers un livre de l'atelier de mise en page)
 *  📱 saisie rapide sur téléphone (gros boutons)
 *  🧩 widgets du Suivi et du tableau de bord (famille « animals ») ; ceux des soins, œufs et promenades viennent de
 *     heritage-suivi-soins.js (LCNDA_EXT.suiviSoins) et restent cachés s'il n'est pas là.
 * Serveur : lib/suivi_nature.php (GET suivi_nature, POST suivi_nature_write). Style : assets/css/suivi-nature.css.
 * Invités, consultation et kiosque : lecture seule. Essais : tests/test-suivi-nature.js.
 */
(() => {
    'use strict';
    const W = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (W.LCNDA_I18N ? W.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = W.LCNDA_EXT = W.LCNDA_EXT || {};
    for (const k of ['dashboard', 'dashboardConfig']) ext[k] = ext[k] || {};
    const A = () => W.LCNDA_APP, UI = () => W.LCNDA_UI || {}, P = () => W.LCNDA_PICKER || A();
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const doc = () => (typeof document !== 'undefined' ? document : null);
    const RO = () => { const d = doc(); return !!(d && (d.body?.classList.contains('is-kiosk') || W.LCNDA_GUEST || d.documentElement.classList.contains('base-readonly'))); };
    const toast = (m, k) => A()?.toast?.(m, k);
    const pad = n => String(n).padStart(2, '0');
    const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    const loc = () => { try { return W.LCNDA_I18N?.intlLocale?.() || 'fr-FR'; } catch (_) { return 'fr-FR'; } };
    const dateFr = iso => { if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return String(iso || ''); try { return new Date(iso + 'T12:00:00').toLocaleDateString(loc(), {day: 'numeric', month: 'short', year: 'numeric'}); } catch (_) { return iso; } };
    const dayMonth = iso => { try { return new Date(iso + 'T12:00:00').toLocaleDateString(loc(), {day: 'numeric', month: 'long'}); } catch (_) { return iso; } };
    const num = (n, d = 1) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString(loc(), {maximumFractionDigits: d}) : '');
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
    const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

    /* ═════════════════════ Le moteur (sans écran ; essayé dans Node) ═════════════════════ */
    /** le jour de l'année, ramené à une année non bissextile (le 1ᵉʳ mars est toujours le jour 60) */
    function doy(iso) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m) return null;
        const mo = Number(m[2]), d = Math.min(Number(m[3]), mo === 2 ? 28 : 31);
        return Math.round((Date.UTC(2001, mo - 1, d) - Date.UTC(2001, 0, 1)) / 864e5) + 1;
    }
    /** les dates d'un événement, chaque année comparée à la moyenne des années d'avant : [{year, iso, doy, prevMean, gap, prevN}] */
    function phenoCompare(dates) {
        const rows = (dates || []).filter(d => doy(d.iso) != null).map(d => ({year: Number(d.year) || Number(String(d.iso).slice(0, 4)), iso: d.iso, doy: doy(d.iso), note: d.note || '', id: d.id})).sort((a, b) => a.year - b.year);
        return rows.map((r, i) => {
            const prev = rows.slice(0, i); if (!prev.length) return {...r, prevMean: null, gap: null, prevN: 0};
            const mean = prev.reduce((s, p) => s + p.doy, 0) / prev.length;
            return {...r, prevMean: mean, gap: Math.round(r.doy - mean), prevN: prev.length};
        });
    }
    const GENERIC_UNITS = new Set(['animaux', 'animal', 'oiseaux', 'oiseau', 'nids', 'nid', 'poussins', 'jeunes', 'individus', 'tetes', 'tete', '']);
    /** le nom d'une espèce pour regrouper (« Moineaux domestiques » → « moineau domestique ») */
    const speciesKey = s => norm(s).split(' ').map(w => (w.length > 3 ? w.replace(/(x|s)$/, '') : w)).join(' ');
    /**
     * 🐦 La liste des oiseaux du jardin, pour une année : tirée des comptages existants (unité = l'espèce) des sites choisis, et des
     * observations d'oiseaux suivis. → {years, species: [{name, max, iso, times}]} (max = le plus grand nombre vu en même temps)
     */
    function gardenBirds({counts = [], observations = [], animals = []} = {}, {siteIds = null, year = null} = {}) {
        const ok = c => !siteIds || !siteIds.length || siteIds.includes(Number(c.site_id));
        const items = [];
        counts.filter(ok).forEach(c => { const name = String(c.unit || '').trim(); if (GENERIC_UNITS.has(norm(name)) || !/^\d{4}/.test(c.iso || '')) return; items.push({name, n: Number(c.number) || 0, iso: c.iso}); });
        const byId = Object.fromEntries(animals.map(a => [a.id, a]));
        observations.forEach(o => { const a = byId[o.pet_id]; if (!a || a.profile !== 'oiseau' || !/^\d{4}/.test(o.iso || '') || !ok(o)) return; const name = a.taxon || a.sci_name; if (!name) return; items.push({name, n: Number(o.count) || 1, iso: o.iso}); });
        const years = [...new Set(items.map(x => Number(x.iso.slice(0, 4))))].sort((a, b) => b - a);
        const map = new Map();
        items.filter(x => !year || x.iso.startsWith(String(year))).forEach(x => {
            const k = speciesKey(x.name), cur = map.get(k) || {name: x.name, max: 0, iso: '', times: 0};
            cur.times++; if (x.n > cur.max) { cur.max = x.n; cur.iso = x.iso; }
            map.set(k, cur);
        });
        return {years, species: [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))};
    }
    /** ⏱ l'heure de comptage à date fixe : le dernier week-end de janvier (ou de mai) — le samedi, à partir d'aujourd'hui */
    function nextCountDate(rule = 'jan', fromIso = todayIso()) {
        const mo = rule === 'may' ? 4 : 0;
        const at = y => { const last = new Date(Date.UTC(y, mo + 1, 0)); while (last.getUTCDay() !== 0) last.setUTCDate(last.getUTCDate() - 1); const sat = new Date(last.getTime() - 864e5); return {sat: sat.toISOString().slice(0, 10), sun: last.toISOString().slice(0, 10)}; };
        const y = Number(fromIso.slice(0, 4)); let w = at(y); if (w.sun < fromIso) w = at(y + 1);
        return w;
    }
    /* ── 🧾 Darwin Core (TDWG) : un CSV d'occurrences ── */
    const DWC_COLS = ['occurrenceID', 'basisOfRecord', 'eventDate', 'eventTime', 'scientificName', 'vernacularName', 'individualCount', 'decimalLatitude', 'decimalLongitude', 'geodeticDatum', 'coordinateUncertaintyInMeters', 'dataGeneralizations', 'locality', 'countryCode'];
    const decOf = step => Math.max(0, Math.min(6, Math.round(-Math.log10(step))));
    /** flouter une coordonnée : arrondie à la grille (0,1° ≈ 11 km) */
    const blurCoord = (v, step) => (step > 0 ? Number((Math.round(Number(v) / step) * step).toFixed(decOf(step))) : Number(v));
    /** une cellule : pas de formule glissée dans un tableur (= + - @ au début, sauf un vrai nombre : même règle que A().csvSafe, app.js) */
    const csvCell = (v, sep = ',') => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^[-+]?\d+(?:[.,]\d+)?(?:[eE][-+]?\d+)?$/.test(s)) s = "'" + s; return /["\r\n]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s; };
    /**
     * toDarwinCore(records, {blur = 0.1, recordedBy = false}) → texte CSV (virgules, UTF-8).
     * record : {id, iso, time, sci, vern, count, lat, lon, locality, by, country}
     */
    function toDarwinCore(records, {blur = 0.1, recordedBy = false} = {}) {
        const step = Number(blur) > 0 ? Number(blur) : 0;
        const cols = recordedBy ? [...DWC_COLS, 'recordedBy'] : DWC_COLS.slice();
        const lines = [cols.join(',')];
        (records || []).forEach(r => {
            if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(r.iso || '') || !(r.sci || r.vern)) return;
            const has = Number.isFinite(Number(r.lat)) && Number.isFinite(Number(r.lon)) && r.lat !== null && r.lon !== null && r.lat !== '' && r.lon !== '';
            const lat = has ? blurCoord(r.lat, step) : '', lon = has ? blurCoord(r.lon, step) : '';
            const unc = has ? (step ? Math.round(step * 111320 * Math.SQRT1_2) : 30) : '';
            const row = {occurrenceID: r.id, basisOfRecord: 'HumanObservation', eventDate: r.iso, eventTime: /^\d{2}:\d{2}$/.test(r.time || '') ? r.time : '', scientificName: r.sci || '', vernacularName: r.vern || '',
                individualCount: Number(r.count) > 0 ? Math.round(Number(r.count)) : '', decimalLatitude: lat, decimalLongitude: lon, geodeticDatum: has ? 'WGS84' : '', coordinateUncertaintyInMeters: unc,
                dataGeneralizations: has && step ? `Coordinates rounded to ${step} degree` : '', locality: step ? '' : (r.locality || ''), countryCode: r.country || '', recordedBy: r.by || ''};
            lines.push(cols.map(c => csvCell(row[c])).join(','));
        });
        return lines.join('\r\n') + '\r\n';
    }
    const FAMILY_PROFILES = new Set(['compagnie', 'cheval', 'ferme', 'poisson']);
    /** le nom latin d'un nom français, d'après le catalogue livré (hors ligne) */
    function sciOf(name, catalog = []) {
        const k = speciesKey(name); if (!k) return '';
        const e = catalog.find(c => speciesKey(c.fr) === k) || catalog.find(c => norm(c.la) === norm(name));
        return e ? e.la : '';
    }
    /** les occurrences du suivi (observations d'animaux, comptages des sites) pour le Darwin Core */
    function dwcRecords(D, N, {wildOnly = true} = {}) {
        const out = [], byId = Object.fromEntries((D?.animals || []).map(a => [a.id, a])), sites = Object.fromEntries((D?.sites || []).map(s => [s.id, s])), cat = N?.catalog || [];
        (D?.observations || []).forEach(o => {
            const a = byId[o.pet_id]; if (!a) return;
            if (wildOnly && FAMILY_PROFILES.has(a.profile)) return;
            const vern = a.taxon || '', sci = a.sci_name || sciOf(vern, cat);
            const s = o.site_id ? sites[o.site_id] : null;
            out.push({id: `lcnda-obs-${o.id}`, iso: o.iso, time: o.time, sci, vern, count: o.count || 1, lat: o.lat ?? s?.lat ?? null, lon: o.lon ?? s?.lon ?? null, locality: s?.name || o.place || o.place_text || '', by: o.observer || ''});
        });
        (D?.counts || []).forEach(c => {
            const name = String(c.unit || '').trim(); if (GENERIC_UNITS.has(norm(name))) return;
            const s = sites[c.site_id];
            out.push({id: `lcnda-count-${c.id}`, iso: c.iso, time: c.time, sci: sciOf(name, cat), vern: name, count: c.number, lat: s?.lat ?? null, lon: s?.lon ?? null, locality: s?.name || '', by: c.observer || ''});
        });
        return out;
    }
    /* ── 📒 le registre ── */
    const REG_KINDS = {naissance: '🐣 Naissance', achat: '🛒 Achat', vente: '💶 Vente', cession: '🤝 Cession', deces: '🕯 Décès', entree: '➜ Arrivée', sortie: '⇠ Départ', autre: '✎ Autre'};
    const REG_IN = new Set(['naissance', 'achat', 'entree']);
    function registerRows(N) {
        const manual = (N?.register || []).map(r => ({...r, auto: false}));
        const seen = new Set(manual.filter(r => r.pet_id).map(r => `${r.pet_id}|${r.kind}|${r.iso}`));
        const auto = (N?.register_auto || []).filter(r => !seen.has(`${r.pet_id}|${r.kind}|${r.iso}`) && !(r.kind === 'entree' && seen.has(`${r.pet_id}|achat|${r.iso}`)) && !(r.kind === 'sortie' && (seen.has(`${r.pet_id}|vente|${r.iso}`) || seen.has(`${r.pet_id}|cession|${r.iso}`))));
        return [...manual, ...auto].sort((a, b) => String(a.iso).localeCompare(String(b.iso)) || (a.id || 0) - (b.id || 0));
    }
    /** le CSV du registre : jamais le nom d'une personne (provenance ou destination privée : « (privé) ») */
    function registerCsv(rows, {nameOf = () => '', speciesOf = s => s} = {}) {
        const head = ['Date', 'Mouvement', 'Animal', 'Espèce', 'Identification', 'Nombre', 'Provenance ou destination', 'Note'];
        const body = rows.map(r => [r.iso, (REG_KINDS[r.kind] || r.kind).replace(/^\S+\s/, ''), nameOf(r.pet_id) || '', speciesOf(r.species) || '', r.ident || '', r.count || 1,
            r.party_private || r.auto ? (r.party || r.party_masked ? '(privé)' : '') : (r.party || ''), r.auto ? 'd’après la fiche' : (r.note || '')]);
        return '\ufeff' + [head, ...body].map(l => l.map(v => csvCell(v, ';')).join(';')).join('\r\n') + '\r\n';
    }
    /** la page officielle qui convient (service-public.gouv.fr), selon l'espèce ; null s'il n'y en a pas */
    function officialLink(species) {
        if (['chien', 'chat'].includes(species)) return {url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F33452', label: 'Élevage de chiens et de chats : quelle est la réglementation ?'};
        if (['lapin', 'rongeur', 'oiseau', 'reptile', 'poisson'].includes(species)) return {url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F34922', label: 'Avoir un nouvel animal de compagnie (Nac) : quelles sont les règles ?'};
        return null;
    }
    /* ── 🐠 les mesures ── */
    function measureSeries(measures, siteId) {
        const by = Object.create(null);
        (measures || []).filter(m => m.site_id === siteId && Number.isFinite(m.value)).forEach(m => { const k = m.param.trim(); (by[k] = by[k] || {param: k, unit: m.unit, pts: []}).pts.push({iso: m.iso, v: m.value}); });
        return Object.values(by).map(s => ({...s, pts: s.pts.sort((a, b) => a.iso.localeCompare(b.iso)), last: s.pts[s.pts.length - 1]}));
    }
    function sparkSvg(pts, {w = 120, h = 32, label = ''} = {}) {
        if (!pts || pts.length < 2) return '';
        const vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), r = hi - lo || 1;
        const xy = pts.map((p, i) => `${(2 + i * (w - 4) / (pts.length - 1)).toFixed(1)},${(h - 3 - (p.v - lo) / r * (h - 6)).toFixed(1)}`).join(' ');
        return `<svg class="sn-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${xy}"/></svg>`;
    }

    const engine = {doy, phenoCompare, gardenBirds, nextCountDate, toDarwinCore, dwcRecords, blurCoord, sciOf, registerRows, registerCsv, officialLink, measureSeries, DWC_COLS, REG_KINDS, speciesKey};
    ext.suiviNature = Object.assign(ext.suiviNature || {}, {engine});
    if (typeof module === 'object' && module.exports) module.exports = engine;
    if (!doc() || !doc().addEventListener) return; // Node : le moteur seul

    /* ═════════════════════ Les données ═════════════════════ */
    let nCache = null, nAt = 0;
    const SV = () => ext.suivi || {};
    async function loadAll(force = false) {
        const D = await (SV().overview ? SV().overview(force) : A().api('suivi', {op: 'overview'})).catch(() => ({}));
        if (force || !nCache || Date.now() - nAt > 3000) { nCache = await A().api('suivi_nature', {op: 'overview'}); nAt = Date.now(); }
        return {D: D || {}, N: nCache};
    }
    const invalidate = () => { nCache = null; SV().invalidate?.(); };
    async function write(op, body = {}) { const r = await A().api('suivi_nature_write', {}, {method: 'POST', body: {op, ...body}}); invalidate(); return r?.result ?? r; }
    async function svWrite(op, body = {}) { const r = await A().api('suivi_write', {}, {method: 'POST', body: {op, ...body}}); invalidate(); return r?.result ?? r; }
    const afterWrite = () => { invalidate(); const st = A()?.state; if (st && (st.module === 'dashboard' || st.module === 'suivi')) A().renderDashboard?.(undefined, {reuse: true}); };
    /** supprimer tout de suite, avec « ↶ Annuler » */
    async function del(type, id, message, redraw) {
        const r = await write('delete', {type, id}); afterWrite(); redraw?.();
        const undo = async () => { await write('restore', r); afterWrite(); redraw?.(); };
        if (A().undoToast) A().undoToast(message, {undo}); else toast(message);
    }
    const PREF_KEY = 'genealogie-suivi-nature';
    const prefs = () => { try { return {hourRule: 'jan', dwcBlur: '0.1', dwcWild: true, dwcBy: false, ...(JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {})}; } catch (_) { return {hourRule: 'jan', dwcBlur: '0.1', dwcWild: true, dwcBy: false}; } };
    const savePrefs = p => { try { localStorage.setItem(PREF_KEY, JSON.stringify({...prefs(), ...p})); } catch (_) {} };
    const sitesOfKind = (D, re) => (D.sites || []).filter(s => re.test(s.kind || ''));
    const NEST_RE = /nichoir|nid/i, TANK_RE = /aquarium|terrarium|bassin|vivarium|mare/i, GARDEN_RE = /jardin|mangeoire|balcon/i;
    const speciesIcon = sp => (ext.speciesIcon ? ext.speciesIcon(sp) : '🐾');
    const speciesLabel = sp => { const l = ext.speciesLabel ? ext.speciesLabel(sp) : sp; return sp && sp !== 'autre' && l === ext.speciesLabel?.('autre') ? sp : l; }; // une espèce libre (« poule ») gardée telle quelle
    const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = A().safeExportFilename ? A().safeExportFilename(name) : name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    const catalogList = (N, id, cat = '') => `<datalist id="${id}">${(N.catalog || []).filter(c => !cat || c.cat === cat).map(c => `<option value="${esc(c.fr)}">${esc(c.la)}</option>`).join('')}</datalist>`;
    const roNote = () => (RO() ? `<p class="sn-ro">🔒 ${esc(i18n('Lecture seule : rien ne peut être changé ici.'))}</p>` : '');

    /** une fenêtre « à regarder » (Fermer), redessinée après chaque changement */
    function view({eyebrow, title, paint}) {
        let box = null;
        const redraw = async (force = true) => { if (!box?.isConnected) return; try { const {D, N} = await loadAll(force); box.innerHTML = paint(D, N); } catch (e) { box.innerHTML = A().empty ? A().empty(e.message || String(e), {icon: '⚠️'}) : esc(e.message); } };
        const dlg = ext.openDialog({eyebrow, title, wide: true, submitLabel: i18n('Fermer'), onSubmit: () => true, body: `<div class="sn" data-sn-view>${UI().spinner ? UI().spinner(i18n('Chargement…')) : '…'}</div>`});
        box = dlg.querySelector('[data-sn-view]'); dlg.classList.add('sn-dialog'); box._redraw = redraw;
        redraw(false);
        return {dlg, box, redraw};
    }
    /** une fenêtre de saisie */
    function form({eyebrow, title, body, submit, onSubmit, onDelete = null, onOpen = null}) {
        const dlg = ext.openDialog({eyebrow, title, body: `<div class="sn sn-form">${body}</div>`, submitLabel: submit, onSubmit, onDelete, onOpen});
        dlg.classList.add('sn-dialog');
        return dlg;
    }
    const adv = inner => `<details class="sn-adv"><summary>⚙️ ${esc(i18n('Réglages avancés'))} ▸</summary>${inner}</details>`;
    const pc = (ok, ko) => `<small class="sn-pc"><span class="sn-ok">✓ ${esc(ok)}</span> · <span class="sn-ko">✗ ${esc(ko)}</span></small>`;

    /* ═════════════════════ 🪺 1. Les nichoirs ═════════════════════ */
    function nestFrise(seasons) {
        if (!seasons.length) return `${window.LCNDA_APP.empty(i18n('Aucune saison notée pour l’instant.'))}`;
        return `<ol class="sn-frise">${seasons.sort((a, b) => a.year - b.year).map(s => `<li class="${s.occupied ? 'is-on' : s.occupied === false ? 'is-off' : ''}"><button type="button" class="sn-season" data-sn-nest-edit="${s.id}" title="${esc(i18n('Voir ou changer la saison {y}', {y: s.year}))}"><b>${s.year}</b><span>${s.occupied ? esc(s.species || i18n('occupé')) : s.occupied === false ? esc(i18n('vide')) : '?'}</span>${s.occupied ? `<small>🥚 ${s.eggs ?? '–'} · 🐣 ${s.hatched ?? '–'} · 🕊 ${s.fledged ?? '–'}</small>` : ''}</button></li>`).join('')}</ol>`;
    }
    function nestsHtml(D, N) {
        const nests = sitesOfKind(D, NEST_RE);
        const head = `${roNote()}<p class="muted">${esc(i18n('Un nichoir est un site de suivi de sorte « nichoir ». Chaque saison : occupé ou non, l’espèce, les œufs, les éclosions, les envols.'))}</p>
            ${RO() ? '' : `<div class="sn-bar"><button type="button" class="button" data-sn-nest-new>＋ ${esc(i18n('Nouveau nichoir'))}</button></div>`}`;
        if (!nests.length) return head + (A().empty ? A().empty(i18n('Aucun nichoir pour l’instant.'), {icon: '🪺'}) : '');
        return head + nests.map(s => {
            const ss = (N.nests || []).filter(x => x.site_id === s.id), tot = ss.reduce((a, x) => a + (x.fledged || 0), 0);
            return `<section class="sn-card"><header><h4>🪺 ${esc(s.name)}</h4><small class="muted">${esc(i18n('{n} saisons · {f} jeunes envolés en tout', {n: ss.length, f: tot}))}</small>${RO() ? '' : `<button type="button" class="button small secondary" data-sn-nest-season="${s.id}">＋ ${esc(i18n('Saison', {ctx: 'nid'}))}</button>`}</header>${nestFrise(ss)}</section>`;
        }).join('');
    }
    function openNests() { return view({eyebrow: '🪺 ' + i18n('NICHOIRS'), title: i18n('Suivi des nichoirs'), paint: nestsHtml}); }
    async function siteNew(kind, title, ph, after) {
        form({eyebrow: '🏞', title, submit: i18n('Créer'), body: `<div class="form-grid"><label>${esc(i18n('Nom'))}<input name="name" required maxlength="160" placeholder="${esc(ph)}"></label><label>${esc(i18n('Note'))}<textarea name="note" rows="2"></textarea></label></div>`,
            onSubmit: async f => { const name = String(f.elements.name.value || '').trim(); if (!name) return UI().fail ? UI().fail(f.elements.name, i18n('Donne un nom.')) : false; const r = await svWrite('save_site', {id: 0, name, kind, note: f.elements.note.value, outline: []}); toast(i18n('Créé.'), 'success'); afterWrite(); after?.(r); }});
    }
    async function nestDialog(siteId, season = null, redraw = null) {
        const {N} = await loadAll();
        const y = season?.year || new Date().getFullYear();
        const occ = season ? (season.occupied === true ? '1' : season.occupied === false ? '0' : '') : '1';
        form({eyebrow: '🪺 ' + i18n('SAISON'), title: season ? i18n('Saison {y}', {y}) : i18n('Nouvelle saison'), submit: i18n('Enregistrer'),
            body: `<div class="form-grid"><label>${esc(i18n('Année'))}<input type="number" name="year" min="1900" max="2200" value="${y}" required></label>
                <fieldset class="sn-radios"><legend>${esc(i18n('Occupé ?'))}</legend><label><input type="radio" name="occupied" value="1"${occ === '1' ? ' checked' : ''}> ${esc(i18n('Oui'))}</label><label><input type="radio" name="occupied" value="0"${occ === '0' ? ' checked' : ''}> ${esc(i18n('Non'))}</label><label><input type="radio" name="occupied" value=""${occ === '' ? ' checked' : ''}> ${esc(i18n('Je ne sais pas'))}</label></fieldset>
                <label>${esc(i18n('Espèce'))}<input name="species" list="sn-birds" maxlength="160" value="${esc(season?.species || '')}" placeholder="${esc(i18n('mésange bleue'))}">${catalogList(N, 'sn-birds', 'oiseaux')}</label>
                <label>${esc(i18n('Œufs'))}<input type="number" name="eggs" min="0" max="99" value="${season?.eggs ?? ''}"></label><label>${esc(i18n('Éclosions'))}<input type="number" name="hatched" min="0" max="99" value="${season?.hatched ?? ''}"></label><label>${esc(i18n('Envols'))}<input type="number" name="fledged" min="0" max="99" value="${season?.fledged ?? ''}"></label></div>
                ${adv(`<div class="form-grid"><label>${esc(i18n('Premier œuf'))}<input type="date" name="first_egg" value="${esc(season?.first_egg || '')}"></label><label>${esc(i18n('Éclosion'))}<input type="date" name="hatch_date" value="${esc(season?.hatch_date || '')}"></label><label>${esc(i18n('Envol'))}<input type="date" name="fledge_date" value="${esc(season?.fledge_date || '')}"></label><label>${esc(i18n('Note'))}<textarea name="note" rows="2">${esc(season?.note || '')}</textarea></label></div>`)}`,
            onDelete: season ? async () => { await del('nest', season.id, i18n('Saison supprimée.'), redraw); } : null,
            onSubmit: async f => { const v = Object.fromEntries(new FormData(f)); v.species_la = sciOf(v.species, N.catalog); await write('save_nest', {...v, id: season?.id || 0, site_id: siteId}); toast(i18n('Saison enregistrée.'), 'success'); afterWrite(); redraw?.(); }});
    }

    /* ═════════════════════ 🐦 2. Les oiseaux du jardin ═════════════════════ */
    function birdSites(D) { const g = sitesOfKind(D, GARDEN_RE), p = prefs(); const chosen = (D.sites || []).find(s => s.id === Number(p.birdSite)); return chosen ? [chosen] : g; }
    function birdsHtml(D, N, box) {
        const sites = birdSites(D), ids = sites.map(s => s.id), p = prefs(), all = gardenBirds(D, {siteIds: ids});
        const year = Number(box?.dataset.year) || all.years[0] || new Date().getFullYear();
        const res = gardenBirds(D, {siteIds: ids, year}), next = nextCountDate(p.hourRule);
        const pick = `<label class="sn-inline">${esc(i18n('Année'))} <select data-sn-birds-year>${[...new Set([year, ...all.years])].sort((a, b) => b - a).map(y => `<option${y === year ? ' selected' : ''}>${y}</option>`).join('')}</select></label>`;
        const where = sites.length ? sites.map(s => esc(s.name)).join(', ') : esc(i18n('tous les sites'));
        return `${roNote()}<p class="muted">${esc(i18n('Tirée des comptages et des observations du suivi : rien n’est recopié. L’unité d’un comptage (« mésanges bleues ») donne l’espèce.'))}</p>
            <div class="sn-bar">${pick}<small class="muted">📍 ${where}</small>${RO() ? '' : (sites.length ? '' : `<button type="button" class="button small secondary" data-sn-garden-new>＋ ${esc(i18n('Créer le site « Mon jardin »'))}</button>`)}</div>
            <div class="sn-hour"><b>⏱ ${esc(i18n('L’heure de comptage'))}</b> <span>${esc(i18n('Prochaine : le week-end du {d}', {d: dayMonth(next.sat)}))}</span>${RO() ? '' : `<button type="button" class="button small" data-sn-hour>▶ ${esc(i18n('Commencer l’heure de comptage'))}</button>`}
                ${adv(`<label class="sn-inline">${esc(i18n('Date fixe'))} <select data-sn-hour-rule><option value="jan"${p.hourRule === 'jan' ? ' selected' : ''}>${esc(i18n('dernier week-end de janvier'))}</option><option value="may"${p.hourRule === 'may' ? ' selected' : ''}>${esc(i18n('dernier week-end de mai'))}</option></select></label>
                <label class="sn-inline">${esc(i18n('Site du jardin'))} <select data-sn-bird-site><option value="">${esc(i18n('tous les sites « jardin »'))}</option>${(D.sites || []).map(s => `<option value="${s.id}"${Number(p.birdSite) === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`)}</div>
            ${res.species.length ? `<div class="data-table-wrap"><table class="data-table sn-table"><thead><tr><th>${esc(i18n('Espèce'))}</th><th>${esc(i18n('Le plus vu en même temps'))}</th><th>${esc(i18n('Le'))}</th><th>${esc(i18n('Fois'))}</th></tr></thead><tbody>${res.species.map(s => `<tr><td>🐦 ${esc(s.name)}</td><td><b>${num(s.max, 0)}</b></td><td>${esc(dateFr(s.iso))}</td><td>${s.times}</td></tr>`).join('')}</tbody></table></div><p class="muted">${esc(i18n('{n} espèces en {y}.', {n: res.species.length, y: year}))}</p>` : (A().empty ? A().empty(i18n('Aucun oiseau compté cette année-là.'), {icon: '🐦'}) : '')}`;
    }
    function openBirds() {
        const v = view({eyebrow: '🐦 ' + i18n('JARDIN'), title: i18n('Les oiseaux du jardin'), paint: (D, N) => birdsHtml(D, N, v?.box)});
        v.box.addEventListener('change', e => { if (e.target.matches('[data-sn-birds-year]')) { v.box.dataset.year = e.target.value; v.redraw(false); } if (e.target.matches('[data-sn-hour-rule]')) { savePrefs({hourRule: e.target.value}); v.redraw(false); } if (e.target.matches('[data-sn-bird-site]')) { savePrefs({birdSite: e.target.value}); v.redraw(false); } });
        return v;
    }
    /** ⏱ l'heure de comptage : un compteur par espèce (le plus grand nombre vu EN MÊME TEMPS), puis un comptage par espèce dans le site du jardin */
    async function countHour() {
        const {D, N} = await loadAll(); let site = birdSites(D)[0];
        if (!site) { const r = await svWrite('save_site', {id: 0, name: i18n('Mon jardin'), kind: 'jardin', note: '', outline: []}); site = {id: Number(r.id), name: i18n('Mon jardin')}; }
        const start = nowTime(), t0 = Date.now(), counts = new Map();
        const common = (N.catalog || []).filter(c => c.cat === 'oiseaux').slice(0, 12);
        const row = (name, n) => `<div class="sn-counter" data-name="${esc(name)}"><span>🐦 ${esc(name)}</span><button type="button" class="sn-big" data-d="-1" aria-label="${esc(i18n('Un de moins'))}">−</button><b>${n}</b><button type="button" class="sn-big" data-d="1" aria-label="${esc(i18n('Un de plus'))}">＋</button></div>`;
        const dlg = form({eyebrow: '⏱ ' + site.name, title: i18n('L’heure de comptage'), submit: i18n('Enregistrer les comptages'),
            body: `<p class="sn-timer" data-timer>60:00</p><p class="muted">${esc(i18n('Note pour chaque espèce le plus grand nombre vu en même temps (pas le total des passages).'))}</p>
                <div data-rows>${common.map(c => row(c.fr, 0)).join('')}</div><label>${esc(i18n('Autre espèce'))}<input data-add list="sn-birds2" placeholder="${esc(i18n('Tape une espèce puis Entrée'))}">${catalogList(N, 'sn-birds2', 'oiseaux')}</label>`,
            onSubmit: async () => {
                const list = [...counts.entries()].filter(([, n]) => n > 0); if (!list.length) { toast(i18n('Aucun oiseau compté.')); return false; }
                for (const [name, n] of list) await svWrite('save_count', {id: 0, site_id: site.id, date: todayIso(), time: start, what: 'passage', what_text: i18n('Heure de comptage'), number: n, unit: name, observer: '', note: ''});
                toast(i18n('{n} comptages enregistrés.', {n: list.length}), 'success'); afterWrite();
            }});
        const tick = setInterval(() => { const el = dlg.querySelector('[data-timer]'); if (!el) return clearInterval(tick); const left = Math.max(0, 3600 - Math.floor((Date.now() - t0) / 1000)); el.textContent = `${pad(Math.floor(left / 60))}:${pad(left % 60)}`; if (!left) { el.classList.add('is-done'); clearInterval(tick); } }, 1000);
        dlg.addEventListener('close', () => clearInterval(tick));
        dlg.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; const r = b.closest('[data-name]'), k = r.dataset.name, n = Math.max(0, (counts.get(k) || 0) + Number(b.dataset.d)); counts.set(k, n); r.querySelector('b').textContent = n; });
        dlg.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('[data-add]')) return; e.preventDefault(); const v = e.target.value.trim(); if (!v || dlg.querySelector(`[data-name="${CSS.escape(v)}"]`)) return; dlg.querySelector('[data-rows]').insertAdjacentHTML('afterbegin', row(v, 0)); e.target.value = ''; });
    }

    /* ═════════════════════ 🌸 3. Les dates d'arrivée ═════════════════════ */
    const PHENO_IDEAS = [['🐦', 'Premières hirondelles', 'hirondelle rustique'], ['🐦', 'Premier coucou entendu', 'coucou gris'], ['🐦', 'Premiers martinets', 'martinet noir'], ['🐦', 'Premières grues', 'grue cendrée'], ['🦋', 'Premier papillon citron', ''], ['🐸', 'Premiers chants de grenouilles', ''], ['🌸', 'Premières fleurs du prunellier', '']];
    function phenoFrise(cmp) {
        if (!cmp.length) return '';
        const lo = Math.min(...cmp.map(c => c.doy)) - 5, hi = Math.max(...cmp.map(c => c.doy)) + 5, w = 260, x = d => 4 + (d - lo) / Math.max(1, hi - lo) * (w - 8);
        return `<svg class="sn-pfrise" viewBox="0 0 ${w} 26" role="img" aria-label="${esc(i18n('Les dates, année après année'))}"><line x1="4" y1="13" x2="${w - 4}" y2="13" stroke="currentColor" stroke-opacity=".3"/>${cmp.map((c, i) => `<circle cx="${x(c.doy).toFixed(1)}" cy="13" r="${i === cmp.length - 1 ? 6 : 4}" fill="${i === cmp.length - 1 ? 'var(--sn-accent)' : 'currentColor'}" fill-opacity="${i === cmp.length - 1 ? 1 : .45}"><title>${c.year} : ${esc(dayMonth(c.iso))}</title></circle>`).join('')}</svg>`;
    }
    const gapText = c => (c.gap == null ? i18n('première année notée') : c.gap === 0 ? i18n('comme la moyenne des années d’avant') : c.gap < 0 ? i18n('{n} jours plus tôt que la moyenne des années d’avant', {n: -c.gap}) : i18n('{n} jours plus tard que la moyenne des années d’avant', {n: c.gap}));
    function phenoHtml(D, N) {
        const evs = N.pheno_events || [];
        const head = `${roNote()}<p class="muted">${esc(i18n('Les premières hirondelles, le premier coucou… : chaque année, la date est comparée aux années d’avant.'))}</p>${RO() ? '' : `<div class="sn-bar"><button type="button" class="button" data-sn-pheno-new>＋ ${esc(i18n('Événement à suivre'))}</button></div>`}`;
        if (!evs.length) return head + (A().empty ? A().empty(i18n('Aucun événement suivi pour l’instant.'), {icon: '🌸'}) : '');
        return head + evs.map(ev => {
            const cmp = phenoCompare((N.pheno_dates || []).filter(d => d.event_id === ev.id)), last = cmp[cmp.length - 1];
            return `<section class="sn-card"><header><h4>${esc(ev.icon || '🌸')} ${esc(ev.label)}</h4>${RO() ? '' : `<button type="button" class="button small" data-sn-pheno-date="${ev.id}">＋ ${esc(i18n('Date de cette année'))}</button><button type="button" class="icon-button small" data-sn-pheno-del="${ev.id}" aria-label="${esc(i18n('Supprimer'))}" title="${esc(i18n('Supprimer'))}">🗑</button>`}</header>
                ${last ? `<p><b>${last.year} : ${esc(dayMonth(last.iso))}</b> · ${esc(gapText(last))}</p>${phenoFrise(cmp)}<ul class="sn-years">${cmp.slice().reverse().map(c => `<li><button type="button" class="link-button" data-sn-pheno-edit="${c.id}" data-ev="${ev.id}"${RO() ? ' disabled' : ''}>${c.year}</button> ${esc(dayMonth(c.iso))}${c.gap != null ? ` <small class="muted">(${c.gap > 0 ? '+' : ''}${c.gap} j)</small>` : ''}</li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Pas encore de date.'))}`}</section>`;
        }).join('');
    }
    function openPheno() { return view({eyebrow: '🌸 ' + i18n('PHÉNOLOGIE'), title: i18n('Les dates d’arrivée'), paint: phenoHtml}); }
    async function phenoEventDialog(redraw) {
        const {N} = await loadAll();
        form({eyebrow: '🌸', title: i18n('Nouvel événement à suivre'), submit: i18n('Créer'),
            body: `<div class="sn-chips">${PHENO_IDEAS.map(([ic, l, sp]) => `<button type="button" class="button small secondary" data-idea="${esc(l)}" data-ic="${esc(ic)}" data-sp="${esc(sp)}">${esc(ic)} ${esc(i18n(l))}</button>`).join('')}</div>
                <div class="form-grid"><label>${esc(i18n('Nom'))}<input name="label" required maxlength="160" placeholder="${esc(i18n('Premières hirondelles'))}"></label><label>${esc(i18n('Espèce'))}<input name="species" list="sn-all" maxlength="160">${catalogList(N, 'sn-all')}</label><input type="hidden" name="icon" value="🌸"></div>`,
            onOpen: d => d.addEventListener('click', e => { const b = e.target.closest('[data-idea]'); if (!b) return; d.querySelector('[name=label]').value = i18n(b.dataset.idea); d.querySelector('[name=species]').value = b.dataset.sp; d.querySelector('[name=icon]').value = b.dataset.ic; }),
            onSubmit: async f => { const v = Object.fromEntries(new FormData(f)); if (!String(v.label || '').trim()) return UI().fail ? UI().fail(f.elements.label, i18n('Donne un nom.')) : false; await write('save_pheno_event', {...v, species_la: sciOf(v.species, N.catalog)}); afterWrite(); redraw?.(); }});
    }
    function phenoDateDialog(eventId, cur = null, redraw = null) {
        form({eyebrow: '🌸', title: cur ? i18n('Date de {y}', {y: cur.year}) : i18n('Date de cette année'), submit: i18n('Enregistrer'),
            body: `<div class="form-grid"><label>${esc(i18n('Date'))}<input type="date" name="date" required value="${esc(cur?.iso || todayIso())}"></label><label>${esc(i18n('Note'))}<input name="note" maxlength="600" value="${esc(cur?.note || '')}"></label></div>`,
            onDelete: cur ? async () => { await del('pheno_date', cur.id, i18n('Date supprimée.'), redraw); } : null,
            onSubmit: async f => { await write('save_pheno_date', {event_id: eventId, date: f.elements.date.value, note: f.elements.note.value}); afterWrite(); redraw?.(); }});
    }

    /* ═════════════════════ 🧾 4. Darwin Core ═════════════════════ */
    async function openDwc() {
        const {D, N} = await loadAll(), p = prefs();
        const count = o => dwcRecords(D, N, o).filter(r => /^\d{4}/.test(r.iso || '') && (r.sci || r.vern)).length;
        const blurs = [['0.1', i18n('0,1° (≈ 11 km) — conseillé')], ['0.01', i18n('0,01° (≈ 1 km)')], ['1', i18n('1° (≈ 110 km)')], ['0', i18n('pas de flou (lieu exact)')]];
        form({eyebrow: '🧾 ' + i18n('EXPORT POUR LA SCIENCE'), title: i18n('Export Darwin Core'), submit: i18n('⤓ Télécharger le fichier'),
            body: `<p>${esc(i18n('Darwin Core est un format ouvert (TDWG), lu par GBIF et les atlas locaux. Le fichier est fait sur cet ordinateur : rien n’est envoyé, c’est toi qui l’envoies.'))}</p>
                <p class="sn-count" data-n>${esc(i18n('{n} observations dans le fichier.', {n: count({wildOnly: p.dwcWild})}))}</p>
                <fieldset class="sn-radios"><legend>${esc(i18n('Flouter les coordonnées'))}</legend>${blurs.map(([v, l]) => `<label><input type="radio" name="blur" value="${v}"${String(p.dwcBlur) === v ? ' checked' : ''}> ${esc(l)}</label>`).join('')}${pc(i18n('ton jardin et les animaux de la famille ne sont pas localisés'), i18n('moins précis pour les chercheurs'))}</fieldset>
                ${adv(`<label class="checkbox-line"><input type="checkbox" name="wild"${p.dwcWild ? ' checked' : ''}> ${esc(i18n('Seulement la faune sauvage (pas les animaux de la famille)'))}</label>
                    <label class="checkbox-line"><input type="checkbox" name="by"${p.dwcBy ? ' checked' : ''}> ${esc(i18n('Mettre le nom de l’observateur (recordedBy)'))}</label>${pc(i18n('les atlas aiment savoir qui a vu'), i18n('un nom de personne quitte l’app'))}`)}`,
            onOpen: d => d.addEventListener('change', () => { const f = d.querySelector('form'); d.querySelector('[data-n]').textContent = i18n('{n} observations dans le fichier.', {n: count({wildOnly: f.elements.wild.checked})}); }),
            onSubmit: async f => {
                const blur = Number(f.elements.blur.value), wild = f.elements.wild.checked, by = f.elements.by.checked;
                savePrefs({dwcBlur: f.elements.blur.value, dwcWild: wild, dwcBy: by});
                const recs = dwcRecords(D, N, {wildOnly: wild}); if (!recs.length) { toast(i18n('Aucune observation à exporter.')); return false; }
                download(`${i18n('Suivi des animaux')} — darwin-core.csv`, toDarwinCore(recs, {blur, recordedBy: by}), 'text/csv;charset=utf-8');
            }});
    }

    /* ═════════════════════ 🐠 5. Aquarium, terrarium, bassin ═════════════════════ */
    const PARAMS = [['Température', '°C'], ['pH', ''], ['Nitrites (NO₂)', 'mg/L'], ['Nitrates (NO₃)', 'mg/L'], ['Ammoniaque (NH₃/NH₄)', 'mg/L'], ['GH', '°dGH'], ['KH', '°dKH'], ['Humidité', '%']];
    function tanksHtml(D, N) {
        const tanks = sitesOfKind(D, TANK_RE), reptiles = (D.animals || []).filter(a => a.species === 'reptile' && !a.deceased);
        let h = `${roNote()}<p class="muted">${esc(i18n('Un bac est un site de suivi de sorte « aquarium », « terrarium » ou « bassin ». Les unités sont libres.'))}</p>${RO() ? '' : `<div class="sn-bar"><button type="button" class="button" data-sn-tank-new>＋ ${esc(i18n('Nouveau bac'))}</button></div>`}`;
        h += tanks.length ? tanks.map(t => {
            const ser = measureSeries(N.measures, t.id), ch = (N.changes || []).filter(c => c.site_id === t.id).sort((a, b) => b.iso.localeCompare(a.iso)), last = ch[0];
            return `<section class="sn-card"><header><h4>🐠 ${esc(t.name)} <small class="muted">${esc(t.kind || '')}</small></h4>${RO() ? '' : `<button type="button" class="button small" data-sn-measure="${t.id}">＋ ${esc(i18n('Mesure'))}</button><button type="button" class="button small secondary" data-sn-change="${t.id}">💧 ${esc(i18n('Changement d’eau'))}</button>`}</header>
                ${ser.length ? `<div class="sn-params">${ser.map(s => `<div class="sn-param"><small>${esc(s.param)}</small><b>${num(s.last.v, 2)} ${esc(s.unit)}</b>${sparkSvg(s.pts, {label: s.param})}<small class="muted">${esc(dateFr(s.last.iso))}</small></div>`).join('')}</div>` : `${window.LCNDA_APP.empty(i18n('Pas encore de mesure.'))}`}
                <p>${last ? esc(i18n('Dernier changement d’eau : {d} ({n} jours){p}', {d: dateFr(last.iso), n: daysBetween(last.iso, todayIso()), p: last.percent != null ? ` · ${num(last.percent, 0)} %` : ''})) : esc(i18n('Aucun changement d’eau noté.'))}</p>
                ${ch.length && !RO() ? `<details><summary>${esc(i18n('Historique'))}</summary><ul class="sn-years">${ch.slice(0, 20).map(c => `<li>${esc(dateFr(c.iso))} · ${esc(c.kind)}${c.percent != null ? ` ${num(c.percent, 0)} %` : ''} <button type="button" class="icon-button small" data-sn-del="change" data-id="${c.id}" aria-label="${esc(i18n('Supprimer'))}">🗑</button></li>`).join('')}</ul></details>` : ''}</section>`;
        }).join('') : (A().empty ? A().empty(i18n('Aucun bac pour l’instant.'), {icon: '🐠'}) : '');
        if (reptiles.length) h += `<section class="sn-card"><header><h4>🦎 ${esc(i18n('Mues des reptiles'))}</h4></header><div class="sn-rows">${reptiles.map(a => {
            const ms = (N.molts || []).filter(m => m.pet_id === a.id).sort((x, y) => y.iso.localeCompare(x.iso)), gaps = ms.slice(0, -1).map((m, i) => daysBetween(ms[i + 1].iso, m.iso)), avg = gaps.length ? Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length) : null;
            return `<div class="sn-row"><b>🦎 ${esc(a.title)}</b><span>${ms[0] ? esc(i18n('dernière mue : {d}{c}', {d: dateFr(ms[0].iso), c: ms[0].complete ? '' : ` (${i18n('incomplète')})`})) : esc(i18n('aucune mue notée'))}${avg ? ` · <small class="muted">${esc(i18n('tous les {n} jours environ', {n: avg}))}</small>` : ''}</span>${RO() ? '' : `<button type="button" class="button small secondary" data-sn-molt="${a.id}">＋ ${esc(i18n('Mue'))}</button>`}</div>`;
        }).join('')}</div></section>`;
        return h;
    }
    function openTanks() { return view({eyebrow: '🐠 ' + i18n('EAU ET TERRARIUM'), title: i18n('Aquarium, terrarium, bassin'), paint: tanksHtml}); }
    function measureDialog(siteId, redraw) {
        form({eyebrow: '🐠', title: i18n('Nouvelle mesure'), submit: i18n('Ajouter'),
            body: `<div class="form-grid"><label>${esc(i18n('Date'))}<input type="date" name="date" required value="${todayIso()}"></label><label>${esc(i18n('Mesure'))}<input name="param" required list="sn-params" maxlength="60" placeholder="${esc(i18n('Température'))}"><datalist id="sn-params">${PARAMS.map(([p]) => `<option value="${esc(p)}">`).join('')}</datalist></label>
                <label>${esc(i18n('Valeur'))}<input name="value" required inputmode="decimal"></label><label>${esc(i18n('Unité'))}<input name="unit" maxlength="20" placeholder="°C"></label></div>`,
            onOpen: d => d.addEventListener('change', e => { if (e.target.name !== 'param') return; const p = PARAMS.find(x => x[0] === e.target.value), u = d.querySelector('[name=unit]'); if (p && !u.value) u.value = p[1]; }),
            onSubmit: async f => { await write('save_measure', {site_id: siteId, ...Object.fromEntries(new FormData(f))}); toast(i18n('Mesure ajoutée.'), 'success'); afterWrite(); redraw?.(); }});
    }
    function changeDialog(siteId, redraw) {
        form({eyebrow: '💧', title: i18n('Changement d’eau'), submit: i18n('Ajouter'),
            body: `<div class="form-grid"><label>${esc(i18n('Date'))}<input type="date" name="date" required value="${todayIso()}"></label><label>${esc(i18n('Quoi'))}<select name="kind"><option value="eau">${esc(i18n('Eau'))}</option><option value="filtre">${esc(i18n('Filtre'))}</option><option value="nettoyage">${esc(i18n('Nettoyage'))}</option><option value="autre">${esc(i18n('Autre'))}</option></select></label><label>${esc(i18n('Part changée'))}<input type="number" name="percent" min="0" max="100" data-unit="%"></label><label>${esc(i18n('Note'))}<input name="note" maxlength="600"></label></div>`,
            onSubmit: async f => { await write('save_change', {site_id: siteId, ...Object.fromEntries(new FormData(f))}); afterWrite(); redraw?.(); }});
    }
    function moltDialog(petId, redraw) {
        form({eyebrow: '🦎', title: i18n('Nouvelle mue'), submit: i18n('Ajouter'),
            body: `<div class="form-grid"><label>${esc(i18n('Date'))}<input type="date" name="date" required value="${todayIso()}"></label><label class="checkbox-line"><input type="checkbox" name="partial" value="1"> ${esc(i18n('Mue incomplète (morceaux restés)'))}</label><label>${esc(i18n('Note'))}<input name="note" maxlength="600"></label></div>`,
            onSubmit: async f => { await write('save_molt', {pet_id: petId, ...Object.fromEntries(new FormData(f))}); afterWrite(); redraw?.(); }});
    }

    /* ═════════════════════ 📒 6. Le registre des entrées et sorties ═════════════════════ */
    function registerHtml(D, N, box) {
        const rows = registerRows(N), names = Object.fromEntries((D.animals || []).map(a => [a.id, a])), years = [...new Set(rows.map(r => String(r.iso).slice(0, 4)).filter(Boolean))].sort().reverse();
        const y = box?.dataset.year ?? '', shown = rows.filter(r => !y || String(r.iso).startsWith(y));
        const species = [...new Set(rows.map(r => r.species || names[r.pet_id]?.species).filter(Boolean))], links = species.map(officialLink).filter(Boolean).filter((l, i, a) => a.findIndex(x => x.url === l.url) === i);
        const law = `<p class="sn-law">⚖️ ${esc(i18n('Les règles officielles dépendent de l’espèce et de l’activité : vérifie'))} ${links.length ? links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(i18n(l.label))} ↗</a>`).join(' · ') : `<span class="muted">${esc(i18n('(pas de page service-public.gouv.fr trouvée pour ces espèces : demande à la direction départementale de la protection des populations)'))}</span>`}. ${esc(i18n('L’app ne remplace pas ces obligations.'))}</p>`;
        const tr = r => { const a = names[r.pet_id]; const party = r.party_masked ? '🔒' : esc(r.party || ''); return `<tr class="${REG_IN.has(r.kind) ? 'is-in' : 'is-out'}"><td>${esc(dateFr(r.iso))}</td><td>${esc(i18n(REG_KINDS[r.kind] || r.kind))}</td><td>${a ? `${esc(speciesIcon(a.species))} ${esc(a.title)}` : ''}</td><td>${esc(speciesLabel(r.species || a?.species || ''))}</td><td>${esc(r.ident || '')}</td><td>${r.count || 1}</td><td>${party}${r.party && r.party_private ? ` <small class="muted" title="${esc(i18n('Privé : jamais dans le CSV'))}">🔒</small>` : ''}</td><td>${r.auto ? `<small class="muted">${esc(i18n('d’après la fiche'))}</small>` : `${esc(r.note || '')}${RO() ? '' : ` <button type="button" class="icon-button small sn-noprint" data-sn-reg-edit="${r.id}" aria-label="${esc(i18n('Modifier'))}">✎</button>`}`}</td></tr>`; };
        return `${roNote()}${law}<div class="sn-bar sn-noprint"><label class="sn-inline">${esc(i18n('Année'))} <select data-sn-reg-year><option value="">${esc(i18n('Toutes'))}</option>${years.map(v => `<option${v === y ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
            ${RO() ? '' : `<button type="button" class="button" data-sn-reg-new>＋ ${esc(i18n('Ligne'))}</button>`}<button type="button" class="button secondary" data-sn-reg-print>🖨 ${esc(i18n('Imprimer (A4)'))}</button><button type="button" class="button secondary" data-sn-reg-csv>⤓ ${esc(i18n('Exporter en CSV'))}</button></div>
            <p class="muted sn-noprint">${esc(i18n('Les naissances, décès et changements de maître des fiches s’ajoutent tout seuls. Les noms des personnes restent privés : jamais dans le CSV, masqués pour les invités.'))}</p>
            ${shown.length ? `<div class="data-table-wrap"><table class="data-table sn-table sn-register"><thead><tr><th>${esc(i18n('Date'))}</th><th>${esc(i18n('Mouvement'))}</th><th>${esc(i18n('Animal'))}</th><th>${esc(i18n('Espèce'))}</th><th>${esc(i18n('Identification'))}</th><th>${esc(i18n('Nombre'))}</th><th>${esc(i18n('Provenance ou destination'))}</th><th>${esc(i18n('Note'))}</th></tr></thead><tbody>${shown.map(tr).join('')}</tbody></table></div>` : (A().empty ? A().empty(i18n('Le registre est vide.'), {icon: '📒'}) : '')}`;
    }
    function openRegister() {
        const v = view({eyebrow: '📒 ' + i18n('ÉLEVAGE'), title: i18n('Registre des entrées et sorties'), paint: (D, N) => registerHtml(D, N, v?.box)});
        v.box.addEventListener('change', e => { if (e.target.matches('[data-sn-reg-year]')) { v.box.dataset.year = e.target.value; v.redraw(false); } });
        return v;
    }
    async function registerCsvDownload(box) {
        const {D, N} = await loadAll(), names = Object.fromEntries((D.animals || []).map(a => [a.id, a])), y = box?.dataset.year || '';
        const rows = registerRows(N).filter(r => !y || String(r.iso).startsWith(y));
        download(`${i18n('Registre des entrées et sorties')}${y ? ' ' + y : ''}.csv`, registerCsv(rows, {nameOf: id => names[id]?.title || '', speciesOf: s => speciesLabel(s)}), 'text/csv;charset=utf-8');
    }
    function printHtml(title, inner) {
        const w = W.open('', '_blank'); if (!w) return toast(i18n('La fenêtre d’impression a été bloquée.'), 'error');
        const d = w.document; d.title = title;
        const st = d.createElement('style'); st.textContent = '@page{size:A4;margin:14mm}body{font:11pt/1.4 system-ui,sans-serif;color:#000}h1{font-size:16pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #000;padding:3px 5px;text-align:left;vertical-align:top;font-size:9.5pt}.sn-noprint,button{display:none!important}img{max-width:48%;margin:4px}a{color:#000}';
        d.head.appendChild(st); const h = d.createElement('h1'); h.textContent = title; d.body.appendChild(h);
        const box = d.createElement('div'); box.innerHTML = inner; d.body.appendChild(box);
        setTimeout(() => { try { w.focus(); w.print(); } catch (_) {} }, 300);
    }
    async function registerDialog(row = null, redraw = null) {
        const {N} = await loadAll();
        form({eyebrow: '📒', title: row ? i18n('Modifier la ligne') : i18n('Nouvelle ligne du registre'), submit: i18n('Enregistrer'),
            body: `<div class="form-grid"><label>${esc(i18n('Date'))}<input type="date" name="date" required value="${esc(row?.iso || todayIso())}"></label>
                <label>${esc(i18n('Mouvement'))}<select name="kind">${Object.entries(REG_KINDS).map(([k, l]) => `<option value="${k}"${row?.kind === k ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Animal'))}</span>${P().pickerField({name: 'pet_id', kind: 'pet', value: row?.pet_id || null})}</div>
                <label>${esc(i18n('Espèce (sans fiche)'))}<input name="species" maxlength="120" value="${esc(row?.species || '')}" list="sn-all">${catalogList(N, 'sn-all')}</label>
                <label>${esc(i18n('Provenance ou destination'))}<input name="party" maxlength="200" value="${esc(row?.party || '')}" placeholder="${esc(i18n('élevage, refuge, nom de l’acheteur…'))}"></label>
                <label class="checkbox-line"><input type="checkbox" name="party_private" value="1"${row && !row.party_private ? '' : ' checked'}> ${esc(i18n('C’est une personne : son nom reste privé'))}</label></div>
                ${adv(`<div class="form-grid"><label>${esc(i18n('Identification (puce, tatouage, boucle)'))}<input name="ident" maxlength="80" value="${esc(row?.ident || '')}"></label><label>${esc(i18n('Nombre'))}<input type="number" name="count" min="1" value="${row?.count || 1}"></label><label>${esc(i18n('Note'))}<input name="note" maxlength="1000" value="${esc(row?.note || '')}"></label></div>`)}`,
            onDelete: row ? async () => { await del('register', row.id, i18n('Ligne supprimée.'), redraw); } : null,
            onSubmit: async f => { const v = Object.fromEntries(new FormData(f)); v.party_private = f.elements.party_private.checked ? 1 : 0; await write('save_register', {...v, id: row?.id || 0, pet_id: Number(v.pet_id) || 0}); toast(i18n('Ligne enregistrée.'), 'success'); afterWrite(); redraw?.(); }});
    }

    /* ═════════════════════ 🕯 7. La page souvenir ═════════════════════ */
    async function souvenirHtml(petId) {
        const pet = await A().api('pet', {id: petId}), d = pet.data || {};
        const photos = (pet.media || []).filter(m => m.media_type === 'image').slice(0, 8);
        const life = ext.petSectionHtml ? ext.petSectionHtml(pet, 'life') : '';
        const years = [d.birth_date, d.death_date].filter(Boolean).join(' – ');
        const extra = ext.souvenirExtra ? await ext.souvenirExtra(pet).catch(() => '') : ''; // 📸 une photo par an, 🕊 sa dernière demeure si on l'a voulu (heritage-suivi-plus3.js)
        const html = `<div class="sn-souvenir"><p class="sn-candle">🕯</p><h2>${esc(pet.title)}</h2>${years ? `<p class="sn-years-line">${esc(years)}</p>` : ''}
            ${photos.length ? `<div class="sn-photos">${photos.map(m => `<figure><img src="media/${encodeURIComponent(m.filename)}" alt="${esc(m.title || '')}" loading="lazy">${m.title ? `<figcaption>${esc(m.title)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
            ${d.story ? `<h3>${esc(i18n('Son histoire'))}</h3><div class="sn-text">${esc(d.story).replace(/\n/g, '<br>')}</div>` : ''}
            ${d.memories ? `<h3>${esc(i18n('Nos souvenirs'))}</h3><div class="sn-text">${esc(d.memories).replace(/\n/g, '<br>')}</div>` : ''}
            ${life ? `<h3>${esc(i18n('La frise de sa vie'))}</h3>${life}` : ''}${extra}
            ${d.burial ? `<p class="muted">${esc(i18n('Repose : {p}', {p: d.burial}))}</p>` : ''}</div>`;
        return {pet, d, photos, html};
    }
    async function openSouvenir(petId) {
        if (!petId) return pickPet(i18n('La page souvenir de quel animal ?'), openSouvenir, a => a.deceased);
        let s; try { s = await souvenirHtml(petId); } catch (e) { return toast(e.message, 'error'); }
        const dlg = ext.openDialog({eyebrow: '🕯 ' + i18n('SOUVENIR'), title: s.pet.title, wide: true, submitLabel: i18n('Fermer'), onSubmit: () => true,
            body: `<div class="sn">${s.html}${!s.d.story && !s.d.memories ? `<p class="muted">${esc(i18n('Écris son histoire et vos souvenirs dans sa fiche (✎ Modifier → Son histoire).'))}</p>` : ''}
                <div class="sn-bar sn-noprint"><button type="button" class="button secondary" data-sn-souv-print>🖨 ${esc(i18n('Imprimer'))}</button>${RO() || !ext.layoutKit?.openEditor ? '' : `<button type="button" class="button secondary" data-sn-souv-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>`}${RO() || !ext.openPetEditor ? '' : `<button type="button" class="button secondary" data-sn-souv-edit>✎ ${esc(i18n('Écrire son histoire'))}</button>`}</div></div>`});
        dlg.classList.add('sn-dialog');
        dlg.addEventListener('click', async e => {
            if (e.target.closest('[data-sn-souv-print]')) printHtml(s.pet.title, s.html);
            if (e.target.closest('[data-sn-souv-layout]')) souvenirToLayout(s);
            if (e.target.closest('[data-sn-souv-edit]')) { dlg.close(); ext.openPetEditor(s.pet, () => openSouvenir(petId), {}, {jump: 'pe9'}); }
        });
    }
    /** 📐 dans un nouveau livre, ou à la fin d'un livre de famille existant (atelier de mise en page) */
    function souvenirToLayout(s) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        form({eyebrow: '📐', title: i18n('Mettre dans un livre'), submit: i18n('Mettre dans le livre'),
            body: `<fieldset class="sn-radios"><label><input type="radio" name="to" value="new" checked> ${esc(i18n('Un nouveau livre'))}</label><label><input type="radio" name="to" value="end"> ${esc(i18n('À la fin d’un livre existant (le livre de famille)'))}</label></fieldset><div data-pick hidden>${P().pickerField({name: 'ly', kind: 'layout', inline: true})}</div>`,
            onOpen: d => d.addEventListener('change', e => { if (e.target.name === 'to') d.querySelector('[data-pick]').hidden = e.target.value !== 'end'; }),
            onSubmit: async f => {
                let doc, id = 0, name = i18n('En souvenir de {n}', {n: s.pet.title}), rev = '';
                if (f.elements.to.value === 'end') { id = Number(f.elements.ly?.value) || 0; if (!id) { toast(i18n('Choisis le livre.')); return false; } const r = await A().api('layout_doc', {id}); doc = K.cleanDoc(r.doc); name = r.name; rev = r.rev; }
                else { const th = (K.THEMES || [])[0]; doc = K.themeDoc(th, ''); doc.title = name; doc.pages = []; }
                const pg = {id: K.nid('p'), master: doc.pages.at?.(-1)?.master || 'A', items: []}; doc.pages.push(pg);
                const b = K.box(doc, doc.pages.length - 1);
                pg.items.push(K.textItem({x: b.x, y: b.y, w: b.w, h: 16, html: `<p data-ps="ps-chapter">🕯 ${esc(s.pet.title)}</p>`, name: i18n('Titre')}));
                let y0 = b.y + 20;
                s.photos.slice(0, 2).forEach((m, i) => { const w = (b.w - 4) / 2; pg.items.push(K.shapeItem('frame', {x: b.x + i * (w + 4), y: y0, w, h: w * 0.75, src: `media/${m.filename}`, srcName: m.title || '', mediaId: Number(m.id) || undefined, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Photo')})); });
                if (s.photos.length) y0 += (b.w - 4) / 2 * 0.75 + 6;
                pg.flowTop = y0;
                const box = document.createElement('div'); box.innerHTML = s.html; box.querySelectorAll('.sn-candle, h2, .sn-photos').forEach(x => x.remove());
                const paras = [...box.querySelectorAll('h3,p,li,.sn-text')].map(el => ({ps: el.tagName === 'H3' ? 'ps-head' : 'ps-body', text: el.textContent.replace(/\s+/g, ' ').trim()})).filter(p => p.text);
                K.flow(doc, paras.length ? paras : [{ps: 'ps-body', text: s.pet.title}], {first: pg});
                K.openEditor({id, name, doc, rev});
                toast(i18n('Posé dans le livre : vérifie, puis enregistre-le.'));
            }});
    }
    function pickPet(title, then, filter = () => true) {
        form({eyebrow: '🐾', title, submit: i18n('Ouvrir'), body: `<div><span class="pk-lab">${esc(i18n('Animal'))}</span>${P().pickerField({name: 'pet_id', kind: 'pet', value: null})}</div>`,
            onSubmit: async f => { const id = Number(f.elements.pet_id?.value) || 0; if (!id) { toast(i18n('Choisis un animal.')); return false; } setTimeout(() => then(id), 0); }});
        void filter;
    }

    /* ═════════════════════ 📱 8. La saisie rapide ═════════════════════ */
    const SOINS = {eggs: ['quickEggs', 'openEggs', 'eggsDialog'], care: ['quickCare', 'openCare', 'careDialog'], walk: ['quickWalk', 'openWalk', 'walkDialog']};
    /** une fonction de heritage-suivi-soins.js, sinon null. Points d'accroche attendus (tous facultatifs) :
     *  LCNDA_EXT.suiviSoins.quick = {eggs(opts), care(opts), walk(opts)} (ou quickEggs / openEggs / eggsDialog…) : la fenêtre de saisie ;
     *  LCNDA_EXT.suiviSoins.widgets = {sv_care, sv_eggs, sv_walks : {load?(widgets), render(index, widget, span, data)}}
     *  ou LCNDA_EXT.suiviSoins.widget(type, boîte, widget) qui remplit la boîte. */
    function soinsFn(kind) {
        const S = ext.suiviSoins; if (!S) return null;
        if (typeof S.quick?.[kind] === 'function') return S.quick[kind];
        for (const k of SOINS[kind] || []) if (typeof S[k] === 'function') return S[k];
        return null;
    }
    function openQuick() {
        if (RO()) return toast(i18n('Lecture seule : la saisie rapide n’est pas possible ici.'));
        const btn = (attr, ic, label) => `<button type="button" class="sn-qbtn" ${attr}><span aria-hidden="true">${ic}</span>${esc(label)}</button>`;
        const items = [btn('data-sn-q="obs"', '👁', i18n('Observation')), soinsFn('eggs') ? btn('data-sn-q="eggs"', '🥚', i18n('Œufs du jour')) : '', soinsFn('care') ? btn('data-sn-q="care"', '💊', i18n('Soin donné')) : '', soinsFn('walk') ? btn('data-sn-q="walk"', '🚶', i18n('Promenade')) : '', btn('data-sn-q="count"', '🔢', i18n('Comptage')), btn('data-sn-q="pheno"', '🌸', i18n('Arrivée vue aujourd’hui'))].filter(Boolean);
        const dlg = ext.openDialog({eyebrow: '📱 ' + i18n('SAISIE RAPIDE'), title: i18n('Qu’as-tu à noter ?'), submitLabel: i18n('Fermer'), onSubmit: () => true, body: `<div class="sn-quick">${items.join('')}</div>`});
        dlg.classList.add('sn-dialog', 'sn-quick-dlg');
        dlg.addEventListener('click', e => {
            const b = e.target.closest('[data-sn-q]'); if (!b) return; const k = b.dataset.snQ; dlg.close();
            if (k === 'obs') return SV().openObservation ? SV().openObservation({}) : toast(i18n('Le suivi des animaux n’est pas chargé.'), 'error');
            if (k === 'count') return quickCount();
            if (k === 'pheno') return quickPheno();
            const fn = soinsFn(k); if (fn) Promise.resolve(fn({})).catch(err => toast(err?.message || String(err), 'error'));
        });
    }
    async function quickCount() {
        const {D} = await loadAll(), sites = D.sites || [];
        if (!sites.length) return siteNew('jardin', i18n('Nouveau site de suivi'), i18n('Mon jardin'), () => quickCount());
        form({eyebrow: '🔢', title: i18n('Comptage'), submit: i18n('Ajouter'),
            body: `<div class="form-grid"><label>${esc(i18n('Site'))}<select name="site_id">${sites.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label><label>${esc(i18n('Ce qu’on compte'))}<input name="unit" maxlength="40" placeholder="${esc(i18n('moineaux domestiques'))}"></label><label>${esc(i18n('Nombre'))}<input type="number" name="number" min="0" required inputmode="numeric" class="sn-bignum"></label></div>`,
            onSubmit: async f => { const v = Object.fromEntries(new FormData(f)); await svWrite('save_count', {id: 0, site_id: Number(v.site_id), date: todayIso(), time: nowTime(), what: 'passage', what_text: '', number: v.number, unit: v.unit, observer: '', note: ''}); toast(i18n('Comptage ajouté.'), 'success'); afterWrite(); }});
    }
    async function quickPheno() {
        const {N} = await loadAll(), evs = N.pheno_events || [];
        if (!evs.length) return phenoEventDialog(null);
        form({eyebrow: '🌸', title: i18n('Arrivée vue aujourd’hui'), submit: i18n('Noter'), body: `<div class="sn-radios">${evs.map((e, i) => `<label><input type="radio" name="ev" value="${e.id}"${i ? '' : ' checked'}> ${esc(e.icon || '🌸')} ${esc(e.label)}</label>`).join('')}</div>`,
            onSubmit: async f => { await write('save_pheno_date', {event_id: Number(f.elements.ev.value), date: todayIso()}); toast(i18n('Date notée.'), 'success'); afterWrite(); }});
    }

    /* ═════════════════════ Les clics (fenêtres et widgets) ═════════════════════ */
    document.addEventListener('click', async e => {
        const t = e.target.closest?.('[data-sn-open], [data-sn-nest-new], [data-sn-nest-season], [data-sn-nest-edit], [data-sn-garden-new], [data-sn-hour], [data-sn-pheno-new], [data-sn-pheno-date], [data-sn-pheno-edit], [data-sn-pheno-del], [data-sn-tank-new], [data-sn-measure], [data-sn-change], [data-sn-molt], [data-sn-del], [data-sn-reg-new], [data-sn-reg-edit], [data-sn-reg-print], [data-sn-reg-csv]');
        if (!t) return;
        e.preventDefault();
        const d = t.dataset, box = t.closest('[data-sn-view]'), redraw = () => box?._redraw?.();
        try {
            if (d.snOpen) return OPEN[d.snOpen]?.();
            if (d.snRegPrint !== undefined) { const {D, N} = await loadAll(); return printHtml(i18n('Registre des entrées et sorties'), registerHtml(D, N, box)); }
            if (d.snRegCsv !== undefined) return registerCsvDownload(box);
            if (RO()) return; // tout le reste écrit
            if (d.snNestNew !== undefined) return siteNew('nichoir', i18n('Nouveau nichoir'), i18n('Nichoir du cerisier'), redraw);
            if (d.snNestSeason) return nestDialog(Number(d.snNestSeason), null, redraw);
            if (d.snNestEdit) { const {N} = await loadAll(); const s = (N.nests || []).find(x => x.id === Number(d.snNestEdit)); if (s) nestDialog(s.site_id, s, redraw); return; }
            if (d.snGardenNew !== undefined) { const r = await svWrite('save_site', {id: 0, name: i18n('Mon jardin'), kind: 'jardin', note: '', outline: []}); savePrefs({birdSite: r.id}); afterWrite(); return redraw(); }
            if (d.snHour !== undefined) return countHour();
            if (d.snPhenoNew !== undefined) return phenoEventDialog(redraw);
            if (d.snPhenoDate) return phenoDateDialog(Number(d.snPhenoDate), null, redraw);
            if (d.snPhenoEdit) { const {N} = await loadAll(); const c = (N.pheno_dates || []).find(x => x.id === Number(d.snPhenoEdit)); if (c) phenoDateDialog(c.event_id, c, redraw); return; }
            if (d.snPhenoDel) return del('pheno_event', Number(d.snPhenoDel), i18n('Événement supprimé (ses dates aussi).'), redraw);
            if (d.snTankNew !== undefined) return siteNew('aquarium', i18n('Nouveau bac'), i18n('Aquarium du salon'), redraw);
            if (d.snMeasure) return measureDialog(Number(d.snMeasure), redraw);
            if (d.snChange) return changeDialog(Number(d.snChange), redraw);
            if (d.snMolt) return moltDialog(Number(d.snMolt), redraw);
            if (d.snDel) return del(d.snDel, Number(d.id), i18n('Supprimé.'), redraw);
            if (d.snRegNew !== undefined) return registerDialog(null, redraw);
            if (d.snRegEdit) { const {N} = await loadAll(); const r = (N.register || []).find(x => x.id === Number(d.snRegEdit)); if (r) registerDialog(r, redraw); return; }
        } catch (err) { toast(err?.message || String(err), 'error'); }
    });
    const OPEN = {nests: openNests, birds: openBirds, pheno: openPheno, dwc: openDwc, tanks: openTanks, register: openRegister, souvenir: () => openSouvenir(0), quick: openQuick};

    /* ═════════════════════ L'en-tête du Suivi (⋯ Plus) ═════════════════════ */
    ext.suivi = ext.suivi || {};
    ext.suivi.headerMore = ro => [
        ...(ro ? [] : [`<button type="button" data-sn-open="quick">📱 ${esc(i18n('Saisie rapide'))}</button>`]),
        `<button type="button" data-sn-open="nests">🪺 ${esc(i18n('Nichoirs'))}</button>`, `<button type="button" data-sn-open="birds">🐦 ${esc(i18n('Oiseaux du jardin'))}</button>`,
        `<button type="button" data-sn-open="pheno">🌸 ${esc(i18n('Dates d’arrivée'))}</button>`, `<button type="button" data-sn-open="tanks">🐠 ${esc(i18n('Aquarium, terrarium, bassin'))}</button>`,
        `<button type="button" data-sn-open="register">📒 ${esc(i18n('Registre des entrées et sorties'))}</button>`, `<button type="button" data-sn-open="souvenir">🕯 ${esc(i18n('Page souvenir'))}</button>`,
        ...(ro ? [] : [`<button type="button" data-sn-open="dwc">🧾 ${esc(i18n('Export Darwin Core'))}</button>`])];
    // 🕯 sur la fiche d'un animal parti : le bouton de sa page souvenir (dans le bloc « Caractéristiques »)
    ext.afterPerson = ext.afterPerson || [];
    ext.afterPerson.push(() => {
        const st = A()?.state, det = st?.currentPerson; if (det?.person?.kind !== 'animal') return;
        const a = det.heritage?.animal; if (!a?.id || !(a.data?.deceased || a.data?.death_date)) return;
        const btn = document.querySelector(`[data-pet-editfor="${a.id}"]`); if (!btn || btn.parentElement.querySelector('[data-sn-souv]')) return;
        btn.insertAdjacentHTML('beforebegin', `<button type="button" class="button small secondary" data-sn-souv="${a.id}" title="${esc(i18n('Page souvenir'))}">🕯</button>`);
    });
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-sn-souv]'); if (b) { e.preventDefault(); openSouvenir(Number(b.dataset.snSouv)); } });

    /* ═════════════════════ 🧩 9. Les widgets ═════════════════════ */
    const titleOf = (w, t) => { const x = String(w?.config?.title || '').trim() || i18n(t); return A()?.state?.module === 'dashboard' ? `🐾 ${x}` : x; };
    const go = (k, label) => `<button type="button" class="button small secondary" data-sn-open="${k}">↗ ${esc(i18n(label))}</button>`;
    const load = () => loadAll().catch(() => null);
    const off = () => (A().empty ? A().empty(i18n('Le suivi n’a pas pu se charger.'), {icon: '⚠️'}) : '');
    const MINE = {
        sv_nest: ['🪺 Nichoirs', '6', 'Les nichoirs : occupés cette année, l’espèce, les œufs, les éclosions, les envols.', (w, X) => {
            const y = new Date().getFullYear(), nests = sitesOfKind(X.D, NEST_RE);
            if (!nests.length) return A().empty(i18n('Aucun nichoir pour l’instant.'), {icon: '🪺', action: RO() ? null : {label: '＋ ' + i18n('Nouveau nichoir'), attrs: 'data-sn-nest-new'}});
            return `<div class="sn-rows">${nests.map(s => { const n = (X.N.nests || []).filter(x => x.site_id === s.id).sort((a, b) => b.year - a.year)[0]; return `<div class="sn-row"><b>🪺 ${esc(s.name)}</b><span>${n && n.year === y ? (n.occupied ? `${esc(n.species || i18n('occupé'))} · 🥚 ${n.eggs ?? '–'} · 🐣 ${n.hatched ?? '–'} · 🕊 ${n.fledged ?? '–'}` : esc(i18n('vide'))) : `<small class="muted">${esc(i18n('rien noté en {y}', {y}))}</small>`}</span></div>`; }).join('')}</div>${go('nests', 'Ouvrir')}`;
        }],
        sv_pheno: ['🌸 Dates d’arrivée', '6', 'Les premières hirondelles, le premier coucou… comparés aux années d’avant.', (w, X) => {
            const evs = X.N.pheno_events || [];
            if (!evs.length) return A().empty(i18n('Aucun événement suivi pour l’instant.'), {icon: '🌸', action: RO() ? null : {label: '＋ ' + i18n('Événement à suivre'), attrs: 'data-sn-pheno-new'}});
            return `<div class="sn-rows">${evs.slice(0, Math.max(1, Number(w.limit) || 6)).map(ev => { const c = phenoCompare((X.N.pheno_dates || []).filter(d => d.event_id === ev.id)).pop(); return `<div class="sn-row"><b>${esc(ev.icon || '🌸')} ${esc(ev.label)}</b><span>${c ? `${esc(dayMonth(c.iso))} ${c.year} · <small class="muted">${esc(gapText(c))}</small>` : `<small class="muted">${esc(i18n('Pas encore de date.'))}</small>`}</span></div>`; }).join('')}</div>${go('pheno', 'Ouvrir')}`;
        }],
        sv_tank: ['🐠 Aquarium', '4', 'Les dernières mesures de l’eau et le dernier changement d’eau.', (w, X) => {
            const tanks = sitesOfKind(X.D, TANK_RE);
            if (!tanks.length) return A().empty(i18n('Aucun bac pour l’instant.'), {icon: '🐠', action: RO() ? null : {label: '＋ ' + i18n('Nouveau bac'), attrs: 'data-sn-tank-new'}});
            return tanks.slice(0, 3).map(t => { const ser = measureSeries(X.N.measures, t.id).slice(0, 4), ch = (X.N.changes || []).filter(c => c.site_id === t.id).sort((a, b) => b.iso.localeCompare(a.iso))[0];
                return `<div class="sn-tankw"><b>🐠 ${esc(t.name)}</b>${ser.map(s => `<span class="sn-param is-mini"><small>${esc(s.param)}</small> <b>${num(s.last.v, 2)} ${esc(s.unit)}</b>${sparkSvg(s.pts, {w: 70, h: 20, label: s.param})}</span>`).join('')}<small class="muted">💧 ${ch ? esc(i18n('il y a {n} jours', {n: daysBetween(ch.iso, todayIso())})) : esc(i18n('aucun changement noté'))}</small></div>`; }).join('') + go('tanks', 'Ouvrir');
        }],
        sv_birds: ['🐦 Oiseaux du jardin', '6', 'Les espèces vues cette année au jardin et le plus grand nombre vu en même temps.', (w, X) => {
            const r = gardenBirds(X.D, {siteIds: birdSites(X.D).map(s => s.id), year: new Date().getFullYear()}), next = nextCountDate(prefs().hourRule);
            return `${r.species.length ? `<p><b>${esc(i18n('{n} espèces cette année', {n: r.species.length}))}</b></p><div class="sn-chips">${r.species.slice(0, 12).map(s => `<span class="sn-chip">${esc(s.name)} <b>${s.max}</b></span>`).join('')}</div>` : A().empty(i18n('Aucun oiseau compté cette année.'), {icon: '🐦'})}<p class="muted">⏱ ${esc(i18n('Prochaine heure de comptage : le week-end du {d}', {d: dayMonth(next.sat)}))}</p>${go('birds', 'Ouvrir')}`;
        }],
    };
    Object.entries(MINE).forEach(([k, [label, , , body]]) => {
        ext.dashboard[k] = {load, render: (index, w, span, X) => A().card(index, titleOf(w, label), '', X?.N ? body(w, X) : off(), span)};
    });
    // ceux de l'autre aide (heritage-suivi-soins.js) : seulement si ses fonctions sont là ; jamais d'erreur si elles manquent
    const THEIRS = {sv_care: ['🩺 Prochains soins', '6', 'Les soins à donner bientôt (vaccins, vermifuges, traitements).'], sv_eggs: ['🥚 Œufs de la semaine', '4', 'Les œufs ramassés ces sept derniers jours.'], sv_walks: ['🚶 Promenades', '4', 'Les sorties de la semaine : durée et distance.']};
    function theirWidget(k) {
        const S = ext.suiviSoins; if (!S) return null;
        const w = S.widgets?.[k]; if (w && typeof w.render === 'function') return w;
        if (typeof S.widget === 'function') return {render: (index, wd, span) => { const id = 'sn-' + Math.random().toString(36).slice(2, 9); setTimeout(() => { const box = document.getElementById(id); if (box) Promise.resolve(S.widget(k, box, wd)).catch(e => { box.textContent = e?.message || String(e); }); }, 0); return A().card(index, titleOf(wd, THEIRS[k][0]), '', `<div id="${id}"></div>`, span); }};
        return null;
    }
    const safeTheirs = k => ({load: async ws => { const t = theirWidget(k); try { return t?.load ? await t.load(ws) : null; } catch (_) { return null; } },
        render: (index, w, span, data) => { const t = theirWidget(k); if (!t) return A().card(index, titleOf(w, THEIRS[k][0]), '', A().empty ? A().empty(i18n('Cette partie du suivi n’est pas installée.'), {icon: '🧩'}) : '', span); try { return t.render(index, w, span, data); } catch (e) { return A().card(index, titleOf(w, THEIRS[k][0]), '', esc(e?.message || String(e)), span); } }});
    let registered = false;
    function register() {
        const app = A(); if (!app?.defaultDashboardBlocks) return false;
        const add = (k, label, span, info) => { if (!app.defaultDashboardBlocks.some(x => x[0] === k)) app.defaultDashboardBlocks.push([k, i18n(label)]); if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[k] = span; if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[k] = i18n(info); };
        Object.entries(MINE).forEach(([k, [l, span, info]]) => add(k, l, span, info));
        Object.entries(THEIRS).forEach(([k, [l, span, info]]) => { if (!theirWidget(k)) return; if (!ext.dashboard[k]) ext.dashboard[k] = safeTheirs(k); add(k, l, span, info); });
        if (app.defaultDashboardBlockLimits) Object.assign(app.defaultDashboardBlockLimits, {sv_pheno: 6});
        ext.widgetFamilies = Object.assign(ext.widgetFamilies || {}, Object.fromEntries([...Object.keys(MINE), ...Object.keys(THEIRS)].map(k => [k, 'animals'])));
        registered = true; return true;
    }
    ext.widgetFamilies = Object.assign(ext.widgetFamilies || {}, Object.fromEntries([...Object.keys(MINE), ...Object.keys(THEIRS)].map(k => [k, 'animals'])));
    register();
    document.addEventListener('DOMContentLoaded', register, {once: true});
    W.addEventListener?.('load', register, {once: true}); // les widgets de l'autre aide, chargée après
    void registered;

    Object.assign(ext.suiviNature, {openNests, openBirds, openPheno, openDwc, openTanks, openRegister, openSouvenir, openQuick, soinsFn, register, MINE, THEIRS});
})();
