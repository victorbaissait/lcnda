/* LCNDA — 🌐 Traduction de l'app (window.LCNDA_I18N ; aussi require() dans Node). Mode d'emploi : docs/I18N.md.
 *
 * Le français est la langue de référence : la CLÉ d'un texte est le texte français lui-même.
 *   t('Enregistrer')                       → « Save » en anglais, « Enregistrer » en français (ou si la traduction manque)
 *   t('{n} éléments', {n: 3})              → variables {x} remplacées (un nombre est écrit selon la langue)
 *   t('Fiche', {ctx: 'onglet'})            → clé « onglet|Fiche » quand un même mot se traduit autrement (repli : « Fiche »)
 *   plural(3, 'personne')                  → « 3 personnes » / « 3 people » / « 3 osoby » (Intl.PluralRules, 0 et 1 au singulier en français)
 *   fmtNumber(1234.5), fmtDate(date, opts) → Intl selon la langue (jamais pour les dates généalogiques : elles suivent C4)
 * Fichiers de langue : assets/i18n/<code>.json (en, es, de, it, pt, pl, nl, cs, sv, da, sk, nb, ro, fi, hu, hr, sl, lt, lv, et, is, tr, lb, sq, mt, vi, id, ru, uk, el, bg), fabriqués par scripts/i18n-build.js depuis
 * assets/i18n/src/*.tsv (et assets/i18n/src/nord/*.tsv pour cs, sv, da ; assets/i18n/src/nord2/*.tsv pour sk, nb ;
 * assets/i18n/src/nord3/*.tsv pour ro ; assets/i18n/src/nord4/*.tsv pour fi, hu ;
 * assets/i18n/src/nord5/*.tsv pour hr, sl ; assets/i18n/src/nord6/*.tsv pour lt, lv, et ;
 * assets/i18n/src/nord7/*.tsv pour is ; assets/i18n/src/nord8/*.tsv pour tr ;
 * assets/i18n/src/nord9/*.tsv pour lb ; assets/i18n/src/nord10/*.tsv pour sq, mt ;
 * assets/i18n/src/nord11/*.tsv pour vi, id ; assets/i18n/src/nord12/*.tsv pour ru, uk ;
 * assets/i18n/src/nord13/*.tsv pour el, bg).
 * Valeur = texte, ou formes de pluriel {zero, one, two, few, many, other}.
 *
 * En français, RIEN ne change : t() rend le texte tel quel, plural() est celui d'avant, aucune page n'est retouchée.
 * Dans une autre langue, en plus de t() dans le code, un filet relit la page (textes, title, placeholder, aria-label)
 * et remplace un texte qui est exactement une clé connue (avec ou sans symbole devant : « ＋ Ajouter… », « 🐾 Animaux »).
 * Zones jamais retouchées : [data-i18n-off], champs de saisie, contenteditable, script, style, code.
 * Langue choisie : localStorage « lcnda-langue » (cet ordinateur, pas la base) (+ cookie lcnda_lang pour le serveur : <html lang>, messages d'erreur).
 */
