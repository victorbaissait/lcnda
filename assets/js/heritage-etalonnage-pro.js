/* LCNDA — 🎨 Étalonnage pro : l'ÉCRAN du montage vidéo (maquette docs/design/etalonnage-pro.html ; calculs : app-etalonnage-engine.js).
 * Chargé à la demande avec son moteur (app-a-la-demande.js, groupe « etalonnage ») à l'ouverture d'un montage.
 * Branché par ext.montageGrade dans heritage-studio-av.js (entrée avant les LUT et courbes du morceau, étapes après « Montage pro »,
 * aides sur l'aperçu, panneau, menus) et une ligne dans le vectorscope (heritage-montage-plus.js).
 *   1 📊 forme d'onde, parade RVB · 2 🚦 fausses couleurs, zébrures, ligne des tons chair, couleurs trop fortes · 3 🖥️ deuxième écran
 *   4 🎯 une seule couleur · 5 〰️ courbes de teinte · 6 🧱 étapes · 7 📷 LOG · 8 🎞️ couleurs passées · 9 🌫️ rendu film
 *   10 📋 copier / coller, versions A / B, images de référence · 11 💾 LUT .cube · 12 🔬 haute précision (carte graphique, tramage).
 * Réglages perso (aides, forme d'onde, haute précision) : localStorage « genealogie-etalonnage-pro ». Rien n'est envoyé sur Internet.
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s));
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI, E = () => ext.gradeEngine, PE = () => ext.montageProEngine, V3 = () => ext.v3aEngine;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const fmtN = v => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
    const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

    /* ═════════ réglages perso ═════════ */
    function prefs() { let v = {}; try { v = JSON.parse(localStorage.getItem(E().PREF_KEY) || '{}') || {}; } catch (_) { v = {}; } return E().prefsClean(v); }
    function savePrefs(patch) { const v = E().prefsClean({...prefs(), ...patch}); try { localStorage.setItem(E().PREF_KEY, JSON.stringify(v)); } catch (_) {} return v; }

    /* ═════════ CSS (bords noirs nets, coins carrés, ombre bleue décalée ; thème sombre par les variables ; rien ne déborde à 390 px) ═════════ */
    function ensureCss() {
        if (document.getElementById('etp-css')) return;
        const st = document.createElement('style'); st.id = 'etp-css'; st.textContent = `
.etp-dlg{width:min(860px,calc(100vw - 16px));max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);padding:0;border:2px solid var(--ink,#111);border-radius:0;box-shadow:5px 5px 0 var(--blue,#055dff);background:var(--white,#fff);color:var(--ink,#111);box-sizing:border-box;overflow:auto}
.etp-dlg::backdrop{background:rgba(0,0,0,.45)}
.etp-in{display:flex;flex-direction:column;gap:10px;padding:12px;min-width:0}
.etp-head{display:flex;align-items:center;gap:8px;justify-content:space-between}.etp-head h3{margin:0;font-size:17px;overflow-wrap:anywhere}
.etp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 10px;min-width:0}
.etp-f{display:flex;flex-direction:column;gap:3px;font-size:13px;min-width:0}.etp-f>span{font-weight:600}.etp-f input,.etp-f select{min-width:0;max-width:100%;box-sizing:border-box}
.etp-f output{font-variant-numeric:tabular-nums;opacity:.8}
.etp-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}
.etp-radios{display:grid;gap:6px;margin:4px 0}
.etp-radios label{display:flex;gap:8px;align-items:flex-start;border:2px solid var(--ink,#111);padding:7px 9px;cursor:pointer;min-width:0;font-size:13px}
.etp-radios label:has(input:checked){border-color:var(--blue,#055dff);box-shadow:3px 3px 0 var(--blue,#055dff)}
.etp-radios input{margin-top:2px;flex:none}.etp-radios b{display:block}
.etp-pc{display:block;font-size:12px;opacity:.8}
.etp-adv>summary{cursor:pointer;font-weight:700;padding:4px 0}
.etp-note{font-size:12px;opacity:.85;margin:0}
.etp-warn{font-size:13px;border:2px solid var(--ink,#111);border-left-width:6px;padding:6px 8px;margin:0}
.etp-nodes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.etp-nodes li{display:flex;flex-wrap:wrap;gap:5px;align-items:center;border:2px solid var(--ink,#111);padding:5px 6px;min-width:0}
.etp-nodes li.is-edit{border-color:var(--blue,#055dff);box-shadow:3px 3px 0 var(--blue,#055dff)}
.etp-nodes li.is-off .etp-nname{opacity:.5;text-decoration:line-through}
.etp-nodes input[type=text]{flex:1 1 110px;min-width:0;width:auto;max-width:100%}
.etp-nbtns{display:flex;gap:4px;flex:none;margin-left:auto}
.etp-node{border:2px solid var(--blue,#055dff);padding:8px;display:flex;flex-direction:column;gap:8px;min-width:0}
.etp-svg{display:block;width:100%;max-width:420px;height:auto;border:2px solid var(--ink,#111);touch-action:none;background:#1b1e24}
.etp-svg .ax{stroke:#fff;opacity:.25}.etp-svg .cv{fill:none;stroke:#fff;stroke-width:2}.etp-svg circle{fill:var(--blue,#055dff);stroke:#fff;stroke-width:1.5;cursor:grab}
.etp-ab{display:inline-flex;border:2px solid var(--ink,#111)}.etp-ab button{border:0;border-radius:0;min-height:32px;padding:2px 12px;font-weight:800;background:transparent;color:inherit;cursor:pointer}.etp-ab button.is-on{background:var(--blue,#055dff);color:var(--on-blue,#fff)}
.etp-scope{position:absolute;left:14px;top:70px;z-index:30;background:#121418;color:#e8ecf2;border:2px solid #e8ecf2;box-shadow:4px 4px 0 var(--blue,#055dff);padding:8px;display:grid;gap:6px;width:min(300px,calc(100% - 28px));box-sizing:border-box}
.etp-scope canvas{width:100%;height:auto;display:block;background:#0d0f12}
.etp-scope .etp-row{justify-content:space-between}.etp-scope select{min-height:30px;background:#121418;color:#e8ecf2;border:1px solid #e8ecf2}
.etp-stills{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.etp-stills figure{margin:0;border:2px solid var(--ink,#111);padding:4px;display:flex;flex-direction:column;gap:4px;min-width:0}.etp-stills figure.is-on{border-color:var(--blue,#055dff);box-shadow:3px 3px 0 var(--blue,#055dff)}
.etp-stills img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;cursor:pointer;background:#222}
.etp-stills input{min-width:0;width:100%;box-sizing:border-box}
.etp-cmp{position:relative;border:2px solid var(--ink,#111);background:#000;max-width:100%}.etp-cmp canvas{display:block;width:100%;height:auto}
.etp-legend{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:12px}.etp-legend i{display:inline-block;width:12px;height:12px;border:1px solid var(--ink,#111);vertical-align:-2px;margin-right:4px}
@media (max-width:520px){.etp-grid{grid-template-columns:1fr}}`;
        document.head.appendChild(st);
    }
    function dialog(title, bodyHtml, {onClose} = {}) {
        ensureCss();
        const d = document.createElement('dialog'); d.className = 'modal etp-dlg'; d.dataset.ownClose = '1';
        d.innerHTML = `<div class="etp-in"><div class="etp-head"><h3>${esc(title)}</h3><button type="button" class="icon-button" data-etp-x aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>${bodyHtml}</div>`;
        document.body.appendChild(d); mountColors(d);
        const close = () => { try { d.close(); } catch (_) {} };
        d.addEventListener('close', () => { onClose?.(); d.remove(); }); d.querySelector('[data-etp-x]').addEventListener('click', close);
        d.showModal(); return {d, close, $: s => d.querySelector(s), $$: s => [...d.querySelectorAll(s)]};
    }
    function mountColors(box) {
        box.querySelectorAll('[data-etp-color]').forEach(sl => {
            const f = UI()?.colorField?.({name: sl.dataset.etpColor, value: sl.dataset.etpValue || '#3a7bd5', compact: true});
            if (!f) { sl.innerHTML = `<input type="color" name="${esc(sl.dataset.etpColor)}" value="${esc(sl.dataset.etpValue || '#3a7bd5')}" data-etp-k="${esc(sl.dataset.etpK || '')}">`; return; }
            if (sl.dataset.etpK) f.input.dataset.etpK = sl.dataset.etpK; sl.replaceChildren(f);
        });
    }
    const rangeF = (k, label, min, max, step, v, unit = '') => `<label class="etp-f"><span>${esc(T(label))}</span><input type="range" data-etp-k="${esc(k)}" min="${min}" max="${max}" step="${step}" value="${esc(v)}"><output>${esc(fmtN(v))}${esc(unit)}</output></label>`;
    const tog = (k, label, on) => `<label class="ui-toggle"><input type="checkbox" data-etp-k="${esc(k)}" ${on ? 'checked' : ''}><i></i>${esc(T(label))}</label>`;
    const radios = (name, list, cur, attr = 'data-etp-k') => `<div class="etp-radios" role="radiogroup">${list.map(([v, l, pro, con]) => `<label><input type="radio" name="etp-${esc(name)}" ${attr}="${esc(name)}" value="${esc(v)}" ${String(cur) === String(v) ? 'checked' : ''}><span><b>${esc(T(l))}</b>${pro || con ? `<span class="etp-pc">${pro ? `✓ ${esc(T(pro))}` : ''}${pro && con ? ' · ' : ''}${con ? `✗ ${esc(T(con))}` : ''}</span>` : ''}</span></label>`).join('')}</div>`;
    const detOpen = new Map(); // sous-parties d’une section (⚙️, 🎯, 〰️) : ouvertes ou fermées par la personne, gardées quand le panneau est redessiné
    const detAttr = (key, def = false) => ` data-etp-det="${key}"${(detOpen.has(key) ? detOpen.get(key) : def) ? ' open' : ''}`;
    const adv = (body, key = '') => `<details class="etp-adv"${key ? detAttr(key) : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${body}</details>`;
    const openSecs = new Set();
    const sec = (k, title, body, open = false) => `<details class="h-mt-isec etp-sec" data-etp-sec="${k}" ${open || openSecs.has(k) ? 'open' : ''}><summary><b>${esc(T(title))}</b></summary>${body}</details>`;
    const btn = (k, label, extra = '') => `<button type="button" class="button small secondary" data-etp-do="${esc(k)}" ${extra}>${esc(T(label))}</button>`;
    const sel = (k, list, cur) => `<select data-etp-k="${esc(k)}">${list.map(([v, l]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`;

    let C = null, D = null; // le montage ouvert (attach), sa fenêtre
    const api = {prefs, savePrefs};
    const raw = () => !!ext.montagePro?.raw; // « avant » de l'avant / après : sans étalonnage

    /* ═════════ projet ═════════ */
    api.clean = (P, d) => {
        [...(P.v1 || []), ...(P.v2 || [])].forEach(c => {
            const g = E().gradeClean(c.grade); if (g) c.grade = g; else delete c.grade;
            if ('gradeAlt' in c) { c.gradeAlt = E().gradeClean(c.gradeAlt) || {}; c.gradeVer = c.gradeVer === 'B' ? 'B' : 'A'; } else delete c.gradeVer;
        });
        const s = E().stillsClean(d?.gradeStills); if (s.length) P.gradeStills = s; else delete P.gradeStills;
    };

    /* ═════════ le rendu ═════════ */
    const lutMem = new Map();
    function lutOf(P, id) { const L = (P.luts || []).find(x => x.id === id); if (!L || !V3()) return null; const k = `${L.id}|${L.b64.length}`; if (!lutMem.has(k)) { lutMem.set(k, V3().lutClean(L)); if (lutMem.size > 8) lutMem.delete(lutMem.keys().next().value); } return lutMem.get(k); }
    const N = 33;
    const tabMem = new Map(); // clé → grille 33³ (Float32)
    function tableFor(key, mk) { if (tabMem.has(key)) return tabMem.get(key); const f = mk(); const t = f ? E().bakeTable(f, N) : null; tabMem.set(key, t); if (tabMem.size > 40) tabMem.delete(tabMem.keys().next().value); return t; }
    const work = new Map();
    function workCv(id, w, h) { let e = work.get(id); if (!e) { const cv = document.createElement('canvas'); e = {cv, g: cv.getContext('2d', {willReadFrequently: true})}; work.set(id, e); if (work.size > 40) work.delete(work.keys().next().value); } if (e.cv.width !== w || e.cv.height !== h) { e.cv.width = w; e.cv.height = h; } return e; }
    const sizeFor = (vw, vh, out) => { const lim = out === 'preview' ? 1280 : 2400, k = Math.min(1, lim / Math.max(vw, vh)); return [Math.max(2, Math.round(vw * k)), Math.max(2, Math.round(vh * k))]; };
    /** un morceau à étalonner sans rien autour : l'éditeur montre l'étape choisie en noir et blanc (sélection) */
    let matteView = null; // {clip, node}
    api.wantsIn = (c) => !raw() && !!(c?.grade?.inp || c?.grade?.fade);
    api.wants = (c) => !raw() && !!(c?.grade?.nodes?.some(n => n.on !== false) || c?.grade?.film || (matteView && matteView.clip === c?.id));

    /* 12 🔬 la carte graphique (WebGL 2) : la grille en virgule, interpolée, tramée avant les 8 bits */
    let GL = null, glTried = false;
    function glInit() {
        if (glTried) return GL; glTried = true;
        try {
            const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', {premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false}); if (!gl) return null;
            const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
            const pr = gl.createProgram();
            gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}'));
            gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp sampler3D;uniform sampler2D img;uniform sampler3D lut;uniform float n;uniform float seed;uniform int dith;in vec2 uv;out vec4 o;'
                + 'float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233))+seed)*43758.5453);}'
                + 'void main(){vec4 c=texture(img,vec2(uv.x,1.0-uv.y));vec3 k=(clamp(c.rgb,0.0,1.0)*(n-1.0)+0.5)/n;vec3 v=texture(lut,k).rgb;'
                + 'if(dith==1){vec2 q=gl_FragCoord.xy;v+=vec3(h(q)+h(q+17.3)-1.0,h(q+3.1)+h(q+41.7)-1.0,h(q+9.7)+h(q+5.3)-1.0)/255.0;}o=vec4(v,c.a);}'));
            gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
            gl.useProgram(pr); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
            const tImg = gl.createTexture(), tLut = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tImg); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, tLut); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(p => gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R].forEach(p => gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE));
            gl.uniform1i(gl.getUniformLocation(pr, 'img'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'lut'), 1);
            GL = {cv, gl, u: {n: gl.getUniformLocation(pr, 'n'), seed: gl.getUniformLocation(pr, 'seed'), dith: gl.getUniformLocation(pr, 'dith')}, last: null};
        } catch (e) { console.warn('étalonnage : pas de calcul sur la carte graphique', e?.message || e); GL = null; }
        return GL;
    }
    /** src (toile) → la toile du GL, grille posée ; null si la carte graphique ne sait pas */
    function glApply(src, w, h, table, seed) {
        const G = glInit(); if (!G) return null; const gl = G.gl;
        try {
            if (G.cv.width !== w || G.cv.height !== h) { G.cv.width = w; G.cv.height = h; } gl.viewport(0, 0, w, h);
            gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
            if (G.last !== table) { gl.activeTexture(gl.TEXTURE1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB16F, N, N, N, 0, gl.RGB, gl.FLOAT, table); G.last = table; }
            gl.uniform1f(G.u.n, N); gl.uniform1f(G.u.seed, (seed % 997) * 0.731); gl.uniform1i(G.u.dith, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            if (gl.getError() !== gl.NO_ERROR) return null; return G.cv;
        } catch (_) { return null; }
    }
    api.glOk = () => !!glInit();
    /** une grille sur des octets RGBA (en place, arrondi à chaque étape : le calcul habituel) */
    function apply8(d, table) { const o = [0, 0, 0], k = 1 / 255; for (let i = 0; i < d.length; i += 4) { E().sampleTable(table, N, d[i] * k, d[i + 1] * k, d[i + 2] * k, o); d[i] = Math.round(o[0] * 255); d[i + 1] = Math.round(o[1] * 255); d[i + 2] = Math.round(o[2] * 255); } return d; }

    /** le masque de forme d'une étape (0…1 par pixel) : le masque dessiné (Montage pro) ou le masque ⬭ (v3a) du morceau */
    function shapeMatte(c, kind, local, w, h) {
        const {cv, g} = workCv('etp-matte', w, h); g.save(); g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); let ok = false, fe = 0;
        if (kind.startsWith('pm') && c.pmask && PE()) { const pts = PE().pmaskAt(c.pmask, local); if (pts.length >= 3) { pts.forEach(([x, y], i) => (i ? g.lineTo(x / 100 * w, y / 100 * h) : g.moveTo(x / 100 * w, y / 100 * h))); g.closePath(); ok = true; fe = (c.pmask.feather || 0) / 100 * Math.min(w, h); } }
        if (kind.startsWith('v3') && c.mask && V3()?.maskClean) { const m = V3().maskClean(c.mask); if (m) { const ct = V3().maskCenter(m, local), cx = ct.x / 100 * w, cy = ct.y / 100 * h, rw = m.w / 200 * w, rh = m.h / 200 * h; if (m.shape === 'rect') g.rect(cx - rw, cy - rh, rw * 2, rh * 2); else g.ellipse(cx, cy, Math.max(1, rw), Math.max(1, rh), 0, 0, Math.PI * 2); ok = true; fe = m.feather / 100 * Math.max(w, h) / 4; } }
        if (ok) { if (fe > 0.4) g.filter = `blur(${fe.toFixed(1)}px)`; g.fill(); } g.restore();
        const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h), inv = kind.endsWith('-out');
        for (let i = 0; i < out.length; i++) { const v = d[i * 4 + 3] / 255; out[i] = inv ? 1 - v : v; }
        return out;
    }
    const gradeKey = g => JSON.stringify(g);
    api.prepIn = (src, vw, vh, c, P, local, out) => {
        const g = c.grade, fn = () => E().inputFn(g, id => lutOf(P, id)), key = 'in|' + JSON.stringify([g.inp || null, g.fade || null, g.inp?.lut ? (P.luts || []).find(x => x.id === g.inp.lut)?.b64.length : 0]);
        const table = tableFor(key, fn); if (!table) return null;
        const [w, h] = sizeFor(vw, vh, out), {cv, g: x} = workCv('in' + c.id + out, w, h);
        if (prefs().hp) { const gc = glApply(src, w, h, table, Math.floor(local * 24)); if (gc) { x.clearRect(0, 0, w, h); x.drawImage(gc, 0, 0); return {canvas: cv, w, h}; } }
        x.clearRect(0, 0, w, h); try { x.drawImage(src, 0, 0, w, h); } catch (_) { return null; }
        try { const im = x.getImageData(0, 0, w, h); if (prefs().hp) E().quantize(E().applyTableF(im.data, true, table, N, new Float32Array(w * h * 3)), im.data, {dither: true, seed: Math.floor(local * 24)}); else apply8(im.data, table); x.putImageData(im, 0, 0); } catch (_) { return null; }
        return {canvas: cv, w, h};
    };
    api.prep = (src, vw, vh, c, P, local, out) => {
        const g = c.grade || {}, mv = matteView && matteView.clip === c.id && out === 'preview' ? matteView.node : null;
        const st = (mv ? (g.nodes || []).slice(0, Math.max(0, (g.nodes || []).findIndex(n => n.id === mv))).filter(n => n.on !== false).map(n => ({fn: E().nodeFn(n), mask: n.mask || '', id: n.id})).filter(s => s.fn) : E().stages(g))
            .map((s, i) => ({...s, table: tableFor(`st|${mv ? 'mv' + i : i}|${gradeKey(mv ? (g.nodes || []).find(n => n.id === s.id) : [g.nodes, g.film?.look, g.film?.amt])}|${s.id || ''}`, () => s.fn)})).filter(s => s.table);
        const fl = mv ? null : g.film || null;
        if (!st.length && !fl?.iso && !fl?.hal && !fl?.bloom && !mv) return null;
        const [w, h] = sizeFor(vw, vh, out), {cv, g: x} = workCv('gr' + c.id + out, w, h), seed = Math.floor(local * 24), hp = prefs().hp;
        x.clearRect(0, 0, w, h);
        // 🔬 tout d'un coup sur la carte graphique (pas de masque de forme)
        if (hp && st.length === 1 && !st[0].mask) { const gc = glApply(src, w, h, st[0].table, seed); if (gc) { x.drawImage(gc, 0, 0); st.length = 0; } else { try { x.drawImage(src, 0, 0, w, h); } catch (_) { return null; } } }
        else { try { x.drawImage(src, 0, 0, w, h); } catch (_) { return null; } }
        let im; try { im = x.getImageData(0, 0, w, h); } catch (_) { return null; }
        const d = im.data;
        if (st.length) {
            if (hp) {
                let f = E().toFloat(d); const tmp = new Float32Array(f.length);
                for (const s of st) { E().applyTableF(f, false, s.table, N, tmp); if (s.mask) { const m = shapeMatte(c, s.mask, local, w, h); for (let p = 0; p < m.length; p++) { const k = m[p]; f[p * 3] += (tmp[p * 3] - f[p * 3]) * k; f[p * 3 + 1] += (tmp[p * 3 + 1] - f[p * 3 + 1]) * k; f[p * 3 + 2] += (tmp[p * 3 + 2] - f[p * 3 + 2]) * k; } } else f.set(tmp); }
                E().quantize(f, d, {dither: true, seed});
            } else {
                for (const s of st) { if (!s.mask) { apply8(d, s.table); continue; } const m = shapeMatte(c, s.mask, local, w, h), o = [0, 0, 0]; for (let p = 0, i = 0; i < d.length; p++, i += 4) { const k = m[p]; if (k < 0.002) continue; E().sampleTable(s.table, N, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, o); d[i] = Math.round(d[i] + (o[0] * 255 - d[i]) * k); d[i + 1] = Math.round(d[i + 1] + (o[1] * 255 - d[i + 1]) * k); d[i + 2] = Math.round(d[i + 2] + (o[2] * 255 - d[i + 2]) * k); } }
            }
        }
        if (mv) { const n = (g.nodes || []).find(q => q.id === mv); if (n?.q) E().matteImage(d, n.q); x.putImageData(im, 0, 0); return {canvas: cv, w, h}; }
        x.putImageData(im, 0, 0);
        if (fl?.hal || fl?.bloom) filmGlow(x, d, w, h, fl);
        if (fl?.iso) { const im2 = x.getImageData(0, 0, w, h); E().grain(im2.data, w, h, fl.iso, seed, Math.max(w, h) / 1280); x.putImageData(im2, 0, 0); }
        return {canvas: cv, w, h};
    };
    /** 9 🌫️ halo autour des lumières (rouge orangé, large) et flou des hautes lumières (blanc, serré) */
    function filmGlow(x, d, w, h, fl) {
        const {cv: hc, g: hg} = workCv('etp-glow', w, h), hi = hg.createImageData(w, h), u = Math.max(w, h) / 1280;
        const one = (thr, tint, blur, a) => { E().highlights(d, hi.data, thr, tint); hg.putImageData(hi, 0, 0); x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = clamp(a, 0, 1); x.filter = `blur(${(blur * u).toFixed(1)}px)`; x.drawImage(hc, 0, 0); x.restore(); };
        if (fl.bloom) one(0.72, null, 10, fl.bloom * 0.9);
        if (fl.hal) one(0.8, [1, 0.32, 0.12], 26, fl.hal);
    }

    /* ═════════ 2 🚦 aides à l'exposition · 3 🖥️ deuxième écran (aperçu seulement : jamais dans le fichier) ═════════ */
    let cleanCv = null, cleanOn = false;
    /** l'image du moment SANS les aides (fausses couleurs, zébrures) : pour la forme d'onde, le vectorscope, la pipette et les références ; null = l'aperçu est déjà propre */
    api.frame = () => (cleanOn && cleanCv && !raw() && prefs().aid ? cleanCv : null);
    const liveCv = () => api.frame() || C.cv;
    api.overlay = (g, W, H) => {
        if (raw()) return; mirror(g.canvas);
        const pf = prefs(); if (!pf.aid) { cleanOn = false; return; }
        try { const e = workCv('etp-clean', W, H); e.g.clearRect(0, 0, W, H); e.g.drawImage(g.canvas, 0, 0); cleanCv = e.cv; cleanOn = true; } catch (_) { cleanOn = false; }
        let im; try { im = g.getImageData(0, 0, W, H); } catch (_) { return; }
        const ph = Math.floor(performance.now() / 150) % 8;
        if (pf.aid === 'false') E().falseColor(im.data); else if (pf.aid === 'zebra') E().zebra(im.data, W, H, pf.zebra / 100, ph); else E().markIllegal(im.data, W, H, ph);
        g.putImageData(im, 0, 0);
        const lb = {false: T('🚦 Fausses couleurs'), zebra: T('🦓 Zébrures au-dessus de {n} %', {n: pf.zebra}), illegal: T('📺 Couleurs trop fortes pour une télé')}[pf.aid];
        g.save(); const fs = Math.max(11, Math.round(H / 32)); g.font = `700 ${fs}px system-ui,sans-serif`; const tw = g.measureText(lb).width; g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(8, H - fs - 16, tw + 12, fs + 8); g.fillStyle = '#fff'; g.fillText(lb, 14, H - 12); g.restore();
    };
    api.overlayOn = () => !!prefs().aid || !!(OUT && !OUT.closed);
    let OUT = null;
    function mirror(src) { if (!OUT || OUT.closed || !OUT.__etp) return; try { const c = OUT.__etp; if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; } c.getContext('2d').drawImage(src, 0, 0); } catch (_) {} }
    async function secondScreen() {
        if (OUT && !OUT.closed) { OUT.focus(); return; }
        let feat = 'popup,width=960,height=560', other = false;
        try { if (root.getScreenDetails) { const sd = await root.getScreenDetails(); const s = sd.screens.find(x => x !== sd.currentScreen); if (s) { other = true; feat = `popup,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}`; } } } catch (_) { /* refusé : une fenêtre simple */ }
        const w = root.open('', 'lcnda-etalonnage-ecran', feat); if (!w) return toast(T('Le navigateur a bloqué la fenêtre : autorise les fenêtres pour cette page, puis recommence.'), 'error');
        const doc = w.document; doc.title = T('🖥️ Aperçu plein écran'); doc.body.replaceChildren(); doc.documentElement.style.background = '#000';
        Object.assign(doc.body.style, {margin: '0', background: '#000', display: 'grid', placeItems: 'center', height: '100vh', overflow: 'hidden', font: '15px system-ui,sans-serif'});
        const cv = doc.createElement('canvas'); Object.assign(cv.style, {maxWidth: '100vw', maxHeight: '100vh', width: '100%', height: '100%', objectFit: 'contain', display: 'block'});
        const b = doc.createElement('button'); b.type = 'button'; b.textContent = T('⛶ Plein écran'); Object.assign(b.style, {position: 'fixed', top: '12px', right: '12px', padding: '10px 16px', font: '700 16px system-ui,sans-serif', border: '2px solid #fff', borderRadius: '0', background: '#055dff', color: '#fff', cursor: 'pointer', boxShadow: '4px 4px 0 #fff'});
        b.addEventListener('click', () => { (cv.requestFullscreen ? cv.requestFullscreen() : Promise.reject()).then(() => { b.hidden = true; }).catch(() => {}); });
        doc.addEventListener('fullscreenchange', () => { b.hidden = !!doc.fullscreenElement; });
        doc.body.append(cv, b); w.__etp = cv; OUT = w;
        C?.eng?.redraw(); // l'image suit : chaque image dessinée dans l'aperçu est recopiée (api.overlay)
        toast(other ? T('🖥️ L’image est sur le deuxième écran : clique « ⛶ Plein écran » dans cette fenêtre.') : T('🖥️ Fenêtre d’aperçu ouverte : glisse-la sur le deuxième écran (ou la télé), puis « ⛶ Plein écran ».'), 'success');
    }

    /* ═════════ 1 📊 forme d'onde et parade ═════════ */
    function scopePanel() {
        const stage = D?.querySelector('.h-mt-stage') || D; const old = stage?.querySelector('.etp-scope'); if (old) { old.remove(); return; } if (!stage || !C) return;
        ensureCss(); const box = document.createElement('div'); box.className = 'etp-scope'; const pf = prefs();
        box.innerHTML = `<div class="etp-row"><b>${esc(T('📊 Forme d’onde'))}</b><select data-etp-scopek aria-label="${esc(T('Instrument'))}"><option value="parade" ${pf.scope === 'parade' ? 'selected' : ''}>${esc(T('Parade RVB'))}</option><option value="wave" ${pf.scope === 'wave' ? 'selected' : ''}>${esc(T('Forme d’onde (luminosité)'))}</option></select><button type="button" class="icon-button small" data-etp-scopex aria-label="${esc(T('Fermer'))}">×</button></div><canvas width="288" height="160"></canvas><small data-etp-dom></small>`;
        stage.appendChild(box); box.querySelector('[data-etp-scopex]').addEventListener('click', () => box.remove());
        box.querySelector('[data-etp-scopek]').addEventListener('change', e => { savePrefs({scope: e.target.value}); last = 0; });
        const sg = box.querySelector('canvas').getContext('2d'), sm = document.createElement('canvas'), smg = sm.getContext('2d', {willReadFrequently: true}), dom = box.querySelector('[data-etp-dom]');
        let last = 0;
        const frame = now => {
            if (!box.isConnected || !C) return; requestAnimationFrame(frame); if (now - last < 180) return; last = now; const cv = liveCv(); if (!cv?.width) return;
            const SW = 192, SH = Math.max(1, Math.round(SW * cv.height / cv.width)); sm.width = SW; sm.height = SH; try { smg.drawImage(cv, 0, 0, SW, SH); } catch (_) { return; }
            let px; try { px = smg.getImageData(0, 0, SW, SH).data; } catch (_) { return; }
            api.lastScope = drawScope(sg, px, SW, SH, prefs().scope); dom.textContent = api.lastScope.dom;
        };
        requestAnimationFrame(frame);
    }
    /** dessine l'instrument ; rend {dom (la dominante, en mots), means} */
    function drawScope(sg, px, SW, SH, kind) {
        const Wc = 288, Hc = 160, rows = 128, cols = kind === 'parade' ? 96 : 192, sd = E().scopeData(px, SW, SH, {cols, rows});
        sg.fillStyle = '#0d0f12'; sg.fillRect(0, 0, Wc, Hc); sg.strokeStyle = 'rgba(255,255,255,.18)'; sg.fillStyle = 'rgba(255,255,255,.55)'; sg.font = '9px system-ui,sans-serif';
        [0, 25, 50, 75, 100].forEach(p => { const y = 6 + (100 - p) / 100 * (Hc - 12); sg.beginPath(); sg.moveTo(0, y); sg.lineTo(Wc, y); sg.stroke(); sg.fillText(String(p), 2, y - 2); });
        const plot = (arr, x0, wd, col) => {
            const im = sg.getImageData(x0, 6, wd, Hc - 12), D2 = im.data, mx = Math.max(1, SH * 0.6);
            for (let x = 0; x < wd; x++) { const c = Math.min(cols - 1, Math.floor(x / wd * cols)); for (let j = 0; j < rows; j++) { const v = arr[c * rows + j]; if (!v) continue; const y = Math.round((rows - 1 - j) / (rows - 1) * (Hc - 13)), i = (y * wd + x) * 4, k = Math.min(1, 0.25 + Math.sqrt(v / mx)); D2[i] = Math.min(255, D2[i] + col[0] * k); D2[i + 1] = Math.min(255, D2[i + 1] + col[1] * k); D2[i + 2] = Math.min(255, D2[i + 2] + col[2] * k); } }
            sg.putImageData(im, x0, 6);
        };
        if (kind === 'parade') { const w3 = Math.floor(Wc / 3); plot(sd.r, 0, w3 - 2, [255, 70, 70]); plot(sd.g, w3, w3 - 2, [70, 255, 110]); plot(sd.b, 2 * w3, w3 - 2, [90, 140, 255]); }
        else plot(sd.y, 0, Wc, [200, 230, 210]);
        // la dominante : la moyenne des trois couleurs
        const m = [sd.r, sd.g, sd.b].map(a => { let s = 0, n = 0; for (let c = 0; c < cols; c++) for (let j = 0; j < rows; j++) { const v = a[c * rows + j]; s += v * j; n += v; } return n ? s / n / (rows - 1) * 255 : 0; });
        const avg = (m[0] + m[1] + m[2]) / 3, i = m.map((v, k) => [Math.abs(v - avg), k]).sort((a, b) => b[0] - a[0])[0];
        const dom = i[0] < 6 ? T('Pas de dominante') : T('Dominante : {c} ({s}{n})', {c: [T('rouge'), T('vert'), T('bleu')][i[1]], s: m[i[1]] > avg ? '+' : '−', n: Math.round(i[0])});
        return {dom, means: m};
    }
    api.drawScope = drawScope;
    /** dans le vectorscope (heritage-montage-plus.js) : la ligne des tons chair renforcée et la part de la peau dessus */
    api.scopeExtra = (vg, px, C0, R) => {
        if (!prefs().skin) return; const [x, y] = ext.montageWheels?.scopeXY(224, 172, 138) || [0, 0], a = Math.atan2(y, x);
        vg.save(); vg.strokeStyle = 'rgba(255,170,120,.95)'; vg.lineWidth = 2; vg.setLineDash([4, 3]); vg.beginPath(); vg.moveTo(C0, C0); vg.lineTo(C0 + Math.cos(a) * R, C0 + Math.sin(a) * R); vg.stroke();
        vg.setLineDash([]); vg.fillStyle = 'rgba(255,200,160,.95)'; vg.font = '10px system-ui,sans-serif'; vg.textAlign = 'left'; vg.fillText(T('Peau : {n} %', {n: Math.round(E().skinShare(px) * 100)}), 4, 2 * C0 - 6); vg.restore();
    };

    /* ═════════ le panneau 🎯 Élément ═════════ */
    const HC = [['hh', 'Teinte → teinte', 'décaler les verts vers le jaune', ''], ['hs', 'Teinte → saturation', 'calmer un rouge criard', ''], ['ls', 'Luminosité → saturation', 'désaturer les ombres', '']];
    let hcMode = 'hh';
    const editOf = new Map(); // morceau → étape modifiée
    const nodePresets = () => [['balance', T('Équilibre')], ['contrast', T('Contraste')], ['sky', T('Ciel')], ['skin', T('Peau')], ['mood', T('Ambiance')], ['custom', T('Étape')]];
    const hcSvg = (kind, pts) => {
        const K = E().HUE_CURVES[kind], t = E().hcTable(kind, pts), Nn = K.wrap ? 360 : 256, yOf = v => 100 - (v - K.lo) / (K.hi - K.lo) * 100;
        const path = Array.from({length: 73}, (_, i) => { const x = i / 72, v = t ? t[Math.min(Nn - 1, Math.round(x * (Nn - 1)))] : K.one; return `${(x * 360).toFixed(1)} ${yOf(v).toFixed(1)}`; }).join('L');
        const grad = K.wrap ? `<defs><linearGradient id="etp-hue-${kind}">${[0, 60, 120, 180, 240, 300, 360].map(h => `<stop offset="${(h / 360 * 100).toFixed(1)}%" stop-color="hsl(${h},70%,45%)"/>`).join('')}</linearGradient></defs><rect x="0" y="94" width="360" height="6" fill="url(#etp-hue-${kind})"/>` : '<defs><linearGradient id="etp-lum"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect x="0" y="94" width="360" height="6" fill="url(#etp-lum)"/>';
        return `<svg class="etp-svg" viewBox="-6 -6 372 112" data-etp-hc="${kind}" role="img" aria-label="${esc(T('Courbe de teinte'))}">${grad}<path class="ax" d="M0 ${yOf(K.one).toFixed(1)}H360M90 0V100M180 0V100M270 0V100" fill="none"/><path class="cv" d="M${path}"/>${(E().hcClean(kind, pts) || []).map(([x, y], i) => `<circle cx="${(K.wrap ? x : x * 360).toFixed(1)}" cy="${yOf(y).toFixed(1)}" r="6" data-etp-pt="${i}"/>`).join('')}</svg>`;
    };
    function nodeHtml(c, n) {
        const q = E().qualClean(n.q), hasPm = !!c.pmask, hasV3 = !!c.mask; // valeurs par défaut même si le projet vient d’ailleurs
        const masks = [['', 'Toute l’image'], ['pm', 'Dans le masque dessiné'], ['pm-out', 'Hors du masque dessiné'], ['v3', 'Dans le masque ⬭'], ['v3-out', 'Hors du masque ⬭']];
        const qHsl = q ? E().hsl2rgb(q.h, q.s, q.l, [0, 0, 0]).map(v => Math.round(v * 255)) : [58, 123, 213], hex = '#' + qHsl.map(v => v.toString(16).padStart(2, '0')).join('');
        return `<div class="etp-node" data-etp-node="${esc(n.id)}">
            <div class="etp-grid">${rangeF('n.exp', 'Exposition (diaphragmes)', -3, 3, 0.05, n.exp || 0)}${rangeF('n.con', 'Contraste', -1, 1, 0.02, n.con || 0)}${rangeF('n.sat', 'Saturation', 0, 2, 0.02, n.sat ?? 1, ' ×')}${rangeF('n.temp', 'Température (froid ↔ chaud)', -1, 1, 0.02, n.temp || 0)}${rangeF('n.tint', 'Teinte (vert ↔ magenta)', -1, 1, 0.02, n.tint || 0)}</div>
            ${adv(`<div class="etp-grid">${rangeF('n.hue', 'Rotation des teintes', -180, 180, 1, n.hue || 0, '°')}${rangeF('n.pivot', 'Pivot du contraste', 0.1, 0.9, 0.01, n.pivot ?? 0.45)}${rangeF('n.mix', 'Force de l’étape', 0, 1, 0.02, n.mix ?? 1)}</div>
                <label class="etp-f"><span>${esc(T('Masque de l’étape'))}</span>${sel('n.mask', masks, n.mask || '')}</label>${(n.mask?.startsWith('pm') && !hasPm) || (n.mask?.startsWith('v3') && !hasV3) ? `<p class="etp-warn">⚠️ ${esc(T('Ce morceau n’a pas encore ce masque : dessine-le d’abord (✏️ Masque dessiné, ou ⬭ Masque).'))}</p>` : `<p class="etp-note">${esc(T('Le masque reprend la forme du morceau (même si son effet est éteint).'))}</p>`}`, 'node')}
            <details class="etp-adv"${detAttr('q', !!q)}><summary>🎯 ${esc(T('Ne corriger qu’une couleur'))} ▸</summary>
                ${tog('q.on', 'Seulement la couleur choisie', !!q)}
                <div class="etp-row">${btn('qpick', '🎯 Pipette : clique la couleur sur l’image')}<span>${esc(T('ou'))}</span><span data-etp-color="etp-q" data-etp-value="${hex}" data-etp-k="q.color"></span></div>
                ${q ? `<div class="etp-grid">${rangeF('q.ht', 'Tolérance de teinte', 1, 90, 1, q.ht, '°')}${rangeF('q.st', 'Tolérance de saturation', 0.02, 1, 0.01, q.st)}${rangeF('q.lt', 'Tolérance de luminosité', 0.02, 1, 0.01, q.lt)}${rangeF('q.soft', 'Bord adouci', 0, 1, 0.02, q.soft)}</div>
                ${tog('q.skin', 'Protéger les tons chair', q.skin)}${tog('q.inv', 'Inverser (tout sauf cette couleur)', q.inv)}${tog('q.view', 'Voir la sélection en noir et blanc', matteView?.node === n.id)}` : ''}
                <p class="etp-pc">✓ ${esc(T('un ciel plus bleu sans toucher aux visages'))} · ✗ ${esc(T('réglage fin à apprendre'))}</p></details>
            <details class="etp-adv"${detAttr('hc', !!(n.hh || n.hs || n.ls))}><summary>〰️ ${esc(T('Courbes de teinte'))} ▸</summary>
                ${radios('hc.mode', HC, hcMode, 'data-etp-hcm')}${hcSvg(hcMode, n[hcMode])}
                <p class="etp-note">${esc(T('Double-clic sur la courbe : un point ; tire-le vers le haut ou le bas ; double-clic sur un point : l’enlever.'))}</p>
                <div class="etp-row">${btn('hcreset', '↺ Courbe à plat')}</div></details>
        </div>`;
    }
    api.paneHtml = (c, P, track, img) => {
        if (!c || !(track === 'v1' || track === 'v2')) return ''; const g = c.grade || {}, nodes = g.nodes || [], out = [];
        let ed = editOf.get(c.id); if (!nodes.some(n => n.id === ed)) ed = nodes[0]?.id; if (ed) editOf.set(c.id, ed);
        const cur = nodes.find(n => n.id === ed);
        out.push(sec('nodes', '🧱 Étalonnage en étapes', `<p class="etp-note">${esc(T('Chaque étape fait une chose (1. équilibre, 2. contraste, 3. ciel…) : éteins-la pour voir ce qu’elle change, change l’ordre, ou limite-la à un masque.'))}</p>
            <ol class="etp-nodes">${nodes.map((n, i) => `<li class="${n.id === ed ? 'is-edit' : ''} ${n.on === false ? 'is-off' : ''}"><input type="checkbox" data-etp-k="non.${esc(n.id)}" ${n.on !== false ? 'checked' : ''} aria-label="${esc(T('Étape allumée'))}"><b>${i + 1}.</b><input type="text" class="etp-nname" value="${esc(n.name)}" data-etp-k="nname.${esc(n.id)}" aria-label="${esc(T('Nom de l’étape'))}">
                <span class="etp-nbtns"><button type="button" class="icon-button small" data-etp-do="edit:${esc(n.id)}" aria-label="${esc(T('Régler cette étape'))}" title="${esc(T('Régler cette étape'))}">✎</button><button type="button" class="icon-button small" data-etp-do="up:${esc(n.id)}" ${i ? '' : 'disabled'} aria-label="${esc(T('Monter'))}" title="${esc(T('Monter'))}">↑</button><button type="button" class="icon-button small" data-etp-do="down:${esc(n.id)}" ${i < nodes.length - 1 ? '' : 'disabled'} aria-label="${esc(T('Descendre'))}" title="${esc(T('Descendre'))}">↓</button><button type="button" class="icon-button small" data-etp-do="del:${esc(n.id)}" aria-label="${esc(T('Enlever'))}" title="${esc(T('Enlever'))}">🗑</button></span></li>`).join('')}</ol>
            <div class="etp-row"><select data-etp-newk aria-label="${esc(T('Nom de la nouvelle étape'))}">${nodePresets().map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select>${btn('add', '＋ Ajouter une étape')}</div>
            ${cur ? nodeHtml(c, cur) : ''}
            <p class="etp-pc">✓ ${esc(T('on sait toujours ce qui fait quoi'))} · ✗ ${esc(T('plus technique que les réglages simples'))}</p>`, !!nodes.length));
        const inp = g.inp || {}, luts = P.luts || [];
        out.push(sec('log', '📷 Vidéo « LOG » (grise et terne)', `${radios('inp.mode', [['', 'Image normale', 'rien à faire', ''], ['log', 'LOG ramené en image normale (courbe générique)', 'en un clic, sans fichier', 'approché : chaque appareil a son profil'], ['cube', 'LUT d’entrée importée (fichier .cube de l’appareil)', 'le rendu exact prévu pour l’appareil', 'il faut le fichier']], inp.mode || '')}
            ${inp.mode === 'log' ? `<div class="etp-grid">${rangeF('inp.exp', 'Exposition (diaphragmes)', -3, 3, 0.05, inp.exp || 0)}${rangeF('inp.con', 'Contraste', -0.6, 0.6, 0.02, inp.con || 0)}</div>` : ''}
            ${inp.mode === 'cube' ? `<label class="etp-f"><span>${esc(T('LUT d’entrée'))}</span>${luts.length ? sel('inp.lut', [['', T('— choisir —')], ...luts.map(L => [L.id, L.name])], inp.lut || '') : `<span class="etp-note">${esc(T('Aucune LUT dans ce projet.'))}</span>`}</label>` : ''}
            <div class="etp-row"><label class="button small secondary">⤒ ${esc(T('Importer un fichier .cube…'))}<input type="file" accept=".cube,text/plain" data-etp-cube hidden></label></div>
            <p class="etp-note">${esc(T('Aucune LUT de fabricant n’est copiée dans l’app : importe celle fournie avec ton appareil. Elle se pose avant tous les autres réglages.'))}</p>`, !!g.inp));
        const fd = E().fadeClean(g.fade); // toujours complet (force, retouche par couche), même pour un projet venu d’ailleurs
        out.push(sec('fade', '🎞️ Raviver les couleurs passées', `<p class="etp-note">${esc(T('Pour les films Super 8, 8 mm et les diapositives numérisés qui ont viré au rouge ou au magenta.'))}</p>
            ${radios('fkind', [['film', 'Film (Super 8, 8 mm)', 'corrige fort la dérive', ''], ['slide', T('Diapositive', {ctx: 'photo'}), 'garde les noirs profonds', '']], fd?.kind || 'film', 'data-etp-fkind')}
            <div class="etp-row">${btn('fadeauto', '🪄 Corriger automatiquement (cette image)')}${fd ? btn('fadeoff', '✕ Enlever la correction') : ''}</div>
            ${fd ? `${rangeF('fade.amt', 'Force', 0, 1, 0.02, fd.amt)}${adv(`<p class="etp-note">${esc(T('Retouche à la main, couche par couche :'))}</p><div class="etp-grid">${rangeF('fade.bal.0', 'Rouge', -1, 1, 0.02, fd.bal[0])}${rangeF('fade.bal.1', 'Vert', -1, 1, 0.02, fd.bal[1])}${rangeF('fade.bal.2', 'Bleu', -1, 1, 0.02, fd.bal[2])}</div>`, 'fade')}` : ''}
            <p class="etp-pc">✓ ${esc(T('grand-mère retrouve ses vraies couleurs'))} · ✗ ${esc(T('ne recrée pas une couleur complètement disparue'))}</p>`, !!fd));
        const fl = g.film || {};
        out.push(sec('film', '🌫️ Rendu film', `<div class="etp-grid"><label class="etp-f"><span>${esc(T('Tirage', {ctx: 'print'}))}</span>${sel('film.look', E().PRINTS, fl.look || '')}</label>${fl.look ? rangeF('film.amt', 'Force du tirage', 0, 1, 0.02, fl.amt ?? 1) : ''}
            <label class="etp-f"><span>${esc(T('Grain (sensibilité)'))}</span>${sel('film.iso', E().ISOS.map(v => [v, v ? `${v} ISO` : T('Aucun')]), fl.iso || 0)}</label>${rangeF('film.hal', 'Halo autour des lumières', 0, 1, 0.02, fl.hal || 0)}${rangeF('film.bloom', 'Flou des hautes lumières', 0, 1, 0.02, fl.bloom || 0)}</div>
            <p class="etp-pc">✓ ${esc(T('un film de famille homogène'))} · ✗ ${esc(T('à doser'))}</p>`, !!g.film));
        const pf = prefs(), ver = c.gradeVer || 'A', still = (P.gradeStills || []).length;
        out.push(sec('keep', '📋 Copier, comparer, garder', `<div class="etp-row"><span class="etp-ab" role="group" aria-label="${esc(T('Version de l’étalonnage'))}"><button type="button" data-etp-do="ver:A" class="${ver === 'A' ? 'is-on' : ''}" aria-pressed="${ver === 'A'}">A</button><button type="button" data-etp-do="ver:B" class="${ver === 'B' ? 'is-on' : ''}" aria-pressed="${ver === 'B'}">B</button></span>${btn('abcopy', ver === 'A' ? 'Copier A dans B' : 'Copier B dans A')}</div>
            <div class="etp-row">${btn('copy', '📋 Copier l’étalonnage')}${btn('paste', '📋 Coller ici', clipboard ? '' : 'disabled')}${btn('pasteall', '📋 Coller sur tous les plans', clipboard ? '' : 'disabled')}</div>
            <div class="etp-row">${btn('still', '📸 Garder cette image en référence')}<button type="button" class="button small secondary" data-etp-do="gallery" ${still ? '' : 'disabled'}>${esc(T('🖼️ Comparer aux références'))}${still ? ` (${still})` : ''}</button></div>
            <div class="etp-row">${btn('lut', '💾 Exporter en LUT .cube…')}${c.grade ? btn('reset', '↺ Tout l’étalonnage comme au départ') : ''}</div>
            <p class="etp-note">${esc(pf.hp ? T('🔬 Haute précision allumée (menu Affichage).') : T('🔬 Haute précision : menu Affichage.'))}</p>`, false));
        return out.join('');
    };

    /* ═════════ menus ═════════ */
    api.menu = kind => ({
        file: [['grade:lut', T('💾 Exporter l’étalonnage en LUT .cube…')]],
        fx: [['-'], ['grade:nodes', T('🧱 Étalonnage en étapes')], ['grade:qual', T('🎯 Corriger une seule couleur')], ['grade:huec', T('〰️ Courbes de teinte')], ['grade:log', T('📷 Vidéo LOG → image normale')], ['grade:fade', T('🎞️ Raviver les couleurs passées')], ['grade:film', T('🌫️ Rendu film (grain, halo, tirages)')], ['grade:copy', T('📋 Copier l’étalonnage')], ['grade:paste', T('📋 Coller l’étalonnage')], ['grade:gallery', T('🖼️ Images de référence…')]],
        view: [['-'], ['grade:scope', T('📊 Forme d’onde et parade RVB')], ['grade:aids', T('🚦 Aides à l’exposition…')], ['grade:screen', T('🖥️ Aperçu sur un deuxième écran')], ['grade:hp', T('🔬 Calcul haute précision (marche / arrêt)')]],
    }[kind] || []);

    /* ═════════ les commandes ═════════ */
    let clipboard = null;
    const selPair = () => { const c = C?.selected(); return c ? [C.sel?.track, c] : [null, null]; };
    const needClip = () => { const [tr, c] = selPair(); if (!c || !['v1', 'v2'].includes(tr)) { toast(T('Choisis d’abord un morceau sur la frise.'), 'error'); return null; } return c; };
    const ro = () => { if (kiosk()) { toast(T('Mode consultation : rien ne se modifie.'), 'error'); return true; } return false; };
    const openSec = k => { openSecs.add(k); D.querySelector('[data-mt-tab="item"]')?.click(); setTimeout(() => { const s = D.querySelector(`[data-etp-sec="${k}"]`); if (s) { s.open = true; s.scrollIntoView({block: 'nearest'}); } }, 40); };
    const setGrade = (c, g) => { const v = E().gradeClean(g); if (v) c.grade = v; else delete c.grade; };
    let uid = 0; const nid = () => `n${Date.now().toString(36).slice(-4)}${(uid++).toString(36)}`;
    function addNode(c, preset = 'custom') {
        const g = clone(c.grade) || {}; g.nodes = g.nodes || []; if (g.nodes.length >= E().NODE_MAX) { toast(T('{n} étapes au plus.', {n: E().NODE_MAX}), 'error'); return null; }
        const name = nodePresets().find(p => p[0] === preset)?.[1] || T('Étape'), id = nid();
        const extra = {sky: {q: {on: true, h: 210, s: 0.5, l: 0.6, ht: 25, st: 0.5, lt: 0.45, soft: 0.5, skin: true}}, skin: {q: {on: true, h: 22, s: 0.4, l: 0.6, ht: 18, st: 0.4, lt: 0.4, soft: 0.5}}}[preset] || {};
        g.nodes.push(E().newNode(id, name, extra)); setGrade(c, g); editOf.set(c.id, id); return id;
    }
    api.cmd = async (k, b) => {
        if (!C) return;
        if (k === 'scope') return scopePanel();
        if (k === 'aids') return aidsDialog();
        if (k === 'screen') return secondScreen();
        if (k === 'hp') { const was = prefs().hp, v = savePrefs({hp: !was}); C.eng?.redraw(); const ok = !v.hp || api.glOk();
            return A().undoToast ? A().undoToast(v.hp ? (ok ? T('🔬 Haute précision : calcul en virgule sur la carte graphique, tramé avant les 8 bits de l’export.') : T('🔬 Haute précision : calcul en virgule (sans carte graphique, plus lent), tramé avant les 8 bits.')) : T('🔬 Haute précision arrêtée.'), {undo: () => { savePrefs({hp: was}); C.eng?.redraw(); }}) : toast(T('🔬 Haute précision arrêtée.')); }
        if (k === 'gallery') return gallery();
        const c = needClip(); if (!c) return;
        if (k === 'lut') return lutDialog(c);
        if (ro()) return;
        if (k === 'nodes') { if (!c.grade?.nodes?.length) { addNode(c, 'balance'); await C.touch(0); C.undoable(T('🧱 Étape ajoutée')); } return openSec('nodes'); }
        if (k === 'qual' || k === 'huec') { if (!c.grade?.nodes?.length) { addNode(c, k === 'qual' ? 'sky' : 'custom'); await C.touch(0); C.undoable(T('🧱 Étape ajoutée')); } else if (k === 'qual') { const n = c.grade.nodes.find(x => x.id === editOf.get(c.id)) || c.grade.nodes[0]; if (!n.q) { n.q = {on: true, h: 210, s: 0.5, l: 0.55}; setGrade(c, c.grade); await C.touch(0); } } openSec('nodes'); return setTimeout(() => D.querySelectorAll('[data-etp-sec="nodes"] .etp-node > details').forEach((x, i) => { if ((k === 'qual' && i === 1) || (k === 'huec' && i === 2)) { x.open = true; x.scrollIntoView({block: 'nearest'}); } }), 80); }
        if (k === 'log' || k === 'fade' || k === 'film') return openSec(k);
        if (k === 'copy' || k === 'paste') return doBtn(c, k);
    };
    async function doBtn(c, k, b) {
        const P = C.P;
        if (k === 'copy') { if (!c.grade) return toast(T('Ce morceau n’a pas encore d’étalonnage à copier.'), 'error'); clipboard = clone(c.grade); C.redraw(true); return toast(T('📋 Étalonnage copié : choisis un autre plan, puis « Coller ici ».'), 'success'); }
        if (ro()) return;
        if (k === 'paste') { if (!clipboard) return toast(T('Rien à coller : « 📋 Copier l’étalonnage » d’abord.'), 'error'); setGrade(c, clone(clipboard)); await C.touch(0); return C.undoable(T('📋 Étalonnage collé')); }
        if (k === 'pasteall') { if (!clipboard) return; const list = [...P.v1, ...P.v2].filter(x => P.sources[x.s]?.kind !== 'audio'); list.forEach(x => setGrade(x, clone(clipboard))); await C.touch(0); return C.undoable(T('📋 Étalonnage collé sur {n} plans', {n: list.length})); }
        if (k === 'add') { const pr = D.querySelector('[data-etp-newk]')?.value || 'custom'; if (!addNode(c, pr)) return; await C.touch(0); return C.undoable(T('🧱 Étape ajoutée')); }
        if (k.startsWith('edit:')) { editOf.set(c.id, k.slice(5)); if (matteView) matteView = null; return C.touch(0); }
        if (/^(up|down|del):/.test(k)) {
            const [op, id] = k.split(':'), g = clone(c.grade), L = g?.nodes || [], i = L.findIndex(n => n.id === id); if (i < 0) return;
            if (op === 'del') { const name = L[i].name; L.splice(i, 1); if (matteView?.node === id) matteView = null; setGrade(c, g); await C.touch(0); return C.undoable(T('Étape « {n} » enlevée', {n: name || i + 1})); }
            const j = op === 'up' ? i - 1 : i + 1; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; setGrade(c, g); await C.touch(0); return C.undoable(T('Ordre des étapes changé'));
        }
        if (k === 'qpick') return pickColor(c);
        if (k === 'hcreset') { const n = c.grade?.nodes?.find(x => x.id === editOf.get(c.id)); if (!n) return; delete n[hcMode]; setGrade(c, c.grade); await C.touch(0); return C.undoable(T('Courbe remise à plat')); }
        if (k === 'fadeauto') return fadeAuto(c);
        if (k === 'fadeoff') { const g = clone(c.grade) || {}; delete g.fade; setGrade(c, g); await C.touch(0); return C.undoable(T('Correction des couleurs passées enlevée')); }
        if (k.startsWith('ver:')) {
            const want = k.slice(4), cur = c.gradeVer || 'A'; if (want === cur) return;
            const alt = 'gradeAlt' in c ? c.gradeAlt : {}; const now = c.grade || {}; setGrade(c, alt); c.gradeAlt = clone(now); c.gradeVer = want; await C.touch(0);
            return C.undoable(T('Version {v} de l’étalonnage', {v: want}));
        }
        if (k === 'abcopy') { c.gradeAlt = clone(c.grade || {}); if (!c.gradeVer) c.gradeVer = 'A'; await C.touch(0); return C.undoable(T('Version {a} copiée dans la version {b}', {a: c.gradeVer, b: c.gradeVer === 'A' ? 'B' : 'A'})); }
        if (k === 'still') return keepStill();
        if (k === 'gallery') return gallery();
        if (k === 'lut') return lutDialog(c);
        if (k === 'reset') { delete c.grade; matteView = null; await C.touch(0); return C.undoable(T('Étalonnage remis comme au départ')); }
    }
    /** 4 🎯 la pipette : la couleur cliquée devient la couleur choisie de l'étape */
    function pickColor(c) {
        toast(T('🎯 Clique sur l’image la couleur à corriger (Échap : annuler).'));
        const cv = C.cv, stop = () => { root.removeEventListener('pointerdown', pick, true); root.removeEventListener('keydown', esc2, true); };
        const esc2 = e => { if (e.key === 'Escape') { e.preventDefault(); stop(); } };
        const pick = async e => {
            if (e.target !== cv) { stop(); return; } e.preventDefault(); e.stopPropagation(); stop();
            const r = cv.getBoundingClientRect(), x = Math.round((e.clientX - r.left) / r.width * cv.width), y = Math.round((e.clientY - r.top) / r.height * cv.height);
            const src = liveCv(), d = src.getContext('2d').getImageData(clamp(x - 2, 0, src.width - 5), clamp(y - 2, 0, src.height - 5), 5, 5).data; let R = 0, G = 0, B = 0; for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; } const n = d.length / 4;
            setQual(c, E().qualFromPick(R / n, G / n, B / n)); await C.touch(0); C.undoable(T('🎯 Couleur choisie'));
        };
        root.addEventListener('pointerdown', pick, true); root.addEventListener('keydown', esc2, true);
    }
    function setQual(c, q) {
        if (!c.grade?.nodes?.length) addNode(c, 'custom'); const g = c.grade, n = g.nodes.find(x => x.id === editOf.get(c.id)) || g.nodes[0];
        n.q = {...(n.q || {}), ...q, on: true}; setGrade(c, g);
    }
    /** 8 🎞️ la correction automatique, calculée sur l'image du moment (avant étalonnage) */
    async function fadeAuto(c) {
        const P = C.P, kind = D.querySelector('[data-etp-fkind]:checked')?.value || c.grade?.fade?.kind || 'film';
        const old = c.grade ? clone(c.grade) : null, g0 = clone(c.grade) || {}; delete g0.fade; setGrade(c, g0);
        const pm = ext.montagePro; const was = pm?.raw; if (pm) pm.raw = true; // l'image sans réglages de couleur
        try { await C.eng?.redraw(); } finally { if (pm) pm.raw = was; }
        const cv = C.cv, sw = Math.min(320, cv.width), sh = Math.max(1, Math.round(sw * cv.height / cv.width)), t = document.createElement('canvas'); t.width = sw; t.height = sh; const tg = t.getContext('2d', {willReadFrequently: true}); tg.drawImage(cv, 0, 0, sw, sh);
        const f = E().fadeAnalyze(tg.getImageData(0, 0, sw, sh).data, {kind}); if (!f) { if (old) c.grade = old; C.eng?.redraw(); return toast(T('Image vide : place-toi sur une image du film.'), 'error'); }
        const g = clone(c.grade) || {}; g.fade = f; setGrade(c, g); await C.touch(0); C.undoable(T('🎞️ Couleurs ravivées (réglage automatique)'));
    }

    /* ═════════ 2 🚦 les aides ═════════ */
    function aidsDialog() {
        const pf = prefs(), was = {...pf};
        const legend = E().FALSE_COLORS.filter(x => x[1]).map(([, c, l]) => `<span><i style="background:rgb(${c.join(',')})"></i>${esc(T(l))}</span>`).join('');
        const w = dialog(T('🚦 Aides à l’exposition'), `${radios('aid', [['', 'Aucune', 'l’image telle quelle', ''], ['false', 'Fausses couleurs', 'chaque niveau de lumière en une couleur', 'cache les vraies couleurs'], ['zebra', 'Zébrures sur les zones brûlées', 'on garde l’image', 'seulement le trop clair'], ['illegal', 'Couleurs trop fortes pour une télé', 'repère ce qui bave à la télévision', '']], pf.aid, 'data-etp-pref')}
            <div class="etp-legend">${legend}</div>
            ${adv(`${rangeF('zebra', 'Zébrures à partir de', 70, 100, 1, pf.zebra, ' %')}${tog('skin', 'Ligne des tons chair renforcée sur le vectorscope', pf.skin)}`)}
            <p class="etp-note">${esc(T('Seulement sur l’aperçu : jamais dans la vidéo exportée.'))}</p>
            <div class="etp-row">${btn('vscope', '🎯 Ouvrir le vectorscope')}<button type="button" class="button small" data-etp-x2>${esc(T('Fermer'))}</button></div>`);
        const apply = patch => { savePrefs(patch); C.eng?.redraw(); };
        w.d.addEventListener('change', e => { const f = e.target; if (f.matches('[data-etp-pref]')) apply({aid: f.value}); else if (f.dataset.etpK === 'skin') apply({skin: f.checked}); else if (f.dataset.etpK === 'zebra') apply({zebra: Number(f.value)}); });
        w.d.addEventListener('input', e => { const f = e.target; if (f.dataset.etpK === 'zebra') { f.nextElementSibling.textContent = `${f.value} %`; apply({zebra: Number(f.value)}); } });
        w.$('[data-etp-do="vscope"]').addEventListener('click', () => { if (!D.querySelector('.h-mt-scope')) ext.montageScope?.(D, C.cv); });
        w.$('[data-etp-x2]').addEventListener('click', () => { w.close(); const now = prefs(); if (now.aid !== was.aid || now.zebra !== was.zebra || now.skin !== was.skin) A().undoToast?.(T('Aides à l’exposition changées'), {undo: () => { savePrefs(was); C?.eng?.redraw(); }}); });
    }

    /* ═════════ 10 📋 images de référence ═════════ */
    async function keepStill() {
        const P = C.P, cv = liveCv(); P.gradeStills = P.gradeStills || [];
        if (P.gradeStills.length >= E().STILLS_MAX) return toast(T('{n} images de référence au plus : enlèves-en une dans « Comparer aux références ».', {n: E().STILLS_MAX}), 'error');
        const w = Math.min(480, cv.width), h = Math.max(1, Math.round(w * cv.height / cv.width)), t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').drawImage(cv, 0, 0, w, h);
        const tt = C.eng?.t || 0, m = Math.floor(tt / 60), s = Math.floor(tt % 60);
        P.gradeStills.push({id: 's' + Date.now().toString(36), name: T('Image à {t}', {t: `${m}:${String(s).padStart(2, '0')}`}), t: Math.round(tt * 1000) / 1000, url: t.toDataURL('image/jpeg', 0.82)});
        await C.touch(0, true); const id = P.gradeStills.at(-1).id;
        A().undoToast ? A().undoToast(T('📸 Image gardée en référence'), {undo: async () => { P.gradeStills = (P.gradeStills || []).filter(x => x.id !== id); if (!P.gradeStills.length) delete P.gradeStills; await C.touch(0, true); }}) : toast(T('📸 Image gardée en référence'));
    }
    function gallery() {
        const P = C.P; if (!(P.gradeStills || []).length) return toast(T('Pas encore d’image de référence : « 📸 Garder cette image en référence ».'), 'error');
        let cur = P.gradeStills[0].id, mode = 'side', split = prefs().split;
        const list = () => `<div class="etp-stills">${(P.gradeStills || []).map(s => `<figure class="${s.id === cur ? 'is-on' : ''}"><img src="${esc(s.url)}" alt="${esc(s.name)}" data-etp-still="${esc(s.id)}"><input type="text" value="${esc(s.name)}" data-etp-sname="${esc(s.id)}" aria-label="${esc(T('Nom de l’image'))}"><div class="etp-row"><button type="button" class="button small secondary" data-etp-sgo="${esc(s.id)}">${esc(T('Aller à ce moment'))}</button><button type="button" class="icon-button small" data-etp-sdel="${esc(s.id)}" aria-label="${esc(T('Enlever'))}" title="${esc(T('Enlever'))}">🗑</button></div></figure>`).join('')}</div>`;
        const w = dialog(T('🖼️ Comparer aux images de référence'), `${radios('cmp', [['side', 'Côte à côte', 'les deux images entières', 'plus petites'], ['wipe', 'Rideau (glisse le trait)', 'la même place, comparée au pixel près', '']], mode, 'data-etp-cmp')}
            <div class="etp-cmp"><canvas width="960" height="270" data-etp-cmpc></canvas></div>
            <p class="etp-note">${esc(T('À gauche : la référence ; à droite : le plan choisi, à la tête de lecture.'))}</p>
            <div data-etp-slist>${list()}</div>
            <div class="etp-row"><button type="button" class="button small" data-etp-x2>${esc(T('Fermer'))}</button></div>`, {onClose: () => savePrefs({split})});
        const cc = w.$('[data-etp-cmpc]'), g = cc.getContext('2d'), imgs = new Map();
        const imgOf = s => { let im = imgs.get(s.id); if (!im) { im = new Image(); im.src = s.url; im.addEventListener('load', draw); imgs.set(s.id, im); } return im; };
        function draw() {
            const s = (P.gradeStills || []).find(x => x.id === cur); if (!s) return; const im = imgOf(s), live = liveCv(), ar = live.width / Math.max(1, live.height);
            if (mode === 'side') { const cw = 960, ch = Math.round(cw / 2 / ar); cc.width = cw; cc.height = ch; g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch); if (im.complete && im.naturalWidth) g.drawImage(im, 0, 0, cw / 2 - 2, ch); g.drawImage(live, cw / 2 + 2, 0, cw / 2 - 2, ch); }
            else { const cw = 960, ch = Math.round(cw / ar), x = Math.round(split * cw); cc.width = cw; cc.height = ch; g.drawImage(live, 0, 0, cw, ch); if (im.complete && im.naturalWidth) g.drawImage(im, 0, 0, im.naturalWidth * split, im.naturalHeight, 0, 0, x, ch); g.fillStyle = '#fff'; g.fillRect(x - 1, 0, 2, ch); }
        }
        const redrawList = () => { w.$('[data-etp-slist]').innerHTML = list(); draw(); };
        w.d.addEventListener('change', e => { if (e.target.matches('[data-etp-cmp]')) { mode = e.target.value; draw(); } const n = e.target.closest('[data-etp-sname]'); if (n) { const s = P.gradeStills.find(x => x.id === n.dataset.etpSname); if (s) { s.name = n.value.slice(0, 80); C.touch(0, false); } } });
        w.d.addEventListener('click', async e => {
            const im = e.target.closest('[data-etp-still]'); if (im) { cur = im.dataset.etpStill; redrawList(); return; }
            const go = e.target.closest('[data-etp-sgo]'); if (go) { const s = P.gradeStills.find(x => x.id === go.dataset.etpSgo); if (s) { await C.eng?.seek(s.t); draw(); } return; }
            const del = e.target.closest('[data-etp-sdel]'); if (del && !ro()) { const before = P.gradeStills.slice(), s = before.find(x => x.id === del.dataset.etpSdel); P.gradeStills = before.filter(x => x !== s); if (cur === s.id) cur = P.gradeStills[0]?.id; await C.touch(0, true); if (!P.gradeStills.length) w.close(); else redrawList();
                A().undoToast?.(T('Image de référence enlevée'), {undo: async () => { P.gradeStills = before; await C.touch(0, true); }}); }
        });
        cc.addEventListener('pointerdown', e => { if (mode !== 'wipe') return; e.preventDefault(); cc.setPointerCapture(e.pointerId); const r = cc.getBoundingClientRect(); const mv = ev => { split = clamp((ev.clientX - r.left) / r.width, 0.05, 0.95); draw(); }; mv(e); const up = () => { cc.removeEventListener('pointermove', mv); cc.removeEventListener('pointerup', up); }; cc.addEventListener('pointermove', mv); cc.addEventListener('pointerup', up); });
        w.$('[data-etp-x2]').addEventListener('click', w.close); draw();
        api.galleryDraw = draw;
    }

    /* ═════════ 11 💾 la LUT .cube ═════════ */
    function lutRecipe(c) {
        const P = C.P, pc = c.pc && PE() ? PE().colorLuts(c.pc) : null;
        const mid = pc ? (r, g, b, o) => { o[0] = E().tableAt(f32(pc.r), r); o[1] = E().tableAt(f32(pc.g), g); o[2] = E().tableAt(f32(pc.b), b); return o; } : null;
        return E().colorFn(c.grade, {luts: id => lutOf(P, id), middle: mid});
    }
    const f32mem = new WeakMap(); const f32 = u8 => { let f = f32mem.get(u8); if (!f) { f = Float32Array.from(u8, v => v / 255); f32mem.set(u8, f); } return f; };
    function lutDialog(c) {
        const P = C.P, rc = lutRecipe(c), masked = rc.skipped.length, warn = [masked ? T('{n} étape(s) avec un masque de forme : pas dans la LUT (une LUT ne connaît que les couleurs, pas les endroits).', {n: masked}) : '', rc.spatial ? T('Le grain, le halo et le flou des hautes lumières ne passent pas dans une LUT.') : '', c.lut?.id || c.match || c.look && Object.keys(c.look).length ? T('Les réglages simples (Couleurs de cette vidéo), la LUT et l’harmonisation du morceau ne sont pas repris : seulement les courbes, le blanc et l’exposition (Montage pro), et l’étalonnage pro.') : ''].filter(Boolean);
        const title = (P.sources[c.s]?.title || T('Étalonnage')).replace(/\.[a-z0-9]{2,4}$/i, '').slice(0, 50);
        const w = dialog(T('💾 Exporter l’étalonnage en LUT .cube'), `<p class="etp-note">${esc(T('Un fichier .cube 33 × 33 × 33, format ouvert : il se lit dans les autres logiciels de montage et de photo, et dans la retouche photo de l’app (🧪 LUT .cube).'))}</p>
            ${warn.map(x => `<p class="etp-warn">⚠️ ${esc(x)}</p>`).join('')}
            <label class="etp-f"><span>${esc(T('Nom de la LUT'))}</span><input type="text" value="${esc(title)}" data-etp-lutname maxlength="60"></label>
            <div class="etp-row"><button type="button" class="button small" data-etp-lutgo>⤓ ${esc(T('Enregistrer le fichier .cube'))}</button><button type="button" class="button small secondary" data-etp-x2>${esc(T('Fermer'))}</button></div>`);
        w.$('[data-etp-lutgo]').addEventListener('click', () => {
            const name = w.$('[data-etp-lutname]').value.trim() || 'etalonnage', txt = E().cubeText(E().bakeTable(rc.fn, 33), 33, name);
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], {type: 'text/plain'})); a.download = `${name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'etalonnage'}.cube`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
            api.lastCube = txt; toast(T('💾 LUT enregistrée.'), 'success'); w.close();
        });
        w.$('[data-etp-x2]').addEventListener('click', w.close);
    }
    api.lutText = (c, name = 'test') => E().cubeText(E().bakeTable(lutRecipe(c).fn, 33), 33, name);

    /* ═════════ branchement ═════════ */
    api.attach = (dl, ctx) => {
        C = ctx; D = dl; ensureCss(); matteView = null;
        dl.__etalonnage = {prefs, savePrefs, get matteView() { return matteView; }}; // pour les essais
        dl.addEventListener('close', () => { C = null; matteView = null; if (OUT && !OUT.closed) { try { OUT.close(); } catch (_) {} } OUT = null; }, {once: true});
        const curC = () => C?.selected();
        dl.addEventListener('toggle', e => { const s = e.target, k = s?.dataset?.etpSec, d = s?.dataset?.etpDet; if (k) { if (s.open) openSecs.add(k); else openSecs.delete(k); } else if (d) detOpen.set(d, !!s.open); }, true);
        const onField = (e, commit) => {
            const f = e.target.closest?.('[data-etp-k],[data-etp-hcm],[data-etp-fkind],[data-etp-cube]'); if (!f || !dl.contains(f) || f.closest('.etp-dlg')) return;
            if (f.hasAttribute('data-etp-hcm')) { if (commit) { hcMode = f.value; C.redraw(true); } return; }
            if (f.hasAttribute('data-etp-fkind')) { if (commit && curC()?.grade?.fade) { const c = curC(), g = clone(c.grade); g.fade.kind = f.value; setGrade(c, g); C.touch(0, false); } return; }
            if (f.hasAttribute('data-etp-cube')) { if (commit) importCube(f); return; }
            const k = f.dataset.etpK; if (!k) return;
            if (!commit && f.type !== 'range' && k !== 'q.color') return; if (kiosk()) return;
            const c = curC(); if (!c) return; const v = f.type === 'checkbox' ? f.checked : f.value, n = Number(v);
            if (f.type === 'range') { const o = f.parentElement.querySelector('output'); if (o) o.textContent = fmtN(n) + (o.textContent.match(/[^\d,.−-]+$/)?.[0] || ''); }
            e.stopPropagation();
            const g = clone(c.grade) || {}; let pane = false;
            const node = () => (g.nodes || []).find(x => x.id === editOf.get(c.id));
            if (k === 'q.view') { const nd = node(); matteView = v && nd ? {clip: c.id, node: nd.id} : null; C.eng?.redraw(); return; }
            if (k.startsWith('non.')) { const nd = (g.nodes || []).find(x => x.id === k.slice(4)); if (nd) nd.on = !!v; pane = true; }
            else if (k.startsWith('nname.')) { const nd = (g.nodes || []).find(x => x.id === k.slice(6)); if (nd) nd.name = String(v).slice(0, 60); }
            else if (k.startsWith('n.')) { const nd = node(); if (!nd) return; const p = k.slice(2); nd[p] = p === 'mask' ? v : n; if (p === 'mask') pane = true; }
            else if (k === 'q.on') { const nd = node(); if (!nd) return; if (v) nd.q = {...(nd.q || {h: 210, s: 0.5, l: 0.55}), on: true}; else { delete nd.q; if (matteView?.node === nd.id) matteView = null; } pane = true; }
            else if (k === 'q.color') { if (!/^#[0-9a-f]{6}$/i.test(v)) return; const nd = node(); if (!nd) return; const x = parseInt(v.slice(1), 16), q = E().qualFromPick(x >> 16, x >> 8 & 255, x & 255); nd.q = {...(nd.q || {}), h: q.h, s: q.s, l: q.l, on: true}; if (!commit) { setGrade(c, g); C.eng?.redraw(); return; } }
            else if (k.startsWith('q.')) { const nd = node(); if (!nd?.q) return; nd.q[k.slice(2)] = f.type === 'checkbox' ? !!v : n; }
            else if (k === 'inp.mode') { g.inp = v ? {...(g.inp || {}), mode: v} : undefined; if (!v) delete g.inp; pane = true; }
            else if (k.startsWith('inp.')) { g.inp = {...(g.inp || {}), [k.slice(4)]: k === 'inp.lut' ? v : n}; }
            else if (k === 'fade.amt') { if (!g.fade) return; g.fade.amt = n; }
            else if (k.startsWith('fade.bal.')) { if (!g.fade) return; g.fade.bal = [...(g.fade.bal || [0, 0, 0])]; g.fade.bal[Number(k.slice(9))] = n; }
            else if (k.startsWith('film.')) { g.film = {...(g.film || {}), [k.slice(5)]: k === 'film.look' ? v : n}; if (k === 'film.look') pane = true; }
            else return;
            setGrade(c, g);
            if (commit) C.touch(0, pane); else C.eng?.redraw();
        };
        dl.addEventListener('input', e => onField(e, false), true); dl.addEventListener('change', e => onField(e, true), true);
        dl.addEventListener('click', e => {
            const b = e.target.closest?.('[data-etp-do]'); if (!b || !dl.contains(b) || b.closest('.etp-dlg')) return; e.preventDefault(); e.stopPropagation();
            const c = curC(); if (!c) return; doBtn(c, b.dataset.etpDo, b);
        }, true);
        // 〰️ courbes de teinte : double-clic pour ajouter / enlever un point, tirer un point
        const hcAt = (svg, ev) => { const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 372 - 6, y = (ev.clientY - r.top) / r.height * 112 - 6; return [clamp(x, 0, 360), clamp(y, 0, 100)]; };
        const yVal = (kind, y) => { const K = E().HUE_CURVES[kind]; return K.lo + (100 - y) / 100 * (K.hi - K.lo); };
        const ptsOf = (n, kind) => (E().hcClean(kind, n[kind]) || []).map(p => [...p]);
        const store = (c, n, kind, pts) => { n[kind] = pts; const g = c.grade; setGrade(c, g); };
        dl.addEventListener('dblclick', e => {
            const svg = e.target.closest?.('[data-etp-hc]'); if (!svg || kiosk()) return; const c = curC(), n = c?.grade?.nodes?.find(x => x.id === editOf.get(c.id)); if (!n) return; e.preventDefault();
            const kind = svg.dataset.etpHc, K = E().HUE_CURVES[kind], pts = ptsOf(n, kind), pt = e.target.closest('circle');
            if (pt) pts.splice(Number(pt.dataset.etpPt), 1); else { const [x, y] = hcAt(svg, e); pts.push([K.wrap ? x : x / 360, Math.abs(yVal(kind, y) - K.one) < (K.hi - K.lo) * 0.04 ? K.one + (K.hi - K.lo) * 0.15 : yVal(kind, y)]); }
            store(c, n, kind, pts.length ? pts : null); C.touch(0); C.undoable(T('Courbe de teinte changée'));
        }, true);
        dl.addEventListener('pointerdown', e => {
            const pt = e.target.closest?.('[data-etp-hc] circle'); if (!pt || kiosk()) return; const svg = pt.ownerSVGElement, c = curC(), n = c?.grade?.nodes?.find(x => x.id === editOf.get(c.id)); if (!n) return; e.preventDefault();
            const kind = svg.dataset.etpHc, K = E().HUE_CURVES[kind], i = Number(pt.dataset.etpPt), pts = ptsOf(n, kind);
            const mv = ev => { const [x, y] = hcAt(svg, ev); pts[i] = [K.wrap ? x : x / 360, clamp(yVal(kind, y), K.lo, K.hi)]; store(c, n, kind, pts.map(p => [...p])); pt.setAttribute('cx', x.toFixed(1)); pt.setAttribute('cy', y.toFixed(1)); C.eng?.redraw(); };
            const up = () => { root.removeEventListener('pointermove', mv); root.removeEventListener('pointerup', up); C.touch(0); };
            root.addEventListener('pointermove', mv); root.addEventListener('pointerup', up);
        }, true);
    };
    /** 7 📷 une LUT d'entrée importée : rangée avec les LUT du projet (les mêmes que « 🎨 LUT », heritage-montage-v3a.js) */
    async function importCube(inp) {
        const f = inp.files?.[0]; inp.value = ''; const c = C?.selected(); if (!f || !c || ro()) return; const P = C.P; P.luts = Array.isArray(P.luts) ? P.luts : [];
        if (!V3()) return toast(T('La lecture des LUT n’est pas disponible.'), 'error');
        if (f.size > V3().LUT_MAX_BYTES) return toast(T('Fichier LUT trop gros (6 Mo au plus).'), 'error');
        if (P.luts.length >= V3().LUT_MAX_PER_PROJECT) return toast(T('Six LUT au plus par projet.'), 'error');
        try {
            const L = V3().parseCube(await f.text()), b = V3().lutBake(L), id = 'lut' + Date.now().toString(36);
            P.luts.push({id, name: String(L.title || f.name.replace(/\.cube$/i, '') || 'LUT').slice(0, 80), n: b.n, b64: V3().b64enc(b.data)});
            const g = clone(c.grade) || {}; g.inp = {mode: 'cube', lut: id}; setGrade(c, g); await C.touch(0, true); C.undoable(T('📷 LUT d’entrée « {name} » posée', {name: P.luts.at(-1).name}));
        } catch (err) { toast(err.key ? T(err.key, err.vars || undefined) : err.message, 'error'); }
    }
    ext.montageGrade = api;
})(window);
