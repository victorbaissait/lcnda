/* LCNDA — 🎞 Studio d'animation : images clés ◆, effets et pistes son (façon After Effects), sans rien dessiner de l'écran.
 * Servi au moteur de dessin (heritage-anim-render.js : aperçu ET export passent par lui, image par image) et à l'écran du Studio.
 *
 * ◆ Images clés d'un élément (titre, année, légendes, le dessin entier, images, textes et formes ajoutés…) :
 *   scene.kf = {clé de l'élément: {propriété: [{t (0 → 1 dans la scène), v (valeur), e (courbe vers le point suivant), b? ([x1, y1, x2, y2] si e = 'bez')}]}}
 *   propriétés (PROPS) : x, y (décalage, part de la largeur / hauteur), scale (×), rot (degrés), op (0 → 1), color (#rrggbb),
 *   blur (flou, % de la hauteur), shadow (ombre 0 → 1), reveal (révélation du masque 0 → 1).
 *   courbes (EASE) : linear, ease (douce), in, out, bounce (rebond), elastic (élastique), back (dépasse), hold (saut), bez (Bézier à soi).
 *   Entre deux points la valeur glisse ; avant le premier / après le dernier elle reste. Les valeurs vont dans scene.els (le même chemin que
 *   « ✎ Personnaliser chaque élément ») : applyKf(scene, p) → une copie de la scène dont els porte les valeurs de l'instant.
 * ✨ Réglages d'un élément en plus (scene.els[clé]) : rot, blur, shadow, glow (lueur 0 → 1), tint (#rrggbb) + tintAmt, blend (mode de fusion),
 *   mask {shape: rect | ellipse | diamond, inset 0 → .45, feather (px % hauteur), invert}, reveal (0 → 1) + revealDir (left right up down circle),
 *   mblur (flou de mouvement), parent (la clé d'un autre élément : il suit ses mouvements), wiggle {amp, freq} (tremble),
 *   loop ('cycle' | 'pingpong' : les images clés recommencent), follow {key, delay (s)} (suit un autre élément avec retard).
 * 🎛 Effets de toute la scène (scene.fx) et calques d'ajustement (scene.layers kind 'adjust') : blur, bright, contrast, sat, sepia, gray, hue,
 *   vignette, grain, tint + tintAmt — adjust(g, W, H, fx, seed).
 * 🔊 Pistes son (projet) : proj.tracks = [{id, name, kind: music | voice | sfx, vol, mute, solo, duck, duckLevel}] (absentes : les 3 de départ),
 *   proj.music = la musique de fond (des anciens films, toujours lue), proj.voices = les sons posés sur les pistes
 *   [{id, track, media, at (s dans le film), in (s dans le son), len, vol, fadeIn, fadeOut, loop, env: [{t (s dans le son posé), v}]}] —
 *   audioPlan(proj, total) → [{track, clips}] prêt pour le moteur son commun (heritage-audio-engine.js, E.mixdown).
 * window.LCNDA_EXT.animFx ; essais : tests/test-anim-pistes-cles.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');

    /* ═════ les courbes d'accélération ═════ */
    function bezier(x1, y1, x2, y2) {
        x1 = clamp(Number(x1) || 0, 0, 1); x2 = clamp(Number(x2) || 0, 0, 1); y1 = Number(y1) || 0; y2 = Number(y2) || 0;
        const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
        const X = u => ((ax * u + bx) * u + cx) * u, dX = u => (3 * ax * u + 2 * bx) * u + cx, Y = u => ((ay * u + by) * u + cy) * u;
        return x => { if (x <= 0) return 0; if (x >= 1) return 1; let u = x; for (let i = 0; i < 8; i++) { const d = dX(u); if (Math.abs(d) < 1e-6) break; u -= (X(u) - x) / d; } u = clamp(u, 0, 1); return Y(u); };
    }
    const bounceOut = x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
    const EASE = {
        linear: x => x,
        ease: x => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
        in: x => x * x * x,
        out: x => 1 - (1 - x) ** 3,
        bounce: bounceOut,
        elastic: x => (x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-10 * x) * Math.sin((x * 10 - .75) * (2 * Math.PI / 3)) + 1),
        back: x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
        hold: () => 0,
    };
    const EASE_LIST = [['linear', 'Régulière (linéaire)'], ['ease', 'Douce'], ['in', 'Lente au départ'], ['out', 'Lente à l’arrivée'], ['bounce', 'Rebond'], ['elastic', 'Élastique'], ['back', 'Dépasse puis revient'], ['hold', 'Saut (reste puis change)'], ['bez', 'Personnalisée (Bézier)']];
    const easeFn = k => (k?.e === 'bez' && Array.isArray(k.b) && k.b.length === 4 ? bezier(...k.b) : EASE[k?.e] || EASE.linear);

    /* ═════ les propriétés animables ═════ */
    const PROPS = {
        x: {label: 'Position ← →', el: 'dx', min: -1, max: 1, step: .005, def: 0, pct: true},
        y: {label: 'Position ↑ ↓', el: 'dy', min: -1, max: 1, step: .005, def: 0, pct: true},
        scale: {label: 'Échelle', el: 'size', min: .05, max: 6, step: .01, def: 1, mul: true},
        rot: {label: 'Rotation', el: 'rot', min: -720, max: 720, step: 1, def: 0, unit: '°'},
        op: {label: 'Opacité', el: 'op', min: 0, max: 1, step: .01, def: 1, pct: true},
        color: {label: 'Couleur', el: 'color', type: 'color', def: '#ffffff'},
        blur: {label: 'Flou', el: 'blur', min: 0, max: 10, step: .1, def: 0, unit: '%'},
        shadow: {label: 'Ombre', el: 'shadow', min: 0, max: 1, step: .01, def: 0, pct: true},
        reveal: {label: 'Révélation', el: 'reveal', min: 0, max: 1, step: .01, def: 1, pct: true},
        trim: {label: 'Tracé (progressif)', el: 'trim', min: 0, max: 1, step: .01, def: 1, pct: true}, // les formes
        vt: {label: 'Temps de la vidéo (s)', el: 'vt', min: 0, max: 3600, step: .04, def: 0, unit: 's'}, // ⏱ remappage temporel d'une vidéo
    };
    const mixHex = (a, b, k) => { if (!isHex(a)) return b; if (!isHex(b)) return a; const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = s => Math.round(lerp((A >> s) & 255, (B >> s) & 255, clamp(k, 0, 1))); return '#' + [16, 8, 0].map(s => c(s).toString(16).padStart(2, '0')).join(''); };
    const sorted = L => (Array.isArray(L) ? L.filter(k => k && Number.isFinite(Number(k.t))).slice().sort((a, b) => a.t - b.t) : []);
    /** la valeur d'une propriété à l'avancement p (keys : ses images clés) ; undefined s'il n'y en a pas */
    function valueAt(keys, p, prop = 'x') {
        const L = sorted(keys); if (!L.length) return undefined;
        const col = PROPS[prop]?.type === 'color', V = k => (col ? k.v : Number(k.v));
        if (p <= L[0].t) return V(L[0]); const last = L[L.length - 1]; if (p >= last.t) return V(last);
        let j = 1; while (j < L.length && L[j].t <= p) j++;
        const a = L[j - 1], b = L[j], k = easeFn(a)((p - a.t) / ((b.t - a.t) || 1));
        return col ? mixHex(a.v, b.v, k) : lerp(V(a), V(b), k);
    }
    /** « boucle » : p ramené dans les images clés (cycle : recommence ; pingpong : aller-retour) */
    function loopP(keys, p, mode) {
        const L = sorted(keys); if (L.length < 2 || !mode) return p; const a = L[0].t, b = L[L.length - 1].t, d = b - a; if (d <= 1e-6 || p <= b) return p;
        const n = (p - a) / d, f = n - Math.floor(n); return mode === 'pingpong' && Math.floor(n) % 2 === 1 ? b - f * d : a + f * d;
    }
    /** un bruit doux et reproductible (tremble) : même image → même valeur, à l'aperçu comme à l'export */
    const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
    const noise1 = (x, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i + seed * 17.3) * 2 - 1, hash(i + 1 + seed * 17.3) * 2 - 1, u); };
    const keySeed = k => [...String(k)].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) % 1000;
    /** les valeurs animées d'un élément à l'avancement p (avec boucle) : {prop: valeur} */
    function kfAt(s, key, p) {
        const K = s?.kf?.[key]; if (!K || typeof K !== 'object') return {};
        const mode = s?.els?.[key]?.loop, out = {};
        Object.entries(K).forEach(([prop, keys]) => { if (!PROPS[prop]) return; const v = valueAt(keys, loopP(keys, p, mode), prop); if (v !== undefined) out[prop] = v; });
        return out;
    }
    const hasKf = (s, key) => !!s?.kf?.[key] && Object.values(s.kf[key]).some(L => Array.isArray(L) && L.length);
    const hasPos = c => typeof c?.pos === 'string';
    /** les réglages de l'instant d'un élément : statiques + images clés + tremble + suit avec retard + parent (sans la scène copiée) */
    function effAt(s, key, p, dur, seen = new Set()) {
        const c = {...(s?.els?.[key] && typeof s.els[key] === 'object' ? s.els[key] : {})};
        const v = kfAt(s, key, p); Object.entries(v).forEach(([prop, x]) => { c[PROPS[prop].el] = x; });
        const fo = c.follow; if (fo && typeof fo === 'object' && fo.key && fo.key !== key && !seen.has(fo.key)) { seen.add(key); const q = clamp(p - (Number(fo.delay) || 0) / (dur || 1), 0, 1), f = effAt(s, fo.key, q, dur, seen); ['dx', 'dy', 'rot'].forEach(k => { if (f[k] !== undefined) c[k] = (Number(c[k]) || 0) + Number(f[k]); }); if (f.size !== undefined) c.size = (Number(c.size) || 1) * Number(f.size); }
        const w = c.wiggle; if (w && typeof w === 'object' && Number(w.amp) > 0) { const sec = p * (dur || 1), fq = clamp(Number(w.freq) || 2, .1, 30), a = clamp(Number(w.amp), 0, .5), sd = keySeed(key); c.dx = (Number(c.dx) || 0) + noise1(sec * fq, sd) * a; c.dy = (Number(c.dy) || 0) + noise1(sec * fq + 50, sd + 3) * a; if (w.rot) c.rot = (Number(c.rot) || 0) + noise1(sec * fq + 99, sd + 5) * Number(w.rot); }
        const pk = c.parent; if (pk && pk !== key && !seen.has(pk)) { seen.add(key); const P0 = effAt(s, pk, p, dur, seen); ['dx', 'dy', 'rot'].forEach(k => { if (P0[k] !== undefined) c[k] = (Number(c[k]) || 0) + Number(P0[k]); }); if (P0.size !== undefined) c.size = (Number(c.size) || 1) * Number(P0.size); }
        return c;
    }
    const animated = s => { const keys = new Set(Object.keys(s?.kf || {}).filter(k => hasKf(s, k))); Object.entries(s?.els || {}).forEach(([k, c]) => { if (c && typeof c === 'object' && (c.parent || c.follow || c.wiggle)) keys.add(k); }); return [...keys]; };
    /** la scène à l'instant p : une copie dont els porte les valeurs animées (rien d'animé : la scène elle-même) ; les clés des diagrammes (dg…, k:…)
     *  restent fixes (leur dessin est gardé par réglage : les animer referait une image du diagramme à chaque image du film) */
    function applyKf(s, p, dur = 1) {
        const keys = animated(s).filter(k => !/^(dg|k:)/.test(k)); if (!keys.length) return s;
        const els = {...(s.els || {})}; keys.forEach(k => { els[k] = effAt(s, k, p, dur); });
        return {...s, els, _kfP: p};
    }

    /* ═════ préréglages d'animation (un élément, à partir de p0, sur d (part de la scène)) ═════ */
    const PRESETS = {
        appear: {label: 'Apparaître (fondu)', make: (p0, d) => ({op: [{t: p0, v: 0, e: 'ease'}, {t: p0 + d, v: 1}]})},
        vanish: {label: 'Disparaître (fondu)', make: (p0, d) => ({op: [{t: p0, v: 1, e: 'ease'}, {t: p0 + d, v: 0}]})},
        slideL: {label: 'Glisser depuis la gauche', make: (p0, d) => ({x: [{t: p0, v: -.6, e: 'out'}, {t: p0 + d, v: 0}], op: [{t: p0, v: 0, e: 'out'}, {t: p0 + d * .6, v: 1}]})},
        slideR: {label: 'Glisser depuis la droite', make: (p0, d) => ({x: [{t: p0, v: .6, e: 'out'}, {t: p0 + d, v: 0}], op: [{t: p0, v: 0, e: 'out'}, {t: p0 + d * .6, v: 1}]})},
        slideU: {label: 'Monter depuis le bas', make: (p0, d) => ({y: [{t: p0, v: .4, e: 'out'}, {t: p0 + d, v: 0}], op: [{t: p0, v: 0, e: 'out'}, {t: p0 + d * .6, v: 1}]})},
        zoom: {label: 'Zoom avant', make: (p0, d) => ({scale: [{t: p0, v: .2, e: 'out'}, {t: p0 + d, v: 1}], op: [{t: p0, v: 0, e: 'out'}, {t: p0 + d * .5, v: 1}]})},
        bounce: {label: 'Rebond', make: (p0, d) => ({y: [{t: p0, v: -.5, e: 'bounce'}, {t: p0 + d, v: 0}]})},
        pop: {label: 'Pop élastique', make: (p0, d) => ({scale: [{t: p0, v: 0, e: 'elastic'}, {t: p0 + d, v: 1}]})},
        spin: {label: 'Tourner en arrivant', make: (p0, d) => ({rot: [{t: p0, v: -180, e: 'out'}, {t: p0 + d, v: 0}], scale: [{t: p0, v: .3, e: 'out'}, {t: p0 + d, v: 1}], op: [{t: p0, v: 0}, {t: p0 + d * .4, v: 1}]})},
        blurIn: {label: 'Sortir du flou', make: (p0, d) => ({blur: [{t: p0, v: 4, e: 'out'}, {t: p0 + d, v: 0}], op: [{t: p0, v: 0}, {t: p0 + d * .5, v: 1}]})},
        pulse: {label: 'Battement (plus grand puis normal)', make: (p0, d) => ({scale: [{t: p0, v: 1, e: 'ease'}, {t: p0 + d / 2, v: 1.25, e: 'ease'}, {t: p0 + d, v: 1}]})},
    };
    /** pose un préréglage : ses images clés remplacent celles des mêmes propriétés de l'élément */
    function applyPreset(s, key, name, p0, d) {
        const P = PRESETS[name]; if (!P) return false;
        d = clamp(d, .01, 1); p0 = clamp(p0, 0, 1 - Math.min(d, 1)); const made = P.make(p0, d);
        s.kf = s.kf && typeof s.kf === 'object' ? s.kf : {}; s.kf[key] = {...(s.kf[key] || {})};
        Object.entries(made).forEach(([prop, L]) => { s.kf[key][prop] = L.map(k => ({t: Math.round(clamp(k.t, 0, 1) * 1000) / 1000, v: k.v, e: k.e || 'linear'})); });
        return true;
    }

    /* ═════ animateurs de texte ═════ */
    const TEXT_ANIMS = [['none', 'Aucun'], ['type', 'Machine à écrire'], ['letters', 'Lettre par lettre (fondu)'], ['words', 'Mot par mot'], ['lines', 'Ligne par ligne']];
    /** les morceaux d'un texte et leur visibilité (0 → 1) à l'avancement k de l'animateur : [{s (texte), a (opacité)}] par ligne */
    function textPieces(txt, anim, k) {
        const lines = String(txt ?? '').split('\n');
        if (!anim || anim === 'none' || k >= 1) return lines.map(l => [{s: l, a: 1}]);
        const all = lines.join('\n'), N = Math.max(1, all.length);
        if (anim === 'type') { let left = Math.floor(N * clamp(k, 0, 1)); return lines.map(l => { const n = clamp(left, 0, l.length); left -= l.length + 1; return [{s: l.slice(0, n), a: 1}]; }); }
        if (anim === 'letters') { let i = 0; return lines.map(l => { const out = [...l].map(ch => ({s: ch, a: clamp(k * (N + 6) - (i++), 0, 6) / 6})); i++; return out; }); }
        if (anim === 'lines') return lines.map((l, i) => [{s: l, a: clamp(k * lines.length - i, 0, 1)}]);
        const words = all.split(/\s+/).filter(Boolean).length || 1; let w = 0;
        return lines.map(l => l.split(/(\s+)/).map(part => (/^\s+$/.test(part) || !part ? {s: part, a: 1} : {s: part, a: clamp(k * words - (w++), 0, 1)})));
    }

    /* ═════ dessiner un élément dans un calque à part (rotation, flou, ombre, lueur, teinte, masque, fusion, flou de mouvement) ═════ */
    const free = [];
    const mk = (w, h) => { if (typeof OffscreenCanvas !== 'undefined' && !root.document) return new OffscreenCanvas(w, h); const c = root.document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const take = (W, H) => { const c = free.pop() || mk(W, H); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.clearRect(0, 0, W, H); return c; };
    const give = c => { if (free.length < 8) free.push(c); };
    const BLENDS = [['', 'Normal'], ['multiply', 'Produit'], ['screen', 'Écran'], ['overlay', 'Superposition'], ['darken', 'Assombrir'], ['lighten', 'Éclaircir'], ['color-dodge', 'Densité couleur −'], ['color-burn', 'Densité couleur +'], ['hard-light', 'Lumière crue'], ['soft-light', 'Lumière douce'], ['difference', 'Différence'], ['exclusion', 'Exclusion'], ['hue', 'Teinte'], ['saturation', 'Saturation'], ['color', 'Couleur'], ['luminosity', 'Luminosité']];
    const BLEND_OK = new Set(BLENDS.map(b => b[0]).filter(Boolean));
    /** ce qu'il faut faire à un élément (c : ses réglages de l'instant ; geo : le calque porte aussi position et échelle) */
    function fxOf(c, H, {geo = false, prev = null} = {}) {
        if (!c || typeof c !== 'object') return null;
        const fx = {};
        const rot = Number(c.rot) || 0; if (rot) fx.rot = rot;
        const blur = clamp(Number(c.blur) || 0, 0, 20); if (blur > .01) fx.blur = blur * H / 100;
        const sh = clamp(Number(c.shadow) || 0, 0, 1); if (sh > .005) fx.shadow = sh;
        const gl = clamp(Number(c.glow) || 0, 0, 1); if (gl > .005) fx.glow = {a: gl, color: isHex(c.glowColor) ? c.glowColor : '#ffffff'};
        if (isHex(c.tint) && Number(c.tintAmt ?? .5) > 0) fx.tint = {color: c.tint, a: clamp(Number(c.tintAmt ?? .5), 0, 1)};
        if (BLEND_OK.has(c.blend)) fx.blend = c.blend;
        if (c.mask && typeof c.mask === 'object' && ['rect', 'ellipse', 'diamond'].includes(c.mask.shape)) fx.mask = c.mask;
        const rv = c.reveal === undefined || c.reveal === '' ? 1 : clamp(Number(c.reveal), 0, 1); if (rv < .999 && c.revealDir) fx.reveal = {k: rv, dir: c.revealDir};
        if (c.matte && typeof c.matte === 'object' && c.matte.key) fx.matte = c.matte;
        if (geo) { const k = clamp(Number(c.size) || 1, .02, 8); if (Math.abs(k - 1) > 1e-4) fx.scale = k; const dx = Number(c.dx) || 0, dy = Number(c.dy) || 0; if (dx || dy) fx.move = [dx, dy]; const op = c.op === undefined || c.op === '' ? 1 : clamp(Number(c.op), 0, 1); if (op < 1) fx.op = op; }
        if (c.mblur && prev) fx.trail = prev;
        return Object.keys(fx).length ? fx : null;
    }
    function maskPath(g, m, b) {
        const ins = clamp(Number(m.inset) || 0, 0, .45), x = b.x + b.w * ins, y = b.y + b.h * ins, w = b.w * (1 - 2 * ins), h = b.h * (1 - 2 * ins);
        g.beginPath();
        if (m.shape === 'ellipse') g.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
        else if (m.shape === 'diamond') { g.moveTo(x + w / 2, y); g.lineTo(x + w, y + h / 2); g.lineTo(x + w / 2, y + h); g.lineTo(x, y + h / 2); g.closePath(); }
        else g.rect(x, y, w, h);
    }
    function revealPath(g, r, b) {
        const k = clamp(r.k, 0, 1); g.beginPath();
        if (r.dir === 'right') g.rect(b.x + b.w * (1 - k), b.y - 2, b.w * k + 2, b.h + 4);
        else if (r.dir === 'up') g.rect(b.x - 2, b.y + b.h * (1 - k), b.w + 4, b.h * k + 2);
        else if (r.dir === 'down') g.rect(b.x - 2, b.y - 2, b.w + 4, b.h * k + 2);
        else if (r.dir === 'circle') g.arc(b.x + b.w / 2, b.y + b.h / 2, Math.hypot(b.w, b.h) / 2 * k + .5, 0, Math.PI * 2);
        else g.rect(b.x - 2, b.y - 2, b.w * k + 2, b.h + 4);
    }
    /** composite(g, W, H, fx, draw) : draw(g2) dessine l'élément (sur g lui-même s'il n'y a rien à faire) et renvoie son cadre {x, y, w, h} */
    async function composite(g, W, H, fx, draw, {matteSrc = null} = {}) {
        if (!fx) return draw(g);
        const L = take(W, H), g2 = L.getContext('2d');
        let box = null;
        try {
            box = await draw(g2);
            const b = box && box.w > 0 && box.h > 0 ? box : {x: 0, y: 0, w: W, h: H};
            if (fx.mask) {
                const fe = clamp(Number(fx.mask.feather) || 0, 0, 10) * H / 100;
                g2.save(); g2.globalCompositeOperation = fx.mask.invert ? 'destination-out' : 'destination-in'; if (fe > .5 && 'filter' in g2) g2.filter = `blur(${fe}px)`; g2.fillStyle = '#000'; maskPath(g2, fx.mask, b); g2.fill(); g2.restore();
            }
            if (fx.reveal) { g2.save(); g2.globalCompositeOperation = 'destination-in'; g2.fillStyle = '#000'; revealPath(g2, fx.reveal, b); g2.fill(); g2.restore(); }
            if (fx.matte && matteSrc) { // 🎭 masque de cache : un autre calque sert de fenêtre
                const mode = fx.matte.mode || 'alpha';
                if (mode === 'luma') { const M = take(W, H), gm = M.getContext('2d'); gm.drawImage(matteSrc, 0, 0); const id = gm.getImageData(0, 0, W, H), d = id.data; for (let i = 0; i < d.length; i += 4) { d[i + 3] = Math.round((d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114) * d[i + 3] / 255); } gm.putImageData(id, 0, 0); g2.save(); g2.globalCompositeOperation = 'destination-in'; g2.drawImage(M, 0, 0); g2.restore(); give(M); }
                else { g2.save(); g2.globalCompositeOperation = mode === 'inverse' ? 'destination-out' : 'destination-in'; g2.drawImage(matteSrc, 0, 0); g2.restore(); }
            }
            if (fx.tint) { g2.save(); g2.globalCompositeOperation = 'source-atop'; g2.globalAlpha = fx.tint.a; g2.fillStyle = fx.tint.color; g2.fillRect(0, 0, W, H); g2.restore(); }
            const filters = [];
            if (fx.blur) filters.push(`blur(${Math.round(fx.blur * 10) / 10}px)`);
            if (fx.shadow) filters.push(`drop-shadow(${Math.round(H * .006 * (1 + fx.shadow * 2))}px ${Math.round(H * .008 * (1 + fx.shadow * 2))}px ${Math.round(H * .012 * (1 + fx.shadow * 3))}px rgba(0,0,0,${Math.round(Math.min(.9, .35 + fx.shadow * .55) * 100) / 100}))`);
            if (fx.glow) { const r = Math.round(H * .02 * (.5 + fx.glow.a * 2)); filters.push(`drop-shadow(0 0 ${r}px ${fx.glow.color})`, `drop-shadow(0 0 ${Math.round(r / 2)}px ${fx.glow.color})`); }
            const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
            const put = (rot, mv, sc, alpha) => {
                g.save(); if (filters.length && 'filter' in g) g.filter = filters.join(' '); if (fx.blend) g.globalCompositeOperation = fx.blend;
                g.globalAlpha = g.globalAlpha * alpha * (fx.op ?? 1);
                g.translate(cx + (mv ? mv[0] * W : 0), cy + (mv ? mv[1] * H : 0)); if (rot) g.rotate(rot * Math.PI / 180); if (sc && sc !== 1) g.scale(sc, sc); g.translate(-cx, -cy);
                g.drawImage(L, 0, 0); g.restore();
            };
            if (fx.trail?.length) { // 💨 flou de mouvement : l'élément aux instants d'avant, de plus en plus pâle
                const n = fx.trail.length + 1; fx.trail.forEach(tr => put((fx.rot || 0) + tr.rot, [(fx.move?.[0] || 0) + tr.dx, (fx.move?.[1] || 0) + tr.dy], (fx.scale || 1) * tr.k, .5 / n));
                put(fx.rot, fx.move, fx.scale, 1 - (n - 1) * .5 / n * .6);
            } else put(fx.rot, fx.move, fx.scale, 1);
            if (box && (fx.move || fx.scale)) { const k = fx.scale || 1, w = b.w * k, h = b.h * k; box = {...box, x: cx - w / 2 + (fx.move?.[0] || 0) * W, y: cy - h / 2 + (fx.move?.[1] || 0) * H, w, h}; }
        } finally { give(L); }
        return box;
    }
    /** les décalages du flou de mouvement : l'élément 1/60 s, 2/60 s… avant (par rapport à maintenant) */
    function trailOf(s, key, p, dur, now) {
        const out = []; for (let j = 1; j <= 4; j++) { const q = p - j / 90 / (dur || 1); if (q < 0) break; const c = effAt(s, key, q, dur); out.push({dx: (Number(c.dx) || 0) - (Number(now.dx) || 0), dy: (Number(c.dy) || 0) - (Number(now.dy) || 0), rot: (Number(c.rot) || 0) - (Number(now.rot) || 0), k: (Number(c.size) || 1) / (Number(now.size) || 1)}); }
        return out.some(o => Math.abs(o.dx) + Math.abs(o.dy) + Math.abs(o.rot) / 360 + Math.abs(o.k - 1) > 1e-4) ? out : null;
    }

    /* ═════ 🎛 effets de toute l'image (effets de la scène, calques d'ajustement) ═════ */
    const ADJ = [['blur', 'Flou', 0, 10, .1], ['bright', 'Luminosité', -1, 1, .05], ['contrast', 'Contraste', -1, 1, .05], ['sat', 'Saturation', -1, 1, .05], ['sepia', 'Sépia', 0, 1, .05], ['gray', 'Noir et blanc', 0, 1, .05], ['hue', 'Teinte (tour de couleur)', -180, 180, 5], ['vignette', 'Vignette', 0, 1, .05], ['grain', 'Grain', 0, 1, .05]];
    const adjActive = fx => !!fx && typeof fx === 'object' && (ADJ.some(([k]) => Math.abs(Number(fx[k]) || 0) > 1e-3) || (isHex(fx.tint) && Number(fx.tintAmt) > 0));
    let grainCv = null;
    function adjust(g, W, H, fx, seed = 0) {
        if (!adjActive(fx)) return;
        const n = k => Number(fx[k]) || 0, f = [];
        if (n('blur')) f.push(`blur(${Math.round(n('blur') * H) / 100}px)`);
        if (n('bright')) f.push(`brightness(${Math.round((1 + n('bright')) * 100)}%)`);
        if (n('contrast')) f.push(`contrast(${Math.round((1 + n('contrast')) * 100)}%)`);
        if (n('sat')) f.push(`saturate(${Math.round((1 + n('sat')) * 100)}%)`);
        if (n('sepia')) f.push(`sepia(${Math.round(n('sepia') * 100)}%)`);
        if (n('gray')) f.push(`grayscale(${Math.round(n('gray') * 100)}%)`);
        if (n('hue')) f.push(`hue-rotate(${Math.round(n('hue'))}deg)`);
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
        if (f.length && 'filter' in g) { const C = take(W, H), gc = C.getContext('2d'); gc.drawImage(g.canvas, 0, 0); g.filter = f.join(' '); g.drawImage(C, 0, 0); g.filter = 'none'; give(C); }
        if (isHex(fx.tint) && n('tintAmt') > 0) { g.globalAlpha = clamp(n('tintAmt'), 0, 1); g.globalCompositeOperation = 'color'; g.fillStyle = fx.tint; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
        if (n('vignette') > 0) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) / 2); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${clamp(n('vignette'), 0, 1) * .85})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
        if (n('grain') > 0) {
            if (!grainCv) grainCv = mk(160, 160);
            const gg = grainCv.getContext('2d'), id = gg.createImageData(160, 160), d = id.data; let x = (Math.floor(seed) * 9301 + 49297) % 233280 || 1;
            for (let i = 0; i < d.length; i += 4) { x = (x * 9301 + 49297) % 233280; const v = Math.round(x / 233280 * 255); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
            gg.putImageData(id, 0, 0); g.globalAlpha = clamp(n('grain'), 0, 1) * .35; g.globalCompositeOperation = 'overlay';
            const pat = g.createPattern(grainCv, 'repeat'); g.fillStyle = pat; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        }
        g.restore();
    }

    /* ═════ 🔊 les pistes son ═════ */
    const TRACK_KINDS = {music: {icon: '🎵', label: 'Musique'}, voice: {icon: '🎙', label: 'Voix'}, sfx: {icon: '🔔', label: 'Bruitages'}};
    const TRACKS0 = () => [{id: 'music', name: 'Musique', kind: 'music'}, {id: 'voice', name: 'Voix', kind: 'voice'}, {id: 'sfx', name: 'Bruitages', kind: 'sfx'}];
    /** les pistes d'un film (celles de départ s'il n'en a pas) */
    const tracksOf = proj => (Array.isArray(proj?.tracks) && proj.tracks.length ? proj.tracks : TRACKS0());
    const trackOfClip = (proj, c) => { const L = tracksOf(proj); return L.find(t => t.id === c?.track) || L.find(t => t.kind === 'voice') || L[0]; };
    /** la musique de fond comme un son posé sur la 1re piste « musique » : de son début à la fin du film (en boucle) ou à la fin du son */
    function musicClip(proj, total, srcDur = null) {
        const m = proj?.music; if (!m?.media) return null;
        const at = clamp(Number(m.at) || 0, 0, Math.max(0, total)), inn = Math.max(0, Number(m.start) || 0), loop = m.loop !== false;
        const len = Number(m.len) > 0 ? Number(m.len) : loop || !srcDur ? Math.max(.1, total - at) : Math.max(.1, Math.min(total - at, srcDur - inn));
        const tr = tracksOf(proj).find(t => t.kind === 'music') || tracksOf(proj)[0];
        return {id: 'bg', bg: true, track: tr.id, media: m.media, at, in: inn, len, vol: clamp(Number(m.vol ?? .7), 0, 2), fadeIn: clamp(Number(m.fadeIn ?? 2), 0, 30), fadeOut: clamp(Number(m.fadeOut ?? 3), 0, 30), loop, env: Array.isArray(m.env) ? m.env : []};
    }
    const clipLen = c => Math.max(.05, Number(c.len) || 4);
    /** tous les sons du film, par piste : [{track, clips: [{media, at, in, len, vol, fadeIn, fadeOut, loop, env}]}] (l'ordre des pistes) */
    function audioPlan(proj, total, durs = {}) {
        const L = tracksOf(proj).map(t => ({track: t, clips: []}));
        const mc = musicClip(proj, total, durs[proj?.music?.media?.filename]); if (mc) L.find(x => x.track.id === mc.track)?.clips.push(mc);
        (proj?.voices || []).forEach((v, i) => {
            if (!v?.media) return; const tr = trackOfClip(proj, v), slot = L.find(x => x.track.id === tr.id); if (!slot) return;
            const sd = durs[v.media.filename], inn = Math.max(0, Number(v.in) || 0);
            let len = clipLen(v); if (sd && !v.loop) len = Math.min(len, Math.max(.05, sd - inn));
            slot.clips.push({id: v.id || 'v' + i, media: v.media, at: Math.max(0, Number(v.at) || 0), in: inn, len, vol: clamp(Number(v.vol ?? 1), 0, 2), fadeIn: clamp(Number(v.fadeIn) || 0, 0, 30), fadeOut: clamp(Number(v.fadeOut) || 0, 0, 30), loop: !!v.loop, env: Array.isArray(v.env) ? v.env : []});
        });
        return L;
    }
    /** la valeur de la courbe de volume d'un son posé à t secondes dans ce son (1 sans points) */
    function envAt(env, t) { const L = sorted(env); if (!L.length) return 1; if (t <= L[0].t) return Number(L[0].v); const l = L[L.length - 1]; if (t >= l.t) return Number(l.v); let j = 1; while (L[j].t <= t) j++; const a = L[j - 1], b = L[j]; return lerp(Number(a.v), Number(b.v), (t - a.t) / ((b.t - a.t) || 1)); }
    /** le projet du moteur son commun (E.mixdown) : sons en boucle dépliés, courbes de volume des sons et baisse sous la voix en automation de piste */
    function engineTracks(plan, durs, total, duckPts = null) {
        const tracks = [];
        plan.forEach(({track: t, clips}) => {
            const out = [], auto = [];
            clips.forEach((c, ci) => {
                const sd = durs[c.media.filename] || 0; if (!sd) return;
                let pos = 0, off = Math.min(c.in, Math.max(0, sd - .05)), n = 0;
                const end = Math.min(c.len, Math.max(0, total - c.at));
                while (pos < end - 1e-3 && n < 400) {
                    const d = Math.min(sd - off, end - pos); if (d <= 1e-3) break;
                    out.push({key: c.media.filename, start: c.at + pos, offset: off, dur: d, gain: c.vol, fadeIn: n === 0 ? Math.max(.01, c.fadeIn) : .005, fadeOut: pos + d >= end - 1e-3 ? Math.max(.01, c.fadeOut) : .005});
                    pos += d; off = 0; n++; if (!c.loop) break;
                }
                if (c.env?.length) { const pts = sorted(c.env), ev = x => clamp(envAt(pts, x), 0, 2); auto.push({t: c.at - .002, v: 1}, {t: c.at, v: ev(0)}); pts.forEach(p => { const x = clamp(Number(p.t), 0, c.len); if (x > 0 && x < c.len) auto.push({t: c.at + x, v: clamp(Number(p.v), 0, 2)}); }); auto.push({t: c.at + c.len, v: ev(c.len)}, {t: c.at + c.len + .002, v: 1}); }
            });
            let av = auto.sort((a, b) => a.t - b.t);
            if (duckPts && t.kind === 'music' && t.duck !== false) av = mulCurves(av, duckPts);
            tracks.push({id: t.id, vol: clamp(Number(t.vol ?? 1), 0, 2), pan: 0, mute: !!t.mute, solo: !!t.solo, clips: out, auto: av.length ? {vol: av} : {}});
        });
        return tracks;
    }
    /** deux courbes [{t, v}] multipliées (les temps des deux) */
    function mulCurves(a, b) {
        if (!a.length) return b.slice(); if (!b.length) return a.slice();
        const at = (L, t) => { if (t <= L[0].t) return L[0].v; const l = L[L.length - 1]; if (t >= l.t) return l.v; let j = 1; while (L[j].t <= t) j++; const x = L[j - 1], y = L[j]; return lerp(x.v, y.v, (t - x.t) / ((y.t - x.t) || 1)); };
        const ts = [...new Set([...a, ...b].map(p => Math.round(p.t * 1000) / 1000))].sort((x, y) => x - y);
        return ts.map(t => ({t, v: at(a, t) * at(b, t)}));
    }

    /** 🥁 temps forts simples (si le détecteur du Montage manque) : pics d'énergie, en secondes */
    function beatsSimple(x, sr) {
        const hop = Math.round(sr / 100), n = Math.floor(x.length / hop), e = new Float32Array(n), out = [];
        for (let i = 0; i < n; i++) { let a = 0; for (let j = i * hop; j < (i + 1) * hop; j++) a += x[j] * x[j]; e[i] = a; }
        for (let i = 8; i < n - 1; i++) { let m = 0; for (let j = i - 8; j < i; j++) m += e[j]; m /= 8; if (e[i] > m * 2.2 && e[i] >= e[i - 1] && e[i] >= e[i + 1] && (!out.length || i * hop / sr - out[out.length - 1] > .25)) out.push(i * hop / sr); }
        return out;
    }
    ext.animFx = {EASE, EASE_LIST, easeFn, bezier, PROPS, valueAt, kfAt, hasKf, effAt, applyKf, animated, loopP, PRESETS, applyPreset, TEXT_ANIMS, textPieces,
        BLENDS, fxOf, composite, trailOf, take, give, ADJ, adjActive, adjust, TRACK_KINDS, TRACKS0, tracksOf, trackOfClip, musicClip, audioPlan, envAt, engineTracks, mulCurves, mixHex, hasPos, beatsSimple};
    if (typeof module === 'object' && module.exports) module.exports = ext.animFx;
})();
