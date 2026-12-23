/* LCNDA — 🖌 Carte à dessiner : CALCULS, RELIEF, CHEMINS, TEMPS, 3D, TERRAIN (fonctions 26 à 35 de docs/design/cartes-separees-qgis.html).
 *  Ce petit fichier est le seul lu à l'ouverture : il pose les entrées dans 🧰 Outils ; tout le reste vient à la demande (LCNDA_LAZY,
 *  app-a-la-demande.js) au premier clic :
 *   · groupe carteCalculs : les moteurs app-carte-*-core.js, heritage-carte-calculs-ui.js (26, 27, 28, 31, 32) et -modele.js (29, 30) ;
 *   · groupe carteTemps : heritage-carte-temps3d-jour.js (33) ; · groupe carte3d : heritage-carte-temps3d-relief.js (34) ;
 *   · groupe carteTerrain : heritage-carte-calculs-terrain.js (35).
 *  Caché en mode simple et en consultation (sauf la vue 3D, qui ne change rien). Textes : assets/i18n/src/carte-calculs-3d.tsv.
 *  Styles : assets/css/carte-calculs.css. Essai : tests/test-carte-calculs-3d.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI || {}, C = () => ext.carteLibre;
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!root.LCNDA_GUEST;
    const simple = () => !!ext.modeSimple?.isOpen?.();
    /** le module à la demande, puis fn(module) ; un message clair s'il ne vient pas */
    async function need(group, key) {
        if (ext[key]) return ext[key];
        await root.LCNDA_LAZY?.load?.(group); if (!ext[key]) throw new Error(T('Ces outils n’ont pas pu se charger. Réessaie.'));
        return ext[key];
    }
    async function call(tool, group, key, fn, write = true) {
        if (write && (tool?.ro || kiosk())) { A().toast?.(T('Mode consultation : rien ne peut être modifié.')); return null; }
        try { const m = await need(group, key); return await m[fn](tool); } catch (e) { A().toast?.(e.message || String(e), 'error'); return null; }
    }
    /** les outils : [clé, icône, nom, aide, groupe, module, fonction] */
    const CALCS = [
        ['formes', '✂️', 'Contour serré, regrouper, triangles, centres…', 'enveloppe creuse, dissoudre par une colonne, Delaunay, centres des zones', 'openShapes'],
        ['stats', '📈', 'Est-ce un hasard ? Statistiques sur la carte…', 'ressemblances, groupes, points chauds, ellipse, expliqués en français', 'openStats'],
        ['krige', '🌫️', 'Estimer entre les points, avec l’incertitude (krigeage)…', 'on voit où l’estimation est fragile', 'openKrige'],
        ['relief', '⛰️', 'Calculs sur le relief…', 'versants au soleil, moyenne par zone, reclassement', 'openRaster'],
        ['bassin', '💧', 'Bassin versant depuis un point…', 'd’où vient l’eau qui passe ici', 'openWatershed'],
        ['chemins', '🛣️', 'Chemins et zones de temps sur tes routes…', 'plus court chemin, « à une heure de marche »', 'openRoutes'],
    ];
    const advItems = tool => [
        {icon: '🔗', label: T('Modeleur : relier des boîtes…'), help: T('un travail d’une heure rejoué en un clic, avec l’historique'), run: () => call(tool, 'carteCalculs', 'carteModele', 'openModel')},
        {icon: '⌨️', label: T('Petits programmes…'), help: T('des commandes de la carte, gardées ; ni fichiers, ni internet'), run: () => call(tool, 'carteCalculs', 'carteModele', 'openScript')}];
    function menu(tool) {
        const btn = tool.el.querySelector('[data-cl-cmd="tools"]');
        const items = [...CALCS.map(([, icon, label, help, fn]) => ({icon, label: T(label), help: T(help), run: () => call(tool, 'carteCalculs', 'carteCalculsUi', fn)})), '-', ...advItems(tool),
            {icon: '🕘', label: T('Historique des calculs…'), help: T('ce qui a été calculé sur cette carte, et avec quels réglages'), run: () => call(tool, 'carteCalculs', 'carteModele', 'openHistory', false)}];
        if (UI().menuAt && btn) UI().menuAt(btn, items, {title: T('🧮 Calculs avancés ▸')}); else items[0].run();
    }
    function install() {
        const CL = C(); if (!CL?.addHook || install.done) return !!install.done; install.done = true;
        const reg = (key, icon, label, hint, run) => CL.registerTool(key, {label, icon, hint, run: (spec, {tool} = {}) => { if (tool) run(tool); return null; }});
        if (!simple()) {
            reg('cc-calculs', '🧮', 'Calculs avancés ▸', 'formes, statistiques, krigeage, relief, chemins, modeleur', menu);
            reg('cc-temps', '⏱️', 'Temps au jour près…', 'siècle, année, mois, jour ou heure ; les dates imprécises restent imprécises', t => call(t, 'carteTemps', 'carteTempsJour', 'openTime'));
            reg('cc-3d', '🏔️', 'Ta carte en 3D ou sur un globe…', 'toutes les couches posées sur le relief', t => call(t, 'carte3d', 'carte3d', 'open3d', false));
            reg('cc-terrain', '📍', 'Carte de terrain (téléphone)…', 'relever des croix et des tombes sur place, avec photo', t => call(t, 'carteTerrain', 'carteTerrain', 'openTerrain'));
        }
        // une carte enregistrée avec un curseur au jour près : ses règles sont lues avant de dessiner (aperçu, export, ouverture)
        const wants = s => !!(s?.time?.on && s.time.unit) && !ext.carteTempsJour;
        CL.addHook('prepare', s => (wants(s) ? need('carteTemps', 'carteTempsJour').catch(() => {}) : null));
        CL.addHook('draw', tool => { if (wants(tool.spec()) && !tool.__ctWait) { tool.__ctWait = 1; need('carteTemps', 'carteTempsJour').then(() => { if (tool.el.isConnected) tool.drawMap(); }).catch(() => {}); } });
        return true;
    }
    ext.carteCalculs = {need, call, advItems, menu, install, CALCS};
    if (!install()) { document.addEventListener('lcnda:carte-libre-ready', install, {once: true}); document.addEventListener('DOMContentLoaded', () => install()); }
})();
