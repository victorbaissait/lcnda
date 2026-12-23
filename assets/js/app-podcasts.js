/* LCNDA — 🎧 Mes podcasts : importer, ranger en dossiers, écouter (maquette VALIDÉE : docs/design/carre-ecouter-podcasts.html, parties 2 à 4).
 *  - « ⤒ Importer un podcast » : l'adresse du flux (RSS / Atom ; une page du site : l'app y cherche le flux annoncé), une liste OPML,
 *    ou des fichiers son de l'ordinateur (→ les médias). Le flux est lu PAR LE SERVEUR (lib/podcasts.php : adresses publiques
 *    seulement, tailles et délais bornés, XML sans entités) : seulement sur un geste, ou à l'ouverture de Mes podcasts (réglage).
 *  - « 🎧 Mes podcasts » (Listes → Médias et documents) : dossiers et sous-dossiers sans limite de niveaux, la logique d'arbre de
 *    Graphiques (LCNDA_SIDE_FOLDERS.tree, app-side-folders.js) rangée dans la base ; glisser pour ranger ; ⋯ d'un dossier et d'un
 *    podcast ; épisodes, filtres (nouveaux, pas finis, téléchargés, ⭐), recherche ; ⤓ export OPML. Chaque geste : « ↶ Annuler ».
 *  - « ⤒ Importer un podcast… » partout : le carré 🎧, Mes podcasts, une fiche (📰 Dans les médias → « ＋ Un épisode de podcast »),
 *    une enquête (bloc « 🎧 Podcasts »), le catalogue des œuvres (une série de sorte « Podcast » : remplir les saisons et épisodes),
 *    les médias (Listes → Audios), le widget « 🎧 Nouveaux épisodes ». « 📎 Rattacher à… » un épisode : une fiche, une enquête,
 *    une œuvre, un lieu (il se voit alors sur la page du lieu : partie « 🎧 Podcasts sur ce lieu » de la Monographie de commune).
 *  - Le contenu d'un flux n'est pas de confiance : tout est échappé ; la description (déjà nettoyée par le serveur) est nettoyée
 *    encore ici (liste blanche, liens rel="noopener noreferrer").
 *  - Invités et mode consultation : on écoute ce qui est déjà téléchargé ; ni import, ni rangement, ni connexion.
 *  Réglages : genealogie-ecouter {dl, when, where, purge, order} (avec ceux du lecteur, app-ecouter.js). Essai : tests/test-ecouter-podcasts.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => { const I = window.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : String(s)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const undo = (m, fn, redo) => (A().undoToast ? A().undoToast(m, {undo: fn, redo, icon: '🎧'}) : toast(m));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const papi = (op, q = {}) => A().api('podcasts', {op, ...q});
    const post = body => A().api('podcasts_write', {}, {method: 'POST', body});
    const PREF = 'genealogie-ecouter', UIK = 'lcnda-podcasts-ui';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const PDEF = {dl: 'stream', when: 'open', where: 'media', purge: false, order: 'new'};
    const prefs = () => ({...PDEF, ...(lsGet(PREF, {}) || {})});
    const setPref = p => lsSet(PREF, {...lsGet(PREF, {}), ...p});
    const ui = () => ({sel: '', pod: 0, filter: '', q: '', closed: [], ...(lsGet(UIK, {}) || {})});
    const setUi = p => lsSet(UIK, {...ui(), ...p});
    const pc = (a, b) => `<small class="pc-pc">✓ ${esc(T(a))} · ✗ ${esc(T(b))}</small>`;
    const mmss = s => { s = Math.max(0, Math.round(Number(s) || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? T('{h} h {m}', {h, m: String(m).padStart(2, '0')}) : T('{m} min', {m: Math.max(1, m)}); };
    const day = s => { if (!s) return ''; const d = new Date(String(s).replace(' ', 'T') + 'Z'); return isNaN(d) ? '' : d.toLocaleDateString(document.documentElement.lang || 'fr-FR', {day: 'numeric', month: 'short', year: 'numeric'}); };
    const coverSrc = c => (c ? 'media/' + String(c).split('/').map(encodeURIComponent).join('/') : '');
    const coverHtml = (p, cls = 'pc-cov') => `<span class="${cls}">${p?.cover ? `<img src="${esc(coverSrc(p.cover))}" alt="" loading="lazy">` : `<span aria-hidden="true">${p?.kind === 'local' ? '🎙' : '📻'}</span>`}</span>`;

    /* ═════════ 🧹 HTML d'un flux : liste blanche ═════════ */
    const KEEP = new Set(['p', 'br', 'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'blockquote', 'a']);
    const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'form', 'input', 'button', 'textarea', 'select', 'img', 'video', 'audio', 'source', 'link', 'meta', 'base', 'frame']);
    function cleanHtml(html) {
        // <template> : son contenu est inerte (aucune image chargée, aucun on…= lancé), contrairement à un document de DOMParser
        // les on…= retirés avant : le navigateur ne lance rien dans un <template>, mais il le signale (protection de la page) ; la liste blanche plus bas reste le vrai filtre
        const tpl = document.createElement('template'); try { tpl.innerHTML = String(html || '').replace(/[\s/"']on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]*)/gi, ' '); } catch (_) { return esc(html); }
        const walk = n => { let s = ''; n.childNodes.forEach(c => {
            if (c.nodeType === 3) { s += esc(c.textContent); return; } if (c.nodeType !== 1) return;
            const t = c.tagName.toLowerCase(); if (DROP.has(t)) return; const inner = walk(c);
            if (!KEEP.has(t)) { s += inner; return; } if (t === 'br') { s += '<br>'; return; }
            if (t === 'a') { const h = (c.getAttribute('href') || '').trim(); s += /^(https?:|mailto:)/i.test(h) ? `<a href="${esc(h)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : inner; return; }
            s += `<${t}>${inner}</${t}>`; }); return s; };
        return walk(tpl.content);
    }

    /* ═════════ la bibliothèque (en mémoire) ═════════ */
    let LIB = null, libP = null;
    async function loadLib(force = false) { if (LIB && !force) return LIB; if (!libP || force) libP = papi('library').then(r => { LIB = r; return r; }).finally(() => { libP = null; }); return libP; }
    const podOf = id => LIB?.podcasts?.find(p => p.id === Number(id)) || null;
    const epItem = (e, p = podOf(e.podcast_id)) => ({k: 'ep', id: e.id, title: e.title, sub: e.podcast || p?.title || '', src: e.local || e.audio_url, cover: e.cover || p?.cover || '', pid: e.podcast_id, dur: e.duration, position: e.position, chapters: !!e.has_chapters, transcript: !!e.has_transcript, speed: p?.speed || 0});
    const canPlay = e => !!(e.local || (!ro() && e.audio_url));
    function changed() { LIB = null; const S = A().state; if (S?.module === 'listes' && S.listType === 'podcasts') render(S.workspaceToken, {keep: true}); document.querySelectorAll('[data-pc-widget]').forEach(w => fillWidget(w)); document.querySelectorAll('[data-pc-host*=":"][data-pc-on]').forEach(h => drawHost(h)); }

    /* ═════════ 📁 les dossiers (la logique d'arbre de Graphiques, rangée dans la base) ═════════ */
    const FT = () => window.LCNDA_SIDE_FOLDERS?.tree || null;
    const FDEPTH = 64, FMAX = 1000;
    function fdata() {
        const of = {}; (LIB?.podcasts || []).forEach(p => { if (p.folder) of[String(p.id)] = p.folder; });
        const raw = {folders: LIB?.folders || [], of, closed: ui().closed || []};
        return FT() ? FT().clean(raw, {itemId: /^\d{1,12}$/, maxDepth: FDEPTH, maxFolders: FMAX}) : raw;
    }
    const fsnap = d => ({folders: JSON.parse(JSON.stringify(d.folders)), of: Object.fromEntries((LIB?.podcasts || []).map(p => [String(p.id), d.of[String(p.id)] || '']))});
    async function fput(st) { LIB = await post({op: 'folders', folders: st.folders.map(f => ({id: f.id, name: f.name, parent: f.parent || '', color: f.color || ''})), of: st.of}); changed(); }
    async function fcommit(msg, mut) {
        if (ro()) { toast(T('Mode consultation : on regarde, on ne change rien.'), 'error'); return false; }
        if (!FT()) return false;
        await loadLib(); const d0 = fdata(), before = fsnap(d0), work = JSON.parse(JSON.stringify(d0));
        if (mut(work) === false) return false; const after = fsnap(work);
        try { await fput(after); } catch (e) { toast(e.message, 'error'); return false; }
        undo(msg, () => fput(before), () => fput(after)); return true;
    }
    async function fnew(parent = '') {
        const F = FT(), d = fdata(), pf = parent ? F.folderById(d, parent) : null;
        if (d.folders.length >= FMAX) return toast(T('{n} dossiers au plus.', {n: FMAX}), 'error');
        const name = F.cleanName(await A().askText({title: T(pf ? '＋ Nouveau sous-dossier' : '＋ Nouveau dossier'), message: pf ? T('Il sera rangé dans « {f} ».', {f: pf.name}) : T('Le nom du dossier, pour ranger tes podcasts.'), placeholder: T('Ex. Histoire'), okLabel: T('Créer le dossier')}) || '');
        if (!name) return ''; const f = {id: F.newId(), name, parent: pf ? pf.id : null};
        await fcommit(T('Dossier « {f} » créé', {f: name}), w => { w.folders.push(f); });
        if (pf) setUi({closed: (ui().closed || []).filter(x => x !== pf.id)});
        return f.id;
    }
    async function frename(id) { const F = FT(), f = F.folderById(fdata(), id); if (!f) return; const name = F.cleanName(await A().askText({title: T('✎ Renommer le dossier'), value: f.name, okLabel: T('Renommer')}) || ''); if (!name || name === f.name) return; await fcommit(T('Dossier renommé « {f} »', {f: name}), w => { const x = F.folderById(w, id); if (x) x.name = name; }); }
    function fdelete(id) { const F = FT(), f = F.folderById(fdata(), id); if (!f) return; if (ui().sel === id) setUi({sel: f.parent || ''}); return fcommit(T('Dossier « {f} » supprimé : ses podcasts remontent d’un cran', {f: f.name}), w => F.removeFolder(w, id)); }
    function fcolor(btn, id) {
        const F = FT(), f = F.folderById(fdata(), id); if (!f || !UI().openColorBox) return;
        UI().openColorBox(btn, {allowNone: true, get: () => f.color || '', set: c => { c = /^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : ''; fcommit(c ? T('Couleur du dossier « {f} » changée', {f: f.name}) : T('Dossier « {f} » sans couleur', {f: f.name}), w => { const x = F.folderById(w, id); if (!x) return; if (c) x.color = c; else delete x.color; }); }});
    }
    function fmoveFolder(id, parent) {
        const F = FT(), d = fdata(), f = F.folderById(d, id); if (!f) return;
        const err = F.moveFolderError(d, id, parent || null, FDEPTH); if (err) return toast(T(err), 'error');
        const p = parent ? F.folderById(d, parent) : null;
        return fcommit(p ? T('Dossier « {f} » rangé dans « {p} »', {f: f.name, p: p.name}) : T('Dossier « {f} » remis au premier niveau', {f: f.name}), w => { const y = F.folderById(w, id); if (y) y.parent = parent || null; });
    }
    function movePods(ids, folder) {
        const F = FT(), f = folder ? F.folderById(fdata(), folder) : null; if (folder && !f) return;
        const names = ids.map(i => podOf(i)?.title).filter(Boolean).join(', ');
        return fcommit(f ? T('« {p} » rangé dans « {f} »', {p: names, f: f.name}) : T('« {p} » sorti des dossiers', {p: names}), w => { ids.forEach(i => { if (folder) w.of[String(i)] = folder; else delete w.of[String(i)]; }); });
    }
    function folderPickItems(run, {exclude = ''} = {}) {
        const F = FT(), d = fdata(), out = [{icon: '🗂', label: T('Sans dossier'), run: () => run('')}];
        const walk = (parent, dep) => F.childrenOf(d, parent).forEach(f => { if (exclude && (f.id === exclude || F.isInside(d, f.id, exclude))) return; out.push({icon: '📁', label: `${'  '.repeat(Math.min(dep, 10))}${f.name}`, run: () => run(f.id)}); walk(f.id, dep + 1); });
        walk(null, 0); out.push('-', {icon: '＋', label: T('Nouveau dossier…'), run: async () => { const id = await fnew(); if (id) run(id); }}); return out;
    }
    function folderMenu(btn, id) {
        const F = FT(), d = fdata(), f = F.folderById(d, id); if (!f) return;
        UI().menuAt?.(btn, [{icon: '↗', label: T('Ouvrir le dossier'), run: () => { setUi({sel: id, pod: 0}); render(A().state.workspaceToken); }},
            {icon: '＋', label: T('Sous-dossier'), disabled: F.depthOf(d, id) >= FDEPTH, run: () => fnew(id)},
            {icon: '✎', label: T('Renommer'), run: () => frename(id)}, {icon: '🎨', label: T('Couleur…'), run: () => fcolor(btn, id)},
            {icon: '📁', label: T('Déplacer…'), run: () => UI().menuAt(btn, folderPickItems(p => fmoveFolder(id, p), {exclude: id}).filter(x => x === '-' || !String(x.label).includes(T('Nouveau dossier…'))), {title: T('Déplacer « {f} » dans…', {f: f.name})})},
            '-', {icon: '🗑', label: T('Supprimer'), help: T('les podcasts remontent d’un cran'), danger: true, run: () => fdelete(id)}], {title: `📁 ${f.name}`});
    }

    /* ═════════ un podcast : ⋯ ═════════ */
    async function refreshPods(ids, statusEl) {
        if (ro()) return {new_ids: []};
        const all = {new_ids: [], errors: []};
        for (let i = 0; i < 20; i++) {
            if (statusEl) statusEl.textContent = T('↻ Recherche des nouveaux épisodes…');
            const r = await post({op: 'refresh', ...(ids ? {ids} : {stale_min: 30})});
            all.new_ids.push(...(r.new_ids || [])); all.errors.push(...(r.errors || []));
            if (ids || !r.left || !(r.done || []).length) break;
        }
        await loadLib(true);
        // « Télécharger les nouveaux » : les nouveaux épisodes de ces podcasts-là, un par un
        const auto = all.new_ids.slice(0, 40);
        if (auto.length) { const eps = (await papi('episodes', {filter: 'new', limit: 200})).episodes.filter(e => auto.includes(e.id) && podOf(e.podcast_id)?.dl_mode === 'new' && !e.local).slice(0, 5); for (const e of eps) { if (statusEl) statusEl.textContent = T('⤓ Téléchargement de « {t} »…', {t: e.title}); try { await post({op: 'download', id: e.id, where: prefs().where}); } catch (_) {} } }
        if (statusEl) statusEl.textContent = all.new_ids.length ? T('{n} nouvel(s) épisode(s).', {n: all.new_ids.length}) : T('À jour.');
        if (all.errors.length && statusEl) statusEl.textContent += ' ' + T('{n} flux n’a (n’ont) pas répondu.', {n: all.errors.length});
        return all;
    }
    function podMenu(btn, id) {
        const p = podOf(id); if (!p || ro()) return;
        const setP = (patch, msg, back) => post({op: 'podcast', id, patch}).then(() => { changed(); if (back) undo(msg, () => post({op: 'podcast', id, patch: back}).then(changed)); else toast(msg); }).catch(e => toast(e.message, 'error'));
        UI().menuAt?.(btn, [
            ...(p.kind === 'feed' ? [{icon: '↻', label: T('Actualiser'), run: async () => { try { const r = await refreshPods([id]); toast(r.new_ids.length ? T('{n} nouvel(s) épisode(s).', {n: r.new_ids.length}) : T('À jour.')); changed(); } catch (e) { toast(e.message, 'error'); } }},
                {icon: '⤓', label: T('Télécharger tout'), help: T('les 20 plus récents pas encore téléchargés'), run: () => downloadMany(id)}] : []),
            {icon: '📁', label: T('Ranger dans…'), run: () => UI().menuAt(btn, folderPickItems(f => movePods([id], f)), {title: T('Ranger « {p} » dans…', {p: p.title})})},
            ...(p.kind === 'feed' ? [{icon: '🔕', label: p.no_refresh ? T('Chercher de nouveau les nouveaux épisodes') : T('Ne plus chercher de nouveaux'), run: () => setP({no_refresh: p.no_refresh ? 0 : 1}, p.no_refresh ? T('« {p} » : les nouveaux épisodes seront cherchés.', {p: p.title}) : T('« {p} » : plus de recherche de nouveaux épisodes.', {p: p.title}), {no_refresh: p.no_refresh})},
                {icon: '⤓', label: T('Les épisodes…'), help: ({stream: T('écouter en ligne'), new: T('télécharger les nouveaux'), pick: T('seulement ceux que je choisis')})[p.dl_mode] || '', run: () => UI().menuAt(btn, [['stream', T('Les écouter en ligne')], ['new', T('Télécharger les nouveaux')], ['pick', T('Télécharger seulement ceux que je choisis')]].map(([v, l]) => ({icon: v === p.dl_mode ? '●' : '○', label: l, run: () => setP({dl_mode: v}, T('Réglage enregistré.'))})), {title: T('Les épisodes')})}] : []),
            {icon: '✓', label: T('Tout marquer comme vu'), run: () => setP({seen: 1}, T('Plus de « nouveau » pour « {p} ».', {p: p.title}))},
            '-', {icon: '🗑', label: T('Retirer'), danger: true, run: () => setP({removed: 1}, T('« {p} » retiré de Mes podcasts', {p: p.title}), {removed: 0})}], {title: `${p.kind === 'local' ? '🎙' : '📻'} ${p.title}`});
    }
    async function downloadMany(pid) {
        const eps = (await papi('episodes', {podcast_id: pid, limit: 20})).episodes.filter(e => !e.local && e.audio_url);
        if (!eps.length) return toast(T('Rien à télécharger.'));
        toast(T('⤓ Téléchargement de {n} épisode(s)…', {n: eps.length}));
        let n = 0; for (const e of eps) { try { await post({op: 'download', id: e.id, where: prefs().where}); n++; } catch (err) { toast(err.message, 'error'); break; } }
        toast(T('⤓ {n} épisode(s) téléchargé(s).', {n})); changed();
    }

    /* ═════════ un épisode ═════════ */
    function epRow(e, {ctx = null} = {}) {
        const p = podOf(e.podcast_id), r = ro(), playable = canPlay(e);
        const prog = e.duration && e.position > 5 && !e.played ? Math.min(100, Math.round(e.position / e.duration * 100)) : 0;
        const meta = [day(e.pub_date), e.duration ? mmss(e.duration) : '', e.season ? `S${e.season}` : '', e.episode ? T('ép. {n}', {n: e.episode}) : ''].filter(Boolean).join(' · ');
        const acts = ctx ? `<button type="button" class="button small" data-pc-pickep="${e.id}">📎 ${esc(ctx.pickLabel || T('Choisir'))}</button>` : `
            <button type="button" class="icon-button small" data-pc-play="${e.id}" ${playable ? '' : 'disabled'} title="${esc(playable ? T('Écouter') : T('Pas téléchargé : en consultation, on n’écoute que ce qui est déjà sur l’ordinateur.'))}" aria-label="${esc(T('Écouter'))}">▶</button>
            <button type="button" class="icon-button small" data-pc-queue="${e.id}" ${playable ? '' : 'disabled'} title="${esc(T('À écouter ensuite'))}" aria-label="${esc(T('À écouter ensuite'))}">＋</button>
            ${r ? '' : `${e.local ? `<span class="pc-dl is-on" title="${esc(T('Téléchargé'))}">⤓✓</span>` : e.audio_url ? `<button type="button" class="icon-button small" data-pc-dl="${e.id}" title="${esc(T('Télécharger'))}" aria-label="${esc(T('Télécharger'))}">⤓</button>` : ''}
            <button type="button" class="icon-button small${e.played ? ' is-on' : ''}" data-pc-played="${e.id}" aria-pressed="${!!e.played}" title="${esc(T('Écouté'))}" aria-label="${esc(T('Écouté'))}">✓</button>
            <button type="button" class="icon-button small${e.starred ? ' is-on' : ''}" data-pc-star="${e.id}" aria-pressed="${!!e.starred}" title="${esc(T('⭐ À garder'))}" aria-label="${esc(T('⭐ À garder'))}">${e.starred ? '⭐' : '☆'}</button>
            <button type="button" class="icon-button small" data-pc-attach="${e.id}" title="${esc(T('📎 Rattacher à…'))}" aria-label="${esc(T('📎 Rattacher à…'))}">📎${e.links ? `<small>${e.links}</small>` : ''}</button>`}`;
        return `<li class="pc-ep${e.played ? ' is-played' : ''}" data-pc-ep="${e.id}">
            <div class="pc-ep-main"><button type="button" class="pc-ep-t" data-pc-more="${e.id}" aria-expanded="false">${e.is_new && !e.played ? `<span class="pc-new">${esc(T('nouveau'))}</span> ` : ''}<b>${esc(e.title)}</b></button>
                <small class="pc-meta">${p && !ctx && ui().pod !== e.podcast_id ? `${esc(p.title)} · ` : ''}${esc(meta)}${prog ? ` · ${esc(T('{n} % écouté', {n: prog}))}` : ''}</small>
                ${prog ? `<span class="pc-prog" aria-hidden="true"><i style="width:${prog}%"></i></span>` : ''}
                ${e.excerpt ? `<p class="pc-ex">${esc(e.excerpt)}</p>` : ''}<div class="pc-desc" data-pc-desc hidden></div></div>
            <div class="pc-ep-acts no-export">${acts}</div></li>`;
    }
    async function epAction(b, list) {
        const id = Number(b.dataset.pcPlay || b.dataset.pcQueue || b.dataset.pcDl || b.dataset.pcPlayed || b.dataset.pcStar || b.dataset.pcAttach || b.dataset.pcMore);
        const e = list.find(x => x.id === id); if (!e) return;
        if (b.dataset.pcPlay) { await loadLib(); return ext.ecouter ? ext.ecouter.play(epItem(e)) : toast(T('Active le carré 🎧 Écouter (Réglages → Apparence → « Boutons en haut à droite »).')); }
        if (b.dataset.pcQueue) { await loadLib(); return ext.ecouter?.add(epItem(e)); }
        if (b.dataset.pcMore) {
            const li = b.closest('[data-pc-ep]'), box = li.querySelector('[data-pc-desc]'), open = box.hidden;
            b.setAttribute('aria-expanded', String(open)); box.hidden = !open; li.querySelector('.pc-ex')?.toggleAttribute('hidden', open);
            if (open && !box.dataset.on) { box.dataset.on = '1'; box.innerHTML = `<p class="muted">${window.LCNDA_UI.spinner(T('Chargement…'), {inline: true})}</p>`;
                try { const f = (await papi('episode', {id})).episode; box.innerHTML = `<div class="pc-html">${cleanHtml(f.description) || `<p class="muted">${esc(T('Pas de description.'))}</p>`}</div>
                    <p class="pc-row">${f.link ? `<a class="button small secondary" href="${esc(f.link)}" target="_blank" rel="noopener noreferrer">↗ ${esc(T('Page de l’épisode'))}</a>` : ''}${f.local && !ro() ? `<button type="button" class="button small secondary" data-pc-undl="${id}">🗑 ${esc(T('Effacer le fichier téléchargé'))}</button>` : ''}</p>
                    ${f.link_list?.length ? `<p class="pc-row"><small>📎 ${f.link_list.map(l => `<span class="pc-chip">${esc({person: '👤', investigation: '🔍', place: '📍', artwork: '🎭'}[l.target_type] || '')} ${esc(l.target_title || '#' + l.target_id)}${ro() ? '' : ` <button type="button" class="link-button" data-pc-unlink="${id}" data-t="${esc(l.target_type)}" data-i="${Number(l.target_id)}" aria-label="${esc(T('Détacher'))}" title="${esc(T('Détacher'))}">✕</button>`}</span>`).join(' ')}</small></p>` : ''}`; }
                catch (err) { box.innerHTML = `<p class="muted">${esc(err.message)}</p>`; } }
            return;
        }
        if (ro()) return;
        try {
            if (b.dataset.pcDl) { b.disabled = true; b.textContent = '…'; await post({op: 'download', id, where: prefs().where}); toast(T('⤓ « {t} » téléchargé.', {t: e.title})); changed(); return; }
            if (b.dataset.pcPlayed) { const v = e.played ? 0 : 1; await post({op: 'episode', id, patch: {played: v}}); changed(); undo(v ? T('« {t} » marqué écouté', {t: e.title}) : T('« {t} » marqué pas écouté', {t: e.title}), () => post({op: 'episode', id, patch: {played: 1 - v}}).then(changed)); return; }
            if (b.dataset.pcStar) { await post({op: 'episode', id, patch: {starred: e.starred ? 0 : 1}}); changed(); return; }
            if (b.dataset.pcAttach) return attachMenu(b, e);
        } catch (err) { toast(err.message, 'error'); if (b.dataset.pcDl) { b.disabled = false; b.textContent = '⤓'; } }
    }
    /* 📎 Rattacher à… une fiche (un passage « 📰 Dans les médias »), une enquête, une œuvre, un lieu */
    const PICK = {person: ['👤', 'Une fiche'], investigation: ['🔍', 'Une enquête'], artwork: ['🎭', 'Une œuvre'], place: ['📍', 'Un lieu']};
    function attachMenu(btn, e) {
        UI().menuAt?.(btn, Object.entries(PICK).map(([k, [i, l]]) => ({icon: i, label: T(l), run: async () => {
            const it = await window.LCNDA_PICKER?.openPicker?.({kind: k, title: T('« {t} » : le rattacher à…', {t: e.title})}); if (!it?.id) return;
            await attach(e, k, Number(it.id), it.title || '');
        }})), {title: T('📎 Rattacher à…')});
    }
    async function attach(e, type, id, title) {
        try {
            await post({op: 'link', episode_id: e.id, type, target_id: id, title});
            const back = () => post({op: 'unlink', episode_id: e.id, type, target_id: id}).then(changed);
            if (type === 'person' && ext.blocs?.open) {
                const p = podOf(e.podcast_id); const pages = e.duration ? new Date(e.duration * 1000).toISOString().slice(e.duration >= 3600 ? 11 : 14, 19) : '';
                ext.blocs.open({kind: 'press_item', pid: id, add: true, preset: {medium: 'podcast', ptype: 'interview', title: e.title, outlet: p?.title || e.podcast || '', date: String(e.pub_date || '').slice(0, 10), pages, url: e.link || ''}});
                toast(T('Rattaché à « {t} » : vérifie le passage puis enregistre-le (📰 Dans les médias).', {t: title}));
            } else undo(T('« {e} » rattaché à « {t} »', {e: e.title, t: title}), back);
            changed();
        } catch (err) { toast(err.message, 'error'); }
    }

    /* ═════════ ⤒ Importer un podcast ═════════ */
    async function uploadAudio(files, pid) {
        const st = A().state || {}, ids = [];
        for (const f of files) {
            const fd = new FormData(); fd.append('person_id', String(pid)); fd.append('csrf', st.csrf || ''); fd.append('title', f.name.replace(/\.[^.]+$/, '')); fd.append('files[]', f, f.name);
            const r = await fetch('upload.php', {method: 'POST', body: fd, headers: {'X-CSRF-Token': st.csrf || '', ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
            const j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
            if (!r.ok || j.error) throw new Error(j.error || T('Envoi impossible'));
            (j.media || []).forEach(m => { const id = Number(m?.id || m); if (id) ids.push(id); });
        }
        return ids;
    }
    function folderLabel(id) { const F = FT(), d = fdata(); if (!id || !F) return `🗂 ${T('Sans dossier')}`; return '📁 ' + F.pathOf(d, id).map(x => F.folderById(d, x)?.name).filter(Boolean).join(' › '); }
    /** la fenêtre ; ctx : {type: 'person'|'investigation'|'place'|'artwork'|'media', id, name, pickLabel, onPick(ep, pod)} */
    async function importDialog(ctx = {}) {
        if (ro()) return toast(T('Mode consultation : on regarde, on ne change rien.'), 'error');
        if (!ext.openDialog) return toast(T('La fenêtre n’est pas encore prête. Réessaie dans un instant.'), 'error');
        await loadLib().catch(() => {});
        const P = prefs(); let folder = ctx.type ? '' : (ui().sel && /^f_/.test(ui().sel) ? ui().sel : '');
        const radios = (name, items, cur) => `<div class="pc-radios" role="radiogroup">${items.map(([v, l, a, b]) => `<label><input type="radio" name="${name}" value="${v}"${v === cur ? ' checked' : ''}><span><b>${esc(T(l))}</b>${pc(a, b)}</span></label>`).join('')}</div>`;
        const mine = (LIB?.podcasts || []).filter(p => p.count);
        const body = `<div class="pc-imp">
            ${ctx.name ? `<p class="pc-for">${esc(T('Pour : {n}', {n: ctx.name}))}</p>` : ''}
            <label class="pc-lab" for="pc-imp-url">${esc(T('L’adresse du podcast (son flux RSS, ou la page de l’émission)'))}</label>
            <div class="pc-row"><input type="url" id="pc-imp-url" data-pc-url placeholder="https://…/feed.xml" autocomplete="off" inputmode="url"><button type="button" class="button" data-pc-go>＋ ${esc(T('Ajouter'))}</button></div>
            <p class="pc-hint">${esc(T('Collée depuis le site de l’émission. Si c’est une page, l’app y cherche le flux annoncé.'))}</p>
            <div class="pc-row"><label class="button small secondary">📄 ${esc(T('Importer une liste (OPML)'))}<input type="file" accept=".opml,.xml,text/xml,text/x-opml" data-pc-opml hidden></label>
                <button type="button" class="button small secondary" data-pc-local>🎵 ${esc(T('Des fichiers son de mon ordinateur'))}</button><input type="file" accept="audio/*" multiple hidden data-pc-localf></div>
            ${mine.length && ctx.type ? `<details class="pc-mine"><summary>🎧 ${esc(T('Ou un podcast déjà dans Mes podcasts'))}</summary><div class="pc-row">${mine.map(p => `<button type="button" class="button small secondary" data-pc-usepod="${p.id}">${esc(p.title)}</button>`).join('')}</div></details>` : ''}
            <p class="pc-row">${esc(T('Ranger dans'))} <b data-pc-folder>${esc(folderLabel(folder))}</b> <button type="button" class="link-button" data-pc-chfolder>${esc(T('changer'))}</button></p>
            <h4>${esc(T('Les épisodes'))}</h4>${radios('pc-dl', [['stream', 'Les écouter en ligne', 'ne prend pas de place', 'il faut internet pour écouter'], ['new', 'Télécharger les nouveaux', 'écoute sans internet, gardés pour toujours', 'prend de la place (environ 30 Mo par heure)'], ['pick', 'Télécharger seulement ceux que je choisis', 'juste ce qui compte', 'un clic de plus']], P.dl)}
            <details class="pc-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} <span aria-hidden="true">▸</span></summary><h4>${esc(T('Quand chercher les nouveaux épisodes ?'))}</h4>
                ${radios('pc-when', [['open', 'Quand j’ouvre Mes podcasts', 'à jour quand tu en as besoin', '—'], ['click', 'Seulement quand je clique ↻', 'aucune connexion sans toi', 'il faut y penser'], ['daily', 'Une fois par jour, en arrière-plan', 'toujours prêt', 'l’app se connecte toute seule']], P.when)}</details>
            <p class="pc-note">${esc(T('Internet seulement quand tu ajoutes, actualises ou écoutes un podcast : l’app lit le flux que l’émission publie pour ça, avec un nom d’application clair. Pas d’annuaire de podcasts en ligne : on colle l’adresse, ou on importe une liste OPML (exportée par toutes les applis de podcasts). Rien de ta généalogie n’est envoyé.'))}</p>
            <div class="pc-out" data-pc-out aria-live="polite"></div></div>`;
        ext.openDialog({eyebrow: T('🎧 PODCASTS'), title: T('⤒ Importer un podcast'), wide: true, submitLabel: 'Fermer', body, onSubmit: () => true, onOpen: d => {
            d.classList.add('pc-dlg'); const $ = s => d.querySelector(s), out = $('[data-pc-out]');
            const say = (h, err = false) => { out.innerHTML = `<p class="${err ? 'pc-err' : 'pc-ok'}">${h}</p>`; };
            d.addEventListener('change', e => { if (e.target.name === 'pc-dl') setPref({dl: e.target.value}); if (e.target.name === 'pc-when') setPref({when: e.target.value}); });
            const showEps = async (pod, created) => {
                if (!ctx.type) { say(`✓ ${esc(T('« {p} » ajouté : {n} épisode(s).', {p: pod.title, n: pod.count}))} <button type="button" class="link-button" data-pc-openlib>${esc(T('Ouvrir Mes podcasts'))}</button>`); return; }
                if (ctx.type === 'artwork') { say(`✓ ${esc(T('« {p} » : {n} épisode(s).', {p: pod.title, n: pod.count}))} <button type="button" class="button small" data-pc-fill="${pod.id}">📂 ${esc(T('Remplir les saisons et les épisodes'))}</button>`); return; }
                const l = (await papi('episodes', {podcast_id: pod.id, limit: 200})).episodes;
                out.innerHTML = `<p class="pc-ok">✓ ${esc(T('Choisis l’épisode :'))}</p><input type="search" class="pc-epq" data-pc-epq placeholder="${esc(T('Chercher un épisode…'))}" aria-label="${esc(T('Chercher un épisode…'))}"><ul class="pc-eps is-pick">${l.map(e => epRow(e, {ctx})).join('')}</ul>`;
                out._eps = l; out._pod = pod; void created;
            };
            const add = async url => {
                const go = $('[data-pc-go]'); go.disabled = true; say(esc(T('Lecture du flux…')));
                try { const r = await post({op: 'add', url, folder, dl_mode: d.querySelector('[name=pc-dl]:checked')?.value || 'stream'}); await loadLib(true); changed();
                    if (r.already) say(esc(T('« {p} » est déjà dans Mes podcasts.', {p: r.podcast?.title || ''})));
                    if (r.podcast) { await showEps(r.podcast, !r.already); if (!r.already && !ctx.type) undo(T('« {p} » ajouté à Mes podcasts', {p: r.podcast.title}), () => post({op: 'podcast', id: r.podcast.id, patch: {removed: 1}}).then(changed)); }
                } catch (err) { say(esc(err.message), true); } finally { go.disabled = false; }
            };
            $('[data-pc-go]').addEventListener('click', () => { const v = $('[data-pc-url]').value.trim(); if (!v) return UI().fail ? UI().fail($('[data-pc-url]'), T('Colle une adresse qui commence par http:// ou https://.')) : say(esc(T('Colle une adresse qui commence par http:// ou https://.')), true); add(v); });
            $('[data-pc-url]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-pc-go]').click(); } });
            $('[data-pc-opml]').addEventListener('change', async e => {
                const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
                try { const {feeds} = await post({op: 'opml_parse', text: (window.LCNDA_SHEET?.decodeBytes ? window.LCNDA_SHEET.decodeBytes(await f.arrayBuffer()).text : await f.text()).replace(/^(\s*<\?xml[^>]*?\bencoding\s*=\s*["'])[^"']*/i, '$1UTF-8')}); if (!feeds.length) return say(esc(T('Aucun podcast dans cette liste.')), true);
                    // les dossiers de la liste deviennent des dossiers (sous le dossier choisi)
                    const F = FT(); const made = new Map();
                    if (F && feeds.some(x => x.path.length)) { await fcommit(T('Dossiers de la liste OPML créés'), w => { feeds.forEach(x => { let parent = folder || null, key = ''; x.path.forEach(nm => { key += '/' + nm; if (!made.has(key)) { const id = F.newId(); made.set(key, id); w.folders.push({id, name: F.cleanName(nm) || T('Dossier'), parent}); } parent = made.get(key); }); }); }); }
                    let ok = 0, bad = 0;
                    for (const [i, x] of feeds.entries()) { say(esc(T('{i} / {n} : {t}…', {i: i + 1, n: feeds.length, t: x.title || x.url})));
                        try { await post({op: 'add', url: x.url, folder: x.path.length ? made.get('/' + x.path.join('/')) || folder : folder, dl_mode: 'stream'}); ok++; } catch (_) { bad++; } }
                    await loadLib(true); changed(); say(esc(T('✓ {ok} podcast(s) ajouté(s), {bad} sans réponse.', {ok, bad})));
                } catch (err) { say(esc(err.message), true); }
            });
            $('[data-pc-local]').addEventListener('click', () => $('[data-pc-localf]').click());
            $('[data-pc-localf]').addEventListener('change', async e => {
                const files = [...(e.target.files || [])].filter(f => /^audio\//.test(f.type)); e.target.value = ''; if (!files.length) return;
                let pid = ctx.type === 'person' ? Number(ctx.id) : Number(A().state?.currentPersonId) || Number(A().sosaRootId?.()) || 0;
                if (!pid) { const it = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', title: T('Les médias de quelle personne ?')}); pid = Number(it?.id) || 0; } if (!pid) return;
                const title = (await A().askText({title: T('🎙 Un podcast fait de fichiers son'), message: T('Son nom dans Mes podcasts (les fichiers vont aussi dans les médias).'), value: T('Mes sons'), okLabel: T('Importer')}) || '').trim(); if (!title) return;
                try { say(esc(T('Envoi de {n} fichier(s)…', {n: files.length}))); const ids = await uploadAudio(files, pid); const r = await post({op: 'local_add', title, media_ids: ids, folder}); await loadLib(true); changed(); await showEps(r.podcast, true); }
                catch (err) { say(esc(err.message), true); }
            });
            $('[data-pc-chfolder]').addEventListener('click', ev => UI().menuAt?.(ev.currentTarget, folderPickItems(f => { folder = f; $('[data-pc-folder]').textContent = folderLabel(f); }), {title: T('Ranger dans')}));
            d.addEventListener('click', async ev => {
                const u = ev.target.closest('[data-pc-usepod]'); if (u) { const p = podOf(u.dataset.pcUsepod); if (p) showEps(p, false); return; }
                if (ev.target.closest('[data-pc-openlib]')) { d.close?.(); openLibrary(); return; }
                const fl = ev.target.closest('[data-pc-fill]'); if (fl) { fl.disabled = true; try { await ctx.onFill?.(Number(fl.dataset.pcFill)); d.close?.(); } catch (err) { if (err?.message) say(esc(err.message), true); fl.disabled = false; } return; }
                const pk = ev.target.closest('[data-pc-pickep]'); if (pk) { const e = (out._eps || []).find(x => x.id === Number(pk.dataset.pcPickep)); if (!e) return; d.close?.(); if (ctx.onPick) ctx.onPick(e, out._pod); else await attach(e, ctx.type, Number(ctx.id), ctx.name || ''); return; }
                const m = ev.target.closest('[data-pc-more]'); if (m && out._eps) epAction(m, out._eps);
            });
            d.addEventListener('input', ev => { if (!ev.target.matches('[data-pc-epq]')) return; const q = ev.target.value.trim().toLowerCase(); out.querySelectorAll('[data-pc-ep]').forEach(li => { li.hidden = !!q && !li.textContent.toLowerCase().includes(q); }); });
            setTimeout(() => $('[data-pc-url]')?.focus(), 50);
        }});
    }

    /* ═════════ 🎧 Mes podcasts (Listes → Médias et documents) ═════════ */
    const LIST = ['podcasts', '04b2', T('🎧 Mes podcasts')];
    function openLibrary(o = {}) { const S = A().state; if (!S) return; if (o.pod != null) setUi({pod: Number(o.pod) || 0}); S.listType = 'podcasts'; A().setModule?.('listes'); }
    let lastOpenRefresh = 0, EPS = [];
    async function render(token, {keep = false} = {}) {
        const a = A(), S = a.state, ws = a.$?.('#workspace') || document.getElementById('workspace'), ok = () => token === S.workspaceToken && S.module === 'listes' && S.listType === 'podcasts';
        if (!ws) return;
        const scroll = keep ? (document.scrollingElement?.scrollTop || 0) : 0;
        if (!keep) ws.innerHTML = `<section class="page pc-page">${UI().spinner ? UI().spinner(T('Chargement…')) : ''}</section>`;
        try { await loadLib(!keep || !LIB); } catch (err) { if (ok()) ws.innerHTML = `<section class="page">${a.empty(err.message)}</section>`; return; }
        if (!ok()) return;
        const u = ui(), r = ro(), F = FT(), d = fdata(), closed = new Set(d.closed || []);
        if (u.pod && !podOf(u.pod)) setUi({pod: 0});
        if (u.sel && u.sel !== 'all' && F && !F.folderById(d, u.sel)) setUi({sel: ''});
        const U = ui(), pod = podOf(U.pod), search = !!(U.q || U.filter);
        const count = id => { if (!F) return 0; const ids = new Set([id]); d.folders.forEach(f => { if (F.isInside(d, f.id, id)) ids.add(f.id); }); return LIB.podcasts.filter(p => ids.has(p.folder)).length; };
        const newIn = id => { const ids = new Set([id]); if (F) d.folders.forEach(f => { if (F.isInside(d, f.id, id)) ids.add(f.id); }); return LIB.podcasts.filter(p => ids.has(p.folder)).reduce((n, p) => n + p.new, 0); };
        const fico = f => (f.color ? `<span class="pc-fsw" style="--pc-fc:${esc(f.color)}" aria-hidden="true"></span>` : '<span aria-hidden="true">📁</span>');
        const row = (f, dep) => { const kids = F.childrenOf(d, f.id), open = !closed.has(f.id), n = count(f.id), nn = newIn(f.id);
            return `<li><div class="pc-frow${U.sel === f.id && !pod ? ' is-sel' : ''}" data-pc-drop="${esc(f.id)}"${r ? '' : ` draggable="true" data-pc-fdrag="${esc(f.id)}"`} style="--pc-dep:${dep}">
                ${kids.length ? `<button type="button" class="pc-fcar" data-pc-ftog="${esc(f.id)}" aria-expanded="${open}" aria-label="${esc(T(open ? 'Replier le dossier' : 'Déplier le dossier'))}">${open ? '▾' : '▸'}</button>` : '<span class="pc-fcar" aria-hidden="true"></span>'}
                <button type="button" class="pc-fname" data-pc-fsel="${esc(f.id)}">${fico(f)} <span class="pc-fnm">${esc(f.name)}</span> <small>${n}${nn ? ` · ${esc(T('{n} nouveau(x)', {n: nn}))}` : ''}</small></button>
                ${r ? '' : `<button type="button" class="icon-button small pc-fmenu" data-pc-fmenu="${esc(f.id)}" aria-label="${esc(T('Le dossier « {f} »', {f: f.name}))}" aria-haspopup="menu">⋯</button>`}</div>
                ${kids.length && open ? `<ul>${kids.map(k => row(k, dep + 1)).join('')}</ul>` : ''}</li>`; };
        const loose = LIB.podcasts.filter(p => !p.folder).length;
        const tree = `<nav class="pc-tree" aria-label="${esc(T('Dossiers des podcasts'))}"><div class="pc-thead"><b>📁 ${esc(T('Dossiers'))}</b>${r || !F ? '' : `<button type="button" class="button small secondary" data-pc-fnew>＋ ${esc(T('Dossier'))}</button>`}</div>
            <ul class="pc-froot"><li><div class="pc-frow${U.sel === 'all' && !pod && !search ? ' is-sel' : ''}"><span class="pc-fcar" aria-hidden="true"></span><button type="button" class="pc-fname" data-pc-fsel="all">🗂 <span class="pc-fnm">${esc(T('Tous les podcasts'))}</span> <small>${LIB.podcasts.length}</small></button></div></li>
            <li><div class="pc-frow${U.sel === '' && !pod && !search ? ' is-sel' : ''}" data-pc-drop=""><span class="pc-fcar" aria-hidden="true"></span><button type="button" class="pc-fname" data-pc-fsel="">·· <span class="pc-fnm">${esc(T('Sans dossier'))}</span> <small>${loose}</small></button></div></li>
            ${F ? F.childrenOf(d, null).map(f => row(f, 0)).join('') : ''}</ul></nav>`;
        const filters = [['', T('Tous')], ['new', T('Nouveaux')], ['unfinished', T('Pas finis')], ['local', T('Téléchargés')], ['star', '⭐']];
        const bar = `<div class="pc-bar"><input type="search" class="pc-q" data-pc-q value="${esc(U.q)}" placeholder="${esc(T('Chercher dans les titres et les descriptions…'))}" aria-label="${esc(T('Chercher un épisode'))}">
            <span class="ui-filters pc-filt" role="group" aria-label="${esc(T('Filtrer les épisodes'))}">${filters.map(([k, l]) => `<button type="button" class="${U.filter === k ? 'is-active' : ''}" data-pc-filter="${k}" aria-pressed="${U.filter === k}">${esc(l)}</button>`).join('')}</span></div>`;
        let main = '';
        if (pod || search) {
            const q = {limit: 150, order: prefs().order, ...(pod ? {podcast_id: pod.id} : {}), ...(U.filter ? {filter: U.filter} : {}), ...(U.q ? {q: U.q} : {})};
            let res = {episodes: [], total: 0}; try { res = await papi('episodes', q); } catch (err) { toast(err.message, 'error'); } if (!ok()) return;
            EPS = res.episodes;
            const head = pod ? `<div class="pc-phead">${coverHtml(pod, 'pc-cov is-big')}<div class="pc-pwhat"><p class="pc-crumb"><button type="button" class="link-button" data-pc-back>← ${esc(pod.folder ? folderLabel(pod.folder) : T('Mes podcasts'))}</button></p><h3>${esc(pod.title)}</h3><small>${esc([pod.author, T('{n} épisode(s)', {n: pod.count}), pod.new ? T('{n} nouveau(x)', {n: pod.new}) : ''].filter(Boolean).join(' · '))}</small>${pod.last_error ? `<p class="pc-err">⚠ ${esc(pod.last_error)}</p>` : ''}</div>
                <div class="pc-pacts">${pod.link ? `<a class="button small secondary" href="${esc(pod.link)}" target="_blank" rel="noopener noreferrer" title="${esc(T('Le site de l’émission'))}">↗</a>` : ''}${r ? '' : `<button type="button" class="button small secondary" data-pc-pmenu="${pod.id}" aria-label="${esc(T('Le podcast « {p} »', {p: pod.title}))}" aria-haspopup="menu">⋯</button>`}</div></div>` : `<p class="pc-crumb"><b>${esc(T('{n} épisode(s)', {n: res.total}))}</b> <button type="button" class="link-button" data-pc-clear>${esc(T('Vider la recherche'))}</button></p>`;
            main = `${head}${EPS.length ? `<ul class="pc-eps">${EPS.map(e => epRow(e)).join('')}</ul>${res.total > EPS.length ? `<p class="muted">${esc(T('… et {n} de plus : affine la recherche.', {n: res.total - EPS.length}))}</p>` : ''}` : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🎧</span><span class="empty-line-text">${esc(T('Aucun épisode ici.'))}</span></p>`}`;
        } else {
            const sel = U.sel, isF = /^f_/.test(sel);
            const subs = F && sel !== 'all' ? F.childrenOf(d, isF ? sel : null) : [];
            const pods = LIB.podcasts.filter(p => sel === 'all' || (p.folder || '') === sel);
            const crumb = isF && F ? `<p class="pc-crumb"><button type="button" class="link-button" data-pc-fsel="">🎧 ${esc(T('Mes podcasts'))}</button>${F.pathOf(d, sel).map((id, i, l) => ` › ${i === l.length - 1 ? `<b>${esc(F.folderById(d, id)?.name)}</b>` : `<button type="button" class="link-button" data-pc-fsel="${esc(id)}">${esc(F.folderById(d, id)?.name)}</button>`}`).join('')}</p>` : '';
            const tile = p => `<div class="pc-tile"${r ? '' : ` draggable="true" data-pc-drag="${p.id}"`}><button type="button" class="pc-tbtn" data-pc-open="${p.id}">${coverHtml(p)}<span class="pc-tw"><b>${esc(p.title)}</b><small>${esc([T('{n} ép.', {n: p.count}), p.new ? T('{n} nouveau(x)', {n: p.new}) : '', p.no_refresh ? '🔕' : '', p.last_error ? '⚠' : ''].filter(Boolean).join(' · '))}</small></span></button>${r ? '' : `<button type="button" class="icon-button small" data-pc-pmenu="${p.id}" aria-label="${esc(T('Le podcast « {p} »', {p: p.title}))}" aria-haspopup="menu">⋯</button>`}</div>`;
            main = `${crumb}${subs.length ? `<div class="pc-subs">${subs.map(f => `<button type="button" class="pc-sub" data-pc-fsel="${esc(f.id)}" data-pc-drop="${esc(f.id)}">${fico(f)} ${esc(f.name)} <small>${count(f.id)}</small></button>`).join('')}${r || !isF ? '' : `<button type="button" class="pc-sub is-add" data-pc-fnewhere>＋ ${esc(T('Sous-dossier'))}</button>`}</div>` : (isF && !r ? `<div class="pc-subs"><button type="button" class="pc-sub is-add" data-pc-fnewhere>＋ ${esc(T('Sous-dossier'))}</button></div>` : '')}
                ${pods.length ? `<div class="pc-tiles" data-pc-drop="${esc(sel === 'all' ? '' : sel)}">${pods.map(tile).join('')}</div>` : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📻</span><span class="empty-line-text">${esc(LIB.podcasts.length ? T('Ce dossier est vide : glisse un podcast sur un dossier, ou ⋯ → « Ranger dans… ».') : r ? T('Aucun podcast.') : T('Aucun podcast pour l’instant : « ⤒ Importer un podcast… » avec l’adresse de son flux.'))}</span></p>`}`;
        }
        const P = prefs();
        const advanced = r ? '' : `<details class="pc-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} <span aria-hidden="true">▸</span></summary>
            <h4>${esc(T('Où ranger les épisodes téléchargés'))}</h4><div class="pc-radios">${[['media', 'Avec les médias', 'on les retrouve dans Médias, on peut les rattacher à une fiche', 'ils se mêlent à tes documents'], ['folder', 'Dans un dossier à part (media/podcasts)', 'les médias restent rangés', 'ils ne sont pas dans la liste des médias']].map(([v, l, a2, b2]) => `<label><input type="radio" name="pc-where" value="${v}"${P.where === v ? ' checked' : ''}><span><b>${esc(T(l))}</b>${pc(a2, b2)}</span></label>`).join('')}</div>
            <h4>${esc(T('Les épisodes écoutés'))}</h4><div class="pc-radios">${[['keep', 'Les garder', 'tout reste', 'la place se remplit'], ['purge', 'Les effacer 30 jours après l’écoute (pas les ⭐)', 'la place se libère toute seule', 'il faut les retélécharger pour réécouter']].map(([v, l, a2, b2]) => `<label><input type="radio" name="pc-purge" value="${v}"${(P.purge ? 'purge' : 'keep') === v ? ' checked' : ''}><span><b>${esc(T(l))}</b>${pc(a2, b2)}</span></label>`).join('')}</div>
            <h4>${esc(T('Ordre'))}</h4><div class="pc-radios">${[['new', 'Du plus récent au plus ancien', 'les nouveautés d’abord', 'une série se lit à l’envers'], ['old', 'Du plus ancien au plus récent', 'pour les séries à suivre dans l’ordre', 'les nouveautés sont en bas']].map(([v, l, a2, b2]) => `<label><input type="radio" name="pc-order" value="${v}"${P.order === v ? ' checked' : ''}><span><b>${esc(T(l))}</b>${pc(a2, b2)}</span></label>`).join('')}</div>
            <h4>${esc(T('Quand chercher les nouveaux épisodes ?'))}</h4><div class="pc-radios">${[['open', 'Quand j’ouvre Mes podcasts', 'à jour quand tu en as besoin', '—'], ['click', 'Seulement quand je clique ↻', 'aucune connexion sans toi', 'il faut y penser'], ['daily', 'Une fois par jour, en arrière-plan', 'toujours prêt', 'l’app se connecte toute seule']].map(([v, l, a2, b2]) => `<label><input type="radio" name="pc-when" value="${v}"${P.when === v ? ' checked' : ''}><span><b>${esc(T(l))}</b>${pc(a2, b2)}</span></label>`).join('')}</div></details>`;
        const head = UI().pageHeader ? UI().pageHeader({icon: '🎧', title: T('Mes podcasts'), where: T('LISTES'), help: esc(T('Tes podcasts en dossiers et sous-dossiers. Glisse un podcast sur un dossier pour le ranger. ▶ écoute dans le carré 🎧, qui continue quand tu changes d’écran.')),
            primary: r ? '' : `<button type="button" class="button" data-pc-import>⤒ ${esc(T('Importer un podcast…'))}</button>`,
            actions: r ? [] : [`<button type="button" class="button secondary" data-pc-refresh>↻ ${esc(T('Actualiser'))}</button>`, `<button type="button" class="button secondary" data-pc-opmlx>⤓ ${esc(T('Exporter ma liste en OPML'))}</button>`]}) : `<h2>🎧 ${esc(T('Mes podcasts'))}</h2>`;
        ws.innerHTML = `<section class="page pc-page">${head}<p class="pc-status muted" data-pc-status aria-live="polite"></p>
            <div class="pc-layout">${tree}<div class="pc-main" data-pc-main>${bar}${main}</div></div>${advanced}</section>`;
        if (keep) document.scrollingElement?.scrollTo?.(0, scroll);
        bind(ws.querySelector('.pc-page'), token);
        // ↻ à l'ouverture (réglage par défaut) : seulement les flux pas lus depuis 30 min ; jamais pour un invité
        if (!keep && !r && P.when === 'open' && Date.now() - lastOpenRefresh > 5 * 60000 && LIB.podcasts.some(p => p.kind === 'feed' && !p.no_refresh)) {
            lastOpenRefresh = Date.now(); const st = ws.querySelector('[data-pc-status]');
            refreshPods(null, st).then(res => { if (P.purge) post({op: 'purge', days: 30}).catch(() => {}); if (res.new_ids.length && ok()) render(token, {keep: true}); }).catch(err => { if (st) st.textContent = err.message; });
        }
    }
    function bind(page, token) {
        if (!page) return; const rr = () => render(token, {keep: true});
        page.addEventListener('click', async e => {
            const t = e.target;
            const b = t.closest('[data-pc-play],[data-pc-queue],[data-pc-dl],[data-pc-played],[data-pc-star],[data-pc-attach],[data-pc-more]'); if (b) return epAction(b, EPS);
            const un = t.closest('[data-pc-unlink]'); if (un) { try { await post({op: 'unlink', episode_id: Number(un.dataset.pcUnlink), type: un.dataset.t, target_id: Number(un.dataset.i)}); toast(T('Détaché.')); changed(); } catch (err) { toast(err.message, 'error'); } return; }
            const ud = t.closest('[data-pc-undl]'); if (ud) { try { await post({op: 'undownload', id: Number(ud.dataset.pcUndl)}); toast(T('Fichier effacé : l’épisode s’écoute de nouveau en ligne.')); changed(); } catch (err) { toast(err.message, 'error'); } return; }
            const fs = t.closest('[data-pc-fsel]'); if (fs) { setUi({sel: fs.dataset.pcFsel, pod: 0, q: '', filter: ''}); return rr(); }
            const ft = t.closest('[data-pc-ftog]'); if (ft) { const id = ft.dataset.pcFtog, c = new Set(ui().closed || []); c.has(id) ? c.delete(id) : c.add(id); setUi({closed: [...c]}); return rr(); }
            const fm = t.closest('[data-pc-fmenu]'); if (fm) return folderMenu(fm, fm.dataset.pcFmenu);
            const pm = t.closest('[data-pc-pmenu]'); if (pm) return podMenu(pm, Number(pm.dataset.pcPmenu));
            const op = t.closest('[data-pc-open]'); if (op) { setUi({pod: Number(op.dataset.pcOpen), q: '', filter: ''}); const p = podOf(op.dataset.pcOpen); if (p?.new && !ro()) { /* « nouveau » reste jusqu'à l'écoute */ } return rr(); }
            const fl = t.closest('[data-pc-filter]'); if (fl) { setUi({filter: fl.dataset.pcFilter}); return rr(); }
            if (t.closest('[data-pc-back]')) { setUi({pod: 0}); return rr(); }
            if (t.closest('[data-pc-clear]')) { setUi({q: '', filter: ''}); return rr(); }
            if (t.closest('[data-pc-fnew]')) return fnew('');
            if (t.closest('[data-pc-fnewhere]')) return fnew(/^f_/.test(ui().sel) ? ui().sel : '');
            if (t.closest('[data-pc-import]')) return importDialog({});
            if (t.closest('[data-pc-refresh]')) { const st = page.querySelector('[data-pc-status]'); lastOpenRefresh = Date.now(); try { const ids = ui().pod ? [ui().pod] : null; await refreshPods(ids, st); rr(); } catch (err) { toast(err.message, 'error'); } return; }
            if (t.closest('[data-pc-opmlx]')) return exportOpml();
        });
        let qT = 0; page.querySelector('[data-pc-q]')?.addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { setUi({q: e.target.value.trim()}); rr().then?.(() => { const q = document.querySelector('.pc-page [data-pc-q]'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }); }, 350); });
        page.addEventListener('change', e => { const n = e.target.name; if (n === 'pc-where') setPref({where: e.target.value}); if (n === 'pc-purge') setPref({purge: e.target.value === 'purge'}); if (n === 'pc-order') { setPref({order: e.target.value}); rr(); } if (n === 'pc-when') setPref({when: e.target.value}); if (/^pc-/.test(n || '')) toast(T('Réglage enregistré.')); });
        if (ro()) return;
        // glisser : un podcast ou un dossier sur un dossier
        let drag = null;
        page.addEventListener('dragstart', e => { const p = e.target.closest?.('[data-pc-drag]'), f = e.target.closest?.('[data-pc-fdrag]'); if (!p && !f) return; drag = p ? {pod: Number(p.dataset.pcDrag)} : {folder: f.dataset.pcFdrag}; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'lcnda-podcast'); } catch (_) {} });
        page.addEventListener('dragover', e => { const z = drag && e.target.closest?.('[data-pc-drop]'); if (!z) return; e.preventDefault(); page.querySelectorAll('.is-drop').forEach(x => x !== z && x.classList.remove('is-drop')); z.classList.add('is-drop'); });
        page.addEventListener('dragleave', e => { e.target.closest?.('[data-pc-drop]')?.classList.remove('is-drop'); });
        page.addEventListener('drop', e => { const z = e.target.closest?.('[data-pc-drop]'); page.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); if (!z || !drag) return; e.preventDefault(); const to = z.dataset.pcDrop || ''; const g = drag; drag = null;
            if (g.pod) { if ((podOf(g.pod)?.folder || '') !== to) movePods([g.pod], to); } else if (g.folder && g.folder !== to) fmoveFolder(g.folder, to); });
        page.addEventListener('dragend', () => { drag = null; page.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); });
    }
    async function exportOpml() {
        try {
            const r = await fetch('api.php?action=podcasts&op=opml', {credentials: 'same-origin', headers: typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {}});
            if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || T('Export impossible.'));
            const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'mes-podcasts.opml'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
            toast(T('⤓ Ta liste est prête : à reprendre dans une autre appli de podcasts.'));
        } catch (err) { toast(err.message, 'error'); }
    }
    // la liste dans Listes (groupe « Médias et documents », après « Audios »)
    const regList = () => { const L = A()?.defaultListTypes; if (Array.isArray(L) && !L.some(x => x[0] === LIST[0])) { const i = L.findIndex(x => x[0] === 'audios'); L.splice(i < 0 ? L.length : i + 1, 0, LIST); } };
    const handler = () => {
        const g = (ext.listGroupDefaults || []).find(x => x[0] === 'g_docs'); if (g && Array.isArray(g[3]) && !g[3].includes(LIST[0])) { const i = g[3].indexOf('audios'); g[3].splice(i < 0 ? g[3].length : i + 1, 0, LIST[0]); }
        let f = ext.listHandler; for (let n = 0; f && n < 50; n++, f = f._prev) if (f._pc) return; // déjà dans la chaîne
        const prev = ext.listHandler, h = type => (type === LIST[0] ? (tok => render(tok)) : prev?.(type) || null); h._pc = true; h._prev = prev; ext.listHandler = h; };
    regList(); handler(); document.addEventListener('DOMContentLoaded', () => { regList(); handler(); setTimeout(handler, 0); setTimeout(handler, 1500); }, {once: true});

    /* ═════════ 🎧 le widget « Nouveaux épisodes » ═════════ */
    const W = ['pc_new', '🎧 Nouveaux épisodes', '6', 6, 'media', 'Les derniers épisodes pas encore écoutés de tes podcasts : ▶ les écoute dans le carré 🎧 Écouter, ＋ les met dans la file. Rien n’est cherché sur Internet par le widget.'];
    async function fillWidget(box) {
        const lim = Math.max(1, Math.min(30, Number(box.dataset.limit) || 6));
        try { await loadLib(); const l = (await papi('new', {limit: lim})).episodes; box._eps = l;
            box.innerHTML = l.length ? `<ul class="pc-eps is-w">${l.map(e => epRow(e)).join('')}</ul>` : (A().emptyState ? A().emptyState({icon: '🎧', text: T('Aucun nouvel épisode.'), action: ro() ? null : {label: T('⤒ Importer un podcast…'), attrs: 'data-pc-wimport'}}) : `${window.LCNDA_APP.empty(T('Aucun nouvel épisode.'))}`);
        } catch (err) { box.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
    }
    ext.dashboard = ext.dashboard || {}; ext.dashboardConfig = ext.dashboardConfig || {};
    ext.dashboard.pc_new = {render: (index, w, span) => {
        const id = 'pcw-' + Math.random().toString(36).slice(2, 8), lim = Number(w?.limit) || 6;
        setTimeout(() => { const box = document.getElementById(id); if (box && !box.dataset.on) { box.dataset.on = '1'; fillWidget(box);
            box.addEventListener('click', e => { const b = e.target.closest('[data-pc-play],[data-pc-queue],[data-pc-dl],[data-pc-played],[data-pc-star],[data-pc-attach],[data-pc-more]'); if (b) return epAction(b, box._eps || []); if (e.target.closest('[data-pc-wimport]')) importDialog({}); }); } }, 0);
        return A().card(index, T(W[1]), '', `<div class="pc-w" id="${id}" data-pc-widget data-limit="${lim}">${UI().skeleton ? UI().skeleton(3) : ''}</div>`, span, `<button type="button" class="button small secondary" data-pc-wlib title="${esc(T('Mes podcasts'))}">🎧 ${esc(T('Mes podcasts'))}</button>`);
    }};
    document.addEventListener('click', e => { if (e.target.closest?.('[data-pc-wlib]')) openLibrary(); });
    ext.widgetFamilies = Object.assign(ext.widgetFamilies || {}, {[W[0]]: W[4]});
    const regWidget = () => { const app = A(); if (!app?.defaultDashboardBlocks) return false; if (!app.defaultDashboardBlocks.some(x => x[0] === W[0])) app.defaultDashboardBlocks.push([W[0], W[1]]);
        if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[W[0]] = W[2]; if (app.defaultDashboardBlockLimits) app.defaultDashboardBlockLimits[W[0]] = W[3]; if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[W[0]] = W[5]; return true; };
    if (!regWidget()) document.addEventListener('DOMContentLoaded', regWidget, {once: true});

    /* ═════════ partout : fiche, enquête, œuvre, médias ═════════ */
    // 👤 la fiche : « 📰 Dans les médias » → « ＋ Un épisode de podcast »
    // (aussi depuis decorate() : les blocs loin de l'écran ne sont dessinés qu'en y arrivant, app-fiche-lazy.js)
    const personButtons = () => {
        if (ro()) return;
        document.querySelectorAll('#workspace [data-bl-open="press"][data-pid]').forEach(btn => {
            const pid = Number(btn.dataset.pid); if (!pid) return;
            if (btn.parentElement.querySelector('[data-pc-person]')) return;
            const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.pcPerson = String(pid); b.textContent = `＋ ${T('Un épisode de podcast')}`;
            b.title = T('Un épisode de podcast où il ou elle passe (interview, émission sur son village) : il s’écoute dans le carré 🎧');
            btn.insertAdjacentElement('afterend', b);
        });
    };
    (ext.afterPerson = ext.afterPerson || []).push(() => personButtons());
    document.addEventListener('click', e => {
        const b = e.target.closest?.('button[data-pc-person]:not(.pst-who)'); if (!b) return; e.preventDefault(); e.stopPropagation(); // .pst-who : un nom de « ⭐ Parents célèbres », il ouvre la fiche
        const pid = Number(b.dataset.pcPerson), nm = A().state?.currentPerson?.person ? (A().personName?.(A().state.currentPerson.person) || '') : '';
        importDialog({type: 'person', id: pid, name: nm, pickLabel: T('Ce passage')});
    }, true);
    // 🔍 l'enquête : un bloc « 🎧 Podcasts » (dans « Pour s'organiser », caché au départ comme les autres blocs en plus)
    (ext.enqBlocsPlus = ext.enqBlocsPlus || []).push({
        MORE: [['podcasts', '🎧', 'Podcasts', 'Les épisodes de podcast rattachés à l’enquête : une piste entendue à la radio', '6', 'organize']],
        body: (key, e, ctx, o) => { if (key !== 'podcasts') return null; if (o?.plain) return ''; const inv = ctx?.inv || {}; return `<div class="pc-host" data-pc-host="investigation:${Number(inv.id) || 0}" data-pc-name="${esc(inv.title || '')}"><p class="muted">${window.LCNDA_UI.spinner(T('Chargement…'), {inline: true})}</p></div>`; },
        bind: page => fillHosts(page),
    });
    /** les épisodes rattachés à une enquête, à un lieu : h.dataset.pcHost = « sorte:numéro » ; h._eps = la liste (null : pas lue) ; h._after(liste) après chaque dessin */
    async function drawHost(h) {
        const [type, id] = h.dataset.pcHost.split(':'), tok = h._tok = (h._tok || 0) + 1; let l = null, html = '';
        try { await loadLib(); l = (await papi('links', {type, target_id: Number(id)})).episodes;
            html = `${l.length ? `<ul class="pc-eps is-w">${l.map(e => epRow(e)).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucun épisode rattaché.'))}`}${ro() ? '' : `<p class="pc-row no-export"><button type="button" class="button small secondary" data-pc-hostimp>⤒ ${esc(T('Importer un podcast…'))}</button></p>`}`;
        } catch (err) { html = `<p class="muted">${esc(err.message)}</p>`; }
        if (tok !== h._tok) return; // un dessin plus récent est en route
        h._eps = l; h.innerHTML = html; h._after?.(l);
    }
    /** dans le détail d'un épisode : « ✕ Détacher », « 🗑 Effacer le fichier téléchargé » */
    async function hostDetail(t) {
        const un = t.closest('[data-pc-unlink]'), ud = t.closest('[data-pc-undl]'); if ((!un && !ud) || ro()) return;
        try {
            if (un) { await post({op: 'unlink', episode_id: Number(un.dataset.pcUnlink), type: un.dataset.t, target_id: Number(un.dataset.i)}); toast(T('Détaché.')); }
            else { await post({op: 'undownload', id: Number(ud.dataset.pcUndl)}); toast(T('Fichier effacé : l’épisode s’écoute de nouveau en ligne.')); }
            changed();
        } catch (err) { toast(err.message, 'error'); }
    }
    // « *=":" » : l'attribut sans valeur de heritage-parents-celebres.js (la page ⭐ Parents célèbres) n'est jamais pris
    async function fillHosts(root = document) {
        for (const h of root.querySelectorAll('[data-pc-host*=":"]:not([data-pc-on])')) {
            h.dataset.pcOn = '1'; const [type, id] = h.dataset.pcHost.split(':');
            h.addEventListener('click', ev => { const b = ev.target.closest('[data-pc-play],[data-pc-queue],[data-pc-dl],[data-pc-played],[data-pc-star],[data-pc-attach],[data-pc-more]'); if (b) return epAction(b, h._eps || []);
                if (ev.target.closest('[data-pc-hostimp]')) return importDialog({type, id: Number(id), name: h.dataset.pcName || '', pickLabel: T('Rattacher')});
                hostDetail(ev.target); });
            await drawHost(h);
        }
    }
    // 📍 la page d'un lieu (Monographie de commune, heritage-monographie-plus.js) : les épisodes rattachés à ce lieu (📎 → 📍 Un lieu) ;
    // aucun épisode : rien ne s'affiche. Tout vient de la base : aucune connexion ; un invité et la consultation regardent, sans rien changer
    const PLACE = {id: 'podcasts', icon: '🎧', label: 'Podcasts sur ce lieu', group: 'Le lieu', render: async (place, host, ctx) => {
        const id = Number(place?.id) || 0; if (!id) return false;
        host.innerHTML = `<div class="pc-host" data-pc-host="place:${id}" data-pc-name="${esc(place.name || '')}"></div>`;
        const h = host.firstElementChild; await fillHosts(host); // cette partie seulement, jamais toute la page
        if (!h._eps?.length) { host.innerHTML = ''; return false; }
        const sec = host.closest('.mp-sec'); ctx?.source?.(T('Mes podcasts')); ctx?.count?.(h._eps.length);
        // le dernier épisode détaché d'ici : la partie s'en va (et revient si on en rattache un)
        h._after = l => { if (!l) return; ctx?.count?.(l.length || ''); if (!sec) return; if (l.length) delete sec.dataset.mpEmpty; else sec.dataset.mpEmpty = '1'; ext.monographiePlus?.arrange?.(); };
        return true;
    }};
    const regPlace = () => { const R = ext.monographSections = ext.monographSections || [], i = R.indexOf(PLACE); if (i >= 0) R.splice(i, 1); R.splice(R.findIndex(x => x?.id === 'gens') + 1, 0, PLACE); };
    regPlace(); document.addEventListener('DOMContentLoaded', regPlace, {once: true}); // à la fin : juste après « 👥 Nés, mariés, morts ici » (app-fiche-lieu.js, chargé plus tard)
    // 🎭 le catalogue des œuvres : une série de sorte « Podcast » → importer le flux remplit les saisons et les épisodes
    async function fillSeries(C, it, podId) {
        const ART = window.LCNDA_ART, SC = ART?.scene; if (!ART?.saveItem || !SC) throw new Error(T('Pas disponible ici.'));
        const eps = (await papi('episodes', {podcast_id: podId, limit: 500, order: 'old'})).episodes; if (!eps.length) throw new Error(T('Aucun épisode.'));
        const W2 = SC.seriesWords ? SC.seriesWords(it.data?.skind) : {S: 'Saison', E: 'Épisode'}, made = [];
        const bySeason = new Map(); eps.forEach(e => { const s = e.season || 1; if (!bySeason.has(s)) bySeason.set(s, []); bySeason.get(s).push(e); });
        for (const [no, list] of [...bySeason].sort((a, b) => a[0] - b[0])) {
            let season = SC.seasonsOf(C.store, it.id).find(s => Number(s.data?.no) === no);
            if (!season) { const id = await ART.saveItem(C.store, 'season', 0, {title: `${W2.S} ${no}`, no: String(no), series: {iid: it.id, title: it.title, kind: 'series'}}); made.push(id); await C.reload(); season = C.store.get(id); }
            const have = new Set(SC.episodesOf(C.store, season.id).map(e => String(e.title || '').toLowerCase()));
            const items = list.filter(e => !have.has(String(e.title).toLowerCase())).map((e, i) => ({kind: 'episode', parent_id: season.id, data: {title: e.title, no: String(e.episode || i + 1), date: String(e.pub_date || '').slice(0, 10), dur: e.duration ? mmss(e.duration) : '', synopsis: (e.excerpt || '').slice(0, 2000), season: {iid: season.id, title: season.title, kind: 'season'}, series: {iid: it.id, title: it.title, kind: 'series'}}}));
            for (let i = 0; i < items.length; i += 100) { const r = await ART.write('save_items', {person_id: C.pid, items: items.slice(i, i + 100)}); made.push(...(r?.ids || [])); }
        }
        await C.reload(); C.paint(false);
        undo(T('{n} saison(s) et épisode(s) ajoutés depuis le flux', {n: made.length}), async () => { for (const id of made.slice().reverse()) await ART.write('delete_item', {person_id: C.pid, id}); await C.reload(); C.paint(false); });
    }
    let decoT = 0;
    function decorate() {
        if (ro()) return;
        personButtons();
        document.querySelectorAll('.ar-dlg [data-sc-series]').forEach(root => {
            const C = root.closest('.ar-dlg')?._C, it = C?.store?.get?.(Number(root.dataset.scSeries)); if (!it || it.data?.skind !== 'podcast' || root.querySelector('[data-pc-series]')) return;
            const head = root.querySelector('.ar-sh'); if (!head) return;
            const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.pcSeries = '1'; b.textContent = `⤒ ${T('Importer un podcast…')}`;
            b.title = T('Lire le flux du podcast : ses saisons et ses épisodes sont ajoutés ici (↶ Annuler possible)');
            b.addEventListener('click', () => importDialog({type: 'artwork', id: it.id, name: it.title, onFill: pid => fillSeries(C, it, pid)}));
            head.appendChild(b);
        });
        // 🖼 les médias : Listes → Audios
        const S = A().state; if (S?.module === 'listes' && S.listType === 'audios') { const h = document.querySelector('#workspace .page-header .page-actions, #workspace .page-actions'); if (h && !h.querySelector('[data-pc-audios]')) {
            const s = document.createElement('span'); s.dataset.pcAudios = '1'; s.className = 'pc-inline'; s.innerHTML = `<button type="button" class="button secondary" data-pc-golib>🎧 ${esc(T('Mes podcasts'))}</button><button type="button" class="button secondary" data-pc-goimp>⤒ ${esc(T('Importer un podcast…'))}</button>`;
            s.addEventListener('click', e => { if (e.target.closest('[data-pc-golib]')) openLibrary(); if (e.target.closest('[data-pc-goimp]')) importDialog({type: 'media'}); }); h.appendChild(s); } }
    }
    new MutationObserver(() => { clearTimeout(decoT); decoT = setTimeout(decorate, 250); }).observe(document.documentElement, {childList: true, subtree: true});

    // « Une fois par jour, en arrière-plan » (réglage ; pas le choix par défaut) : à l'ouverture de l'app, si la dernière fois date de plus d'un jour
    setTimeout(() => { if (ro() || prefs().when !== 'daily') return; const last = Number(lsGet('lcnda-podcasts-jour', 0)) || 0; if (Date.now() - last < 864e5) return; lsSet('lcnda-podcasts-jour', Date.now()); loadLib().then(l => { if (l.podcasts?.some(p => p.kind === 'feed')) return refreshPods(null, null).then(() => { if (prefs().purge) return post({op: 'purge', days: 30}); }); }).catch(() => {}); }, 20000);

    ext.podcasts = {importDialog, openLibrary, loadLib, changed, cleanHtml, epItem, fillHosts, render, refreshPods, attach};
})();
