/* LCNDA — 🖌 Carte à dessiner : 🏔️ LA CARTE EN 3D sur le relief, ou 🌍 sur un GLOBE qui tourne (fonction 34 de docs/design/cartes-separees-qgis.html).
 *  La carte est dessinée par son moteur (carteLibre.exportAs, sans le cadre ni la légende) et posée comme une image :
 *   · relief : un filet de points dans le plan même de la carte (carteLibre.project), donc juste dans toutes les projections ; altitudes :
 *     le relief installé ou la grille choisie (carteLibreQgis2Ui.getR), rien en ligne ; sans relief, la carte reste à plat et on le dit ;
 *   · globe : la carte du monde entier, avec un morceau plus net là où la carte est cadrée.
 *  three.js (assets/vendor, MIT) est déjà livré. Sans WebGL : message clair, rien d'autre ne casse. « Réduire les animations » : rien ne
 *  tourne tout seul. Clavier : flèches, + −, 0. L'image enregistrée cache les personnes vivantes et confidentielles (carteLibreExport.prepare).
 *  Chargé à la demande par heritage-carte-calculs.js. Essai : tests/test-carte-calculs-3d.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, C = () => ext.carteLibre, O = () => ext.carteLibreOutils, Q2U = () => ext.carteLibreQgis2Ui, Q3 = () => ext.carteLibreQgis3;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = (v, d = 0) => (v !== '' && v != null && Number.isFinite(+v) ? +v : d), clamp = (v, a, b) => Math.max(a, Math.min(b, num(v, a))), clone = o => JSON.parse(JSON.stringify(o));
    const RAD = Math.PI / 180, NX = 180;

    /* ═════════════ les calculs (purs) ═════════════ */
    /** le filet du relief dans le plan de la carte : positions (x, hauteur, z, en kilomètres) et textures ; R peut être null (à plat) */
    function drapeMesh(pr, W, H, R, {exag = 2, nx = NX} = {}) {
        const ny = Math.max(8, Math.round(nx * H / W)), n = (nx + 1) * (ny + 1), alt = new Float32Array(n), uv = new Float32Array(n * 2), pos = new Float32Array(n * 3), km = pr.mpp / 1000; let lo = Infinity, hi = -Infinity, have = 0;
        for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const x = W * i / nx, y = H * j / ny; let z = NaN; if (R) { const [lon, lat] = pr.inv(x, y) || []; if (Number.isFinite(lon)) { const [r, c] = Q3().rcOf(R, lon, lat), at = (v, m) => (v < 0 && v > -.51 ? 0 : v > m && v < m + .51 ? m : v); z = Q3().zAtRC(R, at(r, R.rows - 1), at(c, R.cols - 1)); /* une demi-case de marge : le bord n’est pas un trou */ } } alt[k] = z; if (Number.isFinite(z)) { have++; if (z < lo) lo = z; if (z > hi) hi = z; } uv[2 * k] = i / nx; uv[2 * k + 1] = 1 - j / ny; pos[3 * k] = (x - W / 2) * km; pos[3 * k + 2] = (y - H / 2) * km; }
        if (!have) { lo = 0; hi = 0; } for (let k = 0; k < n; k++) pos[3 * k + 1] = ((Number.isFinite(alt[k]) ? alt[k] : lo) - lo) / 1000 * exag;
        const idx = new Uint32Array(nx * ny * 6); let q = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
        return {pos, uv, idx, lo, hi, covered: have / n, wide: W * km, deep: H * km};
    }
    /** un point de la Terre sur la boule de rayon r (Greenwich devant, le nord en haut) */
    const ball = (lon, lat, r = 1) => { const a = lon * RAD, b = lat * RAD; return [r * Math.cos(b) * Math.sin(a), r * Math.sin(b), r * Math.cos(b) * Math.cos(a)]; };
    /** un morceau de boule couvrant bb = [o, s, e, n] ; uvAt(lon, lat) → [u, v] */
    function ballMesh(bb, r, nx, ny, uvAt) {
        const n = (nx + 1) * (ny + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(nx * ny * 6); let k = 0, q = 0;
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const lon = bb[0] + (bb[2] - bb[0]) * i / nx, lat = bb[3] - (bb[3] - bb[1]) * j / ny; pos.set(ball(lon, lat, r), 3 * k); uv.set(uvAt(lon, lat), 2 * k); }
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
        return {pos, uv, idx};
    }
    const bare = spec => { const s = clone(spec); s.deco = {...(s.deco || {}), visible: false}; s.title = ''; return s; };
    /** la même carte, le monde entier : sans les textes posés à un endroit de l'image */
    function worldSpec(spec) { const s = bare(spec); s.view = {...s.view, bbox: [-180, -90, 180, 90], projection: 'equirect', width: 2048, height: 1024}; s.layers = (s.layers || []).filter(L => !['text', 'annotation'].includes(L.type));
        if (C()?.sources?.['pays-monde'] && !s.layers.some(L => L.source === 'pays-monde' && L.visible !== false)) s.layers.unshift({id: 'cc3-monde', type: 'source', name: '', source: 'pays-monde', params: {}, visible: true, locked: true, opacity: 1, blend: 'normal', style: {role: 'land', strokeWidth: .6, labels: false, legend: false}, meta: {}}); // sans pays, le globe serait vide autour
        return s; }
    /** un anneau qui saute la ligne de changement de date (Russie, Fidji, Antarctique) → des anneaux entiers de chaque côté */
    function splitRing(r) {
        const u = [[r[0][0], r[0][1]]]; let jump = false; for (let i = 1; i < r.length; i++) { let x = r[i][0]; const px = u[i - 1][0]; while (x - px > 180) x -= 360; while (px - x > 180) x += 360; if (x !== r[i][0]) jump = true; u.push([x, r[i][1]]); }
        const flat = u.every(p => Math.abs(p[0]) <= 180); if (!jump && flat) return [r]; const turn = u[u.length - 1][0] - u[0][0]; if (Math.abs(turn) > 180) { const pole = u.reduce((s, p) => s + p[1], 0) < 0 ? -90 : 90; u.push([u[u.length - 1][0], pole], [u[0][0], pole], u[0].slice()); } // le tour du pôle
        const cut = (P, X, keep) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], A1 = keep(a[0]), B1 = keep(b[0]); if (A1) o.push(a); if (A1 !== B1) o.push([X, a[1] + (b[1] - a[1]) * (X - a[0]) / (b[0] - a[0])]); } if (o.length) o.push(o[0].slice()); return o; }, out = [];
        for (const d of [-720, -360, 0, 360, 720]) { let P = u.map(p => [p[0] + d, p[1]]); P = cut(P, -180, x => x >= -180); if (P.length > 3) P = cut(P, 180, x => x <= 180); if (P.length > 3) out.push(P); } return out;
    }
    const splitDate = fc => ({type: 'FeatureCollection', features: (fc?.features || []).map(f => { const g = f.geometry; if (!/Polygon$/.test(g?.type || '')) return f; const P = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; return {...f, geometry: {type: 'MultiPolygon', coordinates: P.filter(p => p[0]?.length > 3).flatMap(p => { const a = splitRing(p[0]), side = r => r.reduce((q, c) => q + c[0], 0) > 0, holes = p.slice(1).flatMap(splitRing); return a.length === 1 ? [[a[0], ...holes]] : a.map(ring => [ring, ...holes.filter(h => side(h) === side(ring))]); })}}; })});
    /** le monde du globe : pays coupés à ±180°, sinon des traits font le tour de la Terre */
    let WORLD = null;
    async function globeSpec(spec) { const s = worldSpec(spec); if (s.layers.some(L => L.source === 'pays-monde')) { try { WORLD = WORLD || splitDate(await C().sources['pays-monde'].load({params: {}, bbox: null})); s.layers = s.layers.map(L => (L.source === 'pays-monde' ? {...L, source: null, data: WORLD} : L)); } catch (e) { console.warn("🌍", e); /* le fond reste celui d’origine */ } } return s; }
    const viewOf = spec => { const v = spec.view, pr = C().project(v.bbox, v.width, v.height, v.projection), b = pr.view; return {pr, W: v.width, H: v.height, box: [Math.max(-180, Math.min(b[0], b[2])), Math.max(-89, Math.min(b[1], b[3])), Math.min(180, Math.max(b[0], b[2])), Math.min(89, Math.max(b[1], b[3]))]}; };

    /* ═════════════ la fenêtre ═════════════ */
    let THREE = null; const three = async () => (THREE ??= await import('../vendor/three.module.js'));
    const calm = () => { try { return document.documentElement.classList.contains('a11y-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
    const optH = (v, l, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`;
    async function texture(G, spec, dpr) { const blob = await C().exportAs('png', spec, {download: false, dpr}), bm = await createImageBitmap(blob, {imageOrientation: 'flipY'}), t = new G.Texture(bm); t.flipY = false; t.colorSpace = G.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.needsUpdate = true; return t; }
    async function open3d(tool) {
        const spec0 = tool.spec(), V = viewOf(spec0), wide = V.box[2] - V.box[0] > 40;
        const D = O().dlg(T('🏔️ Ta carte en 3D'), `<div class="cc3"><div class="cc3-side">
              <fieldset class="q3-opts"><legend>${esc(T('Poser la carte sur'))}</legend><label class="q3-opt"><input type="radio" name="on" value="relief"${wide ? '' : ' checked'}><b>${esc(T('Le relief'))}</b><span class="q3-pc"><b>✓</b> ${esc(T('vallées et montagnes sous tes couches'))} · <i>✗</i> ${esc(T('demande le relief téléchargé'))}</span></label>
              <label class="q3-opt"><input type="radio" name="on" value="globe"${wide ? ' checked' : ''}><b>${esc(T('Un globe qui tourne'))}</b><span class="q3-pc"><b>✓</b> ${esc(T('parfait pour une émigration'))} · <i>✗</i> ${esc(T('les petits détails se voient moins'))}</span></label></fieldset>
              <div data-cc3-rel>${Q2U().reliefHtml(tool)}<label>${esc(T('Hauteur des montagnes'))} <input type="range" name="exag" min="1" max="10" step="0.5" value="2.5"> <b data-cc3-ex>× 2,5</b></label></div>
              <label class="cl-chk" data-cc3-spin hidden><input type="checkbox" name="spin"${calm() ? '' : ' checked'}> ${esc(T('Tourner tout seul'))}</label>
              <details class="q3-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><div><label>${esc(T('Finesse de l’image'))} <select name="fine">${optH('1', T('Rapide'), '2')}${optH('2', T('Normale'), '2')}${optH('3', T('Fine (ordinateur récent)'), '2')}</select></label><label class="cl-chk"><input type="checkbox" name="light" checked> ${esc(T('Ombres du soleil sur les pentes'))}</label></div></details>
              <p class="cl-mini">${esc(T('Glisse pour tourner, molette ou deux doigts pour zoomer. Au clavier : flèches, + et −, 0 pour revenir.'))}</p>
              <p class="cl-mini" data-cc3-info aria-live="polite"></p><button type="button" class="cl-tb" data-cc3-png>🖼 ${esc(T('Enregistrer l’image'))}</button><button type="button" class="cl-tb" data-cc3-page>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div>
            <div class="cc3-view" tabindex="0" role="img" aria-label="${esc(T('La carte en 3D'))}" data-cc3-view></div></div>`, {wide: true, cls: 'cc-3d'});
        const $ = s => D.el.querySelector(s), view = $('[data-cc3-view]'), info = t => { if ($('[data-cc3-info]')) $('[data-cc3-info]').textContent = t; }, mode = () => $('[name="on"]:checked').value;
        const home = {relief: {theta: 0, phi: .85, dist: 1.25}, globe: {theta: 0, phi: 1.1, dist: 3}}; const mid = [(V.box[0] + V.box[2]) / 2, (V.box[1] + V.box[3]) / 2]; home.globe.theta = mid[0] * RAD; home.globe.phi = clamp(Math.PI / 2 - mid[1] * RAD, .2, 2.9);
        let G = null, R3 = null, scene = null, camera = null, raf = 0, cam = {...home[mode()]}, size = 1, parts = [], gen = 0, dead = false, ro = null, busy = null, grid = null, note = '';
        const drop = list => list.forEach(m => { m.geometry.dispose(); m.material.map?.image?.close?.(); m.material.map?.dispose(); m.material.dispose(); m.parent?.remove(m); });
        const stop = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); ro?.disconnect(); drop(parts); if (R3) { R3.dispose(); R3.forceContextLoss?.(); R3.domElement.remove(); } };
        const aim = () => { const g = mode() === 'globe', d = cam.dist * size; camera.position.set(d * Math.sin(cam.phi) * Math.sin(cam.theta), d * Math.cos(cam.phi), d * Math.sin(cam.phi) * Math.cos(cam.theta)); camera.lookAt(0, 0, 0); camera.near = d / 200; camera.far = d * 20; camera.updateProjectionMatrix(); return g; };
        const paint = () => { if (dead || !R3) return; aim(); R3.render(scene, camera); };
        const once = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tick(); }); };
        const spinning = () => mode() === 'globe' && $('[name="spin"]').checked && !busy && !document.hidden;
        function tick() { if (dead) return; if (!D.el.isConnected) { stop(); return; } if (spinning() && !drag.size) { cam.theta -= .0022; paint(); once(); } else paint(); }
        const mesh = (g, tex, light) => { const geo = new G.BufferGeometry(); geo.setAttribute('position', new G.BufferAttribute(g.pos, 3)); geo.setAttribute('uv', new G.BufferAttribute(g.uv, 2)); geo.setIndex(new G.BufferAttribute(g.idx, 1)); geo.computeVertexNormals(); const M = light ? G.MeshLambertMaterial : G.MeshBasicMaterial, m = new G.Mesh(geo, new M({map: tex, side: G.DoubleSide, transparent: true})); return m; };
        /** les morceaux à montrer pour cette carte (spec déjà nettoyée ou non) */
        async function build(spec) {
            const f = num($('[name="fine"]').value, 2), light = $('[name="light"]').checked;
            if (mode() === 'globe') { const w = await texture(G, await globeSpec(spec), Math.min(2, f)), sphere = mesh(ballMesh([-180, -90, 180, 90], 1, 128, 64, (lo, la) => [(lo + 180) / 360, (la + 90) / 180]), w, false), out = [sphere];
                if (V.box[2] - V.box[0] < 170) { const t = await texture(G, bare(spec), f), p = mesh(ballMesh(V.box, 1.0015, 60, 40, (lo, la) => { const q = V.pr.p(lo, la); return [q[0] / V.W, 1 - q[1] / V.H]; }), t, false); out.push(p); }
                size = 1; note = T('Le globe montre toutes tes couches. Le cadre plus net est celui de ta carte.'); return out; }
            const ex = num($('[name="exag"]').value, 2.5), g = drapeMesh(V.pr, V.W, V.H, grid, {exag: ex}), t = await texture(G, bare(spec), f); size = Math.max(g.wide, g.deep);
            note = grid ? T('Altitudes de {a} m à {b} m.', {a: Math.round(g.lo).toLocaleString('fr-FR'), b: Math.round(g.hi).toLocaleString('fr-FR')}) + (g.covered < .95 ? ' ' + T('{p} % de la carte n’a pas d’altitude : laissé au plus bas.', {p: Math.round((1 - g.covered) * 100)}) : '') + (g.hi - g.lo < 60 ? ' ' + T('Le pays est plat : augmente la hauteur pour voir les creux.') : '') : note;
            return [mesh(g, t, light && !!grid)];
        }
        async function show() {
            const my = ++gen; info(T('Je prépare la 3D…')); busy = true; D.el.dataset.cc3 = 'busy';
            try {
                if (!G) { try { G = await three(); } catch (_) { throw new Error(T('Le moteur 3D ne se charge pas.')); } }
                if (!R3) { try { R3 = new G.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); } catch (_) { D.el.dataset.cc3 = 'nowebgl'; view.innerHTML = `<p class="cc3-no">${esc(T('Ce navigateur ne sait pas dessiner en 3D (WebGL éteint). Ta carte à plat marche comme avant.'))}</p>`; info(''); $('[data-cc3-png]').disabled = $('[data-cc3-page]').disabled = true; busy = null; return; }
                    R3.setPixelRatio(Math.min(2, devicePixelRatio || 1)); view.prepend(R3.domElement); scene = new G.Scene(); scene.background = new G.Color(document.documentElement.dataset.theme === 'dark' ? 0x1d232c : 0xe9f1f8); camera = new G.PerspectiveCamera(42, 1, .1, 5000); scene.add(new G.HemisphereLight(0xffffff, 0x8894a0, 2.2)); const sun = new G.DirectionalLight(0xffffff, 1.7); sun.position.set(-1, 1.4, -.8); scene.add(sun);
                    const fit = () => { const w = view.clientWidth || 300, h = view.clientHeight || 300; R3.setSize(w, h); camera.aspect = w / h; paint(); }; ro = new ResizeObserver(fit); ro.observe(view); fit(); }
                note = ''; if (mode() === 'relief') { const r = await Q2U().getR(tool, V.box); grid = r.R; if (!grid) note = T('La carte reste à plat.') + ' ' + r.why; }
                const next = await build(spec0); if (my !== gen || dead) { drop(next); return; } drop(parts); parts = next; parts.forEach(m => scene.add(m)); info(note); busy = null; D.el.dataset.cc3 = mode(); paint(); once();
            } catch (e) { if (my === gen) { busy = null; D.el.dataset.cc3 = 'error'; info('⚠ ' + (e.message || String(e))); } }
        }
        /* la souris, les doigts, le clavier */
        const drag = new Map(); let pinch = 0; const zoom = k => { cam.dist = mode() === 'globe' ? clamp(cam.dist * k, 1.12, 6) : clamp(cam.dist * k, .15, 4); once(); };
        const turn = (dx, dy) => { const g = mode() === 'globe', s = g ? Math.max(.1, cam.dist - 1) * .4 : 1; cam.theta -= dx * s; cam.phi = clamp(cam.phi - dy * s, g ? .05 : .05, g ? 3.09 : 1.5); once(); };
        view.addEventListener('pointerdown', e => { drag.set(e.pointerId, [e.clientX, e.clientY]); view.setPointerCapture?.(e.pointerId); pinch = 0; });
        view.addEventListener('pointermove', e => { const p = drag.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; drag.set(e.pointerId, [e.clientX, e.clientY]); if (drag.size === 2) { const [a, b] = [...drag.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; } else turn(dx * .008, dy * .008); });
        ['pointerup', 'pointercancel'].forEach(k => view.addEventListener(k, e => { drag.delete(e.pointerId); pinch = 0; once(); }));
        view.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12); }, {passive: false});
        view.addEventListener('keydown', e => { const k = {ArrowLeft: () => turn(.1, 0), ArrowRight: () => turn(-.1, 0), ArrowUp: () => turn(0, .08), ArrowDown: () => turn(0, -.08), '+': () => zoom(1 / 1.15), '=': () => zoom(1 / 1.15), '-': () => zoom(1.15), 0: () => { cam = {...home[mode()]}; once(); }}[e.key]; if (k) { e.preventDefault(); k(); } });
        let wait = 0; const later = () => { clearTimeout(wait); wait = setTimeout(show, 200); };
        const side = () => { const g = mode() === 'globe'; $('[data-cc3-rel]').hidden = g; $('[data-cc3-spin]').hidden = !g; };
        D.el.addEventListener('change', e => { const n = e.target.name; if (n === 'on') { cam = {...home[mode()]}; side(); show(); } else if (n === 'spin') once(); else if (['exag', 'fine', 'light'].includes(n)) later(); });
        $('[name="exag"]').addEventListener('input', e => { $('[data-cc3-ex]').textContent = '× ' + String(e.target.value).replace('.', ','); });
        /* l'image : toujours sans les personnes vivantes ou confidentielles ; type → blob ou adresse data: */
        async function shoot(type) {
            const P = await ext.carteLibreExport.prepare(spec0, {hideLiving: true}); let alt = null; busy = true;
            try { alt = await build(P.spec); parts.forEach(m => { m.visible = false; }); alt.forEach(m => scene.add(m)); paint(); const c = R3.domElement, out = type === 'url' ? {url: c.toDataURL('image/jpeg', .92), w: c.width, h: c.height} : {blob: await new Promise(r => c.toBlob(r, 'image/png'))}; if (!out.url && !out.blob) throw new Error(T('Image trop grande.')); return {...out, removed: P.removed}; }
            finally { if (alt) drop(alt); parts.forEach(m => { m.visible = true; }); busy = null; paint(); once(); }
        }
        const btn = (k, fn) => $(`[data-cc3-${k}]`).addEventListener('click', async e => { const b = e.currentTarget; if (!R3 || busy) return; b.disabled = true; try { await fn(); } catch (x) { info('⚠ ' + (x.message || String(x))); } finally { b.disabled = false; } });
        btn('png', async () => { const S = await shoot('blob'), a = document.createElement('a'); a.href = URL.createObjectURL(S.blob); a.download = `${A().safeExportFilename ? A().safeExportFilename(spec0.title || 'carte', 'carte') : 'carte'}-3d.png`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); info(S.removed ? T('Image enregistrée, sans les personnes vivantes ou confidentielles.') : T('Image enregistrée.')); });
        btn('page', async () => { if (!ext.v2bToLayout?.image) throw new Error(T('L’atelier de mise en page n’est pas disponible ici.')); const S = await shoot('url'); await ext.v2bToLayout.image({src: S.url, title: spec0.title || T('La carte en 3D'), caption: spec0.subtitle || '', w: S.w, h: S.h}); });
        D.el.addEventListener('close', stop); Q2U().bindRelief(D.el, tool, () => { if (R3 && mode() === 'relief') later(); }); side(); await show(); return {...D, debug: {cam: () => ({...cam}), parts: () => parts.length, info: () => note}};
    }
    const api = {open3d, drapeMesh, ballMesh, ball, worldSpec, globeSpec, bare, viewOf, splitRing, splitDate};
    ext.carte3d = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
