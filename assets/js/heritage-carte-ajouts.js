/* LCNDA — 🗺 Carte : les ajouts de la maquette « Carte : 14 ajouts, sans surcharger » (rien de plus dans la barre du haut
 * qu'un bouton « 🌐 Calques » ; le reste dans « Affichage » à gauche ou dans « 🧭 Outils ▾ »).
 *  Affichage (colonne de gauche, app-carte.js : state.mapDisplay) :
 *   K 🔀 Flux de migration : naissance → décès, une flèche par trajet, épaisseur = nombre de personnes ;
 *   L 🗾 Par commune / département : les zones colorées selon le nombre d'événements (contours livrés : IGN Admin Express) ;
 *   M 🧮 Petites cartes par période : 4, 6 ou 8 petites cartes côte à côte ; un clic ouvre la période sur la grande carte ;
 *   N 🎯 Qualité des lieux : vert = lieu précis et sourcé, orange = commune seule, rouge = sans source ; les lieux sans position,
 *     ceux placés seulement au pays (« 📍 Placer ces lieux » ouvre l'outil des lieux à placer).
 *   (🥧 camembert et 🕸 écarter : options de la même liste, dessinées par app-carte.js.)
 *  🧭 Outils ▾ (crochet ext.mapToolsMenu de heritage-cartes-outils.js) :
 *   ⭕ Tout dans un rayon… · ➰ Choisir au lasso… → personnes, événements, période ; 🧺 panier, 📋 liste, 🔎 enquête ;
 *   🔤 Carte d'un nom de famille… (le filtre « Nom » + les zones colorées, ↶ Annuler) ; 🧬 Origines des correspondances ADN ;
 *   🚗 Préparer un voyage généalogique… (ordre conseillé, km, jours, liens ↗ mairie et archives, ⤓ GPX / KML, 🖨 feuille de route) ;
 *   ⤓ Exporter en GPX / KML (les lieux visibles et leurs événements).
 *  🌐 Calques : batailles, séismes, épidémies, voies ferrées (ouvertes cette année-là), repères de crues, stations météo —
 *   seulement les données livrées avec l'app ou installées (sinon en gris, « Installer ») ; ils suivent l'année de l'Animation.
 * Confidentialité : en consultation (kiosque, appareil invité), rien ne s'écrit (ni panier, ni enquête), l'ADN n'est pas montré,
 * et un export ne nomme ni une personne vivante ni une fiche confidentielle (cartes_perso&op=map_allowed). Rien n'est demandé
 * à Internet : les liens ↗ ne s'ouvrent que si on clique.
 * Réglages : localStorage « genealogie-carte-plus » (calques, couleurs, niveau des zones, rayon, petites cartes, voyage).
 * Serveur : lib/carte_ajouts.php. Essai : tests/test-carte-plus.js.
 */
