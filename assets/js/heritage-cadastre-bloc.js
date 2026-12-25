/**
 * 🗺 Le bloc des parcelles sur la fiche d'une personne : cartes, couleurs, fonds (maquette validée : docs/design/parcelle-sur-la-fiche.html, partie 3).
 *  Ce fichier calcule et dessine ; la fenêtre « ⚙️ Régler » est dans heritage-cadastre-bloc-reglages.js ; styles : assets/css/cadastre.css (.cadb-…).
 *  - Cinq dispositions : une carte par commune (au départ), une seule, une par parcelle, « je choisis », sans carte.
 *  - Une carte = un seul <svg> : tuiles du fond (A().mapTileUrl) ou plan ancien calé, parcelles voisines (ext.cadastre.cadTiles), contours,
 *    étiquettes, échelle, nord. Le même dessin sert à l'image, à l'impression et à l'atelier de mise en page.
 *  - Léger : le contour des parcelles et les tuiles ne sont demandés que quand la carte arrive à l'écran (ou à l'impression).
 *  - Hors ligne, invité, consultation : contours et liste seulement, sans fond (sauf un plan ancien ou un fond hors ligne, déjà dans l'app).
 *  - Réglages : « genealogie-bloc-parcelles » (toutes les fiches), « genealogie-bloc-parcelles-<n> » (une fiche), et les couleurs choisies à
 *    la main, « genealogie-parcelles-couleurs » ({parcelle: couleur}), qui restent quoi qu'on règle.
 * API : ext.cadastreBloc = {html, paint, redraw, standalone, …calculs}. Les calculs servent aussi dans Node (tests/test-parcelle-bloc.js).
 */
