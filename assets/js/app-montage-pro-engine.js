/* LCNDA — 🎬 Montage plus pro : les CALCULS (sans écran ; essais : node tests/test-montage-pro-engine.js ; maquette docs/design/montage-pro.html).
 * Utilisé par heritage-montage-pro.js (l'écran), heritage-montage-pro-edit.js, heritage-montage-pro-export.js et le travailleur
 * montage-pro-restore-worker.js (restauration des films de famille). Rien n'est envoyé sur Internet.
 *   1 courbes RGB + luminosité · 2 balance des blancs, teinte vert ↔ magenta, exposition · 3 calques de réglage · 5 zones de sécurité
 *   6 miroir · 7 masque dessiné · 8 rectangles des visages (aucune reconnaissance, seulement des cases) · 9 mosaïques
 *   11 courbe de vitesse · 12 égaliseur (courbe RBJ) · 13 panoramique, solo, muet · 14 crêtes du son · 15 silences
 *   16 coupes par le texte · 17 changements de plan · 18 marqueurs · 19 J K L et l'historique sans limite de 300 étapes
 *   20 slip / slide / roll · 21 séquences imbriquées · 22 chutier · 23 restauration (poussières, rayures, cadre qui saute, 16 / 18 i/s)
 *   24-25 les images à exporter.
 */
