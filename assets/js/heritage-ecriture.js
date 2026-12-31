/* LCNDA — ✍️ La police d'écriture d'un ancêtre (Listes → 🛠️ Outils de modification → « ✍️ Mes écritures »).
 * On ouvre une image de ses actes ou de ses lettres (Médias), on tape une lettre puis on l'encadre sur l'image : l'encre est
 * séparée du papier et vectorisée (les mêmes outils que « 🔤 Signatures et sceaux » : ext.sealInternals.flatten / inkMask / otsu,
 * puis ext.vectorInternals.traceMask). Une ou plusieurs variantes par lettre. « 🔤 Installer la police » fabrique une vraie police
 * TrueType (.ttf, contours en lignes droites) rangée par le serveur dans « Mes polices importées » (lib/polices_fichier.php) : elle
 * apparaît dans le sélecteur de police commun de toute l'app (titres, faire-part, mise en page, collage…). La 1re variante d'une
 * lettre va dans la police ; les autres ont des codes privés (U+E000…) et servent au rendu « 🏷 Un titre » qui les alterne.
 * Projets : lib/outils_docs.php (kind « ecriture »). L'image de l'acte n'est jamais modifiée.
 *   ext.openHandwriting({id?, media?, onClose?}) ; ext.handFont = {buildTtf, bandOf, loopsToContours, drawText, glyphList}
 * Sans écran (Node, essais) : module.exports = {buildTtf, bandOf, loopsToContours}.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;

    /* ═════════ La police TrueType (contours en lignes droites, points « sur la courbe ») ═════════ */
    class W {
        constructor() { this.b = []; }
        u8(v) { this.b.push(v & 255); return this; }
        u16(v) { v &= 0xFFFF; this.b.push(v >> 8, v & 255); return this; }
        i16(v) { return this.u16(v < 0 ? v + 0x10000 : v); }
        u32(v) { v >>>= 0; this.b.push(v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; }
        bytes(a) { for (const x of a) this.b.push(x & 255); return this; }
        pad4() { while (this.b.length % 4) this.b.push(0); return this; }
        get length() { return this.b.length; }
    }
    const utf16be = s => { const o = []; for (const ch of String(s)) { const c = ch.codePointAt(0); if (c > 0xFFFF) { const v = c - 0x10000; o.push(((0xD800 + (v >> 10)) >> 8) & 255, (0xD800 + (v >> 10)) & 255, ((0xDC00 + (v & 1023)) >> 8) & 255, (0xDC00 + (v & 1023)) & 255); } else o.push(c >> 8, c & 255); } return o; };
    const sum32 = a => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + (((a[i] << 24) | ((a[i + 1] || 0) << 16) | ((a[i + 2] || 0) << 8) | (a[i + 3] || 0)) >>> 0)) >>> 0; return s; };
    /** un contour propre : entiers, sans points répétés, au moins 3 points */
    const cleanContour = c => { const o = []; for (const p of c || []) { const x = Math.round(p[0]), y = Math.round(p[1]); if (!Number.isFinite(x) || !Number.isFinite(y)) continue; const l = o[o.length - 1]; if (!l || l[0] !== x || l[1] !== y) o.push([Math.max(-4000, Math.min(4000, x)), Math.max(-4000, Math.min(4000, y))]); } while (o.length > 1 && o[0][0] === o[o.length - 1][0] && o[0][1] === o[o.length - 1][1]) o.pop(); return o.length >= 3 ? o : null; };
    /**
     * buildTtf({family, glyphs: [{cp, adv, contours: [[[x, y]…]]}], ascent, descent}) → Uint8Array (.ttf)
     * Unités : 1000 par cadratin, y vers le haut, ligne de base à 0. Les contours extérieurs tournent dans le sens des aiguilles d'une montre.
     */
    function buildTtf({family = 'Écriture', glyphs = [], ascent = 800, descent = 250, xHeight = 470, capHeight = 700} = {}) {
        const fam = String(family).replace(/[\u0000-\u001f"<>\\;{}]/g, ' ').trim().slice(0, 80) || 'Ecriture';
        const ps = ('LCNDA-' + fam.normalize('NFD').replace(/[^A-Za-z0-9]/g, '')).slice(0, 60) || 'LCNDA-Ecriture';
        const seen = new Set([32]), list = [
            {cp: null, adv: 500, contours: [[[50, 0], [50, 700], [450, 700], [450, 0]], [[100, 50], [400, 50], [400, 650], [100, 650]]]},
            {cp: 32, adv: 300, contours: []},
        ];
        glyphs.filter(g => Number.isInteger(g.cp) && g.cp > 32 && g.cp <= 0xFFFF && !seen.has(g.cp) && seen.add(g.cp)).sort((a, b) => a.cp - b.cp).forEach(g => list.push(g));
        const G = list.map(g => { const cs = (g.contours || []).map(cleanContour).filter(Boolean); const pts = cs.flat(); const bb = pts.length ? [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))] : [0, 0, 0, 0]; return {cp: g.cp, adv: Math.max(0, Math.min(4000, Math.round(Number(g.adv) || 0))), cs, n: pts.length, bb}; });
        // glyf + loca
        const glyf = new W(), loca = [];
        G.forEach(g => {
            loca.push(glyf.length); if (!g.cs.length) return;
            glyf.i16(g.cs.length).i16(g.bb[0]).i16(g.bb[1]).i16(g.bb[2]).i16(g.bb[3]);
            let end = -1; g.cs.forEach(c => { end += c.length; glyf.u16(end); });
            glyf.u16(0); // pas d'instructions
            for (let i = 0; i < g.n; i++) glyf.u8(1); // tous sur la courbe, coordonnées sur 2 octets
            let px = 0; g.cs.flat().forEach(p => { glyf.i16(p[0] - px); px = p[0]; });
            let py = 0; g.cs.flat().forEach(p => { glyf.i16(p[1] - py); py = p[1]; });
            glyf.pad4();
        });
        loca.push(glyf.length);
        const nG = G.length, inked = G.filter(g => g.cs.length), bbAll = inked.length ? [Math.min(...inked.map(g => g.bb[0])), Math.min(...inked.map(g => g.bb[1])), Math.max(...inked.map(g => g.bb[2])), Math.max(...inked.map(g => g.bb[3]))] : [0, 0, 0, 0];
        const advMax = Math.max(...G.map(g => g.adv)), lsbs = inked.map(g => g.bb[0]), rsbs = inked.map(g => g.adv - g.bb[2]), ext = inked.map(g => g.bb[2]);
        const now = Math.floor(Date.now() / 1000) + 2082844800;
        const head = new W().u32(0x00010000).u32(0x00010000).u32(0).u32(0x5F0F3CF5).u16(0x000B).u16(1000).u32(Math.floor(now / 2 ** 32)).u32(now >>> 0).u32(Math.floor(now / 2 ** 32)).u32(now >>> 0)
            .i16(bbAll[0]).i16(bbAll[1]).i16(bbAll[2]).i16(bbAll[3]).u16(0).u16(8).i16(2).i16(1).i16(0);
        const hhea = new W().u32(0x00010000).i16(ascent).i16(-descent).i16(0).u16(advMax).i16(lsbs.length ? Math.min(...lsbs) : 0).i16(rsbs.length ? Math.min(...rsbs) : 0).i16(ext.length ? Math.max(...ext) : 0)
            .i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(nG);
        const maxp = new W().u32(0x00010000).u16(nG).u16(Math.max(0, ...G.map(g => g.n))).u16(Math.max(0, ...G.map(g => g.cs.length))).u16(0).u16(0).u16(2).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0);
        const hmtx = new W(); G.forEach(g => hmtx.u16(g.adv).i16(g.cs.length ? g.bb[0] : 0));
        // cmap : format 4, une plage par caractère
        const map = G.map((g, i) => [g.cp, i]).filter(x => x[0] != null).sort((a, b) => a[0] - b[0]);
        const segs = [...map.map(([cp, gid]) => [cp, cp, (gid - cp) & 0xFFFF]), [0xFFFF, 0xFFFF, 1]], sc = segs.length, sr = 2 * 2 ** Math.floor(Math.log2(sc));
        const sub = new W().u16(4).u16(16 + 8 * sc).u16(0).u16(sc * 2).u16(sr).u16(Math.log2(sr / 2)).u16(sc * 2 - sr);
        segs.forEach(s => sub.u16(s[1])); sub.u16(0); segs.forEach(s => sub.u16(s[0])); segs.forEach(s => sub.u16(s[2])); segs.forEach(() => sub.u16(0));
        const cmap = new W().u16(0).u16(2).u16(0).u16(3).u32(20).u16(3).u16(1).u32(20).bytes(sub.b);
        const cps = map.map(x => x[0]).filter(c => c >= 32), avg = Math.round(G.filter(g => g.adv).reduce((a, g) => a + g.adv, 0) / Math.max(1, G.filter(g => g.adv).length));
        const os2 = new W().u16(4).i16(avg).u16(400).u16(5).u16(0).i16(650).i16(600).i16(0).i16(75).i16(650).i16(600).i16(0).i16(350).i16(50).i16(250).i16(0)
            .bytes([2, 0, 0, 0, 0, 0, 0, 0, 0, 0]).u32(0x00000003).u32(cps.some(c => c >= 0xE000) ? 0x10000000 : 0).u32(0).u32(0).bytes([76, 67, 78, 68])
            .u16(0x0040).u16(cps.length ? Math.min(...cps) : 32).u16(cps.length ? Math.max(...cps) : 32).i16(ascent).i16(-descent).i16(0).u16(Math.max(ascent, bbAll[3])).u16(Math.max(descent, -bbAll[1])).u32(1).u32(0)
            .i16(xHeight).i16(capHeight).u16(0).u16(32).u16(0);
        const names = [[1, fam], [2, 'Regular'], [3, 'LCNDA: ' + fam], [4, fam], [5, 'Version 1.0'], [6, ps]];
        const nameStr = names.map(([, s]) => utf16be(s)), name = new W().u16(0).u16(names.length).u16(6 + 12 * names.length); let off = 0;
        names.forEach(([id], i) => { name.u16(3).u16(1).u16(0x409).u16(id).u16(nameStr[i].length).u16(off); off += nameStr[i].length; });
        nameStr.forEach(s => name.bytes(s));
        const post = new W().u32(0x00030000).u32(0).i16(-75).i16(50).u32(0).u32(0).u32(0).u32(0).u32(0);
        const locaW = new W(); loca.forEach(o => locaW.u32(o));
        const tables = [['OS/2', os2], ['cmap', cmap], ['glyf', glyf], ['head', head], ['hhea', hhea], ['hmtx', hmtx], ['loca', locaW], ['maxp', maxp], ['name', name], ['post', post]];
        const nT = tables.length, srT = 16 * 2 ** Math.floor(Math.log2(nT));
        const out = new W().u32(0x00010000).u16(nT).u16(srT).u16(Math.log2(srT / 16)).u16(nT * 16 - srT);
        let at = 12 + 16 * nT; const dir = [];
        tables.forEach(([tag, t]) => { const data = t.b.slice(), len = data.length; while (data.length % 4) data.push(0); dir.push({tag, data, len, at, sum: sum32(data)}); at += data.length; });
        dir.forEach(d => { out.bytes([...d.tag].map(c => c.charCodeAt(0))).u32(d.sum).u32(d.at).u32(d.len); });
        dir.forEach(d => out.bytes(d.data));
        const bytes = Uint8Array.from(out.b), headAt = dir.find(d => d.tag === 'head').at, adj = (0xB1B0AFBA - sum32(out.b)) >>> 0;
        bytes[headAt + 8] = adj >>> 24; bytes[headAt + 9] = (adj >>> 16) & 255; bytes[headAt + 10] = (adj >>> 8) & 255; bytes[headAt + 11] = adj & 255;
        return bytes;
    }

    /** la hauteur d'une lettre dans la police [bas, haut] (unités, ligne de base 0) : petite, montante, descendante, capitale… */
    function bandOf(ch) {
        const c = String(ch || ''), base = c.normalize('NFD').replace(/[̀-ͯ]/g, '');
        if (/^[.]$/.test(c)) return [0, 110];
        if (/^[,]$/.test(c)) return [-150, 110];
        if (/^[;]$/.test(c)) return [-150, 470];
        if (/^[:]$/.test(c)) return [0, 470];
        if (/^['’`"]$/.test(c)) return [480, 720];
        if (/^[-–—~]$/.test(c)) return [220, 310];
        if (c === 'ç') return [-180, 470];
        if (c !== base && /^[a-z]$/.test(base)) return /[gpqy]/.test(base) ? [-240, 690] : [0, 700]; // une lettre accentuée : l'accent au-dessus
        if (/^[acemnorsuvwxz]$/.test(c)) return [0, 470];
        if (/^[bdfhklt]$/.test(c)) return [0, 730];
        if (/^[gpqy]$/.test(c)) return [-240, 470];
        if (c === 'j') return [-240, 690];
        if (c === 'i') return [0, 690];
        return [0, 700]; // capitales, chiffres, ! ? & …
    }
    /** les boucles du traceur (pixels, y vers le bas, poignées de Bézier) → des contours de police (unités, y vers le haut, sens horaire) */
    function loopsToContours(loops, box, band, {size = 100, dy = 0, side = 50} = {}) {
        const [lo, hi] = band, z = (Number(size) || 100) / 100, k = (hi - lo) / Math.max(1, box.h) * z, top = (hi + lo) / 2 + (hi - lo) * z / 2 + (Number(dy) || 0);
        const map = (x, y) => [(x - box.x) * k + side, top - (y - box.y) * k];
        const cubic = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
        const contours = [];
        for (const l of loops || []) {
            const pts = l.pts || [], poly = [];
            for (let i = 0; i < pts.length; i++) {
                const p = pts[i], q = pts[(i + 1) % pts.length]; poly.push([p.x, p.y]);
                if (p.o || q.i) { const c1 = p.o || [p.x, p.y], c2 = q.i || [q.x, q.y]; for (const t of [0.25, 0.5, 0.75]) poly.push([cubic(p.x, c1[0], c2[0], q.x, t), cubic(p.y, c1[1], c2[1], q.y, t)]); }
            }
            if (poly.length >= 3) contours.push(poly.map(([x, y]) => map(x, y)).map(([x, y]) => [Math.round(x), Math.round(y)])); // le traceur tourne dans le sens horaire à l'écran : il le reste, y vers le haut (contour extérieur horaire, trous dans l'autre sens)
        }
        return {contours, adv: Math.round(box.w * k + 2 * side)};
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = {buildTtf, bandOf, loopsToContours};
    if (!root.document) return;

    /* ═════════ L'outil ═════════ */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP;
    const UI = () => root.LCNDA_UI;
    const F = () => root.LCNDA_FONTS;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const toast = (...a) => A().toast(...a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const mediaUrl = f => `media/${encodeURIComponent(f)}`;
    const PREF = 'genealogie-ecriture'; // l'essai tapé, la taille et la couleur du titre
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPrefs = p => { try { localStorage.setItem(PREF, JSON.stringify({...prefs(), ...p})); } catch (_) {} };
    const loadImg = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(T('Image illisible.'))); i.src = src; });
    let seq = 0; const uid = () => 'v' + Date.now().toString(36) + (++seq).toString(36);

    /** encadrer une lettre : l'encre (seuil d'Otsu, sinon le seuil donné) → des contours de police */
    async function cutGlyph(img, crop, ch, {thr = 0, size = 100, dy = 0} = {}) {
        const S = ext.sealInternals, V = ext.vectorInternals; if (!S?.flatten || !V?.traceMask) throw new Error(T('Le dessin vectoriel n’est pas chargé.'));
        const f = S.flatten(img, crop), t = thr || clamp(S.otsu(f.gray) + 8, 40, 230), m = S.inkMask(f, {thr: t, speck: 10});
        let x0 = f.W, y0 = f.H, x1 = -1, y1 = -1; for (let y = 0; y < f.H; y++) for (let x = 0; x < f.W; x++) if (m[y * f.W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) throw new Error(T('Aucune encre trouvée dans ce cadre : agrandis-le ou change le seuil.'));
        let eps = 1.2, loops = V.traceMask(m, f.W, f.H, {eps, smooth: true});
        while (loops.reduce((a, l) => a + l.pts.length, 0) > 700 && eps < 6) { eps *= 1.6; loops = V.traceMask(m, f.W, f.H, {eps, smooth: true}); }
        const r = loopsToContours(loops, {x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1}, bandOf(ch), {size, dy});
        if (!r.contours.length) throw new Error(T('Aucune encre trouvée dans ce cadre : agrandis-le ou change le seuil.'));
        return {thr: t, ...r};
    }
    /** les glyphes de la police : la 1re variante de chaque lettre à son code, les autres en codes privés U+E000… (toujours dans le même ordre) */
    function glyphList(D) {
        const out = [], extra = []; let pua = 0xE000;
        Object.keys(D.glyphs || {}).sort().forEach(ch => { const vs = D.glyphs[ch] || []; const cp = ch.codePointAt(0); vs.forEach((v, i) => { if (!v?.contours?.length) return; if (i === 0 && cp <= 0xFFFF) out.push({cp, adv: v.adv, contours: v.contours}); else extra.push({cp: pua++, adv: v.adv, contours: v.contours}); }); });
        return [...out, ...extra];
    }
    /** écrire un texte avec les lettres découpées (les variantes alternent) ; rend la largeur */
    function drawText(g, text, x, y, size, color, D, {alternate = true, measure = false} = {}) {
        const k = size / 1000, cnt = {}; let cx = x;
        g.save(); g.fillStyle = color;
        for (const ch of String(text)) {
            if (ch === ' ') { cx += 300 * k; continue; }
            const vs = D.glyphs?.[ch] || D.glyphs?.[ch.toLowerCase()] || D.glyphs?.[ch.toUpperCase()] || null;
            if (!vs?.length) { g.font = `${size * 0.8}px Georgia, serif`; const w = g.measureText(ch).width; if (!measure) { g.globalAlpha = 0.35; g.fillText(ch, cx, y); g.globalAlpha = 1; } cx += w; continue; }
            const n = cnt[ch] = (cnt[ch] || 0) + 1, v = vs[alternate ? (n - 1) % vs.length : 0];
            if (!measure) { const p = new Path2D(); v.contours.forEach(c => { c.forEach(([px, py], i) => (i ? p.lineTo(cx + px * k, y - py * k) : p.moveTo(cx + px * k, y - py * k))); p.closePath(); }); g.fill(p, 'nonzero'); }
            cx += v.adv * k;
        }
        g.restore(); return cx - x;
    }
    /** un petit dessin d'une variante (pour la liste des lettres) */
    function glyphThumb(v, s = 56) { const c = document.createElement('canvas'); c.width = s; c.height = s; const g = c.getContext('2d'); const k = s / 1300; g.fillStyle = '#1b1a2e'; const p = new Path2D(); const ox = (s - v.adv * k) / 2; v.contours.forEach(cn => { cn.forEach(([x, y], i) => (i ? p.lineTo(ox + x * k, s * 0.75 - y * k) : p.moveTo(ox + x * k, s * 0.75 - y * k))); p.closePath(); }); g.fill(p, 'nonzero'); return c.toDataURL('image/png'); }
    const safeFile = n => (String(n).normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'ecriture').slice(0, 50);

    /** 🔤 installer (ou réinstaller) la police dans « Mes polices importées » : le sélecteur commun de toute l'app la propose ensuite */
    async function installFont(D, name) {
        const FF = F(); if (!FF?.importFile) throw new Error(T('Le sélecteur de polices n’est pas chargé.'));
        const gl = glyphList(D); if (!gl.length) throw new Error(T('Découpe d’abord quelques lettres.'));
        const fam = String(name || T('Écriture')).trim().slice(0, 80), bytes = buildTtf({family: fam, glyphs: gl});
        if (D.fontId) { try { await FF.deleteFile(D.fontId); } catch (_) {} }
        const f = await FF.importFile(new File([bytes], safeFile(fam) + '.ttf', {type: 'font/ttf'}), fam);
        D.fontId = f.id; D.fontName = f.name;
        try { await document.fonts.load(`40px "${f.name}"`); } catch (_) {}
        return f;
    }

    const ensureCss = () => { if (document.getElementById('h-ecr-css')) return; const st = document.createElement('style'); st.id = 'h-ecr-css'; st.textContent = `
.h-ecr-dlg{width:min(1240px,96vw);max-width:96vw;padding:0}
.h-ecr-dlg.is-full{width:100vw;max-width:100vw;height:100vh;max-height:100vh}
.h-ecr-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px;border-bottom:2px solid var(--ink,#111)}
.h-ecr-top .ui-topbar-name{flex:1 1 160px;min-width:0;font-weight:700}
.h-ecr-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.h-ecr-body{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:12px;padding:12px}
.h-ecr-src{display:flex;flex-direction:column;gap:8px;min-width:0}
.h-ecr-srcbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.h-ecr-zoom{display:inline-flex;align-items:center;gap:6px}
.h-ecr-srcbar .h-ecr-thumb{width:46px;height:46px;object-fit:cover;border:1px solid var(--line,#999);cursor:pointer;background:#fff}
.h-ecr-srcbar .h-ecr-thumb.is-active{border:2px solid var(--ink,#111);box-shadow:2px 2px 0 var(--blue,#2f6fed)}
.h-ecr-view{position:relative;overflow:auto;scrollbar-gutter:stable;max-height:62vh;border:1px solid var(--line,#999);background:var(--paper,#f4f1ea);min-height:160px}
.h-ecr-view .h-ecr-in{position:relative;display:inline-block;transform-origin:0 0;cursor:crosshair;touch-action:none}
.h-ecr-view img{display:block;max-width:none;user-select:none;-webkit-user-drag:none}
.h-ecr-box{position:absolute;border:2px solid #2f6fed;background:rgba(47,111,237,.12);pointer-events:none}
.h-ecr-box span{position:absolute;left:-2px;top:-20px;background:#2f6fed;color:#fff;font:700 12px/18px system-ui,sans-serif;padding:0 4px}
.h-ecr-box.is-new{border-style:dashed}
.h-ecr-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.h-ecr-boxp{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:12px;display:flex;flex-direction:column;gap:8px;box-shadow:3px 3px 0 var(--blue,#2f6fed)}
:root[data-theme="dark"] .h-ecr-boxp{background:#242424;color:#e8e8e8}:root[data-theme="dark"] .h-ecr-view{background:#1a1a1a}
.h-ecr-boxp h4{margin:0;font-size:14px}
.h-ecr-boxp label{display:flex;flex-direction:column;gap:4px;font-size:13px}
.h-ecr-row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
.h-ecr-row>label{flex:1 1 100px;min-width:0}
.h-ecr-boxp input[type=text],.h-ecr-boxp select{width:100%;min-width:0;box-sizing:border-box}
.h-ecr-char{font-size:28px;text-align:center;max-width:80px}
.h-ecr-letters{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:4px}
.h-ecr-letters button{display:flex;flex-direction:column;align-items:center;padding:2px;border:1px solid var(--line,#999);background:#fff;color:#111;cursor:pointer;min-width:0;font-size:11px}
.h-ecr-letters button.is-active{border:2px solid var(--ink,#111);box-shadow:2px 2px 0 var(--blue,#2f6fed)}
.h-ecr-letters img{width:44px;height:44px}
.h-ecr-vars{display:flex;flex-wrap:wrap;gap:6px}
.h-ecr-var{display:flex;flex-direction:column;align-items:center;gap:2px;border:1px solid var(--line,#999);background:#fff;color:#111;padding:2px}
.h-ecr-var.is-active{border:2px solid var(--ink,#111)}
.h-ecr-prev{width:100%;height:auto;border:1px solid var(--line,#999);background:#fff}
.h-ecr-installed{font-size:30px;line-height:1.3;overflow-wrap:anywhere;color:var(--ink,#111)}
@media (max-width:820px){.h-ecr-body{grid-template-columns:minmax(0,1fr)}.h-ecr-view{max-height:46vh}}
`; document.head.appendChild(st); };

    async function openHandwriting(opts = {}) {
        const lu = A().versionLue(); // 🔁 la même écriture dans deux fenêtres
        ensureCss();
        let D = {v: 1, sources: [], glyphs: {}, fontId: '', fontName: '', sample: prefs().sample || ''}, id = 0, name = T('Écriture'), dirty = false;
        if (opts.id) { try { const r = (await api('tool_doc', {id: opts.id})).doc; D = {...D, ...(r.data || {})}; id = r.id; name = r.name; lu.rev = r.rev || ''; } catch (e) { return toast(e.message, 'error'); } }
        if (opts.media?.filename && !D.sources.some(s => s.filename === opts.media.filename)) D.sources.push({mediaId: Number(opts.media.id) || 0, filename: opts.media.filename, title: opts.media.title || ''});
        let cur = D.sources.length ? D.sources.length - 1 : -1, img = null, zoom = 1, selCh = '', selVar = 0;
        document.querySelector('dialog.h-ecr-dlg')?.close();
        const dlg = document.createElement('dialog'); dlg.className = 'modal h-ecr-dlg'; dlg.dataset.noFoot = '1';
        dlg.innerHTML = `<div class="h-ecr-top"><span class="ui-topbar-icon" aria-hidden="true">✍️</span><input class="ui-topbar-name" data-ecr-name maxlength="80" aria-label="${esc(T('Nom de l’écriture (le nom de la police)'))}">
            <div class="h-ecr-bar" data-tbg="ecr-tools" data-tbg-label="${esc(T('Barre de l’écriture'))}">
                <button type="button" class="button small" data-ecr-cmd="save">💾 ${esc(T('Enregistrer'))}</button>
                <button type="button" class="button small secondary" data-ecr-cmd="install" title="${esc(T('Fabrique la police et la range dans « Mes polices importées » : elle apparaît dans le choix des polices de toute l’app'))}">🔤 ${esc(T('Installer la police'))}</button>
                <button type="button" class="button small secondary" data-ecr-cmd="title">🏷 ${esc(T('Un titre avec cette écriture'))}</button>
                <button type="button" class="button small secondary" data-ecr-cmd="ttf">⤓ ${esc(T('Fichier .ttf'))}</button>
                ${ext.tbButton ? ext.tbButton('ecriture') : ''}</div>
            <span class="spacer"></span>${ext.fullButton ? ext.fullButton('ecriture') : ''}<button type="button" class="icon-button" data-ecr-cmd="close" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
            <div class="h-ecr-body"><div class="h-ecr-src">
                <div class="h-ecr-srcbar"><button type="button" class="button small secondary" data-ecr-cmd="addsrc">🖼 ${esc(T('Une image d’acte ou de lettre…'))}</button><span data-ecr-thumbs></span>
                    <label class="h-ecr-zoom">${esc(T('Zoom'))} <select data-ecr-zoom><option value="0">${esc(T('Ajuster'))}</option><option value="1">100 %</option><option value="2">200 %</option><option value="3">300 %</option></select></label></div>
                <p class="muted small">${esc(T('Tape une lettre à droite, puis encadre-la sur l’image (cliquer-glisser). Encadre-la plusieurs fois, ailleurs, pour en garder des variantes.'))}</p>
                <div class="h-ecr-view" data-ecr-view></div></div>
            <div class="h-ecr-side">
                <div class="h-ecr-boxp"><h4>${esc(T('Lettre à découper'))}</h4><div class="h-ecr-row"><label>${esc(T('Lettre', {ctx: 'alphabet'}))}<input type="text" class="h-ecr-char" data-ecr-char maxlength="2" autocomplete="off" spellcheck="false"></label>
                    <label>${esc(T('Seuil de l’encre (0 : tout seul)'))}<input type="range" data-ecr-thr min="0" max="230" step="1" value="0"></label></div></div>
                <div class="h-ecr-boxp"><h4>${esc(T('Les lettres', {ctx: 'alphabet'}))} <span class="muted" data-ecr-count></span></h4><div class="h-ecr-letters" data-ecr-letters></div><p class="muted small" data-ecr-missing></p>
                    <div data-ecr-varbox hidden><div class="h-ecr-vars" data-ecr-vars></div>
                    <div class="h-ecr-row"><label>${esc(T('Taille'))}<input type="range" data-ecr-size min="50" max="160" step="1"></label><label>${esc(T('Monter / descendre'))}<input type="range" data-ecr-dy min="-300" max="300" step="5"></label></div>
                    <div class="h-ecr-row"><button type="button" class="button small secondary" data-ecr-cmd="first" title="${esc(T('Cette variante va dans la police'))}">★ ${esc(T('Variante principale'))}</button><button type="button" class="button small secondary danger" data-ecr-cmd="delvar">🗑 ${esc(T('Supprimer la variante'))}</button></div></div></div>
                <div class="h-ecr-boxp"><h4>${esc(T('Essai', {ctx: 'try-it'}))}</h4><input type="text" data-ecr-sample maxlength="80"><canvas class="h-ecr-prev" data-ecr-prev width="640" height="120"></canvas>
                    <p class="muted small" data-ecr-fontinfo></p><div class="h-ecr-installed" data-ecr-installed></div></div>
            </div></div>`;
        document.body.appendChild(dlg); ext.fullInit?.(dlg, 'ecriture', false);
        const $ = s => dlg.querySelector(s), view = $('[data-ecr-view]');
        $('[data-ecr-name]').value = name; $('[data-ecr-sample]').value = D.sample || T('Le petit cahier de famille');
        const curSrc = () => D.sources[cur] || null;
        const drawThumbs = () => { $('[data-ecr-thumbs]').innerHTML = D.sources.map((s, i) => `<img class="h-ecr-thumb${i === cur ? ' is-active' : ''}" data-ecr-src="${i}" src="${esc(mediaUrl(s.filename))}" alt="${esc(s.title || '')}" title="${esc(s.title || '')}">`).join(''); };
        const drawBoxes = () => {
            const inn = view.querySelector('.h-ecr-in'); if (!inn || !img) return; inn.querySelectorAll('.h-ecr-box:not(.is-new)').forEach(b => b.remove());
            const s = curSrc(), k = inn.offsetWidth / img.naturalWidth;
            Object.entries(D.glyphs).forEach(([ch, vs]) => vs.forEach(v => { if (v.filename !== s?.filename || !v.crop) return; const b = document.createElement('div'); b.className = 'h-ecr-box'; Object.assign(b.style, {left: v.crop.x * k + 'px', top: v.crop.y * k + 'px', width: v.crop.w * k + 'px', height: v.crop.h * k + 'px'}); b.innerHTML = `<span>${esc(ch)}</span>`; inn.appendChild(b); }));
        };
        const sizeImg = () => { if (!img) return; const z = Number($('[data-ecr-zoom]').value) || 0, im = view.querySelector('img'); zoom = z || Math.min(1, (view.clientWidth - 4) / img.naturalWidth) || 1; im.style.width = Math.round(img.naturalWidth * zoom) + 'px'; drawBoxes(); };
        const showSrc = async () => {
            drawThumbs(); const s = curSrc();
            if (!s) { view.innerHTML = `<div class="ui-empty" style="padding:24px">${esc(T('Commence par une image de ses actes ou de ses lettres : « 🖼 Une image d’acte ou de lettre… ».'))}</div>`; img = null; return; }
            view.innerHTML = `<div class="h-ecr-in"><img alt="${esc(s.title || '')}" draggable="false"></div>`;
            try { img = await loadImg(mediaUrl(s.filename)); view.querySelector('img').src = img.src; sizeImg(); } catch (e) { toast(e.message, 'error'); }
        };
        const drawLetters = () => {
            const chars = Object.keys(D.glyphs).filter(c => D.glyphs[c]?.length).sort((a, b) => a.localeCompare(b, 'fr'));
            $('[data-ecr-count]').textContent = chars.length ? `(${chars.length})` : '';
            $('[data-ecr-letters]').innerHTML = chars.length ? chars.map(c => `<button type="button" data-ecr-letter="${esc(c)}" class="${c === selCh ? 'is-active' : ''}" title="${esc(T('{n} variante(s)', {n: D.glyphs[c].length}))}"><img src="${glyphThumb(D.glyphs[c][0])}" alt="${esc(c)}">${esc(c)}${D.glyphs[c].length > 1 ? ` ×${D.glyphs[c].length}` : ''}</button>`).join('') : `<p class="muted small">${esc(T('Aucune lettre pour l’instant.'))}</p>`;
            const miss = [...'abcdefghijklmnopqrstuvwxyz'].filter(c => !D.glyphs[c]?.length);
            $('[data-ecr-missing]').textContent = miss.length && chars.length ? T('Il manque : {list}', {list: miss.join(' ')}) : '';
            const vs = D.glyphs[selCh] || []; $('[data-ecr-varbox]').hidden = !vs.length;
            $('[data-ecr-vars]').innerHTML = vs.map((v, i) => `<button type="button" class="h-ecr-var${i === selVar ? ' is-active' : ''}" data-ecr-var="${i}" title="${esc(i ? T('Variante {n}', {n: i + 1}) : T('Variante principale (dans la police)'))}"><img src="${glyphThumb(v, 48)}" alt="">${i ? i + 1 : '★'}</button>`).join('');
            const v = vs[selVar]; if (v) { $('[data-ecr-size]').value = v.size || 100; $('[data-ecr-dy]').value = v.dy || 0; }
        };
        const drawPreview = () => {
            const c = $('[data-ecr-prev]'), g = c.getContext('2d'), text = $('[data-ecr-sample]').value || '';
            const w = Math.max(200, drawText(g, text, 0, 0, 70, '#000', D, {measure: true}) + 40); c.width = Math.min(2000, Math.ceil(w)); c.height = 120;
            g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); drawText(g, text, 20, 82, 70, '#1b1a2e', D);
            $('[data-ecr-fontinfo]').textContent = D.fontName ? T('Police installée : « {name} » (dans le choix des polices de toute l’app, « Mes polices importées »).', {name: D.fontName}) : T('Pas encore installée : « 🔤 Installer la police » la met dans le choix des polices de toute l’app.');
            const inst = $('[data-ecr-installed]'); inst.textContent = D.fontName ? text : ''; inst.style.fontFamily = D.fontName ? `"${D.fontName}", Georgia, serif` : '';
        };
        const all = () => { drawLetters(); drawPreview(); drawBoxes(); };
        /** découper la lettre dans le cadre (pixels de l'image) */
        const cut = async (ch, crop, src = curSrc()) => {
            ch = String(ch || '').trim(); if (!ch) { UI()?.fail ? UI().fail($('[data-ecr-char]'), T('Tape d’abord la lettre que tu vas encadrer.')) : toast(T('Tape d’abord la lettre que tu vas encadrer.'), 'error'); return null; }
            ch = [...ch][0]; if (!src) return null;
            const im = src === curSrc() && img ? img : await loadImg(mediaUrl(src.filename));
            const c = {x: Math.round(clamp(crop.x, 0, im.naturalWidth - 2)), y: Math.round(clamp(crop.y, 0, im.naturalHeight - 2))}; c.w = Math.round(clamp(crop.w, 2, im.naturalWidth - c.x)); c.h = Math.round(clamp(crop.h, 2, im.naturalHeight - c.y));
            const r = await cutGlyph(im, c, ch, {thr: Number($('[data-ecr-thr]').value) || 0});
            const v = {id: uid(), mediaId: src.mediaId || 0, filename: src.filename, crop: c, thr: r.thr, size: 100, dy: 0, contours: r.contours, adv: r.adv};
            (D.glyphs[ch] = D.glyphs[ch] || []).push(v); selCh = ch; selVar = D.glyphs[ch].length - 1; dirty = true; all();
            return v;
        };
        const recut = async v => { const im = curSrc()?.filename === v.filename && img ? img : await loadImg(mediaUrl(v.filename)); const r = await cutGlyph(im, v.crop, selCh, {thr: v.thr, size: v.size, dy: v.dy}); v.contours = r.contours; v.adv = r.adv; dirty = true; all(); };
        // ─ encadrer à la souris ─
        let drag = null;
        view.addEventListener('pointerdown', e => { const inn = e.target.closest('.h-ecr-in'); if (!inn || !img || e.button) return; e.preventDefault(); const r = inn.getBoundingClientRect(); drag = {r, x: e.clientX - r.left, y: e.clientY - r.top, el: document.createElement('div')}; drag.el.className = 'h-ecr-box is-new'; inn.appendChild(drag.el); view.setPointerCapture?.(e.pointerId); });
        view.addEventListener('pointermove', e => { if (!drag) return; const x = e.clientX - drag.r.left, y = e.clientY - drag.r.top; Object.assign(drag.el.style, {left: Math.min(x, drag.x) + 'px', top: Math.min(y, drag.y) + 'px', width: Math.abs(x - drag.x) + 'px', height: Math.abs(y - drag.y) + 'px'}); });
        view.addEventListener('pointerup', async e => {
            if (!drag) return; const d = drag; drag = null; d.el.remove(); const x = e.clientX - d.r.left, y = e.clientY - d.r.top, k = img.naturalWidth / d.r.width;
            if (Math.abs(x - d.x) < 4 || Math.abs(y - d.y) < 4) return;
            try { await cut($('[data-ecr-char]').value, {x: Math.min(x, d.x) * k, y: Math.min(y, d.y) * k, w: Math.abs(x - d.x) * k, h: Math.abs(y - d.y) * k}); } catch (err) { toast(err.message, 'error'); }
        });
        const save = async () => { name = ($('[data-ecr-name]').value || '').trim() || T('Écriture'); D.sample = $('[data-ecr-sample]').value; const mark = dirty = dirty && {}; /* changé pendant l'envoi : reste à enregistrer */ const shot = Object.keys(D.glyphs).length ? (() => { const c = document.createElement('canvas'); c.width = 240; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 240, 80); drawText(g, D.sample || name, 8, 56, 40, '#1b1a2e', D); return c.toDataURL('image/png'); })() : '', r = await lu.save({id: () => id, name: () => name, send: (i, n, more) => post('tool_doc_write', {op: 'save', id: i, kind: 'ecriture', name: n, data: D, thumb: shot, ...more}), adopt: (i, n) => { name = n; $('[data-ecr-name]').value = n; }, reopen: () => { dirty = false; const keep = id; dlg.close(); openHandwriting({...opts, id: keep}); }}); if (!r) { dirty = dirty || mark; return; } id = (r?.result || r).id; if (dirty === mark) dirty = false; toast(T('Écriture enregistrée.')); };
        const close = async () => { if (dirty && !await A().confirmBox(T('Les dernières lettres découpées ne sont pas enregistrées.'), {title: T('Fermer sans enregistrer ?'), okLabel: T('Fermer sans enregistrer'), danger: false})) return; dlg.close(); };
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button, [data-ecr-src]'); if (!b) return;
            try {
                if (b.dataset.ecrSrc) { cur = Number(b.dataset.ecrSrc); return showSrc(); }
                if (b.dataset.ecrLetter) { selCh = b.dataset.ecrLetter; selVar = 0; $('[data-ecr-char]').value = selCh; return drawLetters(); }
                if (b.dataset.ecrVar) { selVar = Number(b.dataset.ecrVar); const v = D.glyphs[selCh]?.[selVar]; if (v && v.filename !== curSrc()?.filename) { const i = D.sources.findIndex(s => s.filename === v.filename); if (i >= 0) { cur = i; await showSrc(); } } return drawLetters(); }
                const k = b.dataset.ecrCmd; if (!k) return;
                if (k === 'close') return close();
                if (k === 'save') return save();
                if (k === 'addsrc') { const P = root.LCNDA_PICKER || A(); const m = await P.openMediaPicker?.({types: ['image'], eyebrow: T('ÉCRITURE D’UN ANCÊTRE'), title: T('Une image de ses actes ou de ses lettres'), okLabel: T('Ouvrir')}); if (!m) return; let i = D.sources.findIndex(s => s.filename === m.filename); if (i < 0) { D.sources.push({mediaId: Number(m.id) || 0, filename: m.filename, title: m.title || ''}); i = D.sources.length - 1; dirty = true; } cur = i; return showSrc(); }
                if (k === 'first') { const vs = D.glyphs[selCh]; if (vs && selVar > 0) { vs.unshift(vs.splice(selVar, 1)[0]); selVar = 0; dirty = true; all(); } return; }
                if (k === 'delvar') { const vs = D.glyphs[selCh]; if (!vs?.[selVar]) return; const ch = selCh, i = selVar, v = vs.splice(i, 1)[0]; if (!vs.length) delete D.glyphs[ch]; selVar = 0; dirty = true; all();
                    const back = () => { (D.glyphs[ch] = D.glyphs[ch] || []).splice(i, 0, v); selCh = ch; selVar = i; all(); };
                    return A().undoToast ? A().undoToast(T('Variante de « {c} » supprimée', {c: ch}), {undo: back, redo: () => { const l = D.glyphs[ch]; const j = l ? l.indexOf(v) : -1; if (j >= 0) l.splice(j, 1); if (l && !l.length) delete D.glyphs[ch]; all(); }}) : null; }
                if (k === 'install') { b.disabled = true; try { const f = await installFont(D, ($('[data-ecr-name]').value || '').trim() || name); await save(); drawPreview(); toast(T('Police « {name} » installée : elle est dans le choix des polices de toute l’app.', {name: f.name})); } finally { b.disabled = false; } return; }
                if (k === 'ttf') { const gl = glyphList(D); if (!gl.length) throw new Error(T('Découpe d’abord quelques lettres.')); const nm = ($('[data-ecr-name]').value || name).trim(); const blob = new Blob([buildTtf({family: nm, glyphs: gl})], {type: 'font/ttf'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = safeFile(nm) + '.ttf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return; }
                if (k === 'title') return openTitle(D, ($('[data-ecr-name]').value || name).trim());
            } catch (err) { toast(err.message || String(err), 'error'); }
        });
        $('[data-ecr-zoom]').addEventListener('change', sizeImg);
        $('[data-ecr-sample]').addEventListener('input', () => { setPrefs({sample: $('[data-ecr-sample]').value}); drawPreview(); });
        $('[data-ecr-name]').addEventListener('input', () => { dirty = true; });
        let tm = 0; const adjust = () => { const v = D.glyphs[selCh]?.[selVar]; if (!v) return; v.size = Number($('[data-ecr-size]').value) || 100; v.dy = Number($('[data-ecr-dy]').value) || 0; clearTimeout(tm); tm = setTimeout(() => recut(v).catch(err => toast(err.message, 'error')), 120); };
        $('[data-ecr-size]').addEventListener('input', adjust); $('[data-ecr-dy]').addEventListener('input', adjust);
        const ro = new ResizeObserver(() => { if (!Number($('[data-ecr-zoom]').value)) sizeImg(); }); ro.observe(view);
        dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
        dlg.addEventListener('close', () => { ro.disconnect(); dlg.remove(); opts.onClose?.(); });
        dlg.showModal(); ext.tbApply?.(dlg, 'ecriture'); await showSrc(); all();
        dlg._ecr = {get data() { return D; }, cut, save, install: () => installFont(D, ($('[data-ecr-name]').value || '').trim() || name), get id() { return id; }, select: i => { cur = i; return showSrc(); }};
        return dlg;
    }

    /** 🏷 un titre écrit avec les lettres de l'ancêtre : image (PNG), envoyée vers un outil, ou dans l'atelier de mise en page (texte modifiable) */
    function openTitle(D, fontLabel) {
        ensureCss(); // la fenêtre du titre peut s'ouvrir seule (sans l'atelier) : sans ces styles, ses champs et boutons se collent
        const p = prefs(); let text = p.titleText || fontLabel || T('Notre famille'), size = Number(p.titleSize) || 120, color = p.titleColor || '#1b1a2e', bg = p.titleBg || 'none';
        const render = (scale = 1) => { const c = document.createElement('canvas'), g = c.getContext('2d'), s = size * scale, w = drawText(g, text, 0, 0, s, color, D, {measure: true}); c.width = Math.max(10, Math.ceil(w + s * 0.6)); c.height = Math.ceil(s * 1.45); if (bg !== 'none') { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } drawText(g, text, s * 0.3, s * 1.05, s, color, D); return c; };
        const blob = (scale = 2) => new Promise((ok, ko) => render(scale).toBlob(b => (b ? ok(b) : ko(new Error(T('image impossible')))), 'image/png'));
        ext.openDialog({eyebrow: T('ÉCRITURE D’UN ANCÊTRE'), title: `🏷 ${T('Un titre avec cette écriture')}`, submitLabel: T('Fermer'), wide: true,
            body: `<div class="h-ecr-boxp"><label>${esc(T('Texte'))}<input type="text" data-t-text maxlength="80" value="${esc(text)}"></label>
                <div class="h-ecr-row"><label>${esc(T('Taille'))}<input type="range" data-t-size min="40" max="240" value="${size}"></label><label>${esc(T('Couleur'))}<span data-t-color></span></label><label>${esc(T('Fond'))}<select data-t-bg><option value="none">${esc(T('Transparent'))}</option><option value="#ffffff">${esc(T('Blanc'))}</option><option value="#f4ecd8">${esc(T('Papier ancien'))}</option></select></label></div>
                <div style="overflow:auto;border:1px solid var(--line,#999);background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px"><canvas data-t-prev style="max-width:100%;height:auto"></canvas></div>
                <div class="h-ecr-row"><button type="button" class="button small" data-t-png>⤓ ${esc(T('Image PNG'))}</button><button type="button" class="button small secondary" data-t-send>📤 ${esc(T('Envoyer vers…'))}</button><button type="button" class="button small secondary" data-t-layout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div>
                <p class="muted small">${esc(D.fontName ? T('Dans l’atelier, le titre est un bloc de texte modifiable écrit avec la police « {name} ».', {name: D.fontName}) : T('Installe la police pour que le titre reste un texte modifiable dans l’atelier ; sinon il y va en image.'))}</p></div>`,
            onOpen: dg => {
                dg.classList.add('h-ecr-title-dlg');
                const col = UI()?.colorField ? UI().colorField({value: color, compact: true}) : Object.assign(document.createElement('input'), {type: 'color', value: color}); dg.querySelector('[data-t-color]').replaceWith(col);
                dg.querySelector('[data-t-bg]').value = bg;
                const prev = () => { const c = render(0.6), t = dg.querySelector('[data-t-prev]'); t.width = c.width; t.height = c.height; t.getContext('2d').drawImage(c, 0, 0); setPrefs({titleText: text, titleSize: size, titleColor: color, titleBg: bg}); };
                dg.addEventListener('input', e => { if (e.target.matches('[data-t-text]')) text = e.target.value; else if (e.target.matches('[data-t-size]')) size = Number(e.target.value) || 120; else if (e.target === (col.input || col)) color = (col.input || col).value; prev(); });
                dg.querySelector('[data-t-bg]').addEventListener('change', e => { bg = e.target.value; prev(); });
                dg.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return;
                    try {
                        if (b.hasAttribute('data-t-png')) { const bl = await blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = safeFile(text) + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
                        if (b.hasAttribute('data-t-send')) ext.sendTo?.('image', {blob: await blob()}, {anchor: b, title: text});
                        if (b.hasAttribute('data-t-layout')) {
                            const K = ext.layoutKit; if (!K?.openEditor) throw new Error(T('L’atelier de mise en page n’est pas disponible ici.'));
                            const d = K.defaults(), th = {titleFont: d.titleFont, bodyFont: d.bodyFont, bodySize: d.bodySize, lead: d.lead, accent: d.accent, paper: d.paper};
                            const items = D.fontName ? [K.textItem({x: 15, y: 40, w: 267, h: 60, html: `<p data-ps="ps-title" style="font-family:${esc(D.fontName)};font-size:48pt;color:${esc(/^#[0-9a-f]{6}$/i.test(color) ? color : '#1b1a2e')}">${esc(text)}</p>`, name: T('Titre')})]
                                : [K.shapeItem('frame', {x: 15, y: 40, w: 267, h: 60, src: await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); blob().then(x => fr.readAsDataURL(x)); }), fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Titre')})];
                            const doc = {type: 'lcnda-mise-en-page', version: 1, title: text, page: {w: 297, h: 210, facing: false, margin: {t: 10, b: 10, i: 10, o: 10}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
                                swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [{id: 'cs-em', name: 'Accent', color: 'sw-accent', italic: true}], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
                                masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
                            dg.close(); await K.openEditor({id: 0, name: text.slice(0, 160), doc});
                        }
                    } catch (err) { toast(err.message || String(err), 'error'); } });
                prev();
            }, onSubmit: () => true});
    }

    ext.openHandwriting = openHandwriting;
    ext.handFont = {buildTtf, bandOf, loopsToContours, drawText, glyphList, cutGlyph, installFont, openTitle};

    /* ═════ Dans 🛠️ Outils de modification : ✍️ Mes écritures ═════ */
    ext.editToolsExtra = ext.editToolsExtra || [];
    ext.editToolsExtra.push({key: 'ecriture', icon: '✍️', label: 'Mes écritures (police d’un ancêtre)', what: 'écriture',
        load: async () => ((await api('tool_docs', {kind: 'ecriture'})).docs || []).map(d => ({id: d.id, name: d.name, date: d.updated_at, thumb: d.thumb ? `<img src="${esc(d.thumb)}" alt="">` : '<span class="h-et-ico">✍️</span>', info: d.info || ''})),
        open: (id, again) => openHandwriting({id, onClose: again}),
        create: again => openHandwriting({onClose: again}),
        rename: (id, name) => post('tool_doc_write', {op: 'rename', id, name}),
        remove: async id => { const r = await post('tool_doc_write', {op: 'delete', id}), tok = (r?.result || r)?.undo; return tok ? {undo: async () => { const x = await post('restore_project', {undo: tok}); return x?.result || x; }} : null; }, undo: true,
        createLabel: '＋ Nouvelle écriture'});
})();
