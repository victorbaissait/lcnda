/* LCNDA — Idées inattendues, suite (11 à 20) : ce qui reste chargé au démarrage (petit). Maquette VALIDÉE : docs/design/idees-inattendues-2.html.
 *  Sur le terrain : 🏷️ Étiquettes QR des archives · 🗺️ Balade avec la carte ancienne · 🧭 Jeu de piste dans le village · 🌐 Visite à 360°
 *  Fêtes et jeux : 📽️ L'écran de la cousinade · 🖊️ Livre d'or de la cousinade · 🃏 L'album des cousins · 🌳 L'arbre en 3D ·
 *                  🎼 Noter un air fredonné · 📰 Ce jour-là dans la commune
 *  Chacun est une page des ✨ Trésors (ext.tresorFeatures) ; ⌘K et 🧭 Je veux… y mènent. Le reste (les écrans, les calculs, Three.js
 *  pour la 3D et le 360°) se charge à la première ouverture : LCNDA_LAZY.load('inattendues2b') (app-a-la-demande.js) et
 *  assets/css/inattendues-2b.css. Essais : tests/test-inattendues-2b.js.
 *  🔒 Rien ne part sur Internet sauf les tuiles de carte déjà utilisées par la Carte et les liens ↗ ouverts d'un clic ; un invité du
 *     réseau ou la consultation : lecture seule, jamais un vivant (le serveur ne les envoie pas : tresor_tree).
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const CSS_V = 1;

    /* ═════════ le reste, chargé à la demande ═════════ */
    let loading = null;
    function css() {
        if (document.getElementById('i2b-css')) return;
        const l = document.createElement('link'); l.id = 'i2b-css'; l.rel = 'stylesheet'; l.href = `assets/css/inattendues-2b.css?v=${CSS_V}`; document.head.appendChild(l);
    }
    function ensure() {
        css();
        if (ext.I2B?.views) return Promise.resolve(true);
        if (!loading) loading = (window.LCNDA_LAZY?.load ? window.LCNDA_LAZY.load('inattendues2b') : Promise.resolve(false)).then(ok => { loading = null; return ok && !!ext.I2B?.views; });
        return loading;
    }
    const FEATS = [
        // Sur le terrain
        ['etiquettes-archives', 'outils', '🏷️', 'Étiquettes QR des archives', 'Étiquettes à coller sur les classeurs, boîtes et cartons d’archives : le code ouvre dans l’app la liste de ce qu’ils contiennent et les fiches liées.', 'etiquette etiquettes qr code boite boites classeur carton cartons archives rangement grenier ou range papiers objets'],
        ['balade-carte-ancienne', 'lieux', '🗺️', 'Balade avec la carte ancienne', 'Ta carte ancienne calée (Cassini, état-major, cadastre) sous ta position sur le téléphone pendant la promenade, avec les lieux de la famille.', 'balade promenade carte ancienne cassini etat major cadastre position gps telephone marcher village'],
        ['jeu-de-piste', 'jouer', '🧭', 'Jeu de piste dans le village', 'Un parcours d’énigmes sur les ancêtres, avec des codes QR à poser ou des étapes à trouver par la position, pour les enfants à une cousinade.', 'jeu piste parcours enigmes village enfants qr position gps cousinade chasse'],
        ['visite-360', 'lieux', '🌐', 'Visite à 360°', 'Les photos sphériques de la maison, de l’église, du village : on tourne dans l’image, avec des points qui mènent aux fiches.', 'visite 360 photo spherique panorama equirectangulaire maison eglise village tourner'],
        // Fêtes et jeux
        ['ecran-cousinade', 'jouer', '📽️', 'L’écran de la cousinade', 'Un seul écran à projeter le jour J : diaporama, arbre qui se remplit des présents, quiz sur les téléphones, livre d’or, résultats.', 'ecran projeter projecteur television cousinade jour diaporama arbre presents quiz livre or resultats'],
        ['livre-or-cousinade', 'jouer', '🖊️', 'Livre d’or de la cousinade', 'Chacun écrit un mot depuis son téléphone sur le réseau de la maison ; tu relis avant de garder, et le livre s’imprime à la fin.', 'livre or cousinade mot message telephone reseau maison invites imprimer'],
        ['album-cousins', 'creer', '🃏', 'L’album des cousins', 'Un album de vignettes à compléter avec les cousins d’aujourd’hui, à imprimer et échanger. Privé : seulement imprimé par toi.', 'album vignettes cousins cousines enfants imprimer echanger collection'],
        ['arbre-3d', 'decouvrir', '🌳', 'L’arbre en 3D', 'L’arbre à l’écran en 3D : on le fait tourner et on s’y promène, branche par branche.', 'arbre 3d trois dimensions tourner promener branche grand ecran'],
        ['air-fredonne', 'memoire', '🎼', 'Noter un air fredonné', 'On chante ou on siffle un air de grand-mère : l’app propose les notes et une partition simple, à corriger, puis à garder (MusicXML, MIDI).', 'air fredonne chanter siffler melodie notes partition musicxml midi chanson grand mere'],
        ['ce-jour-la-commune', 'decouvrir', '📰', 'Ce jour-là dans la commune', 'Pour une date et un village : des liens ↗ vers la presse ancienne numérisée (Gallica, archives départementales), date et commune déjà remplies. Rien n’est copié.', 'journal journaux presse ancienne gallica retronews archives departementales commune date jour mariage deces contexte'],
    ];
    FEATS.forEach(([key, group, icon, title, desc]) => {
        if (F.some(f => f.key === key)) return;
        F.push({key, group, icon, title, desc, render: async (host, Tr) => {
            host.innerHTML = UI().spinner ? UI().spinner(T('On prépare…')) : esc(T('On prépare…'));
            const ok = await ensure();
            if (!ok || !ext.I2B.views[key]) { host.innerHTML = UI().notice ? UI().notice('error', T('Cette page n’a pas pu se charger. Recharge la page.')) : esc(T('Cette page n’a pas pu se charger. Recharge la page.')); return; }
            host.innerHTML = ''; host.classList.add('i2b-page');
            return ext.I2B.views[key](host, Tr);
        }});
    });
    ext.tresorRelated['ce-jour-la-commune'] = [[T('📅 Ce jour-là (la famille)'), () => ext.tresors?.open('ce-jour-la')]];
    ext.tresorRelated['livre-or-cousinade'] = [[T('📽️ L’écran de la cousinade'), () => ext.tresors?.open('ecran-cousinade')]];
    ext.tresorRelated['ecran-cousinade'] = [[T('🖊️ Livre d’or de la cousinade'), () => ext.tresors?.open('livre-or-cousinade')]];
    ext.tresorRelated['jeu-de-piste'] = [[T('🗝️ La chasse au trésor'), () => ext.tresors?.open('chasse')]];
    ext.tresorRelated['air-fredonne'] = [[T('🎶 Les chansons de la famille'), () => ext.tresors?.open('chansons')]];
    ext.tresorRelated['etiquettes-archives'] = [[T('▦ Étiquettes QR des objets'), () => ext.tresors?.open('qr-objets')]];
    const open = key => (ext.tresors?.open ? ext.tresors.open(key) : (location.hash = `#tresors/${key}`));
    ext.i2b = {open, ensure, FEATS: FEATS.map(f => f[0])};

    /* ═════════ ⌘K, 🧭 Je veux… ═════════ */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return [];
        return FEATS.filter(f => w.every(x => fold(`${T(f[3])} ${f[3]} ${f[5]}`).includes(x))).slice(0, 6).map(f => ({label: `${f[2]} ${T(f[3])}`, hint: T('✨ Trésors'), go: () => open(f[0])}));
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('i2b_labels', 'outils', '🏷️', 'Étiqueter mes boîtes d’archives', 'Une étiquette QR par boîte, classeur ou carton : le code ouvre la liste de ce qu’il contient et les fiches liées.', ['Trésors de famille', '🏷️ Étiquettes QR des archives'], {act: ['imprimer', 'faire'], obj: ['liste', 'source'], words: 'etiquette boite classeur carton archives qr', phrases: ['etiqueter mes boites', 'etiquettes pour mes archives'], go: () => open('etiquettes-archives')}),
        H('i2b_walk', 'montrer', '🗺️', 'Me promener avec la carte ancienne', 'La carte ancienne calée sous ta position, avec les lieux de la famille.', ['Trésors de famille', '🗺️ Balade avec la carte ancienne'], {act: ['voir'], obj: ['lieu'], words: 'balade promenade carte ancienne position', phrases: ['marcher avec la carte ancienne'], go: () => open('balade-carte-ancienne')}),
        H('i2b_hum', 'saisir', '🎼', 'Noter un air qu’on chante', 'Chante ou siffle : les notes et une partition simple, à corriger, puis MusicXML ou MIDI.', ['Trésors de famille', '🎼 Noter un air fredonné'], {act: ['ajouter', 'faire'], obj: ['famille'], ro: false, words: 'air chanter siffler partition notes melodie', phrases: ['noter un air', 'ecrire la partition d une chanson'], go: () => open('air-fredonne')}),
        H('i2b_press', 'chercher', '📰', 'Lire les journaux d’un jour dans un village', 'Des liens ↗ vers la presse ancienne numérisée, avec la date et la commune déjà remplies.', ['Trésors de famille', '📰 Ce jour-là dans la commune'], {act: ['trouver', 'lire'], obj: ['lieu', 'mariage'], words: 'journaux presse ancienne gallica jour commune', phrases: ['les journaux du jour de son mariage'], go: () => open('ce-jour-la-commune')}),
        H('i2b_party', 'montrer', '📽️', 'Projeter l’écran de la cousinade', 'Diaporama, arbre des présents, quiz sur les téléphones, livre d’or : un seul écran le jour J.', ['Trésors de famille', '📽️ L’écran de la cousinade'], {act: ['voir'], obj: ['famille'], words: 'cousinade ecran projeter jour', phrases: ['animer la cousinade'], go: () => open('ecran-cousinade')}),
    ]);
})();
