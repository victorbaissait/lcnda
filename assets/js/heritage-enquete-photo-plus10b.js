/* LCNDA — 🔎 Enquête photo : vague 10 b, cinq aides de plus. Chargé après heritage-enquete-photo-plus9.js ; s'ajoute à la grille des
 * aides — chacune DANS le groupe qui lui va (même nom de groupe : heritage-enquete-photo-aides.js les range ensemble) — et aux boutons
 * des questions guidées (ext.enquetePhotoPlus). Calculs : app-enquete-photo-core10b.js. Serveur : lib/enquete_photo_plus10b.php
 * (GET ep&op=p10b_numbers, p10b_conservation ; POST ep_write op=p10b_batch, p10b_batch_undo). Essai : tests/test-enquete-photo-plus10b.js.
 *  📷 Lire la photo elle-même : 🔢 les numéros du photographe (numéro de cliché ou de commande → date estimée entre deux photos datées
 *     du même studio, avec prudence) · 🪞 les reflets (existait déjà : découper, agrandir, retourner, contraste ; ici en plus la zone
 *     choisie par ses 4 coins et redressée, et gardée comme NOUVELLE image — l'originale ne change pas) · 🗃 l'état de l'original
 *     (fiche de conservation gardée avec l'enquête, conseils de rangement sourcés, « à numériser en premier » sur toutes les enquêtes) ;
 *  🧠 Mieux raisonner : 📊 la courbe des dates (chaque indice pèse selon sa certitude ; chaque bosse expliquée ; ⤓ PNG) ;
 *  📒 Albums, lieux et familles : 📦 enquêter sur une boîte entière (un même indice sur plusieurs photos et enquêtes ; ↶ tout le lot).
 * Chaque aide : un indice « Supposé » par défaut (↶ Annuler) ; en consultation et pour un invité, tout se lit, rien ne s'écrit.
 * Rien ne part sur Internet : seulement des liens ↗ qu'on clique soi-même ; jamais de visage analysé (les visages repérés sont floutés
 * dans le reflet) ; jamais de recherche de personne.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, C = () => window.LCNDA_EP_CORE, K = () => window.LCNDA_EP_CORE10B;
    const T = (s, v) => { if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number.isInteger(x) && x >= 1000 && x <= 2200 ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const empty = (t, icon = '🔍') => (A().empty ? A().empty(t, {icon}) : `<p class="empty-line">${esc(t)}</p>`);
    const dlgOpen = o => { const d = ext.openDialog?.(o); d?.classList.add('ep8-dlg', 'ep9-dlg', 'ep10b-dlg'); return d; };
    const seg = (label, items, cls = '') => (UI().segmented ? UI().segmented({label, cls, items}) : `<span class="ep8-seg ${cls}">${items.map(i => `<button type="button" class="button small secondary${i.on ? ' is-active' : ''}" ${i.attrs}>${i.html}</button>`).join('')}</span>`);
    const segPick = b => (UI().segPick ? UI().segPick(b) : b.parentElement?.querySelectorAll('button').forEach(x => x.classList.toggle('is-active', x === b)));
    const src = (u, n) => (u ? `<a class="ep9-src" href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(n || T('Source'))}</a>` : '');
    const CERTS = [['proven', 'Prouvé'], ['probable', 'Probable'], ['supposed', 'Supposé']];
    const certSeg = (on = 'supposed') => `<div class="ep8-cert"><span class="pk-lab">${esc(T('Certitude'))}</span>${seg(T('Certitude'), CERTS.map(([k, l]) => ({on: k === on, attrs: `data-p10c="${k}"`, html: esc(T(l))})))}<input type="hidden" name="p10c" value="${on}"></div>`;
    const bindCert = dg => dg.addEventListener('click', e => { const b = e.target.closest('[data-p10c]'); if (!b) return; segPick(b); const h = dg.querySelector('[name=p10c]'); if (h) h.value = b.dataset.p10c; });
    const certOf = dg => dg.querySelector('[name=p10c]')?.value || 'supposed';
    const download = (blob, name) => { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: name}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const safeName = s => (A().safeExportFilename ? A().safeExportFilename(s) : String(s || 'enquete').replace(/[^\w-]+/g, '-'));
    const blobOf = cv => new Promise(r => cv.toBlob(r, 'image/png'));
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const ro = api => api.ro || kiosk() || !!window.LCNDA_GUEST;
    const settings = api => api.inq.settings || {};
    const roNote = () => `<p class="muted"><small>🔒 ${esc(T('Mode consultation : rien ne peut être modifié.'))}</small></p>`;
    const yearRange = (a, b) => (a == null && b == null ? '?' : a === b || b == null ? (b == null ? T('pas avant {y}', {y: a}) : String(a)) : a == null ? T('pas après {y}', {y: b}) : `${a}–${b}`);
    const W = p => `https://fr.wikipedia.org/wiki/${p}`;
    async function saveSettings(api, patch) {
        if (ro(api)) return false;
        const s = {...(api.inq.settings || {}), ...patch}; api.inq.settings = s;
        try { await api.post('update', {id: api.inq.id, settings: s}); return true; } catch (e) { toast(e.message, 'error'); return false; }
    }
    /** un indice (« Supposé » par défaut, ↶ par l'enquête) */
    async function keep(api, o, dg = null) { if (ro(api)) return null; return api.addClue({certainty: dg ? certOf(dg) : 'supposed', ...o}); }
    /** une nouvelle image dans l'enquête (copie : l'originale ne change pas) ; ↶ la retire */
    async function addImageCopy(api, cv, {mediaId = 0, title = ''} = {}) {
        if (ro(api)) return null;
        if (!ext.rtUploadCopy) { toast(T('L’ajout d’image n’est pas prêt.'), 'error'); return null; }
        try {
            const r = await ext.rtUploadCopy(await blobOf(cv), {mediaId, title}); const mid = Number(r?.media_id || r?.id) || 0; if (!mid) throw new Error(T('Copie impossible.'));
            await api.post('add_images', {id: api.inq.id, media_ids: [mid]}); await api.reload();
            undoToast(T('Nouvelle image ajoutée à l’enquête'), {undo: async () => { const im = api.images.find(i => Number(i.media_id) === mid); if (im) { await api.post('remove_image', {image_id: im.id}); await api.reload(); } }});
            return mid;
        } catch (e) { toast(e.message, 'error'); return null; }
    }
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

    /* ═════════ 7. 🔢 les numéros du photographe ═════════ */
    /** le studio déjà noté dans l'enquête (un indice « photographe », ou la conclusion) */
    function studioOf(api) {
        const c = [...(api.clues || [])].reverse().find(x => x.certainty !== 'refuted' && typeof x.data?.photographer === 'string' && x.data.photographer.trim());
        return c?.data.photographer || api.inq.conclusion?.photographer || '';
    }
    async function numbers(api) {
        let res = {points: [], studios: []};
        try { res = await api.get('p10b_numbers', {}); } catch (e) { toast(e.message, 'error'); }
        const st0 = studioOf(api), dl = `p10bst${Math.random().toString(36).slice(2, 8)}`;
        const dg = dlgOpen({eyebrow: T('🔢 NUMÉROS DU PHOTOGRAPHE'), title: T('Le numéro du cliché ou de la commande'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Beaucoup de studios numérotaient leurs clichés à la suite (« N° 4521 » au dos, sur le carton ou dans un coin du recto) pour retrouver le négatif. Comparé aux photos du même studio déjà datées dans l’app, le numéro place la photo entre deux dates.'))} ${src(W('Négatif_(photographie)'), 'Wikipédia')}</p>
                <div class="ep8-xrow"><label>${esc(T('Studio (photographe)'))}<input name="studio" list="${dl}" maxlength="120" value="${esc(st0)}" placeholder="Phot. J. LACOMBE"></label><datalist id="${dl}">${(res.studios || []).map(s => `<option value="${esc(s)}"></option>`).join('')}</datalist>
                    <label>${esc(T('Numéro lu'))}<input name="negnum" inputmode="numeric" maxlength="20" placeholder="4521"></label>
                    ${seg(T('Où'), [['dos', T('Au dos')], ['recto', T('Sur le devant')]].map(([k, l], i) => ({on: !i, attrs: `data-p10side="${k}"`, html: esc(l)})))}</div>
                <div class="ep8-out" data-p10nout aria-live="polite"></div>
                <p class="ui-notice">⚠️ ${esc(T('Une estimation, pas une preuve : un studio numérote au rythme des commandes, peut recommencer à 1 ou changer de mains. On ne prolonge jamais au-delà du premier et du dernier numéro connus.'))} ${src(W('Interpolation_linéaire'), 'Wikipédia')}</p>
                ${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small" data-p10nkeep>＋ ${esc(T('Indice (date estimée)'))}</button><button type="button" class="button small secondary" data-p10nonly>＋ ${esc(T('Seulement le numéro (servira aux autres photos)'))}</button></div>${certSeg()}`}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let side = 'dos', r = null, pts = [];
        const cur = () => ({studio: dg.querySelector('[name=studio]').value.trim(), n: K().parseNegNum(dg.querySelector('[name=negnum]').value)});
        const calc = () => {
            const {studio, n} = cur(), f = fold(studio); pts = (res.points || []).filter(p => f && fold(p.studio) === f); r = K().numberDate(pts, n);
            const out = dg.querySelector('[data-p10nout]'), y = p => yearRange(p.from, p.to);
            const head = !f ? `<p>${esc(T('Écris le nom du studio tel qu’il est imprimé.'))}</p>`
                : !pts.length ? `<p>${esc(T('Aucune autre photo datée de ce studio avec un numéro : note celui-ci, il servira aux suivantes.'))}</p>`
                    : n == null ? `<p>${esc(T('Écris le numéro lu.'))}</p>`
                        : r.mode === 'exact' ? `<p><b>${esc(T('Même numéro que « {t} » : {y}.', {t: r.lo.title, y: y(r.lo)}))}</b></p>`
                            : r.mode === 'between' ? `<p><b>${esc(T('Entre le n° {a} ({ya}) et le n° {b} ({yb}) : vers {y}, sans doute entre {f} et {t}.', {a: r.lo.num, ya: y(r.lo), b: r.hi.num, yb: y(r.hi), y: r.est, f: r.from, t: r.to}))}</b></p>`
                                : r.mode === 'after' ? `<p><b>${esc(T('Plus grand que le n° {a} ({ya}) : pas avant {f}.', {a: r.lo.num, ya: y(r.lo), f: r.from}))}</b></p>`
                                    : `<p><b>${esc(T('Plus petit que le n° {b} ({yb}) : pas après {t}.', {b: r.hi.num, yb: y(r.hi), t: r.to}))}</b></p>`;
            out.innerHTML = head
                + (pts.length ? `<ul class="ep9-list" data-p10npts>${r.points.map(p => `<li class="${r.lo === p || r.hi === p ? 'is-in' : ''}"><span><b>n° ${esc(p.num)}</b> · ${esc(y(p))} <small class="muted">${esc(p.title)} · ${esc(p.why === 'conclusion' ? T('date de la conclusion') : T('fenêtre des indices'))}</small></span></li>`).join('')}</ul>` : '')
                + (r.rate ? `<p class="muted"><small>${esc(T('Environ {n} clichés par an chez ce studio.', {n: r.rate}))}</small></p>` : '')
                + (r.issues.length ? `<p class="ui-notice">⚠️ ${esc(T('Les numéros ne suivent pas toujours les dates (n° {a} → n° {b}) : prudence.', {a: r.issues[0][0].num, b: r.issues[0][1].num}))}</p>` : '');
        };
        dg.addEventListener('input', e => { if (e.target.closest('[name=studio],[name=negnum]')) calc(); });
        dg.addEventListener('click', async e => {
            const s = e.target.closest('[data-p10side]'); if (s) { segPick(s); side = s.dataset.p10side; return; }
            if (ro(api)) return;
            const est = e.target.closest('[data-p10nkeep]'), only = e.target.closest('[data-p10nonly]'); if (!est && !only) return;
            const {studio, n} = cur(); if (!studio || n == null) return toast(T('Écris le studio et le numéro lu.'), 'error');
            const sideTxt = side === 'dos' ? T('au dos') : T('sur le devant');
            if (only || !r || r.mode === 'none') { (only || est).disabled = true; await keep(api, {kind: 'dos', text: T('N° {n} du studio {s} ({w})', {n, s: studio, w: sideTxt}), why: T('Numéro lu sur la photo'), data: {photographer: studio, negnum: n, negside: side}}, dg); return; }
            const txt = r.mode === 'between' ? T('vers {y} (entre {f} et {t})', {y: r.est, f: r.from, t: r.to}) : yearRange(r.from, r.to);
            est.disabled = true;
            await keep(api, {kind: 'dos', text: T('N° {n} du studio {s} : {d}', {n, s: studio, d: txt}), date_from: r.from, date_to: r.to, url: W('Interpolation_linéaire'),
                why: T('Comparé à {k} photo(s) datée(s) du même studio', {k: pts.length}), data: {photographer: studio, negnum: n, negside: side, negnum_est: true, ref: pts.map(p => p.inquiry_id)}}, dg);
        });
        calc();
    }

    /* ═════════ 8. 🪞 les reflets, redressés (existait déjà : découper, agrandir, retourner) ═════════ */
    async function reflets(api) {
        const im = api.img;
        if (!im?.media || im.media.media_type !== 'image' || im.media.missing) return toast(T('Choisis d’abord une image de l’enquête.'), 'error');
        const dg = dlgOpen({eyebrow: T('🪞 REFLETS'), title: T('Le reflet, redressé et retourné'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une vitrine, une vitre, un miroir : glisse les 4 coins sur la zone. Elle est redressée (comme vue de face), retournée et plus contrastée : on voit ce qu’il y avait derrière le photographe. Rien n’est inventé, l’originale ne change pas, les visages repérés restent floutés.'))}</p>
                <div class="ep8-two"><figure><figcaption>${esc(T('La zone (4 coins)'))}</figcaption><div class="ep10b-stage" data-p10stage style="position:relative;max-width:100%;touch-action:none">${UI().spinner ? UI().spinner(T('Recherche…')) : ''}</div></figure>
                    <figure><figcaption>${esc(T('Redressée'))}</figcaption><canvas class="ep8-cv" data-p10rout width="10" height="10"></canvas></figure></div>
                <div class="ep8-xrow"><label class="ep8-check"><input type="checkbox" data-p10flip checked> ${esc(T('Retourner (un reflet est à l’envers)'))}</label>
                    <label class="ep8-sl">${esc(T('Contraste'))}<input type="range" min="60" max="300" value="140" data-p10ct></label>
                    <label>${esc(T('Agrandir'))}<select data-p10zoom><option value="1">×1</option><option value="2" selected>×2</option><option value="3">×3</option></select></label></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-p10rpng>⤓ ${esc(T('Enregistrer en PNG'))}</button>${ro(api) ? '' : `<button type="button" class="button small" data-p10radd>＋ ${esc(T('Nouvelle image dans l’enquête'))}</button>`}</div>
                ${ro(api) ? roNote() : `<div class="ep8-xrow"><label>${esc(T('Ce qu’on y voit'))}<input name="rnote" maxlength="300" placeholder="${esc(T('une église, une rue, le photographe et son appareil…'))}"></label><button type="button" class="button small" data-p10rkeep>＋ ${esc(T('Indice'))}</button></div>${certSeg()}`}
                <p class="muted"><small>${src(W('Homographie'), T('Redresser : homographie'))} ${src(W('Réflexion_spéculaire'), T('Reflet'))}</small></p>`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        const faces = (im.faces || []).map(f => ({...f, t: 'blur'})); // jamais analysés : seulement floutés
        let base; try { base = await api.composite(im, {layers: false, extraBlur: faces}); } catch (e) { dg.querySelector('[data-p10stage]').innerHTML = empty(e.message, '🪞'); return; }
        const k0 = Math.min(1, 900 / Math.max(base.width, base.height)), sc = document.createElement('canvas'); sc.width = Math.max(1, Math.round(base.width * k0)); sc.height = Math.max(1, Math.round(base.height * k0)); sc.getContext('2d').drawImage(base, 0, 0, sc.width, sc.height);
        const px = sc.getContext('2d').getImageData(0, 0, sc.width, sc.height).data, Wd = sc.width, Hd = sc.height;
        const crop = (api.layersOf(im).find(l => l.id === 'crops')?.shapes || []).slice(-1)[0];
        const r0 = crop ? {x: Math.min(crop.x, crop.x + crop.w), y: Math.min(crop.y, crop.y + crop.h), w: Math.abs(crop.w), h: Math.abs(crop.h)} : {x: 0.3, y: 0.3, w: 0.4, h: 0.4};
        let quad = [[r0.x, r0.y], [r0.x + r0.w, r0.y], [r0.x + r0.w, r0.y + r0.h], [r0.x, r0.y + r0.h]].map(([x, y]) => [x * Wd, y * Hd]);
        const stage = dg.querySelector('[data-p10stage]'); sc.className = 'ep8-cv'; sc.style.width = '100%'; sc.style.display = 'block';
        const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${Wd} ${Hd}`); svg.setAttribute('aria-label', T('La zone (4 coins)'));
        Object.assign(svg.style, {position: 'absolute', inset: '0', width: '100%', height: '100%'});
        const u = Math.max(Wd, Hd) / 90;
        svg.innerHTML = `<polygon data-p10poly fill="rgba(5,93,255,.15)" stroke="#055dff" stroke-width="${u / 3}"></polygon>${[0, 1, 2, 3].map(i => `<circle data-p10h="${i}" r="${u}" fill="#fff" stroke="#055dff" stroke-width="${u / 3}" style="cursor:grab"></circle>`).join('')}`;
        stage.innerHTML = ''; stage.append(sc, svg);
        const out = dg.querySelector('[data-p10rout]');
        const draw = () => {
            svg.querySelector('[data-p10poly]').setAttribute('points', quad.map(p => p.join(',')).join(' '));
            quad.forEach((p, i) => { const c = svg.querySelector(`[data-p10h="${i}"]`); c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); });
            const z = Number(dg.querySelector('[data-p10zoom]').value) || 1, s = K().quadSize(quad), k = Math.min(z, 1200 / Math.max(s.w, s.h)), ow = Math.max(1, Math.round(s.w * k)), oh = Math.max(1, Math.round(s.h * k));
            const res = K().warpQuad(px, Wd, Hd, quad, ow, oh, {flip: dg.querySelector('[data-p10flip]').checked, contrast: Number(dg.querySelector('[data-p10ct]').value) / 100});
            out.width = ow; out.height = oh; out.getContext('2d').putImageData(new ImageData(res, ow, oh), 0, 0); out.dataset.done = '1';
        };
        let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
        let drag = -1;
        const at = e => { const b = svg.getBoundingClientRect(); return [Math.max(0, Math.min(Wd, (e.clientX - b.left) / b.width * Wd)), Math.max(0, Math.min(Hd, (e.clientY - b.top) / b.height * Hd))]; };
        svg.addEventListener('pointerdown', e => { const h = e.target.closest('[data-p10h]'); if (!h) return; drag = Number(h.dataset.p10h); svg.setPointerCapture?.(e.pointerId); e.preventDefault(); });
        svg.addEventListener('pointermove', e => { if (drag < 0) return; quad[drag] = at(e); later(); });
        svg.addEventListener('pointerup', () => { drag = -1; });
        dg.addEventListener('input', e => { if (e.target.closest('[data-p10ct],[data-p10flip],[data-p10zoom]')) later(); });
        dg.addEventListener('change', e => { if (e.target.closest('[data-p10flip],[data-p10zoom]')) later(); });
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p10rpng]')) { const b = await blobOf(out); if (b) download(b, `${safeName(api.inq.title)}-reflet.png`); return; }
            if (ro(api)) return;
            const add = e.target.closest('[data-p10radd]'); if (add) { add.disabled = true; await addImageCopy(api, out, {mediaId: im.media_id, title: T('Reflet redressé — {t}', {t: im.media?.title || api.inq.title})}); add.disabled = false; return; }
            const kp = e.target.closest('[data-p10rkeep]'); if (!kp) return; const note = dg.querySelector('[name=rnote]').value.trim(); kp.disabled = true;
            await keep(api, {kind: 'lieu', text: T('Dans le reflet : {t}', {t: note || T('ce qu’il y avait derrière le photographe')}), why: T('Zone redressée et retournée (une copie)'),
                data: {reflet: {quad: quad.map(([x, y]) => [Math.round(x / Wd * 1000) / 1000, Math.round(y / Hd * 1000) / 1000])}}}, dg);
        });
        draw();
        ext.enquetePhotoPlus10b._quad = q => { if (q) { quad = q.map(([x, y]) => [x * Wd, y * Hd]); draw(); } return quad.map(([x, y]) => [x / Wd, y / Hd]); }; // pour l'essai
    }

    /* ═════════ 9. 📊 la courbe des dates ═════════ */
    const CERT_L = {proven: 'Prouvé', probable: 'Probable', supposed: 'Supposé'};
    const clueRef = c => `n° ${c.num ?? '?'} « ${String(c.text || '').slice(0, 60)} » (${T(CERT_L[c.certainty] || 'Supposé')})`;
    function paintCurve(cv, r, win, {hover = null} = {}) {
        const g = cv.getContext('2d'), Wc = cv.width, Hc = cv.height, cs = getComputedStyle(cv.closest('dialog') || document.body);
        const ink = cs.color || '#111', bg = cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : '#fff';
        const L = 44, R = 12, Tp = 14, B = 30, pw = Wc - L - R, ph = Hc - Tp - B, n = r.years.length;
        const X = y => L + (n <= 1 ? pw / 2 : (y - r.min) / (r.max - r.min) * pw), Y = s => Tp + ph - s * ph;
        g.fillStyle = bg; g.fillRect(0, 0, Wc, Hc);
        if (win && (win.from != null || win.to != null)) { const a = X(Math.max(r.min, win.from ?? r.min)), b = X(Math.min(r.max, win.to ?? r.max)); g.fillStyle = 'rgba(128,128,128,.18)'; g.fillRect(Math.min(a, b) - 1, Tp, Math.abs(b - a) + 2, ph); }
        g.strokeStyle = 'rgba(128,128,128,.35)'; g.lineWidth = 1; g.font = '11px system-ui, sans-serif'; g.fillStyle = ink;
        [0, 0.5, 1].forEach(s => { g.beginPath(); g.moveTo(L, Y(s)); g.lineTo(L + pw, Y(s)); g.stroke(); g.textAlign = 'right'; g.fillText(`${Math.round(s * 100)} %`, L - 6, Y(s) + 4); });
        const span = r.max - r.min, step = span > 120 ? 20 : span > 50 ? 10 : span > 20 ? 5 : span > 8 ? 2 : 1; g.textAlign = 'center';
        for (let y = Math.ceil(r.min / step) * step; y <= r.max; y += step) g.fillText(String(y), X(y), Hc - 10);
        g.beginPath(); g.moveTo(X(r.min), Y(0)); r.years.forEach(p => g.lineTo(X(p.y), Y(p.s))); g.lineTo(X(r.max), Y(0)); g.closePath(); g.fillStyle = 'rgba(5,93,255,.22)'; g.fill();
        g.beginPath(); r.years.forEach((p, i) => (i ? g.lineTo(X(p.y), Y(p.s)) : g.moveTo(X(p.y), Y(p.s)))); g.strokeStyle = '#055dff'; g.lineWidth = 2; g.stroke();
        if (hover) { g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); g.moveTo(X(hover.y), Tp); g.lineTo(X(hover.y), Tp + ph); g.stroke(); g.beginPath(); g.arc(X(hover.y), Y(hover.s), 4, 0, Math.PI * 2); g.fillStyle = '#055dff'; g.fill(); }
        return {X, L, pw};
    }
    function curve(api) {
        const clues = api.clues || [], r = K().dateCurve(clues), win = C()?.dateWindow ? C().dateWindow(clues.filter(c => !c.data?.curve)) : null;
        const B = r.bumps.slice(0, 6);
        const dg = dlgOpen({eyebrow: T('📊 COURBE DES DATES'), title: T('Les années les plus probables'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('La fenêtre stricte (en gris) ne garde que les années permises par tous les indices. La courbe, elle, fait voter chaque indice daté pour les années qu’il permet : Prouvé compte 3, Probable 2, Supposé 1. Une année exclue par un indice « Prouvé » tombe à zéro.'))} ${src(W('Estimation_par_noyau'), 'Wikipédia')}</p>
                ${!r.years.length ? empty(T('Aucun indice daté pour l’instant : ajoute des « pas avant » ou « pas après ».'), '📊') : `
                <div style="position:relative"><canvas class="ep8-cv" data-p10cv width="720" height="260" role="img" aria-label="${esc(T('Courbe des années les plus probables'))}" style="width:100%"></canvas>
                    <div class="ep8-out" data-p10tip hidden style="position:absolute;top:4px;right:4px;pointer-events:none;font-size:13px"></div></div>
                <p class="muted"><small>▮ ${esc(T('gris : la fenêtre stricte'))} · ━ ${esc(T('bleu : la part des voix'))}${win?.conflict ? ` · ⚠️ ${esc(T('les indices se contredisent : la fenêtre stricte est vide'))}` : ''}</small></p>
                <ol class="ep9-list" data-p10bumps>${B.map((b, i) => `<li class="${i ? '' : 'is-in'}"><span><b>${esc(T('Bosse {a}', {a: b.from === b.to ? String(b.from) : `${b.from}–${b.to}`}))}</b> · ${esc(T('{p} % des voix', {p: Math.round(b.s * 100)}))}<br>
                    <small>${esc(T('D’accord : {l}', {l: b.ok.map(clueRef).join(' · ') || '—'}))}</small><br><small class="muted">${esc(T('Contre : {l}', {l: b.ko.map(clueRef).join(' · ') || '—'}))}</small></span>
                    ${ro(api) ? '' : `<button type="button" class="button small secondary" data-p10ckeep="${i}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ol>
                <details><summary>${esc(T('Voir les chiffres'))}</summary><ul class="ep9-list">${r.years.filter(p => p.s > 0).map(p => `<li><span>${p.y} · ${Math.round(p.s * 100)} %</span></li>`).join('')}</ul></details>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-p10cpng>⤓ ${esc(T('Enregistrer en PNG'))}</button></div>`}
                ${ro(api) ? roNote() : ''}`, onSubmit: () => true});
        if (!dg || !r.years.length) return;
        const cv = dg.querySelector('[data-p10cv]'), tip = dg.querySelector('[data-p10tip]'); let geo = paintCurve(cv, r, win);
        cv.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * cv.width, y = Math.round(r.min + (x - geo.L) / geo.pw * (r.max - r.min)), p = r.years.find(q => q.y === y);
            if (!p) { tip.hidden = true; geo = paintCurve(cv, r, win); return; } geo = paintCurve(cv, r, win, {hover: p}); tip.hidden = false;
            tip.textContent = T('{y} : {p} % · {n} indice(s) d’accord', {y: p.y, p: Math.round(p.s * 100), n: p.ok.length}); });
        cv.addEventListener('pointerleave', () => { tip.hidden = true; geo = paintCurve(cv, r, win); });
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p10cpng]')) { const b = await blobOf(cv); if (b) download(b, `${safeName(api.inq.title)}-courbe-des-dates.png`); return; }
            const k = e.target.closest('[data-p10ckeep]'); if (!k || ro(api)) return; const b = B[Number(k.dataset.p10ckeep)]; k.disabled = true;
            await keep(api, {kind: 'date', text: T('Courbe des dates : le plus probable {a} ({p} % des voix)', {a: b.from === b.to ? String(b.from) : `${b.from}–${b.to}`, p: Math.round(b.s * 100)}), date_from: b.from, date_to: b.to,
                why: T('{n} indices pesés selon leur certitude', {n: b.ok.length + b.ko.length}), data: {curve: {from: b.from, to: b.to, peak: b.peak, s: Math.round(b.s * 100) / 100}}});
        });
    }

    /* ═════════ 10. 📦 enquêter sur une boîte entière ═════════ */
    async function box(api) {
        let list = []; try { list = (await api.get('list')).inquiries || []; } catch (e) { toast(e.message, 'error'); }
        const others = list.filter(q => q.id !== api.inq.id && q.kind !== 'video'), KS = K().BOX_KINDS, st0 = studioOf(api), dis = ro(api) ? 'disabled' : '';
        const dg = dlgOpen({eyebrow: T('📦 UNE BOÎTE ENTIÈRE'), title: T('Le même indice pour plusieurs photos'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une boîte de photos du même studio, un lot donné par une cousine, des cartons au même dos : pose le même indice d’un coup sur toutes les photos choisies, ici et dans les autres enquêtes. ↶ Annuler retire tout le lot.'))}</p>
                <fieldset class="ep8-box"><legend>${esc(T('Ce qu’elles ont en commun'))}</legend>
                    ${seg(T('Ce qu’elles ont en commun'), KS.map((x, i) => ({on: !i, attrs: `data-p10bk="${x.k}"`, html: esc(T(x.n))})))}
                    <div class="ep8-xrow"><label data-p10bst>${esc(T('Studio (photographe)'))}<input name="bstudio" maxlength="120" value="${esc(st0)}" ${dis}></label>
                        <label>${esc(T('L’indice'))}<input name="btext" maxlength="590" ${dis}></label></div>
                    <div class="ep8-xrow"><label>${esc(T('Pas avant'))}<input name="bfrom" inputmode="numeric" placeholder="1900" ${dis}></label><label>${esc(T('Pas après'))}<input name="bto" inputmode="numeric" placeholder="1920" ${dis}></label></div></fieldset>
                <fieldset class="ep8-box"><legend>${esc(T('Dans cette enquête'))}</legend><div class="ep9-checks">${api.images.map(im => `<label class="ep8-check"><input type="checkbox" data-p10bimg="${im.id}" checked ${dis}> ${esc(api.letterOf(im))} · ${esc(im.label || im.media?.title || '')}</label>`).join('') || esc(T('Aucune image.'))}</div></fieldset>
                <fieldset class="ep8-box"><legend>${esc(T('Les autres enquêtes'))}</legend>
                    ${others.length ? `<div class="ep8-xrow"><label>${esc(T('Filtrer'))}<input type="search" data-p10bq maxlength="80"></label><button type="button" class="button small secondary" data-p10ball="1" ${dis}>☑ ${esc(T('Tout cocher'))}</button><button type="button" class="button small secondary" data-p10ball="0" ${dis}>☐ ${esc(T('Rien'))}</button></div>
                    <div class="ep9-checks" data-p10blist>${others.map(q => `<label class="ep8-check" data-p10brow="${esc(fold(q.title))}"><input type="checkbox" data-p10binq="${q.id}" ${dis}> ${esc(q.title)} <small class="muted">(${esc(T('{n} image(s)', {n: q.n_images}))})</small></label>`).join('')}</div>`
                        : empty(T('Pas d’autre enquête photo pour l’instant.'), '📦')}</fieldset>
                <div class="ep8-out" data-p10bout aria-live="polite"></div>
                ${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small" data-p10bgo>＋ ${esc(T('Poser l’indice sur le lot'))}</button></div>${certSeg()}`}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let kind = KS[0];
        const txt = () => (kind.k === 'studio' ? T('Même studio : {s}', {s: dg.querySelector('[name=bstudio]').value.trim() || '?'}) : T(kind.n));
        const setKind = k => { kind = KS.find(x => x.k === k) || KS[0]; dg.querySelector('[data-p10bst]').hidden = kind.k !== 'studio'; dg.querySelector('[name=btext]').value = txt(); count(); };
        const picked = () => ({imgs: [...dg.querySelectorAll('[data-p10bimg]:checked')].map(b => Number(b.dataset.p10bimg)), inqs: [...dg.querySelectorAll('[data-p10binq]:checked')].map(b => Number(b.dataset.p10binq))});
        const count = () => { const p = picked(); dg.querySelector('[data-p10bout]').textContent = T('{a} image(s) de cette enquête et {b} autre(s) enquête(s) choisies.', {a: p.imgs.length, b: p.inqs.length}); };
        dg.addEventListener('input', e => {
            if (e.target.matches('[data-p10bq]')) { const q = fold(e.target.value); dg.querySelectorAll('[data-p10brow]').forEach(l => { l.hidden = !!q && !l.dataset.p10brow.includes(q); }); }
            if (e.target.matches('[name=bstudio]') && kind.k === 'studio') dg.querySelector('[name=btext]').value = txt();
        });
        dg.addEventListener('change', e => { if (e.target.matches('[data-p10bimg],[data-p10binq]')) count(); });
        dg.addEventListener('click', async e => {
            const s = e.target.closest('[data-p10bk]'); if (s) { segPick(s); setKind(s.dataset.p10bk); return; }
            if (ro(api)) return;
            const all = e.target.closest('[data-p10ball]'); if (all) { dg.querySelectorAll('[data-p10brow]:not([hidden]) [data-p10binq]').forEach(b => { b.checked = all.dataset.p10ball === '1'; }); count(); return; }
            const go = e.target.closest('[data-p10bgo]'); if (!go) return;
            const p = picked(), text = dg.querySelector('[name=btext]').value.trim(), studio = dg.querySelector('[name=bstudio]').value.trim();
            const yr = n => { const v = Number(dg.querySelector(`[name=${n}]`).value); return Number.isInteger(v) && v >= 1000 && v <= 2200 ? v : null; };
            if (!text) return toast(T('Écris l’indice (ce que tu vois).'), 'error');
            const targets = [...(p.imgs.length ? [api.inq.id] : []), ...p.inqs]; if (!targets.length) return toast(T('Choisis au moins une photo.'), 'error');
            const data = {box_kind: kind.k, ...(kind.k === 'studio' && studio ? {photographer: studio} : {})};
            go.disabled = true;
            try {
                const r = await api.post('p10b_batch', {clue: {kind: kind.kind, text, certainty: certOf(dg), why: T('Posé sur toute une boîte ({n} enquête(s))', {n: targets.length}), date_from: yr('bfrom'), date_to: yr('bto'), data}, targets, images: {[api.inq.id]: p.imgs}});
                await api.reload();
                undoToast(T('Indice posé sur {n} enquête(s)', {n: r.n}), {icon: '📦', undo: async () => { await api.post('p10b_batch_undo', {token: r.token}); await api.reload(); }});
                dg.querySelector('[data-p10bout]').textContent = T('Indice posé sur {n} enquête(s)', {n: r.n}); dg.dataset.token = r.token;
            } catch (err) { toast(err.message, 'error'); }
            go.disabled = false;
        });
        setKind(KS[0].k);
    }

    /* ═════════ 11. 🗃 l'état de l'original ═════════ */
    const LEVELS = {urgent: '🔴 À numériser tout de suite', soon: '🟠 À numériser bientôt', later: '🟢 Quand on pourra', none: '⚪ Rien de signalé'};
    const GRAV = [[0, '—'], [1, 'léger'], [2, 'marqué']];
    function state(api) {
        const c0 = settings(api).conservation || {}, dm0 = c0.damages || {}, D = K().DAMAGES, dis = ro(api) ? 'disabled' : '';
        const dg = dlgOpen({eyebrow: T('🗃 L’ORIGINAL'), title: T('L’état de l’original'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('La photo papier (ou le négatif) elle-même : ce qui l’abîme, comment la ranger, et s’il faut la numériser vite. La fiche est gardée avec l’enquête.'))}</p>
                <fieldset class="ep8-box"><legend>${esc(T('Ce que je vois sur l’original'))}</legend><ul class="ep9-list">${D.map(d => `<li><span><b>${esc(T(d.n))}</b> ${src(d.url)}</span>${seg(T(d.n), GRAV.map(([g, l]) => ({on: (Number(dm0[d.k]) || 0) === g, attrs: `data-p10d="${d.k}:${g}" ${dis}`, html: esc(g ? T(l) : l)})))}</li>`).join('')}</ul>
                    <div class="ep8-xrow"><label class="ep8-check"><input type="checkbox" name="uniq" ${c0.unique ? 'checked' : ''} ${dis}> ${esc(T('Seul exemplaire connu'))}</label><label class="ep8-check"><input type="checkbox" name="digi" ${c0.digitized ? 'checked' : ''} ${dis}> ${esc(T('Déjà numérisée en bonne qualité'))}</label></div>
                    <div class="ep8-xrow"><label>${esc(T('Où est rangé l’original'))}<input name="where" maxlength="160" value="${esc(c0.where || '')}" placeholder="${esc(T('boîte à chaussures, chez une tante…'))}" ${dis}></label></div>
                    <label>${esc(T('Note'))}<textarea name="cnote" rows="2" maxlength="600" ${dis}>${esc(c0.note || '')}</textarea></label></fieldset>
                <div class="ep8-out" data-p10pout aria-live="polite"></div>
                <fieldset class="ep8-box"><legend>${esc(T('Bien ranger'))}</legend><ul class="ep9-list">${K().STORAGE.map(s => `<li><span>${esc(T(s.n))} ${src(s.url)}</span></li>`).join('')}</ul></fieldset>
                <div class="ep8-xrow">${ro(api) ? '' : `<button type="button" class="button small" data-p10csave>✎ ${esc(T('Enregistrer la fiche'))}</button><button type="button" class="button small secondary" data-p10ckeep2>＋ ${esc(T('Indice'))}</button>`}<button type="button" class="button small secondary" data-p10clist>📋 ${esc(T('À numériser en premier (toutes les enquêtes)'))}</button></div>
                ${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        const dm = {...dm0};
        const read = () => { const v = {damages: Object.fromEntries(Object.entries(dm).filter(([, g]) => g > 0)), unique: dg.querySelector('[name=uniq]').checked, digitized: dg.querySelector('[name=digi]').checked, where: dg.querySelector('[name=where]').value.trim(), note: dg.querySelector('[name=cnote]').value.trim()}; const p = K().conservationPriority(v); return {...v, score: p.score, level: p.level, p}; };
        const calc = () => { const v = read(), tips = D.filter(d => v.damages[d.k]);
            dg.querySelector('[data-p10pout]').innerHTML = `<p><b data-p10level="${v.level}">${esc(T(LEVELS[v.level]))}</b> <small class="muted">(${esc(T('score {n}', {n: v.score}))})</small></p>${tips.length ? `<ul>${tips.map(d => `<li>${esc(T(d.tip))} ${src(d.url)}</li>`).join('')}</ul>` : ''}`; };
        dg.addEventListener('input', calc); dg.addEventListener('change', calc);
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p10clist]')) return todo(api);
            if (ro(api)) return;
            const b = e.target.closest('[data-p10d]'); if (b) { const [k, g] = b.dataset.p10d.split(':'); segPick(b); dm[k] = Number(g); calc(); return; }
            if (e.target.closest('[data-p10csave]')) { const prev = settings(api).conservation ?? null, {p, ...v} = read(); void p;
                if (await saveSettings(api, {conservation: {...v, updated: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}})) undoToast(T('Fiche de conservation enregistrée'), {icon: '🗃', undo: async () => { await saveSettings(api, {conservation: prev}); }});
                return; }
            const kp = e.target.closest('[data-p10ckeep2]'); if (!kp) return; const v = read(), names = D.filter(d => v.damages[d.k]).map(d => `${T(d.n).split(' (')[0]} (${T(GRAV[v.damages[d.k]][1])})`);
            if (!names.length) return toast(T('Coche d’abord ce que tu vois sur l’original.'), 'error'); kp.disabled = true;
            await keep(api, {kind: 'support', text: T('État de l’original : {l}', {l: names.join(', ')}), why: T('Vu sur la photo papier'), url: K().LOC, data: {conservation: {damages: v.damages, level: v.level}}}, dg);
        });
        calc();
    }
    async function todo(api) {
        let items = []; try { items = (await api.get('p10b_conservation', {})).items || []; } catch (e) { toast(e.message, 'error'); }
        const names = Object.fromEntries(K().DAMAGES.map(d => [d.k, T(d.n).split(' (')[0]]));
        const dg = dlgOpen({eyebrow: T('🗃 À NUMÉRISER'), title: T('À numériser en premier'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Toutes les enquêtes qui ont une fiche de conservation, la plus urgente d’abord : les plus abîmées et les exemplaires uniques.'))}</p>
                ${items.length ? `<ol class="ep9-list" data-p10todo>${items.map(q => `<li class="${q.level === 'urgent' ? 'is-bad' : ''}"><span><b>${esc(q.title)}</b> · ${esc(T(LEVELS[q.level] || LEVELS.none))}<br><small class="muted">${esc([Object.keys(q.damages).map(k => names[k] || k).join(', '), q.unique ? T('Seul exemplaire connu') : '', q.digitized ? T('Déjà numérisée en bonne qualité') : '', q.where].filter(Boolean).join(' · '))}</small></span>
                    ${q.id === api.inq.id ? '' : `<button type="button" class="button small secondary" data-p10open="${q.id}">🔎 ${esc(T('Ouvrir'))}</button>`}</li>`).join('')}</ol>`
                    : empty(T('Aucune fiche de conservation pour l’instant.'), '🗃')}`, onSubmit: () => true});
        dg?.addEventListener('click', e => { const b = e.target.closest('[data-p10open]'); if (!b) return; dg.close(); api.dlg?.close?.(); api.open?.(Number(b.dataset.p10open)); });
    }

    /* ═════════ la grille, les questions, l'aiguillage ═════════ */
    // mêmes noms de groupe que heritage-enquete-photo-aides.js et -classement.js : la grille les range dans ces groupes
    const AIDES = [
        ['📷 Lire la photo elle-même', [['numeros10b', '🔢', 'Les numéros du photographe'], ['etat10b', '🗃', 'L’état de l’original']]],
        ['🧠 Mieux raisonner', [['courbe10b', '📊', 'La courbe des dates']]],
        ['📒 Albums, lieux et familles', [['boite10b', '📦', 'Enquêter sur une boîte entière']]]];
    // 🪞 « reflets » existait déjà dans la grille (heritage-enquete-photo-aides.js) : la même case ouvre maintenant le reflet redressé
    const OPEN = {numeros10b: numbers, reflets, courbe10b: curve, boite10b: box, etat10b: state};
    const READONLY = Object.keys(OPEN);
    function stepButtons(k, mk) {
        const b = (key, label) => mk(`data-ep-aide="${key}"`, label), row = list => `<div class="ep-row ep-plusrow">${list.join('')}</div>`;
        return {support: row([b('etat10b', T('🗃 L’état de l’original')), b('numeros10b', T('🔢 Les numéros du photographe')), b('boite10b', T('📦 Enquêter sur une boîte entière'))]),
            dos: row([b('numeros10b', T('🔢 Les numéros du photographe'))]),
            lieu: row([b('reflets', T('🪞 Les reflets, redressés'))]),
            date: row([b('courbe10b', T('📊 La courbe des dates')), b('numeros10b', T('🔢 Les numéros du photographe'))]),
            conclusion: row([b('courbe10b', T('📊 La courbe des dates')), b('boite10b', T('📦 Enquêter sur une boîte entière'))])}[k] || '';
    }
    function install() {
        const P = ext.enquetePhotoPlus; if (!P) return false; if (P._plus10b) return true; P._plus10b = true;
        P.AIDES.push(...AIDES); (P.READONLY = P.READONLY || []).push(...READONLY);
        const has0 = P.has, open0 = P.open, step0 = P.stepButtons;
        P.has = k => Object.prototype.hasOwnProperty.call(OPEN, k) || has0(k);
        P.open = (k, api) => (OPEN[k] ? OPEN[k](api) : open0(k, api));
        P.stepButtons = (k, mk) => (step0 ? step0(k, mk) : '') + stepButtons(k, mk);
        return true;
    }
    ext.enquetePhotoPlus10b = {AIDES, OPEN, READONLY, install, studioOf, paintCurve};
    if (!install()) setTimeout(install, 0);
})();
