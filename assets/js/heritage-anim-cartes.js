/* LCNDA — 🎞 Trois cartes animées, en scènes du Studio d'animation (maquette approuvée : docs/design/animations-cartes.html) :
 *   🌠 glowtrails — « Traînées lumineuses » : chaque déplacement de la famille (naissance → résidences → décès, ou lieu de naissance d'un
 *                   parent → celui de l'enfant) devient une comète courbe qui file et s'efface ; lumière additive (les couloirs fréquentés
 *                   brillent plus) ; un cadran rond fait défiler les années (par décennie), ou les mois (une trace GPS, une tournée) ;
 *   🏡 settlemap  — « La famille s'installe » : année après année, chaque foyer apparaît là où il vit (famille avec enfants, couple, personne
 *                   seule), relié par un trait courbe au lieu de naissance d'un des parents ; le trait s'efface en quelques années ;
 *   📊 map2bar    — « De la carte à la barre » : les points de la carte s'envolent, une catégorie après l'autre, dans une barre empilée ;
 *                   la légende se complète avec les pourcentages (8 catégories au plus, le reste dans « Autre »).
 * Contrat (heritage-anim-render.js, ext.animSceneTypes) : prepare(scene, st, W, H) lit les données d'après la RECETTE de la scène (source,
 * qui, filtres — jamais des points figés : relue à chaque ouverture du Studio et par « ↻ Refaire avec les données », les réglages gardés),
 * draw() dessine la carte à l'instant p (image par image : aperçu, MP4 / WebM / GIF, Montage vidéo passent par le même chemin), over() pose
 * les éléments réglables (titre, cadran, compteur, légende, barre : ✎ police, taille, graisse, couleur, place ; ◆ animables) ; animParams :
 * les réglages qui bougent (lueur, longueur des traînées, épaisseur, taille des points, hauteur de la barre).
 * Données : api.php?action=anim_cartes (lib/anim_cartes.php) — jamais un vivant ni une fiche confidentielle, aucun nom de personne ; une trace
 * GPS ou une tournée : un diagramme enregistré (🥾 Parcours GPS, 🚗 Tournée), relu par son numéro. Fonds : le contour des pays livré avec
 * l'app (ext.diagramCartes), une couleur unie, ou les fonds de tuiles de l'app (ceux des migrations). Rien d'autre ne part sur Internet.
 * Au plus ~3 000 traînées ou points dessinés (le message le dit). API : LCNDA_EXT.animCartes ; essai : tests/test-anim-cartes.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (k, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? ''));
    const A = () => root.LCNDA_APP;
    const RN = () => ext.animRender;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const lerp = (a, b, k) => a + (b - a) * k;
    const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));
    const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
    const okLL = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
    const CAP = 3000, CAP_MAX = 3000, MAXCAT = 8;
    const KM = (a, b) => { const r = Math.PI / 180, d1 = (b[1] - a[1]) * r, d2 = (b[0] - a[0]) * r, x = Math.sin(d1 / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(d2 / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); };
    const hash = (n, s = 0) => { const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
    const fmtN = n => { try { return Number(n).toLocaleString(root.document?.documentElement?.lang || 'fr'); } catch (_) { return String(n); } };
    const PAL = ['#6dd07a', '#e8e2d6', '#f0a830', '#c9a0f0', '#5aa2ee', '#ef6f6c', '#4fd1c5', '#d4a800'];

    /* ═════ les allures toutes prêtes (mode simple : une ligne ✓ · ✗ chacune) ═════ */
    const LOOKS = {
        dark: {label: 'Sombre lumineux', pro: '✓ les traits brillent, très lisible en vidéo · ✗ moins bien à l’impression', bg: '#0b0d12', land: '#1c2230', coast: '#5c6270', ink: '#ffffff', mute: '#aab0bb', blend: 'lighter'},
        light: {label: 'Clair sobre', pro: '✓ se lit sur un écran clair et à l’impression · ✗ la lueur se voit moins', bg: '#f4f4f2', land: '#dedcd4', coast: '#8a8f99', ink: '#141414', mute: '#555555', blend: 'source-over'},
        old: {label: 'Ancien', pro: '✓ l’allure d’une vieille carte · ✗ des couleurs moins vives', bg: '#efe3c6', land: '#e2d0a4', coast: '#8b6b3a', ink: '#3b2a14', mute: '#6b5532', blend: 'multiply'},
    };
    const lookOf = s => LOOKS[s.look] || LOOKS.dark;
    const colOr = (v, d) => (isHex(v) ? v : d);
    const lum = h => { const n = parseInt(String(h).slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) / 255; };
    /** une couleur de départ lisible sur le fond de l'allure : sur un fond clair, les couleurs très claires sont foncées */
    const fitCol = (c, s) => { if (!isHex(c) || (s.look || 'dark') === 'dark' || lum(colOr(s.bg, lookOf(s).bg)) < .5 || lum(c) < .62) return c; const n = parseInt(c.slice(1), 16), k = .55; return '#' + [16, 8, 0].map(b => Math.round(((n >> b) & 255) * k).toString(16).padStart(2, '0')).join(''); };

    /* ═════ les recettes (ce que la scène garde : jamais les points eux-mêmes) ═════ */
    const RECIPE_KEYS = ['src', 'mode', 'by', 'pop', 'root', 'surname', 'dgId', 'rows'];
    const recipeOf = s => { const r = {type: s.type}; RECIPE_KEYS.forEach(k => { if (s[k] !== undefined && s[k] !== '' && s[k] !== null) r[k] = s[k]; }); return r; };
    const dataCache = new Map();
    function refresh() { dataCache.clear(); RN()?.clearCache?.(false); }

    /* ═════ les exemples (familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE ; communes réelles) ═════ */
    const CITIES = [['Tulle', 45.267, 1.77], ['Limoges', 45.833, 1.262], ['Brive', 45.159, 1.533], ['Ussel', 45.548, 2.31], ['Meymac', 45.536, 2.146], ['Paris', 48.857, 2.352], ['Lyon', 45.764, 4.836], ['Bordeaux', 44.838, -.579],
        ['Clermont-Ferrand', 45.778, 3.087], ['Marseille', 43.296, 5.37], ['Aurillac', 44.926, 2.44], ['Uzerche', 45.425, 1.564]];
    const rnd0 = seed => { let a = seed; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
    function sampleData(type) {
        const rnd = rnd0(type === 'glowtrails' ? 3 : type === 'settlemap' ? 7 : 11), g = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return u / 6 - .5; };
        const places = {}; CITIES.forEach(([n, lat, lon], i) => { places[i + 1] = [n, lat, lon]; });
        const near = () => 1 + [0, 1, 2, 3, 4, 10, 11][Math.floor(rnd() * 7)];
        if (type === 'glowtrails') {
            const rows = []; for (let i = 0; i < 260; i++) { const y = Math.round(1750 + rnd() * 150), d = rnd(), to = d < .45 ? 6 : d < .65 ? 7 : d < .8 ? 8 : d < .9 ? 9 : near(); rows.push([near(), to, y, rnd() < .5 ? 'l' : 'g']); }
            return {rows: rows.filter(r => r[0] !== r[1]).sort((a, b) => a[2] - b[2]), places, total: rows.length, sample: true};
        }
        if (type === 'settlemap') {
            const rows = []; for (let i = 0; i < 200; i++) { const y = Math.round(1780 + Math.pow(rnd(), .6) * 120), late = y > 1840, home = late && rnd() < .5 ? [6, 7, 8, 9][Math.floor(rnd() * 4)] : near(); const t = rnd(); rows.push([y, home, t < .6 ? 'k' : t < .85 ? 'c' : 's', near(), rnd() < .7 ? near() : null, t < .6 ? 1 + Math.floor(rnd() * 6) : 0]); }
            return {rows: rows.sort((a, b) => a[0] - b[0]), places, total: rows.length, sample: true};
        }
        const cats = [['agri', 'Agriculture et forêt', '#6dd07a', .42], ['arti', 'Artisanat', '#e8e2d6', .22], ['comm', 'Commerce', '#f0a830', .14], ['serv', 'Services, domestiques', '#c9a0f0', .09], ['tran', 'Transports et mer', '#5aa2ee', .05], ['inconnu', 'Métier du père inconnu', '#7a726a', .08]];
        const rows = []; cats.forEach(([k, , , p]) => { for (let i = 0; i < Math.round(p * 500); i++) rows.push([near(), Math.round(1760 + rnd() * 140), k]); });
        return {rows, places, cats: cats.map(([k, l, c]) => [k, l, c]), total: rows.length, sample: true, by: 'occ'};
    }

    /* ═════ lire les données d'une recette ═════ */
    const rowsOf = (spec, key = 'rows') => (Array.isArray(spec?.[key]) ? spec[key] : []).filter(r => r && typeof r === 'object').slice(0, 40000);
    /** un diagramme enregistré → des données : 🥾 Parcours GPS (temps → mois), 🚗 tournée (étapes), ou l'un des trois diagrammes d'ici */
    async function fromDiagram(type, dgId) {
        const I = ext.diagramsInternals; if (!I?.get) throw new Error(T('Les diagrammes ne sont pas chargés.'));
        const d = await I.get(Number(dgId)); if (!d) throw new Error(T('Ce diagramme n’existe plus.'));
        const spec = I.specOf ? I.specOf(d) : {...(d.spec || {}), kind: d.kind};
        return fromSpec(type, spec);
    }
    /** les lignes d'un diagramme (ses propres sortes, une trace GPS, une tournée) → les données de la scène */
    function fromSpec(type, spec) {
        const places = {}, id = (n, lat, lon) => { const k = `${Math.round(lat * 1e4)}|${Math.round(lon * 1e4)}`; if (!places[k]) places[k] = [String(n || ''), lat, lon]; return k; };
        const kind = spec?.kind || '';
        if (kind === 'gpstrack') {
            const G9 = ext.diagramCartesPlus9?.G9; const tracks = rowsOf(spec, 'tracks').map((r, i) => (G9?.unpack ? G9.unpack(r, i) : null)).filter(Boolean);
            const rows = []; let timed = true;
            tracks.forEach(t => t.segs.forEach(seg => { const k = Math.max(1, Math.ceil(seg.length / 1500)); for (let i = k; i < seg.length; i += k) { const a = seg[i - k], b = seg[i]; if (b[3] === null) timed = false; rows.push([id('', a[1], a[0]), id('', b[1], b[0]), b[3], 'one']); } }));
            if (timed && rows.length) rows.forEach(r => { const dt = new Date(r[2]); r[2] = dt.getUTCFullYear() * 12 + dt.getUTCMonth() + (dt.getUTCDate() - 1) / 31; });
            else rows.forEach((r, i) => { r[2] = i; });
            return {rows, places, total: rows.length, unit: timed ? 'month' : 'step'};
        }
        if (kind === 'tourplay' || kind === 'tour') {
            const st = rowsOf(spec).map(r => [num(r.lat), num(r.lon), r.name || r.place || '']).filter(([la, lo]) => okLL(la, lo));
            const rows = []; for (let i = 1; i < st.length; i++) rows.push([id(st[i - 1][2], st[i - 1][0], st[i - 1][1]), id(st[i][2], st[i][0], st[i][1]), i, 'one']);
            return {rows, places, total: rows.length, unit: 'step'};
        }
        if (type === 'glowtrails') {
            const rows = rowsOf(spec).map(r => [num(r.alat), num(r.alon), num(r.blat), num(r.blon), num(r.year), r]).filter(x => okLL(x[0], x[1]) && okLL(x[2], x[3]) && Number.isFinite(x[4]))
                .map(([la, lo, lb, ob, y, r]) => [id(r.a, la, lo), id(r.b, lb, ob), y, r.kind === 'g' ? 'g' : 'l']);
            return {rows: rows.sort((a, b) => a[2] - b[2]), places, total: rows.length};
        }
        if (type === 'settlemap') {
            const rows = rowsOf(spec).map(r => { const la = num(r.lat), lo = num(r.lon), y = num(r.year); if (!okLL(la, lo) || !Number.isFinite(y)) return null;
                const pa = okLL(num(r.plat), num(r.plon)) ? id(r.parent, num(r.plat), num(r.plon)) : null; return [y, id(r.place, la, lo), ['k', 'c', 's'].includes(r.type) ? r.type : 'k', pa, null, Number(r.kids) || 0]; }).filter(Boolean);
            return {rows: rows.sort((a, b) => a[0] - b[0]), places, total: rows.length};
        }
        const catMap = new Map(); rowsOf(spec).forEach(r => { const c = String(r.cat || '').trim(); if (c && !catMap.has(c)) catMap.set(c, [c, c, isHex(r.color) ? r.color : '']); });
        const rows = rowsOf(spec).map(r => { const la = num(r.lat), lo = num(r.lon); const c = String(r.cat || '').trim(); return okLL(la, lo) && c ? [id(r.place, la, lo), num(r.year), c] : null; }).filter(Boolean);
        return {rows, places, cats: [...catMap.values()], total: rows.length, by: 'rows'};
    }
    /** les données d'une scène, d'après sa recette (gardées tant que la recette ne change pas ; « ↻ Refaire » les relit) */
    function dataOf(s) {
        const r = recipeOf(s), key = JSON.stringify(r);
        if (!dataCache.has(key)) {
            const what = s.type === 'glowtrails' ? 'moves' : s.type === 'settlemap' ? 'homes' : 'bar';
            const pr = (async () => {
                if (s.src === 'sample' || (!A()?.api && s.src !== 'rows')) return sampleData(s.type);
                if (s.src === 'rows') return fromSpec(s.type, {kind: s.type, rows: Array.isArray(s.rows) ? s.rows : []});
                if ((s.src === 'gps' || s.src === 'tour' || s.src === 'diagram') && Number(s.dgId) > 0) return fromDiagram(s.type, s.dgId);
                if (s.src === 'gps' || s.src === 'tour' || s.src === 'diagram') return {rows: [], places: {}, total: 0, need: T('Choisis un diagramme enregistré (🥾 Parcours GPS ou 🚗 Tournée).')};
                const q = {what, pop: s.pop || 'all'}; if (Number(s.root) > 0) q.root = Number(s.root); if (s.surname) q.surname = String(s.surname).slice(0, 60);
                if (what === 'moves') q.mode = s.mode || 'both'; if (what === 'bar') q.by = s.by || 'occ';
                const d = await A().api('anim_cartes', q); if (d?.error) throw new Error(d.error);
                return d;
            })().catch(e => ({rows: [], places: {}, total: 0, error: e.message || String(e)}));
            dataCache.set(key, pr); if (dataCache.size > 30) dataCache.delete(dataCache.keys().next().value);
        }
        return dataCache.get(key);
    }

    /* ═════ les calculs (purs, aussi pour les essais) ═════ */
    const LL = (P, id) => { const p = P?.[id] ?? P?.[String(id)]; return p && okLL(Number(p[1]), Number(p[2])) ? [Number(p[2]), Number(p[1]), String(p[0] || '')] : null; };
    /** une liste bornée à cap, régulièrement prise sur toute la liste (l'allure d'ensemble gardée) */
    function capList(list, cap) { const n = list.length; if (n <= cap) return list; const out = []; for (let i = 0; i < cap; i++) out.push(list[Math.floor(i * n / cap)]); return out; }
    /** 🌠 les traînées : [{a, b, y, k, bend, an, bn}] (bornées), et le compte */
    function trailsOf(d, cap = CAP) {
        const all = (d?.rows || []).map((r, i) => { const a = LL(d.places, r[0]), b = LL(d.places, r[1]); return a && b && Number.isFinite(Number(r[2])) ? {a: [a[0], a[1]], b: [b[0], b[1]], an: a[2], bn: b[2], y: Number(r[2]), k: r[3] || 'one', bend: (hash(i + 1) - .5) * .7} : null; }).filter(Boolean);
        all.sort((x, y) => x.y - y.y);
        const c = clamp(Math.round(num(cap) || CAP), 50, CAP_MAX), list = capList(all, c);
        return {list, n: all.length, shown: list.length, capped: all.length > list.length};
    }
    /** 🏡 les foyers : [{y, at, type, link (lieu du parent choisi), km, kids}] */
    function homesOf(d, link = 'far') {
        const out = [];
        (d?.rows || []).forEach(r => {
            const at = LL(d.places, r[1]); if (!at || !Number.isFinite(Number(r[0]))) return;
            const pa = r[3] != null ? LL(d.places, r[3]) : null, pb = r[4] != null ? LL(d.places, r[4]) : null;
            const ka = pa ? KM(pa, at) : -1, kb = pb ? KM(pb, at) : -1;
            const pick = link === 'first' ? (pa || pb) : link === 'second' ? (pb || pa) : (ka >= kb ? pa : pb);
            out.push({y: Number(r[0]), at: [at[0], at[1]], name: at[2], type: ['k', 'c', 's'].includes(r[2]) ? r[2] : 'k', link: pick ? [pick[0], pick[1]] : null, km: pick ? KM(pick, at) : 0, kids: Number(r[5]) || 0});
        });
        return out.sort((a, b) => a.y - b.y);
    }
    /** le nombre de foyers installés jusqu'à l'année Y (comprise) */
    const homesAt = (homes, Y) => { let n = 0; for (const h of homes) { if (h.y <= Y + 1e-9) n++; else break; } return n; };
    /** des pourcentages entiers qui font 100 (plus forts restes) */
    function shares(counts) {
        const tot = counts.reduce((a, b) => a + b, 0); if (!tot) return counts.map(() => 0);
        const raw = counts.map(c => c * 100 / tot), base = raw.map(Math.floor); let left = 100 - base.reduce((a, b) => a + b, 0);
        raw.map((v, i) => [v - base[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { base[i]++; left--; } });
        return base;
    }
    /** 📊 les catégories : 8 au plus (les 7 plus fortes + « Autre »), dans l'ordre choisi ; parts et pourcentages */
    function catsOf(d, order = []) {
        const meta = new Map((d?.cats || []).map(([k, l, c]) => [String(k), {label: String(l || k), color: c}]));
        const cnt = new Map(); (d?.rows || []).forEach(r => { if (LL(d.places, r[0])) cnt.set(String(r[2]), (cnt.get(String(r[2])) || 0) + 1); });
        let keys = [...cnt.keys()].sort((a, b) => cnt.get(b) - cnt.get(a));
        const groupOf = new Map(keys.map(k => [k, k]));
        if (keys.length > MAXCAT) { const keep = keys.slice(0, MAXCAT - 1); keys.slice(MAXCAT - 1).forEach(k => groupOf.set(k, '__autre')); keys = [...keep, '__autre']; cnt.set('__autre', [...groupOf].filter(([, g]) => g === '__autre').reduce((a, [k]) => a + cnt.get(k), 0)); }
        const ord = (Array.isArray(order) ? order : []).map(String).filter(k => keys.includes(k));
        keys = [...ord, ...keys.filter(k => !ord.includes(k))];
        const pct = shares(keys.map(k => cnt.get(k)));
        const list = keys.map((k, i) => ({key: k, label: k === '__autre' ? T('Autre') : T(meta.get(k)?.label || k), color: k === '__autre' ? '#7a726a' : colOr(meta.get(k)?.color, PAL[i % PAL.length]), n: cnt.get(k), pct: pct[i]}));
        return {list, groupOf, total: list.reduce((a, c) => a + c.n, 0)};
    }

    /* ═════ la carte : cadrage (Mercator), fond ═════ */
    const mercN = (lon, lat) => { const s = Math.sin(clamp(lat, -85, 85) * Math.PI / 180); return [(lon + 180) / 360, .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
    /** le cadrage des points pts [[lon, lat]] dans le cadre rect : proj(lon, lat) → [x, y] en pixels de l'image */
    function viewOf(pts, rect, pad = .86) {
        const ms = pts.map(p => mercN(p[0], p[1])), xs = ms.map(m => m[0]).sort((a, b) => a - b), ys = ms.map(m => m[1]).sort((a, b) => a - b);
        const q = (a, f) => a[clamp(Math.floor(f * (a.length - 1)), 0, a.length - 1)];
        let x0 = xs.length ? q(xs, .01) : .49, x1 = xs.length ? q(xs, .99) : .51, y0 = ys.length ? q(ys, .01) : .3, y1 = ys.length ? q(ys, .99) : .32;
        const minSpan = .0035; if (x1 - x0 < minSpan) { const c = (x0 + x1) / 2; x0 = c - minSpan / 2; x1 = c + minSpan / 2; } if (y1 - y0 < minSpan) { const c = (y0 + y1) / 2; y0 = c - minSpan / 2; y1 = c + minSpan / 2; }
        const k = Math.min(rect.w * pad / (x1 - x0), rect.h * pad / (y1 - y0)), ox = rect.x + rect.w / 2 - (x0 + x1) / 2 * k, oy = rect.y + rect.h / 2 - (y0 + y1) / 2 * k;
        return {k, ox, oy, proj: (lon, lat) => { const m = mercN(lon, lat); return [ox + m[0] * k, oy + m[1] * k]; }};
    }
    /** le fond : contour des pays (et départements) de l'app en Path2D, ou les tuiles (fond des migrations) */
    async function fondOf(s, st, W, H) {
        const fond = s.fond || 'vector';
        if (fond === 'none') return;
        if (fond === 'vector' || fond === 'deps') {
            const GC = ext.diagramCartes; if (!GC?.load || typeof Path2D === 'undefined') return;
            const wait = (pr, ms) => Promise.race([pr, new Promise(r => setTimeout(() => r(null), ms))]);
            const ids = ['monde-110m', ...(fond === 'deps' ? ['fr-departements'] : [])], paths = [];
            for (const id of ids) {
                const geo = await wait(GC.load(id).catch(() => null), 12000); if (!geo?.zones) continue;
                const P2d = new Path2D();
                geo.zones.forEach(z => (z.polys || []).forEach(pp => pp.forEach(r => { if (!r || r.length < 6) return; for (let i = 0; i < r.length; i += 2) { const [x, y] = st.view.proj(r[i], r[i + 1]); if (i) P2d.lineTo(x, y); else P2d.moveTo(x, y); } P2d.closePath(); })));
                paths.push({id, path: P2d});
            }
            st.land = paths; return;
        }
        // un fond de tuiles de l'app (le même que les migrations) : un zoom entier, un peu plus fin que l'image
        const R = RN(); if (!R?.basemap || !R.merc) return;
        const z = clamp(Math.ceil(Math.log2(st.view.k / 256)), 1, 16), sc = 256 * 2 ** z / st.view.k;
        const BW = Math.min(4096, Math.round(W * sc)), BH = Math.min(4096, Math.round(H * sc));
        try { st.tiles = await R.basemap({bg: fond, z, left: -st.view.ox * sc, top0: -st.view.oy * sc, BW, BH, sea: colOr(s.bg, lookOf(s).bg), dim: clamp(num(s.dim) || 0, 0, .9), tone: s.tone || ''}); } catch (_) { st.tiles = null; }
    }
    /** la caméra (points ◆ du Studio) : la carte agrandie autour d'un point ; renvoie le zoom */
    function camOn(g, s, p, W, H) {
        const R = RN(); if (!R?.camAt) return 1;
        const c = R.camAt(s.cam || {mode: 'fit'}, p); if (!c || !(c.z > 1.0001) && Math.abs(c.x - .5) < 1e-6 && Math.abs(c.y - .5) < 1e-6) return 1;
        const [rx, ry, w] = R.camRect(c, W, H), z = W / w; g.scale(z, z); g.translate(-rx, -ry); return z;
    }
    function drawFond(g, s, st, W, H, z = 1) {
        const L = lookOf(s);
        g.fillStyle = colOr(s.bg, L.bg); g.fillRect(-W, -H, W * 3, H * 3);
        if (st.tiles) { g.drawImage(st.tiles, 0, 0, W, H); return; }
        (st.land || []).forEach(({id, path}) => {
            if (id === 'monde-110m') { g.fillStyle = colOr(s.land, L.land); g.fill(path, 'evenodd'); }
            g.strokeStyle = colOr(s.coast, L.coast); g.lineWidth = Math.max(.5, H / 900) / z * (id === 'monde-110m' ? 1 : .6); g.globalAlpha = id === 'monde-110m' ? 1 : .5; g.stroke(path); g.globalAlpha = 1;
        });
    }

    /* ═════ ✎ les éléments réglables (scene.els, même contrat que le Studio) ═════ */
    const TXT = ['hide', 'text', 'size', 'color', 'font', 'weight', 'pos', 'move', 'op'], LOOKP = ['hide', 'size', 'color', 'font', 'weight', 'pos', 'move', 'op'];
    const POS9 = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
    const elc = (s, k) => { const e = s?.els?.[k]; return e && typeof e === 'object' ? e : {}; };
    const elSize = c => clamp(Number(c.size) || 1, .2, 6), elOp = c => (c.op === undefined || c.op === null || c.op === '' || !Number.isFinite(Number(c.op)) ? 1 : clamp(Number(c.op), 0, 1));
    const elWeight = (c, w) => ([300, 400, 500, 600, 700, 800, 900].includes(Number(c.weight)) ? Number(c.weight) : w);
    const fontOf = (s, c, base) => { const F = RN()?.FONT; return (c.font && F?.[c.font]) || (s.fontKey && F?.[s.fontKey]) || base || 'system-ui, sans-serif'; };
    const placeBox = (pos, w, h, W, H, m) => [pos[1] === 'l' ? m : pos[1] === 'c' ? (W - w) / 2 : W - m - w, pos[0] === 't' ? m : pos[0] === 'm' ? (H - h) / 2 : H - m - h];
    /** un texte (une ou plusieurs lignes) : sa place de départ (x, y en haut, align), réglable par ✎ ; → son cadre */
    function textBox(g, s, key, lines, {x, y, size, weight = 700, color, align = 'left', italic = false, serif = false, font, W, H, upper = false}) {
        const c = elc(s, key); if (c.hide) return null;
        const sz = Math.max(4, size * elSize(c)), f = fontOf(s, c, serif ? 'Georgia, "Times New Roman", serif' : font), wt = elWeight(c, weight), it = italic ? 'italic ' : '';
        const L = (Array.isArray(lines) ? lines : [lines]).map(t => String(t ?? '')).map(t => (upper ? t.toUpperCase() : t)).filter(t => t !== '');
        if (!L.length) return null;
        g.font = `${it}${wt} ${sz}px ${f}`; const tw = Math.max(...L.map(t => g.measureText(t).width)), lh = sz * 1.18, bh = lh * L.length;
        let bx = align === 'right' ? x - tw : align === 'center' ? x - tw / 2 : x, by = y;
        if (POS9.includes(c.pos)) [bx, by] = placeBox(c.pos, tw, bh, W, H, W * .03);
        bx += clamp(Number(c.dx) || 0, -1, 1) * W; by += clamp(Number(c.dy) || 0, -1, 1) * H;
        const a0 = g.globalAlpha; g.globalAlpha = a0 * elOp(c); g.fillStyle = colOr(c.color, color); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        L.forEach((t, i) => g.fillText(t, bx, by + sz + i * lh)); g.globalAlpha = a0;
        return {x: bx, y: by, w: tw, h: bh};
    }
    const linesOf = t => String(t ?? '').split(/\n|\s*\/\/\s*/).map(x => x.trim()).filter(Boolean);
    /** les réglages qui bougent : la valeur des points ◆ à l'instant, sinon celle de la scène */
    function pv(s, key, p, local, def) {
        const R = RN(), P = R?.sceneParamsOf?.(s)?.find(x => x.key === key);
        if (P) { const v = R.paramValue(P, s.params?.[key], p, local); if (Number.isFinite(v)) return v; }
        const v0 = num(s[key]); return Number.isFinite(v0) ? v0 : def;
    }
    /** la période (titre à côté du cadran) : « 1750 Le Limousin ; 1800 Les départs » écrites, sinon vers où va la famille */
    const periodsOf = s => String(s.periods || '').split(/[;\n]/).map(x => { const m = x.trim().match(/^(-?\d{1,4})\s+(.+)$/); return m ? {y: Number(m[1]), text: m[2].trim()} : null; }).filter(Boolean).sort((a, b) => a.y - b.y);
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

    /* ═════════════════ 🌠 Traînées lumineuses ═════════════════ */
    const qPt = (t, x0, y0, mx, my, x1, y1) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1];
    const KIND_LABEL = {l: 'Une vie : naissance → résidences → décès', g: 'D’un parent à l’enfant', one: 'Le trajet'};
    const KIND_COL = {l: '#bfffaa', g: '#8fd3ff', one: '#ffd27a'};
    async function prepGlow(s, st, W, H, onStep) {
        onStep?.(T('Lecture des déplacements…'));
        const d = await dataOf(s); st.err = d.error || d.need || '';
        const T0 = trailsOf(d, s.cap); st.trails = T0.list; st.unit = d.unit || 'year'; st.total = T0.n;
        st.msg = st.err || (T0.capped ? T('{n} traînées montrées sur {t}, prises régulièrement sur toute la période (au-delà, l’image se brouille et l’export ralentit).', {n: fmtN(T0.shown), t: fmtN(T0.n)}) : T('{n} déplacements.', {n: fmtN(T0.n)}));
        if (d.sample) st.msg = T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.');
        const ys = st.trails.map(t => t.y); s._from = ys.length ? Math.floor(Math.min(...ys)) : 1800; s._to = ys.length ? Math.ceil(Math.max(...ys)) : 1900;
        if (st.unit === 'year' && s._to - s._from < 10) s._to = s._from + 10;
        st.view = viewOf(st.trails.flatMap(t => [t.a, t.b]), {x: 0, y: H * .04, w: W, h: H * .96});
        st.trails.forEach(t => { const [x0, y0] = st.view.proj(t.a[0], t.a[1]), [x1, y1] = st.view.proj(t.b[0], t.b[1]); t.xy = [x0, y0, (x0 + x1) / 2 + (y1 - y0) * t.bend, (y0 + y1) / 2 - (x1 - x0) * t.bend, x1, y1]; });
        // les lieux d'arrivée les plus fréquents (leur nom sur la carte)
        const cnt = new Map(); st.trails.forEach(t => { if (!t.bn) return; const k = t.bn; const x = cnt.get(k) || {n: 0, xy: [t.xy[4], t.xy[5]], ys: []}; x.n++; x.ys.push(t.y); cnt.set(k, x); });
        st.cities = [...cnt.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([n, x]) => ({n, xy: x.xy, y0: Math.min(...x.ys)}));
        const keys = [...new Set(st.trails.map(t => (s.colorBy === 'one' ? 'one' : t.k)))];
        st.keys = keys; st.colOf = k => colOr(s.colors?.[k], fitCol(s.colorBy === 'one' ? colOr(s.trailColor, KIND_COL.one) : KIND_COL[k] || KIND_COL.one, s)); st.keyLabel = k => T(KIND_LABEL[k] || k);
        await fondOf(s, st, W, H);
    }
    /** l'avancée d'une traînée à l'année Y : {head, tail, alpha} ou null (pas encore partie, ou effacée) */
    function trailAt(t, Y, fly, len) {
        const u = (Y - t.y) / fly; if (u < 0 || u > 1 + len + .6) return null;
        const head = Math.min(1, u), tail = clamp(u - len, 0, 1), alpha = u <= 1 ? 1 : clamp(1 - (u - 1) / (len + .6), 0, 1);
        return head > tail ? {head, tail, alpha} : null;
    }
    function drawGlow(g, s, st, p, Y, W, H, font, local) {
        const L = lookOf(s); g.save(); const z = camOn(g, s, p, W, H); drawFond(g, s, st, W, H, z);
        if (!st.trails?.length) { g.restore(); g.fillStyle = L.mute; g.font = `600 ${Math.round(H * .03)}px ${font}`; g.textAlign = 'center'; g.fillText(st.err || T('Aucun déplacement avec deux lieux connus.'), W / 2, H / 2); g.textAlign = 'left'; return []; }
        const span = Math.max(1e-6, (s._to ?? 1) - (s._from ?? 0)), fly = num(s.fly) > 0 ? num(s.fly) : Math.max(st.unit === 'month' ? .6 : 1, span / 12);
        const glow = clamp(pv(s, 'glow', p, local, .6), 0, 1), len = clamp(pv(s, 'trailLen', p, local, .45), .05, 1), wk = clamp(pv(s, 'width', p, local, 1), .2, 5), dk = clamp(pv(s, 'dot', p, local, 1), .2, 5);
        const lw = Math.max(.6, H / 700) * wk / z;
        g.globalCompositeOperation = s.blend === 'normal' ? 'source-over' : L.blend; g.lineCap = 'round';
        for (const t of st.trails) {
            const a = trailAt(t, Y, fly, len); if (!a) continue;
            const col = st.colOf(s.colorBy === 'one' ? 'one' : t.k), [x0, y0, mx, my, x1, y1] = t.xy, n = Math.max(3, Math.ceil((a.head - a.tail) * 24));
            g.beginPath(); for (let i = 0; i <= n; i++) { const [x, y] = qPt(a.tail + (a.head - a.tail) * i / n, x0, y0, mx, my, x1, y1); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
            if (glow > .01) { g.strokeStyle = col; g.globalAlpha = .12 * glow * a.alpha; g.lineWidth = lw * (2 + glow * 5); g.stroke(); }
            g.strokeStyle = col; g.globalAlpha = .55 * a.alpha; g.lineWidth = lw; g.stroke();
            if (a.head < 1 || a.alpha > .95) { const [hx, hy] = qPt(a.head, x0, y0, mx, my, x1, y1), r = lw * 1.6 * dk; g.globalAlpha = .95 * a.alpha; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(hx, hy, r, 0, Math.PI * 2); g.fill(); if (glow > .01) { g.globalAlpha = .25 * glow * a.alpha; g.fillStyle = col; g.beginPath(); g.arc(hx, hy, r * 3.2, 0, Math.PI * 2); g.fill(); } }
        }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        // les villes d'arrivée, quand la famille y est
        const pc = elc(s, 'places');
        if (s.places !== false && !pc.hide) {
            const sz = Math.round(H * .022 * elSize(pc)) / z, f = fontOf(s, pc, font); g.font = `${elWeight(pc, 600)} ${sz}px ${f}`; g.globalAlpha = elOp(pc);
            st.cities.forEach(c => { if (Y < c.y0) return; g.fillStyle = colOr(pc.color, L.ink); g.beginPath(); g.arc(c.xy[0], c.xy[1], Math.max(1.5, H / 360) / z, 0, Math.PI * 2); g.fill(); g.fillText(c.n, c.xy[0] + sz * .4, c.xy[1] - sz * .3); });
            g.globalAlpha = 1;
        }
        g.restore();
        return [];
    }
    /** l'étiquette du cadran : décennie, année, mois, étape */
    function dialLabel(s, st, Y) {
        if (st.unit === 'month') { const m = ((Math.floor(Y) % 12) + 12) % 12; return T(MONTHS[m]); }
        if (st.unit === 'step') return T('Étape {n}', {n: String(Math.max(1, Math.floor(Y)))});
        return String((s.dialStep || 'decade') === 'year' ? Math.floor(Y) : Math.floor(Y / 10) * 10);
    }
    async function overGlow({g, s, st, p, year: Y, W, H, font, fx}) {
        const L = lookOf(s), ink = colOr(s.ink, L.ink), mute = colOr(s.mute, L.mute);
        const dc = elc(s, 'dial'), r = H * .07 * elSize(dc);
        let cx = W * .03 + r * 1.25, cy = H * .045 + r * 1.25;
        if (POS9.includes(dc.pos)) { const [bx, by] = placeBox(dc.pos, r * 2.5, r * 2.5, W, H, W * .03); cx = bx + r * 1.25; cy = by + r * 1.25; }
        cx += clamp(Number(dc.dx) || 0, -1, 1) * W; cy += clamp(Number(dc.dy) || 0, -1, 1) * H;
        if (s.dial !== false && !dc.hide && Number.isFinite(Y)) await fx('dial', async gx => {
            const col = colOr(dc.color, ink), a0 = gx.globalAlpha; gx.globalAlpha = a0 * elOp(dc);
            const span = Math.max(1e-6, s._to - s._from), month = st.unit === 'month', frac = month ? (((Y % 12) + 12) % 12) / 12 : clamp((Y - s._from) / span, 0, 1);
            const ticks = month ? 12 : st.unit === 'step' ? 12 : clamp(Math.round(span / 10), 4, 30), style = s.dialStyle || 'ring';
            gx.strokeStyle = col; gx.lineWidth = Math.max(1, H / 600);
            if (style !== 'minimal') { gx.beginPath(); gx.arc(cx, cy, r * .85, 0, Math.PI * 2); gx.stroke(); }
            for (let k = 0; k < ticks; k++) { const a = k / ticks * Math.PI * 2 - Math.PI / 2, rr = style === 'ticks' ? r * .1 : r * .035; gx.fillStyle = mute; if (style === 'ticks') { gx.save(); gx.strokeStyle = mute; gx.beginPath(); gx.moveTo(cx + Math.cos(a) * r * .9, cy + Math.sin(a) * r * .9); gx.lineTo(cx + Math.cos(a) * (r * .9 + rr), cy + Math.sin(a) * (r * .9 + rr)); gx.stroke(); gx.restore(); } else gx.fillRect(cx + Math.cos(a) * r * 1.05 - rr, cy + Math.sin(a) * r * 1.05 - rr, rr * 2, rr * 2); }
            const a = frac * Math.PI * 2 - Math.PI / 2; gx.fillStyle = col; gx.beginPath(); gx.arc(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05, r * .1, 0, Math.PI * 2); gx.fill();
            if (style === 'ring') { gx.beginPath(); gx.arc(cx, cy, r * .85, -Math.PI / 2, a); gx.lineWidth = Math.max(2, H / 300); gx.stroke(); }
            const lab = dialLabel(s, st, Y), sz = r * (lab.length > 5 ? .34 : .44), f = fontOf(s, dc, font); gx.font = `${elWeight(dc, 800)} ${sz}px ${f}`; gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.fillText(lab, cx, cy); gx.textAlign = 'left'; gx.textBaseline = 'alphabetic';
            gx.globalAlpha = a0; return {x: cx - r * 1.25, y: cy - r * 1.25, w: r * 2.5, h: r * 2.5};
        });
        // la période (titre à côté du cadran) et le sous-titre
        const PR = periodsOf(s), cur = PR.filter(x => x.y <= Y).pop();
        let ptxt = cur ? cur.text : '';
        if (!ptxt && !PR.length && Number.isFinite(Y) && s.autoPeriod !== false) {
            if (st.unit === 'month') ptxt = T(MONTHS[((Math.floor(Y) % 12) + 12) % 12]);
            else { const win = Math.max(3, (s._to - s._from) / 8), c = new Map(); st.trails?.forEach(t => { if (t.y <= Y && t.y > Y - win && t.bn) c.set(t.bn, (c.get(t.bn) || 0) + 1); }); const best = [...c.entries()].sort((a, b) => b[1] - a[1])[0]; ptxt = best ? T('Vers {p}', {p: best[0]}) : ''; }
        }
        const tx = cx + r * 1.45, ty = cy - r * .62;
        if (ptxt) await fx('period', async gx => textBox(gx, s, 'period', ptxt, {x: tx, y: ty, size: H * .05, weight: 800, color: ink, font, W, H, upper: s.upper !== false}));
        if (s.subtitle) await fx('subtitle', async gx => textBox(gx, s, 'subtitle', linesOf(s.subtitle), {x: tx, y: ty + H * .062, size: H * .026, weight: 500, color: colOr(s.subColor, mute), font, W, H}));
        if (s.title && s.showTitle !== false) await fx('title', async gx => textBox(gx, s, 'title', linesOf(s.title), {x: W * .97, y: H * .04, size: H * .036, weight: 700, color: ink, align: 'right', italic: !!s.titleItalic, font, W, H}));
    }

    /* ═════════════════ 🏡 La famille s'installe ═════════════════ */
    const HOME_LABEL = {k: 'Familles avec enfants', c: 'Couples', s: 'Personnes seules'}, HOME_COL = {k: '#f0a830', c: '#78a6d8', s: '#e8e8e8'};
    async function prepHomes(s, st, W, H, onStep) {
        onStep?.(T('Lecture des foyers…'));
        const d = await dataOf(s); st.err = d.error || '';
        const all = homesOf(d, s.link || 'far'), cap = clamp(Math.round(num(s.cap) || CAP), 50, CAP_MAX);
        st.homes = capList(all, cap); st.total = all.length; st.allHomes = all;
        st.msg = st.err || (all.length > st.homes.length ? T('{n} foyers dessinés sur {t}, pris régulièrement dans le temps ; le compteur, lui, les compte tous.', {n: fmtN(st.homes.length), t: fmtN(all.length)}) : T('{n} foyers.', {n: fmtN(all.length)}));
        if (d.sample) st.msg = T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.');
        const ys = all.map(h => h.y); s._from = ys.length ? Math.floor(Math.min(...ys)) : 1780; s._to = ys.length ? Math.ceil(Math.max(...ys)) : 1900; if (s._to - s._from < 10) s._to = s._from + 10;
        st.view = viewOf(st.homes.flatMap(h => (h.link ? [h.at, h.link] : [h.at])), {x: 0, y: H * .06, w: W, h: H * .94});
        st.homes.forEach(h => { h.xy = st.view.proj(h.at[0], h.at[1]); h.lxy = h.link ? st.view.proj(h.link[0], h.link[1]) : null; });
        // « seulement les traits les plus longs » : le seuil (en km) des plus longs (part réglable)
        const kms = st.homes.filter(h => h.link).map(h => h.km).sort((a, b) => a - b);
        st.minKm = s.longOnly && kms.length ? kms[clamp(Math.floor(kms.length * (1 - clamp(num(s.longPct) || 25, 5, 100) / 100)), 0, kms.length - 1)] : 0;
        st.keys = ['k', 'c', 's']; st.colOf = k => colOr(s.colors?.[k], fitCol(HOME_COL[k], s)); st.keyLabel = k => T(HOME_LABEL[k]);
        await fondOf(s, st, W, H);
    }
    function drawHomes(g, s, st, p, Y, W, H, font, local) {
        const L = lookOf(s); g.save(); const z = camOn(g, s, p, W, H); drawFond(g, s, st, W, H, z);
        if (!st.homes?.length) { g.restore(); g.fillStyle = L.mute; g.font = `600 ${Math.round(H * .03)}px ${font}`; g.textAlign = 'center'; g.fillText(st.err || T('Aucun foyer avec un lieu connu.'), W / 2, H / 2); g.textAlign = 'left'; return []; }
        const life = clamp(pv(s, 'lineLife', p, local, 8), .5, 60), dk = clamp(pv(s, 'dot', p, local, 1), .2, 5), glow = clamp(pv(s, 'glow', p, local, .3), 0, 1), lw = Math.max(.6, H / 800) * clamp(num(s.lineWidth) || 1, .2, 5) / z;
        const lineCol = colOr(s.lineColor, L.ink), r0 = Math.max(1.5, H / 220) * dk / z;
        g.lineCap = 'round';
        for (const h of st.homes) {
            if (h.y > Y) break; const age = Y - h.y;
            if (h.lxy && age < life && h.km >= st.minKm && s.lines !== false) {
                const [px, py] = h.lxy, [x, y] = h.xy, a = (1 - age / life) * .85, bend = Math.min(H * .12, Math.hypot(x - px, y - py) * .35);
                g.globalAlpha = a; g.strokeStyle = lineCol; g.lineWidth = lw; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo((px + x) / 2, (py + y) / 2 - bend, x, y); g.stroke();
            }
            const grow = clamp(age / .8, 0, 1), r = (h.type === 's' ? r0 * .45 : h.type === 'c' ? r0 * .75 : r0 * (1 + Math.min(.6, h.kids * .08))) * (.3 + .7 * grow), col = st.colOf(h.type);
            if (glow > .01 && age < 3) { g.globalAlpha = .3 * glow * (1 - age / 3); g.fillStyle = col; g.beginPath(); g.arc(h.xy[0], h.xy[1], r * 3, 0, Math.PI * 2); g.fill(); }
            g.globalAlpha = .88; g.fillStyle = col; g.beginPath(); g.arc(h.xy[0], h.xy[1], r, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1; g.restore();
        return [];
    }
    async function overHomes({g, s, st, year: Y, W, H, font, fx}) {
        const L = lookOf(s), ink = colOr(s.ink, L.ink), mute = colOr(s.mute, L.mute);
        let below = H * .04;
        if (s.title && s.showTitle !== false) { const b = await fx('title', async gx => textBox(gx, s, 'title', linesOf(s.title), {x: W * .03, y: H * .03, size: H * .05, weight: 400, color: ink, italic: s.titleItalic !== false, serif: !elc(s, 'title').font && !s.fontKey, font, W, H})); if (b && !POS9.includes(elc(s, 'title').pos)) below = b.y + b.h + H * .01; }
        // la légende en mots colorés : « familles, couples et personnes seules »
        const lc = elc(s, 'mlegend');
        if (!lc.hide && s.legend !== false) await fx('mlegend', async gx => {
            const sz = H * .026 * elSize(lc), f = fontOf(s, lc, font), wt = elWeight(lc, 600); gx.font = `${wt} ${sz}px ${f}`;
            const parts = ['k', 'c', 's'].map(k => [T(HOME_LABEL[k]), st.colOf(k)]), w = Math.max(...parts.map(([t]) => gx.measureText(t).width)) + sz * 1.2, h = parts.length * sz * 1.3;
            let x = W * .03, y = below; if (POS9.includes(lc.pos)) [x, y] = placeBox(lc.pos, w, h, W, H, W * .03); x += clamp(Number(lc.dx) || 0, -1, 1) * W; y += clamp(Number(lc.dy) || 0, -1, 1) * H;
            const a0 = gx.globalAlpha; gx.globalAlpha = a0 * elOp(lc);
            parts.forEach(([t, c], i) => { gx.fillStyle = c; gx.beginPath(); gx.arc(x + sz * .35, y + sz * .65 + i * sz * 1.3, sz * .3, 0, Math.PI * 2); gx.fill(); gx.fillStyle = colOr(lc.color, c); gx.fillText(t, x + sz * 1.1, y + sz + i * sz * 1.3); });
            gx.globalAlpha = a0; return {x, y, w, h};
        });
        // le gros compteur : l'année, « n foyers », la note
        const n = homesAt(st.allHomes || [], Math.floor(Y)), cc = elc(s, 'count');
        if (!cc.hide && Number.isFinite(Y)) await fx('count', async gx => {
            const k = elSize(cc), f = fontOf(s, cc, font), big = H * .1 * k, col = colOr(cc.color, ink);
            const lines = [[String(Math.floor(Y)), `${elWeight(cc, 300)} ${big}px ${f}`, col, big], [T('{n} foyers', {n: fmtN(n)}), `700 ${big * .27}px ${f}`, col, big * .27]];
            if (s.note !== '' && s.lines !== false) lines.push([s.note || T('Traits : où un parent est né'), `400 ${big * .22}px ${f}`, mute, big * .22]);
            let w = 0; lines.forEach(([t, ff]) => { gx.font = ff; w = Math.max(w, gx.measureText(t).width); }); const h = lines.reduce((a, l) => a + l[3] * 1.25, 0);
            let x = W * .97 - w, y = H * .03; if (POS9.includes(cc.pos)) [x, y] = placeBox(cc.pos, w, h, W, H, W * .03); x += clamp(Number(cc.dx) || 0, -1, 1) * W; y += clamp(Number(cc.dy) || 0, -1, 1) * H;
            const a0 = gx.globalAlpha; gx.globalAlpha = a0 * elOp(cc); gx.textAlign = 'right'; let yy = y;
            lines.forEach(([t, ff, c, sz]) => { gx.font = ff; gx.fillStyle = c; yy += sz; gx.fillText(t, x + w, yy); yy += sz * .25; });
            gx.textAlign = 'left'; gx.globalAlpha = a0; return {x, y, w, h};
        });
    }

    /* ═════════════════ 📊 De la carte à la barre ═════════════════ */
    const BY_LABEL = {occ: 'Le métier du père', event: 'La sorte d’événement', side: 'Le côté (père ou mère)', surname: 'Le nom de famille', rows: 'Les catégories du tableau'};
    async function prepBar(s, st, W, H, onStep) {
        onStep?.(T('Lecture des points…'));
        const d = await dataOf(s); st.err = d.error || '';
        const C0 = catsOf(d, s.order); st.cats = C0.list; st.total = C0.total;
        const ys = (d.rows || []).map(r => Number(r[1])).filter(Number.isFinite); s._from = ys.length ? Math.floor(Math.min(...ys)) : 1800; s._to = ys.length ? Math.max(Math.ceil(Math.max(...ys)), s._from + 1) : 1900;
        const idx = new Map(st.cats.map((c, i) => [c.key, i])), pts = [];
        (d.rows || []).forEach((r, i) => { const at = LL(d.places, r[0]); if (!at) return; const g0 = C0.groupOf.get(String(r[2])) || String(r[2]); const k = idx.get(g0); if (k !== undefined) pts.push({at: [at[0], at[1]], k, d: hash(i + 7, 3)}); });
        // au plus ~3 000 points, pris dans chaque catégorie en proportion (les pourcentages, eux, comptent tout)
        const cap = clamp(Math.round(num(s.cap) || CAP), 50, CAP_MAX); st.pts = [];
        st.cats.forEach((c, k) => { const L = pts.filter(x => x.k === k); st.pts.push(...capList(L, Math.max(1, Math.round(cap * L.length / Math.max(1, pts.length))))); });
        st.msg = st.err || (pts.length > st.pts.length ? T('{n} points dessinés sur {t} ; les pourcentages comptent tout.', {n: fmtN(st.pts.length), t: fmtN(pts.length)}) : T('{n} points.', {n: fmtN(pts.length)}));
        if (d.sample) st.msg = T('Exemple : familles inventées MAZAUD, LACOMBE, DURAND, VALOMBRE.');
        st.view = viewOf(st.pts.map(x => x.at), {x: W * .06, y: H * .15, w: W * .88, h: H * .5}, .92);
        st.pts.forEach(x => { x.xy = st.view.proj(x.at[0], x.at[1]); });
        st.keys = st.cats.map(c => c.key); st.colOf = k => { const c = st.cats.find(x => x.key === k); return colOr(s.colors?.[k], fitCol(c?.color || '#888888', s)); }; st.keyLabel = k => st.cats.find(x => x.key === k)?.label || k;
        await fondOf(s, st, W, H);
    }
    /** le cadre de la barre et l'avancée de chaque catégorie à l'instant p */
    function barGeo(s, W, H, p, local, n) {
        const bh = H * .055 * clamp(pv(s, 'barH', p, local, 1), .3, 3), x = W * .07, w = W * .86, y = H * .7;
        const h0 = .08, h1 = clamp(num(s.hold) || .12, 0, .5), step = clamp((p - h0) / Math.max(.05, 1 - h0 - h1), 0, 1) * (n + .3);
        return {x, y, w, h: bh, prog: k => (p >= 1 - 1e-9 ? 1 : clamp(step - k, 0, 1))};
    }
    function drawBar(g, s, st, p, Y, W, H, font, local) {
        const L = lookOf(s); g.save(); const z = camOn(g, s, p, W, H); drawFond(g, s, st, W, H, z);
        if (!st.pts?.length) { g.restore(); g.fillStyle = L.mute; g.font = `600 ${Math.round(H * .03)}px ${font}`; g.textAlign = 'center'; g.fillText(st.err || T('Aucun point avec un lieu connu.'), W / 2, H / 2); g.textAlign = 'left'; return []; }
        g.restore(); // la barre et les points en vol : hors caméra (ils vont vers la barre, posée sous la carte)
        const B = barGeo(s, W, H, p, local, st.cats.length), dk = clamp(pv(s, 'dot', p, local, 1), .2, 5), r = Math.max(1, H / 500) * dk;
        const left = []; let acc = 0; st.cats.forEach(c => { left.push(acc); acc += c.pct / 100; });
        g.save(); camOn(g, s, p, W, H); // les points pas encore partis : sur la carte (dans la caméra)
        st.pts.forEach(q => { if (B.prog(q.k) > 0) return; g.fillStyle = st.colOf(st.cats[q.k].key); g.globalAlpha = .85; g.fillRect(q.xy[0] - r / z, q.xy[1] - r / z, 2 * r / z, 2 * r / z); });
        g.restore(); g.globalAlpha = 1;
        const bc = elc(s, 'bar');
        if (!bc.hide) {
            const a0 = g.globalAlpha; g.globalAlpha = a0 * elOp(bc);
            g.strokeStyle = colOr(s.mute, L.mute); g.lineWidth = Math.max(1, H / 700); g.strokeRect(B.x, B.y, B.w, B.h);
            st.cats.forEach((c, k) => { const pr = B.prog(k); if (pr <= 0) return; g.fillStyle = st.colOf(c.key); g.fillRect(B.x + left[k] * B.w, B.y, c.pct / 100 * B.w * Math.min(1, pr * 1.3), B.h); });
            g.globalAlpha = a0;
        }
        // les points en vol, de la carte à leur place dans la barre
        st.pts.forEach(q => {
            const pr = B.prog(q.k); if (pr <= 0) return; const u = clamp((pr - q.d * .4) / .6, 0, 1); if (u >= 1) return;
            const e = u * u * (3 - 2 * u), c = st.cats[q.k], x1 = B.x + (left[q.k] + q.d * c.pct / 100) * B.w, y1 = B.y + B.h / 2;
            const [x0, y0] = camXY(s, p, W, H, q.xy), x = lerp(x0, x1, e), y = lerp(y0, y1, e) - Math.sin(e * Math.PI) * H * .05;
            g.fillStyle = st.colOf(c.key); g.globalAlpha = .9; g.fillRect(x - r, y - r, 2 * r, 2 * r);
        });
        g.globalAlpha = 1;
        return [];
    }
    /** un point de la carte vu par la caméra (en pixels de l'image) */
    function camXY(s, p, W, H, [x, y]) { const R = RN(); if (!R?.camAt) return [x, y]; const c = R.camAt(s.cam || {mode: 'fit'}, p), [rx, ry, w] = R.camRect(c, W, H), z = W / w; return [(x - rx) * z, (y - ry) * z]; }
    async function overBar({g, s, st, p, W, H, font, fx, local}) {
        const L = lookOf(s), ink = colOr(s.ink, L.ink), mute = colOr(s.mute, L.mute);
        if (s.title && s.showTitle !== false) await fx('title', async gx => textBox(gx, s, 'title', linesOf(s.title), {x: W / 2, y: H * .02, size: H * .045, weight: 800, color: ink, align: 'center', italic: !!s.titleItalic, font, W, H}));
        if (s.subtitle) await fx('subtitle', async gx => textBox(gx, s, 'subtitle', linesOf(s.subtitle), {x: W / 2, y: H * .085, size: H * .024, weight: 500, color: mute, align: 'center', font, W, H}));
        const lc = elc(s, 'mlegend'); if (lc.hide || !st.cats?.length || s.legend === false) return;
        const B = barGeo(s, W, H, p, local, st.cats.length);
        await fx('mlegend', async gx => {
            const cols = clamp(Math.round(num(s.legendCols) || (W > H ? 2 : 1)), 1, 3), sz = H * .024 * elSize(lc), f = fontOf(s, lc, font), wt = elWeight(lc, 500);
            const colW = B.w / cols, rows = Math.ceil(st.cats.length / cols); let x = B.x, y = B.y + B.h + H * .03;
            if (POS9.includes(lc.pos)) [x, y] = placeBox(lc.pos, B.w, rows * sz * 1.5, W, H, W * .03);
            x += clamp(Number(lc.dx) || 0, -1, 1) * W; y += clamp(Number(lc.dy) || 0, -1, 1) * H;
            const a0 = gx.globalAlpha; gx.globalAlpha = a0 * elOp(lc); gx.font = `${wt} ${sz}px ${f}`;
            st.cats.forEach((c, k) => {
                if (B.prog(k) <= 0) return; const cx = x + (k % cols) * colW, cy = y + Math.floor(k / cols) * sz * 1.5;
                gx.fillStyle = st.colOf(c.key); gx.fillRect(cx, cy + sz * .15, sz * .75, sz * .75);
                gx.fillStyle = colOr(lc.color, ink); gx.textAlign = 'left'; gx.fillText(c.label, cx + sz, cy + sz * .85, colW - sz * 4.5);
                gx.textAlign = 'right'; gx.fillText(`${c.pct} %`, cx + colW - sz * .6, cy + sz * .85); gx.textAlign = 'left';
            });
            gx.globalAlpha = a0; return {x, y, w: B.w, h: rows * sz * 1.5};
        });
    }

    /* ═════════════════ les réglages (Studio : simple d'abord, puis « ⚙️ Réglages avancés ▸ ») ═════════════════ */
    const POPS = [['all', 'Toute la base'], ['anc', 'Les ancêtres de la personne de départ'], ['desc', 'Ses descendants'], ['pat', 'Son côté père'], ['mat', 'Son côté mère']];
    const PRO = {
        // une ligne « ✓ avantage · ✗ inconvénient » pour chaque choix
        'src:family': '✓ suit la base : « ↻ Refaire » la relit · ✗ il faut des lieux placés',
        'src:gps': '✓ un vrai trajet, mois par mois · ✗ une seule personne, un seul voyage',
        'src:tour': '✓ rejoue une tournée étape par étape · ✗ pas de dates : des étapes',
        'src:sample': '✓ pour essayer tout de suite · ✗ une famille inventée',
        'mode:both': '✓ tous les mouvements · ✗ plus chargé',
        'mode:life': '✓ suit chaque vie, de la naissance au décès · ✗ il faut des résidences notées',
        'mode:gen': '✓ montre d’où viennent les parents · ✗ un trait par parent et par enfant',
        'pop:all': '✓ toute la famille d’un coup · ✗ les branches lointaines aussi',
        'pop:anc': '✓ seulement tes ancêtres directs · ✗ sans oncles ni cousins',
        'pop:desc': '✓ la famille qui se répand · ✗ seulement sous la personne de départ',
        'pop:pat': '✓ une seule lignée, lisible · ✗ l’autre côté manque',
        'pop:mat': '✓ une seule lignée, lisible · ✗ l’autre côté manque',
        'by:occ': '✓ « De quoi la famille vivait-elle ? » · ✗ il faut le métier du père',
        'by:event': '✓ toujours rempli · ✗ dit peu de la vie de la famille',
        'by:side': '✓ côté père et côté mère en un coup d’œil · ✗ seulement les ancêtres',
        'by:surname': '✓ les noms qui comptent · ✗ au-delà de 7 noms, le reste devient « Autre »',
        'dial:ring': '✓ l’anneau se remplit avec le temps · ✗ un peu plus chargé',
        'dial:ticks': '✓ comme une horloge · ✗ moins lisible en petit',
        'dial:minimal': '✓ très sobre · ✗ on voit moins le temps passer',
        'link:far': '✓ montre les plus grands voyages · ✗ ne dit pas lequel des parents',
        'link:first': '✓ toujours le même parent · ✗ peut cacher un long voyage',
        'longOnly:on': '✓ moins de traits, les grands départs ressortent · ✗ les petits déménagements disparaissent',
        'cam:fit': '✓ toute la famille reste à l’écran · ✗ pas de gros plan',
        'cam:keys': '✓ des gros plans où tu veux (glisse sur l’aperçu, puis 📷) · ✗ à régler à la main',
        'fond:vector': '✓ le contour des pays livré avec l’app, rien en ligne · ✗ sans routes ni villes',
        'fond:none': '✓ très sobre, très léger · ✗ sans repères',
        'fond:tiles': '✓ une vraie carte, comme les migrations · ✗ les tuiles se chargent (hors ligne : le fond hors ligne)',
    };
    const proLine = (k, v) => PRO[`${k}:${v}`] || '';
    function paneHtml(s, st, ctx) {
        const {fieldHtml, ro, H: {SEL, NUM, TOG, COL, TXT, BASEMAPS}} = ctx, row = (label, f, pk = '') => fieldHtml([label, f]) + (pk ? `<small class="acm-pro" data-acm-pro="${esc(f.k)}">${esc(T(proLine(pk, pk === 'fond' ? fondKind(s.fond) : String(s[f.k] ?? ''))))}</small>` : '');
        const looks = Object.entries(LOOKS).map(([k, L]) => `<button type="button" class="acm-look${(s.look || 'dark') === k ? ' is-on' : ''}" data-acm-look="${k}" aria-pressed="${(s.look || 'dark') === k}" ${ro ? 'disabled' : ''}><b><i style="background:${L.bg};border-color:${L.coast}"></i>${esc(T(L.label))}</b><small>${esc(T(L.pro))}</small></button>`).join('');
        const t = s.type;
        let simple = '';
        if (t === 'glowtrails') simple += row('D’où viennent les traits', SEL('src', [['family', 'Les déplacements de la famille'], ['gps', 'Une trace GPS enregistrée'], ['tour', 'Une tournée enregistrée'], ['sample', 'L’exemple (famille inventée)']]), 'src')
            + (['gps', 'tour'].includes(s.src) ? `<div class="acm-row"><span>${esc(s.dgName || (Number(s.dgId) > 0 ? T('Diagramme n° {n}', {n: String(s.dgId)}) : T('Aucun diagramme choisi')))}</span>${ro ? '' : `<button type="button" class="button small secondary" data-acm-dg>${esc(T('Choisir…'))}</button>`}</div>` : '')
            + (s.src === 'family' || !s.src ? row('Quels déplacements', SEL('mode', [['both', 'Toute une vie et de parent à enfant'], ['life', 'Une vie : naissance → résidences → décès'], ['gen', 'Du lieu d’un parent à celui de l’enfant']]), 'mode') : '');
        if (t === 'map2bar') simple += row('Ranger les points par', SEL('by', [['occ', 'Le métier du père (naissances)'], ['event', 'La sorte d’événement'], ['side', 'Le côté (père ou mère)'], ['surname', 'Le nom de famille']]), 'by') + row('Source', SEL('src', [['family', 'Ma base'], ['sample', 'L’exemple (famille inventée)']]), 'src');
        if (t === 'settlemap') simple += row('Source', SEL('src', [['family', 'Ma base'], ['sample', 'L’exemple (famille inventée)']]), 'src') + row('Seulement les traits les plus longs', TOG('longOnly', false), 'longOnly');
        if ((s.src || 'family') === 'family') simple += row('Qui', SEL('pop', POPS), 'pop');
        if (t !== 'map2bar') simple += row('Titre', TXT('title'));
        else simple += row('Titre', TXT('title')) + row('Sous-titre', TXT('subtitle'));
        simple += row('Caméra', SEL('cam.mode', [['fit', 'Toute la carte, fixe'], ['keys', 'Points de caméra ◆']])) + `<small class="acm-pro">${esc(T(s.cam?.mode === 'keys' ? PRO['cam:keys'] : PRO['cam:fit']))}</small>`;
        const msg = st?.msg ? `<p class="acm-msg" data-acm-msg>${esc(st.msg)}</p>` : '<p class="acm-msg" data-acm-msg></p>';
        const tiles = BASEMAPS().filter(([v]) => v !== 'none'), fonds = [['vector', 'Contour des pays (livré avec l’app)'], ['deps', 'Pays et départements (livrés avec l’app)'], ['none', 'Une couleur unie'], ...tiles];
        let adv = `<h5>🎨 ${esc(T('Couleurs et fond'))}</h5>` + row('Fond de carte', SEL('fond', fonds), 'fond') + row('Couleur du fond', COL('bg')) + row('Couleur des terres', COL('land')) + row('Couleur des côtes', COL('coast')) + row('Couleur des textes', COL('ink')) + row('Couleur des petits textes', COL('mute'))
            + row('Police de tous les textes', {k: 'fontKey', type: 'font'}) + row('Titre en italique', TOG('titleItalic', t === 'settlemap'));
        if (t === 'glowtrails') adv += `<h5>🌠 ${esc(T('Traînées'))}</h5>` + row('Lueur (0 à 1)', NUM('glow', 0, 1, .05)) + row('Longueur des traînées (0,05 à 1)', NUM('trailLen', .05, 1, .05)) + row('Épaisseur des traits', NUM('width', .2, 5, .1)) + row('Taille des têtes', NUM('dot', .2, 5, .1))
            + row('Durée du vol (années, vide : automatique)', NUM('fly', 0, 200, .5)) + row('Couleurs', SEL('colorBy', [['kind', 'Selon la sorte de déplacement'], ['one', 'Une seule couleur']])) + row('La couleur (une seule)', COL('trailColor')) + row('Lumière qui s’additionne', SEL('blend', [['', 'Oui : les couloirs brillent plus'], ['normal', 'Non : chaque trait pareil']]))
            + row('Noms des villes d’arrivée', TOG('places', true))
            + `<h5>🕰 ${esc(T('Cadran'))}</h5>` + row('Montrer le cadran', TOG('dial', true)) + row('Allure du cadran', SEL('dialStyle', [['ring', 'Anneau qui se remplit'], ['ticks', 'Graduations (horloge)'], ['minimal', 'Sobre']]), 'dial') + row('Le cadran avance', SEL('dialStep', [['decade', 'Par décennie'], ['year', 'Année par année']]))
            + row('Titres des périodes (« 1750 Le Limousin ; 1800 Les départs », vide : vers où va la famille)', TXT('periods')) + row('Sous-titre', TXT('subtitle'));
        if (t === 'settlemap') adv += `<h5>🏡 ${esc(T('Foyers et traits'))}</h5>` + row('Taille des points', NUM('dot', .2, 5, .1)) + row('Les traits restent (années)', NUM('lineLife', .5, 60, .5)) + row('Épaisseur des traits', NUM('lineWidth', .2, 5, .1)) + row('Couleur des traits', COL('lineColor')) + row('Lueur à l’arrivée (0 à 1)', NUM('glow', 0, 1, .05))
            + row('Le trait part du lieu de naissance', SEL('link', [['far', 'Du parent venu de plus loin'], ['first', 'Du premier parent noté'], ['second', 'Du second parent noté']]), 'link') + row('Part des traits gardés (les plus longs, %)', NUM('longPct', 5, 100, 5)) + row('Montrer les traits', TOG('lines', true)) + row('Note sous le compteur', TXT('note'));
        if (t === 'map2bar') adv += `<h5>📊 ${esc(T('Barre et légende'))}</h5>` + row('Hauteur de la barre', NUM('barH', .3, 3, .1)) + row('Taille des points', NUM('dot', .2, 5, .1)) + row('Colonnes de la légende', NUM('legendCols', 1, 3, 1)) + row('Barre entière à la fin (part de la scène, 0 à 0,5)', NUM('hold', 0, .5, .02))
            + `<h5>↕ ${esc(T('Ordre des catégories'))}</h5><ol class="acm-order">${(st?.cats || []).map((c, i, L) => `<li><i style="background:${esc(st.colOf(c.key))}"></i><span>${esc(c.label)} · ${c.pct} %</span>${ro ? '' : `<button type="button" class="icon-button small" data-acm-mv="${esc(c.key)}|-1" aria-label="${esc(T('Monter'))}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="icon-button small" data-acm-mv="${esc(c.key)}|1" aria-label="${esc(T('Descendre'))}" ${i < L.length - 1 ? '' : 'disabled'}>↓</button>`}</li>`).join('')}</ol>`;
        if ((s.src || 'family') === 'family') adv += `<h5>👪 ${esc(T('Qui'))}</h5>` + row('Personne de départ (n° de fiche, vide : celle de la base)', NUM('root', 0, 1e9)) + row('Un seul nom de famille (facultatif)', TXT('surname'));
        adv += row('Au plus (traits ou points dessinés)', NUM('cap', 50, CAP_MAX, 50));
        adv += `<p class="muted acm-hint">${esc(T('Police, taille, graisse, couleur et place de chaque texte (titre, cadran, compteur, légende…) : « ✎ Personnaliser chaque élément » en haut. Chaque élément s’anime aussi avec des points ◆.'))}</p>`;
        return `<h4>✨ ${esc(T('Allure'))}</h4><div class="acm-looks" role="group" aria-label="${esc(T('Allure'))}">${looks}</div>
            <h4>📍 ${esc(T('Données'))}</h4>${simple}${msg}<button type="button" class="button small secondary" data-acm-redo title="${esc(T('Relit la base : tes réglages (couleurs, textes, caméra, points ◆) sont gardés.'))}">↻ ${esc(T('Refaire avec les données'))}</button>
            <details class="an-sec acm-adv"${ctx.advOpen ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${adv}</details>`;
    }
    const fondKind = f => (!f || f === 'vector' || f === 'deps' ? 'vector' : f === 'none' ? 'none' : 'tiles');
    let advOpen = false;
    /** le panneau de la scène dans le Studio (host : la place prévue ; ctx : fieldHtml, ro, changed, draw, H) */
    async function pane(host, s, ctx) {
        const paint = st => { const y = host.closest('[data-an-pane]')?.scrollTop; host.innerHTML = paneHtml(s, st, {...ctx, advOpen}); if (y !== undefined && host.closest('[data-an-pane]')) host.closest('[data-an-pane]').scrollTop = y; };
        paint(null);
        const R = RN(), stOf = async () => { const proj = {format: '16:9'}; const [W, H] = R.sizeOf(proj.format, 360); try { return await R.prepare(s, W, H); } catch (_) { return null; } };
        stOf().then(st => { if (host.isConnected) paint(st); });
        if (host._acm) return; host._acm = true;
        host.addEventListener('toggle', e => { if (e.target.matches?.('.acm-adv')) advOpen = e.target.open; }, true);
        host.addEventListener('change', e => { const f = e.target.closest('[data-an-f]'); if (!f) return; const pro = host.querySelector(`[data-acm-pro="${CSS.escape(f.dataset.anF)}"]`); if (pro) { const k = f.dataset.anF, v = f.type === 'checkbox' ? (f.checked ? 'on' : '') : f.value; pro.textContent = T(proLine(k, k === 'fond' ? fondKind(v) : v)); } if (['src', 'cap', 'by', 'mode', 'pop'].includes(f.dataset.anF)) setTimeout(() => stOf().then(st => { if (host.isConnected) paint(st); }), 0); });
        host.addEventListener('click', async e => {
            const S = () => s, b = e.target.closest('[data-acm-look], [data-acm-redo], [data-acm-mv], [data-acm-dg]'); if (!b) return;
            if (b.matches('[data-acm-redo]')) { refresh(); ctx.draw(); const st = await stOf(); if (host.isConnected) paint(st); A()?.toast?.(T('↻ Refait avec les données d’aujourd’hui : tes réglages sont gardés.')); return; }
            if (ctx.ro) return;
            if (b.matches('[data-acm-look]')) { applyLook(S(), b.dataset.acmLook); ctx.changed({pane: true}); return; }
            if (b.matches('[data-acm-mv]')) { const [k, d] = b.dataset.acmMv.split('|'), st = await stOf(), keys = (st?.cats || []).map(c => c.key), i = keys.indexOf(k), j = i + Number(d); if (i < 0 || j < 0 || j >= keys.length) return; [keys[i], keys[j]] = [keys[j], keys[i]]; s.order = keys; ctx.changed({pane: true}); return; }
            if (b.matches('[data-acm-dg]')) { const pick = await pickDiagram(b, s.src === 'gps' ? ['gpstrack'] : ['tourplay', 'tour']); if (pick) { s.dgId = pick.id; s.dgName = pick.name; ctx.changed({pane: true}); } }
        });
    }
    /** 🥾 / 🚗 un diagramme enregistré (menu de l'app) */
    async function pickDiagram(btn, kinds) {
        let list = []; try { list = ((await A().api('diagrams')).diagrams || []).filter(d => kinds.includes(d.kind)); } catch (e) { A()?.toast?.(e.message, 'error'); return null; }
        if (!list.length) { A()?.toast?.(T('Aucun diagramme de ce genre enregistré : fais-en un dans Graphiques → Diagrammes → Cartes.'), 'error'); return null; }
        return new Promise(res => { const UI = root.LCNDA_UI; if (!UI?.menuAt) return res(null); let done = false; UI.menuAt(btn, list.slice(0, 60).map(d => ({icon: d.kind === 'gpstrack' ? '🥾' : '🚗', label: d.name, run: () => { done = true; res({id: d.id, name: d.name}); }})), {title: T('Choisir un diagramme'), onClose: () => setTimeout(() => { if (!done) res(null); }, 0)}); });
    }
    /** une allure toute prête : les couleurs de la scène (le reste, les textes et les éléments, ne bouge pas) */
    function applyLook(s, k) {
        const L = LOOKS[k] || LOOKS.dark; s.look = k; s.bg = L.bg; s.land = L.land; s.coast = L.coast; s.ink = L.ink; s.mute = L.mute;
        if (s.type === 'settlemap') s.lineColor = L.ink;
        return s;
    }

    /* ═════════════════ les trois sortes (contrat ext.animSceneTypes) ═════════════════ */
    const base = (d, extra) => ({src: 'family', pop: 'all', root: 0, surname: '', look: 'dark', fond: 'vector', fontKey: '', ...LOOKS_DEF(), showTitle: true, cap: CAP, cam: {mode: 'fit', keys: []}, ease: 'linear', colors: {}, ...extra});
    const LOOKS_DEF = () => ({bg: LOOKS.dark.bg, land: LOOKS.dark.land, coast: LOOKS.dark.coast, ink: LOOKS.dark.ink, mute: LOOKS.dark.mute});
    const ELS = {
        title: {key: 'title', icon: '🔤', label: 'Le titre', props: [...TXT], field: 'title', hideField: 'showTitle'},
        subtitle: {key: 'subtitle', icon: '🔡', label: 'Le sous-titre', props: [...TXT], field: 'subtitle'},
        dial: {key: 'dial', icon: '🕰', label: 'Le cadran des années', props: LOOKP},
        period: {key: 'period', icon: '🏷', label: 'Le titre de la période', props: LOOKP},
        places: {key: 'places', icon: '📍', label: 'Les noms des villes', props: ['hide', 'size', 'color', 'font', 'weight', 'op']},
        count: {key: 'count', icon: '🔢', label: 'Le compteur (année, foyers)', props: LOOKP},
        mlegend: {key: 'mlegend', icon: '🎨', label: 'La légende', props: LOOKP},
        bar: {key: 'bar', icon: '📊', label: 'La barre', props: ['hide', 'op']},
    };
    const common = {dated: true, ownTitle: true, ownYear: true, ownLegend: true, cam: true, colorKeys: true, pane, refresh};
    const TYPES = {
        glowtrails: {...common, icon: '🌠', label: 'Traînées lumineuses',
            make: d => base(d, {dur: 30, title: '', subtitle: T('Lumineux : beaucoup de passages'), mode: 'both', colorBy: 'kind', trailColor: '#ffd27a', glow: .6, trailLen: .45, width: 1, dot: 1, fly: '', blend: '', dial: true, dialStyle: 'ring', dialStep: 'decade', periods: '', places: true}),
            prepare: (s, st, W, H, o) => prepGlow(s, st, W, H, o?.onStep), draw: drawGlow, over: overGlow,
            elements: () => [ELS.dial, ELS.period, ELS.subtitle, ELS.title, ELS.places],
            animParams: [{key: 'glow', label: 'Lueur', min: 0, max: 1, step: .05, default: .6}, {key: 'trailLen', label: 'Longueur des traînées', min: .05, max: 1, step: .05, default: .45}, {key: 'width', label: 'Épaisseur des traits', min: .2, max: 5, step: .1, default: 1}, {key: 'dot', label: 'Taille des têtes', min: .2, max: 5, step: .1, default: 1}]},
        settlemap: {...common, icon: '🏡', label: 'La famille s’installe',
            make: d => base(d, {dur: 30, title: T('La famille // s’installe'), titleItalic: true, bg: '#08090c', land: '#3a3a3c', coast: '#5a5a5e', colors: {}, dot: 1, lineLife: 8, lineWidth: 1, lineColor: '#ffffff', glow: .3, link: 'far', longOnly: false, longPct: 25, lines: true, note: ''}),
            prepare: (s, st, W, H, o) => prepHomes(s, st, W, H, o?.onStep), draw: drawHomes, over: overHomes,
            elements: () => [ELS.title, ELS.mlegend, ELS.count],
            animParams: [{key: 'dot', label: 'Taille des points', min: .2, max: 5, step: .1, default: 1}, {key: 'lineLife', label: 'Les traits restent (années)', min: .5, max: 60, step: .5, default: 8}, {key: 'glow', label: 'Lueur', min: 0, max: 1, step: .05, default: .3}]},
        map2bar: {...common, icon: '📊', label: 'De la carte à la barre',
            make: d => base(d, {dur: 20, title: T('De quoi la famille vivait-elle ?'), subtitle: T('chaque naissance, selon le métier du père'), by: 'occ', order: [], barH: 1, dot: 1, legendCols: '', hold: .12, legend: true}),
            prepare: (s, st, W, H, o) => prepBar(s, st, W, H, o?.onStep), draw: drawBar, over: overBar,
            elements: () => [ELS.title, ELS.subtitle, ELS.bar, ELS.mlegend],
            animParams: [{key: 'barH', label: 'Hauteur de la barre', min: .3, max: 3, step: .1, default: 1}, {key: 'dot', label: 'Taille des points', min: .2, max: 5, step: .1, default: 1}]},
    };
    const REG = ext.animSceneTypes = ext.animSceneTypes || {};
    Object.entries(TYPES).forEach(([k, v]) => { REG[k] = v; });

    /* ═════ une scène toute prête d'après un diagramme (« 🎞 Animer » de heritage-diagram-cartes-anim.js) : sa recette, ses réglages ═════ */
    const STYLE_KEYS = ['look', 'bg', 'land', 'coast', 'ink', 'mute', 'fond', 'fontKey', 'glow', 'trailLen', 'width', 'dot', 'fly', 'colorBy', 'trailColor', 'blend', 'dial', 'dialStyle', 'dialStep', 'periods', 'places', 'titleItalic',
        'lineLife', 'lineWidth', 'lineColor', 'link', 'longOnly', 'longPct', 'lines', 'note', 'barH', 'legendCols', 'hold', 'order', 'colors', 'cap', 'title', 'subtitle', 'mode', 'by', 'pop', 'root', 'surname'];
    function sceneFromSpec(type, spec, {id = 0, name = ''} = {}) {
        const o = spec?.o || {}, sc = {type};
        STYLE_KEYS.forEach(k => { if (o[k] !== undefined && o[k] !== '') sc[k] = JSON.parse(JSON.stringify(o[k])); });
        // la recette : la base (relue), l'exemple, ou ce diagramme enregistré (relu par son numéro) ; sinon une copie de ses lignes
        if (o.src === 'family') sc.src = 'family';
        else if (o.src === 'sample' || !rowsOf(spec).length) sc.src = 'sample';
        else if (Number(id) > 0) { sc.src = 'diagram'; sc.dgId = Number(id); sc.dgName = name; }
        else { sc.src = 'rows'; sc.rows = rowsOf(spec).slice(0, 20000); }
        if (name) sc.name = name;
        return sc;
    }

    ext.animCartes = {TYPES, LOOKS, applyLook, refresh, dataOf, recipeOf, sceneFromSpec, fromSpec, sampleData, core: {trailsOf, trailAt, homesOf, homesAt, shares, catsOf, capList, viewOf, barGeo, periodsOf, dialLabel}, CAP, MAXCAT, STYLE_KEYS, PRO};

    if (typeof document !== 'undefined') {
        const css = `.an-xt{margin:6px 0}.acm-looks{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px}
.acm-look{display:flex;flex-direction:column;gap:2px;text-align:left;font:inherit;border:2px solid var(--ink,#111);border-radius:0;box-shadow:3px 3px 0 var(--blue,#2f6fed);background:var(--card-bg,#fff);color:inherit;padding:6px 8px;cursor:pointer;min-height:44px;min-width:0}
.acm-look.is-on{outline:3px solid var(--blue,#2f6fed);outline-offset:1px}.acm-look b{display:flex;align-items:center;gap:6px}.acm-look i{display:inline-block;width:14px;height:14px;border:2px solid}.acm-look small{opacity:.8;overflow-wrap:anywhere}
.acm-pro{display:block;font-size:12px;opacity:.8;margin:-2px 0 6px;overflow-wrap:anywhere}.acm-msg{font-size:13px;border-left:3px solid var(--blue,#2f6fed);padding-left:8px;overflow-wrap:anywhere}
.acm-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0}.acm-adv summary{cursor:pointer;font-weight:700;min-height:32px}.acm-adv h5{margin:10px 0 4px}
.acm-order{list-style:none;padding:0;margin:4px 0}.acm-order li{display:flex;align-items:center;gap:6px;min-width:0}.acm-order li span{flex:1;min-width:0;overflow-wrap:anywhere}.acm-order li i{width:12px;height:12px;border:1px solid #000;flex:none}
.acm-hint{font-size:12px}`;
        const put = () => { if (document.getElementById('acm-css') || !document.head) return; const st = document.createElement('style'); st.id = 'acm-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = ext.animCartes;
})();