(function (root) {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? String(v).toLowerCase() : d);
    const r6 = v => Math.round(v * 1e6) / 1e6, r5 = v => Math.round(v * 1e5) / 1e5, r3 = v => Math.round(v * 1e3) / 1e3, clone = o => JSON.parse(JSON.stringify(o));

    /* ═════════ 1 · 2 couleurs : courbes, balance des blancs, teinte, exposition ═════════ */
    const CHANNELS = ['l', 'r', 'g', 'b'];
    /** une courbe : [[x, y], …] de 0 à 255, triée, 2 à 16 points, les deux bouts toujours là ; null si elle ne change rien */
    function curveClean(pts) {
        if (!Array.isArray(pts)) return null;
        let p = pts.filter(q => Array.isArray(q) && q.length >= 2 && Number.isFinite(Number(q[0])) && Number.isFinite(Number(q[1]))).map(q => [Math.round(clamp(Number(q[0]), 0, 255)), Math.round(clamp(Number(q[1]), 0, 255))]);
        p.sort((a, b) => a[0] - b[0]); p = p.filter((q, i) => !i || q[0] !== p[i - 1][0]).slice(0, 16);
        if (!p.length || p[0][0] !== 0) p.unshift([0, p.length && p[0][0] === 0 ? p[0][1] : 0]);
        if (p.at(-1)[0] !== 255) p.push([255, 255]);
        if (p.length === 2 && p[0][1] === 0 && p[1][1] === 255) return null;
        return p;
    }
    /** la courbe lissée (spline monotone de Fritsch-Carlson : pas de bosse entre deux points) → table de 256 valeurs */
    function curveLut(pts) {
        const lut = new Uint8ClampedArray(256), p = curveClean(pts);
        if (!p) { for (let i = 0; i < 256; i++) lut[i] = i; return lut; }
        const n = p.length, xs = p.map(q => q[0]), ys = p.map(q => q[1]), d = [], m = new Array(n).fill(0);
        for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-9, xs[i + 1] - xs[i]));
        m[0] = d[0]; m[n - 1] = d[n - 2];
        for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
        for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
        let k = 0;
        for (let x = 0; x < 256; x++) {
            while (k < n - 2 && x > xs[k + 1]) k++;
            const h = xs[k + 1] - xs[k], t = h ? (x - xs[k]) / h : 0, t2 = t * t, t3 = t2 * t;
            lut[x] = Math.round((2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1]);
        }
        return lut;
    }
    /** la pipette : la couleur cliquée doit devenir un gris neutre (sa luminosité gardée) → gains par couleur */
    function wbFromPick(r, g, b) {
        r = Math.max(1, r); g = Math.max(1, g); b = Math.max(1, b);
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        return {r: Math.round(clamp(y / r, 0.25, 4) * 1000) / 1000, g: Math.round(clamp(y / g, 0.25, 4) * 1000) / 1000, b: Math.round(clamp(y / b, 0.25, 4) * 1000) / 1000};
    }
    /** les réglages pro d'un morceau (c.pc) remis en état : {curves:{l,r,g,b}, wb:{r,g,b}, tint (−1 vert … +1 magenta), exp (diaphs, −3 … +3)} ; null = rien */
    function colorClean(pc) {
        if (!isObj(pc)) return null;
        const out = {}, cv = {};
        if (isObj(pc.curves)) CHANNELS.forEach(k => { const c = curveClean(pc.curves[k]); if (c) cv[k] = c; });
        if (Object.keys(cv).length) out.curves = cv;
        if (isObj(pc.wb)) { const w = {r: clamp(num(pc.wb.r, 1), 0.25, 4), g: clamp(num(pc.wb.g, 1), 0.25, 4), b: clamp(num(pc.wb.b, 1), 0.25, 4)}; if (Math.abs(w.r - 1) + Math.abs(w.g - 1) + Math.abs(w.b - 1) > 1e-3) out.wb = w; }
        const t = clamp(num(pc.tint, 0), -1, 1); if (Math.abs(t) > 1e-3) out.tint = Math.round(t * 1000) / 1000;
        const e = clamp(num(pc.exp, 0), -3, 3); if (Math.abs(e) > 1e-3) out.exp = Math.round(e * 100) / 100;
        return Object.keys(out).length ? out : null;
    }
    /** l'ordre : exposition → balance des blancs → teinte → courbe de chaque couleur → courbe de luminosité ; trois tables de 256 */
    function colorLuts(pc0) {
        const pc = colorClean(pc0); if (!pc) return null;
        const ex = Math.pow(2, pc.exp || 0), wb = pc.wb || {r: 1, g: 1, b: 1}, t = pc.tint || 0;
        const gain = {r: ex * wb.r * (1 + Math.max(0, t) * 0.12), g: ex * wb.g * (1 - t * 0.18), b: ex * wb.b * (1 + Math.max(0, t) * 0.06)};
        if (t < 0) { gain.r *= 1 + t * 0.04; gain.b *= 1 + t * 0.04; }
        const L = curveLut(pc.curves?.l), out = {};
        ['r', 'g', 'b'].forEach(k => { const C = curveLut(pc.curves?.[k]), lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) lut[i] = L[C[clamp(Math.round(i * gain[k]), 0, 255)]]; out[k] = lut; });
        return out;
    }
    /** les tables posées sur des pixels RVBA (en place) */
    function applyLuts(d, L) {
        if (!L) return d; const R = L.r, G = L.g, B = L.b;
        for (let i = 0; i < d.length; i += 4) { d[i] = R[d[i]]; d[i + 1] = G[d[i + 1]]; d[i + 2] = B[d[i + 2]]; }
        return d;
    }
    /** les réglages d'un morceau et ceux de sa séquence (21) mis l'un après l'autre : une seule table */
    function chainLuts(a, b) {
        if (!a) return b; if (!b) return a; const out = {};
        ['r', 'g', 'b'].forEach(k => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) t[i] = b[k][a[k][i]]; out[k] = t; });
        return out;
    }

    /* ═════════ 3 calques de réglage ═════════ */
    const ADJ_MAX = 60;
    function adjClean(list) {
        return (Array.isArray(list) ? list : []).filter(isObj).slice(0, ADJ_MAX).map((a, i) => {
            const L = isObj(a.look) ? a.look : {}, o = {id: String(a.id || `adj${i}`).replace(/[^\w-]/g, '').slice(0, 20) || `adj${i}`, at: Math.max(0, num(a.at, 0)), dur: clamp(num(a.dur, 5), 0.2, 36000), name: String(a.name || '').slice(0, 60),
                look: {bright: clamp(num(L.bright, 1), 0.4, 1.8), contrast: clamp(num(L.contrast, 1), 0.4, 1.8), sat: clamp(num(L.sat, 1), 0, 2), hue: clamp(num(L.hue, 0), -60, 60)}, blur: clamp(num(a.blur, 0), 0, 30), old: clamp(num(a.old, 0), 0, 1), amt: clamp(num(a.amt, 1), 0, 1)};
            const pc = colorClean(a.pc); if (pc) o.pc = pc; if (a.off) o.off = true; return o;
        });
    }
    const adjActive = (list, t) => (list || []).filter(a => !a.off && t >= a.at && t < a.at + a.dur);
    const adjFilter = a => { const L = a.look || {}, parts = []; if (L.bright !== 1) parts.push(`brightness(${L.bright})`); if (L.contrast !== 1) parts.push(`contrast(${L.contrast})`); if (L.sat !== 1) parts.push(`saturate(${L.sat})`); if (L.hue) parts.push(`hue-rotate(${L.hue}deg)`); if (a.old > 0) parts.push(`sepia(${(0.3 + a.old * 0.6).toFixed(2)})`); return parts.join(' '); };

    /* ═════════ 5 grilles et zones de sécurité ═════════ */
    /** les cases à dessiner (en pixels) : « action » 93 %, « titres » 90 % (télé) ; téléphone 9:16 : la bande du milieu et ses marges (boutons, légende) */
    function safeZones(W, H, kind) {
        if (kind === 'tv') return [{k: 'action', x: W * 0.035, y: H * 0.035, w: W * 0.93, h: H * 0.93}, {k: 'title', x: W * 0.05, y: H * 0.05, w: W * 0.9, h: H * 0.9}];
        if (kind === 'phone') { const pw = Math.min(W, H * 9 / 16), ph = Math.min(H, W * 16 / 9), x = (W - pw) / 2, y = (H - ph) / 2; return [{k: 'frame', x, y, w: pw, h: ph}, {k: 'title', x: x + pw * 0.06, y: y + ph * 0.14, w: pw * 0.78, h: ph * 0.66}]; }
        return [];
    }
    function gridLines(W, H, kind) {
        const L = [];
        if (kind === 'thirds' || kind === 'both') [1, 2].forEach(i => { L.push([W * i / 3, 0, W * i / 3, H], [0, H * i / 3, W, H * i / 3]); });
        if (kind === 'center' || kind === 'both') { const s = Math.min(W, H) * 0.04; L.push([W / 2 - s, H / 2, W / 2 + s, H / 2], [W / 2, H / 2 - s, W / 2, H / 2 + s]); }
        return L;
    }

    /* ═════════ 6 miroir · 7 masque dessiné · 8 visages ═════════ */
    const mirrorClean = m => (isObj(m) && (m.h || m.v) ? {...(m.h ? {h: true} : {}), ...(m.v ? {v: true} : {})} : null);
    const PMASK_MODES = [['blur', '💧 Flouter l’intérieur'], ['pixel', '▦ Pixelliser l’intérieur'], ['keep', '✂️ Ne garder que l’intérieur'], ['hide', '⬛ Cacher l’intérieur']];
    const ptsClean = pts => (Array.isArray(pts) ? pts : []).filter(q => Array.isArray(q) && Number.isFinite(Number(q[0])) && Number.isFinite(Number(q[1]))).slice(0, 400).map(q => [Math.round(clamp(Number(q[0]), -50, 150) * 100) / 100, Math.round(clamp(Number(q[1]), -50, 150) * 100) / 100]);
    /** un masque dessiné : {on, pts:[[x %, y %]], feather (% du petit côté), mode, amt, invert, kf:[{t, pts}] (même nombre de points), track:[{t, fx, fy}]} */
    function pmaskClean(m) {
        if (!isObj(m)) return null; const pts = ptsClean(m.pts); if (pts.length < 3) return null;
        const o = {on: m.on !== false, pts, feather: clamp(num(m.feather, 3), 0, 40), mode: PMASK_MODES.some(x => x[0] === m.mode) ? m.mode : 'blur', amt: clamp(num(m.amt, 16), 1, 60)};
        if (m.invert) o.invert = true;
        const kf = (Array.isArray(m.kf) ? m.kf : []).filter(isObj).map(k => ({t: Math.max(0, num(k.t, 0)), pts: ptsClean(k.pts)})).filter(k => k.pts.length === pts.length).sort((a, b) => a.t - b.t).slice(0, 200);
        if (kf.length) o.kf = kf;
        const tr = (Array.isArray(m.track) ? m.track : []).filter(p => isObj(p) && Number.isFinite(Number(p.t))).slice(0, 4000).map(p => ({t: Number(p.t), fx: clamp(num(p.fx, 0.5), 0, 1), fy: clamp(num(p.fy, 0.5), 0, 1)}));
        if (tr.length) o.track = tr;
        return o;
    }
    const lerpPts = (a, b, u) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * u, p[1] + (b[i][1] - p[1]) * u]);
    /** la forme au temps local (temps de la source) : images clés interpolées, puis décalée pour suivre le point */
    function pmaskAt(m, local) {
        if (!m) return []; let pts = m.pts;
        if (m.kf?.length) { const k = m.kf; if (local <= k[0].t) pts = k[0].pts; else if (local >= k.at(-1).t) pts = k.at(-1).pts; else for (let i = 1; i < k.length; i++) if (local <= k[i].t) { const u = (local - k[i - 1].t) / Math.max(1e-6, k[i].t - k[i - 1].t); pts = lerpPts(k[i - 1].pts, k[i].pts, u * u * (3 - 2 * u)); break; } }
        if (m.track?.length) { const p0 = m.track[0], p = trackAt(m.track, local); if (p) { const dx = (p.fx - p0.fx) * 100, dy = (p.fy - p0.fy) * 100; pts = pts.map(q => [q[0] + dx, q[1] + dy]); } }
        return pts;
    }
    function trackAt(track, t) {
        if (!track?.length) return null; if (t <= track[0].t) return track[0]; const L = track.at(-1); if (t >= L.t) return L;
        let i = 1; while (track[i].t < t) i++; const a = track[i - 1], b = track[i], f = (t - a.t) / ((b.t - a.t) || 1);
        const o = {t, fx: a.fx + (b.fx - a.fx) * f, fy: a.fy + (b.fy - a.fy) * f};
        if (a.w && b.w) { o.w = a.w + (b.w - a.w) * f; o.h = a.h + (b.h - a.h) * f; } return o; // un visage qui s'approche grandit
    }
    /** une main levée trop dense → au plus n points (garde un point sur k, et le dernier) */
    function simplify(pts, n = 60) { if (pts.length <= n) return pts; const k = pts.length / n, out = []; for (let i = 0; i < n; i++) out.push(pts[Math.floor(i * k)]); return out; }
    /** les visages : des cases (en % de l'image) posées par la détection du navigateur ou à la main ; jamais de « qui est-ce » */
    function facesClean(f) {
        if (!isObj(f)) return null;
        const boxes = (Array.isArray(f.boxes) ? f.boxes : []).filter(isObj).slice(0, 40).map((b, i) => {
            const o = {id: String(b.id || `f${i}`).replace(/[^\w-]/g, '').slice(0, 12) || `f${i}`, x: clamp(num(b.x, 40), -20, 120), y: clamp(num(b.y, 30), -20, 120), w: clamp(num(b.w, 20), 1, 100), h: clamp(num(b.h, 25), 1, 100)};
            const tr = (Array.isArray(b.track) ? b.track : []).filter(p => isObj(p) && Number.isFinite(Number(p.t))).slice(0, FACE_PTS).map(p => ({t: Number(p.t), fx: clamp(num(p.fx, 0.5), 0, 1), fy: clamp(num(p.fy, 0.5), 0, 1), ...(num(p.w, 0) > 0 && num(p.h, 0) > 0 ? {w: clamp(num(p.w, 10), 0.5, 100), h: clamp(num(p.h, 10), 0.5, 100)} : {})})); if (tr.length) o.track = tr;
            if (b.a != null && Number.isFinite(Number(b.a))) o.a = Number(b.a); if (b.z != null && Number.isFinite(Number(b.z))) o.z = Number(b.z); // vu seulement de a à z (temps de la source)
            if (b.src === 'auto') o.src = 'auto'; return o;
        });
        if (!boxes.length) return null;
        return {on: f.on !== false, boxes, amt: clamp(num(f.amt, 18), 2, 60), pixel: !!f.pixel};
    }
    /** la case d'un visage au temps local : elle suit son point (et sa taille) si elle a été suivie ; null : ce visage n'est pas à l'image à ce moment-là */
    function faceAt(b, local) {
        if ((b.a != null && local < b.a - 1e-6) || (b.z != null && local > b.z + 1e-6)) return null;
        const p = b.track?.length ? trackAt(b.track, local) : null, p0 = b.track?.[0]; if (!p) return {x: b.x, y: b.y, w: b.w, h: b.h};
        if (!p.w || !p0.w) return {x: b.x + (p.fx - p0.fx) * 100, y: b.y + (p.fy - p0.fy) * 100, w: b.w, h: b.h};
        const w = b.w * p.w / p0.w, h = b.h * p.h / p0.h; return {x: b.x + b.w / 2 + (p.fx - p0.fx) * 100 - w / 2, y: b.y + b.h / 2 + (p.fy - p0.fy) * 100 - h / 2, w, h};
    }
    const FACE_PTS = 4000, FACE_MAX = 40; // positions par visage, visages par morceau
    /** les moments à regarder d'un morceau : un tous les « step » secondes, au plus FACE_PTS (le pas s'allonge pour un très long morceau) → {times, step} */
    function faceTimes(from, to, step = 0.5) {
        const L = Math.max(0.01, to - from), st = Math.max(step, L / (FACE_PTS - 2)), n = Math.max(1, Math.ceil(L / st - 1e-9)), times = [];
        for (let i = 0; i <= n; i++) times.push(Math.round(Math.min(to - 0.02, from + i * st) * 1000) / 1000); return {times: [...new Set(times)], step: st};
    }
    /** toute la vidéo, image après image : on rend la main entre deux (breathe), on s'arrête quand on veut (stopped) ; ce qui est déjà trouvé reste */
    async function scanFaces(times, grab, detect, {onStep = null, stopped = null, breathe = null} = {}) {
        const frames = [];
        for (let i = 0; i < times.length; i++) {
            if (stopped?.()) return {frames, stopped: true};
            const img = await grab(times[i]); if (stopped?.()) return {frames, stopped: true};
            const r = await detect(img) || {}; frames.push({t: times[i], boxes: r.boxes || [], how: r.how || ''});
            onStep?.((i + 1) / times.length, frames); await breathe?.();
        }
        return {frames, stopped: false};
    }
    /** les cases trouvées image par image → un visage = une case qui avance : la plus proche (là où il allait), de taille voisine ; un visage perdu
     *  pendant moins de « gap » secondes reste suivi (entre deux images, la place est interpolée). a / z : l'image regardée d'avant et celle d'après,
     *  pour qu'il ne se voie pas entre deux ; sans borne au début et à la fin du morceau. Le plus présent d'abord. */
    function faceLink(frames, {gap = 2} = {}) {
        const open = [], done = [], C = b => [b.x + b.w / 2, b.y + b.h / 2];
        frames.forEach((fr, i) => {
            for (let k = open.length - 1; k >= 0; k--) if (fr.t - open[k].p.at(-1).t > gap + 1e-9) done.push(...open.splice(k, 1));
            const pairs = [];
            open.forEach((tr, k) => { const L = tr.p.at(-1), M = tr.p.at(-2), dt = fr.t - L.t, vx = M ? (L.cx - M.cx) / Math.max(1e-6, L.t - M.t) : 0, vy = M ? (L.cy - M.cy) / Math.max(1e-6, L.t - M.t) : 0, px = L.cx + vx * dt * 0.7, py = L.cy + vy * dt * 0.7;
                fr.boxes.forEach((b, j) => { const [cx, cy] = C(b), size = Math.max(2, (L.w + L.h + b.w + b.h) / 4), dist = Math.min(Math.hypot(cx - px, cy - py), Math.hypot(cx - L.cx, cy - L.cy)) / size, ratio = Math.max(b.w / L.w, L.w / b.w);
                    if (dist < 1.2 + 0.4 * (i - tr.last - 1) && ratio < 2.2) pairs.push([dist + (ratio - 1) * 0.3, k, j]); }); });
            const usedT = new Set(), usedB = new Set(); pairs.sort((x, y) => x[0] - y[0]);
            const point = b => { const [cx, cy] = C(b); return {t: fr.t, cx, cy, w: b.w, h: b.h}; };
            pairs.forEach(([, k, j]) => { if (usedT.has(k) || usedB.has(j)) return; usedT.add(k); usedB.add(j); open[k].p.push(point(fr.boxes[j])); open[k].last = i; });
            fr.boxes.forEach((b, j) => { if (!usedB.has(j)) open.push({p: [point(b)], first: i, last: i}); });
        });
        const N = frames.length, mid = (v, k) => (v[Math.max(0, k - 1)] + 2 * v[k] + v[Math.min(v.length - 1, k + 1)]) / 4, top = (v, k) => Math.max(v[Math.max(0, k - 1)], v[k], v[Math.min(v.length - 1, k + 1)]);
        return [...done, ...open].map(tr => {
            const X = tr.p.map(q => q.cx), Y = tr.p.map(q => q.cy), WW = tr.p.map(q => q.w), HH = tr.p.map(q => q.h); // adouci : la place en moyenne, la taille au plus grand (on déborde plutôt que d'en montrer)
            const track = faceThin(tr.p.map((q, k) => ({t: q.t, fx: r5(clamp(mid(X, k) / 100, 0, 1)), fy: r5(clamp(mid(Y, k) / 100, 0, 1)), w: r3(top(WW, k)), h: r3(top(HH, k))}))), p0 = track[0];
            const o = {x: p0.fx * 100 - p0.w / 2, y: p0.fy * 100 - p0.h / 2, w: p0.w, h: p0.h, track, src: 'auto', seen: tr.p.length};
            if (tr.first > 0) o.a = frames[tr.first - 1].t; if (tr.last < N - 1) o.z = frames[tr.last + 1].t; return o;
        }).sort((p, q) => q.seen * q.w * q.h - p.seen * p.w * p.h).slice(0, FACE_MAX).map((o, i) => ({id: `a${i}`, ...o}));
    }
    /** un chemin allégé : un point que ses voisins redonnent (à « tol » % de l'image près) s'en va — un visage qui ne bouge pas : deux points au lieu de mille */
    function faceThin(track, tol = 0.4) {
        if (track.length < 3) return track; const out = [track[0]], off = (a, b, p) => { const f = (p.t - a.t) / Math.max(1e-6, b.t - a.t), d = (k, m) => Math.abs((a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * f - (p[k] || 0)) * m; return Math.max(d('fx', 100), d('fy', 100), d('w', 1), d('h', 1)); };
        for (let a = 0; a < track.length - 1;) { let b = a + 1; while (b + 1 < track.length && b - a < 400) { let ok = true; for (let k = a + 1; k <= b && ok; k++) ok = off(track[a], track[b + 1], track[k]) <= tol; if (!ok) break; b++; } out.push(track[b]); a = b; }
        return out;
    }
    /** la case d'un visage déplacée ou agrandie au moment « local » : tout son chemin suit (dx, dy en % de l'image ; k : la taille × k) */
    function faceEdit(b, {dx = 0, dy = 0, kw = 1, kh = kw} = {}) {
        const w = clamp(b.w * kw, 1, 100), h = clamp(b.h * kh, 1, 100), kx = w / b.w, ky = h / b.h, o = {...b, x: b.x + b.w / 2 + dx - w / 2, y: b.y + b.h / 2 + dy - h / 2, w, h};
        if (b.track?.length) o.track = b.track.map(p => ({...p, ...(p.w ? {w: p.w * kx, h: p.h * ky} : {})})); return o;
    }
    /** les cases rendues par FaceDetector (pixels) → % de l'image, un peu agrandies (le flou déborde le visage) */
    const boxesFromDetect = (list, W, H, grow = 0.25) => (list || []).map((r, i) => { const bb = r.boundingBox || r, w = bb.width * (1 + grow), h = bb.height * (1 + grow * 1.2); return {id: `f${i}`, x: (bb.x - (w - bb.width) / 2) / W * 100, y: (bb.y - (h - bb.height) / 2) / H * 100, w: w / W * 100, h: h / H * 100}; });

    /* ═════════ 9 écran partagé et mosaïques ═════════ */
    const LAYOUTS = [['2h', '◫ 2 côte à côte'], ['2v', '⬒ 2 l’un sur l’autre'], ['3', '◧ 3 : une grande et deux petites'], ['3h', '▥ 3 en colonnes'], ['4', '⊞ 4 en grille'], ['pip-br', '◲ Image dans l’image, en bas à droite'], ['pip-bl', '◱ Image dans l’image, en bas à gauche'], ['pip-tr', '◳ Image dans l’image, en haut à droite'], ['pip-tl', '◰ Image dans l’image, en haut à gauche']];
    /** les cases d'une disposition, en % de l'écran ; gap : l'espace entre les cases (en %) */
    function layoutCells(id, gap = 1) {
        const g = clamp(num(gap, 1), 0, 10), h2 = (100 - g) / 2, t3 = (100 - 2 * g) / 3;
        switch (id) {
            case '2h': return [{x: 0, y: 0, w: h2, h: 100}, {x: h2 + g, y: 0, w: h2, h: 100}];
            case '2v': return [{x: 0, y: 0, w: 100, h: h2}, {x: 0, y: h2 + g, w: 100, h: h2}];
            case '3': return [{x: 0, y: 0, w: 66 - g / 2, h: 100}, {x: 66 + g / 2, y: 0, w: 34 - g / 2, h: h2}, {x: 66 + g / 2, y: h2 + g, w: 34 - g / 2, h: h2}];
            case '3h': return [0, 1, 2].map(i => ({x: i * (t3 + g), y: 0, w: t3, h: 100}));
            case '4': return [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => ({x: i * (h2 + g), y: j * (h2 + g), w: h2, h: h2}));
            default: { const m = /^pip-(t|b)(l|r)$/.exec(id || ''); if (!m) return []; const w = 32, h = 32, x = m[2] === 'l' ? 3 : 100 - w - 3, y = m[1] === 't' ? 4 : 100 - h - 4; return [{x: 0, y: 0, w: 100, h: 100, main: true}, {x, y, w, h}]; }
        }
    }
    /** une source (vw × vh) qui REMPLIT une case : la case de l'incrustation (x, y, w en % de l'écran W × H) et le recadrage (tf : cl, cr, ct, cb en %) */
    function cellPlace(cell, vw, vh, W, H) {
        const cx = cell.x / 100 * W, cy = cell.y / 100 * H, cw = cell.w / 100 * W, ch = cell.h / 100 * H, k = Math.max(cw / vw, ch / vh), w = vw * k, h = vh * k;
        const cl = (w - cw) / 2 / w, ct = (h - ch) / 2 / h, r4 = v => Math.round(v * 10000) / 100;
        return {x: Math.round((cx - cl * w) / W * 10000) / 100, y: Math.round((cy - ct * h) / H * 10000) / 100, w: Math.round(w / W * 10000) / 100, tf: {cl: r4(cl), cr: r4(cl), ct: r4(ct), cb: r4(ct)}};
    }

    /* ═════════ 11 courbe de vitesse ═════════ */
    const SPEED_PRESETS = {slowmid: [[0, 1], [0.35, 1], [0.5, 0.3], [0.65, 1], [1, 1]], fastmid: [[0, 1], [0.3, 1], [0.5, 3], [0.7, 1], [1, 1]], slowend: [[0, 1], [0.6, 1], [1, 0.25]], slowstart: [[0, 0.25], [0.4, 1], [1, 1]], ramp3: [[0, 1], [0.3, 0.35], [0.7, 2.5], [1, 1]]};
    const SPEED_LIST = [['slowmid', '🐢 Ralentir au milieu'], ['fastmid', '🐇 Accélérer au milieu'], ['slowend', '🐢 Ralentir à la fin'], ['slowstart', '🐢 Ralentir au début'], ['ramp3', '📈 Ralentir, accélérer, revenir']];
    /** la courbe : [{u (0 … 1 dans le morceau, en temps de la source), v (vitesse 0,1 … 10)}], le début et la fin toujours là ; null = vitesse simple */
    function scurveClean(sc) {
        if (!Array.isArray(sc)) return null;
        let p = sc.map(q => (Array.isArray(q) ? {u: q[0], v: q[1]} : q)).filter(q => isObj(q) && Number.isFinite(Number(q.u)) && Number.isFinite(Number(q.v))).map(q => ({u: r6(clamp(Number(q.u), 0, 1)), v: r6(clamp(Number(q.v), 0.1, 10))}));
        p.sort((a, b) => a.u - b.u); p = p.filter((q, i) => !i || q.u - p[i - 1].u > 1e-3).slice(0, 12);
        if (!p.length) return null; if (p[0].u > 0) p.unshift({u: 0, v: p[0].v}); if (p.at(-1).u < 1) p.push({u: 1, v: p.at(-1).v});
        if (p.length < 2 || p.every(q => q.v === p[0].v)) return null;
        return p;
    }
    /** les segments, avec le temps (sur la frise) passé dans chacun : ∫ S du / v(u), v linéaire → logarithme */
    function scurveTable(c) {
        const p = scurveClean(c?.scurve); if (!p) return null; const S = Math.max(0.01, Number(c.to) - Number(c.from)); let acc = 0; const seg = [];
        for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], du = b.u - a.u, dv = b.v - a.v, T = Math.abs(dv) < 1e-9 ? S * du / a.v : S * du / dv * Math.log(b.v / a.v); seg.push({a, b, t0: acc, T}); acc += T; }
        return {S, seg, len: acc};
    }
    const scurveLen = c => scurveTable(c)?.len ?? null;
    /** dt (temps sur la frise depuis le début du morceau) → {u, v} */
    function scurveAt(c, dt) {
        const tb = scurveTable(c); if (!tb) return null; const t = clamp(dt, 0, tb.len);
        let s = tb.seg.find(x => t <= x.t0 + x.T + 1e-12) || tb.seg.at(-1); const k = t - s.t0, {a, b} = s, du = b.u - a.u, dv = b.v - a.v;
        if (Math.abs(dv) < 1e-9) return {u: a.u + k * a.v / tb.S, v: a.v};
        const v = a.v * Math.exp(k * dv / (tb.S * du)); return {u: clamp(a.u + (v - a.v) * du / dv, 0, 1), v};
    }
    /** la place lue dans la source (à l'envers : depuis la fin) et la vitesse de lecture */
    const scurveLocal = (c, dt) => { const r = scurveAt(c, dt); if (!r) return null; const S = Number(c.to) - Number(c.from); return c.rev ? Number(c.to) - r.u * S : Number(c.from) + r.u * S; };
    const scurveRate = (c, local) => { const p = scurveClean(c?.scurve); if (!p) return null; const S = Math.max(0.01, Number(c.to) - Number(c.from)), u = clamp(c.rev ? (Number(c.to) - local) / S : (local - Number(c.from)) / S, 0, 1); for (let i = 1; i < p.length; i++) if (u <= p[i].u) { const a = p[i - 1], b = p[i], f = (u - a.u) / Math.max(1e-9, b.u - a.u); return a.v + (b.v - a.v) * f; } return p.at(-1).v; };

    /* ═════════ 12 égaliseur ═════════ */
    const EQ_BANDS = [{type: 'lowshelf', f: 80, q: 0.7}, {type: 'peaking', f: 250, q: 1}, {type: 'peaking', f: 1000, q: 1}, {type: 'peaking', f: 4000, q: 1}, {type: 'highshelf', f: 10000, q: 0.7}];
    const EQ_PRESETS = {voice: [-6, -2, 2, 4, 1], warm: [3, 2, 0, -1, -2], bright: [-1, 0, 0, 2, 4], phone: [-12, -4, 3, 2, -12], hum: [-9, 0, 0, 0, 0]};
    const EQ_LIST = [['voice', '🗣️ Voix plus claire'], ['warm', '🔥 Plus chaud'], ['bright', '✨ Plus brillant'], ['phone', '📞 Comme au téléphone'], ['hum', '〰️ Moins de grondement']];
    function eqClean(eq) {
        if (!isObj(eq) || !Array.isArray(eq.bands)) return null;
        const bands = EQ_BANDS.map((d, i) => { const b = isObj(eq.bands[i]) ? eq.bands[i] : {}; return {type: d.type, f: Math.round(clamp(num(b.f, d.f), 20, 20000)), g: Math.round(clamp(num(b.g, 0), -18, 18) * 10) / 10, q: Math.round(clamp(num(b.q, d.q), 0.2, 12) * 100) / 100}; });
        if (bands.every(b => !b.g)) return eq.on === false ? null : (eq.keep ? {on: eq.on !== false, bands} : null);
        return {on: eq.on !== false, bands};
    }
    /** le gain (dB) d'un filtre biquad à la fréquence f (formules RBJ, comme BiquadFilterNode) */
    function biquadDb(type, f0, gain, Q, f, sr = 48000) {
        const A = Math.pow(10, gain / 40), w0 = 2 * Math.PI * f0 / sr, cs = Math.cos(w0), sn = Math.sin(w0);
        let b0, b1, b2, a0, a1, a2;
        if (type === 'peaking') { const al = sn / (2 * Q); b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; }
        else { const S = 1, al = sn / 2 * Math.sqrt((A + 1 / A) * (1 / S - 1) + 2), sq = 2 * Math.sqrt(A) * al;
            if (type === 'lowshelf') { b0 = A * ((A + 1) - (A - 1) * cs + sq); b1 = 2 * A * ((A - 1) - (A + 1) * cs); b2 = A * ((A + 1) - (A - 1) * cs - sq); a0 = (A + 1) + (A - 1) * cs + sq; a1 = -2 * ((A - 1) + (A + 1) * cs); a2 = (A + 1) + (A - 1) * cs - sq; }
            else { b0 = A * ((A + 1) + (A - 1) * cs + sq); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - sq); a0 = (A + 1) - (A - 1) * cs + sq; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - sq; } }
        const w = 2 * Math.PI * f / sr, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
        const nr = b0 + b1 * c1 + b2 * c2, ni = -(b1 * s1 + b2 * s2), dr = a0 + a1 * c1 + a2 * c2, di = -(a1 * s1 + a2 * s2);
        return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di));
    }
    /** la courbe de l'égaliseur : n fréquences de 20 Hz à 20 kHz (échelle log) → [[f, dB]] */
    function eqCurve(eq, n = 64, sr = 48000) {
        const e = eqClean({...eq, keep: true}) || {bands: EQ_BANDS.map(b => ({...b, g: 0}))}, out = [];
        for (let i = 0; i < n; i++) { const f = 20 * Math.pow(1000, i / (n - 1)); out.push([f, e.bands.reduce((s, b) => s + (b.g ? biquadDb(b.type, b.f, b.g, b.q, f, sr) : 0), 0)]); }
        return out;
    }

    /* ═════════ 13 panoramique, solo, muet (par piste) ═════════ */
    /** {gain, pan} d'une piste : muette → 0 ; si une piste est en solo, les autres se taisent */
    function trackMix(tracks, id) {
        const L = Array.isArray(tracks) ? tracks : [], t = L.find(x => x.id === id), anySolo = L.some(x => x.solo);
        if (!t) return {gain: anySolo ? 0 : 1, pan: 0};
        return {gain: t.mute || (anySolo && !t.solo) ? 0 : 1, pan: clamp(num(t.pan, 0), -1, 1)};
    }

    /* ═════════ 14 crêtes du son (forme d'onde sous les morceaux) ═════════ */
    /** x : Float32Array (mono), n cases → Float32Array des crêtes (0 … 1) */
    function peaks(x, n) {
        const out = new Float32Array(Math.max(1, n)), k = x.length / out.length;
        for (let i = 0; i < out.length; i++) { let m = 0; const a = Math.floor(i * k), b = Math.min(x.length, Math.max(a + 1, Math.floor((i + 1) * k))); for (let j = a; j < b; j++) { const v = Math.abs(x[j]); if (v > m) m = v; } out[i] = Math.min(1, m); }
        return out;
    }
    /** les crêtes d'un passage (de a à b secondes) d'une suite de crêtes à « rate » valeurs par seconde → n valeurs */
    function peaksSlice(pk, rate, a, b, n) {
        const out = new Float32Array(Math.max(1, n)), ia = a * rate, ib = b * rate, k = (ib - ia) / out.length;
        for (let i = 0; i < out.length; i++) { let m = 0; const s = Math.floor(ia + i * k), e = Math.max(s + 1, Math.floor(ia + (i + 1) * k)); for (let j = Math.max(0, s); j < Math.min(pk.length, e); j++) if (pk[j] > m) m = pk[j]; out[i] = m; }
        return out;
    }

    /* ═════════ 15 silences (le calcul de « Raccourcir les longs blancs » de l'éditeur son) ═════════ */
    function frameRms(x, hop) { const n = Math.floor(x.length / hop), out = new Float32Array(n); for (let f = 0; f < n; f++) { let s = 0; for (let i = f * hop; i < (f + 1) * hop; i++) s += x[i] * x[i]; out[f] = Math.sqrt(s / hop); } return out; }
    function percentile(a, p) { const s = Float32Array.from(a).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; }
    /** les blancs plus longs que minS (seuil : 3 × le 10e centile du volume, comme l'éditeur son) ; keep : le blanc gardé, partagé de chaque côté.
     *  → [{a, b}] en secondes du son : ce qui est À ENLEVER */
    function silenceRanges(x, sr, {minS = 1.5, keep = 0.4, k = 3, floor = 1e-4} = {}) {
        const hop = Math.max(1, Math.round(sr * 0.02)), rms = frameRms(x, hop), thr = Math.max(floor, Math.min(percentile(rms, 0.1) * k, Math.max(0.003, percentile(rms, 0.9) * 0.35 * Math.min(1.25, Math.sqrt(k / 3))))), out = []; let q = -1; // une musique au niveau régulier n'est pas un blanc : le seuil reste loin sous le son fort
        for (let f = 0; f <= rms.length; f++) { const quiet = f < rms.length && rms[f] < thr; if (quiet && q < 0) q = f; if (!quiet && q >= 0) { const a = q * hop / sr, b = Math.min(x.length, f * hop) / sr; if (b - a > minS) out.push({a: Math.round((a + keep / 2) * 1000) / 1000, b: Math.round((b - keep / 2) * 1000) / 1000}); q = -1; } }
        return out.filter(r => r.b - r.a > 0.05);
    }
    /** un morceau (temps de la source from … to) dont on enlève des passages (temps de la source) → les morceaux qui restent (copies, ids neufs) */
    function cutClip(c, ranges, nid) {
        const R = (ranges || []).map(r => ({a: Math.max(Number(c.from), r.a), b: Math.min(Number(c.to), r.b)})).filter(r => r.b - r.a > 0.01).sort((x, y) => x.a - y.a), keep = []; let s = Number(c.from);
        for (const r of R) { if (r.a > s + 0.02) keep.push([s, r.a]); s = Math.max(s, r.b); }
        if (Number(c.to) > s + 0.02) keep.push([s, Number(c.to)]);
        return keep.map(([a, b], i) => { const x = JSON.parse(JSON.stringify(c)); x.id = i ? nid() : c.id; x.from = Math.round(a * 1000) / 1000; x.to = Math.round(b * 1000) / 1000; if (i) x.tr = {type: 'none', d: 1}; delete x.scurve; delete x.kf; return x; });
    }
    /** des passages proches (moins de gap s d'écart) mis ensemble */
    function mergeRanges(list, gap = 0.05) { const s = [...(list || [])].filter(r => r.b > r.a).sort((x, y) => x.a - y.a), out = []; for (const r of s) { const L = out.at(-1); if (L && r.a <= L.b + gap) L.b = Math.max(L.b, r.b); else out.push({a: r.a, b: r.b}); } return out; }

    /* ── 15 suite : couper des passages de la FRISE (secondes du film), sur toutes les pistes ensemble ou sur une seule ── */
    const rampOf = c => { const r = c?.ramp; if (!isObj(r)) return null; const a = clamp(num(r.a, 1), 0.1, 10), b = clamp(num(r.b, 1), 0.1, 10); return Math.abs(a - b) < 1e-6 && Math.abs(a - 1) < 1e-6 ? null : {a, b}; };
    /** la durée d'un morceau sur la frise (arrêt sur image, courbe, rampe, vitesse : comme le montage) */
    function lenOf(c) {
        if (Number(c?.freeze) > 0) return clamp(Number(c.freeze), 0.2, 30);
        const sc = Array.isArray(c?.scurve) ? scurveLen(c) : null; if (sc != null) return sc;
        const L = Math.max(0, num(c?.to, 0) - num(c?.from, 0)), r = rampOf(c); return r ? 2 * L / (r.a + r.b) : L / spd(c);
    }
    /** l'inverse : la place dans la source → les secondes de frise depuis le début du morceau */
    function dtOf(c, local) {
        const S = Math.max(1e-6, Number(c.to) - Number(c.from)), adv = clamp(c.rev ? Number(c.to) - local : local - Number(c.from), 0, S), tb = Array.isArray(c.scurve) && !c.freeze ? scurveTable(c) : null;
        if (tb) { const u = adv / S, s = tb.seg.find(x => u <= x.b.u + 1e-12) || tb.seg.at(-1), {a, b} = s, dv = b.v - a.v, du = b.u - a.u; if (Math.abs(dv) < 1e-9) return s.t0 + S * (u - a.u) / a.v; return s.t0 + S * du / dv * Math.log((a.v + dv * (u - a.u) / du) / a.v); }
        const r = rampOf(c); if (r) { const k = (r.b - r.a) / Math.max(1e-6, lenOf(c)); return Math.abs(k) < 1e-9 ? adv / r.a : (-r.a + Math.sqrt(Math.max(0, r.a * r.a + 2 * k * adv))) / k; }
        return adv / spd(c);
    }
    /** le bout d'un morceau, de t0 à t1 (secondes de frise depuis son début) : la même image au même moment, à la même vitesse (rampe et courbe comprises) */
    function clipPart(c, t0, t1) {
        const x = clone(c), F = Number(c.from), S = Number(c.to) - F, put = (p, q) => { if (c.rev) { x.from = r6(Number(c.to) - q); x.to = r6(Number(c.to) - p); } else { x.from = r6(F + p); x.to = r6(F + q); } }, flat = v => { delete x.scurve; delete x.ramp; if (Math.abs(v - 1) > 1e-6) x.speed = r6(v); else delete x.speed; };
        const sc = Array.isArray(c.scurve) ? scurveClean(c.scurve) : null, r = rampOf(c);
        if (sc) {
            const a = scurveAt(c, t0), b = scurveAt(c, t1), W = Math.max(1e-6, b.u - a.u), pts = [{u: 0, v: r6(a.v)}, ...sc.filter(q => q.u > a.u + W * 2e-3 && q.u < b.u - W * 2e-3).map(q => ({u: r6((q.u - a.u) / W), v: q.v})), {u: 1, v: r6(b.v)}];
            put(a.u * S, b.u * S); if (pts.every(q => Math.abs(q.v - pts[0].v) < 1e-6)) flat(pts[0].v); else x.scurve = pts;
        } else if (r) {
            const D = lenOf(c), k = (r.b - r.a) / D, adv = t => r.a * t + k * t * t / 2, a = r.a + k * t0, b = r.a + k * t1; put(adv(t0), adv(t1)); if (Math.abs(a - b) < 1e-6) flat(a); else x.ramp = {a: r6(a), b: r6(b)};
        } else put(t0 * spd(c), t1 * spd(c));
        return x;
    }
    /** ce qui reste de list une fois R enlevé (des passages [{a, b}]) */
    function minus(list, R) { let out = list.map(p => ({...p})); for (const r of R) out = out.flatMap(p => (r.b <= p.a || r.a >= p.b ? [p] : [{a: p.a, b: r.a}, {a: r.b, b: p.b}].filter(q => q.b - q.a > 1e-9))); return out; }
    /** les passages à couper remis en ordre pour que TOUT reste calé : rien près d'un fondu enchaîné de Vidéo 1 (il raccourcirait et décalerait la suite),
     *  et pas de miette de morceau (moins de 0,06 s ; 0,2 s pour une image figée) : elle part avec le blanc. L : layoutV1(P) */
    function cutRanges(L, ranges) {
        let R = mergeRanges(ranges.map(r => ({a: Math.max(0, Number(r.a)), b: Number(r.b)})), 0);
        const guard = L.filter(x => x.cross > 0).map(x => ({a: x.at - x.cross, b: x.at + 2 * x.cross})); R = minus(R, guard).filter(r => r.b - r.a > 0.02);
        L.forEach(x => { const min = Number(x.c.freeze) > 0 ? 0.2 : 0.06; minus([{a: x.at, b: x.end}], R).forEach(p => { if (p.b - p.a < min) R.push(p); }); R = mergeRanges(R, 1e-6); });
        return R;
    }
    /** un moment du film → le même moment une fois les passages R enlevés */
    const cutMap = R => t => { let s = 0; for (const r of R) { if (t >= r.b) s += r.b - r.a; else { if (t > r.a) s += t - r.a; break; } } return r6(t - s); };
    /** la piste d'un élément (sans rien changer) */
    const laneOf = (P, c, list) => { if (list === 'v1') return P.tracks.find(t => t.kind === 'main')?.id || 'V1'; const k = {v2: 'v', texts: 't', audio: 'a'}[list], id = typeof c.track === 'number' ? `A${c.track}` : c.track; return P.tracks.some(t => t.id === id && t.kind === k) ? id : P.tracks.find(t => t.kind === k)?.id || ''; };
    const TIMED = ['kf', 'track'];
    /** coupe les passages « ranges » (secondes du film). how : 'all' = toutes les pistes ensemble (images, sons, titres, chapitres, marqueurs, calques : tout reste calé) ;
     *  'one' = la piste « track » seulement, sa suite se resserre ; 'hole' = la piste « track » seulement, un trou à la place du blanc : rien ne se décale.
     *  → {n, sec, ranges} ; layoutV1 : celui du montage ; isImg(c) : une photo (elle raccourcit au lieu d'être coupée en deux) */
    function cutTimeline(P, ranges, {how = 'all', track = '', nid, layoutV1, isImg = () => false}) {
        const main = laneOf(P, null, 'v1'), v1 = how === 'all' || track === main, L = layoutV1(P), R = v1 ? cutRanges(L, ranges) : mergeRanges(ranges, 0), m = how === 'hole' && !v1 ? t => r6(t) : cutMap(R), born = new Map();
        if (!R.length) return {n: 0, sec: 0, ranges: R};
        const cut = (c, at, len, list) => {
            const parts = minus([{a: at, b: at + len}], R).filter(p => p.b - p.a > (list === 'v1' ? 1e-6 : 0.04)); if (!parts.length) { born.set(c.id, []); return []; }
            if (parts.length === 1 && Math.abs(parts[0].a - at) < 1e-6 && Math.abs(parts[0].b - at - len) < 1e-6) return [{x: c, a: at, b: at + len}];
            const tot = parts.reduce((s, p) => s + p.b - p.a, 0), still = (Number(c.freeze) > 0 || (isImg(c) && !Object.values(c.kf || {}).some(k => k?.length))) && !(how === 'hole' && !v1);
            if (still) { if (Number(c.freeze) > 0) c.freeze = r6(tot); else c.to = r6(Number(c.from) + tot * spd(c)); return [{x: c, a: parts[0].a, b: parts.at(-1).b}]; }
            const out = parts.map((p, i) => {
                const x = clipPart(c, p.a - at, p.b - at), last = i === parts.length - 1; if (i) { x.id = nid({v1: 'v', v2: 'i', audio: 'a'}[list] || 'v'); if (x.tr) x.tr = {type: 'none', d: 1}; }
                if (parts.length > 1) { if (i && x.fadeIn) x.fadeIn = 0; if (!last && x.fadeOut) x.fadeOut = 0; if (list === 'v2' && c.fade !== false) x.fade = !i && c.fade !== 'out' ? 'in' : last && c.fade !== 'in' ? 'out' : false; } // le fondu au vrai début et à la vraie fin seulement
                return {x, a: p.a, b: p.b};
            });
            born.set(c.id, out); return out;
        };
        const lanes = (P, list) => { P[list] = (P[list] || []).flatMap(c => { if (how !== 'all' && laneOf(P, c, list) !== track) return [c]; return cut(c, Number(c.at) || 0, lenOf(c), list).map(({x, a}) => { x.at = m(a); return x; }); }); };
        const V = v1 ? L.flatMap(x => cut(x.c, x.at, x.end - x.at, 'v1')) : []; if (v1) P.v1.splice(0, P.v1.length, ...V.map(o => o.x));
        lanes(P, 'v2'); lanes(P, 'audio');
        if (how === 'all') {
            P.texts = (P.texts || []).filter(x => {
                const at = Number(x.at) || 0, parts = minus([{a: at, b: at + Number(x.dur)}], R); if (!parts.length) return false; const a2 = m(at), dur = r6(m(at + Number(x.dur)) - a2); if (Math.abs(dur - x.dur) > 1e-6) {
                    const inCut = t => R.some(r => at + t > r.a + 1e-9 && at + t < r.b - 1e-9), move = l => l.filter(p => !inCut(Number(p.t))).map(p => ({...p, t: r6(m(at + Number(p.t)) - a2)}));
                    TIMED.forEach(k => { if (Array.isArray(x[k])) x[k] = move(x[k]); else if (isObj(x[k])) Object.keys(x[k]).forEach(q => { if (Array.isArray(x[k][q])) x[k][q] = move(x[k][q]); }); }); x.dur = Math.max(0.05, dur); }
                x.at = a2; return true;
            });
            ['chapters', 'markers'].forEach(k => (P[k] || []).forEach(q => { q.t = m(Number(q.t)); }));
            P.adj = (P.adj || []).filter(a => { const s = m(a.at), e = m(a.at + a.dur); if (e - s < 0.05) return false; a.at = s; a.dur = r6(e - s); return true; });
        }
        // le son détaché d'une vidéo coupée : chaque bout d'image garde SON bout de son
        [...P.v1, ...P.v2].forEach(c => { const l = c.detached && born.get(c.detached); if (!l) return; if (!l.length) { delete c.detached; return; } const me = [...born.values()].flat().find(o => o.x === c); const ov = o => Math.min(o.b, me.b) - Math.max(o.a, me.a); c.detached = (me ? [...l].sort((p, q) => ov(q) - ov(p))[0] : l[0]).x.id; });
        anchorGroups(P, layoutV1(P));
        return {n: R.length, sec: R.reduce((s, r) => s + r.b - r.a, 0), ranges: R};
    }

    /* ═════════ 16 monter par le texte ═════════ */
    /** les phrases barrées (lignes de la transcription {t, end}) → les passages à enlever, en temps de la source */
    const struckRanges = (lines, struck) => mergeRanges((lines || []).filter((l, i) => struck.has(i)).map((l, i, arr) => ({a: Number(l.t), b: Number(l.end) || Number(arr[i + 1]?.t) || Number(l.t) + 2})), 0.3);

    /* ═════════ 17 changements de plan ═════════ */
    /** l'histogramme des couleurs d'une petite image (4 × 4 × 4 cases), normalisé */
    function hist(d, bins = 4) { const h = new Float32Array(bins ** 3), s = 256 / bins; let n = 0; for (let i = 0; i < d.length; i += 4) { h[((d[i] / s | 0) * bins + (d[i + 1] / s | 0)) * bins + (d[i + 2] / s | 0)]++; n++; } if (n) for (let i = 0; i < h.length; i++) h[i] /= n; return h; }
    const histDiff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / 2; };
    /** diffs[i] : l'écart entre l'image i−1 et i (0 … 1), times[i] son temps → les coupes (au-dessus du seuil, minGap s d'écart au moins) */
    function sceneCuts(diffs, times, thr = 0.35, minGap = 0.6) {
        const out = []; for (let i = 1; i < diffs.length; i++) { if (diffs[i] < thr) continue; const t = times[i]; const L = out.at(-1); if (L && t - L.t < minGap) { if (diffs[i] > L.d) { L.t = t; L.d = diffs[i]; } continue; } out.push({t, d: diffs[i]}); }
        return out;
    }

    /* ═════════ 18 marqueurs ═════════ */
    const MARK_COLORS = ['#e5484d', '#f5a524', '#30a46c', '#055dff', '#8e4ec6'];
    const markersClean = list => (Array.isArray(list) ? list : []).filter(m => isObj(m) && Number.isFinite(Number(m.t))).slice(0, 500).map((m, i) => ({id: String(m.id || `m${i}`).replace(/[^\w-]/g, '').slice(0, 20) || `m${i}`, t: Math.max(0, Math.round(Number(m.t) * 1000) / 1000), note: String(m.note || '').slice(0, 300), color: hex(m.color, MARK_COLORS[0])})).sort((a, b) => a.t - b.t);
    const nextMarker = (list, t, dir) => { const L = [...(list || [])].sort((a, b) => a.t - b.t); return dir > 0 ? L.find(m => m.t > t + 0.02) || null : [...L].reverse().find(m => m.t < t - 0.02) || null; };

    /* ═════════ 19 J K L et historique ═════════ */
    const SHUTTLE = [1, 2, 4, 8];
    /** l'état de la navette {dir (−1, 0, 1), rate} après une touche j, k ou l (plusieurs fois : plus vite) */
    function shuttle(st, key) {
        const s = st || {dir: 0, rate: 1}; if (key === 'k') return {dir: 0, rate: 1};
        const dir = key === 'j' ? -1 : 1;
        if (s.dir === dir) return {dir, rate: SHUTTLE[Math.min(SHUTTLE.length - 1, SHUTTLE.indexOf(s.rate) + 1)] || 1};
        if (s.dir === -dir && s.rate > 1) return {dir: s.dir, rate: SHUTTLE[Math.max(0, SHUTTLE.indexOf(s.rate) - 1)]}; // l'autre sens : ralentir d'abord
        return {dir, rate: 1};
    }
    /** l'historique ↶ ↷ sans limite de 300 étapes : chaque étape (le JSON du montage) est coupée en morceaux (un par élément « {"id": »,
     *  les longs morceaux à chaque clé) et chaque morceau n'est gardé QU'UNE fois pour toutes les étapes (ce qui n'a pas changé ne coûte rien) ;
     *  borné par la mémoire (maxChars caractères au total) et non par le nombre d'étapes : les plus anciennes partent quand elle est pleine.
     *  Se manie comme un tableau : length, at(i), push(s), slice(0, n), shift(), map(fn). */
    function makeHistory({maxChars = 40e6} = {}) {
        const pool = new Map(), byId = new Map(); let E = [], size = 0, next = 1;
        const split = s => { const out = []; for (const p of s.split(/(?=\{"id":)/)) { if (p.length > 2048) out.push(...p.split(/(?=,")/)); else out.push(p); } return out; };
        const intern = str => { let e = pool.get(str); if (!e) { e = {id: next++, n: 0}; pool.set(str, e); byId.set(e.id, str); size += str.length + 32; } e.n++; return e.id; };
        const release = id => { const str = byId.get(id), e = pool.get(str); if (e && --e.n <= 0) { pool.delete(str); byId.delete(id); size -= str.length + 32; } };
        const drop = ids => { ids.forEach(release); size -= ids.length * 8; };
        const H = {
            unbounded: true,
            get length() { return E.length; },
            get chars() { return size; },
            at: i => (i >= 0 && i < E.length ? E[i].map(id => byId.get(id)).join('') : undefined),
            push(s) { const ids = split(String(s)).map(intern); E.push(ids); size += ids.length * 8; while (size > maxChars && E.length > 2) H.shift(); return E.length; },
            shift() { if (!E.length) return undefined; const s = H.at(0); drop(E.shift()); return s; },
            slice(a, b) { if (a !== 0) throw new Error('slice(0, n) seulement'); const n = Math.max(0, Math.min(E.length, b ?? E.length)); while (E.length > n) drop(E.pop()); return H; },
            map(fn) { const h = makeHistory({maxChars}); for (let i = 0; i < E.length; i++) h.push(fn(H.at(i), i)); return h; },
        };
        return H;
    }

    /* ═════════ 20 slip · slide · roll (piste Vidéo 1) ═════════ */
    const spd = c => clamp(Number(c?.speed) || 1, 0.1, 10);
    const MIN = 0.1;
    /** slip : le contenu glisse dans le morceau (sa place et sa durée ne bougent pas) ; d en secondes de frise ; → le décalage fait */
    function slip(c, d, srcDur) {
        if (!Number.isFinite(srcDur)) return 0; const ds = clamp(d * spd(c), -Number(c.from), srcDur - Number(c.to));
        c.from = Math.round((Number(c.from) + ds) * 1000) / 1000; c.to = Math.round((Number(c.to) + ds) * 1000) / 1000; return ds / spd(c);
    }
    /** roll : la coupe entre le morceau i−1 et i se déplace de d (l'un s'allonge, l'autre raccourcit ; le film garde sa durée) */
    function roll(v1, i, d, srcDur, isImg = () => false) {
        const a = v1[i - 1], b = v1[i]; if (!a || !b) return 0;
        const sa = spd(a), sb = spd(b), maxA = isImg(a) ? Infinity : (srcDur(a) - Number(a.to)) / sa, minA = -(Number(a.to) - Number(a.from) - MIN) / sa;
        const minB = isImg(b) ? -Infinity : -Number(b.from) / sb, maxB = (Number(b.to) - Number(b.from) - MIN) / sb;
        const k = clamp(d, Math.max(minA, minB), Math.min(maxA, maxB));
        a.to = Math.round((Number(a.to) + k * sa) * 1000) / 1000;
        if (isImg(b)) b.to = Math.round((Number(b.to) - k * sb) * 1000) / 1000; else b.from = Math.round((Number(b.from) + k * sb) * 1000) / 1000;
        return k + 0;
    }
    /** slide : le morceau i (contenu intact) se déplace de d entre ses voisins : celui d'avant s'allonge, celui d'après raccourcit (ou l'inverse) */
    function slide(v1, i, d, srcDur, isImg = () => false) {
        const a = v1[i - 1], c = v1[i], b = v1[i + 1]; if (!a || !c || !b) return 0;
        const sa = spd(a), sb = spd(b), maxA = isImg(a) ? Infinity : (srcDur(a) - Number(a.to)) / sa, minA = -(Number(a.to) - Number(a.from) - MIN) / sa;
        const minB = isImg(b) ? -Infinity : -Number(b.from) / sb, maxB = (Number(b.to) - Number(b.from) - MIN) / sb;
        const k = clamp(d, Math.max(minA, minB), Math.min(maxA, maxB));
        a.to = Math.round((Number(a.to) + k * sa) * 1000) / 1000;
        if (isImg(b)) b.to = Math.round((Number(b.to) - k * sb) * 1000) / 1000; else b.from = Math.round((Number(b.from) + k * sb) * 1000) / 1000;
        return k + 0;
    }

    /* ═════════ 21 séquences imbriquées (un bloc de morceaux, à ouvrir, étalonner, déplacer, dupliquer) ═════════
     *  Un groupe d'avant (sans « multi ») : des morceaux de Vidéo 1. Un groupe « multi » : des morceaux de n'importe quelles pistes, collés ou non ; ils
     *  gardent leurs places les uns par rapport aux autres. Vidéo 1 n'a pas de trou : ses morceaux avancent dans l'ordre, et ceux des autres pistes
     *  suivent le premier d'entre eux (an : son id, at : sa place, off : l'écart de chacun). was / had : ce que dégrouper doit rendre. */
    const G_LISTS = ['v1', 'v2', 'audio', 'texts'];
    const groupMembers = (P, gid) => { const g = (P.groups || []).find(x => x.id === gid); return (g?.multi ? G_LISTS : ['v1']).flatMap(l => (P[l] || []).filter(c => c.grp === gid).map(c => ({list: l, c}))); };
    const durOf = (list, c) => (list === 'texts' ? Number(c.dur) || 0 : lenOf(c)), gkey = m => `${m.list}:${m.c.id}`;
    function groupClean1(g) {
        const o = {id: String(g.id).replace(/[^\w-]/g, '').slice(0, 20), name: String(g.name || '').slice(0, 80) || 'Séquence'}; const pc = colorClean(g.pc); if (pc) o.pc = pc; const mi = mirrorClean(g.mirror); if (mi) o.mirror = mi;
        if (!g.multi) return o; o.multi = true;
        if (typeof g.an === 'string' && Number.isFinite(Number(g.at)) && isObj(g.off)) { o.an = g.an.slice(0, 40); o.at = Number(g.at); o.off = Object.fromEntries(Object.entries(g.off).filter(([, v]) => Number.isFinite(Number(v))).slice(0, 5000).map(([k, v]) => [k, Number(v)])); }
        if (isObj(g.was)) { const w = Object.entries(g.was).filter(([, v]) => typeof v === 'string').slice(0, 5000); if (w.length) o.was = Object.fromEntries(w); }
        if (Array.isArray(g.had)) { const h = g.had.filter(x => isObj(x) && isObj(x.g) && x.g.id).slice(0, 100).map(x => ({i: Math.max(0, Math.round(num(x.i, 0))), g: groupClean1(x.g)})); if (h.length) o.had = h; }
        return o;
    }
    function groupsClean(P, d) {
        const inV1 = new Set((P.v1 || []).map(c => c.grp).filter(Boolean)), any = new Set(G_LISTS.flatMap(l => (P[l] || []).map(c => c.grp)).filter(Boolean));
        P.groups = (Array.isArray(d?.groups) ? d.groups : []).filter(g => isObj(g) && (g.multi ? any : inV1).has(g.id)).slice(0, 100).map(groupClean1);
        const ok = new Set(P.groups.map(g => g.id)); G_LISTS.forEach(l => (P[l] || []).forEach(c => { if (c.grp && !ok.has(c.grp)) delete c.grp; }));
        return P.groups;
    }
    /** les morceaux i0 … i1 de la piste 1 deviennent une séquence (un morceau déjà dans une autre la quitte) */
    function makeGroup(P, i0, i1, name, id) {
        const a = Math.max(0, Math.min(i0, i1)), b = Math.min(P.v1.length - 1, Math.max(i0, i1)); if (b < a) return null;
        return groupAny(P, P.v1.slice(a, b + 1).map(c => ({list: 'v1', id: c.id})), name, id);
    }
    /** des morceaux de n'importe quelles pistes [{list, id}] deviennent un groupe ; rien ne bouge. L : layoutV1(P), pour les faire suivre ensemble */
    function groupAny(P, picks, name, id, L = null) {
        const want = new Set((picks || []).map(p => `${p.list}:${p.id}`)), M = G_LISTS.flatMap(l => (P[l] || []).map(c => ({list: l, c}))).filter(m => want.has(gkey(m))); if (!M.length) return null;
        const old = clone(P.groups || []), was = {}; M.forEach(m => { if (m.c.grp) was[gkey(m)] = m.c.grp; m.c.grp = id; });
        const g = {id, name: String(name || 'Séquence').slice(0, 80), multi: true}; P.groups = (P.groups || []).filter(x => groupMembers(P, x.id).length);
        if (Object.keys(was).length) { g.was = was; const had = old.map((x, i) => ({i, g: x})).filter(x => !P.groups.some(y => y.id === x.g.id)); if (had.length) g.had = had; }
        P.groups.push(g); if (L) anchorGroups(P, L, id); return g;
    }
    /** la place de chacun par rapport au premier morceau de Vidéo 1 du groupe, notée telle quelle (rien ne bouge) */
    function anchorGroups(P, L, only = '') {
        (P.groups || []).forEach(g => {
            if (!g.multi || (only && g.id !== only)) return; const mine = L.filter(x => x.c.grp === g.id), rest = groupMembers(P, g.id).filter(m => m.list !== 'v1');
            if (!mine.length || !rest.length) { delete g.an; delete g.at; delete g.off; return; }
            const x = mine.find(y => y.c.id === g.an) || mine[0]; g.an = x.c.id; g.at = r6(x.at); g.off = Object.fromEntries(rest.map(m => [gkey(m), r6(Number(m.c.at) - x.at)]));
        });
    }
    /** à chaque dessin de la frise : si Vidéo 1 a déplacé un groupe, ses morceaux des autres pistes le suivent ; → true si quelque chose a bougé */
    function followGroups(P, L) {
        let moved = false;
        (P.groups || []).forEach(g => {
            if (!g.multi) return; const x = g.an ? L.find(y => y.c.id === g.an && y.c.grp === g.id) : null, rest = groupMembers(P, g.id).filter(m => m.list !== 'v1');
            if (!x || !rest.length || !isObj(g.off)) return anchorGroups(P, L, g.id); // le premier morceau est parti (enlevé) : le suivant sert de repère, rien ne saute
            const at = r6(x.at), same = Math.abs(at - g.at) < 1e-5, off = {};
            rest.forEach(m => {
                const k = gkey(m), c = m.c; let o = g.off[k];
                if (same) { if (o == null || !(Number(c.at) === 0 && at + o < 0)) o = r6(Number(c.at) - at); } // posé ailleurs à la main : c'est sa nouvelle place dans le groupe
                else if (P.tracks?.find(t => t.id === laneOf(P, c, m.list))?.locked) o = r6(Number(c.at) - at); // 🔒 piste verrouillée : il reste où il est
                else { if (o == null) o = r6(Number(c.at) - g.at); const n = Math.max(0, r6(at + o)); if (Math.abs(n - c.at) > 1e-6) { c.at = n; moved = true; } }
                off[k] = o;
            });
            g.at = at; g.off = off;
        });
        return moved;
    }
    const groupIdx = (P, gid) => (P.v1 || []).map((c, i) => (c.grp === gid ? i : -1)).filter(i => i >= 0);
    /** du début du premier morceau à la fin du dernier, toutes pistes : {a, b} */
    function groupSpan(P, gid, L) { const t = groupMembers(P, gid).map(m => { if (m.list === 'v1') { const x = L.find(y => y.c === m.c); return x ? [x.at, x.end] : null; } return [Number(m.c.at), Number(m.c.at) + durOf(m.list, m.c)]; }).filter(Boolean); return t.length ? {a: Math.min(...t.map(q => q[0])), b: Math.max(...t.map(q => q[1]))} : null; }
    /** dégrouper : aucun morceau ne bouge ; ceux qui venaient d'un autre groupe y retournent (l'état d'avant) */
    function ungroup(P, gid) {
        const g = (P.groups || []).find(x => x.id === gid); G_LISTS.forEach(l => (P[l] || []).forEach(c => { if (c.grp !== gid) return; const o = g?.was?.[`${l}:${c.id}`]; if (o) c.grp = o; else delete c.grp; }));
        P.groups = (P.groups || []).filter(x => x.id !== gid); const used = new Set(G_LISTS.flatMap(l => (P[l] || []).map(c => c.grp)));
        [...(g?.had || [])].sort((p, q) => p.i - q.i).forEach(h => { if (used.has(h.g.id) && !P.groups.some(x => x.id === h.g.id)) P.groups.splice(Math.min(h.i, P.groups.length), 0, h.g); });
    }
    /** le bloc avance (dir −1) ou recule (dir +1) d'un morceau dans la piste 1 ; les morceaux de cette piste pris entre deux du groupe suivent (elle n'a pas de trou) */
    function moveGroup(P, gid, dir) {
        const ix = groupIdx(P, gid); if (!ix.length) return false; const blk = P.v1.slice(ix[0], ix.at(-1) + 1), rest = P.v1.filter(c => !blk.includes(c)), pos = clamp(ix[0] + (dir < 0 ? -1 : 1), 0, rest.length);
        if (pos === ix[0]) return false; P.v1 = [...rest.slice(0, pos), ...blk, ...rest.slice(pos)]; return true;
    }
    /** le groupe posé au moment t : dans l'ordre de Vidéo 1 s'il en a des morceaux, sinon à ce moment exact (tous du même écart) ; → true s'il a bougé */
    function placeGroup(P, gid, t, layoutV1) {
        const ix = groupIdx(P, gid);
        if (ix.length) { const blk = P.v1.slice(ix[0], ix.at(-1) + 1), rest = P.v1.filter(c => !blk.includes(c)), Lr = layoutV1({...P, v1: rest}); let j = Lr.findIndex(x => t < (x.at + x.end) / 2); if (j < 0) j = rest.length; if (j === ix[0]) return false; P.v1 = [...rest.slice(0, j), ...blk, ...rest.slice(j)]; followGroups(P, layoutV1(P)); return true; }
        const M = groupMembers(P, gid); if (!M.length) return false; const a = Math.min(...M.map(m => Number(m.c.at))), d = r6(Math.max(0, t) - a); if (Math.abs(d) < 1e-6) return false; M.forEach(m => { m.c.at = r6(Number(m.c.at) + d); }); return true;
    }
    /** une copie du bloc, juste après lui, en séquence neuve (toutes ses pistes, aux mêmes écarts) */
    function dupGroup(P, gid, nid, layoutV1 = null) {
        const g0 = (P.groups || []).find(g => g.id === gid), M = groupMembers(P, gid); if (!M.length) return null; const {was, had, an, at, off, ...g1} = clone(g0 || {}), ng = {...g1, id: nid('g'), name: `${g0?.name || 'Séquence'} (copie)`.slice(0, 80)};
        const ix = groupIdx(P, gid), L0 = layoutV1 ? layoutV1(P) : null, a0 = L0 && ix.length ? L0[ix[0]].at : 0, rest = M.filter(m => m.list !== 'v1'), ids = new Map(); let first = null, d = 0;
        if (ix.length) { const copy = P.v1.slice(ix[0], ix.at(-1) + 1).map(c => { const x = {...clone(c), id: nid('v')}; ids.set(c.id, x.id); if (c.grp === gid) x.grp = ng.id; else delete x.grp; return x; }); first = copy[0]; P.v1.splice(ix.at(-1) + 1, 0, ...copy); }
        if (rest.length) {
            if (first && layoutV1) d = layoutV1(P).find(x => x.c === first).at - a0;
            else { const s = rest.map(m => [Number(m.c.at), Number(m.c.at) + durOf(m.list, m.c)]); d = Math.max(...s.map(q => q[1])) - Math.min(...s.map(q => q[0]));
                for (let k = 0; k < 500; k++) { let hit = null; for (const m of rest) { const p = Number(m.c.at) + d, q = p + durOf(m.list, m.c); hit = P[m.list].find(c => laneOf(P, c, m.list) === laneOf(P, m.c, m.list) && Number(c.at) < q - 1e-6 && p < Number(c.at) + durOf(m.list, c) - 1e-6); if (hit) { d = Number(hit.at) + durOf(m.list, hit) - Number(m.c.at); break; } } if (!hit) break; } } // la première place libre après lui, sur toutes ses pistes
            rest.forEach(m => { const x = {...clone(m.c), id: nid({v2: 'i', audio: 'a', texts: 't'}[m.list]), grp: ng.id, at: r6(Number(m.c.at) + d)}; ids.set(m.c.id, x.id); P[m.list].push(x); });
        }
        [...P.v1, ...(P.v2 || [])].forEach(c => { if (c.grp === ng.id && c.detached && ids.has(c.detached)) c.detached = ids.get(c.detached); });
        P.groups.push(ng); if (layoutV1) { const L = layoutV1(P); anchorGroups(P, L, ng.id); } return ng;
    }

    /* ═════════ 22 chutier ═════════ */
    /** étiquettes, note et favori d'un rush, repris de l'enregistrement (par son adresse) */
    function binClean(src, old) {
        if (!isObj(old)) return src;
        const tags = (Array.isArray(old.tags) ? old.tags : String(old.tags || '').split(',')).map(x => String(x).trim().slice(0, 30)).filter(Boolean).slice(0, 12);
        if (tags.length) src.tags = [...new Set(tags)]; if (old.note) src.note = String(old.note).slice(0, 500); if (old.fav) src.fav = true;
        if (Array.isArray(old.tx)) { const tx = old.tx.filter(l => isObj(l) && Number.isFinite(Number(l.t))).slice(0, 6000).map(l => ({t: Number(l.t), end: num(l.end, Number(l.t) + 2), text: String(l.text || '').slice(0, 500)})); if (tx.length) src.tx = tx; }
        return src;
    }
    function usedSources(P) { const s = new Set(); [...(P.v1 || []), ...(P.v2 || []), ...(P.audio || [])].forEach(c => s.add(c.s)); return s; }
    function binFilter(P, {q = '', fav = false, unused = false, kind = ''} = {}) {
        const used = usedSources(P), f = String(q).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        return (P.sources || []).map((s, i) => ({s, i})).filter(({s, i}) => (!fav || s.fav) && (!unused || !used.has(i)) && (!kind || s.kind === kind)
            && (!f || [s.title, s.note, ...(s.tags || [])].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(f)));
    }

    /* ═════════ 23 restauration des films de famille ═════════ */
    const CADENCES = [[16, '16 images/s (8 mm, films anciens)'], [18, '18 images/s (Super 8)'], [24, '24 images/s (son, cinéma)']];
    /** un film tourné à « film » images/s, numérisé image par image et enregistré à « file » images/s : la vitesse qui le remet à son allure */
    const conformSpeed = (film, file) => Math.round(clamp(num(film, 16) / Math.max(1, num(file, 25)), 0.1, 10) * 10000) / 10000;
    function restoreClean(r) { if (!isObj(r)) return null; const o = {on: r.on !== false, dust: clamp(num(r.dust, 0.6), 0, 1), stab: r.stab !== false, scratch: !!r.scratch}; if (CADENCES.some(c => c[0] === Number(r.film))) { o.film = Number(r.film); o.file = clamp(num(r.file, 25), 8, 60); } if ([10, 15, 25].includes(Number(r.sfps))) o.sfps = Number(r.sfps); if ([640, 1280].includes(Number(r.side))) o.side = Number(r.side); return o; }
    const med3 = (a, b, c) => (a > b ? (b > c ? b : a > c ? c : a) : (a > c ? a : b > c ? c : b));
    /** poussières : la médiane de l'image d'avant, celle-ci et celle d'après ; un pixel qui s'en écarte beaucoup (une poussière d'une seule image) prend la médiane.
     *  k (0 … 1) : la force (le seuil baisse quand elle monte). prev / next peuvent manquer (bout du film) : rien n'est changé. */
    function dustFrame(prev, cur, next, out, k = 0.6) {
        const thr = 70 - 50 * clamp(k, 0, 1);
        if (!prev || !next) { out.set(cur); return 0; }
        let n = 0;
        for (let i = 0; i < cur.length; i += 4) {
            const r = med3(prev[i], cur[i], next[i]), g = med3(prev[i + 1], cur[i + 1], next[i + 1]), b = med3(prev[i + 2], cur[i + 2], next[i + 2]);
            if (Math.abs(cur[i] - r) + Math.abs(cur[i + 1] - g) + Math.abs(cur[i + 2] - b) > thr * 3) { out[i] = r; out[i + 1] = g; out[i + 2] = b; n++; } else { out[i] = cur[i]; out[i + 1] = cur[i + 1]; out[i + 2] = cur[i + 2]; }
            out[i + 3] = cur[i + 3];
        }
        return n;
    }
    /** rayures verticales (elles restent d'une image à l'autre) : un pixel très différent de la médiane de ses 4 voisins de gauche et de droite la prend */
    function scratchFrame(d, W, H, k = 0.6) {
        const thr = 60 - 35 * clamp(k, 0, 1), row = new Uint8ClampedArray(W * 4), m = [0, 0, 0]; let n = 0;
        for (let y = 0; y < H; y++) {
            row.set(d.subarray(y * W * 4, (y + 1) * W * 4));
            for (let x = 2; x < W - 2; x++) { const i = x * 4; let off = 0;
                for (let c = 0; c < 3; c++) { const p = row[i - 8 + c], q = row[i - 4 + c], r = row[i + 4 + c], s = row[i + 8 + c], md = (p + q + r + s - Math.max(p, q, r, s) - Math.min(p, q, r, s)) / 2; m[c] = md; off += Math.abs(row[i + c] - md); }
                if (off > thr * 3 && Math.abs(row[i - 8] - row[i + 8]) < thr) { const o = (y * W + x) * 4; d[o] = m[0]; d[o + 1] = m[1]; d[o + 2] = m[2]; n++; } }
        }
        return n;
    }
    /** gris d'une image RVBA, réduit d'un facteur f (moyenne) */
    function lumaSmall(d, W, H, f) { const w = Math.max(1, Math.floor(W / f)), h = Math.max(1, Math.floor(H / f)), out = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const o = ((y * f + j) * W + x * f + i) * 4; s += 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2]; } out[y * w + x] = s / (f * f); } return {d: out, w, h}; }
    /** le décalage (dx, dy) qui pose b sur a (somme des écarts la plus petite, sur le centre de l'image) */
    function shiftBetween(a, b, w, h, R = 6) {
        let best = Infinity, bx = 0, by = 0; const m = R + 2;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { let s = 0, n = 0;
            for (let y = m; y < h - m; y += 2) for (let x = m; x < w - m; x += 2) { s += Math.abs(a[y * w + x] - b[(y + dy) * w + x + dx]); n++; }
            s /= Math.max(1, n); if (s < best - 1e-9 || (Math.abs(s - best) < 1e-9 && Math.hypot(dx, dy) < Math.hypot(bx, by))) { best = s; bx = dx; by = dy; } }
        return [bx, by];
    }
    /** le chemin du cadre (cumulé) et la correction : le chemin moins sa moyenne glissante (le saut d'une image à l'autre part, le mouvement voulu reste) */
    function jitterCorrections(shifts, win = 7) {
        const n = shifts.length, path = [[0, 0]]; for (let i = 1; i < n; i++) path.push([path[i - 1][0] + shifts[i][0], path[i - 1][1] + shifts[i][1]]);
        return path.map((p, i) => { let sx = 0, sy = 0, k = 0; for (let j = Math.max(0, i - win); j <= Math.min(n - 1, i + win); j++) { sx += path[j][0]; sy += path[j][1]; k++; } return [Math.round(sx / k - p[0]), Math.round(sy / k - p[1])]; });
    }
    /** une image décalée de (dx, dy) pixels, les bords repris du bord (pas de bande noire) */
    function shiftFrame(src, out, W, H, dx, dy) {
        for (let y = 0; y < H; y++) { const sy = clamp(y - dy, 0, H - 1); for (let x = 0; x < W; x++) { const sx = clamp(x - dx, 0, W - 1), o = (y * W + x) * 4, s = (sy * W + sx) * 4; out[o] = src[s]; out[o + 1] = src[s + 1]; out[o + 2] = src[s + 2]; out[o + 3] = src[s + 3]; } }
        return out;
    }
    /** toute la restauration d'une suite d'images RVBA (même taille) ; onStep(p) ; renvoie {frames (neuves), dust (pixels réparés), corr} */
    async function restoreFrames(frames, W, H, opt = {}, onStep = null, cancelled = null) {
        const o = restoreClean({...opt, on: true}), n = frames.length, f = Math.max(1, Math.round(Math.max(W, H) / 160)), R = Math.max(2, Math.round(Math.max(W, H) * 0.03 / f));
        let corr = frames.map(() => [0, 0]);
        if (o.stab && n > 2) { const sm = frames.map(d => lumaSmall(d, W, H, f)), sh = [[0, 0]]; for (let i = 1; i < n; i++) { sh.push(shiftBetween(sm[i - 1].d, sm[i].d, sm[i].w, sm[i].h, R)); if (i % 8 === 0) { onStep?.(0.3 * i / n); await null; } if (cancelled?.()) throw new Error('cancel'); }
            corr = jitterCorrections(sh.map(([x, y]) => [x * f, y * f]), 7); }
        const out = []; let dust = 0;
        for (let i = 0; i < n; i++) {
            if (cancelled?.()) throw new Error('cancel');
            const d = new Uint8ClampedArray(frames[i].length);
            if (o.dust > 0) dust += dustFrame(frames[i - 1], frames[i], frames[i + 1], d, o.dust); else d.set(frames[i]);
            if (o.scratch) dust += scratchFrame(d, W, H, o.dust || 0.5);
            out.push(o.stab && (corr[i][0] || corr[i][1]) ? shiftFrame(d, new Uint8ClampedArray(d.length), W, H, corr[i][0], corr[i][1]) : d);
            onStep?.(0.3 + 0.7 * (i + 1) / n); if (i % 4 === 3) await null;
        }
        return {frames: out, dust, corr};
    }

    /** la même restauration au fil de l'eau, pour un film de n'importe quelle longueur : push(image) → les images finies, end() → les dernières.
     *  Neuf images en mémoire au plus (sept d'avance pour le cadre qui saute) ; le résultat est exactement celui de restoreFrames d'un seul coup.
     *  Reprendre à l'image s : redonner les images depuis s − REST_BACK et laisser tomber celles d'avant s. */
    const REST_WIN = 7, REST_BACK = 8;
    function makeRestorer(W, H, opt = {}) {
        const o = restoreClean({...opt, on: true}), f = Math.max(1, Math.round(Math.max(W, H) / 160)), R = Math.max(2, Math.round(Math.max(W, H) * 0.03 / f)), raw = new Map(), path = new Map(); let n = 0, next = 0, sm0 = null, dust = 0, most = 0;
        const make = (i, last) => {
            const cur = raw.get(i); let d = new Uint8ClampedArray(cur.length), fix = 0;
            if (o.dust > 0) fix = dustFrame(raw.get(i - 1), cur, raw.get(i + 1), d, o.dust); else d.set(cur);
            if (o.scratch) fix += scratchFrame(d, W, H, o.dust || 0.5);
            if (o.stab && (last === Infinity || n > 2)) { let sx = 0, sy = 0, k = 0; for (let j = Math.max(0, i - REST_WIN); j <= Math.min(last, i + REST_WIN); j++) { const p = path.get(j); sx += p[0]; sy += p[1]; k++; } const p = path.get(i), dx = Math.round(sx / k - p[0]), dy = Math.round(sy / k - p[1]); if (dx || dy) d = shiftFrame(d, new Uint8ClampedArray(d.length), W, H, dx, dy); }
            raw.delete(i - 1); path.delete(i - REST_WIN - 1); dust += fix; return {d, dust: fix};
        };
        return {
            push(d) {
                const i = n++; raw.set(i, d); most = Math.max(most, raw.size);
                if (o.stab) { const sm = lumaSmall(d, W, H, f); if (i) { const s = shiftBetween(sm0.d, sm.d, sm.w, sm.h, R), p = path.get(i - 1); path.set(i, [p[0] + s[0] * f, p[1] + s[1] * f]); } else path.set(0, [0, 0]); sm0 = sm; }
                const out = []; while (next + (o.stab ? REST_WIN : 1) <= i) out.push(make(next++, Infinity)); return out;
            },
            end() { const out = []; while (next < n) out.push(make(next++, n - 1)); raw.clear(); return out; },
            get dust() { return dust; }, get most() { return most; },
        };
    }
    /** le plan d'un film à restaurer. Les images sont numérotées sur tout le rush (fps par seconde) et rangées par tranches de « size », qui tiennent dans
     *  mem octets : un morceau recoupé ou scindé retrouve les tranches déjà calculées. maxSide : le plus grand côté (jamais agrandi) ; dur : la durée du rush. */
    function restorePlan(from, to, fps, vw, vh, {maxSide = 1920, mem = 160 * 1048576, dur = Infinity} = {}) {
        const k = Math.min(1, maxSide / Math.max(vw, vh)), W = Math.max(16, Math.round(vw * k) & ~1), H = Math.max(16, Math.round(vh * k) & ~1), size = clamp(Math.floor(mem / (W * H * 4)) - REST_WIN - 2, 4, 48), N = Number.isFinite(dur) ? Math.max(1, Math.ceil(dur * fps - 1e-6)) : Infinity;
        const at = t => clamp(Math.floor(t * fps + 1e-6), 0, N - 1), i0 = at(from), i1 = Math.max(i0, at(Math.max(from, to - 1e-4))), s0 = Math.floor(i0 / size), s1 = Math.floor(i1 / size);
        return {W, H, size, fps, N, i0, i1, n: i1 - i0 + 1, s0, s1, slices: s1 - s0 + 1, reduced: k < 1, index: at, time: i => (i + 0.5) / fps};
    }
    /** ce qu'il reste à calculer : des suites de tranches [{a, b}] (images a … b − 1), chacune relue depuis « warm » jusqu'à « tail » pour que le résultat soit exact */
    function restoreRuns(plan, done) {
        const out = []; for (let s = plan.s0; s <= plan.s1; s++) { if (done.has(s)) continue; const a = s * plan.size, b = Math.min(plan.N, a + plan.size), l = out.at(-1); if (l && l.b === a) l.b = b; else out.push({a, b}); }
        return out.map(r => ({...r, warm: Math.max(0, r.a - REST_BACK), tail: Math.min(plan.N, r.b + REST_WIN + 1)}));
    }

    /* ═════════ 24 · 25 export ═════════ */
    const frameTimes = (T, fps, a = 0, b = T) => { const out = [], n = Math.max(1, Math.round((Math.min(T, b) - a) * fps)); for (let i = 0; i < n; i++) out.push(Math.round((a + i / fps) * 1e6) / 1e6); return out; };
    const seqName = (base, i, n) => `${String(base || 'image').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'image'}-${String(i + 1).padStart(Math.max(4, String(n).length), '0')}.png`;
    const SEQ_MAX = 1500;

    /* ═════════ le projet ═════════ */
    /** ce que l'enregistrement d'avant avait en plus (pistes : panoramique, solo, muet ; rushes : étiquettes ; marqueurs, calques, séquences) */
    function projectClean(P, d) {
        const oldT = new Map((Array.isArray(d?.tracks) ? d.tracks : []).filter(isObj).map(t => [t.id, t]));
        (P.tracks || []).forEach(t => { const o = oldT.get(t.id); if (!o) return; const pan = clamp(num(o.pan, 0), -1, 1); if (pan) t.pan = Math.round(pan * 100) / 100; if (o.solo) t.solo = true; if (o.mute) t.mute = true; });
        const oldS = new Map((Array.isArray(d?.sources) ? d.sources : []).filter(isObj).map(s => [s.src, s]));
        (P.sources || []).forEach(s => binClean(s, oldS.get(s.src)));
        P.markers = markersClean(d?.markers); P.adj = adjClean(d?.adj); groupsClean(P, d);
        [...(P.v1 || []), ...(P.v2 || [])].forEach(c => {
            const pc = colorClean(c.pc); if (pc) c.pc = pc; else delete c.pc;
            const mi = mirrorClean(c.mirror); if (mi) c.mirror = mi; else delete c.mirror;
            const pm = pmaskClean(c.pmask); if (pm) c.pmask = pm; else delete c.pmask;
            const fa = facesClean(c.faces); if (fa) c.faces = fa; else delete c.faces;
            const rs = restoreClean(c.restore); if (rs) c.restore = rs; else delete c.restore;
        });
        [...(P.v1 || []), ...(P.v2 || []), ...(P.audio || [])].forEach(c => { const sc = scurveClean(c.scurve); if (sc) c.scurve = sc.map(q => ({u: q.u, v: q.v})); else delete c.scurve; const eq = eqClean(c.eq); if (eq) c.eq = eq; else delete c.eq; });
        (P.texts || []).forEach(x => { if (!isObj(x.lower)) { delete x.lower; return; } x.lower = {style: ['band', 'line', 'box', 'split'].includes(x.lower.style) ? x.lower.style : 'band', accent: hex(x.lower.accent, '#055dff'), bg: hex(x.lower.bg, '#111111'), ...(Number(x.lower.pid) > 0 ? {pid: Number(x.lower.pid)} : {})}; });
        return P;
    }
    /** ce que ↶ ↷ doit garder en plus (le reste est déjà dans l'étape) */
    const snap = P => ({markers: P.markers || [], adj: P.adj || [], groups: P.groups || []});

    const api = {clamp, CHANNELS, curveClean, curveLut, wbFromPick, colorClean, colorLuts, applyLuts, chainLuts,
        ADJ_MAX, adjClean, adjActive, adjFilter, safeZones, gridLines, mirrorClean, PMASK_MODES, pmaskClean, pmaskAt, trackAt, simplify, facesClean, faceAt, boxesFromDetect, FACE_PTS, FACE_MAX, faceTimes, scanFaces, faceLink, faceThin, faceEdit,
        LAYOUTS, layoutCells, cellPlace, SPEED_PRESETS, SPEED_LIST, scurveClean, scurveTable, scurveLen, scurveAt, scurveLocal, scurveRate,
        EQ_BANDS, EQ_PRESETS, EQ_LIST, eqClean, biquadDb, eqCurve, trackMix, peaks, peaksSlice, frameRms, percentile, silenceRanges, cutClip, mergeRanges, struckRanges, lenOf, dtOf, clipPart, cutRanges, cutMap, laneOf, cutTimeline,
        hist, histDiff, sceneCuts, MARK_COLORS, markersClean, nextMarker, SHUTTLE, shuttle, makeHistory, slip, roll, slide,
        groupsClean, makeGroup, groupAny, groupMembers, groupSpan, anchorGroups, followGroups, placeGroup, groupIdx, ungroup, moveGroup, dupGroup, binClean, usedSources, binFilter,
        CADENCES, conformSpeed, restoreClean, dustFrame, scratchFrame, lumaSmall, shiftBetween, jitterCorrections, shiftFrame, restoreFrames, REST_WIN, REST_BACK, makeRestorer, restorePlan, restoreRuns,
        frameTimes, seqName, SEQ_MAX, projectClean, snap};
    if (typeof module === 'object' && module.exports) module.exports = api;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    ext.montageProEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
