/* LCNDA — 🔑 Services avec ma clé : les branchements dans l'app (le cœur, la page des réglages : heritage-services-cle.js ; serveur :
 * lib/services_cle.php). Rien ne se montre tant que le service n'est pas prêt (clé dans « 🔑 Mes clés » + réglages), ni pour un invité,
 * en consultation ou au kiosque. Rien ne part sans un clic, et chaque fenêtre dit ce qui part ; ce qui revient garde sa source et sa licence ↗.
 *  🌍 GeoNames : « 📍 Lieux à placer » (un bouton « 🌍 GeoNames… » par lieu, à côté de la recherche de la Géoplateforme qui reste là) ;
 *     la fiche d'un lieu (partie « 🌍 Le lieu dans le monde » : région, anciens noms, sorte de lieu).
 *  📷 Mapillary : la fiche d'un lieu (partie « 📷 La rue aujourd'hui »), la maison (onglet Maison), le guide « 📷 Ce lieu aujourd'hui »
 *     de l'enquête photo (heritage-enquete-photo-guides2.js : complété, pas recopié).
 *  ✍️ eScriptorium et 🌐 LibreTranslate : l'Atelier de transcription (« ✍️ eScriptorium » à côté de « ✨ Lire », « 🌐 Autres langues »
 *     à côté de « 📖 Aide à la lecture » et du « 🌐 Traduire » du latin, qui reste là).
 *  📚 Zotero : l'Atelier de recherche (« ↻ Relire ma bibliothèque Zotero » à côté de « ⤒ Importer… »).
 *  ✉️ SMTP : la cousinade, onglet « ✉️ Invitations » (« ✉️ Envoyer par ma boîte… » : aperçu, test à moi d'abord, envoi, suivi « envoyé »).
 *  📅 CalDAV : la fenêtre « ⤓ Exporter les anniversaires (.ics) » propose l'agenda synchronisé.
 *  ☁️ WebDAV / S3 : « 🛟 Copie hors de cet ordinateur » dit où en est la copie chiffrée en ligne. */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const S = () => ext.servicesCle;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const ok = id => !!S()?.ready?.(id);
    const post = (op, body) => S().post(op, body);
    const dialog = o => ext.openDialog?.(o);
    const host = () => { try { return new URL(S()?.state?.options?.[arguments[0]]?.url || '').host; } catch (_) { return ''; } };

    /* ═════════ 🌍 GeoNames ═════════ */
    const geoRow = (g, put) => `<li class="svk-geo"><b>${esc(g.name)}</b> <small class="muted">${esc([g.admin2, g.admin1, g.country].filter(Boolean).join(', '))}${g.kind ? ' · ' + esc(g.kind) : ''}</small>
        <small class="muted">${esc(`${g.lat}, ${g.lon}`)}</small>${g.alt?.length ? `<small class="svk-alt">${g.alt.slice(0, 12).map(a => `${a.historic ? '🕰 ' : ''}${esc(a.name)}${a.lang ? ` <i>(${esc(a.lang)})</i>` : ''}`).join(' · ')}</small>` : ''}
        ${put ? `<button type="button" class="button small" data-svk-geoput="${g.id}">📍 ${esc(T('Placer ici'))}</button>` : ''} ${S().link(g.source.url, '© GeoNames')}</li>`;
    function geonamesDialog(placeId, name) {
        let results = [];
        const dg = dialog({eyebrow: T('LIEUX DU MONDE'), title: '🌍 ' + T('Chercher « {name} » dans GeoNames', {name}), submitLabel: T('Fermer'),
            body: `<p class="muted">${esc(T('Seul le nom du lieu part chez GeoNames. Aucun nom de personne, aucune date.'))}</p>
                <div class="svk-row"><input type="search" data-svk-gq value="${esc(name)}" aria-label="${esc(T('Nom du lieu'))}"><button type="button" class="button small" data-svk-gfind>🔍 ${esc(T('Chercher'))}</button></div>
                <ul class="svk-geolist" data-svk-gout aria-live="polite"></ul><p class="svk-src"><small>${S().link('https://www.geonames.org/', 'GeoNames')} · ${esc(T('licence'))} ${S().link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}</small></p>`,
            onSubmit: () => true});
        if (!dg) return;
        const out = dg.querySelector('[data-svk-gout]');
        const find = async () => { out.innerHTML = `<li>${esc(T('Recherche…'))}</li>`;
            try { results = (await post('geonames', {q: dg.querySelector('[data-svk-gq]').value})).results || []; out.innerHTML = results.length ? results.map(g => geoRow(g, !!placeId)).join('') : `<li>${window.LCNDA_APP.empty(T('Rien trouvé.'))}</li>`; }
            catch (e) { out.innerHTML = `<li class="svk-err">⛔ ${esc(e.message)}</li>`; } };
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-svk-gfind]')) return find();
            const b = e.target.closest('[data-svk-geoput]'); if (!b) return;
            const g = results.find(x => String(x.id) === b.dataset.svkGeoput); if (!g) return;
            try {
                const r = await A().api('lieux_place', {}, {method: 'POST', body: {items: [{id: Number(placeId), lat: g.lat, lon: g.lon, approx: false}], what: 'pos'}});
                const before = r?.result?.before || [];
                A().undoToast?.(T('« {name} » placé · © GeoNames', {name}), {undo: async () => { await A().api('lieux_undo', {}, {method: 'POST', body: {items: before}}); }});
                document.querySelector(`.lap-item[data-lap-id="${Number(placeId)}"]`)?.classList.add('svk-placed');
                dg.close?.();
            } catch (err) { toast(err.message, 'error'); }
        });
        dg.querySelector('[data-svk-gq]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); find(); } });
        find();
    }
    function decorateLap(root) {
        if (!ok('geonames')) return;
        root.querySelectorAll?.('.lap-item[data-lap-id] .lap-btns:not([data-svk])').forEach(box => {
            box.dataset.svk = '1';
            const it = box.closest('.lap-item'), name = it.querySelector('header b')?.textContent || '';
            box.insertAdjacentHTML('beforeend', `<button type="button" class="button small secondary" data-svk-geo="${Number(it.dataset.lapId)}" data-svk-name="${esc(name)}">🌍 ${esc(T('GeoNames…'))}</button>`);
        });
    }

    /* ═════════ 📷 Mapillary ═════════ */
    const photosHtml = list => list.length ? `<div class="svk-photos">${list.map(p => `<figure class="svk-photo">${p.thumb ? `<img src="${esc(p.thumb)}" alt="${esc(T('Photo de la rue ({d})', {d: p.date}))}" loading="lazy">` : ''}
        <figcaption><small>${esc(p.date)}${p.user ? ' · @' + esc(p.user) : ''}</small><small>${S().link(p.url, T('Voir sur Mapillary'))} · ${S().link(p.source.licence_url, p.source.licence)}</small></figcaption></figure>`).join('')}</div>
        <p class="svk-mlysrc"><strong>Mapillary</strong> · ${S().link('https://www.mapillary.com/', 'mapillary.com')} · ${esc(T('Photos CC BY-SA (sauf mention contraire de Mapillary)'))}<br><small>${esc(T('Pour en remettre une en ligne, Mapillary demande d’afficher son logo et un lien vers la photo.'))}</small></p>`
        : `${window.LCNDA_APP.empty(T('Aucune photo de la rue ici : quelqu’un doit y être passé avec Mapillary.'))}`;
    const mapBox = (lat, lon) => `<div class="svk-mly" data-svk-mly="${Number(lat)},${Number(lon)}"><p class="muted"><small>${esc(T('Seule la position ({p}) part chez Mapillary.', {p: `${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)}`}))}</small></p>
        <button type="button" class="button small" data-svk-mlygo>📷 ${esc(T('Voir les photos de la rue'))}</button><div data-svk-mlyout aria-live="polite"></div></div>`;
    async function mapillaryRun(box) {
        const [lat, lon] = box.dataset.svkMly.split(',').map(Number), out = box.querySelector('[data-svk-mlyout]');
        out.innerHTML = `<p>${esc(T('Recherche…'))}</p>`;
        try { const r = await post('mapillary', {lat, lon}); out.innerHTML = photosHtml(r.photos || []); } catch (e) { out.innerHTML = `<p class="svk-err">⛔ ${esc(e.message)}</p>`; }
    }
    // la maison (onglet Maison) : seulement si son lieu a une position
    (ext.housePaneExtras = ext.housePaneExtras || []).push(ctx => {
        const g = ctx?.geo?.(); if (!g || !ok('mapillary') || g.lat == null) return '';
        const sec = ctx.sec || ((t, k, b) => `<details class="ui-section"><summary>${esc(t)}</summary><div class="ui-section-body">${b}</div></details>`);
        return sec('📷 ' + T('La maison aujourd’hui (Mapillary)'), 'h-svk-mly', mapBox(g.lat, g.lon), false);
    });
    // la fiche d'un lieu (monographie) : deux parties, remplies seulement sur un clic
    const MS = ext.monographSections = ext.monographSections || [];
    MS.push({id: 'svk_geonames', icon: '🌍', label: 'Le lieu dans le monde (GeoNames)', group: 'Le lieu', defaultOn: true, enabled: () => ok('geonames'),
        render: async (place, hostEl, ctx) => {
            if (!ok('geonames') || !place?.name) return false;
            const hasPos = place.latitude != null && place.latitude !== '' && Number.isFinite(Number(place.latitude));
            hostEl.innerHTML = `<p class="muted"><small>${esc(T(hasPos ? 'Seule la position du lieu part chez GeoNames.' : 'Seul le nom du lieu part chez GeoNames.'))}</small></p><button type="button" class="button small" data-svk-gmono>🌍 ${esc(T('Région, anciens noms, sorte de lieu'))}</button><ul class="svk-geolist" data-svk-gmout></ul>`;
            hostEl.querySelector('[data-svk-gmono]').addEventListener('click', async () => {
                const out = hostEl.querySelector('[data-svk-gmout]'); out.innerHTML = `<li>${esc(T('Recherche…'))}</li>`;
                try { const r = await post('geonames', hasPos ? {lat: Number(place.latitude), lon: Number(place.longitude)} : {q: [place.name, place.country].filter(Boolean).join(' ')});
                    out.innerHTML = (r.results || []).slice(0, hasPos ? 1 : 3).map(g => geoRow(g, false)).join('') || `<li>${window.LCNDA_APP.empty(T('Rien trouvé.'))}</li>`; }
                catch (e) { out.innerHTML = `<li class="svk-err">⛔ ${esc(e.message)}</li>`; }
            });
            ctx.source?.('GeoNames (CC BY 4.0)');
            return true;
        }});
    MS.push({id: 'svk_mapillary', icon: '📷', label: 'La rue aujourd’hui (Mapillary)', group: 'Le lieu', defaultOn: true, enabled: () => ok('mapillary'),
        render: async (place, hostEl, ctx) => {
            const lat = Number(place?.latitude), lon = Number(place?.longitude);
            if (!ok('mapillary') || place?.latitude == null || place.latitude === '' || !Number.isFinite(lat) || !Number.isFinite(lon)) return false;
            hostEl.innerHTML = mapBox(lat, lon); ctx.source?.('Mapillary (CC BY-SA)'); return true;
        }});
    // 🔎 enquête photo, guide « 📷 Ce lieu aujourd'hui » : la position montrée → les photos proches (en plus du lien Panoramax)
    function decorateGuide(root) {
        if (!ok('mapillary')) return;
        root.querySelectorAll?.('[data-g2-ll]:not([data-svk])').forEach(code => {
            code.dataset.svk = '1';
            const m = String(code.textContent).match(/(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/); if (!m) return;
            code.closest('fieldset, .g2-box, p')?.insertAdjacentHTML('beforeend', mapBox(Number(m[1]), Number(m[2])));
        });
    }

    /* ═════════ 📜 Atelier de transcription : ✍️ eScriptorium, 🌐 autres langues ═════════ */
    const LANGS = [['auto', 'Langue reconnue toute seule'], ['de', 'Allemand'], ['en', 'Anglais'], ['it', 'Italien'], ['es', 'Espagnol'], ['pt', 'Portugais'], ['pl', 'Polonais'], ['nl', 'Néerlandais'], ['fr', 'Français'], ['cs', 'Tchèque'], ['hu', 'Hongrois'], ['ru', 'Russe'], ['uk', 'Ukrainien'], ['sv', 'Suédois'], ['da', 'Danois']];
    function decorateTx(dlg) {
        if (!dlg.txApi) return;
        if (ok('libretranslate')) dlg.querySelectorAll('[data-tx-cmd="aide"]').forEach(b => {
            if (b.parentElement.querySelector('[data-svk-tr]')) return;
            const after = b.nextElementSibling?.matches?.('[data-pf-translate]') ? b.nextElementSibling : b;
            after.insertAdjacentHTML('afterend', `<button type="button" data-svk-tr title="${esc(T('Traduire une lettre ou un acte étranger avec LibreTranslate (le texte part sur le serveur choisi)'))}">🌐 ${esc(T('Autres langues'))}</button>`);
        });
        if (ok('escriptorium')) dlg.querySelectorAll('.h-tx-readw').forEach(w => {
            if (w.parentElement.querySelector('[data-svk-escr]')) return;
            w.insertAdjacentHTML('afterend', `<button type="button" class="h-tx-iabtn" data-svk-escr title="${esc(T('Lire l’écriture sur le serveur eScriptorium choisi : l’image de l’acte part sur ce serveur'))}">✍️ eScriptorium</button>`);
        });
    }
    function translateDialog(dlg) {
        const tx = dlg.txApi, text = dlg.querySelector('[data-tx-body]')?.value || '';
        if (!text.trim()) return toast(T('Rien à traduire : la transcription est vide.'), 'error');
        const ui = (window.LCNDA_I18N?.lang || 'fr').slice(0, 2);
        let result = '';
        const dg = dialog({eyebrow: T('TRADUIRE'), title: '🌐 ' + T('Traduire avec LibreTranslate'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="muted"><small>${esc(T('Le texte de la transcription part sur le serveur {h}. Refusé s’il cite une personne vivante (sauf case cochée pour ce service) ou une fiche confidentielle.', {h: (() => { try { return new URL(S().state.options.libretranslate.url).host; } catch (_) { return ''; } })()}))}</small></p>
                <div class="svk-row"><label>${esc(T('De'))} <select data-svk-src>${LANGS.map(([c, l]) => `<option value="${c}">${esc(T(l))}</option>`).join('')}</select></label>
                <label>${esc(T('Vers'))} <select data-svk-tgt>${LANGS.filter(([c]) => c !== 'auto').map(([c, l]) => `<option value="${c}"${c === ui ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                <button type="button" class="button small" data-svk-trgo>🌐 ${esc(T('Traduire'))}</button></div>
                <div class="svk-side"><div><h4>${esc(T('Le texte d’origine'))}</h4><pre class="svk-pre">${esc(text)}</pre></div><div><h4>${esc(T('La traduction'))}</h4><pre class="svk-pre" data-svk-trout aria-live="polite"></pre><div data-svk-trsrc></div>
                <button type="button" class="button small secondary" data-svk-trkeep hidden>📋 ${esc(T('Garder dans la transcription'))}</button></div></div>`,
            onSubmit: () => true});
        if (!dg) return;
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-svk-trgo]')) {
                const out = dg.querySelector('[data-svk-trout]'); out.textContent = T('Traduction…');
                try { const t = tx?.get?.() || {}, r = await post('translate', {text, source: dg.querySelector('[data-svk-src]').value, target: dg.querySelector('[data-svk-tgt]').value, media_id: Number(t.media_id) || 0});
                    result = r.text || ''; out.textContent = result; dg.querySelector('[data-svk-trsrc]').innerHTML = S().srcLine(r.source) + (r.detected ? `<p><small>${esc(T('Langue reconnue : {l}', {l: r.detected}))}</small></p>` : '');
                    dg.querySelector('[data-svk-trkeep]').hidden = !result || !tx; }
                catch (err) { out.textContent = '⛔ ' + err.message; }
            }
            if (e.target.closest('[data-svk-trkeep]') && tx) {
                const t = tx.get(), before = t.data.translation || '';
                t.data.translation = result + '\n— ' + T('Traduit par LibreTranslate ; à relire.'); tx.touch();
                A().undoToast?.(T('Traduction gardée dans la transcription (enregistre avec ⌘S)'), {undo: () => { t.data.translation = before; tx.touch(); }});
            }
        });
    }
    function escrDialog(dlg) {
        const tx = dlg.txApi, t = tx?.get?.() || {}, mid = Number(t.media_id) || 0;
        if (!mid) return toast(T('Choisis d’abord l’image de l’acte.'), 'error');
        let h = ''; try { h = new URL(S().state.options.escriptorium.url).host; } catch (_) {}
        let lines = [], stop = false;
        const dg = dialog({eyebrow: 'ESCRIPTORIUM', title: '✍️ ' + T('Lire l’écriture sur le serveur'), submitLabel: T('Fermer'),
            body: `<p>${esc(T('L’image de cet acte part sur le serveur eScriptorium {h} (jamais un acte relié à une fiche confidentielle, ni à une personne vivante sauf case cochée). Elle y reste, selon les règles de ce serveur.', {h}))}</p>
                <button type="button" class="button" data-svk-escrgo>✍️ ${esc(T('Envoyer l’image et lire'))}</button><div data-svk-escrout aria-live="polite"></div>
                <button type="button" class="button small" data-svk-escrput hidden>📋 ${esc(T('Mettre le texte dans la transcription'))}</button>`,
            onSubmit: () => { stop = true; return true; }});
        if (!dg) return;
        dg.addEventListener('close', () => { stop = true; });
        const out = dg.querySelector('[data-svk-escrout]');
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-svk-escrgo]')) {
                e.target.closest('button').disabled = true; out.innerHTML = `<p>${esc(T('Envoi de l’image…'))}</p>`;
                try {
                    const s = await post('escr_send', {media_id: mid}); let r = {stage: s.stage};
                    for (let i = 0; i < 225 && !stop; i++) {
                        out.innerHTML = `<p>${esc(r.stage === 'seg' ? T('Le serveur repère les lignes…') : T('Le serveur lit les lignes ({d} sur {n})…', {d: String(r.done || 0), n: String(r.lines || '?')}))}</p>`;
                        await new Promise(ok2 => setTimeout(ok2, 4000));
                        r = await post('escr_poll', {job: s.job});
                        if (r.stage === 'done' || r.stage === 'late') break;
                    }
                    if (r.stage !== 'done') { out.innerHTML = `<p class="svk-err">⛔ ${esc(r.error || T('Pas encore fini : réessaie plus tard.'))}</p>`; return; }
                    lines = r.lines || [];
                    out.innerHTML = `<ol class="svk-lines">${lines.map(l => `<li>${esc(l.text)}</li>`).join('')}</ol>${S().srcLine(r.source)}`;
                    dg.querySelector('[data-svk-escrput]').hidden = !lines.length;
                } catch (err) { out.innerHTML = `<p class="svk-err">⛔ ${esc(err.message)}</p>`; }
            }
            if (e.target.closest('[data-svk-escrput]')) {
                const area = dlg.querySelector('[data-tx-body]'); if (!area) return;
                const before = area.value, beforeZones = JSON.parse(JSON.stringify(t.data?.zones || []));
                const text = lines.map(l => l.text).join('\n');
                area.value = text; area.dispatchEvent(new Event('input', {bubbles: true}));
                // chaque ligne garde sa place sur l'image (une zone par ligne, comme un passage dessiné à la main)
                if (Array.isArray(t.data?.zones)) { let at = 0; lines.forEach((l, k) => { const s0 = at; at += l.text.length + 1; if (l.box && l.text) t.data.zones.push({id: 'escr' + Date.now().toString(36) + k, x: l.box.x, y: l.box.y, w: l.box.w, h: l.box.h, s: s0, e: s0 + l.text.length, p: mid, kind: ''}); }); }
                tx.touch?.();
                A().undoToast?.(T('Texte d’eScriptorium mis dans la transcription : relis-le.'), {undo: () => { area.value = before; area.dispatchEvent(new Event('input', {bubbles: true})); if (t.data) t.data.zones = beforeZones; tx.touch?.(); }});
                dg.close?.();
            }
        });
    }

    /* ═════════ 📚 Atelier de recherche : ↻ Relire ma bibliothèque Zotero ═════════ */
    function decorateAtelier(root) {
        if (!ok('zotero')) return;
        root.querySelectorAll?.('[data-at-import]:not([data-svk])').forEach(b => {
            b.dataset.svk = '1';
            b.insertAdjacentHTML('afterend', `<button type="button" class="button small secondary" data-svk-zotero title="${esc(T('Les nouvelles références de ta bibliothèque Zotero arrivent dans ce dossier (rien ne part : l’app lit seulement)'))}">↻ ${esc(T('Relire ma bibliothèque Zotero'))}</button>`);
        });
    }
    async function zoteroPull(btn) {
        const here = ext.atelierHere?.(); if (!here?.project) return toast(T('Ouvre d’abord un projet de l’Atelier de recherche.'), 'error');
        btn.disabled = true; const old = btn.textContent; btn.textContent = T('Lecture de Zotero…');
        try { const r = await post('zotero_pull', {project_id: here.project, folder_id: here.folder || 0});
            toast(T('Zotero : {a} nouvelles références ({b} déjà là).', {a: String(r.added), b: String(r.already)}), 'success');
            if (r.pause_text) toast(r.pause_text, 'error');
            if (r.added) { const s = A().state; if (s) A().setModule?.(s.module); }
        } catch (e) { toast(e.message, 'error'); }
        finally { btn.disabled = false; btn.textContent = old; }
    }

    /* ═════════ ✉️ Cousinade : envoyer les invitations par ma boîte ═════════ */
    function decorateCousinade(root) {
        if (!ok('smtp') || !ext.cousinadeInternals) return;
        root.querySelectorAll?.('.cous-invit-acts:not([data-svk])').forEach(box => {
            box.dataset.svk = '1';
            box.insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-svk-smtp>✉️ ${esc(T('Envoyer par ma boîte…'))}</button>`);
        });
    }
    async function smtpDialog() {
        const I = ext.cousinadeInternals, d = I?.cur?.data, C = window.LCNDA_COUSINADE; if (!d || !C) return;
        const fs = C.foyers(d.guests).filter(f => f.emails.length);
        if (!fs.length) return toast(T('Aucun foyer invité n’a de courriel.'), 'error');
        const subject = (d.options?.invitation?.subject) || T('Invitation : {nm}', {nm: d.title});
        const letter = f => ext.cousinade.letterOf(d, f);
        let sent = {}; try { sent = (await post('smtp_sent', {cousinade_id: d.id})).sent || {}; } catch (_) {}
        let tested = false, running = false;
        const when = t => new Date(t * 1000).toLocaleString();
        const rows = () => fs.map(f => `<li data-svk-foyer="${esc(f.key)}"><label class="checkbox-line"><input type="checkbox" data-svk-fk="${esc(f.key)}"${sent[f.key] ? '' : ' checked'}> <b>${esc(f.name)}</b> <small class="muted">${esc(f.emails.join(', '))}</small></label>
            ${sent[f.key] ? `<small class="svk-ok">✓ ${esc(T('envoyé le {d}', {d: when(sent[f.key])}))}</small>` : ''}<small data-svk-fst></small></li>`).join('');
        const o = S().state?.options?.smtp || {};
        const dg = dialog({eyebrow: '🎉 ' + T('COUSINADE'), title: '✉️ ' + T('Envoyer les invitations par ma boîte'), submitLabel: T('Fermer'), wide: true,
            body: `<p class="muted"><small>${esc(T('Les invitations partent de ta boîte ({f}), comme si tu les écrivais, une par foyer. Au plus {n} par heure.', {f: o.from || '', n: String(o.per_hour || 60)}))}</small></p>
                <h4>${esc(T('Aperçu (premier foyer)'))}</h4><div class="svk-mail"><p><b>${esc(T('Objet', {ctx: 'subject'}))} :</b> ${esc(subject)}</p><pre class="svk-pre">${esc(letter(fs[0]))}</pre></div>
                <div class="svk-acts"><button type="button" class="button small secondary" data-svk-mtest>🧪 ${esc(T('M’envoyer un test d’abord'))}</button><small data-svk-mtst aria-live="polite"></small></div>
                <h4>${esc(T('Les foyers'))}</h4><ul class="svk-foyers">${rows()}</ul>
                <label class="checkbox-line"><input type="checkbox" data-svk-living> ${esc(T('J’envoie à des personnes vivantes : leurs adresses partent par ma boîte'))}</label>
                <div class="svk-acts"><button type="button" class="button" data-svk-msend disabled>✉️ ${esc(T('Envoyer aux foyers cochés'))}</button><small data-svk-mprog aria-live="polite"></small></div>`,
            onSubmit: () => !running});
        if (!dg) return;
        const sync = () => { dg.querySelector('[data-svk-msend]').disabled = running || !tested || !dg.querySelector('[data-svk-living]').checked || !dg.querySelector('[data-svk-fk]:checked'); };
        dg.addEventListener('change', sync);
        dg.addEventListener('click', async e => {
            if (e.target.closest('[data-svk-mtest]')) {
                const st2 = dg.querySelector('[data-svk-mtst]'); st2.textContent = T('Envoi du test…');
                try { await post('smtp_send', {test: true, subject, body: letter(fs[0])}); tested = true; st2.textContent = '✓ ' + T('Test envoyé à {f} : relis-le, puis envoie.', {f: o.from || ''}); } catch (err) { st2.textContent = '⛔ ' + err.message; }
                return sync();
            }
            if (!e.target.closest('[data-svk-msend]') || running) return;
            running = true; sync();
            const keys = [...dg.querySelectorAll('[data-svk-fk]:checked')].map(i => i.dataset.svkFk), prog = dg.querySelector('[data-svk-mprog]');
            let n = 0;
            for (const k of keys) {
                const f = fs.find(x => x.key === k), li = dg.querySelector(`[data-svk-foyer="${CSS.escape(k)}"]`), stl = li?.querySelector('[data-svk-fst]');
                prog.textContent = T('{a} sur {b}…', {a: String(n + 1), b: String(keys.length)});
                try { const r = await post('smtp_send', {cousinade_id: d.id, foyer: k, to: f.emails, subject, body: letter(f), living_ok: true}); n++;
                    if (stl) stl.innerHTML = `<span class="svk-ok">✓ ${esc(T('envoyé le {d}', {d: when(r.at)}))}</span>`; const cb = li?.querySelector('input'); if (cb) cb.checked = false; }
                catch (err) { if (stl) stl.innerHTML = `<span class="svk-err">⛔ ${esc(err.message)}</span>`; prog.textContent = T('Arrêté : {m}', {m: err.message}); break; }
            }
            running = false; sync();
            if (n) toast(T('{n} invitations envoyées.', {n: String(n)}), 'success');
            markSent(d.id);
        });
    }
    async function markSent(cid) {
        let sent = {}; try { sent = (await post('smtp_sent', {cousinade_id: cid})).sent || {}; } catch (_) { return; }
        Object.entries(sent).forEach(([k, t]) => { const b = document.querySelector(`[data-cous-print-one="${CSS.escape(k)}"]`); if (b && !b.parentElement.querySelector('.svk-sentb')) b.insertAdjacentHTML('beforebegin', `<span class="svk-sentb" title="${esc(new Date(t * 1000).toLocaleString())}">✓ ${esc(T('envoyé'))}</span>`); });
    }

    /* ═════════ 📅 .ics → agenda synchronisé ; ☁️ copie hors de cet ordinateur ═════════ */
    function decorateIcs(root) {
        root.querySelectorAll?.('dialog [data-ics-branch]').forEach(b => {
            const form = b.closest('form, dialog'); if (!form || form.querySelector('[data-svk-ics]')) return;
            const caldav = ok('caldav');
            form.querySelector('[name=alarm]')?.closest('label')?.insertAdjacentHTML('afterend', `<p class="svk-note" data-svk-ics>📅 ${esc(T(caldav ? 'Ton agenda CalDAV se met déjà à jour tout seul (sans les personnes vivantes au départ).' : 'Pour un agenda qui reste à jour tout seul : un agenda CalDAV (Nextcloud…) avec ta clé.'))} <button type="button" class="link-button" data-svk-open>${esc(T('Services avec ma clé'))} ▸</button></p>`);
        });
    }
    function decorateOffsite(root) {
        const body = root.querySelector?.('#h-offsite-panel [data-h-offsite-body]') || (root.matches?.('[data-h-offsite-body]') ? root : null);
        if (!body || body.querySelector('[data-svk-off]') || !S()?.state || !body.firstElementChild) return;
        const b = S().state.options?.backup || {}, on = ok('backup');
        body.insertAdjacentHTML('beforeend', `<p class="svk-note" data-svk-off>☁️ ${on ? esc(b.last ? T('Copie chiffrée en ligne : {d} · {w}', {d: new Date(b.last.time * 1000).toLocaleString(), w: b.last.where}) : T('Copie chiffrée en ligne : prête, pas encore faite.')) : esc(T('Ton propre stockage (WebDAV, S3), avec une copie chiffrée avant de partir :'))} <button type="button" class="link-button" data-svk-open>${esc(T('Services avec ma clé'))} ▸</button></p>`);
    }

    /* ═════════ un seul observateur, un seul écouteur ═════════ */
    function scan(root) {
        if (S()?.ro?.() || !S()?.state) return;
        decorateLap(root); decorateGuide(root); decorateAtelier(root); decorateCousinade(root); decorateIcs(root); decorateOffsite(root);
        (root.matches?.('dialog.h-tx-dlg') ? [root] : [...(root.querySelectorAll?.('dialog.h-tx-dlg') || [])]).forEach(decorateTx);
    }
    let pending = 0;
    const soon = () => { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; scan(document); }); };
    new MutationObserver(soon).observe(document.documentElement, {childList: true, subtree: true});
    document.addEventListener('lcnda-services-cle', soon);
    document.addEventListener('click', e => {
        if (S()?.ro?.()) return;
        const t = e.target.closest?.('[data-svk-geo],[data-svk-mlygo],[data-svk-tr],[data-svk-escr],[data-svk-zotero],[data-svk-smtp]'); if (!t) return;
        if (t.dataset.svkGeo) return geonamesDialog(t.dataset.svkGeo, t.dataset.svkName || '');
        if (t.matches('[data-svk-mlygo]')) { const box = t.closest('[data-svk-mly]'); if (box) mapillaryRun(box); return; }
        if (t.matches('[data-svk-tr]')) return translateDialog(t.closest('dialog.h-tx-dlg'));
        if (t.matches('[data-svk-escr]')) return escrDialog(t.closest('dialog.h-tx-dlg'));
        if (t.matches('[data-svk-zotero]')) return zoteroPull(t);
        if (t.matches('[data-svk-smtp]')) return smtpDialog();
    });
    ext.servicesCleB = {geonamesDialog, photosHtml, scan, markSent};
})();
