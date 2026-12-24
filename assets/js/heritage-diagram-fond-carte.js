/* LCNDA — 🗺️ Le fond des cartes des diagrammes, choisi dans « ⚙️ Personnaliser » (toutes les cartes de Graphiques → Cartes :
 * carte colorée, migrations, ronds, points, hexagones, cartogramme, carte qui raconte, patronymes, ADN, recherches, chaleur,
 * métiers, lignées en miroir, aire de vie, parrains, crises, centre de gravité, générations…).
 *  · Aucun fond (transparent) · une couleur unie · mer et terres (comme avant) · frontières seules (pays et régions, sans couleur) ;
 *  · les fonds de carte de l'app, sans rien de neuf à télécharger : le fond hors ligne (communes + Natural Earth, lib/offline_map.php),
 *    OpenStreetMap hors ligne (packs régionaux installés, heritage-telech-a.js), le relief (OpenTopoMap) et le relief ombré (IGN),
 *    la carte de Cassini et la carte d'État-major (Géoplateforme) — les mêmes adresses de tuiles que l'onglet Carte (A().mapTileUrl,
 *    avec son repli : une tuile qui ne vient pas devient la tuile hors ligne) ;
 *  · aussi : dégradé, vieux papier, nuit, méridiens et parallèles seuls ; et tous les fonds de l'onglet Carte (A().orderedTileCategories) ;
 *  · opacité du fond, effets (noir et blanc, sépia, pâli, contrasté, assombri, bleuté, inversé), quadrillage par-dessus (le fond seul) ;
 *  · gardé DANS le diagramme (spec.o.mapBg, mapBgColor, mapBgOpacity, mapBgFilter) : chaque diagramme a le sien.
 * Les tuiles (en Web Mercator) sont posées dans la projection de la carte (Lambert, Equal Earth…) morceau par morceau : chaque tuile
 * est coupée en petits carrés, chacun redressé (transformation affine de ses trois coins) et découpé à sa forme projetée.
 * Export PNG / SVG / PDF : avant le dessin qui sort de l'app (resolveLive, heritage-diagrams.js), les tuiles sont lues et mises
 * DANS le SVG (data:) — l'image exportée a le même fond que l'aperçu, même sans Internet (fond hors ligne à la place).
 * Branché dans drawBase (heritage-diagram-cartes.js) : ext.diagramFondCarte.under(o, ctxPaths, pr, w, h, uid) — la grande carte ET chacune de
 * ses vignettes (🔍 zooms, îles), qui ont donc le même fond ; chrome(o) : les couleurs de leur cadre et de leur titre.
 * 🌙 Quatre fonds vus d'en haut, sans Internet : la nuit à plat (noir et carrés de lumière), la nuit et le jour en photo (NASA), le relief en feuilles ;
 *    ✂ la carte découpée à la forme d'un pays, d'une région, d'une commune ou du pays de ma famille (o.mapCut, mapCutNom, mapCutAn, mapCutS, mapCutO,
 *    mapCutZ, mapCutOmbre) ; ✨ ses traits bordés, plus épais, avec des petits carrés qui avancent (o.mapTr, mapTrW, mapTrPas, mapTrT).
 *    Le calcul est dans heritage-diagram-haut-a.js (ext.diagramHautA.cartes, groupe « haut-a »), demandé la première fois qu'on s'en sert.
 *    Il entoure le dessin de la carte (R.prepare) : sans ces réglages, la carte est la même, au caractère près.
 * Mode consultation : le panneau se lit, rien ne se change. Tests : tests/test-diagramme-fond-carte.js, tests/test-cartes-nuit.js.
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
    const NOT_TILES = new Set(['color', 'grid']); // dans l'onglet Carte : un fond dessiné, pas des tuiles
    /** tous les fonds de l'onglet Carte (ses catégories, ceux des extensions, « Mes fonds de carte ») : [{label, items: [[clé, nom]]}] */
    function appTileCats() {
        let cats = []; try { cats = A()?.orderedTileCategories?.(true) || []; } catch (_) { cats = []; }
        const seen = new Set(TILE_KEYS.map(([k]) => k));
        return cats.map(c => ({label: String(c.label || ''), items: (c.items || []).filter(([k]) => typeof k === 'string' && /^[a-z0-9_]{1,40}$/.test(k) && !NOT_TILES.has(k) && !seen.has(k) && (seen.add(k), true) && hasUrl(k))})).filter(c => c.items.length);
    }
    const hasUrl = k => { try { const fn = A()?.mapTileUrlOnline; return fn ? !!fn(k, 3, 4, 2) : false; } catch (_) { return false; } };
    const tileAvailable = k => BUILTIN.has(k) || !!(ext.mapBackgrounds && Object.prototype.hasOwnProperty.call(ext.mapBackgrounds, k)) || (!NOT_TILES.has(k) && hasUrl(k));
    const SIMPLE = [['', 'Mer et terres (comme avant)'], ['none', 'Aucun fond (transparent)'], ['color', 'Une couleur unie'], ['gradient', 'Dégradé de deux couleurs'], ['paper', 'Vieux papier (parchemin)'], ['night', 'Nuit (fond sombre)'], ['borders', 'Frontières seules (pays et régions)'], ['graticule', 'Méridiens et parallèles seuls']];
    /** vus d'en haut : dessinés ou lus dans l'app, jamais sur Internet */
    const HAUT = [['lumieres', 'La nuit d’aujourd’hui : noire, avec ses lumières en petits carrés'], ['photonuit', 'La nuit, la vraie photo (NASA)'], ['photojour', 'Le jour, la vraie photo (NASA)'], ['etages', 'Le relief de la France, étage par étage']];
    const HAUT_KEYS = HAUT.map(([k]) => k);
    const SIMPLE_KEYS = [...SIMPLE.map(([k]) => k).filter(Boolean), ...HAUT_KEYS];
    const FILTERS = [['', 'Couleurs'], ['bw', 'Noir et blanc'], ['sepia', 'Sépia'], ['faded', 'Pâli'], ['contrast', 'Contrasté'], ['dark', 'Assombri'], ['blue', 'Bleuté'], ['invert', 'Inversé']];
    const GRIDS = [['', 'Sans'], ['30', 'Tous les 30°'], ['10', 'Tous les 10°'], ['5', 'Tous les 5°'], ['1', 'Tous les 1°']];
    const DEF_COLOR = '#f4f1ea', DEF_COLOR2 = '#cfe3f2';

    /** le réglage lu dans spec.o (valeurs bornées : un diagramme importé ne peut rien glisser d'autre) */
    function read(o = {}) {
        const m = String(o.mapBg || '');
        const mode = SIMPLE_KEYS.includes(m) ? m : (/^tile:[a-z0-9_]{1,40}$/.test(m) ? m : '');
        const op = Number(o.mapBgOpacity);
        return {mode, tile: mode.startsWith('tile:') ? mode.slice(5) : '', color: hexOk(o.mapBgColor) ? o.mapBgColor : DEF_COLOR, color2: hexOk(o.mapBgColor2) ? o.mapBgColor2 : DEF_COLOR2,
            opacity: Number.isFinite(op) && o.mapBgOpacity !== '' && o.mapBgOpacity != null ? clamp(op, 5, 100) / 100 : 1, filter: FILTERS.some(([k]) => k && k === o.mapBgFilter) ? o.mapBgFilter : '',
            grid: GRIDS.some(([k]) => k && k === String(o.mapBgGrid ?? '')) ? Number(o.mapBgGrid) : 0};
    }
    /** un fond autre que « comme avant », ou un filtre / une opacité / un quadrillage sur le fond d'avant */
    const active = o => { const b = read(o || {}); return !!(b.mode || b.filter || b.opacity < 1 || b.grid); };
    /** ⌗ méridiens et parallèles tous les « step » degrés, dans la projection de la carte */
    function graticule(pr, w, h, step, color = '#7d8796') {
        const [W, S, E, N] = boundsOf(pr, w, h), out = [];
        // 🧭 un point caché (face cachée du globe) ou un saut (ligne opposée au centre) : la ligne reprend plus loin
        const jump = Math.max(w, h) * .55;
        const line = pr.cutLine && pr.lineD ? pts => pr.lineD(pts) : pts => { let d = '', on = false, lx = 0, ly = 0; pts.forEach(([lo, la]) => { let p; try { p = pr.p(lo, la); } catch (_) { p = null; } if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) { on = false; return; } if (on && Math.hypot(p[0] - lx, p[1] - ly) > jump) on = false; d += `${on ? 'L' : 'M'}${r1(p[0])},${r1(p[1])}`; on = true; lx = p[0]; ly = p[1]; }); return d; };
        const n = 60, a0 = Math.floor(W / step) * step, b0 = Math.floor(S / step) * step;
        if ((E - W) / step > 400 || (N - S) / step > 400) return '';
        for (let lo = a0; lo <= E + 1e-9; lo += step) out.push(line(Array.from({length: n + 1}, (_, i) => [lo, S + (N - S) * i / n])));
        for (let la = b0; la <= N + 1e-9; la += step) out.push(line(Array.from({length: n + 1}, (_, i) => [W + (E - W) * i / n, la])));
        return `<path d="${out.join('')}" fill="none" stroke="${color}" stroke-width=".5" stroke-dasharray="2 2" opacity=".75" data-map-grid="${step}"/>`;
    }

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
        // 🧭 une tuile à cheval sur la ligne opposée au centre : coupée plus fin, les carrés sur la ligne laissés ; un globe : plus fin au bord
        const cross = !!pr.crosses?.(x2lon(x, z), x2lon(x + 1, z)), globe = !!pr.globe;
        const k = mercator && !cross ? 1 : clamp(Math.ceil(Math.max(px / 40, 360 / 2 ** z / 5, cross ? 360 / 2 ** z / 2 : 0)), 1, globe || cross ? 16 : 8), s = 256 / k;
        let out = '';
        for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
            const u0 = i * s, v0 = j * s; let a = P(u0, v0), b = P(u0 + s, v0), c = P(u0, v0 + s), d = P(u0 + s, v0 + s);
            if (cross && pr.crosses(x2lon(x + u0 / 256, z), x2lon(x + (u0 + s) / 256, z))) continue;
            // au bord du globe : trois coins vus suffisent (le quatrième est déduit), le bord de la Terre coupe le reste
            if (globe && !a && b && c && d) a = [b[0] + c[0] - d[0], b[1] + c[1] - d[1]];
            if (globe && a && b && c && !d) d = [b[0] + c[0] - a[0], b[1] + c[1] - a[1]];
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
        const list = tilesFor(pr, w, h), mercator = (pr.proj || pr.kind) === 'mercator';
        let defs = '', body = '';
        list.forEach(([z, x, y], i) => {
            const url = tileUrl(key, z, x, y), id = `${uid}bt${i}`, data = cache.get(url);
            if (wanted && !data) wanted.add(JSON.stringify([url, z, x, y]));
            defs += `<image id="${id}" width="256.6" height="256.6" preserveAspectRatio="none" href="${esc(data || url)}"/>`;
            body += placeTile(id, z, x, y, pr, w, h, mercator);
        });
        // 🧭 une projection choisie qui a un bord (globe, ellipse) : les tuiles coupées à ce bord
        const rim = pr.explicit && pr.outline ? pr.outline() : '';
        return rim ? `<defs>${defs}<clipPath id="${uid}rim"><path d="${rim}"/></clipPath></defs><g clip-path="url(#${uid}rim)">${body}</g>` : `<defs>${defs}</defs>${body}`;
    }
    const FILTER_M = {bw: '<feColorMatrix type="saturate" values="0"/>', sepia: '<feColorMatrix type="matrix" values=".393 .769 .189 0 0 .349 .686 .168 0 0 .272 .534 .131 0 0 0 0 0 1 0"/>',
        faded: '<feComponentTransfer><feFuncR type="linear" slope=".55" intercept=".45"/><feFuncG type="linear" slope=".55" intercept=".45"/><feFuncB type="linear" slope=".55" intercept=".45"/></feComponentTransfer>',
        contrast: '<feComponentTransfer><feFuncR type="linear" slope="1.5" intercept="-.25"/><feFuncG type="linear" slope="1.5" intercept="-.25"/><feFuncB type="linear" slope="1.5" intercept="-.25"/></feComponentTransfer>',
        dark: '<feComponentTransfer><feFuncR type="linear" slope=".6"/><feFuncG type="linear" slope=".6"/><feFuncB type="linear" slope=".6"/></feComponentTransfer>',
        blue: '<feColorMatrix type="matrix" values=".2 .3 .1 0 0 .25 .4 .15 0 .05 .3 .45 .25 0 .25 0 0 0 1 0"/>',
        invert: '<feComponentTransfer><feFuncR type="table" tableValues="1 0"/><feFuncG type="table" tableValues="1 0"/><feFuncB type="table" tableValues="1 0"/></feComponentTransfer>'};
    const PAPER = id => `<filter id="${id}p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .45 0 0 0 0 .36 0 0 0 0 .2 0 0 0 -1.1 .62"/><feComposite in2="SourceGraphic" operator="in"/></filter>`
        + `<radialGradient id="${id}pv" cx="50%" cy="50%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#5a3d12" stop-opacity=".28"/></radialGradient>`;
    /**
     * Le fond, sous les zones : {svg, plainFill?, line(l)} ; null quand rien n'est choisi (drawBase dessine alors le fond d'avant).
     * old() : le fond d'avant (mer et terres), pour l'opacité et le filtre seuls.
     */
    function under(o, ctxPaths, pr, w, h, uid, old) {
        if (cours) cours.vus.set(String(uid), {pr, w, h});
        if (!active(o)) return null;
        const b = read(o), id = String(uid || 'm') + 'bg';
        let inner = '', plainFill, line = l => l;
        const W = r1(w), H = r1(h);
        if (b.mode === 'none') inner = '';
        else if (b.mode === 'color') inner = `<rect width="${W}" height="${H}" fill="${b.color}"/>`;
        else if (b.mode === 'gradient') inner = `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.color}"/><stop offset="1" stop-color="${b.color2}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${id}g)"/>`;
        else if (b.mode === 'paper') {
            const d = ctxPaths ? ctxPaths().join('') : '';
            inner = `<defs>${PAPER(id)}</defs><rect width="${W}" height="${H}" fill="#efe2c4"/><rect width="${W}" height="${H}" fill="#efe2c4" filter="url(#${id}p)"/><rect width="${W}" height="${H}" fill="url(#${id}pv)"/>${d ? `<path d="${d}" fill="#f6ecd4" fill-opacity=".55" stroke="#8b6a3e" stroke-width=".6" stroke-linejoin="round"/>` : ''}`;
            plainFill = '#f3e7cb'; line = l => (/^#f{3,6}$/i.test(l) ? '#8b6a3e' : l);
        } else if (b.mode === 'night') {
            const d = ctxPaths ? ctxPaths().join('') : '';
            inner = `<rect width="${W}" height="${H}" fill="#141a26"/>${d ? `<path d="${d}" fill="#232c3d" stroke="#56647c" stroke-width=".6" stroke-linejoin="round"/>` : ''}`;
            plainFill = '#262f41'; line = l => (/^#f{3,6}$/i.test(l) ? '#56647c' : l);
        } else if (b.mode === 'graticule') {
            inner = graticule(pr, w, h, b.grid || 10); plainFill = 'none'; line = l => (/^#f{3,6}$/i.test(l) ? '#7a7f88' : l);
        } else if (b.mode === 'borders') {
            const d = ctxPaths ? ctxPaths().join('') : '';
            inner = d ? `<path d="${d}" fill="none" stroke="#8a8f98" stroke-width=".7" stroke-linejoin="round"/>` : '';
            plainFill = 'none'; line = l => (/^#f{3,6}$/i.test(l) ? '#7a7f88' : l);
        } else if (b.tile) {
            inner = tileAvailable(b.tile) ? tileLayer(b.tile, pr, w, h, id) : '';
            plainFill = 'none'; line = l => (/^#f{3,6}$/i.test(l) ? '#6b7280' : l);
        } else if (HAUT_KEYS.includes(b.mode)) { const f = fondHaut(b.mode, o, pr, w, h, uid); if (f) { inner = f.svg; plainFill = f.plainFill; line = f.line; } else inner = old ? old() : ''; }
        else inner = old ? old() : '';
        if (b.grid && b.mode !== 'graticule') inner += graticule(pr, w, h, b.grid, b.mode === 'night' ? '#6f7f99' : '#7d8796');
        const filt = b.filter && inner ? `<filter id="${id}f" color-interpolation-filters="sRGB">${FILTER_M[b.filter]}</filter>` : '';
        const svg = inner ? `${filt ? `<defs>${filt}</defs>` : ''}<g data-map-bg="${esc(b.mode || 'sealand')}"${b.opacity < 1 ? ` opacity="${b.opacity}"` : ''}${filt ? ` filter="url(#${id}f)"` : ''}>${inner}</g>` : `<g data-map-bg="${esc(b.mode)}"></g>`;
        return {svg, plainFill, line};
    }

    /** 🔍 les couleurs du cadre, du titre et des traits des vignettes (zooms, îles : heritage-diagram-cartes.js), accordées au fond :
     *  {panel, text, stroke, soft, link, halo, muted} — sombres sur un fond clair, claires sur la nuit, brunes sur le vieux papier */
    const lum = c => { const h = String(c).slice(1); return (parseInt(h.slice(0, 2), 16) * 299 + parseInt(h.slice(2, 4), 16) * 587 + parseInt(h.slice(4, 6), 16) * 114) / 1000; };
    const LIGHT = {panel: '#ffffff', text: '#333333', stroke: '#3a3f45', soft: '#9aa3ad', link: '#3a3f45', halo: '#ffffff', muted: '#555555'};
    const DARK = {panel: '#1b2232', text: '#e6ebf3', stroke: '#8796ae', soft: '#56647c', link: '#e3e9f2', halo: '#0d121b', muted: '#b4bdcc', dark: true};
    function chrome(o) {
        const b = read(o || {});
        if (b.mode === 'night' || b.mode === 'lumieres' || b.mode === 'photonuit') return DARK;
        if (b.mode === 'paper') return {panel: '#efe2c4', text: '#4a3410', stroke: '#8b6a3e', soft: '#a88b5e', link: '#5a3d12', halo: '#f6ecd4', muted: '#6b5431'};
        if (b.mode === 'color' || b.mode === 'gradient') return lum(b.color) < 110 ? {...DARK, panel: b.color} : {...LIGHT, panel: b.color};
        if (b.filter === 'invert' || b.filter === 'dark') return DARK;
        return LIGHT;
    }

    /* ── 🌙 ✂ ✨ la nuit, la découpe, les traits : ce qui entoure le dessin d'une carte ── */
    const num = v => (v === '' || v == null || typeof v === 'boolean' || !Number.isFinite(Number(v)) ? null : Number(v)), owns = (L, k) => L.some(x => x[0] === k);
    const DECOUPES = [['', 'La carte entière'], ['auj', 'La France d’aujourd’hui'], ['france', 'La France d’une année'], ['famille', 'Le pays de ma famille : les départements où cette carte montre quelque chose'], ['region', 'Une région'], ['dep', 'Un département'], ['com', 'Une commune'], ['prov', 'Une province de 1789'], ['monde', 'Un pays d’aujourd’hui'], ['europe', 'Un pays d’Europe d’autrefois']];
    const AVEC_NOM = ['region', 'dep', 'com', 'prov', 'monde', 'europe'], AVEC_AN = {france: [1766, 2026, 1811], europe: [1, 2019, 1600]};
    const RESTE = [['', 'Coupée net : la forme seule'], ['double', 'Avec un double trait autour'], ['gris', 'Le reste de la carte en gris'], ['noir', 'Le reste de la carte en noir']];
    const DEPASSE = [['', 'Coupé au bord ; les noms restent entiers'], ['garde', 'Gardé entier : les flèches sortent de la forme']];
    const LISERES = [['', 'Comme avant'], ['blanc', 'Bordés de blanc : ils se voient, même sur la nuit'], ['noir', 'Bordés de noir : comme sur un plan']];
    /** les réglages de la découpe et des traits, vérifiés */
    function habit(o = {}) { return {coupe: DECOUPES.some(([k]) => k && k === o.mapCut) ? o.mapCut : '', reste: owns(RESTE, o.mapCutS) ? o.mapCutS : '', depasse: o.mapCutO === 'garde' ? 'garde' : '', traits: ['blanc', 'noir'].includes(o.mapTr) || (num(o.mapTrW) ?? 1) !== 1 || o.mapTrPas === true}; }
    const habille = o => { const h = habit(o || {}); return !!(h.coupe || h.traits || HAUT_KEYS.includes(read(o || {}).mode)); };
    let cours = null; // la carte en train de se dessiner : {spec, forme, vus: uid → {pr, w, h}, attend}
    const moteur = () => ext.diagramHautA?.cartes, SANS = new Set(); // SANS : les sortes qui ont leur propre fond (globe, tuiles…)
    function fondHaut(mode, o, pr, w, h, uid) { if (!cours || !moteur()) return null; try { const f = moteur().fond(mode, {o, spec: cours.spec, pr, w, h, uid: String(uid), forme: cours.forme}); if (f?.note) cours.notes.add(f.note); return f; } catch (e) { if (e?.attend) cours.attend = cours.attend || e; else console.error(e); return null; } }
    /** le dessin d'une carte habillée : ce qui manque est attendu, puis la carte se dessine, puis elle est découpée */
    function dessine(avant, soi, spec, W, fs, plus = 0) {
        const T0 = ext.diagramTard, o = spec.o || {}, h0 = habit(o), attend = (p, dit) => T0.attendre(spec, W, Math.round(W * .62), p, dit), une = (s, forme) => { const pere = cours, c = cours = {spec: s, forme, vus: new Map(), notes: new Set(), attend: null}; try { return {res: avant.call(soi, s, W, fs), c}; } finally { cours = pere; } };
        if (cours || !T0?.attendre) return avant.call(soi, spec, W, fs); // un dessin dans un dessin : habillé une seule fois, dehors
        if (!moteur()) { if (!root.LCNDA_LAZY?.load) return avant.call(soi, spec, W, fs); return attend(Promise.resolve(root.LCNDA_LAZY.load('haut-a')).then(ok => { if (ok === false) throw new Error('haut-a'); }), i18n('Chargement du dessin…')); }
        const notes = []; let forme = null;
        try {
            if (h0.coupe) { let lieux = null; if (h0.coupe === 'famille') { const {res, c} = une({...spec, o: {...o, mapBg: ''}}, null); if (/data-geo-wait=/.test(res?.svg || '')) return res; lieux = moteur().lieux(res?.svg || '', c.vus); if (!lieux.length) notes.push(i18n('Cette carte ne montre encore aucun lieu : elle n’est pas découpée.')); }
                if (!lieux || lieux.length) { try { forme = moteur().forme(o, lieux); } catch (e) { if (e?.attend || !e?.dit) throw e; notes.push(e.dit); } } }
            const cadre = forme && o.mapCutZ !== false && !o.frame ? {frame: 'custom', view: moteur().vue(forme.R)} : {}, sansZoom = forme && !['auj', 'france'].includes(h0.coupe) && !Array.isArray(o.zooms) ? {zooms: []} : {}; // « Paris et petite couronne » n'a rien à faire dans la forme d'un département
            const {res, c} = une({...spec, o: {...o, ...cadre, ...(plus && {view: moteur().vue(forme.R, plus)}), ...sansZoom}}, forme);
            if (c.attend) return attend(c.attend.attend, c.attend.dit); if (!res?.svg || /data-geo-wait=/.test(res.svg)) return res;
            if (!c.vus.size) { SANS.add(spec.kind); return res; }
            const mode = read(o).mode, f = moteur().finir(res.svg, c.vus, o, forme, mode); if (f.plus && !plus && cadre.view) return dessine(avant, soi, spec, W, fs, f.plus); // la forme touchait le crédit : la même carte, avec un peu plus de place au sud
            const credit = HAUT_KEYS.includes(mode) ? moteur().credit(mode) : '', src = [credit, forme?.attr].filter(Boolean).join(' · ');
            [forme?.note, f.note, ...c.notes].forEach(x => { if (x) notes.push(x); });
            return {...res, svg: f.svg, foot: [...(Array.isArray(res.foot) ? res.foot : []), ...notes.map(text => ({k: 'note', keep: true, text: moteur().insec(text)})), ...(src ? [{k: 'src', keep: true, text: moteur().insec(src)}] : [])]};
        } catch (e) { cours = null; if (e?.attend) return attend(e.attend, e.dit || i18n('Chargement des frontières…')); throw e; }
    }
    /** avant d'assembler un diagramme (R.prepare) : une carte qui a un de ces réglages est entourée ; une autre passe telle quelle */
    /** deux tuiles de plus dans la galerie : la nuit sous une carte, une carte découpée (les mêmes diagrammes, déjà habillés) ; posées en dernier,
     *  quand tous les fichiers sont là : heritage-diagram-lot17b.js ne pose sa « Carte en étoile » que si personne n'a encore de tuile ici */
    function tuiles(K) {
        const pose = (k, id, icon, label, o) => { const d = K[k]; if (typeof d?.sample !== 'function') return; if (!Array.isArray(d.presets)) d.presets = [{id: 'base', icon: d.icon, label: d.label, sample: d.sample}]; if (d.presets.some(p => p?.id === id)) return; d.presets.push({id, icon, label, sample: () => { const s = d.sample(); return {...s, o: {...s.o, ...o}}; }}); };
        pose('flowmap', 'nuit', '🌃', 'La nuit sous ta carte (les lumières vues d’en haut, tes trajets dessus)', {mapBg: 'lumieres', mapCut: 'auj', mapTr: 'blanc'});
        pose('bubblemap', 'decoupe', '✂️', 'Une carte découpée à la forme d’une région, d’une commune, d’un pays…', {mapBg: 'etages', mapCut: 'region', mapCutNom: 'Bretagne', subtitle: '', legend: 'none'});
    }
    function accroche(fin = true) {
        const DR = R(); if (!DR) return; if (fin) tuiles(DR.KINDS || {});
        // 🎬 les petits carrés avancent dans un film
        Object.values(DR.KINDS || {}).forEach(k => { if (k.group === 'Cartes' && !k.animParams?.some?.(x => x.key === 'mapTrT')) k.animParams = [...(Array.isArray(k.animParams) ? k.animParams : []), {key: 'mapTrT', label: 'Les petits carrés avancent', min: 0, max: 1, step: .01, default: 1, when: s => s?.o?.mapTrPas === true}]; });
        if (DR.prepare?.__fdc) return; const avant = typeof DR.prepare === 'function' ? DR.prepare : null;
        DR.prepare = (s, kind, W) => { const p = avant ? avant(s, kind, W) : null, k = p?.kind || kind, s2 = p?.spec || s; if (kind?.group !== 'Cartes' || !habille(s2.o)) return p; return {spec: s2, kind: {...k, render(spec, w, fs) { return dessine(k.render, k, spec, w, fs); }}}; };
        DR.prepare.__fdc = true;
    }
    accroche(false); const tout = () => accroche(true); if (typeof document !== 'undefined' && document.readyState !== 'complete') { document.addEventListener?.('DOMContentLoaded', tout); root.addEventListener?.('load', tout); } else if (typeof setTimeout === 'function') setTimeout(tout, 0);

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
    /** les autres fonds de l'onglet Carte, rangés comme lui (le fond choisi reste dans le menu même s'il n'y est plus) */
    function moreGroups(b) {
        const cats = appTileCats(), opt = (v, l) => `<option value="${esc(v)}"${b.mode === v ? ' selected' : ''}>${esc(l)}</option>`;
        let html = cats.map(c => `<optgroup label="${esc(i18n(c.label))}">${c.items.map(([k, l]) => opt(`tile:${k}`, i18n(l))).join('')}</optgroup>`).join('');
        const all = new Set([...TILE_KEYS.map(([k]) => `tile:${k}`), ...cats.flatMap(c => c.items.map(([k]) => `tile:${k}`))]);
        if (b.tile && !all.has(b.mode)) html += `<optgroup label="${esc(i18n('Choisi avant'))}">${opt(b.mode, b.tile)}</optgroup>`;
        return html;
    }
    /** 🧭 le même choix en menu groupé (Carte de voyage : « Fond de carte » dans les réglages simples) : [[groupe, [[valeur, nom]]]] ; label(o) : le nom du fond choisi */
    function menu(o = {}) {
        try { osmState(); } catch (_) {}
        const b = read(o), cats = appTileCats(), out = [[i18n('Simple'), SIMPLE.map(([v, l]) => [v, i18n(l)])], [i18n('Vus d’en haut, sans Internet'), HAUT.map(([v, l]) => [v, i18n(l)])], [i18n('Fonds de carte de l’app'), tileChoices()], ...cats.map(c => [i18n(c.label), c.items.map(([k, l]) => [`tile:${k}`, i18n(l)])])];
        if (b.tile && !out.some(g => g[1].some(([v]) => v === b.mode))) out.push([i18n('Choisi avant'), [[b.mode, b.tile]]]);
        return out.filter(g => g[1].length);
    }
    const label = o => { const m = read(o || {}).mode; for (const [, items] of menu(o)) { const it = items.find(([v]) => v === m); if (it) return it[1]; } return ''; };
    function html(s) {
        osmState();
        const b = read(s.o || {}), ro = kiosk() ? ' disabled' : '';
        const opt = ([v, l]) => `<option value="${esc(v)}"${b.mode === v ? ' selected' : ''}>${esc(l)}</option>`;
        // les effets : des pastilles qui passent à la ligne (8 effets : trop pour une seule barre sur un téléphone)
        const seg = `<span class="h-fdc-chips" role="group" aria-label="${esc(i18n('Filtre du fond'))}">${FILTERS.map(([k, l]) => `<button type="button" class="button small${b.filter === k ? '' : ' secondary'}" data-fdc-filter="${k}" aria-pressed="${b.filter === k}"${ro}>${esc(i18n(l))}</button>`).join('')}</span>`;
        const two = b.mode === 'gradient';
        return `<div class="h-fdc" data-fdc>
            <label class="h-dgp-row"><span>${esc(i18n('Fond'))}</span><select data-fdc-mode${ro}><optgroup label="${esc(i18n('Simple'))}">${SIMPLE.map(([v, l]) => opt([v, i18n(l)])).join('')}</optgroup><optgroup label="${esc(i18n('Vus d’en haut, sans Internet'))}">${HAUT.map(([v, l]) => opt([v, i18n(l)])).join('')}</optgroup><optgroup label="${esc(i18n('Fonds de carte de l’app'))}">${tileChoices().map(opt).join('')}</optgroup>${moreGroups(b)}</select></label>
            ${b.mode === 'color' || two ? `<label class="h-dgp-row"><span>${esc(i18n(two ? 'Couleur du haut' : 'Couleur du fond'))}</span><input type="color" data-fdc-color value="${esc(b.color)}"${ro}></label>` : ''}
            ${two ? `<label class="h-dgp-row"><span>${esc(i18n('Couleur du bas'))}</span><input type="color" data-fdc-color2 value="${esc(b.color2)}"${ro}></label>` : ''}
            <label class="h-dgp-row"><span>${esc(i18n(b.mode === 'graticule' ? 'Méridiens et parallèles' : 'Quadrillage par-dessus'))}</span><select data-fdc-grid${ro}>${GRIDS.filter(([k]) => b.mode !== 'graticule' || k).map(([k, l]) => `<option value="${k}"${String(b.grid || (b.mode === 'graticule' ? 10 : '')) === k ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            <label class="h-dgp-row"><span>${esc(i18n('Opacité du fond'))}</span><span class="h-fdc-op"><input type="range" min="5" max="100" step="5" data-fdc-opacity value="${Math.round(b.opacity * 100)}"${ro}><output>${Math.round(b.opacity * 100)} %</output></span></label>
            <span class="h-dgp-row"><span>${esc(i18n('Filtre du fond'))}</span>${seg}</span>
            ${b.tile ? `<p class="ui-hint">${esc(i18n('Les tuiles sont celles de l’onglet Carte ; sans Internet, le fond hors ligne de l’app les remplace. À l’export (PNG, SVG, PDF), elles sont mises dans l’image.'))}</p>` : ''}
            ${htmlHabit(s, b, ro)}
            ${(active(s.o || {}) || habille(s.o || {})) && !ro ? `<p><button type="button" class="link-button" data-fdc-reset>${esc(i18n('↺ Fond comme au départ'))}</button></p>` : ''}
        </div>`;
    }
    const ouverts = new Set();
    /** 🌙 les lumières · ✂ la découpe · ✨ les traits */
    function htmlHabit(s, b, ro) {
        const o = s.o || {}, h = habit(o), sel = (k, l, L, now) => `<label class="h-dgp-row"><span>${esc(i18n(l))}</span><select data-fdc-hab="${k}"${ro}>${L.map(([v, t]) => `<option value="${esc(v)}"${String(now ?? '') === v ? ' selected' : ''}>${esc(i18n(t))}</option>`).join('')}</select></label>`;
        const plage = (k, l, a, z, st, now, dit) => `<label class="h-dgp-row"><span>${esc(i18n(l))}</span><span class="h-fdc-op"><input type="range" min="${a}" max="${z}" step="${st}" value="${now}" data-fdc-hab="${k}"${ro}><output>${esc(dit(now))}</output></span></label>`, oui = (k, l, now) => `<label class="h-dgp-row"><span>${esc(i18n(l))}</span><input type="checkbox" data-fdc-hab="${k}"${now ? ' checked' : ''}${ro}></label>`;
        const fois = v => `× ${String(v).replace('.', ',')}`, part = (k, t, corps, on) => `<details class="h-vh-part" data-fdc-part="${k}"${ouverts.has(k) || on ? ' open' : ''}><summary>${esc(i18n(t))}</summary>${corps}</details>`; let noms = []; try { noms = AVEC_NOM.includes(h.coupe) ? ext.diagramHautA?.noms?.({t: h.coupe, an: num(o.mapCutAn) ?? 1600}) || [] : []; } catch (_) { noms = []; }
        const an = AVEC_AN[h.coupe], id = 'fdc-noms-' + h.coupe;
        return (b.mode === 'lumieres' || b.mode === 'photonuit' ? (b.mode === 'lumieres' ? sel('mapBgLum', 'Ses lumières', [['', 'Jaunes, comme des lampes'], ['glace', 'Blanches : très net imprimé'], ['braise', 'Orange, comme des braises']], o.mapBgLum) + plage('mapBgTrame', 'Taille des carrés', .6, 2.4, .1, clamp(num(o.mapBgTrame) ?? 1, .6, 2.4), fois) : '') + plage('mapBgForce', 'Force des lumières', .3, 3, .1, clamp(num(o.mapBgForce) ?? 1, .3, 3), fois) : '')
            + (SANS.has(s.kind) ? `<p class="ui-hint">${esc(i18n('Cette carte a son propre fond : la nuit et la découpe ne changent rien ici.'))}</p>` : '')
            + part('coupe', '✂ Découper à la forme de…', sel('mapCut', 'La forme', DECOUPES, h.coupe)
                + (AVEC_NOM.includes(h.coupe) ? `<label class="h-dgp-row"><span>${esc(i18n('Son nom'))}</span><input type="text" maxlength="80" data-fdc-hab="mapCutNom" value="${esc(o.mapCutNom || '')}"${noms.length ? ` list="${id}"` : ''}${ro}></label>${noms.length ? `<datalist id="${id}">${noms.slice(0, 700).map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>` : ''}` : '')
                + (an ? `<label class="h-dgp-row"><span>${esc(i18n('Année'))}</span><input type="number" inputmode="numeric" min="${an[0]}" max="${an[1]}" data-fdc-hab="mapCutAn" value="${esc(num(o.mapCutAn) ?? an[2])}"${ro}></label>` : '')
                + (h.coupe ? sel('mapCutS', 'La découpe', RESTE, h.reste) + sel('mapCutO', 'Ce qui dépasse', DEPASSE, h.depasse) + oui('mapCutOmbre', 'L’ombre bleue', o.mapCutOmbre !== false) + (o.frame ? `<p class="ui-hint">${esc(i18n('La carte garde le cadrage que tu as choisi.'))}</p>` : oui('mapCutZ', 'La carte se cadre sur la forme', o.mapCutZ !== false)) : `<p class="ui-hint">${esc(i18n('✓ une carte qui a la forme de ton pays, de ta commune ou de ta famille · ✗ ce qui est dehors n’est plus montré'))}</p>`), !!h.coupe)
            + part('traits', '✨ Les traits et les flèches', sel('mapTr', 'Leur bord', LISERES, o.mapTr) + plage('mapTrW', 'Leur épaisseur', .4, 4, .1, clamp(num(o.mapTrW) ?? 1, .4, 4), fois) + oui('mapTrPas', 'Des petits carrés qui avancent dessus', o.mapTrPas === true) + (o.mapTrPas === true ? plage('mapTrT', 'Où ils en sont', 0, 1, .02, clamp(num(o.mapTrT) ?? 0, 0, 1), v => `${Math.round(v * 100)} %`) + `<p class="ui-hint">${esc(i18n('Dans un film, ils avancent tout seuls : ajoute ce diagramme au Studio d’animation, puis choisis « Les petits carrés avancent ».'))}</p>` : ''), h.traits);
    }
    const HAB = {mapBgLum: '', mapBgTrame: 1, mapBgForce: 1, mapCut: '', mapCutNom: '', mapCutAn: null, mapCutS: '', mapCutO: '', mapCutOmbre: true, mapCutZ: true, mapTr: '', mapTrW: 1, mapTrPas: false, mapTrT: 0}; // leur valeur de départ : elle n'est pas gardée
    const KEYS = ['mapBg', 'mapBgColor', 'mapBgColor2', 'mapBgOpacity', 'mapBgFilter', 'mapBgGrid', ...Object.keys(HAB)];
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
            const kh = t.dataset?.fdcHab; if (kh && kh in HAB) return edit(o => { const v = t.type === 'checkbox' ? t.checked : t.type === 'range' || t.type === 'number' ? num(t.value) : String(t.value).slice(0, 80); if (v === HAB[kh]) delete o[kh]; else o[kh] = v; if (kh === 'mapCut') { delete o.mapCutNom; delete o.mapCutAn; } }, kh === 'mapCut' ? i18n(t.value ? 'Carte découpée' : 'Carte entière') : '');
            if (t.matches('[data-fdc-mode]')) return edit(o => { o.mapBg = t.value; }, i18n('Fond de carte changé'));
            if (t.matches('[data-fdc-color]')) return edit(o => { if (hexOk(t.value)) o.mapBgColor = t.value; });
            if (t.matches('[data-fdc-color2]')) return edit(o => { if (hexOk(t.value)) o.mapBgColor2 = t.value; });
            if (t.matches('[data-fdc-grid]')) return edit(o => { o.mapBgGrid = t.value; });
            if (t.matches('[data-fdc-opacity]')) return edit(o => { o.mapBgOpacity = Number(t.value) >= 100 ? '' : Number(t.value); });
        }, sig);
        el.addEventListener('toggle', e => { const d = e.target.closest?.('[data-fdc-part]'); if (d) ouverts[d.open ? 'add' : 'delete'](d.dataset.fdcPart); }, {...sig, capture: true});
        el.addEventListener('input', e => { const t = e.target; if (t.matches?.('input[type="range"][data-fdc-hab]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = t.dataset.fdcHab === 'mapTrT' ? `${Math.round(Number(t.value) * 100)} %` : `× ${String(t.value).replace('.', ',')}`; } if (t.matches?.('[data-fdc-opacity]')) { const out = t.parentElement?.querySelector('output'); if (out) out.textContent = `${t.value} %`; } }, sig);
        el.addEventListener('click', e => {
            const f = e.target.closest?.('[data-fdc-filter]'); if (f && el.contains(f)) return edit(o => { o.mapBgFilter = f.dataset.fdcFilter; });
            if (e.target.closest?.('[data-fdc-reset]')) return edit(o => { KEYS.forEach(k => delete o[k]); }, i18n('Fond de carte remis comme au départ'));
        }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'fond-carte', title: `🗺 ${i18n('Fond de carte')}`, when: isMap,
        hint: i18n('Le fond sous la carte : aucun, une couleur, un dégradé, vieux papier, nuit, mer et terres, frontières ou méridiens seuls, ou n’importe quel fond de carte de l’onglet Carte (relief, satellite, cartes anciennes, OpenStreetMap…) ; un effet (noir et blanc, sépia, pâli…) et un quadrillage. La nuit d’aujourd’hui, le satellite et le relief se lisent sans Internet. ✂ la carte peut prendre la forme d’un pays, d’une région, d’une commune ou du pays de ta famille. Gardé avec ce diagramme, et dans ses exports.'),
        html, bind,
    });
    ext.diagramFondCarte = {read, active, under, chrome, prefetch, tilesFor, isMap, TILE_KEYS, cache, menu, label, habit, habille, accroche, DECOUPES, HAUT, _boundsOf: boundsOf};
})();
