/**
 * LCNDA — 🏘 Les communes des autres pays (Gemeinden, comuni, municipios, gminy…), téléchargées pays par pays, à la demande.
 * La France, la Belgique, la Suisse et le Luxembourg ont leurs communes livrées avec l'app (assets/data/geo/<pays>-communes.json.gz) ;
 * les autres pays : un pack par pays (tw-communes_<pays>.json.gz), fabriqué par .github/workflows/communes-monde.yml
 * (scripts/communes-monde/) et déposé dans la version GitHub « telech-w-communes ». Le petit index des pays disponibles
 * (assets/data/geo/communes-monde.json : nom, nombre de communes, poids, source, licence) est livré : la taille « ≈ X Mo » est dite
 * sans rien demander à Internet. Installation, ↶ Annuler, 🗑 Désinstaller : le chemin commun des grands packs (app-grands-packs.js,
 * lib/grands_packs.php, lot « w ») ; seul le nom du pack est demandé au dépôt GitHub de LCNDA : rien de personnel n'est envoyé.
 * Mode consultation et invités du réseau local : rien ne se télécharge, rien ne se retire (les communes déjà installées restent lisibles).
 * Une fois installé, le pack se lit sans Internet (le routeur le sert à l'adresse assets/data/tw-communes_<pays>.json.gz) :
 *   - Diagrammes, carte « 🌍 Un autre pays… » : le niveau « Communes (villes) » apparaît (heritage-diagram-cartes.js, fond w-<PAYS>-communes) ;
 *     tant qu'il n'est pas installé, les réglages proposent « ⤓ Télécharger les communes de <pays> (≈ X Mo) » (offerHtml) ;
 *   - Mes grilles : une case peut être liée à une commune d'un pays installé (heritage-diagram-cartes-plus3.js) ;
 *   - Carte libre : une source « Communes : <pays> » par pays installé, et « communes_monde » (params.country) qui dit quoi
 *     télécharger quand il manque (fc.notice.kind = 'install'). Chaque commune reçoit properties.count (ctx.events ou ctx.rows : par
 *     ses coordonnées, point dans le polygone, puis par son code ou son nom).
 *   - 🗺 Carte, fond « Hors ligne » (et toutes les cartes qui en prennent les tuiles : fiches, Carte de la vie, Mes cartes…) : les
 *     contours sont dessinés par le serveur dès le zoom 9 (lib/offline_world_communes.php) ; la Carte montre la source ↗ de chaque
 *     pack visible, propose « ⤓ Contours des communes de <pays> (≈ X Mo) » pour le pays regardé (✕ : ne plus proposer) et
 *     « 👪 Installer les pays de ma famille… » (les pays des événements, comptés sur l'ordinateur ; on coche, rien sans accord).
 * window.LCNDA_EXT.communesMonde = {tileSig, owcInfo, whereIs, familyDialog, index, refresh, isInstalled, installedList, countryName, approx, packOf, baseId, offerHtml, install, remove,
 *   load, toGeoJSON, countEvents, placeOf, sourceDef}
 * Essai : tests/test-communes-monde.js.
 */
