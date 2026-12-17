/* LCNDA — 📝 Notes rapides : un bloc-notes qui s'ouvre AU-DESSUS de l'écran en cours (on ne change pas de page).
 *  - Le bouton carré 📝 en haut à droite (rangé avec les autres dans Réglages → Apparence → « Boutons en haut à droite »,
 *    clé « notes », montré au départ) ; le raccourci ⌥⌘N (Ctrl+Alt+N sous Windows et Linux ; SHORTCUT_DEFS « quick_notes »
 *    dans app.js, donc dans la liste F1 et Réglages → Raccourcis, où on peut le changer).
 *  - On écrit tout de suite : c'est enregistré tout seul (« ✓ Enregistré » dans le panneau, sans message en bas).
 *  - Chaque note retient où elle a été écrite : l'onglet, et la personne, l'enquête ou la fiche ouverte (« ↗ » y ramène).
 *  - Toutes les notes, avec la barre commune des listes (🔍 Chercher, Trier : les plus récentes, les plus anciennes, A → Z,
 *    par endroit) ; des dossiers simples (« 📥 À trier » par défaut ; ＋ Dossier, renommer, supprimer : ses notes reviennent
 *    dans « À trier ») ; ranger une note en la glissant sur un dossier ou par « ⋯ → 📁 Ranger dans… » ; 📌 épingler ;
 *    🗑 supprimer avec « ↶ Annuler » (jamais de question avant).
 *  - Mode consultation et appareil invité du réseau : pas de bouton, pas de raccourci, rien à lire (lib/notes_rapides.php refuse).
 *  - Réglages de l'appareil (place et taille du panneau, tri, dossier ouvert) : localStorage['genealogie-notes-rapides'],
 *    dans « 💾 Réglages enregistrés » (liste de app.js). Les notes elles-mêmes sont dans la base (tables quick_notes, quick_note_folders).
 * Textes : assets/i18n/src/notes-relecture-lieu.tsv. Style : assets/css/notes-rapides.css. Essais : tests/test-notes-rapides.js.
 * API : LCNDA_EXT.notesRapides = {open(), close(), toggle(), isOpen(), allowed(), context()}. */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const KEY = 'genealogie-notes-rapides';
    const lsGet = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const lsSet = patch => { try { localStorage.setItem(KEY, JSON.stringify({...lsGet(), ...patch})); } catch (_) {} };
    const allowed = () => !document.body?.classList.contains('is-kiosk') && !document.documentElement.classList.contains('base-readonly');
    const api = (action, body) => A().api(action, {}, body ? {method: 'POST', body} : {});
    const plural = (n, one, many) => (A().plural ? A().plural(n, one, many) : `${n} ${n > 1 ? many : one}`); // le mot en français : la langue choisie l'accorde (« =note »)
    const SORTS = [['new', 'Les plus récentes'], ['old', 'Les plus anciennes'], ['az', 'A → Z'], ['place', 'Par endroit']];

    const P = {el: null, notes: [], folders: [], loaded: false, cur: null, dirty: false, timer: 0, chain: Promise.resolve(), bar: null, back: null,
        folder: 'all', q: '', sort: 'new'};

    /* ═════ l'endroit où l'on écrit ═════ */
    function tabName(mod) {
        const b = document.querySelector(`.main-nav [data-module="${CSS.escape(mod)}"]`);
        if (!b) return mod;
        const c = b.cloneNode(true); c.querySelectorAll('span').forEach(s => { if (/^\s*\d+\s*$/.test(s.textContent)) s.remove(); });
        return c.textContent.replace(/\s+/g, ' ').trim() || mod;
    }
    function context() {
        const st = A().state || {}, mod = String(st.module || 'dashboard');
        const ctx = {module: mod, tab: tabName(mod), hash: /^#[^\s<>"]{0,290}$/.test(location.hash) ? location.hash : `#${mod}`, title: '', person_id: 0, investigation_id: 0, fiche_id: 0};
        if (mod === 'personnes' && Number(st.currentPersonId)) {
            ctx.person_id = Number(st.currentPersonId);
            const p = st.currentPerson?.person; // le nom tout de suite (le serveur le relit ensuite) : jamais un numéro
            ctx.person_name = p && Number(p.id) === ctx.person_id ? (A().personName ? A().personName(p) : [p.first_name, p.last_name].filter(Boolean).join(' ')) : '';
        }
        if (mod === 'enquetes' && Number(st.currentInvestigationId)) ctx.investigation_id = Number(st.currentInvestigationId);
        if (mod === 'fiches' && Number(st.ficheId)) ctx.fiche_id = Number(st.ficheId);
        if (!ctx.person_id) {
            const h = document.querySelector('#workspace .page-header h2, #workspace h1, #workspace h2');
            const t = (h?.textContent || '').replace(/\s+/g, ' ').trim();
            if (t && fold(t) !== fold(ctx.tab)) ctx.title = t.slice(0, 160);
        }
        return ctx;
    }
    /** « Personnes › Camille MAZAUD », « Enquêtes › Le père de Jean », « Carte » */
    function whereText(c) {
        if (!c) return '';
        const tab = c.tab ? T(c.tab) : '';
        const what = c.person_id ? (c.person_name || '') : (c.title || ''); // le nom (jamais un numéro) ; pas encore connu : l'onglet seul
        return [tab, what].filter(Boolean).join(' › ');
    }

    /* ═════ les données ═════ */
    async function load(force = false) {
        if (P.loaded && !force) return;
        const d = await api('qnote_list');
        P.notes = Array.isArray(d.notes) ? d.notes : []; P.folders = Array.isArray(d.folders) ? d.folders : []; P.loaded = true;
    }
    const byId = id => P.notes.find(n => n.id === Number(id));
    const upsert = n => { if (!n?.id) return; const i = P.notes.findIndex(x => x.id === n.id); if (i < 0) P.notes.unshift(n); else P.notes[i] = n; };
    const folderName = id => (Number(id) ? (P.folders.find(f => f.id === Number(id))?.name || T('À trier')) : T('À trier'));
    const firstLine = n => (String(n.body || '').split('\n').map(s => s.trim()).find(Boolean) || T('Note vide'));
    const stamp = n => String(n.updated_at || n.created_at || '');

    function visible() {
        const q = fold(P.q).trim();
        let list = P.notes.filter(n => (P.folder === 'all' || n.folder_id === Number(P.folder)) && (!q || fold(`${n.body} ${whereText(n.ctx)} ${folderName(n.folder_id)}`).includes(q)));
        const cmp = {
            new: (a, b) => stamp(b).localeCompare(stamp(a)) || b.id - a.id,
            old: (a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id,
            az: (a, b) => firstLine(a).localeCompare(firstLine(b), 'fr', {sensitivity: 'base'}),
            place: (a, b) => whereText(a.ctx).localeCompare(whereText(b.ctx), 'fr', {sensitivity: 'base'}) || stamp(b).localeCompare(stamp(a)),
        }[P.sort] || ((a, b) => stamp(b).localeCompare(stamp(a)));
        list = list.slice().sort(cmp);
        if (P.sort !== 'place') list.sort((a, b) => Number(b.pinned) - Number(a.pinned));
        return list;
    }

    /* ═════ la fenêtre ═════ */
    function geometry(el) {
        if (window.innerWidth <= 560) { el.style.cssText = ''; el.classList.add('is-narrow'); return; }
        el.classList.remove('is-narrow');
        const g = lsGet(), vw = window.innerWidth, vh = window.innerHeight;
        const w = Math.max(320, Math.min(Number(g.w) || 420, vw - 16)), h = Math.max(360, Math.min(Number(g.h) || Math.min(640, vh - 96), vh - 16));
        const x = Math.max(8, Math.min(Number.isFinite(Number(g.x)) && g.x !== undefined ? Number(g.x) : vw - w - 24, vw - w - 8));
        const y = Math.max(8, Math.min(Number.isFinite(Number(g.y)) && g.y !== undefined ? Number(g.y) : 84, vh - 120));
        Object.assign(el.style, {left: x + 'px', top: y + 'px', width: w + 'px', height: Math.min(h, vh - y - 8) + 'px'});
    }
    function build() {
        const el = document.createElement('section');
        el.className = 'qn-win'; el.id = 'notes-rapides'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'qn-title');
        el.innerHTML = `<header class="qn-head" data-qn-drag>
                <h2 class="qn-title" id="qn-title"><span aria-hidden="true">📝</span> ${esc(T('Notes rapides'))}</h2><span class="qn-sp"></span>
                <button type="button" class="qn-ib qn-new" data-qn-new title="${esc(T('Nouvelle note'))}" aria-label="${esc(T('Nouvelle note'))}">＋</button>
                <button type="button" class="qn-ib" data-qn-close title="${esc(T('Fermer (Échap)'))}" aria-label="${esc(T('Fermer'))}">×</button></header>
            <div class="qn-body">
                <div class="qn-edit">
                    <label class="qn-lab" for="qn-text">${esc(T('Ta note'))}</label>
                    <textarea id="qn-text" class="qn-text" data-qn-text rows="5" placeholder="${esc(T('Écris ici : c’est enregistré tout seul.'))}"></textarea>
                    <div class="qn-meta"><span class="qn-where-now" data-qn-where></span><span class="qn-status" data-qn-status aria-live="polite"></span></div>
                </div>
                <div class="qn-folders"><div class="ui-filters qn-chips" role="group" aria-label="${esc(T('Dossiers'))}" data-qn-folders></div></div>
                <div class="qn-bar" data-qn-bar></div>
                <p class="qn-count muted" data-qn-count></p>
                <ul class="qn-list" data-qn-list aria-label="${esc(T('Toutes les notes'))}"></ul>
            </div>
            <span class="qn-grip" data-qn-resize aria-hidden="true"></span>`;
        document.body.appendChild(el);
        const s = lsGet();
        P.sort = SORTS.some(x => x[0] === s.sort) ? s.sort : 'new';
        P.folder = s.folder === 'all' || s.folder === undefined ? 'all' : Number(s.folder) || 0;
        if (UI().listBar) {
            P.bar = UI().listBar({key: 'notes-rapides', remember: false, search: {placeholder: T('Chercher dans les notes…')},
                sort: {options: SORTS.map(([v, l]) => [v, T(l)]), value: P.sort},
                onChange: st => { P.q = st.q || ''; if (st.sort && st.sort !== P.sort) { P.sort = st.sort; lsSet({sort: P.sort}); } paintList(); }});
            el.querySelector('[data-qn-bar]').appendChild(P.bar);
        } else {
            el.querySelector('[data-qn-bar]').innerHTML = `<input type="search" class="qn-q" data-qn-q placeholder="${esc(T('Chercher dans les notes…'))}" aria-label="${esc(T('Chercher dans les notes…'))}">`;
            el.querySelector('[data-qn-q]').addEventListener('input', e => { P.q = e.target.value; paintList(); });
        }
        bind(el);
        geometry(el);
        return el;
    }

    function paintFolders() {
        const box = P.el?.querySelector('[data-qn-folders]'); if (!box) return;
        const cnt = id => P.notes.filter(n => n.folder_id === id).length;
        const chip = (val, label, n, extra = '') => `<button type="button" data-qn-folder="${val}" class="${String(P.folder) === String(val) ? 'is-active' : ''}" aria-pressed="${String(P.folder) === String(val)}"${extra}>${esc(label)} <small>${n}</small></button>`;
        if (P.folder !== 'all' && P.folder !== 0 && !P.folders.some(f => f.id === P.folder)) P.folder = 'all';
        box.innerHTML = [chip('all', T('Toutes'), P.notes.length), chip(0, `📥 ${T('À trier')}`, cnt(0), ' data-qn-drop="0"'),
            ...P.folders.map(f => chip(f.id, `📁 ${f.name}`, cnt(f.id), ` data-qn-drop="${f.id}"`)),
            P.folder !== 'all' && P.folder !== 0 ? `<button type="button" class="qn-fmore" data-qn-fmore title="${esc(T('Renommer ou supprimer ce dossier'))}" aria-label="${esc(T('Renommer ou supprimer ce dossier'))}">⋯</button>` : '',
            `<button type="button" class="qn-fadd" data-qn-fadd>${esc(T('＋ Dossier'))}</button>`].join('');
    }
    function itemHtml(n) {
        const body = String(n.body || ''), first = firstLine(n), rest = body.replace(/^\s*[^\n]*\n?/, '').replace(/\s+/g, ' ').trim();
        const w = whereText(n.ctx), active = P.cur?.id === n.id;
        return `<li class="qn-item${n.pinned ? ' is-pinned' : ''}${active ? ' is-current' : ''}" draggable="true" data-qn-id="${n.id}">
            <button type="button" class="qn-open" data-qn-open title="${esc(T('Ouvrir cette note'))}"><b class="qn-first">${n.pinned ? '<span aria-label="' + esc(T('Épinglée')) + '">📌</span> ' : ''}${esc(first)}</b>${rest ? `<small class="qn-rest">${esc(rest.slice(0, 140))}</small>` : ''}</button>
            <div class="qn-item-meta">${w ? `<button type="button" class="qn-where" data-qn-go title="${esc(T('Aller à l’endroit où elle a été écrite'))}">↗ ${esc(w)}</button>` : ''}
                <span class="qn-date">${UI().when ? UI().when(n.updated_at || n.created_at) : esc(String(n.updated_at || n.created_at || ''))}</span>${P.folder === 'all' ? `<span class="qn-in">📁 ${esc(folderName(n.folder_id))}</span>` : ''}</div>
            <button type="button" class="qn-ib qn-more" data-qn-more aria-haspopup="true" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions'))}">⋯</button></li>`;
    }
    function paintList() {
        if (!P.el) return;
        paintFolders();
        const list = P.el.querySelector('[data-qn-list]'), vis = visible();
        P.el.querySelector('[data-qn-count]').textContent = plural(vis.length, 'note', 'notes');
        if (!P.notes.length) { list.innerHTML = `<li class="qn-empty">${esc(T('Aucune note pour l’instant. Écris au-dessus : chaque note retient l’endroit où tu l’as écrite.'))}</li>`; return; }
        if (!vis.length) { list.innerHTML = `<li class="qn-empty">🔍 ${esc(T('Rien ne correspond.'))}</li>`; return; }
        if (P.sort === 'place') {
            let last = null; list.innerHTML = vis.map(n => { const w = whereText(n.ctx) || T('Sans endroit'); const head = w !== last ? `<li class="qn-group" role="presentation">${esc(w)}</li>` : ''; last = w; return head + itemHtml(n); }).join('');
        } else list.innerHTML = vis.map(itemHtml).join('');
        ext.liensOutils?.decorateNotes?.(list, vis); // ↗ ce que la note est devenue (app-liens-outils.js)
    }
    function paintEditor() {
        if (!P.el) return;
        const ta = P.el.querySelector('[data-qn-text]');
        if (ta.value !== (P.cur?.body || '')) ta.value = P.cur?.body || '';
        const w = whereText(P.cur?.ctx);
        P.el.querySelector('[data-qn-where]').innerHTML = w ? `${esc(T('Écrite dans'))} <button type="button" class="qn-where" data-qn-go-cur title="${esc(T('Aller à l’endroit où elle a été écrite'))}">↗ ${esc(w)}</button>` : '';
        status(P.cur?.id ? 'saved' : '');
    }
    function status(s) {
        const el = P.el?.querySelector('[data-qn-status]'); if (!el) return;
        el.textContent = s === 'saved' ? `✓ ${T('Enregistré')}` : s === 'saving' ? T('Enregistrement…') : s === 'error' ? `⛔ ${T('Pas enregistré')}` : '';
        el.className = `qn-status${s ? ' is-' + s : ''}`;
    }

    /* ═════ écrire, enregistrer ═════ */
    function newDraft() { P.cur = {id: 0, body: '', folder_id: typeof P.folder === 'number' ? P.folder : 0, ctx: context()}; }
    function queueSave(delay = 500) { P.dirty = true; status('saving'); clearTimeout(P.timer); P.timer = setTimeout(() => flush(), delay); }
    function flush() {
        clearTimeout(P.timer);
        if (!P.dirty || !P.cur) return P.chain;
        P.dirty = false;
        const cur = P.cur;
        P.chain = P.chain.then(async () => {
            const body = cur === P.cur && P.el ? P.el.querySelector('[data-qn-text]').value : cur.body;
            if (!cur.id && !body.trim()) { status(''); return; }
            try {
                const r = await api('qnote_save', cur.id ? {id: cur.id, body} : {body, folder_id: cur.folder_id || 0, ctx: cur.ctx});
                if (r?.note) { Object.assign(cur, r.note); upsert(r.note); }
                if (cur === P.cur) { status('saved'); paintList(); }
            } catch (e) { P.dirty = true; if (cur === P.cur) status('error'); A().toast?.(e.message || String(e), 'error'); }
        });
        return P.chain;
    }
    async function openNote(id) {
        await flush();
        const n = byId(id); if (!n) return;
        P.cur = n; paintEditor(); paintList();
        const ta = P.el.querySelector('[data-qn-text]'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    async function startNew() {
        await flush();
        newDraft(); paintEditor(); paintList();
        P.el?.querySelector('[data-qn-text]')?.focus();
    }

    /* ═════ actions sur une note ═════ */
    async function goTo(n) {
        const c = n?.ctx || {}, app = A(), st = app.state; if (!st) return;
        if (window.innerWidth <= 560) close();
        if (c.person_id) return app.openPersonById?.(c.person_id);
        if (c.investigation_id) { st.enquetesTab = 'enquetes'; st.currentBattueId = 0; st.currentBoardId = 0; st.currentInvestigationId = c.investigation_id; return app.setModule?.('enquetes'); }
        if (c.fiche_id) { st.ficheId = c.fiche_id; return app.setModule?.('fiches'); }
        if (c.hash && c.hash !== location.hash) { location.hash = c.hash; return; }
        if (c.module) return app.setModule?.(c.module);
    }
    async function setPinned(n, on) {
        const r = await api('qnote_pin', {id: n.id, pinned: on}); upsert(r.note); if (P.cur?.id === n.id) P.cur = byId(n.id); paintList();
    }
    async function moveTo(n, folder, {undo = true} = {}) {
        const was = n.folder_id; if (was === folder) return;
        const r = await api('qnote_move', {id: n.id, folder_id: folder}); upsert(r.note); if (P.cur?.id === n.id) P.cur = byId(n.id); paintList();
        if (undo) A().undoToast?.(T('Note rangée dans « {f} ».', {f: folderName(folder)}), {icon: '📁', undo: () => moveTo(byId(n.id) || n, was, {undo: false}), redo: () => moveTo(byId(n.id) || n, folder, {undo: false})});
    }
    async function remove(n) {
        if (P.cur?.id === n.id) { clearTimeout(P.timer); P.dirty = false; await P.chain; }
        await api('qnote_delete', {id: n.id});
        P.notes = P.notes.filter(x => x.id !== n.id);
        if (P.cur?.id === n.id) newDraft();
        paintEditor(); paintList();
        const restore = async () => { const r = await api('qnote_restore', {id: n.id}); upsert(r.note); paintList(); };
        const again = async () => { await api('qnote_delete', {id: n.id}); P.notes = P.notes.filter(x => x.id !== n.id); if (P.cur?.id === n.id) { newDraft(); paintEditor(); } paintList(); };
        A().undoToast?.(T('Note supprimée : « {t} ».', {t: firstLine(n).slice(0, 40)}), {icon: '🗑', undo: restore, redo: again});
    }
    function noteMenu(btn, n) {
        const items = [
            {key: 'pin', icon: '📌', label: n.pinned ? T('Retirer l’épingle') : T('Épingler en haut'), run: () => setPinned(n, !n.pinned).catch(err)},
            {key: 'move', icon: '📁', label: T('Ranger dans…'), run: () => folderMenu(btn, n)},
            whereText(n.ctx) ? {key: 'go', icon: '↗', label: T('Aller à l’endroit où elle a été écrite'), run: () => goTo(n)} : null,
            ...(ext.liensOutils?.noteMenuItems?.(btn, n) || []), // 📒 Journal, ⏰ rappel, 📌 piste (app-liens-outils.js)
            '-', {key: 'del', icon: '🗑', label: T('Supprimer'), danger: true, run: () => remove(n).catch(err)},
        ].filter(Boolean);
        UI().menuAt?.(btn, items, {id: 'notes-rapides:note'});
    }
    function folderMenu(btn, n) {
        const items = [{key: 'f0', icon: n.folder_id === 0 ? '✓' : '📥', label: T('À trier'), run: () => moveTo(n, 0).catch(err)},
            ...P.folders.map(f => ({key: 'f' + f.id, icon: n.folder_id === f.id ? '✓' : '📁', label: f.name, run: () => moveTo(n, f.id).catch(err)})),
            '-', {key: 'new', icon: '＋', label: T('Nouveau dossier…'), run: async () => { const f = await newFolder(); if (f) await moveTo(byId(n.id) || n, f.id); }}];
        UI().menuAt?.(btn.isConnected ? btn : P.el.querySelector('[data-qn-fadd]'), items, {id: 'notes-rapides:ranger', title: T('Ranger dans…'), reorder: false});
    }
    const err = e => A().toast?.(e?.message || String(e), 'error');

    /* ═════ dossiers ═════ */
    async function newFolder() {
        const name = await A().askText?.({title: T('Nouveau dossier'), placeholder: T('Nom du dossier'), okLabel: T('Créer')});
        if (!name || !String(name).trim()) return null;
        const r = await api('qnote_folder_save', {name: String(name).trim()});
        P.folders.push({id: r.folder.id, name: r.folder.name, position: P.folders.length + 1});
        paintList();
        return r.folder;
    }
    async function renameFolder(f) {
        const name = await A().askText?.({title: T('Renommer le dossier'), value: f.name, okLabel: T('Renommer')});
        if (!name || !String(name).trim() || String(name).trim() === f.name) return;
        const old = f.name;
        const put = async v => { await api('qnote_folder_save', {id: f.id, name: v}); const x = P.folders.find(y => y.id === f.id); if (x) x.name = v; paintList(); };
        await put(String(name).trim());
        A().undoToast?.(T('Dossier renommé : « {f} ».', {f: String(name).trim()}), {icon: '📁', undo: () => put(old), redo: () => put(String(name).trim())});
    }
    async function deleteFolder(f) {
        const r = await api('qnote_folder_delete', {id: f.id});
        const moved = Array.isArray(r.moved) ? r.moved : [];
        const drop = () => { P.folders = P.folders.filter(x => x.id !== f.id); P.notes.forEach(n => { if (n.folder_id === f.id) n.folder_id = 0; }); if (P.folder === f.id) { P.folder = 'all'; lsSet({folder: 'all'}); } paintList(); };
        drop();
        A().undoToast?.(T('Dossier « {f} » supprimé : ses notes sont dans « À trier ».', {f: f.name}), {icon: '🗑',
            undo: async () => { await api('qnote_folder_restore', {id: f.id, notes: moved}); P.folders.push(f); P.folders.sort((a, b) => a.position - b.position || a.id - b.id); P.notes.forEach(n => { if (moved.includes(n.id)) n.folder_id = f.id; }); paintList(); },
            redo: async () => { await api('qnote_folder_delete', {id: f.id}); drop(); }});
    }
    function folderMore(btn, f) {
        UI().menuAt?.(btn, [{key: 'rename', icon: '✎', label: T('Renommer…'), run: () => renameFolder(f).catch(err)},
            {key: 'del', icon: '🗑', label: T('Supprimer le dossier'), danger: true, run: () => deleteFolder(f).catch(err)}], {id: 'notes-rapides:dossier', title: `📁 ${f.name}`});
    }

    /* ═════ branchements de la fenêtre ═════ */
    function bind(el) {
        const ta = el.querySelector('[data-qn-text]');
        ta.addEventListener('input', () => { if (!P.cur) newDraft(); P.cur.body = ta.value; queueSave(); });
        ta.addEventListener('blur', () => flush());
        el.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
            if (b.matches('[data-qn-close]')) return close();
            if (b.matches('[data-qn-new]')) return startNew();
            if (b.matches('[data-qn-go-cur]')) return goTo(P.cur);
            if (b.matches('[data-qn-fadd]')) return newFolder().catch(err);
            if (b.matches('[data-qn-fmore]')) { const f = P.folders.find(x => x.id === P.folder); if (f) folderMore(b, f); return; }
            if (b.matches('[data-qn-folder]')) { const v = b.dataset.qnFolder; P.folder = v === 'all' ? 'all' : Number(v); lsSet({folder: P.folder}); paintList(); el.querySelector(`[data-qn-folder="${v}"]`)?.focus(); return; }
            const li = b.closest('[data-qn-id]'), n = li && byId(li.dataset.qnId); if (!n) return;
            if (b.matches('[data-qn-open]')) return openNote(n.id);
            if (b.matches('[data-qn-go]')) return goTo(n);
            if (b.matches('[data-qn-more]')) return noteMenu(b, n);
        });
        el.addEventListener('contextmenu', e => {
            const chip = e.target.closest('[data-qn-folder]'); const f = chip && P.folders.find(x => x.id === Number(chip.dataset.qnFolder));
            if (f) { e.preventDefault(); folderMore(chip, f); return; }
            const li = e.target.closest('[data-qn-id]'), n = li && byId(li.dataset.qnId);
            if (n) { e.preventDefault(); noteMenu(li.querySelector('[data-qn-more]'), n); }
        });
        el.addEventListener('keydown', e => {
            if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('.ui-pop')) { e.preventDefault(); e.stopPropagation(); close(); }
        });
        // glisser une note sur un dossier
        el.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-qn-id]'); if (!li) return; e.dataTransfer.setData('text/x-lcnda-qnote', li.dataset.qnId); e.dataTransfer.effectAllowed = 'move'; li.classList.add('is-dragging'); });
        el.addEventListener('dragend', e => { e.target.closest?.('[data-qn-id]')?.classList.remove('is-dragging'); el.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); });
        el.addEventListener('dragover', e => { const t = e.target.closest?.('[data-qn-drop]'); if (!t || ![...(e.dataTransfer?.types || [])].includes('text/x-lcnda-qnote')) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; el.querySelectorAll('.is-drop').forEach(x => x !== t && x.classList.remove('is-drop')); t.classList.add('is-drop'); });
        el.addEventListener('dragleave', e => { const t = e.target.closest?.('[data-qn-drop]'); if (t && !t.contains(e.relatedTarget)) t.classList.remove('is-drop'); });
        el.addEventListener('drop', e => { const t = e.target.closest?.('[data-qn-drop]'); if (!t) return; e.preventDefault(); t.classList.remove('is-drop'); const n = byId(e.dataTransfer.getData('text/x-lcnda-qnote')); if (n) moveTo(n, Number(t.dataset.qnDrop)).catch(err); });
        // déplacer et agrandir (gardé pour la prochaine fois)
        const head = el.querySelector('[data-qn-drag]'), grip = el.querySelector('[data-qn-resize]');
        const drag = (start, move) => e => {
            if (el.classList.contains('is-narrow') || e.button !== 0 || (start === 'move' && e.target.closest('button'))) return;
            e.preventDefault(); const r = el.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; el.classList.add('is-moving');
            const mv = ev => move(r, ev.clientX - x0, ev.clientY - y0);
            const up = () => { el.classList.remove('is-moving'); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); const b = el.getBoundingClientRect(); lsSet({x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height)}); };
            window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
        };
        head.addEventListener('pointerdown', drag('move', (r, dx, dy) => { el.style.left = Math.max(0, Math.min(window.innerWidth - 80, r.left + dx)) + 'px'; el.style.top = Math.max(0, Math.min(window.innerHeight - 40, r.top + dy)) + 'px'; }));
        grip.addEventListener('pointerdown', drag('size', (r, dx, dy) => { el.style.width = Math.max(320, Math.min(window.innerWidth - r.left - 4, r.width + dx)) + 'px'; el.style.height = Math.max(360, Math.min(window.innerHeight - r.top - 4, r.height + dy)) + 'px'; }));
    }

    /* ═════ ouvrir, fermer ═════ */
    async function open() {
        if (!allowed()) return false;
        if (P.el) { P.el.querySelector('[data-qn-text]')?.focus(); return true; }
        P.back = document.activeElement;
        P.el = build();
        document.getElementById('notes-rapides-open')?.setAttribute('aria-expanded', 'true');
        newDraft(); paintEditor();
        P.el.querySelector('[data-qn-list]').innerHTML = `<li class="qn-empty">${UI().spinner ? UI().spinner(T('Chargement…'), {inline: true}) : esc(T('Chargement…'))}</li>`;
        P.el.querySelector('[data-qn-text]').focus();
        try { await load(true); } catch (e) { if (P.el) P.el.querySelector('[data-qn-list]').innerHTML = `<li class="qn-empty">⛔ ${esc(e.message || String(e))}</li>`; return true; }
        paintList();
        return true;
    }
    async function close() {
        if (!P.el) return;
        const el = P.el;
        await flush();
        if (P.cur?.id && !String(P.cur.body || '').trim()) { try { await api('qnote_delete', {id: P.cur.id}); P.notes = P.notes.filter(x => x.id !== P.cur.id); } catch (_) {} } // une note vidée : rien à garder
        el.remove(); if (P.el === el) { P.el = null; P.bar = null; }
        document.getElementById('notes-rapides-open')?.setAttribute('aria-expanded', 'false');
        if (P.back?.isConnected) { try { P.back.focus({preventScroll: true}); } catch (_) {} }
        P.back = null;
    }
    const toggle = () => (P.el ? close() : open());
    window.addEventListener('resize', () => { if (P.el) geometry(P.el); });
    window.addEventListener('beforeunload', () => { if (P.dirty) flush(); });

    /* ═════ le bouton 📝 de la barre du haut (rangé par app-apparence.js, clé « notes ») ═════ */
    function labelButton(b) {
        b.title = T('Notes rapides : écrire une note sans quitter l’écran'); // le raccourci : data-shortcut (app.js, SHORTCUT_BUTTONS), lu par la bulle
        b.setAttribute('aria-label', T('Notes rapides'));
    }
    function refreshButton() {
        const b = document.getElementById('notes-rapides-open'); if (!b) return;
        b.hidden = !allowed();
        if (!allowed() && P.el) { P.el.remove(); P.el = null; }
    }
    function topButton() {
        const meta = document.querySelector('.topbar .topbar-meta'); if (!meta) return false;
        let b = document.getElementById('notes-rapides-open');
        if (!b) {
            b = document.createElement('button'); b.type = 'button'; b.id = 'notes-rapides-open'; b.className = 'screen-tool qn-topbtn';
            b.innerHTML = '<span aria-hidden="true">📝</span>';
            b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
            b.addEventListener('click', () => toggle());
            meta.insertBefore(b, meta.querySelector(':scope > #aide-haut-open') || meta.querySelector(':scope > .status-dot'));
        }
        labelButton(b); refreshButton();
        new MutationObserver(refreshButton).observe(document.body, {attributes: true, attributeFilter: ['class']});
        new MutationObserver(refreshButton).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
        return true;
    }
    if (!topButton()) document.addEventListener('DOMContentLoaded', topButton, {once: true});
    window.addEventListener('lcnda:lang', () => { const b = document.getElementById('notes-rapides-open'); if (b) labelButton(b); });

    ext.notesRapides = {open, close, toggle, isOpen: () => !!P.el, allowed, context, _state: P};
})();
