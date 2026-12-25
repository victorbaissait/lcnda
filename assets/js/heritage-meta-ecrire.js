/* LCNDA — 🏷 Écrire les informations DANS le fichier photo, depuis la fiche du média (visionneuse : « 🏷 Écrire dans le fichier »),
 * et 🕐 « Décaler la date de prise » dans les Traitements par lot (appareil mal réglé).
 *  - ce qui s'écrit : date de prise, lieu (coordonnées GPS + commune, pays), personnes reliées, titre, légende, auteur, droits ;
 *    chaque ligne a sa case (décochée : laissée comme elle est dans le fichier) ; « Masquer les vivants » (coché au départ) :
 *    un vivant ou une fiche confidentielle n'est jamais écrit dans le fichier ;
 *  - JPEG : EXIF + XMP + IPTC ; PNG : EXIF (eXIf) + XMP ; autre format : la raison, et le conseil (convertir en JPEG) ;
 *  - le résultat : nouvelle version du média (l'original reste dans ses versions, ↶ Annuler), copie dans les médias, ou ⤓ téléchargé.
 * L'écriture binaire : app-meta-ecrire.js (LCNDA_METAW). Le rangement : le serveur des Traitements par lot (lib/lots.php).
 * ext.saveFileToMedia(blob, {mediaId, mode, name, title, note}) : sert aussi au caviardage et à l'éditeur de PDF.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const W = () => window.LCNDA_METAW;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const post = (action, body) => api(action, {}, {method: 'POST', body});
    const toast = (...a) => A().toast(...a);
    const KEY = 'genealogie-meta-ecrire';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPrefs = p => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...p})); } catch (_) {} };

    /* ═════ ranger un fichier fabriqué ici : nouvelle version, copie ou nouveau média (lib/lots.php), ↶ Annuler ═════ */
    async function saveFileToMedia(blob, {mediaId = 0, mode = 'version', name = 'fichier', title = '', note = ''} = {}) {
        const b = await post('lot_begin', {count: 1, name: String(note || name).slice(0, 80)});
        const token = (b.result || b).token;
        const fd = new FormData(); fd.append('csrf', A().state.csrf); fd.append('token', token);
        Object.entries({mode, media_id: mediaId || 0, name, title, note}).forEach(([k, v]) => fd.append(k, v == null ? '' : String(v)));
        fd.append('file', blob, name);
        const r = await fetch('api.php?action=lot_item', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf}});
        const j = await r.json().catch(() => ({error: i18n('Réponse illisible du serveur')}));
        if (!r.ok || j.error) throw new Error(j.error || `Erreur ${r.status}`);
        const res = j.result || {};
        return {...res, token, undo: async () => { await post('lot_undo', {token}); A().refreshMediaViews?.(); }};
    }
    ext.saveFileToMedia = saveFileToMedia;
    /** ⤓ un fichier à télécharger */
    ext.downloadBlob = ext.downloadBlob || ((blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); });
    const safeName = (s, ext2) => `${String(s || 'photo').replace(/[\u0000-\u001f<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'photo'}.${ext2}`;
    /** le choix commun « où va le résultat » */
    ext.outChoiceHtml = (name, {version = true, value = 'version', send = false} = {}) => `<fieldset class="h-mw-out"><legend>${esc(i18n('Le résultat'))}</legend>
        ${version ? `<label class="checkbox-line"><input type="radio" name="${name}" value="version"${value === 'version' ? ' checked' : ''}> 🗂 ${esc(i18n('Nouvelle version du média'))} <small>${esc(i18n('l’original reste dans ses versions'))}</small></label>` : ''}
        <label class="checkbox-line"><input type="radio" name="${name}" value="copy"${value === 'copy' || (!version && value === 'version') ? ' checked' : ''}> ⧉ ${esc(i18n('Copie dans les médias'))}</label>
        <label class="checkbox-line"><input type="radio" name="${name}" value="download"${value === 'download' ? ' checked' : ''}> ⤓ ${esc(i18n('Télécharger'))}</label>
        ${send ? `<label class="checkbox-line"><input type="radio" name="${name}" value="send"${value === 'send' ? ' checked' : ''}> 📤 ${esc(i18n('Envoyer vers…'))}</label>` : ''}</fieldset>`;
    /** ranger / télécharger / envoyer le résultat, avec « ↶ Annuler » ; rend le média rangé (ou null) */
    ext.deliverFile = async (blob, {out, mediaId = 0, name, title = '', note = '', what = '', anchor = null}) => {
        if (out === 'download') { ext.downloadBlob(blob, name); toast(`⤓ ${i18n('Téléchargé : {name}', {name})}`, 'success'); return null; }
        if (out === 'send') { if (!ext.sendTo) throw new Error(i18n('« Envoyer vers… » n’est pas chargé.')); await ext.sendTo('image', {blob}, {title: title || name, anchor}); return null; }
        const mode = out === 'version' && mediaId ? 'version' : mediaId ? 'copy' : 'new';
        const res = await saveFileToMedia(blob, {mediaId, mode, name, title: mode === 'version' ? '' : title, note});
        A().refreshMediaViews?.();
        A().undoToast ? A().undoToast(`${what || '✓'} · ${mode === 'version' ? i18n('nouvelle version (l’original est gardé)') : i18n('copie rangée dans les médias')}`, {undo: res.undo}) : toast(i18n('Rangé dans les médias.'), 'success');
        return res;
    };

    /* ═════ 🏷 Écrire dans le fichier, depuis la fiche du média ═════ */
    const fmtExif = s => { const d = W()?.exifToDate(s); return d ? d.toLocaleString('fr-FR', {timeZone: 'UTC', dateStyle: 'long', timeStyle: 'short'}) : (s || ''); };
    async function writeMediaMeta(mediaId, {onDone = null} = {}) {
        if (!W()) return toast(i18n('L’écriture des informations n’est pas chargée : recharge la page.'), 'error');
        let info; try { info = await api('media_meta_info', {id: mediaId}); } catch (e) { return toast(e.message, 'error'); }
        if (!info.exists) return toast(i18n('Le fichier de ce média est introuvable.'), 'error');
        let bytes; try { bytes = new Uint8Array(await (await fetch(`media/${encodeURIComponent(info.filename)}`, {cache: 'no-store'})).arrayBuffer()); } catch (e) { return toast(e.message, 'error'); }
        const fmt = W().formatOf(bytes);
        if (!W().WRITABLE.includes(fmt)) {
            return A().confirmBox ? A().confirmBox(i18n('{fmt} : les informations ne s’écrivent que dans un JPEG ou un PNG (EXIF, XMP, IPTC). Convertis d’abord la photo en JPEG : Traitements par lot → « Changer de format », puis reviens ici.', {fmt: (fmt || '?').toUpperCase()}), {title: i18n('Pas pour ce format'), okLabel: i18n('Ouvrir les Traitements par lot')}).then(ok => { if (ok) ext.openBatch?.({items: [mediaId]}); }) : toast(i18n('Seulement JPEG et PNG.'), 'error');
        }
        const now = W().readMeta(bytes), pf = prefs(), d0 = W().parseDate(info.date_text);
        const place = info.place || {}, hasXY = Number.isFinite(place.lat) && Number.isFinite(place.lon);
        const hideLiving = pf.hideLiving !== false;
        const people = info.people || [];
        const row = (k, label, body, on = true, hint = '') => `<div class="h-mw-row" data-row="${k}"><label class="ui-toggle h-mw-on"><input type="checkbox" data-mw-on="${k}"${on ? ' checked' : ''}><i></i><b>${esc(label)}</b></label><div class="h-mw-field">${body}${hint ? `<small class="muted">${hint}</small>` : ''}</div></div>`;
        const body = `<div class="h-mw">
            <p class="muted">${esc(i18n('Ces informations seront écrites dans le fichier lui-même : elles le suivront partout (copie, envoi, autre logiciel de photos). Rien n’est envoyé sur Internet.'))}</p>
            <details class="h-mw-now"><summary>${esc(i18n('Ce que dit le fichier aujourd’hui'))}</summary><dl>
                <dt>${esc(i18n('Date de prise'))}</dt><dd>${esc(fmtExif(now.date) || '—')}</dd><dt>${esc(i18n('Position GPS'))}</dt><dd>${now.lat != null ? `${now.lat}, ${now.lon}` : '—'}</dd>
                <dt>${esc(i18n('Légende'))}</dt><dd>${esc(now.description || '—')}</dd><dt>${esc(i18n('Droits'))}</dt><dd>${esc(now.copyright || '—')}</dd>${now.camera ? `<dt>${esc(i18n('Appareil', {ctx: 'camera'}))}</dt><dd>${esc(now.camera)}</dd>` : ''}</dl></details>
            ${row('date', i18n('Date de prise'), `<input type="text" name="date" value="${esc(info.date_text)}" placeholder="${esc(i18n('14 juillet 1954 10:30, mai 1954, 1954…'))}"><output data-mw-date></output>`, !!d0)}
            ${row('place', i18n('Lieu'), `<input type="text" name="place" value="${esc(place.name || '')}" placeholder="${esc(i18n('Commune'))}"><span class="h-mw-xy"><label>${esc(i18n('Latitude'))}<input type="number" step="any" min="-90" max="90" name="lat" value="${hasXY ? place.lat : ''}"></label><label>${esc(i18n('Longitude'))}<input type="number" step="any" min="-180" max="180" name="lon" value="${hasXY ? place.lon : ''}"></label></span><input type="text" name="country" value="${esc(place.country || '')}" placeholder="${esc(i18n('Pays'))}">`, !!(place.name || hasXY), hasXY ? '' : esc(i18n('Sans coordonnées, seuls le nom de la commune et le pays sont écrits.')))}
            ${row('people', i18n('Personnes'), people.length ? `<label class="checkbox-line h-mw-hide"><input type="checkbox" name="hide_living"${hideLiving ? ' checked' : ''}> ${esc(i18n('Masquer les vivants'))}</label><ul class="h-mw-people">${people.map(p => `<li><label class="checkbox-line"><input type="checkbox" data-person="${p.id}" data-hidden="${p.hidden ? 1 : 0}"${p.hidden && hideLiving ? ' disabled' : ' checked'}> ${esc(p.name)}${p.hidden ? ` <small class="muted">${esc(i18n('vivant ou confidentiel'))}</small>` : ''}</label></li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Aucune personne reliée à ce média.'))}`, people.some(p => !p.hidden))}
            ${row('title', i18n('Titre'), `<input type="text" name="title" value="${esc(info.title)}" maxlength="200">`, !!info.title)}
            ${row('description', i18n('Légende'), `<textarea name="description" rows="3" maxlength="2000">${esc(info.description || info.title)}</textarea>`, !!(info.description || info.title))}
            ${row('rights', i18n('Auteur et droits'), `<input type="text" name="creator" value="${esc(pf.creator || '')}" placeholder="${esc(i18n('Auteur (photographe)'))}"><input type="text" name="rights" value="${esc(pf.rights || '')}" placeholder="${esc(i18n('© Famille DURAND, tous droits réservés'))}">`, !!(pf.rights || pf.creator))}
            ${ext.outChoiceHtml('mw-out', {value: pf.out === 'copy' || pf.out === 'download' ? pf.out : 'version'})}
            <p class="muted">${esc(fmt === 'png' ? i18n('PNG : EXIF et XMP (l’IPTC n’existe pas en PNG).') : i18n('JPEG : EXIF, XMP et IPTC. L’image elle-même ne change pas (aucune perte).'))}</p></div>`;
        ext.openDialog({eyebrow: i18n('MÉDIA'), title: `🏷 ${i18n('Écrire les informations dans le fichier')}`, wide: true, submitLabel: `🏷 ${i18n('Écrire dans le fichier')}`, body,
            onOpen: dg => {
                ensureCss();
                const out = dg.querySelector('[data-mw-date]'), dIn = dg.querySelector('[name=date]');
                const showDate = () => { const d = W().parseDate(dIn.value); out.textContent = !dIn.value.trim() ? '' : !d ? `⚠ ${i18n('date non comprise')}` : d.full ? `✓ ${d.exif.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$3/$2/$1')}` : `✓ ${d.partial} · ${i18n('incomplète : seulement en XMP et IPTC')}`; };
                dIn.addEventListener('input', showDate); showDate();
                dg.addEventListener('change', e => { if (e.target.name === 'hide_living') dg.querySelectorAll('[data-person][data-hidden="1"]').forEach(c => { c.disabled = e.target.checked; c.checked = !e.target.checked && c.checked; }); });
                dg.addEventListener('input', e => { const r = e.target.closest('[data-row]'); if (r && !e.target.matches('[data-mw-on]')) { const t = r.querySelector('[data-mw-on]'); if (t) t.checked = true; } });
            },
            onSubmit: async f => {
                const on = k => f.querySelector(`[data-mw-on="${k}"]`)?.checked, v = n => f.querySelector(`[name="${n}"]`)?.value.trim() || '';
                const meta = {};
                if (on('date')) { const d = W().parseDate(v('date')); if (v('date') && !d) { const el = f.querySelector('[name=date]'); return window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(el, i18n('Date non comprise : écris par exemple « 14 juillet 1954 », « 1954-07-14 10:30 » ou « 1954 ».')) : (toast(i18n('Date non comprise.'), 'error'), false); } meta.date = d; }
                if (on('place')) { const lat = parseFloat(v('lat')), lon = parseFloat(v('lon')); meta.gps = W().goodCoord(lat, lon) ? {lat, lon} : null; meta.city = v('place'); meta.country = v('country'); meta.location = v('place'); }
                if (on('people')) { const hide = f.querySelector('[name=hide_living]')?.checked !== false; meta.people = people.filter(p => f.querySelector(`[data-person="${p.id}"]`)?.checked && !(hide && p.hidden)).map(p => p.name); }
                if (on('title')) meta.title = v('title');
                if (on('description')) meta.description = v('description');
                if (on('rights')) { meta.rights = v('rights'); meta.creator = v('creator'); }
                if (!Object.keys(meta).length) { toast(i18n('Coche au moins une information à écrire.'), 'error'); return false; }
                const outV = f.querySelector('[name=mw-out]:checked')?.value || 'version';
                setPrefs({hideLiving: f.querySelector('[name=hide_living]')?.checked !== false, rights: on('rights') ? v('rights') : pf.rights || '', creator: on('rights') ? v('creator') : pf.creator || '', out: outV});
                let r; try { r = W().writeMeta(bytes, meta); } catch (e) { toast(e.key ? i18n(e.key, e.vars) : e.message, 'error'); return false; }
                const blob = new Blob([r.bytes], {type: fmt === 'png' ? 'image/png' : 'image/jpeg'});
                await ext.deliverFile(blob, {out: outV, mediaId, name: safeName(info.title || info.filename.replace(/\.[^.]+$/, ''), fmt), title: info.title, note: i18n('Infos écrites dans le fichier'), what: `🏷 ${i18n('Informations écrites ({what})', {what: r.wrote.map(x => i18n(x)).join(', ')})}`});
                r.notes.forEach(n => toast(i18n(n)));
                onDone?.();
            }});
    }
    ext.writeMediaMeta = writeMediaMeta;

    /* ═════ la visionneuse : « 🏷 Écrire dans le fichier » à côté de « 🎚️ Retoucher » ═════ */
    const addLightboxButton = () => {
        const bar = document.querySelector('#lightbox .lightbox-actions'); if (!bar) return;
        let b = bar.querySelector('#write-media-meta');
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'button secondary'; b.id = 'write-media-meta'; b.textContent = `🏷 ${i18n('Écrire dans le fichier')}`; b.title = i18n('Date, lieu, personnes, légende et droits écrits dans le fichier photo lui-même (EXIF, XMP, IPTC)'); (bar.querySelector('#retouch-media') || bar.firstChild)?.after(b); }
        const S = A()?.state, it = S?.lightboxMedia?.[S?.lightboxIndex];
        b.hidden = !it || !it.id || (A().normalizedMediaType?.(it) || it.media_type) !== 'image' || document.body.classList.contains('is-kiosk');
    };
    document.addEventListener('click', e => {
        const b = e.target.closest?.('#write-media-meta'); if (!b) return;
        const S = A()?.state, it = S?.lightboxMedia?.[S.lightboxIndex]; if (!it?.id) return;
        e.preventDefault(); writeMediaMeta(Number(it.id), {onDone: () => A().refreshMediaViews?.()});
    });
    const watchLb = () => { const lb = document.getElementById('lightbox'); if (!lb) return setTimeout(watchLb, 500); new MutationObserver(() => addLightboxButton()).observe(lb, {childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'src']}); addLightboxButton(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchLb); else watchLb();

    /* ═════ 🕐 Traitements par lot : « Décaler la date de prise » ═════ */
    ext.lotCardFields = ext.lotCardFields || {};
    ext.lotCardFields.exifdate = (c, {num, opt}) => {
        const p = c.p;
        return `<label>${esc(i18n('Sens'))}<select data-k="sign">${opt([[1, i18n('＋ Avancer (l’appareil retardait)')], [-1, i18n('− Reculer (l’appareil avançait)')]], p.sign)}</select></label>
            ${num('years', p.years, '', {label: i18n('Années'), max: 200})}${num('days', p.days, '', {label: i18n('Jours'), max: 36500})}${num('hours', p.hours, 'h', {label: i18n('Heures'), max: 23})}${num('minutes', p.minutes, 'min', {label: i18n('Minutes'), max: 59})}
            <p class="h-lot-hint">${esc(i18n('Toutes les dates de prise (EXIF, XMP, IPTC) bougent d’autant, l’image ne change pas. Exemple : un appareil resté à l’heure d’hiver → ＋ 1 h. JPG et PNG seulement.'))}</p>`;
    };
    ext.lotShiftDates = async (srcBlob, outBlob, chain, row, notes) => {
        const c = [...chain].reverse().find(x => x.on && x.type === 'exifdate'); if (!c || !W()) return outBlob;
        let u = new Uint8Array(await outBlob.arrayBuffer());
        if (row.encode && row.encode !== 'meta') u = W().copyExif(new Uint8Array(await srcBlob.arrayBuffer()), u); // recadrée, redimensionnée… : l'EXIF de départ, sans vignette
        const r = W().shiftDates(u, c.p);
        if (!r.changed) { notes.push(i18n('pas de date de prise dans le fichier')); return outBlob; }
        notes.push(`🕐 ${fmtExif(r.before)} → ${fmtExif(r.after)}`);
        return new Blob([r.bytes], {type: outBlob.type});
    };

    const ensureCss = () => { if (document.getElementById('h-mw-css')) return; const st = document.createElement('style'); st.id = 'h-mw-css'; st.textContent = `
.h-mw{display:grid;gap:12px}
.h-mw-row{display:grid;grid-template-columns:minmax(0,190px) minmax(0,1fr);gap:8px 12px;align-items:start;padding:12px;border:1px solid var(--line, #111)}
.h-mw-on{display:flex;align-items:center;gap:8px;min-width:0}
.h-mw-field{display:grid;gap:4px;min-width:0}
.h-mw-field input,.h-mw-field textarea{width:100%;max-width:100%;box-sizing:border-box}
.h-mw-xy{display:flex;gap:8px;flex-wrap:wrap}.h-mw-xy label{display:grid;gap:4px;flex:1 1 120px;min-width:0}
.h-mw-people{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:4px 14px}
.h-mw-now dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;margin:8px 0 0}.h-mw-now dd{margin:0;overflow-wrap:anywhere}
.h-mw-out{display:grid;gap:4px;border:1px solid var(--line, #111);padding:12px;margin:0;min-width:0}
[data-mw-date]{font-size:.9em;color:var(--muted, #555)}
@media (max-width:600px){.h-mw-row{grid-template-columns:minmax(0,1fr)}}
`; document.head.appendChild(st); };
})();
