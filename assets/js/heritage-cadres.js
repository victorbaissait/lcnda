/* LCNDA — 🖌 Cadres : l'épaisseur du trait, son style, sa couleur (les 4 côtés ensemble ou chacun à part), la rondeur des coins
 * (ensemble ou chacun à part), l'ombre (sur mesure : jusqu'à 3 ombres, comme box-shadow) et l'en-tête de n'importe quel bloc, widget
 * ou section. Un seul module, branché partout (fiches thématiques, fiches des personnes, tableau de bord et ses widgets — horloges et
 * météo compris —, widgets de l'Atelier, livrets de famille, enquête, animaux, village, profils, site web, rapports…).
 * Aussi « Cadres de l'app » (Réglages → Apparence, sous « ✎ Mes thèmes ») : le cadre par défaut de toute l'app et de chaque famille
 * de cadres (cartes, boutons, champs, fenêtres, menus, listes, onglets) ; le 🖌 d'un bloc garde toujours le dernier mot.
 *
 * Un style = {bw, bc, br, bs, shadow, head, sides, rc, sh} ; une valeur vide = comme maintenant (rien ne change tant qu'on ne règle rien) :
 *   bw     épaisseur du trait, 0 à 8 px (0 = pas de trait)
 *   bc     couleur : un nom de la palette (PALETTE) ou « #rrggbb » ; rien d'autre (pas de CSS glissé dedans)
 *   br     rondeur des coins, 0 à 24 px
 *   bs     style du trait : solid, dashed, dotted, double, groove, ridge, inset, outset, none, hidden (liste fermée)
 *   shadow 'on' (l'ombre décalée bleue de l'app) ou 'off' (sans ombre) — les anciens réglages ; « Aucune » = 'off'
 *   head   en-tête : 'plain' (sans fond) ou 'color' (coloré, de la couleur du trait)
 *   sides  chaque côté à part : {t, r, b, l} → {w: 0..8, s: style, c: couleur} (ce qui manque suit bw / bs / bc)
 *   rc     chaque coin à part : [haut gauche, haut droit, bas droit, bas gauche], 0 à 24 px (passe avant br)
 *   sh     l'ombre sur mesure : 1 à 3 ombres {x: -40..40, y: -40..40, b (flou): 0..60, s (étendue): -20..40, c: couleur, o: 0..100 %, i: true (intérieure)}
 *   pd     l'espace dedans (padding), 0 à 80 px ; pdc : chaque côté à part [haut, droite, bas, gauche] (passe avant pd)
 *   mg     l'espace autour (margin), 0 à 80 px ; mgc : chaque côté à part [haut, droite, bas, gauche] (passe avant mg)
 *   bs peut aussi être un trait dessiné (DRAWN : tirets longs, vague, zigzag, perles, frise grecque, cadre photo…) : une image
 *          (SVG fait ici, de la couleur choisie) posée en border-image, sur les 4 côtés ensemble, coins carrés.
 * Un trait visible autour d'un contenu collé au bord : un peu d'espace dedans est ajouté tout seul (classe cadre-pad-auto),
 * sauf si l'espace dedans est réglé.
 * Posé par des variables CSS (--cadre-bw, --cadre-bc, --cadre-br, --cadre-bs, --cadre-side-t…, --cadre-rc, --cadre-shadow) et des classes
 * (has-cadre-bw…), voir cadres.css.
 *
 * API : window.LCNDA_EXT.cadres
 *   clean(style)                 → le style validé (nombres bornés, couleurs de la palette ou #hex seulement, le reste jeté)
 *   isEmpty(style)               → true si rien n'est réglé
 *   merge(base, own)             → base (ex. « tous les blocs de la page ») + ce que le bloc a de propre
 *   apply(el, style)             → pose (ou retire) le style sur l'élément ; renvoie l'élément
 *   attrs(style)                 → {cls, css} pour écrire le style dans un gabarit HTML (class="… ${cls}" style="${css}")
 *   inline(style)                → CSS simple (border, border-radius, box-shadow) pour un export ou une impression sans cadres.css
 *   shadowCss(sh, flat)          → la valeur de box-shadow d'une liste d'ombres validée (flat : couleurs rgba, sans variables)
 *   shadowPanel(host, liste, onChange, {onLive}) → le réglage d'une ombre seule (sens, distance, flou, couleur, réglages avancés), posé dans une page
 *   label(style)                 → « 2 px · Bleu · coins 8 px » (ou « Comme avant »)
 *   buttonHtml(attrs, {title})   → le petit bouton 🖌 « Cadre » à mettre dans une barre d'outils
 *   editor(anchor, style, onChange, {title, allowNone, preview, base, all, allLabel, head, sides, onClose})
 *        → le petit panneau (aperçu en direct, ↶ Annuler, ↺ Comme avant, « Pour tous les blocs de cette page ») ; renvoie
 *          {el, close(), get()} ; onChange(style) à chaque changement gardé ; preview = élément(s) qui suivent en direct ;
 *          base = le style commun de la page (pour l'aperçu d'un bloc) ; all(style) = « Pour tous les blocs de cette page » ;
 *          sides: false = pas de « chaque côté à part ».
 *   pickTrait(anchor, {value, color, title, onPick(clé), onClose}) → le choix « Style du trait » seul (traits dessinés, Mes traits,
 *          ✏️ Créer mon trait) ; sert au design des arbres (« 🖌 Plus de traits… »)
 *   toAttr(style) / fromAttr(texte) → « bw:5;bc:rouge;br:12;sh:4,4,0,0,bleu,28 » (un attribut data-cadre, Mon site web) ; cleanMap(table) → {clé: style} validée
 *   blocks({root, sel, key, get, set, …}) → 🖌 sur chaque bloc d'un écran, « Cadre de tous les blocs… », ↶ Annuler (voir plus bas)
 *   app : {FAMS, KEY, read(), write(table), clean(table), apply({themeFrame}), mount(el)} — « Cadres de l'app »
 *   PALETTE, KEYS, STYLES, PRESETS
 * Serveur : lib/cadres.php (cadre_clean, cadre_inline, cadre_to_attr / cadre_from_attr), mêmes règles. Essai : tests/test-cadres.js.
 */
