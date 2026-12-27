/**
 * ✨ Trésors — 🪄 « Créer son trésor » : l'atelier et ce qui l'entoure (maquette validée, écrans ② à ⑤).
 *  - « Par quoi commencer ? » : Trésor vierge (toujours en premier), mes trésors, recettes toutes prêtes, les trésors de l'app
 *    (« tout se change » : refaits en morceaux ; « en partie » : le cœur reste un seul morceau « tel quel »), importer un fichier.
 *  - L'atelier : à gauche les morceaux (recherche, par famille ; clic ou glisser), au centre l'aperçu en direct (écran, téléphone,
 *    papier ; ↑ ↓ ⧉ 🗑 et ↶ Annuler), à droite « Ce morceau » (d'où viennent les données, ordre et nombre, ce qu'on montre, style,
 *    ⇄ Changer en…) et « Tout le trésor » (nom, phrase, icône emoji, dossier, de qui il parle, mise à jour, 🎨 design, où le voir).
 *    Tout s'enregistre tout seul (« ✓ Enregistré ») ; ↶ ↷ ; « { } Variables ». Téléphone : trois onglets.
 *  - « Mes trésors » : modifier, ouvrir, dupliquer, renommer, ⤓ fichier (.lcnda-tresor.json : la forme seulement), 🗑 avec ↶ Annuler,
 *    🕘 versions (« ↺ Revenir » ; rien ne se perd).
 *  - 🔗 Partager, 🖨 imprimer (format, une page par morceau long, quiz cachés avec les réponses à la fin), ⤓ HTML / PNG, 📐 mise en page.
 *  🔒 Ce qui sort (impression, export, lien, consultation) : jamais de vivants ni de fiches confidentielles (ext.tresorMes, out).
 *  - 🧩 « Piocher des morceaux… » (famille « ✨ Un morceau d'un autre trésor ») : on ouvre un de ses trésors ou un trésor de l'app
 *    refait en morceaux (DECOMP), on coche des morceaux, on en ouvre un autre, on coche encore ; « Ajouter N morceaux » pose des
 *    COPIES (nouveaux numéros) après le morceau choisi, un seul « ↶ Annuler » pour tout ; chaque copie garde ses réglages, se change
 *    seule, et « Ce morceau » dit d'où elle vient (« venu de : … »). Les trésors d'où on pioche ne bougent pas.
 * API : LCNDA_EXT.tresorMesAtelier = {start, open, route, createFrom, share, exportHtml, exportPng, exportFile, importFile, toLayout, RECIPES, DECOMP, pickPieces}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const M = () => ext.tresorMes;
    const T = () => ext.tresors?.T;
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const clone = o => JSON.parse(JSON.stringify(o ?? null));
    const arr = v => (Array.isArray(v) ? v : []);
    const RO = () => M()?.RO?.() ?? document.body.classList.contains('is-kiosk');
    const toast = (m, k) => A().toast(m, k);
    const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:[️‍⃣]|\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator})*$/u;
    const ICONS = ['🪄', '🌾', '🏡', '⚓', '🕯️', '📜', '🌳', '🎂', '🗺️', '🔭', '📸', '👪', '🌻', '🏔️', '🌊', '🚂', '🧳', '🎉', '🍞', '🧵', '🔨', '🐄', '🌸', '⭐', '🎻', '📚', '🏰', '⛵', '🌙', '☀️', '🍂', '❄️', '💌', '🎁', '🧭', '🏛️', '🔢', '🎲', '✨', '🌌'];
    const GROUP_LABELS = [['memoire', '🕯️ Garder la mémoire'], ['decouvrir', '🔭 Découvrir'], ['jouer', '🎲 Jouer en famille'], ['creer', '🎨 Créer et fabriquer'], ['lieux', '🗺️ Lieux et voyages'], ['outils', '🧰 Outils malins']];
    const np = (k, x = {}) => M().newPiece(k, x);

    /* ═════════ Les recettes toutes prêtes et les trésors de l'app qui se démontent ═════════ */
    const RECIPES = [
        {key: 'portrait', icon: '👤', title: 'Portrait d’un ancêtre', desc: 'Sa carte, sa vie en frise, ses lieux, une citation', about: {mode: 'ask'},
            pieces: () => [np('person'), np('timeline', {title: i18n('Sa vie'), src: {...np('timeline').src, who: 'one', types: ['BIRT', 'MARR', 'DEAT', 'other']}}), np('lifepath', {title: i18n('Ses lieux')}), np('minitree', {title: i18n('Ses parents et grands-parents')}), np('quote'), np('people', {title: i18n('Sa famille proche'), src: {...np('people').src, who: 'family'}})]},
        {key: 'village', icon: '🏡', title: 'Notre village', desc: 'Ceux qui y sont nés, la carte, l’histoire', about: {mode: 'place'},
            pieces: () => [np('heading', {opts: {text: '{lieu.nom}', sub: i18n('Le village de la famille')}}), np('place', {title: i18n('Le lieu')}), np('people', {title: i18n('Ceux qui y ont vécu')}), np('counter', {opts: {metric: 'people', label: i18n('personnes de la famille')}}), np('counter', {opts: {metric: 'births'}}), np('counter', {opts: {metric: 'surnames'}}), np('chart', {title: i18n('Naissances par siècle')}), np('events', {title: i18n('Ce qui s’y est passé')})]},
        {key: 'annee', icon: '🗓️', title: 'Une année dans la famille', desc: 'Naissances, mariages, décès d’une période', about: {mode: 'period', from: 1914, to: 1914},
            pieces: () => [np('text', {title: i18n('Cette année-là'), opts: {text: i18n('Voici ce qui s’est passé dans la famille pendant ces années-là : {compte.personnes} personnes vivaient alors.')}}), np('events', {title: i18n('Les événements')}), np('chart', {title: i18n('Hommes et femmes'), opts: {dim: 'gender', look: 'pie'}, style: {w: 'half'}}), np('places', {title: i18n('Où ils vivaient'), style: {w: 'half'}}), np('quiz', {title: i18n('Le quiz de l’année')})]},
        {key: 'fete', icon: '🎉', title: 'Pour une fête', desc: 'Anniversaire, cousinade : photos, quiz, chiffres', about: {mode: 'ask'},
            pieces: () => [np('heading', {opts: {text: i18n('Bon anniversaire, {prénom} !'), sub: ''}}), np('countdown', {title: i18n('Le grand jour')}), np('gallery', {title: i18n('Les photos'), src: {...np('gallery').src, who: 'family'}}), np('counter', {opts: {metric: 'desc'}}), np('counter', {opts: {metric: 'gens'}}), np('quiz', {title: i18n('Le quiz de la fête')})]},
    ];
    /** les trésors de l'app qui se refont tout entiers en morceaux réglables (« tout se change ») ; les autres : « en partie » */
    const DECOMP = {
        'ce-jour-la': () => [np('today', {title: i18n('Ce jour-là')}), np('events', {title: i18n('Les autres dates de la famille'), src: {...np('events').src, who: 'all', sort: 'random'}})],
        'famille-chiffres': () => [np('counter', {opts: {metric: 'people'}, src: {...np('counter').src, who: 'all'}}), np('counter', {opts: {metric: 'gens'}}), np('counter', {opts: {metric: 'occ'}, src: {...np('counter').src, who: 'all'}}), np('counter', {opts: {metric: 'places'}, src: {...np('counter').src, who: 'all'}}), np('counter', {opts: {metric: 'surnames'}, src: {...np('counter').src, who: 'all'}}), np('counter', {opts: {metric: 'avgage'}, src: {...np('counter').src, who: 'all'}}), np('chart', {title: i18n('Naissances par siècle'), src: {...np('chart').src, who: 'all'}}), np('chart', {title: i18n('Hommes et femmes'), opts: {dim: 'gender', look: 'pie'}, src: {...np('chart').src, who: 'all'}})],
        'records-famille': () => M().RECORDS.map(([k, l]) => np('record', {title: i18n(l), opts: {rec: k}})),
        'metiers-lignee': () => [np('chart', {title: i18n('Les métiers'), opts: {dim: 'occ', look: 'bars'}, src: {...np('chart').src, who: 'anc'}}), np('words', {title: i18n('Le nuage des métiers'), opts: {dim: 'occ'}, src: {...np('words').src, who: 'anc'}}), np('people', {title: i18n('Qui faisait quoi'), src: {...np('people').src, who: 'anc', filters: [{k: 'occ', v: ''}]}, show: {...np('people').show, mode: 'table', fields: ['name', 'dates', 'occ']}})],
        'carnet-route': () => [np('lifepath', {title: i18n('Le chemin de vie')}), np('map', {title: i18n('Les lieux des ancêtres'), src: {...np('map').src, who: 'anc'}}), np('places', {title: i18n('Les lieux les plus présents'), src: {...np('places').src, who: 'anc'}})],
        'monument-famille': () => [np('text', {title: i18n('Ils sont morts pour la France'), opts: {text: i18n('En souvenir de ceux de la famille morts pour la France.')}}), np('people', {title: i18n('Les noms'), src: {...np('people').src, who: 'all', filters: [{k: 'mpf'}], limit: 100}}), np('map', {src: {...np('map').src, who: 'all', filters: [{k: 'mpf'}]}})],
        'quiz-tv': () => [np('quiz', {title: i18n('Le quiz du repas'), opts: {n: 6}, src: {...np('quiz').src, who: 'all'}})],
        'mystere': () => [np('riddle', {title: i18n('L’ancêtre mystère')})],
        'prenoms-sauts': () => [np('words', {title: i18n('Les prénoms de la famille'), opts: {dim: 'first'}}), np('chart', {title: i18n('Les prénoms les plus donnés'), opts: {dim: 'first', look: 'bars'}})],
        'coincidences': () => [np('today', {title: i18n('Ce jour-là')}), np('record', {title: i18n('Le prénom le plus donné'), opts: {rec: 'first'}})],
    };
    // (les morceaux faits avec un filtre vide : retirés)
    const tidy = pieces => pieces.map(p => ({...p, src: {...p.src, filters: arr(p.src?.filters).filter(f => f.k === 'mpf' || f.k === 'photo' || f.k === 'dead' || String(f.v ?? '') !== '')}}));

    /* ═════════ Créer ═════════ */
    async function createItem({name, icon, data}, label) {
        const it = await M().save({id: 0, name, icon, data}, {label: label || i18n('Créé'), session: 'c' + Date.now().toString(36)});
        return it;
    }
    /** ce qui part d'un trésor (de l'app, ou à moi) → {name, icon, data} sans l'enregistrer */
    function draftFrom(key) {
        const f = (ext.tresorFeatures || []).find(x => x.key === key); if (!f) return null;
        if (f.mine) { const src = M().byId(f.id); return {name: i18n('{name} (copie)', {name: src.name}), icon: src.icon, data: {...clone(src.data), design: M().designOf(src.id), origin: {from: 'mine', label: src.name}, where: {...M().blank().where}}}; }
        const D = ext.tresorDesign, design = D ? D.clean(D.read()[key] || {}) : {};
        const pieces = DECOMP[key] ? tidy(DECOMP[key]()) : [np('feature', {title: '', hideTitle: true, opts: {key}})];
        return {name: i18n(f.title), icon: f.icon, data: {...M().blank(), phrase: i18n(f.desc), origin: {from: 'app', key, label: i18n(f.title), whole: !DECOMP[key]}, pieces, design}};
    }
    async function createFrom(key) {
        if (RO()) return;
        await M().ready();
        const dr = draftFrom(key); if (!dr) return;
        const it = await createItem(dr, i18n('Créé à partir de « {name} »', {name: dr.data.origin.label || dr.name}));
        toast(i18n('🪄 « {name} » : une copie à toi. L’original ne bouge pas.', {name: it.name}));
        open(it.id);
    }

    /* ═════════ ② Par quoi commencer ? ═════════ */
    function start() {
        if (RO() || !ext.openDialog) return;
        M().ready().then(() => startDialog());
    }
    function startDialog() {
        const feats = (ext.tresorFeatures || []).filter(f => !f.mine);
        const mine = M().list();
        const items = [
            {id: 'blank', icon: '📄', title: i18n('Trésor vierge'), desc: i18n('Une page blanche : tu poses toi-même les morceaux (textes, listes, carte, frise…).'), cat: 'blank'},
            ...mine.map(it => ({id: 'mine:' + it.id, icon: it.icon, title: it.name, desc: i18n('Mon trésor · {when}', {when: T().when ? String(T().when(it.updated_at)).replace(/<[^>]+>/g, '') : it.updated_at}), parts: i18n('{n} morceaux', {n: arr(it.data.pieces).length}), cat: 'mine'})),
            ...RECIPES.map(r => ({id: 'recipe:' + r.key, icon: r.icon, title: i18n(r.title), desc: i18n(r.desc), parts: i18n('Recette · {n} morceaux', {n: r.pieces().length}), cat: 'recipe'})),
            ...feats.map(f => ({id: 'app:' + f.key, icon: f.icon, title: i18n(f.title), desc: i18n(f.desc), cat: f.group, tag: DECOMP[f.key] ? 'full' : 'part'})),
        ];
        const cats = [['', i18n('Tout')], ['mine', i18n('⭐ Mes trésors')], ['recipe', i18n('🧾 Recettes toutes prêtes')], ...GROUP_LABELS.map(([k, l]) => [k, i18n(l)])];
        const card = x => `<button type="button" class="tm-start${x.cat === 'blank' ? ' is-blank' : ''}" data-tm-start="${esc(x.id)}" data-tm-cat="${esc(x.cat)}" data-tm-words="${esc(fold(x.title + ' ' + x.desc))}" aria-pressed="false"><span class="tm-start-ic" aria-hidden="true">${esc(x.icon)}</span><b>${esc(x.title)}</b><small>${esc(x.desc)}</small>${x.parts ? `<span class="tm-start-parts">${esc(x.parts)}</span>` : ''}${x.tag ? `<span class="tm-start-parts">${esc(i18n('Trésor de l’app'))} <span class="tm-badge is-${x.tag}">${esc(x.tag === 'full' ? i18n('tout se change') : i18n('en partie'))}</span></span>` : ''}${x.cat === 'blank' ? `<span class="tm-start-parts">${esc(i18n('Toujours en premier'))}</span>` : ''}</button>`;
        const body = `<div class="tm-startdlg"><input type="search" data-tm-sfind placeholder="${esc(i18n('Chercher un départ : carte, jeu, photo…'))}" aria-label="${esc(i18n('Chercher un départ'))}" autocomplete="off">
            <div class="tm-cats" role="group">${cats.map(([k, l], i) => `<button type="button" class="tm-pill${i ? '' : ' is-on'}" data-tm-scat="${esc(k)}">${esc(l)}</button>`).join('')}</div>
            <div class="tm-start-grid">${items.map(card).join('')}</div><p class="tm-muted" data-tm-snone hidden>${esc(i18n('Aucun départ ne correspond. Essaie « carte », « jeu », « photo »…'))}</p>
            <div class="tm-how"><div><span class="tm-badge is-full">${esc(i18n('tout se change'))}</span> ${esc(i18n('le trésor est refait avec des morceaux : chaque morceau se règle, se déplace, s’efface.'))}</div><div><span class="tm-badge is-part">${esc(i18n('en partie'))}</span> ${esc(i18n('le cœur du trésor (un dessin, un jeu) reste un seul gros morceau « tel quel » ; on ajoute ce qu’on veut autour.'))}</div>
            <div>📥 <b>${esc(i18n('Importer un fichier trésor'))}</b> ${esc(i18n('reçu d’un cousin : seule la forme est partagée, jamais les fiches.'))} <button type="button" class="button small secondary" data-tm-import>${esc(i18n('⤒ Importer un fichier…'))}</button></div></div></div>`;
        let chosen = 'blank';
        ext.openDialog({eyebrow: i18n('TRÉSORS'), title: i18n('🪄 Créer un trésor — par quoi commencer ?'), wide: true, body, submitLabel: i18n('Commencer avec « {name} » →', {name: i18n('Trésor vierge')}),
            onOpen: d => {
                d.classList.add('tm-startdialog');
                const sub = d.querySelector('[type=submit]'), find = d.querySelector('[data-tm-sfind]');
                const pick = id => { chosen = id; d.querySelectorAll('[data-tm-start]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tmStart === id))); const it = items.find(x => x.id === id); if (sub && it) sub.textContent = i18n('Commencer avec « {name} » →', {name: it.title}); };
                let cat = '';
                const filter = () => { const w = fold(find.value).split(/\s+/).filter(Boolean); let n = 0; d.querySelectorAll('[data-tm-start]').forEach(b => { if (b.dataset.tmCat === 'blank') { b.hidden = false; return; } const ok = (!cat || b.dataset.tmCat === cat) && w.every(x => b.dataset.tmWords.includes(x)); b.hidden = !ok; if (ok) n++; }); d.querySelector('[data-tm-snone]').hidden = n > 0; };
                find.addEventListener('input', filter);
                d.addEventListener('click', e => {
                    const c = e.target.closest('[data-tm-scat]'); if (c) { cat = c.dataset.tmScat; d.querySelectorAll('[data-tm-scat]').forEach(b => b.classList.toggle('is-on', b === c)); filter(); return; }
                    const s = e.target.closest('[data-tm-start]'); if (s) { pick(s.dataset.tmStart); if (e.detail === 2) d.querySelector('form').requestSubmit(); return; }
                    if (e.target.closest('[data-tm-import]')) { d.close(); importFile(); }
                });
                pick('blank'); setTimeout(() => find.focus(), 30);
            },
            onSubmit: async () => { await begin(chosen); }});
    }
    async function begin(id) {
        let dr;
        if (id === 'blank') dr = {name: i18n('Mon trésor'), icon: '🪄', data: {...M().blank(), pieces: [np('heading', {opts: {text: i18n('Mon trésor'), sub: ''}})]}};
        else if (id.startsWith('mine:')) dr = draftFrom(M().keyOf(Number(id.slice(5))));
        else if (id.startsWith('recipe:')) { const r = RECIPES.find(x => x.key === id.slice(7)); dr = {name: i18n(r.title), icon: r.icon, data: {...M().blank(), about: {...r.about}, origin: {from: 'recipe', label: i18n(r.title)}, pieces: tidy(r.pieces())}}; }
        else if (id.startsWith('app:')) dr = draftFrom(id.slice(4));
        if (!dr) return;
        const it = await createItem(dr, id === 'blank' ? i18n('Créé à partir de « Trésor vierge »') : i18n('Créé à partir de « {name} »', {name: dr.data.origin?.label || dr.name}));
        open(it.id);
    }

    /* ═════════ L'atelier ═════════ */
    let S = null; // l'atelier ouvert : {item, sel, hist, fut, session, vars, view, tab, rtab, saveT, label, root}
    function open(id) { const k = 'atelier-' + id; if (A().state.module !== 'tresors') { location.hash = '#tresors/' + k; return A().setModule('tresors'); } route(k, true); }
    async function route(key, push = true) {
        const ws = A().$('#workspace'); if (!ws) return;
        if (push && location.hash !== '#tresors/' + key) history.pushState(null, '', '#tresors/' + key);
        await M().ready();
        if (key === 'mes-tresors') return manage(ws);
        const id = Number(key.slice(8)), it = M().byId(id);
        if (!it || RO()) { ws.innerHTML = `<section class="page h-tr">${A().empty(RO() ? i18n('En consultation, on regarde : rien ne se change.') : i18n('Ce trésor n’existe plus.'), {icon: '🪄'})}</section>`; return; }
        await T().tree(true).catch(() => null);
        S = {item: clone(it), sel: '', hist: [], fut: [], session: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), vars: false, view: 'screen', tab: 'prev', rtab: 'all', label: '', seed: Math.floor(Math.random() * 1e9), design: JSON.stringify(M().designOf(id))};
        ws.innerHTML = atelierHtml();
        S.root = ws.querySelector('[data-tm-at]'); if (S.root) S.root.dataset.ownUndo = 'screen'; // le ⌘Z du menu lui revient aussi (app.js)
        bind(S.root);
        drawLib(); drawPanel(); await drawPreview();
        clearInterval(route.watch);
        route.watch = setInterval(() => { // 🎨 le design changé dans son panneau : gardé avec le trésor (versions, fichier)
            if (!S?.root?.isConnected) { clearInterval(route.watch); return; }
            const d = JSON.stringify(M().designOf(S.item.id)); if (d !== S.design) { S.design = d; S.label = i18n('Design changé'); queueSave(); }
        }, 800);
    }
    const bar = (id, html, attrs = '', title = '') => `<button type="button" class="button secondary small" data-bar-item="${id}" ${attrs}${title ? ` title="${esc(title)}"` : ''}>${html}</button>`;
    function atelierHtml() {
        const it = S.item;
        return `<section class="page h-tr tm-at" data-tm-at="${it.id}">
            <nav class="h-tr-back" aria-label="${esc(i18n('Trésors'))}"><button type="button" class="link-button" data-tr-home>${esc(i18n('← Tous les trésors'))}</button><button type="button" class="link-button" data-tr-manage>${esc(i18n('🪄 Mes trésors'))}</button></nav>
            <div class="tm-top" data-bar-key="tresors-atelier">
                <div class="tm-ttl"><button type="button" class="tm-emoji" data-tm-icon title="${esc(i18n('Changer l’icône (un emoji)'))}" aria-label="${esc(i18n('Icône'))}">${esc(it.icon || '🪄')}</button><input type="text" data-tm-name value="${esc(it.name)}" maxlength="120" aria-label="${esc(i18n('Nom du trésor'))}"><span class="tm-saved" data-tm-saved role="status">${esc(i18n('✓ Enregistré'))}</span></div>
                <div class="tm-grp">${bar('undo', '↶', 'data-tm-undo', i18n('Défaire'))}${bar('redo', '↷', 'data-tm-redo', i18n('Refaire'))}${bar('vars', `{ } <span class="tm-lbl">${esc(i18n('Variables'))}</span>`, 'data-tm-vars aria-pressed="false"', i18n('Montrer les {mots} à remplacer au lieu des vraies valeurs'))}${bar('design', `🎨 <span class="tm-lbl">${esc(i18n('Design…'))}</span>`, 'data-tm-design', i18n('Police, tailles, couleurs, mise en page, forme des blocs'))}${bar('print', `🖨 <span class="tm-lbl">${esc(i18n('Imprimer'))}</span>`, 'data-tm-printbtn')}${bar('share', `🔗 <span class="tm-lbl">${esc(i18n('Partager'))}</span>`, 'data-tm-sharebtn')}${bar('versions', `🕘 <span class="tm-lbl">${esc(i18n('Versions'))}</span>`, 'data-tm-versions')}<button type="button" class="button small" data-bar-item="view" data-tm-viewbtn>${esc(i18n('👁 Voir le trésor'))}</button></div>
            </div>
            <div class="tm-edtabs" role="tablist"><button type="button" data-tm-mtab="lib">${esc(i18n('🧩 Morceaux'))}</button><button type="button" data-tm-mtab="prev" class="is-on">${esc(i18n('👁 Aperçu'))}</button><button type="button" data-tm-mtab="set">${esc(i18n('⚙️ Réglages'))}</button></div>
            <div class="tm-ed" data-tm-ed data-tab="prev">
                <aside class="tm-panel tm-lib" data-tm-pane="lib"><h4>${esc(i18n('🧩 Morceaux à poser'))}</h4><div class="tm-lsearch"><input type="search" data-tm-lfind placeholder="${esc(i18n('Chercher un morceau…'))}" aria-label="${esc(i18n('Chercher un morceau'))}"></div><div data-tm-libbody></div></aside>
                <div class="tm-cwrap" data-tm-pane="prev">
                    <div class="tm-cbar"><b>${esc(i18n('Aperçu en direct'))}</b> <span class="tm-muted">${esc(i18n('— avec ta base'))}</span><span class="spacer"></span><div class="tm-seg" role="group">${[['screen', '🖥', 'Écran'], ['phone', '📱', 'Téléphone'], ['paper', '🖨', 'Papier']].map(([k, ic, l]) => `<button type="button" data-tm-viewmode="${k}" aria-pressed="${k === 'screen'}">${ic} ${esc(i18n(l))}</button>`).join('')}</div></div>
                    <div class="tm-canvas is-screen" data-tm-canvas data-dnd-off data-ord-off><section class="tm-prev-page" data-tr-page="${esc(M().keyOf(it.id))}"><div data-tr-body><div data-tm-preview></div></div></section>
                    <p class="tm-addzone" data-tm-addzone>${esc(i18n('＋ Glisse un morceau ici, ou clique sur un morceau à gauche'))}</p></div>
                </div>
                <aside class="tm-panel tm-set" data-tm-pane="set"><div class="tm-rtabs" role="tablist"><button type="button" data-tm-rtab="piece">${esc(i18n('Ce morceau'))}</button><button type="button" data-tm-rtab="all" class="is-on">${esc(i18n('Tout le trésor'))}</button></div><div class="tm-setbody" data-tm-setbody></div></aside>
            </div></section>`;
    }

    /* ── la bibliothèque ── */
    function libItems() {
        const out = [], K = M().KINDS, feats = ext.tresorFeatures || [], has = k => feats.some(f => f.key === k && !f.mine);
        M().FAMS.forEach(([fam, ic, label]) => {
            const l = [];
            Object.entries(K).filter(([k, v]) => v.fam === fam && k !== 'mybloc' && k !== 'mine').forEach(([k, v]) => l.push({add: k, icon: v.icon, label: i18n(v.label)}));
            arr(M().LIB_FEATURES[fam]).filter(([k]) => has(k)).forEach(([k, icn, lab]) => l.push({add: 'feature', icon: icn, label: i18n(lab), opts: {key: k}, title: i18n(lab)}));
            if (fam === 'blocs') { const defs = ext.mesBlocs?.defs?.() || []; defs.forEach(d => l.push({add: 'mybloc', icon: d.icon || '⭐', label: d.name, opts: {def: d.id}, title: d.name})); if (!defs.length) l.push({add: 'mybloc', icon: '⭐', label: i18n('Un de mes blocs')}); }
            if (fam === 'autre') { l.unshift({pick: true, icon: '🧩', label: i18n('Piocher des morceaux…')}); M().list().filter(x => x.id !== S.item.id).forEach(x => l.push({add: 'mine', icon: x.icon, label: x.name, opts: {id: x.id}, title: x.name})); }
            out.push([fam, ic, i18n(label), l]);
        });
        return out;
    }
    function drawLib() {
        const box = S.root.querySelector('[data-tm-libbody]'), q = fold(S.root.querySelector('[data-tm-lfind]')?.value || '');
        if (ext.mesBlocs && !ext.mesBlocs.loaded()) ext.mesBlocs.load().then(() => S?.root?.isConnected && drawLib()).catch(() => {});
        box.innerHTML = libItems().map(([fam, ic, label, l]) => { const v = l.filter(x => !q || fold(x.label).includes(q) || fold(label).includes(q)); if (!v.length) return '';
            return `<details open data-tm-fam="${fam}"><summary>${esc(ic)} ${esc(label)}</summary><div class="tm-pieces">${v.map(x => `<button type="button" class="tm-piece" ${x.pick ? `data-tm-pickfrom title="${esc(i18n('Des copies de morceaux pris dans un ou plusieurs trésors'))}"` : `draggable="true" data-tm-add="${esc(x.add)}"`}${x.opts ? ` data-tm-opts="${esc(JSON.stringify(x.opts))}"` : ''}${x.title ? ` data-tm-ptitle="${esc(x.title)}"` : ''}><b aria-hidden="true">${esc(x.icon)}</b>${esc(x.label)}</button>`).join('')}</div></details>`; }).join('') || `<p class="tm-muted tm-pad">${esc(i18n('Aucun morceau ne correspond.'))}</p>`;
    }

    /* ── l'aperçu ── */
    let drawN = 0;
    async function drawPreview() {
        const n = ++drawN, el = S.root.querySelector('[data-tm-preview]'); if (!el) return;
        M().cur.preview = S.item;
        const tmp = document.createElement('div');
        await M().renderInto(tmp, S.item, {edit: true, vars: S.vars, sel: S.sel, seed: S.seed});
        if (n !== drawN || !S?.root?.isConnected) return;
        el.replaceChildren(...tmp.childNodes);
        el.querySelectorAll('.tm-blk.is-edit').forEach(b => { b.draggable = true; });
        ext.tresorDesign?.apply(S.root.querySelector('[data-tr-page]'));
        const sel = S.sel && el.querySelector(`[data-tm-p="${CSS.escape(S.sel)}"]`); if (sel && drawPreview.scroll) { sel.scrollIntoView({block: 'nearest'}); drawPreview.scroll = false; }
    }

    /* ── changer, défaire, enregistrer ── */
    const snap = () => JSON.stringify({name: S.item.name, icon: S.item.icon, data: S.item.data});
    function change(label, fn, {redraw = true, panel = true, coalesce = ''} = {}) {
        const now = Date.now();
        if (!coalesce || S.lastCo !== coalesce || now - S.lastAt > 1500) { S.hist.push(snap()); if (S.hist.length > 100) S.hist.shift(); S.fut = []; }
        S.lastCo = coalesce; S.lastAt = now;
        fn(S.item); S.label = label;
        if (panel) drawPanel(); if (redraw) drawPreview();
        queueSave();
    }
    function restore(json) { const o = JSON.parse(json); S.item.name = o.name; S.item.icon = o.icon; S.item.data = o.data; S.root.querySelector('[data-tm-name]').value = o.name; S.root.querySelector('[data-tm-icon]').textContent = o.icon; if (S.sel && !M().findPiece(S.item.data.pieces, S.sel)) S.sel = ''; drawPanel(); drawPreview(); queueSave(); }
    function undo() { if (!S.hist.length) return; S.fut.push(snap()); S.label = i18n('↶ Défait'); restore(S.hist.pop()); }
    function redo() { if (!S.fut.length) return; S.hist.push(snap()); S.label = i18n('↷ Refait'); restore(S.fut.pop()); }
    function queueSave() {
        const st = S.root?.querySelector('[data-tm-saved]'); if (st) { st.textContent = i18n('Enregistrement…'); st.classList.add('is-busy'); }
        clearTimeout(S.saveT); S.saveT = setTimeout(doSave, 600);
    }
    async function doSave() {
        if (!S) return; const mine = S;
        try {
            const it = await M().save(mine.item, {label: mine.label || i18n('Changé'), session: mine.session});
            mine.item.updated_at = it.updated_at; mine.item.versions = it.versions;
            const st = mine.root?.querySelector('[data-tm-saved]'); if (st) { st.textContent = i18n('✓ Enregistré'); st.classList.remove('is-busy'); }
        } catch (err) { const st = mine.root?.querySelector('[data-tm-saved]'); if (st) st.textContent = i18n('⚠️ Pas enregistré'); toast(err?.message || String(err), 'error'); }
    }
    /** la liste qui contient un morceau, et sa place */
    function where(id, list = S.item.data.pieces) { for (let i = 0; i < list.length; i++) { if (list[i].id === id) return [list, i]; const c = list[i].children && where(id, list[i].children); if (c) return c; } return null; }
    const piece = id => M().findPiece(S.item.data.pieces, id);
    function addPiece(kind, opts = null, at = null, title = '') {
        const p = np(kind, opts ? {opts} : {}); if (!p) return; if (title) p.title = title;
        if (kind === 'feature' && opts?.key) { const f = (ext.tresorFeatures || []).find(x => x.key === opts.key); if (f && !title) p.title = `${f.icon} ${i18n(f.title)}`; }
        change(i18n('Ajouté « {what} »', {what: M().kindLabel(kind)}), it => {
            if (at) { const w = at.into ? [piece(at.into).children, piece(at.into).children.length] : where(at.before); if (w) { w[0].splice(at.into ? w[1] : w[1], 0, p); return; } }
            const s = S.sel && piece(S.sel);
            if (s && M().KINDS[s.kind]?.box) s.children.push(p);
            else if (s) { const w = where(s.id); w[0].splice(w[1] + 1, 0, p); }
            else it.data.pieces.push(p);
        }, {panel: false});
        S.sel = p.id; S.rtab = 'piece'; drawPreview.scroll = true; drawPanel(); drawPreview();
        if (S.root.querySelector('[data-tm-ed]').dataset.tab === 'lib') setTab('prev');
    }
    function act(kind, id) {
        const w = where(id); if (!w) return; const [list, i] = w, p = list[i];
        if (kind === 'up' && i > 0) change(i18n('Déplacé « {what} »', {what: M().kindLabel(p.kind)}), () => { list.splice(i - 1, 0, list.splice(i, 1)[0]); });
        if (kind === 'down' && i < list.length - 1) change(i18n('Déplacé « {what} »', {what: M().kindLabel(p.kind)}), () => { list.splice(i + 1, 0, list.splice(i, 1)[0]); });
        if (kind === 'dup') { const c = clone(p), re = x => { x.id = M().uid(); arr(x.children).forEach(re); }; re(c); change(i18n('Dupliqué « {what} »', {what: M().kindLabel(p.kind)}), () => { list.splice(i + 1, 0, c); }); S.sel = c.id; drawPanel(); drawPreview(); }
        if (kind === 'del') {
            const before = snap();
            change(i18n('Effacé « {what} »', {what: M().kindLabel(p.kind)}), () => { list.splice(i, 1); }, {panel: false}); if (S.sel === id) { S.sel = ''; S.rtab = 'all'; } drawPanel(); drawPreview();
            const mine = S;
            A().undoToast?.(i18n('« {what} » effacé.', {what: p.title || M().kindLabel(p.kind)}), {undo: () => { if (S !== mine || !mine.root.isConnected) return; S.fut = []; S.hist.push(snap()); S.label = i18n('↶ Remis'); restore(before); }});
        }
    }
    /* ── 🧩 Piocher des morceaux… (dans plusieurs trésors d'un coup) ──
     * Les trésors où piocher : mes trésors (sauf celui-ci) et les trésors de l'app qui se refont en morceaux (DECOMP).
     * Ce sont des trésors de CETTE base : les numéros de personnes, lieux, médias des morceaux sont gardés tels quels (l'export, lui,
     * les retire toujours : shapeOnly). L'aperçu est dessiné comme pour un partage (out : ni vivants ni fiches confidentielles). */
    function pickSources() {
        const box = k => !!M().KINDS[k]?.box, me = S.item.id;
        const keep = p => !(p.kind === 'mine' && Number(p.opts?.id) === me); // un morceau « un de mes trésors » qui serait ce trésor-ci : jamais
        const prep = l => arr(l).filter(p => M().KINDS[p?.kind] && keep(p)).map(p => (box(p.kind) ? {...p, children: arr(p.children).filter(c => M().KINDS[c?.kind] && !box(c.kind) && keep(c))} : p));
        return [
            ...M().list().filter(x => x.id !== me && arr(x.data.pieces).length).map(x => ({id: 'mine:' + x.id, icon: x.icon || '🪄', title: x.name, sub: i18n('Mon trésor · {n} morceaux', {n: arr(x.data.pieces).length}), item: x, make: () => prep(clone(x.data.pieces))})),
            ...(ext.tresorFeatures || []).filter(f => !f.mine && DECOMP[f.key]).map(f => ({id: 'app:' + f.key, icon: f.icon, title: i18n(f.title), sub: i18n('Trésor de l’app · refait en morceaux'), make: () => prep(tidy(DECOMP[f.key]()))})),
        ];
    }
    async function pickPieces() {
        if (RO() || !S || !ext.openDialog) return;
        await M().ready();
        const mine = S, srcs = pickSources(), cache = new Map(), picked = []; // picked : [{src, piece}] dans l'ordre où on les coche
        if (!srcs.length) { toast(i18n('Aucun autre trésor où piocher pour l’instant.'), 'error'); return; }
        let openId = '', dlg = null, drawN = 0;
        const MAXP = 40, keyOf = (src, p) => `${src.id}|${p.id}`;
        const piecesOf = src => { if (!cache.has(src.id)) cache.set(src.id, src.make()); return cache.get(src.id); };
        const pTitle = p => p.title || `${M().KINDS[p.kind].icon} ${M().kindLabel(p.kind)}`;
        const body = `<div class="tm-pk" data-tm-pk>
            <div class="tm-pk-srcs"><input type="search" data-tm-pkfind placeholder="${esc(i18n('Chercher un trésor…'))}" aria-label="${esc(i18n('Chercher un trésor'))}" autocomplete="off">
              <div class="tm-pk-srclist">${srcs.map(x => `<button type="button" class="tm-pk-src" data-tm-pksrc="${esc(x.id)}" data-w="${esc(fold(x.title))}" aria-pressed="false"><span class="tm-pk-ic" aria-hidden="true">${esc(x.icon)}</span><span class="tm-pk-st"><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span><span class="tm-pk-cnt" data-tm-pkcnt="${esc(x.id)}"></span></button>`).join('')}</div></div>
            <div class="tm-pk-pieces" data-tm-pkpieces><p class="tm-muted">${esc(i18n('Ouvre un trésor pour voir ses morceaux, coche ceux que tu veux, puis ouvre-en un autre : tu peux piocher dans plusieurs trésors d’un coup.'))}</p></div>
            <div class="tm-pk-basket"><b>${esc(i18n('Tes morceaux'))}</b> <span data-tm-pkn></span><div class="tm-row" data-tm-pkbasket></div></div>
            <p class="tm-muted tm-small">🔒 ${esc(i18n('Ce sont des copies : les trésors d’où tu pioches ne changent pas. Les personnes vivantes et les fiches confidentielles ne se montrent jamais quand le trésor est partagé ou imprimé.'))}</p></div>`;
        const paintBasket = () => {
            if (!dlg) return;
            dlg.querySelector('[data-tm-pkn]').textContent = picked.length ? `(${picked.length})` : '';
            dlg.querySelector('[data-tm-pkbasket]').innerHTML = picked.length ? picked.map(x => `<span class="tm-pill">${esc(x.src.icon)} ${esc(pTitle(x.piece))} <button type="button" data-tm-pkun="${esc(keyOf(x.src, x.piece))}" aria-label="${esc(i18n('Retirer'))}">✕</button></span>`).join('') : `<span class="tm-muted">${esc(i18n('Rien de choisi pour l’instant.'))}</span>`;
            srcs.forEach(x => { const n = picked.filter(y => y.src === x).length, c = dlg.querySelector(`[data-tm-pkcnt="${CSS.escape(x.id)}"]`); if (c) c.textContent = n ? `✓ ${n}` : ''; });
            dlg.querySelectorAll('[data-tm-pkp]').forEach(c => { c.checked = picked.some(y => keyOf(y.src, y.piece) === c.dataset.tmPkp); });
            const sub = dlg.querySelector('[type=submit]'); if (sub) sub.textContent = picked.length > 1 ? i18n('Ajouter {n} morceaux', {n: picked.length}) : picked.length ? i18n('Ajouter un morceau') : i18n('Ajouter les morceaux');
        };
        async function openSrc(id) {
            const src = srcs.find(x => x.id === id); if (!src || !dlg) return; openId = id; const n = ++drawN;
            dlg.querySelectorAll('[data-tm-pksrc]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tmPksrc === id)));
            const ps = piecesOf(src), box = dlg.querySelector('[data-tm-pkpieces]');
            box.innerHTML = `<h4 class="tm-pk-h">${esc(src.icon)} ${esc(src.title)}</h4>` + (ps.length ? ps.map(p => `<div class="tm-pk-row"><label class="tm-pk-lab"><input type="checkbox" data-tm-pkp="${esc(keyOf(src, p))}"> <span class="tm-pk-ic" aria-hidden="true">${esc(M().KINDS[p.kind].icon)}</span><span class="tm-pk-st"><b>${esc(pTitle(p))}</b><small>${esc(M().kindLabel(p.kind))}${arr(p.children).length ? ` · ${esc(i18n('{n} morceaux dedans', {n: p.children.length}))}` : ''}</small></span></label><div class="tm-pk-prev" data-tm-pkprev="${esc(p.id)}" inert aria-hidden="true">…</div></div>`).join('') : `<p class="tm-muted">${esc(i18n('Ce trésor n’a encore aucun morceau.'))}</p>`);
            paintBasket();
            for (const p of ps) { // un petit aperçu de chaque morceau, l'un après l'autre (avec la base, sans vivants ni fiches confidentielles)
                if (n !== drawN || !dlg?.isConnected) return;
                const tmp = document.createElement('div');
                try { await M().renderInto(tmp, {id: src.item?.id || 0, name: src.title, icon: src.icon, data: {...(src.item ? src.item.data : M().blank()), pieces: [p]}}, {out: true, noHead: true}); } catch (_) { tmp.textContent = ''; }
                const el = n === drawN && dlg?.isConnected && dlg.querySelector(`[data-tm-pkprev="${CSS.escape(p.id)}"]`); if (el) el.replaceChildren(...tmp.childNodes);
            }
        }
        dlg = ext.openDialog({eyebrow: i18n('CRÉER SON TRÉSOR'), title: i18n('🧩 Piocher des morceaux dans d’autres trésors'), wide: true, body, submitLabel: i18n('Ajouter les morceaux'),
            onOpen: d => {
                dlg = d; d.classList.add('tm-pkdialog');
                d.addEventListener('click', e => {
                    const b = e.target.closest('[data-tm-pksrc]'); if (b) { openSrc(b.dataset.tmPksrc); return; }
                    const u = e.target.closest('[data-tm-pkun]'); if (u) { const i = picked.findIndex(y => keyOf(y.src, y.piece) === u.dataset.tmPkun); if (i >= 0) picked.splice(i, 1); paintBasket(); }
                });
                d.addEventListener('change', e => {
                    const c = e.target.closest('[data-tm-pkp]'); if (!c) return;
                    const src = srcs.find(x => x.id === openId), p = src && piecesOf(src).find(q => keyOf(src, q) === c.dataset.tmPkp); if (!p) return;
                    const i = picked.findIndex(y => keyOf(y.src, y.piece) === c.dataset.tmPkp);
                    if (c.checked && i < 0) { if (picked.length >= MAXP) { c.checked = false; toast(i18n('{n} morceaux au plus d’un coup.', {n: MAXP}), 'error'); return; } picked.push({src, piece: p}); }
                    if (!c.checked && i >= 0) picked.splice(i, 1);
                    paintBasket();
                });
                d.querySelector('[data-tm-pkfind]').addEventListener('input', e => { const w = fold(e.target.value).split(/\s+/).filter(Boolean); d.querySelectorAll('[data-tm-pksrc]').forEach(b => { b.hidden = !w.every(x => b.dataset.w.includes(x)); }); });
                paintBasket(); setTimeout(() => d.querySelector('[data-tm-pkfind]')?.focus(), 30);
            },
            onSubmit: () => {
                if (!picked.length) { toast(i18n('Coche au moins un morceau.'), 'error'); return false; }
                if (S !== mine || !mine.root?.isConnected) return true;
                insertPicked(picked); return true;
            }});
        if (dlg && !dlg.classList.contains('tm-pkdialog')) dlg.classList.add('tm-pkdialog');
    }
    /** pose les copies (nouveaux numéros) après le morceau choisi, en un seul changement (un seul ↶) */
    function insertPicked(list) {
        if (RO() || !S || !list.length) return [];
        const re = x => { x.id = M().uid(); arr(x.children).forEach(re); };
        const copies = list.map(({src, piece: p}) => { const c = clone(p); re(c); c.from = {k: src.id, t: `${src.icon} ${src.title}`.slice(0, 140)}; return c; });
        const hasBox = copies.some(c => M().KINDS[c.kind]?.box), n = copies.length, before = snap();
        change(n > 1 ? i18n('Ajouté {n} morceaux pris dans d’autres trésors', {n}) : i18n('Ajouté un morceau pris dans un autre trésor'), it => {
            const s = S.sel && piece(S.sel); let w = s ? where(s.id) : null;
            if (w && w[0] !== it.data.pieces && hasBox) { const top = it.data.pieces.findIndex(q => M().findPiece([q], s.id)); w = top >= 0 ? [it.data.pieces, top] : null; } // une boîte ne va pas dans une boîte
            if (w) w[0].splice(w[1] + 1, 0, ...copies); else it.data.pieces.push(...copies);
        }, {panel: false});
        S.sel = copies[0].id; S.rtab = 'piece'; drawPreview.scroll = true; drawPanel(); drawPreview();
        if (S.root.querySelector('[data-tm-ed]').dataset.tab === 'lib') setTab('prev');
        const mine = S;
        A().undoToast?.(n > 1 ? i18n('🧩 {n} morceaux ajoutés (des copies).', {n}) : i18n('🧩 Un morceau ajouté (une copie).'), {undo: () => { if (S !== mine || !mine.root.isConnected) return; S.fut = []; S.hist.push(snap()); S.label = i18n('↶ Remis'); restore(before); }});
        return copies.map(c => c.id);
    }
    function moveBefore(id, beforeId, into = '') {
        if (id === beforeId || id === into) return; const w = where(id); if (!w) return; const p = w[0][w[1]];
        if (into && M().findPiece([p], into)) return; if (beforeId && M().findPiece([p], beforeId)) return;
        change(i18n('Déplacé « {what} »', {what: M().kindLabel(p.kind)}), () => { w[0].splice(w[1], 1); if (into) piece(into).children.push(p); else if (beforeId) { const t = where(beforeId); t[0].splice(t[1], 0, p); } else S.item.data.pieces.push(p); });
    }
    function setTab(t) { const ed = S.root.querySelector('[data-tm-ed]'); ed.dataset.tab = t; S.root.querySelectorAll('[data-tm-mtab]').forEach(b => b.classList.toggle('is-on', b.dataset.tmMtab === t)); }

    /* ── le panneau de droite ── */
    const sect = (ic, title, html) => `<div class="tm-sect"><b>${esc(ic)} ${esc(i18n(title))}</b>${html}</div>`;
    const seg = (attr, items, val) => `<div class="tm-seg" role="group">${items.map(([v, l]) => `<button type="button" ${attr} data-val="${esc(v)}" aria-pressed="${String(val ?? '') === String(v)}">${esc(i18n(l))}</button>`).join('')}</div>`;
    const sel = (attr, items, val) => `<select ${attr}>${items.map(([v, l]) => `<option value="${esc(v)}" ${String(val ?? '') === String(v) ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>`;
    const ck = (attr, label, on) => `<label class="tm-ck"><input type="checkbox" ${attr} ${on ? 'checked' : ''}> <span>${esc(i18n(label))}</span></label>`;
    const fld = (label, html) => `<label class="tm-f"><span>${esc(i18n(label))}</span>${html}</label>`;
    const lockLine = () => `<p class="tm-lockline">🔒 ${esc(i18n('Les personnes vivantes et les fiches confidentielles ne s’affichent jamais quand le trésor est partagé ou imprimé.'))}</p>`;
    const varChips = () => `<p class="tm-muted tm-small">${esc(i18n('Cliquer pour ajouter :'))}</p><div class="tm-vars">${M().VAR_LIST.map(v => `<button type="button" data-tm-addvar="${esc(v)}">{${esc(v)}}</button>`).join('')}</div><p class="tm-tip">💡 ${esc(i18n('« {né/née} » s’accorde tout seul avec la personne. Un mot mal écrit est souligné en rouge, avec la bonne variable proposée.'))}</p>`;
    const personPick = (k, v) => `<div class="tm-pk" data-tm-pk="${k}">${window.LCNDA_PICKER?.pickerField?.({name: 'tm_' + k, kind: 'person', value: Number(v) || null}) || ''}</div>`;
    const placePick = (k, v) => `<div class="tm-pk" data-tm-pk="${k}">${window.LCNDA_PICKER?.pickerField?.({name: 'tm_' + k, kind: 'place', value: Number(v) || null}) || ''}</div>`;
    function optsHtml(p) {
        const o = p.opts || {}, K = M(), h = [];
        const ta = (k, label, rows = 4) => fld(label, `<textarea data-tm-opt="${k}" rows="${rows}">${esc(o[k] || '')}</textarea>`);
        switch (p.kind) {
            case 'text': h.push(ta('text', 'Le texte', 6), varChips()); break;
            case 'heading': h.push(ta('text', 'Le titre', 2), ta('sub', 'Une phrase dessous', 2), varChips()); break;
            case 'quote': h.push(ta('text', 'La citation', 3), fld('De qui', `<input type="text" data-tm-opt="author" value="${esc(o.author || '')}">`), varChips()); break;
            case 'hint': h.push(ta('text', 'L’indice (caché jusqu’au clic)', 3), fld('S’ouvre le (facultatif)', `<input type="date" data-tm-opt="opens" value="${esc(o.opens || '')}">`)); break;
            case 'quiz': h.push(fld('Nombre de questions', `<input type="number" min="1" max="10" data-tm-opt="n" value="${esc(o.n || 3)}">`)); break;
            case 'person': case 'minitree': case 'lifepath': h.push(`<span class="tm-f"><span>${esc(i18n('La personne'))} <small>${esc(i18n('(vide = la personne du trésor)'))}</small></span>${personPick('person', o.person)}</span>`); break;
            case 'place': h.push(`<span class="tm-f"><span>${esc(i18n('Le lieu'))} <small>${esc(i18n('(vide = le lieu du trésor)'))}</small></span>${placePick('place', o.place)}</span>`); break;
            case 'countdown': h.push(fld('Jusqu’à', sel('data-tm-opt="mode"', [['birthday', 'L’anniversaire de naissance de la personne'], ['yearly', 'Une date qui revient chaque année (MM-JJ)'], ['date', 'Une date précise']], o.mode)), o.mode === 'date' ? fld('La date', `<input type="date" data-tm-opt="date" value="${esc(o.date || '')}">`) : o.mode === 'yearly' ? fld('Le jour (MM-JJ)', `<input type="text" data-tm-opt="date" placeholder="12-25" value="${esc(o.date || '')}">`) : '', fld('Le nom de la fête', `<input type="text" data-tm-opt="label" value="${esc(o.label || '')}">`)); break;
            case 'counter': h.push(fld('Ce qu’on compte', sel('data-tm-opt="metric"', K.METRICS.map(([k, l]) => [k, l]), o.metric)), fld('Le mot dessous (facultatif)', `<input type="text" data-tm-opt="label" value="${esc(o.label || '')}">`)); break;
            case 'chart': h.push(fld('Ce qu’on montre', sel('data-tm-opt="dim"', K.CHART_DIMS, o.dim)), seg('data-tm-optv="look"', [['cols', '▮ Colonnes'], ['bars', '▬ Barres'], ['pie', '◔ Camembert']], o.look || 'cols')); break;
            case 'record': h.push(fld('Le record', sel('data-tm-opt="rec"', K.RECORDS, o.rec))); break;
            case 'words': h.push(fld('Les mots', sel('data-tm-opt="dim"', K.CHART_DIMS.filter(d => ['first', 'surname', 'occ', 'place'].includes(d[0])), o.dim))); break;
            case 'gallery': h.push(`<p class="tm-muted tm-small">${esc(i18n('Les portraits des personnes choisies, et les photos ajoutées ici.'))}</p><div class="tm-row">${arr(o.media).map((m, i) => `<span class="tm-pill">🖼 ${esc(m.title || m.filename)} <button type="button" data-tm-unmedia="${i}" aria-label="${esc(i18n('Retirer'))}">✕</button></span>`).join('')}<button type="button" class="button small secondary" data-tm-media="media">${esc(i18n('＋ Ajouter des photos'))}</button></div>`); break;
            case 'document': h.push(`<div class="tm-row">${o.media?.filename ? `<span class="tm-pill">📄 ${esc(o.media.title || o.media.filename)}</span>` : ''}<button type="button" class="button small secondary" data-tm-media="doc">${esc(i18n('Choisir un document…'))}</button></div>`); break;
            case 'beforeafter': h.push(`<div class="tm-row"><button type="button" class="button small secondary" data-tm-media="a">${esc(o.a ? i18n('Avant : {t}', {t: o.a.title || o.a.filename}) : i18n('Choisir l’image d’avant…'))}</button><button type="button" class="button small secondary" data-tm-media="b">${esc(o.b ? i18n('Après : {t}', {t: o.b.title || o.b.filename}) : i18n('Choisir l’image d’après…'))}</button></div>`); break;
            case 'drawing': h.push(`<button type="button" class="button small secondary" data-tm-draw>${esc(i18n('✏️ Dessiner…'))}</button>`); break;
            case 'data': { const E = ext.dataListsEngine, l = E ? E.list().filter(d => !d.link) : [];
                h.push(fld('La liste de 🧰 Données', `<select data-tm-opt="ds"><option value="">${esc(i18n('— choisir —'))}</option>${l.map(d => `<option value="${esc(d.id)}" ${o.ds === d.id ? 'selected' : ''}>${esc(d.icon || '🧰')} ${esc(i18n(d.label))}</option>`).join('')}</select>`), fld('Chercher (facultatif)', `<input type="text" data-tm-opt="q" value="${esc(o.q || '')}">`), fld('L’année', sel('data-tm-opt="year"', [['', 'Toutes'], ['birth', 'L’année de naissance de la personne du trésor']], o.year)), `<p class="tm-muted tm-small">${esc(i18n('Rien n’est cherché sur internet : seulement ce qui est déjà dans l’app. ↗ ouvre la source d’un clic.'))}</p>`); break; }
            case 'mybloc': { const defs = ext.mesBlocs?.defs?.() || []; h.push(fld('Le bloc', `<select data-tm-opt="def"><option value="">${esc(i18n('— choisir —'))}</option>${defs.map(d => `<option value="${d.id}" ${Number(o.def) === d.id ? 'selected' : ''}>${esc(d.icon || '⭐')} ${esc(d.name)}</option>`).join('')}</select>`), `<p class="tm-muted tm-small">${esc(i18n('Rempli avec la fiche de la personne du trésor.'))}</p>`); break; }
            case 'feature': { const fs = (ext.tresorFeatures || []).filter(f => !f.mine); h.push(fld('Le trésor de l’app', `<select data-tm-opt="key"><option value="">${esc(i18n('— choisir —'))}</option>${fs.map(f => `<option value="${esc(f.key)}" ${o.key === f.key ? 'selected' : ''}>${esc(f.icon)} ${esc(i18n(f.title))}</option>`).join('')}</select>`), `<p class="tm-muted tm-small">${esc(i18n('Un trésor de l’app reste un seul morceau, « tel quel » : on ajoute ce qu’on veut autour.'))}</p>`); break; }
            case 'mine': h.push(fld('Lequel de mes trésors', `<select data-tm-opt="id"><option value="">${esc(i18n('— choisir —'))}</option>${M().list().filter(x => x.id !== S.item.id).map(x => `<option value="${x.id}" ${Number(o.id) === x.id ? 'selected' : ''}>${esc(x.icon)} ${esc(x.name)}</option>`).join('')}</select>`)); break;
            case 'cols': h.push(fld('Combien de colonnes', sel('data-tm-opt="n"', [['2', '2'], ['3', '3'], ['4', '4']], String(o.n || 2)))); break;
            case 'sep': h.push(seg('data-tm-optv="look"', [['line', '— Trait'], ['dots', '··· Points'], ['orn', '❦ Ornement'], ['space', '␣ Espace']], o.look || 'line')); break;
            case 'group': h.push(ck('data-tm-optc="open"', 'Ouvert au départ', o.open)); break;
        }
        if (M().KINDS[p.kind]?.box) h.push(`<p class="tm-tip">💡 ${esc(i18n('Ce morceau choisi, un clic sur un morceau à gauche le pose dedans.'))}</p>`);
        if (M().KINDS[p.kind]?.types) h.push(`<div class="tm-row">${M().EV_TYPES.map(([k, l]) => ck(`data-tm-evt="${k}"`, l, arr(p.src?.types).includes(k))).join('')}</div>`);
        if (p.kind === 'timeline') h.push(fld('Des moments en plus (une ligne : « 1789 Révolution »)', `<textarea data-tm-opt="extra" rows="3">${esc(o.extra || '')}</textarea>`));
        return h.join('');
    }
    function bad(p) { // les {mots} inconnus du texte, avec la bonne variable proposée
        const out = []; ['text', 'sub', 'author'].forEach(k => { for (const m of String(p.opts?.[k] || '').matchAll(/\{([^{}]{1,200})\}/g)) { const raw = m[1].trim(); const r = M().checkVar(raw); if (!r.ok) out.push([k, raw, r.suggest]); } });
        return out;
    }
    function pieceHtml(p) {
        const K = M().KINDS[p.kind], src = p.src || {}, sh = p.show || {}, st = p.style || {};
        const head = `<div class="tm-phead"><b>${esc(K.icon)} ${esc(M().kindLabel(p.kind))}</b>${K.src ? `<button type="button" class="button small secondary" data-tm-convert>${esc(i18n('⇄ Changer en…'))}</button>` : ''}</div>`;
        const from = p.from?.t ? `<p class="tm-from">🧩 ${esc(i18n('venu de : {name}', {name: p.from.t}))}</p>` : ''; // 🧩 une copie piochée dans un autre trésor
        const title = from + fld('Titre du morceau', `<input type="text" data-tm-title value="${esc(p.title || '')}" maxlength="120">`) + ck('data-tm-hidetitle', 'Cacher le titre', p.hideTitle);
        const opts = optsHtml(p);
        const fl = arr(src.filters).map((f, i) => { const def = M().FILTERS.find(x => x[0] === f.k) || ['', '•', f.k]; return `<span class="tm-pill">${esc(def[1])} ${esc(i18n(def[2]))}${f.v !== undefined && f.v !== '' ? ` ${esc(f.k === 'gender' ? i18n(f.v === 'male' ? 'homme' : 'femme') : f.v)}` : ''} <button type="button" data-tm-unfilter="${i}" aria-label="${esc(i18n('Retirer ce filtre'))}">✕</button></span>`; }).join('');
        const data = K.src ? sect('🗂', 'D’où viennent les noms', fld('Qui', sel('data-tm-src="who"', M().WHO, src.who || 'scope')) + (['anc', 'desc'].includes(src.who) ? fld('Jusqu’à combien de générations', `<input type="number" min="1" max="40" data-tm-src="gens" value="${esc(src.gens || '')}" placeholder="${esc(i18n('toutes'))}">`) : '')
            + `<span class="tm-f"><span>${esc(i18n('Filtres'))}</span><div class="tm-row">${fl}<button type="button" class="tm-pill is-add" data-tm-addfilter>${esc(i18n('＋ Filtre'))}</button></div></span><div data-tm-filterrow hidden class="tm-filterrow">${sel('data-tm-fk', M().FILTERS.map(([k, ic, l]) => [k, `${ic} ${l}`]), 'born')}<input type="text" data-tm-fv aria-label="${esc(i18n('Valeur'))}"><button type="button" class="button small" data-tm-fok>${esc(i18n('Ajouter'))}</button></div>` + lockLine()) : '';
        const order = K.src ? sect('↕️', 'Ordre et nombre', sel('data-tm-src="sort"', M().SORTS, src.sort || 'birth') + seg('data-tm-srcv="dir"', [['asc', 'du plus ancien'], ['desc', 'du plus récent']], src.dir || 'asc') + fld('Montrer au plus', `<input type="number" min="1" max="500" data-tm-src="limit" value="${esc(src.limit || 8)}">`) + ck('data-tm-srcc="more"', 'Lien « … et N autres · tout voir »', src.more !== false)) : '';
        const show = K.modes ? sect('👁', 'Ce qu’on montre', seg('data-tm-showv="mode"', M().MODES.map(([k, ic, l]) => [k, `${ic} ${l}`]), sh.mode || 'list') + `<div class="tm-row">${M().FIELDS.map(([k, l]) => ck(`data-tm-field="${k}"`, l, arr(sh.fields).includes(k))).join('')}</div>` + ck('data-tm-showc="click"', 'Un clic ouvre la fiche', sh.click !== false) + ck('data-tm-showc="hideEmpty"', 'Cacher ce morceau s’il est vide', sh.hideEmpty))
            : sect('👁', 'Ce qu’on montre', ck('data-tm-showc="hideEmpty"', 'Cacher ce morceau s’il est vide', sh.hideEmpty));
        const style = sect('🎨', 'Style', fld('Largeur', seg('data-tm-stylev="w"', [['full', 'Toute'], ['half', '½'], ['third', '⅓']], st.w || 'full')) + fld('Cadre', seg('data-tm-stylev="frame"', [['', 'Comme le trésor'], ['none', 'Aucun'], ['cadre', '🖌 Cadres…']], st.frame || ''))
            + fld('Couleur', `<div class="tm-row">${seg('data-tm-stylev="color"', M().COLORS, M().COLORS.some(c => c[0] === (st.color || '')) ? st.color || '' : '#')}<button type="button" class="button small secondary" data-tm-mycolor>${esc(i18n('🎨 À moi…'))}</button></div>`));
        const bads = `<div data-tm-badvars>${badsHtml(p)}</div>`;
        return `${head}${title}${opts ? `<div class="tm-sect">${opts}${bads}</div>` : ''}${data}${order}${show}${style}`;
    }
    function badsHtml(p) {
        return bad(p).map(([, raw, sug]) => `<p class="tm-badvar">❗ ${esc(sug ? i18n('Mot inconnu : {x} — voulais-tu {y} ?', {x: `{${raw}}`, y: `{${sug}}`}) : i18n('Mot inconnu : {x}', {x: `{${raw}}`}))}${sug ? ` <button type="button" class="button small secondary" data-tm-fixvar="${esc(raw)}" data-tm-fixto="${esc(sug)}">${esc(i18n('Corriger'))}</button>` : ''}</p>`).join('');
    }
    function folderInfo() {
        const SG = window.LCNDA_SIDEGROUPS?.instances?.tresors; if (!SG) return null; const p = SG.prefs(); if (!p.enabled) return null;
        const key = M().keyOf(S.item.id); return {SG, p, key, cur: p.groups.find(g => g.items.includes(key))?.id || 'g_mes'};
    }
    function allHtml() {
        const it = S.item, d = it.data, ab = d.about || {}, w = d.where || {}, fi = folderInfo();
        const id = fld('Nom', `<input type="text" data-tm-name2 value="${esc(it.name)}" maxlength="120">`) + fld('Une phrase sous le titre', `<input type="text" data-tm-phrase value="${esc(d.phrase || '')}" maxlength="300">`)
            + `<span class="tm-f"><span>${esc(i18n('Icône'))}</span><div class="tm-row">${ICONS.slice(0, 8).map(e => `<button type="button" class="tm-emo${it.icon === e ? ' is-on' : ''}" data-tm-seticon="${esc(e)}">${esc(e)}</button>`).join('')}<button type="button" class="tm-pill" data-tm-icon>${esc(i18n('＋ Autre emoji…'))}</button></div></span>`
            + (fi ? fld('Rangé dans le dossier', `<select data-tm-folder>${fi.p.groups.map(g => `<option value="${esc(g.id)}" ${g.id === fi.cur ? 'selected' : ''}>${esc(g.icon)} ${esc(i18n(g.label))}</option>`).join('')}</select>`) + `<button type="button" class="link-button" data-tr-settings>${esc(i18n('＋ Nouveau dossier…'))}</button>` : '');
        const modes = [['base', 'Toute la base'], ['person', 'Une personne'], ['branch', 'Une branche'], ['place', 'Un lieu'], ['period', 'Une période']];
        const m = ab.mode === 'ask' ? (ab.was || 'person') : ab.mode || 'base';
        const about = sect('🎯', 'De qui parle ce trésor ?', seg('data-tm-about', modes, m)
            + (m === 'person' || m === 'branch' ? `<span class="tm-f"><span>${esc(i18n(m === 'branch' ? 'La branche de' : 'La personne'))}</span>${personPick('aboutperson', ab.person)}</span>` : '')
            + (m === 'place' ? `<span class="tm-f"><span>${esc(i18n('Le lieu'))}</span>${placePick('aboutplace', ab.place)}</span>` : '')
            + (m === 'period' ? `<div class="tm-row">${fld('De', `<input type="number" data-tm-ab="from" value="${esc(ab.from || '')}" style="width:6em">`)}${fld('À', `<input type="number" data-tm-ab="to" value="${esc(ab.to || '')}" style="width:6em">`)}</div>` : '')
            + ck('data-tm-ask', 'Laisser choisir à l’ouverture (« Pour qui ? ») — le même trésor sert pour n’importe qui', ab.mode === 'ask'));
        const refresh = sect('🔄', 'Mise à jour', seg('data-tm-refresh', [['open', 'À chaque ouverture'], ['day', 'Une fois par jour'], ['frozen', 'Figé à une date']], d.refresh || 'open')
            + (d.refresh === 'frozen' ? fld('La date', `<input type="date" data-tm-frozen value="${esc(d.frozenAt || new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10))}">`) : '') + ck('data-tm-daily', 'Changer le « au hasard » chaque jour (comme un widget)', d.dailyRandom !== false));
        const look = sect('🎨', 'Allure', `<button type="button" class="button small secondary" data-tm-design>${esc(i18n('🎨 Design de ce trésor… (police, couleurs, cadres)'))}</button>` + ck('data-tm-follow', 'Les morceaux suivent le design du trésor', d.follow !== false));
        const places = sect('📍', 'Où le voir', ck('data-tm-where="tresors"', 'Dans ✨ Trésors', w.tresors !== false) + ck('data-tm-where="widget"', 'En widget sur le tableau de bord', w.widget) + ck('data-tm-where="fiche"', 'En bloc sur la fiche des personnes concernées', w.fiche) + ck('data-tm-where="tab"', 'Dans un onglet à moi (Éditeur d’onglets)', w.tab));
        return `<div class="tm-sect tm-first">${id}</div>${about}${refresh}${look}${places}`;
    }
    function drawPanel() {
        const box = S.root.querySelector('[data-tm-setbody]'); if (!box) return;
        const p = S.sel && piece(S.sel); if (!p && S.rtab === 'piece') S.rtab = 'all';
        S.root.querySelectorAll('[data-tm-rtab]').forEach(b => { b.classList.toggle('is-on', b.dataset.tmRtab === S.rtab); b.disabled = b.dataset.tmRtab === 'piece' && !p; });
        const focus = document.activeElement && box.contains(document.activeElement) ? [document.activeElement.getAttribute('data-tm-opt') || '', document.activeElement.selectionStart] : null;
        box.innerHTML = S.rtab === 'piece' && p ? pieceHtml(p) : allHtml();
        if (focus?.[0]) { const el = box.querySelector(`[data-tm-opt="${focus[0]}"]`); if (el) { el.focus(); try { el.setSelectionRange(focus[1], focus[1]); } catch (_) {} } }
    }

    /* ── les gestes ── */
    /** ♿ sans glisser : Alt + → met le morceau dans la boîte juste au-dessus de lui (colonnes, groupe…), Alt + ← l'en sort (juste après
     *  sa boîte) ; Alt + ↑ / ↓ le monte ou le descend (heritage-dnd.js, ses boutons ↑ ↓). Le focus suit le morceau, le lecteur d'écran dit où. */
    function keyNest(e) {
        if (!e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || RO() || !S) return;
        const blk = e.target.closest?.('[data-tm-preview] .tm-blk'); if (!blk || e.target.closest('input, textarea, select, [contenteditable]')) return;
        const id = blk.dataset.tmP, w = where(id); if (!w) return;
        e.preventDefault(); e.stopPropagation();
        const [list, i] = w, p = list[i], isBox = k => !!M().KINDS[k]?.box; let msg = '';
        if (e.key === 'ArrowRight') {
            const box = list.slice(0, i).reverse().find(q => isBox(q.kind)); if (!box || isBox(p.kind)) return;
            change(i18n('Déplacé « {what} »', {what: M().kindLabel(p.kind)}), () => { list.splice(i, 1); (box.children = Array.isArray(box.children) ? box.children : []).push(p); });
            msg = i18n('Mis dans « {what} »', {what: box.title || M().kindLabel(box.kind)});
        } else {
            const parentOf = (l, pa = null) => { for (const q of l) { if (q.id === id) return pa; const r = Array.isArray(q.children) ? parentOf(q.children, q) : null; if (r) return r; } return null; };
            const par = parentOf(S.item.data.pieces); if (!par) return; const pw = where(par.id); if (!pw) return;
            change(i18n('Déplacé « {what} »', {what: M().kindLabel(p.kind)}), () => { list.splice(i, 1); pw[0].splice(pw[1] + 1, 0, p); });
            msg = i18n('Sorti de « {what} »', {what: par.title || M().kindLabel(par.kind)});
        }
        let n = 0; const back = () => { const b = S?.root?.querySelector(`[data-tm-preview] [data-tm-p="${CSS.escape(id)}"] :is([data-tm-up], [data-tm-down], button)`); if (b && !blk.isConnected) { b.focus(); ext.lecteurs?.announce?.(msg); } else if (n++ < 30) setTimeout(back, 80); };
        setTimeout(back, 30);
    }
    function bind(root) {
        const upd = (label, fn, o) => change(label, fn, o);
        root.addEventListener('keydown', keyNest);
        root.addEventListener('click', async e => {
            const t = e.target;
            if (t.closest('[data-tm-pickfrom]')) { pickPieces(); return; }
            const add = t.closest('[data-tm-add]'); if (add) { addPiece(add.dataset.tmAdd, add.dataset.tmOpts ? JSON.parse(add.dataset.tmOpts) : null, null, add.dataset.tmPtitle || ''); return; }
            const tool = t.closest('[data-tm-up], [data-tm-down], [data-tm-dup], [data-tm-del]');
            if (tool) { e.stopPropagation(); const id = tool.closest('[data-tm-p]').dataset.tmP; act(tool.hasAttribute('data-tm-up') ? 'up' : tool.hasAttribute('data-tm-down') ? 'down' : tool.hasAttribute('data-tm-dup') ? 'dup' : 'del', id); return; }
            const blk = t.closest('[data-tm-preview] .tm-blk'); if (blk && !t.closest('button, a, input, summary, select')) { S.sel = blk.dataset.tmP; S.rtab = 'piece'; root.querySelectorAll('[data-tm-preview] .tm-blk.is-sel').forEach(b => b.classList.remove('is-sel')); blk.classList.add('is-sel'); drawPanel(); return; }
            if (t.closest('[data-tm-addzone]')) { S.sel = ''; root.querySelectorAll('.tm-blk.is-sel').forEach(b => b.classList.remove('is-sel')); setTab('lib'); root.querySelector('[data-tm-lfind]')?.focus(); return; }
            if (t.closest('[data-tm-undo]')) return undo();
            if (t.closest('[data-tm-redo]')) return redo();
            const vb = t.closest('[data-tm-vars]'); if (vb) { S.vars = !S.vars; vb.setAttribute('aria-pressed', String(S.vars)); drawPreview(); return; }
            if (t.closest('[data-tm-design]')) { ext.tresorDesign?.open(M().keyOf(S.item.id)); return; }
            if (t.closest('[data-tm-printbtn]')) return share(S.item.id, 'print');
            if (t.closest('[data-tm-sharebtn]')) return share(S.item.id);
            if (t.closest('[data-tm-versions]')) return versionsDialog(S.item.id);
            if (t.closest('[data-tm-viewbtn]')) { await flush(); ext.tresors.open(M().keyOf(S.item.id)); return; }
            const vm = t.closest('[data-tm-viewmode]'); if (vm) { S.view = vm.dataset.tmViewmode; root.querySelectorAll('[data-tm-viewmode]').forEach(b => b.setAttribute('aria-pressed', String(b === vm))); const c = root.querySelector('[data-tm-canvas]'); c.className = 'tm-canvas is-' + S.view; return; }
            const mt = t.closest('[data-tm-mtab]'); if (mt) return setTab(mt.dataset.tmMtab);
            const rt = t.closest('[data-tm-rtab]'); if (rt) { S.rtab = rt.dataset.tmRtab; drawPanel(); return; }
            if (t.closest('[data-tm-icon]')) return pickIcon(t.closest('[data-tm-icon]'));
            const si = t.closest('[data-tm-seticon]'); if (si) return setIcon(si.dataset.tmSeticon);
            const fx = t.closest('[data-tm-fixvar]'); if (fx && S.sel) { const p0 = piece(S.sel); change(i18n('Mot corrigé'), () => { ['text', 'sub', 'author'].forEach(k => { if (p0.opts[k]) p0.opts[k] = p0.opts[k].split(`{${fx.dataset.tmFixvar}}`).join(`{${fx.dataset.tmFixto}}`); }); }); return; }
            const av = t.closest('[data-tm-addvar]'); if (av) { const ta = root.querySelector('[data-tm-setbody] textarea[data-tm-opt]'); if (ta) { const v = `{${av.dataset.tmAddvar.replace('au hasard: … | …', i18n('au hasard: Jadis | Autrefois')).replace('si métier: …', i18n('si métier: il était {métier}'))}}`, s = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, s) + v + ta.value.slice(ta.selectionEnd ?? s); ta.dispatchEvent(new Event('input', {bubbles: true})); ta.focus(); ta.setSelectionRange(s + v.length, s + v.length); } return; }
            const p = S.sel && piece(S.sel);
            const segBtn = t.closest('[data-tm-optv], [data-tm-srcv], [data-tm-showv], [data-tm-stylev]');
            if (segBtn && p) {
                const [grp, k] = segBtn.hasAttribute('data-tm-optv') ? ['opts', segBtn.dataset.tmOptv] : segBtn.hasAttribute('data-tm-srcv') ? ['src', segBtn.dataset.tmSrcv] : segBtn.hasAttribute('data-tm-showv') ? ['show', segBtn.dataset.tmShowv] : ['style', segBtn.dataset.tmStylev];
                return setSeg(p, grp, k, segBtn.dataset.val);
            }
            if (t.closest('[data-tm-convert]') && p) return convertMenu(p, t.closest('[data-tm-convert]'));
            if (t.closest('[data-tm-addfilter]')) { const r = root.querySelector('[data-tm-filterrow]'); if (r) { r.hidden = false; r.querySelector('[data-tm-fv]').focus(); } return; }
            if (t.closest('[data-tm-fok]') && p) { const r = root.querySelector('[data-tm-filterrow]'), k = r.querySelector('[data-tm-fk]').value; let v = r.querySelector('[data-tm-fv]').value.trim(); if (k === 'gender') v = /^f/i.test(v) ? 'female' : 'male'; if (['born', 'lived', 'before', 'after', 'occ', 'surname'].includes(k) && !v) { T().fail(r.querySelector('[data-tm-fv]'), i18n('Écris la valeur du filtre.')); return; } upd(i18n('Filtre ajouté'), () => { p.src.filters = [...arr(p.src.filters), {k, ...(v !== '' ? {v} : {})}]; }); return; }
            const uf = t.closest('[data-tm-unfilter]'); if (uf && p) { upd(i18n('Filtre retiré'), () => { p.src.filters.splice(Number(uf.dataset.tmUnfilter), 1); }); return; }
            const um = t.closest('[data-tm-unmedia]'); if (um && p) { upd(i18n('Photo retirée'), () => { p.opts.media.splice(Number(um.dataset.tmUnmedia), 1); }); return; }
            const md = t.closest('[data-tm-media]'); if (md && p) return pickMedia(p, md.dataset.tmMedia);
            if (t.closest('[data-tm-draw]') && p) return drawDialog(p);
            if (t.closest('[data-tm-mycolor]') && p) { const b = t.closest('[data-tm-mycolor]'); UI().openColorBox?.(b, {get: () => (/^#/.test(p.style.color || '') ? p.style.color : '#3c78d8'), set: (v, fin) => { if (fin !== false && /^#[0-9a-f]{6}$/i.test(v || '')) upd(i18n('Couleur'), () => { p.style.color = v; }, {coalesce: 'color'}); }}); return; }
            const ab = t.closest('[data-tm-about]'); if (ab) { const v = ab.dataset.val; upd(i18n('De qui parle le trésor'), it => { const a = it.data.about; it.data.about = {...a, mode: a.mode === 'ask' && ['person', 'branch'].includes(v) ? 'ask' : v, was: v}; if (it.data.about.mode === 'ask' && !['person', 'branch'].includes(v)) it.data.about.mode = v; if (v === 'period' && !a.from) { it.data.about.from = 1900; it.data.about.to = 1950; } }); return; }
            const rf = t.closest('[data-tm-refresh]'); if (rf) { upd(i18n('Mise à jour'), it => { it.data.refresh = rf.dataset.val; if (rf.dataset.val === 'frozen' && !it.data.frozenAt) it.data.frozenAt = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }); return; }
        });
        root.addEventListener('input', e => {
            const t = e.target, p = S.sel && piece(S.sel);
            if (t.matches('[data-tm-name], [data-tm-name2]')) { change(i18n('Renommé'), it => { it.name = t.value; }, {panel: false, coalesce: 'name'}); const o = root.querySelector(t.matches('[data-tm-name]') ? '[data-tm-name2]' : '[data-tm-name]'); if (o) o.value = t.value; return; }
            if (t.matches('[data-tm-phrase]')) return change(i18n('Phrase changée'), it => { it.data.phrase = t.value; }, {panel: false, coalesce: 'phrase'});
            if (!p) return;
            if (t.matches('[data-tm-title]')) return change(i18n('Titre changé'), () => { p.title = t.value; }, {panel: false, coalesce: 'title' + p.id});
            if (t.matches('textarea[data-tm-opt], input[type=text][data-tm-opt]')) { change(i18n('Texte changé'), () => { p.opts[t.dataset.tmOpt] = t.value; }, {panel: false, coalesce: 'opt' + p.id + t.dataset.tmOpt}); const bv = root.querySelector('[data-tm-badvars]'); if (bv) bv.innerHTML = badsHtml(p); return; }
        });
        root.addEventListener('change', e => {
            const t = e.target, p = S.sel && piece(S.sel), it = S.item;
            if (t.matches('[data-tm-folder]')) return setFolder(t.value);
            if (t.matches('[data-tm-ask]')) return change(i18n('« Pour qui ? »'), x => { const a = x.data.about; x.data.about = t.checked ? {...a, was: a.mode === 'ask' ? a.was : a.mode, mode: 'ask'} : {...a, mode: ['person', 'branch'].includes(a.was) ? a.was : 'person'}; });
            if (t.matches('[data-tm-ab]')) return change(i18n('La période'), x => { x.data.about[t.dataset.tmAb] = Number(t.value) || ''; });
            if (t.matches('[data-tm-frozen]')) return change(i18n('Figé à une date'), x => { x.data.frozenAt = t.value; });
            if (t.matches('[data-tm-daily]')) return change(i18n('Le hasard du jour'), x => { x.data.dailyRandom = t.checked; });
            if (t.matches('[data-tm-follow]')) return change(i18n('Design des morceaux'), x => { x.data.follow = t.checked; });
            if (t.matches('[data-tm-where]')) return change(i18n('Où le voir'), x => { x.data.where = {...x.data.where, [t.dataset.tmWhere]: t.checked}; });
            void it;
            if (!p) return;
            if (t.matches('[data-tm-hidetitle]')) return change(i18n('Titre caché'), () => { p.hideTitle = t.checked; });
            if (t.matches('select[data-tm-opt], input[type=number][data-tm-opt], input[type=date][data-tm-opt]')) return change(i18n('Réglage changé'), () => { p.opts[t.dataset.tmOpt] = t.type === 'number' ? Number(t.value) || '' : t.value; if (p.kind === 'feature' && t.dataset.tmOpt === 'key') { const f = (ext.tresorFeatures || []).find(x => x.key === t.value); if (f && !p.title) p.title = `${f.icon} ${i18n(f.title)}`; } });
            if (t.matches('[data-tm-optc]')) return change(i18n('Réglage changé'), () => { p.opts[t.dataset.tmOptc] = t.checked; });
            if (t.matches('[data-tm-src]')) return change(i18n('Données du morceau'), () => { const k = t.dataset.tmSrc; p.src[k] = t.type === 'number' ? Number(t.value) || '' : t.value; });
            if (t.matches('[data-tm-srcc]')) return change(i18n('Données du morceau'), () => { p.src[t.dataset.tmSrcc] = t.checked; });
            if (t.matches('[data-tm-showc]')) return change(i18n('Ce qu’on montre'), () => { p.show[t.dataset.tmShowc] = t.checked; });
            if (t.matches('[data-tm-field]')) return change(i18n('Ce qu’on montre'), () => { const k = t.dataset.tmField, f = new Set(arr(p.show.fields)); if (t.checked) f.add(k); else f.delete(k); p.show.fields = M().FIELDS.map(x => x[0]).filter(x => f.has(x)); });
            if (t.matches('[data-tm-evt]')) return change(i18n('Les événements'), () => { const k = t.dataset.tmEvt, f = new Set(arr(p.src.types)); if (t.checked) f.add(k); else f.delete(k); p.src.types = [...f]; });
        });
        root.addEventListener('picker-change', e => {
            const box = e.target.closest?.('[data-tm-pk]'); if (!box) return;
            const v = e.detail?.item && !e.detail.item.free ? Number(e.detail.item.id) || 0 : 0, k = box.dataset.tmPk, p = S.sel && piece(S.sel);
            if (k === 'aboutperson') return change(i18n('La personne du trésor'), it => { it.data.about.person = v; });
            if (k === 'aboutplace') return change(i18n('Le lieu du trésor'), it => { it.data.about.place = v; });
            if (p) change(i18n('Réglage changé'), () => { p.opts[k] = v; });
        });
        root.querySelector('[data-tm-lfind]').addEventListener('input', drawLib);
        // glisser un morceau de la bibliothèque (ou de l'aperçu) à sa place
        root.addEventListener('dragstart', e => {
            const a = e.target.closest?.('[data-tm-add]'); if (a) { e.dataTransfer.setData('text/plain', 'tm-add:' + JSON.stringify({k: a.dataset.tmAdd, o: a.dataset.tmOpts ? JSON.parse(a.dataset.tmOpts) : null, t: a.dataset.tmPtitle || ''})); e.dataTransfer.effectAllowed = 'copy'; return; }
            const b = e.target.closest?.('[data-tm-preview] .tm-blk'); if (b) { e.dataTransfer.setData('text/plain', 'tm-move:' + b.dataset.tmP); e.dataTransfer.effectAllowed = 'move'; e.stopPropagation(); }
        });
        const dropTarget = e => { const b = e.target.closest?.('[data-tm-preview] .tm-blk'); const box = e.target.closest?.('.tm-drop, .tm-colsbox, .tm-grp > .tm-rows'); return {b, box}; };
        root.addEventListener('dragover', e => { if (!e.target.closest?.('[data-tm-canvas]')) return; e.preventDefault(); root.querySelectorAll('.is-dropbefore').forEach(x => x.classList.remove('is-dropbefore')); const {b} = dropTarget(e); if (b) b.classList.add('is-dropbefore'); });
        root.addEventListener('dragleave', e => { if (!e.relatedTarget || !root.contains(e.relatedTarget)) root.querySelectorAll('.is-dropbefore').forEach(x => x.classList.remove('is-dropbefore')); });
        root.addEventListener('drop', e => {
            if (!e.target.closest?.('[data-tm-canvas]')) return; e.preventDefault();
            root.querySelectorAll('.is-dropbefore').forEach(x => x.classList.remove('is-dropbefore'));
            const raw = e.dataTransfer.getData('text/plain') || '', {b} = dropTarget(e);
            const emptyBox = e.target.closest('.tm-drop')?.closest('.tm-blk');
            const at = emptyBox ? {into: emptyBox.dataset.tmP} : b ? {before: b.dataset.tmP} : null;
            if (raw.startsWith('tm-add:')) { const x = JSON.parse(raw.slice(7)); S.sel = ''; addPiece(x.k, x.o, at, x.t); }
            else if (raw.startsWith('tm-move:')) moveBefore(raw.slice(8), at?.before || '', at?.into || '');
        });
    }
    /** un bouton d'une rangée (data-tm-optv="clé" data-val="valeur") : la valeur dans opts, src, show ou style */
    function setSeg(p, grp, k, value) {
        if (grp === 'style' && k === 'color' && value === '#') return;
        change(i18n('Réglage changé'), () => { const o = grp === 'opts' ? p.opts : grp === 'src' ? p.src : grp === 'show' ? p.show : p.style; o[k] = value; if (grp === 'style' && k === 'frame' && value === 'cadre') setTimeout(() => cadreEditor(p), 0); });
    }
    /** 🖌 le cadre d'un morceau : l'éditeur de 🖌 Cadres */
    function cadreEditor(p) {
        const C = ext.cadres; if (!C?.editor) return;
        const anchor = S.root.querySelector('[data-tm-stylev="frame"][data-val="cadre"]') || S.root.querySelector('[data-tm-setbody]');
        C.editor(anchor, p.style.cadre || {}, st => { change(i18n('Cadre du morceau'), () => { p.style.cadre = C.clean(st); }, {panel: false, coalesce: 'cadre' + p.id}); }, {title: i18n('🖌 Cadre de ce morceau'), sides: false});
    }
    function convertMenu(p, anchor) {
        const K = M().KINDS, items = Object.entries(K).filter(([k, v]) => v.src && k !== p.kind).map(([k, v]) => ({icon: v.icon, label: i18n(v.label), run: () => change(i18n('Changé en « {what} »', {what: i18n(v.label)}), () => { const fresh = np(k); p.kind = k; p.opts = {...fresh.opts, ...(p.opts || {})}; p.show = {...fresh.show, ...p.show, mode: k === 'portraits' ? 'portraits' : p.show?.mode}; if (K[k].types && !arr(p.src.types).length) p.src.types = ['BIRT', 'MARR', 'DEAT']; })}));
        UI().menuAt?.(anchor, items, {title: i18n('⇄ Changer en… (les filtres restent)')});
    }
    function setIcon(e) { if (!EMOJI.test(e)) { toast(i18n('Une icône est un emoji (pas de lettres, pas de logos).'), 'error'); return; } change(i18n('Icône changée'), it => { it.icon = e; }); S.root.querySelector('[data-tm-icon]').textContent = e; }
    function pickIcon(anchor) {
        const items = ICONS.map(e => ({icon: e, label: e, run: () => setIcon(e)}));
        items.push('-', {icon: '＋', label: i18n('Autre emoji…'), run: () => ext.openDialog({eyebrow: i18n('TRÉSORS'), title: i18n('Une icône à moi'), submitLabel: i18n('Choisir'), body: `<label class="tm-f"><span>${esc(i18n('Un emoji (pas de lettres, pas de logos de marques)'))}</span><input type="text" name="tm_emoji" maxlength="8" autocomplete="off"></label>`,
            onSubmit: form => { const v = form.elements.tm_emoji.value.trim(); if (!EMOJI.test(v)) return T().fail(form.elements.tm_emoji, i18n('Une icône est un emoji (pas de lettres, pas de logos).')); setIcon(v); }})});
        UI().menuAt?.(anchor, items, {title: i18n('Icône')});
    }
    function setFolder(gid) {
        const f = folderInfo(); if (!f) return;
        const p = f.p; p.groups.forEach(g => { g.items = g.items.filter(k => k !== f.key); }); const g = p.groups.find(x => x.id === gid); if (g) g.items.push(f.key);
        try { localStorage.setItem('genealogie-tresors-groups', JSON.stringify({enabled: p.enabled, groups: p.groups, open: p.open, closedMode: p.closedMode, openState: p.openState})); } catch (_) {}
        toast(i18n('Rangé dans « {f} ».', {f: g ? i18n(g.label) : ''}));
    }
    async function pickMedia(p, what) {
        const P = window.LCNDA_PICKER; if (!P?.openMediaPicker) return;
        if (what === 'media') { const l = await P.openMediaPicker({multiple: true, types: ['image']}); if (!l || !l.length) return; change(i18n('Photos ajoutées'), () => { p.opts.media = [...arr(p.opts.media), ...l.map(m => ({id: m.id, filename: m.filename, thumbnail: m.thumbnail || '', title: m.title || ''}))].slice(0, 40); }); return; }
        const m = await P.openMediaPicker(what === 'doc' ? {} : {types: ['image']}); if (!m) return;
        change(i18n('Image choisie'), () => { p.opts[what === 'doc' ? 'media' : what] = {id: m.id, filename: m.filename, title: m.title || ''}; });
    }
    /** ✏️ dessin libre : une petite toile, le crayon aux couleurs de l'app ; gardé en image (dans le trésor) */
    function drawDialog(p) {
        const cols = (ext.cadres?.PALETTE || [['encre', '', '', '#080808'], ['bleu', '', '', '#0066cc']]).slice(0, 8).map(c => c[3] || (c[1].startsWith('#') ? c[1] : '#080808'));
        ext.openDialog({eyebrow: i18n('TRÉSORS'), title: i18n('✏️ Dessin libre'), wide: true, submitLabel: i18n('Enregistrer le dessin'),
            body: `<div class="tm-drawbox"><div class="tm-row">${cols.map((c, i) => `<button type="button" class="tm-sw${i ? '' : ' is-on'}" data-tm-pen="${esc(c)}" style="background:${esc(c)}" aria-label="${esc(c)}"></button>`).join('')}<label class="tm-ck">${esc(i18n('Épaisseur'))} <input type="range" min="1" max="24" value="4" data-tm-size></label><button type="button" class="button small secondary" data-tm-dundo>↶</button><button type="button" class="button small secondary" data-tm-dclear>${esc(i18n('Tout effacer'))}</button></div><canvas width="800" height="500" class="tm-drawcv"></canvas></div>`,
            onOpen: d => {
                const cv = d.querySelector('canvas'), x = cv.getContext('2d'); let pen = cols[0], down = false; const hist = [];
                x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
                if (p.opts.img) { const im = new Image(); im.onload = () => x.drawImage(im, 0, 0, cv.width, cv.height); im.src = p.opts.img; }
                const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
                cv.addEventListener('pointerdown', e => { down = true; hist.push(x.getImageData(0, 0, cv.width, cv.height)); if (hist.length > 30) hist.shift(); x.beginPath(); x.moveTo(...pos(e)); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = pen; x.lineWidth = Number(d.querySelector('[data-tm-size]').value); cv.setPointerCapture(e.pointerId); });
                cv.addEventListener('pointermove', e => { if (!down) return; x.lineTo(...pos(e)); x.stroke(); });
                cv.addEventListener('pointerup', () => { down = false; });
                d.addEventListener('click', e => { const b = e.target.closest('[data-tm-pen]'); if (b) { pen = b.dataset.tmPen; d.querySelectorAll('[data-tm-pen]').forEach(y => y.classList.toggle('is-on', y === b)); }
                    if (e.target.closest('[data-tm-dundo]') && hist.length) x.putImageData(hist.pop(), 0, 0);
                    if (e.target.closest('[data-tm-dclear]')) { hist.push(x.getImageData(0, 0, cv.width, cv.height)); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); } });
                d.__cv = cv;
            },
            onSubmit: form => { const url = form.closest('dialog').__cv.toDataURL('image/png'); if (url.length > 1500000) { toast(i18n('Ce dessin est trop lourd.'), 'error'); return false; } change(i18n('Dessin'), () => { p.opts.img = url; }); }});
    }
    async function flush() { if (S?.saveT) { clearTimeout(S.saveT); S.saveT = null; await doSave(); } }
    // ⌘Z, ⇧⌘Z : le trésor ouvert. Sur window en capture : app.js écoute ⌘Z sur document en capture (« Annuler la dernière modification d'une fiche »), il passait avant et défaisait une fiche
    window.addEventListener('keydown', e => {
        if (!S?.root?.isConnected || !S.root.offsetParent || !(e.ctrlKey || e.metaKey) || e.altKey || String(e.key || '').toLowerCase() !== 'z') return;
        const t = e.target, loose = !t || t.nodeType !== 1 || t === document.body || t === document.documentElement;
        if (!loose && (!S.root.contains(t) || t.closest('input, textarea, select, [contenteditable]')) || document.querySelector('dialog[open]')) return;
        e.preventDefault(); e.stopPropagation(); if (e.shiftKey) redo(); else undo();
    }, true);
    window.addEventListener('hashchange', () => { if (S && !location.hash.startsWith('#tresors/atelier-')) flush(); });

    /* ═════════ 🕘 Les versions ═════════ */
    async function versionsHtml(id) {
        const l = await M().versions(id), it = M().byId(id);
        return `<p class="tm-vtitle"><b>${esc(i18n('🕘 Versions de « {name} »', {name: it?.name || ''}))}</b></p><ul class="tm-hist">${l.map((v, i) => `<li><span><b>${T().when ? T().when(v.created_at) : esc(v.created_at)}</b><br><small>${esc(v.label)}</small></span>${i === 0 ? `<span class="tm-pill">${esc(i18n('actuelle'))}</span>` : RO() ? '' : `<button type="button" class="button small secondary" data-tm-revert="${v.id}" data-tm-of="${id}">${esc(i18n('↺ Revenir'))}</button>`}</li>`).join('') || `<li>${esc(i18n('Pas encore de version.'))}</li>`}</ul><p class="tm-muted tm-small">${esc(i18n('Une version est gardée à chaque séance de travail (les 30 dernières). « Revenir » garde aussi la version d’avant : rien ne se perd.'))}</p>`;
    }
    async function versionsDialog(id) {
        await flush();
        ext.openDialog({eyebrow: i18n('TRÉSORS'), title: i18n('🕘 Versions'), submitLabel: i18n('Fermer'), body: `<div data-tm-vbox>${await versionsHtml(id)}</div>`,
            onOpen: d => d.addEventListener('click', async e => { const b = e.target.closest('[data-tm-revert]'); if (!b) return; await doRevert(Number(b.dataset.tmOf), Number(b.dataset.tmRevert)); d.querySelector('[data-tm-vbox]').innerHTML = await versionsHtml(id); }), onSubmit: () => true});
    }
    async function doRevert(id, v) {
        const it = await M().revert(id, v);
        if (S?.item?.id === id && S.root?.isConnected) { S.hist.push(snap()); S.item = clone(it); S.design = JSON.stringify(M().designOf(id)); S.root.querySelector('[data-tm-name]').value = it.name; S.root.querySelector('[data-tm-icon]').textContent = it.icon; S.sel = ''; drawPanel(); drawPreview(); }
        toast(i18n('↺ Revenu à cette version. La version d’avant est gardée dans la liste.'));
        const ws = A().$('#workspace'); if (ws?.querySelector('[data-tm-manage]')) manage(ws, id);
    }
    document.addEventListener('click', async e => { const b = e.target.closest('[data-tm-manage] [data-tm-revert]'); if (b) { e.preventDefault(); await doRevert(Number(b.dataset.tmOf), Number(b.dataset.tmRevert)); } });

    /* ═════════ ④ Mes trésors ═════════ */
    let vSel = 0;
    const manageHere = () => { const ws = A().$('#workspace'); if (ws?.querySelector('[data-tm-manage]')) return manage(ws); }; // jamais par-dessus un autre écran
    async function manage(ws, selId = vSel) {
        const l = M().list(), Tt = T(), ro = RO();
        const fi = window.LCNDA_SIDEGROUPS?.instances?.tresors?.prefs?.();
        const folder = it => { const g = fi?.groups?.find(x => x.items.includes(M().keyOf(it.id))); return g ? `${g.icon} ${i18n(g.label)}` : i18n('🪄 Mes trésors'); };
        const about = it => { const a = it.data.about || {}, tr = Tt._lastTree; void tr; return a.mode === 'period' ? i18n('période {a}–{b}', {a: a.from || '?', b: a.to || '?'}) : a.mode === 'ask' ? i18n('« Pour qui ? » à l’ouverture') : a.mode === 'branch' ? i18n('une branche') : a.mode === 'person' ? i18n('une personne') : a.mode === 'place' ? i18n('un lieu') : i18n('toute la base'); };
        const head = window.LCNDA_UI.pageHeader({where: i18n('Trésors'), icon: '🪄', title: i18n('Mes trésors'), help: i18n('Les trésors que tu as fabriqués. Ouvre, change, copie, envoie à un cousin.'), back: `<nav class="h-tr-back"><button type="button" class="link-button" data-tr-home>${esc(i18n('← Tous les trésors'))}</button></nav>`, barKey: 'tresors-mes-gerer',
            actions: ro ? [] : [`<button type="button" class="button" data-tr-create data-bar-item="create">${esc(i18n('＋ Créer un trésor'))}</button>`, `<button type="button" class="button secondary" data-tm-importbtn data-bar-item="import">${esc(i18n('⤒ Importer un fichier…'))}</button>`]});
        if (!l.find(x => x.id === selId)) selId = l[0]?.id || 0; vSel = selId;
        const row = it => `<div class="tm-mrow${it.id === selId ? ' is-sel' : ''}" data-tm-row="${it.id}"><span class="tm-mic" aria-hidden="true">${esc(it.icon)}</span><div class="tm-mtxt"><b data-tm-rname>${esc(it.name)}</b><small>${esc([folder(it), i18n('{n} morceaux', {n: arr(it.data.pieces).length}), about(it), it.data.origin?.from === 'app' || it.data.origin?.from === 'mine' ? i18n('parti de « {x} »', {x: it.data.origin.label}) : ''].filter(Boolean).join(' · '))} · ${Tt.when ? Tt.when(it.updated_at) : esc(it.updated_at)}</small></div>
            <div class="tm-macts">${ro ? '' : `<button type="button" class="button small" data-tm-medit="${it.id}">${esc(i18n('✎ Modifier'))}</button>`}<button type="button" class="button small secondary" data-tm-mopen="${it.id}">${esc(i18n('↗ Ouvrir'))}</button>${ro ? '' : `<button type="button" class="button small secondary" data-tm-mdup="${it.id}">${esc(i18n('⧉ Dupliquer'))}</button><button type="button" class="button small secondary" data-tm-mren="${it.id}">${esc(i18n('✎ Renommer'))}</button><button type="button" class="button small secondary" data-tm-mfile="${it.id}">${esc(i18n('⤓ Fichier'))}</button><button type="button" class="button small secondary" data-tm-mver="${it.id}">${esc(i18n('🕘 Versions'))}</button><button type="button" class="button small secondary danger" data-tm-mdel="${it.id}" aria-label="${esc(i18n('Supprimer'))}" title="${esc(i18n('Supprimer'))}">🗑</button>`}</div></div>`;
        ws.innerHTML = `<section class="page h-tr tm-manage" data-tm-manage>${head}<div class="tm-two"><div class="tm-mlist">${l.map(row).join('') || A().empty(i18n('Aucun trésor à toi pour l’instant'), {icon: '🪄', hint: i18n('« ＋ Créer un trésor » : une page vide, ou la copie d’un trésor de l’app.')})}</div><aside class="tm-panel tm-vpanel" data-tm-vpanel>${selId ? `<div class="tm-pad">${await versionsHtml(selId)}</div>` : ''}</aside></div>
            <p class="tm-lockline">🔒 ${esc(i18n('Le fichier trésor (« .lcnda-tresor.json ») n’emporte que la forme : les morceaux, leurs réglages, le design — jamais les fiches. Chez le cousin, il se remplit avec sa base.'))}</p></section>`;
    }
    document.addEventListener('click', async e => {
        const root = e.target.closest?.('[data-tm-manage]'); if (!root) return;
        const b = e.target.closest('button'); if (!b) return;
        const id = Number(b.dataset.tmMedit || b.dataset.tmMopen || b.dataset.tmMdup || b.dataset.tmMren || b.dataset.tmMfile || b.dataset.tmMdel || b.dataset.tmMver || 0);
        const ws = A().$('#workspace');
        try {
            if (b.hasAttribute('data-tm-importbtn')) return importFile();
            if (b.dataset.tmMedit) return open(id);
            if (b.dataset.tmMopen) return ext.tresors.open(M().keyOf(id));
            if (b.dataset.tmMver) { vSel = id; return manage(ws, id); }
            if (b.dataset.tmMfile) return exportFile(id);
            if (b.dataset.tmMdup) { const dr = draftFrom(M().keyOf(id)); const it = await createItem(dr, i18n('Créé à partir de « {name} »', {name: M().byId(id).name})); A().undoToast?.(i18n('« {name} » dupliqué.', {name: it.name}), {undo: async () => { await M().remove(it.id, {after: manageHere}); }}); return manage(ws, it.id); }
            if (b.dataset.tmMdel) return M().remove(id, {after: manageHere});
            if (b.dataset.tmMren) { const r = b.closest('[data-tm-row]'), nameEl = r.querySelector('[data-tm-rname]'), it = M().byId(id);
                nameEl.outerHTML = `<input type="text" class="tm-rinput" data-tm-rin value="${esc(it.name)}" maxlength="120" aria-label="${esc(i18n('Nouveau nom'))}">`;
                const inp = r.querySelector('[data-tm-rin]'); inp.focus(); inp.select();
                const done = async ok => { if (inp.dataset.done) return; inp.dataset.done = '1'; const v = inp.value.trim(); if (ok && v && v !== it.name) { const before = it.name; await M().save({...it, name: v}, {label: i18n('Renommé'), session: 'r' + Date.now().toString(36)}); A().undoToast?.(i18n('Renommé en « {name} ».', {name: v}), {undo: async () => { await M().save({...M().byId(id), name: before}, {label: i18n('↶ Nom remis'), session: 'r' + Date.now().toString(36)}); manageHere(); }}); } manageHere(); };
                inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); done(true); } if (ev.key === 'Escape') done(false); });
                inp.addEventListener('blur', () => done(true));
            }
        } catch (err) { toast(err?.message || String(err), 'error'); }
    });

    /* ═════════ Le fichier trésor ═════════ */
    function exportFile(id) {
        const it = M().byId(id); if (!it) return;
        const json = JSON.stringify(M().fileOf(it), null, 1);
        T().download(`${String(it.name).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || 'tresor'}.lcnda-tresor.json`, new Blob([json], {type: 'application/json'}));
        toast(i18n('⤓ Fichier trésor enregistré : la forme seulement, sans aucune fiche.'));
    }
    function importFile() {
        if (RO()) return;
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
        inp.addEventListener('change', async () => {
            const f = inp.files?.[0]; if (!f) return;
            try { const dr = M().fromFile(await f.text().then(JSON.parse).catch(() => null)); const it = await createItem(dr, i18n('Importé d’un fichier')); toast(i18n('📥 « {name} » ajouté à tes trésors.', {name: it.name})); open(it.id); }
            catch (err) { toast(err?.message || i18n('Ce fichier n’est pas un fichier trésor.'), 'error'); }
        });
        document.body.appendChild(inp); inp.click(); setTimeout(() => inp.remove(), 60000);
        importFile.last = inp;
    }

    /* ═════════ ⑤ Partager, imprimer, exporter ═════════ */
    /** le trésor dessiné « pour sortir » (sans vivants ni fiches confidentielles), dans une page du trésor hors de l'écran (pour son design) */
    async function outNode(id, {hideQuiz = false} = {}) {
        const it = M().byId(id); if (!it) throw new Error(i18n('Ce trésor n’existe plus.'));
        const page = document.createElement('section'); page.dataset.trPage = M().keyOf(id); page.className = 'tm-outpage'; page.setAttribute('aria-hidden', 'true');
        page.innerHTML = '<div data-tr-body><div data-tm-out></div></div>'; document.body.appendChild(page);
        const host = page.querySelector('[data-tm-out]');
        await M().renderInto(host, it, {out: true, subjectId: subjOfPage(id), noHead: true});
        if (it.data.phrase) host.insertAdjacentHTML('afterbegin', `<p class="tm-lead">${M().fill(it.data.phrase, await M().ctxFor(it, {out: true}), 'phrase')}</p>`);
        if (hideQuiz) { const ans = [...host.querySelectorAll('.tm-isquiz [data-tm-a]')].map(q => [q.querySelector('p b')?.textContent || '', q.dataset.tmA]); host.querySelectorAll('.tm-isquiz').forEach(q => q.remove()); if (ans.length) host.insertAdjacentHTML('beforeend', `<section class="tm-blk tm-answers"><h4 class="tm-h">${esc(i18n('Réponses'))}</h4><ol>${ans.map(([q, a]) => `<li>${esc(q)} — <b>${esc(a)}</b></li>`).join('')}</ol></section>`); }
        host.querySelectorAll('.tm-tabpane[hidden]').forEach(p => { p.hidden = false; });
        ext.tresorDesign?.apply(page);
        return {it, page, host};
    }
    const subjOfPage = id => { try { return Number(JSON.parse(sessionStorage.getItem('genealogie-tresors-mes-pour') || '{}')[id]) || 0; } catch (_) { return 0; } };
    const FORMATS = [['a4p', 'A4 debout', '210mm 297mm'], ['a4l', 'A4 couché', '297mm 210mm'], ['a3', 'A3 (affiche)', '297mm 420mm'], ['a5', 'Livret A5', '148mm 210mm']];
    const printCss = (fmt, perPiece) => `@page{size:${(FORMATS.find(f => f[0] === fmt) || FORMATS[0])[2]};margin:10mm}.pg{max-width:none!important}.tm-rows{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4mm}.tm-blk{grid-column:span 6;border:1.5px solid #111;padding:3mm;break-inside:avoid}.tm-blk.is-half{grid-column:span 3}.tm-blk.is-third{grid-column:span 2}.tm-noframe{border:0}.tm-h{margin:0 0 2mm;font-size:11pt;color:#0066cc}.tm-count{text-align:center}.tm-count strong{display:block;font-size:20pt}.tm-ppl{display:grid;gap:1.5mm}.tm-ppl li{display:flex;gap:2mm;align-items:center}.tm-ppl small{display:block;color:#555}.tm-av{width:9mm;height:9mm;border:1px solid #111;display:inline-grid;place-items:center;font-size:7pt;object-fit:cover}.tm-wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(25mm,1fr));gap:2mm;text-align:center}.tm-wall .tm-av{width:20mm;height:20mm}.tm-frise{display:none}.tm-frise-list{display:block}.tm-bars{list-style:none;padding:0}.tm-bars li{display:grid;grid-template-columns:30mm 1fr 10mm;gap:2mm;align-items:center}.tm-bars i{display:block;height:3mm;background:#0066cc}.tm-gal{display:grid;grid-template-columns:repeat(4,1fr);gap:2mm}.tm-gal img,.tm-doc img,.tm-drawing{max-width:100%}.tm-quote{font-style:italic;border-left:3px solid #0066cc;padding-left:3mm;margin:0}.tm-opts{display:grid;grid-template-columns:1fr 1fr;gap:1mm}.tm-opts button{border:1px solid #111}.tm-answer{display:none}.is-done .tm-answer{display:block}.tm-riddle li[hidden]{display:list-item}.tm-tabbar{display:none}.tm-map,.tm-cols-chart,.tm-pie svg{max-width:100%;height:auto}.tm-pie{display:flex;gap:4mm}.tm-pie svg{width:35mm}.tm-tree .tm-tr-row{display:flex;gap:2mm;justify-content:center;margin:1mm 0}.tm-tb{border:1px solid #111;padding:1mm 2mm;font-size:8pt}.tm-tb small{display:block}.tm-cal{display:inline-block;border:1px solid #111;text-align:center;padding:1mm 3mm}.tm-cal b,.tm-cal strong{display:block}.tm-scroll table{border-collapse:collapse;width:100%}.tm-scroll td,.tm-scroll th{border:1px solid #999;padding:1mm;font-size:8pt;text-align:left}.tm-lead{color:#555}.tm-src a{color:#0066cc}${perPiece ? '.tm-blk{break-before:auto}.tm-blk:has(.tm-ppl,.tm-ev,.tm-scroll,.tm-path){break-before:page}' : ''}`;
    async function doPrint(id, {fmt = 'a4p', perPiece = false, hideQuiz = false} = {}) {
        const {it, page, host} = await outNode(id, {hideQuiz});
        try { T().printNode(`${it.icon} ${it.name}`, host, printCss(fmt, perPiece)); } finally { setTimeout(() => page.remove(), 400); }
    }
    async function exportHtml(id) {
        const {it, page, host} = await outNode(id);
        try {
            host.querySelectorAll('.h-tr-noprint, script').forEach(x => x.remove());
            const dz = ext.tresorDesign?.printParts ? ext.tresorDesign.printParts(host) : {css: ''};
            const doc = `<!doctype html><html lang="${esc(window.LCNDA_I18N?.lang || 'fr')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(it.name)}</title><style>body{margin:0;background:#fbfbfb;color:#111;font-family:Georgia,serif}.pg{max-width:900px;margin:0 auto;padding:16px}${printCss('a4p', false).replace(/@page\{[^}]*\}/, '')}.tm-answer{display:block}${dz.css || ''}@media(max-width:600px){.tm-blk.is-half,.tm-blk.is-third{grid-column:span 6}}</style></head><body><main class="pg"><h1>${esc(it.icon)} ${esc(it.name)}</h1>${host.innerHTML.replace(/src="media\//g, `src="${esc(location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''))}media/`)}</main></body></html>`;
            T().download(`${String(it.name).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || 'tresor'}.html`, new Blob([doc], {type: 'text/html;charset=utf-8'}));
        } finally { page.remove(); }
    }
    async function pngBlob(id) {
        const {it, page, host} = await outNode(id);
        try {
            host.querySelectorAll('.h-tr-noprint').forEach(x => x.remove());
            await Promise.all([...host.querySelectorAll('img')].map(async img => { try { const b = await fetch(img.src).then(r => r.blob()); img.src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); } catch (_) { img.remove(); } }));
            const w = 900, box = document.createElement('div'); box.style.cssText = `position:absolute;left:-20000px;top:0;width:${w}px;background:#fff`; box.innerHTML = `<main class="pg">${host.innerHTML}</main>`; document.body.appendChild(box); const h = Math.min(12000, Math.max(300, box.scrollHeight + 80)); box.remove();
            const css = `.pg{width:${w - 40}px;padding:20px;background:#fff;color:#111;font-family:Georgia,serif}${printCss('a4p', false).replace(/@page\{[^}]*\}/, '').replace(/mm/g, 'px').replace(/(\d+(?:\.\d+)?)px/g, (m, n) => `${(Number(n) * 3.4).toFixed(1)}px`)}`;
            const xml = new XMLSerializer().serializeToString(Object.assign(document.createElement('div'), {innerHTML: `<h1>${esc(it.icon)} ${esc(it.name)}</h1>${host.innerHTML}`}));
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="pg"><style><![CDATA[${css}]]></style>${xml}</div></foreignObject></svg>`;
            const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(i18n('Ce navigateur ne sait pas faire une image de ce trésor : « 🖨 Imprimer » donne un PDF.'))); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }); // (une adresse « blob: » : Chrome et l'app refusent ensuite de lire l'image d'une page HTML)
            const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.scale(2, 2); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0);
            try { return {it, blob: await T().canvasPng(c)}; } catch (_) { throw new Error(i18n('Ce navigateur ne sait pas faire une image de ce trésor : « 🖨 Imprimer » donne un PDF.')); }
        } finally { page.remove(); }
    }
    async function exportPng(id) { const {it, blob} = await pngBlob(id); T().download(`${String(it.name).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || 'tresor'}.png`, blob); }
    async function toLayout(id) { const {it, blob} = await pngBlob(id); await T().toLayout(it.name, blob, {title: it.name}); }
    async function share(id, focus = '') {
        await flush();
        const it = M().byId(id); if (!it) return; const ro = RO(), sh = it.data.share || {};
        const link = `${location.href.replace(/#.*$/, '')}#tresors/${M().keyOf(id)}`;
        const body = `<div class="tm-share">
            <section class="tm-sc${focus === 'print' ? ' is-focus' : ''}"><h4>${esc(i18n('🖨 Imprimer / PDF'))}</h4>${fld('Format', sel('data-tm-fmt', FORMATS.map(f => [f[0], f[1]]), 'a4p'))}${ck('data-tm-perpiece', 'Une page par morceau long', false)}${ck('data-tm-hidequiz', 'Cacher les quiz (garder les réponses pour la fin)', false)}<p class="tm-muted tm-small">${esc(i18n('Le design du trésor est gardé à l’impression.'))}</p><button type="button" class="button" data-tm-doprint>${esc(i18n('🖨 Imprimer'))}</button></section>
            <section class="tm-sc"><h4>${esc(i18n('👀 Page à montrer'))}</h4><p>${esc(i18n('Un lien ou le mode consultation (kiosque) : on regarde, on ne peut rien changer.'))}</p>${ro ? '' : ck('data-tm-shwho', 'Montrer « Pour qui ? » (choisir une autre personne)', sh.who !== false) + ck('data-tm-shplay', 'Les quiz se jouent', sh.play !== false)}<button type="button" class="button secondary" data-tm-copylink>${esc(i18n('🔗 Copier le lien'))}</button><input type="text" readonly value="${esc(link)}" class="tm-linkbox" aria-label="${esc(i18n('Le lien'))}"></section>
            <section class="tm-sc"><h4>${esc(i18n('📦 Autres façons'))}</h4><p>${esc(i18n('⤓ Une image (PNG), une page web toute seule (HTML), le fichier trésor pour un cousin.'))}</p><button type="button" class="button secondary" data-tm-expmenu>${esc(i18n('⤓ Exporter ▾'))}</button>${ro ? '' : ` <button type="button" class="button secondary" data-tm-layout>${esc(i18n('📐 Ouvrir dans la mise en page'))}</button>`}</section></div>
            <p class="tm-lockline">🔒 <span><b>${esc(i18n('Toujours, sans réglage possible :'))}</b> ${esc(i18n('partagé, imprimé ou exporté, le trésor ne montre ni les personnes vivantes, ni les fiches confidentielles (elles deviennent « une personne vivante » ou disparaissent des listes et des chiffres). Dans l’atelier, toi seul les vois, avec une petite marque 🔒.'))}</span></p>`;
        ext.openDialog({eyebrow: i18n('TRÉSORS'), title: i18n('📤 Partager, imprimer — « {name} »', {name: it.name}), wide: true, submitLabel: i18n('Fermer'), body,
            onOpen: d => {
                d.classList.add('tm-sharedialog');
                d.addEventListener('change', async e => { const t = e.target; if (!t.matches('[data-tm-shwho], [data-tm-shplay]') || ro) return; const cur = M().byId(id); const data = {...cur.data, share: {...cur.data.share, [t.matches('[data-tm-shwho]') ? 'who' : 'play']: t.checked}}; await M().save({...cur, data}, {label: i18n('Partage', {ctx: 'sharing'}), session: S?.item?.id === id ? S.session : 'sh' + Date.now().toString(36)}); if (S?.item?.id === id) S.item.data.share = data.share; });
                d.addEventListener('click', async e => {
                    try {
                        if (e.target.closest('[data-tm-doprint]')) { await doPrint(id, {fmt: d.querySelector('[data-tm-fmt]').value, perPiece: d.querySelector('[data-tm-perpiece]').checked, hideQuiz: d.querySelector('[data-tm-hidequiz]').checked}); return; }
                        if (e.target.closest('[data-tm-copylink]')) { const inp = d.querySelector('.tm-linkbox'); try { await navigator.clipboard.writeText(link); } catch (_) { inp.select(); document.execCommand?.('copy'); } toast(i18n('🔗 Lien copié. Ceux qui l’ouvrent regardent, sans rien pouvoir changer.')); return; }
                        if (e.target.closest('[data-tm-layout]')) { d.close(); await toLayout(id); return; }
                        const ex = e.target.closest('[data-tm-expmenu]');
                        if (ex) UI().menuAt?.(ex, [{icon: '🖼', label: i18n('Une image (PNG)'), run: () => exportPng(id).catch(err => toast(err.message, 'error'))}, {icon: '🌐', label: i18n('Une page web toute seule (HTML)'), run: () => exportHtml(id).catch(err => toast(err.message, 'error'))}, ...(ro ? [] : [{icon: '🪄', label: i18n('Le fichier trésor, pour un cousin (.lcnda-tresor.json)'), run: () => exportFile(id)}])], {title: i18n('⤓ Exporter')});
                    } catch (err) { toast(err?.message || String(err), 'error'); }
                });
                if (focus === 'print') setTimeout(() => d.querySelector('[data-tm-doprint]')?.focus(), 30);
            }, onSubmit: () => true});
    }

    ext.tresorMesAtelier = {start, open, route, createFrom, share, exportHtml, exportPng, exportFile, importFile, toLayout, doPrint, outNode, RECIPES, DECOMP, begin, draftFrom, state: () => S, flush, pickPieces};
})();
