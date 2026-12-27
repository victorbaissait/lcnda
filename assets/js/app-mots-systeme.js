/* 🗣 La barre de menus, le clic droit et les petites fenêtres dessinées par l'ordinateur parlent la langue de l'app (app de bureau seulement).
 *  electron/mots.js donne leurs textes en français ; la page les traduit avec ses dictionnaires et les renvoie, au démarrage puis à chaque
 *  changement de langue. « contexte|texte » : un mot à plusieurs sens. En français, rien à traduire. Essai : tests/test-menus-langue.js. */
(() => {
    'use strict';
    const pont = window.lcnda;
    if (!pont?.words || !pont.setWords || window.top !== window) return;
    const traduire = async () => {
        try {
            const I = window.LCNDA_I18N, mots = {};
            if (I && I.lang !== 'fr') for (const cle of await pont.words()) {
                const i = cle.indexOf('|'), texte = i > 0 ? cle.slice(i + 1) : cle, t = i > 0 ? I.t(texte, {ctx: cle.slice(0, i)}) : I.translateText(texte);
                if (t && t !== texte) mots[cle] = t;
            }
            pont.setWords(mots, I ? I.lang : 'fr');
        } catch (_) { /* les menus restent en français */ }
    };
    window.addEventListener('lcnda:lang', traduire);
    const debut = () => (window.LCNDA_I18N?.load ? Promise.resolve(window.LCNDA_I18N.lang === 'fr' ? null : window.LCNDA_I18N.load(window.LCNDA_I18N.lang)).catch(() => {}).then(traduire) : traduire());
    if (document.readyState === 'complete') debut(); else window.addEventListener('load', debut, {once: true});
})();