(() => {
    'use strict';
    const SENSX = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const J = v => JSON.parse(JSON.stringify(v));

    /** la palette : [nom gardé, couleur à l'écran, libellé, couleur pour un export sans la feuille de l'app] */
    const PALETTE = [
        ['encre', 'var(--ink)', 'Noir', '#080808'], ['bleu', 'var(--blue)', 'Bleu de l’app', '#0066cc'], ['gris', 'var(--muted)', 'Gris', '#6d6d6d'],
        ['bordeaux', '#7a2a2a', SENSX('Bordeaux', 'burgundy')], ['or', '#a88a4a', 'Or vieilli'], ['sapin', '#2f6b3a', 'Vert sapin'], ['rose', '#d9488f', 'Rose'],
        ['bleuclair', '#3c78d8', 'Bleu clair'], ['rouge', '#d0182f', 'Rouge'], ['orange', '#e9a23b', 'Orange'], ['jaune', '#e1a500', 'Jaune d’or'],
        ['vert', '#1aa34a', 'Vert'], ['sepia', '#c9a25a', 'Sépia'], ['brun', '#5b3a29', 'Brun'], ['parchemin', '#e8dcc4', 'Parchemin'], ['blanc', '#ffffff', 'Blanc'],
    ];
    const KEYS = ['bw', 'bc', 'br', 'bs', 'shadow', 'head', 'sides', 'rc', 'sh', 'pd', 'pdc', 'mg', 'mgc'];
    const SP_MAX = 80; // l'espace dedans / autour : 0 à 80 px
    const PD_DEF = 6; // l'espace dedans « Par défaut » montré quand il n'y a pas de bloc à mesurer ; un trait sur un contenu collé au bord : au moins 6 px (cadre-pad-auto)
    /** tous les styles de trait de CSS (border-style), liste fermée */
    const BS = [['solid', 'Plein'], ['dashed', 'Tirets'], ['dotted', 'Pointillé'], ['double', 'Double'], ['groove', 'Creusé'], ['ridge', 'En relief'],
        ['inset', 'Enfoncé'], ['outset', 'Bombé'], ['none', 'Aucun'], ['hidden', 'Caché']];
    /** les traits dessinés : [nom, libellé, famille (l : Lignes, m : Motifs, n : Ornements ; DRAWN_GROUPS), période P, motif (bande du haut, 12 de haut, P de long), coin (12 × 12)] ; {c} = la couleur
     *  (mêmes dessins dans lib/cadres.php, CADRE_DRAWN) */
    const SQ = '<rect width="12" height="12" fill="{c}"/>', DOT = '<circle cx="7" cy="7" r="3" fill="{c}"/>';
    const DRAWN = [
        ['longdash', 'Tirets longs', 'l', 36, '<rect x="6" width="24" height="12" fill="{c}"/>', SQ],
        ['dashdot', 'Tiret-point', 'l', 48, '<rect x="4" width="24" height="12" fill="{c}"/><circle cx="38" cy="6" r="5" fill="{c}"/>', SQ],
        ['dashdotdot', 'Tiret-point-point', 'l', 60, '<rect x="4" width="24" height="12" fill="{c}"/><circle cx="38" cy="6" r="5" fill="{c}"/><circle cx="51" cy="6" r="5" fill="{c}"/>', SQ],
        ['dots', 'Points ronds', 'm', 24, '<circle cx="12" cy="6" r="6" fill="{c}"/>', '<circle cx="6" cy="6" r="6" fill="{c}"/>'],
        ['stitch', SENSX('Couture', 'stitching'), 'm', 20, '<rect x="3" y="4" width="12" height="4" rx="2" fill="{c}"/>', '<rect x="4" y="4" width="8" height="4" rx="2" fill="{c}"/><rect x="4" y="4" width="4" height="8" rx="2" fill="{c}"/>'],
        ['wave', 'Vague', 'l', 48, '<path d="M0 6 Q12 -1 24 6 T48 6" fill="none" stroke="{c}" stroke-width="4"/>', DOT],
        ['zigzag', 'Zigzag', 'l', 24, '<polyline points="0,10 6,2 12,10 18,2 24,10" fill="none" stroke="{c}" stroke-width="3"/>', DOT],
        ['saw', 'Dents de scie', 'm', 24, '<path d="M0 12 L12 0 V12 L24 0 V12 Z" fill="{c}"/>', SQ],
        ['crenel', 'Créneaux', 'm', 24, '<rect width="12" height="12" fill="{c}"/><rect x="12" y="7" width="12" height="5" fill="{c}"/>', SQ],
        ['double2', 'Double inégal', 'l', 12, '<rect width="12" height="6" fill="{c}"/><rect y="9" width="12" height="2" fill="{c}"/>', '<rect width="12" height="6" fill="{c}"/><rect width="6" height="12" fill="{c}"/><rect x="9" y="9" width="3" height="2" fill="{c}"/><rect x="9" y="9" width="2" height="3" fill="{c}"/>'],
        ['triple', 'Triple', 'l', 12, '<rect width="12" height="3" fill="{c}"/><rect y="4.5" width="12" height="3" fill="{c}"/><rect y="9" width="12" height="3" fill="{c}"/>', '<rect width="12" height="3" fill="{c}"/><rect width="3" height="12" fill="{c}"/><rect x="4.5" y="4.5" width="7.5" height="3" fill="{c}"/><rect x="4.5" y="4.5" width="3" height="7.5" fill="{c}"/><rect x="9" y="9" width="3" height="3" fill="{c}"/>'],
        ['scallop', 'Festons', 'm', 24, '<path d="M0 11 A12 9 0 0 1 24 11" fill="none" stroke="{c}" stroke-width="3"/>', '<circle cx="8" cy="8" r="3.5" fill="{c}"/>'],
        ['diamonds', 'Losanges', 'm', 16, '<polygon points="0,6 8,0 16,6 8,12" fill="{c}"/>', '<polygon points="6,0 12,6 6,12 0,6" fill="{c}"/>'],
        ['hatch', 'Hachures', 'l', 8, '<rect width="8" height="2" fill="{c}"/><rect y="10" width="8" height="2" fill="{c}"/><path d="M0 12 L8 0" stroke="{c}" stroke-width="2"/>', '<rect width="12" height="2" fill="{c}"/><rect width="2" height="12" fill="{c}"/><rect x="10" y="10" width="2" height="2" fill="{c}"/>'],
        ['rope', 'Corde (torsade)', 'm', 12, '<path d="M-8 12 L2 0 M-2 12 L8 0 M4 12 L14 0 M10 12 L20 0" stroke="{c}" stroke-width="3.5"/>', '<circle cx="6" cy="6" r="5" fill="{c}"/>'],
        ['pearls', 'Perles', 'm', 14, '<circle cx="7" cy="6" r="5" fill="{c}"/>', '<circle cx="6" cy="6" r="5.5" fill="{c}"/>'],
        ['chain', 'Chaînette', 'm', 24, '<ellipse cx="6" cy="6" rx="7" ry="4" fill="none" stroke="{c}" stroke-width="2.2"/><ellipse cx="18" cy="6" rx="7" ry="4" fill="none" stroke="{c}" stroke-width="2.2"/>', '<circle cx="6" cy="6" r="4" fill="none" stroke="{c}" stroke-width="2.2"/>'],
        ['greek', 'Frise grecque', 'n', 24, '<path d="M0 11 H24 M3 11 V1 H19 V8 H9 V4 H14" fill="none" stroke="{c}" stroke-width="2"/>', '<rect x="1" y="1" width="10" height="10" fill="none" stroke="{c}" stroke-width="2"/>'],
        ['corners', 'Coins décorés', 'n', 12, '<rect y="5" width="12" height="2" fill="{c}"/>', '<path d="M0 0 H12 V4 Q5 5 4 12 H0 Z" fill="{c}"/><circle cx="9" cy="9" r="2" fill="{c}"/>'],
        ['photo', 'Cadre photo', 'n', 12, '<rect width="12" height="12" fill="#ffffff"/><rect y="10.5" width="12" height="1.5" fill="{c}"/>', '<rect width="12" height="12" fill="#ffffff"/><rect x="10.5" y="10.5" width="1.5" height="1.5" fill="{c}"/>'],
        ['stamp', 'Tampon', 'n', 24, '<path d="M0 12 V4 L3 2 L6 4.5 L9 1.5 L12 3.5 L15 1 L18 4 L21 2 L24 3.5 V12 Z" fill="{c}" fill-opacity=".9"/>', '<path d="M12 12 H3 L2 4 L4.5 2.5 L3.5 0.5 L8 2 L12 1 Z" fill="{c}" fill-opacity=".9"/>'],
        ['pencil', 'Crayon', 'l', 24, '<path d="M0 5 Q6 3.5 12 5.5 T24 5" fill="none" stroke="{c}" stroke-width="2.4" stroke-linecap="round"/><path d="M0 8 Q8 9 14 7.3 T24 7.8" fill="none" stroke="{c}" stroke-width="1.2" stroke-opacity=".6"/>', '<path d="M5.5 12 Q5 8 5.6 5.4 Q8.5 4.7 12 5" fill="none" stroke="{c}" stroke-width="2.4" stroke-linecap="round"/>'],
        // (lignes, motifs et ornements ajoutés : ✏️ Mes traits, plus bas)
        ['english', 'Filet anglais', 'l', 12, '<rect width="12" height="2" fill="{c}"/><rect y="5" width="12" height="7" fill="{c}"/>', '<rect width="12" height="2" fill="{c}"/><rect width="2" height="12" fill="{c}"/><rect x="5" y="5" width="7" height="7" fill="{c}"/>'],
        ['longdashdot', 'Trait-point long', 'l', 60, '<rect x="4" y="3" width="36" height="6" fill="{c}"/><circle cx="50" cy="6" r="3.5" fill="{c}"/>', '<rect x="3" y="3" width="9" height="6" fill="{c}"/><rect x="3" y="3" width="6" height="9" fill="{c}"/>'],
        ['dwave', 'Double vague', 'l', 24, '<path d="M0 4 Q6 0 12 4 T24 4" fill="none" stroke="{c}" stroke-width="2"/><path d="M0 9.5 Q6 5.5 12 9.5 T24 9.5" fill="none" stroke="{c}" stroke-width="2"/>', DOT],
        ['dotbar', 'Points et barres', 'l', 24, '<rect x="3" y="1" width="3" height="10" rx="1" fill="{c}"/><circle cx="15" cy="6" r="3" fill="{c}"/>', '<rect x="3" y="3" width="7" height="7" fill="{c}"/>'],
        ['chevrons', 'Chevrons', 'l', 12, '<polyline points="3,1.5 9,6 3,10.5" fill="none" stroke="{c}" stroke-width="2.5" stroke-linejoin="round"/>', '<rect x="3" y="3" width="6" height="6" fill="{c}"/>'],
        ['sqdots', 'Pointillés carrés', 'm', 16, '<rect x="4" y="2" width="8" height="8" fill="{c}"/>', '<rect x="2" y="2" width="8" height="8" fill="{c}"/>'],
        ['cord', 'Corde fine', 'm', 8, '<path d="M-6 9.5 L2 2.5 M-2 9.5 L6 2.5 M2 9.5 L10 2.5 M6 9.5 L14 2.5" stroke="{c}" stroke-width="2" stroke-linecap="round"/>', '<circle cx="6" cy="6" r="3.5" fill="{c}"/>'],
        ['stars', 'Étoiles', 'm', 16, '<polygon points="8,0.8 9.4,4.5 13.3,4.7 10.2,7.1 11.3,10.9 8,8.7 4.7,10.9 5.8,7.1 2.7,4.7 6.6,4.5" fill="{c}"/>', '<polygon points="6,0.8 7.4,4.5 11.3,4.7 8.2,7.1 9.3,10.9 6,8.7 2.7,10.9 3.8,7.1 0.7,4.7 4.6,4.5" fill="{c}"/>'],
        ['hearts', 'Cœurs', 'm', 16, '<path d="M8 11 C2 7.5 2 2 5.3 2 C6.8 2 7.6 3 8 4 C8.4 3 9.2 2 10.7 2 C14 2 14 7.5 8 11 Z" fill="{c}"/>', '<path d="M6 11 C0 7.5 0 2 3.3 2 C4.8 2 5.6 3 6 4 C6.4 3 7.2 2 8.7 2 C12 2 12 7.5 6 11 Z" fill="{c}"/>'],
        ['flowers', 'Fleurettes', 'm', 16, '<circle cx="8" cy="3.4" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="8" cy="8.6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="5.4" cy="6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="10.6" cy="6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="8" cy="6" r="1.5" fill="{c}"/>', '<circle cx="6" cy="3.4" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="6" cy="8.6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="3.4" cy="6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="8.6" cy="6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="6" cy="6" r="1.5" fill="{c}"/>'],
        ['crossstitch', 'Points de croix', 'm', 12, '<path d="M2.5 2.5 L9.5 9.5 M9.5 2.5 L2.5 9.5" stroke="{c}" stroke-width="2" stroke-linecap="round"/>', '<path d="M2.5 2.5 L9.5 9.5 M9.5 2.5 L2.5 9.5" stroke="{c}" stroke-width="2" stroke-linecap="round"/>'],
        ['ivy', 'Lierre', 'n', 24, '<path d="M0 8 Q6 4 12 8 T24 8" fill="none" stroke="{c}" stroke-width="1.4"/><path d="M5 6.5 Q2 1 7.5 0.8 Q9 4.5 5 6.5 Z" fill="{c}"/><path d="M18 9.8 Q21 5 23.5 6.5 Q22.5 10.5 18 9.8 Z" fill="{c}"/>', '<path d="M7 7 Q1 6 1.5 1.5 Q6 1 7 7 Z" fill="{c}"/><circle cx="9" cy="9" r="1.6" fill="{c}"/>'],
        ['laurel', 'Laurier', 'n', 16, '<rect y="5.4" width="16" height="1.2" fill="{c}"/><ellipse cx="8" cy="3.4" rx="4" ry="1.7" transform="rotate(-25 8 3.4)" fill="{c}"/><ellipse cx="8" cy="8.6" rx="4" ry="1.7" transform="rotate(25 8 8.6)" fill="{c}"/>', '<circle cx="6" cy="6" r="2.6" fill="{c}"/><circle cx="9.5" cy="9.5" r="1.4" fill="{c}"/>'],
        ['wheat', 'Épis', 'n', 14, '<rect y="5.4" width="14" height="1.2" fill="{c}"/><ellipse cx="5" cy="3.6" rx="3.2" ry="1.5" transform="rotate(-35 5 3.6)" fill="{c}"/><ellipse cx="5" cy="8.4" rx="3.2" ry="1.5" transform="rotate(35 5 8.4)" fill="{c}"/><ellipse cx="11" cy="6" rx="3" ry="1.4" fill="{c}"/>', '<ellipse cx="6" cy="6" rx="3.5" ry="1.8" transform="rotate(45 6 6)" fill="{c}"/>'],
        ['artdeco', 'Art déco (gradins)', 'n', 24, '<rect width="24" height="1.5" fill="{c}"/><path d="M0 12 V9.5 H4 V7 H8 V4.5 H16 V7 H20 V9.5 H24 V12 Z" fill="{c}"/>', '<rect width="12" height="1.5" fill="{c}"/><rect width="1.5" height="12" fill="{c}"/><rect x="4" y="4" width="3.5" height="3.5" fill="{c}"/><rect x="9.5" y="9.5" width="2.5" height="2.5" fill="{c}"/>'],
        ['baroque', 'Coins baroques', 'n', 12, '<rect y="4" width="12" height="2.2" fill="{c}"/><rect y="8" width="12" height="1.2" fill="{c}"/>', '<path d="M12 5.1 H9.5 Q5.1 5.1 5.1 9.5 V12" fill="none" stroke="{c}" stroke-width="2.2"/><path d="M12 8.6 H11 Q8.6 8.6 8.6 11 V12" fill="none" stroke="{c}" stroke-width="1.2"/><path d="M6.6 6.6 C2.5 7.5 -0.5 4 0.8 0.8 C4 -0.5 7.5 2.5 6.6 6.6 Z" fill="{c}"/>'],
        ['guilloche', 'Guillochis', 'n', 12, '<path d="M0 6 Q3 0.5 6 6 T12 6" fill="none" stroke="{c}" stroke-width="1.2"/><path d="M0 6 Q3 11.5 6 6 T12 6" fill="none" stroke="{c}" stroke-width="1.2"/><rect width="12" height="0.8" fill="{c}"/><rect y="11.2" width="12" height="0.8" fill="{c}"/>', '<rect width="12" height="0.8" fill="{c}"/><rect width="0.8" height="12" fill="{c}"/><circle cx="7" cy="7" r="3.2" fill="none" stroke="{c}" stroke-width="1.2"/><rect x="11.2" y="11.2" width="0.8" height="0.8" fill="{c}"/>'],
        ['postage', 'Timbre-poste', 'n', 8, '<path d="M0 0 H2 A2 2 0 0 0 6 0 H8 V8 H0 Z" fill="{c}"/><rect y="10" width="8" height="1" fill="{c}"/>', '<path d="M3 0 H12 V8 H8 V12 H0 V3 A3 3 0 0 0 3 0 Z" fill="{c}"/><rect x="10" y="10" width="2" height="1" fill="{c}"/><rect x="10" y="10" width="1" height="2" fill="{c}"/>'],
        ['film', 'Pellicule', 'n', 12, '<path d="M0 0 H12 V12 H0 Z M3.5 3 H8.5 V8 H3.5 Z" fill="{c}" fill-rule="evenodd"/>', '<rect width="12" height="12" fill="{c}"/>'],
        ['torn', 'Papier déchiré', 'n', 36, '<path d="M0 12 V6 L2 4.5 L4 6.5 L7 3.5 L9 5 L12 2.5 L14 5.5 L17 4 L19 6 L22 3 L25 5 L27 3.5 L30 6 L33 4 L36 6 V12 Z" fill="{c}" fill-opacity=".85"/><path d="M0 12 V8 L3 7.5 L6 8.5 L10 7 L14 8.5 L18 7.5 L22 8.8 L26 7.2 L30 8.5 L33 7.5 L36 8 V12 Z" fill="{c}"/>', '<path d="M12 12 H6 L6.5 9 L5 7 L7 5.5 L9 6.5 L12 5.5 Z" fill="{c}" fill-opacity=".85"/><rect x="8" y="8" width="4" height="4" fill="{c}"/>'],
        ['ribbon', 'Ruban', 'n', 24, '<rect y="2" width="24" height="8" fill="{c}"/><path d="M8 2 L13 10 H16 L11 2 Z" fill="#ffffff" fill-opacity=".35"/>', '<rect x="2" y="2" width="10" height="8" fill="{c}"/><rect x="2" y="2" width="8" height="10" fill="{c}"/>'],
    ];
    /** les groupes repliables des traits dessinés (fermés au départ ; ouvert d'office celui du style choisi) */
    const DRAWN_GROUPS = [['l', SENSX('Lignes', 'lines')], ['m', 'Motifs'], ['n', 'Ornements']];
    const DRAWN_KEYS = DRAWN.map(x => x[0]);

    /* ── ✏️ Mes traits : un motif à soi, une tuile SVG carrée découpée en 9 comme border-image (les coins : « tranche » de côté),
     * gardés dans « genealogie-cadres-traits » : [{id, nom, svg, tranche}] ; un style y renvoie par bs = 'perso:<id>'.
     * Le SVG est assaini par une liste blanche (mêmes règles dans lib/cadres.php, cadre_trait_svg_clean) : éléments svg, g, path, rect,
     * circle, ellipse, line, polyline, polygon ; attributs de forme et fill / stroke (couleur simple ou currentColor) seulement ;
     * ni script, ni on…, ni href, ni url(…), ni foreignObject, ni style ; 8 Ko au plus. currentColor = la couleur choisie. ── */
    const TRAITS_KEY = 'genealogie-cadres-traits', TRAIT_MAX = 8192, TRAITS_MAX = 40;
    const isPerso = v => typeof v === 'string' && /^perso:[a-z0-9]{1,24}$/.test(v);
    const isDrawn = v => DRAWN_KEYS.includes(v) || isPerso(v);
    const SVG_EL = ['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'];
    const SVG_NUM = /^-?(?:\d{1,6}(?:\.\d{1,4})?|\.\d{1,4})$/, SVG_COL = /^(?:none|currentColor|transparent|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})$/;
    const SVG_AT = {viewBox: /^-?[\d.]{1,8}(?:[\s,]+-?[\d.]{1,8}){3}$/, d: /^[MmLlHhVvCcSsQqTtAaZz\d\s.,eE+-]{1,4000}$/, points: /^[\d\s.,eE+-]{1,4000}$/,
        transform: /^(?:\s*(?:matrix|translate|scale|rotate|skewX|skewY)\s*\(\s*-?[\d.]{1,10}(?:(?:\s*,\s*|\s+)-?[\d.]{1,10}){0,5}\s*\)(?:\s*,)?)+\s*$/,
        fill: SVG_COL, stroke: SVG_COL, 'stroke-linecap': /^(?:butt|round|square)$/, 'stroke-linejoin': /^(?:miter|round|bevel)$/, 'fill-rule': /^(?:nonzero|evenodd)$/,
        'clip-rule': /^(?:nonzero|evenodd)$/, 'stroke-dasharray': /^(?:none|[\d.]{1,8}(?:[\s,]+[\d.]{1,8}){0,11})$/, overflow: /^(?:hidden|visible)$/};
    ['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'stroke-miterlimit', 'stroke-dashoffset'].forEach(k => { SVG_AT[k] = SVG_NUM; });
    /** le SVG assaini, réécrit de zéro ('' si refusé : pas un <svg> seul, balises mal fermées, trop grand…) ; ce qui n'est pas permis est jeté */
    function cleanSvg(src) {
        if (typeof src !== 'string' || src.length > TRAIT_MAX * 2) return '';
        const s = src.replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
        if (s.includes('<!') || s.includes('<?')) return '';
        const TOK = /<(\/?)([A-Za-z][A-Za-z0-9:_.-]*)((?:\s+[^\s=<>\/"']+\s*=\s*(?:"[^"<>]*"|'[^'<>]*'))*)\s*(\/?)>|([^<]+)|(<)/g, AT = /\s+([^\s=<>\/"']+)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')/g;
        const out = [], stack = []; let skip = 0, roots = 0, n = 0, m;
        while ((m = TOK.exec(s))) {
            if (m[6] !== undefined) return '';
            if (m[5] !== undefined) continue; // le texte : jeté
            const name = m[2], self = m[4] === '/';
            if (m[1] === '/') { const top = stack.pop(); if (!top || top.name !== name) return ''; if (top.keep) out.push(`</${name}>`); else skip--; continue; }
            if (++n > 400 || stack.length > 16) return '';
            if (!stack.length && (roots++ || name !== 'svg')) return '';
            const keep = !skip && SVG_EL.includes(name);
            if (keep) {
                const at = [], seen = new Set(); let a; AT.lastIndex = 0;
                while ((a = AT.exec(m[3]))) { const k = a[1], v = String(a[2] ?? a[3] ?? '').trim(); if (seen.has(k) || !Object.hasOwn(SVG_AT, k) || !SVG_AT[k].test(v)) continue; seen.add(k); at.push([k, v]); }
                if (!stack.length) { // la tuile : sa taille (viewBox, sinon largeur × hauteur), de 4 à 400
                    const get = k => at.find(x => x[0] === k)?.[1];
                    let vb = get('viewBox') ? get('viewBox').split(/[\s,]+/).map(Number) : null;
                    if (!vb && get('width') && get('height')) vb = [0, 0, Number(get('width')), Number(get('height'))];
                    if (!vb || vb.some(x => !Number.isFinite(x)) || vb[2] < 4 || vb[3] < 4 || vb[2] > 400 || vb[3] > 400) return '';
                    out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${vb[2]}" height="${vb[3]}" viewBox="${vb.join(' ')}"${at.filter(([k]) => !['viewBox', 'width', 'height', 'x', 'y'].includes(k)).map(([k, v]) => ` ${k}="${v}"`).join('')}${self ? '/' : ''}>`);
                } else out.push(`<${name}${at.map(([k, v]) => ` ${k}="${v}"`).join('')}${self ? '/' : ''}>`);
            }
            if (!self) { stack.push({name, keep}); if (!keep) skip++; }
        }
        if (stack.length || !roots) return '';
        const r = out.join('');
        return r.length > TRAIT_MAX ? '' : r;
    }
    /** la taille de la tuile d'un SVG assaini : [largeur, hauteur] */
    const svgSize = svg => { const m = /^<svg [^>]*?width="([\d.]+)" height="([\d.]+)"/.exec(svg || ''); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
    /** un trait à soi validé ({id, nom, svg, tranche}) ; null si refusé */
    function cleanTrait(t) {
        if (!t || typeof t !== 'object' || Array.isArray(t) || typeof t.id !== 'string' || !/^[a-z0-9]{1,24}$/.test(t.id)) return null;
        const svg = cleanSvg(t.svg); if (!svg) return null;
        const [w, h] = svgSize(svg), hi = Math.floor(Math.min(w, h) / 2);
        let tr = typeof t.tranche === 'number' && Number.isInteger(t.tranche) ? t.tranche : typeof t.tranche === 'string' && /^\d{1,3}$/.test(t.tranche) ? Number(t.tranche) : Math.round(Math.min(w, h) / 3);
        tr = Math.max(1, Math.min(hi, tr));
        const nom = [...String(t.nom ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim()].slice(0, 60).join('').trim() || 'Mon trait';
        return {id: t.id, nom, svg, tranche: tr};
    }
    const cleanTraits = list => { const out = [], ids = new Set(); (Array.isArray(list) ? list : []).slice(0, TRAITS_MAX).forEach(t => { const c = cleanTrait(t); if (c && !ids.has(c.id)) { ids.add(c.id); out.push(c); } }); return out; };
    let trRaw = null, trList = [];
    /** mes traits (gardés dans localStorage, relus seulement s'ils ont changé) */
    function traitsRead() {
        let raw = null; try { raw = localStorage.getItem(TRAITS_KEY); } catch (_) {}
        if (raw !== trRaw) { trRaw = raw; try { trList = cleanTraits(JSON.parse(raw || '[]')); } catch (_) { trList = []; } }
        return trList.map(t => ({...t}));
    }
    /** enregistre mes traits (validés) ; les cadres qui en ont un sont redessinés */
    function traitsWrite(list) {
        const c = cleanTraits(list);
        try { if (c.length) localStorage.setItem(TRAITS_KEY, JSON.stringify(c)); else localStorage.removeItem(TRAITS_KEY); } catch (_) {}
        try { window.LCNDA_UI?.settingsRebase?.(); } catch (_) {}
        if (typeof document !== 'undefined') {
            document.querySelectorAll('.has-cadre').forEach(el => { if (el.__cadreSt && isPerso(el.__cadreSt.bs)) apply(el, el.__cadreSt); });
            try { if (Object.values(appRead()).some(st => isPerso(st.bs))) appRefresh(); } catch (_) {}
        }
        return traitsRead();
    }
    const traitOf = id => traitsRead().find(t => t.id === String(id).replace(/^perso:/, '')) || null;
    /** border-image d'un trait à soi, de la couleur choisie (currentColor remplacé) */
    const traitCss = (t, col) => { if (!t) return ''; const svg = t.svg.split('currentColor').join(col); return `url('data:image/svg+xml,${encodeURIComponent(svg)}') ${t.tranche} round`; };
    /** un trait dessiné de l'app en tuile simple (sans <use>, en currentColor) : le point de départ de « À partir de… » */
    function drawnTile(key) {
        if (isPerso(key)) return traitOf(key)?.svg || '';
        const d = DRAWN.find(x => x[0] === key); if (!d) return '';
        const [, , , P, motif, corner] = d, S = 24 + P, h = S / 2, put = x => x.split('{c}').join('currentColor');
        const e = `<svg x="12" y="0" width="${P}" height="12" overflow="hidden">${put(motif)}</svg>${put(corner)}`;
        return cleanSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><g>${e}</g>${[90, 180, 270].map(r => `<g transform="rotate(${r} ${h} ${h})">${e}</g>`).join('')}</svg>`);
    }
    /** le dessin d'un trait dessiné, en SVG (12 = l'épaisseur de la bande, découpée par border-image-slice) */
    function drawnSvg(key, col) {
        const d = DRAWN.find(x => x[0] === key); if (!d) return '';
        const [, , , P, motif, corner] = d, S = 24 + P, h = S / 2, put = x => x.split('{c}').join(col);
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><defs><g id="e"><svg x="12" y="0" width="${P}" height="12" overflow="hidden">${put(motif)}</svg>${put(corner)}</g></defs><use href="#e"/><use href="#e" transform="rotate(90 ${h} ${h})"/><use href="#e" transform="rotate(180 ${h} ${h})"/><use href="#e" transform="rotate(270 ${h} ${h})"/></svg>`;
    }
    /** la valeur de border-image d'un trait dessiné (couleur : #hex ou rgb() seulement ; url('…') : sans guillemet double, pour aller dans un style="…") */
    const drawnCss = (key, col) => { if (isPerso(key)) return traitCss(traitOf(key), col); const svg = drawnSvg(key, col); return svg ? `url('data:image/svg+xml,${encodeURIComponent(svg)}') 12 round` : ''; };
    const STYLES = [...BS.map(x => x[0]), ...DRAWN_KEYS];
    const CSS_STYLES = BS.map(x => x[0]);
    const SHADOW = [['on', 'Oui'], ['off', 'Non']];
    const HEAD = [['plain', 'Sans fond'], ['color', 'Coloré']];
    const SIDES = [['t', 'Haut'], ['r', 'Droite'], ['b', 'Bas'], ['l', 'Gauche']];
    const CORNERS = ['Haut gauche', 'Haut droit', 'Bas droit', 'Bas gauche'];
    /** les nombres d'une ombre : [clé, min, max, valeur si absente, libellé, unité] */
    const SH_NUM = [['x', -40, 40, 0, 'Décalage horizontal (X)', 'px'], ['y', -40, 40, 0, 'Décalage vertical (Y)', 'px'], ['b', 0, 60, 0, 'Flou', 'px'],
        ['s', -20, 40, 0, 'Étendue', 'px'], ['o', 0, 100, 100, 'Opacité', '%']];
    const SH_MAX = 3;
    const APP_SH = {x: 4, y: 4, b: 0, s: 0, c: 'bleu', o: 28};
    /** le sens de l'ombre, au clic : [x, y, flèche, nom] (le signe des décalages X et Y ; au milieu : pas de décalage) */
    const SENS = [[-1, -1, '↖', 'En haut à gauche'], [0, -1, '↑', 'En haut'], [1, -1, '↗', 'En haut à droite'], [-1, 0, '←', 'À gauche'], [0, 0, '●', 'Tout autour'], [1, 0, '→', 'À droite'], [-1, 1, '↙', 'En bas à gauche'], [0, 1, '↓', 'En bas'], [1, 1, '↘', 'En bas à droite']];
    const shDist = h => Math.max(Math.abs(h.x), Math.abs(h.y));
    /** la même ombre tournée vers (sx, sy), à la même distance (4 px si elle n'en avait pas) ; tout autour : sans flou ni étendue elle ne se verrait pas */
    const turn = (h, sx, sy, d = shDist(h) || 4) => (sx || sy ? {...h, x: sx * d, y: sy * d} : {...h, x: 0, y: 0, ...(h.b || h.s > 0 ? {} : {s: 3})});
    /** la même ombre, plus ou moins loin, dans le même sens */
    const farther = (h, d) => { const m = shDist(h); return m ? {...h, x: Math.round(h.x * d / m), y: Math.round(h.y * d / m)} : {...h, x: d, y: d}; };
    /** préréglages de l'ombre, en un clic */
    const PRESETS = [
        ['app', 'Décalée de l’app', [APP_SH]],
        ['douce', 'Douce', [{x: 0, y: 4, b: 14, s: 0, c: 'encre', o: 18}]],
        ['longue', 'Portée longue', [{x: 14, y: 16, b: 24, s: -2, c: 'encre', o: 30}]],
        ['nette', 'Nette, sans flou', [{x: 6, y: 6, b: 0, s: 0, c: 'encre', o: 100}]],
        ['lueur', 'Lueur', [{x: 0, y: 0, b: 18, s: 3, c: 'bleu', o: 60}]],
        ['creusee', 'Creusée (intérieure)', [{x: 2, y: 3, b: 8, s: 0, c: 'encre', o: 35, i: true}]],
        ['double', 'Double trait', [{x: 0, y: 0, b: 0, s: 3, c: 'blanc', o: 100}, {x: 0, y: 0, b: 0, s: 6, c: 'encre', o: 100}]],
    ];
    const CLASSES = ['has-cadre', 'has-cadre-bw', 'has-cadre-bc', 'has-cadre-br', 'has-cadre-bs', 'cadre-shadow-on', 'cadre-shadow-off', 'cadre-head-plain', 'cadre-head-color',
        'has-cadre-st', 'has-cadre-sr', 'has-cadre-sb', 'has-cadre-sl', 'has-cadre-rc', 'has-cadre-sh', 'has-cadre-pd', 'has-cadre-mg', 'has-cadre-bi', 'cadre-x-photo', 'cadre-pad-auto'];
    const VARS = ['bw', 'bc', 'br', 'bs', 'side-t', 'side-r', 'side-b', 'side-l', 'rc', 'r1', 'r2', 'shadow', 'pd', 'mg', 'bi'];

    /** un nombre entier borné (nombre ou texte « -12 ») ; sinon null */
    /** une épaisseur de trait : de 0,5 en 0,5 px (« 1,5 » ou « 1.5 » accepté) */
    const half = (v, lo, hi) => { let n = null; if (typeof v === 'number' && Number.isFinite(v)) n = v; else if (typeof v === 'string' && /^-?\d{1,3}(?:[.,]\d{1,2})?$/.test(v)) n = Number(v.replace(',', '.')); if (n === null || Math.round(n * 2) !== n * 2) return null; return n >= lo && n <= hi ? n + 0 : null; };
    const int = (v, lo, hi) => { let n = null; if (typeof v === 'number' && Number.isInteger(v)) n = v; else if (typeof v === 'string' && /^-?\d{1,3}$/.test(v)) n = Number(v); return n !== null && n >= lo && n <= hi ? n + 0 : null; };
    function color(v) {
        if (typeof v !== 'string') return '';
        const s = v.trim().toLowerCase();
        if (PALETTE.some(p => p[0] === s)) return s;
        if (/^#[0-9a-f]{6}$/.test(s)) return s;
        if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
        return '';
    }
    function cleanSide(v) {
        if (!isObj(v)) return null;
        const o = {}, w = half(v.w, 0, 8), c = color(v.c);
        if (w !== null) o.w = w;
        if (CSS_STYLES.includes(v.s)) o.s = v.s; // (un côté à part : les traits de CSS seulement)
        if (c) o.c = c;
        return Object.keys(o).length ? o : null;
    }
    /** une ombre : tout est borné ; une valeur fausse = l'ombre entière est refusée */
    function cleanShadow(v) {
        if (!isObj(v)) return null;
        const o = {};
        for (const [k, lo, hi, d] of SH_NUM.slice(0, 4)) { if (v[k] === undefined || v[k] === null) { o[k] = d; continue; } const n = int(v[k], lo, hi); if (n === null) return null; o[k] = n; }
        if (v.c === undefined || v.c === null) o.c = 'encre'; else { const c = color(v.c); if (!c) return null; o.c = c; }
        if (v.o === undefined || v.o === null) o.o = 100; else { const n = int(v.o, 0, 100); if (n === null) return null; o.o = n; }
        if (v.i === true || v.i === 1 || v.i === '1') o.i = true;
        else if (!(v.i === undefined || v.i === null || v.i === false || v.i === 0 || v.i === '0' || v.i === '')) return null;
        return o;
    }
    /** validation stricte : ce qui n'est pas prévu est jeté (jamais de texte CSS gardé tel quel) */
    function clean(style) {
        const s = isObj(style) ? style : {}, out = {};
        const bw = half(s.bw, 0, 8); if (bw !== null) out.bw = bw;
        const bc = color(s.bc); if (bc) out.bc = bc;
        const br = int(s.br, 0, 24); if (br !== null) out.br = br;
        if (STYLES.includes(s.bs) || isPerso(s.bs)) out.bs = s.bs; // (perso:<id> : un trait à moi, ✏️ Mes traits)
        if (SHADOW.some(x => x[0] === s.shadow)) out.shadow = s.shadow;
        if (HEAD.some(x => x[0] === s.head)) out.head = s.head;
        if (isObj(s.sides)) { const sd = {}; SIDES.forEach(([k]) => { const c = cleanSide(s.sides[k]); if (c) sd[k] = c; }); if (Object.keys(sd).length) out.sides = sd; }
        if (Array.isArray(s.rc) && s.rc.length === 4) { const rc = s.rc.map(v => int(v, 0, 24)); if (rc.every(v => v !== null)) out.rc = rc; }
        if (Array.isArray(s.sh) && s.sh.length) { const sh = s.sh.slice(0, SH_MAX).map(cleanShadow).filter(Boolean); if (sh.length) { out.sh = sh; delete out.shadow; } }
        ['pd', 'mg'].forEach(k => {
            const one = int(s[k], 0, SP_MAX); if (one !== null) out[k] = one;
            const arr = s[k + 'c']; if (Array.isArray(arr) && arr.length === 4) { const a = arr.map(v => int(v, 0, SP_MAX)); if (a.every(v => v !== null)) { out[k + 'c'] = a; delete out[k]; } }
        });
        return out;
    }
    const isEmpty = s => !Object.keys(clean(s)).length;
    /** base (ex. « tous les blocs de la page ») puis le bloc : l'ombre et les coins du bloc remplacent ceux de la base */
    const merge = (base, own) => {
        const b = clean(base), o = clean(own);
        if ('shadow' in o || o.sh) { delete b.shadow; delete b.sh; }
        if ('br' in o || o.rc) { delete b.br; delete b.rc; }
        if ('pd' in o || o.pdc) { delete b.pd; delete b.pdc; }
        if ('mg' in o || o.mgc) { delete b.mg; delete b.mgc; }
        return clean({...b, ...o});
    };
    const colorCss = c => (PALETTE.find(p => p[0] === c)?.[1]) || c;
    const colorFlat = c => { const p = PALETTE.find(x => x[0] === c); return p ? (p[3] || p[1]) : c; };
    /** la couleur pour un dessin (SVG) : celle de la palette telle qu'on la voit (thème, mode sombre), sinon #hex */
    const liveColor = c => {
        const p = PALETTE.find(x => x[0] === c); if (!p) return /^#[0-9a-f]{6}$/.test(String(c)) ? c : '#080808';
        if (!p[1].startsWith('var(')) return p[1];
        try { const v = getComputedStyle(document.documentElement).getPropertyValue(p[1].slice(4, -1)).trim(); if (/^#[0-9a-f]{3,8}$/i.test(v) || /^rgba?\([\d\s.,%]+\)$/i.test(v)) return v; } catch (_) {}
        return p[3] || '#080808';
    };
    const colorLabel = c => { const p = PALETTE.find(x => x[0] === c); return p ? T(p[2]) : c; };
    const alpha = o => String(+(o / 100).toFixed(2));
    const rgba = (hex, o) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${alpha(o)})`;
    /** la couleur d'une ombre avec son opacité : rgba ; une couleur de l'app (encre, bleu, gris) suit le thème à l'écran (color-mix) */
    const shColor = (c, o, flat) => { const v = flat ? colorFlat(c) : colorCss(c); return v.startsWith('#') ? rgba(v, o) : `color-mix(in srgb, ${v} ${o}%, transparent)`; };
    /** box-shadow d'une liste d'ombres (déjà validée par clean) */
    const shadowCss = (sh, flat = false) => (Array.isArray(sh) ? sh : []).map(h => `${h.i ? 'inset ' : ''}${h.x}px ${h.y}px ${h.b}px ${h.s}px ${shColor(h.c, h.o, flat)}`).join(', ');
    /** un côté à part : ce qui manque suit le trait des 4 côtés */
    const sideOf = (s, k, flat) => { const d = s.sides?.[k]; if (!d) return ''; const c = d.c || s.bc; return `${d.w ?? s.bw ?? 2}px ${d.s || s.bs || 'solid'} ${c ? (flat ? colorFlat(c) : colorCss(c)) : (flat ? '#080808' : 'var(--cadre-bc, var(--ink))')}`; };

    /** {cls, css} : les classes et les variables, pour un gabarit HTML */
    function attrs(style) {
        const s = clean(style), cls = [], css = [];
        if ('bw' in s) { cls.push('has-cadre-bw'); css.push(`--cadre-bw:${s.bw}px`); }
        if (s.bc) { cls.push('has-cadre-bc'); css.push(`--cadre-bc:${colorCss(s.bc)}`); }
        if ('br' in s && !s.rc) { cls.push('has-cadre-br'); css.push(`--cadre-br:${s.br}px`); }
        const bi = s.bs && isDrawn(s.bs) ? drawnCss(s.bs, liveColor(s.bc || 'encre')) : ''; // (un trait à moi inconnu ici : un trait plein)
        if (bi) { cls.push('has-cadre-bi'); css.push(`--cadre-bi:${bi}`); if (s.bs === 'photo') cls.push('cadre-x-photo'); }
        else if (s.bs) { cls.push('has-cadre-bs'); css.push(`--cadre-bs:${isDrawn(s.bs) ? 'solid' : s.bs}`); }
        if (s.sides) SIDES.forEach(([k]) => { if (s.sides[k]) { cls.push(`has-cadre-s${k}`); css.push(`--cadre-side-${k}:${sideOf(s, k, false)}`); } });
        if (s.rc) { cls.push('has-cadre-rc'); css.push(`--cadre-rc:${s.rc.map(v => `${v}px`).join(' ')}`, `--cadre-r1:${s.rc[0]}px`, `--cadre-r2:${s.rc[1]}px`); }
        if (s.sh) { cls.push('has-cadre-sh'); css.push(`--cadre-shadow:${shadowCss(s.sh)}`); }
        if (s.shadow) cls.push(`cadre-shadow-${s.shadow}`);
        if (s.head) cls.push(`cadre-head-${s.head}`);
        const sp = (k) => (s[k + 'c'] ? s[k + 'c'].map(v => `${v}px`).join(' ') : k in s ? `${s[k]}px` : '');
        if (sp('pd')) { cls.push('has-cadre-pd'); css.push(`--cadre-pd:${sp('pd')}`); }
        if (sp('mg')) { cls.push('has-cadre-mg'); css.push(`--cadre-mg:${sp('mg')}`); }
        if (cls.length) cls.unshift('has-cadre');
        return {cls: cls.join(' '), css: css.join(';')};
    }
    /** pose le style sur un élément (ce qui était posé avant par ce module est retiré d'abord) */
    function apply(el, style) {
        if (!el || !el.classList) return el;
        el.classList.remove(...CLASSES);
        VARS.forEach(k => el.style.removeProperty(`--cadre-${k}`));
        const a = attrs(style);
        if (a.cls) el.classList.add(...a.cls.split(' '));
        a.css.split(';').filter(Boolean).forEach(d => { const i = d.indexOf(':'); el.style.setProperty(d.slice(0, i), d.slice(i + 1)); });
        el.__cadreSt = a.cls ? clean(style) : null; delete el.dataset?.cadrePad;
        if (a.cls) padLater(el);
        return el;
    }
    /* ── un trait visible autour d'un contenu collé au bord : un peu d'espace dedans, tout seul (cadre-pad-auto) ──
     * Regardé une fois par style posé (apply, ou un gabarit écrit avec attrs() qui arrive dans la page) ; jamais si l'espace dedans est réglé. */
    const padQ = new Set(); let padT = 0;
    function padLater(el) { if (typeof requestAnimationFrame !== 'function' || !el) return; padQ.add(el); if (!padT) padT = requestAnimationFrame(padRun); }
    function glued(el) {
        const cs = getComputedStyle(el);
        const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
        if ((bl < 1 || cs.borderLeftStyle === 'none') && (bt < 1 || cs.borderTopStyle === 'none')) return false; // pas de trait visible
        if (cs.display === 'table-row-group' || cs.display === 'contents' || cs.display === 'inline') return false;
        if ((parseFloat(cs.paddingLeft) || 0) >= 6 && (parseFloat(cs.paddingTop) || 0) >= 4) return false;
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false;
        // un bloc fait de panneaux côte à côte (colonne de dossiers | contenu, séparés par un trait) : les panneaux vont
        // d'un bord à l'autre exprès ; de l'espace dedans décollerait le trait séparateur du cadre (Paniers, Documents…)
        if (/grid|flex/.test(cs.display) && el.children.length >= 2) {
            const ih = r.height - bt - (parseFloat(cs.borderBottomWidth) || 0);
            const panes = [...el.children].filter(c => { const q = c.getBoundingClientRect(); return q.width && ih > 0 && q.height >= ih * .9; });
            if (panes.length >= 2) return false;
        }
        const L = r.left + bl, Tp = r.top + bt, rg = document.createRange();
        const w = document.createTreeWalker(el, 4); let n, k = 0; // 4 : les textes
        while ((n = w.nextNode()) && k < 25) {
            if (!n.textContent.trim() || n.parentElement?.closest('.cadre-btn, [data-cadre-block]')) continue;
            k++; rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); if (!q.width) continue;
            if (q.left - L < 4 || q.top - Tp < 2) return true;
        }
        for (const c of el.children) { if (c.matches('.cadre-btn')) continue; const cc = getComputedStyle(c); if ((parseFloat(cc.borderLeftWidth) > 0 && cc.borderLeftStyle !== 'none') || cc.boxShadow !== 'none') { const q = c.getBoundingClientRect(); if (q.width && q.left - L < 3) return true; } }
        return false;
    }
    /* data-cadre-pad-base : un bloc dont l'espace dedans de départ EST cet espace ajouté tout seul (un bloc d'enquête : en-tête d'un bord à l'autre,
     * contenu décollé du trait) — regardé sans son espace à lui (data-cadre-pad="m" le retire le temps de la mesure, voir enquete-perso.css),
     * il prend cadre-pad-auto comme les autres blocs ; un trait rendu invisible : son espace de départ revient (data-cadre-pad="0") */
    function padOne(el) {
        if (!el.isConnected || !el.classList.contains('has-cadre') || (el.dataset.cadrePad && el.dataset.cadrePad !== 'm')) return;
        if (el.classList.contains('has-cadre-pd')) { el.classList.remove('cadre-pad-auto'); return; }
        const base = el.hasAttribute('data-cadre-pad-base');
        try { if (base) { el.classList.remove('cadre-pad-auto'); el.dataset.cadrePad = 'm'; } const g = glued(el); if (g) el.classList.add('cadre-pad-auto'); el.dataset.cadrePad = g ? '1' : '0'; } catch (_) { if (base) delete el.dataset.cadrePad; }
    }
    function padRun() { padT = 0; const list = [...padQ]; padQ.clear(); list.forEach(padOne); }
    /** l'espace dedans « Par défaut » d'un bloc, tel qu'il est dessiné (le sien, ou l'espace ajouté tout seul) : [haut, droite, bas, gauche] en px ;
     *  sans bloc à mesurer, 6 px (ce que le curseur montre, pour ne pas partir de 0 : un texte collé au trait, c'est laid) */
    function padOf(el) {
        const d = [PD_DEF, PD_DEF, PD_DEF, PD_DEF];
        if (!el || !el.isConnected || typeof getComputedStyle !== 'function') return d;
        try {
            padOne(el);
            const cs = getComputedStyle(el), v = ['Top', 'Right', 'Bottom', 'Left'].map(s => Math.round(parseFloat(cs['padding' + s]) || 0));
            return v.map(x => Math.max(0, Math.min(SP_MAX, x)));
        } catch (_) { return d; }
    }
    if (typeof document !== 'undefined' && typeof MutationObserver === 'function') {
        const watchPad = () => {
            if (!document.body) return;
            new MutationObserver(ms => { ms.forEach(m => m.addedNodes.forEach(nd => { if (nd.nodeType !== 1) return; if (nd.classList.contains('has-cadre')) padLater(nd); if (nd.firstElementChild) nd.querySelectorAll('.has-cadre').forEach(padLater); })); }).observe(document.body, {childList: true, subtree: true});
            // un trait dessiné suit le thème (mode sombre…) : redessiné quand le thème change
            let tq = 0; new MutationObserver(() => { clearTimeout(tq); tq = setTimeout(() => document.querySelectorAll('.has-cadre-bi').forEach(el => { if (el.__cadreSt) apply(el, el.__cadreSt); }), 60); }).observe(document.documentElement, {attributes: true, attributeFilter: ['class', 'data-theme', 'data-design']});
        };
        if (document.body) watchPad(); else document.addEventListener('DOMContentLoaded', watchPad);
    }
    /** CSS simple, pour un export (page web, impression) qui n'a pas cadres.css */
    function inline(style) {
        const s = clean(style), out = [];
        if ('bw' in s || s.bc || s.bs) out.push(`border:${'bw' in s ? s.bw : 2}px ${s.bs || 'solid'} ${s.bc ? colorFlat(s.bc) : '#080808'}`);
        if (s.sides) SIDES.forEach(([k, , ], i) => { if (s.sides[k]) out.push(`border-${['top', 'right', 'bottom', 'left'][i]}:${sideOf(s, k, true)}`); });
        if (s.rc) out.push(`border-radius:${s.rc.map(v => `${v}px`).join(' ')}`);
        else if ('br' in s) out.push(`border-radius:${s.br}px`);
        if (s.sh) out.push(`box-shadow:${shadowCss(s.sh, true)}`);
        if (s.shadow === 'off') out.push('box-shadow:none');
        if (s.shadow === 'on') out.push('box-shadow:4px 4px 0 rgba(5,93,255,.28)');
        if (s.bs && isDrawn(s.bs)) { out[0] = `border:${'bw' in s ? s.bw : 6}px solid ${s.bc ? colorFlat(s.bc) : '#080808'}`; const bi = drawnCss(s.bs, s.bc ? colorFlat(s.bc) : '#080808'); if (bi) out.push(`border-image:${bi}`); if (s.bs === 'photo' && !s.sh && !s.shadow) out.push('box-shadow:0 2px 10px rgba(0,0,0,.35)'); }
        ['pd', 'mg'].forEach(k => { const v = s[k + 'c'] ? s[k + 'c'].map(x => `${x}px`).join(' ') : k in s ? `${s[k]}px` : ''; if (v) out.push(`${k === 'pd' ? 'padding' : 'margin'}:${v}`); });
        return out.join(';');
    }
    function label(style) {
        const s = clean(style); if (!Object.keys(s).length) return T('Comme avant');
        const parts = [];
        if ('bw' in s) parts.push(s.bw ? T('trait {n} px', {n: String(s.bw).replace('.', ',')}) : T('sans trait'));
        if (s.bs) parts.push(isPerso(s.bs) ? (traitOf(s.bs)?.nom || T('Mon trait')) : T([...BS, ...DRAWN].find(x => x[0] === s.bs)[1]).toLowerCase());
        if (s.bc) parts.push(colorLabel(s.bc));
        if (s.sides) parts.push(T('côtés à part'));
        if (s.rc) parts.push(T('coins {v} px', {v: s.rc.join(' / ')}));
        else if ('br' in s) parts.push(T('coins {n} px', {n: s.br}));
        if (s.sh) parts.push(s.sh.length > 1 ? T('{n} ombres sur mesure', {n: s.sh.length}) : T('ombre sur mesure'));
        if (s.shadow) parts.push(s.shadow === 'on' ? T('avec ombre') : T('sans ombre'));
        if (s.head) parts.push(s.head === 'plain' ? T('en-tête sans fond') : T('en-tête coloré'));
        if (s.pdc) parts.push(T('espace dedans {v} px', {v: s.pdc.join(' / ')})); else if ('pd' in s) parts.push(T('espace dedans {n} px', {n: s.pd}));
        if (s.mgc) parts.push(T('espace autour {v} px', {v: s.mgc.join(' / ')})); else if ('mg' in s) parts.push(T('espace autour {n} px', {n: s.mg}));
        return parts.join(' · ');
    }
    const buttonHtml = (attr, {title = '', cls = 'icon-button small'} = {}) => `<button type="button" class="${esc(cls)} cadre-btn" ${attr} title="${esc(title || T('Cadre : trait, couleur, coins'))}" aria-label="${esc(title || T('Cadre : trait, couleur, coins'))}">🖌</button>`;

    /* ── un réglage par son chemin : 'bw', 'sides.t.w', 'rc.2', 'sh.1.x' ── */
    const RANGE = {bw: [0, 8], w: [0, 8], br: [0, 24], rc: [0, 24], x: [-40, 40], y: [-40, 40], b: [0, 60], s: [-20, 40], o: [0, 100], pd: [0, SP_MAX], pdc: [0, SP_MAX], mg: [0, SP_MAX], mgc: [0, SP_MAX]};
    const isHalf = path => /^(bw|sides\.[trbl]\.w)$/.test(path); // l'épaisseur du trait : de 0,5 en 0,5 px
    const isNum = path => /^(bw|br|pd|mg|(rc|pdc|mgc)\.\d|sides\.[trbl]\.w|sh\.\d\.[xybso])$/.test(path);
    const rangeOf = path => { const p = path.split('.'); return RANGE[['rc', 'pdc', 'mgc'].includes(p[0]) ? p[0] : p[p.length - 1]] || [0, 8]; };
    const getP = (o, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);
    function setP(o, path, v) {
        const out = J(o), p = path.split('.');
        if (p[0] === 'sh' && !out.sh) { out.sh = J(out.shadow === 'on' ? [APP_SH] : []); delete out.shadow; }
        let t = out;
        for (let i = 0; i < p.length - 1; i++) { if (t[p[i]] == null || typeof t[p[i]] !== 'object') t[p[i]] = {}; t = t[p[i]]; }
        const last = p[p.length - 1];
        if (v === undefined) delete t[last]; else t[last] = v;
        return clean(out);
    }

    /** le choix « Style du trait » : Classiques, Lignes, Motifs, Ornements, Mes traits et ✏️ Créer mon trait ; k = la clé réglée
     *  (data-cadre-set), val = le style choisi, col = la couleur des dessins, folds = les groupes ouverts à la main ;
     *  classic: false = sans les classiques (Plein, Tirets… : l'écran les a déjà, ex. le design des arbres) */
    function stylesHtml(k, val, col, folds = {}, {classic: withClassic = true} = {}) {
        const one = (v, l, look, raw) => { const lab = raw ? l : T(l); return `<button type="button" data-cadre-set="${esc(k)}" data-v="${esc(v)}" aria-pressed="${val === v}" title="${esc(lab)}"><i style="${esc(look)}"></i><small>${esc(lab)}</small></button>`; };
        const classic = `<button type="button" data-cadre-set="${esc(k)}" data-v="" aria-pressed="${!val}" title="${esc(T('Par défaut'))}"><i class="is-def"></i><small>${esc(T('Par défaut'))}</small></button>${BS.map(([v, l]) => one(v, l, `border-style:${v}`)).join('')}`;
        if (k.startsWith('sides.')) return `<div class="cadre-bsx" role="group" aria-label="${esc(T('Style du trait'))}">${classic}</div><p class="cadre-hint muted">${esc(T('Les traits dessinés vont sur les 4 côtés ensemble.'))}</p>`;
        // un groupe repliable : fermé au départ, ouvert d'office s'il a le style choisi (ou s'il a été ouvert à la main dans ce panneau)
        const grp = (g, lab, items, more = '') => {
            const on = g in folds ? folds[g] : items.some(x => x[0] === val);
            return `<button type="button" class="cadre-bsg cadre-fold" data-cadre-grp="${g}" aria-expanded="${on}" aria-controls="cadre-grp-${g}"><span aria-hidden="true">${on ? '▾' : '▸'}</span> ${esc(T(lab))} <em>${items.length}</em></button><div class="cadre-bsgi" id="cadre-grp-${g}" data-cadre-grpbox="${g}" role="group" aria-label="${esc(T(lab))}"${on ? '' : ' hidden'}>${items.map(([v, l, , raw]) => one(v, l, `border:6px solid;border-image:${drawnCss(v, col)}`, raw === true)).join('')}${more}</div>`;
        };
        const mine = traitsRead().map(t => ['perso:' + t.id, t.nom, 'mine', true]);
        const make = `<button type="button" class="cadre-trait-new" data-cadre-trait="new" title="${esc(T('Dessiner un trait à moi, vierge ou à partir d’un trait existant'))}"><i aria-hidden="true">✏️</i><small>${esc(T('Créer mon trait'))}</small></button>`;
        return `<div class="cadre-bsx" role="group" aria-label="${esc(T('Style du trait'))}">${withClassic ? `<small class="cadre-bsg">${esc(T('Classiques'))}</small>${classic}` : ''}${DRAWN_GROUPS.map(([g, lab]) => grp(g, lab, DRAWN.filter(x => x[2] === g))).join('')}${grp('mine', 'Mes traits', mine, make)}</div>${isDrawn(val) ? `<p class="cadre-hint muted">${esc(T('Ce trait dessiné va sur les 4 côtés ensemble, avec des coins carrés.'))}</p>` : ''}`;
    }
    /** une fenêtre (popover) près de anchor : sous lui, sinon au-dessus ; en feuille en bas sur un petit écran */
    function placePop(pop, anchor) {
        const narrow = window.innerWidth < 560;
        pop.classList.toggle('is-sheet', narrow);
        if (narrow) { Object.assign(pop.style, {left: '8px', right: '8px', top: 'auto', bottom: '8px'}); return; }
        const r = anchor?.getBoundingClientRect?.() || {left: 40, bottom: 80, top: 80, right: 40};
        const w = pop.offsetWidth || 360, h = pop.offsetHeight || 420;
        const left = Math.min(window.innerWidth - w - 8, Math.max(8, r.right - w));
        let top = r.bottom + 6; if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
        if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
        Object.assign(pop.style, {left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto'});
    }

    /* ═════════════ Le petit panneau de réglage ═════════════ */
    let open = null;
    function editor(anchor, style, onChange, opts = {}) {
        const only = opts.only === 'sh' && opts.host; // l'ombre seule, posée dans une page : shadowPanel
        if (open && !only) open.close();
        const {title = '', allowNone = true, base = null, all = null, allLabel = '', head = true, sides: withSides = true, onClose = null} = opts;
        const previews = () => [].concat(typeof opts.preview === 'function' ? opts.preview() : (opts.preview || [])).filter(Boolean);
        let cur = clean(style);
        const start = {...cur}, hist = [];
        let side = cur.sides ? 't' : ''; // '' : les 4 côtés pareils ; 't'… : le côté réglé
        let pdDef = [PD_DEF, PD_DEF, PD_DEF, PD_DEF]; // l'espace dedans « Par défaut » du bloc, mesuré (padOf) : le curseur part de là, pas de 0
        const pdShown = () => Math.min(...pdDef);
        const folds = opts.folds || {}; // les groupes ouverts ou fermés à la main dans ce panneau (pas gardés ensuite ; folds : gardés par l'écran qui le redessine)
        const host = anchor?.closest?.('dialog[open]') || document.body;
        const pop = document.createElement('div');
        pop.className = only ? 'cadre-in' : 'cadre-pop'; // (pas « cadre-pop » : l'app cherche cette classe pour savoir si une fenêtre est ouverte)
        pop.setAttribute('role', only ? 'group' : 'dialog');
        pop.setAttribute('aria-label', only ? T('L’ombre') : T('Cadre'));
        pop.setAttribute('data-ui-off', '1'); // nos curseurs ont déjà leur case : pas de seconde case ajoutée par app-ui.js
        pop.tabIndex = -1;
        const P = k => (side && /^(bw|bs|bc)$/.test(k) ? `sides.${side}.${({bw: 'w', bs: 's', bc: 'c'})[k]}` : k);
        const shList = (o = cur) => o.sh || (o.shadow === 'on' ? [APP_SH] : null);
        const shMode = () => (shList() ? 'custom' : cur.shadow === 'off' ? 'off' : '');
        const seg = (k, list, none, val) => window.LCNDA_UI.segmented({tag: 'div', cls: 'cadre-seg', attrs: `data-cadre-seg="${esc(k)}"`, items: [...(none ? [{on: val == null, attrs: `data-cadre-set="${esc(k)}" data-v=""`, html: esc(T(none))}] : []), ...list.map(([v, l]) => ({on: String(val) === String(v), attrs: `data-cadre-set="${esc(k)}" data-v="${esc(v)}"`, html: esc(T(l))}))]});
        /** une ligne à curseur : le titre et « Par défaut » au-dessus ; le curseur et sa case (avec l'unité) dessous */
        const slider = (k, lab, {def = 0, unit = 'px', compact = false, lo, hi, canDefault = true} = {}) => {
            const v = getP(cur, k), on = v !== undefined && v !== null, [l0, h0] = rangeOf(k), min = lo ?? (k === 'bw' && !allowNone ? 1 : l0), max = hi ?? h0;
            const shown = on ? v : def;
            return `<div class="cadre-row${compact ? ' is-compact' : ''}"><span class="cadre-lab">${esc(T(lab))}</span>${canDefault && !compact ? `<button type="button" class="cadre-def${on ? '' : ' is-on'}" data-cadre-set="${esc(k)}" data-v="" aria-pressed="${!on}" title="${esc(T('Revenir à la valeur par défaut'))}">${esc(T('Par défaut'))}</button>` : ''}<input type="range" min="${min}" max="${max}" step="${isHalf(k) ? 0.5 : 1}" value="${shown}" data-cadre-range="${esc(k)}" aria-label="${esc(T(lab))}" class="${on ? '' : 'is-default'}"><label class="cadre-num"><input type="number" min="${min}" max="${max}" step="${isHalf(k) ? 0.5 : 1}" value="${on ? v : ''}" placeholder="${shown}" data-cadre-num="${esc(k)}" aria-label="${esc(T(lab))}" class="${on ? '' : 'is-default'}"><small>${esc(unit)}</small></label></div>`; };
        const swatches = (k, val, {small = false, none = true} = {}) => `<div class="cadre-sws${small ? ' is-small' : ''}" role="group" aria-label="${esc(T('Couleur'))}">${none ? `<button type="button" class="cadre-sw is-def" data-cadre-set="${esc(k)}" data-v="" aria-pressed="${!val}" title="${esc(T('Par défaut'))}"><span>${esc(T('Par défaut'))}</span></button>` : ''}${PALETTE.map(([n, c, l]) => `<button type="button" class="cadre-sw" data-cadre-set="${esc(k)}" data-v="${n}" aria-pressed="${val === n}" title="${esc(T(l))}" aria-label="${esc(T(l))}"><i style="background:${c}"></i></button>`).join('')}<button type="button" class="cadre-sw is-other" data-cadre-other="${esc(k)}" aria-pressed="${!!val && val.startsWith('#')}" title="${esc(T('Autre couleur…'))}" aria-label="${esc(T('Autre couleur…'))}"><i style="background:${val && val.startsWith('#') ? val : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)'}"></i></button></div>`;
        /** les styles du trait, chacun avec son petit dessin (stylesHtml, plus bas : le même choix sert au design des arbres) */
        const styles = (k, val) => stylesHtml(k, val, liveColor(cur.bc || 'encre'), folds);
        const sensHtml = (h, i) => `<div class="cadre-sens" role="group" aria-label="${esc(T('Sens de l’ombre'))}">${SENS.map(([x, y, a, l]) => `<button type="button" data-cadre-sens="${i}" data-x="${x}" data-y="${y}" aria-pressed="${Math.sign(h.x) === x && Math.sign(h.y) === y}" title="${esc(T(l))}" aria-label="${esc(T(l))}">${a}</button>`).join('')}</div>`;
        const shBox = (h, i, n) => {
            const row = k => { const [, , , d, lab, unit] = SH_NUM.find(x => x[0] === k); return slider(`sh.${i}.${k}`, lab, {def: d, unit, compact: true}); };
            const dist = `<div class="cadre-row is-compact"><span class="cadre-lab">${esc(T('Distance'))}</span><input type="range" min="0" max="40" step="1" value="${shDist(h)}" data-cadre-dist="${i}" aria-label="${esc(T('Distance'))}"><label class="cadre-num"><input type="number" min="0" max="40" step="1" value="${shDist(h)}" data-cadre-dist="${i}" aria-label="${esc(T('Distance'))}"><small>px</small></label></div>`;
            const col = `<div class="cadre-row is-col is-compact"><span class="cadre-lab">${esc(T('Couleur de l’ombre'))}</span>${swatches(`sh.${i}.c`, h.c, {small: true, none: false})}</div>`;
            const inner = `<div class="cadre-row is-col is-compact"><span class="cadre-lab">${esc(T('Intérieure (dans le cadre)'))}</span>${seg(`sh.${i}.i`, [['', 'Non'], ['1', 'Oui']], '', h.i ? '1' : '')}</div>`;
            const sens = `<div class="cadre-row is-col is-compact"><span class="cadre-lab">${esc(T('Sens de l’ombre'))}</span>${sensHtml(h, i)}</div>`;
            return `<div class="cadre-shbox" data-cadre-shbox="${i}"><div class="cadre-shbox-head"><b>${esc(n > 1 ? T('Ombre {n}', {n: i + 1}) : T('Ton ombre'))}</b><button type="button" class="button small secondary cadre-shreset" data-cadre-shreset="${i}" title="${esc(T('Remettre cette ombre comme au départ (l’ombre décalée de l’app)'))}">${esc(T('↺ Remettre comme au départ'))}</button>${only && n < 2 ? '' : `<button type="button" class="icon-button small" data-cadre-shdel="${i}" title="${esc(T('Retirer cette ombre'))}" aria-label="${esc(T('Retirer cette ombre'))}">×</button>`}</div>
                ${only ? `<div class="cadre-shcols">${sens}<div class="cadre-shcol">${dist}${row('b')}${col}</div></div>
                <details class="cadre-shplus" data-cadre-shplus="${i}" data-ui-noremember${folds['sh' + i] ? ' open' : ''}><summary>${esc(T('⚙️ Réglages avancés'))}</summary><div class="cadre-shcol">${['x', 'y', 's', 'o'].map(row).join('')}${inner}</div></details>`
                : `${sens}${SH_NUM.map(([k]) => row(k)).join('')}${col}${inner}`}</div>`; };
        const presetsHtml = () => `<div class="cadre-presets" role="group" aria-label="${esc(T('Préréglages'))}">${PRESETS.map(([k, l, v]) => `<button type="button" class="cadre-preset" data-cadre-preset="${k}" title="${esc(T(l))}"><i style="box-shadow:${esc(shadowCss(v))}"></i><small>${esc(T(l))}</small></button>`).join('')}</div>`;
        const moreHtml = list => (list.length < SH_MAX ? `<button type="button" class="button small secondary cadre-shadd" data-cadre-shadd>${esc(T('＋ Une autre ombre'))}</button>` : '');
        const draw = () => {
            if (only) { const l = shList() || [APP_SH]; pop.innerHTML = `${l.map((h, i) => shBox(h, i, l.length)).join('')}${moreHtml(l)}`; live(); return; } // l'ombre seule, posée dans une page (shadowPanel)
            const sd = side ? (cur.sides?.[side] || {}) : null, list = shList();
            const curBw = side ? sd.w : cur.bw, curBs = side ? sd.s : cur.bs, curBc = side ? sd.c : cur.bc;
            pop.innerHTML = `<div class="cadre-pop-head"><b>🖌 ${esc(title ? T('Cadre — {t}', {t: title}) : T('Cadre'))}</b><button type="button" class="icon-button small" data-cadre-close title="${esc(T('Fermer'))}" aria-label="${esc(T('Fermer'))}">×</button></div>${typeof opts.top === 'function' ? opts.top({...cur}) || '' : ''}
                <div class="cadre-pv-wrap"><div class="cadre-pv card" data-cadre-pv><div class="card-head cadre-head"><h3>${esc(T('Aperçu'))}</h3></div><p>${esc(T('Le bloc ressemblera à ceci.'))}</p></div></div>
                <div class="cadre-grp"><h4>${esc(T('Le trait'))}</h4>
                ${withSides ? (side ? `<div class="cadre-sides">${seg('__side', SIDES, '', side)}<button type="button" class="link-button" data-cadre-sides="off">${esc(T('Les 4 côtés pareils'))}</button></div>` : `<button type="button" class="link-button cadre-link" data-cadre-sides="on">${esc(T('Régler chaque côté à part…'))}</button>`) : ''}
                ${slider(P('bw'), side ? T('Épaisseur du trait ({c})', {c: T(SIDES.find(x => x[0] === side)[1]).toLowerCase()}) : 'Épaisseur du trait', {def: side ? (cur.bw ?? 2) : 2})}
                <div class="cadre-row is-col"><span class="cadre-lab">${esc(T('Style du trait'))}</span>${styles(P('bs'), curBs)}</div>
                <div class="cadre-row is-col"><span class="cadre-lab">${esc(T('Couleur'))}</span>${swatches(P('bc'), curBc)}</div></div>
                <div class="cadre-grp"><h4>${esc(T('Les coins'))}</h4>
                ${cur.rc ? `${CORNERS.map((l, i) => slider(`rc.${i}`, l, {canDefault: false, compact: true})).join('')}<button type="button" class="link-button cadre-link" data-cadre-corners="off">${esc(T('Tous les coins pareils'))}</button>`
                    : `${slider('br', 'Rondeur des coins', {def: 0})}<button type="button" class="link-button cadre-link" data-cadre-corners="on">${esc(T('Régler chaque coin à part…'))}</button>`}</div>
                <div class="cadre-grp"><h4>${esc(T('L’espace'))}</h4>
                ${[['pd', 'Espace dedans'], ['mg', 'Espace autour']].map(([k, lab]) => (cur[k + 'c'] ? `<div class="cadre-row is-col is-compact"><span class="cadre-lab">${esc(T(lab))}</span></div>${SIDES.map(([, l], i) => slider(`${k}c.${i}`, l, {canDefault: false, compact: true})).join('')}<button type="button" class="link-button cadre-link" data-cadre-sp="${k}" data-on="">${esc(T('Le même espace partout'))}</button>`
                    : `${slider(k, lab, {def: k === 'pd' ? pdShown() : 0})}<button type="button" class="link-button cadre-link" data-cadre-sp="${k}" data-on="1">${esc(T('Régler chaque côté à part…'))}</button>`)).join('')}</div>
                <div class="cadre-grp"><h4>${esc(T('L’ombre'))}</h4>
                ${window.LCNDA_UI.segmented({tag: 'div', cls: 'cadre-seg', attrs: 'data-cadre-seg="shmode"', items: [['', 'Par défaut'], ['off', 'Aucune'], ['custom', 'Sur mesure']].map(([v, l]) => ({on: shMode() === v, attrs: `data-cadre-shmode="${v}"`, html: esc(T(l))}))})}
                ${list ? `${presetsHtml()}
                    ${list.map((h, i) => shBox(h, i, list.length)).join('')}
                    ${moreHtml(list)}` : `<p class="cadre-hint muted">${esc(shMode() === 'off' ? T('Le bloc n’a pas d’ombre.') : T('L’ombre de l’app (ou celle de « Cadres de l’app »).'))}</p>`}</div>
                ${head ? `<div class="cadre-grp"><h4>${esc(T('En-tête'))}</h4>${seg('head', HEAD, 'Comme maintenant', cur.head)}</div>` : ''}
                <p class="cadre-sum" data-cadre-sum></p>${typeof opts.extra === 'function' ? opts.extra({...cur}) || '' : ''}
                <div class="cadre-foot"><button type="button" class="button small secondary" data-cadre-undo ${hist.length ? '' : 'disabled'}>${esc(T('↶ Annuler'))}</button><button type="button" class="button small secondary" data-cadre-reset ${isEmpty(cur) ? 'disabled' : ''}>${esc(T('↺ Remettre comme au départ'))}</button>${all ? `<button type="button" class="button small secondary" data-cadre-all>${esc(allLabel || T('Pour tous les blocs de cette page'))}</button>` : ''}<button type="button" class="button small" data-cadre-close>${esc(T('Fermer'))}</button></div>`;
            live();
        };
        const live = () => {
            const pv = pop.querySelector('[data-cadre-pv]'); if (pv) apply(pv, merge(base, cur));
            const pvs = previews(); pvs.forEach(el => apply(el, merge(base, cur)));
            if (!('pd' in cur) && !cur.pdc) { // « Par défaut » : le curseur et la case montrent l'espace vraiment dessiné
                pdDef = padOf(pvs.find(el => el.isConnected && el.getClientRects().length));
                const r = pop.querySelector('[data-cadre-range="pd"]'), n = pop.querySelector('[data-cadre-num="pd"]');
                if (r) r.value = pdShown(); if (n) n.placeholder = pdShown();
            }
            const sum = pop.querySelector('[data-cadre-sum]'); if (sum) sum.textContent = isEmpty(cur) ? T('Rien de réglé : le bloc reste comme avant.') : T('Ton réglage : {s}', {s: label(cur)});
            try { opts.onLive?.(pop, {...cur}); } catch (e) { console.error(e); } // (extra : une partie ajoutée par l'écran, tenue à jour ici)
        };
        /** où est le clavier : le même bouton (ou curseur) est retrouvé après un nouveau dessin du panneau */
        const spot = () => { const f = document.activeElement; return f && f !== pop && pop.contains(f) ? [...f.attributes].filter(a => a.name.startsWith('data-cadre') || /^data-(v|x|y|on)$/.test(a.name)).map(a => `[${a.name}="${a.value.replace(/["\\]/g, '\\$&')}"]`).join('') : ''; };
        const commit = (next, redraw = true) => {
            next = clean(next);
            if (JSON.stringify(next) === JSON.stringify(cur)) { if (redraw) draw(); return; }
            hist.push(cur); cur = next;
            if (redraw) { const at = spot(); draw(); if (at) pop.querySelector(at)?.focus({preventScroll: true}); } else { live(); syncFoot(); }
            try { onChange?.({...cur}); } catch (e) { console.error(e); }
        };
        const syncFoot = () => { const u = pop.querySelector('[data-cadre-undo]'); if (u) u.disabled = !hist.length; const r = pop.querySelector('[data-cadre-reset]'); if (r) r.disabled = isEmpty(cur); };
        let viaAll = false; // « Pour tous les blocs » : l'écran fait son propre « ↶ Annuler » (onClose dit « rien de changé »)
        let dragFrom = null; // le style d'avant un glissé de curseur (une seule entrée d'↶ par glissé)
        const shiftAt = (i, fn) => { const list = J(shList() || [APP_SH]); if (list[i]) list[i] = fn(list[i]); const {shadow, ...rest} = cur; return clean({...rest, sh: list}); };
        /** les curseurs X, Y et Distance se suivent (le reste du panneau n'est pas redessiné pendant le glissé) */
        const syncSh = i => { const h = cur.sh?.[i]; if (!h) return; pop.querySelectorAll(`[data-cadre-dist="${i}"]`).forEach(x => { if (x !== document.activeElement) x.value = shDist(h); }); ['x', 'y'].forEach(k => pop.querySelectorAll(`[data-cadre-range="sh.${i}.${k}"], [data-cadre-num="sh.${i}.${k}"]`).forEach(x => { if (x !== document.activeElement) x.value = h[k]; }));
            pop.querySelectorAll(`[data-cadre-sens="${i}"]`).forEach(b => b.setAttribute('aria-pressed', String(Math.sign(h.x) === Number(b.dataset.x) && Math.sign(h.y) === Number(b.dataset.y)))); };
        pop.addEventListener('input', e => {
            const di = e.target.closest('[data-cadre-dist]');
            if (di) { if (di.value === '' || !Number.isFinite(Number(di.value))) return; if (!dragFrom) dragFrom = {...cur}; const i = Number(di.dataset.cadreDist), h0 = (shList(dragFrom) || [APP_SH])[i], d = Math.max(0, Math.min(40, Math.round(Number(di.value)))); cur = shiftAt(i, h => farther(shDist(h0) ? {...h, x: h0.x, y: h0.y} : h, d)); live(); syncSh(i); return; }
            const r = e.target.closest('[data-cadre-range], [data-cadre-num]'); if (!r) return;
            const k = r.dataset.cadreRange || r.dataset.cadreNum; if (r.value === '' || !Number.isFinite(Number(r.value))) return;
            if (!dragFrom) dragFrom = {...cur};
            const v = Math.max(Number(r.min), Math.min(Number(r.max), isHalf(k) ? Math.round((Number(r.value) || 0) * 2) / 2 : Math.round(Number(r.value) || 0)));
            cur = setP(cur, k, v); live();
            const other = pop.querySelector(r.dataset.cadreRange ? `[data-cadre-num="${k}"]` : `[data-cadre-range="${k}"]`); if (other && other !== r) other.value = v;
            pop.querySelectorAll(`[data-cadre-range="${k}"], [data-cadre-num="${k}"]`).forEach(x => x.classList.remove('is-default'));
            const d = pop.querySelector(`.cadre-def[data-cadre-set="${k}"]`); if (d) { d.classList.remove('is-on'); d.setAttribute('aria-pressed', 'false'); }
            const m = /^sh\.(\d)\.[xy]$/.exec(k); if (m) syncSh(Number(m[1]));
        });
        pop.addEventListener('change', e => {
            const di = e.target.closest('[data-cadre-dist]'); if (di) { const next = cur, from = dragFrom || {...cur}; dragFrom = null; cur = from; commit(next); return; }
            const r = e.target.closest('[data-cadre-range], [data-cadre-num]'); if (!r) return;
            const k = r.dataset.cadreRange || r.dataset.cadreNum;
            const from = dragFrom || {...cur}; dragFrom = null;
            const bad = r.value === '' || !Number.isFinite(Number(r.value));
            const next = bad ? setP(cur, k, undefined) : cur;
            if (!bad && Number(r.value) !== getP(cur, k)) r.value = getP(cur, k) ?? ''; // hors des bornes : la case montre la valeur gardée
            cur = from; commit(next, bad);
        });
        pop.addEventListener('dblclick', e => { const r = e.target.closest('[data-cadre-range]'); if (!r) return; commit(setP(cur, r.dataset.cadreRange, undefined)); }); // C3 : double-clic = valeur de départ
        pop.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !pop.contains(b)) return;
            if (b.matches('[data-cadre-close]')) { close(); return; }
            if (b.matches('[data-cadre-grp]')) { // ▸ / ▾ : ouvrir ou fermer un groupe de traits, sans tout redessiner
                const g = b.dataset.cadreGrp, on = b.getAttribute('aria-expanded') !== 'true', box = pop.querySelector(`[data-cadre-grpbox="${g}"]`);
                folds[g] = on; b.setAttribute('aria-expanded', String(on)); b.firstElementChild.textContent = on ? '▾' : '▸'; if (box) box.hidden = !on; return;
            }
            if (b.matches('[data-cadre-trait]')) { // ✏️ Créer mon trait (heritage-cadres-traits.js)
                const k = P('bs'), was = getP(cur, k);
                ext.cadresTraits?.open({color: liveColor(cur.bc || 'encre'), from: isDrawn(was) ? was : '',
                    onUse: id => { folds.mine = true; commit(setP(cur, k, 'perso:' + id)); }, onClose: () => { if (pop.isConnected) draw(); }});
                return;
            }
            if (b.matches('[data-cadre-set="__side"]')) { side = b.dataset.v; draw(); return; }
            if (b.matches('[data-cadre-set]')) {
                const k = b.dataset.cadreSet, v = b.dataset.v, last = k.split('.').pop();
                commit(setP(cur, k, v === '' ? undefined : isNum(k) ? Number(v) : last === 'i' ? true : v)); return;
            }
            if (b.matches('[data-cadre-sides]')) {
                if (b.dataset.cadreSides === 'on') { side = 't'; draw(); } else { side = ''; commit(setP(cur, 'sides', undefined)); }
                return;
            }
            if (b.matches('[data-cadre-corners]')) {
                if (b.dataset.cadreCorners === 'on') { const r = cur.br ?? 0; commit({...cur, rc: [r, r, r, r]}); } else { const {rc, ...rest} = cur; commit(rc ? {...rest, br: rc[0]} : rest); }
                return;
            }
            if (b.matches('[data-cadre-sp]')) {
                const k = b.dataset.cadreSp;
                if (b.dataset.on) { const v = cur[k] ?? 0; const {[k]: _, ...rest} = cur; commit({...rest, [k + 'c']: k === 'pd' && !(k in cur) ? [...pdDef] : [v, v, v, v]}); } else { const {[k + 'c']: a, ...rest} = cur; commit(a ? {...rest, [k]: a[0]} : rest); }
                return;
            }
            if (b.matches('[data-cadre-shmode]')) {
                const m = b.dataset.cadreShmode, {sh, shadow, ...rest} = cur;
                if (m === 'off') commit({...rest, shadow: 'off'}); else if (m === 'custom') commit({...rest, sh: shList() || [APP_SH]}); else commit(rest);
                return;
            }
            if (b.matches('[data-cadre-preset]')) { const p = PRESETS.find(x => x[0] === b.dataset.cadrePreset); if (p) { const {shadow, ...rest} = cur; commit({...rest, sh: J(p[2])}); } return; }
            if (b.matches('[data-cadre-sens]')) { const i = Number(b.dataset.cadreSens), x = Number(b.dataset.x), y = Number(b.dataset.y); commit(shiftAt(i, h => turn(h, x, y))); return; }
            if (b.matches('[data-cadre-shadd]')) { const list = J(shList() || []); if (list.length < SH_MAX) { list.push({...(list[list.length - 1] || APP_SH), i: undefined}); const {shadow, ...rest} = cur; commit({...rest, sh: list}); } return; }
            if (b.matches('[data-cadre-shreset]')) { const list = J(shList() || []), k = Number(b.dataset.cadreShreset); if (list[k]) { list[k] = {...APP_SH}; const {shadow, ...rest} = cur; commit({...rest, sh: list}); } return; } // ↺ cette ombre comme au départ
            if (b.matches('[data-cadre-shdel]')) { const list = J(shList() || []); list.splice(Number(b.dataset.cadreShdel), 1); const {sh, shadow, ...rest} = cur; commit(list.length ? {...rest, sh: list} : rest); return; }
            if (b.matches('[data-cadre-undo]')) { if (!hist.length) return; cur = hist.pop(); draw(); try { onChange?.({...cur}); } catch (err) { console.error(err); } return; }
            if (b.matches('[data-cadre-reset]')) { side = ''; commit({}); return; }
            if (b.matches('[data-cadre-all]')) { const s = {...cur}; viaAll = true; close(); try { all(s); } catch (err) { console.error(err); } return; }
            if (b.matches('[data-cadre-other]')) {
                const k = b.dataset.cadreOther, was = getP(cur, k), UI = window.LCNDA_UI || {};
                const now = typeof was === 'string' && was.startsWith('#') ? was : '#055dff';
                if (UI.openColorBox) UI.openColorBox(b, {get: () => now, set: (v, final) => { const c = color(String(v || '').slice(0, 7)); if (!c) return; if (final) commit(setP(cur, k, c)); else { cur = setP(cur, k, c); live(); } }});
                else { const inp = document.createElement('input'); inp.type = 'color'; inp.value = now; inp.addEventListener('change', () => commit(setP(cur, k, inp.value))); inp.click(); }
            }
        });
        pop.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.matches('input[type=number]')) { e.preventDefault(); pop.querySelector('[data-cadre-undo]')?.click(); }
        });
        const outside = e => { if (pop.contains(e.target) || e.target.closest?.('.ui-pop, .ui-colorbox, [class*="ui-color"], .cadre-btn, .cadre-tr-dlg') || (anchor && anchor.contains?.(e.target))) return; close(); };
        const place = () => placePop(pop, anchor);
        function close() {
            if (!pop.isConnected) return;
            pop.remove(); document.removeEventListener('pointerdown', outside, true); window.removeEventListener('resize', place);
            if (open?.el === pop) open = null;
            try { onClose?.({...cur}, !viaAll && JSON.stringify(cur) !== JSON.stringify(start)); } catch (e) { console.error(e); }
            try { anchor?.focus?.({preventScroll: true}); } catch (_) {}
        }
        pop.addEventListener('toggle', e => { const d = e.target.closest?.('[data-cadre-shplus]'); if (d) folds['sh' + d.dataset.cadreShplus] = d.open; }, true);
        draw();
        if (only) { opts.host.appendChild(pop); return {el: pop, close: () => pop.remove(), get: () => ({...cur}), set: st => { cur = clean(st); hist.length = 0; draw(); }}; }
        const canPop = typeof pop.showPopover === 'function';
        if (canPop) pop.setAttribute('popover', 'manual'); // au-dessus de tout, fenêtres comprises (la fenêtre des couleurs vient encore par-dessus)
        host.appendChild(pop);
        if (canPop) { try { pop.showPopover(); } catch (_) {} }
        place();
        setTimeout(() => { document.addEventListener('pointerdown', outside, true); }, 0);
        window.addEventListener('resize', place);
        try { pop.querySelector('[data-cadre-range="bw"]')?.focus({preventScroll: true}); } catch (_) {}
        open = {el: pop, close, get: () => ({...cur})};
        return open;
    }

    /** 🌗 l'ombre seule, posée dans une page (Réglages → Colonne, Style des fiches) : le sens, la distance, le flou, la couleur, puis « ⚙️ Réglages avancés »
     *  (X, Y, étendue, opacité, intérieure, jusqu'à 3 ombres). list = [{x, y, b, s, c, o, i}] ; onChange(list) à chaque changement gardé, onLive(list) pendant un glissé.
     *  → {el, set(list), close()} */
    function shadowPanel(host, list, onChange, {onLive = null, folds = {}} = {}) {
        const first = clean({sh: list}).sh || [APP_SH]; let quiet = true;
        const ed = editor(null, {sh: first}, st => onChange?.(st.sh || [{...APP_SH}]), {only: 'sh', host, folds, onLive: (_, st) => { if (!quiet) onLive?.(st.sh || [{...APP_SH}]); }}); quiet = false;
        return {el: ed.el, close: ed.close, set: l => { quiet = true; ed.set({sh: clean({sh: l}).sh || [APP_SH]}); quiet = false; }};
    }

    /* ═════════════ Le choix « Style du trait » seul (Lignes, Motifs, Ornements, Mes traits, ✏️ Créer mon trait) ═════════════
     * pickTrait(anchor, {value, color, title, onPick(clé), onClose()}) → {el, close()} : le même choix que le panneau des cadres,
     * pour un autre écran (le design des arbres : « 🖌 Plus de traits… »). clé = un trait dessiné (DRAWN) ou 'perso:<id>'. */
    let openPick = null;
    function pickTrait(anchor, o = {}) {
        openPick?.close();
        const col = /^#[0-9a-f]{6}$/i.test(String(o.color || '')) ? o.color : liveColor('encre');
        const folds = {}, host = anchor?.closest?.('dialog[open]') || document.body;
        let val = isDrawn(o.value) ? o.value : '', done = false;
        const pop = document.createElement('div');
        pop.className = 'cadre-pop cadre-pick';
        pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', T('Style du trait')); pop.setAttribute('data-ui-off', '1'); pop.tabIndex = -1;
        const draw = () => {
            pop.innerHTML = `<div class="cadre-pop-head"><b>🖌 ${esc(o.title || T('Style du trait'))}</b><button type="button" class="icon-button small" data-cadre-close title="${esc(T('Fermer'))}" aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="cadre-grp">${stylesHtml('bs', val, col, folds, {classic: false})}</div>
                <div class="cadre-foot"><button type="button" class="button small" data-cadre-close>${esc(T('Fermer'))}</button></div>`;
        };
        const pick = v => { if (!isDrawn(v)) return; val = v; try { o.onPick?.(v); } catch (e) { console.error(e); } close(); };
        pop.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !pop.contains(b)) return;
            if (b.matches('[data-cadre-close]')) { close(); return; }
            if (b.matches('[data-cadre-grp]')) { const g = b.dataset.cadreGrp, on = b.getAttribute('aria-expanded') !== 'true', box = pop.querySelector(`[data-cadre-grpbox="${g}"]`); folds[g] = on; b.setAttribute('aria-expanded', String(on)); b.firstElementChild.textContent = on ? '▾' : '▸'; if (box) box.hidden = !on; return; }
            if (b.matches('[data-cadre-trait]')) { // ✏️ Créer mon trait (heritage-cadres-traits.js) : le trait créé est choisi tout de suite
                ext.cadresTraits?.open({color: col, from: val, onUse: id => pick('perso:' + id), onClose: () => { if (pop.isConnected) { folds.mine = true; draw(); } }});
                return;
            }
            if (b.matches('[data-cadre-set]')) pick(b.dataset.v);
        });
        pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
        const outside = e => { if (pop.contains(e.target) || e.target.closest?.('.cadre-tr-dlg, .ui-pop') || (anchor && anchor.contains?.(e.target))) return; close(); };
        const place = () => placePop(pop, anchor);
        function close() {
            if (done) return; done = true;
            pop.remove(); document.removeEventListener('pointerdown', outside, true); window.removeEventListener('resize', place);
            if (openPick?.el === pop) openPick = null;
            try { o.onClose?.(); } catch (e) { console.error(e); }
            try { anchor?.focus?.({preventScroll: true}); } catch (_) {}
        }
        draw();
        if (typeof pop.showPopover === 'function') pop.setAttribute('popover', 'manual');
        host.appendChild(pop);
        if (typeof pop.showPopover === 'function') { try { pop.showPopover(); } catch (_) {} }
        place();
        setTimeout(() => { if (!done) document.addEventListener('pointerdown', outside, true); }, 0);
        window.addEventListener('resize', place);
        try { (pop.querySelector('[data-cadre-set][aria-pressed="true"]') || pop.querySelector('[data-cadre-grp]'))?.focus({preventScroll: true}); } catch (_) {}
        openPick = {el: pop, close};
        return openPick;
    }

    /* ═════════════ Un style écrit dans un attribut (« bw:5;bc:rouge;br:12 ») : Mon site web (data-cadre d'un bloc) ═════════════
     * Court et sûr : chaque côté « st:3,dashed,rouge » (épaisseur, style, couleur ; vide = suit les 4 côtés), les coins « rc:4,8,4,8 »,
     * les ombres « sh:4,4,0,0,bleu,28/0,0,8,2,#ff0000,50,i » (x, y, flou, étendue, couleur, opacité, i = intérieure). Relu par clean(). */
    const toAttr = style => {
        const s = clean(style), out = [];
        ['bw', 'bc', 'br', 'bs', 'shadow', 'head'].forEach(k => { if (k in s) out.push(`${k}:${s[k]}`); });
        if (s.sides) SIDES.forEach(([k]) => { const d = s.sides[k]; if (d) out.push(`s${k}:${d.w ?? ''},${d.s || ''},${d.c || ''}`); });
        if (s.rc) out.push(`rc:${s.rc.join(',')}`);
        if (s.sh) out.push(`sh:${s.sh.map(h => [h.x, h.y, h.b, h.s, h.c, h.o].join(',') + (h.i ? ',i' : '')).join('/')}`);
        ['pd', 'mg'].forEach(k => { if (s[k + 'c']) out.push(`${k}:${s[k + 'c'].join(',')}`); else if (k in s) out.push(`${k}:${s[k]}`); }); // « pd:12 » ou « pd:4,8,4,8 »
        return out.join(';');
    };
    const fromAttr = str => {
        const o = {};
        String(str || '').slice(0, 400).split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0) o[d.slice(0, i).trim()] = d.slice(i + 1).trim(); });
        const opt = v => (v === '' ? undefined : v);
        SIDES.forEach(([k]) => { const v = o[`s${k}`]; delete o[`s${k}`]; if (typeof v !== 'string') return; const [w, s, c] = v.split(','); (o.sides = o.sides || {})[k] = {w: opt(w ?? ''), s: opt(s ?? ''), c: opt(c ?? '')}; });
        if (typeof o.rc === 'string') o.rc = o.rc.split(',');
        ['pd', 'mg'].forEach(k => { if (typeof o[k] === 'string' && o[k].includes(',')) { o[k + 'c'] = o[k].split(','); delete o[k]; } });
        if (typeof o.sh === 'string') o.sh = o.sh.split('/').map(p => { const a = p.split(','); if (a.length < 6 || a.length > 7) return null; return {x: a[0], y: a[1], b: a[2], s: a[3], c: a[4], o: a[5], i: a.length === 7 ? (a[6] === 'i' ? true : 'x') : undefined}; });
        return clean(o);
    };
    /** une table {clé: style} validée (clés simples ; styles vides retirés) */
    const cleanMap = m => { const out = {}; if (!isObj(m)) return out; Object.entries(m).slice(0, 400).forEach(([k, st]) => { if (!/^[A-Za-z0-9_:.-]{1,80}$/.test(k)) return; const c = clean(st); if (Object.keys(c).length) out[k] = c; }); return out; };

    /* ═════════════ Un écran de blocs : 🖌 sur chaque bloc, « Cadre de tous les blocs… », ↶ Annuler ═════════════
     * blocks({root, sel, key, name, get, set, ro, host, after, allTitle, head}) → {paint(), edit(clé, ancre), editAll(ancre)}
     *   root : l'élément qui contient les blocs (ou () => élément) ; sel : le sélecteur des blocs dedans ; key(el) → la clé du bloc ;
     *   get() → la table gardée par l'écran {clé: style, __all: style} ; set(table) → l'enregistre (peut être une promesse ;
     *   appelé un peu après chaque changement, et tout de suite à la fermeture du panneau) ;
     *   name(el) → le nom du bloc ; ro() → vrai en consultation (le style se voit, les outils non ; par défaut : body.is-kiosk) ;
     *   host(el) → où mettre le 🖌 (rien : en coin, sur le bloc) ; after() → redessiner l'écran après ↶ ou « Pour tous » ;
     *   allTitle : « tous les blocs de la page » ; head : false si les blocs n'ont pas d'en-tête ; apply : false si l'écran pose le style lui-même. */
    function blocks(o) {
        const rootEl = () => (typeof o.root === 'function' ? o.root() : o.root);
        const ro = () => (o.ro ? !!o.ro() : document.body.classList.contains('is-kiosk'));
        const map = () => cleanMap(o.get?.());
        const els = () => { const r = rootEl(); return r ? [...r.querySelectorAll(o.sel)] : []; };
        const keyOf = el => String((o.key ? o.key(el) : el?.dataset?.cadreKey) || '');
        const nameOf = el => (el && o.name ? o.name(el) : '') || (el?.querySelector?.('h2, h3, h4, b')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) || T('Bloc');
        const find = k => els().find(el => keyOf(el) === k);
        let timer = 0, pending = null, last = null;
        const flush = () => { clearTimeout(timer); if (!pending) return Promise.resolve(); const m = pending; pending = null; last = m; try { return Promise.resolve(o.set(m)).catch(e => console.error(e)); } catch (e) { console.error(e); return Promise.resolve(); } };
        const later = m => { pending = m; clearTimeout(timer); timer = setTimeout(flush, o.delay ?? 300); };
        const redraw = () => { try { if (o.after) o.after(); else paint(); } catch (e) { console.error(e); } };
        const toast = (msg, before) => {
            const after = last || map();
            const put = async (to, from) => { const m = cleanMap(window.LCNDA_UI.undoOnly(pending || map(), from, to)); pending = null; clearTimeout(timer); last = m; await o.set(m); redraw(); }; // les cadres changés depuis restent
            const A = window.LCNDA_APP;
            if (A?.undoToast) A.undoToast(msg, {undo: () => put(before, after), redo: () => put(after, before)});
        };
        function paint() {
            const m = map(), noTools = ro();
            els().forEach(el => {
                const k = keyOf(el); if (!k) return;
                if (o.apply !== false) apply(el, merge(m.__all, m[k])); // (apply: false : l'écran pose lui-même le style, ex. en CSS simple)
                const h = (o.host && o.host(el)) || el, float = h === el; // host(el) vide : en coin, comme sans host
                const b = [...h.children].find(x => x.matches?.('[data-cadre-block]'));
                if (noTools) { b?.remove(); return; }
                if (b) return;
                h.insertAdjacentHTML('beforeend', buttonHtml(`data-cadre-block="${esc(k)}"`, {title: T('Cadre…'), cls: `icon-button small${float ? ' cadre-float' : ''}`}));
                if (float && getComputedStyle(el).position === 'static') el.classList.add('has-cadre-float');
            });
            const r = rootEl();
            if (r) { r.__cadreCtl = ctl; if (!r.__cadreBound) { r.__cadreBound = true; r.addEventListener('click', e => { const b = e.target.closest?.('[data-cadre-block]'); if (!b || !r.contains(b) || !r.__cadreCtl) return; e.preventDefault(); e.stopPropagation(); r.__cadreCtl.edit(b.dataset.cadreBlock, b); }, true); } }
        }
        function edit(k, anchor) {
            if (ro()) return null;
            const before = map(), name = nameOf(find(k));
            return editor(anchor || find(k), before[k] || {}, st => { const m = map(); if (isEmpty(st)) delete m[k]; else m[k] = clean(st); later(m); }, {
                title: name, base: before.__all || null, head: o.head !== false, preview: () => find(k),
                all: st => { const m = {}; Object.entries(map()).forEach(([x, v]) => { if (o.keep?.(x)) m[x] = v; }); if (!isEmpty(st)) m.__all = clean(st); pending = m; flush(); redraw(); toast(T('Tous les blocs de la page ont ce cadre'), before); },
                onClose: (st, changed) => { flush(); if (!changed) return; redraw(); toast(T('Cadre de « {nm} » changé', {nm: name}), before); }});
        }
        function editAll(anchor) {
            if (ro()) return null;
            const before = map();
            return editor(anchor, before.__all || {}, st => { const m = map(); if (isEmpty(st)) delete m.__all; else m.__all = clean(st); later(m); }, {
                title: o.allTitle || T('tous les blocs de la page'), head: o.head !== false, preview: () => els().filter(el => !before[keyOf(el)]),
                onClose: (st, changed) => { flush(); if (!changed) return; redraw(); toast(T('Cadre de tous les blocs changé'), before); }});
        }
        const ctl = {paint, edit, editAll, flush};
        return ctl;
    }

    /* ═════════════ 🖌 Cadres de l'app (Réglages → Apparence, sous « ✎ Mes thèmes ») ═════════════
     * Le cadre par défaut de toute l'app (« Tous les cadres ») puis, si on veut, de chaque famille (« comme les cadres » au départ).
     * Gardé dans localStorage « genealogie-cadres-app » (aussi dans les 💾 Réglages enregistrés et le défaut du site) ; validé par clean().
     * Posé sur <html> : le trait de tous les cadres par apparence-traits.css (classe lc-frame, --lc-frame-k, --lc-frame-color,
     * --lc-frame-style), l'ombre de l'app (--shadow-small, --shadow), et pour chaque famille des classes lc-cf-<famille>-<réglage>
     * avec leurs variables (cadres.css, sans poids : le 🖌 d'un bloc passe toujours devant). Rien de réglé : rien n'est posé. */
    const APP_KEY = 'genealogie-cadres-app';
    const FAMS = [['all', 'Tous les cadres'], ['card', 'Cartes et blocs'], ['button', 'Boutons'], ['field', 'Champs à remplir'], ['dialog', 'Fenêtres'],
        ['menu', 'Menus'], ['list', 'Éléments des listes'], ['tab', 'Onglets et choix']];
    const appClean = t => { const out = {}; if (!isObj(t)) return out; FAMS.forEach(([k]) => { const c = clean(t[k]); delete c.head; delete c.sides; if (Object.keys(c).length) out[k] = c; }); return out; };
    const appRead = () => { try { return appClean(JSON.parse(localStorage.getItem(APP_KEY) || '{}')); } catch (_) { return {}; } };
    const appWrite = t => {
        const c = appClean(t);
        try { if (Object.keys(c).length) localStorage.setItem(APP_KEY, JSON.stringify(c)); else localStorage.removeItem(APP_KEY); } catch (_) {}
        try { window.LCNDA_UI?.settingsRebase?.(); } catch (_) {} // la page a déjà son « ↶ Annuler » : pas de second « Réglage changé »
        return c;
    };
    const appSet = new Set(); // les variables posées sur <html> par « Cadres de l'app »
    function appApply(opt = {}) {
        if (typeof document === 'undefined') return;
        const root = document.documentElement, S = appRead(), all = S.all || {};
        const themeFrame = opt.themeFrame ?? (root.classList.contains('lc-frame') && root.dataset.lcCadres !== 'frame');
        // 1. le trait de tous les cadres (apparence-traits.css) ; un thème à soi garde ses traits pour ce qui n'est pas réglé ici
        if ('bw' in all || all.bc || all.bs) {
            root.classList.add('lc-frame'); root.dataset.lcCadres = themeFrame ? 'theme' : 'frame';
            if ('bw' in all) root.style.setProperty('--lc-frame-k', String(all.bw / 2)); else if (!themeFrame) root.style.setProperty('--lc-frame-k', '1');
            if (all.bc) root.style.setProperty('--lc-frame-color', colorCss(all.bc)); else if (!themeFrame) root.style.setProperty('--lc-frame-color', 'var(--ink)');
            if (all.bs) root.style.setProperty('--lc-frame-style', isDrawn(all.bs) ? 'solid' : all.bs); else root.style.removeProperty('--lc-frame-style'); // (un trait dessiné : chaque famille le pose en border-image)
            const sheet = document.getElementById('lc-frame-css'); if (sheet && sheet.media !== 'all') sheet.media = 'all';
        } else {
            root.style.removeProperty('--lc-frame-style');
            if (root.dataset.lcCadres === 'frame' && !themeFrame) root.classList.remove('lc-frame');
            delete root.dataset.lcCadres;
        }
        // 2. l'ombre de l'app (cartes, boutons… tout ce qui prend --shadow-small ou --shadow)
        const sh = all.sh ? shadowCss(all.sh) : all.shadow === 'off' ? 'none' : '';
        ['--shadow-small', '--shadow'].forEach(v => { if (sh) { root.style.setProperty(v, sh); appSet.add(v); } else if (appSet.has(v)) { root.style.removeProperty(v); appSet.delete(v); } });
        // 3. chaque famille de cadres
        [...root.classList].filter(c => c.startsWith('lc-cf-')).forEach(c => root.classList.remove(c));
        [...appSet].filter(v => v.startsWith('--lc-cf-')).forEach(v => { root.style.removeProperty(v); appSet.delete(v); });
        FAMS.slice(1).forEach(([f]) => {
            const own = S[f] || {}, eff = {...own};
            if (!('br' in own) && !own.rc) { if (all.rc) eff.rc = all.rc; else if ('br' in all) eff.br = all.br; }
            if (!('bw' in own) && 'bw' in all) eff.bw = all.bw; // l'épaisseur et le style de « Tous les cadres » aussi sur les cadres qui ne prennent pas l'encre (champs…)
            if (!own.bs && all.bs) eff.bs = all.bs;
            ['pd', 'mg'].forEach(k => { if (!(k in own) && !own[k + 'c']) { if (all[k + 'c']) eff[k + 'c'] = all[k + 'c']; else if (k in all) eff[k] = all[k]; } });
            const put = (p, v) => { root.classList.add(`lc-cf-${f}-${p}`); root.style.setProperty(`--lc-cf-${f}-${p}`, v); appSet.add(`--lc-cf-${f}-${p}`); };
            if ('bw' in eff) put('bw', `${eff.bw}px`);
            const bi = eff.bs && isDrawn(eff.bs) ? drawnCss(eff.bs, liveColor(eff.bc || 'encre')) : '';
            if (bi) put('bi', bi); else if (eff.bs) put('bs', isDrawn(eff.bs) ? 'solid' : eff.bs);
            ['pd', 'mg'].forEach(k => { if (eff[k + 'c']) put(k, eff[k + 'c'].map(v => `${v}px`).join(' ')); else if (k in eff) put(k, `${eff[k]}px`); });
            if (eff.bc) put('bc', colorCss(eff.bc));
            if (eff.rc) put('r', eff.rc.map(v => `${v}px`).join(' ')); else if ('br' in eff) put('r', `${eff.br}px`);
            if (eff.sh) put('sh', shadowCss(eff.sh)); else if (eff.shadow) put('sh', eff.shadow === 'off' ? 'none' : 'var(--shadow-small)');
        });
    }
    const appRefresh = () => { const A = window.LCNDA_APP; if (A?.applyDesign) A.applyDesign(); else appApply(); };
    const famLabel = k => T((FAMS.find(x => x[0] === k) || [, ''])[1]);
    function appDraw(box) {
        const S = appRead();
        box.innerHTML = `<div class="cadres-app-head"><h4>🖌 ${esc(T('Cadres de l’app'))}</h4><button type="button" class="button small secondary" data-cadres-app-reset ${Object.keys(S).length ? '' : 'disabled'}>${esc(T('↺ Remettre comme au départ'))}</button></div>
            <p class="muted">${esc(T('Le trait, les coins et l’ombre de tous les cadres de l’app, puis, si tu veux, de chaque famille de cadres. Un bloc réglé avec son 🖌 garde son propre cadre.'))}</p>
            <div class="cadres-app-pv" aria-label="${esc(T('Aperçu'))}">
                <div class="card" data-cf-s="card"><div class="card-head"><h3>${esc(T('Une carte'))}</h3></div><p>${esc(T('Les blocs des fiches et du tableau de bord.'))}</p></div>
                <div class="cadres-app-pv-col">
                    <button type="button" class="button" data-cf-s="button" tabindex="-1">${esc(T('Un bouton'))}</button>
                    <input type="text" data-cf-s="field" value="${esc(T('Un champ'))}" readonly tabindex="-1" aria-label="${esc(T('Un champ'))}">
                    ${window.LCNDA_UI.segmented({tag: 'div', attrs: 'data-cf-s="tab"', items: [{on: true, attrs: 'tabindex="-1"', html: esc(T('Onglet'))}, {attrs: 'tabindex="-1"', html: esc(T('Autre'))}]})}
                </div>
                <div class="lc-cf-s-dialog" data-cf-s="dialog"><b>${esc(T('Une fenêtre'))}</b><small>${esc(T('Les fenêtres qui s’ouvrent par-dessus.'))}</small></div>
                <div class="cadres-app-pv-col">
                    <div class="lc-cf-s-menu" data-cf-s="menu"><span>${esc(T('Un menu'))}</span><span>${esc(T('Un autre choix'))}</span></div>
                    <button type="button" class="person-list-item" data-cf-s="list" tabindex="-1"><strong>MAZAUD Jean</strong><small>${esc(T('Un élément de liste'))}</small></button>
                </div>
            </div>
            <div class="cadres-app-list">${FAMS.map(([k, l]) => `<div class="cadres-app-row${k === 'all' ? ' is-all' : ''}"><b>${esc(T(l))}</b><span class="muted" data-cadres-app-sum="${k}">${esc(S[k] ? label(S[k]) : (k === 'all' ? T('Comme avant') : T('Comme les cadres')))}</span><button type="button" class="button small secondary" data-cadres-app-edit="${k}">🖌 ${esc(T('Régler…'))}</button></div>`).join('')}</div>`;
    }
    const appToast = (msg, before, after) => {
        const A = window.LCNDA_APP;
        const put = (to, from) => { appWrite(window.LCNDA_UI.undoOnly(appRead(), from, to)); appRefresh(); document.querySelectorAll('[data-cadres-app]').forEach(appDraw); };
        if (A?.undoToast) A.undoToast(msg, {undo: () => put(before, after), redo: () => put(after, before)});
    };
    /** le panneau d'une famille de « Cadres de l'app » ; app.editHook({fam, before, opts}) → opts : l'écran des cadres des pages y ajoute
     *  « Seulement les cadres sans règle à eux / Tous les cadres » (heritage-cadres-pages.js) et fait alors son propre « ↶ Annuler » (opts.ownUndo) */
    function appEdit(fam, anchor, more = {}) {
        const before = appRead(), box = anchor.closest('[data-cadres-app]');
        const samples = () => (box ? [...box.querySelectorAll(fam === 'all' ? '[data-cf-s]' : `[data-cf-s="${fam}"]`)] : []);
        let o = {title: famLabel(fam), head: false, sides: false, preview: samples,
            onClose: (st, changed) => { samples().forEach(el => apply(el, {})); document.querySelectorAll('[data-cadres-app]').forEach(appDraw); if (changed && !o.ownUndo) appToast(T('Cadres de l’app changés'), before, appRead()); try { o.after?.(st, changed); } catch (e) { console.error(e); } more.after?.(st, changed); }};
        const hook = ext.cadres?.app?.editHook; if (typeof hook === 'function') { try { o = hook({fam, before, opts: o}) || o; } catch (e) { console.error(e); } }
        return editor(anchor, before[fam] || {}, st => { const t = appRead(); if (isEmpty(st)) delete t[fam]; else t[fam] = st; appWrite(t); appRefresh(); }, o);
    }
    function appMount(host) {
        if (!host || host.querySelector('[data-cadres-app]')) return;
        const box = document.createElement('div'); box.className = 'cadres-app'; box.dataset.cadresApp = '1';
        host.appendChild(box); appDraw(box);
    }
    if (typeof document !== 'undefined' && document.documentElement) {
        document.addEventListener('click', e => {
            const b = e.target.closest?.('[data-cadres-app-edit], [data-cadres-app-reset]'); if (!b) return;
            e.preventDefault();
            if (b.dataset.cadresAppEdit) { appEdit(b.dataset.cadresAppEdit, b); return; }
            const before = appRead(); if (!Object.keys(before).length) return;
            appWrite({}); appRefresh(); document.querySelectorAll('[data-cadres-app]').forEach(appDraw);
            appToast(T('Cadres de l’app remis comme avant'), before, {});
        });
        const mountAll = () => { const h = document.getElementById('my-presets'); if (h && !h.querySelector('[data-cadres-app]')) appMount(h); };
        if (typeof MutationObserver === 'function') { let q = false; new MutationObserver(() => { if (q) return; q = true; queueMicrotask(() => { q = false; mountAll(); }); }).observe(document.documentElement, {childList: true, subtree: true}); }
    }

    // (ext.cadres.on / set : « Un cadre par personne » des listes de recherche, heritage-research-gaps.js ; gardés)
    ext.cadres = Object.assign(ext.cadres || {}, {clean, isEmpty, merge, apply, attrs, inline, shadowCss, shadowPanel, turnShadow: turn, SHADOWS: PRESETS.map(([k, l, v]) => ({k, label: l, sh: v})), APP_SHADOW: APP_SH, label, buttonHtml, editor, colorCss, toAttr, fromAttr, cleanMap, blocks, PALETTE, KEYS, STYLES, DRAWN: DRAWN.map(([k, l, g]) => ({k, label: l, group: g})), DRAWN_GROUPS: DRAWN_GROUPS.map(([k, l]) => ({k, label: l})), drawnSvg, drawnCss, isDrawn, liveColor, pickTrait,
        traits: {KEY: TRAITS_KEY, MAX: TRAIT_MAX, cleanSvg, clean: cleanTrait, cleanList: cleanTraits, read: traitsRead, write: traitsWrite, get: traitOf, css: traitCss, tile: drawnTile, size: svgSize, isPerso}, PRESETS: PRESETS.map(([k, l, v]) => ({k, label: l, sh: J(v)})),
        app: Object.assign(ext.cadres?.app || {}, {KEY: APP_KEY, FAMS, read: appRead, write: appWrite, clean: appClean, apply: appApply, mount: appMount, edit: appEdit, draw: () => document.querySelectorAll('[data-cadres-app]').forEach(appDraw)}), close: () => open?.close()});
    // au lancement (une fois ext.cadres.app en place : applyDesign d'app.js l'appelle, puis à chacun de ses appels)
    if (typeof document !== 'undefined' && Object.keys(appRead()).length) appRefresh();
})();
