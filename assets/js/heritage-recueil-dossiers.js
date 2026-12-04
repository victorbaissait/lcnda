/* LCNDA — 📁 Ranger les recueils (Documents › Recueils ; serveur : lib/recueil_dossiers.php).
 * À gauche de la liste, un arbre de dossiers (un tiroir en haut sur téléphone) :
 *  - « 🏛 Par service et série » : rangés tout seuls par service d'archives (sinon par lieu de conservation), puis par série
 *    (la série écrite, sinon celle qu'on lit au début de la cote : « 3 E 12/4 » → 3 E, « C 1234 » → C) ;
 *  - « 📁 Mes dossiers » : des dossiers et sous-dossiers à soi, à toute profondeur (créer, renommer, déplacer, supprimer) ; « Sans dossier ».
 * Glisser un recueil sur un dossier (ou sur un service, une série), glisser un dossier dans un autre ; au clavier : « Déplacer vers… ».
 * Chaque changement : « ↶ Annuler » (aucune question). Mode consultation : l'arbre se voit, rien ne se change.
 * Dans la fenêtre « Modifier le recueil » : le dossier, et la série déduite de la cote (suggestions : les séries du service, les cotes déjà vues).
 * Réglage (cet ordinateur et « 💾 toute l’app ») : genealogie-recueils-dossiers {view, sel, shut}. Essai : tests/test-recueils-dossiers.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const T = (k, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? ''));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const post = (action, body) => A().api(action, {}, {method: 'POST', body});
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const PREF = 'genealogie-recueils-dossiers';
    const pref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPref = patch => { try { localStorage.setItem(PREF, JSON.stringify({...pref(), ...patch})); } catch (_) {} };
    const view = () => (pref().view === 'free' ? 'free' : 'auto');
    const sel = () => String(pref().sel || 'all');
    const shut = () => new Set(Array.isArray(pref().shut) ? pref().shut : []);
    let DATA = {folders: [], services: [], recueils: []}, refresh = null, drag = null;

    /** la série d'une cote (comme archive_series_of, lib/archive_services.php) : « 3 E 12/4 » → « 3 E », « C 1234 » → « C » */
    const seriesOf = cote => { const m = String(cote || '').match(/^\s*(\d{0,3})\s*([A-Za-z]{1,4})(?=$|[\s\d/._-])/); return m ? ((m[1] ? m[1] + ' ' : '') + m[2].toUpperCase()).trim() : ''; };
    const serieKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    const serieOfRow = r => String(r.series || '').trim() || seriesOf(r.reference);

    /* ─── les dossiers à soi ─── */
    const folders = () => DATA.folders || [];
    const folderById = id => folders().find(f => f.id === Number(id));
    const kidsOf = pid => folders().filter(f => (f.parent_id || 0) === (pid || 0)).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'fr', {numeric: true}));
    const subtree = id => { const out = new Set([Number(id)]); let grew = true; while (grew) { grew = false; folders().forEach(f => { if (out.has(f.parent_id) && !out.has(f.id)) { out.add(f.id); grew = true; } }); } return out; };
    const folderPath = id => { const out = []; let f = folderById(id), n = 0; while (f && n++ < 50) { out.unshift(f.name); f = folderById(f.parent_id); } return out.join(' › '); };
    const inFolder = r => (r.folder_id && folderById(r.folder_id) ? r.folder_id : 0);

    /* ─── le classement automatique : service (ou lieu) › série ─── */
    const svcById = id => (DATA.services || []).find(s => s.id === Number(id));
    function svcKeyOf(r) {
        if (r.archive_service_id && svcById(r.archive_service_id)) return 's:' + r.archive_service_id;
        const p = String(r.place_text || '').trim();
        return p ? 'p:' + p.toLowerCase() : 'n';
    }
    function autoGroups(rows) {
        const g = new Map();
        rows.forEach(r => {
            const k = svcKeyOf(r);
            if (!g.has(k)) { const s = k.startsWith('s:') ? svcById(r.archive_service_id) : null; g.set(k, {key: k, label: s ? (s.short_name || s.name) : k === 'n' ? T('Sans service d’archives') : String(r.place_text).trim(), title: s ? s.name : '', ico: s ? '🏛' : k === 'n' ? '❔' : '📍', svc: s, series: new Map(), rows: []}); }
            const grp = g.get(k); grp.rows.push(r);
            const se = serieOfRow(r), sk = serieKey(se) || '-';
            if (!grp.series.has(sk)) { const decl = grp.svc?.series?.find(x => serieKey(x.code) === sk); grp.series.set(sk, {key: k + '|' + sk, code: se, label: se || T('Sans série'), title: decl?.label || '', rows: []}); }
            grp.series.get(sk).rows.push(r);
        });
        return [...g.values()].sort((a, b) => (a.key === 'n') - (b.key === 'n') || a.label.localeCompare(b.label, 'fr', {numeric: true}));
    }

    /** ce que montre la sélection de l'arbre */
    function filter(rows, data) {
        if (data) DATA = {folders: data.folders || [], services: data.services || [], recueils: data.recueils || []};
        const k = sel();
        if (k === 'all') return rows;
        if (view() === 'free') {
            if (k === 'none') return rows.filter(r => !inFolder(r));
            if (k.startsWith('f:')) { if (!folderById(k.slice(2))) return rows; const set = subtree(k.slice(2)); return rows.filter(r => set.has(inFolder(r))); }
            return rows;
        }
        const [sk, se] = k.split('|');
        const out = rows.filter(r => svcKeyOf(r) === sk && (se === undefined || (serieKey(serieOfRow(r)) || '-') === se));
        return out.length || DATA.recueils.some(r => svcKeyOf(r) === sk) ? out : rows;
    }
    const active = () => sel() !== 'all';

    /* ─── l'arbre ─── */
    const count = n => `<span class="rcd-n" aria-label="${esc(T('Recueils : {n}', {n: String(n)}))}">${n}</span>`;
    function nodeHtml({key, ico, label, title = '', n, kids = '', drop = '', drag: dragId = 0, menu = '', depth = 0}) {
        const open = !shut().has(key), on = sel() === key;
        return `<li role="treeitem" aria-selected="${on}"${kids ? ` aria-expanded="${open}"` : ''}><div class="rcd-node${on ? ' is-active' : ''}" data-rcd-key="${esc(key)}"${drop ? ` data-rcd-drop="${esc(drop)}"` : ''}${dragId && !ro() ? ` draggable="true" data-rcd-folder="${dragId}"` : ''} style="--rcd-d:${depth}">
            ${kids ? `<button type="button" class="rcd-twist" data-rcd-twist aria-label="${esc(open ? T('Replier') : T('Déplier'))}">${open ? '▾' : '▸'}</button>` : '<span class="rcd-twist" aria-hidden="true"></span>'}
            <button type="button" class="rcd-pick" data-rcd-pick${title ? ` title="${esc(title)}"` : ''}><span aria-hidden="true">${ico}</span> <span class="rcd-lab">${esc(label)}</span></button>${count(n)}${menu}</div>${kids && open ? `<ul role="group">${kids}</ul>` : ''}</li>`;
    }
    const folderMenu = f => (ro() ? '' : `<details class="ui-more rcd-more"><summary class="icon-button small" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions'))}">⋯</summary><div class="ui-ph-menu" role="menu">
        <button type="button" role="menuitem" data-rcd-fnew="${f.id}">＋ ${esc(T('Nouveau sous-dossier'))}</button><button type="button" role="menuitem" data-rcd-fren="${f.id}">✎ ${esc(T('Renommer'))}</button>
        <button type="button" role="menuitem" data-rcd-fmove="${f.id}">📁 ${esc(T('Déplacer vers…'))}</button><button type="button" role="menuitem" data-rcd-fdel="${f.id}">🗑 ${esc(T('Supprimer le dossier'))}</button></div></details>`);
    function treeHtml(rows) {
        if (view() === 'free') {
            const n = {}; rows.forEach(r => { const f = inFolder(r); n[f] = (n[f] || 0) + 1; });
            const total = id => [...subtree(id)].reduce((s, x) => s + (n[x] || 0), 0);
            const walk = (pid, d) => kidsOf(pid).map(f => nodeHtml({key: 'f:' + f.id, ico: '📁', label: f.name, n: total(f.id), kids: walk(f.id, d + 1), drop: 'f:' + f.id, drag: f.id, menu: folderMenu(f), depth: d})).join('');
            return nodeHtml({key: 'all', ico: '📚', label: T('Tous les recueils'), n: rows.length, drop: 'root', title: ro() ? '' : T('Glisse un dossier ici pour le remettre en haut')})
                + walk(0, 0) + nodeHtml({key: 'none', ico: '📂', label: T('Sans dossier'), n: n[0] || 0, drop: 'f:0'});
        }
        const groups = autoGroups(rows);
        return nodeHtml({key: 'all', ico: '📚', label: T('Tous les recueils'), n: rows.length})
            + groups.map(g => nodeHtml({key: g.key, ico: g.ico, label: g.label, title: g.title, n: g.rows.length, drop: g.key.startsWith('p:') ? '' : g.key, depth: 0,
                kids: [...g.series.values()].sort((a, b) => (a.code === '') - (b.code === '') || a.label.localeCompare(b.label, 'fr', {numeric: true})).map(s => nodeHtml({key: s.key, ico: '🗂', label: s.label, title: s.title, n: s.rows.length, drop: g.key.startsWith('s:') && s.code ? s.key : '', depth: 1})).join('')})).join('');
    }
    function selLabel() {
        const k = sel();
        if (k === 'all') return T('Tous les recueils');
        if (view() === 'free') return k === 'none' ? T('Sans dossier') : folderPath(k.slice(2)) || T('Tous les recueils');
        const [sk, se] = k.split('|'), g = autoGroups(DATA.recueils).find(x => x.key === sk);
        return g ? g.label + (se ? ' › ' + (g.series.get(se)?.label || '') : '') : T('Tous les recueils');
    }

    /** pose l'arbre à gauche de la liste (sec : la section ; rows : les recueils de la recherche, avant le choix de l'arbre) */
    function mount(sec, {rows, onChange}) {
        refresh = onChange;
        const main = sec.querySelector('[data-rcd-main]');
        if (!main) return;
        const lay = document.createElement('div'); lay.className = 'rcd-layout'; main.before(lay);
        const narrow = window.matchMedia?.('(max-width: 760px)').matches;
        const aside = document.createElement('aside'); aside.className = 'rcd-side'; aside.setAttribute('aria-label', T('Dossiers des recueils'));
        aside.innerHTML = `<details class="rcd-drawer"${narrow ? '' : ' open'}><summary class="rcd-sum"><span aria-hidden="true">📁</span> <b>${esc(selLabel())}</b> <small class="muted">${esc(T('Changer de dossier'))} ▾</small></summary>
            <div class="rcd-panel">${window.LCNDA_UI?.segmented ? window.LCNDA_UI.segmented({label: T('Ranger les recueils'), cls: 'rcd-mode', items: [['auto', '🏛 ' + T('Par service et série')], ['free', '📁 ' + T('Mes dossiers')]].map(([k, l]) => ({on: view() === k, attrs: `data-rcd-view="${k}"`, html: esc(l)}))}) : ''}
            <ul class="rcd-tree" role="tree" aria-label="${esc(T('Dossiers des recueils'))}">${treeHtml(rows)}</ul>
            ${view() === 'free' && !ro() ? `<button type="button" class="button small secondary rcd-add" data-rcd-fnew="0">＋ ${esc(T('Nouveau dossier'))}</button>` : ''}
            ${!ro() ? `<p class="muted rcd-tip">${esc(view() === 'free' ? T('Glisse un recueil sur un dossier, ou « Déplacer vers… » dans son ⋯.') : T('Glisse un recueil sur un service ou une série pour le ranger là.'))}</p>` : ''}</div></details>`;
        lay.append(aside, main);
        aside.querySelector('.rcd-drawer').addEventListener('toggle', e => { if (!narrow && !e.target.open) e.target.open = true; });
        aside.addEventListener('click', e => {
            const v = e.target.closest('[data-rcd-view]'); if (v) { setPref({view: v.dataset.rcdView, sel: 'all'}); return refresh?.(); }
            const tw = e.target.closest('[data-rcd-twist]'); if (tw) { const k = tw.closest('[data-rcd-key]').dataset.rcdKey, s = shut(); s.has(k) ? s.delete(k) : s.add(k); setPref({shut: [...s].slice(-300)}); return refresh?.(); }
            const pk = e.target.closest('[data-rcd-pick]'); if (pk) { setPref({sel: pk.closest('[data-rcd-key]').dataset.rcdKey}); return refresh?.(); }
            const b = e.target.closest('[data-rcd-fnew],[data-rcd-fren],[data-rcd-fmove],[data-rcd-fdel]'); if (!b || ro()) return;
            b.closest('details.ui-more')?.removeAttribute('open');
            if (b.dataset.rcdFnew !== undefined) newFolder(Number(b.dataset.rcdFnew));
            else if (b.dataset.rcdFren) renameFolder(folderById(b.dataset.rcdFren));
            else if (b.dataset.rcdFmove) moveDialog({folder: folderById(b.dataset.rcdFmove)});
            else if (b.dataset.rcdFdel) deleteFolder(folderById(b.dataset.rcdFdel));
        });
        if (!ro()) bindDrag(sec, aside);
        sec.addEventListener('click', e => { const b = e.target.closest('[data-rcd-move]'); if (!b || ro()) return; e.preventDefault(); b.closest('details.ui-more')?.removeAttribute('open'); moveDialog({ids: [Number(b.dataset.rcdMove)]}); });
    }

    /* ─── glisser-déposer ─── */
    function canDrop(target) {
        if (!drag || !target) return false;
        if (drag.type === 'f') { if (view() !== 'free') return false; if (target === 'root') return true; if (!target.startsWith('f:') || target === 'f:0') return false; return !subtree(drag.id).has(Number(target.slice(2))); }
        return view() === 'free' ? target.startsWith('f:') : target === 'n' || target.startsWith('s:');
    }
    function bindDrag(sec, aside) {
        sec.querySelectorAll('[data-rcd-id]').forEach(el => { el.setAttribute('draggable', 'true'); });
        sec.addEventListener('dragstart', e => {
            const f = e.target.closest?.('[data-rcd-folder]'), r = !f && e.target.closest?.('[data-rcd-id]');
            if (!f && !r) return;
            drag = f ? {type: 'f', id: Number(f.dataset.rcdFolder)} : {type: 'r', id: Number(r.dataset.rcdId)};
            try { e.dataTransfer.setData('text/plain', (f ? 'folder:' : 'recueil:') + drag.id); e.dataTransfer.effectAllowed = 'move'; } catch (_) {}
            aside.classList.add('is-dragging');
        });
        sec.addEventListener('dragend', () => { drag = null; aside.classList.remove('is-dragging'); aside.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); });
        aside.addEventListener('dragover', e => { const n = e.target.closest('[data-rcd-drop]'); if (n && canDrop(n.dataset.rcdDrop)) { e.preventDefault(); try { e.dataTransfer.dropEffect = 'move'; } catch (_) {} aside.querySelectorAll('.is-over').forEach(x => x !== n && x.classList.remove('is-over')); n.classList.add('is-over'); } });
        aside.addEventListener('dragleave', e => { const n = e.target.closest('[data-rcd-drop]'); if (n && !n.contains(e.relatedTarget)) n.classList.remove('is-over'); });
        aside.addEventListener('drop', e => {
            const n = e.target.closest('[data-rcd-drop]'), d = drag, target = n?.dataset.rcdDrop;
            if (!n || !d || !canDrop(target)) return;
            e.preventDefault(); drag = null; n.classList.remove('is-over');
            if (d.type === 'f') moveFolder(folderById(d.id), target === 'root' ? 0 : Number(target.slice(2)));
            else if (view() === 'free') moveRecueils([d.id], Number(target.slice(2)));
            else classify([d.id], target);
        });
    }

    /* ─── les changements, chacun avec « ↶ Annuler » ─── */
    const titleOf = id => (DATA.recueils.find(r => r.id === Number(id))?.title || '');
    const done = (msg, undo) => { refresh?.(); A().undoToast ? A().undoToast(msg, {undo: async () => { await undo(); refresh?.(); }}) : A().toast(msg); };
    const fail = e => A().toast(e?.message || String(e), 'error');
    async function moveRecueils(ids, folderId) {
        try {
            const res = await post('move_recueils', {ids, folder_id: folderId}), out = res.result || res;
            if (!out.moved) return;
            const where = folderId ? '« ' + folderPath(folderId) + ' »' : T('« Sans dossier »');
            done(ids.length === 1 ? T('« {title} » rangé dans {where}.', {title: titleOf(ids[0]), where}) : T('{n} recueils rangés dans {where}.', {n: String(ids.length), where}), () => post('move_recueils', {moves: out.moves}));
        } catch (e) { fail(e); }
    }
    async function classify(ids, target) {
        const [sk, se] = target.split('|'), sid = sk === 'n' ? 0 : Number(sk.slice(2)), g = autoGroups(DATA.recueils).find(x => x.key === sk), serie = se ? g?.series.get(se)?.code : undefined;
        try {
            const res = await post('classify_recueils', serie !== undefined ? {ids, service_id: sid, series: serie} : {ids, service_id: sid}), out = res.result || res;
            if (!out.moved) return;
            const svc = svcById(sid), where = sid ? (svc?.short_name || svc?.name || '') + (serie ? ' › ' + serie : '') : T('Sans service d’archives');
            done(T('« {title} » rangé dans {where}.', {title: titleOf(ids[0]), where: '« ' + where + ' »'}), () => post('classify_recueils', {classes: out.classes}));
        } catch (e) { fail(e); }
    }
    async function newFolder(parentId) {
        const name = String((await A().askText({title: parentId ? T('Nouveau sous-dossier') : T('Nouveau dossier'), message: parentId ? T('Dans « {name} »', {name: folderPath(parentId)}) : T('Un dossier pour ranger des recueils (ex. un lieu d’archives, une série, une famille).'), value: '', okLabel: T('Créer')})) || '').trim();
        if (!name) return;
        try {
            const res = await post('save_recueil_folder', {name, parent_id: parentId || 0}), id = (res.result || res).id;
            const s = shut(); s.delete('f:' + parentId); setPref({shut: [...s]});
            done(T('Dossier « {name} » créé.', {name}), () => post('delete_recueil_folder', {id}));
        } catch (e) { fail(e); }
    }
    async function renameFolder(f) {
        if (!f) return;
        const name = String((await A().askText({title: T('Renommer le dossier'), message: '', value: f.name, okLabel: T('Renommer')})) || '').trim();
        if (!name || name === f.name) return;
        try { const res = await post('save_recueil_folder', {id: f.id, name}), b = (res.result || res).before; done(T('Dossier renommé « {name} ».', {name}), () => post('save_recueil_folder', {id: f.id, name: b.name})); } catch (e) { fail(e); }
    }
    async function moveFolder(f, parentId) {
        if (!f || (f.parent_id || 0) === (parentId || 0)) return;
        try {
            const res = await post('save_recueil_folder', {id: f.id, parent_id: parentId || 0}), b = (res.result || res).before;
            done(T('Dossier « {name} » déplacé dans {where}.', {name: f.name, where: parentId ? '« ' + folderPath(parentId) + ' »' : T('« Mes dossiers »')}), () => post('save_recueil_folder', {id: f.id, parent_id: b.parent_id}));
        } catch (e) { fail(e); }
    }
    async function deleteFolder(f) {
        if (!f) return;
        try {
            const res = await post('delete_recueil_folder', {id: f.id}), out = res.result || res;
            if (sel() === 'f:' + f.id || subtree(f.id).has(Number(sel().slice(2)))) setPref({sel: 'all'});
            done(T('Dossier « {name} » supprimé ; ses recueils sont « Sans dossier ».', {name: f.name}), () => post('restore_recueil_folder', {restore: out.restore}));
        } catch (e) { fail(e); }
    }
    /** « Déplacer vers… » : le choix au clavier (des recueils, ou un dossier) */
    function options(skip = null, withNone = true) {
        const out = withNone ? [[0, skip ? T('— En haut (Mes dossiers) —') : T('Sans dossier')]] : [];
        const walk = (pid, d) => kidsOf(pid).forEach(f => { if (skip?.has(f.id)) return; out.push([f.id, '  '.repeat(d) + '📁 ' + f.name]); walk(f.id, d + 1); });
        walk(0, 0);
        return out;
    }
    function moveDialog({ids = null, folder = null}) {
        const skip = folder ? subtree(folder.id) : null, cur = folder ? folder.parent_id || 0 : inFolder(DATA.recueils.find(r => r.id === ids[0]) || {});
        ext.openDialog({eyebrow: folder ? T('DOSSIER') : T('RECUEIL'), title: T('Déplacer vers…'), submitLabel: T('Déplacer'),
            body: `<p class="muted">${esc(folder ? folder.name : titleOf(ids[0]))}</p><label>${esc(T('Dossier'))}<select name="to" data-rcd-to>${options(skip).map(([id, l]) => `<option value="${id}"${id === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                ${!folder && !folders().length ? `<p class="muted">${esc(T('Pas encore de dossier : « ＋ Nouveau dossier » dans « 📁 Mes dossiers ».'))}</p>` : ''}`,
            onSubmit: async form => { const to = Number(new FormData(form).get('to')) || 0; if (folder) await moveFolder(folder, to); else if (to !== cur) await moveRecueils(ids, to); }});
    }

    /* ─── dans la liste : ce qu'il faut sur chaque recueil ─── */
    const itemAttrs = r => `data-rcd-id="${Number(r.id)}"`;
    const menuItem = r => (ro() ? '' : `<button type="button" role="menuitem" data-rcd-move="${Number(r.id)}">📁 ${esc(T('Déplacer vers…'))}</button>`);
    const rowAction = r => (ro() ? '' : `<button type="button" class="icon-button small" data-rcd-move="${Number(r.id)}" title="${esc(T('Déplacer vers…'))}" aria-label="${esc(T('Déplacer vers…'))}">📁</button>`);
    const emptyHtml = () => A().emptyState({icon: '📂', text: T('Ce dossier est vide.'), hint: ro() ? '' : view() === 'free' ? T('Glisse un recueil ici, ou « Déplacer vers… » dans son ⋯.') : T('Écris le service d’archives et la cote du recueil (« Modifier »).')});

    /* ─── la fenêtre « Modifier le recueil » : son dossier ; la série tirée de la cote ─── */
    function fields(r) {
        const cur = r ? inFolder({folder_id: Number(r.folder_id) || 0}) : (sel().startsWith('f:') && view() === 'free' ? Number(sel().slice(2)) : 0);
        return `<div class="form-grid rcd-fields">${folders().length ? `<label>📁 ${esc(T('Dossier'))}<select name="rcd_folder" data-rcd-folder-in data-was="${r ? cur : 0}">${options().map(([id, l]) => `<option value="${id}"${id === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}
            <p class="muted rcd-serie" data-rcd-serie aria-live="polite"></p></div>`;
    }
    function bind(dlg, r) {
        const cote = dlg.querySelector('[name=reference]'), serie = dlg.querySelector('[name=series]'), hint = dlg.querySelector('[data-rcd-serie]');
        if (!cote) return;
        const svcId = () => Number(dlg.querySelector('[name=archive_service_id]')?.value) || 0;
        const mkList = (id, vals) => { let dl = dlg.querySelector('#' + id); if (!dl) { dl = document.createElement('datalist'); dl.id = id; dlg.appendChild(dl); } dl.innerHTML = [...new Set(vals.filter(Boolean))].slice(0, 200).map(v => `<option value="${esc(typeof v === 'string' ? v : v[0])}"${typeof v === 'string' ? '' : ` label="${esc(v[1])}"`}></option>`).join(''); };
        const fill = () => {
            const sid = svcId(), same = DATA.recueils.filter(x => x.id !== r?.id && (!sid || x.archive_service_id === sid)), decl = svcById(sid)?.series || [];
            mkList('rcd-series', [...decl.map(x => [x.code, x.label || x.code]), ...same.map(serieOfRow)]);
            mkList('rcd-cotes', [...same.map(x => x.reference), ...decl.map(x => x.code + ' ')]);
        };
        cote.setAttribute('list', 'rcd-cotes'); cote.setAttribute('autocomplete', 'off'); serie?.setAttribute('list', 'rcd-series');
        let auto = serie ? (!serie.value.trim() || serieKey(serie.value) === serieKey(seriesOf(cote.value))) : false;
        const paint = () => { const s = seriesOf(cote.value); if (hint) hint.innerHTML = s ? `🗂 ${esc(T('Série'))} : <b>${esc(serie?.value.trim() || s)}</b>${auto || !serie ? ` <small>(${esc(T('lue au début de la cote ; à changer dans « 🏛 Où il est »'))})</small>` : ''}` : ''; };
        cote.addEventListener('input', () => { if (serie && auto) serie.value = seriesOf(cote.value); paint(); });
        serie?.addEventListener('input', () => { auto = !serie.value.trim(); paint(); });
        cote.addEventListener('focus', fill); serie?.addEventListener('focus', fill);
        dlg.addEventListener('change', e => { if (e.target.name === 'archive_service_id') fill(); });
        fill(); paint();
    }
    /** après « Enregistrer » : le dossier choisi (avec « ↶ Annuler » si on l'a changé) */
    async function afterSave(f, r, id) {
        if (!('rcd_folder' in f) || !id) return;
        const to = Number(f.rcd_folder) || 0, was = r ? inFolder({folder_id: Number(r.folder_id) || 0}) : 0;
        if (to === was) return;
        try { await post('move_recueils', {ids: [id], folder_id: to}); } catch (e) { fail(e); }
    }

    ext.recueilDossiers = {filter, mount, active, itemAttrs, menuItem, rowAction, emptyHtml, fields, bind, afterSave, seriesOf};
})();
