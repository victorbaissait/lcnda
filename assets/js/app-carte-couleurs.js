/* LCNDA — 🎨 Couleurs de la carte : une seule règle pour les sortes d'événements sur toutes les cartes
 * (points et regroupements de la Carte, légende, carte d'une fiche, animation, superposition, export et impression).
 * Réglages → Cartes et fonds de carte → « Couleurs de la carte » ; clic sur une pastille de la légende = raccourci.
 * Enregistré dans localStorage « genealogie-carte-couleurs » : {colors: {births: '#…', …}, shapes: bool, shape: {births: 'triangle', …}, preset, lib}.
 * Une forme peut aussi venir de la bibliothèque de formes (shape-picker.js) : shape[k] = 'lib:<clé>', son tracé gardé dans lib[<clé>] = {n, d, s, eo}
 * (la carte se dessine tout de suite, sans attendre le chargement de la bibliothèque) ; ou être une forme à soi : 'perso:<id>'
 * (« Nouvelle forme d'avatar » : genealogie-avatar-shapes, id shp_… ; « Mes formes » des tableaux et du dessin : genealogie-board-prefs, id my_…),
 * relue à chaque dessin dans son propre stockage : supprimée, la sorte revient au losange. Tous les tracés passent la liste blanche D_RX.
 * 🔤 Taille du texte (le nombre des points et des regroupements, le symbole de la carte d'une fiche) : tsize (toutes les sortes, %), tsizes {sorte: %},
 * tcsize (regroupements), tmode 'fixed' (sinon le texte suit la taille de sa forme), tunit 'px' (champ en px) ; jamais sous TXT_MIN px (lisible).
 * Aussi require() dans Node (tests/test-carte-couleurs.js) pour les calculs (contraste, palettes).
 */
