/**
 * ✒️ Dessin vectoriel — outils v1b (branchés par ext.vectorV1b dans heritage-vector.js) :
 *  - ⧈ Décaler un tracé (Objet) : un contour plus grand ou plus petit, à angles ronds, pointus ou biseautés, en une ou plusieurs copies ;
 *  - ◜ Coins arrondis réglables en direct (Propriétés) sur un tracé, un polygone, une étoile (les angles vifs seulement), un rectangle ;
 *  - ✂️ Ciseaux (C) : coupe un tracé à l'endroit cliqué ; 🔪 Cutter (K) : un trait à main levée tranche les formes ;
 *    🧽 Gomme vectorielle (E) : efface une partie des formes et des traits ;
 *  - ✂ Pathfinder « Diviser » (toutes les zones séparées), ◒ Création de forme (B : glisser sur des zones les réunit, ⌥ clic les retire),
 *    ⊚ Tracés composés (créer avec des trous, décomposer) ;
 *  - 🔣 Symboles : une bibliothèque du dessin, des instances liées (redéfinir le symbole change toutes les instances), « ★ Ma bibliothèque » ;
 *  - 🎨 Nuancier nommé : des couleurs à soi, des couleurs globales (en changer une change tout le dessin), remplacer une couleur partout ;
 *  - ✨ Effets : ombre portée, lueur externe ou interne, modes de fusion (comme la mise en page) ;
 *  - ¶ Styles de paragraphe et de caractère pour les textes (redéfinir un style change tous les textes qui l'ont).
 * Le Pathfinder, le cutter et la gomme passent par une image en points (comme le Pathfinder existant), puis redeviennent des tracés.
 * Purs (Node, essais) : module.exports = {roundPts, rounded, splitPathAt, nearestOnPath, erasePolyline, cleanDocExtra, fxSvg, cleanFx,
 *   recolorGlobal, replaceColor, applyTextStyle, syncTextStyles, walkObjs, BLENDS}.
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const i18n = (s, v) => (typeof window !== 'undefined' && window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m)) : s)); // 🌐 docs/I18N.md
    const VI = () => ext.vectorInternals;
    const n2 = v => Math.round((Number(v) || 0) * 100) / 100;
    const num = (v, d = 0) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d; };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let seq = 0; const uid0 = () => 'w' + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5);
    const clone = v => JSON.parse(JSON.stringify(v));
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const P = (x, y, i = null, o = null) => ({x, y, i, o});
    const idOk = v => /^[a-z0-9_-]{1,40}$/i.test(String(v || ''));
    const BLENDS = [['normal', 'Normal'], ['multiply', 'Produit'], ['screen', 'Superposition (écran)'], ['overlay', 'Incrustation'], ['soft-light', 'Lumière tamisée'], ['hard-light', 'Lumière crue'], ['darken', 'Obscurcir'], ['lighten', 'Éclaircir'], ['color-dodge', 'Densité couleur −'], ['color-burn', 'Densité couleur +'], ['difference', 'Différence'], ['exclusion', 'Exclusion'], ['hue', 'Teinte'], ['saturation', 'Saturation'], ['color', 'Couleur'], ['luminosity', SENS('Luminosité', 'luminosity')]];

    /* ═════════ ◜ Coins arrondis : chaque angle vif (deux segments droits) devient un arc de cercle ═════════ */
    function roundPts(pts, closed, r) {
        r = Math.max(0, num(r)); const n = (pts || []).length; if (!r || n < 3) return (pts || []).map(p => ({...p}));
        const out = [];
        pts.forEach((p, k) => {
            const end = !closed && (k === 0 || k === n - 1), a = pts[(k - 1 + n) % n], b = pts[(k + 1) % n];
            if (end || p.i || p.o || a.o || b.i) { out.push({...p}); return; }
            const la = Math.hypot(a.x - p.x, a.y - p.y), lb = Math.hypot(b.x - p.x, b.y - p.y); if (la < 1e-6 || lb < 1e-6) { out.push({...p}); return; }
            const u1 = [(a.x - p.x) / la, (a.y - p.y) / la], u2 = [(b.x - p.x) / lb, (b.y - p.y) / lb], th = Math.acos(clamp(u1[0] * u2[0] + u1[1] * u2[1], -1, 1));
            if (th > Math.PI - 0.01 || th < 0.01) { out.push({...p}); return; }
            const half = Math.tan(th / 2), t = Math.min(r / half, la / 2, lb / 2), rr = t * half, k4 = 4 / 3 * Math.tan((Math.PI - th) / 4) * rr;
            const p1 = [p.x + u1[0] * t, p.y + u1[1] * t], p2 = [p.x + u2[0] * t, p.y + u2[1] * t];
            out.push(P(n2(p1[0]), n2(p1[1]), null, [n2(p1[0] - u1[0] * k4), n2(p1[1] - u1[1] * k4)]), P(n2(p2[0]), n2(p2[1]), [n2(p2[0] - u2[0] * k4), n2(p2[1] - u2[1] * k4)], null));
        });
        return out;
    }
    /** la rotation d'un objet reportée dans ses points (autour du centre de sa boîte) */
    const rotPts = (pts, b, deg) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), f = (x, y) => [n2(cx + (x - cx) * c - (y - cy) * s), n2(cy + (x - cx) * s + (y - cy) * c)];
        return pts.map(p => { const [x, y] = f(p.x, p.y); return P(x, y, p.i ? f(p.i[0], p.i[1]) : null, p.o ? f(p.o[0], p.o[1]) : null); }); };
    /** l'objet aux coins arrondis (o.rc) en tracé, rotation comprise ; null s'il n'y a rien à faire */
    function rounded(o, I = VI()) {
        const r = num(o?.rc); if (!(r > 0)) return null;
        let pts, closed;
        if (o.type === 'path') { pts = o.pts || []; closed = !!o.closed; } else if ((o.type === 'polygon' || o.type === 'star') && I) { pts = I.boxPts(o); closed = true; } else return null;
        const v = {...o, type: 'path', pts: roundPts(pts, closed, r), closed}; ['rc', 'x', 'y', 'w', 'h', 'n', 'inner', 'r'].forEach(k => delete v[k]);
        if (num(o.rot) && I) { v.pts = rotPts(v.pts, I.box(o), num(o.rot)); delete v.rot; }
        return v;
    }
    const roundSvg = (o, render) => { const v = rounded(o); return v ? render(v) : null; };

    /* ═════════ ✂️ Ciseaux : le point le plus proche sur un tracé, la courbe coupée en deux (de Casteljau) ═════════ */
    const cub = (a, c1, c2, b, t) => { const u = 1 - t; return [u * u * u * a.x + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b.x, u * u * u * a.y + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b.y]; };
    function nearestOnPath(o, x, y) {
        const pts = o.pts || [], segs = o.closed ? pts.length : pts.length - 1; let best = null;
        for (let k = 0; k < segs; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], c1 = a.o || [a.x, a.y], c2 = b.i || [b.x, b.y];
            const at = t => { const q = cub(a, c1, c2, b, t); return {k, t, x: q[0], y: q[1], d: Math.hypot(q[0] - x, q[1] - y)}; };
            let loc = null; for (let s = 0; s <= 48; s++) { const h = at(s / 48); if (!loc || h.d < loc.d) loc = h; }
            let lo = Math.max(0, loc.t - 1 / 48), hi = Math.min(1, loc.t + 1 / 48); // affiner (recherche par tiers)
            for (let it = 0; it < 24; it++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (at(m1).d < at(m2).d) hi = m2; else lo = m1; }
            const h = at((lo + hi) / 2); if (h.d < loc.d) loc = h;
            if (!best || loc.d < best.d) best = loc; }
        return best;
    }
    function splitSeg(a, b, t) {
        if (!a.o && !b.i) { const q = cub(a, [a.x, a.y], [b.x, b.y], b, t); return {mid: P(n2(q[0]), n2(q[1])), aO: null, bI: null}; } // segment droit : le même point que celui trouvé (même paramètre t)
        const p0 = [a.x, a.y], p1 = a.o || p0, p3 = [b.x, b.y], p2 = b.i || p3, L = (u, v) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
        const p01 = L(p0, p1), p12 = L(p1, p2), p23 = L(p2, p3), p012 = L(p01, p12), p123 = L(p12, p23), m = L(p012, p123), r = v => [n2(v[0]), n2(v[1])];
        return {mid: P(n2(m[0]), n2(m[1]), r(p012), r(p123)), aO: r(p01), bI: r(p23)};
    }
    /** coupe le tracé o au point le plus proche de (x, y) : [un tracé ouvert] (fermé) ou [deux tracés] (ouvert) ; null si trop loin ou au bout */
    function splitPathAt(o, x, y, tol = 6, uid = uid0) {
        if (!o || o.type !== 'path' || (o.pts || []).length < 2) return null;
        const hit = nearestOnPath(o, x, y); if (!hit || hit.d > tol) return null;
        const pts = o.pts.map(p => ({...p, i: p.i ? [...p.i] : null, o: p.o ? [...p.o] : null})), n = pts.length;
        let v;
        if (hit.t < 0.02) v = hit.k; else if (hit.t > 0.98) v = (hit.k + 1) % n;
        else { const s = splitSeg(pts[hit.k], pts[(hit.k + 1) % n], hit.t); pts[hit.k].o = s.aO; pts[(hit.k + 1) % n].i = s.bI; pts.splice(hit.k + 1, 0, s.mid); v = hit.k + 1; }
        const base = {...o}; delete base.pts; delete base.rc;
        if (o.closed) { const ring = [...pts.slice(v), ...pts.slice(0, v)], f = ring[0];
            return [{...base, id: uid(), closed: false, pts: [{...f, i: null}, ...ring.slice(1), {...f, o: null}]}]; }
        if (v <= 0 || v >= pts.length - 1) return null;
        const A = pts.slice(0, v + 1), B = pts.slice(v); A[A.length - 1] = {...A[A.length - 1], o: null}; B[0] = {...B[0], i: null};
        return [{...base, id: uid(), closed: false, pts: A}, {...base, id: uid(), closed: false, pts: B}];
    }

    /* ═════════ 🧽 Gomme sur un trait (tracé sans remplissage) : les morceaux hors de la gomme restent, en tracés ═════════ */
    const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
    function sampled(o, step) {
        const pts = o.pts || [], segs = o.closed ? pts.length : pts.length - 1, out = [];
        for (let k = 0; k < segs; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], c1 = a.o || [a.x, a.y], c2 = b.i || [b.x, b.y], L = Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c1[0] - a.x, c1[1] - a.y) + Math.hypot(c2[0] - b.x, c2[1] - b.y), m = clamp(Math.ceil(L / step), 1, 400);
            for (let s = k ? 1 : 0; s <= m; s++) out.push(cub(a, c1, c2, b, s / m)); }
        return out;
    }
    const rdp = (pts, e) => { if (pts.length < 3) return pts; let dm = 0, ix = 0; const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
        for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i][0], pts[i][1], ax, ay, bx, by); if (d > dm) { dm = d; ix = i; } }
        return dm > e ? [...rdp(pts.slice(0, ix + 1), e).slice(0, -1), ...rdp(pts.slice(ix), e)] : [pts[0], pts[pts.length - 1]]; };
    /** stroke : les centres de la gomme [[x, y]…], R son rayon → null (rien touché) ou [les morceaux restants] */
    function erasePolyline(o, stroke, R, uid = uid0) {
        if (!o || o.type !== 'path' || !stroke?.length) return null;
        const w = R + num(o.sw) / 2, sm = sampled(o, Math.max(0.5, R / 4));
        // la boîte du trait de gomme : les points loin de lui ne sont pas comparés à chaque segment (gros tracés × long trait : gel)
        const sx = stroke.map(q => q[0]), sy = stroke.map(q => q[1]), bx0 = Math.min(...sx) - w, bx1 = Math.max(...sx) + w, by0 = Math.min(...sy) - w, by1 = Math.max(...sy) + w;
        const hit = sm.map(([x, y]) => !(x < bx0 || x > bx1 || y < by0 || y > by1) && (stroke.length === 1 ? Math.hypot(x - stroke[0][0], y - stroke[0][1]) < w : stroke.some((q, i) => i && segDist(x, y, stroke[i - 1][0], stroke[i - 1][1], q[0], q[1]) < w)));
        if (!hit.some(Boolean)) return null;
        let runs = [], cur = [];
        sm.forEach((p, i) => { if (hit[i]) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(p); }); if (cur.length > 1) runs.push(cur);
        if (o.closed && runs.length > 1 && !hit[0] && !hit[hit.length - 1]) { const last = runs.pop(); runs[0] = [...last, ...runs[0].slice(1)]; } // la boucle refermée : le premier et le dernier morceau n'en font qu'un
        const base = {...o}; delete base.pts; delete base.rc;
        return runs.map(r => rdp(r, 0.25)).filter(r => r.length > 1).map(r => ({...base, id: uid(), closed: false, fill: 'none', pts: r.map(([x, y]) => P(n2(x), n2(y)))}));
    }

    /* ═════════ ✨ Effets : ombre portée, lueur (externe, interne), mode de fusion ═════════ */
    function cleanFx(f) {
        if (!f || typeof f !== 'object') return null; const out = {};
        if (f.shadow && f.shadow.on !== false) out.shadow = {dx: clamp(num(f.shadow.dx, 6), -500, 500), dy: clamp(num(f.shadow.dy, 6), -500, 500), blur: clamp(num(f.shadow.blur, 6), 0, 300), c: hexOk(f.shadow.c) ? f.shadow.c : '#000000', op: clamp(num(f.shadow.op, 0.45), 0, 1)};
        if (f.glow && f.glow.on !== false) out.glow = {size: clamp(num(f.glow.size, 8), 0, 300), c: hexOk(f.glow.c) ? f.glow.c : '#f4c430', op: clamp(num(f.glow.op, 0.8), 0, 1), inner: !!f.glow.inner};
        if (BLENDS.some(b => b[0] === f.blend) && f.blend !== 'normal') out.blend = f.blend;
        return Object.keys(out).length ? out : null;
    }
    /** l'objet dans un groupe filtré (ombre, lueur) et fusionné ; render(objet sans effet) → son SVG ; null si aucun effet */
    function fxSvg(o, defs, pre, idAttr, render, I = VI()) {
        const f = cleanFx(o.fx); if (!f) return null;
        let filt = '';
        if (f.shadow || f.glow) {
            const fid = `${pre}x${String(o.id).replace(/\W/g, '')}`, b = I?.rbox ? I.rbox(o) : {x: 0, y: 0, w: 0, h: 0};
            const m = Math.max(f.shadow ? f.shadow.blur * 1.6 + Math.abs(f.shadow.dx) + Math.abs(f.shadow.dy) : 0, f.glow ? f.glow.size * 1.8 : 0) + num(o.sw) + 6;
            const parts = [], merge = [];
            if (f.shadow) { const s = f.shadow; parts.push(`<feGaussianBlur in="SourceAlpha" stdDeviation="${n2(s.blur / 2)}" result="sb"/><feOffset in="sb" dx="${n2(s.dx)}" dy="${n2(s.dy)}" result="so"/><feFlood flood-color="${s.c}" flood-opacity="${n2(s.op)}"/><feComposite in2="so" operator="in" result="sh"/>`); merge.push('sh'); }
            if (f.glow && !f.glow.inner) { const g = f.glow; parts.push(`<feGaussianBlur in="SourceAlpha" stdDeviation="${n2(g.size / 2)}" result="gb"/><feComponentTransfer in="gb" result="gb2"><feFuncA type="linear" slope="2.2"/></feComponentTransfer><feFlood flood-color="${g.c}" flood-opacity="${n2(g.op)}"/><feComposite in2="gb2" operator="in" result="gl"/>`); merge.push('gl'); }
            merge.push('SourceGraphic');
            if (f.glow?.inner) { const g = f.glow; parts.push(`<feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer><feGaussianBlur in="inv" stdDeviation="${n2(g.size / 2)}" result="ib"/><feFlood flood-color="${g.c}" flood-opacity="${n2(g.op)}"/><feComposite in2="ib" operator="in" result="ic"/><feComposite in="ic" in2="SourceAlpha" operator="in" result="ig"/>`); merge.push('ig'); }
            defs.push(`<filter id="${fid}" filterUnits="userSpaceOnUse" x="${n2(b.x - m)}" y="${n2(b.y - m)}" width="${n2(b.w + 2 * m)}" height="${n2(b.h + 2 * m)}" color-interpolation-filters="sRGB">${parts.join('')}<feMerge>${merge.map(k => `<feMergeNode in="${k}"/>`).join('')}</feMerge></filter>`);
            filt = ` filter="url(#${fid})"`;
        }
        const inner = render({...o, fx: null});
        return `<g${idAttr || ''}${filt}${f.blend ? ` style="mix-blend-mode:${f.blend}"` : ''}>${inner}</g>`;
    }

    /* ═════════ Ce que le document garde en plus (vérifié) : nuancier, symboles, styles de texte ═════════ */
    const PKEYS = ['font', 'size', 'bold', 'italic', 'fill', 'align', 'ls'], CKEYS = ['font', 'bold', 'italic', 'fill', 'ls', 'halo'];
    function cleanTStyle(s, keys) {
        const o = {id: s.id, name: String(s.name || 'Style').replace(/[<>]/g, '').slice(0, 60)};
        keys.forEach(k => { const v = s[k]; if (v === undefined || v === null || v === '') return;
            if (k === 'font') o.font = String(v).replace(/[^\w\s,\-'À-ÿ]/g, '').replace(/'/g, '').slice(0, 80) || 'Georgia';
            else if (k === 'size') o.size = clamp(num(v, 24), 2, 2000); else if (k === 'ls') o.ls = clamp(num(v), -200, 500);
            else if (k === 'bold' || k === 'italic') o[k] = !!v; else if (k === 'align') { if (['start', 'middle', 'end'].includes(v)) o.align = v; }
            else if (hexOk(v)) o[k] = String(v).toLowerCase(); });
        return o;
    }
    function cleanDocExtra(d) {
        const o = d && typeof d === 'object' ? d : {}, out = {};
        if (Array.isArray(o.swatches) && o.swatches.length) out.swatches = o.swatches.filter(s => s && idOk(s.id) && hexOk(s.c)).slice(0, 200).map(s => ({id: s.id, name: String(s.name || 'Couleur').replace(/[<>]/g, '').slice(0, 60), c: String(s.c).toLowerCase(), ...(s.global ? {global: true} : {})}));
        if (Array.isArray(o.symbols) && o.symbols.length) out.symbols = o.symbols.filter(s => s && idOk(s.id) && Array.isArray(s.objs)).slice(0, 200).map(s => ({id: s.id, name: String(s.name || 'Symbole').replace(/[<>]/g, '').slice(0, 60), w: clamp(num(s.w), 0, 20000), h: clamp(num(s.h), 0, 20000), objs: s.objs.filter(x => x && typeof x === 'object').slice(0, 5000)}));
        if (Array.isArray(o.pstyles) && o.pstyles.length) out.pstyles = o.pstyles.filter(s => s && idOk(s.id)).slice(0, 100).map(s => cleanTStyle(s, PKEYS));
        if (Array.isArray(o.cstyles) && o.cstyles.length) out.cstyles = o.cstyles.filter(s => s && idOk(s.id)).slice(0, 100).map(s => cleanTStyle(s, CKEYS));
        return out;
    }
    /** tous les objets du dessin (groupes, masques, et les objets des symboles) */
    function walkObjs(doc, f) { const w = arr => (arr || []).forEach(o => { if (!o || typeof o !== 'object') return; f(o); if (Array.isArray(o.children)) w(o.children); if (o.clip) f(o.clip); }); w(doc.objs); (doc.symbols || []).forEach(s => w(s.objs)); }
    /* 🎨 couleurs globales */
    function recolorGlobal(doc, id, c) { let n = 0; walkObjs(doc, o => { if (o.fillSw === id && o.fill !== 'none') { o.fill = c; n++; } if (o.strokeSw === id && o.stroke !== 'none') { o.stroke = c; n++; } }); return n; }
    const lc = c => String(c || '').toLowerCase();
    function replaceColor(doc, from, to) {
        from = lc(from); let n = 0; const hit = v => lc(v) === from;
        walkObjs(doc, o => { ['fill', 'stroke', 'halo'].forEach(k => { if (hit(o[k])) { o[k] = to; n++; } }); (o.grad?.stops || []).forEach(s => { if (hit(s.c)) { s.c = to; n++; } }); if (o.pat) ['color', 'bg'].forEach(k => { if (hit(o.pat[k])) { o.pat[k] = to; n++; } }); });
        (doc.swatches || []).forEach(s => { if (hit(s.c)) s.c = to; }); [...(doc.pstyles || []), ...(doc.cstyles || [])].forEach(s => ['fill', 'halo'].forEach(k => { if (hit(s[k])) s[k] = to; }));
        return n;
    }
    function usedColors(doc) { const m = new Map(), add = c => { if (hexOk(c)) m.set(lc(c), (m.get(lc(c)) || 0) + 1); }; walkObjs(doc, o => { add(o.fill); add(o.stroke); add(o.halo); (o.grad?.stops || []).forEach(s => add(s.c)); if (o.pat) { add(o.pat.color); add(o.pat.bg); } }); return [...m].sort((a, b) => b[1] - a[1]); }
    /* ¶ styles de texte */
    function applyTextStyle(doc, o) {
        if (!o || !['text', 'textpath'].includes(o.type)) return false;
        const ps = (doc.pstyles || []).find(s => s.id === o.pst), cs = (doc.cstyles || []).find(s => s.id === o.cst); if (o.pst && !ps) delete o.pst; if (o.cst && !cs) delete o.cst;
        let ch = false; const put = (s, keys) => keys.forEach(k => { if (s[k] !== undefined && o[k] !== s[k]) { o[k] = s[k]; ch = true; } });
        if (ps) put(ps, PKEYS); if (cs) put(cs, CKEYS); return ch;
    }
    function syncTextStyles(doc) { let n = 0; walkObjs(doc, o => { if ((o.pst || o.cst) && applyTextStyle(doc, o)) n++; }); return n; }
    const styleOf = (o, keys) => { const s = {}; keys.forEach(k => { if (o[k] !== undefined && o[k] !== null && o[k] !== '') s[k] = o[k]; }); if (keys === PKEYS) { s.font = s.font || 'Georgia'; s.size = s.size || 24; s.align = s.align || 'start'; s.bold = !!s.bold; s.italic = !!s.italic; } return s; };
    const differs = (doc, o) => { const ps = (doc.pstyles || []).find(s => s.id === o.pst), cs = (doc.cstyles || []).find(s => s.id === o.cst); return [[ps, PKEYS], [cs, CKEYS]].some(([s, keys]) => s && keys.some(k => s[k] !== undefined && s[k] !== o[k])); };

    const API = {roundPts, rounded, roundSvg, splitPathAt, nearestOnPath, erasePolyline, cleanDocExtra, cleanFx, fxSvg, recolorGlobal, replaceColor, usedColors, applyTextStyle, syncTextStyles, walkObjs, BLENDS, PKEYS, CKEYS};
    ext.vectorV1b = API;
    if (typeof module === 'object' && module.exports) module.exports = API;
    if (typeof document === 'undefined') return;

    /* ═════════════════════ Dans le navigateur : l'image en points (Pathfinder « Diviser », cutter, gomme, création de forme) ═════════════════════ */
    const fillable = o => o && !o.hidden && !o.locked && ['path', 'svgpath', 'rect', 'ellipse', 'polygon', 'star'].includes(o.type) && !o.map && (o.type !== 'path' || o.closed || (o.fill && o.fill !== 'none'));
    const GEOM = ['pts', 'd', 'x', 'y', 'w', 'h', 'r', 'n', 'inner', 'rot', 'closed', 'rc', 'id', 'children', 'clip', 'sym', 'wp', 'text'];
    const styleOfObj = o => { const s = clone(o); GEOM.forEach(k => delete s[k]); return s; };
    /** objs → une grille de pixels : masks[i] (1 = dedans) ; s pixels par unité ; toDoc(px, py) */
    function raster(objs, {res = 1400, pad = 4, extra = 0} = {}) {
        const I = VI(), b0 = I.unionBox(objs); if (!b0 || !(b0.w > 0) || !(b0.h > 0)) return null;
        const b = {x: b0.x - extra, y: b0.y - extra, w: b0.w + 2 * extra, h: b0.h + 2 * extra}, s = res / Math.max(b.w, b.h), W = Math.ceil(b.w * s) + pad * 2, H = Math.ceil(b.h * s) + pad * 2;
        const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently: true});
        const reset = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.setTransform(s, 0, 0, s, pad - b.x * s, pad - b.y * s); g.fillStyle = '#000'; g.strokeStyle = '#000'; };
        const read = () => { const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0; return m; };
        const paint = o => { const v = o.rc ? rounded(o) || o : o; I.paintObj(g, {...v, sw: 0, fill: v.fill === 'none' ? '#000' : v.fill}, 'fill'); };
        const line = (pts, w) => { g.lineWidth = Math.max(w, 1.6 / s); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (pts.length === 1) g.lineTo(pts[0][0] + 0.01, pts[0][1]); g.stroke(); };
        return {W, H, s, b, pad, g, reset, read, paint, line, toDoc: (x, y) => [(x - pad) / s + b.x, (y - pad) / s + b.y], toPx: (x, y) => [Math.floor((x - b.x) * s + pad), Math.floor((y - b.y) * s + pad)]};
    }
    /** zones reliées (4 voisins) d'une même clé non nulle → labels, comps [{key, x0, y0, x1, y1, n}] */
    function components(keys, W, H) {
        const lab = new Int32Array(W * H), comps = [], st = new Int32Array(W * H);
        for (let i = 0; i < W * H; i++) {
            if (!keys[i] || lab[i]) continue;
            const id = comps.length + 1, key = keys[i], c = {key, x0: W, y0: H, x1: 0, y1: 0, n: 0}; let sp = 0; st[sp++] = i; lab[i] = id;
            while (sp) { const j = st[--sp], x = j % W, y = (j - x) / W; c.n++; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
                if (x > 0 && !lab[j - 1] && keys[j - 1] === key) { lab[j - 1] = id; st[sp++] = j - 1; } if (x < W - 1 && !lab[j + 1] && keys[j + 1] === key) { lab[j + 1] = id; st[sp++] = j + 1; }
                if (y > 0 && !lab[j - W] && keys[j - W] === key) { lab[j - W] = id; st[sp++] = j - W; } if (y < H - 1 && !lab[j + W] && keys[j + W] === key) { lab[j + W] = id; st[sp++] = j + W; } }
            comps.push(c);
        }
        return {lab, comps};
    }
    /** les contours des pixels dont le label est dans ids → des boucles en coordonnées du dessin */
    function traceIds(R, lab, ids, box) {
        const I = VI(), x0 = Math.max(0, box.x0 - 1), y0 = Math.max(0, box.y0 - 1), w = Math.min(R.W, box.x1 + 2) - x0, h = Math.min(R.H, box.y1 + 2) - y0, m = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ids.has(lab[(y + y0) * R.W + x + x0])) m[y * w + x] = 1;
        const tr = (px, py) => R.toDoc(px + x0, py + y0), loops = I.traceMask(m, w, h, {eps: 0.9});
        return loops.map(l => l.pts.map(p => { const [x, y] = tr(p.x, p.y); return P(n2(x), n2(y), p.i ? tr(p.i[0], p.i[1]).map(n2) : null, p.o ? tr(p.o[0], p.o[1]).map(n2) : null); }));
    }
    /** des boucles → un objet du dessin (tracé, ou tracé composé avec des trous) au style donné */
    function pieceOf(loops, style, uid, name) {
        const I = VI(); if (!loops.length) return null;
        if (loops.length === 1) return {...style, id: uid(), type: 'path', name, closed: true, pts: loops[0]};
        return {...style, id: uid(), type: 'svgpath', name, evenodd: true, d: loops.map(l => I.ptsD(l, true)).join('')};
    }
    const bboxOf = (R, c) => ({x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1});
    /** ✂ Diviser : chaque zone où se recouvrent (ou non) les formes devient une forme, de la couleur de la forme du dessus */
    function divide(objs, uid) {
        const R = raster(objs); if (!R) return null; const keys = new Int32Array(R.W * R.H);
        objs.slice(0, 30).forEach((o, i) => { R.reset(); R.paint(o); const m = R.read(); for (let j = 0; j < m.length; j++) if (m[j]) keys[j] |= (1 << i); });
        const {lab, comps} = components(keys, R.W, R.H), out = [];
        comps.forEach((c, k) => { if (c.n < 6) return; const top = 31 - Math.clz32(c.key), loops = traceIds(R, lab, new Set([k + 1]), bboxOf(R, c)), p = pieceOf(loops, styleOfObj(objs[top]), uid, i18n('Morceau')); if (p) out.push(p); });
        return out;
    }
    /** 🔪 / 🧽 : les formes moins un trait (largeur w) → leurs morceaux ; null si la forme n'est pas touchée */
    function cutShape(o, linePts, w, uid) {
        const R = raster([o], {extra: 2}); if (!R) return null;
        R.reset(); R.paint(o); const before = R.read(); let n0 = 0; for (const v of before) n0 += v;
        R.g.globalCompositeOperation = 'destination-out'; R.line(linePts, w); const m = R.read(); let n1 = 0; for (const v of m) n1 += v;
        if (n0 - n1 < 2) return null;
        const {lab, comps} = components(m, R.W, R.H), st = styleOfObj(o), out = [];
        comps.forEach((c, k) => { if (c.n < 4) return; const p = pieceOf(traceIds(R, lab, new Set([k + 1]), bboxOf(R, c)), st, uid, o.name || i18n('Morceau')); if (p) out.push(p); });
        return out;
    }
    /** une forme simple ou un tracé d'un seul morceau → tracé à points (rotation reportée) ; null sinon */
    function asPath(o) {
        const I = VI(); let v = o.rc ? rounded(o) : null;
        if (!v) { if (o.type === 'svgpath') { const c = I.dToPts(o.d); if (!c) return null; v = {...o, type: 'path', pts: c.pts, closed: c.closed}; delete v.d; } else v = I.toPath(clone(o)); }
        if (v.type !== 'path') return null; v = clone(v);
        if (num(v.rot)) { v.pts = rotPts(v.pts, I.box(o.type === 'path' || o.type === 'svgpath' ? v : o), num(v.rot)); delete v.rot; }
        return v;
    }
    /** ⊚ un objet → son tracé (attribut d) avec la rotation reportée */
    function bakedD(o) {
        const I = VI(); if (o.type === 'svgpath') { if (!num(o.rot)) return String(o.d || ''); const c = clone(o), b = I.box(o), cx = b.x + b.w / 2, cy = b.y + b.h / 2, a = num(o.rot) * Math.PI / 180; delete c.rot; I.mapObj(c, (x, y) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]); return c.d; }
        const p = asPath(o); return p ? I.ptsD(p.pts, !!p.closed) : '';
    }

    /* ═════════ Réglages des outils (gardés : genealogie-vector-outils) ═════════ */
    const PREF_KEY = 'genealogie-vector-outils';
    const prefs = () => { let v = {}; try { v = JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}; } catch (_) {} return {eraser: clamp(num(v.eraser, 16), 1, 400), offset: clamp(num(v.offset, 10), -500, 500), join: ['round', 'miter', 'bevel'].includes(v.join) ? v.join : 'round', copies: clamp(Math.round(num(v.copies, 1)), 1, 20), keep: v.keep !== false, sbTarget: v.sbTarget === 'stroke' ? 'stroke' : 'fill'}; };
    const savePrefs = p => { try { localStorage.setItem(PREF_KEY, JSON.stringify({...prefs(), ...p})); } catch (_) {} };

    const TOOLS = [['v1b_scissors', '✂️', 'Ciseaux (coupe un tracé là où l’on clique)', 'C'], ['v1b_knife', '🔪', 'Cutter (un trait à main levée tranche les formes)', 'K'], ['v1b_eraser', '🧽', 'Gomme vectorielle (efface une partie des formes et des traits)', 'E'], ['v1b_builder', '◒', 'Création de forme (glisser sur des zones : les réunir ; ⌥ clic : les retirer)', 'B']];
    const HINTS = {v1b_scissors: 'Clic sur un tracé : il est coupé là (un tracé fermé s’ouvre, un tracé ouvert devient deux).', v1b_knife: 'Glisse à travers des formes : elles sont tranchées le long du trait (les formes choisies seulement, s’il y en a).',
        v1b_eraser: 'Glisse sur des formes ou des traits pour en effacer une partie · la taille de la gomme est dans le panneau (onglet Propriétés, sans rien choisir).', v1b_builder: 'Choisis d’abord plusieurs formes qui se chevauchent · glisse sur des zones pour les réunir · ⌥ clic sur une zone pour la retirer.'};
    const MENU = {objet: [['v1b_offset', '⧈ Décaler le tracé…'], ['v1b_roundbake', '◜ Coins arrondis en points (figer)'], ['-'], ['v1b_compound', '⊚ Créer un tracé composé (avec des trous)'], ['v1b_release', '⊚ Décomposer le tracé composé'], ['-'], ['v1b_tosymbol', '🔣 Nouveau symbole depuis la sélection'], ['v1b_symbols', '🔣 Symboles (bibliothèque)…'], ['-'], ['v1b_swatches', '🎨 Nuancier et couleurs globales…'], ['v1b_replace', '🎨 Remplacer une couleur partout…'], ['v1b_styles', '¶ Styles de paragraphe et de caractère…'], ['v1b_fx', '✨ Effets : ombre, lueur, fusion…'], ['-'], ['v1b_tolayout', '📐 Améliorer dans l’atelier de mise en page']],
        pathfinder: [['v1b_divide', '✂ Diviser (toutes les zones séparées)'], ['v1b_builderon', '◒ Création de forme (outil B)']]};

    /** api : ce que l'éditeur (heritage-vector.js) donne à ces outils */
    function attach(api) {
        const I = VI(), {dlg, uid} = api, D = () => api.doc(), toast = (m, k) => api.toast(m, k);
        const world = dlg.querySelector('[data-vx-world]'), ov = document.createElementNS('http://www.w3.org/2000/svg', 'g'); ov.setAttribute('data-v1b-ov', ''); ov.style.pointerEvents = 'none'; world.appendChild(ov);
        const clearOv = () => { ov.innerHTML = ''; };
        const Z = () => api.zoom();
        const curList = () => api.cur();
        const replaceIn = (o, objs) => { const arr = curList(), i = arr.indexOf(o); if (i < 0) return false; arr.splice(i, 1, ...objs); return true; };
        const sync = id => { let n = 0; const walk = arr => (arr || []).forEach(o => { if (o.type === 'group' && o.sym && (!id || o.sym === id)) { const s = (D().symbols || []).find(x => x.id === o.sym); if (!s) { delete o.sym; return; } const b = I.box(o); o.children = instance(s, b.x, b.y, b.w || s.w, b.h || s.h).children; n++; } else if (o.children) walk(o.children); }); walk(D().objs); return n; };
        const reId = o => { o.id = uid(); (o.children || []).forEach(reId); if (o.clip) o.clip.id = uid(); };
        function instance(s, x, y, w = s.w, h = s.h) { const kx = s.w ? w / s.w : 1, ky = s.h ? h / s.h : 1, fs = Math.sqrt(Math.abs(kx * ky)) || 1; return {id: uid(), type: 'group', name: s.name, sym: s.id, children: clone(s.objs).map(o => { reId(o); return I.mapObj(o, (px, py) => [x + px * kx, y + py * ky], fs); })}; }
        const pageCenter = () => { const p = D().pages?.[0]; return p ? [p.x + p.w / 2, p.y + p.h / 2] : [D().w / 2, D().h / 2]; };

        /* ─── ⧈ décaler ─── */
        function offsetObjs(objs, d, join, copies) {
            const out = [];
            objs.forEach(o => { for (let k = 1; k <= copies; k++) { const dd = d * k, ad = Math.abs(dd), R = raster([o], {res: 1600, extra: ad + 4}); if (!R) continue;
                R.reset(); R.paint(o); if (dd < 0) R.g.globalCompositeOperation = 'destination-out';
                const v = o.rc ? rounded(o) || o : o; I.paintObj(R.g, {...v, fill: 'none', stroke: '#000', sw: 2 * ad, join, cap: 'round', fx: null}, 'stroke');
                const loops = I.traceMask(R.read(), R.W, R.H, {eps: 0.9}).map(l => l.pts.map(p => { const [x, y] = R.toDoc(p.x, p.y); return P(n2(x), n2(y), p.i ? R.toDoc(p.i[0], p.i[1]).map(n2) : null, p.o ? R.toDoc(p.o[0], p.o[1]).map(n2) : null); }));
                const pc = pieceOf(loops, styleOfObj(o), uid, i18n('Tracé décalé')); if (pc) out.push(pc); } });
            return out;
        }
        function offsetDialog() {
            const objs = api.selObjs().filter(fillable); if (!objs.length) return toast(i18n('Choisis d’abord une ou plusieurs formes (fermées).'), 'error');
            const p = prefs(); let ok = false;
            const draw = f => { const d = clamp(num(f.querySelector('[name=d]').value), -500, 500), j = f.querySelector('[name=join]').value, c = clamp(Math.round(num(f.querySelector('[name=copies]').value, 1)), 1, 20); clearOv(); if (!d) return;
                const res = offsetObjs(objs, d, j, Math.min(c, 4)), defs = []; ov.innerHTML = res.map(o => I.objSvg({...o, fill: 'none', stroke: '#1473e6', sw: 1.5 / Z(), op: 1, fx: null}, defs, 'v')).join(''); };
            ext.openDialog({eyebrow: i18n('DESSIN VECTORIEL'), title: i18n('⧈ Décaler le tracé'), submitLabel: i18n('Décaler'),
                body: `<p class="muted">${esc(i18n('Un contour tout autour de la forme, à la distance choisie : positive = plus grand (une marge, un liseré), négative = plus petit (un filet intérieur). Il se voit en bleu avant de valider.'))}</p>
                    <div class="form-grid"><label>${esc(i18n('Distance'))}<input name="d" type="number" step="0.5" value="${p.offset}" data-unit="px"></label>
                    <label>${esc(i18n('Angles'))}<select name="join">${[['round', 'Arrondis'], ['miter', 'Pointus'], ['bevel', 'Biseautés']].map(([k, l]) => `<option value="${k}" ${p.join === k ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                    <label>${esc(i18n('Nombre de contours'))}<input name="copies" type="number" min="1" max="20" value="${p.copies}"></label>
                    <label class="checkbox-line"><input type="checkbox" name="keep" ${p.keep ? 'checked' : ''}> ${esc(i18n('Garder la forme d’origine'))}</label></div>`,
                onOpen: dl => { const f = dl.querySelector('form') || dl; const go = () => draw(f); dl.addEventListener('input', go); dl.addEventListener('change', go); setTimeout(go, 30); dl.addEventListener('close', () => { if (!ok) clearOv(); }); },
                onSubmit: f => { ok = true; clearOv(); const d = clamp(num(f.querySelector('[name=d]').value), -500, 500), j = f.querySelector('[name=join]').value, c = clamp(Math.round(num(f.querySelector('[name=copies]').value, 1)), 1, 20), keep = f.querySelector('[name=keep]').checked;
                    if (!d) return toast(i18n('Mets une distance (pas 0).'), 'error'); savePrefs({offset: d, join: j, copies: c, keep});
                    const res = offsetObjs(objs, d, j, c); if (!res.length) return toast(i18n('Rien à décaler (forme trop petite ?).'), 'error');
                    const arr = curList(), at = Math.min(...objs.map(o => arr.indexOf(o)).filter(i => i >= 0));
                    if (!keep) api.setCur(arr.filter(o => !objs.includes(o)));
                    const arr2 = curList(); arr2.splice(d > 0 ? Math.max(0, keep ? at : at) : arr2.length, 0, ...res); // plus grand : derrière ; plus petit : devant
                    api.select(res.map(o => o.id)); api.commit(i18n('Tracé décalé')); }});
        }

        /* ─── ✂ Diviser, ⊚ tracés composés ─── */
        function doDivide() {
            const objs = api.selObjs().filter(fillable); if (objs.length < 2) return toast(i18n('Choisis au moins deux formes qui se chevauchent.'), 'error');
            const arr = curList(), ord = objs.slice().sort((a, b) => arr.indexOf(a) - arr.indexOf(b)), pieces = divide(ord, uid); if (!pieces?.length) return toast(i18n('Rien à diviser.'), 'error');
            const at = arr.indexOf(ord[0]), g = {id: uid(), type: 'group', name: i18n('Division'), children: pieces};
            api.setCur(arr.filter(o => !ord.includes(o))); curList().splice(Math.min(at, curList().length), 0, g); api.select([g.id]); api.commit(i18n('Divisé en {n} morceaux', {n: pieces.length}));
        }
        function compound() {
            const objs = api.selObjs().filter(o => ['path', 'svgpath', 'rect', 'ellipse', 'polygon', 'star'].includes(o.type) && !o.locked); if (objs.length < 2) return toast(i18n('Choisis au moins deux formes.'), 'error');
            const arr = curList(), ord = objs.slice().sort((a, b) => arr.indexOf(a) - arr.indexOf(b)), d = ord.map(bakedD).filter(Boolean).join('');
            const o = {...styleOfObj(ord[0]), id: uid(), type: 'svgpath', name: i18n('Tracé composé'), evenodd: true, compound: true, d}, at = arr.indexOf(ord[0]);
            api.setCur(arr.filter(x => !ord.includes(x))); curList().splice(Math.min(at, curList().length), 0, o); api.select([o.id]); api.commit(i18n('Tracé composé'));
        }
        function release() {
            const K = ext.boardKit, o = api.selObjs().find(x => x.type === 'svgpath'); if (!o || !K) return toast(i18n('Choisis un tracé composé (ou un tracé à plusieurs morceaux).'), 'error');
            const segs = K.absPath(bakedD(o)), parts = []; let curP = [];
            segs.forEach(s => { if (s[0] === 'M' && curP.length) { parts.push(curP); curP = []; } curP.push(s); }); if (curP.length) parts.push(curP);
            if (parts.length < 2) return toast(i18n('Ce tracé n’a qu’un seul morceau.'), 'error');
            const st = styleOfObj(o); delete st.evenodd; delete st.compound;
            const res = parts.map((p, k) => { const d = K.pathStr(p), c = I.dToPts(d); return c ? {...st, id: uid(), type: 'path', name: `${o.name || i18n('Tracé')} ${k + 1}`, pts: c.pts, closed: c.closed} : {...st, id: uid(), type: 'svgpath', name: `${o.name || i18n('Tracé')} ${k + 1}`, d}; });
            replaceIn(o, res); api.select(res.map(x => x.id)); api.commit(i18n('Tracé décomposé ({n} morceaux)', {n: res.length}));
        }
        function roundBake() {
            const l = api.selObjs().filter(o => o.rc > 0); if (!l.length) return toast(i18n('Aucune forme choisie n’a de coins arrondis.'), 'error');
            l.forEach(o => { const v = rounded(o); if (v) replaceIn(o, [{...v, id: o.id}]); }); api.commit(i18n('Coins arrondis figés'));
        }

        /* ─── outils : ciseaux, cutter, gomme, création de forme ─── */
        let stroke = null, builder = null, hover = 0;
        const owns = t => /^v1b_/.test(t || '');
        const nearestPath = (x, y, id) => { const tol = 8 / Z(); let o = id ? curList().find(q => q.id === id) : null;
            if (!o) { let bd = tol; curList().forEach(q => { if (q.locked || q.hidden) return; const p = asPath(q); if (!p) return; const h = nearestOnPath(p, x, y); if (h && h.d < bd) { bd = h.d; o = q; } }); }
            return o && !o.locked ? o : null; };
        function scissors(x, y, id) {
            const o = nearestPath(x, y, id); if (!o) return api.hint(i18n('Clique sur le bord d’un tracé pour le couper.'));
            const p = asPath(o); if (!p) return toast(i18n('Ce tracé a plusieurs morceaux : Objet → « Décomposer le tracé composé » d’abord.'), 'error');
            const res = splitPathAt({...p, id: o.id}, x, y, 10 / Z(), uid); if (!res) return api.hint(i18n('Clique un peu plus près du trait (pas au bout d’un tracé ouvert).'));
            res.forEach((r, k) => { r.name = `${o.name || i18n('Tracé')}${res.length > 1 ? ` ${k + 1}` : ''}`; if (r.fill && r.fill !== 'none' && !num(r.sw)) { r.stroke = r.fill; r.sw = 2; } });
            replaceIn(o, res); api.select(res.map(r => r.id)); api.commit(i18n('Coupé aux ciseaux'));
        }
        const targets = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), m = prefs().eraser, bx = {x: Math.min(...xs) - m, y: Math.min(...ys) - m, w: Math.max(...xs) - Math.min(...xs) + 2 * m, h: Math.max(...ys) - Math.min(...ys) + 2 * m}, ids = api.selIds();
            return curList().filter(o => !o.locked && !o.hidden && (!ids.length || ids.includes(o.id))).filter(o => { const b = I.rbox(o); return b.x < bx.x + bx.w && b.x + b.w > bx.x && b.y < bx.y + bx.h && b.y + b.h > bx.y; }); };
        function knife(pts) {
            let n = 0; const made = [];
            targets(pts).filter(fillable).forEach(o => { const res = cutShape(o, pts, 1.2 / Z(), uid); if (res && res.length > 1) { replaceIn(o, res); made.push(...res); n++; } });
            if (!n) return api.hint(i18n('Le trait doit traverser une forme de part en part.')); api.select(made.map(o => o.id)); api.commit(i18n('Tranché au cutter ({n} morceaux)', {n: made.length}));
        }
        function erase(pts) {
            const R = prefs().eraser / 2; let n = 0;
            targets(pts).forEach(o => {
                if (fillable(o) && (o.fill && o.fill !== 'none')) { const res = cutShape(o, pts, 2 * R, uid); if (res) { replaceIn(o, res); n++; } return; }
                if (o.type === 'path' || (['rect', 'ellipse', 'polygon', 'star', 'svgpath'].includes(o.type) && (!o.fill || o.fill === 'none'))) { const p = asPath(o); if (!p) return; const res = erasePolyline(p, pts, R, uid); if (res) { replaceIn(o, res); n++; } }
            });
            if (!n) return api.hint(i18n('Rien sous la gomme.')); api.commit(i18n('Gommé'));
        }
        function prepBuilder() {
            const objs = api.selObjs().filter(fillable); clearOv(); builder = null; if (objs.length < 2) { api.hint(i18n(HINTS.v1b_builder)); return null; }
            const arr = curList(), ord = objs.slice().sort((a, b) => arr.indexOf(a) - arr.indexOf(b)), R = raster(ord, {res: 900}); if (!R) return null; const keys = new Int32Array(R.W * R.H);
            ord.slice(0, 30).forEach((o, i) => { R.reset(); R.paint(o); const m = R.read(); for (let j = 0; j < m.length; j++) if (m[j]) keys[j] |= (1 << i); });
            const {lab, comps} = components(keys, R.W, R.H), loops = comps.map((c, k) => (c.n < 6 ? [] : traceIds(R, lab, new Set([k + 1]), c)));
            builder = {ord, R, lab, comps, loops, sig: api.selIds().join(',') + '|' + api.hi()}; drawBuilder(new Set()); return builder;
        }
        function drawBuilder(on) {
            if (!builder) { clearOv(); return; } const sw = n2(1.2 / Z());
            ov.innerHTML = builder.loops.map((ls, k) => ls.length ? `<path d="${ls.map(l => I.ptsD(l, true)).join('')}" fill="${on.has(k + 1) ? 'rgba(20,115,230,.35)' : hover === k + 1 ? 'rgba(20,115,230,.15)' : 'none'}" fill-rule="evenodd" stroke="#1473e6" stroke-width="${sw}" stroke-dasharray="${n2(4 / Z())} ${n2(3 / Z())}"/>` : '').join('');
        }
        const regionAt = (x, y) => { if (!builder) return 0; const [px, py] = builder.R.toPx(x, y); if (px < 0 || py < 0 || px >= builder.R.W || py >= builder.R.H) return 0; const id = builder.lab[py * builder.R.W + px]; return id && builder.comps[id - 1].n >= 6 ? id : 0; };
        function buildApply(ids, remove) {
            const B = builder; if (!B || !ids.size) return; const arr = curList(), at = Math.min(...B.ord.map(o => arr.indexOf(o)).filter(i => i >= 0)), out = [];
            const styleFor = id => styleOfObj(B.ord[31 - Math.clz32(B.comps[id - 1].key)]);
            if (!remove) { const first = [...ids][0], box = [...ids].reduce((a, id) => { const c = B.comps[id - 1]; return {x0: Math.min(a.x0, c.x0), y0: Math.min(a.y0, c.y0), x1: Math.max(a.x1, c.x1), y1: Math.max(a.y1, c.y1)}; }, {x0: Infinity, y0: Infinity, x1: 0, y1: 0});
                const p = pieceOf(traceIds(B.R, B.lab, ids, box), styleFor(first), uid, i18n('Forme réunie')); if (p) out.push(p); }
            B.comps.forEach((c, k) => { const id = k + 1; if (ids.has(id) || c.n < 6) return; const p = pieceOf(B.loops[k], styleFor(id), uid, i18n('Morceau')); if (p) out.push(p); });
            api.setCur(arr.filter(o => !B.ord.includes(o))); curList().splice(Math.min(at, curList().length), 0, ...out); api.select(out.map(o => o.id)); builder = null;
            api.commit(remove ? i18n('Zone retirée') : i18n('Forme réunie')); prepBuilder();
        }
        function down(x, y, e, hitId) {
            const t = api.tool(); stroke = null;
            if (t === 'v1b_scissors') { scissors(x, y, hitId); return; }
            if (t === 'v1b_builder') { if (!builder || builder.sig !== api.selIds().join(',') + '|' + api.hi()) prepBuilder(); const id = regionAt(x, y); if (!id) return; stroke = {set: new Set([id]), alt: e.altKey}; drawBuilder(stroke.set); return; }
            stroke = {pts: [[x, y]]}; drawStroke();
        }
        function drawStroke() {
            if (!stroke?.pts) return; const t = api.tool(), w = t === 'v1b_eraser' ? prefs().eraser : 1.5 / Z();
            ov.innerHTML = `<path d="M${stroke.pts.map(p => `${n2(p[0])} ${n2(p[1])}`).join('L')}" fill="none" stroke="${t === 'v1b_eraser' ? 'rgba(214,40,40,.35)' : '#d62828'}" stroke-width="${n2(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
        function move(x, y, e, dragging) {
            const t = api.tool();
            if (t === 'v1b_builder') { if (!builder) return; const id = regionAt(x, y); if (dragging && stroke?.set) { if (id) stroke.set.add(id); drawBuilder(stroke.set); } else if (id !== hover) { hover = id; drawBuilder(new Set()); } return; }
            if (dragging && stroke?.pts) { const l = stroke.pts[stroke.pts.length - 1]; if (Math.hypot(x - l[0], y - l[1]) > 1.5 / Z()) { stroke.pts.push([x, y]); drawStroke(); } return; }
            if (t === 'v1b_eraser') ov.innerHTML = `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(prefs().eraser / 2)}" fill="rgba(214,40,40,.12)" stroke="#d62828" stroke-width="${n2(1 / Z())}"/>`;
        }
        function up() {
            const t = api.tool(), s = stroke; stroke = null;
            if (t === 'v1b_builder') { if (s?.set) buildApply(s.set, s.alt); return; }
            clearOv(); if (!s?.pts) return;
            if (t === 'v1b_knife') { if (s.pts.length < 2) return; knife(s.pts); }
            if (t === 'v1b_eraser') erase(s.pts);
        }
        function onTool(t) { clearOv(); builder = null; hover = 0; if (!owns(t)) return; api.hint(i18n(HINTS[t] || '')); if (t === 'v1b_builder') prepBuilder(); }

        /* ─── 🔣 symboles ─── */
        const symThumb = s => { try { const defs = [], svg = I.docSvg({...D(), objs: s.objs}, {only: s.objs, pad: 2}); void defs; return `<span class="v1b-thumb">${svg.replace(/<svg /, '<svg preserveAspectRatio="xMidYMid meet" ').replace(/ width="[\d.]+" height="[\d.]+"/, ' width="56" height="44"')}</span>`; } catch (_) { return '<span class="v1b-thumb">🔣</span>'; } };
        function toSymbol() {
            const objs = api.selObjs().filter(o => !o.locked); if (!objs.length) return toast(i18n('Choisis d’abord ce qui deviendra le symbole.'), 'error');
            const doc = D(), b = I.unionBox(objs), arr = curList(), at = Math.min(...objs.map(o => arr.indexOf(o)));
            const s = {id: 's' + uid().slice(1, 20).replace(/[^a-z0-9]/gi, ''), name: objs.length === 1 ? (objs[0].name || i18n('Symbole')) : i18n('Symbole {n}', {n: (doc.symbols || []).length + 1}), w: n2(b.w), h: n2(b.h), objs: objs.map(o => I.mapObj(clone(o), (x, y) => [x - b.x, y - b.y]))};
            doc.symbols = [...(doc.symbols || []), s];
            const inst = instance(s, b.x, b.y); api.setCur(arr.filter(o => !objs.includes(o))); curList().splice(Math.min(at, curList().length), 0, inst); api.select([inst.id]);
            api.commit(i18n('Symbole « {name} » créé', {name: s.name}));
        }
        function redefine(o) {
            const s = (D().symbols || []).find(x => x.id === o?.sym); if (!s) return; const b = I.unionBox(o.children || []); if (!b) return;
            s.objs = (o.children || []).map(c => I.mapObj(clone(c), (x, y) => [x - b.x, y - b.y])); s.w = n2(b.w); s.h = n2(b.h);
            const n = sync(s.id); api.commit(i18n('Symbole « {name} » redéfini ({n} instances)', {name: s.name, n}));
        }
        function symbolsDialog() {
            let dl = null; const paint = () => { const doc = D(), list = doc.symbols || [], box = dl?.querySelector('[data-v1b-syms]'); if (!box) return;
                box.innerHTML = list.length ? list.map(s => { let n = 0; const w = arr => (arr || []).forEach(o => { if (o.sym === s.id) n++; else if (o.children) w(o.children); }); w(doc.objs);
                    return `<div class="v1b-row" data-sym="${esc(s.id)}">${symThumb(s)}<input data-v1b-sname value="${esc(s.name)}" aria-label="${esc(i18n('Nom du symbole'))}" maxlength="60"><small>${esc(i18n('{n} instances', {n}))}</small>
                        <button type="button" class="button small" data-v1b-sact="place">${esc(i18n('Placer'))}</button><button type="button" class="button small secondary" data-v1b-sact="mine" title="${esc(i18n('Garder dans ma bibliothèque (tous les dessins)'))}">★</button><button type="button" class="button small secondary danger" data-v1b-sact="del" title="${esc(i18n('Supprimer le symbole (les instances restent, en groupes)'))}">🗑</button></div>`; }).join('')
                    : `${window.LCNDA_APP.empty(i18n('Aucun symbole dans ce dessin. Choisis des objets, puis « ＋ Nouveau symbole depuis la sélection ».'))}`;
                const mine = myLib(), mb = dl.querySelector('[data-v1b-mine]'); if (mb) mb.innerHTML = mine.length ? mine.map((s, i) => `<div class="v1b-row">${symThumb(s)}<span>${esc(s.name)}</span><button type="button" class="button small secondary" data-v1b-mtake="${i}">${esc(i18n('Prendre dans ce dessin'))}</button><button type="button" class="button small secondary danger" data-v1b-mdel="${i}" title="${esc(i18n('Retirer de ma bibliothèque'))}">🗑</button></div>`).join('') : `<p class="muted">${esc(i18n('Vide : ★ sur un symbole l’y range, pour tous tes dessins.'))}</p>`; };
            dl = ext.openDialog({eyebrow: i18n('DESSIN VECTORIEL'), title: i18n('🔣 Symboles'), submitLabel: i18n('Fermer'), wide: true,
                body: `<p class="muted">${esc(i18n('Un symbole est un dessin réutilisable : chaque copie placée (instance) lui reste liée. Pour changer toutes les instances : double-clic dans une instance, modifie-la, puis « Redéfinir le symbole » dans ses propriétés.'))}</p>
                    <p><button type="button" class="button small" data-v1b-snew>${esc(i18n('＋ Nouveau symbole depuis la sélection'))}</button></p><div class="v1b-list" data-v1b-syms></div><h4>${esc(i18n('★ Ma bibliothèque (tous les dessins)'))}</h4><div class="v1b-list" data-v1b-mine></div>`,
                onOpen: d => { dl = d; paint();
                    d.addEventListener('change', e => { const r = e.target.closest('[data-sym]'); if (!r || !e.target.matches('[data-v1b-sname]')) return; const s = (D().symbols || []).find(x => x.id === r.dataset.sym); if (!s) return; s.name = e.target.value.trim().slice(0, 60) || s.name; const w = arr => (arr || []).forEach(o => { if (o.sym === s.id) o.name = s.name; else if (o.children) w(o.children); }); w(D().objs); api.commit(i18n('Symbole renommé')); });
                    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
                        if (b.matches('[data-v1b-snew]')) { d.close(); toSymbol(); return; }
                        if (b.dataset.v1bMtake) { const raw = myLib()[Number(b.dataset.v1bMtake)]; if (!raw) return; const s = cleanDocExtra({symbols: [{...clone(raw), id: 'tmp'}]}).symbols?.[0]; if (!s) return; s.id = 's' + uid().slice(1, 20).replace(/[^a-z0-9]/gi, ''); D().symbols = [...(D().symbols || []), s]; api.commit(i18n('Symbole « {name} » ajouté', {name: s.name})); paint(); return; }
                        if (b.dataset.v1bMdel) { const l = myLib(), i = Number(b.dataset.v1bMdel), it = l[i]; if (!it) return; api.undoLocal(i18n('« {name} » retiré de ma bibliothèque', {name: it.name}), [SYM_KEY], () => { l.splice(i, 1); saveLib(l); }, () => { if (d.isConnected) paint(); }); return; }
                        const r = b.closest('[data-sym]'), s = r && (D().symbols || []).find(x => x.id === r.dataset.sym); if (!s) return;
                        if (b.dataset.v1bSact === 'place') { const [cx, cy] = pageCenter(), inst = instance(s, cx - s.w / 2, cy - s.h / 2); api.placeNew(inst); api.select([inst.id]); api.commit(i18n('Instance de « {name} »', {name: s.name})); paint(); return; }
                        if (b.dataset.v1bSact === 'mine') { const l = myLib().filter(x => x.name !== s.name); l.push(clone(s)); saveLib(l); toast(i18n('« {name} » est dans ta bibliothèque.', {name: s.name})); paint(); return; }
                        if (b.dataset.v1bSact === 'del') { D().symbols = (D().symbols || []).filter(x => x !== s); const w = arr => (arr || []).forEach(o => { if (o.sym === s.id) delete o.sym; else if (o.children) w(o.children); }); w(D().objs); api.commit(i18n('Symbole « {name} » supprimé', {name: s.name})); api.undoable(i18n('Symbole « {name} » supprimé', {name: s.name})); paint(); } });
                }, onSubmit: () => {}});
        }
        const SYM_KEY = 'genealogie-vector-symboles';
        const myLib = () => { try { const v = JSON.parse(localStorage.getItem(SYM_KEY) || '[]'); return Array.isArray(v) ? v.filter(s => s && Array.isArray(s.objs)).slice(0, 200) : []; } catch (_) { return []; } };
        const saveLib = l => { try { localStorage.setItem(SYM_KEY, JSON.stringify(l.slice(0, 200))); } catch (_) { toast(i18n('Plus de place pour enregistrer ce réglage.'), 'error'); } };

        /* ─── 🎨 nuancier ─── */
        const swatches = () => D().swatches || [];
        function addSwatch(c, name) { if (!hexOk(c)) return null; const doc = D(); doc.swatches = [...swatches()]; let s = doc.swatches.find(x => x.c === c.toLowerCase()); if (!s) { s = {id: 'c' + uid().slice(1, 16).replace(/[^a-z0-9]/gi, ''), name: name || i18n('Couleur {n}', {n: doc.swatches.length + 1}), c: c.toLowerCase()}; doc.swatches.push(s); } return s; }
        function applySwatch(id, where) {
            const s = swatches().find(x => x.id === id); if (!s) return; const l = api.selObjs().filter(o => !o.locked);
            if (!l.length) { api.defaults()[where] = s.c; return api.hint(i18n('« {name} » sera la couleur des prochaines formes.', {name: s.name})); }
            const set = o => { if (o.type === 'group') { (o.children || []).forEach(set); return; } if (o.type === 'image') return; if (where === 'fill') { o.fill = s.c; delete o.grad; delete o.pat; if (s.global) o.fillSw = s.id; else delete o.fillSw; } else { o.stroke = s.c; if (!num(o.sw)) o.sw = 2; if (s.global) o.strokeSw = s.id; else delete o.strokeSw; } };
            l.forEach(set); api.commit(i18n('Couleur « {name} »', {name: s.name}));
        }
        function swatchDialog() {
            let dl = null;
            const row = s => `<div class="v1b-row" data-sw="${esc(s.id)}"><input type="color" value="${esc(s.c)}" data-v1b-swc aria-label="${esc(i18n('Couleur'))}"><input data-v1b-swn value="${esc(s.name)}" maxlength="60" aria-label="${esc(i18n('Nom de la couleur'))}"><label class="checkbox-line" title="${esc(i18n('Une couleur globale : la changer ici change toutes les formes qui l’ont reçue.'))}"><input type="checkbox" data-v1b-swg ${s.global ? 'checked' : ''}> ${esc(i18n('globale'))}</label><button type="button" class="button small secondary danger" data-v1b-swdel title="${esc(i18n('Supprimer la couleur'))}">🗑</button></div>`;
            const paint = () => { const b = dl?.querySelector('[data-v1b-sws]'); if (b) b.innerHTML = swatches().map(row).join('') || `<p class="muted">${esc(i18n('Le nuancier est vide.'))}</p>`; };
            dl = ext.openDialog({eyebrow: i18n('DESSIN VECTORIEL'), title: i18n('🎨 Nuancier du dessin'), submitLabel: 'OK', wide: true,
                body: `<p class="muted">${esc(i18n('Des couleurs nommées, gardées avec le dessin. Cochée « globale », une couleur reste liée aux formes qui l’ont reçue (depuis le panneau Propriétés) : la changer ici les change toutes d’un coup.'))}</p>
                    <div class="v1b-row"><button type="button" class="button small" data-v1b-swadd>${esc(i18n('＋ Ajouter une couleur'))}</button><button type="button" class="button small secondary" data-v1b-swsel>${esc(i18n('＋ Les couleurs de la sélection'))}</button><button type="button" class="button small secondary" data-v1b-swall>${esc(i18n('＋ Toutes les couleurs du dessin'))}</button></div>
                    <div class="v1b-list" data-v1b-sws></div><div data-v1b-swpre></div>`,
                onOpen: d => { dl = d; paint();
                    const pre = ext.vectorPresets?.({tool: 'vector-nuancier', label: 'ce nuancier', toolName: 'Dessin vectoriel', get: () => ({swatches: clone(swatches())}), set: v => { const c = cleanDocExtra({swatches: v?.swatches || []}); D().swatches = c.swatches || []; swatches().forEach(s => { if (s.global) recolorGlobal(D(), s.id, s.c); }); sync(); api.redraw(); paint(); }});
                    if (pre) d.querySelector('[data-v1b-swpre]').appendChild(pre);
                    d.addEventListener('input', e => { const r = e.target.closest('[data-sw]'), s = r && swatches().find(x => x.id === r.dataset.sw); if (!s) return;
                        if (e.target.matches('[data-v1b-swc]') && hexOk(e.target.value)) { s.c = e.target.value.toLowerCase(); if (s.global) { recolorGlobal(D(), s.id, s.c); sync(); } api.redraw(); }
                        if (e.target.matches('[data-v1b-swn]')) s.name = e.target.value.slice(0, 60); });
                    d.addEventListener('change', e => { const r = e.target.closest('[data-sw]'), s = r && swatches().find(x => x.id === r.dataset.sw); if (s && e.target.matches('[data-v1b-swg]')) { s.global = e.target.checked; if (!s.global) delete s.global; } });
                    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
                        if (b.matches('[data-v1b-swadd]')) { addSwatch(api.defaults().fill && hexOk(api.defaults().fill) ? api.defaults().fill : '#7a2e2e'); paint(); return; }
                        if (b.matches('[data-v1b-swsel]')) { api.selObjs().forEach(o => walkObjs({objs: [o]}, q => { addSwatch(q.fill); addSwatch(q.stroke); })); paint(); return; }
                        if (b.matches('[data-v1b-swall]')) { usedColors(D()).slice(0, 40).forEach(([c]) => addSwatch(c)); paint(); return; }
                        if (b.matches('[data-v1b-swdel]')) { const id = b.closest('[data-sw]').dataset.sw; D().swatches = swatches().filter(s => s.id !== id); walkObjs(D(), o => { if (o.fillSw === id) delete o.fillSw; if (o.strokeSw === id) delete o.strokeSw; }); paint(); } });
                    d.addEventListener('close', () => api.commit(i18n('Nuancier'))); // tout se voit en direct ; ↶ pour revenir en arrière
                }, onSubmit: () => {}});
        }
        function replaceDialog() {
            const used = usedColors(D()); if (!used.length) return toast(i18n('Aucune couleur à remplacer.'), 'error');
            ext.openDialog({eyebrow: i18n('DESSIN VECTORIEL'), title: i18n('🎨 Remplacer une couleur partout'), submitLabel: i18n('Remplacer'),
                body: `<p class="muted">${esc(i18n('Toutes les formes, contours, dégradés, motifs et textes de cette couleur prennent la nouvelle (symboles compris).'))}</p><div class="form-grid"><label>${esc(i18n('Couleur à remplacer'))}<select name="from">${used.map(([c, n]) => `<option value="${c}" style="background:${c}">${c} (${n})</option>`).join('')}</select></label><label>${esc(i18n('Nouvelle couleur'))}<input type="color" name="to" value="${used[0][0]}"></label></div>`,
                onSubmit: f => { const from = f.querySelector('[name=from]').value, to = f.querySelector('[name=to]').value; if (!hexOk(to) || from === to.toLowerCase()) return; const n = replaceColor(D(), from, to.toLowerCase()); sync(); api.commit(i18n('{n} couleurs remplacées', {n})); }});
        }

        /* ─── ¶ styles de texte ─── */
        function newStyle(kind, o) { const doc = D(), k = kind === 'p' ? 'pstyles' : 'cstyles', keys = kind === 'p' ? PKEYS : CKEYS, list = doc[k] || [];
            const s = {id: (kind === 'p' ? 'ps' : 'cs') + uid().slice(1, 14).replace(/[^a-z0-9]/gi, ''), name: kind === 'p' ? i18n('Paragraphe {n}', {n: list.length + 1}) : i18n('Caractère {n}', {n: list.length + 1}), ...styleOf(o, keys)};
            doc[k] = [...list, cleanTStyle(s, keys)]; return doc[k][doc[k].length - 1]; }
        function stylesDialog() {
            let dl = null;
            const fields = (s, kind) => { const keys = kind === 'p' ? PKEYS : CKEYS; return `<div class="v1b-st" data-st="${esc(s.id)}" data-kind="${kind}"><input data-v1b-stf="name" value="${esc(s.name)}" maxlength="60" aria-label="${esc(i18n('Nom du style'))}">
                ${keys.includes('font') ? `<input data-v1b-stf="font" value="${esc(s.font || '')}" placeholder="${esc(kind === 'p' ? 'Georgia' : i18n('(comme le paragraphe)'))}" aria-label="${esc(i18n('Police'))}">` : ''}${keys.includes('size') ? `<input type="number" data-v1b-stf="size" min="2" max="2000" value="${esc(s.size ?? '')}" aria-label="${esc(i18n('Taille'))}">` : ''}
                <select data-v1b-stf="bold" aria-label="${esc(i18n('Gras'))}">${[['', kind === 'p' ? 'Normal' : '—'], ['1', 'Gras'], ...(kind === 'c' ? [['0', 'Pas gras']] : [])].map(([v, l]) => `<option value="${v}" ${(s.bold === true ? '1' : s.bold === false && kind === 'c' ? '0' : '') === v ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>
                <select data-v1b-stf="italic" aria-label="${esc(i18n('Italique'))}">${[['', kind === 'p' ? 'Droit' : '—'], ['1', 'Italique'], ...(kind === 'c' ? [['0', 'Droit']] : [])].map(([v, l]) => `<option value="${v}" ${(s.italic === true ? '1' : s.italic === false && kind === 'c' ? '0' : '') === v ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>
                ${keys.includes('align') ? `<select data-v1b-stf="align" aria-label="${esc(i18n('Alignement'))}">${[['start', 'À gauche'], ['middle', 'Centré'], ['end', 'À droite']].map(([v, l]) => `<option value="${v}" ${s.align === v ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>` : ''}
                <input type="color" data-v1b-stf="fill" value="${esc(s.fill || '#000000')}" aria-label="${esc(i18n('Couleur'))}"><input type="number" data-v1b-stf="ls" step="0.5" value="${esc(s.ls ?? '')}" placeholder="${esc(i18n('Espacement'))}" aria-label="${esc(i18n('Espacement des lettres'))}">
                <button type="button" class="button small secondary danger" data-v1b-stdel title="${esc(i18n('Supprimer le style (les textes gardent leur apparence)'))}">🗑</button></div>`; };
            const paint = () => { const doc = D(), b = dl?.querySelector('[data-v1b-stl]'); if (!b) return;
                b.innerHTML = `<h4>${esc(i18n('¶ Styles de paragraphe'))}</h4>${(doc.pstyles || []).map(s => fields(s, 'p')).join('') || `<p class="muted">${esc(i18n('Aucun : choisis un texte, puis « ＋ Paragraphe » dans ses propriétés.'))}</p>`}<h4>${esc(i18n('A Styles de caractère'))}</h4>${(doc.cstyles || []).map(s => fields(s, 'c')).join('') || `${window.LCNDA_APP.empty(i18n('Aucun.'))}`}`; };
            dl = ext.openDialog({eyebrow: i18n('DESSIN VECTORIEL'), title: i18n('¶ Styles de texte'), submitLabel: 'OK', wide: true,
                body: `<p class="muted">${esc(i18n('Un style de paragraphe donne police, taille, couleur, alignement ; un style de caractère ajoute par-dessus (gras, couleur…). Changer un style ici change tous les textes qui l’ont.'))}</p><div data-v1b-stl></div><div data-v1b-stpre></div>`,
                onOpen: d => { dl = d; paint();
                    const pre = ext.vectorPresets?.({tool: 'vector-styles', label: 'ces styles de texte', toolName: 'Dessin vectoriel', get: () => ({pstyles: clone(D().pstyles || []), cstyles: clone(D().cstyles || [])}), set: v => { const c = cleanDocExtra(v || {}); D().pstyles = c.pstyles || []; D().cstyles = c.cstyles || []; syncTextStyles(D()); api.commit(i18n('Styles de texte')); paint(); }});
                    if (pre) d.querySelector('[data-v1b-stpre]').appendChild(pre);
                    const upd = (e, final) => { const r = e.target.closest('[data-st]'), f = e.target.dataset.v1bStf; if (!r || !f) return; const doc = D(), k = r.dataset.kind === 'p' ? 'pstyles' : 'cstyles', s = (doc[k] || []).find(x => x.id === r.dataset.st); if (!s) return;
                        const v = e.target.value; if (f === 'name') s.name = v.slice(0, 60) || s.name; else if (f === 'bold' || f === 'italic') { if (v === '') delete s[f]; else s[f] = v === '1'; if (k === 'pstyles') s[f] = v === '1'; } else if (v === '' && k === 'cstyles') delete s[f]; else s[f] = v;
                        const i = doc[k].indexOf(s); doc[k][i] = cleanTStyle(s, k === 'pstyles' ? PKEYS : CKEYS); syncTextStyles(doc); if (final) api.commit(i18n('Style « {name} »', {name: s.name})); else api.redraw(); };
                    d.addEventListener('input', e => upd(e, false)); d.addEventListener('change', e => upd(e, true));
                    d.addEventListener('click', e => { if (!e.target.closest('[data-v1b-stdel]')) return; const r = e.target.closest('[data-st]'), k = r.dataset.kind === 'p' ? 'pstyles' : 'cstyles', doc = D(); doc[k] = (doc[k] || []).filter(x => x.id !== r.dataset.st); walkObjs(doc, o => { if (o.pst === r.dataset.st) delete o.pst; if (o.cst === r.dataset.st) delete o.cst; }); api.commit(i18n('Style supprimé')); api.undoable(i18n('Style supprimé')); paint(); });
                }, onSubmit: () => { api.commit(i18n('Styles de texte')); }});
        }

        /* ─── le panneau Propriétés : coins, effets, nuancier, styles, symbole ─── */
        const rng = (k, label, v, min, max, step = 1, unit = '') => `<label>${esc(i18n(label))} <input type="range" data-v1b="${k}" min="${min}" max="${max}" step="${step}" value="${n2(v)}"${unit ? ` data-unit="${esc(unit)}"` : ''}></label>`;
        function fxHtml(o) {
            const f = o.fx || {}, sh = f.shadow || {}, gl = f.glow || {};
            return `<label>${esc(i18n('Mode de fusion'))}<select data-v1b="fx.blend">${BLENDS.map(([k, l]) => `<option value="${k}" ${(f.blend || 'normal') === k ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                <label class="ui-toggle"><input type="checkbox" data-v1b="fx.shadow.on" ${f.shadow && sh.on !== false ? 'checked' : ''}><i></i>${esc(i18n('Ombre portée'))}</label>
                ${f.shadow && sh.on !== false ? `<div class="vx-grid2">${rng('fx.shadow.dx', 'Décalage horizontal', num(sh.dx, 6), -60, 60, 0.5, 'px')}${rng('fx.shadow.dy', 'Décalage vertical', num(sh.dy, 6), -60, 60, 0.5, 'px')}</div>${rng('fx.shadow.blur', 'Flou', num(sh.blur, 6), 0, 80, 0.5, 'px')}<div class="vx-grid2"><label>${esc(i18n('Couleur'))}<input type="color" data-v1b="fx.shadow.c" value="${esc(sh.c || '#000000')}"></label>${rng('fx.shadow.op', 'Opacité', Math.round(num(sh.op, 0.45) * 100), 0, 100, 1, '%')}</div>` : ''}
                <label class="ui-toggle"><input type="checkbox" data-v1b="fx.glow.on" ${f.glow && gl.on !== false ? 'checked' : ''}><i></i>${esc(i18n('Lueur'))}</label>
                ${f.glow && gl.on !== false ? `<label>${esc(i18n('Sorte de lueur'))}<select data-v1b="fx.glow.inner"><option value="">${esc(i18n('Externe (autour)'))}</option><option value="1" ${gl.inner ? 'selected' : ''}>${esc(i18n('Interne (au bord, dedans)'))}</option></select></label>${rng('fx.glow.size', 'Taille', num(gl.size, 8), 0, 80, 0.5, 'px')}<div class="vx-grid2"><label>${esc(i18n('Couleur'))}<input type="color" data-v1b="fx.glow.c" value="${esc(gl.c || '#f4c430')}"></label>${rng('fx.glow.op', 'Opacité', Math.round(num(gl.op, 0.8) * 100), 0, 100, 1, '%')}</div>` : ''}
                <div data-v1b-fxpre></div>`;
        }
        function panelHtml(o, list, SEC) {
            const doc = D(), many = list.length > 1, out = [];
            const roundable = ['path', 'polygon', 'star', 'rect'].includes(o.type) && !o.map;
            if (roundable) { const b = I.box(o), mx = Math.max(10, Math.round(Math.min(b.w || 100, b.h || 100) / 2)), v = o.type === 'rect' ? num(o.r) : num(o.rc);
                out.push(SEC({title: i18n('◜ Coins arrondis'), key: 'vx-v1b-rc', open: v > 0, body: `${rng('rc', 'Rayon des coins (en direct)', v, 0, mx, 0.5, 'px')}<p class="muted vx-mhelp">${esc(i18n(o.type === 'path' ? 'Arrondit les angles vifs (entre deux segments droits).' : 'La forme reste modifiable : son rayon se règle quand tu veux.'))}</p>${o.type !== 'rect' && v > 0 ? `<button type="button" class="button small secondary" data-vx-cmd="v1b_roundbake">${esc(i18n('Figer en points'))}</button>` : ''}`})); }
            const sws = doc.swatches || [];
            out.push(SEC({title: i18n('🎨 Nuancier du dessin'), key: 'vx-v1b-sw', open: sws.length > 0, body: `${sws.length ? `<div class="vx-grid2"><label class="checkbox-line"><input type="radio" name="v1b-swt" value="fill" ${prefs().sbTarget === 'fill' ? 'checked' : ''} data-v1b-swt> ${esc(i18n('Remplissage'))}</label><label class="checkbox-line"><input type="radio" name="v1b-swt" value="stroke" ${prefs().sbTarget === 'stroke' ? 'checked' : ''} data-v1b-swt> ${esc(i18n('Contour'))}</label></div>
                <div class="v1b-chips">${sws.map(s => `<button type="button" class="v1b-chip${o.fillSw === s.id || o.strokeSw === s.id ? ' is-on' : ''}" data-v1b-swap="${esc(s.id)}" title="${esc(s.name)}${s.global ? ` (${esc(i18n('globale'))})` : ''}" style="background:${esc(s.c)}">${s.global ? '◆' : ''}</button>`).join('')}</div>` : `${window.LCNDA_APP.empty(i18n('Pas encore de couleurs nommées.'))}`}
                <div class="vx-row"><button type="button" class="button small secondary" data-v1b-swfrom>${esc(i18n('＋ Cette couleur'))}</button><button type="button" class="button small secondary" data-vx-cmd="v1b_swatches">${esc(i18n('Gérer…'))}</button></div>`}));
            if (!many && (o.type === 'text' || o.type === 'textpath')) { const ps = doc.pstyles || [], cs = doc.cstyles || [], mod = (o.pst || o.cst) && differs(doc, o);
                out.push(SEC({title: i18n('¶ Styles'), key: 'vx-v1b-st', open: true, body: `<label>${esc(i18n('Style de paragraphe'))}<select data-v1b="pst"><option value="">${esc(i18n('— aucun —'))}</option>${ps.map(s => `<option value="${esc(s.id)}" ${o.pst === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
                    <label>${esc(i18n('Style de caractère'))}<select data-v1b="cst"><option value="">${esc(i18n('— aucun —'))}</option>${cs.map(s => `<option value="${esc(s.id)}" ${o.cst === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
                    ${mod ? `<p class="muted vx-mhelp">${esc(i18n('Ce texte a été modifié depuis son style.'))}</p><div class="vx-row"><button type="button" class="button small secondary" data-v1b-streapply>${esc(i18n('↺ Remettre le style'))}</button><button type="button" class="button small secondary" data-v1b-stredef>${esc(i18n('Redéfinir le style d’après ce texte'))}</button></div>` : ''}
                    <div class="vx-row"><button type="button" class="button small secondary" data-v1b-stnew="p">${esc(i18n('＋ Paragraphe'))}</button><button type="button" class="button small secondary" data-v1b-stnew="c">${esc(i18n('＋ Caractère'))}</button><button type="button" class="button small secondary" data-vx-cmd="v1b_styles">${esc(i18n('Gérer…'))}</button></div>`})); }
            if (!many && o.type === 'group' && o.sym) { const s = (doc.symbols || []).find(x => x.id === o.sym);
                out.push(SEC({title: i18n('🔣 Symbole'), key: 'vx-v1b-sym', open: true, body: `<p>${esc(i18n('Instance de « {name} ».', {name: s?.name || '?'}))}</p><p class="muted vx-mhelp">${esc(i18n('Double-clic pour la modifier, puis « Redéfinir » : toutes les instances suivent.'))}</p>
                    <div class="vx-row"><button type="button" class="button small" data-v1b-symredef>${esc(i18n('Redéfinir le symbole avec cette instance'))}</button><button type="button" class="button small secondary" data-v1b-symreset>${esc(i18n('↺ Remettre comme le symbole'))}</button><button type="button" class="button small secondary" data-v1b-symbreak>${esc(i18n('Rompre le lien'))}</button></div>`})); }
            const g = api.scopeGroup(); if (g?.sym) out.unshift(`<p class="v1b-banner">${esc(i18n('Tu modifies une instance du symbole « {name} ».', {name: g.name || ''}))} <button type="button" class="button small" data-v1b-symredef-scope>${esc(i18n('Mettre à jour toutes les instances'))}</button></p>`);
            return out.join('');
        }
        function noSelHtml(SEC) { return SEC({title: i18n('🧽 Gomme vectorielle'), key: 'vx-v1b-er', open: api.tool() === 'v1b_eraser', body: rng('eraser', 'Taille de la gomme', prefs().eraser, 1, 200, 1, 'px')}); }
        const setPath = (o, path, v) => { const ks = path.split('.'); let t = o; for (let i = 0; i < ks.length - 1; i++) { if (!t[ks[i]] || typeof t[ks[i]] !== 'object') t[ks[i]] = {}; t = t[ks[i]]; } t[ks[ks.length - 1]] = v; };
        function setV(k, el, final) {
            if (k === 'eraser') { savePrefs({eraser: num(el.value, 16)}); return; }
            const l = api.selObjs().filter(o => !o.locked); if (!l.length) return;
            if (k === 'rc') { const v = Math.max(0, num(el.value)); l.forEach(o => { if (o.type === 'rect') o.r = v; else if (['path', 'polygon', 'star'].includes(o.type)) { if (v > 0) o.rc = v; else delete o.rc; } }); }
            else if (k === 'pst' || k === 'cst') { l.forEach(o => { if (!['text', 'textpath'].includes(o.type)) return; if (el.value) o[k] = el.value; else delete o[k]; applyTextStyle(D(), o); }); final = true; }
            else if (k.startsWith('fx.')) {
                const p = k.slice(3); let v = el.type === 'checkbox' ? el.checked : el.value;
                if (/\.op$/.test(p)) v = num(v) / 100; else if (/\.(dx|dy|blur|size)$/.test(p)) v = num(v); else if (p === 'glow.inner') v = !!v;
                l.forEach(o => { const f = o.fx ? clone(o.fx) : {}; if (p === 'shadow.on' && v && !f.shadow) f.shadow = {dx: 6, dy: 6, blur: 8, c: '#000000', op: 0.45}; else if (p === 'glow.on' && v && !f.glow) f.glow = {size: 10, c: '#f4c430', op: 0.8}; else if ((p === 'shadow.on' || p === 'glow.on') && !v) delete f[p.split('.')[0]]; else setPath(f, p, v);
                    const c = cleanFx(f); if (c) o.fx = c; else delete o.fx; });
                if (el.type === 'checkbox' || el.tagName === 'SELECT') final = true;
            }
            if (final) api.commit(i18n('Propriété changée')); else api.redraw();
        }
        const pane = dlg.querySelector('[data-vx-pane]');
        pane.addEventListener('input', e => { const k = e.target.dataset?.v1b; if (k) setV(k, e.target, false); });
        pane.addEventListener('change', e => { const k = e.target.dataset?.v1b; if (k) { setV(k, e.target, true); return; } if (e.target.matches('[data-v1b-swt]')) savePrefs({sbTarget: e.target.value}); });
        pane.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return; const o = api.selObjs()[0];
            if (b.dataset.v1bSwap) { applySwatch(b.dataset.v1bSwap, prefs().sbTarget); return; }
            if (b.matches('[data-v1b-swfrom]')) { const c = o ? (prefs().sbTarget === 'stroke' ? o.stroke : o.fill) : api.defaults().fill; const s = addSwatch(hexOk(c) ? c : '#7a2e2e'); if (s) api.commit(i18n('Couleur ajoutée au nuancier')); return; }
            if (b.dataset.v1bStnew && o) { const s = newStyle(b.dataset.v1bStnew, o); o[b.dataset.v1bStnew === 'p' ? 'pst' : 'cst'] = s.id; api.commit(i18n('Style « {name} » créé', {name: s.name})); return; }
            if (b.matches('[data-v1b-streapply]') && o) { applyTextStyle(D(), o); api.commit(i18n('Style remis')); return; }
            if (b.matches('[data-v1b-stredef]') && o) { const doc = D(); [['pstyles', o.pst, PKEYS], ['cstyles', o.cst, CKEYS]].forEach(([k, id, keys]) => { const s = (doc[k] || []).find(x => x.id === id); if (s) keys.forEach(kk => { if (s[kk] !== undefined || k === 'pstyles') { if (o[kk] !== undefined) s[kk] = o[kk]; } }); }); syncTextStyles(doc); api.commit(i18n('Style redéfini')); return; }
            if (b.matches('[data-v1b-symredef]') && o?.sym) { redefine(o); return; }
            if (b.matches('[data-v1b-symredef-scope]')) { const g = api.scopeGroup(); if (g?.sym) redefine(g); return; }
            if (b.matches('[data-v1b-symreset]') && o?.sym) { const s = (D().symbols || []).find(x => x.id === o.sym); if (s) { const bx = I.box(o); o.children = instance(s, bx.x, bx.y, bx.w || s.w, bx.h || s.h).children; api.commit(i18n('Instance remise comme le symbole')); } return; }
            if (b.matches('[data-v1b-symbreak]') && o?.sym) { delete o.sym; api.commit(i18n('Lien au symbole rompu')); }
        });
        function mountFxPresets() { const box = pane.querySelector('[data-v1b-fxpre]'); if (!box || box.firstChild || !ext.vectorPresets) return;
            box.appendChild(ext.vectorPresets({tool: 'vector-effets', label: 'ces effets', toolName: 'Dessin vectoriel', get: () => clone(api.selObjs()[0]?.fx || {}), set: v => { const c = cleanFx(v); api.selObjs().filter(o => !o.locked).forEach(o => { if (c) o.fx = clone(c); else delete o.fx; }); api.commit(i18n('Effets appliqués')); }})); }

        /** 📐 Améliorer dans l’atelier de mise en page : le dessin (ou la sélection) devient un cadre d’image d’une page, à sa taille */
        async function toLayout() {
            const K = ext.layoutKit, VI0 = VI(); if (!K?.openEditor || !VI0?.docSvg) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
            const d = api.doc(), only = api.selObjs().length ? api.selObjs() : null, svg = VI0.docSvg(d, only ? {only, pad: 2} : {});
            const vb = (svg.match(/viewBox="([-\d.\s]+)"/) || [])[1]?.trim().split(/\s+/).map(Number) || [0, 0, d.w, d.h], ar = vb[3] > 0 ? vb[2] / vb[3] : 1;
            const pw = 210, ph = 297, w = ar >= 210 / 277 ? 190 : 277 * ar, h = w / ar, src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
            const items = [K.shapeItem('frame', {x: Math.round((pw - w) / 2 * 10) / 10, y: 10, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10, src, srcName: i18n('Dessin vectoriel'), fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Dessin vectoriel')})];
            const df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
            const doc = {type: 'lcnda-mise-en-page', version: 1, title: i18n('Dessin vectoriel'), page: {w: pw, h: ph, facing: false, margin: {t: 10, b: 10, i: 10, o: 10}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
                swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
                masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
            await K.openEditor({id: 0, name: i18n('Dessin vectoriel'), doc});
        }
        const cmds = {v1b_offset: offsetDialog, v1b_roundbake: roundBake, v1b_divide: doDivide, v1b_compound: compound, v1b_release: release, v1b_builderon: () => api.setTool('v1b_builder'),
            v1b_tosymbol: toSymbol, v1b_symbols: symbolsDialog, v1b_swatches: swatchDialog, v1b_replace: replaceDialog, v1b_styles: stylesDialog,
            v1b_fx: () => { if (!api.selObjs().length) return toast(i18n('Choisis d’abord un objet.'), 'error'); api.showProps('vx-fx'); }, v1b_tolayout: toLayout};
        return {cmds, owns, down, move, up, onTool, fxHtml, panelHtml, noSelHtml, mountFxPresets, sync, clearOv};
    }

    API.TOOLS = TOOLS; API.MENU = MENU; API.attach = attach; API.divide = divide; API.cutShape = cutShape;
    if (!document.getElementById('vx-v1b-css')) { const st = document.createElement('style'); st.id = 'vx-v1b-css';
        st.textContent = '.v1b-list{display:grid;gap:6px;margin:8px 0}.v1b-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.v1b-row input:not([type=checkbox]):not([type=color]){flex:1 1 120px;min-width:0}.v1b-thumb{display:inline-flex;width:56px;height:44px;border:1px solid var(--line,#111);background:#fff;align-items:center;justify-content:center;flex:none}.v1b-thumb svg{max-width:100%;max-height:100%}'
            + '.v1b-chips{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0}.v1b-chip{width:26px;height:26px;border:1px solid #111;border-radius:0;color:#fff;text-shadow:0 0 2px #000;font-size:11px;padding:0;cursor:pointer}.v1b-chip.is-on{outline:2px solid #1473e6;outline-offset:1px}'
            + '.v1b-st{display:flex;flex-wrap:wrap;gap:4px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line,#ccc)}.v1b-st input[type=number]{width:72px}.v1b-st input[data-v1b-stf=name],.v1b-st input[data-v1b-stf=font]{flex:1 1 110px;min-width:0}.v1b-banner{background:#fff4d6;border:1px solid #111;padding:8px 12px;margin:0 0 8px;color:#111}';
        document.head.appendChild(st); }
})(typeof window !== 'undefined' ? window : globalThis);
