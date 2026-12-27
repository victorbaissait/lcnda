/* LCNDA — 🔎 Enquête photo : 8 aides de plus. Chargé après heritage-enquete-photo-plus.js (et -suite.js) ; s'ajoute à sa grille des
 * aides — chacune DANS le groupe qui lui va (même nom de groupe : heritage-enquete-photo-aides.js les range ensemble) — et à ses
 * boutons des questions guidées (ext.enquetePhotoPlus). Calculs : app-enquete-photo-core.js (seasonGuess, clockRead, clockVsShadow,
 * stereoCut, anaglyph, invertNegative, panoBounds, shareFile, readShare, mergePlan). Serveur : lib/enquete_photo_plus8.php
 * (GET ep&op=writings ; POST ep_write op=clue_import, clue_import_undo). Essai : tests/test-enquete-photo-plus8.js.
 *  🌦 Le ciel et le temps : 🍂 Quelle saison ? (cases à cocher → saison probable) · 🕰 Quelle heure ? (on place les aiguilles d'une
 *     horloge vue sur la photo → l'heure, confrontée au ☀️ calcul d'ombre) ;
 *  📷 Lire la photo elle-même : 👓 Voir en relief (photo stéréo coupée en deux, anaglyphe rouge / cyan, « wiggle ») ·
 *     🎞 Négatif → positif (N&B, ou couleur sans le masque orange ; une NOUVELLE image, l'originale ne change pas) ;
 *  ✨ Et encore : 🧵 Panorama (recoller plusieurs photos d'un même lieu : on les glisse, l'opacité aide à caler, ⤓ PNG) ;
 *  👪 Avec la famille : 👪 Enquêter à plusieurs (un fichier pour un cousin ; son fichier relu → ses indices fusionnés, « apporté par… »,
 *     doublons laissés de côté, ↶) ;
 *  ✍ L'écriture au dos (existait déjà : un simple lien vers le comparateur) : maintenant à côté des écritures connues de la famille
 *     (signatures et lettres de personnes DÉCÉDÉES déjà dans l'app), à l'œil — aucune IA, rien en ligne ;
 *  🔺 le cône de vue sur la carte existait déjà (🧭 boussole, heritage-enquete-photo-plus.js) : il gagne ＋ Indice et ↶.
 * Chaque aide : un indice « Supposé » ajoutable (↶ Annuler), et se lit en consultation sans rien écrire.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, C = () => window.LCNDA_EP_CORE, X = () => ext.enquetePhotoAides || {};
    const T = (s, v) => { if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number.isInteger(x) && x >= 1000 && x <= 2200 ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const empty = (t, icon = '🔍') => (A().empty ? A().empty(t, {icon}) : `<p class="empty-line">${esc(t)}</p>`);
    const dlgOpen = o => { const d = ext.openDialog?.(o); d?.classList.add('ep8-dlg'); return d; };
    const seg = (label, items, cls = '') => (UI().segmented ? UI().segmented({label, cls, items}) : `<span class="ep8-seg ${cls}">${items.map(i => `<button type="button" class="button small secondary${i.on ? ' is-active' : ''}" ${i.attrs}>${i.html}</button>`).join('')}</span>`);
    const segPick = b => (UI().segPick ? UI().segPick(b) : b.parentElement?.querySelectorAll('button').forEach(x => x.classList.toggle('is-active', x === b)));
    const CERTS = [['proven', 'Prouvé'], ['probable', 'Probable'], ['supposed', 'Supposé']];
    const certSeg = (on = 'supposed') => `<div class="ep8-cert"><span class="pk-lab">${esc(T('Certitude'))}</span>${seg(T('Certitude'), CERTS.map(([k, l]) => ({on: k === on, attrs: `data-p8c="${k}"`, html: esc(T(l))})))}<input type="hidden" name="p8c" value="${on}"></div>`;
    const bindCert = dg => dg.addEventListener('click', e => { const b = e.target.closest('[data-p8c]'); if (!b) return; segPick(b); const h = dg.querySelector('[name=p8c]'); if (h) h.value = b.dataset.p8c; });
    const certOf = dg => dg.querySelector('[name=p8c]')?.value || 'supposed';
    const W = p => `https://fr.wikipedia.org/wiki/${p}`;
    const download = (blob, name) => { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: name}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const safeName = s => (A().safeExportFilename ? A().safeExportFilename(s) : String(s || 'enquete').replace(/[^\w-]+/g, '-'));
    const imgs = api => api.images.filter(im => im.media?.media_type === 'image' && im.media.filename && !im.media.missing);
    const settings = api => api.inq.settings || {};
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const imageChoice = (api, name, cur, list = imgs(api)) => `<select name="${name}">${list.map(im => `<option value="${im.id}" ${im.id === cur ? 'selected' : ''}>${esc(api.letterOf(im))} · ${esc(im.label || im.media?.title || '')}</option>`).join('')}</select>`;
    async function loadSrc(src) { const el = new Image(); el.src = src; await el.decode().catch(() => new Promise(r => { el.onload = r; el.onerror = r; })); return el; }
    const loadImg = (api, im) => loadSrc(api.mediaSrc(im.media));
    function toCanvas(el, max = 1000, crop = null) {
        const W0 = el.naturalWidth || 1, H0 = el.naturalHeight || 1, c = crop ? {x: crop.x * W0, y: crop.y * H0, w: Math.max(1, crop.w * W0), h: Math.max(1, crop.h * H0)} : {x: 0, y: 0, w: W0, h: H0};
        const k = Math.min(1, max / Math.max(c.w, c.h)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(c.w * k)); cv.height = Math.max(1, Math.round(c.h * k));
        cv.getContext('2d').drawImage(el, c.x, c.y, c.w, c.h, 0, 0, cv.width, cv.height); return cv;
    }
    const blobOf = cv => new Promise(r => cv.toBlob(r, 'image/png'));
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const ro = api => api.ro || kiosk() || !!window.LCNDA_GUEST;
    async function saveSettings(api, patch) {
        if (ro(api)) return;
        const s = {...(api.inq.settings || {}), ...patch}; api.inq.settings = s;
        try { await api.post('update', {id: api.inq.id, settings: s}); } catch (e) { toast(e.message, 'error'); }
    }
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

    /* ═════════ 1. 🍂 Quelle saison ? ═════════ */
    const SEASON_GROUPS = [['nature', '🌳 Les arbres et les plantes'], ['temps', '🌦 Le temps qu’il fait'], ['gens', '🧥 Les gens'], ['champs', '🌾 Les travaux des champs']];
    const SEASON_NAMES = {printemps: 'le printemps', 'été': 'l’été', automne: 'l’automne', hiver: 'l’hiver'};
    function monthsLabel(ms) { return T('{a} à {b}', {a: T(MONTHS[ms[0] - 1]), b: T(MONTHS[ms[ms.length - 1] - 1])}); }
    function season(api) {
        const prev = api.clues.filter(c => c.data?.season).pop()?.data.season || {}, keys = new Set(prev.keys || []);
        const lat = Number(X().placeOf?.(api)?.lat); let south = prev.south ?? (Number.isFinite(lat) && lat < 0);
        const dg = dlgOpen({eyebrow: T('🍂 SAISON'), title: T('Quelle saison ?'), submitLabel: ro(api) ? T('Fermer') : T('＋ Garder comme indice'), wide: true,
            body: `<p class="ui-hint">${esc(T('Coche ce que tu vois sur la photo : chaque signe penche vers une saison. Un signe seul trompe (un manteau au printemps…) : plusieurs signes ensemble disent mieux.'))}</p>
                <div class="ep8-sgroups">${SEASON_GROUPS.map(([g, l]) => `<fieldset class="ep8-box"><legend>${esc(T(l))}</legend>${C().SEASON_SIGNS.filter(s => s.g === g).map(s => `<label class="ep8-check"><input type="checkbox" data-p8s="${s.k}" ${keys.has(s.k) ? 'checked' : ''}>${esc(T(s.n))}</label>`).join('')}</fieldset>`).join('')}</div>
                <label class="ui-toggle"><input type="checkbox" data-p8south ${south ? 'checked' : ''}><i></i>${esc(T('Hémisphère sud (l’été en décembre)'))}</label>
                <div class="ep8-out" data-p8out aria-live="polite"></div>${ro(api) ? '' : certSeg('supposed')}`,
            onSubmit: async () => { if (ro(api)) return true; const r = calc(); if (!r) { toast(T('Coche d’abord au moins un signe.'), 'error'); return false; }
                const signs = C().SEASON_SIGNS.filter(s => keys.has(s.k)).map(s => T(s.n));
                await api.addClue({kind: 'date', certainty: certOf(dg), text: r.tie ? T('Saison : {a} ou {b}', {a: T(SEASON_NAMES[r.between[0]]), b: T(SEASON_NAMES[r.between[1]])}) : T('Saison probable : {s} ({m})', {s: T(SEASON_NAMES[r.season]), m: monthsLabel(r.months)}),
                    why: T('Vu sur la photo : {l}', {l: signs.join(', ')}).slice(0, 3000), data: {season: {keys: [...keys], season: r.season, months: r.months, south, scores: r.scores}}}); }});
        if (!dg) return;
        function calc() {
            const r = C().seasonGuess([...keys], {south}), out = dg.querySelector('[data-p8out]');
            if (!r) { out.innerHTML = empty(T('Coche ce que tu vois : la saison probable s’affiche ici.'), '🍂'); return null; }
            const max = Math.max(...r.scores, 1);
            out.innerHTML = `<p><b>${esc(r.tie ? T('Entre {a} et {b} : coche un autre signe pour trancher.', {a: T(SEASON_NAMES[r.between[0]]), b: T(SEASON_NAMES[r.between[1]])}) : T('Saison probable : {s} ({m})', {s: T(SEASON_NAMES[r.season]), m: monthsLabel(r.months)}))}</b></p>
                <ul class="ep8-bars">${C().SEASONS.map((s, i) => `<li${i === r.best ? ' class="is-best"' : ''}><span>${esc(T(s))}</span><i style="width:${Math.round(r.scores[i] / max * 100)}%"></i><b>${r.scores[i]}</b></li>`).join('')}</ul>
                <p class="ui-hint">${esc(r.strength === 'strong' ? T('Les signes vont dans le même sens.') : T('Les signes se contredisent un peu : garde « Supposé ».'))}</p>`;
            return r;
        }
        bindCert(dg);
        dg.addEventListener('change', e => { const b = e.target.closest('[data-p8s]'); if (b) { if (b.checked) keys.add(b.dataset.p8s); else keys.delete(b.dataset.p8s); } if (e.target.matches('[data-p8south]')) south = e.target.checked; calc(); });
        calc();
    }

    /* ═════════ 2. 🕰 Quelle heure ? (une horloge vue sur la photo) ═════════ */
    function clockSvg(a) {
        const pt = (deg, r) => [100 + r * Math.sin(deg * Math.PI / 180), 100 - r * Math.cos(deg * Math.PI / 180)];
        const ticks = Array.from({length: 60}, (_, i) => { const [x1, y1] = pt(i * 6, i % 5 ? 84 : 78), [x2, y2] = pt(i * 6, 90); return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#111" stroke-width="${i % 5 ? 1 : 3}"/>`; }).join('');
        const nums = Array.from({length: 12}, (_, i) => { const [x, y] = pt((i + 1) * 30, 66); return `<text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle" font-size="15" fill="#111">${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][i]}</text>`; }).join('');
        const [hx, hy] = pt(a.hour, 48), [mx, my] = pt(a.min, 74);
        return `<svg class="ep8-clock" viewBox="0 0 200 200" role="img" aria-label="${esc(T('Cadran : glisse les aiguilles'))}" data-p8clock><circle cx="100" cy="100" r="94" fill="#f4efe3" stroke="#111" stroke-width="4"/>${ticks}${nums}
            <line x1="100" y1="100" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#111" stroke-width="7" stroke-linecap="square" data-p8hand="hour"/><line x1="100" y1="100" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="#055dff" stroke-width="4" stroke-linecap="square" data-p8hand="min"/><circle cx="100" cy="100" r="6" fill="#111"/></svg>`;
    }
    function clock(api) {
        const prev = api.clues.filter(c => c.data?.clock).pop()?.data.clock, st = C().clockAngles(prev?.h ?? 10, prev?.m ?? 10);
        const sh = api.clues.filter(c => c.data?.shadow && c.certainty !== 'refuted').pop()?.data.shadow || null;
        let read = C().clockRead(st.hour, st.min), cmp = null;
        const dg = dlgOpen({eyebrow: T('🕰 HEURE'), title: T('Quelle heure ?'), submitLabel: ro(api) ? T('Fermer') : T('＋ Garder comme indice'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une horloge, une pendule, un clocher sur la photo ? Place les aiguilles comme tu les vois (glisse-les sur le cadran, ou écris l’heure).'))}</p>
                <div class="ep8-clockrow"><div data-p8face>${clockSvg(st)}</div><div class="ep8-col"><div class="ep8-xrow"><label>${esc(T('Heures'))}<input name="h" type="number" min="0" max="23" value="${read.h}" data-p8t></label><label>${esc(T('Minutes'))}<input name="m" type="number" min="0" max="59" value="${read.m}" data-p8t></label></div><div class="ep8-out" data-p8out aria-live="polite"></div></div></div>
                <p class="ui-hint">${esc(T('Une horloge pouvait être arrêtée, en avance ou en retard : l’heure lue reste « Supposé » tant qu’un autre indice (l’ombre) ne la confirme pas.'))}</p>${ro(api) ? '' : certSeg('supposed')}`,
            onSubmit: async () => { if (ro(api)) return true;
                const why = [T('Lue sur une horloge visible sur la photo'), cmp ? (cmp.ok ? T('colle avec le calcul d’ombre') : T('ne colle pas avec le calcul d’ombre')) : ''].filter(Boolean).join(' · ');
                await api.addClue({kind: 'date', certainty: certOf(dg), text: T('Horloge : {a} (ou {b})', {a: C().clockText(read.am), b: C().clockText(read.pm)}), why, data: {clock: {h: read.h, m: read.m}, vs_shadow: cmp ? {ok: cmp.ok, mode: cmp.mode} : null}}); }});
        if (!dg) return;
        bindCert(dg);
        const paint = (redraw = true) => {
            if (redraw) dg.querySelector('[data-p8face]').innerHTML = clockSvg(st);
            read = C().clockRead(st.hour, st.min); cmp = sh ? C().clockVsShadow(read, sh) : null;
            const lines = [`<p><b>${esc(T('L’horloge marque {a} : {a} du matin ou {b}.', {a: C().clockText(read.am), b: C().clockText(read.pm)}))}</b></p>`];
            if (!sh) lines.push(`<p class="ui-hint">☀️ ${esc(T('Pas encore de calcul d’ombre : fais-le (☀️ Calcul d’ombre) pour confronter l’heure au soleil.'))}</p>`);
            else if (!cmp) lines.push(`<p class="ui-hint">☀️ ${esc(T('Le calcul d’ombre n’a pas de lieu : il ne peut pas dire l’heure.'))}</p>`);
            else if (cmp.mode === 'date') lines.push(`<p data-p8vs="${cmp.ok ? 'ok' : 'no'}">${cmp.ok ? '✓' : '⚠️'} ${esc(cmp.ok ? T('L’ombre dit {s} (heure du soleil) : avec {c} à l’horloge, cela colle (l’heure légale avance sur le soleil).', {s: C().clockText(cmp.best.sun), c: C().clockText(cmp.best.clock)}) : T('L’ombre dit {s} (heure du soleil) : l’horloge ne colle pas (arrêtée ? autre jour ?).', {s: C().clockText(cmp.best.sun)}))}</p>`);
            else lines.push(`<p data-p8vs="${cmp.ok ? 'ok' : 'no'}">${cmp.ok ? '✓' : '⚠️'} ${esc(cmp.ok ? T('Avec cette heure, la hauteur du soleil mesurée est possible en : {m}.', {m: cmp.months.map(m => T(MONTHS[m - 1])).join(', ')}) : T('À cette heure, le soleil n’est jamais aussi haut : l’horloge ou l’ombre se trompe.'))}</p>`);
            dg.querySelector('[data-p8out]').innerHTML = lines.join('');
            const h = dg.querySelector('[name=h]'), m = dg.querySelector('[name=m]'); if (document.activeElement !== h) h.value = read.h; if (document.activeElement !== m) m.value = read.m;
        };
        dg.addEventListener('input', e => { if (!e.target.matches('[data-p8t]')) return; const h = Math.max(0, Math.min(23, Number(dg.querySelector('[name=h]').value) || 0)), m = Math.max(0, Math.min(59, Number(dg.querySelector('[name=m]').value) || 0)); Object.assign(st, C().clockAngles(h, m)); paint(); });
        dg.addEventListener('pointerdown', e => {
            const svg = e.target.closest('[data-p8clock]'); if (!svg) return; e.preventDefault();
            const r = svg.getBoundingClientRect(); // le cadran est redessiné à chaque mouvement : sa place est prise une fois
            const ang = ev => { const x = (ev.clientX - r.left) / r.width * 200 - 100, y = (ev.clientY - r.top) / r.height * 200 - 100; return (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360; };
            const d = (a, b) => Math.abs(((a - b + 540) % 360) - 180), a0 = ang(e), hand = e.target.dataset?.p8hand || (d(a0, st.min) <= d(a0, st.hour) ? 'min' : 'hour');
            const set = ev => { const a = ang(ev); if (hand === 'min') { const m = Math.round(a / 6) % 60, h = Math.floor(st.hour / 30); st.min = m * 6; st.hour = (h + m / 60) * 30; } else st.hour = a; paint(); };
            set(e); const up = () => { window.removeEventListener('pointermove', set); window.removeEventListener('pointerup', up); };
            window.addEventListener('pointermove', set); window.addEventListener('pointerup', up);
        });
        paint(false);
    }

    /* ═════════ 4. 👓 Voir en relief (photo stéréo) ═════════ */
    async function stereo(api) {
        const list = imgs(api); if (!list.length) return toast(T('Choisis d’abord une image.'), 'error');
        const S = {im: api.img && list.includes(api.img) ? api.img : list[0], mode: 'anaglyph', cut: 0.5, dx: 0, swap: false, timer: 0, src: null, L: null, R: null};
        const dg = dlgOpen({eyebrow: T('👓 RELIEF'), title: T('Voir en relief'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une vue stéréo : deux images presque pareilles côte à côte. On la coupe en deux tout seul ; mets des lunettes rouge et cyan pour l’anaglyphe, ou regarde le « wiggle » qui passe d’un œil à l’autre.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Image'))}${imageChoice(api, 'img', S.im.id, list)}</label>
                ${seg(T('Affichage'), [['anaglyph', T('🔴🔵 Anaglyphe')], ['wiggle', T('↔ Wiggle')], ['side', T('▯▯ Les deux vues')]].map(([k, l]) => ({on: k === S.mode, attrs: `data-p8m="${k}"`, html: esc(l)})))}</div>
                <div class="ep8-xrow"><label class="ep8-sl">${esc(T('Coupe'))}<input type="range" min="40" max="60" step="0.5" name="cut" value="50"><output data-p8cut>50 %</output></label><label class="ep8-sl">${esc(T('Caler (décalage)'))}<input type="range" min="-40" max="40" step="1" name="dx" value="0"><output data-p8dx>0</output></label>
                <button type="button" class="button small secondary" data-p8swap>⇄ ${esc(T('Échanger gauche et droite'))}</button></div>
                <canvas class="ep8-cv" data-p8cv></canvas><p class="ui-hint" data-p8info></p>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-p8png>⤓ ${esc(T('Anaglyphe en PNG'))}</button>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p8clue>＋ ${esc(T('Indice : vue stéréoscopique (Supposé)'))}</button>`}</div>`,
            onSubmit: () => true});
        if (!dg) return;
        dg.addEventListener('close', () => clearInterval(S.timer));
        const cv = dg.querySelector('[data-p8cv]');
        async function load() {
            const el = await loadImg(api, S.im); S.src = toCanvas(el, 1400);
            const g = S.src.getContext('2d').getImageData(0, 0, S.src.width, S.src.height), cut = C().stereoCut(C().columnSpread(g.data, S.src.width, S.src.height));
            S.cut = cut / S.src.width; dg.querySelector('[name=cut]').value = String(Math.round(S.cut * 200) / 2); dg.querySelector('[data-p8cut]').textContent = `${Math.round(S.cut * 100)} %`;
            split();
        }
        function split() {
            const w = S.src.width, h = S.src.height, hv = C().stereoHalves(w, h, Math.round(S.cut * w), Math.round(w * 0.004));
            const part = r => { const c = document.createElement('canvas'); c.width = r.w; c.height = r.h; c.getContext('2d').drawImage(S.src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); return c; };
            [S.L, S.R] = S.swap ? [part(hv.right), part(hv.left)] : [part(hv.left), part(hv.right)];
            dg.querySelector('[data-p8info]').textContent = T('Deux vues de {w} × {h} points', {w: hv.left.w, h});
            draw();
        }
        function shifted(c, dx) { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, dx, 0); return o; }
        function anaglyphCanvas() {
            const w = S.L.width, h = S.L.height, R = shifted(S.R, S.dx), a = S.L.getContext('2d').getImageData(0, 0, w, h).data, b = R.getContext('2d').getImageData(0, 0, w, h).data;
            const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').putImageData(new ImageData(C().anaglyph(a, b), w, h), 0, 0); return o;
        }
        function draw() {
            clearInterval(S.timer); const ctx = cv.getContext('2d');
            if (S.mode === 'side') { cv.width = S.L.width * 2 + 8; cv.height = S.L.height; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(S.L, 0, 0); ctx.drawImage(S.R, S.L.width + 8, 0); }
            else if (S.mode === 'anaglyph') { const o = anaglyphCanvas(); cv.width = o.width; cv.height = o.height; ctx.drawImage(o, 0, 0); }
            else { cv.width = S.L.width; cv.height = S.L.height; let on = false; const R = shifted(S.R, S.dx); const tick = () => { on = !on; ctx.drawImage(on ? S.L : R, 0, 0); }; tick(); S.timer = setInterval(tick, 140); }
            cv.dataset.mode = S.mode;
        }
        dg.addEventListener('change', e => { if (e.target.name === 'img') { S.im = list.find(i => String(i.id) === e.target.value) || S.im; load(); } });
        dg.addEventListener('input', e => {
            if (e.target.name === 'cut') { S.cut = Number(e.target.value) / 100; dg.querySelector('[data-p8cut]').textContent = `${e.target.value} %`; split(); }
            if (e.target.name === 'dx') { S.dx = Number(e.target.value); dg.querySelector('[data-p8dx]').textContent = e.target.value; draw(); }
        });
        dg.addEventListener('click', async e => {
            const m = e.target.closest('[data-p8m]'); if (m) { segPick(m); S.mode = m.dataset.p8m; draw(); return; }
            if (e.target.closest('[data-p8swap]')) { S.swap = !S.swap; split(); return; }
            if (e.target.closest('[data-p8png]')) { download(await blobOf(anaglyphCanvas()), `${safeName(api.inq.title)}-anaglyphe.png`); api.post('log_export', {id: api.inq.id, what: 'anaglyphe'}).catch(() => {}); return; }
            const c = e.target.closest('[data-p8clue]'); if (c && !ro(api)) { c.disabled = true; await api.addClue({kind: 'support', certainty: 'supposed', text: T('Vue stéréoscopique (deux images côte à côte)'), date_from: 1850, url: W('Stéréoscopie'), why: T('La photographie stéréoscopique se répand à partir des années 1850'), images: {[S.im.id]: 'yes'}}); }
        });
        await load();
    }

    /* ═════════ 5. 🧵 Panorama ═════════ */
    function panorama(api) {
        const list = imgs(api); if (list.length < 2) return toast(T('Il faut au moins deux images dans l’enquête.'), 'error');
        const H = 1000, P = {items: [], sel: 0, op: 60, k: 1};
        const dg = dlgOpen({eyebrow: T('🧵 PANORAMA'), title: T('Recoller un panorama'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Plusieurs photos d’un même lieu prises l’une à côté de l’autre : glisse chaque photo pour que les bords se recouvrent ; l’opacité laisse voir dessous pour bien caler. Les flèches du clavier déplacent la photo choisie.'))}</p>
                <div class="ep8-picks">${list.map((im, i) => `<label class="ep8-check"><input type="checkbox" data-p8pi="${im.id}" ${i < 4 ? 'checked' : ''}>${esc(api.letterOf(im))} · ${esc(im.label || im.media?.title || '')}</label>`).join('')}</div>
                <div class="ep8-xrow"><label class="ep8-sl">${esc(T('Opacité du chevauchement'))}<input type="range" min="20" max="100" step="5" name="op" value="${P.op}"><output data-p8op>${P.op} %</output></label><span class="ui-hint" data-p8ov></span></div>
                <div class="ep8-pano" data-p8stage tabindex="0" aria-label="${esc(T('Les photos du panorama'))}"></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-p8png>⤓ ${esc(T('Exporter en PNG'))}</button>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p8add>＋ ${esc(T('Ajouter le panorama à l’enquête'))}</button><button type="button" class="button small secondary" data-p8clue>＋ ${esc(T('Indice : même lieu (Supposé)'))}</button>`}</div>`,
            onSubmit: () => true});
        if (!dg) return;
        const stage = dg.querySelector('[data-p8stage]');
        async function pick() {
            const ids = [...dg.querySelectorAll('[data-p8pi]:checked')].map(b => Number(b.dataset.p8pi)), keep = new Map(P.items.map(it => [it.im.id, it]));
            let x = 0; P.items = [];
            for (const id of ids) {
                const im = list.find(i => i.id === id); if (!im) continue;
                const old = keep.get(id); if (old) { P.items.push(old); x = Math.max(x, old.x + old.w * 0.85); continue; }
                const el = await loadImg(api, im), w = Math.round(H * (el.naturalWidth || 1) / (el.naturalHeight || 1));
                P.items.push({im, el, x, y: 0, w, h: H}); x += Math.round(w * 0.85);
            }
            P.sel = Math.min(P.sel, Math.max(0, P.items.length - 1)); render();
        }
        function render() {
            const b = C().panoBounds(P.items); P.k = Math.min(1, (stage.clientWidth || 600) / Math.max(1, b.w));
            stage.style.height = `${Math.max(60, Math.round(b.h * P.k))}px`;
            stage.innerHTML = P.items.map((it, i) => `<img src="${esc(it.el.src)}" alt="${esc(api.letterOf(it.im))}" draggable="false" data-p8pn="${i}" class="${i === P.sel ? 'is-sel' : ''}" style="left:${((it.x - b.x) * P.k).toFixed(1)}px;top:${((it.y - b.y) * P.k).toFixed(1)}px;width:${(it.w * P.k).toFixed(1)}px;height:${(it.h * P.k).toFixed(1)}px;opacity:${i ? P.op / 100 : 1}">`).join('');
            const ov = P.items.slice(1).map((it, i) => C().panoOverlap(P.items[i], it));
            dg.querySelector('[data-p8ov]').textContent = ov.length ? T('Chevauchement : {l}', {l: ov.map(v => `${Math.round(v * 100)} %`).join(' · ')}) : '';
        }
        stage.addEventListener('pointerdown', e => {
            const el = e.target.closest('[data-p8pn]'); if (!el) return; e.preventDefault(); P.sel = Number(el.dataset.p8pn); const it = P.items[P.sel], sx = e.clientX, sy = e.clientY, x0 = it.x, y0 = it.y, k = P.k;
            stage.querySelectorAll('img').forEach(x => x.classList.toggle('is-sel', x === el));
            const mv = ev => { it.x = Math.round(x0 + (ev.clientX - sx) / k); it.y = Math.round(y0 + (ev.clientY - sy) / k); el.style.transform = `translate(${(ev.clientX - sx).toFixed(1)}px,${(ev.clientY - sy).toFixed(1)}px)`; };
            const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); render(); };
            window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        });
        stage.addEventListener('keydown', e => { const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key], it = P.items[P.sel]; if (!d || !it) return; e.preventDefault(); const s = e.shiftKey ? 50 : 10; it.x += d[0] * s; it.y += d[1] * s; render(); });
        function composite() {
            const b = C().panoBounds(P.items), k = Math.min(1, 6000 / Math.max(1, b.w)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(b.w * k)); cv.height = Math.max(1, Math.round(b.h * k));
            const ctx = cv.getContext('2d'); P.items.forEach(it => ctx.drawImage(it.el, (it.x - b.x) * k, (it.y - b.y) * k, it.w * k, it.h * k)); return cv;
        }
        dg.addEventListener('change', e => { if (e.target.matches('[data-p8pi]')) pick(); });
        dg.addEventListener('input', e => { if (e.target.name === 'op') { P.op = Number(e.target.value); dg.querySelector('[data-p8op]').textContent = `${P.op} %`; render(); } });
        dg.addEventListener('click', async e => {
            if (P.items.length < 2 && e.target.closest('[data-p8png],[data-p8add],[data-p8clue]')) return toast(T('Coche au moins deux images.'), 'error');
            if (e.target.closest('[data-p8png]')) { download(await blobOf(composite()), `${safeName(api.inq.title)}-panorama.png`); api.post('log_export', {id: api.inq.id, what: 'panorama'}).catch(() => {}); return; }
            const a = e.target.closest('[data-p8add]'); if (a && !ro(api)) { a.disabled = true; await addImageCopy(api, composite(), {mediaId: P.items[0].im.media_id, title: T('Panorama : {t}', {t: api.inq.title})}); a.disabled = false; return; }
            const c = e.target.closest('[data-p8clue]'); if (c && !ro(api)) { c.disabled = true; await api.addClue({kind: 'lieu', certainty: 'supposed', text: T('Panorama : les images {l} montrent le même lieu', {l: P.items.map(it => api.letterOf(it.im)).join(', ')}), why: T('Recollées bord à bord'), images: Object.fromEntries(P.items.map(it => [it.im.id, 'yes']))}); }
        });
        pick();
    }

    /* ═════════ 6. 🎞 Négatif → positif ═════════ */
    async function negative(api) {
        const list = imgs(api); if (!list.length) return toast(T('Choisis d’abord une image.'), 'error');
        const S = {im: api.img && list.includes(api.img) ? api.img : list[0], mode: 'bw', base: null, src: null, out: null};
        const NEG = [['plaque', 'Négatif sur plaque de verre', 1871, 'Procédé_gélatino-argentique'], ['souple', 'Négatif souple (pellicule)', 1889, 'Pellicule_photographique'], ['couleur', 'Négatif couleur au masque orange', 1949, 'Film_négatif']];
        const dg = dlgOpen({eyebrow: T('🎞 NÉGATIF'), title: T('Négatif → positif'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Un négatif ou une plaque de verre scannés : on inverse pour voir la vraie photo. En couleur, le masque orange du film est retiré d’abord (clique sur le bord du film, sans image, pour le choisir toi-même). L’originale ne change jamais.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Image'))}${imageChoice(api, 'img', S.im.id, list)}</label>${seg(T('Sorte de négatif'), [['bw', T('Noir et blanc')], ['color', T('Couleur (masque orange)')]].map(([k, l]) => ({on: k === S.mode, attrs: `data-p8n="${k}"`, html: esc(l)})))}<span class="ep8-swatch" data-p8base hidden></span></div>
                <div class="ep8-two"><figure><figcaption>${esc(T('Le négatif'))}</figcaption><canvas class="ep8-cv" data-p8in></canvas></figure><figure><figcaption>${esc(T('Le positif'))}</figcaption><canvas class="ep8-cv" data-p8out></canvas></figure></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-p8png>⤓ ${esc(T('Le positif en PNG'))}</button>${ro(api) ? '' : `<button type="button" class="button small" data-p8add>＋ ${esc(T('Nouvelle image dans l’enquête'))}</button>`}</div>
                ${ro(api) ? '' : `<div class="ep8-xrow">${NEG.map(([k, l]) => `<button type="button" class="button small secondary" data-p8neg="${k}">＋ ${esc(T(l))}</button>`).join('')}</div>`}`,
            onSubmit: () => true});
        if (!dg) return;
        const cin = dg.querySelector('[data-p8in]'), cout = dg.querySelector('[data-p8out]');
        async function load() { S.src = toCanvas(await loadImg(api, S.im), 1600); S.base = null; cin.width = S.src.width; cin.height = S.src.height; cin.getContext('2d').drawImage(S.src, 0, 0); run(); }
        function run() {
            const w = S.src.width, h = S.src.height, px = S.src.getContext('2d').getImageData(0, 0, w, h).data, r = C().invertNegative(px, {mode: S.mode, base: S.base});
            if (S.mode === 'color') S.base = r.base;
            cout.width = w; cout.height = h; cout.getContext('2d').putImageData(new ImageData(r.px, w, h), 0, 0); cout.dataset.done = S.mode;
            const sw = dg.querySelector('[data-p8base]'); sw.hidden = S.mode !== 'color'; if (S.base) { sw.style.background = `rgb(${S.base.join(',')})`; sw.title = T('Couleur du film retirée'); }
        }
        dg.addEventListener('change', e => { if (e.target.name === 'img') { S.im = list.find(i => String(i.id) === e.target.value) || S.im; load(); } });
        cin.addEventListener('click', e => { if (S.mode !== 'color') return; const r = cin.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * cin.width), y = Math.floor((e.clientY - r.top) / r.height * cin.height), d = S.src.getContext('2d').getImageData(Math.max(0, x - 2), Math.max(0, y - 2), 5, 5).data;
            const m = [0, 1, 2].map(c => { let s = 0; for (let i = c; i < d.length; i += 4) s += d[i]; return Math.max(1, Math.round(s / (d.length / 4))); }); S.base = m; run(); });
        dg.addEventListener('click', async e => {
            const n = e.target.closest('[data-p8n]'); if (n) { segPick(n); S.mode = n.dataset.p8n; S.base = null; run(); return; }
            if (e.target.closest('[data-p8png]')) { download(await blobOf(cout), `${safeName(api.inq.title)}-positif.png`); return; }
            const a = e.target.closest('[data-p8add]'); if (a && !ro(api)) { a.disabled = true; await addImageCopy(api, cout, {mediaId: S.im.media_id, title: T('{t} (positif)', {t: S.im.media?.title || api.inq.title})}); a.disabled = false; return; }
            const g = e.target.closest('[data-p8neg]'); if (g && !ro(api)) { const [, l, y, w] = NEG.find(x => x[0] === g.dataset.p8neg); g.disabled = true; await api.addClue({kind: 'support', certainty: 'supposed', text: T(l), date_from: y, url: W(w), why: T('Vu en inversant le négatif'), images: {[S.im.id]: 'yes'}}); }
        });
        await load();
    }

    /* ═════════ 7. ✍ Écritures connues de la famille (existait déjà : « L'écriture au dos », amélioré) ═════════ */
    async function writings(api) {
        const list = imgs(api); if (!list.length) return toast(T('Choisis d’abord une image.'), 'error');
        const verso = list.find(i => i.side === 'verso') || api.img || list[0];
        let data = {samples: [], people: []}; try { data = await api.get('writings'); } catch (e) { toast(e.message, 'error'); }
        const S = {im: verso, who: 0, i: 0};
        const dg = dlgOpen({eyebrow: T('✍ ÉCRITURES'), title: T('L’écriture au dos et celles de la famille'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('À gauche l’écriture de la photo, à droite une écriture connue : signatures et lettres de personnes décédées déjà dans l’app. On compare à l’œil — la forme des majuscules, les boucles, la pente. Aucune IA, rien ne part sur Internet.'))}</p>
                ${data.samples.length ? `<div class="ep8-xrow"><label>${esc(T('Image à comparer'))}${imageChoice(api, 'img', S.im.id, list)}</label><label>${esc(T('Personne'))}<select name="who"><option value="0">${esc(T('Toutes'))}</option>${data.people.map(p => `<option value="${p.id}">${esc(p.name)} (${esc(p.life)})</option>`).join('')}</select></label></div>
                <div class="ep8-two"><figure><figcaption>${esc(T('La photo'))}</figcaption><img class="ep8-wimg" data-p8w0 alt=""></figure><figure><figcaption data-p8wcap></figcaption><canvas class="ep8-cv" data-p8w1></canvas></figure></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-p8wprev>← ${esc(T('Précédente'))}</button><span data-p8wn></span><button type="button" class="button small secondary" data-p8wnext>${esc(T('Suivante'))} →</button></div>
                ${ro(api) ? '' : `<div class="ep8-xrow"><button type="button" class="button small secondary" data-p8wyes>＋ ${esc(T('Ressemble à cette écriture (Supposé)'))}</button><button type="button" class="button small secondary" data-p8wno>＋ ${esc(T('Ne ressemble pas'))}</button></div>`}`
                : empty(T('Aucune écriture connue pour l’instant : encadre une signature (zone « signature ») sur un document, ou relie une lettre à une personne décédée.'), '✍')}
                ${ext.photoCompareWith ? `<div class="ep8-xrow"><button type="button" class="button small secondary" data-p8wcmp>↔ ${esc(T('Ouvrir le comparateur d’images'))}</button></div>` : ''}`,
            onSubmit: () => true});
        if (!dg) return;
        const shown = () => data.samples.filter(s => !S.who || s.person_id === S.who);
        async function paint() {
            const left = dg.querySelector('[data-p8w0]'); if (left) left.src = api.mediaSrc(S.im.media);
            const L = shown(), cv = dg.querySelector('[data-p8w1]'); if (!cv) return;
            if (!L.length) { cv.width = cv.height = 1; return; }
            S.i = (S.i + L.length) % L.length; const s = L[S.i];
            dg.querySelector('[data-p8wcap]').textContent = `${s.name} (${s.life}) · ${s.kind === 'signature' ? T('signature') : T('document')}${s.year ? ` · ${s.year}` : ''}`;
            dg.querySelector('[data-p8wn]').textContent = T('{i} sur {n}', {i: S.i + 1, n: L.length});
            const el = await loadSrc(api.mediaSrc({filename: s.filename})), c = toCanvas(el, 900, s.kind === 'signature' ? s : null);
            cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); cv.dataset.sample = String(s.media_id);
        }
        dg.addEventListener('change', e => { if (e.target.name === 'img') { S.im = list.find(i => String(i.id) === e.target.value) || S.im; paint(); } if (e.target.name === 'who') { S.who = Number(e.target.value) || 0; S.i = 0; paint(); } });
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p8wprev]')) { S.i--; paint(); return; }
            if (e.target.closest('[data-p8wnext]')) { S.i++; paint(); return; }
            if (e.target.closest('[data-p8wcmp]')) { ext.photoCompareWith({id: S.im.media_id, filename: S.im.media?.filename, title: S.im.media?.title}); return; }
            const y = e.target.closest('[data-p8wyes],[data-p8wno]'); if (!y || ro(api)) return; const s = shown()[S.i]; if (!s) return; const yes = y.matches('[data-p8wyes]'); y.disabled = true;
            await api.addClue({kind: S.im.side === 'verso' ? 'dos' : 'texte', certainty: 'supposed', text: yes ? T('L’écriture ressemble à celle de {n}', {n: s.name}) : T('L’écriture ne ressemble pas à celle de {n}', {n: s.name}),
                why: T('Comparée à l’œil avec : {t}', {t: [s.title, s.year].filter(Boolean).join(', ') || T('une écriture connue')}), source: 'compare', images: {[S.im.id]: 'yes'}, data: {writing: {person_id: s.person_id, media_id: s.media_id, kind: s.kind, same: yes}}});
        });
        paint();
    }

    /* ═════════ 8. 👪 Enquêter à plusieurs ═════════ */
    function together(api) {
        const privNames = (api.inq.links || []).filter(l => l.private).map(l => String(l.label || '').replace(/\s*\(.*\)$/, '')).filter(Boolean);
        let incoming = null, plan = null;
        const dg = dlgOpen({eyebrow: T('👪 À PLUSIEURS'), title: T('Enquêter à plusieurs'), submitLabel: T('Fermer'), wide: true,
            body: `<fieldset class="ep8-box"><legend>⤓ ${esc(T('Envoyer à un cousin'))}</legend><p class="ui-hint">${esc(T('Un petit fichier avec les indices de l’enquête (sans les photos, sans les visages, sans les noms des vivants). Ton cousin l’ouvre dans sa propre enquête, ajoute ce qu’il sait, et te renvoie son fichier.'))}</p>
                    <label>${esc(T('Ton nom (il le verra)'))}<input name="from" maxlength="80" value="${esc(settings(api).share_from || '')}" placeholder="${esc(T('Jeanne LACOMBE'))}"></label>
                    <div class="ep8-xrow"><button type="button" class="button small" data-p8exp>⤓ ${esc(T('Télécharger le fichier'))}</button><span class="ui-hint">${esc(T('{n} indice(s)', {n: C().shareFile(api.inq, api.clues, {privNames}).clues.length}))}</span></div></fieldset>
                <fieldset class="ep8-box"><legend>⤒ ${esc(T('Recevoir le fichier d’un cousin'))}</legend>${ro(api) ? `<p class="muted"><small>🔒 ${esc(T('Mode consultation : rien ne peut être modifié.'))}</small></p>` : `
                    <label>${esc(T('Son fichier'))}<input type="file" accept=".json,application/json" data-p8imp></label><div data-p8prev aria-live="polite"></div>`}</fieldset>`,
            onSubmit: () => true});
        if (!dg) return;
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p8exp]')) {
                const from = dg.querySelector('[name=from]').value.trim().slice(0, 80);
                if (from !== (settings(api).share_from || '')) await saveSettings(api, {share_from: from});
                const f = C().shareFile(api.inq, api.clues, {from, privNames, now: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)});
                download(new Blob([JSON.stringify(f, null, 1)], {type: 'application/json'}), `${safeName(api.inq.title)}-enquete-a-plusieurs.json`);
                api.post('log_export', {id: api.inq.id, what: 'a-plusieurs'}).catch(() => {}); toast(T('Fichier prêt : envoie-le à ton cousin.')); return;
            }
            const go = e.target.closest('[data-p8merge]'); if (!go || ro(api) || !plan) return;
            const who = dg.querySelector('[name=who]').value.trim(); if (!who) { toast(T('Écris de qui viennent ces indices.'), 'error'); return; }
            const pick = [...dg.querySelectorAll('[data-p8add]:checked')].map(b => plan.add[Number(b.dataset.p8add)]).filter(Boolean); if (!pick.length) { toast(T('Rien de nouveau à fusionner.'), 'error'); return; }
            go.disabled = true;
            try {
                const r = await api.post('clue_import', {id: api.inq.id, from: who, clues: pick}); await api.reload();
                dg.querySelector('[data-p8prev]').innerHTML = `<p data-p8done>✓ ${esc(T('{a} indice(s) apporté(s) par {n} ajouté(s) ; {d} doublon(s) laissé(s) de côté.', {a: r.added.length, n: who, d: r.dup.length + plan.dup.length}))}</p>`;
                undoToast(T('Indices de {n} fusionnés', {n: who}), {undo: async () => { await api.post('clue_import_undo', {id: api.inq.id, batch: r.batch}); await api.reload(); }});
            } catch (err) { toast(err.message, 'error'); go.disabled = false; }
        });
        dg.addEventListener('change', async e => {
            if (!e.target.matches('[data-p8imp]')) return; const file = e.target.files?.[0], out = dg.querySelector('[data-p8prev]'); if (!file) return;
            incoming = C().readShare(await file.text());
            if (!incoming.ok) { plan = null; out.innerHTML = empty(T('Ce fichier n’est pas un fichier « Enquêter à plusieurs ».'), '⚠️'); return; }
            plan = C().mergePlan(api.clues, incoming.clues);
            out.innerHTML = `<p>${esc(T('Enquête « {t} » : {n} indice(s).', {t: incoming.title || '…', n: incoming.clues.length}))}</p>
                <label>${esc(T('Apporté par'))}<input name="who" maxlength="80" value="${esc(incoming.from)}" required></label>
                ${plan.add.length ? `<p><b>${esc(T('Nouveaux'))}</b></p><ul class="ep8-imp">${plan.add.map((c, i) => `<li><label class="ep8-check"><input type="checkbox" data-p8add="${i}" checked>${esc(c.text)} <small class="muted">${esc(T(api.CERT?.[c.certainty]?.[0] || ''))}</small></label></li>`).join('')}</ul>` : ''}
                ${plan.dup.length ? `<p><b>${esc(T('Déjà dans l’enquête (doublons, laissés de côté)'))}</b></p><ul class="ep8-imp is-dup">${plan.dup.map(d => `<li data-p8dup>${esc(d.clue.text)} <small class="muted">${esc(d.num ? T('déjà : indice {n}', {n: d.num}) : T('déjà : un autre indice du fichier'))}</small></li>`).join('')}</ul>` : ''}
                ${plan.add.length ? `<div class="ep8-xrow"><button type="button" class="button small" data-p8merge>👪 ${esc(T('Fusionner {n} indice(s)', {n: plan.add.length}))}</button></div>` : empty(T('Rien de nouveau : tous ces indices sont déjà dans l’enquête.'), '✓')}`;
        });
    }

    /* ═════════ la grille, les questions, l'aiguillage ═════════ */
    // mêmes noms de groupe que heritage-enquete-photo-aides.js : la grille les range dans ces groupes
    const AIDES = [
        ['📷 Lire la photo elle-même', [['relief3d', '👓', 'Voir en relief (stéréo)'], ['negatif', '🎞', 'Négatif → positif']]],
        ['👪 Avec la famille, et apprendre', [['plusieurs', '👪', 'Enquêter à plusieurs']]],
        ['🌦 Le ciel et le temps', [['saison', '🍂', 'Quelle saison ?'], ['heure', '🕰', 'Quelle heure ?']]],
        ['✨ Et encore', [['panorama', '🧵', 'Panorama']]]];
    const OPEN = {saison: season, heure: clock, relief3d: stereo, panorama, negatif: negative, ecriture: writings, plusieurs: together};
    const READONLY = Object.keys(OPEN);
    function stepButtons(k, mk) {
        const b = (key, label) => mk(`data-ep-aide="${key}"`, label), row = list => `<div class="ep-row ep-plusrow">${list.join('')}</div>`;
        return {support: row([b('negatif', T('🎞 Négatif → positif')), b('relief3d', T('👓 Voir en relief (stéréo)'))]),
            lieu: row([b('panorama', T('🧵 Panorama'))]),
            date: row([b('saison', T('🍂 Quelle saison ?')), b('heure', T('🕰 Quelle heure ?'))]),
            conclusion: row([b('plusieurs', T('👪 Enquêter à plusieurs'))])}[k] || '';
    }
    function install() {
        const P = ext.enquetePhotoPlus; if (!P) return false; if (P._plus8) return true; P._plus8 = true;
        P.AIDES.push(...AIDES); (P.READONLY = P.READONLY || []).push(...READONLY);
        const has0 = P.has, open0 = P.open, step0 = P.stepButtons;
        P.has = k => Object.prototype.hasOwnProperty.call(OPEN, k) || has0(k);
        P.open = (k, api) => (OPEN[k] ? OPEN[k](api) : open0(k, api));
        P.stepButtons = (k, mk) => (step0 ? step0(k, mk) : '') + stepButtons(k, mk);
        return true;
    }
    if (!install()) setTimeout(install, 0);
    ext.enquetePhotoPlus8 = {AIDES, OPEN, READONLY, install, season, clock, stereo, panorama, negative, writings, together};
})();