(function (root, factory) {
    const api = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.LCNDA_CARTE_COULEURS = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
    const KEY = 'genealogie-carte-couleurs';
    const EVT = 'lcnda-carte-couleurs';
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    /** [clé, nom, étiquettes GEDCOM] — l'ordre de la légende */
    const KINDS = [
        ['births', 'Naissances', ['BIRT', 'CHR', 'BAPM']],
        ['marriages', 'Mariages', ['MARR', 'MARC', 'ENGA', 'MARB', 'MARL', 'MARS']],
        ['deaths', 'Décès', ['DEAT']],
        ['burials', 'Inhumations', ['BURI', 'CREM']],
        ['residences', 'Résidences', ['RESI']],
        ['census', 'Recensements', ['CENS']],
        ['events', 'Autres événements', []],
    ];
    const KEYS = KINDS.map(k => k[0]);
    /** les couleurs de départ : exactement celles d'avant le réglage */
    const DEFAULT = {births: '#2b8a3e', marriages: '#c2255c', deaths: '#495057', burials: '#7048e8', residences: '#1971c2', census: '#0b7285', events: '#e8590c'};
    /** les formes quand « Formes différentes par sorte » est coché (sans rond : le rond avec un nombre = un regroupement) */
    const DEFAULT_SHAPE = {births: 'triangle', marriages: 'diamond', deaths: 'cross', burials: 'square', residences: 'house', census: 'tridown', events: 'star'};
    const SHAPES = [['diamond', '◆ Losange'], ['square', '■ Carré'], ['triangle', '▲ Triangle'], ['tridown', '▼ Triangle à l’envers'], ['cross', '✚ Croix'], ['star', '★ Étoile'], ['house', '⌂ Maison'], ['hexagon', '⬢ Hexagone'], ['circle', '● Rond']];
    /** chemins SVG dans une boîte 24 × 24 (centre 12, 12) */
    const PATHS = {
        circle: 'M12 2.5a9.5 9.5 0 1 0 0.01 0Z',
        square: 'M3.5 3.5H20.5V20.5H3.5Z',
        diamond: 'M12 1L23 12L12 23L1 12Z',
        triangle: 'M12 1.5L23 21.5H1Z',
        tridown: 'M1 2.5H23L12 22.5Z',
        cross: 'M8.3 1.5h7.4v6.8h6.8v7.4h-6.8v6.8H8.3v-6.8H1.5V8.3h6.8Z',
        star: 'M12 1l3.2 7.1 7.8.8-5.9 5.2 1.7 7.7L12 17.8l-6.8 4 1.7-7.7L1 8.9l7.8-.8Z',
        house: 'M12 1.5L22.5 10V22.5H1.5V10Z',
        hexagon: 'M6.5 2.5h11L23 12l-5.5 9.5h-11L1 12Z',
    };
    /** les noms des couleurs des palettes (pour qu'elles restent nommables, pas seulement visibles) */
    const NAMES = {'#009e73': 'vert bleuté', '#cc79a7': 'rose violacé', '#000000': 'noir', '#0072b2': 'bleu', '#56b4e9': 'bleu ciel', '#f0e442': 'jaune', '#e69f00': 'orange', '#d55e00': 'vermillon', '#ffffff': 'blanc', '#595959': 'gris foncé', '#a6a6a6': 'gris clair', '#333333': 'gris très foncé'};
    /** [id, nom, couleurs, formes forcées, aide] */
    const PRESETS = [
        ['default', 'Par défaut', DEFAULT, false, 'Les couleurs de départ.'],
        // Okabe et Ito (2008) : se distinguent avec les daltonismes les plus courants (protan, deutan, tritan)
        ['daltonien', 'Pour daltoniens', {births: '#009e73', marriages: '#cc79a7', deaths: '#000000', burials: '#0072b2', residences: '#56b4e9', census: '#f0e442', events: '#e69f00'}, false, 'Palette Okabe-Ito : reste lisible pour les daltonismes les plus courants.'],
        ['pastel', 'Pastel', {births: '#8ce99a', marriages: '#faa2c1', deaths: '#ced4da', burials: '#b197fc', residences: '#74c0fc', census: '#66d9e8', events: '#ffc078'}, false, 'Des teintes douces, chiffres en noir.'],
        ['print', 'Contrasté (impression)', {births: '#006400', marriages: '#b00060', deaths: '#000000', burials: '#4b0082', residences: '#0033cc', census: '#006680', events: '#cc4400'}, false, 'Des couleurs foncées qui sortent bien sur papier.'],
        ['nb', 'Noir et blanc + formes', {births: '#000000', marriages: '#ffffff', deaths: '#595959', burials: '#000000', residences: '#ffffff', census: '#a6a6a6', events: '#595959'}, true, 'Sans couleur : chaque sorte a sa forme.'],
    ];
    const hex = v => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : '');
    const ls = () => { try { return root.localStorage || null; } catch (_) { return null; } };

    /** luminance relative (WCAG) d'une couleur #rrggbb */
    function luminance(c) {
        const h = hex(c) || '#000000';
        const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    /** le texte lisible sur cette couleur : blanc ou presque noir, celui qui contraste le plus */
    const textOn = c => (contrast(c, '#ffffff') >= contrast(c, '#111111') ? '#ffffff' : '#111111');

    /* ───── formes de la bibliothèque et formes à soi ───── */
    /** un tracé SVG : seulement des commandes et des nombres (rien qui puisse fermer l'attribut ou ajouter une balise) */
    const D_RX = /^[MmZzLlHhVvCcSsQqTtAaEe0-9.,+\-\s]+$/;
    const D_MAX = 12000;
    const LIB_RX = /^lib:([\w.-]{1,80})$/, PERSO_RX = /^perso:(shp_[a-z0-9]{1,24}|my_[\w-]{1,30})$/;
    const okD = d => typeof d === 'string' && d.length > 0 && d.length <= D_MAX && D_RX.test(d);
    const fin = v => Number.isFinite(Number(v));
    function cleanLib(e) {
        if (!e || typeof e !== 'object' || !okD(e.d)) return null;
        const s = Math.max(1, Math.min(2000, Number(e.s) || 100));
        return {n: String(typeof e.n === 'string' ? e.n : '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Forme', d: e.d, s, ...(e.eo ? {eo: 1} : {})};
    }
    /* ───── taille des formes (Carte, carte d'une fiche, export) : un pourcentage de la taille de départ ───── */
    const SIZE_MIN = 50, SIZE_MAX = 250, BASE_PX = 22; // 100 % = un point de 22 px de large (forme seule sur la Carte)
    const pct = v => { const n = Math.round(Number(v)); return v !== null && v !== '' && v !== undefined && Number.isFinite(n) ? Math.max(SIZE_MIN, Math.min(SIZE_MAX, n)) : 0; };
    function clean(v) {
        v = v && typeof v === 'object' ? v : {};
        const colors = {}, shape = {}, lib = {};
        KEYS.forEach(k => {
            colors[k] = hex(v.colors?.[k]) || DEFAULT[k];
            const s = typeof v.shape?.[k] === 'string' ? v.shape[k] : '', m = LIB_RX.exec(s);
            if (PATHS[s]) shape[k] = s;
            else if (m && cleanLib(v.lib?.[m[1]])) { shape[k] = s; lib[m[1]] = cleanLib(v.lib[m[1]]); }
            else if (PERSO_RX.test(s)) shape[k] = s; // relue dans son stockage à chaque dessin (supprimée : losange)
            else shape[k] = DEFAULT_SHAPE[k];
        });
        const sizes = {}; KEYS.forEach(k => { const n = pct(v.sizes?.[k]); if (n) sizes[k] = n; });
        const size = pct(v.size) || 100, csize = pct(v.csize);
        const tsizes = {}; KEYS.forEach(k => { const n = pct(v.tsizes?.[k]); if (n) tsizes[k] = n; });
        const tsize = pct(v.tsize) || 100, tcsize = pct(v.tcsize);
        return {colors, shapes: !!v.shapes, shape, preset: PRESETS.some(p => p[0] === v.preset) ? v.preset : '', ...(Object.keys(lib).length ? {lib} : {}),
            ...(size !== 100 ? {size} : {}), ...(Object.keys(sizes).length ? {sizes} : {}), ...(csize ? {csize} : {}), ...(v.unit === 'px' ? {unit: 'px'} : {}),
            ...(tsize !== 100 ? {tsize} : {}), ...(Object.keys(tsizes).length ? {tsizes} : {}), ...(tcsize ? {tcsize} : {}), ...(v.tmode === 'fixed' ? {tmode: 'fixed'} : {}), ...(v.tunit === 'px' ? {tunit: 'px'} : {})};
    }
    /** les formes à soi : celles des avatars (« Nouvelle forme d'avatar ») puis « Mes formes » des tableaux et du dessin — [{id: 'perso:…', name, g}] */
    function persoList() {
        const out = [];
        try {
            const AP = root.LCNDA_APPARENCE;
            if (AP?.shapeStore) Object.entries(AP.shapeStore().custom || {}).forEach(([id, raw]) => { const s = AP.cleanShape ? AP.cleanShape(raw) : raw, g = avatarGeom(s); if (g) out.push({id: 'perso:' + id, name: s.name, g}); });
        } catch (_) {}
        try {
            const kit = root.LCNDA_EXT?.boardKit, list = kit?.prefs ? kit.prefs().customShapes : [];
            (Array.isArray(list) ? list : []).forEach(s => { if (s && !s.mask && okD(s.d) && /^my_[\w-]{1,30}$/.test(s.k)) out.push({id: 'perso:' + s.k, name: String(s.n || 'Ma forme').slice(0, 60), g: {paths: [{d: s.d, eo: !!s.eo}], vb: [0, 0, 100, 100]}}); });
        } catch (_) {}
        return out;
    }
    /** une forme d'avatar ({kind: 'poly', pts} | {kind: 'path', paths, vb}, déjà passée par cleanShape) → {paths, vb} */
    function avatarGeom(s) {
        if (!s || typeof s !== 'object') return null;
        if (s.kind === 'poly' && Array.isArray(s.pts) && s.pts.length >= 3 && s.pts.every(p => Array.isArray(p) && fin(p[0]) && fin(p[1])))
            return {paths: [{d: 'M' + s.pts.map(p => `${Math.round(p[0] * 100) / 100} ${Math.round(p[1] * 100) / 100}`).join('L') + 'Z'}], vb: [0, 0, 100, 100]};
        if (s.kind !== 'path' || !Array.isArray(s.paths) || !Array.isArray(s.vb) || s.vb.length !== 4 || !s.vb.every(fin) || !(s.vb[2] > 0 && s.vb[3] > 0)) return null;
        const paths = s.paths.filter(p => okD(p?.d)).slice(0, 60).map(p => ({d: p.d, eo: !!p.eo, ...(Array.isArray(p.m) && p.m.length === 6 && p.m.every(fin) ? {m: p.m.map(Number)} : {})}));
        return paths.length ? {paths, vb: s.vb.map(Number)} : null;
    }
    let pCache = null, pTime = 0;
    const persoMap = () => { const now = Date.now(); if (!pCache || now - pTime > 400) { pCache = new Map(persoList().map(x => [x.id, x])); pTime = now; } return pCache; };
    /** le dessin d'une forme : {paths: [{d, eo, m}], vb: [x, y, l, h], name} ; null si elle n'existe pas (ou plus) */
    function geom(id, c = read()) {
        if (PATHS[id]) return {paths: [{d: PATHS[id]}], vb: [0, 0, 24, 24], name: (SHAPES.find(s => s[0] === id) || [])[1] || ''};
        const m = LIB_RX.exec(String(id || ''));
        if (m) { const e = c.lib?.[m[1]]; return e ? {paths: [{d: e.d, eo: !!e.eo}], vb: [0, 0, e.s, e.s], name: e.n} : null; }
        if (PERSO_RX.test(String(id || ''))) { const p = persoMap().get(id); return p ? {...p.g, name: p.name} : null; }
        return null;
    }
    /** la forme posée dans la boîte 24 × 24 des formes de départ (1 → 23), centrée, proportions gardées : la transformation et l'échelle */
    function fit(vb) {
        const [x, y, w, h] = vb, k = 22 / Math.max(w, h), r = v => Math.round(v * 10000) / 10000;
        return {k, tr: `matrix(${r(k)} 0 0 ${r(k)} ${r(1 + (22 - w * k) / 2 - x * k)} ${r(1 + (22 - h * k) / 2 - y * k)})`};
    }
    /** les chemins d'une forme hors des 9 de départ (attributs en plus : fill, stroke…), tracé assaini */
    const pathsHtml = (g, attrs) => g.paths.filter(p => okD(p.d)).map(p => `<path d="${esc(p.d)}"${p.eo ? ' fill-rule="evenodd"' : ''}${p.m ? ` transform="matrix(${p.m.map(Number).join(' ')})"` : ''}${attrs}/>`).join('');
    const isCustom = s => !PATHS[s];
    let cache = null, cacheRaw = undefined;
    /** relu à chaque fois (les réglages du site peuvent arriver après le chargement), recalculé seulement s'il a changé */
    function read() {
        let txt = null; try { txt = ls()?.getItem(KEY) ?? null; } catch (_) { txt = null; }
        if (cache && txt === cacheRaw) return cache;
        let raw = null; try { raw = JSON.parse(txt || 'null'); } catch (_) { raw = null; }
        cacheRaw = txt; return (cache = clean(raw));
    }
    function write(v, {silent = false, live = false} = {}) {
        const c = clean(v); cache = c; cacheRaw = null;
        try { const s = ls(); if (s) { if (isDefault(c)) s.removeItem(KEY); else { cacheRaw = JSON.stringify(c); s.setItem(KEY, cacheRaw); } } } catch (_) {}
        if (!silent) refresh({live});
        return c;
    }
    const isDefault = c => !c.shapes && !c.size && !c.sizes && !c.csize && c.unit !== 'px' && !c.tsize && !c.tsizes && !c.tcsize && !c.tmode && !c.tunit && KEYS.every(k => c.colors[k] === DEFAULT[k] && c.shape[k] === DEFAULT_SHAPE[k]);
    /** l'échelle d'un point de cette sorte (1 = taille de départ) ; count : un point avec un nombre ne descend pas sous 80 % (nombre lisible) */
    function sizeK(k, count = false) { const c = read(), f = (c.sizes?.[k] || c.size || 100) / 100; return count ? Math.max(0.8, f) : f; }
    /** l'échelle des ronds avec un nombre (regroupements) : leur réglage, sinon celui des formes ; jamais sous 80 % */
    function clusterK() { const c = read(); return Math.max(0.8, (c.csize || c.size || 100) / 100); }
    /* ───── 🔤 taille du texte ───── */
    const TXT_MIN = 9, TXT_BASE = 12; // jamais sous 9 px (lisible) ; en px, 100 % = 12 px
    /** le facteur réglé du texte (1 = taille de départ) : d'une sorte, ou des regroupements (cluster) */
    function textK(k, cluster = false) { const c = read(); return ((cluster ? c.tcsize || c.tsize : c.tsizes?.[k] || c.tsize) || 100) / 100; }
    const textFixed = () => read().tmode === 'fixed';
    /** la taille VUE du texte d'un point (en px) : base = sa taille de départ ; shapeK = l'échelle de sa forme (par défaut : celle du réglage)
     *  « Suivre la taille de la forme » : base × réglage × forme ; « Taille fixe » : base × réglage ; jamais sous TXT_MIN */
    function textPx(k, base = 11, {cluster = false, shapeK} = {}) {
        const sk = Number.isFinite(shapeK) ? shapeK : cluster ? clusterK() : sizeK(k, true);
        return Math.max(TXT_MIN, Math.round(base * textK(k, cluster) * (textFixed() ? 1 : sk) * 10) / 10);
    }
    /** la taille à écrire DANS un point déjà mis à l'échelle de sa forme (transform: scale) : 0 si rien ne change */
    function textFs(k, base = 11, o = {}) {
        const sk = Number.isFinite(o.shapeK) ? o.shapeK : o.cluster ? clusterK() : sizeK(k, true), fs = Math.round(textPx(k, base, {...o, shapeK: sk}) / sk * 100) / 100;
        return Math.abs(fs - base) < 0.01 ? 0 : fs;
    }
    const color = k => read().colors[k] || DEFAULT.events;
    const shapesOn = () => read().shapes;
    /** la forme d'un point seul : celle de sa sorte (formes cochées), sinon le losange */
    const shapeOf = k => { const c = read(); if (!c.shapes) return 'diamond'; const s = c.shape[k] || 'diamond'; return PATHS[s] || geom(s, c) ? s : 'diamond'; }; // forme à soi supprimée : losange
    /** la sorte d'un événement de carte ({gedcom_tag, is_cemetery}) */
    function kindOf(p) {
        if (p?.is_cemetery) return 'burials';
        const t = String(p?.gedcom_tag || '').toUpperCase();
        return (KINDS.find(k => k[2].includes(t)) || KINDS[6])[0];
    }
    /** la sorte la plus fréquente d'un groupe d'événements (à égalité : la première rencontrée) */
    function groupKind(events) {
        const n = new Map(); (events || []).forEach(e => { const k = kindOf(e); n.set(k, (n.get(k) || 0) + 1); });
        let best = 'events', m = -1; n.forEach((v, k) => { if (v > m) { m = v; best = k; } }); // à égalité : la première rencontrée (comme avant)
        return best;
    }
    const kindName = k => T((KINDS.find(x => x[0] === k) || KINDS[6])[1]);
    /** une forme en SVG (inline) : remplie de la couleur, bordée de var(--ink) */
    function shapeSvg(shape, fill, {size = 24, stroke = 'var(--ink, #111)', sw = 2, cls = 'kc-shape'} = {}) {
        const g = isCustom(shape) ? geom(shape) : null;
        if (g) { // une forme de la bibliothèque ou à soi : ramenée dans la même boîte, même contour (épaisseur compensée de l'échelle)
            const f = fit(g.vb), at = ` fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="${Math.round(sw / f.k * 1000) / 1000}" stroke-linejoin="round"`;
            return `<svg class="${cls}" viewBox="-1 -1 26 26" width="${size}" height="${size}" aria-hidden="true" focusable="false"><g transform="${f.tr}">${pathsHtml(g, at)}</g></svg>`;
        }
        return `<svg class="${cls}" viewBox="-1 -1 26 26" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path d="${PATHS[shape] || PATHS.diamond}" fill="${esc(fill)}" stroke="${esc(stroke)}" stroke-width="${sw}" stroke-linejoin="round"/></svg>`;
    }
    /** la forme sur un canvas (export / impression), centrée en x, y, demi-largeur r */
    function drawShape(ctx, shape, x, y, r, fill, stroke = '#111', lw = 2) {
        const P = root.Path2D; if (!P) return;
        ctx.save(); ctx.translate(x - r, y - r); const k = (2 * r) / 24; ctx.scale(k, k);
        const g = isCustom(shape) ? geom(shape) : null;
        if (g) {
            const f = fit(g.vb), [x0, y0, w, h] = g.vb;
            ctx.translate(1 + (22 - w * f.k) / 2 - x0 * f.k, 1 + (22 - h * f.k) / 2 - y0 * f.k); ctx.scale(f.k, f.k);
            g.paths.forEach(pp => {
                if (!okD(pp.d)) return;
                let p; try { p = new P(pp.d); } catch (_) { return; }
                ctx.save(); if (pp.m) ctx.transform(...pp.m);
                ctx.fillStyle = fill; ctx.fill(p, pp.eo ? 'evenodd' : 'nonzero'); ctx.lineWidth = lw / (k * f.k); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.stroke(p); ctx.restore();
            });
            ctx.restore(); return;
        }
        const p = new P(PATHS[shape] || PATHS.diamond); ctx.fillStyle = fill; ctx.fill(p); ctx.lineWidth = lw / k; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.stroke(p); ctx.restore();
    }

    /* ───── à l'écran ───── */
    function A() { return root.LCNDA_APP || {}; }
    function UI() { return root.LCNDA_UI || {}; }
    function refresh({live = false} = {}) {
        if (!root.document) return;
        pCache = null; // une forme à soi supprimée ou renommée se voit au prochain dessin
        // la carte d'une fiche : ses points se recolorent sur place
        document.querySelectorAll('.person-map-point[data-kc]').forEach(g => {
            const k = g.dataset.kc, c = color(k); g.style.setProperty('--event-color', c); g.style.setProperty('--kind-text', textOn(c));
            g.querySelectorAll(':scope > .kc-pm-size, :scope > .kc-pm-shape, :scope > rect').forEach(x => x.remove());
            g.insertAdjacentHTML('afterbegin', pmShape(k));
            const tx = g.querySelector(':scope > text'); if (tx) { const fs = pmText(k); tx.style.fontSize = fs ? fs + 'px' : ''; if (fs) tx.setAttribute('y', String(Math.round(fs * 0.36 * 10) / 10)); else tx.setAttribute('y', '5'); }
        });
        try { root.dispatchEvent(new root.CustomEvent(EVT, {detail: read()})); } catch (_) {}
        // pendant un essai de couleur, le réglage ne se redessine pas (sa fenêtre de couleur reste ouverte) : seuls l'aperçu et le code changent
        if (live) { document.querySelectorAll('[data-kc-panel] [data-kc-row]').forEach(r => { const k = r.dataset.kcRow, h = r.querySelector('.kc-hex'); r.querySelectorAll('.kc-prev path').forEach(p => p.setAttribute('fill', color(k))); if (h) h.textContent = color(k).toUpperCase(); }); document.querySelectorAll('[data-kc-panel] [data-kc-tpv]').forEach(x => { x.innerHTML = tpvHtml(); }); }
        else document.querySelectorAll('[data-kc-panel]').forEach(drawPanel);
    }
    function personMapShape(k) {
        const s = shapeOf(k), g = isCustom(s) ? geom(s) : null;
        if (!g) return `<path class="kc-pm-shape" d="${PATHS[s] || PATHS.diamond}" transform="translate(-16 -16) scale(1.333)"/>`;
        // couleur et contour viennent de .kc-pm-shape (le groupe) ; l'épaisseur est compensée de l'échelle de la forme
        const f = fit(g.vb);
        return `<g class="kc-pm-shape" transform="translate(-16 -16) scale(1.333)"><g transform="${f.tr}">${pathsHtml(g, ` stroke-width="${Math.round(3 / f.k * 1000) / 1000}"`)}</g></g>`;
    }
    /** la carte d'une fiche (app.js) : les attributs d'un point, d'après les événements du lieu */
    function personMapPoint(events) {
        const k = groupKind(events), c = color(k);
        return {key: k, color: c, text: textOn(c), shape: pmShape(k), fs: pmText(k)};
    }
    /** 🔤 la taille du symbole d'un point de la carte d'une fiche (départ 14 px, sa forme à sizeK) : 0 = celle de départ */
    function pmText(k) { const px = textPx(k, 14, {shapeK: sizeK(k)}); return Math.abs(px - 14) < 0.01 ? 0 : px; }
    /** le dessin d'un point de la carte d'une fiche : sa forme (ou le losange), à la taille réglée (le nombre garde la sienne) */
    function pmShape(k) {
        const inner = shapesOn() ? personMapShape(k) : '<rect x="-15" y="-15" width="30" height="30" transform="rotate(45)"/>', f = sizeK(k);
        return f === 1 ? inner : `<g class="kc-pm-size" transform="scale(${f})">${inner}</g>`;
    }
    /** un changement avec ↶ Annuler */
    function commit(next, message) {
        const before = JSON.parse(JSON.stringify(read())), after = write(next);
        const undo = () => write(before), redo = () => write(after);
        if (A().undoToast) A().undoToast(message, {icon: '🎨', undo, redo}); else A().toast?.(message);
        return after;
    }
    function setColor(k, c, {live = false} = {}) {
        const v = hex(c); if (!v || !KEYS.includes(k)) return;
        const cur = read(); if (cur.colors[k] === v) return;
        const next = {...cur, colors: {...cur.colors, [k]: v}, preset: ''};
        if (live) { write(next, {live: true}); return; }
        commit(next, T('Couleur des « {k} » changée.', {k: kindName(k)}));
    }
    function applyPreset(id) {
        const p = PRESETS.find(x => x[0] === id); if (!p) return;
        const cur = read();
        commit({...cur, colors: {...p[2]}, shapes: p[3] ? true : (cur.preset === 'nb' ? false : cur.shapes), preset: id}, T('Palette « {p} » appliquée à la carte.', {p: T(p[1])}));
    }
    function reset() { commit({}, T('Couleurs de la carte remises comme au départ.')); }
    /** la taille (en %) : de toutes les formes (kind vide), d'une sorte (null = comme les autres), ou des regroupements (kind 'cluster', null = comme les formes) */
    function setSize(kind, v, {live = false} = {}) {
        const cur = read(), n = v === null || v === '' ? 0 : pct(v);
        let next;
        if (!kind) next = {...cur, size: n || 100};
        else if (kind === 'cluster') next = {...cur, csize: n || undefined};
        else if (KEYS.includes(kind)) { const sizes = {...(cur.sizes || {})}; if (n) sizes[kind] = n; else delete sizes[kind]; next = {...cur, sizes}; }
        else return;
        if (JSON.stringify(clean(next)) === JSON.stringify(cur)) return;
        if (live) { write(next, {live: true}); return; }
        commit(next, kind === 'cluster' ? T('Taille des regroupements changée.') : kind ? T('Taille des « {k} » changée.', {k: kindName(kind)}) : T('Taille des formes changée.'));
    }
    function setSizeUnit(u) { const cur = read(); write({...cur, unit: u === 'px' ? 'px' : ''}); }
    /** 🔤 la taille du texte (en %) : de tous les points (kind vide), d'une sorte (null = comme les autres), des regroupements (kind 'cluster') */
    function setTextSize(kind, v, {live = false} = {}) {
        const cur = read(), n = v === null || v === '' ? 0 : pct(v);
        let next;
        if (!kind) next = {...cur, tsize: n || 100};
        else if (kind === 'cluster') next = {...cur, tcsize: n || undefined};
        else if (KEYS.includes(kind)) { const tsizes = {...(cur.tsizes || {})}; if (n) tsizes[kind] = n; else delete tsizes[kind]; next = {...cur, tsizes}; }
        else return;
        if (JSON.stringify(clean(next)) === JSON.stringify(cur)) return;
        if (live) { write(next, {live: true}); return; }
        commit(next, kind === 'cluster' ? T('Taille du texte des regroupements changée.') : kind ? T('Taille du texte des « {k} » changée.', {k: kindName(kind)}) : T('Taille du texte changée.'));
    }
    /** « Suivre la taille de la forme » ('') ou « Taille fixe » ('fixed') */
    function setTextMode(m) { const cur = read(), v = m === 'fixed' ? 'fixed' : ''; if ((cur.tmode || '') === v) return; commit({...cur, tmode: v}, v ? T('Le texte garde une taille fixe.') : T('Le texte suit la taille de la forme.')); }
    function setTextUnit(u) { const cur = read(); write({...cur, tunit: u === 'px' ? 'px' : ''}); }
    function setShapes(on) { const cur = read(); commit({...cur, shapes: !!on}, on ? T('Une forme par sorte sur la carte.') : T('Tous les lieux en losange sur la carte.')); }
    /** s : une des 9 formes, 'perso:<id>' (forme à soi qui existe), ou une forme de la bibliothèque ({k, n, d, s, eo} du sélecteur ; 'lib:<clé>' déjà gardée) */
    function setShape(k, s) {
        const cur = read(); if (!KEYS.includes(k)) return;
        const lib = {...(cur.lib || {})};
        if (s && typeof s === 'object') { const e = cleanLib(s), key = String(s.k || '').replace(/^lib:/, ''); if (!e || !/^[\w.-]{1,80}$/.test(key)) return; lib[key] = e; s = 'lib:' + key; }
        if (!PATHS[s] && !geom(s, {...cur, lib})) return;
        // formes pas encore allumées : seule cette sorte change, les autres restent en losange (comme on les voit)
        const shape = cur.shapes ? {...cur.shape, [k]: s} : {...Object.fromEntries(KEYS.map(x => [x, 'diamond'])), [k]: s};
        commit({...cur, shapes: true, shape, lib}, T('Forme des « {k} » changée.', {k: kindName(k)}));
    }
    /** le nom d'une forme (menu, bulle) */
    const shapeName = s => (PATHS[s] ? T((SHAPES.find(x => x[0] === s) || [])[1] || '') : geom(s)?.name || '');
    /** 📚 la fenêtre « Choisir une forme » : la bibliothèque (sélecteur commun) et « Mes formes » */
    function openShapeDialog(k) {
        if (!root.document || !KEYS.includes(k)) return null;
        document.querySelector('dialog.kc-dlg')?.close();
        const el = document.createElement('dialog');
        el.className = 'modal kc-dlg'; el.setAttribute('aria-labelledby', 'kc-dlg-title'); el.setAttribute('data-ui-off', '1');
        const cur = read().shape[k] || '', mine = persoList();
        const mineHtml = mine.length ? `<div class="sp-grid kc-mine-grid" role="listbox" aria-label="${esc(T('Mes formes'))}">${mine.map(x => `<button type="button" class="sp-tile${x.id === cur ? ' is-active' : ''}" role="option" aria-selected="${x.id === cur}" data-kc-mine="${esc(x.id)}" title="${esc(x.name)}">${shapeSvgOf(x.g, 'currentColor', 40)}<span data-i18n-off>${esc(x.name)}</span></button>`).join('')}</div>`
            : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">✏️</span><span class="empty-line-text">${esc(T('Aucune forme à toi pour l’instant. Crée-en une dans Réglages → Portraits et avatars → « ＋ Nouvelle forme… », ou dans « Mes formes » d’un tableau.'))}</span></p>`;
        const tab = mine.length && PERSO_RX.test(cur) ? 'mine' : 'lib';
        el.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(T('Couleurs de la carte'))}</span><h2 id="kc-dlg-title">${esc(T('Forme des « {k} »', {k: kindName(k)}))}</h2></div><button type="button" class="icon-button" data-kc-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="modal-body kc-dlg-body">
                <div class="ui-filters kc-dlg-tabs" role="tablist"><button type="button" role="tab" data-kc-tab="lib">📚 ${esc(T('Bibliothèque de formes'))}</button><button type="button" role="tab" data-kc-tab="mine">✏️ ${esc(T('Mes formes'))} (${mine.length})</button></div>
                <div data-kc-pane="lib"></div><div data-kc-pane="mine">${mineHtml}</div>
            </div>`;
        document.body.appendChild(el);
        let picker = null;
        const show = t => {
            el.querySelectorAll('[data-kc-tab]').forEach(b => { const on = b.dataset.kcTab === t; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
            el.querySelectorAll('[data-kc-pane]').forEach(p => { p.hidden = p.dataset.kcPane !== t; });
            if (t === 'lib' && !picker) {
                const host = el.querySelector('[data-kc-pane="lib"]'), SP = root.LCNDA_EXT?.shapePicker;
                if (!SP) host.innerHTML = `<p class="muted">${esc(T('La bibliothèque de formes n’est pas disponible.'))}</p>`;
                else picker = SP.mount(host, {current: (LIB_RX.exec(cur) || [])[1] || '', accept: sh => okD(sh.d), onPick: sh => { setShape(k, {k: sh.k, n: sh.n, d: sh.d, s: sh.s || 100, eo: sh.eo}); el.close(); }});
                setTimeout(() => picker?.focus(), 0);
            }
        };
        el.addEventListener('click', e => {
            if (e.target === el || e.target.closest('[data-kc-x]')) { el.close(); return; }
            const t = e.target.closest('[data-kc-tab]'); if (t) { show(t.dataset.kcTab); return; }
            const m = e.target.closest('[data-kc-mine]'); if (m) { setShape(k, m.dataset.kcMine); el.close(); }
        });
        el.addEventListener('close', () => { picker?.destroy(); el.remove(); });
        show(tab); el.showModal();
        return el;
    }
    /** l'aperçu d'un dessin {paths, vb} (fenêtre « Mes formes ») */
    function shapeSvgOf(g, fill, size) {
        const f = fit(g.vb);
        return `<svg viewBox="-1 -1 26 26" width="${size}" height="${size}" aria-hidden="true" focusable="false"><g transform="${f.tr}">${pathsHtml(g, ` fill="${esc(fill)}"`)}</g></svg>`;
    }
    /** la fenêtre de couleur de l'app, ouverte sur un bouton (pastille de la légende) */
    function openPicker(k, anchor) {
        if (!KEYS.includes(k)) return;
        const start = color(k); let last = start;
        if (UI().openColorBox) {
            // les essais se voient tout de suite ; un seul ↶ Annuler quand on valide
            UI().openColorBox(anchor, {get: () => last, set: (v, final) => {
                const c = hex(String(v || '').slice(0, 7)); if (!c) return; last = c;
                if (final) { const cur = read(); write({...cur, colors: {...cur.colors, [k]: start}}, {silent: true}); setColor(k, c); }
                else setColor(k, c, {live: true});
            }});
            return;
        }
        const inp = document.createElement('input'); inp.type = 'color'; inp.value = start; inp.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
        document.body.appendChild(inp); inp.addEventListener('change', () => { setColor(k, inp.value); inp.remove(); }); inp.click();
    }
    function goSettings() {
        const st = A().state; if (!st) return;
        st.maintenanceTab = 'design_maps'; A().persistUiState?.(); A().setModule?.('maintenance');
        const find = (n = 0) => { const el = document.querySelector('[data-kc-panel]'); if (el && el.offsetParent) { el.scrollIntoView({block: 'start', behavior: 'smooth'}); el.classList.add('is-flash'); setTimeout(() => el.classList.remove('is-flash'), 1600); } else if (n < 40) setTimeout(() => find(n + 1), 150); };
        find();
    }

    /* ───── Réglages → Cartes et fonds de carte ───── */
    const MORE = '__lib';
    const HELP = 'Un losange = un lieu ; un rond avec un nombre = plusieurs lieux proches regroupés, de la couleur de la sorte la plus fréquente.';
    function panelHtml() {
        return `<section class="maintenance-panel kc-panel" data-kc-panel aria-labelledby="kc-title"></section>`;
    }
    let splitOpen = false, tsplitOpen = false;
    /** « Taille des formes » : curseur + champ (en % ou en px), « Par défaut » ; une ligne par sorte (« Régler chaque sorte à part… ») ; les regroupements */
    function sizeHtml(c) {
        const px = c.unit === 'px', show = v => (px ? Math.round(BASE_PX * v / 100) : v);
        const row = (kind, label, val, def, defHelp) => {
            const on = !!val, v = val || def;
            return `<div class="kc-size-row${kind && kind !== 'cluster' ? ' is-kind' : ''}" data-kc-size-row="${kind}"><span class="kc-size-lab">${esc(label)}</span>
                <button type="button" class="kc-size-def${on ? '' : ' is-on'}" data-kc-size-def="${kind}" aria-pressed="${!on}" title="${esc(T(defHelp))}">${esc(T('Par défaut'))}</button>
                <input type="range" min="${SIZE_MIN}" max="${SIZE_MAX}" step="5" value="${v}" data-kc-size="${kind}" aria-label="${esc(label)}" class="${on ? '' : 'is-default'}">
                <input type="number" class="kc-size-num" min="${show(SIZE_MIN)}" max="${show(SIZE_MAX)}" step="1" value="${on ? show(v) : ''}" placeholder="${show(v)}" data-kc-size-num="${kind}" aria-label="${esc(label)}"><small class="kc-size-u">${px ? 'px' : '%'}</small></div>`; // le champ juste après le curseur : l'app n'en ajoute pas un second (app-ui.js)
        };
        const split = splitOpen || !!c.sizes;
        return `<div class="kc-size" role="group" aria-label="${esc(T('Taille des formes'))}">
            <div class="kc-size-head"><b>${esc(T('Taille des formes'))}</b><label class="kc-size-unit"><span class="muted">${esc(T('Unité'))}</span><select data-kc-size-unit aria-label="${esc(T('Unité'))}"><option value=""${px ? '' : ' selected'}>%</option><option value="px"${px ? ' selected' : ''}>px</option></select></label></div>
            ${row('', T('Toutes les sortes'), c.size && c.size !== 100 ? c.size : 0, 100, 'La taille de départ (100 %)')}
            ${split ? `${KINDS.map(([k, name]) => row(k, T(name), c.sizes?.[k] || 0, c.size || 100, 'Comme les autres sortes')).join('')}<button type="button" class="link-button kc-size-link" data-kc-size-split="off">${esc(T('Toutes les sortes pareilles'))}</button>`
                : `<button type="button" class="link-button kc-size-link" data-kc-size-split="on">${esc(T('Régler chaque sorte à part…'))}</button>`}
            ${row('cluster', T('Ronds avec un nombre (regroupements)'), c.csize || 0, c.size || 100, 'Comme les formes')}
            <small class="muted">${esc(T('Sur la Carte (animation et superposition comprises), la carte d’une fiche, l’export et l’impression. Un nombre ne descend jamais sous 80 % pour rester lisible.'))}</small></div>`;
    }
    /** 🔤 l'aperçu du texte : un regroupement « 37 » et un point « 4 » de chaque taille réglée, à leur vraie taille */
    function tpvHtml() {
        const c = read(), item = (k, cluster, n) => {
            const sk = cluster ? clusterK() : sizeK(k, true), w = Math.round((cluster ? 34 : BASE_PX + 6) * sk), shp = cluster ? 'circle' : shapeOf(k), col = color(k);
            const px = textPx(k, cluster ? 12 : 11, {cluster});
            return `<span class="kc-tpv-it" style="width:${w}px;height:${w}px" title="${esc(cluster ? T('Ronds avec un nombre (regroupements)') : kindName(k))}">${shapeSvg(shp, col, {size: w, cls: 'kc-tpv-shape'})}<b style="font-size:${px}px;color:${textOn(col)}">${n}</b></span>`;
        };
        const kinds = c.tsizes ? KEYS.filter(k => c.tsizes[k]).slice(0, 3) : [];
        return item('births', true, 37) + item('births', false, 4) + kinds.filter(k => k !== 'births').map(k => item(k, false, 2)).join('');
    }
    /** 🔤 « Taille du texte » : comme « Taille des formes », plus le choix « Suivre la taille de la forme » / « Taille fixe » */
    function textHtml(c) {
        const px = c.tunit === 'px', show = v => (px ? Math.round(TXT_BASE * v / 100) : v), fixed = c.tmode === 'fixed';
        const row = (kind, label, val, def, defHelp) => {
            const on = !!val, v = val || def;
            return `<div class="kc-size-row${kind && kind !== 'cluster' ? ' is-kind' : ''}" data-kc-tsize-row="${kind}"><span class="kc-size-lab">${esc(label)}</span>
                <button type="button" class="kc-size-def${on ? '' : ' is-on'}" data-kc-tsize-def="${kind}" aria-pressed="${!on}" title="${esc(T(defHelp))}">${esc(T('Par défaut'))}</button>
                <input type="range" min="${SIZE_MIN}" max="${SIZE_MAX}" step="5" value="${v}" data-kc-tsize="${kind}" aria-label="${esc(T('Taille du texte'))} · ${esc(label)}" class="${on ? '' : 'is-default'}">
                <input type="number" class="kc-size-num" min="${show(SIZE_MIN)}" max="${show(SIZE_MAX)}" step="1" value="${on ? show(v) : ''}" placeholder="${show(v)}" data-kc-tsize-num="${kind}" aria-label="${esc(T('Taille du texte'))} · ${esc(label)}"><small class="kc-size-u">${px ? 'px' : '%'}</small></div>`;
        };
        const split = tsplitOpen || !!c.tsizes;
        return `<div class="kc-size kc-text" role="group" aria-label="${esc(T('Taille du texte'))}">
            <div class="kc-size-head"><b>${esc(T('Taille du texte'))}</b><label class="kc-size-unit"><span class="muted">${esc(T('Unité'))}</span><select data-kc-tsize-unit aria-label="${esc(T('Unité'))} · ${esc(T('Taille du texte'))}"><option value=""${px ? '' : ' selected'}>%</option><option value="px"${px ? ' selected' : ''}>px</option></select></label></div>
            <div class="kc-tmode" role="radiogroup" aria-label="${esc(T('Le texte dans les formes'))}">
                <label class="kc-tmode-opt${fixed ? '' : ' is-on'}"><input type="radio" name="kc-tmode" value="" data-kc-tmode ${fixed ? '' : 'checked'}><span><b>${esc(T('Suivre la taille de la forme'))}</b><small class="muted">${esc(T('Le nombre grandit et rapetisse avec sa forme.'))}</small></span></label>
                <label class="kc-tmode-opt${fixed ? ' is-on' : ''}"><input type="radio" name="kc-tmode" value="fixed" data-kc-tmode ${fixed ? 'checked' : ''}><span><b>${esc(T('Taille fixe'))}</b><small class="muted">${esc(T('Le nombre garde sa taille, quelle que soit la forme.'))}</small></span></label>
            </div>
            ${row('', T('Toutes les sortes'), c.tsize && c.tsize !== 100 ? c.tsize : 0, 100, fixed ? 'La taille de départ (100 % = 12 px)' : 'La taille de départ (100 %)')}
            ${split ? `${KINDS.map(([k, name]) => row(k, T(name), c.tsizes?.[k] || 0, c.tsize || 100, 'Comme les autres sortes')).join('')}<button type="button" class="link-button kc-size-link" data-kc-tsize-split="off">${esc(T('Toutes les sortes pareilles'))}</button>`
                : `<button type="button" class="link-button kc-size-link" data-kc-tsize-split="on">${esc(T('Régler chaque sorte à part…'))}</button>`}
            ${row('cluster', T('Ronds avec un nombre (regroupements)'), c.tcsize || 0, c.tsize || 100, 'Comme les autres textes')}
            <div class="kc-tpv" data-kc-tpv aria-hidden="true">${tpvHtml()}</div>
            <small class="muted">${esc(T('Le nombre des points et des regroupements, et le symbole de la carte d’une fiche ; partout où vont ces couleurs. Jamais sous {n} px pour rester lisible.', {n: TXT_MIN}))}</small></div>`;
    }
    function drawPanel(box) {
        const c = read(), focus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset : null;
        const presetBtn = ([id, name, cols, shapes, help]) => `<button type="button" class="kc-preset${c.preset === id || (!c.preset && id === 'default' && isDefault({...c, shapes: false})) ? ' is-on' : ''}" data-kc-preset="${id}" title="${esc(T(help))}" aria-pressed="${c.preset === id}">
            <span class="kc-preset-sw" aria-hidden="true">${KEYS.map(k => shapes ? shapeSvg(DEFAULT_SHAPE[k], cols[k], {size: 13, stroke: '#111', sw: 2.4}) : `<i style="background:${cols[k]}"></i>`).join('')}</span><span>${esc(T(name))}</span></button>`;
        const row = ([k, name]) => `<div class="kc-row" data-kc-row="${k}"><span class="kc-prev" aria-hidden="true">${shapeSvg(shapeOf(k), c.colors[k], {size: 20})}</span>
            <span class="kc-name">${esc(T(name))}</span><span class="kc-color" data-kc-color="${k}"></span><small class="muted kc-hex">${esc(c.colors[k].toUpperCase())}${NAMES[c.colors[k]] ? ' · ' + esc(T(NAMES[c.colors[k]])) : ''}</small>
            <select class="kc-shape-sel" data-kc-shape="${k}" aria-label="${esc(T('Forme des « {k} »', {k: T(name)}))}">${SHAPES.map(([s, l]) => `<option value="${s}"${shapeOf(k) === s ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}${isCustom(shapeOf(k)) ? `<option value="${esc(shapeOf(k))}" selected>${PERSO_RX.test(shapeOf(k)) ? '✏️' : '📚'} ${esc(shapeName(shapeOf(k)))}</option>` : ''}<option value="${MORE}">${esc(T('📚 Choisir dans la bibliothèque…'))}</option></select></div>`; // la forme se choisit toujours (sans la case cochée : les autres sortes gardent le losange)
        box.innerHTML = `<h3 id="kc-title">🎨 ${esc(T('Couleurs de la carte'))}</h3>
            <p class="muted">${esc(T('Les couleurs des sortes d’événements sur la Carte : les lieux, les regroupements, la légende, la carte d’une fiche, l’animation, la superposition, l’export et l’impression.'))}</p>
            <p class="muted kc-help">${esc(T(HELP))}</p>
            <div class="kc-presets" role="group" aria-label="${esc(T('Palettes'))}">${PRESETS.map(presetBtn).join('')}</div>
            <div class="kc-rows">${KINDS.map(row).join('')}</div>
            <label class="checkbox-line kc-shapes"><input type="checkbox" data-kc-shapes ${c.shapes ? 'checked' : ''}><span><b>${esc(T('Formes différentes par sorte'))}</b><br><small class="muted">${esc(T('Triangle, carré, croix, étoile… : les sortes se distinguent aussi sans la couleur (impression en noir et blanc, daltonisme).'))}</small></span></label>
            ${sizeHtml(c)}
            ${textHtml(c)}
            <div class="kc-foot"><button type="button" class="button small secondary" data-kc-reset title="${esc(T('Remettre les couleurs de départ'))}" ${isDefault(c) ? 'disabled' : ''}>↺ ${esc(T('Remettre comme au départ'))}</button></div>`;
        box.querySelectorAll('[data-kc-color]').forEach(slot => {
            const k = slot.dataset.kcColor;
            if (UI().colorField) {
                const cf = UI().colorField({value: c.colors[k], compact: true}); slot.appendChild(cf);
                const btn = cf.querySelector('button'); if (btn) btn.setAttribute('aria-label', T('Couleur des « {k} »', {k: kindName(k)}));
                let start = null;
                cf.input.addEventListener('input', () => { if (start === null) start = read().colors[k]; setColor(k, cf.value, {live: true}); });
                cf.input.addEventListener('change', () => { const v = hex(cf.value); const s = start ?? read().colors[k]; start = null; if (!v) return; const cur = read(); write({...cur, colors: {...cur.colors, [k]: s}}, {silent: true}); setColor(k, v); });
            } else {
                slot.innerHTML = `<input type="color" value="${c.colors[k]}" aria-label="${esc(T('Couleur des « {k} »', {k: kindName(k)}))}">`;
                slot.firstChild.addEventListener('change', e => setColor(k, e.target.value));
            }
        });
        if (focus) { const sel = Object.keys(focus).map(x => `[data-${x.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${CSS.escape(focus[x] || '')}"]`).join(''); try { box.querySelector(sel)?.focus(); } catch (_) {} }
    }
    function inject() {
        if (!root.document) return;
        const ed = document.querySelector('.tile-layer-editor'); if (!ed || !ed.parentElement || ed.parentElement.querySelector(':scope > [data-kc-panel]')) return;
        ed.parentElement.insertAdjacentHTML('beforeend', panelHtml());
        drawPanel(ed.parentElement.querySelector(':scope > [data-kc-panel]'));
    }
    if (root.document && root.addEventListener) {
        document.addEventListener('click', e => {
            const t = e.target.closest?.('[data-kc-preset], [data-kc-reset], [data-kc-pick], [data-kc-settings], [data-kc-size-def], [data-kc-size-split], [data-kc-tsize-def], [data-kc-tsize-split]'); if (!t) return;
            if (t.dataset.kcSizeDef !== undefined) setSize(t.dataset.kcSizeDef, null);
            else if (t.dataset.kcTsizeDef !== undefined) setTextSize(t.dataset.kcTsizeDef, null);
            else if (t.dataset.kcTsizeSplit) { tsplitOpen = t.dataset.kcTsizeSplit === 'on'; if (!tsplitOpen && read().tsizes) { const cur = read(); commit({...cur, tsizes: {}}, T('Le même texte pour toutes les sortes.')); } else document.querySelectorAll('[data-kc-panel]').forEach(drawPanel); }
            else if (t.dataset.kcSizeSplit) { splitOpen = t.dataset.kcSizeSplit === 'on'; if (!splitOpen && read().sizes) { const cur = read(); commit({...cur, sizes: {}}, T('Toutes les sortes à la même taille.')); } else document.querySelectorAll('[data-kc-panel]').forEach(drawPanel); }
            else if (t.dataset.kcPreset) applyPreset(t.dataset.kcPreset);
            else if (t.hasAttribute('data-kc-reset')) reset();
            else if (t.dataset.kcPick) { e.preventDefault(); e.stopPropagation(); openPicker(t.dataset.kcPick, t); }
            else if (t.hasAttribute('data-kc-settings')) { e.preventDefault(); goSettings(); }
        });
        // taille : le curseur se voit tout de suite sur la carte ; un seul ↶ Annuler quand on le lâche
        const sizeStart = {};
        const fromField = v => { const n = Number(v); if (v === '' || !Number.isFinite(n)) return null; return read().unit === 'px' ? n / BASE_PX * 100 : n; };
        const tStart = {};
        const fromTField = v => { const n = Number(v); if (v === '' || !Number.isFinite(n)) return null; return read().tunit === 'px' ? n / TXT_BASE * 100 : n; };
        document.addEventListener('input', e => {
            const tr = e.target.closest?.('[data-kc-tsize]');
            if (tr) {
                const kind = tr.dataset.kcTsize; if (!(kind in tStart)) tStart[kind] = JSON.parse(JSON.stringify(read()));
                setTextSize(kind, tr.value, {live: true});
                const num = tr.parentElement.querySelector('[data-kc-tsize-num]'); if (num) num.value = read().tunit === 'px' ? Math.round(TXT_BASE * tr.value / 100) : tr.value;
                tr.classList.remove('is-default'); return;
            }
            const r = e.target.closest?.('[data-kc-size]'); if (!r) return;
            const kind = r.dataset.kcSize; if (!(kind in sizeStart)) sizeStart[kind] = JSON.parse(JSON.stringify(read()));
            setSize(kind, r.value, {live: true});
            const num = r.parentElement.querySelector('[data-kc-size-num]'); if (num) num.value = read().unit === 'px' ? Math.round(BASE_PX * r.value / 100) : r.value;
            r.classList.remove('is-default');
        });
        document.addEventListener('change', e => {
            if (e.target.matches?.('[data-kc-size]')) { const kind = e.target.dataset.kcSize, v = e.target.value; if (kind in sizeStart) { write(sizeStart[kind], {silent: true}); delete sizeStart[kind]; } setSize(kind, v); return; }
            if (e.target.matches?.('[data-kc-size-num]')) { setSize(e.target.dataset.kcSizeNum, fromField(e.target.value)); return; }
            if (e.target.matches?.('[data-kc-size-unit]')) { setSizeUnit(e.target.value); return; }
            if (e.target.matches?.('[data-kc-tsize]')) { const kind = e.target.dataset.kcTsize, v = e.target.value; if (kind in tStart) { write(tStart[kind], {silent: true}); delete tStart[kind]; } setTextSize(kind, v); return; }
            if (e.target.matches?.('[data-kc-tsize-num]')) { setTextSize(e.target.dataset.kcTsizeNum, fromTField(e.target.value)); return; }
            if (e.target.matches?.('[data-kc-tsize-unit]')) { setTextUnit(e.target.value); return; }
            if (e.target.matches?.('[data-kc-tmode]')) { setTextMode(e.target.value); return; }
            if (e.target.matches?.('[data-kc-shapes]')) setShapes(e.target.checked);
            else if (e.target.matches?.('[data-kc-shape]')) {
                const k = e.target.dataset.kcShape;
                if (e.target.value === MORE) { e.target.value = shapeOf(k); openShapeDialog(k); } // le menu garde la forme actuelle tant qu'on n'a rien choisi
                else setShape(k, e.target.value);
            }
        });
        root.addEventListener('storage', e => { if (e.key === KEY) { cache = null; refresh(); } else if (e.key === 'genealogie-avatar-shapes' || e.key === 'genealogie-board-prefs') pCache = null; });
        const mo = new MutationObserver(muts => { if (muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('.tile-layer-editor, [data-lfc-panel]') || n.querySelector?.('.tile-layer-editor'))))) inject(); });
        const start = () => { mo.observe(document.body, {childList: true, subtree: true}); inject(); };
        if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, {once: true});
    }
    return {KEY, EVT, KINDS, KEYS, DEFAULT, DEFAULT_SHAPE, SHAPES, PATHS, PRESETS, NAMES, HELP, luminance, contrast, textOn, clean, read, write, isDefault, color, shapesOn, shapeOf,
        kindOf, groupKind, kindName, shapeSvg, drawShape, personMapPoint, setColor, applyPreset, reset, setShapes, setShape, openPicker, goSettings, inject, refresh,
        geom, persoList, shapeName, openShapeDialog, D_RX, sizeK, clusterK, setSize, SIZE_MIN, SIZE_MAX, BASE_PX,
        textK, textPx, textFs, textFixed, setTextSize, setTextMode, setTextUnit, TXT_MIN, TXT_BASE, pmText,
        _reload: () => { cache = null; pCache = null; return read(); }};
});
