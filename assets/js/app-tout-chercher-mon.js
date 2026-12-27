/* LCNDA — 🔎 Tout chercher : « ＋ Créer mon critère » (maquette-mon-critere.html, validée ; lot « mon » ; serveur : lib/tout_chercher_mon.php).
 *  Un critère à moi = un nom, une icône, une couleur, la carte du volet où il se range (ou la carte « 🧩 Mes critères »), sa forme (case à
 *  cocher, ou « oui / non / sans importance ») et ce qu'il veut dire : des groupes « OU », chacun un morceau de barre où les conditions
 *  vont ensemble (ET), choisies avec la même barre en couleur et la même liste de propositions que la recherche (ext.tcBar.attach :
 *  TOUTES les clés, celles des autres lots aussi, sans liste écrite ici). 👁 Aperçu : le nombre qui répond aujourd'hui.
 *  Dans la barre : mon:<nom> (et pas-mon:<nom>), qui se combine avec tout le reste ; un critère « à trous » (A1) : « clé:? » dans sa
 *  définition, la case se remplit à l'usage (mon:"artisans=meunier") ; un critère peut en utiliser un autre (A4) ; le compteur sur la
 *  case (A5) ; ⋯ ✏ Modifier · ⧉ Dupliquer · ↕ Déplacer · 👁 Ne plus afficher · 🗑 Supprimer (↶ Annuler) · Partager… (fichier, 📤 Envoyer
 *  vers…, ⤒ importer en un clic : A2) · 🧺 Mettre dans un panier ; 📚 des critères tout faits à copier (A3).
 *  A6 : le critère commun « 🔎 Tout chercher » (heritage-more.js, lib/my_lists.php) le rend utilisable comme filtre dans Listes, Carte,
 *  Graphiques et Paniers (« ＋ Ajouter un critère » → mon:<nom>).
 *  Gardés dans « genealogie-tout-chercher-criteres » ({v, items}) : dans les « 💾 Réglages enregistrés » et les réglages du site ; la base
 *  en garde la copie (app_settings) : c'est elle que lisent Listes, Carte, Graphiques. Ils sont aussi dans l'aide « ? Comment chercher »
 *  et dans « 💾 Mes recherches enregistrées ». Consultation (kiosque) : utilisables, pas modifiables.
 *  API : LCNDA_EXT.tcMon = {items(), wrap(action, q), sig(), rowHtml(r, ctx), cardFoot(key, ctx), savedHtml(), ruleInput(rule), open(item), TEMPLATES}
 *  Essais : tests/test-tout-chercher-mon.js
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const B = () => ext.tcBar;
    const C = () => ext.tcCrit;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const toast = (m, k) => A().toast?.(m, k);
    const nf = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr');
    const KEY = 'genealogie-tout-chercher-criteres';
    const OUTIL = 'tout-chercher-criteres';
    const PARTS = ['persons', 'sources', 'documents', 'investigations', 'places', 'work'];

    /* ═════ les critères à moi (genealogie-tout-chercher-criteres) ═════ */
    const slugOf = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '');
    const holesIn = groups => groups.reduce((n, g) => n + (String(g).match(/(^|[\s(])[\p{L}][\p{L}-]*:\?(?=$|[\s)])/gu) || []).length, 0);
    function norm(x) {
        const groups = (Array.isArray(x.groups) ? x.groups : []).map(g => String(g ?? '').trim()).filter(Boolean).slice(0, 12);
        return {id: String(x.id || x.slug), slug: slugOf(x.slug || x.name), name: String(x.name || x.slug || '').trim().slice(0, 80), icon: String(x.icon || '🧩').slice(0, 8),
            card: String(x.card || 'mine'), form: x.form === 'tri' ? 'tri' : 'check', color: /^#[0-9a-f]{3,8}$/i.test(String(x.color || '')) ? x.color : '',
            groups, holes: (Array.isArray(x.holes) ? x.holes : []).map(h => String(h).trim().slice(0, 40)).filter(Boolean).slice(0, 8), hidden: !!x.hidden, at: String(x.at || '')};
    }
    function items() {
        try {
            const v = JSON.parse(localStorage.getItem(KEY) || 'null'), list = Array.isArray(v) ? v : Array.isArray(v?.items) ? v.items : [];
            const seen = new Set();
            return list.filter(x => x && typeof x === 'object' && (x.slug || x.name)).map(norm).filter(x => x.slug && !seen.has(x.slug) && seen.add(x.slug));
        } catch (_) { return []; }
    }
    const bySlug = s => items().find(x => x.slug === s) || null;
    function save(list) {
        if (kiosk()) return false;
        try { localStorage.setItem(KEY, JSON.stringify({v: 1, items: list.map(norm)})); } catch (_) { toast(T('Plus de place pour enregistrer ce réglage.'), 'error'); return false; }
        changed();
        return true;
    }
    const freeSlug = (name, but = '') => { const base = slugOf(name) || 'critere', taken = new Set(items().map(x => x.slug).filter(s => s !== but)); let s = base, i = 2; while (taken.has(s)) s = `${base}-${i++}`; return s; };
    const label = x => `${x.icon} ${x.name}`.trim();
    /** ce que le serveur lit (o.f.mondefs) */
    const defs = () => items().map(x => ({slug: x.slug, name: x.name, icon: x.icon, groups: x.groups}));
    let sigCache = '';
    const sig = () => sigCache || (sigCache = String(JSON.stringify(defs()).split('').reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 7)));
    /** chaque demande de Tout chercher emporte mes définitions (sans toucher à celles qu'on lui donne déjà) */
    function wrap(a, q) {
        if (!q || typeof q.o !== 'string' || !/^tout_chercher(_explain)?$/.test(String(a))) return q;
        const d = defs(); if (!d.length) return q;
        try { const o = JSON.parse(q.o) || {}; o.f = o.f && typeof o.f === 'object' ? o.f : {}; if (!o.f.mondefs) o.f.mondefs = d; return {...q, o: JSON.stringify(o)}; } catch (_) { return q; }
    }

    /* ═════ la barre : mon: et pas-mon: (les mêmes propositions que tout le reste) ═════ */
    function hookBar() {
        const bar = B(); if (!bar || bar.KEYS.some(k => k[1] === 'mon')) return;
        bar.KEYS.push(['mon', 'mon', 'Un de mes critères : mon:fermiers-remaries'], ['pas-mon', 'pasmon', 'Sauf un de mes critères : pas-mon:fermiers-remaries']);
        Object.assign(bar.WRITE, {mon: 'mon', pasmon: 'pas-mon'});
        const vals = () => items().map(x => [x.slug, label(x)]);
        ['mon', 'pas-mon'].forEach(k => Object.defineProperty(bar.FIXED, k, {get: vals, configurable: true, enumerable: true}));
    }

    /* ═════ le volet : mes critères comme des cases, dans la carte choisie ═════ */
    function hookPanel() {
        const c = C(); if (!c || c.CARDS.mine) return;
        c.CARDS.mine = {icon: '🧩', t: 'Mes critères', rows: []};
        ['main', 'work'].forEach(k => { const tab = c.TABS.find(t => t[0] === k); if (tab && !tab[3].includes('mine')) tab[3].push('mine'); });
        const html0 = c.html, mount0 = c.mount;
        c.html = ctx => { sync(); live = ctx; return html0(ctx); };
        c.mount = (box, ctx) => { mount0(box, ctx); live = ctx; mount(box, ctx); };
    }
    let live = null; // le contexte du volet ouvert (app-tout-chercher.js : critCtx)
    function sync() {
        const c = C(); if (!c) return;
        Object.values(c.CARDS).forEach(card => { card.rows = card.rows.filter(r => !r.mine); });
        items().filter(x => !x.hidden).forEach(x => { const card = c.CARDS[x.card] && x.card !== 'results' ? x.card : 'mine'; c.CARDS[card].rows.push({id: `mon-${x.slug}`, type: 'mon', mine: 1, slug: x.slug, label: label(x)}); });
    }
    const tokOf = (q, key, slug) => (B()?.tokens(q) || []).filter(t => t.canon === key && slugOf(String(t.value).split('=')[0]) === slug);
    const countHtml = x => {
        if (holesIn(x.groups)) return `<small class="tc-mon-n" title="${esc(T('à remplir à l’usage'))}">✎</small>`;
        const n = counts.get(`${x.slug}|${sig()}|${ver}`);
        return `<small class="tc-mon-n" data-tc-mon-n="${esc(x.slug)}"${n == null ? '' : ` title="${esc(T('{n} résultats aujourd’hui', {n: nf(n)}))}"`}>${n == null ? '…' : `(${nf(n)})`}</small>`;
    };
    const menuBtn = (x, ro) => (ro ? '' : `<button type="button" class="tc-mon-m" data-tc-mon-menu="${esc(x.slug)}" title="${esc(T('⋯ Mon critère : modifier, dupliquer, déplacer…'))}" aria-label="${esc(T('⋯ Mon critère « {n} »', {n: x.name}))}">⋯</button>`);
    /** une case de mon critère (criteres.js : rowHtml, r.mine) */
    function rowHtml(r, ctx) {
        const x = bySlug(r.slug); if (!x) return '';
        const q = ctx.q(), ro = ctx.kiosk() || !!UI().menus?.readOnly?.(), st = x.color ? ` style="--tc-mon-c:${esc(x.color)}"` : '', title = ` title="${esc(x.groups.join(` ${T('OU')} `))}"`;
        const lab = `<span class="lab">${esc(label(x))} ${countHtml(x)}</span>`;
        if (holesIn(x.groups)) {
            const t = tokOf(q, 'mon', x.slug).pop(), fill = t ? String(t.value).split('=').slice(1).join('=') : '';
            return `<div class="tc-fr tc-mon" data-tc-row="${esc(r.id)}"${st}${title}>${lab}<span class="ctl"><input type="text" data-tc-mon-fill="${esc(x.slug)}" value="${esc(fill)}" placeholder="${esc(x.holes.join(' ; ') || T('la case à remplir'))}" aria-label="${esc(label(x))}" autocomplete="off">${menuBtn(x, ro)}</span></div>`;
        }
        if (x.form === 'tri') {
            const v = tokOf(q, 'mon', x.slug).length ? 'oui' : tokOf(q, 'pasmon', x.slug).length ? 'non' : '';
            const o = (k, l) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(T(l))}</option>`;
            return `<div class="tc-fr tc-mon" data-tc-row="${esc(r.id)}"${st}${title}>${lab}<span class="ctl"><select data-tc-mon-tri="${esc(x.slug)}" aria-label="${esc(label(x))}">${o('', 'sans importance')}${o('oui', 'oui')}${o('non', 'non')}</select>${menuBtn(x, ro)}</span></div>`;
        }
        const on = tokOf(q, 'mon', x.slug).length > 0;
        return `<label class="tc-tg tc-mon" data-tc-row="${esc(r.id)}"${st}${title}><input type="checkbox" data-tc-flag="mon:${esc(x.slug)}"${on ? ' checked' : ''}> ${esc(label(x))} ${countHtml(x)}${menuBtn(x, ro)}</label>`;
    }
    /** le bas de chaque carte : « ＋ Créer mon critère » ; la carte « 🧩 Mes critères » : ses outils */
    function cardFoot(key, ctx) {
        const ro = ctx.kiosk() || !!UI().menus?.readOnly?.();
        if (key !== 'mine') return ro ? '' : `<div class="tc-mon-foot"><button type="button" class="button small secondary" data-tc-mon-new="${esc(key)}">${esc(T('＋ Créer mon critère'))}</button></div>`;
        const all = items(), hid = all.filter(x => x.hidden).length;
        if (ro) return all.length ? '' : `<p class="tc-note">${esc(T('Aucun critère à toi pour l’instant.'))}</p>`;
        return `<div class="tc-mon-foot">${all.length ? '' : `<p class="tc-note">${esc(T('Un critère à toi = des critères qui vont ensemble, avec un nom et une icône. Il devient une case parmi les autres.'))}</p>`}
            <button type="button" class="button small" data-tc-mon-new="mine">${esc(T('＋ Créer mon critère'))}</button>
            <button type="button" class="button small secondary" data-tc-mon-from>${esc(T('⭐ Depuis la recherche en cours'))}</button>
            <button type="button" class="button small secondary" data-tc-mon-tpl>${esc(T('📚 Critères tout faits'))}</button>
            <button type="button" class="button small secondary" data-tc-mon-import>${esc(T('⤒ Importer'))}</button>
            ${all.length ? `<button type="button" class="button small secondary" data-tc-mon-shareall>${esc(T('📤 Partager mes critères'))}</button>` : ''}
            ${hid ? `<button type="button" class="button small secondary" data-tc-mon-hidden>${esc(T('👁 {n} masqués', {n: hid}))}</button>` : ''}
            <p class="tc-note">${esc(T('« Depuis la recherche en cours » reprend tout ce qui est coché ou tapé dans la barre en ce moment.'))}</p></div>`;
    }
    /** après chaque dessin du volet : mes cases, mes boutons (reliés une fois), les compteurs */
    function mount(box, ctx) {
        if (!box.dataset.tcMon) {
            box.dataset.tcMon = '1';
            let typing = 0;
            const fill = el => { const s = el.dataset.tcMonFill, v = el.value.trim().replace(/"/g, ''); const q = B().removeWhere(live.q(), t => t.canon === 'mon' && slugOf(String(t.value).split('=')[0]) === s); live.setQ(v ? `${q} mon:"${s}=${v}"`.trim() : q); };
            box.addEventListener('input', e => { if (e.target.matches?.('[data-tc-mon-fill]')) { clearTimeout(typing); typing = setTimeout(() => fill(e.target), 450); } });
            box.addEventListener('change', e => {
                const t = e.target;
                if (t.matches?.('[data-tc-mon-fill]')) { clearTimeout(typing); fill(t); return; }
                if (t.matches?.('[data-tc-mon-tri]')) {
                    const s = t.dataset.tcMonTri, q = B().removeWhere(live.q(), x => (x.canon === 'mon' || x.canon === 'pasmon') && slugOf(String(x.value).split('=')[0]) === s);
                    live.setQ(t.value === 'oui' ? `${q} mon:${s}` : t.value === 'non' ? `${q} pas-mon:${s}` : q);
                }
            });
            box.addEventListener('click', e => {
                const b = e.target.closest?.('button'); if (!b || !box.contains(b)) return;
                if (b.matches('[data-tc-mon-menu]')) { e.preventDefault(); e.stopPropagation(); menu(b, b.dataset.tcMonMenu); return; }
                if (b.matches('[data-tc-mon-new]')) { open(null, {card: b.dataset.tcMonNew || 'mine'}); return; }
                if (b.matches('[data-tc-mon-from]')) { fromSearch(); return; }
                if (b.matches('[data-tc-mon-tpl]')) { templates(b); return; }
                if (b.matches('[data-tc-mon-import]')) { importFile(); return; }
                if (b.matches('[data-tc-mon-shareall]')) { share(items(), b); return; }
                if (b.matches('[data-tc-mon-hidden]')) { hiddenMenu(b); }
            });
        }
        fillCounts(box);
    }

    /* ═════ A5 : le compteur sur la case (gardé tant que les données et mes critères ne changent pas) ═════ */
    const counts = new Map();
    let ver = '', verAt = 0, counting = false;
    async function fillCounts(box) {
        if (counting) return;
        const want = [...box.querySelectorAll('[data-tc-mon-n]')].map(el => el.dataset.tcMonN);
        if (!want.length) return;
        counting = true;
        try {
            if (Date.now() - verAt > 4000) { try { ver = (await A().api('tout_chercher_ver', {})).ver || ''; } catch (_) {} verAt = Date.now(); }
            for (const slug of [...new Set(want)]) {
                const k = `${slug}|${sig()}|${ver}`;
                if (!counts.has(k)) {
                    let r = null; try { r = await A().api('tout_chercher', wrap('tout_chercher', {q: `mon:${slug}`, o: JSON.stringify({parts: PARTS})})); } catch (_) { continue; }
                    counts.set(k, (r?.groups || []).reduce((n, g) => n + Number(g.n || 0), 0));
                    if (counts.size > 300) counts.delete(counts.keys().next().value);
                }
                document.querySelectorAll(`[data-tc-mon-n="${CSS.escape(slug)}"]`).forEach(el => { const n = counts.get(k); el.textContent = `(${nf(n)})`; el.title = T('{n} résultats aujourd’hui', {n: nf(n)}); });
            }
        } finally { counting = false; }
    }

    /* ═════ ⋯ le menu de mon critère ═════ */
    function menu(anchor, slug) {
        const x = bySlug(slug); if (!x || kiosk()) return;
        UI().menuAt?.(anchor, [
            {icon: '✏', label: T('Modifier'), run: () => open(x)},
            {icon: '⧉', label: T('Dupliquer'), run: () => duplicate(x)},
            {icon: '↕', label: T('Déplacer dans une autre carte'), run: () => moveMenu(anchor, x)},
            {icon: '👁', label: T('Ne plus afficher'), help: T('il reste utilisable dans la barre : mon:{s}', {s: x.slug}), run: () => setHidden(x, true)},
            '-',
            {icon: '📤', label: T('Partager…'), run: () => share([x], anchor)},
            {icon: '🧺', label: T('Mettre dans un panier'), run: () => toBasket(x, anchor)},
            {icon: '🔎', label: T('Filtrer Listes, Carte, Graphiques avec lui'), help: T('« ＋ Ajouter un critère » → « 🔎 Tout chercher » : mon:{s}', {s: x.slug}), run: () => filterHint(x)},
            '-',
            {icon: '🗑', label: T('Supprimer'), danger: true, run: () => remove(x)},
        ], {title: label(x)});
    }
    /** ↶ / ↷ : seulement ce geste ; les critères faits ou changés depuis restent (UI.undoOnly, app-ui.js) */
    const undoSave = (before, after) => ({undo: () => save(window.LCNDA_UI.undoOnly(items(), after, before)), redo: () => save(window.LCNDA_UI.undoOnly(items(), before, after))});
    function update(slug, mut, msg) {
        const before = items(), list = before.map(x => ({...x})), x = list.find(y => y.slug === slug); if (!x) return;
        mut(x, list);
        if (!save(list)) return;
        if (msg) A().undoToast?.(msg, undoSave(before, list));
    }
    const setHidden = (x, h) => update(x.slug, y => { y.hidden = h; }, h ? T('« {n} » n’est plus affiché (toujours utilisable : mon:{s})', {n: x.name, s: x.slug}) : T('« {n} » de nouveau affiché', {n: x.name}));
    function cardsList() { const c = C(); if (!c) return []; const seen = new Set(); return c.TABS.flatMap(t => t[3]).filter(k => k !== 'results' && c.CARDS[k] && !seen.has(k) && seen.add(k)).map(k => [k, `${c.CARDS[k].icon} ${T(c.CARDS[k].t)}`]); }
    function moveMenu(anchor, x) {
        UI().menuAt?.(anchor, cardsList().map(([k, l]) => ({label: l + (k === x.card ? ' ✓' : ''), disabled: k === x.card, run: () => update(x.slug, y => { y.card = k; }, T('« {n} » rangé dans « {c} »', {n: x.name, c: l}))})), {title: T('Ranger dans la carte…')});
    }
    function hiddenMenu(anchor) {
        UI().menuAt?.(anchor, items().filter(x => x.hidden).map(x => ({icon: '👁', label: T('Réafficher « {n} »', {n: label(x)}), run: () => setHidden(x, false)})), {title: T('Mes critères masqués')});
    }
    function duplicate(x) {
        const names = items().map(y => y.name), nm = UI().freeName ? UI().freeName(x.name, names) : `${x.name} (2)`;
        const copy = {...x, id: `m${Date.now().toString(36)}`, name: nm, slug: freeSlug(nm), hidden: false, at: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)};
        const before = items(), after = [...before, copy];
        if (save(after)) A().undoToast?.(T('Copie « {n} » créée', {n: copy.name}), undoSave(before, after));
    }
    function remove(x) {
        const before = items(), after = before.filter(y => y.slug !== x.slug);
        if (save(after)) A().undoToast?.(T('Mon critère « {n} » supprimé', {n: x.name}), undoSave(before, after));
    }
    function filterHint(x) {
        const txt = `mon:${x.slug}`;
        try { navigator.clipboard?.writeText(txt).catch(() => {}); } catch (_) {}
        toast(T('Dans Listes, Carte, Graphiques ou un Panier : « ＋ Ajouter un critère » → « 🔎 Tout chercher », puis {t} (copié).', {t: txt}));
    }
    /** 🧺 les personnes qui répondent, dans un panier (le panier commun) */
    async function toBasket(x, anchor) {
        const cx = ext.connexions; if (!cx?.take) return toast(T('Le panier n’est pas chargé.'), 'error');
        let r; try { r = await A().api('tout_chercher', wrap('tout_chercher', {q: `mon:${x.slug} max:500`, o: JSON.stringify({parts: ['persons']}), part: 'persons'})); } catch (e) { return toast(e.message, 'error'); }
        const g = (r?.groups || []).find(y => y.key === 'persons'), list = (g?.items || []).filter(it => it.k === 'person');
        if (!list.length) return toast(T('Personne ne répond à ce critère.'));
        const origin = {kind: 'research', label: `${T('Tout chercher')} · ${label(x)}`, url: ''};
        try { await cx.take(list.map(it => ({kind: 'person', ref_id: Number(it.id), title: it.t, value: it.s || '', origin})), {anchor, ask: 'multi'}); } catch (e) { toast(e.message, 'error'); }
        if (g.more || Number(g.n) > list.length) toast(T('Les {n} premières personnes seulement.', {n: nf(list.length)}));
    }

    /* ═════ ＋ Créer mon critère : la fenêtre ═════ */
    function fromSearch() {
        const q = String(live?.q?.() || '').trim();
        if (!q) { toast(T('Ajoute d’abord un critère ou un mot dans la barre.')); return; }
        open(null, {groups: [q]});
    }
    let dlg = null;
    function open(x, preset = {}) {
        if (kiosk()) return;
        dlg?.close();
        const edit = !!x, it = norm(x || {name: '', icon: '🧩', card: preset.card || 'mine', groups: preset.groups || [''], ...preset});
        const d = dlg = document.createElement('dialog');
        d.className = 'modal tc-mon-dlg';
        const cardOpts = [['mine', `🧩 ${T('Nouvelle carte « Mes critères »')}`], ...cardsList().filter(([k]) => k !== 'mine')];
        d.innerHTML = `<form method="dialog" class="tc-mon-form"><div class="modal-head"><div><h2>${esc(edit ? T('✏ Modifier mon critère') : T('＋ Créer mon critère'))}</h2>
                <p>${esc(T('Un critère à toi = une combinaison de critères existants, avec un nom et une icône. Il apparaît comme une case parmi les autres.'))}</p></div>
                <button class="icon-button" type="button" data-mon-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="tc-mon-cols"><div class="tc-mon-side">
                <label class="tc-mon-f">${esc(T('Nom du critère'))}<input name="name" value="${esc(it.name)}" maxlength="80" required autocomplete="off"></label>
                <div class="tc-mon-f"><span>${esc(T('Icône'))}</span><span data-mon-icon></span></div>
                <label class="tc-mon-f">${esc(T('Rangé dans la carte'))}<select name="card">${cardOpts.map(([k, l]) => `<option value="${esc(k)}"${k === it.card ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <label class="tc-mon-f">${esc(T('Forme'))}<select name="form"><option value="check"${it.form === 'check' ? ' selected' : ''}>${esc(T('Case à cocher (oui / non)'))}</option><option value="tri"${it.form === 'tri' ? ' selected' : ''}>${esc(T('Case « oui / non / sans importance »'))}</option></select></label>
                <div class="tc-mon-f"><span>${esc(T('Couleur'))}</span><span data-mon-color></span></div>
                <label class="tc-mon-f">${esc(T('Les cases à remplir à l’usage (« clé:? »)'))}<input name="holes" value="${esc(it.holes.join(' ; '))}" placeholder="${esc(T('Métier ; Lieu'))}" autocomplete="off"></label>
            </div><div class="tc-mon-main">
                <b>${esc(T('Ce qu’il veut dire'))}</b>
                <div data-mon-groups></div>
                <button type="button" class="button small secondary" data-mon-addg>${esc(T('＋ un groupe « OU »'))}</button>
                <p class="tc-note">${esc(T('Les conditions d’un groupe vont ensemble (ET) ; il suffit d’un groupe (OU). Elles se choisissent avec la même liste de propositions que la recherche, ou s’écrivent comme dans la barre : métier:cultivateur mariages:2+. Un autre de tes critères : mon:… ; une case à remplir à l’usage : métier:?'))}</p>
                <p class="tc-barerr" data-mon-err role="alert" hidden></p>
                <div class="tc-mon-prev" data-mon-prev aria-live="polite">👁 <b>${esc(T('Aperçu :'))}</b> <span data-mon-prevt>…</span></div>
            </div></div>
            <div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-mon-x>${esc(T('Annuler'))}</button><button class="button" type="submit" data-mon-ok>${esc(edit ? T('✔ Enregistrer') : T('✔ Créer'))}</button></div></form>`;
        document.body.appendChild(d);
        const form = d.querySelector('form');
        // 🎨 l'icône et la couleur : les champs communs de l'app
        const iconSlot = d.querySelector('[data-mon-icon]');
        if (UI().iconField) { const f = UI().iconField({name: 'icon', value: it.icon, emoji: true, title: T('Choisir une icône')}); iconSlot.appendChild(f); } else iconSlot.innerHTML = `<input name="icon" value="${esc(it.icon)}" maxlength="8" style="width:70px">`;
        const colSlot = d.querySelector('[data-mon-color]');
        if (UI().colorField) colSlot.appendChild(UI().colorField({name: 'color', value: it.color || '', allowNone: true, compact: true})); else colSlot.innerHTML = `<input type="color" name="color" value="${esc(it.color || '#2b59c3')}">`;
        const gbox = d.querySelector('[data-mon-groups]'), bars = [];
        const groups = it.groups.length ? [...it.groups] : [''];
        const keyOpts = () => { const bar = B(); return bar ? bar.KEYS.map(([w, k, h]) => `<option value="${esc(w)}">${esc(`${w}: — ${T(h)}`)}</option>`).join('') : ''; };
        function drawGroups() {
            bars.forEach(b => b.close?.()); bars.length = 0;
            gbox.innerHTML = groups.map((g, i) => `<div class="tc-mon-cond" data-mon-g="${i}"><b>${esc(i ? T('OU') : T('ET'))}</b>
                <div class="tc-bar tc-mon-bar"><div class="tc-qwrap"><div class="tc-hl" aria-hidden="true"></div><input name="q" data-mon-q="${i}" value="${esc(g)}" autocomplete="off" spellcheck="false" aria-label="${esc(T('Conditions du groupe {n}', {n: i + 1}))}" placeholder="${esc(T('métier:cultivateur mariages:2+'))}"></div></div>
                <span class="tc-mon-chips" data-mon-chips="${i}"></span>
                <select data-mon-addkey="${i}" aria-label="${esc(T('＋ condition'))}"><option value="">${esc(T('＋ condition…'))}</option>${keyOpts()}</select>
                ${groups.length > 1 ? `<button type="button" class="button small secondary" data-mon-delg="${i}" aria-label="${esc(T('Retirer ce groupe'))}">✕</button>` : ''}</div>`).join('');
            gbox.querySelectorAll('[data-mon-q]').forEach(inp => {
                const i = Number(inp.dataset.monQ);
                const h = B()?.attach(inp, {onChange: v => { groups[i] = v; chips(i); preview(); }});
                if (h) bars.push(h);
                inp.addEventListener('input', () => { groups[i] = inp.value; chips(i); preview(); });
                chips(i);
            });
        }
        function chips(i) {
            const el = gbox.querySelector(`[data-mon-chips="${i}"]`), bar = B(); if (!el || !bar) return;
            const q = groups[i] || '';
            el.innerHTML = bar.tokens(q).map((t, j) => `<span class="tc-chip">${esc(q.slice(t.start, t.end).trim())}<button type="button" class="tc-chip-x" data-mon-unchip="${i}:${j}" aria-label="${esc(T('Retirer ce critère : {x}', {x: q.slice(t.start, t.end).trim()}))}">✕</button></span>`).join('');
        }
        const setGroup = (i, v) => { groups[i] = v; const inp = gbox.querySelector(`[data-mon-q="${i}"]`); if (inp) { inp.value = v; bars[i]?.repaint(); } chips(i); preview(); };
        d.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-mon-x]')) { d.close(); return; }
            if (b.matches('[data-mon-addg]')) { groups.push(''); drawGroups(); gbox.querySelector(`[data-mon-q="${groups.length - 1}"]`)?.focus(); return; }
            if (b.matches('[data-mon-delg]')) { groups.splice(Number(b.dataset.monDelg), 1); drawGroups(); preview(); return; }
            if (b.matches('[data-mon-unchip]')) { const [i, j] = b.dataset.monUnchip.split(':').map(Number); let k = -1; setGroup(i, B().removeWhere(groups[i], () => ++k === j)); }
        });
        d.addEventListener('change', e => {
            const s = e.target; if (!s.matches?.('[data-mon-addkey]') || !s.value) return;
            const i = Number(s.dataset.monAddkey), inp = gbox.querySelector(`[data-mon-q="${i}"]`), w = s.value; s.value = '';
            groups[i] = `${String(groups[i] || '').trim()} ${w}:`.trim(); inp.value = groups[i]; bars[i]?.repaint();
            inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (_) {}
            bars[i]?.suggest?.refresh?.();
        });
        // 👁 l'aperçu : ce qui répond aujourd'hui (la même recherche que la barre)
        let pt = 0, pseq = 0;
        const prevT = d.querySelector('[data-mon-prevt]'), err = d.querySelector('[data-mon-err]');
        const draft = () => ({slug: 'apercu-de-mon-critere', name: form.name.value || '…', icon: '', groups: groups.map(g => g.trim()).filter(Boolean)});
        function preview() {
            clearTimeout(pt);
            pt = setTimeout(async () => {
                const seq = ++pseq, dr = draft();
                if (!dr.groups.length) { prevT.textContent = T('ajoute une condition.'); return; }
                const mine = defs().filter(y => y.slug !== it.slug || !edit);
                let r; try { r = await A().api('tout_chercher', {q: 'mon:apercu-de-mon-critere', o: JSON.stringify({parts: PARTS, f: {mondefs: [...mine, ...(edit ? [{...dr, slug: it.slug}] : []), dr]}})}); } catch (e2) { if (seq === pseq) prevT.textContent = e2.message; return; }
                if (seq !== pseq || !d.isConnected) return;
                const gs = r?.groups || [], n = gs.reduce((a, g) => a + Number(g.n || 0), 0), more = gs.some(g => g.more);
                const ppl = (gs.find(g => g.key === 'persons')?.items || []).slice(0, 3).map(it2 => it2.t);
                prevT.textContent = !n ? T('rien ne correspond aujourd’hui.') : `${T('{n} résultats correspondent aujourd’hui', {n: nf(n) + (more ? '+' : '')})}${gs.length > 1 ? ` (${gs.map(g => `${g.label} : ${nf(g.n)}`).join(' · ')})` : ''}${ppl.length ? ` — ${ppl.join(', ')}${n > ppl.length ? '…' : ''}` : ''}`;
                prevT.dataset.n = String(n);
            }, 450);
        }
        form.name.addEventListener('input', preview);
        drawGroups(); preview();
        form.addEventListener('submit', async e => {
            e.preventDefault();
            const name = form.name.value.trim(), gs = groups.map(g => g.trim()).filter(Boolean);
            const say = m => { err.hidden = !m; err.textContent = m ? `⚠ ${m}` : ''; };
            if (!name) { say(T('Donne-lui un nom.')); form.name.focus(); return; }
            if (!gs.length) { say(T('Ajoute au moins une condition.')); return; }
            const slug = edit ? it.slug : freeSlug(name);
            if (gs.some(g => (B()?.tokens(g) || []).some(t => (t.canon === 'mon' || t.canon === 'pasmon') && slugOf(String(t.value).split('=')[0]) === slug))) { say(T('Un critère ne peut pas s’utiliser lui-même.')); return; }
            for (const g of gs) {
                let r = null; try { r = await A().api('tout_chercher_explain', {q: g, o: '{}'}); } catch (_) {}
                if (r && r.ok === false) { say(`${g} : ${r.problem}`); return; }
                const p = B()?.problem(g); if (p) { say(`${g} : ${p.msg}`); return; }
            }
            const before = items(), at = before.findIndex(y => y.slug === it.slug);
            const next = norm({...it, id: edit ? it.id : `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, slug, name, icon: (form.icon?.value || '').trim() || '🧩', card: form.card.value,
                form: form.form.value, color: form.color?.value || '', groups: gs, holes: form.holes.value.split(';').map(h => h.trim()).filter(Boolean), hidden: edit ? it.hidden : false, at: edit ? it.at : new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)});
            const after = [...before]; if (edit && at >= 0) after[at] = next; else after.push(next);
            if (!save(after)) return;
            d.close();
            A().undoToast?.(edit ? T('Mon critère « {n} » modifié', {n: name}) : T('Mon critère « {n} » créé : mon:{s}', {n: name, s: slug}), undoSave(before, after));
        });
        d.addEventListener('close', () => { bars.forEach(b => b.close?.()); clearTimeout(pt); d.remove(); if (dlg === d) dlg = null; });
        d.showModal();
        form.name.focus();
    }

    /* ═════ A3 : des critères tout faits, à copier (seulement des clés qui existent) ═════ */
    const TEMPLATES = [
        {name: 'Mes fermiers remariés', icon: '🌾', groups: ['métier:cultivateur mariages:2+', 'métier:laboureur mariages:2+']},
        {name: 'Morts avant 5 ans', icon: '🕯', groups: ['âge-décès:0..4']},
        {name: 'Centenaires et plus de 90 ans', icon: '🎂', groups: ['âge-décès:90..']},
        {name: 'Familles nombreuses', icon: '👨‍👩‍👧‍👦', groups: ['enfants:8..']},
        {name: 'Mariés très jeunes', icon: '💍', groups: ['âge-mariage:..17']},
        {name: 'Partis loin', icon: '🧳', groups: ['distance:>100', 'avec:etranger']},
        {name: 'Veufs remariés', icon: '💔', groups: ['avec:veuf mariages:2+']},
        {name: 'Morts pour la France', icon: '🎖', groups: ['avec:mpf']},
        {name: 'Nés pendant la Révolution', icon: '🇫🇷', groups: ['événement:naissance année:1789..1799']},
        {name: 'À compléter : sans source, date ou lieu', icon: '🔎', groups: ['sans:source', 'sans:date', 'sans:lieu']},
        {name: 'Gens de mer', icon: '⚓', groups: ['métier:marin', 'métier:matelot', 'famille-métier:transports']},
        {name: 'Un métier dans un lieu', icon: '⚒', groups: ['métier:? lieu:?'], holes: ['Métier', 'Lieu']},
    ];
    function templates(anchor) {
        const bar = B(), ok = tp => tp.groups.every(g => (bar?.tokens(g) || []).every(t => t.canon)); // une clé absente de cette version : pas proposé
        UI().menuAt?.(anchor, TEMPLATES.filter(ok).map(tp => ({icon: tp.icon, label: T(tp.name), help: tp.groups.join(` ${T('OU')} `), run: () => open(null, {name: T(tp.name), icon: tp.icon, groups: [...tp.groups], holes: tp.holes || []})})), {title: T('📚 Critères tout faits : à copier, puis à changer')});
    }

    /* ═════ A2 : partager (fichier, 📤 Envoyer vers…) et importer en un clic ═════ */
    const pack = list => ({criteres: list.map(x => ({name: x.name, icon: x.icon, slug: x.slug, form: x.form, color: x.color, groups: x.groups, holes: x.holes}))});
    function share(list, anchor) {
        if (!list.length) return;
        const name = list.length === 1 ? list[0].name : T('Mes critères');
        const items2 = [{icon: '⤓', label: T('Fichier à donner (.json)'), help: T('il s’importe ici avec « ⤒ Importer »'), run: () => A().exportSettingFile?.(OUTIL, name, pack(list))}];
        if (ext.sendTo) items2.push({icon: '📤', label: T('Envoyer vers…'), run: () => ext.sendTo('text', {name, html: `<h1>${esc(name)}</h1>${list.map(x => `<h2>${esc(label(x))}</h2><p><code>mon:${esc(x.slug)}</code></p><ul>${x.groups.map(g => `<li><code>${esc(g)}</code></li>`).join(`<li>${esc(T('OU'))}</li>`)}</ul>`).join('')}<pre>${esc(JSON.stringify(pack(list)))}</pre>`}, {anchor, title: name})});
        UI().menuAt?.(anchor, items2, {title: T('📤 Partager')});
    }
    /** des critères reçus → ajoutés (un nom déjà pris : un autre nom), ↶ Annuler */
    function addAll(list) {
        const before = items(), after = [...before];
        const added = (Array.isArray(list) ? list : []).filter(x => x && typeof x === 'object' && Array.isArray(x.groups) && x.groups.length).map(x => {
            const n = norm({...x, card: 'mine', hidden: false}); n.slug = (() => { const base = n.slug || slugOf(n.name) || 'critere', taken = new Set(after.map(y => y.slug)); let s = base, i = 2; while (taken.has(s)) s = `${base}-${i++}`; return s; })();
            n.id = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`; n.at = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); after.push(n); return n;
        });
        if (!added.length) { toast(T('Rien à importer dans ce fichier.'), 'error'); return 0; }
        if (save(after)) A().undoToast?.(T('{n} critères importés : {x}', {n: added.length, x: added.map(label).join(', ')}), undoSave(before, after));
        return added.length;
    }
    async function importFile() {
        if (kiosk() || !A().importSettingFile) return;
        const got = await A().importSettingFile(OUTIL, {names: [], check: d => Array.isArray(d?.criteres)});
        if (got) addAll(got.donnees.criteres);
    }

    /* ═════ l'aide « ? Comment chercher » et les recherches enregistrées ═════ */
    function helpFam() {
        const H = ext.tcAide; if (!H) return;
        const fam = H.FAMILIES, at = fam.findIndex(f => f[0] === 'mon'), list = items(), ex = list.find(x => !holesIn(x.groups));
        const r = (s2, w, e, lv, more = {}) => ({s: s2, w, ex: e, lv, ...more});
        const subs = [['faire', 'Créer et utiliser', [
            r('mon:', 'un de tes critères (« ＋ Créer mon critère », en bas de chaque carte du volet) : il se combine avec tout le reste', ex ? `mon:${ex.slug}` : '', 1, {n: 'mes critères'}),
            r('pas-mon:', 'tout ce qui ne répond pas à un de tes critères', ex ? `pas-mon:${ex.slug}` : '', 2),
            r('mon:"…=valeur"', 'un critère « à trous » : les cases « clé:? » de sa définition reçoivent les valeurs, dans l’ordre, séparées par « ; »', '', 3)]]];
        if (list.length) subs.push(['miens', 'Mes critères', list.map(x => r(`mon:${x.slug}`, `${label(x)} — ${x.groups.join(` ${T('OU')} `)}`, holesIn(x.groups) ? '' : `mon:${x.slug}`, 1))]);
        const entry = ['mon', '🧩', 'Mes critères à moi', subs];
        if (at >= 0) fam[at] = entry; else fam.push(entry);
    }
    function hookHelp() {
        const H = ext.tcAide; if (!H || H.__mon) return; H.__mon = true;
        helpFam();
        const html0 = H.html;
        H.html = ctx => { helpFam(); return html0(ctx); };
    }
    /** « 💾 Mes recherches enregistrées » : mes critères, d'un clic dans la barre */
    function savedHtml() {
        const list = items(); if (!list.length) return '';
        return `<div class="tc-mon-saved"><b>🧩 ${esc(T('Mes critères'))}</b> ${list.map(x => `<button type="button" class="tc-chip tc-open" data-tc-ex="mon:${esc(x.slug)}" title="${esc(x.groups.join(` ${T('OU')} `))}">▶ ${esc(label(x))}</button>`).join(' ')}</div>`;
    }
    /** A6 : la case du critère commun « 🔎 Tout chercher » (heritage-more.js : ruleRowHtml) */
    function ruleInput(rule) {
        const list = items();
        return `<input data-lr="value" value="${esc(rule.value || '')}" placeholder="${esc(T('mon:… ou métier:meunier avec:veuf'))}" list="tc-mon-dl" class="h-lr-place">${list.length ? `<datalist id="tc-mon-dl">${list.map(x => `<option value="mon:${esc(x.slug)}">${esc(label(x))}</option>`).join('')}</datalist>` : ''}<small class="muted">${esc(T('une recherche de la barre de « Tout chercher » : tes critères (mon:…) et tous les autres'))}</small>`;
    }

    /** mes critères ont changé : le volet, l'aide, la liste enregistrée se redessinent */
    function changed() {
        sigCache = '';
        helpFam();
        try { if (live?.redraw && document.querySelector('#workspace .tc-page [data-tc-crit]:not([hidden])')) live.redraw(); } catch (_) {}
        try { ext.toutChercher?.drawSaved?.(); ext.toutChercher?.drawHelp?.(); } catch (_) {}
        window.dispatchEvent(new CustomEvent('lcnda:tc-mon-changed'));
    }

    hookBar(); hookPanel(); hookHelp();
    // (au cas où un fichier arriverait après celui-ci)
    document.addEventListener('DOMContentLoaded', () => { hookBar(); hookPanel(); hookHelp(); });
    ext.tcMon = {items, wrap, sig, rowHtml, cardFoot, savedHtml, ruleInput, open, TEMPLATES, KEY, addAll};
})();
