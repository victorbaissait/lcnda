/* LCNDA — 🎨 Refaire le dessin : le moteur (pur : navigateur, exports, essais Node ; aucune page, aucun réseau).
 *
 * Un diagramme est un SVG fait de morceaux : ceux que la sorte a nommés (<g data-pc="ville:limoges" data-pn="Limoges">,
 * heritage-diagram-tard.js), et, pour toutes les autres sortes, ceux que l'on reconnaît tout seul (une forme qui a une bulle,
 * un texte, le titre, la légende, la source, le fond). Les retouches sont gardées DANS le diagramme, par la clé du morceau :
 *   spec.o.rd = {v: 1, m: {'ville:limoges': {c: '#c0392b', dx: 12}, 'ville:*': {s: 1.2}}}      ('rôle:*' = tous les pareils)
 *   dx, dy : déplacé (dans le repère du dessin) · s : taille · r : tourné (degrés) · op : transparence · h : caché
 *   c : couleur principale (les ombres et les reflets de la même famille suivent) · st : couleur du trait · sw : épaisseur du trait (×)
 *   t : texte (ou liste de textes, null = inchangé) · f : police · b, i : gras, italique · ts : taille du texte (×) · tc : couleur du texte
 *   img : {href, fit: 'cover' | 'contain' | 'fill', shape: '' | 'round' | 'piece', m, cf} : une image à la place (photo, ou un dessin refait dans le Dessin vectoriel :
 *         un SVG vérifié, posé comme une image, jamais exécuté) ; m : ce qui dépasse autour du morceau (part de sa taille) ; cf : image confidentielle, retirée de tout ce qui sort
 *   z : 1 devant, -1 derrière
 *   w, iw : l'empreinte du texte (du nom) d'origine. Un texte réécrit, une image posée ne valent que pour lui : si le chiffre change ou si la personne
 *   est masquée (partage sans les vivants), le dessin montre le vrai texte, jamais l'ancien.
 *   rd.W : la largeur du dessin quand il a été retouché (un dessin plus petit ou plus grand : les déplacements suivent)
 * Les chiffres changent : le dessin est refait, et chaque retouche retrouve son morceau. Un morceau disparu : sa retouche dort, sans rien casser.
 *
 * ext.refaireCore = {apply(svg, rd, {pieces, noms, W}), pieces(svg, noms), info(svg, clé), clean(rd), merge(rd, clé, retouche), looksOnly(rd), recast(rd), prune(svg, rd), stats(svg, rd), explode(svg), named(svg), markOf(info), svgHref(svg), boxOf, recolorOf}
 * Essai : tests/test-diagrammes-refaire.js.
 */
