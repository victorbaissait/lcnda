/* LCNDA — 🧰 Outils v3a : les calculs (sans écran, aussi pour Node et les essais) du ✂️ Montage vidéo et du 🎞 Studio d'animation.
 *  Montage : 7 arrêt sur image, 8 lecture à l'envers et rampes de vitesse, 9 LUT .cube (lecture sûre, taille bornée),
 *            10 masques (place suivie), 11 générique défilant, 13 harmoniser les couleurs entre plans, 14 aperçu léger (proxy).
 *  Animation : 146 transitions, 148 particules, 149 texte sur un tracé, 151 vol au-dessus d'un globe, 152 bandeaux nom.
 *  Le relief 2,5D (12 et 147) a son propre moteur commun : app-relief-engine.js.
 *  Rien n'est envoyé sur Internet ; tout est borné (taille des fichiers, pixels, durées).
 *   window.LCNDA_EXT.v3aEngine = module.exports = {...}
 */
(function (root) {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

    /* ═════════ 7 · 8 Arrêt sur image, envers, rampes de vitesse ═════════ */
    const spd = c => clamp(num(c?.speed, 1) || 1, 0.1, 10);
    /** la rampe d'un morceau : la vitesse passe de a (au début) à b (à la fin), toutes deux entre 0,1 et 10 */
    const rampOf = c => { const r = c?.ramp; if (!r || typeof r !== 'object') return null; const a = clamp(num(r.a, 1), 0.1, 10), b = clamp(num(r.b, 1), 0.1, 10); return Math.abs(a - b) < 1e-6 && Math.abs(a - 1) < 1e-6 ? null : {a, b}; };
    const FREEZE_MAX = 30;
    const freezeOf = c => (Number(c?.freeze) > 0 ? clamp(Number(c.freeze), 0.2, FREEZE_MAX) : 0);
    /** la durée d'un morceau sur la frise (secondes) */
    function clipLen(c) {
        const fz = freezeOf(c); if (fz) return fz;
        const L = Math.max(0, num(c?.to, 0) - num(c?.from, 0)), r = rampOf(c);
        return r ? 2 * L / (r.a + r.b) : L / spd(c);
    }
    /** la place lue dans la source (secondes), dt secondes après le début du morceau sur la frise */
    function localAt(c, dt) {
        const from = num(c?.from, 0), to = num(c?.to, from), L = Math.max(0, to - from);
        if (freezeOf(c)) return from;
        const r = rampOf(c), D = clipLen(c); dt = clamp(dt, 0, D);
        const adv = clamp(r ? r.a * dt + (r.b - r.a) * dt * dt / (2 * (D || 1)) : dt * spd(c), 0, L);
        return c?.rev ? to - adv : from + adv;
    }
    /** la vitesse du moment (pour playbackRate) ; 0 : image figée */
    function rateAt(c, local) {
        if (freezeOf(c)) return 0;
        const r = rampOf(c); if (!r) return spd(c);
        const from = num(c.from, 0), L = Math.max(1e-6, num(c.to, from) - from), adv = clamp(c.rev ? num(c.to, from) - local : local - from, 0, L);
        return clamp(Math.sqrt(Math.max(0.01, r.a * r.a + (r.b * r.b - r.a * r.a) * adv / L)), 0.1, 10);
    }
    const RAMPS = [['', 'Aucune (vitesse fixe)'], ['slowin', 'Démarre lentement puis normal (0,25 → 1)'], ['slowout', 'Normal puis ralentit (1 → 0,25)'], ['fastin', 'Rapide puis normal (3 → 1)'], ['fastout', 'Normal puis accélère (1 → 3)'], ['custom', 'Sur mesure']];
    const RAMP_VALUES = {slowin: [0.25, 1], slowout: [1, 0.25], fastin: [3, 1], fastout: [1, 3]};

    /* ═════════ 9 LUT .cube (Adobe / Resolve) : lecture stricte, taille bornée ═════════ */
    const LUT_MAX_BYTES = 6 * 1024 * 1024, LUT_MAX_SIZE = 65, LUT_STORE = 33, LUT_MAX_PER_PROJECT = 6;
    /** texte → {title, size, kind: '3d'|'1d', data: Float32Array (r, g, b ; le rouge varie le plus vite), min, max} ; une erreur claire sinon */
    /** une erreur dont le texte (en français, avec {n}) reste lisible par l’écran, qui le traduit : e.key, e.vars */
    const fail = (key, vars = null) => { const e = new Error(vars ? key.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : key); e.key = key; e.vars = vars; return e; };
    function parseCube(text, {maxBytes = LUT_MAX_BYTES} = {}) {
        if (typeof text !== 'string') throw fail('Fichier illisible.');
        if (text.length > maxBytes) throw fail('Fichier LUT trop gros (6 Mo au plus).');
        if (/[\u0000-\u0008\u000e-\u001f]/.test(text.slice(0, 4096))) throw fail('Ce n’est pas un fichier texte .cube.');
        let title = '', size = 0, kind = '', min = [0, 0, 0], max = [1, 1, 1], data = null, n = 0;
        const lines = text.split(/\r\n|\n|\r/);
        for (let li = 0; li < lines.length; li++) {
            const line = lines[li].replace(/#.*$/, '').trim(); if (!line) continue;
            const m = /^([A-Z_0-9]+)\s*(.*)$/.exec(line);
            if (m && !/^[-+.\d]/.test(line)) {
                const k = m[1], v = m[2].trim();
                if (k === 'TITLE') title = v.replace(/^"|"$/g, '').slice(0, 80);
                else if (k === 'LUT_3D_SIZE' || k === 'LUT_1D_SIZE') {
                    if (data) throw fail('Taille de la LUT donnée après les valeurs.');
                    const s = Number(v); kind = k === 'LUT_3D_SIZE' ? '3d' : '1d';
                    if (!Number.isInteger(s) || s < 2 || s > (kind === '3d' ? LUT_MAX_SIZE : 65536)) throw fail(kind === '3d' ? 'Taille de LUT 3D non prise en charge (2 à 65).' : 'Taille de LUT 1D non prise en charge.');
                    size = s; data = new Float32Array((kind === '3d' ? s * s * s : s) * 3);
                } else if (k === 'DOMAIN_MIN' || k === 'DOMAIN_MAX') {
                    const a = v.split(/\s+/).map(Number); if (a.length !== 3 || !a.every(Number.isFinite)) throw fail('Ligne {n} illisible.', {n: k});
                    if (k === 'DOMAIN_MIN') min = a; else max = a;
                } else if (k === 'LUT_3D_INPUT_RANGE' || k === 'LUT_1D_INPUT_RANGE') {
                    const a = v.split(/\s+/).map(Number); if (a.length !== 2 || !a.every(Number.isFinite)) throw fail('Ligne {n} illisible.', {n: k}); min = [a[0], a[0], a[0]]; max = [a[1], a[1], a[1]];
                } // les autres mots-clés connus d'autres logiciels sont ignorés
                continue;
            }
            if (!data) throw fail('Valeurs avant la taille de la LUT (LUT_3D_SIZE).');
            const a = line.split(/\s+/); if (a.length !== 3) throw fail('Ligne {n} : trois nombres attendus.', {n: li + 1});
            if (n >= data.length) throw fail('Trop de valeurs dans la LUT.');
            for (const x of a) { const f = Number(x); if (!Number.isFinite(f) || Math.abs(f) > 1e6) throw fail('Ligne {n} : nombre illisible.', {n: li + 1}); data[n++] = f; }
        }
        if (!data) throw fail('Pas de LUT dans ce fichier (LUT_3D_SIZE manquant).');
        if (n !== data.length) throw fail('LUT incomplète : {a} valeurs sur {b}.', {a: n / 3, b: data.length / 3});
        if (max.some((x, i) => !(x > min[i]))) throw fail('Domaine de la LUT illisible.');
        return {title, size, kind, data, min, max};
    }
    /** une LUT lue → une grille 3D de n côtés en octets (Uint8Array n³ × 3), à garder dans le projet */
    function lutBake(lut, n = LUT_STORE) {
        n = clamp(Math.round(n), 2, LUT_STORE); const out = new Uint8Array(n * n * n * 3), q = v => clamp(Math.round(v * 255), 0, 255);
        const norm = (v, i) => clamp((v - lut.min[i]) / (lut.max[i] - lut.min[i]), 0, 1);
        if (lut.kind === '1d') {
            const S = lut.size, at = (ch, x) => { const f = x * (S - 1), i = Math.min(S - 2, Math.floor(f)), k = f - i; return lut.data[i * 3 + ch] * (1 - k) + lut.data[(i + 1) * 3 + ch] * k; };
            for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) { const o = ((b * n + g) * n + r) * 3; out[o] = q(at(0, r / (n - 1))); out[o + 1] = q(at(1, g / (n - 1))); out[o + 2] = q(at(2, b / (n - 1))); }
            return {n, data: out};
        }
        const S = lut.size, D = lut.data, idx = (r, g, b) => ((b * S + g) * S + r) * 3;
        for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
            const fr = norm(r / (n - 1), 0) * (S - 1), fg = norm(g / (n - 1), 1) * (S - 1), fb = norm(b / (n - 1), 2) * (S - 1);
            const r0 = Math.min(S - 2, Math.floor(fr)), g0 = Math.min(S - 2, Math.floor(fg)), b0 = Math.min(S - 2, Math.floor(fb)), kr = fr - r0, kg = fg - g0, kb = fb - b0, o = ((b * n + g) * n + r) * 3;
            for (let ch = 0; ch < 3; ch++) {
                const c00 = D[idx(r0, g0, b0) + ch] * (1 - kr) + D[idx(r0 + 1, g0, b0) + ch] * kr, c10 = D[idx(r0, g0 + 1, b0) + ch] * (1 - kr) + D[idx(r0 + 1, g0 + 1, b0) + ch] * kr;
                const c01 = D[idx(r0, g0, b0 + 1) + ch] * (1 - kr) + D[idx(r0 + 1, g0, b0 + 1) + ch] * kr, c11 = D[idx(r0, g0 + 1, b0 + 1) + ch] * (1 - kr) + D[idx(r0 + 1, g0 + 1, b0 + 1) + ch] * kr;
                out[o + ch] = q((c00 * (1 - kg) + c10 * kg) * (1 - kb) + (c01 * (1 - kg) + c11 * kg) * kb);
            }
        }
        return {n, data: out};
    }
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    function b64enc(u8) { let s = ''; for (let i = 0; i < u8.length; i += 3) { const a = u8[i], b = u8[i + 1], c = u8[i + 2], n = (a << 16) | ((b || 0) << 8) | (c || 0); s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < u8.length ? B64[n >> 6 & 63] : '=') + (i + 2 < u8.length ? B64[n & 63] : '='); } return s; }
    function b64dec(s, maxLen) {
        s = String(s || '').replace(/[^A-Za-z0-9+/]/g, ''); const n = Math.floor(s.length * 3 / 4); if (maxLen && n > maxLen + 2) return null;
        const out = new Uint8Array(n); let o = 0; const v = ch => B64.indexOf(ch);
        for (let i = 0; i + 1 < s.length; i += 4) { const a = v(s[i]), b = v(s[i + 1]), c = i + 2 < s.length ? v(s[i + 2]) : 0, d = i + 3 < s.length ? v(s[i + 3]) : 0, x = (a << 18) | (b << 12) | (c << 6) | d; out[o++] = x >> 16 & 255; if (i + 2 < s.length) out[o++] = x >> 8 & 255; if (i + 3 < s.length) out[o++] = x & 255; }
        return out.slice(0, o);
    }
    /** une LUT gardée dans le projet, revérifiée : {id, name, n, b64} → {id, name, n, data} ou null */
    function lutClean(x) {
        if (!x || typeof x !== 'object') return null; const n = Math.round(Number(x.n)); if (!(n >= 2 && n <= LUT_STORE)) return null;
        const data = b64dec(x.b64, n * n * n * 3); if (!data || data.length !== n * n * n * 3) return null;
        return {id: String(x.id || '').replace(/[^\w-]/g, '').slice(0, 20) || 'lut', name: String(x.name || 'LUT').slice(0, 80), n, data};
    }
    /** la table rapide (64 niveaux par couleur) mélangée à l'image d'origine selon amt (0…1) */
    function lutTable(L, amt = 1) {
        const n = L.n, D = L.data, T = new Uint8Array(64 * 64 * 64 * 3), a = clamp(amt, 0, 1);
        for (let b = 0; b < 64; b++) for (let g = 0; g < 64; g++) for (let r = 0; r < 64; r++) {
            const fr = r / 63 * (n - 1), fg = g / 63 * (n - 1), fb = b / 63 * (n - 1), r0 = Math.min(n - 2, Math.floor(fr)), g0 = Math.min(n - 2, Math.floor(fg)), b0 = Math.min(n - 2, Math.floor(fb)), kr = fr - r0, kg = fg - g0, kb = fb - b0;
            const I = (rr, gg, bb) => ((bb * n + gg) * n + rr) * 3, o = ((b * 64 + g) * 64 + r) * 3, src = [r, g, b];
            for (let ch = 0; ch < 3; ch++) {
                const c00 = D[I(r0, g0, b0) + ch] * (1 - kr) + D[I(r0 + 1, g0, b0) + ch] * kr, c10 = D[I(r0, g0 + 1, b0) + ch] * (1 - kr) + D[I(r0 + 1, g0 + 1, b0) + ch] * kr;
                const c01 = D[I(r0, g0, b0 + 1) + ch] * (1 - kr) + D[I(r0 + 1, g0, b0 + 1) + ch] * kr, c11 = D[I(r0, g0 + 1, b0 + 1) + ch] * (1 - kr) + D[I(r0 + 1, g0 + 1, b0 + 1) + ch] * kr;
                const v = (c00 * (1 - kg) + c10 * kg) * (1 - kb) + (c01 * (1 - kg) + c11 * kg) * kb, s0 = src[ch] * 255 / 63;
                T[o + ch] = clamp(Math.round(s0 + (v - s0) * a), 0, 255);
            }
        }
        return T;
    }
    /** RGBA en place : courbes (3 × 256, harmonisation) puis table LUT (64³) */
    function applyColor(d, {curves = null, table = null} = {}) {
        const cr = curves?.[0], cg = curves?.[1], cb = curves?.[2];
        for (let i = 0; i < d.length; i += 4) {
            let r = d[i], g = d[i + 1], b = d[i + 2];
            if (cr) { r = cr[r]; g = cg[g]; b = cb[b]; }
            if (table) { const o = (((b >> 2) * 64 + (g >> 2)) * 64 + (r >> 2)) * 3; r = table[o]; g = table[o + 1]; b = table[o + 2]; }
            d[i] = r; d[i + 1] = g; d[i + 2] = b;
        }
        return d;
    }
    /** une LUT d'exemple, faite ici (pas de fichier venu d'ailleurs) : « chaud et doux » */
    function sampleCube(size = 9) {
        let s = 'TITLE "Chaud doux (exemple LCNDA)"\nLUT_3D_SIZE ' + size + '\n';
        for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) { const R = r / (size - 1), G = g / (size - 1), B = b / (size - 1); s += `${clamp(R * 0.92 + 0.08, 0, 1).toFixed(4)} ${clamp(G * 0.95 + 0.03, 0, 1).toFixed(4)} ${clamp(B * 0.82 + 0.02, 0, 1).toFixed(4)}\n`; }
        return s;
    }

    /* ═════════ 13 Harmoniser les couleurs entre plans ═════════ */
    /** moyenne et écart des trois couleurs (RGBA), un pixel sur `step` */
    function colorStats(d, step = 1) {
        const s = [0, 0, 0], q = [0, 0, 0]; let n = 0;
        for (let i = 0; i < d.length; i += 4 * step) { if (d[i + 3] < 8) continue; for (let c = 0; c < 3; c++) { s[c] += d[i + c]; q[c] += d[i + c] * d[i + c]; } n++; }
        if (!n) return null; const mean = s.map(v => v / n), sd = q.map((v, c) => Math.sqrt(Math.max(0, v / n - mean[c] * mean[c])));
        return {mean, sd, n};
    }
    /** ce qu'il faut à `src` pour ressembler à `ref` : par couleur, gain et décalage (bornés : jamais de grands écarts) */
    function matchGains(src, ref, strength = 1) {
        const k = clamp(strength, 0, 1);
        return [0, 1, 2].map(c => { const g = clamp(src.sd[c] > 1 ? ref.sd[c] / src.sd[c] : 1, 0.6, 1.7), o = ref.mean[c] - src.mean[c] * g; const G = 1 + (g - 1) * k, O = clamp(o * k, -90, 90); return [Math.round(G * 1000) / 1000, Math.round(O * 10) / 10]; });
    }
    /** gains → trois courbes 256 */
    const curvesOf = m => (Array.isArray(m) && m.length === 3 ? m.map(([g, o]) => { const c = new Uint8Array(256); for (let v = 0; v < 256; v++) c[v] = clamp(Math.round(v * num(g, 1) + num(o, 0)), 0, 255); return c; }) : null);
    const matchClean = m => (Array.isArray(m) && m.length === 3 && m.every(x => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite)) ? m.map(([g, o]) => [clamp(g, 0.5, 2), clamp(o, -120, 120)]) : null);

    /* ═════════ 10 Masques ═════════ */
    const MASK_SHAPES = [['ellipse', 'Ellipse'], ['rect', 'Rectangle']], MASK_MODES = [['blur', 'Flouter l’intérieur (cacher un visage, une plaque)'], ['pixel', 'Pixelliser l’intérieur'], ['show', 'Ne garder que l’intérieur'], ['hide', 'Cacher l’intérieur (transparent)']];
    function maskClean(m) {
        if (!m || typeof m !== 'object') return null; const pick = (v, L, d) => (L.some(x => x[0] === v) ? v : d);
        const out = {on: m.on !== false, shape: pick(m.shape, MASK_SHAPES, 'ellipse'), mode: pick(m.mode, MASK_MODES, 'blur'), x: clamp(num(m.x, 50), -50, 150), y: clamp(num(m.y, 50), -50, 150), w: clamp(num(m.w, 30), 1, 200), h: clamp(num(m.h, 30), 1, 200), feather: clamp(num(m.feather, 4), 0, 40), amt: clamp(num(m.amt, 12), 1, 60)};
        if (Array.isArray(m.track)) out.track = m.track.filter(p => p && [p.t, p.fx, p.fy].every(Number.isFinite)).slice(0, 4000).map(p => ({t: p.t, fx: clamp(p.fx, 0, 1), fy: clamp(p.fy, 0, 1)}));
        return out;
    }
    /** le centre du masque (en % de l'image source) au moment `local` de la source : suivi s'il y en a un */
    function maskCenter(m, local) {
        const T = m.track; if (!T?.length) return {x: m.x, y: m.y};
        if (local <= T[0].t) return {x: T[0].fx * 100, y: T[0].fy * 100}; const L = T[T.length - 1]; if (local >= L.t) return {x: L.fx * 100, y: L.fy * 100};
        let i = 1; while (T[i].t < local) i++; const a = T[i - 1], b = T[i], f = (local - a.t) / ((b.t - a.t) || 1);
        return {x: (a.fx + (b.fx - a.fx) * f) * 100, y: (a.fy + (b.fy - a.fy) * f) * 100};
    }

    /* ═════════ 11 Générique défilant ═════════ */
    /** « Rôle — Nom » (ou « Rôle : Nom ») → deux colonnes ; une ligne seule → centrée ; « # Titre » → un titre ; vide → espace */
    function creditsRows(text) {
        return String(text || '').split(/\r?\n/).slice(0, 400).map(l => {
            const s = l.trim(); if (!s) return {k: 'gap'};
            if (/^#\s*/.test(s)) return {k: 'head', a: s.replace(/^#\s*/, '').slice(0, 120)};
            const m = /^(.{1,80}?)\s+(?:—|–|-{1,2}|:)\s+(.{1,160})$/.exec(s); return m ? {k: 'pair', a: m[1], b: m[2]} : {k: 'one', a: s.slice(0, 200)};
        });
    }
    /** hauteur du générique (en tailles de lettres) */
    const creditsHeight = rows => rows.reduce((h, r) => h + (r.k === 'gap' ? 0.8 : r.k === 'head' ? 2 : 1.45), 0);
    /** durée conseillée : vitesse en « lignes par seconde » (0,5 à 4) */
    const creditsDur = (rows, speed = 1.2) => Math.round(clamp((creditsHeight(rows) + 12) / clamp(speed, 0.3, 4), 4, 300) * 10) / 10;

    /* ═════════ 14 Aperçu léger (proxy) ═════════ */
    const PROXY_PIXELS = 1280 * 720 * 1.05;
    /** une vidéo lourde : plus grande que 720p, ou un fichier de plus de 200 Mo */
    const needsProxy = so => so?.kind === 'video' && ((Number(so.w) * Number(so.h) > PROXY_PIXELS) || Number(so.size) > 200 * 1048576);

    /* ═════════ 146 Transitions (Studio d'animation) ═════════ */
    const TRANS = [['slideL', 'Glisse vers la gauche'], ['slideR', 'Glisse vers la droite'], ['slideU', 'Glisse vers le haut'], ['slideD', 'Glisse vers le bas'], ['push', 'Pousse l’image d’avant'],
        ['wipeL', 'Volet de gauche à droite'], ['wipeD', 'Volet de haut en bas'], ['iris', 'Iris (cercle qui s’ouvre)'], ['clock', 'Balayage d’horloge'], ['blinds', 'Stores'],
        ['zoom', 'Zoom fondu'], ['blur', 'Fondu flou'], ['pixel', 'Pixels'], ['dissolve', 'Dissolution en grain'], ['flash', 'Éclair blanc'], ['whip', 'Filé rapide']];
    const TRANS_KEYS = new Set(TRANS.map(x => x[0]));
    const smooth = x => x * x * (3 - 2 * x);
    /** l'état des deux images au temps k (0 → 1) : {prev: {dx, dy, s, a, blur}, cur: {...}, clip: {kind, ...}, flash, pixel, grain} en parts de l'image */
    function transState(type, k) {
        const e = smooth(clamp(k, 0, 1)), r = 1 - e, P = {dx: 0, dy: 0, s: 1, a: 1, blur: 0}, C = {dx: 0, dy: 0, s: 1, a: 1, blur: 0}; let clip = null, flash = 0, pixel = 0, grain = 0;
        switch (type) {
            case 'slideL': C.dx = r; break; case 'slideR': C.dx = -r; break; case 'slideU': C.dy = r; break; case 'slideD': C.dy = -r; break;
            case 'push': C.dx = r; P.dx = -e; break;
            case 'wipeL': clip = {kind: 'rect', x: 0, y: 0, w: e, h: 1}; break; case 'wipeD': clip = {kind: 'rect', x: 0, y: 0, w: 1, h: e}; break;
            case 'iris': clip = {kind: 'circle', r: e}; break; case 'clock': clip = {kind: 'clock', a: e}; break; case 'blinds': clip = {kind: 'blinds', n: 8, e}; break;
            case 'zoom': C.a = clamp((k - 0.2) / 0.6, 0, 1); C.s = 1 + 0.5 * r; P.s = 1 + 1.2 * e; P.blur = Math.sin(Math.PI * k) * 0.01; C.blur = P.blur; break;
            case 'blur': C.a = e; P.blur = e * 0.015; C.blur = r * 0.015; break;
            case 'pixel': C.a = k < 0.5 ? 0 : 1; pixel = Math.sin(Math.PI * k); break;
            case 'dissolve': grain = e; break;
            case 'flash': C.a = k < 0.5 ? 0 : 1; flash = 1 - Math.abs(k - 0.5) * 2; break;
            case 'whip': C.dx = r * 1.0; P.dx = -e * 1.0; P.blur = C.blur = Math.sin(Math.PI * k) * 0.02; break;
            default: C.a = e;
        }
        return {prev: P, cur: C, clip, flash, pixel, grain};
    }
    /** grain de la dissolution : ce pixel (bloc) montre-t-il déjà l'image suivante ? (le même à chaque image : seul k change) */
    const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

    /* ═════════ 148 Particules (rien ne dépend de l'image d'avant : même dessin à l'aperçu et à l'export) ═════════ */
    const PARTICLES = [['snow', 'Neige'], ['dust', 'Poussières dans la lumière'], ['embers', 'Braises qui montent'], ['petals', 'Pétales'], ['confetti', 'Confettis'], ['bubbles', 'Bulles'], ['fireflies', 'Lucioles'], ['rain', 'Pluie'], ['stars', 'Étoiles qui scintillent']];
    const PARTICLE_MAX = 600;
    function rnd(seed) { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
    /** les particules à l'instant t (secondes) : [{x, y (0…1), r (part de la hauteur), a (opacité), rot, hue}] */
    function particlesAt(kind, t, {n = 120, seed = 7, speed = 1, size = 1, wind = 0} = {}) {
        n = clamp(Math.round(n), 1, PARTICLE_MAX); const R = rnd(seed * 7919 + n), out = [], sp = clamp(speed, 0.1, 5), sz = clamp(size, 0.2, 5), fr = x => x - Math.floor(x);
        for (let i = 0; i < n; i++) {
            const x0 = R(), y0 = R(), v = 0.5 + R(), ph = R() * Math.PI * 2, r0 = R();
            let x = x0, y = y0, r = 0.004, a = 1, rot = 0, hue = 0;
            if (kind === 'snow') { y = fr(y0 + t * 0.06 * v * sp); x = fr(x0 + Math.sin(t * 0.8 * v + ph) * 0.02 + wind * t * 0.02); r = (0.002 + r0 * 0.005) * sz; a = 0.6 + r0 * 0.4; }
            else if (kind === 'rain') { y = fr(y0 + t * 0.9 * v * sp); x = fr(x0 + wind * t * 0.05 + y * 0.05); r = (0.0015 + r0 * 0.0015) * sz; a = 0.35 + r0 * 0.3; rot = 0.08 + wind * 0.1; }
            else if (kind === 'embers') { y = 1 - fr(y0 + t * 0.08 * v * sp); x = fr(x0 + Math.sin(t * 1.3 * v + ph) * 0.015 + wind * t * 0.02); r = (0.0015 + r0 * 0.003) * sz; a = clamp(y * 1.4, 0, 1) * (0.6 + 0.4 * Math.sin(t * 6 * v + ph)); hue = 20 + r0 * 25; }
            else if (kind === 'dust') { x = fr(x0 + Math.sin(t * 0.15 * v * sp + ph) * 0.04 + t * 0.004 * sp); y = fr(y0 + Math.cos(t * 0.12 * v * sp + ph) * 0.04); r = (0.001 + r0 * 0.0025) * sz; a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.5 * v + ph)); }
            else if (kind === 'petals' || kind === 'confetti') { y = fr(y0 + t * 0.07 * v * sp); x = fr(x0 + Math.sin(t * 1.1 * v + ph) * 0.05 + wind * t * 0.02); r = (kind === 'petals' ? 0.006 + r0 * 0.006 : 0.003 + r0 * 0.004) * sz; rot = t * 2 * v + ph; hue = kind === 'petals' ? 330 + r0 * 30 : Math.floor(r0 * 6) * 60; a = 0.9; }
            else if (kind === 'bubbles') { y = 1 - fr(y0 + t * 0.05 * v * sp); x = fr(x0 + Math.sin(t * 1.4 * v + ph) * 0.02); r = (0.004 + r0 * 0.012) * sz; a = 0.5; }
            else if (kind === 'fireflies') { x = fr(x0 + Math.sin(t * 0.3 * v * sp + ph) * 0.05); y = fr(y0 + Math.sin(t * 0.23 * v * sp + ph * 2) * 0.04); r = (0.002 + r0 * 0.002) * sz; a = Math.max(0, Math.sin(t * 1.7 * v + ph)) ** 2; hue = 70; }
            else { r = (0.001 + r0 * 0.002) * sz; a = 0.3 + 0.7 * Math.abs(Math.sin(t * 2 * v + ph)); } // étoiles
            out.push({x, y, r, a: clamp(a, 0, 1), rot, hue});
        }
        return out;
    }

    /* ═════════ 149 Texte sur un tracé ═════════ */
    const PATHS = [['arc', 'Arc (haut)'], ['arcDown', 'Arc (bas)'], ['circle', 'Cercle'], ['wave', 'Vague'], ['spiral', 'Spirale'], ['line', 'Ligne penchée'], ['free', 'Tracé à la main']];
    /** les points du tracé (en parts de l'image, centre cx, cy ; taille w, h) : [[x, y], …] (assez pour une courbe lisse) */
    function pathPoints(kind, {cx = 0.5, cy = 0.5, w = 0.6, h = 0.3, pts = null} = {}) {
        const N = 160, out = [];
        if (kind === 'free' && Array.isArray(pts) && pts.length >= 2) return pts.slice(0, 2000).map(p => [clamp(num(p[0], 0.5), -1, 2), clamp(num(p[1], 0.5), -1, 2)]);
        for (let i = 0; i <= N; i++) {
            const u = i / N;
            if (kind === 'circle') { const a = -Math.PI / 2 + u * Math.PI * 2; out.push([cx + Math.cos(a) * w / 2, cy + Math.sin(a) * h / 2]); }
            else if (kind === 'arcDown') { const a = Math.PI - u * Math.PI; out.push([cx + Math.cos(a) * w / 2, cy - h / 2 + Math.sin(a) * h]); }
            else if (kind === 'wave') out.push([cx - w / 2 + u * w, cy + Math.sin(u * Math.PI * 4) * h / 2]);
            else if (kind === 'spiral') { const a = u * Math.PI * 5, rr = 0.15 + 0.85 * u; out.push([cx + Math.cos(a) * w / 2 * rr, cy + Math.sin(a) * h / 2 * rr]); }
            else if (kind === 'line') out.push([cx - w / 2 + u * w, cy + h / 2 - u * h]);
            else { const a = Math.PI + u * Math.PI; out.push([cx + Math.cos(a) * w / 2, cy + h / 2 + Math.sin(a) * h]); } // arc du haut
        }
        return out;
    }
    /** chaque lettre posée sur le tracé (en pixels) : widths = largeur de chaque lettre ; offset = départ le long du tracé (px) ;
     *  align 'start' | 'center' ; → [{x, y, a (angle), i}] (les lettres hors du tracé sont laissées) */
    function layoutOnPath(widths, P, {offset = 0, align = 'center', spacing = 0} = {}) {
        const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
        const total = L[L.length - 1], tw = widths.reduce((a, w) => a + w + spacing, 0) - spacing; let s = (align === 'center' ? (total - tw) / 2 : 0) + offset; const out = [];
        let j = 1; const at = d => { if (d <= 0) j = 1; while (j < L.length - 1 && L[j] < d) j++; while (j > 1 && L[j - 1] > d) j--; const k = (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1); return {x: P[j - 1][0] + (P[j][0] - P[j - 1][0]) * k, y: P[j - 1][1] + (P[j][1] - P[j - 1][1]) * k, a: Math.atan2(P[j][1] - P[j - 1][1], P[j][0] - P[j - 1][0])}; };
        widths.forEach((w, i) => { const mid = s + w / 2; if (mid >= 0 && mid <= total) { const p = at(mid); out.push({x: p.x, y: p.y, a: p.a, i}); } s += w + spacing; });
        return out;
    }
    const pathLength = P => P.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);

    /* ═════════ 151 Vol au-dessus d'un globe ═════════ */
    const RAD = Math.PI / 180;
    /** projection orthographique : (lon, lat) vue depuis (lon0, lat0) → {x, y (−1…1), vis (face visible)} */
    function ortho(lon, lat, lon0, lat0) {
        const l = (lon - lon0) * RAD, p = lat * RAD, p0 = lat0 * RAD, cp = Math.cos(p);
        return {x: cp * Math.sin(l), y: -(Math.cos(p0) * Math.sin(p) - Math.sin(p0) * cp * Math.cos(l)), vis: Math.sin(p0) * Math.sin(p) + Math.cos(p0) * cp * Math.cos(l) >= 0};
    }
    /** le point du grand cercle de a à b (u de 0 à 1) */
    function slerp(a, b, u) {
        const v = q => [Math.cos(q.lat * RAD) * Math.cos(q.lon * RAD), Math.cos(q.lat * RAD) * Math.sin(q.lon * RAD), Math.sin(q.lat * RAD)];
        const A = v(a), B = v(b), d = Math.acos(clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1));
        if (d < 1e-6) return {lon: a.lon, lat: a.lat, dist: 0};
        const s1 = Math.sin((1 - u) * d) / Math.sin(d), s2 = Math.sin(u * d) / Math.sin(d), P = [A[0] * s1 + B[0] * s2, A[1] * s1 + B[1] * s2, A[2] * s1 + B[2] * s2];
        return {lon: Math.atan2(P[1], P[0]) / RAD, lat: Math.asin(clamp(P[2], -1, 1)) / RAD, dist: d / RAD};
    }
    /** la caméra du vol : de la 1re étape à la dernière, en s'éloignant au milieu (plus loin pour un long trajet), u de 0 à 1 */
    function flyCam(stops, u) {
        const S = (Array.isArray(stops) ? stops : []).filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon)); if (!S.length) return {lon: 2, lat: 46, zoom: 1, leg: 0, k: 0};
        if (S.length === 1) return {lon: S[0].lon, lat: S[0].lat, zoom: 1 + 2 * smooth(clamp(u, 0, 1)), leg: 0, k: 1};
        const n = S.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = smooth(f - i), p = slerp(S[i], S[i + 1], k);
        const far = clamp(slerp(S[i], S[i + 1], 1).dist / 90, 0.05, 1.6), zEnd = 4;
        const zoom = zEnd / (1 + far * 3.2 * Math.sin(Math.PI * k));
        return {lon: p.lon, lat: p.lat, zoom, leg: i, k};
    }

    /* ═════════ 152 Bandeaux nom (lower thirds) ═════════ */
    const LOWER_STYLES = [['band', 'Bande pleine'], ['line', 'Trait et texte'], ['box', 'Cartouche'], ['split', 'Deux couleurs']];
    /** « Jeanne LACOMBE » + « 1890 – 1962 · Institutrice » à partir d'une fiche (les dates ne sont pas mises pour un vivant ou un confidentiel) */
    function lowerTexts(p, {dates = true, job = true} = {}) {
        if (!p) return {name: '', sub: ''};
        const yrs = dates && !p.hidden && (p.birth || p.death) ? `${p.birth || '?'} – ${p.death || ''}`.trim().replace(/–$/, '–') : '';
        const sub = [yrs, job && !p.hidden ? String(p.job || '').slice(0, 80) : ''].filter(Boolean).join(' · ');
        return {name: String(p.name || '').slice(0, 120), sub};
    }
    /** l'entrée et la sortie du bandeau (k de 0 à 1 dans sa durée) : {x (décalage en part de la largeur), a} */
    function lowerAnim(k, dur, inD = 0.6) {
        const t = k * dur, d = Math.max(0.05, Math.min(inD, dur / 3)), i = clamp(t / d, 0, 1), o = clamp((dur - t) / d, 0, 1), e = smooth(Math.min(i, o));
        return {x: -(1 - e) * 0.08, a: e, reveal: e};
    }

    const api = {clamp, spd, rampOf, freezeOf, clipLen, localAt, rateAt, RAMPS, RAMP_VALUES, FREEZE_MAX,
        LUT_MAX_BYTES, LUT_MAX_SIZE, LUT_STORE, LUT_MAX_PER_PROJECT, parseCube, lutBake, b64enc, b64dec, lutClean, lutTable, applyColor, sampleCube,
        colorStats, matchGains, curvesOf, matchClean, MASK_SHAPES, MASK_MODES, maskClean, maskCenter,
        creditsRows, creditsHeight, creditsDur, PROXY_PIXELS, needsProxy,
        TRANS, TRANS_KEYS, transState, hash2, PARTICLES, PARTICLE_MAX, particlesAt, PATHS, pathPoints, layoutOnPath, pathLength,
        ortho, slerp, flyCam, LOWER_STYLES, lowerTexts, lowerAnim};
    if (typeof module === 'object' && module.exports) module.exports = api;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    ext.v3aEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
