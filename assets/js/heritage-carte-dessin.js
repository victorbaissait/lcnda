/* LCNDA — 🖌 Carte à dessiner : MODIFIER et DESSINER (fonctions 15 à 18), chargé à la demande par heritage-carte-donnees.js.
 *  ✏️ points à déplacer, ajouter, retirer ; bord entier ; forme entière ; couper ; trou ; île ; remodeler ; décaler ; simplifier ; angles droits.
 *  🧲 accrochage (points, milieux, traits, distance en pixels, calques) et bords partagés : la limite de deux parcelles bouge pour les deux.
 *  📐 angle, longueur, coordonnées tapées ; angles droits ; distance depuis deux points connus. 🩺 vérifier et réparer.
 *  Souris, doigt et clavier : pendant un tracé, deux doigts ou le bouton du milieu bougent la carte ; sur la carte, « , » et « . » vont d'un point (ou d'une forme) à l'autre, les flèches le déplacent (Maj : plus loin), Inser en ajoute un,
 *  Suppr le retire ; en dessin, les flèches bougent la croix, Espace pose un point, Entrée finit, Échap annule. Chaque geste = une étape ↶.
 *  Toute la géométrie vient de carteGeometrie (app-carte-geometrie-core.js) ; les données passent par carteDonnees.data.
 *
 *  API : window.LCNDA_EXT.carteDessin = {openEdit(tool, {lid, tool}), openCheck(tool), state(tool),
 *    P: calculs purs, essayés dans Node : {parseLL(texte) → [lon, lat]|null, shiftGeom(geom, [dLon, dLat]), insertShared(features, a, b, c, tolM), deleteShared(features, i, adr, shared), weld(features, i, tolM),
 *       reshapeShared(features, i, ligne, shared) → {features, changed}, buildSnap(listes, view, sauf)}}
 *  Réglages gardés : genealogie-carte-libre → {snap: {on, px, vertex, mid, seg, all, shared}}.
 *  Textes : assets/i18n/src/carte-donnees-dessin.tsv. Essai : tests/test-carte-donnees-dessin.js. */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const G = () => ext.carteGeometrie;

    /* ═════════ calculs purs ═════════ */
    /** « 48,8566 2,3522 », « 48.8566, 2.3522 », « 48°51'24" N 2°21'8" E », « 2.35 E 48.85 N » → [lon, lat] (sans lettre : latitude d'abord) */
    function parseLL(s) {
        const t = String(s || '').trim().toUpperCase().replace(/(\d),(\d)/g, (m, a, b, i, all) => (/\.\d/.test(all) ? `${a} ${b}` : `${a}.${b}`)).replace(/[;,]/g, ' ').replace(/[’′]/g, "'").replace(/[”″]/g, '"').replace(/''/g, '"');
        const re = /([NSEOW])?\s*([-+]?\d+(?:\.\d+)?)\s*°?\s*(?:(\d+(?:\.\d+)?)\s*'\s*)?(?:(\d+(?:\.\d+)?)\s*"\s*)?([NSEOW](?![A-Z]))?/g, v = []; let m, rest = t;
        while ((m = re.exec(t)) && v.length < 3) { if (!m[0].trim()) { re.lastIndex++; continue; } const L = m[1] || m[5] || '', a = Math.abs(+m[2]) + (+m[3] || 0) / 60 + (+m[4] || 0) / 3600; v.push([(/^-/.test(m[2]) || /[SOW]/.test(L) ? -1 : 1) * a, L]); rest = rest.replace(m[0], ' '); }
        if (v.length !== 2 || rest.trim()) return null; let [a, b] = v; if (/[EOW]/.test(a[1]) || /[NS]/.test(b[1])) [a, b] = [b, a]; if (/[EOW]/.test(a[1]) || /[NS]/.test(b[1])) return null;
        return Math.abs(a[0]) <= 90 && Math.abs(b[0]) <= 180 ? [b[0], a[0]] : null;
    }
    const walk = (c, f) => (typeof c?.[0] === 'number' ? f(c) : c.map(x => walk(x, f)));
    const shiftGeom = (g, d) => ({...g, coordinates: walk(g.coordinates, c => [c[0] + d[0], c[1] + d[1], ...c.slice(2)])});
    const ringsOf = g => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : g?.type === 'LineString' ? [[g.coordinates]] : g?.type === 'MultiLineString' ? g.coordinates.map(l => [l]) : []);
    const near = (a, b, tol) => Math.abs(a[1] - b[1]) < .01 && G().distanceM(a, b) <= tol;
    /** ajoute le point c sur le bord a–b dans toutes les formes qui ont ce bord */
    function insertShared(features, a, b, c, tolM = .01) {
        let n = 0; const out = features.map(f => { let g = f.geometry; const R = ringsOf(g); for (let p = 0; p < R.length; p++) for (let r = 0; r < R[p].length; r++) { const l = R[p][r]; for (let i = 0; i < l.length - 1; i++) if ((near(l[i], a, tolM) && near(l[i + 1], b, tolM)) || (near(l[i], b, tolM) && near(l[i + 1], a, tolM))) { n++; return {...f, geometry: G().insertVertex(g, {part: p, ring: r, vertex: i}, c)}; } } return f; });
        return {features: out, n};
    }
    /** les deux points d'à côté, dans le même contour (null au bout d'un trait) */
    const sides = (g, a) => { const R = G().vertices(g).filter(v => v.part === a.part && v.ring === a.ring).map(v => v.c), n = R.length, w = /Polygon$/.test(g.type); return [R[a.vertex - 1] || (w ? R[n - 1] : null), R[a.vertex + 1] || (w ? R[0] : null)]; };
    /** retire un point (et le même point dans une voisine, si le bord y est le même des deux côtés : un coin commun à trois parcelles reste chez les autres) */
    function deleteShared(features, i, adr, shared = true) {
        const c = G().vertices(features[i].geometry).find(v => v.part === adr.part && v.ring === adr.ring && v.vertex === adr.vertex)?.c; if (!c) return features;
        const out = features.slice(), S0 = sides(features[i].geometry, adr), eq = (a, b) => (a && b ? near(a, b, .01) : a === b); out[i] = {...features[i], geometry: G().deleteVertex(features[i].geometry, adr)};
        if (shared && !/Point$/.test(features[i].geometry.type)) G().whereVertex(features, c).filter(w => { const f = features[w.feature]; if (w.feature === i || f.ref || /Point$/.test(f.geometry.type)) return false; const s = sides(f.geometry, w); return (eq(s[0], S0[0]) && eq(s[1], S0[1])) || (eq(s[0], S0[1]) && eq(s[1], S0[0])); })
            .reverse().forEach(w => { try { out[w.feature] = {...out[w.feature], geometry: G().deleteVertex(out[w.feature].geometry, w)}; } catch (_) {} });
        return out;
    }
    /** un point posé sur le bord d'une voisine : elle le reçoit aussi (à 2 cm près), et la forme i reçoit les leurs ; le reste ne change pas */
    function weld(features, i, tolM = .02) {
        const poly = f => /Polygon$/.test(f?.geometry?.type || ''); if (!poly(features[i])) return features; const b = gbox(features[i].geometry), e = 1e-6, L = [];
        features.forEach((f, k) => { if (k !== i && (f?.ref || !poly(f))) return; const q = gbox(f.geometry); if (q[0] <= b[2] + e && q[2] >= b[0] - e && q[1] <= b[3] + e && q[3] >= b[1] - e) L.push(k); });
        if (L.length < 2) return features; const r = G().nodeTopology(L.map(k => features[k]), {tolM}); if (!r.added && !r.moved) return features;
        const out = features.slice(); L.forEach((k, n) => { out[k] = r.features[n]; }); return out;
    }
    /** remodèle le bord de la forme i ; une voisine suit seulement si les deux surfaces réunies ne changent pas (donc ni trou ni recouvrement) */
    function reshapeShared(features, i, line, shared = true) {
        const A0 = features[i].geometry, A1 = G().reshape(A0, line), out = features.slice(), changed = [i]; out[i] = {...features[i], geometry: A1}; if (!shared || !/Polygon$/.test(A0.type)) return {features: out, changed};
        const a0 = G().areaM2(A0), a1 = G().areaM2(A1); new Set(G().sharedEdges(features).flatMap(e => (e.a === i ? [e.b] : e.b === i ? [e.a] : []))).forEach(j => { if (features[j].ref) return; try { const b0 = G().areaM2(features[j].geometry), B = G().reshape(features[j].geometry, line), sum = G().areaM2(B) + a1; if (Math.abs(sum - a0 - b0) <= 1e-6 * (a0 + b0) + .01) { out[j] = {...features[j], geometry: B}; changed.push(j); } } catch (_) {} });
        return {features: out, changed};
    }
    const gbox = g => { const b = [Infinity, Infinity, -Infinity, -Infinity]; if (g?.coordinates) walk(g.coordinates, c => { b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]); return c; }); return b; };
    /** l'index d'accrochage : seulement ce qui se voit, sans les formes qu'on est en train de bouger */
    function buildSnap(lists, view, except = new Set()) { const F = []; lists.forEach(l => l.forEach(f => { if (!f?.geometry || except.has(f)) return; const b = gbox(f.geometry); if (b[0] <= view[2] && b[2] >= view[0] && b[1] <= view[3] && b[3] >= view[1]) F.push(f); })); return F.length ? G().snapIndex(F) : null; }
    const P = {parseLL, shiftGeom, insertShared, deleteShared, weld, reshapeShared, buildSnap, gbox};
    if (typeof document === 'undefined') { ext.carteDessin = {P}; if (typeof module !== 'undefined' && module.exports) module.exports = P; return; }

    /* ═════════ l'écran ═════════ */
    const A = () => root.LCNDA_APP || {}, C = () => ext.carteLibre, S = () => ext.carteLibreSig, U = () => ext.carteLibreSigUi, D = () => ext.carteDonnees.data, H = ext.carteDonneesUi.H, {esc, btn, adv, radio, say, busy, msgP, toast, nf, clone} = H;
    const PREF = 'genealogie-carte-libre';
    const SNAP0 = {on: true, px: 12, vertex: true, mid: false, seg: true, all: true, shared: true};
    const snapPref = () => { try { return {...SNAP0, ...(JSON.parse(localStorage.getItem(PREF) || '{}').snap || {})}; } catch (_) { return {...SNAP0}; } };
    const keepSnap = s => { try { localStorage.setItem(PREF, JSON.stringify({...JSON.parse(localStorage.getItem(PREF) || '{}'), snap: s})); } catch (_) {} };
    const states = new WeakMap(), state = tool => states.get(tool.el) || null;
    const live = tool => D().live(tool);
    const svgOf = tool => tool.el.querySelector('[data-cl-map] svg');
    const prOf = tool => { const v = live(tool).view; return C().project(v.bbox, v.width, v.height, v.projection); };
    const svgPt = (tool, e) => { const m = svgOf(tool)?.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; };
    const scale = tool => svgOf(tool)?.getScreenCTM()?.a || 1; // pixels de l'écran par unité du dessin
    const r7 = c => [Math.round(c[0] * 1e7) / 1e7, Math.round(c[1] * 1e7) / 1e7];
    const fmtM = m => (m >= 1000 ? nf(m / 1000, 3) + ' km' : nf(m, m < 100 ? 2 : 1) + ' m');
    const fmtLL = c => `${c[1].toFixed(6)}, ${c[0].toFixed(6)}`;
    const feats = (tool, st) => tool.dataOf(st.lid)?.features || [];
    const isPt = g => /Point$/.test(g?.type || ''), isPoly = g => /Polygon$/.test(g?.type || '');

    const TOOLS = [['pts', '↖', SENS('Points', 'points'), 'Glisse un point ; le petit rond au milieu d’un bord en ajoute un.'], ['edge', '⟷', 'Bouger un bord', 'Glisse un bord : les deux bouts suivent, et la voisine aussi.'], ['move', '✥', 'Déplacer la forme', 'Glisse la forme entière.'],
        ['add', '✎', 'Nouvelle forme', 'Pose les points, puis « Finir ».'], ['split', '✂', 'Couper', 'Trace une ligne qui traverse la forme de part en part.'], ['hole', '◎', 'Trou', 'Trace le contour du trou dans la forme choisie.'], ['part', '⊕', 'Île', 'Trace un morceau de plus pour la forme choisie.'], ['reshape', '〰', 'Remodeler un bord', 'Trace le nouveau bord : il doit traverser l’ancien deux fois.']];
    const DRAWS = ['add', 'split', 'hole', 'part', 'reshape'];

    function openEdit(tool, {lid = '', mode = 'pts'} = {}) {
        lid = lid || H.pickLid(tool, L => L.type === 'source'); if (!lid) { toast(T('Aucun calque de données sur la carte. Dessine d’abord : 🧰 Outils → « Dessiner ».')); return null; }
        const st = {tool, lid, mode, sel: -1, v: null, pts: [], cur: null, snap: snapPref(), drag: null, geom: 'zone', A: null, B: null, take: '', idx: null, hit: null};
        const d = U().dock(tool, T('✎ Modifier une forme'), `<div class="clo-row"><label class="sig-inl">${esc(T('Calque'))} <select name="lay">${H.lopts(tool, lid, L => L.type === 'source')}</select></label><label class="sig-inl">${esc(T('Forme'))} <select name="shape"></select></label></div>
            <div data-cd-own></div>
            <div class="cd-tools" role="radiogroup" aria-label="${esc(T('Outil'))}">${TOOLS.map(([k, i, l]) => `<button type="button" class="cl-tb" role="radio" data-cd-tool="${k}" aria-checked="false"><span aria-hidden="true">${i}</span> ${esc(T(l))}</button>`).join('')}</div>
            <p class="cl-mini" data-cd-help></p><div data-cd-ctx></div>${msgP}
            <details class="cd-adv" data-cd-prec><summary>${esc(T('📐 Angle, longueur, coordonnées'))}</summary><div class="cd-adv-b">
                <div class="clo-row"><label>${esc(T('Longueur (m)'))} <input type="text" name="len" inputmode="decimal" size="7"></label><label>${esc(T('Angle (°)'))} <input type="text" name="ang" inputmode="decimal" size="5"></label><select name="from" aria-label="${esc(T('Angle compté depuis'))}"><option value="nord">${esc(T('depuis le nord'))}</option><option value="trait">${esc(T('depuis le trait d’avant'))}</option></select>${btn('polar', 'Poser', {icon: '📌'})}</div>
                <div class="clo-row"><label class="cl-chk"><input type="checkbox" name="right"> ${esc(T('Angles droits forcés'))}</label><label>${esc(T('Angle par pas de'))} <select name="step"><option value="0">${esc(T('libre'))}</option><option>15</option><option>30</option><option>45</option></select></label></div>
                <div class="clo-row"><label>${esc(T('Coordonnées'))} <input type="text" name="ll" size="22" placeholder="48.8566, 2.3522"></label>${btn('ll', 'Poser', {icon: '📌'})}</div>
                <fieldset class="clo-fs"><legend>${esc(T('Distance depuis deux points connus'))}</legend><div class="clo-row">${btn('takeA', 'Point A', {pressed: false})}<label>${esc(T('à (m)'))} <input type="text" name="ra" inputmode="decimal" size="7"></label>${btn('takeB', 'Point B', {pressed: false})}<label>${esc(T('à (m)'))} <input type="text" name="rb" inputmode="decimal" size="7"></label></div><div class="clo-row">${btn('two0', 'Poser à gauche de A → B')}${btn('two1', 'Poser à droite')}</div><p class="cl-mini" data-cd-ab></p></fieldset></div></details>
            <details class="cd-adv"><summary>${esc(T('🧲 Accrochage et bords partagés'))}</summary><div class="cd-adv-b">
                <label class="cl-chk"><input type="checkbox" name="s_on"> ${esc(T('Accrocher'))}</label><div class="clo-row"><label class="cl-chk"><input type="checkbox" name="s_vertex"> ${esc(T('aux points des formes'))}</label><label class="cl-chk"><input type="checkbox" name="s_mid"> ${esc(T('aux milieux'))}</label><label class="cl-chk"><input type="checkbox" name="s_seg"> ${esc(T('aux traits'))}</label></div>
                <label class="sig-inl">${esc(T('Distance'))} <input type="range" name="s_px" min="4" max="50" step="1"> <output data-cd-px></output></label>
                <label class="cl-chk"><input type="checkbox" name="s_all"> ${esc(T('À tous les calques visibles (sinon, seulement ce calque)'))}</label>
                <label class="cl-chk"><input type="checkbox" name="s_shared"> ${esc(T('Bords partagés : un point commun à deux formes bouge pour les deux'))}</label></div></details>
            <details class="cd-adv"><summary>${esc(T('⚙️ Décaler, simplifier, équerrer ▸'))}</summary><div class="cd-adv-b">
                <div class="clo-row"><label>${esc(T('Décaler de (m)'))} <input type="text" name="off" inputmode="decimal" size="7" value="10"></label><select name="join" aria-label="${esc(T('Coins'))}"><option value="round">${esc(T('coins ronds'))}</option><option value="mitre">${esc(T('coins pointus'))}</option><option value="bevel">${esc(T('coins coupés'))}</option></select><label class="cl-chk"><input type="checkbox" name="offnew" checked> ${esc(T('garder l’original'))}</label>${btn('offset', 'Décaler en parallèle', {icon: '⇉'})}</div><p class="cl-mini">${esc(T('Zone : + agrandit, − rétrécit. Trait : + à gauche du tracé, − à droite.'))}</p>
                <div class="clo-row"><label>${esc(T('Simplifier à (m)'))} <input type="text" name="tol" inputmode="decimal" size="7" value="5"></label><label class="cl-chk"><input type="checkbox" name="simall"> ${esc(T('tout le calque'))}</label>${btn('simplify', 'Simplifier', {icon: '〽'})}</div>
                <div class="clo-row">${btn('ortho', 'Rendre droits les angles presque droits', {icon: '∟'})}</div></div></details>
            <details class="cd-adv"><summary>${esc(T('⌨️ Au clavier, au doigt'))}</summary><div class="cd-adv-b"><p class="cl-mini">${esc(T('Sur la carte : « , » et « . » passent d’un point (ou d’une forme) à l’autre ; les flèches le déplacent (avec Maj : plus loin) ; Inser ajoute un point, Suppr le retire. En dessin : les flèches bougent la croix, Espace pose un point, Entrée finit, Échap annule.'))}</p><p class="cl-mini">${esc(T('Pendant un tracé, la carte bouge avec deux doigts, ou avec le bouton du milieu de la souris ; la molette zoome.'))}</p></div></details>`,
        {wide: true, onClose: () => { states.delete(tool.el); svgOf(tool)?.querySelector('g.cd-over')?.remove(); tool.el.classList.remove('cd-editing'); }});
        st.d = d; states.set(tool.el, st); U().startMode(tool, 'q2'); tool.el.classList.add('cd-editing'); bind(tool); const $ = q => d.querySelector(q);
        Object.keys(SNAP0).forEach(k => { const x = $(`[name=s_${k}]`); if (x.type === 'checkbox') x.checked = !!st.snap[k]; else x.value = st.snap[k]; }); const pxOut = () => { $('[data-cd-px]').textContent = T('{n} pixels', {n: st.snap.px}); }; pxOut();

        st.setMode = m => { st.mode = m; st.pts = []; st.v = null; st.take = ''; st.cur = null; st.idx = null; paint(tool); };
        d.addEventListener('change', e => { const n = e.target.name; if (n === 'lay') { st.lid = e.target.value; st.sel = -1; st.v = null; st.pts = []; st.idx = null; paint(tool); } if (n === 'shape') { pick(tool, +e.target.value, true); } if (n === 'geom') { st.geom = e.target.value; st.pts = []; paint(tool); }
            if (n?.startsWith('s_')) { st.snap[n.slice(2)] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; keepSnap(st.snap); st.idx = null; pxOut(); } });
        d.addEventListener('input', e => { if (e.target.name === 's_px') { st.snap.px = +e.target.value; pxOut(); } });
        d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[type=text]')) { const k = {ll: 'll', len: 'polar', ang: 'polar', off: 'offset', tol: 'simplify', vll: 'vll'}[e.target.name]; if (k) { e.preventDefault(); $(`[data-cd=${k}]`)?.click(); } } });
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.cdTool) { st.setMode(b.dataset.cdTool); return; } const f = ACT[b.dataset.cd]; if (f) busy(d, b, '', () => f(tool, st)); });
        paint(tool); return d;
    }
    const numIn = (st, n) => { const s = st.d.querySelector(`[name=${n}]`).value.replace(/\s/g, '').replace(',', '.'); return s === '' ? null : Number.isFinite(+s) ? +s : NaN; };
    const needNum = (st, n, lab) => { const v = numIn(st, n); if (v == null || Number.isNaN(v)) { st.d.querySelector(`[name=${n}]`).focus(); throw new Error(T('« {c} » : il faut un nombre.', {c: T(lab)})); } return v; };
    const editable = (tool, st) => { const L = live(tool).layers.find(x => x.id === st.lid); return !!L?.data?.features && !L.source; };
    const chosen = (tool, st) => { const f = feats(tool, st)[st.sel]; if (!f) throw new Error(T('Choisis d’abord une forme : clique-la sur la carte.')); if (f.ref) throw new Error(T('Cette ligne vient de l’arbre : elle se change sur sa fiche.')); return f; };
    /** écrit de nouvelles formes : une étape ↶ */
    function write(tool, st, features, message, {key = '', sel = st.sel} = {}) {
        const put = s => { const L = s.layers.find(x => x.id === st.lid); if (L) D().put(s, L, features); }; st.sel = sel; st.idx = null;
        if (key) { tool.mutate(put, key); paint(tool); return; }
        const s = D().draft(tool); put(s); D().commit(tool, s, message); paint(tool);
    }
    /** bords partagés : les voisines reçoivent le point posé sur leur bord ; le point choisi reste choisi */
    function welded(st, F) {
        const f = F[st.sel]; if (!st.snap.shared || !f) return F; const at = st.v && G().vertices(f.geometry).find(v => sameV(v, st.v))?.c, W = P.weld(F, st.sel); if (!at || W === F) return W;
        const d2 = q => (q.c[0] - at[0]) ** 2 + (q.c[1] - at[1]) ** 2, v = G().vertices(W[st.sel].geometry).reduce((a, q) => (!a || d2(q) < d2(a) ? q : a), null); st.v = {part: v.part, ring: v.ring, vertex: v.vertex}; return W;
    }
    const own = async (tool, st) => { const {spec, L, copied} = await D().own(tool, st.lid); if (copied) { D().commit(tool, spec, T('✓ « {n} » est maintenant une copie à toi (sans personne vivante)', {n: L.name})); st.sel = -1; } paint(tool); };
    const doneMsg = (st, text) => say(st.d, text);

    const ACT = {
        own, finish: (t, st) => finish(t), undo1: (t, st) => { st.pts.pop(); paint(t); }, drop: (t, st) => { st.pts = []; paint(t); },
        prev: (t, st) => step(t, -1), next: (t, st) => step(t, 1), ins: (t, st) => insertHere(t), del: (t, st) => deleteHere(t),
        vll: (t, st) => { const c = parseLL(st.d.querySelector('[name=vll]').value); if (!c) throw new Error(T('Coordonnées illisibles (exemple : 48.8566, 2.3522).')); moveV(t, c); },
        ll: (t, st) => { const c = parseLL(st.d.querySelector('[name=ll]').value); if (!c) throw new Error(T('Coordonnées illisibles (exemple : 48.8566, 2.3522).')); place(t, c, true); },
        polar: (t, st) => { const l = needNum(st, 'len', 'Longueur (m)'), a = needNum(st, 'ang', 'Angle (°)'), from = lastOf(t, st); if (!from.p) throw new Error(T('Pose d’abord un premier point.')); if (st.d.querySelector('[name=from]').value === 'trait' && !from.prev) throw new Error(T('Il faut un trait avant celui-ci.')); place(t, G().constrain(from.p, from.p, {prev: from.prev, angle: a, angleFrom: st.d.querySelector('[name=from]').value, lengthM: l}).c, true); },
        takeA: (t, st) => { st.take = st.take === 'A' ? '' : 'A'; paint(t); }, takeB: (t, st) => { st.take = st.take === 'B' ? '' : 'B'; paint(t); }, two0: (t, st) => two(t, st, 0), two1: (t, st) => two(t, st, 1),
        rmshape: (t, st) => { const f = chosen(t, st), F = feats(t, st).slice(); F.splice(st.sel, 1); st.v = null; write(t, st, F, T('Forme « {n} » supprimée', {n: H.nameOf(f, st.sel)}), {sel: -1}); },
        rmring: (t, st) => { const f = chosen(t, st), F = feats(t, st).slice(), v = st.v; if (!v) throw new Error(T('Choisis d’abord un point du trou ou du morceau à retirer.')); F[st.sel] = {...f, geometry: v.ring > 0 ? G().removeHole(f.geometry, v) : G().removePart(f.geometry, v.part)}; st.v = null; write(t, st, F, T(v.ring > 0 ? '✓ Trou retiré' : '✓ Morceau retiré')); },
        form: (t, st) => { chosen(t, st); return ext.carteDonneesUi.editRow(t, st.lid, st.sel); },
        offset: (t, st) => { const f = chosen(t, st), m = needNum(st, 'off', 'Décaler de (m)'); if (!m) return; if (isPt(f.geometry)) throw new Error(T('Un point ne se décale pas en parallèle.')); const g = G().offset(f.geometry, m, {join: st.d.querySelector('[name=join]').value}); if (!g) throw new Error(T('Trop rétréci : la forme disparaît.')); const F = feats(t, st).slice(); if (st.d.querySelector('[name=offnew]').checked) { F.push({type: 'Feature', geometry: g, properties: {...f.properties, ...(f.properties?.name ? {name: `${f.properties.name} (${m > 0 ? '+' : '−'}${nf(Math.abs(m), 2)} m)`} : {})}}); write(t, st, F, T('✓ Forme décalée ajoutée'), {sel: F.length - 1}); } else { F[st.sel] = {...f, geometry: g}; st.v = null; write(t, st, F, T('✓ Forme décalée')); } },
        simplify: async (t, st) => { const tol = needNum(st, 'tol', 'Simplifier à (m)'); if (!(tol > 0)) throw new Error(T('La distance doit être plus grande que zéro.')); const all = st.d.querySelector('[name=simall]').checked, F = feats(t, st); if (!all) chosen(t, st); const src = all ? F : [F[st.sel]], r = await G().simplify(src, tol, {topo: true}); if (feats(t, st) !== F) throw new Error(T('Les données ont changé pendant le calcul : recommence.'));
            const out = all ? F.map((f, i) => (f.ref ? f : {...f, geometry: r.features[i].geometry})) : F.map((f, i) => (i === st.sel ? {...f, geometry: r.features[0].geometry} : f)); st.v = null; write(t, st, out, T('✓ Simplifié : {a} → {b} points', {a: nf(r.before), b: nf(r.after)})); doneMsg(st, T('✓ Simplifié : {a} → {b} points', {a: nf(r.before), b: nf(r.after)}) + (!all && isPoly(F[st.sel].geometry) && st.snap.shared ? ' ' + T('Une forme seule : son bord peut ne plus coller à celui de sa voisine. « tout le calque » garde les bords communs.') : '')); },
        ortho: (t, st) => { const f = chosen(t, st), g = G().orthogonalize(f.geometry), F = feats(t, st).slice(); F[st.sel] = {...f, geometry: g}; st.v = null; write(t, st, F, T('✓ Angles rendus droits')); },
    };
    function two(tool, st, k) { if (!st.A || !st.B) throw new Error(T('Choisis d’abord les points A et B sur la carte.')); const a = needNum(st, 'ra', 'Point A'), b = needNum(st, 'rb', 'Point B'), R = G().twoDistances(st.A, a, st.B, b); if (!R.length) throw new Error(T('Aucun endroit n’est à ces deux distances à la fois : A et B sont à {d} l’un de l’autre.', {d: fmtM(G().distanceM(st.A, st.B))})); place(tool, R[Math.min(k, R.length - 1)], true); }
    /** le point d'où partent angle et longueur */
    function lastOf(tool, st) { if (DRAWS.includes(st.mode)) return {p: st.pts[st.pts.length - 1], prev: st.pts[st.pts.length - 2]}; const f = feats(tool, st)[st.sel]; if (!st.v || !f || isPt(f.geometry)) return {}; const R = G().vertices(f.geometry).filter(v => v.part === st.v.part && v.ring === st.v.ring), n = R.length, i = st.v.vertex, w = isPoly(f.geometry); return {p: R[i - 1]?.c || (w ? R[n - 1].c : null), prev: R[i - 2]?.c || (w ? R[(i - 2 + n) % n].c : null)}; }
    /** la position voulue → la position retenue : angle ou longueur imposés d'abord, sinon l'accrochage */
    function resolve(tool, st, ll, {free = false} = {}) {
        const right = st.d.querySelector('[name=right]').checked, stepDeg = +st.d.querySelector('[name=step]').value, from = DRAWS.includes(st.mode) && !st.take ? lastOf(tool, st) : {}; st.hit = null;
        if (st.snap.on && !free) { const h = snapAt(tool, st, ll); if (h && !((right || stepDeg) && from.p)) { st.hit = h; return h.c; } if (h && h.kind === 'vertex') { st.hit = h; return h.c; } }
        const len = from.p ? numIn(st, 'len') : null, ang = from.p ? numIn(st, 'ang') : null, af = st.d.querySelector('[name=from]').value, prec = st.d.querySelector('[data-cd-prec]').open;
        if (from.p && ((right && from.prev) || stepDeg || (prec && (len > 0 || Number.isFinite(ang) && ang != null)))) { const k = G().constrain(from.p, ll, {prev: from.prev, right: right && !!from.prev, stepDeg: stepDeg || undefined, ...(prec && len > 0 ? {lengthM: len} : {}), ...(prec && ang != null && Number.isFinite(ang) && (af === 'nord' || from.prev) ? {angle: ang, angleFrom: af} : {})}); return k.c; }
        return ll;
    }
    function snapAt(tool, st, ll) {
        if (!st.idx) { const s = live(tool), pr = prOf(tool), v = pr.view || s.view.bbox, except = new Set(st.drag?.except || []), lists = s.layers.filter(L => L.visible !== false && L.type === 'source' && (st.snap.all || L.id === st.lid)).map(L => tool.dataOf(L.id)?.features || []); st.idx = {i: P.buildSnap(lists, v, except)}; }
        const pr = prOf(tool), q = pr.p(ll[0], ll[1]), tolM = G().distanceM(ll, pr.inv(q[0] + st.snap.px / scale(tool), q[1])), own = DRAWS.includes(st.mode) ? st.pts : [];
        const mine = own.map(c => ({c, distM: G().distanceM(ll, c), kind: 'vertex'})).filter(x => x.distM <= tolM).sort((a, b) => a.distM - b.distM)[0]; if (mine) return mine;
        return st.idx.i ? G().snap(ll, st.idx.i, {tolM, vertices: st.snap.vertex, segments: st.snap.seg, midpoints: st.snap.mid}) : null;
    }
    const sameV = (a, b) => a && b && a.part === b.part && a.ring === b.ring && a.vertex === b.vertex;
    const coordOf = (tool, st) => G().vertices(feats(tool, st)[st.sel]?.geometry || {type: 'Point', coordinates: []}).find(v => sameV(v, st.v))?.c;
    function pick(tool, i, zoom = false) { const st = state(tool); st.sel = Number.isInteger(i) ? i : -1; st.v = null; if (zoom && st.sel >= 0) { H.show(tool, st.lid, [st.sel]); U().state(tool).sel = {lid: '', ids: new Set()}; U().redrawOver(tool); } paint(tool); }
    /** déplace le point choisi (et le même point des voisines) */
    function moved(tool, st, to, F = feats(tool, st)) {
        const f = F[st.sel], from = coordOf(tool, st); if (!f || !from) return F; to = r7(to);
        if (st.snap.shared && !isPt(f.geometry)) { const r = G().moveShared(F, from, to); return r.features.map((x, i) => (F[i].ref ? F[i] : x)); } return F.map((x, i) => (i === st.sel ? {...x, geometry: G().moveVertex(x.geometry, st.v, to)} : x)); }
    function moveV(tool, to, key = '') { const st = state(tool); chosen(tool, st); if (!st.v) throw new Error(T('Choisis d’abord un point.')); const F = moved(tool, st, to); write(tool, st, key ? F : welded(st, F), T('✓ Point déplacé'), {key}); }
    function insertHere(tool) { const st = state(tool), f = chosen(tool, st); if (!st.v || isPt(f.geometry)) throw new Error(T('Choisis d’abord un point.')); const R = G().vertices(f.geometry).filter(v => v.part === st.v.part && v.ring === st.v.ring), i = st.v.vertex, a = R[i].c, b = R[i + 1]?.c || (isPoly(f.geometry) ? R[0].c : null); if (!b) throw new Error(T('Le dernier point d’un trait : choisis celui d’avant.')); addV(tool, st, a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], {...st.v}); }
    function addV(tool, st, a, b, c, adr, key = '') { const F = feats(tool, st); let out; c = r7(c); if (st.snap.shared) out = P.insertShared(F, a, b, c).features.map((x, i) => (F[i].ref ? F[i] : x)); else out = F.map((x, i) => (i === st.sel ? {...x, geometry: G().insertVertex(x.geometry, adr, c)} : x)); st.v = {part: adr.part, ring: adr.ring, vertex: adr.vertex + 1}; write(tool, st, welded(st, out), T('✓ Point ajouté'), {key}); }
    function deleteHere(tool) { const st = state(tool); chosen(tool, st); if (!st.v) throw new Error(T('Choisis d’abord un point.')); const c = coordOf(tool, st), out = P.deleteShared(feats(tool, st), st.sel, st.v, st.snap.shared), v = st.v, rest = st.snap.shared ? G().whereVertex(out, c).filter(w => w.feature !== st.sel && isPoly(out[w.feature].geometry)).length : 0; st.v = {...v, vertex: Math.max(0, v.vertex - 1)}; write(tool, st, out, T('✓ Point retiré')); if (rest) doneMsg(st, T('Ce point est aussi un coin de {n} forme(s) voisine(s) : elles le gardent. « Vérifier les formes » te dira s’il reste un vide.', {n: rest})); }
    function step(tool, dir) { const st = state(tool), F = feats(tool, st); if (st.mode !== 'pts' || st.sel < 0) { if (F.length) pick(tool, (st.sel + dir + F.length) % F.length, true); return; } const V = G().vertices(F[st.sel].geometry); if (!V.length) return; const i = V.findIndex(v => sameV(v, st.v)); const v = V[i < 0 ? (dir > 0 ? 0 : V.length - 1) : (i + dir + V.length) % V.length]; st.v = {part: v.part, ring: v.ring, vertex: v.vertex}; paint(tool); }
    /** pose un point au tracé en cours (ou déplace le point choisi, ou prend A / B) */
    function place(tool, c, exact = false) {
        const st = state(tool); c = r7(c); if (st.take) { st[st.take] = c; st.take = ''; paint(tool); return; }
        if (!DRAWS.includes(st.mode)) { if (!exact) return; moveV(tool, c); return; }
        if (st.mode === 'add' && st.geom === 'point') { st.pts = [c]; finish(tool); return; }
        const p0 = st.pts[0], last = st.pts[st.pts.length - 1]; if (last && last[0] === c[0] && last[1] === c[1]) return; if (p0 && st.pts.length > 2 && c[0] === p0[0] && c[1] === p0[1] && closes(st)) { finish(tool); return; } st.pts.push(c); st.cur = c; paint(tool);
    }
    const closes = st => ['hole', 'part'].includes(st.mode) || (st.mode === 'add' && st.geom === 'zone');
    function finish(tool) {
        const st = state(tool), pts = st.pts.slice(), F = feats(tool, st), zone = closes(st); if (!editable(tool, st)) throw new Error(T('Fais d’abord une copie à toi de ce calque.'));
        try {
            if (st.mode === 'add') { const need = st.geom === 'point' ? 1 : st.geom === 'zone' ? 3 : 2; if (pts.length < need) throw new Error(T('Il faut {n} points au moins.', {n: need})); const g = st.geom === 'point' ? {type: 'Point', coordinates: pts[0]} : st.geom === 'zone' ? {type: 'Polygon', coordinates: [[...pts, pts[0]]]} : {type: 'LineString', coordinates: pts}; st.pts = []; const n = F.length, F2 = [...F, {type: 'Feature', geometry: g, properties: {}}]; write(tool, st, st.snap.shared ? P.weld(F2, n) : F2, T('✓ Forme ajoutée'), {sel: n}); ext.carteDonnees.afterDraw(tool, st.lid); return; }
            if (zone ? pts.length < 3 : pts.length < 2) throw new Error(T('Il faut {n} points au moins.', {n: zone ? 3 : 2}));
            if (st.mode === 'split') { const only = st.sel >= 0 ? [st.sel] : F.map((f, i) => i).filter(i => !F[i].ref); const r = G().splitFeatures(F, pts, {only}); if (!r.cut.length) throw new Error(T('La ligne ne traverse aucune forme de part en part.')); st.pts = []; write(tool, st, r.features, T('✓ Coupé : {n} forme(s) de plus', {n: r.added})); return; }
            const f = chosen(tool, st), out = F.slice();
            if (st.mode === 'reshape') { const r = P.reshapeShared(F, st.sel, pts, st.snap.shared); st.pts = []; write(tool, st, r.features, r.changed.length > 1 ? T('✓ Bord remodelé, avec {n} voisine(s)', {n: r.changed.length - 1}) : T('✓ Bord remodelé')); return; }
            const line = /LineString$/.test(f.geometry.type); out[st.sel] = {...f, geometry: st.mode === 'hole' ? G().addHole(f.geometry, [...pts, pts[0]]) : G().addPart(f.geometry, line ? pts : isPt(f.geometry) ? pts[0] : [...pts, pts[0]])}; st.pts = []; write(tool, st, out, T(st.mode === 'hole' ? '✓ Trou ajouté' : '✓ Morceau ajouté'));
        } catch (e) { st.pts = pts; paint(tool); throw e; }
    }

    /* ═════════ dessin des poignées ═════════ */
    function paint(tool) {
        const st = state(tool); if (!st?.d.isConnected) return; const d = st.d, $ = q => d.querySelector(q), F = feats(tool, st), can = editable(tool, st); if (st.sel >= F.length) { st.sel = -1; st.v = null; }
        d.querySelectorAll('[data-cd-tool]').forEach(b => { const on = b.dataset.cdTool === st.mode; b.setAttribute('aria-checked', String(on)); b.disabled = !can; });
        $('[name=shape]').innerHTML = `<option value="-1">—</option>` + F.slice(0, 1000).map((f, i) => `<option value="${i}"${i === st.sel ? ' selected' : ''}>${esc(H.nameOf(f, i).slice(0, 60))}</option>`).join('') + (st.sel >= 1000 ? `<option value="${st.sel}" selected>${esc(H.nameOf(F[st.sel], st.sel))}</option>` : '');
        $('[data-cd-own]').innerHTML = can ? '' : `<p class="cl-warn">⚠ ${esc(T('Ce calque vient de l’app : pour le modifier, fais-en une copie à toi. Elle ne contiendra aucune personne vivante et ne suivra plus l’arbre.'))}</p><div class="clo-row">${btn('own', 'Faire une copie à moi', {pri: true})}</div>`;
        const t = TOOLS.find(x => x[0] === st.mode); $('[data-cd-help]').textContent = st.take ? T('Clique le point {p} sur la carte.', {p: st.take}) : T(t[3]);
        const f = F[st.sel], ctx = $('[data-cd-ctx]'), act = ctx.contains(document.activeElement) ? document.activeElement : null, typed = act?.name === 'vll' ? {v: act.value, a: act.selectionStart, z: act.selectionEnd, was: act.defaultValue} : null; let h = '';
        const back = act && (act.dataset.cd ? `[data-cd="${act.dataset.cd}"]` : act.type === 'radio' ? `[name="${act.name}"]:checked` : act.name ? `[name="${act.name}"]` : '');
        if (DRAWS.includes(st.mode)) h = `${st.mode === 'add' ? `<div class="clo-row" role="radiogroup" aria-label="${esc(T('Sorte de forme'))}">${[['zone', 'Zone'], ['trait', 'Trait'], ['point', 'Point']].map(([k, l]) => `<label class="cl-chk"><input type="radio" name="geom" value="${k}"${st.geom === k ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</div>` : ''}<div class="clo-row">${btn('finish', 'Finir', {pri: true, icon: '✓', dis: !st.pts.length})}${btn('undo1', 'Retirer le dernier point', {icon: '⌫', dis: !st.pts.length})}${btn('drop', 'Effacer le tracé', {dis: !st.pts.length})}</div><p class="cl-mini" data-cd-live></p>`;
        else if (f) { const c = st.v && coordOf(tool, st), V = G().vertices(f.geometry), i = V.findIndex(v => sameV(v, st.v)); h = `<div class="clo-row">${btn('prev', '', {icon: '◀', title: 'Point précédent'})}<span>${esc(i >= 0 ? T('Point {i} sur {n}', {i: i + 1, n: V.length}) + (st.v.ring > 0 ? ' · ' + T('trou') : '') : T('{n} points', {n: V.length}))}</span>${btn('next', '', {icon: '▶', title: 'Point suivant'})}${btn('ins', 'Ajouter après', {icon: '＋', dis: !c || isPt(f.geometry)})}${btn('del', 'Retirer', {icon: '−', dis: !c})}</div>
            ${c ? `<div class="clo-row"><label>${esc(T('Sa position'))} <input type="text" name="vll" size="22" value="${esc(fmtLL(c))}"></label>${btn('vll', 'Déplacer là', {icon: '📌'})}</div>` : ''}
            <p class="cl-mini">${esc(isPoly(f.geometry) ? T('Surface : {a} · tour : {l}', {a: S().fmtArea(G().areaM2(f.geometry) / 1e6), l: fmtM(G().lengthM(f.geometry))}) : isPt(f.geometry) ? '' : T('Longueur : {l}', {l: fmtM(G().lengthM(f.geometry))}))}</p>
            <div class="clo-row">${st.v && (st.v.ring > 0 || /^Multi/.test(f.geometry.type)) ? btn('rmring', st.v.ring > 0 ? 'Retirer ce trou' : 'Retirer ce morceau de la forme') : ''}${btn('form', 'Sa fiche', {icon: '📝'})}${btn('rmshape', 'Supprimer la forme', {icon: '🗑'})}</div>`; }
        else h = `<p class="cl-mini">${esc(T('Clique une forme sur la carte pour la choisir.'))}</p>`;
        ctx.innerHTML = h; ctx.querySelectorAll('[data-cd=prev],[data-cd=next]').forEach(b => b.setAttribute('aria-label', b.title));
        const again = back && ctx.querySelector(back); if (again && !again.disabled) { again.focus({preventScroll: true}); if (typed && again.defaultValue === typed.was) { again.value = typed.v; again.setSelectionRange(typed.a, typed.z); } } // on reste sur le même bouton, et ce qu'on tapait n'est pas effacé
        d.querySelectorAll('[data-cd=takeA],[data-cd=takeB]').forEach(b => b.setAttribute('aria-pressed', String(st.take === b.dataset.cd.slice(4)))); $('[data-cd-ab]').textContent = [st.A && `A : ${fmtLL(st.A)}`, st.B && `B : ${fmtLL(st.B)}`].filter(Boolean).join(' · ');
        over(tool);
    }
    function over(tool, preview = null) {
        const st = state(tool), svg = svgOf(tool); if (!st || !svg) return; svg.querySelector('g.cd-over')?.remove(); const pr = prOf(tool), k = 1 / scale(tool), xy = c => pr.p(c[0], c[1]).map(v => v.toFixed(1)), line = l => l.map(c => xy(c).join(',')).join(' '); let h = '';
        const outline = (g, cls) => { if (isPt(g)) return; ringsOf(g).flat().forEach(r => { h += `<polyline points="${line(r)}" class="${cls}"/>`; }); }, dot = (c, cls, r = 5) => { const p = xy(c); h += `<circle cx="${p[0]}" cy="${p[1]}" r="${(r * k).toFixed(2)}" class="${cls}"/>`; };
        const F = preview || feats(tool, st), f = F[st.sel];
        if (preview) preview.forEach((x, i) => { if (i !== st.sel && x !== feats(tool, st)[i]) outline(x.geometry, 'cd-near'); });
        if (f?.geometry && !(st.mode === 'add')) { outline(f.geometry, 'cd-line'); const V = G().vertices(f.geometry);
            if (st.mode === 'pts' && V.length <= 3000) { if (!isPt(f.geometry) && !preview) V.forEach((v, i) => { const n = V[i + 1], same = n && n.part === v.part && n.ring === v.ring, b = same ? n.c : isPoly(f.geometry) ? V.find(x => x.part === v.part && x.ring === v.ring).c : null; if (!b) return; const a = pr.p(v.c[0], v.c[1]), q = pr.p(b[0], b[1]); if (Math.hypot(a[0] - q[0], a[1] - q[1]) > 34 * k) dot([(v.c[0] + b[0]) / 2, (v.c[1] + b[1]) / 2], 'cd-mid', 3.5); }); V.forEach(v => dot(v.c, sameV(v, st.v) ? 'cd-vx is-on' : 'cd-vx', sameV(v, st.v) ? 7 : 5)); } }
        if (st.pts.length || (DRAWS.includes(st.mode) && st.cur)) { const l = st.cur && st.pts.length ? [...st.pts, st.cur] : st.pts; if (l.length > 1) h += closes(st) && l.length > 2 ? `<polygon points="${line(l)}" class="cd-tmp is-zone"/>` : `<polyline points="${line(l)}" class="cd-tmp"/>`; st.pts.forEach(c => dot(c, 'cd-vx', 4)); }
        if (st.cur && (DRAWS.includes(st.mode) || st.take)) { const p = xy(st.cur).map(Number), s = 9 * k; h += `<path d="M${p[0] - s} ${p[1]}H${p[0] + s}M${p[0]} ${p[1] - s}V${p[1] + s}" class="cd-cross"/>`; }
        [['A', st.A], ['B', st.B]].forEach(([n, c]) => { if (!c) return; dot(c, 'cd-ab', 5); const p = xy(c); h += `<text x="${+p[0] + 8 * k}" y="${+p[1] - 6 * k}" font-size="${14 * k}" class="cd-abt">${n}</text>`; });
        if (st.hit) dot(st.hit.c, `cd-snap is-${st.hit.kind}`, 9);
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'cd-over'); g.innerHTML = h; svg.appendChild(g);
        const lv = st.d.querySelector('[data-cd-live]'); if (lv) { const a = st.pts[st.pts.length - 1]; lv.textContent = a && st.cur ? T('Longueur {l} · angle {a}° depuis le nord', {l: fmtM(G().distanceM(a, st.cur)), a: nf(G().bearing(a, st.cur), 1)}) : st.cur ? fmtLL(st.cur) : ''; }
    }

    /* ═════════ souris, doigt, clavier ═════════ */
    const HIT = e => (e.pointerType === 'touch' ? 24 : 12);
    function bind(tool) {
        const el = tool.el; if (el.dataset.cdEdit) return; el.dataset.cdEdit = '1'; const get = () => state(tool), err = e => { const st = get(); if (st) say(st.d, e.message || String(e), true); }, guard = fn => { try { return fn(); } catch (e) { err(e); return undefined; } };
        const box = () => el.querySelector('[data-cl-map]'), inMap = e => e.target.closest?.('[data-cl-map]') && !e.target.closest('.sig-dock, button, input, select, textarea'), stop = e => { e.stopPropagation(); e.preventDefault(); };
        const vAt = (st, xy, e) => { const f = feats(tool, st)[st.sel]; if (!f) return null; const pr = prOf(tool), R = HIT(e) / scale(tool); let best = null, bd = R; const V = G().vertices(f.geometry); V.forEach(v => { const p = pr.p(v.c[0], v.c[1]), q = Math.hypot(p[0] - xy[0], p[1] - xy[1]); if (q < bd) { bd = q; best = {v: {part: v.part, ring: v.ring, vertex: v.vertex}}; } }); if (best || isPt(f.geometry)) return best;
            V.forEach((v, i) => { const n = V[i + 1], b = n && n.part === v.part && n.ring === v.ring ? n.c : isPoly(f.geometry) ? V.find(x => x.part === v.part && x.ring === v.ring).c : null; if (!b) return; const m = [(v.c[0] + b[0]) / 2, (v.c[1] + b[1]) / 2], p = pr.p(m[0], m[1]), a = pr.p(v.c[0], v.c[1]), z = pr.p(b[0], b[1]), q = Math.hypot(p[0] - xy[0], p[1] - xy[1]); if (q < bd && Math.hypot(a[0] - z[0], a[1] - z[1]) > 34 / scale(tool)) { bd = q; best = {mid: {a: v.c, b, m, adr: {part: v.part, ring: v.ring, vertex: v.vertex}}}; } }); return best; };
        const segAt = (st, xy, e) => { const f = feats(tool, st)[st.sel]; if (!f || isPt(f.geometry)) return null; const pr = prOf(tool); let best = null, bd = HIT(e) / scale(tool); ringsOf(f.geometry).flat().forEach(r => { for (let i = 0; i < r.length - 1; i++) { const a = pr.p(r[i][0], r[i][1]), b = pr.p(r[i + 1][0], r[i + 1][1]), dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((xy[0] - a[0]) * dx + (xy[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(xy[0] - a[0] - t * dx, xy[1] - a[1] - t * dy); if (q < bd) { bd = q; best = [r[i], r[i + 1]]; } } }); return best; };
        const touching = (st, c) => { const F = feats(tool, st); return st.snap.shared ? G().whereVertex(F, c).map(w => F[w.feature]) : [F[st.sel]]; };
        /* pendant un tracé, la carte bouge encore : deux doigts (glisser, écarter) ou le bouton du milieu de la souris ; le tracé reste */
        const fingers = new Map(), mid = L => (L.length > 1 ? [(L[0][0] + L[1][0]) / 2, (L[0][1] + L[1][1]) / 2] : L[0]), span = L => (L.length > 1 ? Math.max(1, Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1])) : 1); let grip = null;
        const tracing = st => !!st.take || DRAWS.includes(st.mode), hold = () => [...fingers.values()].slice(0, 2);
        const gripNow = () => ({m0: mid(grip.at), m1: mid(hold()), f: Math.max(.1, Math.min(10, span(grip.at) / span(hold())))}); // un point p du dessin se voit en m1 + (p − m0) / f
        const gripMove = () => { const {m0, m1, f} = gripNow(); svgOf(tool)?.querySelectorAll('[data-cl-pan], g.cd-over').forEach(g => g.setAttribute('transform', `translate(${m1[0] - m0[0] / f} ${m1[1] - m0[1] / f}) scale(${1 / f})`)); };
        const gripEnd = () => { const {m0, m1, f} = gripNow(), {pr, w, h} = grip; grip = null; if (Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) < 1 && Math.abs(f - 1) < .01) { svgOf(tool)?.querySelectorAll('[data-cl-pan], g.cd-over').forEach(g => g.removeAttribute('transform')); return; } const a = pr.inv(m0[0] - m1[0] * f, m0[1] + (h - m1[1]) * f), b = pr.inv(m0[0] + (w - m1[0]) * f, m0[1] - m1[1] * f); if ([...a, ...b].every(Number.isFinite)) D().frame(tool, [a[0], a[1], b[0], b[1]]); };
        const gripOn = (st, e) => { stop(e); st.drag = null; st.hit = null; st.down = null; const v = live(tool).view; if (v.lock) return; grip = {at: hold().map(p => p.slice()), pr: prOf(tool), w: v.width, h: v.height}; cap(e); };
        el.addEventListener('mousedown', e => { const st = get(); if (e.button === 1 && st && inMap(e) && tracing(st)) e.preventDefault(); }, true); // sinon le navigateur se met à défiler
        el.addEventListener('pointerdown', e => {
            const st = get(); if (!st || !inMap(e) || e.button > 1) return; const xy = svgPt(tool, e); if (!xy) return; if (grip) { stop(e); return; }
            if (e.button === 1) { if (!tracing(st)) return; fingers.clear(); fingers.set(e.pointerId, xy); gripOn(st, e); return; }
            if (e.pointerType === 'touch') { if (e.isPrimary) fingers.clear(); fingers.set(e.pointerId, xy); if (fingers.size === 2 && tracing(st)) { gripOn(st, e); return; } }
            const ll = prOf(tool).inv(xy[0], xy[1]); st.down = null;
            if (st.drag) { stop(e); return; } // un second doigt pendant un glisser : rien
            if (st.take || DRAWS.includes(st.mode)) { stop(e); if (!st.take && !editable(tool, st)) { say(st.d, T('Fais d’abord une copie à toi de ce calque.'), true); return; } st.drag = {kind: 'place', id: e.pointerId, except: []}; st.cur = resolve(tool, st, ll); over(tool); box().focus({preventScroll: true}); cap(e); return; }
            const f = feats(tool, st)[st.sel];
            if (f && editable(tool, st) && !f.ref) {
                if (st.mode === 'pts') { const h = vAt(st, xy, e); if (h) { stop(e); if (h.v) { st.v = h.v; const c = coordOf(tool, st); st.drag = {kind: 'v', id: e.pointerId, x: e.clientX, y: e.clientY, except: touching(st, c)}; } else st.drag = {kind: 'mid', id: e.pointerId, x: e.clientX, y: e.clientY, mid: h.mid, except: [f]}; st.idx = null; paint(tool); box().focus({preventScroll: true}); cap(e); return; } }
                if (st.mode === 'edge') { const s = segAt(st, xy, e); if (s) { stop(e); st.drag = {kind: 'edge', id: e.pointerId, x: e.clientX, y: e.clientY, s, ll, except: []}; cap(e); return; } }
                if (st.mode === 'move' && H.hitAt(tool, {features: [f]}, ll, HIT(e) / scale(tool)) === 0) { stop(e); st.drag = {kind: 'move', id: e.pointerId, x: e.clientX, y: e.clientY, ll, except: [f]}; cap(e); return; }
            }
            st.down = {x: e.clientX, y: e.clientY, ll}; // un clic choisit une forme, un glisser déplace la carte (moteur)
        }, true);
        const cap = e => { try { box().setPointerCapture(e.pointerId); } catch (_) {} };
        /** les formes telles qu'elles seraient si on lâchait maintenant */
        const during = (st, ll, e) => { const g = st.drag, F = feats(tool, st); if (g.kind === 'v') return moved(tool, st, resolve(tool, st, ll), F);
            if (g.kind === 'mid') { const c = resolve(tool, st, ll), r = st.snap.shared ? P.insertShared(F, g.mid.a, g.mid.b, r7(c)).features : null; return r ? r.map((x, i) => (F[i].ref ? F[i] : x)) : F.map((x, i) => (i === st.sel ? {...x, geometry: G().insertVertex(x.geometry, g.mid.adr, r7(c))} : x)); }
            const dl = [ll[0] - g.ll[0], ll[1] - g.ll[1]]; if (g.kind === 'edge') { const only = st.snap.shared ? F : F.map((x, i) => (i === st.sel ? x : {type: 'Feature', geometry: null, properties: {}})); const r = G().moveSharedEdge(only, g.s, dl).features; return F.map((x, i) => (x.ref || (!st.snap.shared && i !== st.sel) ? x : r[i])); }
            return F.map((x, i) => (i === st.sel ? {...x, geometry: P.shiftGeom(x.geometry, dl)} : x)); };
        el.addEventListener('pointermove', e => {
            const st = get(); if (!st) return; if (grip) { const p = fingers.has(e.pointerId) && svgPt(tool, e); if (p) { stop(e); fingers.set(e.pointerId, p); gripMove(); } return; }
            const xy = (st.drag || inMap(e)) && svgPt(tool, e); if (!xy) return; const ll = prOf(tool).inv(xy[0], xy[1]);
            if (!st.drag || st.drag.kind === 'place') { if (!st.take && !DRAWS.includes(st.mode)) return; if (st.drag) stop(e); st.cur = resolve(tool, st, ll); over(tool); return; }
            if (e.pointerId !== st.drag.id) return; stop(e); if (!st.drag.on && Math.hypot(e.clientX - st.drag.x, e.clientY - st.drag.y) < 3) return; st.drag.on = true; guard(() => over(tool, during(st, ll, e)));
        }, true);
        el.addEventListener('pointerup', e => {
            const st = get(), mine = fingers.has(e.pointerId); if (!st) { grip = null; fingers.clear(); return; } if (grip && mine) { e.stopPropagation(); gripEnd(); fingers.delete(e.pointerId); return; } fingers.delete(e.pointerId); const g = st.drag, dn = st.down; st.down = null;
            if (g) { if (e.pointerId !== g.id) return; e.stopPropagation(); const xy = svgPt(tool, e), ll = xy && prOf(tool).inv(xy[0], xy[1]);
                guard(() => { if (g.kind === 'place') { const c = resolve(tool, st, ll); st.drag = null; st.hit = null; place(tool, c); return; } const F = g.on ? during(st, ll, e) : null; st.drag = null; st.hit = null; if (F) { if (g.kind === 'mid') st.v = {...g.mid.adr, vertex: g.mid.adr.vertex + 1}; write(tool, st, g.kind === 'v' || g.kind === 'mid' ? welded(st, F) : F, T({v: '✓ Point déplacé', mid: '✓ Point ajouté', edge: '✓ Bord déplacé', move: '✓ Forme déplacée'}[g.kind])); } else if (g.kind === 'mid') addV(tool, st, g.mid.a, g.mid.b, g.mid.m, g.mid.adr); else paint(tool); }); st.drag = null; st.idx = null; return; }
            if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 5) { const i = H.hitAt(tool, {features: feats(tool, st)}, dn.ll, HIT(e) / scale(tool)); if (i !== st.sel) { pick(tool, i); box().focus({preventScroll: true}); } }
        }, true);
        el.addEventListener('pointercancel', e => { const st = get(), g = grip; fingers.delete(e.pointerId); grip = null; if (st) { st.drag = null; st.hit = null; if (g) tool.drawMap(); else over(tool); } }, true);
        el.addEventListener('dblclick', e => { const st = get(); if (!st || !inMap(e)) return; if (DRAWS.includes(st.mode) && st.pts.length) { stop(e); guard(() => finish(tool)); } }, true);
        el.addEventListener('keydown', e => {
            const st = get(); if (!st || !inMap(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, draw = DRAWS.includes(st.mode) || st.take, arrows = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[k], pr = prOf(tool), u = (e.shiftKey ? 20 : 3) / scale(tool);
            const nudge = c => { const p = pr.p(c[0], c[1]); return pr.inv(p[0] + arrows[0] * u, p[1] + arrows[1] * u); };
            if (k === 'Escape') { if (st.drag) { stop(e); st.drag = null; st.hit = null; paint(tool); } else if (st.take) { stop(e); st.take = ''; paint(tool); } else if (st.pts.length) { stop(e); st.pts = []; paint(tool); } else if (st.v) { stop(e); st.v = null; paint(tool); } else if (st.sel >= 0) { stop(e); pick(tool, -1); } return; }
            if (draw) { const v = live(tool).view; if (arrows) { stop(e); st.cur = nudge(st.cur || st.pts[st.pts.length - 1] || pr.inv(v.width / 2, v.height / 2)); over(tool); } else if (k === ' ') { stop(e); const c = st.cur || pr.inv(v.width / 2, v.height / 2); guard(() => { const x = resolve(tool, st, c); st.hit = null; place(tool, x); }); } else if (k === 'Enter') { stop(e); guard(() => finish(tool)); } else if (k === 'Backspace') { stop(e); st.pts.pop(); paint(tool); } return; }
            if (k === ',' || k === '.' || k === ';') { stop(e); step(tool, k === '.' ? 1 : -1); return; } if (st.sel < 0 || !editable(tool, st)) return;
            if (arrows && st.mode === 'pts' && st.v) { stop(e); guard(() => moveV(tool, nudge(coordOf(tool, st)), 'cd-fleches')); } else if (arrows && st.mode === 'move') { stop(e); guard(() => { const f = chosen(tool, st), c = G().vertices(f.geometry)[0].c, z = nudge(c); write(tool, st, feats(tool, st).map((x, i) => (i === st.sel ? {...x, geometry: P.shiftGeom(x.geometry, [z[0] - c[0], z[1] - c[1]])} : x)), '', {key: 'cd-fleches'}); }); }
            else if ((k === 'Insert' || k === 'i') && st.v) { stop(e); guard(() => insertHere(tool)); } else if ((k === 'Delete' || k === 'Backspace') && st.v) { stop(e); guard(() => deleteHere(tool)); }
        }, true);
    }
    const marks = new WeakMap(); // 🩺 le problème montré reste entouré quand la carte bouge
    C().addHook('draw', tool => { const st = state(tool); if (st && !st.drag) { st.idx = null; paint(tool); } marks.get(tool.el)?.(); });

    /* ═════════ 18 🩺 vérifier et réparer ═════════ */
    const KINDS = [['self', '⨯', 'Formes qui se croisent'], ['overlap', '⧉', 'Recouvrements'], ['gap', '▯', 'Vides entre voisines'], ['dup', '⿻', 'Formes en double'], ['dupnode', '•', 'Points répétés'], ['few', '…', 'Trop peu de points'], ['bad', '⚠', 'Coordonnées fausses'], ['hole', '◎', 'Trous dans une zone (peut-être voulus)']];
    function openCheck(tool) {
        let lid = H.pickLid(tool, L => L.type === 'source'), res = null, F0 = null, stop = false; if (!lid) { toast(T('Aucun calque de données sur la carte.')); return null; }
        const d = U().dock(tool, T('🩺 Vérifier les formes'), `<label class="sig-inl">${esc(T('Calque'))} <select name="lay">${H.lopts(tool, lid, L => L.type === 'source')}</select></label><div data-cd-own></div>
            ${adv(`<div class="clo-row"><label>${esc(T('Vides : au plus (m²)'))} <input type="text" name="gap" inputmode="decimal" size="9" placeholder="${esc(T('tous'))}"></label><label>${esc(T('Recouvrements : au moins (m²)'))} <input type="text" name="ov" inputmode="decimal" size="6" value="1"></label></div><fieldset class="clo-fs"><legend>${esc(T('Partie commune à deux zones : la donner'))}</legend>${radio('to', 'first', 'À la première du tableau', 'toujours le même résultat', 'pas forcément la plus juste', true)}${radio('to', 'largest', 'À la plus grande', 'facile à comprendre et stable', 'une petite parcelle peut rétrécir')}</fieldset>`)}
            <div class="clo-row">${btn('run', 'Vérifier', {pri: true, icon: '🩺'})}${btn('stop', 'Arrêter', {dis: true})}${btn('all', 'Tout réparer', {icon: '🔧', dis: true})}</div>${msgP}<div data-cd-res></div>`, {wide: true, onClose: () => { stop = true; marks.delete(tool.el); svgOf(tool)?.querySelector('g.cd-check')?.remove(); U().state(tool).sel = {lid: '', ids: new Set()}; }});
        const $ = q => d.querySelector(q), F = () => tool.dataOf(lid)?.features || [], numv = n => { const s = $(`[name=${n}]`).value.replace(/\s/g, '').replace(',', '.'); return s === '' ? null : +s; }, st = {lid};
        const o = () => ({progress: p => say(d, T('Vérification… {p} %', {p: Math.round(p * 100)})), cancel: () => stop || !d.isConnected});
        const list = () => { if (!res) { $('[data-cd-res]').innerHTML = ''; return; } $('[data-cd-res]').innerHTML = KINDS.map(([k, ic, l]) => { const I = res.issues.filter(x => x.kind === k); return I.length ? `<details class="cd-adv"${k === 'hole' ? '' : ' open'}><summary>${ic} ${esc(T(l))} (${nf(res.counts?.[k] || I.length)})</summary><ul class="cd-list">${I.slice(0, 150).map(x => `<li class="clo-row"><button type="button" class="cd-fn" data-cd-go="${esc(x.id)}">${esc(x.features.map(i => H.nameOf(F()[i], i)).slice(0, 3).join(' / ') || x.label)}${x.areaM2 ? ` · ${esc(x.areaM2 < 1e4 ? nf(x.areaM2, 1) + ' m²' : S().fmtArea(x.areaM2 / 1e6))}` : ''}</button>${x.fixable && k !== 'hole' ? `<button type="button" class="cl-tb" data-cd-fix="${esc(x.id)}">🔧 ${esc(T('Réparer'))}</button>` : ''}</li>`).join('')}${I.length > 150 ? `<li class="cl-mini">${esc(T('… et {n} autre(s).', {n: nf(I.length - 150)}))}</li>` : ''}</ul></details>` : ''; }).join(''); };
        const todo = () => (res?.issues || []).filter(x => x.fixable && x.kind !== 'hole');
        async function check() {
            stop = false; $('[data-cd=stop]').disabled = false; res = null; list(); marks.delete(tool.el); mark(null); F0 = F(); if (!F0.length) throw new Error(T('Ce calque est vide.')); const gap = numv('gap'), ov = numv('ov');
            try { res = await G().check(F0, {gapMaxM2: gap > 0 ? gap : Infinity, overlapMinM2: ov >= 0 && ov != null ? ov : 1, ...o()}); } catch (e) { if (e.stopped) { say(d, T('Arrêté.')); return; } throw e; } finally { if (d.isConnected) $('[data-cd=stop]').disabled = true; }
            const n = res.issues.filter(x => x.kind !== 'hole').length; list(); $('[data-cd=all]').disabled = !todo().length || !editable(tool, st); say(d, n ? T('{n} problème(s) dans {k} forme(s), dont {f} réparable(s).', {n: nf(n), k: nf(F0.length), f: nf(todo().length)}) + (res.truncated ? ' ' + T('La liste est coupée : répare, puis vérifie encore.') : '') : T('✓ Aucun problème dans {k} forme(s).', {k: nf(F0.length)}));
        }
        async function fix(list0) {
            if (!editable(tool, st)) throw new Error(T('Fais d’abord une copie à toi de ce calque.')); if (F() !== F0) { await check(); throw new Error(T('Les données ont changé : la liste vient d’être refaite.')); } if (F0.some(f => f.ref) && list0.some(x => x.features.some(i => F0[i].ref))) throw new Error(T('Des lignes viennent de l’arbre : elles ne se réparent pas ici.'));
            stop = false; let r; try { r = await G().repair(F0, list0, {overlapTo: $('[name=to]:checked').value, ...o()}); } catch (e) { if (e.stopped) { say(d, T('Arrêté.')); return; } throw e; } if (F() !== F0) throw new Error(T('Les données ont changé pendant le calcul : recommence.')); const s = D().draft(tool), L = s.layers.find(x => x.id === lid); D().put(s, L, r.features); D().commit(tool, s, T('✓ {n} problème(s) réparé(s)', {n: r.done.length})); await check(); if (r.left.length) say(d, T('{n} réparé(s), {k} à faire à la main : {w}', {n: r.done.length, k: r.left.length, w: r.left[0].why}), true);
        }
        const mark = x => { const svg = svgOf(tool); svg?.querySelector('g.cd-check')?.remove(); if (!svg || !x) return; const pr = prOf(tool), k = 1 / scale(tool), p = pr.p(x.at[0], x.at[1]); let h = ''; if (x.geometry && isPoly(x.geometry)) ringsOf(x.geometry).forEach(q => { h += `<path fill-rule="evenodd" class="cd-bad" d="${q.map(r => 'M' + r.map(c => pr.p(c[0], c[1]).map(v => v.toFixed(1)).join(' ')).join('L') + 'Z').join('')}"/>`; }); h += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${14 * k}" class="cd-badc"/>`; const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'cd-check'); g.innerHTML = h; svg.appendChild(g); };
        const go = x => { const b = P.gbox(x.geometry?.coordinates ? x.geometry : {coordinates: x.at}), kx = Math.max(.0004, (b[2] - b[0]) * 1.5, ...x.features.slice(0, 2).map(i => { const q = P.gbox(F()[i]?.geometry); return Number.isFinite(q[0]) ? (q[2] - q[0]) / 4 : 0; })); U().state(tool).sel = {lid, ids: new Set(x.features)}; D().frame(tool, C().fitBox([x.at[0] - kx, x.at[1] - kx * .6, x.at[0] + kx, x.at[1] + kx * .6], 0)); U().redrawOver(tool); marks.set(tool.el, () => mark(x)); mark(x); };
        const ownBox = () => { $('[data-cd-own]').innerHTML = editable(tool, st) ? '' : `<p class="cl-mini">${esc(T('Ce calque vient de l’app : tu peux le vérifier ; pour le réparer, fais-en une copie à toi.'))}</p><div class="clo-row">${btn('own', 'Faire une copie à moi')}</div>`; };
        d.addEventListener('change', e => { if (e.target.name === 'lay') { lid = st.lid = e.target.value; res = null; list(); marks.delete(tool.el); mark(null); ownBox(); say(d, ''); $('[data-cd=all]').disabled = true; } });
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const by = id => res?.issues.find(x => x.id === id); if (b.dataset.cd === 'run') busy(d, b, 'Vérification…', check); if (b.dataset.cd === 'stop') stop = true; if (b.dataset.cd === 'all') busy(d, b, 'Réparation…', () => fix(todo())).then(() => { b.disabled = !todo().length || !editable(tool, st); }); /* plus rien à réparer : le bouton s'éteint */ if (b.dataset.cdFix) busy(d, b, 'Réparation…', () => fix([by(b.dataset.cdFix)])); if (b.dataset.cdGo) go(by(b.dataset.cdGo));
            if (b.dataset.cd === 'own') busy(d, b, '', async () => { const r = await D().own(tool, lid); D().commit(tool, r.spec, T('✓ « {n} » est maintenant une copie à toi (sans personne vivante)', {n: r.L.name})); res = null; list(); ownBox(); }); });
        U().startMode(tool, 'q2'); ownBox(); return d;
    }

    ext.carteDessin = {openEdit, openCheck, state, P};
})();
