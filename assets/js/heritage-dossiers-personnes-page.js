/* LCNDA — 📁 Dossiers de personnes, la partie chargée à la demande (groupe « dossiersPersonnes », app-a-la-demande.js) :
 *   - la page d'un dossier (« #personnes/dossier-12 ») et celle de tous les dossiers (« #personnes/dossiers ») : sous-dossiers, gens
 *     dedans avec « pourquoi cette personne est là » et d'où elle vient, cases à cocher, tri, recherche, impression, tableau ;
 *   - choisir un ou plusieurs dossiers (choose), nom · couleur · note · confidentiel (edit), déplacer un dossier ;
 *   - ajouter des personnes : celles de la base, ou des gens cités (un nom par ligne), vérifiés un par un avant de créer leur fiche ;
 *   - ⚙️ les réglages des dossiers.
 * LCNDA_EXT.pfdPage = {render, refresh, choose, edit, addPeople, moveFolder, print, csv, settings, selected, parseLine}. Serveur : lib/dossiers_personnes.php.
 * Essai : tests/test-dossiers-personnes.js. */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    /** « Jean MAZAUD 1790-1850, voisin » → {first, last, birth, death, note} ; seulement ce qui est écrit, rien de deviné */
    function parseLine(line) {
        let s = String(line || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/^[\s•·*–—-]+/, '').trim(); if (!s) return null;
        const out = {first: '', last: '', birth: '', death: '', note: ''};
        let m = s.match(/\(?\s*(?:°\s*)?(\d{4})?\s*[-–—]\s*(?:†\s*)?(\d{4})?\s*\)?/);
        if (m && (m[1] || m[2])) { out.birth = m[1] || ''; out.death = m[2] || ''; s = (s.slice(0, m.index) + ',' + s.slice(m.index + m[0].length)); }
        const cut = (rx, k) => { const x = s.match(rx); if (x && !out[k]) { out[k] = x[1].trim(); s = s.replace(x[0], ','); } };
        cut(/[,;(]?\s*(?:né|née|né\(e\)|naissance|°)\s*(?:le |en )?((?:vers |avant |après )?(?:\d{1,2}(?:er)? [\p{L}]+ )?\d{4}|\d{1,2}\/\d{1,2}\/\d{4})\)?/iu, 'birth');
        cut(/[,;(]?\s*(?:mort|morte|décédé|décédée|décès|†)\s*(?:le |en )?((?:vers |avant |après )?(?:\d{1,2}(?:er)? [\p{L}]+ )?\d{4}|\d{1,2}\/\d{1,2}\/\d{4})\)?/iu, 'death');
        const at = s.search(/[,;:(]/); let nm = (at < 0 ? s : s.slice(0, at)).trim(); out.note = at < 0 ? '' : s.slice(at).replace(/^[\s,;:()]+|[\s,;:()]+$/g, '').replace(/\s*,\s*(,\s*)+/g, ', ').trim();
        const w = nm.split(' ').filter(Boolean), caps = x => { const y = x.replace(/^[dl]['’]/i, ''); return /\p{Lu}{2}/u.test(y) && y === y.toLocaleUpperCase('fr'); }, PART = /^(d[eu]|des|la|le|les|von|van|der|di|da|del|d['’]|l['’])$/i;
        // une année seule à la fin du nom : on ne sait pas ce qu'elle date, elle va dans la remarque
        while (w.length > 1 && /^\d{4}$/.test(w[w.length - 1])) out.note = [w.pop(), out.note].filter(Boolean).join(', ');
        let a = w.findIndex(caps);
        if (a < 0) { if (w.length === 1) out.last = w[0]; else { let i = w.length - 1; while (i > 1 && PART.test(w[i - 1])) i--; out.last = w.slice(i).join(' '); out.first = w.slice(0, i).join(' '); } return out; }
        let b = a; while (b + 1 < w.length && (caps(w[b + 1]) || (PART.test(w[b + 1]) && w[b + 2] && caps(w[b + 2])))) b++; while (a > 0 && PART.test(w[a - 1])) a--;
        out.last = w.slice(a, b + 1).join(' '); out.first = [...w.slice(0, a), ...w.slice(b + 1)].join(' '); return out;
    }
    if (typeof module === 'object' && module.exports) { module.exports = {parseLine}; return; }

    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, D = ext.dossiersPersonnes; if (!D) return;
    const C = D.core, {T, esc, RO, api, act, toast, nf, cmp, fold, nPeople, nFolders, opt, setOpt, kids, under, flat, pathOf, get} = C;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const nameOf = p => A().personName?.(p) || p.name || '', yearsOf = p => (p.birth_year || p.death_year ? A().years?.(p) || '' : '');
    const S = () => A().state || {};

    /* ═════════ La page ═════════ */
    const LIMIT = 200;
    let PG = null, seq = 0;
    const here = id => S().module === 'personnes' && Number(S().personFolder) === id;
    async function render(id) {
        id = Number(id) || -1; const w = document.getElementById('workspace'); if (!w) return;
        if (!PG || PG.id !== id) PG = {id, q: '', sort: opt().sort, sel: new Set(), limit: LIMIT, d: null, editing: 0};
        const my = ++seq; w.innerHTML = `<section class="page pfd-page" data-pfd-page="${id}" data-dnd-off>${UI().spinner ? UI().spinner(T('Chargement…')) : esc(T('Chargement…'))}</section>`; w.scrollTop = 0;
        await C.load(true).catch(() => {}); C.paint(); C.decorate(document.getElementById('person-list'));
        await data(my);
    }
    /** relire et redessiner sans perdre sa place (après une modification) */
    async function refresh() { if (PG && here(PG.id) && document.querySelector('.pfd-page') && !PG.editing) await data(++seq); }
    async function data(my) {
        const p = PG, w = document.getElementById('workspace'), sec = w?.querySelector('.pfd-page'); if (!sec || !p) return;
        try {
            if (p.id > 0) p.d = await api('pfd_page', {id: p.id, deep: opt().deep ? 1 : 0, q: p.q, sort: p.sort, limit: p.limit}); else p.trash = RO() ? [] : (await api('pfd_trash')).items || [];
        } catch (e) { if (my === seq && sec.isConnected) sec.innerHTML = `${crumbs(-1)}${UI().notice ? UI().notice('error', e.message) : esc(e.message)}<p><button type="button" class="button secondary" data-pfd-go="-1">📁 ${esc(T('Tous les dossiers', {ctx: 'personnes'}))}</button></p>`; return; }
        if (my !== seq || !here(p.id) || !sec.isConnected) return;
        const had = document.activeElement?.closest?.('[data-pfd-q]') ? document.activeElement : null, caret = had?.selectionStart, top = w.scrollTop;
        sec.innerHTML = p.id > 0 ? folderHtml(p) : allHtml(p); w.scrollTop = top; bar();
        if (had) { const i = sec.querySelector('[data-pfd-q]'); i?.focus({preventScroll: true}); try { i.setSelectionRange(caret, caret); } catch (_) {} }
    }
    const crumbs = id => { const out = []; let f = get(id); const seen = new Set(); while (f && !seen.has(f.id)) { seen.add(f.id); out.unshift(f); f = get(f.parent); }
        return `<nav class="pfd-crumbs" aria-label="${esc(T('Où est ce dossier'))}"><button type="button" class="link-button" data-pfd-go="-1"${id === -1 ? ' aria-current="page"' : ''}>📁 ${esc(T('Tous les dossiers', {ctx: 'personnes'}))}</button>${out.map((x, i) => ` <span aria-hidden="true">›</span> ${i === out.length - 1 ? `<b aria-current="page">${esc(x.name)}</b>` : `<button type="button" class="link-button" data-pfd-go="${x.id}">${esc(x.name)}</button>`}`).join('')}</nav>`; };
    const chips = f => (f.labels?.length && ext.labelChips ? `<span class="pfd-tags">${ext.labelChips(f.labels)}</span>` : '');
    /** les étiquettes posées sur des dossiers : un clic ne montre que les dossiers qui la portent */
    const allTags = () => { const m = new Map(); C.all().forEach(f => (f.labels || []).forEach(l => { const x = m.get(l.id) || {...l, n: 0}; x.n++; m.set(l.id, x); })); return [...m.values()].sort((a, b) => cmp(a.name, b.name)); };
    const tagBar = p => { const l = allTags(); return l.length ? `<div class="pfd-tagbar" role="group" aria-label="${esc(T('Montrer les dossiers qui ont cette étiquette'))}"><span>🏷️ ${esc(T('Étiquettes'))}</span>${[{id: 0, name: T('Tous les dossiers', {ctx: 'personnes'}), n: C.all().length}, ...l].map(x => `<button type="button" class="button small secondary${(p.tag || 0) === x.id ? ' is-active' : ''}" data-pfd-tag="${x.id}" aria-pressed="${(p.tag || 0) === x.id}">${x.color ? `<i aria-hidden="true" style="background:${esc(/^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#0066cc')}"></i> ` : ''}${esc(x.name)} <small>${nf(x.n)}</small></button>`).join('')}</div>` : ''; };
    const tile = (f, far = false) => { const k = kids(f.id).length; return `<div class="pfd-tile" data-pfd-id="${f.id}"${f.color ? ` style="--pfd-c:${esc(f.color)}"` : ''}><button type="button" class="pfd-tn" data-pfd-go="${f.id}"><span class="pfd-ico" aria-hidden="true">${f.private ? '🔐' : '📁'}</span><span class="pfd-t">${esc(f.name)}</span>${far && f.path.length > 1 ? `<small>📁 ${esc(f.path.slice(0, -1).join(' › '))}</small>` : ''}${chips(f)}<small>${esc(nPeople(f.total))}${k ? ` · ${esc(A().plural ? A().plural(k, 'sous-dossier', 'sous-dossiers') : k)}` : ''}</small></button><button type="button" class="pfd-m" data-pfd-tmore="${f.id}" title="${esc(T('Actions du dossier « {n} »', {n: f.name}))}" aria-label="${esc(T('Actions du dossier « {n} »', {n: f.name}))}">⋯</button></div>`; };
    const head = o => (UI().pageHeader ? UI().pageHeader(o) : `<h1>${esc(o.title)}</h1><p>${o.help || ''}</p>${o.primary || ''}${(o.actions || []).join('')}`);
    const b = (attr, label, cls = 'button secondary') => `<button type="button" class="${cls}" ${attr}>${esc(label)}</button>`;

    function allHtml(p) {
        if (p.tag && !allTags().some(t => t.id === p.tag)) p.tag = 0;
        const l = p.tag ? C.flat().map(x => x.f).filter(f => (f.labels || []).some(t => t.id === p.tag)) : kids(0), ro = RO(), n = C.all().length;
        return `${head({title: '📁 ' + T('Dossiers de personnes'), help: esc(T('Des dossiers et des sous-dossiers, autant de niveaux que tu veux, pour ranger qui tu veux : la famille, ou des gens cités dans un document. Une personne peut être dans plusieurs dossiers. Personne ne quitte la liste.')),
            primary: ro ? '' : b('data-pfd-sub="0"', '＋ ' + T('Nouveau dossier'), 'button'), actions: [b('data-pfd-set', '⚙️ ' + T('Réglages'))]})}
            ${tagBar(p)}
            ${l.length ? `<div class="pfd-tiles">${l.map(f => tile(f, !!p.tag)).join('')}</div>${n > l.length && !p.tag ? `<p class="muted">${esc(T('En tout : {n}, sous-dossiers compris.', {n: nFolders(n)}))}</p>` : ''}` : (A().emptyState ? A().emptyState({icon: '📁', text: T('Aucun dossier pour l’instant'), hint: ro ? '' : T('« ＋ Nouveau dossier », puis glisse des personnes dessus, ou « 📁 Ranger dans un dossier… » dans le menu ⋯ d’une fiche.')}) : '')}
            ${p.trash?.length ? `<section class="pfd-trash"><h3>🗑 ${esc(T('Supprimés depuis moins de 30 jours'))}</h3>${p.trash.map(x => `<div class="pfd-tr"><span>📁 ${esc(x.name)} <small>${esc([nPeople(x.people), x.folders > 1 ? nFolders(x.folders) : ''].filter(Boolean).join(' · '))}</small></span>${b(`data-pfd-back="${x.log}"`, '↶ ' + T('Remettre'), 'button small secondary')}</div>`).join('')}</section>` : ''}`;
    }
    const SORTS = () => [['name', SENS('Nom', 'surname')], ['birth', T('Naissance')], ['added', T('Derniers rangés d’abord')], ['folder', T('Par sous-dossier')], ['hand', T('Dans mon ordre')]];
    function folderHtml(p) {
        const d = p.d, f = get(p.id) || d.folder, k = kids(p.id), ro = RO(), o = opt(), out = Math.max(0, d.total - (f.n || 0));
        const more = [...(ro ? [] : [b('data-pfd-act="edit"', '✎ ' + T('Nom, couleur, étiquettes, note…')), b('data-pfd-act="ownbasket"', '🧺 ' + (f.basket ? T('Ouvrir son panier') : T('Créer un panier avec ce dossier…'))), b('data-pfd-act="move"', '⇄ ' + T('Déplacer dans un autre dossier…'))]), b('data-pfd-act="only"', '🔎 ' + T('Montrer seulement ces personnes dans la liste')), ...(ro ? [] : [b('data-pfd-act="basket"', '🧺 ' + T('Mettre ces personnes dans le panier'))]),
            b('data-pfd-act="print"', '🖨 ' + T('Imprimer la liste')), b('data-pfd-act="csv"', '⤓ ' + T('Exporter en tableau (CSV)')), b('data-pfd-set', '⚙️ ' + T('Réglages des dossiers…')), ...(ro ? [] : [b('data-pfd-act="delete"', '🗑 ' + T('Supprimer le dossier'))])];
        return `${crumbs(p.id)}${head({title: `${f.private ? '🔐' : '📁'} ${f.name}`, help: esc([nPeople(d.total), k.length ? (A().plural ? A().plural(k.length, 'sous-dossier', 'sous-dossiers') : '') : '', f.private ? T('confidentiel : caché en consultation') : ''].filter(Boolean).join(' · ')), primary: ro ? '' : b('data-pfd-act="people"', '＋ ' + T('Ajouter des personnes'), 'button'), actions: ro ? [] : [b(`data-pfd-sub="${p.id}"`, '📁 ' + T('Nouveau sous-dossier'))], more})}
            ${(f.labels?.length && ext.labelChips) || !ro ? `<div class="pfd-line">${f.labels?.length && ext.labelChips ? `<span class="pfd-tags">🏷️ ${ext.labelChips(f.labels)}</span>` : ''}${f.basket && !ro ? `<button type="button" class="button small secondary" data-pfd-act="ownbasket">🧺 ${esc(T('Ouvrir son panier'))}</button>` : ''}${ext.rangerTrouve?.porte?.('button small secondary') || ''}</div>` : ''}
            ${d.folder.note ? `<p class="pfd-note"${f.color ? ` style="--pfd-c:${esc(f.color)}"` : ''}>${esc(d.folder.note).replace(/\n/g, '<br>')}</p>` : ''}
            ${k.length ? `<div class="pfd-tiles">${k.map(f => tile(f)).join('')}</div>` : ''}
            ${d.total || p.q || k.length ? `<div class="pfd-tools"><input type="search" data-pfd-q value="${esc(p.q)}" placeholder="${esc(T('Chercher dans ce dossier'))}" aria-label="${esc(T('Chercher dans ce dossier'))}"><label class="pfd-sort"><span>${esc(T('Trier'))}</span><select data-pfd-sort>${SORTS().filter(x => x[0] !== 'folder' || k.length).map(([v, l]) => `<option value="${v}"${v === p.sort ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>${k.length ? `<label class="pfd-deep"><input type="checkbox" data-pfd-deep${o.deep ? ' checked' : ''}> ${esc(T('Avec les sous-dossiers'))}</label>` : ''}</div>` : ''}
            <div class="pfd-selbar" data-pfd-selbar hidden></div>
            <div class="pfd-list${p.sort === 'hand' ? ' is-hand' : ''}">${d.people.map(x => personHtml(x, p)).join('') || (A().emptyState ? A().emptyState(p.q ? {icon: '🔎', text: T('Personne ne correspond dans ce dossier'), hint: T('Essaie une partie du nom, ou un mot de la note.')} : {icon: '👤', text: out || (f.total && !o.deep) ? T('Personne directement dans ce dossier') : T('Personne dans ce dossier pour l’instant'), hint: ro ? '' : T('« ＋ Ajouter des personnes », ou glisse des noms de la liste sur ce dossier.')}) : '')}</div>
            ${d.found > d.people.length ? `<p class="pfd-foot">${b('data-pfd-next', T('Montrer la suite ({a} sur {b})', {a: nf(d.people.length), b: nf(d.found)}))}</p>` : ''}`;
    }
    function personHtml(x, p) {
        const nm = nameOf(x), ro = RO(), far = x.at.filter(a => a !== p.id), o = opt();
        const face = o.faces && UI().avatar ? `<span class="pfd-face">${UI().avatar({...x, name: nm, photo: x.portrait ? `media/${encodeURIComponent(x.portrait)}` : ''}, 40)}</span>` : '';
        const why = p.editing === x.id ? `<form class="pfd-whyf" data-pfd-whyf="${x.id}"><textarea rows="2" maxlength="2000" aria-label="${esc(T('Pourquoi cette personne est là'))}" placeholder="${esc(T('Ex. : cité page 12 comme témoin du mariage'))}">${esc(x.note)}</textarea><span><button type="submit" class="button small">${esc(T('Enregistrer'))}</button> <button type="button" class="button small secondary" data-pfd-whyx>${esc(T('Annuler'))}</button></span></form>`
            : x.note ? `<p class="pfd-why"><span aria-hidden="true">📝</span> ${esc(x.note).replace(/\n/g, '<br>')}${ro ? '' : ` <button type="button" class="pfd-m" data-pfd-why="${x.id}" title="${esc(T('Modifier'))}" aria-label="${esc(T('Modifier la note de {n}', {n: nm}))}">✎</button>`}</p>` : ro ? '' : `<button type="button" class="link-button pfd-addwhy" data-pfd-why="${x.id}">＋ ${esc(T('Pourquoi cette personne est là ?'))}</button>`;
        return `<article class="pfd-person${p.sel.has(x.id) ? ' is-sel' : ''}" data-pfd-person="${x.id}"${ro ? '' : ' draggable="true"'}>${ro ? '' : `<label class="pfd-ck"><input type="checkbox" data-pfd-ck="${x.id}"${p.sel.has(x.id) ? ' checked' : ''} aria-label="${esc(T('Choisir {n}', {n: nm}))}"></label>`}${face}
            <div class="pfd-pm"><button type="button" class="pfd-pn" data-pfd-sheet="${x.id}">${esc(nm)}</button> <small>${esc([yearsOf(x), x.occupation].filter(Boolean).join(' · '))}</small>${x.outside ? ` <span class="ui-badge">${esc(T('hors généalogie'))}</span>` : ''}${x.private ? ` <span class="ui-badge">🔐 ${esc(T('confidentielle'))}</span>` : ''}
                ${why}${x.origin ? `<p class="pfd-from">📄 ${esc(T('D’où ça vient : {s}', {s: x.origin.label}))}</p>` : ''}${far.length ? `<p class="pfd-far">${far.map(a => `<button type="button" class="link-button" data-pfd-go="${a}">📁 ${esc(pathOf(a).slice(pathOf(p.id).length).join(' › ') || get(a)?.name || '')}</button>`).join(' ')}</p>` : ''}</div>
            ${p.sort === 'hand' && !ro && !far.length && !p.q ? `<span class="pfd-ord"><button type="button" class="pfd-m" data-pfd-up="${x.id}" title="${esc(T('Monter'))}" aria-label="${esc(T('Monter {n}', {n: nm}))}">↑</button><button type="button" class="pfd-m" data-pfd-down="${x.id}" title="${esc(T('Descendre'))}" aria-label="${esc(T('Descendre {n}', {n: nm}))}">↓</button></span>` : ''}<button type="button" class="pfd-m" data-pfd-pmore="${x.id}" title="${esc(T('Autres actions'))}" aria-label="${esc(T('Actions pour {n}', {n: nm}))}">⋯</button></article>`;
    }
    const selected = () => (PG && here(PG.id) ? [...PG.sel] : []);
    const person = id => PG?.d?.people.find(x => x.id === Number(id));
    /** d'où sortir ces gens : le dossier ouvert, ou le sous-dossier où ils sont vraiment */
    const moves = ids => { const m = new Map(); ids.forEach(id => { const x = person(id); (x?.at || [PG.id]).forEach(a => { if (!m.has(a)) m.set(a, []); m.get(a).push(id); }); }); return [...m].map(([id, persons]) => ({id, persons})); };
    function bar() {
        const el = document.querySelector('.pfd-page [data-pfd-selbar]'); if (!el || !PG) return; const n = PG.sel.size; el.hidden = !n; if (!n) { el.innerHTML = ''; return; }
        el.innerHTML = `<b>${esc(T('{n} : que faire ?', {n: nPeople(n)}))}</b>${b('data-pfd-s="also"', '📁 ' + T('Mettre aussi dans…'), 'button small')}${b('data-pfd-s="move"', '⇄ ' + T('Déplacer dans…'), 'button small secondary')}${b('data-pfd-s="take"', T('Sortir du dossier'), 'button small secondary')}${ext.connexions?.take ? b('data-pfd-s="basket"', '🧺 ' + T('Panier'), 'button small secondary') : ''}${ext.connexions?.putInto ? b('data-pfd-s="into"', '🕵️ ' + T('Enquête, note, tableau…'), 'button small secondary') : ''}${PG.d.people.length > n ? b('data-pfd-s="all"', T('Tout cocher'), 'link-button') : ''}${b('data-pfd-s="none"', T('Tout décocher'), 'link-button')}`;
    }
    const things = ids => ids.map(id => person(id)).filter(Boolean).map(x => ({kind: 'person', ref_id: x.id, title: nameOf(x), origin: {kind: 'person_folder', id: PG.id, label: `📁 ${pathOf(PG.id).join(' › ')}`}}));
    async function doSel(k, ids, at) {
        if (!ids.length) return; const n = nPeople(ids.length);
        if (k === 'basket') return ext.connexions?.take?.(things(ids), {anchor: at});
        if (k === 'into') return ext.connexions?.putInto?.(things(ids), {anchor: at});
        if (k === 'take') { const r = await act({op: 'take', moves: moves(ids)}, T('Hors du dossier « {d} » : {n}. Toujours dans la liste.', {n, d: get(PG.id)?.name || ''})); if (r) { ids.forEach(x => PG.sel.delete(x)); bar(); } return; }
        const pick = await choose({title: k === 'move' ? T('Déplacer {n} dans…', {n}) : T('Mettre aussi {n} dans…', {n}), multiple: k !== 'move', submitLabel: k === 'move' ? T('Déplacer') : T('Mettre là')}); if (!pick?.length) return;
        const where = pick.map(id => `« ${get(id)?.name || ''} »`).join(', ');
        const r = k === 'move' ? await act({op: 'transfer', moves: moves(ids), to: pick[0]}, T('{n} : maintenant dans {d}', {n, d: where})) : await act({op: 'set_of', persons: ids, folders: pick, only_add: 1}, T('📁 {n} dans {d}. Toujours dans la liste.', {n, d: where}));
        if (r) { PG.sel.clear(); bar(); }
    }
    function personMenu(id, at) {
        const x = person(id); if (!x) return; const nm = nameOf(x), ro = RO();
        C.menu(at, [{key: 'open', icon: '👁', label: T('Ouvrir la fiche'), run: () => A().selectPerson(id)}, ...(ro ? [] : [{key: 'why', icon: '📝', label: T('Pourquoi cette personne est là…'), run: () => editWhy(id)}, {key: 'file', icon: '📁', label: T('Ses dossiers…'), run: () => D.file([id], nm)}, {key: 'move', icon: '⇄', label: T('Déplacer dans…'), run: () => doSel('move', [id])},
            ...(ext.connexions?.take ? [{key: 'basket', icon: '🧺', label: T('Mettre dans le panier'), run: () => doSel('basket', [id], at)}] : []), ...(ext.connexions?.putInto ? [{key: 'into', icon: '🕵️', label: T('Mettre dans une enquête, une note…'), run: () => doSel('into', [id], at)}] : []), '-', {key: 'take', icon: '✕', label: T('Sortir du dossier'), run: () => doSel('take', [id])}])], {title: nm, id: 'personnes:dossier-ligne'});
    }
    function editWhy(id) { PG.editing = Number(id); redraw(); document.querySelector(`[data-pfd-whyf="${id}"] textarea`)?.focus(); }
    function redraw() { const w = document.getElementById('workspace'), sec = w?.querySelector('.pfd-page'); if (!sec || !PG?.d || PG.id < 0) return; const top = w.scrollTop; sec.innerHTML = folderHtml(PG); w.scrollTop = top; bar(); }
    async function saveWhy(form) {
        const id = Number(form.dataset.pfdWhyf), x = person(id), note = form.querySelector('textarea').value.trim(); if (!x) return; PG.editing = 0;
        if (note === x.note) return redraw();
        const r = await act({op: 'note', id: x.at.includes(PG.id) ? PG.id : x.at[0], person: id, note}, note ? T('Note gardée') : T('Note effacée')); if (!r) { PG.editing = id; }
    }
    async function order(id, delta) {
        const l = PG.d.people.filter(x => x.at.includes(PG.id)).map(x => x.id), i = l.indexOf(id), j = i + delta; if (i < 0 || j < 0 || j >= l.length) return; l.splice(j, 0, l.splice(i, 1)[0]);
        await act({op: 'order', id: PG.id, persons: l}, T('Ordre changé')); document.querySelector(`[data-pfd-${delta < 0 ? 'up' : 'down'}="${id}"]`)?.focus();
    }
    let typing = 0;
    document.addEventListener('input', e => { const i = e.target.closest?.('.pfd-page [data-pfd-q]'); if (!i || !PG) return; clearTimeout(typing); typing = setTimeout(() => { PG.q = i.value; PG.limit = LIMIT; data(++seq); }, 250); });
    document.addEventListener('change', e => {
        const t = e.target; if (!t.closest?.('.pfd-page') || !PG) return;
        if (t.matches('[data-pfd-ck]')) { const id = Number(t.dataset.pfdCk); if (t.checked) PG.sel.add(id); else PG.sel.delete(id); t.closest('.pfd-person').classList.toggle('is-sel', t.checked); return bar(); }
        if (t.matches('[data-pfd-sort]')) { PG.sort = t.value; setOpt({sort: t.value}); return data(++seq); }
        if (t.matches('[data-pfd-deep]')) { setOpt({deep: t.checked}); PG.sel.clear(); return data(++seq); }
    });
    document.addEventListener('submit', e => { const f = e.target.closest?.('[data-pfd-whyf]'); if (f) { e.preventDefault(); saveWhy(f); } });
    document.addEventListener('keydown', e => { const f = e.target.closest?.('[data-pfd-whyf]'); if (!f) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); PG.editing = 0; redraw(); } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); saveWhy(f); } });
    document.addEventListener('click', async e => {
        const t = e.target, q = s => t.closest(s); if (!q || !t.closest('.pfd-page') || !PG) return; let x;
        if ((x = q('[data-pfd-go]'))) return D.open(x.dataset.pfdGo);
        if ((x = q('[data-pfd-tmore]'))) return C.folderMenu(Number(x.dataset.pfdTmore), x);
        if ((x = q('[data-pfd-sub]'))) return edit({parent: Number(x.dataset.pfdSub)});
        if (q('[data-pfd-set]')) return settings();
        if ((x = q('[data-pfd-tag]'))) { PG.tag = Number(x.dataset.pfdTag); await refresh(); return document.querySelector(`.pfd-page [data-pfd-tag="${PG?.tag || 0}"]`)?.focus(); }
        if ((x = q('[data-pfd-back]'))) { await act({op: 'restore', log: Number(x.dataset.pfdBack)}, T('Dossier remis à sa place')); return; }
        if ((x = q('[data-pfd-sheet]'))) return A().selectPerson(Number(x.dataset.pfdSheet));
        if ((x = q('[data-pfd-why]'))) return editWhy(x.dataset.pfdWhy);
        if (q('[data-pfd-whyx]')) { PG.editing = 0; return redraw(); }
        if ((x = q('[data-pfd-pmore]'))) return personMenu(Number(x.dataset.pfdPmore), x);
        if ((x = q('[data-pfd-up]'))) return order(Number(x.dataset.pfdUp), -1);
        if ((x = q('[data-pfd-down]'))) return order(Number(x.dataset.pfdDown), 1);
        if (q('[data-pfd-next]')) { PG.limit = Math.min(1000, PG.limit + LIMIT); return data(++seq); }
        if ((x = q('[data-pfd-s]'))) { const k = x.dataset.pfdS; if (k === 'none') { PG.sel.clear(); return redraw(); } if (k === 'all') { PG.d.people.forEach(p => PG.sel.add(p.id)); return redraw(); } return doSel(k, [...PG.sel], x); }
        if ((x = q('[data-pfd-act]'))) {
            const id = PG.id; switch (x.dataset.pfdAct) {
                case 'ownbasket': { const f = get(id); return f?.basket ? C.openBasket(f.basket) : C.makeBasket(id); }
                case 'people': return addPeople(id); case 'edit': return edit({id}); case 'move': return moveFolder(id); case 'only': C.onlyList(id); return toast(T('La liste montre seulement ce dossier. « Filtrer » pour revoir tout le monde.')); case 'print': return print(id); case 'csv': return csv(id); case 'delete': return C.remove(id, false);
                case 'basket': { const d = await whole(id); return ext.connexions?.take?.(d.people.map(p => ({kind: 'person', ref_id: p.id, title: nameOf(p), origin: {kind: 'person_folder', id, label: `📁 ${pathOf(id).join(' › ')}`}})), {anchor: x}); }
            }
        }
    });

    /* ═════════ Choisir un ou plusieurs dossiers ═════════ */
    /** {title, value: [ids], multiple, submitLabel, none (« aucun dossier » permis), root (« Au premier niveau » : 0), not: [ids à ne pas proposer]} → [ids] | null */
    function choose({title = '', value = [], multiple = true, submitLabel = '', none = false, root = false, not = []} = {}) {
        return new Promise(resolve => {
            const sel = new Set((value || []).map(Number)); let done = null, q = '', at = null;
            const row = ({f, depth}) => `<div class="pfd-cr" data-pfd-c="${f.id}" style="--d:${q ? 0 : Math.min(depth, 12)}${f.color ? `;--pfd-c:${esc(f.color)}` : ''}"><label><input type="${multiple ? 'checkbox' : 'radio'}" name="pfd_choose" value="${f.id}"${sel.has(f.id) ? ' checked' : ''}><span class="pfd-ico" aria-hidden="true">${f.private ? '🔐' : '📁'}</span><span class="pfd-t">${esc(q ? f.path.join(' › ') : f.name)}</span> <small>${nf(f.total)}</small></label><button type="button" class="pfd-m" data-pfd-cn="${f.id}" title="${esc(T('Nouveau sous-dossier dans « {n} »', {n: f.name}))}" aria-label="${esc(T('Nouveau sous-dossier dans « {n} »', {n: f.name}))}">＋</button></div>${at === f.id ? newRow(depth + 1) : ''}`;
            const newRow = d => `<div class="pfd-cnew" style="--d:${Math.min(d, 12)}"><input type="text" data-pfd-cname maxlength="120" placeholder="${esc(T('Nom du dossier'))}" aria-label="${esc(T('Nom du dossier'))}"><button type="button" class="button small" data-pfd-cok>${esc(T('Créer'))}</button><button type="button" class="pfd-m" data-pfd-cx aria-label="${esc(T('Annuler'))}" title="${esc(T('Annuler'))}">×</button></div>`;
            const list = () => { const w = fold(q).split(/[^a-z0-9]+/).filter(Boolean), l = flat().filter(x => !not.includes(x.f.id) && (!w.length || w.every(y => fold(x.f.path.join(' ')).includes(y)))); return `${root && !w.length ? `<div class="pfd-cr" style="--d:0"><label><input type="radio" name="pfd_choose" value="0"${sel.has(0) ? ' checked' : ''}><span class="pfd-t">${esc(T('Au premier niveau (dans aucun dossier)'))}</span></label></div>` : ''}${l.map(row).join('') || (w.length ? A().empty(T('Aucun dossier ne correspond'), {icon: '📁'}) : C.all().length ? '' : A().empty(T('Aucun dossier pour l’instant'), {icon: '📁'}))}${at === 0 ? newRow(0) : ''}`; };
            const dlg = ext.openDialog({eyebrow: T('DOSSIERS DE PERSONNES'), title: title || (multiple ? T('Choisir des dossiers') : T('Choisir un dossier')), submitLabel: submitLabel || T('Choisir'),
                body: `<div class="pfd-choose">${C.all().length > 7 ? `<input type="search" data-pfd-cq placeholder="${esc(T('Chercher un dossier'))}" aria-label="${esc(T('Chercher un dossier'))}">` : ''}<div class="pfd-clist" data-pfd-clist></div><button type="button" class="button small secondary" data-pfd-cn="0">＋ ${esc(T('Nouveau dossier'))}</button></div>`,
                onSubmit: () => { const f = dlg.querySelector('[data-pfd-cname]'); if (f?.value.trim()) { make(); return false; } if (!sel.size && !none) { toast(T('Coche un dossier, ou crée-en un.'), 'error'); return false; } done = [...sel]; return true; }});
            const el = dlg.querySelector('[data-pfd-clist]'), draw = () => { el.innerHTML = list(); }; draw();
            const make = async () => { const i = dlg.querySelector('[data-pfd-cname]'), name = i?.value.trim(); if (!name) return i?.focus(); const p = at || 0; let id; try { id = await D.create(name, p); } catch (e) { return toast(e.message, 'error'); } if (!multiple) sel.clear(); sel.add(id); at = null; q = ''; draw(); el.querySelector(`[data-pfd-c="${id}"]`)?.scrollIntoView({block: 'nearest'}); el.querySelector(`input[value="${id}"]`)?.focus(); };
            dlg.addEventListener('input', e => { if (e.target.matches('[data-pfd-cq]')) { q = e.target.value; draw(); } });
            dlg.addEventListener('change', e => { if (e.target.name !== 'pfd_choose') return; const id = Number(e.target.value); if (!multiple) sel.clear(); if (e.target.checked) sel.add(id); else sel.delete(id); });
            dlg.addEventListener('keydown', e => { if (e.target.matches('[data-pfd-cname]')) { if (e.key === 'Enter') { e.preventDefault(); make(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); at = null; draw(); } } else if (e.key === 'Enter' && e.target.matches('[data-pfd-cq]')) e.preventDefault(); });
            dlg.addEventListener('click', e => { const n = e.target.closest('[data-pfd-cn]'); if (n) { at = Number(n.dataset.pfdCn); draw(); el.querySelector('[data-pfd-cname]')?.focus(); return; } if (e.target.closest('[data-pfd-cok]')) return make(); if (e.target.closest('[data-pfd-cx]')) { at = null; draw(); } });
            dlg.addEventListener('close', () => resolve(done));
            if (!C.all().length) { at = 0; draw(); el.querySelector('[data-pfd-cname]')?.focus(); }
        });
    }

    /* ═════════ Nom, couleur, note d'un dossier (ou un nouveau) ═════════ */
    async function edit({id = 0, parent = 0, persons = null} = {}) {
        if (RO()) return toast(T('Mode consultation : rien ne peut être modifié.')); await C.load(true).catch(() => {});
        const f = id ? get(id) : null; if (id && !f) return null; const up = f ? f.parent : Number(parent) || 0;
        const ck = (label, name, on, sub = '') => (UI().checkHtml ? UI().checkHtml(label, {checked: on, attrs: `name="${name}"`, sub}) : `<label class="checkbox-line"><input type="checkbox" name="${name}"${on ? ' checked' : ''}> ${esc(label)}</label>`);
        return new Promise(resolve => {
            let made = null, color = null;
            const dlg = ext.openDialog({eyebrow: T('DOSSIERS DE PERSONNES'), title: f ? T('Le dossier « {n} »', {n: f.name}) : up ? T('Nouveau sous-dossier dans « {n} »', {n: get(up)?.name || ''}) : T('Nouveau dossier'), submitLabel: f ? T('Enregistrer') : T('Créer le dossier'),
                body: `<div class="pfd-edit"><label>${esc(SENS('Nom', 'surname'))}<input name="name" type="text" maxlength="120" required value="${esc(f?.name || '')}" placeholder="${esc(T('Ex. : Soldats du régiment, voisins, gens cités'))}"></label>
                    <div class="pfd-col"><span>${esc(T('Couleur (facultatif)'))}</span><span data-pfd-color></span></div>
                    <label>${esc(T('Note (facultatif)'))}<textarea name="note" rows="3" maxlength="4000" placeholder="${esc(T('À quoi sert ce dossier, d’où viennent ces gens…'))}">${esc(f?.note || '')}</textarea></label>
                    ${ext.labelsPicker ? `<div class="pfd-lab">${ext.labelsPicker('person_folder', f?.labels || [])}<small class="form-help">${esc(T('Autant que tu veux, comme des tags. Elles se retrouvent aussi dans Listes › Étiquettes.'))}</small></div>` : ''}
                    ${ck(T('🔐 Confidentiel : caché en consultation et aux invités'), 'private', !!f?.private)}
                    ${f?.basket ? `<div class="pfd-bk"><p>🧺 ${esc(T('Ce dossier a son panier.'))} <button type="button" class="button small secondary" data-pfd-bko>${esc(T('Ouvrir son panier'))}</button></p>${ck(T('Y mettre aussi les personnes que je rangerai plus tard dans ce dossier'), 'basket_follow', !!f.follow)}</div>`
                        : `<div class="pfd-bk">${ck(T('🧺 Créer un panier avec ce dossier'), 'basket', false, T('Un panier du même nom, avec les personnes du dossier : pour garder de côté ce qu’il te reste à chercher.'))}<div data-pfd-bkf hidden>${ck(T('Y mettre aussi les personnes que je rangerai plus tard dans ce dossier'), 'basket_follow', true)}</div></div>`}
                    <fieldset class="pfd-fs"><legend>${esc(T('Où montrer tous tes dossiers'))}</legend><div class="pfd-radios">${[['top', T('Au-dessus de la liste des personnes')], ['bottom', T('En dessous de la liste des personnes')], ...(opt().where === 'off' ? [['off', T('Pas dans la colonne')]] : [])].map(([v, l]) => `<label><input type="radio" name="where" value="${v}"${opt().where === v ? ' checked' : ''}> <span>${esc(l)}</span></label>`).join('')}</div></fieldset></div>`,
                onOpen: d => { color = UI().colorField?.({name: 'color', value: f?.color || '', allowNone: true}); if (color) d.querySelector('[data-pfd-color]').append(color); else d.querySelector('.pfd-col').hidden = true;
                    d.addEventListener('change', e => { if (e.target.name === 'basket') d.querySelector('[data-pfd-bkf]').hidden = !e.target.checked; });
                    d.querySelector('[data-pfd-bko]')?.addEventListener('click', () => { d.close(); C.openBasket(f.basket); });
                    setTimeout(() => d.querySelector('[name=name]')?.focus(), 0); },
                onSubmit: async form => {
                    const v = {name: form.elements.name.value.trim(), color: color?.value || '', note: form.elements.note.value, private: form.querySelector('[name=private]')?.checked ? 1 : 0}; if (!v.name) return false;
                    const tb = form.querySelector('[data-pending-labels]'), on = n => form.querySelector(`[name=${n}]`)?.checked; if (tb) v.labels = (tb.dataset.ids || '').split(',').map(Number).filter(Boolean);
                    if (on('basket')) { v.basket = 1; v.basket_follow = on('basket_follow') ? 1 : 0; } else if (f?.basket) v.basket_follow = on('basket_follow') ? 1 : 0;
                    const where = form.querySelector('[name=where]:checked')?.value;
                    const r = f ? await act({op: 'edit', id, ...v}, T('Dossier « {n} » modifié', {n: v.name})) : await act({op: 'create', parent: up, ...v, ...(persons?.length ? {persons} : {})}, v.basket ? T('Dossier « {n} » créé, avec son panier 🧺', {n: v.name}) : T('Dossier « {n} » créé', {n: v.name})); if (!r) return false;
                    if (r.basket) window.dispatchEvent(new CustomEvent('lcnda:data-changed')); if (where && where !== opt().where) C.place(where, {quiet: true});
                    made = Number(r.id); if (!f) { if (up) C.setExp(up, true); setOpt({open: true}); C.paint(); } return true;
                }});
            dlg.addEventListener('close', () => { resolve(made); if (made && !f && here(up || -1)) refresh(); });
        });
    }
    async function moveFolder(id) {
        await C.load(true).catch(() => {}); const f = get(id); if (!f) return;
        const pick = await choose({title: T('Déplacer « {n} » dans…', {n: f.name}), value: [f.parent], multiple: false, submitLabel: T('Déplacer'), root: true, not: under(id)}); if (!pick || pick[0] === f.parent) return;
        const to = pick[0], r = await act({op: 'move', id, parent: to}, to ? T('« {a} » est maintenant dans « {b} »', {a: f.name, b: get(to)?.name || ''}) : T('« {a} » est maintenant au premier niveau', {a: f.name})); if (r && to) { C.setExp(to, true); C.paint(); }
    }

    /* ═════════ Ajouter des personnes : de la base, ou des gens cités à créer ═════════ */
    async function addPeople(id, {origin = null, lines = ''} = {}) {
        if (RO()) return toast(T('Mode consultation : rien ne peut être modifié.')); await C.load(true).catch(() => {}); const f = get(id); if (!f) return null;
        const PK = window.LCNDA_PICKER || A(); let rows = [], n = 0;
        const g = v => ['', 'male', 'female'].map(k => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(k === 'male' ? T('Homme') : k === 'female' ? T('Femme') : T('Genre inconnu'))}</option>`).join('');
        const rowHtml = r => `<div class="pfd-new" data-pfd-r="${r.k}"><div class="pfd-nf"><label>${esc(T('Prénom(s)'))}<input type="text" data-f="first" maxlength="120" value="${esc(r.first)}"></label><label>${esc(SENS('Nom', 'surname'))}<input type="text" data-f="last" maxlength="120" value="${esc(r.last)}"></label><label>${esc(T('Naissance'))}<input type="text" data-f="birth" maxlength="60" value="${esc(r.birth)}"></label><label>${esc(T('Décès'))}<input type="text" data-f="death" maxlength="60" value="${esc(r.death)}"></label><label>${esc(T('Genre'))}<select data-f="gender">${g(r.gender)}</select></label><label class="pfd-nw">${esc(T('Pourquoi cette personne est là'))}<input type="text" data-f="note" maxlength="2000" value="${esc(r.note)}"></label></div><button type="button" class="pfd-m" data-pfd-rx title="${esc(T('Retirer cette ligne'))}" aria-label="${esc(T('Retirer cette ligne'))}">×</button><div class="pfd-same" data-pfd-same>${sameHtml(r)}</div></div>`;
        const sameHtml = r => (r.same?.length ? `<label><span>⚠️ ${esc(T('Ce nom est déjà dans ta base. Est-ce la même personne ?'))}</span><select data-f="is"><option value="">${esc(T('Non : créer une nouvelle fiche'))}</option>${r.same.map(x => `<option value="${x.id}"${Number(r.is) === x.id ? ' selected' : ''}>${esc(T('Oui, c’est {n}', {n: [x.title, x.meta].filter(Boolean).join(' · ')}))}</option>`).join('')}</select></label>` : '');
        const dlg = ext.openDialog({eyebrow: `📁 ${pathOf(id).join(' › ')}`, title: T('Ajouter des personnes'), wide: true, submitLabel: T('Mettre dans le dossier'),
            body: `<fieldset class="pfd-fs"><legend>${esc(T('Elles sont déjà dans ta base'))}</legend>${PK.pickerField?.({name: 'pfd_people', kind: 'person', multiple: true}) || ''}<label>${esc(T('Pourquoi elles sont là (facultatif)'))}<input type="text" name="pfd_note" maxlength="2000" placeholder="${esc(T('Ex. : témoins des mariages du village'))}"></label></fieldset>
                <fieldset class="pfd-fs"><legend>${esc(T('Pas encore dans ta base : des gens cités'))}</legend><label>${esc(T('Un nom par ligne. Si tu les connais, ajoute les années et une remarque.'))}<textarea data-pfd-lines rows="4" placeholder="${esc(T('Jean MAZAUD 1790-1850, voisin') + '\n' + T('Marie LACOMBE, marraine en 1822'))}">${esc(lines)}</textarea></label>
                <button type="button" class="button small secondary" data-pfd-prep>${esc(T('Préparer les fiches'))}</button><div data-pfd-rows></div>
                <div data-pfd-out hidden>${UI().checkHtml ? UI().checkHtml(T('Ces nouvelles personnes ne sont pas de ma famille (hors généalogie)'), {checked: true, attrs: 'name="pfd_outside"'}) : ''}</div></fieldset>`,
            onSubmit: async form => {
                if (form.querySelector('[data-pfd-lines]').value.trim()) { await prepare(); toast(T('Vérifie les fiches préparées, puis « Mettre dans le dossier ».')); return false; }
                pull(); const ids = chosen(form), note = form.elements.pfd_note.value.trim(), outside = form.querySelector('[name=pfd_outside]')?.checked ? 1 : 0;
                const list = [...ids.map(x => ({id: x, note})), ...rows.filter(r => r.is || r.first.trim() || r.last.trim()).map(r => (r.is ? {id: Number(r.is), note: r.note} : {first_name: r.first.trim(), last_name: r.last.trim(), gender: r.gender || 'unknown', living_status: r.death.trim() ? 'deceased' : 'unknown', birth: r.birth, death: r.death, note: r.note, outside}))];
                if (!list.length) { toast(T('Choisis quelqu’un, ou écris au moins un nom.'), 'error'); return false; }
                const r = await act({op: 'people', id, people: list, ...(origin ? {origin} : {})}, T('📁 {n} dans « {d} ». Toujours dans la liste.', {n: nPeople(list.length), d: f.name}), {once: true}); if (!r) return false;
                if (r.made?.length) A().loadPeople?.(); return true;
            }});
        const chosen = form => { const v = PK.pickerValue ? PK.pickerValue(form.querySelector('.pk')) : null; const l = Array.isArray(v) ? v : v ? [v] : String(form.elements.pfd_people?.value || '').split(','); return [...new Set(l.map(x => Number(x?.id ?? x)).filter(Boolean))]; };
        const box = dlg.querySelector('[data-pfd-rows]'), pull = () => box.querySelectorAll('[data-pfd-r]').forEach(el => { const r = rows.find(x => x.k === Number(el.dataset.pfdR)); if (r) el.querySelectorAll('[data-f]').forEach(i => { r[i.dataset.f] = i.value; }); });
        const draw = () => { box.innerHTML = rows.map(rowHtml).join(''); dlg.querySelector('[data-pfd-out]').hidden = !rows.length; };
        /** qui porte déjà ce nom ? (on demande, on ne décide jamais à la place) */
        async function same(r) {
            const nm = `${r.first} ${r.last}`.trim(); if (!r.first.trim() || !r.last.trim()) { r.same = []; return; }
            try { const d = await api('picker_search', {kind: 'person', q: nm, limit: 6}), w = fold(nm).split(/[^a-z0-9]+/).filter(Boolean); r.same = (d.groups || []).flatMap(x => x.items || []).filter(x => x.id && w.every(y => fold(x.title).includes(y))).slice(0, 5).map(x => ({id: Number(x.id), title: x.title, meta: x.meta || ''})); } catch (_) { r.same = []; }
        }
        async function prepare() {
            const ta = dlg.querySelector('[data-pfd-lines]'), list = ta.value.split('\n').map(parseLine).filter(Boolean).slice(0, 100); if (!list.length) return ta.focus();
            pull(); const add = list.map(x => ({k: ++n, gender: '', is: '', same: [], ...x})); rows.push(...add); ta.value = ''; draw();
            await Promise.all(add.map(same)); if (dlg.isConnected) { pull(); draw(); }
        }
        dlg.addEventListener('click', e => { if (e.target.closest('[data-pfd-prep]')) return prepare(); const x = e.target.closest('[data-pfd-rx]'); if (x) { pull(); const k = Number(x.closest('[data-pfd-r]').dataset.pfdR); rows = rows.filter(r => r.k !== k); draw(); } });
        let t = 0; dlg.addEventListener('input', e => { const el = e.target.closest('[data-pfd-r]'); if (!el || !['first', 'last'].includes(e.target.dataset.f)) return; clearTimeout(t); t = setTimeout(async () => { pull(); const r = rows.find(x => x.k === Number(el.dataset.pfdR)); if (!r) return; await same(r); const s = el.isConnected && el.querySelector('[data-pfd-same]'); if (s) s.innerHTML = sameHtml(r); }, 400); });
        if (lines) prepare();
        return dlg;
    }

    /* ═════════ Papier, tableau ═════════ */
    const whole = id => api('pfd_page', {id, deep: opt().deep ? 1 : 0, sort: PG?.id === id ? PG.sort : opt().sort, limit: 1000});
    const cols = d => { const f = d.people.some(x => x.at.some(a => a !== d.folder.id)); return [[SENS('Nom', 'surname'), x => nameOf(x)], [T('Naissance'), x => x.birth_date], [T('Décès'), x => x.death_date], [T('Métier'), x => x.occupation], ...(f ? [[T('Sous-dossier'), x => x.at.filter(a => a !== d.folder.id).map(a => pathOf(a).slice(pathOf(d.folder.id).length).join(' › ')).join(', ')]] : []), [T('Pourquoi cette personne est là'), x => x.note], [T('D’où ça vient'), x => x.origin?.label || '']].filter(([, g], i) => !i || d.people.some(x => g(x))); };
    async function print(id) {
        let d; try { d = await whole(id); } catch (e) { return toast(e.message, 'error'); } const c = cols(d), title = pathOf(id).join(' › ');
        UI().printDocument(`<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:12px/1.4 Arial,Helvetica,sans-serif;color:#080808;margin:0}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 10px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #080808;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eaf2ff}tr{break-inside:avoid}</style></head><body><h1>${esc(title)}</h1><p>${esc(nPeople(d.total))}</p>${d.folder.note ? `<p>${esc(d.folder.note).replace(/\n/g, '<br>')}</p>` : ''}<table><thead><tr>${c.map(([l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${d.people.map(x => `<tr>${c.map(([, g]) => `<td>${esc(g(x) || '').replace(/\n/g, '<br>')}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`, {title});
    }
    async function csv(id) {
        let d; try { d = await whole(id); } catch (e) { return toast(e.message, 'error'); } const c = cols(d), cell = v => (A().csvCell ? A().csvCell(v, {sep: ';'}) : `"${String(v ?? '').replace(/"/g, '""')}"`);
        const a = document.createElement('a'), text = '\ufeff' + [c.map(([l]) => cell(l)).join(';'), ...d.people.map(x => c.map(([, g]) => cell(g(x) || '')).join(';'))].join('\r\n'); a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv;charset=utf-8'})); a.download = `${(get(id)?.name || 'dossier').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'dossier'}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }

    /* ═════════ ⚙️ Réglages ═════════ */
    function settings() {
        const o = opt(), radio = (name, list) => `<div class="pfd-radios">${list.map(([v, l, s]) => `<label><input type="radio" name="${name}" value="${v}"${String(o[name]) === v ? ' checked' : ''}> <span>${esc(l)}${s ? `<small>${esc(s)}</small>` : ''}</span></label>`).join('')}</div>`, ck = (name, l) => (UI().checkHtml ? UI().checkHtml(l, {checked: !!o[name], attrs: `name="${name}"`}) : `<label><input type="checkbox" name="${name}"${o[name] ? ' checked' : ''}> ${esc(l)}</label>`);
        const dlg = ext.openDialog({eyebrow: T('DOSSIERS DE PERSONNES'), title: T('Réglages des dossiers'), submitLabel: T('Enregistrer'),
            body: `<fieldset class="pfd-fs"><legend>${esc(T('Où les montrer dans la colonne'))}</legend>${radio('where', [['top', T('Au-dessus de la liste des personnes')], ['bottom', T('En dessous de la liste des personnes')], ['off', T('Pas dans la colonne'), T('Ils restent dans le menu ⋯ d’une fiche et dans la recherche ⌘K.')]])}</fieldset>
                <fieldset class="pfd-fs"><legend>${esc(T('Un clic sur un dossier'))}</legend>${radio('click', [['page', T('Ouvre sa page'), T('La liste montre toujours tout le monde.')], ['list', T('Limite la liste à ses personnes')], ['both', T('Les deux')]])}</fieldset>
                <fieldset class="pfd-fs"><legend>${esc(T('Ordre des dossiers'))}</legend>${radio('order', [['hand', T('Dans mon ordre'), T('Glisse un dossier, ou « Monter » et « Descendre » dans son menu ⋯.')], ['az', T('De A à Z')]])}</fieldset>
                <fieldset class="pfd-fs"><legend>${esc(T('Le nombre à côté d’un dossier'))}</legend>${radio('count', [['total', T('Avec les sous-dossiers')], ['own', T('Sans les sous-dossiers')], ['none', T('Pas de nombre')]])}</fieldset>
                <fieldset class="pfd-fs"><legend>${esc(T('Montrer'))}</legend>${ck('people', T('Les personnes sous leur dossier, quand il est déplié'))}${ck('marks', T('Une marque 📁 dans la liste, à côté des personnes rangées'))}${ck('badge', T('Les dossiers d’une personne en haut de sa fiche'))}${ck('faces', T('Les portraits sur la page d’un dossier'))}</fieldset>
                <button type="button" class="button small secondary" data-pfd-reset>↺ ${esc(T('Remettre comme au départ'))}</button>`,
            onSubmit: form => { const v = {}; ['where', 'click', 'order', 'count'].forEach(k => { v[k] = form.querySelector(`[name=${k}]:checked`)?.value || C.DEF[k]; }); ['people', 'marks', 'badge', 'faces'].forEach(k => { v[k] = !!form.querySelector(`[name=${k}]`)?.checked; }); setOpt(v); after(); return true; }});
        dlg.querySelector('[data-pfd-reset]').addEventListener('click', () => { const was = localStorage.getItem(C.KEY); localStorage.removeItem(C.KEY); after(); dlg.close(); A().undoToast?.(T('Réglages des dossiers remis comme au départ'), {undo: async () => { if (was) localStorage.setItem(C.KEY, was); after(); }}); });
        return dlg;
    }
    function after() { if (S().module === 'personnes') { A().renderSidebar?.(); A().loadPeople?.(); } C.badge(); refresh(); }

    ext.pfdPage = {render, refresh, choose, edit, addPeople, moveFolder, print, csv, settings, selected, parseLine};
})();
