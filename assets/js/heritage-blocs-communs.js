/* LCNDA — 🧱 La bibliothèque commune des blocs riches : les mêmes sortes de blocs pour plusieurs pages « hôtes ».
 *  Hôtes : « enquete » (la page d'une enquête, heritage-enquete-perso.js : les « cadres à toi », rangés dans perso.custom,
 *          vérifiés par lib/enquetes_plus.php) et « fiche » (09 Fiches, heritage-fiches.js : un bloc de type « kit »,
 *          rangé dans la fiche, vérifié par lib/topic_sheets.php avec les mêmes règles).
 *  Chaque sorte dit pour quels hôtes elle va (HOSTS) ; quand l'hôte a déjà la sienne, on ne la refait pas : dans une fiche,
 *  la Frise, la Galerie et les Liens sont les blocs « Frise de dates », « Images et documents » et « Liens » des Fiches,
 *  et le Diagramme est le bloc « Diagramme » des Fiches (aussi dans l'enquête : « Comme dans les fiches »).
 *  L'hôte prête un petit adaptateur H : {host, getC(ref), saveC(ref, mut, msg, opts) (↶ Annuler, jamais de question avant),
 *  dialog, fail, toast, linkHtml, cleanUrl, rich, pinsMap, invId / sheetId, oldBody, oldReport}. Le corps d'un bloc vit dans un
 *  élément [data-enq-cbody="réf"] ; en consultation tout est en lecture seule ; le rapport / l'impression prend body(c, {plain}).
 *  Cette partie-ci : 📋 Tableau (colonnes typées : texte, nombre, date, case à cocher, choix dans une liste, personne de la base,
 *  lien ; lignes à ajouter / retirer / monter / descendre ; tri ; total des nombres) · 🗓 Frise (dates écrites comme dans un acte :
 *  « 7 mai 1925 », « an II », UI.readDate) · 🖼 Galerie (openMediaPicker, légendes, visionneuse) · 🔗 Liens (personnes, lieux,
 *  sources, documents de la base, liens web « ↗ Nom du site » sans utm_*…) · 🧾 Fiche à champs · 📈 Compteur / objectif ·
 *  ❓ Questions-réponses (ouverte / résolue) · 🧱 Bloc composé (plusieurs parties dans un seul cadre ; adresse « c_… / p_… »).
 *  La suite (carte, recherche enregistrée, extrait d'acte, grille des sources…) : heritage-blocs-communs2.js, branchée par add().
 *  Lots 3 et 4 (candidats, paroisses voisines, dépouillement, preuve, fichiers joints, bloc privé, carte mentale, sommaire…) :
 *  heritage-blocs-communs3.js et heritage-blocs-communs4.js (add({… NOPART}) : ces sortes-là jamais dans un bloc composé).
 *  Lots 5 et 6 (temps qu'il faisait, ciel, carte ancienne, Sosa, quiz, vote, métier, prénoms, onglets, bandeau…) : heritage-blocs-communs5.js
 *  et heritage-blocs-communs6.js (add({… GROUPS, ENQ_SECTIONS, WIDE, TOP}) : des rubriques en plus, pleine largeur, posé en haut).
 * API : window.LCNDA_EXT.blocsCommuns (= enqCadresPlus) = {KINDS, HOSTS, LIB, libFor(host), fits(kind, host), kindOf(kind, host),
 *       fresh, skeleton, body, report, bind, prep, reportCss, add}. Essais : tests/test-enquete-perso.js, tests/test-fiches-blocs-communs.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const P = () => window.LCNDA_PICKER || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const num = v => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
    const isNum = v => String(v ?? '').trim() !== '' && /\d/.test(String(v));
    const fmtNum = n => (Math.round(n * 100) / 100).toLocaleString(document.documentElement.lang || 'fr-FR', {maximumFractionDigits: 2});
    const kioskOn = () => document.body.classList.contains('is-kiosk');

    // clé, icône, nom, aide (bibliothèque « Tes propres cadres »)
    const KINDS = {table: ['📋', 'Tableau'], timeline: ['🗓', 'Frise'], gallery: ['🖼', 'Galerie'], links: ['🔗', 'Liens'], fields: ['🧾', 'Fiche à champs'], counter: ['📈', 'Compteur / objectif'], qa: ['❓', 'Questions-réponses'], compose: ['🧱', 'Bloc composé']};
    const LIB = [
        ['table', 'Des colonnes à toi (texte, nombre, date, case, choix, personne, lien), un tri et un total'],
        ['timeline', 'Des événements datés comme dans un acte, sur une petite frise'],
        ['gallery', 'Des images de la base, avec une légende'],
        ['links', 'Personnes, lieux, sources, documents de la base et liens web'],
        ['fields', 'Des champs nommés : libellé → valeur'],
        ['counter', 'Un nombre, un objectif et une barre (ex. registres dépouillés 12 / 40)'],
        ['qa', 'La question, la réponse, ouverte ou résolue'],
        ['compose', 'Plusieurs parties (tableau, frise, texte, liste…) dans un seul cadre'],
    ];
    const TYPES = [['text', 'Texte'], ['number', 'Nombre'], ['date', 'Date'], ['check', 'Case à cocher'], ['choice', 'Choix dans une liste'], ['person', 'Personne de la base'], ['link', 'Lien']];
    const PART_KINDS = ['text', 'list', 'table', 'timeline', 'gallery', 'links', 'fields', 'counter', 'qa'];
    const OLD = {text: ['📝', 'Texte'], list: ['☑️', 'Liste à cocher']};
    /* pour quels hôtes va chaque sorte ; dans une fiche, la frise / la galerie / les liens sont ceux des Fiches (dates, images, links) */
    const BOTH = ['enquete', 'fiche'], ENQ = ['enquete'];
    const HOSTS = {table: BOTH, timeline: ENQ, gallery: ENQ, links: ENQ, fields: BOTH, counter: ENQ, qa: BOTH, compose: BOTH, text: BOTH, list: ENQ};
    const LABELS = {fiche: {}}; // un autre nom selon l'hôte (ex. 🔀 « Débat / hypothèses » dans une fiche)
    const fits = (k, host) => !host || (HOSTS[k] || BOTH).includes(host);
    const kindOf = (k, host) => (host && LABELS[host]?.[k]) || KINDS[k] || OLD[k] || ['📝', 'Cadre'];
    /* une sorte qui va dans un hôte sans y avoir sa carte (LIBHOSTS) : son bloc d'avant reste lisible et modifiable, mais la bibliothèque
     * propose l'autre carte, qui fait la même chose (ex. dans l'enquête, ☑️ clist est la « Liste à cocher » des Fiches) */
    const LIBHOSTS = {};
    const libFor = host => LIB.filter(([k]) => fits(k, host) && (!LIBHOSTS[k] || LIBHOSTS[k].includes(host)));
    /* 🗂 les rubriques de « ＋ Ajouter un bloc » (dans les Fiches ; l'enquête range dans ses rubriques à elle, ENQ_GROUP) : chaque sorte
     * dit la sienne — la liste grandira, tout part de ces tables */
    const GROUPS = [['organiser', 'Organiser'], ['montrer', 'Montrer'], ['sourcer', 'Sourcer'], ['debattre', 'Débattre'], ['relier', 'Relier'], ['mise', 'Mise en page']];
    const GROUP = {table: 'organiser', fields: 'organiser', counter: 'organiser', timeline: 'montrer', gallery: 'montrer', links: 'relier', qa: 'debattre', compose: 'mise'};
    const ENQ_GROUP = {table: 'organize', fields: 'organize', counter: 'organize', timeline: 'person', gallery: 'organize', links: 'organize', qa: 'conclude', compose: 'organize'};
    /** les sortes d'un hôte rangées par rubrique : [[clé, nom, [[sorte, aide]…]]…] (rubriques vides retirées) */
    const groupsFor = host => GROUPS.map(([g, n]) => [g, n, libFor(host).filter(([k]) => (GROUP[k] || 'mise') === g)]).filter(x => x[2].length);
    /** 🔍 la recherche en haut de la fenêtre : filtre les tuiles ([data-blk-lib-card]) par nom / aide, rubriques repliables (<details>) */
    function libSearch(root) {
        const q = root.querySelector('[data-blk-lib-q]'); if (!q) return;
        const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const run = () => {
            const words = fold(q.value).split(/\s+/).filter(Boolean); let shown = 0;
            root.querySelectorAll('[data-blk-lib-card]').forEach(c => { const ok = words.every(w => fold(c.textContent).includes(w)); c.hidden = !ok; if (ok) shown++; });
            root.querySelectorAll('[data-blk-lib-grp]').forEach(g => { const any = !!g.querySelector('[data-blk-lib-card]:not([hidden])'); g.hidden = !any; if (words.length && any) g.open = true; });
            const none = root.querySelector('[data-blk-lib-none]'); if (none) none.hidden = shown > 0;
        };
        q.addEventListener('input', run);
        q.addEventListener('keydown', ev => { if (ev.key === 'Enter') ev.preventDefault(); });
    }
    // 🔍 une seule loupe : celle de la case de recherche commune (UI.search, .ui-search-ico), pas une deuxième dans le texte d'aide
    const libSearchHtml = () => `<label class="blk-lib-search"><span class="sr-only">${esc(T('Chercher un bloc'))}</span><input type="search" data-blk-lib-q placeholder="${esc(T('Chercher un bloc (nom, à quoi il sert)…'))}" autocomplete="off"></label><p class="muted" data-blk-lib-none hidden>${esc(T('Aucun bloc ne correspond.'))}</p>`;
    /** ＋ « Une partie… » / « Un onglet… » d'un bloc composé : la même fenêtre que « ＋ Ajouter un bloc » (cartes, rubriques repliables, 🔍) ;
     *  un clic (ou Entrée) ajoute la partie, « ↶ Annuler » la retire. Sans fenêtre (hôte sans H.dialog) : le petit menu d'avant. */
    function partPicker(H, ref, anchor) {
        const list = PART_KINDS.filter(k => fits(k, H.host));
        const add = k => { const kk = kindOf(k, H.host); if (arr(H.getC?.(ref)?.parts).length >= 12) { H.toast?.(T('12 parties au plus dans un bloc composé : retires-en une avant d’en ajouter.'), 'error'); return; } /* 🙈 le serveur n'en garde que 12 : jamais une partie perdue en silence */ return H.saveC(ref, x => { x.parts = [...arr(x.parts), {id: uid('p'), kind: k, title: T(kk[1]), icon: kk[0], ...fresh(k)}]; }, T('Partie « {t} » ajoutée', {t: T(kk[1])})); };
        const title = String(anchor?.textContent || '').replace(/^\s*＋\s*/, '').trim() || T('Une partie…', {ctx: 'bloc'});
        if (!H.dialog) return UI().menuAt?.(anchor, list.map(k => ({icon: kindOf(k, H.host)[0], label: T(kindOf(k, H.host)[1]), run: () => add(k)})), {title});
        const help = Object.fromEntries(LIB.map(([k, h]) => [k, h]));
        const card = k => { const kk = kindOf(k, H.host); return `<button type="button" class="enq-lib-card blk-pick-card" data-blk-lib-card data-enq-k-part-kind="${esc(k)}"><span class="enq-lib-ico blk-pick-ico" aria-hidden="true">${esc(kk[0])}</span><b>${esc(T(kk[1]))}</b><small class="muted">${esc(T(help[k] || ({text: 'Du texte, mis en forme simplement', list: 'Des lignes à cocher'})[k] || ''))}</small></button>`; };
        const grps = GROUPS.map(([g, n]) => [g, n, list.filter(k => (GROUP[k] || 'mise') === g)]).filter(x => x[2].length);
        const body = `${libSearchHtml()}${grps.map(([g, n, ks]) => `<details class="blk-lib-grp" data-blk-lib-grp="${esc(g)}" open><summary><h3>${esc(T(n))}</h3></summary><div class="enq-lib-grid blk-pick-grid">${ks.map(card).join('')}</div></details>`).join('')}`;
        const dlg = H.dialog('enq-k-part-dlg blk-pick', T('BLOC COMPOSÉ'), `＋ ${title}`, body, {okLabel: ''});
        libSearch(dlg);
        setTimeout(() => { try { dlg.querySelector('[data-blk-lib-q]')?.focus({preventScroll: true}); } catch (_) {} }, 30);
        dlg.addEventListener('click', ev => { const c = ev.target.closest('[data-enq-k-part-kind]'); if (!c) return; ev.preventDefault(); dlg.close(); add(c.dataset.enqKPartKind); });
        return dlg;
    }
    const LINK_KINDS = [['person', '👤', 'Personne'], ['place', '📍', 'Lieu'], ['source', '📚', 'Source'], ['media', '📄', 'Document'], ['url', '🌐', 'Lien web']];
    const QA_ST = [['open', '🟡', 'Ouverte'], ['done', '✅', 'Résolue']];

    /* 🧩 d'autres sortes branchées ici (heritage-blocs-communs2.js : carte, recherche enregistrée, extrait d'acte…) :
     * {KINDS, LIB, fresh(kind), skeleton(c), body(c, o, H, ref), bind(page, H, K), prep(list), reportCss} */
    const PLUGS = [];
    const plugOf = k => PLUGS.find(x => x.KINDS && x.KINDS[k]);
    /* 🗂 d'autres rubriques (GROUPS, avant « Mise en page »), d'autres rubriques de l'enquête (ENQ_SECTIONS, après les siennes),
     * les sortes posées en pleine largeur (WIDE) et celles posées en haut de la page (TOP, ex. 📌 À retenir) : lots 5 et 6 */
    const ENQ_SECTIONS = [], WIDE = [], TOP = [], NOHEAD = []; // NOHEAD : imprimés sans titre (␣ espace, ✂ saut de page)
    function add(pl) {
        arr(pl.GROUPS).forEach(g => { if (!GROUPS.some(x => x[0] === g[0])) GROUPS.splice(GROUPS.findIndex(x => x[0] === 'mise'), 0, g); });
        arr(pl.ENQ_SECTIONS).forEach(g => { if (!ENQ_SECTIONS.some(x => x[0] === g[0])) ENQ_SECTIONS.push(g); });
        WIDE.push(...arr(pl.WIDE)); TOP.push(...arr(pl.TOP)); NOHEAD.push(...arr(pl.NOHEAD));
        PLUGS.push(pl); Object.assign(KINDS, pl.KINDS || {}); LIB.push(...(pl.LIB || [])); Object.assign(HOSTS, pl.HOSTS || {}); Object.assign(GROUP, pl.GROUP || {}); Object.assign(ENQ_GROUP, pl.ENQ_GROUP || {}); Object.assign(LIBHOSTS, pl.LIBHOSTS || {}); Object.entries(pl.LABELS || {}).forEach(([h, v]) => { LABELS[h] = {...LABELS[h], ...v}; }); PART_KINDS.push(...Object.keys(pl.KINDS || {}).filter(k => !PART_KINDS.includes(k) && !arr(pl.NOPART).includes(k))); // NOPART : jamais dans un bloc composé (bloc privé, sommaire…)
        api.reportCss = reportCss + PLUGS.map(x => x.reportCss || '').join('');
    }
    /** une nouvelle sorte, prête à remplir */
    function fresh(kind) {
        if (plugOf(kind)) return plugOf(kind).fresh(kind);
        const col = (n, t) => ({id: uid('k'), n: T(n), t});
        switch (kind) {
            case 'table': return {cols: [col('Nom', 'text'), col('Date', 'date'), col('Fait', 'check')], rows: []};
            case 'fields': return {fields: [col('Nom', 'text'), col('Date', 'date'), col('Lieu', 'text')].map(f => ({...f, v: ''}))};
            case 'timeline': return {events: []};
            case 'gallery': return {imgs: []};
            case 'links': return {links: []};
            case 'counter': return {n: 0, goal: 10, unit: ''};
            case 'qa': return {qs: []};
            case 'compose': return {parts: []};
            case 'list': return {items: []};
            default: return {text: ''};
        }
    }
    /** la forme sans le contenu (⭐ Par défaut, modèles sans contenu) : colonnes, champs, objectif, parties */
    function skeleton(c) {
        const base = {id: c.id, title: c.title, icon: c.icon, kind: c.kind, ...(c.color ? {color: c.color} : {}), text: '', items: []};
        if (plugOf(c.kind)) return {...base, ...plugOf(c.kind).skeleton(c)};
        switch (c.kind) {
            case 'table': return {...base, cols: arr(c.cols).map(x => ({...x})), rows: []};
            case 'fields': return {...base, fields: arr(c.fields).map(f => ({id: f.id, n: f.n, t: f.t, ...(f.o ? {o: arr(f.o).slice()} : {}), v: f.t === 'check' ? false : ''}))};
            case 'counter': return {...base, n: 0, goal: Number(c.goal) || 0, unit: c.unit || ''};
            case 'compose': return {...base, parts: arr(c.parts).map(p => ({...skeleton(p), id: p.id}))};
            case 'timeline': return {...base, events: []};
            case 'gallery': return {...base, imgs: []};
            case 'links': return {...base, links: []};
            case 'qa': return {...base, qs: []};
            default: return base;
        }
    }

    /* ═════════ les valeurs typées (tableau et fiche à champs) ═════════ */
    const dateKey = t => { const r = UI().readDate?.(String(t || '')); return r && r.ok && Number.isFinite(r.k) ? r.k : null; };
    function cellHtml(col, v, o, H, ref, rowId) {
        switch (col.t) {
            case 'number': return isNum(v) ? esc(fmtNum(num(v))) : '';
            case 'check': return o.plain ? (v ? '☑' : '☐') : `<input type="checkbox" data-enq-k-check="${esc(rowId)}:${esc(col.id)}"${v ? ' checked' : ''}${o.ro ? ' disabled' : ''} aria-label="${esc(col.n)}">`;
            case 'choice': return v ? `<span class="ui-badge">${esc(v)}</span>` : '';
            case 'person': return v && typeof v === 'object' && (v.n || v.id) ? (Number(v.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(v.id)}" title="${esc(T('Ouvrir la fiche'))}">👤 ${esc(v.n || '#' + v.id)}</button>` : `👤 ${esc(v.n || '?')}`) : '';
            case 'link': return v ? (o.plain ? `${esc(UI().siteName?.(v) || v)} <small>${esc(v)}</small>` : H.linkHtml(v)) : '';
            case 'date': return esc(v || '');
            default: return esc(v || '');
        }
    }
    const sortVal = (col, v) => (col.t === 'number' ? (isNum(v) ? num(v) : -Infinity) : col.t === 'date' ? (dateKey(v) ?? -Infinity) : col.t === 'check' ? (v ? 1 : 0) : col.t === 'person' ? String(v?.n || '') : String(v ?? ''));
    /** un champ pour écrire une valeur (fenêtre d'une ligne, fiche à champs) */
    function inputHtml(col, v, name) {
        const n = esc(name);
        switch (col.t) {
            case 'number': return `<input name="${n}" inputmode="decimal" maxlength="40" value="${esc(v ?? '')}">`;
            case 'date': return `<input name="${n}" data-ui-date maxlength="80" value="${esc(v ?? '')}" placeholder="${esc(T('7 mai 1925, an II…'))}">`;
            case 'check': return `<input type="checkbox" name="${n}"${v ? ' checked' : ''}>`;
            case 'choice': return `<select name="${n}"><option value="">—</option>${arr(col.o).map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
            case 'person': return P().pickerField ? P().pickerField({name, kind: 'person', value: v && Number(v.id) > 0 ? {id: Number(v.id), title: v.n || '', kind: 'person'} : null}) : `<input name="${n}" value="${esc(v?.n || '')}">`;
            case 'link': return `<input name="${n}" type="url" inputmode="url" maxlength="1000" placeholder="https://…" value="${esc(v ?? '')}">`;
            default: return `<input name="${n}" maxlength="1000" value="${esc(v ?? '')}">`;
        }
    }
    /** lire une valeur écrite ; null : refusée (un message est montré) */
    function readInput(form, col, name, old, names, H) {
        const el = form.elements[name];
        switch (col.t) {
            case 'check': return !!el?.checked;
            case 'person': { const raw = String(el?.value || ''); const id = Number(raw) || 0; if (!id) return raw.startsWith('txt:') ? {id: 0, n: raw.slice(4).slice(0, 120)} : ''; return {id, n: String(names[name] ?? (Number(old?.id) === id ? old.n : '') ?? '').slice(0, 120)}; }
            case 'link': { const u = String(el?.value || '').trim(); if (!u) return ''; if (!/^https?:\/\/[^\s]+$/i.test(u)) { H.fail(el, T('Une adresse qui commence par http:// ou https://')); return null; } return H.cleanUrl(u).slice(0, 1000); }
            case 'date': { const d = String(el?.value || '').trim(); if (d && UI().readDate && !UI().readDate(d)?.ok) { H.fail(el, T('Je ne comprends pas cette date (exemples : 7 mai 1925, vers 1784, an II).')); return null; } return d.slice(0, 80); }
            case 'number': { const x = String(el?.value || '').trim(); if (x && !isNum(x)) { H.fail(el, T('Un nombre, par exemple 12 ou 12,5')); return null; } return x.slice(0, 40); }
            case 'choice': { const x = String(el?.value || ''); return arr(col.o).includes(x) ? x : ''; }
            default: return String(el?.value || '').trim().slice(0, 1000);
        }
    }

    /* ═════════ les corps ═════════ */
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const sortMem = new Map(); // le tri choisi en consultation (rien n'est enregistré)
    function tableSort(c, ref) { const s = sortMem.get(ref) || c.sort; return s && arr(c.cols).some(x => x.id === s.c) ? s : null; }
    function tableHtml(c, o, H, ref) {
        const cols = arr(c.cols), rows0 = arr(c.rows);
        const tools = o.ro || o.plain ? '' : `<div class="enq-k-tools">${btn('data-enq-k-row-add', `＋ ${esc(T('Une ligne'))}`, 'button small')}${btn('data-enq-k-cols', `⚙ ${esc(T('Colonnes'))}`)}</div>`;
        if (!cols.length) return empty('📋', T(o.ro ? 'Aucune colonne.' : 'Aucune colonne : « ⚙ Colonnes » pour en créer.')) + tools;
        const s = tableSort(c, ref), sc = s && cols.find(x => x.id === s.c);
        const rows = rows0.map((r, i) => ({r, i}));
        if (sc) rows.sort((a, b) => { const x = sortVal(sc, a.r.v?.[sc.id]), y = sortVal(sc, b.r.v?.[sc.id]); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fr', {numeric: true, sensitivity: 'base'})) * (s.d < 0 ? -1 : 1) || a.i - b.i; });
        const totals = cols.map(x => (x.t === 'number' ? rows0.reduce((t, r) => t + (isNum(r.v?.[x.id]) ? num(r.v[x.id]) : 0), 0) : null));
        const head = cols.map(x => `<th class="${x.t === 'number' ? 'num' : ''}">${o.plain ? esc(x.n) : `<button type="button" data-enq-k-sort="${esc(x.id)}" aria-sort="${sc?.id === x.id ? (s.d < 0 ? 'descending' : 'ascending') : 'none'}" title="${esc(T('Trier par cette colonne'))}">${esc(x.n)}${sc?.id === x.id ? (s.d < 0 ? ' ↓' : ' ↑') : ''}</button>`}</th>`).join('') + (o.ro || o.plain ? '' : `<th class="enq-k-acts"><span class="sr-only">${esc(T('Actions'))}</span></th>`);
        const body = rows.map(({r, i}) => `<tr data-enq-k-row="${esc(r.id)}">${cols.map(x => `<td class="${x.t === 'number' ? 'num' : ''}">${cellHtml(x, r.v?.[x.id], o, H, ref, r.id)}</td>`).join('')}${o.ro || o.plain ? '' : `<td class="enq-k-acts">${mini(`data-enq-k-row-edit="${esc(r.id)}"`, '✎', T('Modifier la ligne'))}${mini(`data-enq-k-row-up="${esc(r.id)}"`, '↑', T('Plus haut'))}${mini(`data-enq-k-row-down="${esc(r.id)}"`, '↓', T('Plus bas'))}${mini(`data-enq-k-row-del="${esc(r.id)}"`, '×', T('Retirer'))}</td>`}</tr>`).join('')
            || `<tr><td colspan="${cols.length + (o.ro || o.plain ? 0 : 1)}" class="muted">${esc(T('Aucune ligne pour l’instant.'))}</td></tr>`;
        const foot = totals.some(x => x !== null) && rows0.length ? `<tfoot><tr data-enq-k-total>${cols.map((x, i) => `<td class="${x.t === 'number' ? 'num' : ''}">${totals[i] !== null ? `<b>${esc(fmtNum(totals[i]))}</b>` : i === 0 ? `<b>${esc(T('Total'))}</b>` : ''}</td>`).join('')}${o.ro || o.plain ? '' : '<td></td>'}</tr></tfoot>` : '';
        return `<div class="data-table-wrap enq-k-tablewrap"><table class="data-table enq-k-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>${c.note ? `<p class="muted">📄 ${esc(c.note)}</p>` : ''}${tools}`;
    }
    function fieldsHtml(c, o, H, ref) {
        const f = arr(c.fields);
        const tools = o.ro || o.plain ? '' : `<div class="enq-k-tools">${f.length ? btn('data-enq-k-fields-edit', `✎ ${esc(T('Remplir', {ctx: 'champ'}))}`, 'button small') : ''}${btn('data-enq-k-cols', `⚙ ${esc(T('Champs'))}`)}</div>`;
        if (!f.length) return empty('🧾', T(o.ro ? 'Aucun champ.' : 'Aucun champ : « ⚙ Champs » pour en créer.')) + tools;
        return `<dl class="enq-kv enq-k-fields">${f.map(x => `<dt>${esc(x.n)}</dt><dd data-enq-k-field="${esc(x.id)}">${x.t === 'check' || (x.v !== '' && x.v != null) ? cellHtml(x, x.v, o, H, ref, '_') : '<span class="muted">—</span>'}</dd>`).join('')}</dl>${tools}`;
    }
    /** 🗓 la petite frise (points sur une ligne, de la première à la dernière année) ; ev : [{d, t, k?}] — aussi pour la « Frise de dates » des Fiches */
    function stripHtml(list) {
        const ev = arr(list).map(x => ({...x, key: x.key !== undefined ? x.key : Number.isFinite(Number(x.k)) && x.k !== null && x.k !== '' ? Number(x.k) : dateKey(x.d)}));
        const ks = ev.map(x => x.key).filter(x => x !== null), lo = Math.min(...ks), hi = Math.max(...ks), y = k => Math.floor(k / 10000);
        return ks.length ? `<div class="enq-k-tl" role="img" aria-label="${esc(T('Frise de {a} à {b}', {a: String(y(lo)), b: String(y(hi))}))}"><span class="enq-k-tl-line"></span>${ev.filter(x => x.key !== null).map(x => `<span class="enq-k-tl-dot" style="left:${hi > lo ? ((x.key - lo) * 100 / (hi - lo)).toFixed(2) : 50}%" title="${esc(`${x.d} — ${x.t}`)}"></span>`).join('')}<span class="enq-k-tl-y is-a">${esc(String(y(lo)))}</span>${hi > lo ? `<span class="enq-k-tl-y is-b">${esc(String(y(hi)))}</span>` : ''}</div>` : '';
    }
    function timelineHtml(c, o) {
        const ev = arr(c.events).map((x, i) => ({...x, i, key: Number.isFinite(Number(x.k)) && x.k !== null && x.k !== '' ? Number(x.k) : dateKey(x.d)})).sort((a, b) => (a.key ?? Infinity) - (b.key ?? Infinity) || a.i - b.i);
        const form = o.ro || o.plain ? '' : `<form class="enq-bx-form enq-k-tl-add" data-enq-k-tl-add><input name="d" data-ui-date maxlength="80" placeholder="${esc(T('7 mai 1925, an II…'))}" aria-label="${esc(T('Date'))}"><input name="t" maxlength="300" placeholder="${esc(T('Ce qui s’est passé'))}" aria-label="${esc(T('Événement'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        if (!ev.length) return empty('🗓', T('Aucun événement daté.')) + form;
        const strip = o.plain ? '' : stripHtml(ev);
        return `${strip}<ol class="enq-k-tl-list">${ev.map(x => `<li data-enq-k-ev="${esc(x.id)}"><time>${esc(x.d || '?')}</time><span>${esc(x.t)}</span>${o.ro || o.plain ? '' : mini(`data-enq-k-ev-del="${esc(x.id)}"`, '×', T('Retirer'))}</li>`).join('')}</ol>${form}`;
    }
    const imgSrc = (m, big) => `media/${String((big ? m.f : (m.th || m.f)) || '').split('/').map(encodeURIComponent).join('/')}`;
    function galleryHtml(c, o) {
        const l = arr(c.imgs).filter(m => m.f);
        const tools = o.ro || o.plain ? '' : `<div class="enq-k-tools">${btn('data-enq-k-gal-add', `🖼 ${esc(T('Ajouter des images…'))}`, 'button small')}</div>`;
        if (!l.length) return empty('🖼', T('Aucune image.')) + tools;
        return `<div class="enq-gal enq-k-gal">${l.map((m, i) => `<figure data-enq-k-img="${Number(m.mid)}">${o.plain ? `<img src="${esc(imgSrc(m))}" alt="">` : `<button type="button" class="enq-gal-b" data-enq-k-gal="${i}" title="${esc(m.cap || m.t || '')}"><img src="${esc(imgSrc(m))}" alt="${esc(m.cap || m.t || '')}" loading="lazy"></button>`}<figcaption>${esc(m.cap || m.t || '')}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k-cap="${Number(m.mid)}"`, '✎', T('Légende'))}${mini(`data-enq-k-img-del="${Number(m.mid)}"`, '×', T('Retirer'))}`}</figcaption></figure>`).join('')}</div>${tools}`;
    }
    function linksHtml(c, o, H) {
        const l = arr(c.links);
        const ic = k => LINK_KINDS.find(x => x[0] === k)?.[1] || '🔗';
        const one = x => {
            if (x.k === 'url') return o.plain ? `🌐 ${esc(x.n || UI().siteName?.(x.url) || x.url)} <small>${esc(x.url)}</small>` : H.linkHtml(x.url, x.n || '');
            if (o.plain || !Number(x.ref)) return `${ic(x.k)} ${esc(x.n || '?')}`;
            if (x.k === 'person') return `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(x.ref)}" title="${esc(T('Ouvrir la fiche'))}">${ic(x.k)} ${esc(x.n)}</button>`;
            return `<button type="button" class="enq-link-btn" data-enq-k-open="${esc(x.k)}:${Number(x.ref)}" title="${esc(T('Ouvrir'))}">${ic(x.k)} ${esc(x.n)}</button>`;
        };
        const tools = o.ro || o.plain ? '' : `<div class="enq-k-tools">${LINK_KINDS.map(([k, i, n]) => btn(`data-enq-k-link-add="${k}"`, `＋ ${i} ${esc(T(n))}`)).join('')}</div>`;
        if (!l.length) return empty('🔗', T('Aucun lien.')) + tools;
        return `<ul class="enq-xlist enq-k-links">${l.map(x => `<li data-enq-k-link="${esc(x.id)}">${one(x)}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k-link-del="${esc(x.id)}"`, '×', T('Retirer'))}`}</li>`).join('')}</ul>${tools}`;
    }
    function counterHtml(c, o) {
        const n = num(c.n), g = num(c.goal), pct = g > 0 ? Math.max(0, Math.min(100, Math.round(n * 100 / g))) : 0;
        const label = `${fmtNum(n)}${g > 0 ? ` / ${fmtNum(g)}` : ''}${c.unit ? ' ' + c.unit : ''}`;
        return `<div class="enq-k-counter"><p class="enq-k-count" data-enq-k-count><b>${esc(label)}</b>${g > 0 ? ` <small class="muted">${esc(T('{p} % de l’objectif', {p: pct}))}</small>` : ''}</p>${g > 0 ? `<div class="enq-k-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${esc(g)}" aria-valuenow="${esc(n)}" aria-label="${esc(label)}"><span style="width:${pct}%"></span></div>` : ''}${o.ro || o.plain ? '' : `<div class="enq-k-tools">${btn('data-enq-k-inc="-1"', '−1', 'button small secondary', T('Enlever 1'))}${btn('data-enq-k-inc="1"', '＋1', 'button small', T('Ajouter 1'))}${btn('data-enq-k-counter-edit', `✎ ${esc(T('Nombre et objectif'))}`)}</div>`}</div>`;
    }
    function qaHtml(c, o, H) {
        const l = arr(c.qs);
        const st = s => QA_ST.find(x => x[0] === s) || QA_ST[0];
        const form = o.ro || o.plain ? '' : `<form class="enq-bx-form" data-enq-k-qa-add><input name="q" maxlength="300" placeholder="${esc(T('Une question…'))}" aria-label="${esc(T('Question'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Question'))}</button></form>`;
        if (!l.length) return empty('❓', T('Aucune question.')) + form;
        return `<div class="enq-k-qa">${l.map(x => { const s = st(x.st); return `<article class="enq-k-q is-${s[0]}" data-enq-k-q="${esc(x.id)}"><div class="enq-k-q-head"><b>❓ ${esc(x.q)}</b>${o.ro || o.plain ? `<span class="ui-badge${s[0] === 'done' ? ' is-green' : ' is-yellow'}">${s[1]} ${esc(T(s[2]))}</span>` : `<select data-enq-k-qa-st="${esc(x.id)}" aria-label="${esc(T('Où en est cette question'))}">${QA_ST.map(([k, i, n]) => `<option value="${k}"${k === s[0] ? ' selected' : ''}>${i} ${esc(T(n))}</option>`).join('')}</select>${mini(`data-enq-k-qa-edit="${esc(x.id)}"`, '✎', T('Écrire la réponse'))}${mini(`data-enq-k-qa-del="${esc(x.id)}"`, '×', T('Retirer'))}`}</div><div class="enq-k-a">${x.a ? H.rich(x.a, {plain: !!o.plain}) : `${window.LCNDA_APP.empty(T('Pas encore de réponse.'))}`}</div></article>`; }).join('')}</div>${form}`;
    }
    function composeHtml(c, o, H) {
        const parts = arr(c.parts), kOf = k => kindOf(k, H.host);
        const add = o.ro || o.plain ? '' : `<div class="enq-k-tools">${btn('data-enq-k-part-add', `＋ ${esc(T('Une partie…', {ctx: 'bloc'}))}`, 'button small')}</div>`;
        if (!parts.length) return empty('🧱', T(o.ro ? 'Aucune partie.' : 'Aucune partie : « ＋ Une partie… » (tableau, frise, texte, liste…).')) + add;
        return `<div class="enq-k-parts">${parts.map((p, i) => { const k = kOf(p.kind), ref = `${c.id}/${p.id}`;
            const tools = o.ro || o.plain ? '' : `<span class="enq-k-part-tools">${p.kind === 'text' ? `<button type="button" class="icon-action icon-edit" data-enq-ctext="${esc(ref)}" title="${esc(T('Écrire ici'))}" aria-label="${esc(T('Écrire ici'))}">✎</button>` : ''}${mini(`data-enq-k-part-ren="${esc(p.id)}"`, '🏷', T('Renommer'))}${i ? mini(`data-enq-k-part-up="${esc(p.id)}"`, '↑', T('Plus haut')) : ''}${i < parts.length - 1 ? mini(`data-enq-k-part-down="${esc(p.id)}"`, '↓', T('Plus bas')) : ''}${mini(`data-enq-k-part-del="${esc(p.id)}"`, '×', T('Retirer'))}</span>`;
            return `<section class="enq-k-part" data-enq-k-part="${esc(p.id)}" data-enq-cbody="${esc(ref)}"><div class="enq-k-part-h"><h4>${esc(p.icon || k[0])} ${esc(p.title || T(k[1]))}</h4>${tools}</div><div class="enq-k-part-b">${H.body(p, o, ref)}</div></section>`; }).join('')}</div>${add}`;
    }
    /** 🎲 « Hypothèses en % » fait à partir du bloc de l'enquête (heritage-modeles-blocs.js, EXISTING_PARTS) : « 🤔 Voir aussi » comme le bloc d'origine */
    function hypoAlsoOf(c, o, H) {
        if (o.plain || H.host !== 'enquete' || c.icon !== '🎲' || !/hypoth/i.test(String(c.title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) return '';
        const inv = Number(H.invId?.() || 0); return inv ? (ext.liensOutils?.hypoAlso?.({investigation_id: inv}) || '') : '';
    }
    /** le corps d'un cadre (ou d'une partie) d'une de ces sortes ; o : {ro, plain} */
    function body(c, o, H, ref = c.id) {
        const h = {...H, body: (p, oo, r) => (KINDS[p.kind] ? body(p, oo, H, r) : H.oldBody(p, oo))};
        switch (c.kind) {
            case 'table': return tableHtml(c, o, h, ref) + hypoAlsoOf(c, o, H);
            case 'fields': return fieldsHtml(c, o, h, ref);
            case 'timeline': return timelineHtml(c, o, h);
            case 'gallery': return galleryHtml(c, o, h);
            case 'links': return linksHtml(c, o, h);
            case 'counter': return counterHtml(c, o, h);
            case 'qa': return qaHtml(c, o, h);
            case 'compose': return composeHtml(c, o, h);
        }
        return plugOf(c.kind) ? plugOf(c.kind).body(c, o, h, ref) : '';
    }
    /** pour le rapport (imprimé, exporté) : sans bouton ni formulaire */
    function report(c, H) {
        if (c.kind === 'priv') return ''; // 🔐 un bloc privé n'est jamais imprimé ni exporté
        const o = {ro: true, plain: true};
        if (NOHEAD.includes(c.kind)) return body(c, o, H);
        const head = `<h2>${esc(c.icon || kindOf(c.kind, H.host)[0])} ${esc(c.title || T(kindOf(c.kind, H.host)[1]))}</h2>`;
        if (c.kind === 'compose') return head + arr(c.parts).map(p => `<h3>${esc(p.icon || kindOf(p.kind, H.host)[0])} ${esc(p.title || T(kindOf(p.kind, H.host)[1]))}</h3>${KINDS[p.kind] ? body(p, o, H) : H.oldReport(p)}`).join('');
        return head + body(c, o, H);
    }
    const reportCss = '.enq-k-table{border-collapse:collapse;width:100%}.enq-k-table th,.enq-k-table td{border:1px solid #bbb;padding:2pt 4pt;text-align:left}.enq-k-table .num{text-align:right}.enq-k-tl-list{list-style:none;margin:3pt 0;padding:0}.enq-k-tl-list time{font-weight:bold;margin-right:6pt}'
        + '.enq-k-bar{height:6pt;border:1px solid #333}.enq-k-bar span{display:block;height:100%;background:#1aa34a}.enq-k-q{border:1px solid #bbb;padding:3pt 6pt;margin:3pt 0}.enq-k-links{margin:3pt 0 3pt 14pt;padding:0}';

    /* ═════════ les gestes ═════════ */
    const refOf = el => el.closest('[data-enq-cbody]')?.dataset.enqCbody || '';
    /** ⚙ les colonnes d'un tableau, ou les champs d'une fiche : nom, type, choix ; ↑ ↓ × ; ＋ */
    function colsDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const isT = c.kind === 'table', list0 = isT ? arr(c.cols) : arr(c.fields);
        let rows = list0.map(x => ({id: x.id, n: x.n, t: x.t, o: arr(x.o).join(', ')}));
        const rowHtml = (x, i) => `<div class="enq-k-colrow" data-id="${esc(x.id)}"><input name="n" maxlength="60" value="${esc(x.n)}" aria-label="${esc(T('Nom'))}" placeholder="${esc(T('Nom'))}"><select name="t" aria-label="${esc(T('Type'))}">${TYPES.map(([k, l]) => `<option value="${k}"${k === x.t ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select><input name="o" maxlength="400" value="${esc(x.o)}" placeholder="${esc(T('Les choix, séparés par des virgules'))}" aria-label="${esc(T('Les choix, séparés par des virgules'))}"${x.t === 'choice' ? '' : ' hidden'}><span class="enq-st-acts">${mini(`data-k-up="${i}"`, '↑', T('Plus haut'))}${mini(`data-k-down="${i}"`, '↓', T('Plus bas'))}${mini(`data-k-del="${i}"`, '×', T('Retirer'))}</span></div>`;
        const dlg = H.dialog('enq-k-cols-dlg', T(isT ? SENS('TABLEAU', 'table') : 'FICHE À CHAMPS', {ctx: 'donnees'}), `⚙ ${T(isT ? 'Colonnes' : 'Champs')} — ${c.title || ''}`, `<div class="enq-k-collist"></div><div class="page-actions"><button type="button" class="button small secondary" data-k-add>＋ ${esc(T(isT ? 'Une colonne' : 'Un champ'))}</button></div>`);
        const list = dlg.querySelector('.enq-k-collist');
        const read = () => [...list.querySelectorAll('.enq-k-colrow')].map(r => ({id: r.dataset.id, n: r.querySelector('[name=n]').value.trim(), t: r.querySelector('[name=t]').value, o: r.querySelector('[name=o]').value}));
        const draw = () => { list.innerHTML = rows.map(rowHtml).join(''); };
        draw();
        list.addEventListener('change', ev => { if (ev.target.name === 't') ev.target.closest('.enq-k-colrow').querySelector('[name=o]').hidden = ev.target.value !== 'choice'; });
        dlg.addEventListener('click', ev => {
            const b = ev.target.closest('button'); if (!b) return;
            if (b.dataset.kAdd !== undefined) { rows = read(); rows.push({id: uid('k'), n: '', t: 'text', o: ''}); draw(); list.querySelector('.enq-k-colrow:last-child [name=n]')?.focus(); }
            else if (b.dataset.kDel !== undefined) { rows = read(); rows.splice(Number(b.dataset.kDel), 1); draw(); }
            else if (b.dataset.kUp !== undefined || b.dataset.kDown !== undefined) { rows = read(); const i = Number(b.dataset.kUp ?? b.dataset.kDown), j = i + (b.dataset.kUp !== undefined ? -1 : 1); if (j >= 0 && j < rows.length) [rows[i], rows[j]] = [rows[j], rows[i]]; draw(); }
        });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault();
            const got = read().filter(x => x.n).slice(0, 30).map(x => ({id: x.id, n: x.n.slice(0, 60), t: TYPES.some(y => y[0] === x.t) ? x.t : 'text', ...(x.t === 'choice' ? {o: [...new Set(x.o.split(',').map(s => s.trim()).filter(Boolean))].slice(0, 40).map(s => s.slice(0, 60))} : {})}));
            dlg.close();
            H.saveC(ref, x => {
                if (isT) {
                    const old = arr(x.cols); x.cols = got;
                    // une colonne qui change de type : ses valeurs qui ne vont plus sont retirées (le reste est gardé)
                    x.rows = arr(x.rows).map(r => { const v = {}; got.forEach(cl => { const was = old.find(y => y.id === cl.id); const val = r.v?.[cl.id]; if (val === undefined || val === '' || !was) return; if (was.t === cl.t && (cl.t !== 'choice' || arr(cl.o).includes(val))) v[cl.id] = val; else if (['text', 'number', 'date', 'link'].includes(cl.t) && typeof val === 'string' && (cl.t !== 'number' || isNum(val))) v[cl.id] = val; }); return {...r, v}; });
                    if (x.sort && !got.some(y => y.id === x.sort.c)) delete x.sort;
                } else {
                    const old = arr(x.fields);
                    x.fields = got.map(f => { const was = old.find(y => y.id === f.id); return {...f, v: was && was.t === f.t ? was.v : f.t === 'check' ? false : ''}; });
                }
            }, T(isT ? 'Colonnes de « {t} » changées' : 'Champs de « {t} » changés', {t: c.title || ''}));
        });
    }
    /** ✎ une ligne du tableau (rowId vide : une nouvelle), ou les valeurs de la fiche à champs */
    function valuesDialog(H, ref, rowId) {
        const c = H.getC(ref); if (!c) return;
        const isT = c.kind === 'table', cols = isT ? arr(c.cols) : arr(c.fields);
        const row = isT ? arr(c.rows).find(r => r.id === rowId) : null, val = cl => (isT ? row?.v?.[cl.id] : cl.v);
        if (!cols.length) return colsDialog(H, ref);
        const dlg = H.dialog('enq-k-row-dlg', T(isT ? SENS('TABLEAU', 'table') : 'FICHE À CHAMPS', {ctx: 'donnees'}), isT ? (row ? `✎ ${T('Modifier la ligne')}` : `＋ ${T('Une ligne')}`) : `✎ ${c.title || T('Fiche à champs')}`,
            `<div class="form-grid enq-k-form">${cols.map(cl => cl.t === 'person' ? `<div class="span-2"><span class="pk-lab">${esc(cl.n)}</span>${inputHtml(cl, val(cl), 'v_' + cl.id)}</div>` : cl.t === 'check' ? `<label class="checkbox-line span-2">${inputHtml(cl, val(cl), 'v_' + cl.id)} ${esc(cl.n)}</label>` : `<label class="${cl.t === 'date' || cl.t === 'link' ? 'span-2' : ''}">${esc(cl.n)}${inputHtml(cl, val(cl), 'v_' + cl.id)}</label>`).join('')}</div>`);
        const names = {};
        dlg.addEventListener('picker-change', ev => { const d = ev.detail || {}; if (d.name) names[d.name] = d.item ? (d.item.title || d.item.name || '') : ''; });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, out = {};
            for (const cl of cols) { const v = readInput(f, cl, 'v_' + cl.id, val(cl), names, H); if (v === null) return; if (v !== '' && v !== false) out[cl.id] = v; else if (!isT) out[cl.id] = v; }
            if (isT && !Object.keys(out).length) { H.fail(f.querySelector('input,select'), T('Écris au moins une valeur.')); return; }
            dlg.close();
            if (isT && row) H.saveC(ref, x => { const r = arr(x.rows).find(y => y.id === rowId); if (r) r.v = out; }, T('Ligne modifiée'));
            else if (isT) H.saveC(ref, x => { x.rows = [...arr(x.rows), {id: uid('r'), v: out}]; }, T('Ligne ajoutée'));
            else H.saveC(ref, x => { arr(x.fields).forEach(fl => { if (fl.id in out) fl.v = out[fl.id]; }); }, T('« {t} » rempli', {t: c.title || T('Fiche à champs')}));
        });
    }
    function counterDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const dlg = H.dialog('enq-k-cnt-dlg', T('COMPTEUR'), `📈 ${c.title || T('Compteur / objectif')}`, `<div class="form-grid"><label>${esc(T('Où j’en suis'))}<input name="n" inputmode="decimal" maxlength="20" value="${esc(c.n ?? 0)}"></label><label>${esc(T('Objectif'))}<input name="goal" inputmode="decimal" maxlength="20" value="${esc(c.goal ?? '')}"></label><label class="span-2">${esc(T('Unité (facultatif)'))}<input name="unit" maxlength="40" value="${esc(c.unit || '')}" placeholder="${esc(T('Ex. registres dépouillés'))}"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target;
            if (f.n.value.trim() && !isNum(f.n.value)) return H.fail(f.n, T('Un nombre, par exemple 12 ou 12,5'));
            if (f.goal.value.trim() && !isNum(f.goal.value)) return H.fail(f.goal, T('Un nombre, par exemple 12 ou 12,5'));
            const n = num(f.n.value), goal = f.goal.value.trim() ? num(f.goal.value) : 0, unit = f.unit.value.trim().slice(0, 40);
            dlg.close(); H.saveC(ref, x => { x.n = n; x.goal = goal; x.unit = unit; }, T('Compteur : {n}', {n: `${fmtNum(n)}${goal ? ' / ' + fmtNum(goal) : ''}`}));
        });
    }
    function qaDialog(H, ref, qid) {
        const c = H.getC(ref), q = arr(c?.qs).find(x => x.id === qid); if (!q) return;
        const dlg = H.dialog('enq-k-qa-dlg', T('QUESTIONS-RÉPONSES'), `❓ ${T('Écrire la réponse')}`, `<div class="form-grid"><label class="span-2">${esc(T('Question'))}<input name="q" maxlength="300" value="${esc(q.q)}"></label><label class="span-2">${esc(T('Réponse'))}<textarea name="a" rows="5" maxlength="6000">${esc(q.a || '')}</textarea></label><label class="checkbox-line span-2"><input type="checkbox" name="done"${q.st === 'done' ? ' checked' : ''}> ${esc(T('Résolue'))}</label></div><small class="muted">${esc(T('**gras**, *italique*, « - » pour une liste'))}</small>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, qq = f.q.value.trim(); if (!qq) return H.fail(f.q, T('Écris la question.'));
            dlg.close(); H.saveC(ref, x => { const y = arr(x.qs).find(z => z.id === qid); if (y) { y.q = qq.slice(0, 300); y.a = f.a.value.replace(/\s+$/, '').slice(0, 6000); y.st = f.done.checked ? 'done' : 'open'; } }, T('Réponse enregistrée'));
        });
    }
    function webLinkDialog(H, ref) {
        const dlg = H.dialog('enq-k-url-dlg', T('LIENS'), `🌐 ${T('Lien web')}`, `<div class="form-grid"><label class="span-2">${esc(T('Adresse'))}<input name="url" type="url" inputmode="url" maxlength="1000" placeholder="https://…" required></label><label class="span-2">${esc(T('Titre (facultatif)'))}<input name="n" maxlength="120"></label></div><small class="muted">${esc(T('Montré comme « ↗ Nom du site » ; les morceaux de pistage (utm_, fbclid…) sont retirés.'))}</small>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, u = f.url.value.trim();
            if (!/^https?:\/\/[^\s]+$/i.test(u)) return H.fail(f.url, T('Une adresse qui commence par http:// ou https://'));
            const url = H.cleanUrl(u).slice(0, 1000); dlg.close();
            H.saveC(ref, x => { x.links = [...arr(x.links), {id: uid('l'), k: 'url', ref: 0, n: f.n.value.trim().slice(0, 120), url}]; }, T('Lien ajouté'));
        });
    }
    async function addBaseLink(H, ref, k) {
        if (k === 'url') return webLinkDialog(H, ref);
        let it = null;
        if (k === 'media') { const pick = P().openMediaPicker || A().openMediaPicker; it = pick ? await pick({title: T('Un document de la base')}) : null; }
        else it = P().openPicker ? await P().openPicker({kind: k, title: T(LINK_KINDS.find(x => x[0] === k)?.[2] || '')}) : null;
        if (!it || !Number(it.id)) return;
        const n = String(it.title || it.name || '').slice(0, 120), extra = k === 'media' ? {f: String(it.filename || '').slice(0, 300)} : {};
        H.saveC(ref, x => { x.links = [...arr(x.links), {id: uid('l'), k, ref: Number(it.id), n, url: '', ...extra}]; }, T('« {n} » ajouté', {n}));
    }
    function openBase(H, k, id, ref) {
        const app = A();
        if (k === 'place' || k === 'source') { if (ext.shortcuts?.openTarget) return ext.shortcuts.openTarget(`${k}:${id}`, {}); }
        if (k === 'media') {
            const c = H.getC(ref), l = arr(c?.links).find(x => x.k === 'media' && Number(x.ref) === id);
            if (l?.f && app.openLightbox) return app.openLightbox([{id, filename: l.f, title: l.n, media_type: 'document'}], 0, kioskOn());
        }
        H.toast(T('Ouvre-le depuis son outil.'));
    }
    function bind(page, H) {
        const ro = () => kioskOn();
        const rerender = ref => { const el = page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"]`), c = H.getC(ref); if (!el || !c) return; const host = el.querySelector(':scope > .enq-k-part-b') || el; host.innerHTML = body(c, {ro: ro()}, {...H, body: (p, oo, r) => (KINDS[p.kind] ? body(p, oo, H, r) : H.oldBody(p, oo))}, ref); page.dispatchEvent(new CustomEvent('enq-k-drawn', {detail: {ref}})); };
        PLUGS.forEach(pl => { try { pl.bind?.(page, H, {rerender, refOf, ro}); } catch (error) { console.error(error); } });
        if (H.host !== 'enquete') page.addEventListener('click', async ev => { // l'enquête a déjà ces deux gestes (heritage-enquete-perso.js)
            const t = ev.target.closest('[data-enq-pp], [data-enq-ctext]'); if (!t || !page.contains(t) || !t.closest('[data-enq-cbody]')) return;
            if (t.dataset.enqPp) { ev.preventDefault(); return A().openPersonById ? A().openPersonById(Number(t.dataset.enqPp)) : null; }
            if (ro()) return;
            const ref = t.dataset.enqCtext, c = H.getC(ref); if (!c) return;
            const v = A().askText ? await A().askText({title: T('Écrire ici'), label: c.title || T('Texte'), value: c.text || '', multiline: true, max: 60000}) : window.prompt(T('Écrire ici'), c.text || '');
            if (v === null || v === undefined) return;
            H.saveC(ref, x => { x.text = String(v).slice(0, 60000); }, T('« {t} » enregistré', {t: c.title || T('Texte')}));
        });
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset; const ref = refOf(t); if (!ref) return;
            if (d.enqKSort) { const c = H.getC(ref); if (!c) return; const s = tableSort(c, ref), nx = {c: d.enqKSort, d: s && s.c === d.enqKSort ? -s.d : 1}; sortMem.set(ref, nx); rerender(ref); if (!ro()) H.saveC(ref, x => { x.sort = nx; }, '', {quiet: true, redraw: false}); return; }
            if (d.enqKGal !== undefined) { const c = H.getC(ref), l = arr(c?.imgs).filter(m => m.f); if (l.length && A().openLightbox) A().openLightbox(l.map(m => ({id: m.mid, filename: m.f, thumbnail: m.th || '', title: m.cap || m.t || '', media_type: 'image'})), Number(d.enqKGal), ro()); return; }
            if (d.enqKOpen) { const [k, id] = d.enqKOpen.split(':'); return openBase(H, k, Number(id), ref); }
            if (ro()) return;
            if (d.enqKCols !== undefined) return colsDialog(H, ref);
            if (d.enqKRowAdd !== undefined) return valuesDialog(H, ref, '');
            if (d.enqKRowEdit) return valuesDialog(H, ref, d.enqKRowEdit);
            if (d.enqKFieldsEdit !== undefined) return valuesDialog(H, ref, '');
            if (d.enqKRowDel) return H.saveC(ref, x => { x.rows = arr(x.rows).filter(r => r.id !== d.enqKRowDel); }, T('Ligne retirée'));
            if (d.enqKRowUp || d.enqKRowDown) { const id = d.enqKRowUp || d.enqKRowDown, up = !!d.enqKRowUp; return H.saveC(ref, x => { const r = arr(x.rows), i = r.findIndex(y => y.id === id), j = i + (up ? -1 : 1); if (i < 0 || j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; delete x.sort; sortMem.delete(ref); }, T('Ligne déplacée')); }
            if (d.enqKEvDel) return H.saveC(ref, x => { x.events = arr(x.events).filter(e => e.id !== d.enqKEvDel); }, T('Événement retiré'));
            if (d.enqKGalAdd !== undefined) {
                const pick = P().openMediaPicker || A().openMediaPicker; if (!pick) return H.toast(T('Le choix des médias n’est pas disponible.'), 'error');
                const c = H.getC(ref), got = await pick({multiple: true, types: ['image'], value: arr(c?.imgs).map(m => Number(m.mid)), title: T('Les images de « {t} »', {t: c?.title || ''})});
                if (!Array.isArray(got)) return;
                const have = new Set(arr(c?.imgs).map(m => Number(m.mid))), add = got.filter(m => Number(m.id) && !have.has(Number(m.id))).map(m => ({mid: Number(m.id), f: String(m.filename || ''), th: String(m.thumbnail || m.thumb || '').replace(/^media\//, ''), t: String(m.title || '').slice(0, 200), cap: ''}));
                if (!add.length) return;
                return H.saveC(ref, x => { x.imgs = [...arr(x.imgs), ...add].slice(0, 200); }, T('{n} image(s) ajoutée(s)', {n: add.length}));
            }
            if (d.enqKCap) { const c = H.getC(ref), m = arr(c?.imgs).find(y => Number(y.mid) === Number(d.enqKCap)); if (!m) return; const v = A().askText ? await A().askText({title: T('Légende'), label: T('Légende'), value: m.cap || m.t || ''}) : window.prompt(T('Légende'), m.cap || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { const y = arr(x.imgs).find(z => Number(z.mid) === Number(d.enqKCap)); if (y) y.cap = String(v).trim().slice(0, 300); }, T('Légende enregistrée')); }
            if (d.enqKImgDel) return H.saveC(ref, x => { x.imgs = arr(x.imgs).filter(m => Number(m.mid) !== Number(d.enqKImgDel)); }, T('Image retirée'));
            if (d.enqKLinkAdd) return addBaseLink(H, ref, d.enqKLinkAdd);
            if (d.enqKLinkDel) return H.saveC(ref, x => { x.links = arr(x.links).filter(l => l.id !== d.enqKLinkDel); }, T('Lien retiré'));
            if (d.enqKInc) { const c = H.getC(ref); if (!c) return; const n = num(c.n) + Number(d.enqKInc); return H.saveC(ref, x => { x.n = n; }, T('Compteur : {n}', {n: `${fmtNum(n)}${num(c.goal) ? ' / ' + fmtNum(num(c.goal)) : ''}`})); }
            if (d.enqKCounterEdit !== undefined) return counterDialog(H, ref);
            if (d.enqKQaEdit) return qaDialog(H, ref, d.enqKQaEdit);
            if (d.enqKQaDel) return H.saveC(ref, x => { x.qs = arr(x.qs).filter(q => q.id !== d.enqKQaDel); }, T('Question retirée'));
            if (d.enqKPartAdd !== undefined) return partPicker(H, ref, t);
            const pid = d.enqKPartUp || d.enqKPartDown || d.enqKPartDel || d.enqKPartRen;
            if (pid) {
                const cref = ref.split('/')[0]; // le bouton est dans l'en-tête de la partie : on range le bloc composé
                if (d.enqKPartDel) return H.saveC(cref, x => { x.parts = arr(x.parts).filter(p => p.id !== pid); }, T('Partie retirée'));
                if (d.enqKPartRen) { const p = arr(H.getC(cref)?.parts).find(y => y.id === pid); if (!p) return; const v = A().askText ? await A().askText({title: T('Renommer'), label: T('Titre'), value: p.title || ''}) : window.prompt(T('Titre'), p.title || ''); const nv = String(v ?? '').trim(); if (!nv) return; return H.saveC(cref, x => { const y = arr(x.parts).find(z => z.id === pid); if (y) y.title = nv.slice(0, 80); }, T('Partie renommée')); }
                const up = !!d.enqKPartUp; return H.saveC(cref, x => { const r = arr(x.parts), i = r.findIndex(y => y.id === pid), j = i + (up ? -1 : 1); if (i < 0 || j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; }, T('Partie déplacée'));
            }
        });
        page.addEventListener('change', ev => {
            const t = ev.target, ref = refOf(t); if (!ref || ro()) return;
            if (t.matches('[data-enq-k-check]')) {
                const [rid, cid] = t.dataset.enqKCheck.split(':'), on = t.checked;
                return H.saveC(ref, x => { if (x.kind === 'fields') { const f = arr(x.fields).find(y => y.id === cid); if (f) f.v = on; return; } const r = arr(x.rows).find(y => y.id === rid); if (r) { r.v = r.v && typeof r.v === 'object' && !Array.isArray(r.v) ? r.v : {}; r.v[cid] = on; } }, '', {quiet: true, redraw: false});
            }
            if (t.matches('[data-enq-k-qa-st]')) { const id = t.dataset.enqKQaSt, v = t.value === 'done' ? 'done' : 'open'; return H.saveC(ref, x => { const q = arr(x.qs).find(y => y.id === id); if (q) q.st = v; }, T('Question : {s}', {s: T(QA_ST.find(x => x[0] === v)[2])})); }
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-enq-k-tl-add], [data-enq-k-qa-add]'); if (!f) return;
            ev.preventDefault(); const ref = refOf(f); if (!ref || ro()) return;
            if (f.matches('[data-enq-k-tl-add]')) {
                const dv = f.elements.d.value.trim(), tv = f.elements.t.value.trim();
                if (!dv) return H.fail(f.elements.d, T('Écris la date (ex. 7 mai 1925, an II).'));
                const r = UI().readDate ? UI().readDate(dv) : {ok: true}; if (!r?.ok) return H.fail(f.elements.d, T('Je ne comprends pas cette date (exemples : 7 mai 1925, vers 1784, an II).'));
                if (!tv) return H.fail(f.elements.t, T('Écris ce qui s’est passé.'));
                return H.saveC(ref, x => { x.events = [...arr(x.events), {id: uid('e'), d: dv.slice(0, 80), k: Number.isFinite(r.k) ? r.k : null, t: tv.slice(0, 300)}]; }, T('Événement ajouté'));
            }
            const q = f.elements.q.value.trim(); if (!q) return H.fail(f.elements.q, T('Écris la question.'));
            return H.saveC(ref, x => { x.qs = [...arr(x.qs), {id: uid('q'), q: q.slice(0, 300), a: '', st: 'open'}]; }, T('Question ajoutée'));
        });
    }

    /** pour le rapport : les données à lire d'abord (recherche enregistrée, petit arbre, autre enquête…) */
    const prep = (list, H) => Promise.all(PLUGS.map(pl => (pl.prep ? pl.prep(arr(list), H).catch(() => null) : null)));
    const api = {stripHtml, KINDS, HOSTS, LIBHOSTS, LIB, TYPES, PART_KINDS, GROUPS, GROUP, ENQ_GROUP, ENQ_SECTIONS, WIDE, TOP, NOHEAD, groupsFor, libSearch, libSearchHtml, fits, libFor, fresh, skeleton, body, report, bind, reportCss, kindOf, add, prep};
    ext.blocsCommuns = api;
    ext.enqCadresPlus = api; // le nom d'avant (heritage-enquete-perso.js)
})();