(function (root, factory) {
    const api = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root && typeof root === 'object') root.LCNDA_I18N = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function (root) {
    'use strict';
    const LANGS = Object.freeze([
        {code: 'fr', name: 'Français', flag: '🇫🇷', locale: 'fr-FR'},
        {code: 'en', name: 'English', flag: '🇬🇧', locale: 'en-GB'},
        {code: 'es', name: 'Español', flag: '🇪🇸', locale: 'es-ES'},
        {code: 'de', name: 'Deutsch', flag: '🇩🇪', locale: 'de-DE'},
        {code: 'it', name: 'Italiano', flag: '🇮🇹', locale: 'it-IT'},
        {code: 'pt', name: 'Português', flag: '🇵🇹', locale: 'pt-PT'},
        {code: 'pl', name: 'Polski', flag: '🇵🇱', locale: 'pl-PL'},
        {code: 'nl', name: 'Nederlands', flag: '🇳🇱', locale: 'nl-NL'},
        {code: 'cs', name: 'Čeština', flag: '🇨🇿', locale: 'cs-CZ'},
        {code: 'sv', name: 'Svenska', flag: '🇸🇪', locale: 'sv-SE'},
        {code: 'da', name: 'Dansk', flag: '🇩🇰', locale: 'da-DK'},
        {code: 'sk', name: 'Slovenčina', flag: '🇸🇰', locale: 'sk-SK'},
        {code: 'nb', name: 'Norsk (bokmål)', flag: '🇳🇴', locale: 'nb-NO'},
        {code: 'ro', name: 'Română', flag: '🇷🇴', locale: 'ro-RO'},
        {code: 'fi', name: 'Suomi', flag: '🇫🇮', locale: 'fi-FI'},
        {code: 'hu', name: 'Magyar', flag: '🇭🇺', locale: 'hu-HU'},
        {code: 'hr', name: 'Hrvatski', flag: '🇭🇷', locale: 'hr-HR'},
        {code: 'sl', name: 'Slovenščina', flag: '🇸🇮', locale: 'sl-SI'},
        {code: 'lt', name: 'Lietuvių', flag: '🇱🇹', locale: 'lt-LT'},
        {code: 'lv', name: 'Latviešu', flag: '🇱🇻', locale: 'lv-LV'},
        {code: 'et', name: 'Eesti', flag: '🇪🇪', locale: 'et-EE'},
        {code: 'is', name: 'Íslenska', flag: '🇮🇸', locale: 'is-IS'},
        {code: 'tr', name: 'Türkçe', flag: '🇹🇷', locale: 'tr-TR'},
        // luxembourgeois : beaucoup de navigateurs n’ont pas ses dates et ses nombres (Intl) → repli sur l’allemand du Luxembourg, puis le français du Luxembourg
        {code: 'lb', name: 'Lëtzebuergesch', flag: '🇱🇺', locale: 'lb-LU', intlFallback: ['de-LU', 'fr-LU']},
        // albanais et maltais : même repli si le navigateur n’a pas leurs dates et leurs nombres (sq → anglais ; mt → anglais de Malte, puis anglais)
        {code: 'sq', name: 'Shqip', flag: '🇦🇱', locale: 'sq-AL', intlFallback: ['en']},
        {code: 'mt', name: 'Malti', flag: '🇲🇹', locale: 'mt-MT', intlFallback: ['en-MT', 'en']},
        // vietnamien et indonésien : presque tous les navigateurs ont leurs dates et leurs nombres ; sinon, l’anglais
        // (attention : « id » est aussi le nom de beaucoup de propriétés dans le code : un code de langue ne sert jamais de nom de propriété d’un objet de données)
        {code: 'vi', name: 'Tiếng Việt', flag: '🇻🇳', locale: 'vi-VN', intlFallback: ['en']},
        {code: 'id', name: 'Bahasa Indonesia', flag: '🇮🇩', locale: 'id-ID', intlFallback: ['en']},
        // russe et ukrainien : écrits en cyrillique ; presque tous les navigateurs ont leurs dates et leurs nombres ; sinon, l’anglais
        // (« uk » est l’ukrainien, pas le Royaume-Uni : l’anglais britannique reste « en »)
        {code: 'ru', name: 'Русский', flag: '🇷🇺', locale: 'ru-RU', intlFallback: ['en']},
        {code: 'uk', name: 'Українська', flag: '🇺🇦', locale: 'uk-UA', intlFallback: ['en']},
        // grec (alphabet grec) et bulgare (cyrillique) : deux formes de pluriel, one (1) | other, comme l’anglais ; sinon, l’anglais
        {code: 'el', name: 'Ελληνικά', flag: '🇬🇷', locale: 'el-GR', intlFallback: ['en']},
        {code: 'bg', name: 'Български', flag: '🇧🇬', locale: 'bg-BG', intlFallback: ['en']},
    ]);
    const CODES = LANGS.map(l => l.code);
    const KEY = 'lcnda-langue', COOKIE = 'lcnda_lang', BANNER_KEY = 'lcnda-i18n-banner-closed';
    const VERSION = 301; // monter avec ?v= de assets/i18n/*.json dans index.php
    const hasDom = typeof document !== 'undefined' && typeof window !== 'undefined';
    const isCode = c => CODES.includes(String(c || ''));

    let lang = 'fr', dict = Object.create(null), patterns = [], patternCache = new Map();
    const data = Object.create(null); // code → dictionnaire chargé

    /* ═════ Lire la langue ═════ */
    function storedLang() {
        if (!hasDom) return 'fr';
        try {
            const v = localStorage.getItem(KEY);
            if (isCode(v)) return v;
            // 🌐 tout premier lancement : la langue de l'ordinateur, devinée par le serveur (lib/i18n.php, i18n_detect_lang), gardée comme un choix
            const g = window.LCNDA_I18N_FIRST;
            if (isCode(g) && g !== 'fr') { localStorage.setItem(KEY, g); return g; }
            return 'fr';
        } catch (_) {} // le cookie seulement sans localStorage
        try { const m = document.cookie.match(/(?:^|;\s*)lcnda_lang=([a-z]{2})/); if (m && isCode(m[1])) return m[1]; } catch (_) {}
        return 'fr';
    }
    const info = c => LANGS.find(l => l.code === c) || LANGS[0];
    /** la locale donnée à Intl (dates, nombres, pluriels) : celle de la langue, sinon son repli si le navigateur ne la connaît pas (lb-LU → de-LU → fr-LU) */
    const intlCache = new Map();
    function intlLocale(code) {
        const l = info(code);
        if (!l.intlFallback) return l.locale;
        if (!intlCache.has(code)) {
            let pick = l.locale;
            try {
                const ok = x => Intl.DateTimeFormat.supportedLocalesOf([x]).length > 0 && Intl.NumberFormat.supportedLocalesOf([x]).length > 0;
                if (!ok(l.locale)) pick = l.intlFallback.find(ok) || l.intlFallback[0];
            } catch (_) { pick = l.intlFallback[0]; }
            intlCache.set(code, pick);
        }
        return intlCache.get(code);
    }
    const locale = () => intlLocale(lang);

    /* ═════ Charger un dictionnaire ═════ */
    function compile(d) {
        dict = d || Object.create(null);
        patterns = []; patternCache = new Map();
        Object.keys(dict).forEach(k => {
            if (k === '_meta' || !/\{[a-z_][a-z0-9_]*\}/i.test(k) || typeof dict[k] !== 'string') return;
            const raw = k.replace(/^[a-z0-9-]+\|/, '');
            const names = [];
            const parts = raw.split(/(\{[a-z_][a-z0-9_]*\})/i);
            let lit = '';
            const re = parts.map(p => {
                const m = p.match(/^\{([a-z_][a-z0-9_]*)\}$/i);
                if (m) { names.push(m[1]); return /^(n|count|nb|total|i|max|min)$/i.test(m[1]) ? '([\\d\\s  .,]+)' : '(.+?)'; }
                if (p.length > lit.length) lit = p;
                return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            }).join('');
            if (lit.trim().length < 2) return; // « {n} » tout seul : trop large
            // deux mots libres (ou plus) autour d'un petit mot (« {a} de {b} », « {what} le {date} ») : trop large pour le filet,
            // il déformerait d'autres phrases ; ces textes-là passent par t() dans le code
            const letters = parts.filter(p => !/^\{[a-z_][a-z0-9_]*\}$/i.test(p)).join('').replace(/[^\p{L}]/gu, '').length;
            const wide = names.filter(n => !/^(n|count|nb|total|i|max|min)$/i.test(n)).length;
            if (wide >= 2 && letters < 6) return;
            const quoted = names.filter(n => new RegExp(`[«“"„‘][\\s\\u00a0\\u202f]*\\{${n}\\}`, 'u').test(raw)); // « {name} » : ce qui est entre guillemets est toujours un nom, un titre, un texte tapé
            patterns.push({re: new RegExp(`^${re}$`, 'u'), names, lit, quoted, open: /^\{/.test(raw) && !raw.includes(' : '), out: dict[k]});
        });
    }
    function load(code) {
        if (!isCode(code) || code === 'fr') return Object.create(null);
        if (data[code]) return data[code];
        const pre = root && root.LCNDA_I18N_DATA;
        if (pre && pre._meta && pre._meta.lang === code) { data[code] = pre; return pre; }
        if (typeof require === 'function' && !hasDom) {
            try { data[code] = require(`../i18n/${code}.json`); return data[code]; } catch (_) { return Object.create(null); }
        }
        if (hasDom && typeof XMLHttpRequest !== 'undefined') {
            // le cookie manquait (premier lancement, autre onglet) : lecture tout de suite, pour que le premier dessin soit traduit
            try { const x = new XMLHttpRequest(); x.open('GET', `assets/i18n/${code}.json?v=${VERSION}`, false); x.send(null); if (x.status === 200) { data[code] = JSON.parse(x.responseText); return data[code]; } } catch (_) {}
        }
        return Object.create(null);
    }
    /** pour Node et les tests : donner un dictionnaire sans le lire */
    function provide(code, d) { if (isCode(code) && code !== 'fr') data[code] = d; if (code === lang) compile(data[code]); }

    /* ═════ t() ═════ */
    const pluralRules = new Map();
    /** maltais (CLDR 42 et plus) : one (1) | two (2) | few (0, 3–10, 103–110…) | many (11–19, 111–119…) | other (le reste, et
     *  les nombres à virgule) — la même règle que lib/i18n.php (i18n_plural_cat), pour un navigateur qui ne la connaît pas encore ;
     *  vietnamien et indonésien : une seule forme (other), quel que soit le nombre (« 1 người », « 5 người ») ;
     *  russe et ukrainien : one (1, 21, 31… sauf 11) | few (2–4, 22–24… sauf 12–14) | many (0, 5–20, 25–30…) | other (les
     *  nombres à virgule ; dans le dictionnaire = la forme few : « 1,5 человека ») */
    const slavic = n => { if (Math.floor(n) !== n) return 'other'; const m10 = n % 10, m100 = n % 100; return (m10 === 1 && m100 !== 11) ? 'one' : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) ? 'few' : 'many'; };
    const OWN_RULES = {
        vi: () => 'other',
        id: () => 'other',
        ru: n => slavic(n),
        uk: n => slavic(n),
        mt: n => { if (Math.floor(n) !== n) return 'other'; if (n === 1) return 'one'; if (n === 2) return 'two'; const m = n % 100; return (n === 0 || (m >= 3 && m <= 10)) ? 'few' : (m >= 11 && m <= 19) ? 'many' : 'other'; },
    };
    const OWN_NEEDS = {mt: ['one', 'two', 'few', 'many', 'other'], ru: ['one', 'few', 'many', 'other'], uk: ['one', 'few', 'many', 'other']};
    function category(n, code = lang) {
        if (!pluralRules.has(code)) {
            let r = null;
            try {
                const own = info(code).locale; // les pluriels de la langue elle-même, même si ses dates prennent un repli
                r = new Intl.PluralRules(Intl.PluralRules.supportedLocalesOf([own]).length ? own : intlLocale(code));
                const need = OWN_NEEDS[code], got = r.resolvedOptions().pluralCategories || [];
                if (need && need.some(c => !got.includes(c))) r = null; // règle trop ancienne (maltais sans « two ») → OWN_RULES
            } catch (_) { r = null; }
            pluralRules.set(code, r);
        }
        const r = pluralRules.get(code), x = Math.abs(Number(n) || 0);
        if (!r) return OWN_RULES[code] ? OWN_RULES[code](x) : (x === 1 ? 'one' : 'other');
        return r.select(x);
    }
    // ⏱ un seul Intl.NumberFormat par langue (toLocaleString en crée un à chaque nombre : ≈ 0,3 s à l'ouverture, pour les {n} des textes)
    const NF = new Map();
    const nfOf = loc => { let f = NF.get(loc); if (!f) { f = new Intl.NumberFormat(loc); NF.set(loc, f); } return f; };
    function frNumber(v) { try { return nfOf('fr-FR').format(v); } catch (_) { return v.toLocaleString('fr-FR'); } }
    function fmtNumber(n, opts) { const v = Number(n); if (!Number.isFinite(v)) return String(n); try { return opts === undefined ? nfOf(locale()).format(v) : v.toLocaleString(locale(), opts); } catch (_) { return String(v); } }
    function fmtDate(d, opts = {day: 'numeric', month: 'short', year: 'numeric'}) {
        const x = d instanceof Date ? d : new Date(d); if (isNaN(x)) return '';
        try { return x.toLocaleDateString(locale(), opts); } catch (_) { return x.toISOString().slice(0, 10); }
    }
    function fmtTime(d) { const x = d instanceof Date ? d : new Date(d); if (isNaN(x)) return ''; try { return x.toLocaleTimeString(locale(), {hour: '2-digit', minute: '2-digit'}); } catch (_) { return ''; } }
    /* 📅 une année n'est pas une quantité : « 1840 », jamais « 1 840 » (ni « 1,840 » en anglais), même passée comme un nombre.
       {y}, {year}… sont reconnus par leur nom ; {a}, {from}… par leur place dans la phrase française (« en {a} », « de {a} à {b} »,
       « ({from}–{to}) »), sauf s'il suit ce qu'on compte (« de {a} à {b} km », « {y} ans »). */
    const SP = '[\\s\\u00a0\\u202f]', Y_NAME = /^(y|yr|year|an|annee)\d?$/i, Y_UNIT = new RegExp(`^${SP}?(?:ans?|années?|mois|jours?|semaines?|heures?|siècles?|km²?|m²?|cm|mm|px|%|°|€)(?!\\p{L})`, 'u'),
        Y_ONE = new RegExp(`(?:^|[^\\p{L}])(?:en|depuis|vers|avant|après|dès|jusqu[’'](?:en|à)|années?|an|recensement(?: de)?)${SP}$`, 'iu'),
        Y_END = new RegExp(`^(?:${SP}?[–—\\-→.,;:!?)»”…/·(]|${SP}(?:à|et|ou|au|puis|dans|chez|sur)(?!\\p{L})|$)`, 'u'),
        Y_PAIR = new RegExp(`(?:(?:^|[^\\p{L}])(?:de|du|entre)${SP}\\{(\\w+)\\}${SP}(?:à|au|et)${SP}\\{(\\w+)\\}|\\{(\\w+)\\}${SP}?[–—\\-→]${SP}?\\{(\\w+)\\})`, 'giu');
    const ySlots = new Map(); // texte → [[variable, son autre bout éventuel]…]
    function yearVars(text) {
        let L = ySlots.get(text); if (L) return L; L = []; let m; const one = /\{(\w+)\}/g;
        while ((m = one.exec(text))) { const after = text.slice(m.index + m[0].length); if (Y_NAME.test(m[1]) ? !Y_UNIT.test(after) : Y_ONE.test(text.slice(0, m.index)) && Y_END.test(after)) L.push([m[1]]); }
        Y_PAIR.lastIndex = 0; while ((m = Y_PAIR.exec(text))) { const a = m[1] || m[3], b = m[2] || m[4]; if (Y_END.test(text.slice(m.index + m[0].length))) L.push([a, b], [b, a]); }
        ySlots.set(text, L); return L;
    }
    const isYear = v => typeof v === 'number' && v % 1 === 0 && v >= 1000 && v <= 2100;
    function asYears(text, vars) {
        if (!vars || typeof text !== 'string' || text.indexOf('{') < 0) return vars;
        let any = false; for (const k in vars) if (isYear(vars[k])) { any = true; break; } // presque toujours : rien à faire
        if (!any) return vars; let out = null;
        for (const [a, b] of yearVars(text)) if (isYear(vars[a]) && !(b && typeof vars[b] === 'number' && !isYear(vars[b]))) (out = out || {...vars})[a] = String(vars[a]);
        return out || vars;
    }
    function interpolate(s, vars) {
        if (!vars || typeof s !== 'string' || s.indexOf('{') < 0) return s;
        return s.replace(/\{([a-z_][a-z0-9_]*)\}/gi, (m, k) => {
            if (!Object.prototype.hasOwnProperty.call(vars, k) || k === 'ctx') return m;
            const v = vars[k];
            return typeof v === 'number' ? (lang === 'fr' ? frNumber(v) : fmtNumber(v)) : String(v ?? '');
        });
    }
    function pick(v, vars) {
        if (v == null) return null;
        if (typeof v === 'string') return v;
        if (typeof v === 'object') { if (v.word != null && !(vars && vars.n != null)) return v.word; /* le mot seul, quand il se dit autrement que compté */ const n = vars && vars.n != null ? Number(vars.n) : 1; return v[category(n)] || v.other || v.one || null; }
        return null;
    }
    /* des noms faits de deux morceaux (« Armoire Louis XV » = « Armoire » + « Louis XV ») : chaque morceau traduit, joints par « · »
       (compose({'Armoire Louis XV': ['Armoire', 'Louis XV']}) ; le plan de maison s'en sert pour ses meubles de style) */
    const composed = Object.create(null);
    function compose(map) { Object.entries(map || {}).forEach(([k, v]) => { if (Array.isArray(v) && v.length === 2) composed[k] = v; }); }
    function lookup(text, ctx) {
        if (lang === 'fr') return null;
        if (ctx) { const v = dict[`${ctx}|${text}`]; if (v != null) return v; }
        const v = dict[text];
        if (v != null) return v;
        const c = composed[text]; if (!c) return null;
        const a = dict[c[0]], b = dict[c[1]];
        return a == null && b == null ? null : `${pick(a) ?? c[0]} · ${pick(b) ?? c[1]}`;
    }
    /* 🇫🇷 L'accord en français : « {n} personnes » avec n = 1 → « 1 personne » (et les mots accordés qui suivent : « 1 personne
     * vivante », « 1 personne est… »). Seulement pour un nom connu juste après un nombre {x} ; un texte déjà écrit au singulier ne
     * bouge pas. Même règle côté serveur : lib/i18n.php (i18n_fr_agree). */
    const FR_SING = Object.freeze(Object.fromEntries(('personnes:personne enfants:enfant ancêtres:ancêtre fiches:fiche générations:génération vivants:vivant vivantes:vivante '
        + 'descendants:descendant descendantes:descendante cousins:cousin cousines:cousine frères:frère sœurs:sœur petits-enfants:petit-enfant conjoints:conjoint '
        + 'mariages:mariage sources:source photos:photo événements:événement individus:individu membres:membre invités:invité invitées:invitée familles:famille '
        + 'médias:média documents:document actes:acte éléments:élément résultats:résultat notes:note lieux:lieu dates:date années:année jours:jour heures:heure '
        + 'semaines:semaine ans:an liens:lien lignes:ligne pages:page fichiers:fichier dossiers:dossier listes:liste étiquettes:étiquette albums:album vidéos:vidéo '
        + 'images:image cartes:carte questions:question réponses:réponse erreurs:erreur alertes:alerte doublons:doublon couples:couple foyers:foyer branches:branche '
        + 'noms:nom prénoms:prénom métiers:métier villes:ville communes:commune parents:parent oncles:oncle tantes:tante neveux:neveu nièces:nièce filleuls:filleul '
        + 'parrains:parrain marraines:marraine témoins:témoin hommes:homme femmes:femme garçons:garçon filles:fille objets:objet souvenirs:souvenir '
        + 'recensements:recensement rappels:rappel pistes:piste enquêtes:enquête hypothèses:hypothèse preuves:preuve segments:segment correspondances:correspondance '
        + 'étapes:étape voyages:voyage mots:mot lettres:lettre colonnes:colonne modèles:modèle versions:version sauvegardes:sauvegarde modifications:modification '
        + 'ajouts:ajout tâches:tâche personnages:personnage animaux:animal générations:génération').split(' ').map(x => x.split(':'))));
    const FR_AGREE = Object.freeze(Object.fromEntries(('vivantes:vivante vivants:vivant confidentielles:confidentielle confidentiels:confidentiel trouvées:trouvée '
        + 'trouvés:trouvé datées:datée datés:daté placées:placée placés:placé connues:connue connus:connu anciennes:ancienne anciens:ancien possibles:possible '
        + 'reliées:reliée reliés:relié relevées:relevée relevés:relevé retrouvées:retrouvée retrouvés:retrouvé introuvables:introuvable regroupées:regroupée '
        + 'regroupés:regroupé proches:proche fusionnées:fusionnée fusionnés:fusionné sourcées:sourcée sourcés:sourcé ajoutées:ajoutée ajoutés:ajouté envoyées:envoyée '
        + 'envoyés:envoyé retirées:retirée retirés:retiré cachées:cachée cachés:caché masquées:masquée masqués:masqué choisies:choisie choisis:choisi '
        + 'sélectionnées:sélectionnée sélectionnés:sélectionné supprimées:supprimée supprimés:supprimé créées:créée créés:créé modifiées:modifiée modifiés:modifié '
        + 'liées:liée liés:lié importées:importée importés:importé manquantes:manquante manquants:manquant inconnues:inconnue inconnus:inconnu nées:née nés:né '
        + 'mariées:mariée mariés:marié décédées:décédée décédés:décédé différentes:différente différents:différent uniques:unique nouvelles:nouvelle nouveaux:nouveau '
        + 'enregistrées:enregistrée enregistrés:enregistré vérifiées:vérifiée vérifiés:vérifié rangées:rangée rangés:rangé tirées:tirée tirés:tiré vues:vue vus:vu '
        + 'restantes:restante restants:restant cochées:cochée cochés:coché seules:seule seuls:seul sont:est ont:a n’ont:n’a n\'ont:n\'a portent:porte manquent:manque attendent:attend '
        + 'ou:ou et:et').split(' ').map(x => x.split(':'))));
    const FR_NO_COMMA = new Set(['sont', 'ont', 'n’ont', "n'ont", 'portent', 'manquent', 'attendent', 'ou', 'et']);
    const FR_NUM = v => (typeof v === 'number' ? v : Number(String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')));
    function frAgree(s, vars) {
        if (!vars || typeof s !== 'string' || s.indexOf('{') < 0) return s;
        return s.replace(/\{([a-z_][a-z0-9_]*)\}([ \u00a0\u202f])([\p{L}’'-]+)((?:,?[ \u00a0][\p{L}’'-]+){0,4})/giu, (m, k, sp, noun, rest) => {
            const one = FR_SING[noun]; if (!one || !Object.prototype.hasOwnProperty.call(vars, k)) return m;
            const n = FR_NUM(vars[k]); if (!Number.isFinite(n) || Math.abs(n) < 1 || Math.abs(n) >= 2) return m; // 1 seulement (« 0 fiches » reste comme l’app l’écrit)
            let stop = false;
            const after = rest.replace(/(,?[ \u00a0])([\p{L}’'-]+)/gu, (w, sp2, word) => { if (stop) return w; const a = FR_AGREE[word]; if (a == null || (sp2[0] === ',' && FR_NO_COMMA.has(word))) { stop = true; return w; } return sp2 + a; }); // après une virgule : un adjectif ou un participe seulement (« 1 fiche seule, reliée à personne »)
            return `{${k}}${sp}${one}${after}`;
        });
    }
    const memo = new Map(); // ce que le filet a déjà lu → sa traduction
    /* Un texte déjà traduit ne se retraduit pas : « Prénom » donne « Nombre » en espagnol, et « Nombre » est aussi un mot
       français (→ « Cantidad »). t() et plural() gardent ce qu'ils ont écrit ; le filet laisse ces textes tels quels.
       Textes fixes : gardés tous (pas plus que le dictionnaire) ; textes avec un nombre ou un nom : les derniers seulement. */
    let madeFixed = new Set(), madeNow = new Set(), madeBefore = new Set();
    const isMade = s => madeFixed.has(s) || madeNow.has(s) || madeBefore.has(s);
    function made(out, fixed) {
        if (madeFixed.has(out) || madeNow.has(out)) return out;
        if (fixed) madeFixed.add(out);
        else { if (madeNow.size >= 6000) { madeBefore = madeNow; madeNow = new Set(); } madeNow.add(out); }
        if (memo.size && (dict[out] != null || memo.get(out) != null)) memo.clear(); // le filet l'avait peut-être déjà lu comme un mot français
        return out;
    }
    /** t('texte français', {vars, ctx}) : le texte dans la langue choisie, sinon le français */
    function t(text, vars) {
        const s = String(text ?? ''); vars = asYears(s, vars);
        if (lang === 'fr') return interpolate(frAgree(s, vars), vars);
        const v = pick(lookup(s, vars && vars.ctx), vars);
        if (v == null) return interpolate(frAgree(s, vars), vars);
        const out = interpolate(v, vars);
        return made(out, out === v);
    }
    /** a-t-on une traduction ? (pour les outils et les tests) */
    const has = (text, ctx) => lang === 'fr' || lookup(String(text ?? ''), ctx) != null;
    /** plural(n, 'personne', 'personnes') : le nombre écrit selon la langue + le mot accordé */
    function frPlural(n, one, many = '') { const v = Number(n) || 0; return `${v.toLocaleString('fr-FR')} ${Math.abs(v) < 2 ? one : (many || (/[sxz]$/.test(one) ? one : `${one}s`))}`; }
    function plural(n, one, many = '') {
        if (lang === 'fr') return frPlural(n, one, many);
        const v = Number(n) || 0, cat = category(v);
        const forms = lookup(one);
        if (forms == null && !(many && lookup(many) != null)) return `${fmtNumber(v)} ${Math.abs(v) < 2 ? one : (many || (/[sxz]$/.test(one) ? one : `${one}s`))}`; // mot pas encore traduit : l'accord français
        const word = (() => {
            if (forms && typeof forms === 'object') return forms[cat] || forms.other || forms.one;
            if (cat === 'one') return typeof forms === 'string' ? forms : one;
            const m = many ? lookup(many) : null;
            if (typeof m === 'string') return m;
            return typeof forms === 'string' ? forms : (many || one);
        })();
        return made(`${fmtNumber(v)} ${word}`, false);
    }

    /* ═════ Le filet : relire la page ═════ */
    const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u;
    const TRAIL = /[\s…:▾▸→↗]+$/u;
    const FREE = /^(name|nom|q|who|file|err|n|count|nb|total|h|day|date|year|num)$/i; // variables qui restent telles quelles
    /* Une variable « libre » ou avec un nombre ne doit pas avaler une phrase française sans traduction : « Le {date} » prenait
       « Le fichier désigne plutôt… » (→ « On fichier désigne plutôt… »). Un nom, un titre court, une date, un nombre et son unité : oui. */
    const PARTICLES = new Set('de du des d la le les l et à au aux en sur sous lès lez von van der den ten ter di da do dos das del della y al ben bin ibn dit dite alias'.split(' '));
    const UNITS = new Set(('janvier février mars avril mai juin juillet août septembre octobre novembre décembre lundi mardi mercredi jeudi vendredi samedi dimanche vendémiaire brumaire '
        + 'frimaire nivôse pluviôse ventôse germinal floréal prairial messidor thermidor fructidor er ère e h min s km m cm mm kg g ko mo go px n v x').split(' '));
    const DATES = new Set('le du au de à et ou an vers avant après entre environ ca'.split(' '));
    const PHRASE = /(^|[^\p{L}])(qui|que|quand|dont|où|est|sont|était|étaient|a|ont|avait|avaient|ne|pas|se|ce|cet|cette|ces|dans|par|pour|avec|sans|plus|il|elle|ils|elles|on|tu|je|nous|vous|son|sa|ses|ton|ta|tes|mon|ma|mes|leur|leurs|si|comme|mais|donc|un|une|été|être|(n|s|qu|c|j|t)[’']\p{Ll}+)(?=$|[^\p{L}’'])/u; // un de ces petits mots : c'est une phrase, pas un nom
    function prose(v, small) {
        const low = (v.match(/\p{L}[\p{L}’'-]*/gu) || []).filter(w => /^\p{Ll}/u.test(w) && !/^[dl][’']\p{Lu}/u.test(w) && !UNITS.has(w) && !(small && small.has(w)));
        return low.length > 1 || PHRASE.test(v) || (low.length === 1 && (!/^[^\p{L}]*\p{Lu}/u.test(v) || /[;:!?…](\s|$)|\.\s+\p{L}/u.test(v)));
    }
    function matchPattern(s) {
        if (!patterns.length || s.length > 160) return null;
        if (patternCache.has(s)) return patternCache.get(s);
        let out = null;
        for (const p of patterns) {
            if (s.indexOf(p.lit) < 0) continue;
            const m = s.match(p.re); if (!m) continue;
            const vars = {}; p.names.forEach((k, i) => { vars[k] = m[i + 1]; });
            if (p.open && m[1].includes(' : ')) continue; // « Style : Barre de côté » n'est pas « {km} de côté » : l'étiquette et sa valeur se traduisent à part (translateText)
            // la partie variable est traduite elle aussi (« Ajouter {x} » → « Add Key figures ») ; si elle ne l'est pas, le
            // modèle n'est pas pris (pas de phrase à moitié traduite), sauf pour une variable libre : un nom, un nombre, un texte tapé
            let miss = false;
            const val = k => {
                const v = vars[k], num = /\d/.test(v);
                if (!/\p{L}/u.test(v) || v === s || isMade(v) || k === 'err') return v;
                if (p.quoted.includes(k)) return FREE.test(k) || num ? v : translateText(v) ?? v; // « {x} » : traduit si l'app connaît le mot, sinon tel quel
                const date = /^(h|day|date|year|num)$/i.test(k);
                if (FREE.test(k) && (num || !date)) { if (prose(v, date ? DATES : PARTICLES) && !/^\S+\.\w{2,5}$/.test(v)) miss = true; return v; } // « Jean de La Fontaine », « 12 mars 1850 »
                if (num && !prose(v, null)) return v; // « Jean MAZAUD (1820–1890) », « 12 km »
                const tv = translateText(v); if (tv == null && !known(v)) miss = true; return tv ?? v;
            };
            const res = p.out.replace(/\{([a-z_][a-z0-9_]*)\}/gi, (x, k) => (k in vars ? val(k) : x));
            if (miss) continue;
            out = res;
            break;
        }
        if (patternCache.size > 4000) patternCache.clear();
        patternCache.set(s, out);
        return out;
    }
    /** le texte est-il une clé connue (même si sa traduction est identique : « Sources », « Notes ») ? */
    function known(v) { const f = String(v).trim().replace(/\s+/g, ' '), lead = (f.match(LEAD) || [''])[0], rest = f.slice(lead.length), core = rest.replace(TRAIL, ''); return dict[f] != null || dict[rest] != null || dict[core] != null; }
    /** traduire un texte entier tel qu'il est écrit dans la page (null = rien à changer) */
    function translateText(raw) {
        if (lang === 'fr' || !raw || isMade(raw)) return null;
        if (memo.has(raw)) return memo.get(raw);
        let res = null;
        const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/), body = m[2];
        if (body && /\p{L}/u.test(body) && body.length < 400) {
            const flat = body.replace(/\s+/g, ' ');
            const lead = (flat.match(LEAD) || [''])[0], rest = flat.slice(lead.length);
            const trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length);
            const done = isMade(flat) || (core && core !== flat && (isMade(core) || isMade(rest) || isMade(lead + core))); // « Nombre : » = T('Prénom') + « : »
            let v = done && (isMade(flat) || (dict[core] != null && pick(dict[core]) !== core)) ? null : pick(dict[flat]);
            if (v == null && !done) {
                if (core && core !== flat) {
                    if (lead && dict[rest] != null) v = lead + pick(dict[rest]);
                    else if (trail && dict[lead + core] != null) v = pick(dict[lead + core]) + trail;
                    else if (dict[core] != null) v = lead + pick(dict[core]) + trail;
                }
                if (v == null) v = matchPattern(flat);
                if (v == null && core && core !== flat) { const c2 = matchPattern(core); if (c2 != null) v = lead + c2 + trail; }
                // « Listes · Personnes et familles », « 43 personnes · 1 animal » : chaque morceau à part (un nom reste tel quel)
                if (v == null && flat.indexOf(' · ') > 0) { let any = false; const parts = flat.split(' · ').map(x => { const tx = translateText(x); if (tx != null) any = true; return tx ?? x; }); if (any) v = parts.join(' · '); }
                // « Taille des entrées : Normale », « Aide : … » : l'étiquette et sa valeur, traduites toutes les deux (jamais une moitié) ; « Notices d’autorité (7) »
                let i; if (v == null && (i = flat.indexOf(' : ')) > 0) { const a = flat.slice(0, i), b = flat.slice(i + 3), ta = translateText(a), tb = ta == null && !isMade(a) ? null : translateText(b); if ((ta != null || isMade(a)) && (tb != null || isMade(b) || /^#[0-9a-f]{3,8}$/i.test(b) || !prose(b, null))) v = `${ta ?? a}: ${tb ?? b}`; }
                if (v == null && (i = flat.search(/ (\([\d\s\u00a0\u202f.,/–-]+\)|#[0-9a-f]{6})$/iu)) > 0) { const ta = translateText(flat.slice(0, i)); if (ta != null) v = ta + flat.slice(i); } // « Blanc #FFFFFF »
            }
            if (v != null && v !== flat) res = m[1] + v + m[3];
        }
        if (memo.size > 8000) memo.clear();
        memo.set(raw, res);
        return res;
    }
    const ATTRS = ['title', 'placeholder', 'aria-label', 'alt', 'data-tip'];
    const SKIP = 'script,style,textarea,code,pre,[data-i18n-off],[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]';
    const textState = new WeakMap(); // nœud texte → {src, out}
    const attrState = new WeakMap(); // élément → {attr: {src, out}}
    const skipped = el => !el || (el.closest && el.closest(SKIP));
    function doText(node) {
        const st = textState.get(node), cur = node.nodeValue;
        if (st && cur === st.out) return;
        const src = cur, out = translateText(src);
        if (out == null) { if (st) textState.delete(node); return; }
        textState.set(node, {src, out});
        node.nodeValue = out;
    }
    function doAttrs(el) {
        if (!el.getAttribute) return;
        let st = attrState.get(el);
        for (const a of ATTRS) {
            const cur = el.getAttribute(a); if (cur == null) continue;
            const prev = st && st[a];
            if (prev && prev.out === cur) continue;
            const out = translateText(cur); if (out == null) continue;
            if (!st) { st = {}; attrState.set(el, st); }
            st[a] = {src: cur, out};
            el.setAttribute(a, out);
        }
        if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type) && el.value && !(st && st.value && st.value.out === el.value)) {
            const src = el.value, out = translateText(src);
            if (out != null) { if (!st) { st = {}; attrState.set(el, st); } st.value = {src, out}; el.value = out; }
        }
    }
    function walk(rootNode) {
        if (!rootNode || lang === 'fr') return;
        if (rootNode.nodeType === 3) { if (!skipped(rootNode.parentElement)) doText(rootNode); return; }
        if (rootNode.nodeType !== 1 && rootNode.nodeType !== 9 && rootNode.nodeType !== 11) return;
        if (rootNode.nodeType === 1 && skipped(rootNode)) return;
        if (rootNode.nodeType === 1) doAttrs(rootNode);
        const doc = rootNode.ownerDocument || rootNode;
        const tw = doc.createTreeWalker(rootNode, 5 /* éléments + textes */, {acceptNode: n => (n.nodeType === 1 && n.matches(SKIP) ? 2 /* REJECT */ : 1)});
        let n;
        while ((n = tw.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
    }
    /** remettre le texte d'origine (français) partout où le filet est passé */
    function revert(rootNode = hasDom ? document.body : null) {
        if (!rootNode) return;
        const doc = rootNode.ownerDocument || rootNode;
        const tw = doc.createTreeWalker(rootNode, 5);
        let n = rootNode;
        do {
            if (n.nodeType === 3) { const st = textState.get(n); if (st && n.nodeValue === st.out) n.nodeValue = st.src; textState.delete(n); }
            else if (n.nodeType === 1) { const st = attrState.get(n); if (st) { Object.entries(st).forEach(([a, v]) => { if (a === 'value') { if (n.value === v.out) n.value = v.src; } else if (n.getAttribute(a) === v.out) n.setAttribute(a, v.src); }); attrState.delete(n); } }
        } while ((n = tw.nextNode()));
    }
    let observer = null;
    function observe() {
        if (!hasDom || observer || lang === 'fr' || typeof MutationObserver === 'undefined') return;
        observer = new MutationObserver(list => {
            for (const m of list) {
                if (m.type === 'childList') m.addedNodes.forEach(walk);
                else if (m.type === 'characterData') { if (!skipped(m.target.parentElement)) doText(m.target); }
                else if (m.type === 'attributes' && !skipped(m.target)) doAttrs(m.target);
            }
        });
        // immédiat (app-observateurs.js) : un texte ajouté est traduit avant la tâche suivante, comme avant
        observer.observe(document.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS, lcndaImmediate: true});
    }
    function unobserve() { if (observer) { observer.disconnect(); observer = null; } }

    /* ═════ Choisir la langue ═════ */
    function applyHtml() {
        if (!hasDom) return;
        document.documentElement.lang = lang;
        if (lang === 'fr') document.documentElement.removeAttribute('data-lang'); else document.documentElement.dataset.lang = lang; // en français : aucun attribut de plus
        try { document.cookie = `${COOKIE}=${lang}; path=/; max-age=31536000; SameSite=Lax`; } catch (_) {}
    }
    function use(code) {
        lang = isCode(code) ? code : 'fr';
        memo.clear(); madeFixed = new Set(); madeNow = new Set(); madeBefore = new Set();
        compile(lang === 'fr' ? null : load(lang));
    }
    /** setLang('en') : garde le choix, retraduit la page ; l'app redessine l'écran (évènement « lcnda:lang ») */
    function setLang(code, {persist = true, silent = false} = {}) {
        const next = isCode(code) ? code : 'fr', before = lang;
        if (persist && hasDom) { try { if (next === 'fr') localStorage.removeItem(KEY); else localStorage.setItem(KEY, next); } catch (_) {} }
        if (next === before) { applyHtml(); return next; }
        if (hasDom) { unobserve(); revert(document.documentElement); }
        use(next);
        applyHtml();
        if (hasDom) {
            if (next !== 'fr') { walk(document.documentElement); observe(); try { document.title = t('Carnet numérique des ancêtres'); } catch (_) {} }
            else { try { document.title = 'Carnet numérique des ancêtres'; } catch (_) {} }
            banner();
            if (!silent) window.dispatchEvent(new CustomEvent('lcnda:lang', {detail: {lang: next, before}}));
        }
        return next;
    }

    /* ═════ Le bandeau « Traduction faite par une IA » ═════ */
    const AI_NOTE = 'Traduction faite par une IA, pas par une personne — tu as vu une erreur ?';
    function bannerClosed() { try { return localStorage.getItem(BANNER_KEY) === lang; } catch (_) { return false; } }
    function setBannerClosed(v) { try { if (v) localStorage.setItem(BANNER_KEY, lang); else localStorage.removeItem(BANNER_KEY); } catch (_) {} banner(); }
    function banner() {
        if (!hasDom || !document.body) return;
        let el = document.getElementById('lc-i18n-banner');
        if (lang === 'fr' || bannerClosed()) { if (el) el.remove(); return; }
        if (!el) {
            el = document.createElement('div'); el.id = 'lc-i18n-banner'; el.className = 'lc-i18n-banner'; el.setAttribute('role', 'note'); el.setAttribute('data-i18n-off', '');
            document.body.appendChild(el);
            el.addEventListener('click', e => {
                if (e.target.closest('[data-i18n-report]')) { e.preventDefault(); report(); }
                else if (e.target.closest('[data-i18n-close]')) { e.preventDefault(); setBannerClosed(true); }
            });
        }
        const L = info(lang);
        el.innerHTML = `<span class="lc-i18n-banner-ico" aria-hidden="true">🤖</span><span class="lc-i18n-banner-t">${esc(t(AI_NOTE))}</span><button type="button" class="lc-i18n-banner-btn" data-i18n-report>${esc(t('Signaler une erreur'))}</button><button type="button" class="lc-i18n-banner-x" data-i18n-close aria-label="${esc(t('Fermer'))}" title="${esc(t('Fermer'))}">×</button>`;
        el.dataset.lang = L.code;
    }
    /** ouvrir « 🐞 Signaler un problème », déjà rempli pour une erreur de traduction */
    async function report(extra = '') {
        const ext = root.LCNDA_EXT || {};
        if (!ext.reportProblem || !ext.reportProblem.open) return;
        const d = await ext.reportProblem.open();
        const box = d && d.querySelector && d.querySelector('[data-rp-what]');
        if (box) {
            const where = (() => { try { const st = root.LCNDA_APP && root.LCNDA_APP.state; return st ? st.module + (st.module === 'maintenance' ? ' · ' + (st.maintenanceTab || '') : '') : ''; } catch (_) { return ''; } })();
            box.value = `[traduction · ${info(lang).name} (${lang})] ${t('Erreur de traduction sur l’écran')} « ${where} » : ${extra || ''}`.trim();
            box.focus();
        }
        return d;
    }
    function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])); }

    /** menu des 32 langues (nom dans sa langue + drapeau + code) */
    function selectHtml(attrs = '') {
        return `<select ${attrs} data-i18n-off>${LANGS.map(l => `<option value="${l.code}" ${l.code === lang ? 'selected' : ''}>${l.flag} ${l.name} (${l.code.toUpperCase()})</option>`).join('')}</select>`;
    }

    /* ═════ Démarrage ═════ */
    use(storedLang());
    if (hasDom) {
        applyHtml();
        // un menu des langues posé dans la page (écran du premier lancement : <span data-lc-lang-slot>) ; tout menu [data-lc-lang-pick] change la langue
        // + deux boutons tout simples « Français » et « English » (pour qui ne trouve pas sa langue dans le menu)
        const quick = () => ['fr', 'en'].map(c => `<button type="button" class="button small ${c === lang ? '' : 'secondary'}" data-lc-lang-quick="${c}" aria-pressed="${c === lang}">${info(c).flag} ${info(c).name}</button>`).join('');
        const slots = () => document.querySelectorAll('[data-lc-lang-slot]:not([data-done])').forEach(el => { el.dataset.done = '1'; el.innerHTML = selectHtml('data-lc-lang-pick aria-label="Langue · Language"') + `<span class="lc-lang-quick">${quick()}</span>`; });
        const syncSlots = () => document.querySelectorAll('[data-lc-lang-slot][data-done]').forEach(el => {
            const s = el.querySelector('select[data-lc-lang-pick]'); if (s && s.value !== lang) s.value = lang;
            const q = el.querySelector('.lc-lang-quick'); if (q) q.innerHTML = quick();
        });
        document.addEventListener('change', e => { const s = e.target && e.target.closest && e.target.closest('select[data-lc-lang-pick]'); if (s) { setLang(s.value); syncSlots(); } });
        document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('[data-lc-lang-quick]'); if (b) { setLang(b.dataset.lcLangQuick); syncSlots(); } });
        slots();
        const start = () => {
            slots();
            if (lang !== 'fr') { walk(document.documentElement); observe(); try { document.title = t('Carnet numérique des ancêtres'); } catch (_) {} }
            banner();
        };
        // tout de suite (ce qui est déjà lu de la page : pas de premier dessin en français), puis une fois la page entière lue
        if (lang !== 'fr' && document.documentElement) { walk(document.documentElement); observe(); }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
    }

    return {
        LANGS, CODES, KEY, COOKIE, AI_NOTE, VERSION,
        get lang() { return lang; }, getLang: () => lang, storedLang, locale, intlLocale, info,
        t, has, plural, frPlural, frAgree, category, fmtNumber, fmtDate, fmtTime,
        setLang, provide, load, translateText, translate: walk, revert, compose,
        banner, setBannerClosed, bannerClosed, report, selectHtml,
        _dict: () => dict,
    };
});
