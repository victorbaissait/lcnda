/* LCNDA — 🎨 Catalogue raisonné, en plus (maquette docs/design/catalogue-raisonne-plus.html), partie 1 : le cœur et les outils
 * qui s'appuient sur des données déjà là. Rien n'est redessiné : l'onglet 🎨 Catalogue raisonné (heritage-onglets-catalogue.js)
 * appelle ext.catPlus aux bons endroits, la fiche du catalogue (heritage-artist.js) par ART.after et ART.pageSections.
 *  👤 11a « Seulement cette personne » (Filtrer ▾, bandeau jaune comme ⚖️ des successions, toutes les vues, tous les catalogues ;
 *     propriétaires de toute la provenance ; personne vivante pas proposée en mode consultation) · 11b « 🎨 Voir ses œuvres »
 *     sur la fiche de la personne (seulement si elle est citée ou artiste) ;
 *  🔢 2 numéros manquants (« 50 bis » à part, « sauté exprès ») · ✅ 10a fiches à compléter · 🕸 12 arbre d'une œuvre (3 niveaux) ·
 *  👥 13 réseau (un cercle) · 💶 15 prix d'hier (valeur nominale, même calcul et même lien ↗ Insee que 💱 des successions) ·
 *  ⚖️ 8 domaine public (indicatif, ↗ Légifrance ; prorogations de guerre « à vérifier », sans calcul) · 🏷 20 thèmes ·
 *  🎨 9 la palette (photos « Face » seulement, calculée sur l'ordinateur avec LCNDA_EPV_CORE.dominantColors).
 * Partie 2 (carte, feuilles à imprimer, images, ventes aux enchères) : heritage-catalogue-plus-b.js. Serveur : lib/catalogue_plus.php.
 * Règles : rien ne part en ligne ; chaque geste a son « ↶ Annuler » ; chaque dessin propose « 📐 Améliorer dans l'atelier de mise en page » ;
 * l'app range et met en page, elle ne certifie, n'authentifie et n'analyse rien.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {}, ART = () => window.LCNDA_ART;
    const T = (k, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? ''));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const plural = (n, w, pl) => (A()?.plural ? A().plural(n, w, pl) : `${n} ${n > 1 ? (pl || w + 's') : w}`);
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const U = () => ART()?.util;
    const arr = v => (Array.isArray(v) ? v : []);
    const yearOf = it => Number(it?.year) || Number(U()?.yearOf(it?.data?.date || '')) || 0;
    const get = (op, q = {}) => A().api('catplus', {op, ...q});
    const post = async body => (await A().api('catplus_write', {}, {method: 'POST', body})).result;
    const toast = (m, k) => A()?.toast?.(m, k);
    const PREF = 'genealogie-catalogue-plus';
    const readPref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const writePref = fn => { const p = readPref(); fn(p); try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (_) {} };
    const CP = ext.catPlus = ext.catPlus || {};
    CP.cmd = CP.cmd || {};
    Object.assign(CP, {T, esc, plural, kiosk, fold, arr, yearOf, get, post, readPref, writePref});

    /* ─── petits outils communs ─── */
    const ong = () => ext.onglets?.catalogue;
    /** le catalogue affiché (onglet), ou celui de la fenêtre du catalogue ouverte */
    CP.curStore = () => (A()?.state?.module === 'catalogue' ? ong()?.store?.() : null) || document.querySelector('dialog.ar-dlg[open]')?._C?.store || null;
    CP.ro = st => !!st?.readonly || kiosk();
    /** une fenêtre simple (Fermer), avec branchement */
    CP.dialog = ({eyebrow = '', title, body, wide = true, onOpen = null}) => ext.openDialog?.({eyebrow, title, body, wide, submitLabel: T('Fermer'), onSubmit: () => true, onOpen});
    /** 📐 Améliorer dans l'atelier de mise en page : un dessin (SVG) ou une feuille (HTML : titres et paragraphes) */
    CP.toLayout = (title, {svg = '', html = ''} = {}, anchor = null) => {
        if (svg && ext.sendTo) return ext.sendTo('svg', {svg, name: title}, {to: 'layout', title, anchor});
        const K = ext.layoutKit; if (!K?.openEditor) return toast(T('La mise en page n’est pas chargée.'), 'error');
        const th = (K.THEMES || [])[0], doc = K.themeDoc(th, ''); doc.title = title; doc.pages = [];
        K.baseStyles?.({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 11}).forEach(s => { if (!doc.paraStyles.some(x => x.id === s.id)) doc.paraStyles.push(s); });
        const pg = {id: K.nid('p'), master: 'A', items: []}; doc.pages.push(pg);
        const box = document.createElement('div'); box.innerHTML = html;
        const paras = [...box.querySelectorAll('h1,h2,h3,h4,p,li,tr,dt,dd,figcaption')].map(el => ({ps: /^H[12]$/.test(el.tagName) ? 'ps-chapter' : /^H[34]$/.test(el.tagName) ? 'ps-head' : 'ps-body', text: el.textContent.replace(/\s+/g, ' ').trim()})).filter(p => p.text);
        K.flow(doc, paras.length ? paras : [{ps: 'ps-body', text: box.textContent.trim() || title}], {first: pg});
        K.openEditor({id: 0, name: title, doc});
        toast(T('Posé dans un nouveau livre de la Mise en page : vérifie, puis enregistre-le.'));
    };
    CP.layoutBtn = attrs => `<button type="button" class="button small secondary" ${attrs}>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>`;
    /** enregistrer les données d'une fiche (toutes ses données), puis redessiner ; renvoie l'ancienne version pour « ↶ Annuler » */
    CP.saveData = async (it, data) => {
        const before = JSON.parse(JSON.stringify(it.data || {}));
        await ART().write('save_item', {person_id: it.person_id, kind: it.kind, id: it.id, data, parent_id: it.parent_id || 0});
        it.data = data;
        return before;
    };
    CP.refresh = async () => {
        if (A()?.state?.module === 'catalogue' && ong()?.reload) await ong().reload();
        const C = document.querySelector('dialog.ar-dlg[open]')?._C; if (C) { await C.reload?.(); C.paint?.(false); }
    };
    /** une modification de fiche avec « ↶ Annuler » */
    CP.change = async (it, mutate, message) => {
        const data = JSON.parse(JSON.stringify(it.data || {})); mutate(data);
        try {
            const before = await CP.saveData(it, data); await CP.refresh();
            A().undoToast(message, {undo: async () => { await CP.saveData(it, before); await CP.refresh(); }, redo: async () => { await CP.saveData(it, data); await CP.refresh(); }});
        } catch (e) { toast(e.message, 'error'); }
    };
    CP.chip = (t, cls = '') => `<span class="crp-chip ${cls}">${esc(t)}</span>`;
    const catNo = it => String(it?.data?.catref || '').trim();
    CP.label = it => [catNo(it), yearOf(it) || it?.data?.date || ''].filter(Boolean).join(' · ');
    const works = st => (st ? st.of('work') : []);

    /* ═════════ 👤 11a Seulement cette personne ═════════ */
    let FS = {key: '', data: null, busy: null, store: null};
    const filterOn = () => { const f = readPref().person; return f && Number(f.id) > 0 ? {id: Number(f.id), name: String(f.name || '')} : null; };
    async function loadFilter() {
        const f = filterOn(); if (!f) { FS = {key: '', data: null, busy: null, store: null}; return null; }
        if (FS.key === String(f.id) && FS.data) return FS.data;
        if (FS.busy && FS.key === String(f.id)) return FS.busy;
        FS.key = String(f.id);
        FS.busy = get('person', {person_id: f.id}).then(d => { FS.data = d; FS.store = null; return d; })
            .catch(e => { toast(e.message, 'error'); writePref(p => { delete p.person; }); FS = {key: '', data: null, busy: null, store: null}; return null; })
            .finally(() => { FS.busy = null; });
        return FS.busy;
    }
    CP.filterData = () => (filterOn() && FS.key === String(filterOn().id) ? FS.data : null);
    CP.filterStore = real => {
        const d = CP.filterData(); if (!d || !real || !ART()?.Store) return null;
        if (FS.store && FS.store._real === real) return FS.store;
        const st = new (ART().Store)(real.pid);
        Object.assign(st, {person: real.person, settings: real.settings, global: real.global, personSet: real.personSet, readonly: true, _real: real, _filter: d});
        st.items = d.items.map(it => ({...it, data: ART().sane(it.kind, it.data)}));
        st.byId = new Map(st.items.map(i => [i.id, i])); st.links = d.links || []; st.people = d.people || [];
        Object.defineProperty(st, 'name', {get: () => T('Tous les catalogues')});
        FS.store = st; return st;
    };
    CP.setFilter = async (person, {undo = true} = {}) => {
        const before = readPref().person || null;
        writePref(p => { if (person) p.person = {id: Number(person.id), name: String(person.name || person.title || '')}; else delete p.person; });
        FS = {key: '', data: null, busy: null, store: null};
        if (person) await loadFilter();
        if (A()?.state?.module !== 'catalogue') { A().setModule?.('catalogue'); } else ong()?.render?.();
        if (!person && undo && before) A().undoToast(T('Filtre retiré : tout le catalogue est montré.'), {undo: () => CP.setFilter(before, {undo: false})});
    };
    CP.chooseFilter = async () => {
        const it = await (window.LCNDA_PICKER || A()).openPicker?.({kind: 'person', title: T('Seulement cette personne'), animals: false});
        if (it?.id) return CP.setFilter({id: it.id, name: it.title || it.name || ''});
        return null;
    };
    CP.banner = () => {
        const f = filterOn(); if (!f) return '';
        const d = CP.filterData();
        const n = d ? d.items.length : 0;
        const what = d ? T('{n} sur {total}, dans {c}.', {n: plural(n, T('œuvre')), total: d.total, c: plural(d.catalogues, T('catalogue'))}) : T('Chargement…');
        return `<div class="succ-fbanner crp-fbanner" role="status" data-crp-banner><span aria-hidden="true">👤</span> <span><b>${esc(T('Seulement {nm}', {nm: d?.person?.name || f.name}))}</b> : ${esc(what)}</span>
            <button type="button" class="link-button" data-crp="filter-change">${esc(T('Changer…'))}</button><button type="button" class="icon-button small succ-fb-x" data-crp="filter-clear" title="${esc(T('Tout montrer'))}" aria-label="${esc(T('Tout montrer'))}">✕</button></div>`;
    };
    CP.filterButton = () => `<button type="button" class="button small secondary crp-filterbtn" data-crp="filter-menu" aria-haspopup="menu">${esc(T('Filtrer ▾'))}${filterOn() ? ' <b class="crp-badge">1</b>' : ''}</button>`;
    CP.cmd['filter-menu'] = b => UI().menuAt?.(b, [{icon: '👤', label: T('Seulement cette personne…'), run: () => CP.chooseFilter()}, ...(filterOn() ? [{icon: '✕', label: T('Retirer le filtre'), run: () => CP.setFilter(null)}] : [])], {title: T('Filtrer')});
    CP.cmd['filter-change'] = () => CP.chooseFilter();
    CP.cmd['filter-clear'] = () => CP.setFilter(null);
    CP.cmd['filter-person'] = b => CP.setFilter({id: Number(b.dataset.id), name: b.dataset.name || ''});
    /** après le dessin de la page : rôles en pastilles et nom de l'artiste sur chaque œuvre (vues filtrées), données manquantes */
    CP.afterHome = (ws, st, v) => {
        const f = filterOn();
        if (f && !CP.filterData()) { loadFilter().then(d => { if (d && A()?.state?.module === 'catalogue') ong()?.render?.(); }); return; }
        const d = st?._filter;
        if (d) {
            const byId = new Map(d.items.map(x => [x.id, x]));
            ws.querySelectorAll('.ong-cards [data-ong-item]').forEach(el => {
                const x = byId.get(Number(el.dataset.ongItem)); if (!x || el.querySelector('.crp-roles')) return;
                const host = el.closest('.ui-card, .ong-tile, li, figure') || el;
                if (host.querySelector('.crp-roles')) return;
                host.insertAdjacentHTML('beforeend', `<span class="crp-roles"><small class="muted">${esc(x.artist)}</small>${x.roles.map(r => CP.chip(T(r), 'is-role')).join('')}${x.roles.length > 1 ? CP.chip(T('{n} rôles', {n: x.roles.length}), 'is-n') : ''}</span>`);
            });
        }
        CP.afterHomeB?.(ws, st, v);
        CP.domainLine?.(ws, st);
    };

    /* ═════════ 11b 🎨 Voir ses œuvres (fiche de la personne) ═════════ */
    const seeBtn = (p, n) => `<div class="ar-row crp-see"><button type="button" class="button small" data-crp="filter-person" data-id="${Number(p.id)}" data-name="${esc(A()?.personName?.(p) || `${p.first_name || ''} ${p.last_name || ''}`.trim())}">🎨 ${esc(T('Voir ses œuvres et celles où elle apparaît'))}${n ? ` (${n})` : ''}</button></div>`;
    const citedCount = detail => { const c = arr(detail?.heritage?.artist_cited), own = arr(detail?.heritage?.artist).filter(i => !String(i.kind).startsWith('profile')).length; return {c: c.length, own, n: new Set(c.map(x => x.id)).size + own}; };
    const wrapBlock = key => {
        const B = ext.personBlocks || {}; const orig = B[key]; if (!orig || orig._crp) return;
        B[key] = (index, detail) => { const h = orig(index, detail); if (!h) return h; const p = detail?.person; const n = citedCount(detail);
            if (!p?.id || (kiosk() && p.living_status === 'living') || (!n.c && !(Number(p.is_artist) && n.own))) return h;
            if (key === 'artist_page' && n.c) return h; // une seule fois : le bloc « Cité dans… » le porte
            const i = h.lastIndexOf('</div>'); return i > 0 ? h.slice(0, i) + seeBtn(p, n.n) + h.slice(i) : h + seeBtn(p, n.n); };
        B[key]._crp = true;
    };
    const wrapBlocks = () => { wrapBlock('artist_cited'); wrapBlock('artist_page'); };
    ext.personMoreItems = ext.personMoreItems || [];
    ext.personMoreItems.push(detail => { const p = detail?.person, n = citedCount(detail); if (!p?.id || p.kind === 'animal' || (!n.c && !(Number(p.is_artist) && n.own)) || (kiosk() && p.living_status === 'living')) return null;
        return {key: 'catalogue-seulement', icon: '🎨', label: T('Voir ses œuvres et celles où elle apparaît'), run: () => CP.setFilter({id: p.id, name: A()?.personName?.(p) || ''})}; });

    /* ═════════ 🔢 2 Numéros manquants ═════════ */
    const NUM_RE = /^(.*?)(\d+)\s*((?:bis|ter|quater|[a-z])\.?)?\s*$/i;
    CP.numbers = (st, notes) => {
        const list = works(st).map(it => { const m = NUM_RE.exec(catNo(it)); return m ? {it, pre: m[1], n: Number(m[2]), suf: (m[3] || '').toLowerCase()} : null; }).filter(Boolean);
        if (!list.length) return null;
        const pres = new Map(); list.forEach(x => pres.set(x.pre, (pres.get(x.pre) || 0) + 1));
        const pre = [...pres.entries()].sort((a, b) => b[1] - a[1])[0][0];
        const main = list.filter(x => x.pre === pre && !x.suf), extra = list.filter(x => x.pre !== pre || x.suf);
        const by = new Map(); main.forEach(x => { if (!by.has(x.n)) by.set(x.n, []); by.get(x.n).push(x.it); });
        const nums = [...by.keys()].sort((a, b) => a - b), lo = Math.min(1, nums[0]), hi = nums[nums.length - 1];
        const skipped = new Map(arr(notes?.skipped).map(s => [String(s.n), s]));
        const gaps = [], skip = [];
        if (hi - lo < 20000) for (let n = lo; n <= hi; n++) if (!by.has(n)) (skipped.has(String(n)) ? skip : gaps).push(n);
        const dups = nums.filter(n => by.get(n).length > 1).map(n => ({n, items: by.get(n)}));
        const near = n => { let a = null, b = null; for (let k = n - 1; k >= lo; k--) if (by.has(k)) { a = {n: k, it: by.get(k)[0]}; break; } for (let k = n + 1; k <= hi; k++) if (by.has(k)) { b = {n: k, it: by.get(k)[0]}; break; } return {a, b}; };
        return {pre, lo, hi, gaps, dups, skip, skipped, extra, near, by};
    };
    const NOTES = new Map();
    CP.notes = async (pid, force = false) => { if (!force && NOTES.has(pid)) return NOTES.get(pid); let n = {skipped: [], different: []}; try { n = await get('notes', {person_id: pid}); } catch (_) {} NOTES.set(pid, n); return n; };
    CP.saveNotes = async (pid, n) => { const r = await post({op: 'notes', person_id: pid, skipped: n.skipped, different: n.different}); NOTES.set(pid, {skipped: r.skipped, different: r.different}); return r; };
    CP.cmd.numbers = async () => {
        const st = CP.curStore(); if (!st) return;
        const notes = await CP.notes(st.pid), R = CP.numbers(st, notes);
        if (!R) return toast(T('Aucune œuvre n’a encore de n° de catalogue (champ « Catalogue raisonné »).'));
        const P = n => `${R.pre}${n}`, ro = CP.ro(st);
        const head = T('{g} et {d} dans la suite {a} → {b}.', {g: plural(R.gaps.length, T('trou')), d: plural(R.dups.length, T('doublon')), a: P(R.lo), b: P(R.hi)});
        const strip = [];
        for (let n = Math.max(R.lo, (R.gaps[0] ?? R.dups[0]?.n ?? R.lo) - 4); n <= Math.min(R.hi, (R.gaps[0] ?? R.dups[0]?.n ?? R.lo) + 9); n++) {
            const c = R.by.get(n)?.length || 0; strip.push(`<span class="crp-num ${!c ? (R.skipped.has(String(n)) ? 'is-skip' : 'is-gap') : c > 1 ? 'is-dup' : ''}">${esc(c ? P(n) : String(n))}${!c ? (R.skipped.has(String(n)) ? ` ${esc(T('sauté'))}` : ' ?') : c > 1 ? ` ×${c}` : ''}</span>`);
        }
        const rows = [...R.gaps.slice(0, 300).map(n => { const {a, b} = R.near(n); return `<li class="crp-nrow"><b>${n}</b><span>${esc(a && b ? T('Entre « {x} » ({p}) et « {y} » ({q})', {x: a.it.title, p: a.n, y: b.it.title, q: b.n}) : T('Un numéro sans fiche.'))}${a ? ` · ${esc(String(yearOf(a.it) || ''))}` : ''}</span>${ro ? '' : `<span class="crp-nact"><button type="button" class="button small secondary" data-crp="num-new" data-n="${n}">＋ ${esc(T('Fiche « non retrouvée »'))}</button><button type="button" class="button small secondary" data-crp="num-skip" data-n="${n}">${esc(T('Sauté exprès'))}</button></span>`}</li>`; }),
            ...R.dups.map(x => `<li class="crp-nrow is-dup"><b>${x.n}</b><span>${esc(T('{k} fiches portent {n}', {k: x.items.length, n: P(x.n)}))} : ${x.items.map(i => `« ${esc(i.title)} »`).join(' · ')}</span><span class="crp-nact"><button type="button" class="button small secondary" data-crp="compare-works" data-a="${x.items[0].id}" data-b="${x.items[1].id}">◧ ${esc(T('Comparer'))}</button></span></li>`),
            ...R.skip.map(n => `<li class="crp-nrow is-skip"><b>${n}</b><span>${esc(T('Marqué « sauté exprès » le {d} : n’apparaît plus comme un trou.', {d: R.skipped.get(String(n))?.at || ''}))}</span>${ro ? '' : `<span class="crp-nact"><button type="button" class="button small secondary" data-crp="num-unskip" data-n="${n}">${esc(T('Défaire'))}</button></span>`}</li>`)];
        CP.dialog({eyebrow: T('CATALOGUE'), title: `🔢 ${T('Numéros manquants du catalogue')}`, body: `<div class="crp-numbers" data-crp-pid="${st.pid}"><p><b>${esc(head)}</b></p><div class="crp-strip">${strip.join('')}</div>
            <ul class="crp-nlist">${rows.join('') || `<li>${window.LCNDA_APP.empty(T('Aucun trou, aucun doublon : la suite est complète.'), {icon: '✓'})}</li>`}</ul>
            ${R.extra.length ? `<p class="muted">${esc(T('Comptés à part (jamais comme un trou) : {l}.', {l: R.extra.slice(0, 30).map(x => catNo(x.it)).join(', ')}))}</p>` : ''}
            <p class="muted">${esc(T('La suite est celle du champ « Catalogue raisonné » ; l’inventaire de famille n’est pas compté.'))}</p></div>`});
    };
    const numDone = () => { document.querySelector('.crp-numbers')?.closest('dialog')?.close(); CP.cmd.numbers(); };
    CP.cmd['num-skip'] = async b => { const st = CP.curStore(); if (!st) return; const n0 = await CP.notes(st.pid), before = JSON.parse(JSON.stringify(n0)), n = b.dataset.n;
        try { await CP.saveNotes(st.pid, {...n0, skipped: [...n0.skipped.filter(x => String(x.n) !== n), {n, at: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}]}); numDone();
            A().undoToast(T('{n} est marqué « numéro sauté exprès ».', {n: `${CP.numbers(st, n0)?.pre || ''}${n}`}), {undo: async () => { await CP.saveNotes(st.pid, before); numDone(); }}); } catch (e) { toast(e.message, 'error'); } };
    CP.cmd['num-unskip'] = async b => { const st = CP.curStore(); if (!st) return; const n0 = await CP.notes(st.pid), before = JSON.parse(JSON.stringify(n0));
        try { await CP.saveNotes(st.pid, {...n0, skipped: n0.skipped.filter(x => String(x.n) !== b.dataset.n)}); numDone(); A().undoToast(T('Le numéro {n} compte de nouveau comme un trou.', {n: b.dataset.n}), {undo: async () => { await CP.saveNotes(st.pid, before); numDone(); }}); } catch (e) { toast(e.message, 'error'); } };
    CP.cmd['num-new'] = async b => {
        const st = CP.curStore(); if (!st || CP.ro(st)) return; const R = CP.numbers(st, await CP.notes(st.pid)), ref = `${R?.pre || ''}${b.dataset.n}`;
        try { const id = await ART().saveItem(st, 'work', 0, {title: T('Œuvre non retrouvée ({n})', {n: ref}), catref: ref, wkind: 'peinture', status: 'perdu', attribution: 'certaine'});
            await CP.refresh(); numDone();
            A().undoToast(T('Fiche « non retrouvée » {n} ajoutée.', {n: ref}), {undo: async () => { await ART().write('delete_item', {person_id: st.pid, id}); await CP.refresh(); numDone(); }});
        } catch (e) { if (e.message) toast(e.message, 'error'); }
    };

    /* ═════════ ✅ 10a Fiches à compléter ═════════ */
    const NEEDS = [['photos', 'image', d => arr(d.photos).length], ['date', 'date', d => String(d.date || '').trim()], ['dims', 'dimensions', d => (typeof d.dims === 'object' ? Object.values(d.dims || {}).some(Boolean) : String(d.dims || '').trim())],
        ['technique', 'technique', d => String(d.technique || '').trim()], ['location', 'lieu', d => U()?.placeTitle(d.location) || String(d.holder || '').trim()], ['provenance', 'provenance', d => arr(d.provenance).length]];
    const needOn = () => { const v = readPref().needs; return Array.isArray(v) && v.length ? v.filter(k => NEEDS.some(n => n[0] === k)) : ['photos', 'date', 'dims', 'technique', 'location']; };
    CP.incomplete = st => { const on = needOn(); return works(st).map(it => ({it, miss: NEEDS.filter(n => on.includes(n[0]) && !n[2](it.data || {}))})).filter(x => x.miss.length); };
    CP.cmd.complete = () => {
        const st = CP.curStore(); if (!st) return;
        const paint = host => { const on = needOn(), list = CP.incomplete(st), all = works(st).length, ok = all - list.length;
            host.innerHTML = `<p class="crp-prog"><b>${esc(T('{a} / {b} complètes', {a: ok, b: all}))}</b><span class="crp-bar"><i style="width:${all ? Math.round(ok / all * 100) : 0}%"></i></span></p>
                <ul class="crp-todo">${list.slice(0, 400).map(({it, miss}) => `<li><button type="button" class="table-link" data-ong-item="${it.id}" data-crp="open-item" data-id="${it.id}">${esc(it.title)}</button> <small class="muted">${esc(catNo(it))}</small> ${miss.map(m => CP.chip(T(m[1]), 'is-miss')).join('')}${CP.ro(st) ? '' : `<button type="button" class="button small secondary" data-crp="complete-open" data-id="${it.id}" data-k="${miss[0][0]}">✎ ${esc(T('Compléter'))}</button>`}</li>`).join('') || `<li>${esc(T('Toutes les fiches sont complètes.'))}</li>`}</ul>
                <p class="crp-needs"><span>${esc(T('Ce qui compte :'))}</span> ${NEEDS.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" data-crp-need="${k}" ${on.includes(k) ? 'checked' : ''}> ${esc(T(l))}</label>`).join(' ')}</p>`; };
        CP.dialog({eyebrow: T('CATALOGUE'), title: `✅ ${T('Fiches à compléter')}`, body: '<div class="crp-complete" data-crp-complete></div>', onOpen: dg => { const host = dg.querySelector('[data-crp-complete]'); paint(host);
            dg.addEventListener('change', e => { const c = e.target.closest('[data-crp-need]'); if (!c) return; writePref(p => { p.needs = [...dg.querySelectorAll('[data-crp-need]:checked')].map(x => x.dataset.crpNeed); }); paint(host); }); }});
    };
    CP.cmd['complete-open'] = async b => {
        const st = CP.curStore(); if (!st) return; b.closest('dialog')?.close();
        const C = await ART().open(st.pid, {item: Number(b.dataset.id), edit: true}); if (!C?.dlg) return;
        setTimeout(() => { const el = C.dlg.querySelector(`[data-fk="${CSS.escape(b.dataset.k)}"]`); el?.scrollIntoView({block: 'center'}); el?.querySelector('input,select,textarea,button')?.focus(); }, 120);
        const obs = new MutationObserver(() => { if (!C.dlg.isConnected) { obs.disconnect(); CP.refresh(); } }); obs.observe(document.body, {childList: true});
    };
    CP.cmd['open-item'] = b => { b.closest('dialog')?.close(); };

    /* ═════════ 🕸 12 L'arbre d'une œuvre (jusqu'à 3 niveaux : les liens des liens) ═════════ */
    const BEFORE = new Set(['etude', 'esquisse']), AFTER = new Set(['replique', 'variante', 'gravure']);
    const relLabel = r => (ART()?.ARTLISTS?.RELS || []).find(x => x[0] === r)?.[1] || r || '';
    CP.workTree = (st, it) => {
        const nodes = new Map([[`i${it.id}`, {key: `i${it.id}`, it, col: 0, rel: '', lvl: 0}]]), edges = [];
        let frontier = [nodes.get(`i${it.id}`)];
        for (let lvl = 1; lvl <= 3 && frontier.length; lvl++) {
            const next = [];
            frontier.forEach(nd => {
                if (!nd.it) return;
                const out = arr(nd.it.data?.related).map(r => ({ref: U().ref(r.w), rel: r.rel, inv: false}));
                const inn = (st.linksTo(nd.it.id, 'related') || []).map(l => ({ref: {iid: l.from}, rel: l.data?.rel || '', inv: true}));
                [...out, ...inn].forEach(({ref, rel, inv}) => {
                    if (!ref) return; const key = ref.iid ? `i${ref.iid}` : `t${fold(ref.txt)}`; if (nodes.has(key)) return;
                    let dir = BEFORE.has(rel) ? -1 : AFTER.has(rel) ? 1 : 0; if (inv) dir = -dir;
                    const w = ref.iid ? st.get(ref.iid) : null;
                    const n = {key, it: w, txt: ref.txt || ref.title || '', col: nd.col + (dir || (nd.col >= 0 ? 0 : 0)), side: !dir, rel: inv ? '' : rel, lvl};
                    if (!dir) n.col = nd.col; nodes.set(key, n); edges.push([nd.key, key, rel]); next.push(n);
                });
            });
            frontier = next;
        }
        return {nodes: [...nodes.values()], edges};
    };
    CP.treeSvg = (st, it) => {
        const {nodes, edges} = CP.workTree(st, it); if (nodes.length < 2) return '';
        const cols = [...new Set(nodes.map(n => n.col))].sort((a, b) => a - b), W = 190, H = 58, GX = 46, GY = 16;
        const rowOf = new Map(); const byCol = new Map(); nodes.forEach(n => { const l = byCol.get(n.col) || []; l.push(n); byCol.set(n.col, l); });
        const maxRows = Math.max(...[...byCol.values()].map(l => l.length));
        byCol.forEach(l => l.forEach((n, i) => rowOf.set(n.key, i + (maxRows - l.length) / 2)));
        const x = n => (cols.indexOf(n.col)) * (W + GX) + 10, y = n => rowOf.get(n.key) * (H + GY) + 10;
        const width = cols.length * (W + GX) - GX + 20, height = maxRows * (H + GY) - GY + 40, by = new Map(nodes.map(n => [n.key, n]));
        const lines = edges.map(([a, b, rel]) => { const A1 = by.get(a), B1 = by.get(b); const ax = x(A1) + (B1.col > A1.col ? W : B1.col < A1.col ? 0 : W / 2), ay = y(A1) + (B1.col === A1.col ? H : H / 2), bx = x(B1) + (B1.col > A1.col ? 0 : B1.col < A1.col ? W : W / 2), byy = y(B1) + (B1.col === A1.col ? 0 : H / 2);
            return `<path d="M${ax},${ay} C${(ax + bx) / 2},${ay} ${(ax + bx) / 2},${byy} ${bx},${byy}" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="${(ax + bx) / 2}" y="${(ay + byy) / 2 - 4}" font-size="10" text-anchor="middle" fill="currentColor">${esc(T(relLabel(rel)))}</text>`; }).join('');
        const boxes = nodes.map(n => { const t = n.it ? n.it.title : n.txt, sub = n.it ? [yearOf(n.it) || n.it.data?.date || '', catNo(n.it), n.key === `i${it.id}` ? T('cette œuvre') : ''].filter(Boolean).join(' · ') : T('connue sans fiche');
            return `<g transform="translate(${x(n)},${y(n)})" ${n.it ? `data-ong-item="${n.it.id}" class="crp-tnode"` : ''}><rect width="${W}" height="${H}" fill="${n.key === `i${it.id}` ? 'var(--accent-soft, #e7efff)' : 'var(--panel, #fff)'}" stroke="currentColor" stroke-width="${n.key === `i${it.id}` ? 3 : 1.6}" ${n.it ? '' : 'stroke-dasharray="5 4"'}/><text x="8" y="22" font-size="13" font-weight="700" fill="currentColor">${esc(String(t).slice(0, 26))}</text><text x="8" y="42" font-size="11" fill="currentColor">${esc(String(sub).slice(0, 34))}</text></g>`; }).join('');
        return `<svg class="crp-tree" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(T('L’arbre de l’œuvre'))}" xmlns="http://www.w3.org/2000/svg" style="color:var(--ink,#111)">${lines}${boxes}<text x="10" y="${height - 6}" font-size="11" fill="currentColor">← ${esc(T('avant'))} · ${esc(T('après'))} →</text></svg>`;
    };
    CP.cmd.tree = b => { const st = CP.curStore(), it = st?.get(Number(b.dataset.id)); if (!it) return; const svg = CP.treeSvg(st, it);
        CP.dialog({eyebrow: T('ŒUVRES LIÉES'), title: `🕸 ${T('L’arbre de « {t} »', {t: it.title})}`, body: svg ? `<div class="crp-scroll">${svg}</div><p class="muted">${esc(T('Cadre en pointillé : une œuvre connue sans fiche.'))}</p>${CP.layoutBtn('data-crp="tree-layout" data-id="' + it.id + '"')}` : A().empty(T('Aucune œuvre liée : section « Œuvres liées » de la fiche.'))}); };
    CP.cmd['tree-layout'] = b => { const st = CP.curStore(), it = st?.get(Number(b.dataset.id)); if (it) CP.toLayout(T('L’arbre de « {t} »', {t: it.title}), {svg: CP.treeSvg(st, it)}, b); };

    /* ═════════ 💶 15 Prix d'hier en euros (valeur nominale) ═════════ */
    const P7 = () => window.LCNDA_SUCC_P7;
    CP.inseeLink = () => P7()?.LINKS?.insee || 'https://www.insee.fr/fr/information/2417794';
    CP.priceEuro = (raw, year) => {
        const s = String(raw ?? '').trim(); if (!s) return null;
        const n = Number(s.replace(/[\s  ]/g, '').replace(',', '.').match(/\d+(?:\.\d+)?/)?.[0]); if (!Number.isFinite(n) || !n) return null;
        if (/€|eur/i.test(s) || Number(year) >= 2002) return {eur: n, nominal: true, src: s};
        const y = Number(year) || 0; if (!P7()?.francs || !y) return null;
        const yy = /\bAF\b|anciens? francs/i.test(s) ? Math.min(y, 1959) : /\bNF\b|nouveaux? francs/i.test(s) ? Math.max(y, 1960) : y;
        const r = P7().francs(n, yy); return r.ok ? {eur: r.eur, old: r.old, nominal: true, src: s} : null;
    };
    const eur = n => `${Number(n).toLocaleString('fr-FR', {maximumFractionDigits: n < 100 ? 2 : 0})} €`;
    CP.pricesHtml = it => {
        const rows = arr(it.data?.provenance).filter(s => s.price).map(s => { const y = Number(U().yearOf(s.date || '')) || 0, e = CP.priceEuro(s.price, y); return `<tr><td>${esc(y || s.date || '?')}</td><td>${esc(s.price)}</td><td>${e ? esc(eur(e.eur)) : '—'}</td></tr>`; });
        if (!rows.length) return '';
        return `<div class="crp-prices"><table class="crp-t"><thead><tr><th>${esc(T('Année'))}</th><th>${esc(T('Prix'))}</th><th>${esc(T('Valeur nominale en euros'))}</th></tr></thead><tbody>${rows.join('')}</tbody></table>
            <p class="muted crp-small">${esc(T('Indicatif : valeur nominale (100 AF = 1 NF, 6,55957 F = 1 €), le même calcul que 💱 des successions. Le pouvoir d’achat d’aujourd’hui :'))} <a href="${esc(CP.inseeLink())}" target="_blank" rel="noopener noreferrer">↗ ${esc(T('Insee : convertisseur franc-euro (érosion monétaire)'))}</a></p></div>`;
    };

    /* ═════════ ⚖️ 8 Domaine public (indicatif) ═════════ */
    const LEGI = 'https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006069414/';
    const PEOPLE = new Map();
    CP.peopleInfo = async ids => { const need = [...new Set(ids.map(Number).filter(n => n > 0 && !PEOPLE.has(n)))]; if (need.length) { try { (await get('people', {ids: need.join(',')})).people.forEach(p => PEOPLE.set(p.id, p)); } catch (_) {} } return ids.map(i => PEOPLE.get(Number(i))).filter(Boolean); };
    const coauthors = it => arr(it.data?.coauthors).map(p => U().person(p)).filter(p => p?.pid).map(p => p.pid);
    /** {free: année du 1er janvier, case, check} ; null si la date de mort n'est pas connue */
    CP.publicDomain = (st, it, artist) => {
        const aDeath = Number(artist?.death ?? st.person?.death?.year) || 0;
        const co = coauthors(it).map(id => PEOPLE.get(id)).filter(Boolean);
        if (co.length) { const ds = [aDeath, ...co.map(p => Number(p.death) || 0)]; if (ds.some(d => !d) || co.some(p => p.living)) return {free: 0, case: T('Œuvre de collaboration : 70 ans après la mort du dernier auteur'), check: true, unknown: true};
            return {free: Math.max(...ds) + 71, case: T('Œuvre de collaboration : 70 ans après la mort du dernier auteur'), check: false}; }
        if (!aDeath) return null;
        if (artist?.mpf) return {free: aDeath + 71 + 30, case: T('« Mort pour la France » : + 30 ans ; prorogations de guerre à vérifier'), check: true};
        return {free: aDeath + 71, case: T('70 ans après la mort de l’auteur'), check: false};
    };
    const freeText = r => (r.unknown ? T('date de mort d’un auteur inconnue') : `${T('1ᵉʳ janv. {y}', {y: r.free})}${r.check ? ` ? ${T('à vérifier')}` : ''}`);
    CP.domainNote = () => `<p class="muted crp-small">${esc(T('Indicatif. Code de la propriété intellectuelle, art. L123-1 (70 ans), L123-2 (collaboration), L123-10 (mort pour la France, à vérifier).'))} <a href="${LEGI}" target="_blank" rel="noopener noreferrer">↗ Légifrance</a></p>`;
    CP.domainLine = async (ws, st) => {
        if (!st || st._filter || !works(st).length || ws.querySelector('[data-crp-dp]')) return;
        const [ar] = await CP.peopleInfo([st.pid]); await CP.peopleInfo(works(st).flatMap(coauthors));
        const r = CP.publicDomain(st, {data: {}}, ar); if (!r) return;
        const now = new Date().getFullYear(), free = r.free && r.free <= now && !r.check;
        const host = ws.querySelector('.ong-wsrow'); if (!host || ws.querySelector('[data-crp-dp]')) return;
        host.insertAdjacentHTML('beforebegin', `<p class="crp-dp" data-crp-dp><button type="button" class="link-button" data-crp="domain">⚖️ ${esc(T('Domaine public'))}</button> : ${esc(free ? T('ses œuvres seules sont libres depuis le {d}.', {d: T('1ᵉʳ janv. {y}', {y: r.free})}) : T('ses œuvres seules seront libres le {d}.', {d: freeText(r)}))} <small class="muted">${esc(T('indicatif'))}</small></p>`);
    };
    CP.cmd.domain = async () => {
        const st = CP.curStore(); if (!st) return; const [ar] = await CP.peopleInfo([st.pid]); await CP.peopleInfo(works(st).flatMap(coauthors));
        const now = new Date().getFullYear();
        const base = CP.publicDomain(st, {data: {}}, ar);
        const rows = [base ? `<tr><td>${esc(st.name)}${ar?.death ? `, †${ar.death}` : ''}${ar?.mpf ? ` · ${esc(T('« mort pour la France »'))}` : ''}</td><td>${esc(base.case)}</td><td>${esc(freeText(base))}</td></tr>` : '',
            ...works(st).filter(it => coauthors(it).length).map(it => { const r = CP.publicDomain(st, it, ar); const names = coauthors(it).map(id => PEOPLE.get(id)).filter(Boolean).map(p => p.hidden ? T('une personne') : `${p.name}${p.death ? ` †${p.death}` : ''}`).join(', ');
                return `<tr><td>« ${esc(it.title)} », ${esc(T('avec {n}', {n: names}))}</td><td>${esc(r?.case || '')}</td><td>${esc(r ? freeText(r) : '?')}</td></tr>`; })].join('');
        const prot = base ? works(st).filter(it => { const r = CP.publicDomain(st, it, ar); return r && (r.unknown || r.free > now); }).length : 0;
        CP.dialog({eyebrow: T('DROITS'), title: `⚖️ ${T('Quand l’œuvre entre dans le domaine public')}`, body: rows ? `<div class="crp-scroll"><table class="crp-t"><thead><tr><th>${esc(T('Œuvre'))}</th><th>${esc(T('Cas'))}</th><th>${esc(T('Libre le'))}</th></tr></thead><tbody>${rows}</tbody></table></div>
            <p>${esc(T('Encore protégées aujourd’hui : {n}.', {n: plural(prot, T('œuvre'))}))}</p>${CP.domainNote()}` : A().empty(T('Il faut la date de mort de l’artiste (fiche de la personne) pour calculer.'))});
    };

    /* ═════════ 🏷 20 Thèmes et sujets ═════════ */
    CP.THEMES = ['Portrait', 'Autoportrait', 'Figure féminine', 'Figure masculine', 'Enfant', 'Paysage', 'Marine', 'Nature morte', 'Scène de genre', 'Nu', 'Animal', 'Architecture', 'Ville', 'Intérieur', 'Fleurs', 'Histoire'];
    const themesOf = it => arr(it.data?.themes).map(String).filter(Boolean);
    CP.themeGroups = (list, sorter) => {
        const m = new Map(); list.forEach(it => { const th = themesOf(it); (th.length ? th : ['']).forEach(k => { if (!m.has(k)) m.set(k, []); m.get(k).push(it); }); });
        return [...m.keys()].sort((a, b) => (a === '') - (b === '') || m.get(b).length - m.get(a).length || a.localeCompare(b, 'fr')).map(k => ({key: k, label: k ? T(k) : T('Sans thème'), items: m.get(k).sort(sorter)}));
    };
    const themeEdit = (f, v) => { const sel = arr(v).map(String), mine = sel.filter(x => !CP.THEMES.includes(x));
        return `<div class="crp-themes-edit" data-crp-themes>${[...CP.THEMES, ...mine].map(t => `<label class="crp-tchip"><input type="checkbox" value="${esc(t)}" ${sel.includes(t) ? 'checked' : ''}> ${esc(T(t))}</label>`).join('')}<input class="ar-in crp-tnew" data-crp-tnew placeholder="${esc(T('＋ Un thème à moi'))}" aria-label="${esc(T('＋ Un thème à moi'))}"></div>`; };
    const themeGet = el => { const l = [...el.querySelectorAll('[data-crp-themes] input[type=checkbox]:checked')].map(i => i.value); const n = el.querySelector('[data-crp-tnew]')?.value.trim(); if (n) n.split(/\s*[,;]\s*/).filter(Boolean).forEach(x => { if (!l.includes(x)) l.push(x.slice(0, 40)); }); return l.slice(0, 30); };
    const defineThemes = () => {
        const R = ART(); if (!R?.ft || R.ft.themes) return;
        R.ft.themes = {label: 'Thèmes', badge: '🏷', wide: true, edit: themeEdit, get: themeGet, read: (f, v) => arr(v).map(t => CP.chip(T(t), 'is-theme')).join(' '), text: (f, v) => arr(v).map(t => T(t)).join(', '), empty: v => !arr(v).length};
        const w = R.defs.work; if (!w) return;
        const main = w.groups.find(g => g.key === 'main');
        if (main && !main.fields.some(f => f.key === 'themes')) main.fields.push({key: 'themes', label: 'Thèmes', type: 'themes', star: true},
            {key: 'sitters', label: 'Personnes représentées', type: 'people', star: true, addLabel: 'Une personne', roleWord: 'modèle'},
            {key: 'coauthors', label: 'Co-auteurs', type: 'people', star: false, addLabel: 'Un co-auteur', roleWord: 'co-auteur'});
        const up = w.upgrade; w.upgrade = d => { up?.(d); if (!arr(d.themes).length && typeof d.subject === 'string' && d.subject.trim()) d.themes = [d.subject.trim().slice(0, 40)]; };
        const ph = w.groups.find(g => g.key === 'photos')?.fields?.[0];
        if (ph && Array.isArray(ph.labels)) [['rx', 'Rayons X'], ['ir', 'Infrarouge']].forEach(l => { if (!ph.labels.some(x => x[0] === l[0])) ph.labels.splice(ph.labels.length - 1, 0, l); });
        const f0 = w.filters; if (f0 && !f0._crp) { w.filters = st => [...f0(st), {id: 'crp_dp', label: 'Encore protégée (droit d’auteur)', group: 'Autres', type: 'check', test: (it, v, s) => { if (!v) return true; const r = CP.publicDomain(s || st, it, PEOPLE.get(Number((s || st).pid))); return !!r && (r.unknown || r.free > new Date().getFullYear()); }},
            {id: 'crp_loan', label: 'En prêt', group: 'Autres', type: 'check', test: (it, v) => !v || arr(it.data?.loans).some(l => !['back', 'checked'].includes(l.step))}]; w.filters._crp = true; }
        // le « Sujet » des autres sortes d'œuvres (dessin, fresque, vitrail…) devient le premier thème
        Object.values(R.defs).forEach(d => { if (d.key === 'work' || d._crpTheme || !d.groups?.some(g => g.fields?.some(f => f.key === 'subject'))) return; d._crpTheme = true; const u = d.upgrade; d.upgrade = x => { u?.(x); if (!arr(x.themes).length && typeof x.subject === 'string' && x.subject.trim()) x.themes = [x.subject.trim().slice(0, 40)]; }; });
    };

    /* ═════════ 🎨 9 La palette (photos « Face » seulement, calcul local) ═════════ */
    const PAL = new Map();
    CP.facePhoto = it => { const l = ART()?.normPhotos ? ART().normPhotos(it?.data?.photos) : arr(it?.data?.photos); return l.find(p => p.k === 'face' && (p.f || p.u)) || l.find(p => !p.k && (p.f || p.u)) || null; };
    CP.palette = it => new Promise(res => {
        const ph = CP.facePhoto(it), src = ph && U()?.photoSrc(ph); if (!src || /^https?:/i.test(src) || !window.LCNDA_EPV_CORE?.dominantColors) return res([]);
        if (PAL.has(src)) return res(PAL.get(src));
        const img = new Image(); img.onload = () => { try { const w = 72, h = Math.max(1, Math.round(72 * img.naturalHeight / Math.max(1, img.naturalWidth))), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, w, h);
            const cols = window.LCNDA_EPV_CORE.dominantColors(g.getImageData(0, 0, w, h).data, w, h, null, 5); PAL.set(src, cols); res(cols); } catch (_) { res([]); } };
        img.onerror = () => res([]); img.src = src;
    });
    CP.swatches = cols => cols.map(c => `<span class="crp-sw" style="background:${esc(c.hex)}" title="${esc(`${T(c.name)} · ${Math.round(c.share * 100)} %`)}"></span>`).join('');
    CP.periodPalette = async (st, onProgress) => {
        const per = ong()?.periods?.(st.pid) || [], ws = works(st).filter(w => CP.facePhoto(w));
        const groups = per.length ? per.map(p => ({name: p.name, from: p.from, to: p.to, items: ws.filter(w => { const y = yearOf(w); return y && (!p.from || y >= p.from) && (!p.to || y <= p.to); })}))
            : [...new Set(ws.map(w => (yearOf(w) ? Math.floor(yearOf(w) / 10) * 10 : 0)).filter(Boolean))].sort().map(d => ({name: T('Années {d}', {d}), from: d, to: d + 9, items: ws.filter(w => Math.floor(yearOf(w) / 10) * 10 === d)}));
        for (const g of groups) { const m = new Map(); for (const w of g.items.slice(0, 80)) { (await CP.palette(w)).forEach(c => { const k = c.name; const o = m.get(k) || {name: k, hex: c.hex, share: 0, works: []}; o.share += c.share; o.works.push(w.id); m.set(k, o); }); onProgress?.(); } g.colors = [...m.values()].sort((a, b) => b.share - a.share).slice(0, 6); }
        return groups.filter(g => g.items.length);
    };
    CP.statsExtra = st => {
        if (!st || !works(st).length) return '';
        const R = st._filter ? null : CP.numbers(st, NOTES.get(st.pid)), inc = CP.incomplete(st).length;
        const alert = R && (R.gaps.length || R.dups.length) ? `<p class="crp-alert">🔢 ${esc(T('{g} et {d} dans la suite des numéros.', {g: plural(R.gaps.length, T('trou')), d: plural(R.dups.length, T('doublon'))}))} <button type="button" class="link-button" data-crp="numbers">${esc(T('les voir'))}</button></p>` : '';
        const dec = new Map(), tops = new Map(); works(st).forEach(w => { const y = yearOf(w); if (!y) return; const d = Math.floor(y / 10) * 10; themesOf(w).forEach(t => { tops.set(t, (tops.get(t) || 0) + 1); const m = dec.get(d) || new Map(); m.set(t, (m.get(t) || 0) + 1); dec.set(d, m); }); });
        const top = [...tops.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]), pal = ['#0066cc', '#cc4700', '#2f8f5b', '#7a47db', '#b8860b'];
        const decs = [...dec.keys()].sort((a, b) => a - b), mx = Math.max(1, ...decs.map(d => top.reduce((a, t) => a + (dec.get(d).get(t) || 0), 0)));
        const subj = top.length ? `<section class="card ong-sec"><h3>🏷 ${esc(T('Sujets par décennie'))}</h3><div class="crp-stack">${decs.map(d => `<div class="crp-scol"><div class="crp-sbar">${top.map((t, i) => { const n = dec.get(d).get(t) || 0; return n ? `<i style="height:${n / mx * 100}%;background:${pal[i]}" title="${esc(`${T(t)} · ${n}`)}"></i>` : ''; }).join('')}</div><small>${d}</small></div>`).join('')}</div><p class="crp-legend">${top.map((t, i) => `<span><i style="background:${pal[i]}"></i>${esc(T(t))}</span>`).join('')}</p></section>` : '';
        const sales = works(st).flatMap(w => arr(w.data?.provenance).filter(s => s.price).map(s => ({w, s, e: CP.priceEuro(s.price, Number(U().yearOf(s.date || '')) || 0)}))).filter(x => x.e);
        const money = sales.length ? `<section class="card ong-sec"><h3>💶 ${esc(T('Prix d’hier en euros'))}</h3><ul class="ong-sales">${sales.slice(0, 12).map(x => `<li><button type="button" class="table-link" data-ong-item="${x.w.id}">${esc(x.w.title)}</button> <small class="muted">${esc([x.s.date, x.s.price, `≈ ${eur(x.e.eur)}`].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul><p class="muted crp-small">${esc(T('Valeur nominale, indicative.'))} <a href="${esc(CP.inseeLink())}" target="_blank" rel="noopener noreferrer">↗ ${esc(T('Insee : convertisseur franc-euro (érosion monétaire)'))}</a></p></section>` : '';
        const palette = `<section class="card ong-sec"><h3>🎨 ${esc(T('La palette de l’artiste'))}</h3><div data-crp-palette>${CP.layoutBtn('hidden')}<button type="button" class="button small secondary" data-crp="palette">${esc(T('Calculer la palette (sur l’ordinateur)'))}</button></div><p class="muted crp-small">${esc(T('Couleurs calculées sur l’ordinateur, à partir de la photo « Face » : la couleur dépend de la photo.'))}</p></section>`;
        const compl = `<section class="card ong-sec"><h3>✅ ${esc(T('Fiches à compléter'))}</h3><p>${esc(T('{a} / {b} complètes', {a: works(st).length - inc, b: works(st).length}))} <button type="button" class="link-button" data-crp="complete">${esc(T('voir la liste'))}</button></p></section>`;
        if (!st._filter && !NOTES.has(st.pid)) CP.notes(st.pid).then(() => { if (A()?.state?.module === 'catalogue' && document.querySelector('[data-ong-stats]')) ong()?.render?.(); });
        return `${alert}${subj}${money}${palette}${compl}`;
    };
    CP.cmd.palette = async b => {
        const st = CP.curStore(); if (!st) return; const host = b.closest('[data-crp-palette]'); b.disabled = true; b.textContent = T('Calcul…');
        const gs = await CP.periodPalette(CP.filterStore(st) || st);
        if (!host?.isConnected) return;
        host.innerHTML = gs.length ? `<div class="crp-palgrid">${gs.map(g => `<div class="crp-pal"><b>${esc(g.name)}</b><small>${esc(plural(g.items.length, T('image')))}</small><div class="crp-pal-sw">${g.colors.map(c => `<button type="button" class="crp-sw is-big" style="background:${esc(c.hex)}" data-crp="palette-works" data-ids="${c.works.join(',')}" title="${esc(T(c.name))}" aria-label="${esc(T(c.name))}"></button>`).join('')}</div><small>${esc(g.colors.slice(0, 3).map(c => T(c.name)).join(', '))}</small></div>`).join('')}</div>${CP.layoutBtn('data-crp="palette-layout"')}`
            : A().empty(T('Aucune photo « Face » à analyser.'));
        host._gs = gs;
    };
    CP.cmd['palette-works'] = b => { const st = CP.curStore(); const ids = b.dataset.ids.split(',').map(Number); const S = CP.filterStore(st) || st;
        CP.dialog({eyebrow: T('PALETTE'), title: `🎨 ${T('Les œuvres où « {c} » domine', {c: b.title})}`, body: `<ul class="crp-todo">${ids.map(i => S.get(i)).filter(Boolean).map(w => `<li><button type="button" class="table-link" data-ong-item="${w.id}" data-crp="open-item">${esc(w.title)}</button> <small class="muted">${esc(CP.label(w))}</small></li>`).join('')}</ul>`}); };
    CP.cmd['palette-layout'] = b => { const gs = b.closest('[data-crp-palette]')?._gs || []; let y = 10; const rows = gs.map(g => { const r = `<text x="10" y="${y + 18}" font-size="14" font-weight="700">${esc(g.name)}</text>${g.colors.map((c, i) => `<rect x="${200 + i * 52}" y="${y}" width="46" height="28" fill="${esc(c.hex)}" stroke="#111"/>`).join('')}`; y += 40; return r; }).join('');
        CP.toLayout(T('La palette de l’artiste'), {svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 ${y + 10}" width="520" height="${y + 10}">${rows}</svg>`}, b); };

    /* ═════════ 👥 13 Le réseau de l'artiste (un cercle) ═════════ */
    CP.network = async st => {
        const prof = st.items.find(i => i.kind === 'profile') || {data: {}}, d = prof.data || {}, M = new Map();
        const add = (key, name, cat, icon, role, pid = 0, n = 0) => { const o = M.get(key) || {key, name, cat, icon, role, pid, n: 0}; o.n += n; M.set(key, o); };
        arr(d.training).forEach(t => { const p = U().person(t.master); if (p) add(p.pid ? `p${p.pid}` : `n${p.txt}`, p.title || p.txt || st.personTitle(p.pid), 'formation', '🎓', T('maître'), p.pid || 0); else if (t.school) add(`s${t.school}`, t.school, 'formation', '🎓', T('école'), 0); });
        [['galleries', '🖼', 'galerie'], ['agents', '💼', 'agent'], ['publishers', '📚', 'éditeur'], ['labels', '💿', 'label']].forEach(([k, ic, r]) => arr(d[k]).forEach(x => { const ref = U().ref(x.org || x); if (ref) add(`o${ref.iid || ref.txt}`, ref.title || ref.txt || (ref.iid && st.get(ref.iid)?.title) || '', 'marche', ic, T(r)); }));
        works(st).forEach(w => {
            const seen = new Set(); const one = (v, cat, icon, role) => { const p = U().person(v); if (!p) return; const k = p.pid ? `p${p.pid}` : `n${p.txt}`; if (seen.has(k + role)) return; seen.add(k + role); add(k, p.title || p.txt || st.personTitle(p.pid), cat, icon, role, p.pid || 0, 1); };
            arr(w.data?.provenance).forEach(s => one(s.owner, 'marche', '💼', T('collectionneur'))); one(w.data?.owner, 'marche', '💼', T('collectionneur'));
            arr(w.data?.sitters).forEach(s => one(s, 'proches', '🎨', T('modèle'))); one(w.data?.dedicatee, 'proches', '💌', T('dédicataire'));
            if (w.data?.holder && /mus[ée]e/i.test(w.data.holder)) { add(`h${fold(w.data.holder)}`, w.data.holder, 'marche', '🏛', T('musée'), 0, 1); }
        });
        try { (await get('artist', {person_id: st.pid})).students.forEach(s => add(`p${s.id}`, s.name, 'formation', '🧑‍🎨', T('élève'), s.id, 0)); } catch (_) {}
        return [...M.values()].filter(x => x.name && x.pid !== st.pid);
    };
    CP.networkSvg = (st, list, cat = 'all') => {
        const l = list.filter(x => cat === 'all' || x.cat === cat).slice(0, 24); if (!l.length) return '';
        const W = 760, H = 520, cx = W / 2, cy = H / 2, R = 200, mx = Math.max(1, ...l.map(x => x.n));
        const nodes = l.map((x, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / l.length, x1 = cx + Math.cos(a) * R, y1 = cy + Math.sin(a) * R * 0.86;
            return `<line x1="${cx}" y1="${cy}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="currentColor" stroke-width="${(1.2 + x.n / mx * 6).toFixed(1)}"/><g ${x.pid ? `data-crp="filter-person" data-id="${x.pid}" data-name="${esc(x.name)}" class="crp-nnode" role="button" tabindex="0"` : ''} transform="translate(${x1.toFixed(1)},${y1.toFixed(1)})"><rect x="-82" y="-22" width="164" height="44" fill="var(--panel,#fff)" stroke="currentColor" stroke-width="1.6"/><text text-anchor="middle" y="-5" font-size="11" fill="currentColor">${esc(x.icon)} ${esc(x.role)}</text><text text-anchor="middle" y="12" font-size="12" font-weight="700" fill="currentColor">${esc(String(x.name).slice(0, 22))}${x.n ? ` · ${x.n}` : ''}</text></g>`; }).join('');
        return `<svg class="crp-net" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(T('Le réseau de l’artiste'))}" style="color:var(--ink,#111)">${nodes}<g transform="translate(${cx},${cy})"><rect x="-90" y="-24" width="180" height="48" fill="var(--accent,#055dff)" stroke="currentColor" stroke-width="2"/><text text-anchor="middle" y="5" font-size="14" font-weight="700" fill="#fff">${esc(st.name.slice(0, 24))}</text></g></svg>`;
    };
    const NETCATS = [['all', 'Tous'], ['formation', 'Formation'], ['marche', 'Marché'], ['proches', 'Proches']];
    CP.networkHtml = (st, list, cat = 'all') => { const svg = CP.networkSvg(st, list, cat);
        return `<div class="crp-netbox" data-crp-netbox><div class="segmented crp-seg">${NETCATS.map(([k, l]) => `<button type="button" class="${k === cat ? 'is-active' : ''}" data-crp="net-cat" data-cat="${k}">${esc(T(l))}</button>`).join('')}</div>
            ${svg ? `<div class="crp-scroll">${svg}</div>` : A().empty(T('Personne autour pour l’instant : formation, galeries, propriétaires de la provenance, modèles…'))}
            <p class="muted crp-small">${esc(T('Trait épais = beaucoup d’œuvres en commun. Un clic sur une personne : « 👤 Seulement cette personne ».'))}</p>${svg ? CP.layoutBtn('data-crp="net-layout"') : ''}</div>`; };
    CP.cmd.network = async () => { const st = CP.curStore(); if (!st) return; const list = await CP.network(st);
        CP.dialog({eyebrow: T('PAGE DE L’ARTISTE'), title: `👥 ${T('Le réseau de {nm}', {nm: st.name})}`, body: CP.networkHtml(st, list), onOpen: dg => { dg._crpNet = {st, list, cat: 'all'}; }}); };
    CP.cmd['net-cat'] = b => { const box = b.closest('[data-crp-netbox]'), host = b.closest('dialog, .ar-sec, [data-crp-netsec]'); const N = host?._crpNet; if (!N || !box) return; N.cat = b.dataset.cat; box.outerHTML = CP.networkHtml(N.st, N.list, N.cat); };
    CP.cmd['net-layout'] = b => { const N = b.closest('dialog, .ar-sec, [data-crp-netsec]')?._crpNet; if (N) CP.toLayout(T('Le réseau de {nm}', {nm: N.st.name}), {svg: CP.networkSvg(N.st, N.list, N.cat)}, b); };

    /* ═════════ La fiche d'une œuvre : la boîte « en plus » (onglet et fenêtre du catalogue) ═════════ */
    CP.itemMore = (st, it) => it?.kind !== 'work' ? [] : [
        `<button type="button" data-crp="tree" data-id="${it.id}">🕸 ${esc(T('L’arbre de l’œuvre'))}</button>`,
        ...(CP.itemMoreB?.(st, it) || [])];
    CP.homeMore = st => {
        if (!st || !works(st).length) return [];
        const own = !st._filter;
        return [own ? `<button type="button" data-crp="numbers">🔢 ${esc(T('Numéros manquants'))}</button>` : '', `<button type="button" data-crp="complete">✅ ${esc(T('Fiches à compléter'))}</button>`,
            own ? `<button type="button" data-crp="network">👥 ${esc(T('Le réseau de l’artiste'))}</button>` : '', own ? `<button type="button" data-crp="domain">⚖️ ${esc(T('Domaine public'))}</button>` : '', ...(CP.homeMoreB?.(st) || [])].filter(Boolean);
    };
    CP.itemPanel = (st, it) => {
        if (it?.kind !== 'work') return '';
        const tree = CP.treeSvg(st, it), nRel = CP.workTree(st, it).nodes.length - 1, prices = CP.pricesHtml(it), th = themesOf(it);
        const parts = [
            tree ? `<details class="crp-sec" ${nRel >= 3 ? 'open' : ''}><summary>🕸 ${esc(T('L’arbre de l’œuvre'))} <small class="muted">${esc(plural(nRel, T('œuvre liée'), T('œuvres liées')))}</small></summary><div class="crp-scroll">${tree}</div>${CP.layoutBtn(`data-crp="tree-layout" data-id="${it.id}"`)}</details>` : '',
            prices ? `<details class="crp-sec" open><summary>💶 ${esc(T('Prix d’hier en euros'))}</summary>${prices}</details>` : '',
            `<div class="crp-sec crp-line" data-crp-dpline="${it.id}"></div>`,
            `<div class="crp-sec crp-line" data-crp-pal="${it.id}"></div>`,
            ...(CP.itemPanelB?.(st, it) || [])];
        return `<section class="card ong-sec crp-panel" data-crp-panel="${it.id}"><h3>🎨 ${esc(T('En plus'))}${th.length ? ` <span class="crp-themes">${th.map(t => CP.chip(T(t), 'is-theme')).join('')}</span>` : ''}</h3>${parts.filter(Boolean).join('')}</section>`;
    };
    CP.fillPanel = async (host, st, it) => {
        const dp = host.querySelector(`[data-crp-dpline="${it.id}"]`);
        if (dp) { const [ar] = await CP.peopleInfo([it.person_id || st.pid]); await CP.peopleInfo(coauthors(it)); const r = CP.publicDomain(st, it, ar);
            dp.innerHTML = r ? `⚖️ ${esc(T('Domaine public'))} : <b>${esc(freeText(r))}</b> <small class="muted">(${esc(r.case)} ; ${esc(T('indicatif'))}) <a href="${LEGI}" target="_blank" rel="noopener noreferrer">↗ Légifrance</a></small>` : ''; }
        const pal = host.querySelector(`[data-crp-pal="${it.id}"]`);
        if (pal) { const cols = await CP.palette(it); pal.innerHTML = cols.length ? `🎨 ${esc(T('Ses couleurs'))} : ${CP.swatches(cols)} <small class="muted">${esc(cols.slice(0, 3).map(c => T(c.name)).join(', '))} · ${esc(T('d’après la photo « Face »'))}</small>` : ''; }
        CP.fillPanelB?.(host, st, it);
    };
    CP.afterItem = (ws, st, it) => {
        if (it?.kind !== 'work') return;
        const sec = ws.querySelector('.ong-catpage'); if (!sec || sec.querySelector('[data-crp-panel]')) return;
        sec.insertAdjacentHTML('beforeend', CP.itemPanel(st, it));
        CP.fillPanel(sec, st, it);
    };

    /* ═════════ les clics ═════════ */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-crp]'); if (!b) return;
        const fn = CP.cmd[b.dataset.crp]; if (!fn) return;
        if (b.dataset.crp === 'open-item') { setTimeout(() => b.closest('dialog')?.close(), 0); return; }
        e.preventDefault(); e.stopPropagation();
        Promise.resolve(fn(b, e)).catch(er => { if (er?.message) toast(er.message, 'error'); });
    }, true);
    document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-crp]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', {bubbles: true})); } });
    // un lien de fiche dans une de nos fenêtres : l'onglet l'ouvre (data-ong-item), on ferme la fenêtre
    document.addEventListener('click', e => { const b = e.target.closest?.('dialog [data-ong-item]'); if (!b || !b.closest('.h-modal')) return; const id = Number(b.dataset.ongItem); if (!id || A()?.state?.module !== 'catalogue') return; e.preventDefault(); b.closest('dialog').close(); ong()?.select?.({id}); });

    /* ═════════ branchements : la fenêtre du catalogue, la page de l'artiste ═════════ */
    const hook = () => {
        const R = ART(); if (!R?.define || R._crp) return !!R?._crp;
        R._crp = true; defineThemes();
        R.after.push((C, body, it) => {
            if (it?.kind !== 'work' || body.querySelector('[data-crp-panel]')) return;
            const main = body.querySelector('.ar-main') || body; main.insertAdjacentHTML('beforeend', CP.itemPanel(C.store, it)); CP.fillPanel(main, C.store, it);
            const row = main.querySelector('[data-crp-panel] h3'); if (row) row.insertAdjacentHTML('afterend', `<div class="crp-tools">${CP.itemMore(C.store, it).join('')}</div>`);
        });
        R.pageSections.crp_network = {icon: '👥', label: 'Réseau', w: 'ligne', render: C => {
            setTimeout(async () => { const host = C.dlg?.querySelector('[data-crp-netsec]'); if (!host) return; const list = await CP.network(C.store); host._crpNet = {st: C.store, list, cat: 'all'}; host.innerHTML = CP.networkHtml(C.store, list); }, 0);
            return {body: `<div data-crp-netsec>${UI().skeleton ? UI().skeleton(2) : ''}</div>`, count: ''}; }};
        R.pageSections.crp_droits = {icon: '⚖️', label: 'Domaine public', w: '½', render: C => {
            setTimeout(async () => { const host = C.dlg?.querySelector('[data-crp-dpsec]'); if (!host) return; const [ar] = await CP.peopleInfo([C.store.pid]); const r = CP.publicDomain(C.store, {data: {}}, ar);
                host.innerHTML = r ? `<p><b>${esc(freeText(r))}</b> · ${esc(r.case)}</p>${CP.domainNote()}` : `<p class="muted">${esc(T('Il faut la date de mort de l’artiste (fiche de la personne) pour calculer.'))}</p>`; }, 0);
            return {body: '<div data-crp-dpsec></div>', count: ''}; }};
        return true;
    };
    const boot = () => { wrapBlocks(); if (!hook()) setTimeout(boot, 300); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0)); else setTimeout(boot, 0);
    addEventListener('load', () => setTimeout(() => { wrapBlocks(); hook(); }, 0), {once: true});
})();
