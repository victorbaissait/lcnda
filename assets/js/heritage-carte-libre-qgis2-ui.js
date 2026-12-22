/* LCNDA — 🖌 Carte à dessiner, vague « façon QGIS 2 » : les FENÊTRES et les modes (les calculs : heritage-carte-libre-qgis2.js).
 *  Maquette validée : docs/design/carte-dessiner-qgis2.html. Dans 🧰 Outils :
 *   ⭕ Tampon · 🏷 Le nom de la zone où tombe chaque point · 🧭 Système de coordonnées d'un calque · 🗺 Calage souple · 🥾 Chemin le
 *   plus facile à pied · 👁 Ce qu'on voyait depuis un point · 🖍 Tracer une couleur · 📈 Profil du relief · 🔢 Tableau des distances ·
 *   🕸 Écarter les points superposés au clic · ⚙️ Réglages avancés ▸ → 🧪 Suite d'outils rejouable.
 *  Tout ce qui change la carte passe par la poignée de l'outil (tool.set) : « ↶ Annuler » défait chaque étape. En consultation (kiosque,
 *  invités) : on regarde (profil, distances, points écartés), rien ne change. Rien ne part sur Internet : le relief vient de la carte
 *  installée (api cartes_outils&op=relief, celle de « Loin de… », Météo d'autrefois) ou d'un fichier .asc / GeoTIFF lu ici.
 *  Réglages : genealogie-carte-libre → {suites: [{v, kind, name, steps}]} (mes suites, 20 au plus) ; dans la carte : spec.qgis2 =
 *  {spider: true|false, suites: [...]}, calque : L.qjoin = [{zones, field, as}], image calée souple : style.georef.{method, src, srcW, srcH}.
 *  Textes : assets/i18n/src/carte-libre-qgis2.tsv. Styles : assets/css/carte-libre-qgis2.css. Essai : tests/test-carte-libre-qgis2.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    if (typeof document === 'undefined') return;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const C = () => ext.carteLibre, S = () => ext.carteLibreSig, O = () => ext.carteLibreOutils, U = () => ext.carteLibreSigUi, Q = () => ext.carteLibreQgis2, PA = () => ext.profilAltitude;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const num = (v, d = 0) => (v !== '' && v !== null && v !== undefined && Number.isFinite(+v) ? +v : d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, num(v, a)));
    const FC = (features, extra = {}) => ({type: 'FeatureCollection', features: features || [], ...extra});
    const uid = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!root.LCNDA_GUEST;
    const ro = tool => !!tool?.ro || kiosk();
    const fr = (v, d = 1) => Number(v).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const NS = 'http://www.w3.org/2000/svg';
    const PREF = 'genealogie-carte-libre';
    const readPref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const writePref = p => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (_) {} };
    const layer = (type, o = {}) => ({id: uid(type[0]), type, name: '', visible: true, locked: false, opacity: 1, blend: 'normal', style: {}, ...o});
    const lname = L => L?.name || T(C()?.sources?.[L?.source]?.label || 'Calque');
    const opts = (list, cur) => list.map(L => `<option value="${esc(L.id)}"${L.id === cur ? ' selected' : ''}>${esc(lname(L))}</option>`).join('');
    const pc = (good, bad) => `<p class="q2-pc"><b>✓</b> ${esc(T(good))} · <i>✗</i> ${esc(T(bad))}</p>`;
    const adv = inner => `<details class="q2-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><div class="q2-adv-b">${inner}</div></details>`;
    const noEdit = () => toast(T('Mode consultation : rien ne peut être modifié.'));
    const fmtMin = m => { if (!Number.isFinite(m)) return '—'; const h = Math.floor(m / 60), mm = Math.round(m - h * 60); return h ? `${h} h ${String(mm === 60 ? 0 : mm).padStart(2, '0')}` : `${mm} min`; };
    const fmtKmOnly = km => (Number.isFinite(km) ? `${fr(km, km < 10 ? 1 : 0)} km` : '—');
    const fmtKm = km => (globalThis.LCNDA_DIST && Number.isFinite(km) ? globalThis.LCNDA_DIST.wrap(km, fmtKmOnly(km)) : fmtKmOnly(km)); // 📏 km, miles ou les deux (app-distances.js)
    /** « ↶ Annuler » dans le message (le même bouton que la barre de l'outil) */
    const undoT = (tool, text) => { if (A().undoToast) A().undoToast(text, {undo: () => { const c = tool.el.querySelector('[data-cl-cmd="undo"]'); if (c && !c.disabled) c.click(); }}); else toast(text); };
    /** les couleurs : seulement le champ commun de l'app (UI.colorField) */
    const colorSlot = (name, value) => `<span class="q2-colorslot" data-q2-color="${esc(name)}" data-v="${esc(value)}"></span>`;
    const mountColors = el => el.querySelectorAll('[data-q2-color]').forEach(s => { const f = UI().colorField?.({name: s.dataset.q2Color, value: s.dataset.v, compact: true}); if (f) s.replaceWith(f); else s.outerHTML = `<input type="hidden" name="${esc(s.dataset.q2Color)}" value="${esc(s.dataset.v)}">`; });
    const colorOf = (el, name, d) => { const v = el.querySelector(`[name="${name}"]`)?.value; return /^#[0-9a-f]{6}$/i.test(v || '') ? v : d; };

    /* ═════════════ l'état de chaque outil ouvert ═════════════ */
    const ST2 = new WeakMap();
    const st2 = tool => { let s = ST2.get(tool.el); if (!s) { s = {marks: [], line: null, polys: null, spider: null, grid: null, gridName: '', rec: null, hover: null}; ST2.set(tool.el, s); } return s; };
    const prOf = tool => { const s = tool.spec(); return C().project(s.view.bbox, s.view.width, s.view.height, s.view.projection); };
    const svgOf = tool => tool.el.querySelector('[data-cl-map] svg');
    const svgPt = (tool, e) => { const svg = svgOf(tool), m = svg?.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; };
    /** ce qui se pose par-dessus la carte (repères, chemin en cours, zone vue, point survolé du profil, points écartés) : refait à chaque dessin */
    function drawOver(tool) {
        const svg = svgOf(tool); if (!svg) return; svg.querySelector('g.q2-over')?.remove();
        const S2 = st2(tool), P = prOf(tool); let h = '';
        const pts = l => l.map(c => P.p(c[0], c[1]).map(v => v.toFixed(1)).join(',')).join(' ');
        if (S2.polys) S2.polys.forEach(g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).forEach(p => { h += `<path class="q2-vis" d="${p.map(r => 'M' + pts(r).replace(/ /g, 'L')).join('')}Z" fill-rule="evenodd"/>`; }));
        if (S2.line) S2.line.forEach((l, i) => { h += `<polyline class="q2-line${i ? ' is-straight' : ''}" points="${pts(l)}"/>`; });
        S2.marks.forEach(m => { const q = P.p(m.ll[0], m.ll[1]); h += `<g class="q2-mark is-${esc(m.kind)}"><circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${m.kind === 'hover' ? 5 : 7}"/>${m.label ? `<text x="${(q[0] + 10).toFixed(1)}" y="${(q[1] - 8).toFixed(1)}">${esc(m.label)}</text>` : ''}</g>`; });
        const sp = S2.spider;
        if (sp) { h += `<g class="q2-spider">${sp.items.map(it => `<line x1="${sp.x0.toFixed(1)}" y1="${sp.y0.toFixed(1)}" x2="${it.x.toFixed(1)}" y2="${it.y.toFixed(1)}"/>`).join('')}${sp.items.map((it, i) => `<g class="q2-sp-it${sp.sel === i ? ' is-sel' : ''}" data-q2-sp="${i}" role="button" tabindex="0" aria-label="${esc(it.label)}"><title>${esc(it.tip)}</title><circle cx="${it.x.toFixed(1)}" cy="${it.y.toFixed(1)}" r="7" fill="${esc(it.color)}"/></g>`).join('')}`;
            if (sp.sel != null && sp.items[sp.sel]) { const it = sp.items[sp.sel], tx = it.label.slice(0, 70), w = Math.min(420, tx.length * 6.6 + 16); h += `<g class="q2-sp-bubble"><rect x="${(it.x + 10).toFixed(1)}" y="${(it.y - 26).toFixed(1)}" width="${w.toFixed(0)}" height="22"/><text x="${(it.x + 18).toFixed(1)}" y="${(it.y - 11).toFixed(1)}">${esc(tx)}</text></g>`; }
            h += '</g>'; }
        if (!h) return;
        const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'q2-over'); g.innerHTML = h; svg.appendChild(g);
    }
    const clearOver = tool => { const S2 = st2(tool); S2.marks = []; S2.line = null; S2.polys = null; drawOver(tool); };
    /** le panneau d'un mode (sous la carte : la carte reste cliquable) — celui de heritage-carte-libre-sig-ui.js */
    const dock = (tool, title, html, o = {}) => U().dock(tool, title, html, {...o, onClose: () => { clearOver(tool); o.onClose?.(); }});
    const startClicks = (tool, extra = {}) => U().startMode(tool, 'q2', {clicks: true, ...extra});
    /** les données d'un calque telles que dessinées (filtres du moteur : règles « cacher », découpe, jointure, temps) */
    async function dataOfL(tool, lid) {
        let fc = await U().fcOf(tool, lid); const s = tool.spec(), L = s.layers.find(x => x.id === lid); if (!L) return fc;
        for (const fn of C().hooks?.filter || []) { try { const r = fn(fc, L, {spec: s, tool, dataOf: tool.dataOf}); if (r && Array.isArray(r.features)) fc = r; } catch (_) {} }
        return fc;
    }
    const dataLayers = tool => U().dataLayers(tool);
    const kindsOf = fc => U().geomKinds(fc);

    /* ═════════════ ⛰ le relief : la carte installée (rien en ligne) ou une grille choisie ici ═════════════ */
    const RELIEF = {state: null};
    async function reliefInstalled() {
        const kit = ext.diagramLoinDe?.kit; if (kit?.reliefState) { try { return !!(await kit.reliefState())?.installed; } catch (_) { return false; } }
        if (RELIEF.state) return RELIEF.state.installed;
        try { const r = await A().api('cartes_outils', {op: 'relief', s: 46, w: 2, n: 46.05, e: 2.05, size: 16}); RELIEF.state = {installed: !!r?.installed}; } catch (_) { RELIEF.state = {installed: false}; }
        return RELIEF.state.installed;
    }
    /** la grille R sur le cadre bbox → {R} ou {R: null, why} */
    async function getR(tool, bbox) {
        const S2 = st2(tool);
        if (S2.grid) { const R = Q().gridToR(S2.grid, bbox, 220); if (R && R.covered > .2) return {R, from: 'file'}; }
        if (await reliefInstalled()) {
            const kit = ext.diagramLoinDe?.kit; let R = null;
            if (kit?.reliefFor) R = await kit.reliefFor(bbox);
            else { try { const r = await A().api('cartes_outils', {op: 'relief', s: bbox[1].toFixed(4), w: bbox[0].toFixed(4), n: bbox[3].toFixed(4), e: bbox[2].toFixed(4), size: 160}); if (r?.installed && r.rows && r.cols && Array.isArray(r.z) && r.covered) R = {rows: r.rows, cols: r.cols, z: r.z, s: r.s, w: r.w, n: r.n, e: r.e, covered: r.covered}; } catch (_) {} }
            if (R?.covered) return {R, from: 'installed'};
            return {R: null, why: T('La carte du relief installée ne couvre pas cet endroit.')};
        }
        return {R: null, why: S2.grid ? T('La grille choisie ne couvre pas cet endroit.') : T('Il faut le relief : la carte du relief installée avec la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois), ou une grille d’altitude (.asc, GeoTIFF) choisie ici. Rien n’est cherché sur Internet.')};
    }
    const reliefHtml = tool => `<div class="q2-relief"><p class="cl-mini" data-q2-rstat aria-live="polite">${esc(T('Je regarde si le relief est là…'))}</p>${ro(tool) ? '' : `<label class="cl-tb clo-pick">⤒ ${esc(T('Choisir une grille d’altitude…'))}<input type="file" data-q2-rfile accept=".asc,.txt,.tif,.tiff" hidden></label>`}</div>`;
    const GRID_BYTES = 150 * 1048576;
    /** l'état du relief dans le panneau ; onChange(ok) quand il change */
    function bindRelief(d, tool, onChange) {
        const out = d.querySelector('[data-q2-rstat]'), S2 = st2(tool);
        const upd = async () => { const inst = await reliefInstalled(); const ok = !!S2.grid || inst;
            out.textContent = S2.grid ? T('⛰ Relief : {n} (grille choisie, lue ici)', {n: S2.gridName}) : inst ? T('⛰ Relief : la carte du relief installée (rien en ligne)') : T('⚠ Pas de relief : la carte du relief vient avec la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois), ou choisis une grille d’altitude (.asc, GeoTIFF) téléchargée sur un site officiel (IGN, Copernicus).');
            out.classList.toggle('is-bad', !ok); onChange?.(ok); return ok; };
        d.querySelector('[data-q2-rfile]')?.addEventListener('change', async e => {
            const f = e.target.files?.[0]; if (!f) return;
            try { if (f.size > GRID_BYTES) throw new Error(T('Fichier trop gros ({n} Mo au plus).', {n: 150})); out.textContent = T('Lecture de la grille…');
                const buf = new Uint8Array(await f.arrayBuffer()), tif = (buf[0] === 0x49 && buf[1] === 0x49) || (buf[0] === 0x4d && buf[1] === 0x4d);
                const g = tif ? await S().parseGeoTIFF(buf) : S().parseASC(new TextDecoder().decode(buf)); S2.grid = S().downsample(g, 1500); S2.gridName = f.name.slice(0, 80); }
            catch (err) { S2.grid = null; out.textContent = '⚠ ' + (err.message || String(err)); out.classList.add('is-bad'); onChange?.(false); return; }
            upd();
        });
        upd(); return upd;
    }
    const padBox = (b, k = .3, min = .04) => { const dx = Math.max(min, (b[2] - b[0]) * k), dy = Math.max(min, (b[3] - b[1]) * k); return [b[0] - dx, b[1] - dy, b[2] + dx, b[3] + dy]; };
    const boxOfPts = pts => [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
    /** le nom d'un lieu de la carte près du clic (12 px) */
    function nameNear(tool, ll) {
        const P = prOf(tool), q = P.p(ll[0], ll[1]); let best = '', bd = 12;
        for (const L of tool.spec().layers) { if (L.visible === false || !['source', 'points'].includes(L.type)) continue; const fc = tool.dataOf(L.id); if (!fc) continue;
            for (const f of fc.features) { const c = Q().pointOf(f); if (!c || f.geometry?.type !== 'Point') continue; const z = P.p(c[0], c[1]), d = Math.hypot(z[0] - q[0], z[1] - q[1]); if (d < bd) { const p = f.properties || {}; const nm = p.place || p.name || ''; if (nm) { bd = d; best = String(nm).slice(0, 60); } } } }
        return best;
    }

    /* ═════════════ ⭕ 1. Tampon ═════════════ */
    function openBuffer(tool) {
        if (ro(tool)) { noEdit(); return null; }
        const all = dataLayers(tool); if (!all.length) { toast(T('Aucun calque de données sur la carte.')); return null; }
        const sel = tool.sel?.(), lines = all.filter(L => L.type === 'source'), first = (lines.find(L => L.id === sel) || lines[lines.length - 1] || all[all.length - 1]).id, ptsL = all.find(L => L.type === 'points' || L.id === sel && L.id !== first);
        const body = `<div class="clo-grid"><label>${esc(T('Autour de (rivière, route, frontière, zone…)'))}<select name="a">${opts(all, first)}</select></label>
            <label>${esc(T('Largeur de chaque côté (km)'))}<input type="number" name="km" min="0.05" max="200" step="0.05" value="2" required></label>
            <label>${esc(T('Compter les points de (facultatif)'))}<select name="b"><option value="">${esc(T('— aucun —'))}</option>${opts(all, ptsL?.id || '')}</select></label>
            <label>${esc(T('Couleur'))}${colorSlot('color', '#2f6bff')}</label></div>
            ${pc('très parlant', 'calcul plus lent sur les très longues lignes')}
            ${adv(`<label class="cl-chk"><input type="checkbox" name="dissolve" checked> ${esc(T('Réunir en une seule zone'))}</label>${pc('une seule zone, facile à lire', 'on ne voit plus la part de chaque élément')}
                <label class="cl-chk"><input type="checkbox" name="fine"> ${esc(T('Bords plus précis'))}</label>${pc('les bords suivent mieux les méandres', 'plus lent')}`)}
            <p class="cl-mini">${esc(T('Calculé sur la Terre ronde (plan local en km) ; les traits sont simplifiés d’abord pour aller vite.'))}</p>`;
        const D = O().dlg(T('⭕ Tampon autour d’un trait ou d’une zone'), body, {wide: true, ok: T('Calculer et ajouter'), onOk: async el => {
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()), km = num(String(f.km).replace(',', '.'), 0);
            if (!(km >= .05 && km <= 200)) throw new Error(T('La largeur va de 0,05 à 200 km.'));
            O().msg(el, T('Calcul…')); await new Promise(r => setTimeout(r, 20));
            const s0 = tool.spec(), LA = s0.layers.find(L => L.id === f.a), LB = s0.layers.find(L => L.id === f.b), A0 = await dataOfL(tool, f.a), B0 = f.b ? await dataOfL(tool, f.b) : null;
            // « ■ Arrêter » : pendant un calcul, l'app verrouille Fermer et × (app.js, is-save-locked)
            let halt = false; const foot = el.querySelector('.clo-foot'), hb = document.createElement('button'); hb.type = 'button'; hb.className = 'cl-tb'; hb.dataset.q2Stop = '1'; hb.textContent = `■ ${T('Arrêter')}`; hb.addEventListener('click', () => { halt = true; }); foot?.insertBefore(hb, foot.querySelector('[data-clo-x]'));
            const pct = p => O().msg(el, `${T('Calcul…')} ${Math.round(p * 100)} %`);
            let r; try { r = await Q().bufferAsync(A0, km, {onProgress: pct, cancelled: () => halt || !el.isConnected, dissolve: !!f.dissolve, points: B0, name: T('À moins de {km} km de « {n} »', {km: fr(km, 2), n: lname(LA)}), maxCells: f.fine ? 1200 : 700}); } catch (e) { if (!e.cancelled) throw e; O().msg(el, T('Calcul arrêté.')); return false; } finally { hb.remove(); }
            if (!r.fc.features.length) throw new Error(T('Rien à entourer dans ce calque.'));
            const color = colorOf(el, 'color', '#2f6bff');
            const L = layer('source', {name: T('Tampon {km} km — {n}', {km: fr(km, 2), n: lname(LA)}), source: null, data: r.fc, style: {role: 'land', fill: color, stroke: color, fillOpacity: .2, strokeWidth: 1.2, labels: false}, meta: {qgis2: {op: 'buffer', km, dissolve: !!f.dissolve, count: !!B0, of: LA.name || lname(LA)}}});
            const s = tool.spec(), at = s.layers.findIndex(x => x.id === f.b); if (at >= 0) s.layers.splice(at, 0, L); else s.layers.push(L);
            tool.set(s); tool.select(L.id);
            const names = B0 ? r.inside.slice(0, 6).map(i => B0.features[i]?.properties?.place || B0.features[i]?.properties?.name).filter(Boolean) : [];
            undoT(tool, B0 ? T('Tampon de {km} km : {n} point(s) de « {b} » dedans sur {t}', {km: fr(km, 2), n: r.inside.length, b: lname(LB), t: B0.features.length}) + (names.length ? ` (${[...new Set(names)].join(', ')}…)` : '') : T('Tampon de {km} km ajouté ({a})', {km: fr(km, 2), a: S().fmtArea(r.km2)}));
            return true;
        }});
        if (D) mountColors(D.el);
        return D;
    }

    /* ═════════════ 🏷 2. Jointure par lieu ═════════════ */
    const polyLayers = (tool, test = () => true) => dataLayers(tool).filter(L => L.type === 'source' && test(L));
    function openJoin(tool) {
        if (ro(tool)) { noEdit(); return null; }
        const all = dataLayers(tool), zs = polyLayers(tool); if (!all.length || !zs.length) { toast(T('Il faut un calque de points et un calque de zones (contours).')); return null; }
        const sel = tool.sel?.(), pts = all.find(L => L.id === sel && L.type === 'points') || all.find(L => L.type === 'points') || all[all.length - 1];
        const z0 = zs.find(L => L.id !== pts.id) || zs[0];
        const body = `<div class="clo-grid"><label>${esc(T('Les points'))}<select name="a">${opts(all, pts.id)}</select></label><label>${esc(T('Les zones (paroisses, cantons…)'))}<select name="b">${opts(zs, z0.id)}</select></label>
            <label>${esc(T('Le champ de la zone à recopier'))}<select name="field" data-q2-jfield><option value="name">name</option></select></label>
            <label>${esc(T('Nom de la nouvelle colonne'))}<input type="text" name="as" maxlength="40" value="${esc(String(z0.name || T('zone')).toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || 'zone')}" required></label></div>
            ${pc('ranger tous les actes par ancienne paroisse ou canton', 'il faut un calque de contours')}
            <p class="cl-mini">${esc(T('La colonne sert ensuite partout : ❓ questions (ex. : paroisse = \'Valombre\'), 🎨 couleurs par valeur, 🧾 table. Elle suit les données : un point ajouté plus tard reçoit aussi sa zone.'))}</p>
            <div class="q2-out" data-q2-jout aria-live="polite"></div>`;
        const D = O().dlg(T('🏷 Le nom de la zone où tombe chaque point'), body, {wide: true, ok: T('Ajouter la colonne'), onOk: async el => {
            const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()), as = Q().safeName(f.as); if (!as) throw new Error(T('Nom de colonne refusé.'));
            if (f.a === f.b) throw new Error(T('Choisis deux calques différents.'));
            const P0 = await U().fcOf(tool, f.a), Z0 = await dataOfL(tool, f.b); if (!kindsOf(Z0).polys) throw new Error(T('« {n} » n’a pas de zones.', {n: lname(tool.spec().layers.find(L => L.id === f.b))}));
            const r = Q().joinPoints(P0, Z0, f.field, as), s = tool.spec(), L = s.layers.find(x => x.id === f.a);
            L.qjoin = [...(Array.isArray(L.qjoin) ? L.qjoin : []).filter(j => j.as !== as), {zones: f.b, field: f.field, as}].slice(-5);
            tool.set(s); undoT(tool, T('Colonne « {c} » ajoutée : {h} point(s) sur {n} dans une zone', {c: as, h: r.hit, n: r.total}));
            return true;
        }});
        if (!D) return null;
        const fill = async () => { const lid = D.el.querySelector('[name=b]').value, Z = await U().fcOf(tool, lid).catch(() => FC([])), ks = new Set(); Z.features.slice(0, 500).forEach(z => Object.keys(z.properties || {}).forEach(k => { if (ks.size < 40 && !/^_/.test(k)) ks.add(k); }));
            const s = D.el.querySelector('[data-q2-jfield]'); s.innerHTML = [...ks].map(k => `<option value="${esc(k)}"${k === 'name' ? ' selected' : ''}>${esc(k)}</option>`).join('') || '<option value="name">name</option>'; };
        D.el.querySelector('[name=b]').addEventListener('change', fill); fill();
        return D;
    }

    /* ═════════════ 🧭 3. Système de coordonnées d'un calque (replacer) ═════════════ */
    const WHY = {prj: 'deviné d’après le fichier .prj', nombres: 'deviné d’après l’ordre de grandeur des nombres', choix: 'choisi à la main'};
    /** le nom d'un système, traduit (« Lambert II zone (NTF) », « UTM 31 Nord (WGS84) ») */
    const crsLabel = c => { if (!c) return ''; let m = /^Lambert (I{1,3}|IV) (zone|carto) \(NTF\)$/.exec(c.label); if (m) return m[2] === 'zone' ? T('Lambert {z} zone (NTF)', {z: m[1]}) : T('Lambert {z} carto (NTF)', {z: m[1]}); m = /^UTM (\d+) Nord/.exec(c.label); if (m) return T('UTM {z} Nord (WGS84)', {z: m[1]}); return T(c.label); };
    const crsOpts = cur => Q().crsList().map(c => `<option value="${esc(c.key)}"${c.key === cur ? ' selected' : ''}>${esc(crsLabel(c))}</option>`).join('');
    function setCrs(tool, lid, key) {
        if (ro(tool)) { noEdit(); return false; }
        const s = tool.spec(), L = s.layers.find(x => x.id === lid); if (!L?.data?.features || !L.meta) return false;
        const from = L.meta.crsKey || 'wgs84'; if (from === key || !Q().crsOf(key)) return false;
        L.data = {...Q().reproject(L.data, from, key)}; L.meta = {...L.meta, crsKey: key, crs: Q().crsOf(key).label, crsWhy: 'choix'};
        const b = [Infinity, Infinity, -Infinity, -Infinity]; L.data.features.forEach(f => { if (!f.geometry) return; const x = S().boxOf(f.geometry); b[0] = Math.min(b[0], x[0]); b[1] = Math.min(b[1], x[1]); b[2] = Math.max(b[2], x[2]); b[3] = Math.max(b[3], x[3]); });
        if (b.every(Number.isFinite) && b[2] >= b[0] && Math.abs(b[1]) <= 90 && Math.abs(b[3]) <= 90) s.view.bbox = C().fitBox(b, .08);
        tool.set(s); undoT(tool, T('« {n} » replacé en {c}', {n: lname(L), c: crsLabel(Q().crsOf(key))}));
        return true;
    }
    function openCrs(tool) {
        const list = tool.spec().layers.filter(L => L.meta?.origin === 'fichier' && L.data?.features?.length);
        if (!list.length) { toast(T('Aucun calque lu d’un fichier : « ＋ Ajouter des données » → 📄 Fichiers (Shapefile .zip, GeoJSON…).')); return null; }
        const sel = list.find(L => L.id === tool.sel?.()) || list[list.length - 1], M = sel.meta || {};
        const body = `<div class="clo-grid"><label>${esc(T('Le calque'))}<select name="a">${opts(list, sel.id)}</select></label><label>${esc(T('Système de coordonnées'))}<select name="crs">${crsOpts(M.crsKey || 'wgs84')}</select></label></div>
            <p class="cl-mini" data-q2-cwhy>${esc(M.crsKey ? T('Actuel : {c}, {w}.', {c: crsLabel(Q().crsOf(M.crsKey)) || M.crs || '', w: T(WHY[M.crsWhy] || WHY.nombres)}) : T('Actuel : degrés (WGS84).'))}</p>
            <p class="cl-mini">${esc(T('Mauvais endroit ? Change ici : la carte se replace. Les vieux fichiers IGN (NTF) passent en GPS par la translation officielle de l’IGN : à 1 ou 2 m près.'))}</p>
            ${pc('les vieux fichiers s’ouvrent enfin au bon endroit', 'invisible pour qui n’en a pas')}`;
        const D = O().dlg(T('🧭 Système de coordonnées d’un calque'), body, {ok: T('Replacer'), onOk: async el => { const f = Object.fromEntries(new FormData(el.querySelector('form')).entries()); if (!setCrs(tool, f.a, f.crs)) throw new Error(T('Rien à changer.')); return true; }});
        D?.el.querySelector('[name=a]').addEventListener('change', e => { const L = list.find(x => x.id === e.target.value); D.el.querySelector('[name=crs]').value = L?.meta?.crsKey || 'wgs84'; });
        return D;
    }
    function crsPanel(c) {
        const {L, sec} = c; if (!L || L.meta?.origin !== 'fichier' || !L.meta?.crsKey || !Q()) return '';
        const dis = kiosk() ? ' disabled' : '';
        return sec('q2-crs', '🧭 Système de coordonnées', `<div class="cl-row"><select data-q2-crs="${esc(L.id)}" aria-label="${esc(T('Système de coordonnées'))}"${dis}>${crsOpts(L.meta.crsKey)}</select></div><p class="cl-mini">${esc(T(WHY[L.meta.crsWhy] || WHY.nombres))} · ${esc(T('Mauvais endroit ? Change ici : la carte se replace.'))}</p>`);
    }

    /* ═════════════ 🗺 4. Calage souple ═════════════ */
    const METHODS = [['affine', 'D’un bloc (actuel)', 'simple et sûr', 'les vieilles cartes déformées tombent mal par endroits'], ['poly2', 'Souple, doux (polynôme)', 'la carte de Cassini tombe juste', 'il faut 6 repères ou plus'],
        ['poly3', 'Souple, plus fin (polynôme d’ordre 3)', 'suit les grandes déformations', 'il faut 10 repères bien répartis, sinon les bords partent'], ['tps', 'Souple, colle à chaque repère', 'exact à chaque repère', 'un repère faux déforme tout autour']];
    const loadImg = href => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(T('Image illisible.'))); im.src = href; });
    /** l'image déformée par le maillage (triangles), cadrée en lon, lat → {href, w, h, m (pixel → lon, lat, sans rotation)} */
    async function warpImage(href, model, w, h) {
        const img = await loadImg(href), M = Q().meshOf(model, w, h, 24), b = M.box, kx = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180), ar = (b[2] - b[0]) * kx / Math.max(1e-9, b[3] - b[1]);
        let side = Math.min(2400, Math.max(w, h)); let W = ar >= 1 ? side : Math.max(2, Math.round(side * ar)), H = ar >= 1 ? Math.max(2, Math.round(side / ar)) : side;
        const draw = (W2, H2) => { const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const g = cv.getContext('2d'); const sx = img.naturalWidth / w, sy = img.naturalHeight / h;
            const dst = v => [(v.ll[0] - b[0]) / (b[2] - b[0]) * W2, (b[3] - v.ll[1]) / (b[3] - b[1]) * H2];
            for (let j = 0; j < M.ny; j++) for (let i = 0; i < M.nx; i++) { const a = M.V[j * (M.nx + 1) + i], c = M.V[j * (M.nx + 1) + i + 1], d = M.V[(j + 1) * (M.nx + 1) + i], e = M.V[(j + 1) * (M.nx + 1) + i + 1];
                for (const [p, q, r] of [[a, c, d], [c, e, d]]) { const D0 = dst(p), D1 = dst(q), D2 = dst(r), cx = (D0[0] + D1[0] + D2[0]) / 3, cy = (D0[1] + D1[1] + D2[1]) / 3, grow = P => { const dx = P[0] - cx, dy = P[1] - cy, L = Math.hypot(dx, dy) || 1; return [P[0] + dx / L * .7, P[1] + dy / L * .7]; };
                    const tf = Q().triAffine([p.px * sx, p.py * sy], [q.px * sx, q.py * sy], [r.px * sx, r.py * sy], D0, D1, D2); if (!tf) continue;
                    g.save(); g.beginPath(); const [g0, g1, g2] = [grow(D0), grow(D1), grow(D2)]; g.moveTo(...g0); g.lineTo(...g1); g.lineTo(...g2); g.closePath(); g.clip(); g.setTransform(...tf); g.drawImage(img, 0, 0); g.restore(); } }
            return cv; };
        let cv = draw(W, H), out = cv.toDataURL('image/png');
        for (let k = 0; out.length > 8e6 && k < 4; k++) { W = Math.round(W * .7); H = Math.round(H * .7); cv = draw(W, H); out = cv.toDataURL('image/webp', .9); if (!/^data:image\/webp/.test(out)) out = cv.toDataURL('image/png'); }
        if (out.length > 8e6) throw new Error(T('Image trop grande : prends une image plus petite.'));
        return {href: out, w: W, h: H, m: [(b[2] - b[0]) / W, 0, b[0], 0, -(b[3] - b[1]) / H, b[3]]};
    }
    function openWarp(tool, lid = '') {
        if (ro(tool)) { noEdit(); return null; }
        const imgs = tool.spec().layers.filter(L => L.type === 'image' && L.style?.href && L.style?.georef?.pts?.length);
        if (!imgs.length) { toast(T('Cale d’abord la vieille carte avec ses repères : 🧰 Outils → « 🗺 Caler une vieille carte scannée… ».')); return null; }
        lid = lid || (imgs.some(L => L.id === tool.sel?.()) ? tool.sel() : imgs[imgs.length - 1].id);
        const L0 = imgs.find(L => L.id === lid), G = L0.style.georef, pts = G.pts, fit = Q().fitAll(pts), cur = G.method || 'affine';
        const best = ['tps', 'poly2', 'affine'].find(k => fit[k].ok && k !== 'tps') || 'affine';
        const row = ([k, label, good, bad]) => { const r = fit[k], dis = !r.ok; return `<tr class="${dis ? 'is-off' : ''}"><td><label class="cl-chk"><input type="radio" name="q2m" value="${k}"${(cur === k || (cur === 'affine' && k === 'affine')) && !dis ? ' checked' : ''}${dis ? ' disabled' : ''}> ${esc(T(label))}</label></td>
            <td>${dis ? esc(T('il faut {n} repères (tu en as {m})', {n: r.need, m: r.have})) : k === 'tps' ? esc(T('0 m aux repères')) : esc(fmtM(r.rms))}</td><td>${r.ok && r.loo != null ? esc(fmtM(r.loo)) : '—'}</td></tr>`; };
        const fmtM = m => (m < 1000 ? `${fr(Math.round(m), 0)} m` : `${fr(m / 1000, 2)} km`);
        const d = dock(tool, T('🗺 Calage souple d’une vieille carte'), `<div class="clo-row"><label class="sig-inl">${esc(T('Image'))} <select data-q2-wlay>${opts(imgs, lid)}</select></label></div>
            <div class="q2-scroll"><table class="q2-tab"><thead><tr><th scope="col">${esc(T('Calage'))}</th><th scope="col">${esc(T('Écart moyen'))}</th><th scope="col">${esc(T('Contrôle (repère retiré)'))}</th></tr></thead><tbody>${METHODS.filter(m => m[0] !== 'poly3').map(row).join('')}</tbody></table></div>
            ${adv(`<div class="q2-scroll"><table class="q2-tab"><tbody>${row(METHODS[2])}</tbody></table></div>${METHODS.map(([, l, g, b]) => `<p class="q2-pc"><b>${esc(T(l))}</b> : <b>✓</b> ${esc(T(g))} · <i>✗</i> ${esc(T(b))}</p>`).join('')}
                <p class="cl-mini">${esc(T('« Contrôle » : chaque repère est retiré à son tour, la carte calée sans lui, et l’écart mesuré à sa place : un bon juge de la méthode.'))}</p>`)}
            <p class="cl-mini">${esc(T('{n} repères. Conseil : {b}.', {n: pts.length, b: T(METHODS.find(m => m[0] === best)[1])}))}</p>
            <div class="clo-row"><button type="button" class="cl-tb" data-q2-wpts>🗺 ${esc(T('Ajouter ou déplacer des repères'))}</button><span class="cl-sp"></span><button type="button" class="cl-tb cl-pri" data-q2-wok>✓ ${esc(T('Appliquer'))}</button></div>
            <p class="cl-mini" data-q2-wmsg aria-live="polite"></p>`, {wide: true});
        d.querySelector('[data-q2-wlay]').addEventListener('change', e => openWarp(tool, e.target.value));
        d.querySelector('[data-q2-wpts]').addEventListener('click', () => U().openGeoref(tool, lid));
        d.querySelector('[data-q2-wok]').addEventListener('click', async e => {
            const k = d.querySelector('[name=q2m]:checked')?.value || 'affine', b = e.currentTarget, out = d.querySelector('[data-q2-wmsg]'); const r = fit[k]; if (!r?.ok) return;
            b.disabled = true; out.textContent = T('Déformation de l’image…');
            try {
                const s = tool.spec(), L = s.layers.find(x => x.id === lid); if (!L) return; const g = L.style.georef, src = g.src || L.style.href, w = g.srcW || g.w, h = g.srcH || g.h;
                const rmsBy = Object.fromEntries(Object.entries(fit).filter(([, x]) => x.ok).map(([kk, x]) => [kk, Math.round(x.rms * 10) / 10]));
                if (k === 'affine') { const af = S().affineFit(pts); L.style = {...L.style, href: src, georef: {w, h, m: af.m.map(v => +v.toPrecision(12)), rms: Math.round(af.rms * 10) / 10, pts, method: 'affine', rmsBy}}; }
                else { const W = await warpImage(src, r.model, w, h); L.style = {...L.style, href: W.href, georef: {w: W.w, h: W.h, m: W.m.map(v => +v.toPrecision(12)), rms: Math.round(r.rms * 10) / 10, pts, method: k, rmsBy, src, srcW: w, srcH: h}}; }
                tool.set(s); undoT(tool, T('✓ Vieille carte calée : {m} (écart moyen {e})', {m: T(METHODS.find(x => x[0] === k)[1]), e: fmtM(k === 'tps' ? 0 : r.rms)})); U().closeDock(tool);
            } catch (err) { out.textContent = '⚠ ' + (err.message || String(err)); } finally { if (b.isConnected) b.disabled = false; }
        });
        return d;
    }

    /* ═════════════ 🥾 5. Chemin le plus facile à pied ═════════════ */
    function openPath(tool) {
        const S2 = st2(tool), d = dock(tool, T('🥾 Chemin le plus facile à pied'), `${reliefHtml(tool)}
            <p class="cl-mini">${esc(T('Clique le départ sur la carte, puis l’arrivée (aimantés aux lieux proches).'))}</p>
            <p class="sig-big" data-q2-pres aria-live="polite"></p>
            ${adv(`<label class="cl-chk"><input type="checkbox" data-q2-horse> ${esc(T('À cheval ou en diligence (à peu près deux fois plus vite)'))}</label>${pc('pour les voyages plus longs', 'une estimation encore plus grossière')}`)}
            ${pc('raconte le chemin probable', 'estimation d’après la pente, pas le vrai chemin de l’époque')}
            <div class="clo-row"><button type="button" class="cl-tb" data-q2-preset>↺ ${esc(T('Recommencer'))}</button><span class="cl-sp"></span><button type="button" class="cl-tb" data-q2-pprof disabled>📈 ${esc(T('Profil'))}</button>${ro(tool) ? '' : `<button type="button" class="cl-tb cl-pri" data-q2-pkeep disabled>✓ ${esc(T('Garder sur la carte'))}</button>`}</div>`, {wide: true});
        const out = d.querySelector('[data-q2-pres]'); let pts = [], res = null, okRelief = false;
        const upd = () => { out.textContent = !okRelief ? T('Le relief manque (voir plus haut).') : pts.length === 0 ? T('Clique le départ sur la carte.') : pts.length === 1 ? T('Clique maintenant l’arrivée.') : res ? '' : T('Calcul…'); };
        const run = async () => {
            res = null; upd(); if (pts.length < 2) return;
            const {R, why} = await getR(tool, padBox(boxOfPts(pts.map(p => p.ll)), .35, .04)); if (!R) { out.textContent = '⚠ ' + why; return; }
            res = Q().leastCostPath(R, pts[0].ll, pts[1].ll, {k: d.querySelector('[data-q2-horse]').checked ? 2 : 1});
            if (!res) { out.textContent = T('⚠ Pas de chemin : un des deux points est hors du relief.'); return; }
            res.names = pts.map(p => p.name || T('point'));
            out.textContent = T('{t} · {km} · {up} m de montée · à vol d’oiseau {s}', {t: fmtMin(res.minutes), km: fmtKm(res.km), up: fr(res.up, 0), s: fmtKm(res.straightKm)});
            S2.line = [res.pts.map(p => [p[0], p[1]]), [pts[0].ll, pts[1].ll]]; drawOver(tool);
            d.querySelector('[data-q2-pprof]').disabled = false; const k = d.querySelector('[data-q2-pkeep]'); if (k) k.disabled = false;
        };
        startClicks(tool, {snap: true}).onMap = ll => { if (pts.length >= 2) { pts = []; S2.line = null; } const nm = nameNear(tool, ll); pts.push({ll, name: nm}); S2.marks = pts.map((p, i) => ({ll: p.ll, kind: i ? 'end' : 'start', label: p.name || (i ? T('arrivée') : T('départ'))})); drawOver(tool); run(); };
        bindRelief(d, tool, ok => { okRelief = ok; upd(); if (ok && pts.length === 2) run(); });
        d.querySelector('[data-q2-horse]').addEventListener('change', run);
        d.querySelector('[data-q2-preset]').addEventListener('click', () => { pts = []; res = null; clearOver(tool); upd(); });
        d.querySelector('[data-q2-pprof]').addEventListener('click', () => { if (res) openProfile(tool, {coords: res.pts.map(p => [p[0], p[1]]), name: res.names.join(' → ')}); });
        d.querySelector('[data-q2-pkeep]')?.addEventListener('click', () => {
            if (!res || ro(tool)) return; const nm = res.names.join(' → ');
            const L1 = layer('source', {name: T('Chemin à pied — {n}', {n: nm}), source: null, data: FC([{type: 'Feature', geometry: {type: 'LineString', coordinates: res.pts.map(p => [p[0], p[1]])}, properties: {name: `${nm} · ${fmtMin(res.minutes)}`, minutes: Math.round(res.minutes), km: Math.round(res.km * 10) / 10, montee: res.up, descente: res.down}}]), style: {role: 'line', stroke: '#2f6bff', strokeWidth: 3, labels: true}, meta: {qgis2: {op: 'path'}}});
            const L2 = layer('source', {name: T('À vol d’oiseau — {n}', {n: nm}), source: null, data: FC([{type: 'Feature', geometry: {type: 'LineString', coordinates: [pts[0].ll, pts[1].ll]}, properties: {name: fmtKm(res.straightKm), km: Math.round(res.straightKm * 10) / 10}}]), style: {role: 'line', stroke: '#6b6b6b', strokeWidth: 1.2, dash: 'tirets', labels: false}, meta: {qgis2: {op: 'path-straight'}}});
            const s = tool.spec(); s.layers.push(L2, L1); tool.set(s); tool.select(L1.id); clearOver(tool); pts = []; upd();
            undoT(tool, T('Chemin ajouté : {t}, {km}', {t: fmtMin(res.minutes), km: fmtKm(res.km)}));
        });
        upd(); return d;
    }

    /* ═════════════ 👁 6. Ce qu'on voyait depuis un point ═════════════ */
    function openView(tool) {
        const S2 = st2(tool), d = dock(tool, T('👁 Ce qu’on voyait depuis un point'), `${reliefHtml(tool)}
            <div class="clo-row"><label class="sig-inl">${esc(T('Hauteur de l’œil'))} <select data-q2-vh><option value="1.6">${esc(T('1,6 m (à pied)'))}</option><option value="18" selected>${esc(T('18 m (clocher)'))}</option><option value="30">${esc(T('30 m (tour, château)'))}</option><option value="perso">${esc(T('Je choisis…'))}</option></select></label>
              <input type="number" data-q2-vhp min="0" max="500" step="0.5" value="10" hidden aria-label="${esc(T('Hauteur en mètres'))}">
              <label class="sig-inl">${esc(T('Portée'))} <select data-q2-vr>${[5, 10, 20, 30].map(k => `<option value="${k}"${k === 10 ? ' selected' : ''}>${k} km</option>`).join('')}</select></label></div>
            <p class="cl-mini">${esc(T('Clique le point de vue sur la carte (un clocher, une colline).'))}</p>
            <p class="sig-big" data-q2-vres aria-live="polite"></p>
            ${adv(`<label class="cl-chk"><input type="checkbox" data-q2-vrefr checked> ${esc(T('Rotondité de la Terre et réfraction de l’air'))}</label>${pc('plus juste au loin', 'presque rien à moins de 5 km')}
                <label class="sig-inl">${esc(T('Hauteur de ce qu’on regarde'))} <select data-q2-vt><option value="0">${esc(T('le sol'))}</option><option value="10">${esc(T('un toit (10 m)'))}</option><option value="30">${esc(T('un clocher au loin (30 m)'))}</option></select></label>`)}
            ${pc('magique pour une fiche de village', 'il faut le relief du coin (fichier .asc ou GeoTIFF, ou la carte du relief installée)')}
            <div class="clo-row"><span class="cl-sp"></span>${ro(tool) ? '' : `<button type="button" class="cl-tb cl-pri" data-q2-vkeep disabled>✓ ${esc(T('Garder sur la carte'))}</button>`}</div>`, {wide: true});
        const out = d.querySelector('[data-q2-vres]'); let obs = null, res = null, okRelief = false;
        const height = () => { const v = d.querySelector('[data-q2-vh]').value; return v === 'perso' ? clamp(d.querySelector('[data-q2-vhp]').value, 0, 500) : num(v, 1.6); };
        const run = async () => {
            res = null; if (!obs) { out.textContent = okRelief ? T('Clique le point de vue sur la carte.') : T('Le relief manque (voir plus haut).'); return; }
            const rk = num(d.querySelector('[data-q2-vr]').value, 10), dlat = rk / 110.574, dlon = rk / (111.32 * Math.cos(obs[1] * Math.PI / 180));
            out.textContent = T('Calcul…'); const {R, why} = await getR(tool, [obs[0] - dlon, obs[1] - dlat, obs[0] + dlon, obs[1] + dlat]); if (!R) { out.textContent = '⚠ ' + why; return; }
            const v = Q().viewshed(R, obs, {h: height(), range: rk, k: d.querySelector('[data-q2-vrefr]').checked ? .13 : 1, target: num(d.querySelector('[data-q2-vt]').value, 0)});
            if (!v) { out.textContent = T('⚠ Ce point est hors du relief.'); return; }
            const polys = Q().maskToPolys(R, v.mask, 1, {minCells: 1}); const km2 = polys.reduce((t, g) => t + S().geomAreaKm2(g), 0);
            res = {polys, km2, pct: v.total ? v.visible / v.total * 100 : 0, h: height(), rk, z: v.z};
            out.textContent = T('On voyait {p} % du terrain à moins de {r} km ({a}) · altitude du point : {z} m', {p: fr(res.pct, 0), r: rk, a: S().fmtArea(km2), z: fr(v.z, 0)});
            S2.polys = polys; drawOver(tool); const k = d.querySelector('[data-q2-vkeep]'); if (k) k.disabled = !polys.length;
        };
        startClicks(tool, {snap: true}).onMap = ll => { obs = ll; S2.marks = [{ll, kind: 'obs', label: nameNear(tool, ll) || T('point de vue')}]; drawOver(tool); run(); };
        bindRelief(d, tool, ok => { okRelief = ok; run(); });
        d.querySelector('[data-q2-vh]').addEventListener('change', e => { d.querySelector('[data-q2-vhp]').hidden = e.target.value !== 'perso'; run(); });
        ['[data-q2-vhp]', '[data-q2-vr]', '[data-q2-vrefr]', '[data-q2-vt]'].forEach(s => d.querySelector(s).addEventListener('change', run));
        d.querySelector('[data-q2-vkeep]')?.addEventListener('click', () => {
            if (!res || ro(tool)) return; const nm = S2.marks[0]?.label || T('point de vue');
            const g = res.polys.length === 1 ? res.polys[0] : {type: 'MultiPolygon', coordinates: res.polys.map(p => p.coordinates)};
            const L1 = layer('source', {name: T('Vu depuis {n} ({h} m, {r} km)', {n: nm, h: fr(res.h, 1), r: res.rk}), source: null, data: FC([{type: 'Feature', geometry: g, properties: {name: T('Vu depuis {n}', {n: nm}), part_visible: Math.round(res.pct), surface_ha: Math.round(res.km2 * 100)}}, {type: 'Feature', geometry: {type: 'Point', coordinates: obs}, properties: {name: nm, hauteur_m: res.h, altitude: Math.round(res.z)}}]), style: {role: 'land', fill: '#2f6bff', stroke: '#2f6bff', fillOpacity: .3, strokeWidth: .8, pointSize: 6, labels: true}, meta: {qgis2: {op: 'view'}}});
            const s = tool.spec(); s.layers.push(L1); tool.set(s); tool.select(L1.id); clearOver(tool); obs = null; res = null; run();
            undoT(tool, T('Zone vue ajoutée'));
        });
        return d;
    }

    /* ═════════════ 🖍 7. Tracer une couleur d'une vieille carte calée ═════════════ */
    const PIX = new Map(); // href → {data, w, h, f}
    async function pixelsOf(href, gw, gh) {
        const k = href.length > 200 ? href.slice(0, 100) + href.length + href.slice(-100) : href; if (PIX.has(k)) return PIX.get(k);
        const img = await loadImg(href), f = Math.max(1, Math.ceil(Math.max(gw, gh) / 1000)), w = Math.max(1, Math.round(gw / f)), h = Math.max(1, Math.round(gh / f));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, w, h);
        const r = {data: g.getImageData(0, 0, w, h).data, w, h, f}; PIX.set(k, r); if (PIX.size > 4) PIX.delete(PIX.keys().next().value); return r;
    }
    function openColor(tool, lid = '') {
        if (ro(tool)) { noEdit(); return null; }
        const imgs = tool.spec().layers.filter(L => L.type === 'image' && L.style?.href && Array.isArray(L.style?.georef?.m) && L.style.georef.w > 0);
        if (!imgs.length) { toast(T('Il faut une vieille carte calée : « ＋ Calque ▾ » → Image, puis 🧰 Outils → « 🗺 Caler une vieille carte scannée… ».')); return null; }
        lid = lid || (imgs.some(L => L.id === tool.sel?.()) ? tool.sel() : imgs[imgs.length - 1].id);
        const L0 = imgs.find(L => L.id === lid), G = L0.style.georef, others = tool.spec().layers.filter(L => L.type === 'source' && L.id !== lid);
        const d = dock(tool, T('🖍 Tracer une couleur d’une vieille carte'), `<div class="clo-row"><label class="sig-inl">${esc(T('Image calée'))} <select data-q2-clay>${opts(imgs, lid)}</select></label></div>
            <p class="cl-mini">${esc(T('Clique sur la carte une couleur de la vieille carte (une forêt, un pré, un étang).'))}</p>
            <div class="clo-row"><span class="sig-inl">${esc(T('Couleur cliquée'))} <span class="q2-swatch" data-q2-csw aria-hidden="true"></span><code data-q2-chex>—</code></span>
              <label class="sig-inl">${esc(T('Tolérance'))} <input type="range" min="0" max="60" value="20" data-q2-ctol aria-label="${esc(T('Tolérance'))}"><span data-q2-ctolv>20</span></label></div>
            <div class="clo-grid"><label>${esc(T('Nom du tracé'))}<input type="text" data-q2-cname maxlength="80" value="${esc(T('Forêts en {y}', {y: (L0.name.match(/1[5-9]\d\d/) || ['…'])[0]}))}"></label>
              <label>${esc(T('Comparer avec (aujourd’hui)'))}<select data-q2-ccmp><option value="">${esc(T('— rien —'))}</option>${opts(others, '')}</select></label></div>
            ${adv(`<label class="sig-inl">${esc(T('Retirer les morceaux de moins de (pixels)'))} <input type="number" data-q2-cmin min="1" max="5000" value="40"></label>${pc('moins de taches', 'les petits bois disparaissent aussi')}
                <label class="sig-inl">${esc(T('Lissage des bords'))} <input type="range" min="0" max="4" step="0.5" value="1" data-q2-csm aria-label="${esc(T('Lissage des bords'))}"></label>${pc('contours plus légers', 'moins fidèles')}`)}
            <p class="sig-big" data-q2-cres aria-live="polite"></p>
            ${pc('mesurer comment le paysage a changé', 'le résultat est à retoucher')}
            <div class="clo-row"><button type="button" class="cl-tb" data-q2-cedit disabled>✎ ${esc(T('Retoucher le tracé'))}</button><span class="cl-sp"></span><button type="button" class="cl-tb cl-pri" data-q2-cok disabled>✓ ${esc(T('Tracer sur la carte'))}</button></div>`, {wide: true});
        const out = d.querySelector('[data-q2-cres]'); let rgb = null, res = null, traced = '', tmr = 0;
        const imgPx = ll => { const m = G.m, det = m[0] * m[4] - m[1] * m[3], x = ll[0] - m[2], y = ll[1] - m[5]; return [(m[4] * x - m[1] * y) / det, (-m[3] * x + m[0] * y) / det]; };
        const compute = async () => {
            if (!rgb) return; out.textContent = T('Calcul…');
            const P = await pixelsOf(L0.style.href, G.w, G.h), tol = num(d.querySelector('[data-q2-ctol]').value, 20), minC = clamp(d.querySelector('[data-q2-cmin]').value, 1, 5000);
            const mk = Q().colorMask(P.data, P.w, P.h, rgb, tol, {minCells: Math.max(1, Math.round(minC / (P.f * P.f)))});
            const polys = Q().maskToGeo(mk, P.w, P.h, G.m, {f: P.f, tol: .3 + num(d.querySelector('[data-q2-csm]').value, 1) * .4, minCells: Math.max(1, Math.round(minC / (P.f * P.f)))});
            const km2 = polys.reduce((t, g) => t + S().geomAreaKm2(g), 0); res = {polys, km2};
            let txt = T('{n} morceau(x) · {a}', {n: polys.length, a: S().fmtArea(km2)});
            const cmp = d.querySelector('[data-q2-ccmp]').value; if (cmp && km2 > 0) { const B = await dataOfL(tool, cmp), kb = Q().areaOnImage(B, G.m.map((v, i) => v), G.w, G.h), pct = (kb - km2) / km2 * 100; res.cmp = {km2: kb, pct, name: lname(tool.spec().layers.find(x => x.id === cmp))};
                txt += ' · ' + T('« {n} » : {a} ({p} %)', {n: res.cmp.name, a: S().fmtArea(kb), p: (pct > 0 ? '+' : '') + fr(pct, 0)}); }
            out.textContent = txt; S2().polys = polys; drawOver(tool); d.querySelector('[data-q2-cok]').disabled = !polys.length;
        };
        const S2 = () => st2(tool);
        const later = () => { clearTimeout(tmr); tmr = setTimeout(compute, 180); };
        startClicks(tool).onMap = async ll => { try { const P = await pixelsOf(L0.style.href, G.w, G.h), [px, py] = imgPx(ll), x = Math.floor(px / P.f), y = Math.floor(py / P.f);
            if (x < 0 || y < 0 || x >= P.w || y >= P.h) { out.textContent = T('⚠ Clique sur l’image calée.'); return; }
            const i = (y * P.w + x) * 4; rgb = [P.data[i], P.data[i + 1], P.data[i + 2]]; const hx = Q().rgbHex(rgb); d.querySelector('[data-q2-csw]').style.background = hx; d.querySelector('[data-q2-chex]').textContent = hx; compute(); }
            catch (e) { out.textContent = '⚠ ' + (e.message || String(e)); } };
        d.querySelector('[data-q2-ctol]').addEventListener('input', e => { d.querySelector('[data-q2-ctolv]').textContent = e.target.value; later(); });
        ['[data-q2-cmin]', '[data-q2-csm]', '[data-q2-ccmp]'].forEach(s => d.querySelector(s).addEventListener('change', later));
        d.querySelector('[data-q2-clay]').addEventListener('change', e => openColor(tool, e.target.value));
        d.querySelector('[data-q2-cok]').addEventListener('click', () => {
            if (!res?.polys.length) return; const nm = d.querySelector('[data-q2-cname]').value.trim().slice(0, 80) || T('Tracé de la couleur'), hx = d.querySelector('[data-q2-chex]').textContent;
            const fs = res.polys.map((g, i) => ({type: 'Feature', geometry: g, properties: {name: `${nm} ${i + 1}`, surface_ha: Math.round(S().geomAreaKm2(g) * 1e4) / 100}}));
            const L = layer('source', {name: nm, source: null, data: FC(fs), style: {role: 'land', fill: hx, stroke: '#2f6bff', strokeWidth: 1.4, dash: 'tirets', fillOpacity: .35, labels: false}, meta: {drawn: true, qgis2: {op: 'trace', color: hx, ha: Math.round(res.km2 * 1e4) / 100, cmp: res.cmp ? {name: res.cmp.name, ha: Math.round(res.cmp.km2 * 1e4) / 100, pct: Math.round(res.cmp.pct)} : null}}});
            const s = tool.spec(); s.layers.push(L); tool.set(s); tool.select(L.id); traced = L.id; d.querySelector('[data-q2-cedit]').disabled = false; st2(tool).polys = null; drawOver(tool);
            undoT(tool, T('Tracé ajouté : {a}', {a: S().fmtArea(res.km2)}) + (res.cmp ? ` · ${(res.cmp.pct > 0 ? '+' : '') + fr(res.cmp.pct, 0)} %` : ''));
        });
        d.querySelector('[data-q2-cedit]').addEventListener('click', () => { if (!traced) return; tool.select(traced); U().openDraw(tool); });
        return d;
    }

    /* ═════════════ 📈 10. Profil du relief le long d'un trait ═════════════ */
    const lineLayers = tool => tool.spec().layers.filter(L => L.type === 'source' && (L.data?.features || tool.dataOf(L.id)?.features || []).some(f => /LineString/.test(f.geometry?.type || '')));
    const linesOf = fc => (fc?.features || []).flatMap((f, i) => { const g = f.geometry; const ls = g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : []; return ls.map((l, k) => ({l, name: String(f.properties?.name || `#${i + 1}`).slice(0, 60) + (ls.length > 1 ? ` (${k + 1})` : '')})); }).slice(0, 300);
    function openProfile(tool, given = null) {
        const S2 = st2(tool), list = lineLayers(tool);
        if (!given && !list.length) { toast(T('Aucun trait sur la carte : dessine-en un (✏), ajoute un fichier GPX, ou calcule un 🥾 chemin à pied.')); return null; }
        const lid0 = list.find(L => L.id === tool.sel?.())?.id || list[list.length - 1]?.id || '';
        const d = dock(tool, T('📈 Profil du relief le long d’un trait'), `${reliefHtml(tool)}
            ${given ? `<p class="cl-mini">${esc(given.name)}</p>` : `<div class="clo-row"><label class="sig-inl">${esc(T('Calque'))} <select data-q2-play>${opts(list, lid0)}</select></label><label class="sig-inl">${esc(T('Trait'))} <select data-q2-pline></select></label></div>`}
            <div class="q2-prof" data-q2-prof></div><p class="sig-big" data-q2-pst aria-live="polite"></p>
            <p class="cl-mini">${esc(T('Passe la souris sur le profil (ou touche-le) : le point se montre sur la carte.'))}</p>`, {wide: true});
        let lines = [], cur = null, out = [], okRelief = false;
        const fillLines = async () => { if (given) { lines = [{l: given.coords, name: given.name}]; return; } const lid = d.querySelector('[data-q2-play]').value, fc = await U().fcOf(tool, lid); lines = linesOf(fc);
            d.querySelector('[data-q2-pline]').innerHTML = lines.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join(''); };
        const draw = async () => {
            const box = d.querySelector('[data-q2-prof]'), st = d.querySelector('[data-q2-pst]'); box.innerHTML = ''; out = [];
            cur = lines[num(d.querySelector('[data-q2-pline]')?.value, 0)] || lines[0]; if (!cur) { st.textContent = T('Pas de trait dans ce calque.'); return; }
            if (!okRelief) { st.textContent = T('Le relief manque (voir plus haut).'); return; }
            const {R, why} = await getR(tool, padBox(boxOfPts(cur.l), .08, .01)); if (!R) { st.textContent = '⚠ ' + why; return; }
            out = Q().profileAlong(cur.l, R); const s = PA().stats(out);
            if (s.min === null) { st.textContent = T('⚠ Ce trait est hors du relief.'); return; }
            const W = 640, H = 230, fs = 13, txt = (x, y, t, o = {}) => `<text x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" font-size="${(o.size || fs).toFixed(1)}" text-anchor="${o.anchor || 'start'}" font-weight="${o.weight || 400}" fill="${o.fill || 'currentColor'}" dominant-baseline="middle">${esc(t)}</text>`;
            const svg = PA().svg([{t: {i: 0, color: '#2f6bff'}, out}], {x0: 54, y0: 24, pw: W - 66, ph: H - 60, fs, lw: 3, text: txt, title: T('Profil d’altitude'), fmt: v => fr(v, 1), attr: 'data-q2-profile', lineAttr: 'data-q2-pl', cursorAttr: 'data-q2-pc'});
            box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Profil d’altitude'))}" data-q2-psvg>${svg}<line data-q2-pcur x1="0" x2="0" y1="24" y2="${H - 36}" class="q2-pcur" hidden/></svg>`;
            st.textContent = T('{km} · D+ {up} m · D− {down} m · de {min} à {max} m', {km: fmtKm(s.km), up: fr(Math.round(s.up), 0), down: fr(Math.round(s.down), 0), min: fr(Math.round(s.min), 0), max: fr(Math.round(s.max), 0)});
            const sv = box.querySelector('svg'), ln = sv.querySelector('[data-q2-pcur]');
            const at = e => { const r = sv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, dd = (x - 54) / (W - 66) * s.km; if (dd < 0 || dd > s.km) return; let best = out[0]; for (const p of out) if (Math.abs(p.d - dd) < Math.abs(best.d - dd)) best = p;
                ln.setAttribute('x1', x.toFixed(1)); ln.setAttribute('x2', x.toFixed(1)); ln.hidden = false; S2.marks = [{ll: [best.lon, best.lat], kind: 'hover', label: `${fr(best.d, 2)} km · ${best.e === null ? '—' : fr(Math.round(best.e), 0) + ' m'}`}]; drawOver(tool); };
            sv.addEventListener('pointermove', at); sv.addEventListener('pointerdown', at);
            S2.line = [cur.l]; drawOver(tool);
        };
        bindRelief(d, tool, ok => { okRelief = ok; draw(); });
        d.querySelector('[data-q2-play]')?.addEventListener('change', async () => { await fillLines(); draw(); });
        d.querySelector('[data-q2-pline]')?.addEventListener('change', draw);
        fillLines().then(draw);
        return d;
    }

    /* ═════════════ 🔢 11. Tableau des distances ═════════════ */
    const MAXD = 60;
    function openDist(tool) {
        const all = dataLayers(tool); if (!all.length) { toast(T('Aucun calque de données sur la carte.')); return null; }
        const lid0 = (all.find(L => L.id === tool.sel?.()) || all.find(L => L.type === 'points') || all[all.length - 1]).id;
        const d = dock(tool, T('🔢 Tableau des distances'), `<div class="clo-row"><label class="sig-inl">${esc(T('Calque'))} <select data-q2-dlay>${opts(all, lid0)}</select></label>
              <label class="sig-inl">${esc(T('Mesure'))} <select data-q2-dmode><option value="vol">${esc(T('À vol d’oiseau (km)'))}</option><option value="chemin">${esc(T('Chemin (× 1,3), à pied à 5 km/h'))}</option><option value="tobler">${esc(T('À pied avec le relief (Tobler)'))}</option></select></label></div>
            <div data-q2-drel>${reliefHtml(tool)}</div>
            <div data-q2-dpick></div>
            <div class="q2-scroll" data-q2-dtab></div><p class="cl-mini" data-q2-dmsg aria-live="polite"></p>
            <p class="cl-mini">${esc(T('Clique un nom en haut d’une colonne pour ranger les lignes du plus près au plus loin de ce lieu. En gras : le plus proche de chaque lieu.'))}</p>
            <div class="clo-row"><span class="cl-sp"></span><button type="button" class="cl-tb" data-q2-dcsv>⤓ ${esc(T('Exporter en CSV'))}</button><button type="button" class="cl-tb" data-q2-dxlsx>⤓ Excel (.xlsx)</button></div>`, {wide: true});
        let pts = [], chosen = new Set(), res = null, order = null, okRelief = false;
        const msg = t => { d.querySelector('[data-q2-dmsg]').textContent = t; };
        const load = async () => {
            const fc = await dataOfL(tool, d.querySelector('[data-q2-dlay]').value), seen = new Map();
            pts = []; fc.features.forEach((f, i) => { const c = Q().pointOf(f); if (!c || !Number.isFinite(c[0])) return; const p = f.properties || {}; let nm = String(p.place || p.name || p.nom || `#${i + 1}`).slice(0, 60); const k = `${c[0].toFixed(5)},${c[1].toFixed(5)}`; if (seen.has(k)) return; seen.set(k, 1); pts.push({name: nm, lon: c[0], lat: c[1]}); });
            chosen = new Set(pts.slice(0, MAXD).map((_, i) => i)); order = null;
            const pick = d.querySelector('[data-q2-dpick]');
            pick.innerHTML = pts.length > MAXD ? `<p class="cl-mini is-bad">${esc(T('Ce calque a {n} lieux : le tableau en montre {m} au plus (sinon il serait illisible et lent). Choisis-les :', {n: pts.length, m: MAXD}))}</p><div class="q2-dpick">${pts.map((p, i) => `<label class="cl-chk"><input type="checkbox" data-q2-dp="${i}"${chosen.has(i) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>` : '';
            run();
        };
        const run = async () => {
            const mode = d.querySelector('[data-q2-dmode]').value, list = pts.filter((_, i) => chosen.has(i));
            res = null; const tab = d.querySelector('[data-q2-dtab]');
            if (list.length < 2) { tab.innerHTML = ''; msg(T('Il faut au moins deux lieux.')); return; }
            let R = null; if (mode === 'tobler') { if (!okRelief) { tab.innerHTML = ''; msg(T('Le relief manque (voir plus haut).')); return; } msg(T('Calcul…')); const g = await getR(tool, padBox(boxOfPts(list.map(p => [p.lon, p.lat])), .15, .03)); R = g.R; if (!R) { tab.innerHTML = ''; msg('⚠ ' + g.why); return; } }
            res = Q().distMatrix(list, {mode, R}); msg(mode === 'tobler' ? T('Temps de marche selon la pente (loi de Tobler), sur la grille du relief.') : mode === 'chemin' ? T('Comme « 🚶 Distances entre les lieux » des enquêtes : à vol d’oiseau × 1,3, à 5 km/h.') : '');
            show();
        };
        const cellTxt = (i, j) => { if (i === j) return '·'; const v = res.M[i][j]; return res.unit === 'min' ? fmtMin(v) : res.minutes ? `${fmtKm(v)} · ${fmtMin(res.minutes[i][j])}` : fmtKm(v); };
        const show = () => {
            const n = res.names.length, rows = order === null ? [...Array(n).keys()] : [...Array(n).keys()].sort((a, b) => (res.M[a][order] || 0) - (res.M[b][order] || 0));
            d.querySelector('[data-q2-dtab]').innerHTML = `<table class="q2-tab q2-dist"><thead><tr><th scope="col"></th>${res.names.map((nm, j) => `<th scope="col"><button type="button" class="q2-th${order === j ? ' is-on' : ''}" data-q2-dsort="${j}" title="${esc(nm)}">${esc(nm.slice(0, 18))}</button></th>`).join('')}</tr></thead>
                <tbody>${rows.map(i => `<tr><th scope="row">${esc(res.names[i].slice(0, 24))}</th>${res.names.map((_, j) => `<td class="${res.nearest[i] === j ? 'is-near' : ''}">${esc(cellTxt(i, j))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        };
        const matrix = () => [['', ...res.names], ...res.names.map((nm, i) => [nm, ...res.names.map((_, j) => (i === j ? '' : res.unit === 'min' ? Math.round(res.M[i][j]) : Math.round(res.M[i][j] * 100) / 100))])];
        const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };
        const base = () => `distances-${String(lname(tool.spec().layers.find(L => L.id === d.querySelector('[data-q2-dlay]').value))).replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}`;
        d.addEventListener('click', async e => {
            const b = e.target.closest('[data-q2-dsort]'); if (b && res) { const j = Number(b.dataset.q2Dsort); order = order === j ? null : j; show(); return; }
            const SH = root.LCNDA_SHEET;
            if (e.target.closest('[data-q2-dcsv]') && res) { const unit = res.unit === 'min' ? T('minutes') : 'km', m = matrix(); m[0][0] = unit; save(new Blob([SH?.toCSV ? SH.toCSV(m) : m.map(r => r.join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'}), `${base()}.csv`); }
            if (e.target.closest('[data-q2-dxlsx]') && res) { if (!SH?.toXlsx) { toast(T('Le tableur de l’app n’est pas chargé.'), 'error'); return; } const wb = SH.newWorkbook(); wb.sheets[0].name = SH.cleanSheetName ? SH.cleanSheetName(T('Distances'), []) : 'Distances'; const m = matrix(); m[0][0] = res.unit === 'min' ? T('minutes') : 'km'; wb.sheets[0].cells = SH.rowsToCells(m.map(r => r.map(v => (typeof v === 'string' ? String(v).replace(/^[=+\-@]/, "'$&") : v)))); save(await SH.toXlsx(wb), `${base()}.xlsx`); }
        });
        d.addEventListener('change', e => { const c = e.target.closest('[data-q2-dp]'); if (!c) return; const i = Number(c.dataset.q2Dp); if (c.checked && chosen.size >= MAXD) { c.checked = false; msg(T('{m} lieux au plus : décoche d’abord un lieu.', {m: MAXD})); return; } if (c.checked) chosen.add(i); else chosen.delete(i); run(); });
        d.querySelector('[data-q2-dlay]').addEventListener('change', load);
        d.querySelector('[data-q2-dmode]').addEventListener('change', run);
        bindRelief(d, tool, ok => { okRelief = ok; const o = d.querySelector('[data-q2-dmode] option[value=tobler]'); o.disabled = !ok; if (!ok && d.querySelector('[data-q2-dmode]').value === 'tobler') d.querySelector('[data-q2-dmode]').value = 'vol'; o.textContent = ok ? T('À pied avec le relief (Tobler)') : T('À pied avec le relief (Tobler) — il faut le relief'); if (pts.length) run(); });
        // le relief se choisit ici même quand « à pied avec le relief » est grisé (la ligne du relief reste montrée)
        load(); return d;
    }

    /* ═════════════ 🕸 9. Écarter les points superposés au clic ═════════════ */
    const spiderOn = tool => tool.spec().qgis2?.spider !== false;
    /** la couronne reste tant que la vue et les calques ne changent pas (un simple redessin ne la ferme pas) */
    const spiderKey = tool => { const s = tool.spec(); return JSON.stringify([s.view.bbox, s.view.width, s.view.height, s.layers.map(L => [L.id, L.visible !== false])]); };
    function spiderAt(tool, e) {
        const S2 = st2(tool); if (U().state(tool).mode) return false;
        const it = e.target.closest?.('[data-q2-sp]'); if (it && S2.spider) { S2.spider.sel = Number(it.dataset.q2Sp); drawOver(tool); return true; }
        if (!spiderOn(tool) || !e.target.closest('[data-cl-map]')) { if (S2.spider) { S2.spider = null; drawOver(tool); } return false; }
        const xy = svgPt(tool, e); if (!xy) return false; const P = prOf(tool), near = [];
        const s = tool.spec();
        for (const L of s.layers) { if (L.visible === false || !['points', 'source'].includes(L.type)) continue; let fc = tool.dataOf(L.id); if (!fc) continue;
            for (const fn of C().hooks?.filter || []) { try { const r = fn(fc, L, {spec: s, tool, dataOf: tool.dataOf}); if (r && Array.isArray(r.features)) fc = r; } catch (_) {} }
            const col = L.style?.color || L.style?.fill || s.theme?.acc || '#d7301f';
            for (const f of fc.features) { if (f.geometry?.type !== 'Point') continue; const c = f.geometry.coordinates, q = P.p(c[0], c[1]); if (Math.abs(q[0] - xy[0]) < Q().SPIDER_NEAR && Math.abs(q[1] - xy[1]) < Q().SPIDER_NEAR) { const p = f.properties || {};
                const label = [p.person, p.label || p.name, p._dateText || p.year || p._year, p.place].filter((v, i, a) => v && a.indexOf(v) === i).join(' · ').slice(0, 140) || T('Point');
                near.push({q, label, tip: label, color: /^#[0-9a-f]{6}$/i.test(col) ? col : '#d7301f'}); if (near.length >= 60) break; } } }
        if (near.length < 2) { if (S2.spider) { S2.spider = null; drawOver(tool); } return false; }
        const x0 = near.reduce((t, n) => t + n.q[0], 0) / near.length, y0 = near.reduce((t, n) => t + n.q[1], 0) / near.length, ring = Q().spiderRing(near.length, x0, y0);
        S2.spider = {key: spiderKey(tool), x0, y0, sel: null, items: near.map((n, i) => ({...n, x: ring[i][0], y: ring[i][1]}))}; drawOver(tool); return true;
    }
    function bindSpider(tool) {
        if (tool.el.dataset.q2Spider) return; tool.el.dataset.q2Spider = '1'; let down = null;
        tool.el.addEventListener('pointerdown', e => {
            // un point de la couronne : choisi tout de suite (le moteur ne commence pas de glisser, la carte n'est pas redessinée sous le doigt)
            if (U().state(tool).mode) { down = null; return; } // un mode d’un autre outil (table, dessin…) : la couronne ne s’en mêle pas
            const it = e.target.closest?.('[data-q2-sp]'), S2 = st2(tool); if (it && S2.spider) { e.stopPropagation(); e.preventDefault(); S2.spider.sel = Number(it.dataset.q2Sp); down = null; drawOver(tool); return; }
            down = e.target.closest?.('[data-cl-map]') ? [e.clientX, e.clientY] : null; }, true);
        tool.el.addEventListener('click', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; if (spiderAt(tool, e)) e.stopPropagation(); }, true);
        tool.el.addEventListener('keydown', e => { const it = e.target.closest?.('[data-q2-sp]'); if (it && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const S2 = st2(tool); if (S2.spider) { S2.spider.sel = Number(it.dataset.q2Sp); drawOver(tool); } } });
    }
    function toggleSpider(tool) {
        if (ro(tool)) { toast(spiderOn(tool) ? T('🕸 Les points superposés s’écartent au clic.') : T('🕸 Écarter les points : arrêté sur cette carte.')); return; }
        const s = tool.spec(), on = !spiderOn(tool); s.qgis2 = {...(s.qgis2 || {}), spider: on}; tool.set(s);
        undoT(tool, on ? T('🕸 Les points superposés s’écartent au clic.') : T('🕸 Écarter les points : arrêté sur cette carte.'));
    }

    /* ═════════════ 🧪 8. Suite d'outils rejouable ═════════════ */
    const mySuites = () => { const v = readPref().suites; return Array.isArray(v) ? v.map(x => { try { return Q().validateSuite(x); } catch (_) { return null; } }).filter(Boolean) : []; };
    const saveSuites = list => { const p = readPref(); p.suites = list.slice(-20); writePref(p); };
    const pubSteps = steps => steps.map(s => { const o = {...s}; delete o._lid; return o; });
    /** rejouer une suite : chaque étape est une étape ↶ ; tg = {kind: 'same'|'branch'|'family'|'layer'|'village', …} */
    async function replay(tool, suite, tg = {kind: 'same'}) {
        const sv = Q().validateSuite(suite); let made = 0;
        // sans source en tête : le calque choisi (« un calque de la carte »), sinon le calque sélectionné
        let input = tg.kind === 'layer' ? tg.lid : sv.steps[0].k !== 'source' ? (tool.sel?.() || null) : null;
        if (input && !tool.spec().layers.some(L => L.id === input)) input = null;
        const zonesByName = (s, ref) => s.layers.find(L => (L.name === ref.name || lname(L) === ref.name) && L.id !== input) || null;
        const inputData = async () => { if (!input) throw new Error(T('Rien à quoi appliquer l’étape : la suite commence par une source.')); return dataOfL(tool, input); };
        for (const st of sv.steps) {
            const s = tool.spec();
            if (st.k === 'source') {
                if (tg.kind === 'layer') { if (!s.layers.some(L => L.id === tg.lid)) throw new Error(T('Calque introuvable.')); input = tg.lid; continue; }
                if (!Object.prototype.hasOwnProperty.call(C().sources, st.source)) throw new Error(T('Source introuvable : {s}', {s: st.source}));
                const params = clone(st.params); let suffix = '';
                if (tg.kind === 'branch') { params.branch = Number(tg.branch) || 0; suffix = tg.label || ''; }
                if (tg.kind === 'family') { params.families = [String(tg.family).trim().slice(0, 60)]; suffix = String(tg.family).trim(); }
                const L = layer(st.type, {source: st.source, params, name: `${st.name || lname({source: st.source})}${suffix ? ' — ' + suffix : ''}`.slice(0, 80), style: {}});
                if (tg.kind === 'village') { const pl = await O().resolvePlace(tg.place, s), km = clamp(tg.km, .5, 200); const Z = layer('source', {name: T('À moins de {km} km de {p}', {km: fr(km, 1), p: pl.name}), source: null, data: FC([{type: 'Feature', geometry: O().circle([pl.lon, pl.lat], km), properties: {name: pl.name}}]), style: {role: 'land', fillOpacity: .06, strokeWidth: 1, dash: 'tirets', labels: false}});
                    s.layers.push(Z); L.clip = {zone: Z.id, keep: 'inside'}; L.name = `${L.name} — ${pl.name}`.slice(0, 80); }
                s.layers.push(L); tool.set(s); input = L.id; made++; await tool.load(input).catch(() => null); continue;
            }
            const L = s.layers.find(x => x.id === input);
            if (st.k === 'filter') { if (!L) throw new Error(T('Rien à quoi appliquer l’étape : la suite commence par une source.')); L.style = {...L.style, rules: [...(Array.isArray(L.style?.rules) ? L.style.rules : []), {when: st.keep ? `non (${st.expr})` : st.expr, hide: true}]}; tool.set(s); made++; continue; }
            if (st.k === 'rules') { if (!L) throw new Error(T('Rien à quoi appliquer l’étape : la suite commence par une source.')); L.style = {...L.style, rules: [...(Array.isArray(L.style?.rules) ? L.style.rules : []).filter(r => r.hide), ...st.rules]}; tool.set(s); made++; continue; }
            if (st.k === 'join') { const Z = zonesByName(s, st.zones); if (!L || !Z) throw new Error(T('Calque de zones introuvable : « {n} »', {n: st.zones.name})); L.qjoin = [...(L.qjoin || []).filter(j => j.as !== st.as), {zones: Z.id, field: st.field, as: st.as}]; tool.set(s); made++; continue; }
            if (st.k === 'count') {
                const Z = zonesByName(s, st.zones); if (!Z) throw new Error(T('Calque de zones introuvable : « {n} »', {n: st.zones.name}));
                const Zd = await U().fcOf(tool, Z.id), P = await inputData(), res = S().pointsInZones(Zd, P, {field: st.field, cat: st.cat});
                const feats = Zd.features.map((z, i) => ({...z, properties: {...z.properties, n: res[i].n}}));
                const N = layer('source', {name: T('Comptes — {a} dans {b}', {a: lname(L), b: lname(Z)}), source: null, data: FC(feats), style: {role: 'land', strokeWidth: .6, labels: true, fillOpacity: .8, ...(st.color ? {rules: U().classRules(feats.map(z => z.properties.n), 'n')} : {})}});
                const s2 = tool.spec(); s2.layers.push(N); tool.set(s2); made++; continue;
            }
            if (st.k === 'buffer') {
                const of = st.of ? zonesByName(s, st.of) : null; const src = of ? await dataOfL(tool, of.id) : await inputData(), pts = of ? await inputData() : null;
                const r = await Q().bufferAsync(src, st.km, {dissolve: st.dissolve, points: pts, name: T('Tampon')}); const color = st.color || '#2f6bff';
                const B = layer('source', {name: T('Tampon {km} km — {n}', {km: fr(st.km, 2), n: of ? lname(of) : lname(L)}), source: null, data: r.fc, style: {role: 'land', fill: color, stroke: color, fillOpacity: .2, strokeWidth: 1.2, labels: false}, meta: {qgis2: {op: 'buffer', km: st.km, dissolve: st.dissolve, count: !!pts, ...(of ? {of: of.name} : {})}}});
                const s2 = tool.spec(); s2.layers.push(B); tool.set(s2); made++; continue;
            }
        }
        return made;
    }
    function openSuite(tool) {
        const S2 = st2(tool), R0 = ro(tool);
        const d = dock(tool, T('🧪 Suite d’outils rejouable'), `${R0 ? '' : `<div class="clo-row"><button type="button" class="cl-tb" data-q2-rec aria-pressed="false">● ${esc(T('Enregistrer ce que je fais'))}</button><span class="cl-mini" data-q2-recst aria-live="polite"></span></div>`}
            <ol class="q2-steps" data-q2-steps></ol>
            ${R0 ? '' : `<div class="clo-row"><input type="text" data-q2-sname maxlength="60" placeholder="${esc(T('Nom de la suite (ex. : naissances par canton)'))}" aria-label="${esc(T('Nom de la suite'))}"><button type="button" class="cl-tb" data-q2-ssave>💾 ${esc(T('Garder la suite'))}</button></div>
            <div class="clo-row q2-replay"><label class="sig-inl">${esc(T('Rejouer sur'))} <select data-q2-tgt><option value="same">${esc(T('la même source'))}</option><option value="branch">${esc(T('une autre branche'))}</option><option value="family">${esc(T('un autre nom de famille'))}</option><option value="layer">${esc(T('un calque de la carte'))}</option><option value="village">${esc(T('autour d’un autre village'))}</option></select></label>
              <span data-q2-tgx></span><button type="button" class="cl-tb cl-pri" data-q2-play>▶ ${esc(T('Rejouer'))}</button></div>`}
            <h5 class="q2-h">${esc(T('Mes suites'))}</h5><ul class="q2-slist" data-q2-slist></ul>
            ${R0 ? '' : `<div class="clo-row"><label class="cl-tb clo-pick">⤒ ${esc(T('Importer une suite (.json)'))}<input type="file" data-q2-simp accept=".json,application/json" hidden></label></div>`}
            <p class="cl-mini" data-q2-smsg aria-live="polite"></p>
            ${pc('gros gain de temps pour les passionnés', 'le plus long à comprendre')}
            <p class="cl-mini">${esc(T('Étapes reconnues : 🌳 une source de données, ❓ une question (ne garder que…), 🎨 des couleurs par règles, 🧮 un compte dans des zones (et ses couleurs), ⭕ un tampon, 🏷 une jointure par lieu. Les zones sont retrouvées par le nom de leur calque.'))}</p>`, {wide: true, onClose: () => { if (S2.rec) S2.rec.on = false; }});
        let steps = S2.rec?.steps ? S2.rec.steps : [];
        const msg = t => { d.querySelector('[data-q2-smsg]').textContent = t; };
        const drawSteps = () => { d.querySelector('[data-q2-steps]').innerHTML = steps.length ? steps.map((s, i) => `<li><span>${esc(Q().stepLabel(s))}</span>${R0 ? '' : `<span class="q2-sbtn"><button type="button" class="cl-ib" data-q2-sup="${i}" aria-label="${esc(T('Monter'))}"${i ? '' : ' disabled'}>↑</button><button type="button" class="cl-ib" data-q2-sdown="${i}" aria-label="${esc(T('Descendre'))}"${i < steps.length - 1 ? '' : ' disabled'}>↓</button><button type="button" class="cl-ib" data-q2-sdel="${i}" aria-label="${esc(T('Retirer l’étape'))}">×</button></span>`}</li>`).join('') : `<li class="is-empty">${esc(T('Aucune étape : appuie sur « ● Enregistrer », puis fais tes outils sur la carte ; ou choisis une suite gardée.'))}</li>`; };
        const drawList = () => { const L = mySuites(), inMap = (tool.spec().qgis2?.suites || []).filter(x => { try { Q().validateSuite(x); return true; } catch (_) { return false; } });
            const all = [...L.map((x, i) => ({x, i, where: 'pref'})), ...inMap.filter(m => !L.some(x => x.name === m.name)).map((x, i) => ({x, i, where: 'spec'}))];
            d.querySelector('[data-q2-slist]').innerHTML = all.length ? all.map(({x, i, where}) => `<li><button type="button" class="cl-tb" data-q2-sload="${where}:${i}">🧪 ${esc(x.name)}</button><span class="cl-mini">${esc(T('{n} étape(s)', {n: x.steps.length}))}${where === 'spec' ? ' · ' + esc(T('dans cette carte')) : ''}</span><button type="button" class="cl-ib" data-q2-sexp="${where}:${i}" aria-label="${esc(T('Exporter « {n} »', {n: x.name}))}">⤓</button>${R0 || where !== 'pref' ? '' : `<button type="button" class="cl-ib" data-q2-sdrop="${i}" aria-label="${esc(T('Retirer « {n} »', {n: x.name}))}">×</button>`}</li>`).join('') : `<li class="is-empty">${esc(T('Aucune suite gardée.'))}</li>`;
            d._all = all; };
        const tgx = async () => { const k = d.querySelector('[data-q2-tgt]')?.value, box = d.querySelector('[data-q2-tgx]'); if (!box) return;
            if (k === 'branch') { let br = []; try { const r = await A().api('branches'); br = (r.branches || []).map(b => [Number(b.id), b.name || b.root_name || `#${b.id}`]); } catch (_) {} box.innerHTML = br.length ? `<select data-q2-tbr aria-label="${esc(T('Branche'))}">${br.map(([id, nm]) => `<option value="${id}">${esc(nm)}</option>`).join('')}</select>` : `<span class="cl-mini">${esc(T('Aucune branche enregistrée.'))}</span>`; }
            else if (k === 'family') box.innerHTML = `<input type="text" data-q2-tfam maxlength="60" placeholder="${esc(T('ex. : LACOMBE'))}" aria-label="${esc(T('Nom de famille'))}">`;
            else if (k === 'layer') box.innerHTML = `<select data-q2-tlay aria-label="${esc(T('Calque'))}">${opts(dataLayers(tool), tool.sel?.())}</select>`;
            else if (k === 'village') box.innerHTML = `<input type="text" data-q2-tpl maxlength="80" placeholder="${esc(T('un lieu, ex. : Valombre'))}" aria-label="${esc(T('Village'))}"> <input type="number" data-q2-tkm min="0.5" max="200" step="0.5" value="10" aria-label="${esc(T('km autour'))}"> km`;
            else box.innerHTML = ''; };
        if (!R0) {
            const recB = d.querySelector('[data-q2-rec]'), recSt = d.querySelector('[data-q2-recst]');
            const setRec = on => { S2.rec = on ? {on: true, steps, last: tool.spec()} : {...(S2.rec || {}), on: false, steps}; recB.setAttribute('aria-pressed', String(on)); recB.textContent = on ? `■ ${T('Arrêter l’enregistrement')}` : `● ${T('Enregistrer ce que je fais')}`; recSt.textContent = on ? T('J’enregistre : chaque outil passé sur la carte devient une étape.') : ''; };
            recB.addEventListener('click', () => setRec(!(S2.rec?.on)));
            S2.onRec = () => { steps = S2.rec.steps; drawSteps(); };
            d.querySelector('[data-q2-tgt]').addEventListener('change', tgx);
            d.querySelector('[data-q2-ssave]').addEventListener('click', () => {
                if (!steps.length) { msg(T('Aucune étape à garder.')); return; } const name = d.querySelector('[data-q2-sname]').value.trim().slice(0, 60) || T('Ma suite');
                let sv; try { sv = Q().validateSuite({v: 1, name, steps: pubSteps(steps), at: new Date().toISOString().slice(0, 10)}); } catch (e) { msg(e.message); return; }
                const old = mySuites(); saveSuites([...old.filter(x => x.name !== name), sv]);
                const s = tool.spec(); s.qgis2 = {...(s.qgis2 || {}), suites: [...((s.qgis2?.suites) || []).filter(x => x?.name !== name), sv].slice(-10)}; tool.set(s);
                drawList(); undoT(tool, T('Suite « {n} » gardée ({k} étapes)', {n: name, k: sv.steps.length}));
            });
            d.querySelector('[data-q2-play]').addEventListener('click', async e => {
                if (!steps.length) { msg(T('Aucune étape à rejouer.')); return; } const k = d.querySelector('[data-q2-tgt]').value, tg = {kind: k};
                if (k === 'branch') { const s = d.querySelector('[data-q2-tbr]'); if (!s) { msg(T('Aucune branche enregistrée.')); return; } tg.branch = Number(s.value); tg.label = s.selectedOptions[0]?.textContent || ''; }
                if (k === 'family') { tg.family = d.querySelector('[data-q2-tfam]')?.value || ''; if (!tg.family.trim()) { msg(T('Écris un nom de famille.')); return; } }
                if (k === 'layer') tg.lid = d.querySelector('[data-q2-tlay]')?.value;
                if (k === 'village') { tg.place = d.querySelector('[data-q2-tpl]')?.value || ''; tg.km = num(d.querySelector('[data-q2-tkm]')?.value, 10); if (!tg.place.trim()) { msg(T('Écris un lieu.')); return; } }
                const b = e.currentTarget; b.disabled = true; const wasRec = S2.rec?.on; if (S2.rec) S2.rec.on = false; msg(T('Je rejoue…'));
                try { const n = await replay(tool, {v: 1, name: 'x', steps: pubSteps(steps)}, tg); msg(''); undoT(tool, T('Suite rejouée : {n} étape(s) (↶ pour les défaire une à une)', {n})); }
                catch (err) { msg('⚠ ' + (err.message || String(err))); } finally { b.disabled = false; if (S2.rec && wasRec) { S2.rec.on = true; S2.rec.last = tool.spec(); } }
            });
            d.querySelector('[data-q2-simp]').addEventListener('change', async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
                try { if (f.size > 100000) throw new Error(T('Fichier trop gros ({n} Mo au plus).', {n: 0.1})); const sv = Q().validateSuite(await f.text()); saveSuites([...mySuites().filter(x => x.name !== sv.name), sv]); steps = sv.steps; if (S2.rec) S2.rec.steps = steps; drawSteps(); drawList(); msg(T('Suite « {n} » importée ({k} étapes), vérifiée.', {n: sv.name, k: sv.steps.length})); }
                catch (err) { msg('⚠ ' + (err.message || String(err))); } });
        }
        d.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return; const ds = b.dataset;
            const move = (i, j) => { if (j < 0 || j >= steps.length) return; [steps[i], steps[j]] = [steps[j], steps[i]]; drawSteps(); };
            if (ds.q2Sup != null) move(Number(ds.q2Sup), Number(ds.q2Sup) - 1);
            if (ds.q2Sdown != null) move(Number(ds.q2Sdown), Number(ds.q2Sdown) + 1);
            if (ds.q2Sdel != null) { steps.splice(Number(ds.q2Sdel), 1); drawSteps(); }
            const pick = v => { const [w, i] = String(v).split(':'); return (d._all || []).find(x => x.where === w && x.i === Number(i))?.x || null; };
            if (ds.q2Sload) { const x = pick(ds.q2Sload); if (x) { steps = clone(x.steps); if (S2.rec) S2.rec.steps = steps; else S2.rec = {on: false, steps}; const nm = d.querySelector('[data-q2-sname]'); if (nm) nm.value = x.name; drawSteps(); msg(T('Suite « {n} » prête à rejouer.', {n: x.name})); } }
            if (ds.q2Sexp) { const x = pick(ds.q2Sexp); if (x) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({...x, kind: 'lcnda-suite'}, null, 1)], {type: 'application/json'})); a.download = `suite-${x.name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); } }
            if (ds.q2Sdrop != null && !R0) { const old = mySuites(), x = old[Number(ds.q2Sdrop)]; if (!x) return; saveSuites(old.filter((_, i) => i !== Number(ds.q2Sdrop))); drawList();
                if (A().undoToast) A().undoToast(T('Suite « {n} » retirée', {n: x.name}), {undo: () => { saveSuites(old); drawList(); }}); else toast(T('Suite « {n} » retirée', {n: x.name})); }
        });
        drawSteps(); drawList(); return d;
    }
    /** l'enregistreur : à chaque dessin, ce qui a changé devient des étapes */
    function recTick(tool) {
        const S2 = st2(tool), R = S2.rec; if (!R?.on) return; const now = tool.spec();
        const add = Q().diffSteps(R.last, now, tool.dataOf);
        // une source dont on a changé les réglages juste après (branche, période…) : l'étape suit
        (now.layers || []).forEach(L => { const P = (R.last.layers || []).find(x => x.id === L.id); if (!P || !L.source || JSON.stringify(P.params || {}) === JSON.stringify(L.params || {})) return; const st = R.steps.find(s => s.k === 'source' && s._lid === L.id); if (st) { st.params = clone(L.params || {}); S2.onRec?.(); } });
        if (add.length) { add.forEach(s => { if (s.k === 'source') { const L = now.layers.find(x => x.source === s.source && !(R.last.layers || []).some(p => p.id === x.id)); if (L) s._lid = L.id; } }); R.steps.push(...add); R.steps.splice(0, Math.max(0, R.steps.length - Q().SUITE.steps)); S2.onRec?.(); }
        R.last = now;
    }

    /* ═════════════ ⚙️ Réglages avancés ▸ (dans 🧰 Outils) ═════════════ */
    function advMenu(tool) {
        const btn = tool.el.querySelector('[data-cl-cmd="tools"]'), items = [{icon: '🧪', label: T('Suite d’outils rejouable…'), help: T('enregistrer des étapes, les rejouer sur une autre branche ou un autre village'), run: () => openSuite(tool)}, ...(ext.carteCalculs?.advItems?.(tool) || [])]; // 🔗 modeleur, ⌨️ petits programmes : heritage-carte-calculs.js
        if (UI().menuAt && btn) UI().menuAt(btn, items, {title: T('⚙️ Réglages avancés ▸')}); else openSuite(tool);
    }

    /* ═════════════ enregistrements auprès du moteur ═════════════ */
    const TOOLS = [
        ['q2-buffer', '⭕', 'Tampon autour d’un trait ou d’une zone…', 'rivière, route, frontière ; les points dedans', t => openBuffer(t)],
        ['q2-join', '🏷', 'Le nom de la zone où tombe chaque point…', 'une colonne de plus : paroisse, canton…', t => openJoin(t)],
        ['q2-crs', '🧭', 'Système de coordonnées d’un calque…', 'Lambert II étendu, zones I à IV, UTM : la carte se replace', t => openCrs(t)],
        ['q2-warp', '🗺', 'Calage souple d’une vieille carte…', 'polynôme ou plaque mince, écart en mètres', t => openWarp(t)],
        ['q2-path', '🥾', 'Chemin le plus facile à pied…', 'selon la pente : temps, distance, montée', t => openPath(t)],
        ['q2-view', '👁', 'Ce qu’on voyait depuis un point…', 'depuis un clocher, une colline', t => openView(t)],
        ['q2-color', '🖍', 'Tracer une couleur d’une vieille carte…', 'forêts, prés, étangs : surfaces et évolution', t => openColor(t)],
        ['q2-profile', '📈', 'Profil du relief le long d’un trait…', 'altitudes, D+ et D−', t => openProfile(t)],
        ['q2-dist', '🔢', 'Tableau des distances…', 'entre tous les lieux d’un calque', t => openDist(t)],
        ['q2-spider', '🕸', 'Écarter les points superposés au clic', 'plusieurs actes au même village s’écartent en couronne', t => toggleSpider(t)],
        ['q2-adv', '⚙️', 'Réglages avancés ▸', 'suite d’outils rejouable', t => advMenu(t)],
    ];
    function install() {
        const CL = C(); if (!CL?.addHook || !U()?.dock || !Q() || install.done) return !!install.done; install.done = true;
        TOOLS.forEach(([k, icon, label, hint, fn]) => CL.registerTool(k, {label, icon, hint, run: (spec, {tool}) => { if (tool) fn(tool); return null; }}));
        CL.addHook('panel', crsPanel);
        CL.addHook('draw', tool => { try { recTick(tool); } catch (e) { console.error(e); } const S2 = st2(tool); if (S2.spider && S2.spider.key !== spiderKey(tool)) S2.spider = null; drawOver(tool); bindSpider(tool); });
        document.addEventListener('change', e => { const s = e.target.closest?.('[data-q2-crs]'); if (!s) return; const tool = CL.current?.(); if (tool) setCrs(tool, s.dataset.q2Crs, s.value); });
        return true;
    }
    const api = {openBuffer, openJoin, openCrs, setCrs, openWarp, warpImage, openPath, openView, openColor, openProfile, openDist, openSuite, replay, toggleSpider, spiderAt, getR, reliefHtml, bindRelief, dataOfL, state: st2, install, TOOLS};
    ext.carteLibreQgis2Ui = api;
    if (!install()) { document.addEventListener('lcnda:carte-libre-ready', install, {once: true}); document.addEventListener('DOMContentLoaded', () => install()); }
})();
