/* LCNDA — 💡 Idées inattendues, 3e série (maquette VALIDÉE : docs/design/idees-inattendues-3.html) : ce qui reste chargé au démarrage (petit).
 *  ✨ Trésors : ⏳ Urgence mémoire · 📝 Ma vie, racontée par moi · 🎧 Le livre audio de la famille · 🪖 Guide de lecture du registre matricule ·
 *              📊 Mes chiffres de recherche · 🎯 Le défi du jour · 🏅 Les médailles (éteintes au départ) · 🏆 Le concours des cousins
 *  Réglages → 📦 Données : 🖥️ Sauvegarde vers un autre ordinateur (de la maison, chiffrée, réception coupée au départ).
 *  Tableau de bord (à ajouter soi-même) : ⏳ Urgence mémoire · 🎯 Le défi du jour · 🏅 Médailles · 📊 Mes chiffres.
 *  Ailleurs : 🗂️ {prise} / {lieu-prise} dans ⚙️ Traitement par lot (app-lot-engine.js, heritage-lot.js) ; 📸 l'assistant de prise de vue
 *  dans la page de visite aux archives (heritage-complements-core.js) ; 🏘️ « Toute une rue » dans 📊 Graphiques (heritage-diagram-inattendues3.js).
 *  Les écrans se chargent à la première ouverture : LCNDA_LAZY.load('inattendues3') (heritage-inattendues3.js, heritage-inattendues3-b.js)
 *  et assets/css/inattendues3.css. Serveur : lib/inattendues3.php (api inat3). Calculs : app-inattendues3-core.js. Essai : tests/test-inattendues-3.js.
 *  🔒 Rien ne part sur Internet ; consultation et invités du réseau : seulement le guide du registre matricule et le livre audio (sans vivant).
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    ext.maintenance = ext.maintenance || {};
    ext.dashboard = ext.dashboard || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const CSS_V = 2;

    /* ═════════ le reste, chargé à la demande ═════════ */
    let loading = null;
    function css() {
        if (document.getElementById('i3-css')) return;
        const l = document.createElement('link'); l.id = 'i3-css'; l.rel = 'stylesheet'; l.href = `assets/css/inattendues3.css?v=${CSS_V}`; document.head.appendChild(l);
    }
    function ensure() {
        css();
        if (ext.I3?.views && ext.I3?.ready) return Promise.resolve(true);
        if (!loading) loading = (window.LCNDA_LAZY?.load ? window.LCNDA_LAZY.load('inattendues3') : Promise.resolve(false)).then(ok => { loading = null; return ok && !!ext.I3?.views; });
        return loading;
    }
    const failHtml = () => (UI().notice ? UI().notice('error', T('Cette page n’a pas pu se charger. Recharge la page.')) : esc(T('Cette page n’a pas pu se charger. Recharge la page.')));
    const spin = (t = 'On prépare…') => (UI().spinner ? UI().spinner(T(t)) : esc(T(t)));

    // [clé, groupe des Trésors, icône, titre, description, mots pour ⌘K]
    const FEATS = [
        ['urgence-memoire', 'memoire', '⏳', 'Urgence mémoire', 'Les proches les plus âgés dont aucun souvenir n’est encore gardé (ni entretien, ni enregistrement, ni questionnaire) : à qui poser des questions en premier, et sur quoi.', 'urgence memoire aines grands parents ages vivants entretien souvenirs questions temps'],
        ['ma-vie', 'memoire', '📝', 'Ma vie, racontée par moi', 'Ton autobiographie, période par période, avec des questions pour t’aider et tes photos ; un livre à imprimer. Privé : jamais montré en consultation.', 'ma vie autobiographie raconter moi souvenirs livre memoires ecrire'],
        ['livre-audio', 'creer', '🎧', 'Le livre audio de la famille', 'La biographie de tes ancêtres en chapitres, lue à voix haute ; les vraies voix enregistrées s’insèrent au bon endroit ; un fichier MP3 avec chapitres.', 'livre audio ecouter lire voix haute biographie mp3 chapitres voiture'],
        ['guide-matricule', 'outils', '🪖', 'Guide de lecture du registre matricule', 'Une fiche matricule annotée case par case (signalement, décision du conseil de révision, campagnes, adresses) et les abréviations les plus courantes.', 'guide registre matricule militaire fiche lire comprendre abreviations classe recrutement signalement'],
        ['mes-chiffres', 'outils', '📊', 'Mes chiffres de recherche', 'Combien de temps, d’actes, de fiches et de sources, mois par mois, et ta meilleure semaine. Tout reste sur l’ordinateur.', 'chiffres statistiques recherche temps actes mois semaine progression'],
        ['defi-du-jour', 'jouer', '🎯', 'Le défi du jour', 'Une petite tâche par jour tirée des trous de ton arbre (un mariage sans date, un ancêtre sans source) : faite en dix minutes, ou passée.', 'defi jour tache petite quotidien trou arbre motivation'],
        ['medailles', 'jouer', '🏅', 'Les médailles', 'Des étapes franchies (cent ancêtres, premier acte en latin, première visite aux archives…). Éteintes au départ ; rien ne part nulle part.', 'medailles badges etapes recompenses succes progression'],
        ['concours-cousins', 'jouer', '🏆', 'Le concours des cousins', 'Chaque cousin t’envoie ses trouvailles (GEDCOM, branche, colis) : l’app compte ce qu’il apporte de nouveau et fait le classement, sans service en ligne.', 'concours cousins classement palmares jeu trouvailles gedcom colis famille'],
    ];
    FEATS.forEach(([key, group, icon, title, desc]) => {
        if (F.some(f => f.key === key)) return;
        F.push({key, group, icon, title, desc, render: async (host, Tr) => {
            host.innerHTML = spin();
            const ok = await ensure();
            if (!ok || !ext.I3.views[key]) { host.innerHTML = failHtml(); return; }
            host.innerHTML = ''; host.classList.add('i3-page');
            return ext.I3.views[key](host, Tr);
        }});
    });
    ext.tresorRelated['urgence-memoire'] = [[T('🎙️ L’entretien guidé'), () => ext.tresors?.open('entretien')]];
    ext.tresorRelated['livre-audio'] = [[T('🎙️ Le podcast de famille'), () => ext.tresors?.open('podcast-famille')]];
    ext.tresorRelated['ma-vie'] = [[T('🎙️ L’entretien guidé'), () => ext.tresors?.open('entretien')]];
    const open = key => (ext.tresors?.open ? ext.tresors.open(key) : (location.hash = `#tresors/${key}`));
    const goSettings = () => { const S = A().state || {}; S.maintenanceTab = 'sauvegarde_reseau'; A().setModule?.('maintenance'); };
    ext.i3 = {open, ensure, goSettings, FEATS: FEATS.map(f => f[0])};
    // 🪖 le lien « Guide de lecture du registre matricule » (gabarit militaire de l'Atelier, FAQ…) : data-i3-open="clé"
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-i3-open]'); if (!b) return; const k = b.dataset.i3Open; if (!FEATS.some(f => f[0] === k)) return; e.preventDefault(); open(k); });

    /* ═════════ 🖥️ Réglages → Sauvegarde vers un autre ordinateur ═════════ */
    const TAB = ['sauvegarde_reseau', '14e', '🖥️ Sauvegarde vers un autre ordinateur'];
    ext.maintenance.sauvegarde_reseau = async token => {
        const ws = document.getElementById('workspace'); if (!ws) return;
        ws.innerHTML = `<section class="page i3-page">${spin()}</section>`;
        const ok = await ensure(); const S = A().state || {};
        if (token !== undefined && S.workspaceToken !== undefined && token !== S.workspaceToken) return;
        if (!ok || !ext.I3.settings) { ws.innerHTML = `<section class="page">${failHtml()}</section>`; return; }
        return ext.I3.settings(ws, token);
    };

    /* ═════════ le tableau de bord (chaque carte s'ajoute à la main : rien n'apparaît tout seul) ═════════ */
    const WIDGETS = [
        ['urgence_memoire', '⏳ Urgence mémoire', 'Les proches âgés dont aucun souvenir n’est encore gardé : à qui poser des questions en premier. Seulement pour toi : jamais en consultation.'],
        ['defi_du_jour', '🎯 Le défi du jour', 'Une petite tâche par jour tirée des trous de l’arbre (jamais une personne vivante) : ✓ faite ou ↷ une autre. Se coupe dans la page du défi.'],
        ['medailles', '🏅 Médailles', 'Les étapes franchies. Éteintes au départ : à allumer dans la page des médailles.'],
        ['mes_chiffres', '📊 Mes chiffres de recherche', 'Ce que tu as fait ces derniers mois : temps, actes, fiches, sources.'],
    ];
    function regWidgets() {
        const app = A(); if (!Array.isArray(app.defaultDashboardBlocks)) return false;
        WIDGETS.forEach(([k, label, info]) => {
            if (app.defaultDashboardBlocks.some(x => x[0] === k)) return;
            app.defaultDashboardBlocks.push([k, label]);
            if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[k] = '6';
            if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[k] = T(info);
        });
        const tabs = app.defaultMaintenanceTabs; if (tabs && !tabs.some(t => t[0] === TAB[0])) tabs.push(TAB);
        if (ext.maintKeywords && !ext.maintKeywords.sauvegarde_reseau) ext.maintKeywords.sauvegarde_reseau = 'sauvegarde autre ordinateur réseau local maison wifi copie chiffrée recevoir envoyer appairer code deuxième ordinateur';
        return true;
    }
    if (!regWidgets()) document.addEventListener('DOMContentLoaded', () => { if (!regWidgets()) setTimeout(regWidgets, 500); }, {once: true});
    WIDGETS.forEach(([k, label]) => {
        ext.dashboard[k] = {render: (index, widget, span) => {
            const id = 'i3w-' + Math.random().toString(36).slice(2, 9);
            setTimeout(async () => {
                const box = document.getElementById(id); if (!box) return;
                const ok = await ensure();
                if (!ok || !ext.I3.widgets?.[k]) { box.innerHTML = `<p class="muted">${esc(T('Cette page n’a pas pu se charger. Recharge la page.'))}</p>`; return; }
                try { await ext.I3.widgets[k](box); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message || String(e))}</p>`; }
            }, 0);
            return A().card(index, T(label), '', `<div class="i3-wbox" id="${id}">${UI().spinner ? UI().spinner(T('Lecture…'), {inline: true}) : ''}</div>`, span);
        }};
    });

    /* ═════════ ⌘K, 🧭 Je veux… ═════════ */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return [];
        const out = FEATS.filter(f => w.every(x => fold(`${T(f[3])} ${f[3]} ${f[5]}`).includes(x))).slice(0, 6).map(f => ({label: `${f[2]} ${T(f[3])}`, hint: T('✨ Trésors'), go: () => open(f[0])}));
        if (w.every(x => fold(`${T(TAB[2])} ${TAB[2]} ${ext.maintKeywords?.sauvegarde_reseau || ''}`).includes(x))) out.push({label: T(TAB[2]), hint: T('Réglages'), go: goSettings});
        return out;
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('i3_urgence', 'saisir', '⏳', 'Savoir à qui poser des questions en premier', 'Les proches âgés dont aucun souvenir n’est encore gardé, et les thèmes à aborder.', ['Trésors de famille', '⏳ Urgence mémoire'], {act: ['trouver'], obj: ['famille'], words: 'urgence memoire aines grands parents questions entretien', go: () => open('urgence-memoire'), ro: false}),
        H('i3_mavie', 'saisir', '📝', 'Raconter ma propre vie', 'Une autobiographie guidée, période par période, avec tes photos ; un livre à imprimer.', ['Trésors de famille', '📝 Ma vie, racontée par moi'], {act: ['ajouter', 'faire'], obj: ['famille'], words: 'ma vie autobiographie raconter memoires', go: () => open('ma-vie'), ro: false}),
        H('i3_audio', 'montrer', '🎧', 'Écouter l’histoire de mes ancêtres', 'La biographie lue à voix haute, en chapitres, avec les vraies voix ; un MP3 à emporter.', ['Trésors de famille', '🎧 Le livre audio de la famille'], {act: ['voir', 'faire'], obj: ['famille'], words: 'livre audio ecouter mp3 voiture', go: () => open('livre-audio')}),
        H('i3_matricule', 'chercher', '🪖', 'Lire une fiche matricule', 'Chaque case expliquée, et les abréviations.', ['Trésors de famille', '🪖 Guide de lecture du registre matricule'], {act: ['trouver', 'voir'], obj: ['acte'], words: 'registre matricule militaire fiche lire abreviations', go: () => open('guide-matricule')}),
        H('i3_stats', 'montrer', '📊', 'Voir ce que j’ai fait ces derniers mois', 'Temps, actes, fiches, sources, mois par mois, et ta meilleure semaine.', ['Trésors de famille', '📊 Mes chiffres de recherche'], {act: ['voir'], obj: ['famille'], words: 'chiffres statistiques progression temps', go: () => open('mes-chiffres'), ro: false}),
        H('i3_defi', 'chercher', '🎯', 'Avoir une petite tâche pour aujourd’hui', 'Un trou de l’arbre à combler en dix minutes.', ['Trésors de famille', '🎯 Le défi du jour'], {act: ['trouver', 'faire'], obj: ['famille'], words: 'defi jour tache petite', go: () => open('defi-du-jour'), ro: false}),
        H('i3_contest', 'montrer', '🏆', 'Lancer un concours entre cousins', 'Chacun envoie ses trouvailles, l’app fait le classement et le palmarès à imprimer.', ['Trésors de famille', '🏆 Le concours des cousins'], {act: ['faire'], obj: ['famille'], words: 'concours cousins classement palmares', go: () => open('concours-cousins'), ro: false}),
        H('i3_lanbackup', 'donnees', '🖥️', 'Sauvegarder sur un autre ordinateur de la maison', 'Une copie chiffrée envoyée par le réseau de la maison, jamais par Internet.', ['Réglages', '🖥️ Sauvegarde vers un autre ordinateur'], {act: ['sauvegarder'], obj: ['base'], words: 'sauvegarde autre ordinateur reseau maison wifi copie', go: goSettings, ro: false}),
    ]);
})();
