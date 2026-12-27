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
    const VERSION = 332; // monter avec ?v= de assets/i18n/*.json dans index.php
    const hasDom = typeof document !== 'undefined' && typeof window !== 'undefined';
    const isCode = c => CODES.includes(String(c || ''));

    let lang = 'fr', dict = Object.create(null), patterns = 0, byWord = new Map(), anyText = [], patternCache = new Map();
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
    /** la locale donnée à Intl (dates, nombres, pluriels) : celle de la langue (sans code : celle de l'écran), sinon son repli si le navigateur ne la connaît pas (lb-LU → de-LU → fr-LU) */
    const intlCache = new Map();
    function intlLocale(code = lang) {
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
        patterns = 0; byWord = new Map(); anyText = []; patternCache = new Map();
        // ⏱ 22 000 phrases à trous : les préparer toutes prenait une demi-seconde au démarrage, et chaque texte inconnu les parcourait toutes.
        // Chacune est rangée sous UN de ses mots entiers (le plus long) et n'est préparée (prepare) que le jour où un texte contient ce mot.
        for (const k of Object.keys(dict)) {
            if (k.indexOf('{') < 0 || k === '_meta' || typeof dict[k] !== 'string' || !HOLE.test(k)) continue;
            const raw = k.replace(/^[a-z0-9-]+\|/, ''), w = keyWord(raw), p = {k, raw}; patterns++;
            if (!w) { anyText.push(p); continue; }
            const list = byWord.get(w); if (list) list.push(p); else byWord.set(w, [p]);
        }
    }
    const HOLE = /\{[a-z_][a-z0-9_]*\}/i;
    const isLetter = c => (c > 96 && c < 123) || (c > 64 && c < 91) || (c > 191 && c < 0x2000 && c !== 215 && c !== 247);
    /** les mots d'un texte (la même découpe pour le modèle et pour le texte de l'écran) : f(début, fin) */
    function eachWord(t, f) { for (let a = 0, n = t.length; a < n; a++) { if (!isLetter(t.charCodeAt(a))) continue; let b = a + 1; while (b < n && isLetter(t.charCodeAt(b))) b++; f(a, b); a = b; } }
    /** le plus long mot qu'un texte contient forcément, tel quel, quand il suit ce modèle : pas le nom d'un trou, ni un mot collé à un trou (« {n}e »),
     *  ni « photo(s) », ni le « que » élidé devant un trou (« qu’Anne ») ; '' : aucun */
    function keyWord(raw) {
        let best = '';
        eachWord(raw, (a, b) => {
            if (b - a <= best.length || b - a < 2 || raw[a - 1] === '}' || raw[a - 1] === '{' || raw[a - 1] === '_' || raw[b] === '{' || raw[b] === '}' || raw[b] === '_') return;
            if (raw[b] === '(' && /^\((?:s|x|es|aux)\)/.test(raw.slice(b, b + 5))) return;
            const w = raw.slice(a, b); if (raw[b] === ' ' && raw[b + 1] === '{' && /^(?:de|que|lorsque|puisque)$/i.test(w)) return;
            if (raw[a - 1] === '(' && raw[b] === ')' && /^(?:s|x|es|aux)$/.test(w)) return;
            best = w;
        });
        return best;
    }
    /** un modèle prêt à servir (null dans p.re : trop large pour le filet) */
    function prepare(p) {
        const {raw} = p, names = []; let elided = false;
        const parts = raw.split(/(\{[a-z_][a-z0-9_]*\})/i);
        let lit = '';
        const re = parts.map((t, i) => {
            const m = t.match(/^\{([a-z_][a-z0-9_]*)\}$/i);
            if (m) { names.push(m[1]); return /^(n|count|nb|total|i|max|min)$/i.test(m[1]) ? '([\\d\\s  .,]+)' : '(.+?)'; }
            const el = i < parts.length - 1 && /(?:^|[^\p{L}\d’'-])(?:d|qu|lorsqu|puisqu)e $/iu.test(t); if (el) { t = t.slice(0, -2); elided = true; } // « la fiche de {nm} » : aussi « la fiche d’Anne »
            t.split(/\((?:s|x|es|aux)\)/).forEach(x => { if (x.length > lit.length) lit = x; });
            return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\((s|x|es)\\\)/g, '(?:\\($1\\)|$1)?') + (el ? '(?:e |’)' : ''); // « {n} photo(s) » : aussi « 3 photos », « 1 photo »
        }).join('');
        p.names = names; p.lit = lit; p.elided = elided; p.re = null; p.poids = 0;
        if (lit.trim().length < 2) return; // « {n} » tout seul : trop large
        // deux mots libres (ou plus) autour d'un petit mot (« {a} de {b} », « {what} le {date} ») : trop large pour le filet,
        // il déformerait d'autres phrases ; ces textes-là passent par t() dans le code
        const letters = parts.filter(t => !/^\{[a-z_][a-z0-9_]*\}$/i.test(t)).join('').replace(/[^\p{L}]/gu, '').length;
        const wide = names.filter(n => !/^(n|count|nb|total|i|max|min)$/i.test(n)).length;
        if (wide >= 2 && letters < 6) return;
        p.quoted = names.filter(n => new RegExp(`[«“"„‘][\\s\\u00a0\\u202f]*\\{${n}\\}`, 'u').test(raw)); // « {name} » : ce qui est entre guillemets est toujours un nom, un titre, un texte tapé
        p.open = /^\{/.test(raw) && !raw.includes(' : ');
        p.poids = letters - (raw.match(/\((?:s|x|es|aux)\)/g) || []).reduce((t, x) => t + x.length - 2 + 0.01, 0);
        p.out = dict[p.k]; p.re = new RegExp(`^${re}$`, 'u');
    }
    /** les modèles que ce texte peut suivre, la phrase la plus précise d'abord : « L’arbre de {name} » avant « L’arbre {name} », « Tout cocher ({n}) » avant « Tout {x} » */
    function patternsFor(s) {
        const list = [], take = p => { if (p.re === undefined) prepare(p); if (p.re && s.indexOf(p.lit) >= 0) list.push(p); };
        const words = new Set(); eachWord(s, (a, b) => { if (b - a > 1) words.add(s.slice(a, b)); }); words.forEach(w => byWord.get(w)?.forEach(take));
        anyText.forEach(take);
        const el = /(?:^|[^\p{L}])(?:d|qu|lorsqu|puisqu)’/iu.test(s); // « L’arbre d’Anne » : « L’arbre de {name} » avant « L’arbre {name} »
        return list.sort((a, b) => (el ? b.elided - a.elided : 0) || b.poids - a.poids || a.k.localeCompare(b.k, 'fr'));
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
    /* « 2026-12-27 » est un jour, pas un instant : new Date('2026-12-27') le met à minuit à Londres, et l'écran montrait donc le 26 en Amérique */
    const instant = d => (d instanceof Date ? d : new Date(typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d + 'T12:00:00' : d));
    function fmtDate(d, opts = {day: 'numeric', month: 'short', year: 'numeric'}) {
        const x = instant(d); if (isNaN(x)) return '';
        try { return x.toLocaleDateString(locale(), opts); } catch (_) { return x.toISOString().slice(0, 10); }
    }
    /* 🕛 l'app enregistre ses heures en temps universel (« 2026-12-26 22:43:10 ») : les mêmes à l'heure de l'ordinateur, pour être lues.
       Un jour seul, ou une heure tapée à la main (sans secondes ni fuseau), reste comme elle est écrite. */
    function heureIci(s, n = 16) {
        const v = String(s ?? ''), m = v.match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d(?:\.\d+)?)(Z|[+-]\d\d:?\d\d)?$/), d = m && new Date(`${m[1]}T${m[2]}${m[3] || 'Z'}`);
        return (d && !isNaN(d) ? new Date(d - d.getTimezoneOffset() * 6e4).toISOString() : v).slice(0, n).replace('T', ' ');
    }
    const jourIci = s => heureIci(s, 10);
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
    /* 🇫🇷 L'accord en français : « {n} personnes sont prêtes » avec n = 1 → « 1 personne est prête » ; « les {n} fiches » → « la
     * fiche » ; « {n} photo(s) » → « 1 photo », « 3 photos ». Un nom, ses adjectifs, son verbe (même après « de la famille » ou
     * « sur {t} ») : la règle les accorde ; FR.fin finit quelques phrases (« leur » → « sa », « ils » → « il »). Un texte sans nombre
     * ou déjà juste ne bouge pas. Même règle côté serveur : lib/i18n_accord.php (ses listes : scripts/i18n-accord-php.js). */
    const FR = {
        fixe: 'mois fois décès pays voix choix cas temps prix relais avis os flux parcours cours fils succès procès bras colis logis corps puits taux pas tapis repas '
            + 'permis fonds nez bois concours discours recours héros propos croquis devis radis souris univers revers tiers virus corpus campus palais marais progrès '
            + 'accès excès congrès poids mets vis km px ms croix noix gris français anglais précis assis clos inclus compris pris mis remis transmis repris promis '
            + 'soumis admis omis surpris appris acquis conquis requis éclos mauvais frais épais gros bas bis précieux douteux heureux nombreux vieux religieux '
            + 'curieux sérieux époux doux roux jaloux faux taux chaux pers lilas verglas cadenas matelas fracas trépas plâtras as anis pavois maïs', // ne changent pas au pluriel
        outil: 'dans sans sous vers hors après près depuis dès très plus moins mais puis ailleurs dehors toujours jamais alors lors tous toutes nous vous les des ces '
            + 'mes tes ses nos vos leurs aux ils elles eux d’après au-dessus au-dessous dessus dessous par-dessus par-dessous là-dessus quelques plusieurs trois '
            + 'auxquels auxquelles lesquels lesquelles desquels desquelles ceux celles suis es avais étais dedans dès quoi parfois autrefois quelquefois toutefois '
            + 'volontiers certes hélas las-bas là-bas exprès', // jamais un nom au pluriel
        irr: 'animaux:animal journaux:journal généraux:général travaux:travail chevaux:cheval signaux:signal totaux:total canaux:canal vitraux:vitrail métaux:métal '
            + 'hôpitaux:hôpital maréchaux:maréchal officiaux:official originaux:original principaux:principal locaux:local égaux:égal spéciaux:spécial finaux:final '
            + 'nationaux:national mondiaux:mondial postaux:postal navals:naval familiaux:familial paroissiaux:paroissial communaux:communal municipaux:municipal '
            + 'royaux:royal initiaux:initial verticaux:vertical horizontaux:horizontal médicaux:médical ruraux:rural lieux:lieu lieux-dits:lieu-dit jeux:jeu feux:feu '
            + 'cheveux:cheveu vœux:vœu neveux:neveu petits-neveux:petit-neveu aveux:aveu enjeux:enjeu milieux:milieu essieux:essieu bijoux:bijou cailloux:caillou '
            + 'choux:chou poux:pou hiboux:hibou joujoux:joujou fléaux:fléau boyaux:boyau landaux:landau préaux:préau étaux:étau baux:bail coraux:corail émaux:émail '
            + 'vantaux:vantail soupiraux:soupirail maux:mal genoux:genou tuyaux:tuyau joyaux:joyau noyaux:noyau yeux:œil aïeux:aïeul bleus:bleu '
            + 'petits-enfants:petit-enfant arrière-petits-enfants:arrière-petit-enfant beaux-parents:beau-parent grands-parents:grand-parent '
            + 'arrière-grands-parents:arrière-grand-parent beaux-frères:beau-frère belles-sœurs:belle-sœur beaux-enfants:bel-enfant nouveaux-nés:nouveau-né '
            + 'perles-lettres:perle-lettre cartes-maximum:carte-maximum mots-clés:mot-clé chefs-lieux:chef-lieu messieurs:monsieur rushes:rush matches:match '
            + 'flashes:flash',
        verbe: 'sont:est ont:a font:fait vont:va paraissent:paraît atteignent:atteint attendent:attend tiennent:tient viennent:vient contiennent:contient '
            + 'reviennent:revient deviennent:devient conviennent:convient appartiennent:appartient proviennent:provient obtiennent:obtient peuvent:peut doivent:doit '
            + 'veulent:veut savent:sait disent:dit lisent:lit écrivent:écrit vivent:vit suivent:suit servent:sert sortent:sort partent:part dorment:dort perdent:perd '
            + 'répondent:répond descendent:descend rendent:rend vendent:vend étendent:étend entendent:entend prennent:prend comprennent:comprend apprennent:apprend '
            + 'apparaissent:apparaît disparaissent:disparaît connaissent:connaît reconnaissent:reconnaît finissent:finit remplissent:remplit réunissent:réunit '
            + 'choisissent:choisit grossissent:grossit agrandissent:agrandit subissent:subit correspondent:correspond confondent:confond diffèrent:diffère '
            + 'relèvent:relève voient:voit croient:croit meurent:meurt naissent:naît dépendent:dépend mènent:mène possèdent:possède précèdent:précède '
            + 'complètent:complète répètent:répète pèsent:pèse achètent:achète s’éteignent:s’éteint rejoignent:rejoint permettent:permet mettent:met battent:bat '
            + 'reçoivent:reçoit doivent:doit rompent:rompt suffisent:suffit produisent:produit conduisent:conduit construisent:construit plaisent:plaît meuvent:meut '
            + 'courent:court offrent:offre ouvrent:ouvre couvrent:couvre souffrent:souffre appellent:appelle rappellent:rappelle épellent:épelle jettent:jette '
            + 'projettent:projette furent:fut eurent:eut firent:fit virent:vit vécurent:vécut moururent:mourut naquirent:naquit vinrent:vint tinrent:tint '
            + 'prirent:prit mirent:mit partirent:partit', // pluriel:singulier (les verbes en -er, -aient, -ront se calculent)
        ment: 'forment ferment aiment affirment confirment expriment impriment nomment transforment consomment animent estiment résument allument suppriment '
            + 'programment renferment déforment réclament', // des verbes en -ment ; les autres mots en -ment sont des adverbes
        isser: 'glissent hérissent tissent hissent plissent coulissent vissent dévissent tapissent esquissent ratissent bissent', // des verbes en -isser ; les autres (« finissent ») donnent « finit »
        pasverbe: 'cent vent argent souvent couvent content récent présent absent différent fréquent évident excellent prudent urgent patient client parent talent dent '
            + 'lent accident incident occident orient continent président agent ingrédient équivalent adolescent innocent précédent vraiment comment', // en -ent, mais pas des verbes
        passe: 'pas plus encore déjà été toujours jamais aussi bien peut-être presque très trop y assez mal ensuite enfin non moins aujourd’hui ici là-bas maintenant '
            + 'ailleurs tout peu souvent être pu', // on les passe sans rien changer
        prep: 'de du des dans sur à au aux en avec pour par chez hors sans avant après depuis vers entre près contre', // un complément commence
        masc: 'acte ancêtre animal calque chapitre dessin diagramme dossier département document élément enfant événement fichier graphique groupe jeton labyrinthe '
            + 'lien lieu livre média morceau mot nom objet outil pack point prénom repère résultat site tableau thème trait trésor visage widget arbre album cadre '
            + 'code registre modèle bloc mariage couple métier passage tampon rappel puzzle jeu bouton onglet texte titre hameau quartier pays coin film voyage '
            + 'calcul conseil enregistrement porteur chef bassin', // le genre, pour « les {n} fiches » → « la fiche »
        fem: 'photo personne fiche ligne image page liste famille carte version partie période zone mention différence recherche proposition action idée étape '
            + 'commune part source piste question réponse vidéo note date branche génération copie donnée valeur couleur case tâche étiquette archive parcelle maison '
            + 'ville rue colonne représentation nouveauté version pièce scène photographie sauvegarde table lettre porteuse tuile',
        unite: 'ans jours mois semaines heures minutes secondes min h s ms mm cm m km px temps octets pixels kilomètres mètres centimètres points', // « les {n} jours » garde son nombre
        fin: [ // [ce que la règle laisse, la phrase juste] : chaque morceau contient un mot déjà mis au singulier
            ['Tout cocher le seul affiché', 'Cocher le seul affiché'], ['confidentielle, non nommées', 'confidentielle, non nommée'], ['personne, non nommées ici', 'personne, non nommée ici'], ['parle d’une personne vivante ou confidentielle : retirées', 'parle d’une personne vivante ou confidentielle : retirée'],
            ['a leur photo. La frise', 'a sa photo. La frise'], ['enregistrée : ils seront dans', 'enregistrée : il sera dans'], ['a trouvé leur ligne', 'a trouvé sa ligne'], ['manquant (gardés avec leur titre)', 'manquant (gardé avec son titre)'],
            ['placé ({b}) · ils apparaissent', 'placé ({b}) · il apparaît'], ['animal a reçu leur fiche', 'animal a reçu sa fiche'], ['s’écrire : leur zone est en couleur. Rapproche la carte pour les lire', 's’écrire : sa zone est en couleur. Rapproche la carte pour le lire'],
            ['centre, avec les colonnes de leur zone', 'centre, avec les colonnes de sa zone'], ['création (opéras, ballets, pièces) ont eu leur première', 'création (opéra, ballet, pièce) a eu sa première'], ['imprécise n’a pas leur cercle', 'imprécise n’a pas son cercle'],
            ['élément n’a pas de date (ils manquent', 'élément n’a pas de date (il manque'], ['élément n’a pas de lieu (ils manquent', 'élément n’a pas de lieu (il manque'], ['flux n’a (n’ont) pas', 'flux n’a pas'], ['branche reste « inconnus »', 'branche reste « inconnu »'],
            ['héritier trouvé, {u} dont on ne sait pas s’ils vivaient', 'héritier trouvé, {u} dont on ne sait pas s’il vivait'], ['pesé selon leur certitude', 'pesé selon sa certitude'], ['ancien (avant 1850) avec leur haplogroupe Y ou mitochondrial, leur date, leur groupe, leur lieu', 'ancien (avant 1850) avec son haplogroupe Y ou mitochondrial, sa date, son groupe, son lieu'],
            ['lieu classé avec leur population', 'lieu classé avec sa population'], ['de coordonnées : ils sont à la fin', 'de coordonnées : il est à la fin'], ['laissée de côté : ce ne sont pas des recensements', 'laissée de côté : ce n’est pas un recensement'], ['ligne sans année de recensement : elles ne seront pas importées', 'ligne sans année de recensement : elle ne sera pas importée'],
            ['registres en latin, avec leur traduction', 'registres en latin, avec sa traduction'], ['a vécu à Paris sont dans', 'a vécu à Paris est dans'], ['nom n’a pas la place d’être écrits (ils sont', 'nom n’a pas la place d’être écrit (il est'], ['a trouvé leur place', 'a trouvé sa place'],
            ['personne célèbre (Europe, Amériques, monde de langue française), avec leur naissance et leur lieu', 'personne célèbre (Europe, Amériques, monde de langue française), avec sa naissance et son lieu'], ['personne sans année de décès : elles ne sont pas comptées', 'personne sans année de décès : elle n’est pas comptée'],
            ['personne sans doute vivantes ne sera pas proposée (coche la case pour les garder)', 'personne sans doute vivante ne sera pas proposée (coche la case pour la garder)'], ['plaque n’a pas la place d’être écrites (ces mariages sont', 'plaque n’a pas la place d’être écrite (ce mariage est'], ['attend : ils paraîtront', 'attend : il paraîtra'],
            ['portrait prêt : décoche ceux qui ne vont pas, puis', 'portrait prêt : décoche-le s’il ne va pas, puis'], ['posé sur le tableau, avec leur source', 'posé sur le tableau, avec sa source'], ['dates, branches) : elles seront dans', 'dates, branches) : elle sera dans'], ['gardée ({k} Ko). Sans Internet, ce sont elles qui s’affichent', 'gardée ({k} Ko). Sans Internet, c’est elle qui s’affiche'],
            ['retiré de Ma musique (les fichiers restent où ils sont)', 'retiré de Ma musique (le fichier reste où il est)'], ['journal (importées) n’est pas comptée', 'journal (importée) n’est pas comptée'], ['vie avec leurs deux dates', 'vie avec ses deux dates'], ['pas encore transcrite sur {t} — elles ne seront pas', 'pas encore transcrite sur {t} — elle ne sera pas'],
            ['zone a leur mot', 'zone a son mot'], ['repose sur moins de {min} personnes : elles restent pâles', 'repose sur moins de {min} personnes : elle reste pâle'], ['supprimé avec ce qu’ils contenaient', 'supprimé avec ce qu’il contenait'], ['est né après la mort de leur père', 'est né après la mort de son père'],
            ['pas encore résolu (onglet 💬 Relecture). Ils ne s’impriment pas', 'pas encore résolu (onglet 💬 Relecture). Il ne s’imprime pas'], ['ressemble à des fiches déjà dans cette base ({names}) : elles seront proposées à la comparaison, jamais fusionnées seules', 'ressemble à une fiche déjà dans cette base ({names}) : elle sera proposée à la comparaison, jamais fusionnée seule'],
            ['diagramme remis à leur place', 'diagramme remis à sa place'], ['relié à leur étude. Le nom tapé est gardé dans chaque dossier', 'relié à son étude. Le nom tapé est gardé dans le dossier'], ['refusé (ils ne reviendront plus', 'refusé (il ne reviendra plus'], ['valeur avec leur marge', 'valeur avec sa marge'],
            ['étirée selon leur chiffre', 'étirée selon son chiffre'], ['réduite sur place selon leur chiffre', 'réduite sur place selon son chiffre'], ['grossie selon leur chiffre', 'grossie selon son chiffre'], ['porte le prénom de leur parrain', 'porte le prénom de son parrain'], ['correspondance et leurs segments', 'correspondance et ses segments'],
            ['mot remplit leur zone', 'mot remplit sa zone'], ['pays a leurs régions', 'pays a ses régions'], ['peut être joué (nés entre', 'peut être joué (né entre'], ['diagramme a leur couleur fixée', 'diagramme a sa couleur fixée'], ['ans en {y} (nées vers', 'ans en {y} (née vers'], ['de tes médias n’a pas encore de fiche : elles sont marquées', 'de tes médias n’a pas encore de fiche : elle est marquée'],
            ['ligne qui n’est pas des objets { } — ignorées', 'ligne qui n’est pas un objet { } — ignorée'], ['cadré au centre : coche-les seulement s’ils vont', 'cadré au centre : coche-le seulement s’il va'], ['ans : fais-les refaire', 'ans : fais-la refaire'], ['n’a pas été prise, choisis-les ensuite', 'n’a pas été prise, choisis-la ensuite'],
            ['supprimée aussi (gardées dans', 'supprimée aussi (gardée dans'], ['est en ligne et pas encore liés', 'est en ligne et pas encore lié'], ['enfant arrive : {list}. Tu les regardes', 'enfant arrive : {list}. Tu le regardes'],
            ['posée à droite, en groupe, déjà choisies : glisse-en une (tout le groupe suit) ou bouge-les', 'posée à droite, déjà choisie : glisse-la ou bouge-la'], ['remplie : il reste sur la fiche tant qu’elles existent. Efface-les', 'remplie : il reste sur la fiche tant qu’elle existe. Efface-la'], ['rendue par leurs points', 'rendue par ses points'], ['sans place dans leur zone : non dessiné(s)', 'sans place dans sa zone : non dessiné'],
            ['zone sans aucun point : leur nombre', 'zone sans aucun point : son nombre'], ['champ deviné. Relis-les', 'champ deviné. Relis-le'], ['lue : leurs graisses', 'lue : ses graisses'], ['cadres…) retiré : ils ne sont jamais lancés', 'cadres…) retiré : il n’est jamais lancé'], ['fiche gardée : elles ont déjà', 'fiche gardée : elle a déjà'], ['pendant l’envoi : ils partiront', 'pendant l’envoi : il partira'],
            ['reprise : dis d’où elles viennent', 'reprise : dis d’où elle vient'], ['lieu introuvable : ces points n’ont pas bougé', 'lieu introuvable : ce point n’a pas bougé'], ['de l’arbre laissée(s) telles quelles : elles se changent', 'de l’arbre laissée telle quelle : elle se change'], ['note trouvée. Corrige-les', 'note trouvée. Corrige-la'], ['repère posé à gauche : glisse-les à leur place', 'repère posé à gauche : glisse-le à sa place'],
            ['ou qui nommaient quelqu’un : pas gardées', 'ou qui nommait quelqu’un : pas gardée'], ['rush ajouté : glisse-les sur la frise. Ils entrent', 'rush ajouté : glisse-le sur la frise. Il entre'], ['rush ajouté : glisse-les', 'rush ajouté : glisse-le'], ['ou à revoir : ces pages restent', 'ou à revoir : cette page reste'], ['personne vivante, envoyée(s) avec leur accord', 'personne vivante, envoyée avec son accord'], ['fiche verrouillée : elles ne changeront pas', 'fiche verrouillée : elle ne changera pas'],
            ['personne vivante : leur fiche reste', 'personne vivante : sa fiche reste'], ['forme voisine : elles le gardent', 'forme voisine : elle le garde']
        ]
    };
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    let FRL = null; // les listes, prêtes au premier nombre qui vaut 1
    const frLists = () => { if (FRL) return FRL; FRL = {}; for (const k of Object.keys(FR)) if (k !== 'fin') FRL[k] = /^(irr|verbe)$/.test(k) ? Object.fromEntries(FR[k].split(' ').map(x => x.split(':'))) : new Set(FR[k].split(' ')); return FRL; };
    /** le singulier d'un mot au pluriel ; null si ce n'en est pas un */
    function frOne(w) {
        const L = frLists(); if (L.outil.has(w)) return null; if (own(L.irr, w)) return L.irr[w]; if (L.fixe.has(w)) return w;
        const c = w[0].toLowerCase() + w.slice(1); if (c !== w) { if (L.fixe.has(c)) return w; if (L.outil.has(c)) return null; }
        if (/-(ils|elles|nous|vous|les|tes)$/.test(w)) return null;
        const e = /^((?:d|l|qu|n|s)[’'])(.+)$/.exec(w); if (e) { const r = frOne(e[2]); return r && e[1] + r; }
        if (/eaux$/.test(w)) return w.slice(0, -1); if (/[^eoi]aux$/.test(w)) return w.slice(0, -2) + 'l';
        return w.length > 2 && /[^s]s$/.test(w) ? w.slice(0, -1) : null;
    }
    /** « tiennent » → « tient », « n’ont » → « n’a », « seraient » → « serait » ; null si ce n'est pas un verbe au pluriel */
    function frVerb(w) {
        const L = frLists(); if (own(L.verbe, w)) return L.verbe[w];
        const m = /^((?:n|s|l|d|qu|m|t|y)[’'])(.+)$/.exec(w); if (m) { const v = frVerb(m[2]); return v && m[1] + v; }
        if (/aient$/.test(w)) return w.slice(0, -5) + 'ait'; if (/[eidvru]ront$/.test(w) && w !== 'affront') return w.slice(0, -3) + 'a'; if (/èrent$/.test(w)) return w.slice(0, -5) + 'a';
        if (/[^a]issent$/.test(w)) return L.isser.has(w) ? w.slice(0, -2) : w.slice(0, -5) + 't'; if (/[tv]ient$|^(re|con|pres|)sent$/.test(w)) return null;
        return L.ment.has(w) || (/[^m]ent$/.test(w) && w.length > 4 && !L.pasverbe.has(w)) ? w.slice(0, -2) : null;
    }
    const frBare = v => (typeof v === 'string' ? v.replace(/^<(b|strong|em|i|span)>([^<]*)<\/\1>$/, '$2') : v); // « <b>3</b> » : le nombre mis en gras
    const frWritten = x => { const v = frBare(x); return typeof v === 'string' && /^(?:1|une?)[ \u00a0\u202f]\p{L}[^\d,;:.()]*$/u.test(v) && !/ (et|ou) /.test(v); }; // « 1 photo » déjà écrit
    const FR_NUM = v => (typeof v === 'number' ? v : frWritten(v) ? 1 : Number(String(frBare(v) ?? '').replace(/^(\d+(?:[ \u00a0\u202f]\d{3})*)[ \u00a0\u202f]\p{L}[^\d,;:.()]*$/u, '$1').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.') || NaN)); // « 3 photos » déjà écrit : 3
    const FR_TOK = /(,?[ \u00a0\u202f])(\{[a-z_][a-z0-9_]*\}|\d+(?:[ \u00a0\u202f]\d{3})*|[\p{L}][\p{L}’'-]*)((?:\{[a-z]{1,2}\}|\([a-z]{1,3}\))*)/iuy;
    const FR_BEFORE = /^(autres|premiers|premières|derniers|dernières|nouveaux|nouvelles|anciens|anciennes|petits|petites|grands|grandes|bons|bonnes|prochains|prochaines|vieux|vieilles|beaux|belles|longues|longs|vrais|vraies|jeunes|mêmes|principaux|principales|différents|différentes|fausses|faux|seuls|seules|courts|courtes|gros|grosses)$/;
    /** ce qui suit le nombre (à partir de p), accordé au singulier : {txt, fin, genre} ; null si rien ne change */
    function frAfter(s, p, before) {
        const L = frLists(), sep = '[ \\u00a0]$';
        const read = i => { FR_TOK.lastIndex = i; const m = FR_TOK.exec(s); return m ? {v: m[1][0] === ',', sp: m[1], w: m[2], q: m[3], end: FR_TOK.lastIndex} : null; };
        const one = u => (u && !/^[\d{]/.test(u.w) ? frOne(u.w) ?? (/^\((s|x|es)\)/.test(u.q) ? u.w : null) : null), tail = u => u.q.replace(/\((s|x|es|aux)\)/g, '');
        const adj = u => (u.v ? (/(és|ées|ies|ues)$/.test(u.w) && !L.outil.has(u.w) && !/^(années|journées|idées|musées)$/.test(u.w) ? frOne(u.w) : null) : one(u)); // après une virgule, un participe seulement (« 1 fiche seule, reliée à personne »)
        const inner = new RegExp('(^|[\\s(«])(de|à|sur|dans|en|par|pour|avec|sans|après|avant|depuis|pendant|entre|vers|chez|contre|dès|sous|au|aux|que|qu’à|jusqu’à)' + sep, 'i').test(before); // « à moins de {r} km … sont » : pas le sujet
        const joined = new RegExp('(^|\\s)(et|ou)' + sep, 'i').test(before) && !new RegExp('(^|[,;:.!?][ \\u00a0])(et|ou)' + sep, 'i').test(before); // « {a} photos et {b} vidéos sont » : le verbe reste au pluriel
        const listed = /\{\w+\} [\p{L}’'-]+(?:s|x|\(s\)|\{s\})(?: [^,;:.!?()]{0,40})?, $/u.test(before);
        let t = read(p), txt = '', fin = p, change = false, genre = null, noun = false; if (!t || t.v) return null;
        const put = (w, u, q = u.q) => { txt += u.sp + w + q; fin = u.end; if (w !== u.w || q !== u.q) change = true; };
        if (one(t) != null || t.q) {
            for (let g = 0; g < 2; g++) { const n = read(t.end); if (!FR_BEFORE.test(t.w) || !n || n.v || one(n) == null) break; genre = /es$/.test(t.w) && !/^(autres|jeunes|mêmes)$/.test(t.w) ? 'f' : genre; put(/^(nouveau|beau|vieux)$/.test(one(t)) && /^[aeiouyàâéèêëîïôûœ]|^h(?!ameau|éros)/i.test(n.w) ? {nouveau: 'nouvel', beau: 'bel', vieux: 'vieil'}[one(t)] : one(t), t, tail(t)); t = n; }
            const w = one(t) ?? t.w; if (L.unite.has(t.w)) genre = 'u'; else genre ||= L.fem.has(w) || (/(ée|tion|sion)$/.test(w) && w !== 'musée') || /^(première|dernière|suivante)$/.test(w) ? 'f' : L.masc.has(w) || /(é|ier|ien|ant|eur)$/.test(w) ? 'm' : null;
            put(w, t, tail(t)); noun = true;
            for (let g = 0; g < 4; g++) { // « {n} mots et formules » : le nombre compte les deux → « 1 mot ou formule »
                let k = read(fin); const pile = []; while (k && k.v && one(k) != null && !adj(k)) { pile.push(k); k = read(k.end); } if (!k || k.v || !/^(et|ou)$/.test(k.w)) break;
                const n = read(k.end); if (!n || n.v || one(n) == null || /(és|ées|ies|ues|autres)$/.test(n.w)) break; pile.forEach(x => put(one(x), x, tail(x))); put('ou', k); put(one(n), n, tail(n)); genre = 'x'; }
        } else if (/^[\d{]/.test(t.w) || joined || inner || (/[^\s]s[ \u00a0]$/.test(before) && frOne(/(\S+)\s$/.exec(before)[1]) != null) || !(frVerb(t.w) || /^(ne|se|en|y|qui|le|s’y|s’en|n’y|n’en)$/.test(t.w) || L.prep.has(t.w))) return null; // sinon le nombre est lui-même le sujet : « {n} sont prêts »
        let first = !noun; const noVerb = inner || joined || (listed && noun);
        for (let i = 0; i < 16; i++) {
            t = first ? t : read(fin); first = false; if (!t || /^[\d{]/.test(t.w)) break;
            const v = frVerb(t.w); if (v) { if (t.v || noVerb) break; put(v, t); continue; }
            if (/^(tous|toutes)$/.test(t.w)) { const n = read(t.end); if (!n || !/^(seuls|seules)$/.test(n.w)) break; put(t.w === 'tous' ? 'tout' : 'toute', t); continue; }
            if (L.passe.has(t.w) || /ment$/.test(t.w)) { if (t.v) break; put(t.w, t); continue; }
            const a = /^d[’'].+/.test(t.w) ? null : adj(t); if (a != null) { put(a, t, tail(t)); continue; } // « 1 million d’habitants », « 1 couple d’ancêtres » : après « d’ » comme après « de », le mot reste au pluriel
            if (t.v) break;
            const n = read(t.end), nv = n && !n.v ? frVerb(n.w) : null;
            if (/^(ne|se|qui|en|me|le|la|lui|leur|s’y|s’en|n’y|n’en)$/.test(t.w)) {
                if (noVerb) break;
                if (/^(ne|se)$/.test(t.w) && nv && /^[aeéiouh]/.test(nv)) { txt += `${t.sp}${t.w[0]}’${nv}`; fin = n.end; change = true; continue; } // « ne sont » → « n’est »
                if (nv || (n && !n.v && /^(ne|se|en|y|lui|leur)$/.test(n.w))) { put(t.w, t); continue; }
                if (t.w !== 'en') break;
            }
            if (/^(et|ou)$/.test(t.w)) { if (n && !n.v && ((adj(n) != null && !/^\p{Lu}/u.test(n.w)) || (!noVerb && (nv || /^(ne|se|en|y)$/.test(n.w))))) { put(t.w, t); continue; } break; }
            if (noVerb || !(L.prep.has(t.w) || /^d[’'].+/.test(t.w))) break;
            /* un complément (« de ta famille », « sur {t} (5 %) ») : passé seulement si le verbe ou un participe suit */
            let f = t.end, ok = false, many = false, last = t.w, shut = false; const pile = [[t.sp + t.w + t.q, t.end]];
            for (let j = 0; j < 10; j++) {
                const par = /^ \([^()]{1,30}\)/.exec(s.slice(f)); if (par) { f += par[0].length; pile.push([par[0], f]); }
                const u = read(f); if (!u || u.v) break; const z = read(u.end), zv = z && frVerb(z.w);
                if (frVerb(u.w) || /^(ne|se|y)$/.test(u.w) || (u.w === 'en' && zv)) { ok = true; break; }
                if (u.w === 'qui') { ok = !many && !!z && (!!zv || /^(ne|se)$/.test(z.w)); break; }
                if (/^(et|ou)$/.test(u.w)) { if (z && (zv || /^(ne|se)$/.test(z.w))) { ok = true; break; } if (!z || !(L.prep.has(z.w) || /^d[’']/.test(z.w) || /(és|ées|ies|ues|elles|els)$/.test(z.w))) break; }
                if (j && !many && /(és|ées|ies|ues)$/.test(u.w) && u.w !== 'invités' && one(u) != null && !L.prep.has(last) && !/^(l[ea]|les|des|ta|ton|tes|sa|son|ses|ma|mon|mes|ce|cette|ces|un|une)$/.test(last)) { ok = true; break; }
                last = u.w; if (/^(que|dont|où|qu’.*)$/.test(u.w)) break;
                if (one(u) != null || /^(des|les|tes|ses|mes|leurs|aux|ces)$/.test(u.w)) many = true;
                pile.push([u.sp + u.w + tail(u), u.end]); if (tail(u) !== u.q) shut = true; f = u.end;
            }
            if (!ok) break; if (shut) change = true; for (const x of pile) { txt += x[0]; fin = x[1]; }
        }
        if (genre && genre !== 'x') { const n = read(fin); if (n && /^(et|ou|les|dont)$/.test(n.w)) genre = 'x'; }
        return change ? {txt, fin, genre: genre === 'f' || genre === 'm' ? genre : null} : null;
    }
    const FR_DET = {les: ['le', 'la', 'l’'], ces: ['ce', 'cette', 'cet'], mes: ['mon', 'ma', 'mon'], tes: ['ton', 'ta', 'ton'], ses: ['son', 'sa', 'son'], nos: ['notre', 'notre', 'notre'], vos: ['votre', 'votre', 'votre'], leurs: ['leur', 'leur', 'leur']};
    /** « les {n} photos » → « la photo » (le nombre s'en va) ; null : ne rien toucher (« les 1,5 km », « les {n} graphiques et widgets ») */
    function frWith(before, r, exact) {
        const m = /(^|[^\p{L}’'-])(les|ces|mes|tes|ses|nos|vos|leurs|des|aux)[ \u00a0]\{[a-z_][a-z0-9_]*\}$/iu.exec(before); if (!m) return before + r.txt;
        const low = m[2].toLowerCase(), d = FR_DET[low]; if (!d || !exact || !r.genre || /(seuls|seules|tous|toutes|moins|plus) $/i.test(before.slice(0, m.index + m[1].length))) return null;
        let w = r.txt.trimStart(); if (/^(affiché|attendu|choisi|coché|conseillé|gardé|proposé|retenu|sélectionné|trouvé)e?(?!\p{L})/u.test(w)) w = (r.genre === 'f' ? 'seule ' : 'seul ') + w; // « les {n} cochés » tout court : « le seul coché »
        const vowel = /^[aeiouyàâéèêëîïôûœh]/i.test(w) && !/^(hameau|huit|onz|hé?ros|y)/i.test(w); let u = vowel ? (low === 'ces' && r.genre === 'f' ? 'cette' : d[2]) : r.genre === 'f' ? d[1] : d[0]; if (/^\p{Lu}/u.test(m[2])) u = u[0].toUpperCase() + u.slice(1);
        return before.slice(0, m.index) + m[1] + u + (u.endsWith('’') ? '' : ' ') + w;
    }
    function frAgree(s, vars) {
        if (!vars || typeof s !== 'string' || s.indexOf('{') < 0) return s;
        const R = /\{([a-z_][a-z0-9_]*)\}(?:<\/(?:b|strong|span|em|i)>)?(?=[ \u00a0\u202f])/gi; let out = '', i = 0, seen = false;
        for (let m; (m = R.exec(s));) {
            if (!own(vars, m[1])) continue; const n = FR_NUM(vars[m[1]]); if (!Number.isFinite(n) || Math.abs(n) < 1 || Math.abs(n) >= 2 || /[\p{L}\d.,’'/_-]$/u.test(s.slice(0, m.index))) continue; // 1 seulement (« 0 fiches » reste comme l’app l’écrit)
            seen = true; const p = m.index + m[0].length, r = frAfter(s, p, s.slice(0, m.index)); if (!r) continue;
            const d = frWith(s.slice(i, p), r, n === 1 && !frWritten(vars[m[1]])); if (d == null) continue; out += d; i = r.fin; R.lastIndex = r.fin;
        }
        if (seen) { out += s.slice(i); for (const [a, b] of FR.fin) if (out.includes(a)) out = out.replace(a, b); } else out = s;
        if (!/\((s|x|es|aux)\)/.test(out)) return out; // « {n} photo(s) rangée(s) » → « 3 photos rangées », « 0 photo rangée »
        return out.replace(/(\{([a-z_][a-z0-9_]*)\}(?:<\/(?:b|strong|span|em|i)>)?)((?:,?[ \u00a0\u202f][^{};·.:!?—()\n]*|\((?:s|x|e|es|aux)\)(?:-\p{L}+)?|:(?=[ \u00a0][\p{L} ]{2,24}\(s\))|(?<= sur )\{[a-z_][a-z0-9_]*\}(?=[ \u00a0](?:mort|morte|\p{L}+(?:é|ée))\(s\)))+)/giu, (m, a, k, rest) => {
            if (!own(vars, k)) return m; const n = FR_NUM(vars[k]); if (!Number.isFinite(n)) return m;
            return a + (Math.abs(n) < 2 ? rest.replace(/\((s|x|es|aux)\)/g, '') : rest.replace(/al\(aux\)/g, 'aux').replace(/nouvel\(s\)/g, 'nouveaux').replace(/œil\(s\)/g, 'yeux').replace(/\((s|x|es|aux)\)/g, '$1'));
        });
    }
    /* 🇫🇷 L'élision : « la fiche de {nm} » avec Anne → « la fiche d’Anne » ; « que {nm} » → « qu’Anne ». Devant une voyelle, un « y » suivi
       d'une consonne (Yves), un « h » muet connu (Hélène, Henri) ; jamais devant « onze », « oui », un nombre ou un guillemet. Jumeau : i18n_fr_elide, lib/i18n.php */
    const FR_H = /^h(?:é(?:l[èéo]|ctor|rault)|e(?:nri|rv[ée]|rmi|rman|ctor)|i(?:laire|ppoly)|o(?:nor|rten|race)|u(?:bert|gu)|y(?:a|è))/i;
    const frVowel = w => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(w) && !/^(?:onze(?![a-zà-ÿ])|onzi[èe]me|oui(?![a-zà-ÿ])|ouistiti|uhlan)/i.test(w)) || /^y[^aeiouyàâéèêëîïôöùûü\s\d]/i.test(w) || FR_H.test(w);
    /* « à Le Mans » → « au Mans », « de Les Andelys » → « des Andelys » : seulement les variables qui portent toujours un nom de lieu */
    const FR_LIEU = /(^|[^\p{L}\d’'-])(de|à)[ \u00a0]((?:<[a-z][^<>]*>)*)\{(commune|place|lieu|ville|village|town|city)\}/giu;
    function frElide(s, vars) {
        if (!vars || typeof s !== 'string' || !/[eà][ \u00a0](?:\{|<[a-z][^<>]*>\{)/i.test(s)) return s;
        s = s.replace(FR_LIEU, (m, a, w, tags, k) => {
            const v = own(vars, k) ? /^((?:\s*<[^>]*>)*)Le(s?)[ \u00a0](?=\p{Lu})/u.exec(String(vars[k] ?? '')) : null; if (!v) return m;
            const low = w.toLowerCase(), c = low === 'de' ? (v[2] ? 'des' : 'du') : v[2] ? 'aux' : 'au';
            return `${a}${w === low ? c : c[0].toUpperCase() + c.slice(1)} ${tags}${v[1]}${String(vars[k]).slice(v[0].length)}`;
        });
        return s.replace(/(^|[^\p{L}\d’'-])(d|qu|lorsqu|puisqu)e[ \u00a0]((?:<[a-z][^<>]*>)*)\{([a-z_][a-z0-9_]*)\}/giu, (m, a, d, tags, k) =>
            (own(vars, k) && frVowel(String(vars[k] ?? '').replace(/^(?:\s*<[^>]*>)+/, '')) ? `${a}${d}’${tags}{${k}}` : m));
    }
    const frSay = (s, vars) => interpolate(frElide(frAgree(s, vars), vars), vars); // le français, dit comme il faut
    /** « de Jean », « d’Anne », « d’<b>Uzerche</b> » : pour une phrase écrite sans t() (un nom ou un lieu, texte ou HTML déjà échappé). Jumeau : i18n_fr_de, lib/i18n.php */
    const de = x => frElide('de {x}', {x}).replace('{x}', () => String(x ?? ''));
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
        const s = String(text ?? ''), d = dits.size ? dits.get(s) : null;
        if (d) return d.lang === lang ? s : lang === 'fr' ? d.fr : sens(d.fr, d.ctx); // un mot rendu par sens() : déjà dit
        vars = asYears(s, vars);
        if (lang === 'fr') return frSay(s, vars);
        const v = pick(lookup(s, vars && vars.ctx), vars);
        if (v == null) return frSay(s, vars);
        const out = interpolate(v, vars);
        return made(out, out === v);
    }
    /** sens('Taille', 'height') : un mot à plusieurs sens écrit dans une liste de définitions (colonne, champ, option) ; le 2e mot dit
     *  lequel (clé « height|Taille »). Rend tout de suite le mot dans la langue de l'écran ; t() et le filet le laissent ensuite tel
     *  quel, même s'il ressemble à un mot français (« Bordeaux », la ville, ne devient pas « Burgundy », la couleur). En français : le
     *  mot, inchangé. Dans un appel direct on écrit plutôt t('Taille', {ctx: 'height'}). */
    const dits = new Map(); // mot rendu → {fr, ctx, lang}
    function sens(text, ctx) {
        const s = String(text ?? ''); if (lang === 'fr') return s;
        const v = lookup(s, ctx); let r = v == null ? s : pick(v); if (dict[r] != null && pick(dict[r]) !== r) r += '\u2060'; // un mot français s'écrit pareil : marque invisible
        dits.set(r, {fr: s, ctx, lang});
        return made(r, true);
    }
    /** ce que fn compose, en français quelle que soit la langue de l'écran : un courrier pour une mairie ou des archives de France */
    function enFrancais(fn) { const l = lang; lang = 'fr'; try { return fn(); } finally { lang = l; } }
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
    const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•†]+/u;
    const TRAIL = /[\s…:▾▸→↗↑↓]+$/u;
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
        if (!patterns || s.length > 160) return null;
        if (patternCache.has(s)) return patternCache.get(s);
        let out = null;
        for (const p of patternsFor(s)) {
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
    /* 📅 « avant 1900 », « vers 12/03/1850 », « entre 1850 et 1855 », « 22.10.1825 — avant 1900 » : les petits mots d'une date écrite en français
     * se lisent dans la langue de l'app. Seul l'affichage change ; la date elle-même est mise en forme par app-noms-dates.js. */
    const JOUR = String.raw`(\d{1,4}(?:[\/.\-]\s?\d{1,4}){0,2}\.?|\d{1,2}(?:er|\.|º)?\s(?:de\s)?\p{L}{3,12}\.?\s(?:de\s)?\d{3,4}|\p{L}{3,12}\.?\s\d{3,4})`;
    const AUTOUR = [['avant|av\\.', 'avant {d}'], ['après|ap\\.', 'après {d}'], ['vers|env\\.|environ|ca\\.?', 'vers {d}']].map(([mots, k]) => [new RegExp(`^(?:${mots}) ${JOUR}$`, 'iu'), k])
        .concat([[new RegExp(`^entre ${JOUR} et ${JOUR}$`, 'iu'), 'entre {d} et {f}']]);
    function dateFr(s) {
        if (s.length > 120 || !/\d/.test(s)) return null;
        const un = x => {
            if (!/\p{L}/u.test(x)) return x;
            for (const [re, k] of AUTOUR) {
                const m = re.exec(x); if (!m) continue;
                // une année seule se dit autrement dans bien des langues (« před rokem 1900 », « prije 1900. »)
                const an = m.slice(1).every(d => d === undefined || /^\d{3,4}$/.test(d)), out = dict['date|' + (an ? k.replace('{d}', '{a}').replace('{f}', '{b}') : k)];
                return typeof out === 'string' ? out.replace(/\{[da]\}/, m[1]).replace(/\{[fb]\}/, m[2]) : null;
            }
            return /^aujourd[’']hui$/.test(x) && typeof dict['aujourd’hui'] === 'string' ? dict['aujourd’hui'] : null;
        };
        const r = /^(\(?)([^—]{1,44}) — ([^—(]{1,44}?)( \([^()]{1,40}\))?(\)?)$/.exec(s);
        if (!r) return un(s);
        const a = un(r[2]), b = un(r[3]);
        return a != null && b != null ? `${r[1]}${a} — ${b}${r[4] || ''}${r[5]}` : null;
    }
    /** le texte est-il une clé connue (même si sa traduction est identique : « Sources », « Notes ») ? */
    function known(v) { const f = String(v).trim().replace(/\s+/g, ' '), lead = (f.match(LEAD) || [''])[0], rest = f.slice(lead.length), core = rest.replace(TRAIL, ''); return dict[f] != null || dict[rest] != null || dict[core] != null; }
    /** traduire un texte entier tel qu'il est écrit dans la page (null = rien à changer) */
    /* 👤 les noms des gens ne se traduisent pas : « Berger », « Petit », « Noël » restent tels quels quand quelqu’un s’appelle ainsi dans la base.
     * 📍 les noms des lieux non plus : « Grasse », « Sens », « Moulins » (le nom entier, ou ce qui est avant la virgule ; pas ses mots un par un).
     * Les noms sont lus dans les données qui arrivent du serveur, donc avant d’être à l’écran ; on ne garde que ceux qui sont aussi des mots du dictionnaire. */
    const NOMS = new Set(), CLE_NOM = /^(?:(?:birth_|married_|maiden_|usual_|call_|spouse_|mother_|father_|person_)?(?:last_name|first_name|surname|given_name|family_name|nickname)|middle_name)$/;
    const ETIQUETTE = /^(?:autres? )?(?:pr[ée]noms?|noms?|surnoms?)(?: |$)/i; // {first_name: 'Prénom'} : une liste d’étiquettes, pas quelqu’un
    function garder(v) { if (ETIQUETTE.test(v)) return; for (const x of new Set([v, ...v.split(/[\s,/()-]+/)])) if (x.length > 1 && dict[x] != null && !NOMS.has(x) && x[0] !== x[0].toLowerCase()) { NOMS.add(x); memo.clear(); } }
    const CLE_LIEU = /^(?:\w+_)?(?:place|place_name|place_county|county|city|commune)$/, ETIQUETTE_LIEU = /^(?:autres? )?(?:lieux?|communes?|villes?|villages?|paroisses?|pays|hameaux?|adresses?|localités?|endroits?|départements?|régions?|provinces?|comtés?|inconnue?s?|aucune?|né|née|naissances?|baptêmes?|mariages?|décès|sépultures?|inhumations?|enterrements?|résidences?|domiciles?|origines?|naturalisations?)(?:[ -]|$)/i, SUITE_LIEU = / [a-zà-ÿœ]{4,}/;
    function garderLieu(v) { const x = v.split(/\s*[,(]/)[0]; if (x.length > 1 && dict[x] != null && !NOMS.has(x) && x[0] !== x[0].toLowerCase() && !ETIQUETTE_LIEU.test(x) && !SUITE_LIEU.test(x)) { NOMS.add(x); memo.clear(); } }
    /** 🌍 le nom d'un pays dans la langue choisie : en français, celui de l'app (fr) ; ailleurs, celui du dictionnaire, sinon celui que connaît le navigateur */
    let regions = null;
    function pays(cc, fr = '') {
        const c = String(cc || '').toUpperCase(); if (lang === 'fr') return fr || c;
        const su = fr ? t(fr) : ''; if (su && su !== fr) return su;
        try { if (regions?.lang !== lang) regions = {lang, dn: new Intl.DisplayNames([lang], {type: 'region'})}; const n = /^[A-Z]{2}$/.test(c) ? regions.dn.of(c) : ''; if (n && n !== c) return n; } catch (_) { /* liste absente : le nom français */ }
        return fr || c;
    }
    function apprendre(o, prof = 0) {
        if (lang === 'fr' || !o || typeof o !== 'object' || prof > 8) return;
        if (Array.isArray(o)) { for (const x of o) if (x && typeof x === 'object') apprendre(x, prof + 1); return; }
        for (const k in o) { const v = o[k]; if (typeof v === 'string') { if (!v || v.length > 90) continue; if (CLE_NOM.test(k)) { if (v.length < 60) garder(v.trim()); } else if (CLE_LIEU.test(k) || (k === 'name' && ('latitude' in o || 'county' in o))) garderLieu(v.trim()); } else if (v && typeof v === 'object') apprendre(v, prof + 1); }
        const f = o.first_name, n = o.last_name; if (f && n && typeof f === 'string' && typeof n === 'string') for (const x of [n, n.toUpperCase()]) { garder(`${f} ${x}`); garder(`${x} ${f}`); } // « Jean MAZAUD », le nom entier
    }
    /* 🧭 Un lien de parenté composé par l’app (« arrière-arrière-arrière-arrière-grand-père », « demi-oncle », « cousin issu de germains avec 2 générations d’écart »,
     * « grand-père ou la grand-mère ») : chaque morceau par ses mots du dictionnaire. null = ce n’est pas un lien, ou un morceau n’a pas de traduction. */
    const LIEN = /^(?:conjoint\(e\) de : )?(?:demi-|(?:arrière-)*(?:grand-(?:père|mère|oncle|tante)|petite?-(?:fils|fille|neveu|nièce))|cousine? |(?:père|mère|fils|fille|frère|sœur|oncle|tante|neveu|nièce)(?= |$))/;
    function parente(s) {
        if (!LIEN.test(s)) return null;
        const mot = x => { const v = dict['parente|' + x] ?? dict['lien|' + x] ?? dict[x]; return v == null ? null : pick(v); };
        let m, a, b;
        if ((a = mot(s)) != null) return a;
        if ((m = s.match(/^conjoint\(e\) de : (.+)$/))) return (a = mot('conjoint(e) de')) != null && (b = parente(m[1])) != null ? `${a}: ${b}` : null;
        if ((m = s.match(/^(.+) \(belle-famille\)$/))) return (a = mot('belle-famille')) != null && (b = parente(m[1])) != null ? `${b} (${a})` : null;
        if ((m = s.match(/^(.+?) ou (?:la |le |l’)(.+)$/))) return (a = parente(m[1])) != null && (b = parente(m[2])) != null ? (a === b ? a : `${a} / ${b}`) : null; // sexe inconnu : les deux mots
        if ((m = s.match(/^(.+) avec (\d+) générations? d’écart$/))) return dict['génération d’écart'] != null && (a = parente(m[1])) != null ? `${a}, ${plural(Number(m[2]), 'génération d’écart', 'générations d’écart')}` : null;
        if ((m = s.match(/^\S+ à la mode de Bretagne \((.+)\)$/))) return mot(m[1].replace(/ d’un cousin/, ' de cousin')); // « neveu à la mode de Bretagne » ne se dit qu’en français : son explication, elle, se traduit
        if ((m = s.match(/^demi-(.+)$/))) return (b = mot('un seul ancêtre commun')) != null && (a = parente(m[1])) != null ? `${a} (${b})` : null;
        if (/ d’issus de germains$/.test(s)) return mot(s.replace('issus de germains', 'issu de germain'));
        // « cousin au 5e degré » : les pays ne comptent pas ces degrés pareil (en anglais, c’est le « 4th cousin ») → « cousin éloigné (5 générations) », juste partout
        if ((m = s.match(/^cousin(e?) au (\d+)e degré$/))) return dict['génération'] != null && (a = mot(m[1] ? 'cousine éloignée' : 'cousin éloigné')) != null ? `${a} (${plural(Number(m[2]), 'génération', 'générations')})` : null;
        if (!(m = s.match(/^((?:arrière-)+)(.+)$/))) return null;
        // « arrière- » répété : le plus long que le dictionnaire connaît, puis la même marche si la langue en a une (great-, Ur-, pra-…)
        const n = m[1].length / 8, base = m[2], at = k => (k < 0 ? null : mot('arrière-'.repeat(k) + base)), bas = x => x.toLowerCase();
        let k = n - 1; while (k > 0 && at(k) == null) k--;
        const L = at(k), L1 = at(k - 1), L2 = at(k - 2); if (L == null) return null;
        const pas = L1 != null && bas(L).endsWith(bas(L1)) ? L.slice(0, L.length - L1.length) : '';
        if (pas && k > 1 && ((L2 != null && bas(L1) === bas(pas) + bas(L2)) || bas(L1).startsWith(bas(pas)))) { let out = L; for (let i = k; i < n; i++) out = pas + (L[0] === L[0].toLowerCase() ? out : out[0].toLowerCase() + out.slice(1)); return out; }
        const loin = /^grand-(père|mère)$/.test(base) ? 'ancêtre ({k} générations)' : base === 'petit-fils' ? 'descendant ({k} générations)' : base === 'petite-fille' ? 'descendante ({k} générations)' : '';
        return loin && (a = mot(loin)) != null ? a.replace('{k}', String(n + 2)) : `${L} (+${n - k})`;
    }
    /** un mot rendu par sens() au chargement d’un écran, puis la langue a changé en direct : le redire dans la langue d’aujourd’hui */
    function redire(raw) { const p = raw.trim(), mot = p.slice((p.match(LEAD) || [''])[0].length), d = dits.get(mot); return d && d.lang !== lang ? raw.replace(mot, () => (lang === 'fr' ? d.fr : sens(d.fr, d.ctx))) : null; }
    function translateText(raw) {
        const dit = raw && dits.size ? redire(raw) : null; if (dit) return dit;
        if (lang === 'fr' || !raw || isMade(raw)) return null;
        if (memo.has(raw)) return memo.get(raw);
        let res = null;
        const m = raw.match(/^(\s*)([\s\S]*?)(\s*)$/), body = m[2];
        if (body && /\p{L}/u.test(body) && body.length < 400) {
            const flat = body.replace(/\s+/g, ' ');
            const lead = (flat.match(LEAD) || [''])[0], rest = flat.slice(lead.length);
            const trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length);
            if (NOMS.size && (NOMS.has(flat) || (NOMS.has(core) && !trail.includes(':')))) { memo.set(raw, null); return null; }
            const done = isMade(flat) || (core && core !== flat && (isMade(core) || isMade(rest) || isMade(lead + core))); // « Nombre : » = T('Prénom') + « : »
            let v = done && (isMade(flat) || (dict[core] != null && pick(dict[core]) !== core)) ? null : pick(dict[flat]);
            if (v == null && !done) {
                if (core && core !== flat) {
                    if (lead && dict[rest] != null) v = lead + pick(dict[rest]);
                    else if (trail && dict[lead + core] != null) v = pick(dict[lead + core]) + trail;
                    else if (dict[core] != null) v = lead + pick(dict[core]) + trail;
                }
                if (v == null) { const p = parente(core); if (p != null) v = lead + p + trail; }
                if (v == null) v = dateFr(flat);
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
        if (!rootNode || (lang === 'fr' && !dits.size)) return;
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
        if (!hasDom || observer || (lang === 'fr' && !dits.size) || typeof MutationObserver === 'undefined') return;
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
            else { if (dits.size) { walk(document.documentElement); observe(); } try { document.title = 'Carnet numérique des ancêtres'; } catch (_) {} }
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
        t, has, enFrancais, plural, frPlural, frAgree, frElide, de, frMots: FR, category, fmtNumber, fmtDate, fmtTime, jourIci, heureIci,
        setLang, provide, load, translateText, sens, _mots: {keyWord, eachWord, HOLE}, translate: walk, revert, compose, apprendre, pays, parente: x => (lang === 'fr' ? null : parente(String(x ?? ''))),
        banner, setBannerClosed, bannerClosed, report, selectHtml,
        _dict: () => dict,
    };
});
