/* LCNDA — 🔑 Services avec ma clé, SÉRIE 2 (maquette VALIDÉE docs/design/services-avec-cle.html, « 2 · Encore d’autres ») : les écrans.
 * Serveur : lib/services_cle2.php (+ _fonds, _serveurs, _cles). Branchements dans l’app : heritage-services-cle2-outils.js.
 *  - ext.sc2.open(id?) : la fenêtre « 🔑 Encore d’autres services » — chaque service dit à quoi il sert, où obtenir la clé (pas à pas),
 *    ce qui part, sa licence ↗ (avec l’adresse et le texte lus), 🧪 Tester ; ton serveur : son adresse et « ⚙️ Réglages avancés ▸ »
 *    (🏠 serveur de mon réseau, personnes vivantes) ; les services sans clé s’allument à la main.
 *  - ext.sc2.search(id?, q?) : chercher dans DPLA, Smithsonian, Openverse, BHL, DigitalNZ, DDB, Rijksmuseum (source et licence ↗ sur
 *    chaque ligne ; « ＋ Garder » seulement pour une image libre de tout usage, rangée dans les médias avec sa source, ↶ Annuler).
 *  - ext.sc2.immich() : mes albums Immich → « ＋ Garder » une photo (jamais rien de ses visages) ; ext.sc2.paperless() : un scan de mes
 *    médias → Paperless → texte lu et étiquettes rangés avec le média (↶ Annuler).
 * La clé elle-même : jamais ici. Elle est rangée par « 🔑 Mes clés » (ext.mesCles, fabriqué à part). Rien pour un invité, en
 * consultation ni au kiosque (le serveur refuse aussi).
 */
