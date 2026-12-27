'use strict';
/**
 * 🌐 Les dates et les nombres dans la langue de l'écran, et des exemples (dates, heures, durées) que l'app sait lire.
 *   node tests/test-dates-langues.js     (sans navigateur ni PHP, quelques secondes)
 *  1. « Je ne comprends pas cette date (exemples : …) » : dans les 32 langues, chaque exemple donné est redonné au lecteur qui vient
 *     de refuser la date (les messages de lecteurs(), leurs lecteurs, leur vrai code) : il doit le comprendre, et y lire la même date
 *     qu'en français ; les autres exemples à taper (cases, consignes, messages : EXEMPLES) et ceux de l'aide restent en français dans
 *     les 32 langues, ou se lisent pareil ;
 *  2. LCNDA_I18N.intlLocale() sans code : la langue de l'écran, comme locale() (elle rendait toujours « fr-FR ») ;
 *  3. les vrais écrans dessinés dans les 32 langues : compte à rebours, ancêtres près d'ici, lieux à photographier (tableau de bord),
 *     parts et montants d'une succession, épaisseur du trait, horloge du haut, pays des anciens noms de lieux. En français, rien n'a changé ;
 *  4. les exemples écrits dans le code (pas dans le dictionnaire) : la page ne les retraduit pas (data-i18n-off), avec le dictionnaire entier.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const JS = path.join(__dirname, '..', 'assets/js');
const I = require('../assets/js/app-i18n.js');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', String(e && e.message || e).split('\n').slice(0, 12).join('\n  ')); } };

/** une page vide : ce que ces fichiers demandent au chargement, rien de plus (comme tests/test-dates-juillet.js) */
function page(app = {}, more = {}) {
    const el = () => ({addEventListener() {}, append() {}, appendChild() {}, remove() {}, setAttribute() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null, dataset: {}, style: {setProperty() {}, removeProperty() {}}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, innerHTML: '', isConnected: true});
    const store = {}, localStorage = {getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
    const boxes = {}, card = (i, title, sub, body) => { const id = /id="([^"]+)"/.exec(body)[1]; boxes[id] = {...el(), dataset: {}}; return body; };
    const win = {LCNDA_EXT: {}, localStorage, addEventListener() {}, matchMedia: () => ({matches: false, addEventListener() {}}), LCNDA_APP: {plural: (n, one, many) => `${n} ${n > 1 ? (many || `${one}s`) : one}`, toast() {}, card, empty: x => `<p>${x}</p>`, api: async () => ({}), state: {}, ...app}, ...more};
    const document = {...el(), readyState: 'complete', head: el(), body: el(), documentElement: el(), createElement: el, getElementById: id => boxes[id] || null};
    const ctx = vm.createContext({window: win, document, localStorage, console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, URL, Intl, navigator: {}, CSS: {escape: s => s}, Event: class {}, CustomEvent: class {}, MutationObserver: class { observe() {} disconnect() {} },
        addEventListener() {}, HTMLElement: class {}, HTMLInputElement: class { get value() { return ''; } set value(v) {} }}); // (les trois derniers : app-ui.js)
    ctx.globalThis = ctx;
    /** dessine un widget du tableau de bord et rend ce qu'il montre */
    const widget = async (w, config = {}) => { const id = /id="([^"]+)"/.exec(w.render(0, {config}, 1))[1]; for (let i = 0; i < 50 && !boxes[id].innerHTML; i++) await new Promise(r => setTimeout(r, 1)); return boxes[id].innerHTML; };
    // dans un navigateur, « window » et « globalThis » sont la même chose : l'app lit la langue par l'un ou par l'autre
    if (win.LCNDA_I18N) ctx.LCNDA_I18N = win.LCNDA_I18N;
    return {win, document, widget, load: (...files) => { files.forEach(f => vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, {filename: f})); return win; }};
}

