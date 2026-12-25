/**
 * 🎧 Son — effets en plus pour le rack commun (window.LCNDA_EXT.audioEngine.FX), servis aux trois éditeurs :
 * « 🎧 Modifier le son » (heritage-studio-av.js), « ⚡ Son rapide » (heritage-audio-quick.js) et « 🎚️ Studio son » (heritage-audio-studio.js).
 * Chargé juste après heritage-audio-engine.js (et avant heritage-studio-av.js, qui lit E.encodeWav au chargement).
 * Tout se calcule dans le navigateur : rien n'est envoyé ailleurs.
 *  - 💥 Réparer un son saturé (déclipping) : les crêtes écrêtées sont redessinées (courbe d'Hermite), puis le volume baisse un peu ;
 *  - 🌀 Pleurage et scintillement (cassettes, 78 tours) : la hauteur d'une note tenue (ou du ronflement) est suivie, les variations
 *    de vitesse sont défaites ; 📉 Dérive de vitesse (pile qui faiblit, moteur qui ralentit) : à la main (début → fin) ou toute seule ;
 *  - 💿 Courbe de lecture des disques : RIAA (33 et 45 tours) et les courbes des 78 tours (Columbia, HMV, Decca, NAB) ou la mienne ;
 *  - 🚪 Porte de bruit / expandeur ; 🔁 Écho et délai (ping-pong) ; 🌊 Chorus ;
 *  - ⇅ Inverser la phase ; ⇄ Canaux (échanger, équilibrer, une voie partout, balance) ; ↔ Mid-side (largeur, coder, décoder, écouter M ou S) ;
 *  - 🧰 Traiter beaucoup de sons d'un coup : une recette d'effets appliquée à une sélection de médias (aperçu avant / après,
 *    une nouvelle version de chaque son, l'original gardé, « ↶ Annuler » remet tout comme avant) ;
 *  - 🏷 Fiche d'archive BWF à l'export WAV : blocs « bext » (EBU Tech 3285 v2 : description, auteur, référence, date, sonie)
 *    et « iXML » (projet, note, personnes), réglables (Réglages enregistrés : « genealogie-audio-bwf »).
 * API : window.LCNDA_EXT.audioFxPlus = {pick, panel, controlsHtml, bindControls, batchDialog, runBatch, bwfDialog, bwfSettings, encodeWavBwf, readBwf, RECIPES}.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const i18n = (s, v) => (typeof window !== 'undefined' && window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s)); // 🌐 docs/I18N.md
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const E = ext.audioEngine;
    if (!E || ext.audioFxPlus) return;
    const A = () => window.LCNDA_APP || {};
    const esc = v => (A().escapeHtml ? A().escapeHtml(v ?? '') : String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])));
    const toast = (...a) => A().toast?.(...a);
    const plural = (n, a, b) => (A().plural ? A().plural(n, a, b) : `${n} ${n > 1 ? (b || a + 's') : a}`);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
    const {cloneBuf, chans, fromArrays, mkBuf} = E;
    const dbToLin = db => 10 ** (db / 20), linToDb = v => 20 * Math.log10(Math.max(1e-12, v));
    const P = (k, label, min, max, step, unit, def) => ({k, label, min, max, step, unit, def});
    const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const BWF_KEY = 'genealogie-audio-bwf', LOT_KEY = 'genealogie-audio-lot-recettes';

    /* ═════════ Les calculs ═════════ */
    /** 💥 déclipping d'une voie : chaque suite d'échantillons collés au plafond est redessinée (Hermite entre les deux bords) */
    function declipArray(d, {thr = 98, maxMs = 20, sr = 44100} = {}) {
        let mx = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > mx) mx = v; }
        if (mx < 1e-4) return 0;
        const c = mx * clamp(thr, 50, 100) / 100 - 1e-6, maxLen = Math.max(4, Math.round(sr * maxMs / 1000)); let fixed = 0;
        for (let i = 2; i < d.length - 3; i++) {
            if (Math.abs(d[i]) < c) continue;
            const s = Math.sign(d[i]); let b = i; while (b + 1 < d.length - 2 && Math.abs(d[b + 1]) >= c && Math.sign(d[b + 1]) === s) b++;
            const len = b - i + 1;
            if (len >= 2 && len <= maxLen) {
                const x0 = i - 1, x1 = b + 1, y0 = d[x0], y1 = d[x1], m0 = (d[x0] - d[x0 - 1]), m1 = (d[x1 + 1] - d[x1]), L = x1 - x0;
                for (let k = i; k <= b; k++) {
                    const t = (k - x0) / L, t2 = t * t, t3 = t2 * t;
                    let v = (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 * L + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1 * L;
                    if (s * v < c) v = s * c; if (Math.abs(v) > c * 4) v = s * c * 4;
                    d[k] = v;
                }
                fixed += len;
            }
            i = b;
        }
        return fixed;
    }
    /** la fréquence la plus forte de chaque trame, près de f0 (± tol), affinée par une parabole ; NaN là où l'on n'entend rien */
    function trackPitch(x, sr, f0, {N = 2048, hop = 256, tol = 0.08} = {}) {
        const re = new Float64Array(N), im = new Float64Array(N), win = E.hann(N), out = [], mags = [];
        const k0 = Math.max(1, Math.floor(f0 * (1 - tol) * N / sr)), k1 = Math.min(N / 2 - 2, Math.ceil(f0 * (1 + tol) * N / sr));
        for (let s = 0; s + N <= x.length; s += hop) {
            for (let i = 0; i < N; i++) { re[i] = x[s + i] * win[i]; im[i] = 0; }
            E.fft(re, im);
            let bk = k0, bm = -1; for (let k = k0; k <= k1; k++) { const m = re[k] * re[k] + im[k] * im[k]; if (m > bm) { bm = m; bk = k; } }
            const mag = k => Math.log(1e-20 + re[k] * re[k] + im[k] * im[k]), a = mag(bk - 1), b = mag(bk), c = mag(bk + 1), den = a - 2 * b + c, dlt = den ? clamp(0.5 * (a - c) / den, -0.5, 0.5) : 0;
            out.push((bk + dlt) * sr / N); mags.push(bm);
        }
        const top = mags.reduce((m, v) => Math.max(m, v), 0);
        return {t: out.map((_, i) => (i * hop + N / 2) / sr), f: out.map((f, i) => (mags[i] > top * 0.01 ? f : NaN))};
    }
    const fillNaN = a => { const o = a.slice(); let last = NaN; for (let i = 0; i < o.length; i++) { if (Number.isFinite(o[i])) last = o[i]; else o[i] = last; } last = NaN; for (let i = o.length - 1; i >= 0; i--) { if (Number.isFinite(o[i])) last = o[i]; else o[i] = last; } return o.map(v => (Number.isFinite(v) ? v : 1)); };
    const smoothArr = (a, R) => { if (R < 1) return a.slice(); const o = new Float64Array(a.length); let s = 0, n = 0; const q = []; for (let i = 0; i < a.length + R; i++) { if (i < a.length) { s += a[i]; n++; q.push(a[i]); } if (q.length > 2 * R + 1) { s -= q.shift(); n--; } const c = i - R; if (c >= 0 && c < a.length) o[c] = s / n; } return Array.from(o); };
    const median = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
    /** la note de référence : choisie (Hz) ou la plus forte du son */
    const refFreq = (b, ref) => (ref > 0 ? ref : (E.dominantFreq(b, {fmin: 40}) || 0));
    /** le rapport de vitesse r(t) (1 = juste) mesuré sur la note de référence */
    function speedCurve(b, {ref = 0, smoothMs = 60} = {}) {
        const f0 = refFreq(b, ref); if (!(f0 > 20)) return null;
        const m = E.mono(b), tr = trackPitch(m, b.sampleRate, f0), med = median(tr.f); if (!(med > 0)) return null;
        const r = fillNaN(tr.f.map(f => f / med)), hopS = 256 / b.sampleRate;
        return {t: tr.t, r: smoothArr(r, Math.round(smoothMs / 1000 / hopS / 2)), f0: med};
    }
    const curveAt = (cv, tSec) => { const {t, r} = cv; if (!t.length) return 1; if (tSec <= t[0]) return r[0]; if (tSec >= t[t.length - 1]) return r[r.length - 1]; const h = t[1] - t[0], i = Math.floor((tSec - t[0]) / h), u = (tSec - t[i]) / h; return r[i] + (r[Math.min(r.length - 1, i + 1)] - r[i]) * u; };
    /** relit le son à une vitesse qui change : step(p) = de combien avancer dans l'original pour un échantillon de sortie */
    function varispeed(b, step, outLen = null) {
        const sr = b.sampleRate, cs = chans(b), n0 = b.length; let p = 0;
        const pos = []; while (p < n0 - 1 && (outLen == null || pos.length < outLen) && pos.length < n0 * 4) { pos.push(p); p += clamp(step(p), 0.25, 4); }
        const len = outLen ?? pos.length, out = cs.map(() => new Float32Array(Math.max(1, len)));
        for (let i = 0; i < len; i++) { const q = pos[i]; if (q == null) break; const j = Math.floor(q), u = q - j; for (let c = 0; c < cs.length; c++) { const d = cs[c]; out[c][i] = d[j] + ((d[j + 1] ?? d[j]) - d[j]) * u; } }
        return fromArrays(out, sr);
    }
    /** 💿 courbes de lecture : pôle grave (µs), tournant (zéro, µs), pôle aigu (µs) — 0 = absent */
    const CURVES = {riaa: [3180, 318, 75], col78: [0, 530, 100], hmv78: [0, 636, 0], decca78: [0, 636, 50], nab: [3180, 318, 100]};
    const tcOfTurn = f => (f > 0 ? 1e6 / (2 * Math.PI * f) : 0), tcOfRoll = db => (db > 0 ? 1e6 * Math.sqrt(Math.max(0, 10 ** (db / 10) - 1)) / (2 * Math.PI * 10000) : 0);
    function curveArray(d, sr, [t1, t2, t3]) {
        const K = 2 * sr, T1 = t1 ? t1 / 1e6 : 1 / (2 * Math.PI * 20), T2 = t2 / 1e6, T3 = t3 / 1e6; // sans palier des graves : un pôle à 20 Hz tient le tournant
        const mag = f => { const w = 2 * Math.PI * f, z = Math.hypot(1, w * T2), p1 = Math.hypot(1, w * T1), p3 = T3 ? Math.hypot(1, w * T3) : 1; return z / (p1 * p3); };
        const g = 1 / mag(1000);
        // première section : (1 + s·T2) / (1 + s·T1) (ou seulement le zéro si T1 = 0 : alors / (1 + s·T3) ici)
        const sec = (tz, tp) => { const b0 = 1 + K * tz, b1 = 1 - K * tz, a0 = 1 + K * tp, a1 = 1 - K * tp; return [b0 / a0, b1 / a0, a1 / a0]; };
        const poleOnly = tp => { const a0 = 1 + K * tp, a1 = 1 - K * tp; return [1 / a0, 1 / a0, a1 / a0]; };
        const run = ([b0, b1, a1]) => { let x1 = 0, y1 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b1 * x1 - a1 * y1; x1 = x; y1 = y; d[i] = y; } };
        run(sec(T2, T1)); if (T3) run(poleOnly(T3));
        for (let i = 0; i < d.length; i++) d[i] *= g;
    }
    /** 🚪 porte / expandeur, toutes voies ensemble */
    function gateBuf(b, {thr = -45, ratio = 10, floor = -40, attack = 2, hold = 60, release = 150} = {}) {
        const o = cloneBuf(b), cs = chans(o), sr = o.sampleRate, n = o.length;
        const ga = Math.exp(-1 / Math.max(1, attack / 1000 * sr)), gr = Math.exp(-1 / Math.max(1, release / 1000 * sr)), ea = Math.exp(-1 / (0.001 * sr)), er = Math.exp(-1 / (0.03 * sr));
        const holdN = Math.round(hold / 1000 * sr), fl = dbToLin(floor); let env = 0, g = 1, held = 0;
        for (let i = 0; i < n; i++) {
            let x = 0; for (const d of cs) { const v = Math.abs(d[i]); if (v > x) x = v; }
            env = x > env ? ea * env + (1 - ea) * x : er * env + (1 - er) * x;
            const lvl = linToDb(env); let target = 1;
            if (lvl < thr) { if (held > 0) held--; else target = Math.max(fl, dbToLin((lvl - thr) * (ratio - 1))); } else held = holdN;
            g = target < g ? gr * g + (1 - gr) * target : ga * g + (1 - ga) * target;
            for (const d of cs) d[i] *= g;
        }
        return o;
    }
    /** 🔁 écho : ligne à retard bouclée ; ping-pong : les répétitions passent d'une oreille à l'autre */
    function echoBuf(b, {delay = 350, fb = 35, mix = 30, ping = false} = {}) {
        const o = cloneBuf(b), cs = chans(o), sr = o.sampleRate, D = Math.max(1, Math.round(delay / 1000 * sr)), f = clamp(fb, 0, 95) / 100, m = clamp(mix, 0, 100) / 100, n = o.length;
        if (ping && cs.length >= 2) {
            const L = cs[0], R = cs[1], lineL = new Float32Array(n), lineR = new Float32Array(n), x = Float32Array.from(L, (v, i) => (v + R[i]) / 2);
            for (let i = 0; i < n; i++) { lineL[i] = x[i] + (i >= D ? f * lineR[i - D] : 0); lineR[i] = i >= D ? f * lineL[i - D] : 0; }
            for (let i = D; i < n; i++) { L[i] += m * lineL[i - D]; R[i] += m * lineR[i - D]; }
        } else for (const d of cs) { const line = new Float32Array(n); for (let i = 0; i < n; i++) line[i] = d[i] + (i >= D ? f * line[i - D] : 0); for (let i = n - 1; i >= D; i--) d[i] += m * line[i - D]; }
        let pk = 0; for (const d of cs) for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; }
        if (pk > 0.99) E.limitArrays(cs, sr, -1, 50);
        return o;
    }
    /** 🌊 chorus : 1 à 3 voix un peu décalées, le décalage ondule */
    function chorusBuf(b, {rate = 0.8, depth = 3, mix = 40, voices = 2} = {}) {
        const o = cloneBuf(b), src = chans(b), cs = chans(o), sr = o.sampleRate, nv = clamp(Math.round(voices), 1, 3), m = clamp(mix, 0, 100) / 100, base = 0.012 * sr, dep = depth / 1000 * sr, w = 2 * Math.PI * rate / sr;
        cs.forEach((d, c) => { const x = src[c]; for (let i = 0; i < d.length; i++) { let s = 0; for (let v = 0; v < nv; v++) { const dl = base + dep * (1 + Math.sin(w * i + v * 2.1 + c * 1.3)) / 2, p = i - dl, j = Math.floor(p), u = p - j; s += j >= 0 ? x[j] + ((x[j + 1] ?? x[j]) - x[j]) * u : 0; } d[i] = x[i] * (1 - m / 2) + (s / nv) * m; } });
        return o;
    }
    const rms = d => { let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / Math.max(1, d.length)); };
    function channelsBuf(b, {op = 'swap', balance = 0} = {}) {
        const o = cloneBuf(b), cs = chans(o); if (cs.length < 2) return o;
        const [L, R] = cs;
        if (op === 'swap') { const t = L.slice(); L.set(R); R.set(t); }
        else if (op === 'leftboth') R.set(L); else if (op === 'rightboth') L.set(R);
        else if (op === 'equal') { const a = rms(L), z = rms(R); if (a > 1e-6 && z > 1e-6) { const g = Math.sqrt(a * z); const gl = g / a, gr = g / z; for (let i = 0; i < L.length; i++) { L[i] *= gl; R[i] *= gr; } } }
        const bl = clamp(num(balance, 0), -100, 100) / 100;
        if (bl) { const gl = bl > 0 ? 1 - bl : 1, gr = bl < 0 ? 1 + bl : 1; for (let i = 0; i < L.length; i++) { L[i] *= gl; R[i] *= gr; } }
        return o;
    }
    function midsideBuf(b, {op = 'width', width = 100} = {}) {
        const o = cloneBuf(b), cs = chans(o); if (cs.length < 2) return o;
        const [L, R] = cs, k = clamp(num(width, 100), 0, 200) / 100;
        for (let i = 0; i < L.length; i++) {
            const l = L[i], r = R[i], M = (l + r) / 2, S = (l - r) / 2;
            if (op === 'width') { L[i] = M + S * k; R[i] = M - S * k; }
            else if (op === 'encode') { L[i] = M; R[i] = S; } else if (op === 'decode') { L[i] = l + r; R[i] = l - r; }
            else if (op === 'mid') { L[i] = M; R[i] = M; } else if (op === 'side') { L[i] = S; R[i] = -S; }
        }
        return o;
    }

    /* ═════════ Les effets ajoutés au rack ═════════ */
    const NEW = {
        declip: {icon: '💥', label: 'Réparer un son saturé', group: 'Réparer', plus: true, params: [P('thr', 'Plafond détecté à', 80, 100, 0.5, '%', 98), P('gain', 'Baisser ensuite de', -18, 0, 0.5, 'dB', -6)],
            help: 'Quand le son « crache » parce qu’il était trop fort : les crêtes coupées sont redessinées, puis le volume baisse un peu pour qu’elles tiennent.',
            render: async (b, p) => { const o = cloneBuf(b); chans(o).forEach(d => declipArray(d, {thr: num(p.thr, 98), sr: o.sampleRate})); const g = dbToLin(num(p.gain, -6)); for (const d of chans(o)) for (let i = 0; i < d.length; i++) d[i] *= g; E.limitArrays(chans(o), o.sampleRate, -0.3, 30); return o; }},
        wow: {icon: '🌀', label: 'Pleurage et scintillement', group: 'Réparer', plus: true, params: [P('ref', 'Note de référence', 0, 4000, 1, 'Hz', 0), P('amount', 'Correction', 0, 100, 1, '%', 100), P('smooth', 'Lissage', 5, 400, 5, 'ms', 60)],
            choices: {kind: ['wow', 'flutter']}, choiceNames: {kind: 'Défaut'}, choiceLabels: {kind: {wow: '🌀 Pleurage (lent : cassette, disque voilé)', flutter: '〰️ Scintillement (rapide : cabestan)'}},
            help: 'Le son « tangue » : une note tenue, la tonalité d’un 78 tours ou le ronflement du courant sert de repère (0 Hz = trouvée toute seule).',
            render: async (b, p) => { const cv = speedCurve(b, {ref: num(p.ref, 0), smoothMs: p.kind === 'flutter' ? Math.min(num(p.smooth, 60), 25) : num(p.smooth, 60)}); if (!cv) return cloneBuf(b);
                const amt = clamp(num(p.amount, 100), 0, 100) / 100, sr = b.sampleRate; return varispeed(b, q => 1 / (1 + (curveAt(cv, q / sr) - 1) * amt), b.length); }},
        drift: {icon: '📉', label: 'Dérive de vitesse', group: 'Temps', plus: true, lengthChange: true, params: [P('start', 'Vitesse au début', 50, 150, 0.5, '%', 100), P('end', 'Vitesse à la fin', 50, 150, 0.5, '%', 100), P('ref', 'Note de référence', 0, 4000, 1, 'Hz', 0)],
            choices: {mode: ['manual', 'auto']}, choiceNames: {mode: 'Comment'}, choiceLabels: {mode: {manual: '✋ À la main (début → fin)', auto: '🎯 Toute seule (d’après une note tenue)'}},
            help: 'Une cassette dont la pile faiblissait, un moteur qui ralentit : la vitesse est corrigée petit à petit du début à la fin (96 % = un peu plus lent).',
            render: async (b, p) => { const sr = b.sampleRate, n = b.length;
                if (p.mode === 'auto') { const cv = speedCurve(b, {ref: num(p.ref, 0), smoothMs: 400}); if (!cv) return cloneBuf(b);
                    const N0 = cv.t.length, mt = cv.t.reduce((s, x) => s + x, 0) / N0, mr = cv.r.reduce((s, x) => s + x, 0) / N0; let sxy = 0, sxx = 0; cv.t.forEach((x, i) => { sxy += (x - mt) * (cv.r[i] - mr); sxx += (x - mt) ** 2; });
                    const sl = sxx ? sxy / sxx : 0; return varispeed(b, q => 1 / Math.max(0.3, mr + sl * (q / sr - mt))); }
                const a = clamp(num(p.start, 100), 25, 400) / 100, z = clamp(num(p.end, 100), 25, 400) / 100; if (Math.abs(a - 1) < 1e-4 && Math.abs(z - 1) < 1e-4) return cloneBuf(b);
                return varispeed(b, q => a + (z - a) * q / n); }},
        riaa: {icon: '💿', label: 'Courbe de lecture des disques', group: 'Égaliseurs', plus: true, params: [P('turn', 'Tournant des graves', 100, 1000, 10, 'Hz', 500), P('roll', 'Baisse des aigus à 10 kHz', 0, 24, 0.5, 'dB', 13.7)],
            choices: {curve: ['riaa', 'col78', 'hmv78', 'decca78', 'nab', 'perso']}, choiceNames: {curve: SENS('Courbe', 'curve')},
            choiceLabels: {curve: {riaa: '💿 RIAA (33 et 45 tours, après 1955)', col78: '🎙 78 tours Columbia (≈ 1925-1938)', hmv78: '🐕 78 tours HMV / Gramophone', decca78: '🎵 78 tours Decca (ffrr)', nab: '📼 NAB / ancien américain', perso: '✋ La mienne (les deux réglages)'}},
            help: 'Pour un disque numérisé « à plat » (sans préampli phono) : les graves reviennent, le grésillement des aigus baisse. Pour une courbe ancienne, essaie à l’oreille.',
            render: async (b, p) => { const o = cloneBuf(b), cur = p.curve === 'perso' || !CURVES[p.curve] ? [0, tcOfTurn(num(p.turn, 500)), tcOfRoll(num(p.roll, 13.7))] : CURVES[p.curve];
                chans(o).forEach(d => curveArray(d, o.sampleRate, cur)); let pk = 0; for (const d of chans(o)) for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i])); if (pk > 0.99) E.limitArrays(chans(o), o.sampleRate, -1, 50); return o; }},
        gate: {icon: '🚪', label: 'Porte de bruit / expandeur', group: 'Dynamique', plus: true, params: [P('thr', 'Seuil', -90, 0, 1, 'dB', -45), P('ratio', SENS('Rapport', 'ratio'), 1, 20, 0.5, ':1', 10), P('floor', 'Baisser jusqu’à', -80, 0, 1, 'dB', -40), P('attack', 'Attaque', 0.1, 50, 0.1, 'ms', 2), P('hold', 'Tenue', 0, 500, 5, 'ms', 60), P('release', 'Relâche', 10, 1000, 10, 'ms', 150)],
            help: 'Entre les phrases, le bruit de fond baisse ; quand on parle, rien ne change. Rapport 2 = expandeur doux, 20 = porte.',
            render: async (b, p) => gateBuf(b, {thr: num(p.thr, -45), ratio: num(p.ratio, 10), floor: num(p.floor, -40), attack: num(p.attack, 2), hold: num(p.hold, 60), release: num(p.release, 150)})},
        echo: {icon: '🔁', label: 'Écho et délai', group: 'Ambiance', plus: true, params: [P('delay', SENS('Délai', 'echo-delay'), 10, 2000, 5, 'ms', 350), P('fb', 'Répétitions', 0, 90, 1, '%', 35), P('mix', 'Quantité', 0, 100, 1, '%', 30)], bools: {ping: 'Ping-pong (d’une oreille à l’autre)'},
            render: async (b, p) => echoBuf(b, {delay: num(p.delay, 350), fb: num(p.fb, 35), mix: num(p.mix, 30), ping: !!p.ping})},
        chorus: {icon: '🌊', label: 'Chorus', group: 'Ambiance', plus: true, params: [P('rate', 'Vitesse', 0.1, 5, 0.1, 'Hz', 0.8), P('depth', 'Profondeur', 0.5, 10, 0.5, 'ms', 3), P('mix', 'Quantité', 0, 100, 1, '%', 40), P('voices', 'Voix', 1, 3, 1, '', 2)],
            render: async (b, p) => chorusBuf(b, {rate: num(p.rate, 0.8), depth: num(p.depth, 3), mix: num(p.mix, 40), voices: num(p.voices, 2)})},
        polarity: {icon: '⇅', label: 'Inverser la phase', group: 'Canaux', plus: true, params: [], choices: {which: ['all', 'left', 'right']}, choiceNames: {which: 'Quelle voie'}, choiceLabels: {which: {all: 'Les deux', left: 'Gauche seulement', right: 'Droite seulement'}},
            help: 'Quand une voie est « à l’envers » (le son paraît creux en mono), l’inverser la remet d’accord avec l’autre.',
            render: async (b, p) => { const o = cloneBuf(b); chans(o).forEach((d, c) => { if (p.which === 'all' || (p.which === 'left' && c === 0) || (p.which === 'right' && c === 1) || o.numberOfChannels === 1) for (let i = 0; i < d.length; i++) d[i] = -d[i]; }); return o; }},
        channels: {icon: '⇄', label: 'Canaux et balance', group: 'Canaux', plus: true, params: [P('balance', 'Balance (gauche ← → droite)', -100, 100, 1, '', 0)],
            choices: {op: ['swap', 'equal', 'leftboth', 'rightboth', 'none']}, choiceNames: {op: 'Que faire'},
            choiceLabels: {op: {swap: '⇄ Échanger gauche et droite', equal: '⚖️ Équilibrer tout seul (même volume)', leftboth: '◧ La gauche des deux côtés', rightboth: '◨ La droite des deux côtés', none: 'Seulement la balance'}},
            render: async (b, p) => channelsBuf(b, {op: p.op, balance: p.balance})},
        midside: {icon: '↔', label: 'Mid-side (largeur stéréo)', group: 'Canaux', plus: true, params: [P('width', 'Largeur', 0, 200, 1, '%', 100)],
            choices: {op: ['width', 'mid', 'side', 'encode', 'decode']}, choiceNames: {op: 'Que faire'},
            choiceLabels: {op: {width: '↔ Largeur (0 % = mono, 200 % = très large)', mid: '🎯 Écouter le milieu (M)', side: '🌫 Écouter les côtés (S)', encode: 'Gauche / droite → M / S', decode: 'M / S → gauche / droite'}},
            render: async (b, p) => midsideBuf(b, {op: p.op, width: p.width})},
    };
    Object.entries(NEW).forEach(([k, d]) => { if (!E.FX[k]) E.FX[k] = d; });
    Object.assign(E, {declipArray, trackPitch, speedCurve, varispeed, gateBuf, echoBuf, chorusBuf, channelsBuf, midsideBuf, CURVES});

    /* ═════════ Les réglages d'un effet (les trois éditeurs, la recette du lot) ═════════ */
    const fmtNum = v => String(Math.round(v * 100) / 100).replace('.', ',');
    function controlsHtml(fx, {sliders = true} = {}) {
        const d = E.FX[fx.type]; if (!d) return '';
        const p = fx.params || {}; let h = '';
        Object.entries(d.choices || {}).forEach(([k, list]) => {
            const lab = d.choiceLabels?.[k] || {};
            if (fx.type === 'reverb' || fx.type === 'fade' || fx.type === 'dehum') return; // ceux-là ont déjà leur écran dans le Studio
            h += `<label class="h-fxp-row">${esc(i18n(d.choiceNames?.[k] || k))}<select data-fxp-choice="${esc(k)}">${list.map(v => `<option value="${esc(v)}"${String(p[k]) === v ? ' selected' : ''}>${esc(i18n(lab[v] || v))}</option>`).join('')}</select></label>`;
        });
        if (sliders) d.params.forEach(q => { h += `<label class="h-fxp-row h-fxp-sl">${esc(i18n(q.label))} <b data-fxp-val="${esc(q.k)}">${fmtNum(num(p[q.k], q.def))}${q.unit ? ' ' + esc(i18n(q.unit)) : ''}</b><input type="range" min="${q.min}" max="${q.max}" step="${q.step}" value="${num(p[q.k], q.def)}" data-fxp-param="${esc(q.k)}"></label>`; });
        if (sliders) Object.entries(d.bools || {}).forEach(([k, l]) => { h += `<label class="ui-toggle"><input type="checkbox" data-fxp-bool="${esc(k)}"${p[k] ? ' checked' : ''}><i></i>${esc(i18n(l))}</label>`; });
        if (d.help && d.plus && sliders) h += `<p class="muted h-fxp-help">${esc(i18n(d.help))}</p>`;
        return h;
    }
    function bindControls(root, fx, onChange) {
        const d = E.FX[fx.type]; fx.params = fx.params || {};
        root.querySelectorAll('[data-fxp-choice]').forEach(s => s.addEventListener('change', () => { fx.params[s.dataset.fxpChoice] = s.value; onChange?.(`${i18n(d.label)} : ${s.options[s.selectedIndex]?.textContent || s.value}`); }));
        root.querySelectorAll('[data-fxp-param]').forEach(r => r.addEventListener('input', () => { const q = d.params.find(x => x.k === r.dataset.fxpParam); fx.params[q.k] = Number(r.value); const v = root.querySelector(`[data-fxp-val="${CSS.escape(q.k)}"]`); if (v) v.textContent = `${fmtNum(Number(r.value))}${q.unit ? ' ' + i18n(q.unit) : ''}`; }));
        root.querySelectorAll('[data-fxp-param]').forEach(r => r.addEventListener('change', () => onChange?.(i18n(d.label))));
        root.querySelectorAll('[data-fxp-bool]').forEach(c => c.addEventListener('change', () => { fx.params[c.dataset.fxpBool] = c.checked; onChange?.(i18n(d.label)); }));
    }
    /** 🎚️ Studio son : les choix (listes) d'un effet ajouté ici, au-dessus des curseurs du Studio */
    function panel(body, fx, changed) { body.innerHTML = controlsHtml(fx, {sliders: false}); bindControls(body, fx, changed); }

    (() => { if (document.getElementById('h-fxp-css')) return; const st = document.createElement('style'); st.id = 'h-fxp-css'; st.textContent = `
        .h-fxp{display:grid;grid-template-columns:minmax(0,220px) minmax(0,1fr);gap:12px}.h-fxp-list{display:flex;flex-direction:column;gap:4px;max-height:52vh;overflow:auto;padding:2px}
        .h-fxp-list h4{margin:8px 0 2px;font-size:.8rem;text-transform:uppercase;letter-spacing:.04em}.h-fxp-list button{text-align:left;justify-content:flex-start}
        .h-fxp-list button.is-active{outline:2px solid var(--ui-blue,#055dff);outline-offset:-2px}.h-fxp-ctl{display:flex;flex-direction:column;gap:8px;min-width:0;padding:12px;border:1px solid currentColor}
        .h-fxp-row{display:flex;flex-direction:column;gap:4px}.h-fxp-row select,.h-fxp-row input[type=range]{width:100%;max-width:100%}.h-fxp-sl b{font-weight:600}
        .h-fxp-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}.h-fxp-help{margin:0}
        .h-fxl-items{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}.h-fxl-items li{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 8px;border:1px solid currentColor;min-width:0}
        .h-fxl-items li>span{flex:1 1 140px;min-width:0;overflow-wrap:anywhere}.h-fxl-sec{display:flex;flex-direction:column;gap:6px;margin-bottom:12px}.h-fxl-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
        .h-fxl-prog{height:8px;border:1px solid currentColor}.h-fxl-prog>i{display:block;height:100%;width:0;background:var(--ui-blue,#055dff)}
        @media (max-width:640px){.h-fxp{grid-template-columns:minmax(0,1fr)}.h-fxp-list{max-height:30vh}}`; document.head.appendChild(st); })();

    /* ═════════ ▶ Écouter un aperçu (sélection ou 10 s) ═════════ */
    let playing = null;
    const stopPreview = () => { try { playing?.stop(); } catch (_) {} playing = null; };
    async function playBuf(b) { stopPreview(); const ctx = E.ctx(); try { await ctx.resume(); } catch (_) {} const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); playing = s; s.onended = () => { if (playing === s) playing = null; }; return s; }
    const excerpt = (buf, sel, sec = 10) => { if (!buf) return null; const sr = buf.sampleRate, a = sel && sel.b > sel.a ? sel.a : 0, z = sel && sel.b > sel.a ? sel.b : Math.min(buf.duration, a + sec); return E.sliceBuf(buf, a * sr, z * sr); };

    /* ═════════ 🧰 La fenêtre « Autres effets » (⚡ Son rapide, 🎧 Modifier le son, la recette du lot) ═════════ */
    /** o : {buf, sel, fx (à modifier), title} → Promise<fx | null> */
    function pick(o = {}) {
        if (!ext.openDialog) { toast(i18n('La fenêtre n’est pas encore prête. Réessaie dans un instant.'), 'error'); return Promise.resolve(null); }
        return new Promise(resolve => {
            let fx = o.fx ? JSON.parse(JSON.stringify(o.fx)) : E.newFx(o.type && E.FX[o.type] ? o.type : 'declip'), done = false;
            const groups = {}; Object.entries(E.FX).filter(([, d]) => !d.hidden).forEach(([k, d]) => { const g = d.plus ? 'Nouveaux' : d.group || 'Autres'; (groups[g] = groups[g] || []).push([k, d]); });
            const order = ['Nouveaux', ...Object.keys(groups).filter(g => g !== 'Nouveaux')];
            const list = order.filter(g => groups[g]).map(g => `<h4>${esc(i18n(g === 'Nouveaux' ? '✨ Nouveaux' : g))}</h4>${groups[g].map(([k, d]) => `<button type="button" class="button small secondary" data-fxp-type="${esc(k)}">${d.icon} ${esc(i18n(d.label))}</button>`).join('')}`).join('');
            const dlg = ext.openDialog({eyebrow: i18n('SON'), title: o.title || i18n('🧰 Autres effets'), wide: true, submitLabel: o.okLabel || i18n('Appliquer'),
                body: `<div class="h-fxp"><nav class="h-fxp-list" aria-label="${esc(i18n('Les effets'))}">${o.fx ? '' : list}</nav><div class="h-fxp-ctl" data-fxp-ctl></div></div>
                    <div class="h-fxp-foot">${o.buf ? `<button type="button" class="button small secondary" data-fxp-play>${esc(i18n('▶ Écouter l’aperçu'))}</button><button type="button" class="button small secondary" data-fxp-orig>${esc(i18n('👂 L’original'))}</button>` : ''}
                    <span class="spacer"></span>${o.noLinks ? '' : `<button type="button" class="link-button" data-fxp-batch>${esc(i18n('🧰 Traiter plusieurs sons…'))}</button><button type="button" class="link-button" data-fxp-bwf>${esc(i18n('🏷 Fiche d’archive des WAV…'))}</button>`}</div>
                    <p class="muted" data-fxp-msg>${o.sel && o.sel.b > o.sel.a ? esc(i18n('S’applique à la sélection.')) : esc(i18n('S’applique à tout le son.'))}</p>`,
                onOpen: d => {
                    const ctl = d.querySelector('[data-fxp-ctl]');
                    const paint = () => { const df = E.FX[fx.type]; ctl.innerHTML = `<b>${df.icon} ${esc(i18n(df.label))}</b>${controlsHtml(fx)}`; bindControls(ctl, fx, () => {}); d.querySelectorAll('[data-fxp-type]').forEach(b => b.classList.toggle('is-active', b.dataset.fxpType === fx.type)); };
                    paint();
                    d.addEventListener('click', async e => {
                        const t = e.target.closest('[data-fxp-type]'); if (t) { fx = E.newFx(t.dataset.fxpType); paint(); return; }
                        if (e.target.closest('[data-fxp-batch]')) { d.close(); return batchDialog(); }
                        if (e.target.closest('[data-fxp-bwf]')) return bwfDialog();
                        const pl = e.target.closest('[data-fxp-play], [data-fxp-orig]'); if (!pl || !o.buf) return;
                        if (playing) { stopPreview(); return; }
                        const part = excerpt(o.buf, o.sel); const msg = d.querySelector('[data-fxp-msg]');
                        try { msg.textContent = i18n('Calcul…'); const out = pl.dataset.fxpPlay !== undefined ? await E.applyFx(part, {...fx, range: null}, {source: part}) : part; msg.textContent = pl.dataset.fxpPlay !== undefined ? i18n('▶ Avec l’effet (clic : arrêter)') : i18n('👂 Sans l’effet (clic : arrêter)'); await playBuf(out); }
                        catch (err) { msg.textContent = ''; toast(err.message || String(err), 'error'); }
                    });
                    d.addEventListener('close', () => { stopPreview(); if (!done) resolve(null); });
                },
                onSubmit: () => { done = true; stopPreview(); resolve(fx); }});
            void dlg;
        });
    }

    /* ═════════ 🧰 Beaucoup de sons d'un coup ═════════ */
    const RECIPES = [
        {key: 'cassette', name: '📼 Cassette : souffle, clics, volume égal', rack: [['denoise', {reduction: 70}], ['declick', {amount: 50}], ['loudness', {target: -16, leveler: 60}]]},
        {key: 'disque78', name: '💿 78 tours : courbe, clics, souffle', rack: [['riaa', {curve: 'col78'}], ['declick', {amount: 70}], ['denoise', {reduction: 60}], ['normalize', {peak: -1}]]},
        {key: 'entretien', name: '🗣️ Entretiens : voix plus claire, porte, volume égal', rack: [['voice', {force: 2}], ['gate', {thr: -50, ratio: 4, floor: -20}], ['loudness', {target: -16, leveler: 70}]]},
        {key: 'sature', name: '💥 Sons saturés : réparer puis normaliser', rack: [['declip', {}], ['normalize', {peak: -1}]]},
    ];
    const myRecipes = () => (Array.isArray(ls(LOT_KEY, [])) ? ls(LOT_KEY, []) : []).filter(r => r && typeof r.name === 'string' && Array.isArray(r.rack)).slice(0, 60);
    const recipeRack = r => E.cleanRack(r.rack.map(x => (Array.isArray(x) ? E.newFx(x[0], x[1] || {}) : x)).filter(x => x && E.FX[x.type]));
    const AUDIO_OK = /\.(wav|mp3|flac|ogg|oga|m4a|webm)$/i;
    /** le travail sans écran (aussi pour les essais) : media [{id, filename, title}], rack, {fmt: 'same'|'wav'|'flac'|'mp3', note, onStep} → {done: [{media, version_id, prev_id}], errors} */
    async function runBatch(media, rack, {fmt = 'same', note = '', onStep = null, kbps = 192} = {}) {
        const av = ext._av; if (!av?.uploadResult) throw new Error(i18n('Le son n’est pas encore prêt. Réessaie dans un instant.'));
        const clean = E.cleanRack(rack); if (!clean.length) throw new Error(i18n('La recette est vide : ajoute au moins un effet.'));
        const done = [], errors = [];
        for (const [i, m] of media.entries()) {
            onStep?.(i / media.length, m);
            try {
                if (!m.filename || !AUDIO_OK.test(m.filename)) throw new Error(i18n('pas un son lisible'));
                const b = await E.load(`media/${encodeURIComponent(m.filename)}`), out = await E.renderRack(b, clean, {source: b});
                const srcExt = (m.filename.match(/\.([a-z0-9]+)$/i) || [, 'wav'])[1].toLowerCase();
                const f = fmt === 'same' ? (['wav', 'flac', 'mp3'].includes(srcExt) ? srcExt : 'flac') : fmt;
                const blob = await E.encode(f, out, {kbps, tags: {title: m.title || m.filename, artist: '', comment: note}});
                let before = []; try { before = (await A().api('media_versions', {id: m.id})).versions || []; } catch (_) {}
                const r = await av.uploadResult(m, blob, f, {mode: 'version', show: true, duration: out.duration, note: (note || i18n('Traitement en lot')).slice(0, 120)});
                const vs = r?.versions || (await A().api('media_versions', {id: m.id})).versions || [];
                const fresh = vs.filter(v => v.id && !before.some(x => x.id === v.id)).sort((x, y) => y.id - x.id)[0];
                const prev = before.find(v => v.shown) || vs.find(v => v.is_original) || null;
                done.push({media: m, version_id: fresh?.id || 0, prev_id: prev?.id || 0, filename: r?.filename || ''});
            } catch (e) { errors.push({media: m, error: e.message || String(e)}); }
        }
        onStep?.(1, null);
        return {done, errors};
    }
    /** ↶ Annuler un lot : chaque son remontre sa version d'avant, la version du lot est supprimée */
    async function undoBatch(res) {
        const post = (a, body) => A().api(a, {}, {method: 'POST', body});
        for (const d of res.done) { try { if (d.prev_id) await post('retouch_show_version', {media_id: d.media.id, version_id: d.prev_id}); if (d.version_id) await post('retouch_delete_version', {media_id: d.media.id, version_id: d.version_id}); } catch (_) { /* déjà parti */ } }
    }
    function batchDialog(o = {}) {
        if (!ext.openDialog) return toast(i18n('La fenêtre n’est pas encore prête. Réessaie dans un instant.'), 'error');
        let media = Array.isArray(o.media) ? o.media.slice() : [], rack = E.cleanRack(o.rack || recipeRack(RECIPES[0])), previewBuf = null, busy = false;
        const recipeOpts = () => `<option value="">${esc(i18n('— Partir d’une recette —'))}</option><optgroup label="${esc(i18n('Toutes prêtes'))}">${RECIPES.map(r => `<option value="b:${r.key}">${esc(i18n(r.name))}</option>`).join('')}</optgroup>${myRecipes().length ? `<optgroup label="${esc(i18n('Mes recettes'))}">${myRecipes().map((r, i) => `<option value="m:${i}" data-i18n-off>${esc(r.name)}</option>`).join('')}</optgroup>` : ''}`;
        const dlg = ext.openDialog({eyebrow: i18n('SON'), title: i18n('🧰 Traiter plusieurs sons d’un coup'), wide: true, submitLabel: i18n('Lancer le traitement'),
            body: `<div class="h-fxl-sec"><b>${esc(i18n('1. Les sons'))}</b><ul class="h-fxl-items" data-fxl-media></ul><div class="h-fxl-row"><button type="button" class="button small secondary" data-fxl-add>${esc(i18n('＋ Choisir des sons…'))}</button></div></div>
                <div class="h-fxl-sec"><b>${esc(i18n('2. La recette (les effets, dans l’ordre)'))}</b><ol class="h-fxl-items" data-fxl-rack></ol>
                    <div class="h-fxl-row"><button type="button" class="button small secondary" data-fxl-fx>${esc(i18n('＋ Ajouter un effet…'))}</button><select data-fxl-recipe aria-label="${esc(i18n('Recette'))}">${recipeOpts()}</select>
                    <button type="button" class="button small secondary" data-fxl-keep>${esc(i18n('💾 Garder cette recette…'))}</button><button type="button" class="button small secondary" data-fxl-forget>${esc(i18n('🗑 Oublier la recette choisie'))}</button></div></div>
                <div class="h-fxl-sec"><b>${esc(i18n('3. Le résultat'))}</b><div class="form-grid"><label>${esc(i18n('Format'))}<select data-fxl-fmt><option value="same">${esc(i18n('Comme l’original (sinon FLAC)'))}</option><option value="flac">FLAC</option><option value="wav">WAV</option><option value="mp3">MP3</option></select></label>
                    <label>${esc(i18n('Note de version'))}<input data-fxl-note maxlength="120" value="${esc(i18n('Traitement en lot'))}"></label></div>
                    <p class="muted">${esc(i18n('Chaque son garde son original : le résultat devient une nouvelle version, montrée partout. « ↶ Annuler » remet tout comme avant.'))}</p>
                    <div class="h-fxl-row"><button type="button" class="button small secondary" data-fxl-prev="after">${esc(i18n('▶ Aperçu (10 s du premier son)'))}</button><button type="button" class="button small secondary" data-fxl-prev="before">${esc(i18n('👂 Avant'))}</button></div>
                    <div class="h-fxl-prog" data-fxl-prog hidden><i></i></div><p class="muted" data-fxl-msg></p></div>`,
            onOpen: d => {
                const $ = s => d.querySelector(s), msg = $('[data-fxl-msg]');
                const paintMedia = () => { $('[data-fxl-media]').innerHTML = media.length ? media.map((m, i) => `<li><span data-i18n-off>🎧 ${esc(m.title || m.filename)}</span><button type="button" class="icon-button small" data-fxl-rm="${i}" aria-label="${esc(i18n('Retirer'))}" title="${esc(i18n('Retirer'))}">×</button></li>`).join('') : `<li class="is-empty">${window.LCNDA_APP.empty(i18n('Aucun son choisi.'))}</li>`;
                    const go = d.querySelector('[type=submit]'); if (go) go.textContent = media.length ? i18n('Traiter {what}', {what: plural(media.length, 'son', 'sons')}) : i18n('Lancer le traitement'); previewBuf = null; };
                const paintRack = () => { $('[data-fxl-rack]').innerHTML = rack.length ? rack.map((x, i) => `<li><span>${E.FX[x.type].icon} ${esc(i18n(E.FX[x.type].label))}</span><button type="button" class="icon-button small" data-fxl-up="${i}" title="${esc(i18n('Monter'))}" aria-label="${esc(i18n('Monter'))}"${i ? '' : ' disabled'}>↑</button><button type="button" class="icon-button small" data-fxl-edit="${i}" title="${esc(i18n('Régler'))}" aria-label="${esc(i18n('Régler'))}">⚙</button><button type="button" class="icon-button small" data-fxl-del="${i}" title="${esc(i18n('Retirer'))}" aria-label="${esc(i18n('Retirer'))}">×</button></li>`).join('') : `<li class="is-empty">${window.LCNDA_APP.empty(i18n('Aucun effet : ajoute-en un.'))}</li>`; };
                paintMedia(); paintRack();
                const firstBuf = async () => { if (previewBuf) return previewBuf; const m = media.find(x => AUDIO_OK.test(x.filename || '')); if (!m) throw new Error(i18n('Choisis d’abord des sons.')); previewBuf = await E.load(`media/${encodeURIComponent(m.filename)}`); return previewBuf; };
                d.addEventListener('change', e => {
                    const s = e.target.closest('[data-fxl-recipe]'); if (!s || !s.value) return;
                    const [kind, id] = s.value.split(':'), r = kind === 'b' ? RECIPES.find(x => x.key === id) : myRecipes()[Number(id)];
                    if (r) { rack = recipeRack(r); paintRack(); }
                });
                d.addEventListener('click', async e => {
                    const b = e.target.closest('button'); if (!b || busy) return;
                    if (b.matches('[data-fxl-add]')) { const P2 = window.LCNDA_PICKER; if (!P2?.openMediaPicker) return toast(i18n('La fenêtre des médias n’est pas encore prête. Réessaie dans un instant.'), 'error');
                        const r = await P2.openMediaPicker({types: ['audio'], multiple: true, eyebrow: i18n('SON'), title: i18n('Les sons à traiter')}); if (!r) return;
                        (Array.isArray(r) ? r : [r]).forEach(it => { if (it && it.id && !media.some(m => m.id === it.id)) media.push({id: it.id, filename: it.filename, title: it.title || it.filename}); }); paintMedia(); }
                    else if (b.dataset.fxlRm != null) { media.splice(Number(b.dataset.fxlRm), 1); paintMedia(); }
                    else if (b.matches('[data-fxl-fx]')) { let buf = null; try { buf = await firstBuf(); } catch (_) {} const fx = await pick({buf, noLinks: true, okLabel: i18n('Ajouter à la recette')}); if (fx) { rack.push(fx); paintRack(); } }
                    else if (b.dataset.fxlEdit != null) { const i = Number(b.dataset.fxlEdit); let buf = null; try { buf = await firstBuf(); } catch (_) {} const fx = await pick({buf, fx: rack[i], noLinks: true, okLabel: i18n('Enregistrer ces réglages')}); if (fx) { rack[i] = fx; paintRack(); } }
                    else if (b.dataset.fxlDel != null) { rack.splice(Number(b.dataset.fxlDel), 1); paintRack(); }
                    else if (b.dataset.fxlUp != null) { const i = Number(b.dataset.fxlUp); if (i > 0) { [rack[i - 1], rack[i]] = [rack[i], rack[i - 1]]; paintRack(); } }
                    else if (b.matches('[data-fxl-keep]')) { if (!rack.length) return toast(i18n('La recette est vide : ajoute au moins un effet.'), 'error'); const name = await A().askText?.({title: i18n('💾 Garder cette recette'), message: i18n('Son nom (ex. « Cassettes de mamie »)'), value: '', okLabel: i18n('Enregistrer')}); if (!name?.trim()) return;
                        const all = myRecipes().filter(r => r.name !== name.trim()); all.unshift({name: name.trim().slice(0, 80), rack: E.cleanRack(rack)}); lsSet(LOT_KEY, all.slice(0, 60)); $('[data-fxl-recipe]').innerHTML = recipeOpts(); toast(i18n('Recette gardée : « {name} ».', {name: name.trim()}), 'success'); }
                    else if (b.matches('[data-fxl-forget]')) { const v = $('[data-fxl-recipe]').value; if (!/^m:/.test(v)) return toast(i18n('Choisis d’abord une de tes recettes dans la liste.')); const all = myRecipes(), i = Number(v.slice(2)), gone = all.splice(i, 1)[0]; lsSet(LOT_KEY, all); $('[data-fxl-recipe]').innerHTML = recipeOpts();
                        A().undoToast?.(i18n('Recette oubliée : « {name} ».', {name: gone?.name || ''}), {undo: () => { const a = myRecipes(); a.splice(i, 0, gone); lsSet(LOT_KEY, a); $('[data-fxl-recipe]').innerHTML = recipeOpts(); }}); }
                    else if (b.dataset.fxlPrev) { if (playing) { stopPreview(); msg.textContent = ''; return; } try { msg.textContent = i18n('Calcul…'); const part = excerpt(await firstBuf(), null); const out = b.dataset.fxlPrev === 'after' ? await E.renderRack(part, rack, {source: part}) : part; msg.textContent = b.dataset.fxlPrev === 'after' ? i18n('▶ Avec la recette (clic : arrêter)') : i18n('👂 Sans la recette (clic : arrêter)'); await playBuf(out); } catch (err) { msg.textContent = ''; toast(err.message, 'error'); } }
                });
                d.addEventListener('close', stopPreview);
            },
            onSubmit: async form => {
                if (busy) return false; if (!media.length) { toast(i18n('Choisis d’abord des sons.'), 'error'); return false; }
                if (!rack.length) { toast(i18n('La recette est vide : ajoute au moins un effet.'), 'error'); return false; }
                busy = true; stopPreview(); const prog = form.querySelector('[data-fxl-prog]'), bar = prog.querySelector('i'), msg = form.querySelector('[data-fxl-msg]'); prog.hidden = false;
                try {
                    const res = await runBatch(media, rack, {fmt: form.querySelector('[data-fxl-fmt]').value, note: form.querySelector('[data-fxl-note]').value.trim(), onStep: (x, m) => { bar.style.width = `${Math.round(x * 100)}%`; msg.textContent = m ? i18n('Traitement de « {name} »…', {name: m.title || m.filename}) : ''; }});
                    lastBatch = res;
                    if (res.errors.length) toast(i18n('{what} : {list}', {what: plural(res.errors.length, 'son non traité', 'sons non traités'), list: res.errors.map(x => `${x.media.title || x.media.filename} (${x.error})`).join(' ; ')}), 'error');
                    if (res.done.length) A().undoToast?.(i18n('{what} : nouvelle version montrée partout.', {what: plural(res.done.length, 'son traité', 'sons traités')}), {undo: () => undoBatch(res), undoneText: i18n('Les sons sont revenus comme avant.')});
                    o.onDone?.(res);
                } finally { busy = false; }
            }});
        return dlg;
    }
    let lastBatch = null;

    /* ═════════ 🏷 Fiche d'archive BWF (bext + iXML) des WAV exportés ═════════ */
    const BWF_DEF = {on: true, originator: 'LCNDA', ref: 'LCNDA', desc: '{titre}', history: '', project: '', ixml: true};
    const bwfSettings = () => { const s = ls(BWF_KEY, {}); return {...BWF_DEF, ...(s && typeof s === 'object' && !Array.isArray(s) ? s : {})}; };
    const ascii = (s, n) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").replace(/[«»“”]/g, '"').replace(/[^\x20-\x7e]/g, '?').slice(0, n);
    const xmlEsc = s => String(s ?? '').replace(/[<>&"']/g, c => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    let bwfMeta = null; // les étiquettes de l'export en cours (titre, personnes…)
    function bwfChunks(b, tags = null, extra = {}) {
        const st = bwfSettings(), now = new Date(), p2 = n => String(n).padStart(2, '0');
        const title = tags?.title || extra.title || '', people = tags?.artist || '';
        const desc = String(st.desc || '{titre}').replace(/\{titre\}/g, () => title || i18n('Son')).replace(/\{personnes\}/g, () => people).replace(/\{date\}/g, `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`);
        const refId = `${ascii(st.ref || 'LCNDA', 12)}-${now.getFullYear()}${p2(now.getMonth() + 1)}${p2(now.getDate())}${p2(now.getHours())}${p2(now.getMinutes())}${p2(now.getSeconds())}`;
        const hist = `A=PCM,F=${b.sampleRate},W=16,M=${b.numberOfChannels === 1 ? 'mono' : 'stereo'},T=LCNDA${st.history ? ';' + ascii(st.history, 200) : ''}\r\n`;
        const fixed = 602, bext = new Uint8Array(fixed + hist.length + (hist.length % 2)), dv = new DataView(bext.buffer);
        const put = (off, s, n) => { const a = ascii(s, n); for (let i = 0; i < a.length; i++) bext[off + i] = a.charCodeAt(i); };
        put(0, desc, 256); put(256, st.originator || 'LCNDA', 32); put(288, refId, 32);
        put(320, `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`, 10); put(330, `${p2(now.getHours())}:${p2(now.getMinutes())}:${p2(now.getSeconds())}`, 8);
        dv.setUint32(338, 0, true); dv.setUint32(342, 0, true); dv.setUint16(346, 2, true);
        const lv = Number.isFinite(extra.lufs) ? Math.round(extra.lufs * 100) : 0x7fff, pk = Number.isFinite(extra.peak) ? Math.round(extra.peak * 100) : 0x7fff;
        dv.setInt16(412, clamp(lv, -32768, 32767), true); dv.setInt16(414, 0x7fff, true); dv.setInt16(416, clamp(pk, -32768, 32767), true); dv.setInt16(418, 0x7fff, true); dv.setInt16(420, 0x7fff, true);
        put(602, hist, hist.length);
        const out = [['bext', bext]];
        if (st.ixml) {
            const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<BWFXML><IXML_VERSION>1.61</IXML_VERSION><PROJECT>${xmlEsc(st.project || 'LCNDA')}</PROJECT><NOTE>${xmlEsc(title)}</NOTE>${people ? `<USER>${xmlEsc(i18n('Personnes : {list}', {list: people}))}</USER>` : ''}${tags?.comment ? `<TAKE_NOTE>${xmlEsc(tags.comment)}</TAKE_NOTE>` : ''}<FILE_UID>${xmlEsc(refId)}</FILE_UID><BEXT><BWF_DESCRIPTION>${xmlEsc(desc)}</BWF_DESCRIPTION><BWF_ORIGINATOR>${xmlEsc(st.originator || 'LCNDA')}</BWF_ORIGINATOR><BWF_ORIGINATOR_REFERENCE>${xmlEsc(refId)}</BWF_ORIGINATOR_REFERENCE></BEXT>${(tags?.chapters || []).length ? `<CUE_LIST>${tags.chapters.slice(0, 200).map(c => `<CUE><NAME>${xmlEsc(c.title)}</NAME><START>${Math.round(c.start * b.sampleRate)}</START></CUE>`).join('')}</CUE_LIST>` : ''}</BWFXML>`;
            const u8 = new TextEncoder().encode(xml); out.push(['iXML', u8]);
        }
        return out;
    }
    /** WAV 16 bits avec ses blocs d'archive (avant « data ») */
    function encodeWavBwf(b, tags = null, extra = {}) {
        const ch = b.numberOfChannels, len = b.length, chunks = bwfChunks(b, tags, extra);
        const extraLen = chunks.reduce((s, [, u]) => s + 8 + u.length + (u.length % 2), 0), dataLen = len * ch * 2, head = 12 + 24 + extraLen + 8, out = new DataView(new ArrayBuffer(head + dataLen));
        const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
        w(0, 'RIFF'); out.setUint32(4, head - 8 + dataLen, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
        out.setUint32(24, b.sampleRate, true); out.setUint32(28, b.sampleRate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
        let o = 36; for (const [id, u] of chunks) { w(o, id); out.setUint32(o + 4, u.length, true); new Uint8Array(out.buffer, o + 8, u.length).set(u); o += 8 + u.length + (u.length % 2); }
        w(o, 'data'); out.setUint32(o + 4, dataLen, true); o += 8;
        const cs = chans(b); for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { let v = cs[c][i]; v = v > 1 ? 1 : v < -1 ? -1 : v; out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
        return new Blob([out.buffer], {type: 'audio/wav'});
    }
    /** lire les blocs d'un WAV (essais, et pour montrer la fiche) → {bext: {description, originator, reference, date, time, version, loudness, history}, ixml} */
    function readBwf(ab) {
        const dv = new DataView(ab), u8 = new Uint8Array(ab), str = (o, n) => { let t = ''; const e = Math.min(u8.length, o + Math.max(0, Math.min(n, 65536))); for (let i = o; i < e; i++) t += String.fromCharCode(u8[i]); return t.replace(/\0+$/, '').replace(/\0.*$/s, ''); }; // borné : un WAV abîmé (taille de bloc folle) ne fait pas tomber la lecture
        if (str(0, 4) !== 'RIFF' || str(8, 4) !== 'WAVE') return null;
        const out = {chunks: []}; let o = 12;
        while (o + 8 <= ab.byteLength) {
            const id = str(o, 4), n = dv.getUint32(o + 4, true); out.chunks.push(id);
            if (id === 'bext' && n >= 602 && o + 8 + 602 <= ab.byteLength) out.bext = {description: str(o + 8, 256), originator: str(o + 264, 32), reference: str(o + 296, 32), date: str(o + 328, 10), time: str(o + 338, 8), version: dv.getUint16(o + 354, true), loudness: dv.getInt16(o + 420, true) / 100, peak: dv.getInt16(o + 424, true) / 100, history: str(o + 610, n - 602)};
            if (id === 'iXML') out.ixml = new TextDecoder().decode(u8.subarray(o + 8, o + 8 + Math.min(n, 1 << 20)));
            if (id === 'data') { out.dataBytes = n; break; }
            o += 8 + n + (n % 2);
        }
        return out;
    }
    // l'export : E.encode('wav') et E.encodeWav écrivent la fiche quand le réglage est allumé
    const origEncode = E.encode, origWav = E.encodeWav;
    E.encode = async (fmt, b, o = {}) => {
        if (fmt !== 'wav' || !bwfSettings().on) return origEncode(fmt, b, o);
        if ((o.rate && o.rate !== b.sampleRate) || (o.channels && o.channels !== b.numberOfChannels)) b = await E.resampleBuffer(b, o.rate || b.sampleRate, o.channels || b.numberOfChannels);
        let lv = NaN, pk = NaN; try { lv = await E.lufs(b); pk = linToDb(E.peakOf(b)); } catch (_) {}
        return encodeWavBwf(b, o.tags || bwfMeta, {lufs: lv, peak: pk});
    };
    E.encodeWav = b => (bwfSettings().on ? encodeWavBwf(b, bwfMeta) : origWav(b));
    if (ext.audioEncoders) ext.audioEncoders.wav = b => E.encodeWav(b);
    function bwfDialog() {
        if (!ext.openDialog) return;
        const s = bwfSettings();
        return ext.openDialog({eyebrow: i18n('SON'), title: i18n('🏷 Fiche d’archive des WAV (BWF)'), submitLabel: i18n('Enregistrer'),
            body: `<p class="muted">${esc(i18n('Les WAV exportés portent une fiche lue par les logiciels d’archives (norme BWF de l’UER : blocs « bext » et « iXML ») : description, auteur, référence, date, sonie, historique.'))}</p>
                <label class="ui-toggle"><input type="checkbox" name="on"${s.on ? ' checked' : ''}><i></i>${esc(i18n('Écrire la fiche dans chaque WAV exporté'))}</label>
                <div class="form-grid"><label>${esc(i18n('Description'))}<input name="desc" maxlength="256" value="${esc(s.desc)}"><small class="muted">${esc(i18n('{titre}, {personnes} et {date} sont remplacés.'))}</small></label>
                <label>${esc(i18n('Auteur (organisme ou personne)'))}<input name="originator" maxlength="32" value="${esc(s.originator)}"></label>
                <label>${esc(i18n('Début de la référence'))}<input name="ref" maxlength="12" value="${esc(s.ref)}"></label>
                <label>${esc(i18n('Projet (iXML)'))}<input name="project" maxlength="120" value="${esc(s.project)}"></label>
                <label>${esc(i18n('Historique en plus (matériel de numérisation…)'))}<input name="history" maxlength="200" value="${esc(s.history)}" placeholder="${esc(i18n('ex. Platine cassette, carte son USB'))}"></label></div>
                <label class="ui-toggle"><input type="checkbox" name="ixml"${s.ixml ? ' checked' : ''}><i></i>${esc(i18n('Ajouter le bloc iXML (projet, personnes, repères)'))}</label>
                <p class="muted">${esc(i18n('Les lettres accentuées deviennent simples dans « bext » (la norme ne connaît que l’ASCII) ; iXML les garde.'))}</p>`,
            onSubmit: form => { const g = n => form.querySelector(`[name="${n}"]`); lsSet(BWF_KEY, {on: g('on').checked, ixml: g('ixml').checked, desc: g('desc').value.slice(0, 256), originator: g('originator').value.slice(0, 32), ref: g('ref').value.slice(0, 12), project: g('project').value.slice(0, 120), history: g('history').value.slice(0, 200)}); toast(i18n('Fiche d’archive enregistrée.'), 'success'); }});
    }

    ext.audioFxPlus = {pick, panel, controlsHtml, bindControls, batchDialog, runBatch, undoBatch, lastBatch: () => lastBatch, bwfDialog, bwfSettings, encodeWavBwf, readBwf, setMeta: m => { bwfMeta = m || null; }, RECIPES, NEW: Object.keys(NEW)};
})();
