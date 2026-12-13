/**
 * 🖌 Cartes à dessiner (heritage-carte-libre*.js) — ajouts v2b, branchés par l'API du moteur (registerSource, registerTool,
 * registerExporter, addHook filter / overlay / panel / command) :
 *  93 🌐 mes fonds WMS ou XYZ : une adresse saisie, la source à citer (obligatoire), l'avertissement de licence ; jamais en kiosque.
 *     Les XYZ passent par la liste existante (ext.userTiles, Réglages → Fonds de cartes : existait déjà, sans mention de source) ;
 *     les WMS sont ajoutés au registre commun (ext.mapBackgrounds) : ils servent donc aussi dans la Carte et partout ;
 *     calque « Fond de la liste commune » (source v2b-fond) : n'importe quel fond de la liste commune, calé sur le cadre ;
 *  94 🔗 joindre un tableau (CSV, TSV, XLSX, ODS lus sur l'ordinateur, ou un classeur du Tableur de l'app) aux zones d'un calque
 *     par une colonne commune (nom ou code) ; les colonnes jointes servent à colorer (style.valueBy) ;
 *  95 ⊕ regrouper les points proches (rayon en pixels, nombre écrit sur la pastille) ;
 *  96 ◔ camemberts par zone : les points d'un calque par catégorie, ou des colonnes chiffrées (jointes) ;
 *  97 📖 carte-récit : des étapes (titre, texte, cadrage) qui défilent ; lecture plein écran, ou page HTML à part (sans script).
 *  + 📐 « Améliorer dans l'atelier de mise en page » et 🧩 impression en plusieurs feuilles (heritage-carte-v2b.js).
 * Réglages : genealogie-outils-v2b (.libre), genealogie-tile-wms. Textes : assets/i18n/src/outils-v2b.tsv. Essai : tests/test-outils-v2b.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A()?.toast?.(...a);
    const num = (v, d = 0) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d; };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const f1 = v => Math.round(v * 10) / 10;
    const kiosk = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || A()?.state?.kiosk); // mode consultation / invité du réseau (lecture seule)
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const keyOf = v => { const s = fold(v).replace(/\s+/g, ' '); return /^\d+$/.test(s) ? s.replace(/^0+(?=\d)/, '') : s; };
    const PKEY = 'genealogie-outils-v2b', WKEY = 'genealogie-tile-wms';
    const readJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const writeJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const pref = () => { const p = readJ(PKEY, {}); return p && typeof p.libre === 'object' && p.libre ? p.libre : {}; };
    const setPref = v => { const p = readJ(PKEY, {}) || {}; p.libre = {...(p.libre || {}), ...v}; writeJ(PKEY, p); };
    const lbl = (text, field) => `<label class="v2b-f"><span>${esc(T(text))}</span>${field}</label>`;
    const opts = (list, cur) => list.map(([k, l]) => `<option value="${esc(k)}" ${String(cur) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('');
    const PAL = ['#2f6fdf', '#d9534f', '#2e9d5b', '#e08a1e', '#8a4fd0', '#1aa3a3', '#c2185b', '#7a6243'];
    const undo = (msg, fn) => (A()?.undoToast ? A().undoToast(msg, {undo: fn}) : toast(msg));

    /* ═════════ 93 🌐 mes fonds WMS / XYZ ═════════ */
    const wmsList = () => { const v = readJ(WKEY, []); return Array.isArray(v) ? v.filter(x => x && /^uw_[a-z0-9]{3,16}$/.test(x.id) && /^https:\/\//.test(x.base || '')) : []; };
    const bbox3857 = (z, x, y) => { const R = 20037508.342789244, s = 2 * R / 2 ** z; return [-R + x * s, R - (y + 1) * s, -R + (x + 1) * s, R - y * s].map(v => v.toFixed(2)).join(','); };
    const RESERVED = /^(service|request|version|layers|styles|crs|srs|bbox|width|height|format|transparent)$/i;
    /** une adresse de service WMS acceptable ? → '' si oui, sinon la raison */
    function checkWms(base, layer) {
        const u = String(base || '').trim();
        if (!/^https:\/\/[^\s/?#]+\.[^\s/?#]+(\/[^\s#]*)?$/i.test(u)) return T('L’adresse doit commencer par https:// et viser un site.');
        if (/[{}<>"']/.test(u)) return T('Cette adresse contient des caractères refusés.');
        if (/[?&](api_?key|key|access_token|token|apikey)=/i.test(u)) return T('Cette adresse contient une clé : l’app n’en garde pas (elle se lirait en clair). Choisis un fond sans clé.');
        if (!/^[\w:.,\- ]{1,120}$/.test(String(layer || '').trim())) return T('Indique le nom de la couche (LAYERS), sans caractères spéciaux.');
        return '';
    }
    function wmsUrl(w, z, x, y) {
        if (kiosk()) return '';
        let base = w.base; const [path, q = ''] = base.split('?'); const keep = q.split('&').filter(p => p && !RESERVED.test(p.split('=')[0]));
        base = path + '?' + [...keep, 'SERVICE=WMS', 'REQUEST=GetMap', 'VERSION=1.3.0', `LAYERS=${encodeURIComponent(w.layer)}`, 'STYLES=', 'CRS=EPSG:3857', `BBOX=${bbox3857(z, x, y)}`, 'WIDTH=256', 'HEIGHT=256', `FORMAT=${w.fmt === 'jpeg' ? 'image/jpeg' : 'image/png'}`, 'TRANSPARENT=TRUE'].join('&');
        return base;
    }
    function registerWms() {
        const L = wmsList(); ext.mapBackgrounds = ext.mapBackgrounds || {}; ext.tileCategories = ext.tileCategories || [];
        Object.keys(ext.mapBackgrounds).filter(k => /^uw_/.test(k) && !L.some(w => w.id === k)).forEach(k => { ext.mapBackgrounds[k] = {label: ext.mapBackgrounds[k].label, url: () => ''}; });
        L.forEach(w => { ext.mapBackgrounds[w.id] = {label: w.label, url: (z, x, y) => wmsUrl(w, z, x, y), attr: w.attr, wms: true}; });
        let c = ext.tileCategories.find(x => x.id === 'mine_wms'); if (!c && L.length) { c = {id: 'mine_wms', label: T('Mes fonds WMS'), items: []}; ext.tileCategories.push(c); }
        if (c) c.items = L.map(w => [w.id, w.label]);
    }
    const attrOf = bg => { const w = wmsList().find(x => x.id === bg); if (w) return w.attr; const a = pref().attr?.[bg]; if (a) return a; const f = ext.fondsLibres?.attributionOf?.(bg); return Array.isArray(f) ? f[0] : (typeof f === 'string' ? f : ''); };
    function fondsDialog() {
        if (kiosk()) return toast(T('En kiosque, on ne peut pas ajouter de fond de carte.'), 'error');
        const paint = () => { const W = wmsList(), X = ext.userTiles?.list?.() || [], at = pref().attr || {};
            return [...W.map(w => ({id: w.id, label: w.label, url: w.base, attr: w.attr, kind: 'WMS'})), ...X.map(u => ({id: u.id, label: u.label, url: u.url, attr: at[u.id] || '', kind: 'XYZ'}))]; };
        const listHtml = () => { const L = paint(); return L.length ? `<ul class="v2b-list">${L.map(x => `<li><b>${esc(x.label)}</b> <small class="muted">${esc(x.kind)}</small><small class="v2b-url">${esc(x.url)}</small><small>${x.attr ? `© ${esc(x.attr)}` : `⚠️ ${esc(T('Source à citer non renseignée'))}`}</small><button type="button" class="button small secondary danger" data-v2b-del="${esc(x.id)}">🗑 ${esc(T('Retirer'))}</button></li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucun fond à toi pour l’instant.'))}`; };
        ext.openDialog({eyebrow: T('CARTES À DESSINER'), title: `🌐 ${T('Mes fonds WMS ou XYZ')}`, submitLabel: T('Ajouter le fond'), wide: true,
            body: `<div class="v2b-form"><p class="muted">${esc(T('Un fond venu d’un autre site, par son adresse : un service WMS (couche à nommer) ou des tuiles XYZ ({z}/{x}/{y}). Il rejoint la liste commune des fonds : Carte, Cartes à dessiner et les autres cartes.'))}</p>
                <p class="v2b-warn">⚠️ ${esc(T('Vérifie la licence du site : beaucoup de services interdisent la copie ou demandent une mention. La source que tu écris ici s’affiche sur la carte. Rien d’autre que les tuiles visibles n’est demandé, et jamais de nom ni de personne.'))}</p>
                <div data-v2b-list>${listHtml()}</div>
                <div class="v2b-grid">${lbl('Sorte', `<select name="kind">${opts([['wms', 'WMS (service de cartes)'], ['xyz', 'Tuiles XYZ']], 'wms')}</select>`)}${lbl('Nom', '<input name="label" maxlength="80" placeholder="ex. Carte géologique">')}</div>
                ${lbl('Adresse', '<input name="url" maxlength="500" placeholder="https://…/wms ou https://…/{z}/{x}/{y}.png">')}
                <div class="v2b-grid" data-v2b-wms>${lbl('Couche (LAYERS)', '<input name="layer" maxlength="120" placeholder="ex. GEOLOGIE">')}${lbl('Format', `<select name="fmt">${opts([['png', 'PNG (transparent)'], ['jpeg', 'JPEG']], 'png')}</select>`)}</div>
                ${lbl('Source à citer (écrite sur la carte)', '<input name="attr" maxlength="160" placeholder="© … — licence …">')}
                <label class="checkbox-line"><input type="checkbox" name="ok"> ${esc(T('J’ai lu les conditions du site : cet usage est permis et je cite la source.'))}</label>
                <div class="v2b-row"><button type="button" class="button small secondary" data-v2b-try>👁 ${esc(T('Essayer'))}</button><span class="muted small" data-v2b-msg></span><img data-v2b-img alt="" hidden width="96" height="96"></div></div>`,
            onOpen: dg => { const f = dg.querySelector('form'), $ = s => dg.querySelector(s);
                f.kind.addEventListener('change', () => { $('[data-v2b-wms]').hidden = f.kind.value !== 'wms'; });
                dg.addEventListener('click', e => {
                    const del = e.target.closest('[data-v2b-del]');
                    if (del) { const id = del.dataset.v2bDel, W = wmsList(), w = W.find(x => x.id === id);
                        if (w) { writeJ(WKEY, W.filter(x => x.id !== id)); registerWms(); undo(T('Fond « {n} » retiré', {n: w.label}), () => { writeJ(WKEY, [...wmsList(), w]); registerWms(); }); }
                        else if (ext.userTiles?.remove) { const r = ext.userTiles.remove(id); undo(T('Fond « {n} » retiré', {n: r.gone?.label || ''}), () => r.undo()); }
                        $('[data-v2b-list]').innerHTML = listHtml(); return; }
                    if (e.target.closest('[data-v2b-try]')) { const msg = $('[data-v2b-msg]'), img = $('[data-v2b-img]'), why = f.kind.value === 'wms' ? checkWms(f.url.value, f.layer.value) : (ext.userTiles?.check?.(f.url.value) || '');
                        if (why) { msg.textContent = '⛔ ' + why; img.hidden = true; return; }
                        const src = f.kind.value === 'wms' ? wmsUrl({base: f.url.value.trim(), layer: f.layer.value.trim(), fmt: f.fmt.value}, 5, 16, 11) : f.url.value.trim().replace('{z}', '5').replace('{x}', '16').replace('{-y}', '20').replace('{y}', '11').replace('{s}', 'a');
                        msg.textContent = T('Chargement d’une tuile…'); img.onload = () => { msg.textContent = '✓ ' + T('La tuile s’affiche.'); img.hidden = false; }; img.onerror = () => { msg.textContent = '⛔ ' + T('Aucune tuile : vérifie l’adresse (ou le site refuse).'); img.hidden = true; }; img.referrerPolicy = 'no-referrer'; img.src = src; }
                }); },
            onSubmit: f => {
                const kind = f.kind.value, label = String(f.label.value || '').trim().slice(0, 80) || T('Mon fond de carte'), url = String(f.url.value || '').trim(), attr = String(f.attr.value || '').trim().replace(/[<>]/g, '').slice(0, 160);
                if (!attr) { UI()?.fail?.(f.attr, T('Écris la source à citer : elle s’affiche sur la carte.')); return false; }
                if (!f.ok.checked) { UI()?.fail?.(f.ok, T('Coche pour confirmer que la licence le permet.')); return false; }
                if (kind === 'wms') { const why = checkWms(url, f.layer.value); if (why) { UI()?.fail?.(f.url, why); return false; }
                    const w = {id: 'uw_' + Date.now().toString(36), label, base: url, layer: String(f.layer.value).trim(), fmt: f.fmt.value === 'jpeg' ? 'jpeg' : 'png', attr};
                    writeJ(WKEY, [...wmsList(), w].slice(-40)); registerWms(); undo(T('Fond « {n} » ajouté', {n: label}), () => { writeJ(WKEY, wmsList().filter(x => x.id !== w.id)); registerWms(); }); return; }
                if (!ext.userTiles?.add) { toast(T('La liste des fonds n’est pas chargée.'), 'error'); return false; }
                try { const it = ext.userTiles.add({label, url, sub: ''}); setPref({attr: {...(pref().attr || {}), [it.id]: attr}}); undo(T('Fond « {n} » ajouté', {n: label}), () => ext.userTiles.remove(it.id)); }
                catch (e) { UI()?.fail?.(f.url, e.message); return false; }
            }});
    }
    /* le calque « Fond de la liste commune » : les tuiles du fond choisi qui couvrent le cadre */
    const fondChoices = () => { const cats = A()?.orderedTileCategories?.(false) || []; const out = []; cats.forEach(c => (c.items || []).forEach(([k, l]) => { if (!['grid', 'color'].includes(k) && !out.some(x => x[0] === k)) out.push([k, l]); })); return out.length ? out : [['osm', 'OpenStreetMap']]; };
    function tilesFor(bbox, width, bg) {
        const [w, s, e, n] = bbox, X = lon => (lon + 180) / 360, Y = lat => { const r = clamp(lat, -85, 85) * Math.PI / 180; return (1 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / Math.PI) / 2; };
        const lon = (x, z) => x / 2 ** z * 360 - 180, lat = (y, z) => { const m = Math.PI - 2 * Math.PI * y / 2 ** z; return 180 / Math.PI * Math.atan(Math.sinh(m)); };
        let z = clamp(Math.round(Math.log2(Math.max(256, width) / ((X(e) - X(w)) * 256))), 1, 18);
        const cnt = zz => { const k = 2 ** zz; return (Math.floor(X(e) * k) - Math.floor(X(w) * k) + 1) * (Math.floor(Y(s) * k) - Math.floor(Y(n) * k) + 1); };
        while (z > 1 && cnt(z) > 64) z--;
        const k = 2 ** z, out = [];
        for (let x = Math.floor(X(w) * k); x <= Math.floor(X(e) * k); x++) for (let y = Math.floor(Y(n) * k); y <= Math.floor(Y(s) * k); y++) {
            if (y < 0 || y >= k) continue; const href = A()?.mapTileUrl ? A().mapTileUrl(bg, z, ((x % k) + k) % k, y) : ''; if (href) out.push({z, x, y, href, bbox: [lon(x, z), lat(y + 1, z), lon(x + 1, z), lat(y, z)]}); }
        return {z, tiles: out};
    }
    const fondSource = {label: 'Fond de la liste commune (dont mes WMS / XYZ)', group: 'Fonds de carte', needsNet: true, bbox: true, kind: 'image', attribution: '', licence: '',
        options: {bg: {label: 'Fond', get choices() { return fondChoices(); }, def: 'osm'}},
        async load(ctx = {}) {
            const FC = (f, x) => ({type: 'FeatureCollection', features: f, ...x}), b = ctx.bbox, bg = String(ctx.params?.bg || 'osm');
            if (!Array.isArray(b) || b.length !== 4) return FC([], {notice: T('Choisis d’abord la ville ou le cadre de la carte.')});
            if (kiosk() && /^u[w_]/.test(bg)) return FC([], {notice: T('En kiosque, les fonds ajoutés à la main ne sont pas montrés.')});
            const t = tilesFor(b, Number(ctx.width || ctx.spec?.view?.width) || 1024, bg), at = attrOf(bg);
            return FC([], {image: {kind: 'tiles', bg, label: fondChoices().find(x => x[0] === bg)?.[1] || bg, z: t.z, tiles: t.tiles, attribution: at}, attribution: at || ''});
        }};

    /* ═════════ données vues au dessin (pour les crochets overlay) ═════════ */
    const seen = new WeakMap(); // spec (normalisée, celle du dessin) → {dataOf, fc: {idCalque: FC}, clusters: {idCalque: [...]}}
    const stash = spec => { let s = seen.get(spec); if (!s) { s = {fc: {}, clusters: {}, dataOf: null}; seen.set(spec, s); } return s; };
    const isPoly = f => /Polygon$/.test(f?.geometry?.type || '');
    const isPt = f => f?.geometry?.type === 'Point';

    /* 94 🔗 la jointure, appliquée au dessin ; 95 ⊕ le regroupement */
    function filter(fc, L, ctx) {
        const spec = ctx?.spec; if (!spec || !fc) return null;
        const s = stash(spec); if (ctx.dataOf) s.dataOf = ctx.dataOf;
        let out = fc;
        const J = L.style?.v2bJoin;
        if (J && J.rows && J.key) { out = {...out, features: out.features.map(f => { const jk = keyOf(f.properties?.[J.key]), r = Object.hasOwn(J.rows, jk) ? J.rows[jk] : null; if (!Array.isArray(r)) return f; const add = {}; J.cols.forEach((c, i) => { const v = r[i], nv = String(v).replace(/[\s\u202f\u00a0]/g, '').replace(',', '.'); add[c] = v !== '' && /^-?[\d\s\u202f\u00a0.,]+$/.test(String(v)) && Number.isFinite(+nv) ? +nv : v; }); return {...f, properties: {...(f.properties || {}), ...add, _v2bJoined: true}}; })}; }
        s.fc[L.id] = out;
        const R = num(L.style?.v2bCluster, 0);
        if (R > 0 && out.features.length > 1 && out.features.filter(isPt).length >= out.features.length * .8 && ext.carteLibre?.project) {
            const pr = ext.carteLibre.project(spec.view.bbox, spec.view.width, spec.view.height, spec.view.projection), cells = new Map(), cl = [];
            const pts = out.features.filter(isPt).map(f => ({f, p: pr.p(...f.geometry.coordinates), n: Number(f.properties?.n) || 1})).sort((a, b) => b.n - a.n);
            pts.forEach(q => { const gx = Math.floor(q.p[0] / R), gy = Math.floor(q.p[1] / R); let hit = null;
                for (let i = -1; i <= 1 && !hit; i++) for (let j = -1; j <= 1 && !hit; j++) (cells.get(`${gx + i},${gy + j}`) || []).some(c => { if (Math.hypot(c.p[0] - q.p[0], c.p[1] - q.p[1]) <= R) { hit = c; return true; } return false; });
                if (hit) { hit.m.push(q); hit.n += q.n; } else { const c = {p: q.p, m: [q], n: q.n}; cl.push(c); const k = `${gx},${gy}`; cells.set(k, [...(cells.get(k) || []), c]); } });
            s.clusters[L.id] = cl.filter(c => c.m.length > 1).map(c => ({lonlat: c.m[0].f.geometry.coordinates, count: c.m.length, n: c.n}));
            out = {...out, features: [...cl.map(c => { const head = c.m[0].f; return c.m.length === 1 ? head : {...head, properties: {...(head.properties || {}), n: c.n, _v2bN: c.m.length, name: T('{n} points regroupés', {n: c.m.length})}}; }), ...out.features.filter(f => !isPt(f))]};
        } else delete s.clusters[L.id];
        return out;
    }

    /* 96 ◔ camemberts */
    const ringsOf = g => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
    const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi || 1e-12) + xi) c = !c; } return c; };
    const inPoly = (pt, g) => ringsOf(g).some(pg => inRing(pt[0], pt[1], pg[0]) && !pg.slice(1).some(h => inRing(pt[0], pt[1], h)));
    const bboxOf = g => { let w = 180, s = 90, e = -180, n = -90; ringsOf(g).forEach(pg => (pg[0] || []).forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); })); return [w, s, e, n]; };
    function centroid(g, pr) { let best = null, ba = -1; ringsOf(g).forEach(pg => { const r = (pg[0] || []).map(c => pr.p(c[0], c[1])); let a = 0, cx = 0, cy = 0; for (let i = 0; i < r.length; i++) { const [x0, y0] = r[i], [x1, y1] = r[(i + 1) % r.length], k = x0 * y1 - x1 * y0; a += k; cx += (x0 + x1) * k; cy += (y0 + y1) * k; } if (Math.abs(a) > ba) { ba = Math.abs(a); best = a ? [cx / (3 * a), cy / (3 * a)] : r[0]; } }); return best; }
    function pieSvg(cx, cy, r, parts, colors, th) {
        const tot = parts.reduce((a, b) => a + b, 0); if (!(tot > 0)) return '';
        let a0 = -Math.PI / 2, s = ''; const nz = parts.filter(v => v > 0).length;
        if (nz === 1) { const i = parts.findIndex(v => v > 0); return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${colors[i]}" stroke="${esc(th.bg || '#fff')}" stroke-width="1"/>`; }
        parts.forEach((v, i) => { if (!(v > 0)) return; const a1 = a0 + v / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
            s += `<path d="M${f1(cx)} ${f1(cy)}L${f1(cx + r * Math.cos(a0))} ${f1(cy + r * Math.sin(a0))}A${f1(r)} ${f1(r)} 0 ${big} 1 ${f1(cx + r * Math.cos(a1))} ${f1(cy + r * Math.sin(a1))}Z" fill="${colors[i]}" stroke="${esc(th.bg || '#fff')}" stroke-width="1"/>`; a0 = a1; });
        return s;
    }
    function piesData(spec) {
        const P = spec.v2bPies; if (!P?.zone) return null; const s = seen.get(spec); if (!s) return null;
        const Z = s.fc[P.zone] || s.dataOf?.(P.zone); if (!Z?.features) return null;
        const zones = Z.features.filter(isPoly); if (!zones.length) return null;
        let cats = [], rows = [];
        if (P.mode === 'cols') { cats = (P.cols || []).slice(0, 8); rows = zones.map(z => ({z, parts: cats.map(c => Math.max(0, num(z.properties?.[c], 0)))})); }
        else { const pts = (s.dataOf?.(P.pts) || s.fc[P.pts])?.features?.filter(isPt) || []; const prop = P.prop || 'cat', count = new Map();
            pts.forEach(f => { const v = String(f.properties?.[prop] ?? '').trim() || T('Autres'); count.set(v, (count.get(v) || 0) + (Number(f.properties?.n) || 1)); });
            cats = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x[0]); const other = count.size > cats.length;
            if (other) cats.push(T('Autres'));
            rows = zones.map(z => { const bb = bboxOf(z.geometry), parts = cats.map(() => 0);
                pts.forEach(f => { const c = f.geometry.coordinates; if (c[0] < bb[0] || c[0] > bb[2] || c[1] < bb[1] || c[1] > bb[3] || !inPoly(c, z.geometry)) return; const v = String(f.properties?.[prop] ?? '').trim() || T('Autres'); let i = cats.indexOf(v); if (i < 0) i = cats.length - 1; parts[i] += Number(f.properties?.n) || 1; });
                return {z, parts}; }); }
        return {cats, rows: rows.filter(r => r.parts.some(v => v > 0))};
    }
    function overlay(spec, {pr, th, W, H}) {
        let out = '';
        // 95 : le nombre de points regroupés, sur chaque pastille
        const s = seen.get(spec);
        if (s) Object.entries(s.clusters).forEach(([lid, list]) => { const L = spec.layers.find(x => x.id === lid); if (!L || L.visible === false || L.style?.v2bBadge === false) return;
            list.forEach(c => { const [x, y] = pr.p(c.lonlat[0], c.lonlat[1]); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return; const r = 7 + Math.log2(c.count) * 2.2;
                out += `<g data-v2b-cluster="${c.count}"><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${esc(L.style?.color || th.acc || '#055dff')}" stroke="${esc(th.bg || '#fff')}" stroke-width="1.6"/><text x="${f1(x)}" y="${f1(y + 3.6)}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${f1(clamp(r * .95, 9, 16))}" font-weight="700" fill="#ffffff">${c.count}</text></g>`; }); });
        // 96 : les camemberts et leur légende
        const P = spec.v2bPies, D = P ? piesData(spec) : null;
        if (D && D.rows.length) {
            const colors = D.cats.map((c, i) => (P.colors?.[c] && /^#[0-9a-f]{6}$/i.test(P.colors[c]) ? P.colors[c] : PAL[i % PAL.length])), mx = Math.max(1, ...D.rows.map(r => r.parts.reduce((a, b) => a + b, 0))), R = clamp(num(P.r, 22), 6, 80);
            let g = '';
            D.rows.forEach(({z, parts}) => { const c = centroid(z.geometry, pr); if (!c) return; const tot = parts.reduce((a, b) => a + b, 0), r = P.fixed ? R : Math.max(4, R * Math.sqrt(tot / mx));
                g += `<g><title>${esc(String(z.properties?.name ?? z.properties?.nom ?? ''))} : ${esc(D.cats.map((cat, i) => `${cat} ${parts[i]}`).join(', '))}</title>${pieSvg(c[0], c[1], r, parts, colors, th)}</g>`; });
            out += `<g data-v2b-pies="${D.rows.length}">${g}</g>`;
            if (P.legend !== false) { const x = num(P.lx, 22), y = num(P.ly, 74), lh = 16 * D.cats.length + 26, lw = Math.max(110, ...D.cats.map(c => String(c).length * 6.4 + 34));
                out += `<g data-v2b-pielegend="1" transform="translate(${f1(x)} ${f1(y)})"><rect x="-8" y="0" width="${f1(lw)}" height="${f1(lh)}" fill="${esc(th.bg || '#fff')}" fill-opacity=".92" stroke="${esc(th.ink || '#111')}"/><text x="0" y="15" font-family="system-ui,sans-serif" font-size="12" font-weight="700" fill="${esc(th.ink || '#111')}">${esc(P.title || T('Répartition par zone'))}</text>${D.cats.map((c, i) => `<rect x="0" y="${22 + i * 16}" width="12" height="12" fill="${colors[i]}"/><text x="18" y="${32 + i * 16}" font-family="system-ui,sans-serif" font-size="11" fill="${esc(th.ink || '#111')}">${esc(String(c).slice(0, 40))}</text>`).join('')}</g>`; }
        }
        return out;
    }
    /* 95 : la section du panneau de style (calques de points) */
    function panel(c) {
        const {L, range, check, sec} = c; if (!L || !['points', 'source'].includes(L.type) || !range || !sec) return '';
        const fc = c.dataOf?.(L.id); if (L.type === 'source' && !(fc?.features || []).some(isPt)) return '';
        let h = range('style.v2bCluster', 'Rayon de regroupement (0 = jamais)', num(L.style?.v2bCluster, 0), 0, 90, 5, ' px');
        if (check) h += `<div class="cl-row">${check('style.v2bBadge', 'Écrire le nombre sur la pastille', L.style?.v2bBadge !== false)}</div>`;
        if (L.style?.v2bJoin) h += `<p class="cl-mini">🔗 ${esc(T('Tableau joint : {n} ({k} lignes)', {n: L.style.v2bJoin.name || '', k: Object.keys(L.style.v2bJoin.rows || {}).length}))} <button type="button" class="cl-tb" data-cl-cmd="v2b-unjoin">${esc(T('Retirer'))}</button></p>`;
        return sec('v2bclust', '⊕ Regrouper les points proches', h);
    }

    /* ═════════ 94 🔗 la fenêtre « Joindre un tableau » ═════════ */
    const polyLayers = (spec, tool) => spec.layers.filter(L => L.type === 'source' && (tool.dataOf(L.id)?.features || []).some(isPoly));
    function wbRows(data) {
        const sh = (data?.sheets || []).find(x => !x.hidden) || data?.sheets?.[0]; if (!sh?.cells) return [];
        const colN = s => [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, rows = [];
        Object.entries(sh.cells).forEach(([k, c]) => { const m = /^([A-Z]{1,3})(\d{1,6})$/.exec(k); if (!m) return; const r = Number(m[2]) - 1, ci = colN(m[1]); if (r > 20000 || ci > 60) return; let v = c?.v; if (typeof v === 'string' && /^=/.test(v)) v = ''; (rows[r] = rows[r] || [])[ci] = v == null ? '' : String(v); });
        return rows.filter(Boolean).map(r => Array.from({length: r.length}, (_, i) => r[i] ?? ''));
    }
    function joinDialog(spec, tool) {
        const zl = polyLayers(spec, tool); if (!zl.length) { toast(T('Il faut d’abord un calque de zones (communes, départements, un fichier de limites).'), 'error'); return; }
        const CO = ext.carteLibreOutils; let table = null;
        const propsOf = lid => { const f = (tool.dataOf(lid)?.features || []).find(isPoly); return Object.keys(f?.properties || {}).filter(k => !/^_/.test(k)).slice(0, 40); };
        ext.openDialog({eyebrow: T('CARTES À DESSINER'), title: `🔗 ${T('Joindre un tableau aux zones')}`, submitLabel: T('Joindre'), wide: true,
            body: `<div class="v2b-form"><p class="muted">${esc(T('Chaque ligne du tableau rejoint la zone qui a le même nom ou le même code (sans tenir compte des accents ni des majuscules). Les colonnes jointes servent ensuite à colorer les zones ou à faire des camemberts.'))}</p>
                <div class="v2b-grid">${lbl('Calque de zones', `<select name="zone">${opts(zl.map(L => [L.id, L.name || L.id]), zl[0].id)}</select>`)}${lbl('Colonne des zones', '<select name="zkey"></select>')}</div>
                <div class="v2b-grid">${lbl('Tableau : un fichier', '<input type="file" name="file" accept=".csv,.tsv,.txt,.xlsx,.ods">')}${lbl('ou un classeur du Tableur', '<select name="wb"><option value="">—</option></select>')}</div>
                <div class="v2b-grid">${lbl('Colonne du tableau', '<select name="tkey"></select>')}${lbl('Colorer les zones selon', '<select name="color"><option value="">—</option></select>')}</div>
                <fieldset class="v2b-cols"><legend>${esc(T('Colonnes à joindre (12 au plus)'))}</legend><div data-v2b-cols class="v2b-row"><span class="muted">${esc(T('Choisis un tableau.'))}</span></div></fieldset><p class="muted small" data-v2b-jmsg></p></div>`,
            onOpen: dg => { const f = dg.querySelector('form'), $ = s => dg.querySelector(s);
                const fillZ = () => { const p = propsOf(f.zone.value); f.zkey.innerHTML = opts(p.map(k => [k, k]), p.find(k => /^(nom|name|libelle|code|insee)/i.test(k)) || p[0]); };
                const fillT = () => { if (!table) return; const h = table.head; f.tkey.innerHTML = opts(h.map((x, i) => [i, x]), 0); f.color.innerHTML = `<option value="">—</option>${opts(h.map((x, i) => [i, x]), '')}`;
                    $('[data-v2b-cols]').innerHTML = h.map((x, i) => `<label class="checkbox-line"><input type="checkbox" name="col" value="${i}" ${i && i < 7 ? 'checked' : ''}> ${esc(x)}</label>`).join(''); $('[data-v2b-jmsg]').textContent = T('{n} lignes lues.', {n: table.rows.length}); };
                fillZ(); f.zone.addEventListener('change', fillZ);
                A()?.api?.('workbooks').then(r => { f.wb.innerHTML = `<option value="">—</option>${opts((r.items || []).map(w => [w.id, w.name]), '')}`; }).catch(() => {});
                f.file.addEventListener('change', async () => { const file = f.file.files?.[0]; if (!file || !CO?.readFile) return; if (file.size > 20 * 1048576) { toast(T('Fichier trop gros ({n} Mo au plus).', {n: 20}), 'error'); return; }
                    try { const sets = await CO.readFile(file.name, new Uint8Array(await file.arrayBuffer())); const t = sets?.find(x => x.table)?.table; if (!t) throw new Error(T('Ce fichier n’est pas un tableau.')); table = {...t, name: file.name}; fillT(); } catch (e) { toast(e.message || String(e), 'error'); } });
                f.wb.addEventListener('change', async () => { if (!f.wb.value) return; try { const r = await A().api('workbook', {id: Number(f.wb.value)}); const rows = wbRows(r.data); if (rows.length < 2) throw new Error(T('Le tableau est vide (il faut une ligne de titres et au moins une ligne).'));
                    const head = rows[0].map((c, i) => String(c || '').trim().slice(0, 60) || T('Colonne {n}', {n: i + 1})); table = {head, rows: rows.slice(1, 5001).map(r2 => head.map((_, i) => String(r2[i] ?? '').trim().slice(0, 200))), name: r.name}; fillT(); } catch (e) { toast(e.message || String(e), 'error'); } }); },
            onSubmit: f => {
                if (!table) { UI()?.fail?.(f.file, T('Choisis un tableau.')); return false; }
                const ti = Number(f.tkey.value) || 0, cols = [...f.querySelectorAll('[name=col]:checked')].map(x => Number(x.value)).filter(i => i !== ti).slice(0, 12);
                if (!cols.length) { toast(T('Coche au moins une colonne à joindre.'), 'error'); return false; }
                const rows = {}; table.rows.slice(0, 5000).forEach(r => { const k = keyOf(r[ti]); if (k && k !== '__proto__' && !Object.hasOwn(rows, k)) rows[k] = cols.map(i => r[i] ?? ''); });
                const zid = f.zone.value, zkey = f.zkey.value, names = cols.map(i => table.head[i]);
                const feats = (tool.dataOf(zid)?.features || []).filter(isPoly), hit = feats.filter(z => Object.hasOwn(rows, keyOf(z.properties?.[zkey]))).length;
                const s = tool.spec(), L = s.layers.find(x => x.id === zid); if (!L) return false; const before = JSON.parse(JSON.stringify(L.style || {}));
                L.style = {...(L.style || {}), v2bJoin: {key: zkey, cols: names, rows, name: String(table.name || '').slice(0, 80)}};
                const ci = f.color.value === '' ? -1 : Number(f.color.value); if (ci >= 0 && names.includes(table.head[ci])) L.style.valueBy = table.head[ci];
                tool.set(s); setPref({joinKey: zkey});
                undo(T('{h} zone(s) sur {n} ont trouvé leur ligne.', {h: hit, n: feats.length}), () => { const s2 = tool.spec(), L2 = s2.layers.find(x => x.id === zid); if (L2) { L2.style = before; tool.set(s2); } });
            }});
    }

    /* ═════════ 96 ◔ la fenêtre « Camemberts par zone » ═════════ */
    function piesDialog(spec, tool) {
        const zl = polyLayers(spec, tool); if (!zl.length) { toast(T('Il faut d’abord un calque de zones (communes, départements, un fichier de limites).'), 'error'); return; }
        const pl = spec.layers.filter(L => ['points', 'source'].includes(L.type) && (tool.dataOf(L.id)?.features || []).some(isPt)), P0 = spec.v2bPies || {};
        const numCols = lid => { const fs = (tool.dataOf(lid)?.features || []).filter(isPoly).slice(0, 200); const ks = new Set(); fs.forEach(z => Object.entries(z.properties || {}).forEach(([k, v]) => { if (!/^_/.test(k) && typeof v === 'number') ks.add(k); })); const L = spec.layers.find(x => x.id === lid); (L?.style?.v2bJoin?.cols || []).forEach(c => ks.add(c)); return [...ks].slice(0, 30); };
        const ptProps = lid => { const f = (tool.dataOf(lid)?.features || []).find(isPt); return Object.keys(f?.properties || {}).filter(k => !/^_/.test(k)).slice(0, 30); };
        ext.openDialog({eyebrow: T('CARTES À DESSINER'), title: `◔ ${T('Camemberts par zone')}`, submitLabel: T('Dessiner les camemberts'), wide: true,
            body: `<div class="v2b-form"><p class="muted">${esc(T('Un petit camembert au milieu de chaque zone : la part de chaque catégorie de points qui y tombent, ou des colonnes chiffrées du tableau joint.'))}</p>
                <div class="v2b-grid">${lbl('Calque de zones', `<select name="zone">${opts(zl.map(L => [L.id, L.name || L.id]), P0.zone || zl[0].id)}</select>`)}${lbl('Les parts viennent', `<select name="mode">${opts([['pts', T('des points d’un calque, par catégorie')], ['cols', T('de colonnes chiffrées des zones')]], P0.mode || (pl.length ? 'pts' : 'cols'))}</select>`)}</div>
                <div class="v2b-grid" data-v2b-pts>${lbl('Calque de points', `<select name="pts">${opts(pl.map(L => [L.id, L.name || L.id]), P0.pts || pl[0]?.id || '')}</select>`)}${lbl('Catégorie', '<select name="prop"></select>')}</div>
                <fieldset data-v2b-colsbox><legend>${esc(T('Colonnes (8 au plus)'))}</legend><div class="v2b-row" data-v2b-ncols></div></fieldset>
                <div class="v2b-grid">${lbl('Taille la plus grande (px)', `<input type="number" name="r" min="6" max="80" value="${esc(P0.r || 22)}">`)}${lbl('Titre de la légende', `<input name="title" maxlength="60" value="${esc(P0.title || T('Répartition par zone'))}">`)}</div>
                <div class="v2b-row"><label class="checkbox-line"><input type="checkbox" name="fixed" ${P0.fixed ? 'checked' : ''}> ${esc(T('Tous de la même taille'))}</label><label class="checkbox-line"><input type="checkbox" name="legend" ${P0.legend !== false ? 'checked' : ''}> ${esc(T('Légende'))}</label>${P0.zone ? `<label class="checkbox-line"><input type="checkbox" name="off"> ${esc(T('Retirer les camemberts'))}</label>` : ''}</div></div>`,
            onOpen: dg => { const f = dg.querySelector('form'), $ = s => dg.querySelector(s);
                const upd = () => { const m = f.mode.value; $('[data-v2b-pts]').hidden = m !== 'pts'; $('[data-v2b-colsbox]').hidden = m !== 'cols';
                    const pp = f.pts.value ? ptProps(f.pts.value) : []; f.prop.innerHTML = opts(pp.map(k => [k, k]), P0.prop || (pp.includes('cat') ? 'cat' : pp[0]));
                    const nc = numCols(f.zone.value); $('[data-v2b-ncols]').innerHTML = nc.length ? nc.map(k => `<label class="checkbox-line"><input type="checkbox" name="ncol" value="${esc(k)}" ${(P0.cols || []).includes(k) ? 'checked' : ''}> ${esc(k)}</label>`).join('') : `<span class="muted">${esc(T('Aucune colonne chiffrée : joins d’abord un tableau.'))}</span>`; };
                upd(); f.addEventListener('change', e => { if (['zone', 'mode', 'pts'].includes(e.target.name)) upd(); }); },
            onSubmit: f => {
                const s = tool.spec(), before = s.v2bPies ? JSON.parse(JSON.stringify(s.v2bPies)) : null;
                if (f.off?.checked) { delete s.v2bPies; tool.set(s); undo(T('Camemberts retirés'), () => { const s2 = tool.spec(); s2.v2bPies = before; tool.set(s2); }); return; }
                const mode = f.mode.value, cols = [...f.querySelectorAll('[name=ncol]:checked')].map(x => x.value).slice(0, 8);
                if (mode === 'cols' && !cols.length) { toast(T('Coche au moins une colonne.'), 'error'); return false; }
                if (mode === 'pts' && !f.pts.value) { toast(T('Il faut un calque de points.'), 'error'); return false; }
                s.v2bPies = {zone: f.zone.value, mode, pts: f.pts.value || '', prop: f.prop.value || 'cat', cols, r: clamp(num(f.r.value, 22), 6, 80), fixed: f.fixed.checked, legend: f.legend.checked, title: String(f.title.value || '').slice(0, 60), lx: before?.lx, ly: before?.ly, colors: before?.colors || {}};
                tool.set(s); undo(T('Camemberts dessinés'), () => { const s2 = tool.spec(); if (before) s2.v2bPies = before; else delete s2.v2bPies; tool.set(s2); });
            }});
    }

    /* ═════════ 97 📖 carte-récit ═════════ */
    const stepsOf = spec => (Array.isArray(spec?.v2bStory?.steps) ? spec.v2bStory.steps : []).filter(s => s && Array.isArray(s.bbox) && s.bbox.length === 4).slice(0, 40);
    function storyDialog(spec0, tool) {
        let steps = JSON.parse(JSON.stringify(stepsOf(spec0)));
        const rowHtml = (s, i) => `<li class="v2b-step" data-i="${i}"><div class="v2b-step-head"><b>${i + 1}.</b><input name="t${i}" maxlength="120" value="${esc(s.title)}" aria-label="${esc(T('Titre de l’étape'))}"><span class="v2b-step-acts"><button type="button" class="button small secondary" data-v2b-up="${i}" title="${esc(T('Monter'))}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="button small secondary" data-v2b-down="${i}" title="${esc(T('Descendre'))}" ${i < steps.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="button small secondary" data-v2b-view="${i}" title="${esc(T('Prendre le cadrage de la carte maintenant'))}">📍</button><button type="button" class="button small secondary danger" data-v2b-rm="${i}" title="${esc(T('Retirer'))}">🗑</button></span></div>
            <textarea name="x${i}" rows="3" maxlength="2000" aria-label="${esc(T('Texte de l’étape'))}">${esc(s.text)}</textarea></li>`;
        const readBack = dg => steps.forEach((s, i) => { const t = dg.querySelector(`[name=t${i}]`), x = dg.querySelector(`[name=x${i}]`); if (t) s.title = t.value.slice(0, 120); if (x) s.text = x.value.slice(0, 2000); });
        const paint = dg => { dg.querySelector('[data-v2b-steps]').innerHTML = steps.length ? steps.map(rowHtml).join('') : `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucune étape : cadre la carte sur un endroit, puis « ＋ Ajouter la vue actuelle ».'))}</li>`; };
        const save = () => { const s = tool.spec(); s.v2bStory = {steps}; tool.set(s); };
        ext.openDialog({eyebrow: T('CARTES À DESSINER'), title: `📖 ${T('Carte-récit')}`, submitLabel: T('Enregistrer'), wide: true,
            body: `<div class="v2b-form"><p class="muted">${esc(T('Une histoire en étapes : chaque étape a un titre, un texte et un cadrage de la carte. En lisant, la carte suit le texte quand on fait défiler.'))}</p>
                <ol class="v2b-steps" data-v2b-steps></ol>
                <div class="v2b-row"><button type="button" class="button small secondary" data-v2b-add>＋ ${esc(T('Ajouter la vue actuelle'))}</button><button type="button" class="button small secondary" data-v2b-play>▶ ${esc(T('Lire le récit'))}</button><button type="button" class="button small secondary" data-v2b-html>⤓ ${esc(T('Récit en page HTML'))}</button></div></div>`,
            onOpen: dg => { paint(dg);
                dg.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; readBack(dg); const cur = () => tool.spec().view.bbox.slice();
                    if (b.hasAttribute('data-v2b-add')) { steps.push({id: 's' + Date.now().toString(36), title: T('Étape {n}', {n: steps.length + 1}), text: '', bbox: cur()}); paint(dg); return; }
                    if (b.dataset.v2bUp) { const i = +b.dataset.v2bUp; [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]; paint(dg); return; }
                    if (b.dataset.v2bDown) { const i = +b.dataset.v2bDown; [steps[i + 1], steps[i]] = [steps[i], steps[i + 1]]; paint(dg); return; }
                    if (b.dataset.v2bView) { steps[+b.dataset.v2bView].bbox = cur(); toast(T('Cadrage pris.')); return; }
                    if (b.dataset.v2bRm) { const i = +b.dataset.v2bRm, gone = steps.splice(i, 1)[0]; paint(dg); undo(T('Étape retirée'), () => { steps.splice(i, 0, gone); if (dg.open) paint(dg); }); return; }
                    if (b.hasAttribute('data-v2b-play')) { save(); playStory(tool.spec()); return; }
                    if (b.hasAttribute('data-v2b-html')) { save(); try { await storyHtml(tool.spec()); } catch (err) { toast(err.message || String(err), 'error'); } } }); },
            onSubmit: f => { readBack(f.closest('dialog') || f); save(); toast(T('Récit enregistré : {n} étape(s).', {n: steps.length})); }});
    }
    const stepSpec = (spec, st) => ({...spec, view: {...spec.view, bbox: st.bbox.slice()}, v2bStory: undefined});
    function playStory(spec) {
        const CL = ext.carteLibre, steps = stepsOf(spec); if (!steps.length) return toast(T('Ajoute d’abord une étape.'), 'error');
        const dg = document.createElement('dialog'); dg.className = 'modal v2b-story-dlg'; document.body.appendChild(dg);
        dg.innerHTML = `<div class="v2b-story"><div class="v2b-story-map" data-v2b-map aria-live="polite"></div><div class="v2b-story-text">${steps.map((s, i) => `<section class="v2b-story-step" data-i="${i}"><h3>${i + 1}. ${esc(s.title)}</h3>${String(s.text || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}<p class="muted small">${esc(T('Fin du récit.'))}</p></div>
            <div class="v2b-story-bar"><button type="button" class="button small secondary" data-v2b-prev>◀</button><span data-v2b-pos>1 / ${steps.length}</span><button type="button" class="button small secondary" data-v2b-next>▶</button><span class="spacer"></span><button type="button" class="button small" data-v2b-close>${esc(T('Fermer'))}</button></div></div>`;
        dg.showModal(); let at = -1;
        const show = async i => { if (i === at || i < 0 || i >= steps.length) return; at = i; dg.querySelector('[data-v2b-pos]').textContent = `${i + 1} / ${steps.length}`; dg.querySelectorAll('.v2b-story-step').forEach(x => x.classList.toggle('is-on', +x.dataset.i === i));
            try { const r = await CL.render(stepSpec(spec, steps[i]), {}); if (at === i) dg.querySelector('[data-v2b-map]').innerHTML = r.svg; } catch (e) { console.error(e); } };
        const box = dg.querySelector('.v2b-story-text');
        const io = new IntersectionObserver(es => { const v = es.filter(x => x.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]; if (v) show(+v.target.dataset.i); }, {root: box, threshold: [.35, .6, .9]});
        dg.querySelectorAll('.v2b-story-step').forEach(x => io.observe(x));
        const go = i => { const el = dg.querySelector(`.v2b-story-step[data-i="${clamp(i, 0, steps.length - 1)}"]`); el?.scrollIntoView({block: 'start'}); show(clamp(i, 0, steps.length - 1)); };
        dg.addEventListener('click', e => { if (e.target.closest('[data-v2b-close]')) dg.close(); if (e.target.closest('[data-v2b-prev]')) go(at - 1); if (e.target.closest('[data-v2b-next]')) go(at + 1); });
        dg.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(at + 1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(at - 1); } });
        dg.addEventListener('close', () => { io.disconnect(); dg.remove(); });
        show(0); return dg;
    }
    async function storyHtml(spec) {
        const CL = ext.carteLibre, steps = stepsOf(spec); if (!steps.length) throw new Error(T('Ajoute d’abord une étape.'));
        const parts = []; for (const s of steps) { const r = await CL.render(stepSpec(spec, s), {}); parts.push({s, svg: r.svg}); }
        const title = esc(spec.title || T('Carte-récit'));
        const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
body{margin:0;font:17px/1.55 Georgia,serif;background:#fff;color:#111}h1{margin:0;padding:24px 16px;border-bottom:2px solid #111}section{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:24px;padding:24px 16px;border-bottom:1px solid #ccc;min-height:80vh}
.t{align-self:start;position:sticky;top:16px}.m svg{width:100%;height:auto;border:2px solid #111;box-shadow:4px 4px 0 #055dff}@media (max-width:700px){section{grid-template-columns:1fr}.t{position:static}}
@media (prefers-color-scheme:dark){body{background:#16181d;color:#f3f4f6}h1{border-color:#f3f4f6}}</style></head><body><h1>${title}</h1>
${parts.map(({s, svg}, i) => `<section><div class="t"><h2>${i + 1}. ${esc(s.title)}</h2>${String(s.text || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}</div><div class="m">${svg}</div></section>`).join('\n')}</body></html>`;
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], {type: 'text/html'})); a.download = `${(A()?.safeExportFilename ? A().safeExportFilename(spec.title || 'carte-recit', 'carte-recit') : 'carte-recit')}.html`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        return html;
    }

    /* ═════════ 📐 et 🧩 pour une carte à dessiner ═════════ */
    async function specImage(spec) { const b = await ext.carteLibre.exportAs('png', spec, {download: false, dpr: 2}); return new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); }); }

    /* ═════════ l'enregistrement auprès du moteur ═════════ */
    registerWms();
    let hooked = false;
    function hook() {
        const CL = ext.carteLibre; if (hooked || !CL?.registerTool) return; hooked = true;
        if (!CL.sources['v2b-fond']) CL.registerSource('v2b-fond', fondSource);
        CL.registerTool('v2b-fonds', {label: 'Mes fonds WMS ou XYZ', icon: '🌐', hint: 'une adresse, la source à citer', run: () => { fondsDialog(); return null; }});
        CL.registerTool('v2b-join', {label: 'Joindre un tableau aux zones', icon: '🔗', hint: 'CSV, tableur : par nom ou par code', run: (spec, {tool}) => { if (tool) joinDialog(spec, tool); return null; }});
        CL.registerTool('v2b-pies', {label: 'Camemberts par zone', icon: '◔', hint: 'catégories de points, colonnes chiffrées', run: (spec, {tool}) => { if (tool) piesDialog(spec, tool); return null; }});
        CL.registerTool('v2b-story', {label: 'Carte-récit', icon: '📖', hint: 'des étapes qui défilent', run: (spec, {tool}) => { if (tool) storyDialog(spec, tool); return null; }});
        CL.registerExporter('v2b-layout', {label: 'Améliorer dans l’atelier de mise en page', icon: '📐', hint: 'la carte dans une page, titre et légende modifiables', run: async spec => { const src = await specImage(spec); await ext.v2bToLayout?.image({src, title: spec.title || '', caption: spec.subtitle || '', w: spec.view?.width || 1000, h: spec.view?.height || 700}); }});
        CL.registerExporter('v2b-tiles', {label: 'Imprimer en plusieurs feuilles', icon: '🧩', hint: 'A4 ou A3, avec recouvrement et repères', run: async spec => { const src = await specImage(spec), W = spec.view?.width || 1000, H = spec.view?.height || 700; ext.tiledPrint?.open({doc: {w: W, h: H, bg: '#ffffff', objs: [{id: 'img', type: 'image', src, x: 0, y: 0, w: W, h: H}]}, title: spec.title || ''}); }});
        CL.addHook('filter', filter); CL.addHook('overlay', overlay); CL.addHook('panel', panel);
        CL.addHook('command', ['v2b-unjoin', tool => { const s = tool.spec(), L = s.layers.find(x => x.id === tool.sel()); if (!L?.style?.v2bJoin) return; const before = L.style.v2bJoin, vb = L.style.valueBy; delete L.style.v2bJoin; if (before.cols.includes(vb)) delete L.style.valueBy; tool.set(s); undo(T('Tableau retiré'), () => { const s2 = tool.spec(), L2 = s2.layers.find(x => x.id === L.id); if (L2) { L2.style.v2bJoin = before; if (vb) L2.style.valueBy = vb; tool.set(s2); } }); }]);
    }
    hook(); document.addEventListener('lcnda:carte-libre-ready', hook);
    ext.carteLibreV2b = {fondsDialog, joinDialog, piesDialog, storyDialog, playStory, storyHtml, filter, overlay, piesData, wmsList, wmsUrl, checkWms, registerWms, tilesFor, keyOf, wbRows};

    if (!document.getElementById('v2b-libre-css')) { const st = document.createElement('style'); st.id = 'v2b-libre-css'; st.textContent = `
.v2b-warn{border:2px solid #b45309;padding:8px 12px;margin:0;background:color-mix(in srgb,#f59e0b 12%,transparent)}.v2b-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.v2b-list li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;border:2px solid var(--line,#c9ced8);padding:8px 12px}.v2b-list li small{grid-column:1}.v2b-list li button{grid-column:2;grid-row:1/span 3;align-self:center}.v2b-url{overflow-wrap:anywhere}
.v2b-cols{border:2px solid var(--line,#c9ced8);padding:8px 12px;min-width:0}.v2b-steps{margin:0;padding-left:0;list-style:none;display:grid;gap:8px}.v2b-step{border:2px solid var(--ink,#111);padding:8px 12px;display:grid;gap:6px;box-shadow:3px 3px 0 #055dff}
.v2b-step-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.v2b-step-head input{flex:1 1 140px;min-width:0}.v2b-step-acts{display:flex;gap:4px;flex-wrap:wrap}.v2b-step textarea{width:100%;box-sizing:border-box}
.v2b-story-dlg{width:min(1200px,98vw);max-width:98vw;height:min(860px,96vh);padding:0}.v2b-story{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;height:100%}
.v2b-story-map{border-right:2px solid var(--ink,#111);overflow:hidden;display:flex;align-items:center;justify-content:center;background:var(--panel,#fff)}.v2b-story-map svg{width:100%;height:100%}
.v2b-story-text{overflow-y:auto;padding:12px 16px}.v2b-story-step{min-height:70%;padding:12px;border-left:4px solid transparent}.v2b-story-step.is-on{border-left-color:#055dff}.v2b-story-bar{grid-column:1/-1;display:flex;gap:8px;align-items:center;padding:8px 12px;border-top:2px solid var(--ink,#111)}
@media (max-width:700px){.v2b-story{grid-template-columns:1fr;grid-template-rows:45% minmax(0,1fr) auto}.v2b-story-map{border-right:0;border-bottom:2px solid var(--ink,#111)}}`; document.head.appendChild(st); }
})();
