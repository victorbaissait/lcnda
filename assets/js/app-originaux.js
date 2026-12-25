/* LCNDA — 📷 Les originaux des photos et les noms simples (serveur : lib/photo_originaux.php, lib/noms_simples.php).
 *  - dans la fiche d'une photo : « ↺ Revenir à l'original » (après une rotation), le HEIC d'origine à télécharger, le nom d'origine ;
 *  - Réglages → Fichiers des médias : la place prise par les originaux, et de quoi les supprimer ;
 *  - au démarrage, en arrière-plan : les photos déjà importées au nom compliqué reçoivent un nom simple (annulable). */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const readOnly = () => !!window.LCNDA_GUEST || document.body.classList.contains('is-kiosk');
    const size = n => (window.LCNDA_CONVERT?.sizeText ? window.LCNDA_CONVERT.sizeText(n) : `${Math.round(n / 104857.6) / 10} Mo`);
    const get = async (action, q = {}) => A().api(action, q);
    const post = async (action, body) => { const r = await A().api(action, {}, {method: 'POST', body}); return r.result ?? r; };

    /* ═════ la fiche d'une photo ═════ */
    let asked = 0;
    async function lightbox(item, readonly = false) {
        const actions = document.querySelector('#lightbox .lightbox-actions'); if (!actions) return;
        let box = document.querySelector('#lightbox [data-orig-box]');
        if (!box) { box = document.createElement('div'); box.dataset.origBox = ''; box.className = 'orig-box'; actions.before(box); }
        box.hidden = true; box.innerHTML = '';
        const n = ++asked, id = Number(item?.id || 0); if (!id || readOnly()) return;
        let info; try { info = await get('photo_orig_info', {media_id: id}); } catch (_) { return; }
        if (n !== asked) return;
        const ro = readonly || readOnly(), parts = [];
        if (info.revert && !ro) parts.push(`<button type="button" class="button small secondary" data-orig-revert>${esc(T('↺ Revenir à l’original'))}</button>`);
        if (info.heic) parts.push(`<a class="button small secondary" data-orig-heic download href="api.php?action=photo_orig_file&media_id=${id}${typeof window.LCNDA_GENEALOGY === 'string' ? `&g=${encodeURIComponent(window.LCNDA_GENEALOGY)}` : ''}">${esc(T('⤓ Télécharger le HEIC d’origine'))}</a>`);
        if (info.old_name) parts.push(`<p class="orig-name muted">${esc(T('Nom d’origine : {name}', {name: info.old_name}))}</p>`);
        if (!parts.length) return;
        box.innerHTML = parts.join(''); box.hidden = false;
        box.querySelector('[data-orig-revert]')?.addEventListener('click', async e => {
            e.currentTarget.disabled = true;
            const redraw = () => {
                item._cacheBust = Date.now();
                const img = document.getElementById('lightbox-image');
                if (img && A().state.lightboxMedia?.[A().state.lightboxIndex] === item) img.src = `media/${encodeURIComponent(item.filename)}?v=${item._cacheBust}`;
                lightbox(item, readonly);
            };
            try {
                await post('photo_orig_restore', {media_id: id}); redraw();
                A().undoToast(T('Photo revenue à l’original.'), {undo: async () => { await post('photo_orig_restore', {media_id: id, undo: 1}); redraw(); }});
            } catch (err) { A().toast(err.message, 'error'); redraw(); }
        });
    }

    /* ═════ Réglages → Fichiers des médias ═════ */
    async function settings(page) {
        if (!page || readOnly()) return;
        let s; try { s = await get('photo_orig_stats'); } catch (_) { return; }
        if (!page.isConnected) return;
        page.querySelector('[data-orig-settings]')?.remove();
        const card = document.createElement('section'); card.className = 'card mf-card maintenance-panel orig-settings'; card.dataset.origSettings = '';
        const line = (kind, text) => `<p class="orig-line"><span>${esc(text)}</span><button type="button" class="button small secondary" data-orig-del="${kind}"${s[kind].n || s[kind].bytes ? '' : ' disabled'}>${esc(T('🗑 Supprimer ces originaux'))}</button></p>`;
        card.innerHTML = `<h3>${esc(T('📷 Originaux des photos'))}</h3>
            <p class="ui-hint">${esc(T('Quand tu tournes une photo, ou qu’un HEIC devient un JPEG, l’original est gardé de côté. Il entre dans les sauvegardes.'))}</p>
            ${line('rotate', T('Avant rotation : {n} ({s})', {n: s.rotate.n, s: size(s.rotate.bytes)}))}
            ${line('heic', T('HEIC d’origine : {n} ({s})', {n: s.heic.n, s: size(s.heic.bytes)}))}
            ${s.names ? `<p class="orig-line"><span>${esc(T('Photos renommées avec un nom simple : {n}', {n: s.names}))}</span><button type="button" class="button small secondary" data-orig-names>${esc(T('↺ Remettre les anciens noms'))}</button></p>` : ''}`;
        page.appendChild(card);
        card.addEventListener('click', async e => {
            const del = e.target.closest('[data-orig-del]');
            if (del) {
                const kind = del.dataset.origDel;
                ext.openDialog({eyebrow: T('📷 Originaux des photos'), title: T('Supprimer les originaux ?'), submitLabel: T('Supprimer'), closeLabel: T('Annuler'),
                    body: `<p>${esc(kind === 'heic' ? T('Les photos en JPEG restent. Les fichiers HEIC d’origine sont effacés pour de bon.') : T('Les photos restent telles qu’elles sont. Tu ne pourras plus revenir à l’original.'))}</p>`,
                    onSubmit: async () => { await post('photo_orig_delete', {kind}); A().toast(T('Originaux supprimés.')); settings(page); }});
            }
            const names = e.target.closest('[data-orig-names]');
            if (names) { names.disabled = true; try { await restoreNames(); } catch (err) { A().toast(err.message, 'error'); } settings(page); }
        });
    }

    /* ═════ les noms simples ═════ */
    /** ce que ce navigateur garde et qui cite une photo (brouillons, réglages) suit le nouveau nom */
    function rewriteLocal(pairs) {
        const forms = [s => s, encodeURIComponent, encodeURI, s => JSON.stringify(s).slice(1, -1)];
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i), old = localStorage.getItem(key); if (!old || !old.includes('media')) continue;
                let v = old;
                for (const [from, to] of pairs) for (const f of forms) { v = v.split(`media/${f(from)}`).join(`media/${to}`).split(`media\\/${f(from)}`).join(`media\\/${to}`); }
                if (v !== old) localStorage.setItem(key, v);
            }
        } catch (_) {}
    }
    const changed = () => { window.dispatchEvent(new CustomEvent('lcnda:data-changed', {detail: {action: 'media_names'}})); };
    async function restoreNames() {
        const r = await post('media_names_undo', {});
        const pairs = Object.entries(r.restored || {}); if (!pairs.length) return;
        rewriteLocal(pairs); changed();
        A().toast(T('Les anciens noms sont revenus.'));
    }
    async function simpleNames(again = false) {
        if (readOnly() || !A()?.state?.csrf) return 0;
        const all = [];
        for (let pass = 0; pass < 500; pass++) {
            const r = await post('media_names_run', again && !pass ? {again: 1} : {});
            const pairs = Object.entries(r.renamed || {}); all.push(...pairs); rewriteLocal(pairs);
            if (!r.remaining || !pairs.length) break;
            await new Promise(ok => setTimeout(ok, 50));
        }
        if (all.length) {
            changed();
            A().undoToast(all.length > 1 ? T('{n} photos au nom compliqué ont reçu un nom simple.', {n: all.length}) : T('Une photo au nom compliqué a reçu un nom simple.'),
                {undo: restoreNames, redo: () => simpleNames(true)});
        }
        return all.length;
    }

    ext.originaux = {lightbox, settings, simpleNames, restoreNames, rewriteLocal};
    // un aperçu (cadre dans la page) ou une fenêtre détachée ne renomme rien : la fenêtre principale s’en charge
    const second = (() => { try { return window.self !== window.top || !!new URLSearchParams(location.search).get('view'); } catch (_) { return true; } })();
    const boot = (tries = 0) => {
        if (second || readOnly()) return;
        // une lecture d’abord : rien n’est envoyé quand il n’y a rien à renommer (base occupée ou serveur absent : au prochain démarrage)
        if (A()?.state?.csrf) { get('media_names_todo').then(r => (Number(r?.n) ? simpleNames() : 0)).catch(() => {}); return; }
        if (tries < 40) setTimeout(() => boot(tries + 1), 1000);
    };
    if (document.readyState === 'complete') setTimeout(boot, 3000); else window.addEventListener('load', () => setTimeout(boot, 3000));
})();
