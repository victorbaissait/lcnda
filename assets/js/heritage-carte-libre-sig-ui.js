/**
 * 🖌 Carte à dessiner — vague 3 « façon QGIS » : les fenêtres et les modes (heritage-carte-libre-sig.js fait les calculs).
 *
 *  · en tête de « ＋ Calque ▾ » et de « ＋ Ajouter des données » : ✂ Extrait d'une carte, 🏙 Une ville, ce que je veux ;
 *  · 🧰 Outils : 🔒 bloquer la vue, ✏ dessiner (points, traits, zones, aimantation), 📏 règle et surface, 🧾 table des entités,
 *    ❓ sélection par question, 🧮 compter dans les zones, 🎯 le plus proche, ⬡ zones d'influence, ◯ enveloppes et centres,
 *    🗺 caler une vieille carte, ⛰ relief ombré et courbes, 📜 cadastre, ◧ rideau avant / après, 🔖 vues enregistrées ;
 *  · ⤓ Exporter : les données en GeoJSON, KML, GPX, CSV, GeoPackage ;
 *  · le panneau du calque : les champs data-sig-k / data-sig-cmd posés par heritage-carte-libre-sig.js (panel).
 *  Tout ce qui change la carte passe par la poignée de l'outil (tool.set) : ↶ Annuler défait chaque étape ; en consultation, rien ne change.
 *  Réseau : seulement les rues / l'eau / les parcs… d'OpenStreetMap déjà proposés (lib/carte_libre.php, le cadre seul part) ; jamais en consultation.
 *  Textes : assets/i18n/src/carte-libre-sig.tsv. Styles : assets/css/carte-libre-sig.css. Essai : tests/test-carte-libre-sig.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    if (typeof document === 'undefined') return;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const C = () => ext.carteLibre, S = () => ext.carteLibreSig, O = () => ext.carteLibreOutils;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const num = (v, d = 0) => (v !== '' && v !== null && v !== undefined && Number.isFinite(+v) ? +v : d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, num(v, a)));
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").trim();
    const FC = (features, extra = {}) => ({type: 'FeatureCollection', features: features || [], ...extra});
    const uid = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!root.LCNDA_GUEST;
    const offline = tool => !!tool?.ro || kiosk();
    const layer = (type, o = {}) => ({id: uid(type[0]), type, name: '', visible: true, locked: false, opacity: 1, blend: 'normal', style: {}, ...o});
    const boxHit = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
    const okBox = b => Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[2] > b[0] && b[3] > b[1];
    const OSM_NOTE = () => `<p class="sig-net" data-sig-net>🌐 ${esc(T('Les rues, l’eau, les parcs, les voies ferrées, les bâtiments et les lieux viennent d’Internet (OpenStreetMap) : seul le cadre de la ville est envoyé, rien sur ta famille.'))} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">↗ ${esc(T('OpenStreetMap, licence ODbL'))}</a></p>`;

    /** une fenêtre (celle des outils de la carte : mêmes bords, même ↶) ; repli minimal si le module des outils manque */
    const dlg = (title, body, o) => O()?.dlg ? O().dlg(title, body, o) : null;
    const msg = (el, t, bad) => O()?.msg?.(el, t, bad);
    /** ajoute des calques (et un cadre) en une seule étape ↶, avec le bouton « ↶ Annuler » dans le message */
    function addLayers(tool, add, {bbox = null, bottom = false, label = ''} = {}) {
        const s = tool.spec(); if (bottom) s.layers.unshift(...add); else s.layers.push(...add);
        if (okBox(bbox)) s.view.bbox = bbox;
        tool.set(s); if (add[0]) tool.select(add[add.length - 1].id);
        const text = label || T('{n} calque(s) ajouté(s)', {n: add.length});
        if (A().undoToast) A().undoToast(text, {undo: () => { const c = tool.el.querySelector('[data-cl-cmd="undo"]'); if (c && !c.disabled) c.click(); }}); else toast(text);
    }

    /* ═════════════ les lieux de l'app (communes, départements, pays) : sans rien demander à Internet ═════════════ */
    const G = () => ext.diagramCartes;
    let placeIdx = null, placeP = null;
    function places() {
        if (placeIdx) return Promise.resolve(placeIdx);
        return placeP || (placeP = (async () => {
            const out = [], load = async f => { try { return await G().load(f); } catch (_) { return null; } };
            const [com, dep, monde] = await Promise.all([load('fr-communes'), load('fr-departements'), load('monde-50m')]);
            (dep?.zones || []).forEach(z => out.push({kind: 'dep', name: z.name, code: z.id, bbox: z.bbox, z, label: `${z.name} — ${T('département')} ${z.id}`}));
            (com?.zones || []).forEach(z => out.push({kind: 'com', name: z.name, code: z.id, bbox: z.bbox, z, label: `${z.name} (${z.parent || String(z.id).slice(0, 2)}) — ${T('commune')} ${z.id}`}));
            (monde?.zones || []).forEach(z => out.push({kind: 'pays', name: z.name, code: z.id, bbox: z.bbox, z, label: `${z.name} — ${T('pays')}`}));
            out.forEach(p => { p.f = fold(p.name); });
            placeIdx = out; return out;
        })().catch(e => { placeP = null; throw e; }));
    }
    /** les 30 lieux qui commencent (puis contiennent) le texte, communes d'abord si kinds le dit */
    function findPlaces(list, q, kinds = ['com', 'dep', 'pays']) {
        const f = fold(q).replace(/\s*[—(].*$/, ''); if (!f) return [];
        const ok = list.filter(p => kinds.includes(p.kind)), a = ok.filter(p => p.f.startsWith(f)), b = ok.filter(p => !p.f.startsWith(f) && p.f.includes(f));
        return [...a.sort((x, y) => x.f.length - y.f.length), ...b].slice(0, 30);
    }
    const byLabel = (list, v) => list.find(p => p.label === v) || null;
    /** la forme d'une zone de l'app (anneaux à plat [x, y, x, y…]) → géométrie GeoJSON */
    const zoneGeom = z => ({type: 'MultiPolygon', coordinates: z.polys.map(pp => pp.map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); if (o.length && (o[0][0] !== o[o.length - 1][0] || o[0][1] !== o[o.length - 1][1])) o.push(o[0].slice()); return o; }).filter(r => r.length > 3))});
    /** un champ « lieu » avec sa liste ; cb(lieu) quand on en choisit un */
    function placeField(el, input, kinds, cb) {
        const dl = el.querySelector(`#${input.getAttribute('list')}`);
        input.addEventListener('input', async () => {
            const list = await places().catch(() => []); const hit = byLabel(list, input.value);
            if (hit) { cb(hit); return; }
            dl.innerHTML = findPlaces(list, input.value, kinds).map(p => `<option value="${esc(p.label)}">`).join('');
        });
        input.addEventListener('change', async () => { const list = await places().catch(() => []); const hit = byLabel(list, input.value) || findPlaces(list, input.value, kinds)[0]; if (hit) { input.value = hit.label; cb(hit); } });
    }

    /* ═════════════ ✂ Extrait d'une carte ═════════════ */
    const NOT_BASE = new Set(['famille_adresses', 'rues_ancetres', 'clo-genea', 'clo-liste', 'communes_monde']);
    const baseSources = () => Object.values(C()?.sources || {}).filter(d => d && !d.internal && !NOT_BASE.has(d.key) && !/^osm_/.test(d.key) && d.kind !== 'points' && !d.points && !['famille', 'inline', 'demo-lieux'].includes(d.key));
    /** la petite carte d'ensemble : les départements (ou les pays) dans le cadre, un rectangle qu'on trace au doigt ou à la souris */
    async function overview(box, bbox, onRect) {
        const W = 520, H = 260, b = bbox.slice(), lat0 = (b[1] + b[3]) / 2, kx = Math.cos(lat0 * Math.PI / 180);
        const sx = W / ((b[2] - b[0]) * kx), sy = H / (b[3] - b[1]), k = Math.min(sx, sy), ox = (W - (b[2] - b[0]) * kx * k) / 2, oy = (H - (b[3] - b[1]) * k) / 2;
        const P = (x, y) => [ox + (x - b[0]) * kx * k, oy + (b[3] - y) * k], INV = (px, py) => [b[0] + (px - ox) / (kx * k), b[3] - (py - oy) / k];
        const span = Math.max(b[2] - b[0], b[3] - b[1]), file = span > 20 ? 'monde-50m' : span > 1.2 ? 'fr-departements' : 'fr-communes';
        let base = null; try { base = await G()?.load(file); } catch (_) {}
        let d = '';
        (base?.zones || []).forEach(z => { if (!boxHit(z.bbox, b)) return; z.polys.forEach(pp => { const r = pp[0]; if (!r) return; const step = Math.max(2, Math.floor(r.length / 400) * 2); let s = ''; for (let i = 0; i < r.length; i += step) { const q = P(r[i], r[i + 1]); s += (s ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); } d += s + 'Z'; }); });
        box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="sig-ov" role="img" aria-label="${esc(T('Carte d’ensemble : glisse pour tracer le cadre de l’extrait'))}"><rect width="${W}" height="${H}" class="sig-ov-bg"/><path d="${d}" class="sig-ov-z"/><rect class="sig-ov-r" data-sig-ovr x="0" y="0" width="0" height="0" hidden/></svg>`;
        const svg = box.querySelector('svg'), r = svg.querySelector('[data-sig-ovr]');
        const at = e => { const m = svg.getScreenCTM(); if (!m) return [0, 0]; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [Math.max(0, Math.min(W, p.x)), Math.max(0, Math.min(H, p.y))]; };
        const show = bb => { if (!okBox(bb)) { r.setAttribute('hidden', ''); return; } const a = P(bb[0], bb[3]), c = P(bb[2], bb[1]); r.removeAttribute('hidden'); r.setAttribute('x', a[0]); r.setAttribute('y', a[1]); r.setAttribute('width', Math.max(1, c[0] - a[0])); r.setAttribute('height', Math.max(1, c[1] - a[1])); };
        let s0 = null;
        svg.addEventListener('pointerdown', e => { s0 = at(e); try { svg.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
        svg.addEventListener('pointermove', e => { if (!s0) return; const p = at(e), a = INV(Math.min(s0[0], p[0]), Math.max(s0[1], p[1])), c = INV(Math.max(s0[0], p[0]), Math.min(s0[1], p[1])); show([a[0], a[1], c[0], c[1]]); });
        svg.addEventListener('pointerup', e => { if (!s0) return; const p = at(e), a = INV(Math.min(s0[0], p[0]), Math.max(s0[1], p[1])), c = INV(Math.max(s0[0], p[0]), Math.min(s0[1], p[1])), s1 = s0; s0 = null;
            if (Math.abs(p[0] - s1[0]) < 4 || Math.abs(p[1] - s1[1]) < 4) return; show([a[0], a[1], c[0], c[1]]); onRect([a[0], a[1], c[0], c[1]]); });
        return {show};
    }
    /** les données d'une source pour un cadre (sans toucher à la carte) */
    async function loadFor(key, bbox, params, tool) {
        const d = C().sources[key]; if (!d) throw new Error(T('Source inconnue : {k}', {k: key}));
        const spec = tool.spec(), view = {...spec.view, bbox: bbox.slice()};
        const ctx = {bbox: bbox.slice(), view, width: spec.view.width, params: clone(params || {}), options: clone(params || {}), insee: params?.insee || '', layer: {params: clone(params || {})}, spec: {...spec, view}};
        const fc = d.loadSync ? d.loadSync(ctx) : await d.load(ctx);
        return fc && Array.isArray(fc.features) ? fc : FC([]);
    }
    function openExtract(tool) {
        if (!tool) return; if (tool.ro) { toast(T('Mode consultation : rien ne peut être ajouté.')); return; }
        const list = baseSources(), spec0 = tool.spec(), V = spec0.view.bbox;
        const oldDef = C().sources.vieux_plan, oldCh = oldDef?.choices || {};
        const body = `<p class="cl-mini">${esc(T('Choisis une carte de l’app, puis le morceau à garder : trace un rectangle sur la petite carte, ou écris une commune, un département ou un pays.'))}</p>
            <div class="clo-grid">
              <label>${esc(T('Carte de départ'))}<select name="src" data-sig-xsrc>${list.map(d => `<option value="${esc(d.key)}"${d.key === 'communes-fr' ? ' selected' : ''}>${esc(T(d.label))}</option>`).join('')}</select></label>
              <label data-sig-xbg hidden>${esc(T('Carte'))}<select name="bg">${Object.entries(oldCh).map(([k, m]) => `<option value="${esc(k)}">${esc(T(m.label))}</option>`).join('')}</select></label>
              <label>${esc(T('Lieu (commune, département, pays)'))}<input type="text" name="place" list="sig-xplaces" autocomplete="off" data-sig-xplace placeholder="${esc(T('ex. : Valombre, Haute-Vienne, Italie'))}"><datalist id="sig-xplaces"></datalist></label>
            </div>
            <div class="sig-ovbox" data-sig-ov><p class="cl-mini">…</p></div>
            <div class="clo-row"><button type="button" class="cl-tb" data-sig-xview>▭ ${esc(T('Le cadre actuel de la carte'))}</button><span class="cl-mini" data-sig-xbox aria-live="polite"></span></div>
            <label class="cl-chk"><input type="checkbox" name="cut" checked> ${esc(T('Couper les formes au bord du cadre (sinon : entières)'))}</label>
            <label class="cl-chk"><input type="checkbox" name="only"> ${esc(T('Seulement l’intérieur du lieu choisi (pas tout le rectangle)'))}</label>`;
        let rect = null, place = null, ov = null;
        const D = dlg(T('✂ Extrait d’une carte'), body, {wide: true, ok: T('Ajouter l’extrait'), onOk: async el => {
            if (!okBox(rect)) throw new Error(T('Trace d’abord le cadre de l’extrait (ou choisis un lieu).'));
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()), d = C().sources[f.src]; if (!d) throw new Error(T('Choisis une carte.'));
            const name = T('Extrait : {carte} — {lieu}', {carte: T(d.label), lieu: place?.name || T('cadre tracé')});
            const fit = C().fitBox(rect, .04);
            if (d.kind === 'image') {
                const imgs = await ext.carteLibreSources?.defs?.vieux_plan?.imageLayers?.(rect, {bg: f.bg || 'etatmajor', width: tool.spec().view.width, opacity: .8}) || [];
                if (!imgs.length) throw new Error(T('Rien à cet endroit sur cette carte.'));
                imgs.forEach((L, i) => { L.id = uid('i'); L.name = i ? `${name} (${i + 1})` : name; L.meta = {extract: {from: d.key, bbox: rect}}; });
                addLayers(tool, imgs, {bbox: fit, bottom: true, label: T('Extrait ajouté : {n}', {n: name})}); return true;
            }
            msg(el, T('Lecture de la carte…'));
            const fc = await loadFor(d.key, rect, {}, tool);
            let out = S().clipRect(fc, rect, {cut: !!f.cut});
            if (f.only && place?.z) { const zg = zoneGeom(place.z); out = FC(out.features.filter(x => { const c = S().centreOf(x.geometry); return c && S().inGeom(c, zg); })); }
            if (!out.features.length) throw new Error(T('Rien à cet endroit sur cette carte.'));
            if (out.features.length > 20000) throw new Error(T('Extrait trop gros ({n} formes) : prends un cadre plus petit.', {n: out.features.length}));
            const lines = out.features.every(x => /LineString$/.test(x.geometry.type));
            const L = layer('source', {name, source: null, data: FC(out.features, {attribution: fc.attribution || d.attribution || '', licence: fc.licence || d.licence || '', url: fc.url || d.url || ''}),
                style: lines ? {role: 'line', strokeWidth: 1.2, labels: true} : {role: 'land', strokeWidth: 1, labels: out.features.length < 400}, meta: {extract: {from: d.key, bbox: rect, cut: !!f.cut}, source: {label: d.attribution || '', url: d.url || ''}}});
            addLayers(tool, [L], {bbox: fit, label: T('Extrait ajouté : {n}', {n: name})});
            return true;
        }});
        if (!D) return; const el = D.el;
        const setRect = (bb, from) => { rect = bb; el.querySelector('[data-sig-xbox]').textContent = okBox(bb) ? T('Cadre : {o}° à {e}° (est), {s}° à {n}° (nord)', {o: bb[0].toFixed(2), e: bb[2].toFixed(2), s: bb[1].toFixed(2), n: bb[3].toFixed(2)}) : ''; if (from !== 'ov') ov?.show(bb); if (from !== 'place') place = null; };
        const redrawOv = bb => overview(el.querySelector('[data-sig-ov]'), bb, b => setRect(b, 'ov')).then(o => { ov = o; if (rect) ov.show(rect); });
        redrawOv(V);
        placeField(el, el.querySelector('[data-sig-xplace]'), ['com', 'dep', 'pays'], p => { place = p; const pad = Math.max(p.bbox[2] - p.bbox[0], p.bbox[3] - p.bbox[1]) * .03, bb = [p.bbox[0] - pad, p.bbox[1] - pad, p.bbox[2] + pad, p.bbox[3] + pad]; rect = bb; setRect(bb, 'place'); place = p;
            const big = [bb[0] - (bb[2] - bb[0]) * 1.5, bb[1] - (bb[3] - bb[1]) * 1.5, bb[2] + (bb[2] - bb[0]) * 1.5, bb[3] + (bb[3] - bb[1]) * 1.5]; redrawOv(big); });
        el.querySelector('[data-sig-xview]').addEventListener('click', () => setRect(tool.spec().view.bbox.slice(), 'view'));
        el.querySelector('[data-sig-xsrc]').addEventListener('change', e => { el.querySelector('[data-sig-xbg]').hidden = C().sources[e.target.value]?.kind !== 'image'; });
        return D;
    }

    /* ═════════════ 🏙 Une ville, ce que je veux ═════════════ */
    const PLM = {75056: 'arr_paris', 69123: 'arr_lyon', 13055: 'arr_marseille'};
    const CITY_ITEMS = [ // [clé, libellé, Internet ?, coché]
        ['boundary', 'Limite de la commune', false, true], ['streets', 'Rues', true, true], ['water', 'Eau (rivières, canaux, étangs)', true, true], ['parks', 'Parcs et bois', true, true],
        ['rail', 'Voies ferrées et gares', true, false], ['buildings', 'Bâtiments', true, false], ['poi', 'Lieux de culte, cimetières, écoles', true, false],
        ['arr', 'Arrondissements', false, true], ['family', 'Lieux de ma famille dans cette ville', false, true]];
    function openCity(tool) {
        if (!tool) return; if (tool.ro) { toast(T('Mode consultation : rien ne peut être ajouté.')); return; }
        const net = !offline(tool);
        const body = `<div class="clo-grid"><label>${esc(T('Ville ou commune'))}<input type="text" name="city" list="sig-cities" autocomplete="off" data-sig-city placeholder="${esc(T('ex. : Valombre'))}"><datalist id="sig-cities"></datalist></label></div>
            <p class="cl-mini" data-sig-cityinfo aria-live="polite">${esc(T('Les noms viennent des communes livrées avec l’app : rien n’est cherché sur Internet pour les trouver.'))}</p>
            <fieldset class="clo-fs"><legend>${esc(T('Ce que je veux dessiner'))}</legend>
            ${CITY_ITEMS.map(([k, l, needNet, on]) => `<label class="cl-chk"${k === 'arr' ? ' data-sig-arr hidden' : ''}><input type="checkbox" name="w_${k}"${on && (!needNet || net) ? ' checked' : ''}${needNet && !net ? ' disabled' : ''}> ${needNet ? '🌐 ' : ''}${esc(T(l))}</label>${k === 'streets' ? `<span class="sig-sub"><label class="cl-chk"><input type="radio" name="streets" value="big"${net ? '' : ' disabled'}> ${esc(T('les grands axes seulement'))}</label><label class="cl-chk"><input type="radio" name="streets" value="all" checked${net ? '' : ' disabled'}> ${esc(T('toutes'))}</label></span>` : ''}`).join('')}
            </fieldset>
            ${net ? OSM_NOTE() : `<p class="sig-net is-off">⛔ ${esc(T('Mode consultation ou appareil invité : rien n’est demandé à Internet ; seuls la limite de la commune, les arrondissements et les lieux de la famille sont proposés.'))}</p>`}`;
        let city = null;
        const D = dlg(T('🏙 Une ville, ce que je veux'), body, {wide: true, ok: T('Dessiner la ville'), onOk: async el => {
            if (!city) throw new Error(T('Choisis d’abord la ville dans la liste.'));
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()), w = k => f['w_' + k] === 'on';
            const bb = city.bbox, cityName = city.name, add = [], N = l => `${l} — ${cityName}`;
            const osm = (src, l, style, extra = {}) => add.push(layer('source', {name: N(l), source: src, params: {bbox: bb.slice()}, locked: true, style: {labels: false, ...style}, meta: {city: {name: cityName, code: city.code}}, ...extra}));
            if (net && w('parks')) osm('osm_parks', T('Parcs et bois'), {role: 'park', strokeWidth: .4});
            if (net && w('water')) osm('osm_water', T('Eau'), {role: 'water', strokeWidth: .8, labels: true});
            if (net && w('buildings')) osm('osm_buildings', T('Bâtiments'), {role: 'land', strokeWidth: .2, fillOpacity: .45});
            if (net && w('rail')) osm('osm_rail', T('Voies ferrées et gares'), {role: 'line', strokeWidth: 1.3, dash: 'tirets', pointSize: 3.5});
            if (net && w('streets')) osm('osm_streets', f.streets === 'big' ? T('Grands axes') : T('Rues'), {role: 'line', strokeWidth: 1, labels: true}, f.streets === 'big' ? {where: [{key: 'k', op: 'eq', value: 'avenue'}]} : {});
            if (net && w('poi')) osm('osm_poi', T('Lieux de culte, cimetières, écoles'), {role: 'land', strokeWidth: .6, fillOpacity: .7, pointSize: 4, labels: true});
            if (w('arr') && PLM[city.code] && C().sources[PLM[city.code]]) add.push(layer('source', {name: N(T('Arrondissements')), source: PLM[city.code], params: {}, style: {role: 'none', strokeWidth: 1.2, dash: 'tirets', labels: true}}));
            if (w('boundary')) add.push(layer('source', {name: N(T('Limite de la commune')), source: null, locked: true, data: FC([{type: 'Feature', geometry: zoneGeom(city.z), properties: {name: cityName, code: city.code}}], {attribution: 'IGN ADMIN EXPRESS / INSEE', licence: 'Licence Ouverte Etalab 2.0', url: 'https://geoservices.ign.fr/adminexpress'}), style: {role: 'none', strokeWidth: 2.4, labels: false}, meta: {contours: {kind: 'com'}}}));
            if (w('family')) add.push(layer('points', {name: N(T('Lieux de ma famille')), source: 'clo-genea', params: {what: 'places'}, clip: {bbox: bb.slice()}, style: {mode: 'prop', size: 5}, meta: {origin: 'genea'}}));
            if (!add.length) throw new Error(T('Coche au moins une chose à dessiner.'));
            addLayers(tool, add, {bbox: C().fitBox(bb, .06), label: T('{ville} : {n} calque(s) ajouté(s)', {ville: cityName, n: add.length})});
            return true;
        }});
        if (!D) return; const el = D.el, inp = el.querySelector('[data-sig-city]');
        placeField(el, inp, ['com'], p => { city = p; el.querySelector('[data-sig-arr]').hidden = !PLM[p.code];
            el.querySelector('[data-sig-cityinfo]').textContent = T('{ville} ({dep}) : le cadre de la commune servira pour les rues et le reste.', {ville: p.name, dep: p.z?.parent || String(p.code).slice(0, 2)}); });
        places().catch(() => { el.querySelector('[data-sig-cityinfo]').textContent = T('Les communes ne sont pas chargées.'); });
        return D;
    }

    /* ═════════════ 🗺 Contours : des communes (départements, pays) choisies, ou toutes celles du cadre ═════════════ */
    const CONTOUR_KINDS = {com: ['fr-communes', 'Communes'], dep: ['fr-departements', 'Départements'], pays: ['monde-50m', 'Pays']};
    const CONTOUR_MAX = 6000;
    const contourLayers = tool => tool.spec().layers.filter(L => L.type === 'source' && !L.source && L.meta?.contours && Array.isArray(L.data?.features));
    function openContours(tool) {
        if (!tool) return; if (tool.ro) { toast(T('Mode consultation : rien ne peut être ajouté.')); return; }
        const targets = contourLayers(tool);
        const body = `<p class="cl-mini">${esc(T('Ajoute les contours que tu veux : quelques communes choisies une par une, ou toutes celles qu’on voit dans le cadre de la carte. Les formes viennent de l’app : rien n’est demandé à Internet.'))}</p>
            <div class="clo-grid">
              <label>${esc(T('Sorte de contours'))}<select name="kind" data-sig-ckind>${Object.entries(CONTOUR_KINDS).map(([k, [, l]]) => `<option value="${k}">${esc(T(l))}</option>`).join('')}</select></label>
              <label>${esc(T('Mettre dans'))}<select name="target">${`<option value="">${esc(T('un nouveau calque'))}</option>`}${targets.map(L => `<option value="${esc(L.id)}">${esc(L.name)}</option>`).join('')}</select></label>
            </div>
            <fieldset class="clo-fs"><legend>${esc(T('Lesquels ?'))}</legend>
              <label class="cl-chk"><input type="radio" name="how" value="pick" checked> ${esc(T('Ceux que je choisis'))}</label>
              <label class="cl-chk"><input type="radio" name="how" value="around"> ${esc(T('Autour d’une ville de départ'))}</label>
              <label class="cl-chk"><input type="radio" name="how" value="view"> ${esc(T('Tous ceux qu’on voit dans le cadre de la carte'))}</label>
            </fieldset>
            <div data-sig-caround hidden>
              <div class="clo-row"><input type="text" list="sig-caplaces" autocomplete="off" data-sig-cstart aria-label="${esc(T('Ville de départ'))}" placeholder="${esc(T('Ville de départ, ex. : Valombre'))}"><datalist id="sig-caplaces"></datalist></div>
              <div class="clo-grid">
                <label>${esc(T('Jusqu’où'))}<select name="around" data-sig-cmode>
                  <option value="ring1">${esc(T('ses voisines (qui la touchent)'))}</option>
                  <option value="ring2">${esc(T('ses voisines et les voisines des voisines'))}</option>
                  <option value="ring3">${esc(T('trois rangs de voisines'))}</option>
                  <option value="km" selected>${esc(T('dans un rayon de… km'))}</option>
                </select></label>
                <label data-sig-ckmwrap>${esc(T('Rayon (km)'))}<input type="number" name="km" min="1" max="300" step="1" value="10" data-sig-ckm></label>
              </div>
              <p class="cl-mini" data-sig-carinfo aria-live="polite">${esc(T('Choisis la ville de départ dans la liste.'))}</p>
            </div>
            <div data-sig-cpick>
              <div class="clo-row"><input type="text" list="sig-cplaces" autocomplete="off" data-sig-cplace aria-label="${esc(T('Nom'))}" placeholder="${esc(T('ex. : Valombre'))}"><datalist id="sig-cplaces"></datalist></div>
              <p class="cl-mini" data-sig-clist aria-live="polite">${esc(T('Rien de choisi pour l’instant.'))}</p>
            </div>
            <p class="cl-mini" data-sig-cview hidden aria-live="polite"></p>
            <label class="cl-chk"><input type="checkbox" name="labels" checked> ${esc(T('Écrire les noms'))}</label>`;
        const picked = new Map();
        const kindOf = el => el.querySelector('[data-sig-ckind]').value;
        let start = null;
        const ctr = z => [(z.bbox[0] + z.bbox[2]) / 2, (z.bbox[1] + z.bbox[3]) / 2];
        const kmBetween = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b[1] - a[1]) * r, dg = (b[0] - a[0]) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
        const ptsOf = z => { const o = new Set(); for (const pp of z.polys || []) for (const r of pp) for (let i = 0; i < r.length; i += 2) o.add(r[i].toFixed(4) + ',' + r[i + 1].toFixed(4)); return o; };
        /** autour de la ville de départ : un rayon (de centre à centre) ou des rangs de voisines (un point de bord en commun) */
        const around = async (kind, sel, km) => {
            if (!start) return [];
            const base = await G()?.load(CONTOUR_KINDS[kind][0]).catch(() => null), all = (base?.zones || []).filter(z => okBox(z.bbox));
            const z0 = all.find(z => String(z.id) === String(start.code)) || start.z; if (!z0?.bbox) return [];
            if (sel === 'km') { const c0 = ctr(z0), k = Math.max(1, Math.min(300, Number(km) || 10)); return all.filter(z => z === z0 || kmBetween(c0, ctr(z)) <= k); }
            const rings = Number(String(sel).slice(4)) || 1, got = new Map([[String(z0.id), z0]]); let front = [z0];
            for (let i = 0; i < rings && front.length; i++) {
                const pts = new Set(); front.forEach(z => ptsOf(z).forEach(x => pts.add(x)));
                const bb = front.reduce((b, z) => [Math.min(b[0], z.bbox[0]), Math.min(b[1], z.bbox[1]), Math.max(b[2], z.bbox[2]), Math.max(b[3], z.bbox[3])], [Infinity, Infinity, -Infinity, -Infinity]);
                const pad = [bb[0] - 1e-3, bb[1] - 1e-3, bb[2] + 1e-3, bb[3] + 1e-3], next = [];
                for (const z of all) { if (got.has(String(z.id)) || !boxHit(z.bbox, pad)) continue; for (const x of ptsOf(z)) if (pts.has(x)) { got.set(String(z.id), z); next.push(z); break; } }
                front = next;
            }
            return [...got.values()];
        };
        const inView = async kind => { const V = tool.spec().view.bbox, base = await G()?.load(CONTOUR_KINDS[kind][0]).catch(() => null); return (base?.zones || []).filter(z => okBox(z.bbox) && boxHit(z.bbox, V)); };
        const D = dlg(T('🗺 Contours de communes'), body, {wide: true, ok: T('Ajouter les contours'), onOk: async el => {
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()), kind = f.kind;
            if (f.how === 'around' && !start) throw new Error(T('Choisis d’abord la ville de départ dans la liste.'));
            let zones = f.how === 'view' ? await inView(kind) : f.how === 'around' ? await around(kind, f.around, f.km) : [...picked.values()].map(p => p.z);
            if (!zones.length) throw new Error(f.how === 'view' ? T('Aucun contour dans le cadre de la carte.') : T('Choisis au moins un lieu dans la liste.'));
            if (zones.length > CONTOUR_MAX) throw new Error(T('{n} contours dans le cadre : c’est trop. Rapproche-toi (zoom) ou choisis une autre sorte.', {n: zones.length}));
            const src = kind === 'pays' ? {attribution: 'Natural Earth', licence: 'domaine public', url: 'https://www.naturalearthdata.com/about/terms-of-use/'} : {attribution: 'IGN ADMIN EXPRESS / INSEE', licence: 'Licence Ouverte Etalab 2.0', url: 'https://geoservices.ign.fr/adminexpress'};
            const feats = zones.map(z => ({type: 'Feature', geometry: zoneGeom(z), properties: {name: z.name, code: z.id}})).filter(x => x.geometry.coordinates.length);
            const s = tool.spec(), tgt = f.target ? s.layers.find(L => L.id === f.target) : null;
            if (tgt) {
                const have = new Set(tgt.data.features.map(x => String(x.properties?.code ?? ''))), more = feats.filter(x => !have.has(String(x.properties.code)));
                if (!more.length) throw new Error(T('Ces contours sont déjà dans ce calque.'));
                tgt.data.features.push(...more); tool.set(s); tool.select(tgt.id);
                const text = T('{n} contour(s) ajouté(s) à « {c} »', {n: more.length, c: tgt.name});
                if (A().undoToast) A().undoToast(text, {undo: () => { const c = tool.el.querySelector('[data-cl-cmd="undo"]'); if (c && !c.disabled) c.click(); }}); else toast(text);
                return true;
            }
            const name = f.how === 'view' ? T('{sorte} du cadre', {sorte: T(CONTOUR_KINDS[kind][1])}) : f.how === 'around' ? T('{sorte} autour de {ville} ({n})', {sorte: T(CONTOUR_KINDS[kind][1]), ville: start.name, n: feats.length}) : (feats.length === 1 ? T('Contour : {n}', {n: feats[0].properties.name}) : T('{sorte} choisies ({n})', {sorte: T(CONTOUR_KINDS[kind][1]), n: feats.length}));
            const L = layer('source', {name, source: null, locked: true, data: FC(feats, src), style: {role: 'none', strokeWidth: kind === 'com' ? 1.2 : 1.8, labels: !!f.labels && feats.length <= 400}, meta: {contours: {kind}}});
            const bb = feats.reduce((b, x) => { const z = zones.find(q => q.id === x.properties.code); return z?.bbox ? [Math.min(b[0], z.bbox[0]), Math.min(b[1], z.bbox[1]), Math.max(b[2], z.bbox[2]), Math.max(b[3], z.bbox[3])] : b; }, [Infinity, Infinity, -Infinity, -Infinity]);
            const V = s.view.bbox, inside = okBox(bb) && bb[0] >= V[0] && bb[1] >= V[1] && bb[2] <= V[2] && bb[3] <= V[3];
            addLayers(tool, [L], {bbox: f.how !== 'view' && !inside && okBox(bb) ? C().fitBox([Math.min(bb[0], V[0]), Math.min(bb[1], V[1]), Math.max(bb[2], V[2]), Math.max(bb[3], V[3])], .04) : null, label: T('{n} contour(s) ajouté(s)', {n: feats.length})});
            return true;
        }});
        if (!D) return; const el = D.el, inp = el.querySelector('[data-sig-cplace]'), listEl = el.querySelector('[data-sig-clist]'), viewEl = el.querySelector('[data-sig-cview]');
        const showList = () => {
            if (!picked.size) { listEl.textContent = T('Rien de choisi pour l’instant.'); return; }
            listEl.innerHTML = [...picked.values()].map(p => `<button type="button" class="cl-tb" data-sig-cdel="${esc(p.kind + ':' + p.code)}" title="${esc(T('Retirer'))}">${esc(p.name)} ✕</button>`).join(' ');
        };
        listEl.addEventListener('click', e => { const b = e.target.closest('[data-sig-cdel]'); if (b) { picked.delete(b.dataset.sigCdel); showList(); } });
        const sync = async () => {
            const how = el.querySelector('input[name="how"]:checked').value;
            el.querySelector('[data-sig-cpick]').hidden = how !== 'pick'; viewEl.hidden = how !== 'view'; el.querySelector('[data-sig-caround]').hidden = how !== 'around';
            el.querySelector('[data-sig-ckmwrap]').hidden = el.querySelector('[data-sig-cmode]').value !== 'km';
            if (how === 'around') { const info = el.querySelector('[data-sig-carinfo]'); if (!start) info.textContent = T('Choisis la ville de départ dans la liste.'); else { info.textContent = '…'; const n = (await around(kindOf(el), el.querySelector('[data-sig-cmode]').value, el.querySelector('[data-sig-ckm]').value)).length; info.textContent = n > CONTOUR_MAX ? T('{n} contours autour de {ville} : c’est trop. Prends un rayon plus petit.', {n, ville: start.name}) : T('{n} contour(s) autour de {ville}, elle comprise.', {n, ville: start.name}); } }
            if (how === 'view') { viewEl.textContent = '…'; const n = (await inView(kindOf(el))).length; viewEl.textContent = n > CONTOUR_MAX ? T('{n} contours dans le cadre : c’est trop. Rapproche-toi (zoom) ou choisis une autre sorte.', {n}) : T('{n} contour(s) dans le cadre actuel de la carte.', {n}); }
        };
        el.querySelectorAll('input[name="how"]').forEach(r => r.addEventListener('change', sync));
        el.querySelector('[data-sig-ckind]').addEventListener('change', () => { picked.clear(); showList(); inp.value = ''; if (start && start.kind !== kindOf(el)) { start = null; el.querySelector('[data-sig-cstart]').value = ''; } sync(); });
        el.querySelector('[data-sig-cmode]').addEventListener('change', sync);
        el.querySelector('[data-sig-ckm]').addEventListener('change', sync);
        placeField(el, el.querySelector('[data-sig-cstart]'), ['com', 'dep', 'pays'], p => { start = p; if (p.kind !== kindOf(el)) el.querySelector('[data-sig-ckind]').value = p.kind; sync(); });
        placeField(el, inp, ['com', 'dep', 'pays'], p => {
            if (p.kind !== kindOf(el)) { el.querySelector('[data-sig-ckind]').value = p.kind; if (picked.size && [...picked.values()][0].kind !== p.kind) picked.clear(); }
            picked.set(p.kind + ':' + p.code, p); inp.value = ''; showList();
        });
        // les communes déjà dans un calque « Contours » choisi : la sorte suit ce calque
        el.querySelector('select[name="target"]').addEventListener('change', e => { const L = targets.find(x => x.id === e.target.value); if (L?.meta?.contours?.kind) { el.querySelector('[data-sig-ckind]').value = L.meta.contours.kind; sync(); } });
        places().catch(() => { listEl.textContent = T('Les communes ne sont pas chargées.'); });
        return D;
    }

    /* ═════════════ l'outil ouvert : son état, la carte, le panneau d'outil (dock) ═════════════ */
    const cur = () => C()?.current?.() || null;
    const ST = new WeakMap(); // tool.el → {mode, dock, sel: {lid, ids:Set}, curtain, …}
    const stOf = tool => { let s = ST.get(tool.el); if (!s) { s = {mode: null, sel: {lid: '', ids: new Set()}}; ST.set(tool.el, s); } return s; };
    const svgOf = tool => tool.el.querySelector('[data-cl-map] svg');
    const prOf = tool => { const s = tool.spec(); return C().project(s.view.bbox, s.view.width, s.view.height, s.view.projection); };
    const svgPt = (tool, e) => { const svg = svgOf(tool), m = svg?.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; };
    const layerName = L => L?.name || T('Calque');
    const dataLayers = (tool, test = () => true) => tool.spec().layers.filter(L => ['source', 'points', 'heat', 'hex'].includes(L.type) && test(L));
    /** les données d'un calque, chargées s'il le faut (copie) */
    async function fcOf(tool, lid) { let fc = tool.dataOf(lid); if (!fc) fc = await tool.load(lid).catch(() => null); return fc && Array.isArray(fc.features) ? fc : FC([]); }
    const geomKinds = fc => ({pts: fc.features.some(f => /Point$/.test(f.geometry?.type || '')), lines: fc.features.some(f => /LineString$/.test(f.geometry?.type || '')), polys: fc.features.some(f => /Polygon$/.test(f.geometry?.type || ''))});
    const layerOpts = (list, cur0) => list.map(L => `<option value="${esc(L.id)}"${L.id === cur0 ? ' selected' : ''}>${esc(layerName(L))}</option>`).join('');
    /** le panneau d'un mode, sous la carte, à côté ou en tiroir (pas une fenêtre : la carte reste cliquable) */
    function dock(tool, title, html, {onClose = null, wide = false} = {}) {
        const st = stOf(tool); closeDock(tool, true);
        const d = document.createElement('section'); d.className = `sig-dock${wide ? ' is-wide' : ''}`; d.setAttribute('aria-label', title);
        d.innerHTML = `<button type="button" class="sig-grip" data-sig-grip aria-expanded="true" aria-label="${esc(T('Replier le panneau'))}" title="${esc(T('Cliquer pour replier ou ouvrir ; glisser (ou ↑ ↓) pour changer la hauteur'))}"><span aria-hidden="true"></span></button>
            <header class="sig-dock-h"><h4>${esc(title)}</h4>${placeHtml(placePref())}<button type="button" class="cl-tb cl-x" data-sig-close aria-label="${esc(T('Fermer'))}">×</button></header><div class="sig-dock-b">${html}</div>`;
        const host = tool.el.querySelector('main.cl-canvas') || tool.el; host.appendChild(d);
        d.querySelector('[data-sig-close]').addEventListener('click', () => closeDock(tool));
        d.querySelector('[data-sig-place]').addEventListener('change', e => { placeSave(e.target.value); layoutDock(tool); });
        gripOn(tool, d);
        st.dock = d; st.onClose = onClose; layoutDock(tool); watchLayout(tool); return d;
    }
    function closeDock(tool, silent = false) { const st = stOf(tool); const fn = st.onClose; st.onClose = null; st.dock?.remove(); st.dock = null; st.mode = null; st.clicks = false; tool.el.classList.remove('sig-picking'); layoutDock(tool); if (fn) fn(); if (!silent) redrawOver(tool); }
    /* la place du panneau (« Place : ▾ », retenue) : à côté de la carte, en dessous, en tiroir par-dessus le bas de la carte ;
       « Automatique » = à côté sur un grand écran, en tiroir sur un téléphone ou quand la carte n’a pas la place */
    const PLACE_KEY = 'genealogie-carte-libre-dock-place', PLACES = ['auto', 'cote', 'dessous', 'tiroir'], SIDE_W = 340;
    const placePref = () => { try { const v = localStorage.getItem(PLACE_KEY); return PLACES.includes(v) ? v : 'auto'; } catch (_) { return 'auto'; } };
    const placeSave = v => { try { if (PLACES.includes(v)) localStorage.setItem(PLACE_KEY, v); } catch (_) {} };
    const placeHtml = cur0 => `<label class="sig-place">${esc(T('Place :'))} <select data-sig-place>${[['auto', 'Automatique'], ['cote', 'À côté de la carte'], ['dessous', 'En dessous'], ['tiroir', 'Tiroir']].map(([v, l]) => `<option value="${v}"${v === cur0 ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
    function placeOf(tool) {
        const p = placePref(); if (p !== 'auto') return p;
        const cv = tool.el.querySelector('main.cl-canvas'), w = cv ? cv.clientWidth : root.innerWidth;
        return root.innerWidth <= 760 || w < SIDE_W + 340 ? 'tiroir' : 'cote';
    }
    const scroller = tool => { const cv = tool.el.querySelector('main.cl-canvas'); return cv && /auto|scroll/.test(getComputedStyle(cv).overflowY) ? cv : (tool.el.querySelector('.cl-body') || cv); };
    /** pose le panneau à sa place ; à côté, la carte se réduit pour tenir en hauteur (le SVG suit sa boîte : les clics restent justes) */
    function layoutDock(tool) {
        const st = stOf(tool), d = st.dock, el = tool.el, stick = el.querySelector('.cl-stick');
        const pl = d && d.isConnected ? placeOf(tool) : '';
        ['cote', 'dessous', 'tiroir'].forEach(k => el.classList.toggle('sig-place-' + k, k === pl));
        if (stick) stick.style.maxWidth = '';
        el.style.removeProperty('--sig-pad');
        if (!pl) return;
        d.dataset.place = pl;
        if (pl === 'cote') {
            const sc = scroller(tool), cs = sc ? getComputedStyle(sc) : null, avail = sc ? sc.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) : root.innerHeight - 80;
            d.style.setProperty('--sig-avail', Math.max(240, Math.floor(avail)) + 'px');
            const s = tool.spec(), map = el.querySelector('[data-cl-map]');
            if (stick && map && s?.view?.width && s?.view?.height) { const extra = Math.max(0, stick.offsetHeight - map.offsetHeight); stick.style.maxWidth = Math.max(260, Math.floor((avail - extra - 8) * s.view.width / s.view.height)) + 'px'; }
        }
        if (pl === 'tiroir') {
            const r = (el.querySelector('main.cl-canvas') || el).getBoundingClientRect();
            d.style.setProperty('--sig-dl', Math.max(0, Math.round(r.left)) + 'px'); d.style.setProperty('--sig-dw', Math.round(Math.min(r.width, root.innerWidth - Math.max(0, r.left))) + 'px');
            if (st.drawerH) d.style.setProperty('--sig-dh', st.drawerH + 'px'); else d.style.removeProperty('--sig-dh');
            el.style.setProperty('--sig-pad', d.offsetHeight + 'px');
        }
    }
    /** suit les changements de taille de la fenêtre (une seule fois par outil) */
    function watchLayout(tool) {
        const st = stOf(tool); if (st.resizeObs || typeof ResizeObserver === 'undefined') return;
        let raf = 0; st.resizeObs = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (stOf(tool).dock) layoutDock(tool); }); });
        st.resizeObs.observe(tool.el); const cv = tool.el.querySelector('main.cl-canvas'); if (cv) st.resizeObs.observe(cv);
    }
    /** la poignée du tiroir : un clic (ou Entrée) replie / ouvre, un glisser (ou ↑ ↓) change la hauteur */
    function gripOn(tool, d) {
        const g = d.querySelector('[data-sig-grip]'), st = stOf(tool); let y0 = 0, h0 = 0, moved = false, down = false;
        const setH = h => { st.drawerH = Math.round(clamp(h, 90, root.innerHeight - 70)); d.classList.remove('is-folded'); g.setAttribute('aria-expanded', 'true'); g.setAttribute('aria-label', T('Replier le panneau')); layoutDock(tool); };
        const toggle = () => { const f = d.classList.toggle('is-folded'); g.setAttribute('aria-expanded', String(!f)); g.setAttribute('aria-label', T(f ? 'Ouvrir le panneau' : 'Replier le panneau')); layoutDock(tool); };
        g.addEventListener('pointerdown', e => { if (e.button !== 0) return; down = true; moved = false; y0 = e.clientY; h0 = d.offsetHeight; try { g.setPointerCapture(e.pointerId); } catch (_) {} });
        g.addEventListener('pointermove', e => { if (!down) return; const dy = y0 - e.clientY; if (!moved && Math.abs(dy) < 5) return; moved = true; setH(h0 + dy); });
        g.addEventListener('pointerup', () => { down = false; });
        g.addEventListener('pointercancel', () => { down = false; moved = false; });
        g.addEventListener('click', e => { e.preventDefault(); if (moved) { moved = false; return; } toggle(); });
        g.addEventListener('keydown', e => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); setH((d.classList.contains('is-folded') ? 90 : d.offsetHeight) + (e.key === 'ArrowUp' ? 40 : -40)); });
    }
    /** le calque d'aide par-dessus la carte (dessin en cours, règle, sélection, poignée du rideau) : refait après chaque dessin du moteur */
    function redrawOver(tool) {
        const svg = svgOf(tool); if (!svg) return; svg.querySelector('g.sig-over')?.remove();
        const st = stOf(tool), s = tool.spec(), pr = prOf(tool), NS = 'http://www.w3.org/2000/svg';
        let h = '';
        const P = c => pr.p(c[0], c[1]), pts = l => l.map(c => P(c).map(v => v.toFixed(1)).join(',')).join(' ');
        // la sélection (table ↔ carte)
        if (st.sel.lid && st.sel.ids.size) { const fc = tool.dataOf(st.sel.lid);
            (fc?.features || []).forEach((f, i) => { if (!st.sel.ids.has(i)) return; const g = f.geometry; if (!g) return;
                if (/Point$/.test(g.type)) (g.type === 'Point' ? [g.coordinates] : g.coordinates).forEach(c => { const q = P(c); h += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="8" class="sig-hl"/>`; });
                else (g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : g.type === 'LineString' ? [g.coordinates] : g.coordinates).forEach(r => { h += `<polyline points="${pts(r)}" class="sig-hl"/>`; }); }); }
        // dessin ou règle en cours
        if (st.mode && st.pts?.length) { const closed = st.mode === 'draw' ? st.geom === 'zone' : !!st.closed;
            h += closed && st.pts.length > 2 ? `<polygon points="${pts(st.pts)}" class="sig-tmp is-zone"/>` : `<polyline points="${pts(st.pts)}" class="sig-tmp"/>`;
            st.pts.forEach(c => { const q = P(c); h += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="4" class="sig-vx"/>`; }); }
        if (st.mode === 'georef' && st.pairs) st.pairs.forEach((q, i) => { if (!Number.isFinite(q.lon)) return; const c = P([q.lon, q.lat]); h += `<g class="sig-gcp"><circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="6"/><text x="${(c[0] + 8).toFixed(1)}" y="${(c[1] - 6).toFixed(1)}">${i + 1}</text></g>`; });
        // le rideau : le calque « après » coupé à droite de la poignée
        if (st.curtain && s.layers.some(L => L.id === st.curtain.lid)) {
            const W = s.view.width, H = s.view.height, x = clamp(st.curtain.x, 0, 1) * W, g = svg.querySelector(`[data-cl-layer="${CSS.escape(st.curtain.lid)}"]`);
            if (g) { let defs = svg.querySelector('defs.sig-defs'); if (!defs) { defs = document.createElementNS(NS, 'defs'); defs.setAttribute('class', 'sig-defs'); svg.prepend(defs); }
                defs.innerHTML = `<clipPath id="sig-curtain-${esc(tool.id?.() || 'n')}" clipPathUnits="userSpaceOnUse"><rect x="${x.toFixed(1)}" y="-10" width="${(W - x + 10).toFixed(1)}" height="${H + 20}"/></clipPath>`;
                g.setAttribute('clip-path', `url(#sig-curtain-${esc(tool.id?.() || 'n')})`); }
            h += `<g class="sig-curtain" data-sig-curtain><line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${H}"/><rect x="${(x - 14).toFixed(1)}" y="${(H / 2 - 22).toFixed(1)}" width="28" height="44"/><text x="${x.toFixed(1)}" y="${(H / 2 + 6).toFixed(1)}" text-anchor="middle">⇔</text></g>`;
        }
        if (!h) return;
        const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'sig-over'); g.innerHTML = h; svg.appendChild(g);
    }
    /** aimantation : le sommet le plus proche (à 12 px) des calques visibles */
    function snapTo(tool, xy) {
        const s = tool.spec(), pr = prOf(tool); let best = null, bd = 12;
        for (const L of s.layers) { if (L.visible === false || !['source', 'points'].includes(L.type)) continue; const fc = tool.dataOf(L.id); if (!fc) continue;
            for (const f of fc.features) { const w = c => { if (typeof c?.[0] === 'number') { const q = pr.p(c[0], c[1]), d = Math.hypot(q[0] - xy[0], q[1] - xy[1]); if (d < bd) { bd = d; best = [c[0], c[1]]; } } else if (Array.isArray(c)) c.forEach(w); }; if (f.geometry?.coordinates) w(f.geometry.coordinates); } }
        const st = stOf(tool); (st.pts || []).forEach(c => { const q = pr.p(c[0], c[1]), d = Math.hypot(q[0] - xy[0], q[1] - xy[1]); if (d < bd) { bd = d; best = c.slice(); } });
        return best;
    }
    /** un clic sur la carte pendant un mode : le moteur ne déplace pas la carte */
    function mapClicks(tool) {
        if (tool.el.dataset.sigClicks) return; tool.el.dataset.sigClicks = '1';
        tool.el.addEventListener('pointerdown', e => {
            const st = stOf(tool); if (!st.mode || !e.target.closest('[data-cl-map]') || e.button !== 0) return;
            const xy = svgPt(tool, e); if (!xy) return;
            if (st.curtain && e.target.closest('[data-sig-curtain]')) { e.stopPropagation(); e.preventDefault(); st.dragCurtain = true; try { e.target.setPointerCapture?.(e.pointerId); } catch (_) {} return; }
            if (st.mode === 'pick') { st.down = [e.clientX, e.clientY, xy]; return; } // la table : un clic choisit, un glisser déplace la carte
            if (!['draw', 'measure', 'georef'].includes(st.mode) && !(st.mode === 'q2' && st.clicks)) return; // st.clicks : les modes des autres outils (heritage-carte-libre-qgis2-ui.js)
            e.stopPropagation(); e.preventDefault();
            let ll = prOf(tool).inv(xy[0], xy[1]); if (st.snap) { const sn = snapTo(tool, xy); if (sn) ll = sn; }
            st.onMap?.(ll.map(v => Math.round(v * 1e7) / 1e7), e);
        }, true);
        tool.el.addEventListener('pointermove', e => { const st = stOf(tool); if (!st.dragCurtain) return; const xy = svgPt(tool, e); if (!xy) return; st.curtain.x = clamp(xy[0] / tool.spec().view.width, 0, 1); redrawOver(tool); }, true);
        tool.el.addEventListener('pointerup', e => { const st = stOf(tool); st.dragCurtain = false; const dn = st.down; st.down = null;
            if (st.mode === 'pick' && dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 5) st.onMap?.(prOf(tool).inv(dn[2][0], dn[2][1])); }, true);
        tool.el.addEventListener('dblclick', e => { const st = stOf(tool); if (st.mode === 'draw' && e.target.closest('[data-cl-map]')) { e.stopPropagation(); e.preventDefault(); st.finish?.(); } }, true);
        tool.el.addEventListener('keydown', e => { const st = stOf(tool); if (!st.mode) return; if (e.key === 'Escape' && st.pts?.length) { e.stopPropagation(); e.preventDefault(); st.pts = []; st.update?.(); redrawOver(tool); } if (e.key === 'Enter' && st.mode === 'draw' && st.pts?.length) { e.preventDefault(); st.finish?.(); } }, true);
    }
    const startMode = (tool, mode, extra = {}) => { const st = stOf(tool); Object.assign(st, {mode, pts: [], onMap: null, finish: null, update: null, snap: false, closed: false, clicks: false}, extra); tool.el.classList.add('sig-picking'); mapClicks(tool); redrawOver(tool); return st; };

    /* ═════════════ ✏ dessiner à la main : points, traits, zones, avec leurs champs ; aimantation ═════════════ */
    const DRAWN = 'sig-dessins';
    function openDraw(tool) {
        if (tool.ro) { toast(T('Mode consultation : rien ne peut être ajouté.')); return; }
        const d = dock(tool, T('✏ Dessiner à la main'), `<div class="clo-row" role="group" aria-label="${esc(T('Que dessiner'))}">
                <button type="button" class="cl-tb" data-sig-geom="point" aria-pressed="true">• ${esc(T('Point'))}</button><button type="button" class="cl-tb" data-sig-geom="trait" aria-pressed="false">〰 ${esc(T('Trait'))}</button><button type="button" class="cl-tb" data-sig-geom="zone" aria-pressed="false">▱ ${esc(T('Zone'))}</button>
                <label class="cl-chk"><input type="checkbox" data-sig-snap checked> 🧲 ${esc(T('Aimanter aux sommets'))}</label></div>
            <div class="clo-grid"><label>${esc(T('Nom'))}<input type="text" data-sig-dname maxlength="120" placeholder="${esc(T('ex. : Moulin des MAZAUD'))}"></label>
                <label>${esc(T('Autres champs (un par ligne : champ = valeur)'))}<textarea rows="2" data-sig-dfields placeholder="${esc(T('ex. : année = 1820'))}"></textarea></label></div>
            <div class="clo-row"><span class="cl-mini" data-sig-dinfo aria-live="polite"></span><span class="cl-sp"></span><button type="button" class="cl-tb" data-sig-dundo>⌫ ${esc(T('Dernier sommet'))}</button><button type="button" class="cl-tb cl-pri" data-sig-dok>✓ ${esc(T('Terminer la forme'))}</button></div>
            <p class="cl-mini">${esc(T('Clique sur la carte pour poser les sommets ; double-clic ou Entrée pour finir, Échap pour recommencer. Chaque forme va dans le calque « Mes dessins » ; ↶ Annuler la retire.'))}</p>`);
        const st = startMode(tool, 'draw', {geom: 'point', snap: true});
        const info = d.querySelector('[data-sig-dinfo]');
        st.update = () => { info.textContent = st.pts.length ? (st.geom === 'zone' && st.pts.length > 2 ? T('{n} sommets · {a}', {n: st.pts.length, a: S().fmtArea(S().geomAreaKm2({type: 'Polygon', coordinates: [[...st.pts, st.pts[0]]]}))}) : T('{n} sommets · {l}', {n: st.pts.length, l: S().fmtLen(S().lineKm(st.pts))})) : ''; };
        const props = () => { const p = {}; const nm = d.querySelector('[data-sig-dname]').value.trim(); if (nm) p.name = nm;
            d.querySelector('[data-sig-dfields]').value.split('\n').forEach(l => { const m = l.match(/^\s*([^=]{1,40}?)\s*=\s*(.*?)\s*$/); if (!m) return; const k = m[1].trim(); if (!k || /^(__proto__|constructor|prototype)$/.test(k)) return; const v = m[2]; p[k] = v !== '' && Number.isFinite(+v) ? +v : v; }); return p; };
        st.finish = () => {
            const need = st.geom === 'point' ? 1 : st.geom === 'trait' ? 2 : 3; if (st.pts.length < need) { info.textContent = T('Pose encore des sommets ({n} au moins).', {n: need}); return; }
            const g = st.geom === 'point' ? {type: 'Point', coordinates: st.pts[0]} : st.geom === 'trait' ? {type: 'LineString', coordinates: st.pts.slice()} : {type: 'Polygon', coordinates: [[...st.pts, st.pts[0]]]};
            const s = tool.spec(); let L = s.layers.find(x => x.meta?.drawn && x.id === tool.sel?.()) || s.layers.find(x => x.meta?.drawn); // le calque de dessin choisi d'abord (🖍 tracé d'une couleur à retoucher)
            if (!L) { L = layer('source', {id: uid(DRAWN), name: T('Mes dessins'), source: null, data: FC([]), style: {role: 'land', strokeWidth: 2, pointSize: 5, labels: true}, meta: {drawn: true}}); s.layers.push(L); }
            L.data = FC([...(L.data?.features || []), {type: 'Feature', geometry: g, properties: props()}]);
            st.pts = []; tool.set(s); info.textContent = T('✓ Forme ajoutée à « Mes dessins » (↶ pour la retirer).'); redrawOver(tool); ext.carteDonnees?.afterDraw?.(tool, L.id); // 📝 son formulaire, si le calque en a un
        };
        st.onMap = ll => { st.pts.push(ll); if (st.geom === 'point') { st.finish(); return; } st.update(); redrawOver(tool); };
        d.addEventListener('click', e => { const b = e.target.closest('[data-sig-geom]'); if (b) { st.geom = b.dataset.sigGeom; st.pts = []; d.querySelectorAll('[data-sig-geom]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); st.update(); redrawOver(tool); }
            if (e.target.closest('[data-sig-dok]')) st.finish(); if (e.target.closest('[data-sig-dundo]')) { st.pts.pop(); st.update(); redrawOver(tool); } });
        d.querySelector('[data-sig-snap]').addEventListener('change', e => { st.snap = e.target.checked; });
    }

    /* ═════════════ 📏 règle et surface ═════════════ */
    function openMeasure(tool) {
        const d = dock(tool, T('📏 Règle et surface'), `<p class="sig-big" data-sig-mres aria-live="polite">${esc(T('Clique sur la carte : un point, puis un autre…'))}</p>
            <div class="clo-row"><label class="cl-chk"><input type="checkbox" data-sig-mclose> ${esc(T('Fermer en zone (surface)'))}</label><label class="cl-chk"><input type="checkbox" data-sig-snap> 🧲 ${esc(T('Aimanter aux sommets'))}</label>
            <span class="cl-sp"></span><button type="button" class="cl-tb" data-sig-mclear>↺ ${esc(T('Recommencer'))}</button>${tool.ro ? '' : `<button type="button" class="cl-tb" data-sig-mkeep>✏ ${esc(T('Garder comme dessin'))}</button>`}</div>
            <p class="cl-mini">${esc(T('Distances et surfaces sur la Terre ronde (pas sur la carte à plat) : justes quelle que soit la projection.'))}</p>`);
        const st = startMode(tool, 'measure'), out = d.querySelector('[data-sig-mres]');
        st.update = () => { const n = st.pts.length; if (!n) { out.textContent = T('Clique sur la carte : un point, puis un autre…'); return; }
            const len = S().lineKm(st.closed && n > 2 ? [...st.pts, st.pts[0]] : st.pts), last = n > 1 ? S().kmBetween(st.pts[n - 2], st.pts[n - 1]) : 0;
            out.textContent = st.closed && n > 2 ? T('Surface : {a} · tour : {l}', {a: S().fmtArea(S().geomAreaKm2({type: 'Polygon', coordinates: [[...st.pts, st.pts[0]]]})), l: S().fmtLen(len)}) : n > 1 ? T('Longueur : {l} (dernier bout : {d})', {l: S().fmtLen(len), d: S().fmtLen(last)}) : T('Un point posé : clique le suivant.'); };
        st.onMap = ll => { st.pts.push(ll); st.update(); redrawOver(tool); };
        d.querySelector('[data-sig-mclose]').addEventListener('change', e => { st.closed = e.target.checked; st.update(); redrawOver(tool); });
        d.querySelector('[data-sig-snap]').addEventListener('change', e => { st.snap = e.target.checked; });
        d.querySelector('[data-sig-mclear]').addEventListener('click', () => { st.pts = []; st.update(); redrawOver(tool); });
        d.querySelector('[data-sig-mkeep]')?.addEventListener('click', () => { if (st.pts.length < 2) return; const s = tool.spec(); let L = s.layers.find(x => x.meta?.drawn);
            if (!L) { L = layer('source', {id: uid(DRAWN), name: T('Mes dessins'), source: null, data: FC([]), style: {role: 'land', strokeWidth: 2, pointSize: 5, labels: true}, meta: {drawn: true}}); s.layers.push(L); }
            const closed = st.closed && st.pts.length > 2, g = closed ? {type: 'Polygon', coordinates: [[...st.pts, st.pts[0]]]} : {type: 'LineString', coordinates: st.pts.slice()};
            L.data = FC([...(L.data?.features || []), {type: 'Feature', geometry: g, properties: {name: out.textContent}}]); tool.set(s); st.pts = []; st.update(); redrawOver(tool); });
    }

    /* ═════════════ 🧾 table des entités, ❓ sélection par question, colonnes calculées ═════════════ */
    /** colonnes calculées d'un calque (L.calc = [{name, expr}]) : ajoutées à chaque entité avant le reste (filtres, règles) */
    function calcFilter(fc, L, ctx) {
        if (ext.carteLibreQgis2?.joinFilter) fc = ext.carteLibreQgis2.joinFilter(fc, L, ctx); // 🏷 jointure par lieu : sa colonne d'abord (questions, couleurs, table)
        const calc = (Array.isArray(L.calc) ? L.calc : []).filter(c => c && c.name && c.expr); if (!calc.length) return fc;
        const cs = calc.map(c => { try { return {name: String(c.name), x: S().compile(c.expr)}; } catch (_) { return null; } }).filter(Boolean); if (!cs.length) return fc;
        return {...fc, features: fc.features.map((f, i) => { const p = {...(f.properties || {})}; cs.forEach(c => { try { p[c.name] = c.x.value({...f, properties: p}, i); } catch (_) { p[c.name] = null; } }); return {...f, properties: p}; })};
    }
    const fieldsIn = fc => { const k = new Set(); for (const f of fc.features.slice(0, 2000)) Object.keys(f.properties || {}).forEach(x => { if (k.size < 40 && !/^_(?!year$)/.test(x)) k.add(x); }); return [...k]; };
    const cell = v => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v).slice(0, 80) : typeof v === 'number' ? v.toLocaleString('fr-FR', {maximumFractionDigits: 4}) : String(v).slice(0, 120));
    function openTable(tool, {lid = '', focusQuery = false} = {}) {
        const list = dataLayers(tool); if (!list.length) { toast(T('Aucun calque de données sur la carte.')); return; }
        const sel = tool.sel?.(); lid = lid || (list.some(L => L.id === sel) ? sel : list[list.length - 1].id);
        const st = stOf(tool); let sortK = '', sortD = 1, page = 0;
        const d = dock(tool, T('🧾 Table des entités'), `<div class="clo-row"><label class="sig-inl">${esc(T('Calque'))} <select data-sig-tlay>${layerOpts(list, lid)}</select></label><input type="search" data-sig-tfind placeholder="${esc(T('Chercher dans la table'))}" aria-label="${esc(T('Chercher dans la table'))}"></div>
            <div class="clo-row"><input type="text" data-sig-tq class="sig-q" placeholder="${esc(T('❓ Question : métier = \'tisserand\' et année < 1800'))}" aria-label="${esc(T('Sélection par question'))}"><button type="button" class="cl-tb" data-sig-tqgo>❓ ${esc(T('Sélectionner'))}</button><button type="button" class="cl-tb" data-sig-tqnone>${esc(T('Rien'))}</button></div>
            <p class="cl-warn" data-sig-tqerr hidden></p>
            <div class="clo-row"><span class="cl-mini" data-sig-tinfo aria-live="polite"></span><span class="cl-sp"></span>${tool.ro ? '' : `<button type="button" class="cl-tb" data-sig-tnew>＋ ${esc(T('La sélection en nouveau calque'))}</button><button type="button" class="cl-tb" data-sig-thide>${esc(T('Cacher ce qui ne répond pas'))}</button>`}<button type="button" class="cl-tb" data-sig-tzoom>⤢ ${esc(T('Cadrer sur la sélection'))}</button></div>
            <div class="sig-twrap" data-sig-twrap></div>
            ${tool.ro ? '' : `<details class="sig-calc"><summary>➕ ${esc(T('Colonne calculée'))}</summary><div class="clo-row"><input type="text" data-sig-cname maxlength="40" placeholder="${esc(T('nom'))}" aria-label="${esc(T('Nom de la colonne'))}"><input type="text" class="sig-q" data-sig-cexpr placeholder="${esc(T('ex. : 1900 - année ; arrondi($surface) ; majuscules(nom)'))}" aria-label="${esc(T('Calcul'))}"><button type="button" class="cl-tb" data-sig-cadd>＋ ${esc(T('Ajouter'))}</button></div><div data-sig-clist></div></details>`}`, {wide: true, onClose: () => { st.sel = {lid: '', ids: new Set()}; }});
        st.mode = 'table'; mapClicks(tool);
        const $ = q => d.querySelector(q);
        let fc = FC([]), rows = [];
        const info = () => { $('[data-sig-tinfo]').textContent = T('{n} entité(s) · {s} sélectionnée(s)', {n: fc.features.length, s: st.sel.ids.size}); };
        function draw() {
            const fields = fieldsIn(fc), q = fold($('[data-sig-tfind]').value);
            rows = fc.features.map((f, i) => ({f, i})).filter(r => !q || fields.some(k => fold(r.f.properties?.[k]).includes(q)));
            if (sortK) rows.sort((a, b) => { const x = a.f.properties?.[sortK], y = b.f.properties?.[sortK]; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fr', {numeric: true})) * sortD; });
            const per = 200, pages = Math.max(1, Math.ceil(rows.length / per)); page = Math.min(page, pages - 1);
            const show = rows.slice(page * per, page * per + per);
            $('[data-sig-twrap]').innerHTML = `<table class="sig-table"><thead><tr><th scope="col">#</th>${fields.map(k => `<th scope="col"><button type="button" data-sig-sort="${esc(k)}" aria-sort="${sortK === k ? (sortD > 0 ? 'ascending' : 'descending') : 'none'}">${esc(k)}${sortK === k ? (sortD > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead>
                <tbody>${show.map(r => `<tr data-sig-row="${r.i}" class="${st.sel.ids.has(r.i) ? 'is-sel' : ''}" tabindex="0" aria-selected="${st.sel.ids.has(r.i)}"><td>${r.i + 1}</td>${fields.map(k => `<td>${esc(cell(r.f.properties?.[k]))}</td>`).join('')}</tr>`).join('')}</tbody></table>
                ${pages > 1 ? `<div class="clo-row"><button type="button" class="cl-tb" data-sig-page="-1"${page ? '' : ' disabled'}>‹</button><span class="cl-mini">${esc(T('page {p} sur {n}', {p: page + 1, n: pages}))}</span><button type="button" class="cl-tb" data-sig-page="1"${page < pages - 1 ? '' : ' disabled'}>›</button></div>` : ''}`;
            info();
            const L = tool.spec().layers.find(x => x.id === lid), cl = $('[data-sig-clist]');
            if (cl) cl.innerHTML = (L?.calc || []).map((c, i) => `<div class="clo-row"><code>${esc(c.name)} = ${esc(c.expr)}</code><button type="button" class="cl-ib" data-sig-cdel="${i}" aria-label="${esc(T('Retirer la colonne'))}">🗑</button></div>`).join('');
        }
        async function load() { fc = await fcOf(tool, lid); fc = calcFilter(fc, tool.spec().layers.find(x => x.id === lid) || {}); st.sel = {lid, ids: new Set()}; draw(); redrawOver(tool); }
        const selectWhere = () => { const src = $('[data-sig-tq]').value.trim(), err = $('[data-sig-tqerr]'); err.hidden = true; if (!src) return;
            try { const x = S().compile(src); st.sel = {lid, ids: new Set(fc.features.map((f, i) => (x.test(f, i) ? i : -1)).filter(i => i >= 0))}; } catch (e) { err.hidden = false; err.textContent = '⚠ ' + (e.message || String(e)); return; }
            draw(); redrawOver(tool); };
        const setL = fn => { const s = tool.spec(), L = s.layers.find(x => x.id === lid); if (!L) return; fn(L, s); tool.set(s); };
        d.addEventListener('click', e => {
            const b = e.target.closest('button, tr[data-sig-row]'); if (!b) return;
            if (b.dataset.sigSort != null) { sortD = sortK === b.dataset.sigSort ? -sortD : 1; sortK = b.dataset.sigSort; draw(); return; }
            if (b.dataset.sigPage) { page += Number(b.dataset.sigPage); draw(); return; }
            if (b.matches('tr[data-sig-row]')) { const i = Number(b.dataset.sigRow); if (e.ctrlKey || e.metaKey || e.shiftKey) { if (st.sel.ids.has(i)) st.sel.ids.delete(i); else st.sel.ids.add(i); } else st.sel.ids = new Set(st.sel.ids.size === 1 && st.sel.ids.has(i) ? [] : [i]); st.sel.lid = lid; draw(); redrawOver(tool); return; }
            if (b.hasAttribute('data-sig-tqgo')) return selectWhere();
            if (b.hasAttribute('data-sig-tqnone')) { st.sel.ids = new Set(); draw(); redrawOver(tool); return; }
            if (b.hasAttribute('data-sig-tzoom')) { const fs = fc.features.filter((f, i) => st.sel.ids.has(i)); if (!fs.length) return; const bb = fs.map(f => S().boxOf(f.geometry)).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]); const s = tool.spec(); s.view.bbox = C().fitBox(bb, .2); tool.set(s); return; }
            if (b.hasAttribute('data-sig-tnew')) { const fs = fc.features.filter((f, i) => st.sel.ids.has(i)); if (!fs.length) { toast(T('Rien de sélectionné.')); return; } const src = tool.spec().layers.find(x => x.id === lid);
                addLayers(tool, [layer('source', {name: T('Sélection — {n}', {n: layerName(src)}), source: null, data: FC(clone(fs)), style: {...clone(src?.style || {}), rules: undefined, role: src?.style?.role || 'land'}})]); return; }
            if (b.hasAttribute('data-sig-thide')) { const q = $('[data-sig-tq]').value.trim(); if (!q || S().checkExpr(q)) { selectWhere(); return; } setL(L => { L.style = L.style || {}; const r = Array.isArray(L.style.rules) ? L.style.rules : []; r.push({when: `non (${q})`, hide: true}); L.style.rules = r; }); toast(T('Ce qui ne répond pas à la question est caché (règle dans « Style par règles » ; ↶ pour revenir).')); return; }
            if (b.hasAttribute('data-sig-cadd')) { const nm = $('[data-sig-cname]').value.trim().slice(0, 40), ex = $('[data-sig-cexpr]').value.trim(), bad = !nm ? T('Donne un nom à la colonne.') : /^(__proto__|constructor|prototype)$/.test(nm) ? T('Nom refusé.') : S().checkExpr(ex);
                const err = $('[data-sig-tqerr]'); if (bad) { err.hidden = false; err.textContent = '⚠ ' + bad; return; } err.hidden = true;
                setL(L => { L.calc = [...(Array.isArray(L.calc) ? L.calc : []).filter(c => c.name !== nm), {name: nm, expr: ex}]; }); load(); return; }
            if (b.dataset.sigCdel != null) { setL(L => { L.calc = (L.calc || []).filter((c, i) => i !== Number(b.dataset.sigCdel)); if (!L.calc.length) delete L.calc; }); load(); }
        });
        d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-sig-tq]')) { e.preventDefault(); selectWhere(); } if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-sig-row]')) { e.preventDefault(); e.target.click(); } });
        $('[data-sig-tlay]').addEventListener('change', e => { lid = e.target.value; sortK = ''; page = 0; load(); });
        $('[data-sig-tfind]').addEventListener('input', () => { page = 0; draw(); });
        // un clic sur une forme de la carte la sélectionne dans la table
        st.mode = 'pick'; tool.el.classList.remove('sig-picking');
        st.onMap = ll => { const xyF = prOf(tool); const q = xyF.p(ll[0], ll[1]); let best = -1, bd = 14;
            fc.features.forEach((f, i) => { const g = f.geometry; if (!g) return; if (/Polygon$/.test(g.type) && S().inGeom(ll, g)) { if (bd > 0) { bd = 0; best = i; } return; }
                const w = c => { if (typeof c?.[0] === 'number') { const p = xyF.p(c[0], c[1]), dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < bd) { bd = dd; best = i; } } else if (Array.isArray(c)) c.forEach(w); }; w(g.coordinates); });
            if (best < 0) return; st.sel = {lid, ids: new Set([best])}; const pos = rows.findIndex(r => r.i === best); if (pos >= 0) page = Math.floor(pos / 200); draw(); redrawOver(tool);
            d.querySelector(`tr[data-sig-row="${best}"]`)?.scrollIntoView({block: 'nearest'}); };
        load(); if (focusQuery) $('[data-sig-tq]').focus();
        return d;
    }

    /* ═════════════ 🧮 🎯 ⬡ ◯ les analyses : une fenêtre, un ou deux calques, un calque résultat (↶) ═════════════ */
    const PAL = ['#d7301f', '#2b6cb0', '#2f855a', '#b7791f', '#6b46c1', '#c05621', '#2c7a7b', '#97266d'];
    /** 4 classes (quantiles) → des règles de couleur sur le champ */
    function classRules(values, field, colors = ['#fde0c5', '#f9a870', '#e9573f', '#9e1b1b']) {
        const v = values.filter(Number.isFinite).sort((a, b) => a - b); if (!v.length) return [];
        const q = [.25, .5, .75].map(p => v[Math.min(v.length - 1, Math.floor(p * v.length))]), cuts = [...new Set(q)].filter(x => x > v[0]);
        const rules = [...cuts].reverse().map((c, i) => ({when: `${field} >= ${c}`, color: colors[colors.length - 1 - i], label: `≥ ${c.toLocaleString('fr-FR')}`}));
        rules.push({when: `${field} >= ${v[0]}`, color: colors[0], label: `≥ ${v[0].toLocaleString('fr-FR')}`});
        return rules;
    }
    function analysis(tool, kind) {
        if (tool.ro) { toast(T('Mode consultation : rien ne peut être ajouté.')); return; }
        const all = dataLayers(tool); if (!all.length) { toast(T('Aucun calque de données sur la carte.')); return; }
        const sel = tool.sel?.(), pick = (test, prefer) => { const l = all.filter(test); return (l.find(L => L.id === prefer) || l[l.length - 1] || all[all.length - 1])?.id; };
        const isZone = L => L.type === 'source' && !['points'].includes(L.type), isPt = L => L.type !== 'source' || true;
        const TITLES = {count: '🧮 Compter les points dans chaque zone', near: '🎯 Le plus proche', voronoi: '⬡ Zones d’influence (Voronoï)', hull: '◯ Enveloppe et centre'};
        const body = {
            count: `<div class="clo-grid"><label>${esc(T('Les zones'))}<select name="a">${layerOpts(all, pick(isZone, ''))}</select></label><label>${esc(T('Les points'))}<select name="b">${layerOpts(all, pick(L => L.type === 'points', sel))}</select></label>
                <label>${esc(T('Champ à additionner (facultatif)'))}<input type="text" name="field" placeholder="${esc(T('ex. : population'))}"></label><label>${esc(T('Valeur la plus fréquente de (facultatif)'))}<input type="text" name="cat" placeholder="${esc(T('ex. : métier'))}"></label></div>
                <p class="cl-mini">${esc(T('Un nouveau calque : chaque zone avec n (nombre de points), la somme, la moyenne, le plus fréquent ; couleurs par classes.'))}</p>`,
            near: `<div class="clo-grid"><label>${esc(T('Depuis chaque élément de'))}<select name="a">${layerOpts(all, pick(L => L.type === 'points', sel))}</select></label><label>${esc(T('Le plus proche dans'))}<select name="b">${layerOpts(all, pick(() => true, ''))}</select></label></div>
                <p class="cl-mini">${esc(T('Un trait de chaque élément vers le plus proche, avec la distance (km, sur la Terre ronde).'))}</p>`,
            voronoi: `<div class="clo-grid"><label>${esc(T('Les points'))}<select name="a">${layerOpts(all, pick(L => L.type === 'points', sel))}</select></label><label>${esc(T('Couper aux zones de (facultatif)'))}<select name="b"><option value="">${esc(T('le cadre de la carte'))}</option>${layerOpts(all.filter(L => L.type === 'source'), '')}</select></label></div>
                <p class="cl-mini">${esc(T('Chaque zone rassemble les endroits plus proches de son point que de tous les autres (zones d’influence).'))}</p>`,
            hull: `<div class="clo-grid"><label>${esc(T('Les points'))}<select name="a">${layerOpts(all, pick(L => L.type === 'points', sel))}</select></label><label>${esc(T('Une enveloppe par valeur de (facultatif)'))}<input type="text" name="by" placeholder="${esc(T('ex. : famille'))}"></label></div>
                <p class="cl-mini">${esc(T('L’enveloppe : la plus petite forme sans creux qui entoure les points ; ✛ le centre moyen (pondéré) et le centre de gravité.'))}</p>`,
        }[kind];
        const D = dlg(T(TITLES[kind]), body + `<div data-sig-ares class="sig-ares" aria-live="polite"></div>`, {wide: true, ok: T('Calculer et ajouter'), onOk: async el => {
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()), s = tool.spec(), LA = s.layers.find(L => L.id === f.a), LB = s.layers.find(L => L.id === f.b);
            const A0 = await fcOf(tool, f.a), B0 = f.b ? await fcOf(tool, f.b) : null; let add = [], summary = '';
            if (kind === 'count') {
                if (!geomKinds(A0).polys) throw new Error(T('« {n} » n’a pas de zones.', {n: layerName(LA)}));
                const res = S().pointsInZones(A0, B0, {field: f.field.trim(), cat: f.cat.trim()});
                const feats = A0.features.map((z, i) => { const r = res[i], p = {...z.properties, n: r.n}; if (f.field.trim()) Object.assign(p, {somme: Math.round(r.sum * 100) / 100, moyenne: r.mean == null ? null : Math.round(r.mean * 100) / 100}); if (f.cat.trim() && r.top?.length) p.plus_frequent = r.top[0][0]; return {...z, properties: p}; }).filter(z => z.properties.n > 0 || A0.features.length < 400);
                const tot = res.reduce((t, r) => t + r.n, 0), top = feats.slice().sort((a, b) => b.properties.n - a.properties.n).slice(0, 5);
                summary = T('{n} point(s) dans {z} zone(s). En tête : {t}', {n: tot, z: feats.filter(z => z.properties.n > 0).length, t: top.map(z => `${z.properties.name || '?'} (${z.properties.n})`).join(', ')});
                add = [layer('source', {name: T('Comptes — {a} dans {b}', {a: layerName(LB), b: layerName(LA)}), source: null, data: FC(feats), style: {role: 'land', strokeWidth: .6, labels: true, fillOpacity: .8, rules: classRules(feats.map(z => z.properties.n), 'n')}})];
            } else if (kind === 'near') {
                const res = S().nearest(A0, B0); if (!res.length) throw new Error(T('Rien à relier.'));
                const nm = (fc, i) => fc.features[i]?.properties?.name || `#${i + 1}`;
                const feats = res.map(r => ({type: 'Feature', geometry: {type: 'LineString', coordinates: [r.from, r.at]}, properties: {de: nm(A0, r.i), vers: nm(B0, r.j), km: Math.round(r.km * 1000) / 1000}}));
                const mean = res.reduce((t, r) => t + r.km, 0) / res.length; summary = T('{n} trait(s) ; distance moyenne : {d} ; la plus grande : {m}', {n: res.length, d: S().fmtLen(mean), m: S().fmtLen(Math.max(...res.map(r => r.km)))});
                add = [layer('source', {name: T('Le plus proche — {a} → {b}', {a: layerName(LA), b: layerName(LB)}), source: null, data: FC(feats), style: {role: 'line', strokeWidth: 1.4, stroke: '#d7301f', labels: false}})];
            } else if (kind === 'voronoi') {
                const v = tool.spec().view.bbox, clip = B0 && geomKinds(B0).polys ? B0 : null, bb = clip ? (S().boxOf({type: 'GeometryCollection', geometries: clip.features.map(x => x.geometry)}).every(Number.isFinite) ? clip.features.map(x => S().boxOf(x.geometry)).reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]) : v) : v;
                const res = S().voronoi(A0, bb, {clip}); if (!res.features.length) throw new Error(T('Il faut au moins 2 points.'));
                summary = T('{n} zone(s) d’influence.', {n: res.features.length});
                add = [layer('source', {name: T('Zones d’influence — {a}', {a: layerName(LA)}), source: null, data: res, style: {role: 'land', strokeWidth: 1, fillOpacity: .35, labels: false}})];
            } else {
                const r = S().hullsAndCentres(A0, {by: f.by.trim()}); if (!r.hulls.features.length && !r.centres.features.length) throw new Error(T('Il faut au moins 3 points.'));
                summary = r.hulls.features.map(h => T('{n} : {a}', {n: h.properties.name, a: S().fmtArea(h.properties.surface_ha / 100)})).slice(0, 6).join(' · ');
                add = [layer('source', {name: T('Enveloppe — {a}', {a: layerName(LA)}), source: null, data: r.hulls, style: {role: 'land', strokeWidth: 1.6, fillOpacity: .15, dash: 'tirets', labels: true}}),
                    layer('source', {name: T('Centres — {a}', {a: layerName(LA)}), source: null, data: r.centres, style: {role: 'land', pointSize: 6, shape: 'croix', labels: true}})];
            }
            addLayers(tool, add, {label: summary || T('{n} calque(s) ajouté(s)', {n: add.length})});
            return true;
        }});
        return D;
    }

    /* ═════════════ 🗺 caler une vieille carte scannée (3 ou 4 points image ↔ carte) ═════════════ */
    function openGeoref(tool, lid = '') {
        if (tool.ro) { toast(T('Mode consultation : rien ne peut être modifié.')); return; }
        const imgs = tool.spec().layers.filter(L => L.type === 'image' && L.style?.href);
        if (!imgs.length) { toast(T('Ajoute d’abord l’image de la vieille carte : « ＋ Calque ▾ » → « Image (vieille carte scannée…) ».')); return; }
        lid = lid || (imgs.some(L => L.id === tool.sel?.()) ? tool.sel() : imgs[imgs.length - 1].id);
        const L0 = imgs.find(L => L.id === lid), href = L0.style.georef?.src || L0.style.href; // calée « souple » : les repères sont sur l'image d'origine (heritage-carte-libre-qgis2-ui.js)
        const d = dock(tool, T('🗺 Caler une vieille carte'), `<div class="clo-row"><label class="sig-inl">${esc(T('Image'))} <select data-sig-glay>${layerOpts(imgs, lid)}</select></label>
                <label class="sig-inl">${esc(T('Transparence'))} <input type="range" min="10" max="100" step="5" value="${Math.round(num(L0.opacity, 1) * 100)}" data-sig-gop aria-label="${esc(T('Opacité de l’image'))}"></label></div>
            <div class="sig-gimg"><img src="${esc(href)}" alt="${esc(T('La vieille carte : clique un repère'))}" data-sig-gimg draggable="false"><svg class="sig-gmarks" data-sig-gmarks aria-hidden="true"></svg></div>
            <ol class="sig-gpairs" data-sig-gpairs></ol>
            <p class="cl-mini" data-sig-ginfo aria-live="polite"></p>
            <div class="clo-row"><span class="cl-sp"></span><button type="button" class="cl-tb" data-sig-gclear>↺ ${esc(T('Recommencer'))}</button><button type="button" class="cl-tb cl-pri" data-sig-gok disabled>✓ ${esc(T('Caler l’image'))}</button></div>
            <p class="cl-mini">${esc(T('1. Clique un repère sur l’image (église, carrefour, pont). 2. Clique le même endroit sur la carte. Trois repères au moins, bien écartés ; quatre, c’est mieux.'))}</p>`, {wide: true});
        const st = startMode(tool, 'georef', {pairs: [], waitMap: false}), img = d.querySelector('[data-sig-gimg]'), info = d.querySelector('[data-sig-ginfo]');
        const nat = () => [img.naturalWidth || 1000, img.naturalHeight || 1000];
        const draw = () => {
            const [w, h] = nat(), marks = d.querySelector('[data-sig-gmarks]'); marks.setAttribute('viewBox', `0 0 ${w} ${h}`);
            marks.innerHTML = st.pairs.map((q, i) => `<g><circle cx="${q.px}" cy="${q.py}" r="${Math.max(w, h) / 90}"/><text x="${q.px + Math.max(w, h) / 70}" y="${q.py}" font-size="${Math.max(w, h) / 30}">${i + 1}</text></g>`).join('');
            d.querySelector('[data-sig-gpairs]').innerHTML = st.pairs.map((q, i) => `<li>${esc(T('Repère {n}', {n: i + 1}))} : ${esc(T('image ({x}, {y})', {x: Math.round(q.px), y: Math.round(q.py)}))} → ${Number.isFinite(q.lon) ? esc(S().dms(q.lat, true) + ' ' + S().dms(q.lon, false)) : `<b>${esc(T('clique sur la carte'))}</b>`} <button type="button" class="cl-ib" data-sig-gdel="${i}" aria-label="${esc(T('Retirer le repère {n}', {n: i + 1}))}">🗑</button></li>`).join('');
            const ok = st.pairs.filter(q => Number.isFinite(q.lon));
            let fit = null; if (ok.length >= 3) { try { fit = S().affineFit(ok); } catch (e) { info.textContent = '⚠ ' + e.message; } }
            if (fit) info.textContent = T('Écart moyen : {m} ({q})', {m: S().fmtLen(fit.rms / 1000), q: fit.rms < 50 ? T('très bon') : fit.rms < 250 ? T('correct') : T('à revoir : un repère est peut-être faux')});
            else if (!st.waitMap) info.textContent = T('Clique un repère sur l’image ({n} sur 3 au moins).', {n: ok.length});
            else info.textContent = T('Clique maintenant le même endroit sur la carte.');
            d.querySelector('[data-sig-gok]').disabled = !fit; st.fit = fit; redrawOver(tool);
        };
        img.addEventListener('load', draw);
        img.addEventListener('click', e => { if (st.waitMap) return; const r = img.getBoundingClientRect(), [w, h] = nat(); st.pairs.push({px: Math.round((e.clientX - r.left) / r.width * w * 10) / 10, py: Math.round((e.clientY - r.top) / r.height * h * 10) / 10, lon: NaN, lat: NaN}); st.waitMap = true; draw(); });
        st.onMap = ll => { const q = st.pairs[st.pairs.length - 1]; if (!st.waitMap || !q) return; q.lon = ll[0]; q.lat = ll[1]; st.waitMap = false; draw(); };
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.sigGdel != null) { st.pairs.splice(Number(b.dataset.sigGdel), 1); st.waitMap = st.pairs.some(q => !Number.isFinite(q.lon)); draw(); }
            if (b.hasAttribute('data-sig-gclear')) { st.pairs = []; st.waitMap = false; draw(); }
            if (b.hasAttribute('data-sig-gok') && st.fit) { const [w, h] = nat(), ok = st.pairs.filter(q => Number.isFinite(q.lon)), s = tool.spec(), L = s.layers.find(x => x.id === lid); if (!L) return;
                L.style = {...L.style, ...(L.style.georef?.src ? {href: L.style.georef.src} : {}), georef: {w, h, m: st.fit.m.map(v => +v.toPrecision(12)), rms: Math.round(st.fit.rms * 10) / 10, pts: ok.map(q => ({px: q.px, py: q.py, lon: q.lon, lat: q.lat}))}};
                tool.set(s); toast(T('✓ Vieille carte calée (↶ pour revenir)')); closeDock(tool); } });
        d.querySelector('[data-sig-gop]').addEventListener('change', e => { const s = tool.spec(), L = s.layers.find(x => x.id === lid); if (!L) return; L.opacity = clamp(e.target.value, 10, 100) / 100; tool.set(s); });
        d.querySelector('[data-sig-glay]').addEventListener('change', e => openGeoref(tool, e.target.value));
        (L0.style.georef?.pts || []).forEach(q => st.pairs.push({...q})); draw();
    }

    /* ═════════════ ⛰ relief ombré et courbes de niveau (fichier ASC ou GeoTIFF de l'utilisateur) ═════════════ */
    const DEM_SOURCES = [
        ['IGN RGE ALTI® / BD ALTI® (France, 1 à 25 m)', 'https://geoservices.ign.fr/rgealti', 'Licence Ouverte Etalab 2.0'],
        ['Copernicus DEM GLO-30 (monde, 30 m)', 'https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model', 'Licence Copernicus DEM : gratuite, mention de la source obligatoire'],
    ];
    function openRelief(tool) {
        if (tool.ro) { toast(T('Mode consultation : rien ne peut être ajouté.')); return; }
        const body = `<p class="cl-mini">${esc(T('L’app n’a pas de relief livré : choisis une grille d’altitude que tu as téléchargée (ESRI ASCII .asc, ou GeoTIFF .tif simple, en Lambert-93 ou en degrés). Le fichier est lu sur l’ordinateur : rien n’est envoyé.'))}</p>
            <div class="clo-row"><label class="cl-tb clo-pick">⤒ ${esc(T('Choisir le fichier d’altitude…'))}<input type="file" data-sig-rfile accept=".asc,.txt,.tif,.tiff" hidden></label><span class="cl-mini" data-sig-rname></span></div>
            <div class="clo-grid"><label>${esc(T('Système de coordonnées'))}<select name="crs"><option value="auto">${esc(T('Deviner (Lambert-93 ou degrés)'))}</option><option value="l93">Lambert-93 (EPSG:2154)</option><option value="wgs84">${esc(T('Degrés (WGS 84)'))}</option><option value="webmerc">Web Mercator (EPSG:3857)</option></select></label>
              <label>${esc(T('Écart entre les courbes (m)'))}<input type="number" name="step" min="0" step="1" placeholder="${esc(T('auto'))}"></label>
              <label>${esc(T('Exagération du relief'))}<input type="number" name="zf" min="0.2" max="10" step="0.1" value="1.5"></label></div>
            <label class="cl-chk"><input type="checkbox" name="shade" checked> ${esc(T('Relief ombré (lumière du nord-ouest)'))}</label><label class="cl-chk"><input type="checkbox" name="lines" checked> ${esc(T('Courbes de niveau'))}</label>
            <p class="cl-mini">${esc(T('Où trouver une grille d’altitude :'))}</p><ul class="sig-links">${DEM_SOURCES.map(([l, u, lic]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(T(l))}</a> — ${esc(T(lic))}</li>`).join('')}</ul>`;
        let file = null;
        const D = dlg(T('⛰ Relief ombré et courbes de niveau'), body, {wide: true, ok: T('Ajouter le relief'), onOk: async el => {
            if (!file) throw new Error(T('Choisis d’abord le fichier.')); if (file.size > 150 * 1048576) throw new Error(T('Fichier trop gros ({n} Mo au plus).', {n: 150}));
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()); msg(el, T('Lecture de la grille…'));
            const buf = new Uint8Array(await file.arrayBuffer()), tif = buf[0] === 0x49 && buf[1] === 0x49 || buf[0] === 0x4d && buf[1] === 0x4d;
            let g = tif ? await S().parseGeoTIFF(buf) : S().parseASC(new TextDecoder().decode(buf));
            const crs = f.crs !== 'auto' ? f.crs : g.crs || (Math.abs(g.x0) <= 180 && Math.abs(g.y1) <= 90 ? 'wgs84' : 'l93'); g = {...S().downsample(g, 700), crs};
            const gr = S().gridGeoref(g, crs); if (!gr.m.every(Number.isFinite)) throw new Error(T('Coordonnées de la grille illisibles : choisis le système de coordonnées.'));
            const add = [], nm = file.name.replace(/\.[^.]+$/, ''), [lo, hi] = S().gridRange(g);
            if (f.shade) {
                const rgba = S().hillshade(g, {zf: num(f.zf, 1.5), crs}), cv = document.createElement('canvas'); cv.width = g.w; cv.height = g.h;
                cv.getContext('2d').putImageData(new ImageData(rgba, g.w, g.h), 0, 0); const href = cv.toDataURL('image/png');
                if (href.length > 6e6) throw new Error(T('Relief trop grand : prends une dalle plus petite.'));
                add.push(layer('image', {name: T('Relief ombré — {n}', {n: nm}), opacity: .55, blend: 'multiply', locked: true, style: {href, georef: {w: g.w, h: g.h, m: gr.m, rms: Math.round(gr.rms * 10) / 10}, fit: 'fill', attribution: T('Grille d’altitude : {n}', {n: file.name})}}));
            }
            if (f.lines) {
                const step = num(f.step, 0) > 0 ? num(f.step, 0) : S().niceStep(lo, hi), cs = S().contours(g, step), feats = [];
                cs.forEach(c => c.lines.forEach(l => { if (l.length > 2) feats.push({type: 'Feature', geometry: {type: 'LineString', coordinates: l.map(([x, y]) => S().applyAffine(gr.m, x, y).map(v => Math.round(v * 1e6) / 1e6))}, properties: {altitude: c.level, name: `${Math.round(c.level)} m`, rank: c.level % (step * 5) === 0 ? 2 : 1}}); }));
                if (feats.length) add.push(layer('source', {name: T('Courbes de niveau ({s} m) — {n}', {s: step, n: nm}), source: null, data: FC(feats), style: {role: 'line', stroke: '#8a5a2b', strokeWidth: .7, labels: true, size: 8}}));
            }
            if (!add.length) throw new Error(T('Rien à ajouter.'));
            addLayers(tool, add, {bottom: true, bbox: C().fitBox(S().georefBox({...gr}), .04), label: T('Relief ajouté : altitudes de {a} à {b} m', {a: Math.round(lo), b: Math.round(hi)})});
            return true;
        }});
        D?.el.querySelector('[data-sig-rfile]').addEventListener('change', e => { file = e.target.files?.[0] || null; D.el.querySelector('[data-sig-rname]').textContent = file ? file.name : ''; });
        return D;
    }

    /* ═════════════ 📜 cadastre ancien et parcellaire : fichiers de l'utilisateur + ↗ liens ═════════════ */
    const CADASTRE = [
        ['Cadastre actuel (parcelles, bâtiments) : cadastre.data.gouv.fr', 'https://cadastre.data.gouv.fr/datasets/cadastre-etalab', 'Licence Ouverte Etalab 2.0'],
        ['Plan cadastral informatisé (PCI) : data.gouv.fr', 'https://www.data.gouv.fr/fr/datasets/plan-cadastral-informatise/', 'Licence Ouverte Etalab 2.0'],
        ['Cadastre napoléonien : sites des Archives départementales (via FranceArchives)', 'https://francearchives.gouv.fr/fr/', 'à consulter sur place, conditions de chaque service d’archives'],
    ];
    function openCadastre(tool) {
        if (tool.ro) { toast(T('Mode consultation : rien ne peut être ajouté.')); return; }
        const body = `<p class="cl-mini">${esc(T('Les plans de cadastre ne sont pas livrés avec l’app et rien n’est téléchargé tout seul : récupère le fichier sur le site officiel, puis ajoute-le ici.'))}</p>
            <div class="clo-row"><button type="button" class="cl-tb" data-sig-cfile>⤒ ${esc(T('Parcelles : un fichier GeoJSON, Shapefile (.zip), KML…'))}</button></div>
            <div class="clo-row"><button type="button" class="cl-tb" data-sig-cimg>🖼 ${esc(T('Un plan napoléonien scanné (image), puis le caler'))}</button></div>
            <p class="cl-mini">${esc(T('Où les trouver :'))}</p><ul class="sig-links">${CADASTRE.map(([l, u, lic]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(T(l))}</a> — ${esc(T(lic))}</li>`).join('')}</ul>
            <p class="cl-mini">${esc(T('Astuce : sur cadastre.data.gouv.fr, choisis le département puis la commune, format GeoJSON (« parcelles »).'))}</p>`;
        const D = dlg(T('📜 Cadastre ancien et parcellaire'), body, {wide: true});
        D?.el.addEventListener('click', async e => {
            if (e.target.closest('[data-sig-cfile]')) { D.close(); O()?.openAdd?.(tool, {tab: 'fichier'}); }
            if (e.target.closest('[data-sig-cimg]')) { D.close(); const P = root.LCNDA_PICKER; if (!P?.openMediaPicker) { toast(T('La fenêtre des images n’est pas encore prête.'), 'error'); return; }
                const r = await P.openMediaPicker({types: ['image'], allowImport: true, title: T('Choisir le plan scanné')}); if (!r) return;
                const L = layer('image', {name: T('Plan cadastral ancien'), opacity: .7, style: {href: `media/${r.filename}`, fit: 'fill'}}); addLayers(tool, [L]); openGeoref(tool, L.id); }
        });
        return D;
    }

    /* ═════════════ ◧ rideau avant / après ═════════════ */
    function openCurtain(tool) {
        const list = tool.spec().layers.filter(L => L.visible !== false && !['text', 'annotation'].includes(L.type));
        if (list.length < 2) { toast(T('Il faut au moins deux calques visibles (avant et après).')); return; }
        const st = stOf(tool), first = list.some(L => L.id === tool.sel?.()) ? tool.sel() : list[list.length - 1].id;
        const d = dock(tool, T('◧ Rideau avant / après'), `<div class="clo-row"><label class="sig-inl">${esc(T('Calque « après » (à droite du rideau)'))} <select data-sig-ulay>${layerOpts(list, first)}</select></label>
            <label class="sig-inl">${esc(T('Position'))} <input type="range" min="0" max="100" value="50" data-sig-upos aria-label="${esc(T('Position du rideau'))}"></label></div>
            <p class="cl-mini">${esc(T('Glisse la poignée ⇔ sur la carte (ou le curseur) : à gauche, la carte sans ce calque ; à droite, avec.'))}</p>`, {onClose: () => { st.curtain = null; tool.drawMap(); }});
        st.mode = 'curtain'; st.curtain = {lid: first, x: .5}; mapClicks(tool); redrawOver(tool);
        d.querySelector('[data-sig-ulay]').addEventListener('change', e => { st.curtain.lid = e.target.value; tool.drawMap(); });
        d.querySelector('[data-sig-upos]').addEventListener('input', e => { st.curtain.x = clamp(e.target.value, 0, 100) / 100; redrawOver(tool); });
    }

    /* ═════════════ 🔖 vues enregistrées (cadre, zoom, calques visibles) : dans la carte (spec.sig.views) ═════════════ */
    function openViews(tool) {
        const draw = d => { const V = tool.spec().sig?.views || [];
            d.querySelector('[data-sig-vlist]').innerHTML = V.length ? V.map((v, i) => `<li><button type="button" class="cl-tb" data-sig-vgo="${i}">${v.styles ? '🎨' : '🔖'} ${esc(v.name)}</button><span class="cl-mini">${esc(T('zoom {z}', {z: Math.round(S().zoomOf({view: v}) * 10) / 10}))}</span>${tool.ro ? '' : `<button type="button" class="cl-ib" data-sig-vdel="${i}" aria-label="${esc(T('Retirer la vue « {n} »', {n: v.name}))}">🗑</button>`}</li>`).join('') : `<li class="cl-mini">${esc(T('Aucune vue enregistrée.'))}</li>`; };
        const d = dock(tool, T('🔖 Vues enregistrées'), `${tool.ro ? '' : `<div class="clo-row"><input type="text" data-sig-vname maxlength="60" placeholder="${esc(T('Nom de la vue (ex. : le village en 1830)'))}" aria-label="${esc(T('Nom de la vue'))}"><button type="button" class="cl-tb cl-pri" data-sig-vadd>＋ ${esc(T('Garder cette vue'))}</button></div>`}
            <ul class="sig-views" data-sig-vlist></ul><p class="cl-mini">${esc(T('Une vue garde le cadre, la projection et les calques visibles ; elle est enregistrée avec la carte.'))}</p>${tool.ro ? '' : `<label class="cl-chk"><input type="checkbox" data-sig-vstyle> ${esc(T('🎨 Garder aussi les couleurs, les textes et l’ordre des calques (un thème)'))}</label>`}`);
        draw(d);
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const s = tool.spec(); s.sig = s.sig || {}; const V = s.sig.views = Array.isArray(s.sig.views) ? s.sig.views : [];
            if (b.hasAttribute('data-sig-vadd')) { const nm = d.querySelector('[data-sig-vname]').value.trim() || T('Vue {n}', {n: V.length + 1}); V.push({name: nm.slice(0, 60), bbox: s.view.bbox.slice(), projection: s.view.projection, width: s.view.width, height: s.view.height, visible: Object.fromEntries(s.layers.map(L => [L.id, L.visible !== false])), ...(d.querySelector('[data-sig-vstyle]')?.checked ? {styles: Object.fromEntries(s.layers.filter(L => L.type !== 'image').map(L => [L.id, {style: JSON.parse(JSON.stringify(L.style || {})), opacity: L.opacity}])), order: s.layers.map(L => L.id)} : {})}); tool.set(s); d.querySelector('[data-sig-vname]').value = ''; draw(d); }
            if (b.dataset.sigVdel != null) { V.splice(Number(b.dataset.sigVdel), 1); tool.set(s); draw(d); }
            if (b.dataset.sigVgo != null) { const v = V[Number(b.dataset.sigVgo)]; if (!v) return; s.view.bbox = v.bbox.slice(); if (v.projection) s.view.projection = v.projection; s.layers.forEach(L => { if (v.visible && L.id in v.visible) L.visible = v.visible[L.id]; const k = v.styles?.[L.id]; if (k) { L.style = JSON.parse(JSON.stringify(k.style || {})); if (k.opacity == null) delete L.opacity; else L.opacity = k.opacity; } });
                if (Array.isArray(v.order)) { const at = new Map(v.order.map((id, i) => [id, i])), old = s.layers.slice(); s.layers.sort((a, b) => (at.has(a.id) && at.has(b.id) ? at.get(a.id) - at.get(b.id) : old.indexOf(a) - old.indexOf(b))); }
                if (tool.ro) { toast(T('Mode consultation : la vue ne peut pas être changée.')); return; } tool.set(s); }
        });
    }

    /* ═════════════ ⤓ exporter les données : GeoJSON, KML, GPX, CSV, GeoPackage ═════════════ */
    const FORMATS = [['geojson', 'GeoJSON (.geojson)', 'application/geo+json'], ['kml', 'KML (Google Earth, .kml)', 'application/vnd.google-earth.kml+xml'], ['gpx', 'GPX (GPS, .gpx)', 'application/gpx+xml'], ['csv', 'CSV (tableur, .csv)', 'text/csv'], ['gpkg', 'GeoPackage (QGIS, .gpkg)', 'application/geopackage+sqlite3']];
    function save(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
    const fileName = s => (String(s || 'carte').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'carte');
    async function exportData(spec, {tool} = {}) {
        tool = tool || cur(); if (!tool) return;
        const layers = spec.layers.filter(L => ['source', 'points', 'heat', 'hex'].includes(L.type));
        if (!layers.length) { toast(T('Aucun calque de données à exporter.')); return; }
        const body = `<div class="clo-grid"><label>${esc(T('Format'))}<select name="fmt">${FORMATS.map(([k, l]) => `<option value="${k}">${esc(T(l))}</option>`).join('')}</select></label></div>
            <fieldset class="clo-fs"><legend>${esc(T('Calques'))}</legend>${layers.map(L => `<label class="cl-chk"><input type="checkbox" name="l_${esc(L.id)}"${L.visible !== false ? ' checked' : ''}> ${esc(layerName(L))}</label>`).join('')}</fieldset>
            <label class="cl-chk"><input type="checkbox" name="hideLiving" checked disabled> ${esc(T('Sans les personnes vivantes, peut-être vivantes ou confidentielles (toujours)'))}</label>
            <p class="cl-mini">${esc(T('Le fichier est fabriqué sur l’ordinateur et enregistré dans tes téléchargements : rien n’est envoyé.'))}</p>`;
        dlg(T('⤓ Exporter les données'), body, {ok: T('Exporter'), onOk: async el => {
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()), chosen = layers.filter(L => f['l_' + L.id] === 'on'); if (!chosen.length) throw new Error(T('Coche au moins un calque.'));
            const out = [], clean = ext.carteLibreExport?.cleanData;
            for (const L of chosen) { let fc = await fcOf(tool, L.id); fc = calcFilter(fc, L); if (clean) { const r = await clean({[L.id]: fc}, {hideLiving: true}); fc = r?.data?.[L.id] || fc; }
                fc = FC(fc.features.filter(x => !x.properties?.private && !x.properties?.living && !x.properties?.vivant)); out.push({name: layerName(L), fc}); }
            const nm = fileName(spec.title || out[0].name), F = FORMATS.find(x => x[0] === f.fmt) || FORMATS[0];
            const data = f.fmt === 'kml' ? S().toKML(out, spec.title || '') : f.fmt === 'gpx' ? S().toGPX(out) : f.fmt === 'csv' ? S().toCSV(out) : f.fmt === 'gpkg' ? S().toGPKG(out) : S().toGeoJSON(out);
            save(new Blob([data], {type: F[2]}), `${nm}.${f.fmt}`); toast(T('✓ Fichier exporté : {n}', {n: `${nm}.${f.fmt}`}) + (data.lost?.length ? ` ⚠ ${data.lost.join(' ; ')}` : '')); return true;
        }});
    }

    /* ═════════════ le panneau du calque : data-sig-k (valeurs) et data-sig-cmd (boutons) ═════════════ */
    const SAFE_KEY = k => !/(^|\.)(__proto__|constructor|prototype)(\.|$)/.test(k);
    function setPath(o, path, v) { const ks = path.split('.'); let x = o; for (let i = 0; i < ks.length - 1; i++) { const k = /^\d+$/.test(ks[i]) ? Number(ks[i]) : ks[i]; if (x[k] == null || typeof x[k] !== 'object') x[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[k]; } const last = ks[ks.length - 1]; if (v === undefined) delete x[last]; else x[last] = v; }
    function onPanelChange(e) {
        const inp = e.target.closest?.('[data-sig-k]'); if (!inp) return; const tool = cur(); if (!tool || tool.ro || !tool.el.contains(inp)) return;
        const k = inp.dataset.sigK; if (!SAFE_KEY(k)) return;
        let v = inp.type === 'checkbox' ? inp.checked : inp.value; if (inp.dataset.num && !(inp.type === 'checkbox')) v = v === '' ? undefined : Number(v);
        if (typeof v === 'string') v = v.slice(0, 300);
        const s = tool.spec();
        if (k.startsWith('spec.')) setPath(s, k.slice(5), v);
        else { const L = s.layers.find(x => x.id === tool.sel()); if (!L) return; if (k === 'group') { if (String(v || '').trim()) L.group = String(v).split('/').map(x => x.trim()).filter(Boolean).slice(0, 5).join(' / ').slice(0, 120); else delete L.group; } else setPath(L, k, v === '' && k !== 'style.rules' && !/\.when$/.test(k) ? undefined : v); }
        tool.set(s);
    }
    function onPanelCmd(e) {
        const b = e.target.closest?.('[data-sig-cmd]'); if (!b) return; const tool = cur(); if (!tool || !tool.el.contains(b)) return; e.preventDefault();
        const c = b.dataset.sigCmd, s = tool.spec(), L = s.layers.find(x => x.id === tool.sel());
        if (c === 'georef') return openGeoref(tool, L?.id);
        if (tool.ro || !L) return;
        if (c === 'rule-add') { L.style = L.style || {}; const r = Array.isArray(L.style.rules) ? L.style.rules : []; r.push({when: '', color: PAL[r.length % PAL.length]}); L.style.rules = r; }
        else if (c === 'rule-del') { const r = Array.isArray(L.style?.rules) ? L.style.rules : []; r.splice(Number(b.dataset.i), 1); if (r.length) L.style.rules = r; else delete L.style.rules; }
        else if (c === 'zoom-here') { L.style = {...L.style, minZoom: Math.floor(S().zoomOf(s))}; }
        else if (c === 'model-save') { const nm = tool.el.querySelector('[data-sig-model-name]')?.value.trim(); S().saveModel(L, nm); toast(T('✓ Modèle de style gardé (pour toutes tes cartes)')); tool.redraw(); return; }
        else if (c === 'model-apply') { const m = S().models().find(x => x.key === b.dataset.key); if (!m) return; L.style = {...L.style, ...clone(m.style)}; }
        else if (c === 'model-del') { const old = S().dropModel(b.dataset.key); tool.redraw(); if (A().undoToast) A().undoToast(T('Modèle retiré'), {undo: () => { S().restoreModels(old); tool.redraw(); }}); return; }
        else return;
        tool.set(s);
    }

    /* ═════════════ 🗂 calques groupés : un titre par groupe dans la liste, 👁 pour tout le groupe ═════════════ */
    function decorateGroups(tool) {
        const ul = tool.el.querySelector('[data-cl-lay]'); if (!ul) return; ul.querySelectorAll('li.sig-grp').forEach(x => x.remove());
        const s = tool.spec(), byId = new Map(s.layers.map(L => [L.id, L])); let last = null;
        const inG = (L, p) => L.group === p || String(L.group || '').startsWith(p + ' / '); // un groupe dans un groupe s'écrit « Fond / Eau »
        ul.querySelectorAll('li[data-cl-li]').forEach(li => { const L = byId.get(li.dataset.clLi), g = L?.group || null; li.classList.toggle('sig-in-grp', !!g);
            const parts = g ? g.split(' / ') : [], old = last ? last.split(' / ') : []; li.dataset.sigDepth = Math.min(5, parts.length);
            let same = true; parts.forEach((nm, k) => { same = same && old[k] === nm; if (same) return; const p = parts.slice(0, k + 1).join(' / '), members = s.layers.filter(x => inG(x, p)), on = members.some(x => x.visible !== false), h = document.createElement('li'); h.className = 'sig-grp'; h.dataset.sigGroup = p; h.dataset.sigDepth = Math.min(5, k);
                h.innerHTML = `<button type="button" class="cl-ib${on ? '' : ' is-off'}" data-sig-geye aria-pressed="${on}" aria-label="${esc(T('Afficher / cacher le groupe « {g} »', {g: p}))}"${tool.ro ? ' disabled' : ''}>👁</button><span>🗂 ${esc(nm)}</span><span class="cl-mini">${members.length}</span>`; li.before(h); });
            last = g; });
    }
    function onGroupEye(e) { const b = e.target.closest?.('[data-sig-geye]'); if (!b) return; const tool = cur(); if (!tool || tool.ro) return; const g = b.closest('[data-sig-group]').dataset.sigGroup, s = tool.spec(), inG = L => L.group === g || String(L.group || '').startsWith(g + ' / '), on = s.layers.some(L => inG(L) && L.visible !== false); s.layers.forEach(L => { if (inG(L)) L.visible = !on; }); tool.set(s); }

    /* ═════════════ enregistrements ═════════════ */
    const TOOLS = [
        ['sig-draw', '✏', 'Dessiner à la main…', 'points, traits, zones, avec leurs champs ; aimantation', t => openDraw(t)],
        ['sig-measure', '📏', 'Règle et surface…', 'distances et surfaces sur la Terre ronde', t => openMeasure(t)],
        ['sig-table', '🧾', 'Table des entités…', 'trier, chercher, colonnes calculées, sélection avec la carte', t => openTable(t)],
        ['sig-query', '❓', 'Sélection par question…', 'ex. : métier = tisserand et année < 1800', t => openTable(t, {focusQuery: true})],
        ['sig-count', '🧮', 'Compter les points dans chaque zone…', 'nombre, somme, moyenne par zone', t => analysis(t, 'count')],
        ['sig-near', '🎯', 'Le plus proche…', 'de chaque point vers le plus proche, avec la distance', t => analysis(t, 'near')],
        ['sig-voronoi', '⬡', 'Zones d’influence (Voronoï)…', 'les endroits plus proches de chaque point', t => analysis(t, 'voronoi')],
        ['sig-hull', '◯', 'Enveloppe et centre…', 'la forme qui entoure des points ; leur centre', t => analysis(t, 'hull')],
        ['sig-georef', '🗺', 'Caler une vieille carte scannée…', '3 ou 4 repères image ↔ carte', t => openGeoref(t)],
        ['sig-relief', '⛰', 'Relief ombré et courbes de niveau…', 'depuis un fichier d’altitude (ASC, GeoTIFF)', t => openRelief(t)],
        ['sig-cadastre', '📜', 'Cadastre ancien et parcellaire…', 'tes fichiers de parcelles, un plan napoléonien ; ↗ où les trouver', t => openCadastre(t)],
        ['sig-curtain', '◧', 'Rideau avant / après…', 'comparer deux calques en glissant une poignée', t => openCurtain(t)],
        ['sig-views', '🔖', 'Vues enregistrées…', 'garder un cadre et ses calques visibles, y revenir', t => openViews(t)],
    ];
    const extra = [];
    function install() {
        const CL = C(); if (!CL?.addHook || !S() || install.done) return !!install.done; install.done = true;
        CL.addHook('addItem', {key: 'sig-extract', icon: '✂', label: 'Extrait d’une carte…', help: 'un morceau d’une carte de l’app : un rectangle ou un lieu', top: true, run: tool => openExtract(tool)});
        CL.addHook('addItem', {key: 'sig-city', icon: '🏙', label: 'Une ville, ce que je veux…', help: 'la limite, les rues, l’eau, les parcs… d’une commune', top: true, run: tool => openCity(tool)});
        CL.addHook('addItem', {key: 'sig-contours', icon: '🗺', label: 'Contours de communes…', help: 'celles que tu choisis, ou toutes celles du cadre', top: true, run: tool => openContours(tool)});
        CL.registerTool('sig-lock', {label: 'Bloquer / débloquer la vue', icon: '🔒', hint: 'la molette et le glisser ne bougent plus la carte', run: (spec, {tool}) => { tool?.el.querySelector('[data-cl-cmd="lockview"]')?.click(); return null; }});
        TOOLS.forEach(([k, icon, label, hint, fn]) => CL.registerTool(k, {label, icon, hint, run: (spec, {tool}) => { if (tool) fn(tool); return null; }}));
        CL.registerExporter('sig-data', {label: 'Données : GeoJSON, KML, GPX, CSV, GeoPackage…', icon: '🗂', hint: 'pour QGIS, Google Earth, un GPS, un tableur', run: (spec, o) => exportData(spec, o)});
        CL.addHook('command', ['sig-table', tool => openTable(tool)]);
        CL.addHook('layerAction', {key: 'sig-table', icon: '🧾', label: 'Table des entités'});
        CL.hooks.filter.unshift(calcFilter);
        CL.addHook('draw', tool => { redrawOver(tool); decorateGroups(tool); if (stOf(tool).dock) layoutDock(tool); });
        document.addEventListener('change', onPanelChange); document.addEventListener('click', onPanelCmd); document.addEventListener('click', onGroupEye);
        extra.forEach(fn => { try { fn(CL); } catch (e) { console.error(e); } });
        return true;
    }
    const api = {openExtract, openCity, openContours, openDraw, openMeasure, openTable, analysis, openGeoref, openRelief, openCadastre, openCurtain, openViews, exportData, calcFilter, classRules, places, findPlaces, zoneGeom, addLayers, install, state: stOf, _extra: extra,
        dock, closeDock, layoutDock, startMode, redrawOver, fcOf, layerOpts, dataLayers, geomKinds};
    ext.carteLibreSigUi = api;
    if (!install()) { document.addEventListener('lcnda:carte-libre-ready', install, {once: true}); document.addEventListener('DOMContentLoaded', () => install()); }
})();
