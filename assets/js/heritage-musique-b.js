/* LCNDA — 🎵 Ma musique : les fenêtres et les vues « famille » (chargé à la demande, groupe « musique »).
 *  ＋ Ajouter (fichiers, dossier référencé, sons des médias) · ⤒ Importer des listes (M3U, PLS, XSPF, CSV, bibliothèque XML d'un ancien
 *  logiciel de musique : lues ici, morceaux retrouvés chez soi, les autres gardés « manquants ») · ⤓ Exporter (M3U, XSPF, copier sur
 *  une clé = un ZIP avec les fichiers) · ✏️ Corriger les étiquettes (dans l'app ; « ✍️ écrire dans les fichiers » d'un dossier suivi : la liste d'abord, puis l'avancée, un seul ↶) ·
 *  🌳 Lier à un ancêtre · 🎙️ Enregistrements de la famille · 🎂 Musique de l'année · 📻 Radio de la famille · 🎧 Écouter ensemble ·
 *  📃 Listes (dossiers, listes automatiques par règles) · 🎨 Habillage et réglages (habillages, couleurs, disposition, visualisation,
 *  égaliseur, volume égal, fondu, aléatoire, raccourcis, dossiers de musique).
 *  Règles : choix en cases empilées « ✓ avantage · ✗ inconvénient », le simple d'abord puis « ⚙️ Réglages avancés ▸ », ↶ Annuler partout. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const C = () => window.LCNDA_MUSIQUE_CORE, P = () => ext.musiquePlayer, M = () => ext.musiqueUI;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => ext.musique?.RO?.() ?? false;
    const toast = (m, k) => A().toast?.(m, k);
    const post = body => A().api('musique_write', {}, {method: 'POST', body});
    const L = () => M().lib();
    const plural = (n, one, many) => M().plural(n, one, many);
    const roStop = () => { if (RO()) { toast(T('Mode consultation : on regarde, on ne change rien.'), 'error'); return true; } return false; };
    /** une case empilée : ✓ avantage · ✗ inconvénient */
    const box = (name, value, title, plus, minus, checked) => `<label class="mm-choice"><input type="radio" name="${esc(name)}" value="${esc(value)}"${checked ? ' checked' : ''}><span><b>${esc(T(title))}</b><small>✓ ${esc(T(plus))}${minus ? ` · ✗ ${esc(T(minus))}` : ''}</small></span></label>`;
    const advanced = inner => `<details class="mm-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${inner}</details>`;
    const dlg = o => ext.openDialog(o);
    async function multipart(fields, file) {
        const st = A().state || {}, fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => fd.append(k, String(v))); fd.append('csrf', st.csrf || ''); if (file) fd.append('file', file, file.name);
        const r = await fetch('api.php?action=musique_write', {method: 'POST', body: fd, credentials: 'same-origin', headers: {'X-CSRF-Token': st.csrf || '', Accept: 'application/json', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
        const j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
        if (!r.ok || j.error) throw new Error(j.error || T('Envoi impossible'));
        return j;
    }
    const refresh = async () => { await M().reload(); M().draw(); };

    /* ═════════ ＋ Ajouter de la musique ═════════ */
    function addDialog(o = {}) {
        if (roStop()) return;
        dlg({eyebrow: T('🎵 MA MUSIQUE'), title: o.family ? T('Ajouter un enregistrement de la famille') : T('Ajouter de la musique'), submitLabel: T('Ajouter'),
            body: `<div class="mm-choices">${box('src', 'files', 'Des fichiers de cet ordinateur', 'le plus simple, même un seul morceau', 'ils sont recopiés une fois dans l’app', true)}
                ${box('src', 'folder', 'Un dossier de musique', 'rien n’est recopié : les gigaoctets restent où ils sont', 'le dossier doit rester au même endroit', false)}
                ${box('src', 'media', 'Les sons déjà dans les médias de l’app', 'rien n’est recopié', 'seulement les sons déjà rangés dans Médias', false)}</div>
                <div data-mm-srcf="files"><label class="mm-field"><span>${esc(T('Les fichiers (MP3, FLAC, Ogg, Opus, M4A, WAV)'))}</span><input type="file" name="files" multiple accept="audio/*,.mp3,.flac,.ogg,.oga,.opus,.m4a,.aac,.wav"></label></div>
                <div data-mm-srcf="folder" hidden><label class="mm-field"><span>${esc(T('Le chemin du dossier'))}</span><input type="text" name="path" placeholder="~/Musique" autocomplete="off"></label><small class="muted">${esc(T('Les sous-dossiers sont lus aussi. Le dossier est relu quand tu le demandes (↻).'))}</small></div>
                <div data-mm-srcf="media" hidden><p class="muted">${esc(T('Tu choisiras les sons à la fenêtre suivante.'))}</p></div>
                <p class="muted">🌐 ${esc(T('Rien ne part sur Internet : les étiquettes et les pochettes sont lues dans les fichiers, ici.'))}</p>`,
            onOpen: d => d.addEventListener('change', e => { if (e.target.name === 'src') d.querySelectorAll('[data-mm-srcf]').forEach(x => { x.hidden = x.dataset.mmSrcf !== e.target.value; }); }),
            onSubmit: async form => {
                const src = form.querySelector('[name=src]:checked')?.value || 'files';
                let ids = [];
                if (src === 'files') {
                    const files = [...(form.elements.files.files || [])]; if (!files.length) throw new Error(T('Choisis au moins un fichier.'));
                    let n = 0, dup = 0, bad = [];
                    for (const f of files) { try { const j = await multipart({op: 'upload'}, f); if (j.track?.id) ids.push(j.track.id); if (j.dup) dup++; n++; toast(T('Envoi : {n} / {t}', {n, t: files.length})); } catch (e) { bad.push(`${f.name} : ${e.message}`); } }
                    if (bad.length) toast(bad.slice(0, 3).join('\n'), 'error');
                    if (dup) toast(T('{n} déjà dans Ma musique (pas de doublon).', {n: dup}));
                } else if (src === 'folder') {
                    const path = form.elements.path.value.trim(); if (!path) throw new Error(T('Écris le chemin du dossier.'));
                    const j = await post({op: 'folder_add', path}); const s = await post({op: 'folder_scan', id: j.folder.id});
                    toast(T('📁 {n} morceaux trouvés dans « {d} »', {n: s.added, d: j.folder.name}) + (s.left ? ` ${T('(encore {n} : ↻ Relire le dossier)', {n: s.left})}` : ''));
                    A().undoToast?.(T('Dossier ajouté : {d}', {d: j.folder.name}), {undo: async () => { await post({op: 'folder_remove', id: j.folder.id}); await refresh(); }, redo: async () => { await post({op: 'folder_restore', id: j.folder.id}); await refresh(); }});
                } else {
                    const picked = await window.LCNDA_PICKER?.openMediaPicker?.({types: ['audio'], multiple: true, title: T('Les sons à mettre dans Ma musique')});
                    if (!picked?.length) return false;
                    const j = await post({op: 'from_media', media_ids: picked.map(m => m.id)}); ids = j.ids || [];
                }
                if (o.family && ids.length) await post({op: 'flag', ids, flag: 'family', on: true});
                await refresh();
                if (ids.length) A().undoToast?.(T('{n} ajoutés à Ma musique', {n: ids.length}), {undo: async () => { await post({op: 'remove', ids}); await refresh(); }, redo: async () => { await post({op: 'restore', ids}); await refresh(); }});
                if (o.family && ids.length === 1) setTimeout(() => familyDialog(ids[0], true), 200);
            }});
    }

    /* ═════════ ⤒ Importer des listes ═════════ */
    function importDialog() {
        if (roStop()) return;
        let parsed = [];
        dlg({eyebrow: T('🎵 MA MUSIQUE'), title: T('Importer des listes d’une autre application'), wide: true, submitLabel: T('Importer'),
            body: `<p>${esc(T('Exporte tes listes depuis ton ancienne application (fichier M3U, M3U8, PLS, XSPF ou CSV), ou la bibliothèque XML d’un ancien logiciel de musique, puis choisis le fichier ici. Il est lu sur cet ordinateur.'))}</p>
                <label class="mm-field"><span>${esc(T('Le fichier'))}</span><input type="file" name="pl" multiple accept=".m3u,.m3u8,.pls,.xspf,.xml,.csv,.tsv,.txt"></label>
                ${advanced(`<label class="mm-field"><span>${esc(T('Écart permis sur la durée (secondes)'))}</span><input type="number" name="tol" min="0" max="30" value="4"></label><small class="muted">${esc(T('Un morceau est retrouvé par son titre et son artiste (sans les accents, « remastered », « feat. »…), et sa durée à quelques secondes près.'))}</small>`)}
                <div data-mm-imp class="mm-imp"></div>`,
            onOpen: d => {
                const out = d.querySelector('[data-mm-imp]');
                const run = async () => {
                    parsed = []; const files = [...(d.querySelector('[name=pl]').files || [])]; if (!files.length) { out.innerHTML = ''; return; }
                    const tol = Number(d.querySelector('[name=tol]').value) || 4, tracks = L().tracks;
                    for (const f of files) {
                        try {
                            const buf = new Uint8Array(await f.arrayBuffer()), r = C().parsePlaylist(buf, f.name);
                            const lists = r.lists ? r.lists : [r];
                            lists.forEach(l => { const items = C().matchItems(l.items, tracks, {tol}); parsed.push({name: l.name || f.name.replace(/\.[^.]+$/, ''), format: r.format, items, found: items.filter(x => x.track_id).length}); });
                        } catch (e) { out.insertAdjacentHTML('beforeend', UI().notice ? UI().notice('error', `${f.name} : ${e.message}`) : esc(e.message)); }
                    }
                    out.innerHTML = parsed.length ? `<p><b>${esc(plural(parsed.length, 'liste trouvée', 'listes trouvées'))}</b></p><ul class="mm-implist">${parsed.map((p, i) => `<li><label><input type="checkbox" name="pick" value="${i}" checked> <b>${esc(p.name)}</b></label> <small class="muted">${esc(T('{f} retrouvés sur {n}', {f: p.found, n: p.items.length}))}${p.items.length - p.found ? ` · ${esc(T('{m} manquants (gardés avec leur titre)', {m: p.items.length - p.found}))}` : ''}</small></li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucune liste dans ce fichier.'))}`;
                };
                d.addEventListener('change', e => { if (e.target.name === 'pl' || e.target.name === 'tol') run(); });
            },
            onSubmit: async form => {
                const pick = [...form.querySelectorAll('[name=pick]:checked')].map(x => parsed[Number(x.value)]).filter(Boolean);
                if (!pick.length) throw new Error(T('Choisis au moins une liste.'));
                const ids = [];
                for (const p of pick) { const r = await post({op: 'list_save', name: p.name, kind: 'manual', source: p.format, items: p.items.map(x => ({track_id: x.track_id, title: x.title, artist: x.artist, album: x.album, duration: x.duration, path: x.path}))}); ids.push(r.list.id); }
                await refresh();
                A().undoToast?.(T('{n} importées', {n: plural(ids.length, 'liste', 'listes')}), {undo: async () => { for (const id of ids) await post({op: 'list_delete', id}); await refresh(); }});
                M().V.view = 'lists'; M().V.list = ids[0]; M().draw();
            }});
    }

    /* ═════════ ⤓ Exporter ═════════ */
    function itemsOf(list, items) { return items.map(it => { const t = it.track_id ? M().tr(it.track_id) : null; return t ? {title: t.title, artist: t.artist, album: t.album, duration: t.duration, path: t.path || t.file, id: t.id, ext: t.ext} : {title: it.title, artist: it.artist, album: it.album, duration: it.duration, path: it.path}; }); }
    function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
    const safe = s => String(s || 'liste').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 80) || 'liste';
    function exportMenu(btn, list, items) {
        const its = itemsOf(list, items);
        UI().menuAt?.(btn, [
            {icon: '📄', label: T('Fichier M3U'), help: T('lu par presque tous les lecteurs'), run: () => download(`${safe(list.name)}.m3u8`, C().exportM3U(its, list.name), 'audio/x-mpegurl')},
            {icon: '📄', label: T('Fichier XSPF'), help: T('liste ouverte, en XML'), run: () => download(`${safe(list.name)}.xspf`, C().exportXSPF(its, list.name), 'application/xspf+xml')},
            {icon: '🔑', label: T('Copier sur une clé (ZIP avec les fichiers)'), help: T('les morceaux et la liste, prêts à copier'), disabled: RO(), run: () => zipList(list, its)}], {title: T('Exporter « {n} »', {n: list.name})});
    }
    function zipLib() {
        if (window.zip?.ZipWriter) return Promise.resolve(window.zip);
        return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'assets/vendor/zipjs/zip-full.min.js'; s.onload = () => (window.zip?.ZipWriter ? ok(window.zip) : ko(new Error(T('Le ZIP n’a pas pu se préparer.')))); s.onerror = () => ko(new Error(T('Le ZIP n’a pas pu se préparer.'))); document.head.appendChild(s); });
    }
    async function zipList(list, its) {
        const have = its.filter(x => x.id); if (!have.length) return toast(T('Aucun morceau de cette liste n’est dans Ma musique.'), 'error');
        try {
            const z = await zipLib(); z.configure({useWebWorkers: false});
            const w = new z.ZipWriter(new z.BlobWriter('application/zip')), names = [];
            let n = 0;
            for (const it of have) {
                const r = await fetch(P().urlOf(it), {credentials: 'same-origin'}); if (!r.ok) continue;
                const nm = C().zipName(n, it, it.ext || 'mp3'); names.push({...it, path: nm});
                await w.add(nm, new z.BlobReader(await r.blob()), {level: 0}); n++; toast(T('Préparation de la clé : {n} / {t}', {n, t: have.length}));
            }
            await w.add(`${safe(list.name)}.m3u8`, new z.TextReader(C().exportM3U(names, list.name)));
            const blob = await w.close();
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${safe(list.name)}.zip`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
            toast(T('🔑 ZIP prêt : décompresse-le sur la clé. {n} morceaux.', {n}));
        } catch (e) { toast(e.message, 'error'); }
    }

    /* ═════════ 📃 les listes ═════════ */
    const FT = () => window.LCNDA_SIDE_FOLDERS?.tree;
    function treeData() { const l = L(); return FT() ? FT().clean({folders: l.list_folders || [], of: Object.fromEntries((l.lists || []).filter(x => x.folder).map(x => [String(x.id), x.folder]))}) : {folders: [], of: {}}; }
    let listCache = {id: 0, data: null};
    function listsHtml(V) {
        const l = L(), d = treeData(), ro = RO();
        const listBtn = x => `<li><button type="button" class="mm-listb${V.list === x.id ? ' is-active' : ''}" data-mm-list="${x.id}">${x.kind === 'smart' ? '⚙️' : x.icon || '📃'} ${esc(x.name)} <small class="muted">${x.kind === 'smart' ? esc(T('automatique')) : x.n}${x.missing ? ` · ${esc(T('{m} manquants', {m: x.missing}))}` : ''}</small></button></li>`;
        const walk = parent => (FT() ? FT().childrenOf(d, parent) : []).map(f => `<li class="mm-folder"><details open><summary>📁 ${esc(f.name)}${ro ? '' : ` <button type="button" class="mm-mini-b" data-mm-fmenu="${esc(f.id)}" aria-label="${esc(T('Actions du dossier {n}', {n: f.name}))}">⋯</button>`}</summary><ul>${walk(f.id)}${(l.lists || []).filter(x => d.of[String(x.id)] === f.id).map(listBtn).join('')}</ul></details></li>`).join('');
        const top = (l.lists || []).filter(x => !d.of[String(x.id)]);
        const tree = `<ul class="mm-tree">${walk(null)}${top.map(listBtn).join('')}</ul>`;
        const acts = ro ? '' : `<div class="mm-acts"><button type="button" class="button small" data-mm-act="newlist">＋ ${esc(T('Nouvelle liste'))}</button><button type="button" class="button small secondary" data-mm-act="newsmart">⚙️ ${esc(T('Liste automatique…'))}</button><button type="button" class="button small secondary" data-mm-act="newfolder">📁 ${esc(T('Dossier'))}</button><button type="button" class="button small secondary" data-mm-act="import">⤒ ${esc(T('Importer'))}</button></div>`;
        let detail = `<p class="muted">${esc(T('Choisis une liste.'))}</p>`;
        const cur = (l.lists || []).find(x => x.id === V.list);
        if (cur) {
            if (listCache.id !== cur.id || !listCache.data) { listCache = {id: cur.id, data: null}; A().api('musique', {op: 'list', id: cur.id}).then(r => { listCache = {id: cur.id, data: r}; if (M().V.view === 'lists' && M().V.list === cur.id) M().redrawContent(); }).catch(e => toast(e.message, 'error')); detail = UI().spinner ? UI().spinner(T('Lecture…')) : ''; }
            else detail = listDetail(cur, listCache.data);
        }
        return `<section class="mm-sec"><header class="mm-sech"><h3>📃 ${esc(T('Listes'))}</h3></header>${acts}<div class="mm-lists"><div class="mm-listtree">${(l.lists || []).length || (l.list_folders || []).length ? tree : `${window.LCNDA_APP.empty(T('Aucune liste pour l’instant.'))}`}</div><div class="mm-listdetail">${detail}</div></div></section>`;
    }
    function smartTracks(list) { const l = L(); return C().smartList(l.tracks.filter(t => !t.missing), list.rules || {}, {links: l.linksOf}); }
    function listDetail(list, data) {
        const ro = RO(), smart = list.kind === 'smart';
        const items = smart ? smartTracks(list).map(t => ({track_id: t.id})) : data.items;
        const tracks = items.map(it => (it.track_id ? M().tr(it.track_id) : null));
        M().V.cur = tracks.filter(Boolean);
        const head = `<header class="mm-sech"><h4>${smart ? '⚙️' : '📃'} ${esc(list.name)}</h4><span class="spacer"></span><button type="button" class="button small" data-mm-act="lplay"${M().V.cur.length ? '' : ' disabled'}>▶ ${esc(T('Lire'))}</button><button type="button" class="button small secondary" data-mm-act="lshuffle"${M().V.cur.length ? '' : ' disabled'}>🔀</button><button type="button" class="button small secondary" data-mm-act="lexport">⤓ ${esc(T('Exporter'))}</button>${ro ? '' : `<button type="button" class="button small secondary" data-mm-act="lmenu" aria-label="${esc(T('Plus d’actions pour la liste'))}">⋯</button>`}</header>`;
        const rules = smart ? `<p class="muted">${esc(rulesText(list.rules))}</p>` : '';
        if (!items.length) return head + rules + `<p class="muted">${esc(smart ? T('Aucun morceau ne suit ces règles.') : T('Liste vide : ajoute des morceaux depuis Morceaux, Albums… (⋯ › Ajouter à une liste).'))}</p>`;
        return head + rules + `<ol class="mm-litems" data-mm-litems>${items.map((it, i) => { const t = tracks[i]; return `<li${smart || ro ? '' : ' draggable="true"'} data-mm-li="${i}" class="${t ? '' : 'is-missing'}">${smart || ro ? '' : '<span class="mm-grip" aria-hidden="true">⠿</span>'}${t ? `<button type="button" class="link-button" data-mm-lplay="${M().V.cur.indexOf(t)}">${esc(M().name(t))}</button> <small class="muted">${esc(t.artist)}</small>` : `<span>${esc(it.title || T('Sans titre'))}</span> <small class="muted">${esc(it.artist)}</small> <small class="mm-miss">${esc(T('manquant'))}</small>`}<span class="spacer"></span>${smart || ro ? '' : `<button type="button" class="mm-mini-b" data-mm-lup="${i}" aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="mm-mini-b" data-mm-ldown="${i}" aria-label="${esc(T('Descendre'))}">↓</button><button type="button" class="mm-mini-b" data-mm-ldel="${i}" aria-label="${esc(T('Retirer de la liste'))}">✕</button>`}</li>`; }).join('')}</ol>`;
    }
    const FLAB = {title: 'le titre', artist: 'l’artiste', album: 'l’album', genre: 'le genre', year: 'l’année', linked: 'lié à un ancêtre', person: 'lié à cette personne', fav: 'favori', plays: 'nombre d’écoutes', never: 'jamais écouté', added: 'ajouté depuis (jours)', family: 'enregistrement de la famille', duration: 'durée (minutes)', lastPlayed: 'écouté depuis (jours)'};
    function rulesText(r) {
        if (!r?.conds?.length) return T('Tous les morceaux.');
        const op = {contains: 'contient', is: 'est', not: 'ne contient pas', starts: 'commence par', before: 'avant', after: 'après', between: 'entre', lt: 'moins de', gt: 'plus de'};
        return (r.all === false ? T('Au moins une règle :') : T('Toutes les règles :')) + ' ' + r.conds.map(c => `${T(FLAB[c.f] || c.f)}${c.op && op[c.op] ? ` ${T(op[c.op])}` : ''}${c.f === 'person' ? ` ${M().pname(c.v) || ''}` : c.v !== '' && c.v != null && !['linked', 'fav', 'never', 'family'].includes(c.f) ? ` ${c.v}${c.f === 'year' && c.op === 'between' ? `–${c.v2}` : ''}` : ''}`).join(' · ');
    }
    async function saveItems(list, items, msg, old) {
        await post({op: 'list_items', id: list.id, items}); listCache = {id: 0, data: null}; await refresh();
        if (msg) A().undoToast?.(msg, {undo: async () => { await post({op: 'list_items', id: list.id, items: old}); listCache = {id: 0, data: null}; await refresh(); }});
    }
    const rawItems = data => data.items.map(it => ({track_id: it.track_id, title: it.title, artist: it.artist, album: it.album, duration: it.duration, path: it.path}));
    async function addToList(ids) {
        if (roStop()) return;
        const lists = (L().lists || []).filter(x => x.kind !== 'smart');
        const add = async list => {
            const data = await A().api('musique', {op: 'list', id: list.id}); const old = rawItems(data);
            const items = [...old, ...ids.map(id => { const t = M().tr(id); return {track_id: id, title: t?.title, artist: t?.artist, album: t?.album, duration: t?.duration}; })];
            await saveItems(list, items, T('{n} ajoutés à « {l} »', {n: ids.length, l: list.name}), old);
        };
        const items = lists.slice(0, 30).map(l => ({icon: '📃', label: l.name, run: () => add(l).catch(e => toast(e.message, 'error'))}));
        items.push('-', {icon: '＋', label: T('Nouvelle liste…'), run: async () => { const n = await A().askText?.({title: T('Nouvelle liste'), value: T('Ma liste'), okLabel: T('Créer')}); if (!n) return; const r = await post({op: 'list_save', name: n, kind: 'manual'}); await add(r.list); }});
        UI().menuAt?.(document.activeElement instanceof Element ? document.activeElement : null, items, {title: T('Ajouter à une liste')});
    }
    function smartDialog(list = null) {
        if (roStop()) return;
        const r = list?.rules || {all: true, conds: [{f: 'linked', op: '', v: true}], order: 'random', limit: 0};
        const fieldOpts = v => Object.entries(FLAB).map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
        const opOpts = (f, v) => { const o = ['title', 'artist', 'album', 'genre'].includes(f) ? [['contains', 'contient'], ['is', 'est'], ['starts', 'commence par'], ['not', 'ne contient pas']] : f === 'year' ? [['between', 'entre'], ['before', 'avant'], ['after', 'après'], ['is', 'est']] : ['plays', 'duration'].includes(f) ? [['gt', 'plus de'], ['lt', 'moins de']] : f === 'lastPlayed' ? [['', 'moins de'], ['not', 'plus de']] : []; return o.map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}>${esc(T(l))}</option>`).join(''); };
        const valField = c => c.f === 'person' ? `<button type="button" class="button small secondary" data-mm-rperson>${esc(M().pname(c.v) || T('Choisir…'))}</button><input type="hidden" name="v" value="${esc(c.v || '')}">` : ['linked', 'fav', 'never', 'family'].includes(c.f) ? `<select name="v"><option value="yes"${c.v === false || c.v === 'no' ? '' : ' selected'}>${esc(T('oui'))}</option><option value="no"${c.v === false || c.v === 'no' ? ' selected' : ''}>${esc(T('non'))}</option></select>` : `<input name="v" value="${esc(c.v ?? '')}" ${['year', 'plays', 'added', 'duration', 'lastPlayed'].includes(c.f) ? 'type="number" inputmode="numeric"' : 'type="text"'} aria-label="${esc(T('Valeur'))}">${c.f === 'year' ? `<input name="v2" type="number" value="${esc(c.v2 ?? '')}" aria-label="${esc(T('jusqu’à'))}">` : ''}`;
        const row = c => `<div class="mm-rule" data-mm-rule><select name="f" aria-label="${esc(T('Champ'))}">${fieldOpts(c.f)}</select>${opOpts(c.f, c.op) ? `<select name="op" aria-label="${esc(T('Comparaison'))}">${opOpts(c.f, c.op)}</select>` : '<input type="hidden" name="op" value="">'}<span class="mm-rv">${valField(c)}</span><button type="button" class="mm-mini-b" data-mm-rdel aria-label="${esc(T('Retirer la règle'))}">✕</button></div>`;
        dlg({eyebrow: T('🎵 MA MUSIQUE'), title: list ? T('Liste automatique : {n}', {n: list.name}) : T('Nouvelle liste automatique'), wide: true,
            body: `<label class="mm-field"><span>${esc(T('Nom'))}</span><input name="name" value="${esc(list?.name || T('Les chansons de mes ancêtres'))}" required></label>
                <div class="mm-choices">${box('all', '1', 'Toutes les règles', 'une liste précise', 'moins de morceaux', r.all !== false)}${box('all', '0', 'Au moins une règle', 'plus de morceaux', 'moins précise', r.all === false)}</div>
                <div data-mm-rules>${(r.conds || []).map(row).join('')}</div><p><button type="button" class="button small secondary" data-mm-radd>＋ ${esc(T('Une règle'))}</button></p>
                ${advanced(`<label class="mm-field"><span>${esc(T('Ordre'))}</span><select name="order">${[['random', 'au hasard'], ['artist', 'par artiste'], ['year', 'par année'], ['added', 'derniers ajoutés'], ['plays', 'les plus écoutés'], ['title', 'par titre']].map(([k, l]) => `<option value="${k}"${r.order === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label><label class="mm-field"><span>${esc(T('Au plus (0 = sans limite)'))}</span><input type="number" name="limit" min="0" max="5000" value="${Number(r.limit) || 0}"></label>`)}
                <p class="muted" data-mm-rcount></p>`,
            onOpen: d => {
                const read = () => ({all: d.querySelector('[name=all]:checked')?.value !== '0', order: d.querySelector('[name=order]').value, limit: Number(d.querySelector('[name=limit]').value) || 0,
                    conds: [...d.querySelectorAll('[data-mm-rule]')].map(x => { const f = x.querySelector('[name=f]').value, v = x.querySelector('[name=v]')?.value ?? ''; return {f, op: x.querySelector('[name=op]')?.value || '', v: ['linked', 'fav', 'never', 'family'].includes(f) ? v !== 'no' : v, v2: x.querySelector('[name=v2]')?.value || ''}; })});
                const count = () => { const n = C().smartList(L().tracks.filter(t => !t.missing), read(), {links: L().linksOf}).length; d.querySelector('[data-mm-rcount]').textContent = T('{n} pour l’instant.', {n: plural(n, 'morceau', 'morceaux')}); };
                d._read = read; count();
                d.addEventListener('change', e => { const rw = e.target.closest('[data-mm-rule]'); if (rw && e.target.name === 'f') rw.outerHTML = row({f: e.target.value, op: '', v: ''}); count(); });
                d.addEventListener('input', count);
                d.addEventListener('click', async e => {
                    if (e.target.closest('[data-mm-radd]')) { d.querySelector('[data-mm-rules]').insertAdjacentHTML('beforeend', row({f: 'genre', op: 'contains', v: ''})); count(); }
                    const del = e.target.closest('[data-mm-rdel]'); if (del) { del.closest('[data-mm-rule]').remove(); count(); }
                    const pb = e.target.closest('[data-mm-rperson]'); if (pb) { const p = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', title: T('Quelle personne ?')}); if (p?.id) { pb.nextElementSibling.value = p.id; pb.textContent = p.title || p.name || M().pname(p.id) || `${p.id}`; count(); } }
                });
            },
            onSubmit: async form => {
                const rules = form.closest('dialog')._read();
                const res = await post({op: 'list_save', id: list?.id || 0, name: form.elements.name.value, kind: 'smart', rules, folder: list?.folder || ''});
                await refresh(); M().V.view = 'lists'; M().V.list = res.list.id; listCache = {id: 0, data: null}; M().draw();
                if (!list) A().undoToast?.(T('Liste automatique créée'), {undo: async () => { await post({op: 'list_delete', id: res.list.id}); await refresh(); }});
            }});
    }
    async function saveFolders(d, msg, old) {
        const body = {op: 'list_folders', folders: d.folders, of: Object.fromEntries((L().lists || []).map(x => [x.id, d.of[String(x.id)] || '']))};
        await post(body); await refresh();
        if (msg && old) A().undoToast?.(msg, {undo: async () => { await post({op: 'list_folders', folders: old.folders, of: Object.fromEntries((L().lists || []).map(x => [x.id, old.of[String(x.id)] || '']))}); await refresh(); }});
    }
    async function listMenu(btn, list) {
        const d = treeData(), F = FT();
        const items = [
            {icon: '✏️', label: T('Renommer…'), run: async () => { const n = await A().askText?.({title: T('Renommer la liste'), value: list.name, okLabel: T('Renommer')}); if (!n || n === list.name) return; const old = list.name; await post({op: 'list_save', ...list, rules: list.rules, name: n}); await refresh(); A().undoToast?.(T('Liste renommée'), {undo: async () => { await post({op: 'list_save', ...list, name: old}); await refresh(); }}); }},
            ...(list.kind === 'smart' ? [{icon: '⚙️', label: T('Modifier les règles…'), run: () => smartDialog(list)}] : []),
            {icon: '📁', label: T('Ranger dans un dossier…'), run: () => UI().menuAt?.(btn, [{icon: '🗂', label: T('Sans dossier'), run: () => { const old = JSON.parse(JSON.stringify(d)); delete d.of[String(list.id)]; saveFolders(d, T('Liste rangée'), old); }}, ...(F ? d.folders.map(f => ({icon: '📁', label: F.pathOf(d, f.id).map(x => F.folderById(d, x)?.name).join(' › '), run: () => { const old = JSON.parse(JSON.stringify(d)); d.of[String(list.id)] = f.id; saveFolders(d, T('Liste rangée'), old); }})) : [])], {title: T('Ranger dans')})},
            '-', {icon: '🗑', label: T('Supprimer la liste'), danger: true, run: async () => { const full = await post({op: 'list_delete', id: list.id}); M().V.list = 0; await refresh(); A().undoToast?.(T('Liste « {n} » supprimée', {n: list.name}), {undo: async () => { const r = await post({op: 'list_save', name: full.list.name, kind: full.list.kind, rules: full.list.rules, folder: full.list.folder, icon: full.list.icon, source: full.list.source, items: full.items.map(it => ({track_id: it.track_id, title: it.title, artist: it.artist, album: it.album, duration: it.duration, path: it.path}))}); M().V.list = r.list.id; await refresh(); }}); }}];
        UI().menuAt?.(btn, items, {title: list.name});
    }
    function folderMenu(btn, fid) {
        const d = treeData(), F = FT(), f = F?.folderById(d, fid); if (!f) return;
        UI().menuAt?.(btn, [
            {icon: '✏️', label: T('Renommer…'), run: async () => { const n = await A().askText?.({title: T('Renommer le dossier'), value: f.name, okLabel: T('Renommer')}); if (!n) return; const old = JSON.parse(JSON.stringify(d)); f.name = F.cleanName(n); saveFolders(d, T('Dossier renommé'), old); }},
            {icon: '📁', label: T('Nouveau sous-dossier…'), run: async () => { const n = await A().askText?.({title: T('Nouveau dossier'), value: T('Dossier'), okLabel: T('Créer')}); if (!n) return; const err = F.moveFolderError({...d, folders: [...d.folders, {id: 'f_tmp', name: n, parent: null}]}, 'f_tmp', fid); if (err) return toast(T(err), 'error'); const old = JSON.parse(JSON.stringify(d)); d.folders.push({id: F.newId(), name: F.cleanName(n), parent: fid}); saveFolders(d, T('Dossier créé'), old); }},
            {icon: '🎨', label: T('Couleur…'), run: () => UI().openColorBox?.(btn, {get: () => f.color || '#055dff', set: c => { const old = JSON.parse(JSON.stringify(d)); f.color = c; saveFolders(d, T('Couleur du dossier changée'), old); }, allowNone: true})},
            '-', {icon: '🗑', label: T('Supprimer le dossier (les listes restent)'), danger: true, run: () => { const old = JSON.parse(JSON.stringify(d)); F.removeFolder(d, fid); saveFolders(d, T('Dossier supprimé'), old); }}], {title: f.name});
    }

    /* ═════════ ✏️ corriger les étiquettes ═════════ */
    function editDialog(ids) {
        if (roStop() || !ids.length) return;
        const ts = ids.map(M().tr).filter(Boolean), one = ts.length === 1 ? ts[0] : null;
        const same = k => { const v = ts.map(t => t[k] ?? ''); return v.every(x => x === v[0]) ? v[0] : null; };
        const F = [['title', 'Titre'], ['artist', 'Artiste'], ['album', 'Album'], ['album_artist', 'Artiste de l’album'], ['genre', T('Genre', {ctx: 'oeuvre'})], ['year', 'Année'], ['track_no', 'Numéro de piste', 'track'], ['disc_no', 'Disque', 'disc']];
        const canW = ts.filter(writable);
        dlg({eyebrow: T('🎵 MA MUSIQUE'), title: one ? T('Corriger : {t}', {t: M().name(one)}) : T('Corriger {n} morceaux', {n: ts.length}),
            body: `<p class="muted">${esc(T('La correction est rangée dans l’app : le fichier n’est pas touché.'))}</p><div class="mm-form">${F.map(([k, l, alias]) => { const v = same(alias || k); return `<label class="mm-field"><span>${esc(T(l))}</span><input name="${k}" ${['year', 'track_no', 'disc_no'].includes(k) ? 'type="number" min="0" max="9999"' : 'type="text"'} value="${esc(v ?? '')}"${v === null ? ` placeholder="${esc(T('— plusieurs valeurs : laisser vide pour ne pas changer —'))}"` : ''}></label>`; }).join('')}
                <label class="mm-field"><span>${esc(T('Pochette (image)'))}</span><input type="file" name="cover" accept="image/jpeg,image/png,image/webp"></label></div>
                ${advanced(canW.length ? `<label class="mm-check"><input type="checkbox" name="write"> ${esc(canW.length === 1 ? T('✍️ Écrire aussi dans le fichier') : T('✍️ Écrire aussi dans les fichiers ({n})', {n: canW.length}))}</label><small class="muted">${esc(T(WHY))}</small>` : `<p class="muted">${esc(T('Écrire dans le fichier : seulement pour un morceau d’un dossier de musique suivi (MP3, FLAC, Ogg, Opus, M4A, WAV). Ici, la correction reste dans l’app.'))}</p>`)}`,
            onSubmit: async form => {
                const patch = {};
                F.forEach(([k]) => { const el = form.elements[k], v = el.value.trim(); if (v !== '' || (ts.length === 1 && v !== String(same(k === 'track_no' ? 'track' : k === 'disc_no' ? 'disc' : k) ?? ''))) patch[k] = v; });
                const cf = form.elements.cover.files?.[0];
                if (cf) { if (cf.size > 8 * 1048576) throw new Error(T('Image trop lourde (8 Mo au plus).')); patch.cover = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(cf); }); }
                if (!Object.keys(patch).length) return;
                const res = await post({op: 'edit', ids, patch});
                const undoEdit = async () => { for (const p of res.prev) await post({op: 'edit', ids: [p.id], patch: p.patch, edited: p.edited}); };
                await refresh();
                if (form.elements.write?.checked) { setTimeout(() => writeDialog(canW.map(t => t.id), {undoEdit}), 0); return; }
                A().undoToast?.(T('Étiquettes corrigées (dans l’app)'), {undo: async () => { await undoEdit(); await refresh(); }});
            }});
    }

    /* ═════════ ✍️ écrire les étiquettes dans les fichiers : la liste d'abord, puis l'avancée, un seul ↶ pour tous ═════════ */
    const WEXT = ['mp3', 'flac', 'ogg', 'oga', 'opus', 'm4a', 'mp4', 'wav'];
    const WHY = 'Les étiquettes de l’app sont écrites dans le fichier ; le son n’est pas touché (vérifié avant de remplacer le fichier). L’original exact est gardé (↶ Annuler).';
    const writable = t => t && t.src === 'folder' && WEXT.includes(String(t.ext || '').toLowerCase()) && !t.missing;
    function writeDialog(ids, o = {}) {
        if (roStop() || !ids.length) return;
        let ok = [], ran = false;
        const editToast = () => A().undoToast?.(T('Étiquettes corrigées (dans l’app)'), {undo: async () => { await o.undoEdit(); await refresh(); }});
        dlg({eyebrow: T('🎵 MA MUSIQUE'), title: T('✍️ Écrire les étiquettes dans les fichiers'), submitLabel: T('✍️ Écrire'), wide: true,
            body: `<p class="muted">${esc(T(WHY))}</p><div class="mm-wlist" data-mm-wlist aria-live="polite"><p class="muted">${window.LCNDA_UI.spinner(T('Vérification des fichiers…'), {inline: true})}</p></div><div class="mm-wprog" data-mm-wprog hidden><progress max="1" value="0"></progress> <span></span></div>`,
            onOpen: async d => {
                // fermée sans rien écrire, après « Corriger » : le ↶ de la correction reste proposé
                d.addEventListener('close', () => { if (!ran && o.undoEdit) editToast(); });
                const btn = d.querySelector('[type=submit]'); if (btn) btn.disabled = true;
                let r; try { r = await post({op: 'write_check', ids}); } catch (e) { d.querySelector('[data-mm-wlist]').innerHTML = `<p class="mm-wno">${esc(e.message)}</p>`; return; }
                ok = r.items.filter(x => x.ok).map(x => x.id);
                const no = r.items.filter(x => !x.ok);
                const row = x => { const t = M().tr(x.id); return `<li class="${x.ok ? 'mm-wok' : 'mm-wno'}" data-mm-wid="${x.id}"><span class="mm-wst">${x.ok ? '✓' : '✗'}</span> <b>${esc(t ? M().name(t) : x.file)}</b>${x.fmt ? ` <small class="muted">${esc(x.fmt.toUpperCase())}</small>` : ''}${x.ok ? '' : `<small>${esc(x.reason)}</small>`}</li>`; };
                d.querySelector('[data-mm-wlist]').innerHTML = `<p><b>${esc(ok.length === 1 ? T('1 fichier sera modifié') : T('{n} fichiers seront modifiés', {n: ok.length}))}</b>${no.length ? ` · ${esc(no.length === 1 ? T('1 laissé tel quel') : T('{n} laissés tels quels', {n: no.length}))}` : ''}</p><ul class="mm-wul">${r.items.filter(x => x.ok).concat(no).map(row).join('')}</ul>`;
                if (btn) { btn.disabled = !ok.length; btn.textContent = ok.length ? (ok.length === 1 ? T('✍️ Écrire dans 1 fichier') : T('✍️ Écrire dans {n} fichiers', {n: ok.length})) : T('✍️ Écrire'); }
            },
            onSubmit: async form => {
                if (!ok.length) return false;
                const list = ok; ok = []; ran = true; // une seule fois
                const d = form.closest('dialog'), pr = d.querySelector('[data-mm-wprog]'), bar = pr.querySelector('progress'), lab = pr.querySelector('span');
                /** des refus pendant l'écriture : la fenêtre reste ouverte pour les lire, avec « Fermer » seul */
                const stay = text => { lab.textContent = text; const sb = form.querySelector('[type=submit]'); if (sb) sb.hidden = true; form.querySelectorAll('.modal-actions [data-h-close]').forEach(b => { b.textContent = T('Fermer'); }); return false; };
                pr.hidden = false; bar.max = list.length; form.querySelectorAll('button').forEach(b => { if (!b.hasAttribute('data-h-close')) b.disabled = true; });
                const done = [], errs = [];
                for (const [i, id] of list.entries()) {
                    const li = d.querySelector(`[data-mm-wid="${id}"]`), t = M().tr(id);
                    lab.textContent = T('{i} sur {n} : {t}', {i: i + 1, n: list.length, t: t ? M().name(t) : ''});
                    if (li) li.querySelector('.mm-wst').textContent = '⏳';
                    try { await post({op: 'write_tags', id}); done.push(id); if (li) li.querySelector('.mm-wst').textContent = '✅'; }
                    catch (e) { errs.push(e.message); if (li) { li.className = 'mm-wno'; li.querySelector('.mm-wst').textContent = '✗'; li.insertAdjacentHTML('beforeend', `<small>${esc(e.message)}</small>`); } }
                    bar.value = i + 1;
                }
                await refresh();
                if (errs.length && !done.length) { if (o.undoEdit) editToast(); return stay(T('Aucun fichier modifié.')); }
                const msg = (done.length === 1 ? T('Étiquettes écrites dans 1 fichier') : T('Étiquettes écrites dans {n} fichiers', {n: done.length})) + (errs.length ? ' · ' + (errs.length === 1 ? T('1 laissé tel quel') : T('{n} laissés tels quels', {n: errs.length})) : '');
                A().undoToast?.(msg, {undo: async () => {
                    try { const u = await post({op: 'write_tags_undo', ids: done}); if (u.errors?.length) toast(u.errors[0].error, 'error'); } catch (e) { toast(e.message, 'error'); }
                    if (o.undoEdit) await o.undoEdit();
                    await refresh();
                }});
                if (errs.length) return stay(msg);
            }});
    }
    function lyricsDialog(id) {
        if (roStop()) return; const t = M().tr(id); if (!t) return;
        A().api('musique', {op: 'lyrics', id}).then(d => dlg({eyebrow: T('🎵 MA MUSIQUE'), title: T('Paroles : {t}', {t: M().name(t)}), wide: true,
            body: `<p class="muted">${esc(T('Écris ou colle les paroles. Avec des repères [mm:ss.cc] en début de ligne, elles défilent avec la musique. Rien n’est cherché en ligne.'))}</p>${d.lrc ? `<p class="muted">📄 ${esc(T('Un fichier .lrc est rangé à côté du morceau : il passe avant ces paroles.'))}</p>` : ''}<textarea name="lyrics" rows="14" class="mm-ta">${esc(d.text || '')}</textarea>`,
            onSubmit: async form => { const old = d.text || ''; await post({op: 'edit', ids: [id], patch: {lyrics: form.elements.lyrics.value}}); P().lyricsReload(); A().undoToast?.(T('Paroles enregistrées'), {undo: async () => { await post({op: 'edit', ids: [id], patch: {lyrics: old}}); P().lyricsReload(); }}); }})).catch(e => toast(e.message, 'error'));
    }

    /* ═════════ 🌳 lier à un ancêtre ═════════ */
    function linkDialog(o = {}) {
        if (roStop()) return;
        const persons = o.personId ? [{id: o.personId, name: o.personName || M().pname(o.personId) || T('cette personne')}] : [];
        const tracks = (o.trackIds || []).slice();
        const R = C().REASONS;
        const draw = d => {
            d.querySelector('[data-mm-lp]').innerHTML = persons.length ? persons.map((p, i) => `<span class="mm-chip">👤 ${esc(p.name)} <button type="button" class="mm-mini-b" data-mm-lpdel="${i}" aria-label="${esc(T('Retirer'))}">✕</button></span>`).join('') : `<span class="muted">${esc(T('Personne pour l’instant.'))}</span>`;
            d.querySelector('[data-mm-lt]').innerHTML = tracks.length ? tracks.map((id, i) => `<span class="mm-chip">🎵 ${esc(M().name(M().tr(id)))} <button type="button" class="mm-mini-b" data-mm-ltdel="${i}" aria-label="${esc(T('Retirer'))}">✕</button></span>`).join('') : `<span class="muted">${esc(T('Aucun morceau pour l’instant.'))}</span>`;
        };
        dlg({eyebrow: T('🎵 MA MUSIQUE'), title: T('Lier une musique à un ancêtre'), wide: true, submitLabel: T('Lier'),
            body: `<div class="mm-field"><span>${esc(T('Qui ?'))}</span><div class="mm-chips" data-mm-lp></div><button type="button" class="button small secondary" data-mm-lpadd>👤 ${esc(T('Choisir une personne…'))}</button></div>
                <div class="mm-field"><span>${esc(T('Quels morceaux ?'))}</span><div class="mm-chips" data-mm-lt></div><input type="search" data-mm-ltq placeholder="${esc(T('Chercher un morceau à ajouter…'))}" aria-label="${esc(T('Chercher un morceau'))}"><div class="mm-lthits" data-mm-lthits></div></div>
                <fieldset class="mm-choices"><legend>${esc(T('Pourquoi ce lien ?'))}</legend>${R.map((r, i) => `<label class="mm-choice"><input type="radio" name="reason" value="${r[0]}"${i === 0 ? ' checked' : ''}><span><b>${r[1]} ${esc(T(r[2]))}</b></span></label>`).join('')}</fieldset>
                <label class="mm-field"><span>${esc(T('Une note (facultatif)'))}</span><input name="note" maxlength="1000" placeholder="${esc(T('Par exemple : au bal du village, chaque été'))}"></label>
                ${advanced(`<label class="mm-field"><span>${esc(T('Une année (pour la radio : « … en 1925 »)'))}</span><input type="number" name="year" min="0" max="2999"></label>`)}
                <p class="muted">🔒 ${esc(T('Le lien avec une personne vivante reste privé : jamais montré en consultation ni aux invités.'))}</p>`,
            onOpen: d => {
                draw(d);
                d.addEventListener('click', async e => {
                    if (e.target.closest('[data-mm-lpadd]')) { const ps = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', multiple: true, title: T('Lier à qui ?')}); (Array.isArray(ps) ? ps : ps ? [ps] : []).forEach(p => { if (p?.id && !persons.some(x => x.id === Number(p.id))) persons.push({id: Number(p.id), name: p.title || p.name || M().pname(p.id) || T('Personne choisie')}); }); draw(d); }
                    const pd = e.target.closest('[data-mm-lpdel]'); if (pd) { persons.splice(Number(pd.dataset.mmLpdel), 1); draw(d); }
                    const td = e.target.closest('[data-mm-ltdel]'); if (td) { tracks.splice(Number(td.dataset.mmLtdel), 1); draw(d); }
                    const th = e.target.closest('[data-mm-ltadd]'); if (th) { const id = Number(th.dataset.mmLtadd); if (!tracks.includes(id)) tracks.push(id); draw(d); }
                });
                d.addEventListener('input', e => { if (!e.target.matches('[data-mm-ltq]')) return; const q = M().fold(e.target.value).trim(); const hits = q.length < 2 ? [] : L().tracks.filter(t => M().fold(`${t.title} ${t.artist} ${t.album}`).includes(q)).slice(0, 8); d.querySelector('[data-mm-lthits]').innerHTML = hits.map(t => `<button type="button" class="link-button" data-mm-ltadd="${t.id}">＋ ${esc(M().name(t))} <small class="muted">${esc(t.artist)}</small></button>`).join(''); });
            },
            onSubmit: async form => {
                if (!persons.length) throw new Error(T('Choisis au moins une personne.'));
                if (!tracks.length) throw new Error(T('Choisis au moins un morceau.'));
                const r = await post({op: 'link', track_ids: tracks, person_ids: persons.map(p => p.id), reason: form.querySelector('[name=reason]:checked')?.value || 'other', note: form.elements.note.value, year: Number(form.elements.year.value) || 0});
                await refresh();
                A().undoToast?.(T('🌳 {n} créés', {n: plural(r.ids.length, 'lien', 'liens')}), {undo: async () => { await post({op: 'unlink', ids: r.ids}); await refresh(); }});
                A().rerenderPerson?.();
            }});
    }
    async function unlink(ids, msg) {
        const r = await post({op: 'unlink', ids}); await refresh();
        A().undoToast?.(msg || T('Lien retiré'), {undo: async () => { await post({op: 'relink', rows: r.rows}); await refresh(); }});
    }
    /* 🎙️ un enregistrement de la famille : qui joue ou chante */
    function familyDialog(id, isNew = false) {
        if (roStop()) return; const t = M().tr(id); if (!t) return;
        if (t.family && !isNew) { M().setFlag([id], 'family', false).then(() => A().undoToast?.(T('Ce n’est plus un enregistrement de la famille'), {undo: () => M().setFlag([id], 'family', true)})); return; }
        const who = [];
        dlg({eyebrow: T('🎵 MA MUSIQUE'), title: T('Un enregistrement de la famille'), submitLabel: T('Enregistrer'),
            body: `<p><b>${esc(M().name(t))}</b></p><div class="mm-field"><span>${esc(T('Qui joue ou chante ?'))}</span><div class="mm-chips" data-mm-fw></div><button type="button" class="button small secondary" data-mm-fwadd>👤 ${esc(T('Choisir…'))}</button></div>
                <div class="mm-choices">${box('role', 'sung', 'Chante', 'la voix d’un proche', '', true)}${box('role', 'played', 'Joue', 'un instrument', '', false)}</div>
                <label class="mm-field"><span>${esc(T('Une note (où, quand, à quelle occasion)'))}</span><input name="note" maxlength="500" value="${esc(t.family_note || '')}"></label>`,
            onOpen: d => d.addEventListener('click', async e => { if (!e.target.closest('[data-mm-fwadd]')) return; const ps = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', multiple: true, title: T('Qui joue ou chante ?')}); (Array.isArray(ps) ? ps : ps ? [ps] : []).forEach(p => { if (p?.id && !who.some(x => x.id === Number(p.id))) who.push({id: Number(p.id), name: p.title || p.name || ''}); }); d.querySelector('[data-mm-fw]').innerHTML = who.map(p => `<span class="mm-chip">👤 ${esc(p.name)}</span>`).join(''); }),
            onSubmit: async form => {
                await post({op: 'flag', ids: [id], flag: 'family', on: true, note: form.elements.note.value});
                let made = [];
                if (who.length) made = (await post({op: 'link', track_ids: [id], person_ids: who.map(p => p.id), reason: form.querySelector('[name=role]:checked')?.value || 'sung', role: 'perf', note: form.elements.note.value})).ids;
                await refresh();
                A().undoToast?.(T('🎙️ Rangé dans les enregistrements de la famille'), {undo: async () => { if (made.length) await post({op: 'unlink', ids: made}); await post({op: 'flag', ids: [id], flag: 'family', on: false}); await refresh(); }});
            }});
    }

    /* ═════════ 🌳 par ancêtre ═════════ */
    function ancestorsHtml(V) {
        const l = L(), ro = RO(), by = new Map();
        l.links.forEach(k => { if (!l.persons[k.person_id] || !M().tr(k.track_id)) return; if (!by.has(k.person_id)) by.set(k.person_id, []); by.get(k.person_id).push(k); });
        const acts = ro ? '' : `<div class="mm-acts"><button type="button" class="button small" data-mm-act="link">🌳 ${esc(T('Lier un morceau à un ancêtre…'))}</button></div>`;
        if (V.person && by.has(V.person)) {
            const p = l.persons[V.person], ks = by.get(V.person); V.cur = ks.map(k => M().tr(k.track_id));
            return `<section class="mm-sec"><header class="mm-sech"><button type="button" class="button small secondary" data-mm-act="pback">← ${esc(T('Retour'))}</button><h3>🌳 ${esc(p.name)}${esc(M().life(p))}</h3><span class="spacer"></span><button type="button" class="button small" data-mm-act="pplay">▶ ${esc(T('Tout écouter'))}</button><button type="button" class="button small secondary" data-mm-person="${p.id}">👤 ${esc(T('Sa fiche'))}</button></header>
                <ul class="mm-plinks">${ks.map(k => { const t = M().tr(k.track_id), r = C().reasonLabel(k.reason); return `<li><button type="button" class="link-button" data-mm-play="${V.cur.indexOf(t)}">▶ ${esc(M().name(t))}</button> <small class="muted">${esc(t.artist)}</small> <span class="mm-reason">${r[1]} ${esc(T(r[2]))}${k.year ? ` · ${k.year}` : ''}</span>${k.note ? ` <small>— ${esc(k.note)}</small>` : ''}${k.role === 'perf' ? ' 🎙️' : ''}${ro ? '' : ` <button type="button" class="mm-mini-b" data-mm-unlink="${k.id}" aria-label="${esc(T('Retirer ce lien'))}">✕</button>`}</li>`; }).join('')}</ul></section>`;
        }
        const ps = [...by.keys()].map(id => l.persons[id]).sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr'));
        const toLink = ro ? [] : l.tracks.filter(t => !t.missing && !t.nolink && !(l.linksOf.get(t.id) || []).length);
        return `<section class="mm-sec"><header class="mm-sech"><h3>🌳 ${esc(T('Par ancêtre'))}</h3></header>${acts}
            ${ps.length ? `<div class="mm-cards">${ps.map(p => `<button type="button" class="mm-card" data-mm-pick="${p.id}"><b>👤 ${esc(p.name)}</b><small class="muted">${esc(M().life(p).trim())}</small><small>${esc(plural(by.get(p.id).length, 'morceau', 'morceaux'))}</small></button>`).join('')}</div>` : `${window.LCNDA_APP.empty(T('Aucun lien pour l’instant : sa chanson préférée, celle de son mariage, celle qu’il jouait…'))}`}
            ${toLink.length ? `<details class="mm-adv"><summary>${esc(T('{n} sans lien (à lier, ou « sans lien avec la famille »)', {n: plural(toLink.length, 'morceau', 'morceaux')}))}</summary><ul class="mm-plinks">${toLink.slice(0, 200).map(t => `<li>${esc(M().name(t))} <small class="muted">${esc(t.artist)}</small> <button type="button" class="link-button" data-mm-tolink="${t.id}">🌳 ${esc(T('Lier…'))}</button> <button type="button" class="link-button" data-mm-nolink="${t.id}">🚫 ${esc(T('Sans lien'))}</button></li>`).join('')}</ul></details>` : ''}</section>`;
    }

    /* ═════════ 🎂 musique de l'année ═════════ */
    let yearCache = {pid: 0, by: 0, name: '', songs: null};
    function yearHtml(V) {
        const ro = RO();
        let inner = `<p class="muted">${esc(T('Choisis une personne : les morceaux de ta bibliothèque sortis l’année de ses 20 ans, et la chanson à la mode l’année de sa naissance.'))}</p>`;
        if (yearCache.pid && yearCache.by) {
            const ts = C().year20(L().tracks.filter(t => !t.missing), yearCache.by, 1); V.cur = ts;
            inner = `<h4>${esc(T('{n}, né(e) en {y} : ses 20 ans en {z}', {n: yearCache.name, y: yearCache.by, z: yearCache.by + 20}))}</h4>
                ${ts.length ? `<p><button type="button" class="button small" data-mm-act="playall">▶ ${esc(T('Écouter l’année de ses 20 ans'))}</button> <button type="button" class="button small secondary" data-mm-act="y20list">📃 ${esc(T('En faire une liste'))}</button></p><ol>${ts.map((t, i) => `<li><button type="button" class="link-button" data-mm-play="${i}">${esc(M().name(t))}</button> <small class="muted">${esc(t.artist)} · ${t.year}</small></li>`).join('')}</ol>` : `${window.LCNDA_APP.empty(T('Aucun morceau de ta bibliothèque n’est de ces années-là (l’année vient des étiquettes : ✏️ Corriger).'))}`}
                <h4>🎂 ${esc(T('La chanson à la mode l’année de sa naissance'))}</h4>${yearCache.songs === null ? `<p class="muted">${esc(T('Données des chansons non installées (🌟 Autour de sa vie).'))}</p>` : yearCache.songs.length ? `<ul>${yearCache.songs.slice(0, 5).map(s => `<li>${esc(s.title)}${s.perf ? ` <small class="muted">${esc(s.perf)}</small>` : ''}</li>`).join('')}</ul>` : `<p class="muted">${esc(T('Rien de connu pour cette année.'))}</p>`}`;
        } else if (yearCache.pid) inner = `<p class="muted">${esc(T('Sa date de naissance n’est pas connue (ou cette personne est masquée en consultation).'))}</p>`;
        return `<section class="mm-sec"><header class="mm-sech"><h3>🎂 ${esc(T('Musique de l’année'))}</h3><span class="spacer"></span><button type="button" class="button small secondary" data-mm-act="ypick">👤 ${esc(yearCache.pid ? T('Une autre personne…') : T('Choisir une personne…'))}</button></header>${inner}${ro ? '' : ''}</section>`;
    }
    async function yearPick() {
        const p = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', title: T('La musique de l’année de qui ?')}); if (!p?.id) return;
        const d = await A().api('musique', {op: 'who', id: p.id}).catch(() => null);
        yearCache = {pid: Number(p.id), by: Number(d?.by) || 0, name: d?.name || p.title || '', songs: []};
        if (yearCache.by && ext.wikidataAutour?.songOf) { try { yearCache.songs = await ext.wikidataAutour.songOf({by: yearCache.by}); } catch (_) { yearCache.songs = null; } } else if (!ext.wikidataAutour?.songOf) yearCache.songs = null;
        M().redrawContent();
    }

    /* ═════════ 📻 la radio de la famille ═════════ */
    function radioHtml() {
        const s = P().settings(), ro = RO(), l = L();
        const pool = radioPool();
        return `<section class="mm-sec"><header class="mm-sech"><h3>📻 ${esc(T('La radio de la famille'))}</h3></header>
            <p>${esc(T('Les morceaux liés à tes ancêtres, au hasard, avec une phrase dite entre deux : « Jeanne MAZAUD dansait sur cette valse en 1925 ». La voix est celle de cet ordinateur : rien ne part sur Internet.'))}</p>
            <p><button type="button" class="button" data-mm-act="radio"${pool.tracks.length ? '' : ' disabled'}>📻 ${esc(T('Lancer la radio'))}</button> <small class="muted">${esc(plural(pool.tracks.length, 'morceau', 'morceaux'))}</small></p>
            ${P().isRadio() && P().radioNow() ? `<p class="mm-radio-say">📻 ${esc(P().radioNow())}</p>` : ''}
            ${pool.tracks.length ? '' : `<p class="muted">${esc(T('Lie d’abord des morceaux à des ancêtres (🌳 Par ancêtre).'))}</p>`}
            <div class="mm-choices">${box('rvoice', '1', 'Dire les phrases à voix haute', 'comme une vraie radio', 'la musique baisse un instant', s.radioVoice)}${box('rvoice', '0', 'Seulement les écrire à l’écran', 'silencieux', '', !s.radioVoice)}</div>
            ${ro ? `<p class="muted">🔒 ${esc(T('En consultation : seulement les personnes décédées et non confidentielles.'))}</p>` : advanced(`<label class="mm-check"><input type="checkbox" data-mm-rliving${s.radioLiving ? ' checked' : ''}> ${esc(T('Nommer aussi les personnes vivantes (sur cet ordinateur seulement ; jamais en consultation ni pour les invités)'))}</label>`)}
            ${l.links.length ? '' : ''}</section>`;
    }
    function radioPool() {
        const l = L(), allowLiving = !RO() && P().settings().radioLiving, sentences = {}, tracks = [];
        const by = new Map(); l.links.forEach(k => { if (!by.has(k.track_id)) by.set(k.track_id, []); by.get(k.track_id).push(k); });
        by.forEach((ks, tid) => { const t = M().tr(tid); if (!t || t.missing) return; const s = C().radioSentence(ks, l.persons, t, {allowLiving}); if (!s) return; sentences[tid] = s; tracks.push(t); });
        return {tracks, sentences};
    }
    function startRadio() {
        const pool = radioPool(); if (!pool.tracks.length) return toast(T('Aucun morceau lié à un ancêtre (décédé).'), 'error');
        P().setQueue(C().shuffle(pool.tracks, 'artist'), {shuffle: false, radio: {sentences: pool.sentences}});
    }

    /* ═════════ 🎧 écouter ensemble ═════════ */
    function togetherHtml() {
        const s = P().settings(), ro = RO();
        return `<section class="mm-sec"><header class="mm-sech"><h3>🎧 ${esc(T('Écouter ensemble'))}</h3></header>
            <p>${esc(T('Sur le réseau de la maison, les tablettes et téléphones invités voient ce qui joue ici (titre, pochette, la phrase de la radio). Ils ne peuvent rien changer et ne reçoivent jamais les fichiers. Rien ne passe par Internet.'))}</p>
            ${ro ? `<p class="muted">🔒 ${esc(T('Réglage de l’ordinateur principal.'))}</p>` : `<div class="mm-choices">${box('together', '1', 'Montrer ce qui joue aux invités', 'toute la famille suit la musique', 'les invités voient le titre en cours', s.together)}${box('together', '0', 'Ne rien montrer', 'rien n’est partagé', '', !s.together)}</div>`}
            <p class="muted">🔒 ${esc(T('Un lien avec une personne vivante ou confidentielle n’est jamais montré aux invités.'))}</p></section>`;
    }

    /* ═════════ 🎨 habillage et réglages ═════════ */
    const SKINS = [['classic', 'Classique', 'la pochette en grand', ''], ['vinyl', 'Vinyle', 'le disque tourne pendant la lecture', 'cache une partie de la pochette'], ['cassette', 'Cassette', 'les bobines tournent', 'pas de pochette'], ['radio', 'Poste TSF', 'un vieux poste de radio', 'pas de pochette'], ['minimal', 'Minimal', 'juste le titre, très sobre', 'aucune image']];
    function settingsHtml() {
        const s = P().settings(), l = L(), ro = RO();
        const pnl = {cover: '🖼️ Pochette', queue: '📜 File de lecture', lyrics: '📝 Paroles', viz: '🌈 Visualisation'};
        return `<section class="mm-sec mm-settings"><header class="mm-sech"><h3>🎨 ${esc(T('Habillage et réglages'))}</h3></header>
            <h4>${esc(T('Habillage'))}</h4><div class="mm-choices mm-skins">${SKINS.map(k => box('skin', k[0], k[1], k[2], k[3], s.skin === k[0])).join('')}</div>
            <h4>${esc(T('Couleurs'))}</h4><div class="mm-colors"><label class="mm-field"><span>${esc(T('Couleur du lecteur'))}</span><span data-mm-color="accent"></span></label><label class="mm-field"><span>${esc(T('Fond du lecteur'))}</span><span data-mm-color="bg"></span></label></div>
            <h4>${esc(T('Visualisation'))}</h4><div class="mm-choices">${box('viz', 'bars', 'Barres', 'les graves et les aigus', '', s.viz === 'bars')}${box('viz', 'wave', 'Onde', 'la forme du son', '', s.viz === 'wave')}${box('viz', 'circle', 'Cercle', 'joli en grand', 'moins lisible', s.viz === 'circle')}${box('viz', 'none', 'Aucune', 'le plus sobre', '', s.viz === 'none')}</div>
            <h4>${esc(T('Disposition'))}</h4><p class="muted">${esc(T('Glisse les panneaux du lecteur par leur poignée ⠿, ou range-les ici.'))}</p><ol class="mm-layout">${s.layout.map((k, i) => `<li><label><input type="checkbox" data-mm-pshow="${k}"${s.hidden.includes(k) ? '' : ' checked'}> ${esc(T(pnl[k]))}</label><span class="spacer"></span><button type="button" class="mm-mini-b" data-mm-pmove="${k}:-1"${i ? '' : ' disabled'} aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="mm-mini-b" data-mm-pmove="${k}:1"${i < s.layout.length - 1 ? '' : ' disabled'} aria-label="${esc(T('Descendre'))}">↓</button></li>`).join('')}</ol>
            <h4>${esc(T('Aléatoire'))}</h4><div class="mm-choices">${box('shmode', 'artist', 'Sans le même artiste deux fois de suite', 'plus varié', '', s.shuffleMode === 'artist')}${box('shmode', 'true', 'Vrai hasard', 'vraiment au hasard', 'le même artiste peut revenir', s.shuffleMode === 'true')}${box('shmode', 'fav', 'Les favoris plus souvent', 'tes ⭐ d’abord', 'moins de découvertes', s.shuffleMode === 'fav')}${box('shmode', 'ancestors', 'Seulement « mes ancêtres »', 'les morceaux liés à la famille', 'peu de morceaux', s.shuffleMode === 'ancestors')}</div>
            <h4>${esc(T('Entre deux morceaux'))}</h4><div class="mm-choices">${box('gap', 'gapless', 'Sans blanc', 'les albums en continu s’enchaînent', '', s.fade === 0 && s.gapless)}${box('gap', 'fade', 'Fondu enchaîné', 'comme à la radio', 'la fin et le début se mélangent', s.fade > 0)}${box('gap', 'plain', 'Un petit silence', 'comme un vieux lecteur', '', s.fade === 0 && !s.gapless)}</div>
            ${advanced(`<label class="mm-field"><span>${esc(T('Durée du fondu : {n} s', {n: s.fade || 6}))}</span><input type="range" min="1" max="12" value="${s.fade || 6}" data-mm-fade aria-label="${esc(T('Durée du fondu'))}"></label>
                <label class="mm-check"><input type="checkbox" data-mm-norm${s.norm ? ' checked' : ''}> ${esc(T('Volume égal : tous les morceaux à la même force (mesurée une fois par morceau, sur cet ordinateur)'))}</label>
                <label class="mm-field"><span>${esc(T('Force visée'))}</span><select data-mm-normt>${[[-14, 'forte (−14 LUFS)'], [-16, 'moyenne (−16 LUFS)'], [-18, 'douce (−18 LUFS)'], [-23, 'très douce (−23 LUFS)']].map(([v, l2]) => `<option value="${v}"${Number(s.normTarget) === v ? ' selected' : ''}>${esc(T(l2))}</option>`).join('')}</select></label>
                <label class="mm-check"><input type="checkbox" data-mm-compact${s.density === 'compact' ? ' checked' : ''}> ${esc(T('Liste serrée (plus de morceaux à l’écran)'))}</label>`)}
            <h4>${esc(T('Égaliseur'))}</h4><p><button type="button" class="button small secondary" data-mm-cmd="eq">🎚️ ${esc(T('Ouvrir l’égaliseur'))}</button></p>
            <h4>${esc(T('Raccourcis clavier'))}</h4><p class="muted">${esc(T('Espace : lecture / pause · Alt + → / ← : morceau suivant / précédent · Maj + → / ← : 10 s · S : aléatoire · R : répéter · F : favori · L : paroles. Les touches multimédia du clavier marchent aussi.'))}</p><p><button type="button" class="button small secondary" data-mm-act="keys">⌨️ ${esc(T('Changer les raccourcis…'))}</button></p>
            ${ro ? '' : `<h4>📁 ${esc(T('Dossiers de musique'))}</h4>${(l.folders || []).length ? `<ul class="mm-folders">${l.folders.map(f => `<li><b>${esc(f.name)}</b> <small class="muted">${esc(f.path)} · ${esc(plural(f.n, 'morceau', 'morceaux'))}${f.reachable ? '' : ` · ${esc(T('introuvable'))}`}</small> <button type="button" class="button small secondary" data-mm-rescan="${f.id}">↻ ${esc(T('Relire le dossier'))}</button> <button type="button" class="mm-mini-b" data-mm-fdel="${f.id}" aria-label="${esc(T('Ne plus suivre ce dossier'))}">✕</button></li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucun dossier suivi.'))}`}`}
            </section>`;
    }
    function bindColors(root) {
        root.querySelectorAll('[data-mm-color]').forEach(h => {
            if (h.firstChild || !UI().colorField) return;
            const k = h.dataset.mmColor, s = P().settings(), f = UI().colorField({value: s[k] || '', allowNone: true, compact: true});
            h.appendChild(f); f.input.addEventListener('change', () => { const old = P().settings()[k]; P().saveSettings({[k]: f.input.value || ''}); A().undoToast?.(T('Couleur changée'), {undo: () => { P().saveSettings({[k]: old}); M().draw(); }}); });
        });
    }
    function eqDialog() {
        const s = P().settings(), F = C().EQ_FREQ, PR = C().EQ_PRESETS, old = {eqOn: s.eqOn, eq: s.eq.slice(), eqPreset: s.eqPreset};
        dlg({eyebrow: T('🎵 MA MUSIQUE'), title: T('🎚️ Égaliseur'), submitLabel: T('Fermer'),
            body: `<div class="mm-choices">${box('eqon', '1', 'Égaliseur allumé', 'le son à ton goût', '', s.eqOn)}${box('eqon', '0', 'Éteint', 'le son tel qu’il est enregistré', '', !s.eqOn)}</div>
                <label class="mm-field"><span>${esc(T('Réglage tout prêt'))}</span><select name="preset">${Object.entries(PR).map(([k, v]) => `<option value="${k}"${s.eqPreset === k ? ' selected' : ''}>${esc(T(v[0]))}</option>`).join('')}<option value="custom"${s.eqPreset === 'custom' ? ' selected' : ''}>${esc(T('À ma façon'))}</option></select></label>
                ${advanced(`<div class="mm-eq">${F.map((f, i) => `<label><input type="range" min="-12" max="12" step="1" value="${s.eq[i]}" data-mm-band="${i}" aria-label="${f} Hz"><small>${f >= 1000 ? `${f / 1000}k` : f}</small></label>`).join('')}</div>`)}`,
            onOpen: d => {
                d.addEventListener('change', e => {
                    if (e.target.name === 'eqon') P().saveSettings({eqOn: e.target.value === '1'});
                    if (e.target.name === 'preset' && PR[e.target.value]) { const g = PR[e.target.value][1]; P().saveSettings({eqPreset: e.target.value, eq: g, eqOn: true}); d.querySelectorAll('[data-mm-band]').forEach(x => { x.value = g[Number(x.dataset.mmBand)]; }); d.querySelector('[name=eqon][value="1"]').checked = true; }
                });
                d.addEventListener('input', e => { const b = e.target.closest('[data-mm-band]'); if (!b) return; const eq = P().settings().eq; eq[Number(b.dataset.mmBand)] = Number(b.value); P().saveSettings({eq, eqPreset: 'custom', eqOn: true}); d.querySelector('[name=preset]').value = 'custom'; d.querySelector('[name=eqon][value="1"]').checked = true; });
            },
            onSubmit: async () => { const n = P().settings(); if (JSON.stringify([n.eqOn, n.eq]) !== JSON.stringify([old.eqOn, old.eq])) A().undoToast?.(T('Égaliseur réglé'), {undo: () => P().saveSettings(old)}); }});
    }

    /* ═════════ les gestes de ces vues (appelés par heritage-musique.js) ═════════ */
    async function click(e, b, V) {
        const d = b.dataset;
        if (d.mmList) { V.list = Number(d.mmList); listCache = {id: 0, data: null}; return M().redrawContent(); }
        if (d.mmFmenu) return folderMenu(b, d.mmFmenu);
        if (d.mmPick) { V.person = Number(d.mmPick); return M().redrawContent(); }
        if (d.mmUnlink) return unlink([Number(d.mmUnlink)]);
        if (d.mmTolink) return linkDialog({trackIds: [Number(d.mmTolink)]});
        if (d.mmNolink) { const id = Number(d.mmNolink); await M().setFlag([id], 'nolink', true); A().undoToast?.(T('Marqué « sans lien avec la famille »'), {undo: () => M().setFlag([id], 'nolink', false)}); return; }
        if (d.mmLplay != null) return P().setQueue(V.cur || [], {start: Number(d.mmLplay), shuffle: false});
        if (d.mmRescan) { const r = await post({op: 'folder_scan', id: Number(d.mmRescan)}); toast(T('↻ {a} nouveaux, {g} introuvables, {t} en tout', {a: r.added, g: r.gone, t: r.total})); return refresh(); }
        if (d.mmFdel) { const id = Number(d.mmFdel); await post({op: 'folder_remove', id}); await refresh(); A().undoToast?.(T('Dossier plus suivi (les fichiers ne sont pas touchés)'), {undo: async () => { await post({op: 'folder_restore', id}); await refresh(); }}); return; }
        const list = (L().lists || []).find(x => x.id === V.list);
        if (d.mmLup != null || d.mmLdown != null || d.mmLdel != null) {
            if (!list || !listCache.data) return; const old = rawItems(listCache.data), items = old.slice();
            if (d.mmLdel != null) { items.splice(Number(d.mmLdel), 1); return saveItems(list, items, T('Retiré de la liste'), old); }
            const i = Number(d.mmLup ?? d.mmLdown), j = d.mmLup != null ? i - 1 : i + 1; if (j < 0 || j >= items.length) return;
            [items[i], items[j]] = [items[j], items[i]]; return saveItems(list, items, '', old);
        }
        switch (d.mmAct) {
            case 'newlist': { const n = await A().askText?.({title: T('Nouvelle liste'), value: T('Ma liste'), okLabel: T('Créer')}); if (!n) return; const r = await post({op: 'list_save', name: n, kind: 'manual'}); V.list = r.list.id; await refresh(); A().undoToast?.(T('Liste créée'), {undo: async () => { await post({op: 'list_delete', id: r.list.id}); await refresh(); }}); return; }
            case 'newsmart': return smartDialog();
            case 'newfolder': { const n = await A().askText?.({title: T('Nouveau dossier'), value: T('Dossier'), okLabel: T('Créer')}); if (!n || !FT()) return; const dd = treeData(), old = JSON.parse(JSON.stringify(dd)); dd.folders.push({id: FT().newId(), name: FT().cleanName(n), parent: null}); return saveFolders(dd, T('Dossier créé'), old); }
            case 'lplay': return P().setQueue(V.cur || [], {shuffle: false});
            case 'lshuffle': return P().setQueue(V.cur || [], {shuffle: true});
            case 'lexport': if (list) { const data = list.kind === 'smart' ? {items: smartTracks(list).map(t => ({track_id: t.id}))} : listCache.data; if (data) exportMenu(b, list, data.items); } return;
            case 'lmenu': if (list) listMenu(b, list); return;
            case 'link': return linkDialog({});
            case 'pback': V.person = 0; return M().redrawContent();
            case 'pplay': return P().setQueue(V.cur || [], {shuffle: false});
            case 'ypick': return yearPick();
            case 'y20list': { const ts = V.cur || []; const r = await post({op: 'list_save', name: T('Les 20 ans de {n}', {n: yearCache.name}), kind: 'manual', items: ts.map(t => ({track_id: t.id, title: t.title, artist: t.artist}))}); await refresh(); A().undoToast?.(T('Liste créée'), {undo: async () => { await post({op: 'list_delete', id: r.list.id}); await refresh(); }}); return; }
            case 'radio': return startRadio();
            case 'keys': { const st = A().state; if (st) { st.maintenanceTab = 'raccourcis'; try { localStorage.setItem('genealogie-editor-shortcuts-tab', 'musique'); } catch (_) {} A().setModule?.('maintenance'); } return; }
            default: return;
        }
    }
    function change(e) {
        const el = e.target, n = el.name;
        if (n === 'skin') { const old = P().settings().skin; P().saveSettings({skin: el.value}); M().draw(); A().undoToast?.(T('Habillage changé'), {undo: () => { P().saveSettings({skin: old}); M().draw(); }}); return; }
        if (n === 'viz') { P().saveSettings({viz: el.value}); return M().redrawPlayer(); }
        if (n === 'shmode') { P().saveSettings({shuffleMode: el.value}); if (P().settings().shuffle) P().reshuffle(true); return; }
        if (n === 'gap') { const v = el.value; P().saveSettings(v === 'fade' ? {fade: P().settings().fade || 6} : {fade: 0, gapless: v === 'gapless'}); return M().redrawContent(); }
        if (n === 'rvoice') return P().saveSettings({radioVoice: el.value === '1'});
        if (n === 'together') { const on = el.value === '1'; P().saveSettings({together: on}); if (on) P().now(); else P().togetherOff(); return; }
        if (el.matches('[data-mm-rliving]')) return P().saveSettings({radioLiving: el.checked});
        if (el.matches('[data-mm-norm]')) { P().saveSettings({norm: el.checked}); return; }
        if (el.matches('[data-mm-normt]')) { P().saveSettings({normTarget: Number(el.value)}); return; }
        if (el.matches('[data-mm-compact]')) { P().saveSettings({density: el.checked ? 'compact' : 'normal'}); return M().draw(); }
        if (el.matches('[data-mm-pshow]')) { const s = P().settings(), k = el.dataset.mmPshow; P().saveSettings({hidden: el.checked ? s.hidden.filter(x => x !== k) : [...s.hidden, k]}); return M().redrawPlayer(); }
        if (el.matches('[data-mm-fade]')) { P().saveSettings({fade: Number(el.value)}); return M().redrawContent(); }
    }
    // ⠿ glisser dans une liste
    let dragL = -1;
    document.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-mm-li]'); if (li && li.getAttribute('draggable') === 'true') { dragL = Number(li.dataset.mmLi); try { e.dataTransfer.setData('text/plain', String(dragL)); } catch (_) {} } });
    document.addEventListener('dragover', e => { if (dragL >= 0 && e.target.closest?.('[data-mm-li]')) e.preventDefault(); });
    document.addEventListener('drop', e => {
        const li = e.target.closest?.('[data-mm-li]'); if (dragL < 0 || !li) return; e.preventDefault();
        const list = (L()?.lists || []).find(x => x.id === M().V.list); if (!list || !listCache.data) { dragL = -1; return; }
        const old = rawItems(listCache.data), items = old.slice(), [x] = items.splice(dragL, 1); items.splice(Number(li.dataset.mmLi), 0, x); dragL = -1;
        saveItems(list, items, '', old).catch(err => toast(err.message, 'error'));
    });
    document.addEventListener('dragend', () => { dragL = -1; });

    Object.assign(ext.musiqueUI, {writeDialog, writable, addDialog, importDialog, exportMenu, zipList, addToList, smartDialog, editDialog, lyricsDialog, linkDialog, familyDialog, eqDialog,
        ancestorsHtml, yearHtml, radioHtml, listsHtml, togetherHtml, settingsHtml, click, change, bindColors, startRadio, radioPool, unlink, listDetail});
})();
