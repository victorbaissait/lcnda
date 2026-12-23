/* LCNDA — 🖌 Carte à dessiner : 📍 CARTE DE TERRAIN, côté ordinateur (fonction 35 de docs/design/cartes-separees-qgis.html).
 *  1. « Envoyer cette carte au téléphone » : une image de la carte, sans les personnes vivantes ni confidentielles (carteLibreExport.prepare) ;
 *  2. sur place, le téléphone (assets/js/app-terrain.js) pose des points avec une photo, même sans réseau ;
 *  3. ici, les points reçus vont dans LEUR carte (celle-ci, ou une autre du classeur par cartesSep.patchMap), avec ↶ Annuler ; la photo
 *     reste dans « 📥 À trier », à relier à une personne.
 *  Serveur : lib/carte_terrain.php, par inbox_list&carte=1 et inbox_write (carte_offre, carte_retire, carte_points). Rien sur Internet.
 *  Chargé à la demande par heritage-carte-calculs.js. Essai : tests/test-carte-calculs-3d.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, C = () => ext.carteLibre, O = () => ext.carteLibreOutils, SEP = () => ext.cartesSep;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = o => JSON.parse(JSON.stringify(o));
    const KINDS = {tombe: 'Tombe', croix: 'Croix, calvaire', maison: 'Maison', plaque: 'Plaque', autre: 'Autre'};
    const HOWS = {gps: 'position du téléphone', photo: 'position écrite dans la photo', doigt: 'montré du doigt', ecrit: 'coordonnées écrites'};
    const FIELDS = () => [{key: 'sorte', label: T('Sorte'), type: 'text'}, {key: 'date', label: T('Date'), type: 'date'}, {key: 'position', label: T('Position'), type: 'text'}, {key: 'precision_m', label: T('Précision (m)'), type: 'number'}, {key: 'photo', label: T('Photo'), type: 'text'}];
    const featOf = p => ({type: 'Feature', geometry: {type: 'Point', coordinates: [p.lon, p.lat]}, properties: {name: p.note || T(KINDS[p.kind] || 'Autre'), sorte: T(KINDS[p.kind] || 'Autre'), date: String(p.at).slice(0, 10), position: T(HOWS[p.how] || ''), ...(p.acc != null ? {precision_m: p.acc} : {}), photo: p.photo ? T('dans 📥 À trier') : ''}});
    /** les relevés vont dans le calque « Relevés du terrain » de la carte (créé la première fois) ; rend la même Spec */
    function putPoints(spec, pts) {
        const feats = pts.map(featOf); let L = (spec.layers || []).find(x => x.meta?.terrain && Array.isArray(x.data?.features));
        if (L) L.data = {...L.data, features: [...L.data.features, ...feats]};
        else spec.layers.push({id: `ct${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, type: 'source', name: T('Relevés du terrain'), source: null, visible: true, locked: false, opacity: 1, blend: 'normal', data: {type: 'FeatureCollection', features: feats}, style: {role: 'none', valueBy: 'sorte', pointSize: 6, shape: 'rond', labels: true}, meta: {origin: 'terrain', terrain: true, kind: 'points', fields: FIELDS()}});
        return spec;
    }
    /** l'image pour le téléphone : Mercator (le téléphone calcule dessus), sans cadre ni légende, 1 600 points de large au plus */
    async function picture(spec0) {
        const P = await ext.carteLibreExport.prepare(spec0, {hideLiving: true}), s = P.spec, k = Math.min(1, 1600 / s.view.width, 1600 / s.view.height), dpr = Math.min(2, 1600 / Math.max(s.view.width, s.view.height)); s.view.projection = 'mercator'; s.deco = {...(s.deco || {}), visible: false};
        const v = C().project(s.view.bbox, s.view.width, s.view.height, 'mercator').view, bbox = [Math.min(v[0], v[2]), Math.min(v[1], v[3]), Math.max(v[0], v[2]), Math.max(v[1], v[3])];
        if (bbox[0] < -180 || bbox[2] > 180 || bbox[1] < -85 || bbox[3] > 85) throw new Error(T('La carte est trop large : rapproche-toi de l’endroit où tu vas.'));
        const bm = await createImageBitmap(await C().exportAs('png', s, {download: false, dpr: Math.max(k, dpr)})), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; const g = c.getContext('2d'); g.fillStyle = s.theme?.bg || '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0); bm.close?.();
        return {img: c.toDataURL('image/jpeg', .85), bbox, removed: P.removed, kmWide: (bbox[2] - bbox[0]) * 111.32 * Math.cos((bbox[1] + bbox[3]) / 2 * Math.PI / 180)};
    }
    const write = (op, d) => A().api('inbox_write', {}, {method: 'POST', body: {op, ...d}});
    const mapName = async (tool, s) => { try { const m = (await SEP()?.maps?.(tool) || []).find(x => x.current); if (m?.name) return m.name; } catch (_) {} return s.title || T('Ma carte'); };
    async function openTerrain(tool) {
        const D = O().dlg(T('📍 Carte de terrain (téléphone)'), `<p class="cl-mini">${esc(T('Avant de partir, envoie la carte au téléphone. Sur place, il pose des points avec une photo, même sans réseau. Au retour, ils reviennent dans la bonne carte.'))}</p>
            <section class="q3-fmt"><h4>1. ${esc(T('Avant de partir'))}</h4><div class="clo-row"><button type="button" class="cl-tb cl-pri" data-ct-send>📱 ${esc(T('Envoyer cette carte au téléphone'))}</button></div><div data-ct-maps></div><p class="cl-mini">${esc(T('Le téléphone doit être ajouté une fois : Réglages → Plusieurs ordinateurs → 📱 Téléphone de terrain. Sur le téléphone, ouvre la page à la maison et garde-la ouverte.'))}</p></section>
            <section class="q3-fmt"><h4>2. ${esc(T('Au retour'))}</h4><div data-ct-points aria-live="polite"></div></section>
            <section class="q3-fmt"><h4>📡 ${esc(T('Et ma position ?'))}</h4><p class="cl-mini">${esc(T('Par le wifi de la maison, le navigateur du téléphone refuse de donner la position (il l’exige en HTTPS). On montre donc l’endroit du doigt, ou la photo le donne si le téléphone le permet. Pour le point bleu en direct, emporte le PDF géolocalisé dans une appli de carte libre.'))}</p><button type="button" class="cl-tb" data-ct-pdf>📄 ${esc(T('PDF géolocalisé…'))}</button></section>`, {wide: true});
        const el = D.el, $ = s => el.querySelector(s), say = (t, bad) => O().msg(el, t, bad); let S = {maps: [], points: []};
        const here = () => Number(tool.id?.() || 0);
        async function load() { S = await A().api('inbox_list', {carte: 1}); if (!el.isConnected) return;
            $('[data-ct-maps]').innerHTML = S.maps.length ? `<ul class="cc-list">${S.maps.map(m => `<li><span>🗺 <b data-i18n-off>${esc(m.name)}</b> <small>${Math.max(1, Math.round(m.bytes / 1024)).toLocaleString('fr-FR')} Ko</small></span><button type="button" class="cl-tb" data-ct-del="${m.id}">${esc(T('Retirer du téléphone'))}</button></li>`).join('')}</ul>` : `<p class="cl-mini">${esc(T('Aucune carte sur le téléphone.'))}</p>`;
            const by = new Map(); S.points.forEach(p => { if (!by.has(p.map)) by.set(p.map, []); by.get(p.map).push(p); });
            $('[data-ct-points]').innerHTML = (S.more ? `<p class="cl-warn">⚠ ${esc(T('{n} points de plus attendent : ils paraîtront quand ceux-ci seront sur la carte.', {n: S.more}))}</p>` : '') + (by.size ? [...by].map(([id, ps]) => `<div class="cc-grp"><b data-i18n-off>${esc(ps[0].map_name || (id === here() ? T('Cette carte') : T('Carte retirée du téléphone')))}</b>${id === here() ? ` <small>(${esc(T('cette carte'))})</small>` : ''}<ul class="cc-list">${ps.slice(0, 50).map(p => `<li><span>${p.photo ? `<img src="api.php?action=inbox_file&amp;id=${p.id}&amp;thumb=1" alt="" loading="lazy">` : ''}${esc(T(KINDS[p.kind] || 'Autre'))}${p.note ? ` · <span data-i18n-off>${esc(p.note)}</span>` : ''}<br><small>${esc(p.at)} · ${esc(T(HOWS[p.how] || ''))}${p.acc != null ? ' · ' + esc(T('à {n} m près', {n: p.acc})) : ''}</small></span></li>`).join('')}</ul>${ps.length > 50 ? `<p class="cl-mini">${esc(T('… et {n} autres', {n: ps.length - 50}))}</p>` : ''}
                <div class="clo-row"><button type="button" class="cl-tb cl-pri" data-ct-add="${id}">➕ ${esc(T('Mettre {n} point(s) sur la carte', {n: ps.length}))}</button>${id === here() ? '' : `<button type="button" class="cl-tb" data-ct-here="${id}">${esc(T('Plutôt sur la carte ouverte'))}</button>`}</div></div>`).join('') : `<p class="cl-mini">${esc(T('Aucun point reçu. Ils arrivent quand le téléphone retrouve le wifi de la maison.'))}</p>`); }
        const undo = (text, fn) => { if (A().undoToast) A().undoToast(text, {undo: fn}); else A().toast?.(text); };
        async function add(from, to) { const pts = S.points.filter(p => p.map === from); if (!pts.length) return; const ids = pts.map(p => p.id);
            if (to === here() || !to) { const s = putPoints(tool.spec(), pts); tool.set(s); await write('carte_points', {ids, done: true}); undo(T('{n} point(s) ajoutés à la carte', {n: pts.length}), async () => { const c = tool.el.querySelector('[data-cl-cmd="undo"]'); if (c && !c.disabled) c.click(); await write('carte_points', {ids, done: false}); if (el.isConnected) load(); }); }
            else { if (!SEP()?.patchMap) throw new Error(T('Ouvre d’abord cette carte, puis ajoute ses points.')); const r = await SEP().patchMap(to, s => putPoints(s, pts)); await write('carte_points', {ids, done: true}); undo(T('{n} point(s) ajoutés à « {c} »', {n: pts.length, c: pts[0].map_name}), async () => { await SEP().undoPatch(r); await write('carte_points', {ids, done: false}); if (el.isConnected) load(); }); }
            await load(); }
        el.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (d.ctPdf !== undefined) { D.close(); ext.carteLibreQgis3.openPhone(tool, 'pdf'); return; } if (![d.ctSend, d.ctDel, d.ctAdd, d.ctHere].some(v => v !== undefined)) return; b.disabled = true; say('');
            try {
                if (d.ctSend !== undefined) { if (SEP()?.flush) await SEP().flush(tool); else await tool.save?.(); const id = here(); if (!id) throw new Error(T('Enregistre d’abord la carte (💾), puis envoie-la.')); say(T('Je prépare l’image…')); const s = tool.spec(), p = await picture(s); await write('carte_offre', {id, name: await mapName(tool, s), bbox: p.bbox, img: p.img});
                    say(T('✓ Carte prête : le téléphone la prendra à sa prochaine ouverture.') + (p.kmWide > 30 ? ' ⚠ ' + T('Elle fait {k} km de large : rapproche-toi pour poser des points précis.', {k: Math.round(p.kmWide)}) : '') + (p.removed ? ' ' + T('Personnes vivantes ou confidentielles : laissées de côté.') : '')); await load(); }
                else if (d.ctDel) { const id = Number(d.ctDel); await write('carte_retire', {id}); await load(); say(T('Retirée. Le téléphone l’oubliera à sa prochaine ouverture.')); }
                else if (d.ctAdd) await add(Number(d.ctAdd), Number(d.ctAdd)); else if (d.ctHere) await add(Number(d.ctHere), 0);
            } catch (x) { say(x.message || String(x), true); } finally { b.disabled = false; } });
        try { await load(); } catch (x) { say(x.message || String(x), true); } return D;
    }
    const api = {openTerrain, putPoints, featOf, picture, KINDS, HOWS, clone};
    ext.carteTerrain = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
