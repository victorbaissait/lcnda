/* LCNDA — 🖌 Carte à dessiner : 🗺️ CALAGE PRÉCIS d'une carte ancienne (fonction 19) et sorties GeoTIFF, chargé à la demande par heritage-carte-donnees.js.
 *  Le tableau des repères avec l'erreur de chacun, pour les 6 méthodes : d'un bloc, polynômes, plaque mince (carteLibreQgis2.fitAll) ; Helmert, projective (carteRaster).
 *  La pose des repères reste celle de 🗺 « Caler une vieille carte » (carteLibreSigUi.openGeoref) : ici on corrige, on compare, on applique, on enregistre.
 *  API : window.LCNDA_EXT.carteCalage = {openGeoref(tool, {lid}), exportMap(tool), exportImage(tool, idCalque), warpHref(href, modele, w, h) → Promise,
 *    fits(pts, w, h) → {méthode: {ok, need, have, rmseM, maxM, looM, by: [m par repère], model: {ev(px, py)}, m|null, warn}} (pur, essayé dans Node)}
 *  Textes : assets/i18n/src/carte-donnees-dessin.tsv. Essai : tests/test-carte-donnees-dessin.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const S = () => ext.carteLibreSig, Q = () => ext.carteLibreQgis2, R = () => ext.carteRaster;
    const METHODS = [['affine', 'D’un bloc', 'simple et sûr', 'les vieilles cartes déformées tombent mal par endroits', 3], ['helmert', 'Helmert (tourner et agrandir)', 'deux repères suffisent, la carte n’est jamais déformée', 'ne corrige pas un papier étiré', 2], ['projective', 'Projective (photo prise de biais)', 'redresse une photo prise de travers', 'il faut quatre repères aux quatre coins', 4], ['poly2', 'Souple, doux (polynôme)', 'suit une carte un peu déformée', 'part de travers hors des repères', 6], ['poly3', 'Souple, fort (polynôme)', 'suit une carte très déformée', 'il faut beaucoup de repères', 10], ['tps', 'Plaque mince', 'passe exactement par chaque repère', 'un repère faux tord la carte autour de lui', 3]];
    const distM = (a, b) => S().kmBetween(a, b) * 1000;
    function fits(pts, w, h) {
        const P = pts.filter(q => [q.px, q.py, q.lon, q.lat].every(Number.isFinite)), out = {}, old = P.length >= 3 ? Q().fitAll(P) : {};
        for (const [k, , , , need] of METHODS) {
            const r = out[k] = {ok: false, need, have: P.length}; if (P.length < need) continue;
            try {
                let ev, warn = ''; if (k === 'helmert' || k === 'projective') { const f = k === 'helmert' ? R().fitHelmert(P) : R().fitProjective(P); ev = (x, y) => f.at(x, y); r.looM = f.looM; warn = f.warn || ''; r.scale = f.scale; r.rotation = f.rotation; if (k === 'helmert') r.m = f.m; }
                else { const f = old[k]; if (!f?.ok) { r.why = f?.err || ''; if (f?.need) r.need = f.need; continue; } if (k === 'affine') { const m = S().affineFit(P).m; r.m = m; ev = (x, y) => [m[0] * x + m[1] * y + m[2], m[3] * x + m[4] * y + m[5]]; } else ev = (x, y) => f.model.ev(x, y); r.looM = f.loo ?? null; }
                r.by = P.map(q => distM(ev(q.px, q.py), [q.lon, q.lat])); r.rmseM = Math.sqrt(r.by.reduce((s, x) => s + x * x, 0) / P.length); r.maxM = Math.max(...r.by); r.model = {ev}; r.warn = warn; r.ok = [[0, 0], [w, 0], [w, h], [0, h]].every(c => { const z = ev(c[0], c[1]); return Number.isFinite(z[0]) && Number.isFinite(z[1]) && Math.abs(z[0]) <= 180 && Math.abs(z[1]) <= 90; }); if (!r.ok) r.why = T('l’image partirait hors du monde');
            } catch (e) { r.ok = false; r.why = e.message; }
        }
        return out;
    }
    /** la méthode conseillée : la plus petite erreur « repère retiré », à égalité (20 %) la plus simple */
    function advise(F) { const L = METHODS.map(m => m[0]).filter(k => F[k].ok && F[k].looM != null && Number.isFinite(F[k].looM)); if (!L.length) return F.affine.ok ? 'affine' : F.helmert.ok ? 'helmert' : ''; const best = Math.min(...L.map(k => F[k].looM)), px = Math.max(.5, F.helmert.scale || 0) /* moins d'un pixel d'écart : la plus simple */; return ['helmert', 'affine', 'projective', 'poly2', 'tps', 'poly3'].find(k => L.includes(k) && F[k].looM <= best * 1.2 + px) || L[0]; }
    if (typeof document === 'undefined') { ext.carteCalage = {fits, advise}; if (typeof module !== 'undefined' && module.exports) module.exports = {fits, advise}; return; }

    const C = () => ext.carteLibre, U = () => ext.carteLibreSigUi, D = () => ext.carteDonnees.data, H = ext.carteDonneesUi.H, {esc, btn, adv, say, busy, msgP, toast, nf} = H;
    const warpHref = (href, model, w, h) => ext.carteLibreQgis2Ui.warpImage(href, model, w, h);
    const fm = m => (m == null || !Number.isFinite(m) ? '—' : m < 1000 ? nf(m, m < 10 ? 1 : 0) + ' m' : nf(m / 1000, 2) + ' km');
    const loadImg = href => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(T('Image illisible.'))); i.src = href; });
    const pixels = async (href, max = 4096) => { const im = await loadImg(href), k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k)), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', {willReadFrequently: true}); g.drawImage(im, 0, 0, w, h); return {width: w, height: h, rgba: g.getImageData(0, 0, w, h).data}; };

    function openGeoref(tool, {lid = ''} = {}) {
        const imgs = () => D().live(tool).layers.filter(L => L.type === 'image' && L.style?.href); if (!imgs().length) { toast(T('Ajoute d’abord l’image de la vieille carte : « ＋ Calque ▾ » → « Image (vieille carte scannée…) ».')); return null; }
        const all = imgs(); lid = lid || (all.some(L => L.id === tool.sel?.()) ? tool.sel() : (all.find(L => L.style.georef?.pts?.length >= 2) || all[all.length - 1]).id); const L0 = all.find(L => L.id === lid), g0 = L0.style.georef || {}, src = g0.src || L0.style.href, w = g0.srcW || g0.w || 0, h = g0.srcH || g0.h || 0;
        const pts = (g0.pts || []).map(q => ({...q, on: q.on !== false})); let F = null, cur = g0.method || 'affine';
        const d = U().dock(tool, T('🗺️ Calage précis'), `<div class="clo-row"><label class="sig-inl">${esc(T('Image'))} <select name="lay">${U().layerOpts(all, lid)}</select></label>${btn('pts', 'Ajouter des repères sur l’image', {icon: '📍'})}</div>
            ${pts.length ? `<div data-cd-meth></div><h5>${esc(T('Les repères, du plus faux au plus juste'))}</h5><div class="sig-twrap" data-cd-pts></div>
            <div class="clo-row">${btn('ok', 'Appliquer ce calage', {pri: true, icon: '✓'})}${btn('tif', 'Enregistrer en GeoTIFF', {icon: '⤓', dis: !g0.m})}</div>
            ${adv(`<p class="cl-mini">${esc(T('« Repère retiré » : chaque repère est enlevé à son tour, la carte calée sans lui, et l’erreur mesurée à sa place. C’est le meilleur juge d’une méthode : une plaque mince a toujours 0 m d’erreur sur ses propres repères.'))}</p><div class="clo-row">${btn('world', 'Fichier de position (.pgw) seul', {icon: '⤓', dis: !g0.m})}</div>`)}` : `<p class="cl-mini">${esc(T('Cette image n’a pas encore de repère. Il en faut deux au moins ; quatre, c’est mieux.'))}</p>`}${msgP}`, {wide: true, onClose: () => U().state(tool).pairs = []});
        const $ = q => d.querySelector(q), used = () => pts.filter(q => q.on);
        function draw() {
            if (!pts.length) return; F = fits(used(), w, h); if (!F[cur]?.ok) cur = advise(F) || cur; const best = advise(F), r = F[cur];
            $('[data-cd-meth]').innerHTML = `<div class="sig-twrap"><table class="sig-table"><thead><tr><th scope="col">${esc(T('Méthode'))}</th><th scope="col">${esc(T('Erreur moyenne'))}</th><th scope="col">${esc(T('Pire repère'))}</th><th scope="col">${esc(T('Repère retiré'))}</th></tr></thead><tbody>${METHODS.map(([k, l, g, b]) => { const x = F[k]; return `<tr class="${x.ok ? '' : 'is-off'}"><td><label class="cd-opt"><input type="radio" name="m" value="${k}"${k === cur ? ' checked' : ''}${x.ok ? '' : ' disabled'}><span><b>${esc(T(l))}</b>${k === best ? ` <em class="cd-best">${esc(T('conseillée'))}</em>` : ''}${H.pc(g, b)}</span></label></td>${x.ok ? `<td>${fm(x.rmseM)}</td><td>${fm(x.maxM)}</td><td>${fm(x.looM)}</td>` : `<td colspan="3">${esc(x.have < x.need ? T('il faut {n} repères (tu en as {m})', {n: x.need, m: x.have}) : x.why || T('impossible avec ces repères'))}</td>`}</tr>`; }).join('')}</tbody></table></div>`;
            let u = 0; const rows = pts.map((q, i) => ({q, i, e: q.on && r?.ok ? r.by[u++] : null})).sort((a, b) => (b.e ?? -1) - (a.e ?? -1)), med = r?.ok ? r.by.slice().sort((a, b) => a - b)[Math.floor(r.by.length / 2)] : 0;
            $('[data-cd-pts]').innerHTML = `<table class="sig-table"><thead><tr><th scope="col">${esc(T('Sert'))}</th><th scope="col">#</th><th scope="col">${esc(T('Erreur'))}</th><th scope="col">${esc(T('Sur l’image (x, y)'))}</th><th scope="col">${esc(T('Sur la carte (latitude, longitude)'))}</th><th></th></tr></thead><tbody>${rows.map(({q, i, e}) => { const bad = e != null && r.by.length > 3 && e > 2.5 * med && e > 1; return `<tr class="${bad ? 'is-bad' : ''}"><td><input type="checkbox" data-on="${i}"${q.on ? ' checked' : ''} aria-label="${esc(T('Se servir du repère {n}', {n: i + 1}))}"></td><th scope="row">${i + 1}</th><td><b>${e == null ? '—' : fm(e)}</b>${bad ? ` ⚠ ${esc(T('à revoir'))}` : ''}</td><td><input type="text" size="13" data-xy="${i}" value="${nfp(q.px)}, ${nfp(q.py)}" aria-label="${esc(T('Repère {n} sur l’image', {n: i + 1}))}"></td><td><input type="text" size="21" data-ll="${i}" value="${q.lat.toFixed(6)}, ${q.lon.toFixed(6)}" aria-label="${esc(T('Repère {n} sur la carte', {n: i + 1}))}"></td><td><button type="button" class="cl-ib" data-rm="${i}" aria-label="${esc(T('Retirer le repère {n}', {n: i + 1}))}">🗑</button></td></tr>`; }).join('')}</tbody></table>`;
            $('[data-cd=ok]').disabled = !r?.ok; if (r?.ok) { const n = used().length, few = n < METHODS.find(m => m[0] === cur)[4] + 1; say(d, (few ? T('Trop peu de repères pour juger : ajoutes-en au moins un de plus.') : T('En moyenne, un lieu de la vieille carte tombe à {e} de sa vraie place (pire repère : {m}).', {e: fm(r.looM ?? r.rmseM), m: fm(r.maxM)})) + (r.warn ? ' ' + r.warn : '') + (cur === 'helmert' ? ' ' + T('Tournée de {a}°.', {a: nf(r.rotation, 1)}) : '')); }
            const s2 = U().state(tool); s2.pairs = pts.map(q => (q.on ? {lon: q.lon, lat: q.lat} : {lon: NaN})); U().redrawOver(tool);
        }
        const nfp = v => String(Math.round(v * 10) / 10);
        async function apply() {
            const r = F[cur]; if (!r?.ok) return; const W0 = w || (await loadImg(src)).naturalWidth, H0 = h || (await loadImg(src)).naturalHeight, bent = r.m ? null : await warpHref(src, r.model, W0, H0), s = D().draft(tool), L = s.layers.find(x => x.id === lid); if (!L) throw new Error(T('Ce calque n’existe plus.')); // le brouillon se prend après l'attente : rien de ce qui a changé entre-temps ne se perd
            const keep = {pts: pts.map(q => ({px: q.px, py: q.py, lon: q.lon, lat: q.lat, ...(q.on ? {} : {on: false})})), method: cur, rms: Math.round(r.rmseM * 10) / 10, rmsBy: Object.fromEntries(METHODS.map(m => m[0]).filter(k => F[k].ok).map(k => [k, Math.round(F[k].rmseM * 10) / 10]))};
            if (r.m) L.style = {...L.style, href: src, georef: {w: W0, h: H0, m: r.m.map(v => +v.toPrecision(12)), ...keep}}; else L.style = {...L.style, href: bent.href, georef: {w: bent.w, h: bent.h, m: bent.m.map(v => +v.toPrecision(12)), ...keep, src, srcW: W0, srcH: H0}};
            D().commit(tool, s, T('✓ Vieille carte calée : {m} (erreur moyenne {e})', {m: T(METHODS.find(x => x[0] === cur)[1]), e: fm(r.rmseM)})); $('[data-cd=tif]').disabled = false; const wb = $('[data-cd=world]'); if (wb) wb.disabled = false; say(d, T('✓ Calage appliqué.'));
        }
        d.addEventListener('change', e => { const t = e.target; if (t.name === 'lay') return openGeoref(tool, {lid: t.value}); if (t.name === 'm') { cur = t.value; return draw(); } if (t.dataset.on != null) { pts[t.dataset.on].on = t.checked; return draw(); }
            if (t.dataset.ll != null) { const c = ext.carteDessin.P.parseLL(t.value); if (!c) { draw(); return say(d, T('Coordonnées illisibles (exemple : 48.8566, 2.3522).'), true); } Object.assign(pts[t.dataset.ll], {lon: c[0], lat: c[1]}); return draw(); }
            if (t.dataset.xy != null) { const m = t.value.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/); if (!m) { draw(); return say(d, T('Écris deux nombres : x, y.'), true); } Object.assign(pts[t.dataset.xy], {px: +m[1], py: +m[2]}); return draw(); } return undefined; });
        d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.rm != null) { const i = +b.dataset.rm, gone = pts.splice(i, 1)[0]; draw(); ext_undo(T('Repère {n} retiré', {n: i + 1}), () => { pts.splice(i, 0, gone); draw(); }); }
            if (b.dataset.cd === 'pts') U().openGeoref(tool, lid); if (b.dataset.cd === 'ok') busy(d, b, 'Calage…', apply); if (b.dataset.cd === 'tif') busy(d, b, 'Fabrication du GeoTIFF…', async () => { await exportImage(tool, lid); say(d, T('✓ GeoTIFF enregistré (dernier calage appliqué).')); });
            if (b.dataset.cd === 'world') { const L = D().live(tool).layers.find(x => x.id === lid); H.save(R().writeWorldFile(L.style.georef.m), H.fileName(L.name) + '.pgw', 'text/plain'); } });
        U().startMode(tool, 'q2', {pairs: []}); U().state(tool).mode = 'georef'; draw(); return d;
    }
    const ext_undo = (m, undo) => root.LCNDA_APP?.undoToast?.(m, {undo});
    /** l'image calée d'un calque → GeoTIFF en degrés (EPSG:4326) */
    async function exportImage(tool, lid) {
        const L = D().live(tool).layers.find(x => x.id === lid), g = L?.style?.georef; if (!g?.m) throw new Error(T('Applique d’abord un calage.')); const im = await pixels(L.style.href), kx = g.w / im.width, ky = g.h / im.height, m = [g.m[0] * kx, g.m[1] * ky, g.m[2], g.m[3] * kx, g.m[4] * ky, g.m[5]];
        const u8 = await R().writeGeoTIFF({width: im.width, height: im.height, rgba: im.rgba, m, epsg: 4326, deflate: true}); H.save(u8, H.fileName(L.name) + '.tif', 'image/tiff'); return u8;
    }
    /** toute la carte dessinée → GeoTIFF : l'image de l'export (personnes vivantes masquées), redressée en degrés */
    function exportMap(tool) {
        return ext.carteLibreOutils.dlg(T('🗺️ La carte en GeoTIFF'), `<p class="cl-mini">${esc(T('Une image qui sait où elle est : un autre logiciel de cartes la pose au bon endroit. Le titre et la légende y sont dessinés aussi : masque-les avant si tu n’en veux pas.'))}</p><fieldset class="clo-fs"><legend>${esc(T('Finesse'))}</legend>${H.radio('dpr', '2', 'Normale', 'fichier léger', 'un peu floue à l’impression', true)}${H.radio('dpr', '4', 'Fine', 'nette à l’impression', 'fichier lourd')}</fieldset>
            <label class="cl-chk"><input type="checkbox" checked disabled> ${esc(T('Sans les personnes vivantes, peut-être vivantes ou confidentielles (toujours)'))}</label>`, {ok: T('Enregistrer'), onOk: async el => {
            const u8 = await mapTiff(tool, +el.querySelector('[name=dpr]:checked').value); H.save(u8, H.fileName(D().live(tool).title || T('carte')) + '.tif', 'image/tiff'); return true; }});
    }
    async function mapTiff(tool, dpr = 2) {
        const s = D().draft(tool), raw = {}; for (const L of s.layers) if (['source', 'points', 'heat', 'hex'].includes(L.type)) raw[L.id] = tool.dataOf(L.id) || await U().fcOf(tool, L.id); // toutes les lignes passent par le masque, même celles qui n'étaient pas encore lues
        s.frozen = {...(s.frozen || {}), data: await D().clean(raw)}; s.layers.forEach(L => { if (s.frozen.data[L.id] && L.data) L.data = s.frozen.data[L.id]; });
        const blob = await C().exportAs('png', s, {download: false, dpr}), href = URL.createObjectURL(blob); let im; try { im = await pixels(href, 6000); } finally { URL.revokeObjectURL(href); }
        const v = s.view, pr = C().project(v.bbox, v.width, v.height, v.projection), k = im.width / v.width, B = [Infinity, Infinity, -Infinity, -Infinity];
        for (let i = 0; i <= 20; i++) for (const [x, y] of [[i / 20, 0], [i / 20, 1], [0, i / 20], [1, i / 20]]) { const c = pr.inv(x * v.width, y * v.height); if (Number.isFinite(c[0]) && Number.isFinite(c[1])) { B[0] = Math.min(B[0], c[0]); B[1] = Math.min(B[1], c[1]); B[2] = Math.max(B[2], c[0]); B[3] = Math.max(B[3], c[1]); } }
        if (!Number.isFinite(B[0]) || B[2] - B[0] > 360) throw new Error(T('Cette projection ne peut pas être enregistrée en GeoTIFF : choisis une vue plus petite.'));
        const FIT = {at: (x, y) => pr.inv(x / k, y / k), inv: (lon, lat) => pr.p(lon, lat).map(q => q * k)}, W = await R().warp(im, FIT, {bbox: B, width: im.width, height: im.height});
        return R().writeGeoTIFF({width: W.width, height: W.height, rgba: W.rgba, bbox: W.bbox || B, epsg: 4326, deflate: true});
    }
    ext.carteCalage = {openGeoref, exportMap, mapTiff, exportImage, warpHref, fits, advise};
})();
