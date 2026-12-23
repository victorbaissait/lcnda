/* LCNDA — 🏠 Maison, outils en plus (v5b), branchés sur heritage-house.js (panneau Maison → « 🧰 Façades, terrain, 3D et sources »,
 * fenêtre ⤓ Exporter) et heritage-house3d.js (textures, décor, terrain, barre de la vue 3D) :
 *  159 🏛 façades : six revêtements dessinés de plus (granit, bardage, galets, meulière, essentage d’ardoises, silex et brique), dix styles
 *      régionaux génériques en un clic (murs extérieurs, toit), volets, encadrements et appuis de fenêtres en 3D (couleurs au choix) ;
 *  160 🧊 export GLB et OBJ (+ .mtl) de toute la maison : couleurs seulement, sommets et taille bornés, noms de fichiers sûrs ;
 *  161 ⛰ terrain : pente (en %, sens), bosses et creux à éditer, sol (herbe, pré, terre, gravier), jardin (potager, pelouse, cour, verger, haie) ;
 *      la pente générale du coin d’après la carte du relief déjà installée dans l’app (rien n’est demandé à Internet) ;
 *  162 📐 mètre 3D : la surface (et le périmètre) d’un contour cliqué dans la vue 3D, en plus de la distance (📏 Mesurer, déjà là) ;
 *  163 🛋 meubler d’après un inventaire après décès déjà saisi : des meubles génériques par pièce, chacun relié à sa source (↗) ;
 *  164 📋 des pièces d’après un recensement (ménages et personnes au même domicile) ; jamais le nom d’une personne vivante ou
 *      confidentielle en consultation, et jamais inscrit dans la maison (lib/maison_v5b.php, fail-closed) ;
 *  165 ▦ QR code (ext.qr) : une adresse http(s) de 200 octets au plus ; 📐 Améliorer dans l’atelier de mise en page (plan, vue 3D, QR).
 * Réglages : localStorage « genealogie-maison-v5b » (💾 Réglages enregistrés). Mode consultation et invités : lecture seule, aucun export.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP;
    const UI = () => root.LCNDA_UI || A()?.ui || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const toast = (m, k) => A()?.toast?.(m, k);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
    const norm = s => String(s || '').toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
    const fmt = (v, d = 2) => Number(v).toFixed(d).replace('.', ',');
    const isHex = v => /^#[0-9a-f]{6}$/i.test(String(v || ''));
    let seq = 0; const uid = p => p + Date.now().toString(36) + (++seq).toString(36);

    /* ═════════ 💾 les réglages (localStorage « genealogie-maison-v5b ») ═════════ */
    const PREF_KEY = 'genealogie-maison-v5b';
    const PREF0 = {style: '', shutters: true, frames: true, sills: true, qrUrl: '', qrDark: '#000000', qrCap: ''};
    function cleanPref(v) {
        const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
        return {style: STYLES.some(s => s.k === o.style) ? o.style : '', shutters: o.shutters !== false, frames: o.frames !== false, sills: o.sills !== false,
            qrUrl: typeof o.qrUrl === 'string' && urlOk(o.qrUrl) ? o.qrUrl : '', qrDark: isHex(o.qrDark) ? o.qrDark : '#000000', qrCap: typeof o.qrCap === 'string' ? o.qrCap.slice(0, 120) : ''};
    }
    const pref = () => { try { return cleanPref(JSON.parse(root.localStorage?.getItem(PREF_KEY) || '{}')); } catch (_) { return {...PREF0}; } };
    const savePref = o => { try { root.localStorage?.setItem(PREF_KEY, JSON.stringify(cleanPref({...pref(), ...o}))); } catch (_) {} };
    /** 165 : une adresse http(s), sans espace, 200 octets au plus */
    function urlOk(u) {
        const s = String(u || '').trim(); if (!s || /\s/.test(s) || !/^https?:\/\/[^/?#]+/i.test(s)) return false;
        if (new TextEncoder().encode(s).length > 200) return false;
        try { const x = new URL(s); return (x.protocol === 'http:' || x.protocol === 'https:') && !!x.hostname; } catch (_) { return false; }
    }

    /* ═════════ 159 🏛 façades : revêtements dessinés, styles régionaux ═════════ */
    const NEW_MATS = [['granit', 'Granit', '#9a9893'], ['bardage', 'Bardage en bois', '#8a6a48'], ['galets', 'Galets roulés', '#b8ad9c'], ['meuliere', 'Pierre meulière', '#b48a55'], ['essentage', 'Essentage d’ardoises', '#4f565e'], ['silex', 'Silex et brique', '#6b6a66']];
    /** les nouvelles textures (canvas 256 × 256, rien à télécharger) : appelé par heritage-house3d.js (tex) ; true si dessinée */
    function drawTex(kind, {g, S, color, rnd, shade, noise}) {
        switch (kind) {
            case 'granit': { const h = S / 4; for (let r = 0; r < 4; r++) { let x = -rnd() * 50; while (x < S) { const w = 60 + rnd() * 70; g.fillStyle = shade(color, .86 + rnd() * .2); g.fillRect(x + 2, r * h + 2, w - 4, h - 4); x += w; } }
                for (let i = 0; i < 4200; i++) { const k = rnd(); g.fillStyle = k < .45 ? 'rgba(30,30,32,.55)' : k < .8 ? 'rgba(255,255,255,.55)' : 'rgba(190,140,130,.5)'; g.fillRect(rnd() * S, rnd() * S, 1.6, 1.6); } return true; }
            case 'bardage': { const n = 7, h = S / n; for (let i = 0; i < n; i++) { g.fillStyle = shade(color, .82 + rnd() * .28); g.fillRect(0, i * h, S, h - 3); g.fillStyle = shade(color, .5); g.fillRect(0, i * h + h - 3, S, 3);
                for (let k = 0; k < 6; k++) { g.strokeStyle = shade(color, .7 + rnd() * .2); g.lineWidth = .6; g.beginPath(); const y = i * h + 3 + rnd() * (h - 8); g.moveTo(0, y); g.bezierCurveTo(S * .3, y + 2, S * .6, y - 2, S, y + 1); g.stroke(); } } return true; }
            case 'galets': { g.fillStyle = shade(color, .7); g.fillRect(0, 0, S, S); for (let i = 0; i < 90; i++) { const x = rnd() * S, y = rnd() * S, rx = 8 + rnd() * 12, ry = 6 + rnd() * 9; g.fillStyle = shade(color, .85 + rnd() * .35); g.beginPath(); g.ellipse(x, y, rx, ry, rnd() * 3, 0, Math.PI * 2); g.fill(); g.strokeStyle = shade(color, .55); g.lineWidth = 1; g.stroke(); } return true; }
            case 'meuliere': { g.fillStyle = '#d9d0bf'; g.fillRect(0, 0, S, S); const n = 5, c = S / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i * c, y = j * c; g.fillStyle = shade(color, .7 + rnd() * .5); g.beginPath(); g.moveTo(x + 3 + rnd() * 6, y + 3 + rnd() * 6); g.lineTo(x + c - 3 - rnd() * 6, y + 2 + rnd() * 8); g.lineTo(x + c - 2 - rnd() * 8, y + c - 3 - rnd() * 6); g.lineTo(x + 2 + rnd() * 8, y + c - 2 - rnd() * 8); g.closePath(); g.fill();
                for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(40,25,10,.35)'; g.beginPath(); g.arc(x + 8 + rnd() * (c - 16), y + 8 + rnd() * (c - 16), 1 + rnd() * 2.5, 0, Math.PI * 2); g.fill(); } } return true; }
            case 'essentage': { g.fillStyle = shade(color, .6); g.fillRect(0, 0, S, S); for (let r = 0; r < 11; r++) for (let x = (r % 2) * -13; x < S; x += 26) { const y = r * 24 - 6; g.fillStyle = shade(color, .82 + rnd() * .3); g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + 25, y); g.lineTo(x + 25, y + 18); g.arc(x + 13, y + 18, 12, 0, Math.PI); g.closePath(); g.fill(); } return true; }
            case 'silex': { const h = S / 8; for (let r = 0; r < 8; r++) { if (r % 4 === 3) { for (let x = (r % 2) * -16; x < S; x += 32) { g.fillStyle = shade('#a9583e', .85 + rnd() * .25); g.fillRect(x + 1, r * h + 1, 30, h - 2); } continue; }
                for (let x = 0; x < S; x += h) { g.fillStyle = (x / h + r) % 2 ? shade(color, .6 + rnd() * .3) : shade('#e3dccb', .9 + rnd() * .1); g.fillRect(x + 1, r * h + 1, h - 2, h - 2); } } noise(.05, 1500); return true; }
            default: return false;
        }
    }
    function installMats() { const W = ext.houseLib?.WALL_MATS; if (!Array.isArray(W)) return false; NEW_MATS.forEach(m => { if (!W.some(q => q[0] === m[0])) W.push(m); }); return true; }

    /** dix styles régionaux génériques : murs extérieurs, toit (sorte, couleur, pente), volets, encadrements et porte */
    const STYLES = [
        {k: 'granit', label: 'Longère en granit (Bretagne)', mat: 'granit', color: '#9a9893', roof: 'ardoises', roofColor: '#4a5058', pitch: 45, shut: '#2f5d8a', frame: '#e9e6df', door: '#2f5d8a'},
        {k: 'mas', label: 'Mas provençal (enduit ocre)', mat: 'crepi', color: '#e2b77c', roof: 'tuiles', roofColor: '#b5603e', pitch: 25, shut: '#7fa08e', frame: '#efe3c8', door: '#6a7f74'},
        {k: 'colombage', label: 'Maison à colombages (Alsace, Normandie)', mat: 'colombage', color: '#efe3c2', roof: 'tuilesplates', roofColor: '#9a4a32', pitch: 52, shut: '#5a3b22', frame: '#5a3b22', door: '#5a3b22'},
        {k: 'basque', label: 'Maison basque (blanc et rouge)', mat: 'chaux', color: '#f4f1ea', roof: 'tuiles', roofColor: '#a9583e', pitch: 28, shut: '#8a2323', frame: '#8a2323', door: '#8a2323'},
        {k: 'brique', label: 'Maison de brique (Nord)', mat: 'brique', color: '#9a4a32', roof: 'tuiles', roofColor: '#7a3a2a', pitch: 45, shut: '#f2efe8', frame: '#f2efe8', door: '#2f4a3a'},
        {k: 'pierre', label: 'Maison de pierre (Limousin, Massif central)', mat: 'pierre', color: '#a89c86', roof: 'ardoises', roofColor: '#4a5058', pitch: 50, shut: '#7a5a3a', frame: '#cfc6b3', door: '#6a4a2a'},
        {k: 'chalet', label: 'Chalet de montagne (bardage en bois)', mat: 'bardage', color: '#8a6a48', roof: 'lauzes', roofColor: '#7d7a72', pitch: 28, shut: '#5a3b22', frame: '#e9e1cf', door: '#5a3b22'},
        {k: 'meuliere', label: 'Pavillon en meulière (Île-de-France)', mat: 'meuliere', color: '#b48a55', roof: 'tuilesplates', roofColor: '#9a4a32', pitch: 45, shut: '#e8e2d4', frame: '#f2efe8', door: '#3a4a5a'},
        {k: 'ville', label: 'Maison de ville (pierre de taille et zinc)', mat: 'pierretaille', color: '#d8cfbd', roof: 'zinc', roofColor: '#9aa3a8', pitch: 40, shut: '#d8d2c4', frame: '#ece6d8', door: '#2b3a4a'},
        {k: 'chaume', label: 'Chaumière (torchis et chaume)', mat: 'torchis', color: '#c9ad84', roof: 'chaume', roofColor: '#b8995a', pitch: 55, shut: '#5f7a5a', frame: '#7a5a3a', door: '#5a3b22'}];
    const inPoly = (x, y, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi) c = !c; } return c; };
    /** les côtés extérieurs d'un mur ('l' = à gauche en allant de a vers b, comme heritage-house.js ; 'r' = à droite) : sans pièce de ce côté */
    function exteriorSides(f, w) {
        if (!w?.a || !w?.b) return [];
        const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, off = num(w.t, num(f.wallT, 20)) / 2 + 12;
        const rooms = (f.rooms || []).filter(r => !r.void && Array.isArray(r.pts) && r.pts.length > 2);
        if (!rooms.length) { const pts = (f.walls || []).flatMap(q => [q.a, q.b]).filter(Boolean); if (!pts.length) return ['l'];
            const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, mx = (w.a[0] + w.b[0]) / 2, my = (w.a[1] + w.b[1]) / 2;
            return Math.hypot(mx + nx * off - cx, my + ny * off - cy) >= Math.hypot(mx - nx * off - cx, my - ny * off - cy) ? ['l'] : ['r']; }
        const has = sg => [.2, .5, .8].some(t => rooms.some(r => inPoly(w.a[0] + dx * t + nx * off * sg, w.a[1] + dy * t + ny * off * sg, r.pts)));
        return [...(has(1) ? [] : ['l']), ...(has(-1) ? [] : ['r'])];
    }
    function cleanFacade(v) {
        if (!v || typeof v !== 'object') return null; const st = STYLES.find(s => s.k === v.style);
        return {style: st ? st.k : '', shutters: !!v.shutters, frames: !!v.frames, sills: !!v.sills, shutColor: isHex(v.shutColor) ? v.shutColor : (st?.shut || '#2f5d8a'), frameColor: isHex(v.frameColor) ? v.frameColor : (st?.frame || '#e9e6df'), doorColor: isHex(v.doorColor) ? v.doorColor : (st?.door || '#6a4a2a')};
    }
    /** un style sur toutes les façades de la maison (les faces intérieures ne changent pas) ; renvoie le nombre de faces changées */
    function applyStyle(H, k, o = {}) {
        const st = STYLES.find(s => s.k === k); if (!st || !Array.isArray(H?.floors)) return 0; let n = 0;
        H.floors.forEach(f => (f.walls || []).forEach(w => exteriorSides(f, w).forEach(sd => { w[sd + 'Mat'] = st.mat; w[sd + 'Color'] = st.color; n++; })));
        if (o.roof !== false) H.roof = {...(H.roof || {}), kind: st.roof, color: st.roofColor, pitch: st.pitch};
        H.facade = cleanFacade({style: st.k, shutters: o.shutters !== false, frames: o.frames !== false, sills: o.sills !== false, shutColor: o.shutColor || st.shut, frameColor: o.frameColor || st.frame, doorColor: o.doorColor || st.door});
        return n;
    }

    /* ═════════ 161 ⛰ terrain ═════════ */
    const GROUNDS = [['herbe', 'Herbe', '#7f9e5a'], ['pre', 'Pré', '#a9b88f'], ['terre', 'Terre', '#8a6a4a'], ['gravier', 'Gravier', '#b9b2a4']];
    const GARDENS = [['potager', 'Potager', '#6b4a2e', 'terre'], ['pelouse', 'Pelouse', '#6f9a48', 'herbe'], ['cour', 'Cour', '#c2b9a8', 'gravier'], ['verger', 'Verger', '#8fb06a', 'herbe']];
    const MAX_BUMPS = 24;
    function cleanTerrain(t) {
        if (!t || typeof t !== 'object' || Array.isArray(t)) return null; const g = t.garden && typeof t.garden === 'object' ? t.garden : null;
        return {on: !!t.on, kind: GROUNDS.some(x => x[0] === t.kind) ? t.kind : 'herbe', slope: clamp(num(t.slope), 0, 60), dir: ((Math.round(num(t.dir)) % 360) + 360) % 360, size: clamp(num(t.size, 80), 20, 300),
            bumps: (Array.isArray(t.bumps) ? t.bumps : []).filter(b => b && typeof b === 'object').slice(0, MAX_BUMPS).map(b => ({x: clamp(num(b.x), -50000, 50000), y: clamp(num(b.y), -50000, 50000), r: clamp(num(b.r, 500), 50, 5000), h: clamp(num(b.h), -800, 800)})),
            garden: g ? {on: !!g.on, x: clamp(num(g.x), -50000, 50000), y: clamp(num(g.y), -50000, 50000), w: clamp(num(g.w, 1200), 100, 6000), d: clamp(num(g.d, 800), 100, 6000), kind: GARDENS.some(x => x[0] === g.kind) ? g.kind : 'potager', hedge: !!g.hedge} : null,
            note: typeof t.note === 'string' ? t.note.slice(0, 300) : ''};
    }
    /** le rectangle de la maison (cm) : [x0, y0, x1, y1] ; null si rien n'est dessiné */
    function houseBox(H) {
        const pts = (H?.floors || []).flatMap(f => [...(f.walls || []).flatMap(w => [w.a, w.b]), ...(f.rooms || []).flatMap(r => r.pts || [])]).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
        if (!pts.length) return null; const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    }
    const houseCenter = H => { const b = houseBox(H); return b ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : [0, 0]; };
    /** la hauteur du terrain (cm) au point (x, y) du plan : la pente (dir : 0 = vers le haut du plan, 90 = vers la droite), les bosses
     *  et les creux, et une plateforme sous la maison (bx : son rectangle, à 0 jusqu'à 1 m autour, puis raccordée sur 3 m) */
    function terrainHeight(t, c, x, y, bx = null) {
        let h = 0;
        if (t.slope) { const a = t.dir * Math.PI / 180, vx = Math.sin(a), vy = -Math.cos(a); h -= t.slope / 100 * ((x - c[0]) * vx + (y - c[1]) * vy); }
        for (const b of t.bumps || []) { const d = Math.hypot(x - (c[0] + b.x), y - (c[1] + b.y)); if (d < b.r) h += b.h * (1 + Math.cos(Math.PI * d / b.r)) / 2; }
        if (bx) { const dx = Math.max(bx[0] - 100 - x, 0, x - bx[2] - 100), dy = Math.max(bx[1] - 100 - y, 0, y - bx[3] - 100); h *= clamp(Math.hypot(dx, dy) / 300, 0, 1); }
        return h;
    }
    /** ⛰ la pente générale d'après la grille du relief (cartes_outils&op=relief : rangées du nord au sud) : un plan ajusté aux moindres carrés */
    function reliefSlope(R) {
        if (!R || !(R.rows > 1) || !(R.cols > 1) || !Array.isArray(R.z) || R.rows * R.cols > 40000 || R.z.length < R.rows * R.cols) return null; // la grille locale, bornée
        const lat = (num(R.s) + num(R.n)) / 2, mx = (num(R.e) - num(R.w)) / (R.cols - 1) * 111320 * Math.cos(lat * Math.PI / 180), my = (num(R.n) - num(R.s)) / (R.rows - 1) * 110540;
        const P = []; for (let i = 0; i < R.rows; i++) for (let j = 0; j < R.cols; j++) { const z = R.z[i * R.cols + j]; if (z != null && Number.isFinite(Number(z))) P.push([j * mx, (R.rows - 1 - i) * my, Number(z)]); }
        if (P.length < 4) return null;
        const ax = P.reduce((s, p) => s + p[0], 0) / P.length, ay = P.reduce((s, p) => s + p[1], 0) / P.length, az = P.reduce((s, p) => s + p[2], 0) / P.length;
        let sxx = 0, sxy = 0, syy = 0, sxz = 0, syz = 0; P.forEach(([x, y, z]) => { const X = x - ax, Y = y - ay, Z = z - az; sxx += X * X; sxy += X * Y; syy += Y * Y; sxz += X * Z; syz += Y * Z; });
        const det = sxx * syy - sxy * sxy; if (Math.abs(det) < 1e-9) return null;
        const b = (sxz * syy - syz * sxy) / det, c = (syz * sxx - sxz * sxy) / det; // dz/dest, dz/dnord (montée)
        return {slope: Math.round(Math.hypot(b, c) * 1000) / 10, bearing: Math.round(((Math.atan2(-b, -c) * 180 / Math.PI) + 360) % 360), points: P.length, min: Math.min(...P.map(p => p[2])), max: Math.max(...P.map(p => p[2]))};
    }

    /* ═════════ 162 📐 surface d'un contour en 3D ═════════ */
    /** la surface d'un polygone dans l'espace (méthode de Newell) et son périmètre fermé ; points [x, y, z] */
    function polyArea3(pts) {
        if (!Array.isArray(pts) || pts.length < 3) return 0; let nx = 0, ny = 0, nz = 0;
        for (let i = 0; i < pts.length; i++) { const [x1, y1, z1] = pts[i], [x2, y2, z2] = pts[(i + 1) % pts.length]; nx += (y1 - y2) * (z1 + z2); ny += (z1 - z2) * (x1 + x2); nz += (x1 - x2) * (y1 + y2); }
        return Math.hypot(nx, ny, nz) / 2;
    }
    const polyPerim3 = (pts, closed = true) => { let s = 0; for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } return pts.length > 1 ? s : 0; };

    /* ═════════ 160 🧊 GLB et OBJ ═════════ */
    const MAX_VERTS = 750000, MAX_BYTES = 80 * 1024 * 1024;
    const s2l = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, l2s = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
    /** parts : [{name, color: [r, g, b] (linéaire), alpha, pos: [x, y, z…], nor: […], idx: [i…]}] → un fichier .glb (glTF 2.0 binaire) */
    function writeGLB(parts) { // aucun nom (de maison, de personne) dans le fichier : seulement des couleurs
        const json = {asset: {version: '2.0', generator: 'LCNDA (maison)'}, scene: 0, scenes: [{name: 'maison', nodes: []}], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [{byteLength: 0}]};
        const chunks = []; let off = 0;
        const view = (arr, target) => { const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); off += pad; } const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); json.bufferViews.push({buffer: 0, byteOffset: off, byteLength: bytes.length, target}); chunks.push(bytes); off += bytes.length; return json.bufferViews.length - 1; };
        let verts = 0;
        (parts || []).forEach(p => {
            if (!p?.idx?.length || !p.pos?.length) return; verts += p.pos.length / 3; if (verts > MAX_VERTS) throw new Error(i18n('Trop de sommets pour un fichier 3D ({n} au plus) : un étage à la fois, ou moins de meubles ?', {n: MAX_VERTS}));
            const fin = v => (Number.isFinite(v) ? v : 0), pos = Float32Array.from(p.pos, fin), nor = Float32Array.from(p.nor && p.nor.length === p.pos.length ? p.nor : new Array(p.pos.length).fill(0), fin), idx = Uint32Array.from(p.idx);
            const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[i + k]); max[k] = Math.max(max[k], pos[i + k]); }
            const vp = view(pos, 34962), vn = view(nor, 34962), vi = view(idx, 34963), a0 = json.accessors.length;
            json.accessors.push({bufferView: vp, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max}, {bufferView: vn, componentType: 5126, count: nor.length / 3, type: 'VEC3'}, {bufferView: vi, componentType: 5125, count: idx.length, type: 'SCALAR'});
            const col = (p.color || [.8, .8, .8]).map(c => clamp(num(c, .8), 0, 1)), al = clamp(num(p.alpha, 1), 0, 1), nm = String(p.name || `part_${json.meshes.length + 1}`).replace(/[^\w.-]/g, '_').slice(0, 60);
            json.materials.push({name: nm, pbrMetallicRoughness: {baseColorFactor: [...col, al], metallicFactor: 0, roughnessFactor: .9}, doubleSided: true, ...(al < 1 ? {alphaMode: 'BLEND'} : {})});
            json.meshes.push({name: nm, primitives: [{attributes: {POSITION: a0, NORMAL: a0 + 1}, indices: a0 + 2, material: json.materials.length - 1, mode: 4}]});
            json.nodes.push({name: nm, mesh: json.meshes.length - 1}); json.scenes[0].nodes.push(json.nodes.length - 1);
        });
        if (!json.meshes.length) throw new Error(i18n('La maison est vide : rien à exporter en 3D.'));
        const padB = (4 - (off % 4)) % 4; if (padB) { chunks.push(new Uint8Array(padB)); off += padB; }
        json.buffers[0].byteLength = off;
        let js = new TextEncoder().encode(JSON.stringify(json)); const padJ = (4 - (js.length % 4)) % 4; if (padJ) { const t = new Uint8Array(js.length + padJ); t.set(js); t.fill(0x20, js.length); js = t; }
        const total = 12 + 8 + js.length + 8 + off; if (total > MAX_BYTES) throw new Error(i18n('Le fichier 3D serait trop lourd ({n} Mo au plus).', {n: Math.round(MAX_BYTES / 1048576)}));
        const out = new Uint8Array(total), dv = new DataView(out.buffer);
        dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true); dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20);
        const o2 = 20 + js.length; dv.setUint32(o2, off, true); dv.setUint32(o2 + 4, 0x004E4942, true); let p0 = o2 + 8; chunks.forEach(c => { out.set(c, p0); p0 += c.length; });
        return out;
    }
    /** les mêmes parts → {obj, mtl} (Wavefront, en mètres, Y vers le haut) */
    function writeOBJ(parts, {mtl = 'maison.mtl'} = {}) {
        const L = ['# LCNDA (maison)', `mtllib ${String(mtl).replace(/[^\w.-]/g, '_').slice(0, 120)}`], M = []; let base = 1, size = 0, verts = 0; const f4 = v => (Math.round(v * 1e4) / 1e4).toString();
        (parts || []).forEach((p, i) => {
            if (!p?.idx?.length || !p.pos?.length) return; verts += p.pos.length / 3; if (verts > MAX_VERTS) throw new Error(i18n('Trop de sommets pour un fichier 3D ({n} au plus) : un étage à la fois, ou moins de meubles ?', {n: MAX_VERTS}));
            const nm = String(p.name || `part_${i + 1}`).replace(/[^\w.-]/g, '_').slice(0, 60), n = p.pos.length / 3, hasN = p.nor?.length === p.pos.length, out = [`o ${nm}`];
            for (let k = 0; k < p.pos.length; k += 3) out.push(`v ${f4(p.pos[k])} ${f4(p.pos[k + 1])} ${f4(p.pos[k + 2])}`);
            if (hasN) for (let k = 0; k < p.nor.length; k += 3) out.push(`vn ${f4(p.nor[k])} ${f4(p.nor[k + 1])} ${f4(p.nor[k + 2])}`);
            out.push(`usemtl ${nm}`);
            for (let k = 0; k + 2 < p.idx.length; k += 3) { const a = p.idx[k] + base, b = p.idx[k + 1] + base, c = p.idx[k + 2] + base; out.push(hasN ? `f ${a}//${a} ${b}//${b} ${c}//${c}` : `f ${a} ${b} ${c}`); }
            base += n; const s = out.join('\n'); size += s.length; if (size > MAX_BYTES) throw new Error(i18n('Le fichier 3D serait trop lourd ({n} Mo au plus).', {n: Math.round(MAX_BYTES / 1048576)})); L.push(s);
            const col = (p.color || [.8, .8, .8]).map(c => fmt(l2s(clamp(num(c, .8), 0, 1)), 4).replace(',', '.')), al = clamp(num(p.alpha, 1), 0, 1);
            M.push(`newmtl ${nm}\nKa 0 0 0\nKd ${col.join(' ')}\nKs 0 0 0\nd ${al}\nillum 1`);
        });
        if (L.length < 3) throw new Error(i18n('La maison est vide : rien à exporter en 3D.'));
        return {obj: L.join('\n') + '\n', mtl: '# LCNDA (maison)\n' + M.join('\n\n') + '\n'};
    }
    /** les objets three.js d'un groupe → parts (une par couleur ; matrices appliquées ; textures ramenées à leur couleur moyenne) */
    function collectParts(group, T) {
        group.updateMatrixWorld(true); const parts = new Map(), avg = new Map(); let verts = 0;
        const texAvg = t => { if (!t?.image) return [1, 1, 1]; if (avg.has(t.uuid)) return avg.get(t.uuid); let c = [1, 1, 1];
            try { const cv = document.createElement('canvas'); cv.width = cv.height = 4; const g = cv.getContext('2d'); g.drawImage(t.image, 0, 0, 4, 4); const d = g.getImageData(0, 0, 4, 4).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } c = [r, gg, b].map(v => s2l(v / 16 / 255)); } catch (_) {}
            avg.set(t.uuid, c); return c; };
        const colOf = m => { const c = m.color ? [m.color.r, m.color.g, m.color.b] : [.8, .8, .8], t = m.map ? texAvg(m.map) : [1, 1, 1]; return [c[0] * t[0], c[1] * t[1], c[2] * t[2]]; };
        group.traverse(o => {
            if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (p.visible === false) return;
            const src = o.geometry; if (!src?.attributes?.position) return;
            const g = src.clone(); g.applyMatrix4(o.matrixWorld); if (!g.attributes.normal) g.computeVertexNormals();
            const P = g.attributes.position, N = g.attributes.normal, I = g.index ? g.index.array : null, total = I ? I.length : P.count, flip = o.matrixWorld.determinant() < 0;
            const mats = Array.isArray(o.material) ? o.material : [o.material], groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{start: 0, count: total, materialIndex: 0}];
            try {
                for (const gr of groups) {
                    const m = mats[gr.materialIndex || 0]; if (!m || m.visible === false) continue; const al = m.transparent ? num(m.opacity, 1) : 1; if (al < .02) continue;
                    const col = colOf(m), key = col.map(v => Math.round(l2s(clamp(v, 0, 1)) * 255).toString(16).padStart(2, '0')).join('') + (al < 1 ? `_${Math.round(al * 100)}` : '');
                    let part = parts.get(key); if (!part) parts.set(key, part = {name: `m${parts.size + 1}_${key}`, color: col, alpha: al, pos: [], nor: [], idx: []});
                    const map = new Map(), end = Math.min(total, (gr.start || 0) + (Number.isFinite(gr.count) ? gr.count : total));
                    for (let i = gr.start || 0; i + 2 < end; i += 3) {
                        const tri = flip ? [i, i + 2, i + 1] : [i, i + 1, i + 2];
                        for (const k of tri) { const vi = I ? I[k] : k; let ni = map.get(vi); if (ni === undefined) { if (++verts > MAX_VERTS) throw new Error(i18n('Trop de sommets pour un fichier 3D ({n} au plus) : un étage à la fois, ou moins de meubles ?', {n: MAX_VERTS})); ni = part.pos.length / 3; part.pos.push(P.getX(vi), P.getY(vi), P.getZ(vi)); part.nor.push(N.getX(vi), N.getY(vi), N.getZ(vi)); map.set(vi, ni); } part.idx.push(ni); }
                    }
                }
            } finally { g.dispose(); }
        });
        return [...parts.values()].filter(p => p.idx.length);
    }

    /* ═════════ 163 🛋 meubles d'après un inventaire après décès ═════════ */
    const NUMW = {un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, paire: 2};
    const FURN = [[/\blits? clos\b/, 'litclos'], [/\bberceaux?\b/, 'berceau'], [/\bcouchettes?\b|\blits? d enfant/, 'litenfant'], [/\blits?\b|\bchalits?\b|\bcouchettes?\b/, 'lit2'],
        [/\barmoires?\b/, 'armoire'], [/\b(coffres?|bahuts?|malles?|arches?)\b/, 'coffre'], [/\b(petrins?|maies?)\b/, 'petrin'], [/\b(vaisseliers?|dressoirs?)\b/, 'vaisselier'], [/\bbuffets?\b/, 'buffet'],
        [/\b(horloges?|pendules?|comtoises?)\b/, 'horloge'], [/\bcommodes?\b/, 'commode'], [/\b(bureaux?|secretaires?|ecritoires?)\b/, 'bureau'], [/\b(fauteuils?|bergeres?)\b/, 'fauteuil'],
        [/\b(chaises?|escabeaux?|tabourets?)\b/, 'chaise'], [/\bbancs?\b/, 'banc'], [/\btables? rondes?\b/, 'tableronde'], [/\btables?\b/, 'tablerect'], [/\brouets?\b/, 'rouet'], [/\bmetiers? a tisser\b/, 'metier'],
        [/\betablis?\b/, 'etabli'], [/\b(tonneaux?|barriques?|futailles?|futs?|cuves?|fustes?)\b/, 'tonneau'], [/\benclumes?\b/, 'enclume'], [/\bpoeles?\b/, 'poele'], [/\bgarde ?-?manger\b/, 'garde'],
        [/\b(tables? de nuit|chevets?)\b/, 'chevet'], [/\b(etageres?|rayonnages?|tablettes?)\b/, 'etagere'], [/\bbibliotheques?\b/, 'bibli'], [/\b(cuisinieres?|fourneaux?)\b/, 'cuisiniere'], [/\bmachines? a coudre\b/, 'machine'],
        [/\bpianos?\b/, 'piano'], [/\b(charrettes?|tombereaux?)\b/, 'charrette'], [/\btapis\b/, 'tapis'], [/\bprie ?-?dieu\b/, 'prieDieu'], [/\bmangeoires?\b|\bcreches?\b|\brateliers?\b/, 'mangeoire']];
    const SKIP_CATS = new Set(['betail', 'grains', 'argent', 'immeubles', 'dettes', 'bijoux', 'vetements', 'linge']);
    /** les meubles d'une ligne d'inventaire : [{kind, qty}] (« une table de chêne et six chaises » → table ×1, chaise ×6) */
    function matchFurniture(desc, quantity = '') {
        const t = ' ' + norm(desc).replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ') + ' ', out = []; let rest = t;
        for (const [re, kind] of FURN) {
            const m = rest.match(re); if (!m) continue; if (out.some(o => o.kind === kind)) continue;
            const before = rest.slice(0, m.index).trim().split(' ').slice(-2), q = before.map(w => NUMW[w] || (/^\d{1,3}$/.test(w) ? Number(w) : 0)).filter(Boolean).pop() || 1;
            out.push({kind, qty: clamp(q, 1, 8)}); rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length); // un mot ne sert qu'une fois (« lit clos » n'est pas aussi un « lit »)
        }
        const qn = Number(String(quantity).replace(',', '.').match(/\d+/)?.[0]); if (out.length === 1 && qn > 0) out[0].qty = clamp(Math.round(qn), 1, 8);
        return out;
    }
    const ROOM_SYN = [['cuisine', 'salle commune', 'salle basse', 'chauffoir', 'foyer', 'maison'], ['chambre'], ['grenier', 'galetas', 'combles'], ['cave', 'cellier'], ['etable', 'ecurie', 'bergerie'], ['grange', 'fenil'], ['boutique', 'atelier', 'forge'], ['salon', 'salle', 'sejour'], ['bureau', 'cabinet']];
    /** la pièce de la maison qui correspond à la pièce nommée dans l'inventaire (rooms : [{id, name}]) ; null sinon */
    function matchRoom(text, rooms) {
        const t = norm(text).trim(); if (!t || !rooms?.length) return null;
        const named = rooms.map(r => [r, norm(r.name).trim()]).filter(x => x[1]);
        let hit = named.find(([, n]) => n === t) || named.find(([, n]) => t.includes(n) || n.includes(t)); if (hit) return hit[0];
        for (const grp of ROOM_SYN) { if (!grp.some(w => t.includes(w))) continue; hit = named.find(([, n]) => grp.some(w => n.includes(w))); if (hit) return hit[0]; }
        return null;
    }
    const polyArea = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
    /** ranger des meubles {w, d} dans une pièce (rangées le long du haut, puis vers le bas) : [{x, y}] (centres, cm) */
    function packItems(pts, list, {margin = 25, gap = 15} = {}) {
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
        let x = x0 + margin, y = y0 + margin, rowH = 0, extra = 0; const out = [];
        for (const it of list) {
            const w = Math.max(10, num(it.w, 60)), d = Math.max(10, num(it.d, 60));
            if (x + w > x1 - margin && x > x0 + margin) { x = x0 + margin; y += rowH + gap; rowH = 0; }
            let p = [x + w / 2, y + d / 2];
            if (y + d > y1 - margin || !inPoly(p[0], p[1], pts)) { p = [(x0 + x1) / 2 + (extra % 4) * 20, (y0 + y1) / 2 + Math.floor(extra / 4) * 20]; extra++; } // plus de place : au milieu, un peu décalés
            else { x += w + gap; rowH = Math.max(rowH, d); }
            out.push({x: Math.round(p[0]), y: Math.round(p[1])});
        }
        return out;
    }

    /* ═════════ 164 📋 des pièces d'après un recensement ═════════ */
    const FARM_RE = /cultivat|laboureu|agricult|fermier|metayer|journalier|vigneron|berger|bouvier|eleveu|meunier/, SHOP_RE = /boulang|forgeron|marechal|menuisier|charron|tisserand|cordonnier|tailleur|couturi|sabotier|tonnelier|epicier|aubergiste|cabaretier|boucher|marchand|commer|artisan|horloger|charpentier|macon/, SERV_RE = /domestique|servante|serviteur|valet|bonne\b|chambriere|garcon de ferme/;
    /** les pièces proposées : [{name, area (m²), hh (ménage, 1…), kind}] */
    function censusRooms({households = 1, people = 1, farm = false, shop = false, servants = 0} = {}) {
        const h = clamp(Math.round(num(households, 1)), 1, 8), n = clamp(Math.round(num(people, 1)), 1, 60), out = [];
        for (let i = 1; i <= h; i++) {
            const p = Math.floor(n / h) + (i <= n % h ? 1 : 0), sfx = h > 1 ? ` (${i18n('ménage {n}', {n: i})})` : '';
            out.push({name: i18n('Salle commune') + sfx, area: clamp(16 + 2 * p, 16, 34), hh: i, kind: 'common'});
            const ch = p <= 2 ? 1 : p <= 4 ? 2 : p <= 7 ? 3 : 4; for (let k = 1; k <= ch; k++) out.push({name: (ch > 1 ? i18n('Chambre {n}', {n: k}) : i18n('Chambre')) + sfx, area: 12, hh: i, kind: 'bed'});
        }
        if (num(servants) > 0) out.push({name: i18n('Chambre des domestiques'), area: 9, hh: 0, kind: 'bed'});
        if (shop) out.push({name: i18n('Atelier ou boutique'), area: 20, hh: 0, kind: 'shop'});
        if (farm) { out.push({name: i18n('Étable'), area: 30, hh: 0, kind: 'farm'}); out.push({name: i18n('Grange'), area: 40, hh: 0, kind: 'farm'}); }
        return out;
    }
    /** les pièces en une rangée (une longère) : murs (façade et arrière coupés à chaque cloison), pièces, portes et fenêtres ; cm */
    function censusPlan(rooms, {x0 = 0, y0 = 0, depth = 550, wallT = 20, id = uid} = {}) {
        const walls = [], out = [], openings = []; let x = x0; const W = (a, b) => { const w = {id: id('w'), a, b, t: wallT, mat: 'platre'}; walls.push(w); return w; };
        const xs = [x0]; rooms.forEach(r => { x += Math.max(250, Math.round(r.area * 10000 / depth / 10) * 10); xs.push(x); });
        rooms.forEach((r, i) => {
            const a = xs[i], b = xs[i + 1], front = W([a, y0 + depth], [b, y0 + depth]); W([b, y0], [a, y0]);
            out.push({id: id('r'), name: r.name, pts: [[a, y0], [b, y0], [b, y0 + depth], [a, y0 + depth]], floor: r.kind === 'farm' ? 'terre' : 'tomettes', ...(r.kind === 'common' ? {_hh: r.hh} : {})});
            if (r.kind === 'farm') openings.push({id: id('o'), type: 'door', wall: front.id, pos: .5, w: Math.min(250, b - a - 60), h: 260, style: 'grange'});
            else if (r.kind === 'common' || r.kind === 'shop') { openings.push({id: id('o'), type: 'door', wall: front.id, pos: .72, w: 90, h: 210}); openings.push({id: id('o'), type: 'window', wall: front.id, pos: .3, w: 100, h: 120, sill: 90}); }
            else openings.push({id: id('o'), type: 'window', wall: front.id, pos: .5, w: 90, h: 110, sill: 95});
            if (i > 0) { const part = W([a, y0], [a, y0 + depth]); if (r.kind !== 'farm' || rooms[i - 1].kind !== 'farm') openings.push({id: id('o'), type: 'door', wall: part.id, pos: .3, w: 80, h: 200}); }
        });
        W([x0, y0 + depth], [x0, y0]); W([x, y0], [x, y0 + depth]);
        return {walls, rooms: out, openings, width: x - x0, depth};
    }

    /* ═════════ ce qui suit a besoin du navigateur ═════════ */
    const CSS = `.hs5-pane{display:grid;gap:6px}.hs5-pane .button{justify-content:flex-start;text-align:left;white-space:normal;min-width:0}
.hs5-f{display:grid;gap:4px;margin:0 0 10px;min-width:0}.hs5-f>span{font-weight:600;font-size:13px}.hs5-f input:not([type=checkbox]):not([type=radio]),.hs5-f select{width:100%;min-width:0;box-sizing:border-box;border:2px solid var(--ink,#080808);border-radius:0;padding:6px 8px;font:inherit;background:var(--surface,#fff);color:inherit}
.hs5-box{border:2px solid var(--ink,#080808);border-radius:0;box-shadow:4px 4px 0 var(--blue,#055dff);padding:12px;background:var(--panel,#fff);color:var(--ink,#080808);min-width:0}
.hs5-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 8px}.hs5-row>*{min-width:0}.hs5-g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 12px}
.hs5-styles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:0 0 12px}.hs5-st{display:grid;gap:4px;border:2px solid var(--ink,#080808);border-radius:0;padding:8px;cursor:pointer;background:var(--panel,#fff);color:inherit;min-width:0}
.hs5-st:has(input:checked){box-shadow:4px 4px 0 var(--blue,#055dff);outline:2px solid var(--blue,#055dff)}.hs5-st input{position:absolute;opacity:0;pointer-events:none}
.hs5-st:has(input:focus-visible){outline:3px solid var(--blue,#055dff);outline-offset:2px}.hs5-sw{display:flex;height:30px;border:1px solid #000}.hs5-sw i{flex:1}.hs5-st b{font-size:12.5px;line-height:1.25;overflow-wrap:anywhere}
.hs5-muted{color:var(--muted,#6d6d6d);font-size:12.5px}.hs5-warn{border-left:4px solid #c77700;padding:6px 10px;background:rgba(199,119,0,.08);font-size:13px}
.hs5-tbl-wrap{max-height:44vh;overflow:auto;border:2px solid var(--ink,#080808)}.hs5-tbl{width:100%;border-collapse:collapse;font-size:13px}.hs5-tbl th,.hs5-tbl td{border-bottom:1px solid var(--line,#cfcfd4);padding:4px 6px;text-align:left;vertical-align:top}.hs5-tbl td:nth-child(2){overflow-wrap:anywhere;min-width:120px}.hs5-tbl select,.hs5-tbl input[type=number]{max-width:150px;min-width:0;border:2px solid var(--ink,#080808);border-radius:0;padding:3px 4px;font:inherit;background:var(--surface,#fff);color:inherit}
.hs5-bumps{display:grid;gap:6px;margin:0 0 8px;padding:0;list-style:none}.hs5-bumps li{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) auto;gap:4px 6px;align-items:end;border:2px solid var(--ink,#080808);padding:6px}.hs5-bumps label{display:grid;gap:4px;font-size:12px;min-width:0}.hs5-bumps input{width:100%;min-width:0;box-sizing:border-box}
.hs5-plan{width:100%;max-height:220px;border:2px solid var(--ink,#080808);background:#fff}.hs5-ppl{margin:0;padding-left:18px;font-size:13px;max-height:22vh;overflow:auto}
.hs5-qr{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start}.hs5-qrimg{width:160px;height:160px;border:2px solid var(--ink,#080808);background:#fff;display:flex;align-items:center;justify-content:center;flex:0 0 auto}.hs5-qrimg svg{width:150px;height:150px}
.hs5-area{left:12px;top:auto;bottom:12px;transform:none;display:flex;gap:6px;align-items:center;flex-wrap:wrap;max-width:calc(100% - 24px);pointer-events:auto;background:rgba(255,255,255,.95);color:#111;border:2px solid #000;box-shadow:3px 3px 0 #055dff;padding:6px 10px;border-radius:0;position:absolute;z-index:6;font:600 13px/1.3 system-ui,sans-serif}
.hs5-area button{font:inherit;font-weight:500;border:2px solid #000;border-radius:0;background:#f4f4f4;color:#111;padding:2px 8px;cursor:pointer}
@media (max-width:480px){.hs5-bumps li{grid-template-columns:repeat(2,minmax(0,1fr)) auto}.hs5-styles{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}}
[data-theme="dark"] .hs5-box,[data-theme="dark"] .hs5-st{border-color:#e6e6e6;background:#1f2228;color:#eee}[data-theme="dark"] .hs5-f input:not([type=checkbox]):not([type=radio]),[data-theme="dark"] .hs5-f select,[data-theme="dark"] .hs5-tbl select,[data-theme="dark"] .hs5-tbl input,[data-theme="dark"] .hs5-bumps li,[data-theme="dark"] .hs5-tbl-wrap{border-color:#e6e6e6;background:#15171b;color:#eee}`;
    const addCss = () => { if (!root.document || document.getElementById('hs5-css')) return; const st = document.createElement('style'); st.id = 'hs5-css'; st.textContent = CSS; document.head.appendChild(st); };
    const roNow = () => !!(root.document && (document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || root.LCNDA_GUEST));
    const guard = () => { if (roNow()) { toast(i18n('Mode consultation : la maison ne peut pas être changée ni exportée.'), 'error'); return false; } return true; };
    const dialog = o => ext.openDialog({eyebrow: i18n('MAISON'), ...o});
    const field = (label, html, cls = '') => `<label class="hs5-f ${cls}"><span>${esc(i18n(label))}</span>${html}</label>`;
    const opts = (list, cur) => list.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(cur) ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('');
    const safeName = n => (A()?.safeExportFilename ? A().safeExportFilename(String(n || 'maison').replace(/\.[a-z0-9]{2,4}$/i, ''), 'maison') : String(n || 'maison').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 80) || 'maison');
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
    const libOf = k => ext.houseLib?.libOf?.(k) || (ext.houseLib?.LIB || []).find(l => l[0] === k) || null;
    const itemOf = L => ext.houseLibUI?.itemOf?.(L) || {kind: L[0], w: L[3], d: L[4], h: L[5], color: L[6]};
    const colorField = (name, value) => { const el = UI().colorField?.({name, value}); if (el) return el; const i = document.createElement('input'); i.type = 'color'; i.name = name; i.value = value; return i; };
    /** changer la maison : une étape de l'historique et « ↶ Annuler » dans le message */
    const change = (ctx, label) => { ctx.commit(label); if (ctx.undoable) ctx.undoable(label); else toast(label, 'success'); };

    /* ─── 🏛 les façades ─── */
    function styleDialog(ctx) {
        if (!guard()) return; installMats(); const P = pref(), H = ctx.getH?.() || ctx.H, fc = cleanFacade(H.facade) || {}, cur = fc.style || P.style || 'pierre', st0 = STYLES.find(s => s.k === cur) || STYLES[0];
        const cf = {shut: colorField('shutColor', fc.shutColor || st0.shut), frame: colorField('frameColor', fc.frameColor || st0.frame), door: colorField('doorColor', fc.doorColor || st0.door)};
        const sw = s => `<span class="hs5-sw" aria-hidden="true"><i style="background:${s.color}"></i><i style="background:${s.roofColor}"></i><i style="background:${s.shut}"></i><i style="background:${s.frame}"></i></span>`;
        dialog({title: i18n('🏛 Façades et styles régionaux'), wide: true, submitLabel: i18n('Appliquer à toutes les façades'),
            body: `<p class="hs5-muted">${esc(i18n('Un style générique : le revêtement des faces extérieures de tous les murs, et si tu veux le toit, les volets, les encadrements et les appuis des fenêtres (vus en 3D). Les faces intérieures ne changent pas.'))}</p>
                <div class="hs5-styles" role="radiogroup" aria-label="${esc(i18n('Style'))}">${STYLES.map(s => `<label class="hs5-st">${sw(s)}<input type="radio" name="style" value="${s.k}" ${s.k === (STYLES.some(x => x.k === cur) ? cur : STYLES[0].k) ? 'checked' : ''}><b>${esc(i18n(s.label))}</b></label>`).join('')}</div>
                <div class="hs5-row"><label class="checkbox-line"><input type="checkbox" name="roof" checked> ${esc(i18n('Le toit aussi (sorte, couleur, pente)'))}</label><label class="checkbox-line"><input type="checkbox" name="shutters" ${P.shutters ? 'checked' : ''}> ${esc(i18n('Volets'))}</label><label class="checkbox-line"><input type="checkbox" name="frames" ${P.frames ? 'checked' : ''}> ${esc(i18n('Encadrements'))}</label><label class="checkbox-line"><input type="checkbox" name="sills" ${P.sills ? 'checked' : ''}> ${esc(i18n('Appuis de fenêtres'))}</label></div>
                <div class="hs5-g2"><span class="hs5-f"><span>${esc(i18n('Couleur des volets'))}</span><span data-hs5-c="shut"></span></span><span class="hs5-f"><span>${esc(i18n('Couleur des encadrements'))}</span><span data-hs5-c="frame"></span></span><span class="hs5-f"><span>${esc(i18n('Couleur de la porte'))}</span><span data-hs5-c="door"></span></span></div>
                <p class="hs5-muted">${esc(i18n('Six revêtements dessinés de plus sont dans la liste de chaque mur : granit, bardage en bois, galets roulés, pierre meulière, essentage d’ardoises, silex et brique.'))}</p>
                ${fc.style || fc.shutters || fc.frames ? `<button type="button" class="button small secondary" data-hs5-nodecor>${esc(i18n('Retirer volets et encadrements'))}</button>` : ''}`,
            onOpen: d => { Object.entries(cf).forEach(([k, el]) => d.querySelector(`[data-hs5-c="${k}"]`)?.appendChild(el));
                d.addEventListener('change', e => { if (e.target.name !== 'style') return; const s = STYLES.find(x => x.k === e.target.value); if (!s) return; [['shutColor', s.shut], ['frameColor', s.frame], ['doorColor', s.door]].forEach(([n, v]) => { const inp = d.querySelector(`[name="${n}"]`); if (inp) { inp.value = v; inp.dispatchEvent(new Event('input', {bubbles: true})); inp.dispatchEvent(new Event('change', {bubbles: true})); } }); });
                d.querySelector('[data-hs5-nodecor]')?.addEventListener('click', () => { const H2 = ctx.getH?.() || ctx.H; delete H2.facade; change(ctx, i18n('Volets et encadrements retirés')); d.close(); }); },
            onSubmit: f => { const k = f.querySelector('[name=style]:checked')?.value; if (!STYLES.some(s => s.k === k)) return false; const H2 = ctx.getH?.() || ctx.H;
                const o = {roof: f.elements.roof.checked, shutters: f.elements.shutters.checked, frames: f.elements.frames.checked, sills: f.elements.sills.checked, shutColor: f.elements.shutColor?.value, frameColor: f.elements.frameColor?.value, doorColor: f.elements.doorColor?.value};
                const n = applyStyle(H2, k, o); savePref({style: k, shutters: o.shutters, frames: o.frames, sills: o.sills});
                change(ctx, i18n('Style « {name} » : {n} faces extérieures', {name: i18n(STYLES.find(s => s.k === k).label), n})); }});
    }
    /** ⬚ décor en 3D (heritage-house3d.js, à chaque construction) : volets, encadrements, appuis ; puis le terrain */
    const tracked = new WeakMap(); // le sol de chaque vue 3D → les géométries ajoutées (libérées à la construction suivante et à la fermeture)
    function disposeTracked(key) { const l = key && tracked.get(key); if (!l) return; l.forEach(g => { try { g.dispose(); } catch (_) {} }); tracked.delete(key); }
    function decorate({T, group, H, floors, floorBase, mat, box, ground, live}) {
        if (!T || !group || !H) return; installMats();
        if (live && ground) disposeTracked(ground); const geos = [];
        const keep = m => { if (m?.geometry) geos.push(m.geometry); return m; };
        const fc = cleanFacade(H.facade);
        if (fc && (fc.shutters || fc.frames || fc.sills)) {
            let count = 0; const fm = mat(fc.frameColor, ''), sm = mat(fc.shutColor, 'lambris'), sill = mat('#cfc6b3', 'pierretaille');
            (floors || []).forEach(f => {
                const fg = new T.Group(); fg.position.y = floorBase(f); fg.userData.hs5 = 'facade';
                (f.openings || []).forEach(o => {
                    const w = (f.walls || []).find(q => q.id === o.wall); if (!w?.a || !w?.b || count > 600 || num(w.bulge)) return;
                    const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], L = Math.hypot(dx, dy); if (L < 20) return; const ux = dx / L, uy = dy / L, ang = Math.atan2(uy, ux), t = num(w.t, num(f.wallT, 20));
                    const c = [w.a[0] + dx * clamp(num(o.pos, .5), 0, 1), w.a[1] + dy * clamp(num(o.pos, .5), 0, 1)], ow = clamp(num(o.w, 90), 20, 800), win = o.type === 'window', y0 = win ? num(o.sill, 90) : 0, y1 = y0 + clamp(num(o.h, win ? 120 : 210), 20, 600), oh = y1 - y0;
                    exteriorSides(f, w).forEach(sd => {
                        count++; const sg = sd === 'l' ? 1 : -1, nx = -uy * sg, ny = ux * sg, face = t / 2;
                        const piece = (along, out, y, len, hgt, dep, m) => { const me = keep(box(len / 100, hgt / 100, dep / 100, m)); me.position.set((c[0] + ux * along + nx * out) / 100, y / 100, (c[1] + uy * along + ny * out) / 100); me.rotation.y = -ang; me.castShadow = true; me.userData.hs5 = 1; fg.add(me); };
                        const fw = 7;
                        if (fc.frames) { piece(0, face + 2, y1 + fw / 2, ow + 2 * fw, fw, 4, fm); piece(-(ow / 2 + fw / 2), face + 2, (y0 + y1) / 2, fw, oh, 4, fm); piece(ow / 2 + fw / 2, face + 2, (y0 + y1) / 2, fw, oh, 4, fm); }
                        if (win && fc.sills) piece(0, face + 6, y0 - 3, ow + 16, 6, 12, sill);
                        if (win && fc.shutters && ow <= 220) { const s2 = ow / 2, off2 = ow / 2 + (fc.frames ? fw : 0) + s2 / 2 + 1; [-1, 1].forEach(k => piece(k * off2, face + 2, (y0 + y1) / 2, s2, oh, 3, sm)); }
                        if (!win && fc.frames && o.style !== 'arche') piece(0, face + 1, 2, ow + 20, 4, 8, sill); // le seuil
                    });
                });
                if (fg.children.length) group.add(fg);
            });
        }
        const tr = cleanTerrain(H.terrain);
        if (ground) ground.visible = !(tr && tr.on);
        if (tr && tr.on) {
            const bx = houseBox(H), c = bx ? [(bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2] : [0, 0], size = tr.size, seg = clamp(Math.round(size / 1.5), 16, 128);
            const geo = new T.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position, uv = geo.attributes.uv;
            for (let i = 0; i < p.count; i++) { const x = p.getX(i) + c[0] / 100, z = p.getZ(i) + c[1] / 100; p.setXYZ(i, x, terrainHeight(tr, c, x * 100, z * 100, bx) / 100 - .06, z); uv.setXY(i, uv.getX(i) * size / 2, uv.getY(i) * size / 2); }
            geo.computeVertexNormals(); const gk = GROUNDS.find(g => g[0] === tr.kind) || GROUNDS[0];
            const m = keep(new T.Mesh(geo, mat(gk[2], tr.kind === 'pre' ? 'herbe' : tr.kind))); m.receiveShadow = true; m.userData.hs5 = 'terrain'; group.add(m);
            const gd = tr.garden;
            if (gd?.on) {
                const gx = c[0] + gd.x, gy = c[1] + gd.y, gw = gd.w, gdp = gd.d, gk2 = GARDENS.find(g => g[0] === gd.kind) || GARDENS[0], sx = clamp(Math.round(gw / 100), 1, 60), sz = clamp(Math.round(gdp / 100), 1, 60);
                const g2 = new T.PlaneGeometry(gw / 100, gdp / 100, sx, sz); g2.rotateX(-Math.PI / 2); const p2 = g2.attributes.position, uv2 = g2.attributes.uv;
                for (let i = 0; i < p2.count; i++) { const x = p2.getX(i) + gx / 100, z = p2.getZ(i) + gy / 100; p2.setXYZ(i, x, terrainHeight(tr, c, x * 100, z * 100, bx) / 100 - .04, z); uv2.setXY(i, uv2.getX(i) * gw / 120, uv2.getY(i) * gdp / 120); }
                g2.computeVertexNormals(); const gm = keep(new T.Mesh(g2, mat(gk2[2], gk2[3]))); gm.receiveShadow = true; gm.userData.hs5 = 'garden'; group.add(gm);
                if (gd.kind === 'potager') { const rm = mat('#4f3520', 'terre'); for (let k = 1; k * 80 < gdp && k < 40; k++) { const zz = gy - gdp / 2 + k * 80, r0 = keep(box(gw / 100 - .3, .08, .3, rm)); r0.position.set(gx / 100, terrainHeight(tr, c, gx, zz, bx) / 100, zz / 100); group.add(r0); } }
                if (gd.kind === 'verger') { const trunk = mat('#6a4a2a', 'bois'), leaf = mat('#4f7a3a', 'herbe'); let n = 0; for (let ix = 250; ix < gw && n < 24; ix += 500) for (let iz = 250; iz < gdp && n < 24; iz += 500) { n++; const x = gx - gw / 2 + ix, z = gy - gdp / 2 + iz, h0 = terrainHeight(tr, c, x, z, bx) / 100, tk = keep(box(.18, 1.6, .18, trunk)); tk.position.set(x / 100, h0 + .8, z / 100); group.add(tk); const cr = keep(new T.Mesh(new T.SphereGeometry(1.1, 12, 8), leaf)); cr.position.set(x / 100, h0 + 2.2, z / 100); cr.castShadow = true; group.add(cr); } }
                if (gd.hedge) { const hm = mat('#3f6b35', 'herbe'), edge = (ax, az, bx2, bz) => { const L = Math.hypot(bx2 - ax, bz - az), n = clamp(Math.ceil(L / 200), 1, 60); for (let k = 0; k < n; k++) { const tt = (k + .5) / n, x = ax + (bx2 - ax) * tt, z = az + (bz - az) * tt, hb = keep(box(L / n / 100, 1.1, .5, hm)); hb.position.set(x / 100, terrainHeight(tr, c, x, z, bx) / 100 + .5, z / 100); hb.rotation.y = -Math.atan2(bz - az, bx2 - ax); hb.castShadow = true; group.add(hb); } };
                    const X0 = gx - gw / 2, X1 = gx + gw / 2, Z0 = gy - gdp / 2, Z1 = gy + gdp / 2; edge(X0, Z0, X1, Z0); edge(X1, Z0, X1, Z1); edge(X1, Z1, X0, Z1); edge(X0, Z1, X0, Z0); }
            }
        }
        if (live && ground && geos.length) tracked.set(ground, geos);
    }

    /* ─── ⛰ le terrain ─── */
    function terrainDialog(ctx) {
        if (!guard()) return; const H0 = ctx.getH?.() || ctx.H, t = cleanTerrain(H0.terrain) || cleanTerrain({on: true, size: 80}); let bumps = t.bumps.map(b => ({...b})); const g = t.garden || {on: false, x: 0, y: 900, w: 1200, d: 800, kind: 'potager', hedge: true};
        const m = v => fmt(v / 100, 1).replace(',', '.');
        const rows = () => bumps.map((b, i) => `<li><label>${esc(i18n('X (m)'))}<input type="number" step="0.5" data-hs5-b="${i}:x" value="${m(b.x)}"></label><label>${esc(i18n('Y (m)'))}<input type="number" step="0.5" data-hs5-b="${i}:y" value="${m(b.y)}"></label><label>${esc(i18n('Rayon (m)'))}<input type="number" step="0.5" min="0.5" max="50" data-hs5-b="${i}:r" value="${m(b.r)}"></label><label>${esc(i18n('Hauteur (m)'))}<input type="number" step="0.1" min="-8" max="8" data-hs5-b="${i}:h" value="${m(b.h)}"></label><button type="button" class="icon-button" data-hs5-bdel="${i}" aria-label="${esc(i18n('Retirer'))}" title="${esc(i18n('Retirer'))}">×</button></li>`).join('') || `<li class="hs5-muted" style="display:block">${esc(i18n('Aucune bosse ni aucun creux.'))}</li>`;
        dialog({title: i18n('⛰ Terrain, pente et jardin'), wide: true, submitLabel: i18n('Appliquer au terrain'),
            body: `<label class="checkbox-line"><input type="checkbox" name="on" ${t.on ? 'checked' : ''}> ${esc(i18n('Montrer le terrain en 3D (sinon : un sol plat)'))}</label>
                <div class="hs5-g2">${field('Sol', `<select name="kind">${opts(GROUNDS.map(x => [x[0], x[1]]), t.kind)}</select>`)}${field('Côté du terrain (m)', `<input type="number" name="size" min="20" max="300" step="5" value="${t.size}">`)}
                ${field('Pente (%)', `<input type="number" name="slope" min="0" max="60" step="0.5" value="${t.slope}">`)}${field('Sens de la descente (°, 0 = vers le haut du plan, 90 = vers la droite)', `<input type="number" name="dir" min="0" max="359" step="5" value="${t.dir}">`)}</div>
                <div class="hs5-row"><button type="button" class="button small secondary" data-hs5-relief>${esc(i18n('⛰ Pente d’après la carte du relief de l’app'))}</button><span class="hs5-muted" data-hs5-rout aria-live="polite">${esc(t.note || '')}</span></div>
                <p class="hs5-muted">${esc(i18n('Bosses et creux : leur centre est compté depuis le milieu de la maison ; la maison reste posée sur une plateforme plate.'))}</p>
                <ul class="hs5-bumps" data-hs5-bumps>${rows()}</ul><button type="button" class="button small secondary" data-hs5-badd>${esc(i18n('＋ Une bosse ou un creux'))}</button>
                <fieldset class="hs5-box" style="margin-top:12px"><legend>${esc(i18n('Jardin'))}</legend><label class="checkbox-line"><input type="checkbox" name="gon" ${g.on ? 'checked' : ''}> ${esc(i18n('Un jardin à côté de la maison'))}</label>
                <div class="hs5-g2">${field('Sorte', `<select name="gkind">${opts(GARDENS.map(x => [x[0], x[1]]), g.kind)}</select>`)}${field('Largeur (m)', `<input type="number" name="gw" min="1" max="60" step="0.5" value="${m(g.w)}">`)}${field('Profondeur (m)', `<input type="number" name="gd" min="1" max="60" step="0.5" value="${m(g.d)}">`)}
                ${field('Décalage X (m)', `<input type="number" name="gx" step="0.5" value="${m(g.x)}">`)}${field('Décalage Y (m)', `<input type="number" name="gy" step="0.5" value="${m(g.y)}">`)}</div><label class="checkbox-line"><input type="checkbox" name="hedge" ${g.hedge ? 'checked' : ''}> ${esc(i18n('Une haie autour'))}</label></fieldset>`,
            onOpen: d => {
                const list = d.querySelector('[data-hs5-bumps]');
                d.addEventListener('input', e => { const k = e.target.dataset.hs5B; if (!k) return; const [i, f] = k.split(':'); if (bumps[Number(i)]) bumps[Number(i)][f] = num(e.target.value) * 100; });
                d.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return;
                    if (b.hasAttribute('data-hs5-badd')) { if (bumps.length >= MAX_BUMPS) return toast(i18n('{n} bosses ou creux au plus.', {n: MAX_BUMPS}), 'error'); bumps.push({x: 1200, y: -800, r: 600, h: 150}); list.innerHTML = rows(); }
                    if (b.dataset.hs5Bdel !== undefined) { bumps.splice(Number(b.dataset.hs5Bdel), 1); list.innerHTML = rows(); }
                    if (b.hasAttribute('data-hs5-relief')) await reliefFill(ctx, d); });
            },
            onSubmit: f => { const H2 = ctx.getH?.() || ctx.H;
                H2.terrain = cleanTerrain({on: f.elements.on.checked, kind: f.elements.kind.value, size: f.elements.size.value, slope: f.elements.slope.value, dir: f.elements.dir.value, bumps, note: f.querySelector('[data-hs5-rout]')?.textContent || '',
                    garden: {on: f.elements.gon.checked, kind: f.elements.gkind.value, w: num(f.elements.gw.value) * 100, d: num(f.elements.gd.value) * 100, x: num(f.elements.gx.value) * 100, y: num(f.elements.gy.value) * 100, hedge: f.elements.hedge.checked}});
                change(ctx, i18n('Terrain changé')); if (H2.terrain.on && !ctx.view3d?.()) ctx.toggle3d?.(true); }});
    }
    /** ⛰ la pente générale autour du lieu de la maison : la grille du relief installée dans l'app (lib/cartes_outils.php), jamais Internet */
    async function reliefFill(ctx, d) {
        const out = d.querySelector('[data-hs5-rout]'), geo = ctx.geo?.(); if (!geo) { out.textContent = i18n('Le lieu de la maison n’a pas de coordonnées : choisis un lieu placé sur la carte (onglet Maison).'); return; }
        out.textContent = i18n('Lecture de la carte du relief…'); const k = .03;
        let r; try { r = await A().api('cartes_outils', {op: 'relief', s: geo.lat - k, n: geo.lat + k, w: geo.lon - k * 1.4, e: geo.lon + k * 1.4, size: 16}); } catch (e) { out.textContent = e.message; return; }
        if (!r.installed) { out.textContent = i18n('La carte du relief n’est pas installée dans l’app : la pente reste à régler à la main.'); return; }
        const s = reliefSlope(r); if (!s) { out.textContent = i18n('Pas d’altitude connue autour de ce lieu.'); return; }
        const north = num((ctx.getH?.() || ctx.H).sun?.north, 0), dir = Math.round(((s.bearing - north) % 360 + 360) % 360);
        d.querySelector('[name=slope]').value = String(Math.min(60, s.slope)); d.querySelector('[name=dir]').value = String(dir);
        out.textContent = i18n('Carte du relief de l’app (grille d’environ 900 m) : pente générale {p} %, altitudes {a} à {b} m. Ce n’est pas la pente exacte du terrain.', {p: fmt(s.slope, 1), a: Math.round(s.min), b: Math.round(s.max)});
    }

    /* ─── 📐 mesurer une surface dans la vue 3D ─── */
    const mounts = new WeakMap();
    function mount3d({T, box2, bar, el, cam, scene, ground, house}) {
        if (!T || !box2 || !el || !root.document) return null; addCss(); installMats();
        const ac = new AbortController(), sig = {signal: ac.signal}, st = {on: false, pts: [], objs: []};
        let btn = bar?.querySelector('[data-h3v5="area"]');
        if (bar && !btn) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'button small secondary'; btn.dataset.h3v5 = 'area'; btn.title = i18n('Des clics autour d’une surface (sol, mur, toit, terrain) : sa surface et son périmètre'); btn.textContent = i18n('📐 Surface'); const m0 = bar.querySelector('[data-h3="measure"]'); if (m0) m0.after(btn); else bar.appendChild(btn); }
        const lab = document.createElement('div'); lab.className = 'hs5-area'; lab.hidden = true; lab.setAttribute('aria-live', 'polite'); box2.appendChild(lab);
        const dotM = new T.MeshBasicMaterial({color: '#055dff', depthTest: false}), lineM = new T.LineBasicMaterial({color: '#055dff', depthTest: false}), fillM = new T.MeshBasicMaterial({color: '#055dff', transparent: true, opacity: .22, depthTest: false, side: T.DoubleSide});
        const ray = new T.Raycaster(), ndc = new T.Vector2();
        const clearObjs = () => { st.objs.forEach(o => { scene.remove(o); o.geometry?.dispose?.(); }); st.objs = []; };
        const info = () => { const P = st.pts.map(p => [p.x, p.y, p.z]); return {on: st.on, n: P.length, area: polyArea3(P), perim: polyPerim3(P, P.length > 2)}; };
        function paint() {
            clearObjs(); const add = o => { o.renderOrder = 12; scene.add(o); st.objs.push(o); };
            st.pts.forEach(p => { const s = new T.Mesh(new T.SphereGeometry(.05, 10, 8), dotM); s.position.copy(p); add(s); });
            if (st.pts.length > 1) add(new (st.pts.length > 2 ? T.LineLoop : T.Line)(new T.BufferGeometry().setFromPoints(st.pts), lineM));
            if (st.pts.length > 2) { const pos = []; for (let i = 1; i + 1 < st.pts.length; i++) [st.pts[0], st.pts[i], st.pts[i + 1]].forEach(p => pos.push(p.x, p.y, p.z)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); add(new T.Mesh(g, fillM)); }
            const r = info();
            lab.hidden = !st.on; lab.innerHTML = `<span data-hs5-aout>${st.pts.length < 3 ? esc(i18n('📐 Surface : clique au moins trois points ({n} pour l’instant).', {n: st.pts.length})) : esc(i18n('📐 Surface : {a} m² · périmètre {p} m · {n} points', {a: fmt(r.area), p: fmt(r.perim), n: st.pts.length}))}</span>${st.pts.length ? `<button type="button" data-hs5-a="pop">${esc(i18n('↶ Dernier point'))}</button><button type="button" data-hs5-a="clear">${esc(i18n('× Effacer'))}</button>` : ''}`;
        }
        const hitAt = (cx, cy) => { const r = el.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
            const hs = ray.intersectObjects([house(), ground].filter(o => o && o.visible !== false), true).filter(h => h.object.isMesh && !h.object.isSprite && h.object.visible !== false); return hs[0]?.point || null; };
        const addAt = (cx, cy) => { if (st.pts.length >= 64) { toast(i18n('64 points au plus.'), 'error'); return false; } const p = hitAt(cx, cy); if (!p) return false; st.pts.push(p.clone()); paint(); return true; };
        const setOn = on => { st.on = !!on; btn?.classList.toggle('is-on', st.on); el.style.cursor = st.on ? 'crosshair' : ''; if (st.on) { const m0 = bar?.querySelector('[data-h3="measure"].is-on'); m0?.click(); } else { st.pts = []; } paint(); };
        btn?.addEventListener('click', () => setOn(!st.on), sig);
        bar?.querySelector('[data-h3="measure"]')?.addEventListener('click', () => { if (st.on) setOn(false); }, sig);
        let down = null;
        el.addEventListener('pointerdown', e => { down = {x: e.clientX, y: e.clientY, b: e.button}; }, sig);
        el.addEventListener('pointerup', e => { const d0 = down; down = null; if (!st.on || !d0 || d0.b !== 0 || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) >= 5) return; addAt(e.clientX, e.clientY); }, sig);
        lab.addEventListener('click', e => { const b = e.target.closest('[data-hs5-a]'); if (!b) return; if (b.dataset.hs5A === 'pop') st.pts.pop(); else st.pts = []; paint(); }, sig);
        document.addEventListener('keydown', e => { if (!st.on || !box2.isConnected || e.target.closest?.('input, textarea, select')) return; if (e.key === 'Backspace') { e.preventDefault(); st.pts.pop(); paint(); } }, sig);
        const api = {addAt, info, setOn, clear: () => { st.pts = []; paint(); }};
        mounts.set(box2, {api, ac, clearObjs, lab, btn, el, ground, dispose: () => { dotM.dispose(); lineM.dispose(); fillM.dispose(); }});
        H5.area3d = api; return api;
    }
    function unmount3d(box2) {
        const m = mounts.get(box2); if (!m) return; m.ac.abort(); m.clearObjs(); m.dispose(); m.lab.remove(); m.btn?.classList.remove('is-on'); if (m.el) m.el.style.cursor = '';
        disposeTracked(m.ground); mounts.delete(box2); if (H5.area3d === m.api) H5.area3d = null;
    }

    /* ─── 🧊 export GLB et OBJ ─── */
    async function exportRun(ctx, kind, filename = '') {
        if (!guard()) return null; if (!ext.house3d?.buildHouse) throw new Error(i18n('Vue 3D indisponible.'));
        const H = ctx.getH?.() || ctx.H, base = safeName(filename || ctx.name || 'maison');
        const {T, group} = await ext.house3d.buildHouse(H); let parts;
        try { parts = collectParts(group, T); } finally { group.traverse(o => { if (o.isMesh || o.isLine) o.geometry?.dispose?.(); }); }
        const verts = parts.reduce((s, p) => s + p.pos.length / 3, 0), tris = parts.reduce((s, p) => s + p.idx.length / 3, 0);
        if (kind === 'glb') { const bytes = writeGLB(parts); download(new Blob([bytes], {type: 'model/gltf-binary'}), `${base}.glb`); H5.lastExport = {kind, verts, tris, bytes: bytes.length, parts: parts.length}; }
        else { const r = writeOBJ(parts, {mtl: `${base}.mtl`}); download(new Blob([r.obj], {type: 'text/plain'}), `${base}.obj`); setTimeout(() => download(new Blob([r.mtl], {type: 'text/plain'}), `${base}.mtl`), 350); H5.lastExport = {kind, verts, tris, bytes: r.obj.length, parts: parts.length}; }
        toast(i18n('Maison exportée en 3D : {n} triangles.', {n: tris}), 'success'); return H5.lastExport;
    }
    const exportFormats = ctx => [
        {id: 'glb', label: i18n('🧊 GLB (3D)'), hint: i18n('toute la maison en 3D, pour Blender, un visualiseur, l’impression 3D'), ext: 'glb', quality: false, run: async o => { await exportRun(ctx, 'glb', o.filename); }},
        {id: 'obj', label: i18n('🧊 OBJ et MTL (3D)'), hint: i18n('toute la maison en 3D, deux fichiers (formes et couleurs)'), ext: 'obj', quality: false, run: async o => { await exportRun(ctx, 'obj', o.filename); }}];

    /* ─── 🛋 meubler d'après un inventaire ─── */
    function openInventory(id) { const S = A()?.state; if (!S) return; S.listType = 'probate'; S.hEdit = {list: 'probate', id: Number(id)}; A().setModule?.('listes'); }
    async function invDialog(ctx) {
        if (!guard()) return; let data; try { data = await A().api('maison_v5b', {op: 'inventories'}); } catch (e) { return toast(e.message, 'error'); }
        const invs = (data.inventories || []).filter(v => v.items?.length);
        if (!invs.length) return toast(i18n('Aucun inventaire après décès avec des objets : saisis-en un d’abord (Listes → Inventaires après décès).'), 'error');
        const F = ctx.F ? ctx.F() : (ctx.getH?.() || ctx.H).floors[0], rooms = (F.rooms || []).filter(r => !r.void && r.pts?.length > 2), big = [...rooms].sort((a, b) => polyArea(b.pts) - polyArea(a.pts))[0];
        const kinds = [...new Set(FURN.map(x => x[1]))].filter(k => libOf(k)), kindOpts = cur => kinds.map(k => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(i18n(libOf(k)[1]))}</option>`).join('');
        const roomOpts = cur => `<option value="">${esc(i18n('— la plus grande pièce —'))}</option>` + rooms.map(r => `<option value="${esc(r.id)}" ${r.id === cur ? 'selected' : ''}>${esc(r.name || i18n('Pièce'))}</option>`).join('');
        const label = v => [v.person || i18n('Inventaire'), v.date || v.year, v.place].filter(Boolean).join(' · ') + (v.hidden ? ' 🔒' : '');
        let cur = invs[0], rows = [];
        const build = () => { rows = []; cur.items.forEach((it, i) => { if (SKIP_CATS.has(it.category)) return; matchFurniture(it.description, it.quantity).forEach(m => { if (!libOf(m.kind) || rows.length >= 200) return; rows.push({i, desc: it.description, room: it.room, kind: m.kind, qty: m.qty, roomId: (matchRoom(it.room, rooms) || {}).id || ''}); }); }); };
        const table = () => rows.length ? `<div class="hs5-tbl-wrap"><table class="hs5-tbl"><thead><tr><th></th><th>${esc(i18n('Dans l’inventaire'))}</th><th>${esc(i18n('Meuble'))}</th><th>${esc(i18n('Nombre'))}</th><th>${esc(i18n('Pièce'))}</th></tr></thead><tbody>${rows.map((r, k) => `<tr><td><input type="checkbox" data-hs5-on="${k}" checked aria-label="${esc(i18n('Poser', {ctx: 'maison'}))}"></td><td>${esc(r.desc)}${r.room ? `<br><small class="hs5-muted">${esc(r.room)}</small>` : ''}</td><td><select data-hs5-k="${k}" aria-label="${esc(i18n('Meuble'))}">${kindOpts(r.kind)}</select></td><td><input type="number" min="1" max="8" data-hs5-q="${k}" value="${r.qty}" aria-label="${esc(i18n('Nombre'))}"></td><td><select data-hs5-r="${k}" aria-label="${esc(i18n('Pièce'))}">${roomOpts(r.roomId)}</select></td></tr>`).join('')}</tbody></table></div>`
            : `<p class="hs5-warn">${esc(i18n('Aucun meuble reconnu dans cet inventaire (lits, armoires, tables, coffres, chaises…).'))}</p>`;
        build();
        dialog({title: i18n('🛋 Meubler d’après un inventaire après décès'), wide: true, submitLabel: i18n('Poser les meubles'),
            body: `${field('Inventaire', `<select name="inv">${invs.map(v => `<option value="${v.id}">${esc(label(v))}</option>`).join('')}</select>`)}
                <div class="hs5-row"><button type="button" class="button small secondary" data-hs5-open>${esc(i18n('↗ Ouvrir l’inventaire'))}</button><span class="hs5-muted">${esc(i18n('Des meubles génériques, posés dans les pièces de l’étage affiché ; chacun garde la ligne de l’inventaire d’où il vient.'))}</span></div>
                <div data-hs5-rows>${table()}</div>`,
            onOpen: d => { d.addEventListener('change', e => { if (e.target.name === 'inv') { cur = invs.find(v => v.id === Number(e.target.value)) || invs[0]; build(); d.querySelector('[data-hs5-rows]').innerHTML = table(); } });
                d.querySelector('[data-hs5-open]').addEventListener('click', () => { const id = cur.id; d.close(); ctx.leave ? ctx.leave(() => openInventory(id)) : openInventory(id); }); },
            onSubmit: f => {
                const pick = rows.map((r, k) => ({...r, on: f.querySelector(`[data-hs5-on="${k}"]`)?.checked, kind: f.querySelector(`[data-hs5-k="${k}"]`)?.value || r.kind, qty: clamp(Math.round(num(f.querySelector(`[data-hs5-q="${k}"]`)?.value, r.qty)), 1, 8), roomId: f.querySelector(`[data-hs5-r="${k}"]`)?.value ?? r.roomId})).filter(r => r.on && libOf(r.kind));
                if (!pick.length) { toast(i18n('Rien à poser : coche au moins un meuble.'), 'error'); return false; }
                const fl = ctx.F ? ctx.F() : (ctx.getH?.() || ctx.H).floors[0], src = cur.hidden ? i18n('Inventaire après décès ({date})', {date: cur.date || cur.year || '?'}) : i18n('Inventaire après décès de {name} ({date})', {name: cur.person, date: cur.date || cur.year || '?'});
                const byRoom = new Map(); pick.forEach(r => { const rm = rooms.find(x => x.id === r.roomId) || big || null, key = rm ? rm.id : ''; if (!byRoom.has(key)) byRoom.set(key, {rm, list: []}); for (let q = 0; q < r.qty; q++) { const L = libOf(r.kind); byRoom.get(key).list.push({...itemOf(L), note: `« ${String(r.desc).slice(0, 200)} » — ${src}`.slice(0, 600), probate: cur.id}); } });
                let n = 0; byRoom.forEach(({rm, list}) => { const box0 = houseBox({floors: [fl]}), pts = rm ? rm.pts : box0 ? [[box0[0], box0[1]], [box0[2], box0[1]], [box0[2], box0[3]], [box0[0], box0[3]]] : [[0, 0], [600, 0], [600, 500], [0, 500]];
                    packItems(pts, list).forEach((p, k) => { fl.items = fl.items || []; fl.items.push({id: uid('i'), rot: 0, ...list[k], x: p.x, y: p.y}); n++; }); });
                change(ctx, i18n('{n} meubles posés d’après l’inventaire', {n})); return true; }});
    }

    /* ─── 📋 des pièces d'après un recensement ─── */
    const planSvgOf = (plan, w = 600) => { const W = Math.max(1, plan.width), D = Math.max(1, plan.depth), k = (w - 20) / W, h = D * k + 20;
        return `<svg class="hs5-plan" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${Math.round(h)}" role="img" aria-label="${esc(i18n('Plan proposé'))}"><rect width="100%" height="100%" fill="#fff"/>${plan.rooms.map(r => { const x = (r.pts[0][0] - plan.rooms[0].pts[0][0]) * k + 10, wd = (r.pts[1][0] - r.pts[0][0]) * k; return `<rect x="${x}" y="10" width="${wd}" height="${D * k}" fill="#f4efe4" stroke="#111" stroke-width="2"/><text x="${x + wd / 2}" y="${10 + D * k / 2}" font-size="${clamp(wd / 9, 7, 13)}" text-anchor="middle" font-family="system-ui,sans-serif" fill="#111">${esc(r.name)}</text>`; }).join('')}</svg>`; };
    async function censusDialog(ctx) {
        if (!guard()) return; const H = ctx.getH?.() || ctx.H, linked = (H.meta?.census || []).filter(c => Number(c?.id) > 0), P = root.LCNDA_PICKER || A();
        let info = null, plan = null;
        const membersHtml = () => !info ? '' : `<p><b>${esc(i18n('Recensement {year}', {year: info.year || '?'}))}</b>${info.place ? ` · ${esc(info.place)}` : ''}${info.address ? ` · ${esc(info.address)}` : ''} — ${esc(i18n('{p} personnes, {h} ménages au même domicile', {p: info.people, h: info.households}))}</p>
            <ul class="hs5-ppl">${info.members.map(m => `<li>${m.name ? esc(m.name) : esc(i18n('Une personne (nom non affiché)'))}${m.hidden && m.name ? ` 🔒 <small class="hs5-muted">${esc(i18n('vivante ou confidentielle : jamais inscrite dans la maison'))}</small>` : ''}${m.position ? ` · <small>${esc(m.position)}</small>` : ''}${m.occupation ? ` · <small>${esc(m.occupation)}</small>` : ''}</li>`).join('')}</ul>`;
        const repaint = d => { const f = d.querySelector('form'); if (!info) { d.querySelector('[data-hs5-cprev]').innerHTML = ''; return; }
            const rooms = censusRooms({households: f.elements.hh.value, people: f.elements.ppl.value, farm: f.elements.farm.checked, shop: f.elements.shop.checked, servants: f.elements.serv.checked ? 1 : 0}); plan = censusPlan(rooms, {wallT: num(ctx.F?.()?.wallT, 20)});
            d.querySelector('[data-hs5-cprev]').innerHTML = `${planSvgOf(plan)}<p class="hs5-muted">${esc(i18n('{n} pièces, {w} × {d} m : une proposition, à reprendre à la main.', {n: rooms.length, w: fmt(plan.width / 100, 1), d: fmt(plan.depth / 100, 1)}))}</p>`; };
        const load = async (d, id) => { const out = d.querySelector('[data-hs5-cinfo]'); out.textContent = i18n('Lecture du recensement…');
            try { info = await A().api('maison_v5b', {op: 'census', id}); } catch (e) { info = null; out.textContent = e.message; return repaint(d); }
            const f = d.querySelector('form'), occ = info.members.map(m => norm(`${m.occupation} ${m.position}`)).join(' | ');
            f.elements.hh.value = String(info.households); f.elements.ppl.value = String(Math.max(1, info.people)); f.elements.farm.checked = FARM_RE.test(occ); f.elements.shop.checked = SHOP_RE.test(occ); f.elements.serv.checked = SERV_RE.test(occ);
            out.innerHTML = membersHtml(); repaint(d); };
        dialog({title: i18n('📋 Des pièces d’après un recensement'), wide: true, submitLabel: i18n('Ajouter ces pièces au plan'),
            body: `${linked.length ? `<div class="hs5-row" role="radiogroup" aria-label="${esc(i18n('Recensement'))}">${linked.map((c, i) => `<label class="checkbox-line"><input type="radio" name="cid" value="${Number(c.id)}" ${i === 0 ? 'checked' : ''}> 📋 ${esc(c.short || c.label || i18n('Recensement'))}</label>`).join('')}</div>` : `<p class="hs5-muted">${esc(i18n('Aucun recensement n’est rattaché à cette maison : choisis-en un.'))}</p>`}
                <div class="h-pk-solo" data-hs5-cpk>${P?.pickerField ? `<span class="pk-lab">${esc(i18n('Un autre recensement'))}</span>${P.pickerField({name: 'hs5_census', kind: 'census', allowCreate: false})}` : ''}</div>
                <div data-hs5-cinfo aria-live="polite"></div>
                <div class="hs5-g2">${field('Ménages', '<input type="number" name="hh" min="1" max="8" value="1">')}${field('Personnes', '<input type="number" name="ppl" min="1" max="60" value="1">')}</div>
                <div class="hs5-row"><label class="checkbox-line"><input type="checkbox" name="farm"> ${esc(i18n('Une ferme (étable, grange)'))}</label><label class="checkbox-line"><input type="checkbox" name="shop"> ${esc(i18n('Un atelier ou une boutique'))}</label><label class="checkbox-line"><input type="checkbox" name="serv"> ${esc(i18n('Des domestiques'))}</label></div>
                <div data-hs5-cprev></div><button type="button" class="button small secondary" data-hs5-clay>${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button>`,
            onOpen: d => { d.addEventListener('input', e => { if (['hh', 'ppl'].includes(e.target.name)) repaint(d); }); d.addEventListener('change', e => { if (e.target.name === 'cid') load(d, Number(e.target.value)); else if (['farm', 'shop', 'serv'].includes(e.target.name)) repaint(d); });
                d.addEventListener('picker-change', e => { const it = e.detail?.item || (Array.isArray(e.detail?.items) ? e.detail.items[0] : null); if (Number(it?.id)) { d.querySelectorAll('[name=cid]').forEach(r => { r.checked = false; }); load(d, Number(it.id)); } });
                d.querySelector('[data-hs5-clay]').addEventListener('click', () => { if (!plan) return toast(i18n('Choisis d’abord un recensement.'), 'error'); svgToLayout(planSvgOf(plan, 900), i18n('Plan proposé d’après le recensement {year}', {year: info?.year || ''}), ctx.name); });
                if (linked.length) load(d, Number(linked[0].id)); },
            onSubmit: () => {
                if (!info || !plan) { toast(i18n('Choisis d’abord un recensement.'), 'error'); return false; }
                const H2 = ctx.getH?.() || ctx.H, fl = ctx.F ? ctx.F() : H2.floors[0], b = houseBox({floors: [fl]}), dx = b ? b[2] + 300 : 0, dy = b ? b[1] : 0;
                const shift = pt => [pt[0] + dx, pt[1] + dy];
                // les habitants : seulement ceux qui ont une fiche et ne sont pas cachés (vivants, confidentiels) ; un ménage commence à chaque « chef »
                let hh = 1; const byHh = new Map(); info.members.forEach((m, i) => { if (i > 0 && /chef|m[ée]nage|head/i.test(m.position || '')) hh++; if (m.hidden || !m.pid || !m.name) return; const k = Math.min(hh, Math.max(...plan.rooms.map(r => r._hh || 0), 1)); if (!byHh.has(k)) byHh.set(k, []); byHh.get(k).push({id: m.pid, label: m.name.slice(0, 200), role: (m.position || '').slice(0, 80), years: String(info.year || '')}); });
                fl.walls = fl.walls || []; fl.rooms = fl.rooms || []; fl.openings = fl.openings || [];
                plan.walls.forEach(w => fl.walls.push({...w, a: shift(w.a), b: shift(w.b)}));
                plan.rooms.forEach(r => { const {_hh, ...rest} = r; fl.rooms.push({...rest, pts: r.pts.map(shift), ...(_hh && byHh.get(_hh)?.length ? {people: byHh.get(_hh).slice(0, 30)} : {})}); });
                plan.openings.forEach(o => fl.openings.push({...o}));
                H2.meta = H2.meta || {}; H2.meta.census = Array.isArray(H2.meta.census) ? H2.meta.census : [];
                if (!H2.meta.census.some(c => Number(c.id) === info.id)) H2.meta.census.push({id: info.id, label: `${i18n('Recensement {year}', {year: info.year})}${info.place ? ` · ${info.place}` : ''}${info.address ? ` · ${info.address}` : ''}`.slice(0, 200), short: `${info.year}${info.place ? ` · ${info.place}` : ''}`.slice(0, 120), pid: 0});
                change(ctx, i18n('{n} pièces ajoutées d’après le recensement {year}', {n: plan.rooms.length, year: info.year})); return true; }});
    }

    /* ─── ▦ QR code et 📐 atelier de mise en page ─── */
    function qrCanvas(text, px = 8, quiet = 4, dark = '#000000') {
        const q = ext.qr.encode(text), n = q.size + quiet * 2, c = document.createElement('canvas'); c.width = c.height = n * px; const g = c.getContext('2d');
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = dark; q.modules.forEach((row, y) => row.forEach((on, x) => { if (on) g.fillRect((x + quiet) * px, (y + quiet) * px, px, px); })); return c;
    }
    /** 📐 une image (plan, vue 3D, QR) dans l'atelier de mise en page, avec un titre et une légende modifiables */
    function toLayout(src, title, caption) {
        const K = ext.layoutKit; if (!K?.openEditor) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; }
        const th = (K.THEMES || [])[0], doc = K.themeDoc(th, K.defaults?.().size); doc.title = title; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
        const pg = {id: K.nid('p'), master, items: []}; doc.pages.push(pg); const b = K.box(doc, 0), side = Math.min(b.w, b.h - 40);
        pg.items.push(K.textItem({x: b.x, y: b.y, w: b.w, h: 14, html: `<p data-ps="ps-chapter">${esc(title)}</p>`, name: i18n('Titre')}));
        pg.items.push(K.shapeItem('frame', {x: b.x + (b.w - side) / 2, y: b.y + 18, w: side, h: side, src, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: title}));
        pg.items.push(K.textItem({x: b.x, y: b.y + 22 + side, w: b.w, h: 14, html: `<p data-ps="ps-caption">${esc(caption || '')}</p>`, name: i18n('Légende')}));
        Promise.resolve(K.openEditor({id: 0, name: String(title).slice(0, 160), doc})).catch(e => toast(e.message, 'error')); return true;
    }
    const svgToPng = svg => new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1800 / Math.max(im.naturalWidth || 800, im.naturalHeight || 600)) || 1, c = document.createElement('canvas'); c.width = Math.max(1, Math.round((im.naturalWidth || 800) * k)); c.height = Math.max(1, Math.round((im.naturalHeight || 600) * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); }; im.onerror = () => ko(new Error(i18n('Image illisible.'))); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    async function svgToLayout(svg, title, name) { try { return toLayout(await svgToPng(svg), title, name || ''); } catch (e) { toast(e.message, 'error'); return false; } }
    async function layoutCmd(ctx, which) {
        if (!guard()) return;
        if (which === 'plan') { const s = ctx.planSvg?.(); if (!s) return toast(i18n('Le plan de cet étage est vide.'), 'error'); return svgToLayout(s, ctx.name || i18n('Maison'), i18n('Plan de la maison')); }
        await ctx.toggle3d?.(true); await new Promise(r => setTimeout(r, 700)); const b = await ctx.view3d?.()?.shot?.(); if (!b) return toast(i18n('Vue 3D indisponible.'), 'error');
        const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); return toLayout(url, ctx.name || i18n('Maison'), i18n('La maison en 3D'));
    }
    function qrDialog(ctx) {
        if (!ext.qr?.encode) return toast(i18n('Le QR code n’est pas chargé.'), 'error');
        const P = pref(), dark = colorField('dark', P.qrDark);
        const prev = d => { const u = d.querySelector('[name=url]').value.trim(), box = d.querySelector('[data-hs5-qrimg]'), out = d.querySelector('[data-hs5-qrinfo]');
            if (!u) { box.innerHTML = ''; out.textContent = ''; return; }
            if (!urlOk(u)) { box.textContent = '⛔'; out.textContent = i18n('Seulement une adresse http:// ou https://, de 200 octets au plus.'); return; }
            try { box.innerHTML = ext.qr.svg(u, {quiet: 2, dark: isHex(d.querySelector('[name=dark]')?.value) ? d.querySelector('[name=dark]').value : '#000000'}).svg; out.textContent = i18n('{n} octets', {n: new TextEncoder().encode(u).length}); } catch (e) { box.textContent = '⛔'; out.textContent = e.message; } };
        const valid = d => { const u = d.querySelector('[name=url]').value.trim(); if (urlOk(u)) return u; UI().fail?.(d.querySelector('[name=url]'), i18n('⛔ Une adresse http:// ou https://, de 200 octets au plus.')); return null; };
        dialog({title: i18n('▦ QR code de la maison'), wide: true, submitLabel: i18n('Fermer'),
            body: `<div class="hs5-qr"><div class="hs5-qrimg" data-hs5-qrimg></div><div style="flex:1 1 220px;min-width:0">${field('Adresse (http ou https)', `<input name="url" maxlength="400" inputmode="url" autocomplete="off" placeholder="https://" value="${esc(P.qrUrl)}">`)}
                <p class="hs5-muted" data-hs5-qrinfo aria-live="polite"></p><span class="hs5-f"><span>${esc(i18n('Couleur'))}</span><span data-hs5-qrdark></span></span>${field('Légende (facultatif)', `<input name="cap" maxlength="120" value="${esc(P.qrCap || ctx.name || '')}">`)}
                <div class="hs5-row"><button type="button" class="button small secondary" data-hs5-qr="png">${esc(i18n('⤓ PNG'))}</button><button type="button" class="button small secondary" data-hs5-qr="svg">${esc(i18n('⤓ SVG'))}</button><button type="button" class="button small secondary" data-hs5-qr="lay">${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button></div></div></div>
                <p class="hs5-muted">${esc(i18n('Par exemple l’adresse de la page de la maison sur le site familial, à coller près de la porte lors d’une cousinade.'))}</p>`,
            onOpen: d => { d.querySelector('[data-hs5-qrdark]').appendChild(dark); prev(d); d.addEventListener('input', () => prev(d)); d.addEventListener('change', () => prev(d));
                d.addEventListener('click', e => { const b = e.target.closest('[data-hs5-qr]'); if (!b) return; const u = valid(d); if (!u) return; const col = isHex(d.querySelector('[name=dark]')?.value) ? d.querySelector('[name=dark]').value : '#000000', cap = d.querySelector('[name=cap]').value.trim().slice(0, 120);
                    savePref({qrUrl: u, qrDark: col, qrCap: cap}); const base = safeName(`${ctx.name || 'maison'}-qr`);
                    if (!guard()) return;
                    if (b.dataset.hs5Qr === 'lay') return toLayout(qrCanvas(u, 10, 4, col).toDataURL('image/png'), cap || i18n('QR code'), u);
                    if (b.dataset.hs5Qr === 'png') qrCanvas(u, 10, 4, col).toBlob(bl => bl && download(bl, `${base}.png`), 'image/png');
                    else download(new Blob([ext.qr.svg(u, {quiet: 4, dark: col}).svg], {type: 'image/svg+xml'}), `${base}.svg`); }); },
            onSubmit: f => { const u = f.elements.url.value.trim(); if (u && urlOk(u)) savePref({qrUrl: u, qrCap: f.elements.cap.value.trim().slice(0, 120)}); return true; }});
    }

    /* ─── le panneau « 🏠 Maison » et les commandes ─── */
    function paneHouse(ctx) {
        addCss(); installMats(); const H = ctx.getH?.() || ctx.H, srcs = new Map();
        (H.floors || []).forEach(f => (f.items || []).forEach(it => { const id = Number(it.probate); if (id > 0) srcs.set(id, (srcs.get(id) || 0) + 1); }));
        const b = (cmd, label, tip = '') => `<button type="button" class="button small secondary" data-hs-cmd="v5b:${cmd}" ${tip ? `title="${esc(i18n(tip))}"` : ''}>${esc(i18n(label))}</button>`;
        return ctx.sec(i18n('🧰 Façades, terrain, 3D et sources'), 'v5b', `<div class="hs5-pane" data-hs5-pane>
            ${b('style', '🏛 Façades et styles régionaux…')}${b('terrain', '⛰ Terrain, pente et jardin…')}${b('inv', '🛋 Meubler d’après un inventaire après décès…')}${b('census', '📋 Des pièces d’après un recensement…')}
            ${b('glb', '🧊 Exporter en GLB', 'Toute la maison en 3D (couleurs), un seul fichier')}${b('obj', '🧊 Exporter en OBJ (+ .mtl)', 'Toute la maison en 3D : formes (.obj) et couleurs (.mtl)')}${b('qr', '▦ QR code…')}
            ${b('layplan', '📐 Améliorer dans l’atelier de mise en page (le plan)')}${b('lay3d', '📐 Améliorer dans l’atelier de mise en page (la vue 3D)')}
            ${srcs.size ? `<p class="hs5-muted">${esc(i18n('Meubles posés d’après un inventaire :'))}</p>${[...srcs].map(([id, n]) => `<button type="button" class="button small secondary" data-hs-cmd="v5b:invopen:${id}">${esc(i18n('↗ Ouvrir l’inventaire ({n} meubles)', {n}))}</button>`).join('')}` : ''}
            <p class="hs5-muted">${esc(i18n('📐 Mesurer une surface : Vue 3D → « 📐 Surface ».'))}</p></div>`, false);
    }
    async function cmd(k, ctx) {
        addCss(); installMats(); const [name, arg] = String(k).split(':');
        try {
            if (name === 'style') return styleDialog(ctx);
            if (name === 'terrain') return terrainDialog(ctx);
            if (name === 'inv') return await invDialog(ctx);
            if (name === 'invopen') { const id = Number(arg); if (id > 0) return ctx.leave ? ctx.leave(() => openInventory(id)) : openInventory(id); return; }
            if (name === 'census') return await censusDialog(ctx);
            if (name === 'glb' || name === 'obj') return await exportRun(ctx, name);
            if (name === 'qr') return qrDialog(ctx);
            if (name === 'layplan') return await layoutCmd(ctx, 'plan');
            if (name === 'lay3d') return await layoutCmd(ctx, '3d');
        } catch (e) { toast(e.message, 'error'); }
    }

    const H5 = {STYLES, NEW_MATS, GROUNDS, GARDENS, drawTex, installMats, exteriorSides, applyStyle, cleanFacade, cleanTerrain, houseBox, houseCenter, terrainHeight, reliefSlope, polyArea3, polyPerim3,
        writeGLB, writeOBJ, collectParts, matchFurniture, matchRoom, packItems, censusRooms, censusPlan, urlOk, cleanPref, inPoly, decorate, mount3d, unmount3d, exportFormats, exportRun, paneHouse, cmd, pref, PREF_KEY, MAX_VERTS, MAX_BYTES, area3d: null, lastExport: null};
    ext.houseV5b = H5;
    if (root.document) {
        installMats(); ext.housePaneExtras = ext.housePaneExtras || []; ext.housePaneExtras.push(ctx => paneHouse(ctx));
        document.addEventListener('DOMContentLoaded', () => { installMats(); addCss(); }, {once: true});
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = H5;
})();