(() => {
    'use strict';
    /* ═════════ Réglages ═════════ */
    const DEF = {lay: 'com', bg: 'app', by: 'own', same: '#055dff', cols: {}, title: '', fill: 'full', op: 65, sw: 3, dash: '', stc: '', lab: 'num', fs: 13, font: '', tcol: '#111111', h: 220, pad: 35, side: 1, ord: 'me', year: '',
        nei: true, leg: true, sum: true, cap: true, sca: true, nor: false, hou: false, gone: true};
    const ONE = {lay: ['com', 'one', 'each', 'mine', 'none'], by: ['own', 'role', 'nat', 'same'], fill: ['full', 'hatch', 'dots', 'none'], dash: ['', '8 5', '2 5'], lab: ['num', 'lieu', 'surf', 'date', ''], ord: ['me', 'date', 'surf'],
        font: ['', 'Georgia, serif', 'Arial, sans-serif', 'monospace', 'cursive']};
    const NUM = {op: [10, 100], sw: [1, 8], fs: [8, 24], h: [140, 420], pad: [5, 150], side: [1, 3]};
    const MAPS_MAX = 8;
    const PALETTE = ['#055dff', '#15803d', '#9333ea', '#c2410c', '#0f766e', '#be185d', '#b45309', '#4338ca', '#4d7c0f', '#b91c1c'];
    const ROLE0 = {'propriétaire': '#055dff', 'copropriétaire': '#0f766e', 'usufruitier': '#0891b2', 'nu-propriétaire': '#4338ca', 'héritier': '#c2410c', 'vendeur': '#6b7280', 'acheteur': '#15803d', 'fermier': '#a16207', 'métayer': '#b45309', 'locataire': '#9333ea', 'occupant': '#be185d'};
    const NAT0 = [[/jardin|potager/, '#65a30d'], [/pr[ée]|p[âa]tur|herb/, '#15803d'], [/vigne/, '#9333ea'], [/terre|labour|champ/, '#b45309'], [/bois|for[êe]t|taillis/, '#14532d'], [/maison|b[âa]ti|sol\b|cour/, '#c2410c'], [/[ée]tang|eau|mare/, '#0284c7'], [/lande|friche/, '#a16207']];
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const hex = v => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : '');
    const txt = (v, n = 60) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
    const bgId = v => (/^[a-z0-9_:-]{1,60}$/i.test(String(v || '')) ? String(v) : '');
    const between = (v, [a, b], d) => (Number.isFinite(Number(v)) && v !== '' && v !== null && typeof v !== 'boolean' ? Math.max(a, Math.min(b, Number(v))) : d);
    /** un réglage lu : seulement des valeurs connues (elles entrent dans un dessin) */
    function cleanStyle(v) {
        const o = isObj(v) ? v : {}, r = {};
        for (const k of Object.keys(DEF)) r[k] = ONE[k] ? (ONE[k].includes(o[k]) ? o[k] : DEF[k]) : NUM[k] ? between(o[k], NUM[k], DEF[k]) : typeof DEF[k] === 'boolean' ? (typeof o[k] === 'boolean' ? o[k] : DEF[k]) : DEF[k];
        r.bg = bgId(o.bg) || DEF.bg; r.same = hex(o.same) || DEF.same; r.tcol = hex(o.tcol) || DEF.tcol; r.stc = hex(o.stc); r.title = txt(o.title, 80);
        r.year = /^\d{3,4}$/.test(String(o.year ?? '')) ? String(o.year) : '';
        r.cols = Object.fromEntries(Object.entries(isObj(o.cols) ? o.cols : {}).slice(0, 80).map(([k, c]) => [txt(k, 90), hex(c)]).filter(([k, c]) => k && c));
        return r;
    }
    /** ce qui appartient à une fiche : son style à elle (ou null), l'ordre, les parcelles cachées, la carte de chacune, et chaque carte */
    function cleanFiche(v) {
        const o = isObj(v) ? v : {}, ids = l => [...new Set((Array.isArray(l) ? l : []).map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 500);
        const maps = {};
        Object.entries(isObj(o.maps) ? o.maps : {}).slice(0, 200).forEach(([k, m]) => {
            if (!/^[a-z]{3,4}:[^<>"&]{0,120}$/.test(k) || !isObj(m)) return;
            const x = {}, w = m.view;
            if (txt(m.name)) x.name = txt(m.name); if (bgId(m.bg)) x.bg = bgId(m.bg); if (m.h) x.h = between(m.h, NUM.h, DEF.h); if (m.wide === true) x.wide = true;
            if (isObj(w) && [w.lat, w.lon, w.z].every(n => typeof n === 'number' && Number.isFinite(n)) && Math.abs(w.lat) <= 85 && Math.abs(w.lon) <= 180) x.view = {lat: w.lat, lon: w.lon, z: Math.max(3, Math.min(21, w.z))};
            if (Object.keys(x).length) maps[k] = x;
        });
        return {style: isObj(o.style) ? cleanStyle(o.style) : null, off: ids(o.off), order: ids(o.order), n: Math.round(between(o.n, [1, MAPS_MAX], 2)), maps,
            on: Object.fromEntries(Object.entries(isObj(o.on) ? o.on : {}).slice(0, 500).map(([k, n]) => [Number(k), Math.round(Number(n))]).filter(([k, n]) => k > 0 && n >= 1 && n <= MAPS_MAX))};
    }

    /* ═════════ Calculs ═════════ */
    const X = lon => (Number(lon) + 180) / 360 * 256;
    const Y = lat => { const s = Math.sin(Math.max(-85, Math.min(85, Number(lat))) * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256; };
    const lonOf = x => x / 256 * 360 - 180, latOf = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 256))) * 180 / Math.PI;
    const metres = lat => 40075016.686 * Math.cos(lat * Math.PI / 180) / 256; // mètres pour une unité (le monde = 256)
    const r1 = v => Math.round(v * 10) / 10;
    const yearOf = t => { const m = String(t || '').match(/(?<!\d)(1\d{3}|20\d{2})(?!\d)/); return m ? Number(m[1]) : null; };
    const datesOf = p => [yearOf(p.mine?.from), yearOf(p.mine?.to)];
    /** à l'année choisie : elle l'avait déjà, et encore ; une date inconnue n'écarte pas (elle est comptée à part) */
    const holds = (p, y) => { const [a, b] = datesOf(p); return !y || ((a === null || a <= y) && (b === null || y <= b)); };
    const undated = p => datesOf(p).every(x => x === null);
    /** les parcelles montrées, dans l'ordre */
    function pick(items, st, fi) {
        const rank = new Map(fi.order.map((id, i) => [id, i])), at = p => (rank.has(Number(p.id)) ? rank.get(Number(p.id)) : 1e6);
        const L = items.filter(p => !fi.off.includes(Number(p.id)) && holds(p, Number(st.year) || 0)).map((p, i) => [p, i]);
        const by = {me: (a, b) => at(a[0]) - at(b[0]), date: (a, b) => (datesOf(a[0])[0] ?? 9999) - (datesOf(b[0])[0] ?? 9999), surf: (a, b) => (b[0].surface_m2 || 0) - (a[0].surface_m2 || 0)}[st.ord];
        return L.sort((a, b) => by(a, b) || a[1] - b[1]).map(x => x[0]);
    }
    const communeOf = p => String(p.insee || p.commune || '').replace(/[<>"&]/g, ' ').slice(0, 120);
    /** « Je choisis » : la carte de chaque parcelle ({parcelle: n}) ; tant qu'on n'a rien choisi, une carte par commune (dans l'ordre où elles sont entrées dans la liste) */
    function places(items, fi) {
        const seen = [], out = {};
        [...items].sort((a, b) => Number(a.id) - Number(b.id)).forEach(p => { const c = communeOf(p); if (!seen.includes(c)) seen.push(c); out[Number(p.id)] = fi.on[Number(p.id)] || Math.min(seen.indexOf(c) + 1, MAPS_MAX); });
        return out;
    }
    /** les cartes : [{key, name, list}] ; key : com:<insee>, one:, each:<n>, mine:<n> ; items : toutes les parcelles de la fiche, même cachées */
    function groups(list, st, fi, T = s => s, items = list) {
        const on = st.lay === 'mine' ? places(items, fi) : null, G = new Map(), put = (key, name, p) => { if (!G.has(key)) G.set(key, {key, name, list: []}); G.get(key).list.push(p); };
        if (st.lay !== 'none') list.forEach(p => {
            if (st.lay === 'one') put('one:', T('Toutes ses parcelles'), p);
            else if (st.lay === 'each') put('each:' + p.id, [p.title, p.lieu_dit || p.commune].filter(Boolean).join(' · '), p);
            else if (on) { const n = on[Number(p.id)] || 1; put('mine:' + n, T('Carte {n}', {n, ctx: 'parcelles'}), p); }
            else put('com:' + communeOf(p), p.commune || T('Sans commune'), p);
        });
        const out = [...G.values()].map(g => ({...g, name: fi.maps[g.key]?.name || g.name}));
        if (st.lay === 'mine') out.sort((a, b) => Number(a.key.slice(5)) - Number(b.key.slice(5)));
        return out;
    }
    const ringsOf = g => (g?.coordinates || []).flatMap(poly => poly || []);
    /** où est la parcelle, dans le monde de 256 : {x0, y0, x1, y1, cx, cy, geo} ; null si on ne le sait pas */
    function spot(p) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, best = 0, cx = 0, cy = 0;
        ringsOf(p.geometry).forEach(ring => {
            const q = ring.map(([lo, la]) => [X(lo), Y(la)]); let a = 0, u = 0, v = 0; const [ox, oy] = q[0] || [0, 0];
            q.forEach(([x, y], i) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); const n = q[(i + 1) % q.length], k = (x - ox) * (n[1] - oy) - (n[0] - ox) * (y - oy); a += k; u += (x + n[0] - 2 * ox) * k; v += (y + n[1] - 2 * oy) * k; });
            if (Math.abs(a) > best) { best = Math.abs(a); cx = ox + u / (3 * a); cy = oy + v / (3 * a); } // le centre du plus grand morceau
        });
        if (Number.isFinite(x0)) return {x0, y0, x1, y1, cx: best ? cx : (x0 + x1) / 2, cy: best ? cy : (y0 + y1) / 2, geo: true};
        if (p.lat === null || p.lat === undefined || p.lon === null || p.lon === undefined) return null;
        const x = X(p.lon), y = Y(p.lat); return {x0: x, y0: y, x1: x, y1: y, cx: x, cy: y, geo: false};
    }
    const DOT_PX = 12, KMAX = 2 ** 20.5;
    /** le cadre d'une carte : k = pixels pour une unité, x0, y0 = le coin ; dots : les parcelles trop petites (ou sans contour) sont des points ; far : trop éloignées ;
     *  edge : les bords à laisser libres, en pixels [haut, droite, bas, gauche] (l'échelle est en bas, le nord en haut à droite) */
    function frame(list, W, H, {pad = DEF.pad, view = null, edge = [16, 16, 16, 16]} = {}) {
        const S = list.map(p => spot(p)), ok = S.filter(Boolean); if (!ok.length) return null;
        const x0 = Math.min(...ok.map(s => s.x0)), x1 = Math.max(...ok.map(s => s.x1)), y0 = Math.min(...ok.map(s => s.y0)), y1 = Math.max(...ok.map(s => s.y1));
        let k, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        if (view) { k = 2 ** view.z; cx = X(view.lon); cy = Y(view.lat); }
        else {
            const pd = pad / metres(latOf(cy)), [t, r, b, l] = edge;
            k = Math.min((W - l - r) / Math.max(1e-12, x1 - x0 + 2 * pd), (H - t - b) / Math.max(1e-12, y1 - y0 + 2 * pd), ok.some(s => s.geo) ? KMAX : 2 ** 17);
            cx += (r - l) / 2 / k; cy += (b - t) / 2 / k;
        }
        const dots = S.map(s => !!s && (!s.geo || Math.max(s.x1 - s.x0, s.y1 - s.y0) * k < DOT_PX));
        return {k, x0: cx - W / 2 / k, y0: cy - H / 2 / k, W, H, spots: S, dots, far: !view && ok.length > 1 && S.some((s, i) => s?.geo && dots[i])};
    }
    const viewOf = fr => ({lat: latOf(fr.y0 + fr.H / 2 / fr.k), lon: lonOf(fr.x0 + fr.W / 2 / fr.k), z: Math.log2(fr.k)});
    /** les tuiles d'un cadre au zoom z : [{z, x, y, px, py, s}] */
    function tilesFor(fr, z) {
        const n = 2 ** z, s = 256 * fr.k / n, out = [], a = fr.x0 * n / 256, b = fr.y0 * n / 256;
        for (let x = Math.floor(a); x * s < (a * s + fr.W); x++) for (let y = Math.max(0, Math.floor(b)); y < n && y * s < b * s + fr.H; y++) out.push({z, x: ((x % n) + n) % n, y, px: (x - a) * s, py: (y - b) * s, s});
        return out;
    }
    /** un plan ancien calé {w, h, t: [a, b, c, d, e, f]} se voit-il dans ce cadre ? */
    function planSeen(plan, fr) {
        const t = plan.t.map(Number), at = [[0, 0], [plan.w, 0], [0, plan.h], [plan.w, plan.h]].map(([x, y]) => [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]]), xs = at.map(p => p[0]), ys = at.map(p => p[1]);
        return Math.max(...xs) > fr.x0 && Math.min(...xs) < fr.x0 + fr.W / fr.k && Math.max(...ys) > fr.y0 && Math.min(...ys) < fr.y0 + fr.H / fr.k;
    }
    const colorKey = (p, by) => (by === 'role' ? 'r:' + (p.mine?.role || '') : 'n:' + String(p.nature || '').toLowerCase()).slice(0, 90);
    /** la couleur d'une parcelle ; items : toutes celles de la fiche (sa couleur de départ suit l'ordre où elles sont entrées dans la liste : dix différentes) */
    function colorOf(p, st, hand, items) {
        if (st.by === 'same') return st.same;
        if (st.by === 'role') return st.cols[colorKey(p, 'role')] || ROLE0[String(p.mine?.role || '').toLowerCase()] || '#6b7280';
        if (st.by === 'nat') return st.cols[colorKey(p, 'nat')] || (NAT0.find(([re]) => re.test(String(p.nature || '').toLowerCase())) || [])[1] || '#6b7280';
        return hex(hand?.[p.id]) || PALETTE[items.map(x => Number(x.id)).sort((a, b) => a - b).indexOf(Number(p.id)) % PALETTE.length] || PALETTE[0];
    }
    const total = list => ({m2: list.reduce((a, p) => a + (Number(p.surface_m2) || 0), 0), none: list.filter(p => !Number(p.surface_m2)).length, undated: list.filter(undated).length});
    const light = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114 > 150; };
    const SCALES = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000];
    function scaleBar(fr) { const m = metres(latOf(fr.y0 + fr.H / 2 / fr.k)) / fr.k, n = SCALES.filter(a => a / m <= fr.W * .35).pop() || SCALES[0]; return {m: n, px: n / m}; }
    const ax = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /** le dessin d'une carte, seul (texte SVG). o = {st, col(p), label(p), pale(p), images: [{src, x, y, s}], cad: […], plan: {src, w, h, t}, id, title} */
    function draw(list, fr, {st, col, label, pale = () => false, images = [], cad = [], plan = null, id = 'c', title = ''}) {
        const {W, H, k} = fr, px = x => r1((x - fr.x0) * k), py = y => r1((y - fr.y0) * k), defs = [], F = st.font || 'Inter, system-ui, sans-serif';
        const tile = t => `<image href="${ax(t.src)}" x="${r1(t.x)}" y="${r1(t.y)}" width="${r1(t.s + .5)}" height="${r1(t.s + .5)}" preserveAspectRatio="none"/>`;
        let o = `<rect width="${W}" height="${H}" fill="#ffffff"/>`, over = '';
        if (images.length) { const nb = /#lcnda-bw$/.test(images[0].src); if (nb) defs.push(`<filter id="${id}-nb" x="0" y="0" width="100%" height="100%"><feColorMatrix type="saturate" values="0"/></filter>`); o += `<g class="cadb-base"${nb ? ` filter="url(#${id}-nb)"` : ''}>${images.map(tile).join('')}</g>`; }
        if (plan) { const t = plan.t; o += `<image class="cadb-plan" href="${ax(plan.src)}" width="${Number(plan.w)}" height="${Number(plan.h)}" preserveAspectRatio="none" transform="matrix(${[t[0] * k, t[1] * k, t[2] * k, t[3] * k, (t[4] - fr.x0) * k, (t[5] - fr.y0) * k].map(v => +v.toFixed(5)).join(' ')})"/>`; }
        if (cad.length) o += `<g class="cadb-nei">${cad.map(tile).join('')}</g>`;
        const seen = [];
        list.forEach((p, i) => {
            const s = fr.spots[i]; if (!s) return;
            const c = col(p), pal = pale(p) ? .45 : 1, x = px(s.cx), y = py(s.cy), tip = `<title>${ax([p.title, p.lieu_dit, p.commune].filter(Boolean).join(' · '))}</title>`, open = `data-cad-bopen="${Number(p.id)}"`;
            if (fr.dots[i]) {
                const near = seen.filter(q => Math.hypot(q[0] - x, q[1] - y) < 20).length; seen.push([x, y]);
                o += `<circle class="cadb-dot" ${open} cx="${r1(Math.max(12, Math.min(W - 12, x + near * (x > W / 2 ? -17 : 17))))}" cy="${r1(Math.max(12, Math.min(H - 12, y)))}" r="8" fill="${c}" fill-opacity="${pal}" stroke="#111111" stroke-width="2">${tip}</circle>`; return;
            }
            let fill = c;
            if (st.fill === 'hatch' || st.fill === 'dots') { fill = `url(#${id}-f${i})`; defs.push(`<pattern id="${id}-f${i}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${st.fill === 'hatch' ? `<rect width="4" height="9" fill="${c}"/>` : `<circle cx="4.5" cy="4.5" r="2.4" fill="${c}"/>`}</pattern>`); }
            const d = (p.geometry.coordinates || []).map(poly => (poly || []).map(ring => ring.map(([lo, la], j) => `${j ? 'L' : 'M'}${px(X(lo))} ${py(Y(la))}`).join('') + 'Z').join('')).join('');
            o += `<path class="cadb-poly" ${open} d="${d}" fill="${st.fill === 'none' ? 'transparent' : fill}" fill-rule="evenodd" fill-opacity="${st.fill === 'none' ? 1 : Math.round(st.op * pal) / 100}" stroke="${st.stc || c}" stroke-opacity="${pal < 1 ? .6 : 1}" stroke-width="${st.sw}" stroke-linejoin="round"${st.dash ? ` stroke-dasharray="${st.dash}"` : ''}>${tip}</path>`;
            const t = label(p), hou = st.hou && p.houses?.length;
            if (t) over += `<text class="cadb-lab" x="${x}" y="${r1(y - (hou ? st.fs * .5 : 0))}" text-anchor="middle" dominant-baseline="middle" font-family="${ax(F)}" font-weight="800" font-size="${st.fs}" fill="${st.tcol}" stroke="${light(st.tcol) ? '#111111' : '#ffffff'}" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${ax(t)}</text>`;
            if (hou) over += `<text class="cadb-hou" x="${x}" y="${r1(y + (t ? st.fs * .5 + 14 : 0))}" text-anchor="middle" dominant-baseline="middle" font-size="20">🏠</text>`;
        });
        o += over;
        if (st.sca) { const s = scaleBar(fr); o += `<g class="cadb-sca"><rect x="8" y="${H - 30}" width="${r1(s.px + 16)}" height="24" fill="#ffffff" fill-opacity=".9"/><rect x="16" y="${H - 12}" width="${r1(s.px)}" height="3" fill="#111111"/><text x="${r1(16 + s.px / 2)}" y="${H - 16}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="10" fill="#111111">${s.m >= 1000 ? s.m / 1000 + ' km' : s.m + ' m'}</text></g>`; }
        if (st.nor) o += `<g class="cadb-nor" transform="translate(${W - 24} 24)"><rect x="-14" y="-16" width="28" height="36" fill="#ffffff" stroke="#111111"/><path d="M0 -12L6 4L0 0L-6 4Z" fill="#111111"/><text y="16" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="10" fill="#111111">N</text></g>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${ax(title)}">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${o}</svg>`;
    }
    const core = {DEF, PALETTE, MAPS_MAX, cleanStyle, cleanFiche, X, Y, latOf, lonOf, yearOf, holds, undated, pick, places, groups, spot, frame, viewOf, tilesFor, planSeen, colorOf, colorKey, total, scaleBar, draw};
    if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

    /* ═════════ Dans la page ═════════ */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, C = () => ext.cadastre, esc = ax;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const KEY = 'genealogie-bloc-parcelles', HAND = 'genealogie-parcelles-couleurs', ficheKey = pid => `${KEY}-${Number(pid)}`;
    const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
    const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const readHand = () => Object.fromEntries(Object.entries(isObj(read(HAND)) ? read(HAND) : {}).filter(([k, c]) => Number(k) > 0 && hex(c)));
    const readAll = pid => { const fiche = cleanFiche(read(ficheKey(pid))); return {style: fiche.style || cleanStyle(read(KEY)), fiche, hand: readHand()}; };
    const offline = () => C().GUEST() || navigator.onLine === false; // un invité, la consultation : comme sans Internet
    const attrOf = id => ext.fondsLibres?.attributionOf?.(id);

    let plans = null; // les plans anciens calés de l'app
    const loadPlans = () => (plans ||= A().api('old_maps').then(r => (r.maps || []).filter(m => m.filename && Array.isArray(m.transform) && Number(m.img_w) > 0 && Number(m.img_h) > 0)).catch(() => { plans = null; return []; }));
    const geoms = new Map(), seenAt = new Map(); // fiche → Promise des parcelles avec leur contour ; et la liste pour laquelle ils ont été lus
    const load = pid => { if (!geoms.has(pid)) geoms.set(pid, A().api('cadastre_for', {kind: 'person', id: pid, with_geom: 1}).then(r => r.items || []).catch(e => { geoms.delete(pid); throw e; })); return geoms.get(pid); };
    document.addEventListener('lcnda:cadastre-changed', () => geoms.clear());
    document.addEventListener('lcnda:oldmap-saved', () => { plans = null; });

    const bgOf = (g, st, fi) => { const b = fi.maps[g.key]?.bg || st.bg; return b === 'app' ? C().baseBg() : b; };
    const ownBg = bg => (Object.prototype.hasOwnProperty.call(ext.mapBackgrounds || {}, bg) ? ext.mapBackgrounds[bg] : null);
    const LOCAL = /^api\.php\?action=(?:offline_tile|telech_a_osm_tile)\b/; // dessinées par l'app avec ce qu'elle a déjà : jamais Internet (mes_cles_tile, lui, est un relais)
    /** l'adresse d'une tuile, ou '' si ce fond n'en a pas à cet endroit */
    function tileUrl(bg, z, x, y) { const own = ownBg(bg); if (typeof own?.url === 'function') { let u = ''; try { u = own.url(z, x, y) || ''; } catch (_) {} if (!u || LOCAL.test(u)) return u; } return A().mapTileUrl(bg, z, x, y) || ''; }
    const kept = bg => bg === 'offline' || (!!ownBg(bg) && LOCAL.test(tileUrl(bg, 14, 8264, 5871))); // un fond déjà dans l'app : lui seul se montre hors ligne et aux invités
    /** les tuiles du fond ; un fond qui s'arrête à un zoom plus petit : ses dernières tuiles agrandies */
    function baseTiles(bg, fr) {
        for (let z = Math.max(0, Math.min(19, Math.round(Math.log2(fr.k) + .25))), low = Math.max(0, z - 8); z >= low; z--) {
            const L = tilesFor(fr, z).map(t => ({...t, src: tileUrl(bg, t.z, t.x, t.y)})), m = L[Math.floor(L.length / 2)]; if (!m) return [];
            const a = m.x - m.x % 2, b = m.y - m.y % 2;
            if (!m.src || (z > 0 && tileUrl(bg, z, a, b) === tileUrl(bg, z, a + 1, b + 1))) continue; // la même image pour deux tuiles : au-delà du plus grand zoom du fond
            return L.filter(t => t.src && !/^data:/.test(t.src)).map(t => ({src: t.src, x: t.px, y: t.py, s: t.s}));
        }
        return [];
    }
    const surf = p => (p.surface_m2 ? C().surfaceText(p.surface_m2).split(' (')[0] : '');
    const datesText = p => { const {from, to} = p.mine || {}; return from && to ? `${from} – ${to}` : from ? T('depuis {d}', {d: from}) : to ? T('jusqu’à {d}', {d: to}) : ''; };
    const labelOf = (p, st) => ({num: [p.section?.replace(/^0/, ''), String(p.numero || '').replace(/^0+/, '')].filter(Boolean).join(' ') || p.title, lieu: p.lieu_dit || '', surf: surf(p), date: datesText(p), '': ''})[st.lab];

    /** la carte d'un groupe : {svg, fr, credits: [[texte, lien]]} ; les plans anciens sont lus une fois */
    async function mapSvg(g, W, {style: st, fiche: fi, hand}, items, id) {
        const m = fi.maps[g.key] || {}, H = m.h || st.h, list = g.list, fr = frame(list, W, H, {pad: st.pad, view: m.view || null, edge: [16, st.nor ? 50 : 16, st.sca ? 42 : 16, 16]}); if (!fr) return null;
        const bg = bgOf(g, st, fi), old = /^old:(\d+)$/.exec(bg), off = offline(), credits = [];
        let images = [], cad = [], plan = null;
        if (old) { const p = (await loadPlans()).find(x => Number(x.id) === Number(old[1])); if (p) { plan = {src: `media/${encodeURIComponent(p.filename)}`, w: Number(p.img_w), h: Number(p.img_h), t: p.transform}; const n = [p.title, p.year_text].filter(Boolean).join(', '); if (planSeen(plan, fr)) credits.push([n, '']); else { plan = null; credits.push([T('« {n} » ne couvre pas cet endroit.', {n}), '']); } } }
        else if (bg !== 'none' && bg !== 'white' && (!off || kept(bg))) {
            images = baseTiles(bg, fr);
            if (images.length) { // l'attribution exacte : celle que le fond donne lui-même, celles de ses tuiles ; sinon au moins son nom
                const own = ownBg(bg)?.attribution, src = ext.fondsLibres?.sourcesOf?.(images.map(t => t.src)) || []; [].concat(own || []).forEach(a => credits.push([T(a), '']));
                (src.length ? src : [bg]).map(attrOf).filter(Boolean).forEach(([a, ...x]) => credits.push([T(a), ...x])); if (!credits.length) credits.push([T('Fond : {n}', {n: bgName(bg)}), '']);
            }
        }
        if ((st.nei || bg === 'white') && bg !== 'none' && !off) cad = C().cadTiles(fr);
        if (cad.length || list.some(p => p.geometry)) credits.push([T(C().ATTR), '']);
        return {fr, credits, svg: draw(list, fr, {st, images, cad, plan, id, title: g.name, col: p => colorOf(p, st, hand, items), label: p => labelOf(p, st), pale: p => st.gone && !st.year && !!p.mine?.to})};
    }
    const bgName = bg => { const s = document.createElement('select'); s.innerHTML = A().mapBackgroundSelectHtml(bg); return s.selectedOptions[0]?.textContent || bg; };
    const creditHtml = c => c.map(([t, u, warn]) => (warn ? '⚠️ ' : '') + (u ? UI().extLink(u, t) : esc(t))).join(' · ');

    /* ═════════ Le bloc ═════════ */
    const nf = n => Number(n).toLocaleString(document.documentElement.lang || 'fr');
    function sumHtml(list, st) {
        const t = total(list), m2 = `${nf(t.m2)} m²`; if (!list.length) return '';
        const more = [t.none ? T('{n} sans surface connue', {n: t.none}) : '', st.year && t.undated ? T('{n} sans date', {n: t.undated}) : ''].filter(Boolean);
        return `<p class="cadb-sum"><b>${esc(m2)}</b> <small class="muted">${esc([st.year ? T('au total, en {y}', {y: st.year}) : T('au total, toutes époques confondues'), ...more].join(' · '))}</small></p>`;
    }
    const FAR = () => T('Ces parcelles sont loin les unes des autres : l’app les montre par des points. « Une carte par commune » les montre en vrai.');
    /** le contenu du bloc (les cartes se remplissent toutes seules quand elles arrivent à l'écran) ; set : les réglages (l'aperçu de la fenêtre donne les siens) */
    function bodyHtml(pid, items, set, {preview = false} = {}) {
        const {style: st, fiche: fi, hand} = set, list = pick(items, st, fi), G = groups(list, st, fi, T, items), RO = C().RO();
        const nowhere = st.lay !== 'none' ? list.filter(p => p.lat === null || p.lat === undefined).length : 0;
        const fig = g => `<figure class="cadb-m${fi.maps[g.key]?.wide ? ' is-wide' : ''}" data-cadb-key="${esc(g.key)}">${st.cap ? `<figcaption class="cadb-name">${esc(g.name)}</figcaption>` : ''}<div class="cadb-map" style="height:${Number(fi.maps[g.key]?.h || st.h)}px"></div>
            ${preview ? '' : `<button type="button" class="icon-button small cadb-more" data-cadb-more aria-haspopup="menu" aria-label="${esc(T('Cette carte : image, grande Carte…'))}">⋯</button>`}<small class="cadb-attr"></small></figure>`;
        const swatch = p => `<span class="cadb-sw${st.gone && !st.year && p.mine?.to ? ' is-gone' : ''}" style="background:${colorOf(p, st, hand, items)}" aria-hidden="true"></span>`;
        return `<div class="cadb" data-cadb="${Number(pid)}"${preview ? ' data-cadb-preview' : ''}><div class="cadb-far" hidden>${UI().notice('info', FAR())}</div>
            ${G.length ? `<div class="cadb-maps" style="--cadb-side:${st.side}">${G.map(fig).join('')}</div>` : ''}
            ${!list.length ? `<p class="muted">${esc(st.year ? T('Aucune parcelle en {y}.', {y: st.year}) : T('Toutes les parcelles sont cachées.'))}</p>` : st.leg || st.lay === 'none' ? `<div class="cad-pblock">${C().blockRows(list, {thumb: swatch})}</div>` : ''}
            ${st.sum ? sumHtml(list, st) : ''}${nowhere ? `<p class="muted cadb-note">${esc(T('{n} sans contour ni position : dans la liste seulement.', {n: nowhere}))}</p>` : ''}
            ${preview ? '' : `<div class="cadb-acts">${RO ? '' : `<button type="button" class="button small secondary" data-cadb-set>${esc(T('⚙️ Cartes et couleurs'))}</button>`}<button type="button" class="button small secondary" data-cadb-print>🖨 ${esc(T('Imprimer'))}</button></div>`}</div>`;
    }
    const title0 = items => (items.every(it => it.mine?.primary || /propri|usufr|héritier/i.test(it.mine?.role || '')) ? '🗺 Propriétaire de…' : '🗺 Parcelles du cadastre');
    /** pour ext.personBlocks.parcels : {title, count, body} */
    function html(detail) {
        const pid = Number(detail.person.id), items = detail.heritage.parcels, set = readAll(pid), now = items.map(p => `${p.id} ${p.updated_at}`).join();
        if (seenAt.get(pid) !== now) { seenAt.set(pid, now); geoms.delete(pid); } // la liste a changé (un autre onglet, un autre appareil) : les contours sont relus
        return {title: set.style.title ? `🗺 ${set.style.title}` : title0(items), count: pick(items, set.style, set.fiche).length, body: bodyHtml(pid, items, set)};
    }

    /* — dessiner quand la carte est à l'écran — */
    let nid = 0;
    const live = new WeakMap(); // bloc → {items, set} : l'aperçu de la fenêtre
    async function fill(fig, force = false) {
        const box = fig.querySelector('.cadb-map'), root = fig.closest('.cadb'); if (!box || !root) return;
        const W = Math.round(box.clientWidth); if (W < 40 || (!force && fig.dataset.w === String(W))) return;
        fig.dataset.w = String(W); const turn = fig.cadbTurn = (fig.cadbTurn || 0) + 1, pid = Number(root.dataset.cadb);
        try {
            const own = live.get(root), items = own?.items || await load(pid), set = own?.set || readAll(pid);
            const g = groups(pick(items, set.style, set.fiche), set.style, set.fiche, T, items).find(x => x.key === fig.dataset.cadbKey); if (!g) return;
            const r = await mapSvg(g, W, set, items, `cadb${++nid}`); if (turn !== fig.cadbTurn) return;
            if (!r) { box.innerHTML = `<p class="muted cadb-none">${esc(T('Aucun contour connu pour ces parcelles.'))}</p>`; return; }
            box.innerHTML = r.svg; fig.cadbFrame = r.fr; fig.cadbCredits = r.credits;
            fig.querySelector('.cadb-attr').innerHTML = creditHtml(r.credits); fig.dataset.far = r.fr.far ? '1' : '';
            root.querySelector('.cadb-far').hidden = !root.querySelector('[data-far="1"]');
        } catch (e) { fig.dataset.w = ''; if (turn === fig.cadbTurn) box.innerHTML = UI().notice('error', e.message); }
    }
    // une image qui ne vient pas (plan absent, tuile sans repli) : rien plutôt qu'un cadre cassé
    document.addEventListener('error', e => { const im = e.target; if (im?.tagName?.toLowerCase() === 'image' && im.closest?.('.cadb-map')) { const was = im.getAttribute('href'); setTimeout(() => { if (im.getAttribute('href') === was) im.remove(); }, 0); } }, true); // app.js met d'abord la tuile hors ligne à la place
    const see = new IntersectionObserver(L => L.forEach(x => { if (x.isIntersecting) { x.target.cadbSeen = true; fill(x.target); } }), {rootMargin: '200px', scrollMargin: '200px'});
    const size = new ResizeObserver(L => L.forEach(x => { const f = x.target.closest('.cadb-m'); if (f?.cadbSeen) requestAnimationFrame(() => fill(f)); }));
    const watch = fig => { if (fig.cadbOn) return; fig.cadbOn = true; see.observe(fig); size.observe(fig.querySelector('.cadb-map')); };
    const scan = r => { if (r.matches?.('.cadb-m')) watch(r); r.querySelectorAll?.('.cadb-m').forEach(watch); };
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); }))).observe(document.documentElement, {childList: true, subtree: true});
    window.addEventListener('beforeprint', () => document.querySelectorAll('.cadb-m').forEach(f => fill(f)));

    /** l'aperçu de la fenêtre : le bloc avec des réglages pas encore gardés */
    function paint(host, pid, items, set) { host.innerHTML = bodyHtml(pid, items, set, {preview: true}); live.set(host.firstElementChild, {items, set}); }
    /** le bloc, redessiné sur place (sans relire la fiche) : sur la fiche ouverte, et dans un widget du tableau de bord */
    async function redraw(pid) {
        const all = () => [...document.querySelectorAll(`.cadb[data-cadb="${Number(pid)}"]:not([data-cadb-preview])`)]; if (!all().length) return;
        const d = A().state.currentPerson, items = Number(d?.person?.id) === Number(pid) && d.heritage?.parcels?.length ? d.heritage.parcels : await load(pid).catch(() => []); if (!items.length) return;
        const r = html({person: {id: pid}, heritage: {parcels: items}}), w = A().personBlockSettings(pid, 'human').widths?.parcels;
        all().forEach(old => {
            const sec = old.closest('.person-page [data-pblock="parcels"]'), h = sec?.querySelector('.card-title h3'); old.outerHTML = r.body;
            if (h) h.innerHTML = `${esc(T(r.title))} <small>(${r.count})</small>`; if (sec && w) sec.className = sec.className.replace(/\bspan-\d+\b/, `span-${w}`);
        });
    }

    /* ═════════ Image, impression, grande Carte, atelier ═════════ */
    const dataUrl = async src => { const r = await fetch(src, /^https:/.test(src) ? {mode: 'cors', referrerPolicy: 'no-referrer'} : {}); if (!r.ok) throw new Error('image'); const b = await r.blob(); return new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = ko; f.readAsDataURL(b); }); };
    /** une carte seule, prête à garder : son nom, les images copiées dedans, l'attribution écrite dessous. missing : les tuiles qu'on n'a pas pu copier */
    async function standalone(fig) {
        await fill(fig); const svg = fig.querySelector('.cadb-map svg'); if (!svg) throw new Error(T('Aucune carte à sortir.'));
        const c = svg.cloneNode(true), W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height, name = fig.querySelector('.cadb-name')?.textContent || '', top = name ? 30 : 0; let missing = 0;
        c.querySelectorAll('[data-cad-bopen]').forEach(n => n.removeAttribute('data-cad-bopen'));
        await Promise.all([...c.querySelectorAll('image')].map(async im => { try { im.setAttribute('href', await dataUrl(im.getAttribute('href').replace(/#.*$/, ''))); } catch (_) { missing++; im.remove(); } }));
        const lines = [], max = Math.max(20, Math.floor((W - 16) / 5.2)); // l'attribution entière, sur autant de lignes qu'il faut
        (fig.cadbCredits || []).map(x => x[0]).join(' · ').split(' ').forEach(w => { const l = lines[lines.length - 1]; if (l !== undefined && (l + ' ' + w).length <= max) lines[lines.length - 1] = l + ' ' + w; else lines.push(w); });
        const full = H + top + lines.length * 13 + 8;
        return {W, H: full, name, missing, credit: (fig.cadbCredits || []).map(x => x[0]).join(' · '), svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${full}" width="${W}" height="${full}"><rect width="${W}" height="${full}" fill="#ffffff"/>${name ? `<text x="8" y="21" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="16" fill="#111111">${esc(name)}</text>` : ''}
            <svg x="0" y="${top}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${new XMLSerializer().serializeToString(c).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>${lines.map((l, i) => `<text x="8" y="${top + H + 14 + i * 13}" font-family="Inter, system-ui, sans-serif" font-size="10" fill="#444444">${esc(l)}</text>`).join('')}</svg>`};
    }
    const warnMissing = n => { if (n) A().toast(T('Une partie du fond n’a pas pu être copiée : la carte est faite sans elle.')); };
    async function saveImage(fig) {
        const s = await standalone(fig), cv = await ext.v2bToLayout.svgToCanvas(s.svg, s.W * 3, s.H * 3), b = await new Promise(r => cv.toBlob(r, 'image/png')), a = document.createElement('a');
        a.href = URL.createObjectURL(b); a.download = `${(s.name || T('Parcelles')).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60)}.png`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); warnMissing(s.missing);
    }
    async function toLayout(fig) { const s = await standalone(fig), cv = await ext.v2bToLayout.svgToCanvas(s.svg, s.W * 3, s.H * 3); warnMissing(s.missing); await ext.v2bToLayout.image({src: cv.toDataURL('image/jpeg', .92), title: s.name || T('Parcelles'), caption: s.credit, w: s.W, h: s.H}); }
    async function toMap(fig) {
        await fill(fig); const fr = fig.cadbFrame; if (!fr) return; const v = viewOf(fr), S = A().state;
        S.mapCenter = {lat: v.lat, lon: v.lon}; S.mapZoom = Math.max(3, Math.min(19, Math.round(v.z))); S.mapKeepCenter = true; S.cadLayer = true; A().setModule('carte');
    }
    async function print(root) {
        const parts = []; let miss = 0; for (const f of root.querySelectorAll('.cadb-m')) { try { const s = await standalone(f); miss += s.missing; parts.push(`<div class="m">${s.svg}</div>`); } catch (_) { /* une carte sans contour : la liste suffit */ } }
        const card = root.closest('.card'), p = A().state.currentPerson?.person, named = Number(p?.id) === Number(root.dataset.cadb) && Number(p.is_private) !== 1 && p.living_status !== 'living'; // une personne vivante ou confidentielle n'est jamais nommée sur le papier
        const head = [card?.querySelector('h3')?.textContent.trim() || T('Parcelles'), named ? A().personName(p) : ''].filter(Boolean).join(' — ');
        const rows = [...root.querySelectorAll('.cad-pblock .cadb-sw')].map(sw => { const row = sw.closest('.ui-row') || sw.parentElement.parentElement; return `<li><i style="background:${sw.style.background}"></i>${esc(row.innerText.replace(/\s*\n\s*/g, ' · '))}</li>`; }).join('');
        warnMissing(miss);
        await UI().openPrintDialog({title: head, key: 'parcelles', photos: false, html: () => `<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(head)}</title><style>body{font:13px/1.45 Inter,system-ui,sans-serif;margin:12mm;color:#111}h1{font-size:20px;margin:0 0 10px}.m{break-inside:avoid;margin:0 0 12px}.m>svg{width:100%;height:auto;border:1px solid #111}ul{list-style:none;padding:0;margin:0}li{padding:4px 0;border-bottom:1px solid #bbb;break-inside:avoid}i{display:inline-block;width:12px;height:12px;border:1px solid #111;margin-right:8px;print-color-adjust:exact;-webkit-print-color-adjust:exact}</style></head><body><h1>${esc(head)}</h1>${parts.join('')}<ul>${rows}</ul><p>${esc(root.querySelector('.cadb-sum')?.innerText || '')}</p></body></html>`});
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-cadb-more], [data-cadb-set], [data-cadb-print]'); if (!b) return;
        const root = b.closest('.cadb'), fig = b.closest('.cadb-m'), run = f => () => Promise.resolve(f()).catch(err => A().toast(err.message, 'error')), RO = C().RO();
        if (b.matches('[data-cadb-set]')) { if (!RO) ext.cadastreBlocReglages?.open(Number(root.dataset.cadb)); return; }
        if (b.matches('[data-cadb-print]')) { b.disabled = true; run(() => print(root))().finally(() => { b.disabled = false; }); return; }
        UI().menuAt(b, [{icon: '⤓', label: T('Garder l’image de cette carte'), run: run(() => saveImage(fig))},
            ...(C().GUEST() ? [] : [{icon: '🗺', label: T('Ouvrir sur la grande Carte'), run: run(() => toMap(fig))}]),
            ...(RO ? [] : [{icon: '📐', label: T('Améliorer dans l’atelier de mise en page'), run: run(() => toLayout(fig))}, {icon: '⚙️', label: T('Cartes et couleurs…'), run: () => ext.cadastreBlocReglages?.open(Number(root.dataset.cadb))}])], {title: fig.querySelector('.cadb-name')?.textContent || T('Cette carte')});
    });

    ext.cadastreBloc = {...core, KEY, HAND, ficheKey, read, write, readAll, load, loadPlans, html, paint, fill, redraw, standalone, saveImage, print, title0, bgName};
})();