/* ═════ 1. Les cinq messages, et le lecteur de chacun ═════ */
const LISTE = s => { const m = /\([^:()]*:\s?([^()]*)\)/.exec(s); return m ? m[1].split(', ') : []; }; // « (exemples : a, b, c) »
const CITES = s => [...s.matchAll(/„([^“”]+)[“”]|“([^”]+)”|«([^»]+)»|»([^«]+)«|”([^”]+)”|‘([^’]+)’/g)].map(m => m.slice(1).find(Boolean).trim()); // « a » ou « b »
const CHIFFRES = s => (/\d[\d./-]{6,}\d/.exec(s) || []).slice(0, 1); // « 02/05/2026 »
const DATE_2027 = 'Je ne comprends pas cette date : écris par exemple « 14 juillet 2027 » ou « 14/07/2027 ».';
const lecteurs = async () => {
    const desk = page().load('heritage-desk-widgets.js').LCNDA_EXT.deskWidgets;
    const LCNDA_SHEET = require('../assets/js/app-tableur-engine.js'), acte = page({}, {LCNDA_SHEET}).load('app-archives-parlent-core.js').LCNDA_ARCHIVES_PARLENT;
    const autrefois = require('../assets/js/app-autrefois-engine.js'), photographe = require('../assets/js/app-sources-ouvertes-5-core.js'), suivi = require('../assets/js/app-suivi-plus-core.js'), {scene} = page().load('heritage-artist.js', 'heritage-artist-fields.js', 'heritage-scene.js').LCNDA_ART;
    const bornes = x => { const m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(x); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; }; // les bornes d'un graphique (heritage-widgets.js, dateKey) : « / » ou « . », pas « - »
    const P = page(), rebours = P.load('heritage-widgets-nouveaux.js').LCNDA_EXT.dashboard.wn_rebours;
    return [
        {msg: 'Je ne comprends pas cette date (exemples : 7 mai 1925, vers 1784, an II).', ex: LISTE, n: 3, lire: date},
        {msg: 'Je ne comprends pas cette date (exemples : 7 mai 1812, vers 1784, an II).', ex: LISTE, n: 3, lire: x => { const r = acte.date(x); return r ? [r.y, r.m || 0, r.d || 0, r.kind].join(' ') : null; }},
        {msg: DATE_2027, ex: CITES, n: 2, lire: async x => (/<p class="muted">([^<]*)<\/p>/.exec(await P.widget(rebours, {own: true, label: 'X', date: x})) || [])[1] || null},
        {msg: `⛔ ${DATE_2027}`, ex: CITES, n: 2, lire: x => desk.toIso(x) || null},
        {msg: 'je ne comprends pas cette date (exemples : 12 thermidor an II, 14 juillet 1794, 14/07/1794)', ex: LISTE, n: 3, lire: x => { const r = autrefois.republican(x); return r.ok ? r.text : null; }},
        {msg: '⚠️ Je ne trouve pas d’années (ex. « actif de 1862 à 1895 »).', ex: CITES, n: 1, lire: x => { const p = photographe.photographerPeriod(x); return p.from ? `${p.from}-${p.to}` : null; }},
        {msg: 'Donne une date complète (ex. 02/05/2026).', ex: CHIFFRES, n: 1, lire: x => suivi.toIso(x) || null},
        {msg: '31/12/1850 ou 1900', ex: CHIFFRES, n: 1, lire: bornes},
        {msg: '31/12/1800 ou 1800', ex: CHIFFRES, n: 1, lire: bornes},
        ...['début : 20 h 45', 'fin : 22 h 17'].map(msg => ({msg, ex: s => s.split(/ ?: /).slice(1), n: 1, lire: scene.minutes})),
    ];
};

/* ═════ 1 bis. Les autres exemples à taper ═════ */
/** Entre [[ ]] : l'exemple ; sans [[ ]] : le texte entier en est un. Un exemple à taper ne se traduit pas (docs/I18N.md, règle 5) : l'app
 *  ne lit que « vers 1784 » ou « 7 mai 1925 », pas « um 1784 » ni « 7. Mai 1925 ». En chiffres (« 09/11/1799 »), il passe s'il se lit pareil. */
