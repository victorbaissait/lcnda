/* LCNDA — 🌍 « Où chercher ? » : le moteur de pertinence. Calculs purs, SANS RÉSEAU (window.LCNDA_OU_CHERCHER ; aussi require()
 * dans Node pour les tests).
 *
 * Il ne connaît AUCUNE adresse de site : il reçoit la liste des sites de « Chercher sur internet » telle qu'elle est au moment
 * de l'appel (app.js, les lots « sources ouvertes », « Mes sites »), lue par heritage-ou-chercher.js, et range ces sites pour
 * une personne d'après ce que la base dit d'elle (lib/ou_chercher.php, GET ou_chercher_person) :
 *   pays / département des lieux de sa vie, époque (naissance, décès), événements et profils (soldat, marin, émigré, notaire
 *   ou héritage, déporté…), ce qui manque (naissance, décès, parents, mariage), ce qui a déjà été cherché.
 * Chaque proposition dit POURQUOI (« Né en 1890 en Corrèze : il a sans doute fait la guerre de 14 »).
 *
 * Règles de pertinence d'un site (toutes facultatives) — dans RULES (par clé de site), ou écrites par un lot dans la définition
 * de ses sites (champ `rel`, ou les champs qu'ils ont déjà : country / countries, years, where / on, place, region, paid) :
 *   {countries: ['fr', 'it'…]   pays où la personne doit avoir vécu (codes ou noms : « Italie », « États-Unis »…)
 *    from, to                   années couvertes par le site (sa vie doit les croiser)
 *    born: [a, b]               années de naissance qui comptent (soldats de 14-18 : 1865-1901)
 *    sex: 'male' | 'female'
 *    diedIn: [[a, b]…]          sites des MORTS d'une guerre : si son décès est connu et hors de ces années (et que sa fiche ne dit pas
 *                               « mort pour la France »), le site est écarté (mort en 1913 : pas « Morts de la guerre de 1870 »)
 *    profiles: ['soldier'…]     profils qui le rendent utile (voir PROFILES) ; require: ['profile'] = seulement pour eux
 *    events: ['EMIG'…]          événements (balises GEDCOM) qui le rendent utile
 *    missing: ['birth'…]        ce qui manque et qu'il aide à trouver (birth, death, parents, father, mother, marriage)
 *    base: 0..3                 utilité générale (moteur de recherche 0, grand site de généalogie 2)
 *    why: (ctx) => 'phrase'     la phrase qui dit pourquoi (sinon elle est écrite d'après la règle)
 *    paid: true | 'partiel' | 'bibliotheque'}
 *  - context(brut)                 → ce qu'on garde de la personne (années, pays, départements, profils, manques…)
 *  - score(site, ctx)              → {score, reasons: [phrases], out: raison de l'écarter | ''}
 *  - rank(sites, ctx, {freeOnly, searched}) → {list: propositions rangées, searched: déjà cherchées, hidden: payantes cachées}
 *  - addRules({clé: règle}) : un lot ajouté plus tard peut écrire ses règles ici, sans toucher ce fichier
 *  - canonCountry(texte), isPaid(site), bornText(ctx), PROFILES, MISSING
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_OU_CHERCHER = api;
})(typeof window !== 'undefined' ? window : null, function () {
    'use strict';
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'").replace(/[-_.]/g, ' ').replace(/\s+/g, ' ').trim();
    const NOW = new Date().getFullYear();
    /* 🌐 traduction (app-i18n.js) : dans Node ou en français, le texte d'avant tel quel */
    const I18 = () => (typeof window !== 'undefined' && window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? window.LCNDA_I18N : null);
    const T = (s, v0) => { const v = v0 && Object.fromEntries(Object.entries(v0).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); const I = I18(); return I ? I.t(s, v) : String(s).replace(/\{([a-z_]+)\}/gi, (m, k) => (v && k in v ? String(v[k]) : m)); };

    /* ═════ pays : un code pour chaque façon de l'écrire ═════ */
    const COUNTRY_WORDS = {
        fr: ['france', 'fra', 'fr', 'republique francaise', 'empire francais', 'royaume de france'],
        it: ['italie', 'italia', 'italy', 'it', 'ita', 'sardaigne', 'piemont', 'savoie italienne', 'sicile', 'naples', 'toscane'],
        es: ['espagne', 'espana', 'spain', 'es', 'esp', 'catalogne'], pt: ['portugal', 'pt', 'prt'],
        de: ['allemagne', 'deutschland', 'germany', 'de', 'deu', 'prusse', 'baviere', 'saxe', 'wurtemberg', 'hesse', 'rfa', 'rda'],
        be: ['belgique', 'belgie', 'belgium', 'be', 'bel'], ch: ['suisse', 'schweiz', 'svizzera', 'switzerland', 'ch', 'che'], lu: ['luxembourg', 'lu', 'lux'],
        nl: ['pays bas', 'nederland', 'netherlands', 'hollande', 'nl', 'nld', 'flandre neerlandaise'],
        gb: ['royaume uni', 'angleterre', 'ecosse', 'pays de galles', 'uk', 'united kingdom', 'england', 'scotland', 'wales', 'grande bretagne', 'gb', 'gbr'],
        ie: ['irlande', 'ireland', 'eire', 'ie', 'irl'],
        us: ['etats unis', 'etats unis d amerique', 'usa', 'u s a', 'united states', 'united states of america', 'us', 'amerique du nord', 'new york', 'louisiane', 'californie'],
        ca: ['canada', 'quebec', 'acadie', 'nouvelle france', 'ca', 'can'], pl: ['pologne', 'polska', 'poland', 'pl', 'pol'],
        ru: ['russie', 'urss', 'russia', 'union sovietique', 'ru', 'rus'], ua: ['ukraine'], no: ['norvege', 'norge', 'norway', 'no'], se: ['suede', 'sverige', 'sweden', 'se'],
        dk: ['danemark', 'danmark', 'denmark', 'dk'], fi: ['finlande', 'suomi', 'finland', 'fi'], cz: ['tchequie', 'republique tcheque', 'boheme', 'moravie', 'czechia', 'cz', 'tchecoslovaquie'],
        sk: ['slovaquie'], at: ['autriche', 'osterreich', 'austria', 'at', 'autriche hongrie'], hu: ['hongrie', 'magyarorszag', 'hungary', 'hu'],
        dz: ['algerie', 'algeria', 'dz'], ma: ['maroc', 'morocco'], tn: ['tunisie', 'tunisia'], sn: ['senegal'], vn: ['indochine', 'vietnam', 'viet nam', 'cochinchine', 'tonkin', 'annam'],
        nc: ['nouvelle caledonie'], gf: ['guyane'], re: ['la reunion', 'ile bourbon'], gp: ['guadeloupe'], mq: ['martinique'], mg: ['madagascar'],
        au: ['australie', 'australia'], nz: ['nouvelle zelande', 'new zealand'], ar: ['argentine', 'argentina'], br: ['bresil', 'brasil', 'brazil'],
        mx: ['mexique', 'mexico', 'estados unidos mexicanos'], cl: ['chili', 'chile'], uy: ['uruguay'],
        sr: ['suriname', 'surinam', 'guyane hollandaise', 'guyane neerlandaise', 'paramaribo'],
        id: ['indonesie', 'indonesia', 'indes neerlandaises', 'indes orientales neerlandaises', 'nederlands indie', 'nederlandsch indie', 'java', 'sumatra', 'batavia', 'celebes'], il: ['israel'], lt: ['lituanie', 'lietuva', 'lithuania'], lv: ['lettonie', 'latvija', 'latvia'], ee: ['estonie', 'eesti', 'estonia'], ro: ['roumanie'],
    };
    const COUNTRY_NAME = {fr: 'France', it: 'Italie', es: 'Espagne', pt: 'Portugal', de: 'Allemagne', be: 'Belgique', ch: 'Suisse', lu: 'Luxembourg', nl: 'Pays-Bas', gb: 'Royaume-Uni', ie: 'Irlande',
        us: 'États-Unis', ca: 'Canada', pl: 'Pologne', ru: 'Russie', ua: 'Ukraine', no: 'Norvège', se: 'Suède', dk: 'Danemark', fi: 'Finlande', cz: 'Tchéquie', sk: 'Slovaquie', at: 'Autriche', hu: 'Hongrie',
        dz: 'Algérie', ma: 'Maroc', tn: 'Tunisie', sn: 'Sénégal', vn: 'Indochine', nc: 'Nouvelle-Calédonie', gf: 'Guyane', re: 'La Réunion', gp: 'Guadeloupe', mq: 'Martinique', mg: 'Madagascar',
        au: 'Australie', nz: 'Nouvelle-Zélande', ar: 'Argentine', br: 'Brésil', mx: 'Mexique', cl: 'Chili', uy: 'Uruguay', sr: 'Suriname', id: 'Indonésie', il: 'Israël', lt: 'Lituanie', lv: 'Lettonie', ee: 'Estonie', ro: 'Roumanie'};
    const WORD_TO_CODE = new Map();
    Object.entries(COUNTRY_WORDS).forEach(([c, ws]) => ws.forEach(w => WORD_TO_CODE.set(w, c)));
    const WORLD = /^(international|monde|world|europe.*|tous pays|partout)$/;
    /** « Italie », « ITALIA », « Torino, Piemonte, Italia » → 'it' ; « International » → '*' ; inconnu → '' */
    function canonCountry(t) {
        const f = fold(t); if (!f) return '';
        if (WORLD.test(f)) return '*';
        if (/^[a-z]{2}$/.test(f) && COUNTRY_NAME[f]) return f;
        if (WORD_TO_CODE.has(f)) return WORD_TO_CODE.get(f);
        const parts = f.split(/\s*[,;/()]\s*/).filter(Boolean).reverse();
        for (const p of parts) if (WORD_TO_CODE.has(p)) return WORD_TO_CODE.get(p);
        for (const [w, c] of WORD_TO_CODE) if (w.length > 4 && f.includes(w)) return c;
        return '';
    }
    const C_NAME = c => T(COUNTRY_NAME[c] || c);
    const deOf = w => (I18() ? T('de {place}', {place: w}) : /^[aeiouyhàâéèêîôû]/i.test(w) ? `d’${w}` : `de ${w}`);
    const OVERSEAS = ['dz', 'ma', 'tn', 'sn', 'vn', 'nc', 'gf', 're', 'gp', 'mq', 'mg'];

    /* ═════ profils (ce que la fiche dit de sa vie) et manques ═════ */
    const PROFILES = {soldier: ['🎖', 'soldat'], officer: ['🎖', 'officier (armée)'], mpf: ['🎖', 'mort pour la France'], pow: ['✚', 'prisonnier de guerre'], sailor: ['⚓', 'marin'], emigrant: ['🚢', 'émigré'], notary: ['✒', 'notaire'],
        inheritance: ['⚖️', 'héritage, testament'], deported: ['🕯', 'déporté'], shot: ['🕯', 'fusillé'], resistant: ['🕯', 'résistant'], placed: ['👶', 'enfant placé'], noble: ['🛡', 'noblesse'],
        protestant: ['✝', 'protestant'], jewish: ['✡', 'famille juive'], railway: ['🚂', 'cheminot'], police: ['👮', 'gendarme, policier'], elected: ['🏛', 'élu'], doctor: ['⚕', 'médecin'],
        photographer: ['📷', 'photographe'], clergy: ['⛪', 'religieux'], worker: ['🏭', 'ouvrier'], inventor: ['💡', 'inventeur, savant'], artist: ['🎨', 'artiste']};
    const MISSING = {birth: 'naissance inconnue', death: 'décès inconnu', parents: 'parents inconnus', father: 'père inconnu', mother: 'mère inconnue', marriage: 'mariage inconnu'};
    // les « endroits » des lots (where / on) → un profil
    const WHERE_PROFILE = {militaire: 'soldier', emigration: 'emigrant', voyage: 'emigrant', inventeur: 'inventor', medecin: 'doctor', elu: 'elected', placement: 'placed', employeur: 'worker',
        photo: 'photographer', artiste: 'artist', recompense: 'soldier', marin: 'sailor', notaire: 'notary', deportation: 'deported'};
    const GENERIC_WHERE = ['fiche', 'person', 'lieu', 'carte', 'departement'];

    /* ═════ ce qu'on garde de la personne ═════ */
    function context(raw = {}) {
        const p = raw.person || {}, events = Array.isArray(raw.events) ? raw.events : [];
        const female = p.gender === 'female', male = p.gender === 'male';
        const ev = tags => events.find(e => tags.includes(e.tag) && e.year);
        const birth = ev(['BIRT']) || ev(['CHR', 'BAPM']), death = ev(['DEAT']) || ev(['BURI', 'CREM']);
        let by = Number(p.birth_year || birth?.year) || 0, dy = Number(p.death_year || death?.year) || 0, estimated = false;
        const years = events.map(e => Number(e.year) || 0).filter(Boolean);
        if (!by && years.length) { by = Math.min(...years) - (events.some(e => e.tag === 'MARR' && Number(e.year) === Math.min(...years)) ? 25 : 30); estimated = true; }
        if (!dy && by) { dy = Math.min(NOW, Math.max(by + 75, years.length ? Math.max(...years) : 0)); if (p.living !== 'living') estimated = true; }
        if (p.living === 'living') dy = NOW;
        const countries = new Map(), depts = new Map(), places = [];
        events.forEach(e0 => {
            let e = e0;
            // un lieu qui est lui-même un pays (« Pologne », même rangé « France » par erreur) : ce pays d'abord (P7)
            const own = WORD_TO_CODE.get(fold(String(e.place || '').split(',')[0])) || '';
            const ownIsCountry = own && own !== 'fr' && fold(String(e.place || '').split(',')[0]).length > 3;
            let c = (ownIsCountry ? own : '') || canonCountry(e.country) || canonCountry(e.place);
            if (ownIsCountry && e.dept) e = {...e, dept: null};
            if (!c && e.dept?.code) c = 'fr';
            if (c && c !== '*') { const y = Number(e.year) || 0; const cur = countries.get(c) || {from: 0, to: 0, n: 0}; if (y) { cur.from = cur.from ? Math.min(cur.from, y) : y; cur.to = Math.max(cur.to, y); } cur.n++; countries.set(c, cur); }
            if (e.dept?.code && !depts.has(e.dept.code)) depts.set(e.dept.code, {...e.dept, place: String(e.place || '').split(',')[0].trim(), year: Number(e.year) || 0, tag: e.tag});
            const town = String(e.place || '').split(',')[0].trim(); if (town && !places.includes(town)) places.push(town);
        });
        const birthIsCountry = birth && WORD_TO_CODE.get(fold(String(birth.place || '').split(',')[0])) && fold(String(birth.place || '').split(',')[0]).length > 3;
        const birthDept = birthIsCountry ? null : (birth?.dept || null), birthPlace = String(birth?.place || '').split(',')[0].trim();
        return {id: Number(p.id) || 0, name: p.name || [p.first, p.last].filter(Boolean).join(' '), first: p.first || '', last: p.last || '', female, male,
            by, dy, estimated, birthKnown: !!birth, deathKnown: !!death, birthPlace, birthDept, birthCountry: (birthIsCountry ? WORD_TO_CODE.get(fold(String(birth.place).split(',')[0])) : '') || canonCountry(birth?.country) || canonCountry(birth?.place) || (birthDept ? 'fr' : ''),
            countries, depts: [...depts.values()], places, tags: new Set(events.map(e => e.tag).filter(Boolean)),
            profiles: new Set(Array.isArray(raw.profiles) ? raw.profiles : []), missing: new Set(Array.isArray(raw.missing) ? raw.missing : []),
            searched: raw.searched && typeof raw.searched === 'object' ? raw.searched : {}, sosa: Number(p.sosa) || 0, living: p.living || '', private: !!p.private,
            // décès inconnu : il a pu vivre jusqu'à 100 ans (né en 1890, mort peut-être en 1985 : le fichier INSEE n'est pas écarté)
            dyMax: death ? dy : p.living === 'living' ? NOW : by ? Math.min(NOW, Math.max(dy, by + 100)) : 0};
    }
    const alive = (ctx, a, b) => ctx.by && ctx.dy ? Math.max(ctx.dy, ctx.dyMax || 0) >= a && ctx.by <= b : null; // null : on ne sait pas
    const ne = ctx => (ctx.female ? 'Née' : 'Né');
    const il = ctx => (ctx.female ? 'elle' : 'il');
    /** les articles des 101 départements (même table que lib/research_gaps.php gaps_departments) : « du Cher », « des Landes »… */
    const DEPT_OF = Object.fromEntries('01de l’;02de l’;03de l’;04des ;05des ;06des ;07de l’;08des ;09de l’;10de l’;11de l’;12de l’;13des ;14du ;15du ;16de la ;17de la ;18du ;19de la ;2Ade la ;2Bde la ;21de la ;22des ;23de la ;24de la ;25du ;26de la ;27de l’;28d’;29du ;30du ;31de la ;32du ;33de la ;34de l’;35d’;36de l’;37d’;38de l’;39du ;40des ;41de ;42de la ;43de la ;44de la ;45du ;46du ;47de ;48de la ;49de ;50de la ;51de la ;52de la ;53de la ;54de ;55de la ;56du ;57de la ;58de la ;59du ;60de l’;61de l’;62du ;63du ;64des ;65des ;66des ;67du ;68du ;69du ;70de la ;71de ;72de la ;73de la ;74de la ;75de ;76de la ;77de ;78des ;79des ;80de la ;81du ;82de ;83du ;84de ;85de la ;86de la ;87de la ;88des ;89de l’;90du ;91de l’;92des ;93de la ;94du ;95du ;971de la ;972de la ;973de la ;974de ;976de '
        .split(';').map(x => { const m = x.match(/^(\d{2,3}|2[AB])(.*)$/); return [m[1], m[2]]; }));
    const deptArt = d => DEPT_OF[String(d?.code || '').toUpperCase()] ?? (/^[aeiouyhéèê]/i.test(d?.name || '') ? 'de l’' : 'de ');
    /** « dans le Cher », « en Corrèze », « dans les Landes », « dans l’Ain », « à Paris » */
    const deptIn = d => { const a = deptArt(d), n = d.name; if (String(d.code) === '75' || /^(La Réunion|Mayotte)$/.test(n)) return `à ${n}`; return a === 'du ' ? `dans le ${n}` : a === 'des ' ? `dans les ${n}` : a === 'de l’' ? `dans l’${n}` : `en ${n}`; };
    /** « du Cher », « de la Corrèze », « des Landes », « de l’Ain », « d’Ille-et-Vilaine », « de Paris » */
    const deptOf = d => `${deptArt(d)}${d.name}`;
    const deptText = d => (d ? (I18() ? T('en {dept}', {dept: d.name}) : deptIn(d)) : '');
    /** « Né en 1890 en Corrèze » (ce qu'on sait de la naissance) */
    function bornText(ctx) {
        if (!ctx.by) return '';
        const pc = ctx.birthPlace && WORD_TO_CODE.get(fold(ctx.birthPlace)); // « Pologne » : un pays, pas une ville → « en Pologne »
        const where = ctx.birthDept ? ` ${deptText(ctx.birthDept)}` : pc ? ` ${countryIn(ctx, pc)}` : ctx.birthPlace ? ` ${T('à {place}', {place: ctx.birthPlace})}` : '';
        if (I18()) return T(ctx.estimated && !ctx.birthKnown ? (ctx.female ? 'Née vers {year}' : 'Né vers {year}') : (ctx.female ? 'Née en {year}' : 'Né en {year}'), {year: ctx.by}) + where;
        return `${ne(ctx)} ${ctx.estimated && !ctx.birthKnown ? 'vers' : 'en'} ${ctx.by}${where}`;
    }
    const lifeText = ctx => (ctx.by ? `${ctx.estimated && !ctx.birthKnown ? T('vers') + ' ' : ''}${ctx.by}–${ctx.deathKnown ? ctx.dy : '?'}` : '');
    const countryIn = (ctx, c) => { const n = COUNTRY_NAME[c] || c; if (I18()) return T('en {country}', {country: T(n)}); if (n === 'États-Unis' || n === 'Pays-Bas') return `aux ${n}`; return ['Algérie', 'Indochine', 'Italie', 'Espagne', 'Allemagne', 'Irlande', 'Australie', 'Argentine', 'Autriche', 'Ukraine', 'Écosse'].includes(n) ? `en ${n}` : /^[AEIOUÉ]/.test(n) ? `en ${n}` : n === 'États-Unis' || n === 'Pays-Bas' ? `aux ${n}` : ['Royaume-Uni', 'Luxembourg', 'Brésil', 'Danemark', 'Canada', 'Portugal', 'Maroc', 'Sénégal'].includes(n) ? `au ${n}` : `en ${n}`; };

    /* ═════ les règles des sites qu'on connaît (clés de « Chercher sur internet » et des lots) ═════ */
    const S = (o) => o;
    /** années où l'on meurt « à la guerre » (1870-71, 14-18, 39-45, Indochine, Algérie), avec un an pour les blessés et disparus */
    const WAR_DEATHS = [[1870, 1872], [1914, 1921], [1939, 1946], [1946, 1963]];
    const war14 = ctx => T(ctx.profiles.has('soldier') || ctx.profiles.has('mpf') ? (ctx.female ? '{born} : elle a fait la guerre de 14' : '{born} : il a fait la guerre de 14') : (ctx.female ? '{born} : elle a sans doute fait la guerre de 14' : '{born} : il a sans doute fait la guerre de 14'), {born: bornText(ctx)});
    const war39 = ctx => T(ctx.female ? '{born} : elle avait l’âge d’être mobilisé en 1939-1945' : '{born} : il avait l’âge d’être mobilisé en 1939-1945', {born: bornText(ctx)});
    /** un registre des MORTS d'une guerre (règles avec diedIn) : la phrase, que le décès soit connu ou non */
    const warDead = ctx => (ctx.deathKnown ? T(ctx.female ? 'Morte en {year} : son nom est peut-être dans ce registre des morts de la guerre' : 'Mort en {year} : son nom est peut-être dans ce registre des morts de la guerre', {year: ctx.dy})
        : T(ctx.female ? '{born} : si elle est morte à la guerre, son nom est dans ce registre' : '{born} : s’il est mort à la guerre, son nom est dans ce registre', {born: bornText(ctx)}));
    /** la presse ancienne d'un pays */
    const pressWhy = c => ctx => T('Les journaux anciens {where} : naissances, mariages, décès, faits divers', {where: countryIn(ctx, c)});
    const RULES = {
        // moteurs de recherche : jamais en tête
        google: S({base: 0.5}), bing: S({base: 0.1}), duckduckgo: S({base: 0.2}), qwant: S({base: 0.2}), ecosia: S({base: 0}), brave: S({base: 0}), startpage: S({base: 0}), yahoo: S({base: 0}), yandex: S({base: 0}), baidu: S({base: 0}), mojeek: S({base: 0}),
        // grands sites de généalogie
        geneanet: S({base: 2.2, missing: ['birth', 'parents', 'father', 'mother', 'marriage', 'death'], why: ctx => T(ctx.countries.has('fr') ? 'Les arbres et relevés des généalogistes français : quelqu’un a peut-être déjà trouvé ses parents' : 'Des millions d’arbres et de relevés : quelqu’un a peut-être déjà cherché')}),
        familysearch: S({base: 2, missing: ['birth', 'parents', 'father', 'mother', 'marriage', 'death'], why: ctx => [...ctx.countries.keys()].some(c => c !== 'fr') ? T('Actes indexés du monde entier, gratuits ({list})', {list: [...ctx.countries.keys()].filter(c => c !== 'fr').map(c => C_NAME(c)).join(', ')}) : T('Actes indexés gratuits (un compte gratuit est demandé)')}),
        so5_fs_records: S({base: 1.6, missing: ['birth', 'parents', 'marriage', 'death']}),
        so5_fs_catalog: S({base: 1, missing: ['birth', 'parents', 'father', 'mother', 'marriage'], why: ctx => (ctx.places[0] ? T('Les registres filmés {of} (catalogue FamilySearch)', {of: deOf(ctx.places[0])}) : T('Les registres filmés de ses communes (catalogue FamilySearch)'))}),
        wikitree: S({base: 0.8}), geni: S({base: 0.6}), filae: S({base: 1.2, countries: ['fr'], paid: true}), myheritage: S({base: 1, paid: true}), ancestry: S({base: 1, paid: true}), findmypast: S({base: 0.6, countries: ['gb', 'ie', 'us'], paid: true}),
        // décès
        matchid: S({countries: ['fr'], from: 1970, to: NOW, missing: ['death'], base: 1, why: ctx => (ctx.deathKnown ? T('Décès en {year} : le fichier des décès de l’INSEE (depuis 1970)', {year: ctx.dy}) : T(ctx.female ? '{born} : si elle est morte après 1970, son décès est dans le fichier de l’INSEE' : '{born} : s’il est mort après 1970, son décès est dans le fichier de l’INSEE', {born: bornText(ctx)}))}),
        findagrave: S({base: 0.6, missing: ['death'], why: () => T('Tombes photographiées par des bénévoles')}), billiongraves: S({base: 0.4, missing: ['death']}),
        // militaires
        memoiredeshommes: S({countries: ['fr'], born: [1865, 1901], sex: 'male', profiles: ['soldier', 'mpf', 'pow'], base: 1.2, why: war14}),
        so_mdh_mpf1418: S({countries: ['fr'], born: [1865, 1901], diedIn: [[1914, 1921]], sex: 'male', profiles: ['soldier', 'mpf'], base: 1, why: war14}),
        so_mdh_mpf3945: S({countries: ['fr'], born: [1890, 1927], diedIn: [[1939, 1946]], sex: 'male', profiles: ['soldier', 'mpf', 'resistant', 'deported'], base: 0.6, why: war39}),
        so_mdh_sepultures: S({countries: ['fr'], born: [1865, 1927], diedIn: [[1914, 1921], [1939, 1946]], sex: 'male', profiles: ['soldier', 'mpf'], missing: ['death'], base: 0.4}),
        so_mdh_hors_mpf: S({countries: ['fr'], born: [1850, 1927], sex: 'male', profiles: ['soldier'], require: ['profile'], base: 0.4}),
        so_mdh_marins: S({countries: ['fr'], born: [1850, 1927], profiles: ['sailor'], require: ['profile'], base: 0.5}),
        so_mdh_jmo: S({countries: ['fr'], born: [1865, 1901], sex: 'male', profiles: ['soldier'], require: ['profile'], base: 0.5, why: () => T('Le journal de marche de son régiment : où il était, jour après jour')}),
        so_matricules_ad: S({countries: ['fr'], born: [1847, 1921], sex: 'male', base: 0.9, profiles: ['soldier'], why: ctx => T('{born} : sa fiche matricule (classe {year}) dit sa taille, son métier, ses adresses et ses parents', {born: bornText(ctx), year: ctx.by + 20})}),
        so_francearchives_noms: S({countries: ['fr'], born: [1847, 1921], sex: 'male', base: 1}),
        so_grand_memorial: S({countries: ['fr'], born: [1847, 1921], sex: 'male', base: 0.5}),
        so3_cicr_pg: S({born: [1860, 1902], sex: 'male', profiles: ['pow', 'soldier'], base: 0.3}),
        leonore: S({countries: ['fr'], profiles: ['soldier', 'elected', 'doctor', 'inventor', 'artist'], base: 0.5, to: 1977, why: () => T('Les dossiers de la Légion d’honneur (morts avant 1977)')}),
        so_leonore: S({countries: ['fr'], profiles: ['soldier', 'elected'], base: 0.3, to: 1977}),
        so5_sainte_helene: S({countries: ['fr'], born: [1765, 1800], sex: 'male', profiles: ['soldier'], base: 0.5, why: ctx => T('{born} : un soldat de Napoléon a peut-être reçu la médaille de Sainte-Hélène', {born: bornText(ctx)})}),
        so4_morts_1870: S({countries: ['fr'], born: [1835, 1853], diedIn: [[1870, 1872]], sex: 'male', base: 0.6, why: ctx => T(ctx.female ? '{born} : elle avait l’âge de faire la guerre de 1870' : '{born} : il avait l’âge de faire la guerre de 1870', {born: bornText(ctx)})}),
        so4_memorialgenweb: S({countries: ['fr'], born: [1840, 1927], diedIn: WAR_DEATHS, sex: 'male', profiles: ['soldier', 'mpf'], base: 0.4}),
        so2_shd_officiers: S({countries: ['fr'], profiles: ['soldier'], require: ['profile'], base: 0.4}),
        // gens de mer
        so2_shd_marins: S({countries: ['fr'], profiles: ['sailor'], require: ['profile'], base: 1, why: () => T('Un marin : l’inscription maritime suit chaque embarquement')}),
        so6_marins_shd: S({countries: ['fr'], profiles: ['sailor'], require: ['profile'], base: 1, why: () => T('Un marin : l’inscription maritime de son port (quartier maritime)')}),
        so4_roles_equipage: S({countries: ['fr'], profiles: ['sailor'], require: ['profile'], base: 0.8}),
        // émigration
        so2_ellis: S({profiles: ['emigrant'], events: ['EMIG', 'IMMI', 'NATU'], countries: ['us'], from: 1892, to: 1924, base: 0.5, why: ctx => T(ctx.profiles.has('emigrant') ? (ctx.female ? 'Partie en Amérique : les listes de passagers d’Ellis Island (1892-1924)' : 'Parti en Amérique : les listes de passagers d’Ellis Island (1892-1924)') : (ctx.female ? 'Elle a vécu aux États-Unis : les arrivées à Ellis Island (1892-1924)' : 'Il a vécu aux États-Unis : les arrivées à Ellis Island (1892-1924)'))}),
        so5_castle_garden: S({profiles: ['emigrant'], events: ['EMIG', 'IMMI', 'NATU'], countries: ['us'], from: 1820, to: 1892, base: 0.5, why: () => T('Arrivées à New York avant Ellis Island (1820-1892)')}),
        so2_an_naturalisation: S({profiles: ['emigrant'], events: ['NATU', 'IMMI'], countries: ['fr'], from: 1883, to: 1930, base: 0.3, why: () => T('Venu d’ailleurs : les décrets de naturalisation (1883-1930)')}),
        so5_fichier_origine: S({countries: ['ca'], profiles: ['emigrant'], base: 0.5}), so5_cea_acadie: S({countries: ['ca'], base: 0.5}),
        // notaires et héritages
        so2_an_minutier: S({profiles: ['notary', 'inheritance'], events: ['WILL', 'PROB', 'DEED', 'MARC'], place: /\bparis\b/, missing: ['marriage'], base: 0.3, why: ctx => T(ctx.places.some(x => /paris/i.test(x)) ? 'Il a vécu à Paris : les actes de ses notaires (contrats de mariage, inventaires, testaments)' : 'Un héritage, un testament : le Minutier central des notaires de Paris')}),
        so6_minutier: S({profiles: ['notary', 'inheritance'], events: ['WILL', 'PROB', 'DEED', 'MARC'], place: /\bparis\b/, base: 0.3}),
        so2_an_siv: S({profiles: ['notary', 'inheritance'], base: 0.2}),
        // déportation, répression : ton sobre
        yadvashem: S({profiles: ['deported', 'jewish'], require: ['profile'], from: 1933, to: 1945, base: 0.3, why: () => T('Sa fiche dit une déportation : les noms des victimes de la Shoah')}),
        arolsen: S({profiles: ['deported', 'pow', 'resistant'], require: ['profile'], from: 1933, to: 1950, base: 0.3, why: () => T('Les archives des persécutions nazies (déportés, travailleurs forcés, personnes déplacées)')}),
        so2_shoah_memorial: S({profiles: ['deported', 'jewish'], require: ['profile'], from: 1939, to: 1945, countries: ['fr'], base: 0.3, why: () => T('Le Mémorial de la Shoah : les noms des déportés de France')}),
        so2_fmd_livre: S({profiles: ['deported', 'resistant'], require: ['profile'], from: 1939, to: 1945, countries: ['fr'], base: 0.3, why: () => T('Le livre-mémorial des déportés de France')}),
        so2_maitron_fusilles: S({profiles: ['shot', 'resistant'], require: ['profile'], from: 1939, to: 1945, countries: ['fr'], base: 0.3, why: () => T('Le Maitron des fusillés et exécutés (1940-1944)')}),
        so7_cfyv_justes: S({profiles: ['resistant'], require: ['profile'], from: 1939, to: 1945, countries: ['fr'], base: 0.1}),
        // enfants placés, colonies, protestants, Paris
        so7_ap_paris: S({profiles: ['placed'], require: ['profile'], place: /\bparis\b/, base: 0.6}), so7_enfants_fa: S({profiles: ['placed'], require: ['profile'], base: 0.6}),
        so2_anom_ec: S({countries: OVERSEAS, base: 1.5, why: ctx => T(ctx.female ? 'Elle a vécu {where} : l’état civil des anciennes colonies (ANOM)' : 'Il a vécu {where} : l’état civil des anciennes colonies (ANOM)', {where: countryIn(ctx, [...ctx.countries.keys()].find(c => OVERSEAS.includes(c)))})}),
        so2_anom_bagnards: S({countries: ['gf', 'nc'], base: 0.2}),
        so4_huguenots: S({profiles: ['protestant'], require: ['profile'], base: 0.8, why: () => T('Une famille protestante : les registres des réfugiés huguenots')}),
        so3_paris_ec: S({place: /\bparis\b/, missing: ['birth', 'marriage', 'death', 'parents'], base: 0.6, why: () => T('Il a vécu à Paris : l’état civil reconstitué (avant 1860)')}),
        // métiers
        so5_memorial_cheminots: S({profiles: ['railway'], require: ['profile'], base: 0.6}), so5_memorial_gendarmes: S({profiles: ['police'], require: ['profile'], base: 0.6}), so5_memorial_policiers: S({profiles: ['police'], require: ['profile'], base: 0.6}),
        so5_maitron: S({profiles: ['worker', 'railway', 'elected', 'resistant'], base: 0.2}), so5_anmt: S({profiles: ['worker', 'railway'], base: 0.2}),
        so3_sycomore: S({profiles: ['elected'], require: ['profile'], base: 0.6}), so3_senat_anciens: S({profiles: ['elected'], require: ['profile'], base: 0.5}),
        so3_biusante_bio: S({profiles: ['doctor'], require: ['profile'], base: 0.6}), so3_biusante_theses: S({profiles: ['doctor'], require: ['profile'], base: 0.5}),
        so5_daguerre: S({profiles: ['photographer'], require: ['profile'], base: 0.6}), so5_portraitsepia: S({profiles: ['photographer'], require: ['profile'], base: 0.5}),
        // recensements et presse
        socface: S({countries: ['fr'], from: 1836, to: 1936, base: 1.3, why: ctx => T(ctx.female ? 'Elle a vécu en France entre 1836 et 1936 : les recensements nominatifs (SocFace)' : 'Il a vécu en France entre 1836 et 1936 : les recensements nominatifs (SocFace)')}),
        gallica: S({base: 0.8, countries: ['fr'], to: 1950}), retronews: S({base: 0.6, countries: ['fr'], from: 1780, to: 1950, paid: 'partiel'}), francearchives: S({base: 0.7, countries: ['fr']}),
        chroniclingamerica: S({countries: ['us'], to: 1963, base: 0.5}), trove: S({countries: ['au'], base: 0.5}), delpher: S({countries: ['nl'], base: 0.5}), anno: S({countries: ['at'], base: 0.5}),
        so4_trove: S({countries: ['au'], base: 0.5}), so4_paperspast: S({countries: ['nz'], base: 0.5}), so4_delpher: S({countries: ['nl'], base: 0.5}), so4_chroniclingamerica: S({countries: ['us'], base: 0.5}),
        newspapers: S({countries: ['us'], base: 0.4, paid: true}),
        // pays : l'état civil et les registres
        so3_antenati_nom: S({countries: ['it'], missing: ['birth', 'parents', 'father', 'mother', 'marriage', 'death'], base: 2, why: ctx => T(ctx.female ? 'Elle a vécu en Italie : l’état civil italien numérisé (Antenati)' : 'Il a vécu en Italie : l’état civil italien numérisé (Antenati)')}),
        so3_pares: S({countries: ['es'], base: 1.2}), so3_torre_tombo: S({countries: ['pt'], base: 1.2}), so3_geneteka: S({countries: ['pl'], base: 1.5}), so3_openarchives: S({countries: ['nl', 'be'], base: 1.5}),
        so3_freebmd: S({countries: ['gb'], from: 1837, to: 1990, base: 1.5}), so3_freecen: S({countries: ['gb'], from: 1841, to: 1911, base: 1}), so3_banq: S({countries: ['ca'], base: 1.5}), so3_bac_lac: S({countries: ['ca'], base: 1}), so3_nara: S({countries: ['us'], base: 1}),
        so2_be_arch: S({countries: ['be'], base: 1.5}), so2_ch_canton: S({countries: ['ch'], base: 1.5}),
        so4_matricula: S({countries: ['de', 'at', 'pl'], base: 1.2}), so4_digitalarkivet: S({countries: ['no'], base: 1.5}), so4_riksarkivet: S({countries: ['se'], base: 1.5}), so4_danishfamilysearch: S({countries: ['dk'], base: 1.5}),
        so4_irishgenealogy: S({countries: ['ie'], base: 1.5}), so4_portafontium: S({countries: ['cz', 'de'], base: 1}), so4_hungaricana: S({countries: ['hu'], base: 1}), so4_jewishgen: S({profiles: ['jewish'], require: ['profile'], base: 0.8}),
        so6_hiski: S({countries: ['fi'], base: 1.5}), so6_scotlandspeople: S({countries: ['gb'], base: 0.8, paid: true}), so6_oldbailey: S({countries: ['gb'], from: 1674, to: 1913, base: 0.2}),
        so7_ape: S({countries: ['de', 'it', 'es', 'be', 'nl', 'pl', 'cz', 'at', 'hu', 'pt', 'ch', 'lu', 'dk', 'se', 'no', 'fi', 'ie', 'gb'], base: 0.8}),
        so7_compgen_ofb: S({countries: ['de'], base: 1}), so7_archion: S({countries: ['de'], profiles: ['protestant'], base: 0.8, paid: true}), so7_archivni_mapy: S({countries: ['cz'], base: 0.5}), so7_mapire: S({countries: ['at', 'hu', 'cz'], base: 0.4}),
        so7_cercle_dept: S({countries: ['fr'], missing: ['birth', 'parents', 'father', 'mother', 'marriage', 'death'], base: 1.4, why: ctx => (I18() ? (ctx.depts[0] ? T('Les bénévoles du cercle généalogique {of} relèvent les actes de leurs communes', {of: T('de {place}', {place: ctx.depts[0].name})}) : T('Les bénévoles du cercle généalogique du département relèvent les actes de leurs communes')) : `Les bénévoles du cercle généalogique ${ctx.depts[0] ? deptOf(ctx.depts[0]) : 'du département'} relèvent les actes de leurs communes`)}),
        so7_fs_wiki: S({base: 0.5, why: () => T('Le mode d’emploi des archives du pays ou de la région (FamilySearch Wiki)')}),
        so5_geneawiki: S({countries: ['fr'], base: 0.4}), so4_geopatronyme: S({countries: ['fr'], missing: ['parents', 'father', 'mother'], base: 0.4, why: ctx => (ctx.last ? T('Où vivaient les {name} entre 1891 et 1990 : pour trouver d’où vient la famille', {name: ctx.last}) : T('Où vivaient les gens de ce nom entre 1891 et 1990 : pour trouver d’où vient la famille'))}),
        so4_cassini: S({countries: ['fr'], base: 0.1}), so4_geneanet_releves: S({countries: ['fr'], missing: ['death'], base: 0.6}), so4_cimetieres_de_france: S({countries: ['fr'], missing: ['death'], base: 0.5}),
        so3_cths: S({profiles: ['inventor', 'artist', 'doctor', 'elected'], base: 0.2}), so3_polytechnique: S({profiles: ['officer', 'inventor'], require: ['profile'], born: [1775, 1925], sex: 'male', base: 0.1}), // P4 : « officier » ou « savant », pas un simple soldat
        // monuments aux morts : des décès à partir de 1870 (P4 : un soldat mort en 1822 n'y est pas)
        so7_monumentsmorts: S({countries: ['fr'], from: 1870, profiles: ['soldier', 'mpf'], base: 0.4}), so4_memorialgenweb_commune: S({countries: ['fr'], from: 1870, base: 0.3}),
        // ═════ lot 8 (app-sources-ouvertes-8-core.js) : sites gratuits de France et d'ailleurs ═════
        // France et outre-mer
        so8_geneabank: S({countries: ['fr'], missing: ['birth', 'parents', 'father', 'mother', 'marriage', 'death'], base: 1.1, paid: 'partiel', why: () => T('Les relevés de nombreux cercles généalogiques réunis : gratuits si tu es adhérent d’un cercle')}),
        so8_geneawiki_releves: S({countries: ['fr'], missing: ['birth', 'parents', 'father', 'mother', 'marriage', 'death'], base: 0.8, why: () => T('Les relevés gratuits des bénévoles, rangés par département et par commune')}),
        so8_francais_libres: S({countries: ['fr'], born: [1900, 1927], profiles: ['resistant', 'soldier'], require: ['profile'], base: 0.2, why: () => T('Les Français libres (1940-1943) : une fiche pour chacun')}),
        so8_cgj: S({profiles: ['jewish'], require: ['profile'], base: 0.8, why: () => T('Une famille juive : les bases du Cercle de généalogie juive')}),
        so8_ghcaraibe: S({countries: ['gp', 'mq', 'gf'], base: 1, missing: ['birth', 'parents', 'marriage'], why: () => T('Une famille des Antilles ou de Guyane : les articles et relevés de GHC')}),
        so8_anchoukaj: S({countries: ['gp', 'mq'], from: 1780, to: 1900, base: 0.8, why: () => T('Les noms donnés aux esclaves libérés en 1848 (Guadeloupe, Martinique)')}),
        // morts des guerres hors de France : diedIn écarte un décès connu hors des guerres
        so8_cwgc: S({countries: ['gb', 'ie', 'ca', 'au', 'nz'], born: [1860, 1930], diedIn: [[1914, 1921], [1939, 1947]], profiles: ['soldier'], base: 0.8, why: warDead}),
        so8_volksbund: S({countries: ['de', 'at'], born: [1855, 1930], diedIn: [[1914, 1921], [1939, 1947]], profiles: ['soldier'], base: 0.8, why: warDead}),
        so8_wardead_be: S({countries: ['be'], born: [1865, 1937], diedIn: [[1914, 1920], [1939, 1946], [1950, 1956]], profiles: ['soldier'], base: 0.8, why: warDead}),
        so8_caduti_gg: S({countries: ['it'], born: [1866, 1902], diedIn: [[1915, 1921]], sex: 'male', profiles: ['soldier'], base: 0.8, why: warDead}),
        so8_ogs_nl: S({countries: ['nl'], born: [1860, 1945], diedIn: [[1939, 1963]], profiles: ['soldier', 'deported', 'resistant'], base: 0.7, why: warDead}),
        so8_cvwm: S({countries: ['ca'], born: [1860, 1995], diedIn: [[1899, 1902], [1914, 1921], [1939, 1947], [1950, 1954], [2001, 2014]], profiles: ['soldier'], base: 0.8, why: warDead}),
        so8_abmc: S({countries: ['us'], born: [1860, 1955], diedIn: [[1917, 1921], [1941, 1946], [1950, 1954], [1964, 1975]], profiles: ['soldier'], base: 0.6, why: warDead}),
        so8_sotasampo: S({countries: ['fi'], born: [1870, 1930], diedIn: [[1939, 1946]], profiles: ['soldier'], base: 0.8, why: warDead}),
        so8_obd_memorial: S({countries: ['ru', 'ua'], born: [1870, 1930], diedIn: [[1941, 1946]], profiles: ['soldier'], base: 0.8, why: warDead}),
        // soldats (blessés, disparus et morts) : pas seulement des morts
        so8_verlustlisten: S({countries: ['de'], born: [1860, 1901], sex: 'male', profiles: ['soldier', 'pow'], base: 0.8, why: war14}),
        so8_verlustlisten_at: S({countries: ['at', 'hu', 'cz', 'sk'], born: [1860, 1901], sex: 'male', profiles: ['soldier', 'pow'], base: 0.8, why: war14}),
        // presse ancienne
        so8_belgicapress: S({countries: ['be'], base: 0.6, why: pressWhy('be')}), so8_eluxemburgensia: S({countries: ['lu'], base: 0.7, why: pressWhy('lu')}),
        so8_e_newspaperarchives: S({countries: ['ch'], base: 0.6, why: pressWhy('ch')}), so8_hemeroteca_bne: S({countries: ['es'], base: 0.5, why: pressWhy('es')}),
        so8_ddb_zeitungen: S({countries: ['de'], base: 0.6, why: pressWhy('de')}), so8_welsh_newspapers: S({countries: ['gb'], from: 1804, to: 1919, base: 0.3, why: pressWhy('gb')}),
        so8_hemeroteca_br: S({countries: ['br'], base: 0.6, why: pressWhy('br')}),
        so8_digi_fi: S({countries: ['fi'], from: 1771, to: 1939, base: 0.6, why: pressWhy('fi')}), so8_nb_no: S({countries: ['no'], from: 1763, base: 0.6, why: pressWhy('no')}),
        so8_tidningar_se: S({countries: ['se'], to: 1950, base: 0.6, why: pressWhy('se')}), so8_mediestream_dk: S({countries: ['dk'], from: 1666, to: 1950, base: 0.6, why: pressWhy('dk')}),
        so8_kramerius_cz: S({countries: ['cz'], from: 1700, to: 1950, base: 0.6, why: pressWhy('cz')}),
        so8_digipress: S({countries: ['de'], to: 1950, base: 0.4, why: () => T('Les journaux de Bavière : si sa famille vivait à Munich, Augsbourg, Nuremberg…')}),
        // Shoah : ton sobre, seulement si la fiche le dit
        so8_joodsmonument: S({profiles: ['deported', 'jewish'], require: ['profile'], countries: ['nl'], from: 1933, to: 1945, diedIn: [[1940, 1946]], base: 0.3, why: () => T('Sa fiche dit une déportation : les noms des victimes de la Shoah')}),
        so8_gedenkbuch: S({profiles: ['deported', 'jewish'], require: ['profile'], countries: ['de'], from: 1933, to: 1945, diedIn: [[1933, 1946]], base: 0.3, why: () => T('Sa fiche dit une déportation : les noms des victimes de la Shoah')}),
        // registres, recensements, index
        so8_wiewaswie: S({countries: ['nl'], missing: ['birth', 'parents', 'marriage', 'death'], base: 1.2, paid: 'partiel'}), so8_archieven_nl: S({countries: ['nl'], missing: ['birth', 'parents', 'marriage', 'death'], base: 1.3}),
        so8_genteam: S({countries: ['at', 'cz', 'hu', 'sk'], missing: ['birth', 'parents', 'marriage', 'death'], base: 1.2}), so8_famn_ch: S({countries: ['ch'], missing: ['parents', 'father', 'mother'], base: 1}),
        so8_freereg: S({countries: ['gb'], to: 1900, missing: ['birth', 'parents', 'marriage', 'death'], base: 1.2}), so8_tna_discovery: S({countries: ['gb'], base: 0.7}),
        so8_census_ie: S({countries: ['ie'], from: 1901, to: 1911, base: 1.2}), so8_nli_registers: S({countries: ['ie'], from: 1740, to: 1880, missing: ['birth', 'parents', 'marriage'], base: 1}),
        so8_szukajwarchiwach: S({countries: ['pl'], missing: ['birth', 'parents', 'marriage', 'death'], base: 1.2}), so8_poznan_project: S({countries: ['pl', 'de'], from: 1800, to: 1899, missing: ['marriage', 'parents'], base: 0.9}),
        so8_basia: S({countries: ['pl'], missing: ['birth', 'parents', 'marriage', 'death'], base: 0.8}),
        so8_saaga: S({countries: ['ee'], missing: ['birth', 'parents', 'marriage', 'death'], base: 1.4}), so8_raduraksti: S({countries: ['lv'], to: 1940, missing: ['birth', 'parents', 'marriage', 'death'], base: 1.4}),
        so8_epaveldas: S({countries: ['lt'], missing: ['birth', 'parents', 'marriage', 'death'], base: 1.3}), so8_actapublica: S({countries: ['cz'], missing: ['birth', 'parents', 'marriage', 'death'], base: 1.2}),
        so8_glo_records: S({countries: ['us'], from: 1788, to: 1970, base: 0.6}), so8_usgenweb: S({countries: ['us'], missing: ['birth', 'death', 'marriage'], base: 0.8}),
        so8_nosorigines: S({countries: ['ca'], missing: ['birth', 'parents', 'father', 'mother', 'marriage'], base: 1.2}), so8_automatedgenealogy: S({countries: ['ca'], from: 1851, to: 1911, base: 1}),
        // émigration
        so8_ddd_emigrants: S({countries: ['dk'], profiles: ['emigrant'], events: ['EMIG'], from: 1868, to: 1910, base: 0.6}),
        so8_norwayheritage: S({countries: ['no'], profiles: ['emigrant'], events: ['EMIG'], from: 1825, to: 1925, base: 0.6}),
        so8_passagierlisten: S({countries: ['de'], profiles: ['emigrant'], events: ['EMIG'], from: 1920, to: 1939, base: 0.5}),
        so8_stevemorse: S({countries: ['us'], profiles: ['emigrant'], events: ['EMIG', 'IMMI', 'NATU'], base: 0.4}),
        so8_cemla: S({countries: ['ar'], profiles: ['emigrant'], events: ['IMMI', 'EMIG'], from: 1800, to: 1960, base: 0.8}),
    };
    // les mêmes règles sous l'autre forme de clé (lot 1 : « memoiredeshommes » de l'app = « so_… » du lot)
    const ALIAS = {so_gallica: 'gallica', so_retronews: 'retronews', so_europeana: 'europeana', so6_ancestry: 'ancestry', so6_myheritage: 'myheritage', so6_filae: 'filae', so5_wikitree: 'wikitree'};
    function addRules(map) { if (map && typeof map === 'object') Object.entries(map).forEach(([k, r]) => { if (r && typeof r === 'object') RULES[String(k)] = {...(RULES[k] || {}), ...r}; }); return RULES; }

    /* ═════ payant ? ═════ */
    function isPaid(site) {
        const r = ruleOf(site);
        const v = site?.paid ?? r?.paid;
        if (v === true || v === 'oui') return 'paid';
        if (v === 'partiel' || v === 'partly') return 'partly';
        if (v === 'bibliotheque') return 'library';
        return '';
    }
    function ruleOf(site) {
        if (!site) return null;
        const k = String(site.key || '');
        const own = site.rel && typeof site.rel === 'object' ? site.rel : null;
        const r = RULES[k] || RULES[ALIAS[k]] || (site.raw ? RULES[site.raw] : null) || (site.existing ? RULES[site.existing] : null) || null;
        return own ? {...(r || {}), ...own} : r;
    }

    /* ═════ la note d'un site pour une personne ═════ */
    function score(site, ctx) {
        const r = ruleOf(site) || {};
        const reasons = [];
        let s = Number(r.base ?? site.base ?? 0.4) || 0, out = '', outKind = '', strong = false;
        const setOut = (k, why) => { if (!out && why) { out = why; outKind = k; } };
        // pays
        // les pays de la règle passent devant ceux du lot (« Europe », « Monde » ne disent rien)
        const raw = r.countries?.length ? r.countries : [...(Array.isArray(site.countries) ? site.countries : []), site.country];
        const want = [...new Set(raw.map(c => (typeof c === 'string' && c.length === 2 && COUNTRY_NAME[c] ? c : canonCountry(c))).filter(c => c && c !== '*'))];
        let countryMiss = '';
        if (want.length) {
            const hit = want.find(c => ctx.countries.has(c));
            if (hit) { s += hit === 'fr' ? 1 : 4; strong = strong || hit !== 'fr'; if (hit !== 'fr' && !r.why) reasons.push(T(ctx.female ? 'Elle a vécu {where}' : 'Il a vécu {where}', {where: countryIn(ctx, hit)})); }
            else if (ctx.countries.size) countryMiss = want.length === 1 ? T('pas de lieu {where}', {where: countryIn(ctx, want[0])}) : T('pas de lieu dans ces pays');
            else s -= 1; // aucun lieu connu : on ne peut pas dire
        }
        // époque couverte
        const yrs = Array.isArray(site.years) ? site.years : null;
        const from = Number(r.from ?? yrs?.[0]) || 0, to = Number(r.to ?? yrs?.[1]) || 0;
        if ((from || to) && ctx.by) {
            const a = alive(ctx, from || -9999, to || 9999);
            if (a === false) setOut('years', T('sa vie ({life}) n’est pas dans les années du site ({from}–{to})', {life: lifeText(ctx), from: from || '…', to: to || '…'}));
            else if (from && to && to - from < 120) { s += 1; reasons.push(ctx.by >= from && ctx.dy <= to ? T('Ses années ({life}) sont dans celles du site ({from}–{to})', {life: lifeText(ctx), from, to}) : T('Sa vie ({life}) croise les années du site ({from}–{to})', {life: lifeText(ctx), from, to})); } // P5
        }
        // né dans la bonne tranche (soldats…)
        if (Array.isArray(r.born) && ctx.by) {
            if (ctx.by >= r.born[0] && ctx.by <= r.born[1]) { s += 3; strong = true; }
            else setOut('years', T(ctx.female ? 'née en {year}, hors des années {from}–{to}' : 'né en {year}, hors des années {from}–{to}', {year: ctx.by, from: r.born[0], to: r.born[1]}));
        } else if (Array.isArray(r.born) && !ctx.by) s -= 1;
        // les morts d'une guerre : un décès connu hors de ses années l'écarte (sauf « mort pour la France » sur la fiche)
        if (Array.isArray(r.diedIn) && r.diedIn.length && ctx.deathKnown && ctx.dy && !ctx.profiles.has('mpf')
            && !r.diedIn.some(([a, b]) => ctx.dy >= a && ctx.dy <= b)) setOut('years', T(ctx.female ? 'morte en {year}, pas pendant une guerre' : 'mort en {year}, pas pendant une guerre', {year: ctx.dy}));
        if (r.sex && ((r.sex === 'male' && ctx.female) || (r.sex === 'female' && ctx.male))) setOut('sex', T(ctx.female ? 'pour les hommes' : 'pour les femmes'));
        // profils (règle, ou « where / on » des lots)
        const whereList = [...(Array.isArray(site.where) ? site.where : []), ...(Array.isArray(site.on) ? site.on : [])];
        // P4 : un « endroit » de lot ne crée un profil que si la règle du site n'en donne pas (la règle des gendarmes dit « gendarme »)
        const ruleProfs = Array.isArray(r.profiles) && r.profiles.length;
        const fromWhere = ruleProfs ? [] : whereList.map(w => WHERE_PROFILE[w]).filter(Boolean);
        const profs = [...new Set([...(r.profiles || []), ...fromWhere])];
        const onlyFor = (r.require || []).includes('profile') || (!ruleProfs && whereList.length && !whereList.some(w => GENERIC_WHERE.includes(w)) && fromWhere.length);
        const ph = profs.find(k => ctx.profiles.has(k));
        if (ph) { s += 5; strong = true; reasons.push(T('Sa fiche dit : {what}', {what: T(PROFILES[ph]?.[1] || ph)})); }
        else if (onlyFor && profs.length) setOut('profile', T('seulement {list}', {list: profs.slice(0, 2).map(k => `« ${T(PROFILES[k]?.[1] || k)} »`).join(' ' + T('ou') + ' ')}));
        // événements
        const evh = (r.events || []).find(t => ctx.tags.has(t));
        if (evh) { s += 4; strong = true; if (!ph) reasons.push(T({EMIG: 'Sa fiche a une émigration', IMMI: 'Sa fiche a une immigration', NATU: 'Sa fiche a une naturalisation', WILL: 'Sa fiche a un testament', PROB: 'Sa fiche a une succession', DEED: 'Sa fiche a un acte notarié', MARC: 'Sa fiche a un contrat de mariage'}[evh] || 'Sa fiche a l’événement {tag}', {tag: evh})); }
        // un site fait pour un profil ou un événement que la fiche n'a pas : en bas, et sans sa phrase (« Venu d'ailleurs… » pour un Corrézien)
        // P6 : un site dont le pays correspond (Geneteka pour un homme né en Pologne) n'est pas « hors sujet »
        const countryHit = want.length && want.some(c => c !== 'fr' && ctx.countries.has(c));
        const offTopic = (profs.length || (r.events || []).length) && !ph && !evh && !countryHit && !(r.place instanceof RegExp && ctx.places.some(x => r.place.test(fold(x)))) && !(Array.isArray(r.born) && ctx.by >= r.born[0] && ctx.by <= r.born[1]);
        if (offTopic) { s -= 1.5; if (!Array.isArray(r.born)) reasons.length = 0; }
        // un pays qui ne va pas : écarté, sauf pour un émigré (un émigré sans lieu en Amérique) — P4 : un simple « soldat » ne lève pas l'exclusion
        const emigrantHit = ph === 'emigrant' || ['EMIG', 'IMMI', 'NATU'].includes(evh);
        if (countryMiss && !emigrantHit) setOut('country', countryMiss);
        // un registre français par âge (soldats, matricules) : pas pour quelqu'un né à l'étranger, sauf si sa fiche le dit
        if (Array.isArray(r.born) && want.includes('fr') && ctx.birthCountry && ctx.birthCountry !== 'fr' && !ph) setOut('birthplace', T(ctx.female ? 'née hors de France ({country})' : 'né hors de France ({country})', {country: C_NAME(ctx.birthCountry)}));
        // lieu précis (Paris…)
        const placeRe = r.place instanceof RegExp ? r.place : site.place instanceof RegExp ? site.place : null;
        if (placeRe) { if (ctx.places.some(x => placeRe.test(fold(x)) || placeRe.test(String(x).toLowerCase()))) { s += 3; strong = true; } else if (!ph && !evh) setOut('place', T('pas de lieu qui convient')); }
        // région (bibliothèques régionales du lot 6)
        if (site.region) { if (ctx.regions?.includes(site.region)) { s += 2.5; reasons.push(T('Une bibliothèque de sa région')); } else setOut('place', T('pas dans sa région')); }
        // ce qui manque
        const miss = (r.missing || []).filter(m => ctx.missing.has(m));
        if (miss.length) { s += 1.5 + miss.length * 0.5; reasons.push(`${T(MISSING[miss[0]]).replace(/^./, c => c.toUpperCase())}${miss.length > 1 ? ' ' + T('(et {list})', {list: miss.slice(1).map(m => T(MISSING[m])).join(', ')}) : ''}`); }
        // la phrase du pourquoi (en premier)
        const sayWhy = !out && !(offTopic && !Array.isArray(r.born));
        if (typeof r.why === 'function' && sayWhy) { try { const w = r.why(ctx); if (w) reasons.unshift(w); } catch (_) {} }
        else if (typeof r.why === 'string' && sayWhy) reasons.unshift(T(r.why));
        if (Array.isArray(r.born) && !out && typeof r.why !== 'function') reasons.unshift(bornText(ctx));
        if (!reasons.length && !out) reasons.push(offTopic ? (profs.length ? T('Utile surtout pour {list}', {list: profs.slice(0, 2).map(k => `« ${T(PROFILES[k]?.[1] || k)} »`).join(' ' + T('ou') + ' ')}) : T('Utile surtout pour un autre cas')) : site.note ? String(site.note).split(/(?<=[.!?])\s/)[0] : T('Un site général, à essayer'));
        const paid = isPaid({...site, paid: site.paid ?? r.paid});
        if (paid === 'paid') s -= 2; else if (paid === 'library') s -= 1.5; else if (paid === 'partly') s -= 0.3;
        return {score: Math.round(s * 10) / 10, reasons: [...new Set(reasons.filter(Boolean))].slice(0, 3), out, outKind, strong, paid};
    }

    /**
     * rank(sites, ctx, {freeOnly, limit}) : les propositions, les plus utiles d'abord ; un site payant n'est jamais en premier.
     *  sites : [{key, label, group, icon, url(p), paid, country, countries, years, where, on, place, region, rel, note}]
     *  → {list: [{site, score, reasons, paid, searched}], searched: [...déjà cherchées], hidden: nombre de payants cachés, out: écartés}
     */
    function rank(sites, ctx, {freeOnly = false, minScore = 0.6} = {}) {
        const list = [], done = [], out = []; let hidden = 0;
        const seen = new Set();
        (sites || []).forEach(site => {
            if (!site || !site.key || seen.has(site.key)) return; seen.add(site.key);
            const sc = score(site, ctx);
            if (sc.out) { out.push({site, why: sc.out, kind: sc.outKind}); return; }
            if (freeOnly && sc.paid === 'paid') { hidden++; return; }
            const prev = ctx.searched?.[site.key] || null;
            const row = {site, score: sc.score, reasons: sc.reasons, paid: sc.paid, strong: sc.strong, searched: prev};
            if (prev && prev.status !== 'review') { done.push(row); return; }
            if (sc.score < minScore && !sc.strong) { out.push({site, why: T('peu utile pour cette fiche'), kind: 'low', score: sc.score, reasons: sc.reasons, paid: sc.paid}); return; }
            list.push(row);
        });
        list.sort((a, b) => b.score - a.score || String(a.site.label).localeCompare(String(b.site.label), 'fr'));
        // un payant n'est jamais en tête : le premier gratuit passe devant
        if (list.length > 1 && list[0].paid === 'paid') { const i = list.findIndex(x => x.paid !== 'paid'); if (i > 0) list.unshift(list.splice(i, 1)[0]); }
        done.sort((a, b) => String(b.searched?.date || '').localeCompare(String(a.searched?.date || '')));
        return {list, searched: done, hidden, out};
    }

    return {fold, canonCountry, COUNTRY_NAME, PROFILES, MISSING, RULES, ALIAS, WHERE_PROFILE, context, score, rank, addRules, isPaid, ruleOf, bornText, lifeText, countryIn: c => countryIn(null, c), deptIn, deptOf};
});

