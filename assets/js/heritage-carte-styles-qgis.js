/* LCNDA — 📋 Carte à dessiner : ÉCHANGER LES STYLES (maquette validée : docs/design/cartes-separees-qgis.html, fonction 24).
 *  Copier et coller un style (dans un autre calque, dans une autre carte), fichiers QML et SLD (ouvrir, enregistrer), groupes dans des
 *  groupes, thèmes qui gardent aussi les couleurs. Chargé à la demande (groupe « carteSorties » de app-a-la-demande.js) par heritage-carte-styles.js.
 *  Les fichiers sont lus et écrits par app-carte-formats-core.js (readQML, writeQML, readSLD, writeSLD, styleToLayer, layerToStyle) :
 *  XML sans DOCTYPE dangereux ni entité, tailles bornées. Ce qui ne passe pas est toujours dit, calque par calque.
 *  API : window.LCNDA_EXT.carteStylesQgis = {run(commande, outil), lostOf(calque), toStyle(calque, données, spec) → {style, lost}, paste(style, parts, avant), PARTS, clip()}
 *  Essai : tests/test-carte-styles-sorties.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const O = () => ext.carteLibreOutils, F = () => ext.carteFormats, U = () => ext.carteLibreSigUi, A = () => root.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const toast = (t, k) => A().toast?.(t, k);
    const nameOf = L => L.name || T(ext.carteLibre?.sources?.[L.source]?.label || L.type);
    const fileName = s => (String(s || 'style').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'style');
    function save(text, name, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }

    /* ═════════ copier, coller ═════════ */
    /** les morceaux d'un style qu'on peut coller un par un */
    const PARTS = [['couleurs', 'Couleurs et classes', /^(fill|fillOpacity|stroke|strokeWidth|dash|color|shape|size|pointSize|role|valueBy|classes|classMethod|breaks|ramp|rules|hatch|dots|bi|sizeBy|mode|catColors|colors|reverse)$/],
        ['donnees', 'Pilotage par les données', /^(dd|arrow)$/], ['texte', 'Noms et textes', /^(label|labels|text|font|bold|italic|halo|callout|mask|callColor|curveAvoid)/],
        ['effets', 'Effets, relief, formes inversées', /^(fx|shadow|invert|tall|blend)/], ['graphiques', 'Petits graphiques', /^(chart|pies)/], ['reste', 'Le reste (zooms, légende…)', /./]];
    const partOf = k => PARTS.find(p => p[2].test(k))[0];
    const NEVER = new Set(['labelPos', 'href', 'georef', 'bbox', 'text', 'x', 'y', 'tgt']); // propre à un calque : jamais collé
    /** le style « from » collé sur « before », seulement les morceaux cochés (les réglages de ces morceaux sont remplacés, pas mélangés) */
    function paste(from, parts, before) { const on = new Set(parts), out = clone(before) || {}; Object.keys(out).forEach(k => { if (!NEVER.has(k) && on.has(partOf(k))) delete out[k]; }); Object.entries(from || {}).forEach(([k, v]) => { if (!NEVER.has(k) && on.has(partOf(k))) out[k] = clone(v); }); return out; }
    let clip = null; // le style copié : reste tant que l'app est ouverte, d'une carte à l'autre
    function copy(tool) { const L = tool.spec().layers.find(x => x.id === tool.sel()); if (!L) return; clip = {name: nameOf(L), type: L.type, style: clone(L.style || {}), opacity: L.opacity}; toast(T('✓ Style de « {n} » copié : ouvre un autre calque ou une autre carte, puis « Coller le style ».', {n: clip.name})); }
    function openPaste(tool) {
        if (!clip) { toast(T('Copie d’abord le style d’un calque.')); return; } const s = tool.spec(), can = s.layers.filter(L => (L.type === 'source') === (clip.type === 'source') && !['text', 'annotation', 'image'].includes(L.type)); if (!can.length) { toast(T('Aucun calque de la même sorte dans cette carte.')); return; }
        O().dlg(T('📥 Coller le style de « {n} »', {n: clip.name}), `<fieldset class="clo-fs"><legend>${esc(T('Quoi coller'))}</legend>${PARTS.map(([k, l]) => `<label class="cl-chk"><input type="checkbox" name="p_${k}" checked> ${esc(T(l))}</label>`).join('')}</fieldset>
            <fieldset class="clo-fs"><legend>${esc(T('Dans quels calques'))}</legend>${can.map(L => `<label class="cl-chk"><input type="checkbox" name="l_${esc(L.id)}"${L.id === tool.sel() ? ' checked' : ''}> ${esc(nameOf(L))}</label>`).join('')}</fieldset><p class="cl-mini">${esc(T('Les noms placés à la main et les données ne sont pas touchés.'))}</p>`,
        {ok: T('Coller'), onOk: el => { const f = new FormData(el.querySelector('form')), parts = PARTS.map(p => p[0]).filter(k => f.has('p_' + k)), s2 = tool.spec(); let n = 0; s2.layers.forEach(L => { if (!f.has('l_' + L.id)) return; L.style = paste(clip.style, parts, L.style); n++; }); if (!n || !parts.length) throw new Error(T('Coche au moins un calque et une case.')); tool.set(s2); toast(T('✓ Style collé dans {n} calque(s) (↶ pour revenir).', {n})); }});
    }

    /* ═════════ QML et SLD ═════════ */
    /** ce que ces fichiers ne savent pas dire, en plus de ce que le lecteur de formats signale */
    function lostOf(L) {
        const s = L?.style || {}, o = []; if (s.bi?.on) o.push(T('les deux variables à la fois')); if (s.dots?.on) o.push(T('la densité de points')); if (s.hatch) o.push(T('les hachures')); if (s.dd && Object.keys(s.dd).length) o.push(T('le style piloté par les données')); if (s.arrow) o.push(T('les flèches au bout des traits'));
        if (Object.keys(s.labelPos || {}).length) o.push(T('les noms placés à la main')); if (s.fx?.length || s.shadow) o.push(T('les effets (halo, ombre, flou)')); if (s.invert?.on) o.push(T('les formes inversées')); if (s.tall?.on) o.push(T('le faux relief')); if (s.chart?.on) o.push(T('les petits graphiques')); if (s.pies?.on || s.pies?.fields) o.push(T('les camemberts')); return o;
    }
    /** le style d'un calque → le Style neutre de carteFormats ; « couleur selon une colonne » devient des classes (ou des catégories) QGIS, avec les couleurs qu'on voit */
    function toStyle(L, fc, spec = {}) {
        const st = L.style || {}, r = F().layerToStyle(L, fc, {theme: spec.theme || {}}), out = r.style, lost = [...(r.lost || [])], k = st.valueBy, feats = (fc?.features || []).filter(f => f.geometry); if (st.sizeBy) lost.push(T('la taille selon une colonne'));
        if (!k || out.kind !== 'simple' || !feats.length) return {style: out, lost}; if (k[0] === '_') { lost.push(T('la couleur selon « {c} »', {c: k === '_year' ? T('Année') : k})); return {style: out, lost}; }
        const base = {...L, style: {...st, hatch: false, dots: null, bi: null, dd: null, arrow: false, rules: null}}; let sty = null; for (const fn of ext.carteLibre?.hooks?.styler || []) { try { sty = fn(base, feats, {spec: {...spec, theme: spec.theme || {}}, dataOf: () => null}); } catch (_) { sty = null; } if (sty?.fill) break; } if (!sty?.fill) return {style: out, lost};
        const val = f => { const v = f.properties?.[k]; return v == null || v === '' ? null : v; }, vals = feats.map(val).filter(v => v !== null), nums = vals.every(v => Number.isFinite(+v)), paint = c => ({...out.symbol, ...(out.geom === 'line' ? {stroke: c} : {fill: c, ...(out.geom === 'polygon' ? {fillOpacity: Number.isFinite(+st.fillOpacity) && st.fillOpacity !== '' && st.fillOpacity != null ? +st.fillOpacity : .85} : {})})}), hexc = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#cccccc'), rgb = c => { const m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(c || ''); return m ? '#' + m.slice(1).map(v => (+v).toString(16).padStart(2, '0')).join('') : hexc(c); };
        if (nums) { const v = vals.map(Number), typed = String(st.breaks || '').trim() ? String(st.breaks).split(/[;,\s]+/).map(Number).filter(Number.isFinite).sort((a, b) => a - b) : null, br = typed || O()?.classesOf?.(v, Math.max(2, Math.min(9, +st.classes || 5)), st.classMethod) || [], [mn, mx] = v.reduce((o, x) => [x < o[0] ? x : o[0], x > o[1] ? x : o[1]], [Infinity, -Infinity]); if (!br.length) return {style: out, lost};
            let lo = mn; const cls = []; br.forEach((b, i) => { const hi = i === br.length - 1 ? Math.max(b, mx) : b, f = feats.find(x => val(x) !== null && +val(x) <= hi && (i === 0 || +val(x) > lo)); if (hi > lo || !i) cls.push({label: `${lo} – ${hi}`, visible: true, min: lo, max: hi, symbol: paint(rgb(f ? sty.fill(f) : null))}); lo = hi; }); return {style: {...out, kind: 'graduated', field: k, classes: cls, other: null}, lost}; }
        const seen = new Map(); feats.forEach(f => { const v = val(f); if (v !== null && !seen.has(String(v))) seen.set(String(v), rgb(sty.fill(f))); }); return {style: {...out, kind: 'categorized', field: k, classes: [...seen].map(([v, c]) => ({label: v, visible: true, value: v, symbol: paint(c)})), other: out.symbol}, lost};
    }
    const list = a => (a.length ? `<ul class="cst-lost">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="cl-mini">✓ ${esc(T('Tout est passé.'))}</p>`);
    function openFiles(tool) {
        const L = tool.spec().layers.find(x => x.id === tool.sel()); if (!L) return; if (!F()?.writeQML) { toast(T('Le lecteur de fichiers QGIS n’est pas encore prêt.'), 'error'); return; } const ro = tool.ro;
        const d = O().dlg(T('⇄ Style de « {n} » : fichiers QGIS', {n: nameOf(L)}), `<fieldset class="clo-fs"><legend>${esc(T('Enregistrer ce style'))}</legend>
            <label class="cst-opt"><input type="radio" name="fmt" value="qml" checked><b>QML</b><span class="cl-mini">✓ ${esc(T('le format de QGIS : le plus complet'))} · ✗ ${esc(T('QGIS seulement'))}</span></label>
            <label class="cst-opt"><input type="radio" name="fmt" value="sld"><b>SLD</b><span class="cl-mini">✓ ${esc(T('lu par d’autres logiciels et par les serveurs de cartes'))} · ✗ ${esc(T('moins de réglages'))}</span></label>
            <button type="button" class="cl-tb cl-pri" data-cst-save>⤓ ${esc(T('Enregistrer le fichier'))}</button></fieldset>
            ${ro ? '' : `<fieldset class="clo-fs"><legend>${esc(T('Ouvrir un style'))}</legend><label class="cl-tb">📂 ${esc(T('Choisir un fichier .qml ou .sld'))}<input type="file" accept=".qml,.sld,.xml" data-cst-file class="cst-file"></label></fieldset>`}<div data-cst-res aria-live="polite"></div>`, {wide: true}), el = d.el, res = el.querySelector('[data-cst-res]');
        el.querySelector('[data-cst-save]').addEventListener('click', () => { try { const fmt = el.querySelector('[name=fmt]:checked').value, st = toStyle(L, tool.dataOf(L.id), tool.spec()), w = fmt === 'sld' ? F().writeSLD(st.style, {name: nameOf(L)}) : F().writeQML(st.style), lost = [...new Set([...lostOf(L).map(x => T('Pas dans ce fichier : {x}', {x})), ...(st.lost || []), ...(w.lost || [])])];
            save(w.text, `${fileName(nameOf(L))}.${fmt}`, 'application/xml'); res.innerHTML = `<p><b>✓ ${esc(T('Fichier enregistré.'))}</b></p>${list(lost)}`; } catch (e) { O().msg(el, e.message || String(e), true); } });
        el.querySelector('[data-cst-file]')?.addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try {
            if (f.size > 5 * 1048576) throw new Error(T('Fichier trop gros pour un style.')); const txt = await f.text(), sld = /<(\w+:)?StyledLayerDescriptor/i.test(txt.slice(0, 4000)), r = sld ? F().readSLD(txt) : F().readQML(txt), c = F().styleToLayer(r.style), s = tool.spec(), X = s.layers.find(x => x.id === L.id); if (!X) return;
            X.style = {...paste(c.style, ['couleurs', 'texte'], X.style), ...clone(c.style)}; tool.set(s); res.innerHTML = `<p><b>✓ ${esc(T('Style « {n} » appliqué (↶ pour revenir).', {n: f.name}))}</b></p>${list([...(r.lost || []), ...(c.lost || [])])}`; } catch (err) { O().msg(el, err.message || String(err), true); } });
    }

    async function run(cmd, tool) { if (!tool) return; if (cmd === 'copy') copy(tool); else if (cmd === 'paste') { if (!tool.ro) openPaste(tool); } else if (cmd === 'qgis') openFiles(tool); else if (cmd === 'themes') U()?.openViews?.(tool); }
    const api = {run, lostOf, toStyle, paste, PARTS, partOf, clip: () => clone(clip), copy, openPaste, openFiles};
    ext.carteStylesQgis = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
