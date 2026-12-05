/* LCNDA — 🔎 Enquête photo : 🖼 les galeries d'images des guides (drapeaux, décorations, véhicules, coiffes, bâtiments…).
 *
 * Un même écran pour toutes les familles : une grille (nom, période « 1814–1830 », lieu), la recherche, les sortes (Pays / Régions /
 * Villes / Historiques…), le pays ou le continent, et trois rendus : « Couleur », « Noir et blanc » (film panchromatique : chaque
 * couleur selon sa clarté) et « Comme sur une photo ancienne » (plaque orthochromatique : sensible au bleu, aveugle au rouge).
 * Une image choisie : sa licence et son auteur (↗ la page du fichier), « ⚖ Comparer » (le morceau découpé de la photo à côté, dans le
 * même rendu) et « ＋ Indice » (« Supposé », avec pas avant / pas après quand les dates sont connues).
 *
 * D'où viennent les images (rien n'est demandé à Internet en parcourant) :
 *  - les drapeaux des pays d'aujourd'hui : livrés avec l'app (assets/vendor/flag-icons, licence MIT, LICENSE lu dans le paquet) ;
 *  - 🚩 tous les autres drapeaux connus de Wikidata (provinces, comtés, villes, villages) : tv-flags (régions, villes connues, d'autrefois)
 *    + un pack par partie du monde (tv-flags_europe_west, …_north, …_central, …_south, …_east, tv-flags_americas, _asia, _africa,
 *    _oceania : FLAG_PACKS), chacun installé à part ; la galerie et la liste 🚩 réunissent tous ceux qui sont installés (une ligne par
 *    élément Wikidata et fichier Commons : pas de doublon), et la frise 🕘 trouve ses images dans n'importe lequel ;
 *  - 🚲 les véhicules : tv-vehicles (motos, camions, autobus, tracteurs, tramways, vélos, attelages) + tv-vehicles_cars (tous les modèles
 *    d'automobile jusqu'en 1990) + tv-vehicles_other (locomotives, avions, bateaux) : VEHICLE_PACKS, réunis comme ceux des drapeaux ;
 *  - tout le reste : un pack par famille, tv-<famille>.json.gz, installé à la demande (📦 grands packs, lot V : lib/grands_packs.php,
 *    fabriqué par scripts/telech-v/build_galeries.py et .github/workflows/telech-v.yml : Wikidata CC0 + Wikimedia Commons, seulement
 *    domaine public, CC0, CC BY, CC BY-SA — la licence et l'auteur de chaque image sont dans le pack).
 * Rien de la photo ni de l'enquête ne part sur Internet. Mode consultation : on regarde, rien ne s'installe ni ne s'écrit.
 *
 * 🕘 Les versions d'un drapeau : Wikidata note chaque version comme une déclaration « drapeau » (P41) de son propriétaire (pays,
 *   région, ville), avec « date de début » / « date de fin » et un rang (ex. France : 1101–1300 … 1830–1958 … 2020–…). Pour les pays
 *   d'aujourd'hui, l'index est livré (assets/vendor/flag-icons/versions.json, CC0 : années, nom du fichier Commons, rang) ; pour les
 *   autres propriétaires, les lignes datées du pack tv-flags (même élément Q). Les images des anciennes versions ne sont pas livrées :
 *   celles du pack (même nom de fichier Commons), sinon une place vide avec « ↗ Voir sur Wikimedia Commons ». Une carte qui a plusieurs
 *   versions porte « N versions » ; le détail : « 🕘 Toutes les versions (N) » → la frise (de la plus ancienne à la plus récente), avec
 *   les mêmes rendus et « ＋ Indice » depuis une version (pas avant / pas après = ses années). Rien n'est inventé : « ce qui a changé »
 *   seulement quand Wikidata le dit (légende de la déclaration).
 *
 * window.LCNDA_EXT.enquetePhotoGalleries = {open(famille, {filter, step, api}) | open(famille, api, {filter}), openHub(api), families (les clés), FAMILIES, ALIASES, tone, renderCanvas, load, packOf,
 *   packsOf (tous les packs d'une galerie), FLAG_PACKS, VEHICLE_PACKS, morePacks() (tous les packs en plus), morePacksHtml (les offres des packs en plus),
 *   MODE_LABEL, ensureFilters, imgStyle, period, countryName, openVersions(clé | ligne, {api, mode, close}), commonsPage} — les mêmes images en 📋 Listes / 📊 Données : app-listes-galeries.js
 *   clueOf(famille, ligne, api) (l'indice d'une image : aussi pour 🔍 Chercher dans mes données) ; filter.pack : un seul pack (« tv-vehicles_cars ») ; filter.pick : l’id d’une image, montrée agrandie à l’ouverture.
 *   familles : flags, decorations, processes, vehicles, coiffes, uniforms, churches, buildings, tools, household, signs, stamps, arms, houses (🏡 maisons traditionnelles) ;
 *   filter : la clé d'un groupe d'étape (« voitures ») ou {cat: 'historique', q: 'France', country: 'fr'} ; open('drapeaux', …) marche aussi (ALIASES).
 * ⏱ Un grand pack (tv-plates : 4 560 images) : lu dans un fil à part et montré par paquets (les premières images tout de suite), gardé en
 *   mémoire d'une ouverture à l'autre (relu seulement si un de SES packs change) ; la grille : 36 cartes d'abord, le reste à l'image suivante ;
 *   la recherche attend la fin de la frappe (grande galerie). 🌍 « Tous les pays » : les pays présents, avec leur nombre d'images, et
 *   « Pays inconnu (N) » pour les images sans pays (rien n'est deviné).
 * Essais : tests/test-galeries.js, tests/test-galeries-pays-vitesse.js (mesures avant / après : GAL_JS=ancienne-version.js BENCH_ONLY=1).
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    /** la grande image d'une vignette de Commons (page « File:… ») ; rien en consultation */
    const bigUrl = r => { if (kiosk()) return ''; const m = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:(.+)$/.exec(String(r?.page || '')); if (!m) return ''; let f = m[1]; try { f = decodeURIComponent(f); } catch (_) {} return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f.replace(/ /g, '_'))}?width=1280`; };
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const link = (u, n) => (UI().extLink ? UI().extLink(u, n) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(n)}</a>`);
    const empty = (t, icon = '🖼') => (A().empty ? A().empty(t, {icon}) : `<p class="empty-line">${esc(t)}</p>`);
    const seg = (items, label, attrs = '') => (UI().segmented ? UI().segmented({items, label, attrs}) : `<span class="segmented" role="group" aria-label="${esc(label)}" ${attrs}>${items.map(i => `<button type="button"${i.on ? ' class="is-active"' : ''} ${i.attrs} aria-pressed="${i.on}">${i.html}</button>`).join('')}</span>`);
    const segPick = b => (UI().segPick ? UI().segPick(b) : b.closest('.segmented')?.querySelectorAll('button').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); }));
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const FIRST = 120;

    /* ═════ les familles : une par sorte de chose ; chaque pack est installé à part ═════ */
    /* 🚩 tous les drapeaux de Wikidata : un pack de plus par partie du monde (scripts/telech-v/build_galeries.py, FLAG_PARTS) ;
     *  cont : le continent montré quand le pays d'une ligne n'est pas dans la liste livrée (countries.json) */
    const FLAG_PACKS = [['flags_europe_west', 'd’Europe de l’Ouest', 'Europe'], ['flags_europe_north', 'd’Europe du Nord', 'Europe'], ['flags_europe_central', 'd’Europe centrale', 'Europe'],
        ['flags_europe_south', 'd’Europe du Sud et des Balkans', 'Europe'], ['flags_europe_east', 'd’Europe de l’Est', 'Europe'], ['flags_americas', 'des Amériques', ''],
        ['flags_asia', 'd’Asie', 'Asia'], ['flags_africa', 'd’Afrique', 'Africa'], ['flags_oceania', 'd’Océanie', 'Oceania']].map(([key, of, cont]) => ({key, of, cont, id: `tv-${key}`}));
    /* 🚲 les véhicules : trois packs (scripts/telech-v/build_galeries.py) — tv-vehicles (la route), tv-vehicles_cars (tous les modèles
     *  d'automobile jusqu'en 1990, ≈ 8 700 avec une image), tv-vehicles_other (locomotives, avions, bateaux) ; réunis dans la même galerie */
    const VEHICLE_PACKS = [['vehicles_cars', 'Automobiles (modèles jusqu’en 1990)'], ['vehicles_other', 'Locomotives, avions et bateaux']].map(([key, label]) => ({key, label, cont: '', id: `tv-${key}`}));
    const F = (icon, title, cats, o = {}) => ({icon, title, cats, kind: 'objet', clue: 'Ressemble à : {n}', useTo: false, ...o});
    const FAMILIES = {
        flags: F('🚩', 'Drapeaux', {pays: 'Pays', region: 'Régions', ville: 'Villes', historique: 'Historiques', autre: 'Autres drapeaux'},
            {clue: 'Drapeau ressemblant : {n}', useTo: true, shipped: true, guide: 'drapeaux', more: FLAG_PACKS}),
        decorations: F('🎖', 'Décorations et médailles', {ordre: 'Ordres', militaire: 'Décorations militaires', medaille: 'Médailles', ruban: 'Rubans'}, {kind: 'gens', clue: 'Décoration ressemblante : {n}', guide: 'insignes'}),
        processes: F('🖼', 'Procédés et formats photo', {procede: 'Procédés', format: 'Formats'}, {kind: 'support', clue: 'Procédé ressemblant : {n}', guide: 'tirages'}),
        vehicles: F('🚲', 'Véhicules', {auto: 'Automobiles', moto: 'Motos', camion: 'Camions', bus: 'Autobus et autocars', tracteur: 'Tracteurs', tram: 'Tramways', velo: 'Vélos',
            attelage: 'Attelages', train: 'Locomotives', avion: 'Avions', bateau: 'Bateaux et navires'}, {clue: 'Véhicule ressemblant : {n}', guide: 'vehicules',
            groups: {voitures: 'auto'}, more: VEHICLE_PACKS, moreHint: 'Plus de véhicules, en packs à part (une fois ; ensuite sans Internet) :'}),
        coiffes: F('👒', 'Coiffes et costumes', {coiffe: 'Coiffes et chapeaux', costume: 'Costumes'}, {kind: 'gens'}),
        uniforms: F('🎩', 'Uniformes et grades', {uniforme: 'Uniformes', grade: 'Grades', casque: 'Casques et shakos'}, {kind: 'gens', guide: 'uniformes'}),
        churches: F('⛪', 'Églises, clochers et calvaires', {type: 'Les types', eglise: 'Églises', clocher: 'Clochers', calvaire: 'Calvaires'}, {kind: 'lieu'}),
        buildings: F('🏛', 'Bâtiments de nos villages', {type: 'Les types', lavoir: 'Lavoirs', halle: 'Halles', kiosque: 'Kiosques', phare: 'Phares', moulin: 'Moulins', gare: 'Gares'}, {kind: 'lieu'}),
        tools: F('🔨', 'Outils et machines agricoles', {outil: 'Outils', agricole: 'Machines agricoles'}),
        household: F('🛋', 'Objets de la maison', {lampe: 'Lampes', poele: 'Poêles', telephone: 'Téléphones', radio: 'Radios', couture: 'Machines à coudre', appareil: 'Appareils photo', cuisine: 'Cuisine',
            ecrire: 'Machines à écrire', horloge: 'Horloges et pendules'}),
        signs: F('🪧', 'Plaques émaillées', {plaque: 'Plaques émaillées'}, {kind: 'texte', guide: 'plaques'}),
        stamps: F('📮', 'Timbres-poste', {timbre: 'Timbres'}, {kind: 'date', clue: 'Timbre ressemblant : {n}'}),
        arms: F('🛡', 'Blasons', {region: 'Provinces et départements', commune: 'Communes'}, {kind: 'lieu', clue: 'Blason ressemblant : {n}'}),
        // 🏡 les sortes de maisons traditionnelles et des maisons localisées (heritage-enquete-photo-maisons.js : « 📍 Où on la trouve »)
        houses: F('🏡', 'Maisons et habitations traditionnelles', {sorte: 'Sortes de maisons', exemple: 'Exemples'}, {kind: 'lieu', clue: 'Maison ressemblante : {n}'}),
        // 🚘 des photos de plaques d'immatriculation (Commons, « License plates of … », licence lue image par image) ; le pack porte aussi les codes de lieu
        //  de Wikidata (P395, meta.codes) que lit « 🚘 Lire une plaque » (heritage-enquete-photo-plaques.js)
        plates: F('🚘', 'Plaques d’immatriculation', {plaque: 'Photos de plaques', moto: 'Plaques de motos', ancienne: 'Plaques anciennes'}, {kind: 'texte', clue: 'Plaque ressemblante : {n}', guide: 'immatriculation'}),
    };
    const KEYS = Object.keys(FAMILIES);
    /** d'autres noms qui mènent à une galerie (guides, étapes, français) */
    const ALIASES = {drapeaux: 'flags', drapeau: 'flags', decoration: 'decorations', insignes: 'decorations', medailles: 'decorations', vehicules: 'vehicles', vehicule: 'vehicles', transport: 'vehicles', voitures: 'vehicles',
        procedes: 'processes', tirages: 'processes', formats: 'processes', coiffe: 'coiffes', costumes: 'coiffes', uniformes: 'uniforms', militaire: 'uniforms', civils: 'uniforms', grades: 'uniforms',
        objets: 'household', interieur: 'household', maison: 'household', outils: 'tools', agricole: 'tools', batiments: 'buildings', eglises: 'churches', clochers: 'churches', religieux: 'churches',
        maisons: 'houses', habitations: 'houses', habitat: 'houses', fermes: 'houses', plaques: 'signs', enseignes: 'signs', pub: 'signs', timbres: 'stamps', poste: 'stamps', blasons: 'arms', armoiries: 'arms', insignia: 'uniforms',
        immatriculation: 'plates', immatriculations: 'plates', plaque: 'plates', automobiles: 'vehicles', camions: 'vehicles', autobus: 'vehicles', tracteurs: 'vehicles', trains: 'vehicles', locomotives: 'vehicles', avions: 'vehicles', bateaux: 'vehicles'};
    const keyOf = k => (FAMILIES[k] ? k : ALIASES[k] || '');
    const packOf = k => `tv-${keyOf(k)}`;
    /** tous les packs d'une galerie : le sien, et pour 🚩 ceux des parties du monde */
    const packsOf = k => { const key = keyOf(k); return key ? [packOf(key), ...(FAMILIES[key].more || []).map(m => m.id)] : []; };

    /* ═════ les rendus : couleur, noir et blanc (panchromatique), photo ancienne (orthochromatique) ═════
     * Orthochromatique : la plaque voit le bleu et le vert, pas le rouge — un rouge sort presque noir, un bleu presque blanc. */
    const MODES = {
        color: null,
        bw: [0.299, 0.587, 0.114],
        ortho: [0.02, 0.48, 0.9],
    };
    const tone = (r, g, b, mode) => { const w = MODES[mode]; if (!w) return [r, g, b]; const y = Math.max(0, Math.min(255, Math.round(w[0] * r + w[1] * g + w[2] * b))); return [y, y, y]; };
    /** le même rendu sur un canevas (le morceau de la photo et l'image comparée) */
    function renderCanvas(cv, mode) {
        if (!MODES[mode]) return cv;
        const g = cv.getContext('2d', {willReadFrequently: true}), d = g.getImageData(0, 0, cv.width, cv.height), p = d.data;
        for (let i = 0; i < p.length; i += 4) { const [y] = tone(p[i], p[i + 1], p[i + 2], mode); p[i] = p[i + 1] = p[i + 2] = y; }
        g.putImageData(d, 0, 0); return cv;
    }
    /* la grille : le même calcul par un filtre SVG (rien à recalculer en faisant défiler) */
    function ensureFilters() {
        if (document.getElementById('epg-filters')) return;
        const m = w => `${w[0]} ${w[1]} ${w[2]} 0 0 `.repeat(3) + '0 0 0 1 0';
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.id = 'epg-filters'; s.setAttribute('aria-hidden', 'true'); s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.style.position = 'absolute';
        s.innerHTML = `<filter id="epg-bw" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${m(MODES.bw)}"/></filter><filter id="epg-ortho" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${m(MODES.ortho)}"/></filter>`;
        document.body.appendChild(s);
    }
    const MODE_LABEL = [['color', 'Couleur'], ['bw', 'Noir et blanc'], ['ortho', 'Comme sur une photo ancienne']];

    /* ═════ les données : les drapeaux livrés, puis le pack installé (lu une fois) ═════ */
    const CONT = {Europe: 'Europe', Asia: 'Asie', Africa: 'Afrique', 'North America': 'Amérique du Nord', 'South America': 'Amérique du Sud', Oceania: 'Océanie'};
    const NONISO = {'es-pv': 'Pays basque (Espagne)', 'es-ct': 'Catalogne', 'es-ga': 'Galice', ic: 'Îles Canaries', 'gb-eng': 'Angleterre', 'gb-sct': 'Écosse', 'gb-wls': 'pays de Galles',
        'gb-nir': 'Irlande du Nord', 'sh-ac': 'Île de l’Ascension', 'sh-hl': 'Sainte-Hélène', 'sh-ta': 'Tristan da Cunha', eu: 'Union européenne', un: 'Nations unies', asean: 'ASEAN',
        arab: 'Ligue arabe', cefta: 'ALECE (CEFTA)', eac: 'Communauté d’Afrique de l’Est', pc: 'Communauté du Pacifique', xk: 'Kosovo', cp: 'Île Clipperton', dg: 'Diego Garcia'};
    let regionNames = null;
    /* 🌍 les anciens codes ISO encore portés par Wikidata (P297) : le navigateur les donne pour le pays d'aujourd'hui (DD → « Allemagne »,
     *  SU → « Russie », YU → « Serbie ») ; une ligne d'avant 1990 a besoin de son vrai nom (et la liste des pays, d'aucun doublon) */
    const OLD_CC = {dd: 'Allemagne de l’Est (RDA)', su: 'Union soviétique (URSS)', yu: 'Yougoslavie', cs: 'Serbie-et-Monténégro', zr: 'Zaïre', an: 'Antilles néerlandaises'};
    const ccMemo = new Map(); let ccLang = '';
    const countryName = cc => {
        if (!cc) return ''; const lang = window.LCNDA_I18N?.lang || 'fr';
        if (lang !== ccLang) { ccLang = lang; ccMemo.clear(); regionNames = null; }
        let n = ccMemo.get(cc); if (n !== undefined) return n; // des milliers de lignes : un nom par pays, calculé une fois
        if (OLD_CC[cc]) n = T(OLD_CC[cc]);
        else { try { regionNames = regionNames || new Intl.DisplayNames([lang, 'fr'], {type: 'region'}); n = regionNames.of(cc.toUpperCase()) || cc.toUpperCase(); } catch (_) { n = cc.toUpperCase(); } }
        ccMemo.set(cc, n); return n;
    };
    const FI = {lic: 'MIT', author: 'flag-icons (Panayiotis Lipiridis et contributeurs)', page: 'https://github.com/lipis/flag-icons', licurl: 'https://github.com/lipis/flag-icons/blob/main/LICENSE'};
    const cache = {};
    async function readGz(r) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') throw new Error(T('Ce navigateur ne sait pas ouvrir ces fichiers.'));
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    async function shippedFlags() {
        const r = await fetch('assets/vendor/flag-icons/countries.json', {credentials: 'same-origin'}); if (!r.ok) return [];
        // l'année de la version actuelle du dessin (Wikidata, CC0 : déclaration « drapeau » P41 sans date de fin, qualificatif « date de début »)
        const ad = await fetch('assets/vendor/flag-icons/adopted.json', {credentials: 'same-origin'}).then(x => (x.ok ? x.json() : {})).catch(() => ({}));
        return (await r.json()).map(([code, en, cont, iso]) => ({id: 'fi-' + code, name: iso ? countryName(code.length === 2 ? code : '') || en : T(NONISO[code] || en),
            cat: iso || code === 'xk' ? 'pays' : /^(es|gb|sh)-|^ic$/.test(code) ? 'region' : 'autre', from: Number.isFinite(ad[code]) ? ad[code] : null, to: null, adopted: Number.isFinite(ad[code]), place: T(CONT[cont] || ''), cont: T(CONT[cont] || ''),
            cc: code.length === 2 ? code : code.slice(0, 2), src: `assets/vendor/flag-icons/4x3/${code}.svg`, ...FI, q: '', desc: ''}));
    }
    /* Un pack se lit dans un fil à part (Worker) : décompresser et lire le JSON d'un grand pack (🚩 tous les packs : ≈ 500 Mo, 66 000
     * lignes avec leurs images en data:) bloquait la page plusieurs secondes — et un clic sur un autre onglet attendait la fin.
     * Le fil renvoie le pack par petits morceaux (lignes, images) : la page reste libre entre deux. Sans Worker : comme avant. */
    const PACK_WORKER = `self.onmessage = async e => {
        const {url} = e.data, post = m => self.postMessage(m);
        try {
            const r = await fetch(url, {credentials: 'same-origin', cache: 'no-cache'}); if (!r.ok) { post({end: true, ok: false}); return; }
            const buf = new Uint8Array(await r.arrayBuffer());
            let txt = buf[0] === 0x1f && buf[1] === 0x8b ? await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(buf);
            const j = JSON.parse(txt); txt = null; // (la mémoire : le texte n'est plus utile)
            const rows = Array.isArray(j.rows) ? j.rows : null, all = j.imgs && typeof j.imgs === 'object' ? j.imgs : {};
            delete j.rows; delete j.imgs; post({meta: j, hasRows: !!rows});
            // les lignes avec leurs images, par petits paquets (le premier tout petit : la grille se montre tout de suite)
            if (rows) for (let i = 0, n = 150; i < rows.length; i += n, n = Math.min(1500, n * 2)) {
                const part = rows.slice(i, i + n), im = [];
                for (const r of part) { const f = r && r[7]; if (f != null && all[f] !== undefined) { im.push([f, all[f]]); delete all[f]; } } // envoyée : oubliée ici
                post({rows: part, imgs: im});
            }
            const rest = Object.entries(all); // les images sans ligne (🕘 les anciennes versions d'un drapeau)
            for (let i = 0; i < rest.length; i += 500) { post({imgs: rest.slice(i, i + 500)}); rest.fill(null, i, i + 500); }
            post({end: true, ok: true});
        } catch (x) { post({end: true, ok: false, err: String(x && x.message || x)}); }
    };`;
    let workerUrl = null;
    /** laisser la page répondre (un clic, un autre onglet) au milieu d'un long calcul ; pas setTimeout (ralenti à 1 s dans un onglet caché) */
    const yieldNow = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }));
    /** onPart(lignes, images) : chaque paquet de lignes, avec leurs images, dès qu'il arrive (la galerie montre les premières images
     *  sans attendre tout le pack) ; sans onPart, tout arrive à la fin, comme avant */
    function readPackInWorker(url, onPart = null) {
        if (typeof Worker === 'undefined' || typeof DecompressionStream === 'undefined') return Promise.resolve(undefined);
        return new Promise(resolve => {
            let w;
            try { workerUrl = workerUrl || URL.createObjectURL(new Blob([PACK_WORKER], {type: 'text/javascript'})); w = new Worker(workerUrl); } catch (_) { resolve(undefined); return; } // undefined : lire ici, comme avant
            let meta = null, hasRows = false; const rows = [], imgs = {};
            const finish = v => { try { w.terminate(); } catch (_) {} resolve(v); };
            w.onmessage = e => {
                const m = e.data || {};
                if (m.meta) { meta = m.meta; hasRows = !!m.hasRows; return; }
                if (m.end) { finish(m.ok && meta ? {...meta, ...(hasRows ? {rows} : {}), imgs} : null); return; }
                if (m.imgs) for (const [k, v] of m.imgs) imgs[k] = v;
                if (m.rows) { for (const r of m.rows) rows.push(r); if (onPart) try { onPart(m.rows, imgs); } catch (_) {} }
            };
            w.onerror = ev => { ev.preventDefault?.(); finish(undefined); };
            w.postMessage({url: new URL(url, document.baseURI).href});
        });
    }
    /** {rows, installed, meta, versions, packs} ; un pack absent : installed = false (404 : pas installé) ;
     *  packs = {tv-…: {installed, n, built}} (🚩 : tv-flags et chaque pack d'une partie du monde) */
    async function readPack(id, onPart = null) {
        const url = `assets/data/${id}.json.gz`;
        const viaWorker = await readPackInWorker(url, onPart).catch(() => undefined);
        if (viaWorker !== undefined) return viaWorker;
        try { const r = await fetch(url, {credentials: 'same-origin', cache: 'no-cache'}); if (r.ok) return await readGz(r); } catch (_) {}
        return null;
    }
    /** les packs des parties du monde installés (le sommaire des grands packs ; sans lui, on essaie de les lire tous) */
    async function morePacks(fam, onPart = null) {
        if (!fam.more?.length) return [];
        const inst = await ext.grandsPacks?.installed?.(/^tv-/).catch(() => null);
        const list = Array.isArray(inst) ? fam.more.filter(m => inst.includes(m.id)) : fam.more;
        return Promise.all(list.map(async m => ({m, meta: await readPack(m.id, onPart && ((rows, imgs) => onPart(m, rows, imgs)))})));
    }
    /** l'empreinte des packs d'une galerie (installé, taille, date) : un autre pack installé ou retiré ne fait pas relire celle-ci */
    async function packSig(key) {
        const s = await ext.grandsPacks?.status?.(true).catch(() => null); if (!s) return null;
        return packsOf(key).map(id => { const x = s.packs?.[id]; return x ? `${id}:${x.size || 0}:${x.built || ''}:${x.taille || ''}` : ''; }).join('|');
    }
    const sigs = {}; // la clé → l'empreinte au moment de la lecture
    const live = {}; // la clé → {rows, on} : la lecture en cours (les lignes déjà là, et qui veut les voir)
    /** les lignes d'une galerie ; onPart({rows}) : pendant la lecture, les lignes déjà arrivées (pour montrer les premières images tout de suite) */
    const suspect = new Set(); // les galeries gardées en mémoire à revérifier (un pack installé ou retiré quelque part)
    function load(key, onPart = null) {
        key = keyOf(key); if (!key) return Promise.resolve({rows: [], installed: false, packs: {}});
        if (cache[key] && suspect.has(key)) { // gardée seulement si ses packs n'ont pas changé (même taille, même date) ; sinon relue
            suspect.delete(key); const old = cache[key], was = sigs[key];
            const chk = cache[key] = packSig(key).catch(() => null).then(sg => (sg != null && was != null && sg === was ? old : null))
                .then(v => { if (v) return v; if (cache[key] === chk) delete cache[key]; return load(key, onPart); });
            return chk;
        }
        if (cache[key]) { if (onPart && live[key]) { live[key].on.add(onPart); if (live[key].rows.length) try { onPart({rows: live[key].rows, partial: true}); } catch (_) {} } return cache[key]; }
        const lv = live[key] = {rows: [], on: new Set(onPart ? [onPart] : [])};
        let lastTell = 0, tellT = 0;
        const tell = (force = false) => { // la première fois tout de suite, ensuite au plus toutes les 250 ms
            if (!lv.on.size || !lv.rows.length) return; const now = performance.now();
            if (!force && lastTell && now - lastTell < 250) { if (!tellT) tellT = setTimeout(() => { tellT = 0; tell(true); }, 250 - (now - lastTell)); return; }
            lastTell = now; lv.on.forEach(f => { try { f({rows: lv.rows, partial: true}); } catch (_) {} });
        };
        cache[key] = (async () => {
            const fam = FAMILIES[key];
            packSig(key).then(sg => { sigs[key] = sg; }).catch(() => {});
            const base = fam.shipped ? await shippedFlags().catch(() => []) : [];
            const rows = lv.rows, imgs = {}, packs = {}, seen = new Set(), counts = {};
            rows.push(...base);
            const ccCont = {}; base.forEach(r => { if (r.id.startsWith('fi-') && /^fi-[a-z]{2}$/.test(r.id) && r.cont) ccCont[r.cc] = r.cont; }); // le continent de chaque pays (liste livrée)
            const contOf = {[packOf(key)]: ''}; (fam.more || []).forEach(m => { contOf[m.id] = m.cont; });
            const addRows = (id, list, im0) => {
                for (const [q, name, cat0, from, to, place, cc, file, desc, iso, per, plus] of list) { // iso, per : packs fabriqués depuis l'ajout des versions (facultatifs) ; plus : 🏡 maisons (sorte, zones, matériaux, points)
                    const im = imgOk(im0[file]); if (!im) continue;
                    const k2 = `${q}|${file}`; if (seen.has(k2)) continue; seen.add(k2); // le même drapeau dans deux packs : une seule ligne
                    counts[id] = (counts[id] || 0) + 1;
                    // 🚗 tv-vehicles_cars publié avec « ville » pour sorte (le fabricant prenait « auto » pour la sorte des drapeaux) : ce sont des automobiles
                    const cat = id === 'tv-vehicles_cars' && cat0 === 'ville' ? 'auto' : cat0, cont = contOf[id] || '';
                    rows.push({id: `${q}-${rows.length}`, q, name, cat, lieu: typeof place === 'string' ? place : '', plus: plus && typeof plus === 'object' && !Array.isArray(plus) ? plus : null, from: Number.isFinite(from) ? from : null, to: Number.isFinite(to) ? to : null, place: place || (cc ? countryName(cc) : ''), cc: cc || '', cont: ccCont[cc] || (cont ? T(CONT[cont] || cont) : ''),
                        src: im[0], lic: im[1] || '', author: im[2] || '', licurl: im[3] || '', page: commonsPage(file), file, desc: desc || '', pack: id,
                        iso: /^[a-z]{2}$/.test(String(iso || '')) ? iso : '', per: Array.isArray(per) ? per.filter(Array.isArray) : null});
                }
            };
            // le pack de la galerie d'abord (ses lignes tout de suite à l'écran), les packs en plus ensuite, dans l'ordre (pas de doublon : le premier garde la ligne)
            const streamed = new Set();
            const mainP = readPack(packOf(key), (list, im0) => { streamed.add(packOf(key)); addRows(packOf(key), list, im0); tell(); });
            const moreP = morePacks(fam);
            const meta = await mainP;
            if (meta && !streamed.has(packOf(key)) && Array.isArray(meta.rows)) { for (let i = 0; i < meta.rows.length; i += 4000) { addRows(packOf(key), meta.rows.slice(i, i + 4000), meta.imgs || {}); await yieldNow(); } }
            if (meta?.imgs) Object.assign(imgs, meta.imgs);
            packs[packOf(key)] = {installed: !!meta, n: counts[packOf(key)] || 0, built: meta?.built || ''};
            tell(true);
            const more = await moreP;
            for (const mp of fam.more || []) {
                const m = more.find(x => x.m === mp)?.meta || null;
                if (m && Array.isArray(m.rows)) for (let i = 0; i < m.rows.length; i += 4000) { addRows(mp.id, m.rows.slice(i, i + 4000), m.imgs || {}); await yieldNow(); } // des dizaines de milliers de lignes : la page respire entre deux paquets
                if (m?.imgs) Object.assign(imgs, m.imgs);
                packs[mp.id] = {installed: !!m, n: counts[mp.id] || 0, built: m?.built || ''};
                if (m) tell();
            }
            const versions = fam.shipped ? buildVersions(rows, await versionsIndex(), imgs) : {};
            return {rows, installed: !!meta, meta, versions, packs};
        })().catch(e => { delete cache[key]; throw e; }).finally(() => { clearTimeout(tellT); if (live[key] === lv) delete live[key]; });
        return cache[key];
    }
    /** 🚩 les packs des parties du monde : installés (📦 · N images · 🗑) ou à installer (« 📦 Installer les drapeaux d'Europe de l'Ouest (≈ 50 Mo) ») */
    function morePacksHtml(key, packs = {}, {attr = 'data-epg-more-packs'} = {}) {
        const fam = FAMILIES[keyOf(key)], gp = ext.grandsPacks; if (!fam?.more?.length) return '';
        const ro = kiosk();
        // 🚩 « Drapeaux d'Europe de l'Ouest » (m.of) ; 🚲 et les autres : le nom du pack (m.label)
        const name = m => (m.label ? T(m.label) : T('Drapeaux {of}', {of: T(m.of)}));
        const offer = (m, s) => (m.label ? (s ? T('Installer : {what} (≈ {s})', {what: T(m.label), s}) : T('Installer : {what}', {what: T(m.label)}))
            : (s ? T('Installer les drapeaux {of} (≈ {s})', {of: T(m.of), s}) : T('Installer les drapeaux {of}', {of: T(m.of)})));
        const items = fam.more.map(m => {
            const p = packs[m.id];
            if (p?.installed) return `<span class="epg-pk is-on" data-epg-pk="${esc(m.id)}">📦 ${esc(name(m))} · ${esc(T('{n} images', {n: Number(p.n || 0).toLocaleString('fr-FR')}))}${p.built ? ` · ${esc(p.built)}` : ''}${!ro && gp?.removeHtml ? ' ' + gp.removeHtml(m.id) : ''}</span>`;
            if (ro || !gp?.offerHtml) return '';
            const sz = gp.approx?.(m.id) || 0;
            return `<span class="epg-pk" data-epg-pk="${esc(m.id)}">${gp.offerHtml(m.id, {label: offer(m, sz && gp.fmtSize ? gp.fmtSize(sz) : '')})}</span>`;
        }).filter(Boolean);
        if (!items.length) return '';
        return `<div class="ui-notice epg-more" ${attr}><small class="muted">${esc(fam.moreHint ? T(fam.moreHint) : T('Tous les drapeaux connus de Wikidata (provinces, comtés, villes, villages), une partie du monde à la fois (une fois ; ensuite sans Internet) :'))}</small><div class="epg-pks">${items.join(' ')}</div></div>`;
    }
    const imgOk = im => (im && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/.test(String(im[0])) ? im : null);
    const commonsPage = f => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(String(f || '').replace(/ /g, '_'))}`;

    /* ═════ 🕘 les versions : l'index livré des pays (versions.json) + les lignes datées du pack, regroupés par propriétaire ═════ */
    let vIndex = null;
    const versionsIndex = () => vIndex || (vIndex = fetch('assets/vendor/flag-icons/versions.json', {credentials: 'same-origin'}).then(r => (r.ok ? r.json() : {})).catch(() => ({})));
    const yr = v => (Number.isFinite(v) ? v : null);
    const vSort = (a, b) => ((a.from ?? a.to ?? 1e5) - (b.from ?? b.to ?? 1e5)) || ((a.to ?? 1e5) - (b.to ?? 1e5));
    /** {clé: {key, q, cc, name, list: [{i, from, to, file, rank, note, src, lic, author, licurl, shipped}]}} ; et sur chaque ligne : vkey, nv */
    function buildVersions(rows, vx, imgs) {
        const groups = {}, byQ = {};
        for (const [cc, o] of Object.entries(vx || {})) {
            if (!o || !Array.isArray(o.v) || !o.v.length) continue;
            if (/^Q\d+$/.test(String(o.q || ''))) byQ[o.q] = cc;
            groups['cc:' + cc] = {key: 'cc:' + cc, q: o.q || '', cc, name: '', list: o.v.filter(Array.isArray).map(([from, to, file, rank, note]) => ({from: yr(from), to: yr(to), file: String(file || ''), rank: String(rank || ''), note: String(note || '')}))};
        }
        for (const r of rows) {
            if (r.id.startsWith('fi-')) { const g = groups['cc:' + r.id.slice(3)]; if (g) { g.name = g.name || r.name; g.ship = r; r.vkey = g.key; } continue; }
            const own = r.iso && groups['cc:' + r.iso] ? 'cc:' + r.iso : byQ[r.q] ? 'cc:' + byQ[r.q] : '';
            const per = r.per && r.per.length ? r.per.map(([f, t, k]) => ({from: yr(f), to: yr(t), rank: String(k || '')})) : r.from != null || r.to != null ? [{from: r.from, to: r.to, rank: ''}] : [];
            if (own) { const g = groups[own]; r.vkey = own; if (!g.list.some(v => v.file === r.file)) per.forEach(p => g.list.push({...p, file: r.file, note: ''})); continue; }
            if (!per.length || !/^Q\d+$/.test(String(r.q || ''))) continue;
            const g = groups['q:' + r.q] = groups['q:' + r.q] || {key: 'q:' + r.q, q: r.q, cc: r.cc, name: r.name, place: r.place, list: []};
            per.forEach(p => { if (!g.list.some(v => v.file === r.file && v.from === p.from && v.to === p.to)) g.list.push({...p, file: r.file, note: ''}); });
            r.vkey = g.key;
        }
        for (const [k, g] of Object.entries(groups)) {
            if (k.startsWith('q:') && g.list.length < 2) { delete groups[k]; continue; }
            g.list.sort(vSort);
            const cur = g.ship ? [...g.list].reverse().find(v => v.to == null && v.rank !== 'd') : null; // la version d'aujourd'hui : le drapeau livré
            g.list.forEach((v, i) => {
                v.i = i + 1; const im = imgOk(imgs[v.file]);
                if (im) Object.assign(v, {src: im[0], lic: im[1] || '', author: im[2] || '', licurl: im[3] || ''});
                else if (v === cur) Object.assign(v, {src: g.ship.src, lic: g.ship.lic, author: g.ship.author, licurl: g.ship.licurl, shipped: true});
            });
            if (!g.name) g.name = countryName(g.cc) || g.cc.toUpperCase();
            delete g.ship;
        }
        for (const r of rows) { if (r.vkey && !groups[r.vkey]) r.vkey = ''; r.nv = r.vkey ? groups[r.vkey].list.length : 1; }
        return groups;
    }

    /* un pack installé ou retiré : seules les galeries dont un pack a changé sont relues (avant : toutes, même pour un pack de 📊 Données
     *  sans rapport — et la galerie suivante repartait de zéro : des secondes de « Chargement… ») */
    window.addEventListener('lcnda:installs-changed', () => { Object.keys(cache).forEach(k => suspect.add(k)); document.querySelectorAll('[data-epg]').forEach(dg => dg._epgReload?.()); });

    const period = r => (r.from != null && r.to != null ? `${r.from}–${r.to}` : r.from != null ? `${r.from}–…` : r.to != null ? `…–${r.to}` : ''); // « 1830–1848 », toujours en usage : « 1991–… »
    /** 🏡 le texte en plus d'une ligne (sorte d'un exemple, régions, matériaux) : trouvé par la recherche */
    const CC_RE = /^[a-z]{2}$/;
    /** le texte cherché d'une ligne, calculé une fois (minuscules, sans accents) */
    const searchText = r => { if (r._s === undefined || r._sl !== ccLang) { r._s = norm(`${r.name} ${r.place} ${r.desc} ${period(r)} ${countryName(r.cc)} ${plusText(r)}`); r._sl = ccLang; } return r._s; };
    const plusText = r => { const p = r.plus; if (!p) return ''; return [p.kl, ...(p.z || []).map(z => z?.[1]), ...(p.mat || []).map(m => m?.[1]), ...(p.ep || []).map(m => m?.[1])].filter(Boolean).join(' '); };
    const imgStyle = mode => (mode === 'color' ? '' : `filter:url(#epg-${mode})`);

    /* ═════ l'écran ═════ */
    let lastApi = null;
    function open(key, a = null, b = null) {
        const api = a && typeof a.editClue === 'function' ? a : (a?.api || b?.api || lastApi);
        const opts = (a && typeof a.editClue === 'function' ? b : a) || {};
        if (api) lastApi = api;
        const k = keyOf(key); if (!k) return openHub(api);
        const fam = FAMILIES[k], f = typeof opts.filter === 'string' ? {cat: fam.groups?.[opts.filter] || opts.filter} : (opts.filter || {});
        const st = {cat: f.cat && fam.cats[f.cat] ? f.cat : '', q: f.q || '', where: f.country ? 'cc:' + String(f.country).toLowerCase() : '', mode: 'color', n: FIRST, pick: null,
            pack: packsOf(k).includes(f.pack) ? f.pack : '', pickId: f.pick ? String(f.pick) : ''}; // pick : l'image à montrer tout de suite (agrandie depuis un guide) // 📦 un seul pack de la galerie (🚗 les automobiles…) : ouvert depuis un guide de l'enquête
        ensureFilters();
        const ro = !api || !!api.ro || kiosk();
        const dg = ext.openDialog?.({eyebrow: T('🖼 GALERIE'), title: `${fam.icon} ${T(fam.title)}`, submitLabel: T('Fermer'), wide: true, onSubmit: () => true,
            body: `<div class="epg" data-epg-root>
                <div class="epg-bar">
                    <input type="search" class="epg-q" data-epg-q placeholder="${esc(T('Chercher un nom, un lieu, une date…'))}" aria-label="${esc(T('Chercher dans la galerie'))}" value="${esc(st.q)}">
                    <select data-epg-where aria-label="${esc(T('Pays ou continent'))}" disabled><option value="">${esc(T('Chargement…'))}</option></select>
                </div>
                <div class="epg-bar" data-epg-cats></div>
                <div class="epg-bar">${seg(MODE_LABEL.map(([m, l]) => ({on: m === st.mode, attrs: `data-epg-mode="${m}"`, html: esc(T(l))})), T('Rendu des images'))}</div>
                <p class="ui-hint epg-why" data-epg-why hidden>${esc(T('Avant les années 1920-1930, les plaques et les films voyaient le bleu mais pas le rouge (« orthochromatiques ») : un rouge sortait presque noir et un bleu presque blanc ; « Noir et blanc » montre un film plus récent (panchromatique), où chaque couleur garde sa clarté.'))}</p>
                <div data-epg-voir></div>
                <div data-epg-pack></div>
                <div class="epg-grid" data-epg-grid></div>
                <div data-epg-more></div>
                <div class="epg-detail" data-epg-detail hidden></div>
                <p class="ui-hint">${esc(T('Les images restent sur cet ordinateur : rien de ta photo ni de ton enquête ne part sur Internet.'))}${ext.enquetePhotoAides?.guide && fam.guide ? ` <button type="button" class="link-button" data-epg-guide>📚 ${esc(T('Le guide'))}</button>` : ''} <button type="button" class="link-button" data-epg-hub>🖼 ${esc(T('Les autres galeries'))}</button></p>
            </div>`,
            onOpen: d => {
                d.classList.add('epg-dlg'); d.dataset.epg = k;
                d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('[data-epg-q]')) e.preventDefault(); });
            }});
        if (!dg) return null;
        let data = {rows: [], installed: false};
        const $ = s => dg.querySelector(s);
        const filtered = () => {
            const q = norm(st.q).trim(), words = q ? q.split(/\s+/) : [];
            const where = st.where, cc = where.startsWith('cc:') ? where.slice(3) : null, cont = where.startsWith('cont:') ? where.slice(5) : null;
            const out = data.rows.filter(r => (!st.cat || r.cat === st.cat) && (!st.pack || r.pack === st.pack)
                && (!where || (cc === '?' ? !CC_RE.test(r.cc) : cc != null ? r.cc === cc : r.cont === cont)) // « cc:? » : les images dont le pack ne dit pas le pays
                && (!words.length || words.every(w => searchText(r).includes(w))));
            return dg._epgVoir ? dg._epgVoir(out) : out; // 👁 Ce que je vois (heritage-enquete-photo-voir.js) : couleurs, détails, ressemblance
        };
        function drawPack() {
            const gp = ext.grandsPacks, id = packOf(k), box = $('[data-epg-pack]');
            const more = morePacksHtml(k, data.packs);
            if (data.installed) { const m = data.meta || {}; box.innerHTML = `<p class="muted epg-src">📦 ${esc(T('Pack installé'))} · ${esc(T('{n} images', {n: Number(data.packs?.[id]?.n ?? 0).toLocaleString('fr-FR')}))}${m.built ? ` · ${esc(m.built)}` : ''} · ${esc(T('Données Wikidata (CC0), images Wikimedia Commons : licence et auteur sous chaque image.'))}${!kiosk() && gp?.removeHtml ? ' ' + gp.removeHtml(id) : ''}</p>${more}`; return; }
            const what = fam.shipped ? T('Les drapeaux des pays d’aujourd’hui sont déjà là. Pour les régions, les villes et les drapeaux d’autrefois, installe le pack (une fois ; ensuite sans Internet).') : T('Ces images ne sont pas livrées avec l’app : installe le pack (une fois ; ensuite sans Internet).');
            box.innerHTML = `<div class="ui-notice epg-offer" data-epg-offer>${esc(what)} ${kiosk() ? `<span class="muted">${esc(T('Mode consultation : rien ne s’installe.'))}</span>` : (gp?.offerHtml?.(id) || '')}<br><small class="muted">${esc(T('Images de Wikimedia Commons (domaine public, CC0, CC BY, CC BY-SA), dates de Wikidata.'))}</small></div>${more}`;
        }
        function drawFilters() {
            const present = new Set(data.rows.map(r => r.cat));
            const cats = Object.entries(fam.cats).filter(([c]) => present.has(c));
            const only = st.pack ? `<button type="button" class="ui-badge epg-only" data-epg-only aria-label="${esc(T('Montrer tous les packs'))}" title="${esc(T('Montrer tous les packs'))}">📦 ${esc(ext.grandsPacks?.nameOf?.(st.pack) || st.pack)} ✕</button>` : '';
            $('[data-epg-cats]').innerHTML = only + (cats.length > 1 ? seg([{on: !st.cat, attrs: 'data-epg-cat=""', html: esc(T('Tout'))}, ...cats.map(([c, l]) => ({on: st.cat === c, attrs: `data-epg-cat="${c}"`, html: esc(T(l))}))], T('Sorte')) : '');
            // 🌍 les pays et continents présents (dans le pack choisi, s'il y en a un), avec leur nombre d'images, rangés par nom dans la langue de l'app ;
            //    les images sans pays : « Pays inconnu (N) » — rien n'est deviné
            const nCont = new Map(), nCc = new Map(); let unknown = 0;
            for (const r of data.rows) { if (st.pack && r.pack !== st.pack) continue; if (r.cont) nCont.set(r.cont, (nCont.get(r.cont) || 0) + 1); if (CC_RE.test(r.cc)) nCc.set(r.cc, (nCc.get(r.cc) || 0) + 1); else unknown++; }
            const coll = new Intl.Collator(window.LCNDA_I18N?.lang || 'fr'), nf = n => n.toLocaleString(window.LCNDA_I18N?.lang || 'fr');
            const conts = [...nCont].sort((x, y) => coll.compare(x[0], y[0]));
            const ccs = [...nCc].map(([c, n]) => [c, countryName(c), n]).sort((x, y) => coll.compare(x[1], y[1]));
            const sel = $('[data-epg-where]');
            sel.innerHTML = `<option value="">${esc(T('Tous les pays'))}</option>${conts.length ? `<optgroup label="${esc(T('Continents'))}">${conts.map(([c, n]) => `<option value="cont:${esc(c)}">${esc(`${c} (${nf(n)})`)}</option>`).join('')}</optgroup>` : ''}${ccs.length ? `<optgroup label="${esc(T('Pays'))}">${ccs.map(([c, nm, n]) => `<option value="cc:${c}">${esc(`${nm} (${nf(n)})`)}</option>`).join('')}${unknown && (ccs.length || conts.length) ? `<option value="cc:?" title="${esc(T('Le pack ne dit pas le pays de ces images.'))}">${esc(T('Pays inconnu ({n})', {n: nf(unknown)}))}</option>` : ''}</optgroup>` : ''}`;
            sel.disabled = false;
            sel.value = st.where; if (sel.value !== st.where) st.where = '';
            sel.hidden = !conts.length && ccs.length < 2;
        }
        /* ⏱ la grille : les 36 premières cartes tout de suite, les autres à l'image suivante (la page se montre avant) ; « Voir plus… »
         *  ajoute seulement les nouvelles (les vignettes déjà là ne sont pas redécodées) */
        let gridSeq = 0, qT = 0;
        const later = f => { let done = false; const go = () => { if (!done) { done = true; f(); } }; requestAnimationFrame(go); setTimeout(go, 120); };
        const cardHtml = (r, style) => `<button type="button" class="epg-card${st.pick === r ? ' is-on' : ''}" data-epg-it="${esc(r.id)}" title="${esc(r.desc || r.name)}">
                <span class="epg-img"><img src="${esc(r.src)}" alt="" loading="lazy" decoding="async" style="${style}"></span>
                <b class="epg-name">${esc(r.name)}</b>${r.place ? `<small class="muted epg-place">${esc(r.place)}</small>` : ''}${period(r) ? `<small class="epg-when"${r.adopted ? ` title="${esc(T('Année de la version actuelle du dessin (Wikidata) : un simple changement de nuance compte aussi. Les drapeaux plus anciens sont dans « Historiques ».'))}"` : ''}>${esc(period(r))}</small>` : ''}${r.nv > 1 ? `<small class="ui-badge epg-nv" data-epg-nv>🕘 ${esc(T('{n} versions', {n: r.nv}))}</small>` : ''}${dg._epgBadge?.(r) || ''}</button>`;
        function drawGrid({append = false} = {}) {
            clearTimeout(qT); // une recherche en attente : faite ici (st.q est déjà à jour)
            const seq = ++gridSeq, list = filtered(), shown = list.slice(0, st.n), style = imgStyle(st.mode), grid = $('[data-epg-grid]');
            if (!shown.length && data.partial) return drawMore(list, 0); // les premières images arrivent : « Chargement… » reste
            if (!shown.length) { grid.innerHTML = empty(data.rows.length ? T('Rien ne correspond : change la recherche ou la sorte.') : T('Pas encore d’images pour cette galerie.')); drawMore(list, 0); return; }
            let from = 0;
            if (append) { const have = [...grid.querySelectorAll('[data-epg-it]')].map(b => b.dataset.epgIt); if (have.length && have.every((id, i) => shown[i]?.id === id)) from = have.length; }
            if (!from) grid.innerHTML = shown.slice(0, 36).map(r => cardHtml(r, style)).join('');
            const start = from || Math.min(36, shown.length);
            if (start < shown.length) { const put = () => { if (seq === gridSeq && dg.isConnected) grid.insertAdjacentHTML('beforeend', shown.slice(start).map(r => cardHtml(r, style)).join('')); }; if (from) put(); else later(put); }
            drawMore(list, shown.length);
        }
        function drawMore(list, n) {
            $('[data-epg-more]').innerHTML = (data.partial ? `<small class="muted epg-loading" data-epg-loading>${esc(T('Chargement… {n} images pour l’instant', {n: data.rows.length.toLocaleString('fr-FR')}))}</small> ` : '')
                + (list.length > n ? `<button type="button" class="link-button" data-epg-more-btn>${esc(T('Voir plus… ({n})', {n: list.length - n}))}</button>` : data.partial ? '' : `<small class="muted">${esc(T('{n} images', {n: list.length.toLocaleString('fr-FR')}))}</small>`);
        }
        function drawDetail() {
            const r = st.pick, box = $('[data-epg-detail]'); if (!r) { box.hidden = true; box.innerHTML = ''; return; }
            const p = period(r);
            box.hidden = false;
            box.innerHTML = `<div class="epg-big"><img src="${esc(r.src)}" alt="${esc(r.name)}" style="${imgStyle(st.mode)}" data-epg-bigimg></div>
                <div class="epg-info"><h3>${esc(r.name)}</h3>${p ? `<span class="ui-badge is-date">${esc(fam.useTo ? T('en usage {p}', {p}) : p)}</span>` : ''}${r.place ? `<p class="muted">${esc(r.place)}</p>` : ''}${r.desc ? `<p><small>${esc(r.desc)}</small></p>` : ''}
                    <p class="epg-attr"><small>${esc(T('Image : {a} · licence {l}', {a: r.author || T('auteur inconnu'), l: r.lic || '?'}))}</small><br>${link(r.page, r.id.startsWith('fi-') ? 'flag-icons' : 'Wikimedia Commons')}${r.q ? ' ' + link(`https://www.wikidata.org/wiki/${r.q}`, 'Wikidata') : ''}${r.licurl ? ' ' + link(r.licurl, T('la licence')) : ''}</p>
                    <div class="epg-act">${bigUrl(r) ? `<button type="button" class="button small secondary" data-epg-zoom title="${esc(T('Les images téléchargées sont de petites vignettes : celle-ci vient en grand de Wikimedia Commons (seul son nom de fichier est envoyé).'))}">🔍 ${esc(T('Voir en grand'))}</button>` : ''}${r.nv > 1 ? `<button type="button" class="button small secondary" data-epg-vers>🕘 ${esc(T('Toutes les versions ({n})', {n: r.nv}))}</button>` : ''}<button type="button" class="button small secondary" data-epg-cmp>⚖ ${esc(T('Comparer avec la photo'))}</button>${ro ? '' : `<button type="button" class="button small" data-epg-clue>＋ ${esc(T('Indice'))}</button>`}</div>
                    <div class="epg-cmp" data-epg-cmpbox hidden></div></div>`;
            ext.enquetePhotoMaisons?.detail?.(k, box, r, data, {api, mode: st.mode}); // 🏡 « 📍 Où on la trouve »
        }
        const redrawAll = () => { drawPack(); drawFilters(); drawGrid(); drawDetail(); };
        ext.enquetePhotoVoir?.attach?.(dg, {fam: k, st, data: () => data, api: () => api, redraw: () => { st.n = FIRST; drawGrid(); }}); // 👁 Ce que je vois
        // ⏱ pendant la lecture d'un grand pack : les premières images dès qu'elles arrivent (la grille n'est redessinée que tant
        //    qu'elle n'est pas pleine : ce qu'on regarde ne saute pas) ; la liste des pays et le reste, une fois tout lu
        const onPart = part => { if (!dg.isConnected || data.installed) return; data = {rows: part.rows, installed: false, partial: true, packs: {}};
            const n = $('[data-epg-grid]').querySelectorAll('[data-epg-it]').length; if (n < st.n) drawGrid(); else drawMore(filtered(), n); };
        dg._epgReload = () => { const was = data; return load(k, onPart).then(d => { if (d === was) return; data = d; st.pick = st.pickId ? data.rows.find(r => r.id === st.pickId) || null : st.pick && data.rows.includes(st.pick) ? st.pick : null; st.pickId = ''; redrawAll(); if (st.pick) $('[data-epg-detail]')?.scrollIntoView?.({block: 'nearest'}); }).catch(e => toast(e.message, 'error')); };
        $('[data-epg-grid]').innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : `<p class="muted">${esc(T('Chargement…'))}</p>`;
        dg._epgReload();

        async function compare() {
            const r = st.pick, box = $('[data-epg-cmpbox]'); if (!r) return;
            box.hidden = false;
            if (!api?.img) { box.innerHTML = `<p class="muted">${esc(T('Ouvre la galerie depuis une enquête pour comparer avec sa photo.'))}</p>`; return; }
            const crops = api.layersOf?.(api.img)?.find(l => l.id === 'crops'), s = crops?.shapes?.slice(-1)[0] || null;
            let photo;
            try {
                const im = api.img, faces = (im.faces || []).map(x => ({...x, t: 'blur'})); // les visages identifiés restent floutés
                const cv = await api.composite(im, {layers: false, extraBlur: faces});
                const sx = s ? Math.max(0, Math.min(s.x, s.x + s.w)) * cv.width : 0, sy = s ? Math.max(0, Math.min(s.y, s.y + s.h)) * cv.height : 0;
                const sw = s ? Math.max(1, Math.abs(s.w) * cv.width) : cv.width, sh = s ? Math.max(1, Math.abs(s.h) * cv.height) : cv.height, k2 = Math.min(1, 480 / Math.max(sw, sh));
                photo = document.createElement('canvas'); photo.width = Math.max(1, Math.round(sw * k2)); photo.height = Math.max(1, Math.round(sh * k2));
                photo.getContext('2d').drawImage(cv, sx, sy, sw, sh, 0, 0, photo.width, photo.height);
            } catch (e) { box.innerHTML = `<p class="muted">${esc(T('La photo ne peut pas être lue : {e}', {e: e.message || e}))}</p>`; return; }
            const pic = new Image(); pic.src = r.src; await pic.decode().catch(() => {});
            const k3 = Math.min(1, 480 / Math.max(pic.naturalWidth || 1, pic.naturalHeight || 1)) || 1, other = document.createElement('canvas');
            other.width = Math.max(1, Math.round((pic.naturalWidth || 300) * k3)); other.height = Math.max(1, Math.round((pic.naturalHeight || 200) * k3));
            try { other.getContext('2d').drawImage(pic, 0, 0, other.width, other.height); } catch (_) {}
            box._src = [photo, other];
            paintCompare();
            if (!s) box.insertAdjacentHTML('afterbegin', `<p class="ui-hint">${esc(T('Toute la photo est montrée : découpe d’abord le drapeau ou l’objet (✂ sur l’image) pour comparer seulement ce morceau.'))}</p>`);
        }
        function paintCompare() {
            const box = $('[data-epg-cmpbox]'); if (!box?._src) return;
            const [a, b2] = box._src.map(src => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return renderCanvas(c, st.mode); });
            const hint = box.querySelector('.ui-hint')?.outerHTML || '';
            box.innerHTML = `${hint}<div class="epg-pair"><figure data-epg-cmp-photo></figure><figure data-epg-cmp-ref></figure></div>`;
            const f1 = box.querySelector('[data-epg-cmp-photo]'), f2 = box.querySelector('[data-epg-cmp-ref]');
            f1.appendChild(a); f1.insertAdjacentHTML('beforeend', `<figcaption>${esc(T('Ta photo'))}</figcaption>`);
            f2.appendChild(b2); f2.insertAdjacentHTML('beforeend', `<figcaption>${esc(st.pick?.name || '')}</figcaption>`);
        }
        function clue() {
            const r = st.pick; if (!r || ro) return;
            dg.close();
            api.editClue(clueOf(k, r, api));
        }
        // la recherche : une petite galerie suit chaque lettre ; une grande (des milliers d'images à relire), une fois la frappe arrêtée
        dg.addEventListener('input', e => { if (e.target.closest('[data-epg-q]')) { st.q = e.target.value; clearTimeout(qT);
            if (data.rows.length < 1500) { st.n = FIRST; drawGrid(); return; } qT = setTimeout(() => { st.n = FIRST; if (dg.isConnected) drawGrid(); }, 150); } });
        dg.addEventListener('change', e => { if (e.target.closest('[data-epg-where]')) { st.where = e.target.value; st.n = FIRST; drawGrid(); } });
        dg.addEventListener('click', e => {
            const t = e.target;
            const c = t.closest('[data-epg-cat]'); if (c) { st.cat = c.dataset.epgCat; st.n = FIRST; segPick(c); drawGrid(); return; }
            const m = t.closest('[data-epg-mode]'); if (m) { st.mode = m.dataset.epgMode; segPick(m); $('[data-epg-why]').hidden = st.mode !== 'ortho'; drawGrid(); const bi = $('[data-epg-bigimg]'); if (bi) bi.style.filter = st.mode === 'color' ? '' : `url(#epg-${st.mode})`; paintCompare(); return; }
            const it = t.closest('[data-epg-it]'); if (it) { st.pick = data.rows.find(r => r.id === it.dataset.epgIt) || null; $('[data-epg-grid]').querySelectorAll('.epg-card.is-on').forEach(b => b.classList.remove('is-on')); it.classList.add('is-on'); drawDetail(); $('[data-epg-detail]')?.scrollIntoView?.({block: 'nearest', behavior: 'smooth'}); return; }
            if (t.closest('[data-epg-only]')) { st.pack = ''; st.n = FIRST; drawFilters(); drawGrid(); return; }
            if (t.closest('[data-epg-more-btn]')) { st.n += FIRST * 2; drawGrid({append: true}); return; }
            if (t.closest('[data-epg-vers]')) { if (st.pick?.vkey) openVersions(st.pick.vkey, {api, mode: st.mode, close: () => dg.close()}); return; }
            if (t.closest('[data-epg-zoom]')) { const u = bigUrl(st.pick), im = $('[data-epg-bigimg]'), b = t.closest('[data-epg-zoom]'); if (!u || !im) return; // la grande image de Commons, à la demande
                b.disabled = true; b.textContent = T('Chargement…'); const big = new Image();
                big.onload = () => { im.src = u; im.closest('.epg-big')?.classList.add('is-zoom'); b.remove(); };
                big.onerror = () => { b.disabled = false; b.textContent = '🔍 ' + T('Voir en grand'); UI()?.toast?.(T('La grande image n’a pas pu venir de Wikimedia Commons (pas d’Internet ?).'), 'error'); };
                big.src = u; return; }
            if (t.closest('[data-epg-cmp]')) { compare(); return; }
            if (t.closest('[data-epg-clue]')) { clue(); return; }
            if (t.closest('[data-epg-guide]')) { dg.close(); ext.enquetePhotoAides?.guide?.(fam.guide, api); return; }
            if (t.closest('[data-epg-hub]')) { dg.close(); openHub(api); }
        });
        return dg;
    }

    /** l'indice tiré d'une image d'une galerie (« Supposé », pas avant / pas après quand les dates sont connues, la licence et la page source) :
     *  le même pour « ＋ Indice » de la galerie et pour 🔍 Chercher dans mes données (heritage-enquete-photo-donnees.js) */
    function clueOf(key, r, api = null) {
        const fam = FAMILIES[keyOf(key)] || F('🖼', '', {}), p = period(r);
        const text = T(fam.clue, {n: r.name}) + (p ? (fam.useTo ? `, ${T('en usage {p}', {p})}` : ` (${p})`) : '');
        return {kind: fam.kind, text: text.slice(0, 590), certainty: 'supposed', date_from: r.from ?? null, date_to: fam.useTo ? (r.to ?? null) : null,
            why: [T('Comparé à l’œil dans la galerie « {g} »', {g: T(fam.title)}), r.place, r.lic || r.author ? T('Image : {a} · licence {l}', {a: r.author || T('auteur inconnu'), l: r.lic || '?'}) : ''].filter(Boolean).join(' · ').slice(0, 1000),
            url: r.q ? `https://www.wikidata.org/wiki/${r.q}` : r.page, images: api?.img?.id ? {[api.img.id]: 'yes'} : {}};
    }

    /** 🕘 la frise des versions d'un drapeau (clé « cc:fr » / « q:Q… », ou une ligne de la galerie) ; o = {api, mode, close} :
     *  api (une enquête ouverte) → « ＋ Indice » depuis une version ; close → ferme aussi la galerie avant l'indice */
    async function openVersions(ref, o = {}) {
        const fam = FAMILIES.flags, data = await load('flags');
        const g = data.versions?.[typeof ref === 'string' ? ref : ref?.vkey || ''];
        if (!g) { toast(T('Pas d’autres versions connues pour ce drapeau.')); return null; }
        ensureFilters();
        const api = o.api && typeof o.api.editClue === 'function' ? o.api : null, ro = !api || !!api.ro || kiosk();
        let mode = MODES[o.mode] !== undefined ? o.mode : 'color';
        const N = g.list.length, wd = g.q ? `https://www.wikidata.org/wiki/${g.q}` : '';
        const missing = g.list.some(v => !v.src);
        const item = v => `<li class="epg-tl-it${v.rank === 'd' ? ' is-deprecated' : ''}" data-epg-v="${v.i}">
            <div class="epg-tl-img">${v.src ? `<img src="${esc(v.src)}" alt="${esc(`${g.name} ${period(v)}`)}" loading="lazy" decoding="async" style="${imgStyle(mode)}">`
                : `<span class="epg-tl-ph" data-epg-ph><span class="epg-tl-ph-ico" aria-hidden="true">🚩</span><small class="muted">${esc(T('Image pas dans l’app'))}</small>${link(commonsPage(v.file), T('Voir sur Wikimedia Commons'))}</span>`}</div>
            <div class="epg-tl-txt"><b class="epg-tl-when" data-epg-when>${esc(period(v) || T('dates inconnues'))}</b> <small class="muted">${esc(T('version {i} sur {n}', {i: v.i, n: N}))}</small>
                ${v.note ? `<p class="epg-tl-note"><small>${esc(v.note)}</small></p>` : ''}
                ${v.rank === 'd' ? `<p class="epg-tl-dep" data-epg-dep><small>⚠ ${esc(T('Rang « déprécié » sur Wikidata : cette version est contestée ou jugée erronée.'))}</small></p>` : ''}
                ${v.src ? `<small class="muted">${esc(T('Image : {a} · licence {l}', {a: v.author || T('auteur inconnu'), l: v.lic || '?'}))}</small>` : ''}
                <span class="epg-tl-links">${v.src && !v.shipped ? link(commonsPage(v.file), 'Wikimedia Commons') : ''}${v.shipped ? link(FI.page, 'flag-icons') : ''} ${wd ? link(wd, 'Wikidata') : ''}</span>
                ${ro ? '' : `<button type="button" class="button small" data-epg-vclue="${v.i}">＋ ${esc(T('Indice'))}</button>`}</div></li>`;
        const dg = ext.openDialog?.({eyebrow: T('🕘 VERSIONS'), title: `${fam.icon} ${g.name}`, submitLabel: T('Fermer'), wide: true, onSubmit: () => true,
            body: `<div class="epg epg-tlw" data-epg-tl="${esc(g.key)}">
                <div class="epg-bar">${seg(MODE_LABEL.map(([m, l]) => ({on: m === mode, attrs: `data-epg-mode="${m}"`, html: esc(T(l))})), T('Rendu des images'))}</div>
                <p class="ui-hint epg-why" data-epg-why ${mode === 'ortho' ? '' : 'hidden'}>${esc(T('Avant les années 1920-1930, les plaques et les films voyaient le bleu mais pas le rouge (« orthochromatiques ») : un rouge sortait presque noir et un bleu presque blanc ; « Noir et blanc » montre un film plus récent (panchromatique), où chaque couleur garde sa clarté.'))}</p>
                <p class="muted">${esc(T('{n} versions, de la plus ancienne à la plus récente (Wikidata : déclarations « drapeau » datées).', {n: N}))}</p>
                <ol class="epg-tl" data-epg-tl-list>${g.list.map(item).join('')}</ol>
                <p class="muted epg-tl-shade" data-epg-shade><small>${esc(T('Sur Wikidata, une nouvelle version peut n’être qu’un changement de nuance (ex. le bleu du drapeau français en 2020).'))}</small></p>
                ${missing ? `<p class="ui-hint">${esc(T('Les images des anciennes versions viennent du pack des drapeaux (📦, à installer une fois) ; sans lui, chaque version garde son lien ↗ Wikimedia Commons.'))}</p>` : ''}
                <p class="muted"><small>${esc(T('Dates : Wikidata (CC0).'))} ${link('https://www.wikidata.org/wiki/Wikidata:Copyright', 'Wikidata (CC0)')}</small></p></div>`,
            onOpen: d => { d.classList.add('epg-dlg', 'epg-tl-dlg'); d.dataset.epgVersions = g.key; }});
        if (!dg) return null;
        dg.addEventListener('click', e => {
            const m = e.target.closest('[data-epg-mode]');
            if (m) { mode = m.dataset.epgMode; segPick(m); dg.querySelectorAll('.epg-tl-img img').forEach(i => { i.style.filter = mode === 'color' ? '' : `url(#epg-${mode})`; }); const w = dg.querySelector('[data-epg-why]'); if (w) w.hidden = mode !== 'ortho'; return; }
            const c = e.target.closest('[data-epg-vclue]'); if (!c || ro) return;
            const v = g.list[Number(c.dataset.epgVclue) - 1]; if (!v) return;
            const p = period(v);
            dg.close(); o.close?.();
            api.editClue({kind: fam.kind, text: (T(fam.clue, {n: g.name}) + (p ? `, ${T('en usage {p}', {p})}` : '')).slice(0, 590), certainty: 'supposed', date_from: v.from ?? null, date_to: v.to ?? null,
                why: [T('Comparé à l’œil dans la galerie « {g} »', {g: T(fam.title)}), T('version {i} sur {n}', {i: v.i, n: N}), g.place].filter(Boolean).join(' · '),
                url: wd || commonsPage(v.file), images: api.img?.id ? {[api.img.id]: 'yes'} : {}});
        });
        return dg;
    }

    /** toutes les galeries : une tuile par famille, avec ce qui est installé */
    async function openHub(api = lastApi) {
        if (api) lastApi = api;
        const st = await ext.grandsPacks?.status?.().catch(() => null);
        const dg = ext.openDialog?.({eyebrow: T('🖼 GALERIE'), title: T('Les galeries d’images'), submitLabel: T('Fermer'), wide: true, onSubmit: () => true,
            body: `<p class="ui-hint">${esc(T('Des images datées et sourcées pour comparer avec ta photo. Chaque galerie s’installe à part, une fois ; ensuite sans Internet.'))}</p>
                <div class="epg-hub">${KEYS.map(k => { const f = FAMILIES[k], on = f.shipped || !!st?.packs?.[packOf(k)];
                    return `<button type="button" class="epg-tile" data-epg-fam="${k}"><span class="epg-tile-ico">${esc(f.icon)}</span><b>${esc(T(f.title))}</b><small class="muted">${esc(on ? (st?.packs?.[packOf(k)] ? T('installée') : T('en partie livrée')) : T('à installer'))}</small></button>`; }).join('')}</div>`,
            onOpen: d => d.addEventListener('click', e => { const b = e.target.closest('[data-epg-fam]'); if (b) { d.close(); open(b.dataset.epgFam, api); } })});
        return dg;
    }

    ext.enquetePhotoGalleries = {open, openHub, FAMILIES, KEYS, families: KEYS, ALIASES, keyOf, packOf, packsOf, FLAG_PACKS, VEHICLE_PACKS, morePacks: () => KEYS.flatMap(k => FAMILIES[k].more || []), morePacksHtml, tone, renderCanvas, load, MODES, MODE_LABEL, ensureFilters, imgStyle, period, countryName, openVersions, commonsPage, yieldNow, clueOf, _cache: cache}; // MODE_LABEL, ensureFilters, imgStyle, period, countryName : aussi pour les listes de données (app-listes-galeries.js)
})();
