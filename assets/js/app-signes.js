/* 🔣 Les signes rares de l'app (＋ ⤓ ⧉ ⛶ 🖧…) sous Linux : une installation sans grande police les montre en carrés vides.
 *  Windows et macOS les dessinent, sauf sept (SEPT, déclarés aussi dans app.css). La police (20 Ko, libre, SIL OFL : assets/fonts/signes-lcnda)
 *  rejoint la famille 'LCNDA signes' d'app.css, prise seulement pour ce que l'ordinateur ne sait pas dessiner.
 *  Fabrication et plage : scripts/police-signes/fabriquer.py. Essai : tests/test-signes-dessines.js. */
(() => {
    'use strict';
    const PLAGE = 'U+20B6, U+2312, U+2315-2317, U+2336, U+2388, U+238B, U+23F5, U+23F7, U+23FB, U+2420, U+2442, U+246A-246B, U+24D8, U+24EA, U+26E8, U+26F6, U+27CB, U+2912-2913, U+2921-2922, U+2933, U+293C, U+293E, U+29C4, U+29C8-29C9, U+29D7, U+2A58, U+2B2D, U+2B51, U+2BC7-2BC8, U+3001, U+3003, U+3010-3011, U+301A-301C, U+3044, U+3064, U+3066, U+3068, U+306B, U+306E, U+307F, U+30A4, U+30AF, U+30B3, U+30B5-30B6, U+30BF, U+30C3-30C4, U+30C6, U+30C8-30C9, U+30E2, U+30E9, U+30EB, U+30F3, U+30FB, U+4E00, U+4E2D, U+4ED5, U+4EE3-4EE4, U+4F0F, U+4FE5, U+508C, U+5168, U+5175, U+5178, U+5199, U+51FA, U+5225, U+5229, U+5352, U+548C, U+56F3, U+56FD, U+571F, U+572D, U+5730, U+58EB, U+5927, U+5C07, U+5E25, U+5E73-5E74, U+5F71, U+6210, U+64AE, U+65B0, U+660E, U+662D, U+6700, U+674F, U+6842, U+695A, U+6A19, U+6B63, U+6B69, U+6CB3, U+6CBB, U+6DE1, U+6E08, U+6F22, U+70AE, U+7389, U+738B, U+7406, U+7528, U+754C, U+76F8, U+771F, U+7832, U+7A7A, U+7C73, U+7D04, U+7DE8, U+8272, U+898F, U+89A7, U+89D2, U+8C61, U+8D77, U+8ECA, U+8ECD, U+91D1, U+9280, U+9662, U+9670, U+96C6, U+9803, U+98DB, U+9999, U+99AC, U+9AD8, U+9F8D, U+A641, U+A643, U+A64B, U+A65E-A65F, U+A755, U+A75B, U+A75D, U+A76B, U+A76D, U+A76F-A770, U+A778, U+A787, U+FE19, U+FF05, U+FF08-FF09, U+FF0B, U+FF0D, U+FF1A, U+FF1D, U+FF1F, U+FF34, U+FF5E, U+1D11E, U+1D13D, U+1F02B, U+1F163, U+1F589, U+1F5A7, U+1F5D0';
    const SEPT = 'U+23FB, U+1D13D, U+1F589, U+1F5A7, U+1F5D0, U+2BC7-2BC8';
    const linux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
    window.LCNDA_SIGNES = {PLAGE, police: "'LCNDA signes'"}; // à la fin de la police d'un canevas ou d'un dessin qui écrit ces signes
    if (typeof FontFace !== 'function' || !document.fonts) return;
    // weight « 100 900 » comme dans app.css : sans lui, un texte en gras (les boutons « ＋ … ») ne prendrait jamais cette police ;
    // et la hauteur de ligne d'une police ordinaire : la sienne, très haute, pousserait le signe vers le bas et grandirait le bouton
    const f = new FontFace('LCNDA signes', "url('assets/fonts/signes-lcnda/signes-rares.woff2') format('woff2')", {unicodeRange: linux ? PLAGE : SEPT, weight: '100 900', ascentOverride: '90%', descentOverride: '21%', lineGapOverride: '3%'});
    // Un signe seul dans son bouton, dessiné avant l'arrivée de sa police, resterait en carré jusqu'à ce que la page change (vu à la première ouverture,
    // réserve vide) : le navigateur garde le carré qu'il a déjà mis en forme. La police est donc demandée tout de suite, avec les emojis récents
    // d'app.css ; puis ce qui est déjà écrit est remis en forme une fois, en changeant un réglage sans effet visible
    Promise.allSettled([f.load(), document.fonts.load("16px 'LCNDA signes'", '🪪')]).then(() => {
        document.fonts.add(f); if (!('adoptedStyleSheets' in document)) return;
        // un instant après : la famille complétée doit d'abord être connue de la page
        setTimeout(() => {
            if (!document.body) return; const s = new CSSStyleSheet(); s.replaceSync('*, ::before, ::after { font-variant-ligatures: no-common-ligatures !important }');
            document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; document.body.getBoundingClientRect();
            document.adoptedStyleSheets = [...document.adoptedStyleSheets].filter(x => x !== s);
        }, 60);
    });
})();
