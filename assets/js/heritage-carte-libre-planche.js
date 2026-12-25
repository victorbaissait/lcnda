/* LCNDA — 🖌 Carte à dessiner, vague 2 : PLANCHE DE VILLES et ATLAS (maquette docs/design/cartes-qgis.html, vue C).
 *  Se branche sur le moteur (heritage-carte-libre.js) par son API seulement : registerTool (menu 🧰 Outils de la carte), renderSync,
 *  collect ; les données passent par heritage-carte-libre-export.js (vivants masqués, coché par défaut).
 *
 *  · Planche : plusieurs villes côte à côte, chacune dans sa case avec son titre (modifiable) en haut à gauche.
 *    Tous les choix à l'utilisateur (décision C) : villes proposées toutes seules (les communes où la famille a le plus d'événements)
 *    OU choisies une par une (et on en enlève, on en ajoute, on change l'ordre) ; même échelle ou non ; même style ou un style par case ;
 *    grille réglable (colonnes, écart, forme des cases) ; mise en avant d'une case (nom en noir et les autres en gris, et/ou cadre plein) ;
 *    points ou chaleur ; légende commune.
 *  · Atlas : une page par ville, avec une page de titre, un sommaire et une page « légende et sources » ;
 *    en PDF et/ou envoyé vers la Mise en page (un livre à retoucher avant d'imprimer).
 *  · Sortie de la planche : ⤓ PNG, SVG, PDF, ou « 📤 Envoyer vers… » (le menu commun : Dessin, Mise en page, site…).
 *  Contours des communes : IGN ADMIN EXPRESS / INSEE (Licence Ouverte Etalab 2.0), livrés avec l'app (assets/data/geo/fr-communes.json.gz) :
 *  rien n'est demandé en ligne. Les réglages de la planche sont gardés dans la carte (spec.planche) ; ↶ Annuler (⌘Z).
 *  API : window.LCNDA_EXT.carteLibrePlanche = {open(spec, tool), planSvg(ctx, cfg), atlasPages(ctx, cfg), propose(ctx, n), context(spec, cfg), DEF}
 *  Textes : assets/i18n/src/carte-libre-planche.tsv. Essai : tests/test-carte-libre-export.js. Styles : assets/css/carte-libre-export.css.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const CL = () => ext.carteLibre, EX = () => ext.carteLibreExport;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : a));
    const f1 = v => Math.round(v * 10) / 10;
    const hasDoc = () => typeof document !== 'undefined' && !!document.body;
    const kiosk = () => hasDoc() && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const FC = f => ({type: 'FeatureCollection', features: f || []});
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const IGN = {label: 'IGN ADMIN EXPRESS / INSEE', licence: 'Licence Ouverte Etalab 2.0', url: 'https://geoservices.ign.fr/adminexpress'};
    const DEF = {mode: 'auto', n: 12, cities: [], same: true, sameStyle: true, show: 'carte', cols: 4, gap: 10, shape: 'carre', hi: '', hiBlack: true, hiFrame: false, only: true, legend: true, hide: true, atlasPdf: true, atlasLayout: false};
    const SHAPES = {carre: [300, 290], paysage: [340, 230], portrait: [260, 360]};
    const PT_TYPES = ['points', 'heat', 'hex'];
    const norm = c => { const o = {...DEF, ...(c && typeof c === 'object' ? c : {})}; o.cities = (Array.isArray(o.cities) ? o.cities : []).filter(x => x && x.code).map(x => ({code: String(x.code), name: String(x.name || x.code), title: String(x.title ?? x.name ?? ''), preset: x.preset || ''})).slice(0, 60);
        o.n = clamp(o.n, 2, 36); o.cols = clamp(o.cols, 1, 6); o.gap = clamp(o.gap, 0, 40); if (!SHAPES[o.shape]) o.shape = 'carre'; if (!['carte', 'points', 'chaleur'].includes(o.show)) o.show = 'carte'; o.mode = o.mode === 'manual' ? 'manual' : 'auto'; return o; };

    /* ═════════ Les communes (fond livré avec l'app) ═════════ */
    async function communes() {
        const G = ext.diagramCartes; if (!G?.load) throw new Error(T('Les fonds de carte ne sont pas chargés.'));
        const base = await G.load('fr-communes');
        if (!base.__clp) { const grid = new Map(), byCode = new Map(); (base.zones || []).forEach(z => { byCode.set(String(z.id), z); for (let i = Math.floor(z.bbox[0] * 10); i <= Math.floor(z.bbox[2] * 10); i++) for (let j = Math.floor(z.bbox[1] * 10); j <= Math.floor(z.bbox[3] * 10); j++) { const k = i + ':' + j; (grid.get(k) || grid.set(k, []).get(k)).push(z); } }); base.__clp = {grid, byCode}; }
        return base;
    }
    const inZone = (z, x, y) => (ext.diagramCartes?.inZone ? ext.diagramCartes.inZone(z, x, y) : true);
    const zoneAt = (base, x, y) => (base.__clp.grid.get(Math.floor(x * 10) + ':' + Math.floor(y * 10)) || []).find(z => x >= z.bbox[0] && x <= z.bbox[2] && y >= z.bbox[1] && y <= z.bbox[3] && inZone(z, x, y)) || null;
    const zoneFeature = z => ({type: 'Feature', geometry: {type: 'MultiPolygon', coordinates: z.polys.map(pp => pp.map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; }).filter(r => r.length > 3))}, properties: {kind: 'commune', name: z.name, code: z.id}});
    const deptOf = z => String(z.parent || (/^\d{5}$/.test(String(z.id)) ? String(z.id).slice(0, String(z.id).startsWith('97') ? 3 : 2) : ''));

    /* ═════════ Le contexte : la carte, ses données (nettoyées), les communes ═════════ */
    async function context(spec0, cfg) {
        const C = CL(), spec = C.normalize(spec0), E = EX();
        const P = E?.prepare ? await E.prepare(spec, {hideLiving: cfg.hide !== false}) : {spec: {...spec, frozen: {at: '', data: await C.collect(spec)}}, removed: 0, kept: 0, persons: 0};
        const base = await communes(), data = P.spec.frozen.data;
        const pts = P.spec.layers.filter(L => PT_TYPES.includes(L.type) && L.visible !== false);
        return {spec: P.spec, data, pts, base, P, zone: code => base.__clp.byCode.get(String(code)) || null};
    }
    /** C1 « proposées toutes seules » : les communes où la famille a le plus d'événements */
    function propose(ctx, n = 12) {
        const by = new Map();
        ctx.pts.forEach(L => (ctx.data[L.id]?.features || []).forEach(f => { const c = f.geometry?.coordinates; if (f.geometry?.type !== 'Point' || !c) return; const z = zoneAt(ctx.base, c[0], c[1]); if (!z) return; const e = by.get(z.id) || {z, n: 0}; e.n += Number(f.properties?.n) || 1; by.set(z.id, e); }));
        return [...by.values()].sort((a, b) => b.n - a.n || String(a.z.name).localeCompare(b.z.name)).slice(0, n).map(e => ({code: String(e.z.id), name: e.z.name, title: e.z.name, preset: '', n: e.n}));
    }
    const countIn = (ctx, z) => { let n = 0; const places = new Map(); ctx.pts.forEach(L => (ctx.data[L.id]?.features || []).forEach(f => { const c = f.geometry?.coordinates; if (f.geometry?.type !== 'Point' || !c || c[0] < z.bbox[0] || c[0] > z.bbox[2] || c[1] < z.bbox[1] || c[1] > z.bbox[3] || !inZone(z, c[0], c[1])) return; const k = Number(f.properties?.n) || 1; n += k; const p = f.properties?.place || f.properties?.label || ''; if (p) places.set(p, (places.get(p) || 0) + k); })); return {n, places: [...places].sort((a, b) => b[1] - a[1])}; };

    /* ═════════ Une case : la commune et les points, rendus par le moteur ═════════ */
    const kmOf = z => { const lat = (z.bbox[1] + z.bbox[3]) / 2, kx = 111.32 * Math.cos(lat * Math.PI / 180); return [(z.bbox[2] - z.bbox[0]) * kx, (z.bbox[3] - z.bbox[1]) * 111.32]; };
    /** mètres par pixel pour qu'une commune tienne dans sa case (place pour le titre en haut) */
    const mppFit = (z, w, h) => { const [a, b] = kmOf(z); return Math.max(a * 1000 / (w * .84), b * 1000 / (h * .7), 2); };
    function caseSvg(ctx, cfg, city, i, w, h, mpp, {titleSize = 14, scale = true} = {}) {
        const C = CL(), z = ctx.zone(city.code); if (!z) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><text x="10" y="24" font-size="12">${esc(T('Commune introuvable : {c}', {c: city.name}))}</text></svg>`;
        const cx = (z.bbox[0] + z.bbox[2]) / 2, cy = (z.bbox[1] + z.bbox[3]) / 2, kx = 111320 * Math.cos(cy * Math.PI / 180), hw = w / 2 * mpp / kx, hh = h / 2 * mpp / 111320, off = h * .07 * mpp / 111320;
        const s = clone(ctx.spec); delete s.frozen;
        if (!cfg.sameStyle && city.preset) { s.preset = city.preset; delete s.theme; }
        const cid = `_c${i}`;
        const pts = ctx.pts.map(L => { const t = cfg.show === 'points' ? 'points' : cfg.show === 'chaleur' ? 'heat' : L.type; return {...clone(L), type: t, style: {...L.style, ...(cfg.show === 'points' ? {mode: L.style?.mode === 'tranches' ? 'cat' : (L.style?.mode || 'cat'), size: Math.min(4, Number(L.style?.size) || 4)} : cfg.show === 'chaleur' ? {radius: 14} : {})}}; });
        s.layers = [{id: cid, type: 'source', name: city.title || city.name, source: '', visible: true, locked: false, opacity: 1, blend: 'normal', style: {role: 'land', strokeWidth: 1.1, legend: false}}, ...pts];
        s.title = titleSize ? (city.title || city.name) : ''; s.subtitle = ''; s.view = {bbox: [cx - hw, cy - hh + off, cx + hw, cy + hh + off], width: w, height: h, projection: 'auto'};
        s.deco = {...s.deco, visible: true, legend: {show: false}, north: {show: false}, scale: {show: scale}, title: {show: !!titleSize, x: 10, y: titleSize + 8, size: titleSize || 14}, attribution: false};
        // « Seulement les événements de cette commune » (par défaut) : les points des communes voisines, qui tombent dans les coins de la case, sont retirés
        const inC = f => { const c = f?.geometry?.coordinates; return f?.geometry?.type !== 'Point' || (c && c[0] >= z.bbox[0] && c[0] <= z.bbox[2] && c[1] >= z.bbox[1] && c[1] <= z.bbox[3] && inZone(z, c[0], c[1])); };
        const data = {...ctx.data}; if (cfg.only) ctx.pts.forEach(L => { const d = ctx.data[L.id]; if (d?.features) data[L.id] = {...d, features: d.features.filter(inC)}; });
        let svg = C.renderSync(s, {data: {...data, [cid]: FC([zoneFeature(z)])}});
        if (cfg.hi && cfg.hiBlack) svg = svg.replace('<g data-cl-drag="title"', cfg.hi === city.code ? '<g data-cl-drag="title" data-clp-hi="1"' : '<g data-cl-drag="title" opacity=".42"');
        return svg;
    }
    /** la légende commune : les sortes d'événements (ou la chaleur), l'échelle, les familles */
    function legendSvg(ctx, cfg, x, y, w) {
        const C = CL(), th = C.normalize(ctx.spec).theme, font = 'font-family="Georgia,serif"';
        let out = `<g data-clp-legend="1" transform="translate(${x} ${y})"><text ${font} font-size="13" font-weight="700" fill="${esc(th.ink)}">${esc(T('Événements de la famille'))}</text>`, yy = 22;
        const heat = cfg.show === 'chaleur' || (cfg.show === 'carte' && ctx.pts.some(L => L.type === 'heat'));
        if (heat) { out += `<defs><linearGradient id="clp-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${esc(th.acc)}"/><stop offset="1" stop-color="${esc(th.land)}"/></linearGradient></defs><rect y="${yy}" width="18" height="120" fill="url(#clp-grad)" stroke="${esc(th.ink)}" stroke-width=".6"/><text x="26" y="${yy + 10}" ${font} font-size="11" fill="${esc(th.ink)}">${esc(T('Beaucoup'))}</text><text x="26" y="${yy + 118}" ${font} font-size="11" fill="${esc(th.ink)}">${esc(T('Très peu'))}</text>`; yy += 140; }
        else { const seen = new Set(); ctx.pts.forEach(L => (ctx.data[L.id]?.features || []).forEach(f => seen.add(f.properties?.cat || 'autre')));
            Object.entries(C.CATS).filter(([k]) => seen.has(k)).forEach(([k, v]) => { const col = v[2] === 'ink' ? th.ink : v[2] || th.acc; out += `<circle cx="6" cy="${yy}" r="4.5" fill="${esc(col)}"/><text x="18" y="${yy + 4}" ${font} font-size="11" fill="${esc(th.ink)}">${esc(T(v[0]))}</text>`; yy += 18; }); yy += 6; }
        const lines = [cfg.same ? T('Toutes les cases à la même échelle.') : T('Chaque ville remplit sa case (pas la même échelle).'), ...(ctx.P.removed ? [T('Sans les personnes vivantes ni les fiches confidentielles.')] : [])];
        lines.forEach(l => { wrap(l, Math.max(12, Math.floor(w / 6.2))).forEach(t => { out += `<text y="${yy + 10}" font-family="system-ui,sans-serif" font-size="10.5" fill="${esc(th.ink)}" opacity=".8">${esc(t)}</text>`; yy += 14; }); yy += 4; });
        return out + '</g>';
    }
    const wrap = (s, n) => { const out = []; let cur = ''; String(s).split(/\s+/).forEach(w => { if ((cur + ' ' + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); if (cur) out.push(cur); return out; };
    const caseBox = cfg => SHAPES[cfg.shape] || SHAPES.carre;
    /** la planche entière : un SVG (titre, cases en grille, légende à droite, sources en bas) */
    function planSvg(ctx, cfg) {
        const C = CL(), th = C.normalize(ctx.spec).theme, [w, h] = caseBox(cfg), cities = cfg.cities.filter(c => ctx.zone(c.code));
        const cols = Math.max(1, Math.min(cfg.cols, cities.length || 1)), rows = Math.max(1, Math.ceil(cities.length / cols)), g = cfg.gap, M = 20, head = 54, legW = cfg.legend ? 190 : 0;
        const W = M * 2 + cols * w + (cols - 1) * g + legW, H = M + head + rows * h + (rows - 1) * g + 40;
        const mpps = cities.map(c => mppFit(ctx.zone(c.code), w, h)), common = Math.max(...mpps, 2);
        let body = '';
        cities.forEach((c, i) => { const x = M + (i % cols) * (w + g), y = M + head + Math.floor(i / cols) * (h + g), hi = cfg.hi === c.code;
            const inner = caseSvg(ctx, cfg, c, i, w, h, cfg.same ? common : mpps[i]).replace(/^<svg /, `<svg x="${x}" y="${y}" `);
            body += `<g data-clp-case="${esc(c.code)}" role="button" aria-label="${esc(c.title || c.name)}">${inner}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${esc(th.ink)}" stroke-width="${hi && cfg.hiFrame ? 2.4 : 1.2}"${hi && cfg.hiFrame ? '' : ' stroke-dasharray="5 3"'}/></g>`; });
        if (!cities.length) body += `<text x="${M}" y="${M + head + 30}" font-family="system-ui,sans-serif" font-size="14" fill="${esc(th.ink)}">${esc(T('Aucune ville : propose-les toutes seules ou ajoute-les une par une.'))}</text>`;
        const title = ctx.spec.title || T('Planche de villes');
        const leg = cfg.legend ? legendSvg(ctx, cfg, M + cols * w + (cols - 1) * g + 22, M + head + 4, legW - 28) : '';
        const src = `${T('Contours des communes')} : ${IGN.label} (${T(IGN.licence)})`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-clp="1" role="img" aria-label="${esc(title)}"><rect width="${W}" height="${H}" fill="${esc(th.bg)}"/>
<text x="${M}" y="${M + 26}" font-family="Georgia,serif" font-size="24" font-weight="700" fill="${esc(th.ink)}">${esc(title)}</text>${ctx.spec.subtitle ? `<text x="${M}" y="${M + 44}" font-family="Georgia,serif" font-size="12.5" fill="${esc(th.ink)}">${esc(ctx.spec.subtitle)}</text>` : ''}
${body}${leg}<text x="${W - M}" y="${H - 12}" text-anchor="end" font-family="system-ui,sans-serif" font-size="9" fill="${esc(th.ink)}" opacity=".7">${esc(src)}</text></svg>`;
    }

    /* ═════════ L'atlas : titre, sommaire, une page par ville, légende et sources ═════════ */
    const PW = 794, PH = 1123; // A4 à 96 points par pouce
    function atlasPages(ctx, cfg) {
        const C = CL(), th = C.normalize(ctx.spec).theme, cities = cfg.cities.filter(c => ctx.zone(c.code)), title = ctx.spec.title || T('Atlas de la famille');
        const page = (inner, n) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" width="${PW}" height="${PH}" data-clp-page="${n}"><rect width="${PW}" height="${PH}" fill="#ffffff"/>${inner}${n > 1 ? `<text x="${PW / 2}" y="${PH - 30}" text-anchor="middle" font-family="Georgia,serif" font-size="11" fill="#555">${n}</text>` : ''}</svg>`;
        const txt = (x, y, s, size = 14, extra = '') => `<text x="${x}" y="${y}" font-family="Georgia,serif" font-size="${size}" fill="#111" ${extra}>${esc(s)}</text>`;
        const out = [], first = 3; // 1 titre, 2 sommaire, puis les villes
        const mw = PW - 120, mh = 760, mpps = cities.map(c => mppFit(ctx.zone(c.code), mw, mh)), common = Math.max(...mpps, 2);
        // planche en vignette sur la page de titre
        let thumb = ''; if (cities.length) { const pl = planSvg(ctx, {...cfg, legend: false}), m = pl.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), k = Math.min((PW - 160) / Number(m[1]), 560 / Number(m[2])); thumb = pl.replace(/^<svg /, `<svg x="${f1((PW - Number(m[1]) * k) / 2)}" y="330" `).replace(/ width="[\d.]+" height="[\d.]+"/, ` width="${f1(Number(m[1]) * k)}" height="${f1(Number(m[2]) * k)}"`); }
        out.push({title, svg: page(`${txt(PW / 2, 200, title, 34, 'text-anchor="middle" font-weight="700"')}${txt(PW / 2, 240, T('Une page par ville : {n} villes', {n: cities.length}), 15, 'text-anchor="middle" font-style="italic"')}${thumb}`, 1)});
        out.push({title: T('Sommaire'), svg: page(`${txt(60, 110, T('Sommaire'), 26, 'font-weight="700"')}${cities.map((c, i) => `${txt(60, 160 + i * 26, `${c.title || c.name}`, 14)}<line x1="${60 + Math.min(420, (c.title || c.name).length * 7.4 + 8)}" y1="${156 + i * 26}" x2="${PW - 110}" y2="${156 + i * 26}" stroke="#999" stroke-dasharray="1 4"/>${txt(PW - 60, 160 + i * 26, String(first + i), 14, 'text-anchor="end"')}`).join('')}${txt(60, 160 + cities.length * 26 + 10, T('Légende et sources'), 14, 'font-style="italic"')}${txt(PW - 60, 160 + cities.length * 26 + 10, String(first + cities.length), 14, 'text-anchor="end"')}`, 2)});
        cities.forEach((c, i) => { const z = ctx.zone(c.code), cnt = countIn(ctx, z);
            const raw = caseSvg(ctx, cfg, c, i, mw, mh, cfg.same ? common : mpps[i], {titleSize: 0}), map = raw.replace(/^<svg /, `<svg x="60" y="120" `);
            const places = cnt.places.slice(0, 6).map(([p, n]) => `${p} (${n})`).join(' · ');
            out.push({title: c.title || c.name, map: raw, svg: page(`${txt(60, 90, c.title || c.name, 28, 'font-weight="700"')}${txt(PW - 60, 90, deptOf(z) ? T('Département {d}', {d: deptOf(z)}) : '', 12, 'text-anchor="end" fill-opacity=".7"')}${map}<rect x="60" y="120" width="${mw}" height="${mh}" fill="none" stroke="#111" stroke-width="1.2"/>
${txt(60, 912, T('{n} événement(s) de la famille dans la commune', {n: cnt.n}), 13)}${places ? wrap(places, 100).slice(0, 3).map((l, k) => txt(60, 936 + k * 18, l, 11.5, 'fill-opacity=".8"')).join('') : ''}${txt(60, 1000, cfg.same ? T('Toutes les pages à la même échelle.') : T('Échelle propre à cette page.'), 11, 'font-style="italic" fill-opacity=".7"')}`, first + i)}); });
        const leg = legendSvg(ctx, {...cfg, legend: true}, 60, 140, 400);
        const srcs = [`${T('Contours des communes')} : ${IGN.label} — ${T(IGN.licence)} — ${IGN.url}`, ...[...new Set(ctx.spec.layers.map(L => L.source).filter(k => k && C.sources[k]?.attribution))].map(k => `${T(C.sources[k].attribution)}${C.sources[k].licence ? ` — ${T(C.sources[k].licence)}` : ''}${C.sources[k].url ? ` — ${C.sources[k].url}` : ''}`)];
        out.push({title: T('Légende et sources'), svg: page(`${txt(60, 100, T('Légende et sources'), 26, 'font-weight="700"')}${leg}${txt(60, 470, T('Sources'), 16, 'font-weight="700"')}${srcs.flatMap(s => wrap(s, 95)).map((l, k) => txt(60, 500 + k * 20, l, 11.5)).join('')}${ctx.P.removed ? txt(60, 520 + srcs.length * 44, T('Sans les personnes vivantes ni les fiches confidentielles.'), 11.5, 'font-style="italic"') : ''}`, first + cities.length)});
        return out;
    }

    /* ═════════ Fichiers : PNG, SVG, PDF ═════════ */
    function svgCanvas(svg, scale, bg = '#ffffff') {
        const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), W = Number(m?.[1]) || 800, H = Number(m?.[2]) || 600;
        return new Promise((ok, ko) => { const img = new Image(), url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
            img.onload = () => { const c = document.createElement('canvas'); c.width = Math.min(8000, Math.round(W * scale)); c.height = Math.min(8000, Math.round(H * scale)); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok({c, W, H}); };
            img.onerror = () => { URL.revokeObjectURL(url); ko(new Error(T('Image impossible à fabriquer.'))); }; img.src = url; });
    }
    const embed = async svg => (root.LCNDA_FONTS?.embedSvg ? root.LCNDA_FONTS.embedSvg(svg) : svg);
    async function pdfOf(svgs, title) {
        const mk = ext.vectorInternals?.makePdf; if (!mk) throw new Error(T('Le fabricant de PDF n’est pas chargé.'));
        const pages = []; for (const s of svgs) { const {c, W, H} = await svgCanvas(await embed(s), 2); const jb = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); pages.push({jpeg: new Uint8Array(await jb.arrayBuffer()), w: c.width, h: c.height, pw: W * .75, ph: H * .75}); }
        return mk(pages, title, {title});
    }
    const pngOf = async (svg, scale = 2) => { const {c} = await svgCanvas(await embed(svg), scale); return new Promise(r => c.toBlob(r, 'image/png')); };
    function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    const fname = s => (A().safeExportFilename ? A().safeExportFilename(s || 'planche', 'planche') : String(s || 'planche').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase());
    /** l'atlas dans la Mise en page : un livre, une page par ville (titre + carte en image dans les Médias), à retoucher avant d'imprimer */
    async function atlasToLayout(pages, title) {
        const K = ext.layoutKit; if (!K?.themeDoc || !ext.rtUploadCopy) throw new Error(T('La Mise en page n’est pas chargée.'));
        const doc = K.themeDoc(K.THEMES[0], K.defaults().size); doc.title = title; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
        for (const pg of pages) {
            const r = await ext.rtUploadCopy(await pngOf(pg.map || pg.svg, 2), {title: pg.title}); const media = {id: Number(r.media_id || r.id || 0), filename: r.filename || ''};
            doc.pages.push({id: K.nid('p'), master, items: []}); const i = doc.pages.length - 1, b = K.box(doc, i);
            const items = doc.pages[i].items;
            if (pg.map) { items.push(K.textItem({x: b.x, y: b.y, w: b.w, h: 16, html: `<p data-ps="ps-chapter">${esc(pg.title)}</p>`})); items.push(K.shapeItem('frame', {x: b.x, y: b.y + 20, w: b.w, h: b.h - 20, src: `media/${media.filename}`, srcName: pg.title, mediaId: media.id || undefined, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Carte')})); }
            else items.push(K.shapeItem('frame', {x: b.x, y: b.y, w: b.w, h: b.h, src: `media/${media.filename}`, srcName: pg.title, mediaId: media.id || undefined, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: pg.title}));
        }
        K.openEditor({id: 0, name: String(title).slice(0, 160), doc});
        toast(T('Atlas posé dans un nouveau livre de la Mise en page : retouche-le, puis enregistre.'));
    }

    /* ═════════ La fenêtre de la planche ═════════ */
    let openDlg = null;
    async function open(spec0, tool = null) {
        if (!hasDoc()) return null;
        if (openDlg) openDlg.close();
        const C = CL(); let spec = C.normalize(spec0); let cfg = norm({...readPrefPl(), ...(spec.planche || {})});
        if (spec.planche?.cities) cfg.cities = norm(spec.planche).cities;
        const d = document.createElement('dialog'); d.className = 'clx-dlg clp-dlg'; d.setAttribute('aria-label', T('Planche de villes et atlas'));
        (tool?.el || document.body).appendChild(d); try { d.showModal(); } catch (_) { d.setAttribute('open', ''); }
        d.innerHTML = `<header class="clx-head"><b>▦ ${esc(T('Planche de villes et atlas'))}</b><span class="cl-sp"></span><button type="button" class="cl-tb" data-clp="undo" title="${esc(T('Annuler'))} (⌘Z)">↶ ${esc(T('Annuler'))}</button><button type="button" class="cl-tb cl-x" data-clp="close" aria-label="${esc(T('Fermer'))}">×</button></header>
            <div class="clp-body"><aside class="clp-side" data-clp-side></aside><main class="clp-prev"><div class="clp-map" data-clp-map aria-live="polite"><p class="cl-mini">${esc(T('Je prépare les communes…'))}</p></div><p class="cl-mini">${esc(T('Clique une case pour la mettre en avant.'))}</p></main></div>`;
        const $ = s => d.querySelector(s); let ctx = null, sugg = [];
        const hist = []; const snap = () => JSON.stringify(cfg);
        const change = (fn, {redraw = true} = {}) => { hist.push(snap()); if (hist.length > 80) hist.shift(); fn(cfg); cfg = norm(cfg); side(); if (redraw) draw(); };
        const undo = () => { if (!hist.length) return toast(T('Rien à annuler.')); cfg = norm(JSON.parse(hist.pop())); side(); draw(); };
        const seg = (k, list, cur) => `<span class="cl-seg" data-clp-seg="${k}" role="radiogroup">${list.map(([v, l]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${String(cur) === String(v)}">${esc(T(l))}</button>`).join('')}</span>`;
        const chk = (k, lab, cur) => `<label class="cl-chk"><input type="checkbox" data-clp-k="${k}"${cur ? ' checked' : ''}> ${esc(T(lab))}</label>`;
        const presets = C.presets();
        function side() {
            const P = $('[data-clp-side]'), keepF = document.activeElement?.dataset?.clpTitle ?? null;
            P.innerHTML = `<details class="cl-sec" open><summary>${esc(T('Villes'))}</summary>
                <div class="cl-row">${seg('mode', [['auto', 'Proposées toutes seules'], ['manual', 'Choisies une par une']], cfg.mode)}</div>
                ${cfg.mode === 'auto' ? `<div class="cl-row"><span class="cl-k">${esc(T('Combien'))}</span><select data-clp-k="n" aria-label="${esc(T('Combien de villes'))}">${[4, 6, 8, 9, 12, 16, 20, 24].map(n => `<option${n === cfg.n ? ' selected' : ''}>${n}</option>`).join('')}</select><button type="button" class="cl-tb" data-clp="propose">↻ ${esc(T('Proposer', {ctx: 'diagramme'}))}</button></div><p class="cl-mini">${esc(T('Les communes où la famille a le plus d’événements ; on en enlève ou on en ajoute ensuite.'))}</p>` : ''}
                <div class="cl-row clp-add"><input type="search" data-clp-q placeholder="${esc(T('Ajouter une commune…'))}" aria-label="${esc(T('Ajouter une commune'))}" autocomplete="off"><ul class="clp-sugg" data-clp-sugg role="listbox"></ul></div>
                <ol class="clp-list">${cfg.cities.map((c, i) => `<li data-clp-i="${i}"><input type="text" data-clp-title="${i}" value="${esc(c.title)}" aria-label="${esc(T('Titre de la case « {n} »', {n: c.name}))}" title="${esc(c.name)}">
                    ${cfg.sameStyle ? '' : `<select data-clp-preset="${i}" aria-label="${esc(T('Style de la case'))}"><option value="">${esc(T('Style de la carte'))}</option>${Object.entries(presets).map(([k, p]) => `<option value="${esc(k)}"${c.preset === k ? ' selected' : ''}>${esc(T(p.label))}</option>`).join('')}</select>`}
                    <span class="clp-ud"><button type="button" class="cl-ib" data-clp-hi="${esc(c.code)}" aria-pressed="${cfg.hi === c.code}" title="${esc(T('Mettre en avant'))}" aria-label="${esc(T('Mettre en avant « {n} »', {n: c.title || c.name}))}">★</button><button type="button" class="cl-ib" data-clp-up="${i}" aria-label="${esc(T('Monter'))}">▲</button><button type="button" class="cl-ib" data-clp-dn="${i}" aria-label="${esc(T('Descendre'))}">▼</button><button type="button" class="cl-ib" data-clp-del="${i}" aria-label="${esc(T('Retirer « {n} »', {n: c.title || c.name}))}">×</button></span></li>`).join('')}</ol></details>
              <details class="cl-sec" open><summary>${esc(T('Échelle et style'))}</summary>
                ${chk('same', 'Même échelle pour toutes les cases', cfg.same)}<br>${chk('sameStyle', 'Même style pour toutes les cases', cfg.sameStyle)}<br>${chk('only', 'Seulement les événements de cette commune', cfg.only)}
                <div class="cl-row"><span class="cl-k">${esc(T('Montrer'))}</span>${seg('show', [['carte', 'Comme la carte'], ['points', SENS('Points', 'points')], ['chaleur', T('Chaleur', {ctx: 'carto'})]], cfg.show)}</div></details>
              <details class="cl-sec" open><summary>${esc(T('Grille'))}</summary>
                <div class="cl-row"><span class="cl-k">${esc(T('Colonnes'))}</span>${seg('cols', [1, 2, 3, 4, 5, 6].map(n => [n, String(n)]), cfg.cols)}</div>
                <div class="cl-row"><span class="cl-k">${esc(T('Écart'))}</span><input type="range" min="0" max="40" value="${cfg.gap}" data-clp-k="gap" aria-label="${esc(T('Écart entre les cases'))}"><output>${cfg.gap}</output></div>
                <div class="cl-row"><span class="cl-k">${esc(T('Cases'))}</span>${seg('shape', [['carre', 'Carrées'], ['paysage', 'En largeur'], ['portrait', 'En hauteur']], cfg.shape)}</div>
                ${chk('legend', 'Légende commune à droite', cfg.legend)}</details>
              <details class="cl-sec" open><summary>${esc(T('Case mise en avant'))}</summary>
                ${chk('hiBlack', 'Nom en noir, les autres en gris', cfg.hiBlack)}<br>${chk('hiFrame', 'Cadre plein au lieu du pointillé', cfg.hiFrame)}
                ${cfg.hi ? `<p><button type="button" class="cl-link" data-clp="nohi">${esc(T('Plus de mise en avant'))}</button></p>` : `<p class="cl-mini">${esc(T('★ dans la liste, ou clic sur une case.'))}</p>`}</details>
              <details class="cl-sec" open><summary>${esc(T('Ce qui part'))}</summary>${chk('hide', 'Masquer les personnes vivantes', cfg.hide)}<p class="cl-mini" data-clp-sum></p></details>
              <details class="cl-sec" open><summary>${esc(T('La planche'))}</summary><div class="clp-acts">
                <button type="button" class="cl-tb" data-clp-out="png">⤓ PNG</button><button type="button" class="cl-tb" data-clp-out="svg">⤓ SVG</button><button type="button" class="cl-tb" data-clp-out="pdf">⤓ PDF</button><button type="button" class="cl-tb" data-clp-out="send">📤 ${esc(T('Envoyer vers…'))}</button></div></details>
              <details class="cl-sec" open><summary>📖 ${esc(T('Atlas : une page par ville'))}</summary>
                <p class="cl-mini">${esc(T('Une page de titre, un sommaire, une page par ville, une page de légende et sources.'))}</p>
                ${chk('atlasPdf', 'En PDF', cfg.atlasPdf)}<br>${chk('atlasLayout', 'Envoyé dans la Mise en page (pour le retoucher)', cfg.atlasLayout)}
                <div class="clp-acts"><button type="button" class="cl-tb cl-pri" data-clp="atlas">📖 ${esc(T('Fabriquer l’atlas'))}</button></div></details>
              <p class="cl-mini">${esc(T('Contours des communes'))} : <a href="${esc(IGN.url)}" target="_blank" rel="noopener noreferrer">${esc(IGN.label)} ↗</a> — ${esc(T(IGN.licence))}</p>`;
            if (keepF != null) { const el = P.querySelector(`[data-clp-title="${keepF}"]`); if (el) { el.focus(); const n = el.value.length; el.setSelectionRange(n, n); } }
            sum();
        }
        const sum = () => { const el = $('[data-clp-sum]'); if (!el || !ctx) return; el.textContent = cfg.hide ? EX()?.summary?.(ctx.P) || '' : T('Attention : tout le monde part, vivants compris.'); };
        let drawSeq = 0;
        async function draw() {
            const k = ++drawSeq;
            try {
                if (!ctx || ctx.hide !== cfg.hide) { ctx = await context(spec, cfg); ctx.hide = cfg.hide; }
                if (k !== drawSeq || !d.isConnected) return;
                if (cfg.mode === 'auto' && !cfg.cities.length && !cfg.__proposed) { cfg.cities = propose(ctx, cfg.n); cfg.__proposed = true; side(); }
                $('[data-clp-map]').innerHTML = planSvg(ctx, cfg); sum();
            } catch (e) { if (k === drawSeq) $('[data-clp-map]').innerHTML = `<p class="cl-warn">⚠ ${esc(e.message || String(e))}</p>`; }
        }
        const done = () => { const keep = {...cfg}; delete keep.__proposed; writePrefPl(keep);
            if (tool && !kiosk() && JSON.stringify(spec.planche || null) !== JSON.stringify(keep)) { const s = tool.spec(); s.planche = keep; tool.set(s); } };
        const close = () => { done(); try { d.close(); } catch (_) {} d.remove(); if (openDlg === api) openDlg = null; };
        async function out(kind, btn) {
            if (!ctx) return; if (kiosk()) return toast(T('Mode consultation : rien ne part de l’app.'), 'error');
            const svg = planSvg(ctx, cfg), nm = ctx.spec.title || T('Planche de villes');
            try {
                if (kind === 'svg') download(new Blob([await embed(svg)], {type: 'image/svg+xml'}), `${fname(nm)}.svg`);
                else if (kind === 'png') download(await pngOf(svg, 2), `${fname(nm)}.png`);
                else if (kind === 'pdf') download(await pdfOf([svg], nm), `${fname(nm)}.pdf`);
                else if (kind === 'send') { if (!ext.sendTo) throw new Error(T('Aucun outil ne peut recevoir ça pour l’instant.')); ext.sendTo('svg', {svg: await embed(svg), name: nm}, {anchor: btn, title: nm}); }
            } catch (e) { toast(e.message || String(e), 'error'); }
        }
        async function atlas(btn) {
            if (!ctx) return; if (kiosk()) return toast(T('Mode consultation : rien ne part de l’app.'), 'error');
            if (!cfg.cities.length) return toast(T('Aucune ville dans la planche.'), 'error');
            if (!cfg.atlasPdf && !cfg.atlasLayout) return toast(T('Coche « En PDF » ou « Mise en page ».'), 'error');
            btn.disabled = true; const nm = ctx.spec.title || T('Atlas de la famille');
            try { const pages = atlasPages(ctx, cfg); toast(T('Fabrication de l’atlas : {n} pages…', {n: pages.length}));
                if (cfg.atlasPdf) download(await pdfOf(pages.map(p => p.svg), nm), `${fname(nm)}-atlas.pdf`);
                if (cfg.atlasLayout) await atlasToLayout(pages, nm);
            } catch (e) { toast(e.message || String(e), 'error'); } finally { btn.disabled = false; }
        }
        d.addEventListener('click', e => {
            const b = e.target.closest('button, [data-clp-case]'); if (!b || !d.contains(b)) return;
            if (b.dataset.clpCase) return change(c => { c.hi = c.hi === b.dataset.clpCase ? '' : b.dataset.clpCase; });
            const a = b.dataset.clp;
            if (a === 'close') return close(); if (a === 'undo') return undo();
            if (a === 'propose') { if (!ctx) return; return change(c => { c.cities = propose(ctx, c.n); }); }
            if (a === 'nohi') return change(c => { c.hi = ''; });
            if (a === 'atlas') return atlas(b);
            if (b.dataset.clpOut) return out(b.dataset.clpOut, b);
            const sg = b.closest('[data-clp-seg]'); if (sg && b.dataset.v != null) { const k = sg.dataset.clpSeg, v = k === 'cols' ? Number(b.dataset.v) : b.dataset.v; return change(c => { c[k] = v; if (k === 'mode' && v === 'manual' && !c.__proposed) c.__proposed = true; }); }
            if (b.dataset.clpHi) return change(c => { c.hi = c.hi === b.dataset.clpHi ? '' : b.dataset.clpHi; });
            if (b.dataset.clpUp || b.dataset.clpDn) { const i = Number(b.dataset.clpUp ?? b.dataset.clpDn), j = b.dataset.clpUp ? i - 1 : i + 1; if (j < 0 || j >= cfg.cities.length) return; return change(c => { [c.cities[i], c.cities[j]] = [c.cities[j], c.cities[i]]; }); }
            if (b.dataset.clpDel) { const i = Number(b.dataset.clpDel), gone = cfg.cities[i]; change(c => { c.cities.splice(i, 1); if (c.hi === gone.code) c.hi = ''; });
                return A().undoToast ? A().undoToast(T('« {n} » retirée de la planche', {n: gone.title || gone.name}), {undo}) : null; }
            if (b.dataset.clpAdd) { const z = sugg[Number(b.dataset.clpAdd)]; if (!z) return; if (cfg.cities.some(c => c.code === String(z.id))) return toast(T('« {n} » est déjà dans la planche.', {n: z.name}));
                $('[data-clp-q]').value = ''; return change(c => { c.cities.push({code: String(z.id), name: z.name, title: z.name, preset: ''}); }); }
        });
        d.addEventListener('change', e => { const t = e.target, k = t.dataset.clpK;
            if (k) return change(c => { c[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' || k === 'n' ? Number(t.value) : t.value; if (k === 'hide') ctx = null; });
            if (t.dataset.clpPreset != null) return change(c => { c.cities[Number(t.dataset.clpPreset)].preset = t.value; });
            if (t.dataset.clpTitle != null) return change(c => { c.cities[Number(t.dataset.clpTitle)].title = t.value; }, {redraw: true});
        });
        d.addEventListener('input', e => { const t = e.target;
            if (t.dataset.clpK === 'gap') { t.parentElement.querySelector('output').textContent = t.value; return; }
            if (t.matches('[data-clp-q]')) { const q = fold(t.value), ul = $('[data-clp-sugg]'); if (!ctx || q.length < 2) { ul.innerHTML = ''; return; }
                sugg = (ctx.base.zones || []).filter(z => fold(z.name).startsWith(q)).sort((a, b) => a.name.length - b.name.length).slice(0, 10);
                ul.innerHTML = sugg.map((z, i) => `<li><button type="button" data-clp-add="${i}" role="option">${esc(z.name)} <small>${esc(deptOf(z))}</small></button></li>`).join('') || `<li class="cl-mini">${esc(T('Aucune commune de ce nom.'))}</li>`; }
        });
        d.addEventListener('keydown', e => { const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey, typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !['checkbox', 'range', 'radio'].includes(e.target.type);
            if (mod && k === 'z' && !typing) { e.preventDefault(); e.stopPropagation(); undo(); return; }
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
            if (e.key === 'Enter' && e.target.matches('[data-clp-q]')) { e.preventDefault(); d.querySelector('[data-clp-add="0"]')?.click(); } });
        d.addEventListener('cancel', e => { e.preventDefault(); close(); });
        side(); await draw();
        const api = {el: d, close, cfg: () => clone(cfg), draw, ctx: () => ctx, set: c => change(x => Object.assign(x, c))};
        openDlg = api; return api;
    }
    // les réglages de départ (colonnes, échelle, style…) : genealogie-carte-libre → {planche: {…}} (les villes restent dans la carte)
    const PREF = 'genealogie-carte-libre';
    function readPrefPl() { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); const p = v?.planche && typeof v.planche === 'object' ? {...v.planche} : {}; delete p.cities; delete p.hi; return p; } catch (_) { return {}; } }
    function writePrefPl(c) { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}') || {}; const p = {...c}; delete p.cities; delete p.hi; v.planche = p; localStorage.setItem(PREF, JSON.stringify(v)); } catch (_) {} }

    /* ═════════ Branchement : 🧰 Outils de la carte ═════════ */
    let wired = false;
    function wire() {
        const C = CL(); if (!C || wired) return wired; wired = true;
        C.registerTool('planche', {label: 'Planche de villes et atlas…', icon: '▦', hint: 'plusieurs villes côte à côte ; une page par ville', run: (spec, o = {}) => { open(spec, o.tool || null); return null; }});
        return true;
    }
    const api = {open, planSvg, atlasPages, propose, context, communes, caseSvg, norm, DEF, wire, atlasToLayout};
    ext.carteLibrePlanche = api;
    if (!wire() && hasDoc()) document.addEventListener('lcnda:carte-libre-ready', wire);
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
