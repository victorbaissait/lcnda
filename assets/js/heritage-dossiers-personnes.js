/* LCNDA — 📁 Dossiers de personnes (onglet Personnes) : ranger qui on veut dans des dossiers et des sous-dossiers, autant de niveaux qu'on
 * veut — la famille, ou des gens cités dans un document. Ranger quelqu'un ne l'enlève jamais de la liste ; on peut être dans plusieurs dossiers.
 * Serveur : lib/dossiers_personnes.php (pfd_tree, pfd_of, pfd_page, pfd_trash, pfd_write). Ce fichier, chargé au démarrage, reste petit :
 *   - le bloc « 📁 Dossiers » de la colonne Personnes (arbre, gens dedans, menu ⋯, glisser-déposer) ;
 *   - « 📁 Ranger dans un dossier… » (menu d'une ligne, menu ⋯ de la fiche), la pastille 📁 de la fiche, ⌘K, 🧭 Je veux… ;
 *   - ce que les autres outils appellent : LCNDA_EXT.dossiersPersonnes (plus bas).
 * La page d'un dossier, la fenêtre de choix et l'ajout de personnes : heritage-dossiers-personnes-page.js, à la première ouverture.
 *
 * LCNDA_EXT.dossiersPersonnes :
 *   await tree()                                      → [{id, parent, name, color, n, total, path: ['Enquête', 'Soldats']}]
 *   await choose({title, value: [ids], multiple})     → [ids] ou null (fenêtre avec l'arbre, recherche, « ＋ Nouveau dossier »)
 *   await create(nom, parentId | 0)                   → id
 *   await add(dossierId, [personIds], {note, origin: {kind, label, ref}, quiet}) · await remove(dossierId, [personIds], {quiet})
 *   await of(personId)                                → [{id, path, note, origin}]
 *   open(id)                                          → la page du dossier ; open(-1) : tous les dossiers
 * Réglages : genealogie-person-folders (partagés) ; genealogie-person-folders-open (dossiers dépliés, sur cet ordinateur).
 * Essai : tests/test-dossiers-personnes.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const api = (a, p = {}, o) => A().api(a, p, o), post = body => api('pfd_write', {}, {method: 'POST', body});
    const toast = (m, k) => A().toast?.(m, k);
    const nf = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr');
    const nPeople = n => (A().plural ? A().plural(n, 'personne', 'personnes') : `${n} ${n > 1 ? 'personnes' : 'personne'}`);
    const nFolders = n => (A().plural ? A().plural(n, 'dossier', 'dossiers') : `${n} ${n > 1 ? 'dossiers' : 'dossier'}`);
    const cmp = (a, b) => String(a).localeCompare(String(b), document.documentElement.lang || 'fr', {sensitivity: 'base', numeric: true});
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');

    /* ═════════ Réglages ═════════ */
    const KEY = 'genealogie-person-folders', EXP = 'genealogie-person-folders-open';
    /** where : top (au-dessus de la liste) | bottom | off · click : page | list | both · count : total (avec les sous-dossiers) | own | none · order : hand | az */
    const DEF = {where: 'top', open: true, click: 'page', people: true, count: 'total', order: 'hand', badge: true, marks: false, deep: true, sort: 'name', faces: true};
    const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch (_) { return d; } };
    const opt = () => ({...DEF, ...read(KEY, {})});
    function setOpt(p) {
        const v = {...read(KEY, {}), ...p}; Object.keys(v).forEach(k => { if (!(k in DEF) || v[k] === DEF[k]) delete v[k]; });
        try { if (Object.keys(v).length) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (_) {}
    }
    const exps = () => new Set((Array.isArray(read(EXP, [])) ? read(EXP, []) : []).map(Number));
    function setExp(id, on) { const s = exps(); if (on) s.add(id); else s.delete(id); try { localStorage.setItem(EXP, JSON.stringify([...s].filter(x => BY.has(x)).slice(-400))); } catch (_) {} }

    /* ═════════ L'arbre ═════════ */
    let TREE = [], BY = new Map(), MEM = {}, loaded = false, busy = null;
    const pathOf = id => { const out = [], seen = new Set(); let f = BY.get(Number(id)); while (f && !seen.has(f.id)) { seen.add(f.id); out.unshift(f.name); f = BY.get(f.parent); } return out; };
    function setTree(r) {
        TREE = (r?.folders || []).map(f => ({...f, id: Number(f.id), parent: Number(f.parent) || 0})); BY = new Map(TREE.map(f => [f.id, f])); loaded = true;
        if (r?.members) MEM = Array.isArray(r.members) ? {} : r.members;
        TREE.forEach(f => { f.path = pathOf(f.id); });
    }
    /** les sous-dossiers d'un dossier (0 : ceux du premier niveau), dans l'ordre choisi */
    const kids = id => { const l = TREE.filter(f => f.parent === Number(id)); return opt().order === 'az' ? l.sort((a, b) => cmp(a.name, b.name)) : l; };
    /** le dossier et tous ses sous-dossiers */
    const under = id => { const out = [], go = x => { if (out.includes(x)) return; out.push(x); TREE.filter(f => f.parent === x).forEach(f => go(f.id)); }; go(Number(id)); return out; };
    /** l'arbre à plat, dans l'ordre : [{f, depth}] */
    function flat(root = 0, depth = 0, out = []) { kids(root).forEach(f => { out.push({f, depth}); if (depth < 80) flat(f.id, depth + 1, out); }); return out; }
    async function load(force = false) {
        if (loaded && !force) return TREE;
        if (!busy) busy = api('pfd_tree', {members: 1}).then(setTree).finally(() => { busy = null; });
        await busy; return TREE;
    }

    /* ═════════ Écrire (toujours avec « ↶ Annuler ») ═════════ */
    async function act(body, message = '', {once = false} = {}) {
        let r; try { r = await post(body); } catch (e) { toast(e.message, 'error'); return null; }
        await changed(r);
        if (message) {
            let steps = r.undo || [];
            const swap = async () => { const x = await post({op: 'undo', steps}); steps = x.undo || []; await changed(x); };
            if (steps.length && A().undoToast) A().undoToast(message, {undo: swap, redo: once ? null : swap}); else toast(message);
        }
        return r;
    }
    /** après une écriture : l'arbre, la page ouverte, la pastille de la fiche, la liste si elle est limitée à un dossier */
    async function changed(r) {
        const had = TREE.length > 0; if (r?.tree) setTree(r.tree); else await load(true).catch(() => {});
        PS.clear(); paint(); badge();
        const st = A().state, f = String(st?.peopleFilters?.folder || '');
        if (st?.module === 'personnes') {
            if (had !== TREE.length > 0) { A().renderSidebar?.(); A().loadPeople?.(); } // le premier dossier (ou plus aucun) : le filtre « Dossier » arrive (ou s'en va)
            else if (f && f !== 'none' && !BY.has(Number(f))) onlyList(0); else if (f) A().loadPeople?.(); else decorate(document.getElementById('person-list'));
        }
        await ext.pfdPage?.refresh?.();
        document.dispatchEvent(new CustomEvent('lcnda:person-folders'));
    }

    /* ═════════ Le bloc de la colonne ═════════ */
    const PS = new Map(); // les gens montrés dans l'arbre : dossier → {total, people}
    const SHOWN = 40;
    const btn = (attr, sign, label, cls = 'pfd-m') => `<button type="button" class="${cls}" ${attr} title="${esc(label)}" aria-label="${esc(label)}">${sign}</button>`;
    function rowHtml(f, depth, o, open, cur) {
        const k = kids(f.id), has = k.length > 0 || (o.people && f.n > 0), on = open.has(f.id) && has, n = o.count === 'none' ? '' : o.count === 'own' ? f.n : f.total, d = Math.min(depth, 9);
        const tog = has ? `<button type="button" class="pfd-x" data-pfd-x aria-expanded="${on}" aria-label="${esc(on ? T('Replier « {n} »', {n: f.name}) : T('Déplier « {n} »', {n: f.name}))}">${on ? '▾' : '▸'}</button>` : '<span class="pfd-x" aria-hidden="true"></span>';
        return `<div class="pfd-row${cur === f.id ? ' is-active' : ''}" data-pfd-id="${f.id}" style="--d:${d}${f.color ? `;--pfd-c:${esc(f.color)}` : ''}"${RO() ? '' : ' draggable="true"'}>${tog}<button type="button" class="pfd-n" data-pfd-open title="${esc(f.path.join(' › '))}"><span class="pfd-ico" aria-hidden="true">${f.private ? '🔐' : '📁'}</span><span class="pfd-t">${esc(f.name)}</span></button>${tagDots(f)}${n === '' ? '' : `<span class="pfd-c" title="${esc(nPeople(n))}">${nf(n)}</span>`}${btn('data-pfd-more', '⋯', T('Actions du dossier « {n} »', {n: f.name}))}</div>`
            + (on ? k.map(x => rowHtml(x, depth + 1, o, open, cur)).join('') + (o.people && f.n ? `<div class="pfd-ps" data-pfd-ps="${f.id}" style="--d:${Math.min(depth + 1, 9)}">${psHtml(f)}</div>` : '') : '');
    }
    function psHtml(f) {
        const p = PS.get(f.id); if (!p) return `<span class="pfd-wait">${esc(T('Chargement…'))}</span>`;
        const nm = x => A().personName?.(x) || x.name;
        return p.people.map(x => `<button type="button" class="pfd-p" data-person-id="${x.id}" data-pfd-in="${f.id}"${RO() ? '' : ' draggable="true"'} title="${esc([nm(x), x.birth_year || x.death_year ? A().years?.(x) || '' : '', x.note].filter(Boolean).join(' · '))}"><span class="life-dot ${esc(x.living_status || '')}" aria-hidden="true"></span><span class="pfd-t">${esc(nm(x))}</span></button>`).join('')
            + (p.total > p.people.length ? `<button type="button" class="link-button pfd-all" data-pfd-all="${f.id}">${esc(T('Voir tout le dossier ({n})', {n: nf(p.total)}))}</button>` : '');
    }
    /** 🏷️ ses étiquettes : de petits carrés de couleur dans la colonne (le nom au survol), en toutes lettres sur sa page */
    const tagNames = f => (f.labels || []).map(l => l.name).join(', ');
    const tagDots = f => (f.labels?.length ? `<span class="pfd-dots" title="${esc('🏷️ ' + tagNames(f))}"><span class="sr-only">${esc(T('Étiquettes : {l}', {l: tagNames(f)}))}</span>${f.labels.slice(0, 5).map(l => `<i aria-hidden="true" style="background:${esc(/^#[0-9a-f]{6}$/i.test(l.color) ? l.color : '#0066cc')}"></i>`).join('')}</span>` : '');
    const curFolder = () => { const st = A().state; return st?.module === 'personnes' ? Number(st.personFolder) || 0 : 0; };
    function boxHtml() {
        const o = opt(), ro = RO(), rows = kids(0), open = exps();
        const head = `<div class="pfd-h"><button type="button" class="pfd-ht" data-pfd-fold aria-expanded="${!!o.open}"><span aria-hidden="true">${o.open ? '▾' : '▸'}</span> 📁 ${esc(T('Dossiers', {ctx: 'personnes'}))}${TREE.length ? ` <span class="pfd-c">${nf(TREE.length)}</span>` : ''}</button>${ro ? '' : btn('data-pfd-new', '＋', T('Nouveau dossier'))}${btn('data-pfd-menu', '⋯', T('Dossiers : autres actions et réglages'))}</div>`;
        if (!o.open) return head;
        const body = rows.length ? rows.map(f => rowHtml(f, 0, o, open, curFolder())).join('')
            : loaded ? `<p class="pfd-empty">${esc(T('Range qui tu veux dans des dossiers et des sous-dossiers : la famille, ou des gens cités dans un document. Personne ne quitte la liste.'))}</p>${ro ? '' : `<button type="button" class="button small secondary" data-pfd-new>＋ ${esc(T('Nouveau dossier'))}</button>`}` : `<span class="pfd-wait">${esc(T('Chargement…'))}</span>`;
        return `${head}<div class="pfd-tree">${body}</div>`;
    }
    function paint() {
        const box = document.querySelector('[data-pfd-box]'); if (!box) return;
        const had = document.activeElement?.closest?.('[data-pfd-id]')?.dataset.pfdId, at = had && ['pfd-x', 'pfd-n', 'pfd-m'].find(c => document.activeElement.classList.contains(c));
        box.innerHTML = boxHtml(); box.hidden = RO() && loaded && !TREE.length;
        if (at) box.querySelector(`[data-pfd-id="${had}"] .${at}`)?.focus({preventScroll: true});
        box.querySelectorAll('[data-pfd-ps]').forEach(async el => {
            const id = Number(el.dataset.pfdPs), f = BY.get(id); if (!f || PS.has(id)) return;
            let d; try { d = await api('pfd_page', {id, deep: 0, limit: SHOWN}); } catch (_) { return; }
            PS.set(id, {total: d.total, people: d.people.slice(0, SHOWN)}); if (el.isConnected) el.innerHTML = psHtml(f);
        });
    }
    /** appelé par la colonne Personnes (renderPeopleSidebar, app.js) */
    function sidebar(content) {
        const o = opt(), st = A().state; if (o.where === 'off' || st?.peopleScope === 'animals' || st?.personTab === 'animals') return;
        const list = content.querySelector('#person-list'); if (!list || content.querySelector('[data-pfd-box]')) return;
        const box = document.createElement('section'); box.className = 'pfd-box'; box.dataset.pfdBox = ''; box.dataset.dndOff = ''; box.setAttribute('aria-label', T('Dossiers de personnes'));
        if (o.where === 'bottom') list.after(box); else list.before(box);
        paint(); load(true).then(() => { PS.clear(); if (!box.isConnected) return; const f = String(st?.peopleFilters?.folder || ''); if (f && f !== 'none' && !BY.has(Number(f))) return onlyList(0); paint(); decorate(list); }).catch(() => { box.hidden = true; });
    }
    /** les lignes de la liste : elles se glissent sur un dossier ; une petite marque 📁 pour qui est rangé (réglage) */
    function decorate(list) {
        if (!list || opt().where === 'off') return; const marks = opt().marks, onPage = curFolder() !== 0;
        list.querySelectorAll('.person-list-item[data-person-id]').forEach(el => {
            if (!RO()) el.draggable = true; if (onPage) el.classList.remove('is-active');
            const m = (MEM[el.dataset.personId] || []).filter(id => BY.has(Number(id))), small = el.querySelector('.person-list-copy small'); el.querySelector('.pfd-mark')?.remove();
            if (marks && m.length && small) small.insertAdjacentHTML('beforeend', ` <span class="pfd-mark" title="${esc(m.map(id => pathOf(id).join(' › ')).join('\n'))}">📁${m.length > 1 ? ' ' + nf(m.length) : ''}</span>`);
        });
    }
    /** limiter la liste à un dossier (0 : tout le monde) — le filtre « Dossier » de la barre de la colonne */
    function onlyList(id) {
        const K = 'genealogie-people-column', p = read(K, {}), f = {...(p.filters || {})}; if (id) f.folder = String(id); else delete f.folder;
        try { localStorage.setItem(K, JSON.stringify({...p, filters: f, sort: p.sort || 'name'})); } catch (_) {}
        const st = A().state; if (st) st.peopleFilters = f;
        if (st?.module === 'personnes') { A().renderSidebar?.(); A().loadPeople?.(); }
    }
    /** le filtre « Dossier » (peopleFilterDefs, app.js) */
    function filterDefs() {
        if (!TREE.length) return [];
        const g = T('Dossier', {ctx: 'personnes'});
        return [{id: 'folder', group: g, label: g, type: 'select', dflt: '', options: () => [['', T('Tous les dossiers', {ctx: 'personnes'})], ['none', T('Dans aucun dossier')], ...flat().slice(0, 500).map(({f, depth}) => [String(f.id), `${'\u2003'.repeat(Math.min(depth, 6))}📁 ${f.name}`, `📁 ${f.name}`, f.total || ''])]},
            {id: 'folder_only', group: g, label: T('Sans les sous-dossiers'), text: T('Sans les sous-dossiers'), type: 'check'}];
    }

    /* ═════════ La partie chargée à la demande ═════════ */
    async function page() {
        if (!ext.pfdPage) { const ok = window.LCNDA_LAZY?.load ? await window.LCNDA_LAZY.load('dossiersPersonnes') : false; if (!ok || !ext.pfdPage) { toast(T('Cet écran n’a pas pu se charger. Recharge la page.'), 'error'); return null; } }
        return ext.pfdPage;
    }
    const open = async id => { const r = await A().openPersonFolder?.(Number(id) || -1); A().bringWorkspace?.(); return r; };
    const choose = async (o = {}) => { const p = await page(); return p ? p.choose(o) : null; };
    /** 📁 ranger une ou plusieurs personnes : la fenêtre des dossiers, cochés comme ils sont */
    async function file(ids, name = '') {
        ids = (ids || []).map(Number).filter(Boolean); if (!ids.length) return null;
        if (RO()) { toast(T('Mode consultation : rien ne peut être modifié.')); return null; }
        await load(true).catch(() => {}); const one = ids.length === 1, before = one ? (MEM[ids[0]] || []).map(Number).filter(id => BY.has(id)) : [];
        const pick = await choose({title: one ? (name ? T('Ranger « {n} » dans…', {n: name}) : T('Ranger dans un dossier')) : T('Ranger {n} dans…', {n: nPeople(ids.length)}), value: before, multiple: true, submitLabel: T('Ranger'), none: one && before.length > 0});
        if (!pick || (!pick.length && !before.length) || (one && pick.length === before.length && pick.every(x => before.includes(x)))) return null;
        const names = pick.map(id => `« ${BY.get(id)?.name || ''} »`).join(', ');
        return act({op: 'set_of', persons: ids, folders: pick}, pick.length ? T('📁 C’est rangé dans {list}. Toujours dans la liste.', {list: names}) : T('📁 Plus dans aucun dossier. Toujours dans la liste.'));
    }
    async function newFolder(parent = 0, persons = null) { const p = await page(); return p ? p.edit({parent, persons}) : null; }
    const remove = (id, deep) => { const f = BY.get(id); if (!f) return null; return act({op: 'delete', id, deep: deep ? 1 : 0}, deep ? T('Dossier « {n} » et ses sous-dossiers supprimés. Les personnes restent dans ta base.', {n: f.name}) : T('Dossier « {n} » supprimé. Les personnes restent dans ta base.', {n: f.name})).then(r => { if (r && !BY.has(curFolder()) && curFolder() > 0) open(f.parent || -1); return r; }); };
    /** monter ou descendre d'un cran parmi ses frères */
    async function shift(id, delta) {
        const f = BY.get(id); if (!f) return; if (opt().order === 'az') setOpt({order: 'hand'});
        const l = kids(f.parent).map(x => x.id), i = l.indexOf(id), j = i + delta; if (j < 0 || j >= l.length) return;
        await act({op: 'move', id, parent: f.parent, before: delta < 0 ? l[j] : l[j + 1] || 0}, T('Ordre des dossiers changé'));
    }
    function folderItems(id) {
        const f = BY.get(id); if (!f) return []; const ro = RO(), l = kids(f.parent).map(x => x.id), i = l.indexOf(id), deep = kids(id).length > 0;
        return [{key: 'open', icon: '👁', label: T('Ouvrir'), run: () => open(id)},
            {key: 'only', icon: '🔎', label: T('Montrer seulement ces personnes dans la liste'), run: () => onlyList(id)},
            ...(ro ? [] : [{key: 'people', icon: '＋', label: T('Ajouter des personnes…'), run: async () => (await page())?.addPeople(id)},
                {key: 'sub', icon: '📁', label: T('Nouveau sous-dossier…'), run: () => newFolder(id)},
                {key: 'edit', icon: '✎', label: T('Nom, couleur, étiquettes, note…'), run: async () => (await page())?.edit({id})},
                {key: 'basket', icon: '🧺', label: f.basket ? T('Ouvrir son panier') : T('Créer un panier avec ce dossier…'), run: () => (f.basket ? openBasket(f.basket) : makeBasket(id))},
                {key: 'move', icon: '⇄', label: T('Déplacer dans un autre dossier…'), run: async () => (await page())?.moveFolder(id)},
                ...(i > 0 ? [{key: 'up', icon: '↑', label: T('Monter'), run: () => shift(id, -1)}] : []), ...(i < l.length - 1 ? [{key: 'down', icon: '↓', label: T('Descendre'), run: () => shift(id, 1)}] : [])]),
            {key: 'print', icon: '🖨', label: T('Imprimer la liste'), run: async () => (await page())?.print(id)},
            {key: 'csv', icon: '⤓', label: T('Exporter en tableau (CSV)'), run: async () => (await page())?.csv(id)},
            ...(ro ? [] : ['-', {key: 'delete', icon: '🗑', label: T('Supprimer le dossier'), help: deep || f.n ? T('Ce qu’il contient remonte d’un niveau.') : '', danger: true, run: () => remove(id, false)}, ...(deep ? [{key: 'deleteall', icon: '🗑', label: T('Supprimer aussi ses sous-dossiers'), danger: true, run: () => remove(id, true)}] : [])])];
    }
    /** les dossiers au-dessus ou en dessous de la liste des personnes (avec « ↶ Annuler ») */
    function place(where, {quiet = false} = {}) {
        const was = opt().where; if (was === where) return; const go = w => { setOpt({where: w}); if (A().state?.module === 'personnes') { A().renderSidebar?.(); A().loadPeople?.(); } };
        go(where); if (!quiet) A().undoToast?.(where === 'bottom' ? T('Les dossiers sont en dessous de la liste') : T('Les dossiers sont au-dessus de la liste'), {undo: async () => go(was), redo: async () => go(where)});
    }
    /** 🧺 le panier d'un dossier */
    const openBasket = id => { const cx = ext.connexions; if (!cx?.openBasketById) return null; cx.openBasketById.last = id; return cx.openBasketById(id); };
    async function makeBasket(id) {
        const f = BY.get(id); if (!f) return null;
        const r = await act({op: 'edit', id, basket: 1, basket_follow: 1}, T('🧺 Panier « {n} » créé. Les personnes que tu rangeras dans ce dossier iront aussi dedans.', {n: f.name}));
        if (r) window.dispatchEvent(new CustomEvent('lcnda:data-changed')); return r;
    }
    function menu(at, items, o) { return at?.clientX != null ? UI().menuAt({x: at.clientX, y: at.clientY}, items, o) : UI().menuAt(at, items, o); }
    const folderMenu = (id, at) => menu(at, folderItems(id), {title: `📁 ${BY.get(id)?.name || ''}`, id: 'personnes:dossier'});
    function boxMenu(at) {
        const f = A().state?.peopleFilters?.folder;
        menu(at, [{key: 'all', icon: '👁', label: T('Voir tous les dossiers'), run: () => open(-1)},
            ...(f ? [{key: 'everyone', icon: '👥', label: T('Montrer tout le monde dans la liste'), run: () => onlyList(0)}] : TREE.length ? [{key: 'none', icon: '🔎', label: T('Montrer qui n’est dans aucun dossier'), run: () => onlyList('none')}] : []),
            {key: 'expand', icon: '▾', label: T('Tout déplier'), run: () => { TREE.forEach(x => setExp(x.id, true)); paint(); }}, {key: 'collapse', icon: '▸', label: T('Tout replier'), run: () => { TREE.forEach(x => setExp(x.id, false)); paint(); }},
            {key: 'where', icon: opt().where === 'bottom' ? '⬆' : '⬇', label: opt().where === 'bottom' ? T('Mettre les dossiers au-dessus de la liste') : T('Mettre les dossiers en dessous de la liste'), run: () => place(opt().where === 'bottom' ? 'top' : 'bottom')},
            {key: 'settings', icon: '⚙️', label: T('Réglages des dossiers…'), run: async () => (await page())?.settings()}], {title: `📁 ${T('Dossiers de personnes')}`, id: 'personnes:dossiers'});
    }
    /** ranger les gens glissés dans un dossier ; venus d'un autre dossier : les déplacer, ou les mettre aussi là */
    async function dropPeople(to, ids, from, at) {
        const f = BY.get(to); if (!f || !ids.length) return; const n = nPeople(ids.length), where = `« ${f.name} »`;
        const put = () => add(to, ids);
        if (!from || from === to || !BY.has(from)) return from === to ? null : put();
        menu(at, [{key: 'move', icon: '⇄', label: T('Déplacer dans {d}', {d: where}), run: () => act({op: 'transfer', id: from, to, persons: ids}, T('{n} : maintenant dans {d}', {n, d: where}))}, {key: 'copy', icon: '＋', label: T('Mettre aussi dans {d}', {d: where}), run: put}], {title: n, id: 'personnes:dossier-glisse'});
    }

    /* ═════════ Le contrat (les autres outils) ═════════ */
    const pub = ({id, parent, name, color, n, total, path, labels}) => ({id, parent, name, color, n, total, path, labels: labels || []});
    async function tree() { await load(true); return flat().map(x => pub(x.f)); }
    async function create(name, parent = 0) { const r = await post({op: 'create', name, parent: Number(parent) || 0}); await changed(r); if (parent) setExp(Number(parent), true); return Number(r.id); }
    async function add(id, ids, {note = '', origin = null, quiet = false} = {}) {
        const f = BY.get(Number(id)) || (await load(true), BY.get(Number(id))), n = (ids || []).length; if (!n) return null;
        const r = await act({op: 'add', id: Number(id), persons: ids, note, ...(origin ? {origin} : {})}); if (!r) return null;
        if (!quiet) { const k = r.added?.length || 0, d = `« ${f?.name || ''} »`; if (!k) toast(T('Déjà dans {d}.', {d})); else { let steps = r.undo || []; const swap = async () => { const x = await post({op: 'undo', steps}); steps = x.undo || []; await changed(x); }; A().undoToast?.(T('📁 {n} dans {d}. Toujours dans la liste.', {n: nPeople(k), d}), {undo: swap, redo: swap}); } }
        return r;
    }
    const take = (id, ids, {quiet = false} = {}) => act({op: 'take', id: Number(id), persons: ids}, quiet ? '' : T('Hors du dossier « {d} » : {n}. Toujours dans la liste.', {n: nPeople((ids || []).length), d: BY.get(Number(id))?.name || ''}));
    async function of(id) { const r = await api('pfd_of', {person: Number(id)}); return r.folders || []; }

    /* ═════════ Gestes ═════════ */
    document.addEventListener('click', e => {
        const t = e.target; if (!t.closest) return;
        const b = t.closest('[data-pfd-badge]'); if (b) { e.preventDefault(); return badgeClick(b); }
        const box = t.closest('[data-pfd-box]'); if (!box) return;
        const row = t.closest('[data-pfd-id]'), id = Number(row?.dataset.pfdId) || 0;
        if (t.closest('[data-pfd-fold]')) { setOpt({open: !opt().open}); paint(); return box.querySelector('[data-pfd-fold]')?.focus(); }
        if (t.closest('[data-pfd-new]')) return newFolder(0);
        const m = t.closest('[data-pfd-menu]'); if (m) return boxMenu(m);
        if (t.closest('[data-pfd-x]')) { setExp(id, t.closest('[data-pfd-x]').getAttribute('aria-expanded') !== 'true'); return paint(); }
        const more = t.closest('[data-pfd-more]'); if (more) return folderMenu(id, more);
        const all = t.closest('[data-pfd-all]'); if (all) return open(all.dataset.pfdAll);
        if (t.closest('[data-pfd-open]')) { const c = opt().click; if (c !== 'page') onlyList(id); if (c !== 'list') open(id); }
    });
    document.addEventListener('contextmenu', e => {
        const box = e.target.closest?.('[data-pfd-box]'); if (!box || e.shiftKey) return;
        const row = e.target.closest('[data-pfd-id]'); if (row) { e.preventDefault(); return folderMenu(Number(row.dataset.pfdId), e); }
        const p = e.target.closest('[data-pfd-in]'); if (!p) return; e.preventDefault();
        const id = Number(p.dataset.personId), f = Number(p.dataset.pfdIn), nm = p.querySelector('.pfd-t')?.textContent || '';
        menu(e, [{key: 'open', icon: '👁', label: T('Ouvrir la fiche'), run: () => A().selectPerson(id)}, ...(RO() ? [] : [{key: 'file', icon: '📁', label: T('Ranger dans un dossier…'), run: () => file([id], nm)}, {key: 'take', icon: '✕', label: T('Sortir de « {d} »', {d: BY.get(f)?.name || ''}), run: () => take(f, [id])}])], {title: nm, id: 'personnes:dossier-personne'});
    });
    // Alt + ↑ / ↓ sur un dossier : le monter ou le descendre (avant les raccourcis de l'app : « Aller au père » est aussi Alt + ↑)
    window.addEventListener('keydown', e => {
        if (!e.altKey || e.metaKey || e.ctrlKey || !['ArrowUp', 'ArrowDown'].includes(e.key) || RO()) return;
        const r = e.target.closest?.('[data-pfd-box] [data-pfd-id]'); if (!r) return;
        e.preventDefault(); e.stopPropagation(); shift(Number(r.dataset.pfdId), e.key === 'ArrowUp' ? -1 : 1);
    }, true);
    /* glisser : une personne (de la liste, d'un dossier ou de la page) sur un dossier ; un dossier dans un autre, ou entre deux */
    let drag = null, wait = 0;
    const clear = () => { document.querySelectorAll('.pfd-row.is-over, .pfd-row.is-above, .pfd-row.is-below').forEach(x => x.classList.remove('is-over', 'is-above', 'is-below')); };
    document.addEventListener('dragstart', e => {
        const t = e.target; if (!t.closest || RO()) return; drag = null;
        const card = t.closest('[data-pfd-person]'), p = card || t.closest('.pfd-p[data-person-id], #person-list .person-list-item[data-person-id]'), r = p ? null : t.closest('[data-pfd-box] [data-pfd-id]');
        if (p) { const id = Number(p.dataset.pfdPerson || p.dataset.personId), sel = card ? ext.pfdPage?.selected?.() || [] : []; drag = {people: sel.includes(id) ? sel : [id], from: Number(p.dataset.pfdIn) || 0}; } else if (r) drag = {folder: Number(r.dataset.pfdId)}; else return;
        try { e.dataTransfer.setData('text/plain', drag.folder ? BY.get(drag.folder)?.name || '' : t.textContent.trim().slice(0, 80)); e.dataTransfer.effectAllowed = 'copyMove'; } catch (_) {}
    });
    const zone = (r, e) => { if (!drag?.folder) return 'is-over'; const b = r.getBoundingClientRect(), y = (e.clientY - b.top) / Math.max(1, b.height); return y < .28 ? 'is-above' : y > .72 ? 'is-below' : 'is-over'; };
    document.addEventListener('dragover', e => {
        if (!drag) return; const r = e.target.closest?.('[data-pfd-box] [data-pfd-id], .pfd-tile[data-pfd-id]'); clear(); if (!r) { clearTimeout(wait); wait = 0; dragover.id = 0; return; }
        const id = Number(r.dataset.pfdId); if (drag.folder && under(drag.folder).includes(id)) return;
        e.preventDefault(); r.classList.add(r.classList.contains('pfd-tile') ? 'is-over' : zone(r, e));
        if (dragover.id !== id) { clearTimeout(wait); dragover.id = id; wait = setTimeout(() => { if (drag && BY.has(id) && r.closest('[data-pfd-box]') && !exps().has(id) && kids(id).length) { setExp(id, true); paint(); } }, 700); }
    });
    const dragover = {id: 0};
    document.addEventListener('dragend', () => { drag = null; clear(); clearTimeout(wait); });
    document.addEventListener('drop', async e => {
        const d = drag, r = e.target.closest?.('[data-pfd-box] [data-pfd-id], .pfd-tile[data-pfd-id]'); clearTimeout(wait); if (!d || !r) { drag = null; clear(); return; }
        e.preventDefault(); e.stopPropagation(); const id = Number(r.dataset.pfdId), z = r.classList.contains('pfd-tile') ? 'is-over' : zone(r, e); drag = null; clear();
        if (d.people) return dropPeople(id, d.people, d.from, e);
        if (under(d.folder).includes(id)) return; const f = BY.get(id), me = BY.get(d.folder); if (!f || !me) return;
        if (z === 'is-over') { await act({op: 'move', id: d.folder, parent: id}, T('« {a} » est maintenant dans « {b} »', {a: me.name, b: f.name})); setExp(id, true); return paint(); }
        if (opt().order === 'az') setOpt({order: 'hand'});
        const l = kids(f.parent).map(x => x.id).filter(x => x !== d.folder), i = l.indexOf(id);
        await act({op: 'move', id: d.folder, parent: f.parent, before: z === 'is-above' ? id : l[i + 1] || 0}, f.parent === me.parent ? T('Ordre des dossiers changé') : f.parent ? T('« {a} » est maintenant dans « {b} »', {a: me.name, b: BY.get(f.parent)?.name || ''}) : T('« {a} » est maintenant au premier niveau', {a: me.name}));
    });

    /* ═════════ La fiche : pastille et menu ⋯ ═════════ */
    async function badge(detail = null) {
        const host = document.querySelector('#workspace .person-page .person-hero-status'), id = Number(detail?.person?.id || A().state?.currentPerson?.person?.id); if (!host || !id) return;
        if (!opt().badge) { host.querySelectorAll('[data-pfd-badge]').forEach(x => x.remove()); return; }
        await load().catch(() => {}); if (!host.isConnected || Number(A().state?.currentPerson?.person?.id) !== id) return;
        host.querySelectorAll('[data-pfd-badge]').forEach(x => x.remove());
        const mine = (MEM[id] || []).map(Number).filter(x => BY.has(x)); if (!mine.length) return;
        host.insertAdjacentHTML('beforeend', `<button type="button" class="ui-badge pfd-badge" data-pfd-badge="${id}" title="${esc(mine.map(x => pathOf(x).join(' › ')).join('\n'))}">📁 ${esc(mine.length === 1 ? BY.get(mine[0]).name : nFolders(mine.length))}</button>`);
    }
    function badgeClick(b) {
        const id = Number(b.dataset.pfdBadge), mine = (MEM[id] || []).map(Number).filter(x => BY.has(x)), nm = A().personName?.(A().state?.currentPerson?.person || {}) || '';
        menu(b, [...mine.map(x => ({key: 'f' + x, icon: '📁', label: pathOf(x).join(' › '), run: () => open(x)})), ...(RO() ? [] : ['-', {key: 'file', icon: '✎', label: T('Changer ses dossiers…'), run: () => file([id], nm)}])], {title: nm, id: 'personnes:dossiers-fiche'});
    }
    (ext.afterPerson = ext.afterPerson || []).push(d => { setTimeout(() => badge(d), 0); });
    (ext.personMoreItems = ext.personMoreItems || []).push(d => { const p = d?.person; return p?.id && !RO() ? {key: 'dossiers-personnes', name: T('Ranger dans un dossier…'), icon: '📁', label: T('Ranger dans un dossier…'), run: () => file([p.id], A().personName?.(p) || '')} : null; });

    /* ═════════ ⌘K, 🧭 Je veux… ═════════ */
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(Boolean); if (!w.length || fold(q).replace(/[^a-z0-9]/g, '').length < 2) return [];
        const out = TREE.filter(f => { const own = fold(`${f.name} ${tagNames(f)}`), h = fold(f.path.join(' ') + ' dossier ') + own; return w.every(x => h.includes(x)) && w.some(x => own.includes(x)); }).slice(0, 6).map(f => ({label: `📁 ${f.name}`, hint: f.path.length > 1 ? f.path.slice(0, -1).join(' › ') : T('Dossier de personnes'), go: () => open(f.id)}));
        if (w.every(x => fold(`${T('Dossiers de personnes')} dossiers de personnes ranger sous-dossiers`).includes(x))) out.unshift({label: `📁 ${T('Dossiers de personnes')}`, hint: T('Personnes'), go: () => open(-1)});
        return out;
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [H('pfd_ranger', 'ranger', '📁', 'Ranger des personnes dans des dossiers', 'Des dossiers et des sous-dossiers de personnes, de la famille ou non : personne ne quitte la liste.', ['Personnes', '📁 Dossiers'],
        {act: ['mettre', 'ajouter'], obj: ['personne'], ro: true, words: 'dossier sous-dossier classer regrouper gens cites hors famille soldats voisins temoins', phrases: ['ranger des personnes dans un dossier', 'créer un dossier de personnes', 'faire un sous-dossier de personnes'], go: () => open(-1), target: '[data-pfd-box], .pfd-page'})]);
    window.addEventListener('lcnda:data-changed', () => { if (!busy) loaded = loaded && !!document.querySelector('[data-pfd-box]'); });

    ext.dossiersPersonnes = {tree, choose, create, add, remove: take, of, open, file, sidebar, decorate, filterDefs, load, renderPage: async (...a) => (await page())?.render(...a), refresh: () => ext.pfdPage?.refresh?.(),
        core: {T, esc, RO, api, post, act, toast, nf, cmp, fold, nPeople, nFolders, opt, setOpt, DEF, KEY, setExp, kids, under, flat, pathOf, get: id => BY.get(Number(id)), all: () => TREE, members: id => (MEM[id] || []).map(Number).filter(x => BY.has(x)), load, paint, decorate, badge, open, onlyList, folderMenu, folderItems, newFolder, remove, menu, dropPeople, take, add, place, openBasket, makeBasket, tagNames}};
})();