const EXEMPLES = `
mars 2024
7 mai 1850
7 mai 1925
11 mai 1924
12 mai 1885
12 mai 2025
24 mai 1885
3 août 1914
4 août 2027
12 juin 1890
12 juin 2027
12 mars 1782
12 mars 1784
12 mars 1943
1er mai 2027
20 mars 1943
22 août 2027
2 janvier 2026
3 février 2026
le 3 7bre 1768
14 juillet 1911
14 juillet 2027
1800, vers 1750
1850, vers 1784
9 novembre 1799
11 novembre 1918
1858, vers 1860…
1914, avant 1900
12 brumaire an III
7 mai 1925, an II…
12 mars, 12/03/1855…
1er vendémiaire an I
12/05/1882, vers 1880…
12 mai 1885, vers 1850…
12 août 1912, vers 1905…
7 mai 1925, vers 1850, an II…
vers 1910, entre 1905 et 1915…
mars 2024, été 1998, 12/03/1925…
entre 1975 et 1980, juillet 2023…
juillet 1978, entre 1950 et 1960…
entre 1900 et 1950, vers 1925, 1960…
14 juillet 2023 à 10 h 22, vers 1950…
14 juillet 1954 10:30, mai 1954, 1954…
7 mai 1925, vers 1784, entre 1880 et 1885…
12 mai 1885, vers 1850, XVIIIe siècle, 12 brumaire an III…
Mazaud Pierre ; Lacombe Jeanne ; Mᵉ Valombre ; 14 janvier 1812
Enregistré à Villeneuve le 12 mai 1824 fo 32 case 4, reçu cinq francs
Ex. [[8 mai]]
ex. [[mai 1916]]
Ex. [[3 mai 1802]]
Ex. [[3 mai 1824]]
Ex. [[12 mai 1824]]
Ex. [[3 juin 1824]]
ex. [[3 juin 1972]]
Ex. [[21 mars 1804]]
Ex. [[28 juin 1824]]
ex. [[12 mars 1813]]
Ex. [[9 janvier 1824]]
Ex. [[14 janvier 1812]]
Ex. [[20 septembre 1824]]
ex. [[12 mars 1903, vers 1900]]
ex. [[les décès à Tulle du 1er au 30 juin 1980 · les châteaux à 4 km de Brive]]
[[12 mars 1750]] ou [[1700]]
[[12 mars 1750]] ou [[1750]]
[[1878-03-12]] ou [[mars 1878]]
Formats : [[12/03/1872, 1872-03-12, 1872, vers 1870]].
Date non comprise : « {list} ». Écris-la au jour près : [[24/08/1770, 1770-08-24]] ou [[24 août 1770]].
Dates non comprises : « {list} ». Écris-la au jour près : [[24/08/1770, 1770-08-24]] ou [[24 août 1770]].
« {list} » n’est pas une date du calendrier. Écris-la au jour près : [[24/08/1770]] (jour/mois/année), [[1770-08-24]] ou [[24 août 1770]].
Écris une date ([[12 mai 1885]]).
Une date ([[12 mai 1885, vers 1850…]])
Écris la date (ex. [[7 mai 1925, an II]]).
Écris une année (ex. [[1800, vers 1850]]).
Écris une date (par exemple [[1789-07-14]] ou [[14 juillet 1789]]).
écris le jour, le mois et l’année ([[12/03/1582, 12 mars 1582]])
écris une date du calendrier républicain ([[12 brumaire an III]])
Aucune date avec le jour et le mois (ex. : [[7 mai 1925, 08/12/1960]]).
Écris une date (exemples : [[7 mai 1925, vers 1784, 12 thermidor an II]]).
Républicain ([[12 brumaire an III]]) ou julien, convertie toute seule en date d’aujourd’hui
Ajoute des dates ([[7 mai 1925, 08/12/1960, 12 thermidor an II…]]) et, si tu veux, un nombre.
lit une date ([[12/05/1820, 12 mai 1820, 1820-05-12]]) ; sans jour connu, garde AAAA-MM ou AAAA
Ajoute des dates au jour près ([[12 mars 1850, 1850-03-12…]]) : une ligne par mariage, baptême ou naissance.
ce n’est pas une date : un nombre trop long (exemples : [[7 mai 1925, 08/12/1960, vers 1784, entre 1880 et 1885, an II]])
Seulement ce qui s’est passé entre ces deux dates, écrites comme dans un acte ([[1789, vers 1850, mai 1900…]]). Une seule date suffit.
Seulement les personnes nées entre ces deux dates, écrites comme dans un acte ([[1789, vers 1850, mai 1900…]]). Une seule date suffit.
Écris-la comme « [[12 mai 1824]] ».
Entre 1750 et 1780, ou « [[XVIIIe siècle]] »
L’âge entre deux dates, « [[vers 1870]] » compris
Âge rapide : entre deux dates (« [[vers 1870]] » compris)
Écris quand le chapitre commence (« [[1858]] », « [[vers 1860]] »).
Aucune représentation avec une date complète (« [[12 mai 1951]] »).
Ici, il faut un jour précis : par exemple « [[7 mai 1925]] » ou « [[07/05/1925]] ».
Écris-la comme « [[14 janvier 1812]] ». Une date de la Révolution se lit aussi.
Il faut une date : écris-la dans le tableau, par exemple « [[14 juillet 1802]] ».
Écris les jours de fermeture, par exemple « [[4 août 2027]] » et « [[22 août 2027]] ».
« [[Le jour de la Saint-Martin 1702]] » : la date exacte, aussi dans la saisie des dates.
Période incomprise : écris par exemple « [[juillet 1978]] », « [[1950]] », « [[entre 1950 et 1960]] ».
Date non comprise : écris par exemple « [[14 juillet 1954]] », « [[1954-07-14 10:30]] » ou « [[1954]] ».
Date incomprise : écris par exemple « [[14 juillet 2023]] », « [[7 mai 1925 à 14 h 30]] », « [[vers 1950]] ».
Ajoute des dates au jour près (« [[1925-05-07]] », « [[7 mai 1925]] » ; avec l’heure : « [[1925-05-07 14:30]] »).
Écris la mention de l’acte : « [[le jour de la Saint-Médard 1702]] », « [[le lendemain de la Sainte-Anne 1650]] ».
Les dates comme elles sont écrites : « [[vers 1750]] » devient une marge, « [[avant 1802]] » une flèche vers le passé.
Les dates en cause se corrigent ici (comme dans un acte : « [[7 mai 1925]] », « [[vers 1784]] ») ; Entrée pour enregistrer.
Une ligne par fait : son nom et sa date comme elle est écrite (« [[vers 1750]] », « [[avant 1802]] », « [[entre 1750 et 1760]] »).
Une date par ligne (ex. « [[1772]] », « [[3 mai 1791]] ») et ce qui s’est passé. Elles sont rangées dans l’ordre que tu leur donnes.
La date reste enregistrée telle que tu l’as tapée (« [[vers 1890]] », « [[avant 1702]] ») : seul l’affichage change. Une date incomplète reste incomplète.
Dates libres (« [[12 mars 1943]] », « [[vers 1850]] »…) ; avec des dates complètes, l’app compte les jours et les durées. Le lieu choisi dans la liste se place sur la carte.
Sans heure, la photo est placée à midi de son jour sur la frise (au milieu de sa période si la date est vague). Ajoute l’heure si tu la connais : « [[7 mai 1925 à 14 h 30]] ».
Une ligne par personne : prénom, nom, sexe, dates (comme dans un acte : « [[7 mai 1925]] », « [[vers 1784]] »), lieux, profession, et les liens — père, mère, conjoint — par le n° de la ligne, par le nom ou par le n° Sosa.
1 h 30
1 mois 12 j 3 h
3 heures de relevée
4 h du matin, 16:30, midi
à 3 heures du matin, 14 h 30…
Heure ([[6 h 10]] ou [[06:10]])
Une durée : [[45, 1 h 30]] ou [[1:30]]
Par exemple [[1 h 30]] ou [[45 min]]
Une durée, par exemple [[1 h 30]] ou [[45 min]]
un pas de 0 n’avance pas : écris par exemple [[1 j]]
un nombre sans unité : ajoute [[j, h, min, s, mois]] ou [[ans]]
je ne comprends pas « {a} » (écris par exemple [[3 j, 2 h, 1 mois 12 j, 90 min]])
les mois et les années se comptent en nombres entiers (écris « [[1 mois 15 j]] » plutôt que « [[1,5 mois]] »)
🔔 Comprendre les tournures anciennes (« [[3 heures de relevée]] », « [[à l’Angélus]] », « [[à minuit]] ») : écrites telles quelles, l’heure se met toute seule
`.trim().split('\n').map(l => ({cle: l.replace(/\[\[|\]\]/g, ''), ex: (l.includes('[[') ? [...l.matchAll(/\[\[(.+?)\]\]/g)].map(m => m[1]) : [l]).map(x => x.replace(/…$/, ''))}));
const {LCNDA_UI: UI, LCNDA_PMTIME: FRISE} = page().load('app-ui.js', 'app-saisies.js', 'heritage-photomaps-time.js');
/** ce que l'app dit avoir compris (r.k, lui, est le même pour « 1850 » et « vers 1850 ») ; null : refusé */
const date = x => { const r = UI.readDate(x); return (r && r.ok && r.label) || null; };
const heure = x => { const r = UI.readTime(x); return (r && r.ok && r.label) || null; }, pas = x => { const r = FRISE.parseStep(x); return (r && r.ok && r.label) || null; };
const lu = x => date(x) || heure(x) || pas(x);
/** les exemples de `ex` qu'on ne retrouve pas dans le texte `s`, ni tels quels ni en chiffres lus pareil */
const manque = (ex, s) => {
    const bouts = (CITES(s).length ? CITES(s) : [s]).flatMap(x => x.split(', ')).map(x => x.replace(/…$/, '').trim());
    return ex.filter(x => !s.includes(x)).flatMap(x => x.split(', ')).filter(x => !bouts.some(y => y === x || (lu(x) && lu(x) === lu(y))));
};