/* 🔎 À la demande (LCNDA_EXT.dataSources, sur le modèle des autres registres) : « 🌍 Où chercher ? » pour une personne, dans
 * 🔎 Ce qui le concerne et 🧰 Chercher dans toutes les données. Seulement dans le navigateur ; le moteur ci-dessus reste pur.
 * Ce qui est montré : les 3 premières étapes du plan de recherche (app-ou-chercher-monde.js) et les 5 sites les plus utiles, chacun
 * avec son lien ↗ (rien n'est demandé à Internet : les liens s'ouvrent seulement si on clique ; les fiches confidentielles : rien). */
if (typeof window !== 'undefined') (() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    (ext.dataSources = ext.dataSources || []).push({id: 'ouc_personne', icon: '🌍', label: T('Où chercher ? Les sites et registres les plus utiles pour lui'), group: 'Chercher', needs: ['person'], online: false,
        source: T('Où chercher ? (LCNDA), d’après ses lieux, ses dates et ce qui manque'),
        installed: () => !!(ext.ouChercher?.loadPerson && window.LCNDA_OU_CHERCHER),
        run: async (ctx, host) => {
            const OC = ext.ouChercher, M = window.LCNDA_OUC_MONDE, pid = Number(ctx?.person?.id || ctx?.id || ctx?.person) || 0;
            if (!pid || !OC?.loadPerson || !OC.suggest) { host.innerHTML = ''; return false; }
            const pc = ctx?.person || ctx, pers = pc?.person || pc; if (pers?.is_private && document.body.classList.contains('is-kiosk')) { host.innerHTML = ''; return false; }
            let res; try { res = OC.suggest(await OC.loadPerson(pid, {detail: pc?.person && Array.isArray(pc.events) ? pc : null})); } catch (_) { host.innerHTML = ''; return false; }
            const tips = (M?.tips?.(res.ctx) || []).slice(0, 3), top = (res.list || []).slice(0, 5);
            if (!tips.length && !top.length) { host.innerHTML = ''; return false; }
            host.innerHTML = `${tips.length ? `<p><b>🧭 ${esc(T('Ton plan de recherche'))}</b></p><ol class="ouc-plan-mini">${tips.map(t => `<li><b>${esc(t.icon)} ${esc(t.title)}</b>${t.period ? ` <span class="ouc-period">🗓 ${esc(t.period)}</span>` : ''} — ${esc(t.why)}</li>`).join('')}</ol>` : ''}
                ${top.length ? `<ul class="ouc-list-mini">${top.map(x => `<li>${esc(x.site.icon || '🌐')} <b>${esc(x.site.label)}</b> — ${esc(x.reasons?.[0] || '')} <a href="${esc(x.site.href)}" target="_blank" rel="noopener noreferrer">${esc(x.site.host || T('la source'))} ↗</a></li>`).join('')}</ul>` : ''}`;
            return true;
        }});
})();
