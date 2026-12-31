/**
 * Fiches « patrimoine » de LCNDA (serveur : lib/heritage.php, structure n°9) :
 *  🚢 départs (voyages, émigration) · 👶 enfants placés · 🛡️ armoiries · 🎖️ poilus et journaux de marche
 *  🚗 circuits « sur les traces de mes ancêtres » · 🗄️ papiers de famille · 🗺️ cartes anciennes posées sur la carte
 *  🔎 recherches enregistrées · 📊 prénoms comparés à la France, richesse d'après les inventaires après décès
 *  👨‍👩‍👧 export GEDCOM d'une seule branche · 🛟 copie hors de cet ordinateur
 *
 * Chargé juste après assets/js/app.js, qui lui prête ses outils (window.LCNDA_APP) et appelle ce qui est déclaré
 * dans window.LCNDA_EXT (blocs de fiche, widgets, listes, statistiques, carte, export).
 * Les blocs Départs, Enfant placé, Blason et Poilu ne s'affichent que si la case correspondante est cochée dans
 * IDENTITÉ → Modifier la personne (comme « Artiste »).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const deNom = x => globalThis.LCNDA_I18N?.de?.(x) ?? `de ${x}`; // « de Jean », « d’Anne »
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const key of ['personBlocks', 'dashboard', 'lists', 'graphStats']) ext[key] = ext[key] || {};
    for (const key of ['afterPerson', 'mapDraw', 'mapSetup', 'exportPanels', 'afterExport']) ext[key] = ext[key] || [];

    const esc = value => A().escapeHtml(value ?? '');
    const nl = value => esc(value).replace(/\n/g, '<br>');
    const api = (...args) => A().api(...args);
    const LP = (type, labels) => window.LCNDA_EXT?.labelsPicker?.(type, labels) || ''; // étiquettes (heritage-more.js)
    const LC = labels => window.LCNDA_EXT?.labelChips?.(labels) || '';
    const toast = (...args) => A().toast(...args);
    const empty = (text, o) => A().empty(text, o); // o : {icon, hint, action: {label, attrs}}
    const card = (...args) => A().card(...args);
    const S = () => A().state;
    const fmt = (n, d = 0) => Number(n || 0).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const plural = (n, one, many) => (window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? window.LCNDA_I18N.plural(n, one, many) : `${fmt(n)} ${n > 1 ? many : one}`);
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const personLink = (id, name, extra = '') => id ? `<button type="button" class="table-link" data-h-person="${Number(id)}">${esc(name || 'Personne')}</button>${extra ? ` <small>${esc(extra)}</small>` : ''}` : esc(name || '');
    const chip = person => person ? A().personChip(person) : '';
    // 🔍 Menu de choix unique (assets/js/app-picker.js, docs/PICKER.md) : personnes, lieux, médias…
    const PK = () => window.LCNDA_PICKER || A();
    const pf = o => PK().pickerField(o);
    /** Le même champ, sans rien envoyer au serveur (son champ caché n'a pas de nom) : l'outil lit le choix lui-même. */
    const pfLocal = o => pf(o).replace(` name="${esc(o.name)}"`, '');
    /** Champ « une personne » : le numéro suffit, le composant relit la fiche (nom, années, Sosa). */
    const personPick = (name, person, more = {}) => pf({name, kind: 'person', value: person && typeof person === 'object' ? (Number(person.id) || null) : (Number(person) || null), ...more});
    const designBg = () => { try { return A().mapBackgroundValue(JSON.parse(localStorage.getItem('genealogie-design') || '{}').mapBackground); } catch (_) { return 'bw'; } };
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const dateFr = value => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return String(value || '');
        return new Date(value + 'T12:00:00').toLocaleDateString(globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
    };
    const yearOf = text => Number(String(text || '').match(/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/)?.[1] || 0) || null;

    /* ─── Petits outils partagés ─────────────────────────────────────── */

    // Liens vers une fiche personne (data-h-person) : écoutés une seule fois pour toute l'app, comme data-open-person (app.js,
    // « Ouvrir une fiche : un seul geste partout ») : clic = la fiche, ⌘ / Ctrl + clic = l'autre moitié, clic droit = le menu de la personne
    // Ouvrir une liste (Listes → …)
    function openList(type) { S().listType = type; S().precisePlaceKey = ''; A().setModule('listes'); }
    document.addEventListener('click', event => {
        const b = event.target.closest?.('[data-h-open-list]');
        if (!b) return;
        event.preventDefault();
        if (b.dataset.hEdit !== undefined) S().hEdit = {list: b.dataset.hOpenList, id: Number(b.dataset.hEdit) || 0, personId: Number(b.dataset.hPersonId) || 0};
        openList(b.dataset.hOpenList);
    });

    // Visionneuse : les médias affichés sont gardés ici, par groupe
    const mediaGroups = {};
    function thumbs(groupKey, items, options = {}) {
        if (!items?.length) return options.emptyText ? `<small class="muted">${esc(options.emptyText)}</small>` : '';
        mediaGroups[groupKey] = items;
        return `<div class="h-thumbs">${items.map((m, i) => `<button type="button" class="h-thumb" data-h-lightbox="${esc(groupKey)}" data-h-index="${i}" title="${esc(m.title || '')}">${A().mediaThumbHtml(m)}</button>`).join('')}</div>`;
    }
    document.addEventListener('click', event => {
        const b = event.target.closest?.('[data-h-lightbox]');
        if (!b) return;
        const items = mediaGroups[b.dataset.hLightbox] || [];
        if (items.length) A().openLightbox(items, Number(b.dataset.hIndex) || 0, true);
    });

    /** Envoi de fichiers rattachés à une fiche (voyage, placement, blason…), avec leur rôle. */
    async function uploadFiles(type, id, files, role = '') {
        if (!files?.length || !id) return 0;
        const fd = new FormData();
        fd.append('collection_type', type); fd.append('collection_id', id); fd.append('collection_role', role); fd.append('csrf', S().csrf);
        [...files].forEach(file => fd.append('files[]', file));
        const response = await fetch('upload.php', {method: 'POST', body: fd});
        const result = await response.json().catch(() => ({error: 'Réponse illisible du serveur'}));
        if (!response.ok || result.error) throw new Error(result.error || 'Import impossible');
        return (result.media || []).length;
    }

    /**
     * Zone « fichiers » d'un formulaire : vignettes déjà rattachées (avec ✕ pour retirer), envoi de nouveaux fichiers
     * pour chaque rôle, et lien vers un média déjà dans l'application (ex. le scan d'un acte).
     */
    function mediaEditorHtml(type, id, media = [], roles = [['', 'Photos et documents']]) {
        return `<div class="h-media-editor" data-h-media-type="${type}" data-h-media-id="${id || 0}">
            ${roles.map(([role, label, accept]) => {
                const items = media.filter(m => (m.role || '') === role || (role === '' && !roles.some(r => r[0] === (m.role || ''))));
                return `<div class="h-media-role"><h5>${esc(label)}</h5><div class="collection-media-edit">${items.map(m => `<span class="collection-media-item">${A().mediaThumbHtml(m)}<button type="button" data-h-media-remove="${m.id}" aria-label="Retirer">✕</button></span>`).join('')}</div>
                <input type="file" multiple data-h-upload-role="${esc(role)}" accept="${esc(accept || 'image/*,application/pdf')}"></div>`;
            }).join('')}
            ${id ? `<div class="h-media-link h-pk-solo"><span class="pk-lab">Ou lier un média déjà dans l’application</span>${window.LCNDA_PICKER?.mediaField ? window.LCNDA_PICKER.mediaField({name: '', types: ['image', 'document', 'audio', 'video'], title: 'Relier un média de l’application', okLabel: 'Relier ce média', placeholder: 'Choisir dans les médias…'}) : pfLocal({name: 'h_media_link', kind: 'media', placeholder: 'Titre, cote, nom du fichier…'})}<select data-h-media-link-role>${roles.map(([role, label]) => `<option value="${esc(role)}">${esc(label)}</option>`).join('')}</select></div>` : '<small class="muted">Les fichiers choisis sont envoyés à l’enregistrement.</small>'}
        </div>`;
    }
    function bindMediaEditor(root) {
        const box = root.querySelector('.h-media-editor');
        if (!box) return;
        const type = box.dataset.hMediaType, id = Number(box.dataset.hMediaId);
        // E4 : chaque zone de fichiers accepte aussi qu'on y glisse (ou colle) des fichiers ; ils partent à l'enregistrement
        box.querySelectorAll('[data-h-upload-role]').forEach(input => {
            const zone = input.closest('.h-media-role'); if (!zone || !window.LCNDA_UI?.bindFileDrop) return;
            if (!zone.querySelector('.h-media-drophint')) zone.insertAdjacentHTML('beforeend', '<small class="muted h-media-drophint">📁 ou glisse les fichiers ici, ou colle-les (⌘V) : ils entrent dans les médias à l’enregistrement.</small>');
            window.LCNDA_UI.bindFileDrop(zone, files => {
                const dt = new DataTransfer(), seen = new Set();
                [...(input.files || []), ...files].forEach(f => { const k = f.name + '|' + f.size; if (!seen.has(k)) { seen.add(k); dt.items.add(f); } });
                input.files = dt.files; input.dispatchEvent(new Event('change', {bubbles: true}));
                toast(i18n('{a} : {b} à l’enregistrement.', {a: A().plural(files.length, 'fichier ajouté', 'fichiers ajoutés'), b: A().plural(dt.files.length, 'fichier partira', 'fichiers partiront')}));
            }, {accept: input.getAttribute('accept') || ''});
        });
        box.addEventListener('click', async event => {
            const rm = event.target.closest('[data-h-media-remove]');
            if (rm && await A().confirmBox('Il reste dans les médias de l’application.', {title: 'Retirer ce fichier de la fiche ?', okLabel: 'Retirer'})) {
                try { await api('remove_collection_media', {}, {method: 'POST', body: {collection_type: type, collection_id: id, media_id: rm.dataset.hMediaRemove}}); rm.parentElement.remove(); }
                catch (error) { toast(error.message, 'error'); }
            }
        });
        // « Lier un média déjà dans l'application » : la fenêtre unique des médias (champ mediaField)
        box.addEventListener('picker-change', async event => {
            const it = event.detail.item, field = event.target.closest('[data-media-field], .pk');
            if (!it?.id || !field) return;
            try {
                await api('link_collection_media', {}, {method: 'POST', body: {collection_type: type, collection_id: id, media_id: it.id, role: box.querySelector('[data-h-media-link-role]').value}});
                toast(i18n('« {name} » lié. Il apparaîtra après l’enregistrement.', {name: it.title}));
                if (field.matches('[data-media-field]')) window.LCNDA_PICKER.mediaSet(field, null); else PK().pickerSet(field, null);
            } catch (error) { toast(error.message, 'error'); }
        });
    }
    async function uploadMediaEditor(root, type, id) {
        let count = 0;
        for (const input of root.querySelectorAll('[data-h-upload-role]')) {
            if (input.files?.length) count += await uploadFiles(type, id, input.files, input.dataset.hUploadRole);
        }
        return count;
    }

    /** Champ « lieu » : le menu de choix unique (sorte place). Pour les outils qui l'utilisent, rien ne change :
     *  le formulaire reçoit le texte du lieu sous `name` (« Tulle, Corrèze, France ») et ses coordonnées sous
     *  `name_lat` / `name_lon` ; le tout est dans un `.h-place`, la case texte porte `data-h-place`.
     *  Un texte sans lieu de la base reste possible (« ✎ Garder le texte ») : il sera cherché à l'enregistrement, comme avant. */
    function placeField(name, value, lat, lon, placeholder = '') {
        const text = String(value ?? '').trim(), placed = lat != null && lat !== '';
        // valeur déjà enregistrée : on n'a que son texte, on le montre en pastille
        const cur = text ? {kind: 'place', id: null, ref: 'texte', title: text, name: text, short: placed ? 'sur la carte' : '', group: placed ? 'base' : 'fr'} : null;
        return `<span class="h-place h-place-menu"><input type="hidden" name="${esc(name)}" value="${esc(text)}" data-h-place="${esc(name)}"><input type="hidden" name="${esc(name)}_lat" value="${esc(lat ?? '')}"><input type="hidden" name="${esc(name)}_lon" value="${esc(lon ?? '')}">${pfLocal({name: name + '__lieu', kind: 'place', value: cur, allowFree: true})}</span>`;
    }
    const placeCountry = c => { c = String(c || '').trim(); return c.length > 3 && c === c.toUpperCase() ? c.charAt(0) + c.slice(1).toLowerCase() : c; }; // « FRANCE » → « France »
    /** Texte et coordonnées d'un lieu choisi dans le menu (les items de picker_search n'ont pas de coordonnées). */
    async function placeTextAndCoords(it) {
        const name = String(it.name || it.title || '').replace(/\s*\(.*\)$/, '').trim(), sub = it.county || it.state_name || '';
        const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        try { // même texte qu'avant (« Ville, Département, Pays ») et coordonnées, par la recherche des lieux
            const rows = (await api('heritage_place_search', {q: name})).places || [];
            const hit = rows.find(p => fold(p.label).startsWith(fold(name + ', ' + sub + ',')) || (sub === '' && fold(p.label).startsWith(fold(name + ',')))) || (sub ? null : rows.find(p => fold(p.label.split(',')[0]) === fold(name)));
            if (hit) return {text: hit.label, lat: hit.lat, lon: hit.lon};
        } catch (_) {}
        let row = null; // sinon : la fiche du lieu, par son numéro
        try { row = (await api('place_monograph', {place_id: it.id, show_events: 0, show_digests: 0, show_battues: 0, show_cemetery: 0})).place; } catch (_) {}
        const text = [name, sub || row?.county || row?.state || '', placeCountry(row?.country)].filter(Boolean).join(', ');
        return {text, lat: row?.latitude ?? '', lon: row?.longitude ?? ''};
    }
    document.addEventListener('picker-change', async event => {
        const field = event.target.closest?.('.pk'), wrap = field?.parentElement;
        if (!wrap?.classList.contains('h-place-menu')) return;
        const it = event.detail.item, input = wrap.querySelector('[data-h-place]'), n = input.name;
        const seq = wrap._hSeq = (wrap._hSeq || 0) + 1;
        let v = {text: '', lat: '', lon: ''};
        if (it?.free) v.text = it.title;
        else if (it?.id) v = await placeTextAndCoords(it);
        if (seq !== wrap._hSeq) return; // un autre choix entre-temps
        input.value = v.text;
        wrap.querySelector(`[name="${n}_lat"]`).value = v.lat ?? '';
        wrap.querySelector(`[name="${n}_lon"]`).value = v.lon ?? '';
        input.dispatchEvent(new Event('input', {bubbles: true}));
        input.dispatchEvent(new Event('change', {bubbles: true}));
    });
    // le composant envoie aussi « change » sur son champ caché (sans nom) : inutile ici, le vrai « change » part une fois le texte rempli
    document.addEventListener('change', event => { if (event.target.matches?.('.h-place-menu > .pk > input[type=hidden]')) event.stopPropagation(); }, true);
    // un menu de choix posé dans un <label> (« <label>Port de départ${placeField(…)}</label> ») : un clic dans sa liste ou sur ses
    // boutons ne doit pas « activer » le label (sinon le clic repart dans la case de saisie et le choix est perdu)
    document.addEventListener('click', event => { const t = event.target; if (t.closest?.('label .pk') && !t.matches('input, textarea, select')) event.preventDefault(); });
    // ↗ Lieu / 🗺 sur une valeur ancienne (texte seul) : pas encore de lieu de la base derrière
    document.addEventListener('picker-open', event => { if (event.target.closest?.('.h-place-menu') && !event.detail.id) { event.preventDefault(); toast('Ce lieu est écrit en texte : choisis-le dans la liste pour le relier à un lieu de ta base.'); } });

    /** Fenêtre de saisie (même allure que les autres fenêtres de l'application). */
    function openDialog({eyebrow = '', title = '', body = '', wide = false, submitLabel = null, onSubmit, onDelete, onOpen, labels = null, closeLabel = ''}) {
        // K3 : « Créer le … » pour une chose nouvelle (titre « Nouveau… »), « Enregistrer » pour une chose qui existe
        if (submitLabel == null) submitLabel = window.LCNDA_UI?.createLabel?.(title) || 'Enregistrer';
        // K3 : une fenêtre qui ne fait que montrer (bouton « Fermer » ou « Annuler » seul) : « Fermer » seul, à droite, pas « Annuler » + « Fermer »
        const onlyClose = !!onSubmit && /^(Fermer|Annuler)$/.test(String(submitLabel).trim());
        const dialog = document.createElement('dialog');
        dialog.className = `modal h-modal${wide ? ' h-modal-wide' : ''}`;
        dialog.innerHTML = `<form method="dialog" class="h-dialog-form"><div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button class="icon-button" value="cancel" type="button" data-h-close aria-label="Fermer">×</button></div>
            <div class="h-dialog-body">${body}${labels ? LP(labels[0], labels[1]) : ''}</div>
            <div class="modal-actions">${onDelete ? '<button type="button" class="button secondary danger" data-h-delete>Supprimer</button>' : ''}<span class="spacer"></span>${onlyClose ? '<button type="submit" class="button secondary">Fermer</button>' : `<button type="button" class="button secondary" data-h-close>${esc(closeLabel || (onSubmit ? 'Annuler' : 'Fermer'))}</button>${onSubmit ? `<button type="submit" class="button">${esc(submitLabel)}</button>` : ''}`}</div></form>`;
        document.body.appendChild(dialog);
        const form = dialog.querySelector('form');
        dialog.addEventListener('close', () => dialog.remove());
        dialog.querySelectorAll('[data-h-close]').forEach(b => b.addEventListener('click', () => dialog.close()));
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const button = form.querySelector('[type=submit]');
            if (button) button.disabled = true;
            const w0 = A().writeSeq?.();
            try {
                const ok = await onSubmit(form) !== false && !form.querySelector('.is-invalid'), w1 = A().writeSeq?.();
                // un enregistrement a échoué et aucun n'a réussi (le message l'a déjà dit) : la fenêtre reste ouverte avec ce qui est tapé
                if (ok && !(w0 && w1.fail !== w0.fail && w1.ok === w0.ok)) dialog.close();
            }
            catch (error) { if (!error.vu && !window.LCNDA_UI?.showFormError?.(error, form)) toast(error.message, 'error'); } // K1 : sous le champ s'il y en a un (vu : la fenêtre du diagnostic d'un export l'a déjà dit)
            finally { if (button) button.disabled = false; }
        });
        dialog.querySelector('[data-h-delete]')?.addEventListener('click', async () => {
            try { if (await onDelete() !== false) dialog.close(); } catch (error) { toast(error.message, 'error'); }
        });
        A().bindCollectionPersonFields?.(dialog); // anciens champs encore passés par d'autres outils
        bindMediaEditor(dialog);
        onOpen?.(dialog);
        dialog.showModal();
        return dialog;
    }
    const values = form => A().formObject(form);
    const coord = (v, name) => v[`${name}_lat`] !== undefined && v[`${name}_lat`] !== '' ? Number(v[`${name}_lat`]) : null;

    /** Après une modification : la fiche ouverte, ou la liste ouverte, est redessinée. */
    async function refreshView() {
        const st = S();
        if (st.module === 'personnes' && st.currentPersonId) { await A().selectPerson(st.currentPersonId, false); return; }
        if (st.module === 'listes') { await A().renderList(); return; }
        if (st.module === 'dashboard') A().setModule('dashboard', false);
    }

    /* ─── Petite carte (fond de carte de l'application, points et trajets) ──── */

    const R = Math.PI / 180;
    /** Points d'un grand cercle (la route d'un navire « à travers l'océan ») entre deux positions. */
    function greatCircle([lat1, lon1], [lat2, lon2], steps = 48) {
        const p1 = lat1 * R, l1 = lon1 * R, p2 = lat2 * R, l2 = lon2 * R;
        const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
        if (!d) return [[lat1, lon1], [lat2, lon2]];
        const out = [];
        for (let i = 0; i <= steps; i++) {
            const f = i / steps, a = Math.sin((1 - f) * d) / Math.sin(d), b = Math.sin(f * d) / Math.sin(d);
            const x = a * Math.cos(p1) * Math.cos(l1) + b * Math.cos(p2) * Math.cos(l2);
            const y = a * Math.cos(p1) * Math.sin(l1) + b * Math.cos(p2) * Math.sin(l2);
            const z = a * Math.sin(p1) + b * Math.sin(p2);
            out.push([Math.atan2(z, Math.sqrt(x * x + y * y)) / R, Math.atan2(y, x) / R]);
        }
        return out;
    }
    /**
     * Carte : points {lat, lon, label, color, n} et trajets {coords:[[lat,lon]…], color, dashed, ocean}.
     * Les trajets « ocean » suivent le grand cercle. Écrite fixe ici, puis réveillée par heritage-mini-carte.js (zoom, déplacement,
     * points regroupés, ◐ noir et blanc) ; options : view {lat, lon, zoom}, circles [{lat, lon, km}], cluster, interactive (false = sans gestes).
     */
    function miniMap(points = [], paths = [], {height = 360, emptyText = 'Rien à placer sur la carte (lieux sans coordonnées).', view = null, circles = [], cluster, interactive, bg: bgOpt = '', nb, compare} = {}) { // bg : un fond imposé (ex. « offline » en consultation) ; nb: true → toujours ◐ noir et blanc, sans tuile (rien ne part sur Internet)
        const app = A();
        // En mer : le trajet qui ne passe que par la mer (sea-route.js) ; en attendant sa carte, le grand cercle
        const seaPath = p => window.LCNDA_SEA?.route(p.coords, p.year) || p.coords.slice(1).reduce((acc, c, i) => acc.concat(greatCircle(p.coords[i], c).slice(i ? 1 : 0)), []);
        // Carte terre / mer pas encore chargée : cette carte se redessine d'elle-même dès qu'elle l'est
        const mapId = paths.some(p => p.ocean) && window.LCNDA_SEA && !window.LCNDA_SEA.ready() ? 'h-map-' + Math.random().toString(36).slice(2, 9) : '';
        if (mapId) window.LCNDA_SEA.onReady(() => { const el = document.getElementById(mapId); if (el) el.outerHTML = miniMap(points, paths, {height, emptyText, view, circles, cluster, interactive, bg: bgOpt, nb, compare}); });
        const drawn = paths.map(p => ({...p, coords: p.ocean ? seaPath(p) : p.coords}))
            .filter(p => p.coords.length > 1);
        const all = [...points.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon)).map(p => [p.lat, p.lon]), ...drawn.flatMap(p => p.coords)];
        // 🧩 ce qui manque à la carte (docs/design/connexions-besoins.html) : au lieu de se taire, elle propose de placer les lieux
        if (!all.length) return `<div class="person-map-stage person-map-empty h-map-empty">${empty(emptyText, ext.lieuxAPlacer && !document.body.classList.contains('is-kiosk') ? {action: {label: i18n('📍 Placer les lieux sans position…'), attrs: 'data-lap-open=""'}} : undefined)}</div>`;
        const width = 1000, pad = 90;
        let zoom = 2;
        for (let z = 13; z >= 1; z--) {
            const xs = all.map(c => app.lngToX(c[1], z)), ys = all.map(c => app.latToY(c[0], z));
            if (Math.max(...xs) - Math.min(...xs) <= width - pad * 2 && Math.max(...ys) - Math.min(...ys) <= height - pad * 2) { zoom = z; break; }
        }
        if (all.length === 1) zoom = Math.min(zoom, 10);
        const xs = all.map(c => app.lngToX(c[1], zoom)), ys = all.map(c => app.latToY(c[0], zoom));
        const left = (Math.min(...xs) + Math.max(...xs)) / 2 - width / 2, top = (Math.min(...ys) + Math.max(...ys)) / 2 - height / 2;
        const bg = nb === true ? 'grid' : (bgOpt || designBg()), world = 2 ** zoom;
        let tiles = '';
        if (bg !== 'grid') {
            for (let tx = Math.floor(left / 256); tx <= Math.ceil((left + width) / 256); tx++) {
                for (let ty = Math.floor(top / 256); ty <= Math.ceil((top + height) / 256); ty++) {
                    if (ty < 0 || ty >= world) continue;
                    tiles += `<img class="person-map-tile" draggable="false" referrerpolicy="no-referrer" src="${app.mapTileUrl(bg, zoom, ((tx % world) + world) % world, ty)}" style="left:${(tx * 256 - left) / width * 100}%;top:${(ty * 256 - top) / height * 100}%;width:${256 / width * 100}%;height:${256 / height * 100}%" alt="">`;
                }
            }
        }
        const px = c => [app.lngToX(c[1], zoom) - left, app.latToY(c[0], zoom) - top];
        const lines = drawn.map(p => `<polyline points="${p.coords.map(c => px(c).map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${esc(p.color || '#0066cc')}" stroke-width="${p.width || 3}" ${p.dashed ? `stroke-dasharray="${typeof p.dashed === 'string' && /^[\d. ]{1,20}$/.test(p.dashed) ? p.dashed : '8 6'}"` : ''} stroke-linecap="round" stroke-linejoin="round" opacity="${Number.isFinite(p.opacity) ? Math.max(0, Math.min(1, p.opacity)) : '.9'}"/>`).join('');
        const marks = points.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon)).map(p => {
            const [x, y] = px([p.lat, p.lon]);
            // (au besoin : r, stroke, sw, dash, ink (couleur du texte n), key → data-mm-key, cls : ex. les stations blanches cerclées de noir d'un plan de métro)
            return `<g class="h-map-point${p.cls ? ' ' + esc(p.cls) : ''}"${p.key ? ` data-mm-key="${esc(p.key)}"` : ''} transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><title>${esc(p.label || '')}</title><circle r="${Number(p.r) > 0 ? Number(p.r) : p.n ? 11 : 7}" fill="${esc(p.color || '#0066cc')}" stroke="${esc(p.stroke || '#fff')}" stroke-width="${Number.isFinite(p.sw) ? p.sw : 2}"${p.dash ? ' stroke-dasharray="3 2"' : ''}/>${p.n ? `<text text-anchor="middle" dy="4" font-size="11" font-weight="700" fill="${esc(p.ink || '#fff')}">${esc(p.n)}</text>` : ''}${p.showLabel ? `<text x="12" y="-10" font-size="13" font-weight="700" class="h-map-label">${esc(p.label || '')}</text>` : ''}</g>`;
        }).join('');
        // 🗺 zoom, déplacement, regroupement, ◐ noir et blanc : la carte est « réveillée » par heritage-mini-carte.js dès qu'elle est dans la page
        const mm = ext.miniMapEngine ? ext.miniMapEngine.register({points, paths: drawn, bg, view, circles, cluster, interactive, ...(nb === true ? {nb: true, draw: false} : {}),
            ...(compare === false ? {compare: false} : compare ? {compareKind: compare.kind, compareTitle: compare.title, compareNote: compare.note, compareFondOnly: !!compare.fondOnly} : {})}) : ''; // ⊞ Comparer (heritage-cartes-comparer.js) : la sorte de carte, son titre, ce qui peut changer
        return `<div class="person-map-stage h-map map-bg-${esc(bg)}"${mapId ? ` id="${mapId}"` : ''}${mm ? ` data-mm="${mm}"` : ''} style="aspect-ratio:${width}/${height}" role="img" aria-label="${i18n('Carte')}">${tiles}<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${lines}${marks}</svg></div>`;
    }
    /* ─── Blocs spéciaux de la fiche : cochés fiche par fiche, ou sur toutes les fiches (Apparence) ─── */
    const FLAG_BLOCKS = [['show_voyage_block', '🚢 Départs / émigration'], ['show_placement_block', '👶 Enfant placé'], ['show_heraldry_block', '🛡️ Noblesse / blason'], ['show_poilu_block', '🎖️ Poilu 14-18'], ['show_resistance_block', '✊ Résistant'], ['show_voter_block', '🗳️ Cartes d’électeur'], ['show_language_block', '🗣️ Langues']];
    function flagSettings() {
        let v = {};
        try { v = JSON.parse(localStorage.getItem('genealogie-heritage-flags') || '{}') || {}; } catch (_) {}
        const keys = FLAG_BLOCKS.map(f => f[0]);
        const order = [...(Array.isArray(v.order) ? v.order.filter(k => keys.includes(k)) : []), ...keys.filter(k => !(v.order || []).includes(k))];
        return {always: Array.isArray(v.always) ? v.always : [], hidden: Array.isArray(v.hidden) ? v.hidden : [], order};
    }
    ext.flagSettings = flagSettings;
    /** Le bloc s'affiche-t-il sur cette fiche ? (masqué dans Apparence → jamais ; « toutes les fiches » → toujours) */
    function flagShown(person, key) {
        const s = flagSettings();
        if (s.hidden.includes(key)) return false;
        return s.always.includes(key) || Number(person?.[key]) === 1;
    }
    ext.flagShown = flagShown;
    /** Fenêtre IDENTITÉ : ordre des cases, cases masquées, et mention « sur toutes les fiches ». */
    function applyFlagSettings() {
        const box = document.querySelector('#person-form .person-heritage-flags');
        if (!box) return;
        const s = flagSettings();
        s.order.forEach(key => {
            const label = box.querySelector(`[name="${key}"]`)?.closest('label');
            if (!label) return;
            box.appendChild(label);
            label.hidden = s.hidden.includes(key);
            const input = label.querySelector('input');
            input.style.display = s.always.includes(key) ? 'none' : '';
            let note = label.querySelector('.h-flag-always');
            if (s.always.includes(key) && !note) { note = document.createElement('em'); note.className = 'h-flag-always'; note.textContent = ' — affiché sur toutes les fiches (réglé dans les Réglages)'; label.insertBefore(note, label.querySelector('small')); }
            if (!s.always.includes(key)) note?.remove();
        });
        box.hidden = false; // « Hors de ma généalogie » et le bloc militaire y sont toujours
    }
    ext.applyFlagSettings = applyFlagSettings;
    setTimeout(applyFlagSettings, 0);
    ext.designPanels = ext.designPanels || [];
    ext.afterDesign = ext.afterDesign || [];
    ext.designPanels.push(() => {
        const s = flagSettings();
        return `<section class="person-block-config" id="h-flag-config"><header><span class="eyebrow">FICHES PERSONNES</span><h3>Blocs à afficher sur demande</h3><p>Départs, Enfant placé, Blason, Poilu, Langues : d’habitude, on coche la case sur chaque fiche (IDENTITÉ → Modifier la personne). Coche « Sur toutes les fiches » pour qu’un bloc s’affiche partout sans rien cocher. Décoche « Proposé » pour le masquer complètement. Les flèches changent l’ordre des cases.</p></header>
            <table class="data-table h-flag-table"><thead><tr><th>Ordre</th><th>Bloc</th><th>Proposé</th><th>Sur toutes les fiches</th></tr></thead><tbody>${s.order.map((key, i) => { const label = FLAG_BLOCKS.find(f => f[0] === key)[1]; return `<tr><td><button type="button" class="icon-button" data-h-flag-move="${key}" data-dir="-1" ${i ? '' : 'disabled'} aria-label="Monter">↑</button><button type="button" class="icon-button" data-h-flag-move="${key}" data-dir="1" ${i < s.order.length - 1 ? '' : 'disabled'} aria-label="Descendre">↓</button></td><td>${esc(label)}</td><td><input type="checkbox" data-h-flag-offered="${key}" ${s.hidden.includes(key) ? '' : 'checked'}></td><td><input type="checkbox" data-h-flag-always="${key}" ${s.always.includes(key) ? 'checked' : ''} ${s.hidden.includes(key) ? 'disabled' : ''}></td></tr>`; }).join('')}</tbody></table></section>`;
    });
    ext.afterDesign.push(() => {
        const box = document.getElementById('h-flag-config');
        if (!box) return;
        const save = s => { localStorage.setItem('genealogie-heritage-flags', JSON.stringify(s)); applyFlagSettings(); const fresh = document.createElement('div'); fresh.innerHTML = ext.designPanels.find(fn => fn.toString().includes('h-flag-config'))(); box.replaceWith(fresh.firstElementChild); ext.afterDesign.forEach(fn => { if (fn.toString().includes('h-flag-config')) fn(); }); toast('Réglage enregistré.'); };
        box.addEventListener('click', event => {
            const b = event.target.closest('[data-h-flag-move]');
            if (!b) return;
            const s = flagSettings(), i = s.order.indexOf(b.dataset.hFlagMove), j = i + Number(b.dataset.dir);
            if (j < 0 || j >= s.order.length) return;
            [s.order[i], s.order[j]] = [s.order[j], s.order[i]];
            save(s);
        });
        box.addEventListener('change', event => {
            const s = flagSettings(), t = event.target;
            if (t.dataset.hFlagOffered) { const k = t.dataset.hFlagOffered; s.hidden = t.checked ? s.hidden.filter(x => x !== k) : [...new Set([...s.hidden, k])]; if (!t.checked) s.always = s.always.filter(x => x !== k); }
            if (t.dataset.hFlagAlways) { const k = t.dataset.hFlagAlways; s.always = t.checked ? [...new Set([...s.always, k])] : s.always.filter(x => x !== k); }
            save(s);
        });
    });

    /** Crayon + poubelle, comme dans le bloc Événements. */
    const tools = (editAttr, deleteAttr, what) => `<span class="inline-actions h-tools">${A().actionButton('edit', i18n('Modifier {element}', {element: i18n(what)}), editAttr)}${A().actionButton('delete', i18n('Supprimer {element}', {element: i18n(what)}), deleteAttr)}</span>`;
    /** 🖼️ Choisir une image de l'app (le même choix partout : retouche, transcription d'actes, signatures…) : les images tout de suite,
     *  en vignettes ; recherche par titre, cote, date, nom du fichier ou personne rattachée ; filtres ; ou une image de l'ordinateur.
     *  Renvoie {id, filename, title, transcription…} ou null. */
    /** Petites règles pour les cartes de pickImage (au style du menu de choix ; heritage.css n'est pas touché ici). */
    function pickMenuCss() {
        if (document.getElementById('h-pick-menu-css')) return;
        const st = document.createElement('style'); st.id = 'h-pick-menu-css';
        st.textContent = `.h-pick-q{flex:1;min-width:220px;margin:4px 0}.h-pk-solo .pk-list{position:static}.h-media-link{flex-wrap:wrap;align-items:flex-start}.h-media-link>.pk-lab{flex-basis:100%;margin:0}.h-media-link>.pk{flex:1 1 260px}.h-rt-pick .h-pick-head{margin-top:8px;border:0;padding:4px 0}
.h-rt-pick .pk-card{border:2px solid #e3e5ea;border-radius:0;gap:3px}.h-rt-pick .pk-card:hover{border-color:#111}.h-rt-pick .pk-card.on{border-color:#055dff;background:#eaf1ff;box-shadow:inset 0 -4px 0 #055dff}
.h-rt-pick .pk-card img{border-radius:0}.h-rt-pick .pk-card .pk-name{font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.h-rt-pick .pk-card .pk-meta{font-size:11.5px;margin:0}
.h-rt-pick .pk-card mark{background:#fff1a8;color:inherit;padding:0}.h-rt-pick .pk-card .h-pick-badge{position:absolute;top:10px;left:10px;max-width:none}
:root[data-theme="dark"] .h-rt-pick .pk-card{border-color:#3a3a3a}:root[data-theme="dark"] .h-rt-pick .pk-card:hover{border-color:#ddd}:root[data-theme="dark"] .h-rt-pick .pk-card.on{border-color:#4d9fff;background:#16263d;box-shadow:inset 0 -4px 0 #4d9fff}:root[data-theme="dark"] .h-rt-pick .pk-card mark{background:#6b5a00}`;
        document.head.appendChild(st);
    }
    /** 🖼️ Choisir une image de l'app : la fenêtre unique (app-media-picker.js, maquette docs/design/choix-image.html).
     *  Même promesse qu'avant pour les outils : {id, filename, thumbnail, title, transcription, has_tr, imported…} ou null.
     *  filters : les filtres « transcrites / signature repérée » en plus ; filter : celui qui est mis d'office. */
    async function pickImage({eyebrow = 'MÉDIAS', title = 'Choisir une image', intro = '', filter = '', filters = true, allowImport = true, extra = '', person = null} = {}) {
        const P = window.LCNDA_PICKER;
        if (!P?.openMediaPicker) { toast('La fenêtre des images n’est pas encore prête. Réessaie dans un instant.', 'error'); return null; }
        const it = await P.openMediaPicker({types: ['image'], eyebrow, title, intro, allowImport, flags: !!filters, flag: filter, extra, person});
        if (!it) return null;
        // la transcription n'est pas dans la liste (trop longue) : relue pour l'image choisie
        const [full] = await P.loadMedia([it.id], true).catch(() => []);
        return {...it, ...(full || {}), thumbnail: (full || it).thumbnail || it.filename, transcription: full?.transcription || '', imported: !!it.imported};
    }
    /** ce qu'un import a laissé de côté : une petite fenêtre qu'on lit sans se presser (rien à dire : rien ne s'ouvre) */
    ext.warnings = list => { const L = (list || []).filter(Boolean); if (L.length) openDialog({title: i18n('À savoir'), submitLabel: i18n('Fermer'), onSubmit: () => true, body: `<ul class="h-warnings">${L.map(w => `<li>⚠️ ${esc(i18n(w))}</li>`).join('')}</ul>`}); };
    setTimeout(() => { ext.miniMap = miniMap; ext.uploadFiles = uploadFiles; ext.openDialog = openDialog; ext.tools = tools; ext.refreshView = refreshView; ext.mediaEditorHtml = mediaEditorHtml; ext.bindMediaEditor = bindMediaEditor; ext.uploadMediaEditor = uploadMediaEditor; ext.placeField = placeField; ext.thumbs = thumbs; ext.pickImage = pickImage; ext.pickMenuCss = pickMenuCss; ext.placeCoords = placeTextAndCoords; pickMenuCss(); }, 0);
    const finite = v => v !== null && v !== '' && v !== undefined && Number.isFinite(Number(v));

    /* ═══════════════════════ 🚢 DÉPARTS : VOYAGES ET ÉMIGRATION ═══════════════════════ */

    const voyageTitle = v => [v.departure_date || (v.departure_year ? String(v.departure_year) : ''), [v.departure_port, v.arrival_port || v.destination].filter(Boolean).map(t => String(t).split(',')[0].trim()).join(' → ')].filter(Boolean).join(' — ') || 'Voyage';
    function voyagePaths(rows) {
        const points = [], paths = [];
        rows.forEach((v, i) => {
            const color = ['#0066cc', '#cc4700', '#7a47db', '#00a37a', '#cc0014', '#a07a00'][i % 6];
            const route = (v.route || []).filter(r => finite(r.lat) && finite(r.lon));
            if (!route.length && finite(v.dep_lat) && finite(v.dest_lat)) route.push({lat: +v.dep_lat, lon: +v.dep_lon, label: v.departure_port, kind: 'depart'}, {lat: +v.dest_lat, lon: +v.dest_lon, label: v.arrival_port || v.destination, kind: 'arrivee'});
            const sea = route.filter(r => r.kind !== 'destination'), land = route.filter((r, k) => r.kind === 'destination' || route[k + 1]?.kind === 'destination');
            if (sea.length > 1) paths.push({coords: sea.map(r => [+r.lat, +r.lon]), color, ocean: true, year: Number(v.departure_year) || Number(String(v.departure_date || '').match(/\d{4}/)?.[0]) || 0});
            if (land.length > 1) paths.push({coords: land.map(r => [+r.lat, +r.lon]), color, dashed: true});
            route.forEach(r => points.push({lat: +r.lat, lon: +r.lon, label: `${r.label}${v.person_name ? ' — ' + v.person_name : ''}`, color, showLabel: rows.length < 4}));
        });
        return miniMap(points, paths, {emptyText: 'Choisis le port de départ et la destination dans les suggestions pour voir le trajet.'});
    }
    function voyageCardHtml(v, {withPerson = false, editable = true} = {}) {
        const media = v.media || [];
        const byRole = role => media.filter(m => (m.role || '') === role);
        const photos = media.filter(m => !['passagers', 'papiers', 'naturalisation'].includes(m.role || ''));
        const row = (label, value) => value ? `<div class="data-row"><dt>${esc(label)}</dt><dd>${nl(value)}</dd></div>` : '';
        return `<article class="h-record h-voyage"><header><div>${withPerson ? `<div>${personLink(v.person_id, v.person_name)}</div>` : ''}<strong>🚢 ${esc(voyageTitle(v))}</strong>${LC(v.labels)}${v.ship_name ? `<span class="h-ship">${i18n('à bord du navire <em>{name}</em>',{name:esc(v.ship_name)})}</span>` : ''}</div>${editable ? tools(`data-h-voyage-edit="${v.id}" data-h-voyage-person="${v.person_id}"`, `data-h-voyage-delete="${v.id}"`, 'ce voyage') : ''}</header>
            <dl class="data-list">${row('Départ', [v.departure_date, v.departure_port].filter(Boolean).join(' · '))}${row('Escales', v.stopovers)}${row('Arrivée', [v.arrival_date, v.arrival_port].filter(Boolean).join(' · '))}${row('Destination', v.destination)}${row(SENS('Motif', 'reason'), v.reason)}
            ${v.companion_people?.length || v.companions ? `<div class="data-row"><dt>Partis ensemble</dt><dd>${[personLink(v.person_id, v.person_name), ...(v.companion_people || []).map(c => personLink(c.person.id, A().personName(c.person), c.relation))].join(', ')}${v.companions ? `<br><small>${nl(v.companions)}</small>` : ''}</dd></div>` : ''}</dl>
            ${v.passenger_list_ref || v.passenger_list_url || v.passenger_list_text || byRole('passagers').length ? `<details class="h-section" open><summary>Liste de passagers</summary>${v.passenger_list_ref ? `<p><strong>Référence :</strong> ${esc(v.passenger_list_ref)}</p>` : ''}${v.passenger_list_url ? `<p><a href="${esc(v.passenger_list_url)}" target="_blank" rel="noopener noreferrer">Voir la liste en ligne ↗</a></p>` : ''}${thumbs('voyage-pass-' + v.id, byRole('passagers'))}${v.passenger_list_text ? `<p class="h-transcription">${nl(v.passenger_list_text)}</p>` : ''}</details>` : ''}
            ${(() => { const naturalized = [{name: v.person_name, id: v.person_id, date: v.naturalization_date, place: v.naturalization_place, text: v.naturalization_text}, ...(v.companion_people || []).map(c => ({name: A().personName(c.person), id: c.person.id, date: c.naturalization_date, place: c.naturalization_place, text: c.naturalization_text}))].filter(n => n.date || n.place || n.text);
                return naturalized.length || byRole('naturalisation').length ? `<details class="h-section" open><summary>Naturalisation à l’arrivée</summary>${naturalized.map(n => `<p>${(v.companion_people || []).length ? `<strong>${personLink(n.id, n.name)}</strong> : ` : ''}${esc([n.date, n.place].filter(Boolean).join(' · '))}${n.text ? `<br><small>${nl(n.text)}</small>` : ''}</p>`).join('')}${thumbs('voyage-nat-' + v.id, byRole('naturalisation'))}</details>` : ''; })()}
            ${v.papers_text || byRole('papiers').length ? `<details class="h-section"><summary>Papiers d’émigration</summary>${thumbs('voyage-pap-' + v.id, byRole('papiers'))}${v.papers_text ? `<p class="h-transcription">${nl(v.papers_text)}</p>` : ''}</details>` : ''}
            ${photos.length ? `<div class="h-section"><h5>Photos</h5>${thumbs('voyage-photo-' + v.id, photos)}</div>` : ''}
            ${v.notes ? `<p class="muted">${nl(v.notes)}</p>` : ''}</article>`;
    }
    ext.personBlocks.voyages = (index, detail, {editOnly}) => {
        const p = detail.person;
        if (!flagShown(p, 'show_voyage_block')) return '';
        const rows = detail.heritage?.voyages || [];
        const body = rows.length ? `<div class="h-voyage-layout"><div class="h-records">${rows.map(v => voyageCardHtml(v, {editable: !Number(p.is_locked)})).join('')}</div><div class="h-voyage-map">${voyagePaths(rows)}<small class="muted">Trajet en mer tracé au plus court en ne passant que par la mer (détroits ; canaux de Suez, Kiel et Panama seulement après leur ouverture) ; en pointillés, le trajet à terre jusqu’à la destination.</small></div></div>`
            : empty('Aucun voyage pour l’instant', {icon: '🚢', hint: 'Ajoute le départ : date, port, navire, destination, liste de passagers, naturalisation…', action: editOnly('x') ? {label: '＋ Voyage', attrs: `data-h-voyage-edit="0" data-h-voyage-person="${p.id}"`} : null});
        return card(index, 'Départs / émigration', rows.length || '', body, 'span-12', (ext.sourcesOuvertes2?.blockButtons?.('voyage', p.id, editOnly) || '') + editOnly(`<button type="button" class="button small secondary" data-h-voyage-edit="0" data-h-voyage-person="${p.id}">＋ Voyage</button>`));
    };
    // Champs préfixés « c_ » : ne pas se mélanger avec la naturalisation de la personne principale
    function companionRow(c = {}) {
        return `<div class="transfer-row h-companion-row">${personPick('c_person_id', c.person)}<input name="c_relation" value="${esc(c.relation || '')}" placeholder="Lien (épouse, fils…)">
            <input name="c_naturalization_date" data-ui-date value="${esc(c.naturalization_date || '')}" placeholder="Naturalisé·e le…"><input name="c_naturalization_place" value="${esc(c.naturalization_place || '')}" placeholder="Lieu / tribunal"><input name="c_naturalization_text" value="${esc(c.naturalization_text || '')}" placeholder="Détails"><button type="button" class="button small secondary" data-h-row-remove aria-label="Retirer">✕</button></div>`;
    }
    async function openVoyageDialog(id, personId) {
        let v = {person_id: personId, media: []};
        if (id) { const data = await api('voyages', {person_id: personId}); v = (data.voyages || []).find(r => Number(r.id) === Number(id)) || v; }
        const f = k => esc(v[k] || '');
        openDialog({
            eyebrow: SENS('DÉPART', 'departure'), title: id ? 'Modifier le voyage' : 'Nouveau voyage', wide: true, labels: ['voyage', v.labels],
            body: `<div class="form-grid">${!id && !personId ? `<div class="span-2"><span class="pk-lab">Pour qui ?</span>${personPick('h_for_person', null, {placeholder: 'Qui part ? Nom, prénom…'})}</div>` : ''}
                <label>Date de départ<input name="departure_date" data-ui-date value="${f('departure_date')}" placeholder="12 mai 1885"></label>
                <label>Port de départ${placeField('departure_port', v.departure_port, v.dep_lat, v.dep_lon, 'Le Havre, Bordeaux, Marseille…')}</label>
                <label>Nom du navire<input name="ship_name" value="${f('ship_name')}" placeholder="La Bretagne"></label>
                <label>${SENS('Motif', 'reason')}<input name="reason" value="${f('reason')}" placeholder="Travail, famille, service militaire…"></label>
                <label>Escales <small>(une par ligne)</small><textarea name="stopovers" rows="2" placeholder="Liverpool">${f('stopovers')}</textarea></label>
                <label>Partis avec (texte libre, si pas de fiche)<textarea name="companions" rows="2" placeholder="Deux cousins du village">${f('companions')}</textarea></label>
                <label>Date d’arrivée<input name="arrival_date" data-ui-date value="${f('arrival_date')}" placeholder="24 mai 1885"></label>
                <label>Port d’arrivée${placeField('arrival_port', v.arrival_port, v.dest_lat, v.dest_lon, 'New York, Québec, Buenos Aires, Alger…')}</label>
                <label class="span-2">Destination finale <small>(si elle est ailleurs que le port)</small><input name="destination" value="${f('destination')}" placeholder="Montréal, Pampa, Oran…"></label>
            </div>
            <h4>Liste de passagers</h4><div class="form-grid">
                <label>Référence (archive, registre, page)<input name="passenger_list_ref" value="${f('passenger_list_ref')}" placeholder="Ellis Island, manifeste T715, rouleau 0427"></label>
                <label>Lien en ligne<input name="passenger_list_url" value="${f('passenger_list_url')}" placeholder="https://…"></label>
                <label class="span-2">Ce qui est écrit (transcription)<textarea name="passenger_list_text" rows="3">${f('passenger_list_text')}</textarea></label></div>
            <h4>Partis ensemble (fiches)</h4><p class="muted">Le voyage s’affichera aussi sur leur fiche. Chacun a sa propre naturalisation à l’arrivée.</p>
            <div class="h-rows" data-h-rows="companions">${(v.companion_people || []).map(companionRow).join('')}</div><button type="button" class="button small secondary" data-h-row-add="companions">＋ Personne partie avec</button><template data-h-template="companions">${companionRow()}</template>
            <h4>${(v.companion_people || []).length ? i18n('Naturalisation de {nm} à l’arrivée', {nm: esc(v.person_name || i18n('la personne'))}) : i18n('Naturalisation à l’arrivée')}</h4><div class="form-grid">
                <label>${i18n('Date')}<input name="naturalization_date" data-ui-date value="${f('naturalization_date')}" placeholder="1892"></label>
                <label>Lieu / tribunal<input name="naturalization_place" value="${f('naturalization_place')}" placeholder="Cour de district de Chicago"></label>
                <label class="span-2">Détails<textarea name="naturalization_text" rows="2">${f('naturalization_text')}</textarea></label></div>
            <h4>Papiers d’émigration</h4>
            <label class="h-block-label">Texte des papiers (passeport, demande, contrat, lettres…)<textarea name="papers_text" rows="4">${f('papers_text')}</textarea></label>
            <label class="h-block-label">${i18n('Notes')}<textarea name="notes" rows="2">${f('notes')}</textarea></label>
            <h4>Images</h4>${mediaEditorHtml('voyage', v.id, v.media, [['passagers', 'Liste de passagers (image)'], ['papiers', 'Papiers d’émigration'], ['naturalisation', 'Naturalisation'], ['', 'Photos (navire, départ, famille…)']])}`,
            onSubmit: async form => {
                // H10 : « ＋ Voyage » de l’en-tête de la liste demande « Pour qui ? » ici
                personId = v.person_id || personId || Number(form.querySelector('[name=h_for_person]')?.value) || 0;
                if (!personId) return window.LCNDA_UI.fail(form.querySelector('[name=h_for_person]'), 'Choisis la personne qui part.');
                const val = values(form);
                const companion_people = [...form.querySelectorAll('.h-companion-row')].map(r => Object.fromEntries(['person_id', 'relation', 'naturalization_date', 'naturalization_place', 'naturalization_text'].map(k => [k, r.querySelector(`[name=c_${k}]`).value]))).filter(c => Number(c.person_id));
                Object.keys(val).filter(k => k.startsWith('c_')).forEach(k => delete val[k]);
                const saved = await api('save_voyage', {}, {method: 'POST', body: {...val, companion_people, id: v.id || 0, person_id: v.person_id || personId, dep_lat: coord(val, 'departure_port'), dep_lon: val.departure_port_lon, dest_lat: coord(val, 'arrival_port'), dest_lon: val.arrival_port_lon}});
                await uploadMediaEditor(form, 'voyage', saved.result.id);
                const r = saved.result;
                toast(r.dep?.[0] == null || r.dest?.[0] == null ? 'Voyage enregistré (un lieu n’a pas été trouvé : choisis-le dans les suggestions pour tracer le trajet).' : 'Voyage enregistré.');
                await refreshView();
            },
            onDelete: v.id ? async () => { if (!await A().confirmBox('', {title: 'Supprimer ce voyage ?', okLabel: 'Supprimer le voyage'})) return false; await api('delete_voyage', {}, {method: 'POST', body: {id: v.id}}); toast('Voyage supprimé.'); await refreshView(); } : null,
        });
    }
    document.addEventListener('click', event => {
        const b = event.target.closest?.('[data-h-voyage-edit]');
        if (b) openVoyageDialog(Number(b.dataset.hVoyageEdit), Number(b.dataset.hVoyagePerson)).catch(error => toast(error.message, 'error'));
    });

    // Poubelles des blocs (voyage, placement, armoiries, parcours de poilu, inventaire, papier)
    document.addEventListener('click', async event => {
        const b = event.target.closest?.('[data-h-voyage-delete],[data-h-placement-delete],[data-h-coat-delete],[data-h-poilu-clear],[data-h-probate-delete],[data-h-paper-delete]');
        if (!b) return;
        event.preventDefault();
        try {
            const d = b.dataset;
            if (d.hVoyageDelete) { if (!await A().confirmBox('', {title: 'Supprimer ce voyage ?', okLabel: 'Supprimer le voyage'})) return; await api('delete_voyage', {}, {method: 'POST', body: {id: d.hVoyageDelete}}); toast('Voyage supprimé.'); }
            else if (d.hPlacementDelete) { if (!await A().confirmBox('', {title: 'Supprimer ce placement ?', okLabel: 'Supprimer le placement'})) return; await api('delete_placement', {}, {method: 'POST', body: {id: d.hPlacementDelete}}); toast('Placement supprimé.'); }
            else if (d.hCoatDelete) {
                const coat = ((await api('coats_of_arms')).coats || []).find(c => Number(c.id) === Number(d.hCoatDelete));
                if (!coat) return;
                const personId = Number(d.hCoatPerson) || 0, others = (coat.people || []).filter(l => Number(l.person.id) !== personId);
                if (personId && others.length) {
                    if (!await A().confirmBox(others.length > 1 ? i18n('Les armoiries restent pour les {n} autres porteurs.', {n: others.length}) : i18n('Les armoiries restent pour l’autre porteur.'), {title: i18n('Retirer « {name} » de cette fiche ?', {name: coat.title}), okLabel: i18n('Retirer')})) return;
                    await api('save_coat_of_arms', {}, {method: 'POST', body: {...coat, people: others.map(l => ({person_id: l.person.id, note: l.note}))}});
                    toast('Armoiries retirées de cette fiche.');
                } else {
                    if (!await A().confirmBox('', {title: i18n('Supprimer les armoiries « {name} » ?', {name: coat.title}), okLabel: i18n('Supprimer les armoiries')})) return;
                    await api('delete_coat_of_arms', {}, {method: 'POST', body: {id: coat.id}}); toast('Armoiries supprimées.');
                }
            }
            else if (d.hPoiluClear) { if (!await A().confirmBox('Les unités et les événements du parcours seront supprimés.', {title: 'Supprimer tout le parcours de poilu ?', okLabel: 'Supprimer le parcours'})) return; await api('save_poilu', {}, {method: 'POST', body: {person_id: d.hPoiluClear, units: [], events: []}}); toast('Parcours supprimé.'); }
            else if (d.hProbateDelete) { if (!await A().confirmBox('', {title: 'Supprimer cet inventaire après décès ?', okLabel: 'Supprimer l’inventaire'})) return; await api('delete_probate_inventory', {}, {method: 'POST', body: {id: d.hProbateDelete}}); toast('Inventaire supprimé.'); }
            else if (d.hPaperDelete) { if (!await A().confirmBox('', {title: 'Supprimer ce document de l’inventaire des papiers ?', okLabel: 'Supprimer le document'})) return; await api('delete_family_paper', {}, {method: 'POST', body: {id: d.hPaperDelete}}); toast('Document supprimé.'); }
            await refreshView();
        } catch (error) { toast(error.message, 'error'); }
    });

    /* ═══════════════════════ 👶 ENFANTS PLACÉS ═══════════════════════ */

    const placementKinds = {nourrice: 'Mis en nourrice', abandon: 'Abandonné', hospice: 'Recueilli par l’hospice', assistance: 'Pupille de l’Assistance publique', orphelinat: 'Orphelinat', recueilli: 'Recueilli par une famille', autre: 'Autre placement'};
    function placementMap(rows) {
        const points = [], paths = [];
        rows.forEach(r => {
            if (finite(r.lat)) points.push({lat: +r.lat, lon: +r.lon, label: `${r.place_text}${r.person_name ? ' — ' + r.person_name : ''}`, color: '#cc4700', showLabel: rows.length < 4});
            if (finite(r.origin_lat)) points.push({lat: +r.origin_lat, lon: +r.origin_lon, label: i18n('{nm} (départ)', {nm: r.origin_text}), color: '#0066cc', showLabel: rows.length < 4});
            if (finite(r.lat) && finite(r.origin_lat)) paths.push({coords: [[+r.origin_lat, +r.origin_lon], [+r.lat, +r.lon]], color: '#cc4700', dashed: true});
        });
        return miniMap(points, paths, {emptyText: 'Choisis le lieu du placement dans les suggestions pour le voir sur la carte.'});
    }
    function placementCardHtml(r, {withPerson = false, editable = true} = {}) {
        const row = (label, value) => value ? `<div class="data-row"><dt>${esc(label)}</dt><dd>${nl(value)}</dd></div>` : '';
        const when = [r.start_date, r.end_date].filter(Boolean).join(' → ');
        return `<article class="h-record h-placement"><header><div>${withPerson ? `<div>${personLink(r.person_id, r.person_name)}</div>` : ''}<strong>👶 ${esc(r.kind_label || placementKinds[r.kind] || 'Placement')}${r.place_text ? ` à ${esc(r.place_text)}` : ''}</strong>${LC(r.labels)}${r.duration ? `<span class="h-duration">${esc(r.duration)}</span>` : ''}</div>${editable ? tools(`data-h-placement-edit="${r.id}" data-h-placement-person="${r.person_id}"`, `data-h-placement-delete="${r.id}"`, 'ce placement') : ''}</header>
            <dl class="data-list">${row('Période', when)}${row('Parti de', r.origin_text)}${row('Institution', r.institution)}${row('N° matricule', r.matricule)}${row('Nourrice / famille', [r.nurse_person_name, r.nurse_name].filter(Boolean).join(' · '))}${row('Mois de nourrice / pension', r.wage_text)}${row('Ce qu’il est devenu', r.outcome)}</dl>
            ${thumbs('placement-' + r.id, r.media)}${r.notes ? `<p class="h-transcription">${nl(r.notes)}</p>` : ''}</article>`;
    }
    ext.personBlocks.placements = (index, detail, {editOnly}) => {
        const p = detail.person;
        if (!flagShown(p, 'show_placement_block')) return '';
        const rows = detail.heritage?.placements || [];
        const body = rows.length ? `<div class="h-voyage-layout"><div class="h-records">${rows.map(r => placementCardHtml(r, {editable: !Number(p.is_locked)})).join('')}</div><div>${placementMap(rows)}</div></div>`
            : empty('Aucun placement pour l’instant', {icon: '👶', hint: 'Nourrice, abandon, hospice, Assistance publique… avec le lieu et la durée.', action: editOnly('x') ? {label: '＋ Placement', attrs: `data-h-placement-edit="0" data-h-placement-person="${p.id}"`} : null});
        return card(index, 'Enfant placé', rows.length || '', body, 'span-12', (ext.sourcesOuvertes7?.blockButtons?.('placement', p.id, editOnly) || '') + editOnly(`<button type="button" class="button small secondary" data-h-placement-edit="0" data-h-placement-person="${p.id}">＋ Placement</button>`));
    };
    async function openPlacementDialog(id, personId) {
        let r = {person_id: personId, kind: 'nourrice', media: []};
        if (id) { const data = await api('placements', {person_id: personId}); r = (data.placements || []).find(x => Number(x.id) === Number(id)) || r; }
        const f = k => esc(r[k] || '');
        openDialog({
            eyebrow: 'ENFANT PLACÉ', title: id ? 'Modifier le placement' : 'Nouveau placement', wide: true, labels: ['placement', r.labels],
            body: `<div class="form-grid">${!id && !personId ? `<div class="span-2"><span class="pk-lab">Pour qui ?</span>${personPick('h_for_person', null, {placeholder: 'Quel enfant ? Nom, prénom…'})}</div>` : ''}
                <label>Situation<select name="kind">${Object.entries(placementKinds).map(([k, l]) => `<option value="${k}" ${r.kind === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <label>Institution<input name="institution" value="${f('institution')}" placeholder="Hospice des Enfants-Trouvés de Paris" list="h-institutions"><datalist id="h-institutions"><option>Hospice des Enfants-Trouvés de Paris</option><option>Assistance publique de Paris</option><option>Bureau des nourrices</option><option>Hospice civil</option><option>Hôtel-Dieu</option></datalist></label>
                <label>N° matricule / registre<input name="matricule" value="${f('matricule')}" placeholder="n° 12345"></label>
                <label>Parti de${placeField('origin_text', r.origin_text, r.origin_lat, r.origin_lon, 'Paris')}</label>
                <label>Placé à${placeField('place_text', r.place_text, r.lat, r.lon, 'Château-Chinon (Morvan)')}</label>
                <label>${i18n('Du')}<input name="start_date" data-ui-date value="${f('start_date')}" placeholder="1878-03-12 ou mars 1878"></label>
                <label>Au<input name="end_date" data-ui-date value="${f('end_date')}" placeholder="1881-06-02"></label>
                <label>Durée <small>(sinon calculée)</small><input name="duration_text" value="${f('duration_text')}" placeholder="3 ans"></label>
                <div><span class="pk-lab">Nourrice (fiche)</span>${personPick('nurse_person_id', r.nurse_person_id)}</div>
                <label>ou nom de la nourrice / famille<input name="nurse_name" value="${f('nurse_name')}" placeholder="Femme Lazare, cultivateurs"></label>
                <label>Mois de nourrice / pension<input name="wage_text" value="${f('wage_text')}" placeholder="15 francs par mois"></label>
                <label>Ce qu’il est devenu<input name="outcome" value="${f('outcome')}" placeholder="Rendu à sa mère, décédé en nourrice, majorité…"></label>
                <label class="span-2">Notes, histoire<textarea name="notes" rows="4">${f('notes')}</textarea></label></div>
                <h4>Documents</h4>${mediaEditorHtml('placement', r.id, r.media, [['', 'Registre, collier, carnet, lettres, photos']])}`,
            onSubmit: async form => {
                personId = personId || Number(form.querySelector('[name=h_for_person]')?.value) || 0; // « ＋ Placement » de l’en-tête de la liste (H10)
                if (!personId) return window.LCNDA_UI.fail(form.querySelector('[name=h_for_person]'), 'Choisis l’enfant placé.');
                const val = values(form);
                const saved = await api('save_placement', {}, {method: 'POST', body: {...val, id: r.id || 0, person_id: personId, lat: val.place_text_lat, lon: val.place_text_lon, origin_lat: val.origin_text_lat, origin_lon: val.origin_text_lon, nurse_person_id: form.querySelector('[name=nurse_person_id]').value}});
                await uploadMediaEditor(form, 'placement', saved.result.id);
                toast('Placement enregistré.'); await refreshView();
            },
            onDelete: r.id ? async () => { if (!await A().confirmBox('', {title: 'Supprimer ce placement ?', okLabel: 'Supprimer le placement'})) return false; await api('delete_placement', {}, {method: 'POST', body: {id: r.id}}); toast('Supprimé.'); await refreshView(); } : null,
        });
    }
    document.addEventListener('click', event => {
        const b = event.target.closest?.('[data-h-placement-edit]');
        if (b) openPlacementDialog(Number(b.dataset.hPlacementEdit), Number(b.dataset.hPlacementPerson)).catch(error => toast(error.message, 'error'));
    });

    /* ═══════════════════════ 🛡️ ARMOIRIES ═══════════════════════ */

    const blazonWords = [['Émaux', ['d’or', 'd’argent', 'de gueules', 'd’azur', 'de sinople', 'de sable', 'de pourpre', 'd’hermine', 'de vair']], [SENS('Pièces', 'ordinaries'), ['à la fasce', 'au chef', 'à la bande', 'au pal', 'à la croix', 'au chevron', 'à la bordure', 'au sautoir']], [SENS('Meubles', 'charges'), ['au lion', 'à l’aigle', 'à trois fleurs de lys', 'à l’étoile', 'à la tour', 'au croissant', 'à la coquille', 'à la merlette', 'au besant']], ['Mots', ['chargé de', 'accompagné de', 'posés deux et un', 'armé et lampassé', 'issant', 'en chef', 'en pointe', 'brochant sur le tout']]];
    function coatImage(c) { return (c.media || []).find(m => m.media_type === 'image'); }
    function coatCardHtml(c, {compact = false, currentPersonId = 0} = {}) {
        const img = coatImage(c);
        const others = (c.people || []).filter(l => Number(l.person.id) !== Number(currentPersonId));
        return `<article class="h-coat"><div class="h-coat-shield">${img ? `<button type="button" class="h-thumb" data-h-lightbox="coat-${c.id}" data-h-index="0">${A().mediaThumbHtml(img)}</button>` : '<span class="h-coat-placeholder" aria-hidden="true">🛡️</span>'}</div>
            <div class="h-coat-body"><strong>${esc(c.title)}</strong>${LC(c.labels)}${c.title_of_nobility ? ` <span class="collection-kind">${esc(c.title_of_nobility)}</span>` : ''}
            ${c.blazon ? `<p class="h-blazon">« ${esc(c.blazon)} »</p>` : '<p class="muted">Blasonnement à écrire.</p>'}
            ${c.motto ? `<p class="h-motto">Devise : <em>${esc(c.motto)}</em></p>` : ''}
            ${!compact && c.origin_text ? `<p class="muted">${nl(c.origin_text)}</p>` : ''}
            ${others.length ? `<div class="collection-holder">${currentPersonId ? i18n('Aussi porté par') : i18n('Porté par')} : ${others.map(l => chip(l.person) + (l.note ? ` <small>(${esc(l.note)})</small>` : '')).join(' · ')}</div>` : ''}
            <div class="page-actions compact">${tools(`data-h-coat-edit="${c.id}"`, `data-h-coat-delete="${c.id}" data-h-coat-person="${Number(currentPersonId) || 0}"`, 'ces armoiries')}</div></div></article>`;
    }
    function registerCoatMedia(rows) { rows.forEach(c => { const img = coatImage(c); if (img) mediaGroups['coat-' + c.id] = (c.media || []).filter(m => m.media_type === 'image'); }); }
    ext.personBlocks.heraldry = (index, detail, {editOnly}) => {
        const p = detail.person;
        if (!flagShown(p, 'show_heraldry_block')) return '';
        const rows = detail.heritage?.coats_of_arms || [];
        registerCoatMedia(rows);
        const body = rows.length ? `<div class="h-coats">${rows.map(c => coatCardHtml(c, {compact: true, currentPersonId: p.id})).join('')}</div>` : empty('Aucune armoirie pour l’instant', {icon: '🛡️', hint: 'Lie des armoiries à cette personne.', action: editOnly('x') ? {label: '＋ Armoiries', attrs: `data-h-coat-link="${p.id}"`} : null});
        return card(index, 'Blason / noblesse', rows.length || '', body, 'span-6', editOnly(`<button type="button" class="button small secondary" data-h-coat-link="${p.id}">＋ Armoiries</button>`));
    };
    async function openCoatDialog(id, presetPerson = null) {
        let c = {people: presetPerson ? [{person: presetPerson, note: ''}] : [], media: []};
        if (id) { const data = await api('coats_of_arms'); c = (data.coats || []).find(x => Number(x.id) === Number(id)) || c; }
        const f = k => esc(c[k] || '');
        const personRow = (l = {}) => `<div class="transfer-row">${personPick('person_id', l.person)}<input type="text" name="note" value="${esc(l.note || '')}" placeholder="Rôle (chef de nom, branche cadette…)"><button type="button" class="button small secondary" data-h-row-remove aria-label="Retirer">✕</button></div>`;
        openDialog({
            eyebrow: 'ARMOIRIES', title: id ? 'Modifier les armoiries' : 'Nouvelles armoiries', wide: true, labels: ['coat_of_arms', c.labels],
            body: `<div class="form-grid">
                <label>${SENS('Nom', 'surname')}<input name="title" required value="${f('title')}" placeholder="Armes de la famille de Montferrand"></label>
                <label>Titre de noblesse<input name="title_of_nobility" value="${f('title_of_nobility')}" placeholder="Écuyer, seigneur de…, comte…"></label>
                <label class="span-2">Blasonnement <small>(la description en langue héraldique)</small><textarea name="blazon" rows="3" placeholder="D’azur à trois fleurs de lys d’or, posées deux et un">${f('blazon')}</textarea></label>
                <div class="span-2 h-blazon-words">${blazonWords.map(([group, words]) => `<div><small>${esc(group)}</small>${words.map(w => `<button type="button" class="h-word" data-h-blazon-word="${esc(w)}">${esc(w)}</button>`).join('')}</div>`).join('')}</div>
                <label>Devise<input name="motto" value="${f('motto')}" placeholder="Fidèle à mon roi"></label>
                <label>Origine, sources<textarea name="origin_text" rows="2" placeholder="Armorial général de 1696, généralité de Limoges">${f('origin_text')}</textarea></label>
                <label class="span-2">${i18n('Notes')}<textarea name="notes" rows="2">${f('notes')}</textarea></label></div>
                <h4>Personnes qui l’ont porté</h4><div class="h-rows" data-h-rows="people">${(c.people?.length ? c.people : [{}]).map(personRow).join('')}</div><button type="button" class="button small secondary" data-h-row-add="people">＋ Personne</button><template data-h-template="people">${personRow()}</template>
                <h4>Image du blason</h4>${ext.openVectorEditor ? `<p class="h-coat-vec"><button type="button" class="button small" data-h-coat-vector>✒️ ${c.media?.length ? 'Refaire / retoucher le blason en vectoriel' : 'Dessiner le blason (écu, partitions, émaux, meubles)'}</button> <small class="muted">${c.id ? 'Le dessin vient s’ajouter ici en image, et le blasonnement se remplit s’il est vide.' : 'Enregistre d’abord les armoiries.'}</small></p>` : ''}${mediaEditorHtml('coat_of_arms', c.id, c.media, [['', 'Blason (image), sceau, ex-libris, armorial']])}`,
            onSubmit: async form => {
                const val = values(form);
                const people = [...form.querySelectorAll('[data-h-rows=people] .transfer-row')].map(r => ({person_id: r.querySelector('[name=person_id]').value, note: r.querySelector('[name=note]').value})).filter(p => Number(p.person_id));
                const saved = await api('save_coat_of_arms', {}, {method: 'POST', body: {id: c.id || 0, title: val.title, blazon: val.blazon, motto: val.motto, title_of_nobility: val.title_of_nobility, origin_text: val.origin_text, notes: val.notes, people}});
                await uploadMediaEditor(form, 'coat_of_arms', saved.result.id);
                toast('Armoiries enregistrées.'); await refreshView();
            },
            onDelete: c.id ? async () => { if (!await A().confirmBox('', {title: i18n('Supprimer les armoiries « {name} » ?', {name: c.title}), okLabel: i18n('Supprimer les armoiries')})) return false; await api('delete_coat_of_arms', {}, {method: 'POST', body: {id: c.id}}); toast('Supprimé.'); await refreshView(); } : null,
            onOpen: dialog => {
                dialog.addEventListener('click', event => {
                    if (event.target.closest('[data-h-coat-vector]')) {
                        if (!c.id) { toast('Enregistre d’abord les armoiries, puis rouvre-les pour dessiner le blason.', 'error'); return; }
                        const first = (c.media || []).find(m => /\.(png|jpe?g|webp|gif)$/i.test(m.filename || ''));
                        ext.openVectorEditor({coat: {id: c.id, title: dialog.querySelector('[name=title]')?.value || c.title}, imageSrc: first ? 'media/' + encodeURIComponent(first.filename) : '',
                            onBlazon: text => { const ta = dialog.querySelector('[name=blazon]'); if (ta && !ta.value.trim()) ta.value = text; },
                            onCoatSaved: () => toast('Image du blason ajoutée : elle apparaît à la réouverture des armoiries.')});
                        return;
                    }
                    const w = event.target.closest('[data-h-blazon-word]');
                    if (!w) return;
                    const ta = dialog.querySelector('[name=blazon]'), pos = ta.selectionStart ?? ta.value.length, before = ta.value.slice(0, pos), word = w.dataset.hBlazonWord;
                    const text = (before && !/\s$/.test(before) ? ' ' : '') + (before.trim() ? word : word.charAt(0).toUpperCase() + word.slice(1));
                    ta.value = before + text + ta.value.slice(pos); ta.focus(); ta.selectionStart = ta.selectionEnd = pos + text.length;
                });
            },
        });
    }
    async function openCoatLinkDialog(personId) {
        const [data, detail] = await Promise.all([api('coats_of_arms'), api('person', {id: personId})]);
        const person = detail.person, coats = (data.coats || []).filter(c => !(c.people || []).some(l => Number(l.person.id) === Number(personId)));
        openDialog({
            eyebrow: 'ARMOIRIES', title: i18n('Relier des armoiries à {name}', {name: A().personName(person)}), submitLabel: 'Relier',
            body: `${coats.length ? `<label class="h-block-label">Armoiries déjà enregistrées<select name="coat_id"><option value="">— Choisir —</option>${coats.map(c => `<option value="${c.id}">${esc(c.title)}${c.blazon ? ' — ' + esc(c.blazon.slice(0, 60)) : ''}</option>`).join('')}</select></label>` : '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📭</span><span class="empty-line-text">Aucune autre armoirie enregistrée.</span></p>'}
                <label class="h-block-label">Rôle (facultatif)<input name="note" placeholder="Chef de nom, branche cadette…"></label>
                <p><button type="button" class="button secondary" data-h-coat-new>Créer de nouvelles armoiries…</button></p>`,
            onSubmit: async form => {
                const val = values(form);
                if (!val.coat_id) return window.LCNDA_UI.fail(form.elements.coat_id, 'Choisis des armoiries, ou crée-en de nouvelles.');
                const coat = coats.find(c => Number(c.id) === Number(val.coat_id));
                const people = [...(coat.people || []).map(l => ({person_id: l.person.id, note: l.note})), {person_id: personId, note: val.note}];
                await api('save_coat_of_arms', {}, {method: 'POST', body: {...coat, people}});
                toast('Armoiries liées.'); await refreshView();
            },
            onOpen: dialog => dialog.querySelector('[data-h-coat-new]').addEventListener('click', () => { dialog.close(); openCoatDialog(0, person); }),
        });
    }
    document.addEventListener('click', event => {
        const e = event.target.closest?.('[data-h-coat-edit]');
        if (e) openCoatDialog(Number(e.dataset.hCoatEdit)).catch(error => toast(error.message, 'error'));
        const l = event.target.closest?.('[data-h-coat-link]');
        if (l) openCoatLinkDialog(Number(l.dataset.hCoatLink)).catch(error => toast(error.message, 'error'));
        const add = event.target.closest?.('[data-h-row-add]');
        if (add) {
            const root = add.closest('form') || document, tpl = root.querySelector(`[data-h-template="${add.dataset.hRowAdd}"]`);
            root.querySelector(`[data-h-rows="${add.dataset.hRowAdd}"]`).insertAdjacentHTML('beforeend', tpl.innerHTML);
        }
        const rm = event.target.closest?.('[data-h-row-remove]');
        if (rm) rm.closest('.transfer-row, tr')?.remove();
    });

    /* ═══════════════════════ 🎖️ POILUS ET JOURNAUX DE MARCHE ═══════════════════════ */

    const poiluKinds = {incorpore: 'Incorporé', blesse: 'Blessé', malade: 'Malade / évacué', gaze: 'Gazé', prisonnier: 'Fait prisonnier', disparu: 'Disparu', tue: 'Tué', cite: 'Cité / décoré', permission: 'Permission', mutation: 'Changement d’unité', autre: 'Autre'};
    const MDH = 'https://www.memoiredeshommes.defense.gouv.fr/';
    const jmoSearch = unit => `https://www.google.com/search?q=${encodeURIComponent(`"${unit}" journal des marches et opérations site:memoiredeshommes.defense.gouv.fr`)}`;
    const gallicaHistory = unit => `https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=${encodeURIComponent(`(gallica all "historique du ${unit}")`)}`;
    /** Unité où le soldat se trouvait à une date (d'après les périodes saisies). */
    function unitAt(units, date) {
        if (!date) return null;
        const d = String(date);
        return units.find(u => (!u.date_from || u.date_from <= d) && (!u.date_to || d <= u.date_to + '-99')) || (units.length === 1 ? units[0] : null);
    }
    function jmoLinks(u, date = '') {
        return `<span class="h-jmo-links">${u.jmo_url ? `<a href="${esc(u.jmo_url)}" target="_blank" rel="noopener noreferrer">📖 Journal de marche${u.jmo_cote ? ' (' + esc(u.jmo_cote) + ')' : ''} ↗</a>` : `<a href="${esc(jmoSearch(u.unit_name))}" target="_blank" rel="noopener noreferrer">📖 Trouver le journal de marche ↗</a>`}
            <a href="${MDH}" target="_blank" rel="noopener noreferrer">Mémoire des hommes ↗</a><a href="${esc(gallicaHistory(u.unit_name))}" target="_blank" rel="noopener noreferrer">Historique du régiment (Gallica) ↗</a>${date ? `<small class="muted">${i18n('Dans le journal, va à la page du {date}.', {date: esc(dateFr(date))})}</small>` : ''}</span>`;
    }
    function poiluHtml(data, person) {
        const units = data.units || [], events = data.events || [];
        const unitRows = units.map(u => `<tr><td><strong>${esc(u.unit_name)}</strong>${u.note ? `<br><small>${esc(u.note)}</small>` : ''}</td><td>${esc([dateFr(u.date_from), dateFr(u.date_to)].filter(Boolean).join(' → ') || '—')}</td><td>${jmoLinks(u)}</td></tr>`).join('');
        const eventRows = events.map(e => {
            const u = unitAt(units, e.event_date);
            return `<li class="h-poilu-event is-${esc(e.kind)}"><strong>${esc(dateFr(e.event_date) || 'Date ?')}</strong> — ${esc(e.kind_label || poiluKinds[e.kind] || '')}${e.place_text ? ` à ${esc(e.place_text)}` : ''}${e.note ? ` <small>(${esc(e.note)})</small>` : ''}
                ${u ? `<div class="h-poilu-where">${i18n('Ce jour-là, {name} était au <strong>{unit}</strong>.', {name: esc(person ? A().personName(person) : i18n('il')), unit: esc(u.unit_name)})} ${jmoLinks(u, e.event_date)}</div>` : (units.length ? '<div class="empty-line"><span class="empty-line-ico" aria-hidden="true">📅</span><span class="empty-line-text">Aucune unité saisie à cette date.</span></div>' : '')}</li>`;
        }).join('');
        return `${LC(data.labels)}${units.length ? `<table class="data-table h-poilu-units"><thead><tr><th>Unité</th><th>Période</th><th>Journaux de marche et opérations</th></tr></thead><tbody>${unitRows}</tbody></table>` : '<p class="muted">Ajoute son régiment (ex. « 152e régiment d’infanterie ») et ses dates : le lien vers les journaux de marche apparaîtra.</p>'}
            ${events.length ? `<ol class="h-poilu-events">${eventRows}</ol>` : ''}
            <p class="muted h-poilu-help">Les journaux des marches et opérations (JMO) sont les carnets où chaque unité notait jour après jour où elle était et ce qu’elle faisait. Ils sont numérisés sur Mémoire des hommes (rubrique « Journaux des unités, 1914-1918 »). Colle l’adresse exacte du journal dans la fiche pour l’ouvrir en un clic.</p>`;
    }
    ext.personBlocks.poilu = (index, detail, {editOnly}) => {
        const p = detail.person;
        if (!flagShown(p, 'show_poilu_block')) return '';
        const data = detail.heritage?.poilu || {units: [], events: []};
        const so = window.LCNDA_EXT?.sourcesOuvertes; // 🗂 Mémoire des hommes, registre matricule, import d'une fiche (heritage-sources-ouvertes.js)
        return card(index, 'Poilu 14-18', (data.units || []).length || '', poiluHtml(data, p) + (so ? so.poiluRow(p.id, editOnly) : '') + (ext.sourcesOuvertes4 ? `<p class="so-row">${ext.sourcesOuvertes4.blockButtons('poilu', p.id, editOnly)}</p>` : ''), 'span-12', editOnly(tools(`data-h-poilu-edit="${p.id}"`, `data-h-poilu-clear="${p.id}"`, 'le parcours de poilu')));
    };
    async function openPoiluDialog(personId) {
        const detail = await api('person', {id: personId});
        const data = detail.heritage?.poilu || {units: [], events: []};
        const unitRow = (u = {}) => `<div class="transfer-row h-unit-row"><input name="unit_name" value="${esc(u.unit_name || '')}" placeholder="152e régiment d’infanterie" list="h-units"><input type="date" data-iso-date="nocal" name="date_from" value="${esc(u.date_from || '')}" title="${i18n('Du')}"><input type="date" data-iso-date="nocal" name="date_to" value="${esc(u.date_to || '')}" title="Au"><input name="jmo_cote" value="${esc(u.jmo_cote || '')}" placeholder="Cote JMO (26 N 698/1)"><input name="jmo_url" value="${esc(u.jmo_url || '')}" placeholder="Adresse du journal (https://…)"><input name="note" value="${esc(u.note || '')}" placeholder="Compagnie, bataillon…"><button type="button" class="button small secondary" data-h-row-remove aria-label="Retirer">✕</button></div>`;
        const eventRow = (e = {}) => `<div class="transfer-row h-event-row"><input type="date" data-iso-date="nocal" name="event_date" value="${esc(e.event_date || '')}"><select name="kind">${Object.entries(poiluKinds).map(([k, l]) => `<option value="${k}" ${e.kind === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><input name="place_text" value="${esc(e.place_text || '')}" placeholder="Lieu (Verdun, bois des Caures…)"><input name="note" value="${esc(e.note || '')}" placeholder="Détail (éclat d’obus à la jambe…)"><button type="button" class="button small secondary" data-h-row-remove aria-label="Retirer">✕</button></div>`;
        openDialog({
            eyebrow: 'POILU 14-18', title: 'Parcours ' + deNom(A().personName(detail.person)), wide: true, labels: ['poilu', data.labels],
            body: `<p class="muted">Le registre matricule (bloc Militaire) donne les unités successives et leurs dates, les blessures, les citations.</p>
                <h4>Unités (régiments, bataillons…)</h4><div class="h-rows" data-h-rows="units">${(data.units.length ? data.units : [{}]).map(unitRow).join('')}</div><button type="button" class="button small secondary" data-h-row-add="units">＋ Unité</button><template data-h-template="units">${unitRow()}</template>
                <datalist id="h-units"><option>régiment d’infanterie</option><option>régiment d’infanterie territoriale</option><option>bataillon de chasseurs à pied</option><option>régiment d’artillerie de campagne</option><option>régiment de dragons</option><option>régiment du génie</option><option>régiment de tirailleurs</option><option>régiment d’infanterie coloniale</option></datalist>
                <h4>Événements datés</h4><div class="h-rows" data-h-rows="events">${(data.events.length ? data.events : [{}]).map(eventRow).join('')}</div><button type="button" class="button small secondary" data-h-row-add="events">＋ Événement</button><template data-h-template="events">${eventRow()}</template>`,
            onSubmit: async form => {
                const units = [...form.querySelectorAll('.h-unit-row')].map(r => Object.fromEntries(['unit_name', 'date_from', 'date_to', 'jmo_cote', 'jmo_url', 'note'].map(k => [k, r.querySelector(`[name=${k}]`).value])));
                const events = [...form.querySelectorAll('.h-event-row')].map(r => Object.fromEntries(['event_date', 'kind', 'place_text', 'note'].map(k => [k, r.querySelector(`[name=${k}]`).value])));
                await api('save_poilu', {}, {method: 'POST', body: {person_id: personId, units, events}});
                toast('Parcours enregistré.'); await refreshView();
            },
        });
    }
    document.addEventListener('click', event => {
        const b = event.target.closest?.('[data-h-poilu-edit]');
        if (b) openPoiluDialog(Number(b.dataset.hPoiluEdit)).catch(error => toast(error.message, 'error'));
    });

    /* ═══════════════════════ 📊 INVENTAIRES APRÈS DÉCÈS ═══════════════════════ */

    const probateCategories = {meubles: 'Meubles', betail: 'Bétail', outils: 'Outils', linge: 'Linge', vetements: 'Vêtements', vaisselle: 'Vaisselle, cuisine', grains: 'Grains, récoltes, provisions', argent: 'Argent, créances', immeubles: 'Maisons, terres', livres: 'Livres, papiers', bijoux: 'Bijoux', dettes: 'Dettes (à déduire)', autre: 'Autre'};
    const currencyLabel = c => ({livre: 'livres', franc: 'francs', nf: 'nouveaux francs'}[c] || 'livres');
    /** Même lecture que parse_old_amount (lib/heritage.php) : « 12 l 5 s 3 d », « 152,50 ». */
    function parseAmount(text) {
        const t = String(text || '').toLowerCase().replace(/ /g, ' ').trim();
        if (!t) return null;
        if (/^-?\d+(?:[.,]\d+)?$/.test(t.replace(/ /g, ''))) return Number(t.replace(/ /g, '').replace(',', '.'));
        const num = re => { const m = t.match(re); return m ? Number(String(m[1]).replace(',', '.')) : 0; };
        const l = num(/(\d+(?:[.,]\d+)?)\s*(?:l\b|lt\b|livres?|£|f\b|fr\b|francs?)/), s = num(/(\d+)\s*(?:s\b|sols?|sous)/), d = num(/(\d+)\s*(?:d\b|deniers?)/), c = num(/(\d+)\s*(?:c\b|cts?|centimes?)/);
        return l || s || d || c ? l + s / 20 + d / 240 + c / 100 : null;
    }
    const moneyText = (v, currency) => {
        if (currency === 'livre') { const total = Math.round((Number(v) || 0) * 240), lv = Math.floor(total / 240), sl = Math.floor((total % 240) / 12), dn = total % 12; return `${fmt(lv)} l${sl ? ` ${sl} s` : ''}${dn ? ` ${dn} d` : ''}`; }
        return `${fmt(v, 2)} ${currency === 'nf' ? 'NF' : 'F'}`;
    };
    /** Valeur en journées de travail d'un journalier (convertisseur de pouvoir d'achat de l'application). */
    function workDays(value, currency, year) {
        if (!year || !value) return null;
        let sols = Number(value) * 20;
        if (currency === 'nf' || (currency === 'franc' && year >= 1960)) sols *= 100;
        const wage = A().journalierWageSols(year);
        return wage ? sols / wage : null;
    }
    /** 💰 en euros d'aujourd'hui (🪙 Convertisseur d'autrefois, app-autrefois-engine.js) ; null sans année */
    function euroToday(value, currency, year) {
        const F = window.LCNDA_AUTREFOIS; if (!F || !year || !value) return null;
        const w = F.worth({ok: true, kind: currency === 'livre' ? 'deniers' : currency === 'nf' ? 'nf' : 'franc', value: currency === 'livre' ? Number(value) * 240 : Number(value)}, year);
        return w ? w.euros : null;
    }
    function probateSummaryHtml(inv) {
        const days = workDays(inv.net, inv.currency, inv.year), eur = euroToday(inv.net, inv.currency, inv.year);
        const cats = Object.entries(inv.by_category || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
        return `<article class="h-record"><header><div><strong>${inv.date_text ? i18n('📜 Inventaire du {date}', {date: esc(inv.date_text)}) : `${i18n('📜 Inventaire')} `}</strong>${LC(inv.labels)}${inv.notary ? ` <small>— ${esc(inv.notary)}</small>` : ''}${inv.person_name ? `<div>${personLink(inv.person_id, inv.person_name)}</div>` : ''}</div>${tools(`data-h-open-list="probate" data-h-edit="${inv.id}"`, `data-h-probate-delete="${inv.id}"`, 'cet inventaire')}</header>
            <p class="h-probate-total">${i18n('Total : <strong>{x}</strong>', {x: esc(moneyText(inv.total, inv.currency))})}${inv.debts ? ` · ${i18n('dettes {x}', {x: esc(moneyText(inv.debts, inv.currency))})} · ${i18n('net <strong>{x}</strong>', {x: esc(moneyText(inv.net, inv.currency))})}` : ''}${days ? ` · ${i18n('≈ <strong>{n} journées de travail</strong> d’un journalier ({y} années)', {n: fmt(days), y: fmt(days / 250, 1)})}` : ''}${eur != null ? ` · ${i18n('<strong>{x}</strong> d’aujourd’hui', {x: esc(window.LCNDA_AUTREFOIS.euroText(eur))})}` : ''}</p>
            ${cats.length ? `<p class="muted">${cats.map(([k, v]) => `${esc(probateCategories[k] || k)} : ${esc(moneyText(v, inv.currency))}`).join(' · ')}</p>` : ''}${thumbs('probate-' + inv.id, inv.media)}</article>`;
    }
    ext.personBlocks.probate = (index, detail) => {
        const rows = detail.heritage?.probate_inventories || [];
        if (!rows.length) return '';
        return card(index, 'Inventaire après décès', rows.length, rows.map(probateSummaryHtml).join(''), 'span-12', (ext.sourcesOuvertes2?.blockButtons?.('probate', detail.person.id) || '') + `<button type="button" class="button small secondary" data-h-open-list="probate" data-h-edit="0" data-h-person-id="${detail.person.id}">＋ Inventaire</button>`);
    };

    /* ═══════════════════════ 🗄️ PAPIERS DE FAMILLE ═══════════════════════ */

    ext.personBlocks.family_papers_block = (index, detail) => {
        const rows = detail.heritage?.family_papers || [];
        if (!rows.length) return '';
        return card(index, 'Papiers de famille (originaux)', rows.length, `<ul class="h-paper-mini">${rows.map(r => `<li><span class="h-paper-number">${esc(r.class_number)}</span> <strong>${esc(r.title)}</strong>${LC(r.labels)}${r.date_text ? ` <small>${esc(r.date_text)}</small>` : ''}<br><small>📦 ${esc(r.storage_location || i18n('rangement à préciser'))}${r.holder_text ? ' · ' + i18n('chez {name}', {name: esc(r.holder_text)}) : ''}</small> ${tools(`data-h-open-list="family_papers" data-h-edit="${r.id}"`, `data-h-paper-delete="${r.id}"`, 'ce document')} ${thumbs('paper-' + r.id, r.media)}</li>`).join('')}</ul>`, 'span-6', '<button type="button" class="button small secondary" data-h-open-list="family_papers">Inventaire</button>');
    };

    /* ═══════════════════════ LISTES ═══════════════════════ */

    function pageHeader(eyebrow, title, intro, actions = '') {
        return window.LCNDA_UI.pageHeader({title, help: intro || '', detail: !/^(LISTES|RÉGLAGES|RECHERCHE|STATISTIQUES)$/.test(eyebrow), actions: actions ? [actions] : []}); // K5 : l’en-tête unique (app-pages.js)
    }
    const isCurrent = token => token === S().workspaceToken && S().module === 'listes';
    /* H10 : petites aides communes aux listes Départs, Enfants placés et Poilus */
    const h10Fold = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const h10Year = v => { const m = String(v || '').match(/\b(\d{4})\b/); return m ? Number(m[1]) : 0; };
    const h10Words = q => h10Fold(q).split(/\s+/).filter(Boolean);
    const h10Has = (words, text) => !words.length || words.every(w => h10Fold(text).includes(w));
    const h10Period = (f, a, b) => { const from = h10Year(f.from), to = h10Year(f.to); if (!from && !to) return true; if (!a && !b) return false; return (!from || (b || a) >= from) && (!to || (a || b) <= to); };
    const h10Count = (n, total, one, many) => `${plural(n, one, many)}${n !== total ? ` sur ${fmt(total)}` : ''}`;
    const h10Cmp = (x, y) => String(x || '').localeCompare(String(y || ''), 'fr', {sensitivity: 'base', numeric: true});
    const h10PeriodFilters = (ph1, ph2) => [{id: 'from', group: 'Période', label: 'À partir de', type: 'date', placeholder: ph1, chipPrefix: 'Depuis'}, {id: 'to', group: 'Période', label: 'Jusqu’à', type: 'date', placeholder: ph2, chipPrefix: 'Jusqu’à'}];
    const h10NoMatch = what => A().emptyState({icon: '🔍', text: `Aucun ${what} ne correspond`, hint: 'Change les mots cherchés ou retire un filtre.'});

    /* ── Départs et émigration ── */
    ext.lists.voyages_list = async token => {
        const data = await api('voyages');
        if (!isCurrent(token)) return;
        const rows = data.voyages || [], UIx = window.LCNDA_UI, ws = A().$('#workspace');
        const destOf = v => (v.destination || v.arrival_port || '?').split(',')[0].trim();
        const destinations = {};
        rows.forEach(v => { const d = destOf(v); destinations[d] = (destinations[d] || 0) + 1; });
        ws.innerHTML = `<section class="page collection-page">${pageHeader('LISTES', 'Départs et émigration', 'Les branches parties au Québec, aux États-Unis, en Argentine, en Algérie… Chaque voyage se remplit depuis le bloc « Départs / émigration » de la fiche (case à cocher dans IDENTITÉ → Modifier la personne).', '<button type="button" class="button" data-h-voyage-add-list>＋ Voyage</button>')}
            ${rows.length ? '<div data-h10-bar></div><div data-h10-map></div><div data-h10-rows></div>' : A().emptyState({text: 'Aucun voyage pour l’instant', icon: '🚢', hint: 'Coche « Départs / émigration » sur une fiche (IDENTITÉ → Modifier la personne), puis ajoute le voyage dans son bloc.', action: {label: '＋ Voyage', attrs: 'data-empty-click="[data-h-voyage-add-list]"'}})}</section>`;
        ws.querySelector('[data-h-voyage-add-list]').addEventListener('click', () => openVoyageDialog(0, 0).catch(error => toast(error.message, 'error')));
        if (!rows.length) return;
        // H10 : la ligne « Québec (3) · Argentine (2) » devient la rubrique Destination ; la carte suit les filtres
        const bar = UIx.listBar({key: 'listes:voyages_list', search: {placeholder: 'Chercher… (personne, port, destination, navire)'},
            filters: [{id: 'dest', label: 'Destination', type: 'check', options: Object.entries(destinations).sort((x, y) => y[1] - x[1] || h10Cmp(x[0], y[0])).map(([d, n]) => [d, d, d, n])},
                {id: 'person', label: 'Personne', type: 'person', allowFree: false, chipPrefix: 'Voyageur :'}, ...h10PeriodFilters('1850', '1914')],
            view: {dflt: 'cards', what: 'voyages'},
            sort: {options: [['old', 'Les plus anciens (départ)'], ['recent', 'Les plus récents (départ)'], ['az', 'A → Z'], ['za', 'Z → A']], value: 'old'},
            onChange: () => paint()});
        ws.querySelector('[data-h10-bar]').replaceWith(bar);
        function paint() {
            const st = bar.state, f = st.filters, words = h10Words(st.q), pid = f.person && typeof f.person === 'object' ? Number(f.person.id) : 0;
            let list = rows.filter(v => (!f.dest?.length || f.dest.includes(destOf(v))) && (!pid || Number(v.person_id) === pid || (v.companion_people || []).some(c => Number(c.person_id) === pid))
                && h10Period(f, Number(v.departure_year) || h10Year(v.departure_date), h10Year(v.arrival_date) || Number(v.departure_year))
                && h10Has(words, [v.person_name, v.departure_port, v.arrival_port, v.destination, v.ship_name, v.stopovers, v.reason, ...(v.companion_people || []).map(c => A().personName?.(c.person) || '')].join(' ')));
            const yr = v => Number(v.departure_year) || h10Year(v.departure_date) || 0;
            const by = {old: (x, y) => (yr(x) || 9999) - (yr(y) || 9999), recent: (x, y) => yr(y) - yr(x), az: (x, y) => h10Cmp(x.person_name, y.person_name), za: (x, y) => h10Cmp(y.person_name, x.person_name)}[st.sort];
            if (by) list = [...list].sort(by);
            bar.setCount(h10Count(list.length, rows.length, 'voyage', 'voyages'));
            ws.querySelector('[data-h10-map]').innerHTML = list.length ? voyagePaths(list) : '';
            ws.querySelector('[data-h10-rows]').innerHTML = !list.length ? h10NoMatch('voyage') : st.view === 'cards' ? `<div class="h-records h-records-grid">${list.map(v => voyageCardHtml(v, {withPerson: true})).join('')}</div>`
                : UIx.rowsHtml(list.map(v => ({thumb: '<span class="ui-card-ico">🚢</span>', name: voyageTitle(v), open: `data-h-voyage-edit="${v.id}" data-h-voyage-person="${v.person_id}"`,
                    lines: [v.person_name, v.ship_name ? `navire ${v.ship_name}` : '', destOf(v) !== '?' ? `vers ${destOf(v)}` : ''], actions: tools(`data-h-voyage-edit="${v.id}" data-h-voyage-person="${v.person_id}"`, `data-h-voyage-delete="${v.id}"`, 'ce voyage')})));
            A().bindTableLinks?.();
        }
        paint();
    };

    /* ── Enfants placés ── */
    ext.lists.placements_list = async token => {
        const data = await api('placements');
        if (!isCurrent(token)) return;
        const rows = data.placements || [], UIx = window.LCNDA_UI, ws = A().$('#workspace');
        ws.innerHTML = `<section class="page collection-page">${pageHeader('LISTES', 'Enfants placés', 'Enfants mis en nourrice, abandonnés ou recueillis par l’hospice : lieu et durée du placement. Beaucoup d’enfants de Paris partaient en nourrice dans le Morvan.', '<button type="button" class="button" data-h-placement-add-list>＋ Placement</button>')}
            ${rows.length ? '<div data-h10-bar></div><div data-h10-map></div><div data-h10-rows></div>' : A().emptyState({text: 'Aucun placement pour l’instant', icon: '👶', hint: 'Coche « Enfant placé » sur une fiche (IDENTITÉ → Modifier la personne), puis ajoute le placement dans son bloc.', action: {label: '＋ Placement', attrs: 'data-empty-click="[data-h-placement-add-list]"'}})}</section>`;
        ws.querySelector('[data-h-placement-add-list]').addEventListener('click', () => openPlacementDialog(0, 0).catch(error => toast(error.message, 'error')));
        if (!rows.length) return;
        const kinds = {}; rows.forEach(r => { kinds[r.kind] = (kinds[r.kind] || 0) + 1; });
        const days = v => { const t = String(v || ''); const m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5; const d = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (d) return Date.UTC(+d[3], +d[2] - 1, +d[1]) / 864e5; const y = h10Year(t); return y ? Date.UTC(y, 0, 1) / 864e5 : null; };
        const span = r => { const a = days(r.start_date) ?? (r.start_year ? Date.UTC(+r.start_year, 0, 1) / 864e5 : null), b = days(r.end_date) ?? (r.end_year ? Date.UTC(+r.end_year, 0, 1) / 864e5 : null); return a !== null && b !== null && b >= a ? b - a : -1; };
        const bar = UIx.listBar({key: 'listes:placements_list', search: {placeholder: 'Chercher… (enfant, lieu, nourrice, institution)'},
            filters: [{id: 'kind', label: 'Situation', type: 'check', options: Object.entries(placementKinds).filter(([k]) => kinds[k]).map(([k, l]) => [k, l, l, kinds[k]])},
                {id: 'place', label: 'Lieu', type: 'place', chipPrefix: 'À :'}, ...h10PeriodFilters('1850', '1914')],
            sort: {options: [['recent', 'Les plus récents'], ['old', 'Les plus anciens'], ['az', 'A → Z'], ['za', 'Z → A'], ['start', 'Date de début'], ['duration', 'Durée (les plus longs d’abord)']], value: 'start'},
            onChange: () => paint()});
        ws.querySelector('[data-h10-bar]').replaceWith(bar);
        function paint() {
            const st = bar.state, f = st.filters, words = h10Words(st.q), place = f.place ? h10Fold(typeof f.place === 'object' ? f.place.title : String(f.place).replace(/^txt:/, '')).split(/[,(]/)[0].trim() : '';
            let list = rows.filter(r => (!f.kind?.length || f.kind.includes(r.kind)) && (!place || h10Fold(r.place_text).includes(place)) && h10Period(f, Number(r.start_year) || 0, Number(r.end_year) || 0)
                && h10Has(words, [r.person_name, r.place_text, r.origin_text, r.nurse_name, r.nurse_person_name, r.institution, r.kind_label].join(' ')));
            const upd = r => r.updated_at || r.created_at || '';
            const by = {recent: (x, y) => h10Cmp(upd(y), upd(x)), old: (x, y) => h10Cmp(upd(x), upd(y)), az: (x, y) => h10Cmp(x.person_name, y.person_name), za: (x, y) => h10Cmp(y.person_name, x.person_name),
                start: (x, y) => (Number(x.start_year) || 9999) - (Number(y.start_year) || 9999) || h10Cmp(x.start_date, y.start_date), duration: (x, y) => span(y) - span(x)}[st.sort];
            if (by) list = [...list].sort(by);
            bar.setCount(h10Count(list.length, rows.length, 'placement', 'placements'));
            ws.querySelector('[data-h10-map]').innerHTML = list.length ? placementMap(list) : '';
            ws.querySelector('[data-h10-rows]').innerHTML = list.length ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th><button data-sort-column="0" data-sort-key="child">Enfant</button></th><th><button data-sort-column="1">Situation</button></th><th><button data-sort-column="2">Lieu</button></th><th><button data-sort-column="3" data-sort-key="start">Période</button></th><th><button data-sort-column="4" data-sort-key="duration">Durée</button></th><th><button data-sort-column="5">Nourrice / institution</button></th><th></th></tr></thead><tbody>${list.map(r => `<tr><td>${personLink(r.person_id, r.person_name)}</td><td>${esc(r.kind_label)}</td><td>${esc(r.place_text)}${r.origin_text ? `<br><small>depuis ${esc(r.origin_text)}</small>` : ''}</td><td>${esc([r.start_date, r.end_date].filter(Boolean).join(' → '))}</td><td>${esc(r.duration)}</td><td>${esc([r.nurse_person_name, r.nurse_name, r.institution].filter(Boolean).join(' · '))}</td><td>${tools(`data-h-placement-edit="${r.id}" data-h-placement-person="${r.person_id}"`, `data-h-placement-delete="${r.id}"`, 'ce placement')}</td></tr>`).join('')}</tbody></table></div>` : h10NoMatch('placement');
            bar.sortColumns?.(ws.querySelector('[data-h10-rows] table'), {child: ['az', 'za'], start: ['start'], duration: [null, 'duration']}); // cliquer un titre de colonne met « Trier » à jour
        }
        paint();
    };

    /* ── Armoiries ── */
    /* H10 : la barre commune (🔍 · Filtrer ▾ · Liste | Fiches · Trier), retenue pour chaque liste ; une liste vide montre seulement la grande boîte K10 */
    const UIx = () => window.LCNDA_UI, LM = () => window.LCNDA_UI.listMatch;
    const labelIds = labels => (labels || []).map(l => Number(l.id));
    const labelNames = labels => (labels || []).map(l => l.name);
    const B4 = [['recent', 'Les plus récents'], ['old', 'Les plus anciens'], ['az', 'A → Z'], ['za', 'Z → A']];
    const B4F = [['recent', 'Les plus récentes'], ['old', 'Les plus anciennes'], ['az', 'A → Z'], ['za', 'Z → A']];
    const whenOf = r => r.updated_at || r.created_at || '';
    /** pose la barre (ou la retire quand la liste est tout à fait vide) ; paint(bar) redessine seulement les lignes */
    function h10Bar(slot, box, total, opts, paint, emptyHtml) {
        if (!total) { slot?.remove(); box.innerHTML = emptyHtml; return null; }
        const bar = UIx().listBar({...opts, onChange: () => paint(bar)});
        slot.replaceWith(bar); paint(bar); return bar;
    }
    const noMatch = text => A().emptyState({icon: '🔍', text, hint: 'Change les mots cherchés ou retire un filtre (« Tout effacer »).'});
    ext.lists.coats_of_arms = async token => {
        const data = await api('coats_of_arms');
        if (!isCurrent(token)) return;
        const all = data.coats || [];
        registerCoatMedia(all);
        const ws = A().$('#workspace');
        ws.innerHTML = `<section class="page collection-page">${UIx().pageHeader({title: 'Armoiries', help: 'Les blasons de ta famille : l’image, la description dans la langue des héraldistes (« d’azur à trois fleurs de lys d’or »), la devise et les personnes qui l’ont porté. Sur une fiche, coche « Noblesse / blason » pour l’afficher.', primary: '<button type="button" class="button" data-h-coat-edit="0">＋ Armoiries</button>'})}
            <div data-h-coats-bar></div><div data-h-coats-list></div></section>`;
        const box = ws.querySelector('[data-h-coats-list]'), n = fn => all.filter(fn).length, hasImg = c => !!coatImage(c);
        const item = (c, view) => { const img = coatImage(c), who = (c.people || []).map(l => A().personName(l.person));
            return {thumb: img ? A().mediaThumbHtml(img) : '<span class="ui-card-ico" aria-hidden="true">🛡️</span>', name: c.title, open: `data-h-coat-edit="${c.id}"`,
                lines: [c.blazon ? `« ${c.blazon} »` : i18n('Blasonnement à écrire'), [c.motto ? i18n('Devise : {x}', {x: c.motto}) : '', who.length ? i18n('Porté par {list}', {list: who.join(', ')}) : ''].filter(Boolean).join(' · ')],
                badges: [c.title_of_nobility ? {text: c.title_of_nobility, kind: 'grey'} : null, LC(c.labels)].filter(Boolean), when: whenOf(c), whenLabel: 'Modifié',
                menu: [`<button type="button" data-h-coat-edit="${c.id}">✎ Modifier</button>`, `<button type="button" class="danger" data-h-coat-delete="${c.id}" data-h-coat-person="0">🗑 Supprimer</button>`],
                actions: view === 'list' ? tools(`data-h-coat-edit="${c.id}"`, `data-h-coat-delete="${c.id}" data-h-coat-person="0"`, 'ces armoiries') : ''}; };
        h10Bar(ws.querySelector('[data-h-coats-bar]'), box, all.length, {key: 'listes:coats_of_arms', search: {placeholder: 'Chercher… (nom, blasonnement, devise, famille)', value: S().hCoatsQuery || ''},
            filters: [{id: 'person', label: 'Porteur', type: 'person', chipPrefix: '👤 Porté par', allowFree: false},
                {id: 'img', label: 'Image', type: 'radio', dflt: '', options: [['', 'Toutes'], ['yes', i18n('Avec l’image du blason ({n})', {n: n(hasImg)}), '🖼 Avec image'], ['no', i18n('Sans image ({n})', {n: n(c => !hasImg(c))}), 'Sans image']]},
                {id: 'label', label: 'Étiquette', kind: 'label', allowFree: false, chipPrefix: '🏷'}],
            view: {dflt: 'cards', what: 'armoiries'}, sort: {options: B4F, value: 'az'}}, bar => {
            const {q, filters: f, sort, view} = bar.state;
            const rows = UIx().sortItems(all.filter(c => LM().text(q, c.title, c.blazon, c.motto, c.title_of_nobility, (c.people || []).map(l => A().personName(l.person)))
                && LM().pick(f.person, (c.people || []).map(l => l.person.id), []) && (!f.img || (f.img === 'yes') === hasImg(c)) && LM().pick(f.label, labelIds(c.labels), labelNames(c.labels))), sort, {name: c => c.title, date: whenOf});
            bar.setCount(rows.length === all.length ? plural(all.length, 'armoirie', 'armoiries') : `${plural(rows.length, 'armoirie', 'armoiries')} sur ${fmt(all.length)}`);
            box.innerHTML = rows.length ? UIx().itemsHtml(view, rows.map(c => item(c, view))) : noMatch('Aucune armoirie ne correspond');
        }, A().emptyState({text: 'Aucune armoirie pour l’instant', icon: '🛡️', hint: 'Image du blason, blasonnement, porteurs.', action: {label: '＋ Armoiries', attrs: 'data-h-coat-edit="0"'}}));
    };

    /* ── Poilus ── */
    ext.lists.poilus_list = async token => {
        const data = await api('poilus');
        if (!isCurrent(token)) return;
        const rows = data.poilus || [], UIx = window.LCNDA_UI, ws = A().$('#workspace');
        ws.innerHTML = `<section class="page collection-page">${pageHeader('LISTES', 'Poilus 14-18', 'Les soldats de la Grande Guerre : leurs unités et, pour chaque date importante (blessure, disparition…), le lien vers le journal de marche de leur régiment ce jour-là.')}
            ${rows.length ? '<div data-h10-bar></div><div data-h10-rows></div>' : A().emptyState({text: 'Aucun poilu pour l’instant', icon: '🎖️', hint: 'Coche « Poilu 14-18 » dans IDENTITÉ → Modifier la personne, puis saisis son parcours.'})}</section>`;
        if (!rows.length) return;
        // H10 : chercher un nom, un régiment, un lieu ; filtrer par « Mort pour la France », unité, devenir
        const mpf = r => r.person?.mort_pour_la_france === 'yes', unitsOf = r => [...new Set((r.units || []).map(u => String(u.unit_name || '').trim()).filter(Boolean))];
        const FATES = [['blesse', 'Blessé'], ['disparu', 'Disparu'], ['prisonnier', 'Prisonnier']], hasKind = (r, k) => (r.events || []).some(e => e.kind === k);
        const units = {}; rows.forEach(r => unitsOf(r).forEach(u => { units[u] = (units[u] || 0) + 1; }));
        const bar = UIx.listBar({key: 'listes:poilus_list', search: {placeholder: 'Chercher… (nom, régiment, lieu)'},
            filters: [{id: 'mpf', label: 'Mort pour la France', type: 'check', text: i18n('Mort pour la France ({n})', {n: rows.filter(mpf).length})},
                {id: 'unit', label: 'Régiment, unité', type: 'check', options: Object.keys(units).sort(h10Cmp).map(u => [u, u, u, units[u]])},
                {id: 'fate', label: 'Devenir', type: 'check', options: FATES.map(([k, l]) => [k, l, l, rows.filter(r => hasKind(r, k)).length])}],
            view: {dflt: 'list', what: 'poilus'},
            sort: {options: [['recent', 'Les plus récents'], ['old', 'Les plus anciens'], ['az', 'A → Z'], ['za', 'Z → A'], ['unit', 'Par régiment']], value: 'az'},
            onChange: () => paint()});
        ws.querySelector('[data-h10-bar]').replaceWith(bar);
        const nm = r => `${r.person?.last_name || ''} ${r.person?.first_name || ''}`, upd = r => r.person?.updated_at || '';
        const fateText = r => { const hurt = (r.events || []).find(e => ['tue', 'disparu', 'prisonnier', 'blesse', 'gaze'].includes(e.kind)); return mpf(r) ? 'Mort pour la France' : hurt ? `${hurt.kind_label || ''}${hurt.event_date ? ' le ' + dateFr(hurt.event_date) : ''}` : ''; };
        function paint() {
            const st = bar.state, f = st.filters, words = h10Words(st.q);
            let list = rows.filter(r => (!f.mpf || mpf(r)) && (!f.unit?.length || unitsOf(r).some(u => f.unit.includes(u))) && (!f.fate?.length || f.fate.some(k => hasKind(r, k)))
                && h10Has(words, [A().personName(r.person), ...unitsOf(r), ...(r.events || []).map(e => e.place_text || '')].join(' ')));
            const by = {recent: (x, y) => h10Cmp(upd(y), upd(x)), old: (x, y) => h10Cmp(upd(x), upd(y)), az: (x, y) => h10Cmp(nm(x), nm(y)), za: (x, y) => h10Cmp(nm(y), nm(x)), unit: (x, y) => h10Cmp(unitsOf(x)[0] || '~', unitsOf(y)[0] || '~') || h10Cmp(nm(x), nm(y))}[st.sort];
            if (by) list = [...list].sort(by);
            bar.setCount(h10Count(list.length, rows.length, 'poilu', 'poilus'));
            ws.querySelector('[data-h10-rows]').innerHTML = !list.length ? h10NoMatch('poilu') : st.view === 'cards'
                ? UIx.cardsHtml(list.map(r => ({thumb: UIx.avatar ? UIx.avatar(r.person, 88) : '<span class="ui-card-ico">🎖️</span>', name: A().personName(r.person), open: `data-h-person="${r.person.id}"`,
                    lines: [unitsOf(r).join(' · ') || 'Unité à saisir', fateText(r)], badges: mpf(r) ? [{text: 'Mort pour la France', kind: 'black'}] : [],
                    menu: [`<button type="button" data-h-poilu-edit="${r.person.id}">✎ Modifier le parcours</button>`]})))
                : list.map(r => `<article class="h-record"><header><div>${chip(r.person)}${mpf(r) ? ' <span class="collection-kind">Mort pour la France</span>' : ''}</div>${tools(`data-h-poilu-edit="${r.person.id}"`, `data-h-poilu-clear="${r.person.id}"`, 'ce parcours')}</header>${poiluHtml(r, r.person)}</article>`).join('');
            A().bindTableLinks();
        }
        paint();
    };

    /* ── Inventaires après décès ── */
    ext.lists.probate = async (token, editOverride = null) => {
        const data = await api('probate_inventories');
        if (!isCurrent(token)) return;
        const rows = data.inventories || [];
        const pending = S().hEdit?.list === 'probate' ? S().hEdit : null;
        S().hEdit = null;
        const edit = editOverride || pending;
        let editing = null;
        if (edit) editing = edit.id ? rows.find(r => Number(r.id) === Number(edit.id)) : {id: 0, person_id: edit.personId || 0, currency: 'livre', items: [], media: []};
        if (editing && !editing.person && editing.person_id) { try { editing.person = (await api('person', {id: editing.person_id})).person; } catch (_) {} }
        A().$('#workspace').innerHTML = `<section class="page collection-page">${UIx().pageHeader({title: 'Inventaires après décès', help: 'Saisis un inventaire pièce par pièce (meubles, bétail, outils, linge…) avec la valeur de chaque objet. Le total est converti en journées de travail d’un journalier pour comparer la richesse d’une génération à l’autre (Graphiques → Statistiques → Richesse).',
                primary: '<button type="button" class="button" data-h-probate-new>＋ Inventaire</button>', more: ['<button type="button" class="button secondary" data-h-probate-compare>📊 Comparer les générations</button>']})}
            ${editing ? probateFormHtml(editing) : ''}<div data-h-probate-bar></div><div data-h-probate-list></div></section>`;
        const ws = A().$('#workspace'), box = ws.querySelector('[data-h-probate-list]');
        const CUR = {livre: 'Livres tournois', franc: 'Francs', nf: 'Nouveaux francs'}, days = r => workDays(r.net, r.currency, r.year) || 0;
        const SORTS = {date: (a, b) => (a.year || 9999) - (b.year || 9999), rich: (a, b) => Number(b.net || 0) - Number(a.net || 0), days: (a, b) => days(b) - days(a)};
        h10Bar(ws.querySelector('[data-h-probate-bar]'), box, rows.length, {key: 'listes:probate', search: {placeholder: 'Chercher… (personne, notaire, lieu)'},
            filters: [{id: 'person', label: 'Personne', type: 'person', chipPrefix: '👤', allowFree: false},
                {id: 'place', label: 'Lieu', type: 'place', chipPrefix: '📍'},
                {id: 'from', group: 'Période', label: 'À partir de', type: 'date', placeholder: '« 1750 »', chipPrefix: 'Depuis'}, {id: 'to', group: 'Période', label: 'Jusqu’à', type: 'date', placeholder: '« 1800 »', chipPrefix: 'Jusqu’à'},
                {id: 'currency', label: 'Monnaie', type: 'check', options: Object.entries(CUR).filter(([k]) => rows.some(r => r.currency === k)).map(([k, l]) => [k, `${l} (${rows.filter(r => r.currency === k).length})`, l])},
                {id: 'label', label: 'Étiquette', kind: 'label', allowFree: false, chipPrefix: '🏷'}],
            sort: {options: [...B4, ['date', 'Date de l’acte'], ['rich', 'Le plus riche (net)'], ['days', 'Le plus de journées de travail']], value: 'date'}}, bar => {
            const {q, filters: f, sort} = bar.state;
            let list = rows.filter(r => LM().text(q, r.person_name, r.notary, r.place_text, r.reference) && LM().pick(f.person, [r.person_id], []) && LM().pick(f.place, [], [r.place_text])
                && LM().period(f.from, f.to, r.year || r.date_text) && (!(f.currency || []).length || f.currency.includes(r.currency)) && LM().pick(f.label, labelIds(r.labels), labelNames(r.labels)));
            list = SORTS[sort] ? [...list].sort(SORTS[sort]) : UIx().sortItems(list, sort, {name: r => r.person_name, date: whenOf});
            bar.setCount(list.length === rows.length ? plural(rows.length, 'inventaire', 'inventaires') : `${plural(list.length, 'inventaire', 'inventaires')} sur ${fmt(rows.length)}`);
            box.innerHTML = list.length ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th><button data-sort-column="0" data-sort-key="person">Personne</button></th><th><button data-sort-column="1" data-sort-key="date">${i18n('Date')}</button></th><th><button data-sort-column="2">Notaire</button></th><th><button data-sort-column="3">Total</button></th><th><button data-sort-column="4" data-sort-key="net">Net</button></th><th><button data-sort-column="5" data-sort-key="days">Journées de travail</button></th><th></th></tr></thead><tbody>${list.map(r => { const d = days(r); return `<tr><td>${personLink(r.person_id, r.person_name)}${LC(r.labels)}</td><td data-sort-value="${r.year || 9999}">${esc(r.date_text)}</td><td>${esc(r.notary)}</td><td data-sort-value="${Number(r.total || 0)}">${esc(moneyText(r.total, r.currency))}</td><td data-sort-value="${Number(r.net || 0)}">${esc(moneyText(r.net, r.currency))}</td><td data-sort-value="${d}">${d ? fmt(d) : '—'}</td><td>${tools(`data-h-probate-edit="${r.id}"`, `data-h-probate-delete="${r.id}"`, 'cet inventaire')}</td></tr>`; }).join('')}</tbody></table></div>` : noMatch('Aucun inventaire ne correspond');
            bar.sortColumns(box.querySelector('table'), {person: ['az', 'za'], date: ['date'], net: [null, 'rich'], days: [null, 'days']});
            box.querySelectorAll('[data-h-probate-edit]').forEach(b => b.addEventListener('click', () => ext.lists.probate(++S().workspaceToken, {id: Number(b.dataset.hProbateEdit)})));
            A().bindTableLinks();
        }, editing ? '' : A().emptyState({text: 'Aucun inventaire après décès pour l’instant', icon: '📜', action: {label: '＋ Inventaire', attrs: 'data-h-probate-new'}}));
        ws.querySelectorAll('[data-h-probate-new]').forEach(b => b.addEventListener('click', () => ext.lists.probate(++S().workspaceToken, {id: 0})));
        ws.querySelector('[data-h-probate-compare]').addEventListener('click', () => { S().graphTab = 'stats'; S().graphStatsType = 'probate_wealth'; A().setModule('graphiques'); });
        if (editing) bindProbateForm(editing);
    };
    function probateItemRow(it = {}) {
        return `<tr class="h-item-row"><td><input name="room" value="${esc(it.room || '')}" list="h-rooms" placeholder="Cuisine"></td><td><select name="category">${Object.entries(probateCategories).map(([k, l]) => `<option value="${k}" ${it.category === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></td><td><input name="description" value="${esc(it.description || '')}" placeholder="Une table de noyer avec ses deux bancs"></td><td><input name="quantity" value="${esc(it.quantity || '')}" placeholder="1" class="h-narrow"></td><td><input name="value_text" value="${esc(it.value_text || '')}" placeholder="3 l 10 s" class="h-narrow"></td><td class="h-item-eur" data-h-item-eur></td><td><button type="button" class="button small secondary" data-h-row-remove aria-label="Retirer">✕</button></td></tr>`;
    }
    function probateFormHtml(inv) {
        const f = k => esc(inv[k] || '');
        return `<form class="maintenance-panel collection-form" id="h-probate-form"><h3>${inv.id ? 'Modifier l’inventaire' : 'Nouvel inventaire après décès'}</h3>
            <div class="form-grid"><div><span class="pk-lab">La personne décédée</span>${personPick('person_id', inv.person)}</div><label>${i18n('Date')}<input name="date_text" data-ui-date value="${f('date_text')}" placeholder="12 mars 1782"></label>
            <label>Notaire<input name="notary" value="${f('notary')}" placeholder="Me Dubois, notaire à Tulle"></label><label>Lieu<input name="place_text" value="${f('place_text')}"></label>
            <label>Monnaie<select name="currency"><option value="livre" ${inv.currency === 'livre' ? 'selected' : ''}>Livres tournois (l, s, d)</option><option value="franc" ${inv.currency === 'franc' ? 'selected' : ''}>Francs</option><option value="nf" ${inv.currency === 'nf' ? 'selected' : ''}>Nouveaux francs (1960-2001)</option></select></label><label>${i18n('Cote')}<input name="reference" value="${f('reference')}" placeholder="AD19, 3 E 1234"></label></div>
            <h4>Objets, pièce par pièce</h4><p class="muted">Valeur : « 12 l 5 s 3 d » (livres, sols, deniers), « 12 livres 5 sols », ou un nombre (« 152,50 »). La catégorie « Dettes » est déduite du total.</p>
            <table class="data-table h-items"><thead><tr><th>Pièce</th><th>Catégorie</th><th>Objet</th><th>Qté</th><th>Valeur</th><th title="${esc(i18n('Ordre de grandeur : indice des prix de l’INSEE après 1901, prix des denrées avant'))}">${i18n('≈ € d’aujourd’hui')}</th><th></th></tr></thead><tbody data-h-rows="items">${(inv.items?.length ? inv.items : [{}, {}, {}]).map(probateItemRow).join('')}</tbody></table>
            <datalist id="h-rooms"><option>Cuisine</option><option>Chambre</option><option>Grenier</option><option>Cave</option><option>Écurie</option><option>Étable</option><option>Grange</option><option>Boutique</option><option>Atelier</option><option>Cour</option></datalist>
            <p><button type="button" class="button small secondary" data-h-item-add>＋ Ligne</button> <button type="button" class="button small secondary" data-h-item-add5>+ 5 lignes</button> <strong class="h-probate-live"></strong></p>
            <label class="h-block-label">${i18n('Notes')}<textarea name="notes" rows="2">${f('notes')}</textarea></label>
            <h4>Scans de l’inventaire</h4>${mediaEditorHtml('probate_inventory', inv.id, inv.media, [['', 'Pages de l’inventaire']])}
            ${LP('probate_inventory', inv.labels)}<div class="page-actions action-zone"><button class="button" type="submit">Enregistrer</button><button class="button secondary" type="button" data-h-probate-cancel>Annuler</button>${inv.id ? '<button class="button secondary danger" type="button" data-h-probate-delete>Supprimer</button>' : ''}</div></form>`;
    }
    function bindProbateForm(inv) {
        const form = A().$('#h-probate-form');
        bindMediaEditor(form); form.scrollIntoView({block: 'start'});
        const live = () => {
            const cur = form.elements.currency.value; let total = 0, debts = 0;
            const year = yearOf(form.elements.date_text.value);
            form.querySelectorAll('.h-item-row').forEach(r => { const v = parseAmount(r.querySelector('[name=value_text]').value) || 0; if (r.querySelector('[name=category]').value === 'dettes') debts += v; else total += v;
                const ce = r.querySelector('[data-h-item-eur]'), eu = v ? euroToday(v, cur, year) : null; if (ce) ce.textContent = eu != null ? window.LCNDA_AUTREFOIS.euroText(eu) : ''; });
            const days = workDays(total - debts, cur, year), eur = euroToday(total - debts, cur, year);
            form.querySelector('.h-probate-live').textContent = `${i18n('Total {x}', {x: moneyText(total, cur)})}${debts ? ` − ${i18n('dettes {x}', {x: moneyText(debts, cur)})} = ${moneyText(total - debts, cur)}` : ''}${days ? ` ≈ ${i18n('{n} journées de travail', {n: fmt(days)})}` : ''}${eur != null ? ` · ${i18n('{x} d’aujourd’hui', {x: window.LCNDA_AUTREFOIS.euroText(eur)})}` : ''}`;
        };
        form.addEventListener('input', live); live();
        form.querySelector('[data-h-item-add]').addEventListener('click', () => { form.querySelector('[data-h-rows=items]').insertAdjacentHTML('beforeend', probateItemRow()); });
        form.querySelector('[data-h-item-add5]').addEventListener('click', () => { form.querySelector('[data-h-rows=items]').insertAdjacentHTML('beforeend', [1, 2, 3, 4, 5].map(() => probateItemRow()).join('')); });
        form.addEventListener('click', () => setTimeout(live, 0));
        form.querySelector('[data-h-probate-cancel]').addEventListener('click', () => A().renderList());
        form.querySelector('[data-h-probate-delete]')?.addEventListener('click', async () => { if (!await A().confirmBox('', {title: 'Supprimer cet inventaire après décès ?', okLabel: 'Supprimer l’inventaire'})) return; await api('delete_probate_inventory', {}, {method: 'POST', body: {id: inv.id}}); toast('Supprimé.'); A().renderList(); });
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const v = values(form);
            const personId = Number(form.querySelector('[name=person_id]').value);
            if (!personId) return window.LCNDA_UI.fail(form.querySelector('[name=person_id], [name=branch_person]'), 'Choisis la personne (dans les suggestions).');
            const items = [...form.querySelectorAll('.h-item-row')].map(r => Object.fromEntries(['room', 'category', 'description', 'quantity', 'value_text'].map(k => [k, r.querySelector(`[name=${k}]`).value])));
            try {
                const saved = await api('save_probate_inventory', {}, {method: 'POST', body: {id: inv.id, person_id: personId, date_text: v.date_text, notary: v.notary, place_text: v.place_text, currency: v.currency, reference: v.reference, notes: v.notes, items}});
                await uploadMediaEditor(form, 'probate_inventory', saved.result.id);
                toast('Inventaire enregistré.'); A().renderList();
            } catch (error) { toast(error.message, 'error'); }
        });
    }

    /* ── Papiers de famille ── */
    const paperKinds = ['Livret de famille', 'Acte ancien', 'Acte notarié', 'Lettre', 'Carte postale', 'Photo papier', 'Diplôme', 'Livret militaire', 'Carte d’identité', 'Passeport', 'Faire-part', 'Image pieuse', 'Livre de comptes', 'Journal intime', 'Autre'];
    ext.lists.family_papers = async (token, editOverride = null) => {
        const data = await api('family_papers');
        if (!isCurrent(token)) return;
        const rows = data.papers || [];
        const editing = editOverride ? (editOverride.id ? rows.find(r => Number(r.id) === Number(editOverride.id)) : {id: 0, class_number: data.next_number, people: [], media: []}) : null;
        const locations = [...new Set(rows.map(r => r.storage_location).filter(Boolean))];
        A().$('#workspace').innerHTML = `<section class="page collection-page">${UIx().pageHeader({title: 'Papiers de famille', help: 'L’inventaire de tes originaux papier (livrets de famille, actes anciens, lettres, photos papier) : où chacun est rangé, son numéro de classement, une étiquette à imprimer et à coller sur la chemise, et le lien vers son scan.',
                primary: '<button type="button" class="button" data-h-paper-new>＋ Document</button>', actions: rows.length ? ['<button type="button" class="button secondary" data-h-paper-printmenu aria-haspopup="menu">🖨 Imprimer ▾</button>'] : []})}
            ${editing ? paperFormHtml(editing, locations) : ''}<div data-h-papers-bar></div><div data-h-papers-list></div></section>`;
        const ws = A().$('#workspace'), box = ws.querySelector('[data-h-papers-list]');
        let shownRows = rows;
        const opts = (get, empty) => { const c = new Map(); rows.forEach(r => { const k = get(r) || ''; c.set(k, (c.get(k) || 0) + 1); }); return [...c.entries()].sort((a, b) => (a[0] ? a[0] : '￿').localeCompare(b[0] ? b[0] : '￿', 'fr', {numeric: true})).map(([k, n]) => [k || '__none', `${k || empty} (${n})`, k || empty]); };
        const hasScan = r => !!(r.media || []).length, numCmp = (a, b) => String(a.class_number || '').localeCompare(String(b.class_number || ''), 'fr', {numeric: true, sensitivity: 'base'});
        const SORTS = {num: numCmp, date: (a, b) => (LM().year(a.date_text) || 9999) - (LM().year(b.date_text) || 9999) || numCmp(a, b)};
        const head = `<thead><tr><th><input type="checkbox" data-h-paper-all title="Tout cocher"></th><th><button data-sort-column="1" data-sort-key="num">N°</button></th><th><button data-sort-column="2" data-sort-key="title">Document</button></th><th><button data-sort-column="3" data-sort-key="date">${i18n('Date')}</button></th><th><button data-sort-column="4">Chez</button></th><th>Personnes</th><th>Scan</th><th></th></tr></thead>`;
        const line = r => `<tr><td><input type="checkbox" data-h-paper-check="${r.id}"></td><td><span class="h-paper-number">${esc(r.class_number)}</span></td><td><strong>${esc(r.title)}</strong>${LC(r.labels)}${r.kind ? `<br><small>${esc(r.kind)}</small>` : ''}${r.condition_text ? `<br><small class="muted">${i18n('État : {x}', {x: esc(r.condition_text)})}</small>` : ''}</td><td data-sort-value="${LM().year(r.date_text) || 9999}">${esc(r.date_text)}</td><td>${esc(r.holder_text)}</td><td>${(r.people || []).map(chip).join('<br>')}</td><td>${thumbs('paper-' + r.id, r.media, {emptyText: 'pas de scan'})}</td><td>${tools(`data-h-paper-edit="${r.id}"`, `data-h-paper-delete="${r.id}"`, 'ce document')}</td></tr>`;
        const card = r => { const scan = (r.media || []).find(m => m.media_type === 'image');
            return {thumb: scan ? A().mediaThumbHtml(scan) : '<span class="ui-card-ico" aria-hidden="true">📄</span>', name: r.title, open: `data-h-paper-edit="${r.id}"`,
                lines: [[r.kind, r.date_text].filter(Boolean).join(' · '), [r.storage_location ? `📦 ${r.storage_location}` : '', r.holder_text ? `chez ${r.holder_text}` : ''].filter(Boolean).join(' · ')],
                badges: [r.class_number ? {text: r.class_number, kind: 'grey'} : null, hasScan(r) ? null : {text: 'pas de scan', kind: 'yellow'}, LC(r.labels)].filter(Boolean), when: whenOf(r), whenLabel: 'Modifié',
                menu: [`<button type="button" data-h-paper-edit="${r.id}">✎ Modifier</button>`, `<button type="button" class="danger" data-h-paper-delete="${r.id}">🗑 Supprimer</button>`]}; };
        h10Bar(ws.querySelector('[data-h-papers-bar]'), box, rows.length, {key: 'listes:family_papers', search: {placeholder: 'Chercher… (titre, n°, rangement, chez qui)', value: S().hPapersQuery || ''},
            filters: [{id: 'kind', label: 'Sorte', type: 'check', options: opts(r => r.kind, 'Sans sorte')},
                {id: 'box', label: 'Rangement', type: 'check', options: opts(r => r.storage_location, 'Rangement à préciser').map(o => [o[0], o[1], `📦 ${o[2]}`])},
                {id: 'holder', label: 'Chez qui', type: 'check', options: opts(r => r.holder_text, 'Pas précisé').map(o => [o[0], o[1], `Chez ${o[2]}`])},
                {id: 'person', label: 'Personne', type: 'person', chipPrefix: '👤', allowFree: false},
                {id: 'scan', label: 'Scan', type: 'radio', dflt: '', options: [['', 'Tous'], ['yes', i18n('Avec un scan ({n})', {n: rows.filter(hasScan).length}), '📄 Avec scan'], ['no', i18n('Sans scan ({n})', {n: rows.filter(r => !hasScan(r)).length}), 'Sans scan']]},
                {id: 'label', label: 'Étiquette', kind: 'label', allowFree: false, chipPrefix: '🏷'}],
            view: {dflt: 'list', what: 'documents'}, sort: {options: [['num', 'N° de classement'], ...B4, ['date', 'Date du document']], value: 'num'}}, bar => {
            const {q, filters: f, sort, view} = bar.state, inSet = (sel, v) => !(sel || []).length || sel.includes(v || '__none');
            let list = rows.filter(r => LM().text(q, r.title, r.class_number, r.storage_location, r.holder_text, r.kind) && inSet(f.kind, r.kind) && inSet(f.box, r.storage_location) && inSet(f.holder, r.holder_text)
                && LM().pick(f.person, r.people_ids || (r.people || []).map(p => p.id), []) && (!f.scan || (f.scan === 'yes') === hasScan(r)) && LM().pick(f.label, labelIds(r.labels), labelNames(r.labels)));
            list = SORTS[sort] ? [...list].sort(SORTS[sort]) : UIx().sortItems(list, sort, {name: r => r.title, date: whenOf});
            shownRows = list;
            bar.setCount(list.length === rows.length ? plural(rows.length, 'document', 'documents') : `${plural(list.length, 'document', 'documents')} sur ${fmt(rows.length)}`);
            if (!list.length) { box.innerHTML = noMatch('Aucun document ne correspond'); return; }
            if (view === 'cards') { box.innerHTML = UIx().cardsHtml(list.map(card)); return; }
            // en Liste : un tableau par rangement (« 📦 Boîte 3 »), rangé comme dit « Trier »
            const groups = new Map(); list.forEach(r => { const k = r.storage_location || 'Rangement à préciser'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
            box.innerHTML = [...groups.entries()].map(([loc, g]) => `<h3>📦 ${esc(loc)} <small>(${g.length})</small></h3><div class="data-table-wrap"><table class="data-table h-papers">${head}<tbody>${g.map(line).join('')}</tbody></table></div>`).join('');
            box.querySelectorAll('table').forEach(t => bar.sortColumns(t, {num: ['num'], title: ['az', 'za'], date: ['date']}));
            box.querySelectorAll('[data-h-paper-all]').forEach(c => c.addEventListener('change', () => c.closest('table').querySelectorAll('[data-h-paper-check]').forEach(x => { x.checked = c.checked; })));
            A().bindTableLinks();
        }, editing ? '' : A().emptyState({text: 'Aucun document pour l’instant', icon: '🗄️', hint: 'Actes, livrets, lettres, photos… et où ils sont rangés.', action: {label: '＋ Document', attrs: 'data-h-paper-new'}}));
        ws.querySelectorAll('[data-h-paper-new]').forEach(b => b.addEventListener('click', () => ext.lists.family_papers(++S().workspaceToken, {id: 0})));
        box.addEventListener('click', e => { const b = e.target.closest('[data-h-paper-edit]'); if (b) { e.preventDefault(); ext.lists.family_papers(++S().workspaceToken, {id: Number(b.dataset.hPaperEdit)}); } });
        // 🖨 Imprimer ▾ (L1) : les documents cochés, sinon ceux que la barre montre
        const chosen = () => { const ids = [...ws.querySelectorAll('[data-h-paper-check]:checked')].map(c => Number(c.dataset.hPaperCheck)); return ids.length ? rows.filter(r => ids.includes(Number(r.id))) : shownRows; };
        ws.querySelector('[data-h-paper-printmenu]')?.addEventListener('click', e => UIx().menuAt(e.currentTarget, [
            {icon: '🏷', label: 'Les étiquettes à coller', help: 'planche de 24 étiquettes', run: () => printPaperLabels(chosen())},
            {icon: '📋', label: 'L’inventaire', help: 'la liste des documents', run: () => printPaperInventory(chosen())}], {title: i18n('{what} (cochés, sinon ceux affichés)', {what: plural(chosen().length, 'document', 'documents')})}));
        if (editing) bindPaperForm(editing);
    };
    function paperFormHtml(p, locations) {
        const f = k => esc(p[k] || '');
        return `<form class="maintenance-panel collection-form" id="h-paper-form"><h3>${p.id ? 'Modifier le document' : 'Nouveau document'}</h3>
            <div class="form-grid"><label>N° de classement<input name="class_number" value="${f('class_number')}" placeholder="P-0001"></label><label>Titre<input name="title" required value="${f('title')}" placeholder="Livret de famille Dupont-Martin"></label>
            <label>Type<input name="kind" value="${f('kind')}" list="h-paper-kinds"><datalist id="h-paper-kinds">${paperKinds.map(k => `<option>${esc(k)}</option>`).join('')}</datalist></label><label>${i18n('Date')}<input name="date_text" data-ui-date value="${f('date_text')}" placeholder="1923"></label>
            <label>Où il est rangé<input name="storage_location" value="${f('storage_location')}" list="h-paper-locations" placeholder="Boîte 3, classeur bleu"><datalist id="h-paper-locations">${locations.map(l => `<option>${esc(l)}</option>`).join('')}</datalist></label>
            <label>Chez qui<input name="holder_text" value="${f('holder_text')}" placeholder="Chez moi, chez tante Monique…"></label><label>État<input name="condition_text" value="${f('condition_text')}" placeholder="Bon, déchiré, taché…"></label>
            <label class="span-2">Description<textarea name="description" rows="2">${f('description')}</textarea></label></div>
            <h4>Personnes concernées</h4>${pfLocal({name: 'paper_people', kind: 'person', multiple: true, value: (p.people || []).map(x => Number(x?.id || x)).filter(Boolean)})}
            <h4>Scan dans l’application</h4>${mediaEditorHtml('family_paper', p.id, p.media, [['', 'Scan (ou photo) du document']])}
            ${p.id ? `<div class="lio2-host" data-lio2-host="family_paper:${Number(p.id)}"></div>` : ''}
            ${LP('family_paper', p.labels)}<div class="page-actions action-zone"><button class="button" type="submit">Enregistrer</button><button class="button secondary" type="button" data-h-paper-cancel>Annuler</button>${p.id ? '<button class="button secondary danger" type="button" data-h-paper-delete>Supprimer</button>' : ''}</div></form>`;
    }
    function bindPaperForm(p) {
        const form = A().$('#h-paper-form');
        bindMediaEditor(form); form.scrollIntoView({block: 'start'});
        form.querySelector('[data-h-paper-cancel]').addEventListener('click', () => A().renderList());
        form.querySelector('[data-h-paper-delete]')?.addEventListener('click', async () => { if (!await A().confirmBox('', {title: i18n('Supprimer « {name} » de l’inventaire ?', {name: p.title}), okLabel: 'Supprimer le document'})) return; await api('delete_family_paper', {}, {method: 'POST', body: {id: p.id}}); toast('Supprimé.'); A().renderList(); });
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const v = values(form);
            const people = PK().pickerValue(form.querySelector('.pk[data-picker]')).map(Number).filter(Boolean);
            try {
                const saved = await api('save_family_paper', {}, {method: 'POST', body: {...v, id: p.id, people}});
                const n = await uploadMediaEditor(form, 'family_paper', saved.result.id);
                toast(n ? i18n('Document {num} enregistré avec son scan.', {num: saved.result.class_number}) : i18n('Document {no} enregistré.', {no: saved.result.class_number})); A().renderList();
            } catch (error) { toast(error.message, 'error'); }
        });
    }
    function printWindow(title, css, html) {
        // K13 : la fenêtre « Imprimer » commune (aperçu, format) ; sans elle, un onglet avec un bouton comme avant
        if (window.LCNDA_UI?.openPrintDialog) return window.LCNDA_UI.openPrintDialog({title, photos: false, html: `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0}${css}</style></head><body>${html}</body></html>`});
        const win = window.open('', '_blank', 'width=900,height=1000');
        if (!win) { toast('Fenêtre d’impression bloquée.', 'error'); return; }
        win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0}${css}.noprint{margin:12px}@media print{.noprint{display:none}}</style></head><body><div class="noprint"><button type="button" data-print>Imprimer</button></div>${html}</body></html>`); // secours (sans la fenêtre commune)
        win.document.close(); win.document.querySelector('[data-print]')?.addEventListener('click', () => win.print()); // (pas de onclick=… : la fenêtre hérite de la protection de la page, lib/csp.php)
    }
    function printPaperLabels(rows) {
        // Planche de 24 étiquettes (3 × 8, environ 70 × 37 mm)
        const labels = rows.map(r => `<div class="label"><div class="num">${esc(r.class_number)}</div><div class="title">${esc(r.title)}</div><div class="meta">${esc([r.kind, r.date_text].filter(Boolean).join(' · '))}</div><div class="meta">📦 ${esc(r.storage_location || '')}</div><div class="people">${esc((r.people || []).map(p => A().personName(p)).join(', '))}</div></div>`).join('');
        printWindow('Étiquettes — papiers de famille', '@page{size:A4;margin:8mm 0}.sheet{display:grid;grid-template-columns:repeat(3,70mm);grid-auto-rows:37mm;justify-content:center}.label{box-sizing:border-box;padding:3mm 4mm;border:1px dashed #bbb;overflow:hidden}.num{font-size:20pt;font-weight:900;letter-spacing:.04em}.title{font-size:9.5pt;font-weight:700;margin:1mm 0;line-height:1.15;max-height:2.4em;overflow:hidden}.meta{font-size:8pt}.people{font-size:7.5pt;color:#444;margin-top:.5mm}', `<div class="sheet">${labels}</div>`);
    }
    function printPaperInventory(rows) {
        printWindow('Inventaire des papiers de famille', 'main{max-width:780px;margin:24px auto;padding:0 24px}h1{font-size:24px}table{width:100%;border-collapse:collapse;font-size:12px}td,th{border-bottom:1px solid #999;padding:6px;text-align:left;vertical-align:top}.n{font-weight:900;white-space:nowrap}',
            `<main><h1>Inventaire des papiers de famille</h1><p>${plural(rows.length, 'document', 'documents')} — ${new Date().toLocaleDateString('fr-FR')}</p><table><thead><tr><th>N°</th><th>Document</th><th>${i18n('Date')}</th><th>Rangement</th><th>Chez</th><th>Scan</th></tr></thead><tbody>${rows.map(r => `<tr><td class="n">${esc(r.class_number)}</td><td><b>${esc(r.title)}</b>${r.kind ? `<br>${esc(r.kind)}` : ''}${r.people?.length ? `<br><small>${esc(r.people.map(p => A().personName(p)).join(', '))}</small>` : ''}</td><td>${esc(r.date_text)}</td><td>${esc(r.storage_location)}</td><td>${esc(r.holder_text)}</td><td>${r.media?.length ? 'oui' : '—'}</td></tr>`).join('')}</tbody></table></main>`);
    }

    // Les listes ouvertes depuis une fiche (« ＋ Inventaire », « Ouvrir ») passent par S().hEdit
    const originalPapers = ext.lists.family_papers;
    ext.lists.family_papers = (token, editOverride = null) => {
        const pending = S().hEdit?.list === 'family_papers' ? S().hEdit : null;
        if (pending) S().hEdit = null;
        return originalPapers(token, editOverride || pending);
    };

    /* ═══════════════════════ 🚗 CIRCUITS « SUR LES TRACES DE MES ANCÊTRES » ═══════════════════════ */

    const tripKinds = {eglise: 'Église', mairie: 'Mairie', tombe: 'Tombe / cimetière', maison: 'Maison', archives: 'Archives', monument: 'Monument aux morts', autre: 'Autre'};
    const tripIcons = {eglise: '⛪', mairie: '🏛️', tombe: '🪦', maison: '🏠', archives: '🗄️', monument: '🎖️', autre: '📍'};
    const dayColors = ['#0066cc', '#cc4700', '#00a37a', '#7a47db', '#cc0014', '#a07a00', '#008fb3', '#c2185b'];
    const stopTarget = s => finite(s.lat) ? `${Number(s.lat).toFixed(6)},${Number(s.lon).toFixed(6)}` : [s.address, s.place_text].filter(Boolean).join(', ');
    /** Liens « itinéraire » d'une journée : Google Maps (jusqu'à 10 étapes) et Plans d'Apple. */
    function dayRouteLinks(stops, startPlace) {
        const targets = stops.map(stopTarget).filter(Boolean);
        if (!targets.length) return '';
        const origin = startPlace || targets[0];
        const list = startPlace ? targets : targets.slice(1);
        const dest = list[list.length - 1] || targets[0];
        const way = list.slice(0, -1).slice(0, 8);
        const google = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}${way.length ? `&waypoints=${encodeURIComponent(way.join('|'))}` : ''}&travelmode=driving`;
        const apple = `https://maps.apple.com/?saddr=${encodeURIComponent(origin)}&daddr=${[...way, dest].map(encodeURIComponent).join('+to:')}&dirflg=d`;
        return `<span class="h-route-links"><a class="button small secondary" href="${esc(google)}" target="_blank" rel="noopener noreferrer">Ouvrir dans Google Maps ↗</a><a class="button small secondary" href="${esc(apple)}" target="_blank" rel="noopener noreferrer">Ouvrir dans Plans ↗</a>${list.length > 9 ? '<small class="muted">Google Maps ne prend que 10 étapes : les dernières sont à ajouter à la main.</small>' : ''}</span>`;
    }
    ext.lists.field_trips = async (token, view = null) => {
        const st = S();
        const pending = st.hEdit?.list === 'field_trips' ? st.hEdit : null;
        if (pending) { st.hEdit = null; view = {trip: pending.id}; }
        if (view?.trip) st.hTripId = view.trip;
        if (view?.back) st.hTripId = 0;
        if (st.hTripId && !view?.edit) return renderTrip(token, st.hTripId);
        const data = await api('field_trips', {status: 'all'});
        if (!isCurrent(token)) return;
        const editing = view?.edit !== undefined ? (view.edit ? (await api('field_trip', {id: view.edit})).trip : {id: 0, stops_per_day: 6, people: [], people_rows: []}) : null;
        if (!isCurrent(token)) return; // on a changé d'écran pendant le chargement
        const all = data.trips || [], counts = data.counts || {todo: 0, done: 0}, UI = window.LCNDA_UI, KEY = 'listes:field_trips';
        // K5 : « ＋ Circuit » dans l’en-tête ; H10 : les boutons « À faire / Faits / Tous » deviennent la rubrique « État » de Filtrer
        A().$('#workspace').innerHTML = `<section class="page collection-page">${UI.pageHeader({title: 'Circuits sur le terrain', help: 'Un circuit « sur les traces de mes ancêtres » : choisis une branche ou quelques ancêtres, et l’app prépare la liste des lieux à voir (églises, maisons, tombes, mairies, archives), le trajet jour par jour à ouvrir dans Plans ou Google Maps, et un carnet de route à imprimer.', primary: '<button type="button" class="button" data-h-trip-new>＋ Circuit</button>'})}
            ${editing ? tripFormHtml(editing) : ''}
            ${all.length ? '<div data-h-trip-bar></div>' : ''}<div class="h-trip-list" data-h-trip-list>${all.length || editing ? '' : A().emptyState({text: 'Aucun circuit pour l’instant', icon: '🚗', hint: 'Choisis une branche ou quelques ancêtres : l’app prépare les lieux à voir et le trajet jour par jour.', action: {label: '＋ Circuit', attrs: 'data-h-trip-new'}})}</div></section>`;
        const ws = A().$('#workspace'), box = ws.querySelector('[data-h-trip-list]');
        if (all.length) {
            const fold = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
            const oldF = st.hTripFilter === 'done' ? ['done'] : st.hTripFilter === 'all' ? [] : ['todo']; // l’ancien choix est repris une fois
            const bar = UI.listBar({key: KEY, search: {placeholder: 'Chercher… (titre, lieu de départ, étape, personne)'},
                filters: [{id: 'status', label: 'État', type: 'check', value: oldF, options: [['todo', 'À faire', 'À faire', counts.todo], ['done', 'Faits', 'Faits', counts.done]]},
                    {id: 'person', label: 'Personne', type: 'person', allowFree: false, chipPrefix: 'Avec'}, {id: 'label', label: 'Étiquette', kind: 'label', allowFree: false, chipPrefix: 'Étiquette :'}],
                view: {dflt: 'cards', what: 'circuits'},
                sort: {options: [['near', 'Le départ le plus proche'], ['recent', 'Les plus récents'], ['old', 'Les plus anciens'], ['az', 'A → Z'], ['za', 'Z → A']], value: 'near'},
                onChange: () => paint()});
            ws.querySelector('[data-h-trip-bar]').replaceWith(bar);
            const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
            const near = (x, y) => { const g = t => (!t.date_start ? 2 : t.date_start >= today ? 0 : 1), gx = g(x), gy = g(y); return gx - gy || (gx === 0 ? x.date_start.localeCompare(y.date_start) : gx === 1 ? y.date_start.localeCompare(x.date_start) : 0) || Number(y.id) - Number(x.id); };
            const pid = p => Number(p && typeof p === 'object' ? p.id : p) || 0;
            const card = t => ({thumb: `<span class="ui-card-ico">${t.status === 'done' ? '✅' : '🚗'}</span>`, name: t.title || 'Sans titre', open: `data-h-trip-open="${t.id}"`,
                lines: [[t.date_start ? dateFr(t.date_start) + (t.date_end && t.date_end !== t.date_start ? ' → ' + dateFr(t.date_end) : '') : i18n('dates à fixer'), t.start_place ? i18n('départ de {nm}', {nm: t.start_place}) : ''].filter(Boolean).join(' · '), t.people_names || (t.notes || '').slice(0, 90)],
                badges: [Number(t.stop_count) ? {text: `${fmt(t.done_count)} / ${plural(Number(t.stop_count), 'étape', 'étapes')}`, kind: t.status === 'done' || Number(t.done_count) === Number(t.stop_count) ? 'green' : 'blue'} : {text: i18n('sans étape'), kind: 'grey'}, ...(t.labels || []).slice(0, 2).map(l => ({text: l.name, kind: 'grey'}))],
                menu: [`<button type="button" data-h-trip-status="${t.id}" data-status="${t.status === 'done' ? 'todo' : 'done'}">${t.status === 'done' ? '↺ Remettre à faire' : '✓ Marquer fait'}</button>`]});
            const paint = () => {
                const s = bar.state, f = s.filters, words = fold(s.q).split(/\s+/).filter(Boolean), stt = f.status || [], per = f.person, lab = f.label;
                let list = all.filter(t => (!stt.length || stt.includes(t.status === 'done' ? 'done' : 'todo')) && (!words.length || words.every(w => fold(`${t.title} ${t.start_place} ${t.stops_text} ${t.people_names} ${t.notes}`).includes(w)))
                    && (!per || (per.id ? (t.people || []).some(p => pid(p) === Number(per.id)) : fold(t.people_names).includes(fold(String(per).replace(/^txt:/, '')))))
                    && (!lab || (t.labels || []).some(l => (lab.id ? Number(l.id) === Number(lab.id) : fold(l.name) === fold(String(lab).replace(/^txt:/, ''))))));
                list = s.sort === 'near' ? list.sort(near) : UI.sortItems(list, s.sort, {name: t => t.title, date: t => t.updated_at || t.created_at || ''});
                bar.setCount(list.length === all.length ? plural(all.length, 'circuit', 'circuits') : `${plural(list.length, 'circuit', 'circuits')} sur ${all.length}`);
                box.innerHTML = !list.length ? A().emptyState({icon: stt.length === 1 && stt[0] === 'done' ? '✅' : '🔍', text: stt.length === 1 && !words.length && !per && !lab ? (stt[0] === 'done' ? 'Aucun circuit fait pour l’instant' : 'Aucun circuit à faire pour l’instant') : 'Aucun circuit ne correspond', hint: 'Retire un filtre (la pastille bleue sous la barre), ou cherche autrement.'})
                    : s.view === 'cards' ? UI.cardsHtml(list.map(card)) : list.map(t => `<article class="h-record h-trip ${t.status === 'done' ? 'is-done' : ''}"><header><div><strong>${t.status === 'done' ? '✅' : '🚗'} ${esc(t.title)}</strong>${LC(t.labels)}<div class="muted">${esc([t.date_start ? dateFr(t.date_start) : 'dates à fixer', t.date_end && t.date_end !== t.date_start ? '→ ' + dateFr(t.date_end) : ''].join(' '))}${t.start_place ? ` · ${i18n('départ de {nm}', {nm: esc(t.start_place)})}` : ''}</div>
                <div>${Number(t.day_count) ? i18n('{a} sur {b}', {a: plural(Number(t.stop_count), 'étape', 'étapes'), b: plural(Number(t.day_count), 'jour', 'jours')}) : plural(Number(t.stop_count), 'étape', 'étapes')}${Number(t.stop_count) ? ` · ${plural(Number(t.done_count), 'faite', 'faites')}` : ''}${t.status === 'done' && t.done_at ? ` · ${i18n('fait le {dt}', {dt: esc(dateFr(t.done_at))})}` : ''}</div>
                ${Number(t.stop_count) ? `<div class="h-progress"><span style="width:${Math.round(100 * t.done_count / t.stop_count)}%"></span></div>` : ''}</div>
                <div class="page-actions compact"><button type="button" class="button small" data-h-trip-open="${t.id}">Ouvrir</button><button type="button" class="button small secondary" data-h-trip-status="${t.id}" data-status="${t.status === 'done' ? 'todo' : 'done'}">${t.status === 'done' ? 'Remettre à faire' : 'Marquer fait'}</button></div></header>${t.notes ? `<p class="muted">${nl(t.notes)}</p>` : ''}</article>`).join('');
            };
            paint();
        }
        ws.querySelectorAll('[data-h-trip-new]').forEach(b => b.addEventListener('click', () => ext.lists.field_trips(++S().workspaceToken, {edit: 0})));
        box.addEventListener('click', async e => {
            const o = e.target.closest('[data-h-trip-open]'), stb = e.target.closest('[data-h-trip-status]');
            if (o) return ext.lists.field_trips(++S().workspaceToken, {trip: Number(o.dataset.hTripOpen)});
            if (stb) { await api('set_field_trip_status', {}, {method: 'POST', body: {id: stb.dataset.hTripStatus, status: stb.dataset.status}}); toast(stb.dataset.status === 'done' ? 'Circuit marqué fait : il reste consultable dans « Faits ».' : 'Circuit remis à faire.'); A().renderList(); }
        });
        if (editing) bindTripForm(editing);
    };
    function tripFormHtml(t) {
        const people = t.people || [], rowsById = Object.fromEntries((t.people_rows || []).map(p => [p.id, p]));
        const row = (p = {}) => `<div class="transfer-row h-trip-person">${personPick('person_id', p.id || null)}<select name="mode"><option value="person" ${p.mode === 'person' ? 'selected' : ''}>cette personne seulement</option><option value="ascendants" ${p.mode === 'ascendants' || !p.mode ? 'selected' : ''}>et ses ascendants</option><option value="descendants" ${p.mode === 'descendants' ? 'selected' : ''}>et ses descendants</option></select><label class="h-inline">${i18n('sur', {ctx: 'over'})} <input type="number" name="generations" min="1" max="12" value="${Number(p.generations) || 4}" class="h-narrow"> ${i18n('générations')}</label><button type="button" class="button small secondary" data-h-row-remove aria-label="Retirer">✕</button></div>`;
        return `<form class="maintenance-panel collection-form" id="h-trip-form"><h3>${t.id ? 'Modifier le circuit' : 'Nouveau circuit'}</h3>
            <div class="form-grid"><label>${SENS('Nom', 'surname')}<input name="title" required value="${esc(t.title || '')}" placeholder="Sur les traces des Dupont en Corrèze"></label><label>Point de départ<input name="start_place" value="${esc(t.start_place || '')}" placeholder="Brive-la-Gaillarde (hôtel, gîte…)"></label>
            <label>${i18n('Du')}<input type="date" name="date_start" value="${esc(t.date_start || '')}"></label><label>Au<input type="date" name="date_end" value="${esc(t.date_end || '')}"></label>
            <label>Étapes par jour, au plus<input type="number" name="stops_per_day" min="1" max="20" value="${Number(t.stops_per_day) || 6}"></label></div>
            <h4>Pour qui ?</h4><div class="h-rows" data-h-rows="trip-people">${(people.length ? people : [{}]).map(row).join('')}</div><button type="button" class="button small secondary" data-h-row-add="trip-people">＋ Personne ou branche</button><template data-h-template="trip-people">${row()}</template>
            ${t.id ? '' : `<h4>Étapes</h4><p class="muted">Ajoute dès maintenant autant d’étapes que tu veux, avec leur logistique, leur matériel, ce que tu vas chercher et une liste à cocher. « Préparer le circuit » ajoutera en plus les lieux de tes ancêtres.</p><div class="h-trip-drafts" data-h-trip-drafts></div><button type="button" class="button small secondary" data-h-draft-add>＋ Étape</button>`}
            <label class="h-block-label">Notes (hébergement, rendez-vous, personnes à rencontrer…)<textarea name="notes" rows="2">${esc(t.notes || '')}</textarea></label>
            ${LP('field_trip', t.labels)}<div class="page-actions action-zone"><button class="button" type="submit" name="generate" value="1">Enregistrer et préparer le circuit</button><button class="button secondary" type="submit" name="generate" value="0">Enregistrer seulement</button><button class="button secondary" type="button" data-h-trip-cancel>Annuler</button></div>
            <p class="muted">Préparer à nouveau remplace les étapes non faites ; les étapes cochées « faite » sont gardées.</p></form>`;
    }
    function bindTripForm(t) {
        const form = A().$('#h-trip-form');
        form.scrollIntoView({block: 'start'});
        form.querySelector('[data-h-trip-cancel]').addEventListener('click', async () => { if (drafts.length && !await A().confirmBox('Les étapes ajoutées ne seront pas enregistrées.', {title: 'Quitter sans enregistrer ce circuit ?', okLabel: 'Quitter sans enregistrer', danger: true})) return; ext.lists.field_trips(++S().workspaceToken, t.id ? {trip: t.id} : {back: true}); });
        // étapes ajoutées pendant la création : gardées ici, enregistrées avec le circuit
        const drafts = [], draftBox = form.querySelector('[data-h-trip-drafts]');
        const draftNames = x => Object.fromEntries(Object.entries(x.person_names || {}).map(([pid, n]) => [pid, {id: Number(pid), display_name: n, first_name: n, last_name: ''}]));
        const paintDrafts = () => { if (!draftBox) return;
            const sorted = drafts.map((d, i) => [d, i]).sort((a, b) => (Number(a[0].day) || 1) - (Number(b[0].day) || 1));
            draftBox.innerHTML = sorted.map(([d, i]) => { const x = d.extra || {}, n = (x.checklist || []).length;
                return `<div class="h-trip-draft"><span class="h-trip-draft-day">Jour ${Number(d.day) || 1}</span><div><strong>${esc(d.title || 'Étape sans titre')}</strong> <small class="muted">${esc(tripKinds[d.kind] || '')}</small><div class="muted">${esc([d.place_text, x.time_from && i18n('arrivée {t}', {t: x.time_from}), x.transport, x.goals && i18n('je cherche : {x}', {x: x.goals}), n && i18n('{n} à cocher', {n: plural(n, 'ligne', 'lignes')})].filter(Boolean).join(' · '))}</div></div>
                    <span class="h-trip-draft-tools"><button type="button" class="button small secondary" data-h-draft-edit="${i}">Modifier</button><button type="button" class="icon-button" data-h-draft-del="${i}" title="Retirer">✕</button></span></div>`; }).join('') || A().emptyState({text: 'Aucune étape pour l’instant', icon: '📍', action: {label: '＋ Étape', attrs: 'data-h-draft-add'}}); };
        const editDraft = i => { const d = i === null ? {kind: 'autre', day: drafts.length ? Math.max(...drafts.map(x => Number(x.day) || 1)) : 1, _draft: i !== null} : {...drafts[i], _draft: true};
            openStopDialog(d, draftNames(d.extra || {}), {onSave: async (v, extra) => { const row = {...v, lat: v.place_text_lat, lon: v.place_text_lon, extra}; if (i === null) drafts.push(row); else drafts[i] = row; paintDrafts(); }}); };
        paintDrafts();
        form.addEventListener('click', e => { if (e.target.closest('[data-h-draft-add]')) editDraft(null); }); // aussi le bouton de la liste vide
        draftBox?.addEventListener('click', async e => { const ed = e.target.closest('[data-h-draft-edit]'), del = e.target.closest('[data-h-draft-del]');
            if (ed) editDraft(Number(ed.dataset.hDraftEdit));
            if (del) { const k = Number(del.dataset.hDraftDel), gone = drafts[k]; if (!gone) return; drafts.splice(k, 1); paintDrafts(); // H7 : « ↶ Annuler » la remet à sa place
                A().undoToast?.('Étape retirée', {undo: () => { if (!form.isConnected) throw new Error('le circuit est fermé'); drafts.splice(Math.min(k, drafts.length), 0, gone); paintDrafts(); }, redo: () => { const j = drafts.indexOf(gone); if (j >= 0 && form.isConnected) { drafts.splice(j, 1); paintDrafts(); } }}); } });
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const v = values(form), generate = event.submitter?.value === '1';
            const people = [...form.querySelectorAll('.h-trip-person')].map(r => ({id: Number(r.querySelector('[name=person_id]').value), mode: r.querySelector('[name=mode]').value, generations: r.querySelector('[name=generations]').value})).filter(p => p.id);
            if (generate && !people.length) return window.LCNDA_UI.fail(form.querySelector('.h-trip-person [name=person_id], .h-trip-person .pk, .pk'), 'Choisis au moins une personne dans les suggestions.');
            try {
                const saved = await api('save_field_trip', {}, {method: 'POST', body: {id: t.id, title: v.title, start_place: v.start_place, date_start: v.date_start, date_end: v.date_end, stops_per_day: v.stops_per_day, notes: v.notes, status: t.status || 'todo', people, generate: generate ? 1 : 0}});
                let failed = 0;
                for (const d of drafts) { try { await api('save_field_trip_stop', {}, {method: 'POST', body: {...d, id: 0, trip_id: saved.result.id, done: 0}}); } catch (_) { failed++; } }
                if (failed) toast(i18n('{n} : ajoute-les depuis le circuit.', {n: plural(failed, 'étape non enregistrée', 'étapes non enregistrées')}), 'error');
                else if (saved.result.warning) toast('Circuit enregistré. ' + saved.result.warning, 'error');
                else toast(generate ? 'Circuit préparé.' : 'Circuit enregistré.');
                ext.lists.field_trips(++S().workspaceToken, {trip: saved.result.id});
            } catch (error) { toast(error.message, 'error'); }
        });
    }
    /* Détails d'une étape : logistique, technique, recherche, liste à cocher (autant de lignes qu'on veut) */
    const PHOTO_RULES = ['', 'Photos autorisées', 'Photos sans flash', 'Photos payantes', 'Photos interdites', 'À demander sur place'];
    function stopExtraForm(x, peopleMap) {
        const v = k => esc(x[k] || '');
        const ck = (c = {text: '', done: 0}) => `<div class="h-ck-row"><input type="checkbox" data-ck-done ${c.done ? 'checked' : ''} title="Fait"><input data-ck-text value="${esc(c.text)}" placeholder="Ex. : prendre la carte de lecteur"><button type="button" class="icon-button" data-ck-del title="Retirer">×</button></div>`;
        return `<details class="h-stop-sec" open><summary>🚗 Logistique</summary><div class="form-grid">
                <label>Arrivée<input data-ui-time name="x_time_from" value="${v('time_from')}"></label><label>Départ<input data-ui-time name="x_time_to" value="${v('time_to')}"></label>
                <label>Durée prévue<input name="x_duration" value="${v('duration')}" placeholder="1 h 30"></label><label>Transport<select name="x_transport">${['', 'Voiture', 'À pied', 'Vélo', 'Train', 'Bus / car', 'Bateau', 'Avion'].map(o => `<option ${x.transport === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
                <label class="span-2">Accès, stationnement<input name="x_access" value="${v('access')}" placeholder="Parking derrière la mairie, entrée par la sacristie…"></label>
                <label>Contact<input name="x_contact_name" value="${v('contact_name')}" placeholder="Secrétaire de mairie, curé, archiviste…"></label><label>Téléphone<input name="x_contact_phone" value="${v('contact_phone')}"></label>
                <label>Courriel<input type="email" name="x_contact_email" value="${v('contact_email')}"></label><label>Site<input type="url" name="x_website" value="${v('website')}" placeholder="https://…"></label>
                <label class="span-2">Rendez-vous, réservation<input name="x_booking" value="${v('booking')}" placeholder="Salle de lecture sur rendez-vous, 3 jours avant"></label><label class="checkbox-line"><input type="checkbox" name="x_booking_done" ${x.booking_done ? 'checked' : ''}> Réservation faite</label>
                <label>Coût<input name="x_cost" value="${v('cost')}" placeholder="Entrée 5 €, parking 2 €"></label>
                <label class="span-2">Documents à emporter<input name="x_documents" value="${v('documents')}" placeholder="Pièce d’identité, carte de lecteur, liste des cotes…"></label></div></details>
            <details class="h-stop-sec" ${x.equipment || x.photo_rules || x.references ? 'open' : ''}><summary>🧰 Technique</summary><div class="form-grid">
                <label class="span-2">Matériel<textarea name="x_equipment" rows="2" placeholder="Appareil photo, trépied, lampe rasante, papier calque, gants, crayon à papier…">${v('equipment')}</textarea></label>
                <label>Photographie<select name="x_photo_rules">${PHOTO_RULES.map(o => `<option ${x.photo_rules === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
                <label class="span-2">Cotes, registres, tombes à voir<textarea name="x_references" rows="2" placeholder="3 E 45/12 (BMS 1702-1730), carré B rang 4…">${v('references')}</textarea></label></div></details>
            <details class="h-stop-sec" open><summary>🎯 ${i18n('Recherche')}</summary><div class="form-grid">
                <label class="span-2">Ce que je cherche<textarea name="x_goals" rows="2" placeholder="Acte de mariage de Jean et Marie (vers 1745), tombe des Dupont…">${v('goals')}</textarea></label>
                <div class="span-2"><span class="section-label">Personnes recherchées</span><div class="h-x-people" data-x-people>${pf({name: 'x_person_pick', kind: 'person', multiple: true, value: (x.person_ids || []).map(Number).filter(Boolean)})}</div></div>
                <label>Résultat<select name="x_result">${[['todo', 'À faire'], ['found', 'Trouvé'], ['partial', 'En partie'], ['none', 'Rien trouvé']].map(([k, l]) => `<option value="${k}" ${(x.result || 'todo') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
                <label class="span-2">Ce que j’ai trouvé (compte rendu après la visite)<textarea name="x_findings" rows="3">${v('findings')}</textarea></label></div></details>
            <details class="h-stop-sec" open><summary>✅ Liste à cocher</summary><div data-ck-list>${(x.checklist || []).map(ck).join('')}</div><button type="button" class="button small secondary" data-ck-add>＋ Ligne</button></details>`;
    }
    function bindStopExtraForm(dlg) {
        const list = dlg.querySelector('[data-ck-list]');
        dlg.querySelector('[data-ck-add]')?.addEventListener('click', () => { list.insertAdjacentHTML('beforeend', '<div class="h-ck-row"><input type="checkbox" data-ck-done title="Fait"><input data-ck-text placeholder="Ex. : prendre la carte de lecteur"><button type="button" class="icon-button" data-ck-del title="Retirer">×</button></div>'); list.lastElementChild.querySelector('[data-ck-text]').focus(); });
        list?.addEventListener('click', e => { if (e.target.closest('[data-ck-del]')) e.target.closest('.h-ck-row').remove(); });
    }
    /** Personnes recherchées d'une étape : les fiches choisies dans le menu (numéro + nom). */
    function stopPeople(form) {
        const el = form.querySelector('[data-x-people] .pk'); if (!el) return [];
        let items = []; try { items = JSON.parse(el.dataset.pkValue || '[]'); } catch (_) {}
        return (Array.isArray(items) ? items : []).filter(it => it && !it.free && Number(it.id));
    }
    function readStopExtra(form) {
        const x = {};
        form.querySelectorAll('[name^="x_"]').forEach(el => { if (el.name === 'x_person_pick') return; x[el.name.slice(2)] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value; });
        x.checklist = [...form.querySelectorAll('.h-ck-row')].map(r => ({text: r.querySelector('[data-ck-text]').value.trim(), done: r.querySelector('[data-ck-done]').checked ? 1 : 0})).filter(c => c.text);
        x.person_ids = stopPeople(form).map(p => Number(p.id));
        return x;
    }
    async function renderTrip(token, id) {
        let t;
        try { t = (await api('field_trip', {id})).trip; } catch (error) { S().hTripId = 0; toast(error.message, 'error'); return ext.lists.field_trips(++S().workspaceToken); }
        if (!isCurrent(token)) return;
        const days = {};
        t.stops.forEach(s => { (days[s.day] ||= []).push(s); });
        const dayNums = Object.keys(days).map(Number).sort((a, b) => a - b);
        const points = [], paths = [];
        let n = 0;
        dayNums.forEach((d, i) => {
            const color = dayColors[i % dayColors.length], coords = [];
            days[d].forEach(s => { n++; if (finite(s.lat)) { points.push({lat: +s.lat, lon: +s.lon, label: `Jour ${d} · ${s.title}`, color, n}); coords.push([+s.lat, +s.lon]); } });
            if (coords.length > 1) paths.push({coords, color, width: 2});
        });
        const dayDate = d => { if (!t.date_start) return ''; const x = new Date(t.date_start + 'T12:00:00'); x.setDate(x.getDate() + d - 1); return x.toLocaleDateString(globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR', {weekday: 'long', day: 'numeric', month: 'long'}); };
        let k = 0;
        const maxDay = Math.max(0, ...dayNums);
        const stopExtraHtml = s => {
            const x = s.extra || {}, line = (icon, label, v) => v ? `<div class="h-stop-x"><span title="${esc(label)}">${icon}</span> ${nl(v)}</div>` : '';
            const when = [x.time_from, x.time_to].filter(Boolean).join(' → ') + (x.duration ? ` (${x.duration})` : '');
            const contact = [x.contact_name, x.contact_phone ? `<a href="tel:${esc(x.contact_phone.replace(/[^\d+]/g, ''))}">${esc(x.contact_phone)}</a>` : '', x.contact_email ? `<a href="mailto:${esc(x.contact_email)}">${esc(x.contact_email)}</a>` : ''].filter(Boolean);
            const who = (x.person_ids || []).map(pid => t.stop_people?.[pid]).filter(Boolean);
            const res = {found: '✅ Trouvé', partial: '🟡 En partie', none: '❌ Rien trouvé', todo: ''}[x.result] || '';
            return `${when ? line('🕘', 'Horaires de passage', when) : ''}${line('🚗', 'Transport et accès', [x.transport, x.access].filter(Boolean).join(' — '))}
                ${contact.length ? `<div class="h-stop-x"><span title="Contact">☎</span> ${x.contact_name ? esc(x.contact_name) : ''}${contact.slice(x.contact_name ? 1 : 0).length ? ' · ' + contact.slice(x.contact_name ? 1 : 0).join(' · ') : ''}</div>` : ''}
                ${x.booking ? `<div class="h-stop-x"><span title="Réservation">📅</span> ${nl(x.booking)} ${x.booking_done ? '<span class="collection-kind">réservé</span>' : '<span class="collection-kind is-warn">à réserver</span>'}</div>` : ''}
                ${line('💶', 'Coût', x.cost)}${line('🪪', 'Documents à emporter', x.documents)}${line('🧰', 'Matériel', x.equipment)}${line('📸', 'Photographie', x.photo_rules)}${line('🗂️', 'Cotes à consulter', x.references)}
                ${x.website ? `<div class="h-stop-x"><span>🔗</span> ${window.LCNDA_UI.extLink(x.website, '')}</div>` : ''}
                ${who.length ? `<div class="h-stop-x"><span title="Personnes recherchées">👤</span> ${who.map(p => personLink(p.id, A().personName(p))).join(', ')}</div>` : ''}
                ${line('🎯', 'Ce que je cherche', x.goals)}
                ${(x.checklist || []).length ? `<ul class="h-stop-checklist">${x.checklist.map((c, i) => `<li><label class="checkbox-line"><input type="checkbox" data-h-stop-ck="${s.id}" data-i="${i}" ${c.done ? 'checked' : ''}> ${esc(c.text)}</label></li>`).join('')}</ul>` : ''}
                ${res || x.findings ? `<div class="h-stop-x h-stop-result"><span title="Résultat">📝</span> ${res ? `<strong>${res}</strong> ` : ''}${nl(x.findings || '')}</div>` : ''}`;
        };
        const stopHtml = s => { k++; return `<li class="h-stop ${Number(s.done) ? 'is-done' : ''}"><label class="h-stop-check"><input type="checkbox" data-h-stop-done="${s.id}" ${Number(s.done) ? 'checked' : ''}><span class="h-stop-n">${k}</span></label>
            <div class="h-stop-body"><strong>${tripIcons[s.kind] || '📍'} ${esc(s.title || tripKinds[s.kind])}</strong> <small class="muted">${esc(s.place_text)}${s.address ? ' · ' + esc(s.address) : ''}${finite(s.lat) ? '' : ' · ⚠ ' + i18n('pas de coordonnées')}</small>
            ${s.people_text ? `<div class="h-stop-people">${nl(s.people_text)}</div>` : ''}${s.to_photograph ? `<div class="h-stop-photo">📷 ${nl(s.to_photograph)}</div>` : ''}${s.opening_hours ? `<div class="h-stop-hours">🕘 ${nl(s.opening_hours)}</div>` : ''}${stopExtraHtml(s)}${s.notes ? `<div class="muted">${nl(s.notes)}</div>` : ''}<div class="lio2-host" data-lio2-host="trip_stop:${Number(s.id)}"></div></div>
            <div class="h-stop-tools"><button type="button" class="icon-button" data-h-stop-move="${s.id}" data-dir="-1" title="Monter">↑</button><button type="button" class="icon-button" data-h-stop-move="${s.id}" data-dir="1" title="Descendre">↓</button><select data-h-stop-day="${s.id}" title="Jour">${[...dayNums, maxDay + 1].map(d => `<option value="${d}" ${d === Number(s.day) ? 'selected' : ''}>Jour ${d}</option>`).join('')}</select>${tools(`data-h-stop-edit="${s.id}"`, `data-h-stop-delete="${s.id}"`, 'cette étape')}</div></li>`; };
        A().$('#workspace').innerHTML = `<section class="page collection-page h-trip-page">${pageHeader(t.status === 'done' ? 'CIRCUIT FAIT' : 'CIRCUIT', t.title, `${esc([t.date_start ? dateFr(t.date_start) : '', t.date_end && t.date_end !== t.date_start ? '→ ' + dateFr(t.date_end) : ''].join(' '))}${t.start_place ? ` · ${i18n('départ de {nm}', {nm: esc(t.start_place)})}` : ''} · ${i18n('{a} sur {b}', {a: plural(t.stops.length, 'étape', 'étapes'), b: plural(dayNums.length, 'jour', 'jours')})} · ${i18n('pour {list}', {list: (t.people_rows || []).map(p => esc(A().personName(p))).join(', ') || '—'})}`,
            `<button type="button" class="button secondary" data-h-trip-back>← Tous les circuits</button><button type="button" class="button secondary" data-h-trip-edit>Modifier</button><button type="button" class="button secondary" data-h-trip-regen>Préparer à nouveau</button><button type="button" class="button" data-h-trip-print>Carnet de route à imprimer</button><button type="button" class="button secondary" data-h-trip-done>${t.status === 'done' ? 'Remettre à faire' : 'Marquer fait'}</button><button type="button" class="button secondary danger" data-h-trip-delete>Supprimer</button>`)}
            ${t.stops.length ? miniMap(points, paths) : ''}
            ${dayNums.map((d, i) => `<section class="h-day"><header class="h-day-head"><h3><span class="h-day-dot" style="background:${dayColors[i % dayColors.length]}"></span>Jour ${d}${dayDate(d) ? ` — ${esc(dayDate(d))}` : ''}</h3>${dayRouteLinks(days[d], i === 0 ? t.start_place : '')}</header><ol class="h-stops">${days[d].map(stopHtml).join('')}</ol></section>`).join('') || A().emptyState({text: 'Aucune étape pour l’instant', icon: '📍', hint: '« Préparer à nouveau » (il faut des événements avec un lieu), ou ajoute une étape à la main.', action: {label: '＋ Étape', attrs: 'data-h-stop-edit="0"'}})}
            <p><button type="button" class="button small secondary" data-h-stop-edit="0">＋ Étape</button></p>
            <div class="lio2-graves" data-lio2-graves="${Number(t.id)}" data-lio2-days="${esc(JSON.stringify(dayNums))}"></div>
            ${t.notes ? `<div class="maintenance-panel"><h4>${i18n('Notes')}</h4><p>${nl(t.notes)}</p></div>` : ''}</section>`;
        const ws = A().$('#workspace');
        const reload = () => renderTrip(++S().workspaceToken, id);
        ws.querySelector('[data-h-trip-back]').addEventListener('click', () => ext.lists.field_trips(++S().workspaceToken, {back: true}));
        ws.querySelector('[data-h-trip-edit]').addEventListener('click', () => ext.lists.field_trips(++S().workspaceToken, {edit: id}));
        ws.querySelector('[data-h-trip-regen]').addEventListener('click', async () => { if (!await A().confirmBox('Les étapes non faites sont remplacées.', {title: 'Préparer à nouveau les étapes ?', okLabel: 'Remplacer les étapes'})) return; try { const r = await api('generate_field_trip', {}, {method: 'POST', body: {id}}); toast(`${A().plural(r.result.stops, 'étape')} sur ${A().plural(r.result.days, 'jour')}.`); reload(); } catch (error) { toast(error.message, 'error'); } });
        ws.querySelector('[data-h-trip-print]').addEventListener('click', () => printTrip(t, days, dayNums, dayDate));
        ws.querySelector('[data-h-trip-done]').addEventListener('click', async () => { const status = t.status === 'done' ? 'todo' : 'done'; await api('set_field_trip_status', {}, {method: 'POST', body: {id, status}}); toast(status === 'done' ? 'Circuit marqué fait.' : 'Circuit remis à faire.'); reload(); });
        ws.querySelector('[data-h-trip-delete]').addEventListener('click', async () => { if (!await A().confirmBox('', {title: i18n('Supprimer le circuit « {name} » ?', {name: t.title}), okLabel: 'Supprimer le circuit'})) return; await api('delete_field_trip', {}, {method: 'POST', body: {id}}); toast('Circuit supprimé.'); ext.lists.field_trips(++S().workspaceToken, {back: true}); });
        ws.querySelectorAll('[data-h-stop-done]').forEach(c => c.addEventListener('change', async () => { await api('set_field_trip_stop_done', {}, {method: 'POST', body: {id: c.dataset.hStopDone, done: c.checked ? 1 : 0}}); c.closest('.h-stop').classList.toggle('is-done', c.checked); }));
        ws.querySelectorAll('[data-h-stop-ck]').forEach(c => c.addEventListener('change', async () => { try { await api('set_field_trip_stop_check', {}, {method: 'POST', body: {id: c.dataset.hStopCk, index: Number(c.dataset.i), done: c.checked ? 1 : 0}}); const st = t.stops.find(x => Number(x.id) === Number(c.dataset.hStopCk)); if (st?.extra?.checklist?.[c.dataset.i]) st.extra.checklist[c.dataset.i].done = c.checked ? 1 : 0; } catch (error) { c.checked = !c.checked; toast(error.message, 'error'); } }));
        ws.querySelectorAll('[data-h-stop-move]').forEach(b => b.addEventListener('click', async () => { await api('move_field_trip_stop', {}, {method: 'POST', body: {id: b.dataset.hStopMove, direction: Number(b.dataset.dir)}}); reload(); }));
        ws.querySelectorAll('[data-h-stop-day]').forEach(sel => sel.addEventListener('change', async () => { await api('move_field_trip_stop', {}, {method: 'POST', body: {id: sel.dataset.hStopDay, day: Number(sel.value)}}); reload(); }));
        ws.querySelectorAll('[data-h-stop-delete]').forEach(b => b.addEventListener('click', async () => { if (!await A().confirmBox('', {title: 'Supprimer cette étape ?', okLabel: 'Supprimer l’étape'})) return; await api('delete_field_trip_stop', {}, {method: 'POST', body: {id: b.dataset.hStopDelete}}); reload(); }));
        ws.querySelectorAll('[data-h-stop-edit]').forEach(b => b.addEventListener('click', () => {
            const s = t.stops.find(x => Number(x.id) === Number(b.dataset.hStopEdit)) || {id: 0, kind: 'autre', day: dayNums[dayNums.length - 1] || 1};
            openStopDialog(s, t.stop_people || {}, {
                onSave: async (v, extra) => { await api('save_field_trip_stop', {}, {method: 'POST', body: {...v, id: s.id, trip_id: id, lat: v.place_text_lat, lon: v.place_text_lon, done: s.done, extra}}); toast('Étape enregistrée.'); reload(); },
                onDelete: s.id ? async () => { if (!await A().confirmBox('', {title: 'Supprimer cette étape ?', okLabel: 'Supprimer l’étape'})) return false; await api('delete_field_trip_stop', {}, {method: 'POST', body: {id: s.id}}); reload(); } : null,
            });
        }));
    }
    /** Fenêtre d'une étape (dans un circuit, ou pendant la création du circuit). */
    function openStopDialog(s, peopleMap, {onSave, onDelete = null}) {
        openDialog({
            eyebrow: 'ÉTAPE', title: s.id || s._draft ? 'Modifier l’étape' : 'Nouvelle étape',
            body: `<div class="form-grid"><label>Sorte<select name="kind">${Object.entries(tripKinds).map(([kk, l]) => `<option value="${kk}" ${s.kind === kk ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label><label>Jour<input type="number" name="day" min="1" value="${Number(s.day) || 1}"></label>
                    <label class="span-2">Titre<input name="title" value="${esc(s.title || '')}" placeholder="Église Saint-Martin"></label><label>Commune${placeField('place_text', s.place_text, s.lat, s.lon, 'Commune')}</label><label>Adresse<input name="address" value="${esc(s.address || '')}"></label>
                    <label class="span-2">Pourquoi (personnes, actes)<textarea name="people_text" rows="2">${esc(s.people_text || '')}</textarea></label><label class="span-2">À photographier<textarea name="to_photograph" rows="2">${esc(s.to_photograph || '')}</textarea></label>
                    <label class="span-2">Horaires d’ouverture<input name="opening_hours" value="${esc(s.opening_hours || '')}" placeholder="Mardi-vendredi 9 h – 17 h, sur réservation"></label></div>
                    ${stopExtraForm(s.extra || {}, peopleMap)}
                    <label>${i18n('Notes')}<textarea name="notes" rows="2">${esc(s.notes || '')}</textarea></label>`,
            wide: true,
            onOpen: dlg => bindStopExtraForm(dlg),
            onSubmit: async form => { const extra = readStopExtra(form); extra.person_names = Object.fromEntries(stopPeople(form).map(p => [p.id, p.title || ''])); await onSave(values(form), extra); },
            onDelete,
        });
    }
    // détails d'une étape dans le carnet imprimé (cases à cocher à l'encre)
    function printStopExtra(x) {
        const p = (label, v) => v ? `<p><b>${label} :</b> ${nl(v)}</p>` : '';
        return p('Horaires', [x.time_from, x.time_to].filter(Boolean).join(' → ') + (x.duration ? ` (${x.duration})` : '')) + p('Transport, accès', [x.transport, x.access].filter(Boolean).join(' — '))
            + p('Contact', [x.contact_name, x.contact_phone, x.contact_email].filter(Boolean).join(' · ')) + p('Rendez-vous', x.booking ? x.booking + ' ' + (x.booking_done ? i18n('(réservé)') : i18n('(à réserver)')) : '')
            + p('Coût', x.cost) + p('Documents', x.documents) + p('Matériel', x.equipment) + p('Photographie', x.photo_rules) + p('Cotes', x.references) + p('Je cherche', x.goals)
            + ((x.checklist || []).length ? `<ul class="ck">${x.checklist.map(c => `<li>${c.done ? '☑' : '☐'} ${esc(c.text)}</li>`).join('')}</ul>` : '');
    }
    function printTrip(t, days, dayNums, dayDate) {
        let k = 0;
        const graves = t.stops.filter(s => s.kind === 'tombe');
        const archives = t.stops.filter(s => s.kind === 'archives');
        const html = `<main><header><h1>${esc(t.title)}</h1><p>${esc([t.date_start ? dateFr(t.date_start) : '', t.date_end && t.date_end !== t.date_start ? '→ ' + dateFr(t.date_end) : ''].join(' '))}${t.start_place ? ` · ${i18n('départ de {nm}', {nm: esc(t.start_place)})}` : ''}</p><p>${i18n('Sur les traces de : {list}', {list: (t.people_rows || []).map(p => esc(A().personName(p))).join(', ')})}</p></header>
            ${graves.length ? `<h2>Tombes à chercher</h2><ul>${graves.map(s => `<li><b>${esc(s.title)}</b> — ${nl(s.people_text)}</li>`).join('')}</ul>` : ''}
            ${archives.length ? `<h2>Archives : horaires</h2><ul>${archives.map(s => `<li><b>${esc(s.title)}</b>${s.address ? ` — ${esc(s.address)}` : ''}<br>${nl(s.opening_hours || 'Horaires à vérifier')}</li>`).join('')}</ul>` : ''}
            ${dayNums.map(d => `<section class="day"><h2>Jour ${d}${dayDate(d) ? ` — ${esc(dayDate(d))}` : ''}</h2>${days[d].map(s => { k++; return `<div class="stop"><span class="box"></span><div><h3>${k}. ${esc(s.title)}</h3><p class="place">${esc(s.place_text)}${s.address ? ' · ' + esc(s.address) : ''}</p>${s.people_text ? `<p><b>Pourquoi :</b> ${nl(s.people_text)}</p>` : ''}${printStopExtra(s.extra || {})}${s.to_photograph ? `<p><b>À photographier :</b> ${nl(s.to_photograph)}</p>` : ''}${s.opening_hours ? `<p><b>Horaires :</b> ${nl(s.opening_hours)}</p>` : ''}${s.notes ? `<p>${nl(s.notes)}</p>` : ''}<div class="lines"><span></span><span></span></div></div></div>`; }).join('')}</section>`).join('')}
            ${t.notes ? `<h2>${i18n('Notes')}</h2><p>${nl(t.notes)}</p>` : ''}<h2>Notes de route</h2><div class="lines big">${'<span></span>'.repeat(10)}</div></main>`;
        printWindow('Carnet de route — ' + t.title, 'main{max-width:760px;margin:24px auto;padding:0 24px;line-height:1.4}header{border-bottom:3px solid #111;padding-bottom:10px}h1{margin:0;font-size:28px}h2{font-size:18px;margin:22px 0 8px;border-bottom:1px solid #999}h3{font-size:15px;margin:0}.day{break-before:auto}.stop{display:flex;gap:10px;padding:8px 0;border-bottom:1px dotted #bbb;break-inside:avoid}.box{flex:0 0 16px;height:16px;border:2px solid #111;margin-top:2px}.place{color:#555;margin:2px 0}p{margin:3px 0;font-size:13px}.lines span{display:block;border-bottom:1px solid #ccc;height:22px}.lines.big span{height:28px}', html);
    }

    /* ═══════════════════════ 🗺️ CARTES ANCIENNES POSÉES SUR LA CARTE ═══════════════════════ */

    let oldMapsCache = null;
    async function loadOldMaps(force = false) { if (!oldMapsCache || force) oldMapsCache = (await api('old_maps')).maps || []; return oldMapsCache; }
    /** Image → monde (Web Mercator, zoom 0). t = [a,b,c,d,e,f]. */
    const applyT = (t, u, v) => [t[0] * u + t[2] * v + t[4], t[1] * u + t[3] * v + t[5]];
    const worldToLatLon = (x, y) => [A().yToLat(y, 0), A().xToLng(x, 0)];
    function computeTransform(points) {
        // Même calcul que old_map_transform (lib/heritage.php), pour l'aperçu immédiat
        const pts = points.filter(p => finite(p.u) && finite(p.lat)).map(p => [Number(p.u), Number(p.v), A().lngToX(Number(p.lon), 0), A().latToY(Number(p.lat), 0)]);
        if (pts.length === 2) { // 2 points : même échelle dans les deux sens, rotation, déplacement (plan napoléonien, cadastre)
            const [[u1, v1, x1, y1], [u2, v2, x2, y2]] = pts, du = u2 - u1, dv = v2 - v1, dx = x2 - x1, dy = y2 - y1, n2 = du * du + dv * dv;
            if (n2 < 1e-9) return null;
            const a = (dx * du + dy * dv) / n2, b = (dy * du - dx * dv) / n2;
            return [a, b, -b, a, x1 - (a * u1 - b * v1), y1 - (b * u1 + a * v1)];
        }
        if (pts.length < 3) return null;
        const s = {uu: 0, uv: 0, u: 0, vv: 0, v: 0, n: 0, ux: 0, vx: 0, x: 0, uy: 0, vy: 0, y: 0};
        pts.forEach(([u, v, x, y]) => { s.uu += u * u; s.uv += u * v; s.u += u; s.vv += v * v; s.v += v; s.n++; s.ux += u * x; s.vx += v * x; s.x += x; s.uy += u * y; s.vy += v * y; s.y += y; });
        const m = [[s.uu, s.uv, s.u], [s.uv, s.vv, s.v], [s.u, s.v, s.n]];
        const det = a => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
        const d = det(m);
        if (Math.abs(d) < 1e-12) return null;
        const solve = r => [0, 1, 2].map(c => det(m.map((row, i) => row.map((val, j) => j === c ? r[i] : val))) / d);
        const X = solve([s.ux, s.vx, s.x]), Y = solve([s.uy, s.vy, s.y]);
        return [X[0], Y[0], X[1], Y[1], X[2], Y[2]];
    }
    /** Écart moyen (en mètres) entre les points saisis et leur position calculée : contrôle de la précision. */
    function transformError(t, points) {
        const errs = points.filter(p => finite(p.u) && finite(p.lat)).map(p => { const [x, y] = applyT(t, +p.u, +p.v); const [lat, lon] = worldToLatLon(x, y); return haversine(lat, lon, +p.lat, +p.lon) * 1000; });
        return errs.length ? errs.reduce((a, b) => a + b, 0) / errs.length : 0;
    }
    function haversine(lat1, lon1, lat2, lon2) { const dLat = (lat2 - lat1) * R, dLon = (lon2 - lon1) * R; const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * R) * Math.cos(lat2 * R) * Math.sin(dLon / 2) ** 2; return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a))); }
    /** Carte que l'on peut déplacer (glisser) et zoomer (molette, boutons), avec une couche « carte ancienne » facultative. */
    function slippyMap(container, {lat = 46.6, lon = 2.4, zoom = 6, onClick = null, overlay = null} = {}) {
        const app = A(), st = {lat, lon, zoom, overlay, markers: []};
        container.classList.add('h-slippy');
        container.innerHTML = '<div class="h-slippy-tiles"></div><div class="h-slippy-overlay"></div><div class="h-slippy-marks"></div><div class="h-slippy-zoom"><button type="button" data-z="1">+</button><button type="button" data-z="-1">−</button></div>';
        const tilesEl = container.querySelector('.h-slippy-tiles'), ovEl = container.querySelector('.h-slippy-overlay'), marksEl = container.querySelector('.h-slippy-marks');
        const view = () => { const w = container.clientWidth, h = container.clientHeight; const cx = app.lngToX(st.lon, st.zoom), cy = app.latToY(st.lat, st.zoom); return {w, h, left: cx - w / 2, top: cy - h / 2}; };
        function draw() {
            const {w, h, left, top} = view();
            if (!w) { requestAnimationFrame(draw); return; }
            const bg = designBg() === 'grid' ? 'bw' : designBg(), z = st.zoom, world = 2 ** z;
            let tiles = '';
            for (let x = Math.floor(left / 256); x <= Math.ceil((left + w) / 256); x++) for (let y = Math.floor(top / 256); y <= Math.ceil((top + h) / 256); y++) {
                if (y < 0 || y >= world) continue;
                tiles += `<img draggable="false" referrerpolicy="no-referrer" src="${app.mapTileUrl(bg, z, ((x % world) + world) % world, y)}" style="left:${x * 256 - left}px;top:${y * 256 - top}px" alt="">`;
            }
            tilesEl.innerHTML = tiles;
            const o = st.overlay;
            if (o?.t && o.src) {
                const sc = 2 ** z, t = o.t;
                ovEl.innerHTML = `<img src="${esc(o.src)}" alt="" style="width:${o.w}px;height:${o.h}px;opacity:${o.opacity ?? .6};transform:matrix(${t[0] * sc},${t[1] * sc},${t[2] * sc},${t[3] * sc},${t[4] * sc - left},${t[5] * sc - top})">`;
            } else ovEl.innerHTML = '';
            marksEl.innerHTML = st.markers.map(mk => `<span class="h-slippy-mark" style="left:${app.lngToX(mk.lon, z) - left}px;top:${app.latToY(mk.lat, z) - top}px;--c:${mk.color || '#cc0014'}" title="${esc(mk.label || '')}">${esc(mk.text || '')}</span>`).join('');
        }
        let drag = null;
        container.addEventListener('pointerdown', e => { if (e.target.closest('.h-slippy-zoom')) return; drag = {x: e.clientX, y: e.clientY, moved: false, cx: app.lngToX(st.lon, st.zoom), cy: app.latToY(st.lat, st.zoom)}; container.setPointerCapture(e.pointerId); });
        container.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; st.lon = app.xToLng(drag.cx - dx, st.zoom); st.lat = app.yToLat(drag.cy - dy, st.zoom); draw(); });
        container.addEventListener('pointerup', e => {
            if (drag && !drag.moved && onClick) { const r = container.getBoundingClientRect(), {left, top} = view(); onClick(app.yToLat(top + e.clientY - r.top, st.zoom), app.xToLng(left + e.clientX - r.left, st.zoom)); }
            drag = null;
        });
        const zoomAt = (dz, px, py) => { const {w, h, left, top} = view(); const cx = px ?? w / 2, cy = py ?? h / 2; const la = app.yToLat(top + cy, st.zoom), lo = app.xToLng(left + cx, st.zoom); st.zoom = Math.max(2, Math.min(19, st.zoom + dz)); const nx = app.lngToX(lo, st.zoom) - cx + w / 2, ny = app.latToY(la, st.zoom) - cy + h / 2; st.lon = app.xToLng(nx, st.zoom); st.lat = app.yToLat(ny, st.zoom); draw(); };
        container.addEventListener('wheel', e => { e.preventDefault(); const r = container.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top); }, {passive: false});
        container.querySelectorAll('[data-z]').forEach(b => b.addEventListener('click', () => zoomAt(Number(b.dataset.z))));
        draw();
        return {draw, state: st, center(la, lo, z) { st.lat = la; st.lon = lo; if (z) st.zoom = z; draw(); }};
    }
    ext.lists.old_maps = async (token, editId = null) => {
        if (editId === null && S().hEdit?.list === 'old_maps') { editId = Number(S().hEdit.id) || 0; S().hEdit = null; } // ↗ ouverte depuis un lieu, un village (app-liens-outils2.js)
        const maps = await loadOldMaps(true);
        if (!isCurrent(token)) return;
        if (editId !== null) return renderOldMapEditor(token, editId ? maps.find(m => Number(m.id) === Number(editId)) : null);
        const UI = window.LCNDA_UI, KEY = 'listes:old_maps';
        // K5 : « ＋ Carte ancienne » dans l’en-tête ; H10 : la barre commune, « Fiches » au départ (K9)
        A().$('#workspace').innerHTML = `<section class="page collection-page">${UI.pageHeader({title: 'Cartes anciennes', help: 'Pose ta propre carte ancienne sur la carte : un plan cadastral photographié aux archives, un vieux plan de village… Indique 3 points que tu reconnais (l’église, un carrefour, le moulin) et l’app la superpose exactement à la carte, avec un réglage de transparence. Places-y ensuite les maisons de tes ancêtres.', primary: '<button type="button" class="button" data-h-oldmap-new>＋ Carte ancienne</button>'})}
            ${maps.length ? '<div data-h-oldmap-bar></div>' : ''}<div data-h-oldmap-list>${maps.length ? '' : A().emptyState({text: 'Aucune carte ancienne pour l’instant', icon: '🗺️', hint: 'Ajoute une photo de plan, puis cale-la sur la carte.', action: {label: '＋ Carte ancienne', attrs: 'data-h-oldmap-new'}})}</div></section>`;
        const ws = A().$('#workspace'), box = ws.querySelector('[data-h-oldmap-list]');
        if (maps.length) {
            const fold = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
            const n = fn => maps.filter(fn).length;
            const bar = UI.listBar({key: KEY, search: {placeholder: 'Chercher une carte… (titre, année, étiquette)'},
                filters: [{id: 'state', label: 'État', type: 'check', options: [['ok', '✅ Calée', '✅ Calée', n(m => m.transform)], ['todo', '⚠ À caler', '⚠ À caler', n(m => !m.transform)]]},
                    {id: 'houses', label: 'Maisons placées', type: 'radio', dflt: '', options: [['', 'Toutes'], ['yes', 'Avec des maisons', 'Avec des maisons', n(m => m.markers.length)], ['no', 'Sans maison', 'Sans maison', n(m => !m.markers.length)]]},
                    {id: 'label', label: 'Étiquette', kind: 'label', allowFree: false, chipPrefix: 'Étiquette :'}],
                view: {dflt: 'cards', what: 'cartes'},
                sort: {options: [['recent', 'Les plus récentes'], ['old', 'Les plus anciennes'], ['az', 'A → Z'], ['za', 'Z → A'], ['year', 'Année de la carte']], value: 'recent'},
                onChange: () => paint()});
            ws.querySelector('[data-h-oldmap-bar]').replaceWith(bar);
            const yearOf = m => Number(String(m.year_text || '').match(/\d{3,4}/)?.[0]) || 99999;
            const state = m => (m.transform ? `${i18n('Calée')} · ${plural(m.control_points.length, 'point', 'points')}` : `${i18n('À caler')} · ${i18n('{n}/2 points au moins', {n: m.control_points.length})}`);
            const thumb = (m, big) => (m.filename ? `<img src="media/${encodeURIComponent(m.filename)}" alt="" loading="lazy">` : `<span class="ui-card-ico">🗺️</span>`);
            const show = m => (m.transform ? `<button type="button" class="button small secondary" data-h-oldmap-show="${m.id}">Voir sur la carte</button>` : '');
            const paint = () => {
                const s = bar.state, f = s.filters, words = fold(s.q).split(/\s+/).filter(Boolean), lab = f.label;
                let list = maps.filter(m => (!words.length || words.every(w => fold(`${m.title} ${m.year_text} ${(m.labels || []).map(l => l.name).join(' ')}`).includes(w)))
                    && (!(f.state || []).length || f.state.includes(m.transform ? 'ok' : 'todo')) && (!f.houses || (f.houses === 'yes' ? m.markers.length > 0 : !m.markers.length))
                    && (!lab || (m.labels || []).some(l => (lab.id ? Number(l.id) === Number(lab.id) : fold(l.name) === fold(String(lab).replace(/^txt:/, ''))))));
                list = s.sort === 'year' ? list.sort((x, y) => yearOf(x) - yearOf(y) || String(x.title).localeCompare(String(y.title), 'fr')) : UI.sortItems(list, s.sort, {name: m => m.title, date: m => m.updated_at || m.created_at || ''});
                bar.setCount(list.length === maps.length ? plural(maps.length, 'carte', 'cartes') : `${plural(list.length, 'carte', 'cartes')} sur ${maps.length}`);
                if (!list.length) { box.innerHTML = A().emptyState({icon: '🔍', text: 'Aucune carte ne correspond', hint: 'Vérifie l’orthographe, ou retire un filtre.'}); return; }
                const items = list.map(m => ({thumb: thumb(m), name: m.title || 'Sans titre', open: `data-h-oldmap-edit="${m.id}"`, openLabel: 'Caler / placer',
                    lines: [[m.year_text, state(m)].filter(Boolean).join(' · '), plural(m.markers.length, 'maison placée', 'maisons placées')],
                    badges: [{text: m.transform ? 'Calée' : 'À caler', kind: m.transform ? 'green' : 'yellow'}, ...(m.labels || []).slice(0, 2).map(l => ({text: l.name, kind: 'grey'}))],
                    when: m.updated_at, whenLabel: 'Modifié',
                    menu: m.transform ? [`<button type="button" data-h-oldmap-show="${m.id}">🗺 Voir sur la carte</button>`] : [],
                    actions: s.view === 'cards' ? '' : `<button type="button" class="button small" data-h-oldmap-edit="${m.id}">Caler / placer</button>${show(m)}`}));
                box.innerHTML = s.view === 'cards' ? UI.cardsHtml(items.map(it => ({...it, actions: ''}))) : UI.rowsHtml(items);
            };
            paint();
        }
        ws.querySelectorAll('[data-h-oldmap-new]').forEach(b => b.addEventListener('click', () => ext.lists.old_maps(++S().workspaceToken, 0)));
        box.addEventListener('click', e => {
            const ed = e.target.closest('[data-h-oldmap-edit]'), sh = e.target.closest('[data-h-oldmap-show]');
            if (sh) return showOldMapOnMainMap(Number(sh.dataset.hOldmapShow));
            if (ed) ext.lists.old_maps(++S().workspaceToken, Number(ed.dataset.hOldmapEdit));
        });
    };
    function showOldMapOnMainMap(id) {
        const m = (oldMapsCache || []).find(x => Number(x.id) === Number(id));
        S().hOldMapId = id;
        if (m?.transform) {
            const [x, y] = applyT(m.transform, m.img_w / 2, m.img_h / 2), [lat, lon] = worldToLatLon(x, y);
            S().mapCenter = {lat, lon}; S().mapZoom = 15; S().mapKeepCenter = true;
        }
        A().setModule('carte');
    }
    function renderOldMapEditor(token, m) {
        const pre = !m ? S().hOldMapPrefill || null : null; // 🗺 Cadastre (heritage-cadastre.js) : nom et centre venus d'une parcelle
        const ed = m ? {...m, control_points: [...m.control_points], markers: [...m.markers]} : {id: 0, title: pre?.title || '', year_text: pre?.year || '', notes: '', control_points: [], markers: [], opacity: 70};
        A().$('#workspace').innerHTML = `<section class="page collection-page h-oldmap-page">${pageHeader('CARTE ANCIENNE', ed.id ? ed.title : 'Nouvelle carte ancienne', '', '<button type="button" class="button secondary" data-h-oldmap-back>← Toutes les cartes</button>')}
            <form class="maintenance-panel collection-form" id="h-oldmap-form"><div class="form-grid"><label>${SENS('Nom', 'surname')}<input name="title" required value="${esc(ed.title)}" placeholder="Cadastre napoléonien de Saint-Yrieix, section B"></label><label>${i18n('Date')}<input name="year_text" value="${esc(ed.year_text)}" placeholder="1834"></label>
            <label>Image (photo ou scan du plan)<input type="file" name="image" accept="image/*"></label><label>Transparence sur la carte<input type="range" name="opacity" min="10" max="100" value="${Number(ed.opacity) || 70}"></label>
            <label class="span-2">Notes, cote<input name="notes" value="${esc(ed.notes)}" placeholder="AD87, 3 P 1234"></label></div>
            ${ed.id ? `<div class="lio2-host" data-lio2-host="old_map:${Number(ed.id)}"></div>` : ''}
            ${LP('old_map', ed.labels)}<div class="page-actions action-zone"><button class="button" type="submit">Enregistrer</button>${ed.id ? `<button class="button secondary" type="button" data-h-oldmap-show>Voir sur la carte</button><button class="button secondary danger" type="button" data-h-oldmap-delete>Supprimer</button>` : ''}</div></form>
            ${ed.filename ? `<div class="h-calib-help maintenance-panel"><p>${i18n('<b>Caler la carte :</b> 1. choisis un point ci-dessous ; 2. clique sur ce point dans <b>ton image</b> (à gauche) ; 3. clique au même endroit sur <b>la carte d’aujourd’hui</b> (à droite). Trois points bien écartés suffisent (plus, c’est encore mieux).<br><b>Placer une maison :</b> clique « Placer une maison », puis sur l’image.')}</p>
                <div class="h-calib-tools"><span data-h-calib-points></span><button type="button" class="button small secondary" data-h-calib-add>＋ Point</button><button type="button" class="button small secondary" data-h-house-mode>🏠 Placer une maison</button><label class="ui-toggle h-inline"><input type="checkbox" data-h-calib-preview checked><i></i><label class="ui-toggle h-inline"><input type="checkbox" data-h-calib-preview checked><i></i><label class="ui-toggle h-inline"><input type="checkbox" data-h-calib-preview checked><i></i>Aperçu superposé</label><span data-h-calib-quality class="muted"></span></div></div>
                <div class="h-calib"><div class="h-calib-image"><div class="h-calib-imgwrap"><img src="media/${encodeURIComponent(ed.filename)}" alt="" draggable="false"><div class="h-calib-pins"></div></div></div><div class="h-calib-map"></div></div>
                <div class="maintenance-panel"><h4>Maisons placées</h4><ul class="h-houses"></ul></div>` : '<p class="muted">Enregistre d’abord la carte avec son image ; tu pourras ensuite la caler.</p>'}</section>`;
        const ws = A().$('#workspace'), form = ws.querySelector('#h-oldmap-form');
        ws.querySelector('[data-h-oldmap-back]').addEventListener('click', () => ext.lists.old_maps(++S().workspaceToken));
        ws.querySelector('[data-h-oldmap-delete]')?.addEventListener('click', async () => { if (!await A().confirmBox('', {title: i18n('Supprimer la carte « {name} » ?', {name: ed.title}), okLabel: 'Supprimer la carte'})) return; await api('delete_old_map', {}, {method: 'POST', body: {id: ed.id}}); toast('Carte supprimée.'); ext.lists.old_maps(++S().workspaceToken); });
        ws.querySelector('[data-h-oldmap-show]')?.addEventListener('click', () => showOldMapOnMainMap(ed.id));
        let active = ed.control_points.findIndex(p => !finite(p.u) || !finite(p.lat));
        if (active < 0) active = ed.control_points.length < 3 ? ed.control_points.length : 0;
        while (ed.control_points.length < 3) ed.control_points.push({label: ''});
        let houseMode = false, map = null;
        const img = ws.querySelector('.h-calib-imgwrap img');
        const refresh = () => {
            if (!img || !img.isConnected) return;
            const pts = ed.control_points, t = computeTransform(pts);
            ws.querySelector('[data-h-calib-points]').innerHTML = pts.map((p, i) => `<button type="button" class="button small ${i === active && !houseMode ? '' : 'secondary'}" data-h-calib-pick="${i}">${i + 1}. ${esc(p.label || 'Point')} ${finite(p.u) ? '🖼' : '·'}${finite(p.lat) ? '🌍' : '·'}</button>`).join('');
            ws.querySelector('[data-h-calib-quality]').textContent = t ? `${i18n('Calée : écart moyen {n} m', {n: fmt(transformError(t, pts))})}${pts.filter(p => finite(p.u) && finite(p.lat)).length === 3 ? ` ${i18n('(3 points : ajoute-en un 4e pour vérifier)')}` : ''}` : i18n('Pas encore calée (2 points complets au moins ; 3 ou plus, c’est mieux).');
            const k = img.clientWidth / (img.naturalWidth || 1);
            ws.querySelector('.h-calib-pins').innerHTML = pts.map((p, i) => finite(p.u) ? `<span class="h-pin ${i === active ? 'is-active' : ''}" style="left:${p.u * k}px;top:${p.v * k}px">${i + 1}</span>` : '').join('') + ed.markers.map(mk => `<span class="h-pin is-house" style="left:${mk.u * k}px;top:${mk.v * k}px" title="${esc(mk.label)}">🏠</span>`).join('');
            ws.querySelector('.h-houses').innerHTML = ed.markers.map((mk, i) => `<li>🏠 ${esc(mk.label || 'Maison')}${mk.person_id ? ` — ${personLink(mk.person_id, mk.person_name || 'fiche')}` : ''} <button type="button" class="link-button" data-h-house-remove="${i}">retirer</button></li>`).join('') || '<li class="empty-line"><span class="empty-line-ico" aria-hidden="true">📭</span><span class="empty-line-text">Aucune maison placée.</span></li>';
            if (map) {
                map.state.overlay = t && ws.querySelector('[data-h-calib-preview]').checked ? {t, src: img.src, w: img.naturalWidth, h: img.naturalHeight, opacity: Number(form.elements.opacity.value) / 100} : null;
                map.state.markers = [...pts.map((p, i) => finite(p.lat) ? {lat: +p.lat, lon: +p.lon, text: String(i + 1), label: p.label, color: i === active ? '#cc0014' : '#0066cc'} : null).filter(Boolean),
                    ...(t ? ed.markers.map(mk => { const [x, y] = applyT(t, mk.u, mk.v), [la, lo] = worldToLatLon(x, y); return {lat: la, lon: lo, text: '🏠', label: mk.label, color: '#7a47db'}; }) : [])];
                map.draw();
            }
        };
        if (img) {
            const firstLat = ed.control_points.find(p => finite(p.lat));
            map = slippyMap(ws.querySelector('.h-calib-map'), {lat: firstLat ? +firstLat.lat : 46.6, lon: firstLat ? +firstLat.lon : 2.4, zoom: firstLat ? 15 : 6, onClick: async (lat, lon) => {
                if (houseMode) return;
                const p = ed.control_points[active]; if (!p) return;
                p.lat = Number(lat.toFixed(7)); p.lon = Number(lon.toFixed(7));
                if (!p.label) p.label = (await A().askText({title: 'Point de repère', message: 'Nom de ce point (église, carrefour, moulin…) ?', okLabel: 'Enregistrer'})) || '';
                if (finite(p.u)) active = ed.control_points.findIndex(x => !finite(x.u) || !finite(x.lat));
                if (active < 0) active = ed.control_points.length - 1;
                refresh();
            }});
            if (!firstLat && finite(S().hOldMapPrefill?.lat)) map.center(+S().hOldMapPrefill.lat, +S().hOldMapPrefill.lon, 17); // 🗺 centrée sur la parcelle
            else if (!firstLat) { // centrée sur les lieux de la base si possible
                api('heritage_place_search', {q: (ed.title.match(/\b(?:de|d’|d')\s*([A-ZÉÈ][\wÀ-ÿ'’-]+(?:[- ][A-ZÉÈ][\wÀ-ÿ'’-]+)*)/u)?.[1]) || ''}).then(d => { const p = d.places?.[0]; if (p) map.center(p.lat, p.lon, 14); }).catch(() => {});
            }
            img.addEventListener('load', refresh);
            img.addEventListener('click', async event => {
                const r = img.getBoundingClientRect(), k = (img.naturalWidth || 1) / img.clientWidth, u = (event.clientX - r.left) * k, v = (event.clientY - r.top) * k;
                if (houseMode) {
                    const label = await A().askText({title: 'Maison', message: 'Quelle maison ? (ex. « Maison des Dupont, 1820-1880 »)', okLabel: 'Continuer'});
                    if (label === null) return;
                    const personName = (await A().askText({title: 'Maison', message: 'Nom de l’ancêtre (facultatif, pour garder une trace) :', okLabel: 'Placer'})) || '';
                    ed.markers.push({u: Math.round(u * 100) / 100, v: Math.round(v * 100) / 100, label: [label, personName].filter(Boolean).join(' — ')});
                    houseMode = false; refresh(); return;
                }
                const p = ed.control_points[active]; if (!p) return;
                p.u = Math.round(u * 100) / 100; p.v = Math.round(v * 100) / 100;
                refresh();
            });
            ws.querySelector('[data-h-calib-add]').addEventListener('click', () => { ed.control_points.push({label: ''}); active = ed.control_points.length - 1; refresh(); });
            ws.querySelector('[data-h-house-mode]').addEventListener('click', () => { if (!computeTransform(ed.control_points)) toast('Cale d’abord la carte (2 points au moins), pour que les maisons apparaissent aussi sur la carte.'); houseMode = true; toast('Clique sur la maison dans l’image.'); });
            ws.querySelector('[data-h-calib-preview]').addEventListener('change', refresh);
            form.elements.opacity.addEventListener('input', refresh);
            ws.addEventListener('click', async event => {
                const pick = event.target.closest('[data-h-calib-pick]');
                if (pick) { const i = Number(pick.dataset.hCalibPick); if (i === active && await A().confirmBox('', {title: 'Supprimer ce point pour le refaire ?', okLabel: 'Supprimer le point'})) { ed.control_points[i] = {label: ed.control_points[i].label}; } active = i; houseMode = false; refresh(); }
                const rm = event.target.closest('[data-h-house-remove]');
                if (rm) { ed.markers.splice(Number(rm.dataset.hHouseRemove), 1); refresh(); }
            });
            window.addEventListener('resize', refresh, {once: true});
            refresh();
        }
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const v = values(form);
            try {
                const body = {id: ed.id, title: v.title, year_text: v.year_text, notes: v.notes, opacity: v.opacity, control_points: ed.control_points.filter(p => finite(p.u) && finite(p.lat)), markers: ed.markers, img_w: img?.naturalWidth || 0, img_h: img?.naturalHeight || 0};
                let saved = await api('save_old_map', {}, {method: 'POST', body});
                const file = form.elements.image.files?.[0];
                if (file) {
                    await uploadFiles('old_map', saved.result.id, [file], 'carte');
                    const dims = await new Promise(resolve => { const im = new Image(); im.onload = () => resolve([im.naturalWidth, im.naturalHeight]); im.onerror = () => resolve([0, 0]); im.src = URL.createObjectURL(file); });
                    saved = await api('save_old_map', {}, {method: 'POST', body: {...body, id: saved.result.id, img_w: dims[0], img_h: dims[1], control_points: file && ed.id ? [] : body.control_points, markers: file && ed.id ? [] : body.markers}});
                }
                toast(saved.result.transform ? 'Carte enregistrée et calée.' : 'Carte enregistrée.');
                document.dispatchEvent(new CustomEvent('lcnda:oldmap-saved', {detail: {id: Number(saved.result.id)}})); // 🗺 Cadastre : la parcelle d'où l'on vient la relie
                ext.lists.old_maps(++S().workspaceToken, saved.result.id);
            } catch (error) { toast(error.message, 'error'); }
        });
    }

    // Carte principale : choix de la carte ancienne et transparence (dans la barre d'outils), puis dessin à chaque déplacement
    ext.mapSetup.push(() => {
        const strip = document.querySelector('.map-layout .tool-strip'), stage = document.getElementById('map-stage');
        if (!strip || !stage) return;
        const layer = document.createElement('div');
        layer.id = 'h-oldmap-layer'; layer.className = 'h-oldmap-layer';
        stage.insertBefore(layer, document.getElementById('map-tiles-overlay')?.nextSibling || stage.firstChild.nextSibling);
        const ctl = document.createElement('span');
        ctl.className = 'h-oldmap-ctl';
        strip.insertBefore(ctl, strip.querySelector('.spacer'));
        const fill = maps => {
            const ok = maps.filter(m => m.transform && m.filename);
            const sel = Number(S().hOldMapId) || 0;
            ctl.innerHTML = ok.length ? `<label>Ma carte ancienne <select id="h-oldmap-select"><option value="0">—</option>${ok.map(m => `<option value="${m.id}" ${sel === Number(m.id) ? 'selected' : ''}>${esc(m.title)}${m.year_text ? ' (' + esc(m.year_text) + ')' : ''}</option>`).join('')}</select></label>${sel ? `<label>Transparence <input type="range" id="h-oldmap-opacity" min="5" max="100" value="${Number(S().hOldMapOpacity ?? ok.find(m => Number(m.id) === sel)?.opacity ?? 70)}"></label>` : ''}` : '';
            ctl.querySelector('#h-oldmap-select')?.addEventListener('change', event => { S().hOldMapId = Number(event.target.value); S().hOldMapOpacity = null; fill(maps); A().drawMap(); });
            ctl.querySelector('#h-oldmap-opacity')?.addEventListener('input', event => { S().hOldMapOpacity = Number(event.target.value); const im = layer.querySelector('img'); if (im) im.style.opacity = String(event.target.value / 100); });
        };
        loadOldMaps().then(maps => { fill(maps); A().drawMap(); }).catch(() => {});
    });
    ext.mapDraw.push(({left, top, z}) => {
        const layer = document.getElementById('h-oldmap-layer');
        if (!layer) return;
        const m = (oldMapsCache || []).find(x => Number(x.id) === Number(S().hOldMapId));
        if (!m?.transform || !m.filename) { layer.innerHTML = ''; return; }
        const sc = 2 ** z, t = m.transform, opacity = (S().hOldMapOpacity ?? m.opacity ?? 70) / 100;
        const houses = m.markers.map(mk => { const [x, y] = applyT(t, mk.u, mk.v); return `<span class="h-house" style="left:${x * sc - left}px;top:${y * sc - top}px" title="${esc(mk.label)}">🏠<b>${esc(mk.label)}</b></span>`; }).join('');
        let img = layer.querySelector('img');
        if (!img || img.dataset.id !== String(m.id)) { layer.innerHTML = `<img data-id="${m.id}" src="media/${encodeURIComponent(m.filename)}" alt="" draggable="false"><div class="h-houses-layer"></div>`; img = layer.querySelector('img'); }
        img.style.cssText = `width:${m.img_w}px;height:${m.img_h}px;opacity:${opacity};transform:matrix(${t[0] * sc},${t[1] * sc},${t[2] * sc},${t[3] * sc},${t[4] * sc - left},${t[5] * sc - top})`;
        layer.querySelector('.h-houses-layer').innerHTML = houses;
    });

    /* ═══════════════════════ 🔎 RECHERCHES ENREGISTRÉES ═══════════════════════ */

    const searchEvents = {any: 'N’importe quel événement', birth: 'Naissance ou baptême', BIRT: 'Naissance', CHR: 'Baptême', MARR: 'Mariage', death: 'Décès ou inhumation', DEAT: 'Décès', BURI: 'Inhumation', RESI: 'Résidence', OCCU: 'Profession'};
    function criteriaForm(c = {}) {
        const v = k => esc(c[k] ?? '');
        // mariage, âge au mariage, enfants (venus d'une question) : gardés tels quels quand on relance ou réenregistre
        const fam = ['married', 'marr_age_min', 'marr_age_max', 'marriages_min', 'children_min', 'children_max'].filter(k => c[k] !== null && c[k] !== undefined && c[k] !== '');
        return `<form id="h-search-form" class="maintenance-panel"><h3>Recherche multicritère</h3><div class="form-grid h-search-grid">
            <label>${SENS('Nom', 'surname')}<input name="last_name" value="${v('last_name')}" placeholder="Dupont"></label>
            <label>Le nom<select name="name_mode"><option value="exact" ${c.name_mode !== 'contains' && c.name_mode !== 'starts' ? 'selected' : ''}>est exactement</option><option value="starts" ${c.name_mode === 'starts' ? 'selected' : ''}>commence par</option><option value="contains" ${c.name_mode === 'contains' ? 'selected' : ''}>contient</option></select></label>
            <label>Prénom<input name="first_name" value="${v('first_name')}"></label>
            <label>${i18n('Sexe')}<select name="gender"><option value="">Tous</option><option value="male" ${c.gender === 'male' ? 'selected' : ''}>Hommes</option><option value="female" ${c.gender === 'female' ? 'selected' : ''}>Femmes</option><option value="unknown" ${c.gender === 'unknown' ? 'selected' : ''}>Inconnu</option></select></label>
            <label>Événement<select name="event">${Object.entries(searchEvents).map(([k, l]) => `<option value="${k}" ${(c.event || 'any') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
            <label>Lieu (commune, département, région, pays)<input name="place" value="${v('place')}" placeholder="${i18n('Nord')}"></label>
            <label>Année de<input type="number" name="year_from" value="${v('year_from')}" placeholder="1700"></label>
            <label>à<input type="number" name="year_to" value="${v('year_to')}" placeholder="1800"></label>
            <label>Métier<input name="occupation" value="${v('occupation')}" placeholder="tisserand"></label>
            <label>${i18n('Statut')}<select name="living"><option value="">Tous</option><option value="deceased" ${c.living === 'deceased' ? 'selected' : ''}>Décédés</option><option value="living" ${c.living === 'living' ? 'selected' : ''}>Vivants</option><option value="unknown" ${c.living === 'unknown' ? 'selected' : ''}>À vérifier</option></select></label></div>
            ${c.relation && c.relation_of ? `<input type="hidden" name="relation" value="${v('relation')}"><input type="hidden" name="relation_of" value="${v('relation_of')}">` : ''}${c.ancestors ? '<input type="hidden" name="ancestors" value="1">' : ''}${fam.map(k => `<input type="hidden" name="${k}" value="${v(k)}">`).join('')}
            ${c.relation && c.relation_of || c.ancestors || fam.length ? `<p class="h-understood">${c.relation ? i18n('Venue d’une question : seulement les proches de la fiche #{n}.', {n: v('relation_of')}) : c.ancestors ? i18n('Venue d’une question : seulement les ancêtres de la personne de départ.') : ''}${fam.length ? ` ${i18n('Venue d’une question : les critères de mariage et d’enfants sont gardés.')}` : ''} <button type="button" class="link-button" data-h-search-unscope>retirer cette limite</button></p>` : ''}
            <p class="muted">Exemple : nom « Dupont », événement « Naissance ou baptême », lieu « Nord », année « à 1800 » = tous les Dupont nés dans le Nord avant 1800.</p>
            <div class="page-actions"><button class="button" type="submit">Chercher</button><button class="button secondary" type="button" data-h-search-save>Enregistrer cette recherche</button></div></form>`;
    }
    const criteriaOf = form => { const v = values(form); return {...v, year_from: v.year_from || null, year_to: v.year_to || null}; };
    ext.research = async token => {
        const st = S();
        st.hSearch = st.hSearch || {criteria: {}, id: 0, name: ''};
        const list = await api('saved_searches').catch(() => ({searches: []}));
        if (token !== st.workspaceToken || st.module !== 'recherche') return;
        const ws = A().$('#workspace');
        ws.innerHTML = `<section class="page">${pageHeader('RECHERCHE', 'Recherches enregistrées', 'Enregistre une recherche (« tous les Dupont nés dans le Nord avant 1800 ») pour la relancer en un clic. L’app signale les nouvelles fiches qui y répondent, par exemple après un import ou une fusion.')}
            <div class="h-search-layout"><div>${criteriaForm(st.hSearch.criteria)}<div id="h-search-results"></div></div>
            <aside class="maintenance-panel h-saved-list"><h3>Mes recherches</h3>${(list.searches || []).map(s => `<article class="h-saved ${s.new_count ? 'has-new' : ''} ${Number(st.hSearch.id) === Number(s.id) ? 'is-active' : ''}"><button type="button" class="link-button" data-h-saved-run="${s.id}"><strong>${esc(s.name)}</strong></button>${s.new_count ? ` <span class="h-new-badge">${plural(s.new_count, 'nouvelle')}</span>` : ''}<small>${esc(s.description)}</small><small>${plural(s.count, 'fiche', 'fiches')}${s.error ? ' · ' + esc(s.error) : ''}</small>
                <span class="h-saved-tools">${s.new_count ? `<button type="button" class="link-button" data-h-saved-seen="${s.id}">marquer comme vues</button>` : ''}<button type="button" class="link-button" data-h-saved-delete="${s.id}">supprimer</button></span></article>`).join('') || A().emptyState({text: 'Aucune recherche enregistrée pour l’instant', icon: '🔎', hint: 'Remplis les critères puis enregistre la recherche.'})}</aside></div></section>`;
        const form = ws.querySelector('#h-search-form');
        const run = async (criteria, id = 0) => {
            const box = ws.querySelector('#h-search-results');
            box.innerHTML = window.LCNDA_UI.spinner('Recherche…');
            try {
                const r = await api('saved_search_results', {criteria: JSON.stringify(criteria), id});
                const newOnes = r.people.filter(p => p.is_new).length;
                box.innerHTML = `<h3>${plural(r.count, 'fiche trouvée', 'fiches trouvées')}${newOnes ? ` <span class="h-new-badge">${plural(newOnes, 'nouvelle', 'nouvelles')}</span>` : ''}</h3><p class="muted">${esc(r.description)}</p>
                    ${r.people.length ? `<table class="data-table"><thead><tr>${ext.researchBar ? '<th class="rp-pick-cell"></th>' : ''}<th>Personne</th><th>Naissance</th><th>Décès</th><th></th></tr></thead><tbody>${r.people.map(p => `<tr class="${p.is_new ? 'is-new' : ''}">${ext.researchBar ? ext.researchBar.pickCell(p) : ''}<td>${personLink(p.id, A().personName(p))}</td><td>${esc(p.birth_date || p.birth_year || '')}</td><td>${esc(p.death_date || p.death_year || '')}</td><td>${p.is_new ? '<span class="h-new-badge">nouvelle</span>' : ''}</td></tr>`).join('')}</tbody></table>${r.count > r.people.length ? `<p class="muted">${i18n('Seules les {n} premières sont affichées.', {n: r.people.length})}</p>` : ''}` : empty('Aucune fiche ne répond à ces critères.')}`;
                if (r.people.length) ext.researchBar?.attach(box, r.people, {title: st.hSearch.name || i18n('Recherche multicritère'), criteria: `${i18n('Recherche multicritère')} : ${r.description || ''}`, key: 'saved'}); // ☑ 🏷 📋 · 🗺 Carte · 🧺 📎 (app-recherche-outils.js, app-recherche-kit.js)
            } catch (error) { box.innerHTML = empty(error.message); }
        };
        form.addEventListener('submit', event => { event.preventDefault(); st.hSearch = {criteria: criteriaOf(form), id: 0, name: ''}; run(st.hSearch.criteria); });
        ws.querySelector('[data-h-search-unscope]')?.addEventListener('click', event => { form.querySelectorAll('input[name="relation"],input[name="relation_of"],input[name="ancestors"],input[type="hidden"][name^="marr"],input[type="hidden"][name="married"],input[type="hidden"][name^="children"]').forEach(i => i.remove()); event.target.closest('p').remove(); });
        ws.querySelector('[data-h-search-save]').addEventListener('click', async () => {
            const name = (await A().askText({title: 'Enregistrer la recherche', message: 'Nom de cette recherche :', value: st.hSearch.name || '', okLabel: 'Enregistrer'}))?.trim();
            if (!name) return;
            try { const r = await api('save_saved_search', {}, {method: 'POST', body: {id: st.hSearch.name === name ? st.hSearch.id : 0, name, criteria: criteriaOf(form)}}); st.hSearch = {criteria: criteriaOf(form), id: r.result.id, name}; toast(i18n('Recherche enregistrée ({what}).', {what: plural(r.result.count, 'fiche', 'fiches')})); ext.research(++S().workspaceToken); }
            catch (error) { toast(error.message, 'error'); }
        });
        ws.querySelectorAll('[data-h-saved-run]').forEach(b => b.addEventListener('click', async () => {
            const s = list.searches.find(x => Number(x.id) === Number(b.dataset.hSavedRun));
            st.hSearch = {criteria: s.criteria, id: s.id, name: s.name};
            await ext.research(++S().workspaceToken);
            run(s.criteria, s.id);
        }));
        ws.querySelectorAll('[data-h-saved-seen]').forEach(b => b.addEventListener('click', async () => { await api('mark_saved_search_seen', {}, {method: 'POST', body: {id: b.dataset.hSavedSeen}}); notified = {}; ext.research(++S().workspaceToken); }));
        ws.querySelectorAll('[data-h-saved-delete]').forEach(b => b.addEventListener('click', () => A().deleteWithUndo({action: 'delete_saved_search', body: {id: b.dataset.hSavedDelete}, type: 'saved_search', id: b.dataset.hSavedDelete, message: i18n('Recherche enregistrée supprimée'), after: () => ext.research(++S().workspaceToken)}))); // H7 : ↶ Annuler au lieu de demander
        if (st.hSearch.id || Object.values(st.hSearch.criteria || {}).some(Boolean)) run(st.hSearch.criteria, st.hSearch.id);
    };
    // Nouvelles fiches qui répondent à une recherche enregistrée : signalées après un import, une fusion, une nouvelle fiche…
    let notified = {};
    try { notified = JSON.parse(sessionStorage.getItem('lcnda-saved-search-notified') || '{}'); } catch (_) {}
    let checkTimer = 0;
    async function checkSavedSearches() {
        let data;
        try { data = await api('saved_searches'); } catch (_) { return; }
        const fresh = (data.searches || []).filter(s => s.new_count > (notified[s.id] || 0));
        fresh.forEach(s => { notified[s.id] = s.new_count; });
        try { sessionStorage.setItem('lcnda-saved-search-notified', JSON.stringify(notified)); } catch (_) {}
        if (fresh.length) toast(fresh.map(s => i18n('🔎 « {name} » : {n}', {name: s.name, n: plural(s.new_count, 'nouvelle fiche', 'nouvelles fiches')})).join(' · ') + ' ' + i18n('(Recherche → Recherches enregistrées)'));
    }
    const WATCHED = /^(import_package|import_local_path|merge_gedcom_apply|save_person|merge_persons|merge_duplicates|add_relation|save_event|add_event|bulk_)/;
    window.addEventListener('lcnda:data-changed', event => {
        if (!WATCHED.test(event.detail?.action || '')) return;
        clearTimeout(checkTimer);
        checkTimer = setTimeout(checkSavedSearches, 2500);
    });

    /* ═══════════════════════ 📊 COMPARER AVEC LA FRANCE ═══════════════════════ */

    function sparkline(series, familyYears, from, to, peakYear) {
        const w = 220, h = 40, years = [];
        for (let y = from; y <= to; y++) years.push(y);
        const max = Math.max(1, ...years.map(y => series[y] || 0));
        const pts = years.map((y, i) => `${(i / (years.length - 1 || 1) * w).toFixed(1)},${(h - (series[y] || 0) / max * (h - 4)).toFixed(1)}`).join(' ');
        const xOf = y => ((y - from) / (to - from || 1) * w).toFixed(1);
        return `<svg class="h-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.5"/>${peakYear ? `<line x1="${xOf(peakYear)}" x2="${xOf(peakYear)}" y1="0" y2="${h}" stroke="#999" stroke-dasharray="2 2"/>` : ''}${familyYears.filter(y => y >= from && y <= to).map(y => `<circle cx="${xOf(y)}" cy="${(h - (series[y] || 0) / max * (h - 4)).toFixed(1)}" r="3.2" fill="#cc4700"/>`).join('')}</svg>`;
    }
    ext.graphStats.firstnames_france = async token => {
        const st = S(), minYear = Number(st.hNamesMinYear) || 1900;
        // 📊 la zone de comparaison (pack « Prénoms d’ici et d’ailleurs » : France, un département, Suisse, Québec)
        if (st.hNamesZone === undefined) { try { st.hNamesZone = Number(localStorage.getItem('genealogie-prenoms-zone')) || 0; } catch (_) { st.hNamesZone = 0; } }
        const data = await api('firstnames_france', {min_year: minYear, ...(st.hNamesZone ? {zone: st.hNamesZone} : {})});
        if (token !== st.workspaceToken || st.module !== 'graphiques') return;
        const meta = data.meta;
        const rows = data.names || [];
        const zones = data.zones || [];
        const from = meta ? Math.max(meta.from, minYear) : minYear, to = meta ? meta.to : new Date().getFullYear();
        const where = meta?.pack ? meta.zone_where : i18n('en France');
        const phrase = r => {
            if (!meta) return '';
            if (!r.peak_year) return meta.pack ? i18n('<em>{name}</em> : prénom rare {where}, absent du fichier.', {name: esc(r.name), where: esc(where)}) : i18n('<em>{name}</em> : prénom très rare en France (moins de 3 naissances par an), absent du fichier.', {name: esc(r.name)});
            const given = r.family_years.map(y => { const diff = y - r.peak_year; return `${y} ${Math.abs(diff) <= 2 ? i18n('(en pleine mode)') : diff < 0 ? i18n('({n} ans avant le pic : en avance)', {n: -diff}) : i18n('({n} ans après le pic)', {n: diff})}`; });
            return meta.pack ? i18n('<strong>{name}</strong> : au sommet {where} vers <strong>{year}</strong> ({n} enfants). Ta famille l’a donné en {list}.', {name: esc(r.name), where: esc(where), year: String(r.peak_year), n: fmt(r.peak_count), list: given.join(', ')})
                : i18n('<strong>{name}</strong> : au sommet en France vers <strong>{year}</strong> ({n} bébés). Ta famille l’a donné en {list}.', {name: esc(r.name), year: String(r.peak_year), n: fmt(r.peak_count), list: given.join(', ')});
        };
        const manual = meta?.pack ? meta.manual : meta;
        const COUNTRY = {FR: 'France', CH: 'Suisse', QC: 'Québec'};
        const zoneSelect = zones.length ? `<label class="h-inline">${esc(i18n('Comparer avec'))} <select id="h-names-zone">${['FR', 'CH', 'QC'].filter(c => zones.some(z => z.country === c)).map(c => `<optgroup label="${esc(i18n(COUNTRY[c]))}">${zones.filter(z => z.country === c).sort((a, b) => (a.code === '' ? -1 : b.code === '' ? 1 : a.code.localeCompare(b.code))).map(z => `<option value="${z.country === 'FR' && z.code === '' ? 0 : z.id}" ${(meta?.zone === z.id) ? 'selected' : ''}>${esc(z.code === '' ? i18n('{c} entière', {c: i18n(COUNTRY[c])}) : `${z.code} — ${z.name}`)}${z.country === 'CH' && z.code === '' ? ' ' + esc(i18n('(personnes vivant en Suisse)')) : ''}</option>`).join('')}</optgroup>`).join('')}</select></label>` : '';
        const manualBlock = `<p>${manual ? `✅ ${i18n('{n} lignes importées, de {a} à {b}', {n: fmt(manual.rows), a: String(manual.from), b: String(manual.to)})}${manual.file ? ` (${esc(manual.file)})` : ''}.` : 'Télécharge le « Fichier des prénoms — France » (CSV, quelques Mo) sur le site de l’INSEE, puis importe-le ici. Il reste sur ton ordinateur.'}</p>
                <p><a href="https://www.insee.fr/fr/statistiques/2540004" target="_blank" rel="noopener noreferrer">Fichier des prénoms sur insee.fr ↗</a> · <a href="https://www.data.gouv.fr/fr/datasets/fichier-des-prenoms-depuis-1900/" target="_blank" rel="noopener noreferrer">sur data.gouv.fr ↗</a></p>
                <form id="h-prenoms-import" class="page-actions"><input type="file" name="file" accept=".csv,.txt,.zip" required><button class="button small" type="submit">${manual ? 'Remplacer' : 'Importer'}</button><span class="muted" data-h-import-status></span></form>`;
        const hasPack = !!ext.prenomsPays;
        A().$('#workspace').innerHTML = `<section class="page">${pageHeader('STATISTIQUES', 'Prénoms : la famille et la France', 'La mode des prénoms de ta famille comparée à la France entière, à un département, à la Suisse ou au Québec, d’après les fichiers publics des prénoms (en France : naissances depuis 1900, il n’y a pas de données avant).')}
            <section class="maintenance-panel"><h3>${esc(i18n('Fichiers des prénoms'))}</h3>
                ${hasPack ? '<div data-h-prenoms-pack></div>' : ''}
                ${meta?.pack ? `<p>✅ ${esc(i18n('Comparé avec : {z} ({a}–{b})', {z: meta.zone_name, a: String(meta.from), b: String(meta.to)}))}${meta.source ? ` · <small>${esc(meta.source.mention)}</small>` : ''}</p>` : ''}
                ${zoneSelect}
                ${hasPack ? `<details class="h-prenoms-manual" ${!meta?.pack && manual ? 'open' : ''}><summary>${esc(i18n('Ou importer un fichier de l’INSEE (France entière, sans Internet)'))}</summary>${manualBlock}</details>` : manualBlock}
                <label class="h-inline">Prénoms donnés à partir de <select id="h-names-min">${[1900, 1920, 1945, 1970].map(y => `<option value="${y}" ${minYear === y ? 'selected' : ''}>${y}</option>`).join('')}</select></label></section>
            ${rows.length ? `<div class="data-table-wrap"><table class="data-table h-names-table"><thead><tr><th>Prénom</th><th>Dans la famille</th><th>${meta?.pack ? esc(`${meta.zone_name} (${from}–${to})`) : i18n('En France ({a}–{b})', {a: String(from), b: String(to)})}</th><th>Comparaison</th></tr></thead><tbody>${rows.map(r => `<tr><td><strong>${esc(r.name)}</strong> <small>${r.sex === 2 ? '♀' : r.sex === 1 ? '♂' : ''}</small></td><td>${r.people.slice(0, 6).map(p => `${personLink(p.id, p.name)} <small>${p.year}</small>`).join('<br>')}${r.people.length > 6 ? `<span data-h-names-more hidden><br>${r.people.slice(6).map(p => `${personLink(p.id, p.name)} <small>${p.year}</small>`).join('<br>')}</span><br><button type="button" class="link-button" data-h-names-toggle data-more="${r.people.length - 6}" aria-expanded="false">+ ${plural(r.people.length - 6, 'personne')}</button>` : ''}</td><td>${meta && r.peak_year ? sparkline(r.series, r.family_years, from, to, r.peak_year) : '—'}</td><td>${phrase(r)}</td></tr>`).join('')}</tbody></table></div><p class="muted">${meta?.pack ? esc(i18n('Courbe : nombre d’enfants comptés chaque année ({z}) ; trait pointillé : l’année du pic ; points orange : les années où ta famille l’a donné.', {z: meta.zone_name})) : 'Courbe : nombre de naissances en France chaque année ; trait pointillé : l’année du pic ; points orange : les années où ta famille l’a donné.'}</p>` : empty(i18n('Aucune naissance datée depuis {year} dans ta base.', {year: String(minYear)}))}</section>`;
        // 📦 Installer / 🗑 Supprimer le pack (assets/js/heritage-prenoms-pays.js) : la page se redessine quand il change
        const packHost = A().$('[data-h-prenoms-pack]');
        if (packHost) ext.prenomsPays.panel(packHost, () => { if (token === st.workspaceToken) ext.graphStats.firstnames_france(++st.workspaceToken); });
        // « ＋ 12 personnes » : déplie (ou replie) le reste de la liste
        A().$('#workspace > section').addEventListener('click', event => {
            const button = event.target.closest('[data-h-names-toggle]'); if (!button) return;
            const more = button.parentElement.querySelector('[data-h-names-more]'), open = more.hidden;
            more.hidden = !open; button.setAttribute('aria-expanded', String(open));
            const n = Number(button.dataset.more);
            button.textContent = open ? 'Replier' : `+ ${plural(n, 'personne')}`;
        });
        A().$('#h-names-min').addEventListener('change', event => { st.hNamesMinYear = Number(event.target.value); ext.graphStats.firstnames_france(++st.workspaceToken); });
        A().$('#h-names-zone')?.addEventListener('change', event => { st.hNamesZone = Number(event.target.value) || 0; try { localStorage.setItem('genealogie-prenoms-zone', String(st.hNamesZone)); } catch (_) {} ext.graphStats.firstnames_france(++st.workspaceToken); });
        A().$('#h-prenoms-import').addEventListener('submit', async event => {
            event.preventDefault();
            const fd = new FormData(event.currentTarget); fd.append('csrf', st.csrf);
            const status = event.currentTarget.querySelector('[data-h-import-status]');
            status.textContent = 'Import en cours (une minute environ)…';
            try {
                const response = await fetch('api.php?action=insee_prenoms_import', {method: 'POST', body: fd, headers: {'X-CSRF-Token': st.csrf}});
                const r = await response.json();
                if (!response.ok || r.error) throw new Error(r.error || 'Import impossible');
                toast(i18n('Prénoms importés : {n} lignes ({a}–{b}).', {n: fmt(r.rows), a: String(r.from), b: String(r.to)}));
                ext.graphStats.firstnames_france(++st.workspaceToken);
            } catch (error) { status.textContent = ''; toast(error.message, 'error'); }
        });
    };
    ext.graphStats.probate_wealth = async token => {
        const st = S();
        const data = await api('probate_inventories');
        if (token !== st.workspaceToken || st.module !== 'graphiques') return;
        let sosa = {};
        try { sosa = JSON.parse(localStorage.getItem('genealogie-sosa-map') || '{}'); } catch (_) {}
        const rows = (data.inventories || []).map(r => ({...r, days: workDays(r.net, r.currency, r.year), gen: Number(sosa[r.person_id]) ? Math.floor(Math.log2(Number(sosa[r.person_id]))) + 1 : null})).sort((a, b) => (a.year || 9999) - (b.year || 9999));
        const max = Math.max(1, ...rows.map(r => r.days || 0));
        const gens = {};
        rows.filter(r => r.gen && r.days).forEach(r => { (gens[r.gen] ||= []).push(r); });
        const genRows = Object.entries(gens).sort((a, b) => b[0] - a[0]).map(([g, list]) => ({g: Number(g), avg: list.reduce((s, r) => s + r.days, 0) / list.length, list}));
        const maxG = Math.max(1, ...genRows.map(g => g.avg));
        A().$('#workspace').innerHTML = `<section class="page">${pageHeader('STATISTIQUES', 'Richesse d’après les inventaires après décès', 'Le total net de chaque inventaire, converti en journées de travail d’un journalier de province (même convertisseur que Réglages → Calendrier / mesures). Ordre de grandeur pour comparer les générations entre elles, pas un montant exact.', '<button type="button" class="button secondary" data-h-open-list="probate">Saisir un inventaire</button>')}
            ${genRows.length ? `<section class="maintenance-panel"><h3>Par génération (numéros Sosa)</h3><table class="data-table"><thead><tr><th>Génération</th><th>Inventaires</th><th>Moyenne</th><th></th></tr></thead><tbody>${genRows.map(g => `<tr><td>${i18n('{n}<sup>e</sup> génération', {n: g.g})}</td><td>${g.list.map(r => personLink(r.person_id, r.person_name, r.year || '')).join('<br>')}</td><td>${i18n('{n} journées', {n: fmt(g.avg)})}<br><small>${i18n('{n} années de travail', {n: fmt(g.avg / 250, 1)})}</small></td><td class="h-bar-cell"><span class="h-bar" style="width:${Math.round(100 * g.avg / maxG)}%"></span></td></tr>`).join('')}</tbody></table></section>` : ''}
            ${rows.length ? `<section class="maintenance-panel"><h3>Chaque inventaire</h3><table class="data-table"><thead><tr><th>Année</th><th>Personne</th><th>Total net</th><th>Journées de travail</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.year || '?')}</td><td>${personLink(r.person_id, r.person_name)}${r.gen ? ` <small>${i18n('(gén. {n})', {n: r.gen})}</small>` : ''}</td><td>${esc(moneyText(r.net, r.currency))}</td><td>${r.days ? `${fmt(r.days)}<br><small>${i18n('{n} années', {n: fmt(r.days / 250, 1)})}</small>` : '<small>année inconnue</small>'}</td><td class="h-bar-cell">${r.days ? `<span class="h-bar" style="width:${Math.round(100 * r.days / max)}%"></span>` : ''}</td></tr>`).join('')}</tbody></table></section>` : empty('Aucun inventaire après décès. Saisis-en un dans Listes → Inventaires après décès.')}</section>`;
    };

    /* ═══════════════════════ WIDGETS DU TABLEAU DE BORD ═══════════════════════ */

    let overviewPromise = null;
    const overview = () => { overviewPromise = overviewPromise || api('heritage_overview').finally(() => setTimeout(() => { overviewPromise = null; }, 3000)); return overviewPromise; };
    const more = (list, label) => `<div class="page-actions"><button type="button" class="button small secondary" data-h-open-list="${list}">${esc(label)}</button></div>`;
    ext.dashboard.voyages_widget = {load: overview, render: (index, widget, span, data) => {
        const rows = data?.voyages || [];
        return card(index, 'Départs et émigration', rows.length || '', rows.length ? `${voyagePaths(rows)}<ul class="h-widget-list">${rows.slice(0, 6).map(v => `<li>${personLink(v.person_id, v.person_name)} — ${esc(voyageTitle(v))}${v.ship_name ? ` <small>(${esc(v.ship_name)})</small>` : ''}</li>`).join('')}</ul>${more('voyages_list', 'Tous les départs')}` : empty('Aucun départ enregistré : coche « Départs / émigration » sur une fiche.'), span);
    }};
    ext.dashboard.placements_widget = {load: overview, render: (index, widget, span, data) => {
        const rows = data?.placements || [];
        return card(index, 'Enfants placés', rows.length || '', rows.length ? `${placementMap(rows)}<ul class="h-widget-list">${rows.slice(0, 6).map(r => `<li>${personLink(r.person_id, r.person_name)} — ${esc(r.kind_label)}${r.place_text ? ' à ' + esc(r.place_text) : ''}${r.duration ? ` <small>(${esc(r.duration)})</small>` : ''}</li>`).join('')}</ul>${more('placements_list', 'Tous les placements')}` : empty('Aucun enfant placé enregistré.'), span);
    }};
    ext.dashboard.heraldry_widget = {load: overview, render: (index, widget, span, data) => {
        const rows = data?.coats_of_arms || [];
        registerCoatMedia(rows);
        return card(index, 'Armoiries', rows.length || '', rows.length ? `<div class="h-coats">${rows.slice(0, 4).map(c => coatCardHtml(c, {compact: true})).join('')}</div>${more('coats_of_arms', 'Toutes les armoiries')}` : empty('Aucune armoirie.') + more('coats_of_arms', 'Ajouter des armoiries'), span);
    }};
    ext.dashboard.poilus_widget = {load: overview, render: (index, widget, span, data) => {
        const rows = data?.poilus || [];
        return card(index, 'Poilus 14-18', rows.length || '', rows.length ? `<ul class="h-widget-list">${rows.slice(0, 8).map(r => { const hurt = (r.events || []).find(e => ['blesse', 'tue', 'disparu', 'gaze', 'prisonnier'].includes(e.kind)); const u = hurt ? unitAt(r.units || [], hurt.event_date) : (r.units || [])[0]; return `<li>${chip(r.person)}${u ? ` — ${esc(u.unit_name)}` : ''}${hurt ? `<br><small>${esc(hurt.kind_label)} le ${esc(dateFr(hurt.event_date))}${hurt.place_text ? ' à ' + esc(hurt.place_text) : ''}</small>` : ''}${u ? `<br>${jmoLinks(u, hurt?.event_date || '')}` : ''}</li>`; }).join('')}</ul>${more('poilus_list', 'Tous les poilus')}` : empty('Aucun poilu : coche « Poilu 14-18 » sur une fiche.'), span);
    }};
    ext.dashboard.saved_searches_widget = {load: () => api('saved_searches'), render: (index, widget, span, data) => {
        const rows = data?.searches || [];
        return card(index, 'Recherches enregistrées', rows.length || '', rows.length ? `<ul class="h-widget-list">${rows.map(s => `<li><button type="button" class="link-button" data-h-run-saved="${s.id}">${esc(s.name)}</button> <small>${plural(s.count, 'fiche', 'fiches')}</small>${s.new_count ? ` <span class="h-new-badge">${plural(s.new_count, 'nouvelle')}</span>` : ''}</li>`).join('')}</ul>` : empty('Aucune recherche enregistrée (Recherche → Recherche multicritère).'), span);
    }};
    document.addEventListener('click', event => {
        const b = event.target.closest?.('[data-h-run-saved]');
        if (!b) return;
        S().researchKind = 'saved'; S().hSearch = {criteria: {}, id: 0, name: ''};
        A().api('saved_searches').then(d => { const s = (d.searches || []).find(x => Number(x.id) === Number(b.dataset.hRunSaved)); if (s) S().hSearch = {criteria: s.criteria, id: s.id, name: s.name}; A().setModule('recherche'); });
    });
    ext.dashboard.field_trips_widget = {load: () => api('field_trips', {status: 'todo'}), render: (index, widget, span, data) => {
        const rows = data?.trips || [];
        return card(index, 'Circuits sur le terrain', rows.length || '', rows.length ? `<ul class="h-widget-list">${rows.slice(0, 6).map(t => `<li><button type="button" class="link-button" data-h-open-list="field_trips" data-h-edit="${t.id}">🚗 ${esc(t.title)}</button><br><small>${esc(t.date_start ? dateFr(t.date_start) : 'dates à fixer')} · ${plural(Number(t.stop_count), 'étape', 'étapes')}${Number(t.stop_count) ? ` · ${plural(Number(t.done_count) || 0, 'faite', 'faites')}` : ''}</small></li>`).join('')}</ul>${more('field_trips', 'Tous les circuits')}` : empty('Aucun circuit à faire.') + more('field_trips', 'Préparer un circuit'), span);
    }};
    ext.dashboard.offsite_backup_widget = {load: () => api('offsite_status'), render: (index, widget, span, data) => card(index, 'Copie hors de l’ordinateur', '', offsiteSummaryHtml(data, true), span)};

    /* ═══════════════════════ 🛟 COPIE HORS DE CET ORDINATEUR ═══════════════════════ */

    function offsiteSummaryHtml(s, compact = false) {
        if (!s) return empty('État indisponible.');
        const sentence = !s.dirs.length ? '⚠ Aucun dossier hors de cet ordinateur n’est réglé : si le Mac est volé ou tombe en panne, tout part avec lui.'
            : s.days === null ? '⚠ Aucune copie hors de cet ordinateur pour l’instant.'
            : s.days === 0 ? '✅ Ta dernière copie hors de cet ordinateur date d’aujourd’hui.'
            : `${s.days >= s.warn_days ? '⚠' : '✅'} ${i18n('Ta dernière copie hors de cet ordinateur date de {what}.', {what: plural(s.days, 'jour', 'jours')})}`;
        return `<p class="h-offsite-sentence ${s.warn ? 'is-warn' : 'is-ok'}">${esc(sentence)}</p>${s.last ? `<small class="muted">${esc(s.last.file || '')} — ${esc(s.last.dir || '')}</small>` : ''}
            ${compact ? `<div class="page-actions">${s.dirs.length ? '<button type="button" class="button small" data-h-offsite-copy>Copier maintenant</button>' : ''}<button type="button" class="button small secondary" data-h-offsite-settings>Régler</button></div>` : ''}`;
    }
    async function offsiteCopy(withMedia = false, button = null) {
        if (button) button.disabled = true;
        try {
            const r = await api('offsite_copy_now', {}, {method: 'POST', body: {with_media: withMedia ? 1 : 0}});
            (r.done || []).forEach(d => toast(d.media_copied ? i18n('Copie faite : {file} (+ {n} médias)', {file: d.dir, n: d.media_copied}) : i18n('Copie faite : {fi}', {fi: d.dir})));
            (r.errors || []).forEach(e => toast(`${e.dir} : ${e.error}`, 'error'));
            return r;
        } catch (error) { toast(error.message, 'error'); } finally { if (button) button.disabled = false; }
    }
    document.addEventListener('click', async event => {
        const c = event.target.closest?.('[data-h-offsite-copy]');
        if (c) { await offsiteCopy(false, c); if (S().module === 'dashboard') A().setModule('dashboard', false); }
        if (event.target.closest?.('[data-h-offsite-settings]')) { S().maintenanceTab = 'export'; A().setModule('maintenance'); setTimeout(() => document.getElementById('h-offsite-panel')?.scrollIntoView({block: 'start'}), 400); }
    });
    ext.exportPanels.push(() => `<section class="maintenance-panel" id="h-offsite-panel"><h3>🛟 Copie hors de cet ordinateur</h3>
        <p>${i18n('La sauvegarde automatique reste sur le même disque : si l’ordinateur est volé ou tombe en panne, tout part avec lui. Choisis un ou plusieurs dossiers <b>ailleurs</b> : disque externe, clé USB, dossier iCloud Drive, Dropbox, OneDrive… L’app y copie la base et te prévient quand la dernière copie devient trop ancienne.')}</p>
        <div data-h-offsite-body>${window.LCNDA_UI.spinner('Chargement…')}</div></section>`);
    ext.afterExport.push(async () => {
        const box = document.querySelector('[data-h-offsite-body]');
        if (!box) return;
        const render = s => {
            box.innerHTML = `${offsiteSummaryHtml(s)}
                <ul class="h-offsite-dirs">${s.dirs.map((d, i) => `<li><code>${esc(d.path)}</code> ${d.reachable ? (d.cloud ? '<span class="collection-kind">synchronisé en ligne</span>' : d.same_disk ? '<span class="collection-kind is-warn">⚠ même disque que la base : ne protège pas d’un vol ou d’une panne</span>' : '<span class="collection-kind">branché</span>') : '<span class="collection-kind is-warn">débranché ou introuvable</span>'}${d.last_file ? ` <small>${i18n('dernière copie : {dt}', {dt: window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? window.LCNDA_I18N.fmtDate(new Date(d.last_file.mtime * 1000), {}) : new Date(d.last_file.mtime * 1000).toLocaleDateString('fr-FR')})}</small>` : ''} <button type="button" class="link-button" data-h-offsite-remove="${i}">retirer</button></li>`).join('') || '<li class="empty-line"><span class="empty-line-ico" aria-hidden="true">🗂️</span><span class="empty-line-text">Aucun dossier.</span></li>'}</ul>
                <div class="form-grid"><label class="span-2">Ajouter un dossier<input type="text" data-h-offsite-new placeholder="/Volumes/MaCle/LCNDA  ou  ~/Library/Mobile Documents/com~apple~CloudDocs/LCNDA" list="h-offsite-suggest"><datalist id="h-offsite-suggest">${(s.suggestions || []).map(x => `<option value="${esc(x.path)}">${esc(x.label)}</option>`).join('')}</datalist></label>
                ${(s.suggestions || []).length ? `<div class="span-2 h-offsite-suggestions">${s.suggestions.map(x => `<button type="button" class="button small secondary" data-h-offsite-suggest="${esc(x.path)}">${esc(x.label)}</button>`).join('')}</div>` : ''}
                <label>Prévenir quand la dernière copie a plus de<span class="h-inline"><input data-unit="jours" type="number" data-h-offsite-days min="1" max="365" value="${s.warn_days}" class="h-narrow"></span></label></div>
                <div class="page-actions"><button type="button" class="button secondary" data-h-offsite-save>Enregistrer les réglages</button>${s.dirs.length ? '<button type="button" class="button" data-h-offsite-now>Copier maintenant</button><button type="button" class="button secondary" data-h-offsite-now-media>Copier avec les médias</button>' : ''}</div>`;
            const dirs = s.dirs.map(d => ({path: d.path, label: d.label}));
            const save = async extra => { try { const r = await api('save_offsite_settings', {}, {method: 'POST', body: {dirs: extra, warn_days: box.querySelector('[data-h-offsite-days]').value}}); render(r.result); toast('Réglages enregistrés.'); } catch (error) { toast(error.message, 'error'); } };
            box.querySelector('[data-h-offsite-save]').addEventListener('click', () => { const v = box.querySelector('[data-h-offsite-new]').value.trim(); save(v ? [...dirs, {path: v}] : dirs); });
            box.querySelectorAll('[data-h-offsite-suggest]').forEach(b => b.addEventListener('click', () => { box.querySelector('[data-h-offsite-new]').value = b.dataset.hOffsiteSuggest; }));
            box.querySelectorAll('[data-h-offsite-remove]').forEach(b => b.addEventListener('click', () => save(dirs.filter((_, i) => i !== Number(b.dataset.hOffsiteRemove)))));
            box.querySelector('[data-h-offsite-now]')?.addEventListener('click', async e => { const r = await offsiteCopy(false, e.currentTarget); if (r?.status) render(r.status); });
            box.querySelector('[data-h-offsite-now-media]')?.addEventListener('click', async e => { const r = await offsiteCopy(true, e.currentTarget); if (r?.status) render(r.status); });
        };
        try { render(await api('offsite_status')); } catch (error) { box.innerHTML = empty(error.message); }
    });
    // Au démarrage : prévenir si la dernière copie hors de l'ordinateur est trop ancienne (une fois par jour)
    const offsiteReminder = async (tries = 0) => {
        if (!S()?.csrf) return;
        // pas par-dessus ce qu'on est en train de faire : une fenêtre ouverte ou un message à l'écran → on repasse plus tard
        if (tries < 20 && (document.querySelector('dialog[open], .ui-toast'))) { setTimeout(() => offsiteReminder(tries + 1), 15000); return; }
        if (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly')) return; // consultation 🔒 : pas de rappel de copie
        let s;
        try { s = await api('offsite_status'); } catch (_) { return; }
        const key = 'lcnda-offsite-warned', day = today();
        let last = '';
        try { last = localStorage.getItem(key) || ''; } catch (_) {}
        if (last === day) return;
        if (s.warn === 'old') toast(s.days === null ? '🛟 Aucune copie hors de cet ordinateur pour l’instant : Réglages → Exporter (GEDCOM, PDF…).' : `🛟 ${i18n('Ta dernière copie hors de cet ordinateur date de {what}.', {what: plural(s.days, 'jour', 'jours')})}`);
        else if (window.LCNDA_EXT?.premierLancement?.isExample()) return; // la famille d'exemple n'a rien à sauver
        else if (s.warn === 'none' && !last) { // toute première ouverture : on laisse découvrir l'app ; le rappel viendra à partir du lendemain
            try { localStorage.setItem(key, new Date(Date.parse(day) - 6 * 86400000).toISOString().slice(0, 10)); } catch (_) {}
            return;
        } else if (s.warn === 'none' && Date.now() - new Date(last).getTime() > 7 * 86400000) toast('🛟 Pense à une copie hors de cet ordinateur (disque externe, clé, iCloud, Dropbox) : Réglages → Exporter (GEDCOM, PDF…).');
        else return;
        try { localStorage.setItem(key, day); } catch (_) {}
        checkSavedSearches();
    };
    setTimeout(() => offsiteReminder(), 6000);
    setTimeout(() => { if (S()?.csrf) checkSavedSearches(); }, 8000);

    /* ═══════════════════════ 👨‍👩‍👧 EXPORT D'UNE SEULE BRANCHE ═══════════════════════ */

    ext.exportPanels.push(() => `<section class="maintenance-panel" id="h-branch-export"><h3>👨‍👩‍👧 GEDCOM d’une seule branche</h3>
        <p>${i18n('Pour un cousin qui ne s’intéresse qu’à sa branche : un GEDCOM limité aux <b>ascendants d’une personne</b>, ou aux <b>descendants d’un couple</b>, au lieu de toute ta base. Combine-le avec « Pour partager » pour masquer les vivants.')}</p>
        <form id="h-branch-form" class="form-grid"><label>Branche<select name="branch_mode"><option value="ascendants">Ascendants d’une personne</option><option value="descendants">Descendants d’un couple (ou d’une personne)</option></select></label>
            <div><span class="pk-lab">Personne</span>${personPick('branch_person', null)}</div>
            <div data-h-partner><span class="pk-lab">Conjoint (pour un couple)</span>${personPick('branch_partner', null)}</div>
            <label>Générations, au plus<input type="number" name="branch_generations" min="1" max="60" value="60"></label>
            <label class="checkbox-line" data-h-spouses><input type="checkbox" name="branch_spouses" checked> Avec les conjoints des descendants</label>
            <label>${i18n('Version')}<select name="gedcom_version"><option value="7">GEDCOM 7.0</option><option value="5.5.1">GEDCOM 5.5.1</option></select></label>
            <label class="checkbox-line"><input type="checkbox" name="share" checked> Pour partager : masquer les vivants et les fiches confidentielles</label>
            <label class="checkbox-line"><input type="checkbox" name="include_media" checked> Médias</label><label class="checkbox-line"><input type="checkbox" name="include_notes" checked> ${i18n('Notes')}</label><label class="checkbox-line"><input type="checkbox" name="include_sources" checked> Sources</label>
            <div class="page-actions" style="grid-column:1/-1"><button class="button" type="submit">Télécharger le GEDCOM de la branche</button></div></form></section>`);
    ext.afterExport.push(() => {
        const form = document.getElementById('h-branch-form');
        if (!form) return;
        const sync = () => { const desc = form.elements.branch_mode.value === 'descendants'; form.querySelector('[data-h-partner]').hidden = !desc; form.querySelector('[data-h-spouses]').hidden = !desc; };
        form.elements.branch_mode.addEventListener('change', sync); sync();
        form.addEventListener('submit', event => {
            event.preventDefault();
            const person = form.querySelector('[name=branch_person]').value;
            if (!person) return window.LCNDA_UI.fail(form.querySelector('[name=person_id], [name=branch_person]'), 'Choisis la personne (dans les suggestions).');
            const url = new URL('api.php', location.href);
            const p = {action: 'export_gedcom', branch_mode: form.elements.branch_mode.value, branch_person: person, branch_partner: form.elements.branch_mode.value === 'descendants' ? form.querySelector('[name=branch_partner]').value : '', branch_generations: form.elements.branch_generations.value,
                branch_spouses: form.elements.branch_spouses.checked ? '1' : '0', gedcom_version: form.elements.gedcom_version.value, share: form.elements.share.checked ? '1' : '0',
                include_media: form.elements.include_media.checked ? '1' : '0', include_notes: form.elements.include_notes.checked ? '1' : '0', include_sources: form.elements.include_sources.checked ? '1' : '0', include_living: '1'};
            Object.entries(p).forEach(([k, v]) => v !== '' && url.searchParams.set(k, v));
            if (typeof window.LCNDA_GENEALOGY === 'string') url.searchParams.set('g', window.LCNDA_GENEALOGY); // la généalogie de cette fenêtre (api.php refuse sinon)
            (ext.exporteLance || (u => location.assign(u)))(url.toString());
        });
    });
})();

/* LCNDA — une carte ou un diagramme qui nomme une personne vivante ou confidentielle dans son titre, son sous-titre ou un texte
 * tapé à la main : avant d'enregistrer un fichier ou de partager, une fenêtre prévient (une seule fois par titre).
 * LCNDA_EXT.titreGarde(textes, svg) → true : on continue. La comparaison des noms se fait côté propriétaire (lib/vivants.php). */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const passed = new Set(); // les titres pour lesquels on a déjà répondu « Continuer quand même »
    /** les textes d'un dessin : chaque <text> en une ligne (un titre coupé en deux reste lisible) */
    function svgTexts(svg) {
        if (!svg) return [];
        try {
            const doc = new DOMParser().parseFromString(String(svg), 'image/svg+xml');
            return [...doc.getElementsByTagName('text')].map(t => (t.children.length ? [...t.childNodes].map(n => n.textContent).join(' ') : t.textContent));
        } catch (_) { return []; }
    }
    async function names(list) {
        const found = new Set(); let part = '';
        const send = async () => { if (!part.trim()) return; const r = await window.LCNDA_APP.api('noms_dans_titre', {t: part}, {lcExplicit: true}); (r.names || []).forEach(n => found.add(n)); part = ''; };
        for (const t of list) { if ((part + t).length > 1500) await send(); part += String(t).slice(0, 1500) + '\n. '; }
        await send();
        return [...found];
    }
    function ask(found, fix) {
        return new Promise(resolve => {
            let go = false, fixing = false;
            const open = ext.openDialog;
            if (!open) return resolve(true);
            open({eyebrow: '🔒', title: T('Un nom de personne vivante ou confidentielle'), submitLabel: T('Continuer quand même'), closeLabel: T('Annuler'),
                body: `<p>${esc(T('Ce fichier affiche : {noms}. Il partira tel quel.', {noms: found.join(', ')}))}</p><p><button type="button" class="button secondary" data-titre-fix>✎ ${esc(T('Corriger le titre'))}</button></p>`,
                onSubmit: () => { go = true; },
                onOpen: d => {
                    d.classList.add('titre-garde');
                    d.querySelector('[data-titre-fix]').addEventListener('click', () => { fixing = true; d.close(); });
                    d.addEventListener('close', () => { resolve(go); if (fixing) setTimeout(() => corriger(found, fix), 60); });
                }});
        });
    }
    /** « ✎ Corriger le titre » : les fenêtres se ferment, le champ qui contient le nom est choisi */
    function corriger(found, fix) {
        document.querySelectorAll('dialog[open].ui-export, dialog[open].clx-dlg').forEach(d => d.close());
        if (fix && fix(found) !== false) return;
        const wanted = found.map(fold);
        const field = [...document.querySelectorAll('input[type="text"], input:not([type]), textarea')].find(e => e.getClientRects().length && wanted.some(n => fold(e.value).includes(n)));
        if (field) { field.scrollIntoView({block: 'center'}); field.focus(); field.select(); }
        else window.LCNDA_APP?.toast?.(T('Corrige le texte dans les réglages du diagramme ou de la carte, puis recommence.'), 'info');
    }
    ext.titreGarde = async function titreGarde(textes = [], svg = '', {fix = null} = {}) {
        if (document.body.classList.contains('is-kiosk') || document.body.classList.contains('ms-on')) return true;
        const list = [...new Set([...textes, ...svgTexts(svg)].map(t => String(t || '').trim()).filter(t => /\S\s+\S/.test(t)))];
        if (!list.length) return true;
        let found = []; try { found = await names(list); } catch (_) { return true; }
        if (!found.length) return true;
        const key = list.filter(t => found.some(n => fold(t).includes(fold(n)))).join('|') || found.join('|');
        if (passed.has(key)) return true;
        const ok = await ask(found, fix);
        if (ok) passed.add(key);
        return ok;
    };
})();
