/* LCNDA — 🎞 Studio d'animation, outils v3a (branchés par ext.animV3a dans heritage-anim-render.js et heritage-anim-studio.js ;
 * calculs : app-outils-v3a-engine.js ; relief : app-relief-engine.js, le même moteur que le ✂️ Montage) :
 *   146 ⇄ seize passages de plus entre les scènes (glisser, pousser, volets, iris, horloge, stores, zoom, flou, pixels, grain, éclair, filé) ;
 *   147 🌄 photo animée en relief (une photo de l'app, profondeur faite ici, parallaxe) ;
 *   148 ✨ particules (neige, poussières, braises, pétales, confettis, bulles, lucioles, pluie, étoiles) ;
 *   149 〰 texte sur un tracé (arc, cercle, vague, spirale, ligne, tracé à la main), qui se révèle ou défile ;
 *   150 🟩 fond vert sur une vidéo ajoutée (le moteur du Montage : heritage-montage-plus.js) ;
 *   151 🌍 vol au-dessus d'un globe : d'un lieu à l'autre sur le fond « pays du monde » livré avec l'app (hors ligne, rien n'est téléchargé) ;
 *   152 🏷 bandeaux nom (lower thirds) pris dans les fiches (le nom seul pour un vivant ou une fiche confidentielle).
 * Tout se dessine à n'importe quel instant (rien ne dépend de l'image d'avant) : aperçu et export identiques.
 * Réglages perso : localStorage « genealogie-anim-v3a » (dans « 💾 Réglages enregistrés »).
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s));
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI, E = () => ext.v3aEngine, RL = () => ext.relief25d;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : d);
    const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);

    /* ═════════ réglages perso ═════════ */
    const KEY = 'genealogie-anim-v3a';
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { v = {}; }
        return {ptype: E()?.PARTICLES?.some(p => p[0] === v.ptype) ? v.ptype : 'snow', path: E()?.PATHS?.some(p => p[0] === v.path) ? v.path : 'arc', style: E()?.LOWER_STYLES?.some(p => p[0] === v.style) ? v.style : 'band',
            accent: hex(v.accent, '#055dff'), lowerBg: hex(v.lowerBg, '#111111'), move: RL()?.MOVES?.some(m => m[0] === v.move) ? v.move : 'in', sea: hex(v.sea, '#0d2236'), land: hex(v.land, '#d9cfb4'), route: hex(v.route, '#ff5a36')};
    }
    function savePrefs(patch) { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...patch})); } catch (_) {} }
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const pool = new Map(); const take = (w, h, slot) => { const k = `${slot}`; let c = pool.get(k); if (!c) { c = mk(w, h); pool.set(k, c); } if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.clearRect(0, 0, w, h); return c; };

    /* ═════════ 146 les passages ═════════ */
    const api = {get TRANS() { return E()?.TRANS || []; }, isTrans: k => !!E()?.TRANS_KEYS?.has(k)};
    /** g porte déjà l'image de la scène qui arrive ; drawPrev(g2) dessine celle d'avant ; k de 0 à 1 */
    api.transition = async (g, type, k, W, H, drawPrev) => {
        const cur = take(W, H, 'cur'); cur.getContext('2d').drawImage(g.canvas, 0, 0);
        const prev = take(W, H, 'prev'); await drawPrev(prev.getContext('2d'));
        const st = E().transState(type, k), M = Math.min(W, H);
        const put = (src, s) => { if (s.a <= 0) return; g.save(); g.globalAlpha = clamp(s.a, 0, 1); if (s.blur > 0.0005) g.filter = `blur(${(s.blur * M).toFixed(1)}px)`; g.translate(W / 2 + s.dx * W, H / 2 + s.dy * H); g.scale(s.s, s.s); g.drawImage(src, -W / 2, -H / 2, W, H); g.restore(); };
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        put(prev, st.prev);
        if (st.clip) {
            g.save(); g.beginPath(); const c = st.clip;
            if (c.kind === 'rect') g.rect(c.x * W, c.y * H, c.w * W, c.h * H);
            else if (c.kind === 'circle') g.arc(W / 2, H / 2, Math.max(0.5, c.r * Math.hypot(W, H) / 2), 0, Math.PI * 2);
            else if (c.kind === 'clock') { if (c.a > 0) { g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, Math.hypot(W, H), -Math.PI / 2, -Math.PI / 2 + c.a * Math.PI * 2); g.closePath(); } }
            else if (c.kind === 'blinds') { const h = H / c.n; for (let i = 0; i < c.n; i++) g.rect(0, i * h, W, h * c.e); }
            g.clip(); put(cur, st.cur); g.restore();
        } else if (st.grain > 0) {
            const B = Math.max(4, Math.round(M / 60)), cw = Math.ceil(W / B), ch = Math.ceil(H / B), m = take(cw, ch, 'grain'), gm = m.getContext('2d'), id = gm.createImageData(cw, ch);
            for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const o = (y * cw + x) * 4; id.data[o + 3] = E().hash2(x, y) < st.grain ? 255 : 0; }
            gm.putImageData(id, 0, 0); const c2 = take(W, H, 'grain2'), g2 = c2.getContext('2d'); g2.drawImage(cur, 0, 0); g2.globalCompositeOperation = 'destination-in'; g2.imageSmoothingEnabled = false; g2.drawImage(m, 0, 0, cw, ch, 0, 0, cw * B, ch * B); g.drawImage(c2, 0, 0);
        } else put(cur, st.cur);
        if (st.pixel > 0.02) { const B = Math.max(1, Math.round(st.pixel * M / 22)), sw = Math.max(1, Math.round(W / B)), sh = Math.max(1, Math.round(H / B)), s = take(sw, sh, 'pix'), gs = s.getContext('2d'); gs.drawImage(g.canvas, 0, 0, sw, sh); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, sw, sh, 0, 0, W, H); g.imageSmoothingEnabled = true; }
        if (st.flash > 0) { g.globalAlpha = clamp(st.flash, 0, 1); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
        g.restore();
    };

    /* ═════════ les éléments ajoutés ═════════ */
    const LAYERS = {
        relief: {icon: '🌄', label: 'Photo en relief', props: ['hide', 'size', 'move', 'op']},
        particles: {icon: '✨', label: 'Particules', props: ['hide', 'color', 'op']},
        pathtext: {icon: '〰', label: 'Texte sur un tracé', props: ['hide', 'size', 'color', 'font', 'weight', 'move', 'op']},
        globe: {icon: '🌍', label: 'Vol au-dessus du globe', props: ['hide', 'size', 'move', 'op']},
        lower: {icon: '🏷', label: 'Bandeau nom', props: ['hide', 'size', 'move', 'op']},
    };
    const register = () => { const L = ext.animRender?.LAYER_EL; if (L) Object.entries(LAYERS).forEach(([k, d]) => { if (!L[k]) L[k] = d; }); return !!L; };
    if (!register()) { let n = 0; const iv = setInterval(() => { if (register() || ++n > 200) clearInterval(iv); }, 100); }
    const durOf = s => ext.animRender?.durOf?.(s) || Math.max(0.5, Number(s?.dur) || 5);
    /** la part (0 → 1) de la vie de l'élément à la part p de la scène */
    const lifeK = (s, L, p) => { const d = durOf(s), t0 = clamp(Number(L.t) || 0, 0, 1), ld = Number(L.dur) > 0 ? Number(L.dur) : d * (1 - t0); return {k: clamp(((p - t0) * d) / Math.max(0.05, ld), 0, 1), sec: Math.max(0, (p - t0) * d), ld}; };
    const imgCache = new Map();
    const imageOf = m => { const fn = m?.filename; if (!fn || typeof Image === 'undefined') return Promise.resolve(null); if (!imgCache.has(fn)) imgCache.set(fn, new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = `media/${encodeURIComponent(fn)}`; })); return imgCache.get(fn); };
    let world = null;
    const worldGeo = () => { if (world) return world; const C = ext.diagramCartes; world = C?.load ? C.load('monde-50m').catch(() => null) : Promise.resolve(null); return world; };

    api.drawLayer = async (g, s, L, p, W, H) => {
        if (L.kind === 'relief') return drawRelief(g, s, L, p, W, H);
        if (L.kind === 'particles') return drawParticles(g, s, L, p, W, H);
        if (L.kind === 'pathtext') return drawPathText(g, s, L, p, W, H);
        if (L.kind === 'globe') return drawGlobe(g, s, L, p, W, H);
        if (L.kind === 'lower') return drawLower(g, s, L, p, W, H);
        return null;
    };
    /* ── 147 🌄 relief ── */
    async function drawRelief(g, s, L, p, W, H) {
        const im = await imageOf(L.media), k = clamp(num(L.size, 1), 0.05, 2), ar = im ? im.naturalHeight / im.naturalWidth : 9 / 16;
        let w = W * k, h = w * ar; if (L.cover !== false && k >= 0.999) { const c = Math.max(W / (im?.naturalWidth || W), H / (im?.naturalHeight || H)); w = (im?.naturalWidth || W) * c; h = (im?.naturalHeight || H) * c; }
        const x = clamp(num(L.x, 0.5), -1, 2) * W - w / 2, y = clamp(num(L.y, 0.5), -1, 2) * H - h / 2;
        if (!im || !RL()?.prepare) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y, w, h); return {x, y, w, h}; }
        const r = RL().clean(L), pr = RL().prepare(im, {key: L.media.filename, subject: r.sr > 0 ? {x: r.sx, y: r.sy, r: r.sr} : null, maxPixels: Math.min(RL().RELIEF_PIXELS, Math.max(120000, W * H * 0.6))});
        const u = lifeK(s, L, p).k; if (pr) g.drawImage(RL().frame(pr, u, r), x, y, w, h);
        if (L.border) { g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, H * 0.004); g.strokeRect(x, y, w, h); }
        return {x: Math.max(0, x), y: Math.max(0, y), w: Math.min(W, w), h: Math.min(H, h)};
    }
    /* ── 148 ✨ particules ── */
    function drawParticles(g, s, L, p, W, H) {
        const {sec} = lifeK(s, L, p), list = E().particlesAt(L.ptype || 'snow', sec, {n: num(L.n, 120), seed: num(L.seed, 7), speed: num(L.pspeed, 1), size: num(L.psize, 1), wind: num(L.wind, 0)});
        const col = hex(L.pcolor, ''), kind = L.ptype || 'snow', a0 = g.globalAlpha;
        list.forEach(q => {
            const x = q.x * W, y = q.y * H, r = Math.max(0.6, q.r * H); g.globalAlpha = a0 * q.a;
            const c = col || (q.hue || kind === 'confetti' ? `hsl(${q.hue},90%,${kind === 'embers' ? 58 : 66}%)` : '#ffffff');
            if (kind === 'rain') { g.strokeStyle = col || 'rgba(200,220,255,.9)'; g.lineWidth = Math.max(1, r * 0.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x + q.rot * H * 0.05, y + H * 0.04); g.stroke(); }
            else if (kind === 'confetti' || kind === 'petals') { g.save(); g.translate(x, y); g.rotate(q.rot); g.fillStyle = c; if (kind === 'petals') { g.beginPath(); g.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2); g.fill(); } else g.fillRect(-r, -r * 0.5, r * 2, r); g.restore(); }
            else if (kind === 'bubbles') { g.strokeStyle = col || 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(1, r * 0.12); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
            else { if (kind === 'fireflies' || kind === 'embers' || kind === 'stars') { g.shadowColor = c; g.shadowBlur = r * 4; } g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; }
        });
        g.globalAlpha = a0; return {x: 0, y: 0, w: W, h: H};
    }
    /* ── 149 〰 texte sur un tracé ── */
    function drawPathText(g, s, L, p, W, H) {
        const pts = E().pathPoints(L.path || 'arc', {cx: num(L.x, 0.5), cy: num(L.y, 0.5), w: num(L.w, 0.6), h: num(L.h, 0.3), pts: L.pts}).map(q => [q[0] * W, q[1] * H]);
        const size = Math.max(4, Math.round(H * clamp(num(L.size, 0.06), 0.01, 0.4))), font = ext.animRender?.FONT?.[L.font] || L.font || 'Georgia, serif', txt = String(L.text ?? '').replace(/\n/g, ' ').slice(0, 300);
        g.font = `${num(L.weight, 700)} ${size}px ${font}`; const chars = [...txt], ws = chars.map(ch => g.measureText(ch).width), {k} = lifeK(s, L, p), total = E().pathLength(pts), sp = num(L.spacing, 0) * size;
        const anim = L.pathAnim || 'none', off = anim === 'scroll' ? (1 - k) * total - k * ws.reduce((a, b) => a + b + sp, 0) : 0, shown = anim === 'reveal' ? Math.ceil(chars.length * k) : chars.length;
        const placed = E().layoutOnPath(ws, pts, {offset: off, align: anim === 'scroll' ? 'start' : 'center', spacing: sp});
        if (L.showPath) { g.save(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([4, 4]); g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); g.restore(); }
        const col = hex(L.color, '#ffffff'), stroke = hex(L.stroke, ''); g.textAlign = 'center'; g.textBaseline = 'middle';
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        placed.forEach(q => { if (q.i >= shown) return; g.save(); g.translate(q.x, q.y); g.rotate(q.a); if (stroke) { g.lineWidth = Math.max(1, size * 0.1); g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(chars[q.i], 0, 0); } g.fillStyle = col; g.fillText(chars[q.i], 0, 0); g.restore(); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); });
        if (!(x1 >= x0)) { const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); x0 = Math.min(...xs); x1 = Math.max(...xs); y0 = Math.min(...ys); y1 = Math.max(...ys); }
        return {x: x0 - size, y: y0 - size, w: x1 - x0 + size * 2, h: y1 - y0 + size * 2};
    }
    /* ── 151 🌍 globe ── */
    async function drawGlobe(g, s, L, p, W, H) {
        const geo = await worldGeo(), stops = (Array.isArray(L.stops) ? L.stops : []).filter(q => Number.isFinite(q?.lat) && Number.isFinite(q?.lon)), {k} = lifeK(s, L, p), cam = E().flyCam(stops, k);
        const k0 = clamp(num(L.size, 1), 0.2, 2), cx = clamp(num(L.x, 0.5), -1, 2) * W, cy = clamp(num(L.y, 0.5), -1, 2) * H, R = Math.min(W, H) * 0.42 * k0 * cam.zoom;
        const sea = hex(L.gsea, '#0d2236'), land = hex(L.gland, '#d9cfb4'), route = hex(L.groute, '#ff5a36');
        g.save(); g.fillStyle = L.gspace === false ? 'rgba(0,0,0,0)' : '#05070c'; if (L.gspace !== false && k0 >= 0.999) g.fillRect(0, 0, W, H);
        g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fillStyle = sea; g.fill(); g.save(); g.clip();
        const P = (lon, lat) => { const o = E().ortho(lon, lat, cam.lon, cam.lat); if (!o.vis) { const n = Math.hypot(o.x, o.y) || 1; return [cx + o.x / n * R, cy + o.y / n * R, false]; } return [cx + o.x * R, cy + o.y * R, true]; };
        // le quadrillage (méridiens, parallèles)
        g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
        for (let lo = -180; lo < 180; lo += 30) { g.beginPath(); let on = false; for (let la = -90; la <= 90; la += 5) { const q = P(lo, la); if (q[2]) { if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; } else on = false; } g.stroke(); }
        for (let la = -60; la <= 60; la += 30) { g.beginPath(); let on = false; for (let lo = -180; lo <= 180; lo += 5) { const q = P(lo, la); if (q[2]) { if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; } else on = false; } g.stroke(); }
        // les terres (pays du monde livrés avec l'app) ; une face cachée : écartée
        const zs = geo?.zones || [], step = cam.zoom < 1.5 ? 3 : 1;
        g.fillStyle = land; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 0.6;
        zs.forEach(z => { const b = z.bbox; if (b && !E().ortho((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, cam.lon, cam.lat).vis && ![[b[0], b[1]], [b[2], b[3]], [b[0], b[3]], [b[2], b[1]]].some(([a, c]) => E().ortho(a, c, cam.lon, cam.lat).vis)) return;
            g.beginPath(); (z.polys || []).forEach(pp => pp.forEach(r => { let any = false; for (let i = 0; i < r.length; i += 2 * step) { const q = P(r[i], r[i + 1]); if (q[2]) any = true; if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } if (any) g.closePath(); })); g.fill('evenodd'); g.stroke(); });
        // le trajet (grand cercle), dessiné jusqu'où la caméra est arrivée
        if (stops.length > 1) { g.strokeStyle = route; g.lineWidth = Math.max(2, Math.min(W, H) * 0.006); g.setLineDash([]); g.lineCap = 'round';
            const n = stops.length - 1; g.beginPath(); let on = false;
            for (let i = 0; i < n && i <= cam.leg; i++) { const end = i < cam.leg ? 1 : cam.k; if (end <= 0) break; for (let j = 0; j <= 40; j++) { const u = j / 40 * end, q0 = E().slerp(stops[i], stops[i + 1], u), q = P(q0.lon, q0.lat); if (q[2]) { if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; } else on = false; } }
            g.stroke(); }
        g.restore();
        // l'éclat du bord (atmosphère) et les étapes nommées
        const rg = g.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.08); rg.addColorStop(0, 'rgba(120,170,255,0)'); rg.addColorStop(0.5, 'rgba(120,170,255,.35)'); rg.addColorStop(1, 'rgba(120,170,255,0)'); g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, R * 1.08, 0, Math.PI * 2); g.fill();
        const fs = Math.max(10, Math.round(H * 0.032)); g.font = `600 ${fs}px system-ui, sans-serif`; g.textBaseline = 'middle';
        stops.forEach((q, i) => { const o = E().ortho(q.lon, q.lat, cam.lon, cam.lat); if (!o.vis) return; const x = cx + o.x * R, y = cy + o.y * R; if (x < -50 || y < -50 || x > W + 50 || y > H + 50) return;
            const reached = i <= cam.leg || (i === cam.leg + 1 && cam.k > 0.98); g.fillStyle = reached ? route : '#ffffff'; g.beginPath(); g.arc(x, y, fs * 0.32, 0, Math.PI * 2); g.fill(); g.lineWidth = 2; g.strokeStyle = '#111'; g.stroke();
            if (L.glabels !== false && q.name) { const tw = g.measureText(q.name).width; g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(x + fs * 0.55, y - fs * 0.7, tw + fs * 0.6, fs * 1.4); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(q.name, x + fs * 0.85, y); } });
        if (!geo) { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = `${Math.round(fs * 0.7)}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(T('Fond des pays indisponible : globe simple.'), cx, cy + R + fs); }
        g.restore();
        return {x: Math.max(0, cx - R), y: Math.max(0, cy - R), w: Math.min(W, R * 2), h: Math.min(H, R * 2)};
    }
    /* ── 152 🏷 bandeau nom ── */
    function drawLower(g, s, L, p, W, H) {
        const {k, ld} = lifeK(s, L, p), an = E().lowerAnim(k, ld), tx = E().lowerTexts(L.person ? {...L.person, name: L.lname ?? L.person.name} : {name: L.lname || ''}, {dates: L.showDates !== false, job: L.showJob !== false});
        const name = String(L.lname ?? tx.name), sub = L.lsub !== undefined && L.lsub !== null && L.lsub !== '' ? String(L.lsub) : tx.sub;
        const ns = Math.max(8, Math.round(H * clamp(num(L.size, 0.05), 0.02, 0.15))), ss = Math.round(ns * 0.62), pad = ns * 0.5, font = ext.animRender?.FONT?.[L.font] || 'system-ui, sans-serif';
        g.save(); g.font = `700 ${ns}px ${font}`; const nw = g.measureText(name).width; g.font = `500 ${ss}px ${font}`; const sw = sub ? g.measureText(sub).width : 0;
        const bw = Math.max(nw, sw) + pad * 2, bh = ns * 1.3 + (sub ? ss * 1.5 : 0) + pad * 0.6, x = clamp(num(L.x, 0.06), -1, 2) * W + an.x * W, y = clamp(num(L.y, 0.8), -1, 2) * H - bh / 2;
        const acc = hex(L.accent, '#055dff'), bg = hex(L.bg, '#111111'), col = hex(L.color, '#ffffff'), st = L.style || 'band';
        g.globalAlpha *= an.a; g.beginPath(); g.rect(x - pad, y - pad, (bw + pad * 2) * an.reveal, bh + pad * 2); g.clip();
        if (st === 'band') { g.fillStyle = acc; g.fillRect(x, y, bw, bh); }
        else if (st === 'box') { g.fillStyle = bg; g.fillRect(x, y, bw, bh); g.strokeStyle = acc; g.lineWidth = Math.max(2, ns * 0.08); g.strokeRect(x, y, bw, bh); }
        else if (st === 'split') { g.fillStyle = acc; g.fillRect(x, y, bw, ns * 1.3 + pad * 0.3); if (sub) { g.fillStyle = bg; g.fillRect(x, y + ns * 1.3 + pad * 0.3, bw, bh - ns * 1.3 - pad * 0.3); } }
        else { g.fillStyle = acc; g.fillRect(x, y, Math.max(3, ns * 0.14), bh); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = ns * 0.3; }
        g.fillStyle = col; g.textBaseline = 'middle'; g.textAlign = 'left'; const tx0 = x + pad + (st === 'line' ? ns * 0.2 : 0);
        g.font = `700 ${ns}px ${font}`; g.fillText(name, tx0, y + pad * 0.3 + ns * 0.65);
        if (sub) { g.font = `500 ${ss}px ${font}`; g.globalAlpha *= 0.92; g.fillText(sub, tx0, y + pad * 0.3 + ns * 1.3 + ss * 0.7); }
        g.restore();
        return {x, y, w: bw, h: bh};
    }

    /* ═════════ l'écran du Studio : menu ＋, réglages, couleurs ═════════ */
    async function peopleInfo(ids) { const r = await A().api('outils_v3a', {op: 'people', ids: ids.join(',')}); return r.people || []; }
    api.menuItems = ({add, pickImage, ro}) => (ro ? [] : [
        {icon: '🌄', label: T('Photo animée en relief (2,5D)…'), run: async () => { const m = await pickImage(); if (!m) return; const pf = prefs(); add({kind: 'relief', media: m, x: .5, y: .5, size: 1, cover: true, move: pf.move, amt: .5, zoom: .12, sx: .5, sy: .45, sr: 0, name: m.title || T('Photo en relief')}); }},
        {icon: '✨', label: T('Particules (neige, poussières, braises…)'), run: () => { const pf = prefs(); add({kind: 'particles', ptype: pf.ptype, n: 140, pspeed: 1, psize: 1, wind: 0, seed: Math.floor(Math.random() * 1000)}); }},
        {icon: '〰', label: T('Texte sur un tracé'), run: async () => { const n = await A().askText?.({title: T('Texte sur un tracé'), message: T('Le texte suit une courbe (arc, cercle, vague…) : réglable ensuite.'), value: T('La famille au fil du temps'), okLabel: T('Ajouter')}); if (!n?.trim()) return; add({kind: 'pathtext', text: n.trim().slice(0, 300), path: prefs().path, x: .5, y: .5, w: .6, h: .3, size: .06, color: '#ffffff', pathAnim: 'reveal'}); }},
        {icon: '🌍', label: T('Vol au-dessus du globe (lieux des fiches)…'), run: async () => {
            const P2 = root.LCNDA_PICKER || A(); if (!P2.openPicker) return; const it = await P2.openPicker({kind: 'place', multiple: true, title: T('Les étapes du vol (dans l’ordre)')}); const list = (Array.isArray(it) ? it : it ? [it] : []);
            const stops = list.map(x => ({name: String(x.title || x.name || '').split(',')[0].slice(0, 60), lat: Number(x.lat), lon: Number(x.lon)})).filter(q => Number.isFinite(q.lat) && Number.isFinite(q.lon) && (q.lat || q.lon));
            if (!stops.length) return toast(T('Aucun de ces lieux n’a de coordonnées.'), 'error'); const pf = prefs();
            add({kind: 'globe', stops, x: .5, y: .5, size: 1, gsea: pf.sea, gland: pf.land, groute: pf.route, glabels: true, name: stops.map(q => q.name).join(' → ').slice(0, 60)}); }},
        {icon: '🏷', label: T('Bandeaux nom (depuis les fiches)…'), run: async () => {
            const P2 = root.LCNDA_PICKER || A(); if (!P2.openPicker) return; const it = await P2.openPicker({kind: 'person', multiple: true, title: T('Les personnes des bandeaux')}); const ids = (Array.isArray(it) ? it : it ? [it] : []).map(x => Number(x.id)).filter(i => i > 0);
            if (!ids.length) return; let people; try { people = await peopleInfo(ids); } catch (e) { return toast(e.message, 'error'); }
            const pf = prefs(); people.forEach(pp => add({kind: 'lower', person: {id: pp.id, name: pp.name, birth: pp.birth, death: pp.death, job: pp.job, hidden: !!pp.hidden}, style: pf.style, accent: pf.accent, bg: pf.lowerBg, color: '#ffffff', x: .06, y: .8, size: .05, dur: 5, name: pp.name}));
            if (people.some(pp => pp.hidden)) toast(T('🔒 Personne vivante ou confidentielle : seul son nom est mis.'));
        }},
    ]);
    /** les réglages d'un élément v3a (et le fond vert d'une vidéo) ; h = les aides du Studio (row, num, sel2, tog) */
    api.panelHtml = (L, {ro, row, num: nf, sel2, tog}) => {
        const col = (k, v, d) => `<span data-an3-color="${esc(k)}" data-an3-value="${esc(hex(v, d))}" ${ro ? 'data-an3-ro="1"' : ''}></span>`, out = [];
        if (L.kind === 'video') { const k = L.key || {};
            out.push(`<p class="muted an-el-hint">🟩 ${esc(T('Fond vert : la couleur du fond devient transparente (le moteur du montage).'))}</p>`, tog('key.on', 'Fond vert (incrustation)', k.on));
            if (k.on) out.push(row('key.color', 'Couleur du fond', col('key.color', k.color, '#00ff00')), row('key.tol', 'Tolérance (0 à 1)', nf('key.tol', 0, 1, .01, k.tol ?? .3)), row('key.soft', 'Bord adouci (0 à 1)', nf('key.soft', 0, 1, .01, k.soft ?? .15)), tog('key.spill', 'Enlever le reflet vert', k.spill !== false)); }
        if (L.kind === 'relief') { const r = RL()?.clean(L) || {};
            out.push(`<p class="an-media">🌄 ${esc(L.media?.title || L.media?.filename || '')}</p>`, row('move', 'Mouvement', sel2('move', RL()?.MOVES || [], r.move)), row('amt', 'Amplitude (0,05 à 1)', nf('amt', .05, 1, .05, r.amt)), row('zoom', 'Avancée (0 à 0,5)', nf('zoom', 0, .5, .01, r.zoom)),
                row('sx', 'Sujet : place horizontale (0 à 1)', nf('sx', 0, 1, .01, r.sx)), row('sy', 'Sujet : place verticale (0 à 1)', nf('sy', 0, 1, .01, r.sy)), row('sr', 'Sujet : taille (0 = aucun)', nf('sr', 0, .6, .01, r.sr)), tog('border', 'Bord blanc', L.border),
                ro ? '' : `<div class="an-row"><button type="button" class="button small secondary" data-an3="subject">🎯 ${esc(T('Montrer le sujet sur l’aperçu'))}</button><button type="button" class="button small secondary" data-an3="layout">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div>`); }
        if (L.kind === 'particles') out.push(row('ptype', 'Sorte', sel2('ptype', E().PARTICLES, L.ptype || 'snow')), row('n', 'Nombre (1 à 600)', nf('n', 1, E().PARTICLE_MAX, 1, L.n ?? 140)), row('pspeed', 'Vitesse', nf('pspeed', .1, 5, .1, L.pspeed ?? 1)), row('psize', 'Taille', nf('psize', .2, 5, .1, L.psize ?? 1)), row('wind', 'Vent (−2 à 2)', nf('wind', -2, 2, .1, L.wind ?? 0)), row('pcolor', 'Couleur (vide : naturelle)', col('pcolor', L.pcolor, '#ffffff')), tog('pnat', 'Couleurs naturelles', !L.pcolor), row('seed', SENS('Tirage', 'random-seed'), nf('seed', 0, 9999, 1, L.seed ?? 7)));
        if (L.kind === 'pathtext') out.push(`<label class="an-f an-f-wide"><span>${esc(T('Texte'))}</span><textarea data-an-lf="text" rows="2" maxlength="300" ${ro ? 'readonly' : ''}>${esc(L.text || '')}</textarea></label>`,
            row('path', 'Tracé', sel2('path', E().PATHS, L.path || 'arc')), row('pathAnim', 'Mouvement', sel2('pathAnim', [['none', 'Aucun'], ['reveal', 'Se révèle lettre par lettre'], ['scroll', 'Défile le long du tracé']], L.pathAnim || 'none')),
            row('w', 'Largeur du tracé (part de l’image)', nf('w', .05, 2, .01, L.w ?? .6)), row('h', 'Hauteur du tracé (part de l’image)', nf('h', 0, 2, .01, L.h ?? .3)), row('size', 'Taille (part de la hauteur)', nf('size', .01, .4, .005, L.size ?? .06)), row('spacing', 'Espace entre les lettres', nf('spacing', -0.2, 2, .05, L.spacing ?? 0)),
            row('color', 'Couleur', col('color', L.color, '#ffffff')), row('stroke', 'Contour des lettres', col('stroke', L.stroke, '#000000')), tog('hasStroke', 'Contour', !!L.stroke), tog('showPath', 'Montrer le tracé', L.showPath),
            ro ? '' : `<div class="an-row"><button type="button" class="button small secondary" data-an3="draw">✎ ${esc(T('Dessiner le tracé sur l’aperçu'))}</button></div>`);
        if (L.kind === 'globe') { const st = Array.isArray(L.stops) ? L.stops : [];
            out.push(`<ol class="an3-stops">${st.map((q, i) => `<li><span>${esc(q?.name || `${(Number(q?.lat) || 0).toFixed(2)}, ${(Number(q?.lon) || 0).toFixed(2)}`)}</span>${ro ? '' : `<button type="button" class="link-button" data-an3-stopdel="${i}" aria-label="${esc(T('Retirer'))}">×</button>`}</li>`).join('')}</ol>`,
                ro ? '' : `<div class="an-row"><button type="button" class="button small secondary" data-an3="stopadd">＋ ${esc(T('Ajouter une étape…'))}</button></div>`,
                row('size', 'Taille du globe', nf('size', .2, 2, .05, L.size ?? 1)), row('gsea', 'Mer', col('gsea', L.gsea, '#0d2236')), row('gland', 'Terres', col('gland', L.gland, '#d9cfb4')), row('groute', 'Trajet', col('groute', L.groute, '#ff5a36')), tog('glabels', 'Noms des étapes', L.glabels !== false), tog('gspace', 'Fond noir (espace)', L.gspace !== false),
                `<p class="muted an-el-hint">${esc(T('Fond : les pays du monde livrés avec l’app (hors ligne).'))}</p>`); }
        if (L.kind === 'lower') out.push(`<p class="an-media">🏷 ${esc(L.person?.name || '')}${L.person?.hidden ? ` · 🔒 ${esc(T('vivante ou confidentielle : le nom seul'))}` : ''}</p>`,
            row('lname', 'Nom affiché', `<input type="text" data-an-lf="lname" value="${esc(L.lname ?? L.person?.name ?? '')}" maxlength="120" ${ro ? 'readonly' : ''}>`), row('lsub', 'Ligne du dessous (vide : dates et métier)', `<input type="text" data-an-lf="lsub" value="${esc(L.lsub || '')}" maxlength="160" ${ro ? 'readonly' : ''}>`),
            tog('showDates', 'Dates', L.showDates !== false), tog('showJob', 'Métier', L.showJob !== false), row('style', 'Style', sel2('style', E().LOWER_STYLES, L.style || 'band')),
            row('accent', 'Couleur principale', col('accent', L.accent, '#055dff')), row('bg', 'Fond', col('bg', L.bg, '#111111')), row('color', 'Texte', col('color', L.color, '#ffffff')), row('size', 'Taille (part de la hauteur)', nf('size', .02, .15, .005, L.size ?? .05)),
            row('x', 'Place horizontale (0 à 1)', nf('x', -1, 2, .01, L.x ?? .06)), row('y', 'Place verticale (0 à 1)', nf('y', -1, 2, .01, L.y ?? .8)));
        return out.length ? `<div class="an3-box">${out.join('')}</div>` : '';
    };
    const NUMS = new Set(['amt', 'zoom', 'sx', 'sy', 'sr', 'n', 'pspeed', 'psize', 'wind', 'seed', 'spacing', 'x', 'y']), COLS = new Set(['pcolor', 'color', 'stroke', 'gsea', 'gland', 'groute', 'accent', 'bg']), STRS = new Set(['move', 'ptype', 'path', 'pathAnim', 'style']), BOOLS = new Set(['showPath', 'glabels', 'gspace', 'showDates', 'showJob']);
    /** un réglage de la liste ci-dessus : rangé à sa place (nombre, couleur, liste) ; true s'il est pris */
    api.setField = (L, k, v) => {
        if (!L || !(L.kind in LAYERS || L.kind === 'video')) return false;
        if (k.startsWith('key.')) { if (L.kind !== 'video') return false; const p = k.slice(4); L.key = {...(L.key || {})}; if (p === 'on' || p === 'spill') { L.key[p] = !!v; if (p === 'on' && !L.key.color) L.key.color = '#00ff00'; } else if (p === 'color') L.key.color = hex(v, '#00ff00'); else L.key[p] = clamp(Number(v) || 0, 0, 1); return true; }
        if (L.kind === 'video') return false;
        if (NUMS.has(k)) { const n = Number(v); if (Number.isFinite(n)) L[k] = k === 'n' ? clamp(Math.round(n), 1, E().PARTICLE_MAX) : n; return true; }
        if (COLS.has(k)) { L[k] = hex(v, L[k] || '#ffffff'); if (k === 'accent') savePrefs({accent: L[k]}); if (L.kind === 'globe') savePrefs({sea: L.gsea, land: L.gland, route: L.groute}); return true; }
        if (STRS.has(k)) { L[k] = String(v).slice(0, 40); const pk = {move: 'move', ptype: 'ptype', path: 'path', style: 'style'}[k]; if (pk) savePrefs({[pk]: L[k]}); return true; }
        if (BOOLS.has(k)) { L[k] = !!v; return true; }
        if (k === 'pnat') { if (v) delete L.pcolor; else L.pcolor = '#ffffff'; return true; }
        if (k === 'hasStroke') { if (v) L.stroke = L.stroke || '#000000'; else delete L.stroke; return true; }
        if (k === 'lname' || k === 'lsub') { L[k] = String(v).slice(0, k === 'lname' ? 120 : 160); return true; }
        return false;
    };
    function ensureCss() {
        if (document.getElementById('an3-css')) return; const st = document.createElement('style'); st.id = 'an3-css';
        st.textContent = `.an3-box{display:flex;flex-direction:column;gap:6px;margin-top:6px}.an3-stops{margin:4px 0;padding-left:20px;font-size:13px}.an3-stops li{display:flex;gap:6px;align-items:center;justify-content:space-between}
.an3-draw{position:fixed;z-index:2147483000;cursor:crosshair;border:2px dashed var(--blue,#055dff);box-sizing:border-box;touch-action:none}.an3-draw span{position:absolute;left:8px;top:8px;background:var(--white,#fff);color:var(--ink,#111);border:2px solid var(--ink,#111);box-shadow:3px 3px 0 var(--blue,#055dff);padding:4px 8px;font-size:13px;max-width:calc(100% - 16px)}`;
        document.head.appendChild(st);
    }
    /** après chaque dessin du panneau : les pastilles de couleur (UI.colorField), et les boutons */
    api.mount = (pane, ctx) => {
        ensureCss();
        pane.querySelectorAll('[data-an3-color]').forEach(sl => { const f = UI()?.colorField?.({name: sl.dataset.an3Color, value: sl.dataset.an3Value, compact: true}); if (!f) { sl.innerHTML = `<input type="color" data-an-lf="${esc(sl.dataset.an3Color)}" value="${esc(sl.dataset.an3Value)}">`; return; } f.input.dataset.anLf = sl.dataset.an3Color; if (sl.dataset.an3Ro) f.querySelector('button')?.setAttribute('disabled', ''); sl.replaceChildren(f); });
        pane.__an3ctx = ctx; if (pane.__an3) return; pane.__an3 = true;
        pane.addEventListener('click', async e => {
            const b = e.target.closest('[data-an3], [data-an3-stopdel]'); if (!b) return; const c = pane.__an3ctx, L = c.layer(); if (!L || c.ro) return; e.preventDefault();
            if (b.hasAttribute('data-an3-stopdel')) { const i = Number(b.dataset.an3Stopdel), before = JSON.stringify(L.stops); L.stops.splice(i, 1); const after = JSON.stringify(L.stops); c.changed({pane: true}); (A().undoToast || toast)(T('Étape retirée'), {undo: () => { const now = pane.isConnected ? pane.__an3ctx.layer() : null, st = JSON.stringify(now?.stops); // la couche telle qu'elle est aujourd'hui (⌘Z l'a refaite)
                if (now?.id === L.id && st === before) return {already: true}; if (now?.id !== L.id || st !== after) throw new Error(T('d’autres changements ont suivi : utilise ↶ dans la barre de l’outil')); now.stops = JSON.parse(before); pane.__an3ctx.changed({pane: true}); }}); return; }
            const k = b.dataset.an3;
            if (k === 'stopadd') { const P2 = root.LCNDA_PICKER || A(); const it = await P2.openPicker?.({kind: 'place', title: T('Une étape du vol')}); if (!it) return; const q = {name: String(it.title || it.name || '').split(',')[0].slice(0, 60), lat: Number(it.lat), lon: Number(it.lon)}; if (!Number.isFinite(q.lat) || !Number.isFinite(q.lon)) return toast(T('Ce lieu n’a pas de coordonnées.'), 'error'); L.stops = [...(L.stops || []), q]; c.changed({pane: true}); }
            if (k === 'draw') drawPath(c, L);
            if (k === 'subject') pickSubject(c, L);
            if (k === 'layout') { const im = await imageOf(L.media); if (!im) return; const pr = RL().prepare(im, {key: L.media.filename, subject: L.sr > 0 ? {x: L.sx, y: L.sy, r: L.sr} : null}); if (!pr) return; const cv = mk(pr.w, pr.h); cv.getContext('2d').drawImage(RL().frame(pr, 0.5, RL().clean(L)), 0, 0); (ext.montageV3a?.toLayout || (() => toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error')))(cv, L.media?.title || T('Photo en relief')); }
        });
    };
    /** une couche transparente posée sur l'aperçu : on y trace (ou on y clique) ; fin : Entrée, relâcher, Échap */
    function overlay(cv, hint, onDone) {
        const r = cv.getBoundingClientRect(), o = document.createElement('div'); o.className = 'an3-draw'; Object.assign(o.style, {left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px'}); o.innerHTML = `<span>${esc(hint)}</span>`;
        (cv.closest('dialog') || document.body).appendChild(o); const end = v => { o.remove(); removeEventListener('keydown', key, true); onDone(v); }, key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(null); } }; addEventListener('keydown', key, true);
        return {o, r, end};
    }
    function drawPath(c, L) {
        const pts = [], {o, r, end} = overlay(c.cv, T('Trace la ligne du texte avec la souris ou le doigt (Échap : annuler).'), v => { if (!v || v.length < 4) return; L.pts = v; L.path = 'free'; c.changed({pane: true}); });
        o.addEventListener('pointerdown', e => { o.setPointerCapture(e.pointerId); pts.length = 0; pts.push([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]); });
        o.addEventListener('pointermove', e => { if (!pts.length || !(e.buttons & 1)) return; const q = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height], l = pts[pts.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.006) pts.push(q); });
        o.addEventListener('pointerup', () => end(pts.slice(0, 2000).map(q => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000])));
    }
    function pickSubject(c, L) {
        const {o, r, end} = overlay(c.cv, T('Clique sur le sujet de la photo (Échap : annuler).'), v => { if (!v) return; L.sx = clamp(v[0], 0, 1); L.sy = clamp(v[1], 0, 1); if (!(L.sr > 0)) L.sr = 0.16; c.changed({pane: true}); });
        o.addEventListener('pointerdown', e => end([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]));
    }
    ext.animV3a = api;
})(typeof window !== 'undefined' ? window : globalThis);
