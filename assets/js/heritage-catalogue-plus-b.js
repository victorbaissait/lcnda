/* LCNDA — 🎨 Catalogue raisonné, en plus (2/2) : la carte, les feuilles à imprimer, les images, les ventes aux enchères.
 * Maquette : docs/design/catalogue-raisonne-plus.html (outils 1, 14, 5, 6, 7, 10c, 3, 4, 17, 18, 19, 10b, 10d, 16).
 * Se branche sur ext.catPlus (heritage-catalogue-plus.js) : mapHtml, wallActions, afterHomeB, itemMoreB, homeMoreB, itemPanelB, fillPanelB.
 * Réutilise : la petite carte (ext.miniMap), « 🔍 Comparer deux photos » (ext.openPhotoCompare, son rideau), le diaporama (ext.openSlideshow),
 * la fenêtre d'impression (UI.openPrintDialog + UI.printSheets), les copies d'image (ext.rtUploadCopy), le serveur (op biblio : styles des sources).
 * Rien ne s'efface : « Réunir » recopie sans supprimer, chaque changement a son « ↶ Annuler ».
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {}, ART = () => window.LCNDA_ART;
    const T = (k, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? ''));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const plural = (n, w, pl) => (A()?.plural ? A().plural(n, w, pl) : `${n} ${n > 1 ? (pl || w + 's') : w}`);
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const U = () => ART()?.util;
    const arr = v => (Array.isArray(v) ? v : []);
    const yearOf = it => Number(it?.year) || Number(U()?.yearOf(it?.data?.date || '')) || 0;
    const get = (op, q = {}) => A().api('catplus', {op, ...q});
    const toast = (m, k) => A()?.toast?.(m, k);
    const PREF = 'genealogie-catalogue-plus';
    const readPref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const writePref = fn => { const p = readPref(); fn(p); try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (_) {} };
    const CP = ext.catPlus = ext.catPlus || {};
    CP.cmd = CP.cmd || {};
    const ong = () => ext.onglets?.catalogue;
    const works = st => (st ? st.of('work') : []);
    const photos = it => (ART()?.normPhotos ? ART().normPhotos(it?.data?.photos) : arr(it?.data?.photos));
    const src = p => (U()?.photoSrc ? U().photoSrc(p) : p.f ? `media/${p.f}` : p.u || '');
    const itemOf = b => { const st = CP.curStore(); const id = Number(b.dataset.id || b.closest('[data-crp-panel]')?.dataset.crpPanel || 0); return {st, it: st?.get?.(id) || null}; };
    const dlgStore = b => b.closest('dialog')?._crpStore || CP.curStore();
    const download = (name, text, type = 'text/plain') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: `${type};charset=utf-8`})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
    const safeName = s => fold(s).replace(/ /g, '-').slice(0, 60) || 'catalogue';
    const attrib = it => String(it?.data?.attribution || '');
    const doubtful = it => ['attribuee', 'douteuse', 'atelier', 'entourage', 'rejetee'].includes(attrib(it));
    /** les mesures d'une œuvre en cm (haut., larg.) ; null si on ne les a pas */
    const dimsOf = it => { const d = it?.data || {}, n = v => Number(String(v ?? '').replace(',', '.').replace(/[^\d.]/g, '')) || 0; const h = n(d.h), w = n(d.w); return h > 0 && w > 0 ? {h, w} : null; };
    const dimsText = it => { const d = dimsOf(it); return d ? `${String(d.h).replace('.', ',')} × ${String(d.w).replace('.', ',')} cm` : ''; };
    /** la fiche ouverte dans l'onglet, ou une fenêtre de catalogue */
    const openItem = (st, id) => { if (A()?.state?.module === 'catalogue' && ong()?.select) return ong().select({id}); const it = st?.get?.(id); if (it) ART()?.open?.(it.person_id || st.pid, {item: id}); };
    /** les œuvres choisies sur le mur (cases cochées), sinon toutes celles affichées */
    const picked = st => { const ids = ong()?.wallPicked?.() || [], all = works(st); const l = ids.map(id => st.get(id)).filter(it => it?.kind === 'work'); return l.length ? l : all; };
    const lenderOf = (st, it) => { const d = it.data || {}; if (['musee', 'depot'].includes(d.status)) { const h = U()?.refTitle?.(d.holder) || U()?.nameOf?.(d.holder) || ''; if (h) return h; } return T('Collection particulière'); };
    const artistLine = async (st, it) => { const pid = it.person_id || st.pid, [p] = await CP.peopleInfo([pid]); const nm = it.artist || p?.name || st.name || ''; return nm; };

    /* ═════════ 1 🗺 La carte (5ᵉ vue) et 14 ✏️ les lieux de création ═════════ */
    const LAYERS = [['where', '🏛', 'Où elles sont', '#1f4e9a'], ['expo', '🖼', 'Expositions', '#b5651d'], ['made', '✏️', 'Lieux de création', '#2e7d32']];
    const layersOn = () => { const v = readPref().layers; return Array.isArray(v) ? v.filter(k => LAYERS.some(l => l[0] === k)) : ['where']; };
    const isPrivate = it => { const d = it.data || {}; return ['prive', 'famille', 'vendu', 'inconnu', ''].includes(String(d.status || '')) ; };
    const MAP = {key: '', places: new Map(), life: [], year: 0, playing: 0};
    CP.mapHtml = (st, main) => {
        const on = layersOn();
        return `<div class="crp-map" data-crp-map><div class="crp-maptools"><div class="segmented crp-seg" role="group" aria-label="${esc(T('Les couches de la carte'))}">${LAYERS.map(([k, i, l]) => `<button type="button" class="${on.includes(k) ? 'is-active' : ''}" aria-pressed="${on.includes(k)}" data-crp="map-layer" data-k="${k}">${i} ${esc(T(l))}</button>`).join('')}</div>
            <span class="crp-mapyear" data-crp-mapyear ${on.includes('made') ? '' : 'hidden'}><label>${esc(T('Jusqu’en'))} <input type="range" data-crp-year min="0" max="0" value="0" aria-label="${esc(T('Jusqu’en'))}"> <b data-crp-yv></b></label> <button type="button" class="button small secondary" data-crp="map-play">▶ ${esc(T('Animer'))}</button></span></div>
            <div data-crp-mapstage>${UI().skeleton ? UI().skeleton(3) : ''}</div><div data-crp-maplist></div>
            <div class="ar-row crp-tools"><button type="button" class="button small secondary" data-crp="map-export">⤓ ${esc(T('Exporter les points (GeoJSON)'))}</button>${CP.layoutBtn('data-crp="map-layout"')}</div>
            <p class="muted crp-small">${esc(T('Les œuvres chez des particuliers sont montrées à la ville près, jamais à l’adresse.'))}</p></div>`;
    };
    /** tous les points de la carte : {key, lat, lon, label, color, works:[ids], kind} */
    const mapPoints = (st, main) => {
        const on = layersOn(), pts = new Map(), noPlace = [], P = MAP.places, Y = MAP.year;
        const add = (layer, ref, it, extra = '') => {
            const p = U()?.place?.(ref); const pl = p?.plid ? P.get(Number(p.plid)) : null;
            if (!pl || pl.lat == null || pl.lon == null) return false;
            const priv = layer === 'where' && isPrivate(it), r = priv ? 20 : 1000, lat = Math.round(pl.lat * r) / r, lon = Math.round(pl.lon * r) / r; // ≈ 5 km pour le privé
            const key = `${layer}:${lat},${lon}`, L = LAYERS.find(l => l[0] === layer);
            if (!pts.has(key)) pts.set(key, {key, lat, lon, label: `${L[1]} ${pl.name}`, color: L[3], works: [], layer, extra: []});
            const o = pts.get(key); if (it && !o.works.includes(it.id)) o.works.push(it.id); if (extra) o.extra.push(extra);
            return true;
        };
        main.filter(it => it.kind === 'work').forEach(it => {
            let ok = false;
            if (on.includes('where')) ok = add('where', it.data?.location, it) || ok;
            if (on.includes('expo')) arr(it.data?.exhibitions).forEach(r => { const ex = st.get(U()?.ref?.(r.ex)?.iid); if (ex) ok = add('expo', ex.data?.place, it) || ok; });
            if (on.includes('made') && (!Y || !yearOf(it) || yearOf(it) <= Y)) ok = add('made', it.data?.painted_at, it) || ok;
            if (!ok && on.includes('where')) noPlace.push(it);
        });
        const paths = [];
        if (on.includes('made') && MAP.life.length) {
            const life = MAP.life.filter(e => e.lat != null && (!Y || !e.year || e.year <= Y));
            life.forEach(e => add('made', {plid: e.place_id}, null, `${e.year || ''} ${e.tag}`.trim()));
            if (life.length > 1) paths.push({coords: life.map(e => [e.lat, e.lon]), color: '#2e7d32', dashed: true, width: 2});
        }
        return {points: [...pts.values()].map(p => ({...p, n: p.works.length || '', r: 6 + Math.min(10, p.works.length * 1.5), label: `${p.label}${p.works.length ? ` · ${plural(p.works.length, T('œuvre'))}` : ''}`})), paths, noPlace};
    };
    const drawMap = (ws, st) => {
        const host = ws.querySelector('[data-crp-mapstage]'); if (!host) return;
        const main = st.of('work'), {points, paths, noPlace} = mapPoints(st, main);
        host.innerHTML = ext.miniMap ? ext.miniMap(points, paths, {height: 460, emptyText: T('Aucune œuvre n’a encore de lieu placé sur la carte.')}) : '';
        host._crp = {st, points};
        const list = ws.querySelector('[data-crp-maplist]');
        if (list) list.innerHTML = noPlace.length ? `<p class="muted"><button type="button" class="link-button" data-crp="map-noplace">${esc(T('{n} sans lieu → les voir', {n: plural(noPlace.length, T('œuvre'))}))}</button></p>` : '';
        if (list) list._noPlace = noPlace;
    };
    const loadMap = async (ws, st) => {
        const key = `${st.pid}:${st._filter ? 'f' : ''}:${works(st).length}`;
        if (MAP.key !== key) {
            const ids = new Set(); const take = r => { const p = U()?.place?.(r); if (p?.plid) ids.add(Number(p.plid)); };
            works(st).forEach(it => { take(it.data?.location); take(it.data?.painted_at); arr(it.data?.exhibitions).forEach(r => { const ex = st.get(U()?.ref?.(r.ex)?.iid); if (ex) take(ex.data?.place); }); });
            MAP.life = [];
            if (!st._filter) { try { const a = await get('artist', {person_id: st.pid}); MAP.life = arr(a.life); MAP.life.forEach(e => ids.add(Number(e.place_id))); } catch (_) {} }
            const need = [...ids].filter(id => !MAP.places.has(id));
            for (let i = 0; i < need.length; i += 200) { try { arr((await get('places', {ids: need.slice(i, i + 200).join(',')})).places).forEach(p => MAP.places.set(p.id, p)); } catch (_) {} }
            MAP.life = MAP.life.map(e => ({...e, lat: MAP.places.get(Number(e.place_id))?.lat ?? (e.latitude != null ? Number(e.latitude) : null), lon: MAP.places.get(Number(e.place_id))?.lon ?? (e.longitude != null ? Number(e.longitude) : null)}));
            MAP.key = key;
        }
        const years = [...works(st).map(yearOf), ...MAP.life.map(e => Number(e.year) || 0)].filter(Boolean);
        const r = ws.querySelector('[data-crp-year]');
        if (r && years.length) { r.min = Math.min(...years); r.max = Math.max(...years); if (!MAP.year || MAP.year > r.max || MAP.year < r.min) MAP.year = Number(r.max); r.value = MAP.year; ws.querySelector('[data-crp-yv]').textContent = MAP.year; }
        drawMap(ws, st);
    };
    CP.cmd['map-layer'] = b => { const k = b.dataset.k; writePref(p => { const l = layersOn(); p.layers = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; }); ong()?.render?.(); };
    CP.cmd['map-play'] = b => {
        const ws = b.closest('[data-crp-map]'), r = ws?.querySelector('[data-crp-year]'); if (!r) return;
        if (MAP.playing) { clearInterval(MAP.playing); MAP.playing = 0; b.textContent = `▶ ${T('Animer')}`; return; }
        MAP.year = Number(r.min); b.textContent = `⏸ ${T('Arrêter')}`;
        MAP.playing = setInterval(() => { if (!r.isConnected || MAP.year >= Number(r.max)) { clearInterval(MAP.playing); MAP.playing = 0; if (b.isConnected) b.textContent = `▶ ${T('Animer')}`; return; }
            MAP.year = Math.min(Number(r.max), MAP.year + Math.max(1, Math.round((r.max - r.min) / 30))); r.value = MAP.year; ws.querySelector('[data-crp-yv]').textContent = MAP.year; drawMap(ws.closest('.ong-page') || ws, ong()?.store?.() && CP.filterStore?.(ong().store()) || ong()?.store?.()); }, 700);
    };
    CP.cmd['map-noplace'] = b => { const l = b.closest('[data-crp-maplist]'); const st = ong()?.store?.(); l.insertAdjacentHTML('beforeend', `<ul class="crp-nlist">${arr(l._noPlace).map(it => `<li><button type="button" class="table-link" data-ong-item="${it.id}">${esc(it.title)}</button> <small class="muted">${esc(CP.label(it))}</small></li>`).join('')}</ul>`); b.remove(); void st; };
    CP.cmd['map-export'] = b => { const pts = b.closest('[data-crp-map]')?.querySelector('[data-crp-mapstage]')?._crp?.points || [];
        download('carte-oeuvres.geojson', JSON.stringify({type: 'FeatureCollection', features: pts.map(p => ({type: 'Feature', geometry: {type: 'Point', coordinates: [p.lon, p.lat]}, properties: {name: p.label, layer: p.layer, works: p.works.length}}))}, null, 1), 'application/geo+json'); };
    CP.cmd['map-layout'] = b => { const svg = b.closest('[data-crp-map]')?.querySelector('[data-crp-mapstage] svg'); if (svg) CP.toLayout(T('La carte des œuvres'), {svg: new XMLSerializer().serializeToString(svg)}, b); };
    const bindMap = (ws, st) => {
        const r = ws.querySelector('[data-crp-year]');
        r?.addEventListener('input', () => { MAP.year = Number(r.value); ws.querySelector('[data-crp-yv]').textContent = MAP.year; drawMap(ws, st); });
        ws.querySelector('[data-crp-mapstage]')?.addEventListener('click', e => {
            const g = e.target.closest?.('[data-mm-key]'); if (!g) return; const host = ws.querySelector('[data-crp-mapstage]'), p = host._crp?.points.find(x => x.key === g.dataset.mmKey); if (!p) return;
            const list = ws.querySelector('[data-crp-maplist]');
            list.innerHTML = `<div class="card crp-sec"><h4>${esc(p.label)}</h4><ul class="crp-nlist">${p.works.map(id => st.get(id)).filter(Boolean).map(it => `<li><button type="button" class="table-link" data-ong-item="${it.id}">${esc(it.title)}</button> <small class="muted">${esc(CP.label(it))}</small></li>`).join('')}${p.extra.map(x => `<li class="muted">🧳 ${esc(x)}</li>`).join('')}</ul></div>`;
        });
    };

    /* ═════════ le mur : cartels, exposition virtuelle, à l'échelle, signatures ═════════ */
    CP.wallActions = st => !st || !works(st).length ? '' : `<span class="crp-wallact"><button type="button" class="button small secondary" data-crp="cartels">🏷 ${esc(T('Cartels'))}</button><button type="button" class="button small secondary" data-crp="cartels" data-layout="1" title="${esc(T('Améliorer dans l’atelier de mise en page'))}">📐 ${esc(T('Cartels'))}</button><button type="button" class="button small secondary" data-crp="expo">🎞 ${esc(T('Exposition virtuelle'))}</button><button type="button" class="button small secondary" data-crp="scale">📐 ${esc(T('À l’échelle'))}</button></span>`;
    CP.afterHomeB = (ws, st, v) => {
        if (v === 'map') { bindMap(ws, st); loadMap(ws, st); }
        if (v === 'stats') addStatsLayout(ws);
        bell();
    };

    /** 🖨 imprimer, ou (bouton 📐) poser la même feuille dans l'atelier de mise en page : le même contenu */
    const LY_CHOIX = {pageMm: [210, 297], fmt: 'six', lender: true, catref: true};
    const printOrLayout = async (b, o) => { if (!b?.dataset?.layout) return UI().openPrintDialog?.(o); const html = await o.html({...LY_CHOIX}); return CP.toLayout(o.title, {html}, b); };
    CP.lyBtn = (cmd, extra = '') => `<button type="button" class="button small secondary" data-crp="${cmd}" data-layout="1" ${extra}>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>`;

    /* ═════════ 5 🏷 Cartels ═════════ */
    CP.cmd.cartels = async (b, e, list) => {
        const st = CP.curStore(); if (!st) return; const l = list || picked(st); if (!l.length) return;
        const names = new Map(); for (const it of l) names.set(it.id, await artistLine(st, it));
                const card = (it, c) => { const d = it.data || {}; const lines = [d.date || (yearOf(it) || ''), d.technique || '', dimsText(it)].filter(Boolean).join(' · ');
            return `<div class="cartel"><p class="who">${esc(names.get(it.id) || '')}</p><p class="ti"><i>${esc(it.title || T('Sans titre'))}</i></p><p class="li">${esc(lines)}</p>${c.lender ? `<p class="le">${esc(lenderOf(st, it))}</p>` : ''}${c.catref && d.catref ? `<p class="no">${esc(d.catref)}</p>` : ''}</div>`; };
        printOrLayout(b, {title: T('Cartels'), key: 'crp-cartels', zone: 'Catalogue', photos: false,
            options: [{key: 'fmt', type: 'radio', label: T('Format'), value: 'six', choices: [['six', T('10 × 15 cm, 6 par feuille A4')], ['card', T('Une carte 10 × 15 cm')], ['a6', 'A6'], ['band', T('Bandeau (10 × 3 cm)')]]}, {key: 'lender', label: T('Montrer le prêteur'), checked: true}, {key: 'catref', label: T('Numéro du catalogue'), checked: true}],
            html: c => {
                const pages = [];
                if (c.fmt === 'six') for (let k = 0; k < l.length; k += 6) pages.push({pad: 6, w: 210, h: 297, html: `<div class="six">${l.slice(k, k + 6).map(it => card(it, c)).join('')}</div>`});
                else { const [w, h] = c.fmt === 'a6' ? [148, 105] : c.fmt === 'band' ? [100, 30] : [150, 100]; l.forEach(it => pages.push({pad: 0, w, h, html: card(it, c)})); }
                return UI().printSheets({title: T('Cartels'), choix: c, pages, css: 'body{font:11pt/1.35 Georgia,serif;color:#111}.six{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,1fr);gap:0;height:100%}.six .cartel{border:0.2mm dashed #999}.cartel p{margin:0}.cartel{box-sizing:border-box;height:100%;padding:8mm;display:flex;flex-direction:column;justify-content:center;gap:1.5mm}.who{font-weight:bold;letter-spacing:.02em}.ti{font-size:13pt}.li,.le,.no{font-size:9.5pt;color:#333}.no{margin-top:auto;color:#777}'});
            }});
    };

    /* ═════════ 6 📄 Prêts à une exposition ═════════ */
    const STEPS = [['prepared', '📋', 'Préparée'], ['left', '🚚', SENS('Partie', 'left')], ['away', '🖼', 'Accrochée'], ['back', '↩️', 'Revenue'], ['checked', '✅', 'Vérifiée']];
    const loansOf = it => arr(it?.data?.loans);
    const stepIdx = s => Math.max(0, STEPS.findIndex(x => x[0] === s));
    const loanHtml = (st, it, r, i) => { const k = stepIdx(r.step), ex = st.get(U()?.ref?.(r.expo)?.iid);
        return `<li class="crp-loan"><b>${esc(r.borrower || ex?.title || T('Prêt'))}</b> <small class="muted">${esc([r.from, r.to].filter(Boolean).join(' → '))}${r.value ? ` · ${esc(r.value)}` : ''}</small>
            <ol class="crp-steps">${STEPS.map(([s, ic, l], j) => `<li class="${j < k ? 'is-done' : j === k ? 'is-cur' : ''}">${ic} ${esc(T(l))}</li>`).join('')}</ol>
            ${CP.ro(st) ? '' : `<div class="ar-row">${k < STEPS.length - 1 ? `<button type="button" class="button small" data-crp="loan-next" data-id="${it.id}" data-i="${i}">${esc(T('Étape suivante : {s}', {s: T(STEPS[k + 1][2])}))} →</button>` : ''}<button type="button" class="button small secondary" data-crp="loan-print" data-id="${it.id}" data-i="${i}">🖨 ${esc(T('Fiche de prêt'))}</button>${CP.lyBtn('loan-print', `data-id="${it.id}" data-i="${i}"`)}</div>`}</li>`; };
    const loanForm = (st, r = {}) => { const exs = st.of('exhibition');
        return `<div class="h-form-grid crp-form"><label>${esc(T('Emprunteur (musée, galerie…)'))}<input name="borrower" value="${esc(r.borrower || '')}" required></label>
            <label>${esc(T('Exposition'))}<select name="expo"><option value="">—</option>${exs.map(x => `<option value="${x.id}">${esc(x.title)}</option>`).join('')}</select></label>
            <label>${esc(T('Départ'))}<input type="date" name="from" value="${esc(r.from || '')}"></label><label>${esc(T('Retour prévu'))}<input type="date" name="to" value="${esc(r.to || '')}"></label>
            <label>${esc(T('Valeur d’assurance'))}<input name="value" value="${esc(r.value || '')}"></label><label class="span-2">${esc(T('État au départ (constat)'))}<textarea name="state_out" rows="3">${esc(r.state_out || '')}</textarea></label></div>`; };
    CP.cmd['loan-new'] = b => { const {st, it} = itemOf(b); if (!it || CP.ro(st)) return;
        ext.openDialog?.({eyebrow: T('PRÊT À UNE EXPOSITION'), title: T('Nouveau prêt'), body: loanForm(st), submitLabel: T('Ajouter le prêt'), onSubmit: async f => {
            const v = k => f.querySelector(`[name="${k}"]`).value.trim(), ex = st.get(Number(v('expo')));
            const row = {borrower: v('borrower'), expo: ex ? {iid: ex.id, title: ex.title, kind: 'exhibition'} : '', from: v('from'), to: v('to'), value: v('value'), step: 'prepared', state_out: v('state_out'), state_back: ''};
            await CP.change(it, d => { d.loans = [...arr(d.loans), row]; }, T('Prêt ajouté.'));
        }});
    };
    CP.cmd['loan-next'] = async b => { const {st, it} = itemOf(b); if (!it || CP.ro(st)) return; const i = Number(b.dataset.i), r = loansOf(it)[i]; if (!r) return;
        const k = stepIdx(r.step), next = STEPS[k + 1]?.[0]; if (!next) return;
        const go = async back => CP.change(it, d => { const l = arr(d.loans).map(x => ({...x})); const x = l[i]; x.step = next; const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
            if (next === 'left') { x.prev_status = d.status || ''; d.status = 'prete'; if (x.state_out) d.states = [...arr(d.states), {date: today, state: `${T('Constat au départ')} (${x.borrower}) : ${x.state_out}`, by: '', doc: ''}]; }
            if (next === 'back') { if (x.prev_status) d.status = x.prev_status; else if (d.status === 'prete') d.status = 'famille'; x.state_back = back || ''; x.back_on = today; if (back) d.states = [...arr(d.states), {date: today, state: `${T('Constat au retour')} (${x.borrower}) : ${back}`, by: '', doc: ''}]; }
            d.loans = l; }, next === 'left' ? T('Partie : la fiche est « Prêtée ».') : next === 'back' ? T('Revenue : le statut d’avant est remis, le constat est dans « États et restaurations ».') : T('Étape notée.'));
        if (next !== 'back') return go('');
        ext.openDialog?.({eyebrow: T('RETOUR DE PRÊT'), title: T('État au retour (constat)'), body: `<label>${esc(T('Ce qu’on voit au retour (rien de neuf : laisse vide)'))}<textarea name="back" rows="4"></textarea></label>`, submitLabel: T('Noter le retour'), onSubmit: f => go(f.querySelector('[name=back]').value.trim())});
    };
    CP.cmd['loan-print'] = async b => { const {st, it} = itemOf(b); const r = loansOf(it)[Number(b.dataset.i)]; if (!r) return; const nm = await artistLine(st, it), d = it.data || {}, face = CP.facePhoto(it);
        printOrLayout(b, {title: T('Fiche de prêt'), key: 'crp-loan', zone: 'Catalogue', photos: false, html: c => UI().printSheets({title: T('Fiche de prêt'), choix: c, pages: [{pad: 15, html: `<h1>${esc(T('Fiche de prêt'))}</h1>
            <table><tr><th>${esc(T('Œuvre'))}</th><td><b>${esc(it.title)}</b><br>${esc(nm)} · ${esc([d.date, d.technique, dimsText(it)].filter(Boolean).join(' · '))}${d.catref ? `<br>${esc(d.catref)}` : ''}</td></tr>
            <tr><th>${esc(T('Emprunteur'))}</th><td>${esc(r.borrower)}</td></tr><tr><th>${esc(T('Exposition'))}</th><td>${esc(U()?.refTitle?.(r.expo) || '')}</td></tr><tr><th>${esc(T('Dates'))}</th><td>${esc([r.from, r.to].filter(Boolean).join(' → '))}</td></tr>
            <tr><th>${esc(T('Valeur d’assurance'))}</th><td>${esc(r.value || '')}</td></tr><tr><th>${esc(T('Prêteur'))}</th><td>${esc(T('Collection particulière'))}</td></tr><tr><th>${esc(T('État au départ'))}</th><td>${esc(r.state_out || '')}</td></tr><tr><th>${esc(T('État au retour'))}</th><td>${esc(r.state_back || '')}</td></tr></table>
            ${face ? `<img src="${esc(src(face))}" alt="">` : ''}<div class="sig"><div>${esc(T('Pour le prêteur'))}<br><br>……………………</div><div>${esc(T('Pour l’emprunteur'))}<br><br>……………………</div></div>`}],
            css: 'body{font:11pt/1.4 Georgia,serif;color:#111}h1{font-size:18pt;margin:0 0 6mm}table{border-collapse:collapse;width:100%}th,td{border:0.3mm solid #333;padding:2mm;text-align:left;vertical-align:top}th{width:35%;background:#eee}img{display:block;max-width:60%;max-height:70mm;margin:6mm auto}.sig{display:flex;justify-content:space-between;margin-top:10mm}'})});
    };
    /** 🔔 les retours de prêt dans les 14 jours : une cloche dans la barre du haut */
    let bellAt = 0;
    const bell = async () => {
        if (kiosk() || window.GENEALOGY_READY === false || Date.now() - bellAt < 60000) return; bellAt = Date.now();
        let due = []; try { due = arr((await get('loans_due')).loans); } catch (_) { return; }
        const bar = document.querySelector('.topbar-meta'); let btn = document.querySelector('[data-crp-bell]');
        if (!due.length) { btn?.remove(); return; }
        if (!btn && bar) { bar.insertAdjacentHTML('afterbegin', '<button type="button" class="icon-button small crp-bell" data-crp-bell data-crp="bell"></button>'); btn = bar.querySelector('[data-crp-bell]'); }
        if (!btn) return; btn._due = due; btn.innerHTML = `🔔<b>${due.length}</b>`; btn.title = T('{n} à revenir bientôt', {n: plural(due.length, T('prêt'))}); btn.setAttribute('aria-label', btn.title);
    };
    CP.cmd.bell = b => UI().menuAt?.(b, arr(b._due).map(x => ({icon: '📄', label: `${x.title} → ${x.borrower || ''} (${x.to})`, run: () => ART()?.open?.(x.artist_id, {item: x.item})})), {title: T('Retours de prêt')});
    CP.loansHtml = (st, it) => { const l = loansOf(it); if (!l.length && CP.ro(st)) return '';
        return `<details class="crp-sec" ${l.some(r => !['checked'].includes(r.step)) ? 'open' : ''}><summary>📄 ${esc(T('Prêts'))} <small class="muted">${esc(plural(l.length, T('prêt')))}</small></summary><ul class="crp-loans">${l.map((r, i) => loanHtml(st, it, r, i)).join('')}</ul>${CP.ro(st) ? '' : `<button type="button" class="button small secondary" data-crp="loan-new" data-id="${it.id}">＋ ${esc(T('Nouveau prêt'))}</button>`}</details>`; };

    /* ═════════ 7 📜 Certificat ═════════ */
    CP.cmd.certificate = async b => {
        const {st, it} = itemOf(b); if (!it) return; const d = it.data || {}, nm = await artistLine(st, it), face = CP.facePhoto(it), lab = (ART()?.ARTLISTS?.ATTRIB || []).find(x => x[0] === attrib(it))?.[1] || '';
        const prov = arr(d.provenance).map(r => [r.date, (ART()?.ARTLISTS?.STEP || []).find(x => x[0] === r.mode)?.[1] || r.mode, U()?.nameOf?.(r.owner) || '', r.how].filter(Boolean).join(', ')).filter(Boolean);
        const expos = arr(d.exhibitions).map(r => { const ex = st.get(U()?.ref?.(r.ex)?.iid); return [ex?.title || U()?.refTitle?.(r.ex), ex?.data?.dates, r.catno].filter(Boolean).join(', '); }).filter(Boolean);
        const lit = arr(d.literature).map(r => [U()?.refTitle?.(r.ref), r.page].filter(Boolean).join(', ')).filter(Boolean);
        const li = (t, l) => l.length ? `<h3>${esc(t)}</h3><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
        printOrLayout(b, {title: T('Certificat'), key: 'crp-cert', zone: 'Catalogue', photos: false, html: c => UI().printSheets({title: T('Certificat'), choix: c, pages: [{pad: 18, html: `
            ${doubtful(it) ? `<div class="warn">${esc(T('À vérifier : œuvre « {a} », pas certaine.', {a: T(lab)}))}</div>` : ''}<h1>${esc(T('Certificat'))}</h1>
            <div class="top">${face ? `<img src="${esc(src(face))}" alt="">` : ''}<div><p class="ti"><i>${esc(it.title)}</i></p><p>${esc(nm)}</p><p>${esc([d.date, d.technique, dimsText(it)].filter(Boolean).join(' · '))}</p>${d.signature ? `<p>${esc(T('Signature'))} : ${esc(d.signature)}</p>` : ''}${d.catref ? `<p>${esc(T('Catalogue raisonné'))} : ${esc(d.catref)}</p>` : ''}${lab ? `<p>${esc(T('Attribution'))} : ${esc(T(lab))}</p>` : ''}</div></div>
            ${li(T('Provenance'), prov)}${li(T('Expositions'), expos)}${li(T('Bibliographie'), lit)}
            <p class="disc">${esc(T('Ce document reprend ce qui est noté dans le catalogue de la famille. Il ne vaut pas expertise et n’engage que la personne qui le signe.'))}</p>
            <div class="sig">${esc(T('Fait à'))} ………………… ${esc(T('le'))} …………………<br><br>${esc(T('Nom et qualité du signataire'))} : ……………………………………<br><br>${esc(T('Signature'))} :</div>`}],
            css: 'body{font:11pt/1.45 Georgia,serif;color:#111}h1{text-align:center;font-size:22pt;letter-spacing:.1em;margin:0 0 8mm}h3{font-size:12pt;margin:5mm 0 1mm}ul{margin:0;padding-left:5mm}.top{display:flex;gap:8mm;align-items:flex-start}.top img{max-width:80mm;max-height:90mm;border:0.3mm solid #333}.ti{font-size:15pt;margin:0 0 2mm}.top p{margin:0 0 1.5mm}.warn{border:0.8mm solid #b00;color:#b00;font-weight:bold;padding:3mm;margin-bottom:5mm;text-align:center}.disc{margin-top:8mm;font-size:9.5pt;color:#444;border-top:0.3mm solid #999;padding-top:2mm}.sig{margin-top:8mm}'})});
    };

    /* ═════════ 10c 📚 Bibliographie ═════════ */
    const BSTYLES = [['fr', 'Classique'], ['chicago', 'Chicago'], ['ris', 'RIS'], ['bibtex', 'BibTeX']];
    CP.cmd.biblio = async b => {
        const st = CP.curStore(); if (!st) return; const only = Number(b.dataset.id || 0);
        let r; try { r = await get('biblio', {person_id: st.pid}); } catch (e) { return toast(e.message, 'error'); }
        const text = sty => { if (sty === 'ris') return r.ris || ''; if (sty === 'bibtex') return r.bibtex || '';
            if (only) return arr(r.refs).filter(x => Number(x.work) === only).map(x => `${x[sty] || x.fr}${x.page ? '' : ''}`).join('\n');
            return arr(r.books).map(x => x[sty] || x.fr).join('\n'); };
        const body = sty => { const t = text(sty); return t ? `<pre class="crp-bib" data-crp-bibtext>${esc(t)}</pre>` : `${window.LCNDA_APP.empty(T('Aucun livre ni article noté dans « Bibliographie ».'))}`; };
        CP.dialog({eyebrow: T('BIBLIOGRAPHIE'), title: only ? T('Où cette œuvre est citée') : T('La bibliographie de {nm}', {nm: st.name}), body: `<div class="segmented crp-seg" role="group">${BSTYLES.filter(s => !only || !['ris', 'bibtex'].includes(s[0])).map(([k, l], i) => `<button type="button" class="${i ? '' : 'is-active'}" data-bibsty="${k}">${esc(T(l))}</button>`).join('')}</div><div data-crp-bib>${body('fr')}</div>
            <div class="ar-row crp-tools"><button type="button" class="button small" data-bibcopy>📋 ${esc(T('Copier tout'))}</button><button type="button" class="button small secondary" data-bibfile>⤓ ${esc(T('Fichier'))}</button>${CP.layoutBtn('data-biblayout')}</div><p class="muted crp-small">${esc(T('Mêmes styles que les sources de la généalogie.'))}</p>`,
            onOpen: dlg => { let sty = 'fr';
                dlg.addEventListener('click', e => { const s = e.target.closest('[data-bibsty]'); if (s) { sty = s.dataset.bibsty; dlg.querySelectorAll('[data-bibsty]').forEach(x => x.classList.toggle('is-active', x === s)); dlg.querySelector('[data-crp-bib]').innerHTML = body(sty); }
                    if (e.target.closest('[data-biblayout]')) CP.toLayout(T('La bibliographie de {nm}', {nm: st.name}), {html: `<h1>${esc(T('Bibliographie'))}</h1>${text(sty).split('\n').filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('')}`}, e.target);
                    if (e.target.closest('[data-bibcopy]')) navigator.clipboard?.writeText(text(sty)).then(() => toast(T('Copié.')), () => toast(T('Copie impossible ici.'), 'error'));
                    if (e.target.closest('[data-bibfile]')) download(`bibliographie-${safeName(st.name)}.${sty === 'ris' ? 'ris' : sty === 'bibtex' ? 'bib' : 'txt'}`, text(sty), sty === 'ris' ? 'application/x-research-info-systems' : 'text/plain'); }); }});
    };

    /* ═════════ 3 🪞 Sosies (doublons possibles) ═════════ */
    const bigrams = s => { const t = fold(s), m = new Map(); for (let i = 0; i < t.length - 1; i++) { const g = t.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; };
    const dice = (a, b) => { const A1 = bigrams(a), B1 = bigrams(b); let n = 0, ta = 0, tb = 0; A1.forEach((v, k) => { ta += v; n += Math.min(v, B1.get(k) || 0); }); B1.forEach(v => { tb += v; }); return ta + tb ? 2 * n / (ta + tb) : 0; };
    const HASH = new Map();
    const dHash = it => new Promise(res => { const p = CP.facePhoto(it) || photos(it)[0]; if (!p) return res(null); const k = `${it.id}:${p.f || p.u}`; if (HASH.has(k)) return res(HASH.get(k));
        const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = 9; c.height = 8; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(im, 0, 0, 9, 8); const d = g.getImageData(0, 0, 9, 8).data; let h = '';
            for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const i = (y * 9 + x) * 4, j = i + 4; h += (d[i] + d[i + 1] + d[i + 2]) > (d[j] + d[j + 1] + d[j + 2]) ? '1' : '0'; } HASH.set(k, h); res(h); } catch (_) { res(null); } };
        im.onerror = () => res(null); im.src = src(p); });
    const ham = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
    const linked = (st, a, b) => arr(st.links).some(l => l.to_type === 'item' && ((Number(l.from_id ?? l.item_id) === a && Number(l.to_id) === b) || (Number(l.from_id ?? l.item_id) === b && Number(l.to_id) === a)))
        || arr(st.get(a)?.data?.related).some(r => U()?.ref?.(r.w)?.iid === b) || arr(st.get(b)?.data?.related).some(r => U()?.ref?.(r.w)?.iid === a);
    CP.twins = async (st, {images = true} = {}) => {
        const l = works(st), notes = await CP.notes(st.pid), diff = new Set(arr(notes.different)), out = [];
        const hs = images ? await Promise.all(l.map(dHash)) : l.map(() => null);
        for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
            const a = l[i], b = l[j], key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`; if (diff.has(key) || linked(st, a.id, b.id)) continue;
            const why = [], s = dice(a.title, b.title), da = dimsOf(a), db = dimsOf(b), ya = yearOf(a), yb = yearOf(b);
            if (s >= 0.8) why.push(T('titres proches')); if (da && db && Math.abs(da.h - db.h) <= 2 && Math.abs(da.w - db.w) <= 2) why.push(T('mêmes mesures'));
            if (ya && yb && Math.abs(ya - yb) <= 1) why.push(T('même année')); if (hs[i] && hs[j] && ham(hs[i], hs[j]) <= 8) why.push(T('images qui se ressemblent'));
            const score = why.length + (s >= 0.95 ? 1 : 0); if (score >= 2) out.push({a, b, key, why, score});
        }
        return out.sort((x, y) => y.score - x.score);
    };
    CP.cmd.twins = async b => {
        const st = CP.curStore(); if (!st) return; const ro = CP.ro(st), pairs = await CP.twins(st);
        const row = p => `<li class="crp-twin" data-key="${p.key}"><div class="crp-twinimgs">${[p.a, p.b].map(it => `<button type="button" class="ong-tile-img" data-ong-item="${it.id}">${U().cover(it, 'crp-tcov')}<span>${esc(it.title)}</span><small class="muted">${esc(CP.label(it))}</small></button>`).join('')}</div>
            <p class="muted">${esc(p.why.join(' · '))}</p>${ro ? '' : `<div class="ar-row"><button type="button" class="button small" data-crp="twin-merge" data-a="${p.a.id}" data-b="${p.b.id}">⇲ ${esc(T('Réunir'))}</button><button type="button" class="button small secondary" data-crp="twin-replica" data-a="${p.a.id}" data-b="${p.b.id}">🔗 ${esc(T('Lier comme réplique'))}</button><button type="button" class="button small secondary" data-crp="twin-diff" data-key="${p.key}">≠ ${esc(T('Deux œuvres différentes'))}</button><button type="button" class="button small secondary" data-crp="compare-works" data-id="${p.a.id}" data-b="${p.b.id}">◧ ${esc(T('Comparer'))}</button></div>`}</li>`;
        CP.dialog({eyebrow: T('SOSIES'), title: T('Des fiches en double ?'), body: pairs.length ? `<p class="muted">${esc(T('« Réunir » recopie ce qui manque dans la première fiche ; la seconde reste, rien ne s’efface.'))}</p><ul class="crp-twins">${pairs.map(row).join('')}</ul>` : A().emptyState?.({icon: '🪞', text: T('Aucun sosie : pas de fiches en double en vue.')}) || '', onOpen: dlg => { dlg._crpStore = st; }});
    };
    const closeRow = b => b.closest('.crp-twin')?.remove();
    CP.cmd['twin-diff'] = async b => { const st = dlgStore(b); const n = JSON.parse(JSON.stringify(await CP.notes(st.pid))); const before = JSON.parse(JSON.stringify(n)); n.different = [...arr(n.different), b.dataset.key]; await CP.saveNotes(st.pid, n); closeRow(b);
        A().undoToast(T('Noté : deux œuvres différentes.'), {undo: () => CP.saveNotes(st.pid, before)}); };
    CP.cmd['twin-replica'] = async b => { const st = dlgStore(b), a = st.get(Number(b.dataset.a)), o = st.get(Number(b.dataset.b)); if (!a || !o) return; closeRow(b);
        await CP.change(a, d => { d.related = [...arr(d.related), {w: {iid: o.id, title: o.title, kind: 'work'}, rel: 'replique'}]; }, T('« {b} » est liée comme réplique.', {b: o.title})); };
    CP.cmd['twin-merge'] = async b => { const st = dlgStore(b), a = st.get(Number(b.dataset.a)), o = st.get(Number(b.dataset.b)); if (!a || !o) return; closeRow(b);
        const key = `${Math.min(a.id, o.id)}-${Math.max(a.id, o.id)}`, n0 = JSON.parse(JSON.stringify(await CP.notes(st.pid)));
        await CP.change(a, d => { const od = o.data || {};
            Object.keys(od).forEach(k => { const v = od[k], cur = d[k]; if (Array.isArray(v)) { if (k === 'photos') { const have = new Set(arr(cur).map(p => p.f || p.u)); d.photos = [...arr(cur), ...v.filter(p => !have.has(p.f || p.u))]; } else if (!arr(cur).length && v.length) d[k] = v; }
                else if ((cur == null || cur === '' || (typeof cur === 'object' && !Object.keys(cur).length)) && v !== '' && v != null) d[k] = v; });
            d.notes = [d.notes, T('Réunie avec la fiche « {b} » (qui reste).', {b: o.title})].filter(Boolean).join('\n'); }, T('Réunies dans « {a} » ; « {b} » reste.', {a: a.title, b: o.title}));
        const n = JSON.parse(JSON.stringify(n0)); n.different = [...arr(n.different), key]; await CP.saveNotes(st.pid, n);
    };

    /* ═════════ 4 ✍️ Signatures ═════════ */
    const sigPhotos = it => photos(it).filter(p => p.k === 'signature');
    const groupsOfYears = (st, list) => { const per = ong()?.periods?.(st.pid) || [], g = new Map();
        list.forEach(it => { const y = yearOf(it), p = per.find(x => y && (!x.from || y >= x.from) && (!x.to || y <= x.to)); const k = p ? p.name : y ? `${Math.floor(y / 10) * 10}` : T('Sans date'); if (!g.has(k)) g.set(k, []); g.get(k).push(it); });
        return [...g.entries()]; };
    CP.cmd.signatures = b => {
        const st = CP.curStore(); if (!st) return; const l = works(st), withSig = l.filter(it => sigPhotos(it).length), crop = l.filter(it => !sigPhotos(it).length && CP.facePhoto(it));
        const tile = it => sigPhotos(it).map(p => `<label class="crp-sig${doubtful(it) ? ' is-check' : ''}" title="${esc(it.title)}"><input type="checkbox" data-sig-mid="${p.mid}" data-sig-f="${esc(p.f)}" data-sig-t="${esc(it.title)}"><img src="${esc(src(p))}" alt=""><small>${esc(it.title)}${doubtful(it) ? ` · ${esc(T('à comparer'))}` : ''}</small></label>`).join('');
        CP.dialog({eyebrow: T('SIGNATURES'), title: T('Les signatures de {nm}', {nm: st.name}), body: `${withSig.length ? groupsOfYears(st, withSig).map(([k, its]) => `<h4>${esc(k)}</h4><div class="crp-sigs">${its.map(tile).join('')}</div>`).join('') : `${window.LCNDA_APP.empty(T('Aucune photo « Signature » pour l’instant.'))}`}
            <div class="ar-row crp-tools"><button type="button" class="button small" data-crp="sig-compare">🔍 ${esc(T('Comparer les deux cochées'))}</button></div><p class="muted crp-small">${esc(T('Cadre rouge : attribution pas certaine, à comparer. Ce n’est jamais un jugement.'))}</p>
            ${crop.length && !CP.ro(st) ? `<h4>✂ ${esc(T('Découper une signature'))}</h4><ul class="crp-nlist">${crop.map(it => `<li><button type="button" class="table-link" data-crp="sig-crop" data-id="${it.id}">${esc(it.title)}</button></li>`).join('')}</ul>` : ''}`, onOpen: dlg => { dlg._crpStore = st; }});
    };
    CP.cmd['sig-compare'] = b => { const on = [...b.closest('dialog').querySelectorAll('[data-sig-mid]:checked')]; if (on.length !== 2) return toast(T('Coche deux signatures.'), 'error');
        const m = x => ({id: Number(x.dataset.sigMid), filename: x.dataset.sigF, title: x.dataset.sigT, people_ids: []}); if (!m(on[0]).id || !m(on[1]).id) return toast(T('Cette image n’est pas dans les médias : comparaison impossible.'), 'error');
        ext.openPhotoCompare?.({a: m(on[0]), b: m(on[1]), purpose: 'place'}); };
    /** ✂ découper : un cadre tiré sur la photo « Face », copié en nouvelle image (l'original ne change pas) */
    const cropDialog = (it, p, {title, kind, onDone}) => CP.dialog({eyebrow: T('DÉCOUPER'), title, body: `<div class="crp-crop" data-crp-crop><img src="${esc(src(p))}" alt="" draggable="false"><span class="crp-cropbox" hidden></span></div><p class="muted crp-small">${esc(T('Tire un cadre sur l’image. La photo d’origine ne change pas : c’est une copie.'))}</p><div class="ar-row"><button type="button" class="button small" data-crop-go disabled>✂ ${esc(T('Copier ce morceau'))}</button></div>`,
        onOpen: dlg => { const box = dlg.querySelector('[data-crp-crop]'), im = box.querySelector('img'), r = box.querySelector('.crp-cropbox'), go = dlg.querySelector('[data-crop-go]'); let s = null, sel = null;
            const pt = e => { const b = im.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; };
            box.addEventListener('pointerdown', e => { s = pt(e); box.setPointerCapture(e.pointerId); });
            box.addEventListener('pointermove', e => { if (!s) return; const q = pt(e); sel = {x: Math.min(s[0], q[0]), y: Math.min(s[1], q[1]), w: Math.abs(q[0] - s[0]), h: Math.abs(q[1] - s[1])}; Object.assign(r.style, {left: `${sel.x * 100}%`, top: `${sel.y * 100}%`, width: `${sel.w * 100}%`, height: `${sel.h * 100}%`}); r.hidden = false; go.disabled = sel.w < 0.01 || sel.h < 0.01; });
            box.addEventListener('pointerup', () => { s = null; });
            go.addEventListener('click', async () => { if (!sel) return; go.disabled = true;
                try { const c = document.createElement('canvas'), W = im.naturalWidth, H = im.naturalHeight; c.width = Math.max(1, Math.round(sel.w * W)); c.height = Math.max(1, Math.round(sel.h * H)); c.getContext('2d').drawImage(im, sel.x * W, sel.y * H, c.width, c.height, 0, 0, c.width, c.height);
                    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.92)); const up = await ext.rtUploadCopy(blob, {title: `${it.title} — ${T(kind === 'signature' ? 'signature' : 'détail')}`});
                    dlg.close(); await onDone({mid: Number(up.media_id || up.id) || 0, f: up.filename || '', u: '', k: kind, c: ''}); } catch (er) { toast(er.message, 'error'); go.disabled = false; } }); }});
    CP.cmd['sig-crop'] = b => { const st = dlgStore(b), it = st?.get(Number(b.dataset.id)), p = CP.facePhoto(it); if (!p || !ext.rtUploadCopy) return; b.closest('dialog')?.close();
        cropDialog(it, p, {title: T('La signature de « {t} »', {t: it.title}), kind: 'signature', onDone: ph => CP.change(it, d => { d.photos = [...arr(d.photos), ph]; }, T('Signature ajoutée aux photos (une copie).'))}); };

    /* ═════════ 17 🔖 Le dos : étiquettes, cachets, inscriptions ═════════ */
    const MARKS = [['marchand', SENS('Marchand', 'dealer')], ['collection', 'Collection'], ['exposition', 'Exposition'], ['douane', 'Douane'], ['encadreur', 'Encadreur'], ['fournisseur', 'Fournisseur de toiles'], ['inscription', 'Inscription']];
    const dosPhoto = it => photos(it).find(p => p.k === 'dos');
    const marksOf = it => arr(it?.data?.back_marks);
    CP.cmd.back = b => {
        const {st, it} = itemOf(b); const p = dosPhoto(it); if (!p) return toast(T('Ajoute d’abord une photo « Dos ».'), 'error'); const ro = CP.ro(st);
        const list = () => marksOf(it).map((m, i) => { const same = works(st).filter(o => o.id !== it.id && marksOf(o).some(x => m.text && fold(x.text) === fold(m.text)));
            return `<li><b>${i + 1}</b> ${esc(T((MARKS.find(x => x[0] === m.kind) || MARKS[6])[1]))} : ${esc(m.text || '')}${same.length ? ` <small class="muted">· ${esc(T('Le même ailleurs'))} : ${same.map(o => `<button type="button" class="table-link" data-ong-item="${o.id}">${esc(o.title)}</button>`).join(', ')}</small>` : ''}
                ${ro ? '' : `<button type="button" class="button small secondary" data-crp="back-prov" data-id="${it.id}" data-i="${i}">→ ${esc(T('Provenance'))}</button>`}</li>`; }).join('');
        const boxes = () => marksOf(it).map((m, i) => `<span class="crp-mark" style="left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%"><b>${i + 1}</b></span>`).join('');
        CP.dialog({eyebrow: T('LE DOS'), title: T('Le dos de « {t} »', {t: it.title}), body: `<div class="crp-crop" data-crp-crop><img src="${esc(src(p))}" alt="" draggable="false">${boxes()}<span class="crp-cropbox" hidden></span></div>
            ${ro ? '' : `<div class="ar-row crp-markform" data-markform hidden><select data-mk>${MARKS.map(([k, l]) => `<option value="${k}">${esc(T(l))}</option>`).join('')}</select><input data-mt placeholder="${esc(T('Ce qui est écrit'))}"><button type="button" class="button small" data-mark-add>＋ ${esc(T('Noter'))}</button></div><p class="muted crp-small">${esc(T('Tire un cadre autour d’une étiquette ou d’un cachet, puis dis ce que c’est.'))}</p>`}
            <ol class="crp-marks" data-marks>${list()}</ol>`,
            onOpen: dlg => { dlg._crpStore = st; if (ro) return; const box = dlg.querySelector('[data-crp-crop]'), im = box.querySelector('img'), r = box.querySelector('.crp-cropbox'), form = dlg.querySelector('[data-markform]'); let s = null, sel = null;
                const pt = e => { const bb = im.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - bb.left) / bb.width)), Math.max(0, Math.min(1, (e.clientY - bb.top) / bb.height))]; };
                box.addEventListener('pointerdown', e => { s = pt(e); box.setPointerCapture(e.pointerId); });
                box.addEventListener('pointermove', e => { if (!s) return; const q = pt(e); sel = {x: Math.min(s[0], q[0]), y: Math.min(s[1], q[1]), w: Math.abs(q[0] - s[0]), h: Math.abs(q[1] - s[1])}; Object.assign(r.style, {left: `${sel.x * 100}%`, top: `${sel.y * 100}%`, width: `${sel.w * 100}%`, height: `${sel.h * 100}%`}); r.hidden = false; form.hidden = !(sel.w > 0.01 && sel.h > 0.01); });
                box.addEventListener('pointerup', () => { s = null; form.querySelector('[data-mt]')?.focus(); });
                dlg.querySelector('[data-mark-add]').addEventListener('click', async () => { if (!sel) return; const m = {...Object.fromEntries(Object.entries(sel).map(([k, v]) => [k, Math.round(v * 1000) / 1000])), kind: form.querySelector('[data-mk]').value, text: form.querySelector('[data-mt]').value.trim()};
                    await CP.change(it, d => { d.back_marks = [...arr(d.back_marks), m]; }, T('Noté sur le dos.')); dlg.close(); CP.cmd.back(b); }); }});
    };
    CP.cmd['back-prov'] = async b => { const st = dlgStore(b), it = st?.get(Number(b.dataset.id)), m = marksOf(it)[Number(b.dataset.i)]; if (!m) return; b.closest('dialog')?.close();
        await CP.change(it, d => { d.provenance = [...arr(d.provenance), {date: '', mode: m.kind === 'marchand' ? 'vente' : 'autre', owner: '', how: `${m.text} (${T('d’après le dos')})`, price: '', doc: T('Photo « Dos »')}]; }, T('Étape ajoutée à la provenance, marquée « d’après le dos ».')); };
    CP.cmd.backs = b => { const st = CP.curStore(); const l = works(st).filter(dosPhoto); if (!l.length) return toast(T('Aucune photo « Dos » pour l’instant.'));
        CP.dialog({eyebrow: T('LES DOS'), title: T('Tous les dos'), body: `<div class="crp-sigs">${l.map(it => `<button type="button" class="crp-sig" data-crp="back" data-id="${it.id}"><img src="${esc(src(dosPhoto(it)))}" alt=""><small>${esc(it.title)} · ${esc(plural(marksOf(it).length, 'marque'))}</small></button>`).join('')}</div>`, onOpen: dlg => { dlg._crpStore = st; }}); };

    /* ═════════ 18 🔬 Examens (rayons X, infrarouge, UV) ═════════ */
    const EXAMS = [['rx', 'Rayons X'], ['ir', 'Infrarouge'], ['uv', 'UV']];
    CP.examsHtml = (st, it) => { const l = photos(it).filter(p => EXAMS.some(x => x[0] === p.k)); if (!l.length) return '';
        return `<details class="crp-sec"><summary>🔬 ${esc(T('Examens'))} <small class="muted">${esc(plural(l.length, T('image')))}</small></summary><div class="crp-sigs">${l.map(p => `<figure class="crp-sig"><img src="${esc(src(p))}" alt=""><small>${esc(T(EXAMS.find(x => x[0] === p.k)[1]))}</small>${CP.facePhoto(it)?.mid && p.mid ? `<button type="button" class="button small secondary" data-crp="exam-over" data-id="${it.id}" data-mid="${p.mid}" data-f="${esc(p.f)}">⇹ ${esc(T('Superposer à la face'))}</button>` : ''}</figure>`).join('')}</div>
            <label class="crp-small">📍 ${esc(T('Ce qu’on y voit'))}<textarea rows="2" data-crp-examnote="${it.id}" ${CP.ro(st) ? 'readonly' : ''}>${esc(it.data?.exam_notes || '')}</textarea></label></details>`; };
    CP.cmd['exam-over'] = b => { const {it} = itemOf(b), f = CP.facePhoto(it); ext.openPhotoCompare?.({a: {id: f.mid, filename: f.f, title: it.title, people_ids: []}, b: {id: Number(b.dataset.mid), filename: b.dataset.f, title: T('Examen'), people_ids: []}, purpose: 'place'}); };
    document.addEventListener('change', e => { const t = e.target.closest?.('[data-crp-examnote]'); if (!t) return; const st = CP.curStore(), it = st?.get(Number(t.dataset.crpExamnote)); if (it && !CP.ro(st)) CP.change(it, d => { d.exam_notes = t.value.trim(); }, T('Note d’examen enregistrée.')); });

    /* ═════════ 19 📐 À l'échelle ═════════ */
    CP.scaleSvg = list => { const ok = list.filter(dimsOf); if (!ok.length) return '';
        const H = 260, k = H / 230, base = H + 20, ref = [{w: 45, h: 170, label: T('une personne 1,70 m'), kind: 'man'}, {w: 83, h: 204, label: T('une porte 2,04 m'), kind: 'door'}, {w: 200, h: 85, label: T('un canapé'), kind: 'sofa'}];
        let x = 20; const parts = [];
        ref.forEach(r => { const w = r.w * k, h = r.h * k; parts.push(r.kind === 'man' ? `<g><circle cx="${x + w / 2}" cy="${base - h + 10 * k}" r="${10 * k}" fill="#bbb"/><rect x="${x + w * 0.2}" y="${base - h + 20 * k}" width="${w * 0.6}" height="${h - 20 * k}" fill="#bbb"/></g>` : `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="none" stroke="#999" stroke-dasharray="4 3"/>`, `<text x="${x + w / 2}" y="${base + 14}" font-size="10" text-anchor="middle" fill="#666">${esc(r.label)}</text>`); x += w + 18; });
        ok.forEach(it => { const d = dimsOf(it), w = d.w * k, h = d.h * k; parts.push(`<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="#e9e3d3" stroke="#111" stroke-width="1.5"/><text x="${x + w / 2}" y="${base + 14}" font-size="10" text-anchor="middle">${esc(String(it.title).slice(0, 24))}</text><text x="${x + w / 2}" y="${base + 26}" font-size="9" text-anchor="middle" fill="#666">${esc(dimsText(it))}</text>`); x += Math.max(w, 60) + 18; });
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${base + 34}" width="${x}" height="${base + 34}" role="img" aria-label="${esc(T('Les œuvres à l’échelle'))}"><line x1="0" y1="${base}" x2="${x}" y2="${base}" stroke="#111"/>${parts.join('')}</svg>`; };
    CP.cmd.scale = b => { const st = CP.curStore(); if (!st) return; const l = b.dataset.id ? [st.get(Number(b.dataset.id))].filter(Boolean) : picked(st), no = l.filter(it => !dimsOf(it)), svg = CP.scaleSvg(l);
        CP.dialog({eyebrow: T('À L’ÉCHELLE'), title: T('Les œuvres à l’échelle'), body: `${svg ? `<div class="crp-scroll">${svg}</div>${CP.layoutBtn('data-crp="scale-layout"')}` : ''}${no.length ? `<h4>${esc(T('Sans dimensions ({n})', {n: no.length}))}</h4><ul class="crp-nlist">${no.map(it => `<li><button type="button" class="table-link" data-ong-item="${it.id}">${esc(it.title)}</button></li>`).join('')}</ul>` : ''}`, onOpen: dlg => { dlg._crpSvg = svg; }}); };
    CP.cmd['scale-layout'] = b => CP.toLayout(T('Les œuvres à l’échelle'), {svg: b.closest('dialog')._crpSvg}, b);

    /* ═════════ 10b ◧ Comparer deux œuvres ═════════ */
    const mediaOf = it => { const p = CP.facePhoto(it) || photos(it)[0]; return p?.mid ? {id: p.mid, filename: p.f, title: it.title, people_ids: []} : null; };
    CP.cmd['compare-works'] = async b => {
        const st = dlgStore(b), a = st?.get(Number(b.dataset.id)); if (!a) return;
        const go = async o => { const ma = mediaOf(a), mb = mediaOf(o); if (!ma || !mb) return toast(T('Il faut une photo (dans les médias) sur les deux fiches.'), 'error');
            ext.openPhotoCompare?.({a: ma, b: mb});
            if (CP.ro(st)) return; const at = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
            for (const [x, y] of [[a, o], [o, a]]) { const d = JSON.parse(JSON.stringify(x.data || {})); if (arr(d.compared).some(c => U()?.ref?.(c.w)?.iid === y.id)) continue; d.compared = [...arr(d.compared), {w: {iid: y.id, title: y.title, kind: 'work'}, at}]; try { await CP.saveData(x, d); } catch (_) {} } };
        if (b.dataset.b) return go(st.get(Number(b.dataset.b)));
        const others = works(st).filter(o => o.id !== a.id && mediaOf(o)); if (!others.length) return toast(T('Aucune autre œuvre avec une photo.'), 'error');
        CP.dialog({eyebrow: T('COMPARER'), title: T('Comparer « {t} » avec…', {t: a.title}), body: `<div class="crp-sigs">${others.map(o => `<button type="button" class="crp-sig" data-cmpw="${o.id}"><img src="${esc(src(CP.facePhoto(o) || photos(o)[0]))}" alt=""><small>${esc(o.title)}</small></button>`).join('')}</div>`,
            onOpen: dlg => dlg.addEventListener('click', e => { const t = e.target.closest('[data-cmpw]'); if (!t) return; dlg.close(); go(st.get(Number(t.dataset.cmpw))); })});
    };

    /* ═════════ 10d 🎞 Exposition virtuelle ═════════ */
    CP.cmd.expo = async b => {
        const st = CP.curStore(); if (!st || !ext.openSlideshow) return; const l = picked(st).filter(it => (CP.facePhoto(it) || photos(it)[0])?.f).sort((x, y) => (yearOf(x) || 9999) - (yearOf(y) || 9999));
        if (!l.length) return toast(T('Aucune œuvre avec une photo.'), 'error');
        const slides = [{type: 'title', title: st.name, sub: T('Exposition virtuelle')}];
        for (const [k, its] of groupsOfYears(st, l)) { slides.push({type: 'title', title: k, sub: plural(its.length, T('œuvre'))});
            its.forEach(it => { const p = CP.facePhoto(it) || photos(it)[0]; slides.push({media_id: p.mid, filename: p.f, title: [it.title, it.data?.date || yearOf(it) || '', it.data?.technique, dimsText(it)].filter(Boolean).join(' · ')}); }); }
        ext.openSlideshow({preset: {name: T('Exposition virtuelle — {nm}', {nm: st.name}), show: {slides}}});
    };

    /* ═════════ 16 🔨 Ventes aux enchères ═════════ */
    const defineAuction = () => {
        const R = ART(); if (!R?.define || R.defs?.auction) return;
        R.define({key: 'auction', icon: '🔨', label: 'Vente aux enchères', many: 'Ventes aux enchères', tab: 'Ventes', fem: true, domain: 'art',
            groups: [{key: 'main', label: 'Vente', zone: 'main', fields: [{key: 'title', label: 'Titre', type: 'text', star: true, head: true, ph: 'Tableaux modernes'}, {key: 'house', label: 'Maison de vente', type: 'text', star: true}, {key: 'date', label: 'Date', type: 'text', star: true, ph: '12 juin 1987'}, {key: 'place', label: 'Lieu', type: 'place', star: true}]},
                {key: 'lots', label: 'Lots', zone: 'main', fields: [{key: 'lots', label: 'Lots', type: 'rows', star: true, addLabel: 'Un lot', cols: [{key: 'lot', label: 'Lot', w: 's'}, {key: 'w', label: 'Œuvre', type: 'item', kinds: ['work'], w: 'l'}, {key: 'estimate', label: 'Estimation', w: 's'}, {key: 'price', label: 'Adjugé', type: 'money', w: 's'}, {key: 'sold', label: 'Vendu', type: 'select', choices: [['oui', 'Vendu'], ['non', 'Invendu'], ['retire', 'Retiré']], w: 's'}]}]},
                {key: 'photos', label: 'Catalogue de la vente', zone: 'left', fields: [{key: 'photos', label: 'Pages du catalogue', type: 'photos', star: true, labels: [['couverture', 'Couverture'], ['page', 'Page'], ['autre', 'Autre']]}]},
                {key: 'notes', label: 'Notes', icon: '📝', zone: 'right', fields: [{key: 'notes', label: 'Notes', type: 'longtext', star: true, bare: true}]}],
            list: ['date', 'title', 'house', 'place'], card: ['date', 'house'], export: ['date', 'title', 'house', 'place'],
            cardLine: it => [it.data?.date || it.year, it.data?.house].filter(Boolean).join(' · ')});
        // chaque lot vendu → une étape de provenance sur l'œuvre (avec « ↶ Annuler »)
        const save0 = R.saveItem; if (!save0 || save0._crp) return;
        R.saveItem = async function (store, kind, id, data, ...rest) {
            const before = kind === 'auction' && id ? JSON.parse(JSON.stringify(store?.get?.(id)?.data?.lots || [])) : [];
            const res = await save0.call(this, store, kind, id, data, ...rest);
            if (kind === 'auction' && store && !CP.ro(store)) {
                const had = new Set(before.map(r => `${U()?.ref?.(r.w)?.iid}:${r.lot}`)), sale = data || {}, done = [];
                for (const r of arr(sale.lots)) { const wid = U()?.ref?.(r.w)?.iid, w = wid && store.get(wid); if (!w || had.has(`${wid}:${r.lot}`) || r.sold === 'non' || r.sold === 'retire') continue;
                    const how = [sale.house, sale.title, r.lot ? T('lot {n}', {n: r.lot}) : ''].filter(Boolean).join(', ');
                    if (arr(w.data?.provenance).some(p => p.how === how)) continue;
                    const d = JSON.parse(JSON.stringify(w.data || {})); const prev = JSON.parse(JSON.stringify(d)); d.provenance = [...arr(d.provenance), {date: sale.date || '', mode: 'vente', owner: '', how, price: r.price || '', doc: T('Catalogue de la vente')}];
                    try { await CP.saveData(w, d); done.push([w, prev, d]); } catch (_) {} }
                if (done.length) A().undoToast(T('{n} : étape « vendue » ajoutée à la provenance.', {n: plural(done.length, T('œuvre'))}), {undo: async () => { for (const [w, prev] of done) await CP.saveData(w, prev); await CP.refresh(); }, redo: async () => { for (const [w, , d] of done) await CP.saveData(w, d); await CP.refresh(); }});
            }
            return res;
        };
        R.saveItem._crp = true;
    };
    /** les vieux textes « Vente : … » du champ « Vente » : un par un, vers une vraie fiche de vente */
    CP.cmd['old-sales'] = b => { const st = CP.curStore(); const l = works(st).filter(it => String(it.data?.sale || '').trim()); if (!l.length) return toast(T('Aucun ancien texte « Vente » à reprendre.'));
        CP.dialog({eyebrow: T('VENTES AUX ENCHÈRES'), title: T('Les anciens textes « Vente »'), body: `<ul class="crp-nlist">${l.map(it => `<li><b>${esc(it.title)}</b> : ${esc(it.data.sale)} ${CP.ro(st) ? '' : `<button type="button" class="button small secondary" data-crp="sale-convert" data-id="${it.id}">🔨 ${esc(T('En faire une fiche de vente'))}</button>`}</li>`).join('')}</ul>`, onOpen: dlg => { dlg._crpStore = st; }}); };
    CP.cmd['sale-convert'] = async b => { const st = dlgStore(b), it = st.get(Number(b.dataset.id)); if (!it) return; b.closest('dialog')?.close();
        const txt = String(it.data.sale), lot = (txt.match(/lot\s*(\w+)/i) || [])[1] || '', y = (txt.match(/\b(1[6-9]\d\d|20\d\d)\b/) || [])[1] || '';
        try { const r = await ART().write('save_item', {person_id: it.person_id || st.pid, kind: 'auction', id: 0, data: {title: txt.slice(0, 120), date: y, house: '', lots: [{lot, w: {iid: it.id, title: it.title, kind: 'work'}, estimate: '', price: '', sold: 'oui'}], notes: T('Repris du texte « Vente » de « {t} » : {s}', {t: it.title, s: txt})}, parent_id: 0});
            const nid = Number(r?.id || r?.item?.id || 0); await CP.refresh();
            A().undoToast(T('Fiche de vente créée ; le texte d’origine reste.'), {undo: nid ? async () => { await ART().write('delete_item', {person_id: it.person_id || st.pid, id: nid}); await CP.refresh(); } : undefined});
        } catch (e) { toast(e.message, 'error'); } };

    /* ═════════ 📐 les statistiques en plus : le graphique « Sujets par décennie », les prix d'hier ═════════ */
    CP.cmd['subj-layout'] = b => { const sec = b.closest('section'), cols = [...(sec?.querySelectorAll('.crp-scol') || [])]; if (!cols.length) return;
        const H = 220, W = 40, parts = [];
        cols.forEach((c, k) => { let y = H; [...c.querySelectorAll('.crp-sbar i')].forEach(i => { const h = parseFloat(i.style.height) / 100 * (H - 20); y -= h; parts.push(`<rect x="${20 + k * W}" y="${y.toFixed(1)}" width="${W - 8}" height="${h.toFixed(1)}" fill="${esc(i.style.background || '#888')}" stroke="#111"><title>${esc(i.title || '')}</title></rect>`); });
            parts.push(`<text x="${20 + k * W + (W - 8) / 2}" y="${H + 16}" font-size="11" text-anchor="middle">${esc(c.querySelector('small')?.textContent || '')}</text>`); });
        const leg = [...(sec.querySelectorAll('.crp-legend > *') || [])].map((x, i) => `<text x="${20 + i * 130}" y="${H + 40}" font-size="11">${esc(x.textContent.trim())}</text>`).join('');
        const w = Math.max(400, 40 + cols.length * W);
        CP.toLayout(T('Sujets par décennie'), {svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${H + 50}" width="${w}" height="${H + 50}"><line x1="16" y1="${H}" x2="${w - 10}" y2="${H}" stroke="#111"/>${parts.join('')}${leg}</svg>`}, b); };
    CP.cmd['sec-layout'] = b => { const sec = b.closest('section'); if (!sec) return; const box = sec.cloneNode(true); box.querySelectorAll('button[data-crp$="layout"]').forEach(x => x.remove());
        CP.toLayout(sec.querySelector('h3')?.textContent.trim() || T('Catalogue'), {html: box.innerHTML}, b); };
    const addStatsLayout = ws => { ws.querySelectorAll('.ong-sec').forEach(sec => { if (sec.querySelector('[data-crp$="-layout"]')) return; const h = sec.querySelector('h3')?.textContent || '';
        if (sec.querySelector('.crp-stack')) sec.insertAdjacentHTML('beforeend', CP.layoutBtn('data-crp="subj-layout"'));
        else if (/💶/.test(h) && sec.querySelector('.ong-sales')) sec.insertAdjacentHTML('beforeend', CP.layoutBtn('data-crp="sec-layout"')); }); };

    /* ═════════ branchements dans la fiche et la page ═════════ */
    CP.itemMoreB = (st, it) => [
        `<button type="button" data-crp="compare-works" data-id="${it.id}">◧ ${esc(T('Comparer avec une autre œuvre'))}</button>`,
        `<button type="button" data-crp="certificate" data-id="${it.id}">📜 ${esc(T('Certificat'))}</button>`, `<button type="button" data-crp="certificate" data-id="${it.id}" data-layout="1">📐 ${esc(T('Certificat dans l’atelier de mise en page'))}</button>`,
        `<button type="button" data-crp="biblio" data-id="${it.id}">❝ ${esc(T('Où elle est citée'))}</button>`,
        dosPhoto(it) ? `<button type="button" data-crp="back" data-id="${it.id}">🔖 ${esc(T('Le dos'))}</button>` : '',
        dimsOf(it) ? `<button type="button" data-crp="scale" data-id="${it.id}">📐 ${esc(T('À l’échelle'))}</button>` : '',
        CP.ro(st) ? '' : `<button type="button" data-crp="loan-new" data-id="${it.id}">📄 ${esc(T('Nouveau prêt'))}</button>`].filter(Boolean);
    CP.homeMoreB = st => !works(st).length ? [] : [
        `<button type="button" data-crp="cartels">🏷 ${esc(T('Cartels'))}</button>`, `<button type="button" data-crp="biblio">📚 ${esc(T('Bibliographie'))}</button>`,
        st._filter ? '' : `<button type="button" data-crp="twins">🪞 ${esc(T('Sosies (fiches en double ?)'))}</button>`, `<button type="button" data-crp="signatures">✍️ ${esc(T('Signatures'))}</button>`,
        `<button type="button" data-crp="backs">🔖 ${esc(T('Les dos'))}</button>`, `<button type="button" data-crp="scale">📐 ${esc(T('À l’échelle'))}</button>`, `<button type="button" data-crp="expo">🎞 ${esc(T('Exposition virtuelle'))}</button>`,
        st._filter || CP.ro(st) ? '' : `<button type="button" data-crp="new-auction">🔨 ${esc(T('Vente aux enchères'))}</button>`, st._filter ? '' : `<button type="button" data-crp="old-sales">🔨 ${esc(T('Reprendre les anciens textes « Vente »'))}</button>`,
        st._filter ? '' : `<button type="button" data-crp="quiz">🎲 ${esc(T('Jouer : le quiz des œuvres'))}</button>`].filter(Boolean);
    CP.cmd['new-auction'] = () => { const st = CP.curStore(); if (st) ART()?.open?.(st.pid, {kind: 'auction', edit: true}); };
    CP.cmd.quiz = () => { const st = CP.curStore(); window.LCNDA_PARTS?.openFamilyGame ? window.LCNDA_PARTS.openFamilyGame('quiz_oeuvres', {artists: st && !st._filter ? [st.pid] : []}) : toast(T('Les jeux ne sont pas disponibles ici.'), 'error'); };
    CP.itemPanelB = (st, it) => {
        const cmp = arr(it.data?.compared).map(c => U()?.ref?.(c.w)).filter(r => r?.iid);
        return [CP.loansHtml(st, it), CP.examsHtml(st, it),
            cmp.length ? `<div class="crp-sec crp-line">◧ ${esc(T('Comparée avec'))} : ${cmp.map(r => `<button type="button" class="table-link" data-ong-item="${r.iid}">${esc(st.get(r.iid)?.title || r.title)}</button>`).join(', ')}</div>` : '',
            `<div class="crp-sec crp-line" data-crp-twin="${it.id}"></div>`];
    };
    CP.fillPanelB = async (host, st, it) => {
        const t = host.querySelector(`[data-crp-twin="${it.id}"]`); if (!t || st._filter) return;
        const l = (await CP.twins(st, {images: false})).filter(p => p.a.id === it.id || p.b.id === it.id);
        if (l.length) { const o = l[0].a.id === it.id ? l[0].b : l[0].a; t.innerHTML = `🪞 ${esc(T('Sosie possible'))} : <button type="button" class="table-link" data-ong-item="${o.id}">${esc(o.title)}</button> <small class="muted">(${esc(l[0].why.join(', '))})</small> <button type="button" class="link-button" data-crp="twins">${esc(T('Voir'))}</button>`; }
    };

    const boot = () => { if (!ART()?.define) return setTimeout(boot, 300); defineAuction(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0)); else setTimeout(boot, 0);
    addEventListener('load', () => setTimeout(() => { defineAuction(); bell(); }, 500), {once: true});
    void openItem;
})();
