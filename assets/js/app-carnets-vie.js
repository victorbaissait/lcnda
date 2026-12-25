/* LCNDA — 📒 Carnets de la vie : ce qui reste chargé au démarrage (petit) — l'entrée « 📒 Carnets de la vie » de Listes (sa propre
 * section), la carte « ＋ Ajouter un onglet » (app-onglets-plus.js : target list:carnets_vie), ⌘K (chaque carnet par son nom),
 * 🧭 Je veux…, le widget « 📒 Carnets de la vie : à venir » du tableau de bord, et l'ouverture depuis 🗓 Mon agenda.
 * Le reste (le moteur, les 25 carnets, leurs vues) est chargé à la première ouverture : LCNDA_LAZY.load('carnets')
 * (app-a-la-demande.js). Serveur : lib/carnets_vie.php. Essai : tests/test-carnets-vie.js.
 * 🔒 En consultation et pour un invité du réseau : les carnets confidentiels (aidant, parcours scolaire, comptes, mon journal) ne sont
 *    ni proposés ni comptés ; rien ne part sur Internet. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.dashboard = ext.dashboard || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const LIST = 'carnets_vie';
    /** les 25 carnets, en bref : [clé, icône, titre, thème, confidentiel, mots pour ⌘K] (le détail : heritage-carnets-vie-defs.js) */
    const LITE = [
        ['maison', '🏠', 'Le carnet de la maison', 'maison', 0, 'maison entretien chaudiere ramonage toiture travaux facture garantie compteur releve consommation'],
        ['vehicules', '🚗', 'Le carnet des véhicules', 'maison', 0, 'voiture vehicule moto tracteur vidange pneus controle technique assurance'],
        ['cave', '🫙', 'La cave, les bocaux et les conserves', 'maison', 0, 'cave cellier bocal bocaux confiture conserve bouteille stock'],
        ['prets', '🔁', 'Les prêts : livres, outils, matériel', 'maison', 0, 'pret prete emprunt emprunte rendu livre outil perceuse'],
        ['materiel', '🏕️', 'Matériel et équipements', 'maison', 0, 'materiel equipement velo tente ski outil rangement'],
        ['demenagement', '📦', 'Le carnet de déménagement', 'maison', 0, 'demenagement carton cartons changement adresse demenager'],
        ['vacances', '🏖️', 'La maison de vacances partagée', 'famille', 0, 'maison de vacances planning occupation sejour frais partages'],
        ['comptes', '💶', 'Les comptes partagés', 'famille', 1, 'comptes partages depenses rembourser qui doit quoi equilibrer'],
        ['planning', '👶', 'Le planning de la famille', 'famille', 0, 'planning garde enfants trajets grands-parents calendrier'],
        ['aidant', '🤝', 'Le carnet de l’aidant', 'famille', 1, 'aidant parent age medicaments rendez-vous infirmiere aide a domicile relais'],
        ['jeux', '🎲', 'Jeux de société : règles maison et scores', 'famille', 0, 'jeux societe belote tarot scores regles maison champion'],
        ['palmares', '🏅', 'Les palmarès des vivants', 'famille', 0, 'palmares course match petanque resultats records sport'],
        ['scolaire', '🎓', 'Le parcours scolaire des enfants', 'famille', 1, 'scolaire ecole bulletin diplome classe enseignant'],
        ['potager', '🥕', 'Le potager, le verger et le pluviomètre', 'passions', 0, 'potager verger jardin semis recolte pluviometre thermometre pluie'],
        ['plantes', '🪴', 'Les plantes de la maison', 'passions', 0, 'plantes interieur arrosage rempotage bouture'],
        ['peche', '🎣', 'Pêche et cueillette', 'passions', 0, 'peche cueillette champignons prises coins secrets'],
        ['rando', '🥾', 'Le carnet de randonnées', 'passions', 0, 'randonnee rando marche gpx trace denivele'],
        ['bateau', '⛵', 'Le journal de bord', 'passions', 0, 'bateau journal de bord voilier sortie escale navigation'],
        ['bois', '🪵', 'Bois et forêt', 'passions', 0, 'bois foret parcelle coupe steres chauffage cadastre'],
        ['collections', '🪙', 'Les collections', 'passions', 0, 'collection timbres pieces cartes mineraux fossiles capsules'],
        ['instruments', '🎻', 'Instruments et répertoire', 'passions', 0, 'instrument musique accordeon partition repertoire'],
        ['ouvrages', '🧶', 'Ouvrages : couture, tricot, bricolage', 'passions', 0, 'ouvrage couture tricot quilt bricolage meuble patron'],
        ['voyages', '✈️', 'Le carnet de voyages, sur la carte', 'passions', 0, 'voyage voyages vacances carte etapes'],
        ['associations', '🎪', 'Associations, clubs et fêtes du village', 'passions', 0, 'association club fanfare comite des fetes fete du village'],
        ['journal', '📔', 'Mon journal', 'soi', 1, 'journal intime humeur gratitude reve jour']];
    const CONF = LITE.filter(x => x[4]).map(x => x[0]);

    /* ═════════ le reste, chargé à la demande ═════════ */
    let loading = null;
    function ensure() {
        if (ext.carnetsVieUI?.render) return Promise.resolve(true);
        if (!loading) loading = (window.LCNDA_LAZY?.load ? window.LCNDA_LAZY.load('carnets') : Promise.resolve(false)).then(ok => { loading = null; return ok && !!ext.carnetsVieUI?.render; });
        return loading;
    }
    /** ouvrir un carnet (ou l'accueil des carnets : key vide) ; opts : {rec, rem, tab} */
    function open(key = '', opts = {}) {
        const st = A().state; if (!st) return;
        ext.carnetsVieGo = {key: LITE.some(x => x[0] === key) ? key : '', ...opts};
        st.listType = LIST;
        if (st.module === 'listes') { A().renderSidebar?.(); render(++st.workspaceToken); } else A().setModule?.('listes');
    }
    async function render(token) {
        const w = document.getElementById('workspace'); if (!w) return;
        if (!ext.carnetsVieUI?.render) w.innerHTML = `<section class="page cv-page">${UI().spinner ? UI().spinner(T('On prépare les carnets…')) : esc(T('On prépare les carnets…'))}</section>`;
        const ok = await ensure();
        if (token !== undefined && token !== A().state?.workspaceToken) return;
        if (!ok) { w.innerHTML = `<section class="page cv-page">${UI().notice ? UI().notice('error', T('Les carnets n’ont pas pu se charger. Recharge la page.')) : esc(T('Les carnets n’ont pas pu se charger. Recharge la page.'))}</section>`; return; }
        const go = ext.carnetsVieGo || {}; ext.carnetsVieGo = null;
        return ext.carnetsVieUI.render(token, go);
    }
    ext.carnetsVie = {open, ensure, render, LITE, CONF, RO};

    /* ═════════ Listes : sa section « 📒 Carnets de la vie » ═════════ */
    function register() {
        const L = A().defaultListTypes; if (!Array.isArray(L)) return false;
        if (!L.some(x => x[0] === LIST)) L.push([LIST, '33d', '📒 Carnets de la vie']);
        const G = ext.listGroupDefaults;
        if (Array.isArray(G) && !G.some(g => g[0] === 'g_carnets')) { const i = G.findIndex(g => g[0] === 'g_tresors'); G.splice(i < 0 ? G.length : i, 0, ['g_carnets', '📒', 'Carnets de la vie', [LIST]]); }
        let f = ext.listHandler; for (let n = 0; f && n < 80; n++, f = f._prev) if (f._cv) return true;
        const prev = ext.listHandler, h = type => (type === LIST ? (tok => render(tok)) : prev?.(type) || null); h._cv = true; h._prev = prev; ext.listHandler = h;
        return true;
    }
    if (!register()) document.addEventListener('DOMContentLoaded', register, {once: true});
    document.addEventListener('DOMContentLoaded', () => { setTimeout(register, 0); setTimeout(register, 1500); setTimeout(register, 4000); }, {once: true});

    /* ═════════ ⌘K, 🧭 Je veux… ═════════ */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return [];
        const hits = LITE.filter(l => !(l[4] && RO())).filter(l => w.every(x => fold(`${T(l[2])} ${l[2]} ${l[5]} carnet carnets`).includes(x)))
            .map(l => ({label: `${l[1]} ${T(l[2])}`, hint: T('Listes · Carnets de la vie'), go: () => open(l[0])}));
        if (w.every(x => fold(`${T('Carnets de la vie')} carnets de la vie carnet`).includes(x))) hits.unshift({label: `📒 ${T('Carnets de la vie')}`, hint: T('Listes · Carnets de la vie'), go: () => open('')});
        return hits.slice(0, 8);
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);

    /* ═════════ 🔒 le mot de passe de secours des carnets confidentiels (heritage-carnets-secours.js, chargé seulement s'il y a quelque chose à dire) ═════════ */
    const secours = async () => ((window.LCNDA_LAZY?.load ? await window.LCNDA_LAZY.load('carnetsSecours') : false) ? ext.carnetsSecoursUI : null) || null;
    const SEC_FLAG = 'lcnda-csec-ouvrir', SEC_RAPPEL = 'lcnda-csec-rappel';
    ext.carnetsSecours = {
        /** remplit chaque <div data-csec="sauvegarde|export|ligne|ferme"> de l'écran */
        async place(root) {
            if (RO() || !root?.querySelector?.('[data-csec]')) return;
            let e; try { e = await A().api('carnets_secours'); } catch (_) { return; }
            if (e.actif || e.groupes.some(g => g.n + g.pj)) (await secours())?.place(root);
        },
        ouvrir: async () => (await secours())?.ouvrir(),
        choisir: async () => (await secours())?.choisir(),
        /** après un import ou une restauration : la page se recharge, puis la fenêtre « Ces carnets sont fermés » s'ouvre */
        apresImport(stats) { if (stats?.carnets_fermes) { try { sessionStorage.setItem(SEC_FLAG, '1'); } catch (_) { /* sans stockage : Réglages → Sauvegarde automatique le propose */ } } }
    };
    const reglerSecours = () => { A().state.maintenanceTab = 'sauvegarde'; A().setModule('maintenance'); };
    function secoursAuDepart(essai = 0) {
        if (!A().state?.bootstrap) { if (essai < 60) setTimeout(() => secoursAuDepart(essai + 1), 1000); return; } // la généalogie se charge encore
        if (RO()) return;
        let ouvre = false, demande = false;
        try { ouvre = sessionStorage.getItem(SEC_FLAG) === '1'; sessionStorage.removeItem(SEC_FLAG); const d = Number(localStorage.getItem(SEC_RAPPEL) || 0); demande = d > 0 && Date.now() > d; } catch (_) { return; }
        if (ouvre) { ext.carnetsSecours.ouvrir(); return; }
        if (demande) A().api('carnets_secours').then(e => { if (e.a_verifier) A().toast?.(T('Te souviens-tu de ton mot de passe de secours ?'), '', {action: {label: T('Vérifier'), run: async () => (await secours())?.verifier()}}); }).catch(() => {});
    }
    document.addEventListener('DOMContentLoaded', () => setTimeout(secoursAuDepart, 1500), {once: true});
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('cv_home', 'saisir', '📒', 'Tenir un carnet de la vie de tous les jours', 'La maison, les véhicules, la cave, les prêts, le potager, les randonnées, les comptes partagés, mon journal… 25 carnets avec rappels et photos.', ['Listes', '📒 Carnets de la vie'], {act: ['faire', 'ajouter'], obj: ['maison', 'famille'], ro: false, words: 'carnet carnets vie quotidien entretien rappels', phrases: ['carnets de la vie', 'carnet de la maison', 'tenir un carnet'], go: () => open(''), target: 'list:carnets_vie', module: 'listes'}),
        H('cv_prets', 'saisir', '🔁', 'Noter un prêt (livre, outil)', 'Qui a emprunté quoi, quand, rendu ou pas, avec un rappel doux.', ['Listes', '📒 Carnets de la vie', '🔁 Les prêts'], {act: ['ajouter'], obj: ['objet'], ro: false, words: LITE[3][5], phrases: ['qui a emprunte', 'noter un pret'], go: () => open('prets'), target: 'list:carnets_vie', module: 'listes'}),
        H('cv_comptes', 'saisir', '💶', 'Faire les comptes entre frères et sœurs', 'Qui a avancé quoi, et le moins de remboursements possible pour équilibrer. Aucun virement : un calcul.', ['Listes', '📒 Carnets de la vie', '💶 Les comptes partagés'], {act: ['faire'], obj: ['famille'], ro: false, words: LITE[7][5], phrases: ['qui doit quoi', 'comptes partages'], go: () => open('comptes'), target: 'list:carnets_vie', module: 'listes'}),
        H('cv_rando', 'saisir', '🥾', 'Importer une randonnée (GPX)', 'La trace GPX lue sur cet ordinateur, le dénivelé, la carte, qui était là.', ['Listes', '📒 Carnets de la vie', '🥾 Le carnet de randonnées'], {act: ['ajouter', 'importer'], obj: ['lieu'], ro: false, words: LITE[16][5], phrases: ['importer un gpx', 'carnet de randonnees'], go: () => open('rando'), target: 'list:carnets_vie', module: 'listes'}),
        H('csec_mot', 'reglages', '🔒', 'Protéger mes carnets confidentiels si l’ordinateur est perdu', 'Un mot de passe de secours et une feuille à imprimer : ils s’ouvriront sur un autre ordinateur.', ['Réglages', '🗓 Sauvegarde automatique'], {act: ['sauvegarder', 'imprimer'], obj: ['sauvegarde'], ro: false, words: 'mot de passe secours carnet confidentiel journal feuille ordinateur perdu vole casse', phrases: ['mot de passe de secours', 'feuille de secours', 'ordinateur perdu'], go: () => reglerSecours()}),
        H('csec_ouvrir', 'reglages', '🔓', 'Rouvrir mes carnets confidentiels sur un autre ordinateur', 'Avec ton mot de passe de secours, ou le code de ta feuille.', ['Réglages', '🗓 Sauvegarde automatique'], {act: ['voir'], obj: ['sauvegarde'], ro: false, words: 'carnets fermes ouvrir rouvrir code feuille mot de passe secours nouvel ordinateur', phrases: ['carnets fermes', 'ouvrir mes carnets'], go: () => ext.carnetsSecours.ouvrir()})]);

    /* ═════════ 📒 le widget du tableau de bord : ce qui arrive ═════════ */
    const DW = 'cv_widget';
    function regWidget() { const app = A(); if (!Array.isArray(app.defaultDashboardBlocks)) return false; if (!app.defaultDashboardBlocks.some(x => x[0] === DW)) { app.defaultDashboardBlocks.push([DW, '📒 Carnets de la vie : à venir']); if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[DW] = '6'; if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[DW] = T('Les rappels des carnets (entretien, contrôle technique, prêts pas rendus, plantes à arroser, bocaux à finir). Les carnets confidentiels n’y mettent qu’un titre neutre, et rien en consultation.'); } return true; }
    if (!regWidget()) document.addEventListener('DOMContentLoaded', regWidget, {once: true});
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const dFr = iso => { const [y, m, d] = String(iso || '').split('-').map(Number); return m ? `${d === 1 ? '1er' : d} ${T(MONTHS[m - 1])} ${y}` : ''; };
    ext.dashboard[DW] = {render: (index, widget, span) => {
        const id = 'cvw-' + Math.random().toString(36).slice(2, 9);
        setTimeout(async () => {
            const box = document.getElementById(id); if (!box) return;
            let d; try { d = await A().api('carnets_vie', {op: 'due', days: 30}); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
            const icon = k => LITE.find(x => x[0] === k)?.[1] || '📒';
            const items = (d.items || []).filter(x => !(x.conf && RO())).slice(0, 8);
            box.innerHTML = items.length ? `<ul class="cv-wlist">${items.map(x => `<li${x.late ? ' class="is-late"' : ''}><button type="button" class="link-button" data-cvw-go="${esc(x.carnet)}" data-cvw-rec="${Number(x.parent_id || (x.auto ? x.id : 0))}">${icon(x.carnet)} ${esc(x.conf ? T(x.title) : x.title)}</button> <small class="muted">${esc(x.late ? T('en retard : {d}', {d: dFr(x.date)}) : dFr(x.date))}</small></li>`).join('')}</ul>`
                : `<p class="muted">${esc(T('Rien à prévoir dans les 30 jours. 📒 Ouvre un carnet pour poser un rappel.'))}</p>`;
            box.addEventListener('click', e => { const b = e.target.closest('[data-cvw-go]'); if (b) open(b.dataset.cvwGo, {rec: Number(b.dataset.cvwRec) || 0}); });
        }, 0);
        return A().card(index, `📒 ${T('Carnets de la vie : à venir')}`, '', `<div class="cv-wbox" id="${id}">${UI().spinner ? UI().spinner(T('Lecture…'), {inline: true}) : ''}</div>`, span);
    }};
})();
