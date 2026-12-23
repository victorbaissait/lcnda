/* LCNDA — ✍️ 📅 Noms et dates : l'écriture des noms et des dates dans toute l'app (Réglages → 🎨 Apparence → « Noms et dates »).
 * Maquette validée : docs/design/reglages-noms-dates-theme.html (sections 1 et 2).
 *
 * Deux réglages, qui suivent la base (table app_settings) et les 💾 Réglages enregistrés :
 *   « genealogie-noms »  = {order: 'fl' | 'lf', caps: bool, first: 'all' | 'usual', ep: bool}
 *       Prénom NOM (comme avant) ou NOM Prénom ; nom de famille en capitales (sinon comme écrit, comme avant) ;
 *       tous les prénoms (comme avant) ou le prénom usuel ; « ép. » + nom de l'époux sur la fiche d'une femme mariée.
 *   « genealogie-dates » = {style: 'auto' | 'long' | 'num' | 'year', country: '' | 'fr' | 'us' | 'gb' | 'de' | 'nl' | 'iso' | 'gen', age: bool}
 *       auto (défaut) : selon la langue de l'app ; en français, la date reste comme tu l'as tapée (comme avant).
 * Seul l'AFFICHAGE change : la date enregistrée ne bouge jamais ; une date incomplète reste incomplète (« vers 1890 », « mars 1890 ») :
 * les mots autour (vers, avant, entre…) restent tels quels, aucun jour ni mois n'est inventé ; une date d'un autre calendrier
 * (républicain, julien, hébreu…) reste comme tapée (son équivalent est déjà montré à côté sur la fiche). Le tri ne change pas.
 *
 * Le moteur (sans écran, aussi dans Node : tests/test-noms-dates.js → require()) : window.LCNDA_NOMS_DATES
 *   .nameParts(person, s?) / .formatName(person, s?) · .formatDate(text, {calendar, s, lang}) · .ageText(naissance, date) ·
 *   .nameScrubber(noms) / .peopleScrubber(cachées, montrées) : retirer le nom d'une personne cachée d'un texte ·
 *   .names() / .dates() (les réglages) · .tresorDefaults() (le trésor suit, sauf ce qu'on y a changé) · .spouseNote(person, partners).
 * Côté serveur : full_name() (lib/bootstrap.php) lit le même « genealogie-noms ».
 */