(() => {
    'use strict';
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const k of ['mapSetup', 'mapDraw', 'mapAfterDraw', 'mapToolsMenu', 'mapLegendRows']) ext[k] = ext[k] || [];
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, S = () => A().state || {}, DC = () => ext.diagramCartes;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const nf = (n, d = 0) => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(n, {maximumFractionDigits: d}) : Number(n).toLocaleString('fr-FR', {maximumFractionDigits: d}));
    const pl = (n, one, many) => (A().plural ? A().plural(n, one, many || '') : `${n} ${one}`); // les mots en français : plural() les traduit
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const KEY = 'genealogie-carte-plus';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const DEF = {calques: {}, level: 'dep', fluxColor: '#2b59c3', choroColor: '#2b59c3', rayon: 20, mini: 4, voyage: {stops: [], kmDay: 80}};
    const prefs = () => { const v = lsGet(KEY, {}); return {...DEF, ...(v && typeof v === 'object' ? v : {}), voyage: {...DEF.voyage, ...(v?.voyage || {})}, calques: {...(v?.calques || {})}}; };
    const setPrefs = patch => lsSet(KEY, {...prefs(), ...patch});
    const hex = c => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c) : '#2b59c3');
    const rgba = (c, a) => { const h = hex(c); return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`; };
    const redraw = () => { if (S().module === 'carte' && document.getElementById('map-stage')) (window.LCNDA_PARTS?.drawMap || A().drawMap)?.(); };
    const rerender = () => { A().persistUiState?.(); A().renderSidebar?.(); (window.LCNDA_PARTS?.renderMap)?.(); };
    const nameOf = p => { const n = ndName(p, [p.first_name, p.middle_name, p.last_name].filter(x => String(x || '').trim()).join(' ').trim()); return p.route_person_name || n || T('Personne sans nom'); };
    const placeOf = p => (A().placeDisplay ? A().placeDisplay(p) : String(p.name || ''));
    const isF = Number.isFinite;

    /* ═════ géographie ═════ */
    const R_KM = 6371;
    const rad = d => d * Math.PI / 180;
    const km = (a, b) => { const dLa = rad(b[0] - a[0]), dLo = rad(b[1] - a[1]), x = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(x))); };
    /** le point à d km au cap c (degrés) */
    const dest = ([la, lo], d, c) => { const δ = d / R_KM, θ = rad(c), φ1 = rad(la), λ1 = rad(lo), φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ)); return [φ2 * 180 / Math.PI, (λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2))) * 180 / Math.PI]; };
    const inPoly = (x, y, poly) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi) o = !o; } return o; };
    const coordOf = p => {
        const st = S(), pr = (st.mapLocationMode === 'precise' || st.mapLocationMode === 'combined') && p.precise_lat != null && p.precise_lon != null;
        const la = Number(pr ? p.precise_lat : p.latitude), lo = Number(pr ? p.precise_lon : p.longitude);
        return isF(la) && isF(lo) && !(Math.abs(la) < 1e-6 && Math.abs(lo) < 1e-6) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null;
    };
    /** les points que la carte montre (l'Animation : jusqu'à l'année choisie) */
    const pointsNow = () => { const st = S(), all = st.mapPoints || []; if (st.mapMode === 'timeline' && st.mapTimelineYear) { const y = Number(st.mapTimelineYear); return all.filter(p => Number(p.year) > 0 && Number(p.year) <= y); } return all; };
    let C = null; // le dernier cadre dessiné : {stage, left, top, z, width, height}
    const xy = (la, lo) => [A().lngToX(lo, C.z) - C.left, A().latToY(la, C.z) - C.top];
    const ll = (x, y) => [A().yToLat(C.top + y, C.z), A().xToLng(C.left + x, C.z)];
    const viewBox = () => { const [n, w] = ll(0, 0), [s, e] = ll(C.width, C.height); return [w, s, e, n]; };
    const inView = (x, y, m = 40) => x > -m && y > -m && x < C.width + m && y < C.height + m;
    /** un anneau [lon, lat, lon, lat…] → « M x y L … » (les points à moins d'un pixel sautés) */
    function ringD(r) {
        let d = '', px = NaN, py = NaN, k = 0;
        for (let i = 0; i < r.length; i += 2) { const [x, y] = xy(r[i + 1], r[i]); if (k && Math.abs(x - px) < .8 && Math.abs(y - py) < .8) continue; d += `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; px = x; py = y; k++; }
        return k > 2 ? d + 'Z' : '';
    }
    const zoneD = z => z.polys.map(p => p.map(ringD).join('')).join('');
    const bboxIn = (b, v) => !(b[2] < v[0] || b[0] > v[2] || b[3] < v[1] || b[1] > v[3]);
    /** mettre la carte sur ces points */
    function fitTo(pts) {
        const ok = pts.filter(p => p && isF(p[0]) && isF(p[1])); if (!ok.length || !C) return;
        const las = ok.map(p => p[0]), los = ok.map(p => p[1]), a = Math.min(...las), b = Math.max(...las), c = Math.min(...los), d = Math.max(...los);
        let z = 4; for (let t = 13; t >= 4; t--) { if (Math.abs(A().lngToX(d, t) - A().lngToX(c, t)) <= C.width - 120 && Math.abs(A().latToY(a, t) - A().latToY(b, t)) <= C.height - 120) { z = t; break; } }
        S().mapCenter = {lat: (a + b) / 2, lon: (c + d) / 2}; S().mapZoom = z; A().persistUiState?.(); redraw();
    }

    /* ═════ fonds de zones (départements, communes) : un lieu → sa zone ═════ */
    const BASES = {};
    function base(id) {
        if (BASES[id]) return BASES[id].data;
        const dc = DC(); if (!dc?.load) return null;
        BASES[id] = {data: null};
        dc.load(id).then(b => {
            const grid = new Map(), cell = (x, y) => `${Math.floor(x * 2)},${Math.floor(y * 2)}`;
            b.zones.forEach(z => { if (z.outre && id === 'fr-departements') return; for (let x = Math.floor(z.bbox[0] * 2); x <= Math.floor(z.bbox[2] * 2); x++) for (let y = Math.floor(z.bbox[1] * 2); y <= Math.floor(z.bbox[3] * 2); y++) { const k = `${x},${y}`; (grid.get(k) || grid.set(k, []).get(k)).push(z); } });
            BASES[id].data = {...b, find: (la, lo) => (grid.get(cell(lo, la)) || []).find(z => dc.inZone(z, lo, la)) || null, memo: new Map()};
            redraw();
        }).catch(() => { BASES[id] = {data: null, failed: true}; });
        return null;
    }
    const zoneAt = (b, la, lo) => { const k = `${la.toFixed(4)},${lo.toFixed(4)}`; if (!b.memo.has(k)) b.memo.set(k, b.find(la, lo)); return b.memo.get(k); };

    /* ═════ K 🔀 Flux de migration ═════ */
    const BIRTH = ['BIRT', 'CHR', 'BAPM'], DEATH = ['DEAT', 'BURI', 'CREM'];
    let fluxMemo = {pts: null, mode: '', v: null};
    function fluxData() {
        const pts = pointsNow(), mode = S().mapLocationMode + '|' + pts.length;
        if (fluxMemo.pts === pts && fluxMemo.mode === mode) return fluxMemo.v;
        const per = new Map();
        pts.forEach(p => { const id = Number(p.person_id), t = String(p.gedcom_tag || ''); if (!id) return; const c = coordOf(p); if (!c) return; const o = per.get(id) || {}; if (BIRTH.includes(t) && (!o.b || t === 'BIRT')) o.b = {c, p}; if (DEATH.includes(t) && (!o.d || t === 'DEAT')) o.d = {c, p}; per.set(id, o); });
        const flows = new Map(); let stay = 0, both = 0;
        per.forEach(o => { if (!o.b || !o.d) return; both++; if (km(o.b.c, o.d.c) < 1) { stay++; return; } const k = `${o.b.c[0].toFixed(3)},${o.b.c[1].toFixed(3)}>${o.d.c[0].toFixed(3)},${o.d.c[1].toFixed(3)}`; const f = flows.get(k) || {a: o.b.c, b: o.d.c, from: placeOf(o.b.p), to: placeOf(o.d.p), n: 0}; f.n++; flows.set(k, f); });
        const v = {flows: [...flows.values()].sort((x, y) => y.n - x.n).slice(0, 300), stay, both, moved: both - stay};
        fluxMemo = {pts, mode, v}; return v;
    }
    function fluxSvg() {
        const f = fluxData(); if (!f.flows.length) return '';
        const col = hex(prefs().fluxColor), max = f.flows[0].n;
        const arr = `<defs><marker id="cpl-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${col}"></path></marker></defs>`;
        return arr + f.flows.map(fl => {
            const [x1, y1] = xy(...fl.a), [x2, y2] = xy(...fl.b), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy); if (L < 3) return '';
            if (!inView(Math.min(x1, x2), Math.min(y1, y2), 400) && !inView(Math.max(x1, x2), Math.max(y1, y2), 400)) return '';
            const mx = (x1 + x2) / 2 - dy * .18, my = (y1 + y2) / 2 + dx * .18, w = 1.5 + 6 * Math.sqrt(fl.n / max);
            return `<path class="cpl-flow" d="M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${w.toFixed(1)}" stroke-opacity=".78" stroke-linecap="round" marker-end="url(#cpl-arrow)"><title>${esc(T('{a} → {b} : {n}', {a: fl.from, b: fl.to, n: pl(fl.n, 'personne')}))}</title></path>`;
        }).join('');
    }

    /* ═════ L 🗾 Par commune / département ═════ */
    let choroMemo = {k: '', v: null};
    function choroData() {
        const lv = prefs().level === 'com' ? 'fr-communes' : 'fr-departements', b = base(lv); if (!b) return null;
        const pts = pointsNow(), k = `${lv}|${pts.length}|${S().mapLocationMode}|${S().mapTimelineYear || ''}|${pts[0]?.id || ''}|${pts[pts.length - 1]?.id || ''}`;
        if (choroMemo.k === k && choroMemo.pts === pts) return choroMemo.v;
        const cnt = new Map(); let out = 0;
        pts.forEach(p => { const c = coordOf(p); if (!c) return; const z = zoneAt(b, c[0], c[1]); if (!z) { out++; return; } const o = cnt.get(z) || {n: 0, who: new Set()}; o.n++; if (p.person_id) o.who.add(Number(p.person_id)); cnt.set(z, o); });
        const vals = [...cnt.values()].map(o => o.n).sort((a, c) => a - c), br = [];
        for (let i = 1; i < 5; i++) { const q = vals[Math.min(vals.length - 1, Math.floor(vals.length * i / 5))]; if (q != null && (!br.length || q > br[br.length - 1])) br.push(q); }
        const v = {b, cnt, out, br, lv};
        choroMemo = {k, pts, v}; return v;
    }
    const ALPHA = [.16, .32, .5, .68, .86];
    const classOf = (n, br) => { let i = 0; while (i < br.length && n > br[i]) i++; return Math.min(4, i); };
    function choroSvg() {
        const d = choroData(); if (!d) return '';
        const col = hex(prefs().choroColor), v = viewBox(), dep = d.lv === 'fr-departements';
        let h = '';
        (dep ? d.b.zones.filter(z => !z.outre) : [...d.cnt.keys()]).forEach(z => {
            if (!bboxIn(z.bbox, v)) return; const o = d.cnt.get(z), path = zoneD(z); if (!path) return;
            const fill = o ? rgba(col, ALPHA[classOf(o.n, d.br)]) : 'none';
            h += `<path class="cpl-zone" d="${path}" fill="${fill}" fill-rule="evenodd" stroke="#111" stroke-width="${dep ? 1 : .6}" stroke-opacity="${o ? .9 : .35}"><title>${esc(o ? T('{z} : {e} · {p}', {z: z.name, e: pl(o.n, 'événement'), p: pl(o.who.size, 'personne')}) : z.name)}</title></path>`;
        });
        return h;
    }

    /* ═════ N 🎯 Qualité des lieux ═════ */
    let quality = null, qualityT = 0, qualityBusy = false;
    function loadQuality(force = false) {
        if (qualityBusy || (!force && quality && Date.now() - qualityT < 60000)) return;
        qualityBusy = true;
        A().api('cartes_perso', {op: 'map_quality'}).then(r => { quality = r; qualityT = Date.now(); redraw(); }).catch(e => toast(e.message, 'error')).finally(() => { qualityBusy = false; });
    }
    const QCOL = {g: '#2e8b57', o: '#e0a100', r: '#c0392b'};
    const qualOf = group => {
        const q = quality?.places || {}; let n = 0, s = 0, p = 0;
        const ids = new Set((group.events || [group]).map(e => String(e.place_id || '')).filter(Boolean)); ids.forEach(id => { const r = q[id]; if (r) { n += r[0]; s += r[1]; p += r[2]; } });
        if (!n) return 'o'; if (!s) return 'r'; return p ? 'g' : 'o';
    };
    function paintQuality(d) {
        if (!quality || !d) return {g: 0, o: 0, r: 0};
        const tally = {g: 0, o: 0, r: 0}, byKey = new Map(d.groups.map(x => [d.gKey(x), x]));
        document.querySelectorAll('#map-overlay [data-map-group]').forEach(el => {
            const g = byKey.get(el.dataset.mapGroup); if (!g) return;
            const k = qualOf(g); tally[k]++;
            el.classList.add('cpl-q', `cpl-q-${k}`); el.removeAttribute('data-kc'); el.style.setProperty('--kind-color', QCOL[k]); el.style.background = QCOL[k];
            el.title = {g: T('Lieu précis et sourcé'), o: T('Commune seule'), r: T('Sans source')}[k];
        });
        return tally;
    }

    /* ═════ M 🧮 Petites cartes par période ═════ */
    let miniSig = '';
    function periodsOf(pts, n) {
        const ys = pts.map(p => Number(p.year)).filter(y => y > 0).sort((a, b) => a - b); if (!ys.length) return [];
        const a = ys[Math.floor(ys.length * .02)], b = ys[Math.ceil(ys.length * .98) - 1], raw = Math.max(1, (b - a + 1) / n), step = raw <= 10 ? Math.ceil(raw) : Math.ceil(raw / 10) * 10, s0 = raw <= 10 ? a : Math.floor(a / 10) * 10;
        return Array.from({length: n}, (_, i) => [i ? s0 + i * step : Math.min(s0, ys[0]), i === n - 1 ? Math.max(s0 + (i + 1) * step - 1, ys[ys.length - 1]) : s0 + (i + 1) * step - 1]);
    }
    function renderMini(stage) {
        let box = stage.querySelector('#cpl-mini');
        if (S().mapDisplay !== 'mini') { box?.remove(); miniSig = ''; return; }
        const pts = (S().mapPoints || []).map(p => ({p, c: coordOf(p)})).filter(x => x.c), n = [4, 6, 8].includes(Number(prefs().mini)) ? Number(prefs().mini) : 4;
        const dep = base('fr-departements'), sig = `${pts.length}|${n}|${!!dep}|${pts[0]?.p.id || ''}|${pts[pts.length - 1]?.p.id || ''}`;
        if (box && sig === miniSig) return;
        miniSig = sig;
        if (!box) { box = document.createElement('div'); box.id = 'cpl-mini'; box.className = 'cpl-mini'; stage.appendChild(box); box.addEventListener('click', miniClick); box.addEventListener('pointerdown', e => e.stopPropagation()); box.addEventListener('wheel', e => e.stopPropagation(), {passive: true}); }
        const per = periodsOf(pts.map(x => x.p), n);
        // le cadre commun : les points (5 % – 95 %), en équirectangulaire corrigé de la latitude
        const las = pts.map(x => x.c[0]).sort((a, b) => a - b), los = pts.map(x => x.c[1]).sort((a, b) => a - b), q = (arr, f) => arr[Math.max(0, Math.min(arr.length - 1, Math.floor(arr.length * f)))];
        let [s, nn, w, e] = pts.length ? [q(las, .03), q(las, .97), q(los, .03), q(los, .97)] : [42, 51, -5, 9];
        const padLa = Math.max(.3, (nn - s) * .12), padLo = Math.max(.3, (e - w) * .12); s -= padLa; nn += padLa; w -= padLo; e += padLo;
        const k = Math.cos(rad((s + nn) / 2)), W = 200, H = 150, sc = Math.min(W / ((e - w) * k || 1), H / ((nn - s) || 1)), ox = (W - (e - w) * k * sc) / 2, oy = (H - (nn - s) * sc) / 2;
        const P = (la, lo) => [ox + (lo - w) * k * sc, oy + (nn - la) * sc];
        let outline = '';
        if (dep) { const v = [w, s, e, nn]; dep.zones.forEach(z => { if (z.outre || !bboxIn(z.bbox, v)) return; outline += z.polys.map(pp => { const r = pp[0]; let d = ''; for (let i = 0; i < r.length; i += 6) { const [x, y] = P(r[i + 1], r[i]); d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; } return d ? d + 'Z' : ''; }).join(''); }); }
        const KC = window.LCNDA_CARTE_COULEURS;
        const panels = per.map(([a, b]) => {
            const inP = pts.filter(x => { const y = Number(x.p.year); return y >= a && y <= b; });
            const dots = inP.slice(0, 3000).map(x => { const [px, py] = P(...x.c); if (px < -2 || py < -2 || px > W + 2 || py > H + 2) return ''; const col = KC?.color ? KC.color(KC.kindOf(x.p)) : '#2b59c3'; return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.4" fill="${col}" stroke="#111" stroke-width=".5"></circle>`; }).join('');
            return `<button type="button" class="cpl-mini-p" data-cpl-period="${a}:${b}" title="${esc(T('Voir {a} – {b} sur la grande carte', {a, b}))}"><span class="cpl-mini-h"><b>${a} – ${b}</b><small>${esc(pl(inP.length, 'événement'))}</small></span><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${outline ? `<path d="${outline}" fill="none" stroke="#888" stroke-width=".5"></path>` : ''}${dots}</svg></button>`;
        }).join('');
        box.innerHTML = `<div class="cpl-mini-top"><b>🧮 ${esc(T('Petites cartes par période'))}</b>${UI().segmented ? UI().segmented({cls: 'sm', label: T('Nombre de périodes'), items: [4, 6, 8].map(x => ({on: x === n, attrs: `data-cpl-mini-n="${x}"`, html: String(x)}))}) : ''}<small class="muted">${esc(T('Un clic sur une période l’ouvre sur la grande carte.'))}</small>${window.LCNDA_EXT?.mapPlanche ? `<button type="button" class="button small secondary" data-cpl-mini-planche="${n}" title="${esc(T('Les périodes en cartes vivantes, qui bougent ensemble'))}">${esc(T('⊞ Comparer'))}</button>` : ''}</div>
            <div class="cpl-mini-grid">${panels || `${window.LCNDA_APP.empty(T('Aucun événement daté à montrer.'))}`}</div>${outline ? `<small class="cpl-mini-src">${esc(T('Contours : IGN Admin Express (Licence Ouverte)'))}</small>` : ''}`;
    }
    function miniClick(e) {
        const nb = e.target.closest('[data-cpl-mini-n]'); if (nb) { setPrefs({mini: Number(nb.dataset.cplMiniN)}); miniSig = ''; redraw(); return; }
        const b = e.target.closest('[data-cpl-period]'); if (!b) return;
        const [a, c] = b.dataset.cplPeriod.split(':'), st = S(), before = {from: st.mapYearFrom, to: st.mapYearTo, disp: st.mapDisplay};
        st.mapYearFrom = a; st.mapYearTo = c; st.mapDisplay = 'markers'; rerender();
        undoToast(T('Période {a} – {b} sur la grande carte', {a, b: c}), {undo: () => { st.mapYearFrom = before.from; st.mapYearTo = before.to; st.mapDisplay = before.disp; rerender(); }});
    }

    /* ═════ 🌐 Calques ═════ */
    const CALQUES = [
        {k: 'batailles', icon: '⚔️', label: 'Batailles et guerres', file: 'ha-batailles.json.gz', src: 'Wikidata', url: 'https://www.wikidata.org'},
        {k: 'seismes', icon: '🌋', label: 'Séismes', file: 'ha-catastrophes.json.gz', src: 'NOAA NCEI', url: 'https://www.ngdc.noaa.gov/hazard/'},
        {k: 'epidemies', icon: '🦠', label: 'Épidémies', file: 'monde-autour.json', src: 'Wikipédia', url: 'https://fr.wikipedia.org'},
        {k: 'trains', icon: '🚂', label: 'Lignes de train (ouvertes cette année-là)', file: 'th-osm-traces.json.gz', src: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright'},
        {k: 'crues', icon: '🌊', label: 'Crues', file: 'reperes-crues.json.gz', src: 'Repères de crues', url: 'https://www.reperesdecrues.developpement-durable.gouv.fr'},
        {k: 'meteo', icon: '☁️', label: 'Stations météo (si installées)', src: 'Météo d’autrefois', url: 'https://meteo.data.gouv.fr'},
    ];
    const CQ = {data: {}, busy: {}, avail: {}};
    async function readJson(r) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') throw new Error(T('Ce navigateur ne sait pas ouvrir ce fichier.'));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    const col = (f, name) => f.fields ? f.fields.indexOf(name) : (f.cols || []).indexOf(name);
    const PREP = {
        batailles: f => { const [n, y, la, lo, war, loc, q, wp] = ['n', 'y', 'lat', 'lon', 'war', 'loc', 'q', 'frwiki'].map(x => col(f, x)); return f.rows.filter(r => r[la] != null && r[y] != null).map(r => ({y: r[y], la: r[la], lo: r[lo], t: r[n], s: [r[loc], r[war]].filter(Boolean).join(' · '), u: r[wp] ? `https://fr.wikipedia.org/wiki/${encodeURIComponent(String(r[wp]).replace(/ /g, '_'))}` : `https://www.wikidata.org/wiki/${encodeURIComponent(r[q])}`, us: r[wp] ? 'Wikipédia' : 'Wikidata'})); },
        seismes: f => { const [k, y, la, lo, loc, mag, de] = ['k', 'y', 'lat', 'lon', 'loc', 'mag', 'deaths'].map(x => col(f, x)); return f.rows.filter(r => r[k] === 'eq' && r[la] != null && r[y] != null).map(r => ({y: r[y], la: r[la], lo: r[lo], t: r[loc] || T('Séisme'), s: [r[mag] != null ? T('magnitude {m}', {m: r[mag]}) : '', r[de] ? T('{n} morts', {n: nf(r[de])}) : ''].filter(Boolean).join(' · '), u: 'https://www.ngdc.noaa.gov/hazard/earthqk.shtml', us: 'NOAA NCEI'})); },
        epidemies: f => (f.events || []).filter(e => e.cat === 'épidémie').map(e => ({y: e.from, y2: e.to || e.from, t: e.title, s: e.desc || '', scope: String(e.scope || ''), u: e.url, us: 'Wikipédia'})),
        trains: f => { const [n, a, b, line] = ['n', 'from', 'to', 'line'].map(x => col(f, x)); return f.rows.filter(r => r[a] != null && Array.isArray(r[line]) && r[line].length >= 4).map(r => { const L = r[line]; let bb = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < L.length; i += 2) { bb = [Math.min(bb[0], L[i]), Math.min(bb[1], L[i + 1]), Math.max(bb[2], L[i]), Math.max(bb[3], L[i + 1])]; } return {y: r[a], y2: r[b], t: r[n] || T('Voie ferrée'), line: L, bb, u: 'https://www.openstreetmap.org/copyright', us: 'OpenStreetMap'}; }); },
        crues: f => { const [la, lo, com, riv, y, desc] = ['lat', 'lon', 'commune', 'riviere', 'annee', 'description'].map(x => col(f, x)); return f.rows.filter(r => r[la] != null && r[y]).map(r => ({y: r[y], la: r[la], lo: r[lo], t: T('Crue de {r}', {r: r[riv] || '…'}), s: [r[com], r[desc]].filter(Boolean).join(' · '), u: 'https://www.reperesdecrues.developpement-durable.gouv.fr', us: 'Repères de crues'})); },
    };
    function loadCalque(k) {
        if (CQ.data[k] || CQ.busy[k]) return; const def = CALQUES.find(c => c.k === k); if (!def?.file) return;
        CQ.busy[k] = true;
        fetch(`assets/data/${def.file}?v=1`, {credentials: 'same-origin'}).then(r => { if (!r.ok) { CQ.avail[k] = false; throw new Error(T('Le fichier {f} n’est pas installé.', {f: def.file})); } return readJson(r); })
            .then(f => { CQ.data[k] = PREP[k](f); CQ.avail[k] = true; redraw(); }).catch(e => { toast(e.message, 'error'); }).finally(() => { CQ.busy[k] = false; });
    }
    /** l'année des calques : celle de l'Animation (les 10 ans d'avant pour un événement d'un jour), sinon la période montrée */
    function yearWin() {
        const st = S();
        if (st.mapMode === 'timeline' && st.mapTimelineYear) { const y = Number(st.mapTimelineYear); return {a: y - 10, b: y, at: y}; }
        const f = Number(st.mapYearFrom) || 0, t = Number(st.mapYearTo) || 0; if (f || t) return {a: f || -9999, b: t || 9999};
        let a = Infinity, b = -Infinity; (st.mapPoints || []).forEach(p => { const y = Number(p.year); if (y > 0) { if (y < a) a = y; if (y > b) b = y; } });
        return a === Infinity ? {a: -9999, b: 9999} : {a, b};
    }
    let meteoMemo = {k: '', v: null, busy: false};
    function meteoStations(w) {
        const v = viewBox(), k = `${v.map(x => x.toFixed(1)).join(',')}|${w.a}|${w.b}`;
        if (meteoMemo.k !== k && !meteoMemo.busy) {
            meteoMemo.busy = true;
            A().api('cartes_perso', {op: 'map_meteo', bbox: v.map(x => x.toFixed(3)).join(','), y0: Math.max(1, w.at || w.a), y1: Math.min(9999, w.at || w.b)})
                .then(r => { CQ.avail.meteo = !!r.installed; meteoMemo = {k, v: r.stations || [], busy: false}; redraw(); }).catch(() => { meteoMemo.busy = false; });
        }
        return meteoMemo.v || [];
    }
    let calqItems = [];
    function calquesDraw() {
        const on = prefs().calques, w = yearWin(), v = viewBox(); let svg = '', html = ''; calqItems = []; const rows = [];
        CALQUES.forEach(def => {
            if (!on[def.k]) return;
            if (def.k === 'meteo') {
                const st = meteoStations(w); let n = 0;
                st.forEach(s => { const [x, y] = xy(s.lat, s.lon); if (!inView(x, y, 10) || n >= 400) return; n++; calqItems.push({def, it: {t: s.name, s: [s.from ? T('relevés depuis {y}', {y: s.from}) : '', s.to ? T('jusqu’en {y}', {y: s.to}) : ''].filter(Boolean).join(' · '), u: '', us: ''}}); html += icon(def, x, y, calqItems.length - 1); });
                rows.push([def, n]); return;
            }
            const data = CQ.data[def.k]; if (!data) { loadCalque(def.k); rows.push([def, null]); return; }
            let n = 0;
            if (def.k === 'epidemies') {
                const act = data.filter(e => e.y <= w.b && (e.y2 ?? e.y) >= (w.at ?? w.a) - (w.at ? 0 : 0));
                const dep = base('fr-departements');
                act.forEach(e => {
                    const codes = e.scope === 'France' ? null : e.scope.split(',').map(s => s.trim()).filter(Boolean);
                    if (!codes) { n++; return; }
                    if (!dep) return;
                    dep.zones.filter(z => codes.includes(z.id) && bboxIn(z.bbox, v)).forEach(z => { svg += `<path class="cpl-epi" d="${zoneD(z)}" fill="url(#cpl-hatch)" stroke="#b5523b" stroke-width="1.5"><title>${esc(`🦠 ${e.t} (${e.y}${e.y2 && e.y2 !== e.y ? '–' + e.y2 : ''})`)}</title></path>`; n++; });
                });
                calqItems.push(...act.map(it => ({def, it})));
                rows.push([def, n, act.filter(e => e.scope === 'France').slice(0, 3)]); return;
            }
            if (def.k === 'trains') {
                const at = w.at;
                data.forEach(r => { if (n >= 800) return; const open = at ? r.y <= at && (r.y2 == null || r.y2 >= at) : r.y <= w.b && (r.y2 == null || r.y2 >= w.a); if (!open || !bboxIn(r.bb, v)) return; let d = ''; for (let i = 0; i < r.line.length; i += 2) { const [x, y] = xy(r.line[i + 1], r.line[i]); d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; } n++; svg += `<path class="cpl-rail" d="${d}" fill="none" stroke="#5a2d82" stroke-width="2.5" stroke-dasharray="7 3"><title>${esc(`🚂 ${r.t} (${r.y}${r.y2 ? '–' + r.y2 : ''})`)}</title></path>`; });
                rows.push([def, n]); return;
            }
            data.forEach(it => { if (n >= 500 || it.y < w.a || it.y > w.b) return; const [x, y] = xy(it.la, it.lo); if (!inView(x, y, 10)) return; n++; calqItems.push({def, it}); html += icon(def, x, y, calqItems.length - 1); });
            rows.push([def, n]);
        });
        return {svg, html, rows};
    }
    const icon = (def, x, y, i) => `<button type="button" class="cpl-ic" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px" data-cpl-ic="${i}" aria-label="${esc(T(def.label))}">${def.icon}</button>`;
    function showTip(btn, i) {
        const ci = calqItems[i]; if (!ci) return; closeTip();
        const {def, it} = ci, U = UI(), stage = document.getElementById('map-stage'); if (!stage) return;
        const tip = document.createElement('div'); tip.className = 'cpl-tip'; tip.id = 'cpl-tip';
        tip.innerHTML = `<header><b>${def.icon} ${esc(it.t)}</b><button type="button" class="icon-button" data-cpl-tipx aria-label="${esc(T('Fermer'))}">×</button></header>${it.y ? `<small>${esc(String(it.y))}${it.y2 && it.y2 !== it.y ? ' – ' + esc(String(it.y2)) : ''}</small>` : ''}${it.s ? `<p>${esc(it.s)}</p>` : ''}${it.u && U.extLink ? `<p class="cpl-src">${esc(T('Source :'))} ${U.extLink(it.u, it.us || def.src)}</p>` : ''}`;
        stage.appendChild(tip);
        const r = btn.getBoundingClientRect(), sr = stage.getBoundingClientRect(), w = Math.min(260, sr.width - 20);
        tip.style.width = `${w}px`; tip.style.left = `${Math.max(6, Math.min(sr.width - w - 6, r.left - sr.left + 16))}px`; tip.style.top = `${Math.max(6, Math.min(sr.height - tip.offsetHeight - 6, r.top - sr.top + 16))}px`;
        tip.querySelector('[data-cpl-tipx]').addEventListener('click', closeTip);
        tip.addEventListener('pointerdown', e => e.stopPropagation());
    }
    const closeTip = () => document.getElementById('cpl-tip')?.remove();
    async function checkAvail() {
        await Promise.all(CALQUES.map(async def => {
            if (CQ.avail[def.k] != null) return;
            if (def.k === 'meteo') { try { const r = await A().api('cartes_perso', {op: 'map_meteo', bbox: ''}); CQ.avail.meteo = !!r.installed; } catch (_) { CQ.avail.meteo = false; } return; }
            try { const r = await fetch(`assets/data/${def.file}?v=1`, {method: 'HEAD', credentials: 'same-origin'}); CQ.avail[def.k] = r.ok; } catch (_) { CQ.avail[def.k] = false; }
        }));
    }
    async function toggleCalquesPop(btn) {
        const layout = btn.closest('.map-layout'); let pop = layout?.querySelector('.cpl-calq-pop');
        if (pop) { pop.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
        pop = document.createElement('div'); pop.className = 'cpl-calq-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', T('Calques'));
        const strip = layout.querySelector('.tool-strip'); pop.style.top = `${(strip?.offsetTop || 0) + (strip?.offsetHeight || 40) + 4}px`;
        layout.appendChild(pop); btn.setAttribute('aria-expanded', 'true');
        pop.innerHTML = `${window.LCNDA_UI.spinner(T('Chargement…'))}`;
        await checkAvail();
        if (!pop.isConnected) return;
        const on = prefs().calques, U = UI();
        pop.innerHTML = `<header><b>🌐 ${esc(T('Calques (suivent l’année de l’Animation)'))}</b><button type="button" class="icon-button" data-cpl-calqx aria-label="${esc(T('Fermer'))}">×</button></header>
            ${CALQUES.map(def => { const ok = CQ.avail[def.k] !== false; return `<div class="cpl-calq-row${ok ? '' : ' is-off'}"><label class="checkbox-line"><input type="checkbox" data-cpl-calq="${def.k}" ${on[def.k] && ok ? 'checked' : ''} ${ok ? '' : 'disabled'}> ${def.icon} ${esc(T(def.label))}</label>${ok ? (U.extLink ? U.extLink(def.url, def.src) : '') : `<button type="button" class="button small secondary" data-cpl-install="${def.k}">${esc(T('Installer'))}</button>`}</div>`; }).join('')}
            <p class="muted cpl-note">${esc(T('Seulement les données installées dans l’app (onglet Données) ; les autres sont en gris avec « Installer ». Rien n’est demandé à Internet.'))}</p>`;
        pop.addEventListener('change', e => { const c = e.target.closest('[data-cpl-calq]'); if (!c) return; const p = prefs(); p.calques[c.dataset.cplCalq] = c.checked; setPrefs({calques: p.calques}); if (c.checked) loadCalque(c.dataset.cplCalq); closeTip(); redraw(); });
        pop.addEventListener('click', e => {
            if (e.target.closest('[data-cpl-calqx]')) { pop.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
            const i = e.target.closest('[data-cpl-install]'); if (!i) return;
            if (kiosk()) { toast(T('Mode consultation : rien ne peut être modifié.')); return; }
            if (i.dataset.cplInstall === 'meteo') { S().maintenanceTab = 'meteo'; A().persistUiState?.(); A().setModule?.('maintenance'); } else A().setModule?.('donnees');
        });
    }

    /* ═════ ⭕ rayon · ➰ lasso → une sélection ═════ */
    let tool = '', sel = null; // sel : {kind, center, km, poly, pts, label}
    function startTool(kind) {
        const stage = document.getElementById('map-stage'); if (!stage) return;
        stopTool(); tool = kind;
        const cap = document.createElement('div'); cap.className = 'cpl-capture'; cap.id = 'cpl-capture';
        cap.innerHTML = `<div class="cpl-capture-hint">${esc(kind === 'rayon' ? T('Clique sur la carte : le centre du cercle (Échap pour annuler)') : T('Entoure la zone en gardant le bouton appuyé (Échap pour annuler)'))}</div><svg aria-hidden="true"><path fill="rgba(43,89,195,.12)" stroke="#2b59c3" stroke-width="2" stroke-dasharray="6 4"></path></svg>`;
        stage.appendChild(cap);
        let path = null;
        cap.addEventListener('pointerdown', e => {
            e.stopPropagation(); e.preventDefault();
            const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
            if (kind === 'rayon') { const c = ll(x, y); stopTool(); select({kind: 'rayon', center: c, km: Number(prefs().rayon) || 20}); return; }
            path = [[x, y]]; cap.setPointerCapture?.(e.pointerId);
        });
        cap.addEventListener('pointermove', e => { if (!path) return; const r = stage.getBoundingClientRect(); path.push([e.clientX - r.left, e.clientY - r.top]); cap.querySelector('path').setAttribute('d', 'M' + path.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z'); });
        cap.addEventListener('pointerup', () => { if (!path) return; const p = path; path = null; stopTool(); if (p.length < 3) return; select({kind: 'lasso', poly: p.map(([x, y]) => ll(x, y))}); });
        cap.addEventListener('wheel', e => e.stopPropagation(), {passive: true});
    }
    function stopTool() { tool = ''; document.getElementById('cpl-capture')?.remove(); }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && tool) { e.preventDefault(); stopTool(); tcPending = null; } });
    function select(s) { s.pts = null; sel = s; setPrefs(s.kind === 'rayon' ? {rayon: s.km} : {}); redraw(); if (tcPending != null && s.kind === 'lasso') { const q = tcPending; tcPending = null; goTc(s, q); } }
    /* ═════ 🔎 « fam » : la zone dessinée → Tout chercher (zone:"lat,lon;…", 40 points au plus) ═════ */
    let tcPending = null;
    function zoneOf(s) {
        if (!s) return '';
        let pts = s.kind === 'rayon' ? Array.from({length: 24}, (_, i) => dest(s.center, s.km, i * 15)) : (s.poly || []);
        if (pts.length > 40) { const st = pts.length / 40; pts = Array.from({length: 40}, (_, i) => pts[Math.floor(i * st)]); }
        return pts.length >= 3 ? pts.map(([la, lo]) => `${Number(la).toFixed(4)},${Number(lo).toFixed(4)}`).join(';') : '';
    }
    function goTc(s, baseQ) {
        const TC = ext.toutChercher, BAR = ext.tcBar, z = zoneOf(s); if (!TC || !BAR || !z) return;
        const q = BAR.setField(baseQ != null ? baseQ : (TC.state()?.q || ''), 'zone', z);
        const st = TC.state(); if (st) st.q = q;
        S().researchKind = 'tout'; A().persistUiState?.(); A().setModule?.('recherche');
        let n = 0; const wait = () => { if (document.querySelector('.tc-page [data-tc-form]')) { TC.run(q); return; } if (++n < 100) setTimeout(wait, 50); }; wait();
    }
    /** depuis le volet « Tout chercher » : ouvrir la Carte et entourer une zone au lasso ; la recherche reprend ensuite avec la zone */
    function drawForTc(q) {
        tcPending = String(q ?? '');
        if (S().module !== 'carte') A().setModule?.('carte');
        let n = 0; const wait = () => { if (document.getElementById('map-stage')) { startTool('lasso'); return; } if (++n < 100) setTimeout(wait, 50); }; wait();
    }
    function selPoints() {
        if (!sel) return [];
        const pts = S().mapPoints || [];
        if (sel.src === pts && sel.pts && sel.srcKm === sel.km) return sel.pts;
        let out;
        if (sel.kind === 'rayon') out = pts.filter(p => { const c = coordOf(p); return c && km(c, sel.center) <= sel.km; });
        else { const poly = sel.poly.map(([la, lo]) => [lo, la]); out = pts.filter(p => { const c = coordOf(p); return c && inPoly(c[1], c[0], poly); }); }
        sel.pts = out; sel.src = pts; sel.srcKm = sel.km;
        if (sel.kind === 'rayon') { let best = null, bd = Infinity; pts.forEach(p => { const c = coordOf(p); if (!c) return; const d = km(c, sel.center); if (d < bd) { bd = d; best = p; } }); sel.label = best && bd < Math.max(30, sel.km) ? String(best.name || placeOf(best)).split(',')[0] : `${sel.center[0].toFixed(3)}, ${sel.center[1].toFixed(3)}`; }
        return out;
    }
    function selSvg() {
        if (!sel) return '';
        if (sel.kind === 'rayon') { const d = Array.from({length: 73}, (_, i) => xy(...dest(sel.center, sel.km, i * 5))).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + 'Z'; const [cx, cy] = xy(...sel.center); return `<path d="${d}" fill="rgba(43,89,195,.12)" stroke="#2b59c3" stroke-width="2" stroke-dasharray="6 4"></path><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#2b59c3" stroke="#111"></circle>`; }
        return `<path d="${sel.poly.map((p, i) => { const [x, y] = xy(...p); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('')}Z" fill="rgba(43,89,195,.12)" stroke="#2b59c3" stroke-width="2" stroke-dasharray="6 4"></path>`;
    }
    const peopleOf = pts => { const m = new Map(); pts.forEach(p => { const id = Number(p.person_id); if (!id) return; const o = m.get(id) || {id, name: nameOf(p), ev: []}; o.ev.push(p); m.set(id, o); }); return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr')); };
    /** 📏 une distance (km) écrite en km, en miles ou les deux (app-distances.js) ; sans réglage, comme avant */
    const dk = (k, txt) => (globalThis.LCNDA_DIST ? globalThis.LCNDA_DIST.wrap(k, txt) : txt);
    const selTitle = () => (sel.kind === 'rayon' ? T('⭕ {d} autour de {p}', {d: dk(sel.km, `${nf(sel.km)} km`), p: sel.label || ''}) : T('➰ La zone choisie au lasso'));
    function selItems(origin) {
        const ppl = peopleOf(selPoints()).slice(0, 500);
        return ppl.map(p => ({kind: 'person', ref_id: p.id, title: p.name, value: selTitle().replace(/^\S+\s/, ''), origin}));
    }
    function openList() {
        const ppl = peopleOf(selPoints()), dlg = document.createElement('dialog'); dlg.className = 'modal cpl-dlg';
        dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(T('CARTE'))}</span><h2>${esc(selTitle())}</h2></div><button type="button" class="icon-button" data-cpl-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <p class="muted">${esc(`${pl(ppl.length, 'personne')} · ${pl(selPoints().length, 'événement')}`)}</p>
            <ul class="cpl-list">${ppl.map(p => `<li><button type="button" class="link-button" data-cpl-open="${p.id}">${esc(p.name)}</button><small>${esc(p.ev.slice(0, 4).map(e => [e.type_label, e.date_text || e.year, placeOf(e)].filter(Boolean).join(' · ')).join(' ; '))}${p.ev.length > 4 ? ' …' : ''}</small></li>`).join('') || `<li class="muted">${esc(T('Personne dans cette zone.'))}</li>`}</ul>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button" data-cpl-x>${esc(T('Fermer'))}</button></div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('close', () => dlg.remove());
        dlg.addEventListener('click', e => { if (e.target.closest('[data-cpl-x]')) { dlg.close(); return; } const o = e.target.closest('[data-cpl-open]'); if (o) { dlg.close(); S().currentPersonId = Number(o.dataset.cplOpen); A().setModule?.('personnes'); } });
        dlg.showModal();
    }
    async function toBasket() { if (kiosk()) return toast(T('Mode consultation : rien ne peut être mis de côté.')); const CX = ext.connexions; if (!CX?.take) return toast(T('Le panier n’est pas disponible.'), 'error'); const items = selItems({kind: 'map'}); if (!items.length) return toast(T('Personne dans cette zone.')); await CX.take(items, {ask: 'multi'}); }
    async function toInvestigation() {
        if (kiosk()) return toast(T('Mode consultation : rien ne peut être modifié.'));
        const t = (ext.dropTargets || []).find(x => x.id === 'investigation'), CX = ext.connexions; if (!t || !CX?.deliver) return toast(T('Les enquêtes ne sont pas disponibles.'), 'error');
        const items = selItems({kind: 'map'}); if (!items.length) return toast(T('Personne dans cette zone.'));
        await CX.deliver(t, items);
    }

    /* ═════ 🔤 Carte d'un nom de famille ═════ */
    function openSurname() {
        const counts = new Map(); (S().mapPoints || []).forEach(p => { const n = String(p.last_name || '').trim(); if (n && !/[/&]/.test(n)) counts.set(n, (counts.get(n) || 0) + 1); });
        const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 200);
        const dlg = document.createElement('dialog'); dlg.className = 'modal cpl-dlg';
        dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(T('CARTE'))}</span><h2>🔤 ${esc(T('Carte d’un nom de famille'))}</h2></div><button type="button" class="icon-button" data-cpl-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <label class="cpl-field">${esc(T('Nom de famille'))}<input type="text" name="nom" list="cpl-noms" autocomplete="off" value="${esc(S().mapSurname || top[0]?.[0] || '')}" placeholder="${esc(T('ex. MAZAUD'))}"></label><datalist id="cpl-noms">${top.map(([n]) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
            <p class="muted">${esc(T('Les lieux où ce nom apparaît, en zones colorées par commune ou par département ; le filtre « Nom » reste affiché, « × » pour l’enlever.'))}</p>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-cpl-x>${esc(T('Annuler'))}</button><button type="submit" class="button">🗾 ${esc(T('Voir la carte'))}</button></div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('close', () => dlg.remove());
        dlg.querySelectorAll('[data-cpl-x]').forEach(b => b.addEventListener('click', () => dlg.close()));
        dlg.querySelector('form').addEventListener('submit', e => {
            e.preventDefault(); const v = String(dlg.querySelector('[name="nom"]').value || '').trim().slice(0, 80); if (!v) { dlg.querySelector('[name="nom"]').focus(); return; }
            dlg.close(); const st = S(), before = {s: st.mapSurname, m: st.mapSurnameMode, d: st.mapDisplay};
            st.mapSurname = v; st.mapSurnameMode = 'last_name'; st.mapDisplay = 'choro'; rerender();
            undoToast(T('🔤 La carte du nom « {n} »', {n: v}), {undo: () => { st.mapSurname = before.s; st.mapSurnameMode = before.m; st.mapDisplay = before.d; rerender(); }});
        });
        dlg.showModal(); dlg.querySelector('[name="nom"]').select();
    }

    /* ═════ 🧬 Origines des correspondances ADN ═════ */
    let dna = null;
    async function openDna() {
        if (kiosk()) return toast(T('Mode consultation : les correspondances ADN (des personnes vivantes) ne sont pas montrées.'));
        try {
            const r = await A().api('cartes_perso', {op: 'map_dna'});
            if (!r.total) { toast(T('Aucune correspondance ADN dans l’app (onglet 🧬 ADN).')); return; }
            dna = r; redraw();
            if (r.points.length) fitTo(r.points.map(p => [p.lat, p.lon]));
            else toast(T('Aucun lieu des correspondances n’a été trouvé dans tes lieux.'));
        } catch (e) { toast(e.message, 'error'); }
    }
    function dnaHtml() {
        if (!dna || kiosk()) return '';
        const max = Math.max(1, ...dna.points.map(p => p.n || 1));
        return dna.points.map((p, i) => { const [x, y] = xy(p.lat, p.lon); if (!inView(x, y, 20)) return ''; const s = 22 + 18 * Math.sqrt((p.n || 1) / max); return `<button type="button" class="cpl-dna" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--s:${s.toFixed(0)}px" data-cpl-dna="${i}" aria-label="${esc(T('{p} : {n}', {p: p.place, n: pl(p.n || 1, 'correspondance')}))}">🧬<b>${p.n || 1}</b></button>`; }).join('');
    }
    function dnaTip(btn, i) {
        const p = dna?.points[i]; if (!p) return; closeTip();
        const stage = document.getElementById('map-stage'), tip = document.createElement('div'); tip.className = 'cpl-tip'; tip.id = 'cpl-tip';
        const side = s => ({paternal: T('côté père'), maternal: T('côté mère'), both: T('des deux côtés')}[s] || '');
        tip.innerHTML = `<header><b>🧬 ${esc(p.place)}</b><button type="button" class="icon-button" data-cpl-tipx aria-label="${esc(T('Fermer'))}">×</button></header><small>${esc(pl(p.n || 1, 'correspondance'))}</small><ul class="cpl-list">${p.matches.map(m => `<li><b>${esc(m.name)}</b><small>${esc([m.cm ? `${nf(m.cm, 1)} cM` : '', side(m.side)].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>`;
        stage.appendChild(tip);
        const r = btn.getBoundingClientRect(), sr = stage.getBoundingClientRect(), w = Math.min(260, sr.width - 20);
        tip.style.width = `${w}px`; tip.style.left = `${Math.max(6, Math.min(sr.width - w - 6, r.left - sr.left + 16))}px`; tip.style.top = `${Math.max(6, Math.min(sr.height - tip.offsetHeight - 6, r.top - sr.top + 16))}px`;
        tip.querySelector('[data-cpl-tipx]').addEventListener('click', closeTip); tip.addEventListener('pointerdown', e => e.stopPropagation());
    }

    /* ═════ 🚗 Voyage généalogique ═════ */
    let voyageOpen = false, archives = null;
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    function loadArchives() { if (archives) return; archives = []; A().api('cartes_perso', {op: 'map_ad'}).then(r => { archives = r.archives || []; if (voyageOpen) redraw(); }).catch(() => {}); }
    /** les lieux candidats : ceux de la sélection (rayon, lasso), sinon ceux du cadre ; le plus d'événements d'abord */
    function candidates() {
        const pts = sel ? selPoints() : (S().mapLastDraw?.visible || []).filter(p => p._x >= 0 && p._y >= 0 && p._x <= (C?.width || 0) && p._y <= (C?.height || 0));
        const m = new Map(); pts.forEach(p => { const c = coordOf(p); if (!c) return; const k = String(p.place_id || `${c[0].toFixed(4)},${c[1].toFixed(4)}`); const o = m.get(k) || {key: k, name: String(p.name || placeOf(p)).split(',')[0].trim(), county: String(p.county || ''), la: c[0], lo: c[1], n: 0}; o.n++; m.set(k, o); });
        return [...m.values()].sort((a, b) => b.n - a.n);
    }
    /** l'ordre conseillé : le plus proche d'abord depuis la première étape, puis des échanges 2-opt */
    function order(stops) {
        if (stops.length < 3) return stops.slice();
        const left = stops.slice(1), out = [stops[0]];
        while (left.length) { const cur = out[out.length - 1]; let bi = 0, bd = Infinity; left.forEach((s, i) => { const d = km([cur.la, cur.lo], [s.la, s.lo]); if (d < bd) { bd = d; bi = i; } }); out.push(left.splice(bi, 1)[0]); }
        const D = (a, b) => km([a.la, a.lo], [b.la, b.lo]);
        for (let pass = 0, better = true; better && pass < 20; pass++) { better = false; for (let i = 1; i < out.length - 1; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i - 1], b = out[i], c = out[j], d = out[j + 1]; const now = D(a, b) + (d ? D(c, d) : 0), alt = D(a, c) + (d ? D(b, d) : 0); if (alt + 1e-9 < now) { out.splice(i, j - i + 1, ...out.slice(i, j + 1).reverse()); better = true; } } }
        return out;
    }
    const stopsNow = () => (prefs().voyage.stops || []).filter(s => s && isF(Number(s.la)) && isF(Number(s.lo)));
    function saveStops(stops) { const p = prefs(); setPrefs({voyage: {...p.voyage, stops: stops.slice(0, 40)}}); }
    function openVoyage() {
        loadArchives(); voyageOpen = true;
        if (!stopsNow().length) { const c = candidates().slice(0, 6); if (!c.length) { voyageOpen = false; toast(T('Aucun lieu dans le cadre : déplace la carte ou choisis une zone.')); return; } saveStops(order(c)); }
        redraw();
    }
    const adOf = s => { const c = fold(s.county); if (!c || !archives?.length) return null; return archives.find(a => fold(a.department) === c) || null; };
    function voyageSummary() { const st = stopsNow(); let tot = 0; const legs = st.map((s, i) => { const d = i ? km([st[i - 1].la, st[i - 1].lo], [s.la, s.lo]) : 0; tot += d; return d; }); const day = Math.max(10, Number(prefs().voyage.kmDay) || 80); return {st, legs, tot, days: Math.max(1, Math.ceil(tot / day)), day}; }
    function voyageSvg() {
        if (!voyageOpen) return ''; const st = stopsNow(); if (!st.length) return '';
        const p = st.map(s => xy(s.la, s.lo));
        return `<polyline points="${p.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#c0392b" stroke-width="3"></polyline>` + p.map(([x, y], i) => `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10" fill="#c0392b" stroke="#111" stroke-width="1.5"></circle><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${i + 1}</text></g>`).join('');
    }
    function voyageCard() {
        if (!voyageOpen) return '';
        const {st, legs, tot, days, day} = voyageSummary(), U = UI(), cand = candidates().filter(c => !st.some(s => s.key === c.key)).slice(0, 40);
        const links = s => { const ad = adOf(s), a = []; if (U.extLink) { a.push(U.extLink(`https://lannuaire.service-public.fr/recherche?whoWhat=${encodeURIComponent('mairie')}&where=${encodeURIComponent(s.name)}`, T('Mairie'), {title: T('L’annuaire de Service-Public : adresse et horaires')})); if (ad?.url) a.push(U.extLink(ad.url, T('Archives'), {title: ad.name})); } return a.join(' '); };
        return `<section class="cpl-card" data-cpl-card="voyage"><header><b>🚗 ${esc(T('Voyage généalogique — {n}', {n: pl(days, 'jour')}))}</b><button type="button" class="icon-button" data-cpl-act="voyage-x" aria-label="${esc(T('Fermer'))}">×</button></header>
            <ol class="cpl-stops">${st.map((s, i) => `<li><span class="cpl-stop-n">${i + 1}.</span><span class="cpl-stop-t"><b>${esc(s.name)}</b>${s.county ? ` <small>(${esc(s.county)})</small>` : ''}<span class="cpl-stop-l">${links(s)}</span></span><span class="cpl-stop-k">${i ? esc(dk(legs[i], `${nf(legs[i], 0)} km`)) : '—'}</span><button type="button" class="icon-button" data-cpl-act="stop-rm" data-i="${i}" aria-label="${esc(T('Retirer « {x} »', {x: s.name}))}">✕</button></li>`).join('')}</ol>
            <p class="cpl-tot"><b>${esc(T('Total'))}</b> <b>${esc(T('{d} · ordre conseillé', {d: dk(tot, `${nf(tot, 0)} km`)}))}</b></p>
            <div class="cpl-row">${cand.length ? `<select data-cpl-add aria-label="${esc(T('Ajouter un lieu'))}"><option value="">${esc(T('＋ Ajouter un lieu…'))}</option>${cand.map(c => `<option value="${esc(c.key)}">${esc(c.name)} (${esc(pl(c.n, 'événement'))})</option>`).join('')}</select>` : ''}<label class="cpl-inline">${esc(T('km par jour'))} <input type="number" min="10" max="800" step="10" value="${day}" data-cpl-kmday></label></div>
            <div class="cpl-row"><button type="button" class="button small secondary" data-cpl-act="v-gpx">⤓ GPX</button><button type="button" class="button small secondary" data-cpl-act="v-kml">⤓ KML</button><button type="button" class="button small secondary" data-cpl-act="v-print">🖨 ${esc(T('Feuille de route'))}</button><button type="button" class="button small secondary" data-cpl-act="v-redo">↺ ${esc(T('Recommencer ici'))}</button></div>
            <p class="muted cpl-note">${esc(T('Horaires d’ouverture : lien ↗ vers chaque service, rien n’est récupéré tout seul.'))}</p></section>`;
    }
    const xmlEsc = v => String(v ?? '').replace(/[<>&"']/g, c => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    function download(name, text, type) { const a = document.createElement('a'); a.download = name; a.href = URL.createObjectURL(new Blob([text], {type})); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    const gpxDoc = (wpts, route = null) => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="LCNDA" xmlns="http://www.topografix.com/GPX/1/1">\n${wpts.map(w => `<wpt lat="${w.la.toFixed(6)}" lon="${w.lo.toFixed(6)}"><name>${xmlEsc(w.name)}</name>${w.desc ? `<desc>${xmlEsc(w.desc)}</desc>` : ''}</wpt>`).join('\n')}\n${route ? `<rte><name>${xmlEsc(route.name)}</name>${route.pts.map(w => `<rtept lat="${w.la.toFixed(6)}" lon="${w.lo.toFixed(6)}"><name>${xmlEsc(w.name)}</name></rtept>`).join('')}</rte>\n` : ''}</gpx>\n`;
    const kmlDoc = (wpts, route = null, title = 'LCNDA') => `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xmlEsc(title)}</name>\n${wpts.map(w => `<Placemark><name>${xmlEsc(w.name)}</name>${w.desc ? `<description>${xmlEsc(w.desc)}</description>` : ''}<Point><coordinates>${w.lo.toFixed(6)},${w.la.toFixed(6)},0</coordinates></Point></Placemark>`).join('\n')}\n${route ? `<Placemark><name>${xmlEsc(route.name)}</name><LineString><coordinates>${route.pts.map(w => `${w.lo.toFixed(6)},${w.la.toFixed(6)},0`).join(' ')}</coordinates></LineString></Placemark>\n` : ''}</Document></kml>\n`;
    function voyageExport(fmt) {
        const {st} = voyageSummary(); if (!st.length) return;
        const wp = st.map((s, i) => ({la: Number(s.la), lo: Number(s.lo), name: `${i + 1}. ${s.name}`, desc: s.county || ''})), route = {name: T('Voyage généalogique'), pts: wp};
        if (fmt === 'gpx') download('voyage-genealogique.gpx', gpxDoc(wp, route), 'application/gpx+xml'); else download('voyage-genealogique.kml', kmlDoc(wp, route, T('Voyage généalogique')), 'application/vnd.google-earth.kml+xml');
    }
    function voyagePrint() {
        const {st, legs, tot, days} = voyageSummary();
        const rows = st.map((s, i) => { const ad = adOf(s); return `<tr><td>${i + 1}</td><td><b>${esc(s.name)}</b>${s.county ? ` (${esc(s.county)})` : ''}</td><td>${i ? esc(dk(legs[i], `${nf(legs[i], 0)} km`)) : '—'}</td><td>${esc(pl(s.n || 0, 'événement'))}</td><td>${ad ? esc(ad.name) : ''}</td></tr>`; }).join('');
        const doc = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(T('Voyage généalogique'))}</title><style>@page{size:A4;margin:14mm}body{font:12px system-ui,sans-serif;color:#111}h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:10px}td,th{border:1px solid #111;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eee}</style></head><body><h1>🚗 ${esc(T('Voyage généalogique — {n}', {n: pl(days, 'jour')}))}</h1><p>${esc(T('{k} km · ordre conseillé', {k: nf(tot, 0)}))}</p><table><thead><tr><th>#</th><th>${esc(T('Lieu'))}</th><th>${esc(T('Depuis l’étape d’avant'))}</th><th>${esc(T('Événements'))}</th><th>${esc(T('Archives'))}</th></tr></thead><tbody>${rows}</tbody></table><p>${esc(T('Horaires d’ouverture : à vérifier auprès de chaque service avant de partir.'))}</p></body></html>`;
        const U = UI(); if (U.printDocument) U.printDocument(doc, {orientation: 'portrait'}); else { const w = window.open('', '_blank'); if (w) { w.document.write(doc); w.document.close(); w.print(); } }
    }

    /* ═════ ⤓ Exporter en GPX / KML : les lieux visibles et leurs événements ═════ */
    async function exportVisible(fmt, filename) {
        const d = S().mapLastDraw; let pts = (d?.visible || []).filter(p => p._x >= 0 && p._x <= d.width && p._y >= 0 && p._y <= d.height);
        if (!pts.length) { toast(T('Aucun lieu dans le cadre : déplace la carte ou dézoome.')); return; }
        // 🔒 en consultation : ni une personne vivante, ni une fiche confidentielle (le serveur le dit)
        let allowed = null;
        try {
            const r0 = await A().api('cartes_perso', {op: 'map_allowed', ids: ''});
            if (!r0.all) {
                const ids = [...new Set(pts.map(p => Number(p.person_id)).filter(Boolean))]; allowed = new Set();
                for (let i = 0; i < ids.length; i += 400) { const r = await A().api('cartes_perso', {op: 'map_allowed', ids: ids.slice(i, i + 400).join(',')}); (r.ids || []).forEach(x => allowed.add(Number(x))); }
                pts = pts.filter(p => !Number(p.is_private) && (!Number(p.person_id) || allowed.has(Number(p.person_id))));
            }
        } catch (e) { toast(e.message, 'error'); return; }
        const m = new Map(); pts.forEach(p => { const c = coordOf(p); if (!c) return; const k = `${c[0].toFixed(5)},${c[1].toFixed(5)}`; const o = m.get(k) || {la: c[0], lo: c[1], name: placeOf(p), lines: []}; o.lines.push([p.type_label, p.date_text || p.year, Number(p.person_id) ? nameOf(p) : ''].filter(Boolean).join(' · ')); m.set(k, o); });
        const wp = [...m.values()].map(o => ({la: o.la, lo: o.lo, name: o.name, desc: o.lines.slice(0, 60).join('\n')}));
        const title = `${T('Carte')} · LCNDA`;
        if (fmt === 'gpx') download(filename || 'carte.gpx', gpxDoc(wp), 'application/gpx+xml'); else download(filename || 'carte.kml', kmlDoc(wp, null, title), 'application/vnd.google-earth.kml+xml');
        toast(T('{n} exportés', {n: pl(wp.length, 'lieu')}) + (allowed ? ` · ${T('sans les personnes vivantes ni les fiches confidentielles')}` : ''));
    }
    function openGpx() {
        const U = UI(); if (!U.openExportDialog) return exportVisible('gpx');
        U.openExportDialog({title: T('Exporter en GPX / KML'), defaultName: T('Carte'), quality: false, info: T('Les lieux visibles et leurs événements (pour un GPS, Google Earth, OsmAnd…).'),
            formats: [{id: 'gpx', label: '🧭 GPX', hint: T('GPS, randonnée'), ext: 'gpx', quality: false, run: async o => exportVisible('gpx', o?.filename)}, {id: 'kml', label: '🌍 KML', hint: T('Google Earth'), ext: 'kml', quality: false, run: async o => exportVisible('kml', o?.filename)}]});
    }

    /* ═════ le panneau à gauche (réglages de l'affichage, sélection, voyage, ADN) ═════ */
    function displayCard(tally) {
        const disp = S().mapDisplay, p = prefs();
        if (disp === 'flux') {
            const f = fluxData();
            return `<section class="cpl-card" data-cpl-card="flux"><header><b>🔀 ${esc(T('Flux : naissance → décès'))}</b></header><p>${esc(T('{m} ont changé de lieu · {s} sont restées sur place', {m: pl(f.moved, 'personne'), s: pl(f.stay, 'personne')}))}</p>${f.both ? '' : `<p class="muted">${esc(T('Il faut les naissances et les décès : choisis « Tous les événements » en haut de la colonne.'))}</p>`}<div class="cpl-row"><span>${esc(T('Couleur des flèches'))}</span><span data-cpl-color="fluxColor"></span></div></section>`;
        }
        if (disp === 'choro') {
            const d = choroData(), seg = UI().segmented ? UI().segmented({cls: 'sm', label: T('Zones'), items: [['dep', T('Départements')], ['com', T('Communes')]].map(([k, l]) => ({on: (p.level === 'com' ? 'com' : 'dep') === k, attrs: `data-cpl-level="${k}"`, html: esc(l)}))}) : '';
            return `<section class="cpl-card" data-cpl-card="choro"><header><b>🗾 ${esc(T('Par commune / département'))}</b></header>${seg}${d ? (d.out ? `<p class="muted">${esc(T('Hors de France : {n}', {n: pl(d.out, 'événement')}))}</p>` : '') : `${window.LCNDA_UI.spinner(T('Chargement des contours…'))}`}${S().mapSurname ? `<p>${esc(T('Nom : {x}', {x: S().mapSurname}))}</p>` : ''}<div class="cpl-row"><span>${esc(T('Couleur des zones'))}</span><span data-cpl-color="choroColor"></span></div><small class="muted">${esc(T('Contours : IGN Admin Express (Licence Ouverte)'))}</small></section>`;
        }
        if (disp === 'qual') {
            if (!quality) return `<section class="cpl-card" data-cpl-card="qual"><header><b>🎯 ${esc(T('Qualité des lieux'))}</b></header>${window.LCNDA_UI.spinner(T('Chargement…'))}</section>`;
            const li = arr => arr.slice(0, 8).map(x => `<li>${esc(x.name || T('Lieu sans nom'))}${x.county ? ` <small>(${esc(x.county)})</small>` : ''} <small class="muted">${esc(pl(x.n, 'événement'))}</small></li>`).join('');
            const canPlace = !kiosk() && document.querySelector('.map-layout [data-lap-open]');
            return `<section class="cpl-card" data-cpl-card="qual"><header><b>🎯 ${esc(T('Qualité des lieux'))}</b></header>
                <p class="cpl-q-tally"><span><i style="background:${QCOL.g}"></i>${nf(tally?.g || 0)}</span><span><i style="background:${QCOL.o}"></i>${nf(tally?.o || 0)}</span><span><i style="background:${QCOL.r}"></i>${nf(tally?.r || 0)}</span></p>
                ${quality.unplaced_total ? `<details open><summary>🕳 ${esc(T('{n} sans position', {n: pl(quality.unplaced_total, 'lieu')}))}</summary><ul class="cpl-list">${li(quality.unplaced)}</ul>${canPlace ? `<button type="button" class="button small" data-cpl-act="place">📍 ${esc(T('Placer ces lieux'))}</button>` : ''}</details>` : `<p>✓ ${esc(T('Tous les lieux utilisés sont sur la carte.'))}</p>`}
                ${quality.vague.length ? `<details><summary>🌍 ${esc(T('{n} placés seulement au pays', {n: pl(quality.vague.length, 'lieu')}))}</summary><ul class="cpl-list">${li(quality.vague)}</ul></details>` : ''}</section>`;
        }
        return '';
    }
    function selCard() {
        if (!sel) return '';
        const pts = selPoints(), ppl = peopleOf(pts), ys = pts.map(p => Number(p.year)).filter(y => y > 0), ro = kiosk();
        return `<section class="cpl-card" data-cpl-card="sel"><header><b>${esc(selTitle())}</b><button type="button" class="icon-button" data-cpl-act="sel-x" aria-label="${esc(T('Fermer'))}">×</button></header>
            ${sel.kind === 'rayon' ? `<label class="cpl-inline">${esc(T('Rayon'))} <input type="range" min="1" max="200" step="1" value="${sel.km}" data-cpl-km aria-label="${esc(T('Rayon en km'))}"> <b data-cpl-kmv>${esc(dk(sel.km, `${nf(sel.km)} km`))}</b></label>` : ''}
            <div class="cpl-kv"><span>${esc(T('Personnes'))}</span><b>${nf(ppl.length)}</b></div><div class="cpl-kv"><span>${esc(T('Événements'))}</span><b>${nf(pts.length)}</b></div>${ys.length ? `<div class="cpl-kv"><span>${Math.min(...ys)} – ${Math.max(...ys)}</span><span></span></div>` : ''}
            <div class="cpl-row">${ro ? '' : `<button type="button" class="button small secondary" data-cpl-act="sel-basket">🧺 ${esc(T('Envoyer vers un panier'))}</button>`}<button type="button" class="button small secondary" data-cpl-act="sel-list">📋 ${esc(T('Liste'))}</button>${ro ? '' : `<button type="button" class="button small secondary" data-cpl-act="sel-inv">🔎 ${esc(T('Enquête'))}</button>`}<button type="button" class="button small secondary" data-cpl-act="sel-voyage">🚗 ${esc(T('Voyage'))}</button>${ext.toutChercher ? `<button type="button" class="button small secondary" data-cpl-act="sel-tc">🔎 ${esc(T('Tout chercher dans cette zone'))}</button>` : ''}</div></section>`;
    }
    function dnaCard() {
        if (!dna || kiosk()) return '';
        return `<section class="cpl-card" data-cpl-card="dna"><header><b>🧬 ${esc(T('Origines des correspondances ADN'))}</b><button type="button" class="icon-button" data-cpl-act="dna-x" aria-label="${esc(T('Fermer'))}">×</button></header><p>${esc(T('{n} · {p} placées sur la carte', {n: pl(dna.total, 'correspondance'), p: nf(dna.placed)}))}</p>${dna.unplaced.length ? `<details><summary>${esc(T('Lieux non trouvés'))}</summary><small>${esc(dna.unplaced.slice(0, 20).join(' · '))}</small></details>` : ''}<small class="muted">${esc(T('Ces lieux viennent des correspondances notées dans l’onglet ADN ; rien n’est envoyé ailleurs.'))}</small></section>`;
    }
    let sideHtml = '';
    function renderSide(stage, tally) {
        let box = stage.querySelector('#cpl-side');
        const html = displayCard(tally) + selCard() + voyageCard() + dnaCard();
        if (!html) { box?.remove(); sideHtml = ''; return; }
        if (!box) {
            box = document.createElement('div'); box.id = 'cpl-side'; box.className = 'cpl-side'; stage.appendChild(box); sideHtml = '';
            box.addEventListener('pointerdown', e => e.stopPropagation()); box.addEventListener('wheel', e => e.stopPropagation(), {passive: true});
            box.addEventListener('click', sideClick); box.addEventListener('change', sideChange); box.addEventListener('input', sideInput);
        }
        if (html === sideHtml) return;
        sideHtml = html; box.innerHTML = html;
        box.querySelectorAll('[data-cpl-color]').forEach(slot => {
            const k = slot.dataset.cplColor, U = UI();
            if (!U.colorField) return; // les couleurs : seulement par le champ commun
            const cf = U.colorField({value: hex(prefs()[k]), compact: true}); slot.appendChild(cf);
            cf.input.addEventListener('change', () => { const v = hex(cf.value), before = prefs()[k]; if (v === before) return; setPrefs({[k]: v}); sideHtml = ''; redraw(); undoToast(T('Couleur changée'), {undo: () => { setPrefs({[k]: before}); sideHtml = ''; redraw(); }}); });
        });
    }
    function sideClick(e) {
        const lv = e.target.closest('[data-cpl-level]'); if (lv) { setPrefs({level: lv.dataset.cplLevel}); sideHtml = ''; redraw(); return; }
        const b = e.target.closest('[data-cpl-act]'); if (!b) return;
        const a = b.dataset.cplAct;
        if (a === 'sel-x') { sel = null; redraw(); return; }
        if (a === 'sel-list') return openList();
        if (a === 'sel-basket') return toBasket();
        if (a === 'sel-inv') return toInvestigation();
        if (a === 'sel-tc') return goTc(sel); // 🔎 « fam » : la zone → Tout chercher (zone:"lat,lon;…")
        if (a === 'sel-voyage') { const c = candidates().slice(0, 8); if (!c.length) return toast(T('Personne dans cette zone.')); const before = stopsNow(); saveStops(order(c)); voyageOpen = true; loadArchives(); redraw(); if (before.length) undoToast(T('Voyage refait avec les lieux de la zone'), {undo: () => { saveStops(before); redraw(); }}); return; }
        if (a === 'dna-x') { dna = null; closeTip(); redraw(); return; }
        if (a === 'voyage-x') { voyageOpen = false; redraw(); return; }
        if (a === 'stop-rm') { const st = stopsNow(), i = Number(b.dataset.i), gone = st[i]; if (!gone) return; st.splice(i, 1); saveStops(st); redraw(); undoToast(T('« {x} » retiré du voyage', {x: gone.name}), {undo: () => { const s2 = stopsNow(); s2.splice(i, 0, gone); saveStops(s2); redraw(); }}); return; }
        if (a === 'v-gpx') return voyageExport('gpx');
        if (a === 'v-kml') return voyageExport('kml');
        if (a === 'v-print') return voyagePrint();
        if (a === 'v-redo') { const before = stopsNow(), c = candidates().slice(0, 6); if (!c.length) return toast(T('Aucun lieu dans le cadre : déplace la carte ou choisis une zone.')); saveStops(order(c)); redraw(); undoToast(T('Voyage refait avec les lieux du cadre'), {undo: () => { saveStops(before); redraw(); }}); return; }
        if (a === 'place') { document.querySelector('.map-layout [data-lap-open]')?.click(); }
    }
    function sideChange(e) {
        const add = e.target.closest('[data-cpl-add]'); if (add && add.value) { const c = candidates().find(x => x.key === add.value); if (c) { const st = stopsNow(); st.push(c); saveStops(order(st)); redraw(); } return; }
        const kd = e.target.closest('[data-cpl-kmday]'); if (kd) { const p = prefs(); setPrefs({voyage: {...p.voyage, kmDay: Math.max(10, Math.min(800, Number(kd.value) || 80))}}); sideHtml = ''; redraw(); return; }
        const r = e.target.closest('[data-cpl-km]'); if (r && sel) { sel.km = Number(r.value) || 20; setPrefs({rayon: sel.km}); sideHtml = ''; redraw(); }
    }
    function sideInput(e) { const r = e.target.closest('[data-cpl-km]'); if (r) { const v = r.closest('.cpl-card')?.querySelector('[data-cpl-kmv]'); if (v) v.textContent = dk(Number(r.value), `${nf(Number(r.value))} km`); } }

    /* ═════ branchement dans la Carte ═════ */
    ext.mapSetup.push(() => {
        const strip = document.querySelector('.map-layout .tool-strip'); if (!strip) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary cpl-calq-btn'; b.dataset.cplCalques = '1'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
        const n = Object.values(prefs().calques).filter(Boolean).length;
        b.innerHTML = `🌐 ${esc(T('Calques'))}${n ? ` <b class="ui-listbar-n">${n}</b>` : ''}`; b.title = T('Batailles, séismes, épidémies, trains, crues, météo : par-dessus la carte');
        strip.insertBefore(b, strip.querySelector('.cpo-ctl') || strip.querySelector('.spacer'));
        b.addEventListener('click', () => toggleCalquesPop(b));
        sideHtml = ''; miniSig = '';
    });
    ext.mapDraw.push(c => {
        C = c; const st = c.stage;
        if (!st.querySelector('#cpl-svg')) {
            st.querySelector('#map-overlay')?.insertAdjacentHTML('beforebegin', '<svg class="cpl-svg" id="cpl-svg" aria-hidden="true"></svg>');
            st.querySelector('#map-overlay')?.insertAdjacentHTML('afterend', '<div class="cpl-html" id="cpl-html"></div>');
            st.querySelector('#cpl-html')?.addEventListener('click', e => { const i = e.target.closest('[data-cpl-ic]'); if (i) { e.stopPropagation(); showTip(i, Number(i.dataset.cplIc)); return; } const d = e.target.closest('[data-cpl-dna]'); if (d) { e.stopPropagation(); dnaTip(d, Number(d.dataset.cplDna)); } });
            st.querySelector('#cpl-html')?.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.stopPropagation(); });
        }
    });
    ext.mapAfterDraw.push(d => {
        const stage = C?.stage; if (!stage?.isConnected || S().module !== 'carte') return;
        const disp = S().mapDisplay, svg = stage.querySelector('#cpl-svg'), html = stage.querySelector('#cpl-html');
        if (disp === 'qual') loadQuality();
        const cq = calquesDraw();
        let s = '<defs><pattern id="cpl-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="rgba(181,82,59,.12)"></rect><line x1="0" y1="0" x2="0" y2="8" stroke="#b5523b" stroke-width="3"></line></pattern></defs>';
        if (disp === 'choro') s += choroSvg();
        s += cq.svg;
        if (disp === 'flux') s += fluxSvg();
        s += selSvg() + voyageSvg();
        if (svg) { svg.setAttribute('viewBox', `0 0 ${C.width} ${C.height}`); svg.innerHTML = s; }
        if (html) html.innerHTML = cq.html + dnaHtml();
        CQ.rows = cq.rows;
        const tally = disp === 'qual' ? paintQuality(d) : null;
        renderMini(stage);
        renderSide(stage, tally);
        const b = document.querySelector('.map-layout [data-cpl-calques]'); if (b) { const n = Object.values(prefs().calques).filter(Boolean).length, nb = b.querySelector('.ui-listbar-n'); if (n && !nb) b.insertAdjacentHTML('beforeend', ` <b class="ui-listbar-n">${n}</b>`); else if (nb) { if (n) nb.textContent = n; else nb.remove(); } }
    });
    /* la légende : une ligne par affichage ou calque allumé */
    ext.mapLegendRows.push(() => {
        const disp = S().mapDisplay; let rows = '';
        if (disp === 'flux') rows += `<span><i style="background:${hex(prefs().fluxColor)}"></i>${esc(T('🔀 Flux : naissance → décès · épaisseur = nombre de personnes'))}</span>`;
        if (disp === 'choro') { const d = choroData(); if (d) { const c = hex(prefs().choroColor), lo = [1, ...d.br.map(x => x + 1)]; rows += lo.map((a, i) => `<span><i style="background:${rgba(c, ALPHA[Math.min(4, i)])}"></i>${esc(i < d.br.length ? `${nf(a)} – ${nf(d.br[i])}` : `${nf(a)} +`)}</span>`).join('') + `<span>${esc(T('🗾 Nombre d’événements par zone (plus foncé = plus)'))}</span>`; } }
        if (disp === 'qual') rows += [['g', 'Lieu précis et sourcé'], ['o', 'Commune seule'], ['r', 'Sans source']].map(([k, l]) => `<span><i style="background:${QCOL[k]}"></i>${esc(T(l))}</span>`).join('');
        (CQ.rows || []).forEach(([def, n, nat]) => { rows += `<span>${def.icon} ${esc(T(def.label))} <small>${n == null ? esc(T('chargement…')) : nf(n)}</small></span>`; (nat || []).forEach(e => { rows += `<small>🦠 ${esc(`${e.y}${e.y2 && e.y2 !== e.y ? '–' + e.y2 : ''} : ${e.t}`)} · ${esc(T('toute la France'))}</small>`; }); });
        return rows;
    });
    ext.mapToolsMenu.push(part => {
        if (part === 'measure') return [{icon: '⭕', label: T('Tout dans un rayon…'), run: () => startTool('rayon')}, {icon: '➰', label: T('Choisir au lasso…'), run: () => startTool('lasso')}];
        if (part === 'search') return [{icon: '🔤', label: T('Carte d’un nom de famille…'), run: () => openSurname()}, ...(kiosk() ? [] : [{icon: '🧬', label: T('Origines des correspondances ADN'), run: () => openDna()}])];
        if (part === 'out') return [{icon: '🚗', label: T('Préparer un voyage généalogique…'), run: () => openVoyage()}, {icon: '📤', label: T('Exporter en GPX / KML'), run: () => openGpx()}];
        return [];
    });
    window.addEventListener('lcnda-kiosk', () => { dna = null; }); // (au cas où : la consultation ne garde rien de l'ADN)

    ext.carteAjouts = {startTool, stopTool, select, selPoints, drawForTc, zoneOf, goTc, openSurname, openDna, openVoyage, openGpx, exportVisible, voyageExport, order, km, periodsOf, fluxData, choroData, prefs, setPrefs, KEY,
        state: () => ({tool, sel, voyageOpen, dna, quality, calques: CQ.rows})};
})();
