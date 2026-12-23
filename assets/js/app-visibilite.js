/* LCNDA — 🔒 Visibilité d'un élément : « Confidentiel » partout et « 🙈 Masqué à l'écran » pour une image.
 * Maquettes : docs/design/confidentiel-partout.html, docs/design/images-masquees.html. Serveur : lib/visibilite.php.
 *  - Une seule entrée « 🔒 Visibilité… » dans le clic droit (UI.ctxExtras) et le ⋯ (UI.menuAt) de chaque élément (image, document,
 *    source, note, lieu, enquête, fiche, événement…) ; Ctrl+Maj+L (⇧⌘L) sur l'élément choisi. Un petit panneau : « 🔒 Confidentiel »,
 *    « 🙈 Masqué à l'écran » (images seulement) et sa raison (« ＋ Nouvelle raison… ») ; chaque changement avec « ↶ Annuler ».
 *    Une fiche, un événement, un album, une enquête photo gardent leur propre case (rien n'est recopié).
 *  - Un petit 🔒 dans le coin de ce qui est confidentiel ; pour moi, l'élément reste normal et utilisable.
 *  - Une image masquée : la page ne reçoit jamais son nom de fichier (le serveur le remplace par « __masquee__/n.svg ») ; ici, un
 *    carré neutre « 🙈 Image masquée · raison » (mediaPreviewHtml) et, dans la visionneuse, « 👁 Afficher cette fois » (jamais retenu)
 *    et « Ne plus la masquer… ». Réglage « Qui peut les afficher ? » : tout le monde, avec le mot de passe, personne.
 *  - Réglages → 🔒 Confidentialité : « Ce qui est confidentiel » rangé par sorte (Voir, Ne plus rendre confidentiel ↶), les images
 *    masquées, « Qui peut les afficher ? » et les raisons (ajouter, renommer, monter / descendre, supprimer ↶).
 *  - Partager / exporter : « 🔒 N éléments confidentiels ne partiront pas — Voir lesquels » (jamais « partager quand même »).
 *  - Consultation (kiosque) et appareils invités : rien de tout cela (lecture seule, le serveur n'envoie ni l'un ni l'autre).
 * Aucune détection automatique : rien ne regarde les images, rien ne part sur Internet. */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.maintenance = ext.maintenance || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const undo = (m, fn) => (A().undoToast ? A().undoToast(m, {undo: fn, icon: '🔒'}) : toast(m));
    const PH = '__masquee__/';
    const REASONS_KEY = 'genealogie-visibilite-raisons';
    const DEFAULT_REASONS = ['Image choquante', 'Violence ou blessure', 'Nudité', 'Mort, défunt, autopsie', 'Autre'];
    const KIND = {media: ['🖼', 'image ou document', 'images ou documents'], source: ['📚', 'source', 'sources'], note: ['📝', 'note', 'notes'], place: ['📍', 'lieu', 'lieux'],
        list: ['📋', 'liste', 'listes'], board: ['🧩', 'tableau', 'tableaux'], investigation: ['🔎', 'enquête', 'enquêtes'], person: ['👤', 'fiche', 'fiches'],
        event: ['📅', 'événement', 'événements'], album: ['📒', 'album', 'albums'], inquiry: ['🔎', 'enquête photo', 'enquêtes photo']};
    const SHORTCUT_DEFAULT = 'Mod+Shift+L';
    const SHORTCUT = () => { try { return A().shortcutKit?.comboOf?.('visibility') || SHORTCUT_DEFAULT; } catch (_) { return SHORTCUT_DEFAULT; } };
    let st = {masked: {}, conf: {}, mode: 'all', effective: 'all', has_code: false, ro: false, loaded: false};

    /* ═══════════ Le serveur ═══════════ */
    async function get(action, q = {}) { return A().api(action, q); }
    async function post(action, body) { const r = await A().api(action, {}, {method: 'POST', body}); return r && r.result ? r.result : r; }
    const kioskOn = () => !!(document.body.classList.contains('is-kiosk') || st.ro || A().state?.kiosk?.on);
    async function refresh() {
        try { const s = await get('vis_state'); st = {...st, ...s, loaded: true}; } catch (_) { st.loaded = true; }
        decorateSoon();
        return st;
    }
    const isConf = (kind, id) => (st.conf?.[kind] || []).map(Number).includes(Number(id));

    /* ═══════════ Les raisons ═══════════ */
    function reasons() {
        try { const v = JSON.parse(localStorage.getItem(REASONS_KEY) || 'null'); if (Array.isArray(v)) return v.map(x => String(x || '').trim().slice(0, 80)).filter(Boolean); } catch (_) {}
        return DEFAULT_REASONS.slice();
    }
    function saveReasons(list) { try { localStorage.setItem(REASONS_KEY, JSON.stringify(list)); } catch (_) {} }
    const reasonLabel = r => (r ? i18n(r) : '');

    /* ═══════════ 🙈 À l'écran : le carré neutre ═══════════ */
    const phId = item => { const m = /__masquee__\/(\d+)\.svg/.exec(`${item?.thumbnail || ''} ${item?.filename || ''}`); return m ? Number(m[1]) : 0; };
    function isMasked(item) {
        if (!item || typeof item !== 'object') return false;
        if (phId(item)) return true;
        const id = Number(item.media_id || item.id || 0);
        return !!(id && item.filename && st.masked && Object.prototype.hasOwnProperty.call(st.masked, String(id)) && !String(item.filename).includes(PH));
    }
    const reasonOf = item => { const id = phId(item) || Number(item?.media_id || item?.id || 0); return st.masked?.[String(id)] || ''; };
    function squareHtml(item, big = false) {
        const r = reasonLabel(reasonOf(item)), label = r ? `${i18n('Image masquée')} · ${r}` : i18n('Image masquée');
        return `<span class="vis-square${big ? ' is-big' : ''}" role="img" aria-label="${esc(label)}" data-vis-square><b aria-hidden="true">🙈</b><span>${esc(i18n('Image masquée'))}</span>${r ? `<small>${esc(r)}</small>` : ''}</span>`;
    }

    /* ═══════════ La visionneuse : « 👁 Afficher cette fois » ═══════════ */
    function needsCode() { return st.has_code && (st.effective === 'code' || st.effective === 'none'); }
    function codeField(label) {
        return `<span class="vis-code" data-vis-code hidden><label>${esc(label)}<input type="password" autocomplete="current-password" maxlength="1024" spellcheck="false" data-vis-pw></label>
            <button type="button" class="button small" data-vis-pw-ok>${esc(i18n('Valider'))}</button><small class="vis-err" role="alert" data-vis-err></small></span>`;
    }
    /** appelé par renderLightboxItem (app.js) : true si l'image est masquée (le panneau prend la place de l'image) */
    function lightbox(item, img) {
        const stage = img?.parentElement; if (!stage) return false;
        stage.querySelector(':scope > [data-vis-big]')?.remove();
        if (!isMasked(item)) return false;
        const id = phId(item) || Number(item.id) || 0, r = reasonLabel(reasonOf(item)), ro = kioskOn();
        img.hidden = true; img.removeAttribute('src');
        const box = document.createElement('div');
        box.className = 'vis-big'; box.dataset.visBig = String(id); box.setAttribute('role', 'region'); box.setAttribute('aria-label', i18n('Image masquée'));
        box.innerHTML = `<div class="vis-big-in"><b class="vis-big-ico" aria-hidden="true">🙈</b>
            <p><b>${esc(r ? i18n('Image masquée : {r}', {r}) : i18n('Image masquée'))}</b></p>
            <p class="muted">${esc(i18n('Elle a été masquée parce qu’elle peut choquer.'))}</p>
            ${ro ? '' : `<p class="vis-big-acts">${st.effective === 'none' ? `<span class="muted">${esc(i18n('Le réglage ne permet pas de l’afficher.'))}</span>` : `<button type="button" class="button secondary" data-vis-show>👁 ${esc(i18n('Afficher cette fois'))}</button>`}
                <button type="button" class="button secondary" data-vis-unmask>${esc(i18n('Ne plus la masquer…'))}</button></p>
                ${codeField(i18n('Mot de passe de cette généalogie'))}
                <p class="muted vis-small">${esc(i18n('Elle se cache de nouveau dès que tu fermes ou changes de page.'))}</p>`}</div>`;
        img.after(box);
        const reveal = async (password = '') => {
            const err = box.querySelector('[data-vis-err]'); if (err) err.textContent = '';
            try {
                const res = await post('vis_reveal', {id, password});
                if (!res?.src) return;
                box.hidden = true; img.hidden = false; img.alt = item.title || ''; img.src = res.src; // jamais retenu : seulement cette image, cette fois
            } catch (e) { if (err) { err.textContent = e.message; box.querySelector('[data-vis-code]').hidden = false; } else toast(e.message, 'error'); }
        };
        box.querySelector('[data-vis-show]')?.addEventListener('click', () => {
            if (st.effective === 'code' && st.has_code) { const c = box.querySelector('[data-vis-code]'); c.hidden = false; c.dataset.for = 'show'; c.querySelector('input').focus(); return; }
            reveal();
        });
        box.querySelector('[data-vis-unmask]')?.addEventListener('click', () => openPanel({kind: 'media', id, title: item.title || ''}));
        const ok = () => { const c = box.querySelector('[data-vis-code]'); reveal(c.querySelector('input').value); c.querySelector('input').value = ''; };
        box.querySelector('[data-vis-pw-ok]')?.addEventListener('click', ok);
        box.querySelector('[data-vis-pw]')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
        return true;
    }

    /* ═══════════ Quel élément ? (clic droit, ⋯, raccourci) ═══════════ */
    const num = v => (/^\d+$/.test(String(v ?? '')) ? Number(v) : 0);
    const RULES = [
        ['[data-vis-kind][data-vis-id]', el => [el.dataset.visKind, num(el.dataset.visId)]],
        ['[data-ong-card]', el => (el.closest('[data-ong-page]')?.dataset.ongPage === 'documents' ? ['media', num(el.dataset.ongCard)] : null)],
        ['[data-media-card-id]', el => ['media', num(el.dataset.mediaCardId)]],
        ['[data-media-id]', el => ['media', num(el.dataset.mediaId)]],
        ['[data-open-media]', el => ['media', num(el.dataset.openMedia)]],
        ['[data-lp-src-row]', el => ['source', num(el.dataset.lpSrcRow)]],
        ['tr[data-sel-id]', el => { const lp = el.closest('[data-lp]')?.dataset.lp; return lp === 'sources' ? ['source', num(el.dataset.selId)] : lp === 'notes' ? ['note', num(el.dataset.selId)] : null; }],
        ['[data-place-id]', el => ['place', num(el.dataset.placeId)]],
        ['[data-open-place-id]', el => ['place', num(el.dataset.openPlaceId)]],
        ['[data-event-id]', el => ['event', num(el.dataset.eventId)]],
        ['[data-open-investigation]', el => ['investigation', num(el.dataset.openInvestigation)]],
        ['[data-open-person]', el => ['person', num(el.dataset.openPerson)]],
    ];
    function entityAt(target) {
        if (!(target instanceof Element)) return null;
        if (target.closest('#lightbox')) { const s = A().state, it = s?.lightboxMedia?.[s.lightboxIndex]; const id = Number(it?.id || 0); return id ? {kind: 'media', id, title: it.title || it.attachment_label || ''} : null; }
        if (!target.closest('#workspace, dialog[open]') || target.closest('.vis-dlg, .ui-actmenu, [data-ctx-off]')) return null;
        for (let n = target; n && n !== document.body; n = n.parentElement) {
            for (const [sel, fn] of RULES) {
                if (!n.matches?.(sel)) continue;
                const r = fn(n); if (!r || !r[1] || !KIND[r[0]]) continue;
                const row = n.closest('tr, li, article, [class*="-card"], [class*="-row"], [class*="-item"]') || n;
                const title = (row.querySelector('.table-link, h3, h4, strong, b') || n).textContent.replace(/\s+/g, ' ').replace(/🔒/g, '').trim().slice(0, 120);
                return {kind: r[0], id: r[1], title, el: n};
            }
        }
        return null;
    }
    /** ⤓ une ligne d'une liste exportée (heritage-columns.js, app-selection.js) : confidentielle ou image masquée → elle ne part pas */
    function rowKind(el) {
        const at = n => { for (const [sel, fn] of RULES) { if (!n.matches?.(sel)) continue; const r = fn(n); if (r && r[1] && KIND[r[0]]) return r; } return null; };
        return at(el) || ((n => (n ? at(n) : null))(el.querySelector?.('[data-open-media], [data-media-id], [data-vis-kind][data-vis-id]')));
    }
    function rowHidden(el) {
        if (!(el instanceof Element)) return false;
        if (el.querySelector('img[src*="__masquee__"], [data-vis-square]')) return true;
        const r = rowKind(el); if (!r) return false;
        return isConf(r[0], r[1]) || (r[0] === 'media' && Object.prototype.hasOwnProperty.call(st.masked || {}, String(r[1])));
    }
    /** la note « 🔒 N éléments… — Voir lesquels » dans la fenêtre d'export qui s'ouvre (elle peut attendre la lecture de la liste) */
    function noteSoon() {
        let n = 0;
        const tick = () => { const side = [...document.querySelectorAll('dialog[open] .ui-export-side')].pop(); if (side && !side.dataset.visNoted) { putNote(side, 'afterbegin'); return; } if (++n < 40) setTimeout(tick, 100); };
        setTimeout(tick, 50);
    }
    const visItem = ent => ({icon: '🔒', label: i18n('Visibilité…'), shortcut: SHORTCUT(), _vis: true, run: () => openPanel(ent)});
    function ctxExtra(e) { if (kioskOn()) return []; const ent = entityAt(e.target); return ent ? [visItem(ent)] : []; }
    ctxExtra._vis = true;

    /* ═══════════ Le panneau « 🔒 Visibilité… » ═══════════ */
    async function openPanel(ent) {
        if (kioskOn()) return;
        let s;
        try { s = await get('vis_get', {kind: ent.kind, id: ent.id}); } catch (e) { toast(e.message, 'error'); return; }
        document.querySelectorAll('dialog.vis-dlg').forEach(d => d.close());
        const dlg = document.createElement('dialog');
        dlg.className = 'modal h-modal vis-dlg';
        dlg.setAttribute('aria-labelledby', 'vis-dlg-title');
        const draw = () => {
            const list = reasons(), cur = s.reason || '', known = list.includes(cur);
            dlg.innerHTML = `<form method="dialog" class="h-dialog-form"><div class="modal-head"><div><span class="eyebrow">${esc(i18n('Visibilité'))}</span><h2 id="vis-dlg-title">🔒 ${esc(i18n('Visibilité — « {t} »', {t: s.title}))}</h2></div>
                <button class="icon-button" type="button" data-vis-close aria-label="${esc(i18n('Fermer'))}">×</button></div>
                <div class="h-dialog-body vis-body">
                <label class="vis-opt"><input type="checkbox" data-vis-conf ${s.confidential ? 'checked' : ''}><span><b>🔒 ${esc(i18n('Confidentiel'))}</b>
                    <small>${esc(i18n('Reste sur cet ordinateur et pour moi : jamais partagé, exporté, imprimé dans un livre, mis sur le site, ni montré en consultation ou aux invités.'))}</small>
                    ${s.kind === 'person' && s.living ? `<small>${esc(i18n('Une personne vivante ne sort déjà jamais.'))}</small>` : ''}
                    ${s.own ? `<small>${esc(i18n('C’est la même case que sur sa fiche.'))}</small>` : ''}</span></label>
                ${s.can_mask ? `<label class="vis-opt"><input type="checkbox" data-vis-mask ${s.masked ? 'checked' : ''}><span><b>🙈 ${esc(i18n('Masqué à l’écran'))}</b>
                    <small>${esc(i18n('Image choquante : un carré neutre à la place, « Afficher cette fois » (images seulement).'))}</small></span></label>
                <fieldset class="vis-reasons" data-vis-reasons ${s.masked ? '' : 'hidden'}><legend>${esc(i18n('Pourquoi ? (facultatif, c’est ce qu’on lira à la place de l’image)'))}</legend>
                    ${list.map((r, i) => `<label class="vis-radio"><input type="radio" name="vis-reason" value="${esc(r)}" ${cur === r || (!cur && i === 0 && false) ? 'checked' : ''}> ${esc(reasonLabel(r))}</label>`).join('')}
                    ${cur && !known ? `<label class="vis-radio"><input type="radio" name="vis-reason" value="${esc(cur)}" checked> ${esc(reasonLabel(cur))}</label>` : ''}
                    <span class="vis-new" data-vis-newbox hidden><input type="text" maxlength="80" aria-label="${esc(i18n('Nouvelle raison'))}" placeholder="${esc(i18n('ex. Accident'))}" data-vis-newtxt><button type="button" class="button small" data-vis-newok>${esc(i18n('Ajouter'))}</button></span>
                    <button type="button" class="button small secondary" data-vis-newbtn>＋ ${esc(i18n('Nouvelle raison…'))}</button>
                </fieldset>
                ${codeField(i18n('Mot de passe de cette généalogie (pour ne plus la masquer)'))}` : ''}
                <p class="muted vis-small">${esc(i18n('Raccourci : {k} sur un élément choisi. « ↶ Annuler » quelques secondes.', {k: A().shortcutKit?.hint?.('visibility') || (A().keys ? A().keys.text(SHORTCUT()) : 'Ctrl+Maj+L')}))}</p>
                </div><div class="modal-actions"><span class="spacer"></span><button type="submit" class="button secondary">${esc(i18n('Fermer'))}</button></div></form>`;
            bind();
        };
        const apply = async (change, msg, back) => {
            try {
                const r = await post('vis_set', {kind: s.kind, id: s.id, ...change});
                s = r.after || s; await refresh(); after(s); draw();
                const before = r.before || {};
                undo(msg, async () => { try { await post('vis_set', {kind: s.kind, id: s.id, ...back(before)}); s = await get('vis_get', {kind: s.kind, id: s.id}); await refresh(); after(s); if (dlg.open) draw(); } catch (e) { toast(e.message, 'error'); } });
                return true;
            } catch (e) { return e; }
        };
        function bind() {
            dlg.querySelector('[data-vis-close]').addEventListener('click', () => dlg.close());
            dlg.querySelector('[data-vis-conf]').addEventListener('change', async e => {
                const on = e.target.checked;
                const r = await apply({confidential: on ? 1 : 0}, on ? i18n('🔒 « {t} » est confidentiel.', {t: s.title}) : i18n('« {t} » n’est plus confidentiel.', {t: s.title}), b => ({confidential: b.confidential ? 1 : 0}));
                if (r !== true) { e.target.checked = !on; toast(r.message, 'error'); }
            });
            const mask = dlg.querySelector('[data-vis-mask]');
            const picked = () => dlg.querySelector('input[name="vis-reason"]:checked')?.value || '';
            mask?.addEventListener('change', async () => {
                if (mask.checked) {
                    dlg.querySelector('[data-vis-reasons]').hidden = false;
                    const r = await apply({masked: 1, reason: picked() || s.reason || ''}, i18n('🙈 Image masquée.'), b => ({masked: b.masked ? 1 : 0, reason: b.reason || '', password: ''}));
                    if (r !== true) { mask.checked = false; toast(r.message, 'error'); }
                    return;
                }
                if (needsCode()) { mask.checked = true; const c = dlg.querySelector('[data-vis-code]'); c.hidden = false; c.querySelector('input').focus(); return; }
                const r = await apply({masked: 0}, i18n('L’image n’est plus masquée.'), b => ({masked: b.masked ? 1 : 0, reason: b.reason || ''}));
                if (r !== true) { mask.checked = true; toast(r.message, 'error'); }
            });
            const pwOk = async () => {
                const c = dlg.querySelector('[data-vis-code]'), pw = c.querySelector('input').value, err = c.querySelector('[data-vis-err]');
                const r = await apply({masked: 0, password: pw}, i18n('L’image n’est plus masquée.'), b => ({masked: b.masked ? 1 : 0, reason: b.reason || ''}));
                if (r !== true && dlg.open) { const c2 = dlg.querySelector('[data-vis-code]'); if (c2) { c2.hidden = false; c2.querySelector('[data-vis-err]').textContent = r.message; } } else if (err) err.textContent = '';
            };
            dlg.querySelector('[data-vis-pw-ok]')?.addEventListener('click', pwOk);
            dlg.querySelector('[data-vis-pw]')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); pwOk(); } });
            dlg.querySelectorAll('input[name="vis-reason"]').forEach(x => x.addEventListener('change', async () => {
                if (!s.masked) return;
                const r = await apply({reason: x.value}, i18n('Raison changée : {r}.', {r: reasonLabel(x.value)}), b => ({reason: b.reason || ''}));
                if (r !== true) toast(r.message, 'error');
            }));
            const nb = dlg.querySelector('[data-vis-newbtn]'), box = dlg.querySelector('[data-vis-newbox]');
            nb?.addEventListener('click', () => { box.hidden = false; nb.hidden = true; box.querySelector('input').focus(); });
            const add = async () => {
                const v = box.querySelector('input').value.replace(/\s+/g, ' ').trim().slice(0, 80); if (!v) return;
                const list = reasons(); if (!list.includes(v)) { list.splice(Math.max(0, list.length - (list[list.length - 1] === 'Autre' ? 1 : 0)), 0, v); saveReasons(list); }
                if (s.masked) { const r = await apply({reason: v}, i18n('Raison ajoutée : {r}.', {r: v}), b => ({reason: b.reason || ''})); if (r !== true) toast(r.message, 'error'); }
                else { draw(); dlg.querySelector(`input[name="vis-reason"][value="${CSS.escape(v)}"]`)?.click(); }
            };
            box?.querySelector('[data-vis-newok]').addEventListener('click', add);
            box?.querySelector('input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); box.hidden = true; nb.hidden = false; } });
        }
        draw();
        document.body.appendChild(dlg);
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal();
        dlg.querySelector('[data-vis-conf]')?.focus();
    }

    /** Après un changement : la vue se redessine (une image masquée ne doit plus jamais être demandée) */
    function after(s) {
        const S = A().state || {};
        if (s.kind === 'media' && document.querySelector('#lightbox[open]') && Array.isArray(S.lightboxMedia)) {
            const it = S.lightboxMedia.find(x => Number(x.id) === Number(s.id));
            if (it && s.masked && !String(it.filename || '').includes(PH)) { it._visReal = it.filename; it._visThumb = it.thumbnail; it.filename = `${PH}${s.id}.svg`; it.thumbnail = ''; }
            if (it && !s.masked && it._visReal) { it.filename = it._visReal; it.thumbnail = it._visThumb || ''; delete it._visReal; }
            if (it && !s.masked && String(it.filename || '').includes(PH)) document.querySelector('#lightbox')?.close(); // son vrai nom arrivera avec la page redessinée
            else try { A().renderLightboxItem?.(); } catch (_) {}
        }
        if (S.module === 'maintenance' && S.maintenanceTab === 'confidentialite') return renderPage(++S.workspaceToken);
        try {
            if (S.module === 'personnes' && S.currentPersonId && A().selectPerson) A().selectPerson(S.currentPersonId, false);
            else if (S.module === 'listes' && A().renderList) A().renderList();
            else if (S.module && A().setModule && !document.querySelector('#lightbox[open]')) A().setModule(S.module);
        } catch (_) {}
    }

    /* ═══════════ 🔒 Le petit cadenas dans le coin ═══════════ */
    let decoTimer = 0;
    function decorateSoon() { if (decoTimer) return; decoTimer = requestAnimationFrame(() => { decoTimer = 0; decorate(); }); }
    function decorate() {
        const ws = document.querySelector('#workspace'); if (!ws) return;
        ws.querySelectorAll('[data-vis-lock]').forEach(b => { const host = b.closest('[data-vis-host]'); const k = host?.dataset.visHost?.split(':'); if (!k || !isConf(k[0], k[1]) || kioskOn()) { b.remove(); host?.removeAttribute('data-vis-host'); } });
        if (kioskOn() || !Object.values(st.conf || {}).some(a => a && a.length)) return;
        const put = (el, kind, id, corner) => {
            if (!el || !id || !isConf(kind, id) || el.querySelector(':scope > [data-vis-lock], :scope [data-vis-lock]')) return;
            const b = document.createElement('span');
            b.className = corner ? 'vis-lock is-corner' : 'vis-lock'; b.dataset.visLock = ''; b.textContent = '🔒';
            b.title = i18n('Confidentiel'); b.setAttribute('aria-label', i18n('Confidentiel')); b.setAttribute('role', 'img');
            el.dataset.visHost = `${kind}:${id}`;
            if (corner) el.classList.add('vis-host');
            if (el.tagName === 'TR') { const td = el.querySelector('td:not(.lp-more-col) .table-link, td:not(.lp-more-col) b, td:not(.lp-more-col)'); (td || el.cells[0])?.after?.(b); if (!b.isConnected) el.cells[0]?.append(b); }
            else el.append(b);
        };
        ws.querySelectorAll('[data-ong-page="documents"] [data-ong-card]').forEach(el => put(el, 'media', num(el.dataset.ongCard), true));
        ws.querySelectorAll('.media-card-item[data-media-card-id]').forEach(el => put(el, 'media', num(el.dataset.mediaCardId), true));
        ws.querySelectorAll('tr').forEach(tr => {
            const om = tr.querySelector('[data-open-media]'); if (om) return put(tr, 'media', num(om.dataset.openMedia));
            if (tr.matches('[data-vis-kind][data-vis-id]')) return put(tr, tr.dataset.visKind, num(tr.dataset.visId));
            const lp = tr.matches('[data-sel-id]') ? tr.closest('[data-lp]')?.dataset.lp : '';
            if (lp === 'sources') put(tr, 'source', num(tr.dataset.selId)); else if (lp === 'notes') put(tr, 'note', num(tr.dataset.selId));
        });
    }

    /* ═══════════ Une nouvelle source : la case discrète « 🔒 Confidentiel » ═══════════ */
    function creationBoxes() {
        if (kioskOn()) return;
        document.querySelectorAll('#source-dialog[open] #source-form').forEach(form => {
            let box = form.querySelector('[data-vis-newbox-form]');
            if (!box) {
                box = document.createElement('label'); box.className = 'checkbox-line vis-newconf'; box.dataset.visNewboxForm = '';
                box.innerHTML = `<input type="checkbox" data-vis-new> 🔒 ${esc(i18n('Confidentiel'))} <small class="muted">${esc(i18n('jamais partagé ni exporté'))}</small>`;
                (form.querySelector('.modal-actions') || form.lastElementChild)?.before(box);
            }
            box.hidden = !!(form.elements.id && form.elements.id.value);
        });
    }
    async function afterCreate(form, kind, id) {
        const box = form?.querySelector?.('[data-vis-new]');
        if (!box?.checked || !id) return;
        box.checked = false;
        try { await post('vis_set', {kind, id, confidential: 1}); await refresh(); } catch (e) { toast(e.message, 'error'); }
    }

    /* ═══════════ Partager / exporter : ce qui ne partira pas ═══════════ */
    async function noteHtml() {
        let s; try { s = await get('vis_export_summary'); } catch (_) { return ''; }
        const by = s.by || {}, total = Number(s.total || 0), masked = Number(s.masked || 0);
        if (!total && !masked) return '';
        const P = (n, one, many) => (A().plural ? A().plural(n, i18n(one), i18n(many)) : `${n} ${n > 1 ? many : one}`);
        const parts = Object.entries(by).map(([k, n]) => P(Number(n), KIND[k]?.[1] || k, KIND[k]?.[2] || k));
        return `<div class="vis-note" role="note" data-vis-note>${total ? `🔒 <b>${esc(total > 1 ? i18n('{n} éléments confidentiels ne partiront pas', {n: total}) : i18n('1 élément confidentiel ne partira pas'))}</b> : ${esc(parts.join(', '))}. ` : ''}`
            + `${masked ? `${total ? '<br>' : ''}🙈 ${esc(masked > 1 ? i18n('{n} images masquées sont laissées de côté.', {n: masked}) : i18n('1 image masquée est laissée de côté.'))} ` : ''}`
            + `<button type="button" class="vis-link" data-vis-which>${esc(i18n('Voir lesquels'))}</button>`
            + `<br><small class="muted">${esc(i18n('Et comme toujours : les personnes vivantes et les fiches confidentielles.'))}</small></div>`;
    }
    async function putNote(where, how = 'afterbegin') {
        if (!where || where.querySelector?.('[data-vis-note]') || where.parentElement?.querySelector(':scope > [data-vis-note]') || where.dataset.visNoted) return;
        where.dataset.visNoted = '1';
        const html = await noteHtml(); if (!html || !where.isConnected) return;
        where.insertAdjacentHTML(how, html);
        where.parentElement?.querySelector('[data-vis-which]')?.addEventListener('click', e => { e.preventDefault(); whichDialog(); });
        where.querySelector?.('[data-vis-which]')?.addEventListener('click', e => { e.preventDefault(); whichDialog(); });
    }
    function exportNotes() {
        if (kioskOn()) return;
        const page = document.querySelector('#gedcom-export-form')?.closest('.page'); if (page) putNote(page.querySelector(':scope > .page-header') || page, page.querySelector(':scope > .page-header') ? 'afterend' : 'afterbegin');
        document.querySelectorAll('dialog[open] [data-fs-summary]').forEach(x => putNote(x, 'beforebegin'));
    }
    async function whichDialog() {
        let d; try { d = await get('vis_list'); } catch (e) { toast(e.message, 'error'); return; }
        const groups = (d.groups || []).filter(g => g.items.length && g.kind !== 'person');
        const dlg = document.createElement('dialog'); dlg.className = 'modal h-modal vis-dlg';
        dlg.setAttribute('aria-labelledby', 'vis-which-title');
        dlg.innerHTML = `<form method="dialog" class="h-dialog-form"><div class="modal-head"><div><span class="eyebrow">${esc(i18n('Partager / exporter'))}</span><h2 id="vis-which-title">🔒 ${esc(i18n('Ce qui ne partira pas'))}</h2></div><button class="icon-button" type="button" value="cancel" data-vis-close aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="h-dialog-body vis-body">${groups.map(g => `<h3 class="vis-h">${esc(g.icon)} ${esc(g.label)} <small>(${g.items.length})</small></h3><ul class="vis-ul">${g.items.map(it => `<li>🔒 ${esc(it.title)}</li>`).join('')}</ul>`).join('')}
            ${(d.masked || []).length ? `<h3 class="vis-h">🙈 ${esc(i18n('Images masquées'))} <small>(${d.masked.length})</small></h3><ul class="vis-ul">${d.masked.map(m => `<li>🙈 ${esc(m.title)}${m.reason ? ` · <small>${esc(reasonLabel(m.reason))}</small>` : ''}</li>`).join('')}</ul>` : ''}
            <p class="muted vis-small">${esc(i18n('Pour partager un élément, enlève d’abord son 🔒 (Réglages → 🔒 Confidentialité).'))}</p></div>
            <div class="modal-actions"><span class="spacer"></span><button type="submit" class="button secondary">${esc(i18n('Fermer'))}</button></div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('close', () => dlg.remove());
        dlg.querySelector('[data-vis-close]').addEventListener('click', () => dlg.close());
        dlg.showModal();
    }

    /* ═══════════ Réglages → 🔒 Confidentialité ═══════════ */
    function registerTab() {
        const tabs = A().defaultMaintenanceTabs; if (!Array.isArray(tabs)) return false;
        if (!tabs.some(t => t[0] === 'confidentialite')) { const i = tabs.findIndex(t => t[0] === 'qui_a_vu'); const row = ['confidentialite', '14e', '🔒 Confidentialité']; if (i >= 0) tabs.splice(i + 1, 0, row); else tabs.push(row); }
        if (ext.maintKeywords && !ext.maintKeywords.confidentialite) ext.maintKeywords.confidentialite = 'confidentiel confidentialité privé cadenas masquer image masquée choquante enfant violence nudité raison partager exporter';
        return true;
    }
    const S = () => A().state || {};
    ext.openConfidentialite = () => { S().maintenanceTab = 'confidentialite'; A().setModule('maintenance'); };
    function openItem(it) {
        const app = A(), s = S();
        if (it.kind === 'person') { s.currentPersonId = it.id; return app.setModule('personnes'); }
        if (it.kind === 'event' && it.person_id) { s.currentPersonId = it.person_id; return app.setModule('personnes'); }
        if (it.kind === 'media' && app.openLightbox) return app.openLightbox([{id: it.id, title: it.title, filename: it.filename, media_type: it.media_type || 'image'}], 0, true);
        if (it.kind === 'investigation') { s.currentInvestigationId = it.id; s.enquetesTab = 'enquetes'; return app.setModule('enquetes'); }
        const list = {source: 'sources_list', note: 'notes_list', place: 'places'}[it.kind];
        if (list) { s.listType = list; return app.setModule('listes'); }
    }
    const canOpen = it => ['person', 'media', 'investigation', 'source', 'note', 'place'].includes(it.kind) || (it.kind === 'event' && it.person_id);
    let pageOpen = {};
    async function renderPage(token) {
        const ws = document.querySelector('#workspace'); if (!ws) return;
        let d;
        try { d = await get('vis_list'); await refresh(); } catch (e) { if (token === S().workspaceToken) ws.innerHTML = `<section class="page">${UI().notice ? UI().notice('error', e.message) : esc(e.message)}</section>`; return; }
        if (token !== S().workspaceToken || S().module !== 'maintenance' || S().maintenanceTab !== 'confidentialite') return;
        const ro = !!d.ro || kioskOn();
        const groups = (d.groups || []).filter(g => g.items.length);
        const head = UI().pageHeader ? UI().pageHeader({title: i18n('Confidentialité'), icon: '🔒', help: esc(i18n('Ce qui reste pour toi, et les images que tu as masquées.'))}) : `<h2>🔒 ${esc(i18n('Confidentialité'))}</h2>`;
        const confRows = groups.map(g => `<div class="vis-row" data-vis-group="${esc(g.kind)}"><span class="vis-k">${esc(g.icon)} ${esc(g.label)}</span><span class="vis-n">${g.items.length}</span>
            <button type="button" class="button small secondary" data-vis-see="${esc(g.kind)}" aria-expanded="${pageOpen[g.kind] ? 'true' : 'false'}">${esc(i18n('Voir'))}</button>
            <ul class="vis-items" ${pageOpen[g.kind] ? '' : 'hidden'}>${g.items.map(it => `<li><span class="vis-t">🔒 ${esc(it.title)}</span><span class="vis-acts">${canOpen(it) ? `<button type="button" class="button small secondary" data-vis-open="${esc(it.kind)}:${it.id}">${esc(i18n('Ouvrir'))}</button>` : ''}${ro ? '' : `<button type="button" class="button small secondary" data-vis-unconf="${esc(it.kind)}:${it.id}">${esc(i18n('Ne plus rendre confidentiel'))}</button>`}</span></li>`).join('')}</ul></div>`).join('');
        const mode = d.mode || 'all', eff = d.effective || mode;
        const modeRow = (v, label) => `<label class="vis-radio"><input type="radio" name="vis-mode" value="${v}" ${mode === v ? 'checked' : ''} ${ro || (v === 'code' && !d.has_code) ? 'disabled' : ''}> ${label}</label>`;
        const list = reasons();
        ws.innerHTML = `<section class="page vis-page" data-vis-page>${head}
            ${ro ? (UI().notice ? UI().notice('info', i18n('Mode consultation : rien ne peut être modifié.')) : '') : ''}
            <div class="vis-grid">
            <section class="maintenance-panel vis-card" aria-labelledby="vis-h-conf"><h3 id="vis-h-conf">🔒 ${esc(i18n('Ce qui est confidentiel'))}</h3>
                <p class="muted">${esc(i18n('Ça ne sort jamais : partages, exports, livres, site web, copie pour la famille, consultation et invités du réseau. Une sauvegarde à toi garde tout.'))}</p>
                ${groups.length ? `<div class="vis-rows" role="list">${confRows}</div>` : `<p class="vis-empty">${esc(i18n('Rien de confidentiel pour l’instant. Clic droit sur un élément → « 🔒 Visibilité… ».'))}</p>`}
                <p class="muted vis-small">${esc(i18n('Et toujours : les personnes vivantes.'))}</p>
                <fieldset class="vis-fs vis-guests" data-vis-guestsfs><legend>👀 ${esc(i18n('Ce que voient les invités'))}</legend>
                    <label class="checkbox-line"><input type="checkbox" data-vis-guests ${d.guests_hide ? 'checked' : ''} ${ro ? 'disabled' : ''}> ${esc(i18n('Masquer les personnes vivantes et confidentielles'))}</label>
                    <small class="muted vis-sub">${esc(i18n('✓ plus discret pour la famille vivante · ✗ dans l’arbre, ces fiches deviennent « Personne vivante » ou « Fiche confidentielle »'))}</small>
                    <small class="muted vis-sub">${esc(i18n('Invités : le mode consultation et les appareils du réseau. Rien ne change pour toi.'))}</small>
                </fieldset></section>
            <section class="maintenance-panel vis-card" aria-labelledby="vis-h-mask"><h3 id="vis-h-mask">🙈 ${esc(i18n('Images masquées'))}</h3>
                <fieldset class="vis-fs" data-vis-modefs><legend>${esc(i18n('Qui peut les afficher ?'))}</legend>
                    ${modeRow('all', esc(i18n('Tout le monde, en cliquant « Afficher cette fois »')))}
                    ${modeRow('code', `🔒 ${esc(i18n('Seulement avec le mot de passe de cette généalogie (si un enfant utilise l’ordinateur)'))}`)}
                    ${d.has_code ? '' : `<small class="muted vis-sub">${esc(i18n('Pour ce choix, pose d’abord un mot de passe : Réglages → 🔐 Mot de passe de cette généalogie.'))}</small>`}
                    ${modeRow('none', esc(i18n('Personne : pas de bouton « Afficher » (il faut d’abord changer ce réglage, avec le mot de passe)')))}
                    ${codeField(i18n('Mot de passe de cette généalogie (pour changer ce réglage)'))}
                </fieldset>
                <fieldset class="vis-fs"><legend>${esc(i18n('Les images masquées ({n})', {n: (d.masked || []).length}))}</legend>
                    ${(d.masked || []).length ? `<ul class="vis-items vis-masked">${d.masked.map(m => `<li><span class="vis-t">🙈 ${esc(m.title)}</span><small class="vis-why">${esc(reasonLabel(m.reason) || '—')}</small>${ro ? '' : `<span class="vis-acts"><button type="button" class="button small secondary" data-vis-unmask-id="${m.id}" data-vis-title="${esc(m.title)}">${esc(i18n('Ne plus masquer'))}</button></span>`}</li>`).join('')}</ul>`
                        : `<p class="vis-empty">${esc(i18n('Aucune image masquée. Clic droit sur une image → « 🔒 Visibilité… » → « 🙈 Masqué à l’écran ».'))}</p>`}
                </fieldset>
                <fieldset class="vis-fs" data-vis-reasons-edit><legend>${esc(i18n('Les raisons proposées'))}</legend>
                    <ol class="vis-rlist">${list.map((r, i) => `<li data-vis-r="${i}"><input type="text" maxlength="80" value="${esc(reasonLabel(r))}" data-vis-rname="${esc(r)}" aria-label="${esc(i18n('Renommer la raison « {r} »', {r: reasonLabel(r)}))}" ${ro ? 'disabled' : ''}>
                        <button type="button" class="icon-button" data-vis-rup aria-label="${esc(i18n('Monter'))}" title="${esc(i18n('Monter'))}" ${ro || !i ? 'disabled' : ''}>↑</button><button type="button" class="icon-button" data-vis-rdown aria-label="${esc(i18n('Descendre'))}" title="${esc(i18n('Descendre'))}" ${ro || i === list.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="icon-button danger" data-vis-rdel aria-label="${esc(i18n('Supprimer la raison « {r} »', {r: reasonLabel(r)}))}" title="${esc(i18n('Supprimer'))}" ${ro ? 'disabled' : ''}>🗑</button></li>`).join('')}</ol>
                    ${ro ? '' : `<span class="vis-new"><input type="text" maxlength="80" placeholder="${esc(i18n('Nouvelle raison'))}" aria-label="${esc(i18n('Nouvelle raison'))}" data-vis-radd-txt><button type="button" class="button small" data-vis-radd>＋ ${esc(i18n('Ajouter'))}</button></span>`}
                    <small class="muted vis-sub">${esc(i18n('Une raison supprimée reste écrite sur les images déjà masquées.'))}</small>
                </fieldset></section></div></section>`;
        const root = ws.querySelector('[data-vis-page]');
        if (ro) return;
        root.addEventListener('click', async e => {
            const see = e.target.closest('[data-vis-see]');
            if (see) { const k = see.dataset.visSee, ul = see.parentElement.querySelector('.vis-items'); ul.hidden = !ul.hidden; pageOpen[k] = !ul.hidden; see.setAttribute('aria-expanded', String(!ul.hidden)); return; }
            const op = e.target.closest('[data-vis-open]');
            if (op) { const [k, id] = op.dataset.visOpen.split(':'); const it = groups.find(g => g.kind === k)?.items.find(x => String(x.id) === id); if (it) openItem(it); return; }
            const un = e.target.closest('[data-vis-unconf]');
            if (un) {
                const [kind, id] = un.dataset.visUnconf.split(':'); const it = groups.find(g => g.kind === kind)?.items.find(x => String(x.id) === id);
                try {
                    await post('vis_set', {kind, id: Number(id), confidential: 0});
                    undo(i18n('« {t} » n’est plus confidentiel.', {t: it?.title || ''}), async () => { await post('vis_set', {kind, id: Number(id), confidential: 1}); renderPage(++S().workspaceToken); });
                    renderPage(++S().workspaceToken);
                } catch (err) { toast(err.message, 'error'); }
                return;
            }
            const um = e.target.closest('[data-vis-unmask-id]');
            if (um) { openPanel({kind: 'media', id: Number(um.dataset.visUnmaskId), title: um.dataset.visTitle || ''}); return; }
            const li = e.target.closest('[data-vis-r]');
            if (li && e.target.closest('[data-vis-rup], [data-vis-rdown], [data-vis-rdel]')) {
                const i = Number(li.dataset.visR), list = reasons();
                if (e.target.closest('[data-vis-rdel]')) {
                    const gone = list.splice(i, 1)[0]; saveReasons(list); renderPage(++S().workspaceToken);
                    undo(i18n('Raison supprimée : {r}.', {r: reasonLabel(gone)}), () => { const l = reasons(); l.splice(Math.min(i, l.length), 0, gone); saveReasons(l); renderPage(++S().workspaceToken); });
                    return;
                }
                const j = e.target.closest('[data-vis-rup]') ? i - 1 : i + 1; if (j < 0 || j >= list.length) return;
                [list[i], list[j]] = [list[j], list[i]]; saveReasons(list); await renderPage(++S().workspaceToken);
                document.querySelector(`[data-vis-r="${j}"] ${e.target.closest('[data-vis-rup]') ? '[data-vis-rup]' : '[data-vis-rdown]'}`)?.focus();
                return;
            }
            if (e.target.closest('[data-vis-radd]')) addReason();
            if (e.target.closest('[data-vis-pw-ok]')) changeMode(root.querySelector('[data-vis-modefs] input[name="vis-mode"]:checked')?.value, root.querySelector('[data-vis-pw]').value);
        });
        const addReason = () => {
            const inp = root.querySelector('[data-vis-radd-txt]'); const v = inp.value.replace(/\s+/g, ' ').trim().slice(0, 80); if (!v) return;
            const list = reasons(); if (list.includes(v)) { toast(i18n('Cette raison existe déjà.'), 'error'); return; }
            list.push(v); saveReasons(list); renderPage(++S().workspaceToken).then(() => document.querySelector('[data-vis-radd-txt]')?.focus());
            undo(i18n('Raison ajoutée : {r}.', {r: v}), () => { saveReasons(reasons().filter(x => x !== v)); renderPage(++S().workspaceToken); });
        };
        root.querySelector('[data-vis-radd-txt]')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addReason(); } });
        root.querySelector('[data-vis-pw]')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); changeMode(root.querySelector('[data-vis-modefs] input[name="vis-mode"]:checked')?.value, e.target.value); } });
        root.querySelectorAll('[data-vis-rname]').forEach(inp => inp.addEventListener('change', async () => {
            const from = inp.dataset.visRname, to = inp.value.replace(/\s+/g, ' ').trim().slice(0, 80), list = reasons(), i = list.indexOf(from);
            if (!to || i < 0 || to === reasonLabel(from)) { inp.value = reasonLabel(from); return; }
            list[i] = to; saveReasons(list);
            try { await post('vis_reason_rename', {from, to}); } catch (_) {}
            undo(i18n('Raison renommée : {r}.', {r: to}), async () => { const l = reasons(), k = l.indexOf(to); if (k >= 0) { l[k] = from; saveReasons(l); } try { await post('vis_reason_rename', {from: to, to: from}); } catch (_) {} renderPage(++S().workspaceToken); });
            renderPage(++S().workspaceToken);
        }));
        async function changeMode(v, password = '') {
            if (!v) return;
            const fs = root.querySelector('[data-vis-modefs]'), code = fs.querySelector('[data-vis-code]');
            if (v !== eff && (eff === 'code' || eff === 'none') && d.has_code && !password) { code.hidden = false; code.querySelector('input').focus(); return; }
            try {
                const r = await post('vis_mode', {mode: v, password});
                await refresh();
                const before = r.before || eff;
                const names = {all: i18n('Tout le monde'), code: i18n('Avec le mot de passe'), none: i18n('Personne', {ctx: 'aucun'})};
                if (before === 'all') undo(i18n('Images masquées : {m}.', {m: names[v]}), async () => { await post('vis_mode', {mode: 'all'}); await refresh(); renderPage(++S().workspaceToken); });
                else toast(i18n('Images masquées : {m}.', {m: names[v]}));
                renderPage(++S().workspaceToken);
            } catch (err) { code.hidden = false; code.querySelector('[data-vis-err]').textContent = err.message; const back = fs.querySelector(`input[value="${mode}"]`); if (back) back.checked = true; }
        }
        root.querySelectorAll('input[name="vis-mode"]').forEach(x => x.addEventListener('change', () => changeMode(x.value)));
        // 👀 ce que voient les invités (serveur : vis_guests, lib/visibilite.php ; un invité ne peut pas le changer)
        root.querySelector('[data-vis-guests]')?.addEventListener('change', async e => {
            const hide = e.target.checked;
            try {
                const r = await post('vis_guests', {hide: hide ? 1 : 0});
                const back = !!r.before;
                undo(hide ? i18n('Les invités ne voient plus les personnes vivantes et confidentielles.') : i18n('Les invités voient de nouveau les personnes vivantes et confidentielles.'),
                    async () => { await post('vis_guests', {hide: back ? 1 : 0}); renderPage(++S().workspaceToken); });
            } catch (err) { e.target.checked = !hide; toast(err.message, 'error'); }
        });
    }
    ext.maintenance.confidentialite = token => renderPage(token);

    /* ═══════════ Les branchements ═══════════ */
    function wireMenus() {
        const U = UI(); if (!U.menuAt) return false;
        if (!(U.ctxExtras || []).some(f => f._vis)) (U.ctxExtras = U.ctxExtras || []).push(ctxExtra);
        if (!U.menuAt._vis) {
            const orig = U.menuAt;
            // un ⋯ ouvert d'un clic dans une ligne : la même entrée « 🔒 Visibilité… » (le clic droit l'a déjà, par UI.ctxExtras)
            U.menuAt = function (anchor, items, opts) {
                try {
                    const viaCtx = U._menuPoint && Date.now() - (U._menuPoint.t || 0) < 1500;
                    if (anchor instanceof Element && Array.isArray(items) && !viaCtx && opts?.reorder !== false && !kioskOn() && !anchor.closest('.page-header, .ui-ph, [data-bar-key], .ui-actmenu, .vis-dlg') && !items.some(it => it && it._vis)) {
                        const ent = entityAt(anchor); if (ent) items = [...items, '-', visItem(ent)];
                    }
                } catch (_) {}
                return orig.call(this, anchor, items, opts);
            };
            U.menuAt._vis = true;
        }
        if (U.openExportDialog && !U.openExportDialog._vis) {
            const oe = U.openExportDialog;
            U.openExportDialog = function (o = {}) {
                const p = oe.call(this, o);
                if (o && o.visNote && !kioskOn()) noteSoon();
                return p;
            };
            U.openExportDialog._vis = true;
        }
        // ⤓ la fenêtre commune d'export d'une liste (UI.exportRows) : la même note ; les lignes, elles, sont déjà triées (rowHidden)
        if (U.exportRows && !U.exportRows._vis) {
            const er = U.exportRows;
            U.exportRows = function (o = {}) { const r = er.call(this, o); if (!kioskOn()) noteSoon(); return r; };
            U.exportRows._vis = true;
        }
        // 🖨 une impression : jamais une image masquée, même pas son carré
        ['openPrintDialog', 'printDocument'].forEach(name => {
            const f = U[name]; if (!f || f._vis) return;
            U[name] = function (o, ...rest) {
                try { if (o && typeof o.html === 'string') o = {...o, html: o.html.replace(/<img\b[^>]*__masquee__[^>]*>/gi, '').replace(/<span class="vis-square[^"]*"[^>]*>[\s\S]*?<\/span>\s*<\/span>|<span class="vis-square[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')}; else if (typeof o === 'string') o = o.replace(/<img\b[^>]*__masquee__[^>]*>/gi, ''); } catch (_) {}
                return f.call(this, o, ...rest);
            };
            U[name]._vis = true;
        });
        return true;
    }
    /* ⇧⌘L (Ctrl+Maj+L) : déclaré avec les autres dans app.js (SHORTCUT_DEFS « visibility », Réglages → Raccourcis clavier, modifiable) ;
     * il ne prend la touche que s'il y a un élément choisi (le focus) ou sous la souris */
    let lastHover = null;
    document.addEventListener('mouseover', e => { lastHover = e.target; }, {passive: true});
    function target() {
        if (kioskOn()) return null;
        const f = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
        return (f && entityAt(f)) || entityAt(lastHover);
    }
    function shortcutRun() { const ent = target(); if (ent) openPanel(ent); }

    Object.assign(window.LCNDA_VIS = window.LCNDA_VIS || {}, {isMasked, squareHtml, lightbox, openPanel, refresh, afterCreate, entityAt, reasons, state: () => st, whichDialog, rowHidden, target, shortcutRun});
    ext.vis = window.LCNDA_VIS;
    (ext.afterExport = ext.afterExport || []).push(() => setTimeout(exportNotes, 0));

    const start = () => {
        registerTab();
        if (!wireMenus()) { const w = setInterval(() => { if (wireMenus()) clearInterval(w); }, 200); setTimeout(() => clearInterval(w), 30000); }
        const go = () => { if (A().api && A().state?.csrf) { refresh(); return true; } return false; };
        if (!go()) { const w = setInterval(() => { if (go()) clearInterval(w); }, 250); setTimeout(() => clearInterval(w), 60000); }
        new MutationObserver(() => { decorateSoon(); creationBoxes(); exportNotes(); }).observe(document.body, {childList: true, subtree: true});
        window.addEventListener('lcnda:data-changed', e => { if (/^(vis_|kiosk_)/.test(e.detail?.action || '')) return; });
    };
    registerTab();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
})();