(function (root) {
    'use strict';
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const GP = () => ext.grandsPacks || null;
    const DC = () => ext.diagramCartes || null;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => !!(root.document?.body?.classList.contains('is-kiosk') || root.LCNDA_GUEST);
    const INDEX_URL = 'assets/data/geo/communes-monde.json', INDEX_V = 1;
    const CC_RE = /^[A-Z]{2}$/;
    const packOf = cc => `tw-communes_${String(cc).toLowerCase()}`;
    const baseId = cc => `w-${String(cc).toUpperCase()}-communes`;
    const ccOfPack = id => { const m = String(id).match(/^tw-communes_([a-z]{2})$/); return m ? m[1].toUpperCase() : ''; };
    const fmtSize = b => (GP()?.fmtSize ? GP().fmtSize(b) : `${(Math.round((Number(b) || 0) / 1e5) / 10).toLocaleString('fr-FR')} ${T('Mo')}`);

    /* ─────────── le petit index livré (aucune requête vers Internet) ─────────── */
    let idx = null, idxP = null;
    function index() {
        if (idx) return Promise.resolve(idx);
        if (!idxP) idxP = (typeof fetch === 'function' ? fetch(`${INDEX_URL}?v=${INDEX_V}`, {credentials: 'same-origin'}) : Promise.reject(new Error('fetch')))
            .then(r => (r.ok ? r.json() : {countries: []})).then(j => { idx = (Array.isArray(j?.countries) ? j.countries : []).filter(e => e && CC_RE.test(e.c)); registerSources(); paintOffers(); return idx; })
            .catch(() => { idxP = null; return []; });
        return idxP;
    }
    const entry = cc => (idx || []).find(e => e.c === String(cc).toUpperCase()) || null;
    const countryName = cc => entry(cc)?.n || DC()?.paysName?.(String(cc).toUpperCase()) || String(cc).toUpperCase();
    // « les communes d’Allemagne, du Brésil, des Pays-Bas, de Pologne » : en français, la préposition va avec le pays ; ailleurs, le nom seul
    const DU = new Set(['BR', 'CA', 'DK', 'MX', 'MA', 'PT', 'LU', 'JP', 'CL', 'PE', 'VE', 'SN', 'CM', 'NE', 'TD', 'GA', 'KE', 'NG', 'GH', 'BJ', 'TG', 'MR', 'ML', 'BF', 'VN', 'LB', 'QA', 'YE', 'KW', 'PK', 'NP', 'CO', 'EC', 'PY', 'UY', 'NI', 'SV', 'HN', 'GT', 'BZ', 'SR', 'GY', 'MZ', 'ZW', 'MW', 'RW', 'BI', 'SD', 'SS', 'SO', 'KZ', 'KG', 'TJ', 'TM', 'UZ', 'AF', 'BT', 'MM', 'KH', 'LA', 'BN', 'TL', 'VU']);
    const DES = new Set(['NL', 'US', 'AE', 'PH', 'KM', 'MV', 'SC', 'BS', 'MH', 'SB', 'FM']);
    const fr = () => (root.LCNDA_I18N?.lang || 'fr') === 'fr';
    const ofCountry = cc => { const n = countryName(cc), c = String(cc).toUpperCase(); if (!fr()) return n;
        if (DES.has(c)) return `des ${n.replace(/^(les|Les) /, '')}`; if (DU.has(c)) return `du ${n.replace(/^(le|Le) /, '')}`; return /^[AEIOUYÉÈÂÎÔ]/i.test(n) ? `d’${n}` : `de ${n}`; };
    const approx = id => { const e = entry(ccOfPack(id) || id); return Number(e?.size) || 0; };

    /* ─────────── ce qui est installé (lu sur l'ordinateur : gp_status) ─────────── */
    let installed = new Set();
    function refresh() {
        const gp = GP(); if (!gp?.status) return Promise.resolve(false);
        // → true si la liste a changé
        return gp.status(true).then(st => { const was = [...installed].sort().join(); installed = new Set(Object.keys(st?.packs || {}).map(ccOfPack).filter(Boolean));
            return was !== [...installed].sort().join(); }).catch(() => false);
    }
    /** la première fois qu'on en a besoin : lire ce qui est installé (puis tout se redessine si la liste change) */
    let started = false;
    function ensure() { if (started) return; started = true; refresh().then(d => { if (d) changed(); }); }
    const isInstalled = cc => { ensure(); return installed.has(String(cc || '').toUpperCase()); };
    const installedList = () => { ensure(); return [...installed].sort((a, b) => countryName(a).localeCompare(countryName(b), 'fr')); };
    /** un pays installé ou retiré : le fond est relu, les réglages ouverts se refont, la carte libre connaît la source */
    function changed() {
        const dc = DC(); if (dc?.forget) { (idx || []).forEach(e => dc.forget(baseId(e.c))); installed.forEach(cc => dc.forget(baseId(cc))); }
        registerSources(); paintOffers(); owcInfo(true);
        // 🗺 la Carte ouverte sur le fond hors ligne : redessinée (les nouvelles tuiles ont une autre adresse : &w=)
        if (A().state?.module === 'carte' && root.document?.querySelector?.('#map-stage .cmw-map')) { try { A().setModule?.('carte', false); } catch (_) {} }
        try { root.dispatchEvent?.(new CustomEvent('lcnda:communes-monde', {detail: {installed: installedList()}})); } catch (_) {}
        // l'éditeur de diagramme ouvert : ses réglages se refont (le niveau « Communes (villes) » apparaît ou part)
        root.document?.querySelectorAll?.('select[data-opt="country"]').forEach(sel => { try { sel.dispatchEvent(new Event('input', {bubbles: true})); } catch (_) {} });
    }

    /* ─────────── ⤓ le bouton (réglages des cartes, carte libre) ─────────── */
    function offerHtml(cc) {
        cc = String(cc || '').toUpperCase(); if (!CC_RE.test(cc)) return '';
        if (!idx) { index(); return `<p class="muted" data-cmw-offer="${esc(cc)}"></p>`; }
        const e = entry(cc);
        if (isInstalled(cc)) {
            return `<p class="muted cmw-offer" data-cmw-offer="${esc(cc)}">🏘 ${esc(T('Communes {p} installées : le niveau « Communes (villes) » marche sans Internet.', {p: ofCountry(cc)}))}${e?.licence ? ` <small>${esc(T('Source : {s} ({l})', {s: e.source || '', l: e.licence}))}</small>` : ''}`
                + `${kiosk() ? '' : ` <button type="button" class="btn-link" data-cmw-remove="${esc(cc)}" title="${esc(T('Désinstaller les communes {p}', {p: ofCountry(cc)}))}">🗑 ${esc(T('Désinstaller'))}</button>`}</p>`;
        }
        if (!e) return `<p class="muted cmw-offer" data-cmw-offer="${esc(cc)}">${esc(T('Les communes {p} ne sont pas encore proposées au téléchargement.', {p: ofCountry(cc)}))}</p>`;
        if (kiosk()) return `<p class="muted cmw-offer" data-cmw-offer="${esc(cc)}">${esc(T('Mode consultation : rien ne se télécharge.'))}</p>`;
        const size = Number(e.size) || 0;
        return `<div class="cmw-offer" data-cmw-offer="${esc(cc)}"><button type="button" class="button small secondary" style="white-space:normal;max-width:100%;height:auto;text-align:left" data-cmw-install="${esc(cc)}">⤓ ${esc(size ? T('Télécharger les communes {p} (≈ {s})', {p: ofCountry(cc), s: fmtSize(size)}) : T('Télécharger les communes {p}', {p: ofCountry(cc)}))}</button> <span class="muted" data-gp-progress="${esc(packOf(cc))}"></span>`
            + `<br><small class="muted">${esc(T('{n} {w}. Seul le nom du pack est demandé au dépôt de LCNDA : rien de personnel n’est envoyé.', {n: Number(e.units || 0).toLocaleString('fr-FR'), w: e.word || T('communes')}))}${e.licence ? ' ' + esc(T('Source : {s} ({l})', {s: e.source || '', l: e.licence})) : ''}</small></div>`;
    }
    function paintOffers() { root.document?.querySelectorAll?.('[data-cmw-offer]').forEach(el => { const h = offerHtml(el.dataset.cmwOffer); if (!h) return; const t = root.document.createElement('div'); t.innerHTML = h; const n = t.firstElementChild; if (n && n.outerHTML !== el.outerHTML) el.replaceWith(n); }); }

    async function install(cc) {
        cc = String(cc || '').toUpperCase(); if (!CC_RE.test(cc)) return false;
        if (kiosk()) { A().toast?.(T('Mode consultation : rien ne se télécharge.'), 'error'); return false; }
        const gp = GP(); if (!gp?.install) return false;
        const ok = await gp.install(packOf(cc));
        await refresh(); changed();
        return ok;
    }
    async function remove(cc) {
        cc = String(cc || '').toUpperCase(); if (!CC_RE.test(cc) || kiosk()) return false;
        const gp = GP(); if (!gp?.remove) return false;
        await gp.remove(packOf(cc));
        await refresh(); changed();
        return true;
    }

    /* ─────────── lire un pays installé ; compter ce qui tombe dans chaque commune ─────────── */
    const load = cc => { const dc = DC(); if (!dc?.load) return Promise.reject(new Error(T('Les cartes ne sont pas chargées.'))); return dc.load(baseId(cc)); };
    /** les communes (fond décodé par heritage-diagram-cartes.js) → GeoJSON ; bbox : seulement celles qui touchent ce cadre */
    function toGeoJSON(base, bbox = null) {
        const ring = r => { const out = []; for (let i = 0; i < r.length; i += 2) out.push([Math.round(r[i] * 1e5) / 1e5, Math.round(r[i + 1] * 1e5) / 1e5]); if (out.length && (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])) out.push(out[0].slice()); return out; };
        const hit = z => !bbox || !(z.bbox[2] < bbox[0] || z.bbox[0] > bbox[2] || z.bbox[3] < bbox[1] || z.bbox[1] > bbox[3]);
        return {type: 'FeatureCollection', features: base.zones.filter(hit).map(z => ({type: 'Feature', id: z.id, geometry: {type: 'MultiPolygon', coordinates: z.polys.map(p => p.map(ring))},
            properties: {code: z.id, name: z.name, label: z.name, parent: z.parent, alt: z.alt.slice(), labelPoint: z.label}}))};
    }
    /** la commune d'un événement : par ses coordonnées (point dans le polygone), sinon par son code, puis son nom (+ sa région) */
    function placeOf(base, e) {
        const dc = DC(); if (!dc || !e) return null;
        const lat = Number(e.lat), lon = Number(e.lon ?? e.lng);
        if (Number.isFinite(lat) && Number.isFinite(lon) && e.lat !== null && e.lat !== '' && (e.lon ?? e.lng) !== null) { const z = dc.zoneAt(base, lon, lat); if (z) return z; }
        for (const c of [e.code, e.insee]) { const k = String(c ?? '').trim(); if (k && /\d/.test(k)) { const z = dc.matchCommune(base, k).z; if (z) return z; } } // « 09162000 », « DE-09162000 »
        const name = String(e.place ?? e.name ?? e.label ?? '').trim(); if (!name) return null;
        const ctry = String(e.country ?? '').trim(); if (ctry && base.country.length && !base.country.includes(ctry.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim())) return null; // un autre pays : pas cherché par son nom
        return dc.matchCommune(base, name, [e.county, e.state, e.region]).z || null;
    }
    /** {byCode: Map(code → nombre), unplaced} ; e.n : le poids d'une ligne (1 sinon) */
    function countEvents(base, events) {
        const byCode = new Map(); let unplaced = 0;
        (events || []).forEach(e => { const z = placeOf(base, e); if (z) byCode.set(z.id, (byCode.get(z.id) || 0) + (Number(e?.n) > 0 ? Number(e.n) : 1)); else unplaced++; });
        return {byCode, unplaced};
    }

    /* ─────────── 🖌 la Carte libre : une source par pays installé (+ « communes_monde » qui dit quoi télécharger) ─────────── */
    const optsOf = ctx => ({...(ctx?.options || {}), ...(ctx?.layer?.options || {}), ...(ctx?.layer?.params || {}), ...(ctx?.params || {})});
    const bboxOf = ctx => { const b = ctx?.bbox || ctx?.view?.bbox || ctx?.spec?.view?.bbox; return Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[0] < b[2] && b[1] < b[3] ? b.map(Number) : null; };
    function sourceDef(fixed = '') {
        const e = fixed ? entry(fixed) : null;
        return {
            label: fixed ? T('Communes : {p}', {p: countryName(fixed)}) : T('Communes d’un autre pays (téléchargées)'), group: T('Communes du monde (téléchargées)'), needsNet: false, kind: 'polygons',
            attribution: e?.source ? `${e.source} (${e.licence || ''})` : T('Voir la source de chaque pays'), licence: e?.licence || T('Voir la source de chaque pays'), url: e?.url || 'https://github.com/victorbaissait/lcnda/releases/tag/telech-w-communes',
            async load(ctx = {}) {
                const cc = String(fixed || optsOf(ctx).country || '').toUpperCase(), fc0 = extra => ({type: 'FeatureCollection', features: [], attribution: '', licence: '', url: '', ...extra});
                if (!CC_RE.test(cc)) return fc0({notice: {kind: 'nobbox', text: T('Choisis d’abord le pays.')}});
                await index();
                if (!isInstalled(cc)) { if (!installed.size) await refresh();
                    if (!isInstalled(cc)) { const en = entry(cc); return fc0({notice: {kind: 'install', cc, size: Number(en?.size) || 0, html: offerHtml(cc),
                        text: en ? T('Les communes {p} ne sont pas installées : Réglages de la carte → « ⤓ Télécharger les communes {p} (≈ {s}) ».', {p: ofCountry(cc), s: fmtSize(en.size)}) : T('Les communes {p} ne sont pas encore proposées au téléchargement.', {p: ofCountry(cc)})}}); } }
                const base = await load(cc), fc = toGeoJSON(base, bboxOf(ctx));
                Object.assign(fc, {attribution: base.attr, licence: entry(cc)?.licence || '', url: entry(cc)?.url || '', bbox: base.bbox});
                const ev = ctx.events || ctx.rows; if (Array.isArray(ev)) { const r = countEvents(base, ev); fc.features.forEach(f => { f.properties.count = r.byCode.get(f.properties.code) || 0; }); fc.counts = r; }
                return fc;
            }};
    }
    const done = new Set();
    function registerSources() {
        const cl = ext.carteLibre, defs = [['communes_monde', sourceDef('')], ...installedList().map(cc => [`communes_${cc.toLowerCase()}`, sourceDef(cc)])];
        if (!cl || typeof cl.registerSource !== 'function') { const pend = ext.carteLibrePending = Array.isArray(ext.carteLibrePending) ? ext.carteLibrePending : []; defs.forEach(([k, d]) => { if (!pend.some(([pk]) => pk === k)) pend.push([k, d]); }); return false; }
        defs.forEach(([k, d]) => { if (done.has(k) || (cl.sources && Object.prototype.hasOwnProperty.call(cl.sources, k))) return; try { cl.registerSource(k, d); done.add(k); } catch (_) {} });
        return true;
    }

    /* ─────────── 🗺 la Carte, fond « Hors ligne » : les contours sont dessinés par le serveur (lib/offline_world_communes.php,
       dès le zoom 9) ; ici : la source ↗ de chaque pack affiché, la proposition « ⤓ Contours des communes de … » pour le pays
       regardé, et « 👪 Pays de ma famille… ». Rien ne part sur Internet : le pays sous le centre est trouvé sur l'ordinateur. ─────────── */
    const tileSig = () => [...installed].sort().join('.').toLowerCase();
    let owc = null, owcP = null;
    function owcInfo(force = false) {
        if (force) { owc = null; owcP = null; }
        if (owc) return Promise.resolve(owc);
        if (!owcP) owcP = Promise.resolve(A().api ? A().api('gp_owc_info') : null).then(j => (owc = {packs: Array.isArray(j?.packs) ? j.packs : [], min: Number(j?.min_zoom) || 9})).catch(() => { owcP = null; return {packs: [], min: 9}; });
        return owcP;
    }
    const whereCache = new Map();
    function whereIs(lon, lat) {
        const k = `${Math.round(lon * 4) / 4},${Math.round(lat * 4) / 4}`;
        if (!whereCache.has(k)) { const p = Promise.resolve(A().api ? A().api('gp_owc_where', {lon: lon.toFixed(3), lat: lat.toFixed(3)}) : null).then(j => String(j?.cc || '')).catch(() => { whereCache.delete(k); return ''; }); whereCache.set(k, p); if (whereCache.size > 400) whereCache.delete(whereCache.keys().next().value); }
        return whereCache.get(k);
    }
    const DISMISS_KEY = 'lcnda-cmw-carte-non';
    const dismissed = () => { try { return new Set(JSON.parse(root.localStorage?.getItem(DISMISS_KEY) || '[]')); } catch (_) { return new Set(); } };
    const dismiss = cc => { try { const d = dismissed(); d.add(cc); root.localStorage?.setItem(DISMISS_KEY, JSON.stringify([...d].slice(-60))); } catch (_) {} };
    const BUILTIN = new Set(['FR', 'BE', 'CH', 'LU', 'MC']);
    const xToLon = (x, z) => x / (256 * 2 ** z) * 360 - 180;
    const yToLat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / (256 * 2 ** z); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };
    let mapTimer = 0, mapSeq = 0;
    function mapHint({stage, left, top, z, width, height}) {
        if (!stage) return;
        const src = stage.querySelector('#map-tiles .map-tile')?.getAttribute('src') || '';
        let box = stage.querySelector(':scope > .cmw-map');
        if (!/action=offline_tile/.test(src)) { box?.remove(); return; }
        if (!box) { box = root.document.createElement('div'); box.className = 'cmw-map'; box.setAttribute('aria-live', 'polite'); stage.appendChild(box);
            ['pointerdown', 'mousedown', 'touchstart', 'dblclick', 'wheel'].forEach(t => box.addEventListener(t, e => e.stopPropagation(), {passive: true})); } // pas de glissé de la carte depuis la boîte
        clearTimeout(mapTimer); const seq = ++mapSeq;
        mapTimer = setTimeout(async () => {
            const view = [xToLon(left, z), yToLat(top + height, z), xToLon(left + width, z), yToLat(top, z)];
            const lon = xToLon(left + width / 2, z), lat = yToLat(top + height / 2, z);
            ensure();
            const [inf, cc] = await Promise.all([owcInfo(), z >= 5 && !kiosk() ? whereIs(lon, lat) : Promise.resolve('')]);
            if (cc && !BUILTIN.has(cc)) await index();
            if (seq !== mapSeq || !box.isConnected) return;
            const parts = [];
            if (z >= inf.min) inf.packs.filter(p => Array.isArray(p.bbox) && !(p.bbox[2] < view[0] || p.bbox[0] > view[2] || p.bbox[3] < view[1] || p.bbox[1] > view[3])).forEach(p => {
                const href = /^https:\/\//.test(p.licence_url || '') ? p.licence_url : '';
                parts.push(`<span class="cmw-attr">🏘 ${esc(T('Communes : {p}', {p: countryName(p.cc)}))} — ${href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(p.licence || p.source)} ↗</a>` : esc(p.licence || p.source)}${p.source ? ` <small class="muted">· ${esc(p.source)}</small>` : ''}</span>`);
            });
            const e = cc && !BUILTIN.has(cc) ? entry(cc) : null;
            if (e && !installed.has(cc) && !dismissed().has(cc) && !kiosk()) {
                parts.push(`<span class="cmw-offer-map"><button type="button" class="button small secondary" data-cmw-install="${esc(cc)}" title="${esc(T('Seul le nom du pack est demandé au dépôt de LCNDA : rien de personnel n’est envoyé.'))}">⤓ ${esc(Number(e.size) ? T('Contours des communes {p} (≈ {s})', {p: ofCountry(cc), s: fmtSize(e.size)}) : T('Contours des communes {p}', {p: ofCountry(cc)}))}</button><button type="button" class="cmw-x" data-cmw-dismiss="${esc(cc)}" aria-label="${esc(T('Ne plus proposer'))}" title="${esc(T('Ne plus proposer'))}">✕</button></span>`);
            }
            if (!kiosk() && (parts.length || z >= 5)) parts.push(`<button type="button" class="btn-link cmw-fam" data-cmw-family>👪 ${esc(T('Installer les pays de ma famille…'))}</button>`);
            const html = parts.join('');
            if (box.innerHTML !== html) box.innerHTML = html;
            box.hidden = !html;
        }, 350);
    }
    /** 👪 les pays où la généalogie a des événements (compté sur l'ordinateur) : l'utilisateur coche, rien ne s'installe sans lui */
    async function familyDialog() {
        if (kiosk()) { A().toast?.(T('Mode consultation : rien ne se télécharge.'), 'error'); return false; }
        const [, , fam] = await Promise.all([index(), refresh(), Promise.resolve(A().api ? A().api('gp_owc_family') : {countries: []}).catch(() => ({countries: []}))]);
        const list = (fam?.countries || []).filter(c => CC_RE.test(c.cc));
        const offer = list.filter(c => entry(c.cc)), here = list.filter(c => BUILTIN.has(c.cc)), none = list.filter(c => !entry(c.cc) && !BUILTIN.has(c.cc));
        const n = v => Number(v || 0).toLocaleString('fr-FR');
        const row = c => { const e = entry(c.cc), on = installed.has(c.cc);
            return `<label class="cmw-fam-row"><input type="checkbox" name="cc" value="${esc(c.cc)}" data-size="${Number(e.size) || 0}"${on ? ' disabled checked' : ''}> <span><b>${esc(countryName(c.cc))}</b> · ${esc(T('{n} événements', {n: n(c.n)}))} · ${on ? esc(T('installé')) : `≈ ${esc(fmtSize(e.size))}`}</span></label>`; };
        const body = `<p class="ui-hint">${esc(T('Les pays où ta généalogie a des événements (comptés sur l’ordinateur). Coche ceux dont tu veux les contours des communes : rien ne s’installe sans ton accord, et seul le nom de chaque pack est demandé au dépôt de LCNDA.'))}</p>`
            + (offer.length ? `<div class="cmw-fam-list">${offer.map(row).join('')}</div><p class="muted" data-cmw-fam-total></p>` : `<p class="muted">${esc(T('Aucun pays à proposer : les événements sont en France, en Belgique, en Suisse ou au Luxembourg (déjà dans l’app), ou dans un pays pas encore proposé.'))}</p>`)
            + (here.length ? `<p class="muted"><small>${esc(T('Déjà dans l’app : {l}.', {l: here.map(c => countryName(c.cc)).join(', ')}))}</small></p>` : '')
            + (none.length ? `<p class="muted"><small>${esc(T('Pas encore proposés : {l}.', {l: none.map(c => countryName(c.cc)).join(', ')}))}</small></p>` : '');
        const ext2 = ext.openDialog; if (!ext2) return false;
        return new Promise(resolve => {
            let started = false;
            ext2({eyebrow: T('🏘 COMMUNES DU MONDE'), title: T('Installer les pays de ma famille'), submitLabel: offer.some(c => !installed.has(c.cc)) ? T('Installer') : T('Fermer'), body,
                onSubmit: form => { const ids = [...form.querySelectorAll('input[name=cc]:checked:not(:disabled)')].map(i => packOf(i.value));
                    if (!ids.length) return true;
                    started = true; GP()?.install?.(ids).then(() => refresh()).then(() => { changed(); resolve(true); }, () => resolve(false)); return true; },
                onOpen: d => { const total = () => { const t = [...d.querySelectorAll('input[name=cc]:checked:not(:disabled)')].reduce((a, i) => a + Number(i.dataset.size || 0), 0); const el = d.querySelector('[data-cmw-fam-total]'); if (el) el.textContent = t ? T('À télécharger : ≈ {s}', {s: fmtSize(t)}) : T('Rien de coché.'); };
                    d.addEventListener('change', total); total(); d.addEventListener('close', () => { if (!started) resolve(false); }); }});
        });
    }

    /* ─────────── dans la page ─────────── */
    if (root.document) {
        root.document.addEventListener('click', ev => {
            const b = ev.target.closest?.('[data-cmw-install]'); if (b) { ev.preventDefault(); b.disabled = true; install(b.dataset.cmwInstall).finally(() => { if (b.isConnected) b.disabled = false; }); return; }
            const r = ev.target.closest?.('[data-cmw-remove]'); if (r) { ev.preventDefault(); remove(r.dataset.cmwRemove); }
            const x = ev.target.closest?.('[data-cmw-dismiss]'); if (x) { ev.preventDefault(); dismiss(x.dataset.cmwDismiss); x.closest('.cmw-offer-map')?.remove(); return; }
            const f = ev.target.closest?.('[data-cmw-family]'); if (f) { ev.preventDefault(); familyDialog(); }
        });
        root.addEventListener?.('lcnda:installs-changed', () => { setTimeout(() => refresh().then(d => { if (d) changed(); }), 0); });
        root.addEventListener?.('lcnda:carte-libre-ready', () => registerSources());
        root.document.addEventListener('lcnda:carte-libre-ready', () => registerSources());
        // au démarrage : rien de lourd (ni l'index, ni un fond) ; ce qui est installé est lu sur l'ordinateur un peu plus tard (gp_status)
        (ext.mapDraw = ext.mapDraw || []).push(o => { try { mapHint(o); } catch (_) {} });
        const boot = () => { registerSources(); setTimeout(ensure, 1500); };
        if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot, {once: true}); else boot();
    }
    ext.communesMonde = {tileSig, owcInfo, whereIs, familyDialog, ofCountry, index, refresh, isInstalled, installedList, countryName, approx, packOf, baseId, offerHtml, install, remove, load, toGeoJSON, countEvents, placeOf, sourceDef, registerSources,
        get list() { return idx || []; }};
})(typeof window !== 'undefined' ? window : globalThis);
