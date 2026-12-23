/* LCNDA — 📄 Carte à dessiner : le PDF VECTORIEL avec calques (maquette validée : docs/design/cartes-separees-qgis.html, fonction 38).
 *  Lit le SVG d'une carte (ou d'une page de cartes, d'un atlas) et écrit un PDF de vrais traits et de vrais textes : net à toute taille,
 *  textes qui se cherchent et se copient, un calque PDF (à allumer ou éteindre dans le lecteur) par calque de la carte.
 *  · bibliothèque : pdf-lib (MIT, assets/vendor/pdf-lib), déjà dans l'app ; polices : Carte LCNDA Sans et Serif (SIL OFL 1.1, assets/fonts/carte-lcnda),
 *    incorporées ; couleurs sRGB (profil de heritage-layout-pdfa.js). Ce n'est PAS un PDF/A : pour l'archivage, l'atelier de mise en page le fait ;
 *  · ce qui n'existe pas en PDF (flou, halo flou, papier granuleux, carte de chaleur) devient une image de son cadre seulement (288 points par pouce, 150 au-delà de 40 pages),
 *    faite une fois pour tout le document ; trop grande, elle est refaite plus petite ; impossible, la forme est dessinée sans son effet. Le rapport le dit toujours.
 *  API : window.LCNDA_EXT.carteSortiesPdf = {build(pages, opts) → {bytes, report}, parseSvg, parsePath, readTtf}
 *    pages = [{svg, w, h (px de la carte), pt: [largeur, hauteur] en points ou null}] ;
 *    opts = {PDFLib, fonts: {sans, sansB, sansI, sansBI, serif, serifB, serifI, serifBI : Uint8Array}, layers: [{id, name, group}], raster(svg, w, h, échelle) → Promise<Uint8Array PNG>,
 *            title, icc: Uint8Array|null, progress(i, n), cancel() → bool}
 *    report = {layers, images: [phrases], chars: nombre de caractères sans dessin}
 *  Essai : tests/test-carte-styles-sorties.js (sans navigateur : raster absent → la forme est dessinée sans son effet, et c'est dit).
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const n3 = v => { const r = Math.round(v * 1000) / 1000; return Object.is(r, -0) || !Number.isFinite(r) ? '0' : String(r).includes('e') ? r.toFixed(3) : String(r); };
    const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"};
    const unesc = s => (s.includes('&') ? s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(Math.min(0x10FFFF, e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) || 32) : ENT[e] ?? m)) : s);

    /* ═════════ lire le SVG (celui que l'app vient d'écrire) ═════════ */
    function parseSvg(src) {
        const top = {name: '#', attrs: {}, kids: []}, st = [top], re = /<!--[\s\S]*?-->|<\/([\w:-]+)\s*>|<([\w:-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)|</g; let m;
        while ((m = re.exec(src))) {
            if (m[5] != null) { st[st.length - 1].kids.push({text: unesc(m[5])}); continue; }
            if (m[1]) { for (let i = st.length - 1; i > 0; i--) if (st[i].name === m[1]) { st[i].end = m.index + m[0].length; st.length = i; break; } continue; }
            if (!m[2]) continue; const attrs = {}; for (const a of m[3].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = unesc(a[2] ?? a[3]);
            const e = {name: m[2], attrs, kids: [], start: m.index, end: m.index + m[0].length}; st[st.length - 1].kids.push(e); if (!m[4]) st.push(e);
        }
        return top.kids.find(k => k.name === 'svg') || top;
    }
    /** un tracé SVG → [['M', x, y] | ['L', x, y] | ['C', x1, y1, x2, y2, x, y] | ['Z']], tout en absolu */
    function parsePath(d) {
        const tk = String(d || '').match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [], out = []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, last = '';
        const N = () => Number(tk[i++]); const isN = () => i < tk.length && !/^[a-z]$/i.test(tk[i]);
        while (i < tk.length) {
            if (!isN()) c = tk[i++]; else if (c === 'M') c = 'L'; else if (c === 'm') c = 'l'; if (!c) break; const r = c === c.toLowerCase(), C = c.toUpperCase(), ox = r ? x : 0, oy = r ? y : 0;
            if (C === 'Z') { out.push(['Z']); x = sx; y = sy; last = C; if (isN()) break; continue; } if (!isN()) break;
            if (C === 'M') { x = ox + N(); y = oy + N(); sx = x; sy = y; out.push(['M', x, y]); }
            else if (C === 'L') { x = ox + N(); y = oy + N(); out.push(['L', x, y]); } else if (C === 'H') { x = ox + N(); out.push(['L', x, y]); } else if (C === 'V') { y = oy + N(); out.push(['L', x, y]); }
            else if (C === 'C' || C === 'S') { let a, b; if (C === 'C') { a = ox + N(); b = oy + N(); } else { const s = 'CS'.includes(last) && last; a = s ? 2 * x - px : x; b = s ? 2 * y - py : y; } px = ox + N(); py = oy + N(); x = ox + N(); y = oy + N(); out.push(['C', a, b, px, py, x, y]); }
            else if (C === 'Q' || C === 'T') { let a, b; if (C === 'Q') { a = ox + N(); b = oy + N(); } else { const s = 'QT'.includes(last) && last; a = s ? 2 * x - px : x; b = s ? 2 * y - py : y; } const x0 = x, y0 = y; x = ox + N(); y = oy + N(); px = a; py = b; out.push(['C', x0 + 2 / 3 * (a - x0), y0 + 2 / 3 * (b - y0), x + 2 / 3 * (a - x), y + 2 / 3 * (b - y), x, y]); }
            else if (C === 'A') { const rx = N(), ry = N(), ph = N(), la = N(), sw = N(), x0 = x, y0 = y; x = ox + N(); y = oy + N(); arc(out, x0, y0, rx, ry, ph, la, sw, x, y); }
            else break; last = C;
        }
        return out;
    }
    function arc(out, x1, y1, rx, ry, ph, la, sw, x2, y2) {
        rx = Math.abs(rx); ry = Math.abs(ry); if (!rx || !ry || (x1 === x2 && y1 === y2)) { out.push(['L', x2, y2]); return; }
        const a = ph * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, xp = co * dx + si * dy, yp = -si * dx + co * dy; const l = xp * xp / (rx * rx) + yp * yp / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
        const q = Math.max(0, (rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp) / (rx * rx * yp * yp + ry * ry * xp * xp)), k = (la === sw ? -1 : 1) * Math.sqrt(q), cxp = k * rx * yp / ry, cyp = -k * ry * xp / rx, cx = co * cxp - si * cyp + (x1 + x2) / 2, cy = si * cxp + co * cyp + (y1 + y2) / 2;
        const t1 = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx); let dt = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - t1; if (sw && dt < 0) dt += 2 * Math.PI; if (!sw && dt > 0) dt -= 2 * Math.PI;
        const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9)), s = dt / n, h = 4 / 3 * Math.tan(s / 4), P = (u, v) => [cx + co * rx * u - si * ry * v, cy + si * rx * u + co * ry * v];
        for (let i = 0; i < n; i++) { const a0 = t1 + i * s, a1 = a0 + s, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1); out.push(['C', ...P(c0 - h * s0, s0 + h * c0), ...P(c1 + h * s1, s1 - h * c1), ...(i === n - 1 ? [x2, y2] : P(c1, s1))]); }
    }
    const K = .5522847498, ell = (cx, cy, rx, ry) => [['M', cx + rx, cy], ['C', cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry], ['C', cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy], ['C', cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry], ['C', cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy], ['Z']];
    const pathOps = segs => segs.map(s => (s[0] === 'Z' ? 'h' : s.slice(1).map(n3).join(' ') + (s[0] === 'M' ? ' m' : s[0] === 'L' ? ' l' : ' c'))).join('\n');

    /* ═════════ matrices et couleurs ═════════ */
    const ID = [1, 0, 0, 1, 0, 0], mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]; // m ∘ n
    function transform(s) {
        let m = ID; for (const t of String(s || '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) { const a = t[2].split(/[\s,]+/).filter(Boolean).map(Number); let n = ID;
            if (t[1] === 'translate') n = [1, 0, 0, 1, a[0] || 0, a[1] || 0]; else if (t[1] === 'scale') n = [a[0], 0, 0, a[1] ?? a[0], 0, 0]; else if (t[1] === 'matrix' && a.length === 6) n = a; else if (t[1] === 'skewX') n = [1, 0, Math.tan(a[0] * Math.PI / 180), 1, 0, 0]; else if (t[1] === 'skewY') n = [1, Math.tan(a[0] * Math.PI / 180), 0, 1, 0, 0];
            else if (t[1] === 'rotate') { const r = a[0] * Math.PI / 180, c = Math.cos(r), i = Math.sin(r); n = [c, i, -i, c, 0, 0]; if (a.length > 2) n = mul(mul([1, 0, 0, 1, a[1], a[2]], n), [1, 0, 0, 1, -a[1], -a[2]]); } m = mul(m, n); }
        return m;
    }
    const NAMED = {black: '#000000', white: '#ffffff', red: '#ff0000', gray: '#808080', grey: '#808080', silver: '#c0c0c0', yellow: '#ffff00', blue: '#0000ff', green: '#008000'};
    function color(c) { let s = String(c || '').trim().toLowerCase(); if (!s || s === 'none' || s === 'transparent') return null; s = NAMED[s] || s; let m = /^#([0-9a-f]{3})$/.exec(s); if (m) s = '#' + [...m[1]].map(x => x + x).join(''); m = /^#([0-9a-f]{6})/.exec(s); if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255); m = /^rgba?\(([^)]+)\)/.exec(s); if (m) return m[1].split(/[\s,/]+/).slice(0, 3).map(v => Math.min(1, Number(v) / 255)); return [0, 0, 0]; }

    /* ═════════ les polices TrueType ═════════ */
    function readTtf(bytes) {
        const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tb = {}; for (let i = 0, n = v.getUint16(4); i < n; i++) { const o = 12 + i * 16; tb[String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3])] = v.getUint32(o + 8); }
        const upm = v.getUint16(tb.head + 18), box = [0, 1, 2, 3].map(i => v.getInt16(tb.head + 36 + i * 2)), asc = v.getInt16(tb.hhea + 4), desc = v.getInt16(tb.hhea + 6), nh = v.getUint16(tb.hhea + 34), ng = v.getUint16(tb.maxp + 4), adv = g => v.getUint16(tb.hmtx + 4 * Math.min(g, nh - 1));
        let sub = 0; for (let i = 0, n = v.getUint16(tb.cmap + 2); i < n; i++) { const o = tb.cmap + 4 + i * 8, a = tb.cmap + v.getUint32(o + 4); if (v.getUint16(a) === 4) sub = a; }
        const cmap = new Map(); if (sub) { const sc = v.getUint16(sub + 6) / 2; for (let i = 0; i < sc; i++) { const e = v.getUint16(sub + 14 + i * 2), s = v.getUint16(sub + 16 + sc * 2 + i * 2), dl = v.getInt16(sub + 16 + sc * 4 + i * 2), ra = sub + 16 + sc * 6 + i * 2, ro = v.getUint16(ra); for (let c = s; c <= e && c !== 0xFFFF; c++) { let g = ro ? v.getUint16(ra + ro + (c - s) * 2) : c; if (g || !ro) g = (g + dl) & 0xFFFF; if (g) cmap.set(c, g); } } }
        const angle = v.getInt32(tb.post + 4) / 65536; return {bytes, upm, box, asc, desc, ng, adv, cmap, angle, width: g => adv(g) / upm};
    }

    /* ═════════ l'écriture ═════════ */
    const INHERIT = ['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'paint-order', 'dominant-baseline', 'visibility'];
    const styleOf = a => { const o = {...a}; for (const p of String(a.style || '').split(';')) { const i = p.indexOf(':'); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).replace(/!important/, '').trim(); } return o; };
    const URL_RE = /^url\(["']?#([^"')]+)["']?\)/;
    async function build(pages, o = {}) {
        const P = o.PDFLib || root.PDFLib, doc = await P.PDFDocument.create(), cx = doc.context, N = s => P.PDFName.of(s), report = {layers: [], images: [], chars: 0}, once = new Set(), say = t => { if (!once.has(t)) { once.add(t); report.images.push(t); } };
        const fonts = {}, ttf = {}; const fontKey = (fam, w, it) => { const f = String(fam || '').toLowerCase(), last = f.split(',').pop().trim(), sans = /sans|system-ui|arial|helvet|verdana|roboto|inter|open|lato|mono|segoe/.test(f) && last !== 'serif' || /sans-serif|monospace|system-ui/.test(last); return (sans ? 'sans' : 'serif') + (Number(w) >= 600 || w === 'bold' ? 'B' : '') + (it === 'italic' || it === 'oblique' ? 'I' : ''); };
        const fontOf = k => { if (fonts[k]) return fonts[k]; const by = o.fonts?.[k] || o.fonts?.[k.replace(/[BI]+$/, '')]; if (!by) throw new Error(T('Police du PDF introuvable : {k}', {k})); const t = ttf[k] = readTtf(by); return (fonts[k] = {t, name: 'F' + (Object.keys(fonts).length + 1), ref: cx.nextRef(), used: new Map(), k}); };
        const ocgs = new Map(), ocgOf = (id, name) => { if (!ocgs.has(id)) { ocgs.set(id, {name: 'OC' + ocgs.size, label: name, ref: cx.register(cx.obj({Type: 'OCG', Name: P.PDFHexString.fromText(name)}))}); report.layers.push(name); } return ocgs.get(id); };
        const layerNames = new Map((o.layers || []).map(L => [String(L.id), L])); const imgs = new Map(), shots = new Map(), asImage = new Map(), stopped = () => Object.assign(new Error(T('Arrêté.')), {cancelled: true}); // shots : les morceaux déjà faits en image ; asImage : raison → points par pouce, au pire

        async function page(pg) {
            const svg = pg.svg, tree = parseSvg(svg), byId = new Map(), rules = []; (function walk(e) { if (e.attrs?.id) byId.set(e.attrs.id, e); if (e.name === 'style') for (const m of (e.kids[0]?.text || '').matchAll(/\.([\w-]+)\s+\*\s*\{([^}]*)\}/g)) rules.push([m[1], styleOf({style: m[2]})]); (e.kids || []).forEach(walk); })(tree);
            const vb = String(tree.attrs.viewBox || '').split(/[\s,]+/).map(Number), W = pg.w || vb[2] || 1000, H = pg.h || vb[3] || 700, [pw, ph] = pg.pt || [W * .75, H * .75], pdfPage = doc.addPage([pw, ph]), base = [pw / W, 0, 0, -ph / H, 0, ph];
            const styles = [...svg.matchAll(/<style[\s>][\s\S]*?<\/style>/g)].map(m => m[0]), isGrad = v => { const m = URL_RE.exec(v || ''); return !!m && /Gradient$/.test(byId.get(m[1])?.name || ''); };
            const hasGrad = e => { const a = styleOf(e.attrs || {}); return isGrad(a.fill) || isGrad(a.stroke) || (e.kids || []).some(hasGrad); };
            const mkRes = () => ({font: new Map(), gs: new Map(), xo: new Map(), pat: new Map(), oc: new Map()});
            const resDict = r => { const d = {}, add = (k, m) => { if (m.size) d[k] = Object.fromEntries([...m].map(([a, b]) => [a, b])); }; add('Font', r.font); add('ExtGState', r.gs); add('XObject', r.xo); add('Pattern', r.pat); add('Properties', r.oc); return cx.obj(d); };
            const gs = (r, f, s, bm) => { if (f >= 1 && s >= 1 && !bm) return ''; const k = `G${Math.round(f * 1000)}_${Math.round(s * 1000)}${bm ? '_' + bm : ''}`; if (!r.gs.has(k)) r.gs.set(k, cx.obj({Type: 'ExtGState', ca: f, CA: s, ...(bm ? {BM: bm} : {})})); return `/${k} gs\n`; };
            const BM = {multiply: 'Multiply', screen: 'Screen', overlay: 'Overlay', darken: 'Darken', lighten: 'Lighten', 'soft-light': 'SoftLight', 'hard-light': 'HardLight', luminosity: 'Luminosity', color: 'Color', difference: 'Difference', exclusion: 'Exclusion', hue: 'Hue', saturation: 'Saturation', 'color-dodge': 'ColorDodge', 'color-burn': 'ColorBurn'};

            async function pattern(id, r, ctm) { // un motif → PDF « tiling pattern », dans l'espace du dessin
                const e = byId.get(id); if (!e || e.name !== 'pattern') return null; const w = Number(e.attrs.width) || 1, h = Number(e.attrs.height) || 1, m = mul(ctm, transform(e.attrs.patternTransform)), key = `P${id.replace(/\W/g, '_')}_${m.map(v => Math.round(v * 100)).join('_').replace(/-/g, 'm')}`; if (r.pat.has(key)) return key;
                const r2 = mkRes(); let c = ''; for (const k of e.kids) if (k.name) c += await draw(k, {}, ID, r2, null); r.pat.set(key, cx.register(cx.flateStream(c, {Type: 'Pattern', PatternType: 1, PaintType: 1, TilingType: 1, BBox: [0, 0, w, h], XStep: w, YStep: h, Matrix: m, Resources: resDict(r2)}))); return key;
            }
            /** les couleurs d'une forme : {pre, op (f, S, B…)} */
            async function paint(a, r, ctm, evenodd, noFill) {
                const op = Number(a.opacity ?? 1), fo = Number(a['fill-opacity'] ?? 1) * op, so = Number(a['stroke-opacity'] ?? 1) * op, sw = Number.parseFloat(a['stroke-width'] ?? 1); let pre = '', f = false, s = false; const one = async (v, stroke) => { const m = URL_RE.exec(v || ''); if (m) { const k = await pattern(m[1], r, ctm); if (k) { pre += stroke ? `/Pattern CS /${k} SCN\n` : `/Pattern cs /${k} scn\n`; return true; } return false; } const c = color(v); if (!c) return false; pre += c.map(n3).join(' ') + (stroke ? ' RG\n' : ' rg\n'); return true; };
                if (!noFill) f = fo > 0 && await one(a.fill ?? '#000', false); if (a.stroke && sw > 0 && so > 0) s = await one(a.stroke, true);
                if (s) { pre += `${n3(sw)} w ${{round: 1, square: 2}[a['stroke-linecap']] || 0} J ${{round: 1, bevel: 2}[a['stroke-linejoin']] || 0} j\n`; const ds = String(a['stroke-dasharray'] || '').split(/[\s,]+/).map(Number).filter(Number.isFinite); if (ds.length && ds.some(x => x > 0)) pre += `[${ds.map(n3).join(' ')}] 0 d\n`; }
                pre = gs(r, f ? fo : 1, s ? so : 1, BM[a['mix-blend-mode']] || '') + pre; return {pre, f, s, op: f && s ? (evenodd ? 'B*' : 'B') : f ? (evenodd ? 'f*' : 'f') : s ? 'S' : ''};
            }
            async function image(bytes, png) { const k = `${png}:${stamp(bytes)}`; if (!imgs.has(k)) imgs.set(k, png ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)); return imgs.get(k); }
            /** la chaîne des déplacements depuis la page, avec le cadre visible (`box`, en pixels de la page) */
            const grow = (chain, m, box) => Object.assign([...chain, m], {box: box || chain.box});
            /** seulement les définitions dont ce morceau a besoin (filtres, dégradés, motifs…), et ce dont elles ont besoin à leur tour */
            const defsOf = src => { const out = new Map(); (function go(s) { for (const m of s.matchAll(/(?:url\(["']?|href=["'])#([^"')]+)/g)) { const d = byId.get(m[1]); if (!d || out.has(m[1])) continue; const t = svg.slice(d.start, d.end); out.set(m[1], t); go(t); } })(src); return [...out.values()].join(''); };
            /** la place d'un texte simple, largement comptée ; null : on ne sait pas (texte le long d'un tracé) */
            const textBox = (e, a) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; let x = Number.parseFloat(a.x) || 0, y = Number.parseFloat(a.y) || 0, len = 0, ok = true; (function walk(k, sz) { if (k.text != null) { len += k.text.length * sz * 1.25; const w = len + 2 * sz; b[0] = Math.min(b[0], x - w); b[2] = Math.max(b[2], x + w); b[1] = Math.min(b[1], y - 2 * sz); b[3] = Math.max(b[3], y + 1.2 * sz); return; } if (k.name === 'textPath') { ok = false; return; } const s = k === e ? a : styleOf(k.attrs), z = Number.parseFloat(s['font-size']) || sz, ls = Number.parseFloat(s['letter-spacing']) || 0, em = v => (/em$/.test(v || '') ? Number.parseFloat(v) * z : Number.parseFloat(v) || 0); if (k !== e) { if (k.attrs.x != null) { x = Number.parseFloat(k.attrs.x) || 0; len = 0; } if (k.attrs.y != null) y = Number.parseFloat(k.attrs.y) || 0; } x += em(k.attrs.dx); y += em(k.attrs.dy); k.kids.forEach(q => walk(q, z + Math.max(0, ls))); })(e, Number.parseFloat(a['font-size']) || 16); return ok && b.every(Number.isFinite) ? b : null; };
            /** un morceau dessiné en image (effets impossibles en PDF) : son cadre seulement, transparent, à 288 points par pouce (150 si beaucoup de pages), la même image
             *  une seule fois pour tout le document → les ordres qui la posent ; '' : rien à voir ici ; null : impossible, le morceau est dessiné sans son effet */
            async function rasterize(e, chain, r, why, {inh = {}, force = null, near = null} = {}) {
                const M = chain.reduce(mul, ID), B = chain.box || [0, 0, W, H], f = near ? spread(M, near) : B, x0 = Math.floor(Math.max(B[0], f[0])), y0 = Math.floor(Math.max(B[1], f[1])), w = Math.ceil(Math.min(B[2], f[2])) - x0, h = Math.ceil(Math.min(B[3], f[3])) - y0; if (!(w > 0 && h > 0)) return '';
                const no = () => { say(T('{x} : dessiné sans son effet (image impossible ici)', {x: why})); return null; }; if (!o.raster) return no();
                const from = Object.entries(inh).filter(x => typeof x[1] === 'string').map(([k, v]) => ` ${k}="${escA(v)}"`).join(''), src = `<g${from}${force?.cls ? ` class="${escA(force.cls)}"` : ''}>${svg.slice(e.start, e.end)}</g>`, body = chain.reduceRight((s, c) => `<g transform="${`matrix(${c.map(v => +v.toFixed(5)).join(' ')})`}">${s}</g>`, src);
                const cls = new Set([...src.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/))), css = styles.filter(s => /@font-face/.test(s) || [...s.matchAll(/\.([A-Za-z_][\w-]*)/g)].some(m => cls.has(m[1]))).join('');
                const whole = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x0} ${y0} ${w} ${h}" width="${w}" height="${h}">${css}<defs>${defsOf(css + src)}</defs>${body}</svg>`, dpi = 72 * W / pw, best = Math.min(pages.length > 40 ? 150 / dpi : Math.max(3, 150 / dpi), 7000 / Math.max(w, h), Math.sqrt(2e7 / (w * h)));
                const key = `${w}x${h}:${stamp(sameIds(whole))}`; let got = shots.get(key); if (!got) { let png = null, sc = best * 2; for (let t = 0; t < 3 && !png; t++) { if (o.cancel?.()) throw stopped(); sc /= 2; try { png = await o.raster(whole, w, h, sc); } catch (_) { png = null; } } if (!png) return no(); try { got = {ref: (await image(png, true)).ref, dpi: sc * dpi}; } catch (_) { return no(); } shots.set(key, got); }
                asImage.set(why, Math.min(asImage.get(why) ?? Infinity, got.dpi)); let nm = [...r.xo].find(x => x[1] === got.ref)?.[0]; if (!nm) { nm = `R${r.xo.size}`; r.xo.set(nm, got.ref); }
                return `q ${invert(M).map(n3).join(' ')} cm ${n3(w)} 0 0 ${n3(-h)} ${n3(x0)} ${n3(y0 + h)} cm /${nm} Do Q\n`;
            }
            const useFont = (r, a) => { const f = fontOf(fontKey(a['font-family'], a['font-weight'], a['font-style'])); r.font.set(f.name, f.ref); return f; };
            const glyphs = (f, s) => { const out = []; for (const ch of s) { const c = ch.codePointAt(0); if (c === 0xFE0F || c === 0x200D) continue; const nc = c === 0x202F || c === 0x2009 ? 0xA0 : c, g = f.t.cmap.get(nc) || f.t.cmap.get(nc === 0xA0 ? 32 : nc) || 0; if (!g) report.chars++; else f.used.set(g, ch); out.push(g); } return out; };
            const wide = (f, gl, sz, ls) => gl.reduce((s, g) => s + f.t.width(g) * sz + ls, 0) - (gl.length ? ls : 0), hx = g => g.toString(16).padStart(4, '0');
            const missing = (e, a) => { let bad = false; (function w(x, st) { if (x.text != null) { const t = fontOf(fontKey(st['font-family'], st['font-weight'], st['font-style'])).t; for (const ch of x.text) { const c = ch.codePointAt(0); if (c > 32 && ![0xFE0F, 0x200D, 0x202F, 0x2009, 0xA0].includes(c) && !t.cmap.has(c)) bad = true; } return; } const s2 = x === e ? st : {...st, ...styleOf(x.attrs)}; if (x.name !== 'title') x.kids.forEach(k => w(k, s2)); })(e, a); return bad; };
            async function text(e, a, r, ctm) {
                const tp = e.kids.find(k => k.name === 'textPath'); if (tp) return textPath(e, tp, a, r, ctm);
                const runs = []; let x = Number.parseFloat(a.x) || 0, y = Number.parseFloat(a.y) || 0, dx0 = Number.parseFloat(e.attrs.dx) || 0; y += Number.parseFloat(e.attrs.dy) || 0; let chunk = {x: x + dx0, items: [], an: a['text-anchor']}; const chunks = [chunk];
                const em = (v, sz) => (/em$/.test(v || '') ? Number.parseFloat(v) * sz : Number.parseFloat(v) || 0);
                (function walk(k, st) { if (k.text != null) { const t = k.text.replace(/\s+/g, ' '); if (t && (t !== ' ' || chunk.items.length)) chunk.items.push({t, a: st, y}); return; } if (k.name === 'title') return; const s2 = k === e ? st : {...st, ...styleOf(k.attrs)}; if (k !== e) { if (k.attrs.y != null) y = Number.parseFloat(k.attrs.y); y += em(k.attrs.dy, Number.parseFloat(s2['font-size']) || 16); if (k.attrs.x != null) { chunk = {x: Number.parseFloat(k.attrs.x), items: [], an: s2['text-anchor']}; chunks.push(chunk); } if (k.attrs.dx) chunk.items.push({gap: em(k.attrs.dx, Number.parseFloat(s2['font-size']) || 16)}); } k.kids.forEach(q => walk(q, s2)); })(e, a);
                chunks.forEach(c => { let w = 0; c.items.forEach(it => { if (it.gap != null) { it.dx = w; w += it.gap; return; } it.sz = Number.parseFloat(it.a['font-size']) || 16; it.ls = Number.parseFloat(it.a['letter-spacing']) || 0; it.f = useFont(r, it.a); it.g = glyphs(it.f, it.t); it.dx = w; w += wide(it.f, it.g, it.sz, it.ls) + (it.g.length ? it.ls : 0); }); const sh = c.an === 'middle' ? -w / 2 : c.an === 'end' ? -w : 0; c.items.forEach(it => { if (it.g?.length) runs.push({...it, x: c.x + sh + it.dx}); }); });
                let out = ''; for (const run of runs) { const bl = run.a['dominant-baseline'], yy = run.y + (bl === 'middle' || bl === 'central' ? run.sz * .34 : bl === 'hanging' ? run.sz * .75 : 0); out += await glyphRun(run.a, r, ctm, run.f, run.sz, `${n3(run.ls)} Tc 1 0 0 -1 ${n3(run.x)} ${n3(yy)} Tm <${run.g.map(hx).join('')}> Tj`); }
                return out;
            }
            async function glyphRun(a, r, ctm, f, sz, ops) { // le contour d'abord (paint-order="stroke"), le remplissage par-dessus
                const p = await paint(a, r, ctm), t = m => `BT /${f.name} ${n3(sz)} Tf ${m} Tr ${ops} ET\n`; if (!p.op) return ''; return `q\n${p.pre}${p.s && String(a['paint-order'] || '').startsWith('stroke') ? t(1) + (p.f ? t(0) : '') : (p.f ? t(0) : '') + (p.s ? t(1) : '')}Q\n`;
            }
            async function textPath(e, tp, a0, r, ctm) {
                const a = {...a0, ...styleOf(tp.attrs)}, segs = parsePath(byId.get(String(tp.attrs.href || tp.attrs['xlink:href'] || '').slice(1))?.attrs.d), pts = flat(segs); if (pts.length < 2) return ''; const f = useFont(r, a), sz = Number.parseFloat(a['font-size']) || 16, ls = Number.parseFloat(a['letter-spacing']) || 0, dy = Number.parseFloat(e.attrs.dy) || 0; const str = (function s(k) { return k.text ?? k.kids.map(s).join(''); })(tp), g = glyphs(f, str), w = wide(f, g, sz, ls), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
                const L = cum[cum.length - 1], so = String(tp.attrs.startOffset || '0'); let d = /%$/.test(so) ? Number.parseFloat(so) / 100 * L : Number.parseFloat(so) || 0; const an = a['text-anchor']; if (an === 'middle') d -= w / 2; else if (an === 'end') d -= w;
                let ops = '', i = 1; for (const c of g) { const gw = f.t.width(c) * sz, m = d + gw / 2; if (m >= 0 && m <= L) { while (i < cum.length - 1 && cum[i] < m) i++; while (i > 1 && cum[i - 1] > m) i--; const p0 = pts[i - 1], p1 = pts[i], l = cum[i] - cum[i - 1] || 1, t = (m - cum[i - 1]) / l, co = (p1[0] - p0[0]) / l, si = (p1[1] - p0[1]) / l, px = p0[0] + (p1[0] - p0[0]) * t - co * gw / 2 - si * dy, py = p0[1] + (p1[1] - p0[1]) * t - si * gw / 2 + co * dy; ops += `${n3(co)} ${n3(si)} ${n3(si)} ${n3(-co)} ${n3(px)} ${n3(py)} Tm <${hx(c)}> Tj\n`; } d += gw + ls; }
                return ops ? glyphRun(a, r, ctm, f, sz, ops) : '';
            }
            async function marker(id, pts, end, a, r, ctm) {
                const e = byId.get(id); if (!e || pts.length < 2) return ''; const p = end ? pts[pts.length - 1] : pts[0]; let q = null; for (let i = 1; i < pts.length && !q; i++) { const c = end ? pts[pts.length - 1 - i] : pts[i]; if (Math.hypot(c[0] - p[0], c[1] - p[1]) > .01) q = c; } if (!q) return '';
                const v = (e.attrs.viewBox || '0 0 3 3').split(/[\s,]+/).map(Number), mw = Number(e.attrs.markerWidth) || 3, mh = Number(e.attrs.markerHeight) || 3, u = e.attrs.markerUnits === 'userSpaceOnUse' ? 1 : Number.parseFloat(a['stroke-width'] ?? 1), k = Math.min(mw / v[2], mh / v[3]) * u, rev = !end && e.attrs.orient === 'auto-start-reverse', ang = end ? Math.atan2(p[1] - q[1], p[0] - q[0]) : Math.atan2(q[1] - p[1], q[0] - p[0]) + (rev ? Math.PI : 0), c = Math.cos(ang) * k, s = Math.sin(ang) * k, m = mul([c, s, -s, c, p[0], p[1]], [1, 0, 0, 1, -(Number(e.attrs.refX) || 0), -(Number(e.attrs.refY) || 0)]);
                let out = `q ${m.map(n3).join(' ')} cm\n`; for (const x of e.kids) if (x.name) out += await draw(x, {}, mul(ctm, m), r, null); return out + 'Q\n';
            }
            async function draw(e, inh, ctm, r, chain, force) {
                if (!e.name || ['defs', 'title', 'desc', 'style', 'metadata', 'marker', 'pattern', 'filter', 'clipPath', 'symbol'].includes(e.name)) return ''; const own = styleOf(e.attrs), a = {}; INHERIT.forEach(k => { const v = own[k] ?? inh[k]; if (v != null) a[k] = v; }); if (own.display === 'none' || a.visibility === 'hidden') return ''; ['opacity', 'mix-blend-mode', 'x', 'y'].forEach(k => { if (own[k] != null) a[k] = own[k]; });
                const cls = String(own.class || '').split(/\s+/), hit = rules.find(x => cls.includes(x[0])); if (hit) force = {...force, ...hit[1], cls: `${force?.cls ? force.cls + ' ' : ''}${hit[0]}`}; if (force && e.name !== 'g' && e.name !== 'svg') Object.assign(a, force);
                const m = own.transform ? transform(own.transform) : null, c2 = m ? mul(ctm, m) : ctm, ch2 = chain ? (m ? grow(chain, m) : chain) : null; let out = '';
                const lid = e.attrs['data-cl-layer'], deco = e.attrs['data-cl-deco'] && !e.attrs['data-cl-scale'], oc = chain && (lid != null || deco) ? ocgOf(lid != null ? `l:${lid}` : 'deco', lid != null ? layerNames.get(lid)?.name || T('Calque {n}', {n: lid}) : T('Titre, légende, échelle')) : null, wrap = s => (oc && s ? (r.oc.set(oc.name, oc.ref), `/OC /${oc.name} BDC\n${s}EMC\n`) : s);
                const flt = URL_RE.exec(own.filter || ''); if (chain && (flt || (lid != null && hasGrad(e)) || (e.name === 'text' && missing(e, a)) || (e.name !== 'g' && e.name !== 'svg' && hasGrad(e)))) {
                    const why = flt ? (/-paper$/.test(flt[1]) ? T('le grain du papier') : lid != null || /-(soft|fx)/.test(flt[1]) ? T('les ombres, halos et flous') : T('un effet')) : e.name === 'text' ? T('un texte avec des signes que la police n’a pas') : T('la carte de chaleur et les dégradés'), put = await rasterize(e, chain, r, why, {inh, force: hit ? {...force, cls: force.cls.split(' ').slice(0, -1).join(' ')} : force, near: e.name === 'text' ? ((b, t) => b && (t ? spread(t, b) : b))(textBox(e, a), m) : null});
                    if (put != null) return wrap(put); if (e.name === 'rect' && flt && /-paper$/.test(flt[1])) return ''; }
                if (e.name === 'g' || e.name === 'svg' || e.name === 'a') {
                    let c3 = c2, ch3 = ch2, pre = m ? `${m.map(n3).join(' ')} cm\n` : ''; const nested = e.name === 'svg' && e !== tree; if (nested) { const x = Number(own.x) || 0, y = Number(own.y) || 0, w = Number.parseFloat(own.width) || W, h = Number.parseFloat(own.height) || H, v = own.viewBox ? own.viewBox.split(/[\s,]+/).map(Number) : [0, 0, w, h], par = own.preserveAspectRatio || '', none = /none/.test(par), k = /slice/.test(par) ? Math.max(w / v[2], h / v[3]) : Math.min(w / v[2], h / v[3]), sx = none ? w / v[2] : k, sy = none ? h / v[3] : k, vm = [sx, 0, 0, sy, x + (w - v[2] * sx) / 2 - v[0] * sx, y + (h - v[3] * sy) / 2 - v[1] * sy]; pre += `${n3(x)} ${n3(y)} ${n3(w)} ${n3(h)} re W n\n${vm.map(n3).join(' ')} cm\n`; c3 = mul(c2, vm); if (ch2) { const q = spread(ch2.reduce(mul, ID), [x, y, x + w, y + h]), b = ch2.box; ch3 = grow(ch2, vm, [Math.max(b[0], q[0]), Math.max(b[1], q[1]), Math.min(b[2], q[2]), Math.min(b[3], q[3])]); } }
                    const clip = URL_RE.exec(own['clip-path'] || ''); if (clip) { const ce = byId.get(clip[1]); const s = (ce?.kids || []).map(k => (k.name === 'rect' ? shape(k, styleOf(k.attrs)) : k.name === 'path' ? parsePath(k.attrs.d) : k.name === 'circle' ? shape(k, styleOf(k.attrs)) : [])).flat(); if (s.length) pre += pathOps(s) + ' W n\n'; }
                    const op = Number(own.opacity ?? 1), bm = BM[own['mix-blend-mode']] || ''; if (op <= 0) return '';
                    if (op < 1 || bm) { const r2 = mkRes(); let s = ''; for (const k of e.kids) s += await draw(k, a2(a), pre ? c3 : ctm, r2, ch3, force); if (!s) return ''; const nm = `X${r.xo.size}`; r.xo.set(nm, cx.register(cx.flateStream(s, {Type: 'XObject', Subtype: 'Form', BBox: [-1e5, -1e5, 1e5, 1e5], Group: {Type: 'Group', S: 'Transparency', CS: 'DeviceRGB'}, Resources: resDict(r2)}))); out = `q\n${pre}${gs(r, op, op, bm)}/${nm} Do\nQ\n`; return wrap(out); }
                    for (const k of e.kids) out += await draw(k, a2(a), c3, r, ch3, force); return wrap(out && pre ? `q\n${pre}${out}Q\n` : out);
                }
                const T0 = m ? `q ${m.map(n3).join(' ')} cm\n` : '', T1 = m ? 'Q\n' : ''; if (e.name === 'text') { const s = await text(e, a, r, c2); return wrap(s ? T0 + s + T1 : ''); }
                if (e.name === 'image') { const s = await picture(e, own, r, ch2, T0, T1); return wrap(s); }
                const segs = shape(e, own); if (!segs.length) return ''; const p = await paint(a, r, c2, a['fill-rule'] === 'evenodd', e.name === 'line'); if (p.op) out = `q\n${p.pre}${pathOps(segs)}\n${p.op}\nQ\n`;
                const m1 = URL_RE.exec(own['marker-end'] || ''), m0 = URL_RE.exec(own['marker-start'] || ''); if ((m1 || m0) && p.s) { const pts = flat(segs), al = {...a}; if (m1) out += await marker(m1[1], pts, true, al, r, c2); if (m0) out += await marker(m0[1], pts, false, al, r, c2); }
                return wrap(out ? T0 + out + T1 : '');
            }
            async function picture(e, own, r, chain, T0, T1) {
                const h = own.href || own['xlink:href'] || '', m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(h), x = Number(own.x) || 0, y = Number(own.y) || 0, w = Number(own.width) || 0, hh = Number(own.height) || 0, op = Number(own.opacity ?? 1); if (!w || !hh || op <= 0) return ''; let im = null; if (m) { try { im = await image(Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)), /png/i.test(m[1])); } catch (_) { im = null; } }
                if (!im) { if (!h) return ''; const put = chain && /^data:image\//i.test(h) ? await rasterize(e, own.transform ? Object.assign(chain.slice(0, -1), {box: chain.box}) : chain, r, T('une image')) : null; if (put == null) say(T('une image : absente (illisible ou en ligne)')); return put || ''; }
                const par = own.preserveAspectRatio || 'xMidYMid', nm = `I${im.ref.objectNumber}`; r.xo.set(nm, im.ref); let sw = w, sh = hh; if (!/none/.test(par)) { const k = /slice/.test(par) ? Math.max(w / im.width, hh / im.height) : Math.min(w / im.width, hh / im.height); sw = im.width * k; sh = im.height * k; }
                return `${T0}q ${gs(r, op, op, BM[own['mix-blend-mode']] || '')}${/slice/.test(par) ? `${n3(x)} ${n3(y)} ${n3(w)} ${n3(hh)} re W n ` : ''}${n3(sw)} 0 0 ${n3(-sh)} ${n3(x + (w - sw) / 2)} ${n3(y + (hh + sh) / 2)} cm /${nm} Do Q\n${T1}`;
            }
            const a2 = a => { const { opacity, x, y, 'mix-blend-mode': b, ...rest } = a; void opacity; void x; void y; void b; return rest; };
            const R = mkRes(); let body = ''; for (const k of tree.kids) body += await draw(k, {}, base, R, Object.assign([], {box: [0, 0, W, H]})); // chain : les déplacements depuis la page, pour les morceaux en image
            pdfPage.node.set(N('Contents'), cx.register(cx.flateStream(`q ${base.map(n3).join(' ')} cm\n${body}Q\n`))); pdfPage.node.set(N('Resources'), resDict(R)); pdfPage.node.set(N('Group'), cx.obj({Type: 'Group', S: 'Transparency', CS: 'DeviceRGB'}));
        }
        for (let i = 0; i < pages.length; i++) { if (o.cancel?.()) throw stopped(); o.progress?.(i, pages.length); await page(typeof pages[i] === 'function' ? await pages[i]() : pages[i]); }
        o.progress?.(pages.length, pages.length);
        // les polices (entières : elles sont déjà réduites aux alphabets utiles), avec la table qui rend le texte copiable
        for (const f of Object.values(fonts)) { const t = f.t, em = v => Math.round(v / t.upm * 1000), name = `CarteLCNDA-${f.k}`, used = [...f.used].sort((a, b) => a[0] - b[0]), w = []; used.forEach(([g]) => w.push(g, [em(t.adv(g))])); const u16 = s => [...Array(s.length).keys()].map(i => s.charCodeAt(i).toString(16).padStart(4, '0')).join(''); let cm = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n'; for (let i = 0; i < used.length; i += 100) { const b = used.slice(i, i + 100); cm += `${b.length} beginbfchar\n${b.map(([g, c]) => `<${g.toString(16).padStart(4, '0')}> <${u16(c)}>`).join('\n')}\nendbfchar\n`; } cm += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
            const file = cx.register(cx.flateStream(t.bytes, {Length1: t.bytes.length})), fd = cx.register(cx.obj({Type: 'FontDescriptor', FontName: name, Flags: (f.k.startsWith('serif') ? 2 : 0) | 32 | (/I/.test(f.k) ? 64 : 0), FontBBox: t.box.map(em), ItalicAngle: t.angle, Ascent: em(t.asc), Descent: em(t.desc), CapHeight: 660, StemV: /B/.test(f.k) ? 140 : 80, FontFile2: file})), cid = cx.register(cx.obj({Type: 'Font', Subtype: 'CIDFontType2', BaseFont: name, CIDSystemInfo: {Registry: P.PDFString.of('Adobe'), Ordering: P.PDFString.of('Identity'), Supplement: 0}, FontDescriptor: fd, W: w, DW: 500, CIDToGIDMap: 'Identity'}));
            cx.assign(f.ref, cx.obj({Type: 'Font', Subtype: 'Type0', BaseFont: name, Encoding: 'Identity-H', DescendantFonts: [cid], ToUnicode: cx.register(cx.flateStream(cm))})); }
        if (ocgs.size) { // l'ordre du dessus vers le fond, les groupes de la carte gardés
            const order = [], groups = new Map(), all = [...ocgs]; const deco = all.find(x => x[0] === 'deco'); if (deco) order.push(deco[1].ref); const seen = new Set(['deco']); const put = (id, g) => { const x = ocgs.get(id); if (!x || seen.has(id)) return; seen.add(id); let into = order, path = ''; String(g || '').split(' / ').filter(Boolean).forEach(nm => { path += '/' + nm; if (!groups.has(path)) { const arr = [P.PDFHexString.fromText(nm)]; groups.set(path, arr); into.push(arr); } into = groups.get(path); }); into.push(x.ref); };
            (o.layers || []).forEach(L => put(`l:${L.id}`, L.group)); all.forEach(([id]) => put(id, '')); const refs = all.map(x => x[1].ref); doc.catalog.set(N('OCProperties'), cx.obj({OCGs: refs, D: {Order: order, ON: refs, BaseState: 'ON', Name: P.PDFHexString.fromText(T('Calques de la carte'))}})); doc.catalog.set(N('PageMode'), N('UseOC')); }
        if (o.icc) { const prof = cx.register(cx.flateStream(o.icc, {N: 3})); doc.catalog.set(N('OutputIntents'), cx.obj([{Type: 'OutputIntent', S: 'GTS_PDFX', OutputConditionIdentifier: P.PDFString.of('sRGB'), Info: P.PDFString.of('sRGB'), DestOutputProfile: prof}])); }
        doc.setTitle(o.title || T('Carte'), {showInWindowTitleBar: true}); doc.setProducer('LCNDA (pdf-lib)'); doc.setCreator('Le carnet numérique des ancêtres'); if (o.lang) doc.catalog.set(N('Lang'), P.PDFString.of(o.lang));
        asImage.forEach((n, x) => say(T('{x} : en image dans le PDF ({n} points par pouce)', {x, n: Math.round(n)})));
        if (report.chars) say(T('{n} signe(s) sans dessin dans la police : laissés vides', {n: report.chars}));
        return {bytes: await doc.save({useObjectStreams: true}), report};
    }
    /** le rectangle [x0, y0, x1, y1] une fois déplacé : ses bords, droits */
    const spread = (m, b) => { const xs = [], ys = []; [[0, 1], [2, 1], [2, 3], [0, 3]].forEach(([i, j]) => { xs.push(m[0] * b[i] + m[2] * b[j] + m[4]); ys.push(m[1] * b[i] + m[3] * b[j] + m[5]); }); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
    /** l'empreinte d'un texte ou d'octets (deux sommes et la longueur) : reconnaître la même image sans la garder deux fois */
    function stamp(v) { const s = typeof v === 'string'; let a = 0x811C9DC5, b = 0x1000193; for (let i = 0, n = v.length; i < n; i++) { const c = s ? v.charCodeAt(i) : v[i]; a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b + c, 0x85EBCA6B) ^ (b >>> 13); } return `${v.length}:${(a >>> 0).toString(36)}:${(b >>> 0).toString(36)}`; }
    /** les identifiants changent à chaque dessin : rangés dans l'ordre, deux morceaux pareils se ressemblent */
    const sameIds = s => { const ids = new Map(); return s.replace(/(\bid="|url\(["']?#|href=["']#)([^"')]+)/g, (m, a, id) => { if (!ids.has(id)) ids.set(id, `i${ids.size}`); return a + ids.get(id); }); };
    const escA = v => String(v).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    const invert = m => { const d = m[0] * m[3] - m[1] * m[2] || 1; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
    /** une ligne brisée le long d'un tracé (pour les flèches et les textes courbes) */
    function flat(segs) { const o = []; let x = 0, y = 0; for (const s of segs) { if (s[0] === 'M' && o.length) break; if (s[0] === 'M' || s[0] === 'L') { x = s[1]; y = s[2]; o.push([x, y]); } else if (s[0] === 'C') { const [, a, b, c, d, e, f] = s; for (let i = 1; i <= 16; i++) { const t = i / 16, u = 1 - t; o.push([u ** 3 * x + 3 * u * u * t * a + 3 * u * t * t * c + t ** 3 * e, u ** 3 * y + 3 * u * u * t * b + 3 * u * t * t * d + t ** 3 * f]); } x = e; y = f; } } return o; }
    function shape(e, a) {
        const g = (k, d = 0) => { const v = Number.parseFloat(a[k]); return Number.isFinite(v) ? v : d; };
        if (e.name === 'path') return parsePath(a.d); if (e.name === 'line') return [['M', g('x1'), g('y1')], ['L', g('x2'), g('y2')]];
        if (e.name === 'circle') return g('r') > 0 ? ell(g('cx'), g('cy'), g('r'), g('r')) : []; if (e.name === 'ellipse') return ell(g('cx'), g('cy'), g('rx'), g('ry'));
        if (e.name === 'polygon' || e.name === 'polyline') { const n = String(a.points || '').split(/[\s,]+/).filter(Boolean).map(Number), o = []; for (let i = 0; i + 1 < n.length; i += 2) o.push([i ? 'L' : 'M', n[i], n[i + 1]]); if (e.name === 'polygon' && o.length) o.push(['Z']); return o; }
        if (e.name === 'rect') { const pc = (k, of) => (/%$/.test(a[k] || '') ? Number.parseFloat(a[k]) / 100 * of : g(k)), x = g('x'), y = g('y'), w = pc('width', 1e4), h = pc('height', 1e4), r = Math.min(g('rx', g('ry')), w / 2, h / 2); if (!(w > 0 && h > 0)) return []; if (!r) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']]; const q = r * (1 - K); return [['M', x + r, y], ['L', x + w - r, y], ['C', x + w - q, y, x + w, y + q, x + w, y + r], ['L', x + w, y + h - r], ['C', x + w, y + h - q, x + w - q, y + h, x + w - r, y + h], ['L', x + r, y + h], ['C', x + q, y + h, x, y + h - q, x, y + h - r], ['L', x, y + r], ['C', x, y + q, x + q, y, x + r, y], ['Z']]; }
        return [];
    }
    const api = {build, parseSvg, parsePath, readTtf, transform};
    ext.carteSortiesPdf = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
