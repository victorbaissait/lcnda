/* LCNDA — 🔎 Enquête photo : outils v3b, cinq aides de plus (chacune dans le groupe qui lui va ; mêmes noms de groupe que
 * heritage-enquete-photo-plus.js : la grille les range ensemble) et des boutons dans les questions guidées. Chargé après
 * heritage-enquete-photo-plus10b.js. Calculs : app-enquete-outils-engine.js (window.LCNDA_EPO). Serveur : lib/enquete_photo_video.php
 * (GET ep&op=zv_tag_people, zv_face_ages). Essai : tests/test-outils-v3b.js.
 *  🔬 Regarder de plus près : 🕵 repérer une retouche (ELA, zones recopiées ; les limites sont dites honnêtement) ·
 *     📊 histogramme RVB et niveaux (ce que la courbe laisse penser) · 🔍 déflouer un détail (déconvolution, netteté ;
 *     l'agrandissement ×2 / ×4 de la Retouche existait déjà : il est réutilisé)
 *  👪 Qui, et dans quel ordre : 👤 un visage à plusieurs âges, côte à côte — SEULEMENT les visages identifiés à la main dans l'app,
 *     aucune reconnaissance automatique, aucune recherche en ligne
 *  🧠 Faire le point : 📄 rapport PDF de l'enquête (images, conclusion, indices avec leurs sources ↗ cliquables) ; « 📋 Rapport pour
 *     un expert » existait déjà (page à imprimer) : ce PDF est le dossier complet, mêmes règles pour les vivants (noms masqués,
 *     visages floutés). 📐 Améliorer dans l'atelier de mise en page pour la planche des visages et pour le rapport.
 * Chaque aide : un indice « Supposé » par défaut (↶ Annuler) ; en consultation et pour un invité, tout se lit, rien ne s'écrit.
 * Réglages retenus : localStorage « genealogie-enquete-outils » (dans 💾 Réglages enregistrés).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, E = () => window.LCNDA_EPO;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const empty = (t, icon = '🔍') => (A().empty ? A().empty(t, {icon}) : `<p class="empty-line">${esc(t)}</p>`);
    const dlgOpen = o => { const d = ext.openDialog?.(o); d?.classList.add('ep8-dlg', 'ep9-dlg', 'epo-dlg'); return d; };
    const seg = (label, items) => (UI().segmented ? UI().segmented({label, items}) : `<span class="ep8-seg">${items.map(i => `<button type="button" class="button small secondary${i.on ? ' is-active' : ''}" ${i.attrs}>${i.html}</button>`).join('')}</span>`);
    const segPick = b => (UI().segPick ? UI().segPick(b) : b.parentElement?.querySelectorAll('button').forEach(x => x.classList.toggle('is-active', x === b)));
    const src = (u, n) => (u ? `<a class="ep9-src" href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(n || T('Source'))}</a>` : '');
    const CERTS = [['proven', 'Prouvé'], ['probable', 'Probable'], ['supposed', 'Supposé']];
    const certSeg = () => `<div class="ep8-cert"><span class="pk-lab">${esc(T('Certitude'))}</span>${seg(T('Certitude'), CERTS.map(([k, l]) => ({on: k === 'supposed', attrs: `data-epoc="${k}"`, html: esc(T(l))})))}<input type="hidden" name="epoc" value="supposed"></div>`;
    const bindCert = dg => dg.addEventListener('click', e => { const b = e.target.closest('[data-epoc]'); if (!b) return; segPick(b); const h = dg.querySelector('[name=epoc]'); if (h) h.value = b.dataset.epoc; });
    const certOf = dg => dg.querySelector('[name=epoc]')?.value || 'supposed';
    const download = (blob, name) => { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: name}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const safeName = s => (A().safeExportFilename ? A().safeExportFilename(s) : String(s || 'enquete').replace(/[^\w-]+/g, '-'));
    const blobOf = (cv, type = 'image/png', q) => new Promise(r => cv.toBlob(r, type, q));
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const ro = api => !!api.ro || kiosk() || !!window.LCNDA_GUEST;
    const roNote = () => `<p class="muted"><small>🔒 ${esc(T('Mode consultation : rien ne peut être modifié.'))}</small></p>`;
    const KEY = 'genealogie-enquete-outils';
    const pref = k => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}')[k]; return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPref = (k, v) => { try { const all = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; all[k] = {...(all[k] || {}), ...v}; localStorage.setItem(KEY, JSON.stringify(all)); } catch (_) {} };
    const num = (v, d, a, b) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
    const blank = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const dataOf = cv => { const d = cv.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, cv.width, cv.height); return {width: d.width, height: d.height, data: d.data}; };
    const toCanvas = (img, cv = null) => { const c = cv || blank(img.width, img.height); c.width = img.width; c.height = img.height; c.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0); return c; };
    const shrink = (cv, max) => { const k = Math.min(1, max / Math.max(cv.width, cv.height)); if (k >= 1) return cv; const c = blank(cv.width * k, cv.height * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, c.width, c.height); return c; };
    const loadImg = u => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(T('Image illisible.'))); im.src = u; });
    const mediaUrl = f => `media/${encodeURIComponent(f || '')}`;
    /** l'image d'origine de l'enquête (le fichier lui-même, sans calque ni flou) */
    async function original(im) { const i = await loadImg(mediaUrl(im.media.filename)), c = blank(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); return c; }
    const needImage = api => { const im = api.img; if (!im?.media || im.media.media_type !== 'image' || im.media.missing || !im.media.filename) { toast(T('Choisis d’abord une image de l’enquête.'), 'error'); return null; } return im; };
    async function keep(api, o, dg = null) { if (ro(api)) return null; return api.addClue({certainty: dg ? certOf(dg) : 'supposed', ...o}); }
    async function addImageCopy(api, cv, {mediaId = 0, title = ''} = {}) {
        if (ro(api)) return null;
        if (!ext.rtUploadCopy) { toast(T('L’ajout d’image n’est pas prêt.'), 'error'); return null; }
        try {
            const r = await ext.rtUploadCopy(await blobOf(cv), {mediaId, title}); const mid = Number(r?.media_id || r?.id) || 0; if (!mid) throw new Error(T('Copie impossible.'));
            await api.post('add_images', {id: api.inq.id, media_ids: [mid]}); await api.reload();
            undoToast(T('Nouvelle image ajoutée à l’enquête'), {undo: async () => { const x = api.images.find(i => Number(i.media_id) === mid); if (x) { await api.post('remove_image', {image_id: x.id}); await api.reload(); } }});
            return mid;
        } catch (e) { toast(e.message, 'error'); return null; }
    }
    const clueRow = (api, k, ph) => (ro(api) ? roNote() : `<div class="ep8-xrow"><label class="epo-grow">${esc(T('Ce que j’en conclus'))}<input name="${k}" maxlength="300" placeholder="${esc(T(ph))}"></label><button type="button" class="button small" data-epo-keep="${k}">＋ ${esc(T('Indice'))}</button></div>${certSeg()}`);
    const WK = p => `https://fr.wikipedia.org/wiki/${p}`, WKEN = p => `https://en.wikipedia.org/wiki/${p}`;

    /* ═════════ 153. 🕵 repérer une retouche ═════════ */
    const LIMITS = ['Une zone qui ressort n’est pas une preuve : bords nets, textes, ciel uni et parties très claires ou très sombres ressortent toujours plus que le reste.',
        'Si la photo a été réenregistrée plusieurs fois, réduite ou envoyée par une messagerie, l’ELA ne montre presque plus rien, même si elle a été retouchée.',
        'Une image PNG, ou un scan fait sans compression, n’a pas d’historique JPEG : l’ELA y est peu parlante.',
        'Le scan d’un tirage papier montre le scan, pas le tirage : une retouche faite à l’époque, sur le négatif ou au pinceau, ne se voit pas ici (voir « 🖌 Retouches anciennes »).',
        'Les zones recopiées sont des morceaux identiques à deux endroits (tampon de duplication). Une texture répétée (papier peint, carrelage, tissu) peut tromper ; un morceau recopié puis tourné ou agrandi n’est pas trouvé.'];
    async function retouche(api) {
        const im = needImage(api); if (!im) return;
        const P = pref('ela'), isJpg = /\.(jpe?g)$/i.test(im.media.filename);
        const dg = dlgOpen({eyebrow: T('🕵 RETOUCHE ?'), title: T('Repérer une photo retouchée'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Deux analyses, faites sur l’ordinateur : l’ELA (on réenregistre la photo en JPEG et on regarde ce qui change : une partie collée ou retouchée réagit souvent autrement que le reste) et la recherche de zones recopiées dans la même image.'))} ${src(WKEN('Error_level_analysis'), 'Wikipédia (ELA)')} ${src(WK('Retouche_photographique'), 'Wikipédia')}</p>
                ${isJpg ? '' : `<p class="ep9-warn">⚠ ${esc(T('Cette image n’est pas un JPEG : l’ELA y est peu parlante (lis les limites ci-dessous).'))}</p>`}
                <details class="epo-limits" open><summary>⚠ ${esc(T('Ce que l’outil ne peut pas dire'))}</summary><ul>${LIMITS.map(l => `<li>${esc(T(l))}</li>`).join('')}</ul></details>
                <div class="ep8-xrow"><label class="ep8-sl">${esc(T('Qualité de la recompression'))}<input type="range" min="70" max="98" value="${num(P.q, 90, 70, 98)}" data-epo-q><output data-epo-qo>${num(P.q, 90, 70, 98)}</output></label>
                    <label class="ep8-sl">${esc(T('Amplifier'))}<input type="range" min="5" max="40" value="${num(P.amp, 15, 5, 40)}" data-epo-amp><output data-epo-ampo>${num(P.amp, 15, 5, 40)}</output></label>
                    ${seg(T('Voir'), [['ela', T('ELA')], ['photo', T('Photo et zones')]].map(([k, l], i) => ({on: !i, attrs: `data-epo-view="${k}"`, html: esc(l)})))}</div>
                <div class="ep8-xrow"><button type="button" class="button small" data-epo-ela>🔍 ${esc(T('Analyser (ELA)'))}</button><button type="button" class="button small secondary" data-epo-clone>🧬 ${esc(T('Chercher les zones recopiées'))}</button></div>
                <canvas class="ep8-cv epo-cv" data-epo-cv width="10" height="10"></canvas><ul class="epo-found" data-epo-out></ul>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-epo-png>⤓ ${esc(T('Enregistrer en PNG'))}</button>${ro(api) ? '' : `<button type="button" class="button small secondary" data-epo-add>＋ ${esc(T('Nouvelle image dans l’enquête'))}</button>`}</div>
                ${clueRow(api, 'elanote', 'Rien d’anormal ; ou : le ciel semble collé…')}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        const cv = dg.querySelector('[data-epo-cv]'), out = dg.querySelector('[data-epo-out]'); let full, res = null, clones = null, view = 'ela';
        try { full = await original(im); } catch (e) { out.innerHTML = `<li>${esc(e.message)}</li>`; return; }
        if (full.width * full.height > 16e6) full = shrink(full, Math.floor(Math.max(full.width, full.height) * Math.sqrt(16e6 / (full.width * full.height)))); // budget : 16 millions de pixels
        const draw = () => {
            const base = view === 'ela' && res ? toCanvas(res.img) : full, d = shrink(base, 1000); cv.width = d.width; cv.height = d.height; const g = cv.getContext('2d'); g.drawImage(d, 0, 0);
            const k = d.width, kh = d.height; g.lineWidth = Math.max(2, k / 300);
            (res?.outliers || []).forEach(o => { g.strokeStyle = '#ff8a00'; g.strokeRect(o.x * k, o.y * kh, o.w * k, o.h * kh); });
            const COLS = ['#e0245e', '#17bf63', '#794bc4', '#1da1f2', '#ffad1f', '#00b3b3'];
            (clones?.groups || []).forEach((gp, i) => { g.strokeStyle = COLS[i % COLS.length]; gp.a.forEach(b => g.strokeRect(b.x * k, b.y * kh, b.w * k, b.h * kh)); g.setLineDash([4, 3]); gp.b.forEach(b => g.strokeRect(b.x * k, b.y * kh, b.w * k, b.h * kh)); g.setLineDash([]); });
        };
        const say = () => {
            const L = [];
            if (res) L.push(res.outliers.length ? T('ELA : {n} bloc(s) réagissent nettement plus que le reste (cadres orange). À regarder de près, sans conclure trop vite.', {n: res.outliers.length}) : T('ELA : aucune zone ne réagit nettement plus que le reste.'));
            if (clones) L.push(clones.groups.length ? T('Zones recopiées : {n} groupe(s) de morceaux identiques (trait plein : l’original probable ; pointillés : la copie).', {n: clones.groups.length}) : T('Zones recopiées : rien trouvé.'));
            out.innerHTML = L.map(t => `<li>${esc(t)}</li>`).join('');
            const n = dg.querySelector('[name=elanote]'); if (n && !n.value) n.value = L.join(' ').slice(0, 290);
        };
        draw();
        dg.addEventListener('input', e => { if (e.target.matches('[data-epo-q]')) dg.querySelector('[data-epo-qo]').textContent = e.target.value; if (e.target.matches('[data-epo-amp]')) dg.querySelector('[data-epo-ampo]').textContent = e.target.value; });
        dg.addEventListener('click', async e => {
            const v = e.target.closest('[data-epo-view]'); if (v) { segPick(v); view = v.dataset.epoView; return draw(); }
            if (e.target.closest('[data-epo-ela]')) {
                const q = Number(dg.querySelector('[data-epo-q]').value), amp = Number(dg.querySelector('[data-epo-amp]').value); setPref('ela', {q, amp});
                const b = await blobOf(full, 'image/jpeg', q / 100), u = URL.createObjectURL(b), c2 = blank(full.width, full.height);
                try { c2.getContext('2d').drawImage(await loadImg(u), 0, 0); } catch (err) { return toast(err.message, 'error'); } finally { URL.revokeObjectURL(u); }
                res = E().ela(dataOf(full), dataOf(c2), {amp}); view = 'ela'; segPick(dg.querySelector('[data-epo-view="ela"]')); draw(); say();
                if (!ro(api)) api.post('journal', {id: api.inq.id, what: T('🕵 Analyse ELA'), result: T('{n} zone(s)', {n: res.outliers.length})}).catch(() => {}); return;
            }
            if (e.target.closest('[data-epo-clone]')) { clones = E().cloneZones(dataOf(shrink(full, 1200))); view = 'photo'; segPick(dg.querySelector('[data-epo-view="photo"]')); draw(); say(); return; }
            if (e.target.closest('[data-epo-png]')) return download(await blobOf(cv), `${safeName(api.inq.title)}-ela.png`);
            if (e.target.closest('[data-epo-add]')) return addImageCopy(api, cv, {mediaId: im.media_id, title: T('ELA — {t}', {t: im.media.title || ''})});
            const kp = e.target.closest('[data-epo-keep]'); if (kp) { const t = dg.querySelector(`[name=${kp.dataset.epoKeep}]`).value.trim(); if (!t) return toast(T('Écris d’abord ce que tu en conclus.'), 'error'); kp.disabled = true;
                await keep(api, {kind: 'autre', text: t, why: T('Analyse de retouche (ELA, zones recopiées), à confirmer'), url: WKEN('Error_level_analysis'), data: {ela: res ? {n: res.outliers.length} : null, clones: clones ? clones.groups.length : null}}, dg); kp.disabled = false; }
        });
    }

    /* ═════════ 154. 📊 histogramme RVB et niveaux ═════════ */
    function drawHist(cv, h, chan) {
        const g = cv.getContext('2d'), W = cv.width, H = cv.height, dark = document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia?.('(prefers-color-scheme: dark)').matches);
        g.fillStyle = dark ? '#1b1f27' : '#fff'; g.fillRect(0, 0, W, H);
        const ks = chan === 'rgb' ? ['r', 'g', 'b'] : [chan], col = {r: 'rgba(230,40,40,.55)', g: 'rgba(30,170,60,.55)', b: 'rgba(40,90,240,.55)', l: dark ? 'rgba(235,235,235,.8)' : 'rgba(30,30,30,.75)'};
        let mx = 1; ks.forEach(k => { for (let v = 1; v < 255; v++) mx = Math.max(mx, h[k][v]); });
        g.globalCompositeOperation = dark ? 'screen' : 'multiply';
        ks.forEach(k => { g.fillStyle = col[k]; g.beginPath(); g.moveTo(0, H); for (let v = 0; v < 256; v++) g.lineTo(v / 255 * W, H - Math.min(1, h[k][v] / mx) * (H - 2)); g.lineTo(W, H); g.fill(); });
        g.globalCompositeOperation = 'source-over';
    }
    async function histo(api) {
        const im = needImage(api); if (!im) return;
        const dg = dlgOpen({eyebrow: T('📊 HISTOGRAMME'), title: T('Histogramme RVB et niveaux'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('La répartition des sombres et des clairs, couleur par couleur : elle dit si la photo est délavée, virée, déjà retouchée, ou si des détails sont perdus. Les niveaux la rendent plus lisible, sans rien inventer.'))} ${src(WK('Histogramme_(imagerie_numérique)'), 'Wikipédia')}</p>
                <div class="ep8-two"><figure><figcaption>${esc(T('Histogramme'))}</figcaption><canvas class="epo-hist" data-epo-h width="512" height="160"></canvas>
                    <div class="ep8-xrow">${seg(T('Couleurs'), [['rgb', 'RVB'], ['r', 'R'], ['g', 'V'], ['b', 'B'], ['l', T('Luminosité')]].map(([k, l], i) => ({on: !i, attrs: `data-epo-ch="${k}"`, html: esc(l)})))}</div><table class="epo-tbl" data-epo-st></table></figure>
                    <figure><figcaption>${esc(T('Avec les niveaux'))}</figcaption><canvas class="ep8-cv" data-epo-pv width="10" height="10"></canvas></figure></div>
                <ul class="epo-found" data-epo-read></ul>
                <div class="ep8-xrow"><label class="ep8-sl">${esc(T('Noir'))}<input type="range" min="0" max="250" value="0" data-epo-lv="black"><output>0</output></label><label class="ep8-sl">${esc(T('Blanc'))}<input type="range" min="5" max="255" value="255" data-epo-lv="white"><output>255</output></label>
                    <label class="ep8-sl">${esc(T('Gamma (tons moyens)'))}<input type="range" min="0.3" max="3" step="0.05" value="1" data-epo-lv="gamma"><output>1</output></label>
                    <button type="button" class="button small secondary" data-epo-auto>⚡ ${esc(T('Niveaux automatiques'))}</button><button type="button" class="button small secondary" data-epo-zero>↺ ${esc(T('Remettre'))}</button></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-epo-png>⤓ ${esc(T('Enregistrer en PNG'))}</button>${ro(api) ? '' : `<button type="button" class="button small secondary" data-epo-add>＋ ${esc(T('Nouvelle image dans l’enquête'))}</button>`}</div>
                ${clueRow(api, 'hinote', 'Photo virée sépia ; contraste déjà poussé…')}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let full; try { full = await original(im); } catch (e) { dg.querySelector('[data-epo-read]').innerHTML = `<li>${esc(e.message)}</li>`; return; }
        const pv = shrink(full, 800), base = dataOf(pv), h = E().histogram(dataOf(shrink(full, 1600))), S = h.stats; let chan = 'rgb', lv = {r: {black: 0, white: 255, gamma: 1}, g: {black: 0, white: 255, gamma: 1}, b: {black: 0, white: 255, gamma: 1}};
        const cols = k => (k === 'rgb' ? ['r', 'g', 'b'] : [k]), lab = {r: 'R', g: 'V', b: 'B', l: T('Lum.')};
        const paintStats = () => { drawHist(dg.querySelector('[data-epo-h]'), h, chan); const cs = cols(chan);
            dg.querySelector('[data-epo-st]').innerHTML = `<tr><th></th>${cs.map(k => `<th>${esc(lab[k])}</th>`).join('')}</tr>${[['mean', 'Moyenne'], ['sd', 'Écart type'], ['min', 'Min'], ['max', 'Max'], ['gaps', 'Valeurs vides']].map(([k, l]) => `<tr><th>${esc(T(l))}</th>${cs.map(c => `<td>${k === 'mean' || k === 'sd' ? S[c][k].toFixed(1) : S[c][k]}</td>`).join('')}</tr>`).join('')}`; };
        const preview = () => toCanvas(E().levels(base, lv), dg.querySelector('[data-epo-pv]'));
        const setSliders = L => ['black', 'white', 'gamma'].forEach(k => { const i = dg.querySelector(`[data-epo-lv="${k}"]`); i.value = L[k]; i.nextElementSibling.textContent = L[k]; });
        dg.querySelector('[data-epo-read]').innerHTML = E().readHistogram(h).map(r => `<li><span>${esc(T(r.text))}${r.why ? ` <small class="muted">(${esc(r.why)})</small>` : ''}</span>${ro(api) || r.k === 'ok' ? '' : ` <button type="button" class="button small secondary" data-epo-rk="${esc(r.k)}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('');
        paintStats(); preview();
        dg.addEventListener('input', e => { const k = e.target.dataset.epoLv; if (!k) return; e.target.nextElementSibling.textContent = e.target.value; ['r', 'g', 'b'].forEach(c => { lv[c] = {...lv[c], [k]: Number(e.target.value)}; }); preview(); });
        dg.addEventListener('click', async e => {
            const c = e.target.closest('[data-epo-ch]'); if (c) { segPick(c); chan = c.dataset.epoCh; return paintStats(); }
            if (e.target.closest('[data-epo-auto]')) { lv = E().autoLevels(h); setSliders({black: Math.round((lv.r.black + lv.g.black + lv.b.black) / 3), white: Math.round((lv.r.white + lv.g.white + lv.b.white) / 3), gamma: 1}); return preview(); }
            if (e.target.closest('[data-epo-zero]')) { lv = {r: {black: 0, white: 255, gamma: 1}, g: {black: 0, white: 255, gamma: 1}, b: {black: 0, white: 255, gamma: 1}}; setSliders(lv.r); return preview(); }
            if (e.target.closest('[data-epo-png]')) return download(await blobOf(toCanvas(E().levels(dataOf(full), lv))), `${safeName(api.inq.title)}-niveaux.png`);
            if (e.target.closest('[data-epo-add]')) return addImageCopy(api, toCanvas(E().levels(dataOf(full), lv)), {mediaId: im.media_id, title: T('Niveaux — {t}', {t: im.media.title || ''})});
            const rk = e.target.closest('[data-epo-rk]'); if (rk) { const r = E().readHistogram(h).find(x => x.k === rk.dataset.epoRk); rk.disabled = true; await keep(api, {kind: r.k === 'sepia' || r.k === 'warm' ? 'date' : 'autre', text: T(r.text).slice(0, 290), why: T('Histogramme : {w}', {w: r.why || ''}), url: WK('Histogramme_(imagerie_numérique)')}, dg); return; }
            const kp = e.target.closest('[data-epo-keep]'); if (kp) { const t = dg.querySelector('[name=hinote]').value.trim(); if (!t) return toast(T('Écris d’abord ce que tu en conclus.'), 'error'); kp.disabled = true; await keep(api, {kind: 'autre', text: t, why: T('Histogramme RVB'), url: WK('Histogramme_(imagerie_numérique)')}, dg); kp.disabled = false; }
        });
    }

    /* ═════════ 155. 🔍 déflouter un détail ═════════ */
    async function deflou(api) {
        const im = needImage(api); if (!im) return;
        const P = pref('deflou'), upOk = !!ext.rtPlus?.algo?.upscaleCanvas;
        const dg = dlgOpen({eyebrow: T('🔍 DÉFLOUTER'), title: T('Déflouter et agrandir un détail'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Glisse un cadre sur le détail (une enseigne, un visage, une plaque). La déconvolution défait une partie du flou (mise au point ou bougé) : elle ne fait que rassembler ce que le flou avait étalé, elle n’invente rien. Si le détail n’est pas dans la photo, aucun outil ne le fera apparaître.'))} ${src(WK('Déconvolution'), 'Wikipédia')}</p>
                <div class="ep8-two"><figure><figcaption>${esc(T('Le détail (glisse un cadre)'))}</figcaption><div class="epo-stage" data-epo-stage></div></figure>
                    <figure><figcaption>${esc(T('Avant / après'))}</figcaption><div class="epo-ba"><canvas class="ep8-cv" data-epo-before width="10" height="10"></canvas><canvas class="ep8-cv" data-epo-after width="10" height="10"></canvas></div><p class="muted" data-epo-sharp></p></figure></div>
                <div class="ep8-xrow">${seg(T('Flou'), [['gauss', T('Mise au point')], ['line', T('Bougé')], ['unsharp', T('Netteté simple')]].map(([k, l]) => ({on: k === (P.m || 'gauss'), attrs: `data-epo-m="${k}"`, html: esc(l)})))}
                    <label class="ep8-sl">${esc(T('Taille du flou'))}<input type="range" min="0.5" max="6" step="0.1" value="${num(P.sigma, 1.5, 0.5, 6)}" data-epo-p="sigma"><output>${num(P.sigma, 1.5, 0.5, 6)}</output></label>
                    <label class="ep8-sl" data-epo-line>${esc(T('Longueur du bougé'))}<input type="range" min="2" max="40" value="${num(P.len, 8, 2, 40)}" data-epo-p="len"><output>${num(P.len, 8, 2, 40)}</output></label>
                    <label class="ep8-sl" data-epo-line>${esc(T('Direction du bougé'))}<input type="range" min="0" max="179" value="${num(P.angle, 0, 0, 179)}" data-epo-p="angle"><output>${num(P.angle, 0, 0, 179)}°</output></label>
                    <label class="ep8-sl">${esc(T('Passes'))}<input type="range" min="3" max="40" value="${num(P.iters, 15, 3, 40)}" data-epo-p="iters"><output>${num(P.iters, 15, 3, 40)}</output></label>
                    <label>${esc(T('Agrandir'))}<select data-epo-zoom>${[1, 2, 4].map(z => `<option value="${z}"${num(P.zoom, 2, 1, 4) === z ? ' selected' : ''}>×${z}</option>`).join('')}</select></label></div>
                <div class="ep8-xrow"><button type="button" class="button small" data-epo-go>🔍 ${esc(T('Déflouter'))}</button><button type="button" class="button small secondary" data-epo-png>⤓ ${esc(T('Enregistrer en PNG'))}</button>${ro(api) ? '' : `<button type="button" class="button small secondary" data-epo-add>＋ ${esc(T('Nouvelle image dans l’enquête'))}</button>`}</div>
                <p class="muted"><small>${esc(upOk ? T('L’agrandissement ×2 / ×4 est celui de la Retouche (Lanczos, sans invention).') : T('Agrandissement simple (lissé).'))}</small></p>
                ${clueRow(api, 'denote', 'On lit « BOULANGERIE »…')}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let full; try { full = await original(im); } catch (e) { dg.querySelector('[data-epo-stage]').innerHTML = empty(e.message, '🔍'); return; }
        const pv = shrink(full, 900), stage = dg.querySelector('[data-epo-stage]'); pv.className = 'ep8-cv'; stage.appendChild(pv);
        const box = document.createElement('i'); box.className = 'epo-box'; stage.appendChild(box);
        let r = {x: 0.35, y: 0.35, w: 0.3, h: 0.3}, outCv = null;
        const showBox = () => Object.assign(box.style, {left: r.x * 100 + '%', top: r.y * 100 + '%', width: r.w * 100 + '%', height: r.h * 100 + '%'});
        showBox(); let d0 = null;
        pv.addEventListener('pointerdown', e => { e.preventDefault(); pv.setPointerCapture?.(e.pointerId); const b = pv.getBoundingClientRect(); d0 = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; });
        pv.addEventListener('pointermove', e => { if (!d0) return; const b = pv.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), y = Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)); r = {x: Math.min(d0[0], x), y: Math.min(d0[1], y), w: Math.max(0.01, Math.abs(x - d0[0])), h: Math.max(0.01, Math.abs(y - d0[1]))}; showBox(); });
        pv.addEventListener('pointerup', () => { d0 = null; });
        const mode = () => dg.querySelector('[data-epo-m].is-active, [data-epo-m][aria-pressed="true"]')?.dataset.epoM || P.m || 'gauss';
        const syncM = () => dg.querySelectorAll('[data-epo-line]').forEach(l => { l.hidden = mode() !== 'line'; });
        const val = n => Number(dg.querySelector(`[data-epo-p="${n}"]`).value);
        syncM();
        dg.addEventListener('input', e => { const n = e.target.dataset.epoP; if (n) e.target.nextElementSibling.textContent = e.target.value + (n === 'angle' ? '°' : ''); });
        const run = async () => {
            // budget de calcul : pixels × passes × taille du flou (sinon l'ordinateur se fige) ; le détail est réduit s'il le faut
            const m0 = mode(), taps = m0 === 'line' ? val('len') : 2 * (2 * Math.max(1, Math.ceil(val('sigma') * 3)) + 1), work = m0 === 'unsharp' ? 1 : val('iters') * taps * 6;
            const sx = Math.round(r.x * full.width), sy = Math.round(r.y * full.height), sw = Math.max(8, Math.round(r.w * full.width)), sh = Math.max(8, Math.round(r.h * full.height)), kk = Math.min(1, 700 / Math.max(sw, sh), Math.max(200 / Math.max(sw, sh), Math.sqrt(1.5e9 / work / (sw * sh))));
            const crop = blank(sw * kk, sh * kk); crop.getContext('2d').drawImage(full, sx, sy, sw, sh, 0, 0, crop.width, crop.height);
            const m = mode(), it = val('iters'), img = dataOf(crop);
            setPref('deflou', {m, sigma: val('sigma'), len: val('len'), angle: val('angle'), iters: it, zoom: Number(dg.querySelector('[data-epo-zoom]').value)});
            const done = m === 'unsharp' ? E().unsharp(img, val('sigma'), 1.5) : E().deconvolve(img, m === 'line' ? {type: 'line', len: val('len'), angle: val('angle')} : {type: 'gauss', sigma: val('sigma')}, {iters: it});
            let res = toCanvas(done); const z = Number(dg.querySelector('[data-epo-zoom]').value);
            if (z > 1) { const U = ext.rtPlus?.algo?.upscaleCanvas; if (U) { try { const job = U(res, z, {noWorker: false}); res = (await job.promise) || res; } catch (_) { res = null; } }
                if (!res || res.width < crop.width * z) { const c2 = blank(crop.width * z, crop.height * z), g = c2.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(toCanvas(done), 0, 0, c2.width, c2.height); res = c2; } }
            const bf = blank(res.width, res.height), gb = bf.getContext('2d'); gb.imageSmoothingQuality = 'high'; gb.drawImage(crop, 0, 0, bf.width, bf.height);
            const B = dg.querySelector('[data-epo-before]'), Af = dg.querySelector('[data-epo-after]'); B.width = bf.width; B.height = bf.height; B.getContext('2d').drawImage(bf, 0, 0); Af.width = res.width; Af.height = res.height; Af.getContext('2d').drawImage(res, 0, 0);
            outCv = res; const s0 = E().sharpness(img), s1 = E().sharpness(done);
            dg.querySelector('[data-epo-sharp]').textContent = T('Netteté mesurée : {a} → {b}', {a: Math.round(s0), b: Math.round(s1)});
        };
        dg.addEventListener('click', async e => {
            const m = e.target.closest('[data-epo-m]'); if (m) { segPick(m); return syncM(); }
            const go = e.target.closest('[data-epo-go]'); if (go) { go.disabled = true; await new Promise(res => setTimeout(res, 20)); try { await run(); } catch (err) { toast(err.message, 'error'); } go.disabled = false; return; }
            if (e.target.closest('[data-epo-png]')) { if (!outCv) return toast(T('Clique d’abord sur « Déflouter ».'), 'error'); return download(await blobOf(outCv), `${safeName(api.inq.title)}-detail.png`); }
            if (e.target.closest('[data-epo-add]')) { if (!outCv) return toast(T('Clique d’abord sur « Déflouter ».'), 'error'); return addImageCopy(api, outCv, {mediaId: im.media_id, title: T('Détail défloué — {t}', {t: im.media.title || ''})}); }
            const kp = e.target.closest('[data-epo-keep]'); if (kp) { const t = dg.querySelector('[name=denote]').value.trim(); if (!t) return toast(T('Écris d’abord ce que tu en conclus.'), 'error'); kp.disabled = true; await keep(api, {kind: 'texte', text: t, why: T('Lu sur un détail défloué (déconvolution), à confirmer'), url: WK('Déconvolution')}, dg); kp.disabled = false; }
        });
    }

    /* ═════════ 156. 👤 un visage à plusieurs âges ═════════ */
    async function ages(api) {
        let people = []; try { people = (await api.get('zv_tag_people', {})).people || []; } catch (e) { toast(e.message, 'error'); }
        const P = pref('ages'), linked = (api.inq.links || []).filter(l => l.kind === 'person').map(l => Number(l.ref_id)), first = people.find(p => linked.includes(p.id)) || people[0];
        const colorF = UI().colorField ? UI().colorField({name: 'epobg', value: /^#[0-9a-f]{6}$/i.test(P.bg || '') ? P.bg : '#ffffff', compact: true}) : null;
        const dg = dlgOpen({eyebrow: T('👤 À PLUSIEURS ÂGES'), title: T('Un visage à plusieurs âges, côte à côte'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Seulement les visages que tu as toi-même identifiés dans tes photos de l’app (« Qui est sur la photo ? »), rangés par date. Aucune reconnaissance automatique, aucune recherche en ligne : c’est toi qui compares, et une ressemblance n’est jamais une preuve.'))}</p>
                ${people.length ? '' : empty(T('Aucun visage identifié dans les photos pour l’instant : identifie d’abord les personnes sur leurs photos.'), '👤')}
                <div class="ep8-xrow"><label>${esc(T('Personne'))}<select data-epo-pp>${people.map(p => `<option value="${p.id}"${p.id === first?.id ? ' selected' : ''}>${esc(p.name)} (${p.n})</option>`).join('')}</select></label>
                    <label class="ep8-sl">${esc(T('Taille'))}<input type="range" min="80" max="260" value="${num(P.size, 150, 80, 260)}" data-epo-a="size"><output>${num(P.size, 150, 80, 260)}</output></label>
                    <label class="ep8-sl">${esc(T('Marge autour du visage'))}<input type="range" min="0" max="80" value="${num(P.margin, 25, 0, 80)}" data-epo-a="margin"><output>${num(P.margin, 25, 0, 80)} %</output></label>
                    <label class="ep8-check"><input type="checkbox" data-epo-gray${P.gray ? ' checked' : ''}> ${esc(T('Tout en noir et blanc'))}</label><span class="epo-col"><span class="pk-lab">${esc(T('Fond'))}</span><span data-epo-colhost></span></span></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-epo-here>＋ ${esc(T('Un visage de cette photo-ci (cadre à tracer)'))}</button><label>${esc(T('Année supposée de cette photo'))}<input type="number" min="1800" max="2100" data-epo-year placeholder="1925"></label></div>
                <div class="epo-here" data-epo-herebox hidden></div>
                <div class="epo-faces" data-epo-faces></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-epo-png>⤓ ${esc(T('Planche en PNG'))}</button><button type="button" class="button small secondary" data-epo-layout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div>
                ${clueRow(api, 'agenote', 'Même forme d’oreille et même front : probablement la même personne…')}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        if (colorF) { dg.querySelector('[data-epo-colhost]').appendChild(colorF); colorF.input?.addEventListener('input', () => { setPref('ages', {bg: colorF.input.value}); paint(); }); }
        let person = null, faces = [], here = null;
        const val = n => Number(dg.querySelector(`[data-epo-a="${n}"]`).value), gray = () => dg.querySelector('[data-epo-gray]').checked, bg = () => (colorF?.input?.value && /^#[0-9a-f]{6}$/i.test(colorF.input.value) ? colorF.input.value : '#ffffff');
        const ageTxt = f => { const y = f.year, b = person?.birth; return y && b ? T('≈ {n} ans', {n: y - b}) : T('âge inconnu'); };
        const crop = (img, f, S) => { const m = val('margin') / 100, W = img.naturalWidth, H = img.naturalHeight, side = Math.max(f.w * W, f.h * H) * (1 + 2 * m), cx = (f.x + f.w / 2) * W, cy = (f.y + f.h / 2) * H, c = blank(S, S), g = c.getContext('2d');
            g.fillStyle = bg(); g.fillRect(0, 0, S, S); if (gray()) g.filter = 'grayscale(1)'; g.drawImage(img, cx - side / 2, cy - side / 2, side, side, 0, 0, S, S); return c; };
        function paint() {
            const S = val('size'), host = dg.querySelector('[data-epo-faces]'), list = [...faces, ...(here ? [here] : [])].filter(f => f.img);
            host.style.setProperty('--epo-s', S + 'px');
            host.innerHTML = list.length ? '' : empty(T('Aucun visage identifié pour cette personne.'), '👤');
            list.forEach((f, i) => { const fig = document.createElement('figure'); fig.className = 'epo-face' + (f.off ? ' is-off' : ''); fig.dataset.epoF = String(i); fig.title = T('Cliquer : garder ou écarter de la planche');
                fig.appendChild(crop(f.img, f, S)); const cap = document.createElement('figcaption'); cap.innerHTML = `<b>${esc(f.year || '?')}</b> · ${esc(ageTxt(f))}<br><small>${esc(f.title || '')}</small>`; fig.appendChild(cap); host.appendChild(fig); });
            setPref('ages', {size: S, margin: val('margin'), gray: gray()});
        }
        async function load(pid) {
            faces = []; let r = {}; try { r = await api.get('zv_face_ages', {person_id: pid}); } catch (e) { toast(e.message, 'error'); }
            person = r.person; for (const f of (r.faces || []).slice(0, 40)) { try { f.img = await loadImg(mediaUrl(f.filename)); faces.push(f); } catch (_) {} }
            if (here) here.year = Number(dg.querySelector('[data-epo-year]').value) || null; paint();
        }
        dg.addEventListener('change', e => { if (e.target.matches('[data-epo-pp]')) load(Number(e.target.value)); if (e.target.matches('[data-epo-gray]')) paint(); if (e.target.matches('[data-epo-year]') && here) { here.year = Number(e.target.value) || null; paint(); } });
        dg.addEventListener('input', e => { const n = e.target.dataset.epoA; if (!n) return; e.target.nextElementSibling.textContent = e.target.value + (n === 'margin' ? ' %' : ''); paint(); });
        const sheet = () => {
            const S = val('size'), list = [...faces, ...(here ? [here] : [])].filter(f => f.img && !f.off); if (!list.length) return null;
            const cols = Math.min(6, list.length), rows = Math.ceil(list.length / cols), pad = 16, capH = 44, top = 56, c = blank(pad + cols * (S + pad), top + rows * (S + capH + pad)), g = c.getContext('2d');
            g.fillStyle = bg(); g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#111'; g.font = 'bold 22px Georgia, serif'; g.fillText(person?.name || T('Visage'), pad, 34);
            list.forEach((f, i) => { const x = pad + (i % cols) * (S + pad), y = top + Math.floor(i / cols) * (S + capH + pad); g.drawImage(crop(f.img, f, S), x, y); g.strokeStyle = '#111'; g.strokeRect(x + 0.5, y + 0.5, S - 1, S - 1);
                g.fillStyle = '#111'; g.font = 'bold 14px system-ui, sans-serif'; g.fillText(`${f.year || '?'} · ${ageTxt(f)}`, x, y + S + 18); g.font = '12px system-ui, sans-serif'; g.fillText(String(f.title || '').slice(0, Math.floor(S / 6.5)), x, y + S + 34); });
            return {c, list};
        };
        dg.addEventListener('click', async e => {
            const fg = e.target.closest('[data-epo-f]'); if (fg) { const list = [...faces, ...(here ? [here] : [])].filter(f => f.img), f = list[Number(fg.dataset.epoF)]; if (f) { f.off = !f.off; fg.classList.toggle('is-off', f.off); } return; }
            if (e.target.closest('[data-epo-here]')) { const im = needImage(api); if (!im) return; const box = dg.querySelector('[data-epo-herebox]'); box.hidden = false; box.innerHTML = '';
                const img = await loadImg(mediaUrl(im.media.filename)).catch(() => null); if (!img) return; const cv = shrink((() => { const c = blank(img.naturalWidth, img.naturalHeight); c.getContext('2d').drawImage(img, 0, 0); return c; })(), 600); cv.className = 'ep8-cv'; box.appendChild(cv);
                const fr = document.createElement('i'); fr.className = 'epo-box'; fr.hidden = true; box.appendChild(fr); let d0 = null;
                cv.addEventListener('pointerdown', ev => { ev.preventDefault(); cv.setPointerCapture?.(ev.pointerId); const b = cv.getBoundingClientRect(); d0 = [(ev.clientX - b.left) / b.width, (ev.clientY - b.top) / b.height]; });
                cv.addEventListener('pointermove', ev => { if (!d0) return; const b = cv.getBoundingClientRect(), x = Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width)), y = Math.max(0, Math.min(1, (ev.clientY - b.top) / b.height));
                    const f = {x: Math.min(d0[0], x), y: Math.min(d0[1], y), w: Math.abs(x - d0[0]), h: Math.abs(y - d0[1])}; fr.hidden = false; Object.assign(fr.style, {left: f.x * 100 + '%', top: f.y * 100 + '%', width: f.w * 100 + '%', height: f.h * 100 + '%'}); here = {...f, img, title: T('Photo de l’enquête'), year: Number(dg.querySelector('[data-epo-year]').value) || null}; });
                cv.addEventListener('pointerup', () => { d0 = null; if (here && here.w > 0.005 && here.h > 0.005) paint(); });
                return; }
            if (e.target.closest('[data-epo-png]')) { const s = sheet(); if (!s) return toast(T('Aucun visage à mettre sur la planche.'), 'error'); return download(await blobOf(s.c), `${safeName(person?.name || 'visages')}-ages.png`); }
            if (e.target.closest('[data-epo-layout]')) { const s = sheet(); if (!s) return toast(T('Aucun visage à mettre sur la planche.'), 'error'); return toLayoutFaces(s, person); }
            const kp = e.target.closest('[data-epo-keep]'); if (kp) { const t = dg.querySelector('[name=agenote]').value.trim(); if (!t) return toast(T('Écris d’abord ce que tu en conclus.'), 'error'); kp.disabled = true;
                await keep(api, {kind: 'gens', text: t, why: T('Comparé à {n} visage(s) identifié(s) de {name}, côte à côte', {n: faces.length, name: person?.name || '?'})}, dg); kp.disabled = false; }
        });
        if (first) load(first.id);
    }
    /** 📐 la planche dans l'atelier : chaque visage un cadre, chaque légende et le titre des blocs de texte */
    async function toLayoutFaces(s, person) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const pw = 297, ph = 210, mg = 12, cols = Math.min(6, s.list.length), cw = (pw - 2 * mg - (cols - 1) * 5) / cols, title = T('{name} à plusieurs âges', {name: person?.name || T('Visage')});
            const items = [K.textItem({x: mg, y: mg, w: pw - 2 * mg, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: T('Titre')})];
            s.list.forEach((f, i) => { const x = mg + (i % cols) * (cw + 5), y = mg + 20 + Math.floor(i / cols) * (cw + 20), c = blank(400, 400), g = c.getContext('2d');
                const side = Math.max(f.w * f.img.naturalWidth, f.h * f.img.naturalHeight) * 1.5, cx = (f.x + f.w / 2) * f.img.naturalWidth, cy = (f.y + f.h / 2) * f.img.naturalHeight; g.drawImage(f.img, cx - side / 2, cy - side / 2, side, side, 0, 0, 400, 400);
                items.push(K.shapeItem('frame', {x, y, w: cw, h: cw, src: c.toDataURL('image/jpeg', 0.9), srcName: f.title || '', fit: 'fill', fill: 'none', stroke: {c: 'none', w: 0}, name: `${f.year || '?'}`}));
                items.push(K.textItem({x, y: y + cw + 1, w: cw, h: 14, html: `<p data-ps="ps-caption">${esc(`${f.year || '?'} · ${f.year && person?.birth ? T('≈ {n} ans', {n: f.year - person.birth}) : T('âge inconnu')}`)}</p>`, name: T('Légende')})); });
            const df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
            await K.openEditor({id: 0, name: title, doc: {type: 'lcnda-mise-en-page', version: 1, title, page: {w: pw, h: ph, facing: false, margin: {t: mg, b: mg, i: mg, o: mg}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
                swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
                masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}}});
        } catch (err) { toast(err.message || String(err), 'error'); }
    }

    /* ═════════ 157. 📄 rapport PDF de l'enquête ═════════ */
    const SECTIONS = [['images', 'Les images'], ['layers', 'Avec mes calques (flèches, cadres, notes)'], ['conclusion', 'La conclusion'], ['clues', 'Les indices et leurs sources'], ['hyps', 'Les hypothèses'], ['links', 'Ce qui est relié (personnes, lieux)'], ['notes', 'Mes notes'], ['journal', 'Le journal de l’enquête']];
    /** les noms à masquer (vivants, fiches confidentielles) : ceux que l'enquête signale, et les liens marqués privés */
    const privNames = api => [...(api.inq.private_names || []), ...(api.inq.links || []).filter(l => l.private).map(l => String(l.label || '').replace(/\s*\(.*\)$/, ''))].filter(n => n && n.length >= 3);
    const masker = (api, on) => { const names = on ? privNames(api) : []; return t => names.reduce((s, n) => s.split(n).join(T('une personne vivante')), String(t ?? '')); };
    /** les pages du rapport (canvas A4 à 150 points par pouce) et les liens → [{cv, links}] */
    async function reportPages(api, opt) {
        const PW = 1240, PH = 1754, M = 100, pt = 595.28 / PW, hide = masker(api, opt.mask), inq = api.inq, pages = []; let cv, g, y, links;
        const font = (sz, b = false, it = false) => `${it ? 'italic ' : ''}${b ? 'bold ' : ''}${sz}px Georgia, "Times New Roman", serif`;
        const page = () => { cv = blank(PW, PH); g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH); g.fillStyle = '#111'; g.textBaseline = 'alphabetic'; y = M; links = []; pages.push({cv, links});
            g.font = font(16, false, true); g.fillStyle = '#666'; g.fillText(`${hide(inq.title)} — ${T('page {n}', {n: pages.length})}`, M, PH - 50); g.fillStyle = '#111'; };
        const need = h => { if (y + h > PH - M) page(); };
        const wrap = (t, w) => { const out = []; String(t).split('\n').forEach(par => { let line = ''; par.split(/\s+/).forEach(word => { const tst = line ? line + ' ' + word : word; if (g.measureText(tst).width > w && line) { out.push(line); line = word; } else line = tst; }); out.push(line); }); return out; };
        const text = (t, {sz = 22, b = false, it = false, color = '#111', indent = 0, gap = 8} = {}) => { g.font = font(sz, b, it); g.fillStyle = color; const lh = sz * 1.35; wrap(hide(t), PW - 2 * M - indent).forEach(l => { need(lh); y += lh; g.fillText(l, M + indent, y); }); y += gap; };
        const link = (url, label, indent = 0) => { if (!/^https?:\/\//i.test(url || '')) return; g.font = font(18); const lh = 26; need(lh); y += lh; const s = `↗ ${label || url}`.slice(0, 110); g.fillStyle = '#055dff'; g.fillText(s, M + indent, y); const w = g.measureText(s).width;
            g.fillRect(M + indent, y + 3, w, 1.5); links.push({x: (M + indent) * pt, y: (y - 20) * pt, w: w * pt, h: 26 * pt, url}); g.fillStyle = '#111'; };
        const h2 = t => { need(70); y += 26; text(t, {sz: 30, b: true, gap: 4}); g.fillRect(M, y, PW - 2 * M, 2); y += 14; };
        const CERT = k => T((api.CERT?.[k] || [k])[0] || '');
        page();
        text(T('Enquête : {t}', {t: inq.title}), {sz: 44, b: true, gap: 6});
        text(T('Rapport fait le {d} avec LCNDA, sur cet ordinateur.', {d: new Date().toLocaleDateString()}), {sz: 18, it: true, color: '#555'});
        const pr = api.privacy || {}; if (pr.reasons?.some?.(r => ['living', 'confidential'].includes(r)) || inq.is_private) text(`🔒 ${T('Document privé : il concerne une personne vivante ou une enquête confidentielle. À garder dans la famille, à ne pas publier.')}`, {sz: 20, b: true, color: '#a40000'});
        if (opt.images) for (const im of (api.images || []).slice(0, 40)) {
            if (!im.media || im.media.media_type !== 'image' || im.media.missing) continue;
            const blur = (im.faces || []).filter(f => f.private).map(f => ({...f, t: 'blur'}));
            let c; try { c = await api.composite(im, {layers: !!opt.layers, extraBlur: blur}); } catch (_) { continue; }
            const maxW = PW - 2 * M, maxH = 700, k = Math.min(maxW / c.width, maxH / c.height), w = c.width * k, h = c.height * k; need(h + 50); y += 10; g.drawImage(c, M + (maxW - w) / 2, y, w, h); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(M + (maxW - w) / 2, y, w, h); y += h;
            text(`${api.letterOf ? api.letterOf(im) + ' · ' : ''}${im.label || im.media.title || ''}${im.media.date_text ? ` (${im.media.date_text})` : ''}`, {sz: 18, it: true, color: '#444'});
        }
        const c0 = inq.conclusion || {};
        if (opt.conclusion) { h2(T('Ce que l’on pense')); if (c0.place) text(`🗺 ${c0.place.name || ''} — ${CERT(c0.place.certainty)}`); if (c0.date) text(`📅 ${c0.date.text || ''} — ${CERT(c0.date.certainty)}`); if (c0.text) text(c0.text); if (!c0.place && !c0.date && !c0.text) text(T('Pas encore de conclusion.'), {it: true, color: '#666'}); }
        const clues = (api.clues || []).filter(c => c.source !== 'visage' && !c.data?.who);
        if (opt.clues) { h2(T('Les indices ({n})', {n: clues.length}));
            clues.forEach(c => { text(`${c.num}. ${c.text}`, {sz: 22, b: true, gap: 2}); text([CERT(c.certainty), c.why].filter(Boolean).join(' · '), {sz: 18, color: '#444', indent: 30, gap: 2}); if (c.url) link(c.url, (() => { try { return new URL(c.url).hostname; } catch (_) { return c.url; } })(), 30); y += 8; }); }
        if (opt.hyps && (inq.hypotheses || []).length) { h2(T('Les hypothèses')); inq.hypotheses.forEach(h => text(`• ${h.label}${h.place?.name ? ` (${h.place.name})` : ''}${h.date_from ? ` ${h.date_from}${h.date_to && h.date_to !== h.date_from ? '–' + h.date_to : ''}` : ''}${h.note ? ` — ${h.note}` : ''}`)); }
        if (opt.links && (inq.links || []).length) { h2(T('Relié à')); inq.links.filter(l => !(opt.mask && (l.private || l.kind === 'event'))).forEach(l => text(`• ${l.label}`)); } // un événement peut être celui d'un vivant ou privé : tu quand on masque
        if (opt.notes && String(inq.notes || '').trim()) { h2(T('Mes notes')); text(inq.notes); }
        if (opt.journal && (inq.journal || []).length) { h2(T('Le journal de l’enquête')); inq.journal.slice(0, 60).forEach(j => text(`${window.LCNDA_UI?.whenText?.(j.created_at) || String(j.created_at || '')} — ${j.what}${j.result ? ` : ${j.result}` : ''}`, {sz: 18})); }
        const urls = [...new Set(clues.map(c => c.url).filter(u => /^https?:\/\//i.test(u || '')))];
        if (opt.clues && urls.length) { h2(T('Les sources')); urls.forEach(u => link(u, u)); }
        return pages;
    }
    async function pdfReport(api) {
        const P = pref('pdf'), on = k => (P[k] == null ? !['journal', 'notes'].includes(k) : !!P[k]), forced = ro(api);
        const dg = dlgOpen({eyebrow: T('📄 RAPPORT PDF'), title: T('Le rapport PDF de l’enquête'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Tout le dossier en PDF : les images, la conclusion, chaque indice avec sa certitude et sa source ↗ (cliquable dans le PDF). Fabriqué sur l’ordinateur. « 📋 Rapport pour un expert » reste là pour un dossier court à envoyer.'))}</p>
                <div class="epo-checks">${SECTIONS.map(([k, l]) => `<label class="ep8-check"><input type="checkbox" data-epo-sec="${k}"${on(k) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}
                    <label class="ep8-check"><input type="checkbox" data-epo-mask checked${forced ? ' disabled' : ''}> ${esc(T('Masquer les noms des personnes vivantes et confidentielles (leurs visages sont toujours floutés)'))}</label></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-epo-prev>👁 ${esc(T('Aperçu'))}</button><button type="button" class="button small" data-epo-pdf>⤓ ${esc(T('Télécharger le PDF'))}</button><button type="button" class="button small secondary" data-epo-layout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div>
                <div class="epo-pages" data-epo-pages></div>`, onSubmit: () => true});
        if (!dg) return;
        const opt = () => { const o = {mask: forced || dg.querySelector('[data-epo-mask]').checked}; SECTIONS.forEach(([k]) => { o[k] = dg.querySelector(`[data-epo-sec="${k}"]`).checked; }); setPref('pdf', Object.fromEntries(SECTIONS.map(([k]) => [k, o[k]]))); return o; };
        const preview = async () => { const host = dg.querySelector('[data-epo-pages]'); host.innerHTML = UI().spinner ? UI().spinner(T('Préparation…')) : ''; const pages = await reportPages(api, opt()); host.innerHTML = ''; pages.forEach(p => { const t = shrink(p.cv, 260); t.className = 'epo-page'; host.appendChild(t); }); return pages; };
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-epo-prev]')) return preview();
            const b = e.target.closest('[data-epo-pdf]'); if (b) { b.disabled = true;
                try { const pages = await preview(), ttl = masker(api, opt().mask)(api.inq.title), list = []; for (const p of pages) { const bl = await blobOf(p.cv, 'image/jpeg', 0.88); list.push({jpeg: new Uint8Array(await bl.arrayBuffer()), imgW: p.cv.width, imgH: p.cv.height, w: 595.28, h: 841.89, links: p.links}); }
                    download(new Blob([E().makePdf(list, {title: ttl})], {type: 'application/pdf'}), `${safeName(ttl)}-rapport.pdf`); if (!ro(api)) api.post('log_export', {id: api.inq.id, what: 'rapport_pdf'}).catch(() => {}); }
                catch (err) { toast(err.message, 'error'); } b.disabled = false; return; }
            if (e.target.closest('[data-epo-layout]')) return toLayoutReport(api, opt());
        });
        preview();
    }
    /** 📐 le rapport dans l'atelier : titre, images en cadres, indices et sources en blocs de texte modifiables */
    async function toLayoutReport(api, o) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const hide = masker(api, o.mask), pw = 210, ph = 297, mg = 15, w = pw - 2 * mg, title = hide(T('Enquête : {t}', {t: api.inq.title})), pages = [];
            let items = [K.textItem({x: mg, y: mg, w, h: 16, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: T('Titre')})], y = mg + 20;
            const flush = () => { pages.push({id: 'p' + (pages.length + 1), master: 'B', items}); items = []; y = mg; };
            if (o.images) for (const im of (api.images || []).filter(i => i.media?.media_type === 'image' && !i.media.missing).slice(0, 8)) {
                const c = shrink(await api.composite(im, {layers: !!o.layers, extraBlur: (im.faces || []).filter(f => f.private).map(f => ({...f, t: 'blur'}))}), 1600), h = Math.min(150, w * c.height / c.width);
                if (y + h + 12 > ph - mg) flush(); items.push(K.shapeItem('frame', {x: mg, y, w, h, src: c.toDataURL('image/jpeg', 0.88), srcName: hide(im.media.title || ''), fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: hide(im.media.title || '') || T('Image')}));
                items.push(K.textItem({x: mg, y: y + h + 1, w, h: 8, html: `<p data-ps="ps-caption">${esc(hide(im.label || im.media.title || ''))}</p>`, name: T('Légende')})); y += h + 12; }
            const clues = (api.clues || []).filter(c => c.source !== 'visage' && !c.data?.who), CERT = k => T((api.CERT?.[k] || [k])[0] || '');
            const paras = [];
            if (o.conclusion) { const c0 = api.inq.conclusion || {}; paras.push(`<p data-ps="ps-h2">${esc(T('Ce que l’on pense'))}</p>`, c0.place ? `<p data-ps="ps-body">🗺 ${esc(hide(c0.place.name || ''))} — ${esc(CERT(c0.place.certainty))}</p>` : '', c0.date ? `<p data-ps="ps-body">📅 ${esc(c0.date.text || '')} — ${esc(CERT(c0.date.certainty))}</p>` : ''); }
            if (o.clues) { paras.push(`<p data-ps="ps-h2">${esc(T('Les indices ({n})', {n: clues.length}))}</p>`); clues.forEach(c => paras.push(`<p data-ps="ps-body"><b>${c.num}.</b> ${esc(hide(c.text))} — ${esc(CERT(c.certainty))}${c.why ? ` · ${esc(hide(c.why))}` : ''}${/^https?:\/\//i.test(c.url || '') ? ` ↗ ${esc(c.url)}` : ''}</p>`)); }
            const chunks = []; for (let i = 0; i < paras.filter(Boolean).length; i += 18) chunks.push(paras.filter(Boolean).slice(i, i + 18).join(''));
            chunks.forEach(html => { if (y > ph - mg - 60) flush(); items.push(K.textItem({x: mg, y, w, h: ph - mg - y, html, name: T('Texte')})); flush(); });
            if (items.length) flush();
            const df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
            await K.openEditor({id: 0, name: title, doc: {type: 'lcnda-mise-en-page', version: 1, title, page: {w: pw, h: ph, facing: false, margin: {t: mg, b: mg, i: mg, o: mg}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
                swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
                masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages, uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}}});
        } catch (err) { toast(err.message || String(err), 'error'); }
    }

    /* ═════════ la grille, les questions, l'aiguillage ═════════ */
    const AIDES = [
        ['🔬 Regarder de plus près', [['retouche3b', '🕵', 'Repérer une retouche (ELA)'], ['histo3b', '📊', 'Histogramme RVB et niveaux'], ['deflou3b', '🔍', 'Déflouter un détail']]],
        ['👪 Qui, et dans quel ordre', [['ages3b', '👤', 'Un visage à plusieurs âges']]],
        ['🧠 Faire le point', [['pdf3b', '📄', 'Rapport PDF de l’enquête']]]];
    const OPEN = {retouche3b: retouche, histo3b: histo, deflou3b: deflou, ages3b: ages, pdf3b: pdfReport};
    const READONLY = Object.keys(OPEN);
    function stepButtons(k, mk) {
        const b = (key, label) => mk(`data-ep-aide="${key}"`, label), row = list => `<div class="ep-row ep-plusrow">${list.join('')}</div>`;
        return {support: row([b('retouche3b', T('🕵 Repérer une retouche (ELA)')), b('histo3b', T('📊 Histogramme RVB et niveaux'))]),
            texte: row([b('deflou3b', T('🔍 Déflouter un détail'))]),
            gens: row([b('ages3b', T('👤 Un visage à plusieurs âges'))]),
            conclusion: row([b('pdf3b', T('📄 Rapport PDF de l’enquête'))])}[k] || '';
    }
    function install() {
        const P = ext.enquetePhotoPlus; if (!P) return false; if (P._outils3b) return true; P._outils3b = true;
        P.AIDES.push(...AIDES); (P.READONLY = P.READONLY || []).push(...READONLY);
        const has0 = P.has, open0 = P.open, step0 = P.stepButtons;
        P.has = k => Object.prototype.hasOwnProperty.call(OPEN, k) || has0(k);
        P.open = (k, api) => (OPEN[k] ? OPEN[k](api) : open0(k, api));
        P.stepButtons = (k, mk) => (step0 ? step0(k, mk) : '') + stepButtons(k, mk);
        ensureCss(); return true;
    }
    function ensureCss() {
        if (document.getElementById('epo-css')) return;
        const st = document.createElement('style'); st.id = 'epo-css'; st.textContent = `
.epo-dlg .epo-grow{flex:1 1 220px;display:flex;flex-direction:column;gap:4px}.epo-dlg .epo-grow input{width:100%}
.epo-limits{border:2px solid var(--ink,#111);padding:8px 12px;margin:8px 0;background:var(--blue-soft,#eef3ff)}.epo-limits ul{margin:6px 0 0;padding-left:18px}
.epo-cv{max-width:100%;border:1px solid var(--ink,#111)}.epo-found{margin:6px 0;padding-left:18px}.epo-found li{margin:2px 0}
.epo-hist{width:100%;height:160px;border:1px solid var(--ink,#111)}.epo-tbl{border-collapse:collapse;font-size:12px;margin-top:6px}.epo-tbl th,.epo-tbl td{border:1px solid var(--line,#ccc);padding:2px 6px;text-align:left}
.epo-stage,.epo-here{position:relative;display:inline-block;max-width:100%;touch-action:none}.epo-stage canvas,.epo-here canvas{display:block;max-width:100%;cursor:crosshair}
.epo-box{position:absolute;border:2px solid #055dff;box-shadow:0 0 0 1px #fff;pointer-events:none;background:rgba(5,93,255,.12)}
.epo-ba{display:flex;flex-wrap:wrap;gap:8px}.epo-ba canvas{max-width:calc(50% - 4px);height:auto;image-rendering:auto}
.epo-faces{display:flex;flex-wrap:wrap;gap:12px;margin:10px 0}.epo-face{margin:0;width:var(--epo-s,150px);max-width:100%;cursor:pointer}.epo-face canvas{width:100%;height:auto;display:block;border:2px solid var(--ink,#111);box-shadow:4px 4px 0 var(--blue,#055dff)}
.epo-face.is-off{opacity:.35}.epo-face figcaption{font-size:12px;margin-top:4px}
.epo-col{display:inline-flex;flex-direction:column;gap:4px}
.epo-checks{display:flex;flex-direction:column;gap:6px;margin:8px 0}
.epo-pages{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}.epo-page{border:1px solid var(--ink,#111);box-shadow:4px 4px 0 var(--blue,#055dff);max-width:calc(50% - 10px);height:auto}`;
        document.head.appendChild(st);
    }
    ext.enquetePhotoOutils3b = {AIDES, OPEN, READONLY, install, reportPages, privNames};
    if (!install()) setTimeout(install, 0);
})();
