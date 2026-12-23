/* LCNDA — 🗺 Carte → colonne « Options » : 20 options de plus et « ＋ Créer une option » (rien dans la barre du haut).
 *  Filtrer : 👪 une personne et sa famille proche (le menu de choix commun, pickerSuggest) · 🌿 une seule branche (côté du père ou de la
 *   mère — le même réglage que Filtrer ▾ → Côté — ou l'un des 4 grands-parents) · 📚 seulement les événements sourcés ·
 *   ♀♂ femmes ou hommes (le réglage « Sexe » de Filtrer ▾) · 🔤 un nom et ses variantes (« Nom de famille » + « Famille / groupe » de Filtrer ▾) ·
 *   🪜 une génération ou de… à… · ❔ lieux imprécis à part ou cachés.
 *  Lire : 📐 couleur selon la distance au lieu d'origine · 👶 traits parent → enfant · 💍 traits de mariage · 🔟 génération sur les points ·
 *   📅 année sur les points · ⚫ taille selon le nombre de personnes · 👻 points fantômes hors de la période.
 *  Fond : 🌊 rivières (IGN BD TOPO®, Licence Ouverte, en ligne) · ⛰ relief ombré (pas livré : dit pourquoi) · 🗺 départements d'aujourd'hui
 *   (contours livrés : IGN Admin Express COG 2018, Licence Ouverte) · ▦ quadrillage en km.
 *  Pratique : 📋 copier la vue (un lien « ?carte-vue=… » qui la rouvre ; « 📥 Ouvrir une vue copiée… ») · ⛶ plein écran (le ⛶ de la barre).
 *  ＋ Créer une option : un nom, une icône, des conditions liées par ET / OU — 57 critères rangés en 6 groupes (<optgroup>) avec
 *   « 🔍 Chercher un critère » : Personne (sexe, nom, prénom, nom ou prénom contient, vivant, métier, étiquette, nationalité,
 *   « Mort pour la France », cause du décès, sait signer, confidentielle — jamais en consultation) · Famille (génération, branche, Sosa,
 *   ancêtre / descendant / collatéral / allié, degré de parenté, enfants, unions, même prénom qu'un parent, jumeaux, mort avant 5 ans) ·
 *   Dates (période, sorte d'événement, mois, saison, jour de la semaine, année / décennie / siècle de naissance, année de décès, âge au
 *   décès, au 1er mariage, au 1er enfant, ajout et modification de la fiche) · Lieux (lieu, rayon de X km autour d'un lieu, département
 *   ou pays, précis / imprécis / position exacte, né et mort au même lieu, distance naissance → décès, commune disparue ou renommée,
 *   altitude et habitants s'ils sont connus — rien demandé à Internet) · Sources et documents (source, nombre de sources, photo, média,
 *   mot dans une note, dossier militaire, rôle témoin / parrain…, panier, enquête, ADN) · Contexte (pendant une guerre, une épidémie,
 *   une famine, une crise ; vivant pendant un grand événement — la liste de « Le monde autour »), et un effet (filtrer, mettre en avant, colorer
 *   avec UI.colorField, grossir, étiqueter, les autres en fantôme) ; plusieurs à la fois ; ✎ Modifier, ⧉ Dupliquer, 🗑 Supprimer avec
 *   « ↶ Annuler » ; jamais en consultation ni pour un appareil invité.
 * Toutes ces entrées se rangent (⇅ Réordonner, 👁 cacher / montrer) comme les autres options (app-carte.js).
 * Réglages : « genealogie-map-options » (comme les autres options) ; options créées : « genealogie-map-custom-options ».
 * Données : cartes_perso&op=map_people (heritage-carte-affichages.js), map_close, map_links, map_traits (&part=… : une partie par sorte
 * de critère, demandée seulement si une option en a besoin ; lib/carte_options_plus.php).
 * Rapide : les listes (points, traits, fantômes) sont calculées une fois par changement de données, au zoom 0 ; un déplacement ne refait
 * que le dessin. Essai : tests/test-carte-options-plus.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const k of ['mapSetup', 'mapDraw', 'mapAfterDraw', 'mapLegendRows', 'mapPointsFilter']) ext[k] = ext[k] || [];
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, S = () => A().state || {}, KC = () => window.LCNDA_CARTE_COULEURS, PARTS = () => window.LCNDA_PARTS || {}, CA = () => ext.carteAffichages;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const nf = n => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(n, {maximumFractionDigits: 0}) : Number(n).toLocaleString('fr-FR'));
    const pl = (n, one) => (A().plural ? A().plural(n, one) : `${n} ${one}`);
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const readOnly = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const isF = Number.isFinite;
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const OPT_KEY = 'genealogie-map-options', CUST_KEY = 'genealogie-map-custom-options', LIN_KEY = 'genealogie-map-lineage';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const DEF = {copSexV: 'female', copBranchV: 'q1', copGenA: 2, copGenB: 3, copVagueV: 'apart', copDistNear: '#2b8a3e', copDistFar: '#c2255c', copClosePerson: null};
    const raw = () => { const v = lsGet(OPT_KEY, {}); return v && typeof v === 'object' ? v : {}; };
    const opts = () => ({...DEF, ...raw()});
    const setOpts = patch => lsSet(OPT_KEY, {...raw(), ...patch});
    const on = k => !!raw()[k];
    const hex = (c, d = '#c2255c') => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c) : d);
    const redraw = () => { if (S().module === 'carte' && document.getElementById('map-stage')) (PARTS().drawMap || A().drawMap)?.(); };
    const reside = () => { A().persistUiState?.(); A().renderSidebar?.(); };
    /** les données changent (un filtre) : la carte est redemandée, sans recentrer */
    const reload = () => { reside(); if (S().module === 'carte') { S().mapKeepCenter = true; PARTS().renderMap?.(); } };

    /* ═════ les 20 options ═════ */
    const GROUPS = {f: 'Filtrer', l: 'Lire', b: 'Fond', p: 'Pratique'};
    // [clé, groupe, icône, nom, aide, sorte : data (refait la carte) · draw (redessine) · act (une action) · off (pas disponible)]
    const LIST = [
        ['copClose', 'f', '👪', 'Une personne et sa famille proche', 'Elle, ses parents, ses frères et sœurs, ses enfants et ses conjoints', 'data'],
        ['copBranch', 'f', '🌿', 'Une seule branche', 'Le côté du père ou de la mère, ou la branche d’un des 4 grands-parents', 'data'],
        ['copSourced', 'f', '📚', 'Seulement les événements sourcés', 'Cache les événements qui n’ont aucune source', 'data'],
        ['copSex', 'f', '♀♂', 'Femmes ou hommes seulement', 'Le même réglage que « Sexe » dans Filtrer ▾', 'data'],
        ['copSurname', 'f', '🔤', 'Un nom et ses variantes', 'Le même réglage que « Nom de famille » dans Filtrer ▾ ; « avec ses variantes » prend tout le groupe du nom', 'data'],
        ['copGen', 'f', '🪜', 'Une génération, ou de… à…', 'G1 = la personne de départ, G2 ses parents, G3 ses grands-parents…', 'data'],
        ['copVague', 'f', '❔', 'Lieux imprécis à part ou cachés', 'Un lieu sans département ni région : montré à part (en pointillé gris) ou caché', 'data'],
        ['copDist', 'l', '📐', 'Couleur selon la distance au lieu d’origine', 'Proche : la première couleur ; loin : la seconde. Le lieu d’origine est celui des anneaux de distance', 'draw'],
        ['copPcLines', 'l', '👶', 'Traits parent → enfant', 'Du lieu de naissance d’un parent à celui de son enfant', 'draw'],
        ['copMarLines', 'l', '💍', 'Traits de mariage', 'Entre les lieux de naissance des deux époux', 'draw'],
        ['copGenNum', 'l', '🔟', 'Génération sur les points', 'G3 : la génération des personnes du lieu (G1 = la personne de départ)', 'draw'],
        ['copYear', 'l', '📅', 'Année sur les points', 'La première année du lieu, ou « 1820–1870 »', 'draw'],
        ['copSize', 'l', '⚫', 'Taille selon le nombre de personnes', 'Plus un lieu compte de personnes, plus son point est gros', 'draw'],
        ['copGhost', 'l', '👻', 'Points fantômes hors de la période', 'En gris clair : les événements hors des années choisies (Filtrer ▾ ou Animation)', 'data'],
        ['copRivers', 'b', '🌊', 'Rivières en avant', 'Les cours d’eau de l’IGN en bleu vif, à partir du zoom 6 (en ligne)', 'draw'],
        ['copRelief', 'b', '⛰', 'Relief ombré', 'Pas disponible sans Internet : l’app n’a pas de relief livré', 'off'],
        ['copDeps', 'b', '🗺', 'Départements d’aujourd’hui', 'Les limites des départements, livrées avec l’app : sans Internet', 'draw'],
        ['copKm', 'b', '▦', 'Quadrillage en kilomètres', 'Un carré = une distance ronde (1, 2, 5, 10, 20, 50… km) qui suit le zoom', 'draw'],
        ['copCopy', 'p', '📋', 'Copier la vue', 'Un lien qui rouvre la carte telle qu’elle est (centre, zoom, filtres, options)', 'act'],
        ['copFull', 'p', '⛶', 'Carte en plein écran', 'Le même que ⛶ dans la barre de la carte (Échap pour sortir)', 'act'],
    ];
    const BY = new Map(LIST.map(x => [x[0], x]));
    const RELIEF_NOTE = 'L’app n’a pas de relief livré, et elle n’en demande pas à un service fermé. En ligne : mode Superposition → « Relief ombré (IGN, à superposer) ».';
    const RIVERS = {src: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-TOPO', attr: '© IGN — Géoplateforme, BD TOPO® (hydrographie) · Licence Ouverte 2.0'};
    const DEPS = {src: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence', attr: 'Source : IGN – Admin Express COG 2018 · Licence Ouverte (Etalab)'};
    const BRANCHES = [['f', 'Côté du père'], ['m', 'Côté de la mère'], ['q1', 'Grand-père paternel'], ['q2', 'Grand-mère paternelle'], ['q3', 'Grand-père maternel'], ['q4', 'Grand-mère maternelle']];
    const brLabel = v => T((BRANCHES.find(b => b[0] === v) || BRANCHES[0])[1]);

    /* ── la lignée de Filtrer ▾ (app-carte.js) : 🌿 père / mère passent par elle, pour ne pas faire deux fois le même filtre ── */
    const lin = () => { const v = lsGet(LIN_KEY, {}); return v && typeof v === 'object' ? v : {}; };
    const setLin = patch => lsSet(LIN_KEY, {...lin(), ...patch});
    const SIDE = {f: 'father', m: 'mother'};
    function isOn(k) {
        const st = S();
        if (k === 'copSex') return !!st.mapGender;
        if (k === 'copSurname') return !!st.mapSurname || on('copSurname');
        if (k === 'copBranch') { const v = opts().copBranchV; return SIDE[v] ? lin().side === SIDE[v] : on('copBranch'); }
        if (k.startsWith('c:')) return !!customs().find(c => 'c:' + c.id === k)?.on;
        return on(k);
    }

    /* ═════ données : les fiches (map_people), la famille proche, les liens, les traits ═════ */
    const ppl = () => CA()?.loadPeople?.() || Promise.resolve(null);
    let P = null; // le dernier résultat de map_people
    const peopleNow = () => { const p = ppl(); p.then(x => { if (x && x !== P) { P = x; redraw(); } }); return P; };
    const closeMemo = new Map();
    async function closeSet(id) {
        const hit = closeMemo.get(id); if (hit && Date.now() - hit.t < 120000) return hit.set;
        const r = await A().api('cartes_perso', {op: 'map_close', id}); const set = new Set((r.ids || []).map(Number));
        closeMemo.set(id, {t: Date.now(), set}); return set;
    }
    let links = null, linksBusy = null;
    function loadLinks() {
        if (links || linksBusy) return links;
        linksBusy = A().api('cartes_perso', {op: 'map_links'}).then(r => { links = {pc: r.pc || [], mm: r.mm || []}; redraw(); }).catch(e => toast(e.message, 'error')).finally(() => { linksBusy = null; });
        return null;
    }
    let traits = null, traitsT = 0, traitsBusy = null;
    function loadTraits() {
        if (traits && Date.now() - traitsT < 120000) return Promise.resolve(traits);
        if (traitsBusy) return traitsBusy;
        traitsBusy = A().api('cartes_perso', {op: 'map_traits'}).then(r => {
            const lab = new Map(); Object.entries(r.labels || {}).forEach(([n, ids]) => lab.set(fold(n), new Set(ids.map(Number))));
            traits = {occ: new Map(Object.entries(r.occ || {}).map(([id, o]) => [Number(id), fold(o)])), living: new Set((r.living || []).map(Number)), lab};
            traitsT = Date.now(); redraw(); return traits;
        }).catch(e => { toast(e.message, 'error'); return null; }).finally(() => { traitsBusy = null; });
        return traitsBusy;
    }

    /* ── les autres critères (map_traits&part=…) : chaque partie est demandée une fois, quand une option en a besoin, gardée 2 min ── */
    const parts = new Map(); let partsV = 0;
    const idMap = (o, f = Number) => new Map(Object.entries(o || {}).map(([k, v]) => [Number(k), f(v)]));
    const idSet = a => new Set((a || []).map(Number));
    const SHAPE = {
        names: r => ({fn: idMap(r.fn, fold), nat: idMap(r.nat, fold)}),
        life: r => ({by: idMap(r.by), dy: idMap(r.dy), ad: idMap(r.ad), am: idMap(r.am), ak: idMap(r.ak), nk: idMap(r.nk), nu: idMap(r.nu), mg: idMap(r.mg), km: idMap(r.km), sg: idMap(r.sg), cause: idMap(r.cause, fold), tw: idSet(r.tw), sf: idSet(r.sf)}),
        kin: r => ({rel: idMap(r.rel), deg: idMap(r.deg)}),
        docs: r => ({mpf: idSet(r.mpf), mil: idSet(r.mil), priv: idSet(r.priv), photo: idSet(r.photo), media: idSet(r.media), ns: idMap(r.ns),
            roles: (r.roles || []).map(([l, ids]) => ({l: String(l), k: fold(l), set: idSet(ids)})), baskets: (r.baskets || []).map(([id, n, ids]) => ({id: String(id), n: String(n || ''), set: idSet(ids)})),
            invs: (r.invs || []).map(([id, n, ids]) => ({id: String(id), n: String(n || ''), set: idSet(ids)})), kit: idSet(r.dna?.kit), match: idSet(r.dna?.match)}),
        place: r => ({alt: idMap(r.alt), pop: idMap(r.pop), gone: idSet(r.gone)}),
        ctx: r => ({dept: idMap(r.dept, String), world: (r.world || []).map(([id, a, b, t, c]) => ({id: String(id), a: Number(a), b: Number(b), t: String(t), c: String(c)})),
            crises: (r.crises || []).map(([a, b, c, t, sc]) => { const tok = String(sc || 'France').split(',').map(s => s.trim()).filter(Boolean); return {a: Number(a), b: Number(b), c: String(c), t: String(t), fr: tok.some(s => fold(s) === 'france'), codes: new Set(tok.filter(s => /^(\d{2,3}|2[ab])$/i.test(s)).map(s => s.toUpperCase())), txt: tok.filter(s => fold(s) !== 'france' && !/^(\d{2,3}|2[ab])$/i.test(s)).map(fold)}; })}),
        events: r => { const d = new Map(), a = r.d || []; for (let i = 0; i + 1 < a.length; i += 2) d.set(Number(a[i]), Number(a[i + 1])); return {d, ex: idSet(r.ex), fp: idSet(r.fp)}; },
        stamps: r => { const c = new Map(), u = new Map(), a = r.s || []; for (let i = 0; i + 2 < a.length; i += 3) { c.set(Number(a[i]), Number(a[i + 1])); u.set(Number(a[i]), Number(a[i + 2])); } return {c, u}; },
    };
    function loadPart(name) {
        const h = parts.get(name);
        if (h?.v && Date.now() - h.t < 120000) return Promise.resolve(h.v);
        if (h?.busy) return h.busy;
        const busy = A().api('cartes_perso', {op: 'map_traits', part: name}).then(r => { const v = SHAPE[name](r || {}); parts.set(name, {t: Date.now(), v}); partsV++; redraw(); return v; })
            .catch(e => { toast(e.message, 'error'); parts.set(name, {t: h?.t || 0, v: h?.v || null}); return h?.v || null; });
        parts.set(name, {...(h || {}), busy});
        return busy;
    }
    const part = name => parts.get(name)?.v || null;
    const words = new Map(); let wordsV = 0;
    function loadWord(raw) {
        const w = fold(raw); if (w.length < 2) return Promise.resolve(null);
        const h = words.get(w); if (h?.set && Date.now() - h.t < 120000) return Promise.resolve(h.set); if (h?.busy) return h.busy;
        const busy = A().api('cartes_perso', {op: 'map_traits', part: 'words', q: w}).then(r => { const set = idSet(r.ids); words.set(w, {t: Date.now(), set}); wordsV++; redraw(); return set; }).catch(() => { words.delete(w); return null; });
        words.set(w, {...(h || {}), busy}); return busy;
    }

    /* ═════ ＋ options créées ═════ */
    const isO = x => !!x && typeof x === 'object';
    const customs = () => { const v = lsGet(CUST_KEY, []); return Array.isArray(v) ? v.filter(c => c && c.id).map(c => (!c.conds || (Array.isArray(c.conds) && c.conds.every(isO)) ? c : {...c, conds: [].concat(c.conds).filter(isO)})) : []; }; // une vue reçue mal faite n'empêche pas la liste de s'afficher
    const setCustoms = list => lsSet(CUST_KEY, list);
    const ICONS = ['⭐', '📍', '🌿', '🔴', '🔵', '🟢', '👪', '⚒', '🏷', '⛪', '⚓', '🌾'];
    const EFFECTS = [['filter', 'Filtrer (garder seulement)'], ['hl', 'Mettre en avant'], ['color', 'Colorer'], ['size', 'Grossir'], ['label', 'Étiqueter'], ['ghost', 'Les autres en fantôme']];
    const YESNO = [['yes', 'oui'], ['no', 'non']];
    const TEXT_OPS = [['is', 'est'], ['has', 'contient'], ['not', 'n’est pas']];
    const FGROUPS = [['who', 'Personne'], ['fam', 'Famille'], ['when', 'Dates'], ['where', 'Lieux'], ['docs', 'Sources et documents'], ['ctx', 'Contexte']];
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const SEASONS = [['spring', 'Printemps (mars à mai)'], ['summer', 'Été (juin à août)'], ['autumn', 'Automne (septembre à novembre)'], ['winter', 'Hiver (décembre à février)']];
    const SEASON_OF = m => (m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter');
    const WDAYS = [['1', 'lundi'], ['2', 'mardi'], ['3', 'mercredi'], ['4', 'jeudi'], ['5', 'vendredi'], ['6', 'samedi'], ['0', 'dimanche']];
    const CRISES = [['any', 'Une guerre, une épidémie, une famine ou une crise'], ['guerre', 'Une guerre'], ['épidémie', 'Une épidémie'], ['famine', 'Une famine ou une disette'], ['hiver', 'Un hiver terrible ou une catastrophe'], ['crise', 'Une autre crise']];
    const REL = [['2', 'Ancêtre direct'], ['3', 'Descendant'], ['4', 'Collatéral (oncle, cousin…)'], ['5', 'Allié (conjoint d’un parent)'], ['1', 'La personne de départ'], ['0', 'Sans lien connu']];
    const ROMAN = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'][n] || String(n);
    /** ce dont chaque critère a besoin : people (map_people), base (métier, vivant, étiquettes), une partie de map_traits, words (notes) */
    const NEED = {sex: ['people'], surname: [], gen: ['people'], branch: ['people'], sosa: ['people'], period: [], type: [], place: [], dep: [], source: ['people'], living: ['base'], occ: ['base'], label: ['base'],
        first: ['names'], anyname: ['names'], nat: ['names'], mpf: ['docs'], priv: ['docs'], cause: ['life'], sign: ['life'],
        nkids: ['life'], nunions: ['life'], samefirst: ['life'], twin: ['life'], deadyoung: ['life'], rel: ['kin'], deg: ['kin'],
        agedeath: ['life'], agemar: ['life'], agekid: ['life'], bcent: ['life'], bdec: ['life'], byear: ['life'], dyear: ['life'], month: ['events'], season: ['events'], wday: ['events'], created: ['stamps'], updated: ['stamps'],
        migr: ['life'], bdkm: ['life'], prec: ['events'], gone: ['events', 'place'], radius: [], alt: ['place'], pop: ['place'],
        nsrc: ['docs'], photo: ['docs'], media: ['docs'], notes: ['words'], mil: ['docs'], role: ['docs'], basket: ['docs'], inv: ['docs'], dna: ['docs'],
        crisis: ['ctx'], alive: ['ctx', 'life']};
    const DYN = new Set(['role', 'basket', 'inv', 'alive']); // leurs choix viennent des données
    /** [clé, nom, sorte de valeur (sel · text · free · range · date · place · radius), choix / propositions / unité, groupe] */
    const FIELDS = () => {
        const docs = part('docs'), ctx = part('ctx'), now = new Date().getFullYear();
        const decades = []; for (let y = 1500; y <= now; y += 10) decades.push([String(y), `${y}–${y + 9}`]);
        const cents = []; for (let c = 14; c <= 21; c++) cents.push([String(c), T('{r}e siècle ({a}–{b})', {r: ROMAN(c), a: (c - 1) * 100 + 1, b: c * 100})]);
        return [
            ['sex', 'Sexe', 'sel', [['2', 'Femme'], ['1', 'Homme'], ['0', 'Inconnu']], 'who'],
            ['surname', 'Nom de famille', 'text', 'nom', 'who'],
            ['first', 'Prénom', 'text', 'prenom', 'who'],
            ['anyname', 'Nom ou prénom contient', 'free', '', 'who'],
            ['living', 'Vivant ou décédé', 'sel', [['living', 'Vivant'], ['dead', 'Décédé']], 'who'],
            ['occ', 'Métier', 'text', 'metier', 'who'],
            ['label', 'Étiquette', 'text', 'etiquette', 'who'],
            ['nat', 'Nationalité', 'text', '', 'who'],
            ['mpf', '« Mort pour la France »', 'sel', YESNO, 'who'],
            ['cause', 'Cause du décès contient', 'free', '', 'who'],
            ['sign', 'Sait signer', 'sel', [['yes', 'A signé un acte'], ['no', 'N’a pas signé']], 'who'],
            ...(readOnly() ? [] : [['priv', 'Fiche confidentielle', 'sel', YESNO, 'who']]),
            ['gen', 'Génération', 'range', '', 'fam'],
            ['branch', 'Branche', 'sel', [...BRANCHES, ['n', 'Sans lien avec la personne de départ']], 'fam'],
            ['sosa', 'Ancêtre direct (Sosa)', 'sel', YESNO, 'fam'],
            ['rel', 'Ancêtre, descendant ou collatéral', 'sel', REL, 'fam'],
            ['deg', 'Degré de parenté avec la personne de départ', 'range', 'degrés', 'fam'],
            ['nkids', 'Nombre d’enfants', 'range', 'enfants', 'fam'],
            ['nunions', 'Nombre de mariages ou d’unions', 'range', 'unions', 'fam'],
            ['samefirst', 'Même prénom qu’un de ses parents', 'sel', YESNO, 'fam'],
            ['twin', 'Jumeau ou jumelle', 'sel', YESNO, 'fam'],
            ['deadyoung', 'Enfant mort avant 5 ans', 'sel', YESNO, 'fam'],
            ['period', 'Période (années)', 'range', '', 'when'],
            ['type', 'Sorte d’événement', 'sel', (S().bootstrap?.mapEventTags || []).map(t => [t.gedcom_tag, t.label]), 'when'],
            ['month', 'Mois de l’événement', 'sel', MONTHS.map((m, i) => [String(i + 1), m]), 'when'],
            ['season', 'Saison de l’événement', 'sel', SEASONS, 'when'],
            ['wday', 'Jour de la semaine de l’événement', 'sel', WDAYS, 'when'],
            ['byear', 'Année de naissance', 'range', '', 'when'],
            ['bdec', 'Décennie de naissance', 'sel', decades.reverse(), 'when'],
            ['bcent', 'Siècle de naissance', 'sel', cents.reverse(), 'when'],
            ['dyear', 'Année de décès', 'range', '', 'when'],
            ['agedeath', 'Âge au décès', 'range', 'ans', 'when'],
            ['agemar', 'Âge au premier mariage', 'range', 'ans', 'when'],
            ['agekid', 'Âge au premier enfant', 'range', 'ans', 'when'],
            ['created', 'Fiche ajoutée', 'date', '', 'when'],
            ['updated', 'Fiche modifiée', 'date', '', 'when'],
            ['place', 'Lieu', 'place', '', 'where'],
            ['radius', 'Dans un rayon autour d’un lieu', 'radius', 'km', 'where'],
            ['dep', 'Département ou pays', 'free', '', 'where'],
            ['prec', 'Lieu précis ou imprécis', 'sel', [['town', 'Commune connue (avec département ou région)'], ['vague', 'Lieu imprécis (sans département ni région)'], ['exact', 'Position exacte (adresse, point sur la carte)']], 'where'],
            ['migr', 'Né et mort au même lieu', 'sel', [['same', 'Même lieu'], ['moved', 'Pas le même lieu (a migré)']], 'where'],
            ['bdkm', 'Distance entre naissance et décès', 'range', 'km', 'where'],
            ['gone', 'Commune disparue, fusionnée ou renommée', 'sel', YESNO, 'where'],
            ['alt', 'Altitude du lieu', 'range', 'm', 'where'],
            ['pop', 'Habitants du lieu (aujourd’hui)', 'range', 'hab.', 'where'],
            ['source', 'A une source', 'sel', YESNO, 'docs'],
            ['nsrc', 'Nombre de sources de la fiche', 'range', 'sources', 'docs'],
            ['photo', 'A une photo', 'sel', YESNO, 'docs'],
            ['media', 'A un média (photo, document…)', 'sel', YESNO, 'docs'],
            ['notes', 'Une note contient le mot', 'free', '', 'docs'],
            ['mil', 'Dossier militaire', 'sel', YESNO, 'docs'],
            ['role', 'A un rôle dans un événement (témoin, parrain…)', 'sel', (docs?.roles?.length ? docs.roles.map(r => [r.l, r.l]) : [['Témoin', 'Témoin']]), 'docs'],
            ['basket', 'Dans un panier', 'sel', [['any', 'N’importe quel panier'], ...(docs?.baskets || []).map(b => [b.id, b.n || T('Panier sans nom')])], 'docs'],
            ['inv', 'Liée à une enquête', 'sel', [['any', 'N’importe quelle enquête'], ...(docs?.invs || []).map(b => [b.id, b.n || T('Enquête sans titre')])], 'docs'],
            ['dna', 'ADN', 'sel', [['any', 'Testé ou correspondance ADN'], ['kit', 'Testé (un kit ADN)'], ['match', 'Une correspondance ADN']], 'docs'],
            ['crisis', 'Pendant une guerre, une épidémie, une crise', 'sel', CRISES, 'ctx'],
            ['alive', 'Vivant pendant un événement historique', 'sel', (ctx?.world || []).map(w => [w.id, `${w.t} (${w.a === w.b ? w.a : `${w.a}–${w.b}`})`]), 'ctx'],
        ];
    };
    const needsOf = c => { const s = new Set(); (c.conds || []).forEach(x => (NEED[x.f] || []).forEach(n => s.add(n))); return s; };
    const needsPeople = c => needsOf(c).has('people');
    /** tout ce dont une option a besoin (attendu) */
    async function prep(c) {
        const need = needsOf(c), jobs = [];
        need.forEach(n => { if (n === 'people') jobs.push(ppl().then(r => { if (r) P = r; })); else if (n === 'base') jobs.push(loadTraits()); else if (n === 'words') (c.conds || []).forEach(x => { if (x.f === 'notes') jobs.push(loadWord(x.v)); }); else jobs.push(loadPart(n)); });
        await Promise.all(jobs);
    }
    /** la même chose sans attendre (les données redessinent la carte en arrivant) */
    const prepNow = c => { needsOf(c).forEach(n => { if (n === 'people') peopleNow(); else if (n === 'base') loadTraits(); else if (n === 'words') (c.conds || []).forEach(x => { if (x.f === 'notes') loadWord(x.v); }); else loadPart(n); }); };
    /** de… à… : vide = pas de limite (les nouveaux critères) */
    const between = x => { const n = v => (v === '' || v == null || !isF(Number(v)) ? null : Number(v)); let a = n(x.a), b = n(x.b); if (a != null && b != null && a > b) [a, b] = [b, a]; return v => v != null && isF(v) && (a == null || v >= a) && (b == null || v <= b); };
    const dnum = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? `${m[1]}${m[2]}${m[3]}` : ''; };
    const wdMemo = new Map();
    const wday = md => { if (wdMemo.has(md)) return wdMemo.get(md); const y = Math.floor(md / 10000), m = Math.floor(md / 100) % 100, d = md % 100; let w = -1; if (d) { const t = new Date(Date.UTC(2000, m - 1, d)); t.setUTCFullYear(y); w = t.getUTCDay(); } wdMemo.set(md, w); return w; };
    /** une condition → (point, fiche) → vrai / faux */
    function condFn(x) {
        const v = x.v, a = Number(x.a) || 0, b = Number(x.b) || 0, lo = a && b ? Math.min(a, b) : a || b, hi = a && b ? Math.max(a, b) : a || b;
        const text = (s) => { const t = fold(s), w = fold(v); if (!w) return true; return x.op === 'has' ? t.includes(w) : x.op === 'not' ? t !== w : t === w; };
        const yes = (ok) => (v === 'no' ? !ok : ok);
        const id = p => Number(p.person_id), inR = between(x);
        const L = () => part('life'), D = () => part('docs'), E = () => part('events'), PL = () => part('place'), K = () => part('kin'), C = () => part('ctx');
        switch (x.f) {
            case 'sex': return (p, r) => String(r?.g ?? 0) === String(v);
            case 'surname': return (p, r) => text(r?.ln || String(p.last_name || '').split(/\s+\/\s+/)[0]);
            case 'gen': return (p, r) => r?.gen != null && r.gen >= (lo || -99) && r.gen <= (hi || 999);
            case 'branch': return (p, r) => (v === 'n' ? !r?.side : v === 'f' ? r?.side === 1 : v === 'm' ? r?.side === 2 : r?.q === Number(String(v).slice(1)));
            case 'sosa': return (p, r) => yes((r?.sosa || 0) > 0);
            case 'period': return p => { const y = Number(p.year); return y > 0 && y >= (lo || -1e9) && y <= (hi || 1e9); };
            case 'type': return p => String(p.gedcom_tag) === String(v);
            case 'place': return p => Number(p.place_id) === Number(v?.id || v);
            case 'dep': return p => { const w = fold(v); return !w || fold(`${p.county || ''} ${p.state || ''} ${p.subdivision || ''} ${p.country || ''}`).includes(w); };
            case 'source': return p => yes(!!P?.src?.has(Number(p.id)) && p.gedcom_tag !== 'CENS');
            case 'living': return p => { const l = !!traits?.living.has(Number(p.person_id)); return v === 'living' ? l : !l; };
            case 'occ': return p => text(traits?.occ.get(Number(p.person_id)) || '');
            case 'label': return p => !!traits?.lab.get(fold(v))?.has(Number(p.person_id));
            // 👤 personne
            case 'first': { const w = fold(v); return p => { const f = part('names')?.fn.get(id(p)) || ''; if (!w) return true; const is = f === w || f.split(/[\s,-]+/).includes(w); return x.op === 'has' ? f.includes(w) : x.op === 'not' ? !is : is; }; }
            case 'anyname': { const w = fold(v); return (p, r) => !w || fold(`${part('names')?.fn.get(id(p)) || ''} ${r?.ln || p.last_name || ''}`).includes(w); }
            case 'nat': return p => text(part('names')?.nat.get(id(p)) || '');
            case 'mpf': return p => yes(!!D()?.mpf.has(id(p)));
            case 'priv': return p => yes(!!D()?.priv.has(id(p)));
            case 'cause': { const w = fold(v); return p => !!w && (L()?.cause.get(id(p)) || '').includes(w); }
            case 'sign': return p => { const s = L()?.sg.get(id(p)); return v === 'no' ? s === 0 : s === 1; };
            // 👪 famille
            case 'rel': return p => (v === '0' ? !!K() && !K().rel.has(id(p)) : K()?.rel.get(id(p)) === Number(v));
            case 'deg': return p => inR(K()?.deg.get(id(p)) ?? null);
            case 'nkids': return p => !!L() && inR(L().nk.get(id(p)) || 0);
            case 'nunions': return p => !!L() && inR(L().nu.get(id(p)) || 0);
            case 'samefirst': return p => yes(!!L()?.sf.has(id(p)));
            case 'twin': return p => yes(!!L()?.tw.has(id(p)));
            case 'deadyoung': return p => { const ad = L()?.ad.get(id(p)); return yes(ad != null && ad < 5); };
            // 📅 dates
            case 'month': return p => { const md = E()?.d.get(Number(p.id)); return !!md && Math.floor(md / 100) % 100 === Number(v); };
            case 'season': return p => { const md = E()?.d.get(Number(p.id)); return !!md && SEASON_OF(Math.floor(md / 100) % 100) === v; };
            case 'wday': return p => { const md = E()?.d.get(Number(p.id)); return !!md && wday(md) === Number(v); };
            case 'byear': return p => inR(L()?.by.get(id(p)) ?? null);
            case 'dyear': return p => inR(L()?.dy.get(id(p)) ?? null);
            case 'bdec': return p => { const y = L()?.by.get(id(p)); return y != null && Math.floor(y / 10) * 10 === Number(v); };
            case 'bcent': return p => { const y = L()?.by.get(id(p)); return y != null && Math.floor((y - 1) / 100) + 1 === Number(v); };
            case 'agedeath': return p => inR(L()?.ad.get(id(p)) ?? null);
            case 'agemar': return p => inR(L()?.am.get(id(p)) ?? null);
            case 'agekid': return p => inR(L()?.ak.get(id(p)) ?? null);
            case 'created': case 'updated': { const fa = dnum(x.a), fb = dnum(x.b), lo2 = fa && fb && fa > fb ? fb : fa, hi2 = fa && fb && fa > fb ? fa : fb, k = x.f === 'created' ? 'c' : 'u';
                return p => { const d = part('stamps')?.[k].get(id(p)); return !!d && (!lo2 || d >= Number(lo2)) && (!hi2 || d <= Number(hi2)); }; }
            // 📍 lieux
            case 'radius': { const la = Number(v?.lat), lo3 = Number(v?.lon), r = Math.max(0.1, Number(x.a) || 10); return p => isF(la) && isF(lo3) && isF(Number(p.latitude)) && km(la, lo3, Number(p.latitude), Number(p.longitude)) <= r; }
            case 'prec': return p => (v === 'exact' ? !!E()?.ex.has(Number(p.id)) : v === 'vague' ? vague(p) : !vague(p));
            case 'migr': return p => { const m = L()?.mg.get(id(p)); return v === 'same' ? m === 0 : m === 1; };
            case 'bdkm': return p => inR(L()?.km.get(id(p)) ?? null);
            case 'gone': return p => yes(!!PL()?.gone.has(Number(p.place_id)) || !!E()?.fp.has(Number(p.id)));
            case 'alt': return p => inR(PL()?.alt.get(Number(p.place_id)) ?? null);
            case 'pop': return p => inR(PL()?.pop.get(Number(p.place_id)) ?? null);
            // 📚 sources et documents
            case 'nsrc': return p => !!D() && inR(D().ns.get(id(p)) || 0);
            case 'photo': return p => yes(!!D()?.photo.has(id(p)));
            case 'media': return p => yes(!!D()?.media.has(id(p)));
            case 'notes': { const w = fold(v); return p => !!words.get(w)?.set?.has(id(p)); }
            case 'mil': return p => yes(!!D()?.mil.has(id(p)));
            case 'role': { const w = fold(v); return p => !!D()?.roles.find(r => r.k === w)?.set.has(id(p)); }
            case 'basket': case 'inv': { const k = x.f === 'basket' ? 'baskets' : 'invs'; return p => { const list = D()?.[k] || [], i = id(p); return v === 'any' ? list.some(b => b.set.has(i)) : !!list.find(b => b.id === String(v))?.set.has(i); }; }
            case 'dna': return p => { const d = D(), i = id(p); return !!d && (v === 'kit' ? d.kit.has(i) : v === 'match' ? d.match.has(i) : d.kit.has(i) || d.match.has(i)); };
            // ⚔ contexte (la liste « Le monde autour »)
            case 'crisis': return p => {
                const c = C(), y = Number(p.year); if (!c || !(y > 0)) return false;
                let code = null, where = null;
                return c.crises.some(k => {
                    if ((v !== 'any' && k.c !== v) || y < k.a || y > k.b) return false;
                    if (code === null) { code = c.dept.get(Number(p.place_id)) || ''; where = fold(`${p.state || ''} ${p.county || ''} ${p.subdivision || ''} ${p.name || ''}`); }
                    const fr = !!code || ['france', 'fr', ''].includes(fold(p.country));
                    return (k.fr && fr) || (code && k.codes.has(code)) || k.txt.some(t => t && where.includes(t));
                });
            };
            case 'alive': return p => { const w = C()?.world.find(e => e.id === String(v)), l = L(); if (!w || !l) return false; const by = l.by.get(id(p)), dy = l.dy.get(id(p));
                if (by == null && dy == null) return false; const from = by ?? dy - 100, to = dy ?? by + 100; return from <= w.b && to >= w.a; };
            default: return () => true;
        }
    }
    const compMemo = new Map();
    /** une option créée → un test sur un point (gardé jusqu'à ce que l'option ou les données changent) */
    function compile(c) {
        const key = JSON.stringify([c.join, c.conds]) + (P ? 1 : 0) + (traits ? traitsT : 0) + `|${partsV}|${wordsV}`, hit = compMemo.get(c.id);
        if (hit && hit.key === key) return hit.fn;
        const fns = (c.conds || []).map(condFn), or = c.join === 'or';
        const fn = fns.length ? (p => { const r = P?.by.get(Number(p.person_id)); return or ? fns.some(f => f(p, r)) : fns.every(f => f(p, r)); }) : (() => true);
        compMemo.set(c.id, {key, fn}); return fn;
    }
    const KIND = k => (FIELDS().find(f => f[0] === k) || [])[2];
    const condText = c => { const FS = FIELDS(); return (c.conds || []).map(x => { const F = FS.find(f => f[0] === x.f); if (!F) return '';
        const k = F[2], unit = ['range', 'radius'].includes(k) && F[3] ? ` ${T(F[3])}` : '';
        const v = k === 'place' ? (x.v?.title || '') : k === 'radius' ? `${x.a || 10}${unit} · ${x.v?.title || ''}` : k === 'sel' ? (DYN.has(x.f) && x.t ? String(x.t) : T((F[3].find(o => String(o[0]) === String(x.v)) || [, x.t || x.v])[1] || '')) : k === 'range' || k === 'date' ? `${x.a || '…'}–${x.b || '…'}${k === 'range' ? unit : ''}` : String(x.v || '');
        return `${T(F[1])} ${x.op === 'not' ? '≠' : x.op === 'has' ? '∋' : '='} ${v}`; }).filter(Boolean).join(c.join === 'or' ? ` ${T('OU')} ` : ` ${T('ET')} `); };

    /* ═════ ❔ lieux imprécis ═════ */
    const vague = p => !String(p.county || '').trim() && !String(p.state || '').trim() && !String(p.subdivision || '').trim();

    /* ═════ les filtres : appelés par renderMap (app-carte.js) après les filtres de Filtrer ▾ ═════ */
    let ghostSrc = null; // 👻 les points hors des années choisies : {key, pts}
    async function filterPoints(pts) {
        const o = opts(), cust = customs().filter(c => c.on && c.effect === 'filter' && (c.conds || []).length);
        const quarter = on('copBranch') && /^q[1-4]$/.test(o.copBranchV), gen = on('copGen'), src = on('copSourced'), hide = on('copVague') && o.copVagueV === 'hide';
        const closeId = on('copClose') ? Number(o.copClosePerson?.id) || 0 : 0;
        await ghostLoad();
        if (!quarter && !gen && !src && !hide && !closeId && !cust.length) return pts;
        if (quarter || gen || src) { const r = await ppl(); if (r) P = r; }
        await Promise.all(cust.map(prep));
        const close = closeId ? await closeSet(closeId) : null;
        const qn = quarter ? Number(o.copBranchV.slice(1)) : 0, ga = Math.min(Number(o.copGenA) || 1, Number(o.copGenB) || Number(o.copGenA) || 1), gb = Math.max(Number(o.copGenA) || 1, Number(o.copGenB) || Number(o.copGenA) || 1);
        const tests = cust.map(compile);
        return pts.filter(p => {
            const id = Number(p.person_id), r = P?.by.get(id);
            if (close && !close.has(id)) return false;
            if (quarter && r?.q !== qn) return false;
            if (gen && !(r?.gen != null && r.gen >= ga && r.gen <= gb)) return false;
            if (src && !(P?.src.has(Number(p.id)) && p.gedcom_tag !== 'CENS')) return false;
            if (hide && vague(p)) return false;
            for (const f of tests) if (!f(p)) return false;
            return true;
        });
    }
    ext.mapPointsFilter.push(filterPoints);
    /** 👻 avec un filtre d'années : les mêmes points sans les années (demande gardée), pour montrer ceux d'à côté en gris */
    async function ghostLoad() {
        const st = S(); if (!on('copGhost') || !(st.mapYearFrom || st.mapYearTo)) { ghostSrc = null; return; }
        const q = {tag: st.mapTag, limit: 20000, gender: st.mapGender || undefined, surname: st.mapSurname || undefined, surname_mode: st.mapSurnameMode || 'last_name', age_from: st.mapAgeFrom || undefined, age_to: st.mapAgeTo || undefined, location_mode: st.mapLocationMode === 'precise' ? 'precise' : 'city'};
        const key = JSON.stringify(q) + `|${st.mapYearFrom}|${st.mapYearTo}`; if (ghostSrc?.key === key) return;
        try {
            const r = await A().api('map', q), a = Number(st.mapYearFrom) || -1e9, b = Number(st.mapYearTo) || 1e9, kiosk = document.body.classList.contains('is-kiosk');
            ghostSrc = {key, pts: (r.points || []).filter(p => !(Number(p.is_private) && kiosk) && !(Number(p.year) >= Math.min(a, b) && Number(p.year) <= Math.max(a, b)))};
        } catch (e) { ghostSrc = null; }
    }

    /* ═════ la colonne de gauche ═════ */
    const seg = (key, items, cur) => (UI().segmented ? UI().segmented({cls: 'sm', items: items.map(([v, l]) => ({on: String(cur) === String(v), attrs: `data-cop-set="${key}" data-cop-v="${esc(v)}"`, html: esc(T(l))}))})
        : items.map(([v, l]) => `<button type="button" class="button small ${String(cur) === String(v) ? '' : 'secondary'}" data-cop-set="${key}" data-cop-v="${esc(v)}">${esc(T(l))}</button>`).join(''));
    const extLink = (url, label) => (UI().extLink ? UI().extLink(url, label) : `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`);
    function subHtml(k) {
        const o = opts(), st = S();
        if (k === 'copClose') {
            const pr = o.copClosePerson, name = pr?.id ? (pr.title ? esc(pr.title) : (A().personNameSlot?.(pr.id) || esc(T('Personne sans nom')))) : '';
            return `<div class="cav-sub cop-sub"><span class="cav-sub-l">${esc(T('Autour de'))}</span>${pr?.id ? `<span class="cop-chip">👤 ${name}<button type="button" data-cop-close-clear aria-label="${esc(T('Changer'))}">×</button></span>` : ''}
                <span class="cop-q-wrap"><span aria-hidden="true">🔍</span><input type="search" class="cop-q" data-cop-close-q autocomplete="off" placeholder="${esc(T('Nom, prénom… (2 lettres suffisent)'))}" aria-label="${esc(T('Une personne…'))}"></span>${pr?.id ? '' : `<small class="muted">${esc(T('Choisis la personne : la carte garde elle et sa famille proche.'))}</small>`}</div>`;
        }
        if (k === 'copBranch') return `<div class="cav-sub cop-sub"><label class="cop-l">${esc(T('Branche'))} <select data-cop-branch>${BRANCHES.map(([v, l]) => `<option value="${v}" ${o.copBranchV === v ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>${/^q/.test(o.copBranchV) && P && !P.root ? `<small class="muted">${esc(T('Choisis d’abord la personne de départ (Sosa 1).'))}</small>` : ''}</div>`;
        if (k === 'copSex') return `<div class="cav-sub cop-sub">${seg('copSexV', [['female', 'Femmes'], ['male', 'Hommes']], st.mapGender || o.copSexV)}</div>`;
        if (k === 'copSurname') return `<div class="cav-sub cop-sub"><span class="cop-q-wrap"><span aria-hidden="true">🔍</span><input type="search" class="cop-q" data-cop-surname autocomplete="off" value="${esc(st.mapSurname || '')}" placeholder="${esc(T('Nom'))}" aria-label="${esc(T('Nom de famille'))}"></span>${seg('copSurMode', [['last_name', 'Nom exact'], ['group', 'Avec ses variantes']], st.mapSurnameMode === 'group' ? 'group' : 'last_name')}</div>`;
        if (k === 'copGen') return `<div class="cav-sub cop-sub"><span class="cop-pair"><label>${esc(T('De G'))} <input type="number" min="0" max="60" data-cop-gen="copGenA" value="${esc(o.copGenA)}"></label><label>${esc(T('à G'))} <input type="number" min="0" max="60" data-cop-gen="copGenB" value="${esc(o.copGenB)}"></label></span>${P && !P.root ? `<small class="muted">${esc(T('Choisis d’abord la personne de départ (Sosa 1).'))}</small>` : ''}</div>`;
        if (k === 'copVague') return `<div class="cav-sub cop-sub">${seg('copVagueV', [['apart', 'À part'], ['hide', 'Cachés']], o.copVagueV)}</div>`;
        if (k === 'copDist') { const org = origin(); return `<div class="cav-sub cop-sub"><span class="cop-pair"><span class="cav-sub-l">${esc(T('Proche'))}</span><span data-cop-color="copDistNear"></span><span class="cav-sub-l">${esc(T('Loin'))}</span><span data-cop-color="copDistFar"></span></span><small class="muted">${esc(org ? T('Lieu d’origine : {p}', {p: String(org.name || '').split(',')[0]}) : T('chargement…'))}</small></div>`; }
        if (k === 'copGhost') return (st.mapYearFrom || st.mapYearTo || st.mapMode === 'timeline') ? '' : `<div class="cav-sub cop-sub"><small class="muted">${esc(T('Choisis des années dans Filtrer ▾, ou le mode Animation.'))}</small></div>`;
        if (k === 'copRivers') return `<div class="cav-sub cop-sub"><small class="muted">${esc(T(RIVERS.attr))}</small>${extLink(RIVERS.src, T('Source : cartes.gouv.fr'))}</div>`;
        if (k === 'copDeps') return `<div class="cav-sub cop-sub"><small class="muted">${esc(T(DEPS.attr))}</small>${extLink(DEPS.src, T('Licence Ouverte'))}</div>`;
        return '';
    }
    function entries() {
        const list = LIST.map(([k, g, ico, label, help, kind]) => ({k, ico, label: T(label), help: `${T(GROUPS[g], g === 'l' ? {ctx: 'texte'} : undefined)} · ${T(help)}`, on: kind === 'act' || kind === 'off' ? false : isOn(k), act: kind === 'act', unavail: kind === 'off', note: kind === 'off' ? T(RELIEF_NOTE) : '', badge: kind === 'off' ? T('pas disponible') : '', sub: () => subHtml(k)}));
        const ro = readOnly();
        customs().forEach(c => list.push({k: 'c:' + c.id, ico: c.icon || '⭐', label: c.name || T('Option sans nom'), help: `${T('Option créée')} · ${T((EFFECTS.find(e => e[0] === c.effect) || EFFECTS[0])[1])} · ${condText(c) || T('aucune condition')}`, on: !!c.on, sub: () => '',
            more: ro ? '' : `<button type="button" class="map-opt-more" data-cop-more="${esc(c.id)}" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions'))}">⋯</button>`}));
        return list;
    }
    const footerHtml = () => (readOnly() ? '' : `<button type="button" class="button small secondary map-opt-create" data-cop-create>＋ ${esc(T('Créer une option'))}</button>`);
    const owns = k => /^cop[A-Z]/.test(String(k)) || String(k).startsWith('c:');

    /** un clic sur une entrée (app-carte.js le passe ici pour les clés de ce fichier) */
    async function click(k) {
        const st = S();
        if (k === 'copRelief') { toast(T(RELIEF_NOTE)); return; }
        if (k === 'copCopy') { copyMenu(); return; }
        if (k === 'copFull') { fullScreen(); return; }
        if (k.startsWith('c:')) {
            const list = customs(), c = list.find(x => 'c:' + x.id === k); if (!c) return;
            c.on = !c.on; setCustoms(list); if (c.effect === 'filter') reload(); else { reside(); needData(); redraw(); }
            return;
        }
        const was = isOn(k);
        if (k === 'copSex') { st.mapGender = was ? '' : (opts().copSexV || 'female'); reload(); return; }
        if (k === 'copSurname') { setOpts({copSurname: !was}); if (was && st.mapSurname) { st.mapSurname = ''; reload(); } else reside(); if (!was) setTimeout(() => document.querySelector('[data-cop-surname]')?.focus(), 30); return; }
        if (k === 'copBranch') { const v = opts().copBranchV; setOpts({copBranch: !was}); if (SIDE[v]) setLin({side: was ? '' : SIDE[v]}); reload(); return; }
        setOpts({[k]: !was});
        const kind = BY.get(k)?.[5];
        if (kind === 'data') reload(); else { reside(); needData(); redraw(); }
        if (k === 'copClose' && !was) setTimeout(() => document.querySelector('[data-cop-close-q]')?.focus(), 30);
    }
    /** les données dont les options allumées ont besoin (elles redessinent la carte en arrivant) */
    function needData() {
        if (['copDist', 'copGenNum', 'copPcLines', 'copMarLines', 'copSize'].some(on) || customs().some(c => c.on && c.effect !== 'filter' && needsPeople(c))) peopleNow();
        if (on('copPcLines') || on('copMarLines')) loadLinks();
        customs().forEach(c => { if (c.on) prepNow(c); });
    }
    function bindSide(box) {
        const P_ = window.LCNDA_PICKER;
        box.querySelectorAll('[data-cop-set]').forEach(b => b.addEventListener('click', e => {
            e.preventDefault(); e.stopPropagation(); const k = b.dataset.copSet, v = b.dataset.copV, st = S();
            if (k === 'copSexV') { setOpts({copSexV: v}); st.mapGender = v; reload(); return; }
            if (k === 'copSurMode') { st.mapSurnameMode = v; if (st.mapSurname) reload(); else reside(); return; }
            setOpts({[k]: v}); reload();
        }));
        box.querySelector('[data-cop-branch]')?.addEventListener('change', e => {
            const v = e.target.value, before = opts().copBranchV; setOpts({copBranchV: v});
            if (SIDE[before] && lin().side === SIDE[before]) setLin({side: ''});
            if (SIDE[v]) setLin({side: SIDE[v]});
            reload();
        });
        box.querySelectorAll('[data-cop-gen]').forEach(inp => inp.addEventListener('change', () => { const n = Math.max(0, Math.min(60, Math.round(Number(inp.value) || 0))); setOpts({[inp.dataset.copGen]: n}); reload(); }));
        // 👪 la personne : la liste standard sous la barre de texte (pickerSuggest), jamais une liste faite à la main
        const q = box.querySelector('[data-cop-close-q]');
        if (q && P_?.pickerSuggest) {
            const sg = P_.pickerSuggest(q, {ask: () => ({kind: 'person', q: q.value.trim(), min: 2}), onPick: it => {
                const before = opts().copClosePerson; setOpts({copClosePerson: {id: Number(it.id), title: String(it.title || '')}}); reload();
                undoToast(T('Autour de {p}', {p: String(it.title || '')}), {undo: () => { setOpts({copClosePerson: before || null}); reload(); }});
            }});
            q.addEventListener('input', () => sg.refresh());
        }
        box.querySelector('[data-cop-close-clear]')?.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); setOpts({copClosePerson: null}); reload(); });
        // 🔤 un nom : les noms de la base (la liste standard, propositions « nom »)
        const sn = box.querySelector('[data-cop-surname]');
        if (sn) {
            const apply = v => { const st = S(); st.mapSurname = String(v || '').trim(); reload(); };
            if (P_?.pickerSuggest) { const sg = P_.pickerSuggest(sn, {ask: () => ({kind: 'value', q: sn.value.trim(), min: 1}), fetch: ask => A().api('tout_chercher_suggest', {k: 'nom', q: ask.q}), onPick: it => { sn.value = it.title; apply(it.title); }}); sn.addEventListener('input', () => sg.refresh()); }
            sn.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); apply(sn.value); } });
            sn.addEventListener('change', () => { if (sn.value.trim() !== (S().mapSurname || '')) apply(sn.value); });
        }
        box.querySelectorAll('[data-cop-color]').forEach(slot => {
            const k = slot.dataset.copColor, U = UI(); if (!U.colorField || slot.firstChild) return; // les couleurs : seulement par le champ commun
            const cf = U.colorField({value: hex(opts()[k], DEF[k]), compact: true}); slot.appendChild(cf);
            cf.input.addEventListener('change', () => { const v = hex(cf.value, DEF[k]), before = opts()[k]; if (v === before) return; setOpts({[k]: v}); redraw(); undoToast(T('Couleur changée'), {undo: () => { setOpts({[k]: before}); reside(); redraw(); }}); });
        });
        box.querySelectorAll('[data-cop-more]').forEach(b => {
            const menu = () => moreMenu(b, b.dataset.copMore);
            b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); menu(); });
            b.closest('.cop-row')?.addEventListener('contextmenu', e => { e.preventDefault(); if (UI().contextMenu) UI().contextMenu(e, moreItems(b.dataset.copMore)); else menu(); });
        });
        box.querySelector('[data-cop-create]')?.addEventListener('click', e => { e.preventDefault(); openBuilder(null); });
        needData();
    }

    /* ── ⋯ d'une option créée : ✎ Modifier · ⧉ Dupliquer · 🗑 Supprimer (↶ Annuler, jamais de question avant) ── */
    function moreItems(id) {
        return [{key: 'edit', icon: '✎', label: T('Modifier'), run: () => openBuilder(id)}, {key: 'dup', icon: '⧉', label: T('Dupliquer'), run: () => duplicate(id)}, {key: 'del', icon: '🗑', label: T('Supprimer'), danger: true, run: () => remove(id)}];
    }
    const moreMenu = (btn, id) => UI().menuAt?.(btn, moreItems(id), {id: 'carte:option-creee', title: customs().find(c => c.id === id)?.name || ''});
    const after = c => { if (c?.effect === 'filter' && c.on) reload(); else { reside(); redraw(); } };
    /** ↶ : ce geste seulement ; les options cochées, créées ou changées depuis restent comme elles sont */
    const backTo = (from, to) => setCustoms(UI().undoOnly ? UI().undoOnly(customs(), from, to) : to);
    function remove(id) {
        const before = customs(), c = before.find(x => x.id === id); if (!c) return;
        setCustoms(before.filter(x => x.id !== id)); const done = customs(); after(c);
        undoToast(T('Option « {x} » supprimée', {x: c.name}), {undo: () => { backTo(done, before); after(c); }});
    }
    function duplicate(id) {
        const before = customs(), c = before.find(x => x.id === id); if (!c) return;
        const copy = {...JSON.parse(JSON.stringify(c)), id: newId(), name: T('{x} (copie)', {x: c.name}), on: false};
        const list = [...before]; list.splice(list.indexOf(c) + 1, 0, copy); setCustoms(list); const done = customs(); reside();
        undoToast(T('Option « {x} » dupliquée', {x: c.name}), {undo: () => { backTo(done, before); reside(); }});
    }
    const newId = () => 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

    /* ── la fenêtre « ＋ Créer une option » ── */
    function openBuilder(id) {
        if (readOnly()) return;
        const list = customs(), cur = id ? list.find(c => c.id === id) : null;
        const d = cur ? JSON.parse(JSON.stringify(cur)) : {id: newId(), name: '', icon: '⭐', join: 'and', conds: [{f: 'sex', op: 'is', v: '2'}], effect: 'hl', color: '#d9480f', on: true};
        const dialog = document.createElement('dialog'); dialog.className = 'modal cop-dialog';
        const fieldSel = (x, i, FS) => `<select data-cf="f" data-i="${i}" aria-label="${esc(T('Sur quoi'))}">${FGROUPS.map(([g, gl]) => `<optgroup label="${esc(T(gl))}">${FS.filter(f => f[4] === g).map(([k, l]) => `<option value="${k}" ${x.f === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</optgroup>`).join('')}</select>`;
        const unitHtml = F => (F[3] ? `<small class="cop-unit">${esc(T(F[3]))}</small>` : '');
        const valHtml = (x, i, FS) => {
            const F = FS.find(f => f[0] === x.f) || FS[0];
            if (F[2] === 'sel' && DYN.has(F[0]) && !F[3].length) return `<small class="muted cop-wait">${esc(T('chargement…'))}</small>`;
            if (F[2] === 'sel') return `<select data-cf="v" data-i="${i}" aria-label="${esc(T('Valeur'))}">${F[3].map(([v, l]) => `<option value="${esc(v)}" ${String(x.v) === String(v) ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`;
            if (F[2] === 'range') return `<span class="cop-pair"><input type="number" data-cf="a" data-i="${i}" value="${esc(x.a ?? '')}" placeholder="${esc(T('de'))}" aria-label="${esc(T('de'))}"><input type="number" data-cf="b" data-i="${i}" value="${esc(x.b ?? '')}" placeholder="${esc(T('à'))}" aria-label="${esc(T('à'))}">${unitHtml(F)}</span>`;
            if (F[2] === 'date') return `<span class="cop-pair"><label class="cop-mini">${esc(T('du'))} <input type="date" data-cf="a" data-i="${i}" value="${esc(x.a ?? '')}"></label><label class="cop-mini">${esc(T('au'))} <input type="date" data-cf="b" data-i="${i}" value="${esc(x.b ?? '')}"></label></span>`;
            if (F[2] === 'radius') return `<span class="cop-radius"><span class="cop-pair"><input type="number" min="0.1" step="any" data-cf="a" data-i="${i}" value="${esc(x.a ?? 10)}" aria-label="${esc(T('Rayon en km'))}">${unitHtml(F)}<small>${esc(T('autour de'))}</small></span><span class="cop-q-wrap"><span aria-hidden="true">📍</span><input type="search" data-cf="rplace" data-i="${i}" autocomplete="off" value="${esc(x.v?.title || '')}" placeholder="${esc(T('Lieu…'))}" aria-label="${esc(T('Lieu'))}"></span></span>`;
            if (F[2] === 'place') return `<span class="cop-q-wrap"><span aria-hidden="true">📍</span><input type="search" data-cf="place" data-i="${i}" autocomplete="off" value="${esc(x.v?.title || '')}" placeholder="${esc(T('Lieu…'))}" aria-label="${esc(T('Lieu'))}"></span>`;
            return `<span class="cop-text">${F[2] === 'free' ? '' : `<select data-cf="op" data-i="${i}" aria-label="${esc(T('Comment'))}">${TEXT_OPS.map(([v, l]) => `<option value="${v}" ${x.op === v ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`}<input type="search" data-cf="v" data-i="${i}" data-sg="${esc(F[3] || '')}" autocomplete="off" value="${esc(typeof x.v === 'string' ? x.v : '')}" placeholder="${esc(F[0] === 'anyname' || F[0] === 'notes' || F[0] === 'cause' ? T('un mot (sans accents ni majuscules)') : '')}" aria-label="${esc(T('Valeur'))}"></span>`;
        };
        const draw = () => {
            const FS = FIELDS();
            dialog.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(T('CARTE · OPTIONS'))}</span><h2>${esc(cur ? T('Modifier l’option') : T('Créer une option'))}</h2><p>${esc(T('Des conditions sur les personnes et les événements, puis ce que la carte en fait.'))}</p></div><button class="icon-button" type="button" data-close aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="cop-form">
                    <div class="cop-line"><label class="cop-name">${esc(T('Nom'))} <input type="text" data-cn maxlength="60" value="${esc(d.name)}" placeholder="${esc(T('ex. : Les meuniers du Limousin'))}"></label>
                        <label>${esc(T('Icône'))} <select data-ci>${ICONS.map(ic => `<option ${d.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}</select></label></div>
                    <div class="cop-line"><span class="cav-sub-l">${esc(T('Garder les points où'))}</span>${seg('join', [['and', 'toutes les conditions (ET)'], ['or', 'au moins une (OU)']], d.join)}</div>
                    <ol class="cop-conds">${d.conds.map((x, i) => `<li class="cop-cond">${i ? `<b class="cop-join">${esc(T(d.join === 'or' ? 'OU' : 'ET'))}</b>` : ''}${fieldSel(x, i, FS)}${valHtml(x, i, FS)}<button type="button" class="icon-button" data-crm="${i}" title="${esc(T('Retirer'))}" aria-label="${esc(T('Retirer'))}">✕</button></li>`).join('')}</ol>
                    <div class="cop-line cop-add"><button type="button" class="button small secondary" data-cadd>＋ ${esc(T('Ajouter une condition'))}</button>
                        <span class="cop-q-wrap cop-find"><span aria-hidden="true">🔍</span><input type="search" data-cfind autocomplete="off" placeholder="${esc(T('Chercher un critère : âge, prénom, guerre…'))}" aria-label="${esc(T('Chercher un critère'))}"></span></div>
                    <div class="cop-found" data-cfound hidden></div>
                    <div class="cop-line"><span class="cav-sub-l">${esc(T('Effet sur la carte'))}</span>${seg('effect', EFFECTS, d.effect)}</div>
                    <div class="cop-line" ${['color', 'hl', 'label'].includes(d.effect) ? '' : 'hidden'}><span class="cav-sub-l">${esc(T('Couleur'))}</span><span data-ccolor></span></div>
                    <p class="ui-hint" data-ccount>${esc(T('chargement…'))}</p>
                </div>
                <div class="modal-actions">${cur ? `<button class="button secondary danger" type="button" data-cdel>${esc(T('Supprimer'))}</button>` : ''}<span class="spacer"></span><button class="button secondary" type="button" data-close>${esc(T('Annuler'))}</button><button class="button" type="button" data-csave>${esc(T('Enregistrer'))}</button></div>`;
            bind();
        };
        const sync = () => {
            d.name = dialog.querySelector('[data-cn]')?.value.trim() ?? d.name; d.icon = dialog.querySelector('[data-ci]')?.value || d.icon;
            dialog.querySelectorAll('[data-cf]').forEach(el => { const i = Number(el.dataset.i), k = el.dataset.cf; if (!d.conds[i] || k === 'f' || k === 'place' || k === 'rplace') return; d.conds[i][k] = el.value; if (k === 'v' && el.tagName === 'SELECT' && DYN.has(d.conds[i].f)) d.conds[i].t = el.selectedOptions[0]?.textContent || ''; });
        };
        const setField = (i, f) => { const F = FIELDS().find(x => x[0] === f); d.conds[i] = {f, op: 'is', v: F?.[2] === 'sel' ? String(F[3][0]?.[0] ?? '') : '', ...(F?.[2] === 'radius' ? {a: '10'} : {})}; if (F?.[2] === 'sel' && DYN.has(f)) d.conds[i].t = T(F[3][0]?.[1] || ''); };
        const addField = f => { sync(); d.conds.push({}); setField(d.conds.length - 1, f); draw(); count(); fetchFor(); dialog.querySelector('.cop-cond:last-child [data-cf="v"], .cop-cond:last-child [data-cf="a"], .cop-cond:last-child [data-cf="place"], .cop-cond:last-child [data-cf="rplace"]')?.focus(); };
        /** les critères dont les choix viennent des données (rôles, paniers, enquêtes, grands événements) : la fenêtre se redessine quand elles arrivent */
        const fetchFor = () => { const miss = d.conds.filter(x => DYN.has(x.f)).flatMap(x => NEED[x.f]).filter(n => !part(n)); if (!miss.length) return;
            Promise.all([...new Set(miss)].map(loadPart)).then(() => { if (!dialog.isConnected) return; sync(); d.conds.forEach((x, i) => { if (DYN.has(x.f) && !x.v) setField(i, x.f); }); draw(); count(); }); };
        let countT = 0;
        const count = () => { clearTimeout(countT); countT = setTimeout(async () => {
            const el = dialog.querySelector('[data-ccount]'); if (!el) return;
            const c = {...d, id: '__test'}; compMemo.delete('__test');
            await prep(c);
            compMemo.delete('__test'); const f = compile(c), pts = S().mapPoints || [];
            let n = 0; for (const p of pts) if (f(p)) n++;
            if (el.isConnected) el.textContent = T('{n} sur {t} sur la carte en ce moment', {n: pl(n, 'événement'), t: nf(pts.length)});
        }, 150); };
        const bind = () => {
            dialog.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
            dialog.querySelectorAll('[data-cop-set]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); sync(); d[b.dataset.copSet] = b.dataset.copV; draw(); count(); }));
            dialog.querySelectorAll('[data-cf="f"]').forEach(s => s.addEventListener('change', () => { sync(); setField(Number(s.dataset.i), s.value); draw(); count(); fetchFor(); }));
            dialog.querySelectorAll('[data-cf]:not([data-cf="f"]):not([data-cf="place"]):not([data-cf="rplace"])').forEach(el => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { sync(); count(); }));
            dialog.querySelectorAll('[data-crm]').forEach(b => b.addEventListener('click', () => { sync(); d.conds.splice(Number(b.dataset.crm), 1); draw(); count(); }));
            dialog.querySelector('[data-cadd]')?.addEventListener('click', () => { sync(); d.conds.push({f: 'surname', op: 'is', v: ''}); draw(); count(); dialog.querySelector('.cop-cond:last-child [data-cf="v"]')?.focus(); });
            dialog.querySelector('[data-cn]')?.addEventListener('input', sync);
            dialog.querySelector('[data-ci]')?.addEventListener('change', sync);
            const PK = window.LCNDA_PICKER;
            if (PK?.pickerSuggest) {
                dialog.querySelectorAll('[data-cf="place"]').forEach(inp => { const i = Number(inp.dataset.i); const sg = PK.pickerSuggest(inp, {ask: () => ({kind: 'place', q: inp.value.trim(), min: 2}), onPick: it => { if (it.free || !Number(it.id)) return; d.conds[i].v = {id: Number(it.id), title: String(it.name || it.title || '')}; inp.value = d.conds[i].v.title; count(); }}); inp.addEventListener('input', () => sg.refresh()); });
                dialog.querySelectorAll('[data-cf="rplace"]').forEach(inp => { const i = Number(inp.dataset.i); const sg = PK.pickerSuggest(inp, {ask: () => ({kind: 'place', q: inp.value.trim(), min: 2}), onPick: it => { if (!isF(Number(it.lat)) || !isF(Number(it.lon))) { toast(T('Ce lieu n’a pas de position : choisis-en un autre.'), 'error'); return; } d.conds[i].v = {id: Number(it.id) || 0, title: String(it.name || it.title || ''), lat: Number(it.lat), lon: Number(it.lon)}; inp.value = d.conds[i].v.title; count(); }}); inp.addEventListener('input', () => sg.refresh()); });
                dialog.querySelectorAll('[data-cf="v"][data-sg]').forEach(inp => { const k = inp.dataset.sg; if (!k) return; const sg = PK.pickerSuggest(inp, {ask: () => ({kind: 'value', q: inp.value.trim(), min: 1}), fetch: ask => A().api('tout_chercher_suggest', {k, q: ask.q}), onPick: it => { inp.value = it.title; sync(); count(); }}); inp.addEventListener('input', () => sg.refresh()); });
            }
            const fq = dialog.querySelector('[data-cfind]'), found = dialog.querySelector('[data-cfound]');
            const finds = () => { const w = fold(fq.value); if (!w) return []; return FIELDS().filter(f => fold(`${T(f[1])} ${f[1]} ${T((FGROUPS.find(g => g[0] === f[4]) || [, ''])[1])}`).includes(w)).slice(0, 10); };
            const showFound = () => { const list = finds(); found.hidden = !list.length; found.innerHTML = list.map(f => `<button type="button" class="button small secondary" data-cpick="${f[0]}">＋ ${esc(T(f[1]))} <small>${esc(T((FGROUPS.find(g => g[0] === f[4]) || [, ''])[1]))}</small></button>`).join('');
                found.querySelectorAll('[data-cpick]').forEach(b => b.addEventListener('click', () => addField(b.dataset.cpick))); };
            fq?.addEventListener('input', showFound);
            fq?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const f = finds()[0]; if (f) addField(f[0]); } });
            const slot = dialog.querySelector('[data-ccolor]');
            if (slot && UI().colorField) { const cf = UI().colorField({value: hex(d.color, '#d9480f'), compact: true}); slot.appendChild(cf); cf.input.addEventListener('change', () => { d.color = hex(cf.value, '#d9480f'); }); }
            dialog.querySelector('[data-cdel]')?.addEventListener('click', () => { close(); remove(d.id); });
            dialog.querySelector('[data-csave]')?.addEventListener('click', save);
        };
        const close = () => { dialog.close(); dialog.remove(); };
        const save = () => {
            sync();
            if (!d.name) { const inp = dialog.querySelector('[data-cn]'); inp?.focus(); inp?.classList.add('is-error'); toast(T('Donne un nom à l’option.'), 'error'); return; }
            d.conds = d.conds.filter(x => { const k = KIND(x.f); return x.f === 'place' ? !!x.v?.id : k === 'radius' ? isF(Number(x.v?.lat)) : ['gen', 'period'].includes(x.f) ? (x.a || x.b) : k === 'range' || k === 'date' ? String(x.a ?? '') !== '' || String(x.b ?? '') !== '' : String(x.v ?? '').trim() !== ''; });
            const before = customs(), next = [...before], i = next.findIndex(c => c.id === d.id);
            if (i >= 0) next[i] = d; else next.push(d);
            setCustoms(next); const done = customs(); compMemo.delete(d.id); close(); needData(); after(d);
            undoToast(T(i >= 0 ? 'Option « {x} » modifiée' : 'Option « {x} » créée', {x: d.name}), {undo: () => { backTo(done, before); after(d); }, redo: () => { backTo(before, done); after(d); }});
        };
        dialog.addEventListener('cancel', e => { if (e.target !== dialog) return; e.preventDefault(); close(); });
        document.body.append(dialog); draw(); dialog.showModal(); count(); fetchFor();
        dialog.querySelector('[data-cn]')?.focus();
    }

    /* ═════ 📋 copier la vue · ⛶ plein écran ═════ */
    const VIEW_KEYS = ['mapTag', 'mapDisplay', 'mapMode', 'mapZoom', 'mapYearFrom', 'mapYearTo', 'mapGender', 'mapSurname', 'mapSurnameMode', 'mapAgeFrom', 'mapAgeTo', 'mapTimelineYear', 'mapLocationMode'];
    const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const unb64 = s => decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/'))));
    function viewCode() {
        const st = S(), v = {v: 1, c: [Number(st.mapCenter?.lat?.toFixed?.(5)), Number(st.mapCenter?.lon?.toFixed?.(5))], s: {}, l: lin(), o: raw(), x: customs().filter(c => c.on)};
        VIEW_KEYS.forEach(k => { if (st[k] !== undefined && st[k] !== '') v.s[k] = st[k]; });
        return b64(JSON.stringify(v));
    }
    const viewUrl = () => `${location.origin}${location.pathname}?carte-vue=${viewCode()}#carte`;
    function applyView(code) {
        let v; try { v = JSON.parse(unb64(code)); } catch (_) { return false; }
        if (!v || v.v !== 1) return false;
        const st = S();
        const said = k => (['string', 'number'].includes(typeof v.s?.[k]) ? v.s[k] : null);
        VIEW_KEYS.forEach(k => { st[k] = said(k) ?? (k === 'mapZoom' ? st.mapZoom : k === 'mapSurnameMode' ? 'last_name' : k === 'mapLocationMode' ? 'city' : k === 'mapTag' ? 'all' : k === 'mapDisplay' ? 'markers' : k === 'mapMode' ? 'standard' : ''); });
        if (Array.isArray(v.c) && isF(v.c[0]) && isF(v.c[1])) st.mapCenter = {lat: v.c[0], lon: v.c[1]};
        if (v.l && typeof v.l === 'object') lsSet(LIN_KEY, v.l);
        if (v.o && typeof v.o === 'object') lsSet(OPT_KEY, v.o);
        if (Array.isArray(v.x)) { const mine = customs(), ids = new Set(v.x.map(c => c?.id)); mine.forEach(c => { c.on = ids.has(c.id); }); v.x.forEach(c => { if (c?.id && !mine.some(m => m.id === c.id)) mine.push({...c, on: true}); }); setCustoms(mine); }
        st.mapTab = 'types'; st.mapKeepCenter = true;
        A().persistUiState?.();
        if (st.module === 'carte') { A().renderSidebar?.(); PARTS().renderMap?.(); } else A().setModule?.('carte');
        return true;
    }
    async function copyView() {
        const url = viewUrl();
        try { await navigator.clipboard.writeText(url); toast(T('✓ Lien de la vue copié : colle-le pour rouvrir la carte telle quelle.')); }
        catch (_) { await A().askText?.({title: T('Copier la vue'), message: T('Copie ce lien (⌘C) :'), value: url, okLabel: T('Fermer')}); }
        return url;
    }
    async function openCopied() {
        const t = await A().askText?.({title: T('Ouvrir une vue copiée'), message: T('Colle le lien (ou le code) d’une vue copiée :'), placeholder: '…?carte-vue=…', okLabel: T('Ouvrir')});
        if (!t) return;
        const m = /carte-vue=([\w-]+)/.exec(t), code = m ? m[1] : String(t).trim();
        if (!applyView(code)) toast(T('Ce lien ne contient pas de vue de carte.'), 'error');
    }
    function copyMenu() {
        const btn = document.querySelector('[data-map-opt="copCopy"]');
        const items = [{key: 'copy', icon: '📋', label: T('Copier le lien de cette vue'), run: copyView}, {key: 'open', icon: '📥', label: T('Ouvrir une vue copiée…'), run: openCopied}];
        if (UI().menuAt && btn) UI().menuAt(btn, items, {id: 'carte:vue', title: T('Copier la vue'), reorder: false}); else copyView();
    }
    function fullScreen() {
        const b = document.getElementById('map-full'); if (b) { b.click(); return; }
        const el = document.querySelector('.map-layout'); if (!el) return;
        if (document.fullscreenElement) document.exitFullscreen?.(); else { const r = el.requestFullscreen?.(); if (r?.catch) r.catch(() => el.classList.toggle('is-full')); else if (!r) el.classList.toggle('is-full'); }
    }
    // une adresse « ?carte-vue=… » : la vue s'ouvre une fois l'app prête, puis l'adresse redevient « #carte »
    (function openFromUrl() {
        let code = ''; try { code = new URLSearchParams(location.search).get('carte-vue') || ''; } catch (_) {}
        if (!code) return;
        const t0 = Date.now();
        const tick = () => {
            if (!(A().state?.bootstrap && PARTS().renderMap && CA())) { if (Date.now() - t0 < 30000) setTimeout(tick, 150); return; }
            const ok = applyView(code);
            try { const u = new URL(location.href); u.searchParams.delete('carte-vue'); history.replaceState(null, '', u.pathname + u.search + (u.hash || '#carte')); } catch (_) {}
            if (!ok) toast(T('Ce lien ne contient pas de vue de carte.'), 'error');
        };
        tick();
    })();

    /* ═════ le dessin ═════ */
    let F = null; // {stage, left, top, z, width, height}
    const nx = lo => A().lngToX(lo, 0), ny = la => A().latToY(la, 0);
    const sx = x => x * 2 ** F.z - F.left, sy = y => y * 2 ** F.z - F.top;
    const kc = k => (KC()?.color ? KC().color(k) : {births: '#2b8a3e', marriages: '#c2255c'}[k] || '#0066cc');
    function hexRgb(c) { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim()); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [0, 102, 204]; }
    const mix = (c, d, t) => { const a = hexRgb(c), b = hexRgb(d); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const coordOf = p => { const st = S(), pr = (st.mapLocationMode === 'precise' || st.mapLocationMode === 'combined') && p.precise_lat != null && p.precise_lon != null; const la = Number(pr ? p.precise_lat : p.latitude), lo = Number(pr ? p.precise_lon : p.longitude); return isF(la) && isF(lo) && !(Math.abs(la) < 1e-6 && Math.abs(lo) < 1e-6) && Math.abs(la) <= 85 ? [la, lo] : null; };
    const rad = d => d * Math.PI / 180;
    const km = (a, b, c, d) => { const x = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); };
    function origin() {
        const o = CA()?.opts?.().origin; if (o && isF(Number(o.lat)) && isF(Number(o.lon))) return {name: o.title || o.name || '', lat: Number(o.lat), lon: Number(o.lon)};
        const p = peopleNow(); return p?.origin ? {name: p.origin.name, lat: Number(p.origin.lat), lon: Number(p.origin.lon)} : null;
    }
    const BANDS = [10, 25, 50, 100, 250];
    const bandOf = d => { let i = 0; while (i < BANDS.length && d >= BANDS[i]) i++; return i; };
    const bandColor = i => mix(hex(opts().copDistNear, DEF.copDistNear), hex(opts().copDistFar, DEF.copDistFar), i / BANDS.length);

    /* ── 👻 fantômes : au zoom 0, une fois par liste ── */
    let ghostMemo = {src: null, k: '', v: []};
    function ghosts() {
        if (!on('copGhost')) return [];
        const st = S(); let src, k;
        if (st.mapMode === 'timeline' && Number(st.mapTimelineYear)) { const y = Number(st.mapTimelineYear); src = st.mapPoints || []; k = `t${y}`; if (ghostMemo.src === src && ghostMemo.k === k) return ghostMemo.v; ghostMemo = {src, k, v: proj(src.filter(p => !(Number(p.year) > 0 && Number(p.year) <= y)))}; return ghostMemo.v; }
        src = ghostSrc?.pts; if (!src) return [];
        k = ghostSrc.key; if (ghostMemo.src === src && ghostMemo.k === k) return ghostMemo.v;
        ghostMemo = {src, k, v: proj(src)}; return ghostMemo.v;
    }
    const proj = list => { const out = []; for (const p of list) { const c = coordOf(p); if (c) out.push(nx(c[1]), ny(c[0])); } return out; };

    /* ── 👶 💍 traits : les segments au zoom 0, une fois par données ── */
    let lineMemo = {k: '', pts: null, P: null, v: null};
    function segments() {
        if (!links || !P) return null;
        const st = S(), pts = st.mapPoints || [], k = `${on('copPcLines') ? 1 : 0}${on('copMarLines') ? 1 : 0}|${links.pc.length}`;
        if (lineMemo.k === k && lineMemo.pts === pts && lineMemo.P === P) return lineMemo.v;
        const ids = new Set(); for (const p of pts) ids.add(Number(p.person_id));
        const at = id => { const r = P.by.get(id); return r?.b && r.b[1] != null ? r.b : null; };
        const build = (arr, max) => { const out = []; for (let i = 0; i < arr.length && out.length < max * 4; i += 2) { const a = arr[i], b = arr[i + 1]; if (!ids.has(a) && !ids.has(b)) continue; const pa = at(a), pb = at(b); if (!pa || !pb || (pa[1] === pb[1] && pa[2] === pb[2])) continue; out.push(nx(pa[2]), ny(pa[1]), nx(pb[2]), ny(pb[1])); } return out; };
        const v = {pc: on('copPcLines') ? build(links.pc, 5000) : [], mm: on('copMarLines') ? build(links.mm, 3000) : []};
        lineMemo = {k, pts, P, v}; return v;
    }
    function ctxOf(stage) {
        const cv = stage.querySelector('#cop-canvas'); if (!cv) return null;
        const dpr = Math.min(2, window.devicePixelRatio || 1), W = F.width, H = F.height;
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
        const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); return c;
    }
    let drawn = {ghosts: 0, pc: 0, mm: 0, labels: 0, deps: 0, grid: 0, rivers: 0, painted: 0};
    function drawCanvas(stage) {
        const c = ctxOf(stage); drawn.ghosts = drawn.pc = drawn.mm = 0; if (!c || isMine()) return;
        const k = 2 ** F.z, W = F.width, H = F.height;
        const g = ghosts();
        if (g.length) {
            c.fillStyle = 'rgba(150,154,160,.55)'; c.strokeStyle = 'rgba(110,114,120,.6)'; c.lineWidth = 1;
            for (let i = 0; i < g.length; i += 2) { const x = g[i] * k - F.left, y = g[i + 1] * k - F.top; if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue; c.beginPath(); c.arc(x, y, 3.2, 0, 6.2832); c.fill(); drawn.ghosts++; }
        }
        const sg = (on('copPcLines') || on('copMarLines')) ? segments() : null;
        if (sg) {
            const line = (arr, col, dash, key) => {
                c.strokeStyle = col; c.lineWidth = 1.6; c.setLineDash(dash); c.globalAlpha = .75; c.beginPath(); let n = 0;
                for (let i = 0; i < arr.length; i += 4) { const x1 = arr[i] * k - F.left, y1 = arr[i + 1] * k - F.top, x2 = arr[i + 2] * k - F.left, y2 = arr[i + 3] * k - F.top; if ((x1 < 0 && x2 < 0) || (y1 < 0 && y2 < 0) || (x1 > W && x2 > W) || (y1 > H && y2 > H)) continue; c.moveTo(x1, y1); c.lineTo(x2, y2); n++; }
                c.stroke(); c.setLineDash([]); c.globalAlpha = 1; drawn[key] = n;
                if (key === 'pc') { c.fillStyle = col; for (let i = 0; i < arr.length; i += 4) { const x2 = arr[i + 2] * k - F.left, y2 = arr[i + 3] * k - F.top; if (x2 < 0 || y2 < 0 || x2 > W || y2 > H) continue; c.beginPath(); c.arc(x2, y2, 2.6, 0, 6.2832); c.fill(); } }
            };
            if (sg.pc.length) line(sg.pc, kc('births'), [], 'pc');
            if (sg.mm.length) line(sg.mm, kc('marriages'), [5, 4], 'mm');
        }
    }
    const isMine = () => ['life', 'cemetery', 'mine', 'photos'].includes(S().mapMode);

    /* ── 🗺 départements et ▦ quadrillage (sous les points) ── */
    let depBase = null, depBusy = false, depErr = '', underMemo = {k: '', box: null};
    function depData() {
        if (depBase || depBusy || depErr) return depBase;
        const dc = ext.diagramCartes; if (!dc?.load) { depErr = T('Les contours des départements ne sont pas chargés dans cette version de l’app.'); return null; }
        depBusy = true; dc.load('fr-departements').then(b => { depBase = b; redraw(); }).catch(e => { depErr = e.message || 'x'; redraw(); }).finally(() => { depBusy = false; });
        return null;
    }
    function ringPath(r, z) { const k = 2 ** z; let d = '', px = NaN, py = NaN, n = 0; for (let i = 0; i < r.length; i += 2) { const x = nx(r[i]) * k, y = ny(Math.max(-85, Math.min(85, r[i + 1]))) * k; if (n && Math.abs(x - px) < 1 && Math.abs(y - py) < 1) continue; d += `${n ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; px = x; py = y; n++; } return n > 2 ? d + 'Z' : ''; }
    const niceKm = m => { let best = 1; for (const x of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]) if (x <= m) best = x; return best; };
    let gridKm = 0;
    function drawUnder(stage) {
        const svg = stage.querySelector('#cop-under'); if (!svg) return;
        svg.setAttribute('viewBox', `0 0 ${F.width} ${F.height}`);
        let g = svg.querySelector('[data-cop-deps]'), grid = svg.querySelector('[data-cop-grid]');
        if (!g) { svg.innerHTML = '<g data-cop-deps></g><g data-cop-grid></g>'; g = svg.querySelector('[data-cop-deps]'); grid = svg.querySelector('[data-cop-grid]'); }
        // 🗺 départements : les chemins faits pour trois écrans de large ; refaits seulement si la vue en sort ou si le zoom change
        drawn.deps = 0;
        if (on('copDeps') && !isMine()) {
            const b = depData();
            if (b) {
                const view = [F.left - F.width, F.top - F.height, F.left + 2 * F.width, F.top + 2 * F.height], bx = underMemo.box, inside = bx && F.left >= bx[0] && F.top >= bx[1] && F.left + F.width <= bx[2] && F.top + F.height <= bx[3];
                if (underMemo.k !== `${F.z}` || !inside) {
                    const k2 = 2 ** F.z, lonA = A().xToLng(view[0], F.z), lonB = A().xToLng(view[2], F.z), latA = A().yToLat(view[3], F.z), latB = A().yToLat(view[1], F.z), hit = bb => !(bb[2] < lonA || bb[0] > lonB || bb[3] < latA || bb[1] > latB);
                    let h = '', n = 0;
                    (b.zones || []).forEach(z => { if (!z.bbox || !hit(z.bbox)) return; let d = ''; (z.polys || []).forEach(poly => poly.forEach(r => { d += ringPath(r, F.z); })); if (d) { n++; h += `<path d="${d}" fill="none" stroke="#3b2f8f" stroke-width="1.4" stroke-opacity=".8"><title>${esc(`${z.name} (${z.id})`)}</title></path>`; } });
                    (b.zones || []).forEach(z => { if (!z.bbox || !hit(z.bbox)) return; const w = (nx(z.bbox[2]) - nx(z.bbox[0])) * k2; if (w < 46) return; const lab = z.label && isF(z.label[0]) ? z.label : [(z.bbox[0] + z.bbox[2]) / 2, (z.bbox[1] + z.bbox[3]) / 2]; h += `<text x="${(nx(lab[0]) * k2).toFixed(0)}" y="${(ny(lab[1]) * k2).toFixed(0)}" text-anchor="middle" font-size="11" font-weight="800" fill="#3b2f8f" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(w > 120 ? `${z.name} (${z.id})` : String(z.id))}</text>`; });
                    underMemo = {k: `${F.z}`, box: [view[0] + F.width * .1, view[1] + F.height * .1, view[2] - F.width * .1, view[3] - F.height * .1], n};
                    g.innerHTML = h;
                }
                g.setAttribute('transform', `translate(${(-F.left).toFixed(1)} ${(-F.top).toFixed(1)})`); drawn.deps = underMemo.n || 0;
            }
        } else if (underMemo.k) { g.innerHTML = ''; underMemo = {k: '', box: null}; }
        // ▦ quadrillage : un pas rond en km (≈ 120 px), des lignes de latitude et de longitude
        drawn.grid = 0; gridKm = 0;
        if (on('copKm') && !isMine()) {
            const latC = A().yToLat(F.top + F.height / 2, F.z), mpp = 40075016.686 * Math.cos(rad(latC)) / (256 * 2 ** F.z), step = niceKm(120 * mpp / 1000);
            const dLat = step / 111.32, dLon = step / (111.32 * Math.max(.05, Math.cos(rad(latC))));
            const lonA = A().xToLng(F.left, F.z), lonB = A().xToLng(F.left + F.width, F.z), latTop = A().yToLat(F.top, F.z), latBot = A().yToLat(F.top + F.height, F.z);
            let h = '', n = 0;
            for (let lo = Math.ceil(lonA / dLon) * dLon; lo <= lonB && n < 400; lo += dLon) { const x = A().lngToX(lo, F.z) - F.left; h += `M${x.toFixed(1)} 0V${F.height}`; n++; }
            for (let la = Math.ceil(latBot / dLat) * dLat; la <= latTop && n < 800; la += dLat) { const y = A().latToY(la, F.z) - F.top; h += `M0 ${y.toFixed(1)}H${F.width}`; n++; }
            grid.innerHTML = `<path d="${h}" fill="none" stroke="#0b7285" stroke-width="1" stroke-opacity=".55" stroke-dasharray="4 3"></path><g transform="translate(10 ${F.height - 10})"><rect x="-4" y="-16" width="${(String(step).length * 8 + 40)}" height="20" fill="#fff" fill-opacity=".9" stroke="#111" stroke-width="1.2"></rect><text x="2" y="-2" font-size="12" font-weight="800" fill="#111">▦ ${esc(`${nf(step)} km`)}</text></g>`;
            drawn.grid = n; gridKm = step;
        } else grid.innerHTML = '';
    }

    /* ── 🌊 rivières : la couche de l'IGN sur les tuiles (zoom 6 à 18) ── */
    function drawRivers(stage) {
        let box = stage.querySelector('#cop-rivers'); drawn.rivers = 0;
        if (!on('copRivers') || F.z < 6 || F.z > 18) { if (box) box.innerHTML = ''; return; }
        if (!box) return;
        const minX = Math.floor(F.left / 256), maxX = Math.ceil((F.left + F.width) / 256), minY = Math.floor(F.top / 256), maxY = Math.ceil((F.top + F.height) / 256), world = 2 ** F.z;
        let h = '';
        for (let x = minX; x <= maxX; x++) for (let y = minY; y <= maxY; y++) { if (y < 0 || y >= world) continue; const w = ((x % world) + world) % world; h += `<img class="map-tile" draggable="false" referrerpolicy="no-referrer" alt="" style="left:${x * 256 - F.left}px;top:${y * 256 - F.top}px" src="https://data.geopf.fr/wmts?SERVICE=WMTS&amp;REQUEST=GetTile&amp;VERSION=1.0.0&amp;LAYER=HYDROGRAPHY.HYDROGRAPHY&amp;STYLE=normal&amp;TILEMATRIXSET=PM_6_18&amp;TILEMATRIX=${F.z}&amp;TILECOL=${w}&amp;TILEROW=${y}&amp;FORMAT=image/png">`; drawn.rivers++; }
        box.innerHTML = h;
    }

    /* ── sur les marqueurs : 📐 distance, ⚫ taille, ❔ à part, et les effets des options créées ── */
    let customLabels = [];
    function paintMarkers(d) {
        drawn.painted = 0; customLabels = [];
        const els = document.querySelectorAll('#map-overlay [data-map-group]'); if (!els.length || !d?.groups) return;
        const dist = on('copDist'), size = on('copSize'), apart = on('copVague') && opts().copVagueV === 'apart';
        const cust = customs().filter(c => c.on && c.effect !== 'filter');
        if (!dist && !size && !apart && !cust.length) return;
        const org = dist ? origin() : null, tests = cust.map(c => [c, compile(c)]);
        const byKey = new Map(d.groups.map(x => [d.gKey(x), x]));
        // ⚫ la taille suit le nombre de personnes du lieu, rapporté au lieu le plus peuplé de l'écran (échelle log)
        const nPeople = g => new Set((g.events || [g]).map(e => Number(e.person_id)).filter(Boolean)).size;
        const nMax = size ? Math.max(2, ...[...els].map(el => { const g = byKey.get(el.dataset.mapGroup); return g ? nPeople(g) : 0; })) : 2;
        els.forEach(el => {
            const g = byKey.get(el.dataset.mapGroup); if (!g) return; const evs = g.events || [g]; let painted = false;
            if (org) { const i = bandOf(km(org.lat, org.lon, Number(g.latitude), Number(g.longitude))); el.classList.add('cop-col'); el.style.setProperty('--cop-c', bandColor(i)); el.dataset.copBand = String(i); painted = true; }
            if (size) { const n = nPeople(g); if (n > 1) { el.classList.add('cop-sized'); el.style.setProperty('--cop-k', (1 + 1.4 * Math.log(n) / Math.log(nMax)).toFixed(2)); painted = true; } }
            if (apart && evs.every(vague)) { el.classList.add('cop-vague'); painted = true; }
            for (const [c, f] of tests) {
                const hit = evs.some(f);
                if (c.effect === 'ghost') { if (!hit) { el.classList.add('cop-ghosted'); painted = true; } continue; }
                if (!hit) continue; painted = true;
                if (c.effect === 'hl') { el.classList.add('cop-hl'); el.style.setProperty('--cop-hl', hex(c.color, '#d9480f')); }
                else if (c.effect === 'color') { el.classList.add('cop-col'); el.style.setProperty('--cop-c', hex(c.color, '#d9480f')); }
                else if (c.effect === 'size') el.classList.add('cop-big');
                else if (c.effect === 'label') customLabels.push([g._x, g._y, `${c.icon || '⭐'} ${c.name}`, hex(c.color, '#d9480f')]);
            }
            if (painted) drawn.painted++;
        });
    }
    /* ── 🔟 📅 et les étiquettes des options créées : au-dessus des points, sans chevauchement ── */
    function drawTop(stage, d) {
        const svg = stage.querySelector('#cop-top'); if (!svg) return; drawn.labels = 0;
        svg.setAttribute('viewBox', `0 0 ${F.width} ${F.height}`);
        const gen = on('copGenNum') && !!P, yr = on('copYear');
        if ((!gen && !yr && !customLabels.length) || isMine() || !d) { svg.innerHTML = ''; return; }
        const src = d.clusters ? d.clusters.map(c => ({x: c._x, y: c._y, events: c.items.flatMap(g => g.events || [g]), n: c.count})) : (d.groups || []).map(g => ({x: g._x, y: g._y, events: g.events || [g], n: g.count || 1}));
        const taken = [], out = [], fs = 12;
        const free = (x, y, w) => { const b = [x, y, x + w, y + fs + 4]; if (b[0] < 0 || b[1] < 0 || b[2] > F.width || b[3] > F.height) return null; if (taken.some(t => !(b[2] < t[0] || b[0] > t[2] || b[3] < t[1] || b[1] > t[3]))) return null; taken.push(b); return b; };
        customLabels.forEach(([x, y, t, col]) => { const w = t.length * 7 + 10, b = free(x + 12, y + 4, w); if (b) out.push(`<g transform="translate(${b[0].toFixed(1)} ${b[1].toFixed(1)})"><rect width="${w}" height="${fs + 4}" fill="${col}" stroke="#111" stroke-width="1.2"></rect><text x="5" y="${fs}" font-size="${fs - 1}" font-weight="800" fill="#fff">${esc(t)}</text></g>`); });
        if (gen || yr) {
            src.filter(s => s.x >= 0 && s.y >= 0 && s.x <= F.width && s.y <= F.height).sort((a, b) => b.n - a.n).some(s => {
                let t = '';
                if (gen) { let lo = 0, hi = 0; for (const e of s.events) { const g = P.by.get(Number(e.person_id))?.gen; if (g >= 1) { lo = lo ? Math.min(lo, g) : g; hi = Math.max(hi, g); } } if (lo) t = lo === hi ? `G${lo}` : `G${lo}–${hi}`; }
                if (yr) { let a = 0, b = 0; for (const e of s.events) { const y = Number(e.year); if (y > 0) { a = a ? Math.min(a, y) : y; b = Math.max(b, y); } } if (a) t += (t ? ' · ' : '') + (a === b ? String(a) : `${a}–${b}`); }
                if (!t) return false;
                const w = t.length * 7 + 8, b = free(s.x + 11, s.y - fs - 10, w) || free(s.x - 11 - w, s.y - fs - 10, w); if (!b) return false;
                out.push(`<g transform="translate(${b[0].toFixed(1)} ${b[1].toFixed(1)})"><rect width="${w}" height="${fs + 4}" fill="#eef4ff" stroke="#111" stroke-width="1.2"></rect><text x="${(w / 2).toFixed(1)}" y="${fs}" text-anchor="middle" font-size="${fs - 1}" font-weight="800" fill="#111">${esc(t)}</text></g>`);
                return out.length >= 220;
            });
        }
        drawn.labels = out.length; svg.innerHTML = out.join('');
    }

    /* ═════ la légende ═════ */
    const sw = (col, extra = '') => `<i style="background:${col};${extra}"></i>`;
    function legendRows() {
        if (isMine()) return '';
        let r = '';
        const o = opts(), st = S();
        if (on('copClose') && o.copClosePerson?.id) r += `<span>👪 ${esc(T('Autour de {p}', {p: o.copClosePerson.title || T('Personne sans nom')}))}</span>`;
        if (on('copBranch') && /^q/.test(o.copBranchV)) r += `<span>🌿 ${esc(brLabel(o.copBranchV))}</span>`;
        if (on('copSourced')) r += `<span>📚 ${esc(T('Seulement les événements sourcés'))}</span>`;
        if (on('copGen')) r += `<span>🪜 ${esc(T('Générations G{a} à G{b}', {a: Math.min(o.copGenA, o.copGenB), b: Math.max(o.copGenA, o.copGenB)}))}</span>`;
        if (on('copVague')) { const n = (st.mapPoints || []).filter(vague).length; r += o.copVagueV === 'hide' ? `<span>❔ ${esc(T('Lieux imprécis cachés'))}</span>` : `<span>${sw('#d0d3d8', 'border:2px dashed #555')}${esc(T('❔ Lieu imprécis (sans département ni région)'))} <small>${nf(n)}</small></span>`; }
        if (on('copDist')) { const org = origin(); r += `<span>📐 ${esc(org ? T('Distance à {p}', {p: String(org.name || '').split(',')[0]}) : T('chargement…'))}</span>`; if (org) r += [...BANDS, 0].map((b, i) => `<span>${sw(bandColor(i))}${esc(i < BANDS.length ? `${i ? BANDS[i - 1] : 0}–${b} km` : `${BANDS[BANDS.length - 1]} km +`)}</span>`).join(''); }
        if (on('copPcLines')) r += `<span>${sw(kc('births'), 'height:3px')}${esc(T('👶 Parent → enfant (lieux de naissance)'))}${links && P ? ` <small>${nf(drawn.pc)}</small>` : ` <small>${esc(T('chargement…'))}</small>`}</span>`;
        if (on('copMarLines')) r += `<span>${sw(kc('marriages'), 'height:3px')}${esc(T('💍 Mariage (lieux de naissance des époux)'))}${links && P ? ` <small>${nf(drawn.mm)}</small>` : ` <small>${esc(T('chargement…'))}</small>`}</span>`;
        if (on('copGenNum')) r += `<span>🔟 ${esc(T('G1 = la personne de départ, G2 ses parents…'))}</span>`;
        if (on('copYear')) r += `<span>📅 ${esc(T('Années des événements du lieu'))}</span>`;
        if (on('copSize')) r += `<span>${sw('#888', 'width:8px;height:8px')}${sw('#888', 'width:15px;height:15px')}${esc(T('⚫ Taille = nombre de personnes'))}</span>`;
        if (on('copGhost')) r += `<span>${sw('rgba(150,154,160,.55)', 'border-radius:50%')}${esc(T('👻 Hors de la période'))} <small>${nf(ghosts().length / 2)}</small></span>`;
        if (on('copRivers')) r += `<span>🌊 ${esc(F && F.z < 6 ? T('Rivières : zoome un peu (zoom 6 et plus)') : T('Rivières'))}</span><small>${esc(T(RIVERS.attr))}</small>`;
        if (on('copDeps')) r += `<span>${sw('transparent', 'border:1.5px solid #3b2f8f')}${esc(depErr ? T('🗺 Départements : {e}', {e: depErr}) : T('🗺 Départements d’aujourd’hui'))}</span><small>${esc(T(DEPS.attr))}</small>`;
        if (on('copKm') && gridKm) r += `<span>${sw('transparent', 'border:1px dashed #0b7285')}${esc(T('▦ Un carré = {d}', {d: `${nf(gridKm)} km`}))}</span>`;
        customs().filter(c => c.on).forEach(c => { r += `<span>${c.effect === 'color' || c.effect === 'hl' ? sw(hex(c.color, '#d9480f')) : ''}${esc(`${c.icon || '⭐'} ${c.name}`)} <small>${esc(T((EFFECTS.find(e => e[0] === c.effect) || EFFECTS[0])[1]))}</small></span>`; });
        return r;
    }
    /** les pastilles bleues sous Filtrer ▾ (app-carte.js) : ce que filtrent les options de la colonne */
    function chips() {
        const a = [], o = opts(), off = patch => () => { setOpts(patch); A().renderSidebar?.(); };
        if (on('copClose') && o.copClosePerson?.id) a.push({t: T('Autour de {p}', {p: o.copClosePerson.title || T('Personne sans nom')}), rm: off({copClose: false})});
        if (on('copBranch') && /^q/.test(o.copBranchV)) a.push({t: brLabel(o.copBranchV), rm: off({copBranch: false})});
        if (on('copSourced')) a.push({t: T('Seulement les événements sourcés'), rm: off({copSourced: false})});
        if (on('copGen')) a.push({t: T('Générations G{a} à G{b}', {a: Math.min(o.copGenA, o.copGenB), b: Math.max(o.copGenA, o.copGenB)}), rm: off({copGen: false})});
        if (on('copVague') && o.copVagueV === 'hide') a.push({t: T('Lieux imprécis cachés'), rm: off({copVague: false})});
        customs().filter(c => c.on && c.effect === 'filter').forEach(c => a.push({t: `${c.icon || '⭐'} ${c.name}`, rm: () => { const l = customs(); const x = l.find(y => y.id === c.id); if (x) x.on = false; setCustoms(l); A().renderSidebar?.(); }}));
        return a;
    }
    function resetFilters() {
        setOpts({copClose: false, copBranch: false, copSourced: false, copGen: false, copVague: false, copSurname: false});
        const l = customs(); l.forEach(c => { if (c.effect === 'filter') c.on = false; }); setCustoms(l);
    }

    /* ═════ branchement dans la Carte ═════ */
    ext.mapSetup.push(() => {
        const stage = document.getElementById('map-stage'); if (!stage) return;
        const tilesO = stage.querySelector('#map-tiles-overlay'), route = stage.querySelector('#map-route-layer'), overlay = stage.querySelector('#map-overlay');
        if (!stage.querySelector('#cop-rivers')) tilesO?.insertAdjacentHTML('afterend', '<div class="map-tiles cop-rivers" id="cop-rivers" aria-hidden="true"></div>');
        if (!stage.querySelector('#cop-under')) route?.insertAdjacentHTML('beforebegin', '<svg class="cop-svg cop-under" id="cop-under" aria-hidden="true"></svg>');
        if (!stage.querySelector('#cop-canvas')) overlay?.insertAdjacentHTML('beforebegin', '<canvas class="cop-canvas" id="cop-canvas" aria-hidden="true"></canvas>');
        if (!stage.querySelector('#cop-top')) overlay?.insertAdjacentHTML('afterend', '<svg class="cop-svg cop-top" id="cop-top" aria-hidden="true"></svg>');
        underMemo = {k: '', box: null};
    });
    ext.mapDraw.push(c => { F = c; if (c?.stage) { drawRivers(c.stage); drawUnder(c.stage); } });
    ext.mapAfterDraw.push(d => {
        const stage = F?.stage; if (!stage?.isConnected || S().module !== 'carte') return;
        const t0 = performance.now();
        needData();
        drawCanvas(stage);
        paintMarkers(d);
        drawTop(stage, d);
        drawn.ms = performance.now() - t0;
    });
    ext.mapLegendRows.push(() => legendRows());

    ext.carteOptionsPlus = {LIST, entries, owns, click, bindSide, footerHtml, chips, resetFilters, filterPoints, openBuilder, customs, setCustoms, viewCode, viewUrl, applyView, copyView, openCopied, fullScreen, fields: FIELDS, loadPart,
        state: () => ({...drawn, links: links ? links.pc.length / 2 : -1, traits: !!traits, people: !!P, ghostSrc: ghostSrc ? ghostSrc.pts.length : -1, gridKm})};
})();
(() => { const A = window.LCNDA_APP; if (A?.state?.module === 'carte' && A.state.bootstrap) A.renderSidebar?.(); })(); // la colonne attendait ce fichier
