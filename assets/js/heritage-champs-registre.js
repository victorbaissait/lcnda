/* LCNDA — 🧩 Le registre des sortes de champs des blocs faits soi-même (Réglages → Éditeur de blocs, heritage-more.js).
 *
 * ═══ Pour ajouter une sorte de champ (dans son propre fichier assets/js/heritage-champs-<sujet>.js, chargé après celui-ci) ═══
 *
 *   window.LCNDA_FIELDS.register({
 *       type: 'stars',                 // clé unique, /^[a-z][a-z0-9_]{1,23}$/ ; aussi à déclarer côté serveur (lib/champs_plus_<sujet>.php)
 *       icon: '⭐', label: 'Étoiles (1 à 5)', help: 'Une note de 1 à 5',   // en français : traduits par T() (TSV assets/i18n/src/)
 *       cat: 'dates',                  // catégorie par défaut de la palette : text · dates · choix · people · places · media · graph
 *       // tout le reste est facultatif :
 *       defaults: () => ({max: 5}),    // réglages de départ d'un champ neuf (fusionnés dans le champ : f.max…)
 *       editorHtml: (f, ctx) => '…',   // réglages de la sorte dans l'Éditeur (dans un .form-grid) ; chaque réglage = un élément
 *                                      //   data-be="prop" (input, select, case) : la valeur va toute seule dans f[prop] ;
 *                                      //   data-be="options" (textarea) : une ligne = un choix → f.options
 *       valueEditorHtml: (f, value, ctx) => '…',  // la saisie sur la fiche ; ctx = {name: 'f_<clé>', req: ' required' | '', entry, fields}
 *                                      //   l'élément qui porte la valeur s'appelle name ; l'app pose autour l'intitulé, l'aide, la largeur
 *                                      //   (wraps: false si la sorte dessine elle-même son intitulé, comme les 16 sortes de départ)
 *       bind: (box, f, ctx) => {},     // après l'ouverture de la fenêtre « Remplir » (étoiles cliquables, compteur +/−…) ; box = [data-fx]
 *       readValue: (box, f, ctx) => v, // la valeur lue dans la fenêtre (undefined = rien à garder) ; par défaut : [name].value
 *       renderHtml: (f, value, ctx) => '…',  // l'affichage sur la fiche ('' = rien) ; ctx = {entry, data, fields, def}
 *       toText: (f, value, ctx) => '…',      // le texte simple (impression, export, recherche, blocs de la fiche dans une enquête)
 *       live: (box, f, data, fields) => {},  // redessin pendant la saisie (ex. 🧮 Formule) avec toutes les valeurs du moment
 *       isEmpty: (f, value) => bool,   // pour « obligatoire » et l'affichage conditionnel « est rempli »
 *       fillable: true,                // false : rien à saisir (calculé, carte…)
 *       requirable: true,              // la case « Obligatoire » est proposée (fillable seulement)
 *       defaultable: false,            // la « Valeur par défaut » est proposée ; fromDefault(f, texte) → la valeur
 *       full: false,                   // pleine largeur par défaut (sinon une demi-colonne) ; le réglage « Largeur » du champ l'emporte
 *       noHelp: false,                 // pas de texte d'aide (sortes sans saisie)
 *       formatable: false,             // 40 : le réglage « Format attendu » est proposé (la valeur est un texte simple dans [name])
 *       noGroup: false,                // 36 : jamais un sous-champ d'un 🔁 Groupe (sinon : toute sorte à remplir ; côté serveur 'private' => true l'exclut aussi)
 *   })
 *
 * Les autres fonctions (l'Éditeur de blocs et les autres fichiers s'en servent) :
 *   get(type) · has(type) · all() · inputHtml(f, value, ctx) · readAll(form, fields, ctx) → {data, missing, el}
 *   bindForm(form, fields, ctx) · valueHtml(f, value, ctx) · text(f, value, ctx) · condOk(f, data, fields) · isEmpty(f, v)
 *   fillable(f) · settingsHtml(f, fields) (aide, obligatoire, valeur par défaut, largeur, affichage conditionnel)
 *   paletteHtml() · bindPalette(box, onAdd) · arrange() · openRanger(onChange) · CATS · KEY
 *   outils : esc, T, fold, parseDate(texte) → {y, m, d, approx}, dateText(p), durationText(a, b), plural(n, un, plusieurs)
 *
 * Réglages communs de chaque champ (39, 40) : f.required, f.dflt (valeur par défaut), f.help, f.width ('' | 'half' | 'full'),
 *   f.condKey / f.condOp ('filled' | 'empty' | 'checked' | 'equals' | 'not') / f.condVal : « seulement si le champ X est rempli / coché / vaut Y ».
 *   Le serveur fait de même (lib/champs_plus.php : champs_plus_register(), champs_plus_cond_ok()).
 *
 * D. Réglages communs ajoutés (38-40, rangés dans le champ seulement quand ils servent ; serveur : champs_plus_common_d, champs_plus_locks_keep,
 *   champs_plus_format_error) : f.lockable (🔒 verrouillé une fois validé : « ✔ Valider » / « 🔓 Déverrouiller » dans « Remplir », data._locks),
 *   f.colorRules = [{op, val, color}] (🎨 couleur selon la valeur, couleurs choisies avec UI.colorField), f.fmt ('digits' | 'letters' | 'year' |
 *   'cote' | 'mask') et f.mask (9 = un chiffre, A = une lettre, * = l'un ou l'autre) : message clair, jamais d'expression montrée.
 *   Outils en plus : formatError(f, v), colorFor(f, v, ctx), stampText(texte UTC, avec l'heure). Sortes 36 🔁 Groupe et 37 🕓 Dates de saisie :
 *   heritage-champs-plus-d.js. Essais : tests/test-champs-plus-d.js
 *
 * La palette « 2. Les champs » est rangée en catégories repliables, avec 🔍 et « ⚙ Ranger » (ordre, masquer, mes catégories, déplacer,
 *   ↺ revenir au rangement d'origine) : clé genealogie-champs-rangement (« 💾 Réglages enregistrés »). Une sorte ajoutée plus tard va dans
 *   sa catégorie par défaut, même avec un rangement enregistré.
 * FUSION DES DOUBLONS (champs-plus-3) : une seule sorte par famille dans la palette (la « tête »), les autres deviennent un réglage de
 *   celle-ci dans l'Éditeur (FAMILIES ci-dessous : variantHtml, switchType, headOf, isVariant). Les sortes fusionnées restent déclarées
 *   telles quelles (jamais retirées : les blocs déjà remplis s'affichent, se remplissent, s'impriment et s'exportent comme avant) ; un
 *   champ déjà rempli sur des fiches garde sa sorte (le réglage est alors verrouillé, rien n'est converti). register({hidden: true})
 *   retire aussi une sorte de la palette sans la perdre. Le rangement enregistré qui nommait une sorte fusionnée passe à sa tête (load).
 *   Essais : tests/test-champs-fusion.js
 * Les 16 sortes de départ (texte court… calculé par l'app) sont déclarées par heritage-more.js ; 1 à 10 : heritage-champs-dates.js ;
 *   11 à 16 : heritage-champs-choix.js. Essais : tests/test-champs-plus-1.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const nf = (n, d = 2) => Number(n).toLocaleString(document.documentElement.lang || 'fr-FR', {maximumFractionDigits: d});
    const plural = (n, one, many) => (window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? window.LCNDA_I18N.plural(n, one, many) : `${nf(n, 2)} ${Math.abs(n) >= 2 ? many : one}`);
    const readOnly = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const KEY = 'genealogie-champs-rangement';

    /** les catégories de départ de la palette [id, icône, nom] */
    const CATS = [['text', '📝', 'Textes et mise en forme'], ['dates', '📅', 'Dates, durées, nombres'], ['choix', '📋', 'Choix'], ['people', '👤', 'Personnes et liens'],
        ['places', '📍', 'Lieux'], ['media', '🖼️', 'Médias'], ['graph', '🧱', 'Graphiques, widgets et calculs']];

    /* ═════════ les dates écrites à la main (12 mai 1885, 12/05/1885, 1885-05-12, mai 1885, vers 1850) ═════════ */
    const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
    const MONTH_ABBR = {janv: 1, jan: 1, fev: 2, fevr: 2, mar: 3, avr: 4, juil: 7, sept: 9, sep: 9, oct: 10, nov: 11, dec: 12};
    const monthOf = w => { const x = fold(w).replace(/\.$/, ''); const i = MONTHS.indexOf(x); if (i >= 0) return i + 1; if (MONTH_ABBR[x]) return MONTH_ABBR[x]; const j = MONTHS.findIndex(m => x.length >= 3 && m.startsWith(x)); return j >= 0 && !/^ju$/.test(x) ? j + 1 : 0; };
    function parseDate(raw) {
        let s = fold(raw); if (!s) return null;
        const approx = /^(vers|env\.?|environ|ca\.?|circa|~|avant|apres|av\.|ap\.)\s*/.test(s);
        s = s.replace(/^(vers|env\.?|environ|ca\.?|circa|~|avant|apres|av\.|ap\.|le|du|au)\s*/g, '').replace(/^1er\b/, '1').trim();
        let m;
        if ((m = s.match(/^(\d{3,4})-(\d{1,2})-(\d{1,2})$/))) return {y: +m[1], m: +m[2], d: +m[3], approx};
        if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{3,4})$/))) return {y: +m[3], m: +m[2], d: +m[1], approx};
        if ((m = s.match(/^(\d{1,2})[/.-](\d{3,4})$/))) return {y: +m[2], m: +m[1], d: 0, approx};
        if ((m = s.match(/^(\d{1,2})\s+([a-z.]+)\s+(\d{3,4})$/)) && monthOf(m[2])) return {y: +m[3], m: monthOf(m[2]), d: +m[1], approx};
        if ((m = s.match(/^([a-z.]+)\s+(\d{3,4})$/)) && monthOf(m[1])) return {y: +m[2], m: monthOf(m[1]), d: 0, approx};
        if ((m = s.match(/^(\d{3,4})$/))) return {y: +m[1], m: 0, d: 0, approx};
        return null;
    }
    const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    /** {y, m, d} → « 12 mai 1885 » (dans la langue de l'écran si possible) */
    function dateText(p) {
        if (!p || !p.y) return '';
        if (p.m && p.d) { try { const d = new Date(Date.UTC(p.y, p.m - 1, p.d, 12)); if (window.LCNDA_I18N?.fmtDate && window.LCNDA_I18N.lang !== 'fr') return window.LCNDA_I18N.fmtDate(d, {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}); } catch (_) {} return `${p.d === 1 ? '1er' : p.d} ${MONTH_NAMES[p.m - 1]} ${p.y}`; }
        if (p.m) return `${T(MONTH_NAMES[p.m - 1])} ${p.y}`;
        return String(p.y);
    }
    const dayNum = p => Date.UTC(p.y, (p.m || 1) - 1, p.d || 1) / 86400000;
    /** la durée entre deux dates lues par parseDate : « 4 ans, 8 mois et 8 jours » (au plus précis que les deux dates le permettent) */
    function durationText(a, b) {
        if (!a?.y || !b?.y) return '';
        if (dayNum(b) < dayNum(a)) [a, b] = [b, a];
        const full = a.m && b.m, days = full && a.d && b.d;
        let y = b.y - a.y, mo = full ? b.m - a.m : 0, d = days ? b.d - a.d : 0;
        if (d < 0) { mo--; d += new Date(Date.UTC(b.y, b.m - 1, 0)).getUTCDate(); }
        if (mo < 0) { y--; mo += 12; }
        const parts = [];
        if (y) parts.push(plural(y, 'an', 'ans'));
        if (mo) parts.push(plural(mo, 'mois', 'mois'));
        if (d) parts.push(plural(d, 'jour', 'jours'));
        if (!parts.length) return days ? T('le même jour') : full ? T('moins d’un mois') : T('moins d’un an');
        const out = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${T('et')} ${parts[parts.length - 1]}` : parts[0];
        return (a.approx || b.approx || (!full && a.y !== b.y)) ? `${T('environ')} ${out}` : out;
    }

    /* ═════════ le registre ═════════ */
    const TYPES = new Map();
    const BASE = {
        icon: '🧩', label: '', help: '', cat: 'text', fillable: true, requirable: true, defaultable: false, full: false, noHelp: false, wraps: true, builtin: false,
        defaults: () => ({}),
        editorHtml: () => '',
        valueEditorHtml: (f, v, ctx) => `<input name="${esc(ctx.name)}" value="${esc(typeof v === 'object' ? '' : v ?? '')}"${ctx.req}>`,
        readValue: (box, f, ctx) => { const el = box.querySelector(`[name="${ctx.name}"]`); return el ? el.value : undefined; },
        renderHtml(f, v, ctx) { const t = this.toText(f, v, ctx); return t ? esc(t) : ''; },
        toText: (f, v) => (v === undefined || v === null ? '' : Array.isArray(v) ? v.map(x => String(x ?? '')).filter(Boolean).join(', ') : typeof v === 'object' ? Object.values(v).filter(x => x !== null && x !== '' && typeof x !== 'object').join(' ') : String(v)),
        isEmpty: (f, v) => emptyVal(v),
        fromDefault: (f, s) => s,
    };
    function emptyVal(v) {
        if (v === undefined || v === null || v === '' || v === false) return true;
        if (Array.isArray(v)) return !v.length;
        if (typeof v === 'object') return Object.values(v).every(x => x === null || x === undefined || x === '' || (Array.isArray(x) && !x.length));
        return false;
    }
    function register(def) {
        if (!def || !/^[a-z][a-z0-9_]{1,23}$/.test(String(def.type || ''))) { console.warn('LCNDA_FIELDS.register : type invalide', def && def.type); return null; }
        const d = Object.assign(Object.create(BASE), def);
        if (!CATS.some(c => c[0] === d.cat)) d.cat = 'graph';
        if (d.fillable === false) { d.requirable = false; d.defaultable = false; }
        TYPES.set(d.type, d);
        document.dispatchEvent(new CustomEvent('lcnda-fields-changed', {detail: {type: d.type}}));
        return d;
    }
    const get = t => TYPES.get(t) || null;
    const def = t => TYPES.get(t) || TYPES.get('text') || BASE;
    const fillable = f => def(f?.type).fillable !== false;
    const isEmpty = (f, v) => def(f?.type).isEmpty(f, v);

    /* ═════════ fusion des doublons : une sorte dans la palette (la tête), les autres = un réglage de la tête ═════════
     * [tête, intitulé du réglage, [[sorte, ce que le réglage dit]…]] ; 2 sortes : une case (cochée = la 2e), sinon un menu. */
    const FAMILIES = [
        ['checkbox', 'Une 3e réponse « je ne sais pas »', [['checkbox', 'Oui ou non'], ['yesno', 'Oui, non ou je ne sais pas']]],
        ['select', 'Plusieurs réponses possibles', [['select', 'Une seule réponse'], ['multi', 'Plusieurs réponses']]],
        ['person', 'Plusieurs personnes, chacune avec son rôle', [['person', 'Une personne'], ['people', 'Plusieurs personnes avec un rôle']]],
        ['longtext', 'Mise en forme (gras, italique, listes, liens)', [['longtext', 'Texte simple'], ['richtext', 'Texte mis en forme']]],
        ['place', 'Avec la date (où et quand)', [['place', 'Le lieu seul'], ['placedate', 'Le lieu et la date']]],
        ['date', 'Sorte de date', [['date', 'Une date (12 mai 1885, vers 1850…)'], ['years', 'Des années ou un siècle (1750–1780, XVIIIe)'], ['caldate', 'Un autre calendrier, converti (républicain, julien)']]],
        ['media', 'Comment les ajouter ?', [['media', '📎 Ajouter des fichiers (photos, vidéos, sons, PDF)'], ['file', '📄 Un fichier : PDF, scan, tableur (.xlsx, .ods, .csv)…'], ['mediapick', '🖼 Choisir un média déjà dans l’app'], ['voice', '🎙 Enregistrer au micro (ou un fichier son)']]],
    ];
    const familyOf = t => FAMILIES.find(x => x[2].some(v => v[0] === t)) || null;
    const headOf = t => familyOf(t)?.[0] || t;
    const isVariant = t => headOf(t) !== t;
    /** retirée de la palette (mais toujours déclarée) : une sorte fusionnée, ou register({hidden: true}) */
    const offPalette = d => !!d && (d.hidden === true || isVariant(d.type));
    /** le réglage de la famille dans l'Éditeur ; o.locked : déjà rempli → montré, pas changeable ; o.attr : l'attribut (data-be-variant) ;
     *  o.ok(sorte) : seulement les sortes permises (les sous-champs d'un 🔁 Groupe) */
    function variantHtml(f, o = {}) {
        const fam = familyOf(f?.type); if (!fam) return '';
        const list = fam[2].filter(v => v[0] === f.type || (get(v[0]) && (!o.ok || o.ok(v[0])))), attr = o.attr || 'data-be-variant', dis = o.locked ? ' disabled' : '';
        if (list.length < 2) return '';
        const note = o.locked ? `<small class="muted h-fx-varlock">🔒 ${esc(T('Déjà rempli sur des fiches : ce réglage reste tel quel pour ne rien perdre. Pour l’autre, ajoute un nouveau champ.'))}</small>` : '';
        if (list.length === 2) return `<label class="checkbox-line span-2 h-fx-variant"><input type="checkbox" ${attr} data-v-off="${esc(list[0][0])}" data-v-on="${esc(list[1][0])}" ${f.type === list[1][0] ? 'checked' : ''}${dis}> ${esc(T(fam[1]))}</label>${note ? `<p class="span-2 h-fx-varnote">${note}</p>` : ''}`;
        return `<label class="span-2 h-fx-variant">${esc(T(fam[1]))}<select ${attr}${dis}>${list.map(([k, l]) => `<option value="${esc(k)}" ${f.type === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>${note}</label>`;
    }
    /** la sorte choisie par l'élément du réglage (case ou menu) */
    const variantPick = el => (!el ? '' : el.type === 'checkbox' ? (el.checked ? el.dataset.vOn : el.dataset.vOff) : el.value);
    /** change la sorte d'un champ dans sa famille (jamais ailleurs) ; ses réglages de départ comblent ce qui manque, rien n'est effacé */
    function switchType(f, type) {
        if (!f || !type || f.type === type || headOf(type) !== headOf(f.type) || !get(type)) return false;
        f.type = type;
        let d = {}; try { d = def(type).defaults() || {}; } catch (_) { d = {}; }
        Object.entries(d).forEach(([k, v]) => { if (f[k] === undefined || f[k] === null || f[k] === '' || (Array.isArray(f[k]) && !f[k].length)) f[k] = v; });
        return true;
    }

    /* ═════════ 40. l'affichage conditionnel ═════════ */
    const COND_OPS = [['filled', 'est rempli'], ['empty', 'est vide'], ['checked', 'est coché (ou « Oui »)'], ['equals', 'vaut'], ['not', 'ne vaut pas']];
    const truthy = v => v === 1 || v === true || ['1', 'on', 'oui', 'yes', 'true'].includes(fold(v));
    const condWords = v => (Array.isArray(v) ? v : [v && typeof v === 'object' ? (v.text ?? Object.values(v).filter(x => typeof x !== 'object').join(' ')) : v]).map(x => fold(x));
    function condOk(f, data, fields) {
        const k = String(f?.condKey || ''); if (!k || k === f.key) return true;
        const src = arr(fields).find(x => x.key === k); if (!src) return true;
        const v = obj(data)[k], op = f.condOp || 'filled', want = fold(f.condVal);
        if (op === 'filled') return !isEmpty(src, v);
        if (op === 'empty') return isEmpty(src, v);
        if (op === 'checked') return truthy(v);
        const hit = condWords(v).includes(want);
        return op === 'not' ? !hit : hit;
    }

    /* ═════════ D. 40 le format attendu (le même calcul que champs_plus_format_error) ═════════ */
    const FMTS = [['', 'libre (tout est permis)'], ['digits', 'des chiffres seulement'], ['letters', 'des lettres seulement'], ['year', 'une année (1885)'], ['cote', 'une cote d’archives (3 E 45/12)'], ['mask', 'mon format à moi (masque simple)']];
    const formatable = f => { const R = def(f?.type); return R.fillable !== false && (R.formatable === true || (R.builtin && R.type === 'text')); };
    const maskRe = m => new RegExp('^' + [...String(m)].map(c => (c === '9' ? '\\d' : c === 'A' || c === 'a' ? '\\p{L}' : c === '*' ? '[\\p{L}\\d]' : c === ' ' ? '\\s?' : c.replace(/[\^$\\.*+?()[\]{}|/]/g, '\\$&'))).join('') + '$', 'u');
    const maskExample = m => { let d = 0, l = 0; return [...String(m)].map(c => (c === '9' || c === '*' ? String((d++ % 9) + 1) : c === 'A' || c === 'a' ? String.fromCharCode(65 + (l++ % 26)) : c)).join(''); };
    /** '' si la valeur a le format attendu (ou est vide), sinon un message clair */
    function formatError(f, v) {
        if (!f?.fmt || !['string', 'number'].includes(typeof v)) return '';
        const s = String(v).trim(); if (!s) return '';
        switch (f.fmt) {
            case 'digits': return /^\d+$/u.test(s) ? '' : T('Seulement des chiffres, par exemple 1885.');
            case 'letters': return /^\p{L}[\p{L}\s'’-]*$/u.test(s) ? '' : T('Seulement des lettres, par exemple MAZAUD.');
            case 'year': return /^\d{3,4}$/.test(s) ? '' : T('Une année, par exemple 1885.');
            case 'cote': return /^\d{1,4}\s?\p{L}{1,4}(\s?\d{1,6}([/.-]\d{1,6})*)?$/u.test(s) ? '' : T('Une cote d’archives, par exemple 3 E 45/12.');
            case 'mask': { const m = String(f.mask || ''); let ok = true; try { ok = !m || maskRe(m).test(s); } catch (_) { ok = true; }
                return ok ? '' : T('Le format attendu est « {mask} », par exemple {ex} (9 = un chiffre, A = une lettre, * = une lettre ou un chiffre).', {mask: m, ex: maskExample(m)}); }
        }
        return '';
    }
    const fmtHint = f => (f.fmt === 'mask' ? maskExample(f.mask || '') : {digits: '1885', letters: 'MAZAUD', year: '1885', cote: '3 E 45/12'}[f.fmt] || '');

    /* ═════════ D. 39 la couleur selon la valeur ═════════ */
    const COLOR_OPS = [['equals', 'vaut'], ['not', 'ne vaut pas'], ['contains', 'contient'], ['gt', 'est plus grand que'], ['lt', 'est plus petit que'], ['filled', 'est rempli']];
    const colorRules = f => { let r = f?.colorRules; if (typeof r === 'string') { try { r = JSON.parse(r); } catch (_) { r = []; } } return arr(r).filter(x => x && /^#[0-9a-f]{6}$/i.test(String(x.color || ''))).slice(0, 8); };
    const numOf = v => { if (typeof v === 'number') return v; const m = String(v ?? '').replace(/\s/g, '').match(/-?\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(',', '.')) : NaN; };
    /** la couleur de la première règle qui convient ('' sinon) */
    function colorFor(f, v, ctx = {}) {
        const rules = colorRules(f); if (!rules.length || isEmpty(f, v)) return '';
        let txt = ''; try { txt = fold(def(f.type).toText(f, v, ctx)); } catch (_) {}
        const words = [txt, ...condWords(v)];
        const hit = r => {
            const want = fold(r.val);
            switch (r.op) {
                case 'filled': return true;
                case 'not': return !words.includes(want);
                case 'contains': return !!want && words.some(w => w.includes(want));
                case 'gt': case 'lt': { const a = numOf(typeof v === 'object' ? txt : v), b = numOf(r.val); return Number.isFinite(a) && Number.isFinite(b) && (r.op === 'gt' ? a > b : a < b); }
                default: return words.includes(want);
            }
        };
        return (rules.find(hit)?.color || '').toLowerCase();
    }
    /** « 2026-12-12 14:05:00 » (UTC, SQLite) → « 12 décembre 2026 à 15:05 » dans le fuseau de l'écran */
    function stampText(raw, withTime = true) {
        const m = String(raw || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); if (!m) return '';
        const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
        const day = dateText({y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate()});
        return withTime ? T('{date} à {time}', {date: day, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`}) : day;
    }
    /** 38 · 39 : l'affichage d'une valeur, teinté par sa règle de couleur et marqué 🔒 une fois validé */
    function decorate(f, v, ctx, html) {
        const col = colorFor(f, v, ctx);
        if (col) html = `<span class="h-fx-tint" data-fx-tint="${col}" style="--fx-tint:${col}">${html}</span>`;
        const lk = f.lockable ? obj(obj(obj(ctx.entry).data)._locks)[f.key] : null;
        if (lk) { const t = T('Validé le {date}', {date: stampText(lk.at) || '?'}); html += ` <span class="h-fx-locked" data-fx-locked title="${esc(t)}" aria-label="${esc(t)}">🔒</span>`; }
        return html;
    }

    /* ═════════ la saisie (fenêtre « Remplir ») ═════════ */
    /** pose data-fx (et la largeur choisie) sur la première balise du morceau dessiné par la sorte */
    function mark(html, f, extraClass) {
        return String(html).replace(/^(\s*)<([a-z][a-z0-9]*)([^>]*)>/i, (m, sp, tag, attrs) => {
            const cls = [extraClass, f.width === 'full' ? 'h-fx-full' : f.width === 'half' ? 'h-fx-half' : ''].filter(Boolean).join(' ');
            let a = attrs;
            if (cls) a = /\bclass="/.test(a) ? a.replace(/\bclass="/, `class="${cls} `) : `${a} class="${cls}"`;
            return `${sp}<${tag}${a} data-fx="${esc(f.key)}" data-fx-type="${esc(f.type)}">`;
        });
    }
    function inputHtml(f, value, ctx = {}) {
        const R = def(f.type), name = `f_${f.key}`;
        if ((value === undefined || value === null) && R.defaultable && String(f.dflt ?? '') !== '' && !Number(ctx.entry?.id)) value = R.fromDefault(f, String(f.dflt));
        const req = f.required && R.requirable ? ' required' : '';
        const help = f.help && !R.noHelp ? `<small class="muted">${esc(f.help)}</small>` : '';
        const c = {...ctx, name, req, help};
        let html = R.valueEditorHtml(f, value, c);
        if (!html) return '';
        if (R.wraps) return mark(`<div class="h-fx${R.full ? ' span-2' : ''}"><span class="pk-lab">${esc(f.label)}</span>${help}${html}</div>`, f);
        return mark(html, f);
    }
    /** toutes les valeurs de la fenêtre ; missing = le premier champ obligatoire vide (et montré) */
    function readAll(form, fields, ctx = {}) {
        const data = {};
        arr(fields).forEach(f => {
            const R = def(f.type), name = `f_${f.key}`, box = form.querySelector(`[data-fx="${f.key}"]`) || form;
            let v; try { v = R.readValue(box, f, {...ctx, name, form}); } catch (e) { console.warn(e); v = undefined; }
            if (v !== undefined) data[f.key] = v;
        });
        // 🔒 38 : « ✔ Valider » / « 🔓 Déverrouiller » choisis dans la fenêtre (le serveur décide : champs_plus_locks_keep)
        const lock = [], unlock = [];
        arr(fields).forEach(f => { const st = form.querySelector(`[data-fx="${f.key}"]`)?.dataset.fxLockState; if (st === 'tolock') lock.push(f.key); if (st === 'unlocked') unlock.push(f.key); });
        if (lock.length) data._lock = lock;
        if (unlock.length) data._unlock = unlock;
        const missing = arr(fields).find(f => f.required && def(f.type).requirable && fillable(f) && condOk(f, data, fields) && isEmpty(f, data[f.key])) || null;
        return {data, missing, el: missing ? (form.querySelector(`[data-fx="${missing.key}"] [name="f_${missing.key}"]`) || form.querySelector(`[data-fx="${missing.key}"]`)) : null};
    }
    function bindForm(form, fields, ctx = {}) {
        if (!form || form.dataset.fxBound) return; form.dataset.fxBound = '1';
        arr(fields).forEach(f => { const box = form.querySelector(`[data-fx="${f.key}"]`); if (box) { try { def(f.type).bind?.(box, f, {...ctx, name: `f_${f.key}`, form}); } catch (e) { console.warn(e); } } });
        const refresh = () => {
            const {data} = readAll(form, fields, ctx);
            arr(fields).forEach(f => {
                const box = form.querySelector(`[data-fx="${f.key}"]`); if (!box) return;
                const ok = condOk(f, data, fields);
                box.hidden = !ok; box.classList.toggle('is-cond-off', !ok);
                box.querySelectorAll('input, select, textarea, button').forEach(el => {
                    const sc = el.closest('[data-fx-scope]'); if (sc && sc !== form && box.contains(sc)) return; // les lignes d'un 🔁 Groupe ont leurs propres conditions
                    if (!ok && !el.disabled) { el.disabled = true; el.dataset.fxOff = '1'; } else if (ok && el.dataset.fxOff) { el.disabled = false; delete el.dataset.fxOff; }
                });
                if (def(f.type).live) { try { def(f.type).live(box, f, data, fields); } catch (e) { console.warn(e); } }
            });
        };
        let tm = 0; const soon = () => { clearTimeout(tm); tm = setTimeout(refresh, 30); };
        ['input', 'change', 'picker-change', 'fx-change'].forEach(ev => form.addEventListener(ev, soon));
        refresh();
        arr(fields).forEach(f => { const box = form.querySelector(`[data-fx="${f.key}"]`); if (!box) return; try { if (f.fmt && formatable(f)) bindFormat(box, f); if (f.lockable && fillable(f) && !readOnly()) bindLock(box, f, ctx); } catch (e) { console.warn(e); } });
    }
    /** 40 : le message clair sous le champ, et la fenêtre ne s'enregistre pas tant que le format n'est pas bon (setCustomValidity) */
    function bindFormat(box, f) {
        const el = box.querySelector(`[name="f_${f.key}"]`); if (!el || el.type === 'hidden' || !el.setCustomValidity) return;
        if (!el.placeholder && fmtHint(f)) el.placeholder = fmtHint(f);
        el.insertAdjacentHTML('afterend', '<small class="h-fx-fmtmsg" data-fx-fmtmsg role="alert" hidden></small>');
        const msg = el.nextElementSibling;
        const check = show => { const err = formatError(f, el.value); el.setCustomValidity(err); el.classList.toggle('is-fmt-bad', !!err && show !== false); if (show !== false || !err) { msg.textContent = err; msg.hidden = !err; } };
        el.addEventListener('input', () => check(false)); el.addEventListener('change', () => check(true)); el.addEventListener('blur', () => check(true)); el.addEventListener('invalid', () => check(true));
        check(!!String(el.value).trim());
    }
    /** 38 : « ✔ Valider » / « 🔓 Déverrouiller » sous un champ verrouillable ; ↶ Annuler, jamais de question */
    function bindLock(box, f, ctx) {
        const at = obj(obj(obj(ctx.entry).data)._locks)[f.key]?.at;
        box.insertAdjacentHTML('beforeend', '<div class="h-fx-lockbar" data-fx-lockbar></div>');
        const bar = box.lastElementChild;
        const inputs = () => [...box.querySelectorAll('input, select, textarea, button, [contenteditable]')].filter(el => !bar.contains(el));
        const freeze = on => inputs().forEach(el => {
            if (el.matches('[contenteditable]')) { if (on && el.isContentEditable) { el.contentEditable = 'false'; el.dataset.fxLocked = '1'; } else if (!on && el.dataset.fxLocked) { el.contentEditable = 'true'; delete el.dataset.fxLocked; } return; }
            if (on && !el.disabled) { el.disabled = true; el.dataset.fxLocked = '1'; } else if (!on && el.dataset.fxLocked) { el.disabled = false; delete el.dataset.fxLocked; }
        });
        const draw = st => {
            box.dataset.fxLockState = st; box.classList.toggle('is-fx-locked', st === 'locked' || st === 'tolock'); freeze(st === 'locked' || st === 'tolock');
            bar.innerHTML = st === 'locked' ? `<span>🔒 ${esc(T('Validé le {date}', {date: stampText(at) || '?'}))}</span> <button type="button" class="button small secondary" data-fx-unlock>🔓 ${esc(T('Déverrouiller'))}</button>`
                : st === 'tolock' ? `<span>🔒 ${esc(T('Validé : verrouillé à l’enregistrement'))}</span>`
                : `<button type="button" class="button small secondary" data-fx-validate>✔ ${esc(T('Valider'))}</button> <small class="muted">${esc(st === 'unlocked' ? T('Déverrouillé : tu peux le changer.') : T('Une fois validé, ce champ ne change plus sans « 🔓 Déverrouiller ».'))}</small>`;
        };
        const undo = (msg, back, again) => { if (A().undoToast) A().undoToast(msg, {undo: back, redo: again}); else A().toast?.(msg); };
        bar.addEventListener('click', e => {
            if (e.target.closest('[data-fx-validate]')) {
                const before = box.dataset.fxLockState, form = box.closest('form') || box;
                let v; try { v = def(f.type).readValue(box, f, {...ctx, name: `f_${f.key}`, form}); } catch (_) { v = undefined; }
                if (isEmpty(f, v)) { const el = inputs()[0]; const m = T('Remplis d’abord « {name} ».', {name: f.label}); if (el && window.LCNDA_UI?.fail) window.LCNDA_UI.fail(el, m); else A().toast?.(m, 'error'); return; }
                draw('tolock'); undo(T('« {name} » validé : il sera verrouillé à l’enregistrement.', {name: f.label}), () => draw(before), () => draw('tolock'));
            } else if (e.target.closest('[data-fx-unlock]')) {
                draw('unlocked'); undo(T('« {name} » déverrouillé.', {name: f.label}), () => draw('locked'), () => draw('unlocked'));
            }
        });
        draw(at ? 'locked' : 'open');
    }
    const valueHtml = (f, v, ctx = {}) => { try { const h = def(f.type).renderHtml(f, v, ctx) || ''; return h ? decorate(f, v, ctx, h) : ''; } catch (e) { console.warn(e); return ''; } };
    const text = (f, v, ctx = {}) => { try { return String(def(f.type).toText(f, v, ctx) || ''); } catch (e) { console.warn(e); return ''; } };

    /* ═════════ 39. les réglages communs d'un champ, dans l'Éditeur de blocs ═════════ */
    document.addEventListener('change', e => {
        const k = e.target?.closest?.('[data-be="condKey"]'); if (!k) return;
        const more = k.closest('.h-fx-beh')?.querySelector('[data-fx-condmore]'); if (more) more.hidden = !k.value;
    });
    function settingsHtml(f, fields) {
        const R = def(f.type);
        const help = R.noHelp ? '' : `<label>Aide <small>(facultatif)</small><input data-be="help" value="${esc(f.help || '')}" placeholder="Exemple de ce qu’il faut écrire"></label>`;
        const req = R.requirable && R.fillable !== false ? `<label class="checkbox-line"><input type="checkbox" data-be="required" ${f.required ? 'checked' : ''}> Obligatoire</label>` : '';
        const others = arr(fields).filter(x => x.key !== f.key && fillable(x));
        const dflt = R.defaultable ? `<label>${esc(T('Valeur par défaut'))} <small>(${esc(T('facultatif'))})</small><input data-be="dflt" value="${esc(f.dflt || '')}" placeholder="${esc(T(R.dfltHint || 'Déjà écrite quand on remplit'))}"></label>` : '';
        const width = R.fillable !== false ? `<label>${esc(T('Largeur'))}<select data-be="width">${[['', 'comme la sorte le veut'], ['half', 'demi-largeur'], ['full', 'pleine largeur']].map(([k, l]) => `<option value="${k}" ${(f.width || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>` : '';
        const cond = others.length ? `<label>${esc(T('Afficher ce champ'))}<select data-be="condKey"><option value="">${esc(T('toujours'))}</option>${others.map(o => `<option value="${esc(o.key)}" ${f.condKey === o.key ? 'selected' : ''}>${esc(T('seulement si « {name} »…', {name: o.label}))}</option>`).join('')}</select></label>
            <span class="h-fx-condmore" data-fx-condmore ${f.condKey ? '' : 'hidden'}><label>…<select data-be="condOp">${COND_OPS.map(([k, l]) => `<option value="${k}" ${(f.condOp || 'filled') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
            <label>${esc(T('Valeur'))} <small>(${esc(T('pour « vaut »'))})</small><input data-be="condVal" value="${esc(f.condVal || '')}" placeholder="${esc(T('Oui, mariage…'))}"></label></span>` : '';
        const more = dflt + width + cond;
        const open = f.dflt || f.width || f.condKey;
        return help + req + (more ? `<details class="span-2 h-fx-beh"${open ? ' open' : ''}><summary>⚙️ ${esc(T('Plus de réglages : valeur par défaut, largeur, affichage'))}</summary><div class="form-grid">${more}</div></details>` : '') + settingsHtmlD(f) + hookHtml('settingsExtra', f, fields); // G : 🔗 lié à… (heritage-champs-toutfaits.js)
    }
    /** un crochet posé par un autre fichier (LCNDA_FIELDS.settingsExtra, paletteExtra…) : son HTML, '' sinon */
    const hookHtml = (name, ...a) => { try { const fn = window.LCNDA_FIELDS?.[name]; return typeof fn === 'function' ? String(fn(...a) || '') : ''; } catch (e) { console.warn(e); return ''; } };
    /* ═════════ D. 38 verrou · 39 couleur selon la valeur · 40 format attendu, dans l'Éditeur de blocs ═════════ */
    const crRow = r => `<li class="h-fx-crrow" data-fx-crrow data-color="${esc(r.color)}"><span class="h-fx-crif">${esc(T('Si la valeur'))}</span><select data-fx-crop aria-label="${esc(T('Condition'))}">${COLOR_OPS.map(([k, l]) => `<option value="${k}" ${(r.op || 'equals') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>
        <input data-fx-crval value="${esc(r.val || '')}" maxlength="80" placeholder="${esc(T('Oui, 1885…'))}" aria-label="${esc(T('Valeur'))}"><span class="h-fx-crcol" data-fx-crcolor aria-label="${esc(T('Couleur'))}"></span><button type="button" class="icon-button" data-fx-crdel title="${esc(T('Retirer cette règle'))}" aria-label="${esc(T('Retirer cette règle'))}">🗑</button></li>`;
    function settingsHtmlD(f) {
        const R = def(f.type); if (R.fillable === false) return '';
        const rules = colorRules(f);
        const lock = `<label class="checkbox-line span-2"><input type="checkbox" data-be="lockable" ${f.lockable ? 'checked' : ''}> 🔒 ${esc(T('Verrouillé une fois validé'))} <small class="muted">(${esc(T('« ✔ Valider » dans la fenêtre « Remplir », puis « 🔓 Déverrouiller » pour le changer'))})</small></label>`;
        const fmt = formatable(f) ? `<label>${esc(T('Format attendu'))}<select data-be="fmt">${FMTS.map(([k, l]) => `<option value="${k}" ${(f.fmt || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
            <label data-fx-maskwrap ${f.fmt === 'mask' ? '' : 'hidden'}>${esc(T('Mon format'))} <small>(${esc(T('9 = un chiffre, A = une lettre, * = l’un ou l’autre'))})</small><input data-be="mask" value="${esc(f.mask || '')}" maxlength="40" placeholder="AA-999"></label>` : '';
        const col = `<div class="span-2 h-fx-cr" data-fx-cr><span class="pk-lab">🎨 ${esc(T('Couleur selon la valeur'))}</span><small class="muted">${esc(T('Sur la fiche, la valeur prend la couleur de la première règle qui convient.'))}</small>
            <input type="hidden" data-be="colorRules" value="${esc(JSON.stringify(rules))}"><ol class="h-fx-crlist" data-fx-crlist>${rules.map(crRow).join('')}</ol>
            <p class="h-fx-cradd"><button type="button" class="button small secondary" data-fx-cradd>＋ ${esc(T('Une règle de couleur'))}</button></p></div>`;
        const open = f.lockable || f.fmt || rules.length;
        return `<details class="span-2 h-fx-beh h-fx-behd" data-fx-behd${open ? ' open' : ''}><summary>🔒 ${esc(T('Validation, format attendu, couleur selon la valeur'))}</summary><div class="form-grid">${lock}${fmt}${col}</div></details>`;
    }
    // les pastilles de couleur : toujours celles de l'app (UI.colorField), posées dès que la ligne de règle apparaît
    const mountColors = () => { const U = window.LCNDA_UI; if (!U?.colorField) return; document.querySelectorAll('[data-fx-crcolor]:not([data-done])').forEach(slot => { slot.dataset.done = '1'; const li = slot.closest('[data-fx-crrow]'); const w = U.colorField({value: li?.dataset.color || '#ffd966', compact: true}); w.input.setAttribute('aria-label', T('Couleur')); slot.appendChild(w); }); };
    let mountTm = 0;
    if (typeof MutationObserver !== 'undefined') new MutationObserver(() => { if (mountTm) return; mountTm = requestAnimationFrame(() => { mountTm = 0; if (document.querySelector('[data-fx-crcolor]:not([data-done])')) mountColors(); }); }).observe(document.documentElement, {childList: true, subtree: true});
    const crSync = box => {
        const rules = [...box.querySelectorAll('[data-fx-crrow]')].map(li => { const c = String(li.querySelector('.ui-color input')?.value || li.dataset.color || '').toLowerCase(); li.dataset.color = c;
            return {op: li.querySelector('[data-fx-crop]').value, val: li.querySelector('[data-fx-crval]').value.trim(), color: c}; }).filter(r => /^#[0-9a-f]{6}$/.test(r.color));
        const h = box.querySelector('[data-be="colorRules"]'); if (!h) return; h.value = JSON.stringify(rules); h.dispatchEvent(new Event('input', {bubbles: true}));
    };
    const CR_COLORS = ['#ffd966', '#b6e3b6', '#f4b6b6', '#b6d4f4', '#e0c3f4', '#f9cb9c'];
    document.addEventListener('click', e => {
        const box = e.target.closest?.('[data-fx-cr]'); if (!box) return;
        if (e.target.closest('[data-fx-cradd]')) { const list = box.querySelector('[data-fx-crlist]'); list.insertAdjacentHTML('beforeend', crRow({op: 'equals', val: '', color: CR_COLORS[list.children.length % CR_COLORS.length]})); mountColors(); crSync(box); list.lastElementChild.querySelector('[data-fx-crval]')?.focus(); return; }
        const del = e.target.closest('[data-fx-crdel]'); if (!del) return;
        const li = del.closest('[data-fx-crrow]'), list = li.parentElement, at = [...list.children].indexOf(li);
        li.remove(); crSync(box);
        const back = () => { list.insertBefore(li, list.children[at] || null); crSync(box); };
        if (A().undoToast) A().undoToast(T('Règle de couleur retirée.'), {undo: back, redo: () => { li.remove(); crSync(box); }}); else A().toast?.(T('Règle de couleur retirée.'));
    });
    ['input', 'change'].forEach(ev => document.addEventListener(ev, e => { const box = e.target.closest?.('[data-fx-cr]'); if (box && !e.target.matches('[data-be]')) crSync(box); }));
    document.addEventListener('change', e => { const k = e.target?.closest?.('[data-be="fmt"]'); if (!k) return; const w = k.closest('.form-grid')?.querySelector('[data-fx-maskwrap]'); if (w) w.hidden = k.value !== 'mask'; });

    /* ═════════ la palette rangée en catégories, 🔍 et « ⚙ Ranger » ═════════ */
    const okId = v => typeof v === 'string' && /^[a-z0-9_]{1,30}$/.test(v);
    const cleanName = (v, n = 40) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
    function load() {
        let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { o = {}; }
        const ids = a => [...new Set(arr(a).filter(okId))].slice(0, 200);
        const own = arr(o.own).filter(c => c && okId(c.id) && cleanName(c.name)).slice(0, 30).map(c => ({id: c.id, name: cleanName(c.name), icon: cleanName(c.icon, 16) || '📁'}));
        const at = {}; Object.entries(obj(o.at)).forEach(([k, v]) => { if (okId(k) && okId(v)) at[k] = v; });
        const order = {}; Object.entries(obj(o.order)).forEach(([k, v]) => { if (okId(k)) order[k] = ids(v); });
        const st = {cats: ids(o.cats), own, hideCats: ids(o.hideCats), hide: ids(o.hide), at, order, closed: ids(o.closed), showHidden: !!o.showHidden, fus: 1};
        if (!o.fus) fuseArrangement(st); // un rangement d'avant la fusion des doublons : ses sortes fusionnées passent à leur tête
        return st;
    }
    /** le rangement enregistré nommait une sorte fusionnée : la tête prend sa place (ordre, catégorie), et reste visible si l'une d'elles l'était */
    function fuseArrangement(st) {
        FAMILIES.forEach(([head, , list]) => {
            const vs = list.map(v => v[0]).filter(t => t !== head), named = t => st.hide.includes(t) || st.at[t] || Object.values(st.order).some(o => o.includes(t));
            if (!vs.some(named)) return;
            if (st.hide.includes(head) && vs.some(t => !st.hide.includes(t))) st.hide = st.hide.filter(t => t !== head);
            if (!st.at[head]) { const v = vs.find(t => st.at[t]); if (v) st.at[head] = st.at[v]; }
            Object.keys(st.order).forEach(c => { const o = st.order[c]; if (o.includes(head)) return; const i = o.findIndex(t => vs.includes(t)); if (i >= 0) o.splice(i, 0, head); });
        });
        const gone = t => isVariant(t);
        st.hide = st.hide.filter(t => !gone(t)); Object.keys(st.at).forEach(t => { if (gone(t)) delete st.at[t]; }); Object.keys(st.order).forEach(c => { st.order[c] = st.order[c].filter(t => !gone(t)); });
        return st;
    }
    function save(st) {
        try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) {}
        document.dispatchEvent(new CustomEvent('lcnda-fields-arranged'));
    }
    /** l'arrangement retenu : [{id, icon, name, own, hidden, types: [{def, hidden}]}] */
    function arrange(st = load()) {
        const base = [...CATS.map(([id, icon, name]) => ({id, icon, name: T(name), own: false})), ...st.own.map(c => ({...c, own: true}))];
        const pos = id => { const i = st.cats.indexOf(id); return i < 0 ? 1000 + base.findIndex(c => c.id === id) : i; };
        const cats = base.sort((a, b) => pos(a.id) - pos(b.id)).map(c => ({...c, hidden: st.hideCats.includes(c.id), types: []}));
        const types = [...TYPES.values()];
        types.forEach((d, i) => {
            if (offPalette(d)) return; // fusionnée dans une autre sorte (ou cachée) : toujours déclarée, plus dans la palette
            const want = st.at[d.type], c = cats.find(x => x.id === want) || cats.find(x => x.id === d.cat) || cats[0];
            c.types.push({def: d, hidden: st.hide.includes(d.type), i});
        });
        cats.forEach(c => { const o = st.order[c.id] || []; const p = t => { const i = o.indexOf(t.def.type); return i < 0 ? 1000 + t.i : i; }; c.types.sort((a, b) => p(a) - p(b)); });
        return cats;
    }
    function paletteHtml() {
        const st = load(), cats = arrange(st), show = st.showHidden;
        const more = t => (familyOf(t.def.type)?.[2] || []).filter(v => v[0] !== t.def.type).map(v => { const d = get(v[0]); return `${T(v[1])} ${v[1]}${d ? ` ${T(d.label)} ${T(d.help)} ${d.label} ${d.help}` : ''}`; }).join(' '); // 🔍 « voix », « julien », « rôle »… trouvent la tête
        const btn = t => `<button type="button" class="button small secondary${t.hidden ? ' is-fp-hidden' : ''}" data-be-add="${esc(t.def.type)}" title="${esc(T(t.def.help))}" data-fp-txt="${esc(fold(`${T(t.def.label)} ${T(t.def.help)} ${t.def.label} ${t.def.help} ${more(t)}`))}">${esc(t.def.icon)} ${esc(T(t.def.label))}${t.hidden ? ' <small aria-hidden="true">🙈</small>' : ''}</button>`;
        const hiddenCount = cats.reduce((n, c) => n + (c.hidden ? c.types.length : c.types.filter(t => t.hidden).length), 0);
        const groups = cats.map(c => {
            const list = c.types.filter(t => show || (!t.hidden && !c.hidden));
            if (!list.length || (c.hidden && !show)) return '';
            return `<details class="h-fp-cat${c.hidden ? ' is-fp-hidden' : ''}" data-fp-cat="${esc(c.id)}" ${st.closed.includes(c.id) ? '' : 'open'}><summary><span class="h-fp-cat-ico" aria-hidden="true">${esc(c.icon)}</span> ${esc(c.name)} <small class="muted">${list.length}</small>${c.hidden ? ' <small aria-hidden="true">🙈</small>' : ''}</summary><div class="h-be-palette">${list.map(btn).join('')}</div></details>`;
        }).join('');
        return `<div class="h-fp" data-fp><div class="h-fp-bar"><label class="h-fp-search"><span class="sr-only">${esc(T('Chercher une sorte de champ'))}</span><input type="search" data-fp-q placeholder="${esc(T('🔍 Chercher une sorte de champ (nom, à quoi elle sert)…').replace(/^🔍\s*/u, ''))}" autocomplete="off"></label>
            ${readOnly() ? '' : `<button type="button" class="button small secondary" data-fp-ranger>⚙️ ${esc(T('Ranger'))}</button>`}
            ${hiddenCount || show ? `<label class="checkbox-line h-fp-showhidden"><input type="checkbox" data-fp-showhidden ${show ? 'checked' : ''}> ${esc(T('Afficher les masquées'))} <small class="muted">(${hiddenCount})</small></label>` : ''}</div>
            <p class="muted" data-fp-none hidden>${esc(T('Aucune sorte de champ ne correspond.'))}</p>${groups}${hookHtml('paletteExtra')}</div>`; // G : 📦 Tout faits (heritage-champs-toutfaits.js)
    }
    /** box = l'élément [data-fp] ; onAdd(type) au clic sur une sorte ; la palette se redessine seule après « ⚙ Ranger » */
    function bindPalette(box, onAdd) {
        if (!box) return;
        const filter = () => {
            const q = fold(box.querySelector('[data-fp-q]')?.value || ''); let any = false;
            box.querySelectorAll('[data-fp-cat]').forEach(g => {
                let n = 0; g.querySelectorAll('[data-be-add]').forEach(b => { const ok = !q || q.split(' ').every(w => b.dataset.fpTxt.includes(w)); b.hidden = !ok; if (ok) n++; });
                g.hidden = !n; if (q && n) g.open = true; any = any || !!n;
            });
            const none = box.querySelector('[data-fp-none]'); if (none) none.hidden = any;
        };
        box.addEventListener('input', e => { if (e.target.matches('[data-fp-q]')) filter(); });
        box.addEventListener('keydown', e => { if (e.target.matches('[data-fp-q]') && e.key === 'Enter') { e.preventDefault(); const first = [...box.querySelectorAll('[data-be-add]')].find(b => !b.hidden && !b.closest('[hidden]')); first?.click(); } });
        box.addEventListener('click', e => {
            const add = e.target.closest('[data-be-add]'); if (add) { onAdd?.(add.dataset.beAdd); return; }
            if (e.target.closest('[data-fp-ranger]')) openRanger(() => { const nb = document.querySelector('[data-fp]'); if (nb) { const q = nb.querySelector('[data-fp-q]')?.value || ''; const holder = nb.parentElement; nb.outerHTML = paletteHtml(); const fresh = holder.querySelector('[data-fp]'); bindPalette(fresh, onAdd); if (q) { fresh.querySelector('[data-fp-q]').value = q; fresh.querySelector('[data-fp-q]').dispatchEvent(new Event('input', {bubbles: true})); } } });
        });
        box.addEventListener('change', e => {
            if (!e.target.matches('[data-fp-showhidden]')) return;
            const st = load(); st.showHidden = e.target.checked; save(st);
            const holder = box.parentElement; box.outerHTML = paletteHtml(); bindPalette(holder.querySelector('[data-fp]'), onAdd);
        });
        box.querySelectorAll('[data-fp-cat]').forEach(g => g.addEventListener('toggle', () => { if (box.querySelector('[data-fp-q]')?.value) return; const st = load(); const id = g.dataset.fpCat; st.closed = g.open ? st.closed.filter(x => x !== id) : [...new Set([...st.closed, id])]; save(st); }));
    }

    /* ═════════ ⚙ Ranger : la fenêtre ═════════ */
    const undo = (msg, before, after, redraw) => {
        const put = s => { save(s); redraw(); };
        if (A().undoToast) A().undoToast(msg, {undo: () => put(before), redo: () => put(after)}); else A().toast?.(msg);
    };
    const clone = o => JSON.parse(JSON.stringify(o));
    function rangerBody(st) {
        const cats = arrange(st);
        const catOpts = cur => cats.map(c => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('');
        const mini = (attrs, txt, title, dis = false) => `<button type="button" class="icon-button" ${attrs} title="${esc(title)}" aria-label="${esc(title)}"${dis ? ' disabled' : ''}>${txt}</button>`;
        return `<p class="muted">${esc(T('Glisse avec ⠿ ou utilise ↑ ↓ pour changer l’ordre. Une sorte masquée reste dans « Afficher les masquées ». Une sorte ajoutée plus tard va dans sa catégorie de départ.'))}</p>
            <div class="h-fr-list" data-fr-list>${cats.map((c, ci) => `<section class="h-fr-cat${c.hidden ? ' is-fp-hidden' : ''}" data-fr-cat="${esc(c.id)}">
                <div class="h-fr-row h-fr-cathead" draggable="true" data-fr-drag="cat:${esc(c.id)}"><span class="h-fr-grip" aria-hidden="true">⠿</span><strong>${esc(c.icon)} ${esc(c.name)}</strong> <small class="muted">${c.types.length}</small>
                    <span class="h-row-actions">${mini(`data-fr-cup="${esc(c.id)}"`, '↑', T('Monter'), !ci)}${mini(`data-fr-cdown="${esc(c.id)}"`, '↓', T('Descendre'), ci === cats.length - 1)}
                    ${mini(`data-fr-chide="${esc(c.id)}"`, c.hidden ? '🙈' : '👁', c.hidden ? T('Afficher cette catégorie') : T('Masquer cette catégorie'))}
                    ${c.own ? mini(`data-fr-cren="${esc(c.id)}"`, '✎', T('Renommer')) + mini(`data-fr-cdel="${esc(c.id)}"`, '🗑', T('Supprimer ma catégorie')) : ''}</span></div>
                <ul class="h-fr-types">${c.types.map((t, ti) => `<li class="h-fr-row${t.hidden ? ' is-fp-hidden' : ''}" draggable="true" data-fr-drag="type:${esc(t.def.type)}" data-fr-type="${esc(t.def.type)}"><span class="h-fr-grip" aria-hidden="true">⠿</span><span class="h-fr-name">${esc(t.def.icon)} ${esc(T(t.def.label))}</span>
                    <span class="h-row-actions">${mini(`data-fr-tup="${esc(t.def.type)}"`, '↑', T('Monter'), !ti)}${mini(`data-fr-tdown="${esc(t.def.type)}"`, '↓', T('Descendre'), ti === c.types.length - 1)}
                    ${mini(`data-fr-thide="${esc(t.def.type)}"`, t.hidden ? '🙈' : '👁', t.hidden ? T('Afficher cette sorte') : T('Masquer cette sorte'))}
                    <select data-fr-move="${esc(t.def.type)}" aria-label="${esc(T('Ranger dans la catégorie'))}" title="${esc(T('Ranger dans la catégorie'))}">${catOpts(c.id)}</select></span></li>`).join('') || `<li class="muted h-fr-empty">${esc(T('Vide : glisse une sorte ici.'))}</li>`}</ul></section>`).join('')}</div>
            <div class="h-fr-new"><label>${esc(T('Nouvelle catégorie'))}<span class="h-fr-newrow"><input data-fr-newicon value="📁" maxlength="16" class="h-be-icon" aria-label="${esc(T('Icône'))}"><input data-fr-newname maxlength="40" placeholder="${esc(T('Mes champs de recensement…'))}"></span></label><button type="button" class="button small" data-fr-new>＋ ${esc(T('Créer ma catégorie'))}</button></div>
            <p class="h-fr-reset"><button type="button" class="button small secondary" data-fr-reset>↺ ${esc(T('Revenir au rangement d’origine'))}</button></p>`;
    }
    function openRanger(onChange) {
        if (readOnly()) return null;
        const open = ext.openDialog || A().openDialog;
        let dlg = null;
        const draw = () => { const b = dlg?.querySelector('[data-fr-body]'); if (b) b.innerHTML = rangerBody(load()); onChange?.(); };
        const change = (fn, msg) => { const before = load(), st = clone(before); if (fn(st) === false) return; save(st); draw(); if (msg) undo(msg, before, clone(st), draw); };
        const catIds = () => arrange().map(c => c.id);
        const typeIds = cat => (arrange().find(c => c.id === cat)?.types || []).map(t => t.def.type);
        const catOfType = t => arrange().find(c => c.types.some(x => x.def.type === t))?.id;
        const moveCat = (id, delta) => change(st => { const ids = catIds(), i = ids.indexOf(id), j = i + delta; if (i < 0 || j < 0 || j >= ids.length) return false; [ids[i], ids[j]] = [ids[j], ids[i]]; st.cats = ids; });
        const moveType = (t, delta) => change(st => { const c = catOfType(t), ids = typeIds(c), i = ids.indexOf(t), j = i + delta; if (i < 0 || j < 0 || j >= ids.length) return false; [ids[i], ids[j]] = [ids[j], ids[i]]; st.order[c] = ids; });
        const placeType = (t, cat, before = '') => change(st => { const from = catOfType(t); const ids = typeIds(cat).filter(x => x !== t); const i = before ? ids.indexOf(before) : -1; ids.splice(i < 0 ? ids.length : i, 0, t); st.order[cat] = ids; if (from && from !== cat) st.order[from] = typeIds(from).filter(x => x !== t); if (get(t)?.cat === cat) delete st.at[t]; else st.at[t] = cat; });
        const body = `<div class="h-fr" data-fr-body data-dnd-off data-ord-off>${rangerBody(load())}</div>`; // ⠿ et ↑ ↓ à nous (heritage-dnd.js n'y touche pas)
        dlg = open({eyebrow: T('ÉDITEUR DE BLOCS'), title: `⚙️ ${T('Ranger les sortes de champs')}`, body, wide: true, submitLabel: T('Fermer'), onSubmit: () => true,
            onOpen: d => {
                d.classList.add('h-fr-dlg');
                d.addEventListener('click', e => {
                    const b = e.target.closest('button'); if (!b || !b.closest('[data-fr-body]')) return;
                    const ds = b.dataset;
                    if (ds.frCup) moveCat(ds.frCup, -1);
                    else if (ds.frCdown) moveCat(ds.frCdown, 1);
                    else if (ds.frTup) moveType(ds.frTup, -1);
                    else if (ds.frTdown) moveType(ds.frTdown, 1);
                    else if (ds.frChide) change(st => { st.hideCats = st.hideCats.includes(ds.frChide) ? st.hideCats.filter(x => x !== ds.frChide) : [...st.hideCats, ds.frChide]; });
                    else if (ds.frThide) change(st => { st.hide = st.hide.includes(ds.frThide) ? st.hide.filter(x => x !== ds.frThide) : [...st.hide, ds.frThide]; });
                    else if (ds.frCren !== undefined && ds.frCren) {
                        const row = b.closest('.h-fr-cathead'), c = load().own.find(x => x.id === ds.frCren); if (!row || !c) return;
                        row.querySelector('strong').outerHTML = `<span class="h-fr-renrow"><input data-fr-renicon value="${esc(c.icon)}" maxlength="16" class="h-be-icon" aria-label="${esc(T('Icône'))}"><input data-fr-renname value="${esc(c.name)}" maxlength="40" aria-label="${esc(T('Nom de la catégorie'))}"><button type="button" class="button small" data-fr-renok="${esc(c.id)}">✓ ${esc(T('OK'))}</button></span>`;
                        row.querySelector('[data-fr-renname]').select();
                    } else if (ds.frRenok) {
                        const row = b.closest('.h-fr-cathead'), name = cleanName(row.querySelector('[data-fr-renname]').value), icon = cleanName(row.querySelector('[data-fr-renicon]').value, 16) || '📁';
                        if (!name) return window.LCNDA_UI?.fail?.(row.querySelector('[data-fr-renname]'), T('Donne un nom à la catégorie.'));
                        change(st => { const c = st.own.find(x => x.id === ds.frRenok); if (!c) return false; c.name = name; c.icon = icon; });
                    } else if (ds.frCdel) {
                        const c = load().own.find(x => x.id === ds.frCdel); if (!c) return;
                        change(st => { st.own = st.own.filter(x => x.id !== c.id); st.cats = st.cats.filter(x => x !== c.id); st.hideCats = st.hideCats.filter(x => x !== c.id); delete st.order[c.id]; Object.keys(st.at).forEach(t => { if (st.at[t] === c.id) delete st.at[t]; }); }, T('Catégorie « {name} » supprimée : ses sortes retournent dans leur catégorie de départ.', {name: c.name}));
                    } else if (b.matches('[data-fr-new]')) {
                        const box = b.closest('.h-fr-new'), name = cleanName(box.querySelector('[data-fr-newname]').value), icon = cleanName(box.querySelector('[data-fr-newicon]').value, 16) || '📁';
                        if (!name) return window.LCNDA_UI?.fail?.(box.querySelector('[data-fr-newname]'), T('Donne un nom à la catégorie.'));
                        change(st => { const id = 'u_' + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 5); st.own.push({id, name, icon}); st.cats = [...catIds(), id]; });
                    } else if (b.matches('[data-fr-reset]')) {
                        change(st => { Object.assign(st, {cats: [], hideCats: [], hide: [], at: {}, order: {}, closed: []}); }, T('Rangement d’origine remis (tes catégories restent, vides).'));
                    }
                });
                d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-fr-newname], [data-fr-renname]')) { e.preventDefault(); (e.target.closest('.h-fr-new')?.querySelector('[data-fr-new]') || e.target.closest('.h-fr-cathead')?.querySelector('[data-fr-renok]'))?.click(); } });
                d.addEventListener('change', e => { const m = e.target.closest('[data-fr-move]'); if (m) placeType(m.dataset.frMove, m.value); });
                // ⠿ glisser : une catégorie avant une autre ; une sorte avant une autre (même dans une autre catégorie) ou au bout d'une catégorie
                let drag = '';
                d.addEventListener('dragstart', e => { const r = e.target.closest?.('[data-fr-drag]'); if (!r) return; drag = r.dataset.frDrag; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', drag); } catch (_) {} r.classList.add('is-dragging'); });
                d.addEventListener('dragend', () => { drag = ''; d.querySelectorAll('.is-dragging, .is-drop').forEach(x => x.classList.remove('is-dragging', 'is-drop')); });
                d.addEventListener('dragover', e => { if (!drag) return; const r = e.target.closest?.('[data-fr-cat]'); if (!r) return; e.preventDefault(); d.querySelectorAll('.is-drop').forEach(x => x.classList.remove('is-drop')); (e.target.closest('[data-fr-drag]') || r).classList.add('is-drop'); });
                d.addEventListener('drop', e => {
                    if (!drag) return; e.preventDefault(); const [kind, id] = drag.split(':'); drag = '';
                    const sec = e.target.closest('[data-fr-cat]'); if (!sec) return; const target = e.target.closest('[data-fr-drag]');
                    if (kind === 'cat') { const to = sec.dataset.frCat; if (to === id) return; change(st => { const ids = catIds().filter(x => x !== id); ids.splice(ids.indexOf(to), 0, id); st.cats = ids; }); }
                    else { const before = target?.dataset.frType && target.dataset.frType !== id ? target.dataset.frType : ''; placeType(id, sec.dataset.frCat, before); }
                });
            }});
        return dlg;
    }

    window.LCNDA_FIELDS = {register, get, has: t => TYPES.has(t), all: () => [...TYPES.values()], types: () => [...TYPES.keys()], def,
        inputHtml, readAll, bindForm, valueHtml, text, condOk, isEmpty, fillable, settingsHtml, mark,
        paletteHtml, bindPalette, arrange, openRanger, load, save, CATS, KEY, COND_OPS,
        esc, T, fold, arr, obj, nf, plural, parseDate, dateText, durationText, emptyVal, readOnly,
        formatError, formatable, FMTS, colorFor, colorRules, COLOR_OPS, stampText, decorate, // D (36-40)
        FAMILIES, familyOf, headOf, isVariant, offPalette, variantHtml, variantPick, switchType}; // fusion des doublons
})();
