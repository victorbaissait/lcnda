/* LCNDA — ✂️ Montage vidéo, outils v3a (branchés par ext.montageV3a dans heritage-studio-av.js ; calculs : app-outils-v3a-engine.js) :
 *   7  ⏸ Arrêt sur image : l'image de la tête de lecture tenue quelques secondes (le morceau est coupé en deux autour) ;
 *   8  ◀ Lecture à l'envers (images préparées d'avance, mémoire bornée) et 📈 rampes de vitesse (de a × à b × le long du morceau) ;
 *   9  🎨 LUT .cube : fichier lu sans rien exécuter, 6 Mo au plus, gardé réduit (33³) dans le projet, appliqué à un morceau ou à tous ;
 *   10 ⬭ Masques : ellipse ou rectangle, bord adouci ; flouter, pixelliser, ne garder que l'intérieur, ou le cacher ; peut suivre un point ;
 *   11 📜 Générique défilant : « Rôle — Nom » sur deux colonnes, titres, vitesse ; personnes prises dans les fiches ;
 *   12 🌄 Photo animée en relief (2,5D) : une photo de l'app, profondeur faite ici, parallaxe (moteur commun app-relief-engine.js) ;
 *   13 🎚 Harmoniser les couleurs entre plans : chaque plan prend les couleurs d'un plan de référence (moyenne, contraste, par couleur) ;
 *   14 🪶 Aperçus légers : les vidéos lourdes (plus de 720p) en petite taille pendant le montage, l'original à l'export (serveur : lib/outils_v3a.php).
 * Réglages perso : localStorage « genealogie-montage-v3a » (dans « 💾 Réglages enregistrés »). Rien n'est envoyé sur Internet.
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s));
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI;
    const E = () => ext.v3aEngine, RL = () => ext.relief25d;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');

    /* ═════════ réglages perso ═════════ */
    const KEY = 'genealogie-montage-v3a';
    const DEF = {freezeDur: 2, rampA: 0.25, rampB: 1, creditsSpeed: 1.2, creditsSize: 4.5, creditsColor: '#ffffff', creditsBg: '#000000', reliefMove: 'right', reliefAmt: 0.5, reliefZoom: 0.12, reliefDur: 6, matchStrength: 0.8, proxyOn: true, maskMode: 'blur'};
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { v = {}; }
        const n = (x, a, b, d) => (Number.isFinite(Number(x)) ? clamp(Number(x), a, b) : d), hex = (x, d) => (/^#[0-9a-f]{6}$/i.test(x || '') ? x : d);
        return {freezeDur: n(v.freezeDur, 0.2, 30, DEF.freezeDur), rampA: n(v.rampA, 0.1, 10, DEF.rampA), rampB: n(v.rampB, 0.1, 10, DEF.rampB), creditsSpeed: n(v.creditsSpeed, 0.3, 4, DEF.creditsSpeed), creditsSize: n(v.creditsSize, 2, 12, DEF.creditsSize),
            creditsColor: hex(v.creditsColor, DEF.creditsColor), creditsBg: hex(v.creditsBg, DEF.creditsBg), reliefMove: RL()?.MOVES?.some(m => m[0] === v.reliefMove) ? v.reliefMove : DEF.reliefMove, reliefAmt: n(v.reliefAmt, 0.05, 1, DEF.reliefAmt),
            reliefZoom: n(v.reliefZoom, 0, 0.5, DEF.reliefZoom), reliefDur: n(v.reliefDur, 2, 30, DEF.reliefDur), matchStrength: n(v.matchStrength, 0, 1, DEF.matchStrength), proxyOn: v.proxyOn !== false, maskMode: E()?.MASK_MODES?.some(m => m[0] === v.maskMode) ? v.maskMode : DEF.maskMode};
    }
    function savePrefs(patch) { const v = {...prefs(), ...patch}; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} return v; }

    /* ═════════ CSS (bords noirs nets, coins carrés, ombre bleue décalée ; thème sombre par les variables) ═════════ */
    function ensureCss() {
        if (document.getElementById('v3m-css')) return;
        const st = document.createElement('style'); st.id = 'v3m-css'; st.textContent = `
.v3m-dlg{width:min(780px,calc(100vw - 16px));max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);padding:0;border:2px solid var(--ink,#111);border-radius:0;box-shadow:5px 5px 0 var(--blue,#055dff);background:var(--white,#fff);color:var(--ink,#111);box-sizing:border-box;overflow:auto}
.v3m-dlg::backdrop{background:rgba(0,0,0,.45)}
.v3m-in{display:flex;flex-direction:column;gap:10px;padding:12px;min-width:0}
.v3m-head{display:flex;align-items:center;gap:8px;justify-content:space-between}.v3m-head h3{margin:0;font-size:17px}
.v3m-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;min-width:0}
.v3m-f{display:flex;flex-direction:column;gap:4px;font-size:13px;min-width:0}.v3m-f>span{font-weight:600}.v3m-f input,.v3m-f select,.v3m-f textarea{min-width:0;max-width:100%;box-sizing:border-box}
.v3m-f output{font-variant-numeric:tabular-nums;opacity:.8}
.v3m-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.v3m-actions{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;border-top:1px solid var(--line-color,#ccc);padding-top:10px}
.v3m-stage{position:relative;border:2px solid var(--ink,#111);background:#111;display:grid;place-items:center;min-height:120px;max-width:100%;overflow:hidden}
.v3m-stage canvas{display:block;max-width:100%;height:auto;cursor:crosshair}
.v3m-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.v3m-list li{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;border:1px solid var(--ink,#111);padding:6px 8px;font-size:13px;min-width:0}
.v3m-list li b{overflow-wrap:anywhere}
.v3m-note{font-size:12px;opacity:.8;margin:0}
.v3m-sec .v3m-f{margin-top:6px}
.v3m-tag{display:inline-block;border:1px solid var(--ink,#111);padding:0 5px;font-size:11px}
.v3m-sec .v3m-row{margin-top:6px}
.v3m-dlg textarea{width:100%;font-family:inherit}
@media (max-width:520px){.v3m-grid{grid-template-columns:1fr}.v3m-actions{justify-content:stretch}.v3m-actions .button{flex:1 1 auto}}`;
        document.head.appendChild(st);
    }
    /** une petite fenêtre (par-dessus le montage) : {d, body, close} ; les couleurs : UI.colorField monté dans [data-v3m-color] */
    function dialog(title, bodyHtml, {cls = ''} = {}) {
        ensureCss();
        const d = document.createElement('dialog'); d.className = `modal v3m-dlg ${cls}`; d.dataset.ownClose = '1';
        d.innerHTML = `<div class="v3m-in"><div class="v3m-head"><h3>${esc(title)}</h3><button type="button" class="icon-button" data-v3m-x aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>${bodyHtml}</div>`;
        document.body.appendChild(d); mountColors(d);
        const close = () => { try { d.close(); } catch (_) {} };
        d.addEventListener('close', () => d.remove()); d.querySelector('[data-v3m-x]').addEventListener('click', close);
        d.showModal(); return {d, close, $: s => d.querySelector(s)};
    }
    /** la pastille de couleur commune (UI.colorField) posée à la place de chaque [data-v3m-color] ; l'input reçoit data-v3m-k */
    function mountColors(box) {
        box.querySelectorAll('[data-v3m-color]').forEach(sl => {
            const f = UI()?.colorField?.({name: sl.dataset.v3mColor, value: sl.dataset.v3mValue || '#ffffff', compact: true});
            if (!f) { sl.innerHTML = `<input type="color" name="${esc(sl.dataset.v3mColor)}" value="${esc(sl.dataset.v3mValue || '#ffffff')}">`; const i = sl.firstChild; if (sl.dataset.v3mK) i.dataset.v3mK = sl.dataset.v3mK; return; }
            if (sl.dataset.v3mK) f.input.dataset.v3mK = sl.dataset.v3mK; sl.replaceChildren(f);
        });
    }
    const colorSlot = (name, value, k = '') => `<span data-v3m-color="${esc(name)}" data-v3m-value="${esc(value)}" ${k ? `data-v3m-k="${esc(k)}"` : ''}></span>`;
    const opts = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}" ${String(v) === String(k) ? 'selected' : ''}>${esc(T(l))}</option>`).join('');
    const rangeF = (k, label, min, max, step, v, unit = '') => `<label class="v3m-f"><span>${esc(T(label))}</span><input type="range" data-v3m-k="${esc(k)}" min="${min}" max="${max}" step="${step}" value="${esc(v)}"><output>${esc(fmtN(v))}${esc(unit)}</output></label>`;
    const fmtN = v => String(Math.round(Number(v) * 100) / 100).replace('.', ',');

    /* ═════════ le moteur : longueurs, places lues, vitesses ═════════ */
    const isVideoSrc = (P, c) => P?.sources?.[c?.s]?.kind === 'video';
    const api = {
        clen: c => E().clipLen(c),
        local: (c, dt) => E().localAt(c, dt),
        rate: (c, local) => E().rateAt(c, local) || 1,
        avgSpeed: c => { const r = E().rampOf(c); return r ? (r.a + r.b) / 2 : E().spd(c); },
    };
    /* ── 14 aperçus légers ── */
    const proxies = new Map(); // src d'origine → adresse de l'aperçu
    let ffmpegHere = null;
    api.proxySrc = (src, out) => (out === 'preview' && prefs().proxyOn ? proxies.get(src) || '' : '');
    async function loadProxies(P) {
        const srcs = [...new Set((P.sources || []).filter(s => s.kind === 'video' && /^media\//.test(s.src)).map(s => s.src))]; if (!srcs.length || !A().api) return;
        try { const r = await A().api('outils_v3a', {op: 'proxy_list', srcs: JSON.stringify(srcs)}); ffmpegHere = !!r.ffmpeg; Object.entries(r.proxies || {}).forEach(([k, v]) => proxies.set(k, v)); } catch (_) { /* hors ligne, consultation : rien */ }
    }
    /* ── 7 · 8 l'image figée et l'envers : la vidéo est posée au bon endroit, sans jouer ── */
    const REV_FRAMES = 600, REV_PIXELS = 40e6, REV_SIDE = 960, REV_KEEP = 3; // 40 Mpx par morceau (≈ 160 Mo), 3 morceaux gardés au plus
    const revCache = new Map(); // « src|from|to » → {fps, from, frames, ready, building, p}
    const revKey = (P, c) => `${P.sources[c.s]?.src}|${Number(c.from).toFixed(3)}|${Number(c.to).toFixed(3)}`;
    api.hold = (el, c, local) => {
        if (!c.freeze && !c.rev) return false;
        if (!el.paused) el.pause();
        const rc = c.rev ? revCache.get(c._v3k) : null;
        if (!rc?.ready && Math.abs(el.currentTime - local) > 0.05 && !el.seeking) { try { el.currentTime = local; } catch (_) {} }
        return true;
    };
    async function buildRev(P, c, onStep) {
        const so = P.sources[c.s]; if (!so || so.kind !== 'video') return null;
        const k = revKey(P, c); Object.defineProperty(c, '_v3k', {value: k, enumerable: false, writable: true, configurable: true});
        const hit = revCache.get(k); if (hit?.ready) return hit; if (hit?.p) return hit.p;
        const ent = {fps: 0, from: Number(c.from), frames: [], ready: false};
        ent.p = (async () => {
            const len = Math.max(0.05, Number(c.to) - Number(c.from)), fps = clamp(Math.min(25, REV_FRAMES / len), 2, 25), n = Math.max(1, Math.ceil(len * fps));
            const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.crossOrigin = 'anonymous'; v.src = proxies.get(so.src) || so.src;
            await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error(T('Vidéo illisible.'))); setTimeout(() => rej(new Error(T('Vidéo trop longue à charger.'))), 20000); });
            let sc = Math.min(1, REV_SIDE / Math.max(v.videoWidth, v.videoHeight)); const per = REV_PIXELS / n; if (v.videoWidth * v.videoHeight * sc * sc > per) sc = Math.sqrt(per / (v.videoWidth * v.videoHeight));
            const w = Math.max(16, Math.round(v.videoWidth * sc)), h = Math.max(16, Math.round(v.videoHeight * sc)), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
            for (let i = 0; i <= n; i++) {
                const t = Math.min(Number(c.to) - 0.01, Number(c.from) + i / fps);
                await new Promise(res => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = t; setTimeout(done, 3000); });
                g.drawImage(v, 0, 0, w, h); ent.frames.push(root.createImageBitmap ? await createImageBitmap(cv) : (() => { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; c2.getContext('2d').drawImage(cv, 0, 0); return c2; })());
                onStep?.(i / n);
            }
            v.removeAttribute('src'); try { v.load(); } catch (_) {}
            ent.fps = fps; ent.ready = true; delete ent.p;
            while (revCache.size > REV_KEEP) { const [k0, old] = revCache.entries().next().value; if (k0 === k) break; old.frames?.forEach(f => f.close?.()); revCache.delete(k0); }
            return ent;
        })().catch(e => { ent.frames.forEach(f => f.close?.()); ent.frames.length = 0; revCache.delete(k); throw e; });
        revCache.set(k, ent); return ent.p;
    }
    function revFrame(P, c, local) {
        const k = revKey(P, c); if (c._v3k !== k) Object.defineProperty(c, '_v3k', {value: k, enumerable: false, writable: true, configurable: true});
        const rc = revCache.get(k); if (!rc) { buildRev(P, c).catch(() => {}); return null; } if (!rc.ready) return null;
        return rc.frames[clamp(Math.round((local - rc.from) * rc.fps), 0, rc.frames.length - 1)] || null;
    }
    /** avant d'enregistrer : les images de tous les morceaux à l'envers */
    api.ready = async P => { for (const c of [...(P.v1 || []), ...(P.v2 || [])]) if (c.rev && isVideoSrc(P, c)) { try { await buildRev(P, c); } catch (_) {} } };

    /* ── 9 · 13 · 10 · 12 : ce qui passe par une image de travail ── */
    const lutMem = new Map(); // id + longueur → table 64³
    function lutFor(P, ref) {
        const L = (P.luts || []).find(x => x.id === ref?.id); if (!L) return null;
        const k = `${L.id}|${L.b64.length}|${clamp(Number(ref.amt ?? 1), 0, 1)}`; if (lutMem.has(k)) return lutMem.get(k);
        const cl = E().lutClean(L); if (!cl) return null; const t = E().lutTable(cl, clamp(Number(ref.amt ?? 1), 0, 1));
        lutMem.set(k, t); while (lutMem.size > 8) lutMem.delete(lutMem.keys().next().value); return t;
    }
    const curveMem = new WeakMap();
    function curvesFor(c) { const m = E().matchClean(c.match); if (!m) return null; const k = JSON.stringify(m) + (c.matchAmt ?? 1); const hit = curveMem.get(c); if (hit?.k === k) return hit.v; const a = clamp(Number(c.matchAmt ?? 1), 0, 1); const v = E().curvesOf(m.map(([g, o]) => [1 + (g - 1) * a, o * a])); curveMem.set(c, {k, v}); return v; }
    api.wants = (c, P) => !!(c.rev || c.lut?.id || c.match || c.mask?.on || (c.relief?.on && P.sources[c.s]?.kind === 'image'));
    const work = new WeakMap(); // morceau → {preview, record} : les toiles de travail (réutilisées)
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    function workCv(c, out, w, h, n = 0) {
        let m = work.get(c); if (!m) { m = {}; work.set(c, m); } const key = out + n; let cv = m[key];
        if (!cv) { cv = m[key] = mk(w, h); } else if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        return cv;
    }
    api.prep = (el, vw, vh, c, P, local, out) => {
        let src = el, w = vw, h = vh;
        if (c.rev && isVideoSrc(P, c)) { const f = revFrame(P, c, local); if (f) { src = f; w = f.width; h = f.height; } }
        if (c.relief?.on && P.sources[c.s]?.kind === 'image' && RL()?.prepare) {
            const r = RL().clean(c.relief), pr = RL().prepare(el, {key: P.sources[c.s].src, subject: r.sr > 0 ? {x: r.sx, y: r.sy, r: r.sr} : null, maxPixels: out === 'record' ? 900000 : 360000});
            if (pr) { const u = clamp((local - (c.from || 0)) / Math.max(0.1, (c.to || 1) - (c.from || 0)), 0, 1); src = RL().frame(pr, u, r); w = pr.w; h = pr.h; }
        }
        const lut = c.lut?.id ? lutFor(P, c.lut) : null, cur = c.match ? curvesFor(c) : null, msk = c.mask?.on ? E().maskClean(c.mask) : null;
        if (!lut && !cur && !msk) return src === el ? null : {canvas: src, w, h};
        const budget = out === 'record' ? 2.1e6 : 0.5e6, sc = Math.min(1, Math.sqrt(budget / (w * h))), W = Math.max(2, Math.round(w * sc)), H = Math.max(2, Math.round(h * sc));
        const cv = workCv(c, out, W, H), g = cv.getContext('2d', {willReadFrequently: !!(lut || cur)}); g.clearRect(0, 0, W, H); g.drawImage(src, 0, 0, W, H);
        if (lut || cur) { const id = g.getImageData(0, 0, W, H); E().applyColor(id.data, {curves: cur, table: lut}); g.putImageData(id, 0, 0); }
        if (msk) applyMask(c, cv, msk, local, out);
        return {canvas: cv, w: W, h: H};
    };
    function maskShape(g, m, W, H, local) {
        const ct = E().maskCenter(m, local), cx = ct.x / 100 * W, cy = ct.y / 100 * H, rw = m.w / 200 * W, rh = m.h / 200 * H;
        g.beginPath(); if (m.shape === 'rect') g.rect(cx - rw, cy - rh, rw * 2, rh * 2); else g.ellipse(cx, cy, Math.max(1, rw), Math.max(1, rh), 0, 0, Math.PI * 2);
    }
    function applyMask(c, cv, m, local, out) {
        const W = cv.width, H = cv.height, g = cv.getContext('2d'), M = workCv(c, out, W, H, 1), gm = M.getContext('2d'), fe = m.feather / 100 * Math.max(W, H) / 4;
        gm.clearRect(0, 0, W, H); gm.save(); if (fe > 0.4) gm.filter = `blur(${fe.toFixed(1)}px)`; gm.fillStyle = '#fff'; maskShape(gm, m, W, H, local); gm.fill(); gm.restore();
        if (m.mode === 'show' || m.mode === 'hide') { g.save(); g.globalCompositeOperation = m.mode === 'show' ? 'destination-in' : 'destination-out'; g.drawImage(M, 0, 0); g.restore(); return; }
        const X = workCv(c, out, W, H, 2), gx = X.getContext('2d'); gx.clearRect(0, 0, W, H);
        if (m.mode === 'pixel') { const k = Math.max(2, Math.round(m.amt / 1.5)), sw = Math.max(1, Math.round(W / k)), sh = Math.max(1, Math.round(H / k)); gx.imageSmoothingEnabled = false; gx.drawImage(cv, 0, 0, sw, sh); gx.drawImage(X, 0, 0, sw, sh, 0, 0, W, H); gx.imageSmoothingEnabled = true; }
        else { gx.save(); gx.filter = `blur(${(m.amt / 600 * Math.max(W, H)).toFixed(1)}px)`; gx.drawImage(cv, 0, 0); gx.restore(); }
        gx.save(); gx.globalCompositeOperation = 'destination-in'; gx.drawImage(M, 0, 0); gx.restore();
        g.drawImage(X, 0, 0);
    }
    /** les LUT du projet relu : gardées telles quelles (base64), seulement si elles se relisent */
    api.clean = (P, d) => { const L = Array.isArray(d?.luts) ? d.luts : []; P.luts = L.slice(0, E().LUT_MAX_PER_PROJECT).filter(x => E().lutClean(x)).map(x => ({id: String(x.id).replace(/[^\w-]/g, '').slice(0, 20), name: String(x.name || 'LUT').slice(0, 80), n: Math.round(Number(x.n)), b64: String(x.b64)})); };

    /* ── 11 le générique ── */
    const rowsMem = new Map();
    api.drawCredits = (g, W, H, x, local) => {
        let rows = rowsMem.get(x.text); if (!rows) { rows = E().creditsRows(x.text); rowsMem.set(x.text, rows); if (rowsMem.size > 20) rowsMem.delete(rowsMem.keys().next().value); }
        const size = clamp(Number(x.size) || 4.5, 2, 12) / 100 * Math.min(W, H), dur = Math.max(0.5, Number(x.dur) || 10), hgt = E().creditsHeight(rows) * size;
        const y0 = H + size, y1 = -hgt - size, top = y0 + (y1 - y0) * clamp(local / dur, 0, 1);
        g.save();
        if (x.bg) { g.globalAlpha = clamp(Number(x.bgA ?? 1), 0, 1); g.fillStyle = x.bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
        const col = /^#[0-9a-f]{6}$/i.test(x.color || '') ? x.color : '#ffffff', font = x.font || 'Georgia, serif', gap = size * 0.7;
        g.textBaseline = 'middle'; g.fillStyle = col; let y = top;
        rows.forEach(r => {
            if (r.k === 'gap') { y += size * 0.8; return; }
            const hh = r.k === 'head' ? size * 2 : size * 1.45, cy = y + hh / 2; y += hh; if (cy < -size * 2 || cy > H + size * 2) return;
            if (r.k === 'head') { g.font = `700 ${Math.round(size * 1.3)}px ${font}`; g.textAlign = 'center'; g.fillText(r.a, W / 2, cy); }
            else if (r.k === 'pair') { g.font = `${Math.round(size * 0.82)}px ${font}`; g.globalAlpha = 0.78; g.textAlign = 'right'; g.fillText(r.a, W / 2 - gap / 2, cy); g.globalAlpha = 1; g.font = `600 ${Math.round(size)}px ${font}`; g.textAlign = 'left'; g.fillText(r.b, W / 2 + gap / 2, cy); }
            else { g.font = `${Math.round(size)}px ${font}`; g.textAlign = 'center'; g.fillText(r.a, W / 2, cy); }
        });
        g.restore();
    };

    /* ═════════ l'écran : menus, panneau du morceau, fenêtres ═════════ */
    let C = null, D = null; // le montage ouvert : ctx (heritage-studio-av.js) et sa fenêtre
    api.menu = kind => (kind === 'edit' ? [['v3a:freeze', T('⏸ Arrêt sur image ici')], ['v3a:rev', T('◀ Lire à l’envers (morceau choisi)')], ['v3a:ramp', T('📈 Rampe de vitesse…')], ['-']]
        : kind === 'add' ? [['-'], ['v3a:credits', T('📜 Générique défilant…')], ['v3a:relief', T('🌄 Photo animée en relief (2,5D)…')]]
            : [['v3a:lut', T('🎨 LUT de couleurs (.cube)…')], ['v3a:mask', T('⬭ Masque (flou, forme, suivi)')], ['v3a:match', T('🎚 Harmoniser les couleurs entre plans…')], ['-'], ['v3a:proxy', T('🪶 Aperçus légers (fichiers lourds)…')]]);
    const selPair = () => { const c = C?.selected(); return c ? [C.sel?.track, c] : [null, null]; };
    api.attach = (dl, ctx) => {
        C = ctx; D = dl; ensureCss(); loadProxies(ctx.P);
        dl.__montageV3a = {revCache, proxies, prefs, buildRev: c => buildRev(ctx.P, c)}; // pour les essais
        const onField = (e, commit) => {
            const f = e.target.closest?.('[data-v3m-k]'); if (!f || !dl.contains(f) || f.closest('.v3m-dlg')) return;
            if (!commit && f.type !== 'range') return; if (kiosk()) return;
            const c = C.selected(); if (!c) return; const k = f.dataset.v3mK, v = f.type === 'checkbox' ? f.checked : f.value, n = Number(v);
            if (f.type === 'range') { const o = f.parentElement.querySelector('output'); if (o) o.textContent = fmtN(n) + (o.textContent.match(/[^\d,.-]+$/)?.[0] || ''); }
            let lvl = 0, pane = false;
            if (k === 'rev') { c.rev = !!v; if (!c.rev) delete c.rev; else revPrepare(c); lvl = 1; pane = true; }
            else if (k === 'ramp') { const pv = E().RAMP_VALUES[v]; if (!v) delete c.ramp; else c.ramp = pv ? {a: pv[0], b: pv[1]} : {a: c.ramp?.a ?? prefs().rampA, b: c.ramp?.b ?? prefs().rampB}; lvl = 1; pane = true; }
            else if (k === 'ramp.a' || k === 'ramp.b') { c.ramp = {...(c.ramp || {a: 1, b: 1}), [k.slice(5)]: clamp(n || 1, 0.1, 10)}; lvl = 1; }
            else if (k === 'freeze') { c.freeze = clamp(n || 1, 0.2, E().FREEZE_MAX); savePrefs({freezeDur: c.freeze}); lvl = 1; }
            else if (k === 'lut.id') { if (!v) delete c.lut; else c.lut = {id: v, amt: c.lut?.amt ?? 1}; pane = true; }
            else if (k === 'lut.amt') { if (c.lut) c.lut.amt = clamp(n, 0, 1); }
            else if (k === 'matchAmt') c.matchAmt = clamp(n, 0, 1);
            else if (k.startsWith('mask.')) { const p = k.slice(5); c.mask = {...(E().maskClean(c.mask) || E().maskClean({mode: prefs().maskMode}))}; if (p === 'on') c.mask.on = !!v; else if (['shape', 'mode'].includes(p)) { c.mask[p] = v; if (p === 'mode') savePrefs({maskMode: v}); } else c.mask[p] = n; if (p === 'on' || p === 'mode') pane = true; }
            else if (k.startsWith('relief.')) { const p = k.slice(7); c.relief = {...(RL().clean(c.relief) || RL().clean({}))}; if (p === 'on') { c.relief.on = !!v; if (v) c.kb = ''; } else if (p === 'move') c.relief[p] = v; else c.relief[p] = n; if (p === 'on') pane = true; }
            else return;
            e.stopPropagation();
            if (commit || f.type !== 'range') { C.touch(lvl, pane); } else C.eng?.redraw();
        };
        dl.addEventListener('input', e => onField(e, false), true); dl.addEventListener('change', e => onField(e, true), true);
        dl.addEventListener('click', async e => {
            const b = e.target.closest?.('[data-v3m-do]'); if (!b || !dl.contains(b) || b.closest('.v3m-dlg')) return; e.preventDefault(); e.stopPropagation(); if (kiosk()) return;
            const c = C.selected(), k = b.dataset.v3mDo; if (!c) return;
            if (k === 'unmatch') { delete c.match; delete c.matchAmt; C.touch(0); C.undoable(T('Harmonisation retirée')); }
            else if (k === 'unfreeze') { const i = C.P.v1.indexOf(c); if (i >= 0) { C.P.v1.splice(i, 1); C.sel = null; C.touch(1); C.undoable(T('Arrêt sur image enlevé')); } }
            else if (k === 'masktrack') trackMask(c, b);
            else if (k === 'maskuntrack') { if (c.mask) delete c.mask.track; C.touch(0); }
            else if (k === 'relief') reliefDialog(c);
            else if (k === 'luts') lutDialog();
        }, true);
    };
    /** les réglages v3a d'un morceau, dans son panneau (piste 1 ou incrustation) */
    api.paneHtml = (c, P, img) => {
        const video = !img && isVideoSrc(P, c), sec = (k, title, body, open = false) => `<details class="h-mt-isec v3m-sec" data-v3m-sec="${k}" ${open ? 'open' : ''}><summary><b>${esc(T(title))}</b></summary>${body}</details>`, out = [];
        if (c.freeze) out.push(sec('freeze', '⏸ Arrêt sur image', `${rangeF('freeze', 'Durée de l’image figée', 0.2, 30, 0.1, c.freeze, ' s')}<div class="v3m-row"><button type="button" class="button small secondary" data-v3m-do="unfreeze">🗑 ${esc(T('Enlever l’arrêt sur image'))}</button></div>`, true));
        else if (video) {
            const rk = !c.ramp ? '' : (Object.entries(E().RAMP_VALUES).find(([, [a, b]]) => a === c.ramp.a && b === c.ramp.b)?.[0] || 'custom');
            out.push(sec('rev', '◀ Envers et rampe de vitesse', `<label class="ui-toggle"><input type="checkbox" data-v3m-k="rev" ${c.rev ? 'checked' : ''}><i></i>${esc(T('◀ Lire ce morceau à l’envers (sans son)'))}</label>
                <label class="v3m-f"><span>${esc(T('📈 Rampe de vitesse'))}</span><select data-v3m-k="ramp">${opts(E().RAMPS, rk)}</select></label>
                ${c.ramp ? `<div class="v3m-grid">${rangeF('ramp.a', 'Vitesse au début', 0.1, 10, 0.05, c.ramp.a, ' ×')}${rangeF('ramp.b', 'Vitesse à la fin', 0.1, 10, 0.05, c.ramp.b, ' ×')}</div>` : ''}
                ${c.rev ? `<p class="v3m-note">${esc(T('Les images sont préparées d’avance (mémoire bornée : 600 images au plus).'))}</p>` : ''}`, !!(c.rev || c.ramp)));
        }
        const luts = P.luts || [];
        out.push(sec('lut', '🎨 LUT de couleurs (.cube)', `${luts.length ? `<label class="v3m-f"><span>${esc(T('LUT de ce morceau'))}</span><select data-v3m-k="lut.id"><option value="">${esc(T('Aucune'))}</option>${luts.map(L => `<option value="${esc(L.id)}" ${c.lut?.id === L.id ? 'selected' : ''}>${esc(L.name)}</option>`).join('')}</select></label>${c.lut ? rangeF('lut.amt', 'Force', 0, 1, 0.05, c.lut.amt ?? 1) : ''}` : `<p class="v3m-note">${esc(T('Aucune LUT dans ce projet.'))}</p>`}
            <div class="v3m-row"><button type="button" class="button small secondary" data-v3m-do="luts">🎨 ${esc(T('Importer ou gérer les LUT…'))}</button></div>`, !!c.lut));
        if (c.match) out.push(sec('match', '🎚 Couleurs harmonisées', `${rangeF('matchAmt', 'Force', 0, 1, 0.05, c.matchAmt ?? 1)}<div class="v3m-row"><button type="button" class="button small secondary" data-v3m-do="unmatch">✕ ${esc(T('Retirer l’harmonisation'))}</button></div>`, true));
        const m = E().maskClean(c.mask) || E().maskClean({on: false, mode: prefs().maskMode});
        out.push(sec('mask', '⬭ Masque', `<label class="ui-toggle"><input type="checkbox" data-v3m-k="mask.on" ${c.mask?.on ? 'checked' : ''}><i></i>${esc(T('Masque sur ce morceau'))}</label>
            ${c.mask?.on ? `<div class="v3m-grid"><label class="v3m-f"><span>${esc(T('Forme'))}</span><select data-v3m-k="mask.shape">${opts(E().MASK_SHAPES, m.shape)}</select></label><label class="v3m-f"><span>${esc(T('Effet'))}</span><select data-v3m-k="mask.mode">${opts(E().MASK_MODES, m.mode)}</select></label>
            ${rangeF('mask.x', 'Position horizontale', 0, 100, 1, m.x, ' %')}${rangeF('mask.y', 'Position verticale', 0, 100, 1, m.y, ' %')}${rangeF('mask.w', 'Largeur', 2, 200, 1, m.w, ' %')}${rangeF('mask.h', 'Hauteur', 2, 200, 1, m.h, ' %')}${rangeF('mask.feather', 'Bord adouci', 0, 40, 1, m.feather, ' %')}${['blur', 'pixel'].includes(m.mode) ? rangeF('mask.amt', 'Force du flou', 1, 60, 1, m.amt) : ''}</div>
            ${video ? `<div class="v3m-row"><button type="button" class="button small secondary" data-v3m-do="masktrack">🎯 ${esc(T('Le masque suit ce qui bouge'))}</button>${m.track?.length ? `<button type="button" class="button small secondary" data-v3m-do="maskuntrack">✕ ${esc(T('Ne plus suivre'))}</button><span class="v3m-tag">${esc(T('Suivi sur {n} positions.', {n: m.track.length}))}</span>` : ''}</div>` : ''}` : ''}`, !!c.mask?.on));
        if (img) { const r = RL()?.clean(c.relief) || {move: 'right', amt: 0.5, zoom: 0.12};
            out.push(sec('relief', '🌄 Relief (2,5D)', `<label class="ui-toggle"><input type="checkbox" data-v3m-k="relief.on" ${c.relief?.on ? 'checked' : ''}><i></i>${esc(T('Photo animée en relief'))}</label>
                ${c.relief?.on ? `<div class="v3m-grid"><label class="v3m-f"><span>${esc(T('Mouvement'))}</span><select data-v3m-k="relief.move">${opts(RL().MOVES, r.move)}</select></label>${rangeF('relief.amt', 'Amplitude', 0.05, 1, 0.05, r.amt)}${rangeF('relief.zoom', SENS('Avancée', 'push-in'), 0, 0.5, 0.01, r.zoom)}</div>` : ''}
                <div class="v3m-row"><button type="button" class="button small secondary" data-v3m-do="relief">🌄 ${esc(T('Régler le relief (sujet, aperçu)…'))}</button></div>`, !!c.relief?.on)); }
        return out.join('');
    };
    async function revPrepare(c) {
        if (!C) return; const t0 = toast(T('◀ Préparation des images à l’envers…'));
        try { await buildRev(C.P, c); C.eng?.redraw(); toast(T('◀ Morceau prêt à être lu à l’envers.'), 'success'); } catch (e) { toast(e.message || String(e), 'error'); }
        return t0;
    }
    /** les commandes du menu */
    api.cmd = async (k, btn) => {
        if (!C) return; if (kiosk()) return toast(T('Mode consultation : rien ne se modifie.'), 'error');
        const [tr, c] = selPair();
        if (k === 'freeze') return freezeHere();
        if (k === 'rev') { if (!c || !['v1', 'v2'].includes(tr) || !isVideoSrc(C.P, c) || c.freeze) return toast(T('Choisis une vidéo sur la frise.'), 'error'); c.rev = !c.rev; if (!c.rev) delete c.rev; else revPrepare(c); await C.touch(1); C.undoable(c.rev ? T('◀ Lu à l’envers') : T('▶ Lu à l’endroit')); return; }
        if (k === 'ramp') return rampDialog();
        if (k === 'credits') return creditsDialog();
        if (k === 'relief') return reliefDialog(c && C.isImg(c) && ['v1', 'v2'].includes(tr) ? c : null);
        if (k === 'lut') return lutDialog();
        if (k === 'mask') { if (!c || !['v1', 'v2'].includes(tr)) return toast(T('Choisis une vidéo ou une photo sur la frise.'), 'error'); c.mask = {...(E().maskClean(c.mask) || E().maskClean({mode: prefs().maskMode})), on: true}; D.querySelector('[data-mt-tab="item"]')?.click(); await C.touch(0); C.undoable(T('⬭ Masque posé')); D.querySelector('[data-v3m-sec="mask"]')?.scrollIntoView({block: 'nearest'}); return; }
        if (k === 'match') return matchDialog();
        if (k === 'proxy') return proxyDialog();
    };

    /* ── 7 ⏸ arrêt sur image ── */
    async function freezeHere() {
        const [tr, c] = selPair(); if (!c || tr !== 'v1' || !isVideoSrc(C.P, c) || c.freeze) return toast(T('Choisis une vidéo de la piste 1, et place la tête de lecture sur l’image à figer.'), 'error');
        const P = C.P, x = C.layoutV1(P).find(y => y.c === c), t = C.eng?.t || 0; if (!x || t < x.at || t > x.end) return toast(T('La tête de lecture n’est pas sur ce morceau.'), 'error');
        const local = E().localAt(c, t - x.at), dur = prefs().freezeDur, i = P.v1.indexOf(c), clone = o => JSON.parse(JSON.stringify(o));
        const frz = {id: C.nid('v'), s: c.s, from: local, to: local + 0.04, freeze: dur, mute: true, vol: 0, tr: {type: 'none', d: 1}, look: clone(c.look || {}), ...(c.lut ? {lut: clone(c.lut)} : {}), ...(c.match ? {match: clone(c.match)} : {}), ...(c.fit ? {fit: c.fit} : {})};
        const nb = [];
        if (local - c.from > 0.05) nb.push({...clone(c), to: local});
        nb.push(frz);
        if (c.to - local > 0.05) { const b = {...clone(c), id: C.nid('v'), from: local, tr: {type: 'none', d: 1}}; nb.push(b); }
        if (nb[0] !== frz) nb[0].id = c.id; P.v1.splice(i, 1, ...nb); C.sel = {track: 'v1', id: frz.id};
        await C.touch(1); C.undoable(T('⏸ Arrêt sur image ({n} s)', {n: fmtN(dur)}));
    }
    /* ── 8 📈 rampe ── */
    function rampDialog() {
        const [tr, c] = selPair(); if (!c || !['v1', 'v2'].includes(tr) || !isVideoSrc(C.P, c) || c.freeze) return toast(T('Choisis une vidéo sur la frise.'), 'error');
        const pf = prefs(), r = c.ramp || {a: pf.rampA, b: pf.rampB};
        const w = dialog(T('📈 Rampe de vitesse'), `<p class="v3m-note">${esc(T('La vitesse change peu à peu le long du morceau : un ralenti qui démarre, une accélération qui finit.'))}</p>
            <div class="v3m-grid"><label class="v3m-f"><span>${esc(T('Modèle'))}</span><select name="preset">${opts(E().RAMPS, c.ramp ? 'custom' : 'slowin')}</select></label>
            <label class="v3m-f"><span>${esc(T('Vitesse au début'))}</span><input type="number" name="a" min="0.1" max="10" step="0.05" value="${esc(r.a)}"></label>
            <label class="v3m-f"><span>${esc(T('Vitesse à la fin'))}</span><input type="number" name="b" min="0.1" max="10" step="0.05" value="${esc(r.b)}"></label></div>
            <p class="v3m-note" data-v3m-len></p>
            <div class="v3m-actions"><button type="button" class="button secondary" data-v3m-x2>${esc(T('Annuler'))}</button><button type="button" class="button" data-v3m-ok>✓ ${esc(T('Appliquer'))}</button></div>`);
        const $ = w.$, sync = () => { const L = E().clipLen({...c, ramp: {a: Number($('[name=a]').value), b: Number($('[name=b]').value)}}); $('[data-v3m-len]').textContent = T('Durée sur la frise : {d}', {d: C.fmt ? C.fmt(L) : `${fmtN(L)} s`}); };
        if (!c.ramp) { const pv = E().RAMP_VALUES.slowin; $('[name=a]').value = pv[0]; $('[name=b]').value = pv[1]; }
        $('[name=preset]').addEventListener('change', e => { const pv = E().RAMP_VALUES[e.target.value]; if (pv) { $('[name=a]').value = pv[0]; $('[name=b]').value = pv[1]; } if (!e.target.value) { $('[name=a]').value = 1; $('[name=b]').value = 1; } sync(); });
        ['a', 'b'].forEach(n => $(`[name=${n}]`).addEventListener('input', sync)); sync();
        $('[data-v3m-x2]').addEventListener('click', w.close);
        $('[data-v3m-ok]').addEventListener('click', async () => {
            const a = clamp(Number($('[name=a]').value) || 1, 0.1, 10), b = clamp(Number($('[name=b]').value) || 1, 0.1, 10);
            if ($('[name=preset]').value === '' || (a === 1 && b === 1)) delete c.ramp; else { c.ramp = {a, b}; savePrefs({rampA: a, rampB: b}); }
            w.close(); await C.touch(1); C.undoable(c.ramp ? T('📈 Rampe {a} × → {b} ×', {a: fmtN(a), b: fmtN(b)}) : T('Vitesse fixe'));
        });
    }
    /* ── 11 📜 générique ── */
    function creditsDialog() {
        const pf = prefs(), P = C.P, title = String(D.querySelector('[data-avx-name]')?.value || '').trim();
        const w = dialog(T('📜 Générique défilant'), `<p class="v3m-note">${esc(T('Une ligne « Rôle — Nom » se met sur deux colonnes ; « # Titre » fait un titre ; une ligne vide, un espace.'))}</p>
            <label class="v3m-f"><span>${esc(T('Texte du générique'))}</span><textarea name="text" rows="8" maxlength="12000">${esc(`# ${title || T('Notre famille')}\n\n${T('Montage')} — \n${T('Recherches')} — \n\n# ${T('Avec')}\n`)}</textarea></label>
            <div class="v3m-row"><button type="button" class="button small secondary" data-v3m-person>👤 ${esc(T('Ajouter une personne des fiches…'))}</button></div>
            <div class="v3m-grid">${rangeF('speed', 'Vitesse (lignes par seconde)', 0.3, 4, 0.1, pf.creditsSpeed)}${rangeF('size', 'Taille du texte', 2, 12, 0.5, pf.creditsSize, ' %')}
            <label class="v3m-f"><span>${esc(T('Couleur du texte'))}</span>${colorSlot('color', pf.creditsColor)}</label><label class="v3m-f"><span>${esc(T('Fond'))}</span>${colorSlot('bg', pf.creditsBg)}</label></div>
            <p class="v3m-note" data-v3m-len></p>
            <div class="v3m-actions"><button type="button" class="button secondary" data-v3m-x2>${esc(T('Annuler'))}</button><button type="button" class="button" data-v3m-ok>＋ ${esc(T('Ajouter à la fin du film'))}</button></div>`);
        const $ = w.$, val = n => w.d.querySelector(`[name="${n}"]`)?.value, sync = () => { $('[data-v3m-len]').textContent = T('Durée : {n} s', {n: fmtN(E().creditsDur(E().creditsRows(val('text')), Number(val('speed'))))}); };
        w.d.addEventListener('input', e => { if (e.target.type === 'range') { const o = e.target.parentElement.querySelector('output'); if (o) o.textContent = fmtN(e.target.value) + (e.target.name === 'size' ? ' %' : ''); } sync(); });
        w.d.querySelectorAll('input[type=range]').forEach(i => { i.name = i.dataset.v3mK; i.removeAttribute('data-v3m-k'); }); sync();
        $('[data-v3m-person]').addEventListener('click', async () => {
            const P2 = root.LCNDA_PICKER || A(); if (!P2.openPicker) return; const it = await P2.openPicker({kind: 'person', title: T('Une personne du générique')}); if (!it) return;
            const name = String(it.title || it.name || it.label || '').replace(/\s*\(.*$/, '').trim(); if (!name) return;
            const ta = $('[name=text]'); ta.value = `${ta.value.replace(/\s*$/, '')}\n${name}\n`; sync();
        });
        $('[data-v3m-x2]').addEventListener('click', w.close);
        $('[data-v3m-ok]').addEventListener('click', async () => {
            const text = String(val('text') || '').slice(0, 12000); if (!text.trim()) return toast(T('Le générique est vide.'), 'error');
            const speed = Number(val('speed')), size = Number(val('size')), color = val('color') || '#ffffff', bg = val('bg') || '#000000', dur = E().creditsDur(E().creditsRows(text), speed);
            savePrefs({creditsSpeed: speed, creditsSize: size, creditsColor: color, creditsBg: bg});
            const at = C.end(), x = {id: C.nid('t'), at, dur, text, credits: true, size, color, bg, bgA: 1, x: 50, y: 50, fade: false, align: 'center'};
            x.track = C.trackOf(x, 'texts'); P.texts.push(x); C.sel = {track: 'texts', id: x.id}; w.close();
            await C.touch(1); C.undoable(T('📜 Générique ajouté ({n} s)', {n: fmtN(dur)}));
        });
    }
    /* ── 12 🌄 relief ── */
    async function pickPhoto() {
        const P2 = root.LCNDA_MEDIA_PICKER || root.LCNDA_PICKER; if (!P2?.openMediaPicker) { toast(T('La fenêtre des images n’est pas chargée.'), 'error'); return null; }
        const it = await P2.openMediaPicker({types: ['image']}); return it && it.filename ? {id: Number(it.id), filename: it.filename, title: it.title || ''} : null;
    }
    const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => rej(new Error(T('Image illisible.'))); im.src = src; });
    async function reliefDialog(clip = null) {
        let src = clip ? C.P.sources[clip.s]?.src : '', title = clip ? C.P.sources[clip.s]?.title || '' : '', mediaId = 0;
        if (!src) { const m = await pickPhoto(); if (!m) return; src = `media/${encodeURIComponent(m.filename)}`; title = m.title || m.filename; mediaId = m.id; }
        let img; try { img = await loadImg(src); } catch (e) { return toast(e.message, 'error'); }
        const pf = prefs(), r0 = RL().clean(clip?.relief || {move: pf.reliefMove, amt: pf.reliefAmt, zoom: pf.reliefZoom, sr: 0.16, sx: 0.5, sy: 0.45});
        const st = {...r0, dur: clip ? Math.max(1, (clip.to - clip.from)) : pf.reliefDur, depth: false};
        const w = dialog(T('🌄 Photo animée en relief (2,5D)'), `<p class="v3m-note">${esc(T('La profondeur est devinée sur cet ordinateur (sol devant, ciel au loin, détails nets devant) ; clique sur le sujet pour le mettre en avant.'))}</p>
            <div class="v3m-stage"><canvas data-v3m-cv width="480" height="270"></canvas></div>
            <div class="v3m-grid"><label class="v3m-f"><span>${esc(T('Mouvement'))}</span><select name="move">${opts(RL().MOVES, st.move)}</select></label>${rangeF('amt', 'Amplitude', 0.05, 1, 0.05, st.amt)}${rangeF('zoom', SENS('Avancée', 'push-in'), 0, 0.5, 0.01, st.zoom)}${rangeF('sr', 'Taille du sujet (0 : aucun)', 0, 0.6, 0.01, st.sr)}${rangeF('dur', 'Durée', 2, 30, 0.5, st.dur, ' s')}</div>
            <label class="ui-toggle"><input type="checkbox" name="depth"><i></i>${esc(T('👁 Voir la profondeur (clair : devant)'))}</label>
            <div class="v3m-actions"><button type="button" class="button small secondary" data-v3m-png>⤓ ${esc(T('Image (PNG)'))}</button><button type="button" class="button small secondary" data-v3m-layout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button><button type="button" class="button secondary" data-v3m-x2>${esc(T('Annuler'))}</button><button type="button" class="button" data-v3m-ok>${clip ? `✓ ${esc(T('Appliquer au morceau'))}` : `＋ ${esc(T('Mettre dans le montage'))}`}</button></div>`);
        const $ = w.$, cv = $('[data-v3m-cv]'), g = cv.getContext('2d'); w.d.querySelectorAll('input[type=range]').forEach(i => { i.name = i.dataset.v3mK; i.removeAttribute('data-v3m-k'); });
        const k = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight)); cv.width = Math.max(16, Math.round(img.naturalWidth * k)); cv.height = Math.max(16, Math.round(img.naturalHeight * k));
        let prep = null, raf = 0, t0 = performance.now();
        const rebuild = () => { prep = RL().prepare(img, {key: src + '#dlg', subject: st.sr > 0 ? {x: st.sx, y: st.sy, r: st.sr} : null, maxPixels: 220000}); };
        const paint = u => { if (!prep) return; const f = st.depth ? RL().depthCanvas(prep) : RL().frame(prep, u, st); g.drawImage(f, 0, 0, cv.width, cv.height); if (st.sr > 0) { g.save(); g.strokeStyle = '#ffd84a'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(st.sx * cv.width, st.sy * cv.height, st.sr * Math.max(cv.width, cv.height), st.sr * Math.max(cv.width, cv.height) * 1.25, 0, 0, Math.PI * 2); g.stroke(); g.restore(); } };
        const loop = () => { if (!w.d.isConnected) return; const u = ((performance.now() - t0) / 1000 / st.dur) % 1; paint(u < 0.5 ? u * 2 : 2 - u * 2); raf = requestAnimationFrame(loop); };
        rebuild(); loop(); w.d.addEventListener('close', () => cancelAnimationFrame(raf));
        w.d.addEventListener('input', e => { const n = e.target.name; if (!n) return; if (e.target.type === 'range') { st[n] = Number(e.target.value); const o = e.target.parentElement.querySelector('output'); if (o) o.textContent = fmtN(st[n]) + (n === 'dur' ? ' s' : ''); } else if (n === 'move') st.move = e.target.value; else if (n === 'depth') st.depth = e.target.checked; if (n === 'sr') rebuild(); });
        w.d.addEventListener('change', e => { if (e.target.name === 'move') st.move = e.target.value; });
        cv.addEventListener('click', e => { const b = cv.getBoundingClientRect(); st.sx = clamp((e.clientX - b.left) / b.width, 0, 1); st.sy = clamp((e.clientY - b.top) / b.height, 0, 1); if (!(st.sr > 0)) { st.sr = 0.16; const i = w.d.querySelector('[name=sr]'); if (i) { i.value = st.sr; i.parentElement.querySelector('output').textContent = fmtN(st.sr); } } rebuild(); });
        const still = () => { const c2 = mk(prep.w, prep.h); c2.getContext('2d').drawImage(RL().frame(prep, 0.5, st), 0, 0); return c2; };
        $('[data-v3m-png]').addEventListener('click', () => { const a = document.createElement('a'); a.href = still().toDataURL('image/png'); a.download = `${(title || 'relief').replace(/[^\w\- ]+/g, '').slice(0, 40) || 'relief'}-relief.png`; a.click(); });
        $('[data-v3m-layout]').addEventListener('click', () => toLayout(still(), title || T('Photo en relief')));
        $('[data-v3m-x2]').addEventListener('click', w.close);
        $('[data-v3m-ok]').addEventListener('click', async () => {
            const rel = {on: true, move: st.move, amt: st.amt, zoom: st.zoom, sx: st.sx, sy: st.sy, sr: st.sr}; savePrefs({reliefMove: st.move, reliefAmt: st.amt, reliefZoom: st.zoom, reliefDur: st.dur});
            if (clip) { clip.relief = rel; clip.kb = ''; clip.to = clip.from + st.dur; w.close(); await C.touch(1); C.undoable(T('🌄 Relief appliqué')); return; }
            const i = await C.pushSource({src, title, media: mediaId ? {id: mediaId} : null}, 'image'); if (i === null || i === undefined) return;
            C.placeRush(i, 'v1'); const c = C.selected(); if (c) { c.relief = rel; c.kb = ''; c.to = c.from + st.dur; }
            w.close(); await C.touch(1); C.undoable(T('🌄 Photo en relief ajoutée'));
        });
    }
    /** 📐 une image dans l'atelier de mise en page : un cadre (l'image) et un titre modifiable */
    async function toLayout(canvas, title) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const pw = 297, ph = 210, mg = 12, ar = canvas.height / canvas.width, iw = pw - 2 * mg, ih = Math.min(ph - 2 * mg - 22, iw * ar), w2 = ih / ar;
            const items = [K.textItem({x: mg, y: mg, w: pw - 2 * mg, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: T('Titre')}),
                K.shapeItem('frame', {x: (pw - w2) / 2, y: mg + 20, w: w2, h: ih, src: canvas.toDataURL('image/jpeg', 0.9), srcName: title, fit: 'fill', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Image')})];
            const df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
            await K.openEditor({id: 0, name: title, doc: {type: 'lcnda-mise-en-page', version: 1, title, page: {w: pw, h: ph, facing: false, margin: {t: mg, b: mg, i: mg, o: mg}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
                swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
                masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}}});
        } catch (err) { toast(err.message || String(err), 'error'); }
    }
    api.toLayout = toLayout;
    /* ── 9 🎨 LUT ── */
    function lutDialog() {
        const P = C.P; P.luts = Array.isArray(P.luts) ? P.luts : [];
        const w = dialog(T('🎨 LUT de couleurs (.cube)'), `<p class="v3m-note">${esc(T('Un fichier .cube (Resolve, Premiere, appareils photo) : lu comme du texte, rien n’est exécuté ; 6 Mo au plus ; gardé réduit dans le projet.'))}</p>
            <ul class="v3m-list" data-v3m-luts></ul>
            <div class="v3m-row"><label class="button small secondary">⤒ ${esc(T('Importer un fichier .cube…'))}<input type="file" accept=".cube,text/plain" data-v3m-file hidden></label><button type="button" class="button small secondary" data-v3m-sample>✨ ${esc(T('Essayer une LUT d’exemple'))}</button></div>
            <div class="v3m-actions"><button type="button" class="button" data-v3m-x2>${esc(T('Fermer'))}</button></div>`);
        const $ = w.$;
        const draw = () => { const [tr, c] = selPair(), can = c && ['v1', 'v2'].includes(tr);
            $('[data-v3m-luts]').innerHTML = P.luts.length ? P.luts.map(L => `<li><b>${esc(L.name)}</b> <span class="v3m-tag">${L.n}³</span><span class="v3m-row">${can ? `<button type="button" class="button small secondary" data-v3m-one="${esc(L.id)}">${esc(T('Au morceau choisi'))}</button>` : ''}<button type="button" class="button small secondary" data-v3m-all="${esc(L.id)}">${esc(T('À tous les morceaux'))}</button><button type="button" class="button small secondary" data-v3m-del="${esc(L.id)}">🗑 ${esc(T('Retirer'))}</button></span></li>`).join('') : `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucune LUT dans ce projet.'))}</li>`; };
        const add = (text, name) => {
            if (P.luts.length >= E().LUT_MAX_PER_PROJECT) throw new Error(T('Six LUT au plus par projet.'));
            const L = E().parseCube(text), b = E().lutBake(L), id = 'lut' + Date.now().toString(36);
            P.luts.push({id, name: String(L.title || name || 'LUT').slice(0, 80), n: b.n, b64: E().b64enc(b.data)}); C.touch(0, true); draw(); toast(T('LUT « {name} » ajoutée.', {name: P.luts.at(-1).name}), 'success');
        };
        $('[data-v3m-file]').addEventListener('change', async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > E().LUT_MAX_BYTES) return toast(T('Fichier LUT trop gros (6 Mo au plus).'), 'error'); try { const text = await f.text(); toast(T('Lecture de la LUT…')); await new Promise(r => setTimeout(r, 30)); add(text, f.name.replace(/\.cube$/i, '')); } catch (err) { toast(err.key ? T(err.key, err.vars || undefined) : err.message, 'error'); } });
        $('[data-v3m-sample]').addEventListener('click', () => { try { add(E().sampleCube(17), T('Chaud doux (exemple)')); } catch (err) { toast(err.message, 'error'); } });
        w.d.addEventListener('click', async e => {
            const one = e.target.closest('[data-v3m-one]'), all = e.target.closest('[data-v3m-all]'), del = e.target.closest('[data-v3m-del]');
            if (one) { const [, c] = selPair(); if (!c) return; c.lut = {id: one.dataset.v3mOne, amt: c.lut?.amt ?? 1}; await C.touch(0); C.undoable(T('🎨 LUT posée sur le morceau')); }
            if (all) { [...P.v1, ...P.v2].forEach(c => { c.lut = {id: all.dataset.v3mAll, amt: c.lut?.amt ?? 1}; }); await C.touch(0); C.undoable(T('🎨 LUT posée sur tous les morceaux')); }
            if (del) { const id = del.dataset.v3mDel, before = P.luts.slice(), used = [...P.v1, ...P.v2].filter(c => c.lut?.id === id).map(c => [c, c.lut]);
                P.luts = P.luts.filter(L => L.id !== id); used.forEach(([c]) => delete c.lut); await C.touch(0); draw();
                (A().undoToast || toast)(T('LUT retirée'), {undo: async () => { P.luts = before; used.forEach(([c, l]) => { c.lut = l; }); await C.touch(0); draw(); }}); }
        });
        $('[data-v3m-x2]').addEventListener('click', w.close); draw();
    }
    /* ── 10 🎯 le masque suit un point ── */
    async function trackMask(c, b) {
        const so = C.P.sources[c.s]; if (!ext.montageTrack?.trackVideo || !so || so.kind !== 'video') return toast(T('Le suivi n’est pas disponible ici.'), 'error');
        const m = E().maskClean(c.mask); const l0 = b.textContent;
        try { b.disabled = true; const pts = await ext.montageTrack.trackVideo(proxies.get(so.src) || so.src, c.from, c.to, m.x / 100, m.y / 100, {dt: 0.1, onStep: p => { b.textContent = `🎯 ${Math.round(p * 100)} %`; }});
            c.mask = {...m, track: pts}; await C.touch(0); C.undoable(T('🎯 Le masque suit le point ({n} positions)', {n: pts.length})); }
        catch (e) { toast(e.key ? T(e.key, e.vars || undefined) : (e.message || String(e)), 'error'); } finally { b.disabled = false; b.textContent = l0; }
    }
    /* ── 13 🎚 harmoniser ── */
    async function frameStats(so, t) {
        const W = 96, H = 54, cv = mk(W, H), g = cv.getContext('2d', {willReadFrequently: true});
        if (so.kind === 'image') { const im = await loadImg(so.src); g.drawImage(im, 0, 0, W, H); }
        else { const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = proxies.get(so.src) || so.src;
            await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error(T('Vidéo illisible.'))); setTimeout(() => rej(new Error(T('Vidéo trop longue à charger.'))), 15000); });
            await new Promise(res => { v.addEventListener('seeked', res, {once: true}); v.currentTime = Math.max(0, Math.min((v.duration || t) - 0.05, t)); setTimeout(res, 3000); });
            g.drawImage(v, 0, 0, W, H); v.removeAttribute('src'); }
        return E().colorStats(g.getImageData(0, 0, W, H).data);
    }
    function matchDialog() {
        const P = C.P, list = P.v1.filter(c => !c.freeze && P.sources[c.s]); if (list.length < 2) return toast(T('Il faut au moins deux plans sur la piste 1.'), 'error');
        const [tr, c0] = selPair(), ref0 = tr === 'v1' && list.includes(c0) ? c0.id : list[0].id, lbl = (c, i) => `${i + 1}. ${P.sources[c.s]?.title || ''} (${C.fmt ? C.fmt(c.from) : fmtN(c.from)})`;
        const w = dialog(T('🎚 Harmoniser les couleurs entre plans'), `<p class="v3m-note">${esc(T('Chaque plan prend la lumière et les couleurs du plan de référence (moyenne et contraste de chaque couleur, avec des limites).'))}</p>
            <div class="v3m-grid"><label class="v3m-f"><span>${esc(T('Plan de référence'))}</span><select name="ref">${list.map((c, i) => `<option value="${esc(c.id)}" ${c.id === ref0 ? 'selected' : ''}>${esc(lbl(c, i))}</option>`).join('')}</select></label>${rangeF('strength', 'Force', 0, 1, 0.05, prefs().matchStrength)}</div>
            <p class="v3m-note" data-v3m-msg></p>
            <div class="v3m-actions"><button type="button" class="button secondary" data-v3m-x2>${esc(T('Annuler'))}</button><button type="button" class="button" data-v3m-ok>🎚 ${esc(T('Harmoniser'))}</button></div>`);
        const $ = w.$; w.d.querySelectorAll('input[type=range]').forEach(i => { i.name = i.dataset.v3mK; i.removeAttribute('data-v3m-k'); i.addEventListener('input', () => { i.parentElement.querySelector('output').textContent = fmtN(i.value); }); });
        $('[data-v3m-x2]').addEventListener('click', w.close);
        $('[data-v3m-ok]').addEventListener('click', async () => {
            const ref = list.find(c => c.id === $('[name=ref]').value), k = Number($('[name=strength]').value); savePrefs({matchStrength: k});
            const ok = $('[data-v3m-ok]'); ok.disabled = true;
            try {
                const st = new Map(); for (const [i, c] of list.entries()) { $('[data-v3m-msg]').textContent = T('Lecture du plan {i} sur {n}…', {i: i + 1, n: list.length}); st.set(c, await frameStats(P.sources[c.s], (c.from + c.to) / 2)); }
                const R = st.get(ref); if (!R) throw new Error(T('Plan de référence illisible.')); let n = 0;
                list.forEach(c => { if (c === ref) { delete c.match; return; } const s = st.get(c); if (!s) return; c.match = E().matchGains(s, R, k); c.matchAmt = 1; n++; });
                w.close(); await C.touch(0); C.undoable(T('🎚 {n} plans harmonisés', {n}));
            } catch (e) { toast(e.message || String(e), 'error'); ok.disabled = false; }
        });
    }
    /* ── 14 🪶 aperçus légers ── */
    function proxyDialog() {
        const P = C.P, vids = P.sources.filter(s => s.kind === 'video' && /^media\//.test(s.src));
        const w = dialog(T('🪶 Aperçus légers'), `<p class="v3m-note">${esc(T('Une vidéo lourde (plus grande que 720p) se lit en petite taille pendant le montage ; l’export reprend toujours l’original. Les aperçus restent sur cet ordinateur, hors des sauvegardes.'))}</p>
            <label class="ui-toggle"><input type="checkbox" name="on" ${prefs().proxyOn ? 'checked' : ''}><i></i>${esc(T('Utiliser les aperçus légers pendant le montage'))}</label>
            <ul class="v3m-list" data-v3m-px></ul><p class="v3m-note" data-v3m-msg></p>
            <div class="v3m-actions"><button type="button" class="button secondary" data-v3m-x2>${esc(T('Fermer'))}</button><button type="button" class="button" data-v3m-ok>🪶 ${esc(T('Faire les aperçus des vidéos lourdes'))}</button></div>`);
        const $ = w.$, heavy = s => E().needsProxy(s);
        const draw = () => { $('[data-v3m-px]').innerHTML = vids.length ? vids.map(s => `<li><b>${esc(s.title || s.src)}</b><span class="v3m-row"><span class="v3m-tag">${s.w && s.h ? `${esc(s.w)} × ${esc(s.h)}` : '?'}</span>${heavy(s) ? `<span class="v3m-tag">${esc(T('lourde'))}</span>` : ''}<span class="v3m-tag">${proxies.has(s.src) ? esc(T('aperçu prêt')) : esc(T('sans aperçu'))}</span><button type="button" class="button small secondary" data-v3m-one="${esc(s.src)}">${esc(T('Faire l’aperçu'))}</button></span></li>`).join('') : `<li class="is-empty">${window.LCNDA_APP.empty(T('Aucune vidéo de la base dans ce projet.'))}</li>`;
            if (ffmpegHere === false) $('[data-v3m-msg]').textContent = T('ffmpeg est introuvable sur cet ordinateur : l’aperçu léger ne peut pas être fait.'); };
        const make = async src => { $('[data-v3m-msg]').textContent = T('Fabrication de l’aperçu…'); const r = await A().api('outils_v3a_write', {}, {method: 'POST', body: {op: 'proxy_make', src}}); proxies.set(src, (r.result || r).url); draw(); };
        w.d.addEventListener('change', async e => { if (e.target.name === 'on') { savePrefs({proxyOn: e.target.checked}); await C.touch(1); } });
        w.d.addEventListener('click', async e => { const b = e.target.closest('[data-v3m-one]'); if (!b) return; b.disabled = true; try { await make(b.dataset.v3mOne); $('[data-v3m-msg]').textContent = T('Aperçu prêt.'); await C.touch(1); } catch (err) { $('[data-v3m-msg]').textContent = err.message; } finally { b.disabled = false; } });
        $('[data-v3m-ok]').addEventListener('click', async () => {
            const todo = vids.filter(s => heavy(s) && !proxies.has(s.src)); if (!todo.length) { $('[data-v3m-msg]').textContent = T('Aucune vidéo lourde sans aperçu.'); return; }
            const ok = $('[data-v3m-ok]'); ok.disabled = true;
            try { for (const s of todo) await make(s.src); $('[data-v3m-msg]').textContent = T('{n} aperçus prêts.', {n: todo.length}); await C.touch(1); } catch (err) { $('[data-v3m-msg]').textContent = err.message; } finally { ok.disabled = false; }
        });
        $('[data-v3m-x2]').addEventListener('click', w.close); draw();
        if (ffmpegHere === null) loadProxies(P).then(draw);
    }

    ext.montageV3a = api;
})(typeof window !== 'undefined' ? window : globalThis);
