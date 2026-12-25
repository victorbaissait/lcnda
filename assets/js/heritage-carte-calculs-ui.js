/* LCNDA — 🖌 Carte à dessiner : les fenêtres des CALCULS (fonctions 26, 27, 28, 31 et 32 de docs/design/cartes-separees-qgis.html).
 *  Les mathématiques sont dans app-carte-geometrie-core.js, -stats-, -raster- et -reseau- ; ici : choisir, lancer (avancement, « ■ Arrêter »,
 *  la page reste vivante), dire le résultat en une phrase simple, prévenir quand il y a trop peu de données, puis poser les calques.
 *  Les personnes vivantes ou confidentielles ne sont JAMAIS comptées (carteLibreExport.cleanData : le serveur dit lesquelles).
 *  Chaque calcul posé sur la carte est noté dans spec.calculs (🕘 Historique, heritage-carte-calculs-modele.js), 60 au plus.
 *  Une grille calculée (altitude, estimation…) reste avec son calque image : L.grid (nombres rangés sur 16 bits), pour la calculatrice.
 *  Chargé à la demande par heritage-carte-calculs.js. Essai : tests/test-carte-calculs-3d.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI || {}, C = () => ext.carteLibre, O = () => ext.carteLibreOutils, U = () => ext.carteLibreSigUi;
    const Q2 = () => ext.carteLibreQgis2, Q3 = () => ext.carteLibreQgis3, Q2U = () => ext.carteLibreQgis2Ui;
    const GEO = () => ext.carteGeometrie, ST = () => ext.carteStats, RA = () => ext.carteRaster, NET = () => ext.carteReseau;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = (v, d = 0) => (v !== '' && v !== null && v !== undefined && Number.isFinite(+v) ? +v : d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, num(v, a)));
    const fr = (v, d = 1) => Number(v).toLocaleString(root.LCNDA_I18N?.lang || 'fr', {maximumFractionDigits: d});
    const FC = features => ({type: 'FeatureCollection', features: features || []});
    const uid = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const toast = (m, k) => A().toast?.(m, k);
    const lname = L => L?.name || T(C()?.sources?.[L?.source]?.label || 'Calque');
    const stopErr = () => Object.assign(new Error(T('Arrêté : rien n’a été ajouté.')), {stopped: true});

    /* ═════════════ l'adaptateur des calques : le seul endroit qui sait comment une carte range ses données ═════════════ */
    /** un calque qui porte ses données ; type 'source' (zones, traits, symboles) ou 'points' */
    const dataLayer = (name, fc, style = {}, o = {}) => ({id: uid('cc'), type: 'source', name: String(name).slice(0, 80), source: null, visible: true, locked: false, opacity: 1, blend: 'normal', data: fc, style, meta: {origin: 'calcul', kind: 'polygons', ...(o.meta || {})}, ...(o.layer || {})});
    /** poser des calques et noter le calcul : une seule étape ↶ */
    function addResult(tool, layers, {tool: key, label, sentence = '', params = {}, bottom = false} = {}) {
        const s = tool.spec(); if (bottom) s.layers.unshift(...layers); else s.layers.push(...layers);
        s.calculs = [...(Array.isArray(s.calculs) ? s.calculs : []), {at: new Date().toISOString(), tool: String(key), label: String(label).slice(0, 80), sentence: String(sentence).slice(0, 400), params, layers: layers.map(L => L.name)}].slice(-60);
        tool.set(s); if (layers.length) tool.select(layers[layers.length - 1].id);
        const text = T('{l} : {n} calque(s) ajouté(s)', {l: label, n: layers.length});
        tool.undoable(text);
    }

    /* ═════════════ les données d'entrée ═════════════ */
    const dataLayers = tool => tool.spec().layers.filter(L => ['source', 'points', 'heat', 'hex'].includes(L.type));
    /** ce qu'un calque montre (ses filtres compris), sans les personnes vivantes ni confidentielles → {fc, removed} */
    async function safeData(tool, lid) {
        let fc = Q2U()?.dataOfL ? await Q2U().dataOfL(tool, lid) : await U().fcOf(tool, lid); let removed = 0;
        const clean = ext.carteLibreExport?.cleanData; if (clean) { const r = await clean({x: fc}, {hideLiving: true}); fc = r.data.x; removed = r.removed; }
        return {fc: FC(fc.features.filter(f => f.geometry && !(f.properties?.living || f.properties?.private))), removed};
    }
    const kindOf = fc => { const k = {pts: 0, lines: 0, polys: 0}; for (const f of fc?.features || []) { const t = f.geometry?.type || ''; if (/Point$/.test(t)) k.pts++; else if (/Line/.test(t)) k.lines++; else if (/Polygon/.test(t)) k.polys++; } return k; };
    /** les calques dont les données ont la sorte voulue (chargées d'abord) */
    async function layersOf(tool, want) { const out = []; for (const L of dataLayers(tool)) { const fc = await U().fcOf(tool, L.id), k = kindOf(fc); if (want.some(w => k[w])) out.push({L, k, fc}); } return out; }
    const HID = new Set(['ids', 'persons', 'person_id', 'event_id', 'id', 'lat', 'lon']);
    /** les colonnes utiles : {key, num} */
    function fieldsOf(fc) { const m = new Map(); (fc?.features || []).forEach(f => { for (const [k, v] of Object.entries(f.properties || {})) { if (HID.has(k) || k.startsWith('_') || v == null || v === '' || typeof v === 'object') continue; const o = m.get(k) || {n: 0, num: 0}; o.n++; if (typeof v !== 'boolean' && Number.isFinite(+v)) o.num++; m.set(k, o); } });
        return [...m].map(([key, o]) => ({key, num: o.num === o.n})); }
    /** un point par lieu : n événements, moyenne de la colonne, ou part (%) d'une valeur → [{lon, lat, v, n, name}] */
    function places(fc, {by = 'n', field = '', value = ''} = {}) {
        const m = new Map(), fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(), want = fold(value);
        for (const f of fc.features) { const g = f.geometry, cs = g.type === 'Point' ? [g.coordinates] : g.type === 'MultiPoint' ? g.coordinates : [GEO().centroid(g)], p = f.properties || {}, w = Math.max(1, num(p.n ?? p._n, 1));
            for (const c of cs) { if (!c || !Number.isFinite(c[0])) continue; const k = `${c[0].toFixed(5)},${c[1].toFixed(5)}`, o = m.get(k) || {lon: c[0], lat: c[1], n: 0, s: 0, k: 0, hit: 0, name: p.place || p.commune || p.name || ''}; o.n += w; if (by === 'champ' && p[field] !== '' && Number.isFinite(+p[field]) && p[field] != null) { o.s += +p[field]; o.k++; } if (by === 'part' && fold(p[field]) === want) o.hit += w; m.set(k, o); } }
        return [...m.values()].map(o => ({lon: o.lon, lat: o.lat, n: o.n, name: o.name, v: by === 'n' ? o.n : by === 'part' ? 100 * o.hit / o.n : o.k ? o.s / o.k : NaN})).filter(o => Number.isFinite(o.v));
    }

    /** lieux sans nombre dans la colonne choisie : ils ne comptent pas, on le dit */
    const noNumber = (fc, by, field) => { if (by !== 'champ') return ''; const n = fc.features.filter(f => { const v = f.properties?.[field]; return v == null || v === '' || !Number.isFinite(+v); }).length; return n ? T('{n} élément(s) sans nombre dans « {c} », laissés de côté.', {n: n.toLocaleString('fr-FR'), c: field}) : ''; };

    /* ═════════════ la fenêtre commune : choisir → calculer → lire la phrase → ajouter ═════════════ */
    const pc = (p, m) => `<span class="q3-pc"><b>✓</b> ${esc(T(p))} · <i>✗</i> ${esc(T(m))}</span>`;
    const radios = (name, legend, list, cur) => `<fieldset class="q3-opts"><legend>${esc(T(legend))}</legend>${list.map(([v, l, p, m]) => `<label class="q3-opt"><input type="radio" name="${name}" value="${esc(v)}"${v === cur ? ' checked' : ''}><b>${esc(T(l))}</b>${pc(p, m)}</label>`).join('')}</fieldset>`;
    const adv = inner => `<details class="q3-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><div>${inner}</div></details>`;
    const optH = (v, l, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`;
    const layerSel = (name, label, list, cur) => `<label>${esc(T(label))}<select name="${name}">${list.map(x => optH(x.L.id, lname(x.L), cur)).join('')}</select></label>`;
    const numIn = (name, label, v, a, b, step = 1) => `<label>${esc(T(label))}<input type="number" name="${name}" value="${esc(v)}" min="${a}" max="${b}" step="${step}"></label>`;
    const values = el => { const o = {}; el.querySelectorAll('[name]').forEach(x => { if (x.type === 'radio') { if (x.checked) o[x.name] = x.value; } else if (x.type === 'checkbox') o[x.name] = x.checked; else o[x.name] = x.value; }); return o; };
    /** l'avancement d'un calcul long : barre, « ■ Arrêter », la page garde la main (les moteurs rendent la main eux-mêmes) */
    function job(host, foot) {
        let stopped = false; host.innerHTML = `<div class="cc-prog"><progress max="100" value="0" aria-label="${esc(T('Avancement'))}"></progress><span data-cc-pct>0 %</span><button type="button" class="cl-tb" data-cc-stop>■ ${esc(T('Arrêter'))}</button></div>`;
        const bar = host.querySelector('progress'), pct = host.querySelector('[data-cc-pct]'); let last = 0;
        host.querySelector('[data-cc-stop]').addEventListener('click', () => { stopped = true; });
        if (foot) foot.disabled = true;
        const o = {progress: p => { const now = Date.now(); if (now - last < 80 && p < 1) return; last = now; const v = Math.round(clamp(p, 0, 1) * 100); bar.value = v; pct.textContent = v + ' %'; }, cancel: () => stopped || !host.isConnected};
        /** pour les boucles d'ici : rend la main, et s'arrête si on l'a demandé */
        o.tick = async (i, n) => { o.progress(i / Math.max(1, n)); await new Promise(r => setTimeout(r, 0)); if (o.cancel()) throw stopErr(); };
        o.done = () => { if (host.isConnected) host.innerHTML = ''; if (foot) foot.disabled = false; };
        return o;
    }
    /**
     * def = {title, key, body, compute(v, o, el) → {sentence, warn, layers: [], html, params, bottom}, wire(el, stale), ok}
     * Le bouton dit « Calculer », puis « Ajouter à la carte » ; toucher un réglage remet « Calculer ».
     */
    function win(tool, def) {
        let res = null;
        const D = O().dlg(T(def.title), `${def.body}<div class="cc-out" data-cc-out aria-live="polite"></div><div data-cc-job></div>`, {wide: true, ok: T('Calculer'), onOk: async el => {
            const out = el.querySelector('[data-cc-out]'), ok = el.querySelector('[data-clo-ok]');
            if (res) { if (!res.layers?.length) return true; addResult(tool, res.layers, {tool: def.key, label: T(def.short || def.title).replace(/…$/, ''), sentence: res.sentence, params: res.params || values(el), bottom: res.bottom}); return true; }
            const J = job(el.querySelector('[data-cc-job]')), v = values(el); out.innerHTML = '';
            try { const r = await def.compute(v, J, el); if (J.cancel()) throw stopErr(); if (JSON.stringify(values(el)) !== JSON.stringify(v)) { O().msg(el, ''); return false; } res = r; // un réglage a changé pendant le calcul : ce résultat n'est plus le sien
                out.innerHTML = `${r.sentence ? `<p class="cc-say">${esc(r.sentence)}</p>` : ''}${r.warn ? `<p class="cl-warn">⚠ ${esc(r.warn)}</p>` : ''}${r.note ? `<p class="cl-warn">⚠ ${esc(r.note)}</p>` : ''}${r.removed ? `<p class="cl-mini">${esc(T('{n} événement(s) de personnes vivantes ou confidentielles laissés de côté.', {n: r.removed}))}</p>` : ''}${r.html || ''}`;
                ok.textContent = r.layers?.length ? T('Ajouter à la carte') : T('Fermer'); O().msg(el, ''); el.dataset.ccDone = '1'; out.scrollIntoView?.({block: 'nearest'}); return false;
            } catch (e) { if (e.stopped) { O().msg(el, e.message || T('Arrêté : rien n’a été ajouté.')); return false; } throw e; } finally { J.done(); }
        }});
        const stale = () => { if (!res) return; res = null; delete D.el.dataset.ccDone; D.el.querySelector('[data-cc-out]').innerHTML = ''; D.el.querySelector('[data-clo-ok]').textContent = T('Calculer'); };
        D.el.addEventListener('input', stale); D.el.addEventListener('change', stale); def.wire?.(D.el, stale); D.el.classList.add('cc-dlg'); return D;
    }
    const noLayer = t => { toast(T(t)); return null; };
    const PAL = ['#1d6fb8', '#d7301f', '#2a9d8f', '#7b4bb7', '#e8590c', '#d8468b', '#8a5a2b', '#0f766e', '#f2a900', '#5b7f1a'];
    /** des points colorés selon une colonne de mots : la légende se fait toute seule */
    const catPoints = (name, feats, field, colors, meta = {}) => dataLayer(name, FC(feats), {role: 'none', valueBy: field, catColors: colors, pointSize: 5, shape: 'rond'}, {meta: {kind: 'points', fields: [{key: field, label: T('Résultat'), type: 'text'}], ...meta}});
    const pt = (o, properties) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [o.lon, o.lat]}, properties: {...(o.name ? {name: o.name} : {}), ...properties}});
    const poly = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});

    /* ═════════════ ✂️ 26. Outils de formes manquants ═════════════ */
    async function openShapes(tool) {
        const all = await layersOf(tool, ['pts', 'lines', 'polys']); if (!all.length) return noLayer('Il faut un calque de données sur la carte.');
        const cur = all.find(x => x.L.id === tool.sel()) || all[all.length - 1], hasP = cur.k.polys > 0;
        const body = `<div class="clo-grid">${layerSel('lid', 'Calque', all, cur.L.id)}<label>${esc(T('Colonne'))}<select name="field"></select></label></div>
            ${radios('op', 'Ce qu’on fait', [['creuse', 'Contour serré autour des points', 'épouse la forme du nuage de points', 'il faut au moins 3 lieux par groupe'], ['dissoudre', 'Regrouper les zones par une colonne', 'des cantons à partir des communes', 'les autres colonnes ne sont pas gardées'], ['delaunay', 'Triangles entre les points (Delaunay)', 'voir quels lieux sont voisins', 'vite chargé'], ['centres', 'Centres des zones', 'un point par zone, avec ses colonnes', 'le centre peut tomber dehors (réglage)']], hasP ? 'dissoudre' : 'creuse')}
            <p class="cl-mini" data-cc-hint></p>
            ${adv(`<label data-cc-for="creuse">${esc(T('Contour : du plus creux au plus large'))} <input type="range" name="ratio" min="0" max="1" step="0.05" value="0.3"></label><label class="cl-chk" data-cc-for="centres"><input type="checkbox" name="inside" checked> ${esc(T('Toujours un point DANS la zone (île, croissant…)'))}</label>
            <label data-cc-for="dissoudre">${esc(T('Additionner aussi la colonne'))} <select name="sum"></select></label>`)}`;
        return win(tool, {title: '✂️ Outils de formes', key: 'formes', body, wire: (el, stale) => {
            const upd = () => { const v = values(el), x = all.find(a => a.L.id === v.lid), fs = fieldsOf(x.fc), keep = v.field; el.querySelector('[name="field"]').innerHTML = optH('', v.op === 'dissoudre' ? T('— tout réunir —') : T('— un seul groupe —'), keep) + fs.map(f => optH(f.key, f.key, keep)).join('');
                el.querySelector('[name="sum"]').innerHTML = optH('', '—', v.sum) + fs.filter(f => f.num).map(f => optH(f.key, f.key, v.sum)).join(''); el.querySelector('[name="field"]').closest('label').hidden = !['creuse', 'dissoudre'].includes(v.op);
                const need = {creuse: x.k.pts, delaunay: x.k.pts, dissoudre: x.k.polys, centres: x.k.polys + x.k.lines}[v.op]; el.querySelector('[data-cc-hint]').textContent = need ? '' : '⚠ ' + (['creuse', 'delaunay'].includes(v.op) ? T('Ce calque n’a pas de points.') : T('Ce calque n’a pas de zones.'));
                el.querySelectorAll('[data-cc-for]').forEach(q => { q.hidden = q.dataset.ccFor !== v.op; }); el.querySelector('.q3-adv').hidden = v.op === 'delaunay'; };
            el.addEventListener('change', e => { if (['lid', 'op'].includes(e.target.name)) { upd(); stale(); } }); upd();
        }, compute: async (v, J) => {
            const x = all.find(a => a.L.id === v.lid), {fc, removed} = await safeData(tool, v.lid), nm = lname(x.L); if (!fc.features.length) throw new Error(T('Ce calque est vide.'));
            if (v.op === 'creuse') {
                const by = new Map(); fc.features.filter(f => /Point/.test(f.geometry.type)).forEach(f => { const k = v.field ? String(f.properties?.[v.field] ?? '') : ''; if (v.field && !k) return; if (!by.has(k)) by.set(k, []); by.get(k).push(f); });
                const feats = []; let few = 0, i = 0; for (const [k, list] of by) { const P = places(FC(list)); if (P.length < 3) { few++; continue; } const g = GEO().concaveHull(P.map(p => [p.lon, p.lat]), {ratio: num(v.ratio, .3)}); if (g) feats.push(poly(g, {name: k || nm, ...(v.field ? {[v.field]: k} : {}), lieux: P.length, km2: Math.round(GEO().areaM2(g) / 1e4) / 100})); else few++; await J.tick(++i, by.size); }
                if (!feats.length) throw new Error(T('Il faut au moins 3 lieux différents par groupe.'));
                return {removed, sentence: T('{n} contour(s) tracé(s) ; le plus grand couvre {k} km².', {n: feats.length, k: fr(Math.max(...feats.map(f => f.properties.km2)), 0)}), warn: few ? T('{n} groupe(s) de moins de 3 lieux n’ont pas de contour.', {n: few}) : '',
                    layers: [dataLayer(T('Contour serré — {n}', {n: nm}), FC(feats), {role: 'land', fillOpacity: .25, strokeWidth: 1.5, labels: feats.length > 1, ...(feats.length > 1 && feats.length <= 9 ? {valueBy: 'name', catColors: Object.fromEntries(feats.map((f, j) => [f.properties.name, PAL[j % PAL.length]]))} : {fill: PAL[0], stroke: PAL[0]})}, {meta: {fields: [{key: 'lieux', label: T('Lieux'), type: 'number'}, {key: 'km2', label: 'km²', type: 'number'}]}})]};
            }
            if (v.op === 'dissoudre') { await Q3()?.loadPC?.(); const Z = fc.features.filter(f => /Polygon/.test(f.geometry.type)); if (!Z.length) throw new Error(T('Ce calque n’a pas de zones.'));
                const r = await GEO().dissolveBy(Z, v.field, {sum: v.sum ? [v.sum] : [], ...J}); r.features.forEach(f => { if (v.field) f.properties.name = String(f.properties[v.field] ?? ''); });
                return {removed, sentence: T('{a} zones réunies en {b}.', {a: Z.length, b: r.features.length}), layers: [dataLayer(v.field ? T('{n} regroupé par {c}', {n: nm, c: v.field}) : T('{n} : tout réuni', {n: nm}), r, {role: 'land', strokeWidth: 1.4, labels: !!v.field, fillOpacity: .5, ...(v.field && r.features.length <= 9 ? {valueBy: 'name'} : {})})]}; }
            if (v.op === 'delaunay') { const P = places(fc); if (P.length < 3) throw new Error(T('Il faut au moins {n} lieux différents.', {n: 3})); const r = GEO().delaunay(FC(P.map(p => pt(p, {})))); if (!r.features.length) throw new Error(T('Ces lieux sont alignés : pas de triangle possible.'));
                return {removed, sentence: T('{t} triangles entre {n} lieux.', {t: r.features.length, n: P.length}), layers: [dataLayer(T('Triangles — {n}', {n: nm}), r, {role: 'none', strokeWidth: .8, stroke: PAL[0]})]}; }
            const Z = fc.features.filter(f => !/Point/.test(f.geometry.type)); if (!Z.length) throw new Error(T('Ce calque n’a pas de zones.')); const r = GEO().centroids(FC(Z), {inside: !!v.inside});
            return {removed, sentence: T('{n} centres, avec les colonnes de leur zone.', {n: r.features.length}), layers: [dataLayer(T('Centres — {n}', {n: nm}), r, {role: 'none', pointSize: 4, stroke: PAL[1], labels: false}, {meta: {kind: 'points', fields: fieldsOf(r).map(f => ({key: f.key, label: f.key, type: f.num ? 'number' : 'text'}))}})]};
        }});
    }

    /* ═════════════ 📈 27. Statistiques sur carte ═════════════ */
    /** la petite courbe de Ripley : L(r) − r et ce que le hasard donnerait */
    function ripleySvg(R) {
        const W = 330, H = 170, m = [12, 8, 26, 34], xs = R.r, hi = Math.max(...R.L, ...R.hi, .001), lo = Math.min(...R.L, ...R.lo, 0), X = v => m[3] + (W - m[3] - m[1]) * v / xs[xs.length - 1], Y = v => m[0] + (H - m[0] - m[2]) * (1 - (v - lo) / (hi - lo || 1)), P = a => a.map((v, i) => `${X(xs[i]).toFixed(1)},${Y(v).toFixed(1)}`);
        return `<svg class="cc-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('La courbe au-dessus de la bande grise : les lieux sont groupés à cette distance'))}"><polygon points="${[...P(R.hi), ...P(R.lo).reverse()].join(' ')}" class="cc-band"/><line x1="${m[3]}" x2="${W - m[1]}" y1="${Y(0)}" y2="${Y(0)}" class="cc-axis"/><polyline points="${P(R.L).join(' ')}" class="cc-line"/>
            <text x="${m[3]}" y="${H - 8}">0</text><text x="${W - m[1]}" y="${H - 8}" text-anchor="end">${esc(fr(xs[xs.length - 1], 1))} km</text><text x="${(W + m[3]) / 2}" y="${H - 8}" text-anchor="middle">${esc(T('distance'))}</text><text x="4" y="${m[0] + 8}">${esc(T('groupés'))}</text></svg><p class="cl-mini">${esc(T('Bande grise : ce que donnerait le hasard. Courbe au-dessus : les lieux sont groupés à cette distance ; en dessous : ils s’évitent.'))}</p>`;
    }
    async function openStats(tool) {
        const all = await layersOf(tool, ['pts', 'polys']); if (!all.length) return noLayer('Il faut un calque de points ou de zones sur la carte.');
        const cur = all.find(x => x.L.id === tool.sel()) || all.find(x => x.k.pts) || all[0];
        const body = `${radios('op', 'La question', [['moran', 'Les lieux voisins se ressemblent-ils ?', 'dit si c’est plus que du hasard (Moran)', 'il faut une trentaine de lieux'], ['chauds', 'Où sont les points chauds ?', 'les coins où tout est plus fort (Getis-Ord)', 'dépend du rayon choisi'], ['dbscan', 'Quels lieux forment des groupes ?', 'trouve les groupes tout seul (DBSCAN)', 'la distance change le résultat'], ['ripley', 'À quelle distance les lieux se groupent-ils ?', 'une courbe qui compare au hasard (K de Ripley)', 'plus long à calculer'], ['ellipse', 'Où est le cœur, et dans quel sens ça s’étire ?', 'une ellipse très simple à lire', 'un seul cœur, même s’il y en a deux']], 'moran')}
            <div class="clo-grid">${layerSel('lid', 'Calque', all, cur.L.id)}<label data-cc-for="moran chauds ellipse">${esc(T('Ce qu’on compare'))}<select name="by"><option value="n">${esc(T('Le nombre d’événements à chaque lieu'))}</option><option value="champ">${esc(T('Une colonne chiffrée'))}</option><option value="part">${esc(T('La part d’une valeur (un nom de famille…)'))}</option></select></label>
            <label data-cc-by="champ part">${esc(T('Colonne'))}<select name="field"></select></label><label data-cc-by="part">${esc(T('Valeur cherchée'))}<input type="text" name="value" maxlength="80" list="cc-vals" placeholder="MAZAUD"><datalist id="cc-vals"></datalist></label></div><p class="cl-mini" data-cc-vals hidden></p>
            ${adv(`<div class="clo-grid"><label data-cc-for="moran">${esc(T('Voisins de chaque lieu'))}<input type="number" name="k" min="2" max="50" value="8"></label><label data-cc-for="moran">${esc(T('Tirages au hasard'))}<input type="number" name="perms" min="99" max="4999" value="999"></label><label data-cc-for="chauds">${esc(T('Rayon des voisins (km, vide : choisi tout seul)'))}<input type="number" name="km" min="0.01" max="2000" step="any"></label>
            <label data-cc-for="dbscan">${esc(T('Distance entre voisins (km, vide : choisie toute seule)'))}<input type="number" name="eps" min="0.01" max="2000" step="any"></label><label data-cc-for="dbscan">${esc(T('Lieux au moins par groupe'))}<input type="number" name="min" min="2" max="100" value="4"></label><label data-cc-for="ripley">${esc(T('Jusqu’à (km, vide : choisi tout seul)'))}<input type="number" name="maxkm" min="0.1" max="3000" step="any"></label><label data-cc-for="ellipse">${esc(T('Taille de l’ellipse'))}<select name="sd"><option value="1">${esc(T('Normale (environ 6 lieux sur 10)'))}</option><option value="2">${esc(T('Large (presque tous)'))}</option></select></label></div>`)}`;
        return win(tool, {title: '📈 Est-ce un hasard ? Statistiques sur la carte', short: '📈 Statistiques', key: 'stats', body, wire: (el, stale) => {
            const upd = () => { const v = values(el), x = all.find(a => a.L.id === v.lid), fs = fieldsOf(x.fc).filter(f => v.by !== 'champ' || f.num); el.querySelector('[name="field"]').innerHTML = fs.map(f => optH(f.key, f.key, v.field)).join('');
                el.querySelectorAll('[data-cc-for]').forEach(q => { q.hidden = !q.dataset.ccFor.split(' ').includes(v.op); }); el.querySelectorAll('[data-cc-by]').forEach(q => { q.hidden = !q.dataset.ccBy.split(' ').includes(v.by) || !['moran', 'chauds', 'ellipse'].includes(v.op); });
                const f = el.querySelector('[name="field"]').value, vals = new Map(); if (v.by === 'part') x.fc.features.forEach(q => { const t = String(q.properties?.[f] ?? '').slice(0, 80); if (t) vals.set(t, (vals.get(t) || 0) + 1); }); el.querySelector('datalist').innerHTML = [...vals].sort((a, b) => b[1] - a[1]).slice(0, 300).map(([t]) => `<option value="${esc(t)}">`).join(''); const vn = el.querySelector('[data-cc-vals]'); vn.hidden = vals.size <= 300; vn.textContent = T('{n} valeurs dans cette colonne : les 300 plus fréquentes sont proposées, écris les autres.', {n: vals.size.toLocaleString('fr-FR')}); };
            el.addEventListener('change', e => { if (['lid', 'op', 'by', 'field'].includes(e.target.name)) { upd(); stale(); } }); upd();
        }, compute: async (v, J) => {
            const x = all.find(a => a.L.id === v.lid), {fc, removed} = await safeData(tool, v.lid), nm = lname(x.L), S = ST();
            const weigh = ['moran', 'chauds', 'ellipse'].includes(v.op); if (weigh && v.by === 'part' && !String(v.value).trim()) throw new Error(T('Écris la valeur cherchée, par exemple un nom de famille.'));
            const P = places(fc, weigh ? {by: v.by, field: v.field, value: v.value} : {}); if (P.length < 3) throw new Error(T('Il faut au moins {n} lieux différents.', {n: 3}));
            const what = v.by === 'part' ? `${v.value}` : v.by === 'champ' ? v.field : T('nombre d’événements'), base = {removed, note: weigh ? noNumber(fc, v.by, v.field) : '', params: {...v, quoi: what}};
            if (v.op === 'moran') { const o = {k: Math.min(clamp(v.k, 2, 50), P.length - 1), ...J}, g = await S.moran(P, {...o, perms: clamp(v.perms, 99, 4999), progress: p => J.progress(p * .6)}), l = await S.localMoran(P, {...o, progress: p => J.progress(.6 + p * .4)});
                const NAME = {HH: T('Fort, entouré de fort'), LL: T('Faible, entouré de faible'), HL: T('Fort, entouré de faible'), LH: T('Faible, entouré de fort'), '': T('Rien de net')}, col = {[NAME.HH]: '#c62828', [NAME.LL]: '#1d6fb8', [NAME.HL]: '#f29b9b', [NAME.LH]: '#9cc3e6', [NAME['']]: '#b8bcc4'};
                const F = P.map((p, i) => pt(p, {resultat: NAME[l.items[i]?.kind || ''], valeur: Math.round(p.v * 100) / 100}));
                return {...base, sentence: g.sentence, warn: g.warn || l.warn, html: `<p class="cl-mini">${esc(l.sentence)}</p><p class="cl-mini">I = ${esc(fr(g.I, 3))} · p = ${esc(fr(g.p, 4))} · n = ${P.length}</p>`, layers: [catPoints(T('Ressemblances — {n}', {n: nm}), F, 'resultat', col)]}; }
            if (v.op === 'chauds') { const h = await S.hotspots(P, {...(num(v.km) > 0 ? {radiusKm: num(v.km)} : {}), ...J}), NAME = {chaud: T('Point chaud'), froid: T('Point froid'), '': T('Rien de net')};
                return {...base, sentence: h.sentence, warn: h.warn, layers: [catPoints(T('Points chauds — {n}', {n: nm}), P.map((p, i) => pt(p, {resultat: NAME[h.items[i]?.kind || ''], valeur: Math.round(p.v * 100) / 100})), 'resultat', {[NAME.chaud]: '#c62828', [NAME.froid]: '#1d6fb8', [NAME['']]: '#b8bcc4'})]}; }
            if (v.op === 'dbscan') { const min = clamp(v.min, 2, 100), eps = num(v.eps) > 0 ? num(v.eps) : S.suggestEps(P, min), d = await S.dbscan(P, {epsKm: eps, minPts: min, ...J}), nmG = i => (i < 0 ? T('Isolé') : T('Groupe {n}', {n: i + 1})), col = {[nmG(-1)]: '#b8bcc4'}; d.clusters.forEach((c, i) => { col[nmG(c.id)] = PAL[i % PAL.length]; });
                const hulls = d.clusters.map(c => { const M = P.filter((p, i) => d.labels[i] === c.id); if (M.length < 3) return null; const g = GEO().concaveHull(M.map(p => [p.lon, p.lat]), {ratio: 1}); return g ? poly(g, {name: nmG(c.id), lieux: M.length}) : null; }).filter(Boolean);
                return {...base, params: {...v, eps}, sentence: d.sentence, warn: d.warn, html: `<p class="cl-mini">${esc(T('Distance entre voisins : {km} km.', {km: fr(eps, 2)}))}</p>`, layers: [...(hulls.length ? [dataLayer(T('Contours des groupes — {n}', {n: nm}), FC(hulls), {role: 'land', fillOpacity: .15, strokeWidth: 1.2, labels: true, legend: false})] : []), catPoints(T('Groupes — {n}', {n: nm}), P.map((p, i) => pt(p, {resultat: nmG(d.labels[i])})), 'resultat', col)]}; }
            if (v.op === 'ripley') { const r = await S.ripley(P, {...(num(v.maxkm) > 0 ? {maxKm: num(v.maxkm)} : {}), correction: 'bord', ...J}); return {...base, sentence: r.sentence, warn: r.warn, html: ripleySvg(r), layers: []}; }
            const e = S.ellipse(v.by === 'n' ? P.map(p => ({lon: p.lon, lat: p.lat, v: p.n})) : P, {sd: num(v.sd, 1)}); return {...base, sentence: e.sentence, warn: e.warn, layers: [dataLayer(T('Ellipse — {n}', {n: nm}), FC([{...e.feature, properties: {name: T('Cœur et étirement'), km2: Math.round(e.areaKm2)}}, pt({lon: e.center[0], lat: e.center[1], name: T('Cœur')}, {})]), {role: 'land', fill: PAL[0], stroke: PAL[0], fillOpacity: .18, strokeWidth: 2, pointSize: 5})]};
        }});
    }

    /* ═════════════ les grilles : image du calque + nombres gardés avec lui ═════════════ */
    const RAMPS = {valeur: ['#ffffcc', '#a1dab4', '#41b6c4', '#2c7fb8', '#253494'], doute: ['#f7f7f7', '#d9c2a3', '#c28b4f', '#8c510a', '#543005'], terre: ['#2f7d4f', '#a9c97b', '#f3e3a1', '#c08a56', '#7b4b2a', '#f7f7f7']};
    const hexRgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
    const ok = v => v != null && Number.isFinite(+v);
    /** des bornes rondes pour n classes entre lo et hi */
    function niceBounds(lo, hi, n) { if (!(hi > lo)) return [lo]; const st0 = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(st0)), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= st0 * .8) || st0, out = []; for (let v = Math.ceil(lo / st) * st; v < hi && out.length < 12; v += st) if (v > lo) out.push(+v.toPrecision(10)); return out.length ? out : [(lo + hi) / 2]; }
    /** ranger une grille en 16 bits (base64) avec le calque : relue par la calculatrice, sans recalcul */
    function packGrid(R, label, unit = '') { let lo = Infinity, hi = -Infinity; for (const v of R.z) if (ok(v)) { if (+v < lo) lo = +v; if (+v > hi) hi = +v; } if (!Number.isFinite(lo)) { lo = 0; hi = 0; } const k = (hi - lo) / 65534 || 1, b = new Uint8Array(R.z.length * 2);
        for (let i = 0; i < R.z.length; i++) { const q = ok(R.z[i]) ? Math.round((+R.z[i] - lo) / k) : 65535; b[2 * i] = q & 255; b[2 * i + 1] = q >> 8; } let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
        return {v: 1, label, unit, rows: R.rows, cols: R.cols, s: R.s, w: R.w, n: R.n, e: R.e, lo, k, q: btoa(s)}; }
    function unpackGrid(g) { if (!g || g.v !== 1 || !(g.rows > 1 && g.cols > 1 && g.rows * g.cols <= 1e6) || typeof g.q !== 'string') return null; let s; try { s = atob(g.q); } catch (_) { return null; } if (s.length !== g.rows * g.cols * 2) return null; const z = new Float32Array(g.rows * g.cols); for (let i = 0; i < z.length; i++) { const q = s.charCodeAt(2 * i) | s.charCodeAt(2 * i + 1) << 8; z[i] = q === 65535 ? NaN : g.lo + q * g.k; } return {rows: g.rows, cols: g.cols, s: g.s, w: g.w, n: g.n, e: g.e, z}; }
    /** un calque image à partir d'une grille : classes = [{to, color, label}] (dernière : to = Infinity) */
    function gridLayer(name, R, classes, {title = name, unit = '', opacity = .75, keep = true} = {}) {
        const cls = classes.map(c => ({...c, rgb: hexRgb(c.color)})), ras = Q3().rasterOf(R, i => { const v = R.z[i]; if (!ok(v)) return null; const c = cls.find(q => +v < q.to) || cls[cls.length - 1]; return c.color ? [...c.rgb, 255] : null; });
        let href = ''; if (typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = ras.w; cv.height = ras.h; cv.getContext('2d').putImageData(new ImageData(ras.rgba, ras.w, ras.h), 0, 0); href = cv.toDataURL('image/png'); }
        return {id: uid('cc'), type: 'image', name: String(name).slice(0, 80), visible: true, locked: true, opacity, blend: 'normal', style: {href, bbox: ras.bbox.map(v => Math.round(v * 1e7) / 1e7), fit: 'fill', q3legend: {title, rows: classes.map(c => [c.color, c.label])}}, meta: {origin: 'calcul'}, ...(keep ? {grid: packGrid(R, name, unit)} : {})};
    }
    function rampClasses(R, ramp, n = 5, unit = '') { const st = RA().stats(R), b = niceBounds(st.min, st.max, n), pal = RAMPS[ramp], N = b.length + 1, col = i => { const t = N > 1 ? i / (N - 1) * (pal.length - 1) : 0, j = Math.min(pal.length - 2, Math.floor(t)), a = hexRgb(pal[j]), c = hexRgb(pal[j + 1]); return '#' + a.map((v, k) => Math.round(v + (c[k] - v) * (t - j)).toString(16).padStart(2, '0')).join(''); };
        return Array.from({length: N}, (_, i) => ({to: i < b.length ? b[i] : Infinity, color: col(i), label: (i === 0 ? T('moins de {b}', {b: fr(b[0], 2)}) : i === N - 1 ? T('{a} et plus', {a: fr(b[i - 1], 2)}) : T('{a} à {b}', {a: fr(b[i - 1], 2), b: fr(b[i], 2)})) + (unit ? ` ${unit}` : '')})); }

    /* ═════════════ 🌫️ 28. Krigeage, avec la carte de l'incertitude ═════════════ */
    function varioSvg(V) { const W = 330, H = 150, m = [10, 8, 26, 14], mx = Math.max(...V.bins.map(b => b.km), .001), my = Math.max(...V.bins.map(b => b.g), V.sill || 0, 1e-9), X = v => m[3] + (W - m[3] - m[1]) * v / mx, Y = v => H - m[2] - (H - m[0] - m[2]) * v / my, L = Array.from({length: 41}, (_, i) => mx * i / 40);
        return `<svg class="cc-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Plus deux points sont loin, plus leurs valeurs diffèrent'))}"><line x1="${m[3]}" x2="${W - m[1]}" y1="${Y(0)}" y2="${Y(0)}" class="cc-axis"/><polyline class="cc-line" points="${L.map(k => `${X(k).toFixed(1)},${Y(Math.min(my, V.at(k))).toFixed(1)}`).join(' ')}"/>${V.bins.map(b => `<circle cx="${X(b.km).toFixed(1)}" cy="${Y(b.g).toFixed(1)}" r="3.5" class="cc-dot"/>`).join('')}<text x="${m[3]}" y="${H - 8}">0</text><text x="${W - m[1]}" y="${H - 8}" text-anchor="end">${esc(fr(mx, 1))} km</text></svg>`; }
    async function openKrige(tool) {
        const all = (await layersOf(tool, ['pts'])).map(x => ({...x, f: fieldsOf(x.fc).filter(f => f.num)})); if (!all.length) return noLayer('Il faut un calque de points sur la carte.');
        const cur = all.find(x => x.L.id === tool.sel() && x.f.length) || all.find(x => x.f.length) || all[0], zones = await layersOf(tool, ['polys']);
        const body = `<p class="cl-mini">${esc(T('À partir de quelques relevés (une altitude, un prix du blé, un âge moyen…), estimer la valeur partout entre eux.'))}</p><div class="clo-grid">${layerSel('lid', 'Calque de points', all, cur.L.id)}<label>${esc(T('Valeur à estimer'))}<select name="field"></select></label></div>
            ${radios('doute', 'L’incertitude', [['deux', 'Une carte en plus', 'on voit où l’estimation est fragile', 'deux calques à montrer ou cacher'], ['cacher', 'Cacher les endroits trop fragiles', 'une seule carte, honnête', 'des trous dans la carte'], ['non', 'Ne pas la montrer', 'plus simple', 'on peut croire des valeurs inventées']], 'deux')}
            ${adv(`<div class="clo-grid"><label>${esc(T('Forme de la courbe'))}<select name="model"><option value="auto">${esc(T('Choisie toute seule'))}</option><option value="spherique">${esc(T('Sphérique'))}</option><option value="exponentiel">${esc(T('Exponentielle'))}</option><option value="gaussien">${esc(T('Gaussienne'))}</option></select></label><label>${esc(T('Finesse'))}<select name="size"><option value="50">${esc(T('Rapide'))}</option><option value="80" selected>${esc(T('Normale'))}</option><option value="130">${esc(T('Fine (plus long)'))}</option></select></label>
            <label>${esc(T('Points voisins utilisés'))}<input type="number" name="near" min="4" max="60" value="24"></label><label>${esc(T('Découper à une zone'))}<select name="zone"><option value="">${esc(T('Non'))}</option>${zones.map(z => optH(z.L.id, lname(z.L))).join('')}</select></label></div>`)}`;
        return win(tool, {title: '🌫️ Estimer entre les points (krigeage)', short: '🌫️ Krigeage', key: 'krige', body, wire: (el, stale) => { const upd = () => { const v = values(el), x = all.find(a => a.L.id === v.lid); el.querySelector('[name="field"]').innerHTML = [...x.f.map(f => optH(f.key, f.key, v.field)), optH('', T('Nombre d’événements'), v.field)].join(''); }; el.addEventListener('change', e => { if (e.target.name === 'lid') { upd(); stale(); } }); upd(); },
            compute: async (v, J) => {
                const x = all.find(a => a.L.id === v.lid), {fc, removed} = await safeData(tool, v.lid), P = places(fc, v.field ? {by: 'champ', field: v.field} : {}); if (P.length < 5) throw new Error(T('Il faut au moins {n} lieux avec un nombre.', {n: 5}));
                if (P.every(p => p.v === P[0].v)) throw new Error(T('Toutes les valeurs sont les mêmes : rien à estimer.'));
                const bx = [Math.min(...P.map(p => p.lon)), Math.min(...P.map(p => p.lat)), Math.max(...P.map(p => p.lon)), Math.max(...P.map(p => p.lat))], pad = Math.max(bx[2] - bx[0], bx[3] - bx[1]) * .08 || .02, bbox = [bx[0] - pad, bx[1] - pad, bx[2] + pad, bx[3] + pad];
                let zone = null; if (v.zone) { await Q3()?.loadPC?.(); zone = GEO().union((await U().fcOf(tool, v.zone)).features.map(f => f.geometry).filter(g => /Polygon/.test(g?.type || ''))); }
                const cols = clamp(v.size, 30, 200), rows = Math.max(10, Math.min(260, Math.round(cols * (bbox[3] - bbox[1]) / ((bbox[2] - bbox[0]) * Math.cos((bbox[1] + bbox[3]) / 2 * Math.PI / 180))))), r = await ST().krige(P, {bbox, cols, rows, zone, model: v.model, near: clamp(v.near, 4, 60), ...J});
                const nm = v.field || T('Nombre d’événements'), layers = [], spread = Math.sqrt(P.reduce((s, p, _, a) => s + (p.v - a.reduce((q, o) => q + o.v, 0) / a.length) ** 2, 0) / P.length); let R = r.R, hidden = 0;
                if (v.doute === 'cacher') { const z = Float32Array.from(R.z, (q, i) => { if (ok(q) && r.sd.z[i] > spread * .8) { hidden++; return NaN; } return q; }); R = {...R, z}; }
                layers.push(gridLayer(T('Estimation : {f}', {f: nm}), R, rampClasses(R, 'valeur'), {title: nm})); if (v.doute === 'deux') layers.push({...gridLayer(T('Incertitude : {f}', {f: nm}), r.sd, rampClasses(r.sd, 'doute', 4).map(c => ({...c, label: '± ' + c.label})), {title: T('Incertitude (±)')}), visible: false});
                return {removed, note: noNumber(fc, v.field ? 'champ' : 'n', v.field), layers, bottom: false, sentence: r.sentence, warn: [r.warn, P.length > 400 ? T('Beaucoup de points : le calcul est long.') : ''].filter(Boolean).join(' '), html: `${varioSvg(r.variogram)}<p class="cl-mini">${esc(T('Vérification : en cachant chaque point puis en le devinant, l’erreur est d’environ {e}.', {e: fr(r.cv.rmse, 2)}))}${v.doute === 'deux' ? ' ' + esc(T('Le calque « Incertitude » arrive caché : clique son œil pour le voir.')) : ''}${hidden ? ' ' + esc(T('{p} % de la carte est trop fragile, donc vide.', {p: Math.round(100 * hidden / R.z.length)})) : ''}</p>`};
            }});
    }

    /* ═════════════ ⛰️ 31. Calculs sur le relief ═════════════ */
    const viewBox = tool => { const s = tool.spec(), v = C().project(s.view.bbox, s.view.width, s.view.height, s.view.projection).view; return [Math.max(-180, Math.min(v[0], v[2])), Math.max(-85, Math.min(v[1], v[3])), Math.min(180, Math.max(v[0], v[2])), Math.min(85, Math.max(v[1], v[3]))]; };
    async function reliefR(tool, box) { const r = await Q2U().getR(tool, box || viewBox(tool)); if (!r.R) throw new Error(r.why); return r.R; }
    const gridsOf = tool => tool.spec().layers.filter(L => L.grid).map(L => ({L, name: lname(L), R: unpackGrid(L.grid)})).filter(x => x.R);
    const letters = 'DEFGHIJKLMNOP';
    async function openRaster(tool) {
        const zones = await layersOf(tool, ['polys']), pts = await layersOf(tool, ['pts']), grids = gridsOf(tool);
        const body = `${Q2U().reliefHtml(tool)}
            ${radios('op', 'La question', [['soleil', 'Quels versants sont au soleil ?', 'pente tournée vers le sud', 'ne compte pas l’ombre des montagnes en face'], ['haut', 'Où est-ce plus haut que… ?', 'crues, pâturages, vignes', 'précision du relief : environ 100 m'], ['zones', 'L’altitude moyenne de chaque zone', 'une colonne par commune : moyenne, mini, maxi', 'il faut un calque de zones'], ['classes', 'Ranger en tranches', 'plaine, colline, montagne, avec les surfaces', 'les limites sont ton choix'], ['formule', 'Ma formule', 'tout est possible', 'il faut écrire la formule']], 'soleil')}
            <div class="clo-grid"><label data-cc-for="haut">${esc(T('Plus haut que (m)'))}<input type="number" name="alt" min="-400" max="9000" value="500"></label>
            <label data-cc-for="soleil haut formule">${esc(T('Dire quels lieux s’y trouvent'))}<select name="pts"><option value="">${esc(T('Non, seulement la carte'))}</option>${pts.map(x => optH(x.L.id, lname(x.L))).join('')}</select></label>
            <label data-cc-for="zones">${esc(T('Calque de zones'))}<select name="zl">${zones.map(x => optH(x.L.id, lname(x.L))).join('') || optH('', T('— aucun —'))}</select></label></div>
            <label data-cc-for="classes">${esc(T('Limites des tranches (m), séparées par des points-virgules'))}<input type="text" name="cuts" value="200 ; 500 ; 1000 ; 2000" maxlength="200"></label>
            <div data-cc-for="formule"><label>${esc(T('Formule'))}<input type="text" name="expr" class="cc-expr" value="si(A > 400 et B < 10, 1, 0)" maxlength="400" spellcheck="false" autocomplete="off"></label>
              <p class="cl-mini">A = ${esc(T('altitude (m)'))} · B = ${esc(T('pente (%)'))} · C = ${esc(T('orientation (0 nord, 90 est, 180 sud)'))}${grids.map((g, i) => (i < letters.length ? ` · ${letters[i]} = ${esc(g.name)}` : '')).join('')}${grids.length > letters.length ? ` · ⚠ ${esc(T('{n} autre(s) image(s) calculée(s) sans lettre : retire des calques pour t’en servir.', {n: grids.length - letters.length}))}` : ''}<br>${esc(T('On peut écrire : + − * / ^, <, >, =, et, ou, non, si(…), min, max, abs, racine, arrondi.'))}</p></div>
            ${adv(`<div class="clo-grid"><label data-cc-for="soleil">${esc(T('Pente au moins (%)'))}<input type="number" name="pmin" min="0" max="200" value="5"></label><label data-cc-for="soleil">${esc(T('Tourné vers le sud à … degrés près'))}<input type="number" name="ouv" min="10" max="120" value="67"></label></div><p class="cl-mini">${esc(T('Le calcul se fait sur ce que la carte montre : déplace-la d’abord au bon endroit.'))}</p>`)}`;
        return win(tool, {title: '⛰️ Calculs sur le relief', key: 'relief', body, wire: (el, stale) => { Q2U().bindRelief(el, tool, () => stale()); const upd = () => { const v = values(el); el.querySelectorAll('[data-cc-for]').forEach(q => { q.hidden = !q.dataset.ccFor.split(' ').includes(v.op); }); }; el.addEventListener('change', e => { if (e.target.name === 'op') upd(); }); upd(); },
            compute: async (v, J) => {
                const M = RA(); if (v.op === 'zones' && !v.zl) throw new Error(T('Il faut un calque de zones sur la carte.'));
                const R = await reliefR(tool), sa = Q3().slopeAspect(R), g = z => ({...R, z}), H = R.covered != null && R.covered < .95 ? T('{p} % de la vue n’a pas d’altitude (mer, ou hors du relief installé).', {p: Math.round((1 - R.covered) * 100)}) : '';
                if (v.op === 'zones') {
                    const zfc = await U().fcOf(tool, v.zl), Z = zfc.features.filter(f => /Polygon/.test(f.geometry?.type || '')), r = await M.zonal(R, Z, J); let out = 0;
                    const F = Z.map((f, i) => { const q = r[i]; if (!q?.n && !ok(q?.mean)) { out++; return null; } return {...f, properties: {...f.properties, alt_moyenne: Math.round(q.mean), alt_mini: Math.round(q.min), alt_maxi: Math.round(q.max)}}; }).filter(Boolean); if (!F.length) throw new Error(T('Aucune zone n’est dans ce que la carte montre.'));
                    const top = F.slice().sort((a, b) => b.properties.alt_moyenne - a.properties.alt_moyenne)[0], small = r.filter(q => q?.warn).length;
                    return {sentence: T('La plus haute : {n}, {a} m en moyenne.', {n: top.properties.name || '?', a: fr(top.properties.alt_moyenne, 0)}), warn: [H, small ? T('{n} zone(s) plus petites qu’une case du relief : valeur approchée.', {n: small}) : '', out ? T('{n} zone(s) hors de la vue, laissées de côté.', {n: out}) : ''].filter(Boolean).join(' '),
                        layers: [dataLayer(T('Altitude moyenne — {n}', {n: lname(zones.find(z => z.L.id === v.zl).L)}), FC(F), {role: 'land', strokeWidth: .6, valueBy: 'alt_moyenne', ramp: 'acc', fillOpacity: .8}, {meta: {fields: [['alt_moyenne', 'Altitude moyenne (m)'], ['alt_mini', 'Altitude la plus basse (m)'], ['alt_maxi', 'Altitude la plus haute (m)']].map(([key, l]) => ({key, label: T(l), type: 'number'}))}})]};
                }
                if (v.op === 'classes') {
                    const cuts = [...new Set(String(v.cuts).split(/[;\s]+/).map(s => +s.replace(',', '.')).filter(Number.isFinite))].sort((a, b) => a - b); if (cuts.length > 9) throw new Error(T('{m} limites au plus : tu en as écrit {n}.', {m: 9, n: cuts.length})); if (!cuts.length) throw new Error(T('Écris au moins une limite, par exemple 500.'));
                    const cl = [-Infinity, ...cuts].map((a, i) => ({from: a, to: cuts[i] ?? Infinity, value: i + 1, label: i === 0 ? T('moins de {b} m', {b: fr(cuts[0], 0)}) : i === cuts.length ? T('{a} m et plus', {a: fr(a, 0)}) : T('{a} à {b} m', {a: fr(a, 0), b: fr(cuts[i], 0)})})), r = M.reclass(R, cl), pal = RAMPS.terre;
                    const lay = gridLayer(T('Tranches d’altitude'), r.R, cl.map((c, i) => ({to: c.value + .5, color: pal[Math.round(i * (pal.length - 1) / Math.max(1, cl.length - 1))], label: c.label})), {title: T('Altitude')}), best = r.areas.slice().sort((a, b) => b.km2 - a.km2)[0];
                    return {sentence: T('La tranche la plus étendue : {l}, {k} km².', {l: best.label, k: fr(best.km2, 0)}), warn: H, html: `<table class="cc-tab"><tbody>${r.areas.map(a => `<tr><th scope="row">${esc(a.label)}</th><td>${esc(fr(a.km2, 1))} km²</td></tr>`).join('')}</tbody></table>`, layers: [lay]};
                }
                const o = clamp(v.ouv, 10, 120), expr = v.op === 'soleil' ? `si(est_vide(C), 0, si(B >= ${num(v.pmin, 5)} et C >= ${180 - o} et C <= ${180 + o}, 1, 0))` : v.op === 'haut' ? `si(A > ${num(v.alt, 500)}, 1, 0)` : v.expr, vars = {A: R, B: g(sa.slope), C: g(sa.aspect)}; grids.slice(0, letters.length).forEach((q, i) => { vars[letters[i]] = q.R; });
                const c = M.compile(expr), bad = c.names.filter(n => !vars[n] && !n.startsWith('$')); if (bad.length) throw new Error(T('Lettre inconnue : {n}', {n: bad.join(', ')}));
                const used = Object.fromEntries(Object.entries(vars).filter(([k]) => k === 'A' || c.names.includes(k))), r = await M.calc(expr, used, J), st = M.stats(r); if (!st.n) throw new Error(T('Le résultat est vide partout.'));
                // une case sans altitude reste sans réponse (jamais « non »)
                if (v.op !== 'formule') r.z = Float32Array.from(r.z, (q, i) => (ok(R.z[i]) ? q : NaN));
                const yes = r.z.every(q => !ok(q) || q === 0 || q === 1), nm = v.op === 'soleil' ? T('Versants au soleil') : v.op === 'haut' ? T('Plus haut que {a} m', {a: fr(num(v.alt, 500), 0)}) : T('Formule : {e}', {e: expr.slice(0, 50)}), layers = []; let sentence, html = '';
                if (yes) { const a = M.reclass(r, [{from: 0, to: .5, value: 0, label: T('non')}, {from: .5, to: 2, value: 1, label: T('oui')}]).areas, on = a.find(q => q.value === 1)?.km2 || 0, tot = a.reduce((s, q) => s + q.km2, 0) || 1; const shown = {...r, z: Float32Array.from(r.z, q => (q === 1 ? 1 : NaN))}; layers.push({...gridLayer(nm, shown, [{to: Infinity, color: v.op === 'soleil' ? '#ffb300' : '#7b4bb7', label: T('oui')}], {title: nm, opacity: .55}), grid: packGrid(r, nm)}); sentence = T('{n} : {k} km², soit {p} % de la vue.', {n: nm, k: fr(on, 1), p: on > 0 && on / tot < .005 ? '< 1' : Math.round(100 * on / tot)}); }
                else { layers.push(gridLayer(nm, r, rampClasses(r, 'valeur'), {title: nm})); sentence = T('De {a} à {b}, {m} en moyenne.', {a: fr(st.min, 2), b: fr(st.max, 2), m: fr(st.mean, 2)}); }
                if (v.pts && yes) { const {fc} = await safeData(tool, v.pts), P = places(fc), at = P.map(p => { const rc = Q3().rcOf(r, p.lon, p.lat).map(Math.round); return rc[0] < 0 || rc[1] < 0 || rc[0] >= r.rows || rc[1] >= r.cols ? NaN : r.z[rc[0] * r.cols + rc[1]]; }), seen = P.map((p, i) => [p, at[i]]).filter(q => ok(q[1])), hit = seen.filter(q => q[1] === 1), Y = T('oui'), N = T('non');
                    if (seen.length) { layers.push(catPoints(`${nm} — ${lname(pts.find(x => x.L.id === v.pts).L)}`, seen.map(([p, q]) => pt(p, {resultat: q === 1 ? Y : N})), 'resultat', {[Y]: '#d7301f', [N]: '#b8bcc4'})); sentence += ' ' + T('{a} lieux sur {b} s’y trouvent.', {a: hit.length, b: seen.length}) + (P.length > seen.length ? ' ' + T('{n} hors de la vue ou sans altitude.', {n: P.length - seen.length}) : ''); html = hit.length ? `<p class="cl-mini">${esc(hit.slice(0, 25).map(q => q[0].name).filter(Boolean).join(', '))}${hit.length > 25 ? ' ' + esc(T('… et {n} autres', {n: hit.length - 25})) : ''}</p>` : ''; } else sentence += ' ' + T('Aucun lieu de ce calque dans la vue.'); }
                return {sentence, warn: H, html, layers};
            }});
    }

    /* ═════════════ un mode où l'on clique la carte (panneau à côté) ═════════════ */
    function picker(tool, title, html, onMap, onClose) { const d = U().dock(tool, title, html, {wide: true, onClose: () => { const s = Q2U().state(tool); s.line = null; s.polys = null; /* l’aperçu part avec le panneau */ marks(tool, []); onClose?.(); }}); d.classList.add('cc-dock'); d.dataset.noDirty = '1'; // des réglages de calcul, rien à perdre
        U().startMode(tool, 'q2', {clicks: true, onMap}); return d; }
    const marks = (tool, list) => { const s = Q2U().state(tool); s.marks = list.map(m => ({ll: m[0], kind: m[2] || 'a', label: m[1] || ''})); tool.drawMap(); };
    /** le point tapé au clavier : « 45,83 ; 1,26 » (latitude ; longitude) */
    function readLL(t) { const m = String(t || '').trim().match(/^(-?\d{1,3}(?:[.,]\d+)?)\s*[;\s,]\s*(-?\d{1,3}(?:[.,]\d+)?)$/); if (!m) return null; const la = +m[1].replace(',', '.'), lo = +m[2].replace(',', '.'); return Math.abs(la) <= 85 && Math.abs(lo) <= 180 ? [lo, la] : null; }
    const llText = p => `${p[1].toFixed(5).replace('.', ',')} ; ${p[0].toFixed(5).replace('.', ',')}`;

    /* ═════════════ 💧 bassin versant ═════════════ */
    async function openWatershed(tool) {
        let at = null, res = null; const F0 = {F: null, key: ''};
        const d = picker(tool, T('💧 Bassin versant'), `<p class="cl-mini">${esc(T('Clique un point au bord d’une rivière : la carte montre toute la région dont l’eau de pluie passe par là.'))}</p>${Q2U().reliefHtml(tool)}
            <div class="clo-row"><label class="sig-inl">${esc(T('Point (latitude ; longitude)'))} <input type="text" data-cc-ll placeholder="45,83 ; 1,26" size="20"></label><button type="button" class="cl-tb cl-pri" data-cc-go>${esc(T('Calculer'))}</button></div>
            <div data-cc-job></div><p class="cc-say" data-cc-say aria-live="polite"></p><div class="clo-row"><button type="button" class="cl-tb cl-pri" data-cc-add hidden>${esc(T('Ajouter à la carte'))}</button></div>
            ${adv(`<label>${esc(T('Se coller au plus gros ruisseau à moins de (km)'))} <input type="number" data-cc-snap min="0" max="5" step="0.1" value="0.5"></label><label class="cl-chk"><input type="checkbox" data-cc-riv checked> ${esc(T('Ajouter aussi les ruisseaux calculés'))}</label>`)}<p class="q3-pc"><b>✓</b> ${esc(T('d’où vient l’eau du moulin'))} · <i>✗</i> ${esc(T('en pays plat, le relief de 100 m se trompe'))}</p>`,
            ll => { at = ll; $('[data-cc-ll]').value = llText(ll); marks(tool, [[ll, T('Ici')]]); go(); });
        const $ = s => d.querySelector(s), say = (t, bad) => { $('[data-cc-say]').textContent = t; $('[data-cc-say]').classList.toggle('is-bad', !!bad); };
        Q2U().bindRelief(d, tool, () => { F0.F = null; });
        async function go() {
            at = readLL($('[data-cc-ll]').value) || at; if (!at) { say(T('Clique d’abord la carte, ou écris les coordonnées.'), true); return; }
            res = null; $('[data-cc-add]').hidden = true; say(''); const J = job($('[data-cc-job]'), $('[data-cc-go]'));
            try { const box = viewBox(tool), key = box.join(); if (!F0.F || F0.key !== key) { const R = await reliefR(tool, box); F0.F = await RA().flow(R, {fill: true, ...J, progress: p => J.progress(p * .8)}); F0.key = key; }
                const w = await RA().watershed(F0.F, at, {snapKm: num($('[data-cc-snap]').value, .5), ...J, progress: p => J.progress(.8 + p * .2)}); if (J.cancel()) throw stopErr(); if (!w.geometry) throw new Error(w.warn || T('Rien ne coule vers ce point.'));
                res = w; marks(tool, [[w.outlet, T('Sortie', {ctx: 'output'})]]); Q2U().state(tool).polys = [w.geometry]; tool.drawMap(); say(T('Le bassin couvre {k} km² : toute la pluie qui y tombe passe par ce point.', {k: fr(w.km2, 1)}) + (w.warn ? ' ⚠ ' + w.warn : '')); $('[data-cc-add]').hidden = false;
            } catch (e) { say((e.stopped ? '' : '⚠ ') + (e.message || String(e)), !e.stopped); } finally { J.done(); }
        }
        $('[data-cc-go]').addEventListener('click', go); $('[data-cc-ll]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
        $('[data-cc-add]').addEventListener('click', () => { if (!res) return; const add = [dataLayer(T('Bassin versant'), FC([poly(res.geometry, {name: T('Bassin versant'), km2: Math.round(res.km2 * 10) / 10}), pt({lon: res.outlet[0], lat: res.outlet[1], name: T('Sortie', {ctx: 'output'})}, {})]), {role: 'land', fill: '#1d6fb8', stroke: '#1d6fb8', fillOpacity: .22, strokeWidth: 1.8})];
            if ($('[data-cc-riv]').checked) { const s = RA().streams(F0.F, {minKm2: Math.max(.5, res.km2 / 60)}); if (s.features.length) add.push(dataLayer(T('Ruisseaux calculés'), s, {role: 'line', stroke: '#1d6fb8', strokeWidth: 1.1}, {meta: {kind: 'lines'}})); }
            const text = $('[data-cc-say]').textContent; U().closeDock(tool); addResult(tool, add, {tool: 'bassin', label: T('💧 Bassin versant'), sentence: text, params: {point: at}}); });
        return d;
    }

    /* ═════════════ 🛣️ 32. Chemins et zones de temps ═════════════ */
    const MODES = [['pied', '🚶 À pied'], ['cheval', '🐎 À cheval'], ['charrette', '🛒 En charrette'], ['diligence', '🚌 En diligence'], ['velo', '🚲 À vélo'], ['voiture', '🚗 En voiture']];
    const fmtMin = m => { if (!Number.isFinite(m)) return '—'; const r = Math.round(m), h = Math.floor(r / 60); return h ? `${h} h ${String(r % 60).padStart(2, '0')}` : `${r} min`; };
    async function openRoutes(tool) {
        const nets = await layersOf(tool, ['lines']); if (!nets.length) return noLayer('Il faut un calque de routes ou de chemins : dessine-les (✏ Dessiner à la main) ou importe-les.');
        let A0 = null, B0 = null, next = 'a', G = null, gKey = '', res = null; const cur = nets.find(x => x.L.id === tool.sel()) || nets.sort((a, b) => b.k.lines - a.k.lines)[0], S0 = NET().SPEEDS;
        const d = picker(tool, T('🛣️ Chemins et zones de temps'), `<div class="clo-grid"><fieldset class="q3-opts cc-nets"><legend>${esc(T('Tes routes et chemins'))}</legend>${nets.map(x => `<label class="cl-chk"><input type="checkbox" data-cc-net value="${esc(x.L.id)}"${x.L.id === cur.L.id ? ' checked' : ''}> ${esc(lname(x.L))} <small>(${x.k.lines})</small></label>`).join('')}</fieldset>
              <label>${esc(T('Moyen de transport'))}<select data-cc-mode>${MODES.filter(([k]) => S0[k]).map(([k, l]) => optH(k, T(l), 'pied')).join('')}</select></label></div>
            ${radios('ccop', 'Ce qu’on cherche', [['route', 'Le chemin le plus court entre deux points', 'distance et durée', 'clique le départ puis l’arrivée'], ['iso', 'Jusqu’où va-t-on depuis un point ?', 'zones à 30 min, 1 h, 2 h', 'clique un seul point']], 'route')}
            <div class="clo-row"><label class="sig-inl">A <input type="text" data-cc-a placeholder="45,83 ; 1,26" size="19" aria-label="${esc(T('Départ (latitude ; longitude)'))}"></label><label class="sig-inl" data-cc-bw>B <input type="text" data-cc-b placeholder="45,86 ; 1,31" size="19" aria-label="${esc(T('Arrivée (latitude ; longitude)'))}"></label><label class="sig-inl" data-cc-mw hidden>${esc(T('Minutes'))} <input type="text" data-cc-min value="30 ; 60 ; 120" size="14"></label><button type="button" class="cl-tb cl-pri" data-cc-go>${esc(T('Calculer'))}</button></div>
            <div data-cc-job></div><p class="cc-say" data-cc-say aria-live="polite"></p><p class="cl-warn" data-cc-warn hidden></p><div class="clo-row"><button type="button" class="cl-tb cl-pri" data-cc-add hidden>${esc(T('Ajouter à la carte'))}</button></div>
            ${adv(`<div class="clo-grid"><label>${esc(T('Vitesse sur les routes (km/h)'))}<input type="number" data-cc-kmh min="0.5" max="130" step="0.5" value="${S0.pied.route}"></label><label>${esc(T('Colonne qui dit la sorte de route'))}<select data-cc-class></select></label><label>${esc(T('Colonne des sens uniques'))}<select data-cc-one></select></label><label>${esc(T('Recoller les bouts à moins de (m)'))}<input type="number" data-cc-tol min="0" max="200" value="5"></label></div><label>${esc(T('Chercher le chemin'))} <select data-cc-by><option value="temps">${esc(T('le plus rapide'))}</option><option value="distance">${esc(T('le plus court'))}</option></select></label><label class="cl-chk"><input type="checkbox" data-cc-cross checked> ${esc(T('Deux routes qui se croisent communiquent'))}</label>`)}
            <p class="cl-mini">${esc(T('Vitesses : des ordres de grandeur, à changer dans les réglages. Le résultat n’est juste que si toutes les routes de l’époque sont dessinées.'))}</p>`,
            ll => { if (op() === 'iso') { A0 = ll; } else if (next === 'a') { A0 = ll; B0 = null; next = 'b'; } else { B0 = ll; next = 'a'; } put(); if (op() === 'iso' || B0) go(); else say(T('Clique maintenant l’arrivée.')); });
        const $ = s => d.querySelector(s), op = () => d.querySelector('[name="ccop"]:checked').value, say = (t, bad) => { $('[data-cc-say]').textContent = t; $('[data-cc-say]').classList.toggle('is-bad', !!bad); };
        const put = () => { $('[data-cc-a]').value = A0 ? llText(A0) : ''; $('[data-cc-b]').value = B0 ? llText(B0) : ''; const o = Q2U().state(tool); o.line = null; o.polys = null; marks(tool, [...(A0 ? [[A0, 'A']] : []), ...(B0 ? [[B0, 'B', 'b']] : [])]); };
        const chosen = () => nets.filter(x => d.querySelector(`[data-cc-net][value="${CSS.escape(x.L.id)}"]`)?.checked);
        const cols = () => { const fs = fieldsOf(FC(chosen().flatMap(x => x.fc.features))); for (const k of ['class', 'one']) { const s = $(`[data-cc-${k}]`), v = s.value; s.innerHTML = optH('', T('— aucune —'), v) + fs.map(f => optH(f.key, f.key, v)).join(''); } };
        async function graph(J) { const mode = $('[data-cc-mode]').value, L = chosen(); if (!L.length) throw new Error(T('Coche au moins un calque de routes.')); const o = {tolM: num($('[data-cc-tol]').value, 5), classField: $('[data-cc-class]').value, speeds: $('[data-cc-class]').value ? {...S0[mode], route: num($('[data-cc-kmh]').value, 4.5)} : null, speed: num($('[data-cc-kmh]').value, 4.5), onewayField: $('[data-cc-one]').value, cross: $('[data-cc-cross]').checked}, key = JSON.stringify([L.map(x => x.L.id), o]);
            if (!G || key !== gKey) { const F = []; for (const x of L) F.push(...(await U().fcOf(tool, x.L.id)).features.filter(f => /Line/.test(f.geometry?.type || ''))); G = await NET().build(F, {...o, ...J, progress: p => J.progress(p * .6)}); gKey = key; } return G; }
        async function go() {
            A0 = readLL($('[data-cc-a]').value) || A0; B0 = readLL($('[data-cc-b]').value) || B0; const iso = op() === 'iso'; if (!A0 || (!iso && !B0)) { say(iso ? T('Clique d’abord la carte, ou écris les coordonnées.') : T('Clique le départ puis l’arrivée, ou écris leurs coordonnées.'), true); return; }
            res = null; $('[data-cc-add]').hidden = true; const W = $('[data-cc-warn]'); W.hidden = true; say(''); const J = job($('[data-cc-job]'), $('[data-cc-go]')), o = Q2U().state(tool), nm = T(MODES.find(m => m[0] === $('[data-cc-mode]').value)[1]);
            try { const g = await graph(J), foot = {offKmh: S0.pied.autre || 4};
                if (iso) { const mins = [...new Set(String($('[data-cc-min]').value).split(/[;\s]+/).map(Number).filter(m => m > 0 && m <= 6000))].sort((a, b) => a - b); if (mins.length > 6) throw new Error(T('{m} durées au plus : tu en as écrit {n}.', {m: 6, n: mins.length})); if (!mins.length) throw new Error(T('Écris au moins une durée en minutes.')); const z = await NET().isochrones(g, A0, mins, {...foot, ...J, progress: p => J.progress(.6 + p * .4)}); if (!z.features.length) throw new Error(z.warn || T('Aucune route assez près de ce point.'));
                    res = {iso: true, fc: FC(z.features.map(f => ({...f, properties: {...f.properties, name: fmtMin(f.properties.minutes), km2: Math.round(f.properties.km2 * 10) / 10}}))), nm}; o.polys = z.features.map(f => f.geometry); o.line = null; tool.drawMap(); const big = res.fc.features[0].properties; say(T('{m} : en {t}, on atteint un secteur de {k} km².', {m: nm, t: big.name, k: fr(big.km2, 1)})); if (z.warn || g.warn) { W.textContent = '⚠ ' + (z.warn || g.warn); W.hidden = false; } }
                else { const r = NET().route(g, A0, B0, {by: $('[data-cc-by]').value, ...foot}); if (r.error) throw new Error(r.error); res = {r, nm}; o.line = [r.coords]; o.polys = null; tool.drawMap(); const off = r.offM.reduce((s, q) => s + q, 0); say(T('{m} : {k} km, environ {t}.', {m: nm, k: fr(r.km, 1), t: fmtMin(r.minutes)}) + (off > 50 ? ' ' + T('Dont {n} m hors des routes.', {n: fr(off, 0)}) : '')); if (r.warn || g.warn) { W.textContent = '⚠ ' + (r.warn || g.warn); W.hidden = false; } }
                $('[data-cc-add]').hidden = false;
            } catch (e) { say((e.stopped ? '' : '⚠ ') + (e.message || String(e)), !e.stopped); } finally { J.done(); }
        }
        d.addEventListener('change', e => { if (e.target.name === 'ccop') { const i = op() === 'iso'; $('[data-cc-bw]').hidden = i; $('[data-cc-mw]').hidden = !i; next = 'a'; } if (e.target.matches('[data-cc-mode]')) $('[data-cc-kmh]').value = S0[e.target.value].route; if (e.target.matches('[data-cc-net]')) cols(); });
        $('[data-cc-go]').addEventListener('click', go); d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-cc-a],[data-cc-b],[data-cc-min]')) { e.preventDefault(); go(); } });
        $('[data-cc-add]').addEventListener('click', () => { if (!res) return; const text = $('[data-cc-say]').textContent, w = $('[data-cc-warn]').textContent, seq = ['#fdd49e', '#fc8d59', '#d7301f', '#7f0000', '#5b0f0f', '#2b0000'], n = res.iso ? res.fc.features.length : 0;
            const L = res.iso ? dataLayer(T('Zones de temps — {m}', {m: res.nm}), res.fc, {role: 'land', fillOpacity: .35, strokeWidth: 1.2, labels: true, valueBy: 'name', catColors: Object.fromEntries(res.fc.features.map((f, i) => [f.properties.name, seq[Math.max(0, n - 1 - i) === 0 ? 2 : i % 2]]))})
                : dataLayer(T('Chemin — {m}', {m: res.nm}), FC([poly({type: 'LineString', coordinates: res.r.coords}, {name: `${fr(res.r.km, 1)} km · ${fmtMin(res.r.minutes)}`, km: Math.round(res.r.km * 100) / 100, minutes: Math.round(res.r.minutes)})]), {role: 'line', stroke: '#d7301f', strokeWidth: 3, labels: true}, {meta: {kind: 'lines'}});
            U().closeDock(tool); addResult(tool, [L], {tool: 'chemins', label: T('🛣️ Chemins'), sentence: `${text} ${w}`.trim(), params: {A: A0, B: B0, mode: res.nm}}); });
        cols(); say(T('Clique le départ sur la carte.')); return d;
    }

    const api = {openShapes, openStats, openKrige, openRaster, openWatershed, openRoutes, safeData, layersOf, fieldsOf, places, win, job, radios, adv, pc, optH, values, dataLayer, addResult, gridLayer, packGrid, unpackGrid, niceBounds, rampClasses, reliefR, viewBox, readLL, picker, marks, lname, FC, num, clamp, fr, T, esc, toast, stopErr, PAL};
    ext.carteCalculsUi = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
