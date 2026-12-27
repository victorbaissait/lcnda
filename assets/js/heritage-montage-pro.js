/* LCNDA — 🎬 Montage plus pro : l'ÉCRAN (maquette docs/design/montage-pro.html ; calculs : app-montage-pro-engine.js).
 * Branché par ext.montagePro dans heritage-studio-av.js (quelques crochets : rendu, son, frise, panneau, menus, ↶ ↷).
 *   1 〰️ courbes · 2 ⚪ pipette de blanc, teinte, exposition · 3 🎚️ calques de réglage · 4 ↔️ avant / après · 5 🔲 grilles et zones de sécurité
 *   6 🪞 miroir · 7 ✏️ masque dessiné · 8 🙈 visages floutés (détection du navigateur, sur l'ordinateur, sinon cases posées à la main)
 *   9 🖼️ mosaïques · 10 🏷️ bandeaux nom · 11 📈 courbe de vitesse · 12 🎛️ égaliseur · 13 🔈 panoramique, solo, muet · 14 📶 forme d'onde et vumètres
 *   18 🔖 marqueurs · 19 ⌨️ J K L et ↶ sans limite · 20 ✂️ slip / slide / roll · 21 📦 séquences · 22 🗂️ chutier.
 *   15 16 17 23 : heritage-montage-pro-edit.js · 24 25 : heritage-montage-pro-export.js.
 * Réglages perso (grilles, avant / après, vumètres, export rapide) : localStorage « genealogie-montage-pro ». Rien n'est envoyé sur Internet.
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s));
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI, E = () => ext.montageProEngine;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const fmtN = v => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
    const fmtT = s => { s = Math.max(0, Number(s) || 0); const m = Math.floor(s / 60); return `${m}:${(s % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`; };

    /* ═════════ réglages perso ═════════ */
    const KEY = 'genealogie-montage-pro';
    const DEF = {grid: '', safe: '', compare: false, split: 0.5, vu: true, fast: 'auto', slipStep: 'frame', seqFps: 10, lowerStyle: 'band', sceneThr: 0.35};
    function prefs() {
        let v = {}; try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { v = {}; }
        const pick = (x, l, d) => (l.includes(x) ? x : d);
        return {grid: pick(v.grid, ['', 'thirds', 'center', 'both'], ''), safe: pick(v.safe, ['', 'tv', 'phone'], ''), compare: !!v.compare, split: clamp(Number(v.split) || 0.5, 0.02, 0.98), vu: v.vu !== false,
            fast: pick(v.fast, ['auto', 'off'], 'auto'), slipStep: pick(v.slipStep, ['frame', 'tenth', 'half'], 'frame'), seqFps: pick(Number(v.seqFps), [1, 5, 10, 12, 24, 25, 30], 10), lowerStyle: pick(v.lowerStyle, ['band', 'line', 'box', 'split'], 'band'), sceneThr: clamp(Number(v.sceneThr) || 0.35, 0.05, 0.95)};
    }
    function savePrefs(patch) { const v = {...prefs(), ...patch}; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} return v; }

    /* ═════════ CSS (bords noirs nets, coins carrés, ombre bleue décalée ; thème sombre par les variables ; rien ne déborde à 390 px) ═════════ */
    function ensureCss() {
        if (document.getElementById('mtp-css')) return;
        const st = document.createElement('style'); st.id = 'mtp-css'; st.textContent = `
.mtp-dlg{width:min(820px,calc(100vw - 16px));max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);padding:0;border:2px solid var(--ink,#111);border-radius:0;box-shadow:5px 5px 0 var(--blue,#055dff);background:var(--white,#fff);color:var(--ink,#111);box-sizing:border-box;overflow:auto}
.mtp-dlg::backdrop{background:rgba(0,0,0,.45)}
.mtp-in{display:flex;flex-direction:column;gap:10px;padding:12px;min-width:0}
.mtp-head{display:flex;align-items:center;gap:8px;justify-content:space-between}.mtp-head h3{margin:0;font-size:17px;overflow-wrap:anywhere}
.mtp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;min-width:0}
.mtp-f{display:flex;flex-direction:column;gap:4px;font-size:13px;min-width:0}.mtp-f>span{font-weight:600}.mtp-f input,.mtp-f select,.mtp-f textarea{min-width:0;max-width:100%;box-sizing:border-box}
.mtp-f output{font-variant-numeric:tabular-nums;opacity:.8}
.mtp-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}
.mtp-actions{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;border-top:1px solid var(--line-color,#ccc);padding-top:10px}
.mtp-radios{display:grid;gap:6px;margin:4px 0}
.mtp-radios label{display:flex;gap:8px;align-items:flex-start;border:2px solid var(--ink,#111);padding:7px 9px;cursor:pointer;min-width:0;font-size:13px}
.mtp-radios label:has(input:checked){border-color:var(--blue,#055dff);box-shadow:3px 3px 0 var(--blue,#055dff)}
.mtp-radios input{margin-top:2px;flex:none}.mtp-radios b{display:block}
.mtp-pc{display:block;font-size:12px;opacity:.8}
.mtp-adv>summary{cursor:pointer;font-weight:700;padding:4px 0}
.mtp-note{font-size:12px;opacity:.85;margin:0}
.mtp-warn{font-size:13px;border:2px solid var(--ink,#111);border-left-width:6px;padding:6px 8px;margin:0}
.mtp-stage{position:relative;border:2px solid var(--ink,#111);background:#111;max-width:100%;overflow:hidden;touch-action:none}
.mtp-stage canvas{display:block;width:100%;height:auto;cursor:crosshair}
.mtp-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.mtp-list li{display:flex;flex-wrap:wrap;gap:6px;align-items:center;border:1px solid var(--ink,#111);padding:6px 8px;font-size:13px;min-width:0}
.mtp-list li>*{min-width:0}.mtp-list li b{overflow-wrap:anywhere}
.mtp-list li.is-struck .mtp-tx{text-decoration:line-through;opacity:.55}
.mtp-list input[type=text],.mtp-list textarea{flex:1 1 140px;min-width:0}
.mtp-svg{display:block;width:100%;max-width:420px;height:auto;border:2px solid var(--ink,#111);background:var(--white,#fff);touch-action:none}
.mtp-svg .ax{stroke:currentColor;opacity:.2}.mtp-svg .cv{fill:none;stroke:var(--blue,#055dff);stroke-width:2}.mtp-svg circle{fill:var(--blue,#055dff);stroke:var(--white,#fff);stroke-width:1.5;cursor:grab}
.mtp-wave{position:absolute;left:0;right:0;bottom:0;height:55%;pointer-events:none;opacity:.55}
.mtp-wave path{fill:currentColor}
.mtp-mark{position:absolute;top:0;width:12px;height:100%;margin-left:-6px;border:0;padding:0;background:none;cursor:pointer;z-index:3}
.mtp-mark::before{content:"";position:absolute;left:4px;top:0;width:4px;height:100%;background:var(--mk,#e5484d)}
.mtp-lane{position:relative;height:22px;border-bottom:1px solid rgba(127,127,127,.35)}
.mtp-lane .mtp-lname{position:absolute;left:0;top:0;bottom:0;width:var(--mt-off,150px);display:flex;align-items:center;padding:0 6px;font-size:12px;font-weight:700;box-sizing:border-box;overflow:hidden;white-space:nowrap}
.mtp-blk{position:absolute;top:2px;height:18px;border:2px solid var(--ink,#111);background:var(--pale,#e8efff);color:var(--ink,#111);font-size:11px;font-weight:700;padding:0 4px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;box-sizing:border-box;cursor:grab;touch-action:none}
.mtp-gtag{position:absolute;right:2px;top:1px;font-size:10px;font-style:normal;line-height:1;pointer-events:none}.mtp-gpick h4{margin:6px 0 2px;font-size:13px}.mtp-gpick{max-height:46vh;overflow:auto;border:1px solid var(--ink,#111);padding:4px 8px}
.mtp-blk.is-grp{background:repeating-linear-gradient(135deg,var(--pale,#e8efff) 0 6px,transparent 6px 12px)}
.mtp-blk .mtp-rs{position:absolute;right:0;top:0;bottom:0;width:8px;cursor:ew-resize;background:var(--blue,#055dff);opacity:.5}
.mtp-sm{font:700 10px/1 system-ui,sans-serif!important;min-width:18px}.mtp-sm.is-on{background:var(--blue,#055dff)!important;color:var(--on-blue,#fff)!important}
.mtp-vu{display:inline-flex;flex-direction:column;gap:2px;width:70px;vertical-align:middle}.mtp-vu i{display:block;height:5px;background:linear-gradient(90deg,#30a46c 0 70%,#f5a524 70% 88%,#e5484d 88%);clip-path:inset(0 calc(100% - var(--v,0%)) 0 0);border:1px solid var(--ink,#111)}
.mtp-bins{display:grid;gap:6px}.mtp-bins li{display:grid;grid-template-columns:auto 1fr;gap:6px}
.mtp-thumb{width:64px;height:40px;object-fit:cover;border:1px solid var(--ink,#111);background:#222;display:block}
.mtp-cells{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.mtp-mini{display:block;width:60px;height:34px;flex:none}
@media (max-width:520px){.mtp-grid{grid-template-columns:1fr}.mtp-actions{justify-content:stretch}.mtp-actions .button{flex:1 1 auto}}`;
        document.head.appendChild(st);
    }
    /** une petite fenêtre (par-dessus le montage) : {d, close, $} ; les couleurs : UI.colorField monté dans [data-mtp-color] */
    function dialog(title, bodyHtml, {onClose} = {}) {
        ensureCss();
        const d = document.createElement('dialog'); d.className = 'modal mtp-dlg'; d.dataset.ownClose = '1';
        d.innerHTML = `<div class="mtp-in"><div class="mtp-head"><h3>${esc(title)}</h3><button type="button" class="icon-button" data-mtp-x aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>${bodyHtml}</div>`;
        document.body.appendChild(d); mountColors(d);
        const close = () => { try { d.close(); } catch (_) {} };
        d.addEventListener('close', () => { onClose?.(); d.remove(); }); d.querySelector('[data-mtp-x]').addEventListener('click', close);
        d.showModal(); return {d, close, $: s => d.querySelector(s), $$: s => [...d.querySelectorAll(s)]};
    }
    function mountColors(box) {
        box.querySelectorAll('[data-mtp-color]').forEach(sl => {
            const f = UI()?.colorField?.({name: sl.dataset.mtpColor, value: sl.dataset.mtpValue || '#ffffff', compact: true});
            if (!f) { sl.innerHTML = `<input type="color" name="${esc(sl.dataset.mtpColor)}" value="${esc(sl.dataset.mtpValue || '#ffffff')}">`; if (sl.dataset.mtpK) sl.firstChild.dataset.mtpK = sl.dataset.mtpK; return; }
            if (sl.dataset.mtpK) f.input.dataset.mtpK = sl.dataset.mtpK; sl.replaceChildren(f);
        });
    }
    const colorSlot = (name, value, k = '') => `<span data-mtp-color="${esc(name)}" data-mtp-value="${esc(value)}" ${k ? `data-mtp-k="${esc(k)}"` : ''}></span>`;
    const rangeF = (k, label, min, max, step, v, unit = '') => `<label class="mtp-f"><span>${esc(T(label))}</span><input type="range" data-mtp-k="${esc(k)}" min="${min}" max="${max}" step="${step}" value="${esc(v)}"><output>${esc(fmtN(v))}${esc(unit)}</output></label>`;
    const tog = (k, label, on) => `<label class="ui-toggle"><input type="checkbox" data-mtp-k="${esc(k)}" ${on ? 'checked' : ''}><i></i>${esc(T(label))}</label>`;
    /** des choix empilés : [[valeur, titre, ✓ avantage, ✗ inconvénient]] */
    const radios = (name, list, cur, attr = 'data-mtp-k') => `<div class="mtp-radios" role="radiogroup">${list.map(([v, l, pro, con]) => `<label><input type="radio" name="${esc(name)}" ${attr}="${esc(name)}" value="${esc(v)}" ${String(cur) === String(v) ? 'checked' : ''}><span><b>${esc(T(l))}</b>${pro || con ? `<span class="mtp-pc">${pro ? `✓ ${esc(T(pro))}` : ''}${pro && con ? ' · ' : ''}${con ? `✗ ${esc(T(con))}` : ''}</span>` : ''}</span></label>`).join('')}</div>`;
    const adv = body => `<details class="mtp-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${body}</details>`;
    const sec = (k, title, body, open = false) => `<details class="h-mt-isec mtp-sec" data-mtp-sec="${k}" ${open ? 'open' : ''}><summary><b>${esc(T(title))}</b></summary>${body}</details>`;
    const btn = (k, label, extra = '') => `<button type="button" class="button small secondary" data-mtp-do="${esc(k)}" ${extra}>${esc(T(label))}</button>`;

    let C = null, D = null; // le contexte du montage ouvert (attach), sa fenêtre
    const api = {raw: false, prefs, savePrefs};
    const isVideo = (P, c) => P?.sources?.[c?.s]?.kind === 'video';

    /* ═════════ 11 📈 courbe de vitesse : les longueurs, places et vitesses du montage passent par elle (v3a gardé pour le reste) ═════════ */
    function wrapV3a() {
        const v = ext.montageV3a; if (!v || v.__pro) return !!v; v.__pro = true;
        const o = {clen: v.clen, local: v.local, rate: v.rate, avgSpeed: v.avgSpeed, ready: v.ready};
        const curved = c => !c?.freeze && Array.isArray(c?.scurve) && c.scurve.length > 1;
        v.clen = c => (curved(c) ? E().scurveLen(c) ?? o.clen(c) : o.clen(c));
        v.local = (c, dt) => (curved(c) ? E().scurveLocal(c, dt) ?? o.local(c, dt) : o.local(c, dt));
        v.rate = (c, local) => (curved(c) ? E().scurveRate(c, local) ?? o.rate(c, local) : o.rate(c, local));
        v.avgSpeed = c => (curved(c) ? (Number(c.to) - Number(c.from)) / Math.max(0.01, E().scurveLen(c) || 1) : o.avgSpeed(c));
        v.ready = async (P, ...a) => { await o.ready?.(P, ...a); await ext.montageProEdit?.readyRestore?.(P); }; // 🎞️ restauration préparée avant l'export
        return true;
    }
    if (!wrapV3a()) document.addEventListener('DOMContentLoaded', wrapV3a);

    /* ═════════ projet, ↶ ↷ ═════════ */
    api.clean = (P, d) => { E()?.projectClean(P, d); };
    api.snap = P => E().snap(P);
    api.history = () => E().makeHistory();

    /* ═════════ le rendu d'un morceau : miroir, couleurs, masque dessiné, visages (après le fond vert) ═════════ */
    const work = new Map(); // id du morceau → {cv, g}
    const lutMem = new WeakMap();
    const groupOf = (P, c) => (c.grp ? (P.groups || []).find(g => g.id === c.grp) : null);
    function lutsFor(c, grp) {
        const k = JSON.stringify([c.pc || null, grp?.pc || null]), hit = lutMem.get(c); if (hit?.k === k) return hit.v;
        const v = E().chainLuts(E().colorLuts(c.pc), E().colorLuts(grp?.pc)); lutMem.set(c, {k, v}); return v;
    }
    api.wants = (c, P) => !!(c.mirror || c.pc || c.pmask?.on || c.faces?.on || (c.grp && groupOf(P, c)) || (c.restore?.on && ext.montageProEdit?.restoredFrame));
    function workCv(id, w, h) { let e = work.get(id); if (!e) { const cv = document.createElement('canvas'); e = {cv, g: cv.getContext('2d', {willReadFrequently: true})}; work.set(id, e); if (work.size > 24) work.delete(work.keys().next().value); } if (e.cv.width !== w || e.cv.height !== h) { e.cv.width = w; e.cv.height = h; } return e; }
    api.prep = (src, vw, vh, c, P, local, out) => {
        const grp = groupOf(P, c), rf = c.restore?.on ? ext.montageProEdit?.restoredFrame?.(P, c, local) : null;
        if (rf) { src = rf; }
        const mi = c.mirror || grp?.mirror, luts = api.raw ? null : lutsFor(c, grp), pm = c.pmask?.on ? c.pmask : null, fa = c.faces?.on ? c.faces : null;
        if (!mi && !luts && !pm && !fa && !rf) return null;
        const lim = out === 'preview' ? 1280 : 2400, k = Math.min(1, lim / Math.max(vw, vh)), w = Math.max(2, Math.round(vw * k)), h = Math.max(2, Math.round(vh * k)), {cv, g} = workCv(c.id, w, h);
        g.save(); g.clearRect(0, 0, w, h); if (mi) { g.translate(mi.h ? w : 0, mi.v ? h : 0); g.scale(mi.h ? -1 : 1, mi.v ? -1 : 1); }
        try { g.drawImage(src, 0, 0, w, h); } catch (_) { g.restore(); return null; } g.restore();
        if (luts) { try { const im = g.getImageData(0, 0, w, h); E().applyLuts(im.data, luts); g.putImageData(im, 0, 0); } catch (_) { /* image d'une autre origine : sans couleurs */ } }
        if (pm) applyPmask(cv, g, w, h, pm, local);
        if (fa) applyFaces(cv, g, w, h, fa, local);
        return {canvas: cv, w, h};
    };
    const tmpCv = () => { const cv = document.createElement('canvas'); return {cv, g: cv.getContext('2d')}; };
    let T1 = null, T2 = null;
    /** un effet (flou, pixels, garder, cacher) posé dans une forme : shape(g) trace la forme (en pixels de l'image) */
    function effectIn(cv, g, w, h, shape, mode, amt, feather, invert = false) {
        T1 = T1 || tmpCv(); T2 = T2 || tmpCv(); [T1, T2].forEach(t => { if (t.cv.width !== w || t.cv.height !== h) { t.cv.width = w; t.cv.height = h; } });
        const m = T1.g; m.save(); m.clearRect(0, 0, w, h); m.filter = feather > 0.5 ? `blur(${feather.toFixed(1)}px)` : 'none'; m.fillStyle = '#fff'; m.beginPath(); shape(m); m.fill(); m.restore();
        if (invert) { m.save(); m.globalCompositeOperation = 'xor'; m.fillStyle = '#fff'; m.fillRect(0, 0, w, h); m.restore(); }
        const x = T2.g; x.save(); x.clearRect(0, 0, w, h);
        if (mode === 'keep') { g.save(); g.globalCompositeOperation = 'destination-in'; g.drawImage(T1.cv, 0, 0); g.restore(); x.restore(); return; }
        if (mode === 'hide') { g.save(); g.globalCompositeOperation = 'destination-out'; g.drawImage(T1.cv, 0, 0); g.restore(); x.restore(); return; }
        if (mode === 'pixel') { const s = Math.max(2, Math.round(amt)), sw = Math.max(1, Math.round(w / s)), sh = Math.max(1, Math.round(h / s)); x.imageSmoothingEnabled = false; x.drawImage(cv, 0, 0, sw, sh); x.drawImage(T2.cv, 0, 0, sw, sh, 0, 0, w, h); }
        else { x.filter = `blur(${Math.max(1, amt * Math.max(w, h) / 900).toFixed(1)}px)`; x.drawImage(cv, 0, 0); x.filter = 'none'; }
        x.globalCompositeOperation = 'destination-in'; x.drawImage(T1.cv, 0, 0); x.restore();
        g.drawImage(T2.cv, 0, 0);
    }
    function applyPmask(cv, g, w, h, m, local) {
        const pts = E().pmaskAt(m, local); if (pts.length < 3) return;
        effectIn(cv, g, w, h, x => { pts.forEach(([px, py], i) => (i ? x.lineTo(px / 100 * w, py / 100 * h) : x.moveTo(px / 100 * w, py / 100 * h))); x.closePath(); }, m.mode, m.amt, m.feather / 100 * Math.min(w, h), !!m.invert);
    }
    function applyFaces(cv, g, w, h, f, local) {
        const boxes = f.boxes.map(b => E().faceAt(b, local)).filter(Boolean); if (!boxes.length) return; // un visage hors de l'image à ce moment-là : rien
        effectIn(cv, g, w, h, x => boxes.forEach(b => { x.moveTo((b.x + b.w) / 100 * w, (b.y + b.h / 2) / 100 * h); x.ellipse((b.x + b.w / 2) / 100 * w, (b.y + b.h / 2) / 100 * h, b.w / 200 * w, b.h / 200 * h, 0, 0, Math.PI * 2); }), f.pixel ? 'pixel' : 'blur', f.amt, Math.min(w, h) * 0.02);
    }

    /* ═════════ 3 🎚️ calques de réglage (sur tout ce qui est dessous : les vidéos ; les titres restent nets, dessinés après) ═════════ */
    let AJ = null;
    api.afterVideo = (g, W, H, tt, P) => {
        if (api.raw) return; const list = E().adjActive(P.adj, tt); if (!list.length) return;
        AJ = AJ || tmpCv(); if (AJ.cv.width !== W || AJ.cv.height !== H) { AJ.cv.width = W; AJ.cv.height = H; }
        for (const a of list) {
            const x = AJ.g, f = E().adjFilter(a), bl = a.blur > 0 ? ` blur(${(a.blur * Math.max(W, H) / 1280).toFixed(1)}px)` : '';
            x.save(); x.clearRect(0, 0, W, H); x.filter = (f + bl).trim() || 'none'; x.drawImage(g.canvas, 0, 0); x.restore();
            if (a.pc) { const L = E().colorLuts(a.pc); try { const im = x.getImageData(0, 0, W, H); E().applyLuts(im.data, L); x.putImageData(im, 0, 0); } catch (_) {} }
            if (a.old > 0) { const vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) / 2); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(20,10,0,${(0.65 * a.old).toFixed(2)})`); x.fillStyle = vg; x.fillRect(0, 0, W, H); }
            const fade = Math.min(1, (tt - a.at) / 0.3, (a.at + a.dur - tt) / 0.3);
            g.save(); g.globalAlpha = clamp(a.amt * fade, 0, 1); g.drawImage(AJ.cv, 0, 0); g.restore();
        }
    };

    /* ═════════ 4 ↔️ avant / après · 5 🔲 grilles et zones de sécurité (aperçu seulement : jamais dans le fichier) ═════════ */
    let BA = null;
    api.overlay = (g, W, H, tt, P, repaintRaw) => {
        const pf = prefs();
        if (pf.compare && repaintRaw) {
            BA = BA || tmpCv(); if (BA.cv.width !== W || BA.cv.height !== H) { BA.cv.width = W; BA.cv.height = H; }
            BA.g.clearRect(0, 0, W, H); BA.g.drawImage(g.canvas, 0, 0); // l'après (réglé)
            api.raw = true; try { repaintRaw(); } finally { api.raw = false; } // l'avant : sans couleurs ni courbes
            const x = Math.round(pf.split * W); g.save(); g.drawImage(BA.cv, x, 0, W - x, H, x, 0, W - x, H);
            g.fillStyle = '#fff'; g.fillRect(x - 1, 0, 2, H); g.fillStyle = 'rgba(0,0,0,.55)'; const fs = Math.max(11, Math.round(H / 30)); g.font = `700 ${fs}px system-ui,sans-serif`;
            const lb = (s, xx, al) => { g.textAlign = al; const tw = g.measureText(s).width; g.fillRect(al === 'left' ? xx : xx - tw - 12, 8, tw + 12, fs + 8); g.fillStyle = '#fff'; g.fillText(s, al === 'left' ? xx + 6 : xx - 6, 8 + fs); g.fillStyle = 'rgba(0,0,0,.55)'; };
            lb(T('Avant'), x - 8, 'right'); lb(T('Après'), x + 8, 'left');
            g.beginPath(); g.arc(x, H / 2, Math.max(8, H / 40), 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.restore();
        }
        if (pf.grid || pf.safe) {
            g.save(); g.lineWidth = Math.max(1, W / 900); g.strokeStyle = 'rgba(255,255,255,.75)'; g.setLineDash([]);
            E().gridLines(W, H, pf.grid).forEach(([a, b, c2, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); });
            g.setLineDash([Math.max(4, W / 160), Math.max(4, W / 160)]);
            E().safeZones(W, H, pf.safe).forEach(z => { g.strokeStyle = z.k === 'frame' ? 'rgba(5,93,255,.95)' : z.k === 'action' ? 'rgba(255,255,255,.7)' : 'rgba(255,200,0,.95)'; g.strokeRect(z.x, z.y, z.w, z.h); });
            g.restore();
        }
    };
    api.overlayOn = () => { const p = prefs(); return !!(p.compare || p.grid || p.safe); };

    /* ═════════ 10 🏷️ bandeaux nom (le dessin des bandeaux du Studio d'animation, styles LOWER_STYLES) ═════════ */
    api.drawLower = (g, W, H, x, local) => {
        const V = ext.v3aEngine, L = x.lower || {}, an = V ? V.lowerAnim(clamp(local / Math.max(0.1, x.dur), 0, 1), x.dur) : {x: 0, a: 1, reveal: 1};
        const [name, sub = ''] = String(x.text || '').split('\n'), ns = Math.max(8, Math.round(H * clamp((x.size || 5) / 100, 0.02, 0.15))), ss = Math.round(ns * 0.62), pad = ns * 0.5, font = x.font || 'system-ui, sans-serif';
        g.save(); g.font = `700 ${ns}px ${font}`; const nw = g.measureText(name).width; g.font = `500 ${ss}px ${font}`; const sw = sub ? g.measureText(sub).width : 0;
        const bw = Math.max(nw, sw) + pad * 2, bh = ns * 1.3 + (sub ? ss * 1.5 : 0) + pad * 0.6, X = clamp((x.x ?? 6) / 100, -1, 2) * W + an.x * W, Y = clamp((x.y ?? 80) / 100, -1, 2) * H - bh / 2;
        const acc = L.accent || '#055dff', bg = L.bg || '#111111', col = x.color || '#ffffff', st = L.style || 'band';
        g.globalAlpha *= an.a; g.beginPath(); g.rect(X - pad, Y - pad, (bw + pad * 2) * an.reveal, bh + pad * 2); g.clip();
        if (st === 'band') { g.fillStyle = acc; g.fillRect(X, Y, bw, bh); }
        else if (st === 'box') { g.fillStyle = bg; g.fillRect(X, Y, bw, bh); g.strokeStyle = acc; g.lineWidth = Math.max(2, ns * 0.08); g.strokeRect(X, Y, bw, bh); }
        else if (st === 'split') { g.fillStyle = acc; g.fillRect(X, Y, bw, ns * 1.3 + pad * 0.3); if (sub) { g.fillStyle = bg; g.fillRect(X, Y + ns * 1.3 + pad * 0.3, bw, bh - ns * 1.3 - pad * 0.3); } }
        else { g.fillStyle = acc; g.fillRect(X, Y, Math.max(3, ns * 0.14), bh); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = ns * 0.3; }
        g.fillStyle = col; g.textBaseline = 'middle'; g.textAlign = 'left'; const tx0 = X + pad + (st === 'line' ? ns * 0.2 : 0);
        g.font = `700 ${ns}px ${font}`; g.fillText(name, tx0, Y + pad * 0.3 + ns * 0.65);
        if (sub) { g.font = `500 ${ss}px ${font}`; g.globalAlpha *= 0.92; g.fillText(sub, tx0, Y + pad * 0.3 + ns * 1.3 + ss * 0.7); }
        g.restore();
    };

    /* ═════════ 12 🎛️ égaliseur · 13 🔈 panoramique, solo, muet · 14 📶 vumètres ═════════ */
    /** après le volume d'un morceau : 5 filtres puis le panoramique, avant le mélange */
    api.audioChain = (ctx, gain, master) => {
        try {
            const bands = E().EQ_BANDS.map(b => { const f = ctx.createBiquadFilter(); f.type = b.type; f.frequency.value = b.f; f.Q.value = b.q; f.gain.value = 0; return f; });
            const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
            let n = gain; bands.forEach(f => { n.connect(f); n = f; }); if (pan) { n.connect(pan); n = pan; } n.connect(master);
            return {bands, pan, sig: ''};
        } catch (_) { gain.connect(master); return null; }
    };
    /** à chaque calage : les réglages de l'égaliseur du morceau, le panoramique de sa piste ; renvoie le facteur solo / muet */
    api.audioSync = (pro, P, c, trackId) => {
        if (!pro) return 1; const main = P.tracks.find(t => t.kind === 'main')?.id, mix = E().trackMix(P.tracks, trackId || main), eq = c.eq?.on !== false ? E().eqClean(c.eq) : null;
        const sig = JSON.stringify([eq?.bands || 0, mix.pan]);
        if (pro.sig !== sig) { pro.sig = sig; pro.bands.forEach((f, i) => { const b = eq?.bands?.[i]; f.gain.value = b ? b.g : 0; if (b) { f.frequency.value = b.f; f.Q.value = b.q; } }); if (pro.pan) pro.pan.pan.value = mix.pan; }
        return mix.gain;
    };
    let meterNodes = null, vuRaf = 0;
    api.meter = (ctx, node) => {
        try { const sp = ctx.createChannelSplitter(2), an = [ctx.createAnalyser(), ctx.createAnalyser()]; an.forEach(a => { a.fftSize = 1024; }); node.connect(sp); sp.connect(an[0], 0); sp.connect(an[1], 1); meterNodes = {an, buf: new Float32Array(1024)}; startVu(); } catch (_) { meterNodes = null; }
    };
    const vuLevels = () => { if (!meterNodes) return [0, 0]; return meterNodes.an.map(a => { a.getFloatTimeDomainData(meterNodes.buf); let m = 0; for (const v of meterNodes.buf) m = Math.max(m, Math.abs(v)); return m; }); };
    function startVu() {
        cancelAnimationFrame(vuRaf);
        const loop = () => {
            const els = document.querySelectorAll('[data-mtp-vu] i'); if (!els.length || !D?.open) { vuRaf = 0; return; }
            const on = C?.eng?.playing, L = on ? vuLevels() : [0, 0];
            els.forEach((el, i) => { const db = L[i % 2] > 0 ? 20 * Math.log10(L[i % 2]) : -60; el.style.setProperty('--v', `${clamp((db + 60) / 60 * 100, 0, 100).toFixed(1)}%`); el.parentElement.title = on ? `${Math.round(db)} dB` : ''; });
            vuRaf = requestAnimationFrame(loop);
        };
        vuRaf = requestAnimationFrame(loop);
    }

    /* ═════════ 14 📶 la forme du son sous les morceaux (calculée une fois par rush, gardée sur cet ordinateur) ═════════ */
    const WAVE_RATE = 50, waves = new Map(), WCACHE = 'lcnda-montage-ondes';
    async function waveOf(src) {
        if (waves.has(src)) return waves.get(src); const ent = {pk: null}; waves.set(src, ent);
        const key = new URL(`${WCACHE}/${encodeURIComponent(src)}`, location.href).href;
        try { if (root.caches) { const c = await caches.open(WCACHE), r = await c.match(key); if (r) { ent.pk = new Float32Array(new Uint8Array(await r.arrayBuffer())).map(v => v / 255); paintWaves(); return ent; } } } catch (_) {}
        try {
            const res = await fetch(src, {credentials: 'same-origin'}); const len = Number(res.headers.get('content-length')) || 0; if (len > 400 * 1048576) return ent; // trop gros : pas de forme d'onde
            const ab = await res.arrayBuffer(), OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext, b = await new OAC(1, 1, 8000).decodeAudioData(ab);
            if (b.duration > 3 * 3600) return ent; const x = b.getChannelData(0); ent.pk = E().peaks(x, Math.max(1, Math.round(b.duration * WAVE_RATE)));
            try { if (root.caches) { const c = await caches.open(WCACHE); await c.put(key, new Response(Uint8Array.from(ent.pk, v => Math.round(v * 255)))); } } catch (_) {}
            paintWaves();
        } catch (_) { /* sans son, ou illisible : pas de forme */ }
        return ent;
    }
    /** la forme arrivée : posée dans les morceaux déjà dessinés, sans redessiner la frise (le focus et un double-clic en cours restent) */
    function paintWaves() {
        if (!C || !D) return; const P = C.P, pxs = Number(C.pxs?.()) || 0; if (!pxs) return;
        D.querySelectorAll('[data-mt-clip]').forEach(el => {
            if (el.querySelector('.mtp-wave')) return; const [tr, id] = String(el.dataset.mtClip).split(':'); const c = Array.isArray(P[tr]) ? P[tr].find(x => String(x.id) === id) : null; if (!c) return;
            const len = (parseFloat(el.style.width) || el.offsetWidth) / pxs, h = waveHtml(tr, c, len, pxs, P); if (h) el.insertAdjacentHTML('beforeend', h);
        });
    }
    const multiOf = (P, c) => (c?.grp ? (P.groups || []).find(g => g.id === c.grp && g.multi) : null);
    api.tlClip = (tr, c, len, pxs, P) => { const g = multiOf(P, c); return (g ? `<i class="mtp-gtag" aria-hidden="true" title="📦 ${esc(g.name)}">📦</i>` : '') + waveHtml(tr, c, len, pxs, P); };
    const waveHtml = (tr, c, len, pxs, P) => {
        if (tr === 'texts') return ''; const so = P.sources[c.s]; if (!so || so.kind === 'image') return '';
        const ent = waves.get(so.src); if (!ent) { waveOf(so.src); return ''; } if (!ent.pk) return '';
        const w = Math.max(6, len * pxs), n = Math.max(2, Math.min(600, Math.round(w / 2))), sp = Math.max(0.01, (Number(c.to) - Number(c.from)) / Math.max(0.01, len)), pk = E().peaksSlice(ent.pk, WAVE_RATE, Number(c.from), Number(c.from) + len * sp, n);
        let d = `M0 50`; for (let i = 0; i < n; i++) d += `L${(i / (n - 1) * 100).toFixed(2)} ${(50 - pk[i] * 48).toFixed(1)}`; for (let i = n - 1; i >= 0; i--) d += `L${(i / (n - 1) * 100).toFixed(2)} ${(50 + pk[i] * 48).toFixed(1)}`;
        return `<svg class="mtp-wave" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}Z"/></svg>`;
    };

    /* ═════════ la frise : marqueurs (règle), calques de réglage et séquences (bandes), solo / muet (pistes) ═════════ */
    api.tlRuler = (P, OFF, pxs) => (P.markers || []).map(m => `<button type="button" class="mtp-mark" style="left:${OFF + m.t * pxs}px;--mk:${esc(m.color)}" data-mtp-mark="${esc(m.id)}" title="🔖 ${esc(m.note || T('Marqueur'))} (${fmtT(m.t)})" aria-label="${esc(T('Marqueur'))} ${fmtT(m.t)}"></button>`).join('');
    api.tlLanes = (P, OFF, pxs) => {
        const out = [];
        if ((P.adj || []).length) out.push(`<div class="mtp-lane" data-mtp-lane="adj"><span class="mtp-lname">🎚️ ${esc(T('Réglages'))}</span>${P.adj.map(a => `<span class="mtp-blk" role="button" tabindex="0" style="left:${OFF + a.at * pxs}px;width:${Math.max(10, a.dur * pxs)}px" data-mtp-adj="${esc(a.id)}" title="${esc(a.name || T('Calque de réglage'))} · ${fmtT(a.at)} → ${fmtT(a.at + a.dur)}">${a.off ? '🙈 ' : ''}${esc(a.name || T('Calque de réglage'))}<i class="mtp-rs" data-mtp-rs></i></span>`).join('')}</div>`);
        if ((P.groups || []).length && C) { // une ligne ; deux groupes l'un sur l'autre (pistes différentes) : une ligne de plus
            const L = C.layoutV1(P), rows = [], all = P.groups.map(g => ({g, s: E().groupSpan(P, g.id, L), n: E().groupMembers(P, g.id).length})).filter(x => x.s).sort((x, y) => x.s.a - y.s.a);
            all.forEach(x => { let r = rows.find(q => q.at(-1).s.b <= x.s.a + 1e-6); if (!r) rows.push(r = []); r.push(x); });
            rows.forEach((r, k) => out.push(`<div class="mtp-lane" data-mtp-lane="grp"><span class="mtp-lname">${k ? '' : `📦 ${esc(T('Séquences'))}`}</span>${r.map(({g, s, n}) => `<span class="mtp-blk is-grp" role="button" tabindex="0" style="left:${OFF + s.a * pxs}px;width:${Math.max(10, (s.b - s.a) * pxs)}px" data-mtp-grp="${esc(g.id)}" title="📦 ${esc(g.name)} · ${n}">📦 ${esc(g.name)}</span>`).join('')}</div>`)); }
        return out.join('');
    };
    /** à chaque dessin de la frise (heritage-studio-av.js) : les groupes de plusieurs pistes gardent leurs places entre eux */
    api.follow = P => { if ((P.groups || []).some(g => g.multi) && ext.montageAV?.layoutV1) E().followGroups(P, ext.montageAV.layoutV1(P)); };
    api.repane = () => { if (D?.open) C?.redraw(true); };
    api.laneBtns = tr => (['main', 'v', 'a'].includes(tr.kind) ? `<button type="button" class="mtp-sm ${tr.solo ? 'is-on' : ''}" data-mtp-solo="${esc(tr.id)}" title="${esc(T('Solo : n’écouter que cette piste'))}" aria-pressed="${!!tr.solo}">S</button><button type="button" class="mtp-sm ${tr.mute ? 'is-on' : ''}" data-mtp-mute="${esc(tr.id)}" title="${esc(T('Muet : couper le son de cette piste'))}" aria-pressed="${!!tr.mute}">M</button>` : '');

    /* ═════════ le panneau 🎯 Élément ═════════ */
    const curveSvg = (pts, ch) => { const L = E().curveLut(pts), col = {l: 'currentColor', r: '#e5484d', g: '#30a46c', b: '#055dff'}[ch];
        return `<svg class="mtp-svg" viewBox="-6 -6 268 268" data-mtp-curve="${ch}" role="img" aria-label="${esc(T('Courbe'))}"><path class="ax" d="M0 64H256M0 128H256M0 192H256M64 0V256M128 0V256M192 0V256" fill="none"/><path class="ax" d="M0 256L256 0" fill="none"/><path class="cv" style="stroke:${col}" d="M${[...L].map((v, i) => `${i} ${255 - v}`).join('L')}"/>${(E().curveClean(pts) || [[0, 0], [255, 255]]).map(([x, y], i) => `<circle cx="${x}" cy="${255 - y}" r="7" data-mtp-pt="${i}"/>`).join('')}</svg>`; };
    const speedSvg = sc => { const p = E().scurveClean(sc) || [{u: 0, v: 1}, {u: 1, v: 1}], y = v => 100 - Math.log(v / 0.1) / Math.log(100) * 100;
        return `<svg class="mtp-svg" viewBox="-4 -4 208 108" role="img" aria-label="${esc(T('Courbe de vitesse'))}"><path class="ax" d="M0 ${y(1).toFixed(1)}H200" fill="none"/><path class="cv" d="M${p.map(q => `${(q.u * 200).toFixed(1)} ${y(q.v).toFixed(1)}`).join('L')}"/>${p.map(q => `<circle cx="${(q.u * 200).toFixed(1)}" cy="${y(q.v).toFixed(1)}" r="4"/>`).join('')}</svg>`; };
    const eqSvg = eq => { const cv = E().eqCurve(eq, 80), y = db => 50 - db / 18 * 46;
        return `<svg class="mtp-svg" viewBox="0 0 300 100" role="img" aria-label="${esc(T('Courbe de l’égaliseur'))}"><path class="ax" d="M0 50H300M0 ${y(12)}H300M0 ${y(-12)}H300" fill="none"/><path class="cv" d="M${cv.map(([f, db], i) => `${(i / (cv.length - 1) * 300).toFixed(1)} ${y(db).toFixed(1)}`).join('L')}"/></svg>`; };
    let curveCh = 'l';
    api.paneHtml = (c, P, track, img) => {
        if (!c) return ''; const out = [], video = isVideo(P, c);
        if (track === 'texts') {
            if (!c.lower) return '';
            const L = c.lower;
            return sec('lower', '🏷️ Bandeau nom', `${radios('lower.style', E() && ext.v3aEngine ? ext.v3aEngine.LOWER_STYLES.map(([k, l]) => [k, l]) : [['band', 'Bande pleine']], L.style || 'band')}
                <div class="mtp-row"><span>${esc(T('Couleur du bandeau'))}</span>${colorSlot('lower.accent', L.accent || '#055dff', 'lower.accent')}<span>${esc(T('Fond'))}</span>${colorSlot('lower.bg', L.bg || '#111111', 'lower.bg')}</div>
                <p class="mtp-note">${esc(T('1re ligne du texte : le nom ; 2e ligne : les années et le métier.'))}</p>`, true);
        }
        if (track === 'v1' || track === 'v2') {
            const pc = c.pc || {}, cur = pc.curves?.[curveCh];
            out.push(sec('color', '〰️ Courbes, blanc et exposition', `<div class="mtp-row">${btn('pick', '⚪ Pipette : clique ce qui doit être blanc')}${btn('wbreset', '↺ Blanc comme avant')}</div>
                ${rangeF('pc.exp', 'Exposition (diaphragmes)', -3, 3, 0.05, pc.exp || 0)}${rangeF('pc.tint', 'Teinte (vert ↔ magenta)', -1, 1, 0.02, pc.tint || 0)}
                <p class="mtp-note">${esc(T('Tire les points de la courbe ; double-clic sur la courbe : un point de plus ; double-clic sur un point : l’enlever.'))}</p>
                ${radios('curvech', [['l', 'Luminosité'], ['r', 'Rouge'], ['g', 'Vert'], ['b', 'Bleu']], curveCh, 'data-mtp-ch')}
                ${curveSvg(cur, curveCh)}
                <div class="mtp-row">${btn('curvereset', '↺ Courbe droite')}${btn('pcreset', '↺ Tout remettre')}</div>
                <p class="mtp-pc">✓ ${esc(T('le réglage le plus précis'))} · ✗ ${esc(T('demande un peu d’habitude'))}</p>`, !!c.pc));
            out.push(sec('mirror', '🪞 Miroir', `${tog('mirror.h', '↔ Retourner de gauche à droite', c.mirror?.h)}${tog('mirror.v', '↕ Retourner de haut en bas', c.mirror?.v)}`, !!c.mirror));
            const pm = c.pmask;
            out.push(sec('pmask', '✏️ Masque dessiné', `${pm ? tog('pmask.on', 'Masque allumé', pm.on) : ''}<div class="mtp-row">${btn('pmdraw', pm ? '✏️ Redessiner le masque…' : '✏️ Dessiner un masque…')}${pm ? btn('pmdel', '🗑 Enlever le masque') : ''}</div>
                ${pm ? `<div class="mtp-grid"><label class="mtp-f"><span>${esc(T('Effet'))}</span><select data-mtp-k="pmask.mode">${E().PMASK_MODES.map(([k, l]) => `<option value="${k}" ${pm.mode === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>${rangeF('pmask.feather', 'Bord adouci', 0, 40, 1, pm.feather, ' %')}${['blur', 'pixel'].includes(pm.mode) ? rangeF('pmask.amt', 'Force', 1, 60, 1, pm.amt) : ''}</div>
                ${adv(`${tog('pmask.invert', 'Inverser (l’effet autour de la forme)', pm.invert)}<p class="mtp-note">${esc(T('{n} formes clés. Dessine à un autre moment et choisis « Garder aussi cette forme ici » : la forme se déforme de l’une à l’autre.', {n: pm.kf?.length || 0}))}</p>${video ? `<div class="mtp-row">${btn('pmtrack', '🎯 Le masque suit ce qui bouge')}${pm.track?.length ? btn('pmuntrack', '✕ Ne plus suivre') : ''}</div>` : ''}`)}` : `<p class="mtp-note">${esc(T('À main levée ou point par point : pour isoler n’importe quelle forme.'))}</p>`}`, !!pm));
            out.push(sec('faces', '🙈 Visages floutés', `<p class="mtp-note">${esc(T('L’ordinateur propose où sont les visages ; rien ne part sur Internet, et l’outil ne reconnaît personne.'))}</p><div class="mtp-row">${btn('faces', c.faces ? '🙈 Revoir les visages…' : '🙈 Flouter des visages…')}${c.faces ? btn('facesdel', '🗑 Enlever le flou') : ''}</div>${c.faces ? `${tog('faces.on', 'Flou allumé', c.faces.on)}${rangeF('faces.amt', 'Force du flou', 2, 60, 1, c.faces.amt)}<p class="mtp-warn">⚠️ ${esc(T('Vérifie toujours toute la vidéo : un visage peut être oublié.'))}</p>` : ''}`, !!c.faces));
            if (track === 'v1') out.push(sec('slip', '✂️ Glisse et roulement', `<p class="mtp-note">${esc(T('Slip : le contenu glisse, le morceau reste en place. Slide : le morceau se déplace entre ses voisins. Roll : la coupe avec le morceau d’avant se déplace.'))}</p>
                ${['slip', 'slide', 'roll'].map(k => `<div class="mtp-row"><b style="min-width:4.5em">${esc(T({slip: 'Slip', slide: 'Slide', roll: 'Roll'}[k]))}</b>${btn(`${k}:-10`, '«')}${btn(`${k}:-1`, '‹')}${btn(`${k}:1`, '›')}${btn(`${k}:10`, '»')}</div>`).join('')}
                ${adv(radios('slipStep', [['frame', 'Pas : une image', 'précis', 'lent pour un grand déplacement'], ['tenth', 'Pas : 0,1 s', '', ''], ['half', 'Pas : 0,5 s', 'rapide', 'moins précis']], prefs().slipStep, 'data-mtp-pref'))}`));
        }
        if (!img && (track === 'v1' || track === 'v2' || track === 'audio')) {
            const sc = E().scurveClean(c.scurve), pre = sc ? (Object.entries(E().SPEED_PRESETS).find(([, v]) => JSON.stringify(v) === JSON.stringify(sc.map(q => [q.u, q.v])))?.[0] || 'custom') : '';
            out.push(sec('scurve', '📈 Courbe de vitesse', `<label class="mtp-f"><span>${esc(T('Forme'))}</span><select data-mtp-k="scurve">${[['', 'Aucune (vitesse simple)'], ...E().SPEED_LIST, ...(pre === 'custom' ? [['custom', 'À ma façon']] : [])].map(([k, l]) => `<option value="${k}" ${pre === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                ${sc ? `${speedSvg(sc)}${adv(`<ol class="mtp-list">${sc.map((q, i) => `<li><span>${esc(T('Point {n}', {n: i + 1}))}</span>${rangeF(`sc.${i}.v`, 'Vitesse', 0.1, 4, 0.05, q.v, ' ×')}${i && i < sc.length - 1 ? rangeF(`sc.${i}.u`, 'Place dans le morceau', 1, 99, 1, Math.round(q.u * 100), ' %') : ''}</li>`).join('')}</ol>`)}<p class="mtp-note">${esc(T('Le son suit la vitesse (sa hauteur reste juste si « garder la hauteur » est coché dans Vitesse).'))}</p>` : ''}`, !!sc));
            const eq = c.eq || null, bands = (E().eqClean({...(eq || {}), bands: eq?.bands || [], keep: true}) || {bands: E().EQ_BANDS.map(b => ({...b, g: 0}))}).bands;
            out.push(sec('eq', '🎛️ Égaliseur', `${tog('eq.on', 'Égaliseur allumé', !!eq && eq.on !== false)}<div class="mtp-row">${E().EQ_LIST.map(([k, l]) => btn(`eqpre:${k}`, l)).join('')}${btn('eqreset', '↺ Plat')}</div>
                ${eqSvg({bands})}<div class="mtp-grid">${bands.map((b, i) => rangeF(`eq.${i}.g`, `${b.f >= 1000 ? `${fmtN(b.f / 1000)} kHz` : `${b.f} Hz`}`, -18, 18, 0.5, b.g, ' dB')).join('')}</div>
                ${adv(`<div class="mtp-grid">${bands.map((b, i) => `${rangeF(`eq.${i}.f`, T('Fréquence de la bande {n}', {n: i + 1}), 20, 20000, 10, b.f, ' Hz')}${b.type === 'peaking' ? rangeF(`eq.${i}.q`, T('Largeur (Q) de la bande {n}', {n: i + 1}), 0.2, 12, 0.1, b.q) : ''}`).join('')}</div>`)}
                <p class="mtp-pc">✓ ${esc(T('une voix plus claire'))} · ✗ ${esc(T('réservé aux curieux'))}</p>`, !!eq));
        }
        if ((track === 'v1' || track === 'v2') && video) out.push(ext.montageProEdit?.restoreHtml?.(c, P, {sec, radios, rangeF, tog, btn, adv}) || '');
        return out.join('');
    };

    /* ═════════ menus ═════════ */
    api.menu = kind => ({
        file: [['-'], ['pro:png', T('🖼️ Exporter l’image en cours (PNG)')], ['pro:seq', T('🖼️ Exporter une suite d’images (ZIP)…')], ['pro:fast', T('⚡ Export rapide…')]],
        edit: [['-'], ['pro:silences', T('🤫 Retirer les silences…')], ['pro:text', T('📝 Monter par le texte…')], ['pro:scenes', T('🎬 Détecter les changements de plan…')], ['pro:group', T('📦 Regrouper en séquence…')], ['pro:slip', T('✂️ Glisse et roulement (slip, slide, roll)')], ['-']],
        add: [['-'], ['pro:lower', T('🏷️ Bandeaux nom (depuis les fiches)…')], ['pro:mosaic', T('🖼️ Écran partagé, mosaïque…')], ['pro:adj', T('🎚️ Calque de réglage ici')], ['pro:marker', T('🔖 Marqueur ici'), 'M']],
        fx: [['-'], ['pro:color', T('〰️ Courbes, blanc et exposition')], ['pro:pmask', T('✏️ Masque dessiné…')], ['pro:faces', T('🙈 Flouter des visages…')], ['pro:mirror', T('🪞 Miroir (gauche ↔ droite)')], ['pro:restore', T('🎞️ Restaurer un film de famille')], ['pro:eq', T('🎛️ Égaliseur')], ['pro:mixer', T('🔈 Mixage : panoramique, solo, muet…')]],
        play: [['-'], ['pro:j', T('⏪ Reculer (J, plusieurs fois : plus vite)'), 'J'], ['pro:k', T('⏸ Arrêter (K)'), 'K'], ['pro:l', T('⏩ Avancer (L, plusieurs fois : plus vite)'), 'L'], ['-'], ['pro:mprev', T('🔖 Marqueur précédent')], ['pro:mnext', T('🔖 Marqueur suivant')], ['pro:markers', T('🔖 Les marqueurs et leurs notes…')]],
        view: [['-'], ['pro:compare', T('↔️ Avant / après (marche / arrêt)')], ['pro:grid', T('🔲 Grilles et zones de sécurité…')], ['pro:vu', T('📶 Vumètres (marche / arrêt)')], ['pro:bin', T('🗂️ Chutier (étiquettes, favoris)…')]],
    }[kind] || []);

    /* ═════════ les commandes ═════════ */
    const selPair = () => { const c = C?.selected(); return c ? [C.sel?.track, c] : [null, null]; };
    const needClip = (kinds = ['v1', 'v2']) => { const [tr, c] = selPair(); if (!c || !kinds.includes(tr)) { toast(T('Choisis d’abord un morceau sur la frise.'), 'error'); return null; } return c; };
    const ro = () => { if (kiosk()) { toast(T('Mode consultation : rien ne se modifie.'), 'error'); return true; } return false; };
    const openSec = k => { D.querySelector('[data-mt-tab="item"]')?.click(); setTimeout(() => { const s = D.querySelector(`[data-mtp-sec="${k}"]`); if (s) { s.open = true; s.scrollIntoView({block: 'nearest'}); } }, 30); };
    const frameDt = () => 1 / (ext.montagePrefs?.().fps || 30);
    api.cmd = async (k, b) => {
        if (!C) return;
        const P = C.P, t = C.eng?.t || 0;
        if (k === 'png' || k === 'seq' || k === 'fast') return ext.montageProExport?.cmd(k, C);
        if (k === 'compare') { const v = savePrefs({compare: !prefs().compare}); C.eng?.redraw(); return toast(v.compare ? T('↔️ Avant / après : glisse le trait blanc sur l’image.') : T('Avant / après arrêté.')); }
        if (k === 'grid') return gridDialog();
        if (k === 'vu') { const v = savePrefs({vu: !prefs().vu}); placeVu(); return toast(v.vu ? T('📶 Vumètres affichés.') : T('Vumètres cachés.')); }
        if (k === 'j' || k === 'k' || k === 'l') return shuttleKey(k);
        if (k === 'mprev' || k === 'mnext') { const m = E().nextMarker(P.markers, t, k === 'mnext' ? 1 : -1); if (!m) return toast(T('Pas d’autre marqueur de ce côté.')); return C.eng.seek(m.t); }
        if (k === 'markers') return markersDialog();
        if (k === 'mixer') return mixerDialog();
        if (k === 'bin') return binDialog();
        if (ro()) return;
        if (k === 'marker') { const m = {id: C.nid('m'), t: Math.round(t * 1000) / 1000, note: '', color: E().MARK_COLORS[(P.markers || []).length % E().MARK_COLORS.length]}; P.markers = E().markersClean([...(P.markers || []), m]); await C.touch(0); C.undoable(T('🔖 Marqueur posé à {t}', {t: fmtT(t)})); return; }
        if (k === 'adj') { const a = {id: C.nid('adj'), at: Math.round(t * 100) / 100, dur: 5, name: T('Calque de réglage'), look: {sat: 0.8, contrast: 1.1}}; P.adj = E().adjClean([...(P.adj || []), a]); await C.touch(0); C.undoable(T('🎚️ Calque de réglage posé (5 s)')); return adjDialog(P.adj.at(-1).id); }
        if (k === 'lower') return lowerDialog();
        if (k === 'mosaic') return mosaicDialog();
        if (k === 'group') return groupMake();
        if (['silences', 'text', 'scenes'].includes(k)) return ext.montageProEdit?.cmd(k, C);
        if (k === 'restore') { if (!needClip()) return; return openSec('restore'); }
        if (k === 'color') { if (!needClip()) return; return openSec('color'); }
        if (k === 'eq') { if (!needClip(['v1', 'v2', 'audio'])) return; return openSec('eq'); }
        if (k === 'slip') { if (!needClip(['v1'])) return; return openSec('slip'); }
        if (k === 'mirror') { const c = needClip(); if (!c) return; c.mirror = c.mirror?.h ? E().mirrorClean({...c.mirror, h: false}) : {...(c.mirror || {}), h: true}; if (!c.mirror) delete c.mirror; await C.touch(0); C.undoable(T('🪞 Miroir')); return; }
        if (k === 'pmask') { const c = needClip(); if (!c) return; return maskDialog(c); }
        if (k === 'faces') { const c = needClip(); if (!c) return; return facesDialog(c); }
    };
    const pressMenu = cmd => D?.querySelector(`[data-mt-cmd="${cmd}"]`)?.click();

    /* ── 19 ⌨️ J K L : la navette (L = avancer, J = reculer ; plusieurs fois : 2×, 4×, 8× ; K = arrêter ; K tenu + J / L : une image) ── */
    let sh = {dir: 0, rate: 1}, shTimer = 0, kHeld = false, shBusy = false;
    function shuttleStop() { clearInterval(shTimer); shTimer = 0; sh = {dir: 0, rate: 1}; }
    function shuttleKey(k) {
        const eng = C?.eng; if (!eng) return;
        if (kHeld && (k === 'j' || k === 'l')) { shuttleStop(); eng.pause(); return eng.seek(Math.max(0, eng.t + (k === 'l' ? 1 : -1) * frameDt())); }
        sh = E().shuttle(sh, k); clearInterval(shTimer); shTimer = 0;
        const playBtn = D?.querySelector('[data-mt-play]');
        if (sh.dir === 0) { if (eng.playing || eng.starting) playBtn?.click(); return; }
        if (sh.dir === 1 && sh.rate === 1) { if (!eng.playing && !eng.starting) playBtn?.click(); return; }
        if (eng.playing || eng.starting) playBtn?.click();
        const step = 0.1;
        shTimer = setInterval(async () => { if (shBusy) return; shBusy = true; try { const nt = clamp(eng.t + sh.dir * sh.rate * step, 0, C.end()); await eng.seek(nt); if (nt <= 0 || nt >= C.end()) shuttleStop(); } finally { shBusy = false; } }, step * 1000);
        toast(`${sh.dir < 0 ? '⏪' : '⏩'} ${sh.rate}×`);
    }

    /* ── 13 🔈 mixage ── */
    function mixerDialog() {
        const P = C.P, list = P.tracks.filter(t => ['main', 'v', 'a'].includes(t.kind));
        const {d, $} = dialog(T('🔈 Mixage : panoramique, solo, muet'), `<p class="mtp-note">${esc(T('Solo : on n’entend que les pistes en solo. Muet : la piste se tait. Panoramique : à gauche ou à droite.'))}</p>
            <div class="mtp-row"><span>${esc(T('Niveau'))}</span><span class="mtp-vu" data-mtp-vu><i></i><i></i></span></div>
            <ul class="mtp-list">${list.map(t => `<li><b>${esc(t.name)}</b><button type="button" class="button small secondary mtp-sm ${t.solo ? 'is-on' : ''}" data-mtp-solo="${esc(t.id)}" aria-pressed="${!!t.solo}">S</button><button type="button" class="button small secondary mtp-sm ${t.mute ? 'is-on' : ''}" data-mtp-mute="${esc(t.id)}" aria-pressed="${!!t.mute}">M</button><label class="mtp-f"><span>${esc(T('Panoramique (gauche ↔ droite)'))}</span><input type="range" min="-1" max="1" step="0.05" value="${t.pan || 0}" data-mtp-pan="${esc(t.id)}"><output>${fmtN(t.pan || 0)}</output></label></li>`).join('')}</ul>
            <div class="mtp-actions"><button type="button" class="button small" data-mtp-x2>${esc(T('Fermer'))}</button></div>`);
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        d.addEventListener('click', e => { const b = e.target.closest('[data-mtp-solo],[data-mtp-mute]'); if (b) { toggleSM(b); } });
        d.addEventListener('input', e => { const r = e.target.closest('[data-mtp-pan]'); if (!r || ro()) return; const tr = P.tracks.find(x => x.id === r.dataset.mtpPan); if (!tr) return; tr.pan = Number(r.value); if (!tr.pan) delete tr.pan; r.nextElementSibling.textContent = fmtN(r.value); C.eng?.refresh(); });
        d.addEventListener('change', e => { if (e.target.closest('[data-mtp-pan]')) C.touch(0, false); });
        startVu();
    }
    function toggleSM(b) {
        if (ro()) return; const solo = b.hasAttribute('data-mtp-solo'), id = solo ? b.dataset.mtpSolo : b.dataset.mtpMute, tr = C.P.tracks.find(x => x.id === id); if (!tr) return;
        const k = solo ? 'solo' : 'mute'; tr[k] = !tr[k]; if (!tr[k]) delete tr[k];
        document.querySelectorAll(`[data-mtp-${k}="${CSS.escape(id)}"]`).forEach(x => { x.classList.toggle('is-on', !!tr[k]); x.setAttribute('aria-pressed', String(!!tr[k])); });
        C.touch(1, false); C.undoable(solo ? (tr.solo ? T('Solo : {n}', {n: tr.name}) : T('Solo arrêté : {n}', {n: tr.name})) : (tr.mute ? T('Muet : {n}', {n: tr.name}) : T('Son remis : {n}', {n: tr.name})));
    }

    /* ── 5 🔲 grilles et zones ── */
    function gridDialog() {
        const pf = prefs();
        const {d} = dialog(T('🔲 Grilles et zones de sécurité'), `<p class="mtp-note">${esc(T('Seulement sur l’aperçu : jamais dans la vidéo exportée.'))}</p>
            <b>${esc(T('Grille'))}</b>${radios('grid', [['', 'Aucune'], ['thirds', 'Tiers (règle des tiers)', 'cadrer harmonieusement', ''], ['center', 'Centre', 'aligner au milieu', ''], ['both', 'Tiers et centre', '', 'plus chargé']], pf.grid, 'data-mtp-pref')}
            <b>${esc(T('Zones de sécurité'))}</b>${radios('safe', [['', 'Aucune'], ['tv', 'Télévision (action 93 %, titres 90 %)', 'titres jamais rognés sur une télé', ''], ['phone', 'Téléphone 9:16 (vertical)', 'le cadre d’un réseau vertical, et la place des boutons', 'resserré']], pf.safe, 'data-mtp-pref')}
            <div class="mtp-actions"><button type="button" class="button small" data-mtp-x2>${esc(T('Fermer'))}</button></div>`);
        d.querySelector('[data-mtp-x2]').addEventListener('click', () => d.close());
        d.addEventListener('change', e => { const r = e.target.closest('[data-mtp-pref]'); if (!r) return; const old = prefs(); savePrefs({[r.name]: r.value}); C.eng?.redraw(); A().undoToast?.(T('Affichage changé'), {undo: () => { savePrefs({grid: old.grid, safe: old.safe}); C.eng?.redraw(); }}); });
    }
    function placeVu() {
        const tr = D?.querySelector('.h-mt-transport'); if (!tr) return; let el = tr.querySelector('[data-mtp-vu]');
        if (!prefs().vu) { el?.remove(); return; }
        if (!el) { tr.insertAdjacentHTML('beforeend', `<span class="mtp-vu" data-mtp-vu data-tb-label="${esc(T('Vumètres'))}" aria-hidden="true"><i></i><i></i></span>`); }
        startVu();
    }

    /* ── 18 🔖 marqueurs ── */
    function markersDialog() {
        const P = C.P;
        const draw = () => `<ul class="mtp-list">${(P.markers || []).map(m => `<li data-id="${esc(m.id)}"><button type="button" class="button small secondary" data-mtp-mgo="${esc(m.id)}">${fmtT(m.t)}</button>${colorSlot(`mc-${m.id}`, m.color, `mcolor:${m.id}`)}<input type="text" value="${esc(m.note)}" data-mtp-mnote="${esc(m.id)}" placeholder="${esc(T('bon passage, à couper…'))}" aria-label="${esc(T('Note du marqueur'))}"><button type="button" class="icon-button" data-mtp-mdel="${esc(m.id)}" aria-label="${esc(T('Enlever'))}" title="${esc(T('Enlever'))}">🗑</button></li>`).join('') || `<li>${window.LCNDA_APP.empty(T('Aucun marqueur : « 🔖 Marqueur ici » (touche M) en pose un à la tête de lecture.'))}</li>`}</ul>`;
        const {d, $} = dialog(T('🔖 Marqueurs'), `<div data-mtp-mlist>${draw()}</div><div class="mtp-actions"><button type="button" class="button small secondary" data-mtp-madd>${esc(T('🔖 Marqueur ici'))}</button><button type="button" class="button small" data-mtp-x2>${esc(T('Fermer'))}</button></div>`);
        const redraw = () => { $('[data-mtp-mlist]').innerHTML = draw(); mountColors(d); };
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        $('[data-mtp-madd]').addEventListener('click', async () => { await api.cmd('marker'); redraw(); });
        d.addEventListener('click', async e => {
            const g = e.target.closest('[data-mtp-mgo]'); if (g) { const m = P.markers.find(x => x.id === g.dataset.mtpMgo); if (m) C.eng.seek(m.t); return; }
            const x = e.target.closest('[data-mtp-mdel]'); if (x && !ro()) { P.markers = P.markers.filter(m => m.id !== x.dataset.mtpMdel); await C.touch(0); C.undoable(T('Marqueur enlevé')); redraw(); }
        });
        d.addEventListener('change', e => {
            if (ro()) return; const n = e.target.closest('[data-mtp-mnote]'); if (n) { const m = P.markers.find(x => x.id === n.dataset.mtpMnote); if (m) { m.note = n.value.slice(0, 300); C.touch(0, false); } return; }
            const c = e.target.closest('[data-mtp-k^="mcolor:"]'); if (c) { const m = P.markers.find(x => x.id === c.dataset.mtpK.slice(7)); if (m && /^#[0-9a-f]{6}$/i.test(c.value)) { m.color = c.value.toLowerCase(); C.touch(0, false); } }
        });
    }

    /* ── 3 🎚️ calque de réglage ── */
    function adjDialog(id) {
        const P = C.P, a = (P.adj || []).find(x => x.id === id); if (!a) return;
        const {d, $} = dialog(T('🎚️ Calque de réglage'), `<p class="mtp-note">${esc(T('Il change tout ce qui est dessous (les vidéos et photos), sur sa durée ; les titres restent nets.'))}</p>
            <label class="mtp-f"><span>${esc(T('Nom'))}</span><input type="text" data-mtp-a="name" value="${esc(a.name)}" maxlength="60"></label>
            <div class="mtp-grid">${[['at', 'Début', 0, Math.max(1, C.end()), 0.1, a.at, ' s'], ['dur', 'Durée', 0.2, Math.max(1, C.end()), 0.1, a.dur, ' s'], ['look.bright', 'Luminosité', 0.4, 1.8, 0.02, a.look.bright], ['look.contrast', 'Contraste', 0.4, 1.8, 0.02, a.look.contrast], ['look.sat', 'Saturation', 0, 2, 0.02, a.look.sat], ['look.hue', 'Teinte', -60, 60, 1, a.look.hue, '°'], ['blur', 'Flou', 0, 30, 0.5, a.blur], ['old', 'Vieux film', 0, 1, 0.05, a.old], ['amt', 'Force', 0, 1, 0.05, a.amt]].map(([k, l, mi, ma, st, v, u]) => `<label class="mtp-f"><span>${esc(T(l))}</span><input type="range" data-mtp-a="${k}" min="${mi}" max="${ma}" step="${st}" value="${v}"><output>${fmtN(v)}${u || ''}</output></label>`).join('')}</div>
            ${adv(`<label class="mtp-f"><span>${esc(T('Exposition (diaphragmes)'))}</span><input type="range" data-mtp-a="pc.exp" min="-3" max="3" step="0.05" value="${a.pc?.exp || 0}"><output>${fmtN(a.pc?.exp || 0)}</output></label><label class="mtp-f"><span>${esc(T('Teinte (vert ↔ magenta)'))}</span><input type="range" data-mtp-a="pc.tint" min="-1" max="1" step="0.02" value="${a.pc?.tint || 0}"><output>${fmtN(a.pc?.tint || 0)}</output></label><label class="ui-toggle"><input type="checkbox" data-mtp-a="off" ${a.off ? 'checked' : ''}><i></i>${esc(T('Éteint (pour comparer)'))}</label>`)}
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtp-adel>🗑 ${esc(T('Enlever ce calque'))}</button><button type="button" class="button small" data-mtp-x2>${esc(T('Fermer'))}</button></div>`);
        const set = (k, v) => { const ks = k.split('.'); let o = a; ks.slice(0, -1).forEach(x => { o[x] = o[x] || {}; o = o[x]; }); o[ks.at(-1)] = v; };
        d.addEventListener('input', e => { const f = e.target.closest('[data-mtp-a]'); if (!f || ro()) return; const k = f.dataset.mtpA; set(k, f.type === 'checkbox' ? f.checked : f.type === 'range' ? Number(f.value) : f.value); if (f.type === 'range') f.nextElementSibling.textContent = fmtN(f.value);
            const cl = E().adjClean([a])[0]; Object.keys(a).forEach(x => delete a[x]); Object.assign(a, cl); C.eng?.redraw(); });
        d.addEventListener('change', () => C.touch(0));
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        $('[data-mtp-adel]').addEventListener('click', async () => { if (ro()) return; P.adj = P.adj.filter(x => x.id !== id); d.close(); await C.touch(0); C.undoable(T('Calque de réglage enlevé')); });
    }

    /* ── 21 📦 séquences : des morceaux de n'importe quelles pistes, collés ou non ── */
    /** tous les éléments de la frise, piste par piste, avec leur place : [{list, c, tr, at, end, title}] */
    function elements(P) {
        const L = C.layoutV1(P), out = []; P.tracks.forEach(tr => {
            if (tr.kind === 'main') L.forEach(x => out.push({list: 'v1', c: x.c, tr, at: x.at, end: x.end, title: P.sources[x.c.s]?.title || ''}));
            else { const list = {v: 'v2', t: 'texts', a: 'audio'}[tr.kind]; (P[list] || []).filter(c => E().laneOf(P, c, list) === tr.id).sort((a, b) => a.at - b.at).forEach(c => out.push({list, c, tr, at: Number(c.at), end: Number(c.at) + (list === 'texts' ? Number(c.dur) : E().lenOf(c)), title: list === 'texts' ? String(c.text || '').split('\n')[0] || T('Texte') : P.sources[c.s]?.title || ''})); }
        }); return out;
    }
    /** les pistes verrouillées d'un groupe : il ne bouge pas tant qu'elles le sont */
    function lockedIn(P, gid) { const l = [...new Set(E().groupMembers(P, gid).map(m => E().laneOf(P, m.c, m.list)))].map(id => P.tracks.find(t => t.id === id)).filter(t => t?.locked); if (l.length) toast(T('🔒 Piste verrouillée : {l}. Clique sur 🔒 à côté de son nom pour la déverrouiller.', {l: l.map(t => t.name || t.id).join(', ')}), 'error'); return l.length > 0; }
    async function groupMake() {
        const P = C.P, els = elements(P); if (!els.length) return toast(T('Le montage est vide.'), 'error');
        const [tr, c] = selPair(), key = o => `${o.list}:${o.c.id}`, i0 = els.findIndex(o => o.list === tr && o.c === c), first = i0 < 0 ? 0 : i0, on = new Set([key(els[first])]); if (els[first].list === 'v1' && els[first + 1]?.list === 'v1') on.add(key(els[first + 1]));
        const gname = o => (P.groups || []).find(g => g.id === o.c.grp)?.name;
        const rows = () => P.tracks.map(t => { const l = els.filter(o => o.tr === t); return l.length ? `<h4>${{main: '🎬', v: '🎬', t: '🔤', a: '🔊'}[t.kind]} ${esc(t.name || t.id)}</h4><ul class="mtp-list">${l.map(o => `<li><label class="ui-toggle"><input type="checkbox" data-mtp-gm="${esc(key(o))}" ${on.has(key(o)) ? 'checked' : ''}><i></i><b>${esc(o.title)}</b></label><span class="mtp-pc">${fmtT(o.at)} → ${fmtT(o.end)}${gname(o) ? ` · ${esc(T('quittera « {n} »', {n: gname(o)}))}` : ''}</span></li>`).join('')}</ul>` : ''; }).join('');
        const {d, $} = dialog(T('📦 Regrouper en séquence'), `<p class="mtp-note">${esc(T('Coche des morceaux de n’importe quelles pistes, même éloignés : ils deviennent un bloc et gardent leurs places entre eux. On le déplace, le duplique ou l’étalonne d’un coup ; dégrouper remet tout comme avant.'))}</p>
            <div class="mtp-row"><button type="button" class="button small secondary" data-mtp-gq="fill">↔ ${esc(T('Ajouter tout ce qui est entre'))}</button><button type="button" class="button small secondary" data-mtp-gq="all">${esc(T('Tout cocher'))}</button><button type="button" class="button small secondary" data-mtp-gq="none">${esc(T('Tout décocher'))}</button><span class="mtp-note" data-mtp-gcount role="status"></span></div>
            <div class="mtp-gpick" data-mtp-gpick>${rows()}</div>
            <label class="mtp-f"><span>${esc(T('Nom de la séquence'))}</span><input type="text" data-mtp-gn maxlength="80" value="${esc(T('Séquence {n}', {n: (P.groups || []).length + 1}))}"></label>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtp-x2>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtp-gok>📦 ${esc(T('Regrouper'))}</button></div>`);
        const count = () => { $('[data-mtp-gcount]').textContent = T('{n} cochés', {n: on.size}); $('[data-mtp-gok]').disabled = !on.size; }; count();
        d.addEventListener('change', e => { const b = e.target.closest('[data-mtp-gm]'); if (!b) return; if (b.checked) on.add(b.dataset.mtpGm); else on.delete(b.dataset.mtpGm); count(); });
        d.addEventListener('click', e => {
            const q = e.target.closest('[data-mtp-gq]')?.dataset.mtpGq; if (!q) return;
            if (q === 'none') on.clear(); else if (q === 'all') els.forEach(o => on.add(key(o)));
            else { const l = els.filter(o => on.has(key(o))); if (!l.length) return; const a = Math.min(...l.map(o => o.at)), b = Math.max(...l.map(o => o.end)); els.forEach(o => { if (o.at >= a - 1e-6 && o.end <= b + 1e-6) on.add(key(o)); }); }
            d.querySelectorAll('[data-mtp-gm]').forEach(b => { b.checked = on.has(b.dataset.mtpGm); }); count();
        });
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        $('[data-mtp-gok]').addEventListener('click', async () => {
            if (ro() || !on.size) return; const picks = els.filter(o => on.has(key(o))).map(o => ({list: o.list, id: o.c.id}));
            const g = E().groupAny(P, picks, $('[data-mtp-gn]').value.trim() || T('Séquence'), C.nid('g'), C.layoutV1(P)); if (!g) return; d.close(); await C.touch(0); C.undoable(T('📦 Séquence « {n} » faite', {n: g.name}));
        });
    }
    function groupDialog(gid) {
        const P = C.P, g = (P.groups || []).find(x => x.id === gid); if (!g) return;
        const mine = () => { const M = new Set(E().groupMembers(P, gid).map(m => m.c)); return elements(P).filter(o => M.has(o.c)); }, icon = (op, o, ch, label, off = false) => `<button type="button" class="icon-button" data-mtp-gi="${op}:${o.list}:${esc(o.c.id)}" ${off ? 'disabled' : ''} aria-label="${esc(T(label))}" title="${esc(T(label))}">${ch}</button>`;
        const inner = () => { const l = mine(), v = l.filter(o => o.list === 'v1'); return l.map((o, k) => `<li><b>${k + 1}. ${esc(o.title)}</b><span>${esc(o.tr.name || o.tr.id)} · ${fmtT(o.at)} · ${fmtT(o.end - o.at)}</span>${o.list === 'v1' ? icon('up', o, '↑', 'Monter', v[0] === o) + icon('down', o, '↓', 'Descendre', v.at(-1) === o) : ''}${icon('sel', o, '🎯', 'Choisir ce morceau (ses réglages dans 🎯 Élément)')}${icon('out', o, '📤', 'Sortir du groupe (il reste à sa place)')}${icon('del', o, '🗑', 'Enlever du film')}</li>`).join(''); };
        const {d, $} = dialog(`📦 ${g.name}`, `<label class="mtp-f"><span>${esc(T('Nom de la séquence'))}</span><input type="text" data-mtp-gname maxlength="80" value="${esc(g.name)}"></label>
            <b>${esc(T('Dedans (ouvrir la séquence)'))}</b><ol class="mtp-list" data-mtp-ginner>${inner()}</ol>
            ${g.multi ? `<p class="mtp-note">${esc(T('Glisser un de ses morceaux, ou le bloc 📦 sous les pistes, déplace tout le groupe. Pour en déplacer un seul, sors-le d’abord du groupe.'))}</p>` : ''}
            <b>${esc(T('Étalonner toute la séquence'))}</b><div class="mtp-grid">${rangeF('gexp', 'Exposition (diaphragmes)', -3, 3, 0.05, g.pc?.exp || 0)}${rangeF('gtint', 'Teinte (vert ↔ magenta)', -1, 1, 0.02, g.pc?.tint || 0)}</div>
            <div class="mtp-row">${btn('gcurves', '〰️ Prendre les courbes du morceau choisi')}${btn('gmirror', '🪞 Miroir de toute la séquence')}</div>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtp-gdo="left">← ${esc(T('Avancer le bloc'))}</button><button type="button" class="button small secondary" data-mtp-gdo="right">${esc(T('Reculer le bloc'))} →</button><button type="button" class="button small secondary" data-mtp-gdo="dup">⧉ ${esc(T('Dupliquer'))}</button><button type="button" class="button small secondary" data-mtp-gdo="ungroup">📤 ${esc(T('Dégrouper'))}</button><button type="button" class="button small" data-mtp-x2>${esc(T('Fermer'))}</button></div>`);
        const again = () => { const box = $('[data-mtp-ginner]'); if (box) box.innerHTML = inner(); if (!(P.groups || []).some(x => x.id === gid)) d.close(); };
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        $('[data-mtp-gname]').addEventListener('change', e => { if (ro()) return; g.name = e.target.value.trim().slice(0, 80) || g.name; C.touch(0, false); });
        d.addEventListener('input', e => { const f = e.target.closest('[data-mtp-k="gexp"],[data-mtp-k="gtint"]'); if (!f || ro()) return; g.pc = E().colorClean({...(g.pc || {}), [f.dataset.mtpK === 'gexp' ? 'exp' : 'tint']: Number(f.value)}) || undefined; if (!g.pc) delete g.pc; f.nextElementSibling.textContent = fmtN(f.value); C.eng?.redraw(); });
        d.addEventListener('change', e => { if (e.target.closest('[data-mtp-k="gexp"],[data-mtp-k="gtint"]')) C.touch(0, false); });
        d.addEventListener('click', async e => {
            if (ro()) return; const gi = e.target.closest('[data-mtp-gi]'), gd = e.target.closest('[data-mtp-gdo]'), bd = e.target.closest('[data-mtp-do]');
            if (gi) { const [op, l, ...r] = gi.dataset.mtpGi.split(':'), id = r.join(':'), c = (P[l] || []).find(x => String(x.id) === id); if (!c) return;
                if (op === 'sel') { C.sel = {track: l, id: c.id}; C.redraw(true); return; }
                if (op !== 'out' && P.tracks.find(t => t.id === E().laneOf(P, c, l))?.locked) return toast(T('🔒 Piste verrouillée : {l}. Clique sur 🔒 à côté de son nom pour la déverrouiller.', {l: P.tracks.find(t => t.id === E().laneOf(P, c, l)).name}), 'error');
                if (op === 'out') delete c.grp; else if (op === 'del') P[l].splice(P[l].indexOf(c), 1);
                else { const ix = E().groupIdx(P, gid), i = P.v1.indexOf(c), j = ix[ix.indexOf(i) + (op === 'up' ? -1 : 1)]; if (j == null) return; [P.v1[i], P.v1[j]] = [P.v1[j], P.v1[i]]; }
                E().groupsClean(P, P); await C.touch(1); C.undoable(op === 'out' ? T('📤 Morceau sorti du groupe') : op === 'del' ? T('Morceau enlevé de la séquence') : T('Morceau déplacé dans la séquence')); again(); return; }
            if (bd?.dataset.mtpDo === 'gcurves') { const c = C.selected(); if (!c?.pc?.curves) return toast(T('Le morceau choisi n’a pas de courbes.'), 'error'); g.pc = E().colorClean({...(g.pc || {}), curves: c.pc.curves}); await C.touch(0); C.undoable(T('Courbes appliquées à la séquence')); return; }
            if (bd?.dataset.mtpDo === 'gmirror') { g.mirror = g.mirror?.h ? undefined : {h: true}; if (!g.mirror) delete g.mirror; await C.touch(0); C.undoable(T('🪞 Miroir de la séquence')); return; }
            if (!gd) return; const op = gd.dataset.mtpGdo; if (op !== 'ungroup' && lockedIn(P, gid)) return;
            if (op === 'left' || op === 'right') { const dir = op === 'left' ? -1 : 1, sp = E().groupSpan(P, gid, C.layoutV1(P)), ok = E().groupIdx(P, gid).length ? E().moveGroup(P, gid, dir) : E().placeGroup(P, gid, Math.max(0, sp.a + dir), C.layoutV1); if (!ok) return toast(T('Le bloc est déjà au bout.')); await C.touch(1); C.undoable(T('📦 Bloc déplacé')); again(); return; }
            if (op === 'dup') { E().dupGroup(P, gid, C.nid, C.layoutV1); await C.touch(1); C.undoable(T('📦 Séquence dupliquée')); return; }
            if (op === 'ungroup') { E().ungroup(P, gid); d.close(); await C.touch(0); C.undoable(T('📦 Séquence dégroupée')); }
        });
    }
    /** glisser un morceau d'un groupe (ou son bloc 📦) : tout le groupe avance ensemble ; un simple clic : choisir et se placer, comme d'habitude */
    let gdragAt = 0; // la fin du dernier glissement : le clic qui suit n'ouvre pas la fenêtre du groupe
    function groupDrag(e, g, pick) {
        const P = C.P, tl = D.querySelector('[data-mt-tl]'), inner = tl.querySelector('.h-mt-tlin'), r = inner.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, sx = tl.scrollLeft, pxs = C.pxs(); window.getSelection()?.removeAllRanges();
        if (pick) { C.sel = pick; C.redraw(true); } let moved = false, stop = false; const sp = E().groupSpan(P, g.id, C.layoutV1(P)); if (!sp) return;
        const els = [...E().groupMembers(P, g.id).map(m => tl.querySelector(`[data-mt-clip="${m.list}:${CSS.escape(String(m.c.id))}"]`)), tl.querySelector(`[data-mtp-grp="${CSS.escape(g.id)}"]`)].filter(Boolean), dt = ev => (ev.clientX - x0 + tl.scrollLeft - sx) / pxs;
        const mv = ev => {
            if (stop || (!moved && Math.abs(ev.clientX - x0) < 4 && Math.abs(ev.clientY - y0) < 6)) return; if (!moved) { moved = true; if (kiosk() || lockedIn(P, g.id)) { stop = true; return; } }
            const b = tl.getBoundingClientRect(); if (ev.clientX > b.right - 30) tl.scrollLeft += 12; else if (ev.clientX < b.left + C.off() + 30 && tl.scrollLeft > 0) tl.scrollLeft -= 12;
            const x = Math.max(-sp.a, dt(ev)) * pxs; els.forEach(q => { q.style.transform = `translateX(${x.toFixed(1)}px)`; q.style.zIndex = '5'; });
        };
        const end = async ev => {
            root.removeEventListener('pointermove', mv); root.removeEventListener('pointerup', end); root.removeEventListener('pointercancel', end);
            if (!moved) { if (pick && ev.type === 'pointerup') C.eng?.seek(Math.max(0, (ev.clientX - r.left - C.off()) / pxs)); return; }
            gdragAt = Date.now(); if (stop || ev.type !== 'pointerup') return C.redraw(false);
            const v1 = E().groupIdx(P, g.id), at0 = v1.length ? C.layoutV1(P)[v1[0]].at : sp.a, to = Math.max(0, at0 + dt(ev)); // Vidéo 1 n'a pas de trou : le groupe se range entre deux morceaux
            if (!E().placeGroup(P, g.id, v1.length ? to : Math.round(to * 10) / 10, C.layoutV1)) return C.redraw(false); await C.touch(1); C.undoable(T('📦 Bloc déplacé'));
        };
        root.addEventListener('pointermove', mv); root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    }

    /* ── 22 🗂️ chutier ── */
    function binDialog() {
        const P = C.P; let f = {q: '', fav: false, unused: false, kind: ''};
        const used = () => E().usedSources(P);
        const row = ({s, i}) => `<li><span>${s.kind === 'image' ? `<img class="mtp-thumb" src="${esc(s.src)}" alt="" loading="lazy">` : s.kind === 'video' ? `<video class="mtp-thumb" src="${esc(s.src)}#t=0.5" muted preload="metadata" aria-hidden="true"></video>` : '<span class="mtp-thumb" aria-hidden="true"></span>'}</span>
            <span class="mtp-f"><span><button type="button" class="icon-button" data-mtp-bfav="${i}" aria-pressed="${!!s.fav}" aria-label="${esc(T('Favori'))}" title="${esc(T('Favori'))}">${s.fav ? '⭐' : '☆'}</button> <b>${esc(s.title || '')}</b> ${used().has(i) ? '' : `<span class="mtp-pc">${esc(T('pas encore utilisé'))}</span>`}</span>
            <input type="text" data-mtp-btags="${i}" value="${esc((s.tags || []).join(', '))}" placeholder="${esc(T('étiquettes : mariage, plage…'))}" aria-label="${esc(T('Étiquettes'))}"><textarea rows="1" data-mtp-bnote="${i}" placeholder="${esc(T('note'))}" aria-label="${esc(T('Note'))}">${esc(s.note || '')}</textarea>
            <span class="mtp-row">${s.kind !== 'audio' ? `<button type="button" class="button small secondary" data-mtp-badd="${i}">＋ ${esc(T('À la suite'))}</button>` : `<button type="button" class="button small secondary" data-mtp-badd="${i}">＋ ${esc(T('Son ici'))}</button>`}</span></span></li>`;
        const list = () => { const L = E().binFilter(P, f); return L.length ? L.map(row).join('') : `<li>${esc(T('Rien ne correspond.'))}</li>`; };
        const {d, $} = dialog(T('🗂️ Chutier'), `<div class="mtp-row"><input type="search" data-mtp-bq placeholder="${esc(T('Chercher (titre, étiquette, note)'))}" aria-label="${esc(T('Chercher'))}"><label class="ui-toggle"><input type="checkbox" data-mtp-bf="fav"><i></i>⭐ ${esc(T('Favoris'))}</label><label class="ui-toggle"><input type="checkbox" data-mtp-bf="unused"><i></i>${esc(T('Pas encore utilisés'))}</label>
            <select data-mtp-bk aria-label="${esc(T('Sorte'))}"><option value="">${esc(T('Tout'))}</option><option value="video">🎬 ${esc(T('Vidéos'))}</option><option value="image">🖼️ ${esc(T('Photos'))}</option><option value="audio">🎵 ${esc(T('Sons'))}</option></select></div>
            <ul class="mtp-list mtp-bins" data-mtp-blist>${list()}</ul><div class="mtp-actions"><button type="button" class="button small" data-mtp-x2>${esc(T('Fermer'))}</button></div>`);
        const redraw = () => { $('[data-mtp-blist]').innerHTML = list(); };
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        $('[data-mtp-bq]').addEventListener('input', e => { f.q = e.target.value; redraw(); });
        $('[data-mtp-bk]').addEventListener('change', e => { f.kind = e.target.value; redraw(); });
        d.addEventListener('change', e => {
            const bf = e.target.closest('[data-mtp-bf]'); if (bf) { f[bf.dataset.mtpBf] = bf.checked; redraw(); return; }
            if (ro()) return; const tg = e.target.closest('[data-mtp-btags]'), nt = e.target.closest('[data-mtp-bnote]');
            if (tg) { const s = P.sources[Number(tg.dataset.mtpBtags)]; const v = E().binClean({}, {tags: tg.value}); if (v.tags) s.tags = v.tags; else delete s.tags; C.touch(0, false); }
            if (nt) { const s = P.sources[Number(nt.dataset.mtpBnote)]; if (nt.value.trim()) s.note = nt.value.slice(0, 500); else delete s.note; C.touch(0, false); }
        });
        d.addEventListener('click', async e => {
            const fv = e.target.closest('[data-mtp-bfav]'); if (fv && !ro()) { const s = P.sources[Number(fv.dataset.mtpBfav)]; s.fav = !s.fav; if (!s.fav) delete s.fav; C.touch(0, false); redraw(); return; }
            const ad = e.target.closest('[data-mtp-badd]'); if (ad && !ro()) { const i = Number(ad.dataset.mtpBadd); C.placeRush(i, P.sources[i].kind === 'audio' ? 'audio' : 'v1', C.eng?.t || 0); await C.touch(1); C.undoable(T('« {n} » ajouté', {n: P.sources[i].title || ''})); redraw(); }
        });
    }

    /* ── 9 🖼️ mosaïques ── */
    function mosaicDialog() {
        const P = C.P, t = C.eng?.t || 0, vis = P.sources.map((s, i) => ({s, i})).filter(x => x.s.kind !== 'audio');
        if (!vis.length) return toast(T('Importe d’abord des vidéos ou des photos (onglet 🎞️ Rush).'), 'error');
        const mini = id => `<svg class="mtp-mini" viewBox="0 0 100 56" aria-hidden="true"><rect width="100" height="56" fill="none" stroke="currentColor" stroke-width="3"/>${E().layoutCells(id, 2).map(c => `<rect x="${c.x}" y="${c.y * 0.56}" width="${c.w}" height="${c.h * 0.56}" fill="${c.main ? 'none' : 'currentColor'}" opacity="${c.main ? 1 : 0.35}" stroke="currentColor" stroke-width="2"/>`).join('')}</svg>`;
        const cur = (() => { const L = C.layoutV1(P).find(x => t >= x.at && t < x.end); const near = [L?.c.s, ...P.v2.filter(c => t >= c.at && t < c.at + C.clen(c)).map(c => c.s)].filter(x => x !== undefined && P.sources[x]?.kind !== 'audio'); return near; })();
        const cellsHtml = id => E().layoutCells(id).map((c, k) => `<label class="mtp-f"><span>${esc(c.main ? T('Le grand fond : la piste Vidéo 1') : T('Case {n}', {n: k + 1}))}</span>${c.main ? '' : `<select data-mtp-cell="${k}">${vis.map(x => `<option value="${x.i}" ${x.i === (cur[k] ?? vis[k % vis.length].i) ? 'selected' : ''}>${esc(x.s.title || '')}</option>`).join('')}</select>`}</label>`).join('');
        const {d, $} = dialog(T('🖼️ Écran partagé et mosaïques'), `<div class="mtp-radios" role="radiogroup">${E().LAYOUTS.map(([k, l], i) => `<label><input type="radio" name="lay" value="${k}" ${i ? '' : 'checked'}>${mini(k)}<span><b>${esc(T(l))}</b></span></label>`).join('')}</div>
            <div class="mtp-cells" data-mtp-cells>${cellsHtml('2h')}</div>
            <div class="mtp-grid">${rangeF('mdur', 'Durée', 1, 60, 0.5, 5, ' s')}</div>${adv(`${rangeF('mgap', 'Espace entre les cases', 0, 6, 0.5, 1, ' %')}${tog('mborder', 'Cadre blanc autour des cases', false)}`)}
            <p class="mtp-note">${esc(T('Chaque case est une incrustation, posée à la tête de lecture ; on la règle ensuite comme les autres.'))}</p>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtp-x2>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtp-mok>🖼️ ${esc(T('Poser'))}</button></div>`);
        const lay = () => d.querySelector('[name="lay"]:checked')?.value || '2h';
        d.addEventListener('change', e => { if (e.target.name === 'lay') $('[data-mtp-cells]').innerHTML = cellsHtml(lay()); });
        d.addEventListener('input', e => { if (e.target.type === 'range') e.target.nextElementSibling.textContent = fmtN(e.target.value) + (e.target.dataset.mtpK === 'mdur' ? ' s' : ' %'); });
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        $('[data-mtp-mok]').addEventListener('click', async () => {
            if (ro()) return; const id = lay(), gap = Number($('[data-mtp-k="mgap"]').value), dur = Number($('[data-mtp-k="mdur"]').value), border = $('[data-mtp-k="mborder"]').checked, pip = id.startsWith('pip');
            const [W, H] = [C.cv.width, C.cv.height], cells = E().layoutCells(id, gap);
            let n = 0;
            cells.forEach((cell, k) => { if (cell.main) return; const s = Number(d.querySelector(`[data-mtp-cell="${k}"]`)?.value); const so = P.sources[s]; if (!so) return;
                const vw = so.w || 1280, vh = so.h || 720, pl = E().cellPlace(cell, vw, vh, W, H), tr = C.addTrack('v');
                const len = so.kind === 'image' ? dur : Math.min(dur, (so.dur || dur));
                P.v2.push({id: C.nid('v'), s, from: 0, to: len, at: Math.round(t * 100) / 100, x: pl.x, y: pl.y, w: pl.w, tf: pl.tf, border: pip ? true : border, fade: false, vol: 0, track: tr}); n++; });
            d.close(); await C.touch(2); C.undoable(T('🖼️ Mosaïque posée ({n} cases)', {n}));
        });
    }

    /* ── 10 🏷️ bandeaux nom ── */
    async function lowerDialog() {
        const P2 = root.LCNDA_PICKER || A(); if (!P2.openPicker) return toast(T('Le choix des personnes n’est pas disponible ici.'), 'error');
        const pf = prefs();
        const {d, $} = dialog(T('🏷️ Bandeaux nom'), `<p class="mtp-note">${esc(T('« Prénom NOM, 1923 – 2001 · métier », pris dans les fiches, posés à la tête de lecture (5 s chacun, l’un après l’autre).'))}</p>
            <b>${esc(T('Style'))}</b>${radios('lstyle', (ext.v3aEngine?.LOWER_STYLES || [['band', 'Bande pleine']]).map(([k, l]) => [k, l]), pf.lowerStyle, 'data-mtp-l')}
            <div class="mtp-row"><span>${esc(T('Couleur du bandeau'))}</span>${colorSlot('laccent', '#055dff', 'laccent')}<span>${esc(T('Fond'))}</span>${colorSlot('lbg', '#111111', 'lbg')}</div>
            ${adv(`<label class="ui-toggle"><input type="checkbox" data-mtp-living><i></i>${esc(T('Personnes vivantes ou confidentielles : mettre aussi leurs années et leur métier'))}</label><p class="mtp-pc">✓ ${esc(T('c’est toi qui décides, pour ta propre vidéo'))} · ✗ ${esc(T('à ne pas partager sans leur accord'))}</p>`)}
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtp-x2>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtp-lok>🏷️ ${esc(T('Choisir les personnes…'))}</button></div>`);
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        $('[data-mtp-lok]').addEventListener('click', async () => {
            if (ro()) return; const style = d.querySelector('[name="lstyle"]:checked')?.value || 'band', accent = d.querySelector('[data-mtp-k="laccent"]')?.value || '#055dff', bg = d.querySelector('[data-mtp-k="lbg"]')?.value || '#111111', living = !!$('[data-mtp-living]').checked;
            savePrefs({lowerStyle: style}); d.close();
            const it = await P2.openPicker({kind: 'person', multiple: true, title: T('Les personnes des bandeaux')}); const ids = (Array.isArray(it) ? it : it ? [it] : []).map(x => Number(x.id)).filter(i => i > 0).slice(0, 40); if (!ids.length) return;
            let people; try { people = (await A().api('outils_v3a', {op: 'people', ids: ids.join(','), ...(living ? {living: '1'} : {})})).people || []; } catch (e) { return toast(e.message, 'error'); }
            const P = C.P, tid = C.textTrack(T('Bandeaux nom')); let at = Math.round((C.eng?.t || 0) * 100) / 100;
            people.forEach(pp => { const tx = ext.v3aEngine ? ext.v3aEngine.lowerTexts(pp) : {name: pp.name, sub: ''}; P.texts.push({id: C.nid('t'), at, dur: 5, text: tx.sub ? `${tx.name}\n${tx.sub}` : tx.name, size: 5, x: 6, y: 80, color: '#ffffff', font: 'Helvetica, Arial, sans-serif', fade: false, shadow: false, track: tid, lower: {style, accent, bg, pid: pp.id}}); at += 5.5; });
            await C.touch(0); C.undoable(T('🏷️ {n} bandeaux nom posés', {n: people.length}));
            if (people.some(pp => pp.hidden)) toast(T('🔒 Personne vivante ou confidentielle : seul son nom est mis.'));
        });
    }

    /* ── 7 ✏️ masque dessiné · 8 🙈 visages : sur l'image du morceau à la tête de lecture ── */
    async function grabFrame(P, c, local, maxSide = 900) {
        const so = P.sources[c.s]; if (!so) throw new Error(T('Rush introuvable.'));
        const cv = document.createElement('canvas'), g = cv.getContext('2d');
        if (so.kind === 'image') { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = so.src; await im.decode(); const k = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight)); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); g.drawImage(im, 0, 0, cv.width, cv.height); return cv; }
        const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.crossOrigin = 'anonymous'; v.src = so.src;
        await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error(T('Vidéo illisible.'))); setTimeout(() => rej(new Error(T('Vidéo trop longue à charger.'))), 20000); });
        await new Promise(res => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = clamp(local, 0, Math.max(0, v.duration - 0.05)); setTimeout(done, 3000); });
        const k = Math.min(1, maxSide / Math.max(v.videoWidth, v.videoHeight)); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k); g.drawImage(v, 0, 0, cv.width, cv.height); v.removeAttribute('src'); return cv;
    }
    const localOf = c => { const P = C.P, t = C.eng?.t || 0; if (C.sel?.track === 'v1') { const L = C.layoutV1(P).find(x => x.c === c); if (L) return C.locAt(c, clamp(t - L.at, 0, L.end - L.at)); return Number(c.from) || 0; } return C.locAt(c, clamp(t - (c.at || 0), 0, C.clen(c))); };
    async function maskDialog(c) {
        const P = C.P, local = localOf(c); let frame; try { frame = await grabFrame(P, c, local); } catch (e) { return toast(e.message, 'error'); }
        let pts = c.pmask ? E().pmaskAt(c.pmask, local).map(p => [...p]) : [], mode = 'free', drawing = false;
        const {d, $} = dialog(T('✏️ Masque dessiné'), `${radios('pmway', [['free', 'À main levée', 'rapide', 'moins précis'], ['points', 'Point par point', 'précis', 'plus long']], 'free', 'data-mtp-w')}
            <div class="mtp-stage"><canvas data-mtp-mc></canvas></div><p class="mtp-note" data-mtp-mh>${esc(T('Dessine le contour en gardant le bouton appuyé.'))}</p>
            <div class="mtp-row">${btn('pmclear', '↺ Effacer le tracé')}</div>
            ${c.pmask ? tog('pmkf', 'Garder aussi cette forme ici (image clé : la forme se déforme de l’une à l’autre)', false) : ''}
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtp-x2>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtp-mok>✓ ${esc(T('Garder ce masque'))}</button></div>`);
        const cv = $('[data-mtp-mc]'); cv.width = frame.width; cv.height = frame.height; const g = cv.getContext('2d');
        const paint = () => { g.drawImage(frame, 0, 0); if (!pts.length) return; g.save(); g.fillStyle = 'rgba(5,93,255,.25)'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, cv.width / 300); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x / 100 * cv.width, y / 100 * cv.height) : g.moveTo(x / 100 * cv.width, y / 100 * cv.height))); if (pts.length > 2) g.closePath(); g.fill(); g.stroke(); pts.forEach(([x, y]) => { g.beginPath(); g.arc(x / 100 * cv.width, y / 100 * cv.height, Math.max(3, cv.width / 200), 0, Math.PI * 2); g.fillStyle = '#055dff'; g.fill(); }); g.restore(); };
        const at = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 10000) / 100, Math.round((e.clientY - r.top) / r.height * 10000) / 100]; };
        cv.addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'points') { pts.push(at(e)); paint(); return; } drawing = true; pts = [at(e)]; cv.setPointerCapture(e.pointerId); paint(); });
        cv.addEventListener('pointermove', e => { if (!drawing) return; const p = at(e), q = pts.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.6) { pts.push(p); paint(); } });
        cv.addEventListener('pointerup', () => { if (drawing) { drawing = false; pts = E().simplify(pts, 80); paint(); } });
        d.addEventListener('change', e => { if (e.target.name === 'pmway') { mode = e.target.value; $('[data-mtp-mh]').textContent = mode === 'points' ? T('Clique point par point autour de la forme.') : T('Dessine le contour en gardant le bouton appuyé.'); } });
        d.addEventListener('click', e => { if (e.target.closest('[data-mtp-do="pmclear"]')) { pts = []; paint(); } });
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        $('[data-mtp-mok]').addEventListener('click', async () => {
            if (ro()) return; if (pts.length < 3) return toast(T('Il faut au moins trois points.'), 'error');
            const kf = c.pmask && $('[data-mtp-k="pmkf"]')?.checked;
            if (kf) { const n = c.pmask.pts.length, p2 = resample(pts, n), list = c.pmask.kf?.length ? c.pmask.kf : [{t: Number(c.from) || 0, pts: c.pmask.pts}]; c.pmask = E().pmaskClean({...c.pmask, kf: [...list.filter(k => Math.abs(k.t - local) > 0.02), {t: local, pts: p2}]}); }
            else c.pmask = E().pmaskClean({...(c.pmask || {mode: 'blur', feather: 3}), on: true, pts, kf: []});
            d.close(); await C.touch(0); C.undoable(T('✏️ Masque gardé')); openSec('pmask');
        });
        paint();
    }
    /** une forme ramenée à n points (pour les images clés : même nombre de points) */
    function resample(pts, n) { const out = []; for (let i = 0; i < n; i++) { const f = i / n * pts.length, a = Math.floor(f), b = (a + 1) % pts.length, u = f - a; out.push([pts[a][0] + (pts[b][0] - pts[a][0]) * u, pts[a][1] + (pts[b][1] - pts[a][1]) * u]); } return out; }
    /** l'image d'un morceau, ouverte une fois : grab(t) → sa toile (toujours la même), dans le sens où elle se voit (miroir compris) */
    async function frameReader(P, c, maxSide) {
        const so = P.sources[c.s]; if (!so) throw new Error(T('Rush introuvable.')); const cv = document.createElement('canvas'), mi = c.mirror || groupOf(P, c)?.mirror, g = cv.getContext('2d', {willReadFrequently: true});
        const draw = (el, w, h) => { const k = Math.min(1, maxSide / Math.max(w, h)), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } g.save(); if (mi) { g.translate(mi.h ? W : 0, mi.v ? H : 0); g.scale(mi.h ? -1 : 1, mi.v ? -1 : 1); } g.drawImage(el, 0, 0, W, H); g.restore(); return cv; };
        if (so.kind === 'image') { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = so.src; await im.decode(); draw(im, im.naturalWidth, im.naturalHeight); return {cv, grab: async () => cv, close() {}}; }
        const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.crossOrigin = 'anonymous'; v.src = so.src;
        await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error(T('Vidéo illisible.'))); setTimeout(() => rej(new Error(T('Vidéo trop longue à charger.'))), 20000); });
        return {cv, async grab(t) {
            const tt = clamp(t, 0, Math.max(0, v.duration - 0.05)); if (Math.abs(v.currentTime - tt) > 1e-3 || v.readyState < 2) await new Promise(res => { let to = 0; const done = () => { clearTimeout(to); v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); to = setTimeout(done, 3000); v.currentTime = tt; });
            return draw(v, v.videoWidth, v.videoHeight);
        }, close() { v.removeAttribute('src'); try { v.load(); } catch (_) {} }};
    }
    const breathe = () => new Promise(r => setTimeout(r, 0)); // on rend la main au navigateur entre deux images
    /** une case posée à la main suit son visage, en avant puis en arrière depuis l'image où elle a été posée (par paquets de 40 images : mémoire bornée) */
    async function followBox(rd, b, from, to, {onStep, stopped}) {
        const TP = ext.montageTrack?.trackPoints; if (!TP) return null; const dt = Math.max(0.1, (to - from) / (E().FACE_PTS - 4)), GW = 320, small = document.createElement('canvas'), sg = small.getContext('2d', {willReadFrequently: true});
        const x0 = b.x + b.w / 2, y0 = b.y + b.h / 2, at = clamp(b.at ?? from, from, to), pts = [{t: at, fx: x0 / 100, fy: y0 / 100}], total = Math.max(1, Math.ceil((to - from) / dt)); let n = 0;
        const gray = async t => { const cv = await rd.grab(t); small.width = GW; small.height = Math.max(16, Math.round(GW * cv.height / cv.width)); sg.drawImage(cv, 0, 0, small.width, small.height); const d = sg.getImageData(0, 0, small.width, small.height).data, a = new Float32Array(small.width * small.height); for (let i = 0; i < a.length; i++) a[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; return {d: a, W: small.width, H: small.height}; };
        for (const dir of [1, -1]) {
            let t = at, fx = x0 / 100, fy = y0 / 100, first = await gray(at);
            while (dir > 0 ? t < to - 0.02 : t > from + 1e-6) {
                const fr = [first], ts = [t]; while (fr.length < 41 && (dir > 0 ? t < to - 0.02 : t > from + 1e-6)) { if (stopped()) return null; t = dir > 0 ? Math.min(to - 0.02, t + dt) : Math.max(from, t - dt); fr.push(await gray(t)); ts.push(t); onStep?.(Math.min(1, ++n / total)); await breathe(); }
                const {W, H} = fr[0], q = TP(fr, fx * W, fy * H); q.slice(1).forEach(([x, y], i) => pts.push({t: Math.round(ts[i + 1] * 1000) / 1000, fx: x / W, fy: y / H})); fx = q.at(-1)[0] / W; fy = q.at(-1)[1] / H; first = fr.at(-1);
            }
        }
        pts.sort((p, q) => p.t - q.t); return {...b, x: pts[0].fx * 100 - b.w / 2, y: pts[0].fy * 100 - b.h / 2, track: E().faceThin(pts, 0.2)};
    }
    async function facesDialog(c) {
        const P = C.P, video = isVideo(P, c), from = Number(c.from) || 0, to = Math.max(from + 0.1, Number(c.to) || from + 1); let rd; try { rd = await frameReader(P, c, 960); } catch (e) { return toast(e.message, 'error'); }
        let boxes = c.faces ? JSON.parse(JSON.stringify(c.faces.boxes)) : [], pick = -1, drag = null, job = null, cur = video ? clamp(localOf(c), from, to - 0.05) : 0, shot = document.createElement('canvas');
        const can = !!ext.visages?.detect, native = 'FaceDetector' in root;
        const {d, $} = dialog(T('🙈 Flouter des visages'), `<p class="mtp-note">${esc(T('Tout se passe sur cet ordinateur, jamais en ligne. L’outil cherche des visages, il ne reconnaît personne et ne garde que les cases à flouter.'))}</p>
            ${can ? `<div class="mtp-row">${btn('fscan', video ? '🔍 Trouver les visages dans toute la vidéo' : '🔍 Trouver les visages')}<button type="button" class="button small secondary" data-mtp-do="fstop" hidden>✕ ${esc(T('Arrêter'))}</button><progress max="1" value="0" hidden data-mtp-fprog aria-label="${esc(T('Avancement'))}"></progress></div>
            ${native ? '' : `<p class="mtp-note">${esc(T('Ce navigateur n’a pas de détecteur de visages : l’app les cherche elle-même, d’après la couleur de la peau. Il faut un film en couleur, et une main ou du bois clair peuvent être pris pour un visage : retire ces cases.'))}</p>`}
            ${video ? adv(radios('fstep', [['1', 'Une image regardée par seconde', 'rapide', 'un visage qui passe vite peut être manqué'], ['0.5', 'Deux images par seconde', '', ''], ['0.25', 'Quatre images par seconde', 'le plus sûr', 'deux fois plus long']], '0.5', '')) : ''}` : ''}
            <p class="mtp-note" data-mtp-fst role="status"></p>
            <div class="mtp-stage"><canvas data-mtp-fc></canvas></div>
            ${video ? `<label class="mtp-f"><span>${esc(T('Le moment montré'))}</span><input type="range" data-mtp-ft min="${from}" max="${to - 0.05}" step="0.05" value="${cur}"><output>${fmtT(cur - from)}</output></label>` : ''}
            <p class="mtp-note">${esc(T('Glisse sur l’image pour ajouter une zone. Clique une zone pour la choisir : glisse-la pour la déplacer, tire son coin pour l’agrandir.'))}</p>
            <ul class="mtp-list" data-mtp-flist></ul>
            ${video ? tog('ftrack', 'Une zone ajoutée à la main suit son visage', true) : ''}
            <p class="mtp-warn">⚠️ ${esc(T('Vérifie toujours toute la vidéo : un visage peut être oublié.'))}</p>
            <div class="mtp-actions"><button type="button" class="button small secondary" data-mtp-x2>${esc(T('Annuler'))}</button><button type="button" class="button small" data-mtp-fok>🙈 ${esc(T('Flouter ces visages'))}</button></div>`, {onClose: () => { if (job) job.stop = true; rd.close(); }});
        const cv = $('[data-mtp-fc]'), g = cv.getContext('2d'), st = $('[data-mtp-fst]'), prog = $('[data-mtp-fprog]'), scanB = $('[data-mtp-do="fscan"]'), stopB = $('[data-mtp-do="fstop"]'), ok = $('[data-mtp-fok]'), okText = ok.innerHTML;
        const keep = src => { shot.width = src.width; shot.height = src.height; shot.getContext('2d').drawImage(src, 0, 0); if (cv.width !== src.width || cv.height !== src.height) { cv.width = src.width; cv.height = src.height; } };
        const paint = (list = null) => {
            g.drawImage(shot, 0, 0); g.save(); g.lineWidth = Math.max(2, cv.width / 300);
            (list || boxes.map(b => E().faceAt(b, cur))).forEach((b, i) => { if (!b) return; const on = !list && i === pick, x = b.x / 100 * cv.width, y = b.y / 100 * cv.height, w = b.w / 100 * cv.width, h = b.h / 100 * cv.height; g.strokeStyle = on ? '#055dff' : '#fff'; g.setLineDash(on ? [] : [8, 6]); g.strokeRect(x, y, w, h);
                if (!list) { const fs = Math.max(12, Math.round(cv.height / 28)); g.font = `700 ${fs}px system-ui,sans-serif`; g.setLineDash([]); g.fillStyle = on ? '#055dff' : 'rgba(0,0,0,.65)'; g.fillRect(x, y, fs * 1.3, fs * 1.2); g.fillStyle = '#fff'; g.textBaseline = 'top'; g.fillText(String(i + 1), x + fs * 0.3, y + fs * 0.12); }
                if (on) { const s = Math.max(12, cv.width / 60); g.fillStyle = '#055dff'; g.fillRect(x + w - s / 2, y + h - s / 2, s, s); } });
            if (drag?.mode === 'new') { g.strokeStyle = '#055dff'; g.setLineDash([]); g.strokeRect(drag.x, drag.y, drag.w, drag.h); } g.restore();
        };
        const list = () => { $('[data-mtp-flist]').innerHTML = boxes.map((b, i) => `<li><b>${esc(T('Zone {n}', {n: i + 1}))}</b><span class="mtp-pc">${esc(b.src === 'auto' ? T('trouvée toute seule') : T('posée à la main'))}${video ? ` · ${fmtT((b.a ?? from) - from)} → ${fmtT((b.z ?? to) - from)}` : ''}</span>
            <button type="button" class="button small secondary" data-mtp-fz="see:${i}" aria-pressed="${i === pick}">🎯 ${esc(T('Voir'))}</button><button type="button" class="icon-button" data-mtp-fz="less:${i}" aria-label="${esc(T('Plus petite'))}" title="${esc(T('Plus petite'))}">－</button><button type="button" class="icon-button" data-mtp-fz="more:${i}" aria-label="${esc(T('Plus grande'))}" title="${esc(T('Plus grande'))}">＋</button><button type="button" class="icon-button" data-mtp-fz="del:${i}" aria-label="${esc(T('Enlever cette zone'))}" title="${esc(T('Enlever cette zone'))}">🗑</button></li>`).join('') || `<li>${window.LCNDA_APP.empty(T('Aucune zone pour l’instant.'))}</li>`; };
        const show = async t => { cur = clamp(t, from, Math.max(from, to - 0.05)); keep(await rd.grab(cur)); const r = $('[data-mtp-ft]'); if (r) { r.value = String(cur); r.nextElementSibling.textContent = fmtT(cur - from); } paint(); };
        const busy = on => { [scanB, ok].forEach(b => { if (b) b.disabled = on; }); if (prog) { prog.hidden = !on; prog.value = 0; } if (stopB) stopB.hidden = !on; };
        const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
        cv.addEventListener('pointerdown', e => {
            if (job) return; e.preventDefault(); const [x, y] = at(e), px = x / cv.width * 100, py = y / cv.height * 100, F = boxes.map(b => E().faceAt(b, cur)), p = F[pick], s = Math.max(14, cv.width / 45); cv.setPointerCapture(e.pointerId);
            if (p && Math.abs((p.x + p.w) / 100 * cv.width - x) < s && Math.abs((p.y + p.h) / 100 * cv.height - y) < s) { drag = {mode: 'size', px, py, b0: boxes[pick], f0: p}; return; }
            let hit = -1; F.forEach((b, i) => { if (b && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h && (hit < 0 || b.w * b.h <= F[hit].w * F[hit].h)) hit = i; });
            if (hit >= 0) { pick = hit; drag = {mode: 'move', px, py, b0: boxes[hit], f0: F[hit]}; list(); paint(); return; }
            pick = -1; drag = {mode: 'new', x0: x, y0: y, x, y, w: 0, h: 0};
        });
        cv.addEventListener('pointermove', e => {
            if (!drag) return; const [x, y] = at(e), px = x / cv.width * 100, py = y / cv.height * 100;
            if (drag.mode === 'new') { drag.x = Math.min(x, drag.x0); drag.y = Math.min(y, drag.y0); drag.w = Math.abs(x - drag.x0); drag.h = Math.abs(y - drag.y0); }
            else if (drag.mode === 'move') boxes[pick] = E().faceEdit(drag.b0, {dx: px - drag.px, dy: py - drag.py});
            else { const f = drag.f0, w = clamp(f.w + px - drag.px, 1, 100), h = clamp(f.h + py - drag.py, 1, 100); boxes[pick] = E().faceEdit(drag.b0, {kw: w / f.w, kh: h / f.h, dx: (w - f.w) / 2, dy: (h - f.h) / 2}); }
            paint();
        });
        cv.addEventListener('pointerup', () => { if (!drag) return; const r = drag; drag = null; if (r.mode === 'new' && r.w >= 6 && r.h >= 6) { boxes.push({id: `f${Date.now() % 1e6}${boxes.length}`, x: r.x / cv.width * 100, y: r.y / cv.height * 100, w: r.w / cv.width * 100, h: r.h / cv.height * 100, at: cur, fresh: true}); pick = boxes.length - 1; } else if (r.mode !== 'new' && boxes[pick]?.fresh) boxes[pick].at = cur; list(); paint(); }); // déplacée à un autre moment : elle suit depuis là
        d.addEventListener('click', async e => {
            const z = e.target.closest('[data-mtp-fz]'); if (z && !job) { const [op, n] = z.dataset.mtpFz.split(':'), i = Number(n), b = boxes[i]; if (!b) return;
                if (op === 'del') { boxes.splice(i, 1); pick = -1; } else { pick = i; if (op !== 'see') boxes[i] = E().faceEdit(b, {kw: op === 'more' ? 1.15 : 1 / 1.15}); }
                list(); if (op === 'see' && video && !E().faceAt(b, cur)) return show(b.track?.[0]?.t ?? b.at ?? from); d.querySelector(`[data-mtp-fz="${op}:${Math.min(i, boxes.length - 1)}"]`)?.focus(); return paint(); }
            if (e.target.closest('[data-mtp-do="fstop"]')) { if (job) job.stop = true; return; }
            if (!e.target.closest('[data-mtp-do="fscan"]') || job) return;
            const me = job = {stop: false}, seen = {}, plan = video ? E().faceTimes(from, to, Number(d.querySelector('[name="fstep"]:checked')?.value) || 0.5) : {times: [0], step: 0}; busy(true); pick = -1; let last = 0;
            try {
                const res = await E().scanFaces(plan.times, t => rd.grab(t), async im => { const r = await ext.visages.detect(im); seen[r.how] = (seen[r.how] || 0) + 1; return r; }, {stopped: () => me.stop, breathe, onStep: (p, fr) => { if (prog) prog.value = p; st.textContent = T('Image {i} sur {n}…', {i: fr.length, n: plan.times.length}); if (Date.now() - last > 250) { last = Date.now(); keep(rd.cv); paint(fr.at(-1).boxes); } }});
                if (!d.isConnected) return; const found = E().faceLink(res.frames, {gap: Math.max(2, plan.step * 3)}); boxes = [...boxes.filter(b => b.src !== 'auto'), ...found].slice(0, E().FACE_MAX);
                const until = res.stopped && res.frames.length ? ` ${T('Arrêté : seul le début, jusqu’à {t}, a été regardé.', {t: fmtT(res.frames.at(-1).t - from)})}` : '';
                st.textContent = (found.length ? T('{n} visages trouvés : vérifie, et ajoute ceux qui manquent.', {n: found.length}) : seen.none && !seen.skin && !seen.browser ? T('Image en noir et blanc : la recherche ne marche pas ici. Pose les zones à la main, elles suivront chaque visage.') : T('Aucun visage trouvé : pose les cases à la main.')) + until;
                await show(found[0]?.track[0].t ?? cur);
            } catch (err) { if (d.isConnected) st.textContent = T('La recherche des visages n’a pas marché : pose les cases à la main.'); }
            finally { job = null; if (d.isConnected) { busy(false); list(); paint(); } }
        });
        let sliding = null; $('[data-mtp-ft]')?.addEventListener('input', e => { if (job) return; const t = Number(e.target.value); e.stopPropagation(); e.target.nextElementSibling.textContent = fmtT(t - from); if (sliding !== null) { sliding = t; return; } sliding = t; (async () => { while (sliding !== null) { const w = sliding; await show(w); if (sliding === w) sliding = null; } })(); });
        $('[data-mtp-x2]').addEventListener('click', () => d.close());
        ok.addEventListener('click', async () => {
            if (ro() || job) return; if (!boxes.length) { const had = !!c.faces; delete c.faces; d.close(); await C.touch(0); if (had) C.undoable(T('Flou des visages enlevé')); return; }
            const mine = $('[data-mtp-k="ftrack"]')?.checked ? boxes.map((b, i) => (b.fresh ? i : -1)).filter(i => i >= 0) : [];
            if (mine.length && ext.montageTrack?.trackPoints) {
                const me = job = {stop: false}; busy(true);
                try { for (const [k, i] of mine.entries()) { const r = await followBox(rd, boxes[i], from, to, {stopped: () => me.stop, onStep: p => { if (prog) prog.value = (k + p) / mine.length; ok.textContent = `🎯 ${k + 1}/${mine.length} · ${Math.round(p * 100)} %`; }}); if (me.stop) break; if (r) boxes[i] = r; } } catch (_) { /* sans suivi : la zone reste en place */ }
                job = null; if (!d.isConnected) return; if (me.stop) { busy(false); ok.innerHTML = okText; st.textContent = T('Suivi arrêté : rien n’a été appliqué.'); return; }
            }
            c.faces = E().facesClean({on: true, boxes, amt: c.faces?.amt ?? 18, pixel: c.faces?.pixel}); d.close(); await C.touch(0); C.undoable(T('🙈 {n} visages floutés — vérifie toujours toute la vidéo', {n: boxes.length})); openSec('faces');
        });
        list(); await show(cur);
    }

    /* ── 1 · 2 pipette de blanc (un clic sur l'aperçu) ── */
    function pickWhite(c) {
        toast(T('⚪ Clique sur l’image ce qui doit être blanc (ou gris). Échap : annuler.'));
        const cv = C.cv, stop = () => { root.removeEventListener('pointerdown', pick, true); root.removeEventListener('keydown', esc2, true); };
        const esc2 = e => { if (e.key === 'Escape') { e.preventDefault(); stop(); } };
        const pick = async e => {
            if (e.target !== cv) { stop(); return; } e.preventDefault(); e.stopPropagation(); stop();
            const r = cv.getBoundingClientRect(), x = Math.round((e.clientX - r.left) / r.width * cv.width), y = Math.round((e.clientY - r.top) / r.height * cv.height);
            const d = cv.getContext('2d').getImageData(clamp(x - 2, 0, cv.width - 5), clamp(y - 2, 0, cv.height - 5), 5, 5).data; let R = 0, G = 0, B = 0; for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; } const n = d.length / 4;
            const w = E().wbFromPick(R / n, G / n, B / n), o = c.pc?.wb || {r: 1, g: 1, b: 1};
            c.pc = E().colorClean({...(c.pc || {}), wb: {r: o.r * w.r, g: o.g * w.g, b: o.b * w.b}}) || undefined; if (!c.pc) delete c.pc;
            await C.touch(0); C.undoable(T('⚪ Blanc corrigé'));
        };
        root.addEventListener('pointerdown', pick, true); root.addEventListener('keydown', esc2, true);
    }

    /* ═════════ branchement sur la fenêtre du montage ═════════ */
    api.attach = (dl, ctx) => {
        C = ctx; D = dl; ensureCss(); wrapV3a(); sh = {dir: 0, rate: 1};
        dl.__montagePro = {prefs, savePrefs, waves, get shuttle() { return sh; }}; // pour les essais
        setTimeout(placeVu, 0);
        dl.addEventListener('close', () => { shuttleStop(); cancelAnimationFrame(vuRaf); C = null; }, {once: true});
        const curC = () => C?.selected();
        const onField = (e, commit) => {
            const f = e.target.closest?.('[data-mtp-k],[data-mtp-ch],[data-mtp-pref]'); if (!f || !dl.contains(f) || f.closest('.mtp-dlg')) return;
            if (f.hasAttribute('data-mtp-pref')) { if (commit) { savePrefs({[f.name]: f.value}); } return; }
            if (f.hasAttribute('data-mtp-ch')) { if (commit) { curveCh = f.value; C.redraw(true); } return; }
            if (!commit && f.type !== 'range') return; if (kiosk()) return;
            const c = curC(); if (!c) return; const k = f.dataset.mtpK, v = f.type === 'checkbox' ? f.checked : f.value, n = Number(v);
            if (f.type === 'range') { const o = f.parentElement.querySelector('output'); if (o) o.textContent = fmtN(n) + (o.textContent.match(/[^\d,.-]+$/)?.[0] || ''); }
            let lvl = 0, pane = false;
            if (k === 'pc.exp' || k === 'pc.tint') { c.pc = E().colorClean({...(c.pc || {}), [k.slice(3)]: n}) || undefined; if (!c.pc) delete c.pc; }
            else if (k.startsWith('mirror.')) { c.mirror = E().mirrorClean({...(c.mirror || {}), [k.slice(7)]: !!v}) || undefined; if (!c.mirror) delete c.mirror; }
            else if (k.startsWith('pmask.') && c.pmask) { const p = k.slice(6); c.pmask[p] = f.type === 'checkbox' ? !!v : p === 'mode' ? v : n; if (p === 'mode') pane = true; }
            else if (k.startsWith('faces.') && c.faces) { c.faces[k.slice(6)] = f.type === 'checkbox' ? !!v : n; }
            else if (k === 'scurve') { if (!v) delete c.scurve; else if (E().SPEED_PRESETS[v]) { c.scurve = E().SPEED_PRESETS[v].map(([u, s]) => ({u, v: s})); delete c.ramp; } lvl = 1; pane = true; }
            else if (k.startsWith('sc.')) { const [, i, p] = k.split('.'), sc = (E().scurveClean(c.scurve) || []).map(q => ({...q})); if (!sc[i]) return; sc[i][p] = p === 'u' ? n / 100 : n; c.scurve = E().scurveClean(sc) || undefined; if (!c.scurve) delete c.scurve; lvl = commit ? 1 : 0; pane = commit; }
            else if (k === 'eq.on') { c.eq = E().eqClean({...(c.eq || {}), bands: c.eq?.bands || [], on: !!v, keep: true}); if (!v) delete c.eq; lvl = 1; pane = true; }
            else if (k.startsWith('eq.')) { const [, i, p] = k.split('.'), bands = (E().eqClean({...(c.eq || {}), bands: c.eq?.bands || [], keep: true}) || {bands: E().EQ_BANDS.map(b => ({...b, g: 0}))}).bands.map(b => ({...b})); bands[i][p] = n; c.eq = E().eqClean({on: true, bands, keep: true}); lvl = 1; pane = commit; const svg = dl.querySelector('[data-mtp-sec="eq"] .mtp-svg'); if (svg) svg.outerHTML = eqSvg({bands}); }
            else if (k === 'lower.style' && c.lower) { c.lower.style = v; }
            else if ((k === 'lower.accent' || k === 'lower.bg') && c.lower && /^#[0-9a-f]{6}$/i.test(v)) { c.lower[k.slice(6)] = v.toLowerCase(); }
            else if (k.startsWith('restore.') || k === 'restore') { if (!ext.montageProEdit?.restoreField?.(c, k, v, C)) return; lvl = 1; pane = true; }
            else return;
            e.stopPropagation();
            if (commit || f.type !== 'range') C.touch(lvl, pane); else C.eng?.redraw();
        };
        dl.addEventListener('input', e => onField(e, false), true); dl.addEventListener('change', e => onField(e, true), true);
        // les boutons du panneau
        dl.addEventListener('click', async e => {
            const sm = e.target.closest?.('[data-mtp-solo],[data-mtp-mute]'); if (sm && dl.contains(sm) && !sm.closest('.mtp-dlg')) { e.preventDefault(); e.stopPropagation(); return toggleSM(sm); }
            const mk = e.target.closest?.('[data-mtp-mark]'); if (mk && dl.contains(mk)) { e.preventDefault(); e.stopPropagation(); const m = (C.P.markers || []).find(x => x.id === mk.dataset.mtpMark); if (m) { C.eng.seek(m.t); if (m.note) toast(`🔖 ${m.note}`); } return; }
            const b = e.target.closest?.('[data-mtp-do]'); if (!b || !dl.contains(b) || b.closest('.mtp-dlg')) return; e.preventDefault(); e.stopPropagation();
            const c = curC(), k = b.dataset.mtpDo; if (!c) return; if (ro()) return;
            if (k === 'pick') return pickWhite(c);
            if (k === 'wbreset') { if (c.pc) { delete c.pc.wb; c.pc = E().colorClean(c.pc) || undefined; if (!c.pc) delete c.pc; } await C.touch(0); return C.undoable(T('Blanc comme avant')); }
            if (k === 'curvereset') { if (c.pc?.curves) { delete c.pc.curves[curveCh]; c.pc = E().colorClean(c.pc) || undefined; if (!c.pc) delete c.pc; } await C.touch(0); return C.undoable(T('Courbe remise droite')); }
            if (k === 'pcreset') { delete c.pc; await C.touch(0); return C.undoable(T('Courbes, blanc et exposition remis comme au départ')); }
            if (k === 'pmdraw') return maskDialog(c);
            if (k === 'pmdel') { delete c.pmask; await C.touch(0); return C.undoable(T('Masque dessiné enlevé')); }
            if (k === 'pmtrack') return pmTrack(c, b);
            if (k === 'pmuntrack') { if (c.pmask) delete c.pmask.track; return C.touch(0); }
            if (k === 'faces') return facesDialog(c);
            if (k === 'facesdel') { delete c.faces; await C.touch(0); return C.undoable(T('Flou des visages enlevé')); }
            if (k === 'eqreset') { delete c.eq; await C.touch(1); return C.undoable(T('Égaliseur remis à plat')); }
            if (k.startsWith('eqpre:')) { const g = E().EQ_PRESETS[k.slice(6)]; c.eq = E().eqClean({on: true, bands: E().EQ_BANDS.map((x, i) => ({...x, g: g[i]}))}); await C.touch(1); return C.undoable(T('🎛️ Égaliseur réglé')); }
            if (/^(slip|slide|roll):/.test(k)) return slipDo(c, k);
            if (k.startsWith('restore')) return ext.montageProEdit?.restoreDo?.(c, k, b, C);
        }, true);
        // la courbe : tirer un point, double-clic pour en ajouter ou enlever un
        dl.addEventListener('pointerdown', e => {
            const pt = e.target.closest?.('[data-mtp-curve] circle'); if (!pt || kiosk()) return; const svg = pt.ownerSVGElement, c = curC(); if (!c) return; e.preventDefault();
            const ch = svg.dataset.mtpCurve, i = Number(pt.dataset.mtpPt), pts = (E().curveClean(c.pc?.curves?.[ch]) || [[0, 0], [255, 255]]).map(p => [...p]);
            const mv = ev => { const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 268 - 6, y = 255 - ((ev.clientY - r.top) / r.height * 268 - 6);
                const lo = i ? pts[i - 1][0] + 1 : 0, hi = i < pts.length - 1 ? pts[i + 1][0] - 1 : 255; pts[i] = [i === 0 ? 0 : i === pts.length - 1 ? 255 : clamp(Math.round(x), lo, hi), clamp(Math.round(y), 0, 255)];
                c.pc = E().colorClean({...(c.pc || {}), curves: {...(c.pc?.curves || {}), [ch]: pts}}) || undefined; if (!c.pc) delete c.pc; pt.setAttribute('cx', pts[i][0]); pt.setAttribute('cy', 255 - pts[i][1]); svg.querySelector('.cv').setAttribute('d', `M${[...E().curveLut(pts)].map((v, j) => `${j} ${255 - v}`).join('L')}`); C.eng?.redraw(); };
            const up = () => { root.removeEventListener('pointermove', mv); root.removeEventListener('pointerup', up); C.touch(0); };
            root.addEventListener('pointermove', mv); root.addEventListener('pointerup', up);
        }, true);
        dl.addEventListener('dblclick', e => {
            const svg = e.target.closest?.('[data-mtp-curve]'); if (!svg || kiosk()) return; const c = curC(); if (!c) return; e.preventDefault();
            const ch = svg.dataset.mtpCurve, pts = (E().curveClean(c.pc?.curves?.[ch]) || [[0, 0], [255, 255]]).map(p => [...p]), pt = e.target.closest('circle');
            if (pt) { const i = Number(pt.dataset.mtpPt); if (i > 0 && i < pts.length - 1) pts.splice(i, 1); }
            else { const r = svg.getBoundingClientRect(), x = Math.round((e.clientX - r.left) / r.width * 268 - 6), y = Math.round(255 - ((e.clientY - r.top) / r.height * 268 - 6)); if (x > 0 && x < 255) pts.push([x, clamp(y, 0, 255)]); }
            c.pc = E().colorClean({...(c.pc || {}), curves: {...(c.pc?.curves || {}), [ch]: pts}}) || undefined; if (!c.pc) delete c.pc; C.touch(0);
        }, true);
        // la frise : calques de réglage (glisser, tirer le bord, clic : réglages), séquences (clic : ouvrir)
        dl.addEventListener('pointerdown', e => {
            const blk = e.target.closest?.('[data-mtp-adj]'); if (!blk || kiosk()) return; e.preventDefault(); e.stopPropagation();
            const a = (C.P.adj || []).find(x => x.id === blk.dataset.mtpAdj); if (!a) return; const resize = !!e.target.closest('[data-mtp-rs]'), x0 = e.clientX, at0 = a.at, d0 = a.dur, pxs = C.pxs(); let moved = false;
            const mv = ev => { const dt = (ev.clientX - x0) / pxs; if (Math.abs(ev.clientX - x0) > 3) moved = true; if (!moved) return; if (resize) a.dur = Math.max(0.2, Math.round((d0 + dt) * 100) / 100); else a.at = Math.max(0, Math.round((at0 + dt) * 100) / 100); blk.style.left = `${C.off() + a.at * pxs}px`; blk.style.width = `${Math.max(10, a.dur * pxs)}px`; C.eng?.redraw(); };
            const up = () => { root.removeEventListener('pointermove', mv); root.removeEventListener('pointerup', up); if (moved) { C.touch(0); C.undoable(resize ? T('Calque de réglage allongé') : T('Calque de réglage déplacé')); } else adjDialog(a.id); };
            root.addEventListener('pointermove', mv); root.addEventListener('pointerup', up);
        }, true);
        dl.addEventListener('pointerdown', e => {
            if (e.button) return; const bl = e.target.closest?.('[data-mtp-grp]'), cl = e.target.closest?.('[data-mt-clip]'), P = C.P; if ((!bl && !cl) || e.target.closest('[data-mt-env].is-edit')) return; // 📈 un point de volume reste au volume
            if (bl) { const g = (P.groups || []).find(x => x.id === bl.dataset.mtpGrp); if (g?.multi) { e.preventDefault(); e.stopPropagation(); groupDrag(e, g, null); } return; }
            const [tr, ...r] = cl.dataset.mtClip.split(':'), id = r.join(':'), c = (P[tr] || []).find(x => String(x.id) === id), g = multiOf(P, c); if (g) { e.preventDefault(); e.stopPropagation(); groupDrag(e, g, {track: tr, id: c.id}); }
        }, true);
        dl.addEventListener('click', e => { const g = e.target.closest?.('[data-mtp-grp]'); if (!g || !dl.contains(g)) return; e.preventDefault(); e.stopPropagation(); if (Date.now() - gdragAt > 300) groupDialog(g.dataset.mtpGrp); }, true);
        dl.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const a = e.target.closest?.('[data-mtp-adj]'), g = e.target.closest?.('[data-mtp-grp]'); if (a) { e.preventDefault(); adjDialog(a.dataset.mtpAdj); } else if (g) { e.preventDefault(); groupDialog(g.dataset.mtpGrp); } });
        // ↔️ avant / après : le trait se glisse sur l'image
        C.cv.addEventListener('pointerdown', e => {
            const pf = prefs(); if (!pf.compare) return; const r = C.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (Math.abs(x - pf.split) > 0.04) return;
            e.preventDefault(); e.stopImmediatePropagation(); C.cv.setPointerCapture(e.pointerId);
            const mv = ev => { savePrefs({split: clamp((ev.clientX - r.left) / r.width, 0.02, 0.98)}); C.eng?.redraw(); };
            const up = () => { C.cv.removeEventListener('pointermove', mv); C.cv.removeEventListener('pointerup', up); };
            C.cv.addEventListener('pointermove', mv); C.cv.addEventListener('pointerup', up);
        }, true);
        // ⌨️ J K L et M (touches changeables : Édition → ⌨️ Raccourcis du montage ; une touche donnée ailleurs libère celle-ci)
        const keyAc = new AbortController(); dl.addEventListener('close', () => keyAc.abort(), {once: true});
        const moved = id => !!ext.editorKeyOwn?.('montage', `data-mt-cmd=${id}`);
        document.addEventListener('keydown', e => {
            if (!dl.open || [...document.querySelectorAll('dialog[open]')].at(-1) !== dl) return; if (e.target.closest?.('input, textarea, select, [contenteditable]')) return; if (e.metaKey || e.ctrlKey || e.altKey) return;
            const k = e.key.toLowerCase();
            if (k === 'k' && !moved('pro:k')) { kHeld = true; }
            if (['j', 'k', 'l'].includes(k) && !e.repeat && !moved(`pro:${k}`)) { e.preventDefault(); shuttleKey(k); return; }
            if (k === 'm' && !e.shiftKey && !moved('pro:marker')) { e.preventDefault(); api.cmd('marker'); }
        }, {signal: keyAc.signal});
        document.addEventListener('keyup', e => { if (e.key.toLowerCase() === 'k') kHeld = false; }, {signal: keyAc.signal});
    };
    async function pmTrack(c, b) {
        const so = C.P.sources[c.s]; if (!ext.montageTrack?.trackVideo || so?.kind !== 'video' || !c.pmask) return toast(T('Le suivi n’est pas disponible ici.'), 'error');
        const pts = c.pmask.pts, cx = pts.reduce((s, p) => s + p[0], 0) / pts.length / 100, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length / 100;
        try { b.disabled = true; const tr = await ext.montageTrack.trackVideo(so.src, Number(c.from), Number(c.to), clamp(cx, 0, 1), clamp(cy, 0, 1), {dt: 0.1, onStep: p => { b.textContent = `🎯 ${Math.round(p * 100)} %`; }});
            c.pmask = E().pmaskClean({...c.pmask, track: tr}); await C.touch(0); C.undoable(T('🎯 Le masque suit ce qui bouge')); } catch (e) { toast(e.message || String(e), 'error'); } finally { b.disabled = false; }
    }
    function slipDo(c, k) {
        const P = C.P, [op, n] = k.split(':'), i = P.v1.indexOf(c); if (i < 0) return;
        const st = prefs().slipStep, step = st === 'half' ? 0.5 : st === 'tenth' ? 0.1 : frameDt(), dt = Number(n) * step;
        const srcDur = x => (P.sources[x.s]?.kind === 'image' ? Infinity : Number(P.sources[x.s]?.dur) || Infinity), isImg = x => P.sources[x.s]?.kind === 'image';
        let done = 0;
        if (op === 'slip') { if (isImg(c)) return toast(T('Une photo n’a pas de contenu à faire glisser.'), 'error'); done = E().slip(c, dt, srcDur(c)); }
        else if (op === 'roll') { if (!i) return toast(T('Il faut un morceau avant celui-ci.'), 'error'); done = E().roll(P.v1, i, dt, srcDur, isImg); }
        else { if (!i || i >= P.v1.length - 1) return toast(T('Il faut un morceau avant et un après.'), 'error'); done = E().slide(P.v1, i, dt, srcDur, isImg); }
        if (!done) return toast(T('On est déjà au bout de la vidéo de ce côté.'));
        C.touch(1, true); C.undoable(T('{op} de {n} s', {op: {slip: 'Slip', slide: 'Slide', roll: 'Roll'}[op], n: fmtN(done)}));
    }
    ext.montagePro = api;
})(typeof window !== 'undefined' ? window : globalThis);