(() => {
    'use strict';
    if (window.LCNDA_EXT?.sc2) return;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => !!document.body?.classList.contains('is-kiosk') || !!A().state?.kiosk || !!A().state?.lanGuest;
    const toast = (m, t) => A().toast?.(m, t);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m, 'success'));
    const safeUrl = u => (/^https?:\/\/[^\s<>"'`]+$/i.test(String(u || '').trim()) ? String(u).trim() : '');
    const ext_a = (href, text) => { const u = safeUrl(href); if (!u) return esc(text); return UI().extLink ? UI().extLink(u, text) : `<a class="ui-ext-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(String(text).replace(/^↗\s*/, ''))}</a>`; };
    const pc = (pro, con) => `<p class="sc2-pc"><span class="sc2-pro">✓ ${esc(i18n(pro))}</span> · <span class="sc2-con">✗ ${esc(i18n(con))}</span></p>`;
    const SEARCH = ['openverse', 'smithsonian', 'dpla', 'rijks', 'ddb', 'digitalnz', 'bhl'];
    const WHY = {key: 'Éteint : mets sa clé dans « 🔑 Mes clés ».', server: 'Éteint : écris l’adresse de ton serveur.', off: 'Éteint : coche « Allumer ».', link: 'Lien ↗ seulement.', ro: 'Mode consultation : rien.'};

    /* ═════ l’état (sans aucune clé) ═════ */
    let ST = null, stP = null;
    async function state(fresh = false) {
        if (ro()) return {ro: true, services: []};
        if (window.GENEALOGY_READY === false) return {services: []}; // écran d’installation : pas encore de base à lire
        if (ST && !fresh) return ST;
        if (!stP || fresh) stP = A().api('sc2_state').then(r => (ST = r)).finally(() => { stP = null; });
        return stP;
    }
    const svcOf = id => (ST?.services || []).find(s => s.id === id);
    const ready = id => !!svcOf(id)?.ready;
    const post = (action, body) => A().api(action, {}, {method: 'POST', body}).then(r => r.result ?? r);

    /* ═════ une fenêtre simple ═════ */
    function dialog({eyebrow, title, body, cls = '', onOpen}) {
        const d = document.createElement('dialog');
        d.className = `modal sc2-dialog ${cls}`;
        d.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button" data-sc2-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="sc2-body" data-sc2-body>${body}</div><div class="modal-actions"><span class="spacer"></span><button type="submit" class="button secondary">${esc(i18n('Fermer'))}</button></div></form>`;
        document.body.appendChild(d);
        d.addEventListener('close', () => d.remove());
        d.querySelector('[data-sc2-x]').addEventListener('click', () => d.close());
        d.showModal();
        onOpen?.(d, d.querySelector('[data-sc2-body]'));
        return d;
    }
    const notice = (kind, msg) => (UI().notice ? UI().notice(kind, msg) : `<p class="sc2-msg">${esc(msg)}</p>`);
    const spin = t => (UI().spinner ? UI().spinner(i18n(t)) : `<p>${esc(i18n(t))}</p>`);

    /* ═════ 🔑 la fenêtre des services ═════ */
    function licenceHtml(s) {
        const how = s.read?.how === 'page' ? i18n('page lue') : i18n('extrait lu dans une recherche (page fermée à l’atelier)');
        return `<details class="sc2-lic"><summary>📜 ${esc(i18n(s.licence))} ▸</summary><p class="sc2-q">« ${esc(s.read?.quote || '')} »</p><p class="sc2-muted">${esc(how)} · ${ext_a(s.licence_url, i18n('Licence ↗'))}</p></details>`;
    }
    function cardHtml(s) {
        const st = s.ready ? `<span class="sc2-badge is-on">✓ ${esc(i18n('Prêt', {ctx: 'ready'}))}</span>` : `<span class="sc2-badge">${esc(i18n(WHY[s.why] || 'Éteint'))}</span>`;
        const c = s.conf || {}, o = c.opts || {};
        const own = s.own ? `<label class="sc2-field">${esc(i18n('Adresse de ton serveur'))}<input type="url" name="base_url" value="${esc(c.base_url || '')}" placeholder="https://…" autocomplete="off" spellcheck="false"></label>
            ${s.id === 'languagetool' ? `<label class="checkbox-line"><input type="checkbox" name="premium"${o.premium ? ' checked' : ''}> ${esc(i18n('Utiliser le service payant de LanguageTool à la place'))}</label>${pc('aucun serveur à installer', 'le texte part chez eux ; refusé s’il parle d’une personne vivante')}` : ''}
            ${s.id === 'transcription' ? `<label class="sc2-field">${esc(i18n('Sorte de serveur'))}<select name="kind"><option value="openai"${o.kind !== 'whispercpp' ? ' selected' : ''}>Speaches / ${esc(i18n('compatible OpenAI'))}</option><option value="whispercpp"${o.kind === 'whispercpp' ? ' selected' : ''}>whisper-server (whisper.cpp)</option></select></label>` : ''}
            ${s.id === 'ors' ? `<label class="sc2-field">${esc(i18n('Trajet'))}<select name="profile">${[['driving-car', 'En voiture'], ['cycling-regular', 'À vélo'], ['foot-walking', 'À pied']].map(([v, l]) => `<option value="${v}"${(o.profile || 'driving-car') === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>` : ''}
            <details class="sc2-adv"><summary>⚙️ ${esc(i18n('Réglages avancés ▸'))}</summary>
                <label class="checkbox-line"><input type="checkbox" name="lan_ok"${c.lan_ok ? ' checked' : ''}> 🏠 ${esc(i18n('Serveur de mon réseau (adresse privée, http permis)'))}</label>${pc('marche avec un serveur à la maison', 'à cocher seulement si ce serveur est vraiment le tien')}
                <label class="checkbox-line"><input type="checkbox" name="allow_living"${o.allow_living ? ' checked' : ''}> ${esc(i18n('Accepter les documents sur des personnes vivantes (jamais les fiches confidentielles)'))}</label>${pc('tout passe par ton propre serveur', 'à éviter si d’autres personnes y ont accès')}
                ${s.id === 'transcription' && o.kind !== 'whispercpp' ? `<label class="sc2-field">${esc(i18n('Modèle (facultatif)'))}<input name="model" value="${esc(o.model || '')}" placeholder="Systran/faster-whisper-small" spellcheck="false"></label>` : ''}
            </details>` : '';
        const on = ['noaa', 'digitalnz', 'ddb', 'rijks', 'openverse'].includes(s.id) ? `<label class="checkbox-line"><input type="checkbox" name="on"${o.on ? ' checked' : ''}> ${esc(i18n('Allumer'))}</label>` : '';
        const key = s.link ? '' : s.need === 'none' ? `<p class="sc2-muted">🔓 ${esc(i18n(s.key))}</p>`
            : `<div class="sc2-key"><p>🔑 <b>${esc(i18n(s.key))}</b> — ${s.has_key ? `<span class="sc2-ok">${esc(i18n('clé rangée dans « Mes clés »'))}</span>` : esc(i18n(s.need === 'optional' ? 'facultative' : 'pas encore de clé'))}</p>
                ${s.steps ? `<p class="sc2-muted">${esc(i18n(s.steps))}</p>` : ''}<p>${ext_a(s.get, i18n('Où obtenir la clé'))} <button type="button" class="button small secondary" data-sc2-keys="${esc(s.id)}">🔑 ${esc(i18n('Mes clés'))}</button></p>
                ${s.store_knows === false ? `<p class="sc2-muted">${esc(i18n('« 🔑 Mes clés » ne range pas encore la clé de ce service : bientôt.'))}</p>` : ''}</div>`;
        const acts = s.link ? `<button type="button" class="button small" data-sc2-act="link">↗ ${esc(i18n('Ouvrir leur site'))}</button>`
            : `${s.own || on ? `<button type="button" class="button small" data-sc2-act="save">✓ ${esc(i18n('Enregistrer'))}</button>` : ''}<button type="button" class="button small secondary" data-sc2-act="test"${s.ready ? '' : ' disabled'}>🧪 ${esc(i18n('Tester'))}</button>${s.ready && openers[s.id] ? `<button type="button" class="button small secondary" data-sc2-act="use">▶ ${esc(i18n(openers[s.id][0]))}</button>` : ''}`;
        return `<section class="sc2-card" data-sc2-id="${esc(s.id)}"><div class="sc2-head"><span class="sc2-ico" aria-hidden="true">${esc(s.icon)}</span><div><h3>${esc(i18n(s.name))}</h3><p>${esc(i18n(s.use))}</p></div>${st}</div>
            <p class="sc2-sends">📤 <b>${esc(i18n('Ce qui part'))}</b> : ${esc(i18n(s.sends))}</p>${licenceHtml(s)}${key}${own}${on}<div class="sc2-acts">${acts}</div><p class="sc2-out" data-sc2-out aria-live="polite"></p></section>`;
    }
    const openers = {
        paperless: ['Envoyer un scan', () => paperless()], immich: ['Mes albums', () => immich()], languagetool: ['Relire un texte', () => ext.sc2Outils?.relire?.()],
        transcription: ['Transcrire', () => ext.outilsB?.openTranscrire?.()], ors: ['Trajets', () => ext.sc2Outils?.trips?.()], noaa: ['Comment ?', () => toast(i18n('Ouvre la météo d’un événement (pastille 🌦 sous le lieu) : « 🌦 NOAA » y apparaît.'), 'info')],
        ...Object.fromEntries(SEARCH.map(id => [id, ['Chercher', () => search(id)]])),
    };
    async function open(focus = '') {
        if (ro()) return toast(i18n('Mode consultation ou appareil invité : aucun service en ligne, aucune connexion.'), 'error');
        dialog({eyebrow: i18n('🔑 SERVICES AVEC MA CLÉ'), title: i18n('Encore d’autres services'), cls: 'modal-l', body: spin('Lecture des services…'), onOpen: async (d, body) => {
            const paint = async (fresh) => {
                let s; try { s = await state(fresh); } catch (e) { body.innerHTML = notice('error', e.message); return; }
                body.innerHTML = `<p class="sc2-intro">${esc(i18n('Chacun reste éteint tant que tu ne l’as pas réglé ; l’app marche comme avant sans eux. Rien ne part sur une personne confidentielle, ni sur une personne vivante sauf vers ton propre serveur si tu le coches.'))}</p>
                    ${s.store ? '' : notice('info', i18n('« 🔑 Mes clés » n’est pas encore là : les services qui demandent une clé restent éteints.'))}
                    <div class="sc2-grid">${s.services.map(cardHtml).join('')}</div>`;
                if (focus) body.querySelector(`[data-sc2-id="${CSS.escape(focus)}"]`)?.scrollIntoView({block: 'start'});
            };
            body.addEventListener('click', async e => {
                const k = e.target.closest('[data-sc2-keys]');
                if (k) { if (ext.mesCles?.open) { d.close(); ext.mesCles.open(k.dataset.sc2Keys); } else toast(i18n('« 🔑 Mes clés » n’est pas encore là dans cette version.'), 'info'); return; }
                const b = e.target.closest('[data-sc2-act]'); if (!b) return;
                const card = b.closest('[data-sc2-id]'), id = card.dataset.sc2Id, s = svcOf(id), out = card.querySelector('[data-sc2-out]');
                const act = b.dataset.sc2Act;
                if (act === 'link') return ext.sc2Outils?.parisLink?.('');
                if (act === 'use') { d.close(); return openers[id]?.[1](); }
                if (act === 'test') { out.textContent = i18n('Essai…'); try { const r = await post('sc2_test', {id}); out.textContent = r.message; out.className = 'sc2-out sc2-ok'; } catch (err) { out.textContent = err.message; out.className = 'sc2-out sc2-err'; } return; }
                if (act === 'save') {
                    const v = n => card.querySelector(`[name="${n}"]`), ck = n => !!v(n)?.checked;
                    const body2 = {id, base_url: v('base_url')?.value || '', lan_ok: ck('lan_ok'), opts: {allow_living: ck('allow_living'), premium: ck('premium'), kind: v('kind')?.value, model: v('model')?.value, profile: v('profile')?.value, on: ck('on')}};
                    try {
                        const r = await post('sc2_conf_save', body2);
                        undoToast(i18n('Réglages de {s} enregistrés.', {s: s?.name || id}), {undo: async () => { const bf = r.before || {}; await post('sc2_conf_save', {id, base_url: bf.base_url || '', lan_ok: !!bf.lan_ok, opts: bf.opts || {}}); paint(true); }});
                        await paint(true);
                    } catch (err) { out.textContent = err.message; out.className = 'sc2-out sc2-err'; }
                }
            });
            paint(true);
        }});
    }

    /* ═════ 🔎 chercher dans les fonds en ligne ═════ */
    async function search(id = '', q = '') {
        if (ro()) return;
        const s = await state().catch(() => null); if (!s) return;
        const on = SEARCH.filter(ready);
        if (!on.length) return open(id || 'openverse');
        let cur = on.includes(id) ? id : on[0];
        dialog({eyebrow: i18n('🔎 FONDS EN LIGNE'), title: i18n('Chercher dans les fonds en ligne'), cls: 'modal-l', body: `
            <div class="sc2-row"><label class="sc2-field">${esc(i18n('Où'))}<select data-sc2-svc>${on.map(x => `<option value="${x}"${x === cur ? ' selected' : ''}>${esc(svcOf(x).icon)} ${esc(i18n(svcOf(x).name))}</option>`).join('')}</select></label>
            <label class="sc2-field sc2-grow">${esc(i18n('Mots cherchés'))}<input type="search" data-sc2-q value="${esc(q)}" placeholder="${esc(i18n('ex. moulin, sabotier, Brive 1900'))}"></label>
            <button type="button" class="button" data-sc2-go>🔍 ${esc(i18n('Chercher'))}</button></div>
            <p class="sc2-muted" data-sc2-sends></p><div data-sc2-res></div>`, onOpen: (d, body) => {
            const $ = sel => body.querySelector(sel);
            let page = 1, last = null;
            const sends = () => { const x = svcOf(cur); $('[data-sc2-sends]').innerHTML = `📤 ${esc(i18n('Ce qui part'))} : ${esc(i18n(x.sends))} · ${esc(i18n(x.licence))} ${ext_a(x.licence_url, i18n('Licence ↗'))}`; };
            const go = async (p = 1) => {
                const text = $('[data-sc2-q]').value.trim(); if (text.length < 2) return;
                page = p; $('[data-sc2-res]').innerHTML = spin('Recherche…');
                try { last = await A().api('sc2_search', {id: cur, q: text, page}); paint(); }
                catch (e) { $('[data-sc2-res]').innerHTML = notice('error', e.message); }
            };
            const paint = () => {
                const r = last;
                const rows = r.rows.map((x, i) => `<li class="sc2-hit">${x.thumb ? `<img src="${esc(x.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="sc2-noimg" aria-hidden="true">📄</span>'}
                    <div><b>${esc(x.title || i18n('Sans titre'))}</b><small>${esc([x.date, x.creator].filter(Boolean).join(' · '))}</small>
                    <small>${esc(x.source)} · ${x.licence_url ? ext_a(x.licence_url, x.licence) : esc(x.licence)}</small>
                    <span class="sc2-acts">${x.url ? ext_a(x.url, i18n('Voir')) : ''}${x.keep && !ro() ? `<button type="button" class="button small" data-sc2-keep="${i}">＋ ${esc(i18n('Garder'))}</button>` : ''}</span></div></li>`).join('');
                $('[data-sc2-res]').innerHTML = `<p class="sc2-muted">${esc(i18n('{n} résultats', {n: r.found}))} · ${esc(r.attribution)}</p>${rows ? `<ul class="sc2-hits">${rows}</ul>` : (A().empty ? A().empty(i18n('Rien trouvé.')) : esc(i18n('Rien trouvé.')))}
                    <div class="sc2-row">${page > 1 ? `<button type="button" class="button small secondary" data-sc2-page="${page - 1}">← ${esc(i18n('Précédents'))}</button>` : ''}${r.rows.length >= 8 ? `<button type="button" class="button small secondary" data-sc2-page="${page + 1}">${esc(i18n('Suivants'))} →</button>` : ''}</div>`;
            };
            $('[data-sc2-svc]').addEventListener('change', e => { cur = e.target.value; sends(); });
            $('[data-sc2-go]').addEventListener('click', () => go(1));
            $('[data-sc2-q]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(1); } });
            body.addEventListener('click', async e => {
                const pg = e.target.closest('[data-sc2-page]'); if (pg) return go(Number(pg.dataset.sc2Page));
                const k = e.target.closest('[data-sc2-keep]'); if (!k) return;
                const x = last.rows[Number(k.dataset.sc2Keep)]; k.disabled = true;
                const pid = Number(A().state?.currentPersonId) || 0;
                try {
                    const r = await post('sc2_keep', {id: cur, item: x.item, person_id: pid});
                    undoToast(i18n('Image gardée dans les médias, avec sa source et sa licence : {t}', {t: r.title || ''}), {undo: () => post('sc2_undo_keep', {media_id: r.media_id})});
                    k.textContent = `✓ ${i18n('Gardée')}`;
                } catch (err) { toast(err.message, 'error'); k.disabled = false; }
            });
            sends(); if (q) go(1); else $('[data-sc2-q]').focus();
        }});
    }

    /* ═════ 🖼 Immich ═════ */
    async function immich() {
        await state().catch(() => null);
        if (!ready('immich')) return open('immich');
        dialog({eyebrow: i18n('🖼 MES ALBUMS IMMICH'), title: i18n('Prendre des photos dans mes albums'), cls: 'modal-l', body: spin('Lecture des albums…'), onOpen: async (d, body) => {
            const albums = async () => {
                try { const r = await A().api('sc2_immich_albums');
                    body.innerHTML = `<p class="sc2-muted">${esc(i18n('Rien ne part : l’app lit tes albums. Rien n’est repris de la reconnaissance des visages d’Immich.'))}</p>
                        <ul class="sc2-albums">${r.albums.map(a => `<li><button type="button" class="button secondary" data-sc2-album="${esc(a.id)}">📁 ${esc(a.name || i18n('Sans nom'))} <small>(${a.count})</small></button></li>`).join('') || `<li>${window.LCNDA_APP.empty(i18n('Aucun album.'))}</li>`}</ul>`; }
                catch (e) { body.innerHTML = notice('error', e.message); }
            };
            body.addEventListener('click', async e => {
                const al = e.target.closest('[data-sc2-album]');
                if (al) { body.innerHTML = spin('Lecture de l’album…');
                    try { const r = await A().api('sc2_immich_album', {album: al.dataset.sc2Album});
                        body.innerHTML = `<p><button type="button" class="button small secondary" data-sc2-back>← ${esc(i18n('Albums'))}</button> <b>${esc(r.album)}</b></p>
                            <ul class="sc2-thumbs">${r.assets.map(x => `<li><img src="api.php?action=sc2_immich_thumb&asset=${esc(x.id)}" alt="${esc(x.name)}" loading="lazy"><small>${esc(x.date)}</small><button type="button" class="button small" data-sc2-take="${esc(x.id)}">＋ ${esc(i18n('Garder'))}</button></li>`).join('')}</ul>`; }
                    catch (err) { body.innerHTML = notice('error', err.message); } return; }
                if (e.target.closest('[data-sc2-back]')) return albums();
                const t = e.target.closest('[data-sc2-take]'); if (!t) return;
                t.disabled = true;
                try { const r = await post('sc2_immich_take', {asset: t.dataset.sc2Take, person_id: Number(A().state?.currentPersonId) || 0});
                    undoToast(i18n('Photo gardée dans les médias (source : mes albums Immich).'), {undo: () => post('sc2_undo_keep', {media_id: r.media_id})}); t.textContent = `✓ ${i18n('Gardée')}`; }
                catch (err) { toast(err.message, 'error'); t.disabled = false; }
            });
            albums();
        }});
    }

    /* ═════ 📄 Paperless-ngx ═════ */
    async function paperless(media = null) {
        await state().catch(() => null);
        if (!ready('paperless')) return open('paperless');
        if (!media) { media = await window.LCNDA_PICKER?.openMediaPicker?.({types: ['image', 'pdf', 'document']}); if (!media) return; }
        dialog({eyebrow: i18n('📄 PAPERLESS-NGX'), title: media.title || media.filename || i18n('Scan'), body: `<p data-sc2-st>${esc(i18n('Envoi du scan à ton serveur Paperless…'))}</p><progress class="sc2-prog" max="100"></progress>`, onOpen: async (d, body) => {
            const st = body.querySelector('[data-sc2-st]');
            try {
                const s = await post('sc2_paperless_send', {media_id: media.id});
                st.textContent = i18n('Paperless lit le document (OCR)… cela peut prendre une minute.');
                for (let i = 0; i < 45 && d.open; i++) {
                    await new Promise(r => setTimeout(r, 4000));
                    const r = await post('sc2_paperless_fetch', {media_id: media.id, task: s.task});
                    if (r.pending) continue;
                    body.innerHTML = `<p>✓ ${esc(i18n('{n} signes lus, rangés dans la transcription du média.', {n: r.chars}))}</p>${r.tags.length ? `<p>🏷 ${esc(r.tags.join(', '))}</p>` : ''}<p class="sc2-muted">${esc(i18n('Source : Paperless-ngx (ton serveur). Texte lu par une machine : à relire.'))}</p>`;
                    undoToast(i18n('Texte lu par Paperless rangé avec le média.'), {undo: () => post('sc2_paperless_undo', {media_id: media.id, before: r.before})});
                    return;
                }
                if (d.open) st.textContent = i18n('Paperless n’a pas encore fini : réessaie plus tard depuis ce même scan.');
            } catch (e) { body.innerHTML = notice('error', e.message); }
        }});
    }

    ext.sc2 = {open, search, immich, paperless, state, ready: id => ready(id), svc: svcOf, SEARCH, dialog, post, esc, i18n, ext_a, pc, ro};
    // l’état une fois au démarrage (sans clé, rien d’écrit) : les boutons des autres écrans savent si le service est prêt
    const boot = () => { if (!ro() && A().api) state().catch(() => {}); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 1500)); else setTimeout(boot, 1500);

    /* ⌘K : « Paperless », « Immich », « Openverse », « images libres »… */
    const WORDS = {paperless: 'paperless scan ocr papiers', immich: 'immich albums photos', languagetool: 'languagetool relire orthographe grammaire correcteur', transcription: 'transcrire transcription speaches whisper serveur',
        ors: 'trajets route covoiturage cousinade openrouteservice', openverse: 'openverse images libres creative commons', smithsonian: 'smithsonian', dpla: 'dpla etats unis bibliotheque amerique', rijks: 'rijksmuseum pays bas',
        ddb: 'deutsche digitale bibliothek allemagne', digitalnz: 'digitalnz nouvelle zelande', bhl: 'biodiversity botanique jardinier naturaliste', noaa: 'noaa meteo etranger', parismusees: 'paris musees carnavalet'};
    const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    function provider(q) {
        const t = fold(q).trim(); if (t.length < 4 || ro()) return [];
        const out = [];
        if (/services? (avec|a) (ma )?cle|cles? de service/.test(t)) out.push({label: `🔑 ${i18n('Encore d’autres services')}`, hint: i18n('Services avec ma clé'), go: () => open()});
        for (const [id, w] of Object.entries(WORDS)) if (w.split(' ').some(x => x.length > 3 && (x.startsWith(t) || t.includes(x)))) {
            const s = svcOf(id); out.push({label: `${s?.icon || '🔑'} ${i18n(s?.name || id)}`, hint: i18n('Services avec ma clé'), go: () => (s?.ready && openers[id] ? openers[id][1]() : open(id))});
        }
        return out.slice(0, 4);
    }
    ext.quickSearchProviders = ext.quickSearchProviders || [];
    if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
})();
