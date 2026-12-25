/* LCNDA — 🧩 Fond des pages (Réglages → Thème et couleurs ; maquette validée docs/design/fond-des-pages.html).
 *
 * Ce qu'on voit derrière les blocs : 61 fonds rangés en 5 groupes repliables (▸/▾ ; fermés au départ, sauf celui du fond choisi) :
 *   Papiers (15 : uni, papier, grain, vergé, kraft, parchemin, papier japonais, papier calque, lin, toile, marbré, aquarelle, pastel doux, dégradé, halo),
 *   Lignes et grilles (14 : petits carreaux = le départ, pointillés, lignes, carnet à points, cahier ligné, cahier d'écolier, registre,
 *   papier à musique, millimétré, graphe isométrique, plan d'architecte, petites croix, hachures, rayures tennis),
 *   Motifs (18 : tomettes, nid d'abeille, damier, vichy, mosaïque, pois, chevrons, arlequin, écailles, vagues japonaises, étoiles,
 *   point de croix, rayures fleuries, toile de Jouy, rinceaux façon William Morris, dentelle, carreaux de ciment, parquet),
 *   Matières et ambiances (8 : liège, bois clair, carton ondulé, écorce, sable, sombre, ardoise, nuit étoilée),
 *   Images et filigranes (6 : arbre, herbier, cartes anciennes, rose des vents, constellation, ma photo), et « Mes fonds ».
 * UN SEUL CATALOGUE pour les pages et les tableaux (heritage-boards-fonds.js : mêmes noms, mêmes groupes, « Mes fonds » partagés ;
 *   pickerHtml / paintThumbs / pickerKeys / mineMenu servent aux deux) : seule l'intensité change — très pâle ici, normale sur un tableau
 *   (BOARD_BASE : la couleur du support sur un tableau ; BOARD_DARK : sombre, ardoise, nuit étoilée — sur une page, une teinte très pâle).
 * Tous très pâles, de la couleur du motif choisie (en sombre : le motif s'éclaircit tout seul) ; la taille du motif, son intensité, sa couleur, et les pages concernées.
 * Gardé dans 'genealogie-design' avec le reste de Thème et couleurs (champs cachés du formulaire #design-form :
 * bgKind, bgSize, bgInt, bgColor, bgWhere, bgBlur ; « grid » = 'off' pour Uni, comme avant) : il voyage avec les
 * réglages enregistrés et le défaut du site. La photo n'y est pas (trop lourde) : 'genealogie-bg-photo', sur cet
 * ordinateur ; sans elle (autre ordinateur, défaut du site), le fond est uni.
 * ✏️ Créer mon fond : « Vierge » ou « À partir de… » un fond ; une tuile SVG répétée (taille, couleurs ou currentColor,
 * opacité plafonnée à 25 %, échelle, rotation, quinconce), dessinée dans un petit éditeur (formes simples, grille, aperçu).
 * « 📚 Depuis la bibliothèque de formes » : une forme du sélecteur commun (shape-picker.js) devient le motif répété de la tuile
 * (taille, espacement, rotation, rempli ou contour, opacité plafonnée, quinconce) ; le résultat est un fond à moi comme les autres.
 * Gardés dans 'genealogie-fonds-perso' (JSON [{id, nom, svg, r: {sc, rot, dec, op}}]) : bgKind = 'perso:<id>'.
 * Le SVG est assaini par liste blanche (cleanSvg ; même règle côté serveur : lib/fonds_perso.php), 16 Ko au plus.
 * Pose sur <html> : data-lc-bg + --lc-bg-img / --lc-bg-size (designs.css), data-lc-bgoff (pages décochées) ;
 * app.js pose data-page-ouverte (la page ouverte).
 * 🌈 Dégradé derrière le motif (✏️ Nouveau fond ; maquette docs/design/fond-degrade.html) : le champ g d'un fond à moi, dessiné et revérifié
 *   par le moteur commun app-fond-degrade.js (window.LCNDA_GRAD, le même que le design des arbres) ; posé derrière la tuile.
 * 📑 Fonds par onglet : 'genealogie-fonds-onglets' = {module: fond} ; le fond d'un onglet passe devant le fond général
 *   (« 🌍 Appliquer partout » ou « 📑 Seulement sur cet onglet : … » au-dessus de la grille et dans ✏️ Mes fonds ; ✕ Retirer, ↶ Annuler).
 *   La Carte aussi : autour de la carte (barre d'outils, filtres), jamais sur les tuiles (fond-degrade.css).
 * Priorités (validées) : Accessibilité → Contraste élevé et « Une chose à la fois » mettent un fond uni ; sur une fiche,
 * le grain du style « Papier ancien » passe devant. Le cadre le dit.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const PHOTO_KEY = 'genealogie-bg-photo';
    const KINDS = [
        ['carreaux', 'Petits carreaux', 'comme aujourd’hui'], ['uni', 'Uni', 'rien derrière, le plus calme'], ['points', 'Pointillés', 'une grille de petits points'],
        ['ligne', 'Cahier ligné', 'lignes et marge rouge'], ['milli', 'Papier millimétré', 'fin, trait plus fort tous les 5'], ['grain', 'Grain de papier', 'va bien avec « Archive papier »'],
        ['toile', 'Toile', 'tissage léger, album de famille'], ['degrade', 'Dégradé', 'du papier vers la couleur'],
        ['registre', 'Registre', 'lignes et double marge, comme l’état civil'], ['verge', 'Papier vergé', 'fines rayures des vieux papiers'], ['arbre', 'Arbre en filigrane', 'de petites branches, très pâles'],
        ['cartes', 'Cartes anciennes', 'courbes de niveau, esprit voyages'], ['tomettes', 'Tomettes', 'hexagones de la maison de famille'], ['halo', 'Halo', 'bords à peine teintés, vieille photo'],
        ['photo', 'Ma photo', 'pâle et floutée derrière'],
        // les fonds en plus (tous très pâles)
        ['kraft', 'Papier kraft', 'brun chaud, fibres fines'], ['parchemin', 'Parchemin', 'nuages doux, bords un peu dorés'], ['japon', 'Papier japonais', 'longues fibres claires'],
        ['lin', 'Lin', 'fils croisés, un peu irréguliers'], ['marbre', 'Papier marbré', 'veines légères'], ['aquarelle', 'Aquarelle', 'quelques taches douces'],
        ['bullet', 'Carnet à points', 'un point tous les 5 mm'], ['musique', 'Papier à musique', 'des portées de cinq lignes'], ['iso', 'Graphe isométrique', 'des triangles, pour dessiner en 3D'],
        ['plan', 'Plan d’architecte', 'quadrillage bleuté, croix aux coins'], ['tennis', 'Rayures tennis', 'fines rayures espacées'],
        ['damier', 'Damier', 'cases à peine teintées'], ['pois', 'Pois', 'petits ronds en quinconce'], ['chevrons', 'Chevrons', 'zigzags, point de Hongrie'],
        ['arlequin', 'Arlequin', 'losanges alternés'], ['ecailles', 'Écailles', 'demi-cercles en rangées'], ['seigaiha', 'Vagues japonaises', 'éventails de vagues (seigaiha)'],
        ['etoiles', 'Étoiles', 'quelques étincelles discrètes'], ['jouy', 'Toile de Jouy', 'brins fleuris, très pâles'], ['morris', 'Rinceaux', 'feuillages, façon William Morris'],
        ['dentelle', 'Dentelle', 'rosaces ajourées'], ['ciment', 'Carreaux de ciment', 'fleurs et cercles des vieilles cuisines'], ['parquet', 'Parquet', 'lames décalées'],
        ['herbier', 'Herbier', 'feuilles séchées en filigrane'], ['boussole', 'Rose des vents', 'une boussole en filigrane'], ['constellation', 'Constellation', 'étoiles reliées par des traits fins'],
        // un seul catalogue pour les pages et les tableaux (heritage-boards-fonds.js) : les fonds des tableaux, et d'autres en plus
        ['papier', 'Papier', 'crème doux, comme une feuille ancienne'], ['calque', 'Papier calque', 'voile bleuté, fibres légères'], ['pastel', 'Pastel doux', 'rose, vert d’eau et bleu, en fondu'],
        ['traits', SENS('Lignes', 'lines'), 'de simples lignes horizontales'], ['seyes', 'Cahier d’écolier', 'grands carreaux et marge rouge (Seyès)'], ['croix', 'Petites croix', 'des petits + bien alignés'],
        ['hachures', 'Hachures', 'fines diagonales'],
        ['vichy', 'Vichy', 'carreaux de nappe, croisés'], ['abeille', 'Nid d’abeille', 'petites alvéoles régulières'], ['mosaique', 'Mosaïque', 'petits carreaux posés à la main'],
        ['pointcroix', 'Point de croix', 'une broderie de petits x'], ['rayfleurs', 'Rayures fleuries', 'papier peint à fleurettes'],
        ['liege', 'Liège', 'le panneau d’affichage'], ['sombre', 'Sombre', 'gris ardoise et points clairs (pâle sur les pages)'], ['ardoise', 'Ardoise', 'vert sombre, traces de craie (pâle sur les pages)'],
        ['nuit', 'Nuit étoilée', 'bleu nuit, petites étoiles (pâle sur les pages)'], ['bois', 'Bois clair', 'veinures douces'], ['carton', 'Carton ondulé', 'cannelures régulières'],
        ['ecorce', 'Écorce', 'fibres en long'], ['sable', 'Sable', 'grain fin et chaud']];
    /** les groupes de la grille (▸/▾) : fermés au départ, sauf celui du fond choisi */
    const GROUPS = [
        ['papiers', 'Papiers', ['uni', 'papier', 'grain', 'verge', 'kraft', 'parchemin', 'japon', 'calque', 'lin', 'toile', 'marbre', 'aquarelle', 'pastel', 'degrade', 'halo']],
        ['lignes', 'Lignes et grilles', ['carreaux', 'points', 'traits', 'bullet', 'ligne', 'seyes', 'registre', 'musique', 'milli', 'iso', 'plan', 'croix', 'hachures', 'tennis']],
        ['motifs', 'Motifs', ['tomettes', 'abeille', 'damier', 'vichy', 'mosaique', 'pois', 'chevrons', 'arlequin', 'ecailles', 'seigaiha', 'etoiles', 'pointcroix', 'rayfleurs', 'jouy', 'morris', 'dentelle', 'ciment', 'parquet']],
        ['matieres', 'Matières et ambiances', ['liege', 'bois', 'carton', 'ecorce', 'sable', 'sombre', 'ardoise', 'nuit']],
        ['images', 'Images et filigranes', ['arbre', 'herbier', 'cartes', 'boussole', 'constellation', 'photo']]];
    /** sur un tableau (heritage-boards-fonds.js) : la couleur du support (les pages gardent leur papier : là, ces fonds restent très pâles)
     *  et ceux qui sont foncés (le motif y est clair, comme en mode sombre) */
    const BOARD_BASE = {papier: '#fbf6ea', liege: '#c9a46b', sombre: '#1e2227', ardoise: '#2f4a3c', nuit: '#151a2e', kraft: '#d9bd96', parchemin: '#f3e6c4', lin: '#ece6da',
        bois: '#ecd9bc', carton: '#d9bc92', ecorce: '#c9ad8c', sable: '#f1e4c8', calque: '#eef3f7', japon: '#f7f3ea', pastel: '#fdf6f7'};
    const BOARD_DARK = new Set(['sombre', 'ardoise', 'nuit']);
    // 🌐 les textes avec des {variables} (le reste de l'écran est traduit tout seul)
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const SIZES = {s: 18, m: 28, l: 44};
    const COLORS = [['avant', '#0066cc', 'Bleu pâle (comme avant)'], ['gris', '#3c3c3c', 'Gris neutre'], ['principale', '', 'Couleur principale (suit l’Apparence)'], ['sepia', '#8b5a2b', 'Sépia'], ['theme', '', 'Les traits de mon thème (✎ Mes thèmes)']];
    const AREAS = [['dash', 'Tableau de bord', ['dashboard']], ['fiche', 'Personnes et fiches', ['personnes']], ['graph', 'Graphiques et arbres', ['graphiques']],
        ['listes', 'Listes et recherche', ['listes', 'recherche']], ['enq', 'Enquêtes et tableaux', ['enquetes']], ['reg', 'Réglages', ['maintenance']]];
    const HEX = /^#[0-9a-f]{6}$/i;
    const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');

    /** les réglages, nettoyés (valeurs connues seulement : elles vont dans des styles) */
    function read(d = readDesign()) {
        const kind = d.grid === 'off' ? 'uni' : KINDS.some(k => k[0] === d.bgKind) || (/^perso:[a-z0-9]{4,24}$/.test(d.bgKind || '') && persoGet(d.bgKind)) ? d.bgKind : 'carreaux'; // « grid: off » (Uni, et les anciens réglages) passe devant ; le cadre écrit toujours les deux d'accord
        const int = Math.round(Number(d.bgInt)); const blur = Math.round(Number(d.bgBlur));
        const where = String(d.bgWhere || '').split(/\s+/).filter(w => AREAS.some(a => a[0] === w));
        return {kind, size: SIZES[d.bgSize] ? d.bgSize : 'm', int: int >= 1 && int <= 10 ? int : 4,
            color: COLORS.some(c => c[0] === d.bgColor) || HEX.test(d.bgColor || '') ? d.bgColor : 'avant', off: where, blur: blur >= 0 && blur <= 20 ? blur : 10};
    }
    function readDesign() { try { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch (_) { return {}; } }
    const isDefault = F => F.kind === 'carreaux' && F.size === 'm' && F.int === 4 && F.color === 'avant';
    const photo = () => { try { return localStorage.getItem(PHOTO_KEY) || ''; } catch (_) { return ''; } };

    /** la couleur du motif, en « r,g,b » */
    function rgbOf(F, ctx) {
        if (ctx.dark) return '255,255,255'; // en sombre, le motif s'éclaircit tout seul
        if (HEX.test(F.color)) return hexRgb(F.color);
        if (F.color === 'principale') return hexRgb(HEX.test(ctx.blue || '') ? ctx.blue : '#0066cc');
        if (F.color === 'theme') return hexRgb(HEX.test(ctx.line || '') ? ctx.line : '#111111');
        return hexRgb((COLORS.find(c => c[0] === F.color) || COLORS[0])[1]);
    }
    /** le fond : {img, size} (img = 'none' pour uni) ; small = les vignettes des cartes */
    function bgOf(F, ctx, kind = F.kind, small = false) {
        const c = rgbOf(F, ctx), z = small ? Math.round(SIZES[F.size] * .7) : SIZES[F.size], a = .035 * F.int / 4; // 4 = comme avant (.035)
        const rgba = (k = 1) => `rgba(${c},${Math.min(1, a * k).toFixed(3)})`;
        const ink = rgba; // les tuiles SVG (TILES) : la même encre
        switch (kind) {
            case 'carreaux': return {img: `linear-gradient(${rgba()} 1px, transparent 1px), linear-gradient(90deg, ${rgba()} 1px, transparent 1px)`, size: `${z}px ${z}px`};
            case 'points': return {img: `radial-gradient(${rgba(4)} 1.1px, transparent 1.6px)`, size: `${Math.round(z * .6)}px ${Math.round(z * .6)}px`};
            case 'ligne': { const m = small ? 18 : 46, red = `rgba(220,70,70,${Math.min(1, a * 5).toFixed(3)})`; return {img: `linear-gradient(90deg, transparent ${m}px, ${red} ${m}px, ${red} ${m + 2}px, transparent ${m + 2}px), linear-gradient(transparent ${z - 1}px, ${rgba(2.5)} ${z - 1}px)`, size: `100% 100%, 100% ${z}px`}; }
            case 'milli': { const f = Math.max(4, Math.round(z / 5)); return {img: `linear-gradient(${rgba(2.2)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(2.2)} 1px, transparent 1px), linear-gradient(${rgba(.8)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(.8)} 1px, transparent 1px)`, size: `${f * 5}px ${f * 5}px, ${f * 5}px ${f * 5}px, ${f}px ${f}px, ${f}px ${f}px`}; }
            case 'grain': { const noise = `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${ctx.dark ? 1 : .45} 0 0 0 0 ${ctx.dark ? 1 : .35} 0 0 0 0 ${ctx.dark ? 1 : .2} 0 0 0 ${Math.min(1, a * 6).toFixed(2)} 0'/></filter><rect width='160' height='160' filter='url(#n)'/></svg>`;
                return {img: `radial-gradient(${rgba(2.2)} 1px, transparent 1.2px), url("data:image/svg+xml;utf8,${encodeURIComponent(noise)}")`, size: `${Math.max(4, Math.round(z * .22))}px ${Math.max(4, Math.round(z * .22))}px, 160px 160px`}; }
            case 'toile': { const s = Math.max(4, Math.round(z / 5)); return {img: `repeating-linear-gradient(45deg, ${rgba(1.6)} 0 1px, transparent 1px ${s}px), repeating-linear-gradient(-45deg, ${rgba(1.6)} 0 1px, transparent 1px ${s}px)`, size: 'auto'}; }
            case 'degrade': return {img: `linear-gradient(180deg, transparent 0%, ${rgba(4)} 100%)`, size: '100% 100%'};
            case 'registre': { const m = small ? 14 : 38, ink = rgba(4); return {img: `linear-gradient(90deg, transparent ${m}px, ${ink} ${m}px, ${ink} ${m + 1}px, transparent ${m + 1}px, transparent ${m + 4}px, ${ink} ${m + 4}px, ${ink} ${m + 5}px, transparent ${m + 5}px), linear-gradient(transparent ${z - 1}px, ${rgba(2.5)} ${z - 1}px)`, size: `100% 100%, 100% ${z}px`}; }
            case 'verge': { const v = Math.max(3, Math.round(z / 9)); return {img: `linear-gradient(90deg, transparent ${z * 3 - 1}px, ${rgba(2.6)} ${z * 3 - 1}px), repeating-linear-gradient(0deg, ${rgba(1.1)} 0 1px, transparent 1px ${v}px)`, size: `${z * 3}px 100%, auto`}; }
            case 'halo': return {img: `radial-gradient(ellipse at center, transparent 45%, ${rgba(5)} 100%)`, size: '100% 100%'};
            case 'photo': { const url = small ? (photo() || DEMO) : (blurred.url || ''); if (!url) return {img: 'none', size: 'auto'};
                const veil = `color-mix(in srgb, var(--paper, #fff) ${Math.round(96 - F.int * 6)}%, transparent)`; return {img: `linear-gradient(${veil}, ${veil}), url("${url}")`, size: 'cover', photo: true}; }
            // ── les papiers en plus ──
            case 'kraft': { const q = ctx.dark ? a * .5 : a, w = hue(F, ctx, '150,105,55', '255,226,190'), t = `rgba(${w},${Math.min(1, q * 2.6).toFixed(3)})`;
                return {img: `${noiseUrl(180, '.85', 2, w, q * 7)}, ${noiseUrl(240, '.012 .35', 2, w, q * 5, 7)}, linear-gradient(${t}, ${t})`, size: '180px 180px, 240px 240px, auto'}; }
            case 'parchemin': { const q = ctx.dark ? a * .5 : a, w = hue(F, ctx, '170,128,64', '255,236,200'), t = `rgba(${w},${Math.min(1, q * 1.4).toFixed(3)})`;
                return {img: `radial-gradient(ellipse at center, transparent 55%, rgba(${w},${Math.min(1, q * 4).toFixed(3)}) 100%), ${noiseUrl(420, '.009', 3, w, q * 6, 3)}, linear-gradient(${t}, ${t})`, size: '100% 100%, 420px 420px, auto'}; }
            case 'japon': { const T0 = 240, rnd = prng(11), fib = Array.from({length: 14}, () => { const x = rnd() * T0, y = rnd() * T0, l = 30 + rnd() * 70, d = (rnd() - .5) * 18;
                    return `M${r1(x)} ${r1(y)}q${r1(l / 2)} ${r1(d)} ${r1(l)} ${r1(d / 3)}`; }).join('');
                return {img: `${svgUrl(T0, T0, `<path d='${fib}' fill='none' stroke='${ink(2.6)}' stroke-width='.6' stroke-linecap='round'/>`)}, ${noiseUrl(T0, '.006 .09', 3, hue(F, ctx, '120,110,95', '255,255,255'), a * 3.5, 5)}`, size: `${T0}px ${T0}px, ${T0}px ${T0}px`}; }
            case 'lin': return {img: `repeating-linear-gradient(0deg, ${rgba(.9)} 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, ${rgba(.8)} 0 1px, transparent 1px 4px), ${noiseUrl(200, '.008 .45', 2, c, a * 3, 9)}`, size: 'auto, auto, 200px 200px'};
            case 'marbre': { const T0 = 360, k = Math.min(1, a * 5), m = ctx.dark ? [1, 1, 1] : c.split(',').map(v => (v / 255).toFixed(3));
                const f = `<filter id='m' x='0' y='0' width='100%' height='100%'><feTurbulence type='turbulence' baseFrequency='.006 .012' numOctaves='4' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${m[0]} 0 0 0 0 ${m[1]} 0 0 0 0 ${m[2]} ${(-k * 4).toFixed(3)} 0 0 0 ${k.toFixed(3)}'/></filter>`;
                return {img: svgUrl(T0, T0, `${f}<rect width='${T0}' height='${T0}' filter='url(#m)'/>`), size: `${T0}px ${T0}px`}; }
            case 'aquarelle': { const w = hue(F, ctx, '200,120,130', '255,220,230'), sp = (x, y, r, col, k) => `radial-gradient(circle at ${x}% ${y}%, rgba(${col},${Math.min(1, a * k).toFixed(3)}) 0, rgba(${col},${Math.min(1, a * k * .4).toFixed(3)}) ${r * .6}%, transparent ${r}%)`;
                return {img: [sp(12, 18, 26, c, 3.2), sp(82, 26, 22, w, 2.6), sp(68, 82, 30, c, 2.4), sp(22, 78, 18, w, 2.2), sp(48, 48, 14, c, 1.4)].join(', '), size: '100% 100%'}; }
            // ── lignes et grilles en plus ──
            case 'plan': { const f = Math.max(4, Math.round(z / 2.8)), b = hue(F, ctx, '30,95,200', '170,205,255'), L = k => `rgba(${b},${Math.min(1, a * k).toFixed(3)})`, M = f * 5;
                return {img: `${svgUrl(M, M, `<path d='M${M / 2 - 3} 0.5h6M0.5 ${M / 2 - 3}v6' stroke='${L(4)}' fill='none'/>`)}, linear-gradient(${L(2.4)} 1px, transparent 1px), linear-gradient(90deg, ${L(2.4)} 1px, transparent 1px), linear-gradient(${L(.9)} 1px, transparent 1px), linear-gradient(90deg, ${L(.9)} 1px, transparent 1px), linear-gradient(${L(1.2)}, ${L(1.2)})`,
                    size: `${M}px ${M}px, ${M}px ${M}px, ${M}px ${M}px, ${f}px ${f}px, ${f}px ${f}px, auto`}; }
            case 'tennis': { const s = Math.round(z * 1.1); return {img: `repeating-linear-gradient(90deg, ${rgba(3)} 0 1px, transparent 1px 4px, ${rgba(3)} 4px 5px, transparent 5px ${s}px)`, size: 'auto'}; }
            // ── les fonds venus des tableaux, et les autres en plus (un seul catalogue) : une teinte très pâle + un motif ──
            case 'papier': case 'calque': case 'bois': case 'sable': case 'ecorce': case 'liege': case 'sombre': case 'ardoise': case 'nuit': case 'carton': {
                const H = {papier: ['214,190,140', '255,240,210', 1.6], calque: ['120,150,180', '210,230,255', 1.4], bois: ['190,140,80', '255,225,180', 1.4], sable: ['200,170,110', '255,236,200', 1.4],
                    ecorce: ['130,100,70', '235,215,190', 1.8], liege: ['190,150,95', '255,230,190', 1.8], sombre: ['40,44,52', '210,215,225', 2], ardoise: ['47,74,60', '200,230,210', 2.2],
                    nuit: ['21,26,46', '200,210,255', 2], carton: ['180,140,90', '255,225,185', 1.4]}[kind];
                const q = ctx.dark ? a * .6 : a, w = hue(F, ctx, H[0], H[1]), t = `rgba(${w},${Math.min(1, q * H[2]).toFixed(3)})`, tint = `linear-gradient(${t}, ${t})`;
                const L = {papier: [noiseUrl(200, '.8', 2, w, q * 3)], calque: [noiseUrl(260, '.004 .18', 2, w, q * 4, 5)], bois: [noiseUrl(320, '.003 .09', 3, w, q * 6, 8)],
                    sable: [noiseUrl(160, '.95', 2, w, q * 5, 2)], ecorce: [noiseUrl(240, '.08 .006', 3, w, q * 6, 6)],
                    carton: [`linear-gradient(90deg, rgba(${w},${Math.min(1, q * 3).toFixed(3)}) 0 2px, transparent 2px)`]}[kind];
                if (L) return {img: [...L, tint].join(', '), size: kind === 'carton' ? `${Math.max(5, Math.round(z / 4))}px 100%, auto` : `${{papier: 200, calque: 260, bois: 320, sable: 160, ecorce: 240}[kind]}px ${{papier: 200, calque: 260, bois: 320, sable: 160, ecorce: 240}[kind]}px, auto`};
                const T2 = TILES[kind](z, ink); return {img: `${svgUrl(T2.w, T2.h, T2.b)}, ${tint}`, size: `${r1(T2.w)}px ${r1(T2.h)}px, auto`}; }
            case 'pastel': { const P = ctx.dark ? ['255,215,225', '210,245,235', '215,225,255'] : ['240,150,165', '120,190,170', '140,165,235'], q = (k = 2.4) => Math.min(1, a * k).toFixed(3);
                return {img: `linear-gradient(135deg, rgba(${P[0]},${q()}), rgba(${P[1]},${q()}) 50%, rgba(${P[2]},${q()}))`, size: '100% 100%'}; }
            case 'traits': return {img: `linear-gradient(${rgba(2.5)} 1px, transparent 1px)`, size: `100% ${z}px`};
            case 'seyes': { const G = Math.max(16, Math.round(z * 1.15 / 4) * 4), m = small ? 18 : 46, red = `rgba(${ctx.dark ? '255,180,180' : '220,70,70'},${Math.min(1, a * 5).toFixed(3)})`;
                return {img: `linear-gradient(90deg, transparent ${m}px, ${red} ${m}px, ${red} ${m + 1}px, transparent ${m + 1}px), linear-gradient(${rgba(2.6)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(2.6)} 1px, transparent 1px), linear-gradient(${rgba(1)} 1px, transparent 1px)`,
                    size: `100% 100%, ${G}px ${G}px, ${G}px ${G}px, 100% ${G / 4}px`}; }
            default: {
                if (String(kind).startsWith('perso:')) { const p = persoGet(kind); return p ? persoBg(p, F, ctx, small) : {img: 'none', size: 'auto'}; }
                const T1 = TILES[kind]; if (!T1) return {img: 'none', size: 'auto'};
                const t = T1(z, ink); return {img: svgUrl(t.w, t.h, t.b), size: `${r1(t.w)}px ${r1(t.h)}px`};
            }
        }
    }
    const r1 = v => +(+v).toFixed(1);
    /** une couleur à part (kraft, parchemin, plan, aquarelle) quand on garde « Bleu pâle (comme avant) » ; sinon la couleur du motif */
    const hue = (F, ctx, light, dark) => (F.color === 'avant' ? (ctx.dark ? dark : light) : rgbOf(F, ctx));
    /** un bruit très pâle (papiers) : une tuile SVG, sans rien charger */
    const noiseUrl = (T0, freq, oct, rgb, al, seed = 1) => { const m = String(rgb).split(',').map(v => (v / 255).toFixed(3));
        return svgUrl(T0, T0, `<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' seed='${seed}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${m[0]} 0 0 0 0 ${m[1]} 0 0 0 0 ${m[2]} 0 0 0 ${Math.min(1, al).toFixed(3)} 0'/></filter><rect width='${T0}' height='${T0}' filter='url(#n)'/>`); };
    /** un hasard toujours le même (les fibres du papier japonais) */
    const prng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    /** les éventails des vagues japonaises : seule la partie visible de chaque arc (les éventails de devant cachent ceux de derrière) */
    function fans(r, rings, W, H) {
        const out = [], front = (x, y, cx, cy) => [[cx - r, cy + r / 2], [cx + r, cy + r / 2], [cx, cy + r]].some(([qx, qy]) => Math.hypot(x - qx, y - qy) < r - .05);
        for (let j = -1; j <= Math.ceil(H / (r / 2)) + 2; j++) for (let i = -1; i <= Math.ceil(W / (2 * r)) + 1; i++) {
            const cx = 2 * r * i + (j & 1 ? r : 0), cy = j * r / 2;
            if (cy < 0 || cy - r > H || cx + r < 0 || cx - r > W) continue;
            for (const k of rings) { let run = [];
                const flush = () => { if (run.length > 1) out.push('M' + run.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')); run = []; };
                for (let s = 0; s <= 24; s++) { const th = Math.PI + Math.PI * s / 24, x = cx + r * k * Math.cos(th), y = cy + r * k * Math.sin(th); if (front(x, y, cx, cy)) flush(); else run.push([x, y]); }
                flush(); }
        }
        return out.join('');
    }
    /** les fonds dessinés en tuile SVG : (z = taille du motif, ink(k) = l'encre, k fois l'intensité) → {w, h, b}
     *  Chaque élément n'a qu'une encre (« À partir de… » la remplace par currentColor et une opacité). */
    const TILES = {
        // ceux-là ont leur dégradé CSS (bgOf) : la tuile ne sert qu'à « ✏️ Créer mon fond → À partir de… »
        carreaux: z => ({w: z, h: z, b: `<path d='M0 .5H${z}M.5 0V${z}' fill='none' stroke='currentColor' stroke-opacity='.5'/>`}),
        points: (z, ink) => { const s = Math.round(z * .6); return {w: s, h: s, b: `<circle cx='${s / 2}' cy='${s / 2}' r='1.1' fill='${ink(4)}'/>`}; },
        milli: (z, ink) => { const f = Math.max(4, Math.round(z / 5)), M = f * 5, l = []; for (let i = 1; i < 5; i++) l.push(`M0 ${i * f + .5}H${M}M${i * f + .5} 0V${M}`);
            return {w: M, h: M, b: `<path d='${l.join('')}' fill='none' stroke='${ink(.8)}'/><path d='M0 .5H${M}M.5 0V${M}' fill='none' stroke='${ink(2.2)}'/>`}; },
        arbre: (z, ink) => { const t = z * 4;
            return {w: t, h: t, b: `<g fill='none' stroke='${ink(4.5)}' stroke-width='1.2' stroke-linecap='round'><path d='M${t * .25} ${t * .62}V${t * .4}M${t * .25} ${t * .5}L${t * .15} ${t * .42}M${t * .25} ${t * .46}L${t * .34} ${t * .36}M${t * .15} ${t * .42}L${t * .1} ${t * .37}M${t * .34} ${t * .36}L${t * .38} ${t * .3}'/><path d='M${t * .75} ${t * .12}V${t * -.1}M${t * .75} ${t * .02}L${t * .66} ${t * -.05}M${t * .75} ${t * -.02}L${t * .84} ${t * -.1}' transform='translate(0 ${t * .5})'/></g><g fill='${ink(4.5)}'><circle cx='${t * .1}' cy='${t * .36}' r='1.6'/><circle cx='${t * .38}' cy='${t * .29}' r='1.6'/><circle cx='${t * .25}' cy='${t * .39}' r='1.6'/><circle cx='${t * .66}' cy='${t * .44}' r='1.6'/><circle cx='${t * .84}' cy='${t * .4}' r='1.6'/></g>`}; },
        cartes: (z, ink) => { const t = z * 6, d = k => `M0 ${r1(t * k)} C${r1(t * .25)} ${r1(t * (k - .08))} ${r1(t * .5)} ${r1(t * (k + .1))} ${r1(t * .75)} ${r1(t * (k - .03))} S${t} ${r1(t * k)} ${t} ${r1(t * k)}`;
            return {w: t, h: t, b: `<g fill='none' stroke='${ink(3.5)}' stroke-width='1'>${[.12, .3, .48, .66, .84].map(k => `<path d='${d(k)}'/>`).join('')}<ellipse cx='${r1(t * .7)}' cy='${r1(t * .38)}' rx='${r1(t * .09)}' ry='${r1(t * .05)}'/><ellipse cx='${r1(t * .7)}' cy='${r1(t * .38)}' rx='${r1(t * .04)}' ry='${r1(t * .022)}'/></g>`}; },
        tomettes: (z, ink) => { const r = z * .6, w = r * Math.sqrt(3), h = r * 3, hx = (cx, cy) => `M${[0, 1, 2, 3, 4, 5].map(i => { const an = Math.PI / 3 * i + Math.PI / 6; return `${(cx + r * Math.cos(an)).toFixed(1)} ${(cy + r * Math.sin(an)).toFixed(1)}`; }).join('L')}Z`;
            return {w: r1(w), h: r1(h), b: `<g fill='none' stroke='${ink(3)}' stroke-width='1'><path d='${hx(w / 2, r)}'/><path d='${hx(0, r * 2.5)}'/><path d='${hx(w, r * 2.5)}'/></g>`}; },
        // ── lignes et grilles ──
        bullet: (z, ink) => { const s = Math.round(z * .68), M = s * 5, d = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (i || j) d.push(`<circle cx='${i * s + s / 2}' cy='${j * s + s / 2}' r='.8'/>`);
            return {w: M, h: M, b: `<g fill='${ink(4.2)}'>${d.join('')}</g><circle cx='${s / 2}' cy='${s / 2}' r='1.3' fill='${ink(4.2)}'/>`}; },
        musique: (z, ink) => { const s = Math.max(4, Math.round(z / 5)), W = 40; return {w: W, h: s * 10, b: `<path d='${[0, 1, 2, 3, 4].map(i => `M0 ${s * 2 + i * s + .5}H${W}`).join('')}' fill='none' stroke='${ink(3)}' stroke-width='.8'/>`}; },
        iso: (z, ink) => { const h = z, w = r1(z * Math.sqrt(3)); return {w, h, b: `<path d='M0 0L${w} ${h}M0 ${h}L${w} 0M0 0V${h}M${w} 0V${h}M${r1(w / 2)} 0V${h}' fill='none' stroke='${ink(2)}' stroke-width='.8'/>`}; },
        // ── motifs ──
        damier: (z, ink) => ({w: 2 * z, h: 2 * z, b: `<path d='M0 0h${z}v${z}h-${z}zM${z} ${z}h${z}v${z}h-${z}z' fill='${ink(1.2)}'/>`}),
        pois: (z, ink) => { const r = r1(Math.max(1.4, z * .09)); return {w: z, h: z, b: `<g fill='${ink(2.8)}'>${[[0, 0], [z, 0], [0, z], [z, z], [z / 2, z / 2]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${r}'/>`).join('')}</g>`}; },
        chevrons: (z, ink) => { const h = Math.round(z * .6); return {w: z, h, b: `<path d='M0 ${r1(h * .8)}L${z / 2} ${r1(h * .2)}L${z} ${r1(h * .8)}' fill='none' stroke='${ink(3)}' stroke-width='1'/>`}; },
        arlequin: (z, ink) => { const h = Math.round(z * 1.6); return {w: z, h, b: `<path d='M${z / 2} 0L${z} ${h / 2}L${z / 2} ${h}L0 ${h / 2}Z' fill='${ink(1.3)}'/><path d='M0 0L${z} ${h}M${z} 0L0 ${h}' fill='none' stroke='${ink(1.6)}' stroke-width='.6'/>`}; },
        ecailles: (z, ink) => { const r = z / 2, q = r * .55, A = (cx, cy, rr) => `M${r1(cx - rr)} ${cy}A${r1(rr)} ${r1(rr)} 0 0 0 ${r1(cx + rr)} ${cy}`;
            return {w: z, h: z, b: `<path d='${A(r, 0, r)}${A(0, r, r)}${A(z, r, r)}' fill='none' stroke='${ink(3)}' stroke-width='1'/><path d='${A(r, 0, q)}${A(0, r, q)}${A(z, r, q)}' fill='none' stroke='${ink(1.6)}' stroke-width='.7'/>`}; },
        seigaiha: (z, ink) => { const r = z * .8, W = r1(2 * r), H = r1(r); return {w: W, h: H, b: `<path d='${fans(r, [.95, .72, .49, .26], W, H)}' fill='none' stroke='${ink(3)}' stroke-width='.8' stroke-linecap='round'/>`}; },
        etoiles: (z, ink) => { const t = z * 4, sp = (x, y, s) => { x *= t; y *= t; s *= t; return `M${r1(x)} ${r1(y - s)}Q${r1(x)} ${r1(y)} ${r1(x + s)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y + s)}Q${r1(x)} ${r1(y)} ${r1(x - s)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y - s)}Z`; };
            return {w: t, h: t, b: `<path d='${sp(.22, .26, .07)}${sp(.7, .58, .05)}${sp(.83, .14, .035)}${sp(.36, .82, .03)}' fill='${ink(3)}'/><g fill='${ink(3)}'><circle cx='${r1(t * .55)}' cy='${r1(t * .3)}' r='1'/><circle cx='${r1(t * .12)}' cy='${r1(t * .6)}' r='.9'/><circle cx='${r1(t * .9)}' cy='${r1(t * .86)}' r='1.1'/></g>`}; },
        jouy: (z, ink) => { const t = z * 5, s = r1(t / 100 * .5), sprig = `<path d='M50 95C48 75 55 60 50 40C46 28 52 18 58 12M50 62C40 58 34 50 33 42M52 48C60 46 66 40 68 33'/><ellipse cx='38' cy='72' rx='10' ry='4' transform='rotate(-30 38 72)'/><ellipse cx='63' cy='60' rx='11' ry='4' transform='rotate(25 63 60)'/><ellipse cx='42' cy='44' rx='8' ry='3.5' transform='rotate(-40 42 44)'/><circle cx='58' cy='10' r='3'/>${[0, 72, 144, 216, 288].map(a => { const x = 58 + 7 * Math.cos(a * Math.PI / 180), y = 10 + 7 * Math.sin(a * Math.PI / 180); return `<circle cx='${r1(x)}' cy='${r1(y)}' r='4'/>`; }).join('')}<circle cx='33' cy='39' r='2.5'/><circle cx='69' cy='30' r='2.5'/>`;
            return {w: t, h: t, b: `<g fill='none' stroke='${ink(3.4)}' stroke-width='${r1(1 / s)}' stroke-linecap='round'><g transform='translate(${r1(t * .05)} ${r1(t * .02)}) scale(${s})'>${sprig}</g><g transform='translate(${r1(t * .98)} ${r1(t * .5)}) scale(-${r1(s * .8)} ${r1(s * .8)})'>${sprig}</g></g>`}; },
        morris: (z, ink) => { const t = z * 4, s = t / 100, leaf = (x, y, a, l) => `<path transform='translate(${x} ${y}) rotate(${a})' d='M0 0Q${l * .5} ${-l * .3} ${l} 0Q${l * .5} ${l * .3} 0 0Z'/>`;
            const bough = `<path d='M0 50C20 20 40 80 60 50S90 20 100 50' fill='none' stroke='${ink(2.6)}' stroke-width='${r1(1.1 / s)}'/><g fill='${ink(1.6)}'>${leaf(12, 36, -70, 16)}${leaf(22, 40, 20, 14)}${leaf(36, 58, 100, 15)}${leaf(46, 62, 10, 13)}${leaf(62, 47, -60, 16)}${leaf(74, 38, 30, 13)}${leaf(88, 36, -100, 14)}${leaf(95, 46, 15, 10)}</g>`;
            const B = [[50, 50], [-50, 50], [50, -50], [-50, -50]].map(([x, y]) => `<g transform='translate(${x} ${y})'>${bough}</g>`).join('');
            return {w: t, h: t, b: `<g transform='scale(${r1(s * 100) / 100})'>${bough}${B}</g>`}; },
        dentelle: (z, ink) => { const w = 2 * z, c = w / 2, k = v => r1(v * w);
            return {w, h: w, b: `<g fill='none' stroke='${ink(3)}' stroke-width='.8'><circle cx='${c}' cy='${c}' r='${k(.36)}'/><circle cx='${c}' cy='${c}' r='${k(.3)}' stroke-dasharray='2 2'/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<circle cx='${r1(c + w * .19 * Math.cos(a * Math.PI / 180))}' cy='${r1(c + w * .19 * Math.sin(a * Math.PI / 180))}' r='${k(.065)}'/>`).join('')}${[[0, 0], [w, 0], [0, w], [w, w]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${k(.1)}'/>`).join('')}</g><g fill='${ink(3)}'><circle cx='${c}' cy='${c}' r='${k(.04)}'/>${[[c, 0], [0, c], [w, c], [c, w]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${k(.025)}'/>`).join('')}</g>`}; },
        ciment: (z, ink) => { const w = 3 * z, c = w / 2, k = v => r1(v * w), pet = (dx, dy, a) => `<ellipse cx='${r1(c + dx * w)}' cy='${r1(c + dy * w)}' rx='${k(.15)}' ry='${k(.06)}' transform='rotate(${a} ${r1(c + dx * w)} ${r1(c + dy * w)})'/>`;
            return {w, h: w, b: `<path d='M0 0H${w}V${w}H0Z' fill='none' stroke='${ink(1.6)}' stroke-width='1.2'/><g fill='none' stroke='${ink(2.2)}' stroke-width='1'>${[[0, 0], [w, 0], [0, w], [w, w]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='${k(.25)}'/>`).join('')}<path d='M${c} ${k(.12)}L${k(.88)} ${c}L${c} ${k(.88)}L${k(.12)} ${c}Z'/></g><g fill='${ink(1.4)}'>${pet(.17, 0, 0)}${pet(-.17, 0, 0)}${pet(0, .17, 90)}${pet(0, -.17, 90)}</g><circle cx='${c}' cy='${c}' r='${k(.05)}' fill='${ink(2.4)}'/>`}; },
        parquet: (z, ink) => { const w = 4 * z, p = z / 2;
            return {w, h: z, b: `<path d='M0 .5H${w}M0 ${p}H${w}M.5 0V${p}M${w / 2} ${p}V${z}' fill='none' stroke='${ink(2.6)}'/><path d='M${r1(w * .08)} ${r1(p * .45)}q${r1(w * .15)} ${r1(-p * .2)} ${r1(w * .3)} 0M${r1(w * .55)} ${r1(p * .6)}q${r1(w * .12)} ${r1(p * .15)} ${r1(w * .3)} 0M${r1(w * .2)} ${r1(p * 1.55)}q${r1(w * .14)} ${r1(-p * .2)} ${r1(w * .25)} 0M${r1(w * .62)} ${r1(p * 1.4)}q${r1(w * .1)} ${r1(p * .2)} ${r1(w * .28)} 0' fill='none' stroke='${ink(.9)}' stroke-width='.7'/>`}; },
        // ── les fonds en plus (un seul catalogue pour les pages et les tableaux) ──
        croix: (z, ink) => { const s = Math.round(z * .75), c = s / 2; return {w: s, h: s, b: `<path d='M${c - 3} ${c}h6M${c} ${c - 3}v6' fill='none' stroke='${ink(3.4)}' stroke-width='1'/>`}; },
        hachures: (z, ink) => { const s = Math.max(6, Math.round(z * .45)); return {w: s, h: s, b: `<path d='M0 ${s}L${s} 0M-2 2L2 -2M${s - 2} ${s + 2}L${s + 2} ${s - 2}' fill='none' stroke='${ink(2.6)}' stroke-width='.8'/>`}; },
        vichy: (z, ink) => { const s = Math.round(z * .5); return {w: 2 * s, h: 2 * s, b: `<path d='M0 0h${s}v${2 * s}h-${s}z' fill='${ink(1)}'/><path d='M0 0h${2 * s}v${s}h-${2 * s}z' fill='${ink(1)}'/>`}; },
        abeille: (z, ink) => { const r = z * .32, w = r * Math.sqrt(3), h = r * 3, hx = (cx, cy) => `M${[0, 1, 2, 3, 4, 5].map(i => { const an = Math.PI / 3 * i + Math.PI / 6; return `${r1(cx + r * .86 * Math.cos(an))} ${r1(cy + r * .86 * Math.sin(an))}`; }).join('L')}Z`;
            return {w: r1(w), h: r1(h), b: `<g fill='${ink(.9)}' stroke='${ink(2.6)}' stroke-width='.8'><path d='${hx(w / 2, r)}'/><path d='${hx(0, r * 2.5)}'/><path d='${hx(w, r * 2.5)}'/><path d='${hx(0, -r * .5)}'/><path d='${hx(w, -r * .5)}'/></g>`}; },
        mosaique: (z, ink) => { const c = Math.round(z * .55), n = 5, t = c * n, rnd = prng(23), out = [];
            for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const g = 1 + rnd() * 1.4, x = i * c + g, y = j * c + g, d = c - 2 * g - rnd(); out.push(`<path d='M${r1(x)} ${r1(y + rnd())}L${r1(x + d)} ${r1(y)}L${r1(x + d - rnd())} ${r1(y + d)}L${r1(x + rnd())} ${r1(y + d - rnd())}Z' fill='${ink(.6 + rnd() * 1.4)}'/>`); }
            return {w: t, h: t, b: out.join('')}; },
        pointcroix: (z, ink) => { const c = Math.max(3, Math.round(z / 6)), n = 8, t = c * n, x = (i, j) => `M${i * c + .8} ${j * c + .8}L${(i + 1) * c - .8} ${(j + 1) * c - .8}M${(i + 1) * c - .8} ${j * c + .8}L${i * c + .8} ${(j + 1) * c - .8}`;
            const P = [[3, 1], [4, 1], [2, 2], [5, 2], [3, 3], [4, 3], [2, 3], [5, 3], [3, 2], [4, 2], [3, 4], [4, 4], [3.5, 5]].map(([i, j]) => x(Math.floor(i), j)).join('');
            return {w: t, h: t, b: `<path d='${P}' fill='none' stroke='${ink(3)}' stroke-width='.8' stroke-linecap='round'/>`}; },
        rayfleurs: (z, ink) => { const t = Math.round(z * 1.6), c = t / 2, r = Math.max(1.4, t * .05), pet = [0, 72, 144, 216, 288].map(a => `<circle cx='${r1(c + r * 1.6 * Math.cos(a * Math.PI / 180))}' cy='${r1(c * .9 + r * 1.6 * Math.sin(a * Math.PI / 180))}' r='${r1(r)}'/>`).join('');
            return {w: t, h: t, b: `<path d='M.5 0V${t}M3.5 0V${t}' fill='none' stroke='${ink(2)}' stroke-width='.8'/><path d='M${c} ${r1(c * .9 + r * 2)}q${r1(-r)} ${r1(t * .18)} ${r1(r * .6)} ${r1(t * .3)}' fill='none' stroke='${ink(2.4)}' stroke-width='.8'/><g fill='${ink(2.2)}'>${pet}</g><circle cx='${c}' cy='${r1(c * .9)}' r='${r1(r * .8)}' fill='${ink(3.4)}'/>`}; },
        liege: (z, ink) => { const t = z * 3, rnd = prng(31), d = Array.from({length: 46}, () => `<circle cx='${r1(rnd() * t)}' cy='${r1(rnd() * t)}' r='${r1(.5 + rnd() * 1.1)}'/>`).join('');
            return {w: t, h: t, b: `<g fill='${ink(3)}'>${d}</g>`}; },
        sombre: (z, ink) => { const s = Math.round(z * .86); return {w: s, h: s, b: `<circle cx='${s / 2}' cy='${s / 2}' r='1.1' fill='${ink(3.4)}'/>`}; },
        ardoise: (z, ink) => { const t = z * 6, rnd = prng(41), st = Array.from({length: 7}, () => { const x = rnd() * t, y = rnd() * t, l = 20 + rnd() * 50; return `M${r1(x)} ${r1(y)}q${r1(l / 2)} ${r1((rnd() - .5) * 10)} ${r1(l)} ${r1((rnd() - .5) * 6)}`; }).join('');
            return {w: t, h: t, b: `<path d='${st}' fill='none' stroke='${ink(2.6)}' stroke-width='2.4' stroke-linecap='round'/><g fill='${ink(2)}'>${Array.from({length: 30}, () => `<circle cx='${r1(rnd() * t)}' cy='${r1(rnd() * t)}' r='.7'/>`).join('')}</g>`}; },
        nuit: (z, ink) => { const t = z * 5, rnd = prng(53), st = Array.from({length: 34}, () => `<circle cx='${r1(rnd() * t)}' cy='${r1(rnd() * t)}' r='${r1(.5 + rnd() * .9)}'/>`).join(''), sp = (x, y, s) => `M${r1(x)} ${r1(y - s)}Q${r1(x)} ${r1(y)} ${r1(x + s)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y + s)}Q${r1(x)} ${r1(y)} ${r1(x - s)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y - s)}Z`;
            return {w: t, h: t, b: `<g fill='${ink(3.6)}'>${st}</g><path d='${sp(t * .3, t * .25, 4)}${sp(t * .78, t * .66, 3)}' fill='${ink(4)}'/>`}; },
        // ── images et filigranes ──
        herbier: (z, ink) => { const t = z * 7, L = 'M0 0C20 -14 60 -16 100 0C60 16 20 14 0 0Z', V = 'M-14 0H100M25 0l10 -9M45 0l10 -10M65 0l9 -8M25 0l10 9M45 0l10 10M65 0l9 8', R = 'M0 0C-6 -30 30 -52 50 -34C66 -18 44 12 0 0Z', RV = 'M-12 6L0 0L40 -30M14 -10l4 -14M26 -19l12 -4';
            const g = (x, y, a, s, d, v) => `<g transform='translate(${r1(x * t)} ${r1(y * t)}) rotate(${a}) scale(${r1(s * t / 100 * 100) / 100})'><path d='${d}' fill='${ink(.7)}'/><path d='${d}${v}' fill='none' stroke='${ink(2.6)}' stroke-width='${r1(100 / (s * t))}'/></g>`;
            return {w: t, h: t, b: g(.12, .3, -20, .32, L, V) + g(.62, .72, 150, .28, L, V) + g(.68, .26, 10, .3, R, RV)}; },
        constellation: (z, ink) => { const t = z * 8, S = [[.1, .15, 1.6], [.24, .22, 1.1], [.33, .12, 1.3], [.42, .3, 1.8], [.18, .4, 1], [.62, .55, 1.7], [.72, .48, 1.1], [.84, .6, 1.4], [.78, .74, 1.2], [.6, .7, .9], [.3, .78, 1.3], [.12, .88, .9], [.9, .2, 1], [.52, .9, 1]];
            const P = i => `${r1(S[i][0] * t)} ${r1(S[i][1] * t)}`;
            return {w: t, h: t, b: `<path d='M${P(0)}L${P(1)}L${P(2)}M${P(1)}L${P(3)}L${P(4)}M${P(5)}L${P(6)}L${P(7)}L${P(8)}L${P(9)}L${P(5)}' fill='none' stroke='${ink(1.8)}' stroke-width='.6'/><g fill='${ink(4)}'>${S.map(([x, y, r]) => `<circle cx='${r1(x * t)}' cy='${r1(y * t)}' r='${r}'/>`).join('')}</g>`}; },
        boussole: (z, ink) => { const t = z * 10, c = t / 2, R = t * .3, pt = (a, r) => `${r1(c + r * Math.sin(a * Math.PI / 180))} ${r1(c - r * Math.cos(a * Math.PI / 180))}`;
            const star = Array.from({length: 16}, (_, i) => pt(i * 22.5, i % 4 === 0 ? R * 1.15 : i % 2 === 0 ? R * .7 : R * .14)).join(' ');
            const ticks = Array.from({length: 32}, (_, i) => `M${pt(i * 11.25, R * .9)}L${pt(i * 11.25, i % 2 ? R * .95 : R)}`).join('');
            return {w: t, h: t, b: `<g fill='none' stroke='${ink(2.2)}' stroke-width='.8'><circle cx='${c}' cy='${c}' r='${r1(R)}'/><circle cx='${c}' cy='${c}' r='${r1(R * .86)}'/><path d='${ticks}'/></g><polygon points='${star}' fill='${ink(.9)}'/><polygon points='${star}' fill='none' stroke='${ink(2.6)}' stroke-width='.8'/><circle cx='${c}' cy='${c}' r='2' fill='${ink(3)}'/>`}; },
    };
    /** un petit dessin SVG répété (arbre, cartes, tomettes) */
    const svgUrl = (w, h, inner) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w.toFixed ? +w.toFixed(1) : w}' height='${+Number(h).toFixed(1)}' viewBox='0 0 ${+Number(w).toFixed(1)} ${+Number(h).toFixed(1)}'>${inner}</svg>`)}")`;
    // une maison dessinée : la vignette « Ma photo » tant qu'il n'y a pas de photo
    const DEMO = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><rect width="400" height="260" fill="#cfe1f0"/><rect y="170" width="400" height="90" fill="#8fb36b"/><polygon points="120,110 210,50 300,110" fill="#9c4a2f"/><rect x="135" y="110" width="150" height="90" fill="#e9d8b8"/><rect x="160" y="130" width="28" height="28" fill="#5a7d9a"/><rect x="232" y="130" width="28" height="28" fill="#5a7d9a"/><rect x="198" y="155" width="26" height="45" fill="#6b4226"/><circle cx="330" cy="60" r="26" fill="#f5d36b"/><circle cx="60" cy="150" r="38" fill="#4f7d3a"/></svg>');

    /* ═════════ ✏️ Mes fonds : le SVG assaini (liste blanche), la liste gardée, le rendu ═════════ */
    const PERSO_KEY = 'genealogie-fonds-perso', PERSO_MAX = 40, SVG_MAX = 16384, OP_MAX = .25, ROTS = [0, 45, 90, 135, 180, 225, 270, 315];
    const SV_N = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i, SV_01 = /^(0?\.\d+|0|1|1\.0*)$/, SV_ID = /^[A-Za-z][\w-]{0,30}$/;
    const SV_TR = /^\s*((matrix|translate|scale|rotate|skewX|skewY)\(\s*[-\d.eE]+((\s*,\s*|\s+)[-\d.eE]+){0,5}\s*\)\s*)+$/;
    const SV_COL = /^(none|currentColor|#[0-9a-f]{3}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\(\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*){2,3}\))$/i;
    const SV_PAINT = v => SV_COL.test(v) || /^url\(#[A-Za-z][\w-]{0,30}\)$/.test(v);
    const SV_ATTR = {x: SV_N, y: SV_N, width: SV_N, height: SV_N, cx: SV_N, cy: SV_N, r: SV_N, rx: SV_N, ry: SV_N, x1: SV_N, y1: SV_N, x2: SV_N, y2: SV_N, fx: SV_N, fy: SV_N,
        offset: /^(\d+\.?\d*|\.\d+)%?$/, points: /^[-\d.,\seE]+$/, d: /^[MmLlHhVvCcSsQqTtAaZz\d.,\seE-]+$/, transform: SV_TR, gradientTransform: SV_TR,
        fill: SV_PAINT, stroke: SV_PAINT, 'stop-color': SV_COL, 'stroke-width': SV_N, 'stroke-linecap': /^(butt|round|square)$/, 'stroke-linejoin': /^(miter|round|bevel)$/,
        'stroke-dasharray': /^[\d.,\s]+$/, opacity: SV_01, 'fill-opacity': SV_01, 'stroke-opacity': SV_01, 'stop-opacity': SV_01, 'fill-rule': /^(nonzero|evenodd)$/, id: SV_ID,
        gradientUnits: /^(userSpaceOnUse|objectBoundingBox)$/, spreadMethod: /^(pad|reflect|repeat)$/};
    const SV_EL = new Set(['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop']);
    const SV_GRAD = new Set(['linearGradient', 'radialGradient']);
    /** un SVG → le même, refait à partir d'une liste blanche ; '' si refusé (pas de <svg>, plus de 16 Ko…). Rien n'est recopié tel quel : ni texte,
     *  ni script, ni style, ni événement on*, ni href, ni url() vers l'extérieur, ni foreignObject. */
    function cleanSvg(src) {
        src = String(src ?? ''); if (!src || src.length > SVG_MAX) return '';
        const TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\?[\s\S]*?\?>|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*(\/?)>/g;
        const ATT = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;
        let out = '', W = 0, H = 0, root = false, done = false, skip = 0; const stack = [];
        for (const m of src.matchAll(TAG)) {
            if (done) break; if (!m[2]) continue;
            const close = m[1] === '/', name = m[2], self = m[4] === '/';
            if (skip) { if (close) skip--; else if (!self) skip++; continue; }
            if (close) { if (stack.length && stack[stack.length - 1] === name) { stack.pop(); if (name === 'svg') { out += '</svg>'; done = true; } else out += `</${name}>`; } continue; }
            const at = {}; for (const a of (m[3] || '').matchAll(ATT)) { const k = a[1], v = String(a[2] ?? a[3] ?? a[4] ?? '').trim(); if (!(k in at)) at[k] = v; }
            if (!root) {
                if (name !== 'svg') return '';
                const vb = String(at.viewBox || '').trim().split(/[\s,]+/).map(Number);
                W = vb.length === 4 && vb.every(Number.isFinite) ? vb[2] : Number(at.width); H = vb.length === 4 && vb.every(Number.isFinite) ? vb[3] : Number(at.height);
                if (!(W >= 4 && W <= 400 && H >= 4 && H <= 400)) return '';
                W = r1(W); H = r1(H); root = true; out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
                if (self) { out += '</svg>'; done = true; } else stack.push('svg'); continue;
            }
            const inGrad = stack.some(x => SV_GRAD.has(x)), top = stack[stack.length - 1];
            if (!SV_EL.has(name) || (name === 'stop') !== SV_GRAD.has(top) || (SV_GRAD.has(name) && inGrad)) { if (!self) skip = 1; continue; }
            let attrs = ''; for (const [k, v] of Object.entries(at)) { const rx = Object.prototype.hasOwnProperty.call(SV_ATTR, k) ? SV_ATTR[k] : null; if (!rx || v.length > 4000) continue; if (rx instanceof RegExp ? rx.test(v) : rx(v)) attrs += ` ${k}="${v}"`; }
            out += `<${name}${attrs}${self ? '/' : ''}>`; if (!self) stack.push(name);
        }
        if (!root) return '';
        while (stack.length) { const x = stack.pop(); out += x === 'svg' ? '</svg>' : `</${x}>`; }
        return out.length > SVG_MAX ? '' : out;
    }
    const svgSize = svg => { const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg || ''); return m ? [+m[1], +m[2]] : [0, 0]; };
    const innerOf = svg => String(svg || '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    /** un fond à moi, vérifié ; null si refusé */
    function cleanFond(o) {
        if (!o || typeof o !== 'object') return null;
        const id = String(o.id || ''), svg = cleanSvg(o.svg); if (!/^[a-z0-9]{4,24}$/.test(id) || !svg) return null;
        const nom = String(o.nom ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 60) || T('Mon fond'), r = o.r && typeof o.r === 'object' ? o.r : {};
        const sc = Math.round(Number(r.sc) * 20) / 20, op = Math.round(Number(r.op) * 100) / 100, rot = Math.round(Number(r.rot));
        const g = window.LCNDA_GRAD?.cleanFondGrad(o.g) || null; // 🌈 le dégradé derrière le motif (app-fond-degrade.js) : revérifié, ou rien
        return {id, nom, svg, r: {sc: sc >= .25 && sc <= 4 ? sc : 1, rot: ROTS.includes(rot) ? rot : 0, dec: !!r.dec, op: op >= .02 && op <= OP_MAX ? op : .12}, ...(g ? {g} : {})};
    }
    function cleanList(list) { const out = [], ids = new Set(); for (const o of Array.isArray(list) ? list.slice(0, PERSO_MAX) : []) { const f = cleanFond(o); if (f && !ids.has(f.id)) { ids.add(f.id); out.push(f); } } return out; }
    const persoCache = {raw: undefined, list: []};
    function persoRead() {
        let raw = null; try { raw = localStorage.getItem(PERSO_KEY); } catch (_) {}
        if (raw !== persoCache.raw) { persoCache.raw = raw; try { persoCache.list = cleanList(JSON.parse(raw || '[]')); } catch (_) { persoCache.list = []; } }
        return persoCache.list.map(f => ({...f, r: {...f.r}}));
    }
    function persoGet(k) { const id = String(k || '').replace(/^perso:/, ''); persoRead(); return persoCache.list.find(f => f.id === id) || null; }
    /** consultation et invités du réseau local : on regarde, on n'écrit rien */
    const ro = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    function persoWrite(list) {
        if (ro()) return false;
        const l = cleanList(list);
        try { if (l.length) localStorage.setItem(PERSO_KEY, JSON.stringify(l)); else localStorage.removeItem(PERSO_KEY); } catch (_) { A().toast?.(T('Réglage impossible à enregistrer dans ce navigateur.'), 'error'); return false; }
        return true;
    }
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    /** le fond d'une tuile à moi : couleur (currentColor = la couleur du motif, claire en sombre), opacité plafonnée, échelle, quinconce, rotation */
    function persoBg(p, F, ctx, small = false) {
        const R = p.r, [W, H] = svgSize(p.svg), c = rgbOf(F, ctx), op = Math.min(OP_MAX, R.op * F.int / 4), k = R.sc * SIZES[F.size] / 28 * (small ? .7 : 1);
        if (!W || !H) return {img: 'none', size: 'auto'};
        const inner = innerOf(p.svg).replace(/"/g, "'");
        let body = inner, H2 = H;
        if (R.dec) { H2 = r1(2 * H); body = `<g>${inner}</g><g transform='translate(${r1(W / 2)} ${H})'>${inner}</g><g transform='translate(${r1(-W / 2)} ${H})'>${inner}</g>`; }
        let rot = R.rot % 360, PW = W, PH = H2;
        if (rot % 180 === 90) [PW, PH] = [H2, W];
        else if (rot % 90) { const a = Math.round(W * 10), b = Math.round(H2 * 10), L = a / gcd(a, b) * b / 10; PW = PH = r1(L * Math.SQRT2); if (PW > 1600) { rot = 0; PW = W; PH = H2; } }
        const g = `<g color='rgb(${c})' opacity='${op.toFixed(3)}'>${body}</g>`;
        const svg = rot ? `<defs><pattern id='lcfT' width='${W}' height='${H2}' patternUnits='userSpaceOnUse' patternTransform='rotate(${rot})'>${g}</pattern></defs><rect width='${PW}' height='${PH}' fill='url(#lcfT)'/>` : g;
        const tile = {img: svgUrl(PW, PH, svg), size: `${r1(PW * k)}px ${r1(PH * k)}px`};
        // 🌈 le dégradé derrière le motif (app-fond-degrade.js) : [grain], la tuile, [le dégradé] ; « Dans chaque carte » : le dégradé va dans les cartes (--lc-grad-card)
        const gr = p.g && window.LCNDA_GRAD ? window.LCNDA_GRAD.layers(p.g, {dark: !!ctx.dark}) : null;
        if (!gr) return tile;
        const L = [];
        if (gr.grain) L.push([gr.grain, '160px 160px', 'scroll', 'normal']);
        L.push([tile.img, tile.size, 'scroll', gr.blend]);
        if (gr.where !== 'cartes') L.push([gr.img, '100% 100%', gr.att, 'normal']);
        return {img: L.map(x => x[0]).join(', '), size: L.map(x => x[1]).join(', '), att: L.map(x => x[2]).join(', '), blend: L.map(x => x[3]).join(', '), grad: gr};
    }
    /** la tuile d'un fond existant, en currentColor (« À partir de… ») : '' si ce fond n'est pas une tuile */
    function tileSvg(kind) {
        if (String(kind).startsWith('perso:')) return persoGet(kind)?.svg || '';
        const T1 = TILES[kind]; if (!T1) return '';
        const t = T1(28, k => { const o = Math.min(1, k / 4).toFixed(2); return `currentColor' fill-opacity='${o}' stroke-opacity='${o}`; });
        return cleanSvg(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${t.w} ${t.h}'>${t.b}</svg>`);
    }

    /** la photo floutée, fabriquée une fois (canvas) pour la taille de flou choisie */
    const blurred = {src: '', blur: -1, url: '', busy: null};
    function makeBlurred(src, blur) {
        if (!src) { blurred.src = ''; blurred.url = ''; return Promise.resolve(''); }
        if (blurred.src === src && blurred.blur === blur && (blurred.url || blurred.failed)) return Promise.resolve(blurred.url);
        blurred.failed = false;
        return new Promise(res => { const img = new Image(); img.onload = () => {
            try { const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
                const g = c.getContext('2d'); g.filter = blur ? `blur(${blur}px)` : 'none'; g.drawImage(img, -blur * 2, -blur * 2, c.width + blur * 4, c.height + blur * 4);
                Object.assign(blurred, {src, blur, url: c.toDataURL('image/jpeg', .82)}); } catch (_) { Object.assign(blurred, {src, blur, url: src}); }
            res(blurred.url); }; img.onerror = () => { Object.assign(blurred, {src, blur, url: '', failed: true}); res(''); }; img.src = src; }); // illisible : noté, pour ne pas réessayer sans fin
    }

    /** pose le fond sur <html> ; ctx = {dark, blue, line} (app.js applyDesign) */
    let lastCtx = {dark: false, blue: '#0066cc', line: ''}, lastDesign = null;
    function apply(design = readDesign(), ctx = lastCtx) {
        lastCtx = ctx; lastDesign = design; const root = document.documentElement;
        // 📑 un fond à part pour l'onglet ouvert (genealogie-fonds-onglets) : il passe devant le fond général, même sur une page décochée
        const mod = root.getAttribute('data-page-ouverte') || '', own = tabsRead()[mod], F0 = read(design);
        const F = own ? {...F0, kind: own, off: F0.off.filter(a => !(AREAS.find(x => x[0] === a)?.[2] || []).includes(mod))} : F0;
        root.setAttribute('data-lc-bgoff', F.off.join(' ')); if (!F.off.length) root.removeAttribute('data-lc-bgoff');
        if (own) root.setAttribute('data-lc-bgtab', mod); else root.removeAttribute('data-lc-bgtab');
        const gradOff = () => { root.removeAttribute('data-lc-grad'); ['--lc-bg-att', '--lc-bg-blend', '--lc-grad-img', '--lc-grad-card'].forEach(v => root.style.removeProperty(v)); };
        const clear = () => { root.removeAttribute('data-lc-bg'); root.style.removeProperty('--lc-bg-img'); root.style.removeProperty('--lc-bg-size'); gradOff(); };
        if (F.kind === 'uni' || (F.kind === 'carreaux' && isDefault(F) && !ctx.dark)) { clear(); if (F.kind === 'uni') root.setAttribute('data-lc-grid', 'off'); else root.removeAttribute('data-lc-grid'); return F; }
        root.removeAttribute('data-lc-grid');
        if (F.kind === 'photo') {
            const src = photo();
            if (!src) { clear(); root.setAttribute('data-lc-grid', 'off'); return F; } // pas de photo ici (autre ordinateur, défaut du site) : uni
            if (blurred.src === src && blurred.blur === F.blur && blurred.failed) { clear(); root.setAttribute('data-lc-grid', 'off'); return F; } // photo abîmée : fond uni
            if (blurred.src !== src || blurred.blur !== F.blur || !blurred.url) { clear(); makeBlurred(src, F.blur).then(() => apply(readDesign(), lastCtx)); return F; }
        }
        if (F.kind === 'carreaux' && isDefault(F) && ctx.dark) { clear(); return F; } // le départ, en sombre : comme avant
        const b = bgOf(F, ctx);
        root.setAttribute('data-lc-bg', F.kind); root.style.setProperty('--lc-bg-img', b.img); root.style.setProperty('--lc-bg-size', b.size);
        // 🌈 un dégradé (un fond à moi) : où le poser, mélange, et la Carte (autour de la carte seulement, jamais sur les tuiles : fond-degrade.css)
        const offHere = F.off.some(a => (AREAS.find(x => x[0] === a)?.[2] || []).includes(mod));
        if (b.grad && !offHere) { root.setAttribute('data-lc-grad', b.grad.where); root.style.setProperty('--lc-bg-att', b.att); root.style.setProperty('--lc-bg-blend', b.blend);
            root.style.setProperty('--lc-grad-img', b.grad.img); root.style.setProperty('--lc-grad-card', b.grad.card); } else gradOff();
        return F;
    }
    /* ═════════ 📑 Fonds par onglet : 'genealogie-fonds-onglets' = {module: fond} (le fond d'un onglet passe devant le fond général) ═════════ */
    const TABS_KEY = 'genealogie-fonds-onglets', TABS_MAX = 60;
    const kindOk = k => typeof k === 'string' && ((KINDS.some(x => x[0] === k)) || (/^perso:[a-z0-9]{4,24}$/.test(k) && !!persoGet(k)));
    /** les fonds par onglet, nettoyés : noms d'onglet connus en forme (a-z, _), fonds qui existent ; le reste est oublié */
    function tabsRead() {
        let o = null; try { o = JSON.parse(localStorage.getItem(TABS_KEY) || '{}'); } catch (_) { o = null; }
        if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
        return Object.fromEntries(Object.entries(o).slice(0, TABS_MAX).filter(([m, k]) => /^[a-z_]{2,30}$/.test(m) && kindOk(k)));
    }
    function tabsWrite(map) {
        if (ro()) return false;
        const o = Object.fromEntries(Object.entries(map || {}).slice(0, TABS_MAX).filter(([m, k]) => /^[a-z_]{2,30}$/.test(m) && kindOk(k)));
        try { if (Object.keys(o).length) localStorage.setItem(TABS_KEY, JSON.stringify(o)); else localStorage.removeItem(TABS_KEY); } catch (_) { A().toast?.(T('Réglage impossible à enregistrer dans ce navigateur.'), 'error'); return false; }
        if (lastDesign) apply(lastDesign, lastCtx);
        return true;
    }
    /** les onglets du menu : [module, nom affiché] (le nom renommé, sans le numéro) */
    function tabList() {
        const out = [], seen = new Set();
        document.querySelectorAll('.nav-item[data-module]').forEach(b => { const m = b.dataset.module; if (!/^[a-z_]{2,30}$/.test(m) || seen.has(m)) return; seen.add(m);
            const c = b.cloneNode(true); c.querySelectorAll('span').forEach(x => { if (/^\s*\d+\s*$/.test(x.textContent)) x.remove(); }); out.push([m, c.textContent.replace(/\s+/g, ' ').trim() || m]); });
        if (!seen.has('carte')) out.push(['carte', T('Carte')]);
        return out;
    }
    const tabName = m => tabList().find(x => x[0] === m)?.[1] || m;
    /** le dernier onglet ouvert avant les Réglages (le choix de départ de « Seulement sur cet onglet ») */
    let lastTab = '';
    const tabDefault = () => lastTab || 'dashboard';
    function tabSelectHtml(attr, cur = tabDefault()) {
        return `<select ${attr} aria-label="${esc(T('Quel onglet'))}">${tabList().map(([m, l]) => `<option value="${esc(m)}"${m === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    }
    function tabsListHtml() {
        const o = tabsRead(), rows = Object.entries(o);
        if (!rows.length) return `<p class="muted lgd-tabnone">${esc(T('Aucun : tous les onglets ont le fond général.'))}</p>`;
        return `<ul class="lgd-tablist">${rows.map(([m, k]) => `<li><b>${esc(tabName(m))}</b><span class="muted">→ ${esc(T(kindLabel(k)) || k)}</span>${ro() ? '' : `<button type="button" class="button small secondary" data-lgd-tabclear="${esc(m)}" aria-label="${esc(T('Retirer le fond de l’onglet « {t} »', {t: tabName(m)}))}">× ${esc(T('Retirer'))}</button>`}</li>`).join('')}</ul>`;
    }
    /** « 🌍 Appliquer partout » ou « 📑 Seulement sur cet onglet : … » (sc = {mode: 'all'|'tab', tab}) */
    function scopeHtml(sc, name) {
        return `<div class="lgd-scoperow" role="radiogroup" aria-label="${esc(T('Où l’appliquer'))}">
            <label class="lgd-radio"><input type="radio" name="${name}" value="all" data-lgd-scopev${sc.mode !== 'tab' ? ' checked' : ''}> 🌍 ${esc(T('Appliquer partout'))}</label>
            <label class="lgd-radio"><input type="radio" name="${name}" value="tab" data-lgd-scopev${sc.mode === 'tab' ? ' checked' : ''}> 📑 ${esc(T('Seulement sur cet onglet :'))}</label>
            ${tabSelectHtml('data-lgd-scopetab', sc.tab)}</div>`;
    }
    /** une case « Où l'appliquer » a changé : true si c'en était une */
    function scopeChange(e, sc) {
        const x = e.target; if (x.matches?.('[data-lgd-scopev]')) { sc.mode = x.value === 'tab' ? 'tab' : 'all'; return true; }
        if (x.matches?.('[data-lgd-scopetab]')) { if (/^[a-z_]{2,30}$/.test(x.value)) { sc.tab = x.value; sc.mode = 'tab'; const r = x.closest('.lgd-scoperow')?.querySelector('[data-lgd-scopev][value="tab"]'); if (r) r.checked = true; } return true; }
        return false;
    }
    /** poser (ou retirer, kind = '') le fond d'un onglet ; « ↶ Annuler » dans le petit message noir */
    function tabSet(mod, kind, after = () => {}) {
        if (ro() || !/^[a-z_]{2,30}$/.test(mod || '')) return false;
        const before = tabsRead(), next = {...before}; if (kind) next[mod] = kind; else delete next[mod];
        if (!tabsWrite(next)) return false;
        const msg = kind ? T('Fond « {f} » posé seulement sur l’onglet « {t} ».', {f: T(kindLabel(kind)) || kind, t: tabName(mod)}) : T('Fond de l’onglet « {t} » retiré : il reprend le fond général.', {t: tabName(mod)});
        const undo = () => { tabsWrite(before); after(); };
        if (A().undoToast) A().undoToast(msg, {undo}); else A().toast?.(msg);
        after(); return true;
    }
    // l'onglet change : son fond à lui (ou le fond général)
    try { new MutationObserver(() => { const m = document.documentElement.getAttribute('data-page-ouverte') || ''; if (m && m !== 'maintenance') lastTab = m; if (lastDesign) apply(lastDesign, lastCtx); })
        .observe(document.documentElement, {attributes: true, attributeFilter: ['data-page-ouverte']}); } catch (_) {}
    /** la page ouverte (pour « Sur quelles pages ») */
    function setModule(mod) { document.documentElement.setAttribute('data-page-ouverte', mod || ''); }

    /* ═════════ Le cadre « 🧩 Fond des pages » (dans le formulaire #design-form) ═════════ */
    const FIELDS = ['bgKind', 'bgSize', 'bgInt', 'bgColor', 'bgWhere', 'bgBlur', 'grid'];
    function valuesOf(F) { return {bgKind: F.kind, bgSize: F.size, bgInt: String(F.int), bgColor: F.color, bgWhere: F.off.join(' '), bgBlur: String(F.blur), grid: F.kind === 'uni' ? 'off' : 'on'}; }
    function panelHtml(design) {
        const F = read(design), V = valuesOf(F);
        return `<section class="maintenance-panel lcf" id="lc-fond" data-lcf><h3>🧩 Fond des pages</h3>
            <p class="muted">Ce qu’on voit derrière les blocs, sur toutes les pages. Le fond reste très pâle pour ne jamais gêner la lecture ; la couleur du papier vient du Preset (ou de ton thème).</p>
            ${FIELDS.map(n => `<input type="hidden" name="${n}" value="${esc(V[n])}" form="design-form" data-lcf-f="${n}">`).join('')}
            <p class="ui-notice ui-notice-info lcf-prio" data-lcf-prio hidden></p>
            <div class="lcf-lab"><span>1</span> Le fond</div><p class="muted lcf-gintro">Une soixantaine de fonds très pâles, rangés en groupes : clique un groupe (▸/▾) pour l’ouvrir.</p>
            <div class="lgd-scope" data-lgd-scope></div><div class="lcf-groups" data-lcf-choices></div>
            <div class="lcf-mine-bar" data-lcf-minebar><button type="button" class="button small" data-lcf-create>✏️ Créer mon fond</button><span class="muted">Vierge, ou à partir d’un fond ci-dessus : une petite tuile qui se répète.</span></div>
            <div class="lcf-grid"><div>
                <div class="lcf-lab"><span>2</span> Réglages en plus</div>
                <div class="lcf-set" data-lcf-set="size"><div class="lcf-k">Taille du motif</div><div class="segmented lcf-seg" data-lcf-seg="size">${[['s', 'Petit'], ['m', 'Moyen'], ['l', 'Grand']].map(([v, l]) => `<button type="button" data-v="${v}">${l}</button>`).join('')}</div><p class="muted">Les carreaux, points ou lignes plus serrés ou plus espacés.</p></div>
                <div class="lcf-set" data-lcf-set="int"><div class="lcf-k"><label for="lcf-int">Intensité</label><output data-lcf-intout></output></div><input type="range" id="lcf-int" min="1" max="10" step="1" data-lcf-int><p class="muted">De « à peine visible » à « bien marqué ». Au départ : comme aujourd’hui.</p></div>
                <div class="lcf-set" data-lcf-set="color"><div class="lcf-k">Couleur du motif</div><div class="lcf-colors">${COLORS.map(([k, hex, t]) => `<button type="button" class="lcf-sw is-${k}" data-lcf-color="${k}" title="${esc(t)}" aria-label="${esc(t)}"${hex ? ` style="background:${hex}"` : ''}></button>`).join('')}<label class="lcf-own"><input type="color" data-lcf-own aria-label="Une couleur à moi"> à moi</label></div>
                    <p class="muted">Bleu pâle = comme avant · gris · la couleur principale de l’Apparence (elle suit si tu la changes) · sépia · la couleur des traits de ton thème (✎ Mes thèmes) · une couleur à toi.</p></div>
                <div class="lcf-set" data-lcf-set="photo" hidden><div class="lcf-k">Ta photo</div><div class="lcf-row"><label class="button small secondary">Choisir une photo…<input type="file" accept="image/*" data-lcf-file hidden></label><button type="button" class="button small secondary" data-lcf-nophoto>Retirer la photo</button><span class="muted" data-lcf-pname></span></div>
                    <div class="lcf-k" style="margin-top:10px"><label for="lcf-blur">Flou</label><output data-lcf-blurout></output></div><input type="range" id="lcf-blur" min="0" max="20" step="1" data-lcf-blur>
                    <p class="muted">Pâlie par l’intensité et floutée, pour rester derrière sans gêner. Elle reste sur cet ordinateur : elle n’est pas proposée aux autres appareils (chez eux, fond uni).</p></div>
                <div class="lcf-set"><div class="lcf-k">Sur quelles pages</div><div class="lcf-where">${AREAS.map(([k, l]) => `<label><input type="checkbox" data-lcf-area="${k}"> ${l}</label>`).join('')}</div>
                    <p class="muted">Décoché : fond uni sur ces pages. La carte et les éditeurs plein écran gardent toujours le leur.</p></div>
                <div class="lcf-set lgd-tabs" data-lcf-set="tabs"><div class="lcf-k">📑 ${esc(T('Fonds par onglet'))}</div><div data-lgd-tabs></div>
                    <p class="muted">${esc(T('✓ un fond à part pour un onglet (la Carte aussi : autour de la carte, jamais sur la carte) ; il passe devant le fond général · ✗ il ne suit pas « Sur quelles pages ».'))}</p></div>
                <div class="lcf-actions"><button type="button" class="button secondary" data-lcf-reset>↺ Remettre comme au départ</button></div>
            </div><div>
                <div class="lcf-lab"><span>3</span> Aperçu vivant</div>
                <div class="lcf-pvh"><b>👁 Une page de l’app</b><div class="segmented lcf-seg" data-lcf-seg="pvmode"><button type="button" data-v="clair">☀︎ Clair</button><button type="button" data-v="sombre">☾ Sombre</button></div></div>
                <div class="lcf-mini" data-lcf-mini><div class="lcf-top"><span data-p="dash">Tableau de bord</span><span data-p="fiche">Personnes</span><span data-p="reg">Réglages</span></div><div class="lcf-sd"><i class="on"></i><i></i><i></i><i></i></div>
                    <div class="lcf-ws" data-lcf-ws><div class="lcf-content"><h5 data-lcf-title></h5><div class="lcf-c">Identité<u></u><u></u><u></u></div><div class="lcf-c">Événements<u></u><u></u><u></u></div><div class="lcf-c">Famille<u></u><u></u></div><div class="lcf-c">Documents<u></u><u></u></div></div></div></div>
                <div class="lcf-row lcf-pvon"><span class="muted">Voir sur :</span><div class="segmented lcf-seg" data-lcf-seg="pvpage"><button type="button" data-v="fiche">une fiche</button><button type="button" data-v="dash">le tableau de bord</button><button type="button" data-v="reg">les Réglages</button></div></div>
                <p class="muted" data-lcf-pvnote></p>
            </div></div></section>`;
    }

    /* ═════════ La grille des fonds, commune aux pages (ci-dessous) et aux tableaux (heritage-boards-fonds.js) ═════════
     * pickerHtml({kind, open, pills}) : les groupes repliables (▸/▾, « PAPIERS (15) », « ✓ le fond choisi » sur la barre du groupe ouvert),
     * fermés au départ sauf celui du fond choisi, puis « Mes fonds » ; paintThumbs(box, styleOf) peint les vignettes ;
     * pickerKeys(e, box) : ← → ↑ ↓ Début Fin entre les vignettes (Entrée / Espace : le bouton). */
    function pickerHtml({kind = '', open = {}, pills = true, extra = [], skip = []} = {}) { // extra : des groupes en plus, en tête ([g, libellé, [[clé, nom, ligne]]]) ; skip : des fonds à ne pas montrer (app-fond-partout.js)
        const card = (k, t, s) => `<button type="button" class="lcf-ch${kind === k ? ' is-on' : ''}" data-lcf-kind="${esc(k)}" aria-pressed="${kind === k}" aria-label="${esc(T('Fond : {nm}', {nm: T(t)}))}"><span class="lcf-th"><span class="lcf-bg" data-th="${esc(k)}"></span>${k === 'photo' ? '<span class="lcf-veil"></span>' : ''}<i></i><i></i></span><b>${esc(t)}${!pills ? '' : k === 'carreaux' ? ' <span class="lcf-pill is-def">Par défaut</span>' : k === 'uni' || k.startsWith('perso:') ? '' : ' <span class="lcf-pill">Nouveau</span>'}</b><small>${esc(s)}</small></button>`;
        const mine = persoRead(), groups = [...extra, ...GROUPS.map(([g, l, ks]) => [g, l, ks.filter(k => !skip.includes(k)).map(k => KINDS.find(x => x[0] === k))]), ...(mine.length ? [['mes', 'Mes fonds', mine.map(f => ['perso:' + f.id, f.nom, T('mon fond')])]] : [])];
        return groups.map(([g, l, items]) => { const has = items.some(x => x[0] === kind), op = g in open ? open[g] : has, chosen = has ? items.find(x => x[0] === kind)[1] : '';
            return `<div class="lcf-group${op ? ' is-open' : ''}" data-lcf-g="${g}"><button type="button" class="lcf-gh" data-lcf-group="${g}" aria-expanded="${op}"><span class="lcf-arr" aria-hidden="true">${op ? '▾' : '▸'}</span> <b>${esc(l)}</b> <span class="lcf-gn">(${items.length})</span>${chosen ? ` <span class="lcf-gcur">✓ ${esc(chosen)}</span>` : ''}</button>${op ? `<div class="lcf-choices">${items.map(([k, t, s2]) => card(k, t, s2)).join('')}</div>` : ''}</div>`; }).join('');
    }
    function paintThumbs(box, styleOf) {
        box.querySelectorAll('[data-th]').forEach(el => { const b = styleOf(el.dataset.th) || {img: 'none', size: 'auto'};
            el.style.backgroundImage = b.img; el.style.backgroundSize = b.size; el.style.backgroundPosition = b.photo ? 'center' : '0 0'; el.style.backgroundColor = b.color || ''; if (b.photo) el.style.filter = 'blur(3px)'; });
    }
    function pickerKeys(e, box) {
        const cur = e.target.closest?.('.lcf-ch'); if (!cur || !box.contains(cur) || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return false;
        const all = [...box.querySelectorAll('.lcf-ch')], i = all.indexOf(cur), row = all.filter(b => Math.abs(b.offsetTop - cur.offsetTop) < 4), cols = Math.max(1, row.length);
        const j = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : i + ({ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols}[e.key]);
        if (j < 0 || j >= all.length) return false;
        e.preventDefault(); all[j].focus(); return true;
    }
    /** clic droit sur un de « Mes fonds » (pages et tableaux) : Renommer, Modifier, Dupliquer, Supprimer (↶ Annuler dans le message) ; extras = des lignes en plus */
    function mineMenu(kind, at, {onChange = () => {}, extras = [], from = 'pages'} = {}) {
        const UI = window.LCNDA_UI, f = persoGet(kind); if (!UI?.menuAt || !f) return;
        const list0 = () => persoRead(), put = (next, text, before) => { if (!persoWrite(next)) return; onChange();
            if (A().undoToast) A().undoToast(text, {undo: () => { persoWrite(before); onChange(); }}); else A().toast?.(text); };
        const rows = ro() ? extras : [
            {icon: '✎', label: T('Renommer…'), run: () => renameDlg(f, onChange)},
            {icon: '✏️', label: T('Modifier'), run: () => openMaker({edit: f.id, eyebrow: from === 'board' ? T('Tableaux') : '', onChange})},
            {icon: '⧉', label: T('Dupliquer'), run: () => { const before = list0(), l = list0(), i = l.findIndex(x => x.id === f.id); if (i < 0) return; if (l.length >= PERSO_MAX) { A().toast?.(T('{n} fonds au plus : supprime-en un d’abord.', {n: PERSO_MAX}), 'error'); return; }
                l.splice(i + 1, 0, {...l[i], id: uid(), nom: T('{nm} (copie)', {nm: f.nom})}); put(l, T('Fond « {nm} » dupliqué.', {nm: f.nom}), before); }},
            ...extras,
            {icon: '🗑', label: T('Supprimer'), danger: true, run: () => { const before = list0(); put(before.filter(x => x.id !== f.id), T('Fond « {nm} » supprimé.', {nm: f.nom}), before); }}];
        if (rows.length) UI.menuAt(at, rows, {title: f.nom});
    }
    function renameDlg(f, onChange) {
        const done = v => { v = String(v || '').trim(); if (!v || v === f.nom) return; const before = persoRead(), l = persoRead(), x = l.find(y => y.id === f.id); if (!x) return; x.nom = v;
            if (!persoWrite(l)) return; onChange(); const msg = T('Fond « {a} » renommé « {b} ».', {a: f.nom, b: cleanFond(x)?.nom || v});
            if (A().undoToast) A().undoToast(msg, {undo: () => { persoWrite(before); onChange(); }}); else A().toast?.(msg); };
        const od = window.LCNDA_EXT?.openDialog;
        if (od) { od({eyebrow: T('Mes fonds'), title: T('Renommer le fond'), submitLabel: T('Renommer'), body: `<label>${esc(T('Nom du fond'))}<input name="nom" value="${esc(f.nom)}" maxlength="60" required></label>`, onSubmit: form => done(form.elements.nom.value)}); return; }
        openMaker({});
    }
    /** les couleurs du moment (Preset, couleur principale, thème) pour l'aperçu et les vignettes */
    const ctxNow = () => ({...lastCtx});
    const openG = {}; // les groupes ouverts ou fermés à la main (le temps de la visite)
    function bind(box) {
        if (!box || box.dataset.lcfBound) return; box.dataset.lcfBound = '1';
        const $ = s => box.querySelector(s), field = n => box.querySelector(`[data-lcf-f="${n}"]`);
        let pv = {dark: !!lastCtx.dark, page: 'fiche'};
        const sc = {mode: 'all', tab: tabDefault()}; // 📑 où poser le fond choisi : partout, ou un seul onglet
        const cur = () => read(Object.fromEntries(FIELDS.map(n => [n, field(n).value])));
        $('[data-lgd-scope]').innerHTML = scopeHtml(sc, 'lgd-scope-p');
        const draw = () => {
            const F = cur(), ctx = ctxNow();
            $('[data-lcf-choices]').innerHTML = pickerHtml({kind: sc.mode === 'tab' ? tabsRead()[sc.tab] || '' : F.kind, open: openG});
            $('[data-lcf-minebar]').hidden = ro();
            $('[data-lgd-scope]').hidden = ro(); $('[data-lgd-tabs]').innerHTML = tabsListHtml();
            paintThumbs(box, k => bgOf({...F, int: Math.max(F.int, 7)}, {...ctx, dark: false}, k, true)); // les vignettes un peu plus marquées, pour qu'on voie le motif
            box.querySelectorAll('[data-lcf-seg="size"] button').forEach(b => b.classList.toggle('is-active', b.dataset.v === F.size));
            box.querySelectorAll('[data-lcf-seg="pvmode"] button').forEach(b => b.classList.toggle('is-active', (b.dataset.v === 'sombre') === pv.dark));
            box.querySelectorAll('[data-lcf-seg="pvpage"] button').forEach(b => b.classList.toggle('is-active', b.dataset.v === pv.page));
            const ir = $('[data-lcf-int]'); if (Number(ir.value) !== F.int) ir.value = F.int;
            $('[data-lcf-intout]').textContent = F.int <= 2 ? 'à peine visible' : F.int <= 5 ? (F.int === 4 ? 'normale (comme avant)' : 'normale') : F.int <= 8 ? 'marquée' : 'bien marquée';
            const br = $('[data-lcf-blur]'); if (Number(br.value) !== F.blur) br.value = F.blur; $('[data-lcf-blurout]').textContent = F.blur < 4 ? 'léger' : F.blur < 12 ? 'fort' : 'très fort';
            box.querySelectorAll('[data-lcf-color]').forEach(b => b.classList.toggle('is-on', b.dataset.lcfColor === F.color));
            const own = $('[data-lcf-own]'); own.closest('label').classList.toggle('is-on', HEX.test(F.color)); if (HEX.test(F.color)) own.value = F.color;
            const pr = box.querySelector('.lcf-sw.is-principale'); if (pr) pr.style.background = HEX.test(ctx.blue || '') ? ctx.blue : '#0066cc';
            const th = box.querySelector('.lcf-sw.is-theme'); if (th) { th.style.background = HEX.test(ctx.line || '') ? ctx.line : '#111'; th.disabled = !ctx.line; th.title = ctx.line ? COLORS[4][2] : 'Les traits de mon thème : choisis d’abord un thème à toi (✎ Mes thèmes)'; }
            box.querySelectorAll('[data-lcf-area]').forEach(c => { c.checked = !F.off.includes(c.dataset.lcfArea); });
            $('[data-lcf-set="photo"]').hidden = F.kind !== 'photo';
            $('[data-lcf-pname]').textContent = photo() ? '✓ une photo est choisie' : 'Pas encore de photo : fond uni en attendant.';
            $('[data-lcf-nophoto]').hidden = !photo();
            $('[data-lcf-set="size"]').classList.toggle('is-off', ['uni', 'photo', 'degrade', 'halo', 'aquarelle'].includes(F.kind));
            $('[data-lcf-set="color"]').classList.toggle('is-off', ['uni', 'photo'].includes(F.kind));
            $('[data-lcf-set="int"]').classList.toggle('is-off', F.kind === 'uni');
            // l'aperçu
            const mini = $('[data-lcf-mini]'), ws = $('[data-lcf-ws]'), on = !F.off.includes(pv.page);
            mini.classList.toggle('is-dark', pv.dark);
            const pctx = {...ctx, dark: pv.dark}, b = on ? (F.kind === 'photo' ? bgOf(F, pctx, 'photo', true) : bgOf(F, pctx)) : {img: 'none', size: 'auto'};
            ws.style.backgroundImage = b.img; ws.style.backgroundSize = b.size; ws.style.backgroundPosition = b.photo ? 'center' : '0 0';
            box.querySelectorAll('.lcf-top span').forEach(s => s.classList.toggle('on', s.dataset.p === pv.page));
            $('[data-lcf-title]').textContent = {fiche: 'Louise BORIE', dash: 'Vue d’ensemble', reg: 'Thème et couleurs'}[pv.page];
            $('[data-lcf-pvnote]').textContent = !on ? 'Cette page est décochée dans « Sur quelles pages » : fond uni ici.' : F.kind === 'uni' ? 'Fond uni : rien derrière les blocs.' : F.kind === 'photo' && !photo() ? 'Choisis une photo : en attendant, la maison de l’exemple.' : `${F.kind.startsWith('perso:') ? persoGet(F.kind)?.nom : KINDS.find(k => k[0] === F.kind)[1]} — ${pv.dark ? 'en mode sombre, le motif s’éclaircit tout seul' : 'la couleur du papier vient du Preset'}.`;
            // ce qui passe devant (validé) : on le dit au lieu de laisser croire que le choix ne marche pas
            const root = document.documentElement, prio = [];
            if (root.classList.contains('a11y-contrast')) prio.push('Accessibilité → « Contraste élevé » est activé : il met un fond uni partout, il passe devant ce réglage.');
            if (root.classList.contains('a11y-simple')) prio.push('Accessibilité → « Une chose à la fois » est activé : il met un fond uni partout, il passe devant ce réglage.');
            try { const G = window.LCNDA_DESIGNS?.read?.(); if (G?.a1?.v === 'papier') prio.push('Style des fiches « Papier ancien » : sur une fiche, son grain de papier passe devant ce fond.'); } catch (_) {}
            const pe = $('[data-lcf-prio]'); pe.hidden = !prio.length; pe.innerHTML = prio.map(esc).join('<br>');
        };
        const set = patch => { Object.entries(patch).forEach(([n, v]) => { const f = field(n); if (f) f.value = v; }); if ('bgKind' in patch) field('grid').value = patch.bgKind === 'uni' ? 'off' : 'on'; // le fond choisi décide (« grid » suit)
            const d = {...readDesign(), ...Object.fromEntries(FIELDS.map(n => [n, field(n).value]))}; apply(d, lastCtx); // tout de suite à l'écran ; le formulaire le garde (✓ Enregistré, ↶ Annuler)
            field('bgKind').dispatchEvent(new Event('change', {bubbles: true})); draw(); };
        box.addEventListener('click', e => {
            const gh = e.target.closest('[data-lcf-group]'); if (gh) { const g = gh.dataset.lcfGroup; openG[g] = gh.getAttribute('aria-expanded') !== 'true'; draw(); box.querySelector(`[data-lcf-group="${g}"]`)?.focus({preventScroll: true}); return; }
            if (e.target.closest('[data-lcf-create]')) { if (!ro()) openMaker({from: cur().kind, pages: true, scope: sc, onTab: () => { openG.mes = true; draw(); }, onUse: id => { const g = 'mes'; openG[g] = true; set({bgKind: 'perso:' + id}); }, onChange: () => { apply(lastDesign || readDesign(), lastCtx); draw(); }}); return; }
            const tc = e.target.closest('[data-lgd-tabclear]'); if (tc) { tabSet(tc.dataset.lgdTabclear, '', draw); return; }
            const k = e.target.closest('[data-lcf-kind]'); if (k) { if (sc.mode === 'tab' && !ro()) { tabSet(sc.tab, k.dataset.lcfKind, draw); return; } set({bgKind: k.dataset.lcfKind}); if (k.dataset.lcfKind === 'photo' && !photo()) $('[data-lcf-file]').click(); return; }
            const sb = e.target.closest('[data-lcf-seg] button'); if (sb) { const g = sb.parentElement.dataset.lcfSeg;
                if (g === 'size') set({bgSize: sb.dataset.v}); else { if (g === 'pvmode') pv.dark = sb.dataset.v === 'sombre'; if (g === 'pvpage') pv.page = sb.dataset.v; draw(); } return; }
            const c = e.target.closest('[data-lcf-color]'); if (c && !c.disabled) { set({bgColor: c.dataset.lcfColor}); return; }
            if (e.target.closest('[data-lcf-nophoto]')) { try { localStorage.removeItem(PHOTO_KEY); } catch (_) {} Object.assign(blurred, {src: '', url: ''}); set({}); return; }
            if (e.target.closest('[data-lcf-reset]')) set({bgKind: 'carreaux', bgSize: 'm', bgInt: '4', bgColor: 'avant', bgWhere: '', bgBlur: '10'});
        });
        box.addEventListener('keydown', e => pickerKeys(e, box)); // ← → ↑ ↓ entre les vignettes
        box.addEventListener('contextmenu', e => { const k = e.target.closest('[data-lcf-kind^="perso:"]'); if (!k) return; e.preventDefault(); mineMenu(k.dataset.lcfKind, {x: e.clientX, y: e.clientY}, {onChange: () => { apply(readDesign(), lastCtx); draw(); }}); });
        $('[data-lcf-int]').addEventListener('change', e => set({bgInt: e.target.value}));
        $('[data-lcf-int]').addEventListener('input', e => { field('bgInt').value = e.target.value; draw(); });
        $('[data-lcf-blur]').addEventListener('change', e => set({bgBlur: e.target.value}));
        $('[data-lcf-own]').addEventListener('change', e => { if (HEX.test(e.target.value)) set({bgColor: e.target.value.toLowerCase()}); });
        box.addEventListener('change', e => { if (scopeChange(e, sc)) { e.stopPropagation(); draw(); return; } const a = e.target.closest('[data-lcf-area]'); if (!a) return; e.stopPropagation(); const off = [...box.querySelectorAll('[data-lcf-area]')].filter(x => !x.checked).map(x => x.dataset.lcfArea); set({bgWhere: off.join(' ')}); });
        $('[data-lcf-file]').addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (!/^image\//.test(f.type)) { A().toast?.('Ce fichier n’est pas une image.', 'error'); return; }
            const img = new Image(), url = URL.createObjectURL(f);
            img.onload = () => { URL.revokeObjectURL(url); try { const k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                localStorage.setItem(PHOTO_KEY, c.toDataURL('image/jpeg', .8)); } catch (_) { A().toast?.('La photo est trop lourde pour être gardée.', 'error'); return; }
                set({bgKind: 'photo'}); };
            img.onerror = () => { URL.revokeObjectURL(url); A().toast?.('Image illisible.', 'error'); }; img.src = url; });
        draw();
        box.lcfDraw = draw;
    }

    /* ═════════ ✏️ Créer mon fond : la fenêtre (mes fonds + un petit éditeur de tuile) ═════════
     * (L'éditeur « ✏️ Créer mon trait » des cadres, heritage-cadres-traits.js, est lié aux traits de cadre — 9 morceaux
     * de border-image, rangés dans ext.cadres.traits — : il n'a pas d'API de tuile réutilisable, d'où ce petit éditeur.) */
    const ED_TOOLS = [['rect', '▭', 'Rectangle'], ['circle', '◯', 'Cercle'], ['ellipse', '⬭', 'Ellipse'], ['line', '╱', 'Ligne'], ['path', '✎', 'Tracé'], ['dot', '•', 'Point']];
    const ED_SIZES = [8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 120, 160, 200];
    const uid = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 20);
    const nb = x => String(Math.round(x * 100) / 100);
    function download(name, text) {
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'})); a.download = name;
            document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (e) { console.error(e); }
    }
    const fileName = nom => `fond-${String(nom || 'fond').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40) || 'fond'}.json`;
    /** un fichier importé (un fond exporté, ou un .svg) → un fond vérifié, avec un nouvel id ; null si refusé */
    function fromFile(text, name) {
        const t = String(text || '').trim();
        if (t.startsWith('{') || t.startsWith('[')) { let o = null; try { o = JSON.parse(t); } catch (_) { return null; } if (Array.isArray(o)) o = o[0];
            return o && typeof o === 'object' ? cleanFond({id: uid(), nom: o.nom ?? o.name ?? '', svg: o.svg, r: o.r, g: o.g}) : null; }
        if (t.includes('<svg')) return cleanFond({id: uid(), nom: String(name || '').replace(/\.[a-z0-9]+$/i, ''), svg: t, r: {}});
        return null;
    }
    const kindLabel = k => (String(k).startsWith('perso:') ? persoGet(k)?.nom || '' : (KINDS.find(x => x[0] === k) || [])[1] || '');
    let dlg = null;
    function openMaker(o = {}) {
        if (ro()) return null;
        if (dlg) dlg.close();
        const el = document.createElement('dialog');
        el.className = 'modal lcf-dlg'; el.setAttribute('aria-labelledby', 'lcf-dlg-title'); el.setAttribute('data-ui-off', '1');
        document.body.appendChild(el);
        let view = 'home', ed = null, msg = '', pvDark = !!lastCtx.dark;
        const sc = o.scope || {mode: 'all', tab: tabDefault()}, scoped = !!o.pages && !ro(); // 📑 partout, ou un seul onglet (depuis le Fond des pages)
        const scopeBox = n => (scoped ? `<div class="lgd-scope lcf-mk-scope">${scopeHtml(sc, n)}</div>` : '');
        /** « Utiliser » : partout (o.onUse), ou seulement sur l'onglet choisi */
        const useIt = id => { if (scoped && sc.mode === 'tab') { tabSet(sc.tab, 'perso:' + id, () => { try { o.onTab?.(); } catch (e) { console.error(e); } }); changed(); return; } try { o.onUse?.(id); } catch (e) { console.error(e); } };
        const hist = []; // ↶ Annuler de la liste (renommer, dupliquer, supprimer, importer)
        const changed = () => { try { o.onChange?.(); } catch (e) { console.error(e); } };
        const listChange = (next, text) => { hist.push(persoRead()); persoWrite(next); msg = text || ''; changed(); draw(); };
        const Fnow = () => read(readDesign());
        const thumb = f => { const b = persoBg(f, Fnow(), {...lastCtx, dark: false}, true); return `background-image:${b.img};background-size:${b.size}`; };
        const fromOptions = () => {
            const mine = persoRead(), tiles = Object.keys(TILES);
            return `<option value="">${esc(T('— un fond —'))}</option>${GROUPS.map(([, l, ks]) => { const kk = ks.filter(k => tiles.includes(k)); return kk.length ? `<optgroup label="${esc(T(l))}">${kk.map(k => `<option value="${k}"${o.from === k ? ' selected' : ''}>${esc(T(kindLabel(k)))}</option>`).join('')}</optgroup>` : ''; }).join('')}${mine.length ? `<optgroup label="${esc(T('Mes fonds'))}">${mine.map(f => `<option value="perso:${esc(f.id)}"${o.from === 'perso:' + f.id ? ' selected' : ''}>${esc(f.nom)}</option>`).join('')}</optgroup>` : ''}`;
        };
        function home() {
            const list = persoRead();
            return `<div class="modal-head"><div><span class="eyebrow">${esc(o.eyebrow || T('Fond des pages'))}</span><h2 id="lcf-dlg-title">✏️ ${esc(T('Mes fonds'))}</h2></div><button type="button" class="icon-button" data-mk-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="modal-body lcf-mk-home">
                    <p class="muted">${esc(T('Un fond à toi : une petite tuile dessinée qui se répète derrière les pages, toujours très pâle.'))}</p>
                    <div class="lcf-mk-start">
                        <button type="button" class="button small" data-mk-blank>＋ ${esc(T('Vierge', {ctx: 'vide'}))}</button>
                        <label class="lcf-mk-from"><span>${esc(T('À partir de…'))}</span><select data-mk-from aria-label="${esc(T('À partir de…'))}">${fromOptions()}</select></label>
                        <button type="button" class="button small secondary" data-mk-fromgo>${esc(T('Partir de ce fond'))}</button>
                        <button type="button" class="button small secondary" data-mk-import>${esc(T('⤒ Importer un fichier…'))}</button>
                        <button type="button" class="button small secondary" data-mk-lib>📚 ${esc(T('Depuis la bibliothèque de formes'))}</button>
                        <input type="file" accept=".json,.svg,application/json,image/svg+xml" data-mk-file hidden>
                    </div>
                    ${msg ? `<p class="lcf-mk-msg" role="status">${esc(msg)}</p>` : ''}
                    ${list.length ? `<ul class="lcf-mk-list">${list.map(f => `<li data-mk-row="${esc(f.id)}">
                        <i class="lcf-mk-mini" style="${esc(thumb(f))}"></i>
                        <input type="text" value="${esc(f.nom)}" maxlength="60" data-mk-name="${esc(f.id)}" aria-label="${esc(T('Nom du fond'))}">
                        <span class="lcf-mk-acts">
                            <button type="button" class="button small" data-mk-use="${esc(f.id)}">${esc(T('Utiliser'))}</button>
                            <button type="button" class="button small secondary" data-mk-edit="${esc(f.id)}">✎ ${esc(T('Modifier'))}</button>
                            <button type="button" class="icon-button small" data-mk-dup="${esc(f.id)}" title="${esc(T('⧉ Dupliquer'))}" aria-label="${esc(T('⧉ Dupliquer'))}">⧉</button>
                            <button type="button" class="icon-button small" data-mk-export="${esc(f.id)}" title="${esc(T('⤓ Exporter en fichier'))}" aria-label="${esc(T('⤓ Exporter en fichier'))}">⤓</button>
                            <button type="button" class="icon-button small" data-mk-del="${esc(f.id)}" title="${esc(T('🗑 Supprimer'))}" aria-label="${esc(T('🗑 Supprimer'))}">🗑</button>
                        </span></li>`).join('')}</ul>` : `<p class="muted">${esc(T('Tu n’as pas encore de fond à toi.'))}</p>`}
                    ${scopeBox('lgd-scope-h')}
                    ${scoped ? `<div class="lgd-tabs"><h3 class="lgd-h">📑 ${esc(T('Fonds par onglet'))}</h3>${tabsListHtml()}</div>` : ''}
                </div>
                <div class="modal-actions"><button type="button" class="button small secondary" data-mk-undo ${hist.length ? '' : 'disabled'}>${esc(T('↶ Annuler'))}</button><span class="spacer"></span><button type="button" class="button small" data-mk-x>${esc(T('Fermer'))}</button></div>`;
        }
        /* ── l'éditeur ── */
        function startEdit(f, fromName, svg) {
            const base = svg || f?.svg || '', [w, h] = base ? svgSize(base) : [32, 32];
            ed = {id: f?.id || null, nom: f?.nom || (fromName ? T('{nm} (à moi)', {nm: fromName}) : T('Mon fond')), w: w || 32, h: h || 32, fond: base ? innerOf(base) : '', shapes: [],
                tool: 'circle', fill: true, sw: 1, color: '', r: f ? {...f.r} : {sc: 1, rot: 0, dec: false, op: .12}, hist: [], draft: '', g: f?.g || null, gst: null};
            view = 'edit'; msg = ''; draw();
        }
        const edSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" width="${ed.w}" height="${ed.h}" viewBox="0 0 ${ed.w} ${ed.h}">${ed.fond}${ed.shapes.join('')}</svg>`;
        const edFond = () => cleanFond({id: ed.id || 'apercu', nom: ed.nom, svg: edSvg(), r: ed.r, g: ed.g});
        function grid() {
            const {w, h} = ed, step = Math.max(w, h) <= 40 ? 2 : Math.max(w, h) <= 96 ? 4 : 8, out = [];
            for (let x = step; x < w; x += step) out.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}"/>`);
            for (let y = step; y < h; y += step) out.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}"/>`);
            return `<g class="lcf-mk-grid">${out.join('')}</g><rect class="lcf-mk-edge" x="0" y="0" width="${w}" height="${h}"/>`;
        }
        const kb = () => String(Math.round(new Blob([edSvg()]).size / 102.4) / 10).replace('.', ',');
        const pvStyle = () => { const f = edFond(); if (!f) return ''; const b = persoBg(f, Fnow(), {...lastCtx, dark: pvDark});
            return `background-image:${b.img};background-size:${b.size}${b.blend ? `;background-blend-mode:${b.blend}` : ''}${b.grad?.where === 'cartes' ? `;--lgd-card:${b.grad.card}` : ''}`; };
        function edit() {
            const {w, h} = ed, colorOwn = /^#[0-9a-f]{6}$/i.test(ed.color);
            const sel = (attr, vals, cur, fmt = v => v) => `<select ${attr}>${vals.map(v => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${esc(fmt(v))}</option>`).join('')}</select>`;
            return `<div class="modal-head"><div><span class="eyebrow">${esc(T('Mes fonds'))}</span><h2 id="lcf-dlg-title">✏️ ${esc(ed.id ? T('Modifier « {nm} »', {nm: ed.nom}) : T('Nouveau fond'))}</h2></div><button type="button" class="icon-button" data-mk-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="modal-body lcf-mk-ed">
                    <div class="lcf-mk-canvas">
                        <svg viewBox="0 0 ${w} ${h}" data-mk-canvas role="img" aria-label="${esc(T('La tuile : dessine dedans'))}" style="aspect-ratio:${w} / ${h};color:${pvDark ? '#eee' : '#0066cc'}">${grid()}<g data-mk-art>${ed.fond}${ed.shapes.join('')}</g><g data-mk-draft>${ed.draft}</g></svg>
                        <small class="muted">${esc(T('La tuile se répète tout autour : ce qui touche un bord continue de l’autre côté.'))}</small>
                        <div class="lcf-mk-tools" role="group" aria-label="${esc(T('Outil'))}">${ED_TOOLS.map(([k, ic, l]) => `<button type="button" class="button small secondary" data-mk-tool="${k}" aria-pressed="${ed.tool === k}" title="${esc(T(l))}"><span aria-hidden="true">${ic}</span> ${esc(T(l))}</button>`).join('')}</div>
                        <div class="lcf-mk-row">
                            <label><input type="checkbox" data-mk-fill ${ed.fill ? 'checked' : ''} ${['line', 'path'].includes(ed.tool) ? 'disabled' : ''}> ${esc(T('Rempli'))}</label>
                            <label class="lcf-mk-f is-num"><span>${esc(T('Épaisseur'))}</span><input type="number" min="0.5" max="8" step="0.5" value="${ed.sw}" data-mk-sw></label>
                            <label class="lcf-mk-f"><span>${esc(T('Couleur'))}</span><select data-mk-color><option value=""${colorOwn ? '' : ' selected'}>${esc(T('Suit le thème (currentColor)'))}</option><option value="own"${colorOwn ? ' selected' : ''}>${esc(T('Une couleur à moi'))}</option></select></label>
                            <input type="color" data-mk-own value="${colorOwn ? ed.color : '#8b5a2b'}" ${colorOwn ? '' : 'hidden'} aria-label="${esc(T('Une couleur à moi'))}">
                        </div>
                        <div class="lcf-mk-row"><button type="button" class="button small secondary" data-mk-eundo ${ed.hist.length ? '' : 'disabled'}>${esc(T('↶ Annuler'))}</button><button type="button" class="button small secondary" data-mk-clear ${ed.fond || ed.shapes.length ? '' : 'disabled'}>${esc(T('🗑 Tout effacer'))}</button></div>
                        ${window.LCNDA_GRAD ? '<section data-mk-grad></section>' : ''}
                    </div>
                    <div class="lcf-mk-side">
                        <label class="lcf-mk-f"><span>${esc(T('Nom du fond'))}</span><input type="text" maxlength="60" value="${esc(ed.nom)}" data-mk-nom></label>
                        <div class="lcf-mk-row">
                            <label class="lcf-mk-f is-num"><span>${esc(T('Largeur de la tuile'))}</span>${sel('data-mk-w', [...new Set([...ED_SIZES, w])].sort((a, b) => a - b), w)}</label>
                            <label class="lcf-mk-f is-num"><span>${esc(T('Hauteur'))}</span>${sel('data-mk-h', [...new Set([...ED_SIZES, h])].sort((a, b) => a - b), h)}</label>
                        </div>
                        <div class="lcf-mk-row">
                            <label class="lcf-mk-f is-num"><span>${esc(T('Échelle'))}</span>${sel('data-mk-sc', [.5, .75, 1, 1.25, 1.5, 2, 3, 4], ed.r.sc, v => `× ${String(v).replace('.', ',')}`)}</label>
                            <label class="lcf-mk-f is-num"><span>${esc(T('Rotation'))}</span>${sel('data-mk-rot', ROTS, ed.r.rot, v => `${v}°`)}</label>
                        </div>
                        <label class="lcf-mk-f"><span>${esc(T('Opacité'))} <output>${Math.round(ed.r.op * 100)} %</output></span><input type="range" min="2" max="${OP_MAX * 100}" step="1" value="${Math.round(ed.r.op * 100)}" data-mk-op></label>
                        <small class="muted">${esc(T('Plafonnée à {n} % pour rester pâle et ne jamais gêner la lecture.', {n: OP_MAX * 100}))}</small>
                        <label><input type="checkbox" data-mk-dec ${ed.r.dec ? 'checked' : ''}> ${esc(T('Décaler une rangée sur deux (en quinconce)'))}</label>
                        <div class="lcf-pvh"><b>👁 ${esc(T('Aperçu'))}</b><div class="segmented lcf-seg"><button type="button" data-mk-pv="clair" class="${pvDark ? '' : 'is-active'}">☀︎ ${esc(T('Clair'))}</button><button type="button" data-mk-pv="sombre" class="${pvDark ? 'is-active' : ''}">☾ ${esc(T('Sombre'))}</button></div></div>
                        <div class="lcf-mini lcf-mk-mini${pvDark ? ' is-dark' : ''}"><div class="lcf-ws" data-mk-pv-ws style="${esc(pvStyle())}"><div class="lcf-content"><h5>Louise BORIE</h5><div class="lcf-c">Identité<u></u><u></u><u></u></div><div class="lcf-c">Événements<u></u><u></u></div></div></div></div>
                        <small class="muted" data-mk-kb>${esc(T('{n} Ko sur 16', {n: kb()}))}</small>
                    </div>
                </div>
                ${msg ? `<p class="lcf-mk-msg is-err" role="alert">${esc(msg)}</p>` : ''}
                ${scopeBox('lgd-scope-e')}
                <div class="modal-actions"><button type="button" class="button small secondary" data-mk-back>${esc(T('← Mes fonds'))}</button><span class="spacer"></span><button type="button" class="button small secondary" data-mk-save>${esc(T('💾 Enregistrer'))}</button><button type="button" class="button small" data-mk-saveuse>${esc(T('Enregistrer et utiliser'))}</button></div>`;
        }
        /* ── 📚 depuis la bibliothèque de formes : la forme devient le motif de la tuile ── */
        let lb = null;
        function libView() {
            const opt = (v, cur, l) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`;
            return `<div class="modal-head"><div><span class="eyebrow">${esc(T('Mes fonds'))}</span><h2 id="lcf-dlg-title">📚 ${esc(T('Depuis la bibliothèque de formes'))}</h2></div><button type="button" class="icon-button" data-mk-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="modal-body sp-make lcf-mk-lib">
                    <div data-mkl-picker></div>
                    <div class="sp-make-side">
                        <p class="sp-make-pick" data-mkl-pick></p>
                        <label><span>${esc(T('Taille du motif'))} <output data-mkl-o="size">${lb.size}</output></span><input type="range" min="8" max="64" step="2" value="${lb.size}" data-mkl-size></label>
                        <label><span>${esc(T('Espacement'))} <output data-mkl-o="gap">${lb.gap} %</output></span><input type="range" min="0" max="200" step="10" value="${lb.gap}" data-mkl-gap></label>
                        <label><span>${esc(T('Rotation'))}</span><select data-mkl-rot>${[0, 45, 90, 135, 180, 270].map(v => opt(v, lb.rot, v + '°')).join('')}</select></label>
                        <div class="sp-seg" role="group" aria-label="${esc(T('Rempli ou contour'))}"><button type="button" class="button small secondary" data-mkl-fill="1" aria-pressed="${lb.fill}">${esc(T('Rempli'))}</button><button type="button" class="button small secondary" data-mkl-fill="0" aria-pressed="${!lb.fill}">${esc(T('Contour'))}</button></div>
                        <label><span>${esc(T('Opacité'))} <output data-mkl-o="op">${Math.round(lb.op * 100)} %</output></span><input type="range" min="2" max="${OP_MAX * 100}" step="1" value="${Math.round(lb.op * 100)}" data-mkl-op></label>
                        <label class="sp-inline"><input type="checkbox" data-mkl-dec ${lb.dec ? 'checked' : ''}> ${esc(T('Décaler une rangée sur deux (en quinconce)'))}</label>
                        <div class="sp-make-pv" data-mkl-pv></div>
                        <small class="muted" data-mkl-kb></small>
                        <p class="sp-make-msg" data-mkl-msg role="status"></p>
                    </div>
                </div>
                <div class="modal-actions"><button type="button" class="button small secondary" data-mk-back>${esc(T('← Mes fonds'))}</button><span class="spacer"></span><button type="button" class="button small secondary" data-mkl-edit>✏️ ${esc(T('Continuer dans l’éditeur'))}</button><button type="button" class="button small secondary" data-mkl-save>${esc(T('💾 Enregistrer'))}</button><button type="button" class="button small" data-mkl-saveuse>${esc(T('Enregistrer et utiliser'))}</button></div>`;
        }
        /** le fond fait de la forme : {f (fond vérifié), svg} ou {err} */
        function libBuild() {
            const SP = window.LCNDA_EXT?.shapePicker;
            if (!lb.main || !SP) return {err: T('Choisis une forme dans la liste.')};
            const m = lb.size, W = Math.max(4, Math.round(m + m * lb.gap / 100));
            for (const prec of [0.1, 0.2, 0.5, 1]) {
                const p = SP.placed(lb.main, {size: m, cx: W / 2, cy: W / 2, rot: lb.rot, fill: lb.fill, sw: Math.max(0.5, Math.round(m / 16 * 2) / 2), prec});
                if (!p) continue;
                const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}">${p}</svg>`;
                const f = cleanFond({id: 'apercu', nom: lb.main.n, svg, r: {sc: 1, rot: 0, dec: lb.dec, op: lb.op}});
                if (f && f.svg.includes(' d="')) return {f, svg: f.svg};
            }
            return {err: T('Cette forme est trop détaillée pour un fond (16 Ko au plus, 4 000 signes par tracé). Choisis-en une plus simple.')};
        }
        function libRefresh() {
            if (!lb) return;
            const r = libBuild(), q = s => el.querySelector(s);
            const pick = q('[data-mkl-pick]'); if (pick) pick.innerHTML = lb.main ? `${esc(T('Motif :'))} <b data-i18n-off>${esc(lb.main.n)}</b>` : esc(T('Choisis une forme dans la liste.'));
            const pvEl = q('[data-mkl-pv]'); if (pvEl) { const b = r.f ? persoBg(r.f, Fnow(), {...lastCtx, dark: false}) : null; pvEl.setAttribute('style', b ? `background-image:${b.img};background-size:${b.size}` : ''); }
            const kb = q('[data-mkl-kb]'); if (kb) kb.textContent = r.svg ? T('{n} Ko sur 16', {n: String(Math.round(new Blob([r.svg]).size / 102.4) / 10).replace('.', ',')}) : '';
            const msgEl = q('[data-mkl-msg]'); if (msgEl) { msgEl.textContent = lb.main && r.err ? '⚠️ ' + r.err : ''; msgEl.classList.toggle('is-err', !!(lb.main && r.err)); }
            el.querySelectorAll('[data-mkl-edit], [data-mkl-save], [data-mkl-saveuse]').forEach(b => { b.disabled = !r.f; });
            el.querySelectorAll('[data-mkl-fill]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.mklFill === '1') === lb.fill)));
        }
        function openLib() {
            lb = {main: null, size: 20, gap: 80, rot: 0, fill: true, op: .12, dec: false, picker: null};
            view = 'lib'; msg = ''; el.innerHTML = libView();
            const host = el.querySelector('[data-mkl-picker]'), SP = window.LCNDA_EXT?.shapePicker;
            if (SP) lb.picker = SP.mount(host, {onPick: sh => { lb.main = sh; libRefresh(); }});
            else host.innerHTML = `<p class="muted">${esc(T('La bibliothèque de formes n’est pas disponible.'))}</p>`;
            libRefresh();
            setTimeout(() => lb?.picker?.focus(), 0);
        }
        const libClose = () => { lb?.picker?.destroy(); lb = null; };
        function libSave(use, toEditor) {
            const r = libBuild(); if (!r.f) { libRefresh(); return; }
            const nm = lb.main.n, R = {...r.f.r};
            if (toEditor) { libClose(); startEdit(null, nm, r.svg); ed.r = R; draw(); return; }
            const list = persoRead();
            if (list.length >= PERSO_MAX) { const m0 = el.querySelector('[data-mkl-msg]'); if (m0) { m0.textContent = '⚠️ ' + T('{n} fonds au plus : supprime-en un d’abord.', {n: PERSO_MAX}); m0.classList.add('is-err'); } return; }
            const id = uid(), f = cleanFond({id, nom: nm, svg: r.svg, r: R});
            hist.push(persoRead());
            if (!f || !persoWrite([...list, f])) { const m0 = el.querySelector('[data-mkl-msg]'); if (m0) m0.textContent = '⚠️ ' + T('Ce dessin ne peut pas être gardé.'); return; }
            changed(); libClose();
            if (use) { useIt(id); el.close(); return; }
            view = 'home'; msg = T('Fond « {nm} » enregistré.', {nm: f.nom}); draw();
        }
        const libInput = x => {
            const d = x.dataset || {};
            if ('mklSize' in d) lb.size = Math.max(8, Math.min(64, Number(x.value) || 20));
            else if ('mklGap' in d) lb.gap = Math.max(0, Math.min(200, Number(x.value) || 0));
            else if ('mklRot' in d) lb.rot = [0, 45, 90, 135, 180, 270].includes(Number(x.value)) ? Number(x.value) : 0;
            else if ('mklOp' in d) lb.op = Math.max(.02, Math.min(OP_MAX, Number(x.value) / 100));
            else if ('mklDec' in d) lb.dec = x.checked;
            else return;
            const k = 'mklSize' in d ? 'size' : 'mklGap' in d ? 'gap' : 'mklOp' in d ? 'op' : '';
            const out = k && el.querySelector(`[data-mkl-o="${k}"]`); if (out) out.textContent = k === 'size' ? x.value : `${x.value} %`;
            libRefresh();
        };
        function draw() {
            const all = () => [...el.querySelectorAll('button, input, select')];
            const focus = document.activeElement && el.contains(document.activeElement) ? all().indexOf(document.activeElement) : -1;
            el.innerHTML = view === 'edit' ? edit() : home();
            const gh = view === 'edit' && el.querySelector('[data-mk-grad]'); // 🌈 le dégradé derrière le motif (app-fond-degrade.js)
            if (gh) { const m = window.LCNDA_GRAD.mount(gh, ed.g, {state: ed.gst, onChange: g => { ed.g = g; refresh(); }, preview: () => el.querySelector('[data-mk-pv-ws]')}); ed.gst = m.state; }
            if (focus >= 0) { try { all()[focus]?.focus({preventScroll: true}); } catch (_) {} }
        }
        function refresh() {
            const art = el.querySelector('[data-mk-art]'); if (art) art.innerHTML = ed.fond + ed.shapes.join('');
            const dr = el.querySelector('[data-mk-draft]'); if (dr) dr.innerHTML = ed.draft;
            const ws = el.querySelector('[data-mk-pv-ws]'); if (ws) ws.setAttribute('style', pvStyle());
            const k = el.querySelector('[data-mk-kb]'); if (k) k.textContent = T('{n} Ko sur 16', {n: kb()});
        }
        const push = () => ed.hist.push({fond: ed.fond, shapes: [...ed.shapes]});
        function save(use) {
            const id = ed.id || uid(), f = cleanFond({id, nom: ed.nom, svg: edSvg(), r: ed.r, g: ed.g});
            if (!f) { msg = new Blob([edSvg()]).size > SVG_MAX ? T('Le dessin est trop grand (16 Ko au plus) : retire quelques formes.') : T('Ce dessin ne peut pas être gardé.'); draw(); return; }
            const list = persoRead(), i = list.findIndex(x => x.id === id);
            if (i < 0 && list.length >= PERSO_MAX) { msg = T('{n} fonds au plus : supprime-en un d’abord.', {n: PERSO_MAX}); draw(); return; }
            hist.push(persoRead());
            if (i >= 0) list[i] = f; else list.push(f);
            if (!persoWrite(list)) { msg = T('Ce dessin ne peut pas être gardé.'); draw(); return; }
            changed();
            if (use) { useIt(id); el.close(); return; }
            view = 'home'; ed = null; msg = T('Fond « {nm} » enregistré.', {nm: f.nom}); draw();
        }
        /* ── le dessin à la souris (ou au doigt) ── */
        let drag = null;
        const pt = (e, step) => { const sv = el.querySelector('[data-mk-canvas]'), r = sv.getBoundingClientRect(), q = (v, M) => Math.max(0, Math.min(M, Math.round(v / step) * step));
            return [q((e.clientX - r.left) / r.width * ed.w, ed.w), q((e.clientY - r.top) / r.height * ed.h, ed.h)]; };
        const col = () => (/^#[0-9a-f]{6}$/i.test(ed.color) ? ed.color : 'currentColor');
        const paint = () => (ed.fill && !['line', 'path'].includes(ed.tool) ? `fill="${col()}"` : `fill="none" stroke="${col()}" stroke-width="${nb(ed.sw)}"`);
        function shapeOf(a, b, pts) {
            const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]);
            if (ed.tool === 'rect') return dx && dy ? `<rect x="${nb(Math.min(a[0], b[0]))}" y="${nb(Math.min(a[1], b[1]))}" width="${nb(dx)}" height="${nb(dy)}" ${paint()}/>` : '';
            if (ed.tool === 'circle') { const r = Math.hypot(dx, dy); return r ? `<circle cx="${nb(a[0])}" cy="${nb(a[1])}" r="${nb(r)}" ${paint()}/>` : ''; }
            if (ed.tool === 'ellipse') return dx && dy ? `<ellipse cx="${nb(a[0])}" cy="${nb(a[1])}" rx="${nb(dx)}" ry="${nb(dy)}" ${paint()}/>` : '';
            if (ed.tool === 'dot') return `<circle cx="${nb(b[0])}" cy="${nb(b[1])}" r="${nb(Math.max(.5, ed.sw))}" fill="${col()}"/>`;
            if (ed.tool === 'line') return dx || dy ? `<line x1="${nb(a[0])}" y1="${nb(a[1])}" x2="${nb(b[0])}" y2="${nb(b[1])}" stroke="${col()}" stroke-width="${nb(ed.sw)}" stroke-linecap="round"/>` : '';
            return pts.length > 1 ? `<polyline points="${pts.map(p => p.map(nb).join(',')).join(' ')}" fill="none" stroke="${col()}" stroke-width="${nb(ed.sw)}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
        }
        el.addEventListener('pointerdown', e => {
            if (view !== 'edit' || !e.target.closest?.('[data-mk-canvas]') || e.button > 0) return;
            e.preventDefault(); const step = ed.tool === 'path' ? .5 : 1, a = pt(e, step);
            drag = {a, b: a, pts: [a], step, id: e.pointerId};
            try { e.target.closest('[data-mk-canvas]').setPointerCapture(e.pointerId); } catch (_) {}
        });
        el.addEventListener('pointermove', e => {
            if (!drag || e.pointerId !== drag.id) return;
            const b = pt(e, drag.step), last = drag.pts[drag.pts.length - 1]; drag.b = b;
            if (ed.tool === 'path' && (last[0] !== b[0] || last[1] !== b[1]) && drag.pts.length < 200) drag.pts.push(b);
            ed.draft = shapeOf(drag.a, b, drag.pts); refresh();
        });
        const end = e => { if (!drag || e.pointerId !== drag.id) return; const sh = shapeOf(drag.a, drag.b, drag.pts); drag = null; ed.draft = '';
            if (sh) { push(); ed.shapes.push(sh); draw(); } else refresh(); };
        el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
        /* ── les boutons ── */
        el.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !el.contains(b)) return; const d = b.dataset;
            if ('mkX' in d) { el.close(); return; }
            if ('mkBlank' in d) { startEdit(null); return; }
            if ('mkFromgo' in d) { const k = el.querySelector('[data-mk-from]')?.value, svg = k ? tileSvg(k) : '';
                if (!svg) { msg = T('Choisis d’abord un fond dans la liste.'); draw(); return; }
                const base = k.startsWith('perso:') ? persoGet(k) : null; startEdit(null, kindLabel(k), svg); if (base) { ed.r = {...base.r}; ed.g = base.g || null; draw(); } return; }
            if ('mkImport' in d) { el.querySelector('[data-mk-file]')?.click(); return; }
            if ('mkLib' in d) { openLib(); return; }
            if (d.mklFill && lb) { lb.fill = d.mklFill === '1'; libRefresh(); return; }
            if ('mklEdit' in d) { libSave(false, true); return; }
            if ('mklSave' in d) { libSave(false); return; }
            if ('mklSaveuse' in d) { libSave(true); return; }
            if ('mkUndo' in d) { if (!hist.length) return; persoWrite(hist.pop()); msg = T('Annulé.'); changed(); draw(); return; }
            if (d.mkUse) { useIt(d.mkUse); el.close(); return; }
            if (d.lgdTabclear) { tabSet(d.lgdTabclear, '', () => { changed(); if (view === 'home') draw(); }); return; }
            if (d.mkEdit) { const f = persoGet('perso:' + d.mkEdit); if (f) startEdit(f); return; }
            if (d.mkDup) { const list = persoRead(), f = list.find(x => x.id === d.mkDup); if (!f) return; if (list.length >= PERSO_MAX) { msg = T('{n} fonds au plus : supprime-en un d’abord.', {n: PERSO_MAX}); draw(); return; }
                list.splice(list.indexOf(f) + 1, 0, {...f, id: uid(), nom: T('{nm} (copie)', {nm: f.nom})}); listChange(list, T('Fond « {nm} » dupliqué.', {nm: f.nom})); return; }
            if (d.mkDel) { const list = persoRead(), f = list.find(x => x.id === d.mkDel); if (!f) return; listChange(list.filter(x => x.id !== f.id), T('Fond « {nm} » supprimé. « ↶ Annuler » le remet.', {nm: f.nom})); return; }
            if (d.mkExport) { const f = persoGet('perso:' + d.mkExport); if (f) download(fileName(f.nom), JSON.stringify({format: 'lcnda-fond', v: 1, nom: f.nom, svg: f.svg, r: f.r, ...(f.g ? {g: f.g} : {})}, null, 1)); return; }
            if (d.mkTool) { ed.tool = d.mkTool; draw(); return; }
            if (d.mkPv) { pvDark = d.mkPv === 'sombre'; draw(); return; }
            if ('mkEundo' in d) { const h = ed.hist.pop(); if (h) { ed.fond = h.fond; ed.shapes = h.shapes; } draw(); return; }
            if ('mkClear' in d) { push(); ed.fond = ''; ed.shapes = []; draw(); return; }
            if ('mkBack' in d) { libClose(); view = 'home'; ed = null; msg = ''; draw(); return; }
            if ('mkSave' in d) { save(false); return; }
            if ('mkSaveuse' in d) save(true);
        });
        el.addEventListener('change', async e => {
            const x = e.target, d = x.dataset || {};
            if (scopeChange(e, sc)) return;
            if (x.closest?.('[data-mk-grad]')) return; // (le dégradé a son propre suivi)
            if (view === 'lib') { if (lb) libInput(x); return; }
            if (d.mkName) { const list = persoRead(), f = list.find(y => y.id === d.mkName), v = x.value.trim(); if (!f || !v || v === f.nom) return; const before = f.nom; f.nom = v; listChange(list, T('Fond « {a} » renommé « {b} ».', {a: before, b: cleanFond(f)?.nom || v})); return; }
            if ('mkFile' in d) { const file = x.files?.[0]; x.value = ''; if (!file) return;
                if (file.size > SVG_MAX * 4) { msg = T('Ce fichier est trop gros pour un fond.'); draw(); return; }
                const f = fromFile(await file.text(), file.name); if (!f) { msg = T('Ce fichier n’est pas un fond (ou son dessin a été refusé).'); draw(); return; }
                const list = persoRead(); if (list.length >= PERSO_MAX) { msg = T('{n} fonds au plus : supprime-en un d’abord.', {n: PERSO_MAX}); draw(); return; }
                listChange([...list, f], T('Fond « {nm} » importé.', {nm: f.nom})); return; }
            if (!ed) return;
            if ('mkFill' in d) { ed.fill = x.checked; return; }
            if ('mkSw' in d) { const v = Math.round(Number(x.value) * 2) / 2; ed.sw = Number.isFinite(v) ? Math.max(.5, Math.min(8, v)) : 1; x.value = ed.sw; return; }
            if ('mkColor' in d) { ed.color = x.value === 'own' ? (el.querySelector('[data-mk-own]')?.value || '#8b5a2b') : ''; draw(); return; }
            if ('mkOwn' in d) { if (/^#[0-9a-f]{6}$/i.test(x.value)) ed.color = x.value.toLowerCase(); return; }
            if ('mkW' in d || 'mkH' in d) { const v = Number(x.value); if (v >= 4 && v <= 400) { ed['mkW' in d ? 'w' : 'h'] = v; draw(); } return; }
            if ('mkSc' in d) { ed.r.sc = Number(x.value) || 1; refresh(); return; }
            if ('mkRot' in d) { ed.r.rot = ROTS.includes(Number(x.value)) ? Number(x.value) : 0; refresh(); return; }
            if ('mkDec' in d) { ed.r.dec = x.checked; refresh(); return; }
            if ('mkOp' in d) { draw(); }
        });
        el.addEventListener('input', e => {
            if (e.target.closest?.('[data-mk-grad]')) return;
            if (view === 'lib' && lb && e.target.matches('input[type=range]')) { libInput(e.target); return; }
            if (!ed) return;
            if (e.target.matches('[data-mk-nom]')) { ed.nom = e.target.value; return; }
            if (e.target.matches('[data-mk-op]')) { ed.r.op = Math.max(.02, Math.min(OP_MAX, Number(e.target.value) / 100)); const out = e.target.closest('label')?.querySelector('output'); if (out) out.textContent = `${Math.round(ed.r.op * 100)} %`; refresh(); }
        });
        el.addEventListener('keydown', e => {
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.matches('input[type=text], input[type=number]')) { e.preventDefault(); el.querySelector(view === 'edit' ? '[data-mk-eundo]' : '[data-mk-undo]')?.click(); }
        });
        el.addEventListener('close', () => { libClose(); el.remove(); if (dlg === el) dlg = null; try { o.onClose?.(); } catch (e) { console.error(e); } });
        dlg = el; draw(); el.showModal();
        if (o.edit) { const f0 = persoGet('perso:' + o.edit); if (f0) startEdit(f0); } // « Modifier » depuis le clic droit d'une vignette
        return {el, close: () => el.close()};
    }

    window.LCNDA_FOND = {BOARD_BASE, BOARD_DARK, pickerHtml, paintThumbs, pickerKeys, mineMenu, persoGet, KINDS, GROUPS, AREAS, PHOTO_KEY, PERSO_KEY, OP_MAX, SVG_MAX, read, apply, setModule, panelHtml, bind, bgOf, cleanSvg, cleanFond, persoRead, persoWrite, persoBg, tileSvg, TILES, openMaker: o => openMaker(o),
        TABS_KEY, tabsRead, tabsWrite, tabSet, tabList}; // 📑 fonds par onglet
    // le cadre, une fois la page de Thème et couleurs dessinée (et à chaque fois qu'elle se redessine)
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => { const box = document.getElementById('lc-fond'); if (!box) return;
        const form = box.closest('#design-form'); if (form) form.after(box); // un cadre à part, sous le formulaire (ses champs restent du formulaire : form="design-form")
        bind(box); });
})();
