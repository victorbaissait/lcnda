/* LCNDA — 🖌 Carte à dessiner : les FENÊTRES des données (fonctions 9 à 14), chargées à la demande par heritage-carte-donnees.js.
 *  📂 formats en plus (lecture : carteFormats ; GeoTIFF en couleur : carteRaster) et ⤓ Shapefile, TopoJSON, GML, DXF ; 🌐 flux WFS, WMTS, tuiles vectorielles
 *  (api carte_donnees, au clic) ; 🧮 calculatrice de colonnes (carteExpressions, aperçu obligatoire avant d'écrire) ; 🔎 couche calculée par une question SQL
 *  (api carte_donnees op=sql : un PHP à part, en mémoire, qui ne reçoit que les calques nommés dans la question, sans personne vivante) ; 📝 formulaires ; 🧬 relations.
 *  Adresses de flux gardées : genealogie-carte-libre → {flux: [{kind, url, title}]} (20 au plus).
 *  API : window.LCNDA_EXT.carteDonneesUi = {readFile, exportFormats, openFlux, updateFlux, openCalc, openSql, refreshSql, openForm, editRow, openRel, H}
 *  Textes : assets/i18n/src/carte-donnees-dessin.tsv. Essai : tests/test-carte-donnees-dessin.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    if (typeof document === 'undefined') return;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP || {}, C = () => ext.carteLibre, S = () => ext.carteLibreSig, U = () => ext.carteLibreSigUi, O = () => ext.carteLibreOutils, K = () => ext.carteDonneesCore, D = () => ext.carteDonnees.data;
    const F = () => ext.carteFormats, X = () => ext.carteExpressions, R = () => ext.carteRaster;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const FC = (f, x = {}) => ({type: 'FeatureCollection', features: f || [], ...x});
    const uid = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const toast = (m, k) => A().toast?.(m, k);
    const nf = (v, d = 0) => Number(v).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const BAD = /^(__proto__|constructor|prototype)$/;
    const PAL = ['#1d6fb8', '#e8590c', '#2a9d8f', '#d7301f', '#7b4bb7', '#d8468b', '#0f766e', '#8a5a2b'];
    const PREF = 'genealogie-carte-libre';
    const pref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPref = p => { try { localStorage.setItem(PREF, JSON.stringify({...pref(), ...p})); } catch (_) {} };

    /* ═════════ petites briques communes (aussi pour heritage-carte-dessin*.js) ═════════ */
    const pc = (g, b) => `<small class="cd-pc"><b>✓</b> ${esc(T(g))} · <i>✗</i> ${esc(T(b))}</small>`;
    const radio = (name, v, label, g, b, on) => `<label class="cd-opt"><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}><span><b>${esc(T(label))}</b>${g ? pc(g, b) : ''}</span></label>`;
    const adv = inner => `<details class="cd-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><div class="cd-adv-b">${inner}</div></details>`;
    const btn = (key, label, o = {}) => `<button type="button" class="cl-tb${o.pri ? ' cl-pri' : ''}" data-cd="${key}"${o.dis ? ' disabled' : ''}${o.title ? ` title="${esc(T(o.title))}"` : ''}${o.pressed != null ? ` aria-pressed="${o.pressed}"` : ''}>${o.icon ? o.icon + ' ' : ''}${esc(T(label))}</button>`;
    const msgP = `<p class="cd-msg" data-cd-msg role="status" aria-live="polite"></p>`;
    const say = (d, text, bad = false) => { const m = d.querySelector('[data-cd-msg]'); if (m) { m.textContent = (bad ? '⚠ ' : '') + (text || ''); m.classList.toggle('is-bad', bad); } };
    const cell = v => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v).slice(0, 80) : typeof v === 'boolean' ? T(v ? 'oui' : 'non') : String(v).slice(0, 120));
    const lopts = (tool, cur, test = () => true) => U().layerOpts(D().layers(tool).filter(test), cur);
    const pickLid = (tool, test = () => true) => { const L = D().layers(tool).filter(test), s = tool.sel?.(); return (L.find(x => x.id === s) || L[L.length - 1])?.id || ''; };
    const colsOf = fc => { const k = []; (fc?.features || []).slice(0, 3000).forEach(f => Object.keys(f.properties || {}).forEach(x => { if (k.length < 80 && !BAD.test(x) && !k.includes(x) && (!x.startsWith('_') || x === '_year')) k.push(x); })); return k; };
    const layerOf = (tool, id) => D().live(tool).layers.find(L => L.id === id), lname = (tool, id) => layerOf(tool, id)?.name || T('Calque');
    const nameOf = (f, i) => { const p = f?.properties || {}; return String(p.name ?? p.nom ?? p.Nom ?? p.titre ?? '').trim() || T('Forme {n}', {n: i + 1}); };
    const styleFor = (fc, color) => { const t = fc.features[0]?.geometry?.type || ''; return /Point$/.test(t) ? {role: 'none', strokeWidth: 0, pointSize: 4, shape: 'rond', color, labels: false} : /Line/.test(t) ? {role: 'line', strokeWidth: 1.6, stroke: color, labels: false} : {role: 'land', strokeWidth: .8, fill: color, fillOpacity: .5, labels: false}; };
    const newLayer = (tool, name, fc, meta) => ({id: uid('d'), type: 'source', name: String(name).slice(0, 80), source: null, visible: true, locked: false, opacity: 1, blend: 'normal', style: styleFor(fc, PAL[D().live(tool).layers.length % PAL.length]), data: fc, meta: {...meta, count: fc.features.length, kind: /Point$/.test(fc.features[0]?.geometry?.type || '') ? 'points' : /Line/.test(fc.features[0]?.geometry?.type || '') ? 'lines' : 'polygons', fields: O()?.fieldsOf?.(fc) || []}});
    /** un bouton occupé pendant un travail ; l'erreur s'écrit dans le panneau */
    async function busy(d, b, text, fn) { const had = b && document.activeElement === b; if (b) b.disabled = true; say(d, T(text)); try { return await fn(); } catch (e) { if (d.isConnected) say(d, e.message || String(e), true); return undefined; } finally { const x = b?.isConnected ? b : b?.dataset.cd && d.isConnected ? d.querySelector(`[data-cd="${b.dataset.cd}"]`) : null; if (x) { if (x === b) b.disabled = false; if (had && document.activeElement === document.body) x.focus({preventScroll: true}); } } } // au clavier, on reste sur le bouton
    const save = (data, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };
    const fileName = s => (String(s || 'carte').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'carte');
    const post = body => A().api('carte_donnees', {}, {method: 'POST', body});
    /** montrer une ou plusieurs formes : en jaune, et la carte se cadre si elles sont hors du cadre */
    function show(tool, lid, ids, {zoom = true} = {}) {
        const st = U().state(tool), fc = tool.dataOf(lid); st.sel = {lid, ids: new Set(ids)};
        const g = ids.map(i => fc?.features[i]?.geometry).filter(Boolean); if (zoom && g.length) { const b = g.map(S().boxOf).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]), v = D().live(tool).view.bbox;
            if (b[0] < v[0] || b[1] < v[1] || b[2] > v[2] || b[3] > v[3] || Math.max(b[2] - b[0], b[3] - b[1]) < (v[2] - v[0]) / 60) D().frame(tool, C().fitBox(b, .3)); }
        U().redrawOver(tool);
    }
    /** un panneau ouvert suit la carte : ↶, la table ou une autre fenêtre ont pu changer les lignes qu'il montre */
    const follow = new WeakMap(); C().addHook('draw', tool => { const f = follow.get(tool.el); if (f?.d.isConnected) f.fn(); });
    /** la forme sous un point de la carte (dans la zone, ou à moins de px pixels) → rang ou -1 */
    function hitAt(tool, fc, ll, px = 14) {
        const s = D().live(tool), pr = C().project(s.view.bbox, s.view.width, s.view.height, s.view.projection), q = pr.p(ll[0], ll[1]); let best = -1, bd = px, inside = -1, ia = Infinity;
        const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
        fc.features.forEach((f, i) => { const g = f.geometry; if (!g?.coordinates) return; const poly = /Polygon$/.test(g.type), pt = /Point$/.test(g.type);
            if (poly && S().inGeom(ll, g)) { const b = S().boxOf(g), a = (b[2] - b[0]) * (b[3] - b[1]); if (a <= ia) { ia = a; inside = i; } return; }
            const w = c => { if (typeof c?.[0] === 'number') { if (pt) { const p = pr.p(c[0], c[1]), dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < bd) { bd = dd; best = i; } } } else if (Array.isArray(c) && typeof c[0]?.[0] === 'number' && !pt) { let a = pr.p(c[0][0], c[0][1]); for (let k = 1; k < c.length; k++) { const b = pr.p(c[k][0], c[k][1]), dd = seg(q, a, b); if (dd < bd) { bd = dd; best = i; } a = b; } } else if (Array.isArray(c)) c.forEach(w); }; w(pt && g.type === 'Point' ? [g.coordinates] : g.coordinates); });
        return best >= 0 ? best : inside;
    }

    /* ═════════ 9 📂 formats ═════════ */
    const LABEL = {gpkg: 'GeoPackage', topojson: 'TopoJSON', gml: 'GML', dxf: 'DXF', fgb: 'FlatGeobuf'}, COLS = 200; // colonnes gardées au plus (celles laissées de côté sont dites)
    async function readFile(name, u8) {
        const kind = F().sniff(name, u8), base = String(name).replace(/^.*[/\\]/, '').replace(/\.[^.]+$/, '');
        if (kind === 'tiff') return [await readTiff(base, u8)];
        if (!LABEL[kind]) return null;
        let r = await F().readAny(name, u8, {name}); if (kind === 'dxf' && !r.layers.length && r.raw?.features.length) { const e = await askCrs(name, r.guess); if (!e) throw new Error(T('Ce dessin ne dit pas où il est : choisis son système de coordonnées.')); r = await F().readAny(name, u8, {name, epsg: e}); }
        const L = r.layers.filter(x => x.fc?.features?.length); if (!L.length) throw new Error(T('Ce fichier ne contient aucune forme lisible.') + (r.lost?.length ? ' ' + r.lost.slice(0, 2).join(' ; ') : ''));
        if (r.lost?.length) toast(T('Non repris : {l}', {l: r.lost.slice(0, 4).join(' ; ')}));
        return L.map(x => { const c = O().cleanFC(x.fc, COLS); return {name: L.length > 1 ? `${base} — ${x.name}` : (x.name && kind === 'gpkg' ? x.name : base), format: LABEL[kind], fc: c.fc, crs: x.crs && !/4326/.test(x.crs) ? x.crs : 'WGS84', lost: [...(r.lost || []), ...(c.lost || [])]}; });
    }
    /** un dessin technique qui ne dit pas où il est : demander son système → 'EPSG:…' ou '' (fermé) */
    const askCrs = (name, guess) => new Promise(ok => { let v = ''; const L = ext.carteLibreQgis2.crsList(), W = O().dlg(T('Où est ce dessin ?'), `<p>${esc(T('« {n} » ne dit pas où il est. Choisis le système de coordonnées dans lequel il a été dessiné.', {n: name}))}</p><label class="cd-f">${esc(T('Système de coordonnées'))}<select name="crs">${L.map(c => `<option value="EPSG:${c.epsg}"${guess === `EPSG:${c.epsg}` || (!guess && c.epsg === 2154) ? ' selected' : ''}>${esc(T(c.label))}</option>`).join('')}</select></label>`, {ok: T('Placer le dessin'), onOk: el => { v = el.querySelector('[name=crs]').value; return true; }}); W.el.addEventListener('close', () => ok(v)); });
    /** une image GeoTIFF → un calque image calé (redressée si son système n'est pas en degrés) */
    async function readTiff(name, u8) {
        const info = R().readGeoTIFFInfo(u8);
        if (info.bands === 1 && info.bits > 8 && info.photometric !== 3) throw new Error(T('Ce GeoTIFF est un relief (une seule valeur par case) : ouvre-le avec 🧰 Outils → « ⛰ Relief ombré et courbes de niveau… ».'));
        if (!info.m) throw new Error(T('Cette image TIFF ne dit pas où elle est : ajoute-la comme image, puis cale-la avec des repères.'));
        if (![1, 8, 32773, 5, 32946].includes(info.compression) || ![8, 16].includes(info.bits) || info.photometric > 3) await ext.convert?.loadUtif?.().catch(() => {}); // JPEG, CCITT, 1 bit… : UTIF.js, à la demande
        const im = await R().readGeoTIFFImage(u8, {utif: root.UTIF}); const E = im.epsg || info.epsg || 4326, m = im.m, w = im.width, h = im.height, at = (x, y) => [m[0] * x + m[1] * y + m[2], m[3] * x + m[4] * y + m[5]];
        const Q = ext.carteLibreQgis2, key = E === 4326 || E === 4258 ? null : Q.crsList().map(c => (typeof c === 'string' ? c : c.key || c[0])).find(k => Q.crsOf(k)?.epsg === E) || `EPSG:${E}`, crs = key && Q.crsOf(key);
        if (key && !crs?.toLL) throw new Error(T('Le système de coordonnées EPSG:{e} de cette image n’est pas connu.', {e: E}));
        const ll = (x, y) => { const c = at(x, y); return crs ? crs.toLL(c[0], c[1]) : c; };
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.rgba.buffer, im.rgba.byteOffset, w * h * 4), w, h), 0, 0);
        const pack = c => { let k = 1, cur = c, out = ''; for (let i = 0; i < 6; i++) { out = cur.toDataURL('image/webp', .92); if (!/^data:image\/webp/.test(out)) out = cur.toDataURL('image/png'); if (out.length < 6e6) return {href: out, k}; k *= .75; cur = document.createElement('canvas'); cur.width = Math.max(1, Math.round(c.width * k)); cur.height = Math.max(1, Math.round(c.height * k)); cur.getContext('2d').drawImage(c, 0, 0, cur.width, cur.height); } throw new Error(T('Image trop grande : prends une image plus petite.')); };
        // 25 points de l'image, en degrés : si un calage d'un bloc suffit (moins d'un demi-pixel), l'image reste telle quelle ; sinon elle est déformée par un maillage
        const P = []; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const c = ll(w * i / 4, h * j / 4); P.push({px: w * i / 4, py: h * j / 4, lon: c[0], lat: c[1]}); }
        const fit = S().affineFit(P), mpp = S().kmBetween([P[0].lon, P[0].lat], [P[20].lon, P[20].lat]) * 1000 / w; let style;
        if (!crs || fit.rms < mpp / 2) { const p = pack(cv); style = {href: p.href, georef: {w, h, m: crs ? fit.m : m, rms: crs ? Math.round(fit.rms * 100) / 100 : 0, pts: []}}; }
        else { const W = await ext.carteCalage.warpHref(cv.toDataURL('image/png'), {ev: ll}, w, h); style = {href: W.href, georef: {w: W.w, h: W.h, m: W.m, rms: 0, pts: []}}; }
        const cs = [ll(0, 0), ll(w, 0), ll(w, h), ll(0, h), ll(0, 0)];
        return {name, format: 'GeoTIFF', crs: E === 4326 ? 'WGS84' : `EPSG:${E}`, fc: FC([{type: 'Feature', geometry: {type: 'Polygon', coordinates: [cs]}, properties: {name}}]), layer: {id: uid('i'), type: 'image', name, visible: true, locked: true, opacity: 1, blend: 'normal', style, meta: {origin: 'fichier', format: 'GeoTIFF'}}};
    }
    const OUT = [['shp', 'Shapefile (.zip)', 'lu par tous les logiciels de cartes', 'noms de colonnes raccourcis à 10 lettres'], ['topojson', 'TopoJSON', 'léger, garde les bords communs', 'moins connu'], ['gml', 'GML', 'le format des services officiels', 'fichier lourd'], ['dxf', 'DXF', 'pour un logiciel de dessin technique', 'les colonnes ne passent pas']];
    function exportFormats(tool) {
        const L = D().layers(tool); if (!L.length) { toast(T('Aucun calque de données à exporter.')); return null; }
        const body = `<fieldset class="clo-fs"><legend>${esc(T('Format'))}</legend>${OUT.map(([k, l, g, b], i) => radio('fmt', k, l, g, b, !i)).join('')}</fieldset>
            <fieldset class="clo-fs"><legend>${esc(T('Calques'))}</legend>${L.map(x => `<label class="cl-chk"><input type="checkbox" name="l_${esc(x.id)}"${x.visible !== false ? ' checked' : ''}> ${esc(x.name || T('Calque'))}</label>`).join('')}</fieldset>
            ${adv(`<label class="cd-f">${esc(T('Système de coordonnées (Shapefile et DXF)'))}<select name="crs"><option value="EPSG:4326">${esc(T('Longitude et latitude (WGS84)'))}</option><option value="EPSG:2154">Lambert-93</option></select></label>`)}
            <label class="cl-chk"><input type="checkbox" checked disabled> ${esc(T('Sans les personnes vivantes, peut-être vivantes ou confidentielles (toujours)'))}</label>
            <p class="cl-mini">${esc(T('Le fichier est fabriqué sur l’ordinateur et enregistré dans tes téléchargements : rien n’est envoyé.'))}</p>`;
        return O().dlg(T('⤓ Exporter pour un autre logiciel de cartes'), body, {ok: T('Exporter'), onOk: async el => {
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()), ch = L.filter(x => f['l_' + x.id] === 'on'); if (!ch.length) throw new Error(T('Coche au moins un calque.'));
            const raw = {}; for (const x of ch) raw[x.id] = await D().get(tool, x.id); const cl = await D().clean(raw);
            const layers = ch.map(x => ({name: x.name || T('Calque'), fc: FC((cl[x.id]?.features || []).filter(q => q.geometry).map(({type, geometry, properties}) => ({type, geometry, properties: Object.fromEntries(Object.entries(properties || {}).filter(([k]) => !BAD.test(k)))})))})).filter(x => x.fc.features.length);
            if (!layers.length) throw new Error(T('Rien à exporter : les calques choisis sont vides (ou ne contiennent que des personnes masquées).'));
            const nm = fileName(D().live(tool).title || layers[0].name); let lost = [];
            if (f.fmt === 'shp') { const r = await F().writeShapefileZip(layers, {crs: f.crs}); lost = r.lost || []; save(r.bytes, nm + '.zip', 'application/zip'); }
            else if (f.fmt === 'topojson') save(JSON.stringify(F().writeTopoJSON(layers)), nm + '.topojson', 'application/json');
            else if (f.fmt === 'gml') save(F().writeGML(FC(layers.flatMap(x => x.fc.features.map(q => ({...q, properties: {calque: x.name, ...q.properties}})))), {name: nm}), nm + '.gml', 'application/gml+xml');
            else save(F().writeDXF(layers, {crs: f.crs}), nm + '.dxf', 'application/dxf');
            toast(lost.length ? T('✓ Fichier exporté. Non repris : {l}', {l: lost.slice(0, 4).join(' ; ')}) : T('✓ Fichier exporté : {n}', {n: nm})); return true;
        }});
    }

    /* ═════════ 10 🌐 flux ═════════ */
    const KEYED = /[?&](api_?key|key|access_token|token|apikey)=[^&]/i;
    const bboxNow = tool => { const b = D().live(tool).view.bbox; return [Math.max(-180, b[0]), Math.max(-85, b[1]), Math.min(180, b[2]), Math.min(85, b[3])]; };
    const lowerXml = async url => F().parseXML((await post({op: 'flux', url, kind: 'xml'})).text, {max: 25e6});
    /** les éléments d'un flux pour le cadre de la carte (au clic seulement) */
    async function loadFlux(meta, bbox) {
        if (meta.kind === 'wfs') {
            const L = {name: meta.layer, json: meta.json}, caps = {url: meta.get, version: meta.version}; const url = K().wfsUrl(caps, L, {bbox, count: meta.count || 2000});
            const r = await post({op: 'flux', url, kind: meta.json ? 'json' : 'xml'}); let c;
            if (/^\s*</.test(r.text)) { if (/ExceptionReport|ServiceException/.test(r.text.slice(0, 2000))) K().readCaps(F().parseXML(r.text, {max: 1e6})); const x = F().readGML(r.text, {name: meta.layer}); c = O().cleanFC(FC(x.layers.flatMap(q => q.fc.features)), COLS); c.lost = [...(x.lost || []), ...(c.lost || [])]; }
            else c = O().noteCols(() => O().parseGeoJSON(r.text), COLS);
            const fc = K().fixAxis(FC(c.fc.features), bbox); return {fc, full: fc.features.length >= (meta.count || 2000), lost: c.lost || []};
        }
        const z = K().pickZoom(bbox, {min: meta.minzoom || 0, max: meta.maxzoom ?? 14, tiles: 16}), ts = K().tilesOf(bbox, z, 24); if (!ts) throw new Error(T('Le cadre est trop grand pour ce flux : rapproche-toi.'));
        const r = await post({op: 'tuiles', urls: ts.map(t => K().fillTile(meta.template, t))}), out = [], names = new Set(); let n = 0;
        for (let i = 0; i < ts.length; i++) { const b64 = r.tiles[i]; if (!b64) continue; n++; let u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); if (u[0] === 0x1f && u[1] === 0x8b) u = await F().gunzip(u, {max: 12e6});
            const d = F().decodeMVT(u, {...ts[i], layers: meta.layer ? [meta.layer] : null}); d.layers.forEach(l => { names.add(l.name); out.push(...K().dropOutside(l.fc, ts[i]).features); }); if (out.length > 20000) break; }
        const c = O().cleanFC(FC(out.slice(0, 20000)), COLS), miss = ts.filter((t, i) => !r.tiles[i]).length; return {fc: c.fc, full: out.length > 20000, names: [...names], tiles: n, asked: ts.length, lost: [...(miss && r.errors?.length ? [T('{n} tuile(s) non reçue(s) : {e}', {n: miss, e: r.errors[0]})] : []), ...(c.lost || [])]};
    }
    /** ce qui suit « ✓ … élément(s) » : la limite atteinte, ce qui n'a pas été repris (jamais en silence) */
    const fluxNote = (r, more = []) => { const l = [...(r.lost || []), ...more]; return (r.full ? ' ' + T('(limite atteinte : il y en a d’autres)') : '') + (l.length ? ' ' + T('Non repris : {l}', {l: l.slice(0, 3).join(' ; ')}) : ''); };
    async function updateFlux(tool, lid) {
        const L0 = layerOf(tool, lid), m = L0?.meta?.flux; if (!m) return; const old = L0.data?.features ? L0.data : await U().fcOf(tool, lid), r = await loadFlux(m, bboxNow(tool)); if (!r.fc.features.length) throw new Error(T('Ce flux n’a rien dans le cadre de la carte.'));
        const now = new Set(colsOf(r.fc)), gone = colsOf(old).filter(k => !now.has(k)); // une colonne ajoutée à la main n'est pas chez le service
        const s = D().draft(tool), L = s.layers.find(x => x.id === lid); if (!L) return; D().put(s, L, r.fc.features, {...old, ...(m.attribution ? {attribution: m.attribution} : {})}); L.meta.flux = {...m, at: new Date().toISOString(), full: r.full};
        D().commit(tool, s, T('✓ « {n} » mis à jour : {k} élément(s)', {n: L.name, k: nf(r.fc.features.length)}) + fluxNote(r, gone.length ? [T('colonnes que le service ne donne pas ({l})', {l: gone.slice(0, 6).join(', ')})] : []));
    }
    function openFlux(tool) {
        const mine = (pref().flux || []).filter(x => x?.url), have = D().live(tool).layers.filter(L => L.meta?.flux);
        const d = U().dock(tool, T('🌐 Flux d’un service'), `<p class="sig-net">🌐 ${esc(T('Rien ne part tout seul : l’app interroge le site seulement quand tu cliques, et n’envoie que le cadre de la carte, jamais ta famille.'))}</p>
            ${have.length ? `<div class="cd-have"><b>${esc(T('Sur cette carte'))}</b>${have.map(L => `<div class="clo-row"><span>${esc(L.name)}${L.meta.flux.full ? ' ⚠ ' + esc(T('(limite atteinte)')) : ''}</span><button type="button" class="cl-tb" data-cd-up="${esc(L.id)}">↻ ${esc(T('Mettre à jour'))}</button></div>`).join('')}</div>` : ''}
            <fieldset class="clo-fs"><legend>${esc(T('Sorte de service'))}</legend>${radio('kind', 'wfs', 'Formes et points (WFS)', 'de vraies données, avec leur tableau', 'à recharger si tu changes de région', true)}${radio('kind', 'wmts', 'Fond en images (WMTS)', 'rapide, s’ajoute à tes fonds de carte', 'une image : pas de tableau')}${radio('kind', 'mvt', 'Tuiles vectorielles', 'légères et précises', 'les formes sont coupées au bord des tuiles')}</fieldset>
            <label class="cd-f">${esc(T('Adresse du service'))}<input type="text" name="url" inputmode="url" autocomplete="off" spellcheck="false" list="cd-flux-list" placeholder="https://…"></label><datalist id="cd-flux-list">${mine.map(x => `<option value="${esc(x.url)}">${esc(x.title || '')}</option>`).join('')}</datalist>
            <label class="cd-f">${esc(T('Source à citer (elle s’affiche sur la carte)'))}<input type="text" name="attr" maxlength="160" placeholder="${esc(T('ex. : Mairie de Valombre, Licence Ouverte 2.0'))}"></label>
            <div class="clo-row">${btn('read', 'Lire le service', {pri: true, icon: '🔎'})}</div>${msgP}<div data-cd-list></div>`, {wide: true});
        const $ = q => d.querySelector(q); let caps = null, pick = '';
        const kind = () => $('[name=kind]:checked').value;
        const list = () => { const q = K().relKey($('[data-cd-find]')?.value || ''), L = caps.layers.filter(l => !q || K().relKey(l.title + ' ' + l.name).includes(q)); $('[data-cd-ul]').innerHTML = L.slice(0, 200).map(l => `<label class="cd-opt"><input type="radio" name="lay" value="${esc(l.name)}"${l.name === pick ? ' checked' : ''}><span><b>${esc(l.title)}</b><small class="cd-pc">${esc(l.name)}</small></span></label>`).join('') + (L.length > 200 ? `<p class="cl-mini">${esc(T('{n} couches : écris un mot pour en voir moins.', {n: nf(L.length)}))}</p>` : '') || `<p class="cl-mini">${esc(T('Rien ne correspond.'))}</p>`; };
        const paint = () => { if (!caps) { $('[data-cd-list]').innerHTML = ''; return; } pick = caps.layers[0]?.name || '';
            $('[data-cd-list]').innerHTML = `<p class="cl-mini">${esc(T('{t} : {n} couche(s).', {t: caps.title || T('Service'), n: nf(caps.layers.length)}))}${caps.skipped ? ' ' + esc(T('{n} couche(s) dans une autre projection ne sont pas proposées.', {n: caps.skipped})) : ''}</p>${caps.layers.length > 8 ? `<input type="search" data-cd-find placeholder="${esc(T('Chercher une couche'))}" aria-label="${esc(T('Chercher une couche'))}">` : ''}<div class="cd-scroll" data-cd-ul></div>${caps.kind === 'wfs' ? adv(`<label class="cd-f">${esc(T('Éléments au plus'))}<input type="number" name="count" min="1" max="20000" value="2000"></label>`) : ''}<div class="clo-row">${btn('add', 'Ajouter à la carte', {pri: true, icon: '＋', dis: !caps.layers.length})}</div>`; list(); };
        const reset = () => { caps = null; paint(); say(d, ''); };
        async function read() {
            const url = $('[name=url]').value.trim(), k = kind(); if (!K().httpOk(url.replace(/[{}]/g, ''))) throw new Error(T('Écris l’adresse du service : elle commence par https://.'));
            if (KEYED.test(url)) throw new Error(T('Cette adresse contient une clé : l’app n’en garde pas (elle se lirait en clair). Choisis un service sans clé.'));
            if (k === 'mvt') {
                if (/\{z\}/.test(url)) caps = {kind: 'mvt', title: '', template: url, minzoom: 0, maxzoom: 14, layers: []};
                else { let u = url, j; for (let i = 0; i < 3; i++) { const r = await post({op: 'flux', url: u, kind: 'json'}); let o; try { o = JSON.parse(r.text); } catch (_) { throw new Error(T('Description de tuiles illisible.')); } j = K().readTileJson(o, r.url); if (!j.next) break; u = j.next; } if (!j?.template) throw new Error(T('Description de tuiles illisible.')); caps = {kind: 'mvt', title: '', ...j, layers: j.layers.map(n => ({name: n, title: n}))}; if (j.attribution && !$('[name=attr]').value) $('[name=attr]').value = j.attribution; }
                if (!caps.layers.length) { const r = await loadFlux({kind: 'mvt', template: caps.template, minzoom: caps.minzoom, maxzoom: caps.maxzoom}, bboxNow(tool)); caps.layers = (r.names || []).map(n => ({name: n, title: n})); }
            } else { caps = K().readCaps(await lowerXml(K().capsUrl(url, k))); if (caps.kind === 'wfs') caps.url = K().getUrl(caps, url); }
            const F2 = [{kind: k, url, title: caps.title || ''}, ...mine.filter(x => x.url !== url)].slice(0, 20); setPref({flux: F2}); if (caps.kind !== 'mvt' && caps.kind !== k) $(`[name=kind][value=${caps.kind}]`).checked = true;
            say(d, caps.layers.length ? '' : T('Ce service ne propose aucune couche utilisable ici.'), !caps.layers.length); paint();
        }
        async function add() {
            const attrib = $('[name=attr]').value.trim().replace(/[<>]/g, '').slice(0, 160); if (!attrib) { $('[name=attr]').focus(); throw new Error(T('Écris la source à citer : elle s’affiche sur la carte.')); }
            const l = caps.layers.find(x => x.name === ($('[name=lay]:checked')?.value || pick)); if (!l) throw new Error(T('Choisis une couche.'));
            if (caps.kind === 'wmts') {
                if (!l.image) throw new Error(T('Cette couche n’est pas en images.')); if (!ext.userTiles?.add) throw new Error(T('La liste des fonds n’est pas chargée.')); const it = ext.userTiles.add({label: l.title, url: l.template, sub: ''}); // la liste commune : le fond sert aussi dans la Carte
                try { const P = JSON.parse(localStorage.getItem('genealogie-outils-v2b') || '{}') || {}; P.libre = {...(P.libre || {}), attr: {...(P.libre?.attr || {}), [it.id]: attrib}}; localStorage.setItem('genealogie-outils-v2b', JSON.stringify(P)); } catch (_) {}
                const s = D().draft(tool); s.layers.unshift({id: uid('f'), type: 'source', name: l.title.slice(0, 80), source: 'v2b-fond', params: {bg: it.id}, visible: true, locked: true, opacity: 1, blend: 'normal', style: {role: 'none', strokeWidth: 0, labels: false, legend: false}});
                D().commit(tool, s, T('✓ Fond « {n} » ajouté, ici et dans tes fonds de carte', {n: l.title})); U().closeDock(tool); return;
            }
            const meta = {url: $('[name=url]').value.trim(), title: caps.title, layer: l.name, attribution: attrib, at: new Date().toISOString(), ...(caps.kind === 'wfs' ? {kind: 'wfs', get: caps.url, version: caps.version, json: l.json, count: Math.max(1, Math.min(20000, Number($('[name=count]')?.value) || 2000))} : {kind: 'mvt', template: caps.template, minzoom: caps.minzoom, maxzoom: caps.maxzoom})};
            const r = await loadFlux(meta, bboxNow(tool)); if (!r.fc.features.length) throw new Error(T('Ce flux n’a rien dans le cadre de la carte.')); meta.full = r.full;
            const s = D().draft(tool); s.layers.push(newLayer(tool, l.title, {...r.fc, attribution: attrib}, {origin: 'flux', flux: meta})); D().commit(tool, s, T('✓ « {n} » ajouté : {k} élément(s)', {n: l.title, k: nf(r.fc.features.length)}) + fluxNote(r)); U().closeDock(tool);
        }
        d.addEventListener('change', e => { if (e.target.name === 'kind') reset(); if (e.target.name === 'lay') pick = e.target.value; });
        d.addEventListener('input', e => { if (e.target.matches('[data-cd-find]')) list(); if (e.target.name === 'url' && caps) reset(); });
        d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.name === 'url') { e.preventDefault(); $('[data-cd=read]').click(); } });
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.cd === 'read') busy(d, b, 'Lecture du service…', read); if (b.dataset.cd === 'add') busy(d, b, 'Chargement…', add); if (b.dataset.cdUp) busy(d, b, 'Chargement…', async () => { await updateFlux(tool, b.dataset.cdUp); say(d, T('✓ À jour.')); }); });
        return d;
    }

    /* ═════════ 11 🧮 calculatrice de colonnes ═════════ */
    const CALC_EX = [['Âge au mariage', 'age(naissance, mariage)'], ['Total par commune', 'somme(habitants, commune)'], ['Rang dans la commune', 'rang(habitants, commune)'], ['Surface en hectares', 'arrondi($surface, 2)'], ['Siècle', 'plancher((année - 1) / 100) + 1']];
    function ctxLayers(tool, except) { const out = {}; K().sqlNames(D().layers(tool)).forEach(n => { const fc = tool.dataOf(n.id); if (fc && n.id !== except) out[n.name] = fc; }); return out; }
    function openCalc(tool, {lid = ''} = {}) {
        lid = lid || pickLid(tool); if (!lid) { toast(T('Aucun calque de données sur la carte.')); return null; }
        const groups = {}; (X().FUNCTIONS || []).forEach(f => { (groups[f.group] = groups[f.group] || []).push(f); });
        const d = U().dock(tool, T('🧮 Calculatrice de colonnes'), `<label class="sig-inl">${esc(T('Calque'))} <select name="lay">${lopts(tool, lid)}</select></label>
            <label class="cd-f">${esc(T('Colonne à remplir (nouvelle, ou déjà là)'))}<input type="text" name="col" maxlength="60" list="cd-cols" autocomplete="off"></label><datalist id="cd-cols"></datalist>
            <label class="cd-f">${esc(T('Calcul'))}<textarea name="src" rows="3" spellcheck="false" class="cd-code"></textarea></label>
            <div class="cd-chips" data-cd-chips role="group" aria-label="${esc(T('Colonnes : un clic les écrit dans le calcul'))}"></div>
            <details class="cd-adv"><summary>${esc(T('Exemples et fonctions'))}</summary><div class="cd-adv-b"><div class="cd-chips">${CALC_EX.map(([l, x]) => `<button type="button" class="cl-tb" data-cd-ins="${esc(x)}" data-cd-all="1" title="${esc(x)}">${esc(T(l))}</button>`).join('')}</div>
                <input type="search" data-cd-ff placeholder="${esc(T('Chercher une fonction'))}" aria-label="${esc(T('Chercher une fonction'))}"><div class="cd-scroll" data-cd-funs></div></div></details>
            ${adv(`<label class="cl-chk"><input type="checkbox" name="only"> ${esc(T('Seulement les lignes sélectionnées dans la table'))}</label><label class="cl-chk"><input type="checkbox" name="empty"> ${esc(T('Remplir seulement les cases vides'))}</label>`)}
            <div class="clo-row">${btn('prev', 'Aperçu', {icon: '👁'})}${btn('go', 'Écrire la colonne', {pri: true, icon: '✓', dis: true})}</div>${msgP}<div data-cd-prev></div>`, {wide: true, onClose: () => { st0.sel = {lid: '', ids: new Set()}; }});
        const st0 = U().state(tool), keepSel = {lid: st0.sel.lid, ids: new Set(st0.sel.ids)}, $ = q => d.querySelector(q); let ready = null, fc = null, seen = null;
        const stale = () => { ready = null; $('[data-cd=go]').disabled = true; };
        const funs = () => { const q = K().relKey($('[data-cd-ff]').value); $('[data-cd-funs]').innerHTML = Object.entries(groups).map(([g, l]) => { const s = l.filter(f => !q || K().relKey(`${f.name} ${T(f.help)}`).includes(q)); return s.length ? `<h5>${esc(T(g))}</h5>${s.map(f => `<button type="button" class="cd-fn" data-cd-ins="${esc(f.name.startsWith('$') ? f.name : f.name + '(')}"><code>${esc(f.name)}${f.args ? `(${esc(String(f.args).replace(/^\(|\)$/g, ''))})` : ''}</code> ${esc(T(f.help))}</button>`).join('')}` : ''; }).join(''); };
        const load = async () => { seen = tool.dataOf(lid); fc = await D().get(tool, lid); if (!d.isConnected) return; seen = tool.dataOf(lid); const cs = colsOf(fc); $('#cd-cols').innerHTML = cs.map(c => `<option value="${esc(c)}">`).join(''); $('[data-cd-chips]').innerHTML = cs.map(c => `<button type="button" class="cl-tb" data-cd-ins="${esc(/^[\p{L}_][\p{L}\p{N}_]*$/u.test(c) ? c : `[${c}]`)}">${esc(c)}</button>`).join(''); stale(); $('[data-cd-prev]').innerHTML = ''; };
        async function calc() {
            const col = $('[name=col]').value.trim(), src = $('[name=src]').value.trim(); if (!col) { $('[name=col]').focus(); throw new Error(T('Donne un nom à la colonne.')); } if (BAD.test(col) || /^[_$@]/.test(col)) throw new Error(T('Nom refusé.')); if (!src) { $('[name=src]').focus(); throw new Error(T('Écris un calcul.')); }
            const why = X().check(src); if (why) throw new Error(why); fc = await D().get(tool, lid);
            const r = await X().column(fc.features, src, {layers: await D().clean(ctxLayers(tool, '')), vars: {}, now: new Date()}), only = $('[name=only]').checked, empty = $('[name=empty]').checked; if ($('[name=col]').value.trim() !== col || $('[name=src]').value.trim() !== src) { stale(); say(d, ''); return; }
            if (only && (keepSel.lid !== lid || !keepSel.ids.size)) throw new Error(T('Aucune ligne sélectionnée : choisis-les d’abord dans 🧾 Table des entités.'));
            const old = f => (Object.hasOwn(f.properties || {}, col) ? f.properties[col] : null), take = (f, i) => !D().locked(f) && (!only || keepSel.ids.has(i)) && (!empty || old(f) == null || old(f) === ''), I = []; fc.features.forEach((f, i) => { if (take(f, i)) I.push(i); });
            const exists = colsOf(fc).includes(col), ref = fc.features.filter(D().locked).length, warn = [];
            if (exists) warn.push(T('La colonne « {c} » existe déjà : ses valeurs seront remplacées ({n} ligne(s)).', {c: col, n: nf(I.filter(i => old(fc.features[i]) != null && old(fc.features[i]) !== r.values[i]).length)})); if (r.errors?.length) warn.push(T('{n} ligne(s) sans résultat, par exemple la ligne {i} : {m}', {n: nf(r.errors.length), i: r.errors[0].i + 1, m: r.errors[0].message}));
            if (ref) warn.push(T('{n} ligne(s) viennent de l’arbre et ne changent pas ici.', {n: nf(ref)})); if (layerOf(tool, lid)?.source) warn.push(T('Ce calque vient de l’app : une copie à toi sera faite, sans personne vivante. Elle ne suivra plus l’arbre.'));
            $('[data-cd-prev]').innerHTML = `${warn.map(w => `<p class="cl-warn">⚠ ${esc(w)}</p>`).join('')}<div class="sig-twrap"><table class="sig-table"><thead><tr><th scope="col">#</th><th scope="col">${esc(T('Ligne', {ctx: 'row'}))}</th>${exists ? `<th scope="col">${esc(T('Avant'))}</th>` : ''}<th scope="col">${esc(col)}</th></tr></thead><tbody>${I.slice(0, 30).map(i => `<tr><td>${i + 1}</td><td>${esc(nameOf(fc.features[i], i))}</td>${exists ? `<td>${esc(cell(old(fc.features[i])))}</td>` : ''}<td><b>${esc(cell(r.values[i]))}</b></td></tr>`).join('')}</tbody></table></div>`;
            say(d, T('Aperçu : {n} ligne(s) à écrire, résultat de sorte « {t} ». Rien n’est encore changé.', {n: nf(I.length), t: T(r.type)})); ready = I.length ? {col, src, I, values: r.values, stamp: K().stamp(fc), type: r.type} : null; $('[data-cd=go]').disabled = !ready;
        }
        async function go() {
            if (!ready) return; const now = await D().get(tool, lid); if (K().stamp(now) !== ready.stamp) { stale(); throw new Error(T('Les données ont changé depuis l’aperçu : refais-le.')); }
            const {spec, L, fc: own, copied, from} = await D().own(tool, lid); let V = new Map(ready.I.map(i => [i, ready.values[i]]));
            if (copied) { const kept = new Set(ready.I), r = await X().column(own.features, ready.src, {layers: await D().clean(ctxLayers(tool, '')), vars: {}, now: new Date()}); V = new Map(); r.values.forEach((v, i) => { if (kept.has(from[i])) V.set(i, v); }); } // la copie est sans personne vivante : ses rangs et ses totaux ne sont plus les mêmes
            else if (own.features.length !== now.features.length) throw new Error(T('Les données ont changé depuis l’aperçu : refais-le.'));
            D().put(spec, L, own.features.map((f, i) => (V.has(i) && !D().locked(f) ? {...f, properties: {...f.properties, [ready.col]: V.get(i) ?? null}} : f)));
            const fs = Array.isArray(L.meta?.fields) ? L.meta.fields : []; L.meta = {...(L.meta || {}), fields: [...fs.filter(x => x.key !== ready.col), {...(fs.find(x => x.key === ready.col) || {key: ready.col, label: ready.col}), type: ready.type === 'nombre' ? 'number' : ready.type === 'date' ? 'date' : 'text'}]};
            if (Array.isArray(L.calc)) L.calc = L.calc.filter(c => c.name !== ready.col); const c = ready.col; D().commit(tool, spec, T('✓ Colonne « {c} » écrite ({n} ligne(s))', {c, n: nf(V.size)})); await load(); say(d, T('✓ Colonne « {c} » écrite ({n} ligne(s))', {c, n: nf(V.size)}));
        }
        d.addEventListener('input', e => { if (e.target.matches('[data-cd-ff]')) return funs(); stale(); });
        d.addEventListener('change', e => { if (e.target.name === 'lay') { lid = e.target.value; load(); } });
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.cdIns != null) { const t = $('[name=src]'); if (b.dataset.cdAll) t.value = b.dataset.cdIns; else { const a = t.selectionStart, z = t.selectionEnd; t.value = t.value.slice(0, a) + b.dataset.cdIns + t.value.slice(z); t.selectionStart = t.selectionEnd = a + b.dataset.cdIns.length; } t.focus(); stale(); }
            if (b.dataset.cd === 'prev') busy(d, b, 'Calcul…', calc); if (b.dataset.cd === 'go') busy(d, b, 'Écriture…', go).then(() => { if (!ready && $('[data-cd=go]')) $('[data-cd=go]').disabled = true; }); });
        funs(); load(); follow.set(tool.el, {d, fn: () => { if (tool.dataOf(lid) !== seen) load(); }}); return d;
    }

    /* ═════════ 12 🔎 couche calculée par une question ═════════ */
    /** l'empreinte d'un calque lu par une question : '' = pas encore chargé, 'x' = supprimé */
    const stampOf = (tool, id) => { const fc = tool.dataOf(id); return fc ? K().stamp(fc) : layerOf(tool, id) ? '' : 'x'; };
    async function askSql(tool, q, {max = 5000, except = '', kept = null} = {}) {
        const names = K().sqlNames(D().layers(tool).filter(L => L.id !== except), kept), used = new Set(K().usedNames(q, names)), raw = {}, inputs = {}; for (const n of names) if (used.has(n.id)) raw[n.id] = await D().get(tool, n.id);
        Object.keys(raw).forEach(k => { inputs[k] = stampOf(tool, k); }); const cl = await D().clean(raw), mine = names.filter(n => used.has(n.id));
        const r = await post({op: 'sql', sql: q, max, layers: mine.map(n => ({name: n.name, features: cl[n.id].features.map(f => ({geometry: f.geometry, properties: f.properties}))}))});
        return {...r, ...K().rowsToFC(r.columns, r.rows), inputs, names: Object.fromEntries(mine.map(n => [n.id, n.name]))};
    }
    const running = new WeakSet();
    /** les couches calculées dont un calque lu a changé. Ce travail n'ajoute pas d'étape ↶ : il appartient à celle qui l'a causé (sinon ↶ resterait bloqué dessus) */
    async function refreshSql(tool) {
        if (running.has(tool.el) || tool.ro) return; running.add(tool.el);
        try { for (const id of D().live(tool).layers.filter(L => L.meta?.sql?.auto).map(L => L.id)) {
            const L0 = layerOf(tool, id), m = L0?.meta?.sql; if (!m) continue; const ids = Object.keys(m.inputs || {}), now = Object.fromEntries(ids.map(k => [k, stampOf(tool, k)])); if (K().sqlTodo(m.inputs, now) !== 'run') continue;
            const gone = ids.find(k => now[k] === 'x'), loop = K().sqlLoop(D().live(tool).layers, id, ids); let r = null, err = '';
            if (gone) err = T('le calque « {c} » n’est plus sur la carte', {c: m.names?.[gone] || '?'}); else if (loop) err = T('elle lit « {c} », qui la lit aussi', {c: lname(tool, loop)});
            else try { r = await askSql(tool, m.q, {except: id, kept: m.names}); if (!r.geom && r.rows.length) err = T('la question ne rend plus de forme'); } catch (e) { err = e.message || String(e); }
            if (!tool.el.isConnected) return; const has = q => !!tool.el.querySelector(q)?.contains(document.activeElement); // on n'efface pas le champ où quelqu'un écrit
            tool.mutate(s => { const L = s.layers.find(x => x.id === id); if (L?.meta?.sql?.q !== m.q) return; if (r && !err) D().put(s, L, r.fc.features); L.meta.sql = {...L.meta.sql, inputs: r ? r.inputs : now, ...(r ? {names: r.names} : {}), error: err, at: new Date().toISOString()}; }, '', {step: false, panel: !has('[data-cl-style]'), layers: !has('[data-cl-lay]')});
            if (err) toast(T('« {n} » n’a pas pu se mettre à jour : {e}', {n: L0.name, e: err}), 'error');
        } } finally { running.delete(tool.el); }
    }
    /** le calque choisi est déjà une couche calculée : le panneau la modifie ; fresh : en faire une autre (qui peut la lire) */
    function openSql(tool, {fresh = false} = {}) {
        const cur = fresh ? null : D().live(tool).layers.find(L => L.id === tool.sel?.() && L.meta?.sql), kept = cur?.meta.sql.names, names = K().sqlNames(D().layers(tool).filter(L => L.id !== cur?.id), kept); if (!names.length) { toast(T('Aucun calque de données sur la carte.')); return null; }
        const q = n => '"' + n + '"', a = q(names[0].name), z = names.find(n => /Polygon$/.test(tool.dataOf(n.id)?.features[0]?.geometry?.type || '')), p = names.find(n => tool.dataOf(n.id)?.features[0]?.geometry?.type === 'Point');
        const EX = [['Tout un calque', `SELECT * FROM ${a}`], ...(z && p ? [['Compter les points dans chaque zone', `SELECT z.*, COUNT(p.fid) AS nombre\nFROM ${q(z.name)} z LEFT JOIN ${q(p.name)} p ON st_contains(z.geom, p.geom)\nGROUP BY z.fid`]] : []), ['Un point au centre de chaque forme', `SELECT *, st_centroid(geom) AS geom FROM ${a}`], ['Les plus grandes', `SELECT * FROM ${a} ORDER BY st_area(geom) DESC LIMIT 10`]];
        const d = U().dock(tool, T('🔎 Couche calculée par une question'), `<p class="cl-mini">${esc(T('Chaque calque de cette carte est un tableau. La question (SQL) lit une copie en mémoire, sans personne vivante : elle ne touche ni aux calques, ni à ta généalogie.'))}</p>
            <div class="cd-chips">${EX.map(([l, x]) => `<button type="button" class="cl-tb" data-cd-q="${esc(x)}">${esc(T(l))}</button>`).join('')}</div>
            <label class="cd-f">${esc(T('Question'))}<textarea name="q" rows="6" maxlength="8000" spellcheck="false" class="cd-code">${esc(cur?.meta.sql.q || EX[0][1])}</textarea></label>
            <details class="cd-adv"><summary>${esc(T('Tableaux, colonnes et fonctions'))}</summary><div class="cd-adv-b">${names.map(n => `<div><b>${esc(n.name)}</b>${kept?.[n.id] && lname(tool, n.id) !== n.name ? ` <small>${esc(T('(calque « {n} »)', {n: lname(tool, n.id)}))}</small>` : ''} <span class="cd-chips">${['*', ...colsOf(tool.dataOf(n.id)), 'geom'].map(c => `<button type="button" class="cl-tb" data-cd-ins="${esc(c === '*' ? q(n.name) : /^[a-z_]\w*$/i.test(c) ? c : q(c))}">${esc(c === '*' ? T('le tableau') : c)}</button>`).join('')}</span></div>`).join('')}
                <p class="cl-mini">st_area(geom) ${esc(T('en m²'))} · st_length(geom), st_distance(a, b) ${esc(T('en m'))} · st_contains(zone, geom) · st_centroid(geom) · st_x(geom), st_y(geom) · st_makepoint(lon, lat) · annee(${esc(T('texte'))}) · sans_accent(${esc(T('texte'))})</p></div></details>
            <label class="cd-f">${esc(T('Nom de la couche'))}<input type="text" name="nm" maxlength="80" value="${esc(cur?.name || T('Résultat'))}"></label>
            <label class="cl-chk"><input type="checkbox" name="auto"${!cur || cur.meta.sql.auto ? ' checked' : ''}> ${esc(T('Se met à jour seule quand les calques changent'))}</label>
            <div class="clo-row">${btn('try', 'Essayer', {icon: '▶'})}${btn('go', cur ? 'Remplacer la couche' : 'Créer la couche', {pri: true, icon: '✓', dis: true})}${cur ? btn('new', '＋ Nouvelle couche') : ''}</div>${msgP}<div data-cd-prev></div>`, {wide: true});
        const $ = s => d.querySelector(s); let res = null;
        const tryIt = async () => { res = null; $('[data-cd=go]').disabled = true; $('[data-cd-prev]').innerHTML = ''; const src = $('[name=q]').value, r = await askSql(tool, src, {except: cur?.id, kept}); if ($('[name=q]').value !== src) { say(d, ''); return; } res = {...r, q: src}; // la question a changé pendant le calcul : cette réponse n'est plus la sienne
            $('[data-cd-prev]').innerHTML = `<div class="sig-twrap"><table class="sig-table"><thead><tr>${res.columns.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${res.rows.slice(0, 50).map(r => `<tr>${r.map(v => `<td>${esc(typeof v === 'string' && /^\{"type":"/.test(v) ? '⬡ ' + v.slice(9, v.indexOf('"', 9)) : cell(v))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
            say(d, T('{n} ligne(s) en {t} ms.', {n: nf(res.rows.length) + (res.truncated ? '+' : ''), t: nf(res.ms)}) + ' ' + (res.fc.features.length ? '' : T('Aucune forme dans le résultat : ajoute la colonne geom pour en faire une couche.')) + (res.truncated ? ' ' + T('Seules les premières lignes sont gardées.') : '')); $('[data-cd=go]').disabled = !res.fc.features.length; };
        const go = () => { if (!res) return; const auto = $('[name=auto]').checked, loop = auto && K().sqlLoop(D().live(tool).layers, cur?.id || '', Object.keys(res.inputs)); if (loop) { say(d, T('« {n} » dépend déjà de cette couche : les deux se referaient sans fin. Décoche « Se met à jour seule quand les calques changent ».', {n: lname(tool, loop)}), true); return; }
            const s = D().draft(tool), nm = $('[name=nm]').value.trim() || T('Résultat'), sql = {q: res.q, auto, inputs: res.inputs, names: res.names, at: new Date().toISOString(), error: ''}; let L = cur && s.layers.find(x => x.id === cur.id);
            if (L) { L.name = nm; L.meta = {...L.meta, sql}; D().put(s, L, res.fc.features); } else { L = newLayer(tool, nm, res.fc, {origin: 'sql', sql}); s.layers.push(L); }
            D().commit(tool, s, T('✓ Couche « {n} » : {k} élément(s)', {n: nm, k: nf(res.fc.features.length)})); tool.select?.(L.id); U().closeDock(tool); };
        d.addEventListener('input', e => { if (e.target.name === 'q') { res = null; $('[data-cd=go]').disabled = true; } });
        d.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.name === 'q') { e.preventDefault(); $('[data-cd=try]').click(); } });
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const t = $('[name=q]'), touched = () => { res = null; $('[data-cd=go]').disabled = true; t.focus(); };
            if (b.dataset.cdQ != null) { t.value = b.dataset.cdQ; touched(); } if (b.dataset.cdIns != null) { t.setRangeText(b.dataset.cdIns, t.selectionStart, t.selectionEnd, 'end'); touched(); } if (b.dataset.cd === 'try') busy(d, b, 'Calcul…', tryIt); if (b.dataset.cd === 'go') go(); if (b.dataset.cd === 'new') openSql(tool, {fresh: true})?.querySelector('[name=q]').focus(); });
        return d;
    }

    /* ═════════ 13 📝 formulaires ═════════ */
    const typeOpts = cur => K().FIELD_TYPES.map(([k, l]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
    const fieldRow = (f, i, n) => `<li class="cd-field" data-cd-i="${i}"><div class="clo-row"><input type="text" data-k="label" value="${esc(f.label ?? f.key)}" maxlength="60" aria-label="${esc(T('Nom du champ {n}', {n: i + 1}))}"><select data-k="type" aria-label="${esc(T('Sorte'))}">${typeOpts(f.type)}</select>
            <label class="cl-chk"><input type="checkbox" data-k="required"${f.required ? ' checked' : ''}> ${esc(T('obligatoire'))}</label><span class="cd-move"><button type="button" class="cl-ib" data-cd-up="${i}" aria-label="${esc(T('Monter'))}"${i ? '' : ' disabled'}>▲</button><button type="button" class="cl-ib" data-cd-dn="${i}" aria-label="${esc(T('Descendre'))}"${i < n - 1 ? '' : ' disabled'}>▼</button><button type="button" class="cl-ib" data-cd-rm="${i}" aria-label="${esc(T('Retirer le champ « {c} »', {c: f.label || f.key}))}">🗑</button></span></div>
            <div class="clo-row cd-sub">${f.type === 'oui' ? `<label class="cl-chk"><input type="checkbox" data-k="def"${f.def === true ? ' checked' : ''}> ${esc(T('coché au départ'))}</label>` : `<label>${esc(T('Au départ'))} <input type="text" data-k="def" value="${esc(f.def ?? '')}" maxlength="200" size="8"></label>`}${['nombre', 'annee', 'date'].includes(f.type) ? `<label>${esc(T('de'))} <input type="text" data-k="min" value="${esc(f.min ?? '')}" size="6"></label><label>${esc(T('à'))} <input type="text" data-k="max" value="${esc(f.max ?? '')}" size="6"${f.type === 'nombre' ? '' : ` title="${esc(T('« auj » = l’année en cours'))}"`}></label>` : ''}</div>
            ${f.type === 'liste' ? `<label class="cd-f">${esc(T('Choix (un par ligne)'))}<textarea rows="3" data-k="choices">${esc((f.choices || []).join('\n'))}</textarea></label>` : ''}</li>`;
    function openForm(tool, {lid = ''} = {}) {
        lid = lid || pickLid(tool); if (!lid) { toast(T('Aucun calque de données sur la carte.')); return null; } let fields = [];
        const d = U().dock(tool, T('📝 Formulaire de saisie'), `<label class="sig-inl">${esc(T('Calque'))} <select name="lay">${lopts(tool, lid)}</select></label><p class="cl-mini">${esc(T('Ces champs sont demandés pour chaque forme ajoutée à ce calque. « auj » = l’année en cours.'))}</p>
            <ul class="cd-fields" data-cd-fields></ul><div class="clo-row">${btn('add', 'Champ', {icon: '＋'})}${btn('guess', 'Deviner d’après les données', {icon: '✨'})}</div>
            <div class="clo-row">${btn('save', 'Garder ce formulaire', {pri: true, icon: '✓'})}${btn('check', 'Contrôler les lignes déjà là', {icon: '🔍'})}${btn('new', 'Remplir la ligne choisie', {icon: '✏️'})}</div>${msgP}<div data-cd-bad></div>`, {wide: true, onClose: () => { U().state(tool).sel = {lid: '', ids: new Set()}; }});
        const $ = s => d.querySelector(s), draw = () => { $('[data-cd-fields]').innerHTML = fields.map((f, i) => fieldRow(f, i, fields.length)).join('') || `<li class="cl-mini">${esc(T('Aucun champ pour l’instant.'))}</li>`; };
        const load = () => { fields = clone(layerOf(tool, lid)?.form?.fields || []); draw(); $('[data-cd-bad]').innerHTML = ''; say(d, ''); };
        const pull = () => { d.querySelectorAll('.cd-field').forEach(li => { const f = fields[+li.dataset.cdI]; li.querySelectorAll('[data-k]').forEach(x => { const k = x.dataset.k, v = x.type === 'checkbox' ? x.checked : k === 'choices' ? [...new Set(x.value.split('\n').map(s => s.trim()).filter(Boolean))].slice(0, 500) : x.value.trim(); f[k] = v; }); if (!f.key) f.key = f.label; }); };
        const form = () => { pull(); const seen = new Set(); for (const f of fields) { if (!f.label) throw new Error(T('Un champ n’a pas de nom.')); if (BAD.test(f.key) || f.key.startsWith('_')) throw new Error(T('Nom refusé.')); if (seen.has(f.key)) throw new Error(T('Deux champs ont le même nom : « {c} ».', {c: f.key})); seen.add(f.key); if (f.type === 'liste' && !f.choices?.length) throw new Error(T('« {c} » : écris au moins un choix.', {c: f.label})); if (f.def !== '' && f.def != null && f.type !== 'oui') { const r = K().checkForm({fields: [{...f, required: false}]}, K().blankOf({fields: [f]})); if (r.errors.length) throw new Error(T('Valeur de départ : {e}', {e: r.errors[0].message})); } } return {fields: clone(fields)}; };
        const guard = fn => { try { fn(); } catch (e) { say(d, e.message, true); } };
        d.addEventListener('change', e => { if (e.target.name === 'lay') { lid = e.target.value; load(); } if (e.target.dataset.k === 'type') { const i = e.target.closest('.cd-field').dataset.cdI; pull(); draw(); d.querySelector(`.cd-field[data-cd-i="${i}"] [data-k=type]`)?.focus(); } });
        d.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; const D2 = b.dataset;
            if (D2.cd === 'add') { pull(); let n = 1; while (fields.some(f => f.key === T('champ {n}', {n}))) n++; const k = T('champ {n}', {n}); fields.push({key: '', label: k, type: 'texte', required: false, def: ''}); draw(); const x = [...d.querySelectorAll('[data-k=label]')].pop(); x.focus(); x.select(); }
            if (D2.cd === 'guess') { const fc = await D().get(tool, lid); pull(); const g = K().formFrom(fc.features).fields.filter(f => !fields.some(x => x.key === f.key)); fields.push(...g); draw(); say(d, T('{n} champ(s) deviné(s). Relis-les avant de garder.', {n: g.length})); }
            if (D2.cdUp || D2.cdDn) { pull(); const i = +(D2.cdUp || D2.cdDn), j = D2.cdUp ? i - 1 : i + 1; [fields[i], fields[j]] = [fields[j], fields[i]]; draw(); d.querySelector(`[data-cd-${D2.cdUp ? 'up' : 'dn'}="${j}"]`)?.focus(); }
            if (D2.cdRm) { pull(); const gone = fields.splice(+D2.cdRm, 1)[0], at = +D2.cdRm; draw(); A().undoToast?.(T('Champ « {c} » retiré', {c: gone.label}), {undo: () => { pull(); fields.splice(at, 0, gone); draw(); }}); }
            if (D2.cd === 'save') guard(() => { const f = form(), s = D().draft(tool), L = s.layers.find(x => x.id === lid); if (!L) return; if (f.fields.length) L.form = f; else delete L.form; D().commit(tool, s, T('✓ Formulaire gardé pour « {n} »', {n: L.name})); say(d, T('✓ Gardé.')); });
            if (D2.cd === 'check') { let f; try { f = form(); } catch (x) { say(d, x.message, true); return; } const fc = await D().get(tool, lid), bad = K().auditForm(f, fc.features); say(d, bad.length ? T('{n} ligne(s) à corriger sur {t}.', {n: nf(bad.length), t: nf(fc.features.length)}) : T('✓ Toutes les lignes respectent le formulaire ({t}).', {t: nf(fc.features.length)}), !!bad.length); $('[data-cd-bad]').innerHTML = bad.length ? `<ul class="cd-list">${bad.slice(0, 200).map(x => `<li><button type="button" class="cd-fn" data-cd-row="${x.i}"><b>${esc(nameOf(fc.features[x.i], x.i))}</b> ${esc(x.errors.map(q => q.message).join(' '))}</button></li>`).join('')}</ul>` : ''; }
            if (D2.cdRow) editRow(tool, lid, +D2.cdRow); if (D2.cd === 'new') { const st = U().state(tool); if (st.sel.lid === lid && st.sel.ids.size === 1) editRow(tool, lid, [...st.sel.ids][0]); else say(d, T('Clique d’abord une forme sur la carte.'), true); } });
        const st = U().startMode(tool, 'q2', {clicks: true}); st.onMap = async ll => { const fc = tool.dataOf(lid); if (!fc) return; const i = hitAt(tool, fc, ll); if (i < 0) return; show(tool, lid, [i], {zoom: false}); say(d, T('Choisie : {n}', {n: nameOf(fc.features[i], i)})); };
        load(); return d;
    }
    const inputFor = (f, v) => { const nm = `name="f_${esc(f.key)}"`, lab = `${esc(f.label || f.key)}${f.required ? ` <abbr title="${esc(T('obligatoire'))}">*</abbr>` : ''}`, val = v == null ? '' : v;
        if (f.type === 'oui') return `<label class="cl-chk"><input type="checkbox" ${nm}${v === true || v === 1 || v === 'oui' ? ' checked' : ''}> ${lab}</label>`;
        if (f.type === 'liste') { const c = f.choices || []; return `<label class="cd-f">${lab}<select ${nm}><option value=""></option>${val !== '' && !c.map(String).includes(String(val)) ? `<option value="${esc(val)}" selected>${esc(val)} ⚠</option>` : ''}${c.map(x => `<option value="${esc(x)}"${String(x) === String(val) ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`; }
        if (f.type === 'long') return `<label class="cd-f">${lab}<textarea rows="3" ${nm}>${esc(val)}</textarea></label>`;
        const hint = ['nombre', 'annee', 'date'].includes(f.type) && (f.min || f.max) ? `<small>${esc(T('de {a} à {b}', {a: f.min || '…', b: /^auj/i.test(String(f.max)) ? T('aujourd’hui') : f.max || '…'}))}</small>` : '';
        return `<label class="cd-f">${lab}<input type="text" ${nm} value="${esc(val)}"${f.type === 'nombre' || f.type === 'annee' ? ' inputmode="decimal"' : ''}${f.type === 'date' ? ` placeholder="${esc(T('jj/mm/aaaa'))}"` : ''}>${hint}</label>`; };
    /** la fiche d'une forme : les champs du formulaire, contrôlés ; fresh : la forme vient d'être dessinée */
    async function editRow(tool, lid, i, {fresh = false} = {}) {
        const L0 = layerOf(tool, lid), f0 = tool.dataOf(lid)?.features[i]; if (!L0 || !f0) return null; const form = L0.form?.fields?.length ? L0.form : K().formFrom(tool.dataOf(lid).features);
        if (L0.source || D().locked(f0)) { toast(T('Cette ligne vient de l’arbre : elle se change sur sa fiche.')); return null; }
        const p0 = fresh ? {...K().blankOf(form), ...f0.properties} : f0.properties || {};
        return O().dlg(fresh ? T('📝 Nouvelle forme dans « {n} »', {n: L0.name}) : T('📝 {n}', {n: nameOf(f0, i)}), `<div class="cd-form">${form.fields.map(f => inputFor(f, Object.hasOwn(p0, f.key) ? p0[f.key] : null)).join('')}</div>`, {ok: T('Garder'), onOk: el => {
            const g = {...p0}; form.fields.forEach(f => { const x = el.querySelector(`[name="${CSS.escape('f_' + f.key)}"]`); g[f.key] = x.type === 'checkbox' ? x.checked : x.value; }); const r = K().checkForm(form, g, L0.form?.fields?.length ? null : f0.properties || {});
            el.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); if (r.errors.length) { r.errors.forEach(q => el.querySelector(`[name="${CSS.escape('f_' + q.key)}"]`).setAttribute('aria-invalid', 'true')); el.querySelector('[aria-invalid]').focus(); throw new Error(r.errors.map(q => q.message).join(' ')); }
            const s = D().draft(tool), L = s.layers.find(x => x.id === lid), fs = L?.data?.features; if (!fs) throw new Error(T('Ce calque n’existe plus.')); const at = fs[i] === f0 ? i : fs.findIndex(f => f === f0 || (f0.rid != null && f.rid === f0.rid)); if (at < 0) throw new Error(T('Cette ligne a changé entre-temps : ferme cette fenêtre et rouvre-la.')); // la table a pu bouger pendant la saisie
            D().put(s, L, fs.map((f, k) => (k === at ? {...f, properties: r.props} : f))); D().commit(tool, s, T('✓ Ligne gardée')); return true; }});
    }

    /* ═════════ 14 🧬 relations ═════════ */
    function openRel(tool) {
        const ro = ext.carteDonnees.ro(tool), rels = () => (D().live(tool).relations || []).filter(r => r && layerOf(tool, r.parent) && layerOf(tool, r.child)); let cur = rels().find(r => r.parent === tool.sel?.() || r.child === tool.sel?.())?.id || rels()[0]?.id || '', pfc = null, cfc = null, open = -1;
        if (ro && !rels().length) { toast(T('Cette carte n’a pas de relation.')); return null; }
        const L = D().layers(tool), sel = (n, lab, inner) => `<label class="cd-f">${esc(T(lab))}<select name="${n}">${inner}</select></label>`;
        const d = U().dock(tool, T('🧬 Relations une à plusieurs'), `<div data-cd-rels></div>${ro ? '' : `<details class="cd-adv" data-cd-new${rels().length ? '' : ' open'}><summary>＋ ${esc(T('Nouvelle relation'))}</summary><div class="cd-adv-b">
                <p class="cl-mini">${esc(T('Exemple : le calque « Maisons » (une ligne par maison) et le calque « Habitants » (une ligne par personne), reliés par la colonne « adresse ».'))}</p>
                ${sel('p', 'Un seul (la maison, la paroisse)', U().layerOpts(L, L[0]?.id))}${sel('pk', 'sa colonne', '')}${sel('c', 'Plusieurs (les habitants, les actes)', U().layerOpts(L, (L[1] || L[0])?.id))}${sel('ck', 'la même information, dans sa colonne', '')}
                <label class="cd-f">${esc(T('Nom de la relation'))}<input type="text" name="nm" maxlength="60" placeholder="${esc(T('ex. : Habitants de la maison'))}"></label><p class="cl-mini" data-cd-st aria-live="polite"></p><div class="clo-row">${btn('add', 'Créer la relation', {pri: true, icon: '✓'})}</div></div></details>`}${msgP}`, {wide: true, onClose: () => { U().state(tool).sel = {lid: '', ids: new Set()}; }});
        const $ = s => d.querySelector(s), rel = () => rels().find(r => r.id === cur);
        const detail = f => Object.entries(f.properties || {}).filter(([k, v]) => !k.startsWith('_') && v != null && v !== '' && typeof v !== 'object' && !/^(person_id|ids|rid)$/.test(k)).slice(0, 14).map(([k, v]) => `<span><i>${esc(k)}</i> ${esc(cell(v))}</span>`).join(' ');
        const kidsHtml = r => { const ids = K().childrenOf(r, pfc.features[open].properties, cfc); return `<ul class="cd-list cd-kids">${ids.map(i => `<li><details><summary>${esc(nameOf(cfc.features[i], i))}</summary><p class="cd-det">${detail(cfc.features[i])}</p><button type="button" class="cl-tb" data-cd-child="${i}">⤢ ${esc(T('Voir sur la carte'))}</button></details></li>`).join('') || `<li class="cl-mini">${esc(T('Aucun.'))}</li>`}</ul>`; };
        const listP = () => { const r = rel(), box = $('[data-cd-par]'); if (!r || !box) return; const q = K().relKey($('[data-cd-pf]')?.value || ''), cnt = new Map(); cfc.features.forEach(f => { const k = K().relKey(f.properties?.[r.childKey]); if (k) cnt.set(k, (cnt.get(k) || 0) + 1); });
            const I = pfc.features.map((f, i) => i).filter(i => !q || K().relKey(nameOf(pfc.features[i], i) + ' ' + (pfc.features[i].properties?.[r.parentKey] ?? '')).includes(q)); if (open >= 0 && I.includes(open)) I.unshift(...I.splice(I.indexOf(open), 1));
            box.innerHTML = I.slice(0, 200).map(i => { const f = pfc.features[i], n = cnt.get(K().relKey(f.properties?.[r.parentKey])) || 0; return `<li class="${i === open ? 'is-open' : ''}"><button type="button" class="cd-fn" data-cd-parent="${i}" aria-expanded="${i === open}">${i === open ? '▾' : '▸'} <b>${esc(nameOf(f, i))}</b> <span class="cd-n">${n}</span></button>${i === open ? kidsHtml(r) : ''}</li>`; }).join('') || `<li class="cl-mini">${esc(T('Rien ne correspond.'))}</li>`; };
        let seen = []; const sig = () => { const r = rel(); return [rels().map(x => `${x.id} ${x.name}`).join('|'), r && tool.dataOf(r.parent), r && tool.dataOf(r.child)]; };
        async function draw() {
            const R0 = rels(), box = $('[data-cd-rels]'); if (!rel()) { cur = R0[0]?.id || ''; open = -1; } const r = rel(); seen = sig(); if (!r) { box.innerHTML = ''; return; } [pfc, cfc] = [await D().get(tool, r.parent), await D().get(tool, r.child)]; if (!d.isConnected || rel()?.id !== r.id) return; seen = sig(); const s = K().relStats(r, pfc, cfc);
            box.innerHTML = `<div class="clo-row"><label class="sig-inl">${esc(T('Relation'))} <select name="rel">${R0.map(x => `<option value="${esc(x.id)}"${x.id === cur ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>${ro ? '' : `<button type="button" class="cl-ib" data-cd="del" aria-label="${esc(T('Supprimer cette relation'))}">🗑</button>`}</div>
                <p class="cl-mini">${esc(T('« {p} » → « {c} » : {n} relié(s), {o} sans correspondance.', {p: lname(tool, r.parent), c: lname(tool, r.child), n: nf(s.linked), o: nf(s.orphans)}))} ${esc(T('Clique une ligne, ou une forme sur la carte.'))}</p>
                <input type="search" data-cd-pf placeholder="${esc(T('Chercher'))}" aria-label="${esc(T('Chercher'))}"><ul class="cd-list cd-scroll" data-cd-par></ul>`; listP();
        }
        const fillK = async (l, k) => { const box = $(`[name=${k}]`); if (!box) return; const cs = colsOf(await D().get(tool, $(`[name=${l}]`).value)); box.innerHTML = cs.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join(''); };
        const same = () => { const a = $('[name=pk]'), b = $('[name=ck]'); if (!a) return; const v = [...a.options].map(o => o.value), w = [...b.options].map(o => o.value), k = v.find(x => /adresse|code|insee|paroisse|maison|lieu|commune/i.test(x) && w.includes(x)) || v.find(x => w.includes(x)); if (k) { a.value = k; b.value = k; } };
        const stats = async () => { if (!$('[name=pk]')?.value || !$('[name=ck]').value) return; const s = K().relStats({parentKey: $('[name=pk]').value, childKey: $('[name=ck]').value}, await D().get(tool, $('[name=p]').value), await D().get(tool, $('[name=c]').value)); $('[data-cd-st]').textContent = s.linked ? T('{n} ligne(s) reliée(s), {o} sans correspondance, {m} au plus pour une seule.', {n: nf(s.linked), o: nf(s.orphans), m: nf(s.max)}) : T('Ces deux colonnes n’ont aucune valeur commune.'); };
        const openP = (i, zoom = true) => { const had = $('[data-cd-par]')?.contains(document.activeElement); open = open === i ? -1 : i; listP(); show(tool, rel().parent, open >= 0 ? [open] : [], {zoom}); if (had) d.querySelector(`[data-cd-parent="${i}"]`)?.focus({preventScroll: true}); d.querySelector('.is-open button')?.scrollIntoView({block: 'nearest'}); };
        d.addEventListener('change', async e => { const n = e.target.name; if (n === 'rel') { cur = e.target.value; open = -1; draw(); } if (n === 'p' || n === 'c') { await fillK(n, n + 'k'); same(); stats(); } if (n === 'pk' || n === 'ck') stats(); });
        d.addEventListener('input', e => { if (e.target.matches('[data-cd-pf]')) listP(); });
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.cdParent) openP(+b.dataset.cdParent); if (b.dataset.cdChild) show(tool, rel().child, [+b.dataset.cdChild]);
            if (b.dataset.cd === 'add') { const r = {id: uid('r'), name: $('[name=nm]').value.trim() || `${lname(tool, $('[name=p]').value)} → ${lname(tool, $('[name=c]').value)}`, parent: $('[name=p]').value, parentKey: $('[name=pk]').value, child: $('[name=c]').value, childKey: $('[name=ck]').value}; if (!r.parentKey || !r.childKey) { say(d, T('Choisis les deux colonnes.'), true); return; } if (r.parent === r.child) { say(d, T('Choisis deux calques différents.'), true); return; } const s = D().draft(tool); s.relations = [...(s.relations || []), r].slice(-50); D().commit(tool, s, T('✓ Relation « {n} » créée', {n: r.name})); cur = r.id; open = -1; $('[data-cd-new]').open = false; say(d, ''); draw(); }
            if (b.dataset.cd === 'del') { const r = rel(), s = D().draft(tool); if (!r) return; s.relations = s.relations.filter(x => x.id !== r.id); D().commit(tool, s, T('Relation « {n} » supprimée', {n: r.name})); cur = rels()[0]?.id || ''; open = -1; draw(); } });
        const st = U().startMode(tool, 'q2', {clicks: true}); st.onMap = ll => { const r = rel(); if (!r || !pfc) return; let i = hitAt(tool, pfc, ll); if (i < 0) { const c = hitAt(tool, cfc, ll); if (c >= 0) i = K().parentsOf(r, cfc.features[c].properties, pfc)[0] ?? -1; } if (i >= 0) { if (open === i) open = -1; openP(i, false); } };
        draw(); follow.set(tool.el, {d, fn: () => { const n = sig(); if (n.some((x, i) => x !== seen[i])) { if (n[1] !== seen[1]) open = -1; draw(); } }}); if (!ro) Promise.all([fillK('p', 'pk'), fillK('c', 'ck')]).then(() => { same(); stats(); });
        return d;
    }

    ext.carteDonneesUi = {readFile, readTiff, exportFormats, openFlux, updateFlux, loadFlux, openCalc, openSql, askSql, refreshSql, openForm, editRow, openRel,
        H: {T, esc, pc, radio, adv, btn, msgP, say, busy, show, hitAt, nameOf, lopts, pickLid, save, fileName, uid, toast, nf, clone, FC, post, colsOf}};
})();
