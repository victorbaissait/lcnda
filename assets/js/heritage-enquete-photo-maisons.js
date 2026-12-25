/* LCNDA — 🔎 Enquête photo : 🏡 les maisons et habitations traditionnelles (galerie « houses », pack tv-houses).
 *
 *  1. « 📍 Où on la trouve » dans la fiche de chaque sorte de maison (et de chaque exemple) : une petite carte dessinée ici, avec les fonds
 *     déjà livrés avec l'app (assets/data/geo : pays du monde, Natural Earth, domaine public ; régions et départements de France, IGN Admin
 *     Express, Licence Ouverte ; régions d'Europe NUTS 2, © EuroGeographics) — rien n'est demandé à Internet.
 *     Surligné : les régions et pays que Wikidata donne pour cette sorte (plus.z : P2341 endémique de, P276 lieu, P131 division, P17 pays,
 *     P495 pays d'origine ; code département P2586, région P2585, NUTS P605, pays P297), chacun avec ↗ Wikidata ; une zone sans code mais
 *     avec des coordonnées : un cercle. Les points : les maisons de cette sorte localisées dans Wikidata (P625 : plus.pts, en cases d'un
 *     demi-degré, et les exemples du pack), avec leur enveloppe en pointillés — « zone approximative d'après N exemples », dit à l'écran.
 *  2. 🧬 « Près de chez mes ancêtres » (critère de « 👁 Ce que je vois », heritage-enquete-photo-voir.js) : les lieux de la généalogie qui
 *     ont des coordonnées (les 150 plus cités) → leur pays, région, département, région NUTS (dans les mêmes fonds de carte) ; une maison
 *     est « près » quand une de ses zones les contient, ou qu'une maison de cette sorte localisée est à moins de NEAR_KM. Tout se calcule sur
 *     cet ordinateur ; un invité du réseau n'y a pas accès (les lieux de la généalogie ne lui sont pas montrés).
 *  3. Bonus : « 🏡 Maisons typiques de cette région » dans « 🔎 Ce qui concerne ce lieu » (LCNDA_EXT.dataSources, heritage-tout-sur.js :
 *     fiche d'un lieu, « Tout ce qui le concerne ») — les sortes dont la région, le département ou les exemples touchent ce lieu.
 * Mode consultation : on regarde seulement (rien ne s'écrit, rien ne s'installe).
 * window.LCNDA_EXT.enquetePhotoMaisons = {detail, mapHtml, whereData, prepareNear, nearRow, nearState, nearNote, codesAt, hull, NEAR_KM}
 * Essai : tests/test-enquete-photo-criteres.js.
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const G = () => ext.enquetePhotoGalleries || null;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const nf = n => Number(n || 0).toLocaleString('fr-FR');
    const link = (u, n) => (UI().extLink ? UI().extLink(u, n) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(n)}</a>`);
    const guest = () => !!window.LCNDA_GUEST;
    const NEAR_KM = 40;
    const PROP = {P2341: 'endémique de', P276: 'lieu', P131: 'dans', P17: 'pays', P495: 'pays d’origine'};
    const LAYERS = {world: 'assets/data/geo/monde-110m.json?v=3', reg: 'assets/data/geo/fr-regions.json', dep: 'assets/data/geo/fr-departements.json', nuts: 'assets/data/geo/eu-nuts2.json'};
    const SRC = {world: ['Natural Earth (domaine public)', 'https://www.naturalearthdata.com/'], reg: ['IGN Admin Express (Licence Ouverte)', 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/'],
        nuts: ['© EuroGeographics (Eurostat GISCO)', 'https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units']};
    SRC.dep = SRC.reg;
    const FR_BOX = [-5.6, 41.2, 9.8, 51.2]; // la France métropolitaine (lon, lat)

    /* ═════ les fonds de carte : TopoJSON → zones [{i, n, rings, box}] (lon, lat) ═════ */
    const cache = {};
    function layer(k) {
        if (!cache[k]) cache[k] = fetch(LAYERS[k], {credentials: 'same-origin'}).then(r => (r.ok ? r.json() : null)).then(j => (j?.topo ? decode(j.topo) : [])).catch(() => []);
        return cache[k];
    }
    function decode(t) {
        const tr = t.transform, sx = tr ? tr.scale[0] : 1, sy = tr ? tr.scale[1] : 1, tx = tr ? tr.translate[0] : 0, ty = tr ? tr.translate[1] : 0;
        const arcs = (t.arcs || []).map(a => { let x = 0, y = 0; return a.map(p => { if (tr) { x += p[0]; y += p[1]; return [x * sx + tx, y * sy + ty]; } return [p[0], p[1]]; }); });
        const ring = ids => { const pts = []; ids.forEach(i => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; if (!a) return; a.forEach((p, j) => { if (j || !pts.length) pts.push(p); }); }); return pts; };
        const out = [];
        Object.values(t.objects || {}).forEach(o => (o.geometries || []).forEach(g => {
            const polys = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
            const rings = polys.flatMap(p => p.map(ring)).filter(r => r.length > 2);
            if (!rings.length) return;
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; rings.forEach(r => r.forEach(([x, y]) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }));
            const p = g.properties || {};
            out.push({i: String(p.i || ''), n: String(p.n || ''), rings, box: [x0, y0, x1, y1]});
        }));
        return out;
    }
    const inBox = (b, lon, lat) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];
    function inside(z, lon, lat) {
        if (!inBox(z.box, lon, lat)) return false;
        let c = false;
        for (const r of z.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
            const [xi, yi] = r[i], [xj, yj] = r[j];
            if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi || 1e-12) + xi) c = !c;
        }
        return c;
    }
    /** les codes des zones qui contiennent un point : cc:fr, reg:75, dep:19, nuts:FRI2 */
    async function codesAt(lat, lon) {
        const out = new Set(); if (!Number.isFinite(lat) || !Number.isFinite(lon)) return out;
        const [w, nu] = await Promise.all([layer('world'), layer('nuts')]);
        const c = w.find(z => inside(z, lon, lat)); if (c?.i) out.add('cc:' + c.i.toLowerCase());
        const n = nu.find(z => inside(z, lon, lat)); if (n?.i) out.add('nuts:' + n.i);
        if (inBox([-6, 41, 10, 51.6], lon, lat) || out.has('cc:fr')) {
            const [rg, dp] = await Promise.all([layer('reg'), layer('dep')]);
            const r = rg.find(z => inside(z, lon, lat)), d = dp.find(z => inside(z, lon, lat));
            if (r) out.add('reg:' + r.i); if (d) { out.add('dep:' + d.i); out.add('cc:fr'); }
        }
        return out;
    }
    /** une zone de Wikidata (code) contient-elle un des codes d'un lieu ? NUTS : l'un commence par l'autre (FRI ⊃ FRI2 ⊃ FRI23) */
    function codeHit(code, set) {
        if (!code || !set.size) return false;
        if (set.has(code)) return true;
        if (code.startsWith('nuts:')) { const c = code.slice(5); for (const s of set) if (s.startsWith('nuts:') && (s.slice(5).startsWith(c) || c.startsWith(s.slice(5)))) return true; }
        return false;
    }
    const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; };

    /* ═════ les données d'une ligne : zones, points (la sorte et ses exemples) ═════ */
    const sortOf = r => (r.cat === 'exemple' ? r.plus?.k || '' : r.q);
    /** {zones, pts: [[lat, lon, n]], nEx (exemples du pack), nAll (maisons localisées), sort} */
    function whereData(r, data) {
        const q = sortOf(r), rows = data?.rows || [];
        const srt = r.cat === 'exemple' ? rows.find(x => x.cat !== 'exemple' && x.q === q) || null : r;
        const zones = [...(srt?.plus?.z || []), ...(r !== srt ? r.plus?.z || [] : [])].filter(z => Array.isArray(z) && z[1]);
        const seen = new Set(), zs = zones.filter(z => { const k = z[0] + '|' + z[3]; if (seen.has(k)) return false; seen.add(k); return true; });
        const pts = (srt?.plus?.pts || []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(p => [p[0], p[1], Number(p[2]) || 1]);
        const ex = q ? rows.filter(x => x.cat === 'exemple' && x.plus?.k === q && Array.isArray(x.plus.pt)) : [];
        ex.forEach(x => pts.push([x.plus.pt[0], x.plus.pt[1], 1, x]));
        const nAll = Number(srt?.plus?.np) || 0;
        return {zones: zs, pts, nEx: ex.length, nAll: Math.max(nAll, ex.length), sort: srt};
    }
    /** l'enveloppe convexe de points [lon, lat] */
    function hull(pts) {
        const p = [...new Map(pts.map(x => [`${x[0]},${x[1]}`, x])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
        const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
        for (const x of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], x) <= 0) lo.pop(); lo.push(x); }
        for (const x of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], x) <= 0) up.pop(); up.push(x); }
        return lo.slice(0, -1).concat(up.slice(0, -1));
    }

    /* ═════ la carte (SVG, projection simple : longitude × cos(latitude du milieu)) ═════ */
    async function mapHtml(w) {
        const codes = w.zones.map(z => z[3]).filter(Boolean);
        const need = new Set(['world']);
        codes.forEach(c => { if (c.startsWith('reg:')) need.add('reg'); if (c.startsWith('dep:')) need.add('dep'); if (c.startsWith('nuts:')) need.add('nuts'); });
        const L = {}; await Promise.all([...need].map(async k => { L[k] = await layer(k); }));
        const hi = [], drawn = new Set();
        for (const z of w.zones) {
            const c = z[3] || '', [kind, id] = c.split(':');
            let feats = [];
            if (kind === 'cc') feats = (L.world || []).filter(f => f.i.toLowerCase() === id);
            else if (kind === 'reg') feats = (L.reg || []).filter(f => f.i === id);
            else if (kind === 'dep') feats = (L.dep || []).filter(f => f.i === id);
            else if (kind === 'nuts') feats = (L.nuts || []).filter(f => f.i.startsWith(id) || id.startsWith(f.i));
            if (kind === 'nuts' && !feats.length && id.length === 2) feats = (L.world || []).filter(f => f.i === id); // NUTS 0 = le pays
            if (feats.length) { hi.push(...feats); drawn.add(z); }
        }
        const marks = w.zones.filter(z => !drawn.has(z) && Number.isFinite(z[4]) && Number.isFinite(z[5]));
        marks.forEach(z => drawn.add(z));
        // le cadre : les zones surlignées, les cercles, les points
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const grow = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
        hi.forEach(f => { grow(f.box[0], f.box[1]); grow(f.box[2], f.box[3]); });
        marks.forEach(z => grow(z[5], z[4])); w.pts.forEach(p => grow(p[1], p[0]));
        if (x0 > x1) return {html: '', drawn};
        const isFr = x0 >= FR_BOX[0] - 1 && x1 <= FR_BOX[2] + 1 && y0 >= FR_BOX[1] - 1 && y1 <= FR_BOX[3] + 1;
        if (isFr) { x0 = Math.min(x0, FR_BOX[0]); x1 = Math.max(x1, FR_BOX[2]); y0 = Math.min(y0, FR_BOX[1]); y1 = Math.max(y1, FR_BOX[3]); }
        const minSpan = 8, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        let sw = Math.max(minSpan, (x1 - x0) * 1.2), sh = Math.max(minSpan * 0.6, (y1 - y0) * 1.2);
        sw = Math.min(360, sw); sh = Math.min(170, sh);
        const bx = [cx - sw / 2, cy - sh / 2, cx + sw / 2, cy + sh / 2], k = Math.cos(Math.max(-70, Math.min(70, cy)) * Math.PI / 180);
        const X = lon => (lon - bx[0]) * k, Y = lat => bx[3] - lat, W = sw * k, H = sh;
        const touches = f => !(f.box[2] < bx[0] || f.box[0] > bx[2] || f.box[3] < bx[1] || f.box[1] > bx[3]);
        const d = f => f.rings.map(r => 'M' + r.map(([x, y]) => `${X(x).toFixed(3)},${Y(y).toFixed(3)}`).join('L') + 'Z').join('');
        let base = '';
        if (isFr) { if (!L.dep) L.dep = await layer('dep'); base += (L.world || []).filter(f => f.i !== 'FR' && touches(f)).map(f => `<path class="epm-land" d="${d(f)}"/>`).join('');
            base += L.dep.filter(f => f.i.length <= 2 && touches(f)).map(f => `<path class="epm-land epm-dep" d="${d(f)}"/>`).join(''); }
        else base = (L.world || []).filter(touches).map(f => `<path class="epm-land" d="${d(f)}"/>`).join('');
        const pr = Math.max(W, H) / 160;
        const hiSvg = hi.filter(touches).map(f => `<path class="epm-hi" d="${d(f)}"/>`).join('');
        const mk = marks.map(z => `<circle class="epm-mark" cx="${X(z[5]).toFixed(3)}" cy="${Y(z[4]).toFixed(3)}" r="${(pr * 5).toFixed(3)}"/>`).join('');
        const hp = w.pts.length >= 3 ? hull(w.pts.map(p => [p[1], p[0]])) : [];
        const hullSvg = hp.length >= 3 ? `<polygon class="epm-hull" points="${hp.map(([x, y]) => `${X(x).toFixed(3)},${Y(y).toFixed(3)}`).join(' ')}"/>` : '';
        const ptSvg = w.pts.slice(0, 600).map(p => `<circle class="epm-pt${p[3] ? ' is-ex' : ''}" cx="${X(p[1]).toFixed(3)}" cy="${Y(p[0]).toFixed(3)}" r="${(pr * (p[3] ? 1.6 : 1.2)).toFixed(3)}"/>`).join('');
        const used = ['world', ...need].filter((x, i, a) => a.indexOf(x) === i && (x !== 'dep' || isFr || codes.some(c => c.startsWith('dep:'))));
        if (isFr && !used.includes('dep')) used.push('dep');
        return {drawn, used, html: `<svg class="epm-map" viewBox="0 0 ${W.toFixed(3)} ${H.toFixed(3)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(T('Carte : où on trouve cette sorte de maison'))}" data-epm-map>
            <rect class="epm-sea" x="0" y="0" width="${W.toFixed(3)}" height="${H.toFixed(3)}"/>${base}${hiSvg}${hullSvg}${mk}${ptSvg}</svg>`};
    }

    /** la fiche d'une image de la galerie des maisons : « 📍 Où on la trouve » sous la fiche */
    async function detail(fam, box, r, data) {
        if (fam !== 'houses' || !box || !r) return;
        const info = box.querySelector('.epg-info') || box;
        const sec = document.createElement('section'); sec.className = 'epm-where'; sec.dataset.epmWhere = r.q || '';
        sec.innerHTML = `<h4>📍 ${esc(T('Où on la trouve'))}</h4><p class="muted"><small>${esc(T('Chargement…'))}</small></p>`;
        info.appendChild(sec);
        const w = whereData(r, data);
        let m = {html: '', drawn: new Set(), used: []};
        try { m = await mapHtml(w); } catch (_) { /* fond de carte illisible : la liste suffit */ }
        if (!sec.isConnected) return;
        const qid = r.cat === 'exemple' ? sortOf(r) : r.q;
        const zl = w.zones.map(z => `<li${m.drawn.has(z) ? '' : ' class="is-off"'}><b>${esc(z[1])}</b> <small class="muted">${esc(T(PROP[z[2]] || 'lieu'))} · ${esc(z[2] || '')}${m.drawn.has(z) ? '' : ' · ' + esc(T('pas sur la carte'))}</small> ${/^Q\d+$/.test(z[0]) ? link(`https://www.wikidata.org/wiki/${z[0]}`, 'Wikidata') : ''}</li>`).join('');
        const nEx = w.pts.length ? Math.max(w.nAll, w.nEx) : 0;
        const approx = w.pts.length ? `<p class="epm-approx" data-epm-approx>${esc(w.pts.length >= 3 ? T('Zone approximative d’après {n} exemples localisés dans Wikidata (coordonnées P625) : en pointillés.', {n: nf(nEx)}) : T('{n} exemples localisés dans Wikidata (coordonnées P625).', {n: nf(nEx)}))}</p>` : '';
        const src = (m.used || []).map(k => SRC[k]).filter((x, i, a) => x && a.indexOf(x) === i).map(([n, u]) => link(u, n)).join(' ');
        sec.innerHTML = `<h4>📍 ${esc(T('Où on la trouve'))}</h4>
            ${m.html ? `<div class="epm-mapbox">${m.html}</div>` : ''}
            ${approx}
            ${zl ? `<ul class="epm-zones">${zl}</ul>` : `<p class="muted"><small>${esc(T('Wikidata ne dit pas encore dans quelle région on la trouve.'))}</small></p>`}
            <p class="epm-src"><small class="muted">${esc(T('D’après Wikidata (endémique de P2341, lieu P276, division P131, pays P17 et P495, coordonnées P625).'))}</small> ${qid ? link(`https://www.wikidata.org/wiki/${qid}`, 'Wikidata') : ''}${src ? `<br><small class="muted">${esc(T('Fond de carte livré avec l’app :'))}</small> ${src}` : ''}</p>`;
    }

    /* ═════ 🧬 près de chez mes ancêtres ═════ */
    let near = {state: 'idle', codes: new Set(), pts: [], n: 0, p: null};
    function prepareNear() {
        if (near.p) return near.p;
        if (guest()) { near.state = 'none'; near.p = Promise.resolve(near); return near.p; }
        near.state = 'loading';
        near.p = (async () => {
            let rows = [];
            try { const j = await A().api?.('list', {type: 'places', limit: 150}); rows = Array.isArray(j?.rows) ? j.rows : []; } catch (_) { rows = []; }
            const pts = rows.map(p => [Number(p.latitude), Number(p.longitude), p.name]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && !(a === 0 && b === 0));
            const codes = new Set();
            for (const [a, b] of pts) (await codesAt(a, b)).forEach(c => codes.add(c));
            near = {...near, state: pts.length ? 'ready' : 'none', codes, pts, n: pts.length};
            return near;
        })().catch(() => { near.state = 'none'; return near; });
        return near.p;
    }
    const nearState = () => near.state;
    const nearNote = () => T('Comparé à {n} lieux de ta généalogie : même pays, région ou département, ou une maison de cette sorte à moins de {km} km. Calculé sur cet ordinateur.', {n: nf(near.n), km: NEAR_KM});
    const nearCache = new WeakMap();
    /** true / false ; null tant que les lieux ne sont pas lus */
    function nearRow(r) {
        if (near.state !== 'ready') return null;
        let v = nearCache.get(r); if (v != null && v.g === near) return v.ok;
        const p = r.plus || {};
        let ok = (p.z || []).some(z => Array.isArray(z) && codeHit(z[3], near.codes));
        const pts = [...(p.pts || []), ...(Array.isArray(p.pt) ? [p.pt] : [])];
        if (!ok && pts.length) ok = pts.some(q => near.pts.some(a => km(a[0], a[1], q[0], q[1]) <= NEAR_KM));
        nearCache.set(r, {g: near, ok}); return ok;
    }

    /* ═════ bonus : « 🏡 Maisons typiques de cette région » (🔎 Ce qui concerne ce lieu) ═════ */
    async function housesInstalled() { try { const l = await ext.grandsPacks?.installed?.(/^tv-/); return Array.isArray(l) ? l.includes('tv-houses') : false; } catch (_) { return false; } }
    async function typicalFor(lat, lon) {
        const data = await G()?.load?.('houses'); const rows = (data?.rows || []).filter(r => r.cat !== 'exemple');
        const codes = await codesAt(lat, lon), out = [];
        for (const r of rows) {
            const p = r.plus || {}; let s = 0, why = '';
            for (const z of p.z || []) { if (!Array.isArray(z) || !codeHit(z[3], codes)) continue; const w = z[3].startsWith('dep:') ? 4 : z[3].startsWith('reg:') || z[3].startsWith('nuts:') ? 3 : 1; if (w > s) { s = w; why = z[1]; } }
            const ex = (p.pts || []).filter(q => km(lat, lon, q[0], q[1]) <= NEAR_KM).reduce((n, q) => n + (Number(q[2]) || 1), 0);
            if (ex) { s = Math.max(s, 2) + Math.min(2, Math.log10(ex + 1)); why = why || T('{n} maisons à moins de {km} km', {n: nf(ex), km: NEAR_KM}); }
            if (s) out.push({r, s, why});
        }
        return {list: out.sort((a, b) => b.s - a.s || a.r.name.localeCompare(b.r.name, 'fr')), codes};
    }
    (ext.dataSources = ext.dataSources || []).push({id: 'maisons_lieu', icon: '🏡', label: T('Maisons typiques de cette région'), group: 'Le lieu', needs: ['place'], online: false,
        source: 'Wikidata', installed: housesInstalled,
        run: async (c, host) => {
            const pl = c?.place || {}, lat = Number(pl.lat ?? pl.latitude), lon = Number(pl.lon ?? pl.longitude);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) { host.innerHTML = `<p class="muted">${esc(T('Ce lieu n’a pas de coordonnées : impossible de dire quelles maisons sont typiques.'))}</p>`; return false; }
            const {list} = await typicalFor(lat, lon); if (!list.length) return false;
            host.innerHTML = `<p>${esc(T('Les sortes de maisons que Wikidata situe dans cette région :'))}</p><ul class="epm-typ">${list.slice(0, 8).map(({r, why}) => `<li><img src="${esc(r.src)}" alt="" loading="lazy"> <b>${esc(r.name)}</b> <small class="muted">${esc(why)}</small> ${link(`https://www.wikidata.org/wiki/${r.q}`, 'Wikidata')} <button type="button" class="link-button" data-epm-open="${esc(r.id)}">🏡 ${esc(T('Voir'))}</button></li>`).join('')}</ul>`;
            host.addEventListener('click', e => { const b = e.target.closest('[data-epm-open]'); if (b) G()?.open?.('houses', {filter: {pick: b.dataset.epmOpen}}); });
            return true;
        }});

    ext.enquetePhotoMaisons = {detail, mapHtml, whereData, prepareNear, nearRow, nearState, nearNote, codesAt, codeHit, hull, typicalFor, NEAR_KM, _reset: () => { near = {state: 'idle', codes: new Set(), pts: [], n: 0, p: null}; }};
})();
