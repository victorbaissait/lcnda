/* LCNDA — 🕵️ Enquêtes : les deux parties ajoutées à la grille 3 × 2 de la colonne (🔍 Enquêtes · 📷 Enquête photo · 🔦 Battue /
 * 📚 Atelier · 🧩 Tableaux · 📌 Pistes ; la grille : app-enquetes.js ENQ_PARTS, le style : assets/css/enquetes-six.css).
 *  - 📷 Enquête photo : toutes les enquêtes photo (lib/enquete_photo.php, GET ep op=list), la même barre que les enquêtes (🔍 Chercher ·
 *    Filtrer ▾ · Liste | Fiches · Trier), « ＋ Nouvelle enquête photo », un clic ouvre l'enquête (heritage-enquete-photo.js). Les autres
 *    entrées restent (bouton « 🔎 Enquêter » des documents, Listes → Outils de modification → 🔎 Enquête photo…).
 *  - 📌 Pistes : les pistes (« Pistes, liens et sources ») de toutes les enquêtes, en une liste (lib/enquetes_plus.php, op=pistes) :
 *    les non faites d'abord, puis par date ; la carte de piste de l'enquête (LCNDA_PARTS.pisteCardHtml), l'enquête où elle est
 *    (« ↗ Aller à l'enquête »), « ✓ Marquer fait » (↶ Annuler), ✎ et ⋯. Les indices d'une enquête photo ne sont pas des pistes
 *    (ce sont des observations avec une certitude, pas des choses à faire) : ils n'y sont pas.
 *  - Mode consultation (body.is-kiosk, LCNDA_GUEST) : lecture seule ; le serveur cache les enquêtes des vivants et des fiches confidentielles.
 * API : LCNDA_EXT.enqSix = {sidebar(part, content, footer, tabs, signal), render(part, token), newPhoto()}
 * Essai : tests/test-enquetes-six.js
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, P = () => window.LCNDA_PARTS || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const S = () => A().state || {};
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const plural = (n, one, many) => (A().plural ? A().plural(n, one, many) : `${n} ${n > 1 ? (many || one + 's') : one}`);
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const api = (a, q = {}) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body}).then(r => (r && r.result !== undefined ? r.result : r));
    const ws = () => document.getElementById('workspace');
    const here = (part, token) => token === S().workspaceToken && S().module === 'enquetes' && S().enquetesTab === part && !Number(S().currentInvestigationId);
    const emptyHtml = (text, icon, hint) => (A().emptyState ? A().emptyState({text: T(text), icon, hint: hint ? T(hint) : ''}) : `<p class="empty-line">${esc(T(text))}</p>`);
    const PISTES_T = 'Pistes';
    const pistesWord = () => T(PISTES_T, {ctx: 'enquete'});
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    let side = null; // la barre de la colonne de la partie ouverte (pour relire ses choix)
    const bars = {photo: null, pistes: null};
    /** les choix de la barre (🔍, Filtrer, Liste | Fiches, Trier) ; avant qu'elle soit dessinée : ceux qu'elle a gardés (UI.listBar, « lcnda-listbar:<clé> ») */
    const barState = part => {
        if (bars[part]?.isConnected) return bars[part].state;
        let v = null; try { v = JSON.parse(localStorage.getItem(`lcnda-listbar:enquetes-${part}`) || 'null'); } catch (_) {}
        return {q: String(v?.q || ''), filters: v?.f && typeof v.f === 'object' ? v.f : {}, view: v?.view === 'list' ? 'list' : 'cards', sort: String(v?.sort || '')};
    };

    /* ═════════ la colonne ═════════ */
    function sidebar(part, content, footer, tabs, signal) {
        const help = part === 'photo' ? T('Une photo à faire parler : le lieu, la date, les gens. Chaque enquête garde ses indices et sa conclusion.')
            : T('Les pistes de toutes tes enquêtes en une liste : celles qui ne sont pas faites d’abord.');
        content.innerHTML = `${tabs}<div class="enq-bar" data-enq-bar></div><p class="enquetes-tab-help">${esc(help)}</p>`;
        footer.innerHTML = part === 'photo' && !kiosk() ? `<button type="button" class="button small" id="new-photo-inquiry">＋ ${esc(T('Nouvelle enquête photo'))}</button>${ext.enqueteVideo ? `<button type="button" class="button small secondary" id="new-video-inquiry">🎞 ${esc(T('Nouvelle enquête vidéo'))}</button>` : ''}${ext.enqueteSon ? `<button type="button" class="button small secondary" id="new-sound-inquiry">🎙 ${esc(T('Nouvelle enquête sur un son'))}</button>` : ''}` : '';
        footer.querySelector('#new-photo-inquiry')?.addEventListener('click', () => newPhoto());
        footer.querySelector('#new-video-inquiry')?.addEventListener('click', () => ext.enqueteVideo?.newVideo()); // 🎞 heritage-enquete-video.js
        footer.querySelector('#new-sound-inquiry')?.addEventListener('click', () => ext.enqueteSon?.newSound()); // 🎙 heritage-enquete-son.js
        side = part;
        const again = () => { const st = S(); st.currentInvestigationId = 0; render(part); };
        if (part === 'photo') {
            bars.photo = UI().listBar?.({key: 'enquetes-photo', search: {placeholder: T('Chercher une enquête photo… (titre, lieu, date)')},
                filters: [{id: 'status', label: T('État'), type: 'radio', options: [['all', T('Toutes')], ['open', T('En cours')], ['done', T('Terminées')]], value: 'all', dflt: 'all'},
                    {id: 'kind', label: T('Sorte'), type: 'radio', options: [['all', T('Toutes')], ['photo', `📷 ${T('Photo')}`], ['journal', `📰 ${T('Fragments de journal')}`], ['video', `🎞 ${T('Vidéo')}`], ['son', `🎙 ${T('Son')}`]], value: 'all', dflt: 'all'}],
                view: {key: 'enquetes-photo', dflt: 'cards', what: T('enquêtes photo')},
                sort: {options: [['', T('Par défaut')], ['alpha_asc', T('Alphabétique (A → Z)')], ['alpha_desc', T('Alphabétique (Z → A)')], ['date_asc', T('Date d’ajout (anciennes d’abord)')], ['date_desc', T('Date d’ajout (récentes d’abord)')]], value: ''},
                onChange: again}) || null;
        } else {
            const invOpts = [['', T('Toutes')], ...pistesInvs.map(x => [String(x.id), x.title, '', x.n])];
            bars.pistes = UI().listBar?.({key: 'enquetes-pistes', search: {placeholder: T('Chercher une piste… (titre, note, lien, enquête)')},
                filters: [
                    {id: 'state', label: T('État'), type: 'radio', options: [['', T('Tous')], ['todo', T('Non fait')], ['done', T('Fait')]], value: '', dflt: ''},
                    {id: 'kind', label: T('Nature'), type: 'radio', options: [['', T('Toutes')], ...KINDS.map(([k, l]) => [k, T(l)])], value: '', dflt: ''},
                    {id: 'inv', label: T('Enquête'), type: 'radio', options: invOpts, value: '', dflt: ''},
                    {id: 'person', label: T('Personne'), type: 'person', chipPrefix: '👤', value: ''}],
                sort: {options: [['', T('Non faites d’abord, puis récentes')], ['date_desc', T('Date d’ajout (récentes d’abord)')], ['date_asc', T('Date d’ajout (anciennes d’abord)')], ['alpha_asc', T('Alphabétique (A → Z)')], ['enquete', T('Par enquête')]], value: ''},
                onChange: again}) || null;
        }
        const bar = bars[part]; if (bar) content.querySelector('[data-enq-bar]').appendChild(bar);
        // la liste des enquêtes (filtre « Enquête ») arrive avec les pistes : renderPistes refait la colonne quand elle change
    }

    /* ═════════ 📷 Enquête photo ═════════ */
    const EP = () => ext.enquetePhoto;
    async function newPhoto() {
        if (kiosk()) return toast(T('Mode consultation : pas de nouvelle enquête.'), 'error');
        const pk = window.LCNDA_PICKER;
        const it = await pk?.openMediaPicker?.({multiple: true, eyebrow: T('🔎 ENQUÊTE PHOTO'), title: T('Sur quelles images enquêter ?')});
        if (!it || !it.length) return;
        await EP()?.create?.(it.map(x => x.id));
        afterDialog();
    }
    /** l'enquête photo se ferme : la liste se met à jour (si on y est toujours) */
    function afterDialog() {
        const d = document.querySelector('dialog.ep-dlg');
        const go = () => { if (S().module === 'enquetes' && S().enquetesTab === 'photo') render('photo'); };
        if (d) d.addEventListener('close', go, {once: true}); else go();
    }
    const photoStatus = q => (q.status === 'done' ? [T('Terminée'), 'grey'] : q.status === 'paused' ? [T('En pause'), 'yellow'] : [T('En cours'), 'blue']);
    /** ☰ Liste : une ligne par enquête photo (UI.listTableHtml) — état, lieu, date, images, indices, créée, modifiée ; ⋯ comme la fiche */
    function photoTable(rows, items) {
        const n = v => ({text: String(Number(v || 0)), sort: Number(v || 0)});
        return UI().listTableHtml({label: 'Enquête photo', cols: [{key: 'status', label: 'État'}, {key: 'place', label: 'Lieu', cls: 'is-wrap'}, {key: 'date', label: 'Date', cls: 'is-opt'}, {key: 'images', label: 'Images'}, {key: 'clues', label: 'Indices'}, {key: 'created', label: 'Créée', cls: 'is-opt'}, {key: 'updated', label: 'Modifiée'}],
            items: rows.map((x, i) => { const it = items[i], [st] = photoStatus(x);
                return {...it, sub: [st, x.place?.name || '', plural(Number(x.n_images || 0), 'image', 'images'), plural(Number(x.n_clues || 0), 'indice', 'indices')].filter(Boolean).join(' · '),
                    cells: {status: {html: (it.badges || []).map(b => UI().badge ? UI().badge(b.text, b.kind, {title: b.title || ''}) : esc(b.text)).join(''), sort: st}, place: x.place?.name || '', date: {text: x.date?.text || '', sort: x.date?.sort || x.date?.text || ''},
                        images: n(x.n_images), clues: n(x.n_clues), created: UI().listTableDate(x.created_at), updated: UI().listTableDate(x.updated_at)}}; })});
    }
    async function renderPhoto(token) {
        if (!EP()?._get) { ws().innerHTML = `<section class="page enq-six-page">${emptyHtml('Enquête photo indisponible.', '📷')}</section>`; return; }
        let list = [];
        try { list = (await EP()._get('list')).inquiries || []; } catch (e) { if (!here('photo', token)) return; ws().innerHTML = `<section class="page enq-six-page"><p class="empty-line">${esc(e.message)}</p></section>`; return; }
        if (!here('photo', token)) return;
        const st = barState('photo'), q = fold(st.q), status = st.filters.status || 'all', kindF = st.filters.kind || 'all';
        let rows = list.filter(x => (status === 'all' || (status === 'done' ? x.status === 'done' : x.status !== 'done')) && (kindF === 'all' || (x.kind || 'photo') === kindF)
            && (!q || fold([x.title, x.place?.name, x.date?.text].join(' ')).includes(q)));
        const by = {alpha_asc: (a, b) => String(a.title).localeCompare(String(b.title), 'fr', {sensitivity: 'base'}), alpha_desc: (a, b) => String(b.title).localeCompare(String(a.title), 'fr', {sensitivity: 'base'}),
            date_asc: (a, b) => String(a.created_at).localeCompare(String(b.created_at)), date_desc: (a, b) => String(b.created_at).localeCompare(String(a.created_at))}[st.sort];
        if (by) rows = rows.slice().sort(by);
        const ro = kiosk();
        const KIND_ICO = {video: '📹', journal: '📰', son: '🎙'};
        const items = rows.map(x => ({thumb: x.thumb && x.kind !== 'video' && x.kind !== 'son' ? `<img src="media/${encodeURIComponent(x.thumb)}" alt="" loading="lazy">` : `<span class="ui-card-ico">${KIND_ICO[x.kind] || '📷'}</span>`, name: x.title || (x.kind === 'video' ? T('Enquête vidéo') : T('Enquête photo')),
            open: `data-eps-open="${x.id}"`, attrs: `data-eps-row="${x.id}"`,
            lines: [[x.place?.name ? `🗺 ${x.place.name}` : '', x.date?.text ? `📅 ${x.date.text}` : ''].filter(Boolean).join(' · '), `${plural(Number(x.n_images || 0), 'image', 'images')} · ${plural(Number(x.n_clues || 0), 'indice', 'indices')}`],
            badges: [...(x.kind === 'video' ? [{text: `📹 ${T('Vidéo')}`, kind: 'blue'}] : x.kind === 'journal' ? [{text: `📰 ${T('Journal', {ctx: 'newspaper'})}`, kind: 'blue'}] : []), {text: photoStatus(x)[0], kind: photoStatus(x)[1]}, ...((x.reopen || []).length ? [{text: `🔔 ${T('Du nouveau')}`, kind: 'green', title: x.reopen[0].label || ''}] : []), ...(Number(x.is_private) ? [{text: `🔒 ${T('Confidentielle')}`, kind: 'grey'}] : [])],
            when: x.updated_at, whenLabel: 'Modifiée',
            menu: ro ? [] : [`<button type="button" data-eps-rename="${x.id}">✎ ${esc(T('Renommer'))}</button>`, `<button type="button" data-eps-del="${x.id}">🗑 ${esc(T('Supprimer'))}</button>`],
            actions: ''}));
        const view = st.view === 'list' ? 'list' : 'cards';
        const AID = ext.enquetePhotoAides?.openGlobal;
        const more = AID ? [['wall', '🧱', 'Mur des photos sans nom'], ['exercice', '🎓', 'Exercice'], ['photographes', '📮', 'Photographes'], ['reperes', '📒', SENS('Repères', 'landmarks')]].map(([k, i, l]) => `<button type="button" data-eps-x="${k}">${i} ${esc(T(l))}</button>`) : [];
        ws().innerHTML = `<section class="page enq-six-page enq-photo-page">${UI().pageHeader({title: T('Enquêtes photo'), help: esc(T('Toutes tes enquêtes photo : ouvre-en une pour reprendre ses indices, ou commence-en une sur d’autres images.')),
            primary: ro ? '' : `<button type="button" class="button" data-eps-new>＋ ${esc(T('Nouvelle enquête photo'))}</button>${ext.enqueteVideo ? ` <button type="button" class="button secondary" data-eps-new-video>🎞 ${esc(T('Nouvelle enquête vidéo'))}</button>` : ''}`, more})}
            <div class="inv-countbar"><span class="muted">${esc(plural(rows.length, 'enquête photo', 'enquêtes photo'))}</span></div>
            ${rows.length ? (view === 'cards' || !UI().listTableHtml ? UI().cardsHtml(items) : photoTable(rows, items)) : emptyHtml(list.length ? 'Aucune enquête photo dans cette sélection.' : 'Aucune enquête photo pour l’instant.', '📷', 'Une enquête photo cherche où, quand et qui sur une image : choisis une ou plusieurs images pour commencer.')}</section>`;
        const page = ws().querySelector('.enq-photo-page');
        UI().listTableSort?.(page, {bar: bars.photo, map: {name: ['alpha_asc', 'alpha_desc'], created: ['date_asc', 'date_desc']}, key: 'enquetes-photo'});
        page.addEventListener('click', async e => {
            const o = e.target.closest('[data-eps-open]'); if (o) { e.preventDefault(); await EP().open(Number(o.dataset.epsOpen), {onClose: () => { if (S().enquetesTab === 'photo') render('photo'); }}); return; }
            if (e.target.closest('[data-eps-new]')) return newPhoto();
            if (e.target.closest('[data-eps-new-video]')) return ext.enqueteVideo?.newVideo(); // 🎞 heritage-enquete-video.js
            const x = e.target.closest('[data-eps-x]'); if (x) return AID?.(x.dataset.epsX, {open: EP().open, create: EP().create, again: () => render('photo')});
            const rn = e.target.closest('[data-eps-rename]'); if (rn) { const id = Number(rn.dataset.epsRename), row = list.find(r => Number(r.id) === id); const name = await A().askText?.({title: T('Renommer l’enquête photo'), value: row?.title || '', okLabel: T('Renommer')}); if (name == null || !String(name).trim()) return; try { await EP()._post('update', {id, title: String(name).trim()}); render('photo'); } catch (err) { toast(err.message, 'error'); } return; }
            const dl = e.target.closest('[data-eps-del]'); if (dl) {
                const id = Number(dl.dataset.epsDel), row = list.find(r => Number(r.id) === id);
                try { await EP()._post('delete', {id}); await EP().loadCounts?.(true); render('photo');
                    undoToast(T('Enquête photo « {name} » supprimée', {name: row?.title || ''}), {undo: async () => { await post('restore_last_delete', {entity_type: 'photo_inquiry', entity_id: id}); render('photo'); }});
                } catch (err) { toast(err.message, 'error'); }
            }
        });
    }

    /* ═════════ 📌 Pistes ═════════ */
    const KINDS = [['lead', 'Piste'], ['link', 'Lien'], ['source', 'Source'], ['document', 'Document'], ['note', 'Note'], ['event', 'Événement']];
    let pistesInvs = [];
    const goInv = id => { const st = S(); Object.assign(st, {enquetesTab: 'enquetes', currentInvestigationId: Number(id), currentBattueId: 0, investigationFolderId: 0}); A().persistUiState?.(); A().renderSidebar?.(); A().setModule?.('enquetes'); };
    async function markDone(item, done) {
        const old = item.status, to = done ? 'explored' : (old === 'closed' || old === 'explored' ? 'to_explore' : old);
        const set = s => post('enquetes_plus', {op: 'item_status', item_id: item.id, status: s});
        try {
            await set(to); await render('pistes');
            undoToast(done ? T('Piste « {title} » : faite', {title: item.title}) : T('Piste « {title} » : à faire', {title: item.title}), {undo: async () => { await set(old); await render('pistes'); }, redo: async () => { await set(to); await render('pistes'); }});
        } catch (e) { toast(e.message, 'error'); }
    }
    /** ✎ : la piste complète (suivis d'archives, rappels…) vient de son enquête, pour ne rien perdre en enregistrant */
    async function editItem(item) {
        try { const d = await api('investigation', {id: item.investigation_id}); const full = (d.items || []).find(x => Number(x.id) === Number(item.id)); if (!full) throw new Error(T('Piste introuvable.')); A().openInvestigationItemDialog?.(item.investigation_id, full); }
        catch (e) { toast(e.message, 'error'); }
    }
    function pisteMenu(item, anchor, ev) {
        const reload = () => render('pistes');
        const data = {investigation: {id: item.investigation_id, person_id: item.investigation_person_id}, items: [item], folders: []};
        const base = (P().itemMenuItems?.(item.investigation_id, item, reload, data) || []).filter(x => x === '-' || !['Modifier', 'Relier un média'].map(l => T(l)).includes(x.label));
        const items = [{icon: '↗', label: T('Aller à l’enquête'), run: () => goInv(item.investigation_id)}];
        if (!kiosk()) items.push({icon: '✎', label: T('Modifier'), run: () => editItem(item)}, {icon: Number(item.is_done) ? '↺' : '✓', label: Number(item.is_done) ? T('Marquer non fait') : T('Marquer fait'), run: () => markDone(item, !Number(item.is_done))});
        const all = [...items, ...(base.length ? ['-', ...base] : [])].filter((x, i, l) => !(x === '-' && (i === 0 || l[i - 1] === '-' || i === l.length - 1)));
        const title = `« ${String(item.title).slice(0, 50)} »`;
        if (ev) UI().contextMenu?.(ev, all, {title}); else UI().menuAt?.(anchor, all, {title});
    }
    function pisteHtml(item) {
        const ro = kiosk(), done = !!Number(item.is_done), card = P().pisteCardHtml;
        const people = String(item.linked_person_ids || '').split(',').filter(Boolean).map((id, i) => [id, String(item.linked_person_names || '').split('|')[i] || '']);
        const chips = people.length ? `<div class="investigation-item-meta enq-six-people">${people.map(([id, nm]) => `<button type="button" class="investigation-item-meta-pill is-person" data-eps-person="${esc(id)}" title="${esc(T('Ouvrir la fiche'))}">👤 ${esc(nm)}</button>`).join('')}</div>` : '';
        const inv = `<p class="enq-six-inv"><span class="muted">${esc(T('Enquête'))} :</span> <b>${esc(item.investigation_title)}</b>${item.person_name ? ` <span class="muted">· ${esc(item.person_name)}</span>` : ''} <button type="button" class="link-button" data-eps-inv="${item.investigation_id}">↗ ${esc(T('Aller à l’enquête'))}</button></p>`;
        const badge = `<span class="investigation-reminder-state enq-six-state ${done ? 'is-done' : 'is-late'}">${esc(done ? T('Fait') : T('Non fait'))}</span>`;
        const actions = ro ? '' : `<button type="button" class="button small${done ? ' secondary' : ''}" data-eps-done="${item.id}">${done ? `↺ ${esc(T('Marquer non fait'))}` : `✓ ${esc(T('Marquer fait'))}`}</button>`;
        const sideHtml = ro ? (item.url ? `<button type="button" class="icon-button small enq-more" data-eps-menu="${item.id}" aria-label="${esc(T('Plus d’actions'))}" title="${esc(T('Plus d’actions'))}">⋯</button>` : '')
            : `<button type="button" class="icon-action icon-edit" data-eps-edit="${item.id}" aria-label="${esc(T('Modifier'))}" title="${esc(T('Modifier'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Zm9.5-13.5 4 4"/></svg></button><button type="button" class="icon-button small enq-more" data-eps-menu="${item.id}" aria-label="${esc(T('Plus d’actions'))}" title="${esc(T('Plus d’actions'))}">⋯</button>`;
        if (card) return card(item, null, {badges: badge, extra: chips + inv, actions, side: sideHtml}).replace('<article class="investigation-item', `<article data-eps-piste="${item.id}" class="enq-six-piste${done ? ' is-done' : ''} investigation-item`);
        return `<article class="investigation-item enq-six-piste" data-eps-piste="${item.id}"><div class="investigation-item-body"><h4>${esc(item.title)}</h4>${badge}${chips}${inv}<div class="investigation-item-actions">${actions}</div></div><div>${sideHtml}</div></article>`;
    }
    async function renderPistes(token) {
        const st = barState('pistes'), f = st.filters || {};
        const person = f.person && typeof f.person === 'object' ? Number(f.person.id) || 0 : /^\d+$/.test(String(f.person || '')) ? Number(f.person) : 0;
        let r;
        try { r = await api('enquetes_plus', {op: 'pistes', q: st.q || '', state: f.state || '', kind: f.kind || '', investigation_id: f.inv || '', person_id: person || '', sort: st.sort || ''}); }
        catch (e) { if (!here('pistes', token)) return; ws().innerHTML = `<section class="page enq-six-page"><p class="empty-line">${esc(e.message)}</p></section>`; return; }
        if (!here('pistes', token)) return;
        const fresh = JSON.stringify((r.investigations || []).map(x => [x.id, x.title, x.n])) !== JSON.stringify(pistesInvs.map(x => [x.id, x.title, x.n]));
        pistesInvs = r.investigations || [];
        const list = r.pistes || [], total = Number(r.total || 0), todo = Number(r.todo || 0);
        const count = `${plural(total, 'piste', 'pistes')} · ${plural(todo, 'non faite', 'non faites')}${total > list.length ? ` · ${T('les {n} premières', {n: list.length})}` : ''}`;
        ws().innerHTML = `<section class="page enq-six-page enq-pistes-page">${UI().pageHeader({title: pistesWord(), help: esc(T('Les pistes, liens et sources de toutes tes enquêtes. Celles qui ne sont pas faites viennent d’abord.'))})}
            <div class="inv-countbar"><span class="muted" data-eps-count>${esc(count)}</span></div>
            <div class="investigation-items enq-six-pistes">${list.length ? list.map(pisteHtml).join('') : emptyHtml(pistesInvs.length ? 'Aucune piste dans cette sélection.' : 'Aucune piste pour l’instant.', '📌', 'Les pistes s’ajoutent dans une enquête, rubrique « Pistes, liens et sources ».')}</div></section>`;
        const page = ws().querySelector('.enq-pistes-page');
        page.querySelectorAll('[data-unlink-event-from-item],[data-unlink-media-from-item]').forEach(b => b.remove()); // retirer un lien : dans l'enquête
        const byId = id => list.find(x => Number(x.id) === Number(id));
        page.addEventListener('click', e => {
            const d = e.target.closest('[data-eps-done]'); if (d) { const it = byId(d.dataset.epsDone); if (it && !kiosk()) markDone(it, !Number(it.is_done)); return; }
            const g = e.target.closest('[data-eps-inv]'); if (g) return goInv(g.dataset.epsInv);
            const ed = e.target.closest('[data-eps-edit]'); if (ed) { const it = byId(ed.dataset.epsEdit); if (it && !kiosk()) editItem(it); return; }
            const m = e.target.closest('[data-eps-menu]'); if (m) { e.stopPropagation(); const it = byId(m.dataset.epsMenu); if (it) pisteMenu(it, m); return; }
            const pp = e.target.closest('[data-eps-person]'); if (pp) { const st2 = S(); st2.currentPersonId = Number(pp.dataset.epsPerson); A().setModule?.('personnes'); }
        });
        page.addEventListener('contextmenu', e => { const a = e.target.closest('[data-eps-piste]'); if (!a || e.shiftKey || e.target.closest('a,input,select,textarea') || !UI().contextMenu) return; const it = byId(a.dataset.epsPiste); if (!it) return; e.preventDefault(); pisteMenu(it, a, e); });
        if (fresh && side === 'pistes') { // le filtre « Enquête » suit les enquêtes qui ont des pistes (un choix gardé qui attendait sa liste : la page suit)
            A().renderSidebar?.();
            if (String(barState('pistes').filters?.inv || '') !== String(f.inv || '')) render('pistes');
        }
    }

    async function render(part, token) {
        const st = S(); if (token == null) token = ++st.workspaceToken;
        return part === 'photo' ? renderPhoto(token) : renderPistes(token);
    }

    ext.enqSix = {sidebar, render, newPhoto};
    // la colonne attendait peut-être ce fichier
    if (S().module === 'enquetes' && ['photo', 'pistes'].includes(S().enquetesTab) && S().bootstrap) { A().renderSidebar?.(); }
})();
