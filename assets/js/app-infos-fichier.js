/* LCNDA — ℹ️ Infos du fichier : tout ce qu'une image garde de caché, montré simplement (maquette docs/design/infos-du-fichier.html).
 *  - sous l'image, dans la visionneuse (app.js : renderLightboxItem appelle ext.infosFichier.lightbox) et dans 👁 Regarder un fichier
 *    (app-outils-b-regarder.js) : un petit volet « ℹ️ Infos du fichier ▸ » ; ouvert, le résumé (date de prise, appareil, réglages, lieu,
 *    auteur, mots-clés, image), chaque ligne avec son ⋯ ; « 🔎 Tout voir (N) », « ✏️ Corriger la date ou le lieu » (la fenêtre qui existe :
 *    ext.writeMediaMeta, heritage-meta-ecrire.js), « 🧹 Effacer les infos… » (les Traitements par lot, action « Effacer les métadonnées ») ;
 *  - « 🔎 Tout voir » : rangé par EXIF, GPS, IPTC, XMP, ICC, le fichier ; une recherche, les nombres, « Noms techniques ⇄ noms en clair »,
 *    « 📋 Tout copier », « ⤓ Exporter » (la fenêtre commune UI.exportRows : CSV, Excel, tableur, JSON, texte) ;
 *  - le ⋯ d'une information : 📋 Copier, 🧺 Prendre, 📥 Mettre dans… (heritage-connexions.js), 📅 En faire la date de cette photo
 *    (« probable », jamais « certain »), ✏️ Corriger dans le fichier ; tout s'annule avec ↶ ;
 *  - clic droit sur une image : « ℹ️ Infos du fichier » (UI.ctxExtras), même sur « Jamais » ;
 *  - Réglages → Visionneuse d'images : « ℹ️ Infos du fichier sous les images : Jamais / Replié / Ouvert » (clé genealogie-infos-fichier ;
 *    ouvert ou fermé : retenu pour toutes les images) ;
 *  - une image masquée (🙈) : rien, pas même le volet ; consultation (kiosque) et appareils invités : on lit, sans ranger ni corriger, et la
 *    position GPS d'une photo reliée à une personne vivante n'est pas montrée.
 *  La lecture : app-infos-fichier-lire.js (LCNDA_INFOSF) avec exifr (MIT, assets/vendor/exifr), chargé seulement à l'ouverture du volet.
 *  Tout est écrit en texte (textContent / esc) : une information du fichier n'est jamais lue comme du HTML. Rien ne part sur Internet.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const R = () => window.LCNDA_INFOSF;
    const I = () => window.LCNDA_I18N;
    const T = (s, v) => (I() ? I().t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const KEY = 'genealogie-infos-fichier';
    const MODES = ['never', 'folded', 'open'];
    const EXIFR_SRC = 'assets/vendor/exifr/exifr.full.umd.js?v=1';
    const PROBABLE = 'probable : l’horloge de l’appareil peut être fausse, et un scan porte la date du scan';

    /* ═════ réglage ═════ */
    function prefs() { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') return {show: MODES.includes(v.show) ? v.show : 'folded', open: typeof v.open === 'boolean' ? v.open : null}; } catch (_) {} return {show: 'folded', open: null}; }
    function setPrefs(p) { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...p})); } catch (_) {} }
    const isOpen = () => { const p = prefs(); return p.show === 'open' ? p.open !== false : p.open === true; };

    /* ═════ consultation, lecture seule ═════ */
    const kiosk = () => !!(document.body.classList.contains('is-kiosk') || A().state?.kiosk?.on || window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'));

    /* ═════ exifr, chargé à la demande ═════ */
    let exifrP = null;
    function loadExifr() {
        if (window.exifr?.parse) return Promise.resolve(window.exifr);
        if (!exifrP) exifrP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = EXIFR_SRC; sc.dataset.ifExifr = '1'; sc.onload = () => (window.exifr?.parse ? res(window.exifr) : rej(new Error(T('Le lecteur des infos du fichier ne s’est pas chargé.')))); sc.onerror = () => { exifrP = null; rej(new Error(T('Le lecteur des infos du fichier ne s’est pas chargé.'))); }; document.head.appendChild(sc); });
        return exifrP;
    }

    /* ═════ lire (une fois par fichier) ═════ */
    const cache = new Map();
    async function readCtx(ctx) {
        const key = ctx.key || '';
        if (key && cache.has(key)) return cache.get(key);
        const p = (async () => {
            const X = await loadExifr();
            let bytes, name = ctx.name || '', size = ctx.size, type = ctx.type || '', lm = ctx.lastModified || 0;
            if (ctx.file) { bytes = new Uint8Array(await ctx.file.arrayBuffer()); name = name || ctx.file.name; size = ctx.file.size; type = type || ctx.file.type; lm = lm || ctx.file.lastModified; }
            else {
                const r = await fetch(ctx.url, {cache: 'no-store'}); if (!r.ok) throw new Error(T('Le fichier n’a pas pu être lu.'));
                bytes = new Uint8Array(await r.arrayBuffer()); type = type || (r.headers.get('Content-Type') || '').split(';')[0]; size = bytes.length;
            }
            return R().read(bytes, {exifr: X, name, size, type, lastModified: lm, width: ctx.width || 0, height: ctx.height || 0});
        })();
        if (key) { cache.set(key, p); p.catch(() => cache.delete(key)); if (cache.size > 40) cache.delete(cache.keys().next().value); }
        return p;
    }
    /** consultation : la position GPS d'une photo de vivants n'est pas montrée (lib/pdf_editeur.php : media_meta_info → has_living) */
    async function hideGps(ctx) {
        if (!kiosk()) return false;
        if (!ctx.mediaId) return !!ctx.living;
        try { const r = await A().api('media_meta_info', {id: ctx.mediaId}); return !!r?.has_living; } catch (_) { return true; }
    }
    const isGpsField = f => f.group === 'gps' || /gps|latitude|longitude/i.test(f.tech);
    function privacy(res, hide) {
        if (!hide) return res;
        const keep = f => !isGpsField(f);
        const fields = res.fields.filter(keep), summary = {...res.summary};
        if (summary.place) { if (summary.place.where) summary.place = {text: summary.place.where, where: summary.place.where, field: ''}; else delete summary.place; }
        return {...res, fields, groups: res.groups.map(g => ({...g, fields: g.fields.filter(keep)})), summary, gps: null, gpsHidden: true, count: fields.length, xmpRaw: ''};
    }
    async function load(ctx) { const res = await readCtx(ctx); return privacy(res, await hideGps(ctx)); }

    /* ═════ libellés ═════ */
    const LINES = [['date', '📅', 'Prise le'], ['camera', '📷', SENS('Appareil', 'camera')], ['settings', '⚙️', 'Réglages'], ['place', '📍', 'Lieu'], ['author', '✍️', 'Auteur'], ['keywords', '🏷', 'Mots-clés'], ['image', '🖼', 'Image']];
    /** le nom en clair d'une information (traduit s'il l'est ; sinon, hors français, le nom technique) */
    const labelOf = f => {
        const l = f.label || '';
        if (!l) return f.tech;
        const lang = I()?.lang || 'fr'; if (lang === 'fr') return l;
        const t = I().t(l); return t && t !== l ? t : f.tech;
    };
    const dateField = (res, f) => (f.tech && /Date|CreateDate|DateCreated/.test(f.tech) && !/Profile/.test(f.tech) ? R().dateParts(f.value) : null);

    /* ═════ le ⋯ d'une information ═════ */
    async function copy(text, what = T('Copié.')) {
        try { await navigator.clipboard.writeText(String(text)); toast(what, 'success'); }
        catch (_) { const ta = document.createElement('textarea'); ta.value = String(text); ta.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (__) {} ta.remove(); toast(ok ? what : T('Copie impossible dans ce navigateur.'), ok ? 'success' : 'error'); }
    }
    function datumOf(ctx, title, value, date) {
        return {kind: 'datum', ref_id: 0, title: `${title}`.slice(0, 200), value: (date ? `${value} (${T(PROBABLE)})` : value).slice(0, 4000),
            origin: ctx.mediaId ? {kind: 'media', id: ctx.mediaId, label: `ℹ️ ${ctx.title || ctx.name || T('Image')}`.slice(0, 120)} : {kind: 'screen', label: `ℹ️ ${ctx.name || T('Image')}`.slice(0, 120)}};
    }
    function menuFor(anchor, ctx, res, {title, value, field = null, date = null, place = null}) {
        const ro = ctx.ro || kiosk(), CX = ext.connexions, items = [];
        items.push({icon: '📋', label: T('Copier'), run: () => copy(value)});
        if (!ro && CX?.take) items.push({icon: '🧺', label: T('Prendre (dans le panier)'), run: async () => { await CX.take([datumOf(ctx, title, value, date)], {anchor}); if (date) toast(T('Une date de prise est « probable », jamais « certaine » : {why}.', {why: T(PROBABLE)})); }});
        if (!ro && CX?.putInto) items.push({icon: '📥', label: T('Mettre dans… (fiche, événement, source, enquête, note)'), run: () => CX.putInto([datumOf(ctx, title, value, date)], {anchor})});
        if (!ro && date && ctx.lightbox && ctx.mediaId) items.push({icon: '📅', label: T('En faire la date de cette photo dans l’app'), help: T('« probable » : l’horloge de l’appareil peut être fausse'), run: () => setPhotoDate(ctx, date)});
        if (!ro && ctx.mediaId && ext.writeMediaMeta && (date || place || (field && isGpsField(field)))) items.push({icon: '✏️', label: T('Corriger dans le fichier'), run: () => ext.writeMediaMeta(ctx.mediaId, {onDone: () => { cache.delete(ctx.key); A().refreshMediaViews?.(); }})});
        UI().menuAt?.(anchor, items, {title: `${title} : ${String(value).slice(0, 60)}`, id: 'infos-fichier-champ'});
    }
    /** 📅 la date du média dans l'app : le champ de la visionneuse, enregistré par son bouton (« Enregistrer le média »), ↶ Annuler */
    function setPhotoDate(ctx, date) {
        const inp = document.getElementById('lightbox-date'), save = document.getElementById('save-media-meta');
        const S = A().state, it = S?.lightboxMedia?.[S.lightboxIndex];
        if (!inp || !save || !it || Number(it.id) !== Number(ctx.mediaId)) return toast(T('Ouvre la photo dans la visionneuse pour changer sa date.'), 'error');
        const before = inp.value, txt = R().frDateTime(date.iso).replace(/, \d+ h \d+$/, '');
        const put = v => { inp.value = v; inp.dispatchEvent(new Event('input', {bubbles: true})); inp.dispatchEvent(new Event('change', {bubbles: true})); save.click(); };
        put(txt);
        undoToast(`📅 ${T('Date de la photo : {d} — {why}.', {d: txt, why: T(PROBABLE)})}`, {undo: () => put(before)});
    }

    /* ═════ le volet sous l'image ═════ */
    const host = new WeakMap(); // l'image → son ctx (clic droit)
    function mount(box, ctx) {
        box.classList.add('if-box'); box.dataset.ifBox = '';
        box.replaceChildren();
        if (ctx.masked || prefs().show === 'never') { box.hidden = true; return; }
        box.hidden = false;
        const open = isOpen();
        box.innerHTML = `<button type="button" class="if-chip" data-if-chip aria-expanded="${open}">ℹ️ ${esc(T('Infos du fichier'))} <span aria-hidden="true">${open ? '▾' : '▸'}</span></button><div class="if-body" data-if-body${open ? '' : ' hidden'}></div>`;
        box.querySelector('[data-if-chip]').addEventListener('click', () => {
            const now = box.querySelector('[data-if-chip]').getAttribute('aria-expanded') !== 'true';
            setPrefs({open: now}); mount(box, ctx);
        });
        if (open) fill(box.querySelector('[data-if-body]'), ctx);
    }
    async function fill(body, ctx) {
        body.innerHTML = `<p class="if-muted">${esc(T('Lecture…'))}</p>`;
        let res; try { res = await load(ctx); } catch (e) { body.innerHTML = `<p class="if-err"></p>`; body.firstChild.textContent = T('Les infos de ce fichier n’ont pas pu être lues : {e}', {e: e.message || String(e)}); return; }
        if (!body.isConnected) return;
        body.innerHTML = summaryHtml(ctx, res);
        wireSummary(body, ctx, res);
    }
    function summaryHtml(ctx, res, {acts = true} = {}) {
        const s = res.summary, ro = ctx.ro || kiosk();
        const rows = LINES.filter(([k]) => s[k]).map(([k, ic, lab]) => `<span class="if-k">${ic} ${esc(T(lab))}</span><b class="if-v" data-if-v="${k}"></b>${acts ? `<button type="button" class="if-dots" data-if-line="${k}" aria-label="${esc(T('Que faire de « {x} » ?', {x: T(lab)}))}" title="${esc(T('Copier, prendre, mettre dans…'))}">⋯</button>` : '<span></span>'}`).join('');
        const none = !res.hidden;
        return `${none ? `<p class="if-none">ℹ️ ${esc(T('Pas d’infos cachées dans ce fichier'))}</p>` : ''}<div class="if-sum">${rows}</div>
            ${res.gps ? `<p class="if-warn">📍 ${esc(T('Cette photo contient sa position GPS. Elle est retirée d’office quand on partage (🗜 Compresser : case « Retirer le GPS et l’auteur », partage en famille, site web, livre), pas quand on télécharge le fichier lui-même ni dans une sauvegarde.'))}</p>` : ''}
            ${res.gpsHidden ? `<p class="if-muted">📍 ${esc(T('Position GPS non montrée : mode consultation, photo d’une personne vivante.'))}</p>` : ''}
            ${acts ? `<div class="if-acts"><button type="button" class="button small secondary" data-if-all>🔎 ${esc(T('Tout voir ({n})', {n: res.count}))}</button>${!ro && ctx.mediaId && ext.writeMediaMeta ? `<button type="button" class="button small secondary" data-if-fix>✏️ ${esc(T('Corriger la date ou le lieu'))}</button>` : ''}${!ro && (ctx.mediaId || ctx.file) && ext.openBatch && !none ? `<button type="button" class="button small secondary" data-if-strip>🧹 ${esc(T('Effacer les infos…'))}</button>` : ''}</div>` : ''}`;
    }
    function wireSummary(body, ctx, res) {
        body.querySelectorAll('[data-if-v]').forEach(b => { b.textContent = res.summary[b.dataset.ifV].text; });
        body.addEventListener('click', e => {
            const d = e.target.closest('[data-if-line]');
            if (d) { const k = d.dataset.ifLine, s = res.summary[k], lab = LINES.find(x => x[0] === k); const fld = res.fields.find(f => f.id === s.field) || null;
                return menuFor(d, ctx, res, {title: `${lab[1]} ${T(lab[2])}`, value: s.text, field: fld, date: k === 'date' ? R().dateParts(s.iso) : null, place: k === 'place' ? s : null}); }
            if (e.target.closest('[data-if-all]')) return openAll(ctx, res);
            if (e.target.closest('[data-if-fix]')) return ext.writeMediaMeta(ctx.mediaId, {onDone: () => { cache.delete(ctx.key); A().refreshMediaViews?.(); }});
            if (e.target.closest('[data-if-strip]')) return strip(ctx);
        });
    }
    /** 🧹 l'effacement qui existe : Traitements par lot, action « Effacer les métadonnées » (JPEG, PNG sans perte) */
    function strip(ctx) {
        const recipe = {out: ctx.mediaId ? 'version' : 'zip', cards: [{type: 'strip'}]};
        const d = ctx.mediaId ? ext.openBatch({items: [ctx.mediaId], recipe}) : ext.openBatch({files: [ctx.file], recipe});
        if (d) d.addEventListener('close', () => cache.delete(ctx.key), {once: true});
    }

    /* ═════ « 🔎 Tout voir » ═════ */
    async function openAll(ctx, res = null) {
        if (!res) { try { res = await load(ctx); } catch (e) { return toast(T('Les infos de ce fichier n’ont pas pu être lues : {e}', {e: e.message || String(e)}), 'error'); } }
        const ro = ctx.ro || kiosk();
        let tech = false;
        const body = `<div class="if-all">
            <div class="if-sumbox">${summaryHtml(ctx, res, {acts: false})}</div>
            ${res.thumbnail ? `<p class="if-thumb"><img alt="${esc(T('Vignette cachée dans le fichier'))}" data-if-thumb><small>${esc(T('Vignette cachée dans le fichier : elle peut montrer l’image d’avant une retouche ou un recadrage.'))}</small></p>` : ''}
            <input type="search" class="if-search" data-if-q placeholder="${esc(T('Chercher une information…'))}" aria-label="${esc(T('Chercher une information'))}">
            <div data-if-groups></div>
            <div class="if-acts"><button type="button" class="button small secondary" data-if-copyall>📋 ${esc(T('Tout copier'))}</button>${ro ? '' : `<button type="button" class="button small secondary" data-if-export>⤓ ${esc(T('Exporter (CSV, JSON, texte)'))}</button>`}<button type="button" class="button small secondary" data-if-tech aria-pressed="false">${esc(T('Noms techniques ⇄ noms en clair'))}</button></div></div>`;
        const dlg = ext.openDialog({eyebrow: T('ℹ️ INFOS DU FICHIER'), title: ctx.title || ctx.name || T('Infos du fichier'), wide: true, submitLabel: T('Fermer'), onSubmit: () => true, body, onOpen: d => {
            d.classList.add('if-dlg');
            d.querySelectorAll('[data-if-v]').forEach(b => { b.textContent = res.summary[b.dataset.ifV].text; });
            const th = d.querySelector('[data-if-thumb]'); if (th) { const u = URL.createObjectURL(new Blob([res.thumbnail], {type: 'image/jpeg'})); th.src = u; d.addEventListener('close', () => URL.revokeObjectURL(u)); }
            const q = d.querySelector('[data-if-q]'), box = d.querySelector('[data-if-groups]');
            const paint = () => {
                const s = fold(q.value.trim()), match = f => !s || fold(`${f.label} ${f.tech} ${f.text} ${f.raw} ${labelOf(f)}`).includes(s);
                box.replaceChildren();
                res.groups.forEach(g => {
                    const shown = g.fields.filter(match);
                    const det = document.createElement('details'); det.className = 'if-grp'; det.dataset.ifGroup = g.id; det.open = !!s ? shown.length > 0 : g.id === 'exif' && shown.length > 0;
                    const sum = document.createElement('summary'); sum.textContent = `${g.icon} ${T(g.title)} (${s ? T('{a} sur {b}', {a: shown.length, b: g.fields.length}) : g.fields.length})`; det.appendChild(sum);
                    const grid = document.createElement('div'); grid.className = 'if-tags'; grid.setAttribute('role', 'list');
                    shown.forEach(f => {
                        const row = document.createElement('div'); row.className = 'if-row'; row.setAttribute('role', 'listitem'); row.dataset.ifField = f.id;
                        const k = document.createElement('div'); k.className = 'if-k'; k.textContent = tech ? f.tech : (labelOf(f) !== f.tech ? `${labelOf(f)} (${f.tech})` : f.tech);
                        const v = document.createElement('div'); v.className = `if-v${f.binary ? ' if-bin' : ''}${f.id === 'xmp-raw.XMP' ? ' if-raw' : ''}`; const val = tech ? f.raw : f.text; v.textContent = val.length > 3000 ? `${val.slice(0, 3000)} … (${T('{n} caractères', {n: val.length.toLocaleString('fr-FR')})})` : val;
                        const b = document.createElement('button'); b.type = 'button'; b.className = 'if-dots'; b.textContent = '⋯'; b.dataset.ifF = f.id; b.setAttribute('aria-label', T('Que faire de « {x} » ?', {x: labelOf(f)}));
                        row.append(k, v, b); grid.appendChild(row);
                    });
                    det.appendChild(grid); box.appendChild(det);
                });
            };
            q.addEventListener('input', paint); q.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
            paint();
            d.addEventListener('click', e => {
                const b = e.target.closest('[data-if-f]');
                if (b) { const f = res.fields.find(x => x.id === b.dataset.ifF); if (f) menuFor(b, ctx, res, {title: labelOf(f), value: tech ? f.raw : f.text, field: f, date: dateField(res, f), place: isGpsField(f) ? res.summary.place : null}); return; }
                if (e.target.closest('[data-if-copyall]')) return copy(asText(res), T('Toutes les infos copiées.'));
                if (e.target.closest('[data-if-export]')) return exportAll(ctx, res);
                const tb = e.target.closest('[data-if-tech]'); if (tb) { tech = !tech; tb.setAttribute('aria-pressed', String(tech)); paint(); }
            });
        }});
        return dlg;
    }
    const groupTitle = g => `${g.icon} ${T(g.title)}`;
    const asRows = res => [[T('Rubrique'), T('Information'), T('Nom technique'), T('Valeur'), T('Valeur brute')], ...res.groups.flatMap(g => g.fields.map(f => [T(g.title), labelOf(f), f.tech, f.text, f.raw]))];
    const asText = res => res.groups.filter(g => g.fields.length).map(g => `${groupTitle(g)}\n${g.fields.map(f => `${labelOf(f)} (${f.tech}) : ${f.text}`).join('\n')}`).join('\n\n');
    function exportAll(ctx, res) {
        const base = String(ctx.name || ctx.title || 'image').replace(/\.[^.]+$/, '');
        const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
        const json = () => JSON.stringify({fichier: ctx.name || ctx.title || '', lu_le: new Date().toISOString(), infos: res.groups.map(g => ({rubrique: g.id, titre: T(g.title), infos: g.fields.map(f => ({nom: labelOf(f), technique: f.tech, valeur: f.text, brute: f.raw}))}))}, null, 1);
        if (!UI().exportRows) return save(new Blob([json()], {type: 'application/json'}), `${base}-infos.json`);
        return UI().exportRows({title: T('Exporter les infos du fichier'), name: T('Infos du fichier — {n}', {n: base}), rows: () => asRows(res), info: T('Informations : {n}', {n: res.count}),
            extra: [{id: 'json', label: '🧾 JSON', hint: T('toutes les infos, rangées'), ext: 'json', run: async o => save(new Blob([json()], {type: 'application/json'}), o.filename)},
                {id: 'txt', label: `📃 ${T('Texte')}`, hint: '.txt', ext: 'txt', run: async o => save(new Blob([asText(res)], {type: 'text/plain;charset=utf-8'}), o.filename)}]});
    }

    /* ═════ les branchements ═════ */
    const maskedItem = item => !!(window.LCNDA_VIS?.isMasked?.(item) || /__masquee__/.test(`${item?.filename || ''} ${item?.thumbnail || ''}`));
    /** la visionneuse (app.js, renderLightboxItem) : le volet sous le titre de l'image */
    function lightbox(item, img, visTook = false) {
        const aside = document.querySelector('#lightbox .lightbox-details'); if (!aside) return;
        let box = aside.querySelector(':scope > [data-if-box]');
        const kind = A().normalizedMediaType?.(item) || item?.media_type || '';
        if (!item || kind !== 'image' || visTook || maskedItem(item)) { if (box) { box.hidden = true; box.replaceChildren(); } return; }
        if (!box) { box = document.createElement('div'); (document.getElementById('lightbox-caption') || aside.firstChild)?.after(box); }
        const S = A().state || {};
        const ctx = lbCtx(item, img, !!S.lightboxReadOnly);
        if (img) host.set(img, ctx);
        mount(box, ctx);
    }
    const lbCtx = (item, img, ro) => ({key: `m:${item.id}:${item.filename}:${item._cacheBust || ''}`, url: `media/${encodeURIComponent(item.filename)}${item._cacheBust ? `?v=${encodeURIComponent(item._cacheBust)}` : ''}`, name: item.filename, title: item.title || '', mediaId: Number(item.id) || 0, ro, lightbox: true, get width() { return img?.naturalWidth || 0; }, get height() { return img?.naturalHeight || 0; }});
    /** 👁 Regarder un fichier (app-outils-b-regarder.js) : sous l'image */
    function regarder(view, file, img = null) {
        const box = document.createElement('div'); view.appendChild(box);
        const ctx = {key: `f:${file.name}:${file.size}:${file.lastModified}`, file, name: file.name, title: file.name, mediaId: 0, ro: false, get width() { return img?.naturalWidth || 0; }, get height() { return img?.naturalHeight || 0; }};
        if (img) host.set(img, ctx);
        mount(box, ctx);
    }
    /** clic droit sur une image : « ℹ️ Infos du fichier » (même sur « Jamais ») */
    function ctxImage(e) {
        const img = e.target?.closest?.('img'); if (!img || img.closest('.if-dlg')) return [];
        let ctx = host.get(img);
        if (img.id === 'lightbox-image') { const S = A().state, it = S?.lightboxMedia?.[S.lightboxIndex]; if (!it || maskedItem(it) || img.hidden || (A().normalizedMediaType?.(it) || it.media_type) !== 'image') return []; ctx = ctx || lbCtx(it, img, !!S.lightboxReadOnly); }
        if (!ctx) {
            const src = img.getAttribute('src') || '', m = /(?:^|\/)media\/([^?#"]+)/.exec(src); if (!m || /__masquee__/.test(src)) return [];
            const id = Number(img.closest('[data-media-id]')?.dataset.mediaId || img.dataset.mediaId || 0), file = (() => { try { return decodeURIComponent(m[1]); } catch (_) { return m[1]; } })(); // un « % » abîmé dans l'adresse : pas d'erreur
            ctx = {key: `u:${file}`, url: `media/${encodeURIComponent(file)}`, name: file.split('/').pop(), title: img.alt || '', mediaId: id, ro: false, get width() { return img.naturalWidth; }, get height() { return img.naturalHeight; }};
        }
        return [{icon: 'ℹ️', label: T('Infos du fichier'), inEditor: true, run: () => openAll(ctx)}];
    }
    ctxImage._infosFichier = true;
    const wireCtx = () => { const U = UI(); if (!U) return; if (!(U.ctxExtras || []).some(f => f._infosFichier)) (U.ctxExtras = U.ctxExtras || []).push(ctxImage); };
    window.LCNDA_UI = window.LCNDA_UI || {}; wireCtx();

    /* ═════ Réglages → Visionneuse d'images ═════ */
    const CHOICES = [['never', 'Jamais', '✓ rien de plus à l’écran', '✗ il faut passer par le clic droit « ℹ️ Infos du fichier »'], ['folded', 'Replié (une ligne)', '✓ une seule ligne, on ouvre quand on veut', '✗ une ligne de plus sous chaque image'], ['open', 'Ouvert', '✓ tout de suite sous les yeux', '✗ prend de la place']];
    function settingsHtml() {
        const cur = prefs().show;
        return `<section class="maintenance-panel if-prefs" data-if-prefs><h3>ℹ️ ${esc(T('Infos du fichier sous les images'))}</h3>
            <p class="muted">${esc(T('Date de prise, appareil, position GPS, auteur, mots-clés… : ce que la photo garde de caché, lu sur l’ordinateur.'))}</p>
            <div class="if-seg" role="radiogroup" aria-label="${esc(T('Infos du fichier sous les images'))}">${CHOICES.map(([k, l]) => `<button type="button" role="radio" aria-checked="${cur === k}" data-if-mode="${k}"${cur === k ? ' class="is-on"' : ''}>${esc(T(l))}</button>`).join('')}</div>
            <div class="if-opts">${CHOICES.map(([k, l, p, n]) => `<div class="if-opt${cur === k ? ' is-on' : ''}"><b>${esc(T(l))}</b>${k === 'folded' ? ` <small>(${esc(T('proposé'))})</small>` : ''}<div class="if-pc"><span class="if-p">${esc(T(p))}</span> · <span class="if-n">${esc(T(n))}</span></div></div>`).join('')}</div>
            <p class="muted if-small">${esc(T('Même sur « Jamais », le clic droit sur une image garde « ℹ️ Infos du fichier ». En mode consultation (invités), on peut lire mais pas ranger ni corriger, et la position GPS d’une photo de vivants n’est pas montrée.'))}</p></section>`;
    }
    function wireSettings() {
        const M = ext.maintenance = ext.maintenance || {};
        const wrap = () => {
            const orig = M.viewer_prefs; if (!orig || orig._if) return !!orig;
            M.viewer_prefs = async function (token, ...rest) {
                const r = await orig.call(this, token, ...rest);
                const page = document.querySelector('#workspace .lb-prefs'); if (page && !page.querySelector('[data-if-prefs]')) {
                    page.insertAdjacentHTML('afterbegin', settingsHtml());
                    const redraw = () => { const sec = page.querySelector('[data-if-prefs]'); if (sec) sec.outerHTML = settingsHtml(); relight(); };
                    page.addEventListener('click', e => { const b = e.target.closest('[data-if-prefs] [data-if-mode]'); if (!b || b.classList.contains('is-on')) return; const before = prefs(), mode = b.dataset.ifMode;
                        setPrefs({show: mode, open: null}); redraw();
                        undoToast(T('Infos du fichier : {m}.', {m: T(CHOICES.find(c => c[0] === mode)[1])}), {undo: () => { setPrefs(before); redraw(); }});
                    });
                }
                return r;
            };
            M.viewer_prefs._if = true;
            return true;
        };
        if (!wrap()) { const w = setInterval(() => { if (wrap()) clearInterval(w); }, 200); setTimeout(() => clearInterval(w), 20000); }
    }
    const relight = () => { const S = A().state, it = S?.lightboxMedia?.[S?.lightboxIndex]; if (document.getElementById('lightbox')?.open && it) lightbox(it, document.getElementById('lightbox-image')); };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { wireCtx(); wireSettings(); }, {once: true}); else { wireCtx(); wireSettings(); }
    ext.infosFichier = {lightbox, regarder, mount, openAll, load, prefs, setPrefs, loadExifr, KEY, _cache: cache};
})();