/* ═════ 1 ter. L'aide (la FAQ) ═════ */
/** repère de la question (scripts/build-faq-i18n.js) → la date qu'elle cite n'est pas à taper : l'app l'affiche ou la décrit, elle se traduit */
const DECRITES = {
    '0mapyc6': 'la naissance estimée par l’app (« vers 1787 »)', '0mk29lq': 'deux cases d’années, montrées « de 1834 à 1872 »', '0peodyk': 'l’affichage du jour d’une modification (« 17 oct. 2026 »)',
    '0u65yt7': 'une phrase écrite par l’app (« vers 1784 »)', '06nmd1u': 'le titre d’un chapitre (« Mariages 1870 »)', '08n6v4f': 'une date déjà dans l’arbre (« vers 1850 » : dix ans)',
    '0aywhyf': 'le titre d’une colonne (« 1850s »)', '1049fdv': 'le retard d’un train (« +12 min »)', '14g76td': 'l’affichage des dates (« vers 1890 », « mars 1890 »)',
    '1dnbygq': 'une date fausse trouvée dans la base (« entre 1900 et 1800 »)', '1kt4uww': 'des questions, lues dans d’autres langues (tests/test-question-langues.js)',
};
/** des exemples à taper que ces trois lecteurs ne lisent pas, mais un autre de l'app : [repère, exemple, son lecteur] */
const AIDE = [['01pwhxu', 'Jean MARTIN, né le 28 août 1923 à Tulle'], ['0586lei', 'le jour de la Saint-Martin 1702'], ['1enls12', 'actif de 1862 à 1895', x => { const p = require('../assets/js/app-sources-ouvertes-5-core.js').photographerPeriod(x); return p.from ? `${p.from}-${p.to}` : null; }]];
const JOURS = {fr: 'jours', en: 'days', es: 'días', de: 'Tagen', it: 'giorni', pt: 'dias', pl: 'dni', nl: 'dagen', cs: 'dní', sv: 'dagar', da: 'dage', sk: 'dní', nb: 'dager', ro: 'zile', fi: 'päivän', hu: 'nap', hr: 'dana', sl: 'dni', lt: 'd.', lv: 'dienām', et: 'päeva',
    is: 'daga', tr: 'gün', lb: 'Deeg', sq: 'ditësh', mt: 'jiem', vi: 'ngày', id: 'hari', ru: 'дн.', uk: 'дн.', el: 'ημέρες', bg: 'дни'};

