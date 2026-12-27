/**
 * ✨ Trésors — 🪄 « Mes trésors » : le moteur (maquette validée : « 🪄 Créer son trésor »).
 *  Un trésor à soi = une FORME : des morceaux (textes à variables, personnes, dates, lieux, chiffres, images, 🧰 Données, jeux,
 *  ⭐ Mes blocs, un morceau d'un autre trésor, mise en page) et des réglages (de qui il parle, mise à jour, design, où le voir).
 *  Les données viennent de l'arbre à chaque ouverture (T.tree(), lib/tresors.php) : rien des fiches n'est gardé dans le trésor.
 *  Gardé dans la base (lib/tresors_mes.php : tresor_mes + ses versions, une par séance de travail, les 30 dernières).
 *  Chaque trésor à moi devient une carte des Trésors (clé « mt-<id> », dossier « 🪄 Mes trésors », étiquette « À MOI ») :
 *  favori, caché, rangé, 🎨 design (ext.tresorDesign, même clé) comme les autres.
 *  Aussi : widget du tableau de bord (tr_mine), bloc de la fiche (tresors_mes), un onglet à moi (genealogie-custom-tabs).
 *  🔒 Toujours : partagé, imprimé, exporté, en consultation ou pour un invité du réseau, ni les personnes vivantes ni les fiches
 *  confidentielles (retirées des listes et des chiffres, « une personne vivante » dans les textes) ; l'export n'emporte que la forme.
 *  L'atelier, l'écran « Par quoi commencer ? », « Mes trésors », les versions, partager / imprimer : heritage-tresors-mes-atelier.js.
 * API : LCNDA_EXT.tresorMes = {ready, list, byId, keyOf, idOf, FAMS, KINDS, newPiece, blank, renderInto, ctxFor, save, remove, …}
 * Essai : tests/test-tresors-creer-mon.js
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const T = () => ext.tresors?.T;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const clone = o => JSON.parse(JSON.stringify(o ?? null));
    const arr = v => (Array.isArray(v) ? v : []);
    const uid = () => 'p' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const dayNo = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return h; };
    const PREFIX = 'mt-';
    const keyOf = id => PREFIX + id, idOf = k => (String(k || '').startsWith(PREFIX) ? Number(String(k).slice(PREFIX.length)) || 0 : 0);

    /* ═════════ Les morceaux ═════════ */
    const FAMS = [['textes', '✍️', 'Textes'], ['personnes', '👥', 'Personnes'], ['dates', '📅', 'Dates et événements'], ['lieux', '📍', 'Lieux'], ['chiffres', '🔢', 'Chiffres'],
        ['images', '📸', 'Images'], ['donnees', '🧰', 'Données'], ['jouer', '🎲', 'Pour jouer'], ['blocs', '⭐', 'Mes blocs'], ['autre', '✨', 'Un morceau d’un autre trésor'], ['mise', '📐', 'Mise en page']];
    /** les sortes : famille, icône, nom ; src : se nourrit d'une liste de personnes (D'où viennent les données) ; modes : « Ce qu'on montre » */
    const KINDS = {
        text: {fam: 'textes', icon: '📝', label: 'Texte avec variables'},
        heading: {fam: 'textes', icon: '🔤', label: 'Grand titre'},
        quote: {fam: 'textes', icon: '❝', label: 'Citation'},
        question: {fam: 'textes', icon: '❓', label: 'Question / quiz', src: true},
        person: {fam: 'personnes', icon: '🪪', label: 'Carte de personne'},
        people: {fam: 'personnes', icon: '☰', label: 'Liste de personnes', src: true, modes: true},
        portraits: {fam: 'personnes', icon: '🖼️', label: 'Mur de portraits', src: true},
        minitree: {fam: 'personnes', icon: '🌳', label: 'Petit arbre'},
        events: {fam: 'dates', icon: '📋', label: 'Liste d’événements', src: true, types: true},
        timeline: {fam: 'dates', icon: '⏳', label: 'Frise', src: true, types: true},
        today: {fam: 'dates', icon: '📅', label: 'Ce jour-là', src: true},
        countdown: {fam: 'dates', icon: '⏰', label: 'Compte à rebours'},
        map: {fam: 'lieux', icon: '🗺️', label: 'Carte', src: true},
        places: {fam: 'lieux', icon: '📍', label: 'Liste de lieux', src: true},
        lifepath: {fam: 'lieux', icon: '🧭', label: 'Chemin de vie'},
        place: {fam: 'lieux', icon: '🏛️', label: 'Fiche d’un lieu'},
        counter: {fam: 'chiffres', icon: '🔢', label: SENS('Compteur', 'counter'), src: true},
        chart: {fam: 'chiffres', icon: '📊', label: 'Graphique', src: true},
        record: {fam: 'chiffres', icon: '🏆', label: 'Record', src: true},
        words: {fam: 'chiffres', icon: '☁️', label: 'Nuage de mots', src: true},
        gallery: {fam: 'images', icon: '🖼️', label: 'Galerie de photos', src: true},
        document: {fam: 'images', icon: '📄', label: 'Un document'},
        beforeafter: {fam: 'images', icon: '🪟', label: 'Avant / après'},
        drawing: {fam: 'images', icon: '✏️', label: 'Dessin libre'},
        data: {fam: 'donnees', icon: '🧰', label: 'Une liste de 🧰 Données'},
        quiz: {fam: 'jouer', icon: '❓', label: 'Quiz', src: true},
        riddle: {fam: 'jouer', icon: '🕵️', label: 'Devinette', src: true},
        hint: {fam: 'jouer', icon: '🗝️', label: 'Indice caché'},
        mybloc: {fam: 'blocs', icon: '⭐', label: 'Un de mes blocs'},
        feature: {fam: 'autre', icon: '✨', label: 'Un trésor de l’app, tel quel'},
        mine: {fam: 'autre', icon: '🪄', label: 'Un de mes trésors'},
        cols: {fam: 'mise', icon: '▭', label: 'Colonnes', box: true},
        sep: {fam: 'mise', icon: '➖', label: 'Séparateur'},
        group: {fam: 'mise', icon: '▸', label: 'Groupe repliable', box: true},
        tabs: {fam: 'mise', icon: '📑', label: 'Onglets', box: true},
    };
    /** des morceaux de la bibliothèque qui sont un trésor de l'app tel quel (🧰 Données, jeux) : [clé du trésor, icône, nom] */
    const LIB_FEATURES = {donnees: [['meteo-jour', '🌦️', 'Météo d’un jour'], ['une-du-jour', '📜', 'L’histoire de l’année'], ['prix-des-choses', '🧺', 'Le prix des choses'], ['prenoms-sauts', '👶', 'Prénoms de l’époque'], ['ciel', '🌌', 'Le ciel d’une nuit'], ['tubes-epoque', '🎶', 'Les tubes de l’année']],
        jouer: [['memory-lieux', '🃏', 'Mémory']], autre: [['gazette', '📰', 'La gazette'], ['ciel', '🌌', 'Ciel de naissance'], ['aton-age', '🎂', 'À ton âge…'], ['coincidences', '🎯', 'Coïncidence']]};
    const MODES = [['list', '☰', 'Liste'], ['cards', '▤', 'Cartes'], ['table', '≣', 'Tableau'], ['timeline', '⏳', 'Frise'], ['portraits', '🖼', 'Portraits']];
    const FIELDS = [['photo', 'Photo'], ['name', 'Nom'], ['dates', 'Dates'], ['occ', 'Métier'], ['place', 'Lieu'], ['age', 'Âge'], ['spouse', 'Conjoint'], ['sosa', 'Sosa']];
    const WHO = [['scope', 'Les personnes du trésor'], ['all', 'Toute la base'], ['one', 'La personne du trésor'], ['anc', 'Ses ancêtres'], ['desc', 'Ses descendants'], ['family', 'Sa famille proche'], ['siblings', 'Ses frères et sœurs']];
    const SORTS = [['birth', 'Par date de naissance'], ['name', 'Par nom'], ['age', 'Par âge au décès'], ['random', 'Au hasard (change chaque jour)']];
    const FILTERS = [['born', '📍', 'né(e) à'], ['lived', '🏠', 'a vécu à'], ['before', '📅', 'né(e) avant'], ['after', '📅', 'né(e) après'], ['gender', '⚧', 'sexe'], ['occ', '🛠', 'métier'], ['surname', '🔤', 'nom de famille'], ['photo', '🖼', 'avec photo'], ['dead', '✝', 'décédé(e)'], ['mpf', '🎖', 'Mort pour la France']];
    const CHART_DIMS = [['century', 'Naissances par siècle'], ['decade', 'Naissances par décennie'], ['gender', 'Hommes et femmes'], ['occ', 'Les métiers'], ['place', 'Les lieux de naissance'], ['surname', 'Les noms de famille'], ['first', 'Les prénoms'], ['month', 'Le mois de naissance'], ['agedeath', 'L’âge au décès']];
    const METRICS = [['people', 'personnes'], ['desc', 'descendants'], ['anc', 'ancêtres'], ['gens', 'générations'], ['occ', 'métiers différents'], ['places', 'lieux'], ['surnames', 'noms de famille'], ['births', 'naissances'], ['marriages', 'mariages'], ['avgage', 'ans en moyenne (âge au décès)']];
    const RECORDS = [['oldest', 'Le plus âgé'], ['kids', 'La plus grande fratrie'], ['earliest', 'Le plus ancien'], ['first', 'Le prénom le plus donné'], ['surname', 'Le nom le plus porté']];
    const COLORS = [['', 'Comme le trésor'], ['bleu', 'Bleu de l’app'], ['or', 'Brun'], ['sapin', 'Vert'], ['bordeaux', SENS('Bordeaux', 'burgundy')]];

    function newPiece(kind, extra = {}) {
        const K = KINDS[kind]; if (!K) return null;
        const p = {id: uid(), kind, title: '', src: {who: 'scope', filters: [], sort: 'birth', dir: 'asc', limit: 8, more: true}, show: {mode: 'list', fields: ['photo', 'name', 'dates', 'occ', 'place'], click: true, hideEmpty: false}, style: {w: 'full', frame: '', color: ''}, opts: {}};
        if (K.box) p.children = [];
        const o = p.opts;
        switch (kind) {
            case 'text': p.title = i18n('Il était une fois'); o.text = i18n('{au hasard: Il était une fois | Jadis | Autrefois}, {prénom} {nom}, {né/née} le {naissance} à {lieu_naissance}. Depuis, {compte.descendants} descendants ont vu le jour.'); break;
            case 'heading': o.text = '{nom}'; o.sub = ''; p.hideTitle = true; break;
            case 'quote': o.text = i18n('Le moulin tourne tant que la rivière chante.'); o.author = i18n('dicton de la famille'); p.hideTitle = true; break;
            case 'question': p.title = i18n('À toi de jouer'); o.n = 1; p.src.sort = 'random'; break;
            case 'quiz': o.n = 3; p.src.sort = 'random'; break;
            case 'riddle': p.src.who = 'anc'; p.src.sort = 'random'; break;
            case 'people': p.src.limit = 5; break;
            case 'portraits': p.show.mode = 'portraits'; p.src.limit = 12; break;
            case 'events': case 'timeline': p.src.types = ['BIRT', 'MARR', 'DEAT']; p.src.limit = kind === 'timeline' ? 8 : 10; o.extra = ''; break;
            case 'today': p.src.who = 'all'; break;
            case 'countdown': o.mode = 'birthday'; o.date = ''; o.label = ''; break;
            case 'map': case 'places': p.src.who = 'all'; p.src.limit = 12; break;
            case 'counter': o.metric = 'desc'; p.style.w = 'third'; break;
            case 'chart': o.dim = 'century'; o.look = 'cols'; break;
            case 'record': o.rec = 'oldest'; p.style.w = 'half'; p.src.who = 'all'; break;
            case 'words': o.dim = 'first'; p.src.who = 'all'; p.src.limit = 30; break;
            case 'gallery': p.src.limit = 8; o.media = []; break;
            case 'data': o.ds = ''; o.q = ''; o.year = 'birth'; p.src.limit = 8; break;
            case 'hint': o.text = i18n('Le trésor est caché sous le grand chêne.'); o.opens = ''; break;
            case 'cols': o.n = 2; break;
            case 'sep': o.look = 'line'; p.hideTitle = true; break;
            case 'group': o.open = false; p.title = i18n('Pour en savoir plus'); break;
            case 'feature': o.key = ''; break;
        }
        return Object.assign(p, extra, {opts: {...o, ...(extra.opts || {})}});
    }
    const kindLabel = k => i18n(KINDS[k]?.label || k);

    /* ═════════ Le trésor vierge et ses réglages ═════════ */
    const blank = () => ({v: 1, phrase: '', about: {mode: 'base'}, refresh: 'open', dailyRandom: true, follow: true, where: {tresors: true, widget: false, fiche: false, tab: false}, share: {who: true, play: true}, origin: {from: 'blank'}, pieces: []});

    /* ═════════ Le magasin ═════════ */
    let ITEMS = null, loading = null;
    async function ready(force = false) {
        if (ITEMS && !force) return ITEMS;
        if (loading && !force) return loading;
        loading = (async () => {
            try { const r = await A().api('tresors_mes'); ITEMS = arr(r?.items).map(norm); } catch (_) { ITEMS = ITEMS || []; }
            loading = null; register(); syncDesigns(); return ITEMS;
        })();
        return loading;
    }
    /** un morceau rangé dans une boîte avant le 23 décembre 2026 a pu perdre ses champs et ses filtres (des vides dans les listes) : les vides sont retirés */
    const noHoles = v => Array.isArray(v) ? v.filter(x => x != null).map(noHoles) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, noHoles(x)])) : v;
    const mend = l => arr(l).filter(p => p && typeof p === 'object' && p.kind).map(p => { const holes = arr(p.show?.fields).includes(null), q = noHoles({...p, children: undefined});
        if (p.children) q.children = mend(p.children); else delete q.children; if (holes && !q.show.fields.length) q.show.fields = ['photo', 'name', 'dates', 'occ', 'place']; return q; });
    const norm = it => { const d = {...blank(), ...(it.data && typeof it.data === 'object' && !Array.isArray(it.data) ? it.data : {})}; d.pieces = mend(d.pieces); d.where = {...blank().where, ...(d.where || {})}; d.about = {...{mode: 'base'}, ...(d.about || {})}; d.share = {...blank().share, ...(d.share || {})}; return {...it, id: Number(it.id), data: d}; };
    const list = () => arr(ITEMS);
    const byId = id => list().find(x => x.id === Number(id)) || null;
    /** 🎨 le design gardé dans le trésor (versions, fichier) repasse dans le réglage de l'app quand il y manque */
    function syncDesigns() {
        const D = ext.tresorDesign; if (!D) return;
        const t = D.read(); let changed = false;
        list().forEach(it => { const k = keyOf(it.id); if (!t[k] && it.data.design && Object.keys(it.data.design).length) { t[k] = it.data.design; changed = true; } });
        if (changed) D.write(t);
    }
    const designOf = id => { const D = ext.tresorDesign; return D ? D.clean(D.read()[keyOf(id)] || {}) : {}; };
    function setDesign(id, design) { const D = ext.tresorDesign; if (!D) return; const t = D.read(); if (design && Object.keys(design).length) t[keyOf(id)] = design; else delete t[keyOf(id)]; D.write(t); D.applyAll?.(); }

    /** enregistrer (une version par séance de travail : session) → le trésor tel que gardé */
    async function save(item, {label = '', session = ''} = {}) {
        const data = {...item.data, design: item.id ? designOf(item.id) : (item.data.design || {})};
        const r = await A().api('tresor_mes_write', {}, {method: 'POST', body: {op: 'save', item: {id: item.id || 0, name: item.name, icon: item.icon, data}, session, label}});
        const res = r?.result || r, id = Number(res.id);
        const it = norm({...item, id, data, updated_at: res.updated_at, created_at: item.created_at || res.updated_at, versions: (item.versions || 0) + (session && item.lastSession === session ? 0 : 1)});
        it.lastSession = session;
        if (!item.id && data.design && Object.keys(data.design).length) setDesign(id, data.design);
        ITEMS = [...list().filter(x => x.id !== id), it].sort((a, b) => a.id - b.id);
        register(); syncPlaces(it);
        return it;
    }
    async function remove(id, {after = null} = {}) {
        const it = byId(id); if (!it) return;
        const r = await A().api('tresor_mes_write', {}, {method: 'POST', body: {op: 'delete', id}}), undo = (r?.result || r)?.undo;
        ITEMS = list().filter(x => x.id !== id); register(); syncPlaces({...it, data: {...it.data, where: {}}}, true);
        await after?.();
        const msg = i18n('« {title} » supprimé.', {title: it.name});
        if (undo && A().undoToast) A().undoToast(msg, {undo: async () => { await A().api('tresor_mes_write', {}, {method: 'POST', body: {op: 'restore', undo}}); await ready(true); syncPlaces(byId(id)); await after?.(); }}); else A().toast(msg);
    }
    async function versions(id) { const r = await A().api('tresors_mes', {versions: id}); return arr(r?.versions); }
    async function revert(id, version) {
        const r = await A().api('tresor_mes_write', {}, {method: 'POST', body: {op: 'revert', id, version}}), it = norm((r?.result || r).item);
        setDesign(id, it.data.design || {});
        ITEMS = [...list().filter(x => x.id !== id), it].sort((a, b) => a.id - b.id); register(); syncPlaces(it);
        return it;
    }

    /* ═════════ Les cartes des Trésors ═════════ */
    function register() {
        const F = ext.tresorFeatures = ext.tresorFeatures || [];
        for (let i = F.length - 1; i >= 0; i--) if (F[i].mine) F.splice(i, 1);
        list().forEach(it => F.push({key: keyOf(it.id), group: 'mes', icon: it.icon || '🪄', title: it.name, desc: it.data.phrase || i18n('Mon trésor'), mine: true, id: it.id, hiddenHub: it.data.where.tresors === false, render: (host, Tt) => renderPage(host, it.id, Tt)}));
        ext.tresors?.refreshMine?.();
    }

    /* ═════════ Le contexte : de qui parle le trésor, qui est montré ═════════ */
    let openSeed = Math.floor(Math.random() * 1e9);
    const isHidden = (p, ctx) => !!p && ctx.out && (p.living || p.priv || p.sh); // sh : vivant probable, caché au partage (lib/tresors.php)
    /**
     * ctx : {T, tr, item, d, subject, place, scopeIds, out (partagé, imprimé, exporté, consultation : sans vivants ni confidentiels),
     *        edit (l'atelier : marques 🔒, {mots}), vars ({ } Variables), today (Date), seed, depth}
     */
    async function ctxFor(item, o = {}) {
        const Tt = T(), tr = await Tt.tree(), d = item.data || blank(), ab = d.about || {mode: 'base'};
        const out = !!o.out || RO();
        const today = d.refresh === 'frozen' && /^\d{4}-\d{2}-\d{2}$/.test(d.frozenAt || '') ? new Date(d.frozenAt + 'T12:00:00') : new Date();
        const seed = d.refresh === 'frozen' ? dayNo(today) : (d.dailyRandom !== false || d.refresh === 'day') ? dayNo(today) : (o.seed ?? openSeed);
        let subject = tr.byId.get(Number(o.subjectId || 0)) || ((ab.mode === 'person' || ab.mode === 'branch' || ab.mode === 'ask') ? tr.byId.get(Number(ab.person)) : null) || Tt.start(tr) || null;
        const ctx = {T: Tt, tr, item, d, out, edit: !!o.edit, vars: !!o.vars, today, seed, depth: o.depth || 0, subject, place: null, sel: o.sel || ''};
        if (subject && isHidden(subject, ctx)) ctx.subjectHidden = true;
        const all = tr.people.map(p => p.id);
        let scope = all;
        if (ab.mode === 'branch' && subject) scope = [subject.id, ...Tt.descendants(tr, [subject.id]).map(x => x.id)];
        else if ((ab.mode === 'person' || ab.mode === 'ask') && subject) scope = [subject.id, ...Tt.ancestors(tr, subject.id).map(x => x.id), ...Tt.descendants(tr, [subject.id]).map(x => x.id)];
        else if (ab.mode === 'place' && Number(ab.place)) { const pl = Number(ab.place); ctx.place = {id: pl, ...(tr.places[pl] || {name: ''})}; const s = new Set(); tr.people.forEach(p => { if (p.bplace === pl || p.dplace === pl) s.add(p.id); }); tr.events.forEach(e => { if (e.place === pl) { if (e.p) s.add(e.p); else { const f = tr.families.find(x => x.id === e.f); if (f) [f.a, f.b].filter(Boolean).forEach(x => s.add(x)); } } }); scope = [...s]; }
        else if (ab.mode === 'period') { const a = Number(ab.from) || -1e4, b = Number(ab.to) || 1e4; scope = tr.people.filter(p => p.by && p.by <= b && (p.dy || p.by + 80) >= a).map(p => p.id); }
        ctx.scopeIds = scope;
        if (!ctx.place && subject?.bplace && tr.places[subject.bplace]) ctx.place = {id: subject.bplace, ...tr.places[subject.bplace]};
        return ctx;
    }
    const shown = (ctx, p) => p && !isHidden(p, ctx);
    const nm = (ctx, p) => (!p ? '?' : isHidden(p, ctx) ? i18n('Une personne vivante') : ctx.T.name(p));

    /** les personnes d'un morceau : qui, filtres, ordre, nombre → {list, total} */
    function people(p, ctx, {all = false, games = false} = {}) {
        const {tr, T: Tt, subject} = ctx, src = p.src || {};
        let ids;
        const fam = id => { const q = tr.byId.get(id); if (!q) return []; const out = new Set([q.father, q.mother].filter(Boolean)); (tr.fams.get(id) || []).forEach(f => { [f.a, f.b].forEach(x => x && x !== id && out.add(x)); f.children.forEach(c => out.add(c)); }); sibs(id).forEach(x => out.add(x)); return [...out]; };
        const sibs = id => { const q = tr.byId.get(id); if (!q) return []; const s = new Set(); [q.father, q.mother].filter(Boolean).forEach(par => (tr.kids.get(par) || []).forEach(k => k !== id && s.add(k))); return [...s]; };
        switch (src.who) {
            case 'all': ids = tr.people.map(x => x.id); break;
            case 'one': ids = subject ? [subject.id] : []; break;
            case 'anc': ids = subject ? Tt.ancestors(tr, subject.id, Number(src.gens) || 30).map(x => x.id) : []; break;
            case 'desc': ids = subject ? Tt.descendants(tr, [subject.id], Number(src.gens) || 40).map(x => x.id) : []; break;
            case 'family': ids = subject ? [subject.id, ...fam(subject.id)] : []; break;
            case 'siblings': ids = subject ? sibs(subject.id) : []; break;
            default: ids = ctx.scopeIds;
        }
        let l = [...new Set(ids)].map(id => tr.byId.get(id)).filter(Boolean).filter(x => shown(ctx, x));
        if (games) l = l.filter(x => !x.mem && !x.living && !x.priv && !x.sh); // 🕯 jamais dans un jeu (comme les jeux des Trésors, H.play) ; ni les vivants, déclarés ou probables
        const placeIs = (id, v) => { if (!id) return false; const n = fold(tr.places[id]?.name || ''); const w = fold(v); return !!w && (n === w || n.startsWith(w + ' ') || n.startsWith(w + ',') || n.includes(w)); };
        arr(src.filters).forEach(f => {
            const v = String(f.v ?? '');
            if (f.k === 'born') l = l.filter(x => placeIs(x.bplace, v));
            else if (f.k === 'lived') l = l.filter(x => placeIs(x.bplace, v) || placeIs(x.dplace, v) || (tr.evBy.get('p' + x.id) || []).some(e => placeIs(e.place, v)));
            else if (f.k === 'before') l = l.filter(x => x.by && x.by < Number(v));
            else if (f.k === 'after') l = l.filter(x => x.by && x.by > Number(v));
            else if (f.k === 'gender') l = l.filter(x => x.gender === v);
            else if (f.k === 'occ') l = l.filter(x => fold(x.occ).includes(fold(v)));
            else if (f.k === 'surname') l = l.filter(x => fold(x.last).includes(fold(v)));
            else if (f.k === 'photo') l = l.filter(x => !!x.portrait);
            else if (f.k === 'dead') l = l.filter(x => !x.living);
            else if (f.k === 'mpf') l = l.filter(x => x.mpf);
        });
        const age = x => (x.by && x.dy ? x.dy - x.by : -1);
        const dir = src.dir === 'desc' ? -1 : 1;
        if (src.sort === 'random') { const rnd = Tt.rng(ctx.seed + hash(p.id)); l = l.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
        else if (src.sort === 'name') l.sort((a, b) => dir * Tt.name(a).localeCompare(Tt.name(b), 'fr'));
        else if (src.sort === 'age') l.sort((a, b) => dir * (age(b) - age(a)));
        else l.sort((a, b) => dir * ((a.by || 9999) - (b.by || 9999)));
        const total = l.length, lim = Math.max(1, Math.min(500, Number(src.limit) || 8));
        return {list: all ? l : l.slice(0, lim), total, all: l};
    }
    const EV_TYPES = [['BIRT', 'Naissances'], ['MARR', 'Mariages'], ['DEAT', 'Décès'], ['other', 'Autres événements']];
    /** les événements des personnes du morceau (naissances, mariages, décès…), datés */
    function events(p, ctx, {limit = true} = {}) {
        const {tr} = ctx, ppl = people(p, ctx, {all: true}).all, set = new Set(ppl.map(x => x.id)), types = arr(p.src?.types).length ? p.src.types : ['BIRT', 'MARR', 'DEAT'];
        const ok = e => (types.includes(e.tag) || (types.includes('other') && !['BIRT', 'MARR', 'DEAT', 'CHR', 'BURI'].includes(e.tag)));
        const out = [];
        tr.events.forEach(e => {
            if (!e.y || !ok(e)) return;
            if (e.p) { if (set.has(e.p)) out.push({...e, who: [tr.byId.get(e.p)]}); return; }
            const f = tr.families.find(x => x.id === e.f); if (!f) return;
            const two = [f.a, f.b].map(x => tr.byId.get(x)).filter(Boolean);
            if (two.some(x => set.has(x.id)) && two.every(x => shown(ctx, x))) out.push({...e, who: two});
        });
        const dir = p.src?.dir === 'desc' ? -1 : 1;
        out.sort((a, b) => dir * (String(a.d || a.y).localeCompare(String(b.d || b.y))));
        const lim = Math.max(1, Math.min(500, Number(p.src?.limit) || 10));
        return {list: limit ? out.slice(0, lim) : out, total: out.length};
    }
    const evText = (ctx, e) => {
        const [a, b] = e.who, n = x => nm(ctx, x);
        if (e.tag === 'BIRT') return ctx.T.g(a, 'Naissance de {name}', 'Naissance de {name}', {name: n(a)});
        if (e.tag === 'DEAT') return i18n('Décès de {name}', {name: n(a)});
        if (e.tag === 'MARR') return b ? i18n('Mariage de {a} et {b}', {a: n(a), b: n(b)}) : i18n('Mariage de {name}', {name: n(a)});
        return `${e.label || e.tag} · ${n(a)}${e.what ? ' — ' + e.what : ''}`;
    };

    /* ═════════ Les mots à remplacer : {nom}, {né/née}, {au hasard: …} ═════════ */
    const VAR_LIST = ['prénom', 'nom', 'nom_de_famille', 'naissance', 'année_naissance', 'lieu_naissance', 'décès', 'lieu_décès', 'métier', 'âge', 'lieu.nom', 'aujourd’hui', 'compte.descendants', 'compte.ancêtres', 'compte.personnes', 'compte.générations', 'compte.lieux', 'compte.métiers', 'depuis(naissance)', 'il/elle', 'né/née', 'au hasard: … | …', 'si métier: …'];
    const lev = (a, b) => { const m = a.length, n = b.length, d = Array.from({length: m + 1}, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
    const closest = w => { const f = fold(w); let best = null, bd = 9; VAR_LIST.filter(v => !/…/.test(v)).forEach(v => { const x = lev(f, fold(v)); if (x < bd) { bd = x; best = v; } }); return bd <= 4 ? best : null; };
    function varValue(name, ctx) {
        const {T: Tt, tr} = ctx, s = ctx.subjectHidden ? null : ctx.subject;
        const k = fold(name.replace(/^personne\./, '').replace(/[’']/g, '’').trim()).replace(/\s+/g, '_');
        const life = q => (q?.dy && q?.by ? q.dy - q.by : q?.by ? ctx.today.getFullYear() - q.by : null);
        const count = what => { if (!ctx.subject) return 0; if (what === 'descendants') return Tt.descendants(tr, [ctx.subject.id]).length; if (what === 'ancetres') return Tt.ancestors(tr, ctx.subject.id).length; return 0; };
        const scope = () => ctx.scopeIds.map(id => tr.byId.get(id)).filter(q => shown(ctx, q));
        const M = {
            'prenom': () => (s ? s.first || Tt.name(s) : ctx.subject ? i18n('Une personne vivante') : ''), 'nom': () => (ctx.subject ? nm(ctx, ctx.subject) : ''), 'nom_de_famille': () => s?.last || '',
            'naissance': () => (s ? Tt.dateFr(s.bd, s.by) : ''), 'annee_naissance': () => (s?.by ? String(s.by) : ''), 'lieu_naissance': () => (s ? Tt.place(tr, s.bplace) : ''),
            'deces': () => (s ? Tt.dateFr(s.dd, s.dy) : ''), 'lieu_deces': () => (s ? Tt.place(tr, s.dplace) : ''), 'metier': () => s?.occ || '', 'age': () => { const a = life(s); return a != null ? i18n('{n} ans', {n: a}) : ''; },
            'lieu.nom': () => ctx.place?.name || '', 'lieu': () => ctx.place?.name || '',
            'aujourd’hui': () => Tt.dateFr(new Date(ctx.today - ctx.today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)), "aujourd'hui": () => Tt.dateFr(new Date(ctx.today - ctx.today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)),
            'compte.descendants': () => String(count('descendants')), 'compte.ancetres': () => String(count('ancetres')), 'compte.personnes': () => String(scope().length),
            'compte.generations': () => String(ctx.subject ? Math.max(0, ...Tt.ancestors(tr, ctx.subject.id).map(x => x.gen)) + 1 : 0),
            'compte.lieux': () => String(new Set(scope().flatMap(q => [q.bplace, q.dplace]).filter(Boolean)).size), 'compte.metiers': () => String(new Set(scope().map(q => fold(q.occ)).filter(Boolean)).size),
        };
        const kk = k.replace('aujourd’hui', 'aujourd’hui');
        if (M[kk]) return M[kk]();
        let m = kk.match(/^depuis\((.+)\)$/);
        if (m) { const y = m[1].includes('deces') ? s?.dy : s?.by; return y ? i18n('{n} ans', {n: ctx.today.getFullYear() - y}) : ''; }
        return undefined;
    }
    const VKEY = n => fold(String(n).replace(/^personne\./, '').replace(/[’']/g, '’').trim()).replace(/\s+/g, '_');
    const KNOWN = new Set([...VAR_LIST.filter(v => !/…/.test(v)).map(VKEY), 'lieu']);
    /** un {mot} est-il connu ? sinon, le plus proche */
    function checkVar(raw) {
        const r = String(raw || '').trim();
        if (/^au hasard\s*:/i.test(r) || /^[^/:()]+\/[^/:()]+$/.test(r)) return {ok: true};
        const c = r.match(/^si\s+([^:]+):/i); const k = VKEY(c ? c[1] : r);
        if (KNOWN.has(k) || /^depuis\(.+\)$/.test(k)) return {ok: true};
        return {ok: false, suggest: closest(r)};
    }
    /** un texte avec ses {mots} → HTML (échappé) ; ctx.vars : on montre les {mots} ; ctx.edit : un mot inconnu est souligné en rouge */
    function fill(text, ctx, salt = '') {
        const out = [], src = String(text || ''); let last = 0, n = 0;
        const fmt = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
        for (const m of src.matchAll(/\{([^{}]{1,200})\}/g)) {
            out.push(fmt(src.slice(last, m.index))); last = m.index + m[0].length;
            const raw = m[1].trim(), tag = `{${esc(raw)}}`; let val;
            const rnd = raw.match(/^au hasard\s*:\s*(.+)$/i), cond = raw.match(/^si\s+([^:]+):\s*(.+)$/i);
            if (rnd) { const opts = rnd[1].split('|').map(x => x.trim()).filter(Boolean); val = opts.length ? opts[Math.floor(ctx.T.rng(ctx.seed + hash(salt) + n++)() * opts.length)] : ''; }
            else if (cond) { const v = varValue(cond[1], ctx); val = v ? fill(cond[2], ctx, salt + 'c') : ''; if (!ctx.vars) { out.push(val); continue; } }
            else if (/^[^/:()]+\/[^/:()]+$/.test(raw)) { const [mm, ff] = raw.split('/').map(x => x.trim()); val = ctx.subject?.gender === 'female' ? ff : mm; }
            else val = varValue(raw, ctx);
            if (ctx.vars) { out.push(`<code class="tm-var">${tag}</code>`); continue; }
            if (val === undefined) { const sug = closest(raw); out.push(ctx.edit ? `<span class="tm-var-bad" title="${esc(sug ? i18n('Mot inconnu — voulais-tu {x} ?', {x: `{${sug}}`}) : i18n('Mot inconnu'))}">${tag}</span>` : tag); continue; }
            out.push(ctx.edit ? `<span class="tm-var-v" title="${tag}">${esc(val)}</span>` : esc(val));
        }
        out.push(fmt(src.slice(last)));
        return out.join('');
    }

    /* ═════════ Dessiner un morceau ═════════ */
    const empty = text => `<p class="tm-empty">${esc(text)}</p>`;
    const lock = (ctx, p) => (ctx.edit && (p.living || p.priv) ? ` <span class="tm-lock" title="${esc(i18n('Ne sort jamais : partagé, imprimé ou exporté, cette personne n’apparaît pas.'))}">🔒</span>` : '');
    const initials = p => (String(p.first || '').charAt(0) + String(p.last || '').charAt(0)).toUpperCase() || '?';
    const avHand = (ctx, p) => (p.portrait && !isHidden(p, ctx) ? `<img class="tm-av" src="${esc(ctx.T.portraitUrl(p))}" alt="" loading="lazy">` : `<span class="tm-av" aria-hidden="true">${esc(initials(p))}</span>`);
    // 👤 à l'écran : le rond commun (UI.avatar : mêmes initiales et couleurs que partout) ; dans un fichier exporté ou imprimé à part, le dessin d'ici (sans la feuille de style de l'app)
    const av = (ctx, p, size = 34) => (!ctx.out && window.LCNDA_UI?.avatar ? `<span class="tm-av-lc">${window.LCNDA_UI.avatar({id: p.id, first_name: p.first, last_name: p.last, gender: p.gender, name: p.name, photo: p.portrait && !isHidden(p, ctx) ? ctx.T.portraitUrl(p) : ''}, size, {noSosa: true})}</span>` : avHand(ctx, p));
    const pname = (ctx, p, click) => (click && !ctx.out && !ctx.edit ? `<button type="button" class="table-link tm-pn" data-h-person="${p.id}">${esc(nm(ctx, p))}</button>` : `<b class="tm-pn">${esc(nm(ctx, p))}</b>`) + lock(ctx, p);
    function sosaMap(ctx) {
        if (ctx._sosa) return ctx._sosa; const m = new Map(), st = ctx.T.start(ctx.tr); if (!st) return (ctx._sosa = m);
        let cur = [[st.id, 1]]; m.set(st.id, 1);
        for (let g = 0; g < 14 && cur.length; g++) { const nx = []; cur.forEach(([id, n]) => { const q = ctx.tr.byId.get(id); if (q?.father && !m.has(q.father)) { m.set(q.father, 2 * n); nx.push([q.father, 2 * n]); } if (q?.mother && !m.has(q.mother)) { m.set(q.mother, 2 * n + 1); nx.push([q.mother, 2 * n + 1]); } }); cur = nx; }
        return (ctx._sosa = m);
    }
    function fieldsOf(ctx, p, fields) {
        const {T: Tt, tr} = ctx, out = [];
        if (fields.includes('dates') && Tt.life(p)) out.push(Tt.life(p));
        if (fields.includes('occ') && p.occ) out.push(p.occ);
        if (fields.includes('place') && p.bplace) out.push(Tt.place(tr, p.bplace));
        if (fields.includes('age') && p.by && p.dy) out.push(i18n('{n} ans', {n: p.dy - p.by}));
        if (fields.includes('spouse')) { const f = (tr.fams.get(p.id) || [])[0], o = f && tr.byId.get(f.a === p.id ? f.b : f.a); if (o && shown(ctx, o)) out.push(i18n('∞ {name}', {name: Tt.name(o)})); }
        if (fields.includes('sosa')) { const s = sosaMap(ctx).get(p.id); if (s) out.push(i18n('Sosa {n}', {n: s})); }
        return out;
    }
    function peopleHtml(ctx, p, l, total) {
        const sh = p.show || {}, f = arr(sh.fields).length ? sh.fields : ['photo', 'name', 'dates'], click = sh.click !== false, mode = p.kind === 'portraits' ? 'portraits' : sh.mode || 'list';
        if (!l.length) return null;
        let body;
        if (mode === 'table') body = `<div class="tm-scroll"><table class="tm-table"><thead><tr><th>${esc(i18n('Nom'))}</th>${f.includes('dates') ? `<th>${esc(i18n('Dates'))}</th>` : ''}${f.includes('occ') ? `<th>${esc(i18n('Métier'))}</th>` : ''}${f.includes('place') ? `<th>${esc(i18n('Lieu'))}</th>` : ''}</tr></thead><tbody>${l.map(x => `<tr><td>${pname(ctx, x, click)}</td>${f.includes('dates') ? `<td>${esc(ctx.T.life(x))}</td>` : ''}${f.includes('occ') ? `<td>${esc(x.occ)}</td>` : ''}${f.includes('place') ? `<td>${esc(ctx.T.place(ctx.tr, x.bplace))}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
        else if (mode === 'portraits') body = `<div class="tm-wall">${l.map(x => `<figure>${av(ctx, x, 88)}<figcaption>${pname(ctx, x, click)}${f.includes('dates') ? `<small>${esc(ctx.T.life(x))}</small>` : ''}</figcaption></figure>`).join('')}</div>`;
        else if (mode === 'timeline') body = frise(ctx, l.filter(x => x.by).map(x => ({y: x.by, t: x.first || nm(ctx, x)})));
        else body = `<ul class="tm-ppl${mode === 'cards' ? ' is-cards' : ''}" data-trd-list>${l.map(x => `<li>${f.includes('photo') ? av(ctx, x) : ''}<span>${pname(ctx, x, click)}<small>${esc(fieldsOf(ctx, x, f).join(' · '))}</small></span></li>`).join('')}</ul>`;
        const rest = total - l.length;
        return body + (rest > 0 && p.src?.more !== false ? `<p class="tm-more">${esc(i18n('… et {n} autres', {n: rest}))} · <button type="button" class="h-tr-link h-tr-noprint" data-tm-all="${esc(p.id)}">${esc(i18n('tout voir'))}</button></p>` : '');
    }
    function frise(ctx, pts) {
        if (!pts.length) return '';
        pts = pts.slice().sort((a, b) => a.y - b.y); const a = pts[0].y, b = pts.at(-1).y, span = Math.max(1, b - a);
        return `<div class="tm-frise" role="list">${pts.map((x, i) => `<div class="tm-fr-pt${i % 2 ? ' up' : ''}" role="listitem" style="left:${(4 + 92 * (x.y - a) / span).toFixed(1)}%"><i></i><span><b>${esc(x.y)}</b> ${esc(x.t)}</span></div>`).join('')}</div>`
            + `<ol class="tm-frise-list">${pts.map(x => `<li><b>${esc(x.y)}</b> ${esc(x.t)}</li>`).join('')}</ol>`;
    }
    const counts = (vals) => { const m = new Map(); vals.filter(v => v !== '' && v != null).forEach(v => m.set(v, (m.get(v) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };
    function dimValues(ctx, l, dim) {
        const {T: Tt, tr} = ctx, cent = y => (y ? i18n('{n}e', {n: Math.floor((y - 1) / 100) + 1}) : '');
        const roman = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII'][n] || String(n);
        switch (dim) {
            case 'century': { const c = counts(l.map(p => (p.by ? Math.floor((p.by - 1) / 100) + 1 : ''))); return c.sort((a, b) => a[0] - b[0]).map(([k, n]) => [`${roman(k)}e`, n]); }
            case 'decade': return counts(l.map(p => (p.by ? Math.floor(p.by / 10) * 10 : ''))).sort((a, b) => a[0] - b[0]).map(([k, n]) => [`${k}`, n]);
            case 'gender': return counts(l.map(p => (p.gender === 'male' ? i18n('Hommes') : p.gender === 'female' ? i18n('Femmes') : '')));
            case 'occ': return counts(l.map(p => p.occ));
            case 'place': return counts(l.map(p => Tt.place(tr, p.bplace)));
            case 'surname': return counts(l.map(p => p.last));
            case 'first': return counts(l.map(p => String(p.first || '').split(/[\s-]/)[0]));
            case 'month': { const c = new Map(counts(l.map(p => (p.bd ? Number(p.bd.slice(5, 7)) : '')))); return Array.from({length: 12}, (_, i) => [Tt.month(i + 1).slice(0, 4), c.get(i + 1) || 0]); }
            case 'agedeath': return counts(l.map(p => (p.by && p.dy ? Math.min(9, Math.floor((p.dy - p.by) / 10)) : ''))).sort((a, b) => a[0] - b[0]).map(([k, n]) => [k === 9 ? '90+' : `${k * 10}–${k * 10 + 9}`, n]);
        }
        void cent; return [];
    }
    function chartHtml(rows, look) {
        if (!rows.length) return '';
        const max = Math.max(1, ...rows.map(r => r[1]));
        if (look === 'pie') {
            const tot = rows.reduce((s, r) => s + r[1], 0) || 1, cols = ['var(--blue)', '#a88a4a', '#2f6b3a', '#7a2a2a', '#3c78d8', '#e9a23b', '#6d6d6d', '#d9488f']; let a0 = -Math.PI / 2;
            const arcs = rows.slice(0, 8).map((r, i) => { const a1 = a0 + 2 * Math.PI * r[1] / tot, big = a1 - a0 > Math.PI ? 1 : 0, p = `M50 50 L${50 + 45 * Math.cos(a0)} ${50 + 45 * Math.sin(a0)} A45 45 0 ${big} 1 ${50 + 45 * Math.cos(a1)} ${50 + 45 * Math.sin(a1)} Z`; a0 = a1; return `<path d="${p}" fill="${cols[i]}" stroke="var(--card-bg,#fff)" stroke-width="1"><title>${esc(r[0])} : ${r[1]}</title></path>`; }).join('');
            return `<div class="tm-pie"><svg viewBox="0 0 100 100" role="img">${rows.length === 1 ? `<circle cx="50" cy="50" r="45" fill="${cols[0]}"/>` : arcs}</svg><ul>${rows.slice(0, 8).map((r, i) => `<li><i style="background:${cols[i]}"></i>${esc(r[0])} <b>${r[1]}</b></li>`).join('')}</ul></div>`;
        }
        if (look === 'bars') return `<ul class="tm-bars">${rows.slice(0, 12).map(r => `<li><span>${esc(r[0])}</span><i style="width:${(100 * r[1] / max).toFixed(1)}%"></i><b>${r[1]}</b></li>`).join('')}</ul>`;
        const W = 300, H = 140, n = Math.min(rows.length, 14), bw = W / n;
        return `<svg class="tm-cols-chart" viewBox="0 0 ${W} ${H + 30}" role="img">${rows.slice(0, n).map((r, i) => { const h = Math.max(1, (H - 18) * r[1] / max); return `<rect x="${(i * bw + bw * .15).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw * .7).toFixed(1)}" height="${h.toFixed(1)}" fill="var(--tm-c, var(--blue))" stroke="var(--ink)" stroke-width="1"/><text x="${(i * bw + bw / 2).toFixed(1)}" y="${(H - h - 4).toFixed(1)}" text-anchor="middle" font-size="10" fill="currentColor">${r[1]}</text><text x="${(i * bw + bw / 2).toFixed(1)}" y="${H + 14}" text-anchor="middle" font-size="${n > 8 ? 7 : 10}" fill="currentColor">${esc(String(r[0]).slice(0, 10))}</text>`; }).join('')}</svg>`;
    }
    function placesOf(ctx, l) {
        const m = new Map(), {tr} = ctx, add = id => { if (id && tr.places[id]) m.set(id, (m.get(id) || 0) + 1); };
        l.forEach(p => { add(p.bplace); add(p.dplace); });
        return [...m].map(([id, n]) => ({id, n, ...tr.places[id]})).sort((a, b) => b.n - a.n);
    }
    function mapSvg(pls) {
        const pts = pls.filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lng)); if (!pts.length) return '';
        let [x0, x1, y0, y1] = [Math.min(...pts.map(p => p.lng)), Math.max(...pts.map(p => p.lng)), Math.min(...pts.map(p => p.lat)), Math.max(...pts.map(p => p.lat))];
        const pad = Math.max(.2, (x1 - x0) * .12, (y1 - y0) * .12); x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
        const W = 320, H = Math.max(140, Math.min(260, W * (y1 - y0) / Math.max(.01, (x1 - x0) * Math.cos((y0 + y1) / 2 * Math.PI / 180)))), mx = Math.max(...pts.map(p => p.n));
        const X = v => 10 + (W - 20) * (v - x0) / (x1 - x0), Y = v => 10 + (H - 20) * (1 - (v - y0) / (y1 - y0));
        return `<svg class="tm-map" viewBox="0 0 ${W} ${H}" role="img"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="var(--blue-soft,#eaf2ff)" stroke="var(--ink)" stroke-width="2"/>${pts.map(p => `<circle cx="${X(p.lng).toFixed(1)}" cy="${Y(p.lat).toFixed(1)}" r="${(3 + 10 * Math.sqrt(p.n / mx)).toFixed(1)}" fill="var(--tm-c, var(--blue))" fill-opacity=".75" stroke="var(--ink)" stroke-width="1.5"><title>${esc(p.name)} : ${p.n}</title></circle>`).join('')}${pts.slice(0, 6).map(p => `<text x="${(X(p.lng) + 8).toFixed(1)}" y="${(Y(p.lat) + 4).toFixed(1)}" font-size="11" font-weight="700" fill="currentColor">${esc(p.name)}</text>`).join('')}</svg>`;
    }
    function quizQs(ctx, p, n) {
        const {T: Tt, tr} = ctx, l = people({...p, src: {...p.src, limit: 500}}, ctx, {games: true}).list, rnd = Tt.rng(ctx.seed + hash(p.id) + 3), out = [];
        const pick = (pool, right) => { const s = [...new Set(pool.filter(x => x && x !== right))]; const w = []; while (w.length < 3 && s.length) w.push(s.splice(Math.floor(rnd() * s.length), 1)[0]); const all = [...w, right]; return all.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); };
        const occs = l.map(x => x.occ).filter(Boolean), places = l.map(x => Tt.place(tr, x.bplace)).filter(Boolean), ys = l.map(x => x.by).filter(Boolean);
        for (const x of l) {
            if (out.length >= n) break;
            const kinds = [x.occ && occs.length > 3 ? 'occ' : null, x.bplace && new Set(places).size > 3 ? 'place' : null, x.by && ys.length > 3 ? 'year' : null].filter(Boolean); if (!kinds.length) continue;
            const k = kinds[Math.floor(rnd() * kinds.length)];
            if (k === 'occ') out.push({q: i18n('Quel était le métier de {name} ?', {name: Tt.name(x)}), a: x.occ, opts: pick(occs, x.occ)});
            if (k === 'place') { const r = Tt.place(tr, x.bplace); out.push({q: Tt.g(x, 'Où est né {name} ?', 'Où est née {name} ?', {name: Tt.name(x)}), a: r, opts: pick(places, r)}); }
            if (k === 'year') out.push({q: Tt.g(x, 'En quelle année est né {name} ?', 'En quelle année est née {name} ?', {name: Tt.name(x)}), a: String(x.by), opts: pick([x.by - 12, x.by + 7, x.by - 25, x.by + 19, ...ys].map(String), String(x.by))});
        }
        return out;
    }
    const quizHtml = (ctx, p, qs) => (qs.length ? `<div class="tm-quiz" data-tm-quiz>${qs.map((q, i) => `<div class="tm-q" data-tm-a="${esc(q.a)}"><p><b>${qs.length > 1 ? `${i + 1}. ` : ''}${esc(q.q)}</b></p><div class="tm-opts">${q.opts.map(o => `<button type="button" data-tm-opt="${esc(o)}">${esc(o)}</button>`).join('')}</div><p class="tm-answer">${esc(i18n('Réponse : {a}', {a: q.a}))}</p></div>`).join('')}</div>` : null);

    /** le HTML du dedans d'un morceau (null : vide) ; les morceaux qui lisent ailleurs (🧰, ⭐, ✨) se remplissent ensuite (hydrate) */
    function inner(p, ctx) {
        const {T: Tt, tr} = ctx, o = p.opts || {}, s = ctx.subjectHidden ? null : ctx.subject;
        switch (p.kind) {
            case 'text': return `<div class="tm-text">${fill(o.text, ctx, p.id)}</div>`;
            case 'heading': return `<div class="tm-heading"><h3>${fill(o.text, ctx, p.id)}</h3>${o.sub ? `<p>${fill(o.sub, ctx, p.id + 's')}</p>` : ''}</div>`;
            case 'quote': return `<blockquote class="tm-quote">« ${fill(o.text, ctx, p.id)} »</blockquote>${o.author ? `<p class="tm-quote-by">— ${fill(o.author, ctx, p.id + 'a')}</p>` : ''}`;
            case 'question': case 'quiz': return quizHtml(ctx, p, quizQs(ctx, p, p.kind === 'question' ? 1 : Math.max(1, Math.min(10, Number(o.n) || 3))));
            case 'person': { const q = tr.byId.get(Number(o.person)) || ctx.subject; if (!q) return null; if (isHidden(q, ctx)) return `<p class="tm-lockline">🔒 ${esc(i18n('Une personne vivante'))}</p>`;
                return `<div class="tm-pcard">${av(ctx, q, 48)}<div><p class="tm-pcard-n">${pname(ctx, q, true)}</p><p class="tm-muted">${esc([Tt.life(q), q.occ].filter(Boolean).join(' · '))}</p><p>${esc(Tt.story(tr, q).slice(0, 3).join(' '))}</p></div></div>`; }
            case 'people': case 'portraits': { const r = people(p, ctx); return peopleHtml(ctx, p, r.list, r.total); }
            case 'minitree': { const q = tr.byId.get(Number(o.person)) || ctx.subject; if (!q) return null;
                const box = x => (x ? `<span class="tm-tb${isHidden(x, ctx) ? ' is-hid' : ''}">${esc(nm(ctx, x))}<small>${isHidden(x, ctx) ? '' : esc(Tt.life(x))}</small></span>` : '<span class="tm-tb is-none">?</span>');
                const par = x => [tr.byId.get(x?.father), tr.byId.get(x?.mother)];
                const [f, m] = par(q), gp = [...par(f), ...par(m)];
                return `<div class="tm-tree"><div class="tm-tr-row">${gp.map(box).join('')}</div><div class="tm-tr-row">${box(f)}${box(m)}</div><div class="tm-tr-row">${box(q)}</div></div>`; }
            case 'events': { const r = events(p, ctx); if (!r.list.length) return null;
                return `<ul class="tm-ev" data-trd-list>${r.list.map(e => `<li><b>${esc(e.d ? Tt.dateFr(e.d) : e.y)}</b> ${esc(evText(ctx, e))}${e.place ? ` <small>${esc(Tt.at(Tt.place(tr, e.place)))}</small>` : ''}</li>`).join('')}</ul>${r.total > r.list.length && p.src?.more !== false ? `<p class="tm-more">${esc(i18n('… et {n} autres', {n: r.total - r.list.length}))}</p>` : ''}`; }
            case 'timeline': { const r = events(p, ctx), pts = r.list.map(e => ({y: e.y, t: evText(ctx, e)}));
                String(o.extra || '').split('\n').forEach(l => { const m = l.trim().match(/^(\d{3,4})\s+(.+)$/); if (m) pts.push({y: Number(m[1]), t: m[2]}); });
                return pts.length ? frise(ctx, pts) : null; }
            case 'today': { const md = new Date(ctx.today - ctx.today.getTimezoneOffset() * 6e4).toISOString().slice(5, 10), all = events({...p, src: {...p.src, types: ['BIRT', 'MARR', 'DEAT']}}, ctx, {limit: false}).list.filter(e => e.d && e.d.length >= 10);
                let hit = all.filter(e => e.d.slice(5, 10) === md), soon = false;
                if (!hit.length) { const t0 = dayNo(ctx.today); const next = all.map(e => { const d = new Date(ctx.today.getFullYear(), Number(e.d.slice(5, 7)) - 1, Number(e.d.slice(8, 10))); let k = dayNo(d) - t0; if (k < 0) k += 365; return [k, e]; }).filter(x => x[0] <= 30).sort((a, b) => a[0] - b[0]); if (next.length) { hit = [next[0][1]]; soon = true; } }
                const cal = `<span class="tm-cal"><b>${esc(Tt.month(ctx.today.getMonth() + 1).slice(0, 4).toUpperCase())}</b><strong>${ctx.today.getDate()}</strong></span>`;
                if (!hit.length) return `<div class="tm-day">${cal}<p>${esc(i18n('Rien de noté un jour comme aujourd’hui, ni dans les 30 jours qui viennent.'))}</p></div>`;
                return `<div class="tm-day">${cal}<div>${soon ? `<p class="tm-muted">${esc(i18n('Bientôt :'))}</p>` : ''}${hit.slice(0, 3).map(e => `<p>${esc(i18n('Il y a {n} ans, le {date} : {what}.', {n: ctx.today.getFullYear() - Number(e.d.slice(0, 4)), date: Tt.dateFr(e.d), what: evText(ctx, e)}))}${e.place ? ' ' + esc(Tt.at(Tt.place(tr, e.place))) : ''}</p>`).join('')}</div></div>`; }
            case 'countdown': { let target = null, label = o.label || '';
                if (o.mode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(o.date || '')) target = new Date(o.date + 'T12:00:00');
                else if (o.mode === 'yearly' && /^\d{2}-\d{2}$/.test(o.date || '')) { target = new Date(`${ctx.today.getFullYear()}-${o.date}T12:00:00`); if (dayNo(target) < dayNo(ctx.today)) target.setFullYear(target.getFullYear() + 1); }
                else if (s?.bd) { target = new Date(`${ctx.today.getFullYear()}-${s.bd.slice(5)}T12:00:00`); if (dayNo(target) < dayNo(ctx.today)) target.setFullYear(target.getFullYear() + 1); label = label || i18n('Les {n} ans de la naissance de {name}', {n: target.getFullYear() - s.by, name: Tt.name(s)}); }
                if (!target) return null; const k = dayNo(target) - dayNo(ctx.today);
                return `<div class="tm-count"><strong>${k > 0 ? i18n('J-{n}', {n: k}) : k === 0 ? i18n('C’est aujourd’hui !') : i18n('Passé')}</strong><small>${fill(label, ctx, p.id)}${label ? ' · ' : ''}${esc(Tt.dateFr(target.toISOString().slice(0, 10)))}</small></div>`; }
            case 'map': { const l = people(p, ctx, {all: true}).all, pls = placesOf(ctx, l); const svg = mapSvg(pls); return svg ? `<div class="tm-mapbox">${svg}</div>` : (pls.length ? `<p class="tm-muted">${esc(i18n('Les lieux n’ont pas de coordonnées : rien à placer sur la carte.'))}</p>` : null); }
            case 'places': { const pls = placesOf(ctx, people(p, ctx, {all: true}).all).slice(0, Math.max(1, Number(p.src?.limit) || 12)); return pls.length ? `<ul class="tm-bars">${pls.map(x => `<li><span>${esc(x.name)}</span><i style="width:${(100 * x.n / pls[0].n).toFixed(1)}%"></i><b>${x.n}</b></li>`).join('')}</ul>` : null; }
            case 'lifepath': { const q = tr.byId.get(Number(o.person)) || s; if (!q) return null;
                const evs = (tr.evBy.get('p' + q.id) || []).filter(e => e.place && e.y).map(e => ({y: e.y, place: e.place, l: e.label || e.tag}));
                (tr.fams.get(q.id) || []).forEach(f => (tr.evBy.get('f' + f.id) || []).filter(e => e.place && e.y).forEach(e => evs.push({y: e.y, place: e.place, l: e.label || e.tag})));
                evs.sort((a, b) => a.y - b.y); if (!evs.length) return null;
                let km = 0; for (let i = 1; i < evs.length; i++) { const a = tr.places[evs[i - 1].place], b = tr.places[evs[i].place]; if (a?.lat != null && b?.lat != null) { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; km += 12742 * Math.asin(Math.sqrt(x)); } }
                return `<ol class="tm-path">${evs.map(e => `<li><b>${e.y}</b> ${esc(Tt.place(tr, e.place))} <small>${esc(e.l)}</small></li>`).join('')}</ol>${km > 1 ? `<p class="tm-muted">${esc(i18n('{n} km parcourus, de lieu en lieu.', {n: Math.round(km)}))}</p>` : ''}`; }
            case 'place': { const id = Number(o.place) || ctx.place?.id, pl = tr.places[id]; if (!pl) return null;
                const born = tr.people.filter(x => x.bplace === id && shown(ctx, x)), dead = tr.people.filter(x => x.dplace === id && shown(ctx, x)), wed = tr.families.filter(f => f.mplace === id).length;
                const ys = [...born.map(x => x.by), ...dead.map(x => x.dy)].filter(Boolean);
                return `<div class="tm-place"><p class="tm-big">${esc(pl.name)}</p>${pl.county ? `<p class="tm-muted">${esc(pl.county)}</p>` : ''}<ul class="tm-facts"><li><b>${born.length}</b> ${esc(i18n('naissances'))}</li><li><b>${wed}</b> ${esc(i18n('mariages'))}</li><li><b>${dead.length}</b> ${esc(i18n('décès'))}</li>${ys.length ? `<li>${esc(i18n('de {a} à {b}', {a: Math.min(...ys), b: Math.max(...ys)}))}</li>` : ''}</ul></div>`; }
            case 'counter': { const l = people({...p, src: {...p.src, limit: 1e5}}, ctx, {all: true}).all; let v = 0;
                switch (o.metric) {
                    case 'desc': v = s ? Tt.descendants(tr, [s.id]).filter(x => shown(ctx, tr.byId.get(x.id))).length : 0; break;
                    case 'anc': v = s ? Tt.ancestors(tr, s.id).filter(x => shown(ctx, tr.byId.get(x.id))).length : 0; break;
                    case 'gens': v = s ? Math.max(0, ...Tt.ancestors(tr, s.id).map(x => x.gen)) + 1 : 0; break;
                    case 'occ': v = new Set(l.map(x => fold(x.occ)).filter(Boolean)).size; break;
                    case 'places': v = placesOf(ctx, l).length; break;
                    case 'surnames': v = new Set(l.map(x => fold(x.last)).filter(Boolean)).size; break;
                    case 'births': v = l.filter(x => x.by).length; break;
                    case 'marriages': { const set = new Set(l.map(x => x.id)); v = tr.families.filter(f => f.my && (set.has(f.a) || set.has(f.b))).length; break; }
                    case 'avgage': { const a = l.filter(x => x.by && x.dy).map(x => x.dy - x.by); v = a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0; break; }
                    default: v = l.length;
                }
                return `<div class="tm-count"><strong>${esc((window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(v) : String(v)))}</strong><small>${esc(o.label ? o.label : i18n(METRICS.find(m => m[0] === o.metric)?.[1] || 'personnes'))}</small></div>`; }
            case 'chart': { const rows = dimValues(ctx, people({...p, src: {...p.src, limit: 1e5}}, ctx, {all: true}).all, o.dim || 'century'); return rows.length ? chartHtml(rows, o.look) : null; }
            case 'record': { const l = people(p, ctx, {all: true}).all; let who = null, txt = '';
                if (o.rec === 'oldest') { who = l.filter(x => x.by && x.dy).sort((a, b) => (b.dy - b.by) - (a.dy - a.by))[0]; if (who) txt = i18n('{n} ans', {n: who.dy - who.by}); }
                else if (o.rec === 'kids') { who = l.map(x => [x, new Set(tr.kids.get(x.id) || []).size]).sort((a, b) => b[1] - a[1])[0]; if (who && who[1]) { txt = i18n('{n} enfants', {n: who[1]}); who = who[0]; } else who = null; }
                else if (o.rec === 'earliest') { who = l.filter(x => x.by).sort((a, b) => a.by - b.by)[0]; if (who) txt = i18n('né(e) en {y}', {y: who.by}); }
                else { const c = counts(l.map(x => (o.rec === 'first' ? String(x.first || '').split(/[\s-]/)[0] : x.last)))[0]; if (!c) return null; return `<div class="tm-count"><strong>${esc(c[0])}</strong><small>${esc(i18n('{n} fois', {n: c[1]}))}</small></div>`; }
                return who ? `<div class="tm-count"><strong>${esc(txt)}</strong><small>${pname(ctx, who, true)} · ${esc(Tt.life(who))}</small></div>` : null; }
            case 'words': { const rows = dimValues(ctx, people({...p, src: {...p.src, limit: 1e5}}, ctx, {all: true}).all, o.dim || 'first').slice(0, Math.max(5, Number(p.src?.limit) || 30)); if (!rows.length) return null; const mx = rows[0][1];
                const rnd = Tt.rng(hash(p.id)); return `<p class="tm-cloud">${rows.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).map(([, r]) => `<span style="font-size:${(0.8 + 1.4 * r[1] / mx).toFixed(2)}em" title="${r[1]}">${esc(r[0])}</span>`).join(' ')}</p>`; }
            case 'gallery': { const media = arr(o.media).filter(m => m && m.filename); const l = people(p, ctx, {all: true}).all.filter(x => x.portrait && !isHidden(x, ctx)).slice(0, Math.max(1, Number(p.src?.limit) || 8));
                const items = [...media.map(m => [`media/${encodeURIComponent(m.thumbnail || m.filename)}`, m.title || '']), ...l.map(x => [Tt.portraitUrl(x), nm(ctx, x)])];
                return items.length ? `<div class="tm-gal">${items.map(([src, cap]) => `<figure><img src="${esc(src)}" alt="${esc(cap)}" loading="lazy"><figcaption>${esc(cap)}</figcaption></figure>`).join('')}</div>` : null; }
            case 'document': return o.media?.filename ? `<figure class="tm-doc">${/\.(png|jpe?g|gif|webp|svg)$/i.test(o.media.filename) ? `<img src="media/${esc(encodeURIComponent(o.media.filename))}" alt="${esc(o.media.title || '')}">` : `<a href="media/${esc(encodeURIComponent(o.media.filename))}" target="_blank" rel="noopener">📄 ${esc(o.media.title || o.media.filename)}</a>`}${o.media.title ? `<figcaption>${esc(o.media.title)}</figcaption>` : ''}</figure>` : null;
            case 'beforeafter': return o.a?.filename && o.b?.filename ? `<div class="tm-ba" data-tm-ba style="--tm-ba:50%"><img src="media/${esc(encodeURIComponent(o.b.filename))}" alt=""><img class="tm-ba-top" src="media/${esc(encodeURIComponent(o.a.filename))}" alt=""><input type="range" min="0" max="100" value="50" aria-label="${esc(i18n('Avant / après'))}" class="h-tr-noprint"></div>` : null;
            case 'drawing': return /^data:image\/png;base64,/.test(o.img || '') ? `<img class="tm-drawing" src="${esc(o.img)}" alt="${esc(p.title || i18n('Dessin libre'))}">` : null;
            case 'riddle': { const l = people({...p, src: {...p.src, limit: 500}}, ctx, {games: true}).list.filter(x => x.by), x = l[0]; if (!x) return null;
                const cl = [i18n('Je suis né(e) dans les années {d}.', {d: Math.floor(x.by / 10) * 10}), x.bplace ? i18n('Je suis né(e) à {p}.', {p: Tt.place(tr, x.bplace)}) : '', x.occ ? i18n('J’étais {o}.', {o: x.occ}) : '', (tr.kids.get(x.id) || []).length ? i18n('J’ai eu {n} enfants.', {n: new Set(tr.kids.get(x.id)).size}) : '', x.first ? i18n('Mon prénom commence par {l}.', {l: x.first.charAt(0)}) : ''].filter(Boolean);
                return `<div class="tm-riddle" data-tm-riddle><ol>${cl.map((c, i) => `<li${i ? ' hidden' : ''}>${esc(c)}</li>`).join('')}</ol><p class="h-tr-noprint"><button type="button" class="button small secondary" data-tm-clue>${esc(i18n('Un indice de plus'))}</button> <button type="button" class="button small secondary" data-tm-reveal>${esc(i18n('Voir la réponse'))}</button></p><p class="tm-answer">${esc(i18n('Réponse : {a}', {a: Tt.name(x)}))}</p></div>`; }
            case 'hint': { const opens = /^\d{4}-\d{2}-\d{2}$/.test(o.opens || '') ? o.opens : '';
                if (opens && opens > new Date(ctx.today - ctx.today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)) return `<p class="tm-sealed">🔒 ${esc(i18n('S’ouvre le {date}', {date: Tt.dateFr(opens)}))}</p>`;
                return `<div class="tm-hint"><button type="button" class="button small secondary h-tr-noprint" data-tm-hint>${esc(i18n('🗝️ Ouvrir l’indice'))}</button><div class="tm-answer">${fill(o.text, ctx, p.id)}</div></div>`; }
            case 'sep': return `<hr class="tm-sep is-${esc(o.look || 'line')}">`;
            case 'data': case 'mybloc': case 'feature': return `<div class="tm-async" data-tm-async="${esc(p.id)}">${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture…')) : '…'}</div>`;
            case 'mine': { const it = byId(o.id); if (!it || ctx.depth > 1 || it.id === ctx.item.id) return null; return `<div class="tm-rows">${arr(it.data.pieces).map(q => block(q, {...ctx, depth: ctx.depth + 1, item: it})).join('')}</div>`; }
            case 'cols': return `<div class="tm-colsbox" style="--tm-n:${Math.max(2, Math.min(4, Number(o.n) || 2))}">${arr(p.children).map(c => block(c, ctx)).join('') || (ctx.edit ? `<p class="tm-drop">${esc(i18n('Choisis ce morceau puis clique un morceau à gauche : il se pose dedans.'))}</p>` : '')}</div>`;
            case 'group': return `<details class="trd-grp tm-grp"${o.open || ctx.edit ? ' open' : ''}><summary>${esc(p.title || i18n('Groupe repliable'))}</summary><div class="tm-rows">${arr(p.children).map(c => block(c, ctx)).join('') || (ctx.edit ? `<p class="tm-drop">${esc(i18n('Choisis ce morceau puis clique un morceau à gauche : il se pose dedans.'))}</p>` : '')}</div></details>`;
            case 'tabs': { const ch = arr(p.children); if (!ch.length) return ctx.edit ? `<p class="tm-drop">${esc(i18n('Choisis ce morceau puis clique un morceau à gauche : il se pose dedans.'))}</p>` : null;
                return `<div class="tm-tabs" data-tm-tabs><div class="tm-tabbar" role="tablist">${ch.map((c, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-tm-tab="${i}">${esc(c.title || kindLabel(c.kind))}</button>`).join('')}</div>${ch.map((c, i) => `<div class="tm-tabpane" data-tm-pane="${i}"${i ? ' hidden' : ''}>${block(c, ctx)}</div>`).join('')}</div>`; }
        }
        return null;
    }
    /** un morceau entier (cadre, titre, outils de l'atelier) */
    function block(p, ctx) {
        const K = KINDS[p.kind]; if (!K) return '';
        let body; try { body = inner(p, ctx); } catch (err) { console.error(err); body = empty(i18n('Ce morceau n’a pas pu se dessiner.')); }
        if (body == null) { if (p.show?.hideEmpty && !ctx.edit) return ''; body = empty(i18n('Rien à montrer ici pour l’instant.')); }
        const st = p.style || {}, w = ['half', 'third'].includes(st.w) ? st.w : 'full';
        const col = st.color ? (ext.cadres?.PALETTE?.find(c => c[0] === st.color)?.[1] || (/^#[0-9a-f]{6}$/i.test(st.color) ? st.color : '')) : '';
        const cad = st.frame === 'cadre' && st.cadre && ext.cadres?.attrs ? ext.cadres.attrs(st.cadre) : {cls: '', css: ''};
        const cls = ['tm-blk', 'is-' + w, 'k-' + p.kind, st.frame === 'none' || p.kind === 'sep' ? 'tm-noframe' : '', cad.cls, ctx.edit ? 'is-edit' : '', ctx.edit && ctx.sel === p.id ? 'is-sel' : '', p.kind === 'quiz' || p.kind === 'question' ? 'tm-isquiz' : ''].filter(Boolean).join(' ');
        const title = p.hideTitle || p.kind === 'group' ? '' : `<h4 class="tm-h">${esc(p.title || (ctx.edit ? `${K.icon} ${kindLabel(p.kind)}` : ''))}</h4>`;
        const tools = ctx.edit ? `<span class="tm-kind" aria-hidden="true">${esc(K.icon)} ${esc(kindLabel(p.kind))}</span><span class="tm-tools h-tr-noprint"><button type="button" data-tm-up title="${esc(i18n('Monter'))}" aria-label="${esc(i18n('Monter'))}">↑</button><button type="button" data-tm-down title="${esc(i18n('Descendre'))}" aria-label="${esc(i18n('Descendre'))}">↓</button><button type="button" data-tm-dup title="${esc(i18n('Dupliquer'))}" aria-label="${esc(i18n('Dupliquer'))}">⧉</button><button type="button" class="is-del" data-tm-del title="${esc(i18n('Supprimer'))}" aria-label="${esc(i18n('Supprimer'))}">🗑</button></span>` : '';
        return `<section class="${cls}" data-tm-p="${esc(p.id)}" data-tm-kind="${esc(p.kind)}"${ctx.edit ? ' tabindex="0"' : ''} style="${col ? `--tm-c:${esc(col)};` : ''}${esc(cad.css || '')}">${tools}${title}<div class="tm-in">${body}</div></section>`;
    }
    /** tout le trésor → HTML */
    function treasureHtml(ctx) {
        const it = ctx.item, d = it.data;
        const head = `<header class="tm-head"><h3 class="tm-title"><span aria-hidden="true">${esc(it.icon || '🪄')}</span> ${esc(it.name)}</h3>${d.phrase ? `<p class="tm-lead">${fill(d.phrase, ctx, 'phrase')}</p>` : ''}</header>`;
        const rows = arr(d.pieces).map(p => block(p, ctx)).join('');
        return `<div class="tm-tp${d.follow === false ? ' tm-nofollow' : ''}" data-tm-tp="${it.id || 0}">${ctx.noHead ? '' : head}<div class="tm-rows">${rows || (ctx.edit ? '' : empty(i18n('Ce trésor n’a encore aucun morceau.')))}</div></div>`;
    }
    const findPiece = (pieces, id) => { for (const p of arr(pieces)) { if (p.id === id) return p; const c = findPiece(p.children, id); if (c) return c; } return null; };
    /** les morceaux qui lisent ailleurs, puis les petits jeux (quiz, devinette, onglets…) */
    async function hydrate(root, ctx) {
        const jobs = [...root.querySelectorAll('[data-tm-async]')].map(async el => {
            const p = findPiece(ctx.item.data.pieces, el.dataset.tmAsync) || findPiece(arr(byId(Number(el.closest('[data-tm-tp]')?.dataset.tmTp))?.data.pieces), el.dataset.tmAsync);
            if (!p) { el.innerHTML = ''; return; }
            try { await asyncPiece(el, p, ctx); } catch (err) { console.warn(err); el.innerHTML = empty(i18n('Ce morceau n’a pas pu se dessiner.')); }
        });
        await Promise.all(jobs);
        if (ctx.out) scrub(root, ctx);
    }
    async function asyncPiece(el, p, ctx) {
        const o = p.opts || {};
        if (p.kind === 'feature') {
            const f = (ext.tresorFeatures || []).find(x => x.key === o.key && !x.mine);
            if (!f) { el.innerHTML = empty(o.key ? i18n('Ce trésor de l’app n’est pas là.') : i18n('Choisis un trésor de l’app dans « Ce morceau ».')); return; }
            el.innerHTML = `<div class="h-tr-body tm-embed" data-tm-embed="${esc(f.key)}"></div>`;
            const Tp = {...ctx.T, actions: async () => null}; // ses boutons n'arrivent pas dans l'en-tête de ce trésor
            await f.render(el.firstElementChild, Tp);
            return;
        }
        if (p.kind === 'mybloc') {
            const MB = ext.mesBlocs; if (MB && !MB.loaded()) await MB.load().catch(() => null);
            const def = MB?.byId(o.def); if (!def) { el.innerHTML = empty(i18n('Choisis un de tes blocs dans « Ce morceau ».')); return; }
            const who = ctx.subjectHidden ? null : ctx.subject;
            const r = who ? await A().api('tresors_mes', {bloc: def.id, person_id: who.id}).catch(() => null) : null, b = r?.bloc;
            if (!b || !b.entries.length) { el.innerHTML = `<p class="tm-muted">${esc(def.icon || '⭐')} ${esc(i18n('« {name} » : rien de rempli sur la fiche de {who}.', {name: def.name, who: who ? ctx.T.name(who) : '?'}))}</p>`; return; }
            el.innerHTML = `<div class="tm-scroll"><table class="tm-table"><thead><tr>${b.fields.map(f => `<th>${esc(f.label)}</th>`).join('')}</tr></thead><tbody>${b.entries.map(e => `<tr>${b.fields.map(f => `<td>${esc(e[f.key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
            return;
        }
        if (p.kind === 'data') {
            const E = ext.dataListsEngine, d = E?.list().find(x => x.id === o.ds);
            if (!d) { el.innerHTML = empty(o.ds ? i18n('Cette liste de données n’est pas là.') : i18n('Choisis une liste de 🧰 Données dans « Ce morceau ».')); return; }
            const st = await E.installState(d); if (!st.ok) { el.innerHTML = empty(i18n('Cette liste de données n’est pas installée (🧰 Données).')); return; }
            const s = ctx.subjectHidden ? null : ctx.subject, year = o.year === 'birth' ? s?.by : Number(o.year) || null;
            const q = {...E.blank(), q: String(o.q || ''), ...(year && d.period ? {period: {from: year, to: year, mode: 'in'}} : {})};
            const res = await E.fetchPage(d, q, 0, Math.max(1, Math.min(50, Number(p.src?.limit) || 8)));
            const fields = arr(d.fields).filter(f => f.type !== 'url').slice(0, 4);
            el.innerHTML = (res.rows.length ? `<div class="tm-scroll"><table class="tm-table"><thead><tr>${fields.map(f => `<th>${esc(i18n(f.label))}</th>`).join('')}</tr></thead><tbody>${res.rows.map(r => `<tr>${fields.map(f => `<td>${esc(Array.isArray(r[f.key]) ? r[f.key].join(', ') : r[f.key] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty(i18n('Rien trouvé dans cette liste.')))
                + `<p class="tm-src">${esc(d.icon || '🧰')} ${esc(i18n(d.label))}${d.source ? ` · ${esc(d.source)}` : ''}${d.sourceUrl ? ` <a href="${esc(d.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="h-tr-link">↗ ${esc(i18n('Sources'))}</a>` : ''}</p>`;
        }
    }
    /** 🔒 le filet : dans ce qui sort (partage, impression, export, consultation), les noms des vivants et des fiches confidentielles
     *  qui seraient venus d'un trésor de l'app posé tel quel deviennent « Personne vivante », leurs portraits disparaissent */
    function scrub(root, ctx) {
        const hid = ctx.tr.people.filter(p => p.living || p.priv || p.sh); if (!hid.length) return;
        const who = i18n('Personne vivante'), names = window.LCNDA_NOMS_DATES.peopleScrubber(hid.map(p => ({first: p.first, last: p.last, name: ctx.T.name(p)})), ctx.tr.people.filter(p => !(p.living || p.priv || p.sh))); // « VALOMBRE Catherine », « Helene Durand » aussi
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
        nodes.forEach(n => { if (names.has(n.nodeValue)) n.nodeValue = names.scrub(n.nodeValue, who); });
        // les attributs aussi (alt, title, aria-label, data-… d'un trésor de l'app posé tel quel) : ils partent dans l'export HTML
        root.querySelectorAll('*').forEach(el => [...el.attributes].forEach(a => { if (a.name === 'src' || a.name === 'href' || a.name === 'class' || a.name === 'style') return; if (names.has(a.value)) el.setAttribute(a.name, names.scrub(a.value, who)); }));
        const pics = new Set(hid.map(p => p.portrait).filter(Boolean).map(f => `media/${encodeURIComponent(f)}`));
        root.querySelectorAll('img').forEach(img => { if (pics.has(img.getAttribute('src'))) img.remove(); });
        root.querySelectorAll('[data-h-person]').forEach(b => { const q = ctx.tr.byId.get(Number(b.dataset.hPerson)); if (q && (q.living || q.priv || q.sh)) b.replaceWith(document.createTextNode(i18n('Personne vivante'))); });
    }
    /** dessiner un trésor dans un élément ; o : {subjectId, out, edit, vars, sel, seed, noHead} → ctx */
    async function renderInto(host, item, o = {}) {
        const ctx = await ctxFor(item, o); ctx.noHead = !!o.noHead;
        host.innerHTML = treasureHtml(ctx);
        await hydrate(host, ctx);
        return ctx;
    }
    // les petits jeux et les onglets, partout où un trésor est dessiné
    document.addEventListener('click', e => {
        const opt = e.target.closest('[data-tm-opt]');
        if (opt && !opt.closest('.is-edit')) { const q = opt.closest('[data-tm-a]'), ok = opt.dataset.tmOpt === q.dataset.tmA; opt.classList.add(ok ? 'is-ok' : 'is-ko'); if (ok) q.classList.add('is-done'); return; }
        const cl = e.target.closest('[data-tm-clue]'); if (cl) { const nx = cl.closest('[data-tm-riddle]').querySelector('li[hidden]'); if (nx) nx.hidden = false; else cl.disabled = true; return; }
        const rv = e.target.closest('[data-tm-reveal]'); if (rv) { rv.closest('[data-tm-riddle]').classList.add('is-done'); return; }
        const hn = e.target.closest('[data-tm-hint]'); if (hn) { hn.closest('.tm-hint').classList.add('is-done'); hn.remove(); return; }
        const tb = e.target.closest('[data-tm-tab]'); if (tb) { const box = tb.closest('[data-tm-tabs]'); box.querySelectorAll(':scope > .tm-tabbar [data-tm-tab]').forEach(b => b.setAttribute('aria-selected', String(b === tb))); box.querySelectorAll(':scope > [data-tm-pane]').forEach(p => { p.hidden = p.dataset.tmPane !== tb.dataset.tmTab; }); return; }
        const all = e.target.closest('[data-tm-all]'); if (all) { e.preventDefault(); showAll(all); }
    });
    document.addEventListener('input', e => { const r = e.target.closest?.('[data-tm-ba] input[type=range]'); if (r) r.closest('[data-tm-ba]').style.setProperty('--tm-ba', r.value + '%'); });
    /** « tout voir » : la liste entière, sur place */
    async function showAll(btn) {
        const tp = btn.closest('[data-tm-tp]'), id = Number(tp?.dataset.tmTp), it = byId(id) || cur.preview; if (!it) return;
        const p = findPiece(it.data.pieces, btn.dataset.tmAll); if (!p) return;
        const ctx = await ctxFor(it, {subjectId: tp.closest('[data-tm-subject]')?.dataset.tmSubject, out: !!tp.closest('[data-tm-out]')});
        const r = people(p, ctx, {all: true}); const inn = btn.closest('.tm-in'); if (inn) inn.innerHTML = peopleHtml(ctx, {...p, src: {...p.src, more: false}}, r.all, r.total) || '';
    }
    const cur = {preview: null}; // l'atelier dessine un trésor pas encore enregistré

    /* ═════════ La page d'un trésor à moi (✨ Trésors) ═════════ */
    const SUBJ_KEY = 'genealogie-tresors-mes-pour';
    const subjOf = id => { try { return Number(JSON.parse(sessionStorage.getItem(SUBJ_KEY) || '{}')[id]) || 0; } catch (_) { return 0; } };
    const setSubj = (id, v) => { try { const o = JSON.parse(sessionStorage.getItem(SUBJ_KEY) || '{}'); o[id] = v; sessionStorage.setItem(SUBJ_KEY, JSON.stringify(o)); } catch (_) {} };
    async function renderPage(host, id, Tt) {
        const it = byId(id); if (!it) { host.innerHTML = Tt.empty(i18n('Ce trésor n’existe plus.'), {icon: '🪄'}); return; }
        const ask = it.data.about.mode === 'ask' && (!RO() || it.data.share.who !== false);
        host.innerHTML = `${ask ? `<div class="tm-for h-tr-noprint" data-tm-for><span class="pk-lab">${esc(i18n('Pour qui ?'))}</span>${Tt.personField('tm_for', subjOf(id) || null)}</div>` : ''}<div class="tm-view${RO() ? ' is-ro' : ''}" data-tm-view data-tm-subject="${subjOf(id) || ''}"${RO() ? ' data-tm-out' : ''}></div>`;
        const view = host.querySelector('[data-tm-view]');
        const draw = () => renderInto(view, it, {subjectId: subjOf(id), out: RO()});
        await draw();
        host.querySelector('[data-tm-for]')?.addEventListener('picker-change', e => { const v = e.detail?.item && !e.detail.item.free ? Number(e.detail.item.id) || 0 : 0; setSubj(id, v); view.dataset.tmSubject = v || ''; draw(); });
        const M = ext.tresorMesAtelier;
        Tt.actions(host, {primary: RO() || !M ? null : {label: i18n('✎ Modifier'), run: () => M.open(id), attrs: 'data-tm-edit'},
            print: M ? {run: () => M.share(id, 'print'), attrs: 'data-tm-print'} : null,
            exports: M ? [{icon: '🌐', label: i18n('Une page web toute seule (HTML)'), run: () => M.exportHtml(id)}, {icon: '🖼', label: i18n('Une image (PNG)'), run: () => M.exportPng(id)}, ...(RO() ? [] : [{icon: '🪄', label: i18n('Le fichier trésor, pour un cousin (.lcnda-tresor.json)'), run: () => M.exportFile(id)}])] : [],
            layout: M && !RO() ? () => M.toLayout(id) : null,
            more: M ? [{label: i18n('📤 Partager…'), run: () => M.share(id), attrs: 'data-tm-share'}] : []});
    }

    /* ═════════ Où le voir : widget, fiche, onglet ═════════ */
    /** le widget et l'onglet suivent la case « Où le voir » (tableau de bord : un widget ; onglet : un onglet à moi) */
    function syncPlaces(it, removing = false) {
        if (!it || RO() || !A()) return;
        const w = removing ? {} : it.data.where || {};
        try {
            if (A().dashboardBlockSettings && !A().state?.dashboardBoard) { // le tableau de bord lui-même (pas un onglet à moi ouvert)
                const st = A().dashboardBlockSettings(), has = st.widgets.some(x => x.type === 'tr_mine' && Number(x.config?.id) === it.id);
                if (w.widget && !has) { st.widgets.push(A().dashboardNewWidget('tr_mine', {width: '6', config: {id: it.id}})); A().saveDashboardBlockSettings(st); }
                else if (!w.widget && has) { st.widgets = st.widgets.filter(x => !(x.type === 'tr_mine' && Number(x.config?.id) === it.id)); A().saveDashboardBlockSettings(st); }
            }
        } catch (err) { console.warn(err); }
        try {
            const tabs = A().customTabs?.() || [], tid = 'ct_mt' + it.id, has = tabs.find(t => t.id === tid);
            if (w.tab && !has) A().saveCustomTabs([...tabs, {id: tid, icon: it.icon || '🪄', name: String(it.name).slice(0, 40), intro: '', after: '', kind: 'page', widgets: [{type: 'tr_mine', width: '12', config: {id: it.id}}]}]);
            else if (w.tab && has && (has.name !== String(it.name).slice(0, 40) || has.icon !== it.icon)) A().saveCustomTabs(tabs.map(t => (t.id === tid ? {...t, name: String(it.name).slice(0, 40), icon: it.icon || '🪄'} : t)));
            else if (!w.tab && has) A().saveCustomTabs(tabs.filter(t => t.id !== tid));
        } catch (err) { console.warn(err); }
    }
    function registerPlaces() {
        const app = A(); if (!app) return;
        if (app.defaultDashboardBlocks && !app.defaultDashboardBlocks.some(x => x[0] === 'tr_mine')) app.defaultDashboardBlocks.push(['tr_mine', '🪄 Un de mes trésors']);
        if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans.tr_mine = '6';
        if (app.dashboardWidgetInfo) app.dashboardWidgetInfo.tr_mine = i18n('Un trésor que tu as fabriqué (✨ Trésors → 🪄 Mes trésors), avec ses morceaux à jour.');
        const B = app.defaultPersonBlocks; if (Array.isArray(B) && !B.some(b => b[0] === 'tresors_mes')) { const i = B.findIndex(b => b[0] === 'tresors'); B.splice(i < 0 ? B.length : i + 1, 0, ['tresors_mes', '🪄 Mes trésors (sur la fiche)']); }
        if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans.tresors_mes ||= '12';
    }
    registerPlaces(); document.addEventListener('DOMContentLoaded', registerPlaces, {once: true});
    ext.dashboard = ext.dashboard || {}; ext.dashboardConfig = ext.dashboardConfig || {};
    let wN = 0;
    ext.dashboard.tr_mine = {load: async () => { await ready(); try { return await T()?.tree(); } catch (_) { return null; } },
        render: (index, widget, span) => {
            const it = byId(widget.config?.id) || (widget.config?.id ? null : list()[0]);
            const title = String(widget.config?.title || '').trim() || (it ? `${it.icon || '🪄'} ${it.name}` : i18n('🪄 Un de mes trésors'));
            if (!it) return A().card(index, title, '', A().empty(i18n('Choisis un de tes trésors dans les réglages du widget.'), {icon: '🪄'}), span);
            const id = `tm-w-${++wN}`;
            setTimeout(() => { const el = document.getElementById(id); if (el) renderInto(el, it, {noHead: true}).catch(err => { el.innerHTML = empty(err.message || String(err)); }); }, 0);
            return A().card(index, title, '', `<div class="tm-widget" id="${id}" data-tm-widget="${it.id}"></div>`, span, `<button type="button" class="button small secondary" data-trw-open="${esc(keyOf(it.id))}">${esc(i18n('Ouvrir'))}</button>`);
        }};
    ext.dashboardConfig.tr_mine = {
        html: w => `<fieldset class="h-trw-cfg"><legend>${esc(i18n('🪄 Un de mes trésors'))}</legend><label>${esc(i18n('Lequel'))}<select data-tmw="id">${list().map(it => `<option value="${it.id}" ${Number(w?.config?.id) === it.id ? 'selected' : ''}>${esc(it.icon)} ${esc(it.name)}</option>`).join('') || `<option value="">${esc(i18n('Aucun trésor à moi pour l’instant'))}</option>`}</select></label></fieldset>`,
        read: ed => ({id: Number(ed.querySelector('[data-tmw=id]')?.value) || 0}),
    };
    // 🪄 sur la fiche : les trésors réglés « En bloc sur la fiche des personnes concernées », dessinés pour cette personne
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks.tresors_mes = (index, detail) => {
        const pid = Number(detail?.person?.id); if (!pid || detail.person.kind === 'animal') return '';
        if (ITEMS && !list().some(it => it.data.where.fiche)) return '';
        return A().card(index, i18n('🪄 Mes trésors'), '', `<div class="tm-fiche" data-tm-fiche="${pid}"></div>`, 'span-12').replace('<section class="card ', '<section hidden class="card ');
    };
    // un petit bloc caché tant qu'il n'a rien : rempli tout de suite (la fiche qui se charge à mesure : app-fiche-lazy.js)
    const eager = () => window.LCNDA_SHEET_LAZY?.eager?.('tresors_mes'); eager(); document.addEventListener('DOMContentLoaded', eager, {once: true});
    (ext.afterPerson = ext.afterPerson || []).push(async detail => {
        const pid = Number(detail?.person?.id), el = document.querySelector(`#workspace [data-tm-fiche="${pid}"]`); if (!el) return;
        await ready(); const Tt = T(); if (!Tt) return; const tr = await Tt.tree().catch(() => null); if (!tr || !el.isConnected) return;
        const out = [];
        for (const it of list().filter(x => x.data.where.fiche)) { const c = await ctxFor(it, {subjectId: pid}); if (c.scopeIds.includes(pid) || it.data.about.mode === 'ask' || it.data.about.mode === 'base') out.push(it); }
        if (!out.length) return;
        el.innerHTML = out.map(it => `<div class="tm-fiche-one"><p class="tm-fiche-t"><button type="button" class="h-tr-link" data-trw-open="${esc(keyOf(it.id))}">${esc(it.icon)} ${esc(it.name)}</button></p><div data-tm-fone="${it.id}"></div></div>`).join('');
        for (const it of out) { const box = el.querySelector(`[data-tm-fone="${it.id}"]`); if (box) await renderInto(box, it, {subjectId: pid, noHead: true}).catch(() => {}); }
        const card = el.closest('section.card'); if (card) card.hidden = false;
    });

    /* ═════════ Le fichier trésor (.lcnda-tresor.json) : la forme seulement, jamais les fiches ═════════ */
    const FILE_KIND = 'lcnda-tresor';
    /** les numéros propres à cette base (personnes, lieux, médias, autres trésors) sont retirés : chez le cousin, sa base remplit le trésor */
    function shapeOnly(pieces) {
        return arr(pieces).map(p => { const q = clone(p); delete q.opts?.person; delete q.opts?.place; delete q.opts?.media; delete q.opts?.a; delete q.opts?.b; if (q.kind === 'mine' || q.kind === 'mybloc') q.opts = {}; if (q.kind === 'gallery') q.opts.media = []; if (q.src) delete q.src.person; if (q.children) q.children = shapeOnly(q.children); return q; });
    }
    function fileOf(it) {
        const d = clone(it.data); delete d.tabId;
        return {kind: FILE_KIND, version: 1, app: 'LCNDA', name: it.name, icon: it.icon, data: {...d, about: {mode: ['person', 'branch'].includes(d.about.mode) ? 'ask' : d.about.mode === 'place' ? 'base' : d.about.mode, ...(d.about.mode === 'period' ? {from: d.about.from, to: d.about.to} : {})}, where: {tresors: true, widget: false, fiche: false, tab: false}, design: designOf(it.id), pieces: shapeOnly(d.pieces)}};
    }
    function fromFile(json) {
        if (!json || json.kind !== FILE_KIND || !json.data || !Array.isArray(json.data.pieces)) throw new Error(i18n('Ce fichier n’est pas un fichier trésor.'));
        const okKind = p => KINDS[p?.kind];
        const walk = l => arr(l).filter(okKind).slice(0, 200).map(p => ({...newPiece(p.kind), ...p, id: uid(), children: KINDS[p.kind].box ? walk(p.children) : undefined}));
        return {name: String(json.name || i18n('Trésor reçu')).slice(0, 120), icon: String(json.icon || '🪄').slice(0, 8), data: {...blank(), ...json.data, origin: {from: 'file', label: String(json.name || '')}, pieces: walk(json.data.pieces), design: ext.tresorDesign ? ext.tresorDesign.clean(json.data.design || {}) : {}}};
    }

    ext.tresorMes = {ready, list, byId, keyOf, idOf, FAMS, KINDS, LIB_FEATURES, MODES, FIELDS, WHO, SORTS, FILTERS, CHART_DIMS, METRICS, RECORDS, COLORS, EV_TYPES, VAR_LIST,
        newPiece, blank, kindLabel, renderInto, ctxFor, treasureHtml, hydrate, block, findPiece, people, fill, checkVar, save, remove, versions, revert, designOf, setDesign, fileOf, fromFile, FILE_KIND, syncPlaces, norm, cur, RO, uid, clone,
        handles: k => /^(atelier-\d+|mes-tresors)$/.test(String(k || ''))};
    // la liste des trésors à moi arrive avec l'app (les cartes, le widget, la fiche) — jamais d'écriture ici
    const boot = () => { if (A()?.api && A().state?.csrf !== undefined) ready().catch(() => {}); else setTimeout(boot, 400); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 200), {once: true}); else setTimeout(boot, 200);
})();
