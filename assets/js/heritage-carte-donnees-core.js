/* LCNDA — 🖌 Carte à dessiner : les CALCULS sans fenêtre des fonctions 9 à 19 (flux, question SQL, formulaires, relations). Purs, sans DOM ni réseau ; Node et navigateur.
 *  Écrans : heritage-carte-donnees-ui.js, heritage-carte-dessin.js. Géométrie, formules, formats et grilles : app-carte-*-core.js (rien de refait ici).
 *
 *  API : window.LCNDA_EXT.carteDonneesCore = {
 *    — Flux (fonction 10)   n = nœud de carteFormats.parseXML : {name, attrs, children, text}
 *    readCaps(n) → {kind: 'wfs', version, url, title, layers: [{name, title, json: format|''}]} | {kind: 'wmts', title, layers: [{name, title, template, minzoom, maxzoom, image}], skipped}
 *    capsUrl(adresse, 'wfs'|'wmts') ; getUrl(caps, adresse tapée) → où demander les formes ; wfsUrl(caps, couche, {bbox, count, json}) ; fixAxis(fc, bbox) → fc (lat/lon remis dans l'ordre si besoin)
 *    readTileJson(objet, adresse) → {template, minzoom, maxzoom, layers: [noms], attribution} ; tilesOf(bbox, zoom, max) ; pickZoom(bbox, {min, max, tiles}) ; fillTile(modele, {z, x, y})
 *    dropOutside(fc, tuile) : les points de la marge d'une tuile (ils sont aussi dans la voisine)
 *    — Question (12)   sqlNames(calques, noms gardés) → [{id, name}] (noms uniques) ; usedNames(sql, noms) → ids ; rowsToFC(colonnes, lignes) → {fc, geom: 'geom'|'lonlat'|''} ; stamp(fc) → empreinte ;
 *                      sqlTodo(empreintes gardées, empreintes d'à présent) → 'wait' (un calque pas encore lu : '') | 'same' | 'run' ; sqlLoop(calques, id, ids lus) → l'id qui ferme la boucle, ou ''
 *    — Formulaire (13)  L.form = {fields: [{key, label, type, required, def, min, max, choices: []}]}   types : FIELD_TYPES ; min / max d'une année : nombre ou 'auj'
 *    blankOf(form) → propriétés ; checkForm(form, props) → {props (valeurs mises en forme), errors: [{key, message}]} ; auditForm(form, features) → [{i, errors}]
 *    formFrom(features) → un formulaire deviné
 *    — Relations (14)   spec.relations = [{id, name, parent, parentKey, child, childKey}]   parent, child : id de calque
 *    relKey(v) ; childrenOf(rel, parentProps, childFC) → [rangs] ; parentsOf(rel, childProps, parentFC) → [rangs] ; relStats(rel, parentFC, childFC) → {parents, linked, orphans, max}
 *  }
 *  Textes : assets/i18n/src/carte-donnees-dessin.tsv. Essai : tests/test-carte-donnees-dessin.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const FC = f => ({type: 'FeatureCollection', features: f || []});
    const BAD = /^(__proto__|constructor|prototype)$/;
    const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);

    /* ═════════ flux ═════════ */
    const ln = n => String(n?.name || '').replace(/^.*:/, '');
    const kids = (n, name) => (n?.children || []).filter(c => ln(c) === name);
    const kid = (n, ...path) => path.reduce((x, k) => (x ? kids(x, k)[0] : null), n) || null;
    const txt = n => String(n?.text || '').trim();
    const attr = (n, name) => { for (const [k, v] of Object.entries(n?.attrs || {})) if (k.replace(/^.*:/, '') === name) return String(v); return ''; };
    const httpOk = u => /^https?:\/\/[^\s<>"'\\]+$/i.test(String(u || ''));
    /** l'adresse d'un service + ses paramètres (ceux déjà écrits, sans tenir compte des majuscules, sont remplacés) */
    const dec = s => { try { return decodeURIComponent(s); } catch (_) { return s; } }; // un « % » mal écrit dans une adresse ne casse rien
    function withParams(url, params) {
        const [base, q = ''] = String(url).split('#')[0].split('?'), keep = q.split('&').filter(x => x && !Object.keys(params).some(k => k.toLowerCase() === dec(x.split('=')[0]).toLowerCase()));
        return base + '?' + [...keep, ...Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%2F/g, '/')}`)].join('&');
    }
    const capsUrl = (url, kind) => (/\.xml(\?|$)/i.test(url) ? url : withParams(url.replace(/([?&])(typenames?|bbox|count|maxfeatures|outputformat|srsname|layer|tilematrix|tilerow|tilecol|tilematrixset|format|style)=[^&]*/gi, '$1').replace(/&+/g, '&').replace(/\?&/, '?').replace(/[?&]$/, ''), kind === 'wmts' ? {SERVICE: 'WMTS', REQUEST: 'GetCapabilities', VERSION: '1.0.0'} : {SERVICE: 'WFS', REQUEST: 'GetCapabilities'}));
    /** où demander les formes : l'adresse annoncée par le service si elle est sur le même site (ou si l'on a donné un fichier .xml) ; sinon celle tapée, avec ses paramètres à elle (map=…) */
    function getUrl(caps, typed) {
        const at = u => { try { return new URL(u); } catch (_) { return null; } }, a = at(caps.url), t = at(typed); if (a && (!t || /\.xml(\?|$)/i.test(typed))) return caps.url;
        if (a && a.host === t.host) return t.protocol === 'https:' ? caps.url.replace(/^http:/i, 'https:') : caps.url;
        return withParams(capsUrl(typed, 'wfs'), {SERVICE: '', REQUEST: '', VERSION: ''}).replace(/\?$/, '');
    }
    const Z0 = 559082264.0287178; // échelle du zoom 0 (tuiles de 256, pixel de 0,28 mm)
    function readCaps(n) {
        const top = ln(n);
        if (/ExceptionReport|ServiceException/.test(top)) { const e = JSON.stringify(n).match(/"text":"\s*([^"]{3,300})/); throw new Error(T('Le service refuse : {e}', {e: e ? e[1].trim() : '—'})); }
        if (/^(WFS|WFT)_Capabilities$/.test(top) || top === 'WFS_Capabilities') {
            const version = attr(n, 'version') || '2.0.0', ops = kids(kid(n, 'OperationsMetadata'), 'Operation'), get = ops.find(o => attr(o, 'name') === 'GetFeature');
            const url = attr(kid(get, 'DCP', 'HTTP', 'Get'), 'href') || attr(kid(n, 'Capability', 'Request', 'GetFeature', 'DCPType', 'HTTP', 'Get'), 'onlineResource');
            const fmts = JSON.stringify(get || kid(n, 'Capability', 'Request', 'GetFeature') || {}).match(/application\/(?:geo\+)?json|geojson|"json"/i);
            const json = fmts ? fmts[0].replace(/"/g, '') : '';
            const layers = kids(kid(n, 'FeatureTypeList'), 'FeatureType').slice(0, 3000).map(f => ({name: txt(kid(f, 'Name')), title: txt(kid(f, 'Title')) || txt(kid(f, 'Name')), json: JSON.stringify(kid(f, 'OutputFormats') || {}).match(/application\/(?:geo\+)?json/i)?.[0] || json})).filter(l => /^[^\s<>"'&]{1,200}$/.test(l.name));
            return {kind: 'wfs', version, url: httpOk(url) ? url : '', title: txt(kid(n, 'ServiceIdentification', 'Title')) || txt(kid(n, 'Service', 'Title')), layers};
        }
        if (top === 'Capabilities' && kid(n, 'Contents')) {
            const sets = new Map(); let skipped = 0;
            for (const s of kids(kid(n, 'Contents'), 'TileMatrixSet')) {
                if (!/(3857|900913|3785|102100)/.test(txt(kid(s, 'SupportedCRS')))) continue;
                const zs = kids(s, 'TileMatrix').map(m => { const id = txt(kid(m, 'Identifier')), z = Math.log2(Z0 / Number(txt(kid(m, 'ScaleDenominator')))), w = Number(txt(kid(m, 'TileWidth'))) || 256; return {id, z: Math.round(z), ok: w === 256 && Math.abs(z - Math.round(z)) < .02}; });
                const pre = zs[0] ? zs[0].id.replace(/\d+$/, '') : ''; if (!zs.length || !zs.every(m => m.ok && m.id === pre + m.z)) continue; // les numéros doivent être ceux du web (z / x / y)
                sets.set(txt(kid(s, 'Identifier')), {pre, min: Math.min(...zs.map(m => m.z)), max: Math.max(...zs.map(m => m.z))});
            }
            const get = kids(kid(n, 'OperationsMetadata'), 'Operation').find(o => attr(o, 'name') === 'GetTile'), kvp = attr(kid(get, 'DCP', 'HTTP', 'Get'), 'href'), layers = [];
            for (const L of kids(kid(n, 'Contents'), 'Layer').slice(0, 3000)) {
                const name = txt(kid(L, 'Identifier')), links = kids(L, 'TileMatrixSetLink'), link = links.find(x => sets.has(txt(kid(x, 'TileMatrixSet')))); if (!link) { skipped++; continue; }
                const set = txt(kid(link, 'TileMatrixSet')), S = sets.get(set), fs = kids(L, 'Format').map(txt), f = fs.find(x => /png/.test(x)) || fs.find(x => /jpe?g/.test(x)) || fs[0] || 'image/png';
                const st = kids(L, 'Style'), style = txt(kid(st.find(x => attr(x, 'isDefault') === 'true') || st[0], 'Identifier')), res = kids(L, 'ResourceURL').find(r => attr(r, 'resourceType') === 'tile' && attr(r, 'format') === f) || kids(L, 'ResourceURL').find(r => attr(r, 'resourceType') === 'tile');
                const lims = kids(kid(link, 'TileMatrixSetLimits'), 'TileMatrixLimits').map(x => Number(txt(kid(x, 'TileMatrix')).replace(/^.*?(\d+)$/, '$1'))).filter(Number.isFinite);
                let tpl = res ? attr(res, 'template').replace(/\{style\}/gi, encodeURIComponent(style)).replace(/\{tilematrixset\}/gi, encodeURIComponent(set)).replace(/\{tilematrix\}/gi, encodeURIComponent(S.pre) + '{z}').replace(/\{tilerow\}/gi, '{y}').replace(/\{tilecol\}/gi, '{x}') : '';
                kids(L, 'Dimension').forEach(d => { tpl = tpl.replace(new RegExp('\\{' + txt(kid(d, 'Identifier')).replace(/[^\w-]/g, '') + '\\}', 'gi'), encodeURIComponent(txt(kid(d, 'Default')))); });
                if (!tpl && kvp) tpl = withParams(kvp, {SERVICE: 'WMTS', REQUEST: 'GetTile', VERSION: '1.0.0', LAYER: name, STYLE: style || 'default', FORMAT: f, TILEMATRIXSET: set}) + `&TILEMATRIX=${encodeURIComponent(S.pre)}{z}&TILEROW={y}&TILECOL={x}`;
                if (!httpOk(tpl) || /\{(?![zxy]\})/.test(tpl) || !/\{z\}/.test(tpl)) { skipped++; continue; }
                layers.push({name, title: txt(kid(L, 'Title')) || name, template: tpl, image: /^image\//.test(f), minzoom: lims.length ? Math.min(...lims) : S.min, maxzoom: lims.length ? Math.max(...lims) : S.max});
            }
            return {kind: 'wmts', title: txt(kid(n, 'ServiceIdentification', 'Title')), layers, skipped};
        }
        throw new Error(T('Cette réponse n’est ni un service WFS, ni un service WMTS.'));
    }
    function wfsUrl(caps, layer, {bbox, count = 2000, json = true} = {}) {
        const v = caps.version, old = /^1\.0/.test(v), v2 = /^2/.test(v), b = bbox.map(x => Math.round(x * 1e6) / 1e6), f = json ? layer.json : '';
        return withParams(caps.url, {SERVICE: 'WFS', REQUEST: 'GetFeature', VERSION: v, [v2 ? 'TYPENAMES' : 'TYPENAME']: layer.name, [v2 ? 'COUNT' : 'MAXFEATURES']: count, SRSNAME: old || f ? 'EPSG:4326' : 'urn:ogc:def:crs:EPSG::4326',
            BBOX: old ? b.join(',') : [b[1], b[0], b[3], b[2], 'urn:ogc:def:crs:EPSG::4326'].join(','), OUTPUTFORMAT: f});
    }
    const mapC = (c, fn) => (typeof c[0] === 'number' ? fn(c) : c.map(x => mapC(x, fn)));
    const boxOf = fc => { const b = [Infinity, Infinity, -Infinity, -Infinity]; const w = c => { if (typeof c?.[0] === 'number') { b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]); } else if (Array.isArray(c)) c.forEach(w); }; fc.features.forEach(f => w(f.geometry?.coordinates)); return b; };
    const hit = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
    /** certains services rendent latitude puis longitude : si rien n'est dans le cadre demandé et que tout y est une fois inversé, on inverse */
    function fixAxis(fc, bbox) {
        if (!fc.features.length) return fc; const b = boxOf(fc); if (hit(b, bbox) || !hit([b[1], b[0], b[3], b[2]], bbox)) return fc;
        return {...fc, features: fc.features.map(f => (f.geometry ? {...f, geometry: {...f.geometry, coordinates: mapC(f.geometry.coordinates, c => [c[1], c[0]])}} : f))};
    }
    /* tuiles */
    const TX = (lon, z) => (lon + 180) / 360 * 2 ** z, TY = (lat, z) => { const r = Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180; return (1 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / Math.PI) / 2 * 2 ** z; };
    const tileBox = t => { const lat = y => 180 / Math.PI * Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** t.z))); return [t.x / 2 ** t.z * 360 - 180, lat(t.y + 1), (t.x + 1) / 2 ** t.z * 360 - 180, lat(t.y)]; };
    function tilesOf(b, z, max = 24) {
        const k = 2 ** z, x0 = Math.max(0, Math.floor(TX(b[0], z))), x1 = Math.min(k - 1, Math.floor(TX(b[2], z))), y0 = Math.max(0, Math.floor(TY(b[3], z))), y1 = Math.min(k - 1, Math.floor(TY(b[1], z)));
        if ((x1 - x0 + 1) * (y1 - y0 + 1) > max) return null; const o = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) o.push({z, x, y}); return o;
    }
    function pickZoom(b, {min = 0, max = 14, tiles = 16} = {}) { for (let z = Math.min(max, 20); z > min; z--) if (tilesOf(b, z, tiles)) return z; return min; }
    const fillTile = (tpl, t) => tpl.replace(/\{z\}/g, t.z).replace(/\{x\}/g, t.x).replace(/\{y\}/g, t.y).replace(/\{-y\}/g, 2 ** t.z - 1 - t.y).replace(/\{s\}/g, 'a').replace(/\{r\}/g, '');
    const dropOutside = (fc, t) => { const b = tileBox(t); return {...fc, features: fc.features.filter(f => f.geometry?.type !== 'Point' || (f.geometry.coordinates[0] >= b[0] && f.geometry.coordinates[0] < b[2] && f.geometry.coordinates[1] >= b[1] && f.geometry.coordinates[1] < b[3]))}; };
    const abs = (u, base) => { try { return decodeURI(new URL(u, base).href).replace(/ /g, '%20'); } catch (_) { return ''; } };
    /** TileJSON, ou un style (Mapbox GL / MapLibre) qui a une source vectorielle : {next} = une autre adresse à lire d'abord */
    function readTileJson(j, base) {
        if (!j || typeof j !== 'object') throw new Error(T('Description de tuiles illisible.'));
        if (j.sources && typeof j.sources === 'object') { const s = Object.values(j.sources).find(x => x?.type === 'vector'); if (!s) throw new Error(T('Ce style n’a pas de tuiles vectorielles.')); if (s.url && !s.tiles) return {next: abs(s.url, base)}; j = s; }
        const tpl = Array.isArray(j.tiles) ? abs(String(j.tiles[0] || ''), base) : ''; if (!httpOk(tpl) || !/\{z\}/.test(tpl) || !/\{x\}/.test(tpl)) throw new Error(T('Description de tuiles illisible.'));
        return {template: tpl, minzoom: Math.min(30, Math.max(0, Number(j.minzoom) || 0)), maxzoom: Number.isFinite(+j.maxzoom) && j.maxzoom != null ? Number(j.maxzoom) : 14, layers: (Array.isArray(j.vector_layers) ? j.vector_layers : []).map(l => String(l?.id || '')).filter(Boolean).slice(0, 300), attribution: String(j.attribution || '').replace(/<[^>]*>/g, '').slice(0, 200)};
    }

    /* ═════════ question SQL ═════════ */
    /** kept : les noms qu'une question gardée utilise déjà ({id: nom}) : un calque renommé depuis garde ce nom-là pour elle */
    function sqlNames(layers, kept = null) { const old = id => { const n = kept && Object.hasOwn(kept, id) ? kept[id] : ''; return typeof n === 'string' && !/["\0]/.test(n) ? n.slice(0, 60) : ''; }, used = new Set(layers.map(L => old(L.id).toLowerCase()).filter(Boolean)); return layers.map((L, i) => { if (old(L.id)) return {id: L.id, name: old(L.id)}; let b = String(L.name || '').replace(/["[\]`;\0]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) || T('Calque {n}', {n: i + 1}); if (/^sqlite_/i.test(b)) b = 'c_' + b; let n = b, k = 2; while (used.has(n.toLowerCase())) n = `${b} ${k++}`; used.add(n.toLowerCase()); return {id: L.id, name: n}; }); }
    const usedNames = (sql, names) => { const s = String(sql).toLowerCase(); return names.filter(n => s.includes(n.name.toLowerCase())).map(n => n.id); };
    const asGeom = v => { if (typeof v !== 'string' || v[0] !== '{') return null; try { const g = JSON.parse(v); return /^(Multi)?(Point|LineString|Polygon)$/.test(g?.type) && Array.isArray(g.coordinates) ? {type: g.type, coordinates: g.coordinates} : null; } catch (_) { return null; } };
    function rowsToFC(cols, rows) {
        const names = []; cols.forEach(c => { let n = String(c || T('sans nom')).slice(0, 60), b = n, k = 2; if (BAD.test(n)) n = b = '_' + n; while (names.includes(n)) n = `${b}_${k++}`; names.push(n); });
        const cand = cols.map((c, i) => [i, /^(geom|geometry|the_geom)$/i.test(c) ? 1 : 0]).sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(x => x[0]), gi = cand.find(i => rows.slice(0, 50).some(r => asGeom(r[i])));
        const xi = gi == null ? cols.findIndex(c => /^(lon|lng|longitude|x)$/i.test(c)) : -1, yi = gi == null ? cols.findIndex(c => /^(lat|latitude|y)$/i.test(c)) : -1, kind = gi != null ? 'geom' : xi >= 0 && yi >= 0 ? 'lonlat' : '';
        const F = []; if (kind) for (const r of rows) {
            const g = gi != null ? asGeom(r[gi]) : r[xi] != null && r[yi] != null && Math.abs(r[xi]) <= 180 && Math.abs(r[yi]) <= 90 ? {type: 'Point', coordinates: [+r[xi], +r[yi]]} : null; if (!g) continue;
            const p = {}; names.forEach((n, i) => { if (i !== gi && i !== xi && i !== yi && !asGeom(r[i])) p[n] = r[i]; }); F.push({type: 'Feature', geometry: g, properties: p}); }
        return {fc: FC(F), geom: kind, names};
    }
    const sqlTodo = (kept, now) => { const ids = Object.keys(kept || {}); return ids.some(k => now[k] === '') ? 'wait' : ids.every(k => now[k] === kept[k]) ? 'same' : 'run'; };
    /** une couche calculée qui en lit une autre, qui la lit : elles se referaient sans fin */
    function sqlLoop(layers, id, reads) {
        const by = new Map(layers.map(L => [L.id, L.meta?.sql?.auto ? Object.keys(L.meta.sql.inputs || {}) : []])), seen = new Set();
        const back = k => { if (k === id) return true; if (seen.has(k)) return false; seen.add(k); return (by.get(k) || []).some(back); };
        return id ? reads.find(back) || '' : '';
    }
    const mem = new WeakMap();
    function stamp(fc) { if (!fc) return '0'; let h = mem.get(fc); if (h) return h; const s = JSON.stringify(fc.features || []); let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31 + c) | 0; } h = `${s.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`; mem.set(fc, h); return h; }

    /* ═════════ formulaires ═════════ */
    const FIELD_TYPES = [['texte', 'Texte'], ['long', 'Texte long'], ['nombre', 'Nombre'], ['annee', 'Année'], ['date', 'Date'], ['liste', 'Liste de choix'], ['oui', 'Oui / non']];
    const nowY = () => new Date().getFullYear();
    const lim = v => (v === '' || v == null ? null : /^auj/i.test(String(v)) ? nowY() : Number.isFinite(+v) ? +v : null);
    const numOf = v => { const s = String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'); return s !== '' && Number.isFinite(+s) ? +s : NaN; };
    const fieldsOf = form => (Array.isArray(form?.fields) ? form.fields : []).filter(f => f && f.key && !BAD.test(f.key));
    function blankOf(form) { const p = {}; fieldsOf(form).forEach(f => { if (f.type === 'oui') p[f.key] = f.def === true || f.def === 'oui'; else if (f.def !== '' && f.def != null) p[f.key] = /^auj/i.test(String(f.def)) ? (f.type === 'date' ? new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : nowY()) : f.type === 'nombre' || f.type === 'annee' ? numOf(f.def) : f.def; }); return p; }
    function dateOk(s) { let m = s.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/), y, mo, d; if (m) [, y, mo, d] = m; else { m = s.match(/^(?:(\d{1,2})[/.])?(\d{1,2})[/.](\d{4})$/); if (!m) return null; [, d, mo, y] = m; } y = +y; mo = mo ? +mo : 0; d = d ? +d : 0;
        if (mo > 12 || (mo && mo < 1) || (d && (d < 1 || d > new Date(Date.UTC(2000 + y % 400, mo, 0)).getUTCDate()))) return null; const p2 = n => String(n).padStart(2, '0'); return {iso: String(y).padStart(4, '0') + (mo ? '-' + p2(mo) + (d ? '-' + p2(d) : '') : ''), y}; }
    const shown = (f, v) => (f.type === 'oui' ? v === true || v === 1 || v === 'oui' : v == null ? '' : f.type === 'long' ? String(v).replace(/\r\n?/g, '\n') : String(v).replace(/[\r\n]+/g, '')); // ce que la case montre au départ
    function checkForm(form, given, was) { // was : la ligne d'avant, quand le formulaire est deviné ; une case pas touchée garde sa valeur telle quelle
        const props = {...(given || {})}, errors = [];
        for (const f of fieldsOf(form)) {
            const lab = f.label || f.key, bad = (m, v = {}) => errors.push({key: f.key, message: T(m, {c: lab, ...v})}); let v = own(props, f.key); if (was && v === shown(f, own(was, f.key))) { if (Object.hasOwn(was, f.key)) props[f.key] = was[f.key]; else delete props[f.key]; continue; } if (typeof v === 'string') v = v.trim();
            if (f.type === 'oui') { props[f.key] = v === true || v === 1 || /^(oui|vrai|true|1|on)$/i.test(String(v ?? '')); continue; }
            if (v === '' || v == null) { if (f.required) bad('« {c} » est obligatoire.'); if (own(props, f.key) !== undefined) props[f.key] = null; continue; }
            const min = lim(f.min), max = lim(f.max), range = n => { if (min != null && n < min) bad('« {c} » : {min} au moins.', {min}); else if (max != null && n > max) bad('« {c} » : {max} au plus.', {max}); };
            if (f.type === 'nombre' || f.type === 'annee') { const n = numOf(v); if (!Number.isFinite(n)) bad('« {c} » : il faut un nombre.'); else if (f.type === 'annee' && !Number.isInteger(n)) bad('« {c} » : il faut une année entière.'); else { props[f.key] = n; range(n); } }
            else if (f.type === 'date') { const d = dateOk(String(v)); if (!d) bad('« {c} » : date illisible (exemple : 12/05/1820).'); else { props[f.key] = d.iso; range(d.y); } }
            else if (f.type === 'liste') { const c = (f.choices || []).map(String); if (c.length && !c.includes(String(v))) bad('« {c} » : choisis dans la liste.'); else props[f.key] = v; }
            else { props[f.key] = String(v); if (max != null && String(v).length > max) bad('« {c} » : {max} signes au plus.', {max}); }
        }
        return {props, errors};
    }
    const auditForm = (form, features) => features.map((f, i) => ({i, errors: checkForm(form, f.properties).errors})).filter(x => x.errors.length);
    function formFrom(features) {
        const keys = []; features.slice(0, 1000).forEach(f => Object.keys(f.properties || {}).forEach(k => { if (!k.startsWith('_') && !keys.includes(k) && keys.length < 40 && !BAD.test(k)) keys.push(k); }));
        return {fields: keys.filter(k => !features.some(f => { const v = own(f.properties, k); return v && typeof v === 'object'; })).map(k => { const v = features.map(f => own(f.properties, k)).filter(x => x != null && x !== '' && typeof x !== 'object'), s = [...new Set(v.map(String))], allNum = v.length && v.every(x => (typeof x === 'number' || /^[-+]?(0|[1-9][\d\s\u00a0\u202f]*)([.,]\d+)?$/.test(String(x).trim())) && Number.isFinite(numOf(x)));
            const year = allNum && v.every(x => { const n = numOf(x); return Number.isInteger(n) && n >= 800 && n <= nowY() + 1; }) && /ann|year|date|naiss|d[ée]c/i.test(k);
            const type = v.length && v.every(x => typeof x === 'boolean') ? 'oui' : year ? 'annee' : allNum ? 'nombre' : v.length > 5 && s.length <= 12 && s.length < v.length / 2 ? 'liste' : s.some(x => x.length > 80 || /[\r\n]/.test(x)) ? 'long' : 'texte';
            return {key: k, label: k, type, required: false, def: '', ...(type === 'annee' ? {min: v.reduce((m, x) => Math.min(m, numOf(x)), 1500), max: 'auj'} : {}), ...(type === 'liste' ? {choices: s.sort((a, b) => a.localeCompare(b, 'fr'))} : {})}; })};
    }

    /* ═════════ relations ═════════ */
    const relKey = v => { if (v == null || typeof v === 'object') return ''; const s = String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase(); return /^\d+$/.test(s) ? s.replace(/^0+(?=\d)/, '') : s; };
    const rank = (fc, key, k) => (k === '' ? [] : (fc?.features || []).reduce((o, f, i) => { if (relKey(own(f.properties, key)) === k) o.push(i); return o; }, []));
    const childrenOf = (rel, p, child) => rank(child, rel.childKey, relKey(own(p, rel.parentKey)));
    const parentsOf = (rel, p, parent) => rank(parent, rel.parentKey, relKey(own(p, rel.childKey)));
    function relStats(rel, parent, child) {
        const P = new Map(); (parent?.features || []).forEach(f => { const k = relKey(own(f.properties, rel.parentKey)); if (k !== '') P.set(k, 0); }); let linked = 0, orphans = 0;
        (child?.features || []).forEach(f => { const k = relKey(own(f.properties, rel.childKey)); if (k !== '' && P.has(k)) { linked++; P.set(k, P.get(k) + 1); } else orphans++; });
        return {parents: P.size, linked, orphans, max: Math.max(0, ...P.values())};
    }

    const api = {readCaps, capsUrl, getUrl, sqlTodo, sqlLoop, wfsUrl, fixAxis, withParams, readTileJson, tilesOf, tileBox, pickZoom, fillTile, dropOutside, httpOk, sqlNames, usedNames, rowsToFC, stamp, FIELD_TYPES, blankOf, checkForm, auditForm, formFrom, relKey, childrenOf, parentsOf, relStats};
    ext.carteDonneesCore = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
