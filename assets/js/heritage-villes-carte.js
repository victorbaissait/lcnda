/* LCNDA — 🏙 Villes affichées… sur toutes les cartes (maquette validée : docs/design/projections-villes.html, section 2).
 * Un module partagé : la même fenêtre et le même dessin pour
 *   · la 🗺 Carte de l'app (app-carte.js : bouton dans la barre d'outils, calque svg.vc-svg repris à l'export et à l'impression ;
 *     réglage genealogie-map-villes, sur cet appareil ou par défaut pour le site) ;
 *   · les cartes des diagrammes (o.mapCities, gardé DANS le diagramme : heritage-diagram-cartes.js dessine overlayDiagram,
 *     ⚙️ Personnaliser → 🧭 Projection et la barre « 🗺 Cadrage » ont le bouton) ;
 *   · la Carte libre (spec.mapCities : outil « 🏙 Villes affichées… », crochets prepare / overlay de heritage-carte-libre.js) ;
 *   · le widget 🗺 Une carte des tableaux (heritage-boards.js : it.mapCities, des repères en plus).
 * Lesquelles : Aucune (par défaut) · Celles que je choisis (recherche : lieux de l'arbre, communes déjà chargées, les 562 grandes
 *   villes de assets/data/geo/metros-monde.json, listes 🧰 Données qui ont des coordonnées ; clic sur la carte ; liste collée
 *   « nom ; latitude ; longitude », le lecteur des « propres points » de heritage-diagram-plus-proche.js) · Les grandes villes de la
 *   zone (filtrées sur le cadrage) · Les lieux de ma famille (api villes_famille, lib/villes_carte.php : jamais un lieu qui n'apparaît
 *   que par une fiche confidentielle ; invités et consultation : les lieux des fiches visibles seulement).
 * Allure : un point et le nom (défaut), le nom seul, une étiquette encadrée ; ⚙️ forme, taille, couleur (UI.colorField), police
 *   (LCNDA_FONTS), taille du texte, halo, place du nom (automatique sans chevauchement, à droite, au-dessus), gras pour certaines villes,
 *   langue des noms (app ou locale, champ ns de metros-monde), à partir de quel zoom (Carte de l'app).
 * Listes nommées réutilisables partout : localStorage genealogie-villes-listes [{name, list}] (↶ Annuler pour une suppression).
 * Invités et mode consultation : ils voient les villes enregistrées, sans les changer (pas de bouton).
 * API : window.LCNDA_EXT.villesCarte = {DEF, norm, active, needs, citiesFor, layerSvg, overlayDiagram, open, savedLists, loadBig, loadFamily, mercatorPick}
 * Essai : tests/test-projections-villes.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP;
    const GC = () => ext.diagramCartes;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'-]/g, ' ').trim();
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = v => Math.round(v * 10) / 10;
    const num = v => { if (v === '' || v == null) return NaN; const x = Number(String(v).replace(',', '.').trim()); return Number.isFinite(x) ? x : NaN; };
    const ro = () => typeof document !== 'undefined' && (!!document.body?.classList.contains('is-kiosk') || !!document.documentElement?.classList.contains('base-readonly'));
    const LISTS_KEY = 'genealogie-villes-listes', MAP_KEY = 'genealogie-map-villes';
    const MAX = 300;

    /* ═════════ le réglage ═════════ */
    const DEF = {mode: 'none', list: [], look: 'dot', shape: 'circle', size: 4, color: '#c62828', font: '', fs: 12, halo: 1, place: 'auto', lang: 'app', minZoom: 0, dist: 70, lw: 2, ring: 1, frame: 0, maxw: 34}; // dist, lw, ring, frame, maxw : l'étiquette au bout d'un trait
    const DIRS = [[0, -1], [.75, -.66], [1, 0], [.75, .66], [0, 1], [-.75, .66], [-1, 0], [-.75, -.66]]; // où va le trait : ↑ ↗ → ↘ ↓ ↙ ← ↖
    const MODES = ['none', 'chosen', 'big', 'family'], LOOKS = ['dot', 'name', 'box', 'lead'], SHAPES = ['circle', 'square', 'star', 'capital'], PLACES = ['auto', 'right', 'top'];
    const cityOk = c => c && typeof c === 'object' && Number.isFinite(num(c.lat)) && Number.isFinite(num(c.lon)) && Math.abs(num(c.lat)) <= 90 && Math.abs(num(c.lon)) <= 180;
    const cleanCity = c => ({n: String(c.n ?? c.name ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80) || '?', lat: Math.round(num(c.lat) * 1e5) / 1e5, lon: Math.round(num(c.lon) * 1e5) / 1e5, ...(c.b ? {b: 1} : {}), ...(c.ns && typeof c.ns === 'object' ? {ns: c.ns} : {}), ...(c.c ? {c: String(c.c).slice(0, 3)} : {}),
        // son texte à soi, la direction de son trait (0 à 7) et sa longueur (× la longueur commune)
        ...(String(c.t || '').trim() ? {t: String(c.t).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120)} : {}), ...(c.d !== '' && c.d !== null && Number.isInteger(Number(c.d)) && Number(c.d) >= 0 && Number(c.d) < 8 && c.d !== undefined ? {d: Number(c.d)} : {}), ...(num(c.k) > 0 && num(c.k) !== 1 ? {k: clamp(num(c.k), .2, 5)} : {})});
    function norm(c0) {
        const c = c0 && typeof c0 === 'object' ? c0 : {};
        const o = {...DEF};
        if (MODES.includes(c.mode)) o.mode = c.mode;
        o.list = (Array.isArray(c.list) ? c.list : []).filter(cityOk).slice(0, MAX).map(cleanCity);
        if (LOOKS.includes(c.look)) o.look = c.look;
        if (SHAPES.includes(c.shape)) o.shape = c.shape;
        if (PLACES.includes(c.place)) o.place = c.place;
        const sz = num(c.size); if (Number.isFinite(sz)) o.size = clamp(sz, 1, 14);
        const fs = num(c.fs); if (Number.isFinite(fs)) o.fs = clamp(fs, 7, 36);
        if (/^#[0-9a-f]{6}$/i.test(String(c.color || ''))) o.color = String(c.color).toLowerCase();
        if (typeof c.font === 'string') o.font = c.font.slice(0, 120);
        o.halo = c.halo === 0 || c.halo === false || c.halo === '0' ? 0 : 1;
        for (const [k, a, b] of [['dist', 10, 300], ['lw', .5, 8], ['maxw', 8, 80]]) { const v = num(c[k]); if (Number.isFinite(v)) o[k] = clamp(v, a, b); }
        o.ring = c.ring === 0 || c.ring === false || c.ring === '0' ? 0 : 1; o.frame = c.frame === 1 || c.frame === true || c.frame === '1' ? 1 : 0;
        o.lang = c.lang === 'local' ? 'local' : 'app';
        const mz = num(c.minZoom); o.minZoom = Number.isFinite(mz) ? clamp(Math.round(mz), 0, 18) : 0;
        return o;
    }
    const active = c => !!c && typeof c === 'object' && MODES.includes(c.mode) && c.mode !== 'none';
    /** ce que la carte des diagrammes doit charger avant de dessiner (needBases) */
    const needs = c => (!active(c) ? [] : c.mode === 'big' ? ['@villes'] : c.mode === 'family' ? ['@villes-famille'] : []);

    /* ═════════ les sources ═════════ */
    let bigMem = null, famMem = null;
    /** les 562 grandes villes (nom français, noms dans les autres langues, pays, taille du réseau pour ranger les plus grandes) */
    function loadBig() {
        if (bigMem) return bigMem;
        bigMem = fetch('assets/data/geo/metros-monde.json', {credentials: 'same-origin'}).then(r => { if (!r.ok) throw new Error(i18n('La liste des villes est introuvable.')); return r.json(); })
            .then(j => (Array.isArray(j?.villes) ? j.villes : []).map(c => ({n: String(c.n || '').slice(0, 60), c: String(c.c || '').slice(0, 3), ns: c.ns && typeof c.ns === 'object' ? c.ns : {}, lat: Number(c.lat), lon: Number(c.lon), w: Number(c.stations) || Number(c.size) / 1e5 || 0})).filter(c => c.n && Number.isFinite(c.lat) && Number.isFinite(c.lon)))
            .catch(e => { bigMem = null; throw e; });
        return bigMem;
    }
    /** les lieux de la famille (serveur : jamais un lieu qui ne vient que d'une fiche confidentielle) */
    function loadFamily(force = false) {
        if (famMem && !force) return famMem;
        famMem = Promise.resolve(A()?.api?.('villes_famille', {})).then(r => (Array.isArray(r?.places) ? r.places : []).filter(cityOk).map(p => ({n: String(p.n || ''), full: String(p.full || p.n || ''), lat: Number(p.lat), lon: Number(p.lon), w: Number(p.k) || 1})))
            .catch(e => { famMem = null; throw e; });
        return famMem;
    }
    const memData = {big: null, fam: null};
    loadBig.sync = () => memData.big; loadFamily.sync = () => memData.fam;
    const warm = mode => { if (mode === 'big' && !memData.big) return loadBig().then(d => (memData.big = d)); if (mode === 'family' && !memData.fam) return loadFamily().then(d => (memData.fam = d)); return Promise.resolve(); };

    /** les villes à dessiner pour un cadrage [ouest, sud, est, nord] ; null = pas encore chargées */
    function citiesFor(c, view, max = 60) {
        if (!active(c)) return [];
        if (c.mode === 'chosen') return c.list.slice(0, MAX);
        const src = c.mode === 'big' ? (memData.big || GC()?.loaded?.('@villes')) : (memData.fam || GC()?.loaded?.('@villes-famille'));
        if (!src) return null;
        const v = Array.isArray(view) && view.length === 4 ? view : [-180, -90, 180, 90];
        const inV = q => q.lat >= v[1] && q.lat <= v[3] && (v[2] - v[0] >= 359 || (v[0] <= v[2] ? q.lon >= v[0] && q.lon <= v[2] : q.lon >= v[0] || q.lon <= v[2]));
        return src.filter(inV).sort((a, b) => (b.w || 0) - (a.w || 0)).slice(0, max);
    }

    /* ═════════ le nom ═════════ */
    const LOCAL = {PT: 'pt', BR: 'pt', DE: 'de', AT: 'de', CH: 'de', ES: 'es', MX: 'es', AR: 'es', CL: 'es', CO: 'es', PE: 'es', VE: 'es', IT: 'it', NL: 'nl', BE: 'nl', PL: 'pl', GB: 'en', US: 'en', CA: 'en', AU: 'en', IE: 'en', NZ: 'en', IN: 'en', SG: 'en'};
    function nameOf(c, cfg) {
        const ns = c.ns && typeof c.ns === 'object' ? c.ns : null; if (!ns) return c.n;
        if (cfg.lang === 'local') { const l = LOCAL[String(c.c || '').toUpperCase()]; return (l && ns[l]) || c.n; }
        const app = String(root.LCNDA_I18N?.lang || 'fr').slice(0, 2); return app === 'fr' ? c.n : ns[app] || c.n;
    }

    /* ═════════ le dessin (SVG), par-dessus n'importe quelle carte ═════════ */
    const fontStack = k => { try { const s = k && root.LCNDA_FONTS?.stack?.(k); if (s) return s; } catch (_) {} return 'system-ui,-apple-system,"Segoe UI",sans-serif'; };
    function shapeSvg(shape, x, y, s, color) {
        const st = `fill="${color}" stroke="#111" stroke-width="1"`;
        if (shape === 'square') return `<rect x="${r1(x - s)}" y="${r1(y - s)}" width="${r1(2 * s)}" height="${r1(2 * s)}" ${st}/>`;
        if (shape === 'star' || shape === 'capital') { let d = ''; const R = shape === 'capital' ? s * 1.05 : s * 1.35, ri = R * .45; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : R; d += (i ? 'L' : 'M') + r1(x + rr * Math.cos(a)) + ' ' + r1(y + rr * Math.sin(a)); }
            return shape === 'capital' ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s * 1.6)}" fill="#fff" stroke="#111" stroke-width="1.2"/><path d="${d}Z" fill="${color}"/>` : `<path d="${d}Z" ${st}/>`; }
        return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s)}" ${st}/>`;
    }
    /** project(lon, lat) → [x, y] en pixels (ou null) ; w, h : la taille ; renvoie un <g data-villes> */
    /** l'étiquette au bout d'un trait : un point cerclé, un trait, un texte à soi ({valeur} : le chiffre de la zone où tombe le point). Chaque étiquette cherche la
     *  première place vide autour de son point (plutôt hors des terres, jamais sur une autre), sauf si on a choisi sa direction */
    function leadSvg(c, list, project, w, h, aide) {
        const u = clamp(w / 1000, .5, 1.6), ff = fontStack(c.font), P = [], boxes = [], traits = []; let svg = '';
        list.forEach(city => { let q = null; try { q = project(city.lon, city.lat); } catch (_) { q = null; } if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1]) || q[0] < 0 || q[1] < 0 || q[0] > w || q[1] > h) return; P.push({city, x: q[0], y: q[1]}); });
        P.forEach(p => { const s = c.size * (p.city.b ? 1.25 : 1) * Math.max(.7, u) + 2; boxes.push([p.x - s, p.y - s, p.x + s, p.y + s]); });
        const hit = b => boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]), coupe = (a, b) => traits.some(([p, q]) => { const d = (A, B, C) => (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); return d(a, b, p) * d(a, b, q) < 0 && d(p, q, a) * d(p, q, b) < 0; });
        const terre = typeof aide?.terre === 'function' ? aide.terre : () => false;
        P.sort((a, b) => Math.hypot(b.x - w / 2, b.y - h / 2) - Math.hypot(a.x - w / 2, a.y - h / 2)).forEach(({city, x, y}) => {
            const bold = !!city.b, fs = Math.max(8, c.fs * (bold ? 1.18 : 1) * Math.max(.8, u)), s = c.size * (bold ? 1.25 : 1) * Math.max(.7, u), nom = nameOf(city, c), brut = city.t || nom;
            const texte = /\{valeur\}/i.test(brut) ? brut.replace(/\{valeur\}/gi, (typeof aide?.valeur === 'function' && aide.valeur(city.lon, city.lat)) || '…') : brut, L = []; let l = '';
            texte.split(/ +(?![:;!?%»])/).forEach(m => { if (l && (l + ' ' + m).length > c.maxw) { L.push(l); l = m; } else l = l ? l + ' ' + m : m; }); if (l) L.push(l);
            const tw = Math.max(...L.map(t => t.length)) * fs * .57, lh = fs * 1.18, th = L.length * lh, pad = c.frame ? fs * .35 : 2; let best = null, cout = Infinity;
            (city.d === undefined ? DIRS.map((_, i) => i) : [city.d]).forEach(d => (city.d === undefined && !city.k ? [1, 1.6, 2.4, .6, 3.4] : [city.k || 1]).forEach(k => {
                const [dx, dy] = DIRS[d], D = c.dist * u * k + s, ex = x + dx * D, ey = y + dy * D, an = dx > .3 ? 'start' : dx < -.3 ? 'end' : 'middle';
                const x0 = an === 'start' ? ex + 3 : an === 'end' ? ex - 3 - tw : ex - tw / 2, y0 = dy < -.9 ? ey - th - 2 : dy > .9 ? ey + 2 : ey - th / 2, b = [x0 - pad, y0 - pad, x0 + tw + pad, y0 + th + pad];
                const dehors = Math.max(0, 2 - b[0]) + Math.max(0, 2 - b[1]) + Math.max(0, b[2] - w + 2) + Math.max(0, b[3] - h + 2); let t = 0; if (dehors < 1) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if (terre(b[0] + (b[2] - b[0]) * (i + .5) / 4, b[1] + (b[3] - b[1]) * (j + .5) / 2)) t++;
                if (dehors < 1) for (let i = 2; i < 8; i++) if (terre(x + (ex - x) * i / 8, y + (ey - y) * i / 8)) t += .4; // un trait court, qui ne traverse pas la carte
                const v = dehors * 30 + (hit(b) ? 1500 : 0) + (coupe([x, y], [ex, ey]) ? 400 : 0) + t * 55 + D * .8; if (v < cout) { cout = v; best = {ex, ey, an, x0, y0, b, dx, dy}; }
            }));
            boxes.push(best.b); traits.push([[x, y], [best.ex, best.ey]]);
            const tx = best.an === 'start' ? best.x0 : best.an === 'end' ? best.x0 + tw : best.x0 + tw / 2, halo = c.halo && !c.frame ? ' stroke="#fff" stroke-width="' + r1(fs * .28) + '" paint-order="stroke" stroke-linejoin="round"' : '';
            svg += `<g data-ville="${esc(nom)}"><title>${esc(texte)}</title><line x1="${r1(x)}" y1="${r1(y)}" x2="${r1(best.ex)}" y2="${r1(best.ey)}" stroke="#111" stroke-width="${r1(c.lw * Math.max(.7, u))}"/>`
                + (c.shape === 'circle' && c.ring ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s)}" fill="#fff" stroke="#111" stroke-width="${r1(Math.max(1.4, s * .5))}"/>` : shapeSvg(c.shape, x, y, s, c.color))
                + (c.frame ? `<rect x="${r1(best.b[0])}" y="${r1(best.b[1])}" width="${r1(best.b[2] - best.b[0])}" height="${r1(best.b[3] - best.b[1])}" fill="#fff" stroke="#111" stroke-width="${r1(Math.max(1, 2 * u))}"/>` : '')
                + L.map((t, i) => `<text data-vc-label="${best.b.map(r1).join(',')}" x="${r1(tx)}" y="${r1(best.y0 + lh * i + fs * .92)}" text-anchor="${best.an}" font-family="${esc(ff)}" font-size="${r1(fs)}" font-weight="800" fill="#111"${halo}>${esc(t)}</text>`).join('') + '</g>';
        });
        return svg ? `<g data-villes="1" class="vc-layer">${svg}</g>` : '';
    }
    function layerSvg(c0, list, project, w, h, {zoom = null, aide = null} = {}) {
        const c = norm(c0); if (!active(c) || !Array.isArray(list) || !list.length || typeof project !== 'function') return '';
        const showNames = !(zoom !== null && c.minZoom && zoom < c.minZoom); if (c.look === 'lead' && showNames) return leadSvg(c, list, project, w, h, aide);
        const ff = fontStack(c.font), halo = c.halo ? ' stroke="#fff" stroke-width="3" paint-order="stroke" stroke-linejoin="round"' : '';
        const boxes = [], out = [];
        const hit = b => boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
        list.forEach(city => {
            let q = null; try { q = project(city.lon, city.lat); } catch (_) { q = null; }
            if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1]) || q[0] < -2 || q[1] < -2 || q[0] > w + 2 || q[1] > h + 2) return;
            const [x, y] = q, bold = !!city.b, fs = c.fs * (bold ? 1.18 : 1), name = city.t && !/\{valeur\}/i.test(city.t) ? city.t : nameOf(city, c), tw = name.length * fs * .56, s = c.size * (bold ? 1.25 : 1);
            if (c.look !== 'name') boxes.push([x - s, y - s, x + s, y + s]);
            out.push({city, x, y, fs, name, tw, s, bold});
        });
        let svg = '';
        out.forEach(o => {
            const {x, y, fs, name, tw, s, bold} = o, pad = c.look === 'box' ? 3 : 0, gap = c.look === 'name' ? 0 : s + 3;
            // la place du nom : à droite, au-dessus, ou la première place libre (droite, dessus, gauche, dessous) ; sinon le point seul
            const cand = c.look === 'name' ? [['middle', x, y + fs * .35]] : c.place === 'right' ? [['start', x + gap, y + fs * .35]] : c.place === 'top' ? [['middle', x, y - gap - 2]]
                : [['start', x + gap, y + fs * .35], ['middle', x, y - gap - 2], ['end', x - gap, y + fs * .35], ['middle', x, y + gap + fs]];
            let pick = null;
            if (showNames) for (const [an, tx, ty] of cand) { const x0 = an === 'start' ? tx : an === 'end' ? tx - tw : tx - tw / 2, b = [x0 - pad, ty - fs - pad + 2, x0 + tw + pad, ty + pad + 2]; if (c.place !== 'auto' || !hit(b)) { pick = {an, tx, ty, b, x0}; break; } }
            let g = '';
            if (c.look !== 'name') g += shapeSvg(c.shape, x, y, s, c.color);
            if (pick) {
                boxes.push(pick.b);
                if (c.look === 'box') g += `<rect x="${r1(pick.b[0])}" y="${r1(pick.b[1])}" width="${r1(pick.b[2] - pick.b[0])}" height="${r1(pick.b[3] - pick.b[1])}" fill="#fff" stroke="#111" stroke-width="1"/>`;
                g += `<text data-vc-label="${pick.b.map(r1).join(',')}" x="${r1(pick.tx)}" y="${r1(pick.ty)}" text-anchor="${pick.an}" font-family="${esc(ff)}" font-size="${r1(fs)}" font-weight="${bold ? 800 : 600}" fill="#111"${c.look === 'box' ? '' : halo}>${esc(name)}</text>`;
            } else if (c.look === 'name') return;
            svg += `<g data-ville="${esc(name)}"><title>${esc(name)}</title>${g}</g>`;
        });
        return svg ? `<g data-villes="1" class="vc-layer">${svg}</g>` : '';
    }
    /** cartes des diagrammes : o.mapCities, dessinées avec la projection de la carte (pr.p) ; le cadrage : pr.view */
    function overlayDiagram(o, pr, w, h, aide = null) {
        const c = o?.mapCities; if (!active(c) || !pr || typeof pr.p !== 'function') return '';
        const list = citiesFor(norm(c), pr.view);
        if (list === null) { warm(c.mode).catch(() => {}); return ''; }
        return layerSvg(c, list, (lo, la) => pr.p(lo, la), w, h, {aide});
    }

    /* ═════════ les listes enregistrées ═════════ */
    const readJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (_) { return d; } };
    const writeJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const savedLists = () => (Array.isArray(readJ(LISTS_KEY, [])) ? readJ(LISTS_KEY, []) : []).filter(x => x && typeof x.name === 'string' && Array.isArray(x.list)).map(x => ({name: x.name.slice(0, 80), list: x.list.filter(cityOk).slice(0, MAX).map(cleanCity)}));

    /* ═════════ chercher une ville ═════════ */
    async function search(text, {datas = false} = {}) {
        const f = fold(text); if (f.length < 2) return [];
        const out = [], seen = new Set(), add = (n, lat, lon, src, extra = {}) => { const k = fold(n) + '|' + Math.round(lat * 100) + '|' + Math.round(lon * 100); if (seen.has(k) || !Number.isFinite(lat) || !Number.isFinite(lon)) return; seen.add(k); out.push({n, lat, lon, src, ...extra}); };
        const m = String(text).match(/^\s*(.*?)[\s;,:|]+(-?\d{1,2}(?:[.,]\d+)?)\s*[;, ]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*$/);
        if (m) { const lat = num(m[2]), lon = num(m[3]); if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) add(m[1] || `${lat}, ${lon}`, lat, lon, i18n('coordonnées tapées')); }
        const match = n => { const g = fold(n); return g.startsWith(f) || g.includes(' ' + f) || (f.length >= 4 && g.includes(f)); };
        try { (await loadFamily()).filter(p => match(p.n) || match(p.full)).slice(0, 12).forEach(p => add(p.n, p.lat, p.lon, i18n('lieu de l’arbre'))); } catch (_) {}
        try { (await loadBig()).filter(p => match(p.n) || Object.values(p.ns || {}).some(match)).slice(0, 12).forEach(p => add(p.n, p.lat, p.lon, i18n('grande ville'), {ns: p.ns, c: p.c})); } catch (_) {}
        // 🏘 les communes déjà chargées sur cet appareil (leurs centres) : rien n'est téléchargé pour ça
        try { const G = GC(); ['fr-communes', 'fr-departements', 'monde-50m'].forEach(id => { const b = G?.loaded?.(id); (b?.zones || []).filter(z => match(z.name)).slice(0, 8).forEach(z => { const l = z.label; if (Array.isArray(l)) add(z.name, Number(l[1]), Number(l[0]), id === 'fr-communes' ? i18n('commune') : i18n('zone de la carte')); }); }); } catch (_) {}
        if (datas) {
            const E = ext.dataListsEngine; const lists = (E?.list?.() || []).filter(d => typeof d.geo === 'function' && (d.query || d.load) && !d.link).slice(0, 60);
            for (const d of lists) {
                if (out.length > 60) break;
                try {
                    if (d.enabled && d.enabled() === false) continue; if (d.installed && !(await d.installed())) continue;
                    let rows = [];
                    if (d.query) { const r = await Promise.race([d.query({q: text, filters: [], offset: 0, limit: 6}), new Promise(res => setTimeout(() => res(null), 2500))]); rows = Array.isArray(r) ? r : r?.rows || []; }
                    else { const all = await Promise.race([d.load(), new Promise(res => setTimeout(() => res([]), 2500))]); rows = (all || []).filter(r => Object.values(r || {}).some(v => typeof v === 'string' && match(v))).slice(0, 6); }
                    rows.forEach(r => { const g = E.geoOf ? E.geoOf(d, r) : d.geo(r); if (!g) return; const t = (d.cardTitle?.(r)) || Object.values(r || {}).find(v => typeof v === 'string' && v.trim()) || d.label; add(String(t).slice(0, 80), Number(g[0]), Number(g[1]), `🧰 ${i18n(d.label || '')}`); });
                } catch (_) { /* une liste qui ne répond pas : on passe */ }
            }
        }
        return out.slice(0, 80);
    }
    /** le lieu connu le plus proche (pour proposer un nom après un clic sur la carte) */
    async function nearestName(lon, lat) {
        let best = null, bd = Infinity; const R = Math.PI / 180;
        const d = (a, b) => Math.acos(clamp(Math.sin(a.lat * R) * Math.sin(b.lat * R) + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.cos((a.lon - b.lon) * R), -1, 1)) * 6371;
        const scan = l => (l || []).forEach(p => { const k = d(p, {lat, lon}); if (k < bd) { bd = k; best = p; } });
        try { scan(await loadFamily()); } catch (_) {} try { scan(await loadBig()); } catch (_) {}
        return best && bd < 25 ? best.n : '';
    }

    /* ═════════ la fenêtre ═════════ */
    const pc = (a, b) => `<span class="vc-pc"><b class="vc-ok">✓</b> ${esc(i18n(a))} · <b class="vc-ko">✗</b> ${esc(i18n(b))}</span>`;
    const MODE_L = [['none', 'Aucune (comme maintenant)', 'la carte reste nette', 'pas de repères'], ['chosen', 'Celles que je choisis', 'exactement ce que tu veux', 'il faut les choisir une fois'],
        ['big', 'Les grandes villes de la zone', 'tout seul, selon le cadrage', 'pas forcément les tiennes'], ['family', 'Les lieux de ma famille', 'les villes de ton arbre', 'peut faire beaucoup de noms']];
    const LOOK_L = [['dot', 'Un point et le nom à côté', 'classique, précis', 'se serre quand il y a beaucoup de villes'], ['name', 'Seulement le nom', 'très léger', 'position moins précise'], ['box', 'Une étiquette encadrée', 'se lit sur tous les fonds', 'cache un peu la carte'],
        ['lead', 'Un point, un trait, une étiquette à côté de la carte', 'comme dans les journaux : la carte reste nette, le texte est grand', 'à garder pour moins de dix lieux']];
    const DIR_L = ['↑ En haut', '↗ En haut à droite', '→ À droite', '↘ En bas à droite', '↓ En bas', '↙ En bas à gauche', '← À gauche', '↖ En haut à gauche'];
    const SHAPE_L = [['circle', '● Rond'], ['square', '■ Carré'], ['star', '★ Étoile'], ['capital', '⭑ Capitale']];
    const PLACE_L = [['auto', 'Automatique (les noms ne se chevauchent pas)'], ['right', 'À droite'], ['top', 'Au-dessus']];
    let openOne = null;
    /** host = {get: () => cfg, set: cfg => void, title?, pick?: () => Promise<[lon, lat] | null>, previewSvg?: cfg => svg, leaflet?: bool, view?: () => [w, s, e, n]} */
    function open(host) {
        if (typeof document === 'undefined') return null;
        if (ro()) { A()?.toast?.(i18n('Mode consultation : les villes se voient, elles ne se changent pas.')); return null; }
        if (openOne?.isConnected) openOne.remove();
        const start = norm(host.get?.()); let cfg = JSON.parse(JSON.stringify(start)); const history = [];
        const dlg = document.createElement('dialog'); dlg.className = 'modal h-modal h-modal-wide vc-dialog'; dlg.setAttribute('aria-labelledby', 'vc-title'); openOne = dlg;
        const radios = (name, L, cur) => `<div class="vc-radios" role="radiogroup">${L.map(([v, l, a, b]) => `<label class="vc-radio"><input type="radio" name="${name}" value="${v}"${v === cur ? ' checked' : ''}><span><b>${esc(i18n(l))}</b>${a ? pc(a, b) : ''}</span></label>`).join('')}</div>`;
        const fontOpts = () => { try { if (root.LCNDA_FONTS?.options) return root.LCNDA_FONTS.options(cfg.font, {format: 'key'}); } catch (_) {} return `<option value="">${esc(i18n('Celle de l’app'))}</option>`; };
        dlg.innerHTML = `<form method="dialog" class="h-dialog-form"><div class="modal-head"><div><span class="eyebrow">${esc(host.title || i18n('Carte'))}</span><h2 id="vc-title">🏙 ${esc(i18n('Villes affichées'))}</h2></div><button class="icon-button" type="button" data-vc-close aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="h-dialog-body vc-body"><div class="vc-split"><div>
              <h3>${esc(i18n('Lesquelles ?'))}</h3>${radios('vc-mode', MODE_L, cfg.mode)}
                <div class="vc-row vc-saved"><label>${esc(i18n('Mes listes'))} <select data-vc-saved></select></label><button type="button" class="button small secondary" data-vc-load>${esc(i18n('Reprendre'))}</button><button type="button" class="button small secondary" data-vc-dropl aria-label="${esc(i18n('Supprimer cette liste enregistrée'))}">✕</button></div>
              <section data-vc-chosen>
                <h3>${esc(i18n('Celles que je choisis'))}</h3>
                <div class="vc-row"><input type="search" data-vc-q maxlength="80" placeholder="${esc(i18n('🔍 Une ville, un village, un lieu de l’arbre…'))}" aria-label="${esc(i18n('Chercher une ville'))}"><button type="button" class="button small secondary" data-vc-go>${esc(i18n('Chercher'))}</button></div>
                <label class="checkbox-line"><input type="checkbox" data-vc-datas> ${esc(i18n('Chercher aussi dans les listes 🧰 Données qui ont des coordonnées'))}</label>
                <p class="ui-hint">${esc(i18n('Cherche dans : les lieux de ton arbre, les communes déjà chargées, les 562 grandes villes de l’app, tes listes 🧰 Données (si la case est cochée).'))}</p>
                <div class="vc-res" data-vc-res role="list" aria-live="polite"></div>
                <div class="vc-row">${host.pick ? `<button type="button" class="button small secondary" data-vc-pick>📍 ${esc(i18n('Poser une ville sur la carte'))}</button>` : ''}<button type="button" class="button small secondary" data-vc-paste aria-expanded="false">📋 ${esc(i18n('Coller une liste (nom ; latitude ; longitude)'))}</button></div>
                <div data-vc-named hidden class="vc-named"><label>${esc(i18n('Le nom de cette ville'))} <input type="text" data-vc-name maxlength="80"></label><span class="ui-hint" data-vc-at></span><div class="vc-row"><button type="button" class="button small" data-vc-nameok>${esc(i18n('Ajouter'))}</button><button type="button" class="button small secondary" data-vc-nameno>${esc(i18n('Annuler'))}</button></div></div>
                <div data-vc-pastebox hidden><textarea data-vc-text rows="5" placeholder="Tulle ; 45.2675 ; 1.7711&#10;Brive-la-Gaillarde ; 45.1590 ; 1.5332" aria-label="${esc(i18n('Une ville par ligne : nom ; latitude ; longitude'))}"></textarea><div class="vc-row"><button type="button" class="button small" data-vc-pasteok>${esc(i18n('Ajouter ces villes'))}</button></div></div>
                <ol class="vc-list" data-vc-list></ol>
                <div class="vc-row"><input type="text" data-vc-lname maxlength="80" placeholder="${esc(i18n('Villes des MAZAUD'))}" aria-label="${esc(i18n('Nom de la liste'))}"><button type="button" class="button small secondary" data-vc-save>💾 ${esc(i18n('Enregistrer cette liste de villes'))}</button></div>
                <p class="ui-hint">${esc(i18n('Une liste enregistrée se reprend sur n’importe quelle carte.'))}</p>
              </section>
              <p class="ui-hint" data-vc-msg role="status"></p>
            </div><div>
              <h3>${esc(i18n('Aperçu'))}</h3><div class="vc-prev" data-vc-prev></div>
              <h3>${esc(i18n('Allure'))}</h3>${radios('vc-look', LOOK_L, cfg.look)}
              <details class="vc-adv"><summary>⚙️ ${esc(i18n('Réglages avancés'))}</summary>
                <label class="vc-f"><span>${esc(i18n('Forme du point'))}</span><select data-vc-k="shape">${SHAPE_L.map(([v, l]) => `<option value="${v}"${v === cfg.shape ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                <label class="vc-f"><span>${esc(i18n('Taille du point'))}</span><input type="range" min="1" max="14" step="1" data-vc-k="size" value="${cfg.size}"></label>
                <div class="vc-f"><span>${esc(i18n('Couleur du point'))}</span><span data-vc-color></span></div>
                <div data-vc-lead><label class="vc-f"><span>${esc(i18n('Longueur du trait'))}</span><input type="range" min="10" max="300" step="5" data-vc-k="dist" value="${cfg.dist}"></label>
                <label class="vc-f"><span>${esc(i18n('Épaisseur du trait'))}</span><input type="range" min="0.5" max="8" step="0.5" data-vc-k="lw" value="${cfg.lw}"></label>
                <label class="vc-f"><span>${esc(i18n('Lettres par ligne, au plus'))}</span><input type="range" min="8" max="80" step="1" data-vc-k="maxw" value="${cfg.maxw}"></label>
                <label class="checkbox-line"><input type="checkbox" data-vc-k="ring"${cfg.ring ? ' checked' : ''}> ${esc(i18n('Un rond blanc cerclé de noir (sinon : la forme et la couleur ci-dessus)'))}</label>
                <label class="checkbox-line"><input type="checkbox" data-vc-k="frame"${cfg.frame ? ' checked' : ''}> ${esc(i18n('Un cadre autour de l’étiquette'))}</label></div>
                <label class="vc-f"><span>${esc(i18n('Police'))}</span><select data-vc-k="font">${fontOpts()}</select></label>
                <label class="vc-f"><span>${esc(i18n('Taille du nom'))}</span><input type="range" min="7" max="36" step="1" data-vc-k="fs" value="${cfg.fs}"></label>
                <label class="checkbox-line"><input type="checkbox" data-vc-k="halo"${cfg.halo ? ' checked' : ''}> ${esc(i18n('Un halo blanc autour du nom'))}</label>
                <label class="vc-f"><span>${esc(i18n('Place du nom'))}</span><select data-vc-k="place">${PLACE_L.map(([v, l]) => `<option value="${v}"${v === cfg.place ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                <label class="vc-f"><span>${esc(i18n('Langue des noms'))}</span><select data-vc-k="lang"><option value="app"${cfg.lang === 'app' ? ' selected' : ''}>${esc(i18n('Celle de l’app'))}</option><option value="local"${cfg.lang === 'local' ? ' selected' : ''}>${esc(i18n('Le nom local (Lisboa, München)'))}</option></select></label>
                ${host.leaflet ? `<label class="vc-f"><span>${esc(i18n('Montrer les noms à partir du zoom'))}</span><input type="number" min="0" max="18" step="1" data-vc-k="minZoom" value="${cfg.minZoom}"></label>` : ''}
                <p class="ui-hint">${esc(i18n('Pour mettre une ville en gras : la case « gras » dans la liste.'))}</p>
              </details>
              <p><button type="button" class="button small secondary" data-vc-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></p>
            </div></div></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-vc-close>${esc(i18n('Annuler'))}</button><button type="submit" class="button" data-vc-ok>${esc(i18n('Appliquer'))}</button></div></form>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), msg = t => { const m = $('[data-vc-msg]'); if (m) m.textContent = t || ''; };
        // 🎨 la couleur : le même choix que partout (UI.colorField)
        const UI = root.LCNDA_UI;
        if (UI?.colorField) { const cf = UI.colorField({name: 'vc-color', value: cfg.color, compact: true}); $('[data-vc-color]').appendChild(cf); const inp = cf.input || cf.querySelector?.('input'); inp?.addEventListener('change', () => { if (/^#[0-9a-f]{6}$/i.test(inp.value)) { cfg.color = inp.value; preview(); } }); inp?.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(inp.value)) { cfg.color = inp.value; preview(); } }); }
        try { root.LCNDA_FONTS?.enhance?.($('[data-vc-k="font"]')); } catch (_) {}
        const preview = () => {
            const box = $('[data-vc-prev]'); if (!box) return;
            const W = 400, H = 260; let svg = '';
            const list = citiesFor(cfg, host.view?.() || null, 40);
            if (host.previewSvg) { try { svg = host.previewSvg(cfg) || ''; } catch (_) { svg = ''; } }
            if (!svg) {
                const L = list || []; let w = -10, e = 30, s = 35, n = 60;
                if (L.length) { w = Math.min(...L.map(q => q.lon)) - 2; e = Math.max(...L.map(q => q.lon)) + 2; s = Math.min(...L.map(q => q.lat)) - 1.5; n = Math.max(...L.map(q => q.lat)) + 1.5; }
                const k = Math.min((W - 40) / Math.max(1e-6, e - w), (H - 40) / Math.max(1e-6, n - s)), ox = (W - (e - w) * k) / 2, oy = (H - (n - s) * k) / 2;
                svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(i18n('Aperçu des villes'))}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="#e8efff" stroke="#111" stroke-width="2"/><text x="10" y="${H - 10}" font-size="11" fill="#5b6270">${esc(i18n('schéma, pas à l’échelle'))}</text>${layerSvg(cfg, L, (lo, la) => [ox + (lo - w) * k, oy + (n - la) * k], W, H)}</svg>`;
            }
            box.innerHTML = svg;
            if (list === null) { msg(i18n('Je lis la liste des villes…')); warm(cfg.mode).then(() => { if (dlg.isConnected) { msg(''); preview(); } }).catch(e => msg('⚠ ' + (e?.message || e))); }
        };
        const listHtml = () => cfg.list.length ? cfg.list.map((c, i) => `<li><span class="vc-n">${esc(c.n)}</span><small>${r1(c.lat)}, ${r1(c.lon)}</small><label class="vc-b"><input type="checkbox" data-vc-bold="${i}"${c.b ? ' checked' : ''}> ${esc(i18n('gras'))}</label><button type="button" class="icon-button small" data-vc-del="${i}" aria-label="${esc(i18n('Retirer {v}', {v: c.n}))}">✕</button>
            <span class="vc-txt"><input type="text" maxlength="120" data-vc-t="${i}" value="${esc(c.t || '')}" placeholder="${esc(c.n)}" aria-label="${esc(i18n('Texte affiché pour {v}', {v: c.n}))}" title="${esc(i18n('Le texte affiché ; {valeur} est remplacé par le chiffre de la zone', {valeur: '{valeur}'}))}">${cfg.look === 'lead' ? `<select data-vc-d="${i}" aria-label="${esc(i18n('Où va le trait de {v}', {v: c.n}))}"><option value="">${esc(i18n('Place : automatique'))}</option>${DIR_L.map((l, j) => `<option value="${j}"${c.d === j ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select><label class="vc-long">${esc(i18n('Longueur du trait'))}<input type="range" min="0.2" max="5" step="0.1" data-vc-l="${i}" data-unit="×" value="${c.k || 1}"></label>` : ''}</span></li>`).join('') : `<li class="ui-hint">${esc(i18n('Aucune ville choisie pour l’instant.'))}</li>`;
        const savedHtml = () => { const L = savedLists(); return L.length ? L.map((x, i) => `<option value="${i}">${esc(x.name)} (${x.list.length})</option>`).join('') : `<option value="">${esc(i18n('(aucune liste enregistrée)'))}</option>`; };
        const paint = () => {
            $('[data-vc-chosen]').hidden = cfg.mode !== 'chosen';
            $('[data-vc-lead]').hidden = cfg.look !== 'lead'; $('[data-vc-list]').innerHTML = listHtml(); $('[data-vc-saved]').innerHTML = savedHtml();
            preview();
        };
        const push = () => history.push(JSON.stringify(cfg.list));
        const addCity = c => { if (cfg.list.length >= MAX) { msg(i18n('{n} villes au plus.', {n: String(MAX)})); return false; } if (cfg.list.some(q => fold(q.n) === fold(c.n) && Math.abs(q.lat - c.lat) < 1e-3 && Math.abs(q.lon - c.lon) < 1e-3)) return false; push(); cfg.list.push(cleanCity(c)); return true; };
        let found = [];
        const doSearch = async () => {
            const t = String($('[data-vc-q]').value || '').trim(); if (!t) return; msg(i18n('Je cherche…'));
            found = await search(t, {datas: $('[data-vc-datas]').checked});
            $('[data-vc-res]').innerHTML = found.length ? found.map((p, i) => `<button type="button" class="vc-hit" role="listitem" data-vc-add="${i}">＋ <b>${esc(p.n)}</b> <small>${esc(p.src)}</small></button>`).join('') : `<p class="ui-hint">${esc(i18n('Rien trouvé : essaie « Tulle 45.27, 1.77 », ou pose la ville sur la carte.'))}</p>`;
            msg('');
        };
        let picked = null;
        const close = () => { dlg.close(); dlg.remove(); if (openOne === dlg) openOne = null; };
        dlg.addEventListener('cancel', e => { e.preventDefault(); close(); }); // Échap
        dlg.addEventListener('change', e => {
            const t = e.target;
            if (t.name === 'vc-mode') { cfg.mode = t.value; if (cfg.mode === 'big' || cfg.mode === 'family') warm(cfg.mode).catch(() => {}); return paint(); }
            if (t.name === 'vc-look') { cfg.look = t.value; return paint(); }
            if (t.matches('[data-vc-d]')) { const c = cfg.list[Number(t.dataset.vcD)]; if (c) { if (t.value === '') delete c.d; else c.d = Number(t.value); } return preview(); }
            if (t.matches('[data-vc-bold]')) { const i = Number(t.dataset.vcBold); if (cfg.list[i]) { if (t.checked) cfg.list[i].b = 1; else delete cfg.list[i].b; } return preview(); }
            const k = t.dataset?.vcK; if (k) { cfg[k] = t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.value; cfg = norm(cfg); return preview(); }
        });
        dlg.addEventListener('input', e => { const E = e.target.dataset || {}, ici = cfg.list[Number(E.vcT ?? E.vcL)]; if (ici && E.vcT !== undefined) { const v = e.target.value.trim(); if (v) ici.t = v.slice(0, 120); else delete ici.t; return preview(); } if (ici && E.vcL !== undefined) { ici.k = clamp(num(e.target.value) || 1, .2, 5); return preview(); }
            const k = e.target.dataset?.vcK; if (k && e.target.type === 'range') { cfg[k] = e.target.value; cfg = norm(cfg); preview(); } });
        dlg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-vc-q]')) { e.preventDefault(); doSearch(); } if (e.key === 'Enter' && e.target.matches('[data-vc-name]')) { e.preventDefault(); $('[data-vc-nameok]').click(); } });
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-vc-close]')) return close();
            if (b.matches('[data-vc-go]')) return doSearch();
            if (b.matches('[data-vc-add]')) { const p = found[Number(b.dataset.vcAdd)]; if (p && addCity(p)) { paint(); msg(i18n('{v} ajoutée', {v: p.n})); } return; }
            if (b.matches('[data-vc-del]')) { const i = Number(b.dataset.vcDel), gone = cfg.list[i]; if (!gone) return; const before = JSON.parse(JSON.stringify(cfg.list)); push(); cfg.list.splice(i, 1); const after = JSON.parse(JSON.stringify(cfg.list)); paint();
                A()?.undoToast?.(i18n('{v} retirée', {v: gone.n}), {undo: () => { cfg.list = window.LCNDA_UI.undoOnly(cfg.list, after, before); if (dlg.isConnected) paint(); }}); return; }
            if (b.matches('[data-vc-paste]')) { const box = $('[data-vc-pastebox]'); box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) $('[data-vc-text]').focus(); return; }
            if (b.matches('[data-vc-pasteok]')) {
                const txt = $('[data-vc-text]').value; let fam = null; try { fam = {pl: (await loadFamily()).map(p => [p.lat, p.lon, p.n])}; } catch (_) {}
                const P = ext.diagramPlusProche?.parseMine ? ext.diagramPlusProche.parseMine(txt, fam) : {rows: String(txt).split(/\n+/).map(l => l.match(/^(.*?)[\s;,:|]+(-?\d+(?:[.,]\d+)?)\s*[;,/ ]\s*(-?\d+(?:[.,]\d+)?)\s*$/)).filter(Boolean).map(m => ({name: m[1], lat: num(m[2]), lon: num(m[3])})), bad: []};
                let n = 0; P.rows.forEach(r => { if (addCity({n: r.name, lat: r.lat, lon: r.lon})) n++; });
                paint(); msg(i18n('{n} villes ajoutées', {n: String(n)}) + (P.bad?.length ? ' · ' + i18n('pas comprises : {l}', {l: P.bad.slice(0, 5).join(', ')}) : ''));
                if (n) $('[data-vc-text]').value = ''; return;
            }
            if (b.matches('[data-vc-pick]')) {
                dlg.close(); A()?.toast?.(i18n('Clique sur la carte à l’endroit de la ville (Échap pour annuler).'));
                let q = null; try { q = await host.pick(); } catch (_) { q = null; }
                if (!dlg.isConnected) return; dlg.showModal();
                if (!q) { msg(i18n('Aucun endroit choisi.')); return; }
                picked = q; $('[data-vc-named]').hidden = false; $('[data-vc-at]').textContent = `${r1(q[1])}, ${r1(q[0])}`;
                const nm = $('[data-vc-name]'); nm.value = await nearestName(q[0], q[1]); nm.focus(); nm.select(); return;
            }
            if (b.matches('[data-vc-nameok]')) { const n = String($('[data-vc-name]').value || '').trim(); if (!n || !picked) { $('[data-vc-name]').focus(); return; } if (addCity({n, lon: picked[0], lat: picked[1]})) msg(i18n('{v} ajoutée', {v: n})); picked = null; $('[data-vc-named]').hidden = true; return paint(); }
            if (b.matches('[data-vc-nameno]')) { picked = null; $('[data-vc-named]').hidden = true; return; }
            if (b.matches('[data-vc-save]')) {
                const name = String($('[data-vc-lname]').value || '').trim().slice(0, 80); if (!name) { $('[data-vc-lname]').focus(); msg(i18n('Donne un nom à cette liste.')); return; }
                if (!cfg.list.length) { msg(i18n('Aucune ville choisie pour l’instant.')); return; }
                const L = savedLists(), before = JSON.stringify(L), i = L.findIndex(x => x.name === name); if (i >= 0) L[i] = {name, list: cfg.list}; else L.push({name, list: cfg.list});
                writeJ(LISTS_KEY, L.slice(-60)); const after = JSON.stringify(savedLists()); paint(); A()?.undoToast?.(i18n('Liste « {n} » enregistrée', {n: name}), {undo: () => { writeJ(LISTS_KEY, window.LCNDA_UI.undoOnly(savedLists(), JSON.parse(after), JSON.parse(before))); if (dlg.isConnected) paint(); }}); return;
            }
            if (b.matches('[data-vc-load]')) { const x = savedLists()[Number($('[data-vc-saved]').value)]; if (!x) return; push(); cfg.list = x.list.slice(); cfg.mode = 'chosen'; dlg.querySelector('[name="vc-mode"][value="chosen"]').checked = true; $('[data-vc-lname]').value = x.name; paint(); msg(i18n('Liste « {n} » reprise', {n: x.name})); return; }
            if (b.matches('[data-vc-dropl]')) { const L = savedLists(), i = Number($('[data-vc-saved]').value), x = L[i]; if (!x) return; const before = JSON.stringify(L); L.splice(i, 1); writeJ(LISTS_KEY, L); const after = JSON.stringify(savedLists()); paint();
                A()?.undoToast?.(i18n('Liste « {n} » supprimée', {n: x.name}), {undo: () => { writeJ(LISTS_KEY, window.LCNDA_UI.undoOnly(savedLists(), JSON.parse(after), JSON.parse(before))); if (dlg.isConnected) paint(); }}); return; }
            if (b.matches('[data-vc-layout]')) { const svg = $('[data-vc-prev] svg'); if (!svg) return; const s = new XMLSerializer().serializeToString(svg); const K = ext.carres?.toLayout; if (K) K(i18n('Villes affichées'), s.includes('xmlns=') ? s : s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'), cfg.mode === 'chosen' ? [cfg.list.map(c => c.n).join(', ')] : []); else A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
        });
        dlg.querySelector('form').addEventListener('submit', e => {
            e.preventDefault(); const before = host.get?.() || null, next = norm(cfg);
            host.set(next.mode === 'none' && !next.list.length ? '' : next);
            close();
            A()?.undoToast?.(i18n('Villes affichées : {m}', {m: i18n(MODE_L.find(x => x[0] === next.mode)?.[1] || '')}), {undo: () => host.set(before ? JSON.parse(JSON.stringify(before)) : '')});
        });
        paint(); dlg.showModal(); return dlg;
    }

    /* ═════════ 🗺 la Carte de l'app (tuiles Web Mercator, app-carte.js) ═════════ */
    const mapCfg = () => norm(readJ(MAP_KEY, null));
    const lx = (lon, z) => (lon + 180) / 360 * 256 * 2 ** z, ly = (lat, z) => { const s = Math.sin(clamp(lat, -85.05, 85.05) * Math.PI / 180); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };
    /** un clic sur la carte de l'app → [lon, lat] (Échap : null) */
    function mercatorPick(stage, getView) {
        return new Promise(res => {
            const done = v => { stage.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey, true); stage.classList.remove('vc-picking'); res(v); };
            const onClick = e => { e.preventDefault(); e.stopPropagation(); const r = stage.getBoundingClientRect(), V = getView(); if (!V) return done(null); const x = e.clientX - r.left + V.left, y = e.clientY - r.top + V.top, W = 256 * 2 ** V.z;
                const lon = x / W * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / W))) * 180 / Math.PI; done([((lon + 540) % 360) - 180, lat]); };
            const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
            stage.classList.add('vc-picking'); stage.addEventListener('click', onClick, true); document.addEventListener('keydown', onKey, true);
        });
    }
    function mapDraw({stage, left, top, z, width, height}) {
        let svg = stage.querySelector('svg.vc-svg');
        const c = mapCfg();
        if (!active(c)) { if (svg) svg.remove(); return; }
        if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'vc-svg'); svg.setAttribute('aria-hidden', 'true'); stage.appendChild(svg); }
        svg.setAttribute('width', width); svg.setAttribute('height', height); svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        const W = 256 * 2 ** z, wl = left / W * 360 - 180, wr = (left + width) / W * 360 - 180, ty = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / W))) * 180 / Math.PI;
        const list = citiesFor(c, [wl, ty(top + height), wr, ty(top)], 80);
        if (list === null) { warm(c.mode).then(() => { if (stage.isConnected) mapDraw({stage, left, top, z, width, height}); }).catch(() => {}); svg.innerHTML = ''; return; }
        svg.innerHTML = layerSvg(c, list, (lo, la) => { let x = lx(lo, z) - left; const n = Math.round((left + width / 2 - lx(lo, z)) / W); x += n * W; return [x, ly(la, z) - top]; }, width, height, {zoom: z});
    }
    function mapSetup() {
        const tools = document.querySelector('.map-layout .map-tools') || document.querySelector('.map-tools'); if (!tools || tools.querySelector('[data-vc-map]') || ro()) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.vcMap = '1'; b.textContent = '🏙 ' + i18n('Villes affichées…');
        b.title = i18n('Choisir les villes écrites sur la carte');
        tools.insertBefore(b, tools.querySelector('#map-full') || null);
        b.addEventListener('click', () => {
            const stage = document.getElementById('map-stage'), P = root.LCNDA_PARTS || {}, redraw = () => { try { P.drawMap?.(); } catch (_) {} };
            open({title: i18n('🗺 Carte'), leaflet: true, get: () => readJ(MAP_KEY, null), set: v => { if (v) writeJ(MAP_KEY, v); else { try { localStorage.removeItem(MAP_KEY); } catch (_) {} } redraw(); },
                view: () => { const d = A()?.state?.mapLastDraw || root.LCNDA_APP?.state?.mapLastDraw; if (!d) return null; const W = 256 * 2 ** d.z, ty = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / W))) * 180 / Math.PI; return [d.left / W * 360 - 180, ty(d.top + d.height), (d.left + d.width) / W * 360 - 180, ty(d.top)]; },
                pick: stage ? () => mercatorPick(stage, () => A()?.state?.mapLastDraw || null) : null});
        });
    }
    if (typeof window !== 'undefined') { (ext.mapDraw = ext.mapDraw || []).push(mapDraw); (ext.mapSetup = ext.mapSetup || []).push(mapSetup); }

    /* ═════════ 🖌 la Carte libre : spec.mapCities ═════════ */
    const CL = () => ext.carteLibre;
    function installCL() {
        const C = CL(); if (!C?.addHook || installCL.done) return !!installCL.done; installCL.done = true;
        C.addHook('prepare', spec => (active(spec?.mapCities) && citiesFor(norm(spec.mapCities), null) === null ? warm(spec.mapCities.mode).catch(() => null) : null));
        C.addHook('overlay', (spec, c) => { const m = spec?.mapCities; if (!active(m) || !c?.pr?.p) return ''; const v = Array.isArray(c.pr.view) ? c.pr.view : spec.view?.bbox; const list = citiesFor(norm(m), v); return list ? layerSvg(m, list, (lo, la) => c.pr.p(lo, la), c.W, c.H) : ''; });
        if (typeof document !== 'undefined' && C.registerTool) C.registerTool('villes-affichees', {label: 'Villes affichées…', icon: '🏙', hint: 'tes villes, les grandes villes, les lieux de la famille', run: (spec, {tool} = {}) => {
            if (!tool) return null; if (tool.ro || ro()) { A()?.toast?.(i18n('Mode consultation : les villes se voient, elles ne se changent pas.')); return null; }
            open({title: i18n('🖌 Carte libre'), get: () => tool.spec().mapCities || null, set: v => { const s = tool.spec(); if (v) s.mapCities = v; else delete s.mapCities; tool.set(s); }, view: () => tool.spec()?.view?.bbox || null});
            return null; }});
        return true;
    }
    if (typeof document !== 'undefined' && !installCL()) { document.addEventListener('lcnda:carte-libre-ready', installCL, {once: true}); document.addEventListener('DOMContentLoaded', () => installCL()); }

    /* ═════════ cartes des diagrammes : le clic sur la carte (degrés sous la souris) ═════════ */
    function diagramPick(prev) {
        return new Promise(res => {
            const G = GC(), g = G?.geoOf?.(prev); if (!g) return res(null);
            const done = v => { prev.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey, true); prev.classList.remove('vc-picking'); res(v); };
            const onClick = e => { const svg = e.target.closest?.('svg'); if (!svg) return; e.preventDefault(); e.stopPropagation(); const g2 = G.geoOf(prev) || g, r = g2.el.getBoundingClientRect(), vb = g2.el.viewBox?.baseVal;
                const sx = (vb?.width || g2.w) / r.width, sy = (vb?.height || g2.h) / r.height, q = g2.pr.inv((e.clientX - r.left) * sx + (vb?.x || 0), (e.clientY - r.top) * sy + (vb?.y || 0));
                done(Number.isFinite(q[0]) && Number.isFinite(q[1]) ? [((q[0] + 540) % 360) - 180, q[1]] : null); };
            const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
            prev.classList.add('vc-picking'); prev.addEventListener('click', onClick, true); document.addEventListener('keydown', onKey, true);
        });
    }
    /** la fenêtre pour un diagramme : api = {spec(), changed()} ; prev = l'aperçu (pour le clic sur la carte) */
    function openDiagram(api, prev = null) {
        if (!api?.spec) return null;
        return open({title: i18n('Diagramme'), get: () => api.spec()?.o?.mapCities || null,
            set: v => { if (typeof api.set === 'function') return api.set({mapCities: v || ''}); const s = api.spec(); s.o = s.o || {}; if (v) s.o.mapCities = v; else delete s.o.mapCities; api.changed?.(); },
            view: () => { const g = prev && GC()?.geoOf?.(prev); return g?.pr?.view || null; },
            pick: prev && GC()?.geoOf ? () => diagramPick(prev) : null});
    }

    ext.villesCarte = {DEF, MODES, norm, active, needs, citiesFor, layerSvg, overlayDiagram, open, openDiagram, savedLists, search, loadBig, loadFamily, warm, mercatorPick, installCL, mapDraw, nameOf, LISTS_KEY, MAP_KEY};
})();