(root => {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    if (ext.refaireCore) return;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const unesc = s => String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => { const k = e.toLowerCase(); if (k[0] === '#') { const n = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; } return {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"}[k]; });
    const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const r3 = v => Math.round(v * 1000) / 1000;
    const hash = s => { let h = 5381; s = String(s ?? ''); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    const keyOf = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9:_.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'x';

    /* ═════════ Lire et réécrire un SVG ═════════ */
    const TOK = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[?!][^>]*>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|[^<]+/g;
    /** le SVG → un arbre {tag, raw (la balise telle quelle), self, kids: [nœud ou texte brut]} ; null si ce n'est pas lisible */
    function parse(svg) {
        const top = {tag: '#', raw: '', kids: []}, st = [top]; let at = 0, m; TOK.lastIndex = 0; svg = String(svg);
        while ((m = TOK.exec(svg))) {
            if (m.index !== at) return null; at = TOK.lastIndex; const cur = st[st.length - 1];
            if (m[2]) { const n = {tag: m[2], raw: m[0], self: !!m[4], kids: []}; cur.kids.push(n); if (!m[4]) st.push(n); }
            else if (m[1]) { if (cur.tag !== m[1]) return null; st.pop(); }
            else cur.kids.push(m[0]);
        }
        return at === svg.length && st.length === 1 ? top : null;
    }
    const ATT = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    /** les attributs d'un nœud (valeurs brutes, déjà échappées) */
    function attrs(n) { if (!n.at) { n.at = new Map(); const s = n.raw.slice(n.tag.length + 1); let m; ATT.lastIndex = 0; while ((m = ATT.exec(s))) n.at.set(m[1], m[2] ?? m[3] ?? ''); } return n.at; }
    const get = (n, k) => { if (!n.at && !n.raw.includes(k)) return null; const v = attrs(n).get(k); return v === undefined ? null : unesc(v); };
    const set = (n, k, v) => { const a = attrs(n); if (v === null || v === undefined) a.delete(k); else a.set(k, esc(v)); n.dirty = true; return n; };
    const el = (tag, at = {}, kids = []) => { const n = {tag, raw: '', kids, at: new Map(), dirty: true}; Object.entries(at).forEach(([k, v]) => { if (v !== null && v !== undefined && v !== '') n.at.set(k, esc(v)); }); return n; };
    function write(n, out = []) {
        if (typeof n === 'string') { out.push(n); return out; }
        const kids = n.kids || [], full = kids.length || (n.raw && !n.self); // <rect …></rect> reste écrit ainsi
        if (n.tag !== '#') { if (n.dirty) out.push(`<${n.tag}`, ...[...attrs(n)].map(([k, v]) => ` ${k}="${v.replace(/"/g, '&quot;')}"`), full ? '>' : '/>'); else out.push(n.self && kids.length ? n.raw.replace(/\s*\/>$/, '>') : n.raw); }
        for (const k of kids) write(k, out);
        if (n.tag !== '#' && full) out.push(`</${n.tag}>`);
        return out;
    }
    const str = n => write(n).join('');
    const nodes = n => n.kids.filter(k => typeof k !== 'string');
    function walk(n, fn, up = null) { for (const k of [...nodes(n)]) { if (fn(k, n) !== false) walk(k, fn, n); } }
    const clone = n => (typeof n === 'string' ? n : {...n, at: n.at ? new Map(n.at) : undefined, kids: n.kids.map(clone)});
    const textOf = n => (typeof n === 'string' ? (/^<(!--|\?|!\[)/.test(n) ? '' : unesc(n)) : n.tag === 'title' || n.tag === 'desc' || n.tag === 'style' ? '' : n.kids.map(textOf).join(''));

    /* ═════════ La place d'un morceau (sans navigateur) ═════════ */
    const ID = [1, 0, 0, 1, 0, 0];
    const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    function matrixOf(t) {
        let m = ID; for (const [, f, v] of String(t || '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
            const a = v.trim().split(/[\s,]+/).map(Number), n = a.map(x => (Number.isFinite(x) ? x : 0)); let q = null;
            if (f === 'matrix' && n.length === 6) q = n; else if (f === 'translate') q = [1, 0, 0, 1, n[0] || 0, n[1] || 0]; else if (f === 'scale') q = [n[0], 0, 0, n.length > 1 ? n[1] : n[0], 0, 0];
            else if (f === 'rotate') { const c = Math.cos(n[0] * Math.PI / 180), s = Math.sin(n[0] * Math.PI / 180), x = n[1] || 0, y = n[2] || 0; q = [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; }
            else if (f === 'skewX') q = [1, 0, Math.tan(n[0] * Math.PI / 180), 1, 0, 0]; else if (f === 'skewY') q = [1, Math.tan(n[0] * Math.PI / 180), 0, 1, 0, 0];
            if (q) m = mul(m, q); }
        return m;
    }
    /** les points d'un tracé (les courbes et les arcs sont suivis point par point) */
    function pathPoints(d) {
        const out = [], tk = String(d || '').match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, prev = '';
        const n = () => num(tk[i++]), put = (a, b) => out.push([a, b]);
        const cub = (x1, y1, x2, y2, x3, y3) => { for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t; put(u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3); } px = x2; py = y2; x = x3; y = y3; };
        while (i < tk.length && out.length < 60000) {
            if (/[a-z]/i.test(tk[i]) && !/^[-+.\d]/.test(tk[i])) c = tk[i++]; else if (!c) return out; else if (c === 'M') c = 'L'; else if (c === 'm') c = 'l';
            const C = c.toUpperCase(), rel = c !== C, X = rel ? x : 0, Y = rel ? y : 0;
            if (C === 'Z') { x = sx; y = sy; prev = 'Z'; if (i < tk.length && /^[-+.\d]/.test(tk[i])) return out; continue; }
            if (C === 'M') { x = X + n(); y = Y + n(); sx = x; sy = y; put(x, y); }
            else if (C === 'L') { x = X + n(); y = Y + n(); put(x, y); }
            else if (C === 'H') { x = X + n(); put(x, y); }
            else if (C === 'V') { y = Y + n(); put(x, y); }
            else if (C === 'C') cub(X + n(), Y + n(), X + n(), Y + n(), X + n(), Y + n());
            else if (C === 'S') { const a = /[CS]/.test(prev) ? 2 * x - px : x, b = /[CS]/.test(prev) ? 2 * y - py : y; cub(a, b, X + n(), Y + n(), X + n(), Y + n()); }
            else if (C === 'Q' || C === 'T') { const a = C === 'Q' ? X + n() : /[QT]/.test(prev) ? 2 * x - px : x, b = C === 'Q' ? Y + n() : /[QT]/.test(prev) ? 2 * y - py : y, x0 = x, y0 = y, ex = X + n(), ey = Y + n(); for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t; put(u * u * x0 + 2 * u * t * a + t * t * ex, u * u * y0 + 2 * u * t * b + t * t * ey); } px = a; py = b; x = ex; y = ey; }
            else if (C === 'A') { let rx = Math.abs(n()), ry = Math.abs(n()); const f = n() * Math.PI / 180, big = n(), sw = n(), ex = X + n(), ey = Y + n();
                if (rx && ry && (ex !== x || ey !== y)) { const cf = Math.cos(f), sf = Math.sin(f), dx = (x - ex) / 2, dy = (y - ey) / 2, a = cf * dx + sf * dy, b = -sf * dx + cf * dy, L = a * a / (rx * rx) + b * b / (ry * ry); if (L > 1) { rx *= Math.sqrt(L); ry *= Math.sqrt(L); }
                    const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * b * b - ry * ry * a * a) / (rx * rx * b * b + ry * ry * a * a))) * (big === sw ? -1 : 1), cx = q * rx * b / ry, cy = -q * ry * a / rx, mx = cf * cx - sf * cy + (x + ex) / 2, my = sf * cx + cf * cy + (y + ey) / 2;
                    const t0 = Math.atan2((b - cy) / ry, (a - cx) / rx); let dt = Math.atan2((-b - cy) / ry, (-a - cx) / rx) - t0; if (sw && dt < 0) dt += 2 * Math.PI; if (!sw && dt > 0) dt -= 2 * Math.PI;
                    for (let k = 1; k <= 12; k++) { const t = t0 + dt * k / 12, u = rx * Math.cos(t), v = ry * Math.sin(t); put(mx + cf * u - sf * v, my + sf * u + cf * v); } } else put(ex, ey);
                x = ex; y = ey; }
            else return out;
            prev = C;
        }
        return out;
    }
    const textW = (s, fs) => (ext.diagramRender?.textW ? ext.diagramRender.textW(s, fs) : String(s ?? '').length * fs * .55);
    const SKIP = new Set(['defs', 'title', 'desc', 'style', 'clipPath', 'mask', 'pattern', 'linearGradient', 'radialGradient', 'filter', 'symbol', 'metadata', 'script']);
    /** la boîte d'un nœud dans le repère de son parent : {x, y, w, h} ou null ; fs : la taille de texte héritée */
    function boxOf(n, m = ID, fs = 12, own = true) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const add = (q, x, y) => { const a = q[0] * x + q[2] * y + q[4], b = q[1] * x + q[3] * y + q[5]; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; };
        const rect = (q, x, y, w, h) => { add(q, x, y); add(q, x + w, y); add(q, x, y + h); add(q, x + w, y + h); };
        const go = (k, q, f) => {
            if (typeof k === 'string' || SKIP.has(k.tag)) return; const g = a => num(get(k, a)); if (get(k, 'display') === 'none') return;
            if (own || k !== n) q = get(k, 'transform') ? mul(q, matrixOf(get(k, 'transform'))) : q; f = num(get(k, 'font-size'), f);
            if (k.tag === 'rect' || k.tag === 'image') { if (g('width') > 0 && g('height') > 0) rect(q, g('x'), g('y'), g('width'), g('height')); }
            else if (k.tag === 'circle' || k.tag === 'ellipse') { const rx = k.tag === 'circle' ? g('r') : g('rx'), ry = k.tag === 'circle' ? rx : g('ry'); for (let a = 0; a < 16; a++) add(q, g('cx') + rx * Math.cos(a * Math.PI / 8), g('cy') + ry * Math.sin(a * Math.PI / 8)); }
            else if (k.tag === 'line') { add(q, g('x1'), g('y1')); add(q, g('x2'), g('y2')); }
            else if (k.tag === 'polygon' || k.tag === 'polyline') { const v = String(get(k, 'points') || '').trim().split(/[\s,]+/).map(Number); for (let j = 0; j + 1 < v.length; j += 2) if (Number.isFinite(v[j]) && Number.isFinite(v[j + 1])) add(q, v[j], v[j + 1]); }
            else if (k.tag === 'path') pathPoints(get(k, 'd')).forEach(p => add(q, p[0], p[1]));
            else if (k.tag === 'text') { const L = nodes(k).filter(t => t.tag === 'tspan'), rowsT = L.length ? L : [k], an = get(k, 'text-anchor'), mid = /middle|central/.test(get(k, 'dominant-baseline') || ''); let y = g('y');
                rowsT.forEach((t, j) => { const s = textOf(t), w = textW(s, f), x = num(t !== k ? get(t, 'x') : null, g('x')) + g('dx'); if (t !== k) y = num(get(t, 'y'), y) + num(get(t, 'dy')); const dy = t === k ? g('dy') : 0, l = an === 'middle' ? x - w / 2 : an === 'end' ? x - w : x; rect(q, l, y + dy - f * (mid ? .5 : .8), w, f); }); return; }
            for (const c of k.kids) go(c, q, f);
        };
        go(n, m, fs); return x1 >= x0 && y1 >= y0 ? {x: x0, y: y0, w: x1 - x0, h: y1 - y0} : null;
    }

    /* ═════════ Les couleurs ═════════ */
    const hex6 = c => { const m = String(c ?? '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i); if (!m) return ''; return '#' + (m[1].length === 3 ? m[1].replace(/./g, x => x + x) : m[1]).toLowerCase(); };
    const hsl = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), a = Math.max(r, g, b), z = Math.min(r, g, b), l = (a + z) / 2, d = a - z; if (!d) return [0, 0, l]; return [(a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, d / (1 - Math.abs(2 * l - 1)), l]; };
    const unhsl = (h, s, l) => { s = clamp(s, 0, 1); l = clamp(l, 0, 1); h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); };
    /** une couleur du morceau quand sa couleur principale passe de main à to : la même famille suit (ombre plus foncée, reflet plus clair), les autres restent */
    function recolorOf(c, main, to) {
        c = hex6(c); main = hex6(main); to = hex6(to); if (!c || !main || !to) return c; if (c === main) return to;
        const a = hsl(main), b = hsl(c), t = hsl(to), gray = x => x[1] < .1 || x[2] < .06 || x[2] > .96;
        if (gray(a) ? !gray(b) || Math.abs(a[2] - b[2]) > .35 : gray(b) || Math.min(Math.abs(a[0] - b[0]), 360 - Math.abs(a[0] - b[0])) > 32) return c;
        const dl = b[2] - a[2], l = dl >= 0 ? t[2] + dl * (1 - t[2]) / Math.max(.05, 1 - a[2]) : t[2] + dl * t[2] / Math.max(.05, a[2]);
        return unhsl(t[0] + (gray(a) || t[1] < .02 ? 0 : (((b[0] - a[0] + 540) % 360) - 180) * .6), a[1] > .02 ? t[1] * clamp(b[1] / a[1], .5, 1.5) : t[1], l);
    }
    const isText = n => n.tag === 'text' || n.tag === 'tspan' || n.tag === 'textPath';
    const gradId = v => { const m = String(v || '').match(/^url\(\s*['"]?#([^'")]+)/); return m ? m[1] : ''; };
    function gradients(top) { const g = new Map(); walk(top, n => { if (/^(linear|radial)Gradient$/.test(n.tag) && get(n, 'id')) g.set(get(n, 'id'), n); }); return g; }
    const stopsOf = g => nodes(g).filter(s => s.tag === 'stop').map(s => hex6(get(s, 'stop-color'))).filter(Boolean);
    /** la couleur principale d'un morceau : celle qui couvre le plus de place (les textes ne comptent que s'il n'y a qu'eux) */
    function mainColor(n, grads) {
        const w = new Map(); let texts = '';
        const go = (k, fill) => { if (typeof k === 'string' || SKIP.has(k.tag)) return; const f = get(k, 'fill') ?? fill; if (isText(k)) { texts = texts || hex6(f); return; }
            if (/^(rect|circle|ellipse|path|polygon|polyline)$/.test(k.tag) && f !== 'none') { const b = boxOf(k), a = b ? Math.max(1, b.w * b.h) * Math.max(.02, num(get(k, 'fill-opacity') ?? get(k, 'opacity'), 1)) : 1, id = gradId(f), g = id && grads.get(id); if (g) { const s = stopsOf(g); s.forEach(c => w.set(c, (w.get(c) || 0) + a / s.length)); } else { const c = hex6(f ?? '#000000'); if (c) w.set(c, (w.get(c) || 0) + a); } }
            for (const c of k.kids) go(c, f); };
        go(n, null); if (w.size) return [...w].sort((a, b) => b[1] - a[1])[0][0];
        let st = ''; walk({kids: [n]}, k => { if (!st && !isText(k)) st = hex6(get(k, 'stroke')); }); return st || texts;
    }

    /* ═════════ Trouver les morceaux ═════════ */
    const CLS = [['dg-title', 'titre', 'Le titre'], ['dg-subtitle', 'sous-titre', 'Le sous-titre'], ['dg-legend', 'legende', 'La légende'], ['dg-src', 'source', 'La source'], ['dg-fnote', 'note', 'La note'], ['dg-grpkey', 'groupes', 'Les groupes'], ['dg-bg', 'page', 'Le fond de la page']], FIXES = new Set(CLS.map(x => x[1]));
    const SHAPE = new Set(['rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'image', 'text']);
    const FMAX = 1500; // au-delà, les formes sans nom ne sont plus des morceaux
    const NAMES = {rect: 'Rectangle', circle: 'Rond', ellipse: 'Ovale', line: 'Trait', polyline: 'Trait', polygon: 'Forme', path: 'Forme', image: 'Image', text: 'Texte'};
    const tipOf = n => { const t = nodes(n).find(k => k.tag === 'title'); return t ? t.kids.map(k => (typeof k === 'string' ? unesc(k) : '')).join('').trim() : ''; };
    /** ce qui ne change pas dans une bulle quand les chiffres changent : « Rennes : 42 (40 %) » → « Rennes », « Gauche — 22 sièges » → « Gauche » */
    const tipKey = tip => { const a = tip.split('\n')[0], c = a.split(/\s?:\s/)[0].trim() || a, d = c.replace(/\s[—·]\s[+−-]?\d[^—·]*$/, '').trim(); return d || c; };
    /** le texte d'un <text> sur une ligne (« On mange / à midi ! » → « On mange à midi ! »), le même qu'il soit sur une ou deux lignes */
    const flat = t => linesOf(t).replace(/\s+/g, ' ').trim();
    /** tous les morceaux d'un arbre : [{key, name, role, node, parent, auto, texts, inner}] ; auto : reconnu tout seul (sa clé vient de son texte ou de sa bulle) */
    function find(top) {
        const out = [], used = new Map(), uniq = k => { const n = (used.get(k) || 0) + 1; used.set(k, n); return n > 1 ? `${k}~${n}` : k; };
        const push = (node, parent, key, name, auto, up) => { const p = {key: uniq(key), name: String(name || '').slice(0, 90), role: key.split(':')[0], node, parent, auto, up}; out.push(p); return p; };
        // les textes d'un morceau sont des morceaux aussi (le nom d'une ville se déplace sans la ville) : « ville.t1:limoges », et « legende.t:naissances » quand le morceau n'a pas de nom à lui
        const inside = (n, p) => { if (n.tag !== 'g') return; const acc = {texts: [], shapes: 0, chips: [], last: null}; nodes(n).forEach(k => scan(k, n, p, acc)); if (acc.texts.length < 2 && !acc.shapes) return; const own = p.key.slice(p.role.length + 1);
            acc.texts.forEach(([k, up], i) => { const s = flat(k); if (s) push(k, up, own ? `${p.role}.t${i + 1}:${own}` : `${p.role}.t:${keyOf(s)}`, s, true, p); });
            if (p.key === 'legende') acc.chips.forEach(([k, up, t]) => { const s = flat(t); if (s) push(k, up, `legende.c:${keyOf(s)}`, s, true, p); }); }; // 🟦 le petit carré (ou le trait) devant chaque nom de la légende
        const go = (n, parent, up) => {
            if (SKIP.has(n.tag)) return;
            const pc = get(n, 'data-pc'); if (pc) { inside(n, push(n, parent, pc, get(n, 'data-pn') || pc, false, up)); return; }
            const cls = ` ${get(n, 'class') || ''} `, c = CLS.find(x => cls.includes(` ${x[0]} `));
            if (c) { const p = push(n, parent, c[1], i18n(c[2]), false, up); if (c[1] === 'legende') inside(n, p); return; }
            const tip = tipOf(n);
            if (tip && (n.tag === 'g' || SHAPE.has(n.tag))) { const p = push(n, parent, 'a:' + keyOf(tipKey(tip)), tip.split('\n')[0], true, up); inside(n, p); return; }
            if (n.tag === 'text') { const s = flat(n); if (s) push(n, parent, 't:' + keyOf(s), s, true, up); return; }
            if (SHAPE.has(n.tag)) { push(n, parent, 'f:' + n.tag, i18n(NAMES[n.tag] || 'Forme'), true, up); return; }
            nodes(n).forEach(k => go(k, n, up));
        };
        // dans un morceau : seulement ce qui est nommé, et les textes
        const scan = (n, parent, up, acc) => { if (SKIP.has(n.tag)) return; if (get(n, 'data-pc')) { acc.shapes++; return go(n, parent, up); } if (n.tag === 'text') { acc.texts.push([n, parent]); if (acc.last) acc.chips?.push([...acc.last, n]); acc.last = null; return; } if (SHAPE.has(n.tag)) { acc.shapes++; acc.last = [n, parent]; return; } nodes(n).forEach(k => scan(k, n, up, acc)); };
        const svg = nodes(top).find(n => n.tag === 'svg'); if (svg) nodes(svg).forEach(n => go(n, svg, null));
        // des milliers de petites formes sans nom (un semis de points, une grille) : on les laisse ensemble, seuls comptent les morceaux qui ont un nom
        return out.length > FMAX ? out.filter(p => p.role !== 'f').slice(0, FMAX * 2) : out;
    }
    const textsIn = n => { const t = []; const go = k => { if (typeof k === 'string' || SKIP.has(k.tag)) return; if (k.tag === 'text') { t.push(k); return; } k.kids.forEach(go); }; go(n); return t; };
    const linesOf = t => { const s = nodes(t).filter(k => k.tag === 'tspan'); return s.length > 1 && s.every(k => get(k, 'x') !== null) ? s.map(textOf).join('\n') : textOf(t); };
    const listOf = (L, noms) => { const cnt = {}; L.forEach(p => { cnt[p.role] = (cnt[p.role] || 0) + 1; }); return L.map(p => ({key: p.key, name: p.name, role: p.role, up: p.up?.key || '', auto: p.auto, n: cnt[p.role], group: noms[p.role] ? i18n(noms[p.role]) : p.role === 'legende.c' ? i18n('Les couleurs de la légende') : /\.t\d*$/.test(p.role) ? (g => (g ? i18n('{g} : les textes', {g: i18n(g)}) : i18n('Les textes des morceaux')))(noms[p.role.replace(/\.t\d*$/, '')] || (CLS.find(x => p.role === x[1] + '.t') || [])[2]) : p.auto ? i18n(p.role === 't' ? 'Les textes' : p.role === 'f' ? 'Les autres formes' : 'Les formes') : ''})); };
    /** pour l'écran : [{key, name, role, up (le morceau qui le contient), group (nom des pareils), n (combien de pareils), auto}] ; tout : + texts, color, box (plus long) */
    function pieces(svg, noms = {}, {tout = false} = {}) {
        const top = parse(svg); if (!top) return []; const L = find(top), out = listOf(L, noms); if (tout) { const g = gradients(top); L.forEach((p, i) => Object.assign(out[i], detail(p, g))); } return out;
    }
    const sameTexts = t => t.length > 1 && t.every(x => linesOf(x) === linesOf(t[0]));
    /** same : le même mot, écrit plusieurs fois (texts n'en a alors qu'un) */
    const detail = (p, grads) => { const all = textsIn(p.node), same = sameTexts(all); return {...detail0(p, grads, same ? all.slice(0, 1) : all), ...(same ? {same: all.length} : {})}; };
    const detail0 = (p, grads, list) => ({name: p.name, texts: list.slice(0, 12).map(linesOf), color: mainColor(p.node, grads), stroke: strokeOf(p.node), box: boxOf(p.node)});
    /** seulement des textes (un mot, une phrase, un nuage) ? alors sa couleur et son contour sont ceux des textes ; sinon, le contour blanc d'un nom sur une carte ne bouge pas */
    const onlyTexts = n => { let shape = false, text = false; walk({kids: [n]}, k => { if (SKIP.has(k.tag)) return false; if (isText(k)) { text = true; return false; } if (SHAPE.has(k.tag)) shape = true; return !shape; }); return text && !shape; };
    const strokeOf = n => { let s = ''; const only = onlyTexts(n); walk({kids: [n]}, k => { if (SKIP.has(k.tag) || (isText(k) && !only)) return false; s = s || hex6(get(k, 'stroke')); return !s; }); return s; };
    /** un seul morceau, en détail : {texts, color, stroke, box} ou null */
    function info(svg, key) { const top = parse(svg), p = top && find(top).find(x => x.key === key); return p ? detail(p, gradients(top)) : null; }

    /* ═════════ Nettoyer les retouches ═════════ */
    const IMG = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/, KMAX = 600, IMG1 = 700e3, IMGS = 1.1e6;
    const line = (s, n) => String(s ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').slice(0, n).replace(/[\ud800-\udbff]$/, ''); // jamais la moitié d'un émoji
    const B64 = 'data:image/svg+xml;base64,', SVG1 = 300e3;
    const from64 = s => { try { const b = typeof atob === 'function' ? atob(s) : ''; return decodeURIComponent(escape(b)); } catch (_) { return ''; } };
    const to64 = s => btoa(unescape(encodeURIComponent(s)));
    /** un dessin refait par l'utilisateur : seulement des formes, des textes, des dégradés et des images embarquées ; rien qui s'exécute, rien qui aille chercher ailleurs */
    const SVG_OK = new Set(['svg', 'g', 'defs', 'title', 'desc', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'textPath', 'image', 'linearGradient', 'radialGradient', 'stop', 'pattern', 'clipPath', 'mask', 'use', 'symbol',
        ...['filter', 'feGaussianBlur', 'feOffset', 'feMerge', 'feMergeNode', 'feFlood', 'feComposite', 'feBlend', 'feColorMatrix', 'feDropShadow', 'feTurbulence', 'feDisplacementMap', 'feMorphology', 'feComponentTransfer', 'feFuncR', 'feFuncG', 'feFuncB', 'feFuncA']]); // pas feImage : il va chercher une image ailleurs
    function safeSvg(s) {
        if (typeof s !== 'string' || !s || s.length > SVG1 || /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(s)) return false; const top = parse(s); if (!top || nodes(top).filter(n => n.tag === 'svg').length !== 1) return false; let ok = true;
        walk(top, n => { if (!SVG_OK.has(n.tag)) ok = false; for (const [k, v0] of attrs(n)) { const v = unesc(v0).trim(); if (/^on/i.test(k) || /^(xml:base|begin|formaction|srcdoc)$/i.test(k) || (/(^|:)href$/i.test(k) && !(/^#/.test(v) || (n.tag === 'image' && IMG.test(v)))) || (/url\(/i.test(v) && [...v.matchAll(/url\(\s*['"]?([^'")]*)/gi)].some(m => m[1][0] !== '#')) || /javascript:|expression\(|@import/i.test(v)) ok = false; } return ok; });
        return ok && !(/<use\b/.test(s) && weigh(top) > 1e5);
    }
    /** combien de formes seraient vraiment dessinées une fois les <use> dépliés : emboîtés, quelques lignes en valent des millions et figent la fenêtre */
    function weigh(top) {
        const ids = new Map(), memo = new Map(); walk(top, n => { const id = get(n, 'id'); if (id !== null && !ids.has(id)) ids.set(id, n); });
        const of = n => { if (memo.has(n)) return memo.get(n); memo.set(n, Infinity); let t = 1; nodes(n).forEach(k => { t += of(k); }); if (n.tag === 'use') { const r = ids.get(String(get(n, 'href') ?? get(n, 'xlink:href') ?? '').trim().slice(1)); if (r) t += of(r); } memo.set(n, t); return t; };
        return of(top);
    }
    const memoSvg = new Map(); // vérifié une fois, pas à chaque dessin
    const okHref = h => { if (IMG.test(h)) return true; if (!h.startsWith(B64)) return false; if (!memoSvg.has(h)) { if (memoSvg.size > 200) memoSvg.clear(); let ok = false; try { ok = safeSvg(from64(h.slice(B64.length))); } catch (_) {} memoSvg.set(h, ok); } return memoSvg.get(h); }; // trop emboîté pour être lu : refusé, le diagramme reste dessiné
    /** un SVG de l'utilisateur → une image à poser à la place d'un morceau ('' s'il n'est pas sûr) */
    const svgHref = s => { s = String(s ?? ''); return safeSvg(s) ? B64 + to64(s) : ''; };
    /** un, tout seul (own) : une valeur « normale » se garde (« celui-ci à 100 % » quand tous les pareils sont à 120 %) */
    function cleanOne(v, own = false) {
        const o = {}; if (!v || typeof v !== 'object') return null; const nb = (k, a, b, d) => { const x = Number(v[k]); if (v[k] !== '' && v[k] !== null && v[k] !== undefined && Number.isFinite(x)) { const y = r3(clamp(x, a, b)); if (own || y !== d) o[k] = y; } };
        nb('dx', -8000, 8000, 0); nb('dy', -8000, 8000, 0); nb('s', .05, 20, 1); nb('r', -360, 360, 0); nb('op', 0, 1, 1); nb('sw', 0, 20, 1); nb('ts', .2, 8, 1);
        ['c', 'st', 'tc'].forEach(k => { const c = hex6(v[k]); if (c) o[k] = c; }); if (v.h) o.h = 1; else if (own && (v.h === 0 || v.h === false)) o.h = 0; if (Number(v.z)) o.z = Number(v.z) > 0 ? 1 : -1; else if (own && v.z === 0) o.z = 0;
        if (typeof v.t === 'string') o.t = line(v.t, 600); else if (Array.isArray(v.t)) { const t = v.t.slice(0, 12).map(x => (typeof x === 'string' ? line(x, 600) : null)); while (t.length && t[t.length - 1] === null) t.pop(); if (t.length) o.t = t; }
        if (Array.isArray(v.w)) o.w = v.w.slice(0, 12).map(x => String(x ?? '').replace(/[^a-z0-9]/g, '').slice(0, 8)); if (typeof v.iw === 'string') o.iw = v.iw.replace(/[^a-z0-9]/g, '').slice(0, 8); if (!o.t) delete o.w;
        if (typeof v.f === 'string' && v.f.trim()) o.f = v.f.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60); ['b', 'i'].forEach(k => { if (v[k] === 1 || v[k] === true) o[k] = 1; else if (v[k] === 0 || v[k] === false) o[k] = 0; });
        const g = v.img; if (g && typeof g === 'object' && typeof g.href === 'string' && g.href.length <= IMG1 && okHref(g.href)) { const m = r3(clamp(num(g.m), 0, 2)); o.img = {href: g.href, ...(['contain', 'fill'].includes(g.fit) ? {fit: g.fit} : {}), ...(['round', 'piece'].includes(g.shape) ? {shape: g.shape} : {}), ...(m ? {m} : {}), ...(g.cf ? {cf: 1} : {})}; } if (!o.img) delete o.iw;
        return Object.keys(o).length ? o : null;
    }
    /** les retouches sûres et rangées ; null s'il n'y en a pas. looks : sans ce qui ne vaut que pour ces chiffres-là (pour un style) */
    function clean(rd) {
        const m = rd && typeof rd === 'object' && rd.m && typeof rd.m === 'object' && !Array.isArray(rd.m) ? rd.m : null; if (!m) return null; const out = {}; let n = 0, img = 0;
        for (const [k, v] of Object.entries(m)) { if (n >= KMAX) break; const key = k.endsWith(':*') ? keyOf(k.slice(0, -2)) + ':*' : k.replace(/[^a-z0-9:_.~-]/g, '').slice(0, 90), c = key && key !== ':*' ? cleanOne(v, !key.endsWith(':*')) : null; if (!c) continue; if (key.endsWith(':*')) { delete c.t; delete c.w; if (!Object.keys(c).length) continue; } /* un même texte partout n'a pas de sens */ if (c.img) { img += c.img.href.length; if (img > IMGS) { delete c.img; if (!Object.keys(c).length) continue; } } out[key] = c; n++; }
        const W = Math.round(Number(rd.W)); return n ? {v: 1, ...(W >= 200 && W <= 8000 ? {W} : {}), m: out} : null;
    }
    /** sans ce qui ne vaut que pour ces chiffres-là (un modèle) ; fixes : seulement le titre, la légende, la source, le fond… (un style, qui sert à toutes les sortes) */
    const looksOnly = (rd, {fixes = false} = {}) => { const c = clean(rd); if (!c) return null; const m = {}; Object.entries(c.m).forEach(([k, v]) => { if (fixes ? FIXES.has(k) : k.endsWith(':*') || !k.includes(':')) { const {t, w, img, iw, ...x} = v; if (Object.keys(x).length) m[k] = x; } }); return Object.keys(m).length ? {v: 1, ...(c.W ? {W: c.W} : {}), m} : null; };
    /** une retouche de plus sur un morceau (undefined ou null dans p : on enlève ce réglage) → le nouveau rd, ou null */
    function merge(rd, key, p) { const m = {...(rd?.m || {})}, c = {...(m[key] || {})}; if (p === null) delete m[key]; else { Object.entries(p || {}).forEach(([k, v]) => { if (v === undefined || v === null || v === '') delete c[k]; else c[k] = v; }); m[key] = c; } return clean({v: 1, W: rd?.W, m}); }

    /** la place qui reste pour des images (en signes), sans compter celles des morceaux qu'on change */
    const room = (rd, but = []) => { const no = new Set(but); return IMGS - Object.entries(rd?.m || {}).reduce((n, [k, v]) => n + (no.has(k) ? 0 : v?.img?.href?.length || 0), 0); };
    /** le dessin d'un morceau déjà refait à la main ('' si c'est une photo, ou rien) */
    const svgText = h => (String(h || '').startsWith(B64) ? from64(String(h).slice(B64.length)) : '');

    /** pour une autre sorte de diagramme : les couleurs et les textes restent (« Rennes » est toujours Rennes), pas les places ni les tailles */
    const recast = rd => { const c = clean(rd); if (!c) return null; const m = {}; Object.entries(c.m).forEach(([k, v]) => { const x = {}; ['c', 'st', 'tc', 't', 'w', 'f', 'b', 'i'].forEach(a => { if (v[a] !== undefined) x[a] = v[a]; }); if (Object.keys(x).length) m[k] = x; }); return clean({v: 1, m}); };

    /* ═════════ Redessiner ═════════ */
    /** la place d'une image posée sur un morceau : sa boîte, plus ce qui dépasse (m : part de la taille ; un trait tout plat a quand même une épaisseur) */
    const around = (b, m) => { const w = Math.max(b.w, 4, b.h * .02), h = Math.max(b.h, 4, b.w * .02), mw = m * w, mh = m * h; return {x: b.x + b.w / 2 - w / 2 - mw, y: b.y + b.h / 2 - h / 2 - mh, w: w + 2 * mw, h: h + 2 * mh}; };
    /** avant de réécrire un texte : sa case (la plus petite forme de son morceau qui le contenait en entier, sinon le dessin) → la fonction qui, une fois réécrit, le rétrécit s'il en sort */
    function fitter(t, p, env) {
        const at = env.at(), fs0 = env.fs(t), b0 = boxOf(t, at.get(t) || ID, fs0); if (!b0 || !(b0.w > 0)) return null; const inside = (b, c, e = 1.5) => b.x >= c.x - e && b.y >= c.y - e && b.x + b.w <= c.x + c.w + e && b.y + b.h <= c.y + c.h + e; let c = null;
        const go = k => { if (typeof k === 'string' || SKIP.has(k.tag) || isText(k)) return; if (/^(rect|circle|ellipse|path|polygon)$/.test(k.tag)) { const b = boxOf(k, at.get(k) || ID); if (b && inside(b0, b) && (!c || b.w * b.h < c.w * c.h)) c = b; } k.kids.forEach(go); }; let top = p; while (top.up) top = top.up; go(top.node);
        const fits = [[c, .6], [env.view, .35]].filter(([z]) => z && inside(b0, z, 4)).map(([z, min]) => { const left = Math.max(0, b0.x - z.x), right = Math.max(0, z.x + z.w - b0.x - b0.w); return {z, min, own: z === c, pad: Math.min(left, right, z === c ? z.w * .06 : 8)}; }); if (!fits.length) return null; const an = get(t, 'text-anchor');
        return () => { // d'abord dans sa case, sans descendre sous 60 % (il doit rester lisible) ; puis, quoi qu'il arrive, dans le dessin
            const b = boxOf(t, at.get(t) || ID, fs0); if (!b) return; let k = 1; fits.forEach(({z, min, own, pad}) => { const L = z.x + pad, R = z.x + z.w - pad, room = an === 'middle' ? 2 * Math.min(b.x + b.w / 2 - L, R - b.x - b.w / 2) : an === 'end' ? b.x + b.w - L : R - b.x; k = Math.min(k, Math.max(min, Math.min(1, room / Math.max(1, b.w), own ? (z.h * .96) / Math.max(1, b.h) : 1))); }); if (!(k < .985)) return;
            set(t, 'font-size', String(r3(fs0 * k))); nodes(t).forEach(x => { if (num(get(x, 'dy'))) set(x, 'dy', String(r3(num(get(x, 'dy')) * k))); if (get(x, 'font-size')) set(x, 'font-size', String(r3(num(get(x, 'font-size')) * k))); }); };
    }
    let seq = 0;
    function retouch(p, ch, env) {
        const n = p.node, at = p.parent.kids.indexOf(n); if (at < 0) return;
        if (ch.h) { p.parent.kids.splice(at, 1); return; }
        const texts = textsIn(n);
        if (ch.t !== undefined && texts.length) { const T = Array.isArray(ch.t) ? ch.t : sameTexts(texts) ? texts.map(() => ch.t) : [ch.t]; T.forEach((s, i) => { const t = texts[i]; if (!t || typeof s !== 'string' || ((ch.w?.[i] ?? (Array.isArray(ch.t) ? '' : ch.w?.[0])) && (ch.w[i] ?? ch.w[0]) !== hash(linesOf(t)))) return; const fit = ch.ts === undefined ? fitter(t, p, env) : null; if (get(t, 'textLength') !== null) { t.at?.delete('textLength'); t.at?.delete('lengthAdjust'); } const L = s.split('\n'), keep = nodes(t).filter(k => k.tag === 'title'), inPath = nodes(t).find(k => k.tag === 'textPath'); if (inPath) { inPath.kids = [esc(s.replace(/\n/g, ' '))]; return; }
            const old = nodes(t).filter(k => k.tag === 'tspan'), x = get(t, 'x') ?? get(old[0] || t, 'x') ?? '0', dy = (() => { const d = old.slice(1).map(k => num(get(k, 'dy'))).find(v => v > 0); return d || num(get(t, 'font-size'), 12) * 1.2; })();
            t.kids = [...keep, ...(L.length > 1 ? L.map((l, j) => el('tspan', {x, dy: j ? String(r3(dy)) : '0'}, [esc(l) || ' '])) : [esc(s)])]; if (old.length && get(old[0], 'y') !== null && get(t, 'y') === null) set(t, 'y', get(old[0], 'y')); fit?.(); }); }
        if (ch.c) { const main = mainColor(n, env.grads);
            const map = v => { const id = gradId(v), g = id && env.grads.get(id); if (g) { const nid = `${id}r${(++seq).toString(36)}`, k = clone(g); set(k, 'id', nid); nodes(k).forEach(s => { const c = hex6(get(s, 'stop-color')); if (c) set(s, 'stop-color', recolorOf(c, main, ch.c)); }); env.defs.push(k); return `url(#${nid})`; } const c = hex6(v); return c ? recolorOf(c, main, ch.c) : v; };
            const memo = new Map(), one = v => { if (!memo.has(v)) memo.set(v, map(v)); return memo.get(v); }, only = !!texts.length && onlyTexts(n);
            let any = false; const go = k => { if (typeof k === 'string' || SKIP.has(k.tag)) return; if (isText(k) && !only) { if (hex6(get(k, 'fill')) === main) set(k, 'fill', one(get(k, 'fill'))); } else { const f = get(k, 'fill'), s = get(k, 'stroke'); if (f && f !== 'none') { const v = one(f); if (v !== f) { set(k, 'fill', v); any = true; } } if (s && s !== 'none') { const v = one(s); if (v !== s) { set(k, 'stroke', v); any = true; } } } k.kids.forEach(go); }; go(n);
            if (!any && (only || !main || (n.tag !== 'g' && !get(n, 'fill')))) set(n, 'fill', ch.c); }
        if (ch.st || (ch.sw !== undefined && ch.sw !== 1)) { const only = !!texts.length && onlyTexts(n); let any = 0; const go = (k, inh) => { if (typeof k === 'string' || SKIP.has(k.tag) || (isText(k) && !only)) return; const s = get(k, 'stroke'), own = s && s !== 'none'; if (own) { any++; if (ch.st) set(k, 'stroke', ch.st); } if (ch.sw !== undefined && (own || get(k, 'stroke-width') !== null)) set(k, 'stroke-width', String(r3(num(get(k, 'stroke-width'), 1) * ch.sw))); k.kids.forEach(c => go(c, inh || own)); }; go(n, false);
            if (!any && ch.st && only) texts.forEach(t => { set(t, 'stroke', ch.st); set(t, 'stroke-width', String(r3(Math.max(.5, num(get(t, 'font-size'), 12) * .06 * (ch.sw ?? 1))))); set(t, 'paint-order', 'stroke'); set(t, 'stroke-linejoin', 'round'); });
            else if (!any && ch.st) { const go2 = k => { if (typeof k === 'string' || SKIP.has(k.tag) || isText(k)) return; if (SHAPE.has(k.tag) && k.tag !== 'image') { set(k, 'stroke', ch.st); set(k, 'stroke-width', String(r3(Math.max(.5, 1.5 * (ch.sw ?? 1))))); } k.kids.forEach(go2); }; go2(n); } }
        texts.forEach(t => { if (ch.tc) { set(t, 'fill', ch.tc); nodes(t).forEach(k => { if (get(k, 'fill')) set(k, 'fill', ch.tc); }); } if (ch.f) set(t, 'font-family', ch.f); if (ch.b !== undefined) set(t, 'font-weight', ch.b ? '700' : '400'); if (ch.i !== undefined) set(t, 'font-style', ch.i ? 'italic' : 'normal');
            if (ch.ts !== undefined && ch.ts !== 1) { set(t, 'font-size', String(r3(num(get(t, 'font-size'), 12) * ch.ts))); nodes(t).forEach(k => { if (num(get(k, 'dy'))) set(k, 'dy', String(r3(num(get(k, 'dy')) * ch.ts))); if (get(k, 'font-size')) set(k, 'font-size', String(r3(num(get(k, 'font-size')) * ch.ts))); }); } });
        if (ch.img && ch.iw && ch.iw !== hash(tipKey(p.name))) { ch = {...ch}; delete ch.img; }
        const box = ch.img || ch.s !== undefined || ch.r !== undefined ? boxOf(n) : null; let body = n;
        if (ch.img && box && (box.w > 0 || box.h > 0)) { const id = `rdi${(++seq).toString(36)}`, B = around(box, ch.img.m || 0), im = el('image', {href: ch.img.href, x: String(r3(B.x)), y: String(r3(B.y)), width: String(r3(B.w)), height: String(r3(B.h)), preserveAspectRatio: ch.img.fit === 'fill' ? 'none' : `xMidYMid ${ch.img.fit === 'contain' ? 'meet' : 'slice'}`}); let clip = null;
            if (ch.img.shape === 'round') clip = el('ellipse', {cx: String(r3(box.x + box.w / 2)), cy: String(r3(box.y + box.h / 2)), rx: String(r3(box.w / 2)), ry: String(r3(box.h / 2))});
            else if (ch.img.shape === 'piece') { let best = null, ba = 0; const go = (k, tr) => { if (typeof k === 'string' || SKIP.has(k.tag)) return; const t2 = get(k, 'transform') ? `${tr} ${get(k, 'transform')}`.trim() : tr; if (/^(rect|circle|ellipse|path|polygon)$/.test(k.tag) && get(k, 'fill') !== 'none') { const b = boxOf(k); if (b && b.w * b.h > ba) { ba = b.w * b.h; best = [k, t2]; } } k.kids.forEach(c => go(c, t2)); }; go(n, ''); if (best) { clip = clone(best[0]); clip.kids = []; if (best[1]) set(clip, 'transform', best[1]); } }
            if (clip) { env.defs.push(el('clipPath', {id}, [clip])); }
            if (ch.img.m && get(n, 'data-rk') !== null) set(im, 'data-rm', String(ch.img.m)); // l'écran « Refaire le dessin » : la marge invisible autour du morceau redessiné
            const tip = nodes(n).find(k => k.tag === 'title'), pcA = {}; ['data-pc', 'data-pn', 'data-rk', 'class', 'data-cq-layer'].forEach(k => { const v = get(n, k); if (v !== null) pcA[k] = v; }); body = el('g', pcA, [...(tip ? [clone(tip)] : []), clip ? el('g', {'clip-path': `url(#${id})`}, [im]) : im]); }
        const tr = []; if (ch.dx || ch.dy) tr.push(`translate(${r3((ch.dx || 0) * env.k)} ${r3((ch.dy || 0) * env.k)})`);
        if (box && (ch.s !== undefined || ch.r !== undefined)) { const cx = r3(box.x + box.w / 2), cy = r3(box.y + box.h / 2); tr.push(`translate(${cx} ${cy})`); if (ch.r) tr.push(`rotate(${r3(ch.r)})`); if (ch.s !== undefined && ch.s !== 1) tr.push(`scale(${r3(ch.s)})`); tr.push(`translate(${-cx} ${-cy})`); }
        const wrap = tr.length || ch.op !== undefined ? el('g', {'data-rd': '1', ...(tr.length ? {transform: tr.join(' ')} : {}), ...(ch.op !== undefined ? {opacity: String(ch.op)} : {})}, [body]) : body;
        p.parent.kids[at] = wrap; if (ch.z) env.z.push([p.parent.kids, wrap, ch.z]);
    }
    /** « devant tout », « derrière tout » : à la fin, tous ensemble ; entre eux, ils gardent l'ordre du dessin (z : du dernier au premier) */
    function stack(z) {
        const out = (K, w) => { const i = K.indexOf(w); if (i < 0) return false; K.splice(i, 1); return true; };
        z.filter(x => x[2] > 0).reverse().forEach(([K, w]) => { if (out(K, w)) K.push(w); });
        z.filter(x => x[2] < 0).forEach(([K, w]) => { if (!out(K, w)) return; const first = K.findIndex(k => typeof k !== 'string' && !SKIP.has(k.tag) && !/(^| )dg-bg( |$)/.test(get(k, 'class') || '') && get(k, 'data-pc') !== 'fond'); K.splice(first < 0 ? K.length : first, 0, w); });
    }
    /** « width="100%" » (le fond de la page) écrit en vraies mesures : une fois pris à part, un morceau n'a plus le même cadre */
    function plain(top) {
        if (!top) return top; const v = places(top).view; if (v) walk(top, n => { [['x', v.w, v.x], ['y', v.h, v.y], ['width', v.w, 0], ['height', v.h, 0]].forEach(([a, d, o]) => { const t = n.tag !== 'svg' && /^(rect|image|use|foreignObject)$/.test(n.tag) && n.raw.includes('%') ? get(n, a) : null; if (t && /%\s*$/.test(t)) set(n, a, String(r3(o + num(parseFloat(t)) * d / 100))); }); return true; });
        return top;
    }
    /** au besoin seulement : où est chaque nœud (matrice), sa taille de texte héritée, et le cadre du dessin */
    function places(top) {
        let at = null, fs = null; const go = (n, m, f) => nodes(n).forEach(k => { const f2 = num(get(k, 'font-size'), f); at.set(k, m); fs.set(k, f2); go(k, get(k, 'transform') ? mul(m, matrixOf(get(k, 'transform'))) : m, f2); }), init = () => { if (!at) { at = new Map(); fs = new Map(); go(top, ID, 12); } };
        const s = nodes(top).find(k => k.tag === 'svg'), v = String((s && get(s, 'viewBox')) || '').trim().split(/[\s,]+/).map(Number), w = num(s && get(s, 'width')), h = num(s && get(s, 'height'));
        return {at: () => (init(), at), fs: n => (init(), fs.get(n) || 12), view: v.length === 4 && v.every(Number.isFinite) && v[2] > 0 ? {x: v[0], y: v[1], w: v[2], h: v[3]} : w > 0 && h > 0 ? {x: 0, y: 0, w, h} : null};
    }
    /** le dessin avec ses retouches ; sans retouche (ou si le dessin n'est pas lisible) : le même, à l'octet près ; pieces : une liste vide à remplir → chaque morceau porte sa clé (data-rk) pour l'écran */
    function apply(svg, rd, {pieces: list = null, noms = {}, W = 0} = {}) {
        const R0 = clean(rd) || (list ? {m: {}} : null); if (!R0) return svg; const top = parse(svg); if (!top) return svg;
        const L = find(top); if (list) { list.push(...listOf(L, noms)); L.forEach(p => set(p.node, 'data-rk', p.key)); } const env = {grads: gradients(top), defs: [], z: [], k: W > 0 && R0.W > 0 ? W / R0.W : 1, ...places(top)}, all = {}; Object.entries(R0.m).forEach(([k, v]) => { if (k.endsWith(':*')) all[k.slice(0, -2)] = v; }); seq = 0; let n = 0;
        // les morceaux du dedans d'abord : le dehors est ensuite déplacé avec eux
        for (const p of L.slice().reverse()) { const a = all[p.role], b = R0.m[p.key]; if (!a && !b) continue; n++; try { retouch(p, {...(a || {}), ...(b || {})}, env); } catch (e) { root.console?.error?.(e); } }
        stack(env.z); if (!n) return list ? str(top) : svg; if (env.defs.length) { const s = nodes(top).find(k => k.tag === 'svg'); s.kids.unshift(el('defs', {}, env.defs)); }
        return str(top);
    }
    /** l'empreinte des textes d'un morceau (à garder avec un texte réécrit : w), et de son nom (avec une image : iw) */
    const markOf = info => ({w: (info?.texts || []).map(hash), iw: hash(tipKey(info?.name || ''))});
    /** les retouches qui servent vraiment dans ce dessin-ci (à donner avec un diagramme qu'on partage : rien d'une personne masquée) */
    function prune(svg, rd) { const c = clean(rd); if (!c) return null; const top = parse(svg), L = top ? find(top) : [], by = new Map(L.map(p => [p.key, p])), roles = new Set(L.map(p => p.role)), m = {};
        Object.entries(c.m).forEach(([k, v]) => { if (k.endsWith(':*') ? !roles.has(k.slice(0, -2)) : !by.has(k)) return; const p = by.get(k), x = {...v}; if (p && x.t && x.w) { const T = textsIn(p.node).map(t => hash(linesOf(t))), t = (Array.isArray(x.t) ? x.t : [x.t]).map((s, i) => (x.w[i] && x.w[i] !== T[i] ? null : s)); if (t.some(s => s !== null)) x.t = Array.isArray(x.t) ? t : t[0]; else delete x.t; } if (x.img && (x.img.cf || (p && x.iw && x.iw !== hash(tipKey(p.name))))) delete x.img; m[k] = x; });
        return clean({...c, m}); }
    /** les textes posés tout près d'une forme et qui parlent d'elle (« 42 » et « Treignac » pour « Treignac : 42 ») : ils la suivent quand on la déplace ou la cache.
     *  Un nom partagé par plusieurs formes (le village sous trois barres) ne suit personne. svg : le dessin nu → les clés de ces textes */
    function mates(svg, keys) {
        const top = parse(svg); if (!top) return []; const want = new Set([].concat(keys || [])), L = find(top), shapes = L.filter(p => p.role === 'a'), texts = L.filter(p => p.role === 't' && !p.up); if (!texts.length || !shapes.some(p => want.has(p.key))) return [];
        const at = new Map(), go = (n, m) => nodes(n).forEach(k => { at.set(k, m); go(k, get(k, 'transform') ? mul(m, matrixOf(get(k, 'transform'))) : m); }); go(top, ID);
        const words = p => new Set(String(p.name).split(/\s?:\s|\s(?:·|—|–)\s|\s*[()]\s*/).filter(w => w.trim()).map(keyOf)), W1 = new Map(shapes.map(p => [p, words(p)])), T1 = new Map(texts.map(t => [t, keyOf(t.name)])), box = new Map(), boxAt = p => { if (!box.has(p)) box.set(p, boxOf(p.node, at.get(p.node) || ID)); return box.get(p); }, out = new Set();
        for (const p of shapes) { if (!want.has(p.key)) continue; const r = boxAt(p); if (!r) continue;
            W1.get(p).forEach(w => { const T = texts.filter(t => T1.get(t) === w); if (!T.length || shapes.reduce((n, x) => n + (W1.get(x).has(w) ? 1 : 0), 0) > T.length) return; let best = null, bd = Infinity;
                T.forEach(t => { const b = boxAt(t); if (!b) return; const d = Math.hypot(Math.max(r.x - b.x - b.w, 0, b.x - r.x - r.w), Math.max(r.y - b.y - b.h, 0, b.y - r.y - r.h)); if (d < bd && d <= b.h * 1.3) { bd = d; best = t; } }); if (best) out.add(best.key); }); }
        return [...out].filter(k => !want.has(k));
    }
    /** les pastilles de la légende qui parlent des morceaux choisis, et d'eux seuls : la même couleur dans le dessin nu, portée par aucun autre morceau.
     *  Elles prennent la nouvelle couleur avec eux. keys : des clés, ou « rôle:* » */
    function chips(svg, keys) {
        const top = parse(svg); if (!top) return []; const L = find(top), C = L.filter(p => p.role === 'legende.c'), want = new Set([].concat(keys || [])); if (!C.length) return []; const grads = gradients(top), of = new Map(), roles = new Set(CLS.map(x => x[1]));
        const chosen = p => want.has(p.key) || want.has(p.role + ':*'); L.forEach(p => { if (p.role === 't' || /\.[tc]\d*$/.test(p.role) || roles.has(p.role)) return; const c = mainColor(p.node, grads); if (!c) return; if (!of.has(c)) of.set(c, [0, 0]); of.get(c)[chosen(p) ? 0 : 1]++; });
        return C.filter(p => !chosen(p) && (n => n && n[0] > 0 && !n[1])(of.get(mainColor(p.node, grads)))).map(p => p.key);
    }
    /** combien de retouches ont trouvé leur morceau : {used, asleep: [clés]} */
    function stats(svg, rd) { const R0 = clean(rd); if (!R0) return {used: 0, asleep: []}; const top = parse(svg), L = top ? find(top) : [], k = new Set(L.map(p => p.key)), r = new Set(L.map(p => p.role)), asleep = Object.keys(R0.m).filter(x => (x.endsWith(':*') ? !r.has(x.slice(0, -2)) : !k.has(x))); return {used: Object.keys(R0.m).length - asleep.length, asleep}; }

    /* ═════════ Vers les outils ═════════ */
    /** chaque morceau dans son propre SVG : [{key, name, svg, box}] (l'atelier de mise en page : un bloc par morceau) */
    function explode(svg, max = 200) {
        const top = plain(parse(svg)); if (!top) return []; const root0 = nodes(top).find(n => n.tag === 'svg'), L = find(top).filter(p => !p.up && p.parent).slice(0, max), defs = []; walk(top, n => { if (n.tag === 'defs') { defs.push(str(n)); return false; } return true; });
        const chain = new Map(); const map = (n, m) => nodes(n).forEach(k => { chain.set(k, m); const t = get(k, 'transform'); map(k, t ? [...m, t] : m); }); map(root0, []); const keep = ['font-family', 'color', 'fill', 'font-size'].map(k => [k, get(root0, k)]).filter(x => x[1]);
        const one = (key, name, g, pad = 3) => { const b = boxOf(g); if (!b || b.w <= 0 && b.h <= 0) return null; const x = r3(b.x - pad), y = r3(b.y - pad), w = r3(b.w + pad * 2), h = r3(b.h + pad * 2), inner = str(g);
            return {key, name, box: {x, y, w, h}, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}"${keep.map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${defs.filter(d => [...d.matchAll(/id="([^"]+)"/g)].some(m => inner.includes(`#${m[1]}`))).join('')}${inner}</svg>`}; };
        const under = p => { const trs = chain.get(p.node) || []; return trs.length ? el('g', {transform: trs.join(' ')}, [p.node]) : p.node; };
        const out = L.map(p => one(p.key, p.name, under(p))).filter(Boolean);
        // ce qui n'est pas un morceau à part (ou qui dépasse le nombre de blocs) : tout le reste, en un seul bloc, juste au-dessus du fond
        L.forEach(p => { const i = p.parent.kids.indexOf(p.node); if (i >= 0) p.parent.kids.splice(i, 1); }); const rest = one('reste', i18n('Le reste du dessin'), el('g', {}, root0.kids.filter(k => typeof k !== 'string')), 0);
        if (rest) out.splice(out[0]?.key === 'page' ? 1 : 0, 0, rest); return out;
    }
    /** un seul morceau dans son propre SVG, avec de la place autour (m : part de sa taille) : à redessiner, puis à reposer au même endroit ({href, fit: 'fill', m}) */
    function lift(svg, key, m = .25) {
        const top = plain(parse(svg)), p = top && find(top).find(x => x.key === key); if (!p) return null; const root0 = nodes(top).find(n => n.tag === 'svg'), b = boxOf(p.node); if (!b) return null; const B = around(b, m), defs = [], inner = str(p.node); walk(top, n => { if (n.tag === 'defs') { defs.push(str(n)); return false; } return true; });
        const keep = ['font-family', 'color', 'fill', 'font-size'].map(k => [k, get(root0, k)]).filter(x => x[1]), k = Math.max(1, Math.min(12, 640 / Math.max(B.w, B.h)));
        return {name: p.name, w: r3(B.w * k), h: r3(B.h * k), m, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r3(B.x)} ${r3(B.y)} ${r3(B.w)} ${r3(B.h)}" width="${r3(B.w * k)}" height="${r3(B.h * k)}"${keep.map(([a, v]) => ` ${a}="${esc(v)}"`).join('')}>${defs.filter(d => [...d.matchAll(/id="([^"]+)"/g)].some(x => inner.includes(`#${x[1]}`))).join('')}${inner}</svg>`};
    }
    /** le même dessin, chaque morceau portant son nom en id (le Dessin vectoriel en fait des groupes nommés) */
    function named(svg) { const top = parse(svg); if (!top) return svg; find(top).forEach(p => { if (p.node.tag === 'g') set(p.node, 'id', line(p.name, 40) || p.key); }); return str(top); }

    ext.refaireCore = {apply, pieces, info, clean, looksOnly, recast, merge, explode, lift, named, mates, chips, stats, prune, markOf, svgHref, svgText, room, recolorOf, keyOf, parse, write: str, boxOf: s => { const t = parse(s); const n = t && nodes(t)[0]; return n ? boxOf(n) : null; }, hex6, KMAX, IMG1};
})(typeof window !== 'undefined' ? window : globalThis);