(async () => {
    const autres = I.CODES.filter(c => c !== 'fr'), dico = c => JSON.parse(fs.readFileSync(path.join(__dirname, '..', `assets/i18n/${c}.json`), 'utf8'));
    const L = await lecteurs(), dit = Object.fromEntries([...L.map(x => x.msg), ...EXEMPLES.map(x => x.cle), 'Dans {n} jours'].map(k => [k, {}]));
    for (const c of autres) { const d = dico(c); I.provide(c, {_meta: d._meta}); for (const k in dit) dit[k][c] = d[k]; } // (le reste du dictionnaire ne sert qu'à la fin)
    for (const x of L) await t(`« ${x.msg.slice(0, 62)}… » : ses exemples sont compris dans les 32 langues`, async () => {
        const fr = []; for (const e of x.ex(x.msg)) fr.push(await x.lire(e));
        assert.equal(fr.length, x.n); assert.ok(fr.every(Boolean), 'en français : ' + JSON.stringify(fr));
        const faux = [];
        for (const c of autres) {
            const s = dit[x.msg][c]; if (typeof s !== 'string') { faux.push(`${c} : pas traduit`); continue; }
            const ex = x.ex(s), lu = []; for (const e of ex) lu.push(await x.lire(e));
            if (JSON.stringify(lu) !== JSON.stringify(fr)) faux.push(`${c} : ${s}`);
        }
        assert.deepEqual(faux, [], `${faux.length} langue(s) donnent un exemple que l’app refuse`);
    });
    await t(`${EXEMPLES.length} autres textes avec une date, une heure ou une durée à taper : l’exemple reste en français dans les 32 langues, ou en chiffres lus pareil`, () => {
        const faux = [];
        for (const {cle, ex} of EXEMPLES) for (const c of autres) {
            const s = dit[cle][c]; if (typeof s !== 'string') { faux.push(`${c} : « ${cle} » n’est pas traduit`); continue; }
            const m = manque(ex, s); if (m.length) faux.push(`${c} : ${s} (il manque ${m.join(' · ')})`);
        }
        assert.equal(faux.length, 0, `${faux.length} exemple(s) que l’app refuse :\n${faux.slice(0, 8).join('\n')}`);
    });
    await t('aide : les dates, heures et durées à taper restent en français dans les 32 langues, ou se lisent pareil', () => {
        const {entries} = require('../scripts/build-faq-i18n.js'), faux = [], cites = [], lettres = /\p{L}/u;
        for (const {id, a} of entries()) { if (DECRITES[id]) continue; const ex = CITES(a).filter(x => lettres.test(x) && lu(x)); if (ex.length) cites.push([id, ex, lu]); }
        for (const [id, ex, lire] of AIDE) { assert.ok(entries().find(e => e.id === id)?.a.includes(`« ${ex} »`), `${id} : « ${ex} » n’est plus dans l’aide`); cites.push([id, [ex], lire || (() => null)]); }
        assert.ok(cites.length > 15, `${cites.length} réponses avec un exemple`);
        for (const c of autres) {
            const {items} = JSON.parse(fs.readFileSync(path.join(JS, '../i18n/faq', `${c}.json`), 'utf8'));
            for (const [id, ex, lire] of cites) { const s = items[id]?.[1] || '', la = CITES(s), m = ex.filter(x => !s.includes(x) && !la.some(y => lire(y) && lire(y) === lire(x))); if (m.length) faux.push(`${c} ${id} : il manque ${m.map(x => `« ${x} »`).join(', ')} (${la.join(' · ').slice(0, 160)})`); }
        }
        assert.equal(faux.length, 0, `${faux.length} réponse(s) avec un exemple que l’app refuse (s’il n’est pas à taper : DECRITES) :\n${faux.slice(0, 8).join('\n')}`);
    });
    await t('« Dans 200 jours » : le mot « jours » est là dans les 32 langues', () => {
        dit['Dans {n} jours'].fr = 'Dans {n} jours';
        for (const c of I.CODES) { const s = dit['Dans {n} jours'][c]; assert.ok(s.includes('{n}') && s.replace('{n}', ' ').split(' ').includes(JOURS[c]), `${c} : ${s}`); }
    });

    /* ═════ 2 et 3. La langue de l'écran ═════ */
    const partout = async fn => { const faux = []; for (const c of I.CODES) { I.setLang(c, {persist: false, silent: true}); try { await fn(c, I.locale()); } catch (e) { faux.push(`${c} : ${String(e.message).split('\n').slice(0, 6).join(' ')}`); } } I.setLang('fr', {persist: false, silent: true}); assert.deepEqual(faux, []); };
    const LCNDA_I18N = I, jour = (loc, o = {}) => new Intl.DateTimeFormat(loc, {day: 'numeric', month: 'long', year: 'numeric', ...o}).format(new Date(2040, 6, 14)), nb = (n, loc, o) => new Intl.NumberFormat(loc, o).format(n);
    await t('intlLocale() sans code : la langue de l’écran ; avec un code : celle demandée', () => partout((c, loc) => {
        assert.equal(I.intlLocale(), loc); assert.equal(I.intlLocale(c), loc); assert.equal(I.intlLocale('fr'), 'fr-FR'); assert.equal(I.intlLocale('de'), 'de-DE');
        assert.equal(loc.slice(0, 2), c === 'lb' ? loc.slice(0, 2) : c);
    }));
    await t('⏳ compte à rebours du tableau de bord : « 14. Juli 2040 », « 14 July 2040 », « 14. července 2040 »', async () => {
        const P = page({}, {LCNDA_I18N}), W = P.load('heritage-widgets-nouveaux.js').LCNDA_EXT.dashboard.wn_rebours, connus = {fr: '14 juillet 2040', de: '14. Juli 2040', en: '14 July 2040', cs: '14. července 2040', fi: '14. heinäkuuta 2040', el: '14 Ιουλίου 2040', it: '14 luglio 2040'};
        await partout(async (c, loc) => { const h = await P.widget(W, {own: true, label: 'X', date: '14 juillet 2040'}); assert.ok(h.includes(`<p class="muted">${jour(loc)}</p>`), h); if (connus[c]) assert.equal(jour(loc), connus[c]); });
    });
    await t('📍 ancêtres près d’ici et 📷 lieux à photographier : kilomètres et nombres (« 3,3 km » en français, « 3.3 km » en anglais)', async () => {
        const lieux = [[3.26, 3.3], [9.96, 10], [42.4, 42], [1234.5, 1235]], P = page({api: async (_, q) => (q.w === 'pres' ? {center: {name: 'Tulle'}, total: 4, people: 12345, items: lieux.map(([km], i) => ({k: 'births', t: 'A', pl: 'B', y: 1800, p: i + 1, km}))}
            : {total: 4, center: {name: 'Tulle'}, near20: 0, items: lieux.map(([km], i) => ({id: i + 1, name: 'B', km, count: 1, who: [{name: 'A'}]}))})}, {LCNDA_I18N});
        const D = P.load('heritage-widgets-nouveaux.js', 'heritage-widgets-nouveaux3.js').LCNDA_EXT.dashboard;
        await partout(async (c, loc) => {
            const a = await P.widget(D.wn_pres, {place: 1}), b = await P.widget(D.w3_lieux, {place: 1});
            for (const [, vu] of lieux) { const km = `${nb(vu, loc)} km`; assert.ok(a.includes(`<span class="wn-km">${km}</span>`), `${km} : ${a.slice(0, 900)}`); assert.ok(b.includes(km), `${km} : ${b.slice(0, 900)}`); }
            assert.ok(a.includes(`${nb(12345, loc)} personnes`), a.slice(0, 200));
            if (c === 'fr') assert.ok(a.includes('3,3 km') && a.includes('42 km')); if (c === 'en') assert.ok(a.includes('3.3 km') && a.includes('12,345 '));
        });
    });
    await t('⚖️ succession : les parts et les montants (« 33,33 % » et « 90 000 € » en français, « 33.33 % » et « €90,000 » en anglais)', async () => {
        const C = require('../assets/js/heritage-successoral-core.js'), X = require('../assets/js/heritage-successoral-droit-core.js');
        const qui = (id, first, birth, death) => ({id, first, last: 'MAZAUD', gender: 'male', birth: {date: birth, year: Number(birth.slice(0, 4))}, death: death ? {date: death, year: Number(death.slice(0, 4))} : null, status: death ? 'deceased' : 'living', dead_event: !!death, children_status: 'complete'});
        const graph = {persons: {1: qui(1, 'Jean', '1930-01-01', '2020-05-04'), 2: qui(2, 'Paul', '1955-01-01'), 3: qui(3, 'Luc', '1957-01-01'), 4: qui(4, 'Rémi', '1959-01-01')}, parents: [2, 3, 4].map(child => ({child, parent: 1, rel: 'biological'})), unions: []};
        const R = C.compute(graph, {deceasedId: 1, deathDate: '2020-05-04'}), P = page({}, {LCNDA_I18N, LCNDA_SUCC_CORE: C, LCNDA_SUCC_DROIT: X}), ext = P.load('heritage-successoral-droit.js').LCNDA_EXT;
        ext.succPlus4 = {droitPrefill: () => ({net: '90000'})};
        await partout(async (c, loc) => {
            const body = {innerHTML: '', isConnected: true, querySelector: () => null, querySelectorAll: () => []}; ext.succDroit.tabDroit(body, {id: 1, graph, overrides: {}, death_iso: '2020-05-04', state: 'ouvert', options: {}}, R);
            const part = `${nb(33.33, loc)} %`, euros = nb(90000, loc, {style: 'currency', currency: 'EUR', maximumFractionDigits: 0});
            assert.ok(body.innerHTML.includes(part), part); assert.ok(body.innerHTML.includes(euros), euros);
            if (c === 'fr') assert.equal(part, '33,33 %'); if (c === 'en') assert.equal(part, '33.33 %');
        });
    });
    await t('✏️ épaisseur du trait des icônes : « 1,5 » en français, « 1.5 » en anglais', async () => {
        const P = page({reglagesA: () => true, api: async () => ({})}, {LCNDA_I18N}); P.win.localStorage.setItem('genealogie-look-plus', JSON.stringify({icw: 1.5}));
        const ext = P.load('app-look-nav.js').LCNDA_EXT;
        await partout((c, loc) => { const h = ext.designPanels.map(f => f()).join(''), vu = (/data-lnv-icw-out>([^<]*)</.exec(h) || [])[1]; assert.equal(vu, nb(1.5, loc)); if (c === 'fr') assert.equal(vu, '1,5'); if (c === 'en') assert.equal(vu, '1.5'); });
    });
    await t('⌚ heure et date de la barre du haut, dans la langue de l’app : « Samstag, 26. Dezember 2026 », et la date hégirienne sans reste de « AH »', async () => {
        const {clock} = page({}, {LCNDA_I18N}).load('app-carres.js').LCNDA_EXT.carres, H = {...clock.RECT_DEF, time: false, cal: 'islamic'};
        await partout((c, loc) => {
            const now = Date.UTC(2026, 11, 26, 12), {long} = clock.rectInner(H, now), veut = [new Intl.DateTimeFormat(loc, {month: 'long'}).format(now), new Intl.DateTimeFormat(loc, {weekday: 'long'}).format(now)];
            assert.ok(long.toLocaleLowerCase(loc).includes(veut[1].toLocaleLowerCase(loc)), `${veut[1]} : ${long}`); if (['fr', 'de', 'en', 'es', 'it', 'nl', 'sv'].includes(c)) assert.ok(long.includes(veut[0]), `${veut[0]} : ${long}`);
            const heg = long.split(' · ').pop(); assert.match(heg, /1448.* \(hég\.\)$/u); assert.doesNotMatch(heg, /\b(AH|EH|E|H|MF)\b|Ε\.Ε\.|Hicri/u, heg);
        });
    });
    await t('🗺 anciens noms de lieux : le pays dans la langue de l’écran (« Slowakei », « Slovakia », « Slovaquie »)', async () => {
        const P = page({}, {LCNDA_I18N}), ext = P.win.LCNDA_EXT; ext.telechJ = {gazetteer: async () => [{name: 'Presbourg', now: 'Bratislava', cc: 'SK', lat: 48.14, lon: 17.11, from: 1800, to: 1919, src: 'Wikidata', q: 'Q1780'}], load: async () => null};
        P.load('noms-lieux-monde.js'); await ext.nomsLieuxMonde.ensure();
        const connus = {fr: 'Slovaquie', de: 'Slowakei', en: 'Slovakia', es: 'Eslovaquia', sk: 'Slovensko'};
        await partout((c, loc) => { const [r] = ext.nomsLieuxMonde.provider('Presbourg'), pays = new Intl.DisplayNames([loc, 'fr'], {type: 'region'}).of('SK'); assert.equal(r?.label, `🗺 Presbourg → Bratislava (${pays})`); if (connus[c]) assert.equal(pays, connus[c]); });
    });

    /* ═════ 4. Les exemples écrits dans le code : la page les laisse en français ═════ */
    // quatre langues, leur dictionnaire entier : la page traduit aussi « vers 1950 » ou « 12 mars 1890 », même absents des phrases du code
    const entiers = ['de', 'cs', 'ru', 'tr'], enEntier = async fn => { const faux = []; for (const c of entiers) { I.provide(c, dico(c)); I.setLang(c, {persist: false, silent: true}); try { await fn(c); } catch (e) { faux.push(`${c} : ${String(e.message).split('\n').slice(0, 9).join(' ')}`); } I.setLang('fr', {persist: false, silent: true}); I.provide(c, {}); } assert.deepEqual(faux, []); };
    const MOTS = /(\d{1,2}(er)? )?\b(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)( \d{4})?|\b(vers|avant|après) \d{3,4}|\bentre \d{4} et \d{4}|\ban [IVX]+/g, retouche = x => { const v = I.translateText(x); return v == null || !manque(x.match(MOTS) || [], v).length ? null : v; };
    const cases = new Map(); // l'exemple d'une case de date (data-ui-date) sans data-i18n-off → son fichier
    let vues = 0;
    for (const f of ['../../index.php', ...fs.readdirSync(JS).filter(x => x.endsWith('.js'))]) {
        const s = fs.readFileSync(path.join(JS, f), 'utf8');
        for (const m of s.matchAll(/placeholder="([^"$<]*\d[^"$<]*)"/g)) {
            const avant = s.slice(Math.max(0, m.index - 600), m.index), balise = avant.slice(Math.max(avant.lastIndexOf('<'), avant.lastIndexOf("('"), 0)) + s.slice(m.index, m.index + 600).split(/[>`]|'\)/)[0];
            if (/data-ui-date/.test(balise)) { vues++; if (!/data-i18n-off/.test(balise)) cases.set(m[1], path.basename(f)); }
        }
    }
    await t(`les exemples des ${vues} cases de date écrites dans le code restent en français à l’écran`, async () => {
        assert.ok(vues > 40, `${vues} cases trouvées`);
        await enEntier(() => { assert.ok(retouche('vers 1950'), 'la page traduit « vers 1950 »'); assert.deepEqual([...cases].filter(([x]) => retouche(x)).map(([x, f]) => `${f} « ${x} » → « ${I.translateText(x)} » : il manque data-i18n-off`), []); });
    });
    await t('un mois ou un jour écrit en lettres n’est jamais bloqué en français', async () => {
        // permis : le secours derrière LCNDA_I18N.fmtDate ou la branche « français », et les documents rédigés en français (courriers, comptes rendus)
        const permis = {'heritage-diagram-voyage.js': 1, 'heritage-traitement-texte.js': 1, 'heritage-traitement-texte-fichiers.js': 1, 'heritage-traitement-texte-outils.js': 1, 'heritage-widgets-nouveaux2.js': 1, 'app-indicateurs.js': 2, 'heritage-regarde-la-b.js': 1}, trop = [];
        for (const f of fs.readdirSync(JS).filter(x => x.endsWith('.js'))) {
            const s = fs.readFileSync(path.join(JS, f), 'utf8'); let n = 0;
            for (const m of s.matchAll(/toLocaleDateString\('fr-FR', ?\{[^}]*(?:month: ?'(?:long|short)'|weekday)/g)) if (!/fmtDate/.test(s.slice(Math.max(0, m.index - 260), m.index))) n++;
            if (n > (permis[f] || 0)) trop.push(`${f} : ${n}`);
        }
        assert.deepEqual(trop, [], 'écris toLocaleDateString(globalThis.LCNDA_I18N?.intlLocale?.() || \'fr-FR\', …) ou LCNDA_I18N.fmtDate(…)');
    });
    await t('⏱ cases d’heure et de durée : leur exemple par défaut (« 14 h 30 », « 1 h 30 », « 1 min 30 ») reste tel quel à l’écran', async () => {
        const ligne = fs.readFileSync(path.join(JS, 'app-saisies.js'), 'utf8').split('\n').find(x => x.includes('txt.placeholder = ')), ex = [...ligne.matchAll(/'([^']*\d[^']*)'/g)].map(m => m[1]);
        assert.equal(ex.length, 3); assert.deepEqual(ex.filter(x => !heure(x) && !(UI.readDuration(x) || {}).ok), []);
        await enEntier(() => assert.deepEqual(ex.map(x => I.translateText(x)).filter((v, i) => v != null && v !== ex[i]), []));
    });
    await t('fiches d’art et de science, « ou un siècle », étape d’une vie, calculette : l’exemple est protégé ; une phrase (« vide = en cours ») se traduit', () => {
        const {ft} = page().load('heritage-artist.js', 'heritage-artist-fields.js').LCNDA_ART, off = /data-i18n-off/, defs = {}, id = x => x;
        for (const ph of [undefined, 'vers 1950', '1965, vers 1900…']) assert.match(ft.date.edit({ph}, ''), off, ph); assert.doesNotMatch(ft.date.edit({ph: 'vide = en cours'}, ''), off);
        page({}, {LCNDA_FIELDS: {esc: id, T: x => `[${x}]`, fold: id, obj: o => o || {}, arr: a => a || [], register: d => { defs[d.type] = d; }}}).load('heritage-champs-dates.js');
        assert.match(defs.years.valueEditorHtml({}, {}, {name: 'x'}), /placeholder="XVIIIe" data-i18n-off/);
        const lire = f => fs.readFileSync(path.join(JS, f), 'utf8');
        assert.match(lire('heritage-blocs-communs4.js'), /placeholder="vers 1850" data-i18n-off/); assert.match(lire('heritage-calculette.js'), /data-cm-ex="[^>]+><span data-i18n-off>/);
    });
    await t('⏳ « Dates incertaines » : l’exemple du graphique garde ses dates lisibles (« vers », « avant », « entre », « après »)', async () => {
        const ext = page({}, {LCNDA_I18N}).load('heritage-diagrams-render.js', 'heritage-diagram-manquants.js').LCNDA_EXT, {fuzzy} = ext.diagramManquants;
        const lues = () => ext.diagramRender.KINDS.uncertain.sample().rows.map(r => [fuzzy(r.date)?.kind, r.end ? fuzzy(r.end)?.kind : '', fuzzy(r.date)?.lo, fuzzy(r.date)?.hi].join(' ')), fr = lues();
        assert.deepEqual([...new Set(fr.map(x => x.split(' ')[0]))].sort(), ['about', 'before', 'range', 'sure']);
        await enEntier(() => assert.deepEqual(lues(), fr));
    });
    console.log(`\n${count} réussi(s), ${failed} échoué(s)`); process.exit(failed ? 1 : 0);
})();