(function (root) {
    'use strict';
    const KEY_N = 'genealogie-noms', KEY_D = 'genealogie-dates';
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const I = () => (typeof window !== 'undefined' ? window.LCNDA_I18N : null);
    const i18n = (s, v) => { const L = I(); return L ? L.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : String(s)); };
    const store = () => { try { return root.localStorage || null; } catch (_) { return null; } };
    const readRaw = k => { try { return store()?.getItem(k) ?? null; } catch (_) { return null; } };

    /* ═════ Les réglages (validés ; un réglage abîmé = le défaut) ═════ */
    const N_DEF = Object.freeze({order: 'fl', caps: false, first: 'all', ep: false});
    const D_DEF = Object.freeze({style: 'auto', country: '', age: false});
    const COUNTRIES = ['fr', 'us', 'gb', 'de', 'nl', 'iso', 'gen'];
    function cleanN(d) {
        const o = {}; if (!isObj(d)) return o;
        if (d.order === 'lf' || d.order === 'fl') o.order = d.order;
        if (typeof d.caps === 'boolean') o.caps = d.caps;
        if (d.first === 'usual' || d.first === 'all') o.first = d.first;
        if (typeof d.ep === 'boolean') o.ep = d.ep;
        return o;
    }
    function cleanD(d) {
        const o = {}; if (!isObj(d)) return o;
        if (['auto', 'long', 'num', 'year'].includes(d.style)) o.style = d.style;
        if (d.country === '' || COUNTRIES.includes(d.country)) o.country = d.country;
        if (typeof d.age === 'boolean') o.age = d.age;
        return o;
    }
    const memo = {n: [undefined, null], d: [undefined, null]};
    const parse = (raw, clean) => { try { return clean(JSON.parse(raw || '{}')); } catch (_) { return {}; } };
    function names() { const raw = readRaw(KEY_N); if (memo.n[0] !== raw) memo.n = [raw, Object.freeze({...N_DEF, ...parse(raw, cleanN)})]; return memo.n[1]; }
    function dates() { const raw = readRaw(KEY_D); if (memo.d[0] !== raw) memo.d = [raw, Object.freeze({...D_DEF, ...parse(raw, cleanD)})]; return memo.d[1]; }
    /** ne garde que ce qui diffère du défaut (rien de changé : la clé est retirée) */
    function writeSettings(key, s) {
        const def = key === KEY_N ? N_DEF : D_DEF, c = key === KEY_N ? cleanN(s) : cleanD(s), out = {};
        Object.keys(c).forEach(k => { if (c[k] !== def[k]) out[k] = c[k]; });
        try { if (Object.keys(out).length) store()?.setItem(key, JSON.stringify(out)); else store()?.removeItem(key); } catch (_) {}
        return out;
    }

    /* ═════ ✍️ Les noms ═════ */
    // la même liste que app.js (NAME_PARTICLE) et lib/bootstrap.php (name_prefix_is_particle)
    const NAME_PARTICLE = /^(?:de|d['’]|du|des|de la|de l['’]|le|la|les|l['’]|van|van der|van den|van de|von|von der|von und zu|zu|di|da|del|della|dello|dos|das|do|ter|ten|af|av|y)$/i;
    const langCode = () => I()?.lang || 'fr';
    const upper = s => { try { return String(s).toLocaleUpperCase(I()?.locale?.() || 'fr'); } catch (_) { return String(s).toUpperCase(); } };
    /** le prénom usuel : celui entre guillemets ou marqué d'une étoile s'il y en a un, sinon le premier (« Jean-Pierre » reste entier) */
    function usualFirst(first, middle = '') {
        const s = String(first || '').trim() || String(middle || '').trim();
        const q = s.match(/["«“]\s*([^"»”]+?)\s*["»”]/); if (q) return q[1];
        const star = s.match(/(\S+)\*/); if (star) return star[1];
        return s.split(/\s+/)[0] || '';
    }
    /** les morceaux du nom, dans l'ordre choisi : [titre, prénom(s), …, NOM avec sa particule, suffixe] */
    // 🔒 une fiche masquée pour un invité (lib/visibilite.php : le prénom devient « Personne vivante » ou « Fiche confidentielle », sans nom) :
    // son texte reste tel quel, quel que soit le réglage (jamais « Personne » seul, ni en capitales)
    const MASKS = ['Personne vivante', 'Fiche confidentielle'];
    const isMasked = p => !String(p.last_name || '').trim() && !String(p.prefix || '').trim() && (() => { const f = String(p.first_name || '').trim(); return !!f && MASKS.some(m => f === m || f === i18n(m)); })();
    function nameParts(person, s = names()) {
        const p = person || {}, pre = String(p.prefix || '').trim(), part = !!pre && NAME_PARTICLE.test(pre);
        if (isMasked(p)) return ['', String(p.first_name).trim(), '', '', ''];
        let last = String(p.last_name || '').trim(), first = String(p.first_name || '').trim(), middle = String(p.middle_name || '').trim();
        if (s.first === 'usual') { first = usualFirst(first, middle); middle = ''; }
        if (s.caps && last) last = upper(last);
        const lastFull = part && last ? (/['’]$/.test(pre) ? pre + last : `${pre} ${last}`) : last || (part ? pre : '');
        const title = part ? '' : pre;
        return s.order === 'lf' ? [title, lastFull, first, middle, String(p.suffix || '').trim()] : [title, first, middle, lastFull, String(p.suffix || '').trim()];
    }
    const formatName = (person, s = names()) => nameParts(person, s).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    /** « ép. LACOMBE » : une femme et ses époux (nom de famille, avec la particule) ; '' si le réglage est éteint */
    function spouseNote(person, partners, s = names()) {
        if (!s.ep || !person || person.gender !== 'female' || person.kind === 'animal') return '';
        const seen = new Set(), list = (partners || []).filter(x => x && x.gender !== 'female' && String(x.last_name || '').trim()).map(x => {
            const pre = String(x.prefix || '').trim(), part = !!pre && NAME_PARTICLE.test(pre); let l = String(x.last_name).trim(); if (s.caps) l = upper(l);
            return part ? (/['’]$/.test(pre) ? pre + l : `${pre} ${l}`) : l;
        }).filter(n => { const k = n.toLowerCase(); if (seen.has(k) || k === String(person.last_name || '').trim().toLowerCase()) return false; seen.add(k); return true; });
        return list.length ? i18n('ép. {name}', {name: list.join(', ')}) : '';
    }

    /* ═════ 📅 Les dates ═════ */
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const MONTHS = Object.freeze({janvier: 1, janv: 1, jan: 1, january: 1, januar: 1, fevrier: 2, fevr: 2, fev: 2, february: 2, feb: 2, februar: 2, mars: 3, mar: 3, march: 3, marz: 3, maerz: 3,
        avril: 4, avr: 4, april: 4, apr: 4, mai: 5, may: 5, juin: 6, june: 6, jun: 6, juni: 6, juillet: 7, juil: 7, july: 7, jul: 7, juli: 7, aout: 8, august: 8, aug: 8,
        septembre: 9, sept: 9, september: 9, sep: 9, '7bre': 9, octobre: 10, oct: 10, october: 10, oktober: 10, okt: 10, '8bre': 10, novembre: 11, nov: 11, november: 11, '9bre': 11,
        decembre: 12, dec: 12, december: 12, dezember: 12, dez: 12, xbre: 12, '10bre': 12});
    const GED = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const monthOf = w => MONTHS[fold(w).replace(/\.$/, '')] || 0;
    const dim = (y, m) => [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    const okDay = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= dim(y, m);
    // une date d'un autre calendrier : jamais touchée (son texte reste, son équivalent est montré à côté sur la fiche)
    const OTHER_CAL = /@#|\ban\s+(?:[ivx]+|\d{1,2})\b|vend[ée]miaire|brumaire|frimaire|niv[ôo]se|pluvi[ôo]se|vent[ôo]se|germinal|flor[ée]al|prairial|messidor|thermidor|fructidor|sans-?culottides|\b(?:julian|french r|hebrew)\b/i;
    /** le pays d'une langue (auto) : fr es it pt → fr ; en → us (ou gb si l'ordinateur est réglé en anglais d'ailleurs) ; de pl → de ; nl → nl ; le reste : Intl */
    function countryOfLang(lg) {
        if (['fr', 'es', 'it', 'pt', 'ca', 'lb'].includes(lg)) return 'fr';
        if (lg === 'en') { let navs = []; try { navs = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || []; } catch (_) {} const en = navs.map(String).find(x => /^en-/i.test(x)); return en && !/^en-US$/i.test(en) ? 'gb' : 'us'; }
        if (['de', 'pl'].includes(lg)) return 'de';
        if (lg === 'nl') return 'nl';
        return 'intl';
    }
    const p2 = n => String(n).padStart(2, '0');
    const FALLBACK_LOCALE = {fr: 'fr-FR', en: 'en-GB', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', pl: 'pl-PL', nl: 'nl-NL'};
    const localeOf = lg => { const L = I(); try { if (L?.intlLocale) return L.intlLocale(lg); } catch (_) {} return FALLBACK_LOCALE[lg] || lg || 'fr-FR'; };
    function intl(locale, opts, y, m, d) {
        try { const dt = new Date(Date.UTC(2000, (m || 1) - 1, d || 1, 12)); dt.setUTCFullYear(y); return new Intl.DateTimeFormat(locale, {...opts, timeZone: 'UTC'}).format(dt); } catch (_) { return ''; }
    }
    /** une date sûre ({y, m, d} ; d = 0 pour « mars 1890 ») écrite selon le réglage */
    function fmtParts(x, cfg) {
        const {y, m, d} = x;
        if (cfg.style === 'year') return String(y);
        if (cfg.style === 'long') {
            const lg = cfg.lang, loc = lg === 'en' ? (cfg.country === 'gb' ? 'en-GB' : cfg.country === 'us' ? 'en-US' : localeOf(lg)) : localeOf(lg);
            const out = d ? intl(loc, {day: 'numeric', month: 'long', year: 'numeric'}, y, m, d) : intl(loc, {month: 'long', year: 'numeric'}, y, m, 0);
            if (!out) return null;
            return /^fr/i.test(loc) && d === 1 ? out.replace(/^1(?=\s)/, '1er') : out;
        }
        const c = cfg.country;
        if (c === 'gen') return d ? `${d} ${GED[m - 1]} ${y}` : `${GED[m - 1]} ${y}`;
        if (c === 'iso') return d ? `${y}-${p2(m)}-${p2(d)}` : `${y}-${p2(m)}`;
        if (c === 'us') return d ? `${p2(m)}/${p2(d)}/${y}` : `${p2(m)}/${y}`;
        if (c === 'de') return d ? `${p2(d)}.${p2(m)}.${y}` : `${p2(m)}.${y}`;
        if (c === 'nl') return d ? `${p2(d)}-${p2(m)}-${y}` : `${p2(m)}-${y}`;
        if (c === 'intl') { const loc = localeOf(cfg.lang); return (d ? intl(loc, {day: '2-digit', month: '2-digit', year: 'numeric'}, y, m, d) : intl(loc, {month: '2-digit', year: 'numeric'}, y, m, 0)) || null; }
        return d ? `${p2(d)}/${p2(m)}/${y}` : `${p2(m)}/${y}`; // fr, gb
    }
    /** le réglage résolu pour l'affichage (null : la date reste comme tapée) */
    function resolve(s = dates(), lg = langCode()) {
        if (s.style === 'auto' && !s.country && lg === 'fr') return null; // en français : comme tapée (comme avant)
        const country = s.country || countryOfLang(lg);
        return {style: s.style === 'auto' ? 'num' : s.style, country, lang: lg};
    }
    const R = {
        dmyWord: /(?<![\p{L}\p{N}])(1er|[0-3]?\d)(?:er|e|ème|eme)?\s+([\p{L}]{3,10}\.?|[789x]bre|10bre)\s*,?\s+(\d{3,4})(?![\p{N}])/giu,
        mdyWord: /(?<![\p{L}\p{N}])([\p{L}]{3,10})\.?\s+([0-3]?\d)(?:st|nd|rd|th)?,\s*(\d{3,4})(?![\p{N}])/giu,
        iso: /(?<![\p{N}\-\/.])(\d{4})-(\d{1,2})-(\d{1,2})(?![\p{N}\-\/])/gu,
        num: /(?<![\p{N}\/.\-])([0-3]?\d)([\/.\-])([01]?\d)\2(\d{3,4})(?![\p{N}\/.\-])/gu,
        myWord: /(?<![\p{L}\p{N}])([\p{L}]{3,10}\.?|[789x]bre|10bre)\s+(\d{3,4})(?![\p{N}])/giu,
        myNum: /(?<![\p{N}\/.\-])([01]?\d)\/(\d{3,4})(?![\p{N}\/.\-])/gu,
    };
    /** les dates trouvées dans le texte, chacune avec sa place : [{at, len, y, m, d}] (les mots autour ne sont pas pris) */
    function findDates(text) {
        const s = String(text), taken = [], found = [];
        const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
        const add = (mt, y, m, d) => { const a = mt.index, b = a + mt[0].length; if (!free(a, b)) return; if (!y || y < 100 || m < 1 || m > 12 || (d && !okDay(y, m, d))) return; taken.push([a, b]); found.push({at: a, len: mt[0].length, y, m, d: d || 0}); };
        for (const mt of s.matchAll(R.dmyWord)) { const m = monthOf(mt[2]); if (m) add(mt, +mt[3], m, mt[1].toLowerCase() === '1er' ? 1 : +mt[1]); }
        for (const mt of s.matchAll(R.mdyWord)) { const m = monthOf(mt[1]); if (m) add(mt, +mt[3], m, +mt[2]); }
        for (const mt of s.matchAll(R.iso)) add(mt, +mt[1], +mt[2], +mt[3]);
        for (const mt of s.matchAll(R.num)) add(mt, +mt[4], +mt[3], +mt[1]); // jour d'abord, comme on écrit en France (C4)
        for (const mt of s.matchAll(R.myWord)) { const m = monthOf(mt[1]); if (m) add(mt, +mt[2], m, 0); }
        for (const mt of s.matchAll(R.myNum)) add(mt, +mt[2], +mt[1], 0);
        return found.sort((a, b) => a.at - b.at);
    }
    /** l'année seule d'un morceau : « vers 12 mars 1890 » → « vers 1890 » (les mots autour restent) */
    function formatDate(text, {calendar = '', s = dates(), lang = langCode()} = {}) {
        const t = text == null ? '' : String(text);
        if (!t.trim() || !/\d/.test(t)) return t;
        if (calendar && !/^gr[ée]gorien|^gregorian$/i.test(calendar)) return t;
        if (OTHER_CAL.test(t)) return t;
        const cfg = resolve(s, lang); if (!cfg) return t;
        const list = findDates(t); if (!list.length) return t;
        let out = '', pos = 0;
        list.forEach(x => { const f = fmtParts(x, cfg); out += t.slice(pos, x.at) + (f == null ? t.substr(x.at, x.len) : f); pos = x.at + x.len; });
        return out + t.slice(pos);
    }
    /** l'âge à une date : « à 71 ans » (« à environ 71 ans » si l'une des deux n'est pas un jour sûr) ; '' si on ne peut pas le dire */
    const APPROX = /\b(?:vers|env\.?|environ|abt|about|est|cal|calc|ca\.?|circa|c\.|avant|av\.|bef|before|apr[eè]s|ap\.|aft|after|entre|bet|between|de|du|from|to|probablement)\b|[~?]/i;
    function point(text) {
        const t = String(text ?? '').trim(); if (!t || OTHER_CAL.test(t)) return null;
        const list = findDates(t); const approx = APPROX.test(fold(t));
        if (list.length) { const x = list[0]; return {y: x.y, m: x.m, d: x.d, exact: !!x.d && !approx}; }
        const y = t.match(/(?<![\d\/.\-])(\d{3,4})(?![\d])/); return y ? {y: +y[1], m: 0, d: 0, exact: false} : null;
    }
    function ageYears(birth, target) {
        const a = point(birth), b = point(target); if (!a || !b) return null;
        let n = b.y - a.y; if (a.m && b.m && (b.m < a.m || (b.m === a.m && a.d && b.d && b.d < a.d))) n--;
        return n >= 0 && n < 130 ? {n, exact: a.exact && b.exact} : null;
    }
    function ageText(birth, target) {
        const r = ageYears(birth, target); if (!r) return '';
        if (r.n === 1) return r.exact ? i18n('à 1 an') : i18n('à environ 1 an');
        return r.exact ? i18n('à {n} ans', {n: r.n}) : i18n('à environ {n} ans', {n: r.n});
    }
    /** ✨ Trésors : le réglage commun devient le point de départ du trésor (il garde son propre choix seulement s'il a été changé là-bas) */
    function tresorDefaults() {
        const n = names(), d = dates();
        return {order: n.order, last: n.caps ? 'upper' : 'asis', first: n.first, dates: d.style === 'num' ? 'short' : d.style === 'year' ? 'year' : 'long', age: !!d.age};
    }

    /* ═════ Pour les écrans qui écrivaient le nom à leur façon ═════ */
    /** aucun réglage de nom changé (l'ordre, les capitales, les prénoms) : chaque écran écrit le nom exactement comme avant */
    const namesDefault = (s = names()) => s.order === 'fl' && !s.caps && s.first === 'all';
    /** aucun réglage de date qui change l'écriture (en français, par défaut : la date comme tapée) */
    const datesDefault = (s = dates(), lg = langCode()) => !resolve(s, lg);
    /** le nom d'un écran qui l'écrivait à sa façon (legacy) : sans réglage, exactement comme avant ; sinon selon le réglage.
     *  {caps: true} : cet écran écrivait déjà le nom de famille en capitales, il le garde. Sans prénom ni nom connus : legacy. */
    function nameOr(person, legacy, o = {}) {
        const s = names(); if (namesDefault(s) || !person || !(String(person.first_name || '').trim() || String(person.last_name || '').trim())) return legacy;
        return formatName(person, o.caps ? {...s, caps: true} : s) || legacy;
    }

    /* ═════ 🔒 Le nom d'une personne cachée, écrit dans un texte : le trouver, le retirer (mêmes règles que lib/noms_caches.php) ═════ */
    const LIGA = {œ: 'oe', æ: 'ae', ß: 'ss', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i', ʼ: "'"}, plain = new Map();
    /** un signe → sans accent ni capitale (un accent seul : rien) */
    const plainChar = c => { let k = plain.get(c); if (k === undefined) { k = c.toLowerCase().normalize('NFD').replace(/\p{Mn}+/gu, ''); k = LIGA[k] || k; if (plain.size < 5000) plain.set(c, k); } return k; };
    const plainText = s => { let t = ''; for (const c of String(s ?? '')) t += plainChar(c); return t; };
    /** … et sans ponctuation, un espace entre les mots */
    const plainName = s => plainText(s).replace(/[^\p{L}]+/gu, ' ').trim();
    const NAME_SP = "[\\s_\\u00a0\\u00ad\\u2000-\\u2015\\u2018\\u2019\\u202f\\u2060'`´\\-";
    /** les écritures d'un nom {first, last} : tous les prénoms, le premier (each : chacun d'eux), avant et après le nom de famille */
    function nameWritings(p, each = true) {
        const first = String(p?.first || '').trim().replace(/\s+/g, ' '), last = String(p?.last || '').trim().replace(/\s+/g, ' '), w = first.split(' '); if (!first || !last) return [];
        return [...new Set([first, w[0], ...(each ? w.filter(x => x.length >= 3) : [])])].flatMap(f => [`${f} ${last}`, `${last} ${f}`]);
    }
    /** names : les noms à retirer ; keep : les noms montrés, laissés entiers quand ils en contiennent un (« Jean Martin DURAND », ancêtre, quand « Jean MARTIN » est vivant)
     *  → {has(texte), scrub(texte, marque)} */
    function nameScrubber(names, keep = []) {
        const index = new Map(), memo = new Map(), kept = new Map(); let size = 0;
        const add = (map, k, v) => { if (!map.has(k)) map.set(k, []); map.get(k).push(v); };
        new Set(keep.map(plainName)).forEach(k => { const w = k.split(' '); if (w.length > 2) new Set(w).forEach(x => add(kept, x, ` ${k} `)); });
        new Set((names || []).filter(n => typeof n === 'string').map(plainName)).forEach(n => { const w = n.split(' '); if (w.length < 2) return; const k = w.reduce((a, b) => (b.length > a.length ? b : a)); add(index, k, [n, w]); size++; });
        const found = t => { const words = new Set(t.split(/[^\p{L}]+/u)), out = []; words.forEach(x => (index.get(x) || []).forEach(([n, w]) => { if (w.every(y => words.has(y))) out.push(n); })); return out.sort((a, b) => b.length - a.length); };
        const join = (n, sp) => n.trim().split(' ').join(sp);
        function re(list) {
            const k = list.join('|'); if (memo.has(k)) return memo.get(k);
            const whole = [...new Set(list.flatMap(n => (kept.get(n.split(' ')[0]) || []).filter(x => x.includes(` ${n} `) && x.trim() !== n)))].map(x => join(x, `${NAME_SP}]{1,12}`)); // jamais par-dessus une virgule : « Jean MARTIN, DURAND Paul » en nomme deux
            const r = new RegExp(`(?<!\\p{L})(?:(${whole.join('|') || '[^\\s\\S]'})|${list.map(n => join(n, `(?:${NAME_SP},(/]|\\.(?=\\p{L})){1,12}`)).join('|')})(?!\\p{L})`, 'gu');
            if (memo.size > 500) memo.clear(); memo.set(k, r); return r;
        }
        function scrub(s, mark) {
            const t = String(s ?? ''), p = size ? plainText(t) : '', l = p ? found(p) : []; if (!l.length) return t;
            const at = []; let i = 0; for (const c of t) { for (let k = plainChar(c).length; k > 0; k--) at.push(i); i += c.length; } // la place de chaque lettre sans accent dans le texte
            let out = '', from = 0; for (const m of p.matchAll(re(l))) { if (m[1]) continue; out += t.slice(from, at[m.index]) + mark; from = at[m.index + m[0].length] ?? t.length; }
            return out + t.slice(from);
        }
        return {scrub, has: s => { const t = String(s ?? ''); return scrub(t, '\u0000') !== t; }};
    }
    /** les fiches cachées et montrées ({first, last, name : le nom entier}) → ce qui retire les noms des premières, jamais celui que porte aussi une fiche montrée */
    function peopleScrubber(hidden, shown = []) {
        const all = (p, each) => { const n = String(p.name || ''), l = String(p.last || ''); // tous les prénoms, le deuxième champ compris
            return [...nameWritings(p, each), ...(l && n.length > l.length && n.endsWith(l) ? nameWritings({first: n.slice(0, -l.length), last: l}, each) : [])]; };
        const out = new Map(); hidden.forEach(p => [p.name, ...all(p, true)].forEach(n => n && out.set(plainName(n), n)));
        const keep = shown.flatMap(p => all(p, false)); keep.forEach(n => out.delete(plainName(n)));
        return nameScrubber([...out.values()], keep);
    }

    const API = {plainName, nameWritings, nameScrubber, peopleScrubber, KEY_N, KEY_D, N_DEF, D_DEF, COUNTRIES, names, dates, cleanN, cleanD, writeSettings, nameParts, formatName, usualFirst, spouseNote,
        formatDate, findDates, resolve, countryOfLang, fmtParts, ageText, ageYears, tresorDefaults, NAME_PARTICLE, namesDefault, datesDefault, nameOr, isMasked};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_NOMS_DATES = API;

    /* ═════════ Le cadre « ✍️ 📅 Noms et dates » (Réglages → 🎨 Apparence) ═════════ */
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    const PANEL = 'lc-noms-dates';
    // les exemples : noms fictifs ; la personne de départ s'ajoute en tête quand elle est lue
    const SAMPLES = [
        {first_name: 'Jeanne Marie Louise', last_name: 'Mazaud', gender: 'female', partners: [{last_name: 'Lacombe', gender: 'male'}], b: '12 mars 1890', m: '20 avril 1912', d: '2 novembre 1961'},
        {first_name: 'Pierre Auguste', last_name: 'Durand', prefix: '', gender: 'male', b: '1er juillet 1887', m: 'vers 1912', d: 'avant 1944'},
    ];
    let startSample = null, startAsked = false;
    const opt = (name, value, cur, title, sample, pro, con) => `<label class="nd-o"><input type="radio" name="${name}" value="${value}"${cur === value ? ' checked' : ''}><span><b>${esc(i18n(title))}</b>${sample ? ` — <span class="nd-sample" data-i18n-off>${esc(sample)}</span>` : ''}<span class="nd-pm"><span class="nd-y">✓ ${esc(i18n(pro))}</span> · <span class="nd-n">✗ ${esc(i18n(con))}</span></span></span></label>`;
    const chk = (id, label, on, pro, con) => `<label class="nd-chk"><input type="checkbox" data-nd="${id}"${on ? ' checked' : ''}><span>${esc(i18n(label))}${pro ? `<span class="nd-pm"><span class="nd-y">✓ ${esc(i18n(pro))}</span> · <span class="nd-n">✗ ${esc(i18n(con))}</span></span>` : ''}</span></label>`;
    const COUNTRY_OPTS = [['fr', '🇫🇷 France, Belgique, Suisse : 12/03/1890'], ['us', '🇺🇸 États-Unis : 03/12/1890 (mois d’abord)'], ['gb', '🇬🇧 Royaume-Uni : 12/03/1890'], ['de', '🇩🇪 Allemagne, Pologne : 12.03.1890'], ['nl', '🇳🇱 Pays-Bas : 12-03-1890'], ['iso', '🌐 International (ISO) : 1890-03-12'], ['gen', '📜 Généalogistes : 12 MAR 1890']];
    function panelHtml() {
        if (ro()) return '';
        const n = names(), d = dates();
        const ctry = d.country || (countryOfLang(langCode()) === 'intl' ? 'fr' : countryOfLang(langCode()));
        return `<section class="person-block-config nd" id="${PANEL}"><header><span class="eyebrow">${esc(i18n('APPARENCE'))}</span><h3>${esc(i18n('✍️ Noms et dates'))}</h3>
            <p>${esc(i18n('L’écriture des noms et des dates dans toute l’app : listes, fiches, arbre, carte, recherches et exports. Seul l’affichage change : rien n’est réécrit dans ta base, et le tri reste le même.'))}</p></header>
            <div class="nd-grid">
            <div class="nd-card" data-nd-part="noms"><h4>${esc(i18n('✍️ Écriture des noms'))}</h4>
                <div class="nd-row"><div class="nd-opts">
                ${opt('nd_order', 'fl', n.order, 'Prénom NOM', 'Jeanne MAZAUD', 'naturel à lire', 'moins pratique pour trier à l’œil')}
                ${opt('nd_order', 'lf', n.order, 'NOM Prénom', 'MAZAUD Jeanne', 'comme les registres et les tables', 'moins naturel dans une phrase')}
                <details class="nd-adv" data-nd-adv="noms"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary>
                    ${chk('caps', 'Nom de famille en capitales', n.caps, 'le nom se repère tout de suite', 'un nom tapé en minuscules change d’aspect')}
                    ${chk('allfn', 'Tous les prénoms (sinon le prénom usuel seulement)', n.first !== 'usual', 'rien n’est caché', 'plus long dans les listes')}
                    ${chk('ep', 'Femmes mariées : nom de naissance, et « ép. » + nom d’épouse sur la fiche', n.ep, 'on retrouve le nom porté', 'une ligne de plus en haut de la fiche')}
                    <p class="nd-note">${esc(i18n('Une femme reste toujours inscrite sous son nom de naissance, comme dans les actes.'))}</p>
                </details></div>
                <div class="nd-prev" aria-live="polite"><div class="nd-t">${esc(i18n('Aperçu'))}</div><div data-nd-pv="noms" data-i18n-off></div></div></div>
            </div>
            <div class="nd-card" data-nd-part="dates"><h4>${esc(i18n('📅 Écriture des dates'))}</h4>
                <div class="nd-row"><div class="nd-opts">
                ${opt('nd_style', 'auto', d.style, 'Selon la langue de l’app', '…', 'chacun lit les dates comme chez lui, rien à régler', 'deux proches dans deux langues ne voient pas la même chose')}
                <p class="nd-note nd-auto-note">${esc(i18n('En français, la date reste comme tu l’as tapée.'))}</p>
                ${opt('nd_style', 'long', d.style, '12 mars 1890', '', 'le plus lisible', 'plus long dans les colonnes')}
                ${opt('nd_style', 'num', d.style, '12/03/1890', '', 'compact, aligné', 'jour et mois se confondent pour un lecteur anglais')}
                ${opt('nd_style', 'year', d.style, '1890 (l’année seule)', '', 'très court, idéal à l’écran', 'le jour se voit seulement en ouvrant la fiche')}
                <details class="nd-adv" data-nd-adv="dates"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary>
                    <label class="nd-sel">${esc(i18n('Façon d’un pays :'))} <select data-nd="country" aria-label="${esc(i18n('Façon d’écrire les dates'))}">${COUNTRY_OPTS.map(([v, l]) => `<option value="${v}"${v === ctry ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                    <p class="nd-note">${esc(i18n('Le mois s’écrit dans la langue de l’app (« 12 March 1890 », « 12. März 1890 »). Le format « Généalogistes » est celui des fichiers GEDCOM : il ne se trompe jamais entre jour et mois.'))}</p>
                    ${chk('age', 'L’âge à côté du décès et du mariage (« à 71 ans »)', d.age, 'on voit l’âge sans calculer', 'plus long ; « environ » quand une date est incomplète')}
                    <p class="nd-note">${esc(i18n('Calendrier républicain : une date saisie ainsi (« 22 ventôse an IX ») garde son écriture, avec son équivalent à côté sur la fiche.'))}</p>
                </details></div>
                <div class="nd-prev" aria-live="polite"><div class="nd-t">${esc(i18n('Aperçu'))}</div><div data-nd-pv="dates" data-i18n-off></div></div></div>
                <p class="nd-note">${esc(i18n('La date reste enregistrée telle que tu l’as tapée (« vers 1890 », « avant 1702 ») : seul l’affichage change. Une date incomplète reste incomplète.'))}</p>
            </div></div>
            <div class="nd-actions"><button type="button" class="button small secondary" data-nd-reset>${esc(i18n('↺ Remettre comme au départ'))}</button></div>
        </section>`;
    }
    const box = () => document.getElementById(PANEL);
    const samples = () => (startSample ? [startSample, ...SAMPLES] : SAMPLES);
    function preview() {
        const b = box(); if (!b) return;
        const n = names(), d = dates(), lg = langCode();
        b.querySelector('[data-nd-pv="noms"]').innerHTML = samples().map(p => { const ep = spouseNote(p, p.partners || [], n); return `<div class="nd-p"><b>${esc(formatName(p, n))}</b>${ep ? ` <span class="nd-badge">${esc(ep)}</span>` : ''}</div>`; }).join('');
        const f = x => formatDate(x, {s: d, lang: lg});
        const age = (b0, x) => (d.age && x ? ` (${esc(ageText(b0, x))})` : '');
        b.querySelector('[data-nd-pv="dates"]').innerHTML = samples().map(p => `<div class="nd-p">${[p.b ? `° ${esc(f(p.b))}` : '', p.m ? `x ${esc(f(p.m))}${age(p.b, p.m)}` : '', p.d ? `† ${esc(f(p.d))}${age(p.b, p.d)}` : ''].filter(Boolean).join(' · ')}</div>`).join('')
            + `<div class="nd-p nd-partial">${['vers 1890', 'avant 1702', 'mars 1890', '22 ventôse an IX'].map(x => esc(f(x))).join(' · ')}</div>`;
        b.querySelector('.nd-auto-note').hidden = lg !== 'fr';
        const auto = resolve({...d, style: 'auto', country: ''}, lg); // l'exemple de « Selon la langue » : ce que donne la langue de l'app
        const s0 = b.querySelector('input[name="nd_style"][value="auto"]')?.closest('label')?.querySelector('.nd-sample');
        if (s0) s0.textContent = auto ? fmtParts({y: 1890, m: 3, d: 12}, auto) : i18n('comme tapée');
        const cur = b.querySelector('input[name="nd_style"][value="num"]')?.closest('label')?.querySelector('b');
        if (cur) cur.textContent = fmtParts({y: 1890, m: 3, d: 12}, {style: 'num', country: d.country || countryOfLang(lg), lang: lg}) || '12/03/1890';
        const lng = b.querySelector('input[name="nd_style"][value="long"]')?.closest('label')?.querySelector('b');
        if (lng) lng.textContent = fmtParts({y: 1890, m: 3, d: 12}, {style: 'long', country: d.country, lang: lg}) || '12 mars 1890';
    }
    /** la personne de départ, pour l'aperçu (lue une fois ; une fiche sans nom ou confidentielle n'est pas prise) */
    async function loadStart() {
        if (startAsked) return; startAsked = true;
        const id = Number(A().state?.bootstrap?.startPersonId) || Number(A().sosaRootId?.()) || 0; if (!id || !A().api) return;
        try {
            const det = await A().api('person', {id}), p = det?.person; if (!p || p.kind === 'animal' || Number(p.is_private) || !(p.first_name || p.last_name)) return;
            const ev = tag => (det.events || []).find(e => e.gedcom_tag === tag)?.date_text || '';
            startSample = {...p, partners: det.partners || [], b: ev('BIRT') || p.birth_date || '', m: ev('MARR') || (det.families || []).map(f => f.marriage_date || f.date_text).find(Boolean) || '', d: ev('DEAT') || p.death_date || ''};
            preview();
        } catch (_) {}
    }
    function change(label, fn) {
        const after = () => { preview(); redrawApp(); };
        if (A().undoLocalChange) A().undoLocalChange(label, [KEY_N, KEY_D], fn, after);
        else { fn(); A().toast?.(label); }
        after();
    }
    let redrawTimer = null;
    /** l'app suit : les autres écrans se redessinent à leur prochaine ouverture ; on prévient ceux qui écoutent */
    function redrawApp() { clearTimeout(redrawTimer); redrawTimer = setTimeout(() => { try { window.dispatchEvent(new CustomEvent('lcnda:noms-dates', {detail: {names: names(), dates: dates()}})); } catch (_) {} }, 50); }
    function bind(b) {
        if (b.dataset.ndBound) return; b.dataset.ndBound = '1';
        b.addEventListener('change', e => {
            const x = e.target, n = {...names()}, d = {...dates()};
            if (x.name === 'nd_order') return change(i18n('Noms : {what}', {what: x.value === 'lf' ? i18n('NOM Prénom') : i18n('Prénom NOM')}), () => writeSettings(KEY_N, {...n, order: x.value}));
            if (x.name === 'nd_style') { const lab = x.closest('label')?.querySelector('b')?.textContent || x.value; return change(i18n('Dates : {what}', {what: x.value === 'auto' ? i18n('Selon la langue de l’app') : lab}), () => writeSettings(KEY_D, {...d, style: x.value})); }
            const k = x.dataset.nd; if (!k) return;
            if (k === 'caps') return change(x.checked ? i18n('Nom de famille en capitales') : i18n('Nom de famille comme écrit'), () => writeSettings(KEY_N, {...n, caps: x.checked}));
            if (k === 'allfn') return change(x.checked ? i18n('Tous les prénoms') : i18n('Le prénom usuel seulement'), () => writeSettings(KEY_N, {...n, first: x.checked ? 'all' : 'usual'}));
            if (k === 'ep') return change(x.checked ? i18n('« ép. » sur la fiche des femmes mariées') : i18n('Sans « ép. » sur la fiche'), () => writeSettings(KEY_N, {...n, ep: x.checked}));
            if (k === 'age') return change(x.checked ? i18n('L’âge à côté du décès et du mariage') : i18n('Sans l’âge à côté'), () => writeSettings(KEY_D, {...d, age: x.checked}));
            if (k === 'country') {
                // un pays choisi : il vaut pour « 12/03/1890 » ; depuis « Selon la langue », on passe à « 12/03/1890 » pour qu'il se voie
                const style = d.style === 'auto' ? 'num' : d.style;
                return change(i18n('Dates : {what}', {what: x.selectedOptions[0]?.textContent || x.value}), () => writeSettings(KEY_D, {...d, country: x.value, style}));
            }
        });
        b.addEventListener('click', e => {
            if (!e.target.closest('[data-nd-reset]')) return;
            change(i18n('Noms et dates remis comme au départ'), () => { writeSettings(KEY_N, {}); writeSettings(KEY_D, {}); });
        });
    }
    /** les cases suivent le réglage (après « ↶ Annuler », un ensemble appliqué…) */
    function sync() {
        const b = box(); if (!b) return; const n = names(), d = dates();
        b.querySelectorAll('input[name="nd_order"]').forEach(i => { i.checked = i.value === n.order; });
        b.querySelectorAll('input[name="nd_style"]').forEach(i => { i.checked = i.value === d.style; });
        const set = (k, v) => { const i = b.querySelector(`[data-nd="${k}"]`); if (i) i.checked = v; };
        set('caps', n.caps); set('allfn', n.first !== 'usual'); set('ep', n.ep); set('age', d.age);
        const sel = b.querySelector('[data-nd="country"]'); if (sel) sel.value = d.country || (countryOfLang(langCode()) === 'intl' ? 'fr' : countryOfLang(langCode()));
        preview();
    }
    function mount() {
        const b = box(); if (!b) return;
        if (ro()) { b.remove(); return; }
        bind(b); sync(); loadStart();
    }
    window.addEventListener('storage', e => { if (e.key === KEY_N || e.key === KEY_D) sync(); });
    window.addEventListener('lcnda:noms-dates', () => sync());
    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => panelHtml());
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => mount());
    ext.nomsDates = {panelHtml, mount, sync, preview};
})(typeof window !== 'undefined' ? window : globalThis);
