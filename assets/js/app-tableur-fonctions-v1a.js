/**
 * 🧾 Tableur — fonctions en plus, ajoutées au moteur commun (window.LCNDA_SHEET, app-tableur-engine.js) :
 *  - LIEN_HYPERTEXTE(adresse; [texte])  (HYPERLINK) : un lien cliquable (https://, mailto:, ou un fichier des médias « media/… ») ;
 *  - SOUNDEX(texte)                       (SOUNDEX)   : le code Soundex (Russell, 4 caractères : « Durand » → D653) ;
 *  - PHONETIQUE(texte)                    (PHONETIC)  : la clé phonétique française de la recherche de l'app (app-recherche-fr.js :
 *                                                       « Mazaud », « Mazeau », « Masaut » → la même clé) — pour regrouper les graphies ;
 *  - PHONETIQUE.PROCHE(texte1; texte2)    (—)         : VRAI si les deux noms se prononcent presque pareil (même règle que la recherche) ;
 *  - IMAGE(source; [texte]; [ajustement]) (IMAGE)     : une image de la médiathèque dans la case (« media/… » ; rien n'est pris sur Internet).
 * Dans Node (essais) : require('./app-tableur-fonctions-v1a.js')(require('./app-tableur-engine.js')).
 */
(function (root, factory) {
    const install = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = install;
    if (typeof window !== 'undefined' && window.LCNDA_SHEET) install(window.LCNDA_SHEET);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (G) {
    'use strict';
    const rfr = () => (G && G.LCNDA_RFR) || (typeof require === 'function' ? (() => { try { return require('./app-recherche-fr.js'); } catch (_) { return null; } })() : null);
    /** un lien : affiché par son texte, l'adresse gardée à côté */
    class SLink { constructor(url, label) { this.url = url; this.label = label; } toString() { return this.label; } }
    /** une image de la médiathèque dans la case */
    class SImage { constructor(src, alt, fit) { this.src = src; this.alt = alt; this.fit = fit; } toString() { return this.alt || ''; } }
    const URL_OK = /^(https?:\/\/[^\s<>"']{1,2000}|mailto:[^\s<>"']{1,300})$/i;
    const mediaSrc = s => { const t = String(s ?? '').trim().replace(/^\.?\//, ''); if (/^media\/[A-Za-z0-9._%\- ]{1,240}$/.test(t) && !/\.\./.test(t)) return t; if (/^[A-Za-z0-9._\- ]{1,240}\.(jpe?g|png|gif|webp|avif|bmp|svg)$/i.test(t) && !/\.\./.test(t)) return 'media/' + t; return ''; };
    function soundex(s) {
        const t = String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
        if (!t) return '';
        const code = c => ('BFPV'.includes(c) ? '1' : 'CGJKQSXZ'.includes(c) ? '2' : 'DT'.includes(c) ? '3' : c === 'L' ? '4' : 'MN'.includes(c) ? '5' : c === 'R' ? '6' : '');
        let out = t[0], last = code(t[0]);
        for (let i = 1; i < t.length && out.length < 4; i++) { const c = t[i], k = code(c); if (k && k !== last) out += k; if (c !== 'H' && c !== 'W') last = k; }
        return (out + '000').slice(0, 4);
    }
    const phonetic = s => { const R = rfr(); const words = String(s ?? '').split(/[\s,;/]+/).filter(Boolean); if (!R) return words.map(w => soundex(w)).join(' '); return words.map(w => R.phon(w)).filter(Boolean).join(' '); };
    return function install(S) {
        if (!S || !S.FN || S.FN.LIEN_HYPERTEXTE) return S;
        const err = (code, info) => new S.SErr(code, info);
        const str = v => (v == null ? '' : S.toStr(v));
        const def = (name, fam, sig, desc, en, f, o = {}) => { S.FN[name] = {name, fam, sig, desc, en, f, ...o}; S.ALIAS[name] = name; S.ALIAS[S.fold(name).toUpperCase()] = name; if (en) S.ALIAS[en] = S.ALIAS[en] || name; (o.alias || []).forEach(x => { S.ALIAS[x] = name; }); };
        def('LIEN_HYPERTEXTE', 'Texte', 'LIEN_HYPERTEXTE(adresse; [texte])', 'Un lien cliquable vers une page (https://…), un courriel (mailto:…) ou un fichier des médias.', 'HYPERLINK', a => {
            const u = str(a[0]).trim(), label = a[1] == null || a[1] === '' ? u : str(a[1]);
            const m = mediaSrc(u); if (m) return new SLink(m, label === u ? m.replace(/^media\//, '') : label);
            if (!URL_OK.test(u)) return err('#VALEUR!', {why: 'l’adresse doit commencer par https://, http://, mailto: ou media/'});
            return new SLink(u, label);
        }, {alias: ['LIEN.HYPERTEXTE']});
        def('SOUNDEX', 'Généalogie', 'SOUNDEX(texte)', 'Le code Soundex d’un nom (une lettre et trois chiffres) : les noms qui sonnent pareil en anglais ont le même code.', 'SOUNDEX', a => soundex(str(a[0])));
        def('PHONETIQUE', 'Généalogie', 'PHONETIQUE(texte)', 'La clé phonétique française d’un nom (celle de la recherche) : « Mazaud », « Mazeau » et « Masaut » ont la même.', 'PHONETIC', a => phonetic(str(a[0])));
        def('PHONETIQUE.PROCHE', 'Généalogie', 'PHONETIQUE.PROCHE(texte1; texte2)', 'VRAI si les deux noms se prononcent (presque) pareil, comme dans la recherche.', '', a => {
            const R = rfr(), x = phonetic(str(a[0])).replace(/ /g, ''), y = phonetic(str(a[1])).replace(/ /g, ''); if (!x || !y) return false; return x === y || (R ? R.phonNear(x, y) : false);
        });
        def('IMAGE', 'Texte', 'IMAGE(source; [texte]; [ajustement])', 'Une image de la médiathèque dans la case (« media/… ») ; ajustement : "contenir", "remplir" ou "étirer".', 'IMAGE', a => {
            const src = mediaSrc(str(a[0])); if (!src) return err('#VALEUR!', {why: 'seulement une image de la médiathèque (media/…), rien d’Internet'});
            const k = S.fold(str(a[2] ?? 'contenir')), fit = /rempl|cover|2/.test(k) ? 'cover' : /etir|stretch|3/.test(k) ? 'fill' : 'contain';
            return new SImage(src, str(a[1] ?? ''), fit);
        });
        Object.assign(S, {SLink, SImage, soundex, phonetic, mediaSrc});
        return S;
    };
});
