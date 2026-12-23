/* LCNDA — 🧭 Données ouvertes en plus (maquette validée docs/design/donnees-ouvertes-plus.html, 9 sources) : LE CALCUL, sans écran
 * ni réseau (window.LCNDA_DOP_CORE ; aussi require() dans Node pour tests/test-donnees-ouvertes-plus.js).
 *
 *  1. 📚 Livres libres    : wsExportUrl (export EPUB officiel de Wikisource, ws-export.wmcloud.org/?lang=&page=&format=epub-3 :
 *                           paramètres lus dans le code source de l'outil, src/Controller/ExportController.php), seUrl (Standard Ebooks),
 *                           bookFilter, publicDomainFr (auteur mort depuis plus de 70 ans).
 *  2. 🔊 Prononciation    : llParse (nom de fichier Lingua Libre « LL-Q150 (fra)-Pseudo-Mot.wav »), llPick (le bon fichier), LL_LANGS.
 *  3. 📰 Presse ancienne  : PRESS (6 pays : Bavière, Finlande, Norvège, Suède, Danemark, Tchéquie + Europeana), pressFor(personne).
 *                           Aucune adresse de recherche n'a pu être VÉRIFIÉE dans la documentation publique des sites (pages illisibles
 *                           depuis l'atelier) : l'app ouvre leur page d'accueil ou de recherche et met « commune, date » dans le
 *                           presse-papiers — jamais une adresse inventée.
 *  4. 🗣️ Noms régionaux   : REG_LANGS, regionalOf(pack, insee|nom), reverseRegional(pack, « Kemper ») → Quimper.
 *  5. 🚂 Chemins de fer   : linesNear (lignes de la liste nationale, ODbL), stationsNear (gares disparues, OpenStreetMap), STATUTS.
 *  6. 🌪️ Tempêtes         : stormsFor(rows, lieux, années, km).
 *  7. 👑 Qui gouvernait ? : regimeAt, rulersAt (France : dp-pouvoir + régimes ; autres pays : chefs d'État de dp-pouvoir et souverains des
 *                           États anciens de dop-regnes), regnalYear (« l'an 12 du règne »), countryCode, frise.
 *  8. 🧑‍🏭 HISCO            : hiscoIndex, hiscoLookup, HISCO_MAJOR (les 10 grands groupes, d'après la classification publiée).
 *  9. 🏠 Âge de la maison : bdnbPackId (paquet par département), depOfInsee, houseVerdict (la maison existait-elle ?).
 * Tout est pur : aucun nom de personne ne sort ; une personne vivante ou confidentielle ne donne rien (isHistoric).
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_DOP_CORE = api;
})(typeof window !== 'undefined' ? window : null, function () {
    'use strict';
    const NOW = new Date().getFullYear();
    const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[łŁ]/g, 'l').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/œ/g, 'oe')
        .toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
    const safeUrl = u => { const s = String(u ?? '').trim(); return /^https:\/\/[^\s<>"'`]+$/i.test(s) && s.length <= 2000 ? s : ''; };
    const table = f => (f?.rows || []).map(r => (Array.isArray(r) ? Object.fromEntries((f.fields || []).map((k, i) => [k, r[i] ?? null])) : r));
    function km(a, b, c, d) { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); }
    const okLL = p => num(p?.lat) !== null && num(p?.lon) !== null && !(Number(p.lat) === 0 && Number(p.lon) === 0);
    /** une date (texte ou nombre) → 'AAAA-MM-JJ' ('AAAA-07-01' si seule l'année est connue) ; '' sinon */
    function isoOf(v) {
        if (v === null || v === undefined || v === '') return '';
        const s = String(v).trim();
        let m = /^(-?\d{1,4})-(\d\d)-(\d\d)(?!\d)/.exec(s); if (m) return `${String(Number(m[1])).padStart(4, '0')}-${m[2] === '00' ? '07' : m[2]}-${m[3] === '00' ? '01' : m[3]}`;
        m = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{3,4})\b/.exec(s); if (m) return `${m[3].padStart(4, '0')}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
        const MO = [['jan', 1], ['fev', 2], ['feb', 2], ['mar', 3], ['avr', 4], ['apr', 4], ['mai', 5], ['may', 5], ['juin', 6], ['jun', 6], ['juil', 7], ['jul', 7], ['aou', 8], ['aug', 8], ['sep', 9], ['oct', 10], ['nov', 11], ['dec', 12]];
        const f = fold(s); m = /\b(\d{1,2})(?:er)? ([a-z]+) (\d{3,4})\b/.exec(f);
        if (m) { const mo = MO.find(x => m[2].startsWith(x[0])); if (mo) return `${m[3].padStart(4, '0')}-${String(mo[1]).padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
        m = /\b(1[0-9]\d\d|20\d\d)\b/.exec(s); if (m) return `${m[1]}-07-01`;
        return '';
    }
    const yearOf = v => { const s = isoOf(v); return s ? Number(s.slice(0, 4)) : null; };
    /** une personne qu'on peut montrer : décédée (ou née il y a plus de 110 ans) et non confidentielle */
    function isHistoric(p) {
        if (!p || Number(p.is_private) === 1 || p.kind === 'animal') return false;
        if (p.living_status === 'living') return false;
        if (p.living_status === 'deceased') return true;
        const by = num(p.birth_year); return by !== null && by < NOW - 110;
    }

    /* ═════════════ pays (texte libre d'un lieu → code ISO) ═════════════ */
    const COUNTRIES = [
        ['FR', 250, /^(fr|fra|france|francia|frankreich)\b/],
        ['DE', 276, /^(de|deu|allemagne|germany|deutschland|prusse|baviere|wurtemberg|saxe|bade|hesse|hanovre)\b/], ['AT', 40, /^(at|autriche|austria|osterreich)\b/],
        ['CH', 756, /^(ch|suisse|switzerland|schweiz|svizzera)\b/], ['BE', 56, /^(be|belgique|belgium|belgie)\b/], ['LU', 442, /^(lu|luxembourg)\b/],
        ['NL', 528, /^(nl|pays bas|netherlands|nederland|hollande)\b/], ['IT', 380, /^(it|italie|italy|italia|sardaigne|piemont|savoie italienne|toscane|naples|sicile)\b/],
        ['ES', 724, /^(es|espagne|spain|espana|catalogne)\b/], ['PT', 620, /^(pt|portugal)\b/], ['GB', 826, /^(gb|uk|royaume uni|united kingdom|angleterre|england|ecosse|scotland|pays de galles|wales)\b/],
        ['IE', 372, /^(ie|irlande|ireland)\b/], ['PL', 616, /^(pl|pologne|poland|polska)\b/], ['CZ', 203, /^(cz|tchequie|republique tcheque|czech|boheme|moravie)\b/],
        ['SK', 703, /^(sk|slovaquie|slovakia)\b/], ['HU', 348, /^(hu|hongrie|hungary|magyar)\b/], ['DK', 208, /^(dk|danemark|denmark|danmark)\b/], ['NO', 578, /^(no|norvege|norway|norge)\b/],
        ['SE', 752, /^(se|suede|sweden|sverige)\b/], ['FI', 246, /^(fi|finlande|finland|suomi)\b/], ['RU', 643, /^(ru|russie|russia)\b/], ['GR', 300, /^(gr|grece|greece)\b/],
        ['RO', 642, /^(ro|roumanie|romania)\b/], ['HR', 191, /^(hr|croatie|croatia)\b/], ['SI', 705, /^(si|slovenie|slovenia)\b/], ['RS', 688, /^(rs|serbie|serbia)\b/],
        ['DZ', 12, /^(dz|algerie|algeria)\b/], ['MA', 504, /^(ma|maroc|morocco)\b/], ['TN', 788, /^(tn|tunisie|tunisia)\b/], ['US', 840, /^(us|usa|etats unis|united states|amerique)\b/],
        ['CA', 124, /^(ca|canada|quebec)\b/], ['AR', 32, /^(ar|argentine|argentina)\b/], ['BR', 76, /^(br|bresil|brazil|brasil)\b/], ['MX', 484, /^(mx|mexique|mexico)\b/]];
    const COUNTRY_FR = {FR: 'France', DE: 'Allemagne', AT: 'Autriche', CH: 'Suisse', BE: 'Belgique', LU: 'Luxembourg', NL: 'Pays-Bas', IT: 'Italie', ES: 'Espagne', PT: 'Portugal', GB: 'Royaume-Uni', IE: 'Irlande',
        PL: 'Pologne', CZ: 'Tchéquie', SK: 'Slovaquie', HU: 'Hongrie', DK: 'Danemark', NO: 'Norvège', SE: 'Suède', FI: 'Finlande', RU: 'Russie', GR: 'Grèce', RO: 'Roumanie', HR: 'Croatie', SI: 'Slovénie',
        RS: 'Serbie', DZ: 'Algérie', MA: 'Maroc', TN: 'Tunisie', US: 'États-Unis', CA: 'Canada', AR: 'Argentine', BR: 'Brésil', MX: 'Mexique'};
    /** « Allemagne », « Germany », « DE » → 'DE' ; vide → 'FR' si le lieu semble français (département, code postal) */
    function countryCode(country, fallbackFr = true) {
        const f = fold(country);
        if (!f) return fallbackFr ? 'FR' : '';
        const c = COUNTRIES.find(x => x[2].test(f)); return c ? c[0] : (/^[a-z]{2}$/.test(f) ? f.toUpperCase() : '');
    }
    const isoNum = cc => (COUNTRIES.find(x => x[0] === cc) || [])[1] || null;

    /* ═════════════ 1. 📚 livres libres ═════════════ */
    /** l'export EPUB officiel de Wikisource (lu dans le code de l'outil : page, lang, format ; epub-3 par défaut) */
    function wsExportUrl(lang, page) {
        const l = String(lang || '').replace(/[^A-Za-z_-]/g, '').slice(0, 12), p = clean(page).replace(/ /g, '_');
        if (!l || !p) return '';
        return `https://ws-export.wmcloud.org/?${new URLSearchParams({lang: l, page: p, format: 'epub-3'})}`;
    }
    const wsPageUrl = (lang, page) => { const l = String(lang || '').replace(/[^a-z-]/g, ''); const p = clean(page).replace(/ /g, '_'); return l && p ? `https://${l}.wikisource.org/wiki/${encodeURIComponent(p).replace(/%2F/g, '/')}` : ''; };
    /** Standard Ebooks : « auteur_titre » (nom du dépôt) → la page du livre (le fichier se télécharge sur cette page) */
    const seUrl = id => (/^[a-z0-9-]+(_[a-z0-9-]+)+$/.test(String(id || '')) ? `https://standardebooks.org/ebooks/${String(id).split('_').join('/')}` : '');
    /** libre en France : auteur mort depuis plus de 70 ans (au 1er janvier) — sinon, le livre n'est pas proposé au téléchargement */
    const publicDomainFr = (deathYear, year = NOW) => { const d = num(deathYear); return d !== null && d <= year - 71; };
    function bookFilter(rows, {q = '', src = '', lang = '', theme = ''} = {}) {
        const w = fold(q).split(' ').filter(Boolean);
        return (rows || []).filter(b => (!src || b.src === src) && (!lang || b.lang === lang) && (!theme || String(b.theme || '').split(' ').includes(theme))
            && w.every(x => fold(`${b.title} ${b.author} ${b.theme || ''} ${b.year || ''}`).includes(x)));
    }

    /* ═════════════ 2. 🔊 prononciation (Lingua Libre sur Wikimedia Commons) ═════════════ */
    /** les langues des enregistrements : code ISO 639-3 du nom de fichier → [élément Wikidata, nom] */
    const LL_LANGS = {fra: ['Q150', 'français'], bre: ['Q12107', 'breton'], oci: ['Q14185', 'occitan'], eus: ['Q8752', 'basque'], cat: ['Q7026', 'catalan'], cos: ['Q33111', 'corse'],
        gsw: ['Q131339', 'alsacien (alémanique)'], frp: ['Q15087', 'francoprovençal'], pcd: ['Q34024', 'picard'], wln: ['Q34219', 'wallon'], deu: ['Q188', 'allemand'], ita: ['Q652', 'italien'],
        spa: ['Q1321', 'espagnol'], por: ['Q5146', 'portugais'], nld: ['Q7411', 'néerlandais'], pol: ['Q809', 'polonais'], eng: ['Q1860', 'anglais']};
    /** « File:LL-Q150 (fra)-Lepticed7-Quimper.wav » → {q, iso, speaker, word} ; null si ce n'est pas un fichier Lingua Libre */
    function llParse(title) {
        const m = /^(?:File:|Fichier:)?LL-(Q\d+)(?: \(([a-z]{3})\))?-([^-]+(?:-[^-]+)*?)-(.+)\.(wav|ogg|flac|mp3)$/i.exec(String(title || '').trim());
        if (!m) return null;
        // le pseudo ne contient pas de tiret dans la plupart des cas ; s'il en a, le mot est la dernière partie
        return {q: m[1], iso: (m[2] || '').toLowerCase(), speaker: m[3], word: m[4], ext: m[5].toLowerCase()};
    }
    /** le meilleur fichier pour un mot dans une langue : même mot (sans accents ni majuscules), langue demandée d'abord */
    function llPick(titles, word, lang = 'fra') {
        const want = fold(word); if (!want) return null;
        const list = (titles || []).map(t => ({t, p: llParse(t)})).filter(x => x.p && fold(x.p.word) === want);
        list.sort((a, b) => (a.p.iso === lang ? 0 : 1) - (b.p.iso === lang ? 0 : 1) || a.t.localeCompare(b.t));
        return list[0] ? {title: list[0].t, ...list[0].p} : null;
    }
    /** les licences qu'on garde (lues sur Commons pour CHAQUE fichier) */
    const OPEN_LICENCE = /^(cc0|cc[- ]by(-sa)?([- ]\d(\.\d)?)?|public domain|pd|domaine public)/i;
    const llLicenceOk = s => OPEN_LICENCE.test(String(s || '').trim()) && !/\b(nc|nd)\b|-nc|-nd/i.test(String(s || ''));

    /* ═════════════ 3. 📰 presse ancienne : 6 pays de plus ═════════════ */
    // home : la page qui s'ouvre (vérifiée : son existence et son adresse, par une recherche sur internet le 22/12/2026) ;
    // verified 'non' : la forme d'une adresse de recherche n'a pu être lue dans aucune documentation publique → page d'accueil + presse-papiers
    const PRESS = [
        {key: 'digipress', cc: ['DE'], region: 'Bavière', icon: '🇩🇪', label: 'digiPress — journaux de Bavière (Bibliothèque d’État de Bavière)', home: 'https://digipress.digitale-sammlungen.de/', years: [1600, 1950], verified: 'non'},
        {key: 'digi_fi', cc: ['FI'], icon: '🇫🇮', label: 'digi.kansalliskirjasto.fi — journaux de Finlande (Bibliothèque nationale)', home: 'https://digi.kansalliskirjasto.fi/', years: [1771, 1939], verified: 'non'},
        {key: 'nb_no', cc: ['NO'], icon: '🇳🇴', label: 'Nasjonalbiblioteket — journaux de Norvège', home: 'https://www.nb.no/', years: [1763, 2000], verified: 'non'},
        {key: 'tidningar_se', cc: ['SE'], icon: '🇸🇪', label: 'Svenska tidningar — journaux de Suède (Bibliothèque royale)', home: 'https://tidningar.kb.se/', years: [1645, 1906], verified: 'non'},
        {key: 'mediestream_dk', cc: ['DK'], icon: '🇩🇰', label: 'Mediestream — journaux du Danemark (Bibliothèque royale)', home: 'https://www.kb.dk/en/find-materials/systems-and-services/mediestream/search-newspaper-articles-ads-and-more', years: [1666, 1920], verified: 'non'},
        {key: 'kramerius_cz', cc: ['CZ', 'SK'], icon: '🇨🇿', label: 'Kramerius — bibliothèques numériques tchèques (journaux et revues)', home: 'https://registr.digitalniknihovna.cz/', years: [1700, 1950], verified: 'non'},
        {key: 'europeana_np', cc: ['*'], icon: '🇪🇺', label: 'Europeana — journaux de 20 pays européens', home: 'https://www.europeana.eu/fr/collections/topic/18-newspapers', years: [1618, 1950], verified: 'non'}];
    /** ce qu'on met dans le presse-papiers : « commune, date » (le site ouvert, on le colle dans sa case de recherche) */
    const pressCopy = (place, date) => [clean(String(place || '').split(',')[0]), isoOf(date) ? isoOf(date).replace(/-07-01$/, '').slice(0, 10) : ''].filter(Boolean).join(' ');
    /** les journaux à proposer pour une personne : ses lieux dans ces pays (Europeana toujours en dernier) */
    function pressFor(events) {
        const out = [];
        (events || []).forEach(e => {
            const cc = countryCode(e.country, false); if (!cc || cc === 'FR') return;
            PRESS.filter(s => s.cc.includes(cc)).forEach(s => { if (!out.some(o => o.key === s.key)) out.push({...s, place: e.place_name || e.place || '', date: e.date_text || e.year || '', copy: pressCopy(e.place_name || e.place, e.date_text || e.year)}); });
        });
        if (out.length) out.push({...PRESS.find(s => s.key === 'europeana_np'), copy: out[0].copy});
        return out;
    }

    /* ═════════════ 4. 🗣️ noms des lieux dans les langues régionales ═════════════ */
    const REG_LANGS = {br: 'breton', oc: 'occitan', eu: 'basque', ca: 'catalan', co: 'corse', gsw: 'alsacien', frp: 'francoprovençal', pcd: 'picard', wa: 'wallon', nrm: 'normand', vls: 'flamand occidental',
        lij: 'ligure', pms: 'piémontais', fr_x_gallo: 'gallo', de: 'allemand', it: 'italien', rm: 'romanche'};
    const REG_ORDER = ['br', 'oc', 'eu', 'ca', 'co', 'gsw', 'frp', 'pcd', 'wa', 'nrm', 'vls', 'lij', 'pms', 'de', 'it', 'rm'];
    /** les noms régionaux d'une commune : [{lang, label, name}] (pas le nom français, pas deux fois le même) */
    function regionalOf(pack, {insee = '', name = ''} = {}) {
        const rows = pack?.rows || [], F = pack?.fields || ['insee', 'q', 'fr', 'names'];
        const iI = F.indexOf('insee'), iF = F.indexOf('fr'), iN = F.indexOf('names');
        let r = insee ? rows.find(x => x[iI] === String(insee).toUpperCase()) : null;
        if (!r && name) { const f = fold(String(name).split(',')[0]); const all = rows.filter(x => fold(x[iF]) === f); if (all.length === 1) r = all[0]; }
        if (!r) return [];
        const fr = fold(r[iF]), seen = new Set([fr]);
        return Object.entries(r[iN] || {}).sort((a, b) => (REG_ORDER.indexOf(a[0]) + 99) % 99 - (REG_ORDER.indexOf(b[0]) + 99) % 99)
            .filter(([l, n]) => REG_LANGS[l] && n && !seen.has(fold(n)) && seen.add(fold(n))).map(([lang, n]) => ({lang, label: REG_LANGS[lang], name: n}));
    }
    /** « Kemper » → [{insee, fr: 'Quimper', lang: 'br', name: 'Kemper'}] (nom entier d'abord, puis début du nom) */
    function reverseRegional(pack, q, max = 30) {
        const want = fold(q); if (want.length < 2) return [];
        const F = pack?.fields || ['insee', 'q', 'fr', 'names'], iI = F.indexOf('insee'), iF = F.indexOf('fr'), iN = F.indexOf('names'), out = [];
        (pack?.rows || []).forEach(r => Object.entries(r[iN] || {}).forEach(([lang, n]) => { const f = fold(n); if (f === want || f.startsWith(want)) out.push({insee: r[iI], fr: r[iF], lang, label: REG_LANGS[lang] || lang, name: n, exact: f === want}); }));
        return out.sort((a, b) => b.exact - a.exact || a.name.localeCompare(b.name)).slice(0, max);
    }

    /* ═════════════ 5. 🚂 chemins de fer d'autrefois ═════════════ */
    /** statuts de la liste des lignes du réseau ferré national (texte du fichier → mot simple ; « disparue » quand on n'y roule plus) */
    const STATUTS = [[/exploit/i, 'en service', false], [/travaux/i, 'en travaux', false], [/transf|voie de service/i, 'devenue voie de service', true], [/non d[ée]pos/i, 'fermée', true], [/d[ée]pos/i, 'voie déposée', true],
        [/non vendu|retranch/i, 'retirée du réseau', true], [/d[ée]class|vendu/i, 'retirée du réseau, terrain vendu', true], [/ferm|neutralis/i, 'fermée', true]]; // l'ordre compte (« Fermée non déposée », « Déclassée non vendue »)
    const statutOf = s => { const x = STATUTS.find(t => t[0].test(String(s || ''))); return x ? {label: x[1], gone: x[2]} : {label: clean(s) || '?', gone: false}; };
    /** la distance d'un point à une ligne (suite de [lat, lon]), en km (assez juste à l'échelle d'un département) */
    function distLine(pts, lat, lon) {
        let best = Infinity; const kx = 111.32 * Math.cos(lat * Math.PI / 180), ky = 110.57;
        for (let i = 0; i < (pts?.length || 0); i++) {
            const a = pts[i], b = pts[i + 1] || pts[i];
            const ax = (a[1] - lon) * kx, ay = (a[0] - lat) * ky, bx = (b[1] - lon) * kx, by = (b[0] - lat) * ky, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
            const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0; const x = ax + t * dx, y = ay + t * dy; best = Math.min(best, Math.hypot(x, y));
        }
        return best;
    }
    function linesNear(rows, lat, lon, maxKm = 5) {
        if (num(lat) === null || num(lon) === null) return [];
        // r.g : une ligne [[lat, lon], …] ou plusieurs [[[lat, lon], …], …]
        const parts = g => (Array.isArray(g?.[0]?.[0]) ? g : g?.length ? [g] : []);
        return (rows || []).map(r => ({r, km: Math.min(Infinity, ...parts(r.g).map(p => distLine(p, lat, lon)))})).filter(x => x.km <= maxKm).sort((a, b) => a.km - b.km);
    }
    function stationsNear(rows, lat, lon, maxKm = 5, max = 10) {
        if (num(lat) === null || num(lon) === null) return [];
        return (rows || []).filter(okLL).map(r => ({r, km: km(lat, lon, r.lat, r.lon)})).filter(x => x.km <= maxKm).sort((a, b) => a.km - b.km).slice(0, max);
    }

    /* ═════════════ 6. 🌪️ grandes tempêtes ═════════════ */
    /** les tempêtes de sa vie près de ses lieux : même pays (liste des pays de la tempête) ET (un lieu touché à moins de km, ou pas de lieu connu) */
    function stormsFor(rows, places, y1, y2, maxKm = 150) {
        const a = num(y1), b = num(y2) ?? (a !== null ? Math.min(NOW, a + 90) : null); if (a === null) return [];
        const P = (places || []).filter(p => p && (okLL(p) || p.cc));
        return (rows || []).filter(s => { const y = yearOf(s.d); return y !== null && y >= a && y <= b; }).map(s => {
            const ccs = String(s.cc || '').split(' ').filter(Boolean);
            let near = null;
            P.forEach(p => {
                const pts = [...(s.pl || []).map(x => ({lat: x[1], lon: x[2], n: x[0]})), ...(okLL(s) ? [{lat: s.lat, lon: s.lon, n: ''}] : [])];
                pts.forEach(q => { if (okLL(p) && okLL(q)) { const d = km(p.lat, p.lon, q.lat, q.lon); if (d <= maxKm && (!near || d < near.km)) near = {km: d, at: q.n, place: p.name || ''}; } });
            });
            const sameCountry = P.some(p => p.cc && ccs.includes(p.cc));
            return {s, near, sameCountry};
        }).filter(x => x.near || (x.sameCountry && !(x.s.pl || []).length)).sort((p, q) => String(p.s.d).localeCompare(String(q.s.d)));
    }

    /* ═════════════ 7. 👑 qui gouvernait ? ═════════════ */
    const inSpan = (iso, s, e) => !!iso && (!s || s <= iso) && (!e || iso < e);
    /** « l'an N du règne » : 1 l'année de l'avènement jusqu'au jour anniversaire, puis 2… */
    function regnalYear(start, iso) {
        const s = isoOf(start), d = isoOf(iso); if (!s || !d || d < s) return null;
        let n = Number(d.slice(0, 4)) - Number(s.slice(0, 4)); if (d.slice(5) >= s.slice(5)) n += 1; return Math.max(1, n);
    }
    /** Wikidata ne donne que l'année de certains changements (« 1830-01-01 ») et compte la première Restauration dans l'Empire : les jours exacts */
    const REGIME_DAYS = {Q71084: [['1804-05-18', '1814-04-06'], ['1815-03-20', '1815-07-08']], Q207162: [['1814-04-06', '1815-03-20'], ['1815-07-08', '1830-08-09']],
        Q58202: [['1830-08-09', '1848-02-24']], Q69808: [['1940-07-10', '1944-08-29']], Q69829: [['1946-10-27', '1958-10-04']]};
    /** le régime politique de la France à une date (pack.regimes_fr) */
    const regimeAt = (pack, iso) => (pack?.regimes_fr || []).flatMap(r => (REGIME_DAYS[r.q] || [[r.s, r.e]]).map(([s, e]) => ({...r, s, e}))).filter(r => inSpan(isoOf(iso), r.s, r.e)).sort((a, b) => String(b.s).localeCompare(String(a.s)))[0] || null;
    /** qui gouvernait tel pays à telle date :
     *  - France : chef de l'État de dp-pouvoir (france) + régime ;
     *  - autres pays : chefs d'État de dp-pouvoir (world, code ISO numérique) puis souverains des États anciens de dop-regnes dont la capitale
     *    est aujourd'hui dans ce pays (royaume de Bavière, de Sardaigne, Saint-Empire…) ; plusieurs à la fois quand le pays était partagé. */
    function rulersAt({dp, regnes}, cc, date) {
        const iso = isoOf(date); if (!iso) return {iso: '', rulers: [], regime: null};
        const out = [];
        const push = (h, title, state, src) => { if (!out.some(o => o.q && o.q === h.q && o.state === state)) out.push({name: h.n, q: h.q || '', title: title || '', state: state || '', start: h.s || '', end: h.e || '', regnal: regnalYear(h.s, iso), src}); };
        if (cc === 'FR') (dp?.france || []).filter(h => inSpan(iso, h.s, h.e)).forEach(h => push(h, h.t, '', 'dp'));
        else {
            const w = dp?.world?.[String(isoNum(cc))]; (w?.h || []).filter(h => inSpan(iso, h.s, h.e)).forEach(h => push(h, '', '', 'dp'));
            if (!out.length && regnes) {
                const states = (regnes.states || []).filter(st => (st.cc || []).includes(cc) && inSpan(iso, st.s, st.e));
                states.forEach(st => (regnes.holders || []).filter(h => h.st === st.q && inSpan(iso, h.s, h.e)).forEach(h => push(h, h.offn, st.n, 'regnes')));
            }
        }
        return {iso, rulers: out.slice(0, 6), regime: cc === 'FR' ? regimeAt(regnes, iso) : null};
    }
    /** la frise d'un pays depuis 1500 : [{name, title, state, s, e}] triée */
    function frise(packs, cc, from = 1500, to = NOW) {
        const lo = `${String(from).padStart(4, '0')}-01-01`, hi = `${to}-12-31`, out = [];
        const add = (h, title, state) => { if ((!h.e || h.e >= lo) && (!h.s || h.s <= hi) && h.s) out.push({name: h.n, q: h.q || '', title: title || '', state: state || '', s: h.s, e: h.e || ''}); };
        if (cc === 'FR') (packs.dp?.france || []).forEach(h => add(h, h.t, ''));
        else {
            (packs.dp?.world?.[String(isoNum(cc))]?.h || []).forEach(h => add(h, '', ''));
            const states = (packs.regnes?.states || []).filter(st => (st.cc || []).includes(cc));
            states.forEach(st => (packs.regnes?.holders || []).filter(h => h.st === st.q).forEach(h => add(h, h.offn, st.n)));
        }
        return out.sort((a, b) => a.s.localeCompare(b.s) || a.name.localeCompare(b.name));
    }

    /* ═════════════ 8. 🧑‍🏭 HISCO ═════════════ */
    /** les grands groupes de la classification (le 1er chiffre du code HISCO, d'après Van Leeuwen, Maas et Miles, HISCO, 2002) */
    const HISCO_MAJOR = {0: 'Professions scientifiques, techniques et libérales', 1: 'Professions scientifiques, techniques et libérales', 2: 'Directeurs et cadres administratifs',
        3: 'Employés de bureau', 4: 'Commerce et vente', 5: 'Services (domestiques, aubergistes, gardes…)', 6: 'Agriculture, élevage, forêt, pêche et chasse',
        7: 'Production, transport et manœuvres', 8: 'Production, transport et manœuvres', 9: 'Production, transport et manœuvres'};
    const majorOf = code => { const c = String(code ?? '').replace(/[^0-9-]/g, ''); if (!/^-?\d+$/.test(c) || Number(c) < 0) return null; return Number(c.padStart(5, '0')[0]); };
    /** l'index des intitulés : intitulé replié → [{h, t, lang, cc, hc}] */
    function hiscoIndex(pack) {
        const F = pack?.fields || ['t', 'lang', 'cc', 'h', 'hc'], idx = new Map();
        (pack?.rows || []).forEach(r => { const o = Object.fromEntries(F.map((k, i) => [k, r[i]])); const k = fold(o.t); if (!k) return; if (!idx.has(k)) idx.set(k, []); idx.get(k).push(o); });
        return idx;
    }
    /** les mots trop vagues pour dire un métier à eux seuls : cherchés en dernier (« ouvrier tisserand » est un tisserand) */
    const HISCO_VAGUE = new Set('ouvrier ouvriere compagnon apprenti apprentie marchand marchande domestique valet servant servante bonne employe employee commis aide patron patronne entrepreneur entrepreneuse journalier journaliere fabricant fabricante industriel chef agent garcon fille maitre maitresse gardien gardienne'.split(' '));
    /** faux amis : le même mot, mais un autre métier dans une autre langue (la liste d'origine est néerlandaise) */
    const HISCO_FAUX = {fr: new Set(['chauffeur', 'chauffeuse', 'compagnon', 'tripier', 'tripiere'])};
    /** un métier écrit dans un acte → {code, title, major, n (intitulés semblables)} ; « laboureur », « Bauer », « boer » donnent le même code */
    function hiscoLookup(index, label, lang = '') {
        const f = fold(label); if (!f || !index) return null;
        const mine = k => (index.get(k) || []).find(h => !lang || h.lang === lang), whole = k => { const hits = index.get(k); return hits ? mine(k) || (HISCO_FAUX[lang]?.has(k) ? null : hits[0]) : null; };
        const short = f.replace(/\b(ancien|ancienne|journalier a|maitre|garcon|fils de|veuve de|veuve)\b/g, ' ').replace(/\s+/g, ' ').trim();
        let pick = whole(f) || (short && whole(short)) || null; // l'intitulé entier : dans n'importe quelle langue
        if (!pick) { // un morceau (« cultivateur propriétaire », « ouvrier tisserand ») : seulement dans la langue demandée, le plus long d'abord, les mots vagues en dernier
            const w = f.split(' '), big = x => x.length > 2;
            for (const vague of [false, true]) for (let n = w.length - 1; n >= 1 && !pick; n--) for (let i = 0; i + n <= w.length && !pick; i++) if (big(w[i]) && big(w[i + n - 1]) && (n > 1 || HISCO_VAGUE.has(w[i]) === vague)) pick = mine(w.slice(i, i + n).join(' ')) || null;
        }
        if (!pick) return null;
        const code = String(pick.h ?? ''), major = majorOf(code);
        return {code, title: pick.t, lang: pick.lang || '', cc: pick.cc || '', hisclass: pick.hc ?? null, major, group: major === null ? '' : HISCO_MAJOR[major] || ''};
    }

    /* ═════════════ 9. 🏠 âge de la maison (BDNB) ═════════════ */
    const depOfInsee = insee => { const s = String(insee || '').toUpperCase(); return /^97\d/.test(s) ? s.slice(0, 3) : /^\d[\dAB]\d{3}$/.test(s) ? s.slice(0, 2) : ''; };
    /** le paquet d'un département : « ty-bdnb_d » + chiffres écrits en lettres (0→a … 9→j ; 2A→cx, 2B→cy) — la règle des noms des grands packs n'admet que des lettres */
    function bdnbPackId(dep) {
        const d = String(dep || '').toUpperCase(); if (!/^(\d\d|2A|2B|97\d)$/.test(d)) return '';
        return `ty-bdnb_d${d.replace(/[0-9AB]/g, c => (c === 'A' ? 'x' : c === 'B' ? 'y' : String.fromCharCode(97 + Number(c))))}`;
    }
    const depOfPack = id => { const m = /^ty-bdnb_d([a-jxy]{2,3})$/.exec(String(id || '')); return m ? m[1].replace(/[a-jxy]/g, c => (c === 'x' ? 'A' : c === 'y' ? 'B' : String(c.charCodeAt(0) - 97))) : ''; };
    /** la maison existait-elle ? year = année de construction connue (BDNB : souvent estimée d'après les fichiers fonciers) */
    /** les matériaux tels que la BDNB les écrit (« BRIQUES - PIERRE », « ZINC ALUMINIUM ») → des mots de tous les jours, à traduire un par un */
    const MATERIALS = {PIERRE: 'pierre', BRIQUES: 'briques', AGGLOMERE: 'aggloméré (parpaings)', MEULIERE: 'pierre meulière', BETON: 'béton', BOIS: 'bois', ARDOISES: 'ardoises', TUILES: 'tuiles', 'ZINC ALUMINIUM': 'zinc ou aluminium', AUTRES: 'autres matériaux', INDETERMINE: ''};
    const materials = s => String(s || '').split(' - ').map(x => x.trim()).filter(Boolean).map(x => (Object.hasOwn(MATERIALS, x) ? MATERIALS[x] : x.toLowerCase())).filter(Boolean);
    function houseVerdict(built, livedYear) {
        const b = num(built), y = num(livedYear); if (b === null || y === null) return 'unknown';
        if (b <= y - 2) return 'yes'; if (b <= y + 2) return 'maybe'; return 'no';
    }
    /** une adresse « 12 bis rue du Bourg » → {num: '12', rep: 'bis', street: 'rue du bourg'} */
    function splitAddress(s) {
        const t = clean(s).replace(/,.*$/, ''); const m = /^(\d{1,5})\s*(bis|ter|quater|[a-d])?\b[\s,]*(.*)$/i.exec(t);
        return m ? {num: m[1], rep: (m[2] || '').toLowerCase(), street: fold(m[3])} : {num: '', rep: '', street: fold(t)};
    }

    return {NOW, num, fold, clean, safeUrl, table, km, okLL, isoOf, yearOf, isHistoric, COUNTRIES, COUNTRY_FR, countryCode, isoNum,
        wsExportUrl, wsPageUrl, seUrl, publicDomainFr, bookFilter, LL_LANGS, llParse, llPick, llLicenceOk, PRESS, pressCopy, pressFor,
        REG_LANGS, REG_ORDER, regionalOf, reverseRegional, STATUTS, statutOf, distLine, linesNear, stationsNear, stormsFor,
        inSpan, regnalYear, regimeAt, rulersAt, frise, HISCO_MAJOR, majorOf, hiscoIndex, hiscoLookup, depOfInsee, bdnbPackId, depOfPack, houseVerdict, materials, splitAddress};
});
