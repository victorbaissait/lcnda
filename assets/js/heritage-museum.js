/**
 * 🏛️ Musée de famille (serveur : lib/museum.php ; visite 3D : museum-viewer.js).
 * On y entre par la Pièce d'archives (porte « Musée ») : visite, aménagement des salles, partage et musées reçus.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = value => A().escapeHtml(value ?? '');
    const api = (...args) => A().api(...args);
    const toast = (...args) => A().toast(...args);
    const S = () => A().state;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const KINDS = {photo: '🖼️ Photo', document: '📜 Document', artwork: '🎨 Œuvre', object: '🏺 Objet', text: '🔤 Texte au mur', decor: '🪴 Décor', seat: '🪑 Siège',
        video: '🎬 Vidéo', tree: '🌳 Arbre au mur', map: '🗺 Carte des origines', diagram: '📈 Diagramme', stairs: '🪜 Escalier'}; // Musée+ (maquette musee-plus-20)
    const SPECIAL = ['video', 'tree', 'map', 'diagram', 'stairs']; // leur sorte ne se change pas dans la fiche
    const V = () => window.LCNDA_MUSEUM_VIEWER;
    const inKiosk = () => document.body.classList.contains('is-kiosk');
    /** 📐 Améliorer dans l'atelier de mise en page : l'image dessinée devient une page modifiable (heritage-carte-v2b.js) */
    const toLayout = o => ext.v2bToLayout?.image ? ext.v2bToLayout.image(o) : toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
    const layoutBtn = attr => `<button type="button" class="button small secondary" ${attr} title="${esc(i18n('Améliorer dans l’atelier de mise en page'))}">📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>`;
    const isHommage = it => it?.kind === 'decor' && it?.settings?.model === 'hommage';
    const WALLS = {back: 'Mur du fond', left: 'Mur de gauche', right: 'Mur de droite', front: 'Mur d’entrée', center: 'Au milieu de la salle'};
    const MODELS = {bench: 'Banc', chair: 'Chaise', sofa: 'Canapé', plant: 'Plante', column: 'Colonne', pedestal: SENS('Socle', 'pedestal'), rope: 'Cordon', rug: 'Tapis', lamp: 'Lampadaire', vase: 'Vase sur socle', piano: 'Piano', table: 'Table', screen: 'Paravent', hommage: '🕯 Coin hommage'};
    const SEATS = ['bench', 'chair', 'sofa'];
    let threePromise = null;
    const loadThree = () => (threePromise ??= import('../vendor/three.module.js'));

    async function postForm(action, fd) {
        fd.append('csrf', S().csrf);
        const r = await fetch('api.php?action=' + action, {method: 'POST', body: fd, headers: {'X-CSRF-Token': S().csrf}});
        const j = await r.json().catch(() => ({error: 'Réponse illisible du serveur'}));
        if (!r.ok || j.error) throw new Error(j.error || 'Erreur');
        return j;
    }
    const post = (action, body) => api(action, {}, {method: 'POST', body});

    /* ───────── Visite ───────── */

    let current = {id: 0, room: 0}, opening = false;
    async function openMuseum(id = current.id, room = 0) {
        if (opening) return;
        let data;
        opening = true;
        let THREE;
        try { data = (await api('museum', {id})).museum; THREE = await loadThree(); } catch (error) { return toast(error.message, 'error'); } finally { opening = false; }
        current = {id: data.id, room};
        document.getElementById('h-museum-dialog')?.close();
        const dlg = document.createElement('dialog');
        dlg.className = 'h-museum-dialog'; dlg.id = 'h-museum-dialog';
        dlg.innerHTML = '<div class="h-museum-stage" tabindex="0"></div>';
        document.body.appendChild(dlg);
        dlg.addEventListener('cancel', e => { if (e.target !== dlg) return; if (dlg.querySelector('.lm-overlay:not([hidden])')) e.preventDefault(); });
        let viewer = null; // propre à cette fenêtre : en fermer une ancienne ne détruit jamais la nouvelle
        dlg.addEventListener('close', () => { viewer?.destroy(); viewer = null; dlg.remove(); });
        dlg.showModal();
        viewer = window.LCNDA_MUSEUM_VIEWER.mount(THREE, dlg.querySelector('.h-museum-stage'), data, {
            startRoom: room, canEdit: !document.body.classList.contains('is-kiosk'), // un musée reçu s'ouvre en lecture seule dans l'aménagement
            onRoom: i => { current.room = i; },
            onExit: () => { dlg.close(); A().openArchiveRoom?.(); },
            onEdit: i => { dlg.close(); openEditor(data.id, i); },
            onSign: async (name, message) => (await post('museum_sign', {museum_id: data.id, name, message})).result.guestbook,
            toLayout: inKiosk() ? null : toLayout, // 📐 jamais en consultation (ni dans le site exporté)
        });
    }
    ext.openMuseum = openMuseum;

    /* ───────── Aménagement ───────── */

    async function openEditor(id = current.id, roomIndex = 0, roomId = 0) {
        let data, museums;
        try { [data, museums] = await Promise.all([api('museum', {id}).then(r => r.museum), api('museums').then(r => r.museums)]); } catch (error) { return toast(error.message, 'error'); }
        current.id = data.id;
        if (roomId) { const k = data.rooms.findIndex(r => r.id === Number(roomId)); if (k >= 0) roomIndex = k; } // 🏠 le musée tout juste bâti s'ouvre sur sa première salle
        const room = data.rooms[Math.max(0, Math.min(data.rooms.length - 1, roomIndex))];
        document.getElementById('h-museum-editor')?.remove();
        const dlg = document.createElement('dialog');
        dlg.className = 'modal h-modal h-modal-wide h-museum-editor'; dlg.id = 'h-museum-editor';
        const readOnly = Number(data.imported) === 1;
        const floorList = floorsOf(data), levels = floorList.length, floor = levelOf(room), today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); // 🪜 de la cave au 5e étage
        const roomReserve = r => V().expoState?.(r, today) === 'ended' && (r.settings.expo.after || 'reserve') === 'reserve';
        const expoTag = r => { const st = V().expoState?.(r, today); return st ? ` <small class="h-me-tag">🗓 ${esc(st === 'open' ? i18n('exposition en cours') : st === 'soon' ? i18n('exposition à venir') : i18n('exposition finie'))}</small>` : ''; };
        const thumb = it => it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy">` : `<span>${esc((KINDS[it.kind] || '').split(' ')[0] || '•')}</span>`;
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">MUSÉE DE FAMILLE</span><h2>${readOnly ? 'Musée reçu : ' : 'Aménager : '}${esc(data.title)}</h2></div><span class="h-avx-headbtns">${ext.fullButton ? ext.fullButton('museum') : ''}<button class="icon-button" type="button" data-me-close aria-label="Fermer">×</button></span></div>
            <div class="h-me-grid">
            <aside class="h-me-side">
                <section><h3>Le musée</h3>${readOnly ? `<p>${esc(data.subtitle || '')}</p><p class="muted">${data.author ? i18n('Reçu de {nm}.', {nm: esc(data.author)}) : i18n('Reçu.')} ${esc(i18n('Un musée reçu se visite ; il ne se modifie pas.'))}</p>` : `<form data-me-museum class="h-me-form">
                    <label>Nom<input name="title" value="${esc(data.title)}" maxlength="120"></label><label>Sous-titre<input name="subtitle" value="${esc(data.subtitle)}" maxlength="200"></label>
                    <label>Mot d’accueil<textarea name="intro" rows="3">${esc(data.intro)}</textarea></label><label>Conçu par<input name="author" value="${esc(data.author)}" maxlength="120" placeholder="Ton nom (affiché dans le catalogue et quand tu partages)"></label>
                    <label class="checkbox-line"><input type="checkbox" name="guestbook" ${data.settings.guestbook === false ? '' : 'checked'}> Livre d’or à l’entrée</label>
                    ${levelsField(data.settings)}
                    ${musicField('museum', data.settings, data.music)}
                    <span class="h-me-buttons"><button type="button" class="button small secondary" data-me-hunt>🧒 ${esc(i18n('Chasse aux objets'))}${(data.settings.hunt?.items || []).length ? ` (${data.settings.hunt.items.length})` : ''}</button></span>
                    <button class="button small" type="submit">Enregistrer</button></form>`}${houseLinkBox(data, readOnly)}</section>
                <section><h3>Les salles</h3><ol class="h-me-rooms">${data.rooms.map((r, i) => `<li class="${r.id === room?.id ? 'is-active' : ''}${roomReserve(r) ? ' is-reserve' : ''}"><button type="button" class="link-button" data-me-room="${i}">${r.settings?.garden ? '🌿 ' : r.settings?.corridor ? '⏳ ' : ''}${esc(r.name)}</button> <small>${r.items.length}${levels > 1 ? ` · ${esc(V().draw ? levelLabel(r) : '')}` : ''}</small>${roomReserve(r) ? ` <small class="h-me-tag">${esc(i18n('Réserve'))}</small>${readOnly ? '' : `<button type="button" class="link-button" data-me-reopen="${i}">${esc(i18n('Rouvrir'))}</button>`}` : expoTag(r)}${readOnly ? '' : `<span><button type="button" class="icon-button" data-me-room-up="${i}" title="Monter" ${i ? '' : 'disabled'}>↑</button><button type="button" class="icon-button" data-me-room-down="${i}" title="Descendre" ${i < data.rooms.length - 1 ? '' : 'disabled'}>↓</button></span>`}</li>`).join('')}</ol>
                    ${readOnly ? '' : `<span class="h-me-buttons"><button type="button" class="button small secondary" data-me-room-add>＋ Nouvelle salle</button><button type="button" class="button small secondary" data-me-room-add="corridor">＋ ⏳ ${esc(i18n('Couloir du temps'))}</button><button type="button" class="button small secondary" data-me-room-add="garden">＋ 🌿 ${esc(i18n('Jardin'))}</button></span>`}</section>
                <section><h3>Partager</h3><p class="muted">${i18n('Un <b>site web</b> s’ouvre d’un double-clic sur n’importe quel ordinateur (ou se met en ligne) ; un proche importe le <b>fichier LCNDA</b> dans son app LCNDA.')}</p>
                    <div class="h-me-buttons"><a class="button small secondary" href="api.php?action=museum_export&id=${data.id}&format=site" download>🌐 Site web (.zip)</a><a class="button small secondary" href="api.php?action=museum_export&id=${data.id}&format=lcnda" download>📦 Fichier LCNDA</a><button type="button" class="button small secondary" data-me-print>🗂 Catalogue</button><button type="button" class="button small secondary" data-me-share="ticket">🎟 ${esc(i18n('Billet et plan'))}</button><button type="button" class="button small secondary" data-me-share="cards">💌 ${esc(i18n('Cartes postales'))}</button></div>
                    <p class="muted h-me-note">${esc(i18n('Les personnes vivantes et les fiches confidentielles ne partent jamais dans le site ni dans le fichier : leurs éléments restent ici.'))}</p></section>
                <section><h3>Musées</h3><ul class="h-me-museums">${museums.map(m => `<li class="${Number(m.id) === data.id ? 'is-active' : ''}"><button type="button" class="link-button" data-me-museum-open="${m.id}">${esc(m.title)}</button><small>${Number(m.imported) ? (m.author ? i18n('reçu de {nm}', {nm: esc(m.author)}) : i18n('reçu')) : i18n('le mien')} · ${A().plural(m.rooms, 'salle')}</small>${Number(m.imported) ? `<button type="button" class="icon-button danger" data-me-museum-del="${m.id}" title="Supprimer ce musée reçu">🗑</button>` : ''}</li>`).join('')}</ul>
                    <button type="button" class="button small secondary" data-me-import>⤒ Importer un musée reçu…</button></section>
                ${data.guestbook.length ? `<section><h3>Livre d’or</h3><ul class="h-me-book">${data.guestbook.map(g => `<li><p>${esc(g.message)}</p><small>${esc(g.name)} · ${esc(g.date)}</small>${readOnly ? '' : `<button type="button" class="icon-button danger" data-me-book-del="${g.id}" title="Supprimer ce message">🗑</button>`}</li>`).join('')}</ul></section>` : ''}
            </aside>
            <section class="h-me-main"><section class="h-me-mplan"><div class="h-me-plan-head"><h3>🗺️ Plan du musée</h3>${levels > 1 ? `<span class="h-me-floors" role="tablist">${floorList.map(l => `<button type="button" role="tab" class="button small ${l === floor ? '' : 'secondary'}" aria-selected="${l === floor}" data-me-floor="${l}">${esc(levelLabel({settings: {level: l}}))}</button>`).join('')}</span>` : ''}<small class="muted">${readOnly ? 'Vu de dessus : les salles et leurs portes.' : 'Vu de dessus, comme un plan de maison : glisse une salle pour la placer, tire un de ses bords ou un coin pour l’agrandir (⇧ Maj sur un coin : garder les proportions). Deux salles collées par un mur sont reliées par une porte ; clic sur une porte pour la fermer ou la rouvrir. Clic sur une salle pour l’aménager.'}</small></div>
                <svg data-me-mplan aria-label="Plan du musée" preserveAspectRatio="xMidYMid meet"></svg>${data.settings?.plan ? '' : `<p class="muted h-me-mplan-note">${readOnly ? '' : 'Pour l’instant, les salles s’enchaînent l’une après l’autre (portes sur le mur d’entrée). Dès que tu déplaces une salle, la visite suit ce plan.'}</p>`}</section>
                ${room ? `
                ${readOnly ? `<h3>${esc(room.name)}</h3>${room.intro ? `<p>${esc(room.intro)}</p>` : ''}` : `<form data-me-roomform class="h-me-form h-me-roomform"><label class="span-2">Nom de la salle<input name="name" value="${esc(room.name)}" maxlength="120"></label>
                    <label class="span-2">Texte d’accueil de la salle <small>(lu au début de la visite guidée)</small><textarea name="intro" rows="2">${esc(room.intro)}</textarea></label>
                    <label>Taille<select name="size">${[['small', 'Petite (10 × 8 m)'], ['medium', 'Moyenne (14 × 10 m)'], ['large', 'Grande (18 × 12 m)'], ['custom', 'Sur mesure…']].map(([v, l]) => `<option value="${v}" ${(room.settings.size || 'medium') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
                    <span class="h-me-size-custom" data-me-size-custom ${room.settings.size === 'custom' ? '' : 'hidden'}><label>Largeur<input data-unit="m" type="number" name="width" min="2" max="40" step="0.1" value="${esc(room.settings.width ?? 14)}"></label><label>Profondeur<input data-unit="m" type="number" name="depth" min="2" max="40" step="0.1" value="${esc(room.settings.depth ?? 10)}"></label></span>
                    <label>${i18n('Sol')}<select name="floor">${[['light', 'Clair'], ['wood', 'Parquet'], ['stone', SENS('Pierre', 'stone')], ['dark', 'Sombre'], ['grass', i18n('Herbe')]].map(([v, l]) => `<option value="${v}" ${(room.settings.floor || 'light') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
                    <label>Couleur des murs<input type="color" name="wall" value="${esc(room.settings.wall || '#ffffff')}"></label>
                    <div class="h-me-audio">${audioField('room', room)}</div>
                    ${roomExtras(room, data)}
                    <div class="span-2 h-me-buttons"><button class="button small secondary danger" type="button" data-me-room-del>Supprimer la salle</button><span style="flex:1"></span><button class="button small" type="submit">Enregistrer la salle</button></div></form>`}
                <section class="h-me-plan"><div class="h-me-plan-head"><h3>Plan de la salle</h3><small class="muted">${readOnly ? 'Vu de dessus.' : 'Vu de dessus : glisse chaque élément où tu veux. Contre un mur, il y est accroché ; au milieu, il est posé au sol. Clique sur un élément pour régler sa hauteur, sa taille, son orientation.'}</small></div>
                    <div class="h-me-plan-wrap"><svg data-me-plan aria-label="Plan de la salle"></svg><aside class="h-me-plan-side" data-me-plan-side><p class="muted">Clique sur un élément du plan.</p></aside></div></section>
                <div class="h-me-items-head"><h3>Dans cette salle</h3>${readOnly ? '' : `<div class="h-me-buttons"><button type="button" class="button small" data-me-add="media">＋ Photo ou document de la base</button><button type="button" class="button small secondary" data-me-add="object">＋ Objet de famille</button><button type="button" class="button small secondary" data-me-add="upload">＋ Image de l’ordinateur</button><button type="button" class="button small secondary" data-me-add="text">＋ Texte au mur</button><button type="button" class="button small secondary" data-me-add="decor">＋ Décor ou siège</button>
                    <button type="button" class="button small secondary" data-me-add="video">＋ 🎬 ${esc(i18n('Vidéo'))}</button><button type="button" class="button small secondary" data-me-add="tree">＋ 🌳 ${esc(i18n('Arbre au mur'))}</button><button type="button" class="button small secondary" data-me-add="map">＋ 🗺 ${esc(i18n('Carte des origines'))}</button><button type="button" class="button small secondary" data-me-add="diagram">＋ 📈 ${esc(i18n('Diagramme'))}</button><button type="button" class="button small secondary" data-me-add="hommage">＋ 🕯 ${esc(i18n('Coin hommage'))}</button>${levels > 1 ? `<button type="button" class="button small secondary" data-me-add="stairs">＋ 🪜 ${esc(i18n('Escalier'))}</button>` : ''}<button type="button" class="button small" data-me-fill>✨ ${esc(i18n('Remplir la salle'))}</button></div>`}</div>
                ${room.items.length ? `<ol class="h-me-items">${room.items.map((it, k) => `<li><span class="h-me-thumb">${thumb(it)}<b class="h-me-n">${k + 1}</b></span><div><strong>${esc(it.title || it.source_title || MODELS[it.settings?.model] || 'Sans titre')}</strong><small>${esc(isHommage(it) ? MODELS.hommage : KINDS[it.kind] || it.kind)} · ${esc(WALLS[it.wall] || '')}${it.settings?.spot ? ' · 💡' : ''}${Number(it.in_tour) && !['decor', 'seat'].includes(it.kind) ? ' · visite guidée' : ''}${it.audio ? ' · 🎧' : ''}</small></div>
                    ${readOnly ? '' : `<span class="h-me-item-actions"><button type="button" class="icon-button" data-me-up="${k}" title="Avant" ${k ? '' : 'disabled'}>↑</button><button type="button" class="icon-button" data-me-down="${k}" title="Après" ${k < room.items.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="icon-button" data-me-edit="${k}" title="Modifier">✎</button><button type="button" class="icon-button danger" data-me-del="${k}" title="Retirer du musée (la photo reste dans la base)">🗑</button></span>`}</li>`).join('')}</ol>
                    <p class="muted">L’ordre de la liste est l’ordre de la visite guidée et, mur par mur, l’ordre d’accrochage de gauche à droite.</p>` : '<p class="muted">Salle vide : ajoute des photos, des objets, des textes…</p>'}` : A().emptyState({icon: '🏛️', text: 'Aucune salle pour l’instant', action: {label: '＋ Nouvelle salle', attrs: 'data-me-room-add'}})}
            </section></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-me-close>Fermer</button><button type="button" class="button" data-me-visit>🏛️ Visiter${room ? ' cette salle' : ''}</button></div>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('close', () => dlg.remove());
        ext.fullInit?.(dlg, 'museum', true); // en plein écran par défaut ; ⛶ pour revenir en fenêtre (retenu)
        dlg.showModal();
        const again = (ri = data.rooms.indexOf(room)) => { dlg.close(); openEditor(data.id, Math.max(0, ri)); };
        const guard = fn => async (...args) => { try { await fn(...args); } catch (error) { toast(error.message, 'error'); } };
        dlg.querySelectorAll('[data-me-close]').forEach(b => b.addEventListener('click', () => dlg.close()));
        const planDoors = window.LCNDA_MUSEUM_VIEWER?.museumDoors?.(data.rooms, data.settings) || null;
        if (!readOnly || data.settings?.plan) mountMuseumPlan(dlg, data, data.rooms.indexOf(room), readOnly, i => again(i), levels > 1 ? floor : null);
        dlg.querySelectorAll('[data-me-floor]').forEach(b => b.addEventListener('click', () => { const l = Number(b.dataset.meFloor), i = data.rooms.findIndex(r => levelOf(r) === l); if (i >= 0) again(i); else if (!readOnly) addRoom({level: l}); else toast(i18n('Aucune salle à cet étage.')); }));
        dlg.querySelectorAll('[data-me-share]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.meShare; dlg.close(); openMuseum(data.id, 0).then(() => document.querySelector(`#h-museum-dialog [data-lm-tool="${k}"]`)?.click()); }));
        const siteLink = dlg.querySelector('a[href*="format=site"]');
        siteLink?.addEventListener('click', async e => { // ⚖️ un musée très lourd : on prévient avant (vidéos, musiques)
            if (siteLink.dataset.checked) { delete siteLink.dataset.checked; return; }
            e.preventDefault();
            try { const r = await api('museum_export_size', {id: data.id}); if (r.big) toast(i18n('Musée lourd (environ {size}) : le fichier peut être long à fabriquer et à envoyer.', {size: (r.bytes / 1048576).toFixed(0) + ' Mo'}), 'warning'); } catch (_) {}
            siteLink.dataset.checked = '1'; siteLink.click();
        });
        if (room) mountPlan(dlg, room, readOnly, () => again(), {first: data.rooms.indexOf(room) === 0, last: data.rooms.indexOf(room) === data.rooms.length - 1, doors: planDoors?.[data.rooms.indexOf(room)] || null, rooms: data.rooms});
        dlg.querySelector('[data-me-visit]').addEventListener('click', () => { dlg.close(); openMuseum(data.id, Math.max(0, data.rooms.indexOf(room))); });
        dlg.querySelector('[data-me-print]').addEventListener('click', () => { dlg.close(); openMuseum(data.id, 0).then(() => document.querySelector('#h-museum-dialog [data-lm-catalog]')?.click()); });
        dlg.querySelectorAll('[data-me-room]').forEach(b => b.addEventListener('click', () => again(Number(b.dataset.meRoom))));
        dlg.querySelectorAll('[data-me-museum-open]').forEach(b => b.addEventListener('click', () => { dlg.close(); openEditor(Number(b.dataset.meMuseumOpen), 0); }));
        dlg.querySelectorAll('[data-me-museum-del]').forEach(b => b.addEventListener('click', guard(async () => { if (!await A().confirmBox('Supprimer ce musée reçu ?', {title: 'Supprimer le musée', okLabel: 'Supprimer le musée'})) return; await post('delete_museum', {id: b.dataset.meMuseumDel}); toast('Musée supprimé.'); dlg.close(); openEditor(0, 0); })));
        dlg.querySelector('[data-me-import]').addEventListener('click', () => {
            const input = Object.assign(document.createElement('input'), {type: 'file', accept: '.zip,application/zip'});
            input.addEventListener('change', guard(async () => { if (!input.files[0]) return; const fd = new FormData(); fd.append('file', input.files[0]); toast('Import du musée…'); const r = await postForm('museum_import', fd); toast('Musée importé : il est dans « Musées ».'); dlg.close(); openEditor(r.id, 0); ext.warnings(r.warnings); }));
            input.click();
        });
        dlg.querySelectorAll('[data-me-book-del]').forEach(b => b.addEventListener('click', () => A().deleteWithUndo({action: 'delete_museum_guestbook', body: {id: b.dataset.meBookDel}, type: 'museum_guestbook', id: b.dataset.meBookDel, message: i18n('Message du livre d’or supprimé'), after: () => again()}))); // H7 : ↶ Annuler au lieu de demander
        bindHouseLink(dlg, data, readOnly, again); // 🏠 « Bâti dans 🏠 … ↗ », ⟳ Reprendre les changements, Bâtir le musée dans une maison
        if (readOnly) return;
        dlg.querySelector('[data-me-museum]')?.addEventListener('submit', guard(async e => {
            e.preventDefault(); const f = e.target;
            await post('save_museum', {id: data.id, title: f.title.value, subtitle: f.subtitle.value, intro: f.intro.value, author: f.author.value, settings: {...data.settings, guestbook: f.guestbook.checked, levels: Number(f.levels.value), cave: f.cave.checked, ...musicValues(f)}}); // le plan du musée reste
            toast('Musée enregistré.'); again();
        }));
        async function addRoom(extra = {}) {
            const kind = extra.kind; delete extra.kind;
            const settings = kind === 'corridor' ? {size: 'custom', width: 8, depth: 24, floor: 'wood', wall: '#ffffff', corridor: true} : kind === 'garden' ? {size: 'custom', width: 18, depth: 14, floor: 'grass', wall: '#ffffff', garden: true} : {size: 'medium', floor: 'light', wall: '#ffffff'};
            const name = kind === 'corridor' ? i18n('Couloir du temps') : kind === 'garden' ? i18n('Jardin') : `Salle ${data.rooms.length + 1}`;
            await post('save_museum_room', {museum_id: data.id, name, settings: {...settings, level: extra.level ?? floor}}); again(data.rooms.length);
        }
        dlg.querySelectorAll('[data-me-room-add]').forEach(b => b.addEventListener('click', guard(() => addRoom({kind: b.dataset.meRoomAdd || ''}))));
        dlg.querySelectorAll('[data-me-reopen]').forEach(b => b.addEventListener('click', guard(async () => { const r = data.rooms[Number(b.dataset.meReopen)]; const before = r.settings.expo; await post('save_museum_room', {id: r.id, name: r.name, intro: r.intro, settings: {...r.settings, expo: {...before, to: ''}}}); A().undoToast(i18n('Salle « {name} » rouverte', {name: r.name}), {undo: async () => { await post('save_museum_room', {id: r.id, name: r.name, intro: r.intro, settings: {...r.settings, expo: before}}); again(); }}); again(Number(b.dataset.meReopen)); })));
        bindMusic(dlg.querySelector('[data-me-museum]'), 'museum', data, () => again());
        dlg.querySelector('[data-me-hunt]')?.addEventListener('click', () => huntDialog(data, () => again()));
        const reorder = async (what, list, from, to) => { const ids = list.map(x => x.id); const [m] = ids.splice(from, 1); ids.splice(to, 0, m); await post('museum_reorder', {what, ids}); };
        dlg.querySelectorAll('[data-me-room-up],[data-me-room-down]').forEach(b => b.addEventListener('click', guard(async () => { const i = Number(b.dataset.meRoomUp ?? b.dataset.meRoomDown), to = b.dataset.meRoomUp !== undefined ? i - 1 : i + 1; const ids = data.rooms.map(r => r.id); const [mv] = ids.splice(i, 1); ids.splice(to, 0, mv); await post('museum_reorder', {what: 'rooms', ids}); again(ids.indexOf(room?.id)); })));
        if (!room) return;
        const rf = dlg.querySelector('[data-me-roomform]');
        rf.addEventListener('submit', guard(async e => { e.preventDefault(); await post('save_museum_room', {id: room.id, name: rf.name.value, intro: rf.intro.value, settings: {...roomValues(rf, room), size: rf.size.value, floor: rf.floor.value, wall: rf.wall.value, ...(rf.size.value === 'custom' ? {width: rf.width.value, depth: rf.depth.value} : {})}}); toast('Salle enregistrée.'); again(); })); // les autres réglages (plan, musique, exposition…) restent
        bindRoomExtras(rf, room, data, () => again());
        const ri0 = data.rooms.indexOf(room);
        dlg.querySelector('[data-me-room-del]').addEventListener('click', () => A().deleteWithUndo({action: 'delete_museum_room', body: {id: room.id}, type: 'museum_room', id: room.id, message: i18n('Salle « {name} » supprimée', {name: room.name}), after: how => again(how === 'undo' ? ri0 : 0)})); // H7 : la salle et ce qui y est exposé reviennent avec ↶ Annuler
        bindAudio(rf, 'room', room, () => again());
        rf.size.addEventListener('change', () => { // « Sur mesure » part de la taille actuelle
            const box = rf.querySelector('[data-me-size-custom]'); box.hidden = rf.size.value !== 'custom';
            if (rf.size.value === 'custom' && room.settings.size !== 'custom') { const [w, d] = window.LCNDA_MUSEUM_VIEWER.roomSize(room.settings); rf.width.value = w; rf.depth.value = d; }
        });
        dlg.querySelectorAll('[data-me-up],[data-me-down]').forEach(b => b.addEventListener('click', guard(async () => { const k = Number(b.dataset.meUp ?? b.dataset.meDown); await reorder('items', room.items, k, b.dataset.meUp !== undefined ? k - 1 : k + 1); again(); })));
        dlg.querySelectorAll('[data-me-del]').forEach(b => b.addEventListener('click', () => { const it = room.items[Number(b.dataset.meDel)]; A().deleteWithUndo({action: 'delete_museum_item', body: {id: it.id}, type: 'museum_item', id: it.id, message: it.title ? i18n('« {name} » retiré du musée', {name: it.title}) : i18n('Élément retiré du musée'), after: () => again()}); })); // H7
        dlg.querySelectorAll('[data-me-edit]').forEach(b => b.addEventListener('click', () => itemDialog(room, room.items[Number(b.dataset.meEdit)], () => again())));
        dlg.querySelectorAll('[data-me-add]').forEach(b => b.addEventListener('click', () => {
            const what = b.dataset.meAdd;
            if (what === 'media' || what === 'object') return pickDialog(what, room, () => again());
            if (what === 'text') return itemDialog(room, {kind: 'text', wall: 'back', title: '', description: '', in_tour: 1, settings: {}}, () => again());
            if (what === 'decor') return itemDialog(room, {kind: 'decor', wall: 'center', title: '', in_tour: 0, settings: {model: 'bench'}}, () => again());
            if (what === 'upload') return itemDialog(room, {kind: 'photo', wall: 'back', title: '', in_tour: 1, settings: {}, _upload: true}, () => again());
            if (what === 'video') return addVideo(room, () => again());
            if (what === 'tree') { const df = ext.layoutKit?.defaults?.() || {}; return itemDialog(room, {kind: 'tree', wall: 'back', title: i18n('Notre arbre'), in_tour: 1, settings: {dir: 'anc', gens: 4, person: A().state?.bootstrap?.startPersonId || null, accent: df.accent, font: df.titleFont}}, () => again()); }
            if (what === 'map') return mapDialog(room, {kind: 'map', wall: 'back', title: i18n('D’où venons-nous ?'), in_tour: 1, settings: {gens: 6, who: 'anc', person: A().state?.bootstrap?.startPersonId || null}}, () => again());
            if (what === 'diagram') return addDiagram(room, () => again());
            if (what === 'hommage') return itemDialog(room, {kind: 'decor', wall: 'center', title: '', in_tour: 1, settings: {model: 'hommage', memories: []}}, () => again());
            if (what === 'stairs') return guard(async () => { await post('save_museum_item', {room_id: room.id, kind: 'stairs', wall: 'center', title: i18n('Escalier'), in_tour: 0, settings: {}}); toast(i18n('Escalier posé : il mène à l’étage voisin.')); again(); })();
        }));
        dlg.querySelector('[data-me-fill]')?.addEventListener('click', () => fillDialog(room, () => again()));
    }
    ext.openMuseumEditor = openEditor;

    /* ───────── 🗺️ Plan du musée : les salles vues de dessus, à placer et agrandir, et leurs portes ───────── */
    function mountMuseumPlan(dlg, data, current, readOnly, openRoom, floor = null) {
        const V = window.LCNDA_MUSEUM_VIEWER, svg = dlg.querySelector('[data-me-mplan]');
        if (!V?.museumRects || !svg) return;
        const rooms = data.rooms, snap = v => Math.round(v * 2) / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
        let rects = V.museumRects(rooms), drag = null, view = null;
        const shown = i => floor === null || levelOf(rooms[i]) === floor, same = (i, j) => levelOf(rooms[i]) === levelOf(rooms[j]); // 🪜 un étage à la fois
        const closed = () => new Set(Array.isArray(data.settings?.closed) ? data.settings.closed : []);
        // les portes possibles (même calcul que la visite, sans tenir compte des portes fermées) pour les dessiner toutes
        const allDoors = () => { const d = V.museumDoors(rooms.map((r, i) => ({...r, settings: {...r.settings, mx: rects[i].x, mz: rects[i].z, size: 'custom', width: rects[i].W, depth: rects[i].D}})), {plan: true}) || []; const seen = new Map(); d.forEach((list, i) => list.forEach(x => { if (!seen.has(x.key)) seen.set(x.key, {...x, from: i}); })); return [...seen.values()]; };
        // les poignées sur les quatre côtés et les quatre coins (⇧ Maj sur un coin garde les proportions, comme dans Photoshop)
        const handles = r => {
            const L = r.x, R = r.x + r.W, T = r.z, B = r.z + r.D, mx = r.x + r.W / 2, mz = r.z + r.D / 2, side = (x, y, w, hh, k) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" class="mp-h" data-mph="${k}"><title>${k.length === 2 ? 'Agrandir (⇧ Maj : garder les proportions)' : 'Agrandir'}</title></rect>`;
            return side(R - 0.35, mz - 1, 0.7, 2, 'e') + side(L - 0.35, mz - 1, 0.7, 2, 'w') + side(mx - 1, B - 0.35, 2, 0.7, 's') + side(mx - 1, T - 0.35, 2, 0.7, 'n')
                + side(R - 0.6, B - 0.6, 1.2, 1.2, 'se') + side(L - 0.6, B - 0.6, 1.2, 1.2, 'sw') + side(R - 0.6, T - 0.6, 1.2, 1.2, 'ne') + side(L - 0.6, T - 0.6, 1.2, 1.2, 'nw');
        };
        const draw = () => {
            // le cadre ne bouge pas pendant un glisser (sinon l'échelle change sous la souris) ; une marge pour placer une salle autour
            if (!drag || !view) { const m = 6, vis = rects.filter((r, i) => shown(i)), R = vis.length ? vis : rects; view = [Math.min(...R.map(r => r.x)) - m, Math.min(...R.map(r => r.z)) - m, Math.max(...R.map(r => r.x + r.W)) + m, Math.max(...R.map(r => r.z + r.D)) + m]; }
            const [x0, z0, x1, z1] = view;
            svg.setAttribute('viewBox', `${x0} ${z0} ${x1 - x0} ${z1 - z0}`);
            let h = '';
            for (let x = Math.ceil(x0); x < x1; x++) h += `<line x1="${x}" y1="${z0}" x2="${x}" y2="${z1}" class="pl-grid"/>`;
            for (let z = Math.ceil(z0); z < z1; z++) h += `<line x1="${x0}" y1="${z}" x2="${x1}" y2="${z}" class="pl-grid"/>`;
            rects.forEach((r, i) => {
                if (!shown(i)) return;
                h += `<g class="mp-room${i === current ? ' is-cur' : ''}" data-mp="${i}"><rect x="${r.x}" y="${r.z}" width="${r.W}" height="${r.D}" class="mp-rect"/>
                    <text x="${r.x + r.W / 2}" y="${r.z + r.D / 2 - 0.2}" class="mp-name">${i + 1}. ${esc(rooms[i].name || SENS('Salle', 'room'))}</text><text x="${r.x + r.W / 2}" y="${r.z + r.D / 2 + 1}" class="mp-size${drag?.handle && drag.i === i ? ' is-live' : ''}">${String(r.W).replace('.', ',')} × ${String(r.D).replace('.', ',')} m${drag?.ratio && drag.i === i ? ' 🔗' : ''}</text>
                    <text x="${r.x + r.W / 2}" y="${r.z + 0.9}" class="mp-wall">fond</text><text x="${r.x + r.W / 2}" y="${r.z + r.D - 0.45}" class="${i === 0 ? 'mp-in' : 'mp-wall'}">${i === 0 ? '▲ entrée du musée' : SENS('entrée', 'entrance')}</text>
                    ${readOnly ? '' : handles(r)}</g>`;
            });
            const shut = closed();
            allDoors().forEach(d => {
                if (!shown(d.from)) return;
                const P = rects[d.from], horiz = d.wall === 'back' || d.wall === 'front';
                const cx = horiz ? P.x + P.W / 2 + (d.wall === 'front' ? -d.along : d.along) : (d.wall === 'right' ? P.x + P.W : P.x), cz = horiz ? (d.wall === 'front' ? P.z + P.D : P.z) : P.z + P.D / 2 + (d.wall === 'right' ? -d.along : d.along);
                const off = shut.has(d.key);
                h += `<g class="mp-door${off ? ' is-shut' : ''}" data-mpd="${esc(d.key)}"><title>${off ? 'Porte fermée : clic pour l’ouvrir' : 'Porte : clic pour la fermer'}</title><rect x="${horiz ? cx - 0.7 : cx - 0.25}" y="${horiz ? cz - 0.25 : cz - 0.7}" width="${horiz ? 1.4 : 0.5}" height="${horiz ? 0.5 : 1.4}"/></g>`;
            });
            svg.innerHTML = h;
        };
        const point = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y]; };
        // aimant : un bord qui passe près du bord d'une autre salle s'y colle (pour qu'elles se touchent et aient une porte)
        const magnet = (i, x, z) => {
            const r = rects[i], M = 0.7; let bx = x, bz = z, dx = M, dz = M;
            rects.forEach((o, j) => { if (j === i || !same(i, j)) return;
                [[o.x + o.W - x], [o.x - (x + r.W)], [o.x - x], [o.x + o.W - (x + r.W)]].forEach(([d]) => { if (Math.abs(d) < dx) { dx = Math.abs(d); bx = x + d; } });
                [[o.z + o.D - z], [o.z - (z + r.D)], [o.z - z], [o.z + o.D - (z + r.D)]].forEach(([d]) => { if (Math.abs(d) < dz) { dz = Math.abs(d); bz = z + d; } }); });
            return [bx, bz];
        };
        const save = async (i, extra = {}) => {
            const firstTime = !data.settings?.plan;
            if (firstTime) { // le premier changement fixe la place de toutes les salles : la visite suit désormais le plan
                for (let k = 0; k < rooms.length; k++) if (k !== i) await post('save_museum_room', {id: rooms[k].id, name: rooms[k].name, intro: rooms[k].intro, settings: {...rooms[k].settings, mx: rects[k].x, mz: rects[k].z}});
                data.settings = {...data.settings, plan: true}; await post('save_museum', {id: data.id, title: data.title, subtitle: data.subtitle, intro: data.intro, author: data.author, settings: data.settings});
            }
            const r = rooms[i], R = rects[i];
            await post('save_museum_room', {id: r.id, name: r.name, intro: r.intro, settings: {...r.settings, mx: R.x, mz: R.z, ...extra}});
        };
        if (readOnly) { draw(); return; }
        svg.addEventListener('pointerdown', e => {
            const door = e.target.closest('[data-mpd]');
            if (door) { e.preventDefault(); drag = {door: door.dataset.mpd}; return; }
            const g = e.target.closest('[data-mp]'); if (!g) return;
            const i = Number(g.dataset.mp), [x, z] = point(e), handle = e.target.closest('[data-mph]')?.dataset.mph;
            drag = {i, handle, sx: x, sz: z, x0: rects[i].x, z0: rects[i].z, W0: rects[i].W, D0: rects[i].D, moved: false};
            svg.setPointerCapture(e.pointerId); e.preventDefault();
        });
        svg.addEventListener('pointermove', e => {
            if (!drag || drag.door) return;
            const [x, z] = point(e), r = rects[drag.i], dx = x - drag.sx, dz = z - drag.sz;
            if (Math.hypot(dx, dz) > 0.25) drag.moved = true; if (!drag.moved) return;
            if (drag.handle) {
                const k = drag.handle, ex = k.includes('e') ? dx : k.includes('w') ? -dx : null, ez = k.includes('s') ? dz : k.includes('n') ? -dz : null;
                if (e.shiftKey && ex !== null && ez !== null) { // proportions gardées : la plus grande des deux poussées l'emporte
                    const lo = Math.max(2 / drag.W0, 2 / drag.D0), hi = Math.min(40 / drag.W0, 40 / drag.D0);
                    const f = clamp(Math.max((drag.W0 + ex) / drag.W0, (drag.D0 + ez) / drag.D0), lo, hi);
                    r.W = clamp(snap(drag.W0 * f), 2, 40); r.D = clamp(snap(drag.D0 * f), 2, 40); // au demi-mètre, comme l'enregistrement
                } else {
                    if (ex !== null) r.W = clamp(snap(drag.W0 + ex), 2, 40); // 🏠 2 m au moins (une pièce de maison)
                    if (ez !== null) r.D = clamp(snap(drag.D0 + ez), 2, 40);
                }
                r.x = k.includes('w') ? drag.x0 + drag.W0 - r.W : drag.x0; // tirer à gauche ou en haut : le côté opposé reste en place
                r.z = k.includes('n') ? drag.z0 + drag.D0 - r.D : drag.z0;
                drag.ratio = e.shiftKey && ex !== null && ez !== null;
            } else { [r.x, r.z] = magnet(drag.i, snap(drag.x0 + dx), snap(drag.z0 + dz)); }
            draw();
        });
        const end = async () => {
            const d = drag; drag = null; if (!d) return;
            try {
                if (d.door) { // ouvrir / fermer une porte
                    const set = closed(); set.has(d.door) ? set.delete(d.door) : set.add(d.door);
                    if (!data.settings?.plan) await save(0);
                    data.settings = {...data.settings, plan: true, closed: [...set]};
                    await post('save_museum', {id: data.id, title: data.title, subtitle: data.subtitle, intro: data.intro, author: data.author, settings: data.settings});
                    return openRoom(current);
                }
                if (!d.moved) return openRoom(d.i); // un clic : aménager cette salle
                if (rects.some((o, j) => j !== d.i && same(j, d.i) && o.x < rects[d.i].x + rects[d.i].W - 0.05 && rects[d.i].x < o.x + o.W - 0.05 && o.z < rects[d.i].z + rects[d.i].D - 0.05 && rects[d.i].z < o.z + o.D - 0.05)) {
                    toast('Deux salles ne peuvent pas se chevaucher.', 'error'); rects = V.museumRects(rooms); draw(); return;
                }
                await save(d.i, d.handle ? {size: 'custom', width: rects[d.i].W, depth: rects[d.i].D} : {});
                openRoom(current);
            } catch (error) { toast(error.message, 'error'); }
        };
        svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', () => { drag = null; rects = V.museumRects(rooms); draw(); });
        draw();
    }

    /* ───────── Plan de la salle (vu de dessus, comme un plan d'architecte) ───────── */

    const FOOT = {bench: [1.8, 0.45], chair: [0.5, 0.5], sofa: [2, 0.85], plant: [0.6, 0.6, 'c'], column: [0.56, 0.56, 'c'], pedestal: [0.6, 0.6], rope: [2.1, 0.12], rug: [3, 2],
        lamp: [0.4, 0.4, 'c'], vase: [0.5, 0.5], piano: [1.5, 1.6], table: [1.6, 0.9], screen: [2.4, 0.3], vitrine: [0.8, 0.8], stairs: [2, 3], hommage: [1.4, 0.8]};
    const ICON = {photo: '🖼️', document: '📜', artwork: '🎨', object: '🏺', text: '🔤', decor: '🪴', seat: '🪑', video: '🎬', tree: '🌳', map: '🗺', diagram: '📈', stairs: '🪜'};
    function mountPlan(dlg, room, readOnly, reopen, pos = {}) {
        const V = window.LCNDA_MUSEUM_VIEWER, svg = dlg.querySelector('[data-me-plan]'), side = dlg.querySelector('[data-me-plan-side]');
        if (!V || !svg) return;
        let selected = null, drag = null;
        const num = v => v !== null && v !== undefined && v !== '' && !isNaN(Number(v));
        const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
        const canHang = it => !['decor', 'seat', 'stairs'].includes(it.kind);
        const toWorld = (wall, along, W, D) => wall === 'back' ? [along, -D / 2] : wall === 'front' ? [-along, D / 2] : wall === 'left' ? [-W / 2, along] : [W / 2, -along];
        const draw = () => {
            const {W, D, spots} = V.layoutRoom(room, pos.doors || null);
            svg.setAttribute('viewBox', `${-W / 2 - 1} ${-D / 2 - 1} ${W + 2} ${D + 2}`);
            let h = `<rect x="${-W / 2}" y="${-D / 2}" width="${W}" height="${D}" class="pl-room"/>`;
            for (let x = Math.ceil(-W / 2); x < W / 2; x++) h += `<line x1="${x}" y1="${-D / 2}" x2="${x}" y2="${D / 2}" class="pl-grid"/>`;
            for (let z = Math.ceil(-D / 2); z < D / 2; z++) h += `<line x1="${-W / 2}" y1="${z}" x2="${W / 2}" y2="${z}" class="pl-grid"/>`;
            h += `<text x="0" y="${-D / 2 - 0.35}" class="pl-wall">Mur du fond</text><text x="0" y="${D / 2 + 0.65}" class="pl-wall">Mur d’entrée</text>`;
            h += `<text x="${-W / 2 - 0.35}" y="0" class="pl-wall" transform="rotate(-90 ${-W / 2 - 0.35} 0)">Mur de gauche</text><text x="${W / 2 + 0.35}" y="0" class="pl-wall" transform="rotate(90 ${W / 2 + 0.35} 0)">Mur de droite</text>`;
            // Les mêmes portes que dans la visite : celles du plan du musée, sinon salle précédente (ou sortie) et suivante
            if (pos.doors) {
                pos.doors.forEach(d => {
                    const [x, z] = toWorld(d.wall, d.along, W, D), horiz = d.wall === 'back' || d.wall === 'front', t = `salle ${d.to + 1}${pos.rooms?.[d.to]?.name ? ' : ' + pos.rooms[d.to].name : ''}`;
                    const tx = horiz ? x : x + (d.wall === 'left' ? 0.35 : -0.35), tz = horiz ? z + (d.wall === 'back' ? 0.45 : -0.3) : z;
                    h += `<rect x="${horiz ? x - 0.63 : x - 0.08}" y="${horiz ? z - 0.08 : z - 0.63}" width="${horiz ? 1.26 : 0.16}" height="${horiz ? 0.16 : 1.26}" class="pl-door"/><text x="${tx}" y="${tz}" class="pl-small" ${horiz ? '' : `transform="rotate(${d.wall === 'left' ? -90 : 90} ${tx} ${tz})"`}>${esc(t)}</text>`;
                });
                if (pos.first) { const busy = pos.doors.some(d => d.wall === 'front' && Math.abs(d.along + (W / 2 - 1.3)) < 1.8), x = busy ? -(W / 2 - 1.3) : W / 2 - 1.3; h += `<rect x="${x - 0.63}" y="${D / 2 - 0.08}" width="1.26" height="0.16" class="pl-door"/><text x="${x}" y="${D / 2 - 0.3}" class="pl-small">sortie</text>`; }
            } else {
                const doors = [];
                doors.push([W / 2 - 1.3, pos.first ? 'sortie' : 'salle précédente']);
                if (!pos.last) doors.push([-(W / 2 - 1.3), 'salle suivante']);
                doors.forEach(([x, t]) => { h += `<rect x="${x - 0.63}" y="${D / 2 - 0.08}" width="1.26" height="0.16" class="pl-door"/><text x="${x}" y="${D / 2 - 0.3}" class="pl-small">${t}</text>`; });
            }
            if (!pos.doors) h += `<text x="0" y="${D / 2 - 0.5}" class="pl-small">▲ on entre ici</text>`;
            (room.items || []).forEach((it, k) => {
                const sp = spots.get(it); if (!sp) return;
                const sel = selected === it ? ' is-sel' : '', label = esc(it.title || it.source_title || MODELS[it.settings?.model] || '');
                if (sp.center) {
                    const m = it.kind === 'stairs' ? 'stairs' : it.kind === 'decor' || it.kind === 'seat' ? (it.settings?.model || (it.kind === 'seat' ? 'bench' : 'plant')) : it.kind === 'object' ? 'vitrine' : 'easel';
                    const [fw, fd, round] = FOOT[m] || [1, 0.5];
                    const shape = round ? `<circle r="${fw / 2}" class="pl-item${sel}"/>` : `<rect x="${-fw / 2}" y="${-fd / 2}" width="${fw}" height="${fd}" class="pl-item${sel}"/>`;
                    h += `<g class="pl-g" data-pl="${k}" transform="translate(${sp.x} ${sp.z}) rotate(${-(sp.rot || 0) * 180 / Math.PI})"><title>${label}</title>${shape}<path d="M -0.12 ${fd / 2 + 0.05} L 0.12 ${fd / 2 + 0.05} L 0 ${fd / 2 + 0.22} Z" class="pl-front"/><text y="0.12" class="pl-num">${k + 1}</text></g>`;
                } else {
                    const [x, z] = toWorld(sp.wall, sp.along, W, D), w = Math.min(sp.slot * 0.7, 1.35 * (Number(it.settings?.scale) || 1));
                    const horiz = sp.wall === 'back' || sp.wall === 'front', ins = sp.wall === 'back' || sp.wall === 'left' ? 0.12 : -0.12;
                    const rx = horiz ? x - w / 2 : x + (sp.wall === 'left' ? 0 : -0.24), rz = horiz ? z + (sp.wall === 'back' ? 0 : -0.24) : z - w / 2;
                    h += `<g class="pl-g" data-pl="${k}"><title>${label}</title><rect x="${rx}" y="${rz}" width="${horiz ? w : 0.24}" height="${horiz ? 0.24 : w}" class="pl-hang${sel}"/><text x="${horiz ? x : x + ins * 3}" y="${horiz ? z + ins * 3 + 0.12 : z + 0.12}" class="pl-num">${k + 1}</text></g>`;
                }
            });
            svg.innerHTML = h;
        };
        const sideHtml = () => {
            const it = selected; if (!it) { side.innerHTML = '<p class="muted">Clique sur un élément du plan.</p>'; return; }
            const {spots} = V.layoutRoom(room, pos.doors || null), sp = spots.get(it), st = it.settings || {};
            side.innerHTML = `<p><strong>${ICON[it.kind] || ''} ${esc(it.title || it.source_title || MODELS[st.model] || 'Sans titre')}</strong><br><small class="muted">${sp?.center ? 'Au milieu de la salle' : esc(WALLS[it.wall] || '')}</small></p>
                ${readOnly ? '' : `${sp?.center ? `<label>Orientation <output>${Math.round((sp.rot || 0) * 180 / Math.PI)}°</output><input type="range" min="-180" max="180" step="15" value="${Math.round((sp.rot || 0) * 180 / Math.PI)}" data-pl-set="rot"></label>`
                    : `<label>Hauteur au mur <output>${(sp?.y ?? 1.6).toFixed(2)} m</output><input type="range" min="0.8" max="2.8" step="0.05" value="${sp?.y ?? (it.kind === 'text' ? 1.9 : 1.6)}" data-pl-set="y"></label>`}
                ${['decor', 'seat', 'stairs'].includes(it.kind) ? '' : `<label>Taille <output>× ${Number(st.scale || 1).toFixed(1)}</output><input type="range" min="0.5" max="2.5" step="0.1" value="${st.scale || 1}" data-pl-set="scale"></label>`}
                <div class="h-me-buttons"><button type="button" class="button small secondary" data-pl-edit>✎ Cartel, audio…</button><button type="button" class="button small secondary" data-pl-auto title="L’app le place toute seule">↺ Placement auto</button></div>`}`;
            side.querySelectorAll('[data-pl-set]').forEach(inp => {
                inp.addEventListener('input', () => { const k = inp.dataset.plSet; it.settings = {...(it.settings || {}), [k]: Number(inp.value)}; inp.previousElementSibling.textContent = k === 'rot' ? inp.value + '°' : k === 'y' ? Number(inp.value).toFixed(2) + ' m' : '× ' + Number(inp.value).toFixed(1); draw(); });
                inp.addEventListener('change', () => save(it));
            });
            side.querySelector('[data-pl-edit]')?.addEventListener('click', () => itemDialog(room, it, reopen));
            side.querySelector('[data-pl-auto]')?.addEventListener('click', () => { const s2 = {...(it.settings || {})}; ['along', 'y', 'px', 'pz', 'rot'].forEach(k => delete s2[k]); it.settings = s2; draw(); sideHtml(); save(it); });
        };
        const save = async it => {
            try { await post('save_museum_item', {...itemPayload(it), room_id: room.id}); dlg.querySelector(`.h-me-items li:nth-child(${room.items.indexOf(it) + 1}) small`)?.replaceChildren(document.createTextNode(`${KINDS[it.kind] || it.kind} · ${WALLS[it.wall] || ''}`)); }
            catch (error) { toast(error.message, 'error'); }
        };
        const point = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const p2 = pt.matrixTransform(svg.getScreenCTM().inverse()); return [p2.x, p2.y]; };
        svg.addEventListener('pointerdown', e => {
            const g = e.target.closest('[data-pl]'); if (!g) { selected = null; draw(); sideHtml(); return; }
            selected = room.items[Number(g.dataset.pl)]; draw(); sideHtml();
            if (readOnly) return;
            drag = {it: selected, moved: false}; svg.setPointerCapture(e.pointerId); e.preventDefault();
        });
        svg.addEventListener('pointermove', e => {
            if (!drag) return;
            const {W, D} = V.layoutRoom(room, pos.doors || null), [x, z] = point(e), it = drag.it, st = {...(it.settings || {})};
            const dist = {back: z + D / 2, front: D / 2 - z, left: x + W / 2, right: W / 2 - x};
            const wall = Object.entries(dist).sort((a, b) => a[1] - b[1])[0];
            if (canHang(it) && wall[1] < 0.9) {
                it.wall = wall[0];
                const coord = wall[0] === 'back' || wall[0] === 'front' ? x : z;
                st.along = Math.round(clamp(coord / Math.max(0.01, V.wallLimit(wall[0], W, D, V.halfWidth(it))), -1, 1) * 1000) / 1000; delete st.px; delete st.pz; delete st.rot;
            } else {
                it.wall = 'center';
                st.px = Math.round(clamp(x / (W / 2 - 1), -1, 1) * 1000) / 1000; st.pz = Math.round(clamp(z / (D / 2 - 1), -1, 1) * 1000) / 1000; delete st.along; delete st.y;
            }
            it.settings = st; drag.moved = true; draw();
        });
        const end = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) { sideHtml(); save(d.it); } };
        svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
        draw();
    }

    function audioField(kind, rec) {
        return `<span class="section-label">🎧 Commentaire audio ${kind === 'room' ? 'de la salle' : ''}</span>${rec.audio ? `<audio controls src="${esc(rec.audio)}"></audio><button type="button" class="link-button" data-me-audio-del>Retirer le son</button>` : '<small class="muted">Aucun : la visite guidée lira le texte avec la voix de l’ordinateur.</small>'}
            <span class="h-me-buttons"><button type="button" class="button small secondary" data-me-audio-file>Choisir un fichier son…</button><button type="button" class="button small secondary" data-me-audio-rec>🎙 Enregistrer</button></span>`;
    }
    /** Son d'une salle ou d'une œuvre : fichier de l'ordinateur ou enregistrement au micro. */
    function bindAudio(box, kind, rec, done) {
        const target = kind === 'room' ? 'room_audio' : 'item_audio';
        const send = async blob => { const fd = new FormData(); fd.append('file', blob, blob.name || 'enregistrement.webm'); fd.append('target', target); fd.append('id', rec.id); await postForm('museum_upload', fd); toast('Son ajouté.'); done(); };
        box.querySelector('[data-me-audio-file]')?.addEventListener('click', () => {
            const input = Object.assign(document.createElement('input'), {type: 'file', accept: 'audio/*,.mp3,.m4a,.wav,.ogg'});
            input.addEventListener('change', async () => { try { if (input.files[0]) await send(input.files[0]); } catch (error) { toast(error.message, 'error'); } });
            input.click();
        });
        box.querySelector('[data-me-audio-del]')?.addEventListener('click', async () => {
            try { if (kind === 'room') await post('save_museum_room', {id: rec.id, name: rec.name, intro: rec.intro, settings: rec.settings, audio_file: ''}); else await post('save_museum_item', {...itemPayload(rec), audio_file: ''}); toast('Son retiré.'); done(); }
            catch (error) { toast(error.message, 'error'); }
        });
        const recBtn = box.querySelector('[data-me-audio-rec]');
        let recorder = null, chunks = [];
        recBtn?.addEventListener('click', async () => {
            if (recorder) { recorder.stop(); return; }
            if (!rec.id) return toast('Enregistre d’abord l’élément, puis ajoute le son.', 'error');
            try {
                const stream = await navigator.mediaDevices.getUserMedia({audio: true});
                recorder = new MediaRecorder(stream); chunks = [];
                recorder.ondataavailable = e => chunks.push(e.data);
                recorder.onstop = async () => { stream.getTracks().forEach(t => t.stop()); recBtn.textContent = '🎙 Enregistrer'; const blob = new Blob(chunks, {type: recorder.mimeType || 'audio/webm'}); recorder = null; try { await send(blob); } catch (error) { toast(error.message, 'error'); } };
                recorder.start(); recBtn.textContent = '⏹ Arrêter l’enregistrement';
            } catch (_) { toast('Micro indisponible (autorise-le dans les réglages de l’ordinateur).', 'error'); }
        });
    }
    const itemPayload = it => ({id: it.id, room_id: it.room_id, kind: it.kind, wall: it.wall, media_id: it.media_id, object_id: it.object_id, person_id: it.person_id, file: it.file, title: it.title, cartel: it.cartel, description: it.description, in_tour: it.in_tour, settings: it.settings});

    /** Choisir des photos : la fenêtre unique des médias (plusieurs) ; le cartel se fait comme avant (date, personne, cote). */
    async function pickMediaItems(room, done) {
        const P = window.LCNDA_PICKER;
        const list = await P.openMediaPicker({types: ['image'], multiple: true, eyebrow: 'MUSÉE', title: 'Choisir des photos ou documents', okLabel: 'Ajouter à la salle',
            intro: 'Chaque élément pourra ensuite recevoir son cartel et son audio (✎).'});
        if (!list?.length) return;
        const full = await P.loadMedia(list.map(m => m.id), true), names = {};
        for (const pid of [...new Set(list.map(m => Number((m.people_ids || [])[0]) || 0).filter(Boolean))]) {
            try { const p = (await api('person', {id: pid})).person || {}; names[pid] = p.first_name || p.last_name ? A().personName(p) : ''; } catch (_) {}
        }
        let n = 0;
        for (const m of list) {
            const f = full.find(x => Number(x.id) === Number(m.id)) || m, pid = Number((m.people_ids || [])[0]) || null;
            const cartel = [m.date_text, pid ? names[pid] : '', m.cote].filter(Boolean).join('\n');
            try { await post('save_museum_item', {room_id: room.id, kind: /acte|registre|lettre|document|carte/i.test(m.title || '') ? 'document' : 'photo', wall: 'back', media_id: m.id, person_id: pid, title: m.title || '', cartel, description: f.description || '', in_tour: 1}); n++; }
            catch (e) { toast(`${m.title || 'Image'} : ${e.message}`, 'error'); }
        }
        if (n) { toast(`${A().plural(n, 'élément ajouté', 'éléments ajoutés')}.`); done(); }
    }
    /** Choisir un objet de famille (grille au style de la fenêtre des médias) ; les photos passent par pickMediaItems. */
    function pickDialog(what, room, done) {
        if (what !== 'object' && window.LCNDA_PICKER?.openMediaPicker) return pickMediaItems(room, done);
        const d = ext.openDialog({eyebrow: 'MUSÉE', title: what === 'object' ? 'Choisir un objet de famille' : 'Choisir des photos ou documents', wide: true, submitLabel: 'Ajouter à la salle',
            body: `<div class="pk"><div class="pk-box"><span class="pk-ico" aria-hidden="true">🔍</span><input type="text" class="pk-input" data-me-q placeholder="${what === 'object' ? 'Nom de l’objet…' : 'Titre, date, nom d’une personne…'}" autocomplete="off" spellcheck="false" aria-label="Chercher"></div></div><div class="mpk-grid size-big h-mu-known" data-me-results role="listbox" aria-multiselectable="true">${window.LCNDA_UI.spinner('Recherche…')}</div><p class="muted">Clique pour choisir (plusieurs possibles). Chaque élément pourra ensuite recevoir son cartel et son audio (✎).</p>`,
            onSubmit: async () => {
                const chosen = [...d.querySelectorAll('[data-me-pick].is-chosen')];
                if (!chosen.length) return window.LCNDA_UI.fail(d.querySelector('[data-me-pick]')?.parentElement, 'Choisis au moins un élément.');
                for (const el of chosen) {
                    const r = JSON.parse(el.dataset.mePick);
                    const cartel = what === 'object' ? [r.kind].filter(Boolean).join('\n') : [r.date_text, r.person_name, r.document_reference].filter(Boolean).join('\n');
                    await post('save_museum_item', what === 'object'
                        ? {room_id: room.id, kind: 'object', wall: 'center', object_id: r.id, title: r.title, cartel, description: r.description || '', in_tour: 1}
                        : {room_id: room.id, kind: /acte|registre|lettre|document|carte/i.test(r.title || '') ? 'document' : 'photo', wall: 'back', media_id: r.id, person_id: r.person_id || null, title: r.title || '', cartel, description: r.description || '', in_tour: 1});
                    el.classList.remove('is-chosen'); el.disabled = true; el.title = 'Déjà ajouté'; // en cas d'erreur plus loin, pas de doublon au nouvel essai
                }
                toast(`${A().plural(chosen.length, 'élément ajouté', 'éléments ajoutés')}.`); done();
            }});
        const out = d.querySelector('[data-me-results]');
        const search = async () => {
            const q = d.querySelector('[data-me-q]').value.trim();
            try {
                const items = (await api('museum_pick', {what: what === 'object' ? 'objects' : 'media', q})).items;
                out.innerHTML = items.length ? items.map(r => `<button type="button" class="mpk-tile" role="option" aria-selected="false" data-me-pick="${esc(JSON.stringify({id: r.id, title: r.title, kind: r.kind, description: r.description, date_text: r.date_text, person_name: r.person_name, person_id: r.person_id, document_reference: r.document_reference}))}">${r.url ? `<span class="mpk-im"><img src="${esc(r.url)}" alt="" loading="lazy"></span>` : '<span class="mpk-im doc"><span aria-hidden="true">🏺</span></span>'}<span class="mpk-ck" aria-hidden="true"></span><span class="mpk-ty">${what === 'object' ? 'OBJET' : 'PHOTO'}</span><span class="mpk-tt"><b>${esc(r.title || 'Sans titre')}</b><small>${esc([r.kind || r.date_text, r.person_name].filter(Boolean).join(' · ')) || '&nbsp;'}</small></span></button>`).join('') : `<p class="muted">${what === 'object' ? 'Aucun objet de famille (Listes → Objets de famille).' : 'Aucune image trouvée.'}</p>`;
                out.querySelectorAll('[data-me-pick]').forEach(b => b.addEventListener('click', () => { const on = b.classList.toggle('is-chosen'); b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.querySelector('.mpk-ck').textContent = on ? '✓' : ''; }));
            } catch (error) { out.textContent = error.message; }
        };
        let t = 0; d.querySelector('[data-me-q]').addEventListener('input', () => { clearTimeout(t); t = setTimeout(search, 250); });
        search();
    }

    /* ───────── Musée+ : étages, musique, exposition, décor, jardin, couloir du temps (maquette musee-plus-20) ───────── */
    const levelOf = r => (V()?.levelOf ? V().levelOf(r || {}) : 0);
    const levelLabel = r => { const l = levelOf(r); return V()?.levelName ? V().levelName(l) : l < 0 ? i18n('Cave') : l === 0 ? i18n('Rez-de-chaussée') : l === 1 ? i18n('1er étage') : l === 2 ? i18n('2e étage') : i18n('{level}e étage', {level: String(l)}); };
    /** 🪜 les étages du musée, du bas vers le haut : la cave (si cochée), le rez-de-chaussée, puis jusqu'au 5e étage — et ceux où une salle se trouve déjà */
    const floorsOf = data => { const n = Math.max(1, Math.min(6, Number(data.settings?.levels) || 1)), set = new Set(Array.from({length: n}, (_, l) => l)); if (data.settings?.cave) set.add(-1); (data.rooms || []).forEach(r => set.add(levelOf(r))); return [...set].sort((a, b) => a - b); };
    const DECORS = () => [['none', i18n('Aucun (murs unis)')], ['1900', i18n('Salon 1900')], ['artdeco', i18n('Art déco')], ['50s', i18n('Années 50')], ['70s', i18n('Années 70')]];
    const fmtDay = iso => V()?.fmtDay?.(iso) || iso || '';
    const imgPrint = (title, src, landscape = false) => window.LCNDA_UI.openPrintDialog({title, orientation: landscape ? 'landscape' : 'portrait', photos: false,
        html: `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{margin:0}img{display:block;max-width:100%;max-height:100%;margin:auto}</style></head><body><img src="${src}" alt=""></body></html>`});
    function musicField(kind, st, url) {
        return `<fieldset class="span-2 h-me-fs" data-me-music="${kind}"><legend>🎵 ${esc(kind === 'museum' ? i18n('Musique d’ambiance du musée') : i18n('Musique d’ambiance de la salle'))}</legend>
            ${url ? `<audio controls src="${esc(url)}"></audio>` : `<small class="muted">${esc(kind === 'museum' ? i18n('Aucune musique.') : i18n('Aucune : celle du musée, s’il y en a une.'))}</small>`}
            <span class="h-me-buttons"><button type="button" class="button small secondary" data-me-music-file>${esc(i18n('Choisir un fichier son…'))}</button>${url ? `<button type="button" class="link-button" data-me-music-del>${esc(i18n('Retirer la musique'))}</button>` : ''}</span>
            <label>${esc(i18n('Volume'))}<input type="range" name="music_vol" min="0" max="1" step="0.05" value="${esc(st.music_vol ?? 0.35)}"></label>
            <label class="checkbox-line"><input type="checkbox" name="music_duck" ${st.music_duck === false ? '' : 'checked'}> ${esc(i18n('Plus bas pendant les commentaires'))}</label>
            <label class="checkbox-line"><input type="checkbox" name="music_loop" ${st.music_loop === false ? '' : 'checked'}> ${esc(i18n('En boucle'))}</label>
            <small class="muted">${esc(i18n('Une musique libre de droits ou un enregistrement de la famille : le site exporté l’emporte avec lui.'))}</small></fieldset>`;
    }
    const musicValues = f => (f?.music_vol ? {music_vol: Number(f.music_vol.value), music_duck: f.music_duck.checked, music_loop: f.music_loop.checked} : {});
    function bindMusic(box, kind, rec, done) {
        if (!box) return;
        const fs = box.querySelector(`[data-me-music="${kind}"]`); if (!fs) return;
        fs.querySelector('[data-me-music-file]')?.addEventListener('click', () => {
            const input = Object.assign(document.createElement('input'), {type: 'file', accept: 'audio/*,.mp3,.m4a,.wav,.ogg'});
            input.addEventListener('change', async () => { try { if (!input.files[0]) return; const fd = new FormData(); fd.append('file', input.files[0]); fd.append('target', kind === 'museum' ? 'museum_music' : 'room_music'); fd.append('id', rec.id); await postForm('museum_upload', fd); toast(i18n('Musique ajoutée.')); done(); } catch (error) { toast(error.message, 'error'); } });
            input.click();
        });
        fs.querySelector('[data-me-music-del]')?.addEventListener('click', async () => {
            try { if (kind === 'museum') await post('save_museum', {id: rec.id, title: rec.title, subtitle: rec.subtitle, intro: rec.intro, author: rec.author, settings: {...rec.settings, music: ''}}); else await post('save_museum_room', {id: rec.id, name: rec.name, intro: rec.intro, settings: {...rec.settings, music: ''}}); toast(i18n('Musique retirée.')); done(); }
            catch (error) { toast(error.message, 'error'); }
        });
    }
    function roomExtras(room, data) {
        const st = room.settings || {}, floorList = floorsOf(data), e = st.expo || {}, P = window.LCNDA_PICKER;
        return `${floorList.length > 1 ? `<label>🪜 ${esc(i18n('Étage'))}<select name="level">${floorList.map(l => `<option value="${l}" ${levelOf(room) === l ? 'selected' : ''}>${esc(levelLabel({settings: {level: l}}))}</option>`).join('')}</select></label>` : ''}
            <label>🏛 ${esc(i18n('Décor d’époque'))}<select name="decor">${DECORS().map(([k, l]) => `<option value="${k}" ${(st.decor || 'none') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
            <span class="h-me-buttons span-2" data-me-decor-tools ${st.decor && st.decor !== 'none' ? '' : 'hidden'}><small class="muted">${esc(i18n('Papier peint, moulures et lustre, aux couleurs des murs.'))}</small>${layoutBtn('data-me-wallpaper')}</span>
            ${musicField('room', st, room.music)}
            <fieldset class="span-2 h-me-fs"><legend>🗓 ${esc(i18n('Exposition temporaire'))}</legend>
                <label class="checkbox-line"><input type="checkbox" name="expo_on" ${st.expo ? 'checked' : ''}> ${esc(i18n('Cette salle est une exposition temporaire'))}</label>
                <div class="h-me-expo" data-me-expo ${st.expo ? '' : 'hidden'}><label class="span-2">${esc(i18n('Titre de l’exposition'))}<input name="expo_title" maxlength="120" value="${esc(e.title || '')}" placeholder="${esc(room.name || '')}"></label>
                    <label>${esc(i18n('Du'))}<input type="date" name="expo_from" value="${esc(e.from || '')}"></label><label>${esc(i18n('Au'))}<input type="date" name="expo_to" value="${esc(e.to || '')}"></label>
                    <label class="span-2">${esc(i18n('À la fin'))}<select name="expo_after"><option value="reserve" ${e.after !== 'ended' ? 'selected' : ''}>${esc(i18n('La salle ferme et va dans la « Réserve »'))}</option><option value="ended" ${e.after === 'ended' ? 'selected' : ''}>${esc(i18n('Elle reste ouverte, marquée « terminée »'))}</option></select></label>
                    <img class="h-me-preview h-me-poster" data-me-poster alt="${esc(i18n('Affiche de l’exposition'))}">
                    <span class="h-me-buttons span-2"><button type="button" class="button small secondary" data-me-poster-print>🖨 ${esc(i18n('Imprimer l’affiche'))}</button>${layoutBtn('data-me-poster-layout')}</span></div></fieldset>
            ${st.garden ? `<fieldset class="span-2 h-me-fs"><legend>🌿 ${esc(i18n('Le grand arbre du jardin'))}</legend><div><span class="pk-lab">${esc(i18n('Les ancêtres de'))}</span>${P?.pickerField ? P.pickerField({name: 'tree_person', kind: 'person', allowCreate: false, value: st.tree_person || null}) : ''}</div>
                <label class="checkbox-line"><input type="checkbox" name="tree_plain" ${st.tree_plain ? 'checked' : ''}> ${esc(i18n('Un arbre sans noms (juste le jardin)'))}</label><small class="muted">${esc(i18n('Quatre générations ; une personne vivante est une case vide « personne vivante ».'))}</small>
                <span class="h-me-buttons">${layoutBtn('data-me-garden-layout')}</span></fieldset>` : ''}
            ${st.corridor ? `<fieldset class="span-2 h-me-fs"><legend>⏳ ${esc(i18n('Couloir du temps'))}</legend><p class="muted">${esc(i18n('La frise du mur de gauche range par date tous les éléments datés du musée, une graduation par décennie.'))}</p><img class="h-me-preview" data-me-frieze alt=""><span class="h-me-buttons">${layoutBtn('data-me-frieze-layout')}</span></fieldset>` : ''}`;
    }
    function roomValues(rf, room) {
        const st = {...room.settings, ...musicValues(rf)};
        if (rf.level) st.level = Number(rf.level.value);
        if (rf.decor) st.decor = rf.decor.value;
        st.expo = rf.expo_on?.checked ? {title: rf.expo_title.value, from: rf.expo_from.value, to: rf.expo_to.value, after: rf.expo_after.value} : null;
        if (rf.tree_plain) { st.tree_person = Number(rf.elements.tree_person?.value) || null; st.tree_plain = rf.tree_plain.checked; }
        return st;
    }
    const posterOf = (rf, room, index) => {
        const e = {title: rf.expo_title?.value || '', from: rf.expo_from?.value || '', to: rf.expo_to?.value || ''}, df = ext.layoutKit?.defaults?.() || {};
        const dates = e.from && e.to ? i18n('du {from} au {to}', {from: fmtDay(e.from), to: fmtDay(e.to)}) : e.to ? i18n('jusqu’au {to}', {to: fmtDay(e.to)}) : e.from ? i18n('à partir du {from}', {from: fmtDay(e.from)}) : '';
        return {canvas: V().draw.poster({kicker: i18n('EXPOSITION TEMPORAIRE'), title: e.title || rf.name.value || room.name, dates, room: `${i18n('Salle {n}', {n: index + 1})} · ${rf.name.value || room.name || ''}`, accent: df.accent, font: df.titleFont}), title: e.title || rf.name.value || room.name, dates};
    };
    function datedItems(data) { return data.rooms.flatMap(r => r.items.filter(it => Number(it.year) && !['decor', 'seat', 'stairs', 'text'].includes(it.kind)).map(it => ({year: Number(it.year), label: it.title || it.source_title || ''}))); }
    function bindRoomExtras(rf, room, data, done) {
        const D = V()?.draw; if (!D) return;
        const index = data.rooms.indexOf(room);
        bindMusic(rf, 'room', room, done);
        rf.decor?.addEventListener('change', () => { rf.querySelector('[data-me-decor-tools]').hidden = rf.decor.value === 'none'; });
        rf.querySelector('[data-me-wallpaper]')?.addEventListener('click', () => { // 📐 le papier peint : 3 × 2 carreaux
            const tile = D.wallpaper(rf.decor.value, rf.wall.value, 400), c = document.createElement('canvas'); c.width = 1200; c.height = 800; const g = c.getContext('2d');
            for (let x = 0; x < 3; x++) for (let y = 0; y < 2; y++) g.drawImage(tile, x * 400, y * 400);
            toLayout({src: c.toDataURL('image/png'), title: i18n('Papier peint « {name} »', {name: DECORS().find(d => d[0] === rf.decor.value)?.[1] || ''}), caption: rf.name.value || room.name, w: c.width, h: c.height});
        });
        const expoBox = rf.querySelector('[data-me-expo]'), poster = rf.querySelector('[data-me-poster]');
        const paint = () => { if (!expoBox || expoBox.hidden) return; poster.src = posterOf(rf, room, index).canvas.toDataURL('image/png'); };
        rf.expo_on?.addEventListener('change', () => { expoBox.hidden = !rf.expo_on.checked; paint(); });
        ['expo_title', 'expo_from', 'expo_to', 'name'].forEach(n => rf[n]?.addEventListener('input', () => { clearTimeout(paint.t); paint.t = setTimeout(paint, 250); }));
        paint();
        rf.querySelector('[data-me-poster-print]')?.addEventListener('click', () => { const p = posterOf(rf, room, index); imgPrint(p.title, p.canvas.toDataURL('image/png')); });
        rf.querySelector('[data-me-poster-layout]')?.addEventListener('click', () => { const p = posterOf(rf, room, index); toLayout({src: p.canvas.toDataURL('image/png'), title: p.title, caption: p.dates, w: p.canvas.width, h: p.canvas.height}); });
        rf.querySelector('[data-me-garden-layout]')?.addEventListener('click', () => {
            if (!room.tree?.length) return toast(i18n('Choisis la personne de l’arbre, puis enregistre la salle.'), 'error');
            const df = ext.layoutKit?.defaults?.() || {}, {canvas} = D.tree(room.tree, {accent: df.accent, font: df.titleFont, livingLabel: i18n('personne vivante')});
            toLayout({src: canvas.toDataURL('image/png'), title: i18n('Notre arbre'), caption: rf.name.value || room.name, w: canvas.width, h: canvas.height});
        });
        const fr = rf.querySelector('[data-me-frieze]');
        if (fr) {
            const df = ext.layoutKit?.defaults?.() || {}, make = () => D.frieze(datedItems(data), {len: 24, accent: df.accent, font: df.titleFont, empty: i18n('Aucun élément daté pour l’instant.')}).canvas;
            fr.src = make().toDataURL('image/png');
            rf.querySelector('[data-me-frieze-layout]').addEventListener('click', () => { const c = make(); toLayout({src: c.toDataURL('image/png'), title: i18n('Couloir du temps'), caption: data.title || '', w: c.width, h: c.height}); });
        }
    }

    /* ───────── 🎬 vidéo, 🗺 carte des origines, 📈 diagramme, ✨ remplir, 🧒 chasse ───────── */
    async function addVideo(room, done) {
        const P = window.LCNDA_PICKER; if (!P?.openMediaPicker) return toast(i18n('La fenêtre des médias n’est pas disponible.'), 'error');
        const list = await P.openMediaPicker({types: ['video'], multiple: false, eyebrow: 'MUSÉE', title: i18n('Choisir une vidéo'), okLabel: i18n('Accrocher dans la salle'), intro: i18n('Un film de famille de Médias : il se lance quand on clique sur l’écran, avec le son.')});
        const m = list?.[0]; if (!m) return;
        itemDialog(room, {kind: 'video', wall: 'back', media_id: m.id, person_id: Number((m.people_ids || [])[0]) || null, title: m.title || '', cartel: m.date_text || '', in_tour: 1, settings: {}}, done);
    }
    let geoCache = {};
    const geo = name => (geoCache[name] ??= fetch(`assets/data/geo/${name}.json`).then(r => r.json()).catch(() => null));
    function topoRings(raw) { // TopoJSON (format des fonds de carte des diagrammes) → anneaux [lon, lat]
        const t = raw?.topo; if (!t?.arcs || !t.objects?.z?.geometries) return [];
        const [sx, sy] = t.transform?.scale || [1, 1], [tx, ty] = t.transform?.translate || [0, 0];
        const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
        const ring = idx => { const out = []; idx.forEach(i => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; a.forEach((p, j) => { if (j || !out.length) out.push(p); }); }); return out; };
        return t.objects.z.geometries.flatMap(g => (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []).flatMap(poly => poly.map(ring)));
    }
    /** 🗺 la carte des origines dessinée ici, sans aucune tuile téléchargée : le contour du monde (et des départements en France) et les lieux */
    async function drawOrigins(places, title) {
        const W = 2000, H = 1400, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), df = ext.layoutKit?.defaults?.() || {}, accent = df.accent || '#055dff';
        const pts = places.filter(p => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)));
        let [x0, x1, y0, y1] = pts.length ? [Math.min(...pts.map(p => +p.lon)), Math.max(...pts.map(p => +p.lon)), Math.min(...pts.map(p => +p.lat)), Math.max(...pts.map(p => +p.lat))] : [-10, 30, 35, 60];
        const inFrance = pts.length && x0 > -5.5 && x1 < 9.8 && y0 > 41 && y1 < 51.5;
        const span = Math.max(x1 - x0, (y1 - y0) * 1.4, inFrance ? 4 : 8), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        const k = Math.cos(cy * Math.PI / 180), lonSpan = span * 1.5, latSpan = lonSpan * k * (H - 160) / W;
        const X = lon => (lon - (cx - lonSpan / 2)) / lonSpan * W, Y = lat => 160 + ((cy + latSpan / 2) - lat) / latSpan * (H - 160);
        g.fillStyle = '#eaf2fb'; g.fillRect(0, 0, W, H);
        const draw = (rings, fill, lw) => { g.lineWidth = lw; g.strokeStyle = '#111'; rings.forEach(r => { g.beginPath(); r.forEach(([lo, la], i) => (i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la)))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } g.stroke(); }); };
        draw(topoRings(await geo('monde-110m')), '#fbf8f1', 2);
        if (inFrance) draw(topoRings(await geo('fr-departements')), null, 0.8);
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, 150); g.fillStyle = '#111'; g.fillRect(0, 148, W, 4);
        g.font = `800 64px "${String(df.titleFont || 'Georgia').replace(/"/g, '')}", Georgia, serif`; g.textBaseline = 'middle'; g.fillText(String(title || '').slice(0, 60), 50, 76);
        const out = [], max = Math.max(1, ...pts.map(p => Number(p.n) || 1));
        pts.sort((a, b) => (b.n || 1) - (a.n || 1)).forEach((p, i) => {
            const x = X(+p.lon), y = Y(+p.lat), r = 12 + 26 * Math.sqrt((Number(p.n) || 1) / max); if (x < 0 || x > W || y < 150 || y > H) return;
            g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = accent; g.globalAlpha = .85; g.fill(); g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = '#111'; g.stroke();
            if (i < 14) { g.font = '600 30px Georgia, serif'; g.fillStyle = '#111'; g.textBaseline = 'middle'; const t = String(p.name || '').split(',')[0]; g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeText(t, x + r + 8, y); g.fillText(t, x + r + 8, y); }
            const sur = Array.isArray(p.surnames) ? p.surnames.join(', ') : String(p.surnames || '');
            out.push({x: Math.round(x / W * 1e4) / 1e4, y: Math.round(y / H * 1e4) / 1e4, label: `${p.name} — ${A().plural(Number(p.n) || 1, 'ancêtre', 'ancêtres')}${sur ? ' : ' + sur : ''}`.slice(0, 200)});
        });
        g.lineWidth = 8; g.strokeStyle = '#111'; g.strokeRect(4, 4, W - 8, H - 8);
        return {canvas: c, points: out};
    }
    const uploadCanvas = (id, canvas) => new Promise((ok, ko) => canvas.toBlob(async blob => { try { const fd = new FormData(); fd.append('file', blob, 'image.png'); fd.append('target', 'item_image'); fd.append('id', id); await postForm('museum_upload', fd); ok(); } catch (e) { ko(e); } }, 'image/png'));
    function mapDialog(room, it, done) {
        const st = it.settings || {}, P = window.LCNDA_PICKER; let made = null;
        const d = ext.openDialog({eyebrow: 'MUSÉE · ' + (room.name || ''), title: '🗺 ' + i18n('Carte des origines'), wide: true, submitLabel: it.id ? i18n('Enregistrer') : i18n('Accrocher dans la salle'),
            body: `<div class="form-grid"><label class="span-2">${esc(i18n('Titre'))}<input name="title" maxlength="200" value="${esc(it.title || '')}"></label>
                <label>${esc(i18n('Qui'))}<select name="who"><option value="anc" ${st.who !== 'all' ? 'selected' : ''}>${esc(i18n('Les ancêtres d’une personne'))}</option><option value="all" ${st.who === 'all' ? 'selected' : ''}>${esc(i18n('Toutes les personnes du musée'))}</option></select></label>
                <label>${esc(i18n('Générations'))}<select name="gens">${[3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${(st.gens || 6) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
                <div class="span-2" data-me-mapwho><span class="pk-lab">${esc(i18n('Personne'))}</span>${P?.pickerField ? P.pickerField({name: 'person_id', kind: 'person', allowCreate: false, value: st.person || null}) : ''}</div>
                <p class="span-2 muted">${esc(i18n('Dessinée ici, sans carte en ligne. Jamais une personne vivante ni une fiche confidentielle.'))}</p>
                <div class="span-2 h-me-mapprev"><button type="button" class="button small secondary" data-me-mapdraw>🗺 ${esc(i18n('Dessiner la carte'))}</button><span class="muted" data-me-mapinfo></span><img class="h-me-preview" data-me-mapimg alt="" hidden>${layoutBtn('data-me-maplayout hidden')}</div></div>`,
            onSubmit: async form => {
                if (!made) await redraw(); if (!made) return false;
                const f = form.elements, settings = {...st, who: f.who.value, gens: Number(f.gens.value), person: Number(f.person_id?.value) || null, points: made.points};
                const saved = await post('save_museum_item', {...itemPayload(it), room_id: room.id, kind: 'map', wall: it.wall === 'center' ? 'back' : it.wall || 'back', title: f.title.value, cartel: it.cartel || made.cartel, settings});
                await uploadCanvas(saved.result.id, made.canvas); toast(i18n('Carte accrochée.')); done();
            }});
        const f = d.querySelector('form').elements, info = d.querySelector('[data-me-mapinfo]'), img = d.querySelector('[data-me-mapimg]'), lay = d.querySelector('[data-me-maplayout]');
        const syncWho = () => { d.querySelector('[data-me-mapwho]').hidden = f.who.value === 'all'; }; f.who.addEventListener('change', () => { syncWho(); made = null; }); syncWho();
        async function redraw() {
            const pid = Number(f.person_id?.value) || 0;
            if (f.who.value !== 'all' && !pid) { window.LCNDA_UI.fail(d.querySelector('[data-me-mapwho]'), i18n('Choisis une personne.')); return; }
            info.textContent = i18n('Dessin…');
            try {
                const r = await api('museum_origins', {person_id: pid, gens: f.gens.value, who: f.who.value, museum_id: current.id});
                made = await drawOrigins(r.places || [], f.title.value);
                made.cartel = `${A().plural((r.places || []).length, 'lieu', 'lieux')} · ${A().plural(r.people || 0, 'personne', 'personnes')}`;
                img.src = made.canvas.toDataURL('image/png'); img.hidden = false; lay.hidden = false; info.textContent = made.cartel;
            } catch (error) { info.textContent = error.message; }
        }
        d.querySelector('[data-me-mapdraw]').addEventListener('click', redraw);
        lay.addEventListener('click', () => made && toLayout({src: made.canvas.toDataURL('image/png'), title: f.title.value, caption: made.cartel, w: made.canvas.width, h: made.canvas.height}));
        ['gens', 'title'].forEach(n => f[n].addEventListener('change', () => { made = null; }));
        if (st.person || st.who === 'all') redraw();
    }
    /** 📈 l'instantané d'un diagramme (comme on le partage : sans les vivants), en image */
    async function diagramSnap(id) {
        const r = await ext.diagramShareSvg?.(id); if (!r?.svg) throw new Error(i18n('Diagramme introuvable.'));
        const m = r.svg.match(/viewBox="[\d.\-]+ [\d.\-]+ ([\d.]+) ([\d.]+)"/) || r.svg.match(/width="([\d.]+)"[^>]*height="([\d.]+)"/), w0 = Number(m?.[1]) || 800, h0 = Number(m?.[2]) || 600, k = Math.min(3, 2400 / Math.max(w0, h0));
        const svg = /\swidth=/.test(r.svg.slice(0, 300)) ? r.svg : r.svg.replace('<svg', `<svg width="${w0}" height="${h0}"`);
        return {canvas: await ext.v2bToLayout.svgToCanvas(svg, w0 * k, h0 * k, '#ffffff'), title: r.title};
    }
    async function addDiagram(room, done) {
        if (!ext.pickDiagram) return toast(i18n('Les diagrammes ne sont pas disponibles ici.'), 'error');
        const id = await ext.pickDiagram({title: i18n('Accrocher un diagramme')}); if (!id) return;
        try {
            const snap = await diagramSnap(id), day = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
            const saved = await post('save_museum_item', {room_id: room.id, kind: 'diagram', wall: 'back', title: snap.title, cartel: i18n('Diagramme · état du {date}', {date: fmtDay(day)}), in_tour: 1, settings: {diagram: Number(id), snap: day}});
            await uploadCanvas(saved.result.id, snap.canvas); toast(i18n('Diagramme accroché (✎ pour le cartel, ↻ pour le mettre à jour).')); done();
        } catch (error) { toast(error.message, 'error'); }
    }
    function fillDialog(room, done) {
        const P = window.LCNDA_PICKER;
        const d = ext.openDialog({eyebrow: 'MUSÉE · ' + (room.name || ''), title: '✨ ' + i18n('Remplir la salle'), wide: true, submitLabel: i18n('Remplir', {ctx: 'salle'}),
            body: `<div class="form-grid"><fieldset class="span-2 h-me-fs"><legend>${esc(i18n('Avec quoi'))}</legend>${[['person', i18n('Une personne')], ['branch', i18n('Une branche')], ['period', i18n('Une période')]].map(([v, l], i) => `<label class="checkbox-line"><input type="radio" name="mode" value="${v}" ${i ? '' : 'checked'}> ${esc(l)}</label>`).join('')}</fieldset>
                <div class="span-2" data-me-fwho><span class="pk-lab">${esc(i18n('Personne'))}</span>${P?.pickerField ? P.pickerField({name: 'person_id', kind: 'person', allowCreate: false, value: A().state?.bootstrap?.startPersonId || null}) : ''}</div>
                <label data-me-fdir hidden>${esc(i18n('Branche'))}<select name="dir"><option value="desc">${esc(i18n('ses descendants'))}</option><option value="anc">${esc(i18n('ses ancêtres'))}</option></select></label>
                <span data-me-fper hidden class="span-2 h-me-row"><label>${esc(i18n('De'))}<input type="number" name="from" min="1000" max="2100" placeholder="1900"></label><label>${esc(i18n('À'))}<input type="number" name="to" min="1000" max="2100" placeholder="1950"></label></span>
                <fieldset class="span-2 h-me-fs"><legend>${esc(i18n('Ce qu’on accroche'))}</legend>${[['photo', i18n('Photos')], ['document', i18n('Documents')], ['object', i18n('Objets de famille')], ['text', i18n('Un texte par personne')]].map(([v, l]) => `<label class="checkbox-line"><input type="checkbox" name="take_${v}" ${v === 'text' ? '' : 'checked'}> ${esc(l)}</label>`).join('')}</fieldset>
                <label>${esc(i18n('Au plus'))}<select name="max">${[12, 24, 40].map(n => `<option value="${n}" ${n === 24 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
                <p class="span-2 muted">${esc(i18n('Ajouté à la suite de ce qui est déjà là, les plus anciens d’abord. Les fiches confidentielles restent dehors.'))}</p></div>`,
            onSubmit: async form => {
                const f = form.elements, mode = f.mode.value;
                const r = (await post('museum_fill', {room_id: room.id, mode, person_id: Number(f.person_id?.value) || 0, dir: f.dir.value, from: f.from.value, to: f.to.value, max: Number(f.max.value),
                    take: Object.fromEntries(['photo', 'document', 'object', 'text'].map(k => [k, f['take_' + k].checked ? 1 : 0]))})).result;
                done();
                if (!r.added) { toast(i18n('Rien de nouveau à accrocher.') + (r.private ? ' ' + i18n('Les fiches confidentielles restent dehors.') : '')); return; }
                const ids = r.ids;
                A().undoToast(A().plural(r.added, 'élément ajouté à la salle', 'éléments ajoutés à la salle') + (r.found > r.added ? ' ' + i18n('({n} trouvés)', {n: r.found}) : ''), {icon: '✨', undo: async () => { await post('museum_unfill', {ids}); done(); }});
            }});
        const f = d.querySelector('form').elements;
        const sync = () => { const m = f.mode.value; d.querySelector('[data-me-fwho]').hidden = m === 'period'; d.querySelector('[data-me-fdir]').hidden = m !== 'branch'; d.querySelector('[data-me-fper]').hidden = m !== 'period'; };
        d.querySelectorAll('[name=mode]').forEach(r => r.addEventListener('change', sync)); sync();
    }
    function huntDialog(data, done) {
        const chosen = new Map((data.settings?.hunt?.items || []).map(h => [Number(h.id), h.hint || '']));
        const items = data.rooms.flatMap((r, ri) => r.items.filter(it => !['decor', 'seat', 'stairs', 'text'].includes(it.kind)).map(it => ({it, ri, r})));
        const d = ext.openDialog({eyebrow: 'MUSÉE', title: '🧒 ' + i18n('Chasse aux objets'), wide: true, submitLabel: i18n('Enregistrer'),
            body: `<p class="muted">${esc(i18n('Choisis de 3 à 10 éléments et écris un indice pour chacun. Les enfants les cherchent dans la visite ; l’objet brille au bout de 2 minutes.'))}</p>
                ${items.length ? `<ol class="h-me-hunt">${items.map(({it, ri, r}) => `<li><label class="checkbox-line"><input type="checkbox" data-hunt="${it.id}" ${chosen.has(it.id) ? 'checked' : ''}> ${esc(it.title || it.source_title || i18n('Sans titre'))} <small class="muted">${esc(i18n('Salle {n}', {n: ri + 1}))} · ${esc(r.name || '')}</small></label><input data-hint="${it.id}" maxlength="200" value="${esc(chosen.get(it.id) || '')}" placeholder="${esc(i18n('Indice : « Je brille et je donne l’heure… »'))}" ${chosen.has(it.id) ? '' : 'hidden'}></li>`).join('')}</ol>` : `<p>${esc(i18n('Le musée est vide.'))}</p>`}`,
            onSubmit: async () => {
                const list = [...d.querySelectorAll('[data-hunt]:checked')].map(c => ({id: Number(c.dataset.hunt), hint: d.querySelector(`[data-hint="${c.dataset.hunt}"]`).value.trim()}));
                if (list.length && (list.length < 3 || list.length > 10)) { window.LCNDA_UI.fail(d.querySelector('.h-me-hunt'), i18n('De 3 à 10 éléments (aucun : pas de chasse).')); return false; }
                await post('save_museum', {id: data.id, title: data.title, subtitle: data.subtitle, intro: data.intro, author: data.author, settings: {...data.settings, hunt: {items: list}}});
                toast(list.length ? i18n('Chasse aux objets prête : « 🧒 Jouer » dans la visite.') : i18n('Pas de chasse aux objets.')); done();
            }});
        d.querySelectorAll('[data-hunt]').forEach(c => c.addEventListener('change', () => { d.querySelector(`[data-hint="${c.dataset.hunt}"]`).hidden = !c.checked; }));
    }

    const mmss = v => { const n = Number(v) || 0; return n ? `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}` : ''; };
    const secs = v => { const t = String(v || '').trim(); if (!t) return null; const m = t.match(/^(\d+):(\d{1,2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : Number(t.replace(',', '.')) || null; };
    /** Modifier un élément exposé : titre, cartel, description, place, taille, audio, visite guidée (et les réglages des nouvelles sortes). */
    function itemDialog(room, it, done) {
        const hom = isHommage(it), isDecor = ['decor', 'seat'].includes(it.kind) && !hom, isNew = !it.id, special = SPECIAL.includes(it.kind), P = window.LCNDA_PICKER;
        const st = it.settings || {}, spotable = !isDecor && !['text', 'stairs'].includes(it.kind) && !hom;
        const walls = Object.entries(WALLS).filter(([k]) => !(special && k === 'center'));
        const title = hom ? '🕯 ' + i18n('Coin hommage') : special ? (KINDS[it.kind] || '') : isNew ? (isDecor ? 'Ajouter du décor' : it.kind === 'text' ? 'Texte au mur' : 'Ajouter une image') : 'Modifier';
        const mem = (st.memories || []).map(m => ({...m}));
        const memRow = (m, i) => `<li data-mem="${i}"><textarea rows="2" maxlength="600" data-mem-text placeholder="${esc(i18n('Un souvenir, une phrase qu’elle disait…'))}">${esc(m.text || '')}</textarea><input data-mem-by maxlength="80" value="${esc(m.by || '')}" placeholder="${esc(i18n('Écrit par'))}"><button type="button" class="icon-button danger" data-mem-del title="${esc(i18n('Retirer ce souvenir'))}" aria-label="${esc(i18n('Retirer ce souvenir'))}">🗑</button></li>`;
        const d = ext.openDialog({eyebrow: 'MUSÉE · ' + (room.name || ''), title, wide: true, submitLabel: isNew ? 'Ajouter' : 'Enregistrer',
            body: `<div class="form-grid">
                ${isDecor ? `<label>Élément<select name="model">${Object.entries(MODELS).filter(([k]) => k !== 'hommage').map(([k, l]) => `<option value="${k}" ${st.model === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><span></span>`
                    : hom || it.kind === 'stairs' ? '' : special ? `<input type="hidden" name="kind" value="${esc(it.kind)}"><label>Où<select name="wall">${walls.map(([k, l]) => `<option value="${k}" ${it.wall === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><span></span>`
                    : `<label>Sorte<select name="kind">${Object.entries(KINDS).filter(([k]) => !['decor', 'seat', ...SPECIAL].includes(k)).map(([k, l]) => `<option value="${k}" ${it.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
                <label>Où<select name="wall">${walls.map(([k, l]) => `<option value="${k}" ${it.wall === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`}
                ${hom ? `<div class="span-2"><span class="pk-lab">${esc(i18n('En hommage à'))}</span>${P?.pickerField ? P.pickerField({name: 'person_id', kind: 'person', allowCreate: false, value: st.person || null}) : ''}<small class="muted">${esc(i18n('Une personne décédée : son portrait, ses dates et une bougie. Jamais une fiche confidentielle hors de l’app.'))}</small></div>` : ''}
                <label class="span-2">${it.kind === 'text' ? 'Titre (en grand)' : 'Titre'}<input name="title" value="${esc(it.title || '')}" maxlength="200"></label>
                ${it.kind === 'text' || hom ? '' : `<label class="span-2">Cartel <small>(une ligne par information : date, auteur, technique, dimensions, prêt de…)</small><textarea name="cartel" rows="3">${esc(it.cartel || '')}</textarea></label>`}
                <label class="span-2">${it.kind === 'text' ? 'Texte' : hom ? esc(i18n('Quelques mots')) : 'Description, histoire'}<textarea name="description" rows="${it.kind === 'text' ? 5 : 4}">${esc(it.description || '')}</textarea></label>
                ${it.kind === 'video' ? `<label>${esc(i18n('Début'))} <small>(min:s)</small><input name="t0" value="${esc(mmss(st.t0))}" placeholder="0:00" inputmode="numeric"></label><label>${esc(i18n('Fin'))} <small>(min:s)</small><input name="t1" value="${esc(mmss(st.t1))}" placeholder="${esc(i18n('jusqu’au bout'))}" inputmode="numeric"></label>${it.video ? `<video class="span-2 h-me-preview" controls preload="metadata" src="${esc(it.video)}"></video>` : ''}<p class="span-2 muted">${esc(i18n('Le film se lance quand on clique sur l’écran, avec le son ; il baisse quand on s’éloigne.'))}</p>` : ''}
                ${it.kind === 'tree' ? `<div class="span-2"><span class="pk-lab">${esc(i18n('L’arbre de'))}</span>${P?.pickerField ? P.pickerField({name: 'person_id', kind: 'person', allowCreate: false, value: st.person || null}) : ''}</div>
                    <label>${esc(i18n('Sens'))}<select name="dir"><option value="anc" ${st.dir !== 'desc' ? 'selected' : ''}>${esc(i18n('ses ancêtres'))}</option><option value="desc" ${st.dir === 'desc' ? 'selected' : ''}>${esc(i18n('ses descendants'))}</option></select></label>
                    <label>${esc(i18n('Générations'))}<select name="gens">${[2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${(st.gens || 4) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
                    <p class="span-2 muted">${esc(i18n('Le style (police, couleur) vient des réglages de mise en page. Une personne vivante est une case vide « personne vivante ».'))}</p>
                    ${it.tree?.length ? `<img class="span-2 h-me-preview" data-me-treeimg alt=""><span class="span-2 h-me-buttons">${layoutBtn('data-me-treelayout')}</span>` : ''}` : ''}
                ${(it.kind === 'map' || it.kind === 'diagram') && it.image ? `<img class="span-2 h-me-preview" src="${esc(it.image)}" alt=""><span class="span-2 h-me-buttons">${it.kind === 'map' ? `<button type="button" class="button small secondary" data-me-remap>🗺 ${esc(i18n('Refaire la carte…'))}</button>` : `<button type="button" class="button small secondary" data-me-resnap>↻ ${esc(i18n('Mettre à jour'))}</button><small class="muted">${esc(st.snap ? i18n('Image du {date}', {date: fmtDay(st.snap)}) : '')}</small>`}${layoutBtn('data-me-imglayout')}</span>` : ''}
                ${hom ? `<fieldset class="span-2 h-me-fs"><legend>${esc(i18n('Les souvenirs de la famille'))}</legend><ol class="h-me-mem" data-mem-list>${mem.map(memRow).join('')}</ol><button type="button" class="button small secondary" data-mem-add>＋ ${esc(i18n('Un souvenir'))}</button></fieldset>` : ''}
                ${isDecor || hom || it.kind === 'stairs' ? '' : `<label>Taille <small>(1 = normale)</small><input type="range" name="scale" min="0.5" max="2.5" step="0.1" value="${esc(st.scale ?? 1)}"></label>`}
                ${isDecor || it.kind === 'stairs' ? '' : `<label class="checkbox-line"><input type="checkbox" name="in_tour" ${Number(it.in_tour ?? 1) ? 'checked' : ''}> Dans la visite guidée</label>`}
                ${spotable ? `<label class="checkbox-line"><input type="checkbox" name="spot" ${(st.spot ?? Number(it.in_tour ?? 1)) ? 'checked' : ''}> 💡 ${esc(i18n('Un spot l’éclaire le soir et la nuit'))}</label>` : ''}
                <fieldset class="span-2 h-me-place"><legend>Place au milieu de la salle <small>(laisser « auto » pour un placement automatique)</small></legend><label class="checkbox-line"><input type="checkbox" name="auto" ${st.px === undefined || st.px === null ? 'checked' : ''}> auto</label>
                    <label>Gauche ↔ droite<input type="range" name="px" min="-1" max="1" step="0.05" value="${esc(st.px ?? 0)}"></label><label>Fond ↔ entrée<input type="range" name="pz" min="-1" max="1" step="0.05" value="${esc(st.pz ?? 0)}"></label></fieldset>
                ${it._upload || (!isDecor && !special && !hom && it.kind !== 'text' && it.file) ? `<label class="span-2">Image depuis l’ordinateur<input type="file" name="image" accept="image/*"></label>` : ''}
                ${isNew || isDecor || hom || it.kind === 'text' || it.kind === 'stairs' ? '' : `<div class="span-2 h-me-audio">${audioField('item', it)}</div>`}
                ${isNew && !isDecor && !hom && it.kind !== 'stairs' ? '<p class="span-2 muted">Le commentaire audio s’ajoute une fois l’élément enregistré (✎).</p>' : ''}</div>`,
            onSubmit: async form => {
                const f = form.elements, auto = f.auto?.checked;
                const settings = {...st, scale: f.scale ? Number(f.scale.value) : st.scale, px: auto ? null : Number(f.px.value), pz: auto ? null : Number(f.pz.value)};
                if (isDecor) settings.model = f.model.value;
                if (f.spot) settings.spot = f.spot.checked;
                if (it.kind === 'video') { settings.t0 = secs(f.t0.value); settings.t1 = secs(f.t1.value); if (settings.t1 && settings.t0 && settings.t1 <= settings.t0) return window.LCNDA_UI.fail(f.t1, i18n('La fin vient après le début.')); }
                if (it.kind === 'tree') { settings.person = Number(f.person_id?.value) || null; settings.dir = f.dir.value; settings.gens = Number(f.gens.value); if (!settings.person) return window.LCNDA_UI.fail(form.querySelector('.pk, [name=person_id]')?.closest('div') || f.title, i18n('Choisis une personne.')); }
                if (hom) {
                    const pid = Number(f.person_id?.value) || 0; if (!pid) return window.LCNDA_UI.fail(form.querySelector('[name=person_id]')?.closest('div') || f.title, i18n('Choisis une personne.'));
                    try { const pp = (await api('person', {id: pid})).person || {}; if (pp.living_status === 'living') return window.LCNDA_UI.fail(form.querySelector('[name=person_id]').closest('div'), i18n('Le coin hommage est pour une personne décédée.')); } catch (_) {}
                    settings.model = 'hommage'; settings.person = pid;
                    settings.memories = [...form.querySelectorAll('[data-mem]')].map(li => ({text: li.querySelector('[data-mem-text]').value.trim(), by: li.querySelector('[data-mem-by]').value.trim()})).filter(m => m.text);
                }
                const kind = isDecor ? (SEATS.includes(f.model.value) ? 'seat' : 'decor') : hom ? 'decor' : it.kind === 'stairs' ? 'stairs' : f.kind.value;
                const file = f.image?.files?.[0];
                if (it._upload && !file && isNew) return window.LCNDA_UI.fail(f.image, 'Choisis une image.');
                const saved = await post('save_museum_item', {...itemPayload(it), id: it.id, room_id: room.id, kind, wall: isDecor || hom || kind === 'stairs' ? 'center' : f.wall.value, person_id: hom ? null : it.person_id, title: f.title.value, cartel: f.cartel?.value || '', description: f.description.value, in_tour: f.in_tour ? (f.in_tour.checked ? 1 : 0) : 0, settings});
                it.id = saved.result.id; it.room_id = room.id; // si l'envoi de l'image échoue, un nouvel essai modifie cet élément au lieu d'en créer un autre
                if (file) { const fd = new FormData(); fd.append('file', file); fd.append('target', 'item_image'); fd.append('id', saved.result.id); await postForm('museum_upload', fd); }
                toast('Enregistré.'); done();
            }});
        const toggle = () => { const wall = d.querySelector('[name=wall]')?.value; d.querySelector('.h-me-place').hidden = !(isDecor || hom || it.kind === 'stairs' || wall === 'center'); d.querySelectorAll('.h-me-place input[type=range]').forEach(r => { r.disabled = d.querySelector('[name=auto]').checked; }); };
        d.querySelector('[name=wall]')?.addEventListener('change', toggle); d.querySelector('[name=auto]').addEventListener('change', toggle); toggle();
        if (!isNew) bindAudio(d, 'item', it, () => { d.close(); done(); });
        const timg = d.querySelector('[data-me-treeimg]');
        if (timg && V()?.draw) { const {canvas} = V().draw.tree(it.tree, {accent: st.accent, font: st.font, dir: st.dir, livingLabel: i18n('personne vivante')}); timg.src = canvas.toDataURL('image/png');
            d.querySelector('[data-me-treelayout]').addEventListener('click', () => toLayout({src: timg.src, title: it.title || i18n('Notre arbre'), caption: it.cartel || '', w: canvas.width, h: canvas.height})); }
        d.querySelector('[data-me-imglayout]')?.addEventListener('click', () => { const im = d.querySelector('img.h-me-preview'); toLayout({src: im.src, title: it.title || '', caption: it.cartel || '', w: im.naturalWidth || 1600, h: im.naturalHeight || 1100}); });
        d.querySelector('[data-me-remap]')?.addEventListener('click', () => { d.close(); mapDialog(room, it, done); });
        d.querySelector('[data-me-resnap]')?.addEventListener('click', async e => { // ↻ l'image du diagramme refaite (après une mise à jour des chiffres)
            e.target.disabled = true;
            try { const snap = await diagramSnap(st.diagram), day = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); await post('save_museum_item', {...itemPayload(it), settings: {...st, snap: day}}); await uploadCanvas(it.id, snap.canvas); toast(i18n('Diagramme mis à jour.')); d.close(); done(); }
            catch (error) { toast(error.message, 'error'); e.target.disabled = false; }
        });
        const ml = d.querySelector('[data-mem-list]');
        if (ml) {
            d.querySelector('[data-mem-add]').addEventListener('click', () => { ml.insertAdjacentHTML('beforeend', memRow({}, ml.children.length)); ml.lastElementChild.querySelector('textarea').focus(); });
            ml.addEventListener('click', e => { const b = e.target.closest('[data-mem-del]'); if (!b) return; const li = b.closest('li'), next = li.nextSibling; li.remove(); A().undoToast(i18n('Souvenir retiré'), {undo: () => { ml.insertBefore(li, next && next.parentNode === ml ? next : null); }}); });
        }
    }

    /* ───────── 🏠 Un musée sur plusieurs étages, bâti dans une maison (maquette docs/design/musee-maison.html ; serveur : museum_from_house…) ───────── */
    const MH_CSS = `.h-mh-dialog{width:min(780px,calc(100vw - 16px));max-width:calc(100vw - 16px)}.h-mh-dialog *{min-width:0}.h-mh-body{display:grid;gap:12px;padding:2px 0 6px;overflow-wrap:anywhere}div.h-mh-body{padding:14px}
.h-mh-f{display:grid;gap:4px;font-weight:700}.h-mh-f select{min-height:44px;width:100%;border-radius:0;font-size:16px}.h-mh-lab{font-weight:700;margin:2px 0 -4px}
.h-mh-tabs{display:flex;flex-wrap:wrap;gap:6px}.h-mh-tab{border:var(--line);background:var(--card-bg);color:var(--ink);padding:6px 10px;font-weight:700;min-height:40px;border-radius:0;cursor:pointer;font:inherit;font-weight:700}
.h-mh-tab.is-on{background:var(--ink);color:var(--paper)}.h-mh-tab small{font-weight:400;opacity:.8}
.h-mh-arrow{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:center}.h-mh-arrow>b{font-size:26px;text-align:center}
@media (max-width:620px){.h-mh-arrow{grid-template-columns:minmax(0,1fr)}.h-mh-arrow>b{transform:rotate(90deg)}}
.h-mh-arrow svg{width:100%;height:auto;max-height:230px;display:block;border:var(--line);background:var(--card-bg)}.h-mh-cap{font-size:13px;color:var(--muted);text-align:center;margin:3px 0 0}
.h-mh-hroom{fill:#fbf6ea;stroke:var(--ink)}.h-mh-mroom{fill:#e9f1ff;stroke:var(--ink)}.h-mh-dialog svg text{fill:var(--ink);font-family:system-ui,sans-serif;font-weight:600}
:root[data-theme="dark"] .h-mh-hroom{fill:#2b2a24}:root[data-theme="dark"] .h-mh-mroom{fill:#22304d}
.h-mh-chk.h-mh-chk.h-mh-chk{display:flex;gap:8px;align-items:flex-start;font-weight:400}.h-mh-chk.h-mh-chk.h-mh-chk input{width:auto;min-height:0;margin:4px 0 0;flex:none}
.h-mh-opt{display:flex;gap:10px;align-items:flex-start;border:2px solid var(--line-color);padding:10px 12px;cursor:pointer;font-weight:400}.h-mh-opt input{margin-top:4px;flex:none}
.h-mh-opt:has(input:checked){border-color:var(--blue);background:var(--blue-soft)}.h-mh-opt small{display:block;color:var(--muted)}.h-mh-opt select{margin-top:6px;width:100%;min-height:40px;border-radius:0}
.h-mh-pro{display:block;font-size:14px;color:var(--muted);margin-top:2px}
.h-mh-warn{border-left:4px solid #9a5b00;background:#fff7e6;color:var(--ink);padding:8px 12px;font-size:15px;display:grid;gap:4px}:root[data-theme="dark"] .h-mh-warn{background:#2d2616;border-left-color:#ffc46b}
.h-mh-link{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:10px 0 4px;padding-top:8px;border-top:1px solid var(--line-color)}.h-mh-link .link-button{text-align:left}
.h-mh-levels{display:grid;gap:6px}.h-mh-levels .h-mh-chk small{display:block;color:var(--muted)}
.h-mh-hp{display:grid;gap:6px}.h-mh-hp .link-button{text-align:left}`;
    const mhCss = () => { if (document.getElementById('h-mh-css')) return; const st = document.createElement('style'); st.id = 'h-mh-css'; st.textContent = MH_CSS; document.head.appendChild(st); };
    /** la ligne « ✓ avantage · ✗ inconvénient » de chaque choix */
    const pro = (yes, no) => `<span class="h-mh-pro">✓ ${esc(i18n(yes))} · ✗ ${esc(i18n(no))}</span>`;
    /** 🪜 Réglages du musée : combien d'étages, et une cave */
    function levelsField(st) {
        mhCss();
        const n = Math.max(1, Math.min(6, Number(st.levels) || 1));
        const label = k => (k === 1 ? i18n('Rez-de-chaussée seul') : i18n('Jusqu’au {level}', {level: levelLabel({settings: {level: k - 1}})}));
        return `<fieldset class="h-me-fs h-mh-levels span-2"><legend>🪜 ${esc(i18n('Étages'))}</legend>
            <label>${esc(i18n('Niveaux au-dessus du sol'))}<select name="levels" data-mh-levels>${[1, 2, 3, 4, 5, 6].map(k => `<option value="${k}" ${k === n ? 'selected' : ''}>${esc(label(k))}</option>`).join('')}</select></label>
            <label class="h-mh-chk"><input type="checkbox" name="cave" ${st.cave ? 'checked' : ''}><span><b>${esc(i18n('Avec une cave'))}</b><small>${esc(i18n('Voûtes de pierre, lumière plus basse : bien pour les objets et les vieux papiers.'))}</small></span></label>
            <small class="muted" data-mh-total>${esc(A().plural(n + (st.cave ? 1 : 0), 'niveau', 'niveaux'))}</small>
            ${pro('autant d’étages qu’une vraie maison', 'la visite est plus longue à parcourir')}</fieldset>`;
    }
    /** « Bâti dans 🏠 … ↗ », ⟳ Reprendre les changements de la maison, et 🏠 Bâtir le musée dans une maison */
    function houseLinkBox(data, readOnly) {
        const h = data.settings?.house;
        let out = '';
        if (h?.id) out += `<div class="h-mh-link"><button type="button" class="link-button" data-mh-house="${Number(h.id)}">${esc(i18n('Bâti dans 🏠 {name}', {name: h.name || i18n('Maison de famille')}))} ↗</button><small class="muted">${esc(h.mode === 'link' ? i18n('Lié à la maison') : i18n('Une copie'))}</small>${!readOnly && h.mode === 'link' ? `<button type="button" class="button small secondary" data-mh-sync>⟳ ${esc(i18n('Reprendre les changements de la maison'))}</button>` : ''}</div>`;
        if (!readOnly && !inKiosk()) out += `<div class="h-mh-link"><button type="button" class="button small secondary" data-mh-build>🏠 ${esc(i18n('Bâtir le musée dans une maison…'))}</button></div>`;
        return out;
    }
    function bindHouseLink(dlg, data, readOnly, again) {
        dlg.querySelector('[data-mh-house]')?.addEventListener('click', e => { if (!ext.openHouse) return toast(i18n('Le Plan de maison n’est pas disponible ici.'), 'error'); ext.openHouse({id: Number(e.currentTarget.dataset.mhHouse)}); });
        const f = dlg.querySelector('[data-me-museum]');
        const total = () => { const t = f?.querySelector('[data-mh-total]'); if (t) t.textContent = A().plural(Number(f.levels.value) + (f.cave.checked ? 1 : 0), 'niveau', 'niveaux'); };
        f?.levels?.addEventListener('change', total); f?.cave?.addEventListener('change', total);
        if (readOnly) return;
        dlg.querySelector('[data-mh-build]')?.addEventListener('click', () => openHouseBuilder({museumId: data.id}));
        dlg.querySelector('[data-mh-sync]')?.addEventListener('click', async e => {
            const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
            try {
                const r = (await post('museum_house_sync', {museum_id: data.id})).result; houseCache.clear();
                again();
                A().undoToast(i18n('Changements de la maison repris : salles nouvelles {added}, salles retirées {removed}, éléments rangés dans la Réserve {moved}.', {added: r.added, removed: r.removed, moved: r.moved}),
                    {undo: async () => { await post('museum_house_undo', {undo: r.undo}); houseCache.clear(); if (document.getElementById('h-museum-editor')) { document.getElementById('h-museum-editor').close(); openEditor(data.id, 0); } }});
            } catch (error) { b.disabled = false; toast(error.message, 'error'); }
        });
    }
    /** les musées bâtis dans chaque maison (pour le lien ↗ du Plan de maison) */
    const houseCache = new Map();
    /** l'aperçu : la maison (formes des pièces) → les salles du musée (rectangles), pour un étage */
    function mhSvgs(rooms) {
        if (!rooms.length) return '';
        const xs = rooms.flatMap(r => [r.x, r.x + r.w, ...(r.poly || []).map(p => p[0])]), zs = rooms.flatMap(r => [r.z, r.z + r.d, ...(r.poly || []).map(p => p[1])]);
        const x0 = Math.min(...xs) - 0.5, z0 = Math.min(...zs) - 0.5, W = Math.max(...xs) - x0 + 0.5, D = Math.max(...zs) - z0 + 0.5, fs = Math.max(0.35, Math.min(0.8, Math.max(W, D) / 26));
        const label = r => `<text x="${r.x + r.w / 2}" y="${r.z + r.d / 2}" font-size="${fs}" text-anchor="middle" dominant-baseline="middle">${esc(String(r.name || '').slice(0, 18))}</text>`;
        const box = (body, aria) => `<svg viewBox="${x0} ${z0} ${W} ${D}" role="img" aria-label="${esc(aria)}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
        const house = rooms.map(r => `<path class="h-mh-hroom" stroke-width="${fs / 5}" d="M${(r.poly || []).map(p => `${p[0]} ${p[1]}`).join('L')}Z"/>${label(r)}`).join('');
        const museum = rooms.map(r => `<rect class="h-mh-mroom" stroke-width="${fs / 6}" x="${r.x}" y="${r.z}" width="${r.w}" height="${r.d}"/>${r.stairs ? `<text x="${r.x + r.w - fs}" y="${r.z + fs * 1.3}" font-size="${fs * 1.2}" text-anchor="middle">🪜</text>` : ''}${label(r)}`).join('');
        return `<div class="h-mh-arrow"><div>${box(house, i18n('La maison (Plan de maison)'))}<p class="h-mh-cap">${esc(i18n('la maison (Plan de maison)'))}</p></div><b aria-hidden="true">→</b><div>${box(museum, i18n('Les salles du musée'))}<p class="h-mh-cap">${esc(i18n('les salles du musée (mêmes tailles, mêmes portes)'))}</p></div></div>`;
    }
    /** les avertissements du serveur, en phrases (les noms des pièces sont échappés) */
    function mhWarnings(list) {
        if (!list?.length) return '';
        const lines = list.map(w => w.kind === 'shape' ? i18n('« {name} » n’a pas une forme rectangulaire : elle devient un rectangle de {w} × {d} m. Tu pourras la redimensionner sur le plan du musée.', {name: esc(w.name), w: Number(w.w), d: Number(w.d)})
            : w.kind === 'tiny' ? i18n('« {name} » est très petite : elle est agrandie à {w} × {d} m.', {name: esc(w.name), w: Number(w.w), d: Number(w.d)})
            : w.kind === 'big' ? i18n('« {name} » est très grande : elle est ramenée à {w} × {d} m (40 m au plus).', {name: esc(w.name), w: Number(w.w), d: Number(w.d)})
            : w.kind === 'floor' ? i18n('L’étage « {name} » n’est pas repris : un musée a 7 niveaux au plus (cave, rez-de-chaussée, 1er… 5e étage).', {name: esc(w.name)})
            : i18n('Plus de {n} pièces : seules les {n} premières deviennent des salles.', {n: Number(w.n)}));
        return `<div class="h-mh-warn" role="note">${list.some(w => w.kind === 'shape') ? `<b>⚠️ ${esc(i18n('Les salles du musée sont rectangulaires.'))}</b>` : ''}${lines.map(l => `<span>${list.some(w => w.kind === 'shape') ? '' : '⚠️ '}${l}</span>`).join('')}</div>`;
    }
    /** 🏠 la fenêtre « Bâtir le musée dans une maison » : depuis le musée (museumId) ou depuis le Plan de maison (houseId) */
    async function openHouseBuilder(o = {}) {
        if (inKiosk()) return toast(i18n('En consultation, on visite : on ne bâtit rien.'), 'error');
        mhCss();
        let list;
        try { list = await api('museum_houses'); } catch (error) { return toast(error.message, 'error'); }
        const houses = list.houses || [], mine = list.museums || [];
        houses.forEach(h => houseCache.set(h.id, h.museums || []));
        const st = {house: houses.some(h => h.id === Number(o.houseId)) ? Number(o.houseId) : houses[0]?.id || 0, floors: null, names: true, doors: true, stairs: true, colors: false, mode: 'copy', where: 'new', target: Number(o.museumId) || mine[0]?.id || 0, preview: null, seq: 0};
        document.getElementById('h-mh-dialog')?.remove();
        const dlg = document.createElement('dialog');
        dlg.className = 'modal h-modal h-mh-dialog'; dlg.id = 'h-mh-dialog';
        const houseLabel = h => `🏠 ${h.name || i18n('Maison de famille')}${[h.place, h.period].filter(Boolean).length ? ' — ' + [h.place, h.period].filter(Boolean).join(', ') : ''} (${A().plural(h.floors, 'niveau', 'niveaux')}, ${i18n(Number(h.rooms) < 2 ? '{n} pièce' : '{n} pièces', {n: Number(h.rooms) || 0})})`;
        const chk = (k, label) => `<label class="h-mh-chk"><input type="checkbox" data-mh-opt="${k}" ${st[k] ? 'checked' : ''}><span>${label}</span></label>`;
        const opt = (name, value, title, desc, proLine, extra = '') => `<label class="h-mh-opt"><input type="radio" name="${name}" value="${value}" ${st[name] === value ? 'checked' : ''}><span><b>${esc(i18n(title))}</b>${desc ? `<small>${desc}</small>` : ''}${proLine}${extra}</span></label>`;
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(i18n('MUSÉE DE FAMILLE'))}</span><h2>🏠 ${esc(i18n('Bâtir le musée dans une maison'))}</h2></div><button class="icon-button" type="button" data-mh-close aria-label="${esc(i18n('Fermer'))}">×</button></div>
            ${houses.length ? `<form class="h-mh-body" data-mh-form>
                <label class="h-mh-f">${esc(i18n('La maison'))}<select data-mh-house-pick>${houses.map(h => `<option value="${h.id}" ${h.id === st.house ? 'selected' : ''}>${esc(houseLabel(h))}</option>`).join('')}</select></label>
                <small class="muted">${esc(i18n('Seuls tes plans de maison sont proposés. Les meubles, les personnes liées et les notes de la maison ne sont pas repris.'))}</small>
                <div data-mh-preview aria-live="polite"><p class="muted">${window.LCNDA_UI.spinner(i18n('Chargement…'), {inline: true})}</p></div>
                ${chk('names', esc(i18n('Garder les noms des pièces (Cuisine, Atelier…)')))}
                ${chk('doors', esc(i18n('Les portes deviennent des passages entre salles')))}
                ${chk('stairs', esc(i18n('Poser un 🪜 escalier là où la maison en a un')))}
                ${chk('colors', esc(i18n('Reprendre aussi la couleur des murs et le sol (parquet, tomettes, pierre)')))}
                <p class="h-mh-lab">${esc(i18n('Ensuite'))}</p>
                ${opt('mode', 'copy', 'Une copie', esc(i18n('Le musée garde son plan, même si la maison change.')), pro('rien ne bouge sans toi', 'un changement de la maison n’arrive pas dans le musée'))}
                ${opt('mode', 'link', 'Lié à la maison', esc(i18n('« ⟳ Reprendre les changements de la maison » quand tu veux : les salles nouvelles arrivent, tes objets restent à leur place.')), pro('maison et musée restent pareils', 'une pièce supprimée dans la maison vide sa salle (ses objets vont dans la Réserve)'))}
                <p class="h-mh-lab">${esc(i18n('Où ?'))}</p>
                ${opt('where', 'new', 'Un nouveau musée', '<span data-mh-newtitle></span>', pro('ton musée actuel ne change pas', 'un musée de plus à tenir à jour'))}
                ${opt('where', 'here', 'Dans ce musée', esc(i18n('Les salles s’ajoutent ; les salles déjà là restent.')), pro('tout au même endroit', 'les salles de la maison se posent à côté des salles déjà là'),
                    mine.length > 1 ? `<select data-mh-target aria-label="${esc(i18n('Le musée'))}">${mine.map(m => `<option value="${m.id}" ${m.id === st.target ? 'selected' : ''}>${esc(m.title)}</option>`).join('')}</select>` : '')}
            </form>` : `<div class="h-mh-body">${A().emptyState ? A().emptyState({icon: '🏠', text: i18n('Aucun plan de maison pour l’instant : dessine ta maison dans 🏠 Plan de maison, puis reviens ici.'), action: ext.openHouse ? {label: '🏠 ' + i18n('Ouvrir le Plan de maison'), attrs: 'data-mh-newhouse'} : null}) : `<p>${esc(i18n('Aucun plan de maison pour l’instant : dessine ta maison dans 🏠 Plan de maison, puis reviens ici.'))}</p>`}</div>`}
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-mh-close>${esc(i18n('Annuler'))}</button>${houses.length ? `<button type="button" class="button" data-mh-go>🏛️ ${esc(i18n('Bâtir le musée'))}</button>` : ''}</div>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal();
        dlg.querySelectorAll('[data-mh-close]').forEach(b => b.addEventListener('click', () => dlg.close()));
        dlg.querySelector('[data-mh-newhouse]')?.addEventListener('click', () => { dlg.close(); ext.openHouse?.({}); });
        if (!houses.length) return;
        const form = dlg.querySelector('[data-mh-form]'), box = dlg.querySelector('[data-mh-preview]');
        form.addEventListener('submit', e => e.preventDefault());
        const newTitle = () => { const h = houses.find(x => x.id === st.house), n = String(h?.name || '').trim(), m = n.match(/^maison\s+(.+)$/i); dlg.querySelector('[data-mh-newtitle]').textContent = '« ' + (m ? i18n('Musée de la maison {name}', {name: m[1]}) : i18n('Musée — {name}', {name: n || i18n('Maison de famille')})) + ' »'; };
        const floorName = f => f.name || levelLabel({settings: {level: f.level}});
        async function refresh() {
            const seq = ++st.seq;
            let p;
            try { p = await api('museum_house_preview', {house_id: st.house, floors: (st.floors || []).join(','), names: st.names ? 1 : 0, doors: st.doors ? 1 : 0, stairs: st.stairs ? 1 : 0, colors: st.colors ? 1 : 0}); }
            catch (error) { if (seq === st.seq) box.innerHTML = `<p class="h-mh-warn">${esc(error.message)}</p>`; return; }
            if (seq !== st.seq || !dlg.isConnected) return;
            if (st.floors === null) { st.floors = p.floors.filter(f => f.rooms > 0).map(f => f.id); if (st.floors.length && st.floors.length < p.floors.length) return refresh(); }
            st.preview = p;
            const show = p.rooms.some(r => r.level === 0) ? 0 : p.rooms[0]?.level ?? 0;
            box.innerHTML = `${mhSvgs(p.rooms.filter(r => r.level === show))}
                <p class="h-mh-lab">${esc(i18n('Les étages à reprendre'))}</p>
                <div class="h-mh-tabs" role="group" aria-label="${esc(i18n('Les étages à reprendre'))}">${p.floors.map(f => { const on = st.floors.includes(f.id); return `<button type="button" class="h-mh-tab ${on ? 'is-on' : ''}" aria-pressed="${on}" data-mh-floor="${esc(f.id)}">${on ? '✓ ' : ''}${esc(floorName(f))}${on && f.mlevel !== null && f.mlevel !== undefined ? ` <small>→ ${esc(levelLabel({settings: {level: f.mlevel}}))}</small>` : ''}</button>`; }).join('')}</div>
                <small class="muted">${esc(A().plural(p.rooms.length, 'salle', 'salles'))}${p.rooms.some(r => r.stairs) ? ' · 🪜 ' + esc(i18n('escalier')) : ''}</small>
                ${mhWarnings(p.warnings)}
                ${p.museums?.length ? `<p class="muted">${esc(i18n('Déjà bâti dans cette maison :'))} ${p.museums.map(m => `<button type="button" class="link-button" data-mh-museum="${m.id}">↗ ${esc(m.title)}</button>`).join(' ')}</p>` : ''}`;
            box.querySelectorAll('[data-mh-floor]').forEach(b => b.addEventListener('click', () => { const id = b.dataset.mhFloor; st.floors = st.floors.includes(id) ? st.floors.filter(x => x !== id) : [...st.floors, id]; refresh(); }));
            dlg.querySelector('[data-mh-go]').disabled = !p.rooms.length;
        }
        dlg.querySelector('[data-mh-house-pick]').addEventListener('change', e => { st.house = Number(e.target.value); st.floors = null; newTitle(); refresh(); });
        form.querySelectorAll('[data-mh-opt]').forEach(c => c.addEventListener('change', () => { st[c.dataset.mhOpt] = c.checked; refresh(); }));
        form.querySelectorAll('input[type=radio]').forEach(r => r.addEventListener('change', () => { if (r.checked) st[r.name] = r.value; }));
        dlg.querySelector('[data-mh-target]')?.addEventListener('change', e => { st.target = Number(e.target.value); });
        newTitle(); refresh();
        dlg.querySelector('[data-mh-go]').addEventListener('click', async e => {
            const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
            try {
                if (!st.floors?.length) throw new Error(i18n('Choisis au moins un étage.'));
                const r = (await post('museum_from_house', {house_id: st.house, floors: st.floors, names: st.names, doors: st.doors, stairs: st.stairs, colors: st.colors, mode: st.mode, where: st.where, museum_id: st.where === 'here' ? st.target : 0})).result;
                houseCache.clear(); dlg.close(); o.onDone?.(r);
                document.getElementById('h-museum-editor')?.close();
                await openEditor(r.id, 0, r.room_id);
                A().undoToast(i18n('Musée bâti dans la maison : {rooms}.', {rooms: A().plural(r.added, 'salle', 'salles')}), {undo: async () => {
                    await post('museum_house_undo', {undo: r.undo}); houseCache.clear();
                    const ed = document.getElementById('h-museum-editor'); if (ed) { ed.close(); if (st.where === 'here') openEditor(r.id, 0); }
                }});
            } catch (error) { b.disabled = false; toast(error.message, 'error'); }
        });
    }
    ext.openMuseumFromHouse = openHouseBuilder;
    // 🏠 dans le Plan de maison, onglet « Maison » : « 🏛️ En faire un musée… » et le lien ↗ vers le musée bâti dans cette maison
    (ext.housePaneExtras = ext.housePaneExtras || []).push(ctx => {
        if (inKiosk()) return '';
        const hid = Number(ctx?.houseId) || 0, known = hid ? houseCache.get(hid) : [];
        if (hid && known === undefined) { houseCache.set(hid, null); api('museum_houses').then(r => { (r.houses || []).forEach(h => houseCache.set(h.id, h.museums || [])); if (!houseCache.get(hid)) houseCache.set(hid, []); ctx.paint?.(); }).catch(() => houseCache.set(hid, [])); }
        const body = `<div class="h-mh-hp"><button type="button" class="button small secondary" data-mh-fromhouse="${hid}">🏛️ ${esc(i18n('En faire un musée…'))}</button><small class="muted">${esc(i18n('Chaque pièce devient une salle où exposer photos, papiers et objets.'))}</small>${(known || []).map(m => `<button type="button" class="link-button" data-mh-museum="${Number(m.id)}">↗ ${esc(m.title)}</button>`).join('')}</div>`;
        return ctx?.sec ? ctx.sec('🏛️ ' + i18n('Musée de famille'), 'h-museum', body, false) : body;
    });
    document.addEventListener('click', e => {
        const fh = e.target.closest?.('[data-mh-fromhouse]'), mm = e.target.closest?.('[data-mh-museum]');
        if (fh) { const hid = Number(fh.dataset.mhFromhouse); if (!hid) return toast(i18n('Enregistre d’abord la maison (💾), puis fais-en un musée.'), 'error'); openHouseBuilder({houseId: hid}); }
        else if (mm) { document.getElementById('h-mh-dialog')?.close(); openEditor(Number(mm.dataset.mhMuseum), 0); }
    });

    // La porte « Musée » de la pièce d'archives (version sans 3D) ouvre la visite
    document.addEventListener('click', e => { if (e.target.closest('[data-room-museum]')) { document.getElementById('archive-room-dialog')?.close(); openMuseum(0, 0); } });
})();
