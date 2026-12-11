/* LCNDA — 🔎 Enquête photo : 20 aides de plus. Chargé après heritage-enquete-photo-plus8.js ; s'ajoute à la grille des aides — chacune
 * DANS le groupe qui lui va (même nom de groupe : heritage-enquete-photo-aides.js les range ensemble) — et aux boutons des questions
 * guidées (ext.enquetePhotoPlus). Calculs : app-enquete-photo-core9.js. Serveur : lib/enquete_photo_plus9.php (GET ep&op=p9_people,
 * p9_extremes, p9_house ; POST ep_write op=p9_voice_save, p9_voice_delete). Essai : tests/test-enquete-photo-plus9.js.
 *  🎖 Les gens et les objets : 🪙 pièces et billets · 💍 bague ou alliance ;
 *  🌦 Le ciel et le temps : 📅 calendrier au mur · 🧭 l'ombre → la latitude · 🌊 crue ou neige exceptionnelle ;
 *  🏘 Le lieu en détail : 🔌 fils électriques, téléphone · 🏠 numéro de maison → qui y habitait ;
 *  📷 Lire la photo elle-même : 🔁 remettre à l'endroit · 📐 format du tirage · 🎞 codes au bord du film · 🖼 bords du tirage · 💥 flash ou jour ;
 *  👔 Les gens, et relier : 💒 places d'une photo de noce · 🐕 le même animal ;
 *  👪 Qui, et dans quel ordre : 🔀 remettre dans l'ordre (existait déjà : 📒 classement d'un album ; ici avec des contraintes avant / après,
 *     l'ordre proposé tout seul et les incohérences signalées, même ordre enregistré) · 👶 bébé ou grossesse → naissances proches ;
 *  🔍 Encore sur l'image : 🎨 raviver les couleurs ; 🧠 Mieux raisonner : ⚠ impossibilités (pas encore né, déjà mort) ;
 *  👪 Avec la famille : 🎙 témoignage au micro ; 🗺 Retrouver le lieu : 🛩 photos aériennes anciennes (le lien IGN existait déjà, sans
 *     les coordonnées, dans 🗺 Cadastre et vieux plans : ici il s'ouvre sur le lieu de l'enquête).
 * Chaque aide : un indice « Supposé » par défaut (↶ Annuler) ; en consultation et pour un invité, tout se lit, rien ne s'écrit.
 * Rien ne part sur Internet : seulement des liens ↗ officiels qu'on clique soi-même ; jamais de visages, jamais de propriétaire de plaque.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, C = () => window.LCNDA_EP_CORE, K = () => window.LCNDA_EP_CORE9, X = () => ext.enquetePhotoAides || {};
    const T = (s, v) => { if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number.isInteger(x) && x >= 1000 && x <= 2200 ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const empty = (t, icon = '🔍') => (A().empty ? A().empty(t, {icon}) : `<p class="empty-line">${esc(t)}</p>`);
    const dlgOpen = o => { const d = ext.openDialog?.(o); d?.classList.add('ep8-dlg', 'ep9-dlg'); return d; };
    const seg = (label, items, cls = '') => (UI().segmented ? UI().segmented({label, cls, items}) : `<span class="ep8-seg ${cls}">${items.map(i => `<button type="button" class="button small secondary${i.on ? ' is-active' : ''}" ${i.attrs}>${i.html}</button>`).join('')}</span>`);
    const segPick = b => (UI().segPick ? UI().segPick(b) : b.parentElement?.querySelectorAll('button').forEach(x => x.classList.toggle('is-active', x === b)));
    const src = (u, n) => (u ? `<a class="ep9-src" href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(n || T('Source'))}</a>` : '');
    const CERTS = [['proven', 'Prouvé'], ['probable', 'Probable'], ['supposed', 'Supposé']];
    const certSeg = (on = 'supposed') => `<div class="ep8-cert"><span class="pk-lab">${esc(T('Certitude'))}</span>${seg(T('Certitude'), CERTS.map(([k, l]) => ({on: k === on, attrs: `data-p9c="${k}"`, html: esc(T(l))})))}<input type="hidden" name="p9c" value="${on}"></div>`;
    const bindCert = dg => dg.addEventListener('click', e => { const b = e.target.closest('[data-p9c]'); if (!b) return; segPick(b); const h = dg.querySelector('[name=p9c]'); if (h) h.value = b.dataset.p9c; });
    const certOf = dg => dg.querySelector('[name=p9c]')?.value || 'supposed';
    const download = (blob, name) => { const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: name}); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const safeName = s => (A().safeExportFilename ? A().safeExportFilename(s) : String(s || 'enquete').replace(/[^\w-]+/g, '-'));
    const imgs = api => api.images.filter(im => im.media?.media_type === 'image' && im.media.filename && !im.media.missing);
    const settings = api => api.inq.settings || {};
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    const yearRange = (a, b) => (a == null && b == null ? '?' : a === b || b == null ? String(a) : a == null ? T('avant {y}', {y: b}) : `${a}–${b}`);
    const imageChoice = (api, name, cur, list = imgs(api)) => `<select name="${name}">${list.map(im => `<option value="${im.id}" ${im.id === cur ? 'selected' : ''}>${esc(api.letterOf(im))} · ${esc(im.label || im.media?.title || '')}</option>`).join('')}</select>`;
    async function loadImg(api, im) { const el = new Image(); el.src = api.mediaSrc(im.media); await el.decode().catch(() => new Promise(r => { el.onload = r; el.onerror = r; })); return el; }
    function toCanvas(el, max = 1200) { const k = Math.min(1, max / Math.max(el.naturalWidth || 1, el.naturalHeight || 1)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round((el.naturalWidth || 1) * k)); cv.height = Math.max(1, Math.round((el.naturalHeight || 1) * k)); cv.getContext('2d').drawImage(el, 0, 0, cv.width, cv.height); return cv; }
    const blobOf = cv => new Promise(r => cv.toBlob(r, 'image/png'));
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const ro = api => api.ro || kiosk() || !!window.LCNDA_GUEST;
    const offline = api => kiosk() || !!window.LCNDA_GUEST || !!api.privacy?.blocked; // rien vers Internet, même un lien
    const placeOf = api => X().placeOf?.(api) || null;
    const yearWin = api => X().yearWin?.(api) || {from: null, to: null};
    const plusBtn = attr => `<button type="button" class="button small secondary" ${attr}>＋ ${esc(T('Indice'))}</button>`;
    const roNote = () => `<p class="muted"><small>🔒 ${esc(T('Mode consultation : rien ne peut être modifié.'))}</small></p>`;
    async function saveSettings(api, patch) {
        if (ro(api)) return;
        const s = {...(api.inq.settings || {}), ...patch}; api.inq.settings = s;
        try { await api.post('update', {id: api.inq.id, settings: s}); } catch (e) { toast(e.message, 'error'); }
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
    /** les personnes de la photo (repérées, reliées, proposées) avec leurs proches datés */
    async function people(api) { try { return (await api.get('p9_people')).people || []; } catch (e) { toast(e.message, 'error'); return []; } }
    const life = p => `${p.birth ?? '?'}-${p.death ?? ''}`;
    const personSelect = (list, name = 'who') => `<select name="${name}">${list.map(p => `<option value="${p.id}">${esc(p.name)} (${esc(life(p))})</option>`).join('')}</select>`;
    const winInputs = w => `<div class="ep8-xrow"><label>${esc(T('De'))}<input name="wfrom" inputmode="numeric" value="${esc(w.from ?? '')}" placeholder="1850"></label><label>${esc(T('À'))}<input name="wto" inputmode="numeric" value="${esc(w.to ?? '')}" placeholder="2000"></label></div>`;
    const winRead = dg => { const v = n => { const x = Number(dg.querySelector(`[name=${n}]`)?.value); return Number.isInteger(x) && x >= 1000 && x <= 2200 ? x : null; }; return {from: v('wfrom'), to: v('wto')}; };

    /* ═════════ 1. 🪙 pièces et billets ═════════ */
    function coins(api) {
        const L = K().COINS;
        const dg = dlgOpen({eyebrow: T('🪙 PIÈCES ET BILLETS'), title: T('Pièces et billets visibles'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une pièce ou un billet sur la photo (dans une main, sur une table, dans une vitrine) : la photo n’est pas plus ancienne que lui.'))}</p>
                <ul class="ep9-list">${L.map(c => `<li><span><b>${esc(T(c.n))}</b> <small class="muted">${esc(c.from ? T('pas avant {y}', {y: c.from}) : '')}${c.to ? ` · ${esc(T('jusqu’en {y}', {y: c.to}))}` : ''}</small> ${src(c.url, 'Wikipédia')}</span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p9coin="${c.k}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ul>
                <fieldset class="ep8-box"><legend>${esc(T('L’année lue sur la pièce'))}</legend><div class="ep8-xrow"><label>${esc(T('Année'))}<input name="year" inputmode="numeric" placeholder="1921"></label>${ro(api) ? '' : `<button type="button" class="button small" data-p9cy>＋ ${esc(T('Pas avant cette année'))}</button>`}</div></fieldset>
                ${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        dg.addEventListener('click', async e => {
            const b = e.target.closest('[data-p9coin]'); if (b && !ro(api)) { const c = L.find(x => x.k === b.dataset.p9coin); b.disabled = true; await keep(api, {kind: 'objet', text: T(c.n), date_from: c.from ?? null, date_to: c.to ?? null, url: c.url, why: T('Vu sur la photo'), data: {coin: c.k}}, dg); return; }
            const y = e.target.closest('[data-p9cy]'); if (y && !ro(api)) { const v = Number(dg.querySelector('[name=year]').value); if (!(v >= 1000 && v <= 2200)) return toast(T('Écris une année (ex. 1921).'), 'error');
                y.disabled = true; await keep(api, {kind: 'objet', text: T('Pièce datée de {y} : pas avant {y}', {y: v}), date_from: v, why: T('Année lue sur une pièce visible'), data: {coin: 'year', year: v}}, dg); y.disabled = false; }
        });
    }

    /* ═════════ 2. 📅 calendrier ou date au mur ═════════ */
    function calendar(api) {
        const w = yearWin(api);
        const dg = dlgOpen({eyebrow: T('📅 CALENDRIER'), title: T('Un calendrier ou une date au mur'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Un calendrier des postes, une éphéméride, une date au tableau noir : on la lit. Si on ne voit que la grille du mois, le jour où il commence suffit à retrouver les années possibles.'))}</p>
                <fieldset class="ep8-box"><legend>${esc(T('La date se lit'))}</legend><div class="ep8-xrow"><label>${esc(T('Jour'))}<input name="d" inputmode="numeric" placeholder="14"></label><label>${esc(T('Mois'))}<select name="m"><option value="">—</option>${MONTHS.map((m, i) => `<option value="${i + 1}">${esc(T(m))}</option>`).join('')}</select></label><label>${esc(T('Année'))}<input name="y" inputmode="numeric" placeholder="1936"></label>${ro(api) ? '' : `<button type="button" class="button small" data-p9cdate>＋ ${esc(T('Indice'))}</button>`}</div></fieldset>
                <fieldset class="ep8-box"><legend>${esc(T('Seulement la grille du mois'))}</legend><div class="ep8-xrow"><label>${esc(T('Mois'))}<select name="gm">${MONTHS.map((m, i) => `<option value="${i + 1}">${esc(T(m))}</option>`).join('')}</select></label><label>${esc(T('Le 1er tombe un'))}<select name="gd">${DAYS.map((d, i) => `<option value="${i}">${esc(T(d))}</option>`).join('')}</select></label><label>${esc(T('Jours dans le mois'))}<select name="gn"><option value="">${esc(T('je ne sais pas'))}</option>${[28, 29, 30, 31].map(n => `<option>${n}</option>`).join('')}</select></label></div>
                ${winInputs({from: w.from ?? 1850, to: w.to ?? 2000})}<div class="ep8-out" data-p9cal aria-live="polite"></div>${ro(api) ? '' : `<button type="button" class="button small" data-p9cgrid>＋ ${esc(T('Indice'))}</button>`}</fieldset>
                ${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let years = [];
        const calc = () => { const m = Number(dg.querySelector('[name=gm]').value), d = Number(dg.querySelector('[name=gd]').value), n = Number(dg.querySelector('[name=gn]').value) || null, ww = winRead(dg);
            years = K().calendarYears(m, d, ww.from ?? 1850, ww.to ?? 2000, {days: n});
            dg.querySelector('[data-p9cal]').innerHTML = years.length ? `<p><b>${esc(T('{m} commence un {d} en : {l}', {m: T(MONTHS[m - 1]), d: T(DAYS[d]), l: years.join(', ')}))}</b></p>` : empty(T('Aucune année ne colle dans cette fourchette.'), '📅'); };
        dg.addEventListener('input', e => { if (e.target.closest('[name=gm],[name=gd],[name=gn],[name=wfrom],[name=wto]')) calc(); });
        dg.addEventListener('change', e => { if (e.target.closest('select')) calc(); });
        dg.addEventListener('click', async e => {
            if (ro(api)) return;
            if (e.target.closest('[data-p9cdate]')) { const d = Number(dg.querySelector('[name=d]').value) || null, m = Number(dg.querySelector('[name=m]').value) || null, y = Number(dg.querySelector('[name=y]').value) || null;
                if (!m && !y) return toast(T('Écris au moins le mois ou l’année.'), 'error');
                const txt = [d, m ? T(MONTHS[m - 1]) : '', y].filter(Boolean).join(' ');
                await keep(api, {kind: 'date', text: T('Calendrier au mur : {d}', {d: txt}), date_from: y && y >= 1000 ? y : null, date_to: y && y >= 1000 ? y : null, why: T('Lu sur un calendrier visible'), data: {calendar: {d, m, y}}}, dg); return; }
            if (e.target.closest('[data-p9cgrid]')) { if (!years.length) return toast(T('Aucune année ne colle dans cette fourchette.'), 'error'); const m = Number(dg.querySelector('[name=gm]').value), d = Number(dg.querySelector('[name=gd]').value);
                await keep(api, {kind: 'date', text: T('Calendrier : {m} commence un {d} → {l}', {m: T(MONTHS[m - 1]), d: T(DAYS[d]), l: years.slice(0, 12).join(', ')}), date_from: years[0], date_to: years[years.length - 1], why: T('Grille du mois vue sur un calendrier'), data: {calendar: {m, first: d, years}}}, dg); }
        });
        calc();
    }

    /* ═════════ 3. 🔌 fils électriques, téléphone ═════════ */
    async function wires(api) {
        const pl = placeOf(api), Wd = K().WIRES;
        const dg = dlgOpen({eyebrow: T('🔌 FILS ET POTEAUX'), title: T('Fils électriques ou du téléphone'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Des fils tendus entre des poteaux, des isolateurs sur un mur : la photo est prise après l’arrivée de l’électricité ou du téléphone dans la commune.'))}</p>
                ${Object.entries(Wd).map(([k, w]) => `<fieldset class="ep8-box" data-p9w="${k}"><legend>${esc(T(w.n))}</legend><p>${esc(T('En France : pas avant {a} ; à la campagne, surtout après {b}.', {a: w.from, b: w.rural}))} ${src(w.url, 'Wikipédia')}</p>
                    <div data-p9wl>${pl?.id ? (UI().spinner ? UI().spinner(T('Recherche…')) : '') : `<p class="muted"><small>${esc(T('Pas encore de lieu dans l’enquête : seulement la fourchette nationale.'))}</small></p>`}</div>
                    ${ro(api) ? '' : `<div class="ep8-xrow"><button type="button" class="button small secondary" data-p9wn="${k}">＋ ${esc(T('Pas avant {y} (France)', {y: w.from}))}</button></div>`}</fieldset>`).join('')}
                ${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let evs = [];
        if (pl?.id) { try { evs = (await api.get('local_events', {place_id: pl.id, from: 1860, to: 1970})).events || []; } catch (_) { evs = []; } }
        Object.keys(Wd).forEach(k => { const host = dg.querySelector(`[data-p9w="${k}"] [data-p9wl]`); if (!host || !pl?.id) return; const h = K().wireHints(evs, k);
            host.innerHTML = h.length ? `<p><b>${esc(T('Ce que l’app sait de la commune :'))}</b></p><ul class="ep9-list">${h.map((x, i) => `<li><span>${esc(x.title)} <small class="muted">${esc(x.from ?? '')}</small> ${src(x.url)}</span>${ro(api) || x.from == null ? '' : `<button type="button" class="button small secondary" data-p9wh="${k}:${i}">＋ ${esc(T('Pas avant {y}', {y: x.from}))}</button>`}</li>`).join('')}</ul>`
                : `<p class="muted"><small>${esc(T('Rien dans l’app pour {p} : la fourchette nationale reste la meilleure piste.', {p: pl.name || ''}))}</small></p>`; host.dataset.hints = JSON.stringify(h); });
        dg.addEventListener('click', async e => {
            if (ro(api)) return;
            const n = e.target.closest('[data-p9wn]'); if (n) { const w = Wd[n.dataset.p9wn]; n.disabled = true; await keep(api, {kind: 'objet', text: T('{n} : pas avant {y}', {n: T(w.n), y: w.from}), date_from: w.from, url: w.url, why: T('Fourchette nationale (France)'), data: {wires: n.dataset.p9wn}}, dg); return; }
            const h = e.target.closest('[data-p9wh]'); if (h) { const [k, i] = h.dataset.p9wh.split(':'), x = JSON.parse(dg.querySelector(`[data-p9w="${k}"] [data-p9wl]`).dataset.hints || '[]')[Number(i)]; if (!x) return; h.disabled = true;
                await keep(api, {kind: 'objet', text: T('{n} : pas avant {y}', {n: T(Wd[k].n), y: x.from}), date_from: x.from, url: x.url || Wd[k].url, why: T('D’après l’app : {t}', {t: x.title}), data: {wires: k, local: true}}, dg); }
        });
    }

    /* ═════════ 4. 🔁 remettre à l'endroit ═════════ */
    async function mirror(api) {
        const list = imgs(api); if (!list.length) return toast(T('Choisis d’abord une image.'), 'error');
        const S = {im: api.img && list.includes(api.img) ? api.img : list[0], out: null};
        const dg = dlgOpen({eyebrow: T('🔁 À L’ENDROIT'), title: T('Remettre l’image à l’endroit'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Les daguerréotypes, ferrotypes et ambrotypes sont souvent inversés comme dans un miroir : texte à l’envers, boutons de veste du mauvais côté, raie des cheveux qui change de côté. On retourne une copie ; l’originale ne change pas.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Image'))}${imageChoice(api, 'img', S.im.id, list)}</label></div>
                <div class="ep8-two"><figure><figcaption>${esc(T('Telle quelle'))}</figcaption><canvas class="ep8-cv" data-p9in></canvas></figure><figure><figcaption>${esc(T('À l’endroit'))}</figcaption><canvas class="ep8-cv" data-p9out></canvas></figure></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-p9png>⤓ PNG</button>${ro(api) ? '' : `<button type="button" class="button small" data-p9add>＋ ${esc(T('Nouvelle image à l’endroit (copie)'))}</button>`}</div>
                ${ro(api) ? roNote() : `<div class="ep8-xrow">${K().MIRROR_PROCESSES.map(p => `<button type="button" class="button small secondary" data-p9proc="${p.k}">＋ ${esc(T(p.n))}</button>`).join('')}</div>`}
                <p class="ui-hint">${K().MIRROR_PROCESSES.map(p => src(p.url, T(p.n))).join(' ')}</p>`, onSubmit: () => true});
        if (!dg) return;
        const cin = dg.querySelector('[data-p9in]'), cout = dg.querySelector('[data-p9out]');
        async function load() { const c = toCanvas(await loadImg(api, S.im), 1400), w = c.width, h = c.height; cin.width = cout.width = w; cin.height = cout.height = h; cin.getContext('2d').drawImage(c, 0, 0);
            cout.getContext('2d').putImageData(new ImageData(K().flipH(c.getContext('2d').getImageData(0, 0, w, h).data, w, h), w, h), 0, 0); cout.dataset.done = '1'; }
        dg.addEventListener('change', e => { if (e.target.name === 'img') { S.im = list.find(i => String(i.id) === e.target.value) || S.im; load(); } });
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p9png]')) { download(await blobOf(cout), `${safeName(api.inq.title)}-a-l-endroit.png`); return; }
            if (ro(api)) return;
            const a = e.target.closest('[data-p9add]'); if (a) { a.disabled = true; await addImageCopy(api, cout, {mediaId: S.im.media_id, title: T('{t} (à l’endroit)', {t: S.im.media?.title || api.inq.title})}); a.disabled = false; return; }
            const p = e.target.closest('[data-p9proc]'); if (p) { const x = K().MIRROR_PROCESSES.find(q => q.k === p.dataset.p9proc); p.disabled = true;
                await keep(api, {kind: 'support', text: T(x.n), date_from: x.from, date_to: x.to ?? null, url: x.url, why: T('Image inversée comme dans un miroir'), images: {[S.im.id]: 'yes'}, data: {mirror: x.k}}); }
        });
        await load();
    }

    /* ═════════ 5. 💒 les places d'une photo de noce ═════════ */
    async function wedding(api) {
        const slots = K().WEDDING_SLOTS, P = await people(api);
        const names = [...new Map(P.flatMap(p => [p, ...(p.spouses || []), ...(p.parents || [])]).filter(p => p && p.id && p.name).map(p => [p.id, p])).values()];
        let cur = slots[0];
        const dg = dlgOpen({eyebrow: T('💒 PHOTO DE NOCE'), title: T('Qui est où sur une photo de mariage ?'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Les places les plus habituelles : ce sont des hypothèses, pas des règles. Clique une place pour la voir, puis note qui pourrait y être.'))}</p>
                <svg class="ep9-wed" viewBox="0 0 100 100" role="img" aria-label="${esc(T('Schéma d’une photo de noce'))}"><rect x="1" y="1" width="98" height="98" fill="none" stroke="currentColor" stroke-width="0.8"/>
                ${slots.map(s => `<g data-p9slot="${s.k}" tabindex="0" role="button"><circle cx="${s.x}" cy="${s.y}" r="5.5"/><text x="${s.x}" y="${s.y + 10}" text-anchor="middle" font-size="3.6">${esc(T(s.n))}</text></g>`).join('')}</svg>
                <div class="ep8-out" data-p9slotout aria-live="polite"></div>
                ${ro(api) ? roNote() : `<div class="ep8-xrow"><label>${esc(T('Qui ?'))}${names.length ? `<select name="who"><option value="">—</option>${names.map(p => `<option value="${p.id}">${esc(p.name)} (${esc(life(p))})</option>`).join('')}</select>` : ''}</label><label>${esc(T('ou un nom'))}<input name="whotxt" maxlength="120" placeholder="Jeanne LACOMBE"></label><button type="button" class="button small" data-p9wed>＋ ${esc(T('Indice'))}</button></div>${certSeg()}`}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        const show = () => { dg.querySelectorAll('[data-p9slot]').forEach(g => g.classList.toggle('is-on', g.dataset.p9slot === cur.k));
            dg.querySelector('[data-p9slotout]').innerHTML = `<p><b>${esc(T(cur.n))}</b> — ${esc(T(cur.hint))}</p>`; };
        dg.addEventListener('click', async e => {
            const g = e.target.closest('[data-p9slot]'); if (g) { cur = slots.find(s => s.k === g.dataset.p9slot) || cur; show(); return; }
            if (!e.target.closest('[data-p9wed]') || ro(api)) return;
            const id = Number(dg.querySelector('[name=who]')?.value) || 0, p = names.find(x => x.id === id), n = p?.name || dg.querySelector('[name=whotxt]').value.trim();
            if (!n) return toast(T('Choisis ou écris un nom.'), 'error');
            await keep(api, {kind: 'gens', text: T('Peut-être {n} : {r}', {n, r: T(cur.n).toLowerCase()}), why: T('Place habituelle sur une photo de noce : {h}', {h: T(cur.hint)}), data: {wedding: {role: cur.k}, person_id: p?.id || null}}, dg);
        });
        dg.addEventListener('keydown', e => { const g = e.target.closest?.('[data-p9slot]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', {bubbles: true})); } });
        show();
    }

    /* ═════════ 6. 🐕 le même animal sur plusieurs photos ═════════ */
    function animal(api) {
        const list = imgs(api), L = K().ANIMALS;
        const dg = dlgOpen({eyebrow: T('🐕 LE MÊME ANIMAL'), title: T('Le même animal sur plusieurs photos'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Le même chien, le même cheval sur plusieurs photos : elles sont prises du vivant de l’animal, donc proches dans le temps. Une photo datée donne la fourchette des autres.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('L’animal'))}<select name="kind">${L.map(a => `<option value="${a.k}">${esc(T(a.n))}</option>`).join('')}</select></label><label>${esc(T('Vit environ (ans)'))}<input name="life" inputmode="numeric" value="${L[0].life}"></label><span data-p9asrc>${src(L[0].url, 'Wikipédia')}</span></div>
                <div class="ep8-picks">${list.map((im, i) => `<label class="ep8-check"><input type="checkbox" data-p9ai="${im.id}" ${i < 2 ? 'checked' : ''}>${esc(api.letterOf(im))} · ${esc(im.label || im.media?.title || '')}</label>`).join('')}</div>
                <div class="ep8-out" data-p9aout aria-live="polite"></div>${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small" data-p9akeep>＋ ${esc(T('Indice'))}</button></div>${certSeg()}`}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let r = null;
        const calc = () => { const ids = [...dg.querySelectorAll('[data-p9ai]:checked')].map(b => b.dataset.p9ai), W0 = C().imageWindows(api.clues, ids), life0 = Number(dg.querySelector('[name=life]').value) || 0;
            const ws = ids.map(id => W0[id]).filter(w => w && (w.from != null || w.to != null)); r = ids.length >= 2 ? K().animalWindow(life0, ws) : null;
            dg.querySelector('[data-p9aout]').innerHTML = !r ? empty(T('Coche au moins deux images et la durée de vie.'), '🐕')
                : `<p><b>${esc(T('Ces {n} photos sont prises à moins de {g} ans d’écart.', {n: ids.length, g: r.gap}))}</b></p>${r.from != null ? `<p>${esc(T('D’après les photos déjà datées : entre {a} et {b}.', {a: r.from, b: r.to}))}</p>` : ''}${r.conflict ? `<p data-p9aconf>⚠️ ${esc(T('Les dates déjà notées sont trop éloignées pour le même animal : est-ce bien lui ?'))}</p>` : ''}`; };
        dg.addEventListener('change', e => { if (e.target.name === 'kind') { const a = L.find(x => x.k === e.target.value); dg.querySelector('[name=life]').value = a.life; dg.querySelector('[data-p9asrc]').innerHTML = src(a.url, 'Wikipédia'); } calc(); });
        dg.addEventListener('input', e => { if (e.target.name === 'life') calc(); });
        dg.addEventListener('click', async e => {
            if (!e.target.closest('[data-p9akeep]') || ro(api)) return; if (!r) return toast(T('Coche au moins deux images et la durée de vie.'), 'error');
            const ids = [...dg.querySelectorAll('[data-p9ai]:checked')].map(b => Number(b.dataset.p9ai)), a = L.find(x => x.k === dg.querySelector('[name=kind]').value);
            await keep(api, {kind: 'objet', text: T('Le même {a} sur {l} : photos à moins de {g} ans d’écart', {a: T(a.n).toLowerCase(), l: list.filter(im => ids.includes(im.id)).map(im => api.letterOf(im)).join(', '), g: r.gap}),
                date_from: r.from, date_to: r.to, url: a.url, why: T('Durée de vie habituelle : environ {g} ans', {g: r.gap}), images: Object.fromEntries(ids.map(id => [id, 'yes'])), data: {animal: {kind: a.k, life: r.gap}}}, dg);
        });
        calc();
    }

    /* ═════════ 7. 🔀 remettre dans l'ordre (📒 classement d'un album existait déjà : ici, les contraintes avant / après) ═════════ */
    function order(api) {
        const list = imgs(api); if (list.length < 2) return toast(T('Il faut au moins deux images dans l’enquête.'), 'error');
        const byId = id => list.find(im => String(im.id) === String(id)), saved = (settings(api).albumOrder || []).map(String).filter(id => byId(id));
        let ord = [...saved, ...list.map(im => String(im.id)).filter(id => !saved.includes(id))], cons = (settings(api).order9 || []).filter(c => byId(c.a) && byId(c.b));
        const W0 = C().imageWindows(api.clues, list.map(im => im.id)), L = id => api.letterOf(byId(id));
        const dg = dlgOpen({eyebrow: T('🔀 DANS L’ORDRE'), title: T('Remettre les photos dans l’ordre'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Glisse les photos (ou ↑ ↓) dans l’ordre où elles ont été prises. Note ce que tu sais : « A avant B » (l’enfant a grandi, la maison est construite…). Les fenêtres de dates des indices comptent aussi ; ce qui se contredit est signalé.'))}</p>
                <ol class="ep9-order" data-p9ord></ol>
                ${ro(api) ? '' : `<fieldset class="ep8-box"><legend>${esc(T('Ce que je sais'))}</legend><div class="ep8-xrow"><label>${esc(T('Photo'))}<select name="ca">${list.map(im => `<option value="${im.id}">${esc(api.letterOf(im))}</option>`).join('')}</select></label><span>${esc(T('avant'))}</span><label>${esc(T('Photo'))}<select name="cb">${list.map((im, i) => `<option value="${im.id}" ${i === 1 ? 'selected' : ''}>${esc(api.letterOf(im))}</option>`).join('')}</select></label><label>${esc(T('Parce que'))}<input name="cwhy" maxlength="160" placeholder="${esc(T('l’enfant a grandi'))}"></label><button type="button" class="button small secondary" data-p9cadd>＋ ${esc(T('Ajouter'))}</button></div></fieldset>`}
                <ul class="ep9-list" data-p9cons></ul><div class="ep8-out" data-p9oout aria-live="polite"></div>
                ${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small secondary" data-p9osug>🪄 ${esc(T('Proposer un ordre'))}</button><button type="button" class="button small" data-p9okeep>＋ ${esc(T('Indice : ordre supposé'))}</button></div>`}`, onSubmit: () => true});
        if (!dg) return;
        const paint = () => {
            const issues = K().orderIssues(ord, cons, W0), bad = new Set(issues.flatMap(c => [c.a, c.b])), cyc = K().orderSuggest(ord, cons, W0).cycle;
            dg.querySelector('[data-p9ord]').innerHTML = ord.map((id, i) => { const im = byId(id), w = W0[id] || {}; return `<li draggable="${ro(api) ? 'false' : 'true'}" data-p9oi="${id}" class="${bad.has(id) ? 'is-bad' : ''}"><b>${esc(api.letterOf(im))}</b><span>${esc(im.label || im.media?.title || '')} <small class="muted">${esc(w.from != null || w.to != null ? yearRange(w.from, w.to) : '')}</small></span>${ro(api) ? '' : `<span class="ep9-ud"><button type="button" class="button small secondary" data-p9up="${i}" aria-label="${esc(T('Monter'))}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="button small secondary" data-p9dn="${i}" aria-label="${esc(T('Descendre'))}" ${i < ord.length - 1 ? '' : 'disabled'}>↓</button></span>`}</li>`; }).join('');
            dg.querySelector('[data-p9cons]').innerHTML = cons.map((c, i) => `<li><span>${esc(T('{a} avant {b}', {a: L(c.a), b: L(c.b)}))}${c.why ? ` <small class="muted">(${esc(c.why)})</small>` : ''}</span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p9cdel="${i}" aria-label="${esc(T('Retirer'))}">✕</button>`}</li>`).join('');
            dg.querySelector('[data-p9oout]').innerHTML = (cyc.length ? `<p data-p9cycle>⚠️ ${esc(T('Des contraintes se contredisent (boucle) : {l}.', {l: cyc.map(L).join(', ')}))}</p>` : '')
                + (issues.length ? `<p><b>⚠️ ${esc(T('{n} incohérence(s) :', {n: issues.length}))}</b></p><ul data-p9issues>${issues.map(c => `<li>${esc(c.auto ? T('{a} devrait venir avant {b} (dates des indices)', {a: L(c.a), b: L(c.b)}) : T('{a} devrait venir avant {b} ({w})', {a: L(c.a), b: L(c.b), w: c.why || T('contrainte notée')}))}</li>`).join('')}</ul>` : `<p data-p9ok>✓ ${esc(T('L’ordre respecte tout ce qui est noté.'))}</p>`);
        };
        const setOrder = o => { const before = ord.slice(); ord = o.map(String); paint(); if (ro(api)) return; saveSettings(api, {albumOrder: ord.map(Number)}); undoToast(T('Ordre enregistré'), {undo: async () => { ord = before; paint(); await saveSettings(api, {albumOrder: ord.map(Number)}); }}); };
        const setCons = c => { const before = cons.slice(); cons = c; paint(); saveSettings(api, {order9: cons}); return before; };
        dg.addEventListener('click', async e => {
            if (ro(api)) return;
            const u = e.target.closest('[data-p9up]'), d = e.target.closest('[data-p9dn]');
            if (u || d) { const i = Number((u || d).dataset[u ? 'p9up' : 'p9dn']), j = u ? i - 1 : i + 1, o = ord.slice(); [o[i], o[j]] = [o[j], o[i]]; setOrder(o); return; }
            if (e.target.closest('[data-p9cadd]')) { const a = dg.querySelector('[name=ca]').value, b = dg.querySelector('[name=cb]').value; if (a === b) return toast(T('Choisis deux photos différentes.'), 'error');
                const before = setCons([...cons, {a, b, why: dg.querySelector('[name=cwhy]').value.trim().slice(0, 160)}]); undoToast(T('Contrainte ajoutée'), {undo: () => { setCons(before); }}); return; }
            const x = e.target.closest('[data-p9cdel]'); if (x) { const before = setCons(cons.filter((_, i) => i !== Number(x.dataset.p9cdel))); undoToast(T('Contrainte retirée'), {undo: () => { setCons(before); }}); return; }
            if (e.target.closest('[data-p9osug]')) { const r = K().orderSuggest(ord, cons, W0); setOrder(r.order); return; }
            const k = e.target.closest('[data-p9okeep]'); if (k) { k.disabled = true; const issues = K().orderIssues(ord, cons, W0);
                await keep(api, {kind: 'date', text: T('Ordre supposé des photos : {o}', {o: ord.map(L).join(' → ')}), why: issues.length ? T('{n} incohérence(s) encore à revoir', {n: issues.length}) : T('Respecte les contraintes notées et les dates des indices'), images: Object.fromEntries(ord.map(id => [id, 'yes'])), data: {order9: {order: ord.map(Number), cons: cons.length}}}); k.disabled = false; }
        });
        let drag = null;
        dg.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-p9oi]'); if (!li || ro(api)) return; drag = li.dataset.p9oi; e.dataTransfer?.setData('text/plain', drag); });
        dg.addEventListener('dragover', e => { if (drag && e.target.closest?.('[data-p9oi]')) e.preventDefault(); });
        dg.addEventListener('drop', e => { const li = e.target.closest?.('[data-p9oi]'); if (!drag || !li) return; e.preventDefault(); const o = ord.filter(x => x !== drag); o.splice(o.indexOf(li.dataset.p9oi) + (ord.indexOf(drag) < ord.indexOf(li.dataset.p9oi) ? 1 : 0), 0, drag); drag = null; setOrder(o); });
        paint();
    }

    /* ═════════ 8. 📐 le format du tirage ═════════ */
    function format(api) {
        const dg = dlgOpen({eyebrow: T('📐 FORMAT'), title: T('Mesurer le tirage en centimètres'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Mesure la photo (le carton compris s’il y en a un) avec une règle : certains formats appartiennent à une époque.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Largeur (cm)'))}<input name="w" inputmode="decimal" placeholder="6,3"></label><label>${esc(T('Hauteur (cm)'))}<input name="h" inputmode="decimal" placeholder="10,4"></label></div>
                <div class="ep8-out" data-p9fout aria-live="polite"></div>${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let found = [];
        const nb = n => Number(String(dg.querySelector(`[name=${n}]`).value).replace(',', '.'));
        const calc = () => { found = K().printFormat(nb('w'), nb('h'));
            dg.querySelector('[data-p9fout]').innerHTML = !(nb('w') > 0 && nb('h') > 0) ? empty(T('Écris la largeur et la hauteur.'), '📐') : found.length ? `<ul class="ep9-list">${found.map((f, i) => `<li data-p9fk="${f.k}"><span><b>${esc(T(f.n))}</b> <small class="muted">${esc(`${f.w} × ${f.h} cm`)} · ${esc(f.from ? T('pas avant {y}', {y: f.from}) : '')}${f.to ? ` · ${esc(T('surtout jusqu’en {y}', {y: f.to}))}` : ''}</small> ${src(f.url, 'Wikipédia')}</span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p9fkeep="${i}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ul>`
                : empty(T('Aucun format connu à moins de 7 mm : un tirage recoupé, ou un format d’amateur.'), '📐'); };
        dg.addEventListener('input', calc);
        dg.addEventListener('click', async e => { const b = e.target.closest('[data-p9fkeep]'); if (!b || ro(api)) return; const f = found[Number(b.dataset.p9fkeep)]; b.disabled = true;
            await keep(api, {kind: 'support', text: T('Format : {n}', {n: T(f.n)}), date_from: f.from ?? null, date_to: f.to ?? null, url: f.url, why: T('Mesuré : {w} × {h} cm', {w: nb('w'), h: nb('h')}), data: {format: f.k}}, dg); });
        calc();
    }

    /* ═════════ 9. 🎞 codes au bord du film ═════════ */
    function edge(api) {
        const w = yearWin(api), Kc = K();
        const dg = dlgOpen({eyebrow: T('🎞 BORD DU FILM'), title: T('Les codes imprimés au bord du film'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Sur un négatif, le bord du film porte souvent un petit symbole de date (carré, rond, triangle, croix, ou deux ensemble). Le même symbole revient tous les {n} ans : lis son année sur le tableau du fabricant, l’app donne les autres années possibles.', {n: Kc.EDGE_CYCLE}))} ${src('https://fr.wikipedia.org/wiki/Pellicule_photographique', 'Wikipédia')}</p>
                ${seg(T('Symbole vu'), Kc.EDGE_SYMBOLS.map((s, i) => ({on: !i, attrs: `data-p9es="${esc(s)}"`, html: esc(s)})), 'ep9-sym')}
                <div class="ep8-xrow"><label>${esc(T('Une année de ce symbole (tableau du fabricant)'))}<input name="ref" inputmode="numeric" placeholder="1952"></label></div>${winInputs({from: w.from ?? 1889, to: w.to ?? 2010})}
                <div class="ep8-out" data-p9eout aria-live="polite"></div>
                ${ro(api) ? '' : `<div class="ep8-xrow"><button type="button" class="button small" data-p9ekeep>＋ ${esc(T('Indice'))}</button></div>`}
                <fieldset class="ep8-box"><legend>${esc(T('Ce qui est écrit au bord'))}</legend><ul class="ep9-list">${Kc.EDGE_TEXTS.map(t => `<li><span>${esc(T(t.n))} <small class="muted">${esc(t.from ? T('pas avant {y}', {y: t.from}) : t.to ? T('avant {y}', {y: t.to}) : '')}</small> ${src(t.url, 'Wikipédia')}</span>${ro(api) ? '' : plusBtn(`data-p9et="${t.k}"`)}</li>`).join('')}</ul></fieldset>
                ${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let sym = Kc.EDGE_SYMBOLS[0], years = [];
        const calc = () => { const ww = winRead(dg), ref = Number(dg.querySelector('[name=ref]').value); years = Kc.edgeYears(ref, ww.from ?? 1889, ww.to ?? 2010);
            dg.querySelector('[data-p9eout]').innerHTML = years.length ? `<p><b>${esc(T('Symbole {s} : {l}', {s: sym, l: years.join(', ')}))}</b></p>` : empty(T('Écris une année de ce symbole (lue sur le tableau du fabricant).'), '🎞'); };
        dg.addEventListener('input', calc);
        dg.addEventListener('click', async e => {
            const s = e.target.closest('[data-p9es]'); if (s) { segPick(s); sym = s.dataset.p9es; calc(); return; }
            if (ro(api)) return;
            if (e.target.closest('[data-p9ekeep]')) { if (!years.length) return toast(T('Écris une année de ce symbole (lue sur le tableau du fabricant).'), 'error');
                await keep(api, {kind: 'support', text: T('Code de bord {s} : {l}', {s: sym, l: years.join(', ')}), date_from: years[0], date_to: years[years.length - 1], why: T('Le symbole revient tous les {n} ans', {n: Kc.EDGE_CYCLE}), data: {edge: {sym, years}}}, dg); return; }
            const t = e.target.closest('[data-p9et]'); if (t) { const x = Kc.EDGE_TEXTS.find(q => q.k === t.dataset.p9et); t.disabled = true; await keep(api, {kind: 'support', text: T(x.n), date_from: x.from ?? null, date_to: x.to ?? null, url: x.url, why: T('Lu au bord du film'), data: {edge: {text: x.k}}}, dg); }
        });
        calc();
    }

    /* ═════════ 10. 🖼 les bords du tirage ═════════ */
    function borders(api) {
        const B = K().BORDERS;
        const dg = dlgOpen({eyebrow: T('🖼 BORDS DU TIRAGE'), title: T('Les bords du tirage'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Bords crantés, coins arrondis, marge blanche : la mode des tirages a changé avec les décennies. Coche ce que tu vois.'))}</p>
                <div class="ep9-checks">${B.map(b => `<label class="ep8-check"><input type="checkbox" data-p9b="${b.k}">${esc(T(b.n))} <small class="muted">${esc(yearRange(b.from ?? null, b.to ?? null) === '?' ? '' : b.from && b.to ? `${b.from}–${b.to}` : b.from ? T('pas avant {y}', {y: b.from}) : T('avant {y}', {y: b.to}))}</small></label>`).join('')}</div>
                <div class="ep8-out" data-p9bout aria-live="polite"></div>
                <fieldset class="ep8-box"><legend>${esc(T('Une date imprimée dans la marge ou au dos'))}</legend><div class="ep8-xrow"><label>${esc(T('Année'))}<input name="year" inputmode="numeric" placeholder="1964"></label>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p9bdate>＋ ${esc(T('Pas avant cette année'))}</button>`}</div></fieldset>
                ${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small" data-p9bkeep>＋ ${esc(T('Indice'))}</button></div>${certSeg()}`}
                <p class="ui-hint">${src(B[1].url, 'Wikipédia')}</p>`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let r = null;
        const keys = () => [...dg.querySelectorAll('[data-p9b]:checked')].map(b => b.dataset.p9b);
        const calc = () => { r = K().bordersWindow(keys());
            dg.querySelector('[data-p9bout]').innerHTML = !r ? empty(T('Coche ce que tu vois sur les bords.'), '🖼') : r.conflict ? `<p data-p9bconf>⚠️ ${esc(T('Ces bords ne vont pas ensemble : regarde encore.'))}</p>` : `<p><b>${esc(T('Plutôt : {r}', {r: yearRange(r.from, r.to)}))}</b></p><p class="ui-hint">${esc(T('Une mode, pas une règle : garde « Supposé ».'))}</p>`; };
        dg.addEventListener('change', calc);
        dg.addEventListener('click', async e => {
            if (ro(api)) return;
            if (e.target.closest('[data-p9bkeep]')) { if (!r || r.conflict) return toast(T('Coche ce que tu vois sur les bords.'), 'error'); const names = B.filter(b => keys().includes(b.k)).map(b => T(b.n));
                await keep(api, {kind: 'support', text: T('Bords du tirage : {l}', {l: names.join(', ')}), date_from: r.from, date_to: r.to, url: B[1].url, why: T('Mode des tirages de l’époque'), data: {borders: keys()}}, dg); return; }
            if (e.target.closest('[data-p9bdate]')) { const v = Number(dg.querySelector('[name=year]').value); if (!(v >= 1000 && v <= 2200)) return toast(T('Écris une année (ex. 1921).'), 'error');
                await keep(api, {kind: 'support', text: T('Date imprimée sur le tirage : {y}', {y: v}), date_from: v, why: T('Le tirage est fait cette année-là : la photo est prise avant, ou peu avant'), data: {borders: ['date'], year: v}}, dg); }
        });
        calc();
    }

    /* ═════════ 11. 🎨 raviver les couleurs ═════════ */
    async function revive(api) {
        const list = imgs(api); if (!list.length) return toast(T('Choisis d’abord une image.'), 'error');
        const S = {im: api.img && list.includes(api.img) ? api.img : list[0], sat: 1.25, src: null};
        const dg = dlgOpen({eyebrow: T('🎨 RAVIVER'), title: T('Raviver les couleurs passées'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une photo couleur virée au rouge ou délavée : chaque couleur est étirée sur l’ordinateur, rien ne part sur Internet. On crée une copie ; l’originale ne change pas.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Image'))}${imageChoice(api, 'img', S.im.id, list)}</label><label class="ep8-sl">${esc(T('Couleurs'))}<input type="range" min="100" max="180" step="5" name="sat" value="125"><output data-p9sat>125 %</output></label></div>
                <div class="ep8-two"><figure><figcaption>${esc(T('Avant'))}</figcaption><canvas class="ep8-cv" data-p9in></canvas></figure><figure><figcaption>${esc(T('Après'))}</figcaption><canvas class="ep8-cv" data-p9out></canvas></figure></div>
                <div class="ep8-xrow"><button type="button" class="button small secondary" data-p9png>⤓ PNG</button>${ro(api) ? '' : `<button type="button" class="button small" data-p9add>＋ ${esc(T('Nouvelle image ravivée (copie)'))}</button>`}</div>${ro(api) ? roNote() : ''}`, onSubmit: () => true});
        if (!dg) return;
        const cin = dg.querySelector('[data-p9in]'), cout = dg.querySelector('[data-p9out]');
        const run = () => { const w = S.src.width, h = S.src.height, r = K().autoLevels(S.src.getContext('2d').getImageData(0, 0, w, h).data, {sat: S.sat}); cout.width = w; cout.height = h; cout.getContext('2d').putImageData(new ImageData(r.px, w, h), 0, 0); cout.dataset.done = '1'; };
        async function load() { S.src = toCanvas(await loadImg(api, S.im), 1400); cin.width = S.src.width; cin.height = S.src.height; cin.getContext('2d').drawImage(S.src, 0, 0); run(); }
        dg.addEventListener('change', e => { if (e.target.name === 'img') { S.im = list.find(i => String(i.id) === e.target.value) || S.im; load(); } });
        dg.addEventListener('input', e => { if (e.target.name === 'sat') { S.sat = Number(e.target.value) / 100; dg.querySelector('[data-p9sat]').textContent = `${e.target.value} %`; run(); } });
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p9png]')) { download(await blobOf(cout), `${safeName(api.inq.title)}-ravivee.png`); return; }
            const a = e.target.closest('[data-p9add]'); if (a && !ro(api)) { a.disabled = true; await addImageCopy(api, cout, {mediaId: S.im.media_id, title: T('{t} (couleurs ravivées)', {t: S.im.media?.title || api.inq.title})}); a.disabled = false; }
        });
        await load();
    }

    /* ═════════ 12. ⚠ impossibilités ═════════ */
    async function impossible(api) {
        const w = yearWin(api), P = await people(api);
        const dg = dlgOpen({eyebrow: T('⚠ IMPOSSIBLE ?'), title: T('Pas encore né, ou déjà mort ?'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Les personnes reconnues ou proposées sur la photo, comparées à la date supposée : si l’une n’était pas encore née, ou déjà morte, la date (ou le nom) est à revoir.'))}</p>
                ${winInputs(w)}<div class="ep8-out" data-p9iout aria-live="polite"></div>${ro(api) ? roNote() : ''}`, onSubmit: () => true});
        if (!dg) return;
        let bad = [];
        const calc = () => { const ww = winRead(dg), out = dg.querySelector('[data-p9iout]');
            if (!P.length) { out.innerHTML = empty(T('Personne n’est encore reconnue ou proposée sur cette photo.'), '👪'); return; }
            if (ww.from == null && ww.to == null) { out.innerHTML = empty(T('Il faut d’abord une fourchette de dates (la frise de la photo).'), '📏'); return; }
            bad = K().impossibles(P, ww.from, ww.to);
            const say = b => (b.k === 'unborn' ? T('{n} n’était pas encore né(e) (né(e) en {y})', {n: b.name, y: b.y}) : T('{n} était déjà mort(e) (en {y})', {n: b.name, y: b.y}));
            out.innerHTML = (bad.length ? `<ul class="ep9-list" data-p9bad>${bad.map((b, i) => `<li class="is-bad"><span>⚠️ ${esc(say(b))}</span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p9ikeep="${i}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ul>` : `<p data-p9iok>✓ ${esc(T('Aucune impossibilité entre {a} et {b}.', {a: ww.from ?? '?', b: ww.to ?? '?'}))}</p>`)
                + `<p class="ui-hint">${esc(T('Vérifiées : {l}', {l: P.map(p => `${p.name} (${life(p)})`).join(', ')}))}</p>`;
            out.dataset.say = JSON.stringify(bad.map(say)); };
        dg.addEventListener('input', calc);
        dg.addEventListener('click', async e => { const b = e.target.closest('[data-p9ikeep]'); if (!b || ro(api)) return; const i = Number(b.dataset.p9ikeep), x = bad[i], ww = winRead(dg); b.disabled = true;
            await keep(api, {kind: 'gens', text: T('Impossible : {s}', {s: JSON.parse(dg.querySelector('[data-p9iout]').dataset.say)[i]}), why: T('Comparé à la date supposée {r}', {r: yearRange(ww.from, ww.to)}), data: {impossible: {k: x.k, y: x.y}, person_id: x.id || null}}); });
        calc();
    }

    /* ═════════ 13. 🎙 un témoignage au micro ═════════ */
    function voice(api) {
        const have = () => api.clues.filter(c => c.data?.voice?.filename);
        const R = {rec: null, chunks: [], blob: null, t0: 0, secs: 0, stream: null};
        const dg = dlgOpen({eyebrow: T('🎙 TÉMOIGNAGE'), title: T('Un témoignage enregistré'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une tante raconte ce qu’elle sait de la photo : enregistre-la au micro. Le son reste sur cet ordinateur, attaché à l’enquête ; rien ne part sur Internet.'))}</p>
                <div data-p9vlist></div>
                ${ro(api) ? roNote() : `<fieldset class="ep8-box"><legend>${esc(T('Nouveau témoignage'))}</legend><label>${esc(T('Qui parle ?'))}<input name="who" maxlength="120" placeholder="${esc(T('Tante Jeanne LACOMBE'))}"></label>
                    <div class="ep8-xrow"><button type="button" class="button small" data-p9vrec>● ${esc(T('Enregistrer'))}</button><button type="button" class="button small secondary" data-p9vstop disabled>■ ${esc(T('Arrêter'))}</button><span data-p9vtime aria-live="polite"></span></div>
                    <label>${esc(T('ou un fichier son'))}<input type="file" accept="audio/*" data-p9vfile></label><audio controls data-p9vprev hidden></audio>
                    <div class="ep8-xrow"><button type="button" class="button small" data-p9vkeep disabled>＋ ${esc(T('Attacher à la photo'))}</button></div></fieldset>`}`, onSubmit: () => true});
        if (!dg) return;
        const list = () => { const L = have(); dg.querySelector('[data-p9vlist]').innerHTML = L.length ? `<ul class="ep9-list ep9-voices">${L.map(c => `<li data-p9v="${c.id}"><span><b>${esc(c.text)}</b><audio controls preload="none" src="${esc(api.mediaSrc({filename: c.data.voice.filename}))}"></audio></span></li>`).join('')}</ul>` : empty(T('Pas encore de témoignage pour cette enquête.'), '🎙'); };
        const ready = (blob, secs) => { R.blob = blob; R.secs = secs; const a = dg.querySelector('[data-p9vprev]'); a.src = URL.createObjectURL(blob); a.hidden = false; dg.querySelector('[data-p9vkeep]').disabled = false; };
        const stopAll = () => { try { R.rec?.state === 'recording' && R.rec.stop(); } catch (_) {} R.stream?.getTracks().forEach(t => t.stop()); R.stream = null; };
        dg.addEventListener('close', stopAll);
        dg.addEventListener('change', e => { const f = e.target.closest('[data-p9vfile]')?.files?.[0]; if (f) ready(f, 0); });
        dg.addEventListener('click', async e => {
            if (ro(api)) return;
            if (e.target.closest('[data-p9vrec]')) {
                if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return toast(T('Ce navigateur ne sait pas enregistrer le son : choisis un fichier son.'), 'error');
                try { R.stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (_) { return toast(T('Le micro n’est pas disponible.'), 'error'); }
                R.chunks = []; R.rec = new MediaRecorder(R.stream); R.t0 = Date.now();
                R.rec.ondataavailable = ev => { if (ev.data?.size) R.chunks.push(ev.data); };
                R.rec.onstop = () => { ready(new Blob(R.chunks, {type: R.rec.mimeType || 'audio/webm'}), Math.round((Date.now() - R.t0) / 1000)); dg.querySelector('[data-p9vtime]').textContent = T('{n} s enregistrées', {n: Math.round((Date.now() - R.t0) / 1000)}); };
                R.rec.start(); dg.querySelector('[data-p9vrec]').disabled = true; dg.querySelector('[data-p9vstop]').disabled = false; dg.querySelector('[data-p9vtime]').textContent = T('Enregistrement…'); return;
            }
            if (e.target.closest('[data-p9vstop]')) { stopAll(); dg.querySelector('[data-p9vrec]').disabled = false; dg.querySelector('[data-p9vstop]').disabled = true; return; }
            const k = e.target.closest('[data-p9vkeep]'); if (!k || !R.blob) return; k.disabled = true;
            try {
                const who = dg.querySelector('[name=who]').value.trim().slice(0, 120), audio = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = no; fr.readAsDataURL(R.blob); });
                const v = await api.post('p9_voice_save', {id: api.inq.id, audio: audio.replace(/^data:audio\/x-wav/, 'data:audio/wav').replace(/^data:audio\/(webm|ogg);codecs=[^;,]*/, 'data:audio/$1'), seconds: R.secs, title: who ? T('Témoignage de {n}', {n: who}) : ''});
                const r = await api.post('clue_save', {inquiry_id: api.inq.id, kind: 'autre', certainty: 'supposed', text: who ? T('Témoignage enregistré : {n}', {n: who}) : T('Témoignage enregistré'), why: T('Enregistré au micro, gardé sur cet ordinateur'), images: api.img ? {[api.img.id]: 'yes'} : {}, data: {voice: {media_id: v.media_id, filename: v.filename, seconds: R.secs, who}}});
                await api.reload(); list(); R.blob = null; dg.querySelector('[data-p9vprev]').hidden = true;
                undoToast(T('Témoignage attaché'), {undo: async () => { await api.post('clue_delete', {id: r.clue.id}); await api.post('p9_voice_delete', {media_id: v.media_id}).catch(() => {}); await api.reload(); if (dg.open) list(); }});
            } catch (err) { toast(err.message, 'error'); k.disabled = false; }
        });
        list();
    }

    /* ═════════ 14. 🧭 l'ombre → la latitude ═════════ */
    function latitude(api) {
        const sh = api.clues.filter(c => c.data?.shadow && c.certainty !== 'refuted').pop()?.data.shadow || {};
        const day = api.clues.map(c => (['date', 'dos'].includes(c.kind) && c.certainty !== 'refuted' ? C().dayOf(c.text) : null)).find(Boolean) || C().dayOf(api.inq.conclusion?.date?.text || '') || {};
        const dg = dlgOpen({eyebrow: T('🧭 LATITUDE'), title: T('L’ombre à l’envers : la latitude'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Le ☀️ calcul d’ombre donne la hauteur du soleil. Si on connaît le jour, on retrouve à quelle latitude le soleil pouvait monter aussi haut : du nord au sud seulement (pas la longitude).'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Hauteur du soleil (°)'))}<input name="h" inputmode="decimal" value="${esc(sh.elev != null ? Math.round(sh.elev * 10) / 10 : '')}" placeholder="45"></label><label>${esc(T('Jour'))}<input name="d" inputmode="numeric" value="${esc(day.d ?? '')}" placeholder="21"></label><label>${esc(T('Mois'))}<select name="m">${MONTHS.map((m, i) => `<option value="${i + 1}" ${day.m === i + 1 ? 'selected' : ''}>${esc(T(m))}</option>`).join('')}</select></label><label>${esc(T('Heure du soleil (si connue)'))}<input name="t" inputmode="decimal" placeholder="12"></label></div>
                <div class="ep8-out" data-p9lout aria-live="polite"></div>${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small" data-p9lkeep>＋ ${esc(T('Indice'))}</button></div>${certSeg()}`}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let r = null;
        const deg = v => (v == null ? '—' : `${Math.abs(v)}° ${v >= 0 ? 'N' : 'S'}`);
        const calc = () => { const nb = n => { const s = String(dg.querySelector(`[name=${n}]`).value).trim().replace(',', '.'); return s === '' ? null : Number(s); };
            r = K().latFromShadow(nb('h'), Number(dg.querySelector('[name=m]').value), nb('d') || 15, nb('t'));
            dg.querySelector('[data-p9lout]').innerHTML = !r ? empty(T('Écris la hauteur du soleil (fais d’abord le ☀️ calcul d’ombre).'), '🧭')
                : `<p><b>${esc(T('Si la photo est prise vers midi : latitude {a} (ou {b}).', {a: deg(r.noon[0]), b: deg(r.noon[1])}))}</b></p><p>${esc(T('À une autre heure : entre {a} et {b}.', {a: deg(r.band[0]), b: deg(r.band[1])}))}</p>${r.exact.length ? `<p data-p9lexact>${esc(T('À cette heure-là : {l}.', {l: r.exact.map(deg).join(' · ')}))}</p>` : ''}<p class="ui-hint">${esc(T('La France est entre 41° N et 51° N.'))}</p>`; };
        dg.addEventListener('input', calc); dg.addEventListener('change', calc);
        dg.addEventListener('click', async e => { if (!e.target.closest('[data-p9lkeep]') || ro(api)) return; if (!r) return toast(T('Écris la hauteur du soleil (fais d’abord le ☀️ calcul d’ombre).'), 'error');
            const txt = r.exact.length ? T('Ombre : latitude {l}', {l: r.exact.map(deg).join(' ou ')}) : T('Ombre : latitude {a} si midi, entre {b} et {c}', {a: deg(r.noon[0]), b: deg(r.band[0]), c: deg(r.band[1])});
            await keep(api, {kind: 'lieu', text: txt, why: T('Hauteur du soleil et jour connus'), data: {lat9: r}}, dg); });
        calc();
    }

    /* ═════════ 15. 🛩 photos aériennes anciennes (le lien IGN existait déjà, sans coordonnées) ═════════ */
    function aerial(api) {
        const pl = placeOf(api), off = offline(api);
        const dg = dlgOpen({eyebrow: T('🛩 VUES DU CIEL'), title: T('Les photos aériennes anciennes du lieu'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('L’IGN montre les photos aériennes des années 1950 à côté d’aujourd’hui : on y voit les maisons, les haies, les chemins de l’époque. Le lien s’ouvre sur le lieu de l’enquête ; seules les coordonnées partent, et seulement si tu cliques.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Latitude'))}<input name="lat" inputmode="decimal" value="${esc(pl?.lat ?? '')}" placeholder="45.16"></label><label>${esc(T('Longitude'))}<input name="lon" inputmode="decimal" value="${esc(pl?.lon ?? '')}" placeholder="1.53"></label></div>
                ${pl?.name ? `<p class="ui-hint">${esc(T('Lieu supposé : {p}', {p: pl.name}))}</p>` : ''}<div class="ep8-out" data-p9gout></div>
                ${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small secondary" data-p9gkeep>＋ ${esc(T('Indice : vu sur les photos aériennes'))}</button></div>`}`, onSubmit: () => true});
        if (!dg) return;
        const url = () => K().ignUrl(dg.querySelector('[name=lat]').value.replace(',', '.'), dg.querySelector('[name=lon]').value.replace(',', '.'));
        const paint = () => { const u = url(); dg.querySelector('[data-p9gout]').innerHTML = off ? `<p class="muted"><small>🔒 ${esc(api.privacy?.message || T('Mode consultation : rien ne part sur Internet.'))}</small></p>` : u ? `<p data-p9glink>${src(u, T('IGN « Remonter le temps » sur ce lieu'))}</p>` : empty(T('Écris la latitude et la longitude du lieu.'), '🛩'); };
        dg.addEventListener('input', paint);
        dg.addEventListener('click', async e => { const b = e.target.closest('[data-p9gkeep]'); if (!b || ro(api)) return; const u = url(); if (!u) return toast(T('Écris la latitude et la longitude du lieu.'), 'error'); b.disabled = true;
            await keep(api, {kind: 'lieu', text: T('Comparé aux photos aériennes anciennes (IGN)'), url: u, why: T('Vues du ciel des années 1950 et d’aujourd’hui'), data: {aerial: {lat: Number(dg.querySelector('[name=lat]').value.replace(',', '.')), lon: Number(dg.querySelector('[name=lon]').value.replace(',', '.'))}}}); });
        paint();
    }

    /* ═════════ 16. 💥 flash ou lumière du jour ═════════ */
    function flash(api) {
        const F = K().FLASH;
        const dg = dlgOpen({eyebrow: T('💥 LA LUMIÈRE'), title: T('Flash ou lumière du jour ?'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Regarde les ombres : une ombre dure collée au mur derrière les gens vient d’un éclair ; une lumière douce d’un côté vient d’une fenêtre ou du dehors.'))}</p>
                <ul class="ep9-list">${F.map(f => `<li><span><b>${esc(T(f.n))}</b> <small class="muted">${esc(f.from ? T('pas avant {y}', {y: f.from}) : f.to ? T('surtout avant {y}', {y: f.to}) : T('toutes les époques'))}</small> ${src(f.url, 'Wikipédia')}</span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p9fl="${f.k}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ul>
                ${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        dg.addEventListener('click', async e => { const b = e.target.closest('[data-p9fl]'); if (!b || ro(api)) return; const f = F.find(x => x.k === b.dataset.p9fl); b.disabled = true;
            await keep(api, {kind: 'support', text: T('Lumière : {n}', {n: T(f.n)}), date_from: f.from ?? null, date_to: f.to ?? null, url: f.url, why: T('D’après les ombres et la lumière'), data: {light: f.k}}, dg); });
    }

    /* ═════════ 17. 🌊 crue ou neige exceptionnelle ═════════ */
    async function extremes(api) {
        const pl = placeOf(api), w = yearWin(api);
        const dg = dlgOpen({eyebrow: T('🌊 CRUE OU NEIGE'), title: T('Une crue ou une neige exceptionnelle'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('L’eau dans les rues, une neige énorme : ce sont souvent des jours connus. L’app cherche les crues (repères de crues) et les hivers terribles qu’elle connaît déjà près du lieu.'))}</p>
                ${pl?.name ? `<p class="ui-hint">${esc(T('Lieu supposé : {p}', {p: pl.name}))}</p>` : ''}<div data-p9xout>${UI().spinner ? UI().spinner(T('Recherche…')) : ''}</div>${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let d = {floods: [], winters: [], big_floods: []};
        try { d = await api.get('p9_extremes', {lat: pl?.lat ?? '', lon: pl?.lon ?? '', place_id: pl?.id || ''}); } catch (e) { toast(e.message, 'error'); }
        const inW = (a, b) => (w.from == null && w.to == null) || ((b ?? a) >= (w.from ?? -Infinity) && a <= (w.to ?? Infinity));
        const items = [...(d.floods || []).map(f => ({k: 'crue', y: f.year, y2: f.year, label: T('Crue du {d} ({r}, {c})', {d: [f.day, f.month ? T(MONTHS[f.month - 1]) : '', f.year].filter(Boolean).join(' '), r: f.river || '?', c: f.commune}), sub: T('repère à {k} km', {k: f.km}), url: f.url})),
            ...(d.big_floods || []).map(f => ({k: 'crue', y: f.from, y2: f.to, label: f.title, sub: f.desc, url: f.url})), ...(d.winters || []).map(f => ({k: 'hiver', y: f.from, y2: f.to, label: f.title, sub: f.desc, url: f.url}))];
        const host = dg.querySelector('[data-p9xout]');
        host.innerHTML = items.length ? ['crue', 'hiver'].map(k => { const L = items.map((x, i) => ({...x, i})).filter(x => x.k === k); return L.length ? `<h4>${esc(k === 'crue' ? T('🌊 Les crues connues') : T('❄️ Les hivers terribles'))}</h4><ul class="ep9-list" data-p9x="${k}">${L.map(x => `<li class="${inW(x.y, x.y2) ? 'is-in' : ''}"><span><b>${esc(x.label)}</b> <small class="muted">${esc(x.sub || '')}</small> ${src(x.url)}${inW(x.y, x.y2) && (w.from != null || w.to != null) ? ` <small>✓ ${esc(T('dans la fourchette'))}</small>` : ''}</span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p9xk="${x.i}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ul>` : ''; }).join('')
            : empty(d.has_place === false ? T('Pas de coordonnées pour le lieu : seuls les hivers terribles de France sont cherchés, et aucun n’est connu.') : T('Rien de connu près de ce lieu.'), '🌊');
        dg.addEventListener('click', async e => { const b = e.target.closest('[data-p9xk]'); if (!b || ro(api)) return; const x = items[Number(b.dataset.p9xk)]; b.disabled = true;
            await keep(api, {kind: 'date', text: T('Peut-être : {l}', {l: x.label}), date_from: x.y, date_to: x.y2 ?? x.y, url: x.url || '', why: x.k === 'crue' ? T('Eau dans les rues sur la photo ; crue connue près du lieu') : T('Neige ou glace exceptionnelle sur la photo ; hiver connu'), data: {extreme: x.k}}, dg); });
    }

    /* ═════════ 18. 💍 bague ou alliance ═════════ */
    async function ring(api) {
        const P = await people(api), w0 = P.map(p => ({p, m: (p.spouses || []).find(s => s.married != null)})).filter(x => x.m);
        const dg = dlgOpen({eyebrow: T('💍 ALLIANCE'), title: T('Une bague ou une alliance visible'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Une alliance à l’annulaire de la personne supposée : la photo est sans doute prise après son mariage. Pas d’alliance : peut-être avant (ou elle ne la portait pas).'))}</p>
                ${w0.length ? `<div class="ep8-xrow"><label>${esc(T('Personne'))}<select name="who">${w0.map(({p, m}, i) => `<option value="${i}">${esc(p.name)} — ${esc(T('mariage {y}', {y: m.married}))}${m.name ? ` (${esc(m.name)})` : ''}</option>`).join('')}</select></label>
                    ${seg(T('Ce qu’on voit'), [['yes', T('Alliance visible')], ['no', T('Pas d’alliance')]].map(([k, l], i) => ({on: !i, attrs: `data-p9r="${k}"`, html: esc(l)})))}</div><div class="ep8-out" data-p9rout aria-live="polite"></div>
                    ${ro(api) ? roNote() : `<div class="ep8-xrow"><button type="button" class="button small" data-p9rkeep>＋ ${esc(T('Indice'))}</button></div>${certSeg()}`}`
                : empty(T('Aucune personne de la photo n’a de date de mariage dans l’arbre.'), '💍')}`, onSubmit: () => true});
        if (!dg || !w0.length) return; bindCert(dg);
        let yes = true, r = null;
        const cur = () => w0[Number(dg.querySelector('[name=who]').value) || 0];
        const calc = () => { const c = cur(); r = K().ringWindow(c.m.married, yes);
            dg.querySelector('[data-p9rout]').innerHTML = `<p><b>${esc(yes ? T('Après le mariage de {n} : pas avant {y}.', {n: c.p.name, y: c.m.married}) : T('Peut-être avant le mariage de {n} ({y}).', {n: c.p.name, y: c.m.married}))}</b></p>`; };
        dg.addEventListener('change', calc);
        dg.addEventListener('click', async e => {
            const s = e.target.closest('[data-p9r]'); if (s) { segPick(s); yes = s.dataset.p9r === 'yes'; calc(); return; }
            if (!e.target.closest('[data-p9rkeep]') || ro(api)) return; const c = cur();
            await keep(api, {kind: 'date', text: yes ? T('Alliance visible : après le mariage de {n} ({y})', {n: c.p.name, y: c.m.married}) : T('Pas d’alliance : peut-être avant le mariage de {n} ({y})', {n: c.p.name, y: c.m.married}),
                date_from: r.from, date_to: r.to, why: T('Mariage noté dans l’arbre en {y}', {y: c.m.married}), data: {ring: {yes}, person_id: c.p.id}}, dg);
        });
        calc();
    }

    /* ═════════ 19. 👶 bébé ou grossesse ═════════ */
    async function baby(api) {
        const P = (await people(api)).filter(p => (p.children || []).length), w = yearWin(api);
        const dg = dlgOpen({eyebrow: T('👶 BÉBÉ'), title: T('Un bébé ou une grossesse visible'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Un bébé dans les bras, une femme enceinte : les naissances de l’arbre chez les personnes de la photo donnent des dates proches.'))}</p>
                ${P.length ? `<div class="ep8-xrow"><label>${esc(T('Parent supposé'))}${personSelect(P)}</label>${seg(T('Ce qu’on voit'), [['bebe', T('Un bébé (0 à 2 ans)')], ['grossesse', T('Une grossesse')]].map(([k, l], i) => ({on: !i, attrs: `data-p9bm="${k}"`, html: esc(l)})))}</div>
                    ${winInputs(w)}<div class="ep8-out" data-p9yout aria-live="polite"></div>${ro(api) ? roNote() : certSeg()}`
                : empty(T('Aucune personne de la photo n’a d’enfant daté dans l’arbre.'), '👶')}`, onSubmit: () => true});
        if (!dg || !P.length) return; bindCert(dg);
        let mode = 'bebe', L = [];
        const calc = () => { const p = P.find(x => String(x.id) === dg.querySelector('[name=who]').value) || P[0], ww = winRead(dg); L = K().babyMatches(p.children, mode, ww.from, ww.to);
            dg.querySelector('[data-p9yout]').innerHTML = L.length ? `<ul class="ep9-list">${L.map((c, i) => `<li class="${c.inWin ? 'is-in' : ''}"><span><b>${esc(mode === 'bebe' ? T('Le bébé pourrait être {n} (né(e) en {y})', {n: c.name, y: c.year}) : T('Enceinte de {n} (né(e) en {y})', {n: c.name, y: c.year}))}</b> <small class="muted">→ ${esc(yearRange(c.from, c.to))}${c.inWin ? ` · ✓ ${esc(T('dans la fourchette'))}` : ''}</small></span>${ro(api) ? '' : `<button type="button" class="button small secondary" data-p9yk="${i}">＋ ${esc(T('Indice'))}</button>`}</li>`).join('')}</ul>` : empty(T('Pas d’enfant daté pour cette personne.'), '👶'); };
        dg.addEventListener('change', calc); dg.addEventListener('input', calc);
        dg.addEventListener('click', async e => {
            const s = e.target.closest('[data-p9bm]'); if (s) { segPick(s); mode = s.dataset.p9bm; calc(); return; }
            const b = e.target.closest('[data-p9yk]'); if (!b || ro(api)) return; const c = L[Number(b.dataset.p9yk)]; b.disabled = true;
            await keep(api, {kind: 'gens', text: mode === 'bebe' ? T('Le bébé pourrait être {n} (né(e) en {y})', {n: c.name, y: c.year}) : T('Enceinte de {n} (né(e) en {y})', {n: c.name, y: c.year}), date_from: c.from, date_to: c.to, why: T('Naissance notée dans l’arbre'), data: {baby: {mode}, person_id: c.id || null}}, dg);
        });
        calc();
    }

    /* ═════════ 20. 🏠 numéro de maison → qui y habitait ═════════ */
    function house(api) {
        const dg = dlgOpen({eyebrow: T('🏠 LA MAISON'), title: T('Qui habitait à ce numéro ?'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="ui-hint">${esc(T('Un numéro lu sur la façade, avec le nom de la rue : l’app cherche dans les résidences, annuaires et recensements déjà notés. Rien ne part sur Internet. En consultation, seulement les personnes décédées.'))}</p>
                <div class="ep8-xrow"><label>${esc(T('Numéro'))}<input name="num" inputmode="numeric" maxlength="8" placeholder="12"></label><label>${esc(T('Rue'))}<input name="street" maxlength="160" placeholder="${esc(T('rue des Lilas'))}"></label><button type="button" class="button small" data-p9hgo>🔍 ${esc(T('Chercher'))}</button></div>
                <div class="ep8-out" data-p9hout aria-live="polite"></div>${ro(api) ? roNote() : certSeg()}`, onSubmit: () => true});
        if (!dg) return; bindCert(dg);
        let res = null;
        const SRC = {residence: 'résidence', annuaire: 'annuaire', recensement: 'recensement'};
        const run = async () => { const num = dg.querySelector('[name=num]').value.trim(), street = dg.querySelector('[name=street]').value.trim(), out = dg.querySelector('[data-p9hout]');
            try { res = await api.get('p9_house', {num, street}); } catch (e) { out.innerHTML = empty(e.message, '🏠'); res = null; return; }
            const L = res.people || [];
            out.innerHTML = (L.length ? `<ul class="ep9-list" data-p9hlist>${L.map(p => `<li><span><b>${esc(p.name)}</b> <small class="muted">${esc([p.year, T(SRC[p.source] || p.source), p.address].filter(Boolean).join(' · '))}</small></span></li>`).join('')}</ul>${ro(api) ? '' : `<button type="button" class="button small" data-p9hkeep>＋ ${esc(T('Indice'))}</button>`}` : empty(T('Personne de noté à cette adresse dans l’app.'), '🏠'))
                + (res.hidden ? `<p class="muted"><small>🔒 ${esc(T('{n} personne(s) vivante(s) ou confidentielle(s) non montrée(s).', {n: res.hidden}))}</small></p>` : ''); };
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-p9hgo]')) return run();
            if (!e.target.closest('[data-p9hkeep]') || ro(api) || !res?.people?.length) return;
            const num = dg.querySelector('[name=num]').value.trim(), street = dg.querySelector('[name=street]').value.trim(), names = [...new Set(res.people.map(p => p.name + (p.year ? ` (${p.year})` : '')))].slice(0, 12);
            await keep(api, {kind: 'lieu', text: T('Au {a}, habitaient : {l}', {a: `${num} ${street}`, l: names.join(', ')}), why: T('Numéro lu sur la photo ; résidences, annuaires et recensements de l’app'), data: {house: {num, street, ids: res.people.map(p => p.person_id).filter(Boolean)}}}, dg);
        });
        dg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); run(); } });
    }

    /* ═════════ la grille, les questions, l'aiguillage ═════════ */
    // mêmes noms de groupe que heritage-enquete-photo-aides.js et -plus.js : la grille les range dans ces groupes
    const AIDES = [
        ['📷 Lire la photo elle-même', [['endroit', '🔁', 'Remettre à l’endroit'], ['format', '📐', 'Format du tirage'], ['codebord', '🎞', 'Codes au bord du film'], ['bords', '🖼', 'Bords du tirage'], ['flash', '💥', 'Flash ou lumière du jour']]],
        ['🗺 Retrouver le lieu', [['aerien', '🛩', 'Photos aériennes anciennes']]],
        ['🎖 Les gens et les objets', [['piece9', '🪙', 'Pièces et billets'], ['alliance', '💍', 'Bague ou alliance']]],
        ['🧠 Mieux raisonner', [['impossible', '⚠', 'Pas encore né, déjà mort ?']]],
        ['👪 Avec la famille, et apprendre', [['temoin', '🎙', 'Témoignage au micro']]],
        ['🔍 Encore sur l’image', [['raviver', '🎨', 'Raviver les couleurs']]],
        ['🌦 Le ciel et le temps', [['calendrier', '📅', 'Calendrier au mur'], ['latitude', '🧭', 'L’ombre → la latitude'], ['crue', '🌊', 'Crue ou neige exceptionnelle']]],
        ['🏘 Le lieu en détail', [['fils', '🔌', 'Fils électriques, téléphone'], ['maison9', '🏠', 'Qui habitait à ce numéro ?']]],
        ['👔 Les gens, et relier', [['mariage', '💒', 'Places sur une photo de noce'], ['animal', '🐕', 'Le même animal']]],
        ['👪 Qui, et dans quel ordre', [['ordre9', '🔀', 'Remettre dans l’ordre'], ['bebe', '👶', 'Bébé ou grossesse']]]];
    const OPEN = {piece9: coins, calendrier: calendar, fils: wires, endroit: mirror, mariage: wedding, animal, ordre9: order, format, codebord: edge, bords: borders,
        raviver: revive, impossible, temoin: voice, latitude, aerien: aerial, flash, crue: extremes, alliance: ring, bebe: baby, maison9: house};
    const READONLY = Object.keys(OPEN);
    function stepButtons(k, mk) {
        const b = (key, label) => mk(`data-ep-aide="${key}"`, label), row = list => `<div class="ep-row ep-plusrow">${list.join('')}</div>`;
        return {support: row([b('format', T('📐 Format du tirage')), b('bords', T('🖼 Bords du tirage')), b('codebord', T('🎞 Codes au bord du film')), b('endroit', T('🔁 Remettre à l’endroit')), b('flash', T('💥 Flash ou lumière du jour'))]),
            lieu: row([b('aerien', T('🛩 Photos aériennes anciennes')), b('latitude', T('🧭 L’ombre → la latitude')), b('maison9', T('🏠 Qui habitait à ce numéro ?')), b('fils', T('🔌 Fils électriques, téléphone'))]),
            date: row([b('calendrier', T('📅 Calendrier au mur')), b('crue', T('🌊 Crue ou neige exceptionnelle')), b('piece9', T('🪙 Pièces et billets'))]),
            gens: row([b('impossible', T('⚠ Pas encore né, déjà mort ?')), b('alliance', T('💍 Bague ou alliance')), b('bebe', T('👶 Bébé ou grossesse')), b('mariage', T('💒 Places sur une photo de noce')), b('animal', T('🐕 Le même animal'))]),
            objets: row([b('piece9', T('🪙 Pièces et billets')), b('fils', T('🔌 Fils électriques, téléphone'))]),
            conclusion: row([b('ordre9', T('🔀 Remettre dans l’ordre')), b('impossible', T('⚠ Pas encore né, déjà mort ?')), b('temoin', T('🎙 Témoignage au micro'))])}[k] || '';
    }
    function install() {
        const P = ext.enquetePhotoPlus; if (!P) return false; if (P._plus9) return true; P._plus9 = true;
        P.AIDES.push(...AIDES); (P.READONLY = P.READONLY || []).push(...READONLY);
        const has0 = P.has, open0 = P.open, step0 = P.stepButtons;
        P.has = k => Object.prototype.hasOwnProperty.call(OPEN, k) || has0(k);
        P.open = (k, api) => (OPEN[k] ? OPEN[k](api) : open0(k, api));
        P.stepButtons = (k, mk) => (step0 ? step0(k, mk) : '') + stepButtons(k, mk);
        return true;
    }
    if (!install()) setTimeout(install, 0);
    ext.enquetePhotoPlus9 = {AIDES, OPEN, READONLY, install, people};
})();
