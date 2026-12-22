/* LCNDA — 🎬 Diagrammes animés, pour TOUTES les sortes (maquette validée docs/design/diagrammes-animes.html, propositions 21 et 22).
 *  22. 🎬 Entrée en scène : se dessine, pousse, un par un, en fondu ; au choix, à l'écran, dans la vidéo et dans le Studio.
 *      spec.o.entree = {how: 'draw' | 'grow' | 'one' | 'fade', dur (s), order: '' | 'x' | 'rev', show (la jouer là où le diagramme est posé)}
 *  21. 🔀 Un diagramme devient un autre : chaque élément garde sa couleur et voyage jusqu'à sa nouvelle place.
 *      spec.o.devient = {list: [{kind} | {id, name}, …], dur (s), hold (s), back (revenir au premier)}
 *      {kind} : les mêmes données sous une autre forme ; {id} : un autre de mes diagrammes. On ne fait voyager les éléments que si les
 *      deux dessins montrent les mêmes noms avec les mêmes chiffres ; sinon check() dit pourquoi, et le passage se fait en fondu.
 *
 *  Tout se calcule sur le SVG fini (du texte) : aucune sorte n'est à modifier, rien n'a besoin du navigateur (essais dans Node), et l'image d'un
 *  instant ne dépend pas de l'image d'avant. Sans film demandé, ou au bout de l'entrée, le SVG est rendu tel quel, au caractère près.
 *  L'instant voyage dans le spec : o.__ent (0 → 1, l'entrée seule) ou o.__film (0 → 1, le film entier) ; ext.diagramRender.svg les comprend.
 *  La lecture est commune : film(spec) → {dur, hold, years, svg(s), label(s)…} pour la barre ▶ de ⚙️ Personnaliser (heritage-diagram-perso.js) ;
 *  animParam(spec) pour le Studio (heritage-anim-render.js). Le film joue aussi le réglage « avance » (animParams, 0 → 1) des sortes qui
 *  se construisent (heritage-diagram-anime-construit.js) et les années de celles qui ont des dates.
 *  Les fonds de carte et les diagrammes choisis sont préparés avant de dessiner : ready(spec, {share}) → spec avec __devs (jamais enregistré) ;
 *  share : ce qui sort de l'app, sans les personnes vivantes.
 *  API : ext.diagramAnime = {HOWS, entry, enter, film, animParam, check, convert, targets, ready, posed, section, pane…}
 *  Essai : tests/test-diagrammes-animes-3.js. Textes : assets/i18n/src/diagrammes-animes-tous.tsv */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const A = () => root.LCNDA_APP || {};
    const R = () => ext.diagramRender;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const unesc = s => String(s).replace(/&(lt|gt|quot|apos|#39|#x27|amp);/g, (m, k) => ({lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'", amp: '&'}[k]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const num = (v, d) => { if (v === '' || v === null || v === undefined || typeof v === 'object') return d; const n = Number(String(v).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : d; };
    const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
    const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, out3 = k => 1 - (1 - clamp(k, 0, 1)) ** 3;
    const kiosk = () => !!(root.LCNDA_GUEST || root.document?.body?.classList?.contains('is-kiosk') || root.document?.documentElement?.classList?.contains('base-readonly'));
    const calm = () => { const c = root.document?.documentElement?.classList; return !!(c?.contains?.('a11y-calm') || c?.contains?.('a11y-reduce-motion') || root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches); };

    /* ═════════ Le SVG lu comme un arbre ═════════ */
    const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\/([\w:-]+)\s*>|<([\w:-]+)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>|[^<]+/g;
    function parse(svg) {
        const top = {tag: '', a: '', kids: [], up: null}; let cur = top, m; TOKEN.lastIndex = 0;
        while ((m = TOKEN.exec(svg))) {
            if (m[1]) { let n = cur; while (n && n.tag !== m[1]) n = n.up; if (n?.up) cur = n.up; }
            else if (m[2]) { const n = {tag: m[2], a: m[3], kids: [], up: cur}; cur.kids.push(n); if (!m[4]) cur = n; }
            else cur.kids.push({text: m[0]});
        }
        return top.kids.find(n => n.tag === 'svg') || null;
    }
    const attr = (n, k) => { const m = (n.a || '').match(new RegExp(`(?:^|\\s)${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)); return m ? m[1] ?? m[2] : undefined; };
    /** la valeur d'une propriété : le style écrit passe devant l'attribut */
    const prop = (n, k) => { const s = attr(n, 'style'), m = s && s.match(new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;]+)`)); return m ? m[1].trim() : attr(n, k); };
    const inner = n => n.kids.map(str).join('');
    const str = n => (n.text !== undefined ? n.text : `<${n.tag}${n.a}${n.kids.length ? `>${inner(n)}</${n.tag}>` : '/>'}`);
    const setAttr = (a, k, v) => a.replace(new RegExp(`(^|\\s)${k}\\s*=\\s*(?:"[^"]*"|'[^']*')`), '$1') + ` ${k}="${v}"`;
    /** des propriétés posées par-dessus celles de l'élément (dans son style : elles passent devant la feuille de style du dessin) */
    const withStyle = (n, css) => { const old = attr(n, 'style'); return setAttr(n.a, 'style', `${old ? old.replace(/;?\s*$/, ';') : ''}${css}`); };
    const SKIP = new Set(['defs', 'style', 'clipPath', 'mask', 'marker', 'pattern', 'symbol', 'title', 'desc', 'metadata', 'filter', 'linearGradient', 'radialGradient', 'animate', 'animateTransform', 'animateMotion', 'set', 'script']);
    const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
    const titleOf = n => { const t = n.kids?.find(x => x.tag === 'title'); return t ? unesc(inner(t)).trim() : ''; };

    /* ─── Géométrie : matrices, contours ─── */
    const ID = [1, 0, 0, 1, 0, 0];
    const mul = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
    const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    const NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
    function matrixOf(t) {
        let m = ID; if (!t) return m;
        for (const [, f, a] of t.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
            const v = (a.match(NUM) || []).map(Number), c = Math.cos((v[0] || 0) * Math.PI / 180), s = Math.sin((v[0] || 0) * Math.PI / 180);
            if (f === 'translate') m = mul(m, [1, 0, 0, 1, v[0] || 0, v[1] || 0]);
            else if (f === 'scale') m = mul(m, [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0]);
            else if (f === 'rotate') { if (v.length > 2) m = mul(m, [1, 0, 0, 1, v[1], v[2]]); m = mul(m, [c, s, -s, c, 0, 0]); if (v.length > 2) m = mul(m, [1, 0, 0, 1, -v[1], -v[2]]); }
            else if (f === 'matrix' && v.length === 6) m = mul(m, v);
            else if (f === 'skewX') m = mul(m, [1, 0, Math.tan(v[0] * Math.PI / 180), 1, 0, 0]); else if (f === 'skewY') m = mul(m, [1, Math.tan(v[0] * Math.PI / 180), 0, 1, 0, 0]);
        }
        return m;
    }
    /** un tracé → ses morceaux [[x, y]…] (courbes en petits segments) et les centres de ses arcs */
    function flatten(d) {
        const subs = [], centers = []; let cur = null, x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, last = '';
        const to = (a, b) => { x = a; y = b; if (!cur) { cur = [[sx, sy]]; subs.push(cur); } cur.push([x, y]); };
        const bez = (x1, y1, x2, y2, x3, y3) => { const x0 = x, y0 = y; for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; to(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3); } px = x2; py = y2; };
        const arc = (rx, ry, rot, big, sweep, X, Y) => {
            rx = Math.abs(rx); ry = Math.abs(ry); if (!rx || !ry || (X === x && Y === y)) return to(X, Y);
            const f = rot * Math.PI / 180, c = Math.cos(f), s = Math.sin(f), dx = (x - X) / 2, dy = (y - Y) / 2, x1 = c * dx + s * dy, y1 = -s * dx + c * dy, l = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
            const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1) / (rx * rx * y1 * y1 + ry * ry * x1 * x1 || 1))) * (big === sweep ? -1 : 1), cx1 = q * rx * y1 / ry, cy1 = -q * ry * x1 / rx, cx = c * cx1 - s * cy1 + (x + X) / 2, cy = s * cx1 + c * cy1 + (y + Y) / 2;
            const a0 = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx); let da = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - a0; if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI;
            centers.push([cx, cy]); const n = Math.max(2, Math.ceil(Math.abs(da) / .2));
            for (let i = 1; i <= n; i++) { const a = a0 + da * i / n, ex = rx * Math.cos(a), ey = ry * Math.sin(a); to(cx + c * ex - s * ey, cy + s * ex + c * ey); }
            x = X; y = Y;
        };
        for (const [, cmd, body] of String(d || '').matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
            const C = cmd.toUpperCase(), rel = cmd !== C, need = {M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0}[C];
            if (C === 'Z') { if (cur) { cur.push([sx, sy]); cur.closed = true; } x = sx; y = sy; cur = null; last = 'Z'; continue; }
            let v; if (C === 'A') { v = []; for (const m of body.matchAll(/([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([01])[\s,]*([01])[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi)) v.push(...m.slice(1).map(Number)); } else v = (body.match(NUM) || []).map(Number);
            for (let i = 0; i + need <= v.length; i += need) {
                const p = v.slice(i, i + need), X = k => p[k] + (rel ? x : 0), Y = k => p[k] + (rel ? y : 0);
                if (C === 'M' && i === 0) { sx = X(0); sy = Y(1); x = sx; y = sy; cur = [[x, y]]; subs.push(cur); }
                else if (C === 'M' || C === 'L') to(X(0), Y(1)); else if (C === 'H') to(X(0), y); else if (C === 'V') to(x, Y(0));
                else if (C === 'C') bez(X(0), Y(1), X(2), Y(3), X(4), Y(5));
                else if (C === 'S') { const a = 'CS'.includes(last) ? [2 * x - px, 2 * y - py] : [x, y]; bez(a[0], a[1], X(0), Y(1), X(2), Y(3)); }
                else if (C === 'Q' || C === 'T') { const q = C === 'Q' ? [X(0), Y(1)] : 'QT'.includes(last) ? [2 * x - px, 2 * y - py] : [x, y], ex = C === 'Q' ? X(2) : X(0), ey = C === 'Q' ? Y(3) : Y(1); bez(x + 2 / 3 * (q[0] - x), y + 2 / 3 * (q[1] - y), ex + 2 / 3 * (q[0] - ex), ey + 2 / 3 * (q[1] - ey), ex, ey); [px, py] = q; }
                else if (C === 'A') arc(p[0], p[1], p[2], p[3], p[4], X(5), Y(6));
                last = C;
            }
        }
        return {subs: subs.filter(s => s.length > 1), centers};
    }
    const textW = (s, fs) => (R()?.textW ? R().textW(s, fs) : String(s).length * fs * .55);
    /** la forme d'un élément, dans son propre repère : {subs, centers, closed} ou null */
    function shapeOf(n) {
        const g = k => num(attr(n, k), 0);
        if (n.tag === 'rect' || n.tag === 'image' || n.tag === 'svg') { const x = g('x'), y = g('y'), w = g('width'), h = g('height'); return w > 0 && h > 0 ? {subs: [[[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]], centers: [], closed: true} : null; }
        if (n.tag === 'circle' || n.tag === 'ellipse') { const cx = g('cx'), cy = g('cy'), rx = n.tag === 'circle' ? g('r') : g('rx'), ry = n.tag === 'circle' ? rx : g('ry'); if (!(rx > 0) || !(ry > 0)) return null; return {subs: [Array.from({length: 25}, (_, i) => [cx + rx * Math.cos(i / 12 * Math.PI), cy + ry * Math.sin(i / 12 * Math.PI)])], centers: [[cx, cy]], closed: true}; }
        if (n.tag === 'line') return {subs: [[[g('x1'), g('y1')], [g('x2'), g('y2')]]], centers: [], closed: false};
        if (n.tag === 'polyline' || n.tag === 'polygon') { const v = (attr(n, 'points') || '').match(NUM)?.map(Number) || [], p = []; for (let i = 0; i + 1 < v.length; i += 2) p.push([v[i], v[i + 1]]); if (p.length < 2) return null; if (n.tag === 'polygon') p.push(p[0].slice()); return {subs: [p], centers: [], closed: n.tag === 'polygon'}; }
        if (n.tag === 'path') { const f = flatten(attr(n, 'd')); return f.subs.length ? {...f, closed: /z\s*$/i.test(attr(n, 'd') || '')} : null; }
        if (n.tag === 'text') { const fs = num(prop(n, 'font-size'), 12), w = textW(unesc(inner(n).replace(/<title>[\s\S]*?<\/title>|<[^>]*>/g, '')), fs) || fs, an = prop(n, 'text-anchor'), x = g('x') - (an === 'middle' ? w / 2 : an === 'end' ? w : 0), y = g('y') - (prop(n, 'dominant-baseline') === 'middle' ? .5 : .8) * fs; return {subs: [[[x, y], [x + w, y], [x + w, y + fs], [x, y + fs], [x, y]]], centers: [], closed: true}; }
        return null;
    }
    const lenOf = subs => subs.reduce((t, s) => { for (let i = 1; i < s.length; i++) t += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return t; }, 0);
    const boxOf = pts => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; pts.forEach(([x, y]) => { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }); return {x0: a, y0: b, x1: c, y1: d}; };

    /* ─── Ce qui bouge dans le dessin ─── */
    /** le corps du dessin (sans le titre, la légende, la source) : le groupe que compose vient de poser ; sinon ce qui reste */
    function bodyOf(tree, last) {
        const want = last ? `translate(${r2(last.x)} ${r2(last.y)})` : '', find = n => { for (const k of n.kids || []) { if (!k.tag || SKIP.has(k.tag)) continue; if (want && k.tag === 'g' && attr(k, 'transform') === want) return k; const x = k.tag === 'g' ? find(k) : null; if (x) return x; } return null; };
        return find(tree);
    }
    const FIXED = /(?:^|\s)(?:dg-bg|dg-title|dg-subtitle|dg-legend|dg-legtitle|dg-src|dg-fnote|dga?-src|dga-note)(?:\s|$)/;
    /** les morceaux du dessin, dans l'ordre : {n (nœud), m (matrice du parent), title, leaves: [{n, m, fill, stroke, sw}]} */
    function unitsOf(host) {
        const out = [];
        const leaf = (n, m, st) => ({n, m, fill: prop(n, 'fill') ?? st.fill, stroke: prop(n, 'stroke') ?? st.stroke, sw: prop(n, 'stroke-width') ?? st.sw});
        const inherit = (n, st) => ({fill: prop(n, 'fill') ?? st.fill, stroke: prop(n, 'stroke') ?? st.stroke, sw: prop(n, 'stroke-width') ?? st.sw});
        const leavesIn = (n, m, st, acc) => { if (!n.tag || SKIP.has(n.tag)) return acc; const mm = mul(m, matrixOf(attr(n, 'transform'))); if (n.tag === 'g' || n.tag === 'a') { const s2 = inherit(n, st); n.kids.forEach(k => leavesIn(k, mm, s2, acc)); } else acc.push(leaf(n, mm, st)); return acc; };
        const walk = (n, m, st) => (n.kids || []).forEach(k => {
            if (!k.tag || SKIP.has(k.tag)) return;
            if (k.tag === 'g' || k.tag === 'a') {
                const title = titleOf(k); if (title) { const L = leavesIn(k, m, st, []); if (L.length) out.push({n: k, m, title, leaves: L}); return; }
                walk(k, mul(m, matrixOf(attr(k, 'transform'))), inherit(k, st)); return;
            }
            out.push({n: k, m, title: titleOf(k), leaves: [leaf(k, mul(m, matrixOf(attr(k, 'transform'))), st)]});
        });
        walk(host.n || host, host.m || ID, {fill: undefined, stroke: undefined, sw: undefined}); return out;
    }
    const isText = u => u.leaves.every(l => l.n.tag === 'text');
    /** la forme d'un morceau dans l'image entière */
    function geoOf(u) { if (u.geo !== undefined) return u.geo; const pts = [], centers = []; let first = null; u.leaves.forEach(l => { const s = shapeOf(l.n); if (!s) return; s.subs.forEach(q => q.forEach(p => { const a = at(l.m, p[0], p[1]); if (!first) first = a; pts.push(a); })); s.centers.forEach(c => centers.push(at(l.m, c[0], c[1]))); }); return (u.geo = pts.length ? {...boxOf(pts), first, centers, pts} : null); }

    /* ═════════ 22. L'entrée en scène ═════════ */
    const HOWS = ['draw', 'grow', 'one', 'fade'], ORDERS = ['', 'x', 'rev'];
    const HOW_LABEL = {draw: 'Se dessine', grow: 'Pousse', one: 'Un par un', fade: 'En fondu'};
    /** o.entree complet et sûr, ou null */
    function entry(spec) { const e = spec?.o?.entree; if (!e || typeof e !== 'object' || !HOWS.includes(e.how)) return null; return {how: e.how, dur: clamp(num(e.dur, 2.5), .3, 60), order: ORDERS.includes(e.order) ? e.order : '', show: e.show !== false}; }

    /** le point d'où un morceau pousse, et dans quel sens : les barres de leur pied, les parts de leur centre commun, le reste de son milieu */
    function pivots(units) {
        const flat = m => Math.abs(m[1]) < 1e-9 && Math.abs(m[2]) < 1e-9, rects = units.filter(u => u.leaves.length === 1 && u.leaves[0].n.tag === 'rect' && flat(u.leaves[0].m) && geoOf(u));
        const near = v => Math.round(v * 2) / 2, top = (vals) => { const c = new Map(); vals.forEach(v => c.set(near(v), (c.get(near(v)) || 0) + 1)); let b = null; c.forEach((n, v) => { if (!b || n > b[1]) b = [v, n]; }); return b || [0, 0]; };
        if (rects.length >= 2) {
            const g = rects.map(geoOf), same = f => top(g.map(f))[1] >= g.length * .8;
            const share = (a0, a1, b0) => { const cols = new Map(), [base] = top(g.flatMap(q => [q[a0], q[a1]])); g.forEach(q => { const k = near(q[b0]); cols.set(k, cols.get(k) || near(q[a0]) === base || near(q[a1]) === base); }); return cols.size < 2 ? [0, base] : [[...cols.values()].filter(Boolean).length / cols.size, base]; };
            const [sv, yb] = share('y0', 'y1', 'x0'), [sh, xb] = share('x0', 'x1', 'y0'), wSame = same(q => q.x1 - q.x0), hSame = same(q => q.y1 - q.y0);
            const mode = sv >= .6 && sh < .6 ? 'v' : sh >= .6 && sv < .6 ? 'h' : wSame && !hSame ? 'v' : hSame && !wSame ? 'h' : '';
            if (mode) rects.forEach(u => { const q = geoOf(u); u.pv = mode === 'v' ? {x: q.x0, y: sv >= .6 ? yb : q.y1, dir: 'v'} : {x: sh >= .6 ? xb : q.x0, y: q.y0, dir: 'h'}; });
        }
        // des parts autour d'un même point (camembert, anneau, rose) : elles s'ouvrent depuis ce point
        const paths = units.filter(u => !u.pv && u.leaves[0].n.tag === 'path' && geoOf(u)), pick = f => { const c = new Map(); paths.forEach(u => { const p = f(geoOf(u)); if (p) { const k = `${Math.round(p[0])}|${Math.round(p[1])}`; c.set(k, {n: (c.get(k)?.n || 0) + 1, p}); } }); let b = null; c.forEach(v => { if (!b || v.n > b.n) b = v; }); return b && paths.length > 1 && b.n >= paths.length * .6 ? b.p : null; };
        const hub = pick(g => g.first) || pick(g => g.centers[0]); if (hub) paths.forEach(u => { u.pv = {x: hub[0], y: hub[1], dir: ''}; });
        return units;
    }
    /** la préparation d'un dessin (une fois) : ce qui est là dès le début, ce qui entre et quand */
    function planOf(svg, last, order = '') {
        const tree = parse(svg); if (!tree) return null;
        const body = bodyOf(tree, last), units = [], deco = [];
        if (body) {
            let m = matrixOf(attr(body, 'transform')); for (let p = body.up; p && p !== tree; p = p.up) m = mul(matrixOf(attr(p, 'transform')), m);
            units.push(...unitsOf({n: body, m}));
            // ce qui est posé par-dessus (annotations, lignes de repère) : à la fin
            const sib = body.up?.kids || [], i = sib.indexOf(body); sib.slice(i + 1).forEach(k => { if (k.tag === 'g' && /(?:^|\s)dg-(?:note|ref)/.test(attr(k, 'class') || '')) deco.push(k); });
        } else unitsOf({n: {kids: tree.kids.filter(k => !FIXED.test(attr(k, 'class') || ''))}, m: ID}).forEach(u => units.push(u));
        const marks = units.filter(u => u.title), named = marks.length >= 2, movers = [];
        // le cadre (axes, fond de carte) est déjà là : tout ce qui vient avant le premier élément nommé, et les images de fond
        let seen = !named, run = [], prev = null; const flush = () => { run.forEach((u, j) => { u.of = run.length <= 3 && prev ? prev : null; u.pos = (j + 1) / run.length; }); run = []; };
        units.forEach(u => {
            if (named && u.title) { flush(); seen = true; prev = u; u.mark = true; movers.push(u); return; }
            if (!seen || (!named && u.leaves.length === 1 && u.leaves[0].n.tag === 'image')) { u.frame = true; return; }
            if (named) { run.push(u); movers.push(u); } else { u.mark = true; movers.push(u); }
        }); flush();
        // le rang de chaque élément nommé, puis celui de ce qui l'accompagne (son chiffre, son étiquette)
        let M = movers.filter(u => u.mark);
        if (order === 'x') { const cx = u => { const g = geoOf(u); return g ? (g.x0 + g.x1) / 2 : Infinity; }; M = M.map((u, i) => [u, cx(u), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]); } else if (order === 'rev') M = M.slice().reverse();
        const n = Math.max(1, M.length); M.forEach((u, i) => { u.rk = n > 1 ? i / (n - 1) : 0; });
        movers.forEach(u => { if (!u.mark) u.rk = u.of ? u.of.rk : u.pos; });
        pivots(movers.filter(u => !isText(u)));
        return {svg, tree, movers, frame: units.filter(u => u.frame), deco, n};
    }
    const wrap = (n, k) => (k >= 1 ? str(n) : k <= 0 ? '' : `<g opacity="${r3(k)}">${str(n)}</g>`);
    const solid = c => (c && c !== 'none' && c !== 'transparent' && !/^url/i.test(c) ? c : '');
    /** un élément en train d'être tracé : son contour avance, puis sa couleur se pose */
    function drawn(l, u) {
        const n = l.n; if (u >= 1) return str(n);
        if (!SHAPES.has(n.tag)) return wrap(n, clamp((u - .5) * 2, 0, 1));
        if (u <= 0) return '';
        const stroke = solid(l.stroke), fill = l.fill === undefined ? '#000' : l.fill, painted = fill !== 'none' && fill !== 'transparent' && n.tag !== 'line', dash = prop(n, 'stroke-dasharray');
        if ((dash && dash !== 'none') || attr(n, 'pathLength') !== undefined || (!stroke && !solid(fill))) return wrap(n, u);
        const s = shapeOf(n), L = s ? lenOf(s.subs) * (n.tag === 'path' ? 1.03 : 1) : 0; if (!(L > 0)) return wrap(n, u);
        const go = clamp(u / .7, 0, 1), ink = clamp((u - .55) / .45, 0, 1), fo = num(prop(n, 'fill-opacity'), 1);
        const css = `stroke-dasharray:${r2(L * go)} ${r2(L * 2)}${painted ? `;fill-opacity:${r3(fo * ink)}` : ''}${stroke ? '' : `;stroke:${esc(solid(fill))};stroke-width:1.6;stroke-opacity:${r3(1 - ink)}`}`;
        return `<${n.tag}${withStyle(n, css)}${n.kids.length ? `>${inner(n)}</${n.tag}>` : '/>'}`;
    }
    /** un groupe redessiné : chaque feuille passe par f */
    const redo = (n, leaves, f) => { const map = new Map(leaves.map(l => [l.n, l])), go = x => (x.text !== undefined ? x.text : map.has(x) ? f(map.get(x)) : x.kids.length ? `<${x.tag}${x.a}>${x.kids.map(go).join('')}</${x.tag}>` : `<${x.tag}${x.a}/>`); return go(n); };
    /** la matrice du parent, à l'envers : un point de l'image → le repère où l'élément est écrit */
    const back = (m, x, y) => { const d = m[0] * m[3] - m[1] * m[2] || 1, u = x - m[4], v = y - m[5]; return [(m[3] * u - m[2] * v) / d, (m[0] * v - m[1] * u) / d]; };
    function grown(u, k) {
        if (k >= 1) return str(u.n); if (k <= 0) return '';
        if (isText(u)) return wrap(u.n, clamp((k - .5) * 2, 0, 1));
        const line = u.leaves.every(l => l.n.tag === 'line' || l.n.tag === 'polyline' || (l.n.tag === 'path' && (l.fill === 'none' || l.fill === 'transparent'))); if (line) return redo(u.n, u.leaves, l => drawn(l, k));
        const g = geoOf(u); if (!g) return wrap(u.n, k);
        const p = u.pv || {x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2, dir: ''}, [x, y] = back(u.m, p.x, p.y), s = r3(Math.max(.001, k)), sc = p.dir === 'v' ? `1 ${s}` : p.dir === 'h' ? `${s} 1` : `${s}`;
        return `<g transform="translate(${r3(x)} ${r3(y)}) scale(${sc}) translate(${r3(-x)} ${r3(-y)})">${str(u.n)}</g>`;
    }
    /** l'image à l'avancement k (0 → 1) d'une entrée ; k ≥ 1 : le dessin tel quel */
    function frameOf(plan, how, k) {
        if (!plan || k >= 1) return plan ? plan.svg : ''; k = clamp(k, 0, 1);
        const rep = new Map(), n = plan.n, win = how === 'one' ? Math.max(.08, 1 / n) : how === 'draw' ? .6 : how === 'grow' ? .7 : 1;
        const local = rk => clamp((k - rk * (1 - win)) / win, 0, 1);
        plan.movers.forEach(u => { const t = local(u.rk); if (t >= 1) return;
            rep.set(u.n, how === 'draw' ? redo(u.n, u.leaves, l => drawn(l, t)) : how === 'grow' ? grown(u, out3(t)) : wrap(u.n, how === 'fade' ? smooth(k) : t)); });
        if (how === 'draw') plan.frame.forEach(u => { const t = clamp(k * 3, 0, 1); if (t < 1 && u.leaves.length < 40) rep.set(u.n, redo(u.n, u.leaves, l => drawn(l, t))); });
        if (how === 'fade') plan.frame.forEach(u => rep.set(u.n, wrap(u.n, smooth(k))));
        plan.deco.forEach(d => rep.set(d, wrap(d, clamp((k - .85) / .15, 0, 1))));
        const go = x => (x.text !== undefined ? x.text : rep.has(x) ? rep.get(x) : x.kids.length ? `<${x.tag}${x.a}>${x.kids.map(go).join('')}</${x.tag}>` : `<${x.tag}${x.a}/>`);
        return go(plan.tree);
    }

    /* ═════════ Dessiner sans le film, avec une petite mémoire ═════════ */
    const TRANSIENT = ['__ent', '__film'], MINE = ['entree', 'devient', ...TRANSIENT];
    const strip = (spec, keys = TRANSIENT) => { const o = {...(spec.o || {})}; keys.forEach(k => delete o[k]); return {...spec, o}; };
    let base = null; // ext.diagramRender.svg d'avant ce fichier
    const mem = []; // les derniers dessins préparés : {spec, o, w, …}
    /** même diagramme ? (les données : le même objet ; les réglages : le même texte) */
    const remember = (spec, w, make) => {
        const o = JSON.stringify(spec.o || {}), keys = Object.keys(spec), hit = mem.find(m => m.w === w && m.o === o && m.keys.length === keys.length && keys.every(k => k === 'o' || m.spec[k] === spec[k]));
        if (hit) { mem.splice(mem.indexOf(hit), 1); mem.push(hit); return hit; }
        const m = {spec, o, w, keys, ...make()}; mem.push(m); if (mem.length > 6) mem.shift(); return m;
    };
    /** le dessin et sa préparation : {svg, last} ; les plans d'entrée se font à la demande, un par ordre */
    const drawing = (spec, w) => remember(spec, w, () => { const svg = (base || R().svg)(spec, w), last = R().__last ? {...R().__last} : null; return {svg, last, plans: {}}; });
    const planFor = (d, order) => (d.plans[order] ??= planOf(d.svg, d.last, order) || {none: true});
    /** l'image d'une entrée : enter(spec, {how, order}, k, largeur) */
    function enter(spec, e, k, w) { const d = drawing(strip(spec), w); if (!(k < 1)) return d.svg; const p = planFor(d, e.order || ''); return p.none ? d.svg : frameOf(p, e.how, k); }

    /* ═════════ 21. Un diagramme devient un autre ═════════ */
    const TABLES = new Set(['columns', 'bars', 'stacked', 'stacked100', 'line', 'area', 'pie', 'donut', 'halfdonut', 'waffle', 'treemap', 'funnel', 'radar', 'pyramid', 'heatmap']);
    const PAIRS = {parliament: ['name', 'seats'], wordcloud: ['word', 'weight'], pictogram: ['label', 'value'], gauge: ['label', 'value']};
    const MAPS = ['choropleth', 'bubblemap', 'cartogram'];
    const isTable = k => TABLES.has(k) || !!R()?.KINDS?.[k]?.table;
    const labelOf = r => String(r?.label ?? r?.name ?? r?.word ?? r?.place ?? r?.category ?? '').trim();
    /** les chiffres d'un diagramme, nom par nom : {series: [noms], rows: [{label, v: [nombres], color}]} ; null s'il n'est pas fait de noms et de chiffres */
    function figures(spec) {
        const rows = (Array.isArray(spec?.rows) ? spec.rows : []).filter(r => r && typeof r === 'object' && labelOf(r)); if (!rows.length) return null;
        const P = PAIRS[spec.kind], series = (Array.isArray(spec.series) ? spec.series : []).map(s => String(s?.name ?? ''));
        if (P) return {series: [''], rows: rows.map(r => ({label: labelOf(r), v: [num(r[P[1]], 0)], color: r.color}))};
        if (!rows.some(r => 's0' in r)) { const k = ['value', 'n', 'count', 'weight'].find(q => rows.some(r => num(r[q]) !== undefined)); return k ? {series: [''], rows: rows.map(r => ({label: labelOf(r), v: [num(r[k], 0)], color: r.color}))} : null; }
        const ns = Math.max(1, series.length); return {series: series.length ? series : [''], rows: rows.map(r => ({label: labelOf(r), v: Array.from({length: ns}, (_, i) => num(r['s' + i], 0)), color: r.color}))};
    }
    /** les mêmes données sous une autre forme ; null si cette sorte ne lit pas des noms et des chiffres */
    function convert(spec, kind) {
        const K = R()?.KINDS?.[kind]; if (!K) return null;
        const s = strip(spec, MINE); delete s.__devs; delete s.live; s.o = clone(s.o); ['notes', 'refs', 'facet', 'time'].forEach(k => delete s.o[k]);
        if (kind === spec.kind) return s;
        if (isTable(kind) && isTable(spec.kind)) return {...s, kind};
        const F = figures(spec); if (!F) return null;
        const keep = {}; ['title', 'subtitle', 'source', 'palette', 'colors', 'width', 'bg', 'bgColor', 'fg', 'font', 'titleAlign', 'tx', 'format'].forEach(k => { if (s.o[k] !== undefined) keep[k] = s.o[k]; });
        if (PAIRS[kind]) { const [a, b] = PAIRS[kind]; if (F.series.length > 1) return null; return {kind, o: keep, rows: F.rows.map(r => ({[a]: r.label, [b]: r.v[0], color: r.color || ''}))}; }
        if (isTable(kind) || MAPS.includes(kind)) return {kind, o: keep, series: F.series.map((n, i) => ({...(spec.series?.[i] || {}), name: n || 'Nombre'})), rows: F.rows.map(r => ({label: r.label, ...Object.fromEntries(r.v.map((v, i) => ['s' + i, v])), ...(r.color ? {color: r.color} : {})}))};
        return null;
    }
    /** les sortes proposées pour un diagramme : celles qui lisent les mêmes noms et chiffres */
    function targets(spec) {
        const K = R()?.KINDS || {}, F = figures(spec); if (!F) return [];
        return Object.keys(K).filter(k => k !== spec.kind && !['barrace', 'bubblemove'].includes(k) && !/^course/.test(k) && (isTable(k) || PAIRS[k] || MAPS.includes(k)) && convertible(spec, k, F));
    }
    const convertible = (spec, k, F) => (PAIRS[k] ? F.series.length < 2 : isTable(k) || MAPS.includes(k));

    /** les éléments d'un dessin rangés par nom (et par série quand il y en a plusieurs) : Map(clé → [morceaux]) */
    function itemsOf(units, F) {
        const out = new Map(); if (!F) return out;
        const L = [...new Set(F.rows.map(r => r.label))].sort((a, b) => b.length - a.length), multi = F.series.length > 1, by = new Map();
        const nameIn = t => { if (by.has(t)) return by.get(t); const l = L.find(x => t === x || (t.startsWith(x) && /^\s*(?:[:—–(,|·]|-\s)/.test(t.slice(x.length)))) || ''; by.set(t, l); return l; };
        units.forEach(u => { if (!u.title || !geoOf(u)) return; const l = nameIn(u.title); if (!l) return; let k = l;
            if (multi) { const rest = u.title.slice(l.length), i = F.series.map((s, j) => [s, j]).filter(([s]) => s && rest.includes(s)).sort((a, b) => b[0].length - a[0].length)[0]; if (!i) return; k = `${l}|${i[1]}`; }
            if (!out.has(k)) out.set(k, []); out.get(k).push(u); });
        return out;
    }
    const wanted = F => { const o = new Map(); F.rows.forEach(r => (F.series.length > 1 ? r.v.forEach((v, i) => o.set(`${r.label}|${i}`, v)) : o.set(r.label, r.v[0]))); return o; };
    /** le voyage est-il possible ? {ok, n, total, why, names} : why = '' | 'data' | 'names' | 'values' | 'shape' (le dessin ne dit pas à qui est chaque forme) */
    function compare(a, b) {
        const Fa = figures(a.spec), Fb = figures(b.spec); if (!Fa || !Fb) return {ok: false, n: 0, total: 0, why: 'data', names: []};
        const wa = wanted(Fa), wb = wanted(Fb), all = [...new Set([...wa.keys(), ...wb.keys()])].filter(k => (wa.get(k) || 0) || (wb.get(k) || 0)), both = all.filter(k => wa.has(k) && wb.has(k));
        const show = l => l.slice(0, 3).map(k => k.replace(/\|(\d+)$/, (m, i) => ` (${Fa.series[i] || Fb.series[i] || ''})`));
        if (both.length < Math.max(2, all.length * .8)) return {ok: false, n: both.length, total: all.length, why: 'names', names: show(all.filter(k => !both.includes(k)))};
        const diff = both.filter(k => Math.abs(wa.get(k) - wb.get(k)) > 1e-6 * Math.max(1, Math.abs(wa.get(k)))); if (diff.length) return {ok: false, n: diff.length, total: both.length, why: 'values', names: show(diff)};
        const fly = both.filter(k => a.items.has(k) && b.items.has(k)); if (fly.length < Math.max(2, both.length * .8)) return {ok: false, n: fly.length, total: both.length, why: 'shape', names: show(both.filter(k => !fly.includes(k)))};
        return {ok: true, n: fly.length, total: both.length, why: '', names: [], keys: fly};
    }
    const cssId = s => String(s).replace(/[^\w-]/g, '_');
    /** une étape : son dessin lu, ses éléments par nom */
    function stage(spec, w) {
        const d = drawing(strip(spec, MINE), w), i = d.stage; if (i) return i;
        const tree = parse(d.svg), body = tree && bodyOf(tree, d.last); let m = ID; if (body) { m = matrixOf(attr(body, 'transform')); for (let p = body.up; p && p !== tree; p = p.up) m = mul(matrixOf(attr(p, 'transform')), m); }
        const units = tree ? unitsOf({n: body || tree, m}) : [], vb = (tree && attr(tree, 'viewBox') || '0 0 900 600').match(NUM).map(Number);
        return (d.stage = {spec, svg: d.svg, tree, body, units, W: vb[2], H: vb[3], items: itemsOf(units, figures(spec))});
    }
    const fillOf = u => { const l = u.leaves.find(x => x.n.tag !== 'text' && solid(x.fill)) || u.leaves.find(x => solid(x.fill) && x.fill !== 'currentColor'); return l ? solid(l.fill) : solid(u.leaves[0].stroke); };
    /** la couleur de chaque élément, la même du début à la fin : celle du dessin qui en montre le plus */
    function palette(stages) {
        let best = null; stages.forEach(s => { const c = new Map(); s.items.forEach((U, k) => { const f = fillOf(U[0]); if (f && f !== 'currentColor') c.set(k, f); }); const n = new Set(c.values()).size; if (n > 1 && (!best || n > best.n)) best = {n, c}; });
        return best ? best.c : new Map();
    }
    /** un élément peint d'une couleur (les contours, les textes posés dessus : inchangés) */
    const painted = (u, c) => redo(u.n, u.leaves, l => (c && solid(l.fill) && l.fill !== 'currentColor' ? `<${l.n.tag}${withStyle(l.n, `fill:${esc(c)}`)}${l.n.kids.length ? `>${inner(l.n)}</${l.n.tag}>` : '/>'}` : str(l.n)));

    const N = 48;
    /** le contour d'un élément en N points, dans l'image entière, toujours dans le même sens */
    function outline(u) {
        const l = u.leaves.map(x => ({x, s: shapeOf(x.n)})).filter(q => q.s && q.x.n.tag !== 'text').sort((p, q) => size(q) - size(p))[0] || u.leaves.map(x => ({x, s: shapeOf(x.n)})).find(q => q.s); if (!l) return null;
        const sub = l.s.subs.slice().sort((p, q) => Math.abs(area(q)) - Math.abs(area(p)) || q.length - p.length)[0].map(p => at(l.x.m, p[0], p[1]));
        const line = !l.s.closed && !(solid(l.x.fill) && Math.abs(area(sub)) > 1) || l.x.fill === 'none', pts = line && !l.s.closed ? sub.concat(sub.slice(0, -1).reverse()) : sub.concat([sub[0]]);
        let tot = 0; const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        const out = []; let j = 1; for (let i = 0; i < N; i++) { const t = tot * i / N; while (j < pts.length - 1 && cum[j] < t) j++; const a = pts[j - 1], b = pts[j], k = cum[j] > cum[j - 1] ? (t - cum[j - 1]) / (cum[j] - cum[j - 1]) : 0; out.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]); }
        return {pts: area(out) < 0 ? out.reverse() : out, line, text: l.x.n.tag === 'text'};
    }
    const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
    const size = q => Math.max(...q.s.subs.map(s => Math.abs(area(s))), 0);
    const mid = p => p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
    /** le deuxième contour, tourné pour que chaque point ait le plus court chemin */
    function align(a, b) {
        const ca = mid(a), cb = mid(b), bx = p => { const q = boxOf(p); return [Math.max(1e-6, q.x1 - q.x0), Math.max(1e-6, q.y1 - q.y0)]; }, [aw, ah] = bx(a), [bw, bh] = bx(b); let best = 0, bd = Infinity;
        for (let r = 0; r < N; r += 2) { let d = 0; for (let i = 0; i < N; i += 3) { const p = a[i], q = b[(i + r) % N]; d += ((p[0] - ca[0]) / aw - (q[0] - cb[0]) / bw) ** 2 + ((p[1] - ca[1]) / ah - (q[1] - cb[1]) / bh) ** 2; } if (d < bd) { bd = d; best = r; } }
        return b.map((_, i) => b[(i + best) % N]);
    }
    const FLY_MAX = 700;
    /** le passage d'une étape à l'autre : {ok, frame(k)} — les éléments volent si check le permet, sinon un fondu */
    function passage(a, b, W, H, colors, tag, forceFade = false) {
        const cmp = compare(a, b), ok = cmp.ok && !forceFade, all = ok ? cmp.keys : [];
        const flying = {a: new Set(), b: new Set()}, L = [];
        all.forEach((k, i) => { const P = a.items.get(k), Q = b.items.get(k), n = Math.max(P.length, Q.length); P.forEach(u => flying.a.add(u.n)); Q.forEach(u => flying.b.add(u.n));
            const most = Math.max(1, Math.floor(FLY_MAX / all.length)), step = Math.max(1, Math.ceil(n / most)); // des milliers de petits carrés : on en fait voyager une partie, le dessin d'arrivée est entier
            for (let j = 0; j < n; j += step) L.push({k, i, p: P[Math.floor(j * P.length / n)], q: Q[Math.floor(j * Q.length / n)]}); });
        const outs = new Map(), outl = u => { if (!outs.has(u)) outs.set(u, outline(u)); return outs.get(u); };
        const flights = L.map(f => { const p = outl(f.p), q = outl(f.q); if (!p || !q) return null; const c = colors.get(f.k), pc = c || fillOf(f.p) || '#4e79a7', qc = c || fillOf(f.q) || pc; const ca = mid(p.pts), cb = mid(q.pts);
            return {...f, p, q: {...q, pts: align(p.pts, q.pts)}, pc, qc, ca, cb, lift: Math.min(60, Math.hypot(ca[0] - cb[0], ca[1] - cb[1]) * .12), rk: all.length > 1 ? f.i / (all.length - 1) : 0, tp: p.text ? f.p : null, tq: q.text ? f.q : null}; }).filter(Boolean);
        const sa = shell(a, flying.a, W, H, tag + 'a'), sb = shell(b, flying.b, W, H, tag + 'b');
        return {ok, check: cmp, flights: flights.length, W, H, frame(k) {
            k = clamp(k, 0, 1);
            if (!ok) return page(a, W, H, whole(a, colors, tag + 'a', 1 - smooth(k)) + whole(b, colors, tag + 'b', smooth(k)), same(a, b));
            if (k <= 0) return page(a, W, H, whole(a, colors, tag + 'a', 1), null); if (k >= 1) return page(b, W, H, whole(b, colors, tag + 'b', 1), null);
            const va = 1 - smooth(k / .3), vb = smooth((k - .7) / .3), e0 = clamp((k - .08) / .84, 0, 1);
            const fly = flights.map(f => { const e = smooth((e0 - f.rk * .18) / .82), up = Math.sin(Math.PI * e) * f.lift, pts = f.p.pts.map((p, i) => `${r2(lerp(p[0], f.q.pts[i][0], e))},${r2(lerp(p[1], f.q.pts[i][1], e) - up)}`).join(' '), c = f.pc === f.qc ? f.pc : mix(f.pc, f.qc, e);
                const lw = (f.p.line ? 1 - e : 0) + (f.q.line ? e : 0); let s = `<polygon points="${pts}" fill="${esc(c)}"${f.p.line || f.q.line ? ` fill-opacity="${r3(1 - lw)}" stroke="${esc(c)}" stroke-width="${r2(2.5 * lw)}"` : ''}`;
                // un mot (nuage de mots) : il voyage lui-même, et sa couleur devient la forme
                const op = Math.min(f.tp ? clamp(e / .45, 0, 1) : 1, f.tq ? clamp((1 - e) / .45, 0, 1) : 1); s += `${op < 1 ? ` opacity="${r3(op)}"` : ''}/>`;
                const word = (u, o, c0, to) => { const m = u.m, dx = lerp(c0[0], to[0], o.e) - c0[0], dy = lerp(c0[1], to[1], o.e) - c0[1] - up; return o.v > 0 ? `<g transform="translate(${r2(dx)} ${r2(dy)}) matrix(${m.map(r3).join(' ')})" opacity="${r3(o.v)}">${painted(u, c)}</g>` : ''; };
                if (f.tp) s += word(f.tp, {e, v: 1 - clamp(e / .6, 0, 1)}, f.ca, f.cb); if (f.tq) s += word(f.tq, {e: 1 - e, v: clamp((e - .4) / .6, 0, 1)}, f.cb, f.ca);
                return s; }).join('');
            return page(a, W, H, sa.under(va) + sb.under(vb) + `<g data-dga-fly="${flights.length}">${fly}</g>` + sa.over(va) + sb.over(vb), same(a, b));
        }};
    }
    const hexOf = c => { const m = String(c).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i); if (!m) return null; const h = m[1].length === 3 ? m[1].replace(/./g, x => x + x) : m[1]; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
    const mix = (a, b, k) => { const p = hexOf(a), q = hexOf(b); return p && q ? '#' + p.map((v, i) => Math.round(lerp(v, q[i], k)).toString(16).padStart(2, '0')).join('') : k < .5 ? a : b; };
    /** les noms internes (dégradés, découpes) de deux dessins posés ensemble ne doivent pas se marcher dessus */
    const own = (s, tag) => { const ids = new Set([...s.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])); if (!ids.size) return s; const p = tag + '-'; return s.replace(/(\sid=")([^"]+)"/g, (m, x, i) => `${x}${p}${i}"`).replace(/url\((['"]|&quot;|&#39;)?#([^)'"&]+)(['"]|&quot;|&#39;)?\)/g, (m, q, i) => (ids.has(i) ? `url(#${p}${i})` : m)).replace(/(href=")#([^"]+)"/g, (m, x, i) => (ids.has(i) ? `${x}#${p}${i}"` : m)); };
    const isBg = n => n.tag === 'rect' && /(?:^|\s)dg-bg(?:\s|$)/.test(attr(n, 'class') || '');
    const bgOf = s => s.tree?.kids.find(isBg);
    const heads = s => (s.tree?.kids || []).filter(n => n.tag && n !== s.body && !SKIP.has(n.tag) && !isBg(n));
    /** ce que les deux dessins ont pareil au même endroit (le titre) : il ne bouge pas */
    const same = (a, b) => { const t = new Set(heads(b).map(str)); return heads(a).map(str).filter(x => t.has(x)); };
    const cover = (s, css, body, op) => (op <= 0 ? '' : `<g${cssId(attr(s.tree, 'class') || '') ? ` class="${esc(attr(s.tree, 'class'))}"` : ''} font-family="${attr(s.tree, 'font-family') || ''}" color="${attr(s.tree, 'color') || '#1d1d1f'}" style="color:${attr(s.tree, 'color') || '#1d1d1f'}"${op < 1 ? ` opacity="${r3(op)}"` : ''}>${css}${body}</g>`);
    const live = s => s.tree.kids.filter(n => n.text === undefined && !['title', 'desc'].includes(n.tag) && !isBg(n));
    /** le dessin entier d'une étape, ses éléments peints de leur couleur */
    function whole(s, colors, tag, op = 1) {
        const rep = new Map(); s.items.forEach((U, k) => { const c = colors.get(k); if (c) U.forEach(u => rep.set(u.n, painted(u, c))); });
        const go = x => (x.text !== undefined ? x.text : rep.has(x) ? rep.get(x) : x.kids.length ? `<${x.tag}${x.a}>${x.kids.map(go).join('')}</${x.tag}>` : `<${x.tag}${x.a}/>`);
        return cover(s, '', own(live(s).map(go).join(''), tag), op);
    }
    /** le dessin d'une étape sans ses éléments qui voyagent : ce qui est dessous (axes, carte), ce qui est dessus (chiffres, noms) */
    function shell(s, gone, W, H, tag) {
        const part = over => { let met = false; const go = x => { if (x.text !== undefined) return x.text; if (gone.has(x)) { met = true; return ''; } if (SKIP.has(x.tag)) return over ? '' : str(x);
            if (!x.kids.some(k => k.tag && !SKIP.has(k.tag))) return met === over ? str(x) : ''; const b = x.kids.map(go).join(''); return b.trim() ? `<${x.tag}${x.a}>${b}</${x.tag}>` : ''; }; return own(live(s).map(go).join(''), tag); };
        const u = part(false), o = part(true); return {under: k => cover(s, '', u, k), over: k => cover(s, '', o, k)};
    }
    /** une image du film : toutes à la même taille */
    function page(s, W, H, body, keep) {
        const bg = bgOf(s), css = keep?.length ? keep : [], title = attr(s.tree, 'aria-label') || '';
        let out = body; css.forEach(t => { const parts = out.split(t); if (parts.length > 1) out = parts.join(''); });
        const still = css.length ? cover(s, '', css.join(''), 1) : '';
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r2(W)} ${r2(H)}" width="${r2(W)}" height="${r2(H)}" font-family="${attr(s.tree, 'font-family') || ''}" role="img" aria-label="${title}">${bg ? str(bg) : ''}${still}${out}</svg>`;
    }

    /* ─── Les étapes d'un diagramme ─── */
    const STEP_MAX = 8;
    /** o.devient complet et sûr, ou null */
    function becoming(spec) {
        const d = spec?.o?.devient; if (!d || typeof d !== 'object' || !Array.isArray(d.list)) return null;
        const list = d.list.filter(x => x && (Number(x.id) > 0 || R()?.KINDS?.[x.kind])).slice(0, STEP_MAX).map(x => (Number(x.id) > 0 ? {id: Number(x.id), name: String(x.name || '')} : {kind: String(x.kind)})).map((x, i) => ({...x, fade: !!d.list[i]?.fade}));
        return list.length ? {list, dur: clamp(num(d.dur, 2.5), .5, 30), hold: clamp(num(d.hold, 1.2), 0, 30), back: !!d.back} : null;
    }
    /** les diagrammes d'arrivée, dessinables tout de suite : ceux que ready a préparés, sinon les mêmes données sous une autre forme */
    const stepsOf = (spec, D) => D.list.map((x, i) => { const r = spec.__devs?.[i]; if (r && r.of === (x.id || x.kind)) return r.spec; return x.id ? null : convert(spec, x.kind); });
    const wOf = spec => clamp(num(spec?.o?.width, 0) || 900, 200, 4000);
    /** les passages d'un diagramme : {W, H, stages, legs: [{ok, frame, check}]} */
    function chain(spec, width) {
        const D = becoming(spec); if (!D) return null; const clean = strip(spec, [...TRANSIENT, 'entree']);
        return remember(clean, `chaine|${width || 0}`, () => {
            const W0 = width || wOf(spec), first = strip(clean, MINE), specs = [first, ...stepsOf(spec, D).filter(Boolean)], fades = D.list.filter((x, i) => stepsOf(spec, D)[i]).map(x => x.fade); if (D.back && specs.length > 1) { specs.push(first); fades.push(false); }
            const S = specs.map(s => { const {__devs, ...rest} = s; return stage(rest, W0); }).filter(s => s.tree), W = Math.max(...S.map(s => s.W)), H = Math.max(...S.map(s => s.H)), colors = palette(S.filter(s => S.length < 2 || S.some(t => t !== s && compare(s, t).ok)));
            return {c: {W, H, stages: S, colors, legs: S.slice(1).map((b, i) => passage(S[i], b, W, H, colors, `e${i}`, fades[i]))}};
        }).c;
    }
    /** l'explication d'un passage impossible, en clair */
    function whyText(c) {
        const v = {n: c.n, total: c.total, noms: c.names.join(', ')};
        if (c.ok) return T('✓ Chaque élément voyage : {n} sur {total}.', v);
        if (c.why === 'data') return T('Pas de voyage : l’un des deux n’est pas fait de noms et de chiffres. Le passage se fait en fondu.');
        if (c.why === 'names') return T('Pas de voyage : pas les mêmes données ({n} noms en commun sur {total} ; par exemple, pas des deux côtés : {noms}). Le passage se fait en fondu.', v);
        if (c.why === 'values') return T('Pas de voyage : les mêmes noms, mais {n} chiffres différents (par exemple {noms}). Le passage se fait en fondu.', v);
        return T('Pas de voyage : un des deux dessins ne montre pas chaque élément à part ({n} retrouvés sur {total}). Le passage se fait en fondu.', v);
    }
    /** check(spec A, spec B) → {ok, n, total, why, names, text} */
    function check(a, b, width) { const c = compare(stage(strip(a, MINE), width || wOf(a)), stage(strip(b, MINE), width || wOf(a))), {keys, ...rest} = c; return {...rest, text: whyText(c)}; }

    /** préparer ce qui demande d'attendre (fonds de carte, diagrammes choisis) → une copie avec __devs ; share : pour ce qui sort de l'app */
    async function ready(spec, ro = {}) {
        const D = becoming(spec); if (!D) return spec;
        const I = ext.diagramsInternals, clean = strip(spec, MINE); delete clean.__devs;
        const devs = await Promise.all(D.list.map(async x => { try {
            if (x.id) { const d = await I?.get?.(x.id); if (!d) return null; const s = await I.resolveLive(strip({...clone(d.spec || {}), kind: d.kind}, MINE), ro); return s && R().KINDS[s.kind] ? {of: x.id, spec: s} : null; }
            const s = convert(clean, x.kind); if (!s) return null; const kr = R().KINDS[x.kind].resolve; return {of: x.kind, spec: kr ? (await kr(s, ro)) || s : s};
        } catch (e) { console.error(e); return null; } }));
        return {...spec, __devs: devs};
    }

    /* ═════════ Le film : l'entrée, les années (ou l'avancement), les transformations ═════════ */
    const avanceOf = spec => (R()?.KINDS?.[spec?.kind]?.animParams || []).find(p => p?.key === 'avance') || null;
    const nf = y => String(Math.floor(y + 1e-6));
    /** film(spec, {years}) → {dur, hold, total, segs, at(s) → {svg, label, year}, svg(s), label(s), years, yearAt, secOf…} ou null s'il n'y a rien à jouer.
     *  years: false — sans les années (le Studio les fait défiler lui-même) */
    function film(spec, {years = true, width = 0} = {}) {
        if (!spec?.kind || !R()?.KINDS?.[spec.kind]) return null;
        const CM = ext.courseMouvement; if (CM?.on?.(spec) && years) return null; // 🎢 une course a déjà son film
        const e = entry(spec), D = becoming(spec), av = avanceOf(spec); if (!e && !D && !av) return null;
        const still = strip(spec, MINE), TI = years ? ext.diagramPerso?.timeInfo?.(still) : null, segs = []; let t = 0;
        const add = (kind, dur, x = {}) => { if (dur > 0) { segs.push({kind, t0: t, dur, ...x}); t += dur; } };
        const C = D ? chain(spec, width) : null;
        const ys = TI && TI.years?.length > 1 ? TI.years : null, start = ys ? TI.at(ys[0]) : av ? {...still, o: {...still.o, avance: num(av.min, 0)}} : still;
        if (e) add('enter', e.dur, {e, spec: start}); else if (D && !ys && !av) add('hold', Math.max(.6, D.hold), {spec: start, i: 0});
        if (av) add('avance', clamp(num(av.dur, 8), 1, 120), {});
        if (ys) add('years', clamp(ys.length * .45, 4, 60), {});
        if (C) C.legs.forEach((l, i) => { if (i || av || ys || e) add('hold', D.hold, {i}); add('morph', D.dur, {i}); });
        if (!t) return null;
        const w = width || undefined, words = {enter: () => T('entrée en scène'), morph: g => { const k = C.stages[g.i + 1].spec.kind; return '→ ' + T(R().KINDS[k]?.label || ''); }};
        /** une image du film toujours à la même taille : avec des transformations, dans leur cadre commun */
        const fit = svg => { if (!C) return svg; const m = svg.match(/^<svg[^>]*viewBox="0 0 ([\d.]+) ([\d.]+)"[^>]*>/); if (!m || (Number(m[1]) === C.W && Number(m[2]) === C.H)) return svg; return svg.replace(/^<svg[^>]*>/, x => x.replace(/viewBox="[^"]*"/, `viewBox="0 0 ${r2(C.W)} ${r2(C.H)}"`).replace(/\swidth="[^"]*"/, ` width="${r2(C.W)}"`).replace(/\sheight="[^"]*"/, ` height="${r2(C.H)}"`)); };
        const first = () => C.legs[0].frame(0);
        const tinted = () => (C && !ys && !av ? first() : null); let tintPlan = null;
        const img = sec => {
            sec = clamp(sec, 0, t); const g = segs.find(q => sec < q.t0 + q.dur) || segs[segs.length - 1], k = clamp((sec - g.t0) / g.dur, 0, 1);
            if (g.kind === 'enter') { const v = tinted(); if (v !== null) { tintPlan ??= planOf(v, bodyAt(v), g.e.order) || {none: true}; return tintPlan.none ? v : frameOf(tintPlan, g.e.how, k); } return fit(enter(g.spec, g.e, k, w)); }
            if (g.kind === 'avance') { const step = num(av.step, .01) || .01, a = num(av.min, 0), b = num(av.max, 1); return fit(draw({...still, o: {...still.o, avance: k >= 1 ? b : r3(a + Math.round((b - a) * k / step) * step)}}, w)); }
            if (g.kind === 'years') return fit(draw(TI.at(ys[Math.min(ys.length - 1, Math.floor(k * ys.length))]), w));
            if (g.kind === 'morph') return C.legs[g.i].frame(k);
            return C.legs[g.i] ? C.legs[g.i].frame(0) : fit(draw(still, w));
        };
        const yearAtSec = sec => { const g = segs.find(q => q.kind === 'years'); if (!g) return NaN; return ys[Math.min(ys.length - 1, Math.max(0, Math.floor((sec - g.t0) / g.dur * ys.length)))]; };
        const label = sec => { const g = segs.find(q => sec < q.t0 + q.dur) || segs[segs.length - 1]; if (g.kind === 'years' || (g.kind === 'enter' && ys)) return nf(yearAtSec(sec)); if (g.kind === 'avance') return Math.round(clamp((sec - g.t0) / g.dur, 0, 1) * 100) + ' %'; if (g.kind === 'morph') return words.morph(g); if (g.kind === 'enter') return Math.round(clamp((sec - g.t0) / g.dur, 0, 1) * 100) + ' %'; return ''; };
        const hold = 1.2; // la dernière image reste un peu
        return {mine: true, spec, segs, dur: t, hold, total: t + hold, chain: C, svg: img, label, hasYears: !!ys, full: TI?.full || (TI ? [TI.from, TI.to] : [0, t]), from: TI ? TI.from : 0, to: TI ? TI.to : t, years: ys || [0, t], yearAt: s => s, secOf: s => s, still: t};
    }
    const draw = (spec, w) => (base || R().svg)(spec, w);
    /** où est le corps du dessin dans une image du film (posé par compose, dans un groupe) */
    const bodyAt = svg => { const m = svg.match(/<g transform="translate\(([\d.-]+) ([\d.-]+)\)">/); return m ? {x: Number(m[1]), y: Number(m[2])} : null; };

    /** 🎞 le Studio : un seul réglage, qui avance seul (l'entrée, puis les transformations) ; les années restent au Studio */
    function animParam(spec) {
        const F = quiet(() => film(spec, {years: false})); if (!F || (F.segs.length === 1 && F.segs[0].kind === 'avance')) return null;
        const only = F.segs.every(s => s.kind === 'enter'), step = 1 / clamp(Math.ceil(F.dur * 25), 20, 1500);
        return {key: '__film', label: only ? 'Entrée en scène' : 'Entrée et transformations', min: 0, max: 1, step, default: 0, get: () => 0, auto: {perSecond: 1 / F.dur}, apply: (s, v) => ({...s, o: {...(s.o || {}), __film: v}})};
    }
    const quiet = f => { try { return f(); } catch (e) { console.error(e); return null; } };

    /* ═════════ Le dessin commun comprend l'instant ═════════ */
    let films = [];
    function install() {
        const DR = R(); if (!DR?.svg || DR.svg._anime) return !!DR?.svg; base = DR.svg;
        const f = (spec, ...x) => {
            const o = spec?.o; if (!o || (o.__ent === undefined && o.__film === undefined)) return base(spec, ...x);
            try {
                if (o.__film !== undefined) { const s = strip(spec), key = JSON.stringify(s.o) + '|' + (x[0] || ''), keys = Object.keys(s); let hit = films.find(m => m.key === key && m.keys.length === keys.length && keys.every(k => k === 'o' || m.s[k] === s[k])); if (!hit) { hit = {key, keys, s, F: film(s, {years: false, width: Number(x[0]) || 0})}; films = [...films.slice(-3), hit]; } if (hit.F) return hit.F.svg(clamp(num(o.__film, 1), 0, 1) * hit.F.dur); return base(s, ...x); }
                const e = entry(spec) || {how: 'fade', order: ''}; return enter(spec, e, clamp(num(o.__ent, 1), 0, 1), x[0]);
            } catch (err) { console.error(err); return base(strip(spec), ...x); }
        };
        Object.assign(f, base); f._anime = base; DR.svg = f; return true;
    }
    install();

    ext.diagramAnime = {HOWS, HOW_LABEL, ORDERS, entry, enter, planOf, frameOf, film, animParam, figures, convert, targets, becoming, chain, check, whyText, ready, calm, kiosk, install, parse, flatten, STEP_MAX};
    if (typeof module === 'object' && module.exports) module.exports = ext.diagramAnime;
})();
