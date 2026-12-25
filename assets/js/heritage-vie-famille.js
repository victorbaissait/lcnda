/* LCNDA — 🏡 Vie de famille (maquette validée docs/design/grandes-idees.html, idées 8, 10, 11, 12, 13) :
 *  🎉 Fêtes de famille (Listes → Recherche et organisation) : mariage, baptême civil, anniversaire, cousinade (reliée au module
 *     🎉 Cousinades, rien n'est doublé), autre ; invités tirés de l'arbre (👪 la famille proche en un clic), réponses
 *     (oui / non / peut-être, nombre), tâches de chacun, budget, 🍽 le plan de table des cousins (trésor), 📖 le livret de la fête
 *     avec l'arbre des personnes fêtées (🖨, 📐 atelier de mise en page).
 *  🕯️ Carnet de deuil (Listes → Personnes et familles) : jamais proposé tout seul ; souvenirs, dates difficiles à venir (montrées
 *     avec douceur, et au tableau de bord seulement si on le veut, sans nom), messages reçus ; 🕯 Démarches après un décès
 *     (succession), 🕯️ Allumer une bougie, 🪦 Le carnet de visite au cimetière (trésors).
 *  🤰 Journal de grossesse et livre de naissance : semaines (SA), échographies (gardées dans le journal, jamais dans les médias),
 *     prénoms (avec ceux de l'arbre, comme « Les prénoms qui reviennent ») ; « 👶 Le bébé est né » crée la fiche en un clic (↶),
 *     puis 🌟 Les premières fois, 👶 La lettre au futur bébé, 💌 La lettre « tes ancêtres » (trésors).
 *  📏 La toise des enfants : taille et poids au fil des ans, la courbe par âge, « au même âge » que les parents quand on les a
 *     mesurés ; JAMAIS de norme. Les mesures sont celles du trésor 📏 La toise (rien n'est doublé).
 *  🌱 Semences et plantes transmises : d'où vient la plante, qui l'a donnée à qui (l'arbre des boutures), quand semer ; avec les
 *     🌳 arbres plantés pour les naissances et 🏡 les plantes des villages d'origine (trésors).
 *  Partout : 🧭 Je veux…, ⌘K, le widget « 🏡 Vie de famille » du tableau de bord, un renvoi « ＋ » sous les trésors concernés.
 * Serveur : lib/vie_famille.php (api vie_famille / vie_famille_write). Calculs : app-vie-famille-core.js. Style : assets/css/vie-famille.css.
 * 🔒 En consultation et pour un invité du réseau : ni fêtes, ni deuil, ni grossesse, ni toise (le serveur ne rend rien) ; les plantes
 *    sans les vivants. Rien ne part sur Internet. Réglages : « genealogie-vie-famille ». Essai : tests/test-grandes-idees-b.js. */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const K = window.LCNDA_VIE_FAMILLE_CORE; if (!K) return;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.dashboard = ext.dashboard || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, P = () => window.LCNDA_PICKER || window.LCNDA_APP;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const get = (op, q = {}) => A().api('vie_famille', {op, ...q});
    const post = (op, body = {}) => A().api('vie_famille_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const undo = (msg, fn, redo) => (A().undoToast ? A().undoToast(msg, {undo: async () => { try { await fn(); } catch (e) { toast(e.message || String(e), 'error'); } }, ...(redo ? {redo} : {})}) : toast(msg, 'success'));
    const today = () => K.isoOf(new Date());
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const dFr = iso => { if (!iso) return ''; const [y, m, d] = String(iso).split('-').map(Number); if (!m) return String(y || ''); return d ? `${d === 1 ? '1er' : d} ${T(MONTHS[m - 1])} ${y}` : `${T(MONTHS[m - 1])} ${y}`; };
    const euro = n => `${Number(n || 0).toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2})} €`;
    const ws = () => document.getElementById('workspace');
    const nameOf = (people, id, fallback = '') => { const p = people?.[id] || people?.[String(id)]; return p?.name || fallback || T('Sans nom'); };
    const btn = (label, attrs = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" ${attrs}>${esc(label)}</button>`;
    const sec = (icon, title, body, attrs = '') => `<section class="vf-sec" ${attrs}><h3>${icon} ${esc(T(title))}</h3>${body}</section>`;
    const empty = (text, icon = '🌱') => `<p class="vf-empty muted"><span aria-hidden="true">${icon}</span> ${esc(T(text))}</p>`;
    const lock = () => `<div class="vf-lock">${UI().notice ? UI().notice('info', T('🔒 Cette page reste sur l’ordinateur principal : elle n’est pas montrée en consultation.')) : esc(T('🔒 Cette page reste sur l’ordinateur principal : elle n’est pas montrée en consultation.'))}</div>`;
    /** les choix : des cases empilées, chacune « ✓ avantage · ✗ inconvénient » */
    const radios = (name, opts, val) => `<div class="vf-radios" role="radiogroup">${opts.map(([v, l, pro, con]) => `<label class="${String(v) === String(val) ? 'is-on' : ''}"><input type="radio" name="${esc(name)}" value="${esc(v)}"${String(v) === String(val) ? ' checked' : ''}><span><b>${esc(T(l))}</b>${pro || con ? `<small class="vf-pc">${pro ? `✓ ${esc(T(pro))}` : ''}${pro && con ? ' · ' : ''}${con ? `✗ ${esc(T(con))}` : ''}</small>` : ''}</span></label>`).join('')}</div>`;
    document.addEventListener('change', e => { const r = e.target.closest?.('.vf-radios input[type=radio]'); if (r) r.closest('.vf-radios').querySelectorAll('label').forEach(l => l.classList.toggle('is-on', l.contains(r))); });
    const picker = (name, value = null, kind = 'person') => P().pickerField ? P().pickerField({name, kind, animals: false, allowCreate: false, value: value || null}) : `<input name="${esc(name)}" type="number" min="1">`;
    const valOf = (root, name) => root.querySelector(`[name="${name}"]`)?.value || '';
    const pageHead = (title, icon, help, actions = []) => (UI().pageHeader ? UI().pageHeader({title: T(title), icon, where: T('Listes · Vie de famille'), help: T(help), actions}) : `<header class="page-header"><h2>${icon} ${esc(T(title))}</h2></header>`);
    const tresor = key => { if (!ext.tresors?.open) return toast(T('Les Trésors ne sont pas encore prêts.'), 'error'); ext.tresors.open(key); };
    const SKEY = 'genealogie-vie-famille';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(SKEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const setPref = (k, v) => { try { const o = prefs(); o[k] = v; localStorage.setItem(SKEY, JSON.stringify(o)); } catch (_) {} };
    const treeP = () => (ext.tresors?.T?.tree ? ext.tresors.T.tree() : A().api('tresor_tree'));
    const svgFrame = (w, h, inner, label) => `<svg class="vf-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg"><title>${esc(label)}</title>${inner}</svg>`;
    const printHtml = (title, body, css = '') => { const doc = `<!doctype html><html lang="${window.LCNDA_I18N?.lang || 'fr'}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{margin:0;font-family:Georgia,serif;color:#111}.pg{max-width:190mm;margin:10mm auto;padding:6mm}h1{font-size:22pt;margin:0 0 4mm}h2{font-size:14pt;margin:6mm 0 2mm}svg{max-width:100%;height:auto}${css}</style></head><body><div class="pg">${body}</div></body></html>`;
        if (UI().openPrintDialog) return UI().openPrintDialog({title, html: doc, photos: false}); toast(T('La fenêtre d’impression n’est pas prête.'), 'error'); };
    const toLayout = async (title, svg, lines = []) => {
        if (ext.carres?.toLayout) return ext.carres.toLayout(title, svg, lines);
        if (ext.tresors?.T?.toLayout) return ext.tresors.T.toLayout(title, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), {title});
        toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
    };
    const layoutBtn = attrs => btn(`📐 ${T('Améliorer dans l’atelier de mise en page')}`, attrs);

    /* ═════════ Les listes (Listes), 🧭 Je veux…, ⌘K ═════════ */
    const LISTS = [
        ['vf_fetes', '33c', '🎉 Fêtes de famille', 'g_research', 'cousinades'],
        ['vf_deuil', '44h2', '🕯️ Carnet de deuil', 'g_people', 'health_family'],
        ['vf_grossesse', '44h3', '🤰 Journal de grossesse', 'g_people', 'vf_deuil'],
        ['vf_toise', '44h4', '📏 La toise des enfants', 'g_people', 'vf_grossesse'],
        ['vf_semences', '44h5', '🌱 Semences et plantes transmises', 'g_tresors', '']];
    const PRIVATE = ['vf_fetes', 'vf_deuil', 'vf_grossesse', 'vf_toise'];
    const RENDER = ext.vieFamilleRender = ext.vieFamilleRender || {};
    ext.vieFamilleLists = ext.vieFamilleLists || [];
    LISTS.forEach(l => { if (!ext.vieFamilleLists.some(x => x[0] === l[0])) ext.vieFamilleLists.push(l); });
    function register() {
        const L = A().defaultListTypes; if (!Array.isArray(L)) return false;
        ext.vieFamilleLists.forEach(([k, n, label, g, after]) => {
            if (!L.some(x => x[0] === k)) L.push([k, n, label]);
            const grp = (ext.listGroupDefaults || []).find(x => x[0] === g); if (grp && Array.isArray(grp[3]) && !grp[3].includes(k)) { const i = after ? grp[3].indexOf(after) : -1; grp[3].splice(i < 0 ? grp[3].length : i + 1, 0, k); }
        });
        let f = ext.listHandler; for (let n = 0; f && n < 60; n++, f = f._prev) if (f._vf) return true;
        const prev = ext.listHandler, h = type => (ext.vieFamilleRender?.[type] ? (tok => ext.vieFamilleRender[type](tok)) : prev?.(type) || null); h._vf = true; h._prev = prev; ext.listHandler = h;
        if (!ext._vfShown) { ext._vfShown = true; const prevShown = ext.listShown, s = k => (PRIVATE.includes(k) && RO() ? false : prevShown ? prevShown(k) : true); ext.listShown = s; }
        return true;
    }
    const openList = (key, sub = 0) => { const st = A().state; if (!st) return; cur[key] = sub; st.listType = key; st.precisePlaceKey = ''; if (st.module === 'listes') { A().renderSidebar?.(); ext.vieFamilleRender[key]?.(++st.workspaceToken); } else A().setModule?.('listes'); };
    ext.vieFamille = {register, open: openList, radios, picker, prefs, setPref, pageHead, printHtml, toLayout, layoutBtn, sec, empty, btn, esc, T, dFr, tresor, treeP, svgFrame, undo, lock, RO};
    const cur = {};
    if (!register()) document.addEventListener('DOMContentLoaded', register, {once: true});
    document.addEventListener('DOMContentLoaded', () => { setTimeout(register, 0); setTimeout(register, 1500); }, {once: true});

    const WORDS = {vf_fetes: 'fete mariage bapteme civil anniversaire cousinade invites invitation reponses budget taches livret plan de table reception', vf_deuil: 'deuil deces disparu souvenir chagrin carnet condoleances messages dates difficiles',
        vf_grossesse: 'grossesse enceinte bebe naissance echographie prenom semaines livre de naissance', vf_toise: 'toise taille poids enfants croissance mesure courbe grandir', vf_semences: 'semences graines plantes bouture jardin potager rosier haricot semer transmises'};
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
    function provider(q) { const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return []; return LISTS.filter(l => !(PRIVATE.includes(l[0]) && RO())).filter(l => w.every(x => fold(`${l[2]} ${WORDS[l[0]]}`).includes(x))).map(l => ({label: T(l[2]), hint: T('Listes · Vie de famille'), go: () => openList(l[0])})); }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('vf_fete', 'saisir', '🎉', 'Organiser une fête de famille', 'Mariage, baptême civil, anniversaire, cousinade : invités tirés de l’arbre, réponses, tâches, budget, livret.', ['Listes', '🔎 Recherche et organisation', '🎉 Fêtes de famille'], {act: ['faire'], obj: ['famille', 'mariage', 'cousin'], ro: false, words: WORDS.vf_fetes, phrases: ['organiser une fete', 'preparer un mariage', 'liste des invites'], go: () => openList('vf_fetes'), target: 'list:vf_fetes', module: 'listes'}),
        H('vf_deuil', 'saisir', '🕯️', 'Ouvrir un carnet de deuil', 'Un espace doux après un décès : souvenirs, dates difficiles, messages reçus, démarches.', ['Listes', '👥 Personnes et familles', '🕯️ Carnet de deuil'], {act: ['faire'], obj: ['deces'], ro: false, words: WORDS.vf_deuil, phrases: ['carnet de deuil', 'apres un deces'], go: () => openList('vf_deuil'), target: 'list:vf_deuil', module: 'listes'}),
        H('vf_grossesse', 'saisir', '🤰', 'Tenir un journal de grossesse', 'Les semaines, les échographies, les prénoms envisagés, puis la fiche du bébé en un clic.', ['Listes', '👥 Personnes et familles', '🤰 Journal de grossesse'], {act: ['faire', 'ajouter'], obj: ['prenom', 'personne'], ro: false, words: WORDS.vf_grossesse, phrases: ['journal de grossesse', 'livre de naissance', 'idees de prenoms'], go: () => openList('vf_grossesse'), target: 'list:vf_grossesse', module: 'listes'}),
        H('vf_toise', 'saisir', '📏', 'Noter la taille des enfants', 'La toise : taille et poids au fil des ans, la courbe, et les parents au même âge.', ['Listes', '👥 Personnes et familles', '📏 La toise des enfants'], {act: ['ajouter', 'voir'], obj: ['mesure'], ro: false, words: WORDS.vf_toise, phrases: ['la toise', 'taille des enfants', 'courbe de croissance'], go: () => openList('vf_toise'), target: 'list:vf_toise', module: 'listes'}),
        H('vf_semences', 'saisir', '🌱', 'Noter les plantes transmises', 'Le haricot de la grand-mère, le rosier bouturé : d’où vient la plante, qui l’a donnée à qui, quand semer.', ['Listes', '✨ Trésors de famille', '🌱 Semences et plantes transmises'], {act: ['ajouter', 'faire'], obj: ['maison', 'lieu'], ro: false, words: WORDS.vf_semences, phrases: ['plantes transmises', 'semences de famille', 'arbre des boutures'], go: () => openList('vf_semences'), target: 'list:vf_semences', module: 'listes'})]);

    /* ═════════ 🎉 Fêtes de famille ═════════ */
    const KIND = Object.fromEntries(K.FETE_KINDS.map(([k, i, l]) => [k, {icon: i, label: l}]));
    const FETE_OPTS = [['mariage', '💍 Mariage', 'l’arbre des mariés dans le livret', 'pas de cérémonie : seulement la fête'], ['bapteme', '🕊️ Baptême civil', 'le parrainage républicain, à la mairie', 'les parrains et marraines se notent dans la fiche'],
        ['anniversaire', '🎂 Anniversaire', 'les âges ronds, les noces d’or', 'les invités sont souvent les mêmes chaque année'], ['cousinade', '🎉 Cousinade', 'reliée au module 🎉 Cousinades, rien n’est doublé', 'invités, budget et tâches se font là-bas'], ['autre', '🥂 Autre fête', 'tout ce qui réunit la famille', 'rien de préparé à l’avance']];
    RENDER.vf_fetes = async token => {
        const w = ws(); if (!w) return; const id = cur.vf_fetes || 0;
        if (RO()) { w.innerHTML = `<section class="page vf-page">${pageHead('Fêtes de famille', '🎉', 'Mariage, baptême civil, anniversaire, cousinade : tout au même endroit, sans tableur.')}${lock()}</section>`; return; }
        if (id) return feteRender(w, id, token);
        w.innerHTML = `<section class="page vf-page">${pageHead('Fêtes de famille', '🎉', 'Mariage, baptême civil, anniversaire, cousinade : tout au même endroit, sans tableur.', [btn(`＋ ${T('Nouvelle fête')}`, 'data-vf-fete-new', '')])}<div data-vf-body>${UI().spinner ? UI().spinner(T('Lecture…')) : ''}</div></section>`;
        let d; try { d = await get('list', {kind: 'fete'}); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = UI().notice?.('error', e.message) || esc(e.message); return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const rows = d.items || [];
        w.querySelector('[data-vf-body]').innerHTML = rows.length ? `<div class="vf-cards">${rows.map(r => { const k = KIND[r.data?.type] || KIND.autre, c = r.counts || {};
            return `<article class="vf-card"><button type="button" class="vf-card-open" data-vf-open-fete="${r.id}"><span class="vf-card-ico" aria-hidden="true">${k.icon}</span><b>${esc(r.title)}</b><small>${esc([T(k.label), dFr(r.date), r.data?.place].filter(Boolean).join(' · '))}</small>
                ${r.data?.type === 'cousinade' ? `<small>${esc(T('Reliée aux 🎉 Cousinades'))}</small>` : `<small>${esc(T('{n} invités · {y} oui · {w} sans réponse', {n: String(c.guests || 0), y: String(c.yes || 0), w: String(c.none || 0)}))}</small>`}</button></article>`; }).join('')}</div>`
            : empty('Aucune fête pour l’instant. ＋ Nouvelle fête : choisis la sorte, la date, et qui est fêté.', '🎉');
    };
    function feteDialog(f = null) {
        const d = f?.data || {};
        return ext.openDialog({eyebrow: '🎉 ' + T('FÊTE DE FAMILLE'), title: f ? T('Modifier la fête') : T('Nouvelle fête'),
            body: `<div class="vf-form"><label>${esc(T('Nom de la fête'))}<input name="title" maxlength="200" required value="${esc(f?.title || '')}" placeholder="${esc(T('Les 80 ans de Jeanne'))}"></label>
                <div><span class="pk-lab">${esc(T('Quelle fête ?'))}</span>${radios('type', FETE_OPTS, d.type || 'anniversaire')}</div>
                <div class="vf-2"><label>${esc(T('Date'))}<input type="date" name="date" value="${esc(f?.date || '')}"></label><label>${esc(T('Lieu'))}<input name="place" maxlength="300" value="${esc(d.place || '')}"></label></div>
                <div><span class="pk-lab">${esc(T('Qui est fêté ?'))}</span>${picker('h1', d.honorees?.[0] || null)}${picker('h2', d.honorees?.[1] || null)}<p class="ui-hint">${esc(T('Les mariés, l’enfant, la personne dont c’est l’anniversaire : son arbre ira dans le livret.'))}</p></div>
                <p class="ui-hint">${esc(T('🔒 Les invités sont des vivants : la fête reste sur cet ordinateur, jamais en consultation ni en ligne.'))}</p></div>`,
            onSubmit: async form => {
                const title = valOf(form, 'title').trim(); if (!title) return UI().fail ? UI().fail(form.elements.title, T('Donne un nom à la fête (ex. Les 80 ans de Jeanne).')) : false;
                const type = form.querySelector('[name=type]:checked')?.value || 'autre';
                const r = await post('save', {kind: 'fete', id: f?.id || 0, title, date: valOf(form, 'date'), data: {...d, type, place: valOf(form, 'place'), honorees: [Number(valOf(form, 'h1')) || 0, Number(valOf(form, 'h2')) || 0].filter(Boolean)}});
                toast(f ? T('Fête enregistrée.') : T('Fête créée.'), 'success'); openList('vf_fetes', r.id);
            }});
    }
    async function feteRender(w, id, token) {
        w.innerHTML = `<section class="page vf-page" data-vf-fete="${id}"><div data-vf-body>${UI().spinner ? UI().spinner(T('Lecture…')) : ''}</div></section>`;
        let D; try { D = await get('item', {id}); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = `${UI().notice?.('error', e.message) || esc(e.message)}<p>${btn(`← ${T('Toutes les fêtes')}`, 'data-vf-back="vf_fetes"')}</p>`; return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const f = D.item, d = f.data || {}, k = KIND[d.type] || KIND.autre, ppl = D.people || {};
        const guests = D.children.filter(c => c.kind === 'fete_guest').map(g => ({...g, reply: g.data?.reply || '', count: g.data?.count ?? 1, name: g.person_id ? nameOf(ppl, g.person_id) : (g.data?.name || T('Sans nom'))}));
        const tasks = D.children.filter(c => c.kind === 'fete_task').map(t => ({...t, who: t.data?.who || '', done: !!t.data?.done}));
        const budget = D.children.filter(c => c.kind === 'fete_budget').map(b => ({...b, planned: b.data?.planned || 0, spent: b.data?.spent || 0}));
        const tot = K.replyTotals(guests), bt = K.budgetTotals(budget), hon = (d.honorees || []).map(h => nameOf(ppl, h)).join(' ' + T('et') + ' ');
        const head = `<p class="vf-back">${btn(`← ${T('Toutes les fêtes')}`, 'data-vf-back="vf_fetes"')}</p><header class="vf-head"><h2>${k.icon} ${esc(f.title)}</h2><p class="muted">${esc([T(k.label), dFr(f.date), d.place, hon].filter(Boolean).join(' · '))}</p>
            <div class="vf-acts">${btn(`✎ ${T('Modifier')}`, 'data-vf-fete-edit')}${btn(`🗑 ${T('Supprimer')}`, 'data-vf-del-top="vf_fetes"', 'secondary danger')}</div></header>`;
        if (d.type === 'cousinade') {
            let list = []; try { list = ext.cousinade?.list ? await ext.cousinade.list() : []; } catch (_) { list = []; }
            const linked = D.cousinade;
            w.querySelector('[data-vf-body]').innerHTML = `${head}${sec('🎉', 'La cousinade', `<p>${esc(T('Une cousinade a déjà son module : invités par branche, invitations, badges, grand arbre, budget, tâches, livret. Cette fête le relie, sans rien doubler.'))}</p>
                ${linked ? `<p><b>${esc(linked.title)}</b></p><div class="vf-acts">${btn(`↗ ${T('Ouvrir la cousinade')}`, `data-vf-cous-open="${linked.id}"`, '')}</div>` : `<div class="vf-acts"><label>${esc(T('Relier à une cousinade'))}<select data-vf-cous-link><option value="">—</option>${list.map(c => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select></label>${btn(`＋ ${T('Nouvelle cousinade')}`, 'data-vf-cous-new')}</div>`}`)}
                ${sec('🍽', 'Le plan de table', `<p>${esc(T('Les branches mélangées, une table par ancêtre disparu, les chevalets à plier.'))}</p>${btn(`🍽 ${T('Le plan de table des cousins')}`, 'data-vf-tresor="plan-table-cousins"')}`)}`;
            return;
        }
        const replySel = g => `<select data-vf-g="reply" aria-label="${esc(T('Réponse'))}">${K.REPLIES.map(([v, l]) => `<option value="${v}"${g.reply === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`;
        const guestRows = guests.length ? `<div class="vf-table-wrap"><table class="vf-table"><thead><tr><th>${esc(T('Invité'))}</th><th>${esc(T('Réponse'))}</th><th>${esc(T('Nombre'))}</th><th>${esc(T('Régime, mot'))}</th><th><span class="sr-only">${esc(T('Supprimer'))}</span></th></tr></thead><tbody>${guests.map(g => `<tr data-vf-row="${g.id}"><td><b>${esc(g.name)}</b>${g.data?.rel ? ` <small class="muted">${esc(T(g.data.rel))}</small>` : ''}</td><td>${replySel(g)}</td><td><input type="number" min="0" max="20" value="${esc(g.count)}" data-vf-g="count" aria-label="${esc(T('Nombre'))}"></td><td><input maxlength="200" value="${esc(g.data?.diet || '')}" data-vf-g="diet" aria-label="${esc(T('Régime, mot'))}"></td><td>${btn('🗑', `data-vf-del="${g.id}" aria-label="${esc(T('Supprimer'))}"`)}</td></tr>`).join('')}</tbody></table></div>` : empty('Aucun invité : choisis-les dans l’arbre, ou ajoute la famille proche en un clic.', '👥');
        const taskHtml = K.tasksBy(tasks).map(g => `<div class="vf-who"><b>${esc(g.who === '—' ? T('Personne désignée') : g.who)}</b> <small class="muted">${esc(T('{n} à faire', {n: String(g.todo)}))}</small><ul class="vf-list">${g.items.map(t => `<li data-vf-row="${t.id}"><label class="checkbox-line"><input type="checkbox" data-vf-t="done"${t.done ? ' checked' : ''}> <span class="${t.done ? 'vf-done' : ''}">${esc(t.title)}</span></label>${btn('🗑', `data-vf-del="${t.id}" aria-label="${esc(T('Supprimer'))}"`)}</li>`).join('')}</ul></div>`).join('') || empty('Aucune tâche.', '✅');
        const budgetHtml = budget.length ? `<div class="vf-table-wrap"><table class="vf-table"><thead><tr><th>${esc(T('Dépense'))}</th><th>${esc(T('Prévu'))}</th><th>${esc(T('Dépensé'))}</th><th><span class="sr-only">${esc(T('Supprimer'))}</span></th></tr></thead><tbody>${budget.map(b => `<tr data-vf-row="${b.id}"><td>${esc(b.title)}</td><td><input inputmode="decimal" value="${esc(b.planned)}" data-vf-b="planned" aria-label="${esc(T('Prévu'))}"></td><td><input inputmode="decimal" value="${esc(b.spent)}" data-vf-b="spent" aria-label="${esc(T('Dépensé'))}"></td><td>${btn('🗑', `data-vf-del="${b.id}" aria-label="${esc(T('Supprimer'))}"`)}</td></tr>`).join('')}</tbody></table></div>
            <p class="vf-total${bt.over ? ' is-over' : ''}">${esc(T('Prévu {p} · dépensé {s} · reste {r}', {p: euro(bt.planned), s: euro(bt.spent), r: euro(bt.rest)}))}</p>` : empty('Aucune dépense notée.', '💶');
        w.querySelector('[data-vf-body]').innerHTML = `${head}
            <p class="vf-badges"><span class="vf-badge is-ok">${esc(T('{n} oui ({p} personnes)', {n: String(tot.yes), p: String(tot.people)}))}</span><span class="vf-badge">${esc(T('{n} peut-être', {n: String(tot.maybe)}))}</span><span class="vf-badge">${esc(T('{n} non', {n: String(tot.no)}))}</span><span class="vf-badge is-warn">${esc(T('{n} sans réponse', {n: String(tot.none)}))}</span></p>
            <div class="vf-grid">
            ${sec('👥', 'Invités', `<div class="vf-add" data-vf-add-guest>${picker('guest')}${btn(`＋ ${T('Ajouter')}`, 'data-vf-guest-add', '')}</div>
                <div class="vf-acts">${btn(`👪 ${T('Ajouter la famille proche')}`, 'data-vf-guest-close')}<span class="vf-inline"><input data-vf-guest-name maxlength="160" placeholder="${esc(T('Quelqu’un hors de l’arbre'))}" aria-label="${esc(T('Quelqu’un hors de l’arbre'))}">${btn(`＋ ${T('Ajouter')}`, 'data-vf-guest-free')}</span></div>${guestRows}`, 'data-vf-guests')}
            ${sec('✅', 'Tâches de chacun', `<form class="vf-inline" data-vf-task-form data-lc-nosubmit><input name="title" maxlength="200" placeholder="${esc(T('Réserver la salle'))}" aria-label="${esc(T('Tâche'))}"><input name="who" maxlength="80" placeholder="${esc(T('Qui ?'))}" aria-label="${esc(T('Qui ?'))}">${btn(`＋ ${T('Ajouter')}`, 'data-vf-task-add', '')}</form>${taskHtml}`)}
            ${sec('💶', 'Budget', `<form class="vf-inline" data-vf-budget-form data-lc-nosubmit><input name="title" maxlength="200" placeholder="${esc(T('Traiteur'))}" aria-label="${esc(T('Dépense'))}"><input name="planned" inputmode="decimal" placeholder="${esc(T('Prévu'))}" aria-label="${esc(T('Prévu'))}">${btn(`＋ ${T('Ajouter')}`, 'data-vf-budget-add', '')}</form>${budgetHtml}`)}
            ${sec('🍽', 'Le plan de table', `<p>${esc(T('Le plan de table existe déjà dans les Trésors : les branches mélangées, une table par ancêtre disparu, les chevalets à plier.'))}</p>${btn(`🍽 ${T('Le plan de table des cousins')}`, 'data-vf-tresor="plan-table-cousins"')}`)}
            ${sec('📖', 'Le livret de la fête', `<label>${esc(T('Le programme'))}<textarea data-vf-prog rows="4" maxlength="6000" placeholder="${esc(T('15 h : accueil · 17 h : discours · 19 h : repas'))}">${esc(d.programme || '')}</textarea></label>
                <div class="vf-color"><span class="pk-lab">${esc(T('Couleur du livret'))}</span><span data-vf-color></span></div>
                <div class="vf-acts">${btn(`🖨 ${T('Imprimer le livret')}`, 'data-vf-livret', '')}${layoutBtn('data-vf-livret-layout')}</div>
                <p class="ui-hint">${esc(T('Le livret montre l’arbre des personnes fêtées (parents et grands-parents). Il s’imprime ici : rien ne part en ligne.'))}</p>`)}
            </div>`;
        const slot = w.querySelector('[data-vf-color]'); if (slot && UI().colorField) { const cf = UI().colorField({name: 'accent', value: d.accent || '#055dff', compact: true}); slot.appendChild(cf); cf.input.addEventListener('change', () => saveFete({accent: cf.value})); }
        const saveFete = async patch => { try { await post('save', {kind: 'fete', id: f.id, title: f.title, date: f.date, data: {...d, ...patch}}); Object.assign(d, patch); } catch (e) { toast(e.message, 'error'); } };
        w.querySelector('[data-vf-prog]')?.addEventListener('change', e => saveFete({programme: e.target.value}));
        w._vf = {f, d, ppl, guests, tasks, budget, reload: () => feteRender(w, id), saveFete};
    }
    /** 📖 le livret : couverture, programme, l'arbre de chaque personne fêtée */
    async function livret(w) {
        const {f, d} = w._vf, tr = await treeP().catch(() => null), accent = /^#[0-9a-f]{6}$/i.test(d.accent || '') ? d.accent : '#055dff';
        const trees = (d.honorees || []).map(h => tr ? pedigreeSvg(tr, h, accent) : '').filter(Boolean);
        const k = KIND[d.type] || KIND.autre;
        const body = `<h1 style="color:${accent}">${esc(f.title)}</h1><p>${esc([T(k.label), dFr(f.date), d.place].filter(Boolean).join(' · '))}</p>${d.programme ? `<h2>${esc(T('Le programme'))}</h2><p>${esc(d.programme).replace(/\n/g, '<br>')}</p>` : ''}${trees.length ? `<h2>${esc(T('L’arbre de la famille'))}</h2>${trees.join('')}` : ''}`;
        return {body, svg: trees[0] || pedigreeSvgEmpty(f.title, accent)};
    }
    function pedigreeSvg(tr, id, accent) {
        const root = K.pedigree(tr, id, 3); if (!root) return '';
        const W = 600, H = 300, bw = 180, bh = 44, cols = [30, 220, 410], boxes = [], lines = [];
        const place = (n, g, y0, y1) => { const y = (y0 + y1) / 2, x = cols[g - 1]; boxes.push({x, y: y - bh / 2, n}); const ps = n.parents; ps.forEach((p, i) => { const a = y0 + (y1 - y0) * i / ps.length, b = y0 + (y1 - y0) * (i + 1) / ps.length; lines.push(`<path d="M${x + bw} ${y} H${x + bw + 5} V${(a + b) / 2} H${cols[g]}" fill="none" stroke="#111" stroke-width="1"/>`); place(p, g + 1, a, b); }); };
        place(root, 1, 10, H - 10);
        const label = n => { const p = n.p; const yrs = [p.by, p.dy].filter(Boolean).join('–'); return `<text x="8" y="18" font-size="13" font-weight="700">${esc(String(p.name || T('Sans nom')).slice(0, 26))}</text><text x="8" y="34" font-size="11" fill="#444">${esc(yrs)}</text>`; };
        return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(T('L’arbre de {name}', {name: root.p.name || T('Sans nom')}))}">${lines.join('')}${boxes.map(b => `<g transform="translate(${b.x} ${b.y})"><rect width="${bw}" height="${bh}" fill="#fff" stroke="${accent}" stroke-width="2"/>${label(b.n)}</g>`).join('')}</svg>`;
    }
    const pedigreeSvgEmpty = (title, accent) => `<svg viewBox="0 0 600 120" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="592" height="112" fill="#fff" stroke="${accent}" stroke-width="3"/><text x="300" y="68" font-size="24" text-anchor="middle" font-family="Georgia,serif">${esc(title)}</text></svg>`;
    async function closeFamilyDialog(w) {
        const {d, guests} = w._vf; const tr = await treeP().catch(() => null); if (!tr) return toast(T('L’arbre n’a pas pu être lu.'), 'error');
        if (!(d.honorees || []).length) return toast(T('Choisis d’abord qui est fêté (✎ Modifier).'), 'error');
        const have = new Set(guests.map(g => g.person_id).filter(Boolean)), I = K.indexTree(tr);
        const list = K.closeFamily(tr, d.honorees).filter(x => !have.has(x.id));
        if (!list.length) return toast(T('Toute la famille proche vivante est déjà invitée.'));
        ext.openDialog({eyebrow: '👪', title: T('Ajouter la famille proche'), submitLabel: T('Ajouter'),
            body: `<p class="ui-hint">${esc(T('Les vivants proches des personnes fêtées : parents, frères et sœurs, enfants, oncles et tantes, cousins. Décoche ceux qui ne viennent pas.'))}</p><div class="vf-checks">${list.map(x => `<label class="checkbox-line"><input type="checkbox" value="${x.id}" data-rel="${esc(x.rel)}" checked> <span>${esc(I.byId.get(x.id)?.name || T('Sans nom'))} <small class="muted">${esc(T(x.rel))}</small></span></label>`).join('')}</div>`,
            onSubmit: async form => { const ids = []; for (const c of form.querySelectorAll('input[type=checkbox]:checked')) { const r = await post('save', {kind: 'fete_guest', parent_id: w._vf.f.id, person_id: Number(c.value), data: {reply: '', count: 1, rel: c.dataset.rel}}); ids.push(r.id); }
                undo(T('{n} invités ajoutés', {n: String(ids.length)}), async () => { for (const i of ids) await post('delete', {id: i}); w._vf.reload(); }); w._vf.reload(); }});
    }

    /* ═════════ 🕯️ Carnet de deuil ═════════ */
    const HOLI = [['newyear', 'Le jour de l’an'], ['mothers', 'La fête des mères'], ['fathers', 'La fête des pères'], ['yearend', 'Les fêtes de fin d’année']];
    const HARD = {death: 'L’anniversaire de son départ', birth: 'Son anniversaire', wedding: 'L’anniversaire de mariage', sixmonths: 'Six mois', newyear: 'Le jour de l’an', mothers: 'La fête des mères', fathers: 'La fête des pères', yearend: 'Les fêtes de fin d’année'};
    RENDER.vf_deuil = async token => {
        const w = ws(); if (!w) return; const id = cur.vf_deuil || 0;
        if (RO()) { w.innerHTML = `<section class="page vf-page">${pageHead('Carnet de deuil', '🕯️', 'Un espace à toi, à ton rythme.')}${lock()}</section>`; return; }
        if (id) return deuilRender(w, id, token);
        w.innerHTML = `<section class="page vf-page vf-soft">${pageHead('Carnet de deuil', '🕯️', 'Un espace à toi, à ton rythme : les souvenirs, les dates difficiles, les messages reçus. Rien n’est proposé tout seul ; tout reste sur cet ordinateur.', [btn(`＋ ${T('Ouvrir un carnet')}`, 'data-vf-deuil-new', '')])}<div data-vf-body></div></section>`;
        let d; try { d = await get('list', {kind: 'deuil'}); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = esc(e.message); return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const rows = d.items || [];
        w.querySelector('[data-vf-body]').innerHTML = rows.length ? `<div class="vf-cards">${rows.map(r => `<article class="vf-card"><button type="button" class="vf-card-open" data-vf-open-deuil="${r.id}"><span class="vf-card-ico" aria-hidden="true">🕯️</span><b>${esc(nameOf(d.people, r.person_id))}</b><small>${esc(T('{m} souvenirs · {n} messages', {m: String(r.counts?.mem || 0), n: String(r.counts?.msg || 0)}))}</small></button></article>`).join('')}</div>` : empty('Aucun carnet. Il ne s’ouvre que si tu le choisis.', '🕯️');
    };
    function deuilDialog(it = null) {
        const d = it?.data || {};
        return ext.openDialog({eyebrow: '🕯️ ' + T('CARNET DE DEUIL'), title: it ? T('Réglages du carnet') : T('Ouvrir un carnet'),
            body: `<div class="vf-form">${it ? '' : `<div><span class="pk-lab">${esc(T('La personne disparue'))}</span>${picker('person_id')}</div>`}
                <div><span class="pk-lab">${esc(T('Les dates difficiles dans le tableau de bord ?'))}</span>${radios('dash', [['0', 'Non, seulement dans ce carnet', 'rien ne s’affiche sans que tu l’ouvres', 'il faut penser à ouvrir le carnet'], ['1', 'Oui, discrètement', 'une petite ligne quelques jours avant, sans nom', 'elle se voit quand on ouvre le tableau de bord']], d.dash ? '1' : '0')}</div>
                <details class="vf-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary><p class="ui-hint">${esc(T('Les jours de fête à montrer parmi les dates difficiles :'))}</p>${HOLI.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" name="holi" value="${k}"${(d.holidays || HOLI.map(x => x[0])).includes(k) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}
                    <label>${esc(T('Une date à toi (ex. le jour où vous vous êtes rencontrés)'))}<span class="vf-inline"><input type="date" name="extra_iso"><input name="extra_label" maxlength="120" placeholder="${esc(T('Ce qu’elle rappelle'))}" aria-label="${esc(T('Ce qu’elle rappelle'))}"></span></label>
                    ${(d.extra || []).map(x => `<p class="muted">${esc(dFr(x.iso))} · ${esc(x.label)}</p>`).join('')}</details>
                <p class="ui-hint">${esc(T('🔒 Confidentiel : seulement sur cet ordinateur, jamais en consultation, jamais en ligne.'))}</p></div>`,
            onSubmit: async form => {
                const pid = it ? it.person_id : Number(valOf(form, 'person_id')) || 0; if (!pid) return UI().fail ? UI().fail(form.querySelector('.pk') || form, T('Choisis la personne disparue.')) : false;
                const extra = [...(d.extra || [])]; if (valOf(form, 'extra_iso')) extra.push({iso: valOf(form, 'extra_iso'), label: valOf(form, 'extra_label')});
                const r = await post('save', {kind: 'deuil', id: it?.id || 0, person_id: pid, data: {...d, dash: form.querySelector('[name=dash]:checked')?.value === '1', holidays: [...form.querySelectorAll('[name=holi]:checked')].map(x => x.value), extra}});
                openList('vf_deuil', r.id);
            }});
    }
    async function deuilRender(w, id, token) {
        w.innerHTML = `<section class="page vf-page vf-soft"><div data-vf-body></div></section>`;
        let D; try { D = await get('item', {id}); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = `${esc(e.message)}<p>${btn(`← ${T('Tous les carnets')}`, 'data-vf-back="vf_deuil"')}</p>`; return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const it = D.item, d = it.data || {}, p = D.people?.[it.person_id] || {}, name = p.name || T('Sans nom');
        const iso = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
        const dates = K.hardDates({death: iso(p.death), birth: iso(p.birth), wedding: iso(p.wedding)}, today(), 365, {holidays: d.holidays || HOLI.map(x => x[0]), extra: d.extra || []});
        const mems = D.children.filter(c => c.kind === 'deuil_mem'), msgs = D.children.filter(c => c.kind === 'deuil_msg');
        const dateLine = x => `<li><span class="vf-when">${esc(dFr(x.iso))}</span> ${esc(x.kind === 'own' ? x.label : T(HARD[x.kind] || ''))}${x.first ? ` <small class="muted">${esc(x.kind === 'death' ? T('la première année') : T('la première fois sans elle ou sans lui'))}</small>` : ''}</li>`;
        w.querySelector('[data-vf-body]').innerHTML = `<p class="vf-back">${btn(`← ${T('Tous les carnets')}`, 'data-vf-back="vf_deuil"')}</p>
            <header class="vf-head"><h2>🕯️ ${esc(name)}</h2><p class="muted">${esc([p.birth ? dFr(p.birth) : '', p.death ? dFr(p.death) : ''].filter(Boolean).join(' – '))}</p><div class="vf-acts">${btn(`⚙️ ${T('Réglages du carnet')}`, 'data-vf-deuil-edit')}${btn(`🗑 ${T('Supprimer')}`, 'data-vf-del-top="vf_deuil"', 'secondary danger')}</div></header>
            <div class="vf-grid">
            ${sec('💭', 'Souvenirs', `<form class="vf-form" data-vf-mem-form data-lc-nosubmit><textarea name="text" rows="3" maxlength="8000" placeholder="${esc(T('Un souvenir, une phrase, une habitude…'))}" aria-label="${esc(T('Souvenir'))}"></textarea><span class="vf-inline"><input name="by" maxlength="120" placeholder="${esc(T('Raconté par'))}" aria-label="${esc(T('Raconté par'))}">${btn(`＋ ${T('Garder ce souvenir')}`, 'data-vf-mem-add', '')}</span></form>
                ${mems.length ? `<ul class="vf-list">${mems.slice().reverse().map(m => `<li data-vf-row="${m.id}"><p class="vf-text">${esc(m.data?.text)}</p><small class="muted">${esc([m.data?.by, dFr(m.date)].filter(Boolean).join(' · '))}</small>${btn('🗑', `data-vf-del="${m.id}" aria-label="${esc(T('Supprimer'))}"`)}</li>`).join('')}</ul>` : empty('Rien d’écrit pour l’instant. Prends ton temps.', '💭')}`)}
            ${sec('📅', 'Les dates difficiles à venir', dates.length ? `<p class="muted">${esc(T('Pour s’y préparer avec douceur, sur les douze mois qui viennent.'))}</p><ul class="vf-list vf-dates">${dates.map(dateLine).join('')}</ul>` : empty('Aucune date connue dans les douze mois qui viennent.', '📅'))}
            ${sec('✉️', 'Messages reçus', `<form class="vf-form" data-vf-msg-form data-lc-nosubmit><span class="vf-inline"><input name="from" maxlength="160" placeholder="${esc(T('De la part de'))}" aria-label="${esc(T('De la part de'))}"><select name="how" aria-label="${esc(T('Sous quelle forme'))}">${[['message', 'Message'], ['lettre', 'Lettre'], ['carte', 'Carte'], ['fleurs', 'Fleurs'], ['visite', 'Visite']].map(([v, l]) => `<option value="${v}">${esc(T(l))}</option>`).join('')}</select></span><textarea name="text" rows="2" maxlength="8000" placeholder="${esc(T('Ce qui a été dit ou écrit'))}" aria-label="${esc(T('Ce qui a été dit ou écrit'))}"></textarea>${btn(`＋ ${T('Noter le message')}`, 'data-vf-msg-add', '')}</form>
                ${msgs.length ? `<ul class="vf-list">${msgs.slice().reverse().map(m => `<li data-vf-row="${m.id}"><b>${esc(m.data?.from || T('Sans nom'))}</b> <small class="muted">${esc(T(({message: 'Message', lettre: 'Lettre', carte: 'Carte', fleurs: 'Fleurs', visite: 'Visite'})[m.data?.how] || 'Message'))}</small>${m.data?.text ? `<p class="vf-text">${esc(m.data.text)}</p>` : ''}<label class="checkbox-line"><input type="checkbox" data-vf-msg-ans${m.data?.answered ? ' checked' : ''}> ${esc(T('Remercié'))}</label>${btn('🗑', `data-vf-del="${m.id}" aria-label="${esc(T('Supprimer'))}"`)}</li>`).join('')}</ul>` : empty('Aucun message noté.', '✉️')}`)}
            ${sec('🧭', 'Et aussi', `<div class="vf-acts vf-col"><button type="button" class="button small secondary" data-sp9-steps-board>🕯 ${esc(T('Démarches après un décès'))}</button>${btn(`🕯️ ${T('Allumer une bougie')}`, 'data-vf-tresor="bougie"')}${btn(`🪦 ${T('Le carnet de visite au cimetière')}`, 'data-vf-tresor="carnet-cimetiere"')}</div><p class="ui-hint">${esc(T('Les démarches renvoient aux pages officielles ↗ : rien n’est envoyé.'))}</p>`)}
            </div>`;
        w._vf = {it, d, reload: () => deuilRender(w, id)};
    }

    /* ═════════ 🤰 Journal de grossesse et livre de naissance ═════════ */
    RENDER.vf_grossesse = async token => {
        const w = ws(); if (!w) return; const id = cur.vf_grossesse || 0;
        if (RO()) { w.innerHTML = `<section class="page vf-page">${pageHead('Journal de grossesse', '🤰', 'Les semaines, les échographies, les prénoms, puis le livre de naissance.')}${lock()}</section>`; return; }
        if (id) return groRender(w, id, token);
        w.innerHTML = `<section class="page vf-page">${pageHead('Journal de grossesse', '🤰', 'Les semaines, les échographies, les prénoms envisagés (avec ceux de l’arbre), puis la fiche du bébé en un clic. Données de santé : confidentielles.', [btn(`＋ ${T('Nouveau journal')}`, 'data-vf-gro-new', '')])}<div data-vf-body></div></section>`;
        let d; try { d = await get('list', {kind: 'grossesse'}); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = esc(e.message); return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const rows = d.items || [];
        w.querySelector('[data-vf-body]').innerHTML = rows.length ? `<div class="vf-cards">${rows.map(r => { const g = K.pregnancy(r.data || {}, today());
            return `<article class="vf-card"><button type="button" class="vf-card-open" data-vf-open-gro="${r.id}"><span class="vf-card-ico" aria-hidden="true">${r.data?.born_id ? '👶' : '🤰'}</span><b>${esc(r.title)}</b><small>${esc(r.data?.born_id ? T('Le bébé est né') : g ? T('{sa} SA · terme prévu le {d}', {sa: String(g.sa), d: dFr(g.due)}) : T('Dates à compléter'))}</small></button></article>`; }).join('')}</div>` : empty('Aucun journal. ＋ Nouveau journal pour commencer.', '🤰');
    };
    function groDialog(it = null) {
        const d = it?.data || {};
        return ext.openDialog({eyebrow: '🤰 ' + T('JOURNAL DE GROSSESSE'), title: it ? T('Modifier le journal') : T('Nouveau journal'),
            body: `<div class="vf-form"><label>${esc(T('Nom du journal'))}<input name="title" maxlength="200" value="${esc(it?.title || '')}" placeholder="${esc(T('Bébé LACOMBE'))}"></label>
                <div><span class="pk-lab">${esc(T('Les parents (dans l’arbre)'))}</span>${picker('p1', d.parents?.[0] || null)}${picker('p2', d.parents?.[1] || null)}</div>
                <div class="vf-2"><label>${esc(T('Premier jour des dernières règles'))}<input type="date" name="lmp" value="${esc(d.lmp || '')}"></label><label>${esc(T('Date présumée (donnée par la sage-femme)'))}<input type="date" name="due" value="${esc(d.due || '')}"></label></div>
                <p class="ui-hint">${esc(T('🔒 Données de santé : seulement sur cet ordinateur ; jamais en consultation, ni dans les exports, ni en ligne.'))}</p></div>`,
            onSubmit: async form => {
                const r = await post('save', {kind: 'grossesse', id: it?.id || 0, title: valOf(form, 'title'), data: {...d, parents: [Number(valOf(form, 'p1')) || 0, Number(valOf(form, 'p2')) || 0].filter(Boolean), lmp: valOf(form, 'lmp'), due: valOf(form, 'due')}});
                openList('vf_grossesse', r.id);
            }});
    }
    async function groRender(w, id, token) {
        w.innerHTML = `<section class="page vf-page"><div data-vf-body></div></section>`;
        let D; try { D = await get('item', {id}); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = `${esc(e.message)}<p>${btn(`← ${T('Tous les journaux')}`, 'data-vf-back="vf_grossesse"')}</p>`; return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const it = D.item, d = it.data || {}, g = K.pregnancy(d, today()), ppl = D.people || {};
        const weeks = D.children.filter(c => c.kind === 'gro_week').sort((a, b) => (b.data?.sa || 0) - (a.data?.sa || 0)), echos = D.children.filter(c => c.kind === 'gro_echo');
        const names = d.names || [];
        let tr = null; try { tr = await treeP(); } catch (_) { tr = null; }
        const sugg = sex => (tr ? K.treeNames(tr, sex, 14) : []).filter(x => !names.some(n => n.n.toLowerCase() === x.name.toLowerCase()));
        const born = d.born_id ? ppl[d.born_id] : null;
        w.querySelector('[data-vf-body]').innerHTML = `<p class="vf-back">${btn(`← ${T('Tous les journaux')}`, 'data-vf-back="vf_grossesse"')}</p>
            <header class="vf-head"><h2>${born ? '👶' : '🤰'} ${esc(it.title)}</h2><p class="vf-big">${esc(born ? T('{name} est né(e).', {name: born.name || T('Sans nom')}) : g ? (g.before ? T('Les dates sont dans le futur : vérifie-les.') : T('{sa} SA + {d} j · {t}e trimestre · terme prévu le {due} (dans {left} jours)', {sa: String(g.sa), d: String(g.d), t: String(g.trimester), due: dFr(g.due), left: String(Math.max(0, g.left))})) : T('Donne la date des dernières règles ou la date présumée.'))}</p>
                ${g && !born ? `<p class="ui-hint">${esc(T('SA : semaines d’aménorrhée, comptées depuis les dernières règles. Le calcul habituel est à confirmer avec la sage-femme.'))}</p>` : ''}
                <p class="muted">${esc((d.parents || []).map(x => nameOf(ppl, x)).join(' ' + T('et') + ' '))}</p><div class="vf-acts">${btn(`✎ ${T('Modifier')}`, 'data-vf-gro-edit')}${btn(`🗑 ${T('Supprimer')}`, 'data-vf-del-top="vf_grossesse"', 'secondary danger')}</div></header>
            <div class="vf-grid">
            ${sec('👶', born ? 'Le livre de naissance' : 'Le bébé est né', born ? `<p>${esc(T('Sa fiche est créée et reliée à ses parents. Le livre de naissance continue dans les trésors :'))}</p><div class="vf-acts vf-col">${btn(`↗ ${T('Ouvrir sa fiche')}`, `data-vf-person="${d.born_id}"`, '')}${btn(`🌟 ${T('Les premières fois')}`, 'data-vf-tresor="premieres-fois"')}${btn(`👶 ${T('La lettre au futur bébé')}`, 'data-vf-tresor="lettre-bebe"')}${btn(`💌 ${T('La lettre « tes ancêtres » pour un nouveau-né')}`, 'data-vf-tresor="tes-ancetres"')}</div>`
                : `<p>${esc(T('Le jour venu, sa fiche se crée en un clic, reliée à ses parents (↶ Annuler possible).'))}</p>${btn(`👶 ${T('Le bébé est né')}`, 'data-vf-born', '')}`)}
            ${sec('📅', 'Les semaines', `<form class="vf-form" data-vf-week-form data-lc-nosubmit><span class="vf-inline"><label>${esc(T('Semaine (SA)'))}<input type="number" name="sa" min="0" max="45" value="${esc(g && !g.before ? g.sa : '')}"></label></span><textarea name="note" rows="2" maxlength="6000" placeholder="${esc(T('Les premiers coups de pied, une envie, un rendez-vous…'))}" aria-label="${esc(T('Note de la semaine'))}"></textarea>${btn(`＋ ${T('Noter')}`, 'data-vf-week-add', '')}</form>
                ${weeks.length ? `<ul class="vf-list">${weeks.map(x => `<li data-vf-row="${x.id}"><b>${esc(T('{n} SA', {n: String(x.data?.sa || 0)}))}</b> <span class="vf-text">${esc(x.data?.note)}</span>${btn('🗑', `data-vf-del="${x.id}" aria-label="${esc(T('Supprimer'))}"`)}</li>`).join('')}</ul>` : empty('Aucune semaine notée.', '📅')}`)}
            ${sec('🩻', 'Échographies', `<label class="vf-file">${esc(T('＋ Ajouter une image'))}<input type="file" accept="image/jpeg,image/png,image/webp" data-vf-echo-file></label><p class="ui-hint">${esc(T('Gardée dans ce journal seulement, pas dans les médias : elle ne part dans aucun export.'))}</p>
                ${echos.length ? `<div class="vf-thumbs">${echos.map(x => `<figure data-vf-row="${x.id}">${x.data?.img ? `<img src="${esc(x.data.img)}" alt="${esc(T('Échographie de {n} SA', {n: String(x.data?.sa || 0)}))}">` : ''}<figcaption>${esc(T('{n} SA', {n: String(x.data?.sa || 0)}))} ${btn('🗑', `data-vf-del="${x.id}" aria-label="${esc(T('Supprimer'))}"`)}</figcaption></figure>`).join('')}</div>` : ''}`)}
            ${sec('✍️', 'Les prénoms envisagés', `<form class="vf-inline" data-vf-name-form data-lc-nosubmit><input name="n" maxlength="60" placeholder="${esc(T('Un prénom'))}" aria-label="${esc(T('Un prénom'))}"><select name="sex" aria-label="${esc(T('Pour'))}"><option value="">${esc(T('Fille ou garçon'))}</option><option value="f">${esc(T('Fille', {ctx: 'girl'}))}</option><option value="m">${esc(T('Garçon'))}</option></select>${btn(`＋ ${T('Ajouter')}`, 'data-vf-name-add', '')}</form>
                ${names.length ? `<ul class="vf-chips">${names.map((n, i) => `<li><button type="button" class="vf-chip${n.fav ? ' is-fav' : ''}" data-vf-name-fav="${i}" aria-pressed="${n.fav ? 'true' : 'false'}">${n.fav ? '⭐ ' : ''}${esc(n.n)}</button><button type="button" class="vf-chip-x" data-vf-name-del="${i}" aria-label="${esc(T('Retirer {n}', {n: n.n}))}">×</button></li>`).join('')}</ul>` : ''}
                <details class="vf-adv"><summary>🌳 ${esc(T('Les prénoms qui reviennent dans l’arbre'))} ▸</summary><p class="muted">${esc(T('Fille', {ctx: 'girl'}))} : ${sugg('f').map(x => `<button type="button" class="vf-chip" data-vf-name-pick="${esc(x.name)}" data-sex="f">${esc(x.name)} ×${x.n}</button>`).join(' ') || '—'}</p><p class="muted">${esc(T('Garçon'))} : ${sugg('m').map(x => `<button type="button" class="vf-chip" data-vf-name-pick="${esc(x.name)}" data-sex="m">${esc(x.name)} ×${x.n}</button>`).join(' ') || '—'}</p>
                <div class="vf-acts">${btn(`👶 ${T('Des idées de prénoms pour un bébé')}`, 'data-vf-tresor="prenoms-bebe"')}${btn(`👶 ${T('Les prénoms qui sautent une génération')}`, 'data-vf-tresor="prenoms-sauts"')}</div></details>`)}
            </div>`;
        w._vf = {it, d, g, reload: () => groRender(w, id)};
    }
    function bornDialog(w) {
        const {it, d} = w._vf, fav = (d.names || []).find(n => n.fav) || (d.names || [])[0];
        ext.openDialog({eyebrow: '👶', title: T('Le bébé est né'), submitLabel: T('Créer sa fiche'),
            body: `<div class="vf-form"><div class="vf-2"><label>${esc(T('Prénom'))}<input name="first_name" maxlength="120" required value="${esc(fav?.n || '')}"></label><label>${esc(T('Nom', {ctx: 'surname'}))}<input name="last_name" maxlength="120" placeholder="${esc(T('Comme le premier parent'))}"></label></div>
                <div><span class="pk-lab">${esc(T('Sexe'))}</span>${radios('gender', [['female', SENS('Fille', 'girl')], ['male', 'Garçon'], ['unknown', 'Ne pas le dire']], fav?.sex === 'm' ? 'male' : fav?.sex === 'f' ? 'female' : 'unknown')}</div>
                <div class="vf-2"><label>${esc(T('Date de naissance'))}<input name="birth_date" value="${esc(dFr(today()))}" maxlength="60"></label><label>${esc(T('Lieu de naissance'))}<input name="birth_place" maxlength="200"></label></div>
                <p class="ui-hint">${esc(T('La fiche est créée vivante, donc masquée en consultation et dans les exports pour partager, comme toutes les fiches de vivants.'))}</p></div>`,
            onSubmit: async form => {
                const first = valOf(form, 'first_name').trim(); if (!first) return UI().fail ? UI().fail(form.elements.first_name, T('Donne le prénom du bébé.')) : false;
                const r = await post('born', {id: it.id, first_name: first, last_name: valOf(form, 'last_name'), gender: form.querySelector('[name=gender]:checked')?.value || 'unknown', birth_date: valOf(form, 'birth_date'), birth_place: valOf(form, 'birth_place')});
                window.dispatchEvent(new Event('lcnda:data-changed'));
                undo(T('👶 Fiche du bébé créée'), async () => { await post('born_undo', {id: it.id}); window.dispatchEvent(new Event('lcnda:data-changed')); w._vf.reload(); });
                void r; w._vf.reload();
            }});
    }
    /** une image d'échographie, réduite (1200 px au plus, JPEG) dans le navigateur avant d'être gardée */
    const shrink = file => new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); let q = 0.82, out = c.toDataURL('image/jpeg', q); while (out.length > 850000 && q > 0.3) { q -= 0.15; out = c.toDataURL('image/jpeg', q); } res(out); }; img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(T('Image illisible.'))); }; img.src = url; });

    /* ═════════ 📏 La toise des enfants ═════════ */
    const COLORS = ['#055dff', '#c2410c', '#15803d', '#7c3aed', '#b91c1c', '#0e7490'];
    RENDER.vf_toise = async token => {
        const w = ws(); if (!w) return;
        if (RO()) { w.innerHTML = `<section class="page vf-page">${pageHead('La toise des enfants', '📏', 'Comme la marque au crayon sur le chambranle de la porte.')}${lock()}</section>`; return; }
        w.innerHTML = `<section class="page vf-page">${pageHead('La toise des enfants', '📏', 'La taille et le poids des enfants au fil des ans, comme la marque au crayon sur le chambranle de la porte. Jamais de comparaison avec une « norme » : seulement la famille.')}<div data-vf-body></div></section>`;
        let D; try { D = await get('toise'); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = esc(e.message); return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const ppl = D.people || {}, items = D.items || [];
        const groups = new Map(); items.forEach(m => { const k = m.person_id ? `p${m.person_id}` : `n${m.child}`; if (!groups.has(k)) groups.set(k, {key: k, pid: m.person_id, name: m.person_id ? nameOf(ppl, m.person_id) : (m.child || T('Sans nom')), list: []}); groups.get(k).list.push(m); });
        const series = g => K.growth(g.list, g.pid ? (/^\d{4}-\d{2}-\d{2}$/.test(ppl[g.pid]?.birth || '') ? ppl[g.pid].birth : '') : '');
        const G = [...groups.values()].map(g => ({...g, s: series(g)}));
        const byPid = new Map(G.filter(g => g.pid).map(g => [g.pid, g]));
        const cmpLines = g => { if (!g.pid) return []; const par = (D.parents?.[g.pid] || []).map(x => byPid.get(x)).filter(Boolean).map(x => ({id: x.pid, name: x.name, series: x.s})); return K.sameAge(g.s, par); };
        const withAge = G.filter(g => g.s.some(x => x.age !== null && x.cm));
        const chart = growthSvg(withAge);
        w.querySelector('[data-vf-body]').innerHTML = `<div class="vf-grid">
            ${sec('＋', 'Une mesure', `<form class="vf-form" data-vf-toise-form data-lc-nosubmit><div><span class="pk-lab">${esc(T('L’enfant (dans l’arbre)'))}</span>${picker('person_id')}</div><label>${esc(T('ou son prénom seulement'))}<input name="child" maxlength="60"></label>
                <div class="vf-3"><label>${esc(T('Date'))}<input type="date" name="date" value="${today()}"></label><label>${esc(T('Taille (cm)'))}<input name="cm" inputmode="decimal"></label><label>${esc(T('Poids (kg)'))}<input name="kg" inputmode="decimal"></label></div>
                <label>${esc(T('Un mot'))}<input name="note" maxlength="80"></label>${btn(`＋ ${T('Ajouter la mesure')}`, 'data-vf-toise-add', '')}
                <p class="ui-hint">${esc(T('Pour comparer « au même âge », note aussi les mesures d’enfance des parents (une vieille toise, un carnet de santé) avec leur date de l’époque.'))}</p></form>`)}
            ${sec('📈', 'La courbe', `${withAge.length ? `<div class="vf-chart" data-vf-chart>${chart}</div><div class="vf-acts">${btn(`🖨 ${T('Imprimer')}`, 'data-vf-toise-print')}${layoutBtn('data-vf-toise-layout')}</div>` : empty('La courbe se dessine quand l’enfant a une fiche avec sa date de naissance.', '📈')}<p class="ui-hint">${esc(T('Seulement la famille : aucune courbe « normale », aucun percentile.'))}</p>`)}
            </div>
            ${G.length ? G.map((g, i) => { const cmp = cmpLines(g); return sec('📏', g.name, `<span class="vf-dot" data-c="${i % COLORS.length}" aria-hidden="true"></span>${cmp.length ? `<ul class="vf-list vf-cmp">${cmp.slice(-4).map(c => `<li>${esc(T('À {a} ans, {child} mesurait {v} cm ; {parent}, {pv} cm au même âge.', {a: String(Math.round(c.age * 10) / 10).replace('.', ','), child: g.name, v: String(c.child).replace('.', ','), parent: c.parentName, pv: String(c.v).replace('.', ',')}))}</li>`).join('')}</ul>` : ''}
                <div class="vf-table-wrap"><table class="vf-table"><thead><tr><th>${esc(T('Date'))}</th><th>${esc(T('Âge'))}</th><th>${esc(T('Taille', {ctx: 'height'}))}</th><th>${esc(T('Poids'))}</th><th><span class="sr-only">${esc(T('Supprimer'))}</span></th></tr></thead><tbody>${g.s.map(m => `<tr><td>${esc(dFr(m.date))}</td><td>${m.age !== null ? esc(T('{n} ans', {n: String(m.age).replace('.', ',')})) : '—'}</td><td>${m.cm ? esc(`${String(m.cm).replace('.', ',')} cm`) : '—'}</td><td>${m.kg ? esc(`${String(m.kg).replace('.', ',')} kg`) : '—'}</td><td>${btn('🗑', `data-vf-toise-del="${m.id}" aria-label="${esc(T('Supprimer'))}"`)}</td></tr>`).join('')}</tbody></table></div>
                ${g.pid ? '' : `<p class="ui-hint">${esc(T('Mesures sans fiche (notées dans le trésor 📏 La toise) : sans date de naissance, pas de courbe par âge.'))}</p>`}`); }).join('') : empty('Aucune mesure pour l’instant.', '📏')}`;
        w._vf = {chart, G};
    };
    function growthSvg(G) {
        const W = 640, H = 360, L = 50, B = 40, pts = G.flatMap(g => g.s.filter(x => x.age !== null && x.cm));
        if (!pts.length) return '';
        const maxA = Math.max(2, Math.ceil(Math.max(...pts.map(p => p.age)) + 0.5)), minC = Math.max(0, Math.floor(Math.min(...pts.map(p => p.cm)) / 10) * 10 - 10), maxC = Math.ceil(Math.max(...pts.map(p => p.cm)) / 10) * 10 + 10;
        const x = a => L + (a / maxA) * (W - L - 16), y = c => H - B - ((c - minC) / (maxC - minC)) * (H - B - 16);
        let s = ''; for (let c = minC; c <= maxC; c += 10) s += `<line x1="${L}" x2="${W - 16}" y1="${y(c)}" y2="${y(c)}" stroke="currentColor" opacity=".15"/><text x="${L - 6}" y="${y(c) + 4}" font-size="11" text-anchor="end" fill="currentColor">${c}</text>`;
        for (let a = 0; a <= maxA; a += maxA > 12 ? 2 : 1) s += `<text x="${x(a)}" y="${H - B + 16}" font-size="11" text-anchor="middle" fill="currentColor">${a}</text>`;
        s += `<text x="${W / 2}" y="${H - 6}" font-size="12" text-anchor="middle" fill="currentColor">${esc(T('âge (ans)'))}</text><text x="12" y="14" font-size="12" fill="currentColor">${esc(T('cm'))}</text>`;
        G.forEach((g, i) => { const l = g.s.filter(p => p.age !== null && p.cm); if (!l.length) return; const col = COLORS[i % COLORS.length];
            s += `<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${l.map(p => `${x(p.age).toFixed(1)},${y(p.cm).toFixed(1)}`).join(' ')}"/>${l.map(p => `<circle cx="${x(p.age).toFixed(1)}" cy="${y(p.cm).toFixed(1)}" r="4" fill="${col}"><title>${esc(`${g.name} · ${String(p.age).replace('.', ',')} · ${p.cm} cm`)}</title></circle>`).join('')}<text x="${(x(l[l.length - 1].age) - 4).toFixed(1)}" y="${(y(l[l.length - 1].cm) - 8).toFixed(1)}" font-size="12" font-weight="700" fill="${col}" text-anchor="end">${esc(g.name)}</text>`; });
        return svgFrame(W, H, s, T('La toise de la famille'));
    }

    /* ═════════ 🌱 Semences et plantes transmises ═════════ */
    const HOW = [['graines', 'Graines', 'faciles à partager et à garder', 'à ressemer chaque année'], ['bouture', 'Bouture', 'la même plante, à l’identique', 'pas toutes les plantes s’y prêtent'], ['plant', 'Plant ou pied', 'prêt à planter', 'plus encombrant à donner'], ['greffe', 'Greffe', 'pour les arbres fruitiers', 'demande un porte-greffe'], ['division', 'Division de touffe', 'simple pour les vivaces', 'seulement pour les plantes en touffe']];
    const HOWL = Object.fromEntries(HOW.map(h => [h[0], h[1]]));
    RENDER.vf_semences = async token => {
        const w = ws(); if (!w) return; const id = cur.vf_semences || 0;
        w.innerHTML = `<section class="page vf-page">${pageHead('Semences et plantes transmises', '🌱', 'Le haricot de la grand-mère, le rosier bouturé de maison en maison : d’où vient la plante, qui l’a donnée à qui, quand semer.', RO() ? [] : [btn(`＋ ${T('Nouvelle plante')}`, 'data-vf-plant-new', '')])}<div data-vf-body></div></section>`;
        let D; try { D = await get('plantes'); } catch (e) { w.querySelector('[data-vf-body]').innerHTML = esc(e.message); return; }
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        const plants = D.items || [], gifts = D.gifts || [], ppl = D.people || {}, m = new Date().getMonth() + 1;
        if (id && plants.some(p => p.id === id)) return plantRender(w, plants.find(p => p.id === id), gifts.filter(g => g.parent_id === id), ppl);
        const sow = K.sowNow(plants.map(p => ({id: p.id, title: p.title, sow: p.data?.sow || []})), m), harvest = K.sowNow(plants.map(p => ({id: p.id, title: p.title, harvest: p.data?.harvest || []})), m, 'harvest');
        w.querySelector('[data-vf-body]').innerHTML = `${sow.length || harvest.length ? `<p class="vf-badges">${sow.length ? `<span class="vf-badge is-ok">🌱 ${esc(T('À semer en {m} : {list}', {m: T(MONTHS[m - 1]), list: sow.map(x => x.title).join(', ')}))}</span>` : ''}${harvest.length ? `<span class="vf-badge">🧺 ${esc(T('À récolter en {m} : {list}', {m: T(MONTHS[m - 1]), list: harvest.map(x => x.title).join(', ')}))}</span>` : ''}</p>` : ''}
            ${plants.length ? `<div class="vf-cards">${plants.map(p => `<article class="vf-card"><button type="button" class="vf-card-open" data-vf-open-plant="${p.id}"><span class="vf-card-ico" aria-hidden="true">🌱</span><b>${esc(p.title)}</b><small>${esc([p.data?.variety, p.person_id ? nameOf(ppl, p.person_id) : '', T('{n} dons', {n: String(gifts.filter(g => g.parent_id === p.id).length)})].filter(Boolean).join(' · '))}</small></button></article>`).join('')}</div>` : empty('Aucune plante pour l’instant.', '🌱')}
            ${sec('🌳', 'Aussi dans les Trésors', `${(D.planted || []).length ? `<ul class="vf-list">${D.planted.map(t => `<li>🌳 ${esc(t.title)} ${t.species ? `<small class="muted">${esc(t.species)}</small>` : ''}</li>`).join('')}</ul>` : ''}<div class="vf-acts">${btn(`🌳 ${T('Les arbres plantés pour les naissances')}`, 'data-vf-tresor="arbres-plantes"')}${btn(`🏡 ${T('Les plantes des villages d’origine')}`, 'data-vf-tresor="herbier"')}</div>`)}`;
    };
    function plantDialog(p = null) {
        const d = p?.data || {}, months = (n, sel) => `<div class="vf-months">${MONTHS.map((mo, i) => `<label class="checkbox-line"><input type="checkbox" name="${n}" value="${i + 1}"${(sel || []).includes(i + 1) ? ' checked' : ''}> ${esc(T(mo).slice(0, 4))}</label>`).join('')}</div>`;
        return ext.openDialog({eyebrow: '🌱 ' + T('PLANTE TRANSMISE'), title: p ? T('Modifier la plante') : T('Nouvelle plante'), wide: true,
            body: `<div class="vf-form"><div class="vf-2"><label>${esc(T('Nom de la plante'))}<input name="title" maxlength="200" required value="${esc(p?.title || '')}" placeholder="${esc(T('Haricot de grand-mère'))}"></label><label>${esc(T('Variété'))}<input name="variety" maxlength="160" value="${esc(d.variety || '')}"></label></div>
                <label>${esc(T('D’où vient-elle ?'))}<textarea name="origin" rows="2" maxlength="1000">${esc(d.origin || '')}</textarea></label>
                <div class="vf-2"><div><span class="pk-lab">${esc(T('La personne d’origine'))}</span>${picker('person_id', p?.person_id || null)}</div><div><span class="pk-lab">${esc(T('Le lieu'))}</span>${picker('place_id', d.place_id || null, 'place')}</div></div>
                <div><span class="pk-lab">${esc(T('Comment se transmet-elle ?'))}</span>${radios('how', HOW, d.how || 'graines')}</div>
                <div><span class="pk-lab">${esc(T('Quand semer ou planter'))}</span>${months('sow', d.sow)}</div>
                <details class="vf-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary><div><span class="pk-lab">${esc(T('Quand récolter'))}</span>${months('harvest', d.harvest)}</div><label>${esc(T('Notes'))}<textarea name="note" rows="2" maxlength="4000">${esc(d.note || '')}</textarea></label></details></div>`,
            onSubmit: async form => {
                const title = valOf(form, 'title').trim(); if (!title) return UI().fail ? UI().fail(form.elements.title, T('Donne le nom de la plante (ex. Haricot de grand-mère).')) : false;
                const r = await post('save', {kind: 'plante', id: p?.id || 0, title, person_id: Number(valOf(form, 'person_id')) || 0, data: {variety: valOf(form, 'variety'), origin: valOf(form, 'origin'), place_id: Number(valOf(form, 'place_id')) || 0, how: form.querySelector('[name=how]:checked')?.value || 'graines',
                    sow: [...form.querySelectorAll('[name=sow]:checked')].map(x => Number(x.value)), harvest: [...form.querySelectorAll('[name=harvest]:checked')].map(x => Number(x.value)), note: valOf(form, 'note')}});
                openList('vf_semences', r.id);
            }});
    }
    function plantRender(w, p, gifts, ppl) {
        const d = p.data || {}, who = (id, name) => (id ? nameOf(ppl, id) : name || '—');
        const tree = K.cuttingsTree(gifts.map(g => ({id: g.id, parent: g.data?.parent || null, date: g.date, from: who(g.data?.from_id, g.data?.from_name), to: who(g.data?.to_id, g.data?.to_name), how: g.data?.how})));
        const svg = cuttingsSvg(p, tree, who(p.person_id, ''));
        w.querySelector('[data-vf-body]').innerHTML = `<p class="vf-back">${btn(`← ${T('Toutes les plantes')}`, 'data-vf-back="vf_semences"')}</p>
            <header class="vf-head"><h2>🌱 ${esc(p.title)}</h2><p class="muted">${esc([d.variety, T(HOWL[d.how] || ''), d.sow?.length ? T('semer en {m}', {m: d.sow.map(x => T(MONTHS[x - 1])).join(', ')}) : ''].filter(Boolean).join(' · '))}</p>${d.origin ? `<p class="vf-text">${esc(d.origin)}</p>` : ''}
                ${RO() ? '' : `<div class="vf-acts">${btn(`✎ ${T('Modifier')}`, 'data-vf-plant-edit')}${btn(`🗑 ${T('Supprimer')}`, 'data-vf-del-top="vf_semences"', 'secondary danger')}</div>`}</header>
            <div class="vf-grid">
            ${RO() ? '' : sec('🤝', 'Qui l’a donnée à qui', `<form class="vf-form" data-vf-gift-form data-lc-nosubmit><div class="vf-2"><div><span class="pk-lab">${esc(T('De'))}</span>${picker('from_id')}<input name="from_name" maxlength="160" placeholder="${esc(T('ou un nom'))}" aria-label="${esc(T('De'))}"></div><div><span class="pk-lab">${esc(T('À'))}</span>${picker('to_id')}<input name="to_name" maxlength="160" placeholder="${esc(T('ou un nom'))}" aria-label="${esc(T('À'))}"></div></div>
                <div class="vf-3"><label>${esc(T('Date'))}<input type="date" name="date"></label><label>${esc(T('Comment'))}<select name="how">${HOW.map(([v, l]) => `<option value="${v}">${esc(T(l))}</option>`).join('')}</select></label><label>${esc(T('Venue du don'))}<select name="parent"><option value="">${esc(T('de l’origine'))}</option>${gifts.map(g => `<option value="${g.id}">${esc(`${who(g.data?.from_id, g.data?.from_name)} → ${who(g.data?.to_id, g.data?.to_name)}`)}</option>`).join('')}</select></label></div>
                ${btn(`＋ ${T('Ajouter ce don')}`, 'data-vf-gift-add', '')}</form>`)}
            ${sec('🌿', 'L’arbre des boutures', `${gifts.length ? `<div class="vf-chart">${svg}</div><ul class="vf-list">${gifts.map(g => `<li data-vf-row="${g.id}">${esc(`${who(g.data?.from_id, g.data?.from_name)} → ${who(g.data?.to_id, g.data?.to_name)}`)} <small class="muted">${esc([dFr(g.date), T(HOWL[g.data?.how] || '')].filter(Boolean).join(' · '))}</small>${RO() ? '' : btn('🗑', `data-vf-del="${g.id}" aria-label="${esc(T('Supprimer'))}"`)}</li>`).join('')}</ul><div class="vf-acts">${btn(`🖨 ${T('Imprimer')}`, 'data-vf-plant-print')}${layoutBtn('data-vf-plant-layout')}</div>` : empty('Aucun don noté : qui l’a donnée à qui ?', '🤝')}`)}
            </div>`;
        w._vf = {p, svg, reload: () => RENDER.vf_semences()};
    }
    function cuttingsSvg(p, tree, origin) {
        const rows = []; const walk = (l, depth) => l.forEach(n => { rows.push({n, depth}); walk(n.kids, depth + 1); }); walk(tree, 1);
        const W = 620, H = 50 + rows.length * 40, bx = d => 20 + d * 34;
        let s = `<rect x="10" y="8" width="${Math.min(360, W - 20)}" height="30" fill="#e8f5e9" stroke="#111"/><text x="20" y="28" font-size="13" font-weight="700">🌱 ${esc(p.title)}${origin && origin !== '—' ? ` · ${esc(origin)}` : ''}</text>`;
        const yOf = new Map(); rows.forEach((r, i) => yOf.set(r.n.id, 50 + i * 40));
        rows.forEach(r => { const y = yOf.get(r.n.id), py = r.n.parent && yOf.has(r.n.parent) ? yOf.get(r.n.parent) + 15 : 38, x = bx(r.depth);
            s += `<path d="M${x - 14} ${py} V${y + 14} H${x}" fill="none" stroke="#15803d" stroke-width="2"/><rect x="${x}" y="${y}" width="${Math.min(380, W - x - 10)}" height="28" fill="#fff" stroke="#111"/><text x="${x + 8}" y="${y + 19}" font-size="12">${esc(`${r.n.from} → ${r.n.to}${r.n.date ? ` (${String(r.n.date).slice(0, 4)})` : ''}`)}</text>`; });
        return svgFrame(W, H, s, T('L’arbre des boutures de {name}', {name: p.title}));
    }

    /* ═════════ Les clics et les formulaires de ces pages ═════════ */
    const reloadCur = () => { const st = A().state; if (st?.module === 'listes' && ext.vieFamilleRender[st.listType]) ext.vieFamilleRender[st.listType](++st.workspaceToken); };
    const delRow = async (id, msg) => { try { await post('delete', {id}); } catch (e) { return toast(e.message, 'error'); } const w = ws(); (w?._vf?.reload || reloadCur)(); undo(msg || T('Supprimé'), async () => { await post('restore', {id}); (ws()?._vf?.reload || reloadCur)(); }); };
    const busy = new WeakSet(); // double clic sur « ＋ Ajouter » : une seule fois
    document.addEventListener('click', async e => {
        const t = e.target; if (!t.closest || !t.closest('#workspace .vf-page, dialog')) return;
        const w = ws(), V = w?._vf, q = s => t.closest(s), btn = q('button'); if (btn && busy.has(btn)) return; if (btn) busy.add(btn);
        try {
            if (q('[data-vf-back]')) return openList(q('[data-vf-back]').dataset.vfBack, 0);
            if (q('[data-vf-tresor]')) return tresor(q('[data-vf-tresor]').dataset.vfTresor);
            if (q('[data-vf-person]')) { const id = Number(q('[data-vf-person]').dataset.vfPerson); return A().openPersonById ? A().openPersonById(id) : A().selectPerson?.(id); }
            if (RO()) return;
            if (q('[data-vf-fete-new]')) return feteDialog();
            if (q('[data-vf-open-fete]')) return openList('vf_fetes', Number(q('[data-vf-open-fete]').dataset.vfOpenFete));
            if (q('[data-vf-fete-edit]') && V?.f) return feteDialog(V.f);
            if (q('[data-vf-deuil-new]')) return deuilDialog();
            if (q('[data-vf-open-deuil]')) return openList('vf_deuil', Number(q('[data-vf-open-deuil]').dataset.vfOpenDeuil));
            if (q('[data-vf-deuil-edit]') && V?.it) return deuilDialog(V.it);
            if (q('[data-vf-gro-new]')) return groDialog();
            if (q('[data-vf-open-gro]')) return openList('vf_grossesse', Number(q('[data-vf-open-gro]').dataset.vfOpenGro));
            if (q('[data-vf-gro-edit]') && V?.it) return groDialog(V.it);
            if (q('[data-vf-born]') && V?.it) return bornDialog(w);
            if (q('[data-vf-plant-new]')) return plantDialog();
            if (q('[data-vf-open-plant]')) return openList('vf_semences', Number(q('[data-vf-open-plant]').dataset.vfOpenPlant));
            if (q('[data-vf-plant-edit]') && V?.p) return plantDialog(V.p);
            if (q('[data-vf-del-top]')) { const top = V?.f || V?.it || V?.p, list = q('[data-vf-del-top]').dataset.vfDelTop; if (!top) return; await post('delete', {id: top.id}); openList(list, 0); return undo(T('Supprimé'), async () => { await post('restore', {id: top.id}); openList(list, top.id); }); }
            if (q('[data-vf-del]')) return delRow(Number(q('[data-vf-del]').dataset.vfDel));
            // 🎉
            if (q('[data-vf-guest-add]')) { const v = Number(valOf(w.querySelector('[data-vf-add-guest]'), 'guest')) || 0; if (!v) return toast(T('Choisis une personne de l’arbre.'), 'error'); if (V.guests.some(g => g.person_id === v)) return toast(T('Déjà invité.')); await post('save', {kind: 'fete_guest', parent_id: V.f.id, person_id: v, data: {reply: '', count: 1}}); return V.reload(); }
            if (q('[data-vf-guest-free]')) { const i = w.querySelector('[data-vf-guest-name]'), n = i.value.trim(); if (!n) return UI().fail ? UI().fail(i, T('Écris un nom.')) : null; await post('save', {kind: 'fete_guest', parent_id: V.f.id, data: {name: n, reply: '', count: 1}}); return V.reload(); }
            if (q('[data-vf-guest-close]')) return closeFamilyDialog(w);
            if (q('[data-vf-task-add]')) { const f = w.querySelector('[data-vf-task-form]'); const tt = f.elements.title.value.trim(); if (!tt) return UI().fail ? UI().fail(f.elements.title, T('Dis quelle tâche (ex. réserver la salle).')) : null; await post('save', {kind: 'fete_task', parent_id: V.f.id, title: tt, data: {who: f.elements.who.value, done: false}}); return V.reload(); }
            if (q('[data-vf-budget-add]')) { const f = w.querySelector('[data-vf-budget-form]'); const tt = f.elements.title.value.trim(); if (!tt) return UI().fail ? UI().fail(f.elements.title, T('Dis à quoi sert cette dépense (ex. traiteur).')) : null; await post('save', {kind: 'fete_budget', parent_id: V.f.id, title: tt, data: {planned: f.elements.planned.value, spent: 0}}); return V.reload(); }
            if (q('[data-vf-livret]')) { const L = await livret(w); return printHtml(V.f.title, L.body); }
            if (q('[data-vf-livret-layout]')) { const L = await livret(w); return toLayout(V.f.title, L.svg, [[dFr(V.f.date), V.d.place].filter(Boolean).join(' · ')]); }
            if (q('[data-vf-cous-open]')) return ext.cousinade?.open?.(Number(q('[data-vf-cous-open]').dataset.vfCousOpen));
            if (q('[data-vf-cous-new]')) return ext.cousinade?.create?.();
            // 🕯️
            if (q('[data-vf-mem-add]')) { const f = w.querySelector('[data-vf-mem-form]'); if (!f.elements.text.value.trim()) return UI().fail ? UI().fail(f.elements.text, T('Écris le souvenir.')) : null; await post('save', {kind: 'deuil_mem', parent_id: V.it.id, date: today(), data: {text: f.elements.text.value, by: f.elements.by.value}}); return V.reload(); }
            if (q('[data-vf-msg-add]')) { const f = w.querySelector('[data-vf-msg-form]'); if (!f.elements.from.value.trim() && !f.elements.text.value.trim()) return UI().fail ? UI().fail(f.elements.from, T('Dis de qui vient le message.')) : null; await post('save', {kind: 'deuil_msg', parent_id: V.it.id, date: today(), data: {from: f.elements.from.value, how: f.elements.how.value, text: f.elements.text.value}}); return V.reload(); }
            // 🤰
            if (q('[data-vf-week-add]')) { const f = w.querySelector('[data-vf-week-form]'); await post('save', {kind: 'gro_week', parent_id: V.it.id, date: today(), data: {sa: Number(f.elements.sa.value) || 0, note: f.elements.note.value}}); return V.reload(); }
            const names = V?.d?.names ? [...V.d.names] : [];
            const saveNames = async (list, msg) => { const before = V.d.names || []; await post('save', {kind: 'grossesse', id: V.it.id, title: V.it.title, data: {...V.d, names: list}}); V.reload(); if (msg) undo(msg, async () => { await post('save', {kind: 'grossesse', id: V.it.id, title: V.it.title, data: {...V.d, names: before}}); V.reload(); }); };
            if (q('[data-vf-name-add]')) { const f = w.querySelector('[data-vf-name-form]'); const n = f.elements.n.value.trim(); if (!n) return UI().fail ? UI().fail(f.elements.n, T('Écris un prénom.')) : null; return saveNames([...names, {n, sex: f.elements.sex.value, fav: false}]); }
            if (q('[data-vf-name-pick]')) { const b = q('[data-vf-name-pick]'); return saveNames([...names, {n: b.dataset.vfNamePick, sex: b.dataset.sex || '', fav: false}]); }
            if (q('[data-vf-name-fav]')) { const i = Number(q('[data-vf-name-fav]').dataset.vfNameFav); names[i] = {...names[i], fav: !names[i].fav}; return saveNames(names); }
            if (q('[data-vf-name-del]')) { const i = Number(q('[data-vf-name-del]').dataset.vfNameDel), n = names[i]?.n; names.splice(i, 1); return saveNames(names, T('Prénom retiré : {n}', {n})); }
            // 📏
            if (q('[data-vf-toise-add]')) { const f = w.querySelector('[data-vf-toise-form]'); const pid = Number(valOf(f, 'person_id')) || 0; if (!pid && !f.elements.child.value.trim()) return UI().fail ? UI().fail(f.elements.child, T('Choisis l’enfant (ou écris son prénom).')) : null;
                await post('toise_save', {person_id: pid, child: f.elements.child.value, date: f.elements.date.value, cm: f.elements.cm.value, kg: f.elements.kg.value, note: f.elements.note.value}); toast(T('Mesure ajoutée.'), 'success'); return reloadCur(); }
            if (q('[data-vf-toise-del]')) { const r = await post('toise_delete', {id: Number(q('[data-vf-toise-del]').dataset.vfToiseDel)}); reloadCur(); return undo(T('Mesure supprimée.'), async () => { await post('toise_restore', {row: r.row}); reloadCur(); }); }
            if (q('[data-vf-toise-print]') && V?.chart) return printHtml(T('La toise de la famille'), `<h1>${esc(T('La toise de la famille'))}</h1>${V.chart}`);
            if (q('[data-vf-toise-layout]') && V?.chart) return toLayout(T('La toise de la famille'), V.chart);
            // 🌱
            if (q('[data-vf-gift-add]')) { const f = w.querySelector('[data-vf-gift-form]'); const to = Number(valOf(f, 'to_id')) || 0; if (!to && !f.elements.to_name.value.trim()) return UI().fail ? UI().fail(f.elements.to_name, T('Dis à qui la plante a été donnée.')) : null;
                await post('save', {kind: 'plante_gift', parent_id: V.p.id, date: f.elements.date.value, data: {from_id: Number(valOf(f, 'from_id')) || 0, from_name: f.elements.from_name.value, to_id: to, to_name: f.elements.to_name.value, how: f.elements.how.value, parent: Number(f.elements.parent.value) || 0}}); return openList('vf_semences', V.p.id); }
            if (q('[data-vf-plant-print]') && V?.svg) return printHtml(V.p.title, `<h1>🌱 ${esc(V.p.title)}</h1>${V.svg}`);
            if (q('[data-vf-plant-layout]') && V?.svg) return toLayout(V.p.title, V.svg);
        } catch (err) { toast(err?.message || String(err), 'error'); } finally { busy.delete(btn); }
    });
    document.addEventListener('change', async e => {
        const t = e.target; if (!t.closest?.('#workspace .vf-page') || RO()) return;
        const w = ws(), V = w?._vf, row = t.closest('[data-vf-row]'), id = Number(row?.dataset.vfRow) || 0;
        try {
            if (t.matches('[data-vf-g]') && V?.guests) { const g = V.guests.find(x => x.id === id); if (!g) return; await post('save', {kind: 'fete_guest', id, person_id: g.person_id || 0, data: {...g.data, [t.dataset.vfG]: t.value}}); g.data = {...g.data, [t.dataset.vfG]: t.value}; if (t.dataset.vfG !== 'diet') V.reload(); return; }
            if (t.matches('[data-vf-t]') && V?.tasks) { const x = V.tasks.find(y => y.id === id); if (!x) return; await post('save', {kind: 'fete_task', id, title: x.title, data: {...x.data, done: t.checked}}); return V.reload(); }
            if (t.matches('[data-vf-b]') && V?.budget) { const x = V.budget.find(y => y.id === id); if (!x) return; await post('save', {kind: 'fete_budget', id, title: x.title, data: {...x.data, [t.dataset.vfB]: t.value}}); return V.reload(); }
            if (t.matches('[data-vf-msg-ans]')) { const D = await get('item', {id: V.it.id}); const m = D.children.find(c => c.id === id); if (m) await post('save', {kind: 'deuil_msg', id, date: m.date, data: {...m.data, answered: t.checked}}); return; }
            if (t.matches('[data-vf-cous-link]') && V?.f && t.value) { await V.saveFete({cousinade_id: Number(t.value)}); return V.reload(); }
            if (t.matches('[data-vf-echo-file]') && t.files?.[0] && V?.it) { const img = await shrink(t.files[0]); await post('save', {kind: 'gro_echo', parent_id: V.it.id, date: today(), data: {img, sa: V.g && !V.g.before ? V.g.sa : 0}}); toast(T('Image gardée dans le journal.'), 'success'); return V.reload(); }
        } catch (err) { toast(err?.message || String(err), 'error'); }
    });

    /* ═════════ 🏡 Le widget du tableau de bord ═════════ */
    const DW = 'vf_widget';
    function regWidget() { const app = A(); if (!Array.isArray(app.defaultDashboardBlocks)) return false; if (!app.defaultDashboardBlocks.some(x => x[0] === DW)) { app.defaultDashboardBlocks.push([DW, '🏡 Vie de famille']); if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[DW] = '6'; if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[DW] = T('La prochaine fête, la grossesse en cours, ce qu’on sème ce mois-ci. Rien en consultation.'); } return true; }
    if (!regWidget()) document.addEventListener('DOMContentLoaded', regWidget, {once: true});
    ext.dashboard[DW] = {render: (index, widget, span) => {
        const id = 'vfw-' + Math.random().toString(36).slice(2, 9);
        setTimeout(async () => {
            const box = document.getElementById(id); if (!box) return;
            if (RO()) { box.innerHTML = `<p class="muted">${esc(T('🔒 Rien à montrer en consultation.'))}</p>`; return; }
            let d; try { d = await get('widget'); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
            const lines = [], m = new Date().getMonth() + 1;
            (d.fetes || []).forEach(f => lines.push(`<li><button type="button" class="link-button" data-vfw-go="vf_fetes" data-id="${f.id}">🎉 ${esc(f.title)}</button> <small class="muted">${esc(dFr(f.date))}</small></li>`));
            (d.grossesses || []).forEach(g => { const p = K.pregnancy(g.data || {}, today()); if (p && !p.before) lines.push(`<li><button type="button" class="link-button" data-vfw-go="vf_grossesse" data-id="${g.id}">🤰 ${esc(g.title)}</button> <small class="muted">${esc(T('{sa} SA · terme prévu le {d}', {sa: String(p.sa), d: dFr(p.due)}))}</small></li>`); });
            const sow = K.sowNow(d.plants || [], m); if (sow.length) lines.push(`<li><button type="button" class="link-button" data-vfw-go="vf_semences">🌱 ${esc(T('À semer en {m} : {list}', {m: T(MONTHS[m - 1]), list: sow.map(x => x.title).join(', ')}))}</button></li>`);
            (d.mourn || []).forEach(x => { const next = K.hardDates({death: /^\d{4}-\d{2}-\d{2}$/.test(x.death) ? x.death : '', birth: /^\d{4}-\d{2}-\d{2}$/.test(x.birth) ? x.birth : '', wedding: /^\d{4}-\d{2}-\d{2}$/.test(x.wedding) ? x.wedding : ''}, today(), 14, {holidays: []})[0]; if (next) lines.push(`<li><button type="button" class="link-button" data-vfw-go="vf_deuil" data-id="${x.id}">🕯️ ${esc(T('Une date difficile approche : {d}', {d: dFr(next.iso)}))}</button></li>`); });
            box.innerHTML = lines.length ? `<ul class="vf-list vf-w">${lines.join('')}</ul>` : `${window.LCNDA_APP.empty(T('Rien de prévu. 🎉 Organise une fête, 🌱 note une plante transmise…'))}`;
            box.addEventListener('click', e => { const b = e.target.closest('[data-vfw-go]'); if (b) openList(b.dataset.vfwGo, Number(b.dataset.id) || 0); });
        }, 0);
        return A().card(index, `🏡 ${T('Vie de famille')}`, '', `<div class="vf-wbox" id="${id}">${UI().spinner ? UI().spinner(T('Lecture…'), {inline: true}) : ''}</div>`, span);
    }};

    /* ═════════ ＋ sous les trésors qui existaient déjà : un renvoi vers la page qui les prolonge ═════════ */
    function enhance() {
        const X = ext.L23; if (!X?.enhance) return false;
        const link = (key, icon, title, note, list, label) => X.enhance(key, {id: `vf-${key}`, icon, title, note, render: box => { box.innerHTML = `<button type="button" class="button small secondary" data-vf-go-list="${list}">${esc(T(label))}</button>`; }});
        link('toise', '📏', 'La toise des enfants, la suite', 'Les mêmes mesures, reliées aux fiches : le poids, la courbe par âge, les parents au même âge (jamais de norme).', 'vf_toise', '📏 Ouvrir la toise des enfants');
        link('plan-table-cousins', '🎉', 'Organiser toute la fête', 'Invités tirés de l’arbre, réponses, tâches, budget et livret : dans 🎉 Fêtes de famille.', 'vf_fetes', '🎉 Fêtes de famille');
        link('arbres-plantes', '🌱', 'Les plantes transmises', 'Le haricot de la grand-mère, le rosier bouturé : qui l’a donnée à qui.', 'vf_semences', '🌱 Semences et plantes transmises');
        link('herbier', '🌱', 'Les plantes transmises', 'Le haricot de la grand-mère, le rosier bouturé : qui l’a donnée à qui.', 'vf_semences', '🌱 Semences et plantes transmises');
        ['premieres-fois', 'lettre-bebe', 'tes-ancetres'].forEach(k => link(k, '🤰', 'Le journal de grossesse', 'Les semaines, les échographies, les prénoms, puis la fiche du bébé en un clic.', 'vf_grossesse', '🤰 Ouvrir le journal de grossesse'));
        return true;
    }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-vf-go-list]'); if (b) { e.preventDefault(); openList(b.dataset.vfGoList, 0); } });
    let enhTries = 0; const enhTry = () => { if (!enhance() && ++enhTries < 40) setTimeout(enhTry, 250); };
    document.addEventListener('DOMContentLoaded', () => setTimeout(enhTry, 0), {once: true});
})();
