/* LCNDA — 🗺️ Le fond des cartes des diagrammes, choisi dans « ⚙️ Personnaliser » (toutes les cartes de Graphiques → Cartes :
 * carte colorée, migrations, ronds, points, hexagones, cartogramme, carte qui raconte, patronymes, ADN, recherches, chaleur,
 * métiers, lignées en miroir, aire de vie, parrains, crises, centre de gravité, générations…).
 *  · Aucun fond (transparent) · une couleur unie · mer et terres (comme avant) · frontières seules (pays et régions, sans couleur) ;
 *  · les fonds de carte de l'app, sans rien de neuf à télécharger : le fond hors ligne (communes + Natural Earth, lib/offline_map.php),
 *    OpenStreetMap hors ligne (packs régionaux installés, heritage-telech-a.js), le relief (OpenTopoMap) et le relief ombré (IGN),
 *    la carte de Cassini et la carte d'État-major (Géoplateforme) — les mêmes adresses de tuiles que l'onglet Carte (A().mapTileUrl,
 *    avec son repli : une tuile qui ne vient pas devient la tuile hors ligne) ;
 *  · opacité du fond, filtre noir et blanc ou sépia (le fond seul, pas les zones ni les ronds) ;
 *  · gardé DANS le diagramme (spec.o.mapBg, mapBgColor, mapBgOpacity, mapBgFilter) : chaque diagramme a le sien.
 * Les tuiles (en Web Mercator) sont posées dans la projection de la carte (Lambert, Equal Earth…) morceau par morceau : chaque tuile
 * est coupée en petits carrés, chacun redressé (transformation affine de ses trois coins) et découpé à sa forme projetée.
 * Export PNG / SVG / PDF : avant le dessin qui sort de l'app (resolveLive, heritage-diagrams.js), les tuiles sont lues et mises
 * DANS le SVG (data:) — l'image exportée a le même fond que l'aperçu, même sans Internet (fond hors ligne à la place).
 * Branché dans drawBase (heritage-diagram-cartes.js) : ext.diagramFondCarte.under(o, ctxPaths, pr, w, h, uid).
 * Mode consultation : le panneau se lit, rien ne se change. Test : tests/test-diagramme-fond-carte.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP;
    const R = () => ext.diagramRender;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round(v * 10) / 10, r4 = v => Math.round(v * 1e4) / 1e4;
    const kiosk = () => typeof document !== 'undefined' && !!document.body?.classList.contains('is-kiosk');
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    const MAXLAT = 85.05112878;

    /** les fonds de l'app proposés ici (ceux qui existent dans cette app : un fond absent n'est pas proposé) */
    const TILE_KEYS = [
        ['offline', 'Fond hors ligne de l’app (communes, pays)'],
        ['ta_osm_offline', 'OpenStreetMap hors ligne (packs régionaux)'],
        ['relief', 'Relief (OpenTopoMap)'],
        ['ign_relief', 'Relief ombré (IGN)'],
        ['cassini', 'Carte de Cassini (XVIIIe siècle)'],
        ['cassini_royal', 'Carte de Cassini, exemplaire du roi'],
        ['etatmajor', 'Carte d’État-major (1820-1866)'],
    ];
    const BUILTIN = new Set(['offline', 'relief', 'cassini', 'cassini_royal', 'etatmajor']);
    const tileAvailable = k => BUILTIN.has(k) || !!(ext.mapBackgrounds && Object.prototype.hasOwnProperty.call(ext.mapBackgrounds, k));
    const SIMPLE = [['', 'Mer et terres (comme avant)'], ['none', 'Aucun fond (transparent)'], ['color', 'Une couleur unie'], ['borders', 'Frontières seules (pays et régions)']];
    const FILTERS = [['', 'Couleurs'], ['bw', 'Noir et blanc'], ['sepia', 'Sépia']];
    const DEF_COLOR = '#f4f1ea';

    /** le réglage lu dans spec.o (valeurs bornées : un diagramme importé ne peut rien glisser d'autre) */
    function read(o = {}) {
        const m = String(o.mapBg || '');
        const mode = ['none', 'color', 'borders'].includes(m) ? m : (/^tile:[a-z0-9_]{1,40}$/.test(m) ? m : '');
        const op = Number(o.mapBgOpacity);
        return {mode, tile: mode.startsWith('tile:') ? mode.slice(5) : '', color: hexOk(o.mapBgColor) ? o.mapBgColor : DEF_COLOR,
            opacity: Number.isFinite(op) && o.mapBgOpacity !== '' && o.mapBgOpacity != null ? clamp(op, 5, 100) / 100 : 1, filter: ['bw', 'sepia'].includes(o.mapBgFilter) ? o.mapBgFilter : ''};
    }
    /** un fond autre que « comme avant », ou un filtre / une opacité sur le fond d'avant */
    const active = o => { const b = read(o || {}); return !!(b.mode || b.filter || b.opacity < 1); };

    /* ── les tuiles : adresse, mémoire (data:) pour l'export ── */
    const cache = new Map(); // adresse → data:… (ou '' = en cours / raté)
    let wanted = null; // pendant prefetch : les adresses demandées par le dessin
    const tileUrl = (k, z, x, y) => { try { const u = A()?.mapTileUrl?.(k, z, x, y); if (u) return u; } catch (_) {} return `api.php?action=offline_tile&z=${z}&x=${x}&y=${y}`; };
    const offlineUrl = (z, x, y) => tileUrl('offline', z, x, y);
    const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z;
    const lat2y = (lat, z) => { const s = Math.sin(clamp(lat, -MAXLAT, MAXLAT) * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z; };
    const x2lon = (x, z) => x / 2 ** z * 360 - 180;
    const y2lat = (y, z) => 180 / Math.PI * Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z)));

    /** les longitudes et latitudes vues dans la boîte (projection inverse sur une grille) */
    function boundsOf(pr, w, h) {
        let w0 = Infinity, e0 = -Infinity, s0 = Infinity, n0 = -Infinity;
        for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
            let ll; try { ll = pr.inv(w * i / 12, h * j / 12); } catch (_) { continue; }
            const [lo, la] = ll || []; if (!Number.isFinite(lo) || !Number.isFinite(la)) continue;
            w0 = Math.min(w0, lo); e0 = Math.max(e0, lo); s0 = Math.min(s0, la); n0 = Math.max(n0, la);
        }
        if (!Number.isFinite(w0)) return Array.isArray(pr.view) ? pr.view.slice() : [-180, -60, 180, 80];
        return [clamp(w0, -180, 180), clamp(s0, -MAXLAT, MAXLAT), clamp(e0, -180, 180), clamp(n0, -MAXLAT, MAXLAT)];
    }
    /** les tuiles à poser : zoom choisi d'après la largeur, au plus 96 tuiles */
    function tilesFor(pr, w, h) {
        const [W, S, E, N] = boundsOf(pr, w, h), span = Math.max(.01, E - W);
        let z = clamp(Math.round(Math.log2(360 * w / (span * 256))), 1, 16);
        const count = zz => (Math.floor(lon2x(E, zz)) - Math.floor(lon2x(W, zz)) + 1) * (Math.floor(lat2y(S, zz)) - Math.floor(lat2y(N, zz)) + 1);
        while (z > 1 && count(z) > 96) z--;
        const n = 2 ** z, out = [];
        for (let x = Math.floor(lon2x(W, z)); x <= Math.min(n - 1, Math.floor(lon2x(E, z))); x++) for (let y = Math.max(0, Math.floor(lat2y(N, z))); y <= Math.min(n - 1, Math.floor(lat2y(S, z))); y++) out.push([z, x, y]);
        return out;
    }
    /** une tuile posée dans la projection : coupée en k × k carrés redressés chacun (assez petits pour que l'erreur ne se voie pas) */
    function placeTile(id, z, x, y, pr, w, h, mercator) {
        const P = (u, v) => { const lo = x2lon(x + u / 256, z), la = y2lat(y + v / 256, z); const p = pr.p(lo, la); return p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? p : null; };
        // carrés d'au plus ~40 px une fois projetés (et 5° de côté) : l'écart au vrai tracé reste sous le demi-pixel
        const c0 = P(0, 0), c1 = P(256, 0), c2 = P(0, 256), px = c0 && c1 && c2 ? Math.max(Math.hypot(c1[0] - c0[0], c1[1] - c0[1]), Math.hypot(c2[0] - c0[0], c2[1] - c0[1])) : 256;
        const k = mercator ? 1 : clamp(Math.ceil(Math.max(px / 40, 360 / 2 ** z / 5)), 1, 8), s = 256 / k;
        let out = '';
        for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
            const u0 = i * s, v0 = j * s, a = P(u0, v0), b = P(u0 + s, v0), c = P(u0, v0 + s), d = P(u0 + s, v0 + s);
            if (!a || !b || !c || !d) continue;
            const xs = [a[0], b[0], c[0], d[0]], ys = [a[1], b[1], c[1], d[1]];
            if (Math.max(...xs) < -2 || Math.min(...xs) > w + 2 || Math.max(...ys) < -2 || Math.min(...ys) > h + 2) continue;
            const ma = (b[0] - a[0]) / s, mb = (b[1] - a[1]) / s, mc = (c[0] - a[0]) / s, md = (c[1] - a[1]) / s;
            const me = a[0] - ma * u0 - mc * v0, mf = a[1] - mb * u0 - md * v0, tr = `matrix(${r4(ma)} ${r4(mb)} ${r4(mc)} ${r4(md)} ${r1(me)} ${r1(mf)})`;
            if (k === 1) { out += `<use href="#${id}" transform="${tr}"/>`; continue; }
            // la forme projetée du carré, un peu agrandie (pas de fil blanc entre deux carrés)
            const cx = (xs[0] + xs[1] + xs[2] + xs[3]) / 4, cy = (ys[0] + ys[1] + ys[2] + ys[3]) / 4, g = q => { const dx = q[0] - cx, dy = q[1] - cy, l = Math.hypot(dx, dy) || 1; return `${r1(q[0] + dx / l * .6)},${r1(q[1] + dy / l * .6)}`; };
            out += `<clipPath id="${id}c${i}_${j}"><polygon points="${g(a)} ${g(b)} ${g(d)} ${g(c)}"/></clipPath><g clip-path="url(#${id}c${i}_${j})"><use href="#${id}" transform="${tr}"/></g>`;
        }
        return out;
    }
    function tileLayer(key, pr, w, h, uid) {
        const list = tilesFor(pr, w, h), mercator = pr.kind === 'mercator';
        let defs = '', body = '';
        list.forEach(([z, x, y], i) => {
            const url = tileUrl(key, z, x, y), id = `${uid}bt${i}`, data = cache.get(url);
            if (wanted && !data) wanted.add(JSON.stringify([url, z, x, y]));
            defs += `<image id="${id}" width="256.6" height="256.6" preserveAspectRatio="none" href="${esc(data || url)}"/>`;
            body += placeTile(id, z, x, y, pr, w, h, mercator);
        });
        return `<defs>${defs}</defs>${body}`;
    }
    const FILTER_M = {bw: '<feColorMatrix type="saturate" values="0"/>', sepia: '<feColorMatrix type="matrix" values=".393 .769 .189 0 0 .349 .686 .168 0 0 .272 .534 .131 0 0 0 0 0 1 0"/>'};
    /**
     * Le fond, sous les zones : {svg, plainFill?, line(l)} ; null quand rien n'est choisi (drawBase dessine alors le fond d'avant).
     * old() : le fond d'avant (mer et terres), pour l'opacité et le filtre seuls.
     */
    function under(o, ctxPaths, pr, w, h, uid, old) {
        if (!active(o)) return null;
        const b = read(o), id = String(uid || 'm') + 'bg';
        let inner = '', plainFill, line = l => l;
        if (b.mode === 'none') inner = '';
        else if (b.mode === 'color') inner = `<rect width="${r1(w)}" height="${r1(h)}" fill="${b.color}"/>`;
        else if (b.mode === 'borders') {
            const d = ctxPaths ? ctxPaths().join('') : '';
            inner = d ? `<path d="${d}" fill="none" stroke="#8a8f98" stroke-width=".7" stroke-linejoin="round"/>` : '';
            plainFill = 'none'; line = l => (/^#f{3,6}$/i.test(l) ? '#7a7f88' : l);
        } else if (b.tile) {
            inner = tileAvailable(b.tile) ? tileLayer(b.tile, pr, w, h, id) : '';
            plainFill = 'none'; line = l => (/^#f{3,6}$/i.test(l) ? '#6b7280' : l);
        } else inner = old ? old() : '';
        const filt = b.filter && inner ? `<filter id="${id}f" color-interpolation-filters="sRGB">${FILTER_M[b.filter]}</filter>` : '';
        const svg = inner ? `${filt ? `<defs>${filt}</defs>` : ''}<g data-map-bg="${esc(b.mode || 'sealand')}"${b.opacity < 1 ? ` opacity="${b.opacity}"` : ''}${filt ? ` filter="url(#${id}f)"` : ''}>${inner}</g>` : `<g data-map-bg="${esc(b.mode)}"></g>`;
        return {svg, plainFill, line};
    }

    /** une tuile lue en data: (repli : la tuile hors ligne de l'app ; rien = elle reste une adresse) */
    async function toData(url) {
        const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = ctl ? setTimeout(() => ctl.abort(), 9000) : 0;
        try {
            const r = await fetch(url, {signal: ctl?.signal, credentials: 'same-origin', referrerPolicy: 'no-referrer'}); if (!r.ok) throw new Error(String(r.status));
            const blob = await r.blob(); if (!blob.size || !/^image\//.test(blob.type || 'image/png')) throw new Error('type');
            return await new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = ko; fr.readAsDataURL(blob); });
        } finally { if (t) clearTimeout(t); }
    }
    /** avant un dessin qui compte (aperçu, export) : les tuiles du fond choisi, lues et gardées en data: */
    async function prefetch(spec) {
        const b = read(spec?.o || {}); if (!b.tile || !R()?.svg) return spec;
        wanted = new Set();
        try { R().svg(spec); } catch (_) {} finally { /* rien */ }
        const todo = [...wanted].map(s => JSON.parse(s)); wanted = null;
        let i = 0;
        const worker = async () => { while (i < todo.length) { const [url, z, x, y] = todo[i++]; if (cache.get(url)) continue;
            let data = ''; try { data = await toData(url); } catch (_) { try { const off = offlineUrl(z, x, y); data = off !== url ? (cache.get(off) || await toData(off)) : ''; } catch (_) { data = ''; } }
            if (data) { cache.set(url, data); if (cache.size > 600) cache.delete(cache.keys().next().value); } } };
        await Promise.all(Array.from({length: Math.min(6, todo.length)}, worker));
        return spec;
    }

    /* ── ⚙️ Personnaliser → 🗺 Fond de carte ── */
    let osmInstalled = null;
    const osmState = () => { if (osmInstalled !== null || typeof fetch === 'undefined') return; osmInstalled = false;
        fetch('api.php?action=telech_a_osm_status').then(r => r.json()).then(j => { const d = j?.data || j; osmInstalled = !!d?.installed; }).catch(() => {}); };
    const isMap = s => R()?.KINDS?.[s?.kind]?.group === 'Cartes';
    function tileChoices() {
        return TILE_KEYS.filter(([k]) => tileAvailable(k)).map(([k, l]) => [`tile:${k}`, i18n(l) + (k === 'ta_osm_offline' && osmInstalled === false ? ' ' + i18n('(aucun pack installé : fond hors ligne)') : '')]);
    }
    function html(s) {
        osmState();
        const b = read(s.o || {}), ro = kiosk() ? ' disabled' : '';
        const opt = ([v, l]) => `<option value="${esc(v)}"${b.mode === v ? ' selected' : ''}>${esc(l)}</option>`;
        const filt = FILTERS.map(([k, l]) => ({on: b.filter === k, attrs: `data-fdc-filter="${k}"${ro}`, html: esc(i18n(l))}));
        const seg = root.LCNDA_UI?.segmented ? root.LCNDA_UI.segmented({cls: 'sm', label: i18n('Filtre du fond'), items: filt}) : FILTERS.map(([k, l]) => `<button type="button" class="button small${b.filter === k ? '' : ' secondary'}" data-fdc-filter="${k}"${ro}>${esc(i18n(l))}</button>`).join('');
        return `<div class="h-fdc" data-fdc>
            <label class="h-dgp-row"><span>${esc(i18n('Fond'))}</span><select data-fdc-mode${ro}><optgroup label="${esc(i18n('Simple'))}">${SIMPLE.map(([v, l]) => opt([v, i18n(l)])).join('')}</optgroup><optgroup label="${esc(i18n('Fonds de carte de l’app'))}">${tileChoices().map(opt).join('')}</optgroup></select></label>
            ${b.mode === 'color' ? `<label class="h-dgp-row"><span>${esc(i18n('Couleur du fond'))}</span><input type="color" data-fdc-color value="${esc(b.color)}"${ro}></label>` : ''}
            <label class="h-dgp-row"><span>${esc(i18n('Opacité du fond'))}</span><span class="h-fdc-op"><input type="range" min="5" max="100" step="5" data-fdc-opacity value="${Math.round(b.opacity * 100)}"${ro}><output>${Math.round(b.opacity * 100)} %</output></span></label>
            <span class="h-dgp-row"><span>${esc(i18n('Filtre du fond'))}</span>${seg}</span>
            ${b.tile ? `<p class="ui-hint">${esc(i18n('Les tuiles sont celles de l’onglet Carte ; sans Internet, le fond hors ligne de l’app les remplace. À l’export (PNG, SVG, PDF), elles sont mises dans l’image.'))}</p>` : ''}
            ${active(s.o || {}) && !ro ? `<p><button type="button" class="link-button" data-fdc-reset>${esc(i18n('↺ Fond comme au départ'))}</button></p>` : ''}
        </div>`;
    }
    const KEYS = ['mapBg', 'mapBgColor', 'mapBgOpacity', 'mapBgFilter'];
    function bind(el, api, sig) {
        const edit = (fn, msg) => {
            if (kiosk()) return;
            const s = api.spec(); s.o = s.o || {}; const before = Object.fromEntries(KEYS.map(k => [k, s.o[k]]));
            fn(s.o); KEYS.forEach(k => { if (s.o[k] === '' || s.o[k] == null) delete s.o[k]; });
            api.changed();
            if (msg) A()?.undoToast?.(msg, {undo: () => { const o = api.spec().o = api.spec().o || {}; KEYS.forEach(k => { if (before[k] === undefined) delete o[k]; else o[k] = before[k]; }); api.changed(); }});
        };
        el.addEventListener('change', e => {
            const t = e.target; if (!t.closest?.('[data-fdc]')) return;
            if (t.matches('[data-fdc-mode]')) return edit(o => { o.mapBg = t.value; }, i18n('Fond de carte changé'));
            if (t.matches('[data-fdc-color]')) return edit(o => { if (hexOk(t.value)) o.mapBgColor = t.value; });
            if (t.matches('[data-fdc-opacity]')) return edit(o => { o.mapBgOpacity = Number(t.value) >= 100 ? '' : Number(t.value); });
        }, sig);
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('[data-fdc-opacity]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = `${t.value} %`; } }, sig);
        el.addEventListener('click', e => {
            const f = e.target.closest?.('[data-fdc-filter]'); if (f && el.contains(f)) return edit(o => { o.mapBgFilter = f.dataset.fdcFilter; });
            if (e.target.closest?.('[data-fdc-reset]')) return edit(o => { KEYS.forEach(k => delete o[k]); }, i18n('Fond de carte remis comme au départ'));
        }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'fond-carte', title: `🗺 ${i18n('Fond de carte')}`, when: isMap,
        hint: i18n('Le fond sous la carte : aucun, une couleur, mer et terres, frontières seules, ou un fond de carte de l’app (relief, OpenStreetMap hors ligne, Cassini, État-major). Gardé avec ce diagramme, et dans ses exports.'),
        html, bind,
    });
    ext.diagramFondCarte = {read, active, under, prefetch, tilesFor, isMap, TILE_KEYS, cache, _boundsOf: boundsOf};
})();
